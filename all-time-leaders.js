(() => {
  const SAVED_LEADERS_KEY = 'dbl-logo-all-time-leaders:v5';
  const LEADER_LIMIT = 10;
  const UNKNOWN_POSITION = 'UNK';
  const STAT_DEFINITIONS = [
    { key: 'totalSeasons', title: 'Total Seasons', valueLabel: 'Seasons' },
    { key: 'peakRating', title: 'Peak Rating', valueLabel: 'OVR', qualification: 'Highest recorded overall rating' },
    { key: 'careerEarnings', title: 'Career Earnings', valueLabel: 'Earnings', currency: true, qualification: 'Full signed contract values · nominal dollars' },
    { key: 'gp', title: 'Games Played', valueLabel: 'GP' },
    { key: 'playoffWins', title: 'Playoff Wins', valueLabel: 'Wins', qualification: 'Team wins in playoff seasons played (season-based credit)' },
    { key: 'pts', title: 'Points', valueLabel: 'PTS' },
    { key: 'trb', title: 'Rebounds', valueLabel: 'REB' },
    { key: 'ast', title: 'Assists', valueLabel: 'AST' },
    { key: 'astTovRatio', title: 'Assist / Turnover Ratio', valueLabel: 'AST/TOV', decimals: 2, qualification: '500+ assists in seasons with turnover data' },
    { key: 'trueShootingPct', title: 'True Shooting Percentage', valueLabel: 'TS%', decimals: 1, suffix: '%', qualification: '1,000+ true shooting attempts' },
    { key: 'stl', title: 'Steals', valueLabel: 'STL' },
    { key: 'blk', title: 'Blocks', valueLabel: 'BLK' },
    { key: 'tp', title: '3-Pointers Made', valueLabel: '3PM' },
    { key: 'fg', title: 'Field Goals Made', valueLabel: 'FGM' },
    { key: 'ft', title: 'Free Throws Made', valueLabel: 'FTM' },
    { key: 'wsEwaAvg', title: 'WS / EWA Average', valueLabel: 'WS/EWA AVG', decimals: 1 },
    { key: 'gmsc', title: 'Game Score', valueLabel: 'GmSc' },
    { key: 'tov', title: 'Turnovers', valueLabel: 'TOV' },
    { key: 'pf', title: 'Fouls', valueLabel: 'PF' },
  ];

  const tabBtn = document.getElementById('allTimeLeadersTabBtn');
  const panel = document.getElementById('allTimeLeadersPanel');
  const wrap = document.getElementById('allTimeLeadersWrap');
  const fileInput = document.getElementById('leagueFile');
  const fileHub = window.DBLLeagueFileHub;
  const clearBtn = document.getElementById('clearLeagueFileBtn');
  const statusMessage = document.getElementById('statusMessage');

  if (!tabBtn || !panel || !wrap) return;

  const otherPanelIds = [
    'logosPanel',
    'colorSchemesPanel',
    'bannersPanel',
    'uniformsPanel',
    'rankingsPanel',
    'hallOfFamePanel',
    'recordsPanel',
  ];
  const otherTabIds = [
    'logosTabBtn',
    'colorSchemesTabBtn',
    'bannersTabBtn',
    'uniformsTabBtn',
    'rankingsTabBtn',
    'hallOfFameTabBtn',
    'recordsTabBtn',
  ];

  let leaders = loadSavedLeaders();
  let pendingLeagueFile = null;
  let pendingFileVersion = 0;
  let processingVersion = 0;

  renderLeaders(leaders);

  tabBtn.addEventListener('click', () => {
    activateLeadersTab();
    // Saved/current leader cards are already mounted. Loading a new league
    // still refreshes them through refreshPendingFileWhenReady().
    refreshPendingFileWhenReady();
  });

  for (const tabId of otherTabIds) {
    document.getElementById(tabId)?.addEventListener('click', deactivateLeadersTab);
  }

  const acceptLeagueFile = (file) => {
    if (!file || pendingLeagueFile === file) return;

    // The main app already performs a full read/decompression/parse. Defer this
    // second pass so large mobile league files are never processed concurrently.
    pendingLeagueFile = file;
    pendingFileVersion += 1;

    if (!panel.hidden) {
      refreshPendingFileWhenReady();
    }
  };

  if (fileHub) {
    fileHub.subscribe(({ file }) => acceptLeagueFile(file));
  } else {
    fileInput?.addEventListener('change', (event) => {
      const [file] = event.target.files || [];
      acceptLeagueFile(file);
    });
  }

  clearBtn?.addEventListener('click', () => {
    leaders = null;
    pendingLeagueFile = null;
    pendingFileVersion += 1;
    try {
      localStorage.removeItem(SAVED_LEADERS_KEY);
    } catch (error) {
      console.warn('Could not clear saved all-time leaders.', error);
    }
    renderLeaders(null);
  });

  function activateLeadersTab() {
    for (const panelId of otherPanelIds) {
      const otherPanel = document.getElementById(panelId);
      if (otherPanel) otherPanel.hidden = true;
    }

    document.querySelectorAll('.tab-btn').forEach((button) => {
      button.classList.remove('active');
      button.setAttribute('aria-selected', 'false');
    });

    panel.hidden = false;
    tabBtn.classList.add('active');
    tabBtn.setAttribute('aria-selected', 'true');
  }

  function deactivateLeadersTab() {
    panel.hidden = true;
    tabBtn.classList.remove('active');
    tabBtn.setAttribute('aria-selected', 'false');
  }

  async function refreshPendingFileWhenReady() {
    if (!pendingLeagueFile) return;

    const file = pendingLeagueFile;
    const version = pendingFileVersion;
    if (processingVersion === version) return;
    processingVersion = version;

    try {
      await waitForMainLeagueLoad(file.name, version);
      if (version !== pendingFileVersion || file !== pendingLeagueFile) return;

      showLoadingState();
      // Give the browser a chance to reclaim the main parser's temporary memory.
      await delay(250);
      const league = JSON.parse(await readLeagueFile(file));
      if (version !== pendingFileVersion || file !== pendingLeagueFile) return;

      leaders = buildAllTimeLeaders(league);
      saveLeaders(file.name, leaders);
      pendingLeagueFile = null;
      renderLeaders(leaders);
    } catch (error) {
      console.warn('Could not build all-time player leaders.', error);
      if (!leaders) {
        renderLeaders(null, 'Could not read career player statistics from that league file.');
      } else {
        renderLeaders(leaders);
      }
    } finally {
      if (processingVersion === version) processingVersion = 0;
    }
  }

  async function waitForMainLeagueLoad(fileName, version) {
    if (!statusMessage) return;

    const loadedText = `Loaded ${fileName}.`;
    const startedAt = Date.now();
    const timeoutMs = 60000;

    while (version === pendingFileVersion && Date.now() - startedAt < timeoutMs) {
      const text = statusMessage.textContent || '';
      const isLoading = text.startsWith('Loading ');
      const isLoaded = text.includes(loadedText);
      const isError = statusMessage.classList.contains('error');

      if (isLoaded || isError || !isLoading) return;
      await delay(100);
    }
  }

  function delay(milliseconds) {
    return new Promise((resolve) => window.setTimeout(resolve, milliseconds));
  }

  function showLoadingState() {
    wrap.className = 'all-time-leaders-wrap empty-state';
    const empty = document.createElement('div');
    empty.className = 'empty-copy';
    const message = document.createElement('p');
    message.textContent = 'Calculating career leaders...';
    empty.appendChild(message);
    wrap.replaceChildren(empty);
  }

  async function readLeagueFile(file) {
    const bytes = new Uint8Array(await file.arrayBuffer());
    const isGzip = file.name.toLowerCase().endsWith('.gz')
      || (bytes[0] === 0x1f && bytes[1] === 0x8b);

    if (isGzip) {
      if (!window.pako) throw new Error('Gzip support did not load.');
      return window.pako.ungzip(bytes, { to: 'string' });
    }

    return new TextDecoder().decode(bytes);
  }

  function buildAllTimeLeaders(league) {
    const playersByKey = new Map();
    const playoffWinsByTeam = buildPlayoffWinsByTeam(league);
    const leagueYear = recordedNumber(league.gameAttributes?.season);
    const earningsByPlayer = new Map();

    for (const players of getLeaguePlayerCollections(league)) {
      for (const player of players) {
        const summary = buildCareerSummary(player, playoffWinsByTeam, leagueYear);
        const earnings = careerEarnings(player, leagueYear);
        if (earnings !== null && earnings > 0) {
          const key = getPlayerKey(player, getPlayerName(player));
          const entry = {
            pid: readOptionalNumber(player?.pid), name: getPlayerName(player),
            pos: getPlayerPosition(player), imgURL: normalizeImageUrl(player?.imgURL),
            careerStart: summary?.careerStart ?? null, careerEnd: summary?.careerEnd ?? null,
            gp: summary?.gp ?? 0, careerEarnings: earnings,
          };
          // Prefer the primary players collection. Never sum duplicate records.
          const old = earningsByPlayer.get(key);
          if (!old) earningsByPlayer.set(key, entry);
          else if (entry.gp > old.gp) earningsByPlayer.set(key, {
            ...entry, careerEarnings: old.careerEarnings,
            imgURL: entry.imgURL || old.imgURL,
          });
        }
        if (!summary || summary.gp <= 0) continue;

        const key = getPlayerKey(player, summary.name);
        const existing = playersByKey.get(key);
        if (!existing) {
          playersByKey.set(key, summary);
          continue;
        }

        const preferred = comparePlayerVersions(summary, existing) < 0 ? summary : existing;
        const alternate = preferred === summary ? existing : summary;
        playersByKey.set(key, {
          ...preferred,
          ...(alternate.peakRating > preferred.peakRating || (alternate.peakRating === preferred.peakRating && alternate.peakRatingYear != null && (preferred.peakRatingYear == null || alternate.peakRatingYear < preferred.peakRatingYear)) ? {peakRating: alternate.peakRating, peakRatingYear: alternate.peakRatingYear} : {}),
          pos: choosePlayerPosition(preferred.pos, alternate.pos),
          imgURL: preferred.imgURL || alternate.imgURL || '',
        });
      }
    }

    const players = Array.from(playersByKey.values());
    const result = {};

    for (const stat of STAT_DEFINITIONS) {
      const eligiblePlayers = stat.key === 'careerEarnings' ? Array.from(earningsByPlayer.values()) : players;
      result[stat.key] = eligiblePlayers
        .filter((player) => Number.isFinite(player[stat.key]) && player[stat.key] > 0)
        .sort((a, b) => compareCareerLeaders(a, b, stat.key))
        .slice(0, LEADER_LIMIT)
        .map((player) => ({
          pid: player.pid,
          name: player.name,
          pos: normalizePlayerPosition(player.pos) || UNKNOWN_POSITION,
          imgURL: player.imgURL,
          careerStart: player.careerStart,
          careerEnd: player.careerEnd,
          gp: player.gp,
          value: player[stat.key],
          ...(stat.key === 'peakRating' ? {peakRatingYear: player.peakRatingYear} : {}),
        }));
    }

    return result;
  }

  function getLeaguePlayerCollections(league = {}) {
    return [
      league.players,
      league.retiredPlayers,
      league.releasedPlayers,
      league.freeAgents,
    ].filter(Array.isArray);
  }

  function recordedNumber(value) {
    if (value == null || value === '' || typeof value === 'boolean') return null;
    const number = Number(value);
    return Number.isFinite(number) ? number : null;
  }

  function careerEarnings(player, leagueYear) {
    return window.DBLCareerEarnings.total(player, leagueYear);
  }

  function buildPlayoffWinsByTeam(league) {
    const wins = new Map();
    const valid = value => value != null && value !== '' && Number.isInteger(Number(value)) && Number(value) >= 0;
    const put = (tid,season,value) => {
      if (valid(tid) && valid(season) && valid(value))
        wins.set(Number(tid)+'|'+Number(season),Number(value));
    };
    for (const team of Array.isArray(league.teams) ? league.teams : []) {
      for (const row of Array.isArray(team.seasons) ? team.seasons : [])
        put(team.tid,row.season,row.playoffWins ?? row.playoffWon);
      for (const row of Array.isArray(team.stats) ? team.stats : [])
        if (row.playoffs) put(team.tid,row.season,row.won ?? row.wins);
    }
    for (const row of Array.isArray(league.teamStats) ? league.teamStats : [])
      if (row.playoffs) put(row.tid,row.season,row.won ?? row.wins);
    // Completed series are another source when team statistics omit wins.
    const seriesWins = new Map();
    for (const season of Array.isArray(league.playoffSeries) ? league.playoffSeries : []) {
      if (!valid(season.season)) continue;
      for (const round of Array.isArray(season.series) ? season.series : [])
        for (const matchup of Array.isArray(round) ? round : [])
          for (const side of [matchup?.home,matchup?.away]) {
            if (!side || !valid(side.tid) || !valid(side.won)) continue;
            const key=Number(side.tid)+'|'+Number(season.season);
            seriesWins.set(key,(seriesWins.get(key)||0)+Number(side.won));
          }
    }
    for (const [key,value] of seriesWins) if (!wins.has(key)) wins.set(key,value);
    return wins;
  }
  function careerPlayoffWins(player, wins) {
    const seen = new Set();
    let total = 0;
    for (const row of Array.isArray(player?.stats) ? player.stats : []) {
      if (!row?.playoffs || !(Number(row.gp)>0) || row.tid==null || row.season==null ||
          !Number.isInteger(Number(row.tid)) || Number(row.tid)<0 ||
          !Number.isInteger(Number(row.season))) continue;
      const key=Number(row.tid)+'|'+Number(row.season);
      if (seen.has(key)) continue;
      seen.add(key);
      total += wins.get(key) || 0;
    }
    return total;
  }
  function peakOverall(player, leagueYear) {
    let peakRating = null, peakRatingYear = null;
    for (const row of Array.isArray(player?.ratings) ? player.ratings : []) {
      const value = recordedNumber(row?.ovr), year = recordedNumber(row?.season);
      if (value === null || value < 0 || value > 100 || !Number.isInteger(year) ||
          (Number.isInteger(leagueYear) && year > leagueYear)) continue;
      if (peakRating === null || value > peakRating || (value === peakRating && year < peakRatingYear)) {
        peakRating = value;
        peakRatingYear = year;
      }
    }
    return {peakRating, peakRatingYear};
  }

  function buildCareerSummary(player, playoffWinsByTeam, leagueYear) {
    const regularStats = (Array.isArray(player?.stats) ? player.stats : [])
      .filter((row) => !row?.playoffs && Number(row?.gp) > 0);

    if (!regularStats.length) return null;

    const seasons = regularStats
      .map((row) => row?.season == null || row.season === '' ? NaN : Number(row.season))
      .filter(Number.isInteger);

    return {
      pid: readOptionalNumber(player?.pid),
      name: getPlayerName(player),
      pos: getPlayerPosition(player),
      imgURL: normalizeImageUrl(player?.imgURL),
      totalSeasons: new Set(seasons).size,
      ...peakOverall(player, leagueYear),
      playoffWins: careerPlayoffWins(player, playoffWinsByTeam),
      ...careerEfficiency(regularStats),
      careerStart: seasons.length ? Math.min(...seasons) : null,
      careerEnd: seasons.length ? Math.max(...seasons) : null,
      gp: sumStat(regularStats, 'gp'),
      pts: sumStat(regularStats, 'pts'),
      trb: sumStat(regularStats, 'trb'),
      ast: sumStat(regularStats, 'ast'),
      stl: sumStat(regularStats, 'stl'),
      blk: sumStat(regularStats, 'blk'),
      tp: sumStat(regularStats, 'tp'),
      fg: sumStat(regularStats, 'fg'),
      ft: sumStat(regularStats, 'ft'),
      wsEwaAvg: averageStatTotals(regularStats, 'ws', 'ewa'),
      gmsc: sumGameScore(regularStats),
      tov: sumStat(regularStats, 'tov'),
      pf: sumStat(regularStats, 'pf'),
      sourceRows: regularStats.length,
    };
  }

  function getPlayerPosition(player = {}) {
    const counts = new Map();
    const latestByPosition = new Map();
    const ratings = Array.isArray(player?.ratings) ? player.ratings : [];

    ratings.forEach((rating, index) => {
      const position = normalizePlayerPosition(rating?.pos || rating?.position);
      if (!position) return;

      counts.set(position, (counts.get(position) || 0) + 1);

      const season = Number(rating?.season);
      const normalizedSeason = Number.isFinite(season) ? season : -Infinity;
      const previous = latestByPosition.get(position);
      if (
        !previous
        || normalizedSeason > previous.season
        || (normalizedSeason === previous.season && index > previous.index)
      ) {
        latestByPosition.set(position, { season: normalizedSeason, index });
      }
    });

    let mostFrequentPosition = '';
    let mostFrequentCount = -1;
    let mostRecentSeason = -Infinity;
    let mostRecentIndex = -1;

    for (const [position, count] of counts.entries()) {
      const latest = latestByPosition.get(position) || { season: -Infinity, index: -1 };
      if (
        count > mostFrequentCount
        || (count === mostFrequentCount && latest.season > mostRecentSeason)
        || (
          count === mostFrequentCount
          && latest.season === mostRecentSeason
          && latest.index > mostRecentIndex
        )
      ) {
        mostFrequentPosition = position;
        mostFrequentCount = count;
        mostRecentSeason = latest.season;
        mostRecentIndex = latest.index;
      }
    }

    if (mostFrequentPosition) return mostFrequentPosition;

    const directPosition = normalizePlayerPosition(player?.pos || player?.position);
    if (directPosition) return directPosition;

    const draftPosition = normalizePlayerPosition(player?.draft?.pos || player?.draft?.position);
    return draftPosition || UNKNOWN_POSITION;
  }

  function choosePlayerPosition(primary, secondary) {
    const first = normalizePlayerPosition(primary);
    if (first && first !== UNKNOWN_POSITION) return first;
    const second = normalizePlayerPosition(secondary);
    if (second && second !== UNKNOWN_POSITION) return second;
    return first || second || UNKNOWN_POSITION;
  }

  function normalizePlayerPosition(value) {
    if (typeof value !== 'string') return '';
    const position = value.trim().toUpperCase();
    return position || '';
  }

  // Use career totals rather than averaging individual season percentages.
  // Historical seasons without recorded turnovers must not inflate AST/TOV.
  function careerEfficiency(rows) {
    const recorded = (row,key) => row?.[key] != null && row[key] !== '' &&
      Number.isFinite(Number(row[key])) && Number(row[key]) >= 0;
    const turnoverRows = rows.filter(row=>recorded(row,'ast') && recorded(row,'tov'));
    const assists = sumStat(turnoverRows,'ast');
    const turnovers = sumStat(turnoverRows,'tov');
    const shootingRows = rows.filter(row=>['pts','fga','fta'].every(key=>recorded(row,key)));
    const attempts = sumStat(shootingRows,'fga') + .44 * sumStat(shootingRows,'fta');
    return {
      astTovRatio: assists >= 500 && turnovers > 0 ? assists / turnovers : null,
      trueShootingPct: attempts >= 1000 ? 100 * sumStat(shootingRows,'pts') / (2 * attempts) : null,
    };
  }

  function sumStat(rows, stat) {
    let total = 0;
    for (const row of rows) {
      let value = Number(row?.[stat]);

      if (!Number.isFinite(value) && stat === 'trb') {
        const orb = Number(row?.orb);
        const drb = Number(row?.drb);
        if (Number.isFinite(orb) || Number.isFinite(drb)) {
          value = (Number.isFinite(orb) ? orb : 0) + (Number.isFinite(drb) ? drb : 0);
        }
      }

      if (!Number.isFinite(value) && stat === 'ws') {
        const ows = Number(row?.ows);
        const dws = Number(row?.dws);
        if (Number.isFinite(ows) || Number.isFinite(dws)) {
          value = (Number.isFinite(ows) ? ows : 0) + (Number.isFinite(dws) ? dws : 0);
        }
      }

      if (Number.isFinite(value)) total += value;
    }
    return total;
  }

  function averageStatTotals(rows, firstStat, secondStat) {
    return (sumStat(rows, firstStat) + sumStat(rows, secondStat)) / 2;
  }

  function sumGameScore(rows) {
    let total = 0;

    for (const row of rows) {
      const stored = Number(row?.gmsc);
      if (Number.isFinite(stored)) {
        total += stored;
        continue;
      }

      const pts = Number(row?.pts);
      const fg = Number(row?.fg);
      const fga = Number(row?.fga);
      const ft = Number(row?.ft);
      const fta = Number(row?.fta);
      const orb = Number(row?.orb);
      const drb = Number(row?.drb);
      const stl = Number(row?.stl);
      const ast = Number(row?.ast);
      const blk = Number(row?.blk);
      const pf = Number(row?.pf);
      const tov = Number(row?.tov);

      const values = [pts, fg, fga, ft, fta, orb, drb, stl, ast, blk, pf, tov];
      if (!values.some(Number.isFinite)) continue;

      total += (Number.isFinite(pts) ? pts : 0)
        + 0.4 * (Number.isFinite(fg) ? fg : 0)
        - 0.7 * (Number.isFinite(fga) ? fga : 0)
        - 0.4 * (
          (Number.isFinite(fta) ? fta : 0)
          - (Number.isFinite(ft) ? ft : 0)
        )
        + 0.7 * (Number.isFinite(orb) ? orb : 0)
        + 0.3 * (Number.isFinite(drb) ? drb : 0)
        + (Number.isFinite(stl) ? stl : 0)
        + 0.7 * (Number.isFinite(ast) ? ast : 0)
        + 0.7 * (Number.isFinite(blk) ? blk : 0)
        - 0.4 * (Number.isFinite(pf) ? pf : 0)
        - (Number.isFinite(tov) ? tov : 0);
    }

    return total;
  }

  function getPlayerKey(player, name) {
    const pid = readOptionalNumber(player?.pid);
    if (pid !== null) return `pid:${pid}`;
    const bornYear = readOptionalNumber(player?.born?.year);
    return `name:${name}:${bornYear ?? ''}`;
  }

  function comparePlayerVersions(a, b) {
    if (b.gp !== a.gp) return b.gp - a.gp;
    if (b.pts !== a.pts) return b.pts - a.pts;
    return b.sourceRows - a.sourceRows;
  }

  function compareCareerLeaders(a, b, stat) {
    const valueDifference = b[stat] - a[stat];
    if (valueDifference !== 0) return valueDifference;
    if (b.gp !== a.gp) return b.gp - a.gp;
    return a.name.localeCompare(b.name);
  }

  function getPlayerName(player = {}) {
    const directName = typeof player.name === 'string' ? player.name.trim() : '';
    if (directName) return directName;

    const firstName = typeof player.firstName === 'string' ? player.firstName.trim() : '';
    const lastName = typeof player.lastName === 'string' ? player.lastName.trim() : '';
    return `${firstName} ${lastName}`.trim() || 'Unknown Player';
  }

  function normalizeImageUrl(value) {
    return typeof value === 'string' ? value.trim() : '';
  }

  function readOptionalNumber(value) {
    const number = Number(value);
    return Number.isFinite(number) ? number : null;
  }

  function saveLeaders(fileName, data) {
    try {
      localStorage.setItem(SAVED_LEADERS_KEY, JSON.stringify({
        fileName,
        savedAt: new Date().toISOString(),
        leaders: data,
      }));
    } catch (error) {
      console.warn('Could not save all-time leaders.', error);
    }
  }

  function loadSavedLeaders() {
    try {
      const raw = localStorage.getItem(SAVED_LEADERS_KEY);
      if (!raw) return null;
      const parsed = JSON.parse(raw);
      return normalizeSavedLeaders(parsed?.leaders);
    } catch (error) {
      console.warn('Could not restore saved all-time leaders.', error);
      return null;
    }
  }

  function normalizeSavedLeaders(saved) {
    if (!saved || typeof saved !== 'object' || Array.isArray(saved)) return null;
    const normalized = {};
    let hasAny = false;

    for (const stat of STAT_DEFINITIONS) {
      normalized[stat.key] = Array.isArray(saved[stat.key])
        ? saved[stat.key].slice(0, LEADER_LIMIT).map((entry) => ({
            ...entry,
            pos: normalizePlayerPosition(entry?.pos) || UNKNOWN_POSITION,
            imgURL: normalizeImageUrl(entry?.imgURL),
          }))
        : [];
      if (normalized[stat.key].length) hasAny = true;
    }

    return hasAny ? normalized : null;
  }

  function renderLeaders(data, errorMessage = '') {
    wrap.replaceChildren();

    if (!data) {
      wrap.className = 'all-time-leaders-wrap empty-state';
      const empty = document.createElement('div');
      empty.className = 'empty-copy';
      const message = document.createElement('p');
      message.textContent = errorMessage
        || 'Load or re-upload a league file to calculate career statistical leaders.';
      empty.appendChild(message);
      wrap.appendChild(empty);
      return;
    }

    wrap.className = 'all-time-leaders-wrap';

    const summary = document.createElement('div');
    summary.className = 'career-leader-summary-grid';

    for (const stat of STAT_DEFINITIONS) {
      const entries = data[stat.key] || [];
      summary.appendChild(buildLeaderSummaryTile(stat, entries[0] || null));
    }

    const grid = document.createElement('div');
    grid.className = 'career-leaders-grid';

    for (const stat of STAT_DEFINITIONS) {
      grid.appendChild(buildLeaderList(stat, data[stat.key] || []));
    }

    wrap.append(summary, grid);
  }

  function buildLeaderSummaryTile(stat, entry) {
    const tile = document.createElement('section');
    tile.className = 'career-leader-summary-tile';

    const label = document.createElement('span');
    label.className = 'career-leader-summary-label';
    label.textContent = stat.title;

    if (!entry) {
      const empty = document.createElement('span');
      empty.className = 'career-leader-summary-empty';
      empty.textContent = '—';
      tile.append(label, empty);
      return tile;
    }

    const photo = document.createElement('div');
    photo.className = 'career-leader-summary-photo';

    const imageURL = normalizeImageUrl(entry.imgURL);
    if (imageURL) {
      const image = document.createElement('img');
      image.src = imageURL;
      image.alt = '';
      image.loading = 'lazy';
      image.decoding = 'async';
      image.setAttribute('aria-hidden', 'true');
      image.addEventListener('error', () => {
        photo.classList.add('is-missing');
        image.remove();
      });
      photo.appendChild(image);
    } else {
      photo.classList.add('is-missing');
    }

    const value = document.createElement('strong');
    value.className = 'career-leader-summary-value';
    value.textContent = formatStatValue(entry.value, stat);
    value.title = stat.valueLabel;

    tile.append(label, photo, value);
    return tile;
  }

  function buildLeaderList(stat, entries) {
    const section = document.createElement('section');
    section.className = 'career-leader-card';

    const heading = document.createElement('div');
    heading.className = 'career-leader-heading';
    const title = document.createElement('h3');
    title.textContent = stat.title;
    const label = document.createElement('span');
    label.textContent = `Career ${stat.valueLabel}` + (stat.qualification ? ` · ${stat.qualification}` : '');
    heading.append(title, label);

    if (!entries.length) {
      const empty = document.createElement('p');
      empty.className = 'career-leader-empty';
      empty.textContent = 'No qualifying totals found.';
      section.append(heading, empty);
      return section;
    }

    const list = document.createElement('ol');
    list.className = 'career-leader-list';

    entries.forEach((entry, index) => {
      const item = document.createElement('li');
      item.className = 'career-leader-item';

      const rank = document.createElement('span');
      rank.className = 'career-leader-rank';
      rank.textContent = String(index + 1);

      const details = document.createElement('div');
      details.className = 'career-leader-details';

      const imageURL = normalizeImageUrl(entry?.imgURL);
      if (imageURL) {
        const photo = document.createElement('div');
        photo.className = 'record-player-photo';

        const image = document.createElement('img');
        image.src = imageURL;
        image.alt = '';
        image.loading = 'lazy';
        image.decoding = 'async';
        image.setAttribute('aria-hidden', 'true');
        image.addEventListener('error', () => {
          photo.remove();
          details.classList.remove('has-player-photo');
          item.classList.remove('has-player-photo');
        });

        photo.appendChild(image);
        details.appendChild(photo);
        details.classList.add('has-player-photo');
        item.classList.add('has-player-photo');
      }

      const name = document.createElement('strong');
      name.textContent = entry.name || 'Unknown Player';
      const meta = document.createElement('span');
      meta.textContent = buildCareerMeta(entry, stat);
      details.append(name, meta);

      const value = document.createElement('strong');
      value.className = 'career-leader-value';
      value.textContent = formatStatValue(entry.value, stat);
      value.title = stat.valueLabel;

      item.append(rank, details, value);
      list.appendChild(item);
    });

    section.append(heading, list);
    return section;
  }

  function buildCareerMeta(entry, stat = {}) {
    const parts = [normalizePlayerPosition(entry?.pos) || UNKNOWN_POSITION];
    if (Number.isFinite(entry.careerStart) && Number.isFinite(entry.careerEnd)) {
      parts.push(entry.careerStart === entry.careerEnd
        ? String(entry.careerStart)
        : `${entry.careerStart}-${entry.careerEnd}`);
    }
    if (stat.key === 'peakRating' && Number.isInteger(entry.peakRatingYear)) parts.push('Peak: ' + entry.peakRatingYear);
    if (stat.key !== 'gp' && Number.isFinite(entry.gp)) parts.push(`${formatCareerTotal(entry.gp)} GP`);
    return parts.join(' · ');
  }

  function formatStatValue(value, stat = {}) {
    const number = Number(value);
    if (!Number.isFinite(number)) return '0';

    if (stat.currency) return '$' + formatCareerTotal(number);
    const decimals = Number.isInteger(stat.decimals) ? Math.max(0, stat.decimals) : 0;
    if (decimals > 0) {
      return number.toLocaleString(undefined, {
        minimumFractionDigits: decimals,
        maximumFractionDigits: decimals,
      }) + (stat.suffix || '');
    }

    return formatCareerTotal(number);
  }

  function formatCareerTotal(value) {
    const number = Number(value);
    if (!Number.isFinite(number)) return '0';
    return Math.round(number).toLocaleString();
  }
})();