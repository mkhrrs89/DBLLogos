(() => {
  'use strict';
  const num=v=>v==null||v===''||!Number.isFinite(Number(v))?null:Number(v);
  const int=v=>Number.isSafeInteger(num(v))?num(v):null;
  const txt=v=>typeof v==='string'?v.trim():'';
  const statsKeys=['gp','min','pts','trb','ast','ws','wsMin'];
  const blank=()=>Object.fromEntries(statsKeys.map(k=>[k,0]));
  const metrics=[
    ['overall','Overall impact'],['ppg','Combined PPG'],['rpg','Combined RPG'],['apg','Combined APG'],
    ['ws48','Combined WS/48 (minute-weighted)'],['ws','Total win shares'],['wins','Team wins'],
    ['winPct','Team win percentage'],['seasons','Shared seasons']
  ];
  function addStats(target,source){for(const k of statsKeys)target[k]+=source[k];}
  function teamSeasons(raw,year){
    const tid=int(raw?.tid);
    if(tid===null||tid<0)return [];
    return (Array.isArray(raw.seasons)?raw.seasons:[]).flatMap(row=>{
      const y=int(row.season),won=num(row.won),lost=num(row.lost),tied=num(row.tied)??0;
      if(y===null||y>year||won===null||lost===null||Math.min(won,lost,tied)<0)return [];
      const name=[txt(row.region)||txt(raw.region),txt(row.name)||txt(raw.name)].filter(Boolean).join(' ')||txt(row.abbrev)||txt(raw.abbrev)||'Team '+tid;
      return [{tid,year:y,name,won,lost,tied,gp:won+lost+tied,players:new Map()}];
    });
  }
  function playerRows(raw,year,teams){
    const pid=int(raw?.pid);
    if(pid===null||pid<0)return [];
    const name=txt(raw.name)||[txt(raw.firstName),txt(raw.lastName)].filter(Boolean).join(' ')||'Player '+pid;
    const rows=new Map();
    for(const row of Array.isArray(raw.stats)?raw.stats:[]){
      const tid=int(row.tid),y=int(row.season),gp=num(row.gp),min=num(row.min);
      if(tid===null||tid<0||y===null||y>year||row.playoffs||txt(row.abbrev).toUpperCase()==='TOT'||!(gp>0)||!(min>=0)||!teams.has(tid+'|'+y))continue;
      const key=tid+'|'+y;
      let item=rows.get(key);
      if(!item){item={pid,name,active:int(raw.tid)===tid,...blank()};rows.set(key,item);}
      item.gp+=gp;item.min+=min;
      item.pts+=num(row.pts)??0;item.trb+=num(row.trb)??((num(row.orb)??0)+(num(row.drb)??0));item.ast+=num(row.ast)??0;
      const ows=num(row.ows),dws=num(row.dws);
      const ws=num(row.ws)??(ows!==null&&dws!==null?ows+dws:null);
      if(ws!==null&&min>0){item.ws+=ws;item.wsMin+=min;}
    }
    return rows;
  }
  function eligible(p,t){
    return t.gp>0&&p.gp>=Math.max(Math.min(5,t.gp),Math.ceil(t.gp*.5))&&p.min/p.gp>=12;
  }
  function create(year,phase){
    const teams=new Map(),franchises=new Map();
    function addTeam(raw){
      for(const t of teamSeasons(raw,year)){
        teams.set(t.tid+'|'+t.year,t);
        if(!franchises.has(t.tid)||franchises.get(t.tid).year<=t.year)franchises.set(t.tid,t);
      }
    }
    function addPlayer(raw){
      for(const [key,p] of playerRows(raw,year,teams)){
        const t=teams.get(key);
        if(!eligible(p,t))continue;
        const old=t.players.get(p.pid);
        if(!old||p.gp>old.gp||(p.gp===old.gp&&p.min>old.min))t.players.set(p.pid,p);
      }
    }
    async function finish(isCurrent=()=>true,yieldControl=()=>Promise.resolve()){
      const groups={2:{current:new Map(),historical:new Map()},3:{current:new Map(),historical:new Map()}};
      function collect(map,t,players){
        const key=t.tid+'|'+players.map(p=>p.pid).join('|');
        let g=map.get(key);
        if(!g){
          g={tid:t.tid,team:franchises.get(t.tid)?.name||t.name,first:t.year,last:t.year,seasons:0,wins:0,games:0,ties:0,players:players.map(p=>({pid:p.pid,name:p.name,...blank()}))};
          map.set(key,g);
        }
        g.first=Math.min(g.first,t.year);g.last=Math.max(g.last,t.year);
        g.seasons++;g.wins+=t.won;g.games+=t.gp;g.ties+=t.tied;
        for(let i=0;i<players.length;i++)addStats(g.players[i],players[i]);
      }
      function combos(t,players,scope){
        players.sort((a,b)=>a.pid-b.pid);
        for(let i=0;i<players.length;i++)for(let j=i+1;j<players.length;j++){
          collect(groups[2][scope],t,[players[i],players[j]]);
          for(let k=j+1;k<players.length;k++)collect(groups[3][scope],t,[players[i],players[j],players[k]]);
        }
      }
      let count=0;
      for(const t of teams.values()){
        if(!isCurrent())return null;
        const players=[...t.players.values()];
        if(t.year<year||(t.year===year&&phase>=3))combos(t,players,'historical');
        if(t.year===year)combos(t,players.filter(p=>p.active),'current');
        if(++count%40===0)await yieldControl();
      }
      function summarize(g){
        const ps=g.players;
        const sum=k=>ps.reduce((a,p)=>a+p[k],0);
        const perGame=k=>ps.reduce((a,p)=>a+(p.gp>0?p[k]/p.gp:0),0);
        // Require recorded win-share coverage for every member's entire sample.
        const wsKnown=ps.every(p=>p.min>0&&p.wsMin>=p.min-1e-6);
        const latest=teams.get(g.tid+'|'+g.last);
        return {tid:g.tid,team:latest?.name||g.team,first:g.first,last:g.last,seasons:g.seasons,
          names:ps.map(p=>p.name),pids:ps.map(p=>p.pid),wins:g.wins,winPct:g.games>0?100*(g.wins+.5*g.ties)/g.games:null,
          ppg:perGame('pts'),rpg:perGame('trb'),apg:perGame('ast'),ws:wsKnown?sum('ws'):null,
          ws48:wsKnown?48*sum('ws')/sum('min'):null,overall:null};
      }
      // Midrank percentiles give tied groups identical scores. The overall
      // score combines impact, scoring and team success without mixing units.
      function score(list){
        const complete=list.filter(g=>[g.ws48,g.ppg,g.winPct].every(Number.isFinite));
        const weights=[['ws48',.45],['ppg',.30],['winPct',.25]];
        for(const g of complete)g.overall=0;
        for(const [key,weight] of weights){
          complete.sort((a,b)=>a[key]-b[key]);
          for(let i=0;i<complete.length;){
            let j=i+1;while(j<complete.length&&complete[j][key]===complete[i][key])j++;
            const pct=complete.length===1?100:100*((i+j-1)/2)/(complete.length-1);
            for(let k=i;k<j;k++)complete[k].overall+=pct*weight;
            i=j;
          }
        }
      }
      const results={2:{},3:{}};
      for(const size of [2,3])for(const scope of ['current','historical']){
        if(!isCurrent())return null;
        const list=Array.from(groups[size][scope].values(),summarize);
        groups[size][scope].clear();score(list);
        // Keep only top 25 per metric, rather than retaining every trio.
        const boards={};
        for(const [key] of metrics){
          boards[key]=list.filter(g=>Number.isFinite(g[key])).sort((a,b)=>b[key]-a[key]||b.seasons-a.seasons||b.wins-a.wins||a.names.join('|').localeCompare(b.names.join('|'))).slice(0,25);
          await yieldControl();
          if(!isCurrent())return null;
        }
        results[size][scope]={count:list.length,boards};
      }
      return results;
    }
    return {addTeam,addPlayer,finish};
  }
  window.DBLBestGroups=Object.freeze({create,metrics});
  const panel=document.getElementById('bestGroupsPanel');
  const hub=window.DBLLeagueFileHub,stream=window.DBLLeagueStream;
  if(!panel||!hub||!stream)return;
  const status=document.getElementById('bestGroupsStatus'),body=document.getElementById('bestGroupsResults');
  const metric=document.getElementById('bestGroupsMetric');
  const tabs=[document.getElementById('bestDuosTab'),document.getElementById('bestTriosTab')];
  let size=2,file=null,version=0,loading=false,data=null,season=null,failed=false;
  const active=()=>!panel.hidden;
  const el=(tag,cls,value)=>{const x=document.createElement(tag);if(cls)x.className=cls;if(value!==undefined)x.textContent=value;return x;};
  const fmt=(v,key)=>!Number.isFinite(v)?'—':key==='ws48'?v.toFixed(3):key==='winPct'?v.toFixed(1)+'%':key==='overall'?v.toFixed(1):['wins','seasons'].includes(key)?v.toLocaleString():v.toFixed(1);
  for(const [key,label] of metrics){const opt=el('option','',label);opt.value=key;metric.append(opt);}
  function render(){
    body.replaceChildren();
    if(!data)return;
    const key=metric.value||'overall';
    for(const scope of ['current','historical']){
      const set=data[size][scope],section=el('section','dbl-groups-section');
      section.append(el('h3','',scope==='current'?'Current · '+season:'Historical'),el('p','subtle',set.count.toLocaleString()+' eligible combinations · Top 25 by '+(metrics.find(m=>m[0]===key)?.[1]||key)));
      const rows=set.boards[key]||[];
      if(!rows.length){section.append(el('p','subtle','No qualifying combinations with this statistic.'));body.append(section);continue;}
      const list=el('ol','dbl-groups-list');
      rows.forEach((g,i)=>{
        const row=el('li','dbl-groups-row');
        const rank=el('span','dbl-groups-rank',String(i+1));
        const main=el('div','dbl-groups-main');
        main.append(el('strong','',g.names.join(' + ')),el('span','subtle',g.team+' · '+(g.first===g.last?g.first:g.first+'–'+g.last)+' · '+g.seasons+' shared season'+(g.seasons===1?'':'s')));
        const numbers=el('div','dbl-groups-numbers');
        for(const k of ['ppg','ws48','wins','winPct','ws','rpg','apg']){
          if(k===key)continue;
          const labels={ppg:'PPG',ws48:'WS/48',wins:'Team W',winPct:'Win%',ws:'WS',rpg:'RPG',apg:'APG'};
          numbers.append(el('span','',labels[k]+' '+fmt(g[k],k)));
        }
        main.append(numbers);
        row.append(rank,main,el('strong','dbl-groups-value',fmt(g[key],key)));
        list.append(row);
      });
      section.append(list);body.append(section);
    }
    status.textContent='Rankings based on the '+season+' league file.';
  }
  function select(i){
    size=i+2;
    body.setAttribute('aria-labelledby',tabs[i].id);
    tabs.forEach((tab,j)=>{tab.setAttribute('aria-selected',String(i===j));tab.tabIndex=i===j?0:-1;});
    render();
  }
  tabs.forEach((tab,i)=>{
    tab.addEventListener('click',()=>select(i));
    tab.addEventListener('keydown',e=>{if(!['ArrowLeft','ArrowRight','Home','End'].includes(e.key))return;e.preventDefault();const next=e.key==='Home'?0:e.key==='End'?1:1-i;select(next);tabs[next].focus();});
  });
  metric.addEventListener('change',render);
  async function load(){
    if(!active()||!file||loading||data||failed)return;
    const token=version,source=file;loading=true;status.textContent='Reading teammate history…';
    const current=()=>token===version&&file===source;
    const pause=()=>new Promise(resolve=>window.setTimeout(resolve,0));
    try{
      const attrs=await stream.readTopLevelValue(source,'gameAttributes')||{};
      if(!current())return;
      const year=int(attrs.season),phase=int(attrs.phase);
      if(year===null)throw Error('Season unavailable.');
      const collector=create(year,phase);
      await stream.forEachTopLevelArrayItem(source,'teams',t=>{if(current())collector.addTeam(t);});
      if(!current())return;
      let seen=0;
      await stream.forEachTopLevelArrayItem(source,'players',p=>{if(current()){seen++;collector.addPlayer(p);}});
      if(!current())return;
      if(!seen)for(const key of ['retiredPlayers','releasedPlayers','freeAgents']){
        await stream.forEachTopLevelArrayItem(source,key,p=>{if(current())collector.addPlayer(p);});
        if(!current())return;
      }
      status.textContent='Ranking duos and trios…';
      const result=await collector.finish(current,pause);
      if(!current()||!result)return;
      season=year;data=result;render();
    }catch(error){
      if(current()){failed=true;status.textContent='Could not calculate teammate rankings. Re-upload the league file to retry.';console.warn('Best groups:',error);}
    }finally{
      loading=false;
      if(!current()&&active())void load();
    }
  }
  function accept(next){
    if(next===file)return;
    file=next;version++;data=null;failed=false;season=null;body.replaceChildren();
    status.textContent=file?'Open this page to calculate teammate rankings.':'Load a league file to calculate teammate rankings.';
    void load();
  }
  hub.subscribe(({file:next})=>accept(next));
  window.addEventListener('dbl:tab-change',e=>{if(e.detail?.panelId==='bestGroupsPanel')void load();});
  accept(hub.getCurrentFile?.()||null);
})();
