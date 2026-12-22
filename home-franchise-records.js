(() => {
  'use strict';
  const metrics = [['pts','Points'],['trb','Rebounds'],['ast','Assists'],['stl','Steals'],['blk','Blocks'],['tp','Three-pointers'],['gp','Games played']];
  const n = v => v == null || v === '' || !Number.isFinite(Number(v)) ? null : Number(v);
  const empty = () => Object.fromEntries(metrics.map(([k])=>[k,0]));
  function add(target,row) {
    for (const [k] of metrics) {
      const v=k==='trb' ? n(row.trb) ?? ((n(row.orb)||0)+(n(row.drb)||0)) : n(row[k]);
      if(v!==null && v>=0) target[k]+=v;
    }
  }
  const fmt = v => Math.round(v).toLocaleString();
  function create(year,phase,schedule) {
    const teams=new Map(), historical=new Map(), candidates=new Map();
    const regular=phase===1 || phase===2;
    const validSchedule=Number.isInteger(schedule)&&schedule>0;
    const put=(map,key,entry)=>{
      const old=map.get(key);
      if(!old||entry.value>old.value)map.set(key,entry);
    };
    function addTeam(team) {
      const tid=n(team?.tid);
      if(tid===null||tid<0)return;
      const rows=Array.isArray(team.seasons)?team.seasons:[];
      const current=rows.find(r=>n(r.season)===year);
      const name=[current?.region||team.region,current?.name||team.name].filter(Boolean).join(' ')||team.abbrev||'Franchise '+tid;
      const won=n(current?.won), lost=n(current?.lost), tied=n(current?.tied)||0;
      const played=won!==null&&lost!==null?won+lost+tied:null;
      const remaining=regular&&validSchedule&&played!==null?Math.max(0,schedule-played):0;
      teams.set(tid,{name,remaining,played,current:!!current});
      for(const row of rows){
        const y=n(row.season),v=n(row.won);
        if(y!==null&&y<year&&v>0)put(historical,tid+'|team|wins',{value:v,name:'',year:y});
      }
      if(won>0)put(candidates,tid+'|team|wins',{value:won,name:'',year,projected:played>=Math.min(10,Math.ceil(schedule/4))&&remaining>0?won+won/played*remaining:null,open:remaining>0});
    }
    function addPlayer(player) {
      const groups=new Map();
      for(const row of Array.isArray(player?.stats)?player.stats:[]){
        const tid=n(row.tid),y=n(row.season);
        if(tid===null||tid<0||y===null||y>year||row.playoffs||!(n(row.gp)>0))continue;
        let seasons=groups.get(tid);if(!seasons)groups.set(tid,seasons=new Map());
        let stats=seasons.get(y);if(!stats)seasons.set(y,stats=empty());
        add(stats,row);
      }
      const pid=n(player.pid);
      const name=player.name||[player.firstName,player.lastName].filter(Boolean).join(' ')||'Unknown player';
      for(const [tid,seasons] of groups){
        const prior=empty(),now=seasons.get(year);
        const team=teams.get(tid),open=!!team&&team.remaining>0&&n(player.tid)===tid;
        for(const [y,stats] of seasons){
          if(y>=year)continue;
          add(prior,stats);
          for(const [key] of metrics)if(stats[key]>0)put(historical,tid+'|season|'+key,{value:stats[key],name,year:y});
        }
        for(const [key] of metrics){
          if(prior[key]>0)put(historical,tid+'|career|'+key,{value:prior[key],name,pid,year:null});
          if(!now||!(now[key]>0))continue;
          const rate=now.gp>0?now[key]/now.gp:0;
          const reliable=open&&now.gp>=Math.min(10,Math.ceil(schedule/4));
          // Account for games missed so far rather than assuming perfect attendance.
          const attendance=team?.played>0?Math.min(1,now.gp/team.played):0;
          const extra=reliable?rate*team.remaining*attendance:null;
          for(const scope of ['season','career']){
            const value=now[key]+(scope==='career'?prior[key]:0);
            const recordKey=tid+'|'+scope+'|'+key;
            let list=candidates.get(recordKey);
            if(!list)candidates.set(recordKey,list=[]);
            list.push({value,name,pid,year,projected:extra===null?null:value+extra,open});
          }
        }
      }
    }
    function finish(){
      const out={broken:[],extended:[],tied:[],pace:[],close:[],miss:[]};
      for(const [key,raw] of candidates){
        const old=historical.get(key);
        if(!old||old.value<=0)continue;
        const [tid,scope,stat]=key.split('|');
        const team=teams.get(Number(tid));if(!team)continue;
        const label=scope==='team'?'Team wins':(scope==='career'?'Career ':'Single-season ')+(metrics.find(m=>m[0]===stat)?.[1]||stat).toLowerCase();
        const list=Array.isArray(raw)?raw:[raw];
        // Only the leading current challenger can set a new franchise record.
        const best=Math.max(...list.map(p=>p.value));
        for(const p of list){
          if(p.value>old.value&&p.value<best)continue;
          const ratio=p.value/old.value;
          const incumbent=scope==='career'&&p.pid!==null&&p.pid===old.pid;
          if(incumbent&&p.value<=old.value)continue;
          let kind=p.value>old.value?(incumbent?'extended':'broken'):p.value===old.value?'tied':
            p.open&&p.projected!==null&&p.projected>old.value?'pace':
            ratio>=.95?(p.open?'close':'miss'):null;
          if(!kind)continue;
          if((kind==='pace'||kind==='close'||kind==='miss')&&best>old.value)continue;
          out[kind].push({...p,old,team:team.name,scope,label,ratio,gap:Math.max(0,old.value+1-p.value)});
        }
      }
      for(const list of Object.values(out))list.sort((a,b)=>b.ratio-a.ratio||a.team.localeCompare(b.team)||a.label.localeCompare(b.label));
      return out;
    }
    return {addTeam,addPlayer,finish};
  }
  function render(year,result){
    const panel=document.getElementById('homeFranchiseRecords'),body=document.getElementById('homeFranchiseRecordsContent');
    if(!panel||!body)return;
    const el=(tag,cls,text)=>{const node=document.createElement(tag);if(cls)node.className=cls;if(text!==undefined)node.textContent=text;return node;};
    panel.hidden=false;body.replaceChildren();
    body.append(el('p','home-franchise-intro',year+' regular season · Franchise history before '+year+' · Near misses are within 5% of the old mark.'));
    const columns=el('div','home-franchise-columns');
    body.append(columns);
    for(const career of [true,false]){
      const column=el('section','home-franchise-column');
      column.append(el('h4','home-franchise-column-title',career?'Career franchise records':'Single-season franchise records'));
      columns.append(column);
      let hasRows=false;
    for(const [key,title] of [['broken','Records broken'],['extended','Records extended'],['tied','Records tied'],['pace','On pace to break'],['close','Within reach'],['miss','Near misses']]){
      const rows=result[key].filter(row=>(row.scope==='career')===career);if(!rows.length)continue;
      hasRows=true;
      const group=el('details','home-franchise-group');group.open=key==='broken'||key==='pace';
      group.append(el('summary','',title+' ('+rows.length+')'));
      const list=el('ul','home-franchise-list');
      for(const row of rows){
        const item=el('li','home-franchise-row');
        item.append(el('strong','',row.team+' · '+row.label),el('span','', (row.name?row.name+' — ':'')+fmt(row.value)+' / '+fmt(row.old.value)+(row.old.name?' · '+row.old.name:'')+(row.old.year?' ('+row.old.year+')':'')));
        const detail=key==='extended'?fmt(row.value-row.old.value)+' added to own record':key==='broken'?fmt(row.value-row.old.value)+' above previous record':key==='tied'?'Record matched':key==='pace'?'Projected '+fmt(row.projected)+' · '+fmt(row.gap)+' to break':fmt(row.gap)+' short of breaking the record';
        item.append(el('small','home-franchise-'+key,detail));list.append(item);
      }
      group.append(list);column.append(group);
    }
      if(!hasRows)column.append(el('p','home-highlights-empty','No records broken or close to being broken.'));
    }
  }
  window.DBLHomeFranchiseRecords=Object.freeze({create,render});
})();
