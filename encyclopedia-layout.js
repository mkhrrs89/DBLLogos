// Modular, collapsed-by-default encyclopedia articles and table-derived charts.
(function layout(){
  'use strict';
  const make=(tag,cls,txt)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(txt!==undefined)n.textContent=txt;return n};
  const normalize=s=>String(s??'').normalize('NFKC').trim().replace(/\s+/g,' ').toLowerCase();
  function details(title,cls='ency-module'){
    const node=make('details',cls);
    const head=make('summary','ency-module-summary');
    head.append(make('span','ency-module-title',title));
    const body=make('div','ency-module-body');
    node.append(head,body);return {node,head,body};
  }
  function number(raw){
    let s=String(raw).trim().replace(/−/g,'-');
    if(!/^[+-]?(?:\d{1,3}(?:,\d{3})+|\d+|\d*\.\d+)(?:\.\d+)?%?$/.test(s))return null;
    const n=Number(s.replace(/[,%]/g,''));return Number.isFinite(n)?n:null;
  }
  function chartModel(table){
    const head=Array.from(table.tHead?.rows?.[0]?.cells||[],c=>c.textContent.trim());
    const rows=Array.from(table.tBodies||[]).flatMap(b=>Array.from(b.rows,r=>Array.from(r.cells,c=>c.textContent.trim())));
    if(head.length<2||rows.length<2||rows.length>100||rows.some(r=>r.length!==head.length))return null;
    const label=head.findIndex(h=>/^(player|club|team|name|season|year|opponent|franchise|category|contest|game|date)$/i.test(h));
    const key=label<0?0:label;
    const metrics=head.map((title,i)=>({title,i})).filter(m=>m.i!==key&&!/^(rank|no\.?|number|id|pid|year|season)$/i.test(m.title)&&rows.every(r=>number(r[m.i])!==null));
    if(!metrics.length)return null;
    return {head,rows,key,metrics};
  }
  function chart(table){
    const model=chartModel(table);if(!model)return null;
    const {node,body}=details('Compare on a chart','ency-chart-toggle');
    const label=make('label','ency-chart-label','Metric');
    const select=make('select','ency-chart-select');select.setAttribute('aria-label','Chart metric');
    for(const m of model.metrics){const option=make('option','',m.title);option.value=String(m.i);select.append(option)}
    label.append(select);const plot=make('div','ency-chart-plot');body.append(label,plot);
    function draw(){
      const idx=Number(select.value||model.metrics[0].i);
      const data=model.rows.map(r=>({name:r[model.key],value:number(r[idx]),display:r[idx]}));
      const low=Math.min(0,...data.map(r=>r.value)),high=Math.max(0,...data.map(r=>r.value)),span=high-low||1;
      const zero=-low/span*100;
      plot.replaceChildren(make('p','ency-chart-note',model.head[idx]+' · '+data.length+' entries · bars share a zero baseline'));
      for(const r of data){
        const item=make('div','ency-chart-row'),track=make('div','ency-chart-track'),bar=make('span','ency-chart-bar'),line=make('span','ency-chart-zero');
        const pos=(r.value-low)/span*100;
        bar.style.left=Math.min(pos,zero)+'%';bar.style.width=Math.abs(pos-zero)+'%';
        line.style.left=zero+'%';track.append(bar,line);
        item.append(make('span','ency-chart-name',r.name),track,make('span','ency-chart-value',r.display));plot.append(item);
      }
    }
    select.addEventListener('change',draw);node.addEventListener('toggle',()=>{if(node.open&&!plot.childNodes.length)draw()});return node;
  }
  function tableBlock(table,lookup){
    const chartNode=chart(table);
    const head=Array.from(table.tHead?.rows?.[0]?.cells||[],c=>normalize(c.textContent));
    const idx=head.findIndex(h=>/^(player|club|team|franchise)$/.test(h));
    if(idx>=0){
      const kind=head[idx]==='player'?'players':'franchises';
      for(const tbody of Array.from(table.tBodies||[]))for(const row of Array.from(tbody.rows)){
        const cell=row.cells[idx];if(!cell||cell.querySelector('a,button'))continue;
        const name=cell.textContent.trim();if(name.length<3||name.length>100)continue;
        cell.replaceChildren(lookup(name,kind));
      }
    }
    const box=make('div','ency-table-block'),wrap=make('div','ency-table-scroll');
    wrap.tabIndex=0;wrap.setAttribute('role','region');wrap.setAttribute('aria-label','Scrollable data table');
    wrap.append(table);box.append(wrap);if(chartNode)box.append(chartNode);return box;
  }
  function groupNodes(nodes){
    const root={items:[]},stack=[{depth:0,group:root}];
    for(const node of nodes){
      if(node.nodeType===3&&!node.textContent.trim())continue;
      const heading=/^H([1-6])$/.exec(node.tagName||'');
      if(heading){
        // Legacy season pages mix H1/H2/H3 at the same logical level.
        const depth=Math.max(1,Number(heading[1])-2);
        while(stack.length>1&&stack.at(-1).depth>=depth)stack.pop();
        const group={title:node.textContent.trim(),items:[]};
        stack.at(-1).group.items.push(group);stack.push({depth,group});
      }else stack.at(-1).group.items.push({node});
    }
    return root;
  }
  function factTiles(list){
    if(list.tagName!=='UL')return null;
    const items=Array.from(list.children);
    if(items.length<3||items.length>24||items.some(li=>li.tagName!=='LI'||li.querySelector('a,img,ul,ol,table,br,code')))return null;
    const facts=items.map(li=>{
      const t=li.textContent.trim(),i=t.indexOf(':');
      if(i<2||i>75||i===t.length-1||t.length>240)return null;
      return {label:t.slice(0,i).trim(),value:t.slice(i+1).trim()};
    });
    if(facts.some(v=>!v||!v.value))return null;
    const grid=make('div','ency-facts-grid');
    for(const f of facts){
      const tile=make('div','ency-fact-tile');
      tile.append(make('span','ency-fact-label',f.label),make('span','ency-fact-value',f.value));
      grid.append(tile);
    }
    return grid;
  }
  function organize(fragment,{lookup,imagesFor,fieldLabel}){
    const root=groupNodes(Array.from(fragment.childNodes));
    function renderGroup(group,level){
      const grid=make('div','ency-subgrid');
      let run=null;
      const flush=()=>{if(run){grid.append(run);run=null}};
      for(const item of group.items){
        if(item.title!==undefined){
          flush();const sub=details(item.title,'ency-subsection');
          sub.body.append(renderGroup(item,level+1));
          const photos=imagesFor(item.title);if(photos){sub.body.classList.add('ency-has-illustration');sub.body.append(photos);}
          const candidate=item.title.match(/^(.+?)\s+[—–]\s+.+(?:Age\s+\d+|years? old)/i);
          if(candidate)sub.body.append(lookup(candidate[1],'players','Explore player →'));
          if(/^(charter clubs|teams|franchises|participating clubs)$/i.test(group.title||'')&&!candidate)sub.body.append(lookup(item.title,'franchises','Explore franchise →'));
          if(item.items.some(i=>i.node?.tagName==='TABLE'))sub.node.classList.add('ency-table-section');
          grid.append(sub.node);
        }else{
          const n=item.node;
          if(n.tagName==='TABLE'){flush();grid.append(tableBlock(n,lookup));continue}
          const facts=factTiles(n);if(facts){flush();grid.append(facts);continue}
          if(!run)run=make('div','ency-prose-block');
          run.append(n);
        }
      }
      flush();return grid;
    }
    const out=renderGroup(root,0),photos=imagesFor(fieldLabel);
    if(!photos)return out;
    const split=make('div','ency-has-illustration');split.append(out,photos);return split;
  }
  window.DBLEncyclopediaLayout=Object.freeze({details,organize,chartModel,number,normalize,groupNodes,factTiles});
})();
