(() => {
  const KEYS = {
    banners: 'dbl-logo-banners:v1',
    uniforms: 'dbl-logo-uniforms:v1',
    headshotBackgrounds: 'dbl-logo-headshot-backgrounds:v1',
    headshotBackgroundStatuses: 'dbl-logo-headshot-background-statuses:v1',
  };
  const FORMAT = 'dbl-saved-links';
  const FULL_FORMAT = 'dbl-full-backup';
  const MAX_BYTES = 64 * 1024 * 1024;
  const cards = window.DBLCardEngine;
  let importing = false;
  const market = window.DBLCardMarket;
  const NOTES_KEY = 'dbl-home-notes:v1';
  const STORYLINES_KEY = 'dbl-storylines:v1';
  const SHORTCUTS_KEY = 'dbl-shortcuts:v1';
  const NOTES_MAX_LENGTH = 120000;
  // Other user-maintained data, rather than rebuildable league/stat caches.
  const EXTRA_KEYS = Object.freeze({
    collegeLocations:'zengm-companion-college-locations:v1',
    collegeExclusions:'zengm-companion-college-auto-exclusions:v1',
    hiddenLogos:'dbl-logo-logos-by-team-hidden:v1',
    theme:'zengm-companion-theme:v1',
    hideAssignedColleges:'zengm-companion-colleges-hide-assigned:v1',
    displayBinder:'dbl-display-binder:v1'
  });
  const own=(obj,key)=>Object.hasOwn(obj,key);
  const validObject=v=>v!==null&&typeof v==='object'&&!Array.isArray(v);
  const validString=v=>typeof v==='string'&&v.length>0&&v.length<=5000;
  function stringList(value){
    if(!Array.isArray(value)||value.length>50000||value.some(v=>!validString(v)))throw Error('Invalid saved preference list.');
    return [...new Set(value)];
  }
  function cleanExtra(name,value){
    if(name==='displayBinder'){
      if(!window.DBLDisplayBinder?.validateLayout)throw Error('Binder validation is unavailable.');
      return window.DBLDisplayBinder.validateLayout(value);
    }
    if(name==='theme'){
      if(!['orange','newspaper','dark-newspaper'].includes(value))throw Error('Invalid theme.');
      return value;
    }
    if(name==='hideAssignedColleges'){
      if(typeof value!=='boolean')throw Error('Invalid college filter.');
      return value;
    }
    if(name==='collegeExclusions')return stringList(value);
    if(!validObject(value)||Object.keys(value).length>50000)throw Error('Invalid '+name+'.');
    return Object.fromEntries(Object.entries(value).map(([key,v])=>{
      if(!validString(key)||['__proto__','constructor','prototype'].includes(key))throw Error('Invalid saved preference key.');
      if(name==='collegeLocations'&&!validString(v))throw Error('Invalid college location.');
      return [key,name==='hiddenLogos'?stringList(v):v];
    }));
  }
  function readExtra(name){
    const raw=localStorage.getItem(EXTRA_KEYS[name]);
    if(raw===null)return undefined;
    return cleanExtra(name,name==='theme'?raw:JSON.parse(raw));
  }
  function extraSnapshot(){
    const result={};
    for(const name of Object.keys(EXTRA_KEYS)){
      const value=readExtra(name);
      if(value!==undefined)result[name]=value;
    }
    return result;
  }
  function planExtras(data){
    if(!validObject(data))throw Error('Invalid additional saved data.');
    const result={};
    const incomingLocations=own(data,'collegeLocations')?cleanExtra('collegeLocations',data.collegeLocations):{};
    const incomingExclusions=own(data,'collegeExclusions')?cleanExtra('collegeExclusions',data.collegeExclusions):[];
    const localLocations=readExtra('collegeLocations')||{};
    const localExclusions=new Set(readExtra('collegeExclusions')||[]);
    if(own(data,'collegeLocations')||own(data,'collegeExclusions')){
      const locations=mergeMap(localLocations,incomingLocations,key=>localExclusions.has(key)).merged;
      const exclusions=new Set([...localExclusions,...incomingExclusions]);
      for(const key of Object.keys(locations))exclusions.delete(key);
      result.collegeLocations=locations;
      result.collegeExclusions=[...exclusions];
    }
    if(own(data,'hiddenLogos')){
      const local=readExtra('hiddenLogos')||{};
      const incoming=cleanExtra('hiddenLogos',data.hiddenLogos);
      result.hiddenLogos=Object.fromEntries([...new Set([...Object.keys(local),...Object.keys(incoming)])].map(k=>[k,[...new Set([...(own(local,k)?local[k]:[]),...(own(incoming,k)?incoming[k]:[])])]]));
    }
    if(own(data,'displayBinder')){
      const value=cleanExtra('displayBinder',data.displayBinder);
      result.displayBinder=window.DBLDisplayBinder.mergeLayouts(readExtra('displayBinder')||{version:1,slots:Array(9).fill(null)},value).layout;
    }
    for(const key of ['theme','hideAssignedColleges'])if(own(data,key)){
      const value=cleanExtra(key,data[key]);
      result[key]=readExtra(key)??value;
    }
    return result;
  }
  function validateStorylines(value) {
    if (!window.DBLStorylines?.validateSnapshot)
      throw new Error('Storylines could not be validated for the backup.');
    return window.DBLStorylines.validateSnapshot(value);
  }
  const exportButton = document.getElementById('exportSavedLinksBtn');
  const headerExportButton = document.getElementById('headerExportSavedLinksBtn');
  const headerStatus = document.getElementById('headerExportSavedLinksStatus');
  const headerImportButton = document.getElementById('headerImportBackupBtn');
  const importButton = document.getElementById('importSavedLinksBtn');
  const fileInput = document.getElementById('savedLinksImportFile');
  const status = document.getElementById('savedLinksStatus');
  if (!exportButton || !importButton || !fileInput) return;

  function report(message) {
    if (status) status.textContent = message;
  }

  function cleanMap(value, category) {
    if (!value || typeof value !== 'object' || Array.isArray(value)) {
      throw new Error('Invalid ' + category + ' link data.');
    }
    const cleaned = {};
    for (const [key, url] of Object.entries(value)) {
      if (category === 'headshotBackgrounds' || category === 'headshotBackgroundStatuses') {
        const year = Number(key);
        if (!/^back-(?:[1-9]|10)$/.test(key) && (!Number.isInteger(year) || year < 1916 || year > 2045)) continue;
      }
      if (category === 'headshotBackgroundStatuses') {
        if (url === 'confirmed' || url === 'unsure' || url === 'disliked') cleaned[key.startsWith('back-') ? key : String(Number(key))] = url;
        continue;
      }
      if (typeof url !== 'string' || !url.trim()) continue;
      cleaned[String(key)] = url.trim();
    }
    return cleaned;
  }

  function readMap(key, category) {
    try {
      return cleanMap(JSON.parse(localStorage.getItem(key) || '{}'), category);
    } catch (error) {
      console.warn('Could not read ' + category + ' for export.', error);
      throw new Error('Could not read saved ' + category + ' links. Export cancelled.');
    }
  }

  function settingsSnapshot() {
      // Flush unsaved typing before taking the backup snapshot; abort rather
      // than silently exporting an older copy of the notes.
      if (window.DBLHomeNotes?.save && !window.DBLHomeNotes.save())
        throw new Error('Notes could not be saved. Export cancelled to protect them.');
      const links = Object.fromEntries(Object.entries(KEYS).map(([name, key]) => [name, readMap(key, name)]));
      const notes = localStorage.getItem(NOTES_KEY) || '';
      if (notes.length > NOTES_MAX_LENGTH) throw new Error('Saved notes exceed the backup limit.');
      const storylines=validateStorylines(JSON.parse(localStorage.getItem(STORYLINES_KEY) ||
        '{"version":1,"items":[]}'));
      if (!market?.listPlayerMultipliers || !market?.mergePlayerMultipliers)
        throw Error('Player multipliers are unavailable. Export cancelled to avoid an incomplete backup.');
      const shortcuts = window.DBLShortcuts?.exportSnapshot?.();
      if (!shortcuts)
        throw Error('Shortcuts are unavailable. Export cancelled to avoid an incomplete backup.');
      return { format: FORMAT, version: 6, exportedAt: new Date().toISOString(),
        links, notes, storylines, shortcuts,
        playerValueMultipliers:market.listPlayerMultipliers(), extras:extraSnapshot() };
  }
  function assertCardsReady(){
    const s=cards?.status;
    if(!s?.ready)throw Error('Your card collection is still restoring. Try again when it is ready.');
    if(s.merging||s.deletingCards||s.trading)throw Error('A card collection update is in progress. Try again after it finishes.');
  }
  function exportFull(){
    if(importing)throw Error('A backup import is in progress.');
    assertCardsReady();
    const settings=settingsSnapshot();
    const collection=cards.exportCollection();
    // Store the common multiplier data once, in settings.
    delete collection.playerValueMultipliers;
    // Binder is now canonical in the collection half, not duplicated in extras.
    delete settings.extras.displayBinder;
    return {format:FULL_FORMAT,version:1,exportedAt:new Date().toISOString(),collection,settings};
  }
  function download(){
    const payload=exportFull();
    const blob=new Blob([JSON.stringify(payload)],{type:'application/json'});
    if(blob.size>MAX_BYTES)throw Error('The combined backup exceeds the 64 MB import limit. No incomplete backup was downloaded.');
    const url=URL.createObjectURL(blob), anchor=document.createElement('a');
    anchor.href=url;
    anchor.download='DBL-Full-Backup-'+new Date().toISOString().replace(/[:.]/g,'-')+'.json';
    document.body.appendChild(anchor);anchor.click();anchor.remove();
    window.setTimeout(()=>URL.revokeObjectURL(url),30000);
    return 'Full backup prepared: cards, saved links, notes, Storylines, Shortcuts, binder layout and value multipliers.';
  }
  function exportSavedLinks(event){
    const fromHeader=event.currentTarget===headerExportButton;
    let message;
    try{message=download();}catch(error){message='Export failed: '+(error?.message||'Unknown error');}
    report(message);
    if(fromHeader&&headerStatus)headerStatus.textContent=message;
  }
  exportButton.addEventListener('click',exportSavedLinks);
  headerExportButton?.addEventListener('click',exportSavedLinks);

  // Existing entries win for one-value-per-key settings. Notes and story
  // text can coexist; retain both instead of silently replacing either.
  function mergeNotes(local, incoming) {
    if (!incoming.trim() || local.includes(incoming)) return local;
    if (!local.trim() || incoming.includes(local)) return incoming;
    return local + '\n\n' + incoming;
  }
  function mergeStorylines(local, incoming) {
    const items = local.items.slice();
    const byId = new Map(items.map(item => [item.id, item]));
    let copies = 0;
    for (const item of incoming.items) {
      const old = byId.get(item.id);
      if (!old) {
        items.push(item); byId.set(item.id,item); continue;
      }
      if (old.text === item.text) continue;
      // Stable collision IDs retain divergent edits and make repeat imports
      // idempotent. Hashing is only for naming, never used to compare text.
      let hash=2166136261;
      for (let i=0;i<item.text.length;i++) hash=Math.imul(hash^item.text.charCodeAt(i),16777619);
      const base=item.id.slice(0,65)+':merge:'+ (hash>>>0).toString(16);
      let id=base, suffix=0;
      while (byId.has(id) && byId.get(id).text!==item.text) id=base+':'+(++suffix);
      if (byId.has(id)) continue;
      const copy={...item,id};
      items.push(copy);byId.set(id,copy);copies++;
    }
    return {snapshot:validateStorylines({version:1,items}),copies};
  }
  function mergeMap(local, incoming, skip = () => false) {
    const merged={...local};
    let conflicts=0;
    for(const [key,value] of Object.entries(incoming)){
      if(skip(key)){conflicts++;continue;}
      if(Object.hasOwn(local,key)){
        if(local[key]!==value)conflicts++;
      } else Object.defineProperty(merged,key,{value,enumerable:true,writable:true,configurable:true});
    }
    return {merged,conflicts};
  }

  function planSettings(data) {
      if (data?.format !== FORMAT || !data.links || typeof data.links !== 'object' || Array.isArray(data.links)) {
        throw new Error('Select a DBL Saved Links backup file.');
      }
      const incoming = {};
      for (const [category, key] of Object.entries(KEYS)) {
        if (!Object.hasOwn(data.links, category)) continue;
        incoming[category] = cleanMap(data.links[category], category);
      }
      // Older v1/v2 backups have no notes field and must NEVER erase notes.
      if (Object.hasOwn(data, 'notes')) {
        if (typeof data.notes !== 'string' || data.notes.length > NOTES_MAX_LENGTH)
          throw new Error('The backup contains invalid Home notes.');
        incoming.notes = data.notes;
      }
      // v1-v3 backups predate Storylines. Omission MUST preserve any entries
      // the user already created on this device.
      if (Object.hasOwn(data, 'storylines'))
        incoming.storylines=validateStorylines(data.storylines);
      // Backups predating Shortcuts must preserve pins already on this device.
      if (Object.hasOwn(data, 'shortcuts')) {
        if (!window.DBLShortcuts?.validateSnapshot)
          throw Error('Shortcuts are unavailable for import.');
        incoming.shortcuts = window.DBLShortcuts.validateSnapshot(data.shortcuts);
      }
      // Field is optional on old exports. If present (even as null), validate
      // strictly before changing any of the other saved-link records.
      const hasMultipliers = Object.hasOwn(data, 'playerValueMultipliers');
      const importedMultipliers = hasMultipliers ? data.playerValueMultipliers : null;
      // Validate all imported multiplier rows, even ones that conflict.
      const validMultipliers = hasMultipliers ? market.validatePlayerMultipliers(importedMultipliers) : [];
      const localMultipliers = new Map(hasMultipliers ? market.listPlayerMultipliers().map(row=>[row.pid,row.multiplier]) : []);
      const newMultipliers = validMultipliers.filter(row=>!localMultipliers.has(row.pid));
      const multiplierConflicts = validMultipliers.filter(row=>localMultipliers.has(row.pid)&&localMultipliers.get(row.pid)!==row.multiplier).length;
      const multiplierPreview = hasMultipliers ? market.previewPlayerMultiplierMerge(newMultipliers) : null;
      if (!Object.keys(incoming).length && !hasMultipliers && !own(data,'extras'))
        throw new Error('The backup does not contain supported saved data.');

      // Flush pending note edits before reading local state. All merge
      // validation happens before the backup changes any stored category.
      if ('notes' in incoming && window.DBLHomeNotes?.save && !window.DBLHomeNotes.save())
        throw Error('Current notes could not be saved. Merge cancelled.');
      let linkConflicts=0, storyCopies=0;
      const localBackgrounds = ('headshotBackgrounds' in incoming || 'headshotBackgroundStatuses' in incoming)
        ? readMap(KEYS.headshotBackgrounds,'headshotBackgrounds') : {};
      const differentBackgrounds = new Set(Object.entries(incoming.headshotBackgrounds||{}).filter(([key,value])=>
        Object.hasOwn(localBackgrounds,key)&&localBackgrounds[key]!==value).map(([key])=>key));
      for (const [category,key] of Object.entries(KEYS)) {
        if (!Object.hasOwn(incoming,category)) continue;
        const local=readMap(key,category);
        const result=mergeMap(local,incoming[category],category==='headshotBackgroundStatuses'
          ? key=>differentBackgrounds.has(key) : undefined);
        incoming[category]=result.merged;linkConflicts+=result.conflicts;
      }
      if ('notes' in incoming) {
        incoming.notes=mergeNotes(localStorage.getItem(NOTES_KEY)||'',incoming.notes);
        if(incoming.notes.length>NOTES_MAX_LENGTH)
          throw Error('Combined notes exceed 120,000 characters. No backup changes were applied.');
      }
      if ('storylines' in incoming) {
        const local=validateStorylines(JSON.parse(localStorage.getItem(STORYLINES_KEY)||'{"version":1,"items":[]}'));
        const result=mergeStorylines(local,incoming.storylines);
        incoming.storylines=result.snapshot;storyCopies=result.copies;
      }
      if ('shortcuts' in incoming) {
        const local=window.DBLShortcuts.exportSnapshot();
        const seen=new Set(local.map(item=>JSON.stringify([item.tabId,item.subtabId||''])));
        const merged=local.slice();
        for(const item of incoming.shortcuts){
          const key=JSON.stringify([item.tabId,item.subtabId||'']);
          if(!seen.has(key)){seen.add(key);merged.push(item);}
        }
        incoming.shortcuts=window.DBLShortcuts.validateSnapshot(merged);
      }

      const extras=own(data,'extras')?planExtras(data.extras):{};
      return {incoming,extras,hasMultipliers,newMultipliers,multiplierPreview,linkConflicts,multiplierConflicts,storyCopies};
  }
  function applySettings(plan){
      const {incoming,extras,hasMultipliers,newMultipliers,multiplierPreview,linkConflicts,multiplierConflicts,storyCopies}=plan;
      // An import changes only collections provided by the backup. Never
      // delete/reset the league file, or unrelated local app preferences.
      const previous = new Map();
      const updated = [];
      function write(key,value){
        previous.set(key,localStorage.getItem(key));
        localStorage.setItem(key,value);updated.push(key);
      }
      try {
        for (const [category, values] of Object.entries(incoming)) {
          const key = category === 'notes' ? NOTES_KEY :
            category === 'storylines' ? STORYLINES_KEY :
            category === 'shortcuts' ? SHORTCUTS_KEY : KEYS[category];
          write(key,category === 'notes' ? values : JSON.stringify(values));
        }
        for(const [name,value] of Object.entries(extras))write(EXTRA_KEYS[name],name==='theme'?value:JSON.stringify(value));
        // Apply last, so a rejected multiplier write can roll back links,
        // notes and Storylines without changing any in-memory multiplier.
        if (hasMultipliers) {
          const merged = market.mergePlayerMultipliers(newMultipliers);
          if (!merged.ok)
            throw Error(merged.error || 'Could not save imported player value multipliers.');
        }
      } catch (error) {
        for (const key of updated.reverse()) {
          try {
            if (previous.get(key) === null) localStorage.removeItem(key);
            else localStorage.setItem(key, previous.get(key));
          } catch (ignored) {
            console.warn('Could not roll back a failed saved-links import.', ignored);
          }
        }
        throw new Error(error?.message || 'Could not save imported links on this device.');
      }
      window.dispatchEvent(new CustomEvent('dbl:saved-links-imported', {
        detail: {
          banners: 'banners' in incoming,
          uniforms: 'uniforms' in incoming,
          headshotBackgrounds: 'headshotBackgrounds' in incoming,
          headshotBackgroundStatuses: 'headshotBackgroundStatuses' in incoming,
          notes: 'notes' in incoming,
          storylines: 'storylines' in incoming,
          shortcuts: 'shortcuts' in incoming,
          playerValueMultipliers: hasMultipliers,
          extras:Object.keys(extras),
        },
      }));
      return 'Saved data merged: ' + [...Object.keys(incoming),...Object.keys(extras)].join(', ') +
        (multiplierPreview ? (Object.keys(incoming).length ? '; ' : '') +
          'player value multipliers (' + multiplierPreview.added + ' added)' : '') +
        '. Existing entries preserved. ' +
        (linkConflicts+multiplierConflicts ? (linkConflicts+multiplierConflicts)+' conflicting link, rating or multiplier values kept local. ' : '') +
        (storyCopies ? storyCopies+' conflicting storyline edits kept as separate entries.' : '');
  }
  async function importFile(file){
    if(importing)throw Error('A backup import is already running.');
    if(!file||file.size>MAX_BYTES)throw Error('Select a JSON backup up to 64 MB.');
    importing=true;
    let cardsCommitted=false;
    try{
      const raw=typeof file.text==='function'?await file.text():await new Promise((resolve,reject)=>{
        const reader=new FileReader();reader.onload=()=>resolve(String(reader.result||''));
        reader.onerror=()=>reject(reader.error||Error('Could not read backup.'));
        reader.readAsText(file);
      });
      const data=JSON.parse(raw);
      let collection=null,settings=null;
      if(data?.format===FULL_FORMAT){
        if(data.version!==1||data.collection?.format!=='dbl-collection-backup'||data.settings?.format!==FORMAT)
          throw Error('Unsupported or incomplete full backup.');
        collection=data.collection;settings=data.settings;
        if(!['links','notes','storylines','shortcuts','playerValueMultipliers'].every(key=>own(settings,key)))throw Error('Full backup is missing saved data fields.');
        // Older full backups stored the binder in settings.extras. Move
        // that field into the collection merge so all formats use one policy.
        if(validObject(settings.extras)&&own(settings.extras,'displayBinder')){
          const legacy=cleanExtra('displayBinder',settings.extras.displayBinder);
          if(own(collection,'displayBinder')&&
            JSON.stringify(cleanExtra('displayBinder',collection.displayBinder))!==JSON.stringify(legacy))
            throw Error('Conflicting binder layouts in the backup.');
          collection={...collection,displayBinder:legacy};
          settings={...settings,extras:{...settings.extras}};
          delete settings.extras.displayBinder;
        }
        // Full backups use one local-wins multiplier policy. Reject a
        // malformed duplicate multiplier field instead of silently ignoring it.
        if(Object.hasOwn(collection,'playerValueMultipliers')){
          market.validatePlayerMultipliers(collection.playerValueMultipliers);
          if(JSON.stringify(market.validatePlayerMultipliers(collection.playerValueMultipliers))!==JSON.stringify(market.validatePlayerMultipliers(settings.playerValueMultipliers)))
            throw Error('Conflicting multiplier lists in the backup.');
          collection={...collection};delete collection.playerValueMultipliers;
        }
      }else if(data?.format==='dbl-collection-backup')collection=data;
      else if(data?.format===FORMAT)settings=data;
      else throw Error('Select a DBL full, collection or saved-links backup.');
      if(collection)assertCardsReady();
      // Validate both halves before making any imported changes.
      const settingsPlan=settings?planSettings(settings):null;
      const preview=collection?cards.previewCollectionMerge(collection):null;
      if(preview&&!settings&&preview.unchanged)return 'Collection is already included. No changes made.';
      if(preview){
        const msg='Merge this backup into this device?\n\n'+
          (preview.addedCards>=0?'+':'')+preview.addedCards+' net card copies, +'+preview.addedEditions+' unique editions, +'+preview.addedPacks+' packs.\n'+
          (settings?'Saved links, notes and settings will also be merged. Existing local values win conflicts.':
            'Existing matching player multipliers are replaced by the imported values; unrelated multipliers are preserved.')+
          (preview.binderChanged?'\nBinder layout will also be merged; existing pockets are preserved.':'')+
          '\n\nExisting card ownership and trade history are reconciled by the original source-aware merge rules.';
        if(!window.confirm(msg))return 'Import cancelled. No backup changes applied.';
      }
      let resultText='';
      if(collection){
        const result=await cards.mergeCollection(collection);
        cardsCommitted=result.saved===true&&!preview.unchanged;
        if(!result.saved||result.multiplierSaved===false||result.binderSaved===false)
          throw Error(result.binderSaved===false?'Could not save binder layout. '+(result.binderError||''):result.multiplierSaved===false?'Could not save player value multipliers. '+(result.multiplierError||''):'Could not save the merged collection.');
        resultText='Cards merged: '+(result.addedCards>=0?'+':'')+result.addedCards+' net copies, +'+result.addedPacks+' packs; '+result.totalEditions+' unique editions.'+(result.binderChanged?' Binder merged: '+result.addedBinderCards+' added placements.':'');
      }
      // LocalStorage and the card database are separate stores. Re-plan after
      // the asynchronous card write to preserve any newly edited local values.
      const savedText=settings?applySettings(collection?planSettings(settings):settingsPlan):'';
      return [resultText,savedText].filter(Boolean).join(' ');
    }catch(error){
      throw Error((cardsCommitted?'Card changes were saved, but the remaining backup could not be applied. Retry the same file safely. ':'Import failed: ')+(error?.message||'Invalid file.'));
    }finally{importing=false;}
  }
  let headerImport=false;
  importButton.addEventListener('click',()=>{headerImport=false;fileInput.click();});
  headerImportButton?.addEventListener('click',()=>{headerImport=true;fileInput.click();});
  fileInput.addEventListener('change',async()=>{
    const file=fileInput.files?.[0],fromHeader=headerImport;fileInput.value='';
    if(!file)return;
    const tell=message=>{report(message);if(fromHeader&&headerStatus)headerStatus.textContent=message;};
    try{tell('Reading backup…');tell(await importFile(file));}
    catch(error){tell(error.message||'Import failed.');}
  });
  window.DBLFullBackup=Object.freeze({download,exportFull,importFile,get busy(){return importing;}});
})();