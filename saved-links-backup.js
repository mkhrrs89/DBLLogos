(() => {
  const KEYS = {
    banners: 'dbl-logo-banners:v1',
    uniforms: 'dbl-logo-uniforms:v1',
    headshotBackgrounds: 'dbl-logo-headshot-backgrounds:v1',
    headshotBackgroundStatuses: 'dbl-logo-headshot-background-statuses:v1',
  };
  const FORMAT = 'dbl-saved-links';
  const market = window.DBLCardMarket;
  const NOTES_KEY = 'dbl-home-notes:v1';
  const STORYLINES_KEY = 'dbl-storylines:v1';
  const SHORTCUTS_KEY = 'dbl-shortcuts:v1';
  const NOTES_MAX_LENGTH = 120000;
  function validateStorylines(value) {
    if (!window.DBLStorylines?.validateSnapshot)
      throw new Error('Storylines could not be validated for the backup.');
    return window.DBLStorylines.validateSnapshot(value);
  }
  const exportButton = document.getElementById('exportSavedLinksBtn');
  const headerExportButton = document.getElementById('headerExportSavedLinksBtn');
  const headerStatus = document.getElementById('headerExportSavedLinksStatus');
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
        if (!Number.isInteger(year) || year < 1916 || year > 2045) continue;
      }
      if (category === 'headshotBackgroundStatuses') {
        if (url === 'confirmed' || url === 'unsure' || url === 'disliked') cleaned[String(Number(key))] = url;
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

  function exportSavedLinks(event) {
    const fromHeader = event.currentTarget === headerExportButton;
    const exportReport = message => {
      report(message);
      if (fromHeader && headerStatus) headerStatus.textContent = message;
    };
    if (fromHeader && headerStatus) headerStatus.textContent = '';
    try {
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
      const payload = { format: FORMAT, version: 6, exportedAt: new Date().toISOString(),
        links, notes, storylines, shortcuts,
        playerValueMultipliers:market.listPlayerMultipliers() };
      const url = URL.createObjectURL(new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' }));
      const anchor = document.createElement('a');
      anchor.href = url;
      anchor.download = 'dbl-saved-links-' + new Date().toISOString().replace(/:/g, '-').replace(/\..*$/, '') + '.json';
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
      exportReport('Exported saved links, Home notes, Storylines, Shortcuts, and player card value multipliers.');
    } catch (error) {
      exportReport(error?.message || 'Export failed.');
    }
  }
  exportButton.addEventListener('click', exportSavedLinks);
  headerExportButton?.addEventListener('click', exportSavedLinks);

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

  importButton.addEventListener('click', () => fileInput.click());
  fileInput.addEventListener('change', async () => {
    const file = fileInput.files?.[0];
    fileInput.value = '';
    if (!file) return;

    try {
      const data = JSON.parse(await file.text());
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
      if (!Object.keys(incoming).length && !hasMultipliers)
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

      // An import changes only collections provided by the backup. Never
      // delete/reset the league file, or unrelated local app preferences.
      const previous = {};
      const updated = [];
      try {
        for (const [category, values] of Object.entries(incoming)) {
          const key = category === 'notes' ? NOTES_KEY :
            category === 'storylines' ? STORYLINES_KEY :
            category === 'shortcuts' ? SHORTCUTS_KEY : KEYS[category];
          previous[category] = localStorage.getItem(key);
          localStorage.setItem(key, category === 'notes' ? values : JSON.stringify(values));
          updated.push(category);
        }
        // Apply last, so a rejected multiplier write can roll back links,
        // notes and Storylines without changing any in-memory multiplier.
        if (hasMultipliers) {
          const merged = market.mergePlayerMultipliers(newMultipliers);
          if (!merged.ok)
            throw Error(merged.error || 'Could not save imported player value multipliers.');
        }
      } catch (error) {
        for (const category of updated) {
          try {
            const key = category === 'notes' ? NOTES_KEY :
            category === 'storylines' ? STORYLINES_KEY :
            category === 'shortcuts' ? SHORTCUTS_KEY : KEYS[category];
            if (previous[category] === null) localStorage.removeItem(key);
            else localStorage.setItem(key, previous[category]);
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
        },
      }));
      report('Merge complete: ' + Object.keys(incoming).join(', ') +
        (multiplierPreview ? (Object.keys(incoming).length ? '; ' : '') +
          'player value multipliers (' + multiplierPreview.added + ' added)' : '') +
        '. Existing entries preserved. ' +
        (linkConflicts+multiplierConflicts ? (linkConflicts+multiplierConflicts)+' conflicting link, rating or multiplier values kept local. ' : '') +
        (storyCopies ? storyCopies+' conflicting storyline edits kept as separate entries.' : ''));
    } catch (error) {
      report('Import failed: ' + (error?.message || 'Invalid file.'));
    }
  });
})();