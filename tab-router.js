(() => {
  if (window.DBLTabRouter) return;

  const tabBar = document.querySelector('.tab-bar');
  if (!tabBar) return;

  const ACTIVE_TAB_KEY = 'zengm-companion-active-tab:v1';
  const PANEL_BY_TAB_ID = {
    homeTabBtn: 'homePanel',
    cardsTabBtn: 'cardsPanel',
    barChartRaceTabBtn: 'barChartRacePanel',
    storylinesTabBtn: 'storylinesPanel',
    encyclopediaTabBtn: 'encyclopediaPanel',
    logosTabBtn: 'logosPanel',
    logosByYearTabBtn: 'logosByYearPanel',
    logosByTeamTabBtn: 'logosByTeamPanel',
    colorSchemesTabBtn: 'colorSchemesPanel',
    bannersTabBtn: 'bannersPanel',
    headshotBackgroundsTabBtn: 'headshotBackgroundsPanel',
    uniformsTabBtn: 'uniformsPanel',
    rankingsTabBtn: 'rankingsPanel',
    championGridTabBtn: 'championGridPanel',
    allTimeLeadersTabBtn: 'allTimeLeadersPanel',
    teamLeadersTabBtn: 'teamLeadersPanel',
    ratingsTabBtn: 'ratingsPanel',
    playerStocksTabBtn: 'playerStocksPanel',
    draftClassStrengthTabBtn: 'draftClassStrengthPanel',
    playersOfMonthTabBtn: 'playersOfMonthPanel',
    hallOfFameTabBtn: 'hallOfFamePanel',
    recentRetireesTabBtn: 'recentRetireesPanel',
    deadPlayersTabBtn: 'deadPlayersPanel',
    retiredNumbersTabBtn: 'retiredNumbersPanel',
    recordsTabBtn: 'recordsPanel',
    notesTimelineTabBtn: 'notesTimelinePanel',
    shootoutRecordsTabBtn: 'shootoutRecordsPanel',
    teamsTabBtn: 'teamsPanel',
    familiesTabBtn: 'familiesPanel',
    newsTabBtn: 'newsPanel',
    rivalsTabBtn: 'rivalsPanel',
    financesTabBtn: 'financesPanel',
    draftProspectsTabBtn: 'draftProspectsPanel',
    collegesTabBtn: 'collegesPanel',
    settingsTabBtn: 'settingsPanel',
  };

  let activeTabId = null;
  const controlsPanel = document.getElementById('leagueControlsPanel');

  // Reuse the original tab tree: all feature listeners and shortcuts stay live.
  const mobileToggle = document.getElementById('mobileNavToggle');
  const mobileClose = document.getElementById('mobileNavClose');
  const mobileBackdrop = document.getElementById('mobileNavBackdrop');
  const mobileMedia = window.matchMedia('(max-width: 820px), (any-pointer: coarse) and (max-width: 1100px)');
  // Measure the last control, not scrollWidth, which includes open menus.
  // Full text stays in the DOM for saved shortcuts and accessible labels.
  function fitDesktopNav() {
    if (mobileMedia.matches) {
      delete tabBar.dataset.fit;
      return;
    }
    const last = tabBar.lastElementChild;
    if (!last) return;
    const right = tabBar.getBoundingClientRect().right;
    for (const mode of ['full','tight','short','tiny']) {
      tabBar.dataset.fit = mode;
      if (last.getBoundingClientRect().right <= right - (mode === 'full' ? 9 : 6)) break;
    }
  }
  fitDesktopNav();
  if (window.ResizeObserver) {
    const sizes = new ResizeObserver(fitDesktopNav);
    sizes.observe(tabBar);
    const count = document.getElementById('shortcutsCount');
    if (count) sizes.observe(count);
  } else window.addEventListener('resize', fitDesktopNav);
  mobileMedia.addEventListener?.('change', fitDesktopNav);
  document.fonts?.ready.then(fitDesktopNav);

  let drawerOpen = false;
  const previousInert = new Map();

  function lockBackground(lock) {
    if (!lock) {
      for (const [node, wasInert] of previousInert) node.inert = wasInert;
      previousInert.clear();
      return;
    }
    // Keep the drawer and hamburger accessible while preventing background taps/focus.
    const nodes = document.querySelectorAll('.page > :not(#mainNavigation):not(#mobileNavBackdrop), .topbar-actions, #headerNewLeagueFileBtn');
    for (const node of nodes) {
      previousInert.set(node, node.inert);
      node.inert = true;
    }
  }

  function setDrawer(open, {restoreFocus = true} = {}) {
    open = Boolean(open && mobileMedia.matches && mobileToggle && mobileBackdrop);
    const changed = drawerOpen !== open;
    drawerOpen = open;
    tabBar.classList.toggle('is-mobile-open', open);
    document.documentElement.classList.toggle('dbl-mobile-nav-open', open);
    tabBar.inert = mobileMedia.matches && !open;
    mobileToggle?.setAttribute('aria-expanded', String(open));
    mobileToggle?.setAttribute('aria-label', open ? 'Close navigation' : 'Open navigation');
    if (mobileBackdrop) mobileBackdrop.hidden = !open;
    if (!changed) return;
    lockBackground(open);
    if (open) {
      // Expand the current category and keep the original accordion controls.
      const active = tabBar.querySelector('.tab-btn.active');
      const group = active?.closest('.tab-group');
      closeGroups(group || null);
      if (group) group.open = true;
      tabBar.scrollTop = 0;
      mobileClose?.focus({preventScroll:true});
    } else {
      closeGroups();
      if (restoreFocus && mobileMedia.matches) mobileToggle?.focus({preventScroll:true});
    }
  }

  mobileToggle?.addEventListener('click', () => setDrawer(!drawerOpen));
  mobileClose?.addEventListener('click', () => setDrawer(false));
  mobileBackdrop?.addEventListener('click', () => setDrawer(false));
  const syncDrawerMode = () => setDrawer(false, {restoreFocus:false});
  if (mobileMedia.addEventListener) mobileMedia.addEventListener('change', syncDrawerMode);
  else mobileMedia.addListener?.(syncDrawerMode);
  syncDrawerMode();

  document.addEventListener('keydown', event => {
    if (!drawerOpen) return;
    if (event.key === 'Escape') {
      event.preventDefault();
      setDrawer(false);
      return;
    }
    if (event.key !== 'Tab') return;
    const focusable = [mobileToggle, ...tabBar.querySelectorAll('button:not([disabled]), summary')]
      .filter(node => node && node.getClientRects().length);
    if (!focusable.length) return;
    const first = focusable[0], last = focusable[focusable.length - 1];
    if (event.shiftKey && document.activeElement === first) {
      event.preventDefault(); last.focus();
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault(); first.focus();
    }
  });

  function getGroups() {
    return Array.from(tabBar.querySelectorAll('.tab-group'));
  }

  function closeGroups(except = null) {
    for (const group of getGroups()) {
      if (group !== except) group.open = false;
    }
  }

  function syncActiveGroup(button) {
    for (const group of getGroups()) {
      group.classList.toggle('has-active', Boolean(button && group.contains(button)));
    }
  }

  for (const group of getGroups()) {
    group.addEventListener('toggle', () => {
      if (group.open) closeGroups(group);
    });
  }

  document.addEventListener('click', (event) => {
    if (!tabBar.contains(event.target) && !mobileToggle?.contains(event.target)) closeGroups();
  });

  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape') closeGroups();
  });

  function getPanelId(button) {
    if (!(button instanceof HTMLElement)) return '';
    return button.dataset.panelId || PANEL_BY_TAB_ID[button.id] || '';
  }

  function activate(button, { persist = true, source = 'click' } = {}) {
    if (!(button instanceof HTMLElement)) return false;

    const panelId = getPanelId(button);
    const panel = panelId ? document.getElementById(panelId) : null;
    if (!panel) return false;

    document.querySelectorAll('.page > .panel[id]').forEach((section) => {
      section.hidden = section !== panel;
    });

    document.querySelectorAll('.tab-btn').forEach((tabButton) => {
      const selected = tabButton === button;
      tabButton.classList.toggle('active', selected);
      tabButton.setAttribute('aria-selected', selected ? 'true' : 'false');
    });

    panel.hidden = false;
    // The encyclopedia is independent of the uploaded league. Keep the shared
    // league-upload controls on the other views without clearing their data.
    if (controlsPanel) controlsPanel.hidden = panelId === 'homePanel' || panelId === 'encyclopediaPanel';
    activeTabId = button.id || null;
    syncActiveGroup(button);

    if (persist && activeTabId) {
      try {
        sessionStorage.setItem(ACTIVE_TAB_KEY, activeTabId);
      } catch (error) {
        // Navigation still works without session storage.
      }
    }

    window.dispatchEvent(new CustomEvent('dbl:tab-change', {
      detail: {
        tabId: activeTabId,
        panelId,
        source,
      },
    }));

    if (source === 'click') {
      const group = button.closest('.tab-group');
      if (group) group.open = false;
    }
    if (drawerOpen) {
      setDrawer(false);
      window.scrollTo(0, 0);
    }

    return true;
  }

  function activateById(tabId, options) {
    const button = document.getElementById(tabId);
    return activate(button, options);
  }

  function openTabAtStartup() {
    // Restore the last active tab on F5/Ctrl+R, but keep Home as the entry
    // point on a new visit. Session storage is per browser tab.
    let savedTabId = '';
    try {
      const navigation = window.performance?.getEntriesByType?.('navigation')?.[0];
      const isReload = navigation
        ? navigation.type === 'reload'
        : window.performance?.navigation?.type === 1;
      if (isReload) savedTabId = sessionStorage.getItem(ACTIVE_TAB_KEY) || '';
    } catch (_) {
      // Storage or navigation timing may be unavailable.
    }
    if (savedTabId && activateById(savedTabId, {
      persist: false, source: 'restore'
    })) return;
    // Persist the actual landing tab so refreshing Home never resurrects a
    // stale tab ID from a previous visit.
    activateById('homeTabBtn', { persist: true, source: 'startup' });
  }

  // Jump to a random real page using the SAME tab click path as the menu.
  // This preserves each feature's existing click hooks and tab-change events.
  const randomizeButton = document.getElementById('randomizePageBtn');
  randomizeButton?.addEventListener('click', () => {
    const pages = [...tabBar.querySelectorAll('.tab-btn')].filter(button =>
      !button.disabled && document.getElementById(getPanelId(button)));
    const alternatives = pages.filter(button => button.id !== activeTabId);
    const choices = alternatives.length ? alternatives : pages;
    if (!choices.length) return;
    const selected = choices[Math.floor(Math.random() * choices.length)];
    selected.click();
    // Open at the beginning instead of carrying over scroll from last page.
    window.scrollTo(0, 0);
  });

  tabBar.addEventListener('click', (event) => {
    const button = event.target.closest('.tab-btn');
    if (!button || !tabBar.contains(button)) return;

    // Existing feature scripts can continue doing their tab-specific refresh
    // work. This runs after those target listeners and normalizes the final UI.
    window.queueMicrotask(() => {
      activate(button, { persist: true, source: 'click' });
    });
  });

  window.DBLTabRouter = {
    activate,
    activateById,
    getActiveTabId: () => activeTabId,
    getPanelId,
    closeGroups,
  };

  syncActiveGroup(tabBar.querySelector('.tab-btn.active'));
  window.queueMicrotask(openTabAtStartup);
})();
