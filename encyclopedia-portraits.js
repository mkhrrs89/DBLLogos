// Read-only portrait matching against the currently loaded ZenGM player archive.
(() => {
  'use strict';
  const tokens = value => String(value ?? '').normalize('NFKD')
    .replace(/\p{M}/gu,'').toLowerCase().replace(/['’‘]/g,'')
    .match(/[\p{L}\p{N}]+/gu) || [];
  const pidOf = value => {
    if (typeof value !== 'number' && typeof value !== 'string') return null;
    if (typeof value === 'string' && !/^\d+$/.test(value.trim())) return null;
    const n = Number(value);
    return Number.isSafeInteger(n) && n >= 0 ? n : null;
  };
  function imageUrl(value) {
    if (typeof value !== 'string') return '';
    const s = value.trim();
    if (/^data:image\/(?:png|jpe?g|webp|gif);base64,[a-z0-9+/=\s]+$/i.test(s) && s.length <= 450000) return s;
    try {
      const u = new URL(s);
      return u.protocol === 'https:' && !u.username && !u.password ? u.href : '';
    } catch (_) { return ''; }
  }
  const cleanText = value => String(value ?? '')
    .replace(/!\[[^\]]*\]\([^)]*\)/g,' ')
    .replace(/\[([^\]]+)\]\([^)]*\)/g,'$1')
    .replace(/https?:\/\/\S+/gi,' ')
    .replace(/<[^>]+>/g,' ');
  function create() {
    const byId = new Map(), aliases = new Map(), byFirst = new Map();
    let sealed = false;
    function add(row) {
      if (sealed) throw Error('Portrait index is already finalized.');
      const pid = pidOf(row?.pid);
      if (pid === null) return;
      const name = [row.firstName,row.lastName].filter(v=>typeof v==='string' && v.trim()).join(' ').trim() ||
        (typeof row.name==='string'?row.name.trim():'');
      if (!name) return;
      const url = imageUrl(row.imgURL);
      const old = byId.get(pid);
      if (!old || (!old.url && url)) byId.set(pid,{pid,name,url});
      const names = [name, name.replace(/"[^"]+"|“[^”]+”/g,' ').replace(/\s+/g,' ').trim()];
      for (const value of names) {
        const words = tokens(value);
        if (words.length<2) continue;
        const key = words.join(' ');
        if (!aliases.has(key)) aliases.set(key,{words,pids:new Set()});
        aliases.get(key).pids.add(pid);
      }
    }
    function finish() {
      if (sealed) return;
      sealed = true;
      for (const {words,pids} of aliases.values()) {
        if (!byFirst.has(words[0])) byFirst.set(words[0],[]);
        // Keep ambiguous names in the trie as blockers, not candidates.
        byFirst.get(words[0]).push({words,pid:pids.size===1?[...pids][0]:null});
      }
      for (const list of byFirst.values()) list.sort((a,b)=>b.words.length-a.words.length);
      aliases.clear();
    }
    function match(record, limit=4) {
      finish();
      const explicit = [];
      const seen = new Set();
      for (const raw of [record?.data?.pid,...(Array.isArray(record?.data?.players)?record.data.players:[])]) {
        const pid = pidOf(raw);
        if(pid===null||seen.has(pid))continue;
        seen.add(pid);
        explicit.push(byId.get(pid)||{pid,name:'Player #'+pid,url:''});
      }
      const scores = new Map();
      function scan(text,weight) {
        const words=tokens(cleanText(text));
        for(let i=0;i<words.length;i++){
          const list=byFirst.get(words[i]);
          if(!list)continue;
          const hit=list.find(a=>a.words.every((word,j)=>words[i+j]===word));
          if(!hit)continue;
          if(hit.pid!==null&&!seen.has(hit.pid))scores.set(hit.pid,(scores.get(hit.pid)||0)+weight);
          i+=hit.words.length-1;
        }
      }
      scan(record?.title,12);scan(record?.summary,5);scan(record?.body,1);
      for(const key of ['storylines','developments','postseason','legacy'])scan(record?.data?.[key],1);
      const automatic=[...scores].sort((a,b)=>b[1]-a[1]||a[0]-b[0])
        .slice(0,Math.max(0,limit-explicit.length)).map(([pid])=>byId.get(pid));
      return [...explicit,...automatic];
    }
    return {add,finish,match};
  }
  window.DBLEncyclopediaPortraits=Object.freeze({create,imageUrl});
})();
