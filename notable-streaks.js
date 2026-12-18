(() => {
  'use strict';
  const fields = ['PTS','REB','AST','STL','BLK'];
  const weights = [1,1.2,1.6,2.5,2.5];
  const minimum = 5, reference = 40;
  const nameOf = p => String(p.name || [p.firstName,p.lastName].filter(Boolean).join(' ') || '').trim();
  const avg = (s,a,b) => (s[b]-s[a])/(b-a);
  // Each appearance is stored as a game index and five numbers. Only expand
  // one player's log at a time, even for a league with decades of history.
  function analyze(log,games) {
    const order = [];
    for(let i=0;i<log.length;i+=6) order.push(i);
    order.sort((a,b)=>{
      const x=games[log[a]], y=games[log[b]];
      return x.year-y.year || x.post-y.post || x.day-y.day || x.id-y.id || a-b;
    });
    const n=order.length;
    const sums=Array.from({length:6},()=>new Float64Array(n+1));
    const impact=sums[5], values=new Float64Array(n);
    for(let i=0;i<n;i++){
      for(let k=0;k<5;k++){
        const v=log[order[i]+k+1];
        sums[k][i+1]=sums[k][i]+v;
        values[i]+=v*weights[k];
      }
      impact[i+1]=impact[i]+values[i];
    }
    const results=[];
    for(let first=0,last;first<n;first=last){
      const year=games[log[order[first]]].year;
      last=first+1;
      while(last<n && games[log[order[last]]].year===year) last++;
      // Keep the strongest qualifying window at each start, then suppress
      // overlaps so the same breakout isn't listed at every possible length.
      const candidates=[];
      for(let a=first;a<=last-minimum;a++){
        const left=Math.max(0,a-reference);
        let best=null,peak=0;
        for(let b=a+1;b<=last;b++){
          peak=Math.max(peak,values[b-1]);
          const len=b-a;
          if(len<minimum) continue;
          const right=Math.min(n,b+reference), count=a-left+right-b;
          if(count<12) continue;
          const usual=(impact[a]-impact[left]+impact[right]-impact[b])/count;
          const run=avg(impact,a,b), lift=run-usual;
          // Require a meaningful raw gain and a sustained lift even after
          // dropping the biggest game. A floor stabilizes low-minute baselines.
          if(run<20 || lift<8 || lift<.30*usual ||
             (impact[b]-impact[a]-peak)/(len-1)<usual+5) continue;
          const score=lift*Math.sqrt(run/(usual+12))*Math.pow(len/5,.24)*
            Math.sqrt(count/(count+12));
          if(best && score<=best.score) continue;
          let strong=0;
          for(let i=a;i<b;i++) if(values[i]>=usual+4) strong++;
          if(strong>=.7*len) best={a,b,left,right,count,score};
        }
        if(best) candidates.push(best);
      }
      const used=new Set();
      for(const c of candidates.sort((x,y)=>y.score-x.score)){
        const {a,b,left,right,count,score}=c;
        let overlaps=false;
        for(let i=a;i<b;i++) if(used.has(i)){overlaps=true;break;}
        if(overlaps) continue;
        const teams=new Set(), lines=[];
        let playoffs=0;
        for(let i=a;i<b;i++){
          used.add(i);
          const j=order[i],g=games[log[j]];
          teams.add(g.team);
          playoffs+=g.post;
          lines.push([i-first+1,g.post,g.opp,...log.slice(j+1,j+6)]);
        }
        results.push({year,teams:[...teams],playoffs,lines,score,count,
          run:sums.slice(0,5).map(s=>avg(s,a,b)),
          usual:sums.slice(0,5).map(s=>(s[a]-s[left]+s[right]-s[b])/count)});
      }
    }
    return results;
  }

  async function scan(file,stream,report){
    const names=new Map(),logs=new Map(),games=[],years=new Set(),seen=new Set();
    let boxes=0;
    await stream.forEachTopLevelArrayItem(file,'games',g=>{
      const year=Number(g?.season ?? g?.year);
      if(!Number.isInteger(year)||year<1 || g.allStar || g.exhibition) return;
      const teams=Array.isArray(g.teams)?g.teams:[g.won,g.lost];
      if(teams.length!==2 || teams.some(t=>!t || Number(t.tid)<0)) return;
      if(g.gid!=null){
        const key=year+':'+g.gid;
        if(seen.has(key)) return;
        seen.add(key);
      }
      const labels=teams.map(t=>[t.region,t.name].filter(Boolean).join(' ')||t.abbrev||('Team '+t.tid));
      let appeared=false;
      teams.forEach((team,side)=>{
        const index=games.length;
        games.push({year,post:g.playoffs?1:0,day:Number(g.day)||0,id:Number(g.gid??boxes),
          team:labels[side],opp:teams[1-side].abbrev||labels[1-side]});
        for(const p of Array.isArray(team.players)?team.players:[]){
          if(p?.pid==null || Number(p.pid)<0) continue;
          const s=p.stats||p.stat||p;
          const min=p.min??p.minutes??s.min??s.minutes;
          if(min!=null && !(Number(min)>0)) continue;
          const stat=k=>Number(p[k]??s[k])||0;
          const pts=stat('pts'),reb=Number(p.trb??p.reb??s.trb??s.reb??(stat('orb')+stat('drb')))||0;
          const ast=stat('ast'),stl=stat('stl'),blk=stat('blk');
          if(min==null && !(pts+reb+ast+stl+blk+stat('fga')+stat('tov')+stat('pf'))) continue;
          const pid=Number(p.pid);
          if(!Number.isSafeInteger(pid)) continue;
          if(!logs.has(pid)) logs.set(pid,[]);
          if(!names.has(pid) && nameOf(p)) names.set(pid,nameOf(p));
          logs.get(pid).push(index,pts,reb,ast,stl,blk);
          appeared=true;
        }
      });
      if(appeared){years.add(year);boxes++;}
      if(appeared && boxes%2000===0) report('Reading box scores · '+boxes.toLocaleString()+' games');
    });
    if([...logs.keys()].some(pid=>!names.has(pid))){
      report('Looking up player names…');
      await stream.forEachTopLevelArrayItem(file,'players',p=>{
        if(p && logs.has(Number(p.pid)) && nameOf(p)) names.set(Number(p.pid),nameOf(p));
      });
    }
    const results=[];
    let done=0;
    report('Comparing player streaks…');
    for(const [pid,log] of logs){
      if(log.length>=6*(minimum+12)){
        for(const row of analyze(log,games)) results.push({...row,pid,name:names.get(pid)||'Player #'+pid});
      }
      logs.delete(pid);
      if(++done%500===0) report('Compared '+done.toLocaleString()+' players');
    }
    results.sort((a,b)=>b.score-a.score||b.year-a.year||a.pid-b.pid);
    return {results,boxes,years:years.size};
  }

  if(typeof document==='undefined'){
    self.window=self;
    self.onmessage=async event=>{
      try{
        importScripts('./large-file-loader.js?v=20261027-direct-team-import');
        const data=await scan(event.data,self.DBLLeagueStream,message=>self.postMessage({message}));
        self.postMessage({data});
      }catch(error){self.postMessage({error:String(error)});}
    };
    return;
  }

  const panel=document.getElementById('notableStreaksPanel'),hub=window.DBLLeagueFileHub;
  if(!panel||!hub) return;
  const src=document.currentScript.src;
  const status=panel.querySelector('[role=status]'),list=panel.querySelector('ol');
  const more=panel.querySelector('button');
  let file=null,job=null,data=null,shown=0;
  const el=(tag,value,cls)=>{
    const node=document.createElement(tag);
    if(value!=null) node.textContent=value;
    if(cls) node.className=cls;
    return node;
  };
  function page(){
    const end=Math.min(data.results.length,shown+25);
    for(;shown<end;shown++){
      const r=data.results[shown],len=r.lines.length;
      const phase=!r.playoffs?'Regular season':r.playoffs===len?'Playoffs':'Regular season + playoffs';
      const item=el('li'),head=el('div',null,'streak-head'),title=el('div');
      title.append(el('strong',r.name),el('div',r.year+' · '+r.teams.join(' / ')+' · '+phase,'subtle'));
      head.append(el('span',String(shown+1),'streak-rank'),title,el('b',len+' games'));
      const table=el('table');
      function row(target,labels,header=false){
        const tr=el('tr');
        labels.forEach((v,i)=>tr.append(el(header||i===0?'th':'td',v)));
        target.append(tr);
      }
      row(table,['Per game',...fields],true);
      row(table,['Streak',...r.run.map(v=>v.toFixed(1))]);
      row(table,['Usual',...r.usual.map(v=>v.toFixed(1))]);
      const details=el('details');
      details.append(el('summary','Appearances '+r.lines[0][0]+'–'+r.lines[len-1][0]+' · Game log'));
      details.addEventListener('toggle',()=>{
        if(!details.open||details.querySelector('table')) return;
        const log=el('table');
        row(log,['Game / Opp.',...fields],true);
        for(const [i,post,opp,...stats] of r.lines) row(log,[i+(post?' PO':'')+' · '+opp,...stats]);
        details.append(el('p','Usual averages use '+r.count+' surrounding appearances. PO indicates playoffs.','subtle'),log);
      });
      item.append(head,table,details);
      list.append(item);
    }
    more.hidden=shown>=data.results.length;
    more.textContent='Show more streaks';
  }
  function start(){
    if(!file||panel.hidden||job||data) return;
    status.textContent='Reading historical box scores…';
    more.hidden=true;
    function fail(error){
      console.warn('Streak analysis failed',error);
      job?.terminate();job=null;
      status.textContent='Couldn’t analyze this export. Try again or load a file with game box scores.';
      more.textContent='Try again';more.hidden=false;
    }
    try{
      const worker=job=new Worker(src);
      worker.onerror=e=>{if(job===worker)fail(e.message);};
      worker.onmessage=({data:msg})=>{
        if(job!==worker)return;
        if(msg.error) return fail(msg.error);
        if(msg.message){status.textContent=msg.message;return;}
        data=msg.data;
        worker.terminate();job=null;
        status.textContent=!data.boxes?'No individual game logs found. Include games and player box scores in the league export.':
          data.results.length.toLocaleString()+' qualifying streaks · '+data.boxes.toLocaleString()+' games across '+data.years+' season'+(data.years===1?'':'s')+' with box scores';
        page();
      };
      worker.postMessage(file);
    }catch(error){fail(error);}
  }
  function accept(next){
    if(file===next)return;
    job?.terminate();job=null;file=next;data=null;shown=0;
    list.replaceChildren();more.hidden=true;
    status.textContent=file?'Ready to analyze game logs.':'Load a league file with player box scores.';
    start();
  }
  more.addEventListener('click',()=>data?page():start());
  hub.subscribe(({file})=>accept(file));
  window.addEventListener('dbl:tab-change',e=>{if(e.detail?.panelId===panel.id)start();});
  accept(hub.getCurrentFile?.()||null);
})();
