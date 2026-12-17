const fileInput = document.getElementById('leagueFile');
const leagueFileHub = window.DBLLeagueFileHub;
const statusMessage = document.getElementById('statusMessage');
const teamCountEl = document.getElementById('teamCount');
const yearRangeEl = document.getElementById('yearRange');
const cellCountEl = document.getElementById('cellCount');
const timelineWrap = document.getElementById('timelineWrap');
const mobileFullscreenBtn = document.getElementById('mobileFullscreenBtn');
const closeFullscreenBtn = document.getElementById('closeFullscreenBtn');
const activeTeamsOnlyToggle = document.getElementById('activeTeamsOnlyToggle');
const activeTeamsOnlyToggleFullscreen = document.getElementById('activeTeamsOnlyToggleFullscreen');
const smallLogosToggle = document.getElementById('smallLogosToggle');
const smallLogosToggleFullscreen = document.getElementById('smallLogosToggleFullscreen');
const teamSortModeSelect = document.getElementById('teamSortMode');
const timelineFullscreen = document.getElementById('timelineFullscreen');
const timelineFullscreenWrap = document.getElementById('timelineFullscreenWrap');
const SAVED_TIMELINE_KEY = 'dbl-logo-timeline:v1';
const SAVED_BANNERS_KEY = 'dbl-logo-banners:v1';
const SAVED_UNIFORMS_KEY = 'dbl-logo-uniforms:v1';
const SCORING_RECORD_LIMIT = 100;
const homeTabBtn = document.getElementById('homeTabBtn');
const homePanel = document.getElementById('homePanel');
const leagueControlsPanel = document.getElementById('leagueControlsPanel');
const logosTabBtn = document.getElementById('logosTabBtn');
const bannersTabBtn = document.getElementById('bannersTabBtn');
const uniformsTabBtn = document.getElementById('uniformsTabBtn');
const rankingsTabBtn = document.getElementById('rankingsTabBtn');
const hallOfFameTabBtn = document.getElementById('hallOfFameTabBtn');
const recordsTabBtn = document.getElementById('recordsTabBtn');
const logosPanel = document.getElementById('logosPanel');
const bannersPanel = document.getElementById('bannersPanel');
const uniformsPanel = document.getElementById('uniformsPanel');
const rankingsPanel = document.getElementById('rankingsPanel');
const hallOfFamePanel = document.getElementById('hallOfFamePanel');
const recordsPanel = document.getElementById('recordsPanel');
const bannersWrap = document.getElementById('bannersWrap');
const uniformsWrap = document.getElementById('uniformsWrap');
const rankingsWrap = document.getElementById('rankingsWrap');
const hallOfFameWrap = document.getElementById('hallOfFameWrap');
const hofDetailsViewBtn = document.getElementById('hofDetailsViewBtn');
const hofGalleryViewBtn = document.getElementById('hofGalleryViewBtn');
const hofSortSelect = document.getElementById('hofSortSelect');
const hofSortDirectionBtn = document.getElementById('hofSortDirectionBtn');
const recordsWrap = document.getElementById('recordsWrap');
const uniformYearSelect = document.getElementById('uniformYearSelect');
const importBannersBtn = document.getElementById('importBannersBtn');
const exportBannersBtn = document.getElementById('exportBannersBtn');
const bannerImportFile = document.getElementById('bannerImportFile');
const importUniformsBtn = document.getElementById('importUniformsBtn');
const exportUniformsBtn = document.getElementById('exportUniformsBtn');
const uniformImportFile = document.getElementById('uniformImportFile');
const clearLeagueFileBtn = document.getElementById('clearLeagueFileBtn');
let fullTimeline = null;
let currentTimeline = null;
let teamSortMode = 'tid';
let savedBannersByYear = loadSavedBanners();
let savedUniformsByYear = loadSavedUniforms();
let selectedUniformYear = null;
let isLeagueFileCleared = false;
let useSmallLogos = false;
let hallOfFameView = 'details';
let hallOfFameSortKey = 'goatScore';
let hallOfFameSortDirection = 'desc';
let leagueLoadVersion = 0;
// Retain the current timeline row nodes for sort and logo-size changes.
// A fresh league invalidates this cache to prevent outdated logos.
const timelineRenderCache = new WeakMap();
// On very large histories, keep the old rebuild behavior for filtering so
// detached rows cannot unnecessarily retain tens of thousands of DOM cells.
const MAX_RETAINED_TIMELINE_CELLS = 12000;
// Build large history grids when their tabs open, not while hidden.
const deferredHistoryViews = new Set();

restoreSavedTimeline();
setActiveTab('home');
// A successful restore already called setTimeline(), which rendered these
// views. Only draw empty states here when no saved timeline was restored.
if (!fullTimeline) {
  renderBanners(null);
  renderUniforms(null);
  renderRankings(null);
  renderHallOfFame(null);
  renderRecords(null);
}

homeTabBtn?.addEventListener('click', () => setActiveTab('home'));
logosTabBtn?.addEventListener('click', () => setActiveTab('logos'));
bannersTabBtn?.addEventListener('click', () => setActiveTab('banners'));
uniformsTabBtn?.addEventListener('click', () => setActiveTab('uniforms'));
rankingsTabBtn?.addEventListener('click', () => setActiveTab('rankings'));
hallOfFameTabBtn?.addEventListener('click', () => setActiveTab('hallOfFame'));
hofDetailsViewBtn?.addEventListener('click', () => setHallOfFameView('details'));
hofGalleryViewBtn?.addEventListener('click', () => setHallOfFameView('gallery'));
hofSortSelect?.addEventListener('change', () => {
  hallOfFameSortKey = HOF_SORT_DEFINITIONS[hofSortSelect.value]
    ? hofSortSelect.value
    : 'goatScore';
  hallOfFameSortDirection = HOF_SORT_DEFINITIONS[hallOfFameSortKey]?.defaultDirection || 'desc';
  updateHallOfFameSortControls();
  renderHallOfFame(fullTimeline);
});
hofSortDirectionBtn?.addEventListener('click', () => {
  hallOfFameSortDirection = hallOfFameSortDirection === 'asc' ? 'desc' : 'asc';
  updateHallOfFameSortControls();
  renderHallOfFame(fullTimeline);
});
recordsTabBtn?.addEventListener('click', () => setActiveTab('records'));
importBannersBtn?.addEventListener('click', () => bannerImportFile?.click());
bannerImportFile?.addEventListener('change', importBannerLinksFromFile);
exportBannersBtn?.addEventListener('click', exportBannerLinksToFile);
importUniformsBtn?.addEventListener('click', () => uniformImportFile?.click());
uniformImportFile?.addEventListener('change', importUniformLinksFromFile);
exportUniformsBtn?.addEventListener('click', exportUniformLinksToFile);
clearLeagueFileBtn?.addEventListener('click', clearLoadedLeagueFile);
uniformYearSelect?.addEventListener('change', () => {
  selectedUniformYear = Number(uniformYearSelect.value) || null;
  renderUniforms(fullTimeline);
});

async function loadLeagueFile(file, source = 'upload') {
  if (!file) return;

  const loadVersion = ++leagueLoadVersion;
  const fileName = typeof file.name === 'string' && file.name ? file.name : 'league file';
  setStatus(`${source === 'restore' ? 'Restoring' : 'Loading'} ${fileName}...`, 'info');

  try {
    // The large-file reader already parses team objects one at a time.
    // Pass them directly to the timeline builder rather than serializing
    // the team history to JSON only to immediately parse it again.
    const reader = window.DBLLeagueStream;
    const league = reader?.readInitialLeague && reader.isLargeFile(file)
      ? await reader.readInitialLeague(file)
      : JSON.parse(await readLeagueFile(file));
    if (loadVersion !== leagueLoadVersion) return;

    const timeline = buildTimelineData(league);
    if (loadVersion !== leagueLoadVersion) return;

    preserveDeferredViewsDuringRestore(timeline, fileName, source);

    isLeagueFileCleared = false;
    setTimeline(timeline);
    persistTimeline(fileName, timeline);
    setStatus(`Loaded ${fileName}.`, 'info');
  } catch (error) {
    if (loadVersion !== leagueLoadVersion) return;
    console.error(error);

    if (hasSavedTimeline() && fullTimeline) {
      setStatus(
        `Could not load ${fileName}. Keeping your currently saved timeline. ${error.message || ''}`.trim(),
        'error',
      );
    } else {
      timelineWrap.className = 'timeline-wrap empty-state';
      timelineWrap.innerHTML = '<div class="empty-copy"><p>Could not load that league file.</p></div>';
      resetStats();
      setStatus(error.message || 'Could not parse league file.', 'error');
    }
  }
}

if (leagueFileHub) {
  leagueFileHub.subscribe(({ file, source }) => {
    if (!file) return;

    // Let the rest of the synchronous scripts finish installing the large-file
    // reader before rebuilding from an IndexedDB-restored file.
    window.setTimeout(() => {
      void loadLeagueFile(file, source === 'restore' ? 'restore' : 'upload');
    }, 0);
  });
} else {
  fileInput.addEventListener('change', (event) => {
    const [file] = event.target.files || [];
    if (file) void loadLeagueFile(file, 'upload');
  });
}

mobileFullscreenBtn.addEventListener('click', () => {
  if (!currentTimeline || isLeagueFileCleared) return;
  timelineFullscreen.hidden = false;
  document.body.classList.add('fullscreen-open');
  renderFullscreenTimeline();
});

activeTeamsOnlyToggle.addEventListener('change', () => {
  setActiveTeamsOnlyEnabled(activeTeamsOnlyToggle.checked);
});

teamSortModeSelect?.addEventListener('change', () => {
  teamSortMode = teamSortModeSelect.value === 'tid' ? 'tid' : 'alpha';
  refreshLogoTimeline();
});

activeTeamsOnlyToggleFullscreen?.addEventListener('change', () => {
  setActiveTeamsOnlyEnabled(activeTeamsOnlyToggleFullscreen.checked);
});
smallLogosToggle?.addEventListener('change', () => {
  setUseSmallLogosEnabled(smallLogosToggle.checked);
});
smallLogosToggleFullscreen?.addEventListener('change', () => {
  setUseSmallLogosEnabled(smallLogosToggleFullscreen.checked);
});

closeFullscreenBtn.addEventListener('click', closeFullscreenTimeline);
timelineFullscreen.addEventListener('click', (event) => {
  if (event.target === timelineFullscreen) {
    closeFullscreenTimeline();
  }
});

document.addEventListener('keydown', (event) => {
  if (event.key === 'Escape' && !timelineFullscreen.hidden) {
    closeFullscreenTimeline();
  }
});


function clearLoadedLeagueFile() {
  leagueLoadVersion += 1;
  try {
    localStorage.removeItem(SAVED_TIMELINE_KEY);
  } catch (error) {
    console.warn('Could not clear saved timeline from localStorage.', error);
  }
  isLeagueFileCleared = true;
  currentTimeline = null;
  fullTimeline = null;
  timelineRenderCache.delete(timelineWrap);
  timelineRenderCache.delete(timelineFullscreenWrap);
  closeFullscreenTimeline();
  timelineWrap.className = 'timeline-wrap empty-state';
  timelineWrap.innerHTML = '<div class="empty-copy"><p>No league file loaded yet.</p></div>';
  resetStats();
  deferredHistoryViews.clear();
  renderBanners(null);
  renderUniforms(null);
  renderRankings(null);
  renderHallOfFame(null);
  renderRecords(null);
  if (fileInput) {
    fileInput.value = '';
  }
  setStatus('Cleared loaded league file and generated views. Banner and uniform links were not changed.', 'info');
}

function preserveDeferredViewsDuringRestore(timeline, fileName, source) {
  if (source !== 'restore' || !timeline || !fullTimeline) return;

  let savedFileName = '';
  try {
    const raw = localStorage.getItem(SAVED_TIMELINE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      savedFileName = typeof parsed?.fileName === 'string' ? parsed.fileName : '';
    }
  } catch (error) {
    console.warn('Could not inspect the saved timeline while restoring deferred views.', error);
  }

  if (!savedFileName || savedFileName !== fileName) return;

  const cachedHall = Array.isArray(fullTimeline.hallOfFamePlayers)
    ? fullTimeline.hallOfFamePlayers
    : [];
  const nextHall = Array.isArray(timeline.hallOfFamePlayers)
    ? timeline.hallOfFamePlayers
    : [];
  if (!nextHall.length && cachedHall.length) {
    timeline.hallOfFamePlayers = cachedHall;
  }

  const cachedRecords = normalizeScoringRecords(fullTimeline.scoringRecords);
  const nextRecords = normalizeScoringRecords(timeline.scoringRecords);
  if (!nextRecords.length && cachedRecords.length) {
    timeline.scoringRecords = cachedRecords;
  }
}

function setStatus(message, type = 'info') {
  statusMessage.textContent = message;
  statusMessage.className = `status-message ${type}`;
}

function resetStats() {
  teamCountEl.textContent = '—';
  yearRangeEl.textContent = '—';
  cellCountEl.textContent = '—';
}

function persistTimeline(fileName, timeline) {
  try {
    const snapshot = {
      fileName,
      savedAt: new Date().toISOString(),
      timeline: serializeTimeline(timeline),
    };
    localStorage.setItem(SAVED_TIMELINE_KEY, JSON.stringify(snapshot));
  } catch (error) {
    console.warn('Could not save timeline to localStorage.', error);
  }
}

function hasSavedTimeline() {
  try {
    return Boolean(localStorage.getItem(SAVED_TIMELINE_KEY));
  } catch (error) {
    console.warn('Could not check saved timeline in localStorage.', error);
    return false;
  }
}

function restoreSavedTimeline() {
  try {
    const raw = localStorage.getItem(SAVED_TIMELINE_KEY);
    if (!raw) return;

    const snapshot = JSON.parse(raw);
    const timeline = deserializeTimeline(snapshot?.timeline);
    if (!timeline) return;

    setTimeline(timeline);

    const savedStamp = snapshot.savedAt
      ? ` Last saved ${new Date(snapshot.savedAt).toLocaleString()}.`
      : '';
    const fileText = snapshot.fileName ? `Saved league: ${snapshot.fileName}.` : 'Restored saved league timeline.';
    setStatus(`${fileText} Upload a new league file to replace it.${savedStamp}`, 'info');
  } catch (error) {
    console.warn('Could not restore saved timeline from localStorage.', error);

    try {
      localStorage.removeItem(SAVED_TIMELINE_KEY);
    } catch (removeError) {
      console.warn('Could not clear saved timeline from localStorage.', removeError);
    }
  }
}

function serializeTimeline(timeline) {
  return {
    years: timeline.years,
    minYear: timeline.minYear,
    maxYear: timeline.maxYear,
    rows: timeline.rows.map((row) => ({
      tid: row.tid,
      latestLocation: row.latestLocation,
      firstSeason: row.firstSeason,
      lastSeason: row.lastSeason,
      active: typeof row.active === 'boolean' ? row.active : null,
      years: row.years,
      entriesByYear: Array.from(row.entriesByYear.entries()).map(([year, entry]) => [year, {
        year: entry.year,
        teamName: entry.teamName,
        region: entry.region,
        name: entry.name,
        primaryLogoURL: entry.primaryLogoURL,
        smallLogoURL: entry.smallLogoURL,
        fallbackLogoURL: entry.fallbackLogoURL,
      }]),
    })),
    rankings: Array.isArray(timeline.rankings) ? timeline.rankings : [],
    hallOfFamePlayers: Array.isArray(timeline.hallOfFamePlayers) ? timeline.hallOfFamePlayers : [],
    scoringRecords: normalizeScoringRecords(timeline.scoringRecords),
  };
}

function deserializeTimeline(snapshot) {
  if (!snapshot || !Array.isArray(snapshot.rows) || !Array.isArray(snapshot.years)) {
    return null;
  }

  return {
    years: snapshot.years,
    minYear: snapshot.minYear,
    maxYear: snapshot.maxYear,
    rankings: Array.isArray(snapshot.rankings) ? snapshot.rankings : [],
    hallOfFamePlayers: Array.isArray(snapshot.hallOfFamePlayers) ? snapshot.hallOfFamePlayers : [],
    scoringRecords: normalizeScoringRecords(snapshot.scoringRecords),
    rows: snapshot.rows.map((row) => ({
      tid: row.tid,
      latestLocation: row.latestLocation,
      firstSeason: row.firstSeason,
      lastSeason: row.lastSeason,
      active: typeof row.active === 'boolean' ? row.active : null,
      years: Array.isArray(row.years) ? row.years : [],
      entriesByYear: new Map(
        (Array.isArray(row.entriesByYear) ? row.entriesByYear : []).map(([year, entry]) => {
          const normalizedPrimary = normalizeLogoUrl(entry?.primaryLogoURL || entry?.logoURL || '');
          const normalizedSmall = normalizeLogoUrl(entry?.smallLogoURL || '');
          const normalizedFallback = normalizeLogoUrl(entry?.fallbackLogoURL || normalizedPrimary || normalizedSmall || '');
          return [year, {
            year,
            teamName: entry?.teamName || buildTeamSeasonName(entry?.region, entry?.name),
            region: entry?.region || '',
            name: entry?.name || '',
            primaryLogoURL: normalizedPrimary,
            smallLogoURL: normalizedSmall,
            fallbackLogoURL: normalizedFallback,
          }];
        }),
      ),
    })),
  };
}

async function readLeagueFile(file) {
  // Use the browser's streaming decompressor on supported devices. It avoids
  // allocating a second compressed-byte buffer and runs inflate natively.
  // Keep the pako path for older browsers and decompression failures.
  const head = new Uint8Array(await file.slice(0, 2).arrayBuffer());
  const isGzip = file.name.endsWith('.gz') || (head[0] === 0x1f && head[1] === 0x8b);

  if (isGzip && typeof DecompressionStream !== 'undefined'
    && typeof Response !== 'undefined' && typeof file.stream === 'function') {
    try {
      return await new Response(file.stream().pipeThrough(new DecompressionStream('gzip'))).text();
    } catch (error) {
      // Some browser builds advertise the API but cannot decode this file.
      // Retry the exact existing pako implementation below.
    }
  }

  if (!isGzip && typeof file.text === 'function') return file.text();

  const bytes = new Uint8Array(await file.arrayBuffer());
  if (isGzip) {
    if (!window.pako) throw new Error('Gzip support did not load.');
    return window.pako.ungzip(bytes, { to: 'string' });
  }
  return new TextDecoder().decode(bytes);
}

function buildTimelineData(league) {
  if (!league || !Array.isArray(league.teams)) {
    throw new Error('This file does not look like a valid league export.');
  }

  const statsByTidSeason = buildStatsByTidSeason(league.teamStats);
  const rows = league.teams
    .map((team) => normalizeTeamTimeline(team, statsByTidSeason))
    .filter((row) => row.years.length > 0)
    .sort((a, b) => a.firstSeason - b.firstSeason);

  if (!rows.length) {
    throw new Error('No team season history was found in this file.');
  }

  const minYear = Math.min(...rows.map((row) => row.firstSeason));
  const maxYear = Math.max(...rows.map((row) => row.lastSeason));
  const years = range(minYear, maxYear);
  const rankings = buildAllTimeTeamRankings(rows, statsByTidSeason);
  const scoringRecords = buildScoringRecords(league, rows);
  const hallOfFamePlayers = buildHallOfFamePlayers(league);

  return {
    years,
    rows,
    minYear,
    maxYear,
    rankings,
    hallOfFamePlayers,
    scoringRecords,
  };
}

function buildStatsByTidSeason(teamStats) {
  const statsByTidSeason = new Map();
  if (!Array.isArray(teamStats)) return statsByTidSeason;

  for (const stat of teamStats) {
    if (!Number.isFinite(stat?.tid) || !Number.isFinite(stat?.season)) continue;
    const key = buildTidSeasonKey(stat.tid, stat.season);
    const groupedStats = statsByTidSeason.get(key) || { regular: null, playoffs: null };
    if (stat.playoffs) {
      groupedStats.playoffs = stat;
    } else {
      groupedStats.regular = stat;
    }
    statsByTidSeason.set(key, groupedStats);
  }

  return statsByTidSeason;
}

function buildTidSeasonKey(tid, season) {
  return `${tid}:${season}`;
}

function normalizeTeamTimeline(team, statsByTidSeason = new Map()) {
  const seasons = Array.isArray(team.seasons)
    ? team.seasons
        .filter((season) => Number.isFinite(season?.season))
        .sort((a, b) => a.season - b.season)
    : [];

  const years = seasons.map((season) => season.season);
  const firstSeason = years.length ? years[0] : null;
  const lastSeason = years.length ? years[years.length - 1] : null;
  const latestSeason = seasons[seasons.length - 1] || {};
  const latestLocation = latestSeason.region || team.region || 'Unknown';

  const entriesByYear = new Map();
  let lastKnownLogo = null;

  for (const season of seasons) {
    const primaryLogoURL = normalizeLogoUrl(season.imgURL || team.imgURL || '');
    const smallLogoURL = normalizeLogoUrl(season.imgURLSmall || team.imgURLSmall || '');
    const fallbackLogo = primaryLogoURL || smallLogoURL;
    const seasonRegion = season.region || team.region || latestLocation;
    const seasonName = season.name || team.name || '';
    const teamName = buildTeamSeasonName(seasonRegion, seasonName);
    const stats = statsByTidSeason.get(buildTidSeasonKey(team.tid, season.season)) || {};
    if (fallbackLogo) {
      lastKnownLogo = fallbackLogo;
    }
    entriesByYear.set(season.season, {
      year: season.season,
      teamName,
      region: seasonRegion,
      name: seasonName,
      season,
      regularStats: stats.regular || null,
      playoffStats: stats.playoffs || null,
      primaryLogoURL: primaryLogoURL || '',
      smallLogoURL: smallLogoURL || '',
      fallbackLogoURL: fallbackLogo || lastKnownLogo || '',
    });
  }

  return {
    tid: team.tid,
    latestLocation,
    firstSeason,
    lastSeason,
    active: typeof team.disabled === 'boolean' ? !team.disabled : null,
    years,
    entriesByYear,
  };
}

function normalizeLogoUrl(url) {
  if (typeof url !== 'string') return '';
  const trimmed = url.trim();
  return trimmed;
}


function buildAllTimeTeamRankings(rows) {
  const rankings = [];
  const maxRoundsWonByYear = getMaxRoundsWonByYear(rows);
  for (const row of rows) {
    for (const [year, entry] of row.entriesByYear.entries()) {
      rankings.push(calculateTeamSeasonRanking(row, year, entry, maxRoundsWonByYear.get(year) || 0));
    }
  }

  return rankings.sort((a, b) => {
    if (b.finalScore !== a.finalScore) return b.finalScore - a.finalScore;
    if (b.regularSeasonScore !== a.regularSeasonScore) return b.regularSeasonScore - a.regularSeasonScore;
    if (b.playoffScore !== a.playoffScore) return b.playoffScore - a.playoffScore;
    return a.label.localeCompare(b.label);
  });
}

function getMaxRoundsWonByYear(rows) {
  const maxRoundsWonByYear = new Map();
  for (const row of rows) {
    for (const [year, entry] of row.entriesByYear.entries()) {
      const roundsWon = Number(entry?.season?.playoffRoundsWon ?? entry?.season?.roundsWon);
      if (!Number.isFinite(roundsWon) || roundsWon < 0) continue;
      maxRoundsWonByYear.set(year, Math.max(maxRoundsWonByYear.get(year) || 0, roundsWon));
    }
  }
  return maxRoundsWonByYear;
}

function calculateTeamSeasonRanking(row, year, entry, maxRoundsWon) {
  const season = entry.season || {};
  const regularStats = entry.regularStats || {};
  const playoffStats = entry.playoffStats || {};
  const regularWins = readNumber(season.won, regularStats.won, regularStats.wins);
  const regularLosses = readNumber(season.lost, regularStats.lost, regularStats.losses);
  const regularWinPct = calculateWinPct(regularWins, regularLosses);
  const regularNetRating = readNumber(
    regularStats.nrtg,
    regularStats.netRating,
    regularStats.netRtg,
    calculateRatingDiff(regularStats),
    season.nrtg,
    season.netRating,
  );
  const srs = readNumber(regularStats.srs, season.srs);
  const playoffWins = readNumber(playoffStats.won, playoffStats.wins, season.playoffWins, season.playoffWon);
  const playoffLosses = readNumber(playoffStats.lost, playoffStats.losses, season.playoffLosses, season.playoffLost);
  const playoffWinPct = calculateWinPct(playoffWins, playoffLosses);
  const playoffRoundsWon = Number(season.playoffRoundsWon ?? season.roundsWon);
  const hasKnownPlayoffRounds = Number.isFinite(playoffRoundsWon);
  const hasPlayoffAppearance = (hasKnownPlayoffRounds && playoffRoundsWon >= 0) || playoffWins + playoffLosses > 0;
  const playoffNetRating = readNumber(
    playoffStats.nrtg,
    playoffStats.netRating,
    playoffStats.netRtg,
    calculateRatingDiff(playoffStats),
    season.playoffNetRating,
  );
  const roundAdvancementScore = calculateRoundAdvancementScore(season, maxRoundsWon);
  const championshipBonus = isChampionSeason(season, maxRoundsWon) ? 100 : 0;
  const regularSeasonScore = (regularWinPct * 100 * 0.45)
    + ((50 + regularNetRating * 4) * 0.35)
    + ((50 + srs * 4) * 0.20);
  const playoffScore = hasPlayoffAppearance
    ? (playoffWinPct * 100 * 0.35)
      + ((50 + playoffNetRating * 4) * 0.35)
      + (roundAdvancementScore * 0.30)
    : 0;
  const finalScore = (regularSeasonScore * 0.57)
    + (playoffScore * 0.40)
    + (championshipBonus * 0.03);
  const logoURL = entry.primaryLogoURL || entry.smallLogoURL || entry.fallbackLogoURL || '';
  const teamName = entry.teamName || row.latestLocation || 'Unknown Team';

  return {
    tid: row.tid,
    year,
    teamName,
    label: `${year} ${teamName}`,
    logoURL,
    regularWins,
    regularLosses,
    regularWinPct,
    seasonFinish: buildSeasonFinish(season, maxRoundsWon, hasPlayoffAppearance),
    finalScore: clampScore(finalScore),
    regularSeasonScore: clampScore(regularSeasonScore),
    playoffScore: clampScore(playoffScore),
  };
}

function buildTeamSeasonName(region, name) {
  const cleanRegion = typeof region === 'string' ? region.trim() : '';
  const cleanName = typeof name === 'string' ? name.trim() : '';
  if (cleanRegion && cleanName) return `${cleanRegion} ${cleanName}`;
  return cleanRegion || cleanName || 'Unknown Team';
}

function readOptionalNumber(value) {
  const numberValue = Number(value);
  return Number.isFinite(numberValue) ? numberValue : null;
}

function readNumber(...values) {
  for (const value of values) {
    const numberValue = Number(value);
    if (Number.isFinite(numberValue)) return numberValue;
  }
  return 0;
}

function calculateWinPct(wins, losses) {
  const games = wins + losses;
  if (!games) return 0;
  return wins / games;
}

function calculateRatingDiff(stats = {}) {
  const offensiveRating = Number(stats.ortg ?? stats.offRating ?? stats.offRtg);
  const defensiveRating = Number(stats.drtg ?? stats.defRating ?? stats.defRtg);
  if (!Number.isFinite(offensiveRating) || !Number.isFinite(defensiveRating)) return undefined;
  return offensiveRating - defensiveRating;
}

function calculateRoundAdvancementScore(season = {}, maxRoundsWon = 0) {
  const roundsWon = readNumber(season.playoffRoundsWon, season.roundsWon);
  if (roundsWon < 0 || maxRoundsWon <= 0) return 0;
  return Math.min(100, (roundsWon / maxRoundsWon) * 100);
}

function isChampionSeason(season = {}, maxRoundsWon = 0) {
  const roundsWon = readNumber(season.playoffRoundsWon, season.roundsWon);
  return season.champ === true
    || season.champion === true
    || season.playoffFinish === 'champion'
    || (maxRoundsWon > 0 && roundsWon === maxRoundsWon);
}

function buildSeasonFinish(season = {}, maxRoundsWon = 0, hasPlayoffAppearance = false) {
  if (isChampionSeason(season, maxRoundsWon)) return 'Champion';

  const roundsWon = Number(season.playoffRoundsWon ?? season.roundsWon);
  if (!hasPlayoffAppearance || (Number.isFinite(roundsWon) && roundsWon < 0)) {
    return 'Missed Playoffs';
  }

  if (!Number.isFinite(roundsWon) || maxRoundsWon <= 0) {
    return 'Lost in Playoffs';
  }

  const roundsShort = maxRoundsWon - roundsWon;
  if (roundsShort === 1) return 'Lost Finals';
  if (roundsShort === 2) return 'Lost Semifinals';
  if (roundsShort === 3) return 'Lost Quarterfinals';
  if (roundsShort === 4) return 'Lost Round of 16';
  return 'Lost in Playoffs';
}

function clampScore(score) {
  if (!Number.isFinite(score)) return 0;
  return Math.max(0, Number(score.toFixed(2)));
}



const GOAT_WEIGHTED_BY_MINUTES = new Set([
  'per',
  'ws48',
  'astp',
  'blkp',
  'drbp',
  'orbp',
  'stlp',
  'trbp',
  'usgp',
  'drtg',
  'ortg',
  'obpm',
  'dbpm',
  'bpm',
  'pm100',
  'onOff100',
]);

const GOAT_AWARD_VARIABLES = {
  champ: 'Won Championship',
  allStar: 'All-Star',
  allStarMvp: 'All-Star MVP',
  mvp: 'Most Valuable Player',
  roy: 'Rookie of the Year',
  smoy: 'Sixth Man of the Year',
  dpoy: 'Defensive Player of the Year',
  mip: 'Most Improved Player',
  finalsMvp: 'Finals MVP',
  sfmvp: 'Semifinals MVP',
  allLeague1: 'First Team All-League',
  allLeague2: 'Second Team All-League',
  allLeague3: 'Third Team All-League',
  allDefensive1: 'First Team All-Defensive',
  allDefensive2: 'Second Team All-Defensive',
  allDefensive3: 'Third Team All-Defensive',
  allRookie: 'All-Rookie Team',
};

const HOF_AWARD_PRIORITY = [
  'Most Valuable Player',
  'Won Championship',
  'Finals MVP',
  'Semifinals MVP',
  'Defensive Player of the Year',
  'Rookie of the Year',
  'Sixth Man of the Year',
  'Most Improved Player',
  'All-Star MVP',
  'All-Star',
  'First Team All-League',
  'Second Team All-League',
  'Third Team All-League',
  'First Team All-Defensive',
  'Second Team All-Defensive',
  'Third Team All-Defensive',
  'All-Rookie Team',
  'Inducted into the Hall of Fame',
];


const HOF_SORT_DEFINITIONS = {
  goatScore: { label: 'GOAT score', defaultDirection: 'desc' },
  draftYear: { label: 'Year drafted', defaultDirection: 'asc', year: true },
  retiredYear: { label: 'Year retired', defaultDirection: 'asc', year: true },
  championships: { label: 'Championships', defaultDirection: 'desc' },
  mvps: { label: 'MVPs', defaultDirection: 'desc' },
  allStars: { label: 'All-Star selections', defaultDirection: 'desc' },
  allLeagueSelections: { label: 'All-League selections', defaultDirection: 'desc' },
  dpoys: { label: 'DPOYs', defaultDirection: 'desc' },
  allDefensiveSelections: { label: 'All-Defensive selections', defaultDirection: 'desc' },
  finalsMvps: { label: 'Finals MVPs', defaultDirection: 'desc' },
  pts36: { label: 'Points per 36', defaultDirection: 'desc' },
  pts: { label: 'Total points', defaultDirection: 'desc' },
  trb: { label: 'Total rebounds', defaultDirection: 'desc' },
  ast: { label: 'Total assists', defaultDirection: 'desc' },
  stl: { label: 'Total steals', defaultDirection: 'desc' },
  blk: { label: 'Total blocks', defaultDirection: 'desc' },
  yearsPlayed: { label: 'Years played', defaultDirection: 'desc' },
  gp: { label: 'Games played', defaultDirection: 'desc' },
  vorp: { label: 'VORP', defaultDirection: 'desc' },
  ewa: { label: 'EWA', defaultDirection: 'desc' },
  ws: { label: 'Win Shares', defaultDirection: 'desc' },
  ws48: { label: 'WS/48', defaultDirection: 'desc' },
  bpm: { label: 'BPM', defaultDirection: 'desc' },
  per: { label: 'PER', defaultDirection: 'desc' },
  ppg: { label: 'Points per game', defaultDirection: 'desc' },
};

function buildHallOfFamePlayers(league = {}) {
  const playersByPid = new Map();

  for (const players of getLeaguePlayerCollections(league)) {
    for (const player of players) {
      if (!player?.hof) continue;
      const pid = readOptionalNumber(player.pid);
      const key = pid === null
        ? `${getRosterPlayerName(player)}:${player?.born?.year ?? ''}`
        : String(pid);
      if (!playersByPid.has(key)) {
        playersByPid.set(key, player);
      }
    }
  }

  const goatFormula = typeof league?.gameAttributes?.goatFormula === 'string'
    ? league.gameAttributes.goatFormula.trim()
    : '';

  return Array.from(playersByPid.values())
    .map((player) => buildHallOfFamePlayerSummary(player, goatFormula))
    .sort((a, b) => {
      const aScore = Number.isFinite(a.goatScore) ? a.goatScore : -Infinity;
      const bScore = Number.isFinite(b.goatScore) ? b.goatScore : -Infinity;
      if (bScore !== aScore) return bScore - aScore;
      return a.name.localeCompare(b.name);
    });
}

function buildHallOfFamePlayerSummary(player, goatFormula) {
  const regularStats = (Array.isArray(player?.stats) ? player.stats : [])
    .filter((row) => !row?.playoffs && Number(row?.gp) > 0);
  const seasons = regularStats
    .map((row) => Number(row.season))
    .filter(Number.isFinite);
  const uniqueSeasons = new Set(seasons);
  const gp = sumHallOfFameStat(regularStats, 'gp');
  const min = sumHallOfFameStat(regularStats, 'min');
  const pts = sumHallOfFameStat(regularStats, 'pts');
  const trb = sumHallOfFameStat(regularStats, 'trb');
  const ast = sumHallOfFameStat(regularStats, 'ast');
  const stl = sumHallOfFameStat(regularStats, 'stl');
  const blk = sumHallOfFameStat(regularStats, 'blk');
  const awards = summarizeHallOfFameAwards(player?.awards);

  let goatScore = null;
  if (goatFormula) {
    try {
      goatScore = calculateCareerGoatScore(player, goatFormula);
    } catch (error) {
      console.warn(`Could not calculate GOAT score for ${getRosterPlayerName(player)}.`, error);
    }
  }

  const awardCount = (type) => awards
    .filter((award) => award.type === type)
    .reduce((total, award) => total + (Number(award.count) || 0), 0);
  const allLeagueSelections = [
    'First Team All-League',
    'Second Team All-League',
    'Third Team All-League',
  ].reduce((total, type) => total + awardCount(type), 0);
  const allDefensiveSelections = [
    'First Team All-Defensive',
    'Second Team All-Defensive',
    'Third Team All-Defensive',
  ].reduce((total, type) => total + awardCount(type), 0);

  return {
    pid: readOptionalNumber(player?.pid),
    name: getRosterPlayerName(player),
    pos: typeof player?.pos === 'string' ? player.pos : '',
    imgURL: normalizeLogoUrl(player?.imgURL || ''),
    draftYear: readOptionalNumber(player?.draft?.year ?? player?.draftYear),
    retiredYear: readOptionalNumber(player?.retiredYear ?? player?.retired?.year),
    careerStart: seasons.length ? Math.min(...seasons) : null,
    careerEnd: seasons.length ? Math.max(...seasons) : null,
    yearsPlayed: uniqueSeasons.size,
    gp,
    min,
    pts,
    trb,
    ast,
    stl,
    blk,
    ppg: gp > 0 ? pts / gp : 0,
    pts36: min > 0 ? (pts * 36) / min : 0,
    per: weightedHallOfFameAverage(regularStats, 'per'),
    ws48: weightedHallOfFameAverage(regularStats, 'ws48'),
    bpm: weightedHallOfFameAverage(regularStats, 'bpm'),
    vorp: sumHallOfFameStat(regularStats, 'vorp'),
    ewa: sumHallOfFameStat(regularStats, 'ewa'),
    ws: sumHallOfFameStat(regularStats, 'ws'),
    championships: awardCount('Won Championship'),
    mvps: awardCount('Most Valuable Player'),
    allStars: awardCount('All-Star'),
    allLeagueSelections,
    dpoys: awardCount('Defensive Player of the Year'),
    allDefensiveSelections,
    finalsMvps: awardCount('Finals MVP'),
    goatScore,
    awards,
  };
}

function sumHallOfFameStat(rows, stat) {
  return rows.reduce((total, row) => {
    const value = readGoatStatValue(row, stat);
    return total + (Number.isFinite(value) ? value : 0);
  }, 0);
}

function weightedHallOfFameAverage(rows, stat) {
  let weightedTotal = 0;
  let minutes = 0;

  for (const row of rows) {
    const value = readGoatStatValue(row, stat);
    const rowMinutes = Number(row?.min);
    if (!Number.isFinite(value) || !Number.isFinite(rowMinutes) || rowMinutes <= 0) continue;
    weightedTotal += value * rowMinutes;
    minutes += rowMinutes;
  }

  return minutes > 0 ? weightedTotal / minutes : 0;
}

function summarizeHallOfFameAwards(awards) {
  const grouped = new Map();
  for (const award of Array.isArray(awards) ? awards : []) {
    const type = typeof award?.type === 'string' ? award.type.trim() : '';
    if (!type) continue;
    const seasons = grouped.get(type) || [];
    const season = Number(award.season);
    if (Number.isFinite(season)) seasons.push(season);
    grouped.set(type, seasons);
  }

  const priority = new Map(HOF_AWARD_PRIORITY.map((type, index) => [type, index]));
  return Array.from(grouped.entries())
    .map(([type, seasons]) => ({
      type,
      count: seasons.length || 1,
      seasons: seasons.sort((a, b) => a - b),
    }))
    .sort((a, b) => {
      const aPriority = priority.has(a.type) ? priority.get(a.type) : Number.MAX_SAFE_INTEGER;
      const bPriority = priority.has(b.type) ? priority.get(b.type) : Number.MAX_SAFE_INTEGER;
      if (aPriority !== bPriority) return aPriority - bPriority;
      if (b.count !== a.count) return b.count - a.count;
      return a.type.localeCompare(b.type);
    });
}

function calculateCareerGoatScore(player, formula) {
  const variables = buildCareerGoatVariables(player, formula);
  return evaluateSafeArithmeticFormula(formula, variables);
}

function buildCareerGoatVariables(player, formula) {
  const statsRows = (Array.isArray(player?.stats) ? player.stats : [])
    .filter((row) => Number(row?.gp) !== 0);
  if (!statsRows.length) return {};

  const statNames = collectGoatStatNames(statsRows, formula);
  const variables = {};

  for (const stat of statNames) {
    const peak = `${stat}Peak`;
    const peakPerGame = `${stat}PeakPerGame`;
    const playoffs = `${stat}Playoffs`;
    variables[peak] = -Infinity;
    variables[peakPerGame] = -Infinity;
    variables[stat] = 0;
    variables[playoffs] = 0;

    const weightByMinutes = GOAT_WEIGHTED_BY_MINUTES.has(stat);
    let regularMinutes = 0;
    let playoffMinutes = 0;

    for (const row of statsRows) {
      const value = readGoatStatValue(row, stat);
      if (!Number.isFinite(value)) continue;
      const rowMinutes = Number.isFinite(Number(row.min)) ? Number(row.min) : 0;

      if (row.playoffs) {
        if (weightByMinutes) {
          variables[playoffs] += value * rowMinutes;
          playoffMinutes += rowMinutes;
        } else {
          variables[playoffs] += value;
        }
      } else {
        variables[peak] = Math.max(variables[peak], value);
        const rowGp = Number(row.gp);
        if (Number.isFinite(rowGp) && rowGp > 0) {
          variables[peakPerGame] = Math.max(variables[peakPerGame], value / rowGp);
        }

        if (weightByMinutes) {
          variables[stat] += value * rowMinutes;
          regularMinutes += rowMinutes;
        } else {
          variables[stat] += value;
        }
      }
    }

    if (weightByMinutes) {
      variables[stat] = regularMinutes > 0 ? variables[stat] / regularMinutes : 0;
      variables[playoffs] = playoffMinutes > 0 ? variables[playoffs] / playoffMinutes : 0;
    }
  }

  for (const stat of statNames) {
    const regularGp = Number(variables.gp) || 0;
    const playoffGp = Number(variables.gpPlayoffs) || 0;
    variables[`${stat}PerGame`] = regularGp > 0 ? variables[stat] / regularGp : 0;
    variables[`${stat}PlayoffsPerGame`] = playoffGp > 0
      ? variables[`${stat}Playoffs`] / playoffGp
      : 0;
  }

  const awards = Array.isArray(player?.awards) ? player.awards : [];
  for (const [shortName, fullName] of Object.entries(GOAT_AWARD_VARIABLES)) {
    variables[shortName] = awards.filter((award) => award?.type === fullName).length;
  }

  const seasons = new Set();
  for (const row of Array.isArray(player?.stats) ? player.stats : []) {
    if (Number(row?.min) > 0 || Number(row?.gp) > 0) {
      seasons.add(row.season);
    }
  }
  variables.numSeasons = seasons.size;

  if ((Number(variables.gp) || 0) < 30) {
    for (const stat of statNames) {
      variables[stat] = 0;
      variables[`${stat}PerGame`] = 0;
    }
  }
  if ((Number(variables.gpPlayoffs) || 0) < 15) {
    for (const stat of statNames) {
      variables[`${stat}Playoffs`] = 0;
      variables[`${stat}PlayoffsPerGame`] = 0;
    }
  }

  return variables;
}

function collectGoatStatNames(statsRows, formula) {
  const statNames = new Set(['gp', 'min', 'bpm', 'ws', 'trb']);
  const ignoredKeys = new Set(['season', 'tid', 'yearsWithTeam', 'playoffs', 'jerseyNumber']);

  for (const row of statsRows) {
    for (const [key, value] of Object.entries(row || {})) {
      if (!ignoredKeys.has(key) && Number.isFinite(value)) {
        statNames.add(key);
      }
    }
  }

  const awardVariables = new Set([...Object.keys(GOAT_AWARD_VARIABLES), 'numSeasons']);
  for (const identifier of collectFormulaIdentifiers(formula)) {
    if (awardVariables.has(identifier)) continue;
    let base = identifier;
    for (const suffix of ['PlayoffsPerGame', 'PeakPerGame', 'Playoffs', 'PerGame', 'Peak']) {
      if (base.endsWith(suffix)) {
        base = base.slice(0, -suffix.length);
        break;
      }
    }
    if (base) statNames.add(base);
  }

  return statNames;
}

function collectFormulaIdentifiers(formula) {
  return String(formula || '').match(/[A-Za-z_][A-Za-z0-9_]*/g) || [];
}

function readGoatStatValue(row, stat) {
  const direct = Number(row?.[stat]);
  if (Number.isFinite(direct)) return direct;

  if (stat === 'bpm') {
    const obpm = Number(row?.obpm);
    const dbpm = Number(row?.dbpm);
    if (Number.isFinite(obpm) || Number.isFinite(dbpm)) {
      return (Number.isFinite(obpm) ? obpm : 0) + (Number.isFinite(dbpm) ? dbpm : 0);
    }
  }

  if (stat === 'ws') {
    const ows = Number(row?.ows);
    const dws = Number(row?.dws);
    if (Number.isFinite(ows) || Number.isFinite(dws)) {
      return (Number.isFinite(ows) ? ows : 0) + (Number.isFinite(dws) ? dws : 0);
    }
  }

  if (stat === 'trb') {
    const orb = Number(row?.orb);
    const drb = Number(row?.drb);
    if (Number.isFinite(orb) || Number.isFinite(drb)) {
      return (Number.isFinite(orb) ? orb : 0) + (Number.isFinite(drb) ? drb : 0);
    }
  }

  return undefined;
}

function evaluateSafeArithmeticFormula(formula, variables = {}) {
  const source = String(formula || '').replace(/\s+/g, '');
  const tokens = source.match(/\d+(?:\.\d+)?(?:[eE][+-]?\d+)?|[A-Za-z_][A-Za-z0-9_]*|[()+\-*/]/g) || [];
  if (!source || tokens.join('') !== source) {
    throw new Error('The GOAT formula contains unsupported syntax.');
  }

  let index = 0;
  const peek = () => tokens[index];
  const take = () => tokens[index++];

  const parsePrimary = () => {
    const token = take();
    if (token === '(') {
      const value = parseExpression();
      if (take() !== ')') throw new Error('Unbalanced parentheses in GOAT formula.');
      return value;
    }
    if (/^\d/.test(token)) return Number(token);
    if (/^[A-Za-z_]/.test(token)) {
      const value = Number(variables[token]);
      return Number.isFinite(value) ? value : 0;
    }
    throw new Error(`Unexpected token in GOAT formula: ${token || 'end of formula'}`);
  };

  const parseUnary = () => {
    if (peek() === '+') {
      take();
      return parseUnary();
    }
    if (peek() === '-') {
      take();
      return -parseUnary();
    }
    return parsePrimary();
  };

  const parseTerm = () => {
    let value = parseUnary();
    while (peek() === '*' || peek() === '/') {
      const operator = take();
      const right = parseUnary();
      value = operator === '*' ? value * right : value / right;
    }
    return value;
  };

  const parseExpression = () => {
    let value = parseTerm();
    while (peek() === '+' || peek() === '-') {
      const operator = take();
      const right = parseTerm();
      value = operator === '+' ? value + right : value - right;
    }
    return value;
  };

  const result = parseExpression();
  if (index !== tokens.length) throw new Error('Could not fully parse the GOAT formula.');
  if (!Number.isFinite(result)) throw new Error('The GOAT formula did not return a finite number.');
  return result;
}

function buildScoringRecords(league, rows) {
  const records = [];
  const playerNameByPid = buildPlayerNameByPid(league);
  const teamNameByTidSeason = buildTeamNameByTidSeason(rows);

  if (!Array.isArray(league.games)) return records;

  for (const game of league.games) {
    const teamEntries = getGameTeamEntries(game);
    for (const teamEntry of teamEntries) {
      const players = Array.isArray(teamEntry?.players) ? teamEntry.players : [];
      for (const player of players) {
        const points = readPlayerPoints(player);
        if (!Number.isFinite(points)) continue;
        addScoringRecord(records, {
          points,
          playerName: getPlayerGameName(player, playerNameByPid),
          pid: readOptionalNumber(player?.pid),
          tid: Number.isFinite(teamEntry?.tid) ? teamEntry.tid : readOptionalNumber(player?.tid),
          teamName: getTeamGameName(teamEntry, game, teamNameByTidSeason),
          opponentName: getOpponentGameName(teamEntry, teamEntries, game, teamNameByTidSeason),
          season: readGameSeason(game),
          gameType: game?.playoffs ? 'Playoffs' : 'Regular season',
          gid: readGameId(game),
        });
      }
    }
  }

  return records;
}

function addScoringRecord(records, record) {
  if (records.length >= SCORING_RECORD_LIMIT && compareScoringRecords(record, records[records.length - 1]) >= 0) {
    return;
  }

  const insertIndex = records.findIndex((existingRecord) => compareScoringRecords(record, existingRecord) < 0);
  if (insertIndex === -1) {
    records.push(record);
  } else {
    records.splice(insertIndex, 0, record);
  }

  if (records.length > SCORING_RECORD_LIMIT) {
    records.length = SCORING_RECORD_LIMIT;
  }
}

function normalizeScoringRecords(records) {
  if (!Array.isArray(records)) return [];
  return records.slice().sort(compareScoringRecords).slice(0, SCORING_RECORD_LIMIT);
}

function compareScoringRecords(a = {}, b = {}) {
  const pointsDifference = (b.points || 0) - (a.points || 0);
  if (pointsDifference !== 0) return pointsDifference;

  const seasonDifference = (b.season || 0) - (a.season || 0);
  if (seasonDifference !== 0) return seasonDifference;

  return String(a.playerName || '').localeCompare(String(b.playerName || ''));
}

function buildPlayerNameByPid(leagueOrPlayers) {
  const playerNameByPid = new Map();
  const playerCollections = Array.isArray(leagueOrPlayers)
    ? [leagueOrPlayers]
    : getLeaguePlayerCollections(leagueOrPlayers);

  for (const players of playerCollections) {
    for (const player of players) {
      const pid = readOptionalNumber(player?.pid);
      if (pid === null) continue;
      const playerName = getRosterPlayerName(player);
      const existingName = playerNameByPid.get(pid);
      if (!existingName || existingName === 'Unknown Player' || playerName !== 'Unknown Player') {
        playerNameByPid.set(pid, playerName);
      }
    }
  }
  return playerNameByPid;
}

function getLeaguePlayerCollections(league = {}) {
  const playerCollectionKeys = [
    'players',
    'retiredPlayers',
    'releasedPlayers',
    'freeAgents',
  ];

  return playerCollectionKeys
    .map((key) => league?.[key])
    .filter(Array.isArray);
}

function getRosterPlayerName(player = {}) {
  const directName = typeof player.name === 'string' ? player.name.trim() : '';
  if (directName) return directName;
  const firstName = typeof player.firstName === 'string' ? player.firstName.trim() : '';
  const lastName = typeof player.lastName === 'string' ? player.lastName.trim() : '';
  return [firstName, lastName].filter(Boolean).join(' ') || 'Unknown Player';
}

function buildTeamNameByTidSeason(rows) {
  const teamNameByTidSeason = new Map();
  for (const row of rows) {
    for (const [year, entry] of row.entriesByYear.entries()) {
      teamNameByTidSeason.set(buildTidSeasonKey(row.tid, year), entry.teamName || row.latestLocation || 'Unknown Team');
    }
  }
  return teamNameByTidSeason;
}

function getGameTeamEntries(game = {}) {
  if (Array.isArray(game.teams)) return game.teams;

  const teams = [];
  if (game.won && typeof game.won === 'object') teams.push(game.won);
  if (game.lost && typeof game.lost === 'object') teams.push(game.lost);
  return teams;
}

function readPlayerPoints(player = {}) {
  const points = Number(player.pts ?? player.points ?? player.stat?.pts ?? player.stats?.pts);
  return Number.isFinite(points) ? points : undefined;
}

function getPlayerGameName(player = {}, playerNameByPid = new Map()) {
  const directName = getRosterPlayerName(player);
  if (directName !== 'Unknown Player') return directName;
  const pid = readOptionalNumber(player.pid);
  return pid === null ? 'Unknown Player' : playerNameByPid.get(pid) || 'Unknown Player';
}

function getTeamGameName(teamEntry = {}, game = {}, teamNameByTidSeason = new Map()) {
  const directName = buildTeamSeasonName(teamEntry.region || teamEntry.name || '', teamEntry.name && teamEntry.region ? teamEntry.name : '');
  if (directName !== 'Unknown Team') return directName;

  const tid = Number.isFinite(teamEntry.tid) ? teamEntry.tid : null;
  const season = readGameSeason(game);
  if (tid !== null && season !== null) {
    return teamNameByTidSeason.get(buildTidSeasonKey(tid, season)) || `TID ${tid}`;
  }
  return 'Unknown Team';
}

function getOpponentGameName(teamEntry = {}, teamEntries = [], game = {}, teamNameByTidSeason = new Map()) {
  const opponent = teamEntries.find((candidate) => candidate !== teamEntry);
  return opponent ? getTeamGameName(opponent, game, teamNameByTidSeason) : '';
}

function readGameSeason(game = {}) {
  const season = Number(game.season ?? game.year);
  return Number.isFinite(season) ? season : null;
}

function readGameId(game = {}) {
  const gid = game.gid ?? game.id;
  return gid === null || gid === undefined ? '' : String(gid);
}

function renderRecords(timeline) {
  recordsWrap.innerHTML = '';
  const records = normalizeScoringRecords(timeline?.scoringRecords);
  if (!records.length) {
    recordsWrap.className = 'records-wrap empty-state';
    const empty = document.createElement('div');
    empty.className = 'empty-copy';
    empty.innerHTML = '<p>Load a league file with game box scores to show single-game scoring records.</p>';
    recordsWrap.appendChild(empty);
    return;
  }

  recordsWrap.className = 'records-wrap';
  const list = document.createElement('ol');
  list.className = 'records-list';

  records.forEach((record) => {
    const item = document.createElement('li');
    item.className = 'record-item';

    const points = document.createElement('strong');
    points.className = 'record-points';
    points.textContent = `${record.points} pts`;

    const details = document.createElement('div');
    details.className = 'record-details';

    const player = document.createElement('strong');
    player.textContent = record.playerName;

    const meta = document.createElement('span');
    meta.className = 'record-meta';
    const opponentText = record.opponentName ? ` vs ${record.opponentName}` : '';
    const gidText = record.gid ? ` · Game ${record.gid}` : '';
    meta.textContent = `${record.season || 'Unknown season'} · ${record.teamName}${opponentText} · ${record.gameType}${gidText}`;

    details.append(player, meta);
    item.append(points, details);
    list.appendChild(item);
  });

  recordsWrap.appendChild(list);
}

function renderTimeline(timeline) {
  return renderTimelineInto(timeline, timelineWrap);
}

// Logo-only controls must not rebuild Banners, Uniforms, Rankings, Hall of
// Fame or Records: those views depend on the league file, not logo filtering.
function refreshLogoTimeline() {
  if (!fullTimeline || isLeagueFileCleared) return;
  currentTimeline = getVisibleTimeline(fullTimeline);
  renderTimeline(currentTimeline);
  updateStats(currentTimeline);
  if (!timelineFullscreen.hidden) renderFullscreenTimeline();
}

// Clone the current table for fullscreen instead of doing every historical
// logo lookup, cell creation, and HTML parse for a second time.
function renderFullscreenTimeline() {
  // Once fullscreen is mounted, use its own row map rather than cloning the
  // entire table again after every filter or logo change.
  if (timelineRenderCache.has(timelineFullscreenWrap)) {
    renderTimelineInto(currentTimeline, timelineFullscreenWrap);
    return;
  }
  const existingTable = timelineWrap.querySelector('.timeline-table');
  if (!existingTable) {
    renderTimelineInto(currentTimeline, timelineFullscreenWrap);
    return;
  }
  const left = timelineFullscreenWrap.scrollLeft;
  const top = timelineFullscreenWrap.scrollTop;
  const table = existingTable.cloneNode(true);
  timelineFullscreenWrap.className = 'timeline-wrap';
  timelineFullscreenWrap.replaceChildren(table);
  const tbody = table.tBodies[0];
  if (tbody && tbody.rows.length === currentTimeline.rows.length) {
    const nodes = Array.from(tbody.rows);
    timelineRenderCache.set(timelineFullscreenWrap, {
      years: currentTimeline.years,
      yearCount: currentTimeline.years.length,
      yearSignature: currentTimeline.years.join(','),
      rows: currentTimeline.rows.slice(),
      nodes,
      tbody,
      table,
      nodeStates: new Map(currentTimeline.rows.map((row, i) => [
        row, { node: nodes[i], smallLogos: useSmallLogos },
      ])),
    });
  }
  timelineFullscreenWrap.scrollLeft = left;
  timelineFullscreenWrap.scrollTop = top;
}

// Keep the original history data and draw it on demand without generating
// thousands of hidden banner, uniform and ranking elements at startup.
function refreshDeferredHistoryView(panelId) {
  if (!deferredHistoryViews.has(panelId)) return;
  deferredHistoryViews.delete(panelId);
  if (panelId === 'bannersPanel') renderBanners(fullTimeline);
  else if (panelId === 'uniformsPanel') renderUniforms(fullTimeline);
  else if (panelId === 'rankingsPanel') renderRankings(fullTimeline);
}
function invalidateHistoryViews() {
  for (const [id, panel] of [
    ['bannersPanel', bannersPanel],
    ['uniformsPanel', uniformsPanel],
    ['rankingsPanel', rankingsPanel],
  ]) {
    deferredHistoryViews.add(id);
    if (!panel.hidden) refreshDeferredHistoryView(id);
  }
}
// Includes the router's restored tab, which does not fire a normal click.
window.addEventListener('dbl:tab-change', event => {
  refreshDeferredHistoryView(event.detail?.panelId);
});

function setTimeline(timeline) {
  fullTimeline = timeline;
  // Treat even same-object reloads as potential logo/link updates.
  timelineRenderCache.delete(timelineWrap);
  timelineRenderCache.delete(timelineFullscreenWrap);
  refreshLogoTimeline();
  invalidateHistoryViews();
  renderHallOfFame(fullTimeline);
  renderRecords(fullTimeline);
}

function setActiveTab(tabName) {
  const isHome = tabName === 'home';
  const isLogos = tabName === 'logos';
  const isBanners = tabName === 'banners';
  const isUniforms = tabName === 'uniforms';
  const isRankings = tabName === 'rankings';
  const isHallOfFame = tabName === 'hallOfFame';
  const isRecords = tabName === 'records';
  homeTabBtn?.classList.toggle('active', isHome);
  logosTabBtn?.classList.toggle('active', isLogos);
  bannersTabBtn?.classList.toggle('active', isBanners);
  uniformsTabBtn?.classList.toggle('active', isUniforms);
  rankingsTabBtn?.classList.toggle('active', isRankings);
  hallOfFameTabBtn?.classList.toggle('active', isHallOfFame);
  recordsTabBtn?.classList.toggle('active', isRecords);
  homeTabBtn?.setAttribute('aria-selected', String(isHome));
  logosTabBtn?.setAttribute('aria-selected', String(isLogos));
  bannersTabBtn?.setAttribute('aria-selected', String(isBanners));
  uniformsTabBtn?.setAttribute('aria-selected', String(isUniforms));
  rankingsTabBtn?.setAttribute('aria-selected', String(isRankings));
  hallOfFameTabBtn?.setAttribute('aria-selected', String(isHallOfFame));
  recordsTabBtn?.setAttribute('aria-selected', String(isRecords));
  if (homePanel) homePanel.hidden = !isHome;
  if (leagueControlsPanel) leagueControlsPanel.hidden = isHome;
  logosPanel.hidden = !isLogos;
  bannersPanel.hidden = !isBanners;
  uniformsPanel.hidden = !isUniforms;
  rankingsPanel.hidden = !isRankings;
  hallOfFamePanel.hidden = !isHallOfFame;
  recordsPanel.hidden = !isRecords;
  if (isBanners) refreshDeferredHistoryView('bannersPanel');
  if (isUniforms) refreshDeferredHistoryView('uniformsPanel');
  if (isRankings) refreshDeferredHistoryView('rankingsPanel');
}

// Reload existing link views after a Settings backup import without
// changing or clearing the currently loaded league file.
window.addEventListener('dbl:saved-links-imported', () => {
  savedBannersByYear = loadSavedBanners();
  savedUniformsByYear = loadSavedUniforms();
  renderBanners(fullTimeline);
  renderUniforms(fullTimeline);
});

function loadSavedBanners() {
  try {
    const raw = localStorage.getItem(SAVED_BANNERS_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return {};
    return parsed;
  } catch (error) {
    console.warn('Could not restore saved banners from localStorage.', error);
    return {};
  }
}

function saveBanners() {
  try {
    localStorage.setItem(SAVED_BANNERS_KEY, JSON.stringify(savedBannersByYear));
  } catch (error) {
    console.warn('Could not save banners to localStorage.', error);
  }
}

function loadSavedUniforms() {
  try {
    const raw = localStorage.getItem(SAVED_UNIFORMS_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return {};
    return parsed;
  } catch (error) {
    console.warn('Could not restore saved uniforms from localStorage.', error);
    return {};
  }
}

function saveUniforms() {
  try {
    localStorage.setItem(SAVED_UNIFORMS_KEY, JSON.stringify(savedUniformsByYear));
  } catch (error) {
    console.warn('Could not save uniforms to localStorage.', error);
  }
}

function buildBannerExportPayload() {
  const linksByYear = Object.fromEntries(
    Object.entries(savedBannersByYear)
      .map(([year, value]) => [String(year), typeof value === 'string' ? value.trim() : ''])
      .filter(([, value]) => Boolean(value)),
  );

  return {
    exportedAt: new Date().toISOString(),
    linksByYear,
  };
}

async function importBannerLinksFromFile(event) {
  const [file] = event.target.files || [];
  bannerImportFile.value = '';
  if (!file) return;

  try {
    const text = await file.text();
    const parsed = JSON.parse(text);
    const links = parsed?.linksByYear;

    if (!links || typeof links !== 'object' || Array.isArray(links)) {
      throw new Error('Banner import file is missing a valid "linksByYear" object.');
    }

    const cleanedLinks = {};
    for (const [year, url] of Object.entries(links)) {
      if (typeof url !== 'string') continue;
      const trimmed = url.trim();
      if (!trimmed) continue;
      cleanedLinks[String(year)] = trimmed;
    }

    savedBannersByYear = cleanedLinks;
    saveBanners();
    renderBanners(fullTimeline);
    setStatus(`Imported ${Object.keys(cleanedLinks).length} banner links from ${file.name}.`, 'info');
  } catch (error) {
    console.error(error);
    setStatus(error?.message || `Could not import banner links from ${file.name}.`, 'error');
  }
}

function exportBannerLinksToFile() {
  const payload = buildBannerExportPayload();
  const json = JSON.stringify(payload, null, 2);
  const blob = new Blob([json], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const stamp = buildExportFileTimestamp();

  const link = document.createElement('a');
  link.href = url;
  link.download = `dbl-banner-links-${stamp}.json`;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);

  setStatus(`Exported ${Object.keys(payload.linksByYear).length} banner links.`, 'info');
}

function buildUniformExportPayload() {
  const linksByYearTeam = Object.fromEntries(
    Object.entries(savedUniformsByYear)
      .map(([key, value]) => [String(key), typeof value === 'string' ? value.trim() : ''])
      .filter(([, value]) => Boolean(value)),
  );

  return {
    exportedAt: new Date().toISOString(),
    linksByYearTeam,
  };
}

async function importUniformLinksFromFile(event) {
  const [file] = event.target.files || [];
  uniformImportFile.value = '';
  if (!file) return;

  try {
    const text = await file.text();
    const parsed = JSON.parse(text);
    const links = parsed?.linksByYearTeam;

    if (!links || typeof links !== 'object' || Array.isArray(links)) {
      throw new Error('Uniform import file is missing a valid "linksByYearTeam" object.');
    }

    const cleanedLinks = {};
    for (const [key, url] of Object.entries(links)) {
      if (typeof url !== 'string') continue;
      const trimmed = url.trim();
      if (!trimmed) continue;
      cleanedLinks[String(key)] = trimmed;
    }

    savedUniformsByYear = cleanedLinks;
    saveUniforms();
    renderUniforms(fullTimeline);
    setStatus(`Imported ${Object.keys(cleanedLinks).length} uniform links from ${file.name}.`, 'info');
  } catch (error) {
    console.error(error);
    setStatus(error?.message || `Could not import uniform links from ${file.name}.`, 'error');
  }
}

function exportUniformLinksToFile() {
  const payload = buildUniformExportPayload();
  const json = JSON.stringify(payload, null, 2);
  const blob = new Blob([json], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const stamp = buildExportFileTimestamp();

  const link = document.createElement('a');
  link.href = url;
  link.download = `dbl-uniform-links-${stamp}.json`;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);

  setStatus(`Exported ${Object.keys(payload.linksByYearTeam).length} uniform links.`, 'info');
}


function buildExportFileTimestamp(date = new Date()) {
  return date.toISOString().replace(/[:]/g, '-').replace(/\..+$/, '');
}

function renderBanners(timeline) {
  bannersWrap.innerHTML = '';
  if (!timeline || !Array.isArray(timeline.years) || timeline.years.length === 0) {
    bannersWrap.className = 'banners-wrap empty-state';
    const empty = document.createElement('div');
    empty.className = 'empty-copy';
    empty.innerHTML = '<p>Load a league file to create banner slots.</p>';
    bannersWrap.appendChild(empty);
    return;
  }

  bannersWrap.className = 'banners-wrap banner-grid';

  for (const year of timeline.years) {
    const yearKey = String(year);
    const savedUrl = typeof savedBannersByYear[yearKey] === 'string' ? savedBannersByYear[yearKey].trim() : '';
    const card = document.createElement('article');
    card.className = 'banner-card';

    const label = document.createElement('h3');
    label.className = 'banner-year';
    label.textContent = yearKey;

    const frame = document.createElement('div');
    frame.className = 'banner-square';

    const input = document.createElement('input');
    input.className = 'banner-url-input';
    input.type = 'url';
    input.placeholder = 'https://example.com/banner.png';
    input.value = savedUrl;

    const applyUrl = (url) => {
      frame.textContent = '';
      if (!url) {
        frame.classList.add('is-empty');
        return;
      }
      frame.classList.remove('is-empty');
      const image = document.createElement('img');
      image.src = url;
      image.loading = 'lazy';
      image.referrerPolicy = 'no-referrer';
      image.alt = `DBL banner, ${yearKey}`;
      frame.appendChild(image);
    };

    input.addEventListener('input', () => {
      const value = input.value.trim();
      if (value) {
        savedBannersByYear[yearKey] = value;
      } else {
        delete savedBannersByYear[yearKey];
      }
      saveBanners();
      applyUrl(value);
    });

    applyUrl(savedUrl);
    card.append(label, frame, input);
    bannersWrap.appendChild(card);
  }
}

function renderUniforms(timeline) {
  uniformsWrap.innerHTML = '';
  if (!timeline || !Array.isArray(timeline.years) || timeline.years.length === 0) {
    uniformsWrap.className = 'banners-wrap empty-state';
    uniformYearSelect.innerHTML = '';
    selectedUniformYear = null;
    const empty = document.createElement('div');
    empty.className = 'empty-copy';
    empty.innerHTML = '<p>Load a league file to create uniform slots.</p>';
    uniformsWrap.appendChild(empty);
    return;
  }

  uniformYearSelect.innerHTML = '';
  for (const year of timeline.years) {
    const option = document.createElement('option');
    option.value = String(year);
    option.textContent = String(year);
    uniformYearSelect.appendChild(option);
  }

  if (!selectedUniformYear || !timeline.years.includes(selectedUniformYear)) {
    selectedUniformYear = timeline.maxYear;
  }
  uniformYearSelect.value = String(selectedUniformYear);

  const activeRows = timeline.rows.filter((row) => row.entriesByYear.has(selectedUniformYear));
  uniformsWrap.className = 'banners-wrap banner-grid';

  for (const row of activeRows) {
    const yearKey = String(selectedUniformYear);
    const teamKey = String(row.tid ?? row.latestLocation);
    const storageKey = `${yearKey}:${teamKey}`;
    const savedUrl = typeof savedUniformsByYear[storageKey] === 'string' ? savedUniformsByYear[storageKey].trim() : '';

    const card = document.createElement('article');
    card.className = 'banner-card';
    const label = document.createElement('h3');
    label.className = 'banner-year';
    label.textContent = row.latestLocation;
    const frame = document.createElement('div');
    frame.className = 'banner-square';
    const input = document.createElement('input');
    input.className = 'banner-url-input';
    input.type = 'url';
    input.placeholder = 'https://example.com/uniform.png';
    input.value = savedUrl;

    const applyUrl = (url) => {
      frame.textContent = '';
      if (!url) {
        frame.classList.add('is-empty');
        return;
      }
      frame.classList.remove('is-empty');
      const image = document.createElement('img');
      image.src = url;
      image.loading = 'lazy';
      image.referrerPolicy = 'no-referrer';
      image.alt = `${row.latestLocation} uniform, ${yearKey}`;
      frame.appendChild(image);
    };

    input.addEventListener('input', () => {
      const value = input.value.trim();
      if (value) {
        savedUniformsByYear[storageKey] = value;
      } else {
        delete savedUniformsByYear[storageKey];
      }
      saveUniforms();
      applyUrl(value);
    });

    applyUrl(savedUrl);
    card.append(label, frame, input);
    uniformsWrap.appendChild(card);
  }
}



function getHallOfFameAwardCount(player, type) {
  return (Array.isArray(player?.awards) ? player.awards : [])
    .filter((award) => award?.type === type)
    .reduce((total, award) => total + (Number(award?.count) || 0), 0);
}

function getHallOfFameSortValue(player, key) {
  const rawDirect = player?.[key];
  if (rawDirect !== null && rawDirect !== undefined && rawDirect !== '') {
    const direct = Number(rawDirect);
    if (Number.isFinite(direct)) return direct;
  }

  if (key === 'championships') return getHallOfFameAwardCount(player, 'Won Championship');
  if (key === 'mvps') return getHallOfFameAwardCount(player, 'Most Valuable Player');
  if (key === 'allStars') return getHallOfFameAwardCount(player, 'All-Star');
  if (key === 'dpoys') return getHallOfFameAwardCount(player, 'Defensive Player of the Year');
  if (key === 'finalsMvps') return getHallOfFameAwardCount(player, 'Finals MVP');
  if (key === 'allLeagueSelections') {
    return ['First Team All-League', 'Second Team All-League', 'Third Team All-League']
      .reduce((total, type) => total + getHallOfFameAwardCount(player, type), 0);
  }
  if (key === 'allDefensiveSelections') {
    return ['First Team All-Defensive', 'Second Team All-Defensive', 'Third Team All-Defensive']
      .reduce((total, type) => total + getHallOfFameAwardCount(player, type), 0);
  }

  return null;
}

function getSortedHallOfFamePlayers(players) {
  const direction = hallOfFameSortDirection === 'asc' ? 1 : -1;
  return [...players].sort((a, b) => {
    const aValue = getHallOfFameSortValue(a, hallOfFameSortKey);
    const bValue = getHallOfFameSortValue(b, hallOfFameSortKey);
    const aValid = Number.isFinite(aValue);
    const bValid = Number.isFinite(bValue);

    if (aValid !== bValid) return aValid ? -1 : 1;
    if (aValid && bValid && aValue !== bValue) return (aValue - bValue) * direction;

    const aGoat = Number(a?.goatScore);
    const bGoat = Number(b?.goatScore);
    if (Number.isFinite(aGoat) && Number.isFinite(bGoat) && aGoat !== bGoat) {
      return bGoat - aGoat;
    }
    return String(a?.name || '').localeCompare(String(b?.name || ''));
  });
}

function updateHallOfFameSortControls() {
  if (hofSortSelect && hofSortSelect.value !== hallOfFameSortKey) {
    hofSortSelect.value = hallOfFameSortKey;
  }
  if (!hofSortDirectionBtn) return;

  const definition = HOF_SORT_DEFINITIONS[hallOfFameSortKey] || HOF_SORT_DEFINITIONS.goatScore;
  const ascending = hallOfFameSortDirection === 'asc';
  hofSortDirectionBtn.textContent = definition.year
    ? (ascending ? 'Oldest → Newest' : 'Newest → Oldest')
    : (ascending ? 'Low → High' : 'High → Low');
  hofSortDirectionBtn.setAttribute(
    'aria-label',
    `Sort ${definition.label} ${ascending ? 'ascending' : 'descending'}`,
  );
}

function renderHallOfFame(timeline) {
  hallOfFameWrap.innerHTML = '';
  const sourcePlayers = Array.isArray(timeline?.hallOfFamePlayers) ? timeline.hallOfFamePlayers : [];

  if (!sourcePlayers.length) {
    hallOfFameWrap.className = 'hof-wrap empty-state';
    const empty = document.createElement('div');
    empty.className = 'empty-copy';
    empty.innerHTML = '<p>Load or re-upload a league file containing Hall of Fame players.</p>';
    hallOfFameWrap.appendChild(empty);
    return;
  }

  hallOfFameWrap.className = 'hof-wrap';
  updateHallOfFameSortControls();
  const players = getSortedHallOfFamePlayers(sourcePlayers);

  if (hallOfFameView === 'gallery') {
    renderHallOfFameGallery(players);
    return;
  }

  const list = document.createElement('ol');
  list.className = 'hof-list';

  players.forEach((player) => {
    const item = document.createElement('li');
    item.className = 'hof-card';

    const portrait = document.createElement('div');
    portrait.className = 'hof-portrait';
    if (player.imgURL) {
      const image = document.createElement('img');
      image.src = player.imgURL;
      image.loading = 'lazy';
      image.referrerPolicy = 'no-referrer';
      image.alt = `${player.name} portrait`;
      portrait.appendChild(image);
    } else {
      portrait.classList.add('is-placeholder');
      const initials = document.createElement('span');
      initials.textContent = getPlayerInitials(player.name);
      portrait.appendChild(initials);
    }

    const content = document.createElement('div');
    content.className = 'hof-content';

    const heading = document.createElement('div');
    heading.className = 'hof-heading';
    const titleBlock = document.createElement('div');
    const name = document.createElement('h3');
    name.textContent = player.name;
    const career = document.createElement('p');
    career.className = 'hof-career';
    const range = Number.isFinite(player.careerStart) && Number.isFinite(player.careerEnd)
      ? `${player.careerStart}–${player.careerEnd}`
      : 'Career years unavailable';
    const careerParts = [range];
    if (player.pos) careerParts.push(player.pos);
    careerParts.push(Number.isFinite(player.pid) ? `PID ${player.pid}` : 'PID unavailable');
    career.textContent = careerParts.join(' · ');
    titleBlock.append(name, career);

    const goat = document.createElement('div');
    goat.className = 'hof-goat';
    const goatLabel = document.createElement('span');
    goatLabel.textContent = 'GOAT score';
    const goatValue = document.createElement('strong');
    goatValue.textContent = Number.isFinite(player.goatScore)
      ? formatHallOfFameNumber(player.goatScore, 1)
      : '—';
    goat.append(goatLabel, goatValue);
    heading.append(titleBlock, goat);

    const stats = document.createElement('div');
    stats.className = 'hof-stats';
    [
      ['PPG', player.ppg],
      ['BPM', player.bpm],
      ['VORP', player.vorp],
      ['EWA', player.ewa],
      ['WS', player.ws],
    ].forEach(([label, value]) => {
      const stat = document.createElement('div');
      stat.className = 'hof-stat';
      const statLabel = document.createElement('span');
      statLabel.textContent = label;
      const statValue = document.createElement('strong');
      statValue.textContent = formatHallOfFameNumber(value, 1);
      stat.append(statLabel, statValue);
      stats.appendChild(stat);
    });

    const awards = document.createElement('div');
    awards.className = 'hof-awards';
    if (Array.isArray(player.awards) && player.awards.length) {
      player.awards.forEach((award) => {
        const chip = document.createElement('span');
        chip.className = 'hof-award-chip';
        chip.textContent = `${award.type} ×${award.count}`;
        if (award.seasons?.length) {
          chip.title = award.seasons.join(', ');
        }
        awards.appendChild(chip);
      });
    } else {
      const none = document.createElement('span');
      none.className = 'hof-no-awards';
      none.textContent = 'No awards listed in this export.';
      awards.appendChild(none);
    }

    content.append(heading, stats, awards);
    item.append(portrait, content);
    list.appendChild(item);
  });

  hallOfFameWrap.appendChild(list);
}

function renderHallOfFameGallery(players) {
  const gallery = document.createElement('div');
  gallery.className = 'hof-gallery';

  let photoCount = 0;
  players.forEach((player) => {
    if (!player.imgURL) return;

    const item = document.createElement('div');
    item.className = 'hof-gallery-item';

    const image = document.createElement('img');
    image.src = player.imgURL;
    image.loading = 'lazy';
    image.referrerPolicy = 'no-referrer';
    image.alt = `${player.name} portrait`;

    item.appendChild(image);
    gallery.appendChild(item);
    photoCount += 1;
  });

  if (!photoCount) {
    hallOfFameWrap.className = 'hof-wrap empty-state';
    const empty = document.createElement('div');
    empty.className = 'empty-copy';
    empty.innerHTML = '<p>No Hall of Fame player image links were found in this league file.</p>';
    hallOfFameWrap.appendChild(empty);
    return;
  }

  hallOfFameWrap.appendChild(gallery);
}

function setHallOfFameView(view) {
  hallOfFameView = view === 'gallery' ? 'gallery' : 'details';
  const showingDetails = hallOfFameView === 'details';

  hofDetailsViewBtn?.classList.toggle('active', showingDetails);
  hofGalleryViewBtn?.classList.toggle('active', !showingDetails);
  hofDetailsViewBtn?.setAttribute('aria-pressed', String(showingDetails));
  hofGalleryViewBtn?.setAttribute('aria-pressed', String(!showingDetails));

  renderHallOfFame(fullTimeline);
}

function getPlayerInitials(name) {
  return String(name || '?')
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() || '')
    .join('') || '?';
}

function formatHallOfFameNumber(value, digits = 1) {
  const number = Number(value);
  return Number.isFinite(number) ? number.toFixed(digits) : '—';
}

function renderRankings(timeline) {
  rankingsWrap.innerHTML = '';
  const rankings = Array.isArray(timeline?.rankings) ? timeline.rankings : [];
  if (!rankings.length) {
    rankingsWrap.className = 'rankings-wrap empty-state';
    const empty = document.createElement('div');
    empty.className = 'empty-copy';
    empty.innerHTML = '<p>Load a league file to rank every team season.</p>';
    rankingsWrap.appendChild(empty);
    return;
  }

  rankingsWrap.className = 'rankings-wrap';
  const list = document.createElement('ol');
  list.className = 'rankings-list';

  rankings.forEach((ranking) => {
    const item = document.createElement('li');
    item.className = 'ranking-item';

    const logo = document.createElement('div');
    logo.className = 'ranking-logo';
    if (ranking.logoURL) {
      const image = document.createElement('img');
      image.src = ranking.logoURL;
      image.loading = 'lazy';
      image.referrerPolicy = 'no-referrer';
      image.alt = `${ranking.label} logo`;
      logo.appendChild(image);
    }

    const details = document.createElement('div');
    details.className = 'ranking-details';
    const name = document.createElement('strong');
    name.textContent = ranking.label;
    details.appendChild(name);

    const wins = Number(ranking.regularWins);
    const losses = Number(ranking.regularLosses);
    const winPct = Number(ranking.regularWinPct);
    const finish = typeof ranking.seasonFinish === 'string' ? ranking.seasonFinish.trim() : '';
    const hasSeasonDetails = Number.isFinite(wins)
      && Number.isFinite(losses)
      && Number.isFinite(winPct)
      && Boolean(finish);
    const meta = document.createElement('span');
    meta.className = `ranking-meta${hasSeasonDetails ? '' : ' is-missing'}`;
    meta.textContent = hasSeasonDetails
      ? `${wins}-${losses} · ${(winPct * 100).toFixed(1)}% · ${finish}`
      : 'Re-upload league file to load record · win% · finish';
    details.appendChild(meta);

    const score = document.createElement('span');
    score.className = 'ranking-score';
    score.textContent = ranking.finalScore.toFixed(2);

    const row = document.createElement('div');
    row.className = 'ranking-row';
    row.append(logo, details, score);
    item.appendChild(row);
    list.appendChild(item);
  });

  rankingsWrap.appendChild(list);
}

function getVisibleTimeline(timeline) {
  const baseRows = activeTeamsOnlyToggle?.checked
    ? timeline.rows.filter((row) => row.lastSeason === timeline.maxYear)
    : timeline.rows;

  const rows = sortRows(baseRows, teamSortMode);

  return {
    years: timeline.years,
    rows,
    minYear: timeline.minYear,
    maxYear: timeline.maxYear,
  };
}

function sortRows(rows, mode) {
  const sorted = [...rows];

  if (mode === 'tid') {
    sorted.sort((a, b) => (a.tid ?? Number.MAX_SAFE_INTEGER) - (b.tid ?? Number.MAX_SAFE_INTEGER));
    return sorted;
  }

  sorted.sort((a, b) => {
    if (a.latestLocation !== b.latestLocation) {
      return a.latestLocation.localeCompare(b.latestLocation);
    }
    return (a.tid ?? Number.MAX_SAFE_INTEGER) - (b.tid ?? Number.MAX_SAFE_INTEGER);
  });
  return sorted;
}

function setActiveTeamsOnlyEnabled(enabled) {
  activeTeamsOnlyToggle.checked = enabled;
  if (activeTeamsOnlyToggleFullscreen) {
    activeTeamsOnlyToggleFullscreen.checked = enabled;
  }
  refreshLogoTimeline();
}

function setUseSmallLogosEnabled(enabled) {
  useSmallLogos = enabled;
  if (smallLogosToggle) {
    smallLogosToggle.checked = enabled;
  }
  if (smallLogosToggleFullscreen) {
    smallLogosToggleFullscreen.checked = enabled;
  }
  refreshLogoTimeline();
}

// Timeline row construction is shared by first load and incremental filters.
// Reuse the same row nodes across TID/A-Z sorting, logo switches and
// active/all filtering; build an extra row only when it first becomes visible.
// Detached historic rows remain in the per-timeline cache for later toggles.
function updateTimelineRowLogos(row, tr, years) {
  let carryPrimary = '';
  let carrySmall = '';
  let carryFallback = '';
  years.forEach((year, index) => {
    const entry = row.entriesByYear.get(year);
    if (entry?.primaryLogoURL) carryPrimary = entry.primaryLogoURL;
    if (entry?.smallLogoURL) carrySmall = entry.smallLogoURL;
    if (entry?.fallbackLogoURL) carryFallback = entry.fallbackLogoURL;
    if (!row.entriesByYear.has(year) || year < row.firstSeason || year > row.lastSeason) return;

    const logo = useSmallLogos
      ? entry?.smallLogoURL || carrySmall || entry?.fallbackLogoURL || carryFallback
      : entry?.primaryLogoURL || carryPrimary || entry?.fallbackLogoURL || carryFallback;
    const td = tr.cells[index + 1];
    const img = td.querySelector('img');
    if (logo && img) {
      if (img.getAttribute('src') !== logo) img.setAttribute('src', logo);
    } else if (logo) {
      td.className = 'logo-cell';
      td.innerHTML = `<div class="logo-card"><img src="${escapeAttribute(logo)}" alt="${escapeAttribute(row.latestLocation)} logo, ${year}" loading="lazy" referrerpolicy="no-referrer" /></div>`;
    } else if (img) {
      td.className = 'empty-cell';
      td.innerHTML = '<div class="empty-card" aria-hidden="true"></div>';
    }
  });
}

function createTimelineRow(row, years) {
  const tr = document.createElement('tr');

  const rowHeader = document.createElement('th');
  rowHeader.className = 'row-header';
  rowHeader.scope = 'row';
  const tidLabel = row.tid === null || row.tid === undefined ? '' : `
        <span class="row-tid">TID ${escapeHtml(row.tid)}</span>`;
  rowHeader.innerHTML = `
    <div class="row-label">
      <div class="row-title">
        <strong>${escapeHtml(row.latestLocation)}</strong>${tidLabel}
      </div>
      <span class="row-years">${row.firstSeason}–${row.lastSeason}</span>
    </div>
  `;
  tr.appendChild(rowHeader);

  let carryForwardPrimaryLogo = '';
  let carryForwardSmallLogo = '';
  let carryForwardFallbackLogo = '';

  // Parse all year cells for a franchise in one HTML operation instead of
  // constructing and parsing every single cell separately. The DOM markup,
  // lazy-loaded images, empty cells and carry-forward rules are unchanged.
  const cellMarkup = [];
  for (const year of years) {
    const seasonEntry = row.entriesByYear.get(year);
    const isActiveYear = row.entriesByYear.has(year);

    if (seasonEntry?.primaryLogoURL) {
      carryForwardPrimaryLogo = seasonEntry.primaryLogoURL;
    }
    if (seasonEntry?.smallLogoURL) {
      carryForwardSmallLogo = seasonEntry.smallLogoURL;
    }
    if (seasonEntry?.fallbackLogoURL) {
      carryForwardFallbackLogo = seasonEntry.fallbackLogoURL;
    }

    const withinFranchiseSpan = year >= row.firstSeason && year <= row.lastSeason;
    if (!withinFranchiseSpan || !isActiveYear) {
      cellMarkup.push('<td class="empty-cell"><div class="empty-card" aria-hidden="true"></div></td>');
      continue;
    }

    const logoToShow = useSmallLogos
      ? seasonEntry?.smallLogoURL || carryForwardSmallLogo || seasonEntry?.fallbackLogoURL || carryForwardFallbackLogo
      : seasonEntry?.primaryLogoURL || carryForwardPrimaryLogo || seasonEntry?.fallbackLogoURL || carryForwardFallbackLogo;
    if (logoToShow) {
      cellMarkup.push(`<td class="logo-cell"><div class="logo-card"><img src="${escapeAttribute(logoToShow)}" alt="${escapeAttribute(row.latestLocation)} logo, ${year}" loading="lazy" referrerpolicy="no-referrer" /></div></td>`);
    } else {
      cellMarkup.push('<td class="empty-cell"><div class="empty-card" aria-hidden="true"></div></td>');
    }
  }
  tr.insertAdjacentHTML('beforeend', cellMarkup.join(''));

  return tr;
}

function tryReuseTimelineTable(timeline, targetWrap) {
  const previous = timelineRenderCache.get(targetWrap);
  if (!previous || previous.years !== timeline.years
      || previous.yearCount !== timeline.years.length
      || previous.yearSignature !== timeline.years.join(',')
      || previous.table.parentNode !== targetWrap) return false;
  if (timeline.rows.length !== previous.rows.length
      && Math.max(previous.nodeStates.size, timeline.rows.length)
        * timeline.years.length > MAX_RETAINED_TIMELINE_CELLS) return false;

  const nextNodes = [];
  for (const row of timeline.rows) {
    let state = previous.nodeStates.get(row);
    if (!state) {
      state = { node: createTimelineRow(row, timeline.years), smallLogos: useSmallLogos };
      previous.nodeStates.set(row, state);
    } else if (state.smallLogos !== useSmallLogos) {
      updateTimelineRowLogos(row, state.node, timeline.years);
      state.smallLogos = useSmallLogos;
    }
    nextNodes.push(state.node);
  }

  if (nextNodes.length !== previous.nodes.length
      || nextNodes.some((node, index) => previous.nodes[index] !== node)) {
    const ordered = document.createDocumentFragment();
    nextNodes.forEach(node => ordered.appendChild(node));
    // Replace only tbody's children, preserving the table, header, scroll
    // position and previously loaded image nodes for filtered-out franchises.
    previous.tbody.replaceChildren(ordered);
  }
  previous.rows = timeline.rows.slice();
  previous.nodes = nextNodes;
  return true;
}

function renderTimelineInto(timeline, targetWrap) {
  const { years, rows } = timeline;
  if (!rows.length) {
    timelineRenderCache.delete(targetWrap);
    targetWrap.className = 'timeline-wrap empty-state';
    targetWrap.innerHTML = '<div class="empty-copy"><p>No active teams found in this league file.</p></div>';
    return;
  }

  if (tryReuseTimelineTable(timeline, targetWrap)) return;

  targetWrap.className = 'timeline-wrap';

  const table = document.createElement('table');
  table.className = 'timeline-table';

  const thead = document.createElement('thead');
  const headRow = document.createElement('tr');

  const corner = document.createElement('th');
  corner.className = 'corner-header';
  corner.textContent = 'Franchise';
  headRow.appendChild(corner);

  for (const year of years) {
    const th = document.createElement('th');
    th.className = 'year-header';
    th.textContent = year;
    headRow.appendChild(th);
  }

  thead.appendChild(headRow);
  table.appendChild(thead);

  const tbody = document.createElement('tbody');
  const renderedRowNodes = rows.map(row => createTimelineRow(row, years));
  const rowFragment = document.createDocumentFragment();
  renderedRowNodes.forEach(node => rowFragment.appendChild(node));
  tbody.appendChild(rowFragment);

  table.appendChild(tbody);
  targetWrap.replaceChildren(table);
  timelineRenderCache.set(targetWrap, {
    years,
    yearCount: years.length,
    yearSignature: years.join(','),
    rows: rows.slice(),
    nodes: renderedRowNodes,
    tbody,
    table,
    nodeStates: new Map(rows.map((row, index) => [
      row, { node: renderedRowNodes[index], smallLogos: useSmallLogos },
    ])),
  });
}

function closeFullscreenTimeline() {
  timelineFullscreen.hidden = true;
  document.body.classList.remove('fullscreen-open');
}

function updateStats(timeline) {
  const totalCells = timeline.rows.length * timeline.years.length;
  teamCountEl.textContent = timeline.rows.length.toLocaleString();
  yearRangeEl.textContent = `${timeline.minYear}–${timeline.maxYear}`;
  cellCountEl.textContent = totalCells.toLocaleString();
}

function range(start, end) {
  const years = [];
  for (let year = start; year <= end; year += 1) {
    years.push(year);
  }
  return years;
}

function escapeHtml(value) {
  return String(value)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

function escapeAttribute(value) {
  return escapeHtml(value);
}
