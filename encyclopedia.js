// Read-only Pages CMS archive. GitHub main is the source of truth; no local data is written.
(function encyclopedia(){
  'use strict';
  const panel=document.getElementById('encyclopediaPanel');
  if(!panel)return;
  const $=id=>document.getElementById(id);
  const categories={seasons:'Seasons',players:'Players',franchises:'Franchises',moments:'Historic Moments',stories:'Stories',history:'League History'};
  const fields={
    seasons:[['storylines','Major storylines'],['developments','League developments'],['postseason','Postseason recap'],['legacy','Historical significance'],['body','Additional lore']],
    players:[['personality','Personality'],['background','Early life'],['career','Career narrative'],['legacy','Legacy'],['body','Additional lore']],
    franchises:[['identity','Franchise identity'],['history','Franchise history'],['rivalries','Rivalries'],['traditions','Traditions and culture'],['body','Additional lore']],
    moments:[['body','Full story']],stories:[['body','Full story']],history:[['body','Full history']]
  };
  const repo='mkhrrs89/DBLLogos',api='https://api.github.com/repos/'+repo;
  const PAGE=24;
  const portraits=window.DBLEncyclopediaPortraits;
  const layout=window.DBLEncyclopediaLayout;
  let historyStack=[];
  const hub=window.DBLLeagueFileHub, stream=window.DBLLeagueStream;
  let portraitFile=null, portraitIndex=null, portraitRun=0, portraitState='idle';
  let portraitMatches=new WeakMap();
  const narrativeKinds=new Set(['stories','moments','seasons','history']);
  const emptyPortraitIndex=portraits?.create();
  let entries=[],revision='',ready=false,loading=false,error='',category='',limit=PAGE,selected=null,run=0,matched=[],timer,libsPromise;
  const browse=$('encyBrowse'),article=$('encyArticle'),search=$('encySearch'),year=$('encyYear'),status=$('encyStatus'),sort=$('encySort'),results=$('encyResults'),message=$('encyMessage'),more=$('encyMore'),random=$('encyRandom'),refresh=$('encyRefresh'),categoryBox=$('encyCategories');
  const str=v=>typeof v==='string'?v:typeof v==='number'?String(v):'';
  const make=(tag,cls,txt)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(txt!==undefined)n.textContent=txt;return n};
  const button=(txt,handler,cls='ency-button')=>{const n=make('button',cls,txt);n.type='button';n.addEventListener('click',handler);return n};
  function pathUrl(path,rev=revision){return 'https://raw.githubusercontent.com/'+repo+'/'+rev+'/'+path.split('/').map(encodeURIComponent).join('/')}
  function resolveUrl(value,record){
    if(typeof value!=='string'||!value.trim())return '';
    let raw=value.trim();
    try{
      if(/^https?:\/\//i.test(raw)){const u=new URL(raw);return u.protocol==='https:'&&!u.username&&!u.password?u.href:''}
      if(/^[a-z][a-z0-9+.-]*:|^\/\//i.test(raw))return '';
      // Pages CMS stores image paths from the repository root; ordinary Markdown
      // relative paths are resolved relative to the current entry.
      const root=raw.startsWith('/')||raw.startsWith('lore/')||raw.startsWith('assets/');
      const u=new URL(raw.replace(/^\/+/,''),'https://repository.invalid/'+(root?'':record.path.slice(0,record.path.lastIndexOf('/')+1)));
      if(u.origin!=='https://repository.invalid')return '';
      const path=decodeURIComponent(u.pathname).replace(/^\/+/,'');
      return pathUrl(path,record.rev)+u.search+u.hash;
    }catch(_){return ''}
  }
  function loadScript(url,available){
    if(available())return Promise.resolve();
    return new Promise((resolve,reject)=>{
      const s=document.createElement('script');s.src=url;s.async=true;
      const fail=()=>{clearTimeout(timeout);s.remove();reject(Error('Could not load the article reader.'))};
      const timeout=setTimeout(fail,15000);
      s.onload=()=>{clearTimeout(timeout);if(available())resolve();else fail()};
      s.onerror=fail;document.head.appendChild(s);
    });
  }
  function libraries(){
    if(!libsPromise)libsPromise=Promise.all([
      loadScript('https://cdn.jsdelivr.net/npm/js-yaml@4.1.1/dist/js-yaml.min.js',()=>typeof window.jsyaml?.load==='function'),
      loadScript('https://cdn.jsdelivr.net/npm/marked@15.0.12/lib/marked.umd.js',()=>typeof window.marked?.parse==='function'),
      loadScript('https://cdn.jsdelivr.net/npm/dompurify@3.2.7/dist/purify.min.js',()=>typeof window.DOMPurify?.sanitize==='function')
    ]).catch(e=>{libsPromise=null;throw e});
    return libsPromise;
  }
  async function get(url){
    const response=await fetch(url,{cache:'no-store',credentials:'omit',signal:AbortSignal.timeout?AbortSignal.timeout(20000):undefined});
    if(!response.ok){
      if(response.status===403||response.status===429)throw Error('GitHub is temporarily limiting requests. Try Refresh again later.');
      throw Error('GitHub returned HTTP '+response.status+'.');
    }
    return response;
  }
  function parse(raw,record){
    raw=raw.replace(/^\uFEFF/,'').replace(/\r\n/g,'\n');
    const front=raw.match(/^---[ \t]*\n([\s\S]*?)\n(?:---|\.\.\.)[ \t]*(?:\n|$)/);
    if(raw.startsWith('---\n')&&!front)throw Error('Unclosed YAML front matter.');
    const data=front?(window.jsyaml.load(front[1],{schema:window.jsyaml.JSON_SCHEMA})||{}):{};
    if(typeof data!=='object'||Array.isArray(data))throw Error('Invalid YAML front matter.');
    const title=str(data.title).trim()||record.path.split('/').pop().replace(/\.md$/i,'').replace(/[-_]/g,' ');
    const y=Number(data.year||data.start_year||data.founded||(record.kind==='seasons'?record.path.match(/\/(\d{4})\.md$/)?.[1]:0));
    const end=Number(data.end_year||y);
    const body=front?raw.slice(front[0].length).trim():raw.trim();
    return {data,title,year:Number.isInteger(y)&&y>=1000&&y<=9999?y:null,end:Number.isInteger(end)&&end>=y&&end<=9999?end:null,body,status:str(data.status).trim(),image:str(data.cover||data.portrait||data.logo||data.image),summary:str(data.summary||data.subtitle),searchText:[title,record.kind,raw].join(' ').toLowerCase()};
  }
  async function read(record){
    if(record.value||record.failed)return;
    if(!record.promise)record.promise=(async()=>{
      try{
        await libraries();
        record.value=parse(await (await get(pathUrl(record.path,record.rev))).text(),record);
      }catch(e){record.failed=true;console.warn('Encyclopedia entry:',record.path,e)}
    })();
    await record.promise;
  }
  function baseEntries(){return category&&category!=='all'?entries.filter(r=>r.kind===category):entries}
  function isCurrent(v){return !v.status||v.status.toLowerCase()==='canon'}
  function eligible(r){
    const v=r.value;if(!v)return false;
    const s=status.value;
    if(s==='current'&&!isCurrent(v))return false;
    if(s!=='all'&&s!=='current'&&v.status.toLowerCase()!==s.toLowerCase())return false;
    if(year.value&&(!v.year||Number(year.value)<v.year||Number(year.value)>(v.end||v.year)))return false;
    return search.value.trim().toLowerCase().split(/\s+/).every(q=>v.searchText.includes(q));
  }
  function updateYears(){
    const previous=year.value,set=new Set();
    for(const r of baseEntries()){
      const v=r.value;if(!v?.year)continue;
      // Bound malformed or very broad spans; the range still filters correctly.
      for(let y=v.year;y<=Math.min(v.end||v.year,v.year+250);y++)set.add(y);
    }
    if(previous)set.add(Number(previous));
    const choices=[...set].sort((a,b)=>a-b);
    year.replaceChildren(new Option('Any year',''),...choices.map(y=>new Option(String(y),String(y))));
    year.value=previous;
  }
  function renderCategories(){
    categoryBox.replaceChildren();
    for(const [key,label] of [['all','All entries'],...Object.entries(categories)]){
      const count=key==='all'?entries.length:entries.filter(r=>r.kind===key).length;
      const b=button('',()=>choose(key),'ency-category');
      b.setAttribute('aria-pressed',String(category===key));
      b.append(make('span','ency-category-name',label),make('span','ency-category-count',ready?count+' '+(count===1?'entry':'entries'):'Browse'));
      categoryBox.append(b);
    }
  }
  function featuredPlayers(record){
    if(!record.value||!narrativeKinds.has(record.kind))return [];
    if(portraitMatches.has(record.value))return portraitMatches.get(record.value);
    const matches=(portraitIndex||emptyPortraitIndex)?.match(record.value,4)||[];
    portraitMatches.set(record.value,matches);
    return matches;
  }
  function refreshPortraitViews(){
    portraitMatches=new WeakMap();
    if(panel.hidden)return;
    if(selected)renderArticlePortraits(selected);
    else render();
  }
  async function ensurePortraits(){
    if(panel.hidden||!portraits||!stream?.forEachTopLevelArrayItem||!hub)return;
    const file=hub.getCurrentFile();
    if(file===portraitFile&&(portraitState==='loading'||portraitState==='ready'||portraitState==='error'))return;
    portraitFile=file;portraitIndex=null;
    const token=++portraitRun;
    portraitState=file?'loading':'idle';
    refreshPortraitViews();
    if(!file)return;
    const next=portraits.create();
    try{
      await stream.forEachTopLevelArrayItem(file,'players',row=>{
        if(token!==portraitRun)throw Error('Portrait scan superseded');
        next.add(row);
      });
      if(token!==portraitRun||hub.getCurrentFile()!==file)return;
      next.finish();portraitIndex=next;portraitState='ready';
    }catch(e){
      if(token!==portraitRun||hub.getCurrentFile()!==file)return;
      portraitState='error';console.warn('Encyclopedia portrait index:',e);
    }
    refreshPortraitViews();
  }
  function cover(record,cls){
    const editorial=resolveUrl(record.value.image,record);
    // Story thumbnails may use a verified player photo when no editorial
    // cover is provided; the article itself retains its original cover.
    const player=!editorial&&!cls?featuredPlayers(record).find(p=>p.url):null;
    const url=editorial||player?.url;if(!url)return null;
    const img=make('img',cls);img.src=url;img.alt=player?.name||'';img.loading='lazy';img.decoding='async';img.referrerPolicy='no-referrer';img.addEventListener('error',()=>img.remove(),{once:true});return img;
  }
  function renderArticlePortraits(record){
    const host=article.querySelector('.ency-story-portraits');
    if(!host||selected!==record)return;
    const players=featuredPlayers(record);
    host.replaceChildren();
    host.hidden=false;
    if(!players.length){host.append(make('p','ency-portrait-note',portraitState==='loading'?'Looking up players…':'No matching portraits yet. Load a league file or add photos in Pages CMS.'));return;}
    host.append(make('h4','ency-portrait-heading','Players in this story'));
    const grid=make('div','ency-portrait-grid');
    for(const player of players){
      const figure=make('figure','ency-portrait');
      const frame=make('div','ency-portrait-frame');
      const placeholder=make('span','ency-portrait-placeholder',portraitState==='loading'?'Finding portrait…':'Photo unavailable');
      frame.append(placeholder);
      if(player.url){
        const img=make('img','ency-player-photo');
        img.alt=player.name;img.loading='lazy';img.decoding='async';img.referrerPolicy='no-referrer';
        img.classList.add('is-pending');
        img.addEventListener('load',()=>{img.classList.remove('is-pending');placeholder.hidden=true;},{once:true});
        img.addEventListener('error',()=>{img.remove();placeholder.hidden=false;placeholder.textContent='Photo unavailable';},{once:true});
        frame.append(img);img.src=player.url;
      }
      const caption=make('figcaption','ency-portrait-name');
      caption.append(lookupButton(player.name,'players'));
      figure.append(frame,caption);
      grid.append(figure);
    }
    host.append(grid);
    if(portraitState==='loading')host.append(make('p','ency-portrait-note','Looking up players in your latest league file…'));
    else if(!portraitFile)host.append(make('p','ency-portrait-note','Load a league file to display the associated player portraits.'));
    else if(portraitState==='error')host.append(make('p','ency-portrait-note','Could not read player portraits from this league file.'));
  }
  function meta(r){
    const v=r.value,d=v.data;
    const span=v.year?(v.end&&v.end!==v.year?v.year+'–'+v.end:String(v.year)):'';
    return [categories[r.kind],span,str(d.category),v.status].filter(Boolean).join(' · ');
  }
  function render(){
    if(selected)return;
    $('encyResultsTitle').textContent=category?(categories[category]||'All entries'):'Explore the archive';
    if(!ready){results.replaceChildren();message.textContent=loading?'Connecting to GitHub…':error||'Open the archive to load saved lore.';more.hidden=true;random.hidden=true;return}
    updateYears();
    if(!category&&!search.value.trim()&&!year.value){
      results.replaceChildren();matched=[];more.hidden=true;random.hidden=true;
      message.textContent=error||(!entries.length?'No lore has been saved yet. Create your first entry in Pages CMS, save it to main, then tap Refresh.':'Choose a collection or search across the archive. Your lore is loaded only when you browse it.');
      return;
    }
    const pool=baseEntries(),pending=pool.filter(r=>!r.value&&!r.failed).length,fail=pool.filter(r=>r.failed).length;
    matched=pool.filter(eligible).sort((a,b)=>{
      if(sort.value==='title')return a.value.title.localeCompare(b.value.title);
      const ay=a.value.year??(sort.value==='oldest'?Infinity:-Infinity),by=b.value.year??(sort.value==='oldest'?Infinity:-Infinity);
      return (sort.value==='oldest'?ay-by:by-ay)||a.value.title.localeCompare(b.value.title);
    });
    const frag=document.createDocumentFragment();
    for(const record of matched.slice(0,limit)){
      const v=record.value,b=button('',()=>openEntry(record),'ency-card'),img=cover(record);
      if(img)b.append(img);
      const info=make('span','ency-card-info');
      info.append(make('span','ency-meta',meta(record)),make('span','ency-card-title',v.title));
      const preview=v.summary||v.body.replace(/[#*_`]/g,'').trim();
      if(preview)info.append(make('span','ency-excerpt',preview.slice(0,260)));
      b.append(info);frag.append(b);
    }
    results.replaceChildren(frag);
    more.hidden=matched.length<=limit;random.hidden=matched.length===0;
    const parts=[matched.length+' '+(matched.length===1?'match':'matches')+(pending?' so far':'')];
    if(pending)parts.push('Loading '+pending+' remaining…');
    if(fail)parts.push(fail+' could not be read; Refresh to retry');
    if(!matched.length&&!pending&&!fail)parts.push(pool.length?'Try different filters or show all canon statuses.':'This collection is empty.');
    if(error)parts.push(error);
    message.textContent=parts.join(' · ');
  }
  async function hydrate(){
    const token=++run;render();
    if(!ready||(!category&&!search.value.trim()&&!year.value))return;
    const pool=baseEntries();
    for(let i=0;i<pool.length;i+=6){
      if(token!==run)return;
      await Promise.all(pool.slice(i,i+6).map(read));
      if(token!==run)return;
      render();
    }
  }
  function choose(key){
    category=category===key?'':key;
    if(!category){search.value='';year.value=''}
    limit=PAGE;renderCategories();void hydrate();
  }
  async function loadIndex(force=false){
    if(loading||ready&&!force)return;
    loading=true;refresh.disabled=true;error='';render();
    try{
      const branch=await (await get(api+'/branches/main')).json();
      const sha=branch.commit?.sha,tree=branch.commit?.commit?.tree?.sha;
      if(!/^[a-f0-9]{40}$/.test(sha||'')||!/^[a-f0-9]{40}$/.test(tree||''))throw Error('Unexpected GitHub branch response.');
      const list=await (await get(api+'/git/trees/'+tree+'?recursive=1')).json();
      if(list.truncated||!Array.isArray(list.tree))throw Error('The repository index was incomplete.');
      const prior=new Map(entries.map(r=>[r.path,r]));
      entries=list.tree.filter(r=>r.type==='blob'&&/^lore\/(?:seasons|players|franchises|moments|stories|history)\/.+\.md$/i.test(r.path))
        .map(r=>{
          const old=prior.get(r.path);
          if(old?.sha===r.sha&&old.value)return {...old,rev:sha};
          return {path:r.path,kind:r.path.split('/')[1],sha:r.sha,rev:sha,value:null,failed:false};
        });
      revision=sha;ready=true;
      if(selected){selected=null;historyStack=[];article.hidden=true;browse.hidden=false}
      renderCategories();void hydrate();
    }catch(e){error=e.message||'Could not load the repository. Refresh to try again.';console.warn('Encyclopedia index:',e)}
    finally{loading=false;refresh.disabled=false;render()}
  }
  function rich(value,record,fieldLabel){
    const box=make('div','ency-rich');
    const fragment=window.DOMPurify.sanitize(window.marked.parse(str(value),{async:false}),{
      RETURN_DOM_FRAGMENT:true,
      ALLOWED_TAGS:['p','br','strong','b','em','i','s','del','h1','h2','h3','h4','h5','h6','ul','ol','li','blockquote','pre','code','hr','a','img','table','thead','tbody','tr','th','td'],
      ALLOWED_ATTR:['href','src','alt','title','colspan','rowspan']
    });
    for(const img of fragment.querySelectorAll('img')){
      const url=resolveUrl(img.getAttribute('src'),record);
      if(!url){img.remove();continue}
      img.src=url;img.loading='lazy';img.decoding='async';img.referrerPolicy='no-referrer';
    }
    for(const link of fragment.querySelectorAll('a')){
      const url=resolveUrl(link.getAttribute('href'),record);
      if(!url){link.removeAttribute('href');continue}
      const target=entries.find(r=>pathUrl(r.path,record.rev)===url);
      link.href=url;link.rel='noopener noreferrer';link.target='_blank';
      if(target)link.addEventListener('click',async e=>{e.preventDefault();await read(target);if(target.value)openLinked(target);else window.open(url,'_blank','noopener,noreferrer')});
    }
    box.append(layout.organize(fragment,{lookup:lookupButton,imagesFor:title=>gallery(record,title),fieldLabel}));return box;
  }

  function openLinked(record){
    if(!record.value||selected===record)return;
    if(selected)historyStack.push(selected);
    openEntry(record);
  }
  async function readBatch(records){
    for(let i=0;i<records.length;i+=6)await Promise.all(records.slice(i,i+6).map(read));
  }
  function lookupButton(name,kind,label){
    const b=button(label||name,async()=>{
      const origin=selected;b.disabled=true;
      try{
        const pool=entries.filter(r=>r.kind===kind);
        await readBatch(pool);
        if(selected!==origin)return;
        const norm=layout.normalize(name);
        const exact=pool.filter(r=>r.value&&isCurrent(r.value)&&layout.normalize(r.value.title)===norm);
        if(exact.length===1){openLinked(exact[0]);return}
        // Never create invented pages. Search the archive if a biography or
        // franchise entry has not yet been authored in Pages CMS.
        selected=null;historyStack=[];article.hidden=true;browse.hidden=false;
        category=pool.length?kind:'all';search.value=name;year.value='';limit=PAGE;renderCategories();void hydrate();
        $('encyResultsTitle').scrollIntoView({block:'nearest'});
      }finally{b.disabled=false}
    },'ency-inline-link');
    b.title='Open matching '+(kind==='players'?'player':'franchise')+' lore or search the archive';
    return b;
  }
  function gallery(record,sectionTitle){
    const images=Array.isArray(record.value.data.gallery)?record.value.data.gallery:[];
    const filtered=sectionTitle?images.filter(p=>p&&layout.normalize(p.section)===layout.normalize(sectionTitle)):images;
    const grid=make('div','ency-gallery-grid');
    for(const item of filtered){
      if(!item||typeof item!=='object')continue;
      const url=resolveUrl(item.image,record);if(!url)continue;
      const figure=make('figure','ency-gallery-item'),link=make('a','ency-gallery-link'),img=make('img','ency-gallery-photo');
      link.href=url;link.target='_blank';link.rel='noopener noreferrer';
      img.src=url;img.alt=str(item.caption)||'Archive photograph';img.loading='lazy';img.decoding='async';img.referrerPolicy='no-referrer';
      img.addEventListener('error',()=>{img.remove();link.textContent='Image unavailable'},{once:true});
      link.append(img);figure.append(link);
      const caption=str(item.caption)||(!sectionTitle?str(item.section):'');
      if(caption)figure.append(make('figcaption','ency-gallery-caption',caption));
      grid.append(figure);
    }
    return grid.childElementCount?grid:null;
  }
  function relatedModule(record){
    const module=layout.details('Related pages & further reading','ency-module ency-wide');
    const body=module.body;let loaded=false;
    module.node.addEventListener('toggle',async()=>{
      if(!module.node.open||loaded)return;loaded=true;
      body.replaceChildren(make('p','ency-message','Finding related entries…'));
      const refs=record.value.data.related||{};
      const paths=new Set(Object.values(refs).flat().filter(v=>typeof v==='string').map(p=>p.replace(/^\/+/,'')));
      const explicit=entries.filter(r=>r!==record&&paths.has(r.path));
      const year=record.value.year;
      const potential=entries.filter(r=>r!==record&&(paths.has(r.path)||(year&&(r.kind!=='players'&&r.kind!=='franchises'))));
      await readBatch(potential);
      if(selected!==record||!module.node.isConnected)return;
      body.replaceChildren();
      const list=make('div','ency-related-grid');
      const matching=potential.filter(r=>r.value&&isCurrent(r.value)&&(paths.has(r.path)||(year&&r.value.year&&r.value.year<=year&&(r.value.end||r.value.year)>=year)));
      for(const r of matching){
        const b=button('',()=>openLinked(r),'ency-related-card');
        b.append(make('span','ency-meta',categories[r.kind]),make('span','ency-related-title',r.value.title));list.append(b);
      }
      if(matching.length)body.append(list);
      else body.append(make('p','ency-message','No related canon entries have been created yet. Add them in Pages CMS and select them in Related pages.'));
      const missing=[...paths].filter(p=>!explicit.some(r=>r.path===p));
      if(missing.length)body.append(make('p','ency-message',missing.length+' linked page(s) are not currently in the archive.'));
      if(year)body.append(button('Browse all lore from '+year,()=>{
        selected=null;historyStack=[];article.hidden=true;browse.hidden=false;category='all';search.value='';
        $('encyYear').replaceChildren(new Option('Any year',''),new Option(String(year),String(year)));$('encyYear').value=String(year);
        limit=PAGE;renderCategories();void hydrate();
      }));
    });
    return module.node;
  }
  function back(){
    if(historyStack.length){openEntry(historyStack.pop());return;}
    selected=null;article.hidden=true;browse.hidden=false;render();$('encyResultsTitle').scrollIntoView({block:'nearest'});
  }
  function openEntry(record){
    if(!record.value)return;
    selected=record;browse.hidden=true;article.hidden=false;
    const v=record.value,d=v.data;
    const tools=make('div','ency-article-toolbar');
    tools.append(button(historyStack.length?'← Previous article':'← Back to archive',back));
    const close=button('Collapse all',()=>{for(const d of article.querySelectorAll('details'))d.open=false});
    tools.append(close);
    const header=make('header','ency-article-header');
    const heading=make('div','ency-article-heading');
    heading.append(make('p','ency-meta',meta(record)),make('h3','ency-article-title',v.title));
    header.append(heading);
    const thumbnail=cover(record,'ency-header-photo');if(thumbnail)header.append(thumbnail);
    const info=[str(d.nickname)&&'Nickname: '+str(d.nickname),str(d.pid)&&'ZenGM player ID: '+str(d.pid),Array.isArray(d.players)&&d.players.length?'Player IDs: '+d.players.map(str).filter(Boolean).join(', '):'',Array.isArray(d.teams)&&d.teams.length?'Teams: '+d.teams.map(str).filter(Boolean).join(', '):''].filter(Boolean);
    if(info.length)heading.append(make('p','ency-meta',info.join(' · ')));
    article.replaceChildren(tools,header);
    const grid=make('div','ency-article-grid');article.append(grid);
    const add=(label,content,wide=false)=>{
      const m=layout.details(label,'ency-module'+(wide?' ency-wide':''));
      m.body.append(content);grid.append(m.node);return m;
    };
    if(v.summary)add(record.kind==='seasons'?'Season overview':'Article overview',make('p','ency-article-summary',v.summary));
    const image=cover(record,'ency-article-cover'),photos=gallery(record);
    if(image||photos){
      const wrap=make('div','ency-visual-archive');if(image)wrap.append(image);if(photos)wrap.append(photos);add('Photo archive',wrap,true);
    }
    if(narrativeKinds.has(record.kind)){
      const host=make('section','ency-story-portraits');
      add('Featured players',host);renderArticlePortraits(record);void ensurePortraits();
    }
    let populated=0;
    for(const [key,label] of fields[record.kind]||[['body','Article']]){
      const value=key==='body'?v.body:str(d[key]);
      if(!value.trim())continue;populated++;
      add(key==='body'&&record.kind==='seasons'?'Statistics, honors & additional lore':label,rich(value,record,label));
    }
    if(!populated&&!v.summary)grid.append(make('p','ency-message','No article text yet. Add it in Pages CMS.'));
    grid.append(relatedModule(record));
    article.scrollIntoView({block:'start'});
    article.querySelector('button')?.focus({preventScroll:true});
  }
  function changeSearch(){
    clearTimeout(timer);limit=PAGE;
    if(!category&&search.value.trim()){category='all';renderCategories()}
    timer=setTimeout(()=>void hydrate(),180);
  }
  search.addEventListener('input',changeSearch);
  year.addEventListener('change',()=>{limit=PAGE;void hydrate()});
  status.addEventListener('change',()=>{limit=PAGE;render()});
  sort.addEventListener('change',()=>{limit=PAGE;render()});
  refresh.addEventListener('click',()=>{if(portraitState==='error')portraitState='idle';void ensurePortraits();void loadIndex(true)});
  more.addEventListener('click',()=>{limit+=PAGE;render()});
  random.addEventListener('click',()=>{if(matched.length)openEntry(matched[Math.floor(Math.random()*matched.length)])});
  hub?.subscribe?.(({file})=>{
    // Never retain links from the previous game file after a new upload or clear.
    if(file!==portraitFile){
      ++portraitRun;portraitFile=null;portraitIndex=null;portraitState='idle';
      refreshPortraitViews();
      if(!panel.hidden)void ensurePortraits();
    }
  });
  window.addEventListener('dbl:tab-change',e=>{
    if(e.detail?.panelId==='encyclopediaPanel'){void loadIndex();void ensurePortraits();}
  });
  renderCategories();
  if(!panel.hidden){void loadIndex();void ensurePortraits();}
})();
