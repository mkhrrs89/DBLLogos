(() => {
  const panel = document.getElementById('standingsPanel');
  const yearSelect = document.getElementById('standingsYear');
  const groupSelect = document.getElementById('standingsGroup');
  const wrap = document.getElementById('standingsWrap');
  const status = document.getElementById('standingsStatus');
  const hub = window.DBLLeagueFileHub;
  const stream = window.DBLLeagueStream;
  if (!panel || !yearSelect || !groupSelect || !wrap || !status || !hub || !stream) return;

  let file = null, version = 0, pending = -1, data = null;
  const int = value => value == null || value === '' || !Number.isInteger(Number(value)) ? null : Number(value);
  const count = value => { const n = int(value); return n !== null && n >= 0 ? n : null; };
  const str = value => typeof value === 'string' ? value.trim() : '';
  const image = value => /^(https?:\/\/|data:image\/(?:png|jpe?g|webp|gif);base64,)/i.test(str(value)) ? str(value) : '';
  function el(tag, content, className) {
    const node = document.createElement(tag);
    if (content !== undefined) node.textContent = String(content);
    if (className) node.className = className;
    return node;
  }
  function option(value, label) {
    const node = el('option', label);
    node.value = String(value);
    return node;
  }
  function attributeAt(value, year) {
    if (!Array.isArray(value) || !value.length || !value.every(row => row && typeof row === 'object' && 'value' in row)) return value;
    let latest = -Infinity, selected;
    for (const row of value) {
      const start = row.start == null ? -Infinity : Number(row.start);
      if (Number.isNaN(start) || start > year || start < latest) continue;
      selected = row.value;
      latest = start;
    }
    return selected;
  }
  const record = (row, suffix = '') => {
    const w = count(row['won' + suffix]), l = count(row['lost' + suffix]);
    if (w === null || l === null) return null;
    return [w, l, count(row['tied' + suffix]) || 0, count(row['otl' + suffix]) || 0];
  };
  const recordText = r => r ? r.slice(0, r[3] ? 4 : r[2] ? 3 : 2).join('-') : '—';
  const winPct = r => !r ? null : r.reduce((a,b) => a+b, 0) ? (r[0] + r[2]/2) / r.reduce((a,b) => a+b, 0) : 0;
  const fmtPct = pct => pct === null ? '—' : pct.toFixed(3).replace(/^0\./, '.');
  const fmtSigned = n => n === null ? '—' : (n > 0 ? '+' : '') + n.toFixed(1);

  function makeRow(team, row, stats, current) {
    const year = int(row.season);
    const isCurrent = year === current;
    const groupId = key => int(row[key]) ?? (isCurrent ? int(team[key]) : null);
    const name = [str(row.region) || str(team.region), str(row.name) || str(team.name)].filter(Boolean).join(' ');
    const abbrev = str(row.abbrev) || str(team.abbrev);
    const r = record(row);
    const games = count(stats?.gp);
    const scored = stats?.pts, allowed = stats?.oppPts;
    const diff = games > 0 && scored != null && allowed != null && Number.isFinite(Number(scored)) && Number.isFinite(Number(allowed))
      ? (Number(scored) - Number(allowed)) / games : null;
    const recent = Array.isArray(row.lastTen) && row.lastTen.length && row.lastTen.every(n => n === 0 || n === 1 || n === '0' || n === '1') ? row.lastTen : null;
    const streak = int(row.streak);
    return {year, tid: int(team.tid), cid: groupId('cid'), did: groupId('did'), name: name || abbrev || 'Unknown team', abbrev,
      logos: [...new Set([row.imgURLSmall, row.imgURL, team.imgURLSmall, team.imgURL].map(image).filter(Boolean))],
      record: r, pct: winPct(r), home: record(row,'Home'), away: record(row,'Away'),
      recent: recent ? [recent.filter(n => Number(n) === 1).length, recent.filter(n => Number(n) === 0).length] : null,
      streak: streak === null || streak === 0 ? null : (streak > 0 ? 'W' : 'L') + Math.abs(streak), diff};
  }
  function sortRows(rows) {
    return [...rows].sort((a,b) => (b.pct ?? -1) - (a.pct ?? -1)
      || (b.record?.[0] ?? -1) - (a.record?.[0] ?? -1)
      || (a.record?.[1] ?? Infinity) - (b.record?.[1] ?? Infinity)
      || a.name.localeCompare(b.name) || (a.tid ?? 0) - (b.tid ?? 0));
  }
  function gamesBehind(leader, team) {
    if (!leader.record || !team.record) return '—';
    const balance = r => r[0] - r[1] - r[3];
    const gb = (balance(leader.record) - balance(team.record)) / 2;
    return gb === 0 ? '—' : String(gb);
  }
  function teamCell(team) {
    const cell = el('th', undefined, 'standings-team');
    cell.scope = 'row';
    const box = el('span', undefined, 'standings-team-inner');
    const logo = el('span', undefined, 'standings-logo');
    const fallback = el('span', team.abbrev || '—');
    logo.append(fallback);
    if (team.logos.length) {
      const img = el('img');
      img.alt = ''; img.loading = 'lazy'; img.decoding = 'async';
      let index = 0;
      img.addEventListener('load', () => { fallback.hidden = true; });
      img.addEventListener('error', () => {
        fallback.hidden = false;
        if (++index < team.logos.length) img.src = team.logos[index];
        else img.remove();
      });
      logo.append(img); img.src = team.logos[0];
    }
    const name = el('span', team.name, 'standings-team-name');
    box.append(logo, name); cell.append(box);
    return cell;
  }
  function groupDefinitions(year, mode) {
    const key = mode === 'conference' ? 'confs' : 'divs';
    const id = mode === 'conference' ? 'cid' : 'did';
    const raw = attributeAt(data.attrs[key], year);
    return new Map((Array.isArray(raw) ? raw : []).filter(row => int(row?.[id]) !== null).map(row => [int(row[id]), str(row.name)]));
  }
  function modesFor(rows) {
    const available = key => new Set(rows.map(row => row[key]).filter(id => id !== null)).size > 1;
    return [option('league','Entire league'), ...(available('cid') ? [option('conference','By conference')] : []), ...(available('did') ? [option('division','By division')] : [])];
  }
  function grouped(rows, year, mode) {
    if (mode === 'league') return [['League', rows]];
    const key = mode === 'conference' ? 'cid' : 'did';
    const defs = groupDefinitions(year, mode);
    const buckets = new Map();
    for (const row of rows) {
      const id = row[key];
      if (!buckets.has(id)) buckets.set(id, []);
      buckets.get(id).push(row);
    }
    return [...buckets].sort(([a],[b]) => (a ?? Infinity) - (b ?? Infinity))
      .map(([id, teams]) => [id === null ? 'Unassigned' : defs.get(id) || (mode === 'conference' ? 'Conference ' : 'Division ') + (id + 1), teams]);
  }
  function columns(rows) {
    const cols = [
      ['#','Rank', (t,i) => i+1], ['Team','Team',null],
      ['W','Wins', t => t.record?.[0] ?? '—'], ['L','Losses', t => t.record?.[1] ?? '—']
    ];
    if (rows.some(t => t.record?.[2])) cols.push(['T','Ties', t => t.record?.[2] ?? '—']);
    if (rows.some(t => t.record?.[3])) cols.push(['OTL','Overtime losses', t => t.record?.[3] ?? '—']);
    cols.push(['PCT','Winning percentage', t => fmtPct(t.pct)], ['GB','Games behind', (t,i,leader) => gamesBehind(leader,t)]);
    if (rows.some(t => t.home)) cols.push(['HOME','Home record',t => recordText(t.home)]);
    if (rows.some(t => t.away)) cols.push(['AWAY','Away record',t => recordText(t.away)]);
    if (rows.some(t => t.recent)) cols.push(['L10','Last ten games',t => t.recent?.join('-') || '—']);
    if (rows.some(t => t.streak)) cols.push(['STK','Current streak',t => t.streak || '—']);
    if (rows.some(t => t.diff !== null)) cols.push(['DIFF','Point differential per game',t => fmtSigned(t.diff)]);
    return cols;
  }
  function renderTable(label, rows, cols, showHeading) {
    const section = el('section', undefined, 'standings-group');
    if (showHeading) section.append(el('h3', label));
    const scroll = el('div', undefined, 'standings-scroll');
    scroll.tabIndex = 0; scroll.setAttribute('role','region'); scroll.setAttribute('aria-label',label + ' standings');
    const table = el('table', undefined, 'standings-table');
    table.setAttribute('aria-label',label + ' standings');
    const head = el('thead'), header = el('tr');
    for (const [label, title] of cols) {
      const th = el('th',label); th.scope = 'col'; th.title = title;
      th.setAttribute('aria-label',title); header.append(th);
    }
    head.append(header); table.append(head);
    const body = el('tbody'), sorted = sortRows(rows);
    sorted.forEach((team,i) => {
      const tr = el('tr');
      for (const [key, title, value] of cols) {
        if (key === 'Team') tr.append(teamCell(team));
        else tr.append(el('td',value(team,i,sorted[0]),key === 'PCT' ? 'standings-pct' : ''));
      }
      body.append(tr);
    });
    table.append(body); scroll.append(table); section.append(scroll);
    return section;
  }
  function render(resetMode = false) {
    if (!data) return;
    const year = Number(yearSelect.value);
    const rows = data.byYear.get(year) || [];
    const preferred = groupSelect.value;
    const options = modesFor(rows);
    groupSelect.replaceChildren(...options);
    const values = options.map(o => o.value);
    groupSelect.value = !resetMode && values.includes(preferred) ? preferred : values.includes('conference') ? 'conference' : 'league';
    groupSelect.disabled = options.length === 1;
    status.textContent = rows.length ? year + ' regular season · ' + rows.length + ' teams' : 'No team records are available for ' + year + '.';
    const cols = columns(rows);
    wrap.replaceChildren(...(rows.length ? grouped(rows,year,groupSelect.value).map(([label,teams]) =>
      renderTable(label,teams,cols,groupSelect.value !== 'league')) : []));
  }

  async function load() {
    if (!file || data || pending === version) return;
    const token = version, source = file;
    pending = token;
    status.textContent = 'Loading standings…';
    try {
      const attrs = await stream.readTopLevelValue(source,'gameAttributes') || {};
      if (token !== version) return;
      const current = int(attrs.season);
      const byYear = new Map();
      await stream.forEachTopLevelArrayItem(source,'teams',team => {
        if (token !== version) return;
        const statsByYear = new Map((Array.isArray(team.stats) ? team.stats : []).filter(s => s && !s.playoffs).map(s => [int(s.season),s]));
        const seen = new Set();
        for (const row of Array.isArray(team.seasons) ? team.seasons : []) {
          const year = int(row?.season);
          if (year === null || year <= 0 || seen.has(year) || (year === current && team.disabled === true)) continue;
          seen.add(year);
          if (!byYear.has(year)) byYear.set(year,[]);
          byYear.get(year).push(makeRow(team,row,statsByYear.get(year),current));
        }
      });
      if (token !== version) return;
      if (current > 0 && !byYear.has(current)) byYear.set(current,[]);
      const years = [...byYear.keys()].sort((a,b) => b-a);
      if (!years.length) { status.textContent = 'No team season records were found in this file.'; return; }
      data = {attrs, byYear};
      yearSelect.replaceChildren(...years.map(year => option(year,year)));
      yearSelect.value = String(current > 0 ? current : years[0]);
      yearSelect.disabled = false;
      render(true);
    } catch (error) {
      if (token !== version) return;
      console.warn('Could not load standings.',error);
      status.textContent = 'Could not load standings from this file.';
    } finally {
      if (pending === token) pending = -1;
    }
  }
  hub.subscribe(snapshot => {
    if (snapshot.file === file) return;
    file = snapshot.file || null; version++; data = null;
    yearSelect.replaceChildren(option('','Season'));
    groupSelect.replaceChildren(option('league','Entire league'));
    yearSelect.disabled = groupSelect.disabled = true;
    wrap.replaceChildren();
    status.textContent = file ? 'Open Standings to load team records.' : 'Load a league file to view standings.';
    if (file && !panel.hidden) void load();
  });
  yearSelect.addEventListener('change', () => render());
  groupSelect.addEventListener('change', () => render());
  window.addEventListener('dbl:tab-change', event => {
    if (event.detail?.panelId === 'standingsPanel') void load();
  });
})();
