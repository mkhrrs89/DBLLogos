(() => {
  'use strict';
  if (window.DBLCardEngine) return;
  const hub = window.DBLLeagueFileHub;
  const reader = window.DBLLeagueStream;
  const market = window.DBLCardMarket;
  if (!hub?.subscribe || !reader?.forEachTopLevelArrayItem || !reader?.readTopLevelValue) return;

  // Three Mythical designs share a combined 0.1% chance PER CARD SLOT.
  // Keep standard-tier pull weights independent, with no guaranteed rarity.
  const MYTHICAL_RATE = .001;
  // One independent 0.1% autograph roll per eligible PLAYER card slot.
  // The player-card rarity and insert odds remain unchanged.
  const AUTOGRAPH_RATE = .001;
  // Never-guaranteed pity: keep base odds until the miss threshold,
  // then gradually increase to each rarity's individual maximum.
  // Auto 0.100% -> max 1%; Black 0.250% -> max 1%;
  // Mythical 0.100% -> max 0.250%.
  const PITY_RULES = Object.freeze({
    autograph: {base: AUTOGRAPH_RATE, max: .01, start: 500, ramp: 1000},
    blackLabel: {base: .0025, max: .01, start: 250, ramp: 500},
    mythical: {base: MYTHICAL_RATE, max: .0025, start: 500, ramp: 1000}
  });
  const PITY_MAX_STREAK = 1000000;
  const PITY_NAMES = Object.keys(PITY_RULES);
  const emptyPity = () => ({autograph:0,blackLabel:0,mythical:0});
  function validatedPity(raw, strict = false) {
    const result = emptyPity();
    if (raw == null && !strict) return result;
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
      if (strict) throw Error('The backup contains invalid pity counters.');
      return result;
    }
    for (const name of PITY_NAMES) {
      const value = raw[name];
      if (!Number.isSafeInteger(value) || value < 0 || value > PITY_MAX_STREAK) {
        if (strict) throw Error('The backup contains an invalid ' + name + ' pity counter.');
        return emptyPity();
      }
      result[name] = value;
    }
    return result;
  }
  function pityChance(name, missed) {
    const rule = PITY_RULES[name];
    const progress = Math.min(1,
      Math.max(0, missed - rule.start) / rule.ramp);
    return rule.base + (rule.max - rule.base) * progress;
  }
  const missPity = missed => Math.min(PITY_MAX_STREAK, missed + 1);
  // One independent Team Season insert roll per eligible pack slot.
  // Its roll never changes the standard player-card rarity weights.
  const TEAM_INSERT_RATE = .03;
  const MOMENT_RATE = .02;
  const MOMENT = Object.freeze({id:'moment',label:'Moments',insert:true});
  const moments = (window.DBLMoments || []).flatMap(card =>
    ['base','bronze','silver','gold'].map(teamVariant => ({...card,teamVariant,
      id:card.id + (teamVariant === 'base' ? '' : ':' + teamVariant)})));
  const momentById = new Map(moments.map(card => [card.id,card]));
  // Per-edition relative draw weights inside the unchanged 3% Team Season roll.
  // For the SAME historical team-season: Base > Bronze > Silver > Gold.
  const TEAM_VARIANT_WEIGHTS = Object.freeze({
    base: 1, bronze: .32, silver: .10, gold: .03
  });
  // A separate, plain-paper 1968 Topps test issue. Odds apply per eligible
  // slot; all five slots now follow the published odds without guarantees.
  const TOPPS_YEAR = 1968, TOPPS_SERIES = 1, TOPPS_INSERT_RATE = .15;
  const TOPPS_UNIFORM_SHARE = .20;
  const TOPPS69_UNIFORM_SHARE = .05;
  // New issue gets its own mixed-pack band once its catalog unlocks.
  const TOPPS69_INSERT_RATE = .15;
  const BACKGROUND_TEST_SERIES = 2;
  const UNDERGROUND_SERIES = 3;
  const UNDERGROUND_HEADLINER_CHANCE = .05;
  // 5% nickname insert only after the curated roster has eligible players.
  // Until then dedicated packs retain the original 80/20 Base/Headliners.
  const UNDERGROUND_NICKNAME_CHANCE = .05;
  const nicknameRegistry = window.DBLUndergroundNicknames;
  // Legacy Mixed: occasional Underground inserts, drawn independently
  // of the 5% Headliners slots in Underground-only packs. These chance
  // bands are disjoint and never reduce Team Season or 1968 Topps rates.
  const UNDERGROUND_MIXED_BASE_RATE = .04;
  const UNDERGROUND_MIXED_HEADLINER_RATE = .01;
  const TEAM_INSERT = Object.freeze({
    id: 'team-season', label: 'Team Season', insert: true
  });
  const TOPPS_PLAYER = Object.freeze({id: 'topps-1968', label: '1968 Topps', insert: true});
  const TOPPS69 = Object.freeze({id:'topps-1969',label:'Topps 1969',insert:true});
  const TOPPS69_UNIFORM = Object.freeze({id:'topps-1969-uniform',label:'1969 Uniform',insert:true});
  const TOPPS69_SERIES = 4;
  const isTopps69 = card => card?.type === 'topps-1969-player' || card?.type === 'topps-1969-uniform';
  const TOPPS_UNIFORM = Object.freeze({id: 'topps-1968-uniform', label: 'Topps Uniform', insert: true});
  const BACKGROUND_TEST = Object.freeze({id: 'background-test', label: 'Background Test', insert: true});
  const UNDERGROUND_BASE = Object.freeze({id: 'underground-1968', label: 'Underground · Base', insert: true});
  const UNDERGROUND_HEADLINER = Object.freeze({id: 'underground-headliner', label: 'Underground · Headliners', insert: true});
  const UNDERGROUND_NICKNAME = Object.freeze({id: 'underground-nickname', label: 'They Call Him…', insert: true});
  const RARITIES = [
    { id: 'common', label: 'Base', chance: 87.75, pool: 1 },
    { id: 'crome', label: 'Chrome', chance: 10, pool: .72 },
    { id: 'refractor', label: 'Refractor', chance: 2, pool: .42 },
    { id: 'black-label', label: 'Black Label', chance: .25, pool: .075 },
    { id: 'mythic-aether', label: 'Mythical · Aether', shortLabel: 'AETHER',
      chance: 0.1 / 3, pool: .15, mythical: true },
    { id: 'mythic-eclipse', label: 'Mythical · Eclipse', shortLabel: 'ECLIPSE',
      chance: 0.1 / 3, pool: .15, mythical: true },
    { id: 'mythic-aurora', label: 'Mythical · Aurora', shortLabel: 'AURORA',
      chance: 0.1 / 3, pool: .15, mythical: true }
  ];
  const STANDARD_RARITIES = RARITIES.filter(t => !t.mythical);
  const MYTHICAL_RARITIES = RARITIES.filter(t => t.mythical);
  // Migrate every previously collected card rather than discarding old tiers.
  // Rare + Epic become Refractor; Legendary becomes Black Label.
  // A player's peak OVR must meet the floor for the actual rarity drawn.
  // Keep the "common" ID for saved Base cards, preserving collections.
  // Existing owned cards are never removed or downgraded by this rule.
  const MIN_OVR_BY_RARITY = Object.freeze({
    common: 35,       // Base
    crome: 45,
    refractor: 55,
    'black-label': 60,
    'mythic-aether': 70,
    'mythic-eclipse': 70,
    'mythic-aurora': 70
  });
  const OLD_RARITY = Object.freeze({
    common: 'common', uncommon: 'crome', rare: 'refractor',
    epic: 'refractor', legendary: 'black-label'
  });
  const DATABASE = 'dbl-digital-cards-v1';
  const STORE = 'collections';
  // All original FLAGSHIP cards belong to the first collectible set.
  // Keep existing pid:rarity IDs so old collections and duplicates stay intact.
  const CARD_SERIES = 0;
  const KEY = 'archive';
  const FALLBACK = 'dbl-digital-cards-fallback-v1';
  const DEVICE_KEY = 'dbl-digital-cards-source-id-v1';
  const BACKUP_FORMAT = 'dbl-collection-backup';
  const BACKUP_VERSION = 1;
  const STATE_VERSION = 8; // v7 cards upgrade in place, preserving every copy.
  const SOURCE_ID_RE = /^[a-f0-9]{32}$/;
  function deviceSourceId() {
    try {
      const previous = window.localStorage.getItem(DEVICE_KEY);
      if (SOURCE_ID_RE.test(previous || '')) return previous;
    } catch (_) { /* IndexedDB may still be available. */ }
    const bytes = new Uint8Array(16);
    if (window.crypto?.getRandomValues) window.crypto.getRandomValues(bytes);
    else for (let i = 0; i < bytes.length; i++) bytes[i] = Math.floor(Math.random() * 256);
    const id = Array.from(bytes, byte => byte.toString(16).padStart(2, '0')).join('');
    try { window.localStorage.setItem(DEVICE_KEY, id); } catch (_) {}
    return id;
  }
  const thisSourceId = deviceSourceId();
  function sourceCounts(raw, fallbackCount = 0, strict = false) {
    const result = Object.create(null);
    let total = 0;
    if (raw && typeof raw === 'object' && !Array.isArray(raw)) {
      for (const [id, qty] of Object.entries(raw)) {
        if (!SOURCE_ID_RE.test(id) || !Number.isInteger(qty) || qty < 1 || qty > 1000000) {
          if (strict) throw Error('Backup has an invalid source counter.');
          continue;
        }
        total += qty;
        if (total > 100000000) {
          if (strict) throw Error('Backup source counts exceed the allowed limit.');
          break;
        }
        result[id] = qty;
      }
    } else if (strict) throw Error('Backup is missing its source counters.');
    if (strict && total !== fallbackCount)
      throw Error('Backup counters do not match its stored totals.');
    if (!strict && total !== fallbackCount) {
      return fallbackCount > 0 ? {[thisSourceId]: fallbackCount} : {};
    }
    return result;
  }
  const sumSourceCounts = counts => Object.values(counts).reduce((sum, n) => sum + n, 0);
  // Trade debits are grow-only and separate from gross acquisitions. This
  // lets later imports of older backups preserve already-surrendered copies.
  function spentCounts(raw, strict = false) {
    if (raw === undefined) return {};
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
      if (strict) throw Error('Invalid traded-card ledger.');
      return {};
    }
    const parsed = {};
    for (const [id, qty] of Object.entries(raw)) {
      if (!SOURCE_ID_RE.test(id) || !Number.isSafeInteger(qty) ||
          qty < 1 || qty > 1000000) {
        if (strict) throw Error('Invalid traded-card counter.');
        return {};
      }
      parsed[id] = qty;
    }
    if (sumSourceCounts(parsed) > 1000000) {
      if (strict) throw Error('Traded-card counters exceed the limit.');
      return {};
    }
    return parsed;
  }
  const netCopies = (gross, spent) =>
    Math.max(0, sumSourceCounts(gross) - sumSourceCounts(spent || {}));
  function unionSourceCounts(a, b) {
    const merged = {...a};
    for (const [id, count] of Object.entries(b))
      merged[id] = Math.max(merged[id] || 0, count);
    return merged;
  }
  const tierIndex = Object.fromEntries(RARITIES.map((r, i) => [r.id, i]));
  const tierMap = Object.fromEntries([...RARITIES, TEAM_INSERT, TOPPS_PLAYER, TOPPS_UNIFORM, BACKGROUND_TEST, UNDERGROUND_BASE, UNDERGROUND_HEADLINER, UNDERGROUND_NICKNAME, MOMENT, TOPPS69, TOPPS69_UNIFORM].map(r => [r.id, r]));
  const number = x => x == null || x === '' ? null : Number.isFinite(Number(x)) ? Number(x) : null;
  const integer = x => Number.isInteger(number(x)) ? number(x) : null;
  const str = x => typeof x === 'string' ? x.trim() : '';
  // Timestamps are optional metadata: legacy collections and backups have
  // none. Do not invent past acquisition dates or accept invalid/future ones.
  const acquisitionTime = value =>
    Number.isSafeInteger(value) && value > 0 &&
    value <= Date.now() + 86400000 ? value : 0;
  // The original team:<tid>:<year> ID becomes the Base edition, including
  // all formerly bronze-looking champion cards. New finishes use suffixes.
  const TEAM_VARIANTS = ['base','bronze','silver','gold'];
  const teamVariant = row => row?.teamVariant === undefined || row?.teamVariant === null
    ? 'base' : str(row.teamVariant);
  const teamId = (tid,year,variant='base') =>
    'team:' + tid + ':' + year + (variant==='base' ? '' : ':' + variant);
  function eligibleTeamVariant(card, variant) {
    if (variant==='base') return true;
    const playoff = Number.isInteger(card.playoffRoundsWon) && card.playoffRoundsWon>=0;
    const finalist = ['champion','finalist'].includes(card.finishKind);
    if (variant==='bronze') return playoff || finalist;
    if (variant==='silver') return finalist;
    if (variant==='gold') return card.finishKind==='champion';
    return false;
  }
  // Signatures are individual signed physical copies of an EXISTING edition,
  // not a new rarity or checklist requirement. The :auto storage suffix
  // preserves signed and unsigned copies (and older saved autos) separately.
  // All six Series 0 player rarities and both Underground player editions
  // can be signed; Team Season and Topps uniforms never can.
  const canAutograph = card =>
    card && Number.isSafeInteger(integer(card.pid)) && integer(card.pid) >= 0 &&
    ((card.type === 'topps-player' && card.rarity === TOPPS_PLAYER.id) ||
      (card.type === 'background-test' && card.rarity === BACKGROUND_TEST.id) ||
      (card.type === 'underground-player' &&
        (card.rarity === UNDERGROUND_BASE.id ||
          card.rarity === UNDERGROUND_HEADLINER.id ||
          card.rarity === UNDERGROUND_NICKNAME.id)) ||
      (!card.type && card.series === CARD_SERIES &&
        RARITIES.some(tier => tier.id === card.rarity)));
  const isAutograph = row => row?.autograph === true && canAutograph(row);
  const autoId = (baseId, row) => baseId + (isAutograph(row) ? ':auto' : '');
  const baseCardId = card => card?.autograph === true ?
    String(card.id || '').replace(/:auto$/, '') : card?.id;
  function autographPull(card, streaks) {
    if (!canAutograph(card)) return card;
    const signed = Math.random() < pityChance('autograph', streaks.autograph);
    streaks.autograph = signed ? 0 : missPity(streaks.autograph);
    return signed ? {...card, autograph:true, id:card.id + ':auto'} : card;
  }
  const nameOf = p => [p?.firstName, p?.lastName].filter(Boolean).join(' ').trim() || str(p?.name) || 'Unknown player';
  const listeners = new Set();
  let currentFile = null, fileVersion = 0, scanning = false, poolFile = null;
  let pool = [], poolByPid = new Map(), teamLogos = new Map(), activeSeason = null;
  // Lookup names from every player in the current league export, including
  // players outside collectible OVR ranges. Derived only; never persisted.
  let playerNamesByPid = new Map();
  let teamSeasonPool = [], teamSeasonById = new Map();
  let toppsPlayerPool = [], toppsUniformPool = [], toppsById = new Map();
  let backgroundTestPool = [], backgroundTestByPid = new Map();
  let undergroundBasePool = [], undergroundHeadlinerPool = [], undergroundNicknamePool = [], undergroundById = new Map();
  // Derived from the uploaded file, never stored in the collection.
  let marketProfiles = new Map();
  let archive1968 = null, currentPortraits = new Map(), currentPortraitAlternates = new Map();
  let archive1969 = null, topps69Pool = [], topps69ById = new Map(), rookieRanks69 = new Map();
  // Browsing a saved issue does not require rescanning the league. Keep its
  // visibility separate from the verified, live pack/market catalog.
  let observedLeagueSeason = null;
  function topps69Visible() {
    return observedLeagueSeason !== null ? observedLeagueSeason >= 1969 :
      Boolean(archive1969?.cards?.length);
  }
  function topps69BrowseCatalog() {
    if (!topps69Visible()) return [];
    return topps69Pool.length ? topps69Pool : (archive1969?.cards || []);
  }
  let collection = new Map(), packs = 0, collectionLoaded = false;
  let marketTaken = new Set(), trading = false;
  let packSources = {}, mergingCollection = false, deletingCards = false;
  // Pity advances only when a generated pack is actually collected, never
  // just because the user previewed/drew an uncollected pack.
  let pity = emptyPity();
  const pendingPity = new WeakMap();
  let savedOK = true, saveQueue = Promise.resolve();
  let problem = '';

  // Optional change information lets small preference updates skip expensive
  // gallery redraws. Existing collection listeners still work unchanged.
  const notify = (change = null) => {
    for (const callback of [...listeners]) {
      try { callback(change); } catch (error) { console.warn('DBL cards listener error', error); }
    }
  };
  function photoUrl(value, persist = false) {
    if (typeof value !== 'string') return '';
    if (/^https?:\/\/\S+$/i.test(value) && value.length < 1800) return value;
    // Do not persist embedded base64 photos: source league files already hold
    // them, and duplicating them could fill the browser's storage quota.
    if (!persist && value.length < 450000 &&
        /^data:image\/(?:jpeg|jpg|png|webp|gif);base64,/i.test(value)) return value;
    return '';
  }
  // Collection 1 cards have their own stable IDs and 1968-only metadata.
  // This normalization is shared by local restore and cross-device imports.
  const cardColor = (value,fallback) => typeof value==='string' && /^#[0-9a-f]{6}$/i.test(value) ? value : typeof value==='string' && /^#[0-9a-f]{3}$/i.test(value) ? '#'+value.slice(1).split('').map(c=>c+c).join('') : fallback;
  function normalize69(row,count,origins) {
    if(row?.type==='topps-1969-uniform') {
      const tid=integer(row.tid),uniform=str(row.uniform).toLowerCase();
      if(row.rarity!==TOPPS69_UNIFORM.id||row.series!==TOPPS69_SERIES||integer(row.era)!==1969||row.autograph===true||tid===null||tid<0||!['home','away'].includes(uniform)||!Number.isInteger(count)||count<0||count>1000000)return null;
      const teamName=str(row.teamName)||'Unknown team';
      return {id:'topps:1969:uniform:'+tid+':'+uniform,type:'topps-1969-uniform',rarity:TOPPS69_UNIFORM.id,series:TOPPS69_SERIES,era:1969,tid,uniform,count,sourceCounts:origins,favorite:row.favorite===true,lastAddedAt:acquisitionTime(row.lastAddedAt),name:teamName+' · '+uniform.toUpperCase(),team:str(row.team)||'DBL',teamName,franchiseName:str(row.franchiseName)||teamName,region:str(row.region),nickname:str(row.nickname),teamLogo:photoUrl(row.teamLogo,true),primaryColor:cardColor(row.primaryColor,'#333333'),secondaryColor:cardColor(row.secondaryColor,'#ffffff'),tertiaryColor:cardColor(row.tertiaryColor,''),uniformImage:photoUrl(row.uniformImage,true)};
    }
    const pid=integer(row?.pid),tid=integer(row?.tid);
    if(row?.type!=='topps-1969-player'||row.rarity!==TOPPS69.id||row.series!==TOPPS69_SERIES||integer(row.era)!==1969||row.autograph===true||pid===null||pid<0||tid===null||tid<0||!Number.isInteger(count)||count<0||count>1000000)return null;
    return {id:'topps:1969:player:'+pid,type:'topps-1969-player',rarity:TOPPS69.id,series:TOPPS69_SERIES,era:1969,pid,tid,count,sourceCounts:origins,favorite:row.favorite===true,lastAddedAt:acquisitionTime(row.lastAddedAt),
      name:str(row.name)||'Unknown player',firstName:str(row.firstName),lastName:str(row.lastName),team:str(row.team)||'DBL',teamName:str(row.teamName)||'Unknown team',franchiseName:str(row.franchiseName)||str(row.teamName),teamLogo:photoUrl(row.teamLogo,true),
      primaryColor:cardColor(row.primaryColor,'#333333'),secondaryColor:cardColor(row.secondaryColor,'#ffffff'),tertiaryColor:cardColor(row.tertiaryColor,''),jersey:/^\d{1,3}$/.test(String(row.jersey??''))?String(row.jersey):'',pos:str(row.pos)||'—',rookie:row.rookie===true,draftPick:integer(row.draftPick),draftYear:integer(row.draftYear),college:str(row.college),ovr:number(row.ovr),gp:number(row.gp),ppg:number(row.ppg),rpg:number(row.rpg),apg:number(row.apg),photo:photoUrl(row.photo,true)};
  }
  // Keep vintage colors tied to the issued team, not later rebrands.
  function team69Tertiary(team, season) {
    if (!team) return '';
    const hist = team.history.filter(row=>integer(row.season)<=1969).slice(-1)[0];
    return (season===1969 ? cardColor(team.colors?.[2],'') : '') ||
      cardColor(hist?.colors?.[2],'');
  }
  function build69(player,season,teams) {
    if(season<1969)return null;
    const pid=integer(player?.pid);
    if(pid===null||pid<0)return null;
    const rows=(Array.isArray(player.stats)?player.stats:[]).filter(s=>integer(s.season)===1969&&!s.playoffs&&integer(s.tid)>=0&&number(s.gp)>0);
    const live=season===1969&&integer(player.tid)>=0;
    if(!rows.length&&!live)return null;
    const teamGames=new Map();
    for(const row of rows)teamGames.set(integer(row.tid),(teamGames.get(integer(row.tid))||0)+number(row.gp));
    const tid=live?integer(player.tid):[...teamGames].sort((a,b)=>b[1]-a[1]||a[0]-b[0])[0]?.[0];
    const team=teams.get(tid);
    if(!team)return null;
    const historical=teamAt(teams,tid,1969);
    const hist=team.history.filter(s=>integer(s.season)<=1969).slice(-1)[0];
    const colors=(live?team.colors:hist?.colors)||hist?.colors||[];
    const rating=ratingData(player,1969).selected;
    const stats=rows.filter(s=>integer(s.tid)===tid);
    const sum=k=>stats.reduce((a,s)=>a+(number(s[k])||0),0);
    const gp=sum('gp'),avg=n=>gp?Math.round(n/gp*10)/10:0;
    return normalize69({type:'topps-1969-player',rarity:TOPPS69.id,series:TOPPS69_SERIES,era:1969,pid,tid,name:nameOf(player),firstName:str(player.firstName),lastName:str(player.lastName),team:historical.abbrev,teamName:historical.name,franchiseName:historical.name,teamLogo:historical.logo,primaryColor:colors[0],secondaryColor:colors[1],tertiaryColor:team69Tertiary(team,season),pos:str(rating.pos)||str(player.pos),jersey:jerseyOf(player,1969,tid,season),rookie:!(player.stats||[]).some(s=>!s.playoffs&&integer(s.season)<1969&&number(s.gp)>0),draftPick:player.draft?.pick,draftYear:player.draft?.year,college:player.college,ovr:rating.ovr,gp,ppg:avg(sum('pts')),rpg:avg(sum('orb')+sum('drb')||sum('trb')),apg:avg(sum('ast')),photo:player.imgURL},1,{});
  }
  function build69Uniforms(teams,season,players) {
    if(season<1969)return [];
    const tids=new Set(players.map(p=>p.tid));
    for(const [tid,team] of teams)if(team.history.some(row=>integer(row.season)===1969))tids.add(tid);
    const result=[];
    for(const tid of tids) {
      const team=teams.get(tid),historical=teamAt(teams,tid,1969);
      if(!team||!historical)continue;
      const hist=team.history.filter(row=>integer(row.season)<=1969).slice(-1)[0];
      const colors=season===1969?(team.colors?.length?team.colors:hist?.colors):hist?.colors;
      for(const uniform of ['home','away']) {
        const card=normalize69({type:'topps-1969-uniform',rarity:TOPPS69_UNIFORM.id,series:TOPPS69_SERIES,era:1969,tid,uniform,team:historical.abbrev,teamName:historical.name,franchiseName:historical.name,region:str(hist?.region)||team.region,nickname:str(hist?.name)||team.name,teamLogo:historical.logo,primaryColor:colors?.[0],secondaryColor:colors?.[1],tertiaryColor:team69Tertiary(team,season)},1,{});
        if(card)result.push(card);
      }
    }
    return result.sort((a,b)=>a.teamName.localeCompare(b.teamName)||a.uniform.localeCompare(b.uniform));
  }
  function validate69(raw) {
    if(raw==null)return null;
    if(raw.year!==1969||typeof raw.locked!=='boolean'||!Array.isArray(raw.cards)||raw.cards.length>50000)throw Error('Invalid Topps 1969 archive.');
    const seen=new Set();
    const cards=raw.cards.map(row=>{const c=normalize69(row,1,{});if(!c||c.id!==row.id||seen.has(c.id))throw Error('Invalid Topps 1969 edition.');seen.add(c.id);return c;});
    return {year:1969,locked:raw.locked,cards};
  }
  function update69(target,fresh) {
    if(!fresh)return false;
    let changed=false;
    // Older backups omit tertiaryColor; do not erase a known color unless
    // the player's issued team has actually changed.
    const tertiary = fresh.tertiaryColor || (target.tid===fresh.tid ? target.tertiaryColor || '' : '');
    if (target.tertiaryColor!==tertiary) {target.tertiaryColor=tertiary;changed=true;}
    for(const key of (target.type==='topps-1969-uniform'?['name','tid','team','teamName','franchiseName','teamLogo','primaryColor','secondaryColor','region','nickname','uniform','uniformImage']:['name','firstName','lastName','tid','team','teamName','franchiseName','teamLogo','primaryColor','secondaryColor','jersey','pos','rookie','draftPick','draftYear','college','ovr','gp','ppg','rpg','apg']))if(target[key]!==fresh[key]){target[key]=fresh[key];changed=true;}
    return changed;
  }
  function normalizedTopps(row, count, sourceLedger) {
    if (!row || (row.type !== 'topps-player' && row.type !== 'topps-uniform') ||
        integer(row.era) !== TOPPS_YEAR || !Number.isInteger(count) ||
        count < 0 || count > 1000000) return null;
    const team = str(row.team) || 'DBL';
    const teamName = str(row.teamName) || 'Unknown team';
    const tid = integer(row.tid);
    if (row.type === 'topps-player') {
      const pid = integer(row.pid);
      if (row.rarity !== TOPPS_PLAYER.id || pid === null || pid < 0) return null;
      return {
        id: autoId('topps:1968:player:' + pid, row),
        type: 'topps-player', rarity: TOPPS_PLAYER.id, series: TOPPS_SERIES,
        autograph: isAutograph(row),
        count, sourceCounts: sourceLedger, favorite: row.favorite === true,
        lastAddedAt: acquisitionTime(row.lastAddedAt), pid, era: TOPPS_YEAR, tid,
        name: str(row.name) || 'Unknown player',
        firstName: str(row.firstName), lastName: str(row.lastName),
        jersey: /^\d{1,3}$/.test(String(row.jersey || '')) ? String(row.jersey) : '',
        team, teamName, franchiseName: str(row.franchiseName) || teamName,
        teamLogo: photoUrl(row.teamLogo, true),
        pos: str(row.pos) || '—', rookie: row.rookie === true,
        draftPick: integer(row.draftPick), draftYear: integer(row.draftYear),
        college: str(row.college),
        // Optional rank for top ten 1968 rookies, derived from 1968 OVR.
        // Older saved cards and backups without it remain fully compatible.
        rookieRank: row.rookie === true && Number.isSafeInteger(integer(row.rookieRank)) &&
          integer(row.rookieRank) >= 1 && integer(row.rookieRank) <= 10
          ? integer(row.rookieRank) : null,
        ovr: number(row.ovr), gp: number(row.gp), ppg: number(row.ppg),
        rpg: number(row.rpg), apg: number(row.apg), photo: photoUrl(row.photo, true)
      };
    }
    const uniform = str(row.uniform).toLowerCase();
    if (row.rarity !== TOPPS_UNIFORM.id || tid === null || tid < 0 ||
        (uniform !== 'home' && uniform !== 'away')) return null;
    return {
      id: 'topps:1968:uniform:' + tid + ':' + uniform,
      type: 'topps-uniform', rarity: TOPPS_UNIFORM.id, series: TOPPS_SERIES,
      count, sourceCounts: sourceLedger, favorite: row.favorite === true,
        lastAddedAt: acquisitionTime(row.lastAddedAt), tid, era: TOPPS_YEAR,
      uniform, name: teamName + ' · ' + uniform.toUpperCase(),
      team, teamName, franchiseName: str(row.franchiseName) || teamName,
      teamLogo: photoUrl(row.teamLogo, true), uniformImage: photoUrl(row.uniformImage, true)
    };
  }

  function undergroundId(pid, edition = 'player') {
    // Existing boolean callers intentionally keep the same IDs.
    const code = edition === true ? 'headliner' :
      edition === false ? 'player' : edition;
    return 'underground:1968:' + code + ':' + pid;
  }
  // Wholly separate Series 3, but same verified 1968-active roster/photos.
  function normalizeUnderground(row, count, origins) {
    const pid = integer(row?.pid);
    const headliner = row?.rarity === UNDERGROUND_HEADLINER.id;
    const nicknameEdition = row?.rarity === UNDERGROUND_NICKNAME.id;
    if (row?.type !== 'underground-player' ||
        (row.rarity !== UNDERGROUND_BASE.id && !headliner && !nicknameEdition) ||
        (nicknameEdition && (!str(row.nickname) || str(row.nickname).length > 80)) ||
        integer(row.series) !== UNDERGROUND_SERIES ||
        integer(row.era) !== TOPPS_YEAR || pid === null || pid < 0 ||
        (row.autograph === true && !canAutograph(row)) ||
        !Number.isInteger(count) ||
        count < 0 || count > 1000000) return null;
    const teamName = str(row.teamName) || '1968 team unavailable';
    return {
      id: autoId(undergroundId(pid, nicknameEdition ? 'nickname' : headliner), row),
      type: 'underground-player',
      rarity: nicknameEdition ? UNDERGROUND_NICKNAME.id :
        headliner ? UNDERGROUND_HEADLINER.id : UNDERGROUND_BASE.id,
      nickname: nicknameEdition ? str(row.nickname) : '',
      autograph: isAutograph(row),
      series: UNDERGROUND_SERIES, era: TOPPS_YEAR, pid, tid: integer(row.tid),
      count, sourceCounts: origins, favorite: row.favorite === true,
      lastAddedAt: acquisitionTime(row.lastAddedAt),
      name: str(row.name) || 'Unknown player',
      firstName: str(row.firstName), lastName: str(row.lastName),
      team: str(row.team) || 'DBL', teamName,
      franchiseName: str(row.franchiseName) || teamName,
      teamLogo: photoUrl(row.teamLogo, true), pos: str(row.pos) || '—',
      jersey: /^\d{1,3}$/.test(String(row.jersey || '')) ? String(row.jersey) : '',
      rookie: row.rookie === true, college: str(row.college),
      draftYear: integer(row.draftYear), ovr: number(row.ovr),
      gp: number(row.gp), ppg: number(row.ppg), rpg: number(row.rpg),
      apg: number(row.apg), photo: photoUrl(row.photo, true)
    };
  }
  function updateUnderground(target, fresh) {
    if (archive1968?.locked) return applyArchiveCard(target);
    let changed = false;
    for (const key of ['name','firstName','lastName','team','teamName',
      'franchiseName','teamLogo','tid','pos','jersey','rookie','college',
      'draftYear','ovr','gp','ppg','rpg','apg','nickname']) {
      if (fresh[key] !== undefined && fresh[key] !== null &&
          fresh[key] !== '' && target[key] !== fresh[key]) {
        target[key] = fresh[key];
        changed = true;
      }
    }
    if (!target.photo && fresh.photo) {target.photo = fresh.photo; changed = true;}
    return changed;
  }
  // Stable one-card-per-player IDs; a later season does not erase copies.
  // The cutout is deliberately NOT saved: only original public photo URLs.
  function normalizeBackgroundTest(row, count, origins) {
    const pid = integer(row?.pid), era = integer(row?.era);
    if (row?.type !== 'background-test' ||
        row?.rarity !== BACKGROUND_TEST.id ||
        pid === null || pid < 0 || era === null ||
        !Number.isInteger(count) || count < 0 || count > 1000000) return null;
    return {
      id: autoId('bgtest:player:' + pid, row), type: 'background-test',
      rarity: BACKGROUND_TEST.id, series: BACKGROUND_TEST_SERIES,
      autograph: isAutograph(row),
      count, sourceCounts: origins, favorite: row.favorite === true,
      lastAddedAt: acquisitionTime(row.lastAddedAt),
      pid, era, tid: integer(row.tid),
      name: str(row.name) || 'Unknown player',
      team: str(row.team) || 'DBL',
      teamName: str(row.teamName) || 'Current team unavailable',
      currentOvr: number(row.currentOvr),
      photo: photoUrl(row.photo, true)
    };
  }
  function updateBackgroundTest(target, fresh) {
    let changed = false;
    for (const key of ['era','tid','name','team','teamName','currentOvr']) {
      if (fresh[key] !== undefined && fresh[key] !== null &&
          target[key] !== fresh[key]) {
        target[key] = fresh[key];
        changed = true;
      }
    }
    if (!target.photo && fresh.photo) {target.photo = fresh.photo;changed = true;}
    return changed;
  }
  function currentPlayerOvr(player, year) {
    let latestYear = -Infinity, rating = null;
    for (const row of Array.isArray(player?.ratings) ? player.ratings : []) {
      const ratedYear = integer(row?.season), ovr = number(row?.ovr);
      if (ratedYear === null || ratedYear > year || ovr === null) continue;
      if (ratedYear >= latestYear) {latestYear = ratedYear; rating = ovr;}
    }
    return rating;
  }
  function backgroundPlayerCard(player, year, teams) {
    const pid = integer(player?.pid), tid = integer(player?.tid);
    if (pid === null || pid < 0 || tid === null || tid < -1) return null;
    const currentOvr = currentPlayerOvr(player, year);
    if (currentOvr === null || currentOvr < 50) return null;
    const team = tid >= 0 ? teamAt(teams, tid, year) : null;
    return {
      id:'bgtest:player:' + pid, type:'background-test',
      rarity:BACKGROUND_TEST.id, series:BACKGROUND_TEST_SERIES, count:1,
      pid, tid, era:year, currentOvr,
      name:nameOf(player), team:team?.abbrev || 'FA',
      teamName:team?.name || 'Free Agent',
      // Runtime can use an embedded image from the league export.
      // Only a small public URL can ever be written into card storage.
      image:photoUrl(player.imgURL) || photoUrl(player.imgURLSmall),
      imageFallback:photoUrl(player.imgURLSmall),
      photo:photoUrl(player.imgURL, true) || photoUrl(player.imgURLSmall, true)
    };
  }
  function updateTopps(target, fresh) {
    if (archive1968?.locked) return applyArchiveCard(target);
    let changed = false;
    for (const key of ['name','firstName','lastName','jersey','team','teamName',
      'franchiseName','teamLogo','tid','pos','rookie','draftPick','draftYear','college','ovr','gp','ppg','rpg','apg',
      'photo','uniformImage']) {
      if (fresh[key] !== undefined && fresh[key] !== null && fresh[key] !== '' &&
          fresh[key] !== target[key]) {
        target[key] = fresh[key];
        changed = true;
      }
    }
    // Recalculate the ranking from the actual 1968 rookies whenever a
    // league file is loaded. A player falling out of the top ten must lose
    // an old rank, so unlike ordinary metadata, null is meaningful here.
    if (Object.prototype.hasOwnProperty.call(fresh,'rookieRank') &&
        fresh.rookieRank !== target.rookieRank) {
      target.rookieRank = fresh.rookieRank;
      changed = true;
    }
    return changed;
  }
  // DBL drafts take place after the named season: the 1967 draft
  // supplies the 1968 rookie class, not the 1968 draft.
  function draftFacts1968(player) {
    const draftYear = integer(player?.draft?.year);
    const priorGames = (Array.isArray(player?.stats) ? player.stats : [])
      .some(row => !row?.playoffs && (integer(row?.season) ?? Infinity) < TOPPS_YEAR &&
        (number(row.gp) ?? 0) > 0);
    return {draftYear, rookie: draftYear === TOPPS_YEAR - 1 && !priorGames};
  }
  function topperPlayer(player, fileYear, teams) {
    if (fileYear < TOPPS_YEAR || integer(player?.pid) === null ||
        integer(player.pid) < 0) return null;
    const facts = draftFacts1968(player);
    if (facts.draftYear !== null && facts.draftYear >= TOPPS_YEAR) return null;
    const rows = (Array.isArray(player.stats) ? player.stats : [])
      .filter(x => !x?.playoffs && integer(x?.season) === TOPPS_YEAR &&
        (integer(x?.tid) ?? -1) >= 0 && (number(x?.gp) ?? 0) > 0);
    // The current 1968 roster also includes preseason/new players with no GP.
    const live1968 = fileYear === TOPPS_YEAR && (integer(player.tid) ?? -1) >= 0;
    if (!rows.length && !live1968) return null;
    let tid = null, mostGames = -1;
    for (const row of rows) {
      const games = number(row.gp) ?? 0;
      if (games > mostGames) {mostGames = games; tid = integer(row.tid);}
    }
    if (tid === null && live1968) tid = integer(player.tid);
    if (tid === null || !teams.has(tid)) return null;
    const stats = rows.filter(row => integer(row.tid) === tid);
    const gp = stats.reduce((sum, row) => sum + (number(row.gp) ?? 0), 0);
    const pts = stats.reduce((sum, row) => sum + (number(row.pts) ?? 0), 0);
    const trb = stats.reduce((sum, row) => sum + (number(row.trb) ?? 0), 0);
    const ast = stats.reduce((sum, row) => sum + (number(row.ast) ?? 0), 0);
    const pastRatings = ratingData(player, TOPPS_YEAR);
    const current = pastRatings.selected;
    const historic = teamAt(teams, tid, TOPPS_YEAR);
    const franchise = teamAt(teams, tid, fileYear);
    const jersey = jerseyOf(player, TOPPS_YEAR, tid, fileYear);
    return {
      id: 'topps:1968:player:' + integer(player.pid),
      type: 'topps-player', rarity: TOPPS_PLAYER.id, series: TOPPS_SERIES,
      count: 1, pid: integer(player.pid), era: TOPPS_YEAR, tid,
      name: nameOf(player), firstName: str(player.firstName),
      lastName: str(player.lastName), jersey,
      team: historic?.abbrev || 'DBL',
      teamName: historic?.name || 'Unknown team',
      franchiseName: franchise?.name || historic?.name || 'Unknown team',
      teamLogo: photoUrl(historic?.logo, true), logo: historic?.logo || '',
      pos: str(current.pos) || str(player.pos) || '—',
      rookie: facts.rookie, draftPick: integer(player.draft?.pick),
      college: str(player.college), draftYear: facts.draftYear,
      rookieRank: null,
      ovr: number(current.ovr), gp,
      ppg: gp ? Math.round(pts / gp * 10) / 10 : 0,
      rpg: gp ? Math.round(trb / gp * 10) / 10 : 0,
      apg: gp ? Math.round(ast / gp * 10) / 10 : 0,
      photo: photoUrl(player.imgURL, true), image: photoUrl(player.imgURL)
    };
  }
  function ratingData(player, season) {
    let selected = null, mostRecent = -Infinity;
    let peak = null, peakRow = null, peakSeason = null;
    for (const row of Array.isArray(player?.ratings) ? player.ratings : []) {
      const year = integer(row?.season);
      if (year === null || year > season) continue;
      const value = number(row?.ovr);
      if (year >= mostRecent) { selected = row; mostRecent = year; }
      // Earlier season wins a cross-year tie; last row within that
      // season wins a same-year tie (e.g. multiple rating snapshots).
      if (value !== null && (peak === null || value > peak ||
          (value === peak && (year < peakSeason || year === peakSeason)))) {
        peak = value;
        peakRow = row;
        peakSeason = year;
      }
    }
    return {selected: selected || {}, peak, peakRow: peakRow || {},
      peakSeason, recentSeason: mostRecent === -Infinity ? null : mostRecent};
  }
  function teamAt(teams, tid, year) {
    const team = teams.get(tid);
    if (!team) return null;
    const history = team.history || [];
    const eligible = history.filter(row => (integer(row.season) ?? Infinity) <= year);
    const row = eligible.length ? eligible[eligible.length - 1] : null;
    let historicalLogo = '';
    for (const entry of eligible) {
      const found = photoUrl(entry.imgURL) || photoUrl(entry.imgURLSmall);
      if (found) historicalLogo = found;
    }
    return {
      abbrev: str(row?.abbrev) || team.abbrev,
      name: [str(row?.region) || team.region, str(row?.name) || team.name]
        .filter(Boolean).join(' ') || team.name || 'League archive',
      logo: historicalLogo || team.baseLogo || ''
    };
  }
  function teamForPeak(player, peakYear, fileYear) {
    if (peakYear === null) return null;
    const gp = new Map();
    for (const row of Array.isArray(player?.stats) ? player.stats : []) {
      if (integer(row?.season) !== peakYear || row?.playoffs) continue;
      const tid = integer(row.tid);
      if (tid === null || tid < 0) continue;
      gp.set(tid, (gp.get(tid) || 0) + Math.max(0, number(row.gp) ?? 0));
    }
    if (gp.size) {
      return [...gp.entries()].sort((a, b) => b[1] - a[1] || a[0] - b[0])[0][0];
    }
    // No season stats (preseason or an incomplete archive): use the
    // franchise recorded in player transactions through that season.
    let latest = null;
    for (const tx of Array.isArray(player?.transactions) ? player.transactions : []) {
      const year = integer(tx?.season), tid = integer(tx?.tid);
      if (year === null || year > peakYear || tid === null || tid < 0) continue;
      if (!latest || year > latest.year || (year === latest.year &&
          (number(tx.phase) ?? 0) >= latest.phase)) {
        latest = {year, phase: number(tx.phase) ?? 0, tid};
      }
    }
    if (latest) return latest.tid;
    const draftYear = integer(player?.draft?.year), draftedTid = integer(player?.draft?.tid);
    if (draftedTid !== null && draftedTid >= 0 &&
        draftYear !== null && peakYear >= draftYear &&
        peakYear <= draftYear + 1) return draftedTid;
    // Only use the current roster for the current season: an old peak
    // cannot be assigned to the player's present-day franchise.
    if (peakYear === fileYear && (integer(player?.tid) ?? -1) >= 0)
      return integer(player.tid);
    return null;
  }
  function careerData(player) {
    const years = new Map();
    for (const stat of Array.isArray(player?.stats) ? player.stats : []) {
      const year = integer(stat?.season);
      if (year === null || stat.playoffs || (number(stat.gp) ?? 0) <= 0) continue;
      if (!years.has(year)) years.set(year, []);
      years.get(year).push(stat);
    }
    let gp = 0, pts = 0, ws = 0, lastTid = null, lastYear = -Infinity;
    for (const [year, rows] of years) {
      const realTeams = rows.filter(row => (integer(row.tid) ?? -1) >= 0);
      for (const row of realTeams.length ? realTeams : rows) {
        gp += number(row.gp) ?? 0;
        pts += number(row.pts) ?? 0;
        ws += number(row.ws) ?? ((number(row.ows) ?? 0) + (number(row.dws) ?? 0));
        const tid = integer(row.tid);
        if (tid !== null && tid >= 0 && year >= lastYear) {
          lastYear = year; lastTid = tid;
        }
      }
    }
    return {gp: Math.round(gp), ppg: gp ? Math.round(pts / gp * 10) / 10 : null,
      ws: Math.round(ws * 10) / 10, lastTid};
  }
  function jerseyOf(player, peakYear, tid, fileYear) {
    const valid = value => {
      const v = value === undefined || value === null ? '' : String(value).trim();
      return /^\d{1,3}$/.test(v) ? v : '';
    };
    if (peakYear === null) return '';
    let jersey = '', maxGames = -1;
    for (const row of Array.isArray(player?.stats) ? player.stats : []) {
      if (integer(row?.season) !== peakYear || row.playoffs) continue;
      if (tid !== null && integer(row.tid) !== tid) continue;
      const candidate = valid(row.jerseyNumber);
      if (!candidate) continue;
      const games = number(row.gp) ?? 0;
      if (games >= maxGames) { jersey = candidate; maxGames = games; }
    }
    // Never apply a present-day jersey number to an unrelated past season.
    if (!jersey && peakYear === fileYear && integer(player?.tid) === tid)
      jersey = valid(player?.jerseyNumber);
    return jersey;
  }
  function playerInfo(player, season, teams) {
    const pid = integer(player?.pid);
    if (pid === null || pid < 0 || integer(player.tid) === -2) return null;
    const ratings = ratingData(player, season);
    if (ratings.peak === null ||
        ratings.peak < MIN_OVR_BY_RARITY.common) return null;
    const career = careerData(player);
    const peakYear = ratings.peakSeason;
    const peakTid = teamForPeak(player, peakYear, season);
    const historicTeam = peakTid === null ? null : teamAt(teams, peakTid, peakYear);
    const franchiseTeam = peakTid === null ? null : teamAt(teams, peakTid, season);
    const draftYear = integer(player?.draft?.year);
    const hadPriorGames = (Array.isArray(player.stats) ? player.stats : [])
      .some(row => !row?.playoffs && (integer(row?.season) ?? Infinity) < peakYear &&
        (number(row?.gp) ?? 0) > 0);
    const rookie = peakYear !== null && draftYear !== null &&
      draftYear >= peakYear - 1 && draftYear <= peakYear && !hadPriorGames;
    const rating = peakYear === null ? ratings.selected : ratings.peakRow;
    const ovr = ratings.peak;
    const pot = number(rating.pot);
    const latestPot = number(ratings.selected.pot);
    return {
      pid, name: nameOf(player),
      firstName: str(player.firstName), lastName: str(player.lastName),
      jersey: jerseyOf(player, peakYear, peakTid, season),
      team: historicTeam?.abbrev || 'DBL',
      teamName: historicTeam?.name || 'Team unavailable',
      // Franchise ID is stable across team name/city changes; only the
      // Checklist uses these read-only fields for completion grouping.
      franchiseTid: peakTid,
      franchiseName: franchiseTeam?.name || historicTeam?.name || 'Team unavailable',
      teamLogo: historicTeam?.logo || '',
      publicTeamLogo: photoUrl(historicTeam?.logo, true),
      pos: str(rating.pos) || str(player.pos) || '—',
      era: peakYear, peakVerified: peakYear !== null, rookie, ovr, pot,
      draftPick: integer(player.draft?.pick),
      draftYear: draftYear !== null && draftYear > 0 ? draftYear : null,
      college: str(player.college),
      peak: ratings.peak,
      gp: career.gp, ppg: career.ppg, ws: career.ws,
      image: photoUrl(player?.imgURL),
      publicImage: photoUrl(player?.imgURL, true),
      score: (ratings.peak ?? 0) * .86 + (latestPot ?? ratings.peak ?? 0) * .14
    };
  }
  function openDb() {
    if (!window.indexedDB) return Promise.resolve(null);
    return new Promise(resolve => {
      try {
        const request = window.indexedDB.open(DATABASE, 1);
        request.onupgradeneeded = () => {
          if (!request.result.objectStoreNames.contains(STORE)) request.result.createObjectStore(STORE);
        };
        request.onsuccess = () => resolve(request.result);
        request.onerror = () => resolve(null);
        request.onblocked = () => resolve(null);
      } catch (_) { resolve(null); }
    });
  }
  const dbReady = openDb();
  function localRead() {
    try { return JSON.parse(window.localStorage.getItem(FALLBACK) || 'null'); }
    catch (_) { return null; }
  }
  function localWrite(state) {
    try { window.localStorage.setItem(FALLBACK, JSON.stringify(state)); return true; }
    catch (_) { return false; }
  }
  async function readState() {
    const db = await dbReady;
    if (!db) return localRead();
    try {
      const result = await new Promise((resolve, reject) => {
        const tx = db.transaction(STORE, 'readonly');
        const request = tx.objectStore(STORE).get(KEY);
        request.onsuccess = () => resolve(request.result || null);
        request.onerror = () => reject(request.error);
      });
      return result || localRead();
    } catch (_) { return localRead(); }
  }
  async function writeState(state) {
    const db = await dbReady;
    if (!db) return localWrite(state);
    try {
      await new Promise((resolve, reject) => {
        const tx = db.transaction(STORE, 'readwrite');
        tx.objectStore(STORE).put(state, KEY);
        tx.oncomplete = () => resolve();
        tx.onerror = () => reject(tx.error || new Error('Could not save cards'));
        tx.onabort = () => reject(tx.error || new Error('Card save aborted'));
      });
      return true;
    } catch (error) {
      console.warn('Card storage failed; trying local fallback.', error);
      return localWrite(state);
    }
  }
  function normalizeMoment(row, qty, origins) {
    const canonical = momentById.get(row.id);
    if (!canonical || row.rarity !== 'moment' || row.autograph === true ||
        (row.teamVariant != null && row.teamVariant !== canonical.teamVariant)) return null;
    return {...canonical, count:qty, sourceCounts:origins,
      favorite:row.favorite === true, lastAddedAt:acquisitionTime(row.lastAddedAt)};
  }
  const vintage1968 = card => ['topps-player','topps-uniform','underground-player'].includes(card?.type);
  const archiveFields = ['id','type','rarity','series','era','pid','tid','name','firstName','lastName','jersey','team','teamName','franchiseName','teamLogo','pos','rookie','draftPick','draftYear','college','rookieRank','ovr','gp','ppg','rpg','apg','uniform','uniformImage','nickname'];
  function archiveCard(card) {
    const result = {};
    for (const key of archiveFields) if (card[key] !== undefined) result[key] = card[key];
    result.teamLogo = photoUrl(card.logo || card.teamLogo);
    return result;
  }
  // Repair catalog metadata only. Owned copies and their acquisition
  // ledgers are intentionally independent of the set's eligible roster.
  function sanitize1968Archive(archive, factsByPid = null) {
    if (!archive) return null;
    const cards = [];
    for (const card of archive.cards) {
      if (card.type === 'topps-uniform') { cards.push(card); continue; }
      const facts = factsByPid?.get(integer(card.pid));
      const draftYear = facts?.draftYear ?? integer(card.draftYear);
      if (draftYear !== null && draftYear >= TOPPS_YEAR) continue;
      // Legacy backups may omit draft metadata; defer unknown flags until
      // a league scan can supply evidence. Never guess from the year range.
      const rookie = draftYear === TOPPS_YEAR - 1
        ? (facts?.draftYear === draftYear ? facts.rookie : card.rookie === true)
        : draftYear === null && !factsByPid ? card.rookie === true : false;
      cards.push({...card,draftYear,rookie});
    }
    if (!cards.length) return null;
    // Re-rank the actual 1968 class; excluded future rookies must not
    // occupy a top-ten slot or carry a rookie pricing premium.
    const ranked = cards.filter(c=>c.type==='topps-player' && c.rookie &&
        Number.isFinite(c.ovr))
      .sort((a,b)=>b.ovr-a.ovr || (b.ppg??0)-(a.ppg??0) ||
        (a.draftPick??Infinity)-(b.draftPick??Infinity) || a.pid-b.pid);
    const ranks = new Map(ranked.slice(0,10).map((c,i)=>[c.id,i+1]));
    for (const card of cards) if (card.type==='topps-player')
      card.rookieRank = ranks.get(card.id) ?? null;
    return {...archive,cards};
  }
  function validateArchive(raw) {
    if (raw == null) return null;
    if (raw.year !== TOPPS_YEAR || typeof raw.locked !== 'boolean' || !Array.isArray(raw.cards) || raw.cards.length > 50000)
      throw Error('Invalid 1968 card archive.');
    const seen = new Set(), cards = [];
    for (const row of raw.cards) {
      const clean = row?.type === 'underground-player' ? normalizeUnderground(row,1,{}) : normalizedTopps(row,1,{});
      if (!clean || row.autograph === true || clean.id !== row.id || seen.has(clean.id))
        throw Error('Invalid or duplicate 1968 archive edition.');
      seen.add(clean.id);
      cards.push(archiveCard({...clean,teamLogo:photoUrl(row.teamLogo),college:str(row.college),draftYear:integer(row.draftYear)}));
    }
    if (!cards.length) throw Error('Empty 1968 archive.');
    return sanitize1968Archive({year:TOPPS_YEAR,locked:raw.locked,cards});
  }
  function preferredArchive(local,incoming) {
    // A finalized local archive cannot be replaced by a later export or import.
    return local?.locked ? local : incoming?.locked ? incoming : local || incoming;
  }
  function applyArchiveCard(target, archive = archive1968) {
    if (!archive?.locked || !vintage1968(target)) return false;
    const canonical = archive.cards.find(card => card.id === baseCardId(target));
    if (!canonical) return false;
    let changed = false;
    for (const key of archiveFields) {
      if (key === 'id') continue;
      if (target[key] !== canonical[key]) {
        if (canonical[key] === undefined) delete target[key]; else target[key] = canonical[key];
        changed = true;
      }
    }
    return changed;
  }
  // Optional, versioned appearance metadata; reset is an explicit timestamped
  // record so an older backup cannot resurrect a previous customization.
  function autographPlacement(value) {
    if (!value || !Number.isSafeInteger(value.updatedAt) || value.updatedAt <= 0) return null;
    if (value.reset === true) return {updatedAt:value.updatedAt, reset:true};
    const {x,y,scale,rotation,updatedAt} = value;
    if (![x,y,scale,rotation].every(Number.isFinite) ||
        Math.abs(x)>100 || Math.abs(y)>100 || scale<.4 || scale>1.6 || Math.abs(rotation)>45) return null;
    return {x,y,scale,rotation,updatedAt};
  }
  function inheritAutographPlacement(item,row) {
    const placement = item?.autograph === true ? autographPlacement(row?.autographPlacement) : null;
    if (placement && placement.updatedAt > (item.autographPlacement?.updatedAt || 0)) {
      item.autographPlacement = placement;
      return true;
    }
    return false;
  }
  function parseState(value) {
    try {archive1969=validate69(value?.archive1969);}catch(error){console.warn('Invalid Topps 1969 archive.',error);archive1969=null;}
    try { archive1968 = validateArchive(value?.archive1968); }
    catch (error) { console.warn('Invalid 1968 archive; preserving owned cards.',error); archive1968 = null; }
    collection = new Map();
    for (const row of Array.isArray(value?.items) ? value.items : []) {
      const savedCount = integer(row?.count);
      if (savedCount === null || savedCount < 0 || savedCount > 1000000) continue;
      const spent = spentCounts(row?.tradeSpent);
      const origins = sourceCounts(row?.sourceCounts,
        savedCount + sumSourceCounts(spent));
      const qty = netCopies(origins, spent);
      if (row?.type === 'moment') {
        const item = normalizeMoment(row, qty, origins);
        if (!item) continue;
        item.tradeSpent = spent;
        const old = collection.get(item.id);
        if (old) {
          old.sourceCounts = unionSourceCounts(old.sourceCounts,item.sourceCounts);
          old.tradeSpent = unionSourceCounts(old.tradeSpent || {},spent);
          old.count = netCopies(old.sourceCounts,old.tradeSpent);
          old.favorite ||= item.favorite;
          old.lastAddedAt = Math.max(old.lastAddedAt || 0,item.lastAddedAt);
        } else collection.set(item.id,item);
        continue;
      }
      if (row?.type === 'background-test') {
        const item = normalizeBackgroundTest(row, qty, origins);
        if (!item) continue;
        item.tradeSpent = spent;
        const old = collection.get(item.id);
        if (old) {
          old.sourceCounts = unionSourceCounts(old.sourceCounts, item.sourceCounts);
          old.tradeSpent = unionSourceCounts(old.tradeSpent || {}, item.tradeSpent);
          old.count = netCopies(old.sourceCounts, old.tradeSpent);
          old.favorite ||= item.favorite;
          old.lastAddedAt = Math.max(old.lastAddedAt || 0, item.lastAddedAt || 0);
          updateBackgroundTest(old, item);
        } else collection.set(item.id, item);
        continue;
      }
      if (row?.type === 'underground-player') {
        const item = normalizeUnderground(row, qty, origins);
        if (!item) continue;
        item.tradeSpent = spent;
        const old = collection.get(item.id);
        if (old) {
          old.sourceCounts = unionSourceCounts(old.sourceCounts, item.sourceCounts);
          old.tradeSpent = unionSourceCounts(old.tradeSpent || {}, item.tradeSpent);
          old.count = netCopies(old.sourceCounts, old.tradeSpent);
          old.favorite ||= item.favorite;
          old.lastAddedAt = Math.max(old.lastAddedAt || 0, item.lastAddedAt || 0);
          updateUnderground(old, item);
        } else collection.set(item.id, item);
        continue;
      }
      if (isTopps69(row)) {
        const item=normalize69(row,qty,origins);if(!item)continue;item.tradeSpent=spent;
        const old=collection.get(item.id);if(old){old.sourceCounts=unionSourceCounts(old.sourceCounts,item.sourceCounts);old.tradeSpent=unionSourceCounts(old.tradeSpent||{},spent);old.count=netCopies(old.sourceCounts,old.tradeSpent);old.favorite||=item.favorite;old.lastAddedAt=Math.max(old.lastAddedAt||0,item.lastAddedAt||0);}else collection.set(item.id,item);
        continue;
      }
      if (row?.type === 'topps-player' || row?.type === 'topps-uniform') {
        const item = normalizedTopps(row, qty, origins);
        if (!item) continue;
        item.tradeSpent = spent;
        const old = collection.get(item.id);
        if (old) {
          old.sourceCounts = unionSourceCounts(old.sourceCounts, item.sourceCounts);
          old.tradeSpent = unionSourceCounts(old.tradeSpent || {}, item.tradeSpent);
          old.count = netCopies(old.sourceCounts, old.tradeSpent);
          old.favorite = old.favorite === true || item.favorite === true;
          old.lastAddedAt = Math.max(old.lastAddedAt || 0, item.lastAddedAt || 0);
        } else collection.set(item.id, item);
        continue;
      }
      if (row?.type === 'team-season' && row?.rarity === TEAM_INSERT.id) {
        const tid = integer(row.tid), year = integer(row.era ?? row.season);
        if (tid === null || tid < 0 || year === null || qty === null ||
            qty < 0 || qty > 1000000) continue;
        const variant = teamVariant(row);
        if (!TEAM_VARIANTS.includes(variant) ||
            !eligibleTeamVariant(row,variant)) continue;
        const id = teamId(tid,year,variant);
        const item = {
          id, type: 'team-season', rarity: TEAM_INSERT.id, series: CARD_SERIES,
          teamVariant:variant,
          count: qty, favorite: row.favorite === true, tid, era: year,
          tradeSpent:spent,
          lastAddedAt: acquisitionTime(row.lastAddedAt),
          name: str(row.name) || str(row.teamName) || 'Unknown team',
          teamName: str(row.teamName) || str(row.name) || 'Unknown team',
          team: str(row.team) || 'DBL',
          teamLogo: photoUrl(row.teamLogo, true),
          franchiseName: str(row.franchiseName) || str(row.teamName) || 'Unknown team',
          won: number(row.won), lost: number(row.lost),
          tied: number(row.tied), playoffRoundsWon: number(row.playoffRoundsWon),
          finish: str(row.finish), finishKind: str(row.finishKind)
        };
        const old = collection.get(id);
        item.sourceCounts = origins;
        if (old) {
          old.sourceCounts = unionSourceCounts(old.sourceCounts, item.sourceCounts);
          old.tradeSpent = unionSourceCounts(old.tradeSpent || {}, item.tradeSpent);
          old.count = netCopies(old.sourceCounts, old.tradeSpent);
          old.favorite = old.favorite === true || item.favorite === true;
          old.lastAddedAt = Math.max(old.lastAddedAt || 0, item.lastAddedAt || 0);
        } else collection.set(id, item);
        continue;
      }
      const pid = integer(row?.pid);
      const rarity = OLD_RARITY[row?.rarity] || row?.rarity;
      if (pid === null || pid < 0 || qty === null || qty < 0 || qty > 1000000 ||
          !tierMap[rarity]) continue;
      // Consolidate both prior visual variants and retired rarity names;
      // merging records adds their duplicate quantities, not replacing them.
      const eligible = {pid, rarity, series:CARD_SERIES};
      const autograph = isAutograph({...eligible, autograph:row.autograph});
      const id = autoId(pid + ':' + rarity, {...eligible, autograph});
      const item = {
        id, pid, rarity, autograph, series: CARD_SERIES, count: qty,
        tradeSpent:spent, favorite: row.favorite === true, lastAddedAt: acquisitionTime(row.lastAddedAt),
        name: str(row.name) || 'Unknown player',
        firstName: str(row.firstName), lastName: str(row.lastName),
        jersey: /^\d{1,3}$/.test(String(row.jersey || '')) ? String(row.jersey) : '',
        team: str(row.team) || 'DBL',
        teamName: str(row.teamName) || 'League archive',
        teamLogo: photoUrl(row.teamLogo, true),
        pos: str(row.pos) || '—',
        // v6 (and earlier) stored draft year and current-season OVR.
        // Until an export is loaded, don't mislabel those as peak-year data.
        era: row.peakVerified === true ? integer(row.era) : null,
        peakVerified: row.peakVerified === true,
        rookie: row.peakVerified === true && row.rookie === true,
        draftPick: integer(row.draftPick),
        draftYear: integer(row.draftYear), college: str(row.college),
        ovr: row.peakVerified === true ? number(row.ovr) :
          (number(row.peak) ?? number(row.ovr)),
        peak: number(row.peak),
        pot: number(row.pot), gp: number(row.gp), ppg: number(row.ppg),
        ws: number(row.ws), photo: photoUrl(row.photo, true)
      };
      item.sourceCounts = origins;
      const existing = collection.get(id);
      if (existing) {
        existing.sourceCounts = unionSourceCounts(existing.sourceCounts, item.sourceCounts);
        existing.tradeSpent = unionSourceCounts(existing.tradeSpent || {}, item.tradeSpent);
        existing.count = netCopies(existing.sourceCounts, existing.tradeSpent);
        existing.favorite = existing.favorite === true || item.favorite === true;
        existing.lastAddedAt = Math.max(existing.lastAddedAt || 0, item.lastAddedAt || 0);
        if (!existing.photo && item.photo) existing.photo = item.photo;
      } else collection.set(id, item);
    }
    for (const row of Array.isArray(value?.items) ? value.items : []) {
      inheritAutographPlacement(collection.get(row?.id),row);
    }
    for (const item of collection.values()) applyArchiveCard(item);
    packs = Math.max(0, integer(value?.packs) ?? 0);
    packSources = sourceCounts(value?.packSources, packs);
    packs = sumSourceCounts(packSources);
    pity = validatedPity(value?.pity);
    marketTaken = new Set(Array.isArray(value?.marketTaken)
      ? value.marketTaken.filter(token => typeof token === 'string' &&
          /^\d{4}-\d{2}-\d{2}:[0-9]:[A-Za-z0-9:_-]{1,110}$/.test(token))
          .slice(-4000) : []);
  }
  function snapshot() {
    return {version: STATE_VERSION, archive1968, archive1969, packs, packSources: {...packSources},
      pity: {...pity},
      marketTaken:[...marketTaken],
      items: [...collection.values()].map(i => ({
        ...i, sourceCounts: {...i.sourceCounts},
        tradeSpent:{...(i.tradeSpent || {})},
        photo: photoUrl(i.photo, true),
        teamLogo: photoUrl(i.teamLogo, true)
      }))};
  }
  function exportCollection() {
    if (!collectionLoaded) throw Error('Your collection is still loading.');
    if (!window.DBLDisplayBinder?.exportSnapshot) throw Error('Binder backup tools unavailable.');
    return {
      format: BACKUP_FORMAT, backupVersion: BACKUP_VERSION,
      exportedAt: new Date().toISOString(), ...snapshot(),
      playerValueMultipliers: market.listPlayerMultipliers(),
      displayBinder: window.DBLDisplayBinder.exportSnapshot()
    };
  }

  function validateImportBackup(backup) {
    if (!backup || typeof backup !== 'object' || Array.isArray(backup) ||
        backup.format !== BACKUP_FORMAT || backup.backupVersion !== BACKUP_VERSION ||
        backup.version !== STATE_VERSION) {
      throw Error('This is not a supported DBL Cards collection backup.');
    }
    if (!Array.isArray(backup.items) || backup.items.length > 50000)
      throw Error('The collection backup has an invalid card list.');
    if (!Number.isSafeInteger(backup.packs) || backup.packs < 0 ||
        backup.packs > 100000000)
      throw Error('The collection backup has an invalid pack total.');
    const incomingPacks = sourceCounts(backup.packSources, backup.packs, true);
    // Optional in all earlier backups; omission never clears local rules.
    const incomingMultipliers = Object.prototype.hasOwnProperty.call(
      backup, 'playerValueMultipliers')
      ? market.validatePlayerMultipliers(backup.playerValueMultipliers) : null;
    const hasBinder = Object.prototype.hasOwnProperty.call(backup,'displayBinder');
    if (hasBinder && !window.DBLDisplayBinder?.validateLayout)
      throw Error('Binder backup tools unavailable.');
    const incomingBinder = hasBinder ? window.DBLDisplayBinder.validateLayout(backup.displayBinder) : null;
    // Backups from before the pity system are valid and do not reset the
    // destination's local streak progress.
    const incomingPity = Object.prototype.hasOwnProperty.call(backup, 'pity')
      ? validatedPity(backup.pity, true) : null;
    const cards = new Map();
    for (const row of backup.items) {
      if (!row || typeof row !== 'object' || Array.isArray(row))
        throw Error('The backup contains an invalid card.');
      const qty = row.count;
      if (!Number.isSafeInteger(qty) || qty < 0 || qty > 1000000)
        throw Error('The backup contains an invalid card quantity.');
      const spent = spentCounts(row.tradeSpent, true);
      const origins = sourceCounts(row.sourceCounts,
        qty + sumSourceCounts(spent), true);
      if (netCopies(origins, spent) !== qty ||
          (qty === 0 && sumSourceCounts(spent) === 0))
        throw Error('The backup contains inconsistent traded-card counts.');
      let item;
      if (row.type === 'moment') {
        item = normalizeMoment(row,qty,origins);
        if (!item) throw Error('Invalid Moments insert.');
      } else if (row.type === 'background-test') {
        if (row.autograph === true && !canAutograph(row))
          throw Error('The backup contains an ineligible Background Test autograph.');
        item = normalizeBackgroundTest(row, qty, origins);
        if (!item) throw Error('The backup contains an invalid Background Test card.');
      } else if (row.type === 'underground-player') {
        if (row.autograph === true && !canAutograph(row))
          throw Error('The backup contains an ineligible Underground autograph.');
        item = normalizeUnderground(row, qty, origins);
        if (!item) throw Error('The backup contains an invalid 1968 Underground edition.');
      } else if (isTopps69(row)) {
        item=normalize69(row,qty,origins);if(!item)throw Error('Invalid Topps 1969 card.');
      } else if (row.type === 'topps-player' || row.type === 'topps-uniform') {
        if (row.autograph === true && !canAutograph(row))
          throw Error('The backup contains an ineligible Topps autograph.');
        item = normalizedTopps(row, qty, origins);
        if (!item) throw Error('The backup contains an invalid 1968 Topps card.');
      } else if (row.type === 'team-season') {
        const tid = integer(row.tid), era = integer(row.era);
        if (row.rarity !== TEAM_INSERT.id || tid === null || tid < 0 ||
            era === null || era < 0)
          throw Error('The backup contains an invalid Team Season insert.');
        const variant = teamVariant(row);
        if (!TEAM_VARIANTS.includes(variant) || !eligibleTeamVariant(row,variant))
          throw Error('The backup contains an invalid Team Season finish variant.');
        const id = teamId(tid,era,variant);
        item = {
          id, type: 'team-season', rarity: TEAM_INSERT.id, series: CARD_SERIES,
          teamVariant:variant,
          count: qty, sourceCounts: origins, favorite: row.favorite === true, tid, era,
          name: str(row.name) || str(row.teamName) || 'Unknown team',
          teamName: str(row.teamName) || str(row.name) || 'Unknown team',
          team: str(row.team) || 'DBL', teamLogo: photoUrl(row.teamLogo, true),
          franchiseName: str(row.franchiseName) || str(row.teamName) || 'Unknown team',
          won: number(row.won), lost: number(row.lost),
          tied: number(row.tied), playoffRoundsWon: number(row.playoffRoundsWon),
          finish: str(row.finish), finishKind: str(row.finishKind)
        };
      } else {
        const pid = integer(row.pid);
        const rarity = OLD_RARITY[row.rarity] || row.rarity;
        if (row.type || pid === null || pid < 0 ||
            !tierMap[rarity] || rarity === TEAM_INSERT.id || rarity === MOMENT.id)
          throw Error('The backup contains an invalid player edition.');
        if (row.autograph === true && !canAutograph({pid,rarity,series:CARD_SERIES}))
          throw Error('The backup contains an ineligible autographed player edition.');
        const autograph = isAutograph({pid, rarity, series:CARD_SERIES, autograph:row.autograph});
        const id = autoId(pid + ':' + rarity, {pid,rarity,series:CARD_SERIES,autograph});
        item = {
          id, pid, rarity, autograph, series: CARD_SERIES, count: qty, sourceCounts: origins,
          favorite: row.favorite === true,
          name: str(row.name) || 'Unknown player',
          firstName: str(row.firstName), lastName: str(row.lastName),
          jersey: /^\d{1,3}$/.test(String(row.jersey || ''))
            ? String(row.jersey) : '',
          team: str(row.team) || 'DBL',
          teamName: str(row.teamName) || 'League archive',
          teamLogo: photoUrl(row.teamLogo, true),
          pos: str(row.pos) || '—',
          era: row.peakVerified === true ? integer(row.era) : null,
          peakVerified: row.peakVerified === true,
          rookie: row.peakVerified === true && row.rookie === true,
          draftPick: integer(row.draftPick),
          draftYear: integer(row.draftYear), college: str(row.college),
          ovr: row.peakVerified === true ? number(row.ovr) :
            (number(row.peak) ?? number(row.ovr)),
          peak: number(row.peak), pot: number(row.pot),
          gp: number(row.gp), ppg: number(row.ppg), ws: number(row.ws),
          photo: photoUrl(row.photo, true)
        };
      }
      // All editions inherit optional acquisition metadata from this backup,
      // without requiring changes to the long-lived v8 backup format.
      item.lastAddedAt = acquisitionTime(row.lastAddedAt);
      inheritAutographPlacement(item,row);
      item.tradeSpent = spent;
      // Never trust user-edited IDs; build them from actual canonical fields.
      if (cards.has(item.id)) throw Error('The backup contains duplicate card rows.');
      cards.set(item.id, item);
    }
    const incomingMarketTaken = new Set();
    if (backup.marketTaken !== undefined) {
      if (!Array.isArray(backup.marketTaken) || backup.marketTaken.length > 4000)
        throw Error('Invalid traded market offer history.');
      for (const token of backup.marketTaken) {
        if (typeof token !== 'string' ||
            !/^\d{4}-\d{2}-\d{2}:[0-9]:[A-Za-z0-9:_-]{1,110}$/.test(token))
          throw Error('Invalid market offer history entry.');
        incomingMarketTaken.add(token);
      }
    }
    const importedArchive = validateArchive(backup.archive1968);
    return {cards, archive1969:validate69(backup.archive1969), archive1968:importedArchive, packSources: incomingPacks, pity: incomingPity,
      playerValueMultipliers:incomingMultipliers, displayBinder:incomingBinder, marketTaken:incomingMarketTaken};
  }

  function planCollectionMerge(backup) {
    if (deletingCards) throw Error('Wait for the selected-card deletion to finish.');
    if (!collectionLoaded) throw Error('Your collection is still restoring.');
    const incoming = validateImportBackup(backup);
    const nextArchive = preferredArchive(archive1968,incoming.archive1968);
    let nextArchive69=preferredArchive(archive1969,incoming.archive1969);
    if(nextArchive69){
      const known=new Set(nextArchive69.cards.map(c=>c.id));
      const extra=[...(archive1969?.cards||[]),...(incoming.archive1969?.cards||[])].filter(c=>c.type==='topps-1969-uniform'&&!known.has(c.id)&&known.add(c.id));
      if(extra.length)nextArchive69={...nextArchive69,cards:[...nextArchive69.cards,...extra]};
      const tertiaryByTeam=new Map([...(incoming.archive1969?.cards||[]),...(archive1969?.cards||[])]
        .filter(c=>c.tertiaryColor).map(c=>[c.tid,c.tertiaryColor]));
      if(nextArchive69.cards.some(c=>!c.tertiaryColor&&tertiaryByTeam.has(c.tid)))
        nextArchive69={...nextArchive69,cards:nextArchive69.cards.map(c=>
          !c.tertiaryColor&&tertiaryByTeam.has(c.tid)?{...c,tertiaryColor:tertiaryByTeam.get(c.tid)}:c)};
    }
    const multiplierPreview = incoming.playerValueMultipliers === null
      ? {added:0,updated:0,changed:false}
      : market.previewPlayerMultiplierMerge(incoming.playerValueMultipliers);
    const binderPreview = incoming.displayBinder === null ? {added:0,changed:false} :
      window.DBLDisplayBinder.previewMerge(incoming.displayBinder);
    const next = new Map([...collection].map(([id, item]) =>
      [id, {...item, sourceCounts: {...item.sourceCounts},
        tradeSpent:{...(item.tradeSpent || {})}}]));
    let addedCards = 0, addedEditions = 0, refreshed = false;
    const importedNow = Date.now();
    for (const [id, imported] of incoming.cards) {
      const current = next.get(id);
      if (!current) {
        // A legacy backup has no original date. For a newly imported edition,
        // use its first appearance in this collection as the addition time.
        next.set(id, {...imported, sourceCounts: {...imported.sourceCounts},
          tradeSpent:{...(imported.tradeSpent || {})},
          lastAddedAt: imported.lastAddedAt || (imported.count ? importedNow : 0)});
        addedCards += imported.count;
        if (imported.count > 0) addedEditions++;
        else refreshed = true; // A new zero-copy tombstone still needs saving.
        continue;
      }
      // Importing a favorite must never erase a locally saved favorite.
      // Old backups (without favorites) remain fully compatible.
      if (imported.favorite === true && current.favorite !== true) {
        current.favorite = true;
        refreshed = true;
      }
      if (inheritAutographPlacement(current,imported)) refreshed = true;
      const joined = unionSourceCounts(current.sourceCounts, imported.sourceCounts);
      const joinedSpent = unionSourceCounts(current.tradeSpent || {},
        imported.tradeSpent || {});
      if (Object.keys(joinedSpent).some(source =>
          (current.tradeSpent || {})[source] !== joinedSpent[source]) ||
          Object.keys(joined).some(source =>
            (current.sourceCounts || {})[source] !== joined[source])) refreshed = true;
      const mergedCount = netCopies(joined, joinedSpent);
      if (mergedCount > 1000000) throw Error('Merged copies exceed the collection limit.');
      const gainedCopies = mergedCount > current.count;
      addedCards += mergedCount - current.count;
      current.sourceCounts = joined;
      current.tradeSpent = joinedSpent;
      current.count = mergedCount;
      // Preserve known times from both devices. For newly gained copies from
      // an old backup, their addition to this collection is known only now.
      const newest = Math.max(current.lastAddedAt || 0,
        imported.lastAddedAt || 0,
        gainedCopies && !imported.lastAddedAt ? importedNow : 0);
      if (newest !== (current.lastAddedAt || 0)) {
        current.lastAddedAt = newest;
        refreshed = true;
      }
      if (imported.type === 'background-test') {
        if (updateBackgroundTest(current, imported)) refreshed = true;
      } else if (imported.type === 'underground-player') {
        if (updateUnderground(current, imported)) refreshed = true;
      } else if (isTopps69(imported)) {
        if(update69(current,nextArchive69?.cards.find(c=>c.id===id)||imported))refreshed=true;
      } else if (imported.type === 'topps-player' || imported.type === 'topps-uniform') {
        // Rankless older backups must not erase a valid top-10 rookie rank
        // already saved on this device. A live league scan may still
        // explicitly reset the rank to null when class standings change.
        const importMetadata = {...imported};
        if (importMetadata.rookieRank == null) delete importMetadata.rookieRank;
        if (updateTopps(current, importMetadata)) refreshed = true;
      } else if (imported.type === 'team-season') {
        if (updateTeamSeason(current, imported)) refreshed = true;
      } else if ((imported.peakVerified && !current.peakVerified) ||
          (imported.peakVerified && (imported.peak ?? -1) > (current.peak ?? -1))) {
        if (updateCardFromPlayer(current, imported)) refreshed = true;
      }
      // Old backups remain compatible; a newer backup may fill biography
      // gaps without clobbering known details on this device.
      if (imported.type !== 'team-season' &&
          imported.type !== 'topps-player' &&
          imported.type !== 'topps-uniform' &&
          imported.type !== 'background-test') {
        for (const key of ['college', 'draftYear']) {
          if ((current[key] === null || current[key] === undefined ||
               current[key] === '') &&
              imported[key] !== null && imported[key] !== undefined &&
              imported[key] !== '') {
            current[key] = imported[key];
            refreshed = true;
          }
        }
      }
      for (const key of ['photo', 'teamLogo']) {
        if (!current[key] && imported[key]) {
          current[key] = imported[key];
          refreshed = true;
        }
      }
    }
    for (const item of next.values()) if (applyArchiveCard(item,nextArchive)) refreshed = true;
    if (nextArchive !== archive1968 || nextArchive69 !== archive1969) refreshed = true;
    if(nextArchive69?.locked)for(const item of next.values())if(isTopps69(item)&&update69(item,nextArchive69.cards.find(c=>c.id===item.id)))refreshed=true;
    const nextMarketTaken = new Set([...marketTaken, ...incoming.marketTaken]);
    while (nextMarketTaken.size > 4000)
      nextMarketTaken.delete(nextMarketTaken.values().next().value);
    const offersChanged = nextMarketTaken.size !== marketTaken.size ||
      [...nextMarketTaken].some(token => !marketTaken.has(token));
    const nextPackSources = unionSourceCounts(packSources, incoming.packSources);
    const nextPacks = sumSourceCounts(nextPackSources);
    // Use maximum streak, never addition: repeated imports are idempotent
    // and an older backup cannot erase local pity progress.
    const nextPity = {...pity};
    if (incoming.pity)
      for (const name of PITY_NAMES)
        nextPity[name] = Math.max(pity[name], incoming.pity[name]);
    const pityChanged = PITY_NAMES.some(name => nextPity[name] !== pity[name]);
    if (nextPacks > 100000000) throw Error('Merged pack totals exceed the collection limit.');
    const addedPacks = nextPacks - packs;
    const cardChanged = addedCards !== 0 || addedPacks !== 0 ||
      refreshed || pityChanged || offersChanged;
    const info = {
      addedCards, addedEditions, addedPacks,
      addedMultipliers:multiplierPreview.added,
      updatedMultipliers:multiplierPreview.updated,
      totalCards: [...next.values()].reduce((n, card) => n + card.count, 0),
      totalEditions: [...next.values()].filter(c => c.count > 0).length,
      totalPacks: nextPacks,
      addedBinderCards:binderPreview.added, binderChanged:binderPreview.changed,
      unchanged: !cardChanged && !multiplierPreview.changed && !binderPreview.changed
    };
    return {info, next, nextArchive, nextArchive69, nextPacks, nextPackSources, nextPity, cardChanged,
      nextMarketTaken, playerValueMultipliers:incoming.playerValueMultipliers, displayBinder:incoming.displayBinder};
  }

  function previewCollectionMerge(backup) {
    if (mergingCollection) throw Error('A collection merge is already running.');
    return planCollectionMerge(backup).info;
  }

  async function mergeCollection(backup) {
    if (mergingCollection || deletingCards || trading)
      throw Error('A collection update is already running.');
    const plan = planCollectionMerge(backup);
    if (plan.info.unchanged) return {...plan.info, saved: true};
    mergingCollection = true;
    notify();
    // Keep the durable-first collection write. A multiplier-only import
    // should NOT rewrite thousands of cards just to change Settings values.
    try {
      if (plan.cardChanged) {
        const state = {
          version: STATE_VERSION, archive1968:plan.nextArchive, archive1969:plan.nextArchive69, packs: plan.nextPacks,
          packSources: {...plan.nextPackSources}, pity: {...plan.nextPity},
          marketTaken:[...plan.nextMarketTaken],
          items: [...plan.next.values()].map(item => ({
            ...item, sourceCounts: {...item.sourceCounts},
            tradeSpent:{...(item.tradeSpent || {})},
            photo: photoUrl(item.photo, true),
            teamLogo: photoUrl(item.teamLogo, true)
          }))
        };
        const committed = saveQueue.catch(() => {}).then(() => writeState(state));
        saveQueue = committed;
        const saved = await committed;
        if (!saved) {
          savedOK = false;
          return {...plan.info, saved:false};
        }
        collection = plan.next;
        archive1968 = plan.nextArchive;
        archive1969=plan.nextArchive69;
        marketTaken = plan.nextMarketTaken;
        packSources = plan.nextPackSources;
        packs = plan.nextPacks;
        pity = plan.nextPity;
        savedOK = true;
      }
      if (plan.playerValueMultipliers !== null) {
        const merged = market.mergePlayerMultipliers(plan.playerValueMultipliers);
        if (!merged.ok) {
          // If cards were committed, report the partial result accurately.
          return {...plan.info,saved:plan.cardChanged,multiplierSaved:false,
            multiplierError:merged.error};
        }
      }
      if (plan.displayBinder !== null) {
        const merged = window.DBLDisplayBinder.mergeBackup(plan.displayBinder);
        if (!merged.ok) return {...plan.info,saved:plan.cardChanged,multiplierSaved:true,binderSaved:false,
          binderError:merged.error};
        return {...plan.info,saved:true,multiplierSaved:true,binderSaved:true,addedBinderCards:merged.added};
      }
      return {...plan.info,saved:true,multiplierSaved:true};
    } finally {
      mergingCollection = false;
      notify();
    }
  }

  // Update the card's printed season metadata without changing its
  // rarity, ownership quantity, portrait or collectible identity.
  function updateCardFromPlayer(target, player) {
    const fields = ['name', 'firstName', 'lastName', 'jersey', 'team', 'teamName',
      'teamLogo', 'pos', 'era', 'rookie', 'draftPick', 'ovr', 'pot', 'peak', 'peakVerified',
      'gp', 'ppg', 'ws'];
    let modified = false;
    for (const key of fields) {
      if (target[key] !== player[key]) {
        target[key] = player[key];
        modified = true;
      }
    }
    // These two biography fields are additive. An incomplete or older league
    // file must never erase a known college or draft year.
    for (const key of ['college', 'draftYear']) {
      if (player[key] !== undefined && player[key] !== null &&
          player[key] !== '' && target[key] !== player[key]) {
        target[key] = player[key];
        modified = true;
      }
    }
    if (!target.photo && (player.publicImage || player.photo)) {
      target.photo = player.publicImage || player.photo;
      modified = true;
    }
    return modified;
  }
  function updateTeamSeason(target, season) {
    let modified = false;
    for (const key of ['name', 'team', 'teamName', 'teamLogo',
      'franchiseName', 'won', 'lost', 'tied', 'playoffRoundsWon',
      'finish', 'finishKind']) {
      // Preserve saved metadata if a newly uploaded league export does
      // not have the corresponding historical value.
      if (season[key] !== null && season[key] !== '' &&
          target[key] !== season[key]) {
        target[key] = season[key];
        modified = true;
      }
    }
    return modified;
  }
  function refreshCollectedCards() {
    if (!collectionLoaded || mergingCollection || deletingCards || trading || !poolFile || !collection.size) return;
    let modified = false;
    for (const item of collection.values()) {
      if(isTopps69(item)){if(update69(item,topps69ById.get(item.id)))modified=true;continue;}
      if (archive1968?.locked && vintage1968(item)) {
        if (applyArchiveCard(item)) modified = true;
        continue;
      }
      if (item.type === 'background-test') {
        const live = backgroundTestByPid.get(item.pid);
        if (live && updateBackgroundTest(item, live)) modified = true;
        continue;
      }
      if (item.type === 'underground-player') {
        const live = undergroundById.get(baseCardId(item));
        if (live && updateUnderground(item, live)) modified = true;
        continue;
      }
      if (item.type === 'topps-player' || item.type === 'topps-uniform') {
        const live = toppsById.get(baseCardId(item));
        if (live && updateTopps(item, live)) modified = true;
        continue;
      }
      if (item.type === 'team-season') {
        const live = teamSeasonById.get(item.id);
        if (live && updateTeamSeason(item, live)) modified = true;
        continue;
      }
      const p = poolByPid.get(item.pid);
      if (!p || !p.peakVerified) continue;
      // Don't overwrite a later, higher peak with an older uploaded export.
      if (item.peakVerified && (number(p.peak) ?? -1) < (number(item.peak) ?? -1))
        continue;
      if (updateCardFromPlayer(item, p)) modified = true;
    }
    if (modified) void save();
  }
  function save(changeType = null) {
    const state = snapshot();
    saveQueue = saveQueue.catch(() => {}).then(async () => {
      savedOK = await writeState(state);
      // A favorite save affects the save indicator, not card art/layout.
      // A normal collection save still updates the rest of the app.
      notify(changeType === 'favorite' ? {type: 'favorite-save'} : null);
    });
    return saveQueue;
  }
  function getAutographPlacement(id) {
    const item = collection.get(id);
    if (!item || item.count <= 0 || item.autograph !== true) return undefined;
    return item.autographPlacement ? {...item.autographPlacement} : null;
  }
  async function setAutographPlacement(id, value) {
    if (!collectionLoaded || mergingCollection || deletingCards || trading) return false;
    const item = collection.get(id);
    if (!item || item.count <= 0 || item.autograph !== true) return false;
    const updatedAt = Math.max(Date.now(), (item.autographPlacement?.updatedAt || 0)+1);
    const placement = autographPlacement(value === null ? {reset:true,updatedAt} : {...value,updatedAt});
    if (!placement) return false;
    mergingCollection = true;
    try {
      const state = snapshot();
      const target = state.items.find(row=>row.id===id);
      if (!target) return false;
      target.autographPlacement = placement;
      const committed = saveQueue.catch(()=>{}).then(()=>writeState(state));
      saveQueue = committed;
      savedOK = await committed;
      if (savedOK) item.autographPlacement = placement;
      return savedOK;
    } finally {
      mergingCollection = false;
      notify({type:'autograph-placement',id});
    }
  }
  function isFavorite(id) {
    return collection.get(id)?.favorite === true;
  }
  function setFavorite(id, favorite) {
    if (!collectionLoaded || mergingCollection || deletingCards || trading) return false;
    const item = collection.get(id);
    if (!item) return false;
    const desired = favorite === true;
    if (item.favorite === desired) return true;
    item.favorite = desired;
    notify({type: 'favorite', id, favorite: desired});
    // Use the same serialized, persistent save path as collected packs,
    // without rebuilding all visible cards after the save finishes.
    void save('favorite');
    return true;
  }
  const ready = readState().then(state => {
    parseState(state);
    collectionLoaded = true;
    refreshCollectedCards();
    notify();
    // Persist the normalized editions, including a collection restored from
    // a previous release, even if no new pack is opened.
    if (state?.items?.length && (state.version !== STATE_VERSION ||
        state.items.some(row => row?.type === 'team-season' &&
          !TEAM_VARIANTS.includes(row.teamVariant)))) void save();
  }).catch(error => {
    console.warn('Card collection restore failed.', error);
    collectionLoaded = true;
    savedOK = false;
    notify();
  });
  async function clearCollection() {
    if (!collectionLoaded || mergingCollection || deletingCards || trading) return false;
    // Serialize the reset behind any in-flight pack saves so an older write
    // can never resurrect cards after the user clears them.
    const empty = {version: STATE_VERSION, archive1968, archive1969, packs: 0, packSources: {},
      pity: emptyPity(), marketTaken:[], items: []};
    saveQueue = saveQueue.catch(() => {}).then(() => writeState(empty));
    const cleared = await saveQueue;
    if (!cleared) {
      savedOK = false;
      notify();
      return false;
    }
    collection.clear();
    marketTaken.clear();
    packs = 0;
    packSources = {};
    pity = emptyPity();
    savedOK = true;
    notify();
    return true;
  }
  // Delete complete selected editions (all their copies) without touching
  // pack history or any other card. Commit to storage first, then memory:
  // a failed write must never make the user's cards disappear.
  async function deleteSelectedCards(ids) {
    if (!collectionLoaded || mergingCollection || deletingCards || trading ||
        !Array.isArray(ids) || ids.length > 50000) return {saved:false, deletedEditions:0, deletedCards:0};
    const unique = new Set(ids.filter(id => typeof id === 'string' && collection.has(id)));
    if (!unique.size) return {saved:true, deletedEditions:0, deletedCards:0};
    const removed = [...unique].map(id => collection.get(id));
    const deletedCards = removed.reduce((n, card) => n + card.count, 0);
    const next = new Map([...collection].filter(([id]) => !unique.has(id)));
    const state = {
      version:STATE_VERSION, archive1968, archive1969, packs, packSources:{...packSources},
      pity:{...pity}, marketTaken:[...marketTaken],
      items:[...next.values()].map(item => ({
        ...item, sourceCounts:{...item.sourceCounts},
        tradeSpent:{...(item.tradeSpent || {})},
        photo:photoUrl(item.photo, true),
        teamLogo:photoUrl(item.teamLogo, true)
      }))
    };
    deletingCards = true;
    notify({type:'collection-delete-start'});
    // Always write after previous queued saves to prevent older writes from
    // resurrecting deleted cards. No collection mutation until write success.
    const committed = saveQueue.catch(() => {}).then(() => writeState(state));
    saveQueue = committed;
    try {
      const saved = await committed;
      if (!saved) {
        savedOK = false;
        return {saved:false, deletedEditions:0, deletedCards:0};
      }
      collection = next;
      savedOK = true;
      return {saved:true, deletedEditions:unique.size, deletedCards};
    } finally {
      deletingCards = false;
      notify({type:'collection-delete-end'});
    }
  }
  function sampleTier(streaks) {
    const blackEligible = pool.some(p =>
      p.peak >= MIN_OVR_BY_RARITY['black-label']);
    // Add only a tiny bonus to Black Label. Subtract exactly that from
    // Base, leaving the Chrome/Refractor weights and their odds unchanged.
    const extra = blackEligible
      ? (pityChance('blackLabel', streaks.blackLabel) -
        PITY_RULES.blackLabel.base) * 100 : 0;
    const total = STANDARD_RARITIES.reduce((n, tier) => n + tier.chance, 0);
    let ticket = Math.random() * total;
    let chosen = STANDARD_RARITIES[STANDARD_RARITIES.length - 1];
    for (const tier of STANDARD_RARITIES) {
      const chance = tier.id === 'common' ? tier.chance - extra :
        tier.id === 'black-label' ? tier.chance + extra : tier.chance;
      ticket -= chance;
      if (ticket < 0) {chosen = tier; break;}
    }
    if (blackEligible)
      streaks.blackLabel = chosen.id === 'black-label' ?
        0 : missPity(streaks.blackLabel);
    return chosen;
  }
  // Roll Mythical independently at 0.1% per eligible mixed-pack slot.
  // Each design still gets one third of Mythical pulls; no hard pity.
  function sampleMythical(streaks) {
    if (!pool.some(p => p.peak >= MIN_OVR_BY_RARITY['mythic-aether'])) return null;
    const hit = Math.random() < pityChance('mythical', streaks.mythical);
    streaks.mythical = hit ? 0 : missPity(streaks.mythical);
    if (!hit) return null;
    return MYTHICAL_RARITIES[Math.floor(Math.random() * MYTHICAL_RARITIES.length)];
  }
  function pickMythical(tier, taken) {
    const qualified = pool.filter(p => p.peak >= MIN_OVR_BY_RARITY[tier.id]);
    if (!qualified.length) return null;
    const unused = qualified.filter(p => !taken.has(p.pid));
    const available = unused.length ? unused : qualified;
    const range = Math.max(1, Math.ceil(available.length * tier.pool));
    // Maintain the established bias for elite players but let all qualify.
    const drawFrom = Math.random() < .95 ? range : available.length;
    return available[Math.floor(Math.random() * drawFrom)];
  }
  // Pick a player whose PEAK OVR qualifies for the drawn edition.
  // If none are available, move DOWN through the tiers, never upward.
  // Reuse a player only as a last resort for tiny league files.
  function pickForRarity(requestedTier, taken, allowDuplicates = false) {
    for (let level = tierIndex[requestedTier.id]; level >= 0; level--) {
      const tier = RARITIES[level];
      const threshold = MIN_OVR_BY_RARITY[tier.id];
      const available = pool.filter(p => p.peak >= threshold &&
        (allowDuplicates || !taken.has(p.pid)));
      if (!available.length) continue;
      // Retain the previous stronger-player bias within each eligible tier.
      const range = Math.max(1, Math.ceil(available.length * tier.pool));
      // Preserve the strong-player bias while letting every eligible edition
      // have a real chance to appear, as shown in the Checklist.
      const drawFrom = Math.random() < .95 ? range : available.length;
      const player = available[Math.floor(Math.random() * drawFrom)];
      return {tier, player};
    }
    return null;
  }
  function chooseTeamInsert(takenTeamIds) {
    if (!teamSeasonPool.length) return null;
    const unused = teamSeasonPool.filter(card => !takenTeamIds.has(card.id));
    const draw = unused.length ? unused : teamSeasonPool;
    const total = draw.reduce((sum,card) =>
      sum + (TEAM_VARIANT_WEIGHTS[card.teamVariant] || 0),0);
    if (!(total>0)) return null;
    let roll = Math.random()*total;
    for (const card of draw) {
      roll -= TEAM_VARIANT_WEIGHTS[card.teamVariant] || 0;
      if (roll < 0) return card;
    }
    return draw[draw.length-1];
  }
  function chooseToppsInsert(takenIds) {
    const wantUniform = Math.random() < TOPPS_UNIFORM_SHARE;
    const preferred = wantUniform ? toppsUniformPool : toppsPlayerPool;
    const fallback = wantUniform ? toppsPlayerPool : toppsUniformPool;
    const source = preferred.length ? preferred : fallback;
    if (!source.length) return null;
    const unused = source.filter(c => !takenIds.has(c.id));
    const draw = unused.length ? unused : source;
    return draw[Math.floor(Math.random() * draw.length)];
  }
  function chooseTopps69Insert(takenIds) {
    if(activeSeason<1969||!topps69Pool.length)return null;
    const players=topps69Pool.filter(c=>c.type==='topps-1969-player');
    const uniforms=topps69Pool.filter(c=>c.type==='topps-1969-uniform');
    const wantUniform=Math.random()<TOPPS69_UNIFORM_SHARE;
    const preferred=wantUniform?uniforms:players,fallback=wantUniform?players:uniforms;
    const source=preferred.length?preferred:fallback;
    const unused=source.filter(c=>!takenIds.has(c.id));
    const draw=unused.length?unused:source;
    return draw.length?draw[Math.floor(Math.random()*draw.length)]:null;
  }
  function chooseUndergroundMixedInsert(headliner, takenPids, takenIds) {
    const cards = headliner ? undergroundHeadlinerPool : undergroundBasePool;
    if (!cards.length) return null;
    // Prefer a distinct player, falling back to a distinct edition only
    // when the historical 1968 roster is smaller than the pack.
    const uniquePlayers = cards.filter(card => !takenPids.has(card.pid));
    const uniqueEditions = cards.filter(card => !takenIds.has(card.id));
    const choices = uniquePlayers.length ? uniquePlayers :
      uniqueEditions.length ? uniqueEditions : cards;
    return choices[Math.floor(Math.random() * choices.length)];
  }
  function getPack(packType = 'mixed') {
    if (!collectionLoaded || mergingCollection || deletingCards || trading ||
        (packType === 'mixed' && !pool.length)) return [];
    if (packType !== 'mixed' && packType !== 'topps-1968' &&
        packType !== 'background-test' && packType !== 'underground-1968' && packType !== 'topps-1969') return [];
    const taken = new Set(), takenTeamIds = new Set(), takenToppsIds = new Set();
    const takenUndergroundPids = new Set(), takenUndergroundIds = new Set(), takenMoments = new Set();
    const picks = [];
    const startingPity = {...pity};
    const nextPity = {...pity};
    const finish = () => {
      pendingPity.set(picks, {startingPity, nextPity});
      return picks;
    };
    if(packType==='topps-1969') {
      if(activeSeason<1969||!topps69Pool.length)return [];
      for(let i=0;i<5;i++){
        const card=chooseTopps69Insert(takenToppsIds);
        if(!card)return [];
        takenToppsIds.add(card.id);
        picks.push({...card,count:1});
      }
      return finish();
    }
    if (packType === 'background-test') {
      if (!backgroundTestPool.length) return [];
      // Only one identical plain edition per qualifying current player.
      // Avoid duplicates inside a pack when 5+ eligible players exist.
      const available = [...backgroundTestPool];
      for (let i = 0; i < 5; i++) {
        const source = available.length ? available : backgroundTestPool;
        const index = Math.floor(Math.random() * source.length);
        const selected = source[index];
        if (available.length) available.splice(index, 1);
        // Keep the original embedded photo available through the live pool,
        // never copy a base64 image into persistent card storage/backups.
        const {image, imageFallback, ...cardData} = selected;
        picks.push(autographPull({...cardData, count: 1}, nextPity));
      }
      return finish();
    }
    if (packType === 'underground-1968') {
      if (!undergroundBasePool.length) return [];
      const chosenPids = new Set(), chosenIds = new Set();
      for (let i = 0; i < 5; i++) {
        // 5% Headliners, 5% curated nicknames, 90% Base when nickname
        // cards are available; otherwise 5% Headliners and 95% Base.
        const roll = Math.random();
        const headliner = roll < UNDERGROUND_HEADLINER_CHANCE;
        const nickname = !headliner && undergroundNicknamePool.length > 0 &&
          roll < UNDERGROUND_HEADLINER_CHANCE + UNDERGROUND_NICKNAME_CHANCE;
        const sourcePool = headliner ? undergroundHeadlinerPool :
          nickname ? undergroundNicknamePool : undergroundBasePool;
        const different = sourcePool.filter(c => !chosenPids.has(c.pid));
        const unseen = sourcePool.filter(c => !chosenIds.has(c.id));
        const source = different.length ? different : unseen.length ? unseen : sourcePool;
        const card = source[Math.floor(Math.random() * source.length)];
        chosenPids.add(card.pid); chosenIds.add(card.id);
        picks.push(autographPull({...card, count:1}, nextPity));
      }
      return finish();
    }
    if (packType === 'topps-1968') {
      if (!toppsById.size) return [];
      for (let i = 0; i < 5; i++) {
        // Draw exclusively from the existing 1968 Topps player/uniform
        // catalog. Prefer unique editions within a pack when possible.
        const insert = chooseToppsInsert(takenToppsIds);
        if (!insert) return [];
        takenToppsIds.add(insert.id);
        picks.push(autographPull({...insert, count: 1}, nextPity));
      }
      return finish();
    }
    for (let i = 0; i < 5; i++) {
      const mythicalTier = sampleMythical(nextPity);
      // Mutually exclusive non-Mythical slot bands: Team Season 3%,
      // 1968 Topps 15%, 1969 Topps 15% after unlock, Underground Base 4%, Headliners 1% when available.
      // Existing Team Season and Topps chances are unchanged, and no
      // fifth-slot guarantee or Mythical/pity behavior is altered.
      if (!mythicalTier) {
        const teamChance = teamSeasonPool.length ? TEAM_INSERT_RATE : 0;
        const toppsChance = toppsById.size ? TOPPS_INSERT_RATE : 0;
        const topps69Chance = activeSeason>=1969 && topps69Pool.length ? TOPPS69_INSERT_RATE : 0;
        const undergroundBaseChance = undergroundBasePool.length ?
          UNDERGROUND_MIXED_BASE_RATE : 0;
        const undergroundHeadlinerChance = undergroundHeadlinerPool.length ?
          UNDERGROUND_MIXED_HEADLINER_RATE : 0;
        const roll = Math.random();
        if (roll < teamChance) {
          const insert = chooseTeamInsert(takenTeamIds);
          if (insert) {
            takenTeamIds.add(insert.id);
            picks.push({...insert, count: 1});
            continue;
          }
        }
        if (roll >= teamChance && roll < teamChance + toppsChance) {
          const insert = chooseToppsInsert(takenToppsIds);
          if (insert) {
            takenToppsIds.add(insert.id);
            // Mixed-pack Topps PLAYERS get the same autograph roll as
            // Topps-only packs; uniforms remain explicitly ineligible.
            picks.push(autographPull({...insert, count: 1}, nextPity));
            continue;
          }
        }
        const topps69Start = teamChance + toppsChance;
        if (roll >= topps69Start && roll < topps69Start + topps69Chance) {
          const insert = chooseTopps69Insert(takenToppsIds);
          if (insert) {
            takenToppsIds.add(insert.id);
            picks.push({...insert,count:1});
            continue;
          }
        }
        const undergroundStart = topps69Start + topps69Chance;
        const momentStart = undergroundStart + undergroundBaseChance + undergroundHeadlinerChance;
        if (roll >= momentStart && roll < momentStart + MOMENT_RATE && moments.length) {
          const available = moments.filter(card => !takenMoments.has(card.id));
          const source = available.length ? available : moments;
          let weight = Math.random()*source.reduce((sum,card)=>sum+TEAM_VARIANT_WEIGHTS[card.teamVariant],0);
          const card = source.find(card => (weight -= TEAM_VARIANT_WEIGHTS[card.teamVariant]) < 0) || source[source.length-1];
          takenMoments.add(card.id);
          picks.push({...card,count:1});
          continue;
        }
        if (roll >= undergroundStart &&
            roll < undergroundStart + undergroundBaseChance +
              undergroundHeadlinerChance) {
          const isHeadliner = roll >= undergroundStart + undergroundBaseChance;
          const insert = chooseUndergroundMixedInsert(
            isHeadliner, takenUndergroundPids, takenUndergroundIds);
          if (insert) {
            takenUndergroundPids.add(insert.pid);
            takenUndergroundIds.add(insert.id);
            // An occasional signature is written onto this same printed
            // Underground edition, not added as a new collectible rarity.
            picks.push(autographPull({...insert, count: 1}, nextPity));
            continue;
          }
        }
      }
      const requestedTier = mythicalTier || sampleTier(nextPity);
      const chosen = mythicalTier ?
        {tier: mythicalTier, player: pickMythical(mythicalTier, taken)} :
        (pickForRarity(requestedTier, taken) ||
          pickForRarity(requestedTier, taken, true));
      if (!chosen?.player) return []; // A nonempty eligible pool yields a card.
      const {tier, player: p} = chosen;
      taken.add(p.pid);
      picks.push(autographPull({
        id: p.pid + ':' + tier.id, pid: p.pid,
        rarity: tier.id, series: CARD_SERIES, count: 1,
        name: p.name, firstName: p.firstName, lastName: p.lastName,
        jersey: p.jersey, team: p.team, teamName: p.teamName,
        teamLogo: p.publicTeamLogo,
        pos: p.pos, era: p.era, peakVerified: p.peakVerified, rookie: p.rookie,
        draftPick: p.draftPick, draftYear: p.draftYear, college: p.college,
        ovr: p.ovr, peak: p.peak, pot: p.pot,
        gp: p.gp, ppg: p.ppg, ws: p.ws, photo: p.publicImage
      }, nextPity));
    }
    return finish();
  }
  function collectPack(picks) {
    if (!collectionLoaded || mergingCollection || deletingCards || trading ||
        !Array.isArray(picks) || picks.length !== 5) return false;
    const pending = pendingPity.get(picks);
    // Only a pack produced by getPack can advance pity. A second uncollected
    // draw cannot overwrite progress already committed by another pack.
    if (pending && PITY_NAMES.every(name =>
        pending.startingPity[name] === pity[name]))
      pity = {...pending.nextPity};
    pendingPity.delete(picks);
    const openedAt = Date.now();
    for (const card of picks) {
      const owned = collection.get(card.id);
      if (owned) {
        // The most recently pulled copy determines the edition's position.
        owned.lastAddedAt = Math.max(owned.lastAddedAt || 0, openedAt);
        owned.sourceCounts[thisSourceId] = (owned.sourceCounts[thisSourceId] || 0) + 1;
        owned.count = netCopies(owned.sourceCounts, owned.tradeSpent);
        if (card.type === 'background-test') {
          updateBackgroundTest(owned, card);
        } else if (card.type === 'underground-player') {
          updateUnderground(owned, card);
        } else if(isTopps69(card)){update69(owned,topps69ById.get(card.id)||card);
        } else if (card.type === 'topps-player' || card.type === 'topps-uniform') {
          updateTopps(owned, card);
        } else if (card.type === 'moment') {
          Object.assign(owned, momentById.get(card.id));
        } else if (card.type === 'team-season') {
          updateTeamSeason(owned, card);
        } else {
          // An older player's season data is refreshed only when authoritative.
          if (!owned.peakVerified || (number(card.peak) ?? -1) >= (number(owned.peak) ?? -1))
            updateCardFromPlayer(owned, card);
        }
      } else collection.set(card.id, {...card, lastAddedAt: openedAt,
        sourceCounts: {[thisSourceId]: 1}});
    }
    packSources[thisSourceId] = (packSources[thisSourceId] || 0) + 1;
    packs = sumSourceCounts(packSources);
    notify();
    void save();
    return true;
  }
  // Calculate each historical insert's finish only from the team-season
  // results in the export. A team's playoffRoundsWon is -1 when it missed
  // the postseason, 0 after a first-round loss, and increases each round won.
  function assignTeamSeasonFinishes(seasons, latestYear, phase) {
    const byYear = new Map();
    for (const card of seasons) {
      if (!byYear.has(card.era)) byYear.set(card.era, []);
      byYear.get(card.era).push(card);
    }
    for (const [year, group] of byYear) {
      // Current-season records are not final until playoffs have ended
      // (phase >= draft lottery). Earlier seasons are historical.
      const complete = year < latestYear || (year === latestYear &&
        phase !== null && phase >= 3);
      const recorded = group.filter(c =>
        Number.isFinite(c.won) && Number.isFinite(c.lost) &&
        c.won + c.lost + (Number.isFinite(c.tied) ? c.tied : 0) > 0);
      const winRate = c => {
        const tied = Number.isFinite(c.tied) ? c.tied : 0;
        return (c.won + .5 * tied) / (c.won + c.lost + tied);
      };
      const rates = recorded.map(winRate);
      const minRate = rates.length >= 2 ? Math.min(...rates) : null;
      const maxRate = rates.length >= 2 ? Math.max(...rates) : null;
      const near = (a, b) => b !== null && Math.abs(a - b) < 1e-10;
      const worst = recorded.filter(c => near(winRate(c), minRate));
      const best = recorded.filter(c => near(winRate(c), maxRate));

      const playoff = group.filter(c => Number.isInteger(c.playoffRoundsWon) &&
        c.playoffRoundsWon >= 0);
      const mostRounds = playoff.length
        ? Math.max(...playoff.map(c => c.playoffRoundsWon)) : null;
      const leaders = playoff.filter(c => c.playoffRoundsWon === mostRounds);
      const runners = mostRounds !== null && mostRounds > 0
        ? playoff.filter(c => c.playoffRoundsWon === mostRounds - 1) : [];
      // Do not infer a title from a maximum alone. A completed season must
      // have exactly one playoff winner and one runner-up in the penultimate
      // round, with multiple teams recorded in the archive.
      const knownFinalists = complete && group.length >= 2 &&
        mostRounds !== null && mostRounds > 0 &&
        leaders.length === 1 && runners.length === 1;
      const champion = knownFinalists ? leaders[0] : null;
      const runner = knownFinalists ? runners[0] : null;

      for (const card of group) {
        let label, kind;
        const played = recorded.includes(card);
        if (!complete) {
          label = 'SEASON IN PROGRESS'; kind = 'pending';
        } else if (card === champion) {
          label = 'LEAGUE CHAMPIONS'; kind = 'champion';
        } else if (card === runner) {
          label = 'FINALS RUNNER-UP'; kind = 'finalist';
        } else if (played && worst.includes(card)) {
          label = (worst.length > 1 ? 'TIED FOR LEAGUE WORST' : 'LEAGUE WORST') +
            (card.playoffRoundsWon === -1 ? ' · MISSED PLAYOFFS' : '');
          kind = 'worst';
        } else if (played && best.includes(card)) {
          const honor = best.length > 1 ? 'TIED BEST RECORD' : 'LEAGUE BEST RECORD';
          // A regular-season best record isn't a championship; also show
          // the actual postseason outcome when the archive includes it.
          const result = card.playoffRoundsWon === -1 ? ' · MISSED PLAYOFFS' :
            Number.isInteger(card.playoffRoundsWon) && card.playoffRoundsWon >= 0
              ? ' · ROUND ' + (card.playoffRoundsWon + 1) + ' EXIT' : '';
          label = honor + result;
          kind = 'best';
        } else if (card.playoffRoundsWon === -1) {
          label = 'MISSED PLAYOFFS'; kind = 'missed';
        } else if (Number.isInteger(card.playoffRoundsWon) &&
            card.playoffRoundsWon >= 0) {
          // When finalists cannot be verified, report playoff progress
          // rather than incorrectly claiming a champion was eliminated.
          label = knownFinalists || card.playoffRoundsWon === 0
            ? 'PLAYOFFS · ROUND ' + (card.playoffRoundsWon + 1) + ' EXIT'
            : 'PLAYOFFS · ' + card.playoffRoundsWon + ' ROUNDS WON';
          kind = 'playoffs';
        } else {
          label = 'SEASON FINISH UNAVAILABLE'; kind = 'unknown';
        }
        card.finish = label;
        card.finishKind = kind;
      }
    }
  }

  async function scan(file, version) {
    scanning = true;
    problem = '';
    notify();
    const current = () => fileVersion === version && currentFile === file;
    try {
      await ready;
      if (!current()) return;
      const attrs = await reader.readTopLevelValue(file, 'gameAttributes') || {};
      if (!current()) return;
      const season = integer(attrs.season);
      if (season === null) throw Error('League season is unavailable.');
      const previouslyVisible69 = topps69Visible();
      observedLeagueSeason = season;
      // First-time release (or an older file) can be reflected as soon as
      // attributes arrive, before reading teams and thousands of players.
      if (topps69Visible() !== previouslyVisible69)
        notify({type:'topps69-visibility'});
      const teams = new Map();
      const availableLogos = new Map();
      await reader.forEachTopLevelArrayItem(file, 'teams', team => {
        if (!current()) return;
        const tid = integer(team?.tid);
        if (tid === null) return;
        const history = (Array.isArray(team.seasons) ? team.seasons : [])
          .filter(row => (integer(row?.season) ?? Infinity) <= season)
          .sort((a, b) => integer(a.season) - integer(b.season));
        const baseLogo = photoUrl(team.imgURL) || photoUrl(team.imgURLSmall);
        let seenLogo = '';
        for (const row of history) {
          const logo = photoUrl(row.imgURL) || photoUrl(row.imgURLSmall);
          if (logo) seenLogo = logo;
          const abbr = str(row.abbrev);
          if (abbr && (seenLogo || baseLogo)) availableLogos.set(abbr, seenLogo || baseLogo);
        }
        if (str(team.abbrev) && (seenLogo || baseLogo))
          availableLogos.set(str(team.abbrev), seenLogo || baseLogo);
        teams.set(tid, {history, baseLogo, abbrev: str(team.abbrev) || 'DBL',
          region: str(team.region), name: str(team.name), pop:number(team.pop),colors:Array.isArray(team.colors)?team.colors:[]});
      });
      if (!current()) return;
      // Each historical team.seasons row is one collectible team/year pair.
      // Preserve names, abbreviations and records from that specific year.
      const teamSeasons = [];
      const seenTeamSeasons = new Set();
      for (const [tid, team] of teams) {
        for (const row of team.history) {
          const year = integer(row?.season);
          if (year === null || year > season) continue;
          const id = 'team:' + tid + ':' + year;
          if (seenTeamSeasons.has(id)) continue;
          seenTeamSeasons.add(id);
          const historical = teamAt(teams, tid, year);
          const latest = teamAt(teams, tid, season);
          teamSeasons.push({
            id, type: 'team-season', rarity: TEAM_INSERT.id,
            series: CARD_SERIES, tid, era: year, count: 1,
            name: historical?.name || 'Unknown team',
            teamName: historical?.name || 'Unknown team',
            team: historical?.abbrev || 'DBL',
            teamLogo: photoUrl(historical?.logo, true),
            logo: historical?.logo || '',
            franchiseName: latest?.name || historical?.name || 'Unknown team',
            won: number(row.won), lost: number(row.lost),
            tied: number(row.tied), playoffRoundsWon: number(row.playoffRoundsWon)
          });
        }
      }
      assignTeamSeasonFinishes(teamSeasons, season, integer(attrs.phase));
      // Base remains collectible for EVERY team-season, including winners.
      // Additional finishes require verified postseason achievement.
      const teamEditions = [];
      for (const original of teamSeasons) {
        for (const variant of TEAM_VARIANTS) {
          if (!eligibleTeamVariant(original,variant)) continue;
          teamEditions.push({...original, teamVariant:variant,
            id:teamId(original.tid,original.era,variant)});
        }
      }
      teamEditions.sort((a,b)=>a.era-b.era ||
        a.teamName.localeCompare(b.teamName)||a.tid-b.tid ||
        TEAM_VARIANTS.indexOf(a.teamVariant)-TEAM_VARIANTS.indexOf(b.teamVariant));
      if (!current()) return;
      const players = [], seen = new Set();
      const toppsPlayers = [], seenTopps = new Set(), next69 = new Map();
      const facts1968 = new Map();
      const nextBackgroundPlayers = [], seenBackground = new Set();
      const nextMarketProfiles = new Map();
      const nextPlayerNames = new Map(), nextPortraits = new Map(), nextPortraitAlternates = new Map();
      await reader.forEachTopLevelArrayItem(file, 'players', player => {
        if (!current()) return;
        const playerPid = integer(player?.pid);
        if (playerPid !== null && playerPid >= 0 &&
            Number.isSafeInteger(playerPid))
          nextPlayerNames.set(playerPid, nameOf(player));
        if (playerPid !== null && playerPid >= 0) {
          const primary = photoUrl(player.imgURL), alternate = photoUrl(player.imgURLSmall);
          nextPortraits.set(playerPid, primary || alternate);
          if (alternate && alternate !== primary) nextPortraitAlternates.set(playerPid, alternate);
        }
        const background = backgroundPlayerCard(player, season, teams);
        if (background && !seenBackground.has(background.pid)) {
          seenBackground.add(background.pid);
          nextBackgroundPlayers.push(background);
        }
        if (playerPid !== null && playerPid >= 0) facts1968.set(playerPid,draftFacts1968(player));
        const topps = topperPlayer(player, season, teams);
        if (topps && !seenTopps.has(topps.pid)) {
          seenTopps.add(topps.pid);
          toppsPlayers.push(topps);
        }
        const card69=build69(player,season,teams);if(card69)next69.set(card69.id,card69);
        const data = playerInfo(player, season, teams);
        if (topps || data || card69) {
          const valueProfile = market?.profile(player, season);
          if (valueProfile) {
            const team=teams.get(integer(player.tid));
            const pop=number(team?.history.find(row=>integer(row.season)===season)?.pop) ?? team?.pop;
            valueProfile.marketPopulation=pop>0?(pop<1000?pop*1000000:pop):null;
            nextMarketProfiles.set(valueProfile.pid, valueProfile);
          }
        }
        if (!data || seen.has(data.pid)) return;
        seen.add(data.pid);
        players.push(data);
      });
      if (!current()) return;
      players.sort((a, b) => b.score - a.score || (b.peak ?? 0) - (a.peak ?? 0) || a.pid - b.pid);
      // Rank only rookies on the 1968 Topps checklist, by their ratings
      // in 1968 (not future OVR, achievements or current league year).
      // Use first-year PPG, then draft position/PID for stable tie breaks.
      // Don't change IDs, pool selection weights, or the rookie designation.
      const rankedToppsRookies = toppsPlayers
        .filter(card => card.rookie === true && Number.isFinite(card.ovr))
        .sort((a, b) => b.ovr - a.ovr || (b.ppg ?? 0) - (a.ppg ?? 0) ||
          (a.draftPick ?? Infinity) - (b.draftPick ?? Infinity) ||
          a.pid - b.pid);
      rankedToppsRookies.slice(0, 10).forEach((card, index) => {
        card.rookieRank = index + 1;
      });
      // One home and one away uniform card per franchise fielding a team in
      // 1968. Until artwork is uploaded these are intentional placeholders.
      const toppsUniforms = [];
      if (season >= TOPPS_YEAR) {
        const tids1968 = new Set(toppsPlayers.map(p => p.tid));
        for (const [tid, team] of teams) {
          if (team.history.some(row => integer(row.season) === TOPPS_YEAR))
            tids1968.add(tid);
        }
        for (const tid of tids1968) {
          const historical = teamAt(teams, tid, TOPPS_YEAR);
          if (!historical) continue;
          const latest = teamAt(teams, tid, season);
          for (const uniform of ['home', 'away']) {
            toppsUniforms.push({
              id: 'topps:1968:uniform:' + tid + ':' + uniform,
              type: 'topps-uniform', rarity: TOPPS_UNIFORM.id,
              series: TOPPS_SERIES, count: 1, tid, era: TOPPS_YEAR, uniform,
              name: historical.name + ' · ' + uniform.toUpperCase(),
              team: historical.abbrev, teamName: historical.name,
              franchiseName: latest?.name || historical.name,
              teamLogo: photoUrl(historical.logo, true), uniformImage: ''
            });
          }
        }
      }
      const undergroundBase = toppsPlayers.map(p => ({
        id: undergroundId(p.pid), type:'underground-player',
        rarity: UNDERGROUND_BASE.id, series: UNDERGROUND_SERIES, era: TOPPS_YEAR,
        count:1, pid:p.pid, tid:p.tid, name:p.name,
        firstName:p.firstName, lastName:p.lastName, team:p.team,
        teamName:p.teamName, franchiseName:p.franchiseName,
        teamLogo:p.teamLogo, pos:p.pos, jersey:p.jersey, rookie:p.rookie,
        college:p.college || '', draftYear:p.draftYear ?? null,
        ovr:p.ovr, gp:p.gp, ppg:p.ppg, rpg:p.rpg, apg:p.apg,
        photo:p.photo, image:p.image
      }));
      const undergroundHeadliners = undergroundBase.map(p => ({
        ...p, id:undergroundId(p.pid,true), rarity:UNDERGROUND_HEADLINER.id
      }));
      const undergroundNicknames = (nicknameRegistry?.resolve(undergroundBase) || [])
        .map(p => ({ ...p, id:undergroundId(p.pid,'nickname'),
          rarity:UNDERGROUND_NICKNAME.id,
          // Print an explicitly approved real name only on this edition.
          name: p.printName || p.name }));
      toppsPlayers.sort((a, b) => a.name.localeCompare(b.name) || a.pid - b.pid);
      toppsUniforms.sort((a, b) => a.teamName.localeCompare(b.teamName) ||
        a.uniform.localeCompare(b.uniform));
      // During 1968 retain the latest complete issued catalog. On the first
      // later export prefer its final historical rows while retaining 1968
      // roster members with zero games or missing historical fields.
      if (season >= TOPPS_YEAR) archive1968 = sanitize1968Archive(archive1968,facts1968);
      if (!archive1968?.locked && season >= TOPPS_YEAR) {
        const fresh = [...toppsPlayers,...toppsUniforms,...undergroundBase,...undergroundHeadliners,...undergroundNicknames].map(archiveCard);
        const previous = new Map((archive1968?.cards || []).map(card => [card.id,card]));
        const merged = new Map();
        for (const card of fresh) {
          const old = previous.get(card.id);
          if (season > TOPPS_YEAR && old) {
            // Preserve printed 1968 identity, including missing fields and logos.
            // Final historical stats and ratings may be completed at rollover.
            const final = {...old};
            for (const key of ['gp','ppg','rpg','apg','ovr'])
              if (card[key] != null) final[key] = card[key];
            merged.set(card.id,final);
          } else merged.set(card.id,card);
        }
        if (season > TOPPS_YEAR) for (const [id,card] of previous) if (!merged.has(id)) merged.set(id,card);
        if (merged.size) archive1968 = {year:TOPPS_YEAR,locked:season>TOPPS_YEAR,cards:[...merged.values()]};
      }
      if (season >= TOPPS_YEAR) archive1968 = sanitize1968Archive(archive1968,facts1968);
      for(const card of build69Uniforms(teams,season,[...next69.values(),...(archive1969?.cards||[]).filter(c=>c.type==='topps-1969-player')]))next69.set(card.id,card);
      if(season>=1969&&!archive1969?.locked){
        if(season>1969&&archive1969)for(const old of archive1969.cards)next69.set(old.id,old);
        if(next69.size)archive1969={year:1969,locked:season>1969,cards:[...next69.values()]};
      }
      // Upgrade already-locked legacy player-only archives with missing uniforms
      // from the verified 1969 team history, without replacing issued players.
      if(season>=1969&&archive1969?.locked){
        const existing=new Set(archive1969.cards.map(c=>c.id));
        const additions=[...next69.values()].filter(c=>c.type==='topps-1969-uniform'&&!existing.has(c.id));
        if(additions.length)archive1969={...archive1969,cards:[...archive1969.cards,...additions]};
      }
      // Backfill the missing third ink on previously issued cards, including
      // locked archives, without changing any other archived metadata.
      if(season>=1969&&archive1969){
        const colors69=new Map([...teams].map(([tid,team])=>[tid,team69Tertiary(team,season)]));
        archive1969.cards=archive1969.cards.map(card=>{
          const tertiaryColor=colors69.get(card.tid);
          return !card.tertiaryColor&&tertiaryColor ? {...card,tertiaryColor} : card;
        });
      }
      topps69Pool=season>=1969?(archive1969?.cards||[]):[];topps69ById=new Map(topps69Pool.map(c=>[c.id,c]));
      rookieRanks69=new Map(topps69Pool.filter(c=>c.rookie&&c.type==='topps-1969-player'&&Number.isFinite(c.ovr)).sort((a,b)=>b.ovr-a.ovr||(b.ppg??0)-(a.ppg??0)||(a.draftPick??Infinity)-(b.draftPick??Infinity)||a.pid-b.pid).slice(0,10).map((c,i)=>[c.id,i+1]));
      currentPortraits = nextPortraits;
      currentPortraitAlternates = nextPortraitAlternates;
      if (archive1968?.locked) {
        const editions = archive1968.cards.map(card => ({...card,count:1,
          photo:photoUrl(nextPortraits.get(card.pid),true),image:nextPortraits.get(card.pid)||''}));
        const replacePool = (target,predicate) => target.splice(0,target.length,...editions.filter(predicate));
        replacePool(toppsPlayers,c=>c.type==='topps-player');
        replacePool(toppsUniforms,c=>c.type==='topps-uniform');
        replacePool(undergroundBase,c=>c.rarity===UNDERGROUND_BASE.id);
        replacePool(undergroundHeadliners,c=>c.rarity===UNDERGROUND_HEADLINER.id);
        replacePool(undergroundNicknames,c=>c.rarity===UNDERGROUND_NICKNAME.id);
      }
      pool = players;
      poolByPid = new Map(players.map(p => [p.pid, p]));
      playerNamesByPid = nextPlayerNames;
      marketProfiles = nextMarketProfiles;
      backgroundTestPool = nextBackgroundPlayers;
      backgroundTestByPid = new Map(nextBackgroundPlayers.map(p => [p.pid, p]));
      teamSeasonPool = teamEditions;
      teamSeasonById = new Map(teamEditions.map(team => [team.id, team]));
      toppsPlayerPool = toppsPlayers;
      toppsUniformPool = toppsUniforms;
      toppsById = new Map([...toppsPlayers, ...toppsUniforms].map(card => [card.id, card]));
      undergroundBasePool = undergroundBase;
      undergroundHeadlinerPool = undergroundHeadliners;
      undergroundNicknamePool = undergroundNicknames;
      undergroundById = new Map([...undergroundBase, ...undergroundHeadliners,
        ...undergroundNicknames].map(card => [card.id, card]));
      teamLogos = availableLogos;
      activeSeason = season;
      poolFile = file;
      refreshCollectedCards();
      if (archive1968 || archive1969) void save();
    } catch (error) {
      if (!current()) return;
      console.warn('Could not load card player pool.', error);
      pool = [];
      playerNamesByPid = new Map();
      backgroundTestPool = [];
      backgroundTestByPid = new Map();
      marketProfiles = new Map();
      teamSeasonPool = [];
      teamSeasonById = new Map();
      topps69Pool=[];topps69ById=new Map();rookieRanks69=new Map();
      toppsPlayerPool = [];
      toppsUniformPool = [];
      toppsById = new Map();
      undergroundBasePool = [];
      undergroundHeadlinerPool = [];
      undergroundNicknamePool = [];
      undergroundById = new Map();
      problem = 'Could not read players from this league file. Try re-uploading it.';
    } finally {
      if (current()) { scanning = false; notify(); }
    }
  }
  function ensurePool() {
    if (!currentFile || scanning || poolFile === currentFile) return;
    void scan(currentFile, fileVersion);
  }
  function received(file) {
    if (file === currentFile) return;
    currentFile = file || null;
    currentPortraits = new Map();
    currentPortraitAlternates = new Map();
    fileVersion++;
    poolFile = null;
    pool = [];
    poolByPid = new Map();
    playerNamesByPid = new Map();
    backgroundTestPool = [];
    backgroundTestByPid = new Map();
    marketProfiles = new Map();
    teamSeasonPool = [];
    teamSeasonById = new Map();
    topps69Pool=[];topps69ById=new Map();rookieRanks69=new Map();
    toppsPlayerPool = [];
    toppsUniformPool = [];
    toppsById = new Map();
    undergroundBasePool = [];
    undergroundHeadlinerPool = [];
    undergroundNicknamePool = [];
    undergroundById = new Map();
    teamLogos = new Map();
    activeSeason = null;
    observedLeagueSeason = null;
    scanning = false;
    problem = '';
    notify();
  }
  function marketValue(card) {
    if (!market?.value || !card) return 0;
    if (card.type === 'moment') return Math.round(85 * 1.5 * (({base:1,bronze:1.65,silver:2.65,gold:4.3})[card.teamVariant || 'base'] || 1))/100;
    const year = activeSeason ?? integer(card.era) ?? TOPPS_YEAR;
    const profile = marketProfiles.get(integer(card.pid)) || null;
    const team = card.type === 'topps-uniform' || card.type === 'topps-1969-uniform'
      ? teamSeasonById.get('team:' + integer(card.tid) + ':' + integer(card.era))
      : card.type === 'team-season' ? teamSeasonById.get(card.id) : null;
    // Prefer current 1968 ranking when available, even if an older saved
    // copy has stale metadata; otherwise honor its persisted rookieRank.
    const liveTopps = card.type === 'topps-player'
      ? toppsById.get(baseCardId(card)) : null;
    const pricedCard = liveTopps
      ? {...card, rookieRank: liveTopps.rookieRank} : card.type==='topps-1969-player' && activeSeason>=1969 ? {...card,rookieRank:rookieRanks69.get(baseCardId(card))??null} : card;
    return market.value(pricedCard, year, profile, team);
  }
  // MARKET — ten daily collector offers. The candidate catalog includes
  // every eligible current-file edition, including signed copies, rather
  // than reusing pack odds or awarding anything through getPack().
  const MARKET_PARTNERS = Object.freeze([
    {name:'The Archivist', style:'History specialist', threshold:1.20},
    {name:'The Wheeler', style:'Always looking for a deal', threshold:1.32},
    {name:'The Scout', style:'High-upside prospect hunter', threshold:1.15},
    {name:'The Vault', style:'Rare-edition collector', threshold:1.38},
    {name:'The Raconteur', style:'Legends and oddities', threshold:1.25},
    {name:'The Curator', style:'Carefully selected editions', threshold:1.27},
    {name:'The Broker', style:'Value-conscious negotiator', threshold:1.34},
    {name:'The Historian', style:'Vintage basketball enthusiast', threshold:1.22},
    {name:'The Connoisseur', style:'Discerning collector', threshold:1.36},
    {name:'The Dealer', style:'Always seeking an upgrade', threshold:1.30}
  ]);
  // Experimental Background Test cards are collectible, but never tradable.
  const marketTradable = card => card?.type !== 'background-test' &&
    card?.rarity !== BACKGROUND_TEST.id;
  let catalogFile = null, marketCatalog = [];
  let marketOffersFile = null, marketOffersDay = '', cachedMarketOffers = [];
  function tradeCatalog() {
    if (!poolFile || !collectionLoaded) return [];
    if (catalogFile === poolFile) return marketCatalog;
    const all = new Map();
    const add = card => {
      if (!card?.id || !marketTradable(card) || all.has(card.id)) return;
      const {image, imageFallback, logo, ...clean} = card;
      clean.photo = photoUrl(card.photo, true);
      clean.teamLogo = photoUrl(card.teamLogo, true);
      all.set(clean.id, clean);
      if (canAutograph(clean)) all.set(clean.id + ':auto', {
        ...clean, id:clean.id + ':auto', autograph:true
      });
    };
    for (const player of pool) for (const tier of RARITIES) {
      if (player.peak < MIN_OVR_BY_RARITY[tier.id]) continue;
      add({
        id: player.pid + ':' + tier.id, pid:player.pid, rarity:tier.id,
        series:CARD_SERIES, count:1, name:player.name,
        firstName:player.firstName, lastName:player.lastName,
        jersey:player.jersey, team:player.team, teamName:player.teamName,
        teamLogo:player.publicTeamLogo, pos:player.pos, era:player.era,
        peakVerified:player.peakVerified, rookie:player.rookie,
        draftPick:player.draftPick, draftYear:player.draftYear,
        college:player.college, ovr:player.ovr, peak:player.peak,
        pot:player.pot, gp:player.gp, ppg:player.ppg, ws:player.ws,
        photo:player.publicImage
      });
    }
    // All live collectible insert/issue pools; Heritage player parallels
    // and eligible signed copies were added above. Background Test and
    // unreleased previews are deliberately not market inventory.
    for (const cards of [toppsPlayerPool, toppsUniformPool,
      undergroundBasePool, undergroundHeadlinerPool, undergroundNicknamePool,
      teamSeasonPool, moments, topps69Pool]) {
      for (const card of cards) add(card);
    }
    catalogFile = poolFile;
    marketOffersFile = null;
    cachedMarketOffers = [];
    marketCatalog = [...all.values()];
    return marketCatalog;
  }
  const marketDay = () => {
    const now = new Date();
    return [now.getFullYear(),String(now.getMonth()+1).padStart(2,'0'),
      String(now.getDate()).padStart(2,'0')].join('-');
  };
  const marketHash = s => {
    let h = 2166136261;
    for (let i=0; i<s.length; i++)
      h = Math.imul(h ^ s.charCodeAt(i),16777619);
    return h >>> 0;
  };
  const seededRandom = key => {
    let state = marketHash(key);
    return () => {
      state += 0x6D2B79F5;
      let t = state;
      t = Math.imul(t ^ t >>> 15, t | 1);
      t ^= t + Math.imul(t ^ t >>> 7, t | 61);
      return ((t ^ t >>> 14) >>> 0) / 4294967296;
    };
  };
  // Market-only preference: keep the existing unsigned parallel/insert
  // bonus and autograph discount, then favor higher estimated values.
  function marketOfferWeight(card) {
    if (card.autograph === true) return .75;
    if (['crome','refractor','black-label',TEAM_INSERT.id,TOPPS_UNIFORM.id,TOPPS69_UNIFORM.id,
        UNDERGROUND_HEADLINER.id,UNDERGROUND_NICKNAME.id,MOMENT.id].includes(card.rarity)) return 1.30;
    return 1;
  }
  // The input is sorted by decreasing value. Use the midpoint of tied
  // prices so card IDs never affect the odds for equally valuable cards.
  // Every eligible card retains a positive chance, including the cheapest
  // and the most expensive. A bounded percentile avoids runaway prices
  // (including custom player multipliers) dominating the daily shop.
  function weightedMarketChoices(ranked) {
    const result = [];
    for (let i=0; i<ranked.length;) {
      let end = i+1;
      while (end<ranked.length && ranked[end].value===ranked[i].value) end++;
      const percentile = ranked.length===1 ? 1 :
        1 - (i+(end-1))/2/(ranked.length-1);
      const valueWeight = 1 + 40*Math.pow(percentile,6);
      for (;i<end;i++) result.push({
        ...ranked[i], weight:valueWeight*marketOfferWeight(ranked[i].card)
      });
    }
    return result;
  }
  function chooseMarketOffer(choices, rng) {
    let total = 0;
    for (const row of choices) total += row.weight;
    let draw = rng() * total;
    for (const row of choices) {
      draw -= row.weight;
      if (draw < 0) return row;
    }
    return choices[choices.length-1];
  }
  // A collector's redeemed daily slot remains redeemed even if a catalog
  // or offer weighting update changes the card drawn for that slot.
  function marketSlotTaken(dated, index) {
    const prefix = dated + ':' + index + ':';
    for (const key of marketTaken) if (key.startsWith(prefix)) return true;
    return false;
  }
  function getMarketOffers() {
    const catalog = tradeCatalog();
    if (!catalog.length) return [];
    const dated = marketDay();
    if (marketOffersFile === poolFile && marketOffersDay === dated &&
        cachedMarketOffers.length)
      return cachedMarketOffers.map(offer => ({
        ...offer, value:marketValue(offer.card),sold:marketSlotTaken(dated,offer.index)
      }));
    const rng = seededRandom(dated + '|' + activeSeason + '|' +
      catalog.length + '|' + catalog[0].id + '|' + catalog[catalog.length-1].id);
    const ranked = catalog.map(card => ({card, value:marketValue(card)}))
      .filter(row => Number.isFinite(row.value) && row.value >= 0)
      .sort((a,b) => b.value - a.value || a.card.id.localeCompare(b.card.id));
    if (!ranked.length) return [];
    // Six offers favor high values across the entire live catalog. Four
    // draw from distinct rarity/insert groups, with the same value bias
    // inside each group, so small sets have meaningful shelf exposure.
    // No released set or price cohort is excluded from the global draws.
    const globalChoices = weightedMarketChoices(ranked);
    const bySet = new Map();
    for (const row of ranked) {
      const set = row.card.rarity;
      if (!bySet.has(set)) bySet.set(set,[]);
      bySet.get(set).push(row);
    }
    for (const [set,rows] of bySet) bySet.set(set,weightedMarketChoices(rows));
    const unusedSets = [...bySet.keys()].sort();
    const selected = new Set(), offers=[];
    for (let index=0; index<MARKET_PARTNERS.length; index++) {
      let choices;
      if (index<4 && unusedSets.length) {
        const set = unusedSets.splice(Math.floor(rng()*unusedSets.length),1)[0];
        choices = bySet.get(set).filter(row => !selected.has(row.card.id));
      }
      if (!choices?.length) choices = globalChoices.filter(row => !selected.has(row.card.id));
      if (!choices.length) break;
      const item=chooseMarketOffer(choices,rng);
      selected.add(item.card.id);
      const partner = MARKET_PARTNERS[index];
      const key = dated + ':' + index + ':' + item.card.id;
      offers.push({...partner, index, key, card:item.card, value:item.value,
        sold:marketSlotTaken(dated,index)});
    }
    marketOffersFile = poolFile;
    marketOffersDay = dated;
    cachedMarketOffers = offers;
    return offers;
  }
  async function proposeMarketTrade(offerKey, requested) {
    if (!collectionLoaded || mergingCollection || deletingCards || trading)
      return {ok:false,error:'Your collection is busy. Try again shortly.'};
    const found = getMarketOffers().find(offer =>
      offer.key === offerKey && !offer.sold);
    if (!found) return {ok:false,error:'That offer is no longer available.'};
    if (!Array.isArray(requested) || !requested.length || requested.length > 50)
      return {ok:false,error:'Choose at least one card from your collection.'};
    const surrendered = new Map();
    let offeredValue = 0;
    for (const row of requested) {
      if (!row || typeof row.id !== 'string' ||
          !Number.isInteger(row.count) || row.count < 1 ||
          surrendered.has(row.id))
        return {ok:false,error:'Invalid offered card quantities.'};
      const owned = collection.get(row.id);
      if (!owned || owned.count < row.count ||
          owned.id === found.card.id)
        return {ok:false,error:'Those cards are no longer available to offer.'};
      if (!marketTradable(owned))
        return {ok:false,error:'Background Test cards cannot be used in Market trades.'};
      const value = marketValue(owned);
      if (!Number.isFinite(value) || value < 0)
        return {ok:false,error:'A card in the trade has an invalid value.'};
      offeredValue += value * row.count;
      surrendered.set(row.id, {owned, count:row.count});
    }
    const wantedValue = marketValue(found.card);
    const ratio = wantedValue > 0 ? offeredValue / wantedValue : offeredValue;
    const required = found.threshold;
    const acceptance = ratio < 1.05 ? 0 :
      Math.max(.04,Math.min(.96,.53 + (ratio-required)*1.45));
    if (!(Math.random() < acceptance))
      return {ok:true,accepted:false,offeredValue,wantedValue,
        reason:ratio < 1.05 ? 'The offer is too far below the asking value.' :
          'The collector passed on this proposal. Try a different combination.'};
    // Build the entire next inventory before touching live state. A failed
    // IndexedDB/localStorage write must not surrender or grant any cards.
    const next = new Map(collection);
    const now = Date.now();
    for (const [id,{owned,count}] of surrendered) {
      const spent = {...(owned.tradeSpent || {})};
      spent[thisSourceId] = (spent[thisSourceId] || 0) + count;
      if (spent[thisSourceId] > 1000000)
        return {ok:false,error:'Trade ledger limit reached.'};
      const changed = {...owned,tradeSpent:spent,
        count:netCopies(owned.sourceCounts,spent)};
      next.set(id,changed);
    }
    const received = next.get(found.card.id);
    if (received && received.count >= 1000000)
      return {ok:false,error:'Collection quantity limit reached.'};
    if (received) {
      const sourceCountsNext={...received.sourceCounts};
      sourceCountsNext[thisSourceId]=(sourceCountsNext[thisSourceId] || 0)+1;
      if (sourceCountsNext[thisSourceId] > 1000000)
        return {ok:false,error:'Collection source limit reached.'};
      next.set(found.card.id,{...received,sourceCounts:sourceCountsNext,
        count:netCopies(sourceCountsNext,received.tradeSpent),
        lastAddedAt:now});
    } else {
      next.set(found.card.id,{...found.card,count:1,
        sourceCounts:{[thisSourceId]:1},tradeSpent:{},
        favorite:false,lastAddedAt:now});
    }
    const nextTaken = new Set(marketTaken);
    nextTaken.add(offerKey);
    if (nextTaken.size > 4000)
      nextTaken.delete(nextTaken.values().next().value);
    trading = true;
    notify({type:'trade-start'});
    try {
      const state={...snapshot(),marketTaken:[...nextTaken],
        items:[...next.values()].map(card=>({...card,
          sourceCounts:{...card.sourceCounts},
          tradeSpent:{...(card.tradeSpent || {})},
          photo:photoUrl(card.photo,true),
          teamLogo:photoUrl(card.teamLogo,true)}))};
      const durable=saveQueue.catch(()=>{}).then(()=>writeState(state));
      saveQueue=durable;
      if (!await durable) {
        savedOK=false;
        return {ok:false,error:'Trade could not be saved. No cards were exchanged.'};
      }
      collection=next;
      marketTaken=nextTaken;
      savedOK=true;
      return {ok:true,accepted:true,offeredValue,wantedValue,
        received:found.card,spent:[...surrendered].map(([id,v])=>
          ({id,count:v.count}))};
    } finally {
      trading=false;
      notify({type:'trade-end'});
    }
  }
  const api = Object.freeze({
    currentSeries: CARD_SERIES,
    rarities: [...RARITIES, TEAM_INSERT, TOPPS_PLAYER, TOPPS_UNIFORM, BACKGROUND_TEST, UNDERGROUND_BASE, UNDERGROUND_HEADLINER, UNDERGROUND_NICKNAME, MOMENT, TOPPS69, TOPPS69_UNIFORM].map(r => Object.freeze({
      ...r, minOvr: MIN_OVR_BY_RARITY[r.id]
    })),
    exportCollection, previewCollectionMerge, mergeCollection,
    getMarketOffers, proposeMarketTrade,
    // A compact, read-only catalog built from the currently uploaded export.
    // Never modify or infer ownership here; saved collections remain separate.
    get checklistPlayers() {
      return pool.map(p => ({
        pid: p.pid, name: p.name, teamName: p.teamName,
        team: p.team, peak: p.peak, era: p.era,
        franchiseTid: p.franchiseTid, franchiseName: p.franchiseName,
        rookie: p.rookie, draftPick: p.draftPick
      }));
    },
    // All eligible 1968 Topps player and uniform editions, independently
    // collected from Series 0 and unaffected by Series 0 OVR floors.
    get checklistTopps69(){return topps69BrowseCatalog().map(c=>({...c,franchiseTid:c.tid,peak:c.ovr}));},
    get checklistTopps() {
      return [...toppsPlayerPool, ...toppsUniformPool].map(c => ({
        id: c.id, pid: c.pid, tid: c.tid,
        type: c.type, rarity: c.rarity, era: TOPPS_YEAR,
        name: c.name, team: c.team, teamName: c.teamName,
        franchiseTid: c.tid, franchiseName: c.franchiseName,
        peak: c.ovr ?? null, rookie: c.rookie === true,
        draftPick: c.draftPick, uniform: c.uniform
      }));
    },
    get checklistUnderground() {
      return [...undergroundBasePool, ...undergroundHeadlinerPool,
        ...undergroundNicknamePool].map(c => ({
        id:c.id, pid:c.pid, tid:c.tid, type:c.type, series:c.series,
        rarity:c.rarity, name:c.name, team:c.team, teamName:c.teamName,
        franchiseName:c.franchiseName, era:TOPPS_YEAR,
        rookie:c.rookie, peak:c.ovr, nickname:c.nickname || ''
      }));
    },
    // Read-only historical team season catalog for Checklist completion.
    get checklistMoments() { return moments.map(card => ({...card})); },
    get checklistTeamSeasons() {
      return teamSeasonPool.map(card => ({
        id: card.id, tid: card.tid, era: card.era, name: card.name,
        teamName: card.teamName, team: card.team,
        franchiseName: card.franchiseName, rarity: TEAM_INSERT.id,
        teamVariant:card.teamVariant, finish: card.finish, finishKind: card.finishKind,
        won: card.won, lost: card.lost, tied: card.tied,
        playoffRoundsWon: card.playoffRoundsWon
      }));
    },
    ready, subscribe(callback) {
      listeners.add(callback);
      return () => listeners.delete(callback);
    },
    ensurePool, getPack, collectPack, clearCollection, deleteSelectedCards, isFavorite, setFavorite, getAutographPlacement, setAutographPlacement,
    marketValue,
    findPlayerName(pid) {
      const id = integer(pid);
      if (id === null || id < 0 || !Number.isSafeInteger(id)) return '';
      const fromLeague = playerNamesByPid.get(id);
      if (fromLeague) return fromLeague === 'Unknown player' ? '' : fromLeague;
      // Old collections still have useful display names when their league
      // source isn't currently loaded. Do not confuse team inserts with PIDs.
      const fromCollection = [...collection.values()].find(card =>
        integer(card.pid) === id && card.type !== 'team-season' &&
        card.type !== 'topps-uniform' && str(card.name));
      const name = str(fromCollection?.name);
      return name && name !== 'Unknown player' ? name : '';
    },
    isRookie(card) {
      if (vintage1968(card)||card?.type==='topps-1969-player') return card.rookie === true;
      if (card?.rookie === true) return true;
      // Older saved cards lack a rookie flag. Use the current export if it
      // happens to be the rookie's original season (no retroactive guessing).
      return poolByPid.get(card?.pid)?.rookie === true &&
        card?.era === poolByPid.get(card?.pid)?.era;
    },
    findBackgroundPhotoFallback(card) {
      if (card?.type !== 'background-test') return '';
      return backgroundTestByPid.get(card.pid)?.imageFallback || '';
    },
    findPlayerPhotoSources(card) {
      const pid = integer(card?.pid);
      const vintage = card?.type === 'topps-1969-player' || card?.type === 'topps-player' || card?.type === 'underground-player';
      if (pid !== null && currentPortraits.has(pid)) {
        const primary = currentPortraits.get(pid);
        const alternate = currentPortraitAlternates.get(pid);
        // The live export is authoritative for vintage portraits. For
        // Heritage, preserve its existing saved-photo fallback if needed.
        return [...new Set([primary, alternate, ...(vintage ? [] : [poolByPid.get(pid)?.image, card?.photo])].filter(Boolean))];
      }
      return [...new Set([poolByPid.get(pid)?.image, card?.photo].filter(Boolean))];
    },
    findPhoto(card) {
      if (card?.type === 'moment') {
        const canonical = momentById.get(card.id);
        if (!canonical) return '';
        // Every metallic parallel shares the original event's artwork.
        // Resolve against the app's own directory (including GitHub Pages).
        const key = canonical.id.replace(/^moment:/,'').replace(/:(bronze|silver|gold)$/,'');
        return canonical.photo || './assets/moments/' + encodeURIComponent(key) + '.png';
      }
      if (card?.type === 'background-test')
        return backgroundTestByPid.get(card.pid)?.image || card.photo || '';
      if (card?.type === 'topps-1969-player' || card?.type === 'topps-player' || card?.type === 'underground-player') {
        if (currentPortraits.has(card.pid)) return currentPortraits.get(card.pid);
        return card.photo || '';
      }
      return poolByPid.get(card.pid)?.image || card.photo || '';
    },
    findJersey(card) { return (vintage1968(card)||card?.type==='topps-1969-player') ? card.jersey || '' : card?.jersey || poolByPid.get(card?.pid)?.jersey || ''; },
    findNameParts(card) {
      const live = vintage1968(card) ? null : poolByPid.get(card?.pid);
      return {
        firstName: card?.firstName || live?.firstName || '',
        lastName: card?.lastName || live?.lastName || ''
      };
    },
    findTeamLogo(card) {
      if(isTopps69(card))return card.teamLogo||'';
      if (vintage1968(card) && archive1968?.locked) return archive1968.cards.find(c=>c.id===baseCardId(card))?.teamLogo || card.teamLogo || '';
      if (card?.type === 'team-season') {
        return teamSeasonById.get(card.id)?.logo || card.teamLogo || '';
      }
      if (card?.type === 'underground-player') return undergroundById.get(baseCardId(card))?.logo || card.teamLogo || '';
      if (card?.type === 'topps-player' || card?.type === 'topps-uniform') {
        return toppsById.get(baseCardId(card))?.logo || card.teamLogo || '';
      }
      const player = poolByPid.get(card.pid);
      return card.teamLogo || teamLogos.get(card.team) ||
        (player?.team === card.team ? player.teamLogo : '') || '';
    },
    get status() {
      return {
        hasFile: !!currentFile, loading: scanning,
        ready: collectionLoaded, poolSize: pool.length,
        topps69PoolSize:topps69Pool.length,topps69UniformPoolSize:topps69Pool.filter(c=>c.type==='topps-1969-uniform').length,topps69Available:topps69Visible(),
        topps69PackReady:!!poolFile&&poolFile===currentFile&&activeSeason!==null&&activeSeason>=1969&&topps69Pool.length>0,
        toppsPoolSize: toppsById.size, backgroundTestPoolSize: backgroundTestPool.length,
        undergroundPoolSize: undergroundBasePool.length,
        undergroundNicknamePoolSize: undergroundNicknamePool.length,
        season: activeSeason, archive1968Locked:archive1968?.locked === true,
        problem, savedOK, packs, merging: mergingCollection,
        deletingCards, trading,
        unique: [...collection.values()].filter(c => c.count > 0).length,
        count: [...collection.values()].reduce((n, card) => n + card.count, 0)
      };
    },
    get items() { return [...collection.values()].filter(c => c.count > 0); }
  });
  window.DBLCardEngine = api;
  hub.subscribe(({file}) => received(file));
  received(hub.getCurrentFile?.() || null);
})();