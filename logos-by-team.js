(() => {
  const HIDDEN_LOGOS_KEY = 'dbl-logo-logos-by-team-hidden:v1';

  const tabBtn = document.getElementById('logosByTeamTabBtn');
  const panel = document.getElementById('logosByTeamPanel');
  const teamSelect = document.getElementById('logosByTeamSelect');
  const logoBox = document.getElementById('logosByTeamBox');
  const prev = document.getElementById('logosByTeamPrev');
  const next = document.getElementById('logosByTeamNext');
  const activeOnly = document.getElementById('logosByTeamActiveOnly');
  const secondaryOnly = document.getElementById('logosByTeamSecondary');
  const fileInput = document.getElementById('leagueFile');
  const clearBtn = document.getElementById('clearLeagueFileBtn');
  const statusMessage = document.getElementById('statusMessage');

  if (!tabBtn || !panel || !teamSelect || !logoBox || !prev || !next || !activeOnly) return;

  const logoLoader = window.DBLLogoLoader.create(panel,
    document.getElementById('logosByTeamRetry'), stats => {
      const status = document.getElementById('logosByTeamLoadStatus');
      if (!status) return;
      status.textContent = stats.total
        ? `${stats.loaded} of ${stats.total} logos${stats.pending ? ' · ' + stats.pending + ' loading' : ''}${stats.failed ? ' · ' + stats.failed + ' unavailable' : ''}`
        : '';
    });
  function clearGallery() {
    logoLoader.clear();
    logoBox.replaceChildren();
  }

  const otherPanelIds = [
    'logosPanel',
    'logosByYearPanel',
    'colorSchemesPanel',
    'bannersPanel',
    'uniformsPanel',
    'rankingsPanel',
    'allTimeLeadersPanel',
    'hallOfFamePanel',
    'recordsPanel',
  ];

  const otherTabIds = [
    'logosTabBtn',
    'logosByYearTabBtn',
    'colorSchemesTabBtn',
    'bannersTabBtn',
    'uniformsTabBtn',
    'rankingsTabBtn',
    'allTimeLeadersTabBtn',
    'hallOfFameTabBtn',
    'recordsTabBtn',
  ];

  let selectedTeamKey = null;
  let teamOptions = [];
  const ACTIVE_KEY = 'dbl-logo-logos-by-team-active-only:v1';
  try { activeOnly.checked = localStorage.getItem(ACTIVE_KEY) === 'true'; } catch (_) {}
  let hiddenByTeam = loadHiddenLogos();

  window.addEventListener('dbl:saved-links-imported',event=>{
    if(!event.detail?.extras?.includes('hiddenLogos'))return;
    hiddenByTeam=loadHiddenLogos();
    if(!panel.hidden)renderSelectedTeam();
  });

  syncFromTimeline();

  tabBtn.addEventListener('click', () => {
    activateTab();
    syncFromTimeline();
  });

  for (const tabId of otherTabIds) {
    document.getElementById(tabId)?.addEventListener('click', deactivateTab);
  }

  teamSelect.addEventListener('change', () => {
    selectedTeamKey = teamSelect.value || null;
    updateNavigation();
    renderSelectedTeam();
  });

  secondaryOnly?.addEventListener('change', renderSelectedTeam);
  prev.addEventListener('click', () => stepTeam(-1));
  next.addEventListener('click', () => stepTeam(1));
  activeOnly.addEventListener('change', () => {
    try { localStorage.setItem(ACTIVE_KEY, String(activeOnly.checked)); } catch (_) {}
    syncFromTimeline();
  });
  window.addEventListener('dbl:tab-change', event => {
    if (event.detail?.panelId === 'logosByTeamPanel') syncFromTimeline();
  });

  fileInput?.addEventListener('change', () => {
    if (!panel.hidden) clearGallery();
  });

  clearBtn?.addEventListener('click', () => {
    selectedTeamKey = null;
    teamOptions = [];
    teamSelect.replaceChildren();
    teamSelect.disabled = true;
    updateNavigation();
    clearGallery();
  });

  logoBox.addEventListener('click', (event) => {
    if (event.target === logoBox) clearSelection();
  });

  if (statusMessage) {
    const observer = new MutationObserver(() => {
      const text = statusMessage.textContent || '';
      if (!panel.hidden && text.startsWith('Loaded ')) {
        syncFromTimeline();
      } else if (text.startsWith('Cleared loaded league file')) {
        selectedTeamKey = null;
        teamOptions = [];
        teamSelect.replaceChildren();
        teamSelect.disabled = true;
    updateNavigation();
        clearGallery();
      }
    });

    observer.observe(statusMessage, {
      childList: true,
      characterData: true,
      subtree: true,
    });
  }

  function activateTab() {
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

  function deactivateTab() {
    panel.hidden = true;
    tabBtn.classList.remove('active');
    tabBtn.setAttribute('aria-selected', 'false');
    clearSelection();
  }

  function getTimeline() {
    try {
      return typeof fullTimeline !== 'undefined' ? fullTimeline : null;
    } catch (error) {
      return null;
    }
  }

  function syncFromTimeline() {
    const timeline = getTimeline();
    if (!timeline || !Array.isArray(timeline.rows) || timeline.rows.length === 0) {
      selectedTeamKey = null;
      teamOptions = [];
      teamSelect.replaceChildren();
      teamSelect.disabled = true;
    updateNavigation();
      clearGallery();
      return;
    }

    teamOptions = timeline.rows
      .filter(row => !activeOnly.checked || isActiveFranchise(row, timeline.maxYear))
      .map((row, index) => buildTeamOption(row, index))
      .filter(Boolean)
      .sort((a, b) => a.label.localeCompare(b.label) || a.sortTid - b.sortTid);

    if (!teamOptions.length) {
      selectedTeamKey = null;
      teamSelect.replaceChildren();
      teamSelect.disabled = true;
    updateNavigation();
      clearGallery();
      return;
    }

    if (!teamOptions.some((option) => option.key === selectedTeamKey)) {
      selectedTeamKey = teamOptions[0].key;
    }

    teamSelect.replaceChildren();
    for (const optionData of teamOptions) {
      const option = document.createElement('option');
      option.value = optionData.key;
      option.textContent = optionData.label;
      option.selected = optionData.key === selectedTeamKey;
      teamSelect.appendChild(option);
    }
    teamSelect.disabled = false;
    updateNavigation();

    renderSelectedTeam();
  }

  function isActiveFranchise(row, latestYear) {
    return typeof row.active === 'boolean' ? row.active : row.lastSeason === latestYear;
  }

  function steppedIndex(index, count, direction) {
    return count > 0 ? (index + direction + count) % count : -1;
  }

  function updateNavigation() {
    prev.disabled = next.disabled = teamOptions.length < 2;
  }

  function stepTeam(direction) {
    if (teamOptions.length < 2) return;
    const index = teamOptions.findIndex(option => option.key === selectedTeamKey);
    const target = teamOptions[steppedIndex(index, teamOptions.length, direction)];
    selectedTeamKey = target.key;
    teamSelect.value = target.key;
    renderSelectedTeam();
  }

  function buildTeamOption(row, index) {
    if (!row || !(row.entriesByYear instanceof Map)) return null;

    const years = Array.from(row.entriesByYear.keys())
      .map(Number)
      .filter(Number.isFinite)
      .sort((a, b) => a - b);
    if (!years.length) return null;

    let label = '';
    for (let i = years.length - 1; i >= 0; i -= 1) {
      const entry = row.entriesByYear.get(years[i]);
      if (typeof entry?.teamName === 'string' && entry.teamName.trim()) {
        label = entry.teamName.trim();
        break;
      }
    }

    if (!label) {
      label = typeof row.latestLocation === 'string' && row.latestLocation.trim()
        ? row.latestLocation.trim()
        : `Team ${Number.isFinite(row.tid) ? row.tid : index + 1}`;
    }

    const key = Number.isFinite(row.tid)
      ? `tid:${row.tid}`
      : `row:${index}:${label}`;

    return {
      key,
      label,
      row,
      sortTid: Number.isFinite(row.tid) ? row.tid : Number.MAX_SAFE_INTEGER,
    };
  }

  function renderSelectedTeam() {
    clearGallery();
    clearSelection();

    const selected = teamOptions.find((option) => option.key === selectedTeamKey);
    if (!selected || !(selected.row?.entriesByYear instanceof Map)) return;

    const seen = new Set();
    const logos = [];
    const entries = Array.from(selected.row.entriesByYear.entries())
      .map(([year, entry]) => ({ year: Number(year), entry }))
      .filter(({ year }) => Number.isFinite(year))
      .sort((a, b) => a.year - b.year);

    for (const { year, entry } of entries) {
      const url = normalizeUrl(secondaryOnly?.checked ? entry?.smallLogoURL : entry?.primaryLogoURL);
      if (!url || seen.has(url)) continue;
      seen.add(url);
      if (isHidden(selected.key, url)) continue;
      logos.push({ url, firstYear: year });
    }

    const fragment = document.createDocumentFragment();
    for (const logo of logos) {
      const item = buildLogoItem(selected.key, logo.url);
      const tooltip = window.DBLLogoYearTooltip;
      tooltip?.attach(item, tooltip.rangeFor(selected.row.entriesByYear, logo.url,
        secondaryOnly?.checked ? 'secondary' : 'primary'));
      fragment.appendChild(item);
    }
    logoBox.appendChild(fragment);
    logoLoader.start();
  }

  function buildLogoItem(teamKey, url) {
    const item = document.createElement('div');
    item.className = 'logos-by-team-logo';
    item.tabIndex = 0;
    item.setAttribute('role', 'button');
    item.setAttribute('aria-label', 'Select logo');

    const image = document.createElement('img');
    image.alt = '';
    image.loading = 'eager';
    image.decoding = 'async';
    image.setAttribute('aria-hidden', 'true');
    logoLoader.add(item, image, url);

    const hideButton = document.createElement('button');
    hideButton.type = 'button';
    hideButton.className = 'logos-by-team-hide-action';
    hideButton.textContent = 'Hide';

    item.addEventListener('click', (event) => {
      if (event.target === hideButton) return;
      const wasSelected = item.classList.contains('is-selected');
      clearSelection();
      if (!wasSelected) item.classList.add('is-selected');
    });

    item.addEventListener('keydown', (event) => {
      if (event.key !== 'Enter' && event.key !== ' ') return;
      event.preventDefault();
      const wasSelected = item.classList.contains('is-selected');
      clearSelection();
      if (!wasSelected) item.classList.add('is-selected');
    });

    hideButton.addEventListener('click', (event) => {
      event.stopPropagation();
      hideLogo(teamKey, url);
      logoLoader.remove(item);
      item.remove();
    });

    item.append(image, hideButton);
    return item;
  }

  function clearSelection() {
    logoBox.querySelectorAll('.logos-by-team-logo.is-selected').forEach((item) => {
      item.classList.remove('is-selected');
    });
  }

  function isHidden(teamKey, url) {
    const hidden = hiddenByTeam[teamKey];
    return Array.isArray(hidden) && hidden.includes(url);
  }

  function hideLogo(teamKey, url) {
    const hidden = Array.isArray(hiddenByTeam[teamKey])
      ? hiddenByTeam[teamKey].slice()
      : [];
    if (!hidden.includes(url)) hidden.push(url);
    hiddenByTeam = {
      ...hiddenByTeam,
      [teamKey]: hidden,
    };
    saveHiddenLogos();
  }

  function loadHiddenLogos() {
    try {
      const raw = localStorage.getItem(HIDDEN_LOGOS_KEY);
      if (!raw) return {};
      const parsed = JSON.parse(raw);
      return parsed && typeof parsed === 'object' && !Array.isArray(parsed)
        ? parsed
        : {};
    } catch (error) {
      console.warn('Could not restore hidden Logos by Team choices.', error);
      return {};
    }
  }

  function saveHiddenLogos() {
    try {
      localStorage.setItem(HIDDEN_LOGOS_KEY, JSON.stringify(hiddenByTeam));
    } catch (error) {
      console.warn('Could not save hidden Logos by Team choices.', error);
    }
  }

  function normalizeUrl(value) {
    return typeof value === 'string' ? value.trim() : '';
  }
})();
