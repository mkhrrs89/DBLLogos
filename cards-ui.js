(() => {
  'use strict';
  const api = window.DBLCardEngine;
  const psychedelic = window.DBLUndergroundCards;
  const cardLightbox = window.DBLCardLightbox;
  const CARDS_SUBTAB_KEY = 'dbl-cards-active-subtab:v1';
  const panel = document.getElementById('cardsPanel');
  const status = document.getElementById('cardsStatus');
  const saveStatus = document.getElementById('cardsSaveStatus');
  const packStage = document.getElementById('cardsPackStage');
  const packsOpenedTotal = document.getElementById('cardsPacksOpenedTotal');
  const openBtn = document.getElementById('cardsOpenPackBtn');
  const packLimitStatus = document.getElementById('cardsPackLimitStatus');
  const packLimits = window.DBLCardPackLimits;
  const actions = document.getElementById('cardsPackActions');
  const revealBtn = document.getElementById('cardsRevealAllBtn');
  const againBtn = document.getElementById('cardsNextPackBtn');
  const counter = document.getElementById('cardsCollectionStats');
  const gallery = document.getElementById('cardsCollection');
  const galleryCount = document.getElementById('cardsCollectionCount');
  const selectToggle = document.getElementById('cardsSelectToggleBtn');
  const selectionActions = document.getElementById('cardsSelectionActions');
  const selectionCount = document.getElementById('cardsSelectionCount');
  const selectVisibleBtn = document.getElementById('cardsSelectVisibleBtn');
  const deselectAllBtn = document.getElementById('cardsDeselectAllBtn');
  const deleteSelectedBtn = document.getElementById('cardsDeleteSelectedBtn');
  const cancelSelectionBtn = document.getElementById('cardsCancelSelectionBtn');
  const selectionFeedback = document.getElementById('cardsSelectionFeedback');
  const search = document.getElementById('cardsSearch');
  const rarityFilter = document.getElementById('cardsRarityFilter');
  const teamFilter = document.getElementById('cardsTeamFilter');
  const favoritesFilter = document.getElementById('cardsFavoritesFilter');
  const hideHeritage = document.getElementById('cardsHideHeritage');
  const mixedPackType = document.getElementById('cardsMixedPackType');
  const toppsPackType = document.getElementById('cardsToppsPackType');
  const topps69PackType=document.getElementById('cardsTopps69PackType');
  const undergroundPackType = document.getElementById('cardsUndergroundPackType');
  const order = document.getElementById('cardsSort');
  const loadMore = document.getElementById('cardsShowMoreBtn');
  const clearBtn = document.getElementById('cardsClearCollectionBtn');
  const exportBtn = document.getElementById('cardsExportCollectionBtn');
  const mergeBtn = document.getElementById('cardsMergeCollectionBtn');
  const mergeFile = document.getElementById('cardsImportCollectionFile');
  const mergeFeedback = document.getElementById('cardsMergeFeedback');
  const allCollectionsGrid = document.getElementById('cardsAllCollectionsGrid');
  const marketGrid = document.getElementById('cardsMarketOffers');
  const marketStatus = document.getElementById('cardsMarketStatus');
  const marketOverlay = document.getElementById('cardsMarketOverlay');
  const marketModalTitle = document.getElementById('cardsMarketModalTitle');
  const marketModalIntro = document.getElementById('cardsMarketModalIntro');
  const marketWantValue = document.getElementById('cardsMarketWantValue');
  const marketGiveValue = document.getElementById('cardsMarketGiveValue');
  const marketSearch = document.getElementById('cardsMarketSearch');
  const marketOwnCards = document.getElementById('cardsMarketMyCards');
  const marketFeedback = document.getElementById('cardsMarketOfferFeedback');
  const marketSubmit = document.getElementById('cardsMarketSubmit');
  const marketClose = document.getElementById('cardsMarketModalClose');
  const marketCancel = document.getElementById('cardsMarketCancel');
  const tabs = [
    ['cardsPacksTab', 'cardsPackView'],
    ['cardsCollectionTab', 'cardsCollectionView'],
    ['cardsMarketTab', 'cardsMarketView'],
    ['cardsAllCollectionsTab', 'cardsAllCollectionsView'],
    ['cardsChecklistTab', 'cardsChecklistView'],
    ['cardsBackgroundTestTab', 'cardsBackgroundTestView'],
    ['cardsDisplayBinderTab', 'cardsDisplayBinderView']
  ].map(([tab, view]) => [document.getElementById(tab), document.getElementById(view)]);
  const checklistBack = document.getElementById('cardsChecklistBack');
  const checklistStats = document.getElementById('cardsChecklistStats');
  const checklistFranchises = document.getElementById('cardsChecklistFranchises');
  const checklistSearch = document.getElementById('cardsChecklistSearch');
  const checklistRarity = document.getElementById('cardsChecklistRarity');
  const checklistOwnership = document.getElementById('cardsChecklistOwnership');
  const checklistSort = document.getElementById('cardsChecklistSort');
  const checklistCaption = document.getElementById('cardsChecklistCaption');
  const checklistSeriesContext = document.getElementById('cardsChecklistSeriesContext');
  const checklistDescription = document.getElementById('cardsChecklistDescription');
  const checklistFranchiseDescription = document.getElementById('cardsChecklistFranchiseDescription');
  const checklistNote = document.getElementById('cardsChecklistNote');
  const checklistList = document.getElementById('cardsChecklistList');
  const checklistMore = document.getElementById('cardsChecklistMore');
  const checklistViewMode = document.getElementById('cardsChecklistViewMode');
  if (!api || !panel || !status || !saveStatus || !packStage || !packsOpenedTotal || !openBtn ||
      !actions || !revealBtn || !againBtn || !packLimitStatus || !counter || !gallery ||
      !galleryCount || !selectToggle || !selectionActions || !selectionCount ||
      !selectVisibleBtn || !deselectAllBtn || !deleteSelectedBtn ||
      !cancelSelectionBtn || !selectionFeedback ||
      !search || !rarityFilter || !teamFilter ||
      !favoritesFilter || !mixedPackType || !toppsPackType || !undergroundPackType || !psychedelic || !order || !loadMore ||
      !clearBtn || !exportBtn || !mergeBtn || !mergeFile || !mergeFeedback ||
      !allCollectionsGrid || !marketGrid || !marketStatus || !marketOverlay ||
      !marketModalTitle || !marketModalIntro || !marketWantValue || !marketGiveValue ||
      !marketSearch || !marketOwnCards || !marketFeedback || !marketSubmit ||
      !marketClose || !marketCancel ||
      tabs.some(([tab, view]) => !tab || !view) ||
      !checklistStats || !checklistFranchises || !checklistSearch || !checklistRarity ||
      !checklistOwnership || !checklistSort || !checklistCaption ||
      !checklistList || !checklistMore || !checklistSeriesContext ||
      !checklistDescription || !checklistFranchiseDescription || !checklistNote) return;

  const MARKET_TAB_INDEX = tabs.findIndex(([tab]) => tab.id === 'cardsMarketTab');
  const ALL_COLLECTIONS_TAB_INDEX = tabs.findIndex(([tab]) => tab.id === 'cardsAllCollectionsTab');
  const CHECKLIST_TAB_INDEX = tabs.findIndex(([tab]) => tab.id === 'cardsChecklistTab');
  const BACKGROUND_TEST_TAB_INDEX = tabs.findIndex(([tab]) => tab.id === 'cardsBackgroundTestTab');
  const DISPLAY_BINDER_TAB_INDEX = tabs.findIndex(([tab]) => tab.id === 'cardsDisplayBinderTab');
  // Collection entries are explicit so future sets can have their own covers.
  const CARD_COLLECTIONS = [
    {
      series: 0,
      name: 'Heritage',
      subtitle: 'The original DBL collection',
      establishedIrl: 'Nov 9, 2026',
      establishedInGame: '1968'
    },
    {
      series: 1,
      name: '1968 Topps',
      subtitle: '1968 test issue · Base, rookies & uniform inserts',
      establishedIrl: 'Nov 10, 2026',
      establishedInGame: '1968'
    },
    {
      series: 2,
      name: 'Background Test',
      subtitle: 'On-device background removal · Current OVR 50+ · Plain packs',
      establishedIrl: 'Nov 12, 2026',
      establishedInGame: 'Current season'
    },
    {
      series: 3, name: '1968 Underground',
      subtitle: 'Psychedelic press · New Breed rookies · Headliners inserts',
      establishedIrl: 'Nov 20, 2026', establishedInGame: '1968'
    }
  ];
  CARD_COLLECTIONS.push({series:4,name:'Topps 1969',subtitle:'1969 player issue · Base, rookies & uniforms',establishedIrl:'Dec 2, 2026',establishedInGame:'1969'});
  let activeChecklistSeries = 0;
  const tierIndex = Object.fromEntries(api.rarities.map((r, i) => [r.id, i]));
  // Sorting preference (highest first): Mythical, Black Label,
  // Refractor, Topps Uniform, Chrome, Team Season, 1968 Topps Base,
  // Background Test, standard Base. This affects display order only;
  // pack odds, underlying editions and hidden-rarity behavior are unchanged.
  tierIndex['topps-1968-uniform'] = 1.5;
  tierIndex['topps-1969-uniform'] = 1.5;
  tierIndex['topps-1969'] = .5;
  tierIndex['team-season'] = .75;
  tierIndex['moment'] = 1.7;
  tierIndex['topps-1968'] = .5;
  tierIndex['background-test'] = .25;
  tierIndex['underground-1968'] = .52;
  tierIndex['underground-headliner'] = 1.6;
  tierIndex['underground-nickname'] = 1.65;
  const tierMap = Object.fromEntries(api.rarities.map(r => [r.id, r]));
  // Autographs sort between Black Label and Refractor, regardless of
  // their underlying card edition. This changes display order only.
  const TEAM_VARIANT_SORT = Object.freeze({base:.75,bronze:1.2,silver:1.8,gold:2.4});
  const teamVariant = card => ['base','bronze','silver','gold'].includes(card?.teamVariant)
    ? card.teamVariant : 'base';
  const teamVariantName = card => {
    const value=teamVariant(card);
    return value[0].toUpperCase()+value.slice(1);
  };
  const raritySortRank = card => card?.type==='team-season'
    ? TEAM_VARIANT_SORT[teamVariant(card)]
    : card.autograph === true &&
      !tierMap[card.rarity]?.mythical && card.rarity !== 'black-label'
      ? 2.5 : (tierIndex[card.rarity] ?? -1);

  // Undiscovered editions must never appear in the checklist or public
  // progress totals, even for players who meet their hidden requirements.
  const checklistTiers = api.rarities.filter(r => !r.mythical && !r.insert);
  const insertTier = api.rarities.find(r => r.insert);
  const completionTiers = [...checklistTiers, ...(insertTier ? [insertTier] : []), api.rarities.find(r => r.id === 'moment')];
  const toppsCompletionTiers = api.rarities.filter(r =>
    r.id === 'topps-1968' || r.id === 'topps-1968-uniform');
  const undergroundCompletionTiers = api.rarities.filter(r =>
    r.id === 'underground-1968' || r.id === 'underground-headliner' ||
    r.id === 'underground-nickname');
  const topps69Tiers=api.rarities.filter(r=>r.id==='topps-1969'||r.id==='topps-1969-uniform');
  const activeCompletionTiers = () => activeChecklistSeries===4?topps69Tiers:activeChecklistSeries === 1
    ? toppsCompletionTiers : activeChecklistSeries === 3
      ? undergroundCompletionTiers : completionTiers;
  const isTeamSeason = card => card?.type === 'team-season';
  // Finish (champion, finalist, playoffs) describes team performance;
  // edition (Base/Bronze/Silver/Gold) controls the collectible artwork.
  const isMetalTeam = card => isTeamSeason(card) && teamVariant(card)!=='base';
  const isToppsPlayer = card => card?.type === 'topps-player';
  const isToppsUniform = card => card?.type === 'topps-uniform' || card?.type === 'topps-1969-uniform';
  const isBackgroundTest = card => card?.type === 'background-test';
  const isUnderground = card => card?.type === 'underground-player';
  const make = (tag, cls, value) => {
    const node = document.createElement(tag);
    if (cls) node.className = cls;
    if (value !== undefined) node.textContent = String(value);
    return node;
  };
  const format = (v, d = 0) => Number.isFinite(v)
    ? v.toLocaleString('en-US', {minimumFractionDigits: d, maximumFractionDigits: d})
    : '—';
  const reduced = () => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  let busy = false;
  let clearing = false;
  let transferBusy = false;
  let selectionMode = false;
  let deletingSelected = false;
  const selectedCardIds = new Set();
  let packToken = 0;
  let packCards = [];
  const closeCardLightbox = immediate => cardLightbox?.close(immediate);
  let packType = 'mixed';
  let packResetTimer = null;
  let limit = 36;
  let lastFileState = '';
  let nameFitScheduled = false;
  let activeCardsSubtab = 0;
  const displayBinder = window.DBLDisplayBinder?.init({
    view:tabs[DISPLAY_BINDER_TAB_INDEX][1],api,cardElement,scheduleFit:scheduleNameFit,
    onOpen:()=>openCardsSubtab(DISPLAY_BINDER_TAB_INDEX,true),
    canHold:element=>!selectionMode&&!panel.hidden&&(gallery.contains(element)||packStage.contains(element)||tabs[DISPLAY_BINDER_TAB_INDEX][1].contains(element))
  });
  let activeMarketOffer = null, marketTradeBusy = false;
  let marketPreviousFocus = null, marketScrollBefore = '';
  const marketSelection = new Map();
  let checklistLimit = 80;
  const checklistOpenGroups = new Set();
  let checklistArtObserver = null;
  let checklistArtPending = new WeakMap();
  let franchiseSortKey = 'franchise';
  let franchiseSortDirection = 'asc';

  // The outer name field clips nothing except true overflow; squeeze the
  // actual surname letters horizontally to fit. Measure LAYOUT width here,
  // not getBoundingClientRect(): pack entrance effects and 3D card flips
  // transform that visual rectangle and falsely report narrower text.
  function fitName(name) {
    const glyphs = name.querySelector('.dbl-cards-surname-glyphs');
    if (!glyphs) return;
    const available = name.clientWidth;
    if (available <= 0) return; // The cards panel may still be hidden.
    // scrollWidth/offsetWidth ignore transient transforms and remain reliable
    // while the sealed back rotates away to reveal the front.
    const natural = Math.max(glyphs.scrollWidth || 0, glyphs.offsetWidth || 0);
    if (natural <= 0) return;
    const innerWidth = Math.max(1, available - 7); // breathing room at right edge
    glyphs.style.transformOrigin = 'left center';
    glyphs.style.transform = natural > innerWidth
      ? 'scaleX(' + Math.min(1, innerWidth / natural).toFixed(5) + ')'
      : '';
  }
  // The 1968 Topps uniform title uses the same upright display font as
  // player names. Compress only the GLYPHS, not the printed card or photo.
  // Keep a one-line, centered wordmark even for very long franchise names.
  function fitUniformName(name) {
    const glyphs = name.querySelector('.dbl-topps-uniform-name-glyphs');
    if (!glyphs) return;
    const available = name.clientWidth;
    if (available <= 0) return;
    // Layout widths avoid distortion from pack-flip and entrance transforms.
    const natural = Math.max(glyphs.scrollWidth || 0, glyphs.offsetWidth || 0);
    if (natural <= 0) return;
    const innerWidth = Math.max(1, available - 6);
    glyphs.style.transformOrigin = 'center center';
    glyphs.style.transform = natural > innerWidth
      ? 'scaleX(' + Math.min(1, innerWidth / natural).toFixed(5) + ')'
      : '';
  }
  function uniformName(text, cls) {
    const name = make('strong', cls + ' dbl-topps-uniform-fit-name');
    name.appendChild(make('span', 'dbl-topps-uniform-name-glyphs', text));
    return name;
  }
  // The nickname set has short and very long printed nicknames. Fit the
  // actual one-line lettering to the available banner width, rather than
  // estimating by number of characters. Use layout widths (not transformed
  // lightbox rectangles) so flipping and zooming won't skew the result.
  function fitNickname(name) {
    const row = name.parentElement;
    if (!row || typeof window.getComputedStyle !== 'function') return;
    const available = row.clientWidth - 14; // keep margin from both edges
    if (available <= 0 || row.clientHeight <= 0) return;
    // Reset to its responsive CSS baseline before each measurement, so a
    // resize or a loaded webfont doesn't compound the prior fitted size.
    name.style.fontSize = '';
    const naturalWidth = name.scrollWidth;
    const baseline = Number.parseFloat(window.getComputedStyle(name).fontSize);
    if (!naturalWidth || !Number.isFinite(baseline) || baseline <= 0) return;
    const byWidth = baseline * available / naturalWidth;
    const byHeight = row.clientHeight * .82;
    name.style.fontSize = Math.max(7, Math.min(byWidth, byHeight)).toFixed(2) + 'px';
  }
  // Keep the complete historical masthead centered, even when a narrow
  // card or a substitute font would otherwise push the last letters off.
  function fitTeamSeasonMasthead(masthead) {
    const glyphs = masthead.querySelector('.dbl-cards-team-season-masthead-glyphs');
    if (!glyphs || masthead.clientWidth <= 0) return;
    const natural = Math.max(glyphs.scrollWidth || 0, glyphs.offsetWidth || 0);
    if (natural <= 0) return;
    const available = masthead.clientWidth * .97;
    glyphs.style.transform = natural > available
      ? 'scaleX(' + (available / natural).toFixed(5) + ')'
      : '';
  }
  // The 1969 pennant has two independently fitted lines. Measure intrinsic
  // layout widths, not transformed bounds, so flips/zoom cannot affect fit.
  function fitTopps69Name(name) {
    const glyphs = name.querySelector('.dbl-topps69-name-glyphs');
    if (!glyphs || name.clientWidth <= 0) return;
    const natural = Math.max(glyphs.scrollWidth || 0, glyphs.offsetWidth || 0);
    if (natural <= 0) return;
    // Leave one pixel for rounding and the pennant's inner border.
    const available = Math.max(1, name.clientWidth - 1);
    glyphs.style.transform = natural > available
      ? 'scaleX(' + (available / natural).toFixed(6) + ')'
      : '';
  }
  function topps69NameLine(tag, cls, text) {
    const line = make(tag, cls);
    line.appendChild(make('span', 'dbl-topps69-name-glyphs', text));
    return line;
  }
  function fitCardNames(root) {
    if (!root) return;
    for (const name of root.querySelectorAll?.('.dbl-cards-name') || [])
      fitName(name);
    for (const name of root.querySelectorAll?.('.dbl-topps-uniform-fit-name') || [])
      fitUniformName(name);
    for (const name of root.querySelectorAll?.('.dbl-topps69-first, .dbl-topps69-last') || [])
      fitTopps69Name(name);
    for (const name of root.querySelectorAll?.('.dbl-nickname-billboard-type') || [])
      fitNickname(name);
    for (const masthead of root.querySelectorAll?.('.dbl-cards-team-season-masthead') || [])
      fitTeamSeasonMasthead(masthead);
  }
  function fitLightboxNames() {
    fitCardNames(cardLightbox?.container);
  }
  function fitVisibleNames() {
    // A pack/collection can have dozens of costly photo-backed cards.
    // Never measure all of them in an animation frame while a card zooms.
    const focused = cardLightbox?.container;
    if (focused) fitCardNames(focused);
    else for (const root of [gallery, packStage, marketGrid, checklistList, displayBinder?.sheet]) fitCardNames(root);
  }
  function scheduleNameFit() {
    if (nameFitScheduled) return;
    nameFitScheduled = true;
    const run = () => {
      nameFitScheduled = false;
      fitVisibleNames();
    };
    if (typeof window.requestAnimationFrame === 'function') {
      window.requestAnimationFrame(run);
    } else run();
  }

  function appendStat(parent, value, heading) {
    const box = make('span', 'dbl-cards-stat');
    box.appendChild(make('strong', '', value));
    box.appendChild(make('span', '', heading));
    parent.appendChild(box);
  }
  function marketMoney(value) {
    return '$' + format(value, 2);
  }
  // Track rendered market labels without retaining detached card DOM nodes.
  // Saving a PID multiplier can refresh visible pack cards in place, without
  // restarting card animations or flipping cards back over.
  const marketTags = new WeakMap();
  function marketTag(card) {
    const tag = make('span', 'dbl-cards-market-value');
    marketTags.set(tag, card);
    tag.appendChild(make('span', 'dbl-cards-market-caption', 'EST. VALUE'));
    tag.appendChild(make('strong', 'dbl-cards-market-price',
      marketMoney(api.marketValue(card))));
    tag.title = 'Fictional DBL card market estimate; not real money';
    return tag;
  }
  // Background Test is an experimental archive, not part of the visible binder.
  // Keep its saved ownership and backup data untouched.
  const binderItems = () => api.items.filter(card => !isBackgroundTest(card));
  function showCounters() {
    const s = api.status;
    const items = binderItems();
    // Reuse the same saved lifetime total displayed in My Collection.
    packsOpenedTotal.textContent = s.ready ? format(s.packs) : '—';
    counter.replaceChildren();
    // Only offer binder filters for hidden editions after the collector
    // actually owns one. Normal collection sorting and search still work.
    for (const tier of api.rarities.filter(r => r.mythical)) {
      const owned = items.some(card => card.rarity === tier.id);
      const option = Array.from(rarityFilter.options).find(o => o.value === tier.id);
      if (owned && !option) {
        const added = make('option', '', tier.label);
        added.value = tier.id;
        rarityFilter.appendChild(added);
      } else if (!owned && option) {
        if (rarityFilter.value === tier.id) rarityFilter.value = 'all';
        option.remove();
      }
    }
    appendStat(counter, format(s.packs), 'Packs opened');
    appendStat(counter, format(items.reduce((n,c) => n + c.count, 0)), 'Total cards');
    appendStat(counter, format(items.length), 'Unique editions');
    appendStat(counter, marketMoney(items.reduce((total, card) =>
      total + api.marketValue(card) * card.count, 0)),
      'Est. collection value');
    appendStat(counter, format(items.filter(c => c.series === 1)
      .reduce((n, c) => n + c.count, 0)), '1968 Topps pulls');
    appendStat(counter, format(items.filter(c => c.series === 3)
      .reduce((n, c) => n + c.count, 0)), 'Underground pulls');
    appendStat(counter, format(items.filter(c => isTeamSeason(c))
      .reduce((n, c) => n + c.count, 0)), 'Team Season inserts');
    appendStat(counter, format(items.filter(c => c.rarity === 'black-label')
      .reduce((n, c) => n + c.count, 0)), 'Black Label pulls');
    appendStat(counter, format(items.filter(c => c.autograph === true)
      .reduce((n, c) => n + c.count, 0)), 'Autograph pulls');
    const hiddenPulls = items.filter(c => tierMap[c.rarity]?.mythical)
      .reduce((n, c) => n + c.count, 0);
    if (hiddenPulls > 0) appendStat(counter, format(hiddenPulls), 'Mythical pulls');
    clearBtn.disabled = clearing || busy || transferBusy || deletingSelected ||
      s.merging || s.deletingCards || !s.ready || s.count === 0;
    exportBtn.disabled = !s.ready || clearing || transferBusy || deletingSelected ||
      s.merging || s.deletingCards;
    mergeBtn.disabled = !s.ready || busy || clearing || transferBusy || deletingSelected ||
      s.merging || s.deletingCards;
    updateSelectionControls();
    saveStatus.textContent = s.ready
      ? s.savedOK ? 'Collection saved locally in this browser.' :
        'Browser storage is unavailable. Collection may be lost after a refresh.'
      : 'Restoring your saved collection…';
  }
  const PACK_WINDOW_HOURS = 6;
  const packQuota = () => packLimits?.describe(packType) ||
    (packType === 'background-test'
      ? {available:true,unlimited:true}
      : {available:false,error:'Pack limit storage is unavailable.'});
  function packResetTime(milliseconds) {
    const when = new Date(milliseconds);
    const clock = when.toLocaleTimeString(undefined,{hour:'numeric',minute:'2-digit'});
    const today = new Date();
    const sameDay = when.getFullYear()===today.getFullYear() &&
      when.getMonth()===today.getMonth()&&when.getDate()===today.getDate();
    return sameDay ? clock : when.toLocaleDateString(undefined,
      {month:'short',day:'numeric'})+' at '+clock;
  }
  function showPackQuota(quota) {
    const label = packType === 'underground-1968' ? '1968 Underground' :
      packType === 'topps-1968' ? '1968 Topps' :
      packType === 'background-test' ? 'Background Test' : 'Heritage';
    if (packResetTimer !== null) {
      window.clearTimeout(packResetTimer);
      packResetTimer = null;
    }
    if (quota.error) {
      packLimitStatus.textContent = quota.error +
        ' Regular packs are paused to protect your existing allowance.';
    } else if (quota.unlimited) {
      packLimitStatus.textContent = 'Background Test: unlimited packs · no cooldown.';
    } else if (quota.resetAt) {
      packLimitStatus.textContent = label + ': ' + quota.remaining + ' of ' +
        quota.max + ' packs remaining · resets at ' + packResetTime(quota.resetAt) +
        '. Each variety has its own ' + PACK_WINDOW_HOURS + '-hour window.';
      const delay = quota.resetAt - Date.now();
      if (delay > 0) {
        packResetTimer = window.setTimeout(showStatus, Math.min(delay + 25,2147483647));
      }
    } else {
      packLimitStatus.textContent = label + ': ' + quota.max +
        ' of ' + quota.max + ' packs remaining · the ' +
        PACK_WINDOW_HOURS + '-hour window begins with the first opened pack.';
    }
  }
  function hasUnrevealedPulls() {
    return packCards.some(card => card.classList.contains('is-sealed'));
  }
  function showStatus() {
    const s = api.status;
    const show69=s.topps69Available===true;
    topps69PackType.hidden=!show69;
    for(const node of document.querySelectorAll('[data-topps69-gate]'))node.hidden=!show69;
    if(!show69&&packType==='topps-1969')packType='mixed';
    const fileKey = [s.hasFile, s.poolSize, s.toppsPoolSize,s.topps69PoolSize,show69,s.topps69PackReady,
      s.undergroundPoolSize, s.undergroundNicknamePoolSize,
      s.backgroundTestPoolSize, s.season,
      s.loading, s.problem, packType].join('|');
    if (fileKey !== lastFileState) {
      lastFileState = fileKey;
      if (s.problem) status.textContent = s.problem;
      else if (!s.hasFile) status.textContent =
        'Upload a league file to open packs. Your existing collection is available below.';
      else if (s.loading) status.textContent = 'Building cards from your league player archive…';
      else if (packType === 'background-test' && !s.backgroundTestPoolSize) status.textContent =
        'No current players with OVR 50+ are available for Background Test packs.';
      else if (packType === 'background-test') status.textContent =
        format(s.backgroundTestPoolSize) + ' current OVR 50+ players available. Open a Background Test-only pack.';
      else if (packType === 'underground-1968' && !s.undergroundPoolSize) status.textContent =
        'No 1968 Underground players yet. Upload an export containing the 1968 season.';
      else if (packType === 'underground-1968') status.textContent = '';
      else if(packType==='topps-1969'&&!s.topps69PackReady)status.textContent='Preparing the 1969 pack catalog from your current league file…';
      else if(packType==='topps-1969')status.textContent=format(s.topps69PoolSize-(s.topps69UniformPoolSize||0))+' Topps 1969 players · '+format(s.topps69UniformPoolSize||0)+' uniform inserts available.';
      else if (packType === 'topps-1968' && !s.toppsPoolSize) status.textContent =
        'No 1968 Topps cards are available. Upload a league export that includes the 1968 season.';
      else if (packType === 'topps-1968') status.textContent =
        format(s.toppsPoolSize) + ' 1968 Topps editions available. Open a five-card Topps-only pack.';
      else if (s.poolSize) status.textContent = '';
      else status.textContent =
        'Open the Cards tab to load players from the uploaded league file.';
    }
    // Collapse the header entirely when there is no status to display.
    status.closest('.dbl-cards-head').hidden = !status.textContent;
    const canOpenSelected = packType==='topps-1969'?s.topps69PackReady===true:packType === 'underground-1968'
      ? s.undergroundPoolSize > 0 : packType === 'topps-1968'
      ? s.toppsPoolSize > 0 : packType === 'background-test'
        ? s.backgroundTestPoolSize > 0 : s.poolSize > 0;
    const quota = packQuota();
    showPackQuota(quota);
    openBtn.disabled = hasUnrevealedPulls() || busy || clearing || transferBusy || deletingSelected ||
      s.merging || s.deletingCards || s.trading ||
      !s.ready || !canOpenSelected || s.loading || !quota.available;
    openBtn.textContent = busy ? 'Opening pack…' :
      !quota.available && !quota.error ? 'Pack limit reached · check reset time' :
      packType === 'underground-1968' ? 'Open Underground pack' :
      packType==='topps-1969'?'Open Topps 1969 pack':
      packType === 'topps-1968' ? 'Open 1968 Topps pack' :
      packType === 'background-test' ? 'Open Background Test pack' : 'Open five-card pack';
    mixedPackType.classList.toggle('is-selected', packType === 'mixed');
    toppsPackType.classList.toggle('is-selected', packType === 'topps-1968');
    undergroundPackType.classList.toggle('is-selected', packType === 'underground-1968');
    mixedPackType.setAttribute('aria-pressed', String(packType === 'mixed'));
    toppsPackType.setAttribute('aria-pressed', String(packType === 'topps-1968'));
    undergroundPackType.setAttribute('aria-pressed', String(packType === 'underground-1968'));
    mixedPackType.disabled = busy;
    toppsPackType.disabled = busy;
    topps69PackType.disabled=busy||!show69;topps69PackType.classList.toggle('is-selected',packType==='topps-1969');topps69PackType.setAttribute('aria-pressed',String(packType==='topps-1969'));
    undergroundPackType.disabled = busy;
  }
  // GitHub-hosted archival portraits for players without an export photo.
  // These are display-only: never store an era placeholder in saved cards.
  const ERA_CARD_PORTRAITS = [
    [1916, 1917, '1916-1917.jpg'],
    [1918, 1919, '1918-1919.jpg'],
    [1920, 1920, '1920.jpg'],
    [1921, 1923, '1921-1923.jpg'],
    [1924, 1926, '1924-1926.jpg'],
    [1927, 1929, '1927-1929.jpg'],
    [1930, 1936, '1930-1936.jpg'],
    [1937, 1939, '1937-1939.jpg'],
    [1940, 1941, '1940-1941.jpg'],
    [1942, 1945, '1942-1945.jpg'],
    [1946, 1949, '1946-1949.jpg'],
    [1950, 1959, '1950-1959.jpg'],
    [1960, 1965, '1960-1965.jpg'],
    [1966, 1966, '1966.jpg'],
    [1967, 1967, '1967.jpg'],
    [1968, 1968, '1968.jpg'],
    // No dedicated 1969 stock portrait exists yet; use the newest available
    // period portrait, including on Topps player cards and broken-photo fallbacks.
    [1969, 1969, '1968.jpg']
  ];
  function genericPhotoFor(card) {
    const year = Number(card?.era); // Stock year, or the card's peak OVR season.
    if (!Number.isInteger(year)) return '';
    const range = ERA_CARD_PORTRAITS.find(([first, last]) =>
      year >= first && year <= last);
    return range ? './assets/' + range[2] : '';
  }
  // One shared, verified stock-year map for standard cards AND Background
  // Test. Display-only, never stored as a player photograph or backup image.
  window.DBLCardEraStockPortrait = genericPhotoFor;

  function art(card) {
    const artArea = make('span', 'dbl-cards-art');
    const initials = card.name.split(/\s+/).slice(0, 2)
      .map(x => x[0] || '').join('').toUpperCase();
    artArea.appendChild(make('span', 'dbl-cards-initials', initials));
    const resolvePhotos = () => api.findPlayerPhotoSources?.(card) || [api.findPhoto(card)].filter(Boolean);
    const customPhotos = resolvePhotos();
    const genericPhoto = genericPhotoFor(card);
    if (customPhotos.length || genericPhoto) {
      const image = make('img', 'dbl-cards-player-photo');
      image.alt = '';
      image.width = 200;
      image.height = 300;
      image.style.width = '100%';
      image.style.height = '100%';
      image.style.maxWidth = '100%';
      image.style.maxHeight = '100%';
      image.loading = 'lazy';
      image.decoding = 'async';
      image.referrerPolicy = 'no-referrer';
      artArea.appendChild(image);
      window.DBLCardPortraitLoader.add(artArea, image, resolvePhotos, genericPhoto);
    }
    return artArea;
  }
  // Decide which *historical Team Season* logos need dark silhouette ink.
  // Sample only visible pixels, skipping transparent logo padding. Cache by
  // image source so repeated seasons and duplicate pulls stay inexpensive.
  const teamLogoToneCache = new Map();
  function measureTeamLogoTone(image) {
    try {
      const canvas = document.createElement('canvas');
      canvas.width = 48;
      canvas.height = 48;
      const ctx = canvas.getContext('2d', {willReadFrequently: true});
      if (!ctx) return null;
      ctx.drawImage(image, 0, 0, 48, 48);
      const data = ctx.getImageData(0, 0, 48, 48).data;
      let visible = 0, totalLight = 0, lightArea = 0, tanArea = 0;
      for (let i = 0; i < data.length; i += 4) {
        const alpha = data[i + 3] / 255;
        if (alpha < .08) continue;
        const r = data[i] / 255, g = data[i + 1] / 255, b = data[i + 2] / 255;
        const light = .2126 * r + .7152 * g + .0722 * b;
        visible += alpha;
        totalLight += alpha * light;
        if (light >= .73) lightArea += alpha;
        // Catch muted cream/gold/tan marks that disappear on the tan stock.
        if (light >= .48 && light < .83 && r >= g && g >= b * .93 &&
            r - g <= .28 && g - b <= .29) tanArea += alpha;
      }
      if (visible < 1) return false;
      const average = totalLight / visible;
      return average >= .68 || lightArea / visible >= .47 ||
        (average >= .51 && (lightArea / visible >= .28 ||
          tanArea / visible >= .48));
    } catch {
      // Cross-origin images without permission cannot be sampled.
      return null;
    }
  }
  function detectTeamLogoTone(image, source) {
    const apply = result => {
      // A result of null means unreadable, not that the logo is dark.
      image.classList.toggle('is-light-logo', result === true);
    };
    if (teamLogoToneCache.has(source)) {
      const saved = teamLogoToneCache.get(source);
      if (saved && typeof saved.then === 'function') void saved.then(apply);
      else apply(saved);
      return;
    }
    const immediate = measureTeamLogoTone(image);
    if (immediate !== null) {
      teamLogoToneCache.set(source, immediate);
      apply(immediate);
      return;
    }
    // Try an isolated CORS-enabled image for externally hosted logos.
    // Never alter the already-working displayed image or block its loading.
    if (!/^https?:\/\//i.test(source) || typeof window.Image !== 'function') {
      teamLogoToneCache.set(source, null);
      return;
    }
    const pending = new Promise(resolve => {
      const probe = new window.Image();
      probe.crossOrigin = 'anonymous';
      probe.onload = () => resolve(measureTeamLogoTone(probe));
      probe.onerror = () => resolve(null);
      probe.src = source;
    });
    teamLogoToneCache.set(source, pending);
    void pending.then(result => {
      teamLogoToneCache.set(source, result);
      apply(result);
    });
  }
  function teamCrest(card, inspectColor = false) {
    const crest = make('span', 'dbl-cards-team-crest');
    const placeholder = make('span', 'dbl-cards-team-initials', card.team || 'DBL');
    crest.appendChild(placeholder);
    const logo = api.findTeamLogo(card);
    if (logo) {
      const img = make('img', 'dbl-cards-team-logo');
      img.alt = '';
      img.width = 40;
      img.height = 40;
      img.loading = 'lazy';
      img.decoding = 'async';
      img.referrerPolicy = 'no-referrer';
      img.addEventListener('load', () => {
        placeholder.hidden = true;
        if (inspectColor) detectTeamLogoTone(img, logo);
      });
      img.addEventListener('error', () => {
        img.remove();
        placeholder.hidden = false;
      });
      crest.appendChild(img);
      img.src = logo;
      if (img.complete && img.naturalWidth > 0) {
        placeholder.hidden = true;
        if (inspectColor) detectTeamLogoTone(img, logo);
      }
    }
    return crest;
  }
  // Respect the export's first/last names when present. Older saved cards
  // only contain one full-name string, so reconstruct both lines for them.
  function nameParts(card) {
    const parts = api.findNameParts?.(card) || {};
    const first = String(parts.firstName || '').trim();
    const last = String(parts.lastName || '').trim();
    if (first || last) return {first: first || '', last: last || first};
    const name = String(card.name || 'Unknown player').trim();
    const breakAt = name.indexOf(' ');
    return breakAt < 0 ? {first: '', last: name} : {
      first: name.slice(0, breakAt), last: name.slice(breakAt + 1)
    };
  }
  // Plain-paper 1968 Topps test card fronts and statistics reverse.
  function toppsIdentity(card) {
    const num = api.findJersey?.(card);
    return make('span', 'dbl-topps-identity',
      (card.pos || '—') + ' | ' + (card.teamName || card.team || 'DBL') +
      (num ? ' | #' + num : ''));
  }
  function topps69Front(card) {
    const face=make('span','dbl-cards-face dbl-cards-front dbl-topps69-front');
    const picture=art(card);picture.classList.add('dbl-topps69-photo');face.appendChild(picture);
    const bar=make('span','dbl-topps69-bar');
    const ink=hex=>{const rgb=[1,3,5].map(i=>parseInt(hex.slice(i,i+2),16)/255).map(v=>v<=.04045?v/12.92:Math.pow((v+.055)/1.055,2.4));const l=rgb[0]*.2126+rgb[1]*.7152+rgb[2]*.0722;return l>.179?'#000':'#fff';};
    const primary=card.primaryColor||'#333333',tertiary=card.tertiaryColor||card.secondaryColor||'#ffffff';
    const pos=make('strong','dbl-topps69-position',card.pos||'—');pos.style.background=primary;pos.style.color=ink(primary);
    const flag=make('span','dbl-topps69-flag');
    flag.style.setProperty('--flag-color',tertiary);flag.style.color=ink(tertiary);
    const names=make('span','dbl-topps69-names');
    names.append(topps69NameLine('span','dbl-topps69-first',card.firstName||''),topps69NameLine('strong','dbl-topps69-last',card.lastName||card.name));
    flag.appendChild(names);bar.append(pos,flag);
    if(card.rookie)bar.appendChild(make('span','dbl-topps69-rookie','R'));
    face.append(bar,make('span','dbl-topps69-footer',(card.teamName||card.team||'DBL')+(card.jersey?' | #'+card.jersey:'')));
    return face;
  }
  function toppsPlayerFront(card) {
    const front = make('span', 'dbl-cards-face dbl-cards-front dbl-topps-front dbl-topps-player-front');
    if (card.rookie) front.classList.add('is-rookie');
    const portrait = art(card);
    portrait.classList.add('dbl-topps-photo');
    front.appendChild(portrait);
    if (card.rookie)
      front.appendChild(make('span', 'dbl-topps-rookie-rail', 'ROOKIE'));
    front.appendChild(uniformName(card.name, 'dbl-topps-player-name'));
    front.appendChild(toppsIdentity(card));
    return front;
  }
  // Uniform assets are ordinary files in the public GitHub Pages site:
  // assets/uniforms/1968/<historical-team>-home|away.png/webp/jpg.
  // Read the public GitHub directory once so filenames and extensions
  // (including uppercase .PNG) are matched exactly. An unavailable listing
  // gracefully falls back to checking the conventional asset paths.
  const uniformYear = card => card?.type==='topps-1969-uniform' ? 1969 : 1968;
  const uniformAssetRoot = year => './assets/uniforms/'+year+'/';
  const uniformImageResults = new Map();
  const uniformDirectoryPromises = new Map();
  function uniformKey(text) {
    return String(text || '').normalize('NFKD')
      .replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]/g, '');
  }
  function uniformDirectory(year) {
    if (uniformDirectoryPromises.has(year)) return uniformDirectoryPromises.get(year);
    if (typeof window.fetch !== 'function') return Promise.resolve(null);
    const uniformDirectoryPromise = window.fetch('https://api.github.com/repos/mkhrrs89/DBLLogos/contents/assets/uniforms/'+year+'?ref=main', {
      headers: {'Accept': 'application/vnd.github+json'}
    }).then(response => {
      if (!response.ok) return null;
      return response.json();
    }).then(entries => {
      if (!Array.isArray(entries)) return null;
      const found = new Map();
      for (const entry of entries) {
        if (entry?.type !== 'file') continue;
        const name = String(entry.name || '');
        // Never create paths from arbitrary GitHub API input.
        if (!/^[a-z0-9][a-z0-9_.-]*\.(png|webp|jpe?g)$/i.test(name)) continue;
        const match = /^(.+)-(home|away)\.(png|webp|jpe?g)$/i.exec(name);
        if (!match) continue;
        found.set(uniformKey(match[1]) + ':' + match[2].toLowerCase(),
          uniformAssetRoot(year) + encodeURIComponent(name));
      }
      return found;
    }).catch(() => null);
    uniformDirectoryPromises.set(year,uniformDirectoryPromise);
    return uniformDirectoryPromise;
  }
  function uniformFallbackUrls(card) {
    const name = String(card.teamName || '').normalize('NFKD')
      .replace(/[\u0300-\u036f]/g, '').toLowerCase()
      .replace(/[^a-z0-9]+/g, ' ').trim();
    const words = name.split(/\s+/).filter(Boolean);
    if (!words.length || !/^(home|away)$/i.test(card.uniform || '')) return [];
    const side = card.uniform.toLowerCase();
    // Most artwork uses compact city names: sanfrancisco-zephyrs-home.png.
    // Also recognize standard hyphenated names: san-francisco-zephyrs.
    const stems = [...new Set([
      words.slice(0, -1).join('') + '-' + words[words.length - 1],
      words.join('-')
    ])].filter(stem => /^[a-z0-9]+(?:-[a-z0-9]+)+$/.test(stem));
    const urls = [];
    for (const stem of stems) {
      for (const ext of ['png', 'PNG', 'webp', 'jpg', 'jpeg'])
        urls.push(uniformAssetRoot(uniformYear(card)) + stem + '-' + side + '.' + ext);
    }
    return urls;
  }
  // Run the optional uniform cutout when its real image is visible. The
  // original stays on screen while processing and whenever masking fails.
  function activateUniformCutout(image) {
    if (!image?.isConnected || !window.DBLBackgroundTest?.maskUniformPhoto ||
        image.closest('.dbl-cards-card.is-sealed')) return;
    const source = image.dataset.uniformOriginal;
    if (!source || image.src !== source ||
        image.dataset.uniformMaskStarted === source) return;
    image.dataset.uniformMaskStarted = source;
    void window.DBLBackgroundTest.maskUniformPhoto(image, source);
  }
  function applyUniformImage(artwork, card) {
    const side = String(card.uniform || '').toLowerCase();
    if (side !== 'home' && side !== 'away') return;
    const year = uniformYear(card);
    const lookupKey = uniformKey(card.teamName) + ':' + side;
    const key = year + ':' + lookupKey;
    const cached = uniformImageResults.get(key);
    if (cached === null && !card.uniformImage) return;
    const addImage = candidates => {
      const urls = [...new Set(candidates.filter(Boolean))];
      if (!urls.length) return;
      const img = make('img', 'dbl-topps-uniform-image');
      img.alt = side.toUpperCase() + ' uniform for ' + card.teamName;
      img.loading = 'lazy';
      img.decoding = 'async';
      let index = 0;
      const loadNext = () => {
        const next = urls[index++];
        if (!next) return false;
        img.dataset.uniformCutout = '';
        img.dataset.uniformMaskStarted = '';
        img.src = next;
        // Keep this original URL separate from the temporary cutout URL.
        img.dataset.uniformOriginal = img.src;
        return true;
      };
      img.addEventListener('load', () => {
        uniformImageResults.set(key, img.dataset.uniformOriginal || img.src);
        artwork.classList.add('has-image');
        // Lazy-loaded images are processed only after the asset loads.
        // Sealed cards wait until the player reveals them.
        if (img.src === img.dataset.uniformOriginal) activateUniformCutout(img);
      });
      img.addEventListener('error', () => {
        if (img.dataset.uniformCutout &&
            img.src === img.dataset.uniformCutout) {
          // An evicted or invalid temporary PNG must never break a card.
          img.src = img.dataset.uniformOriginal;
          return;
        }
        artwork.classList.remove('has-image');
        if (!loadNext()) {
          uniformImageResults.set(key, null);
          img.remove();
        }
      });
      artwork.appendChild(img);
      loadNext();
    };
    if (typeof cached === 'string') {
      addImage([card.uniformImage, cached]);
      return;
    }
    void uniformDirectory(year).then(directory => {
      const found = directory?.get(lookupKey);
      // If the directory was successfully listed and the team was absent,
      // don't generate a wave of unnecessary 404s for placeholder cards.
      addImage([
        card.uniformImage,
        found,
        ...(directory === null ? uniformFallbackUrls(card) : [])
      ]);
    });
  }

  function topps69UniformFront(card) {
    const front=make('span','dbl-cards-face dbl-cards-front dbl-topps69-front dbl-topps69-uniform-front');
    const artwork=make('span','dbl-topps-uniform-art dbl-topps69-uniform-art');
    applyUniformImage(artwork,card);
    const jersey=make('span','dbl-topps-placeholder-jersey');
    jersey.dataset.uniform=card.uniform;
    jersey.append(make('span','dbl-topps-placeholder-collar'),
      make('strong','dbl-topps-placeholder-wordmark',card.region||card.team||'DBL'),
      make('span','dbl-topps-placeholder-number','00'));
    artwork.appendChild(jersey);
    front.appendChild(artwork);
    const primary=card.primaryColor||'#333333',tertiary=card.tertiaryColor||card.secondaryColor||'#ffffff';
    const ink=hex=>{const rgb=[1,3,5].map(i=>parseInt(hex.slice(i,i+2),16)/255).map(v=>v<=.04045?v/12.92:Math.pow((v+.055)/1.055,2.4));return rgb[0]*.2126+rgb[1]*.7152+rgb[2]*.0722>.179?'#000':'#fff';};
    const bar=make('span','dbl-topps69-bar');
    const side=make('strong','dbl-topps69-position',card.uniform==='away'?'A':'H');
    side.style.background=primary;side.style.color=ink(primary);
    const flag=make('span','dbl-topps69-flag');
    flag.style.setProperty('--flag-color',tertiary);flag.style.color=ink(tertiary);
    const parts=String(card.teamName||'DBL').trim().split(/\s+/);
    const region=card.region||parts.slice(0,-1).join(' ');
    const nickname=card.nickname||parts[parts.length-1];
    const names=make('span','dbl-topps69-names');
    names.append(topps69NameLine('span','dbl-topps69-first',region),topps69NameLine('strong','dbl-topps69-last',nickname));
    flag.appendChild(names);bar.append(side,flag);
    front.append(bar,make('span','dbl-topps69-footer','1969 UNIFORM CARD'));
    return front;
  }
  function toppsUniformFront(card) {
    const front = make('span', 'dbl-cards-face dbl-cards-front dbl-topps-front dbl-topps-uniform-front');
    // A single period-style headline leaves more room for the jersey art.
    front.appendChild(make('span', 'dbl-topps-uniform-heading',
      '1968 UNIFORM CARD | ' + (card.uniform || 'home').toUpperCase()));
    const artwork = make('span', 'dbl-topps-uniform-art');
    // Artwork overlays the jersey only after the actual image loads.
    // Missing files keep the default sleeveless basketball mockup.
    applyUniformImage(artwork, card);
    // Replaceable jersey placeholder: no image assets are required yet.
    const jersey = make('span', 'dbl-topps-placeholder-jersey');
    jersey.dataset.uniform = card.uniform || 'home';
    jersey.appendChild(make('span', 'dbl-topps-placeholder-collar'));
    const parts = (card.teamName || '').split(' ');
    jersey.appendChild(make('strong', 'dbl-topps-placeholder-wordmark',
      parts.length > 1 ? parts.slice(0, -1).join(' ') : card.team || 'DBL'));
    jersey.appendChild(make('span', 'dbl-topps-placeholder-number', '00'));
    artwork.appendChild(jersey);
    front.appendChild(artwork);
    front.appendChild(uniformName(card.teamName,
      'dbl-topps-uniform-name'));
    return front;
  }
  // A real button on the revealed reverse; the surrounding card is a
  // focusable group instead of a button, so nested controls remain valid.
  function favoriteAction(card) {
    const button = make('button', 'dbl-cards-favorite-action');
    button.type = 'button';
    button.dataset.cardId = card.id;
    // The reverse is hidden when the card faces forward. Do not leave
    // invisible favorite buttons in the keyboard Tab sequence.
    button.tabIndex = -1;
    const sync = () => {
      const selected = api.isFavorite(card.id);
      button.classList.toggle('is-favorite', selected);
      button.textContent = selected ? '♥' : '♡';
      button.setAttribute('aria-pressed', String(selected));
      button.setAttribute('aria-label',
        (selected ? 'Remove ' : 'Add ') + card.name +
        (selected ? ' from favorites' : ' to favorites'));
      button.title = selected ? 'Remove from favorites' : 'Add to favorites';
    };
    button.addEventListener('click', event => {
      // The heart is a separate action; don't also flip the parent card.
      event.stopPropagation();
      api.setFavorite(card.id, !api.isFavorite(card.id));
    });
    sync();
    return button;
  }
  // A two-ink, late-1960s-style printed reverse. Values remain in the
  // collection UI, never on the collectible's physical-looking face.
  function toppsBack(card) {
    const uniform = isToppsUniform(card), year=card.era===1969?'1969':'1968';
    const back = make('span', 'dbl-cards-face dbl-cards-back dbl-topps-back ' +
      'dbl-topps-vintage-back ' +
      (uniform ? 'dbl-topps-vintage-uniform' : 'dbl-topps-vintage-player'));

    const masthead = make('span', 'dbl-topps-vintage-masthead');
    masthead.appendChild(make('strong', 'dbl-topps-vintage-brand', 'TOPPS'));
    masthead.appendChild(make('span', 'dbl-topps-vintage-issue', year+' · DBL BASKETBALL'));
    back.appendChild(masthead);

    const nameplate = make('span', 'dbl-topps-vintage-nameplate');
    if (uniform) {
      // Preserve fitting for unusually long team wordmarks.
      nameplate.appendChild(uniformName(card.teamName || card.team || 'DBL',
        'dbl-topps-vintage-name dbl-topps-uniform-fit-name'));
    } else {
      nameplate.appendChild(make('strong', 'dbl-topps-vintage-name',
        card.name || 'Unknown player'));
    }
    nameplate.appendChild(make('span', 'dbl-topps-vintage-teamline',
      uniform ? year+' TEAM UNIFORM ISSUE' : (card.teamName || card.team || 'DBL')));
    back.appendChild(nameplate);

    const profile = make('span', 'dbl-topps-vintage-profile');
    const emblem = make('span', 'dbl-topps-vintage-emblem');
    emblem.appendChild(teamCrest(card));
    profile.appendChild(emblem);
    const facts = make('span', 'dbl-topps-vintage-facts');
    const addFact = (label, value) => {
      const row = make('span', 'dbl-topps-vintage-fact');
      row.appendChild(make('span', 'dbl-topps-vintage-fact-label', label));
      row.appendChild(make('strong', 'dbl-topps-vintage-fact-value', value));
      facts.appendChild(row);
    };
    if (uniform) {
      addFact('CLUB', card.team || 'DBL');
      addFact('UNIFORM', (card.uniform || 'home').toUpperCase());
      addFact('SEASON', year);
    } else {
      const jersey = api.findJersey?.(card) ?? card.jersey;
      addFact('POSITION', card.pos || '—');
      addFact('NUMBER', jersey !== null && jersey !== undefined &&
        String(jersey).trim() ? '#' + String(jersey).trim() : '—');
      addFact('STATUS', card.rookie === true ? 'ROOKIE' : 'PLAYER');
    }
    profile.appendChild(facts);
    back.appendChild(profile);

    const panel = make('span', 'dbl-topps-vintage-panel');
    if (uniform) {
      panel.appendChild(make('strong', 'dbl-topps-vintage-panel-heading',
        year+' UNIFORM REFERENCE'));
      const edition = make('span', 'dbl-topps-vintage-uniform-edition');
      edition.appendChild(make('strong', 'dbl-topps-vintage-uniform-side',
        (card.uniform || 'home').toUpperCase()));
      edition.appendChild(make('span', 'dbl-topps-vintage-uniform-desc',
        'HISTORIC TEAM ISSUE'));
      panel.appendChild(edition);
    } else {
      panel.appendChild(make('strong', 'dbl-topps-vintage-panel-heading',
        year+' REGULAR SEASON'));
      const played = Number(card.gp) > 0;
      const columns = [
        ['YEAR', year],
        ['GP', format(card.gp)],
        ['PPG', played ? format(card.ppg, 1) : '—'],
        ['RPG', played ? format(card.rpg, 1) : '—'],
        ['APG', played ? format(card.apg, 1) : '—']
      ];
      const table = make('span', 'dbl-topps-vintage-table');
      for (const [label] of columns)
        table.appendChild(make('span', 'dbl-topps-vintage-table-label', label));
      for (const [, value] of columns)
        table.appendChild(make('strong', 'dbl-topps-vintage-table-value', value));
      panel.appendChild(table);
    }
    back.appendChild(panel);

    const footer = make('span', 'dbl-topps-vintage-footer');
    footer.appendChild(make('strong', 'dbl-topps-vintage-footer-mark',
      year+' TOPPS · DBL'));
    footer.appendChild(make('span', 'dbl-topps-vintage-footer-type',
      uniform ? 'UNIFORM CARD' : 'PLAYER CARD'));
    back.appendChild(footer);
    // Favorites remain interactive; unlike market values they belong to
    // collection controls, not the printed historical player information.
    back.appendChild(favoriteAction(card));
    return back;
  }

  function teamSeasonFront(card) {
    const front = make('span', 'dbl-cards-face dbl-cards-front dbl-cards-team-season-front');
    const masthead = make('span', 'dbl-cards-team-season-masthead');
    masthead.appendChild(make('span', 'dbl-cards-team-season-masthead-glyphs',
      'HISTORIC TEAMS OF THE DBL'));
    front.appendChild(masthead);
    // Plain Base Team Season cards need no visible edition label; metal
    // variants retain their collectible finish names.
    if (teamVariant(card) !== 'base')
      front.appendChild(make('span', 'dbl-cards-team-season-edition',
        teamVariantName(card).toUpperCase() + ' EDITION'));
    front.appendChild(make('strong', 'dbl-cards-team-season-year', card.era ?? '—'));
    const emblem = make('span', 'dbl-cards-team-season-emblem');
    emblem.appendChild(teamCrest(card, true));
    front.appendChild(emblem);
    const teamName = make('span', 'dbl-cards-team-season-name', card.teamName);
    // Scale long names to fit the inset card frame, including on mobile.
    const nameLength = String(card.teamName || '').trim().length;
    if (nameLength > 17) {
      const scale = Math.max(.58, Math.min(1, 17 / nameLength));
      teamName.style.setProperty('--team-season-name-scale', String(scale));
    }
    front.appendChild(teamName);
    const known = Number.isFinite(card.won) && Number.isFinite(card.lost);
    const record = known ? format(card.won) + ' – ' + format(card.lost) +
      (Number.isFinite(card.tied) && card.tied > 0 ? ' – ' + format(card.tied) : '') :
      'SEASON ARCHIVE';
    front.appendChild(make('span', 'dbl-cards-team-season-record', record));
    // The season result replaces the old Series 0 footer: show it exactly
    // once, as unboxed lettering matching the rest of the vintage card.
    const finish = make('span', 'dbl-cards-team-season-foot dbl-cards-team-season-finish',
      card.finish || 'SEASON FINISH UNAVAILABLE');
    finish.dataset.finish = card.finishKind || 'unknown';
    front.appendChild(finish);
    if (isMetalTeam(card))
      front.appendChild(make('span', 'dbl-cards-foil'));
    return front;
  }

  // Shared, read-only Series 0 reverse helpers. No storage changes.
  function series0Masthead(back, descriptor) {
    const row = make('span', 'dbl-series0-masthead');
    row.appendChild(make('strong', 'dbl-series0-brand', 'DBL'));
    row.appendChild(make('span', 'dbl-series0-issue', 'HERITAGE · ' + descriptor));
    back.appendChild(row);
  }
  function series0Metric(parent, value, label) {
    const metric = make('span', 'dbl-series0-metric');
    metric.appendChild(make('strong', 'dbl-series0-metric-value', value));
    metric.appendChild(make('span', 'dbl-series0-metric-label', label));
    parent.appendChild(metric);
  }
  function series0Footer(back, imprint) {
    const footer = make('span', 'dbl-series0-footer');
    footer.appendChild(make('strong', 'dbl-series0-imprint', imprint));
    footer.appendChild(make('span', 'dbl-series0-turn', 'TAP TO TURN'));
    back.appendChild(footer);
  }
  function teamSeasonBack(card, back) {
    back.classList.add('dbl-series0-back', 'dbl-series0-team-back');
    series0Masthead(back, 'TEAM ARCHIVE');
    const identity = make('span', 'dbl-series0-identity');
    identity.appendChild(make('strong', 'dbl-series0-name',
      card.teamName || card.name || 'Unknown team'));
    identity.appendChild(make('span', 'dbl-series0-subtitle',
      (card.era ?? 'YEAR UNKNOWN') + ' SEASON · ' +
      teamVariantName(card).toUpperCase() + ' EDITION'));
    back.appendChild(identity);
    const visual = make('span', 'dbl-series0-team-visual');
    const crest = make('span', 'dbl-series0-team-crest');
    crest.appendChild(teamCrest(card));
    visual.appendChild(crest);
    const season = make('span', 'dbl-series0-team-identity');
    season.appendChild(make('strong', 'dbl-series0-team-year', card.era ?? '—'));
    season.appendChild(make('span', 'dbl-series0-team-abbrev', card.team || 'DBL'));
    visual.appendChild(season);
    back.appendChild(visual);
    // Finish comes from the verified historical-season evaluation, never
    // inferred from the metal tier or the team's regular-season record.
    const finish = make('span', 'dbl-cards-team-season-back-finish dbl-series0-team-finish',
      card.finish || 'SEASON FINISH UNAVAILABLE');
    finish.dataset.finish = card.finishKind || 'unknown';
    back.appendChild(finish);
    const stats = make('span', 'dbl-series0-stats dbl-series0-team-stats');
    const hasRecord = Number.isFinite(card.won) && Number.isFinite(card.lost);
    const gp = hasRecord ? card.won + card.lost +
      (Number.isFinite(card.tied) ? card.tied : 0) : null;
    series0Metric(stats, format(card.won), 'WINS');
    series0Metric(stats, format(card.lost), 'LOSSES');
    series0Metric(stats, gp > 0 ? (card.won / gp * 100).toFixed(1) + '%' : '—',
      'WIN %');
    series0Metric(stats, Number.isInteger(card.playoffRoundsWon) &&
      card.playoffRoundsWon >= 0 ? format(card.playoffRoundsWon) : '—',
      'PLAYOFF ROUNDS WON');
    back.appendChild(stats);
    series0Footer(back, 'HISTORIC TEAMS OF THE DBL');
    if (isMetalTeam(card)) back.appendChild(make('span', 'dbl-cards-foil'));
    back.appendChild(favoriteAction(card));
    return back;
  }

  function backgroundTestFront(card) {
    const front = make('span', 'dbl-cards-face dbl-cards-front dbl-bgtest-pack-front');
    front.appendChild(make('span', 'dbl-bgtest-pack-header', 'DBL · BACKGROUND TEST'));
    const frame = make('span', 'dbl-bgtest-pack-frame');
    const rawSources = [api.findPhoto(card),
      api.findBackgroundPhotoFallback?.(card)].filter(Boolean);
    const isVideoUrl = url => /\.(?:mp4|mov|m4v)(?:[?#]|$)/i.test(url) ||
      /^data:video\//i.test(url);
    const videoOnly = rawSources.length > 0 && rawSources.every(isVideoUrl);
    // Use the SAME year-to-assets map already used by the normal cards.
    // The stock photograph is LAST: only used when original links cannot
    // load or cannot be processed (including CORS/proxy failures).
    const stockPath = genericPhotoFor(card);
    // DOM image.src resolves relative paths to absolute URLs. Normalize the
    // stock source too, so fallback retries and stock labels compare equal.
    const stockPhoto = stockPath ? new URL(stockPath, document.baseURI).href : '';
    const sources = [...new Set([...rawSources.filter(url => !isVideoUrl(url)),
      stockPhoto].filter(Boolean))];
    const missing = make('span', 'dbl-bgtest-pack-empty',
      videoOnly ? 'VIDEO NEEDS FRAME PROCESSING' : 'PHOTO UNAVAILABLE');
    missing.hidden = sources.length > 0;
    frame.appendChild(missing);
    // Always include an img so an image without a usable remote URL can be
    // supplied temporarily from the user's device without changing a save.
    const image = make('img', 'dbl-bgtest-pack-image');
    image.alt = '';
    image.loading = 'lazy';
    image.decoding = 'async';
    image.referrerPolicy = 'no-referrer';
    image.hidden = sources.length === 0;
    image._bgtestSources = sources;
    image._bgtestStockSrc = stockPhoto;
    image._bgtestFailedLoad = new Set();
    image._bgtestTriedMasks = new Set();
    const stockLabel = make('span', 'dbl-bgtest-pack-stock-label',
      (card.era || '') + ' STOCK PHOTO');
    stockLabel.hidden = true;
    frame.appendChild(stockLabel);
    const status = make('button', 'dbl-bgtest-pack-mask-status',
      sources.length ? 'ORIGINAL PHOTO' :
        videoOnly ? 'MOV/MP4 NOT YET SUPPORTED' : 'NO PHOTO');
    status.type = 'button';
    status.disabled = true;
    const local = make('button', 'dbl-bgtest-pack-local-button', 'Use local photo');
    local.type = 'button';
    local.hidden = sources.length > 0;
    local.title = 'Choose a photo from this device to test masking; no files are modified or saved.';
    const localInput = make('input', 'dbl-bgtest-pack-upload');
    localInput.type = 'file';
    localInput.accept = 'image/png,image/jpeg,image/webp';
    localInput.hidden = true;
    image.addEventListener('load', () => {
      missing.hidden = true;
      image.hidden = false;
      // A generated cutout uses a blob URL, so inspect its original source.
      const originalSource = image.dataset.bgMaskOriginal ||
        image.currentSrc || image.src;
      stockLabel.hidden = !stockPhoto || originalSource !== stockPhoto;
    });
    image.addEventListener('error', () => {
      if (image.dataset.bgMaskCutout && image.src === image.dataset.bgMaskCutout) {
        // A revoked/undecodable temporary PNG should fall back to its
        // original and never turn the player into a broken image.
        image.src = image.dataset.bgMaskOriginal;
        return;
      }
      image._bgtestFailedLoad.add(image.src);
      const alternative = image._bgtestSources.find(url =>
        !image._bgtestFailedLoad.has(url));
      if (alternative) image.src = alternative;
      else {
        stockLabel.hidden = true;
        image.hidden = true;
        missing.hidden = false;
        status.textContent = 'PHOTO UNAVAILABLE';
        status.disabled = true;
        local.hidden = false;
      }
    });
    if (sources.length) image.src = sources[0];
    frame.appendChild(image);
    front.appendChild(frame);
    front.appendChild(make('strong', 'dbl-bgtest-pack-name', card.name));
    front.appendChild(make('span', 'dbl-bgtest-pack-rating',
      'CURRENT OVR ' + (card.currentOvr ?? '—')));
    front.appendChild(status);
    front.appendChild(local);
    front.appendChild(localInput);
    const why = make('button', 'dbl-bgtest-pack-why', 'Why?');
    why.type = 'button';
    why.hidden = true;
    const reason = make('span', 'dbl-bgtest-pack-reason');
    reason.hidden = true;
    reason.setAttribute('role', 'status');
    front.appendChild(why);
    front.appendChild(reason);
    return front;
  }
  function backgroundTestBack(card, back) {
    back.classList.add('dbl-bgtest-pack-back');
    back.appendChild(make('strong', 'dbl-bgtest-pack-back-heading', 'BACKGROUND TEST'));
    back.appendChild(make('strong', 'dbl-bgtest-pack-back-name', card.name));
    back.appendChild(make('span', 'dbl-bgtest-pack-back-team',
      card.teamName || card.team || 'DBL'));
    back.appendChild(make('span', 'dbl-bgtest-pack-back-score',
      'CURRENT OVR · ' + (card.currentOvr ?? '—')));
    back.appendChild(make('span', 'dbl-bgtest-pack-back-help',
      'Photo masking is a display-only experiment. Original files remain unchanged.'));
    back.appendChild(make('span', 'dbl-bgtest-pack-back-footer',
      'SERIES 2 · ' + (card.era || 'CURRENT SEASON')));
    back.appendChild(favoriteAction(card));
    return back;
  }
  function activateBackgroundPhoto(button, card, retry = false) {
    if (!isBackgroundTest(card)) return;
    const image = button.querySelector('.dbl-bgtest-pack-image');
    const label = button.querySelector('.dbl-bgtest-pack-mask-status');
    const local = button.querySelector('.dbl-bgtest-pack-local-button');
    const why = button.querySelector('.dbl-bgtest-pack-why');
    const reason = button.querySelector('.dbl-bgtest-pack-reason');
    if (!image || !label || image.hidden || !window.DBLBackgroundTest?.maskPhoto ||
        (image.dataset.bgMaskStarted === 'true' && !retry)) return;
    const begin = () => {
      if (!image.isConnected || image.hidden || !(image.naturalWidth > 0)) return;
      const source = image.dataset.bgMaskOriginal || image.currentSrc || image.src;
      if (!source || (source.startsWith('blob:') && !image._bgtestLocalUrl)) return;
      image.dataset.bgMaskStarted = 'true';
      label.disabled = true;
      label.textContent = 'REMOVING BACKGROUND…';
      void window.DBLBackgroundTest.maskPhoto(image, source, label).then(success => {
        if (!label.isConnected) return;
        label.disabled = false;
        if (success) {
          image.dataset.bgMaskVisible = 'cutout';
          label.dataset.action = 'compare';
          label.textContent = 'SHOW ORIGINAL';
          // Preserve the stock-image identification even after cutout.
          const badge = button.querySelector('.dbl-bgtest-pack-stock-label');
          if (badge) badge.hidden = !image._bgtestStockSrc ||
            image.dataset.bgMaskOriginal !== image._bgtestStockSrc;
          if (why) why.hidden = true;
          if (reason) reason.hidden = true;
          if (local) local.hidden = true;
        } else {
          image.dataset.bgMaskStarted = '';
          image._bgtestTriedMasks.add(source);
          const alternative = image._bgtestSources?.find(url =>
            !image._bgtestTriedMasks.has(url) &&
            !image._bgtestFailedLoad?.has(url));
          if (alternative) {
            // After original and small photo, also try the matching
            // local-year stock photo; it is same-origin and processable.
            label.textContent = alternative === image._bgtestStockSrc
              ? 'TRYING YEAR STOCK PHOTO…' : 'TRYING ALTERNATE PHOTO…';
            image.src = alternative;
            activateBackgroundPhoto(button, card, true);
          } else {
            label.dataset.action = 'retry';
            const code = image.dataset.bgMaskError;
            label.textContent = code === 'proxy-unavailable' ? 'PROXY NOT ACTIVE' :
              code === 'proxy-denied' ? 'PROXY COULD NOT FETCH' :
              code === 'photo-access' ? 'PHOTO LINK BLOCKED' :
              code === 'model' ? 'AI MODEL UNAVAILABLE' :
              code === 'video' ? 'VIDEO NOT SUPPORTED' : 'RETRY CUTOUT';
            const message = image.dataset.bgMaskErrorMessage ||
              'The background-removal operation failed.';
            label.title = message + ' Tap to retry.';
            label.setAttribute('aria-label', message + ' Tap to retry.');
            if (reason) {
              reason.textContent = message;
              reason.hidden = true;
            }
            if (why) why.hidden = false;
            if (local) local.hidden = false;
          }
        }
      });
    };
    // A loaded but CORS-blocked photo needs a second source or a temporary
    // local file; repeated attempts against the identical URL cannot bypass
    // browser cross-origin security.
    if (image.complete && image.naturalWidth > 0) begin();
    else if (!image.dataset.bgMaskAwaiting) {
      image.dataset.bgMaskAwaiting = 'true';
      image.addEventListener('load', () => {
        image.dataset.bgMaskAwaiting = '';
        begin();
      }, {once: true});
    }
  }
  // A shared viewport observer prevents unseen binder cards from starting AI.
  const backgroundPhotoObserver = typeof window.IntersectionObserver === 'function'
    ? new window.IntersectionObserver(entries => {
        for (const entry of entries) {
          if (!entry.isIntersecting) continue;
          backgroundPhotoObserver.unobserve(entry.target);
          if (entry.target.isConnected && !panel.hidden)
            activateBackgroundPhoto(entry.target, entry.target._backgroundTestCard);
        }
      }, {rootMargin: '100px 0px'})
    : null;

  // Stable visual print serials by card identity. Preserve the existing
  // Black Label hash and /500 number exactly; Mythicals use the same
  // placement, finish, and hash with a /100 edition size. This does not
  // change collection copies, card IDs, pull odds, or pack limits.
  function numberedCardSerial(card, editionSize) {
    // A handwritten signature does not change the already-printed
    // Black Label /500 or Mythical /100 serial on this same card design.
    const identity = String(card.id || card.pid || card.name || 'black-label')
      .replace(/:auto$/, '');
    let hash = 2166136261;
    for (let i = 0; i < identity.length; i++)
      hash = Math.imul(hash ^ identity.charCodeAt(i), 16777619) >>> 0;
    return String(hash % editionSize + 1).padStart(3, '0') + '/' + editionSize;
  }

  function momentFront(card) {
    const front = make('span','dbl-cards-face dbl-cards-front dbl-moment-front');
    front.appendChild(make('strong','dbl-moment-brand','MOMENTS · '+card.era));
    const photo = make('span','dbl-moment-photo');
    const url = api.findPhoto(card);
    if (url) {
      const img = make('img','');
      img.alt = ''; img.src = url; img.loading = 'lazy';
      img.addEventListener('error',()=>img.remove());
      photo.appendChild(img);
    }
    front.appendChild(photo);
    front.appendChild(make('strong','dbl-moment-title',card.name));
    front.appendChild(make('span','dbl-moment-subtitle',card.subtitle));
    if (teamVariant(card) !== 'base') front.appendChild(make('span', 'dbl-cards-foil'));
    return front;
  }
  function momentBack(card,back) {
    back.classList.add('dbl-moment-back');
    back.appendChild(make('strong','dbl-moment-brand',teamVariant(card)==='base' ? 'DBL · MOMENTS' : 'MOMENTS · '+teamVariantName(card).toUpperCase()+' EDITION'));
    back.appendChild(make('strong','dbl-moment-title',card.name));
    back.appendChild(make('span','dbl-moment-date',card.date));
    back.appendChild(make('span','dbl-moment-story',card.story));
    back.appendChild(make('span','dbl-moment-imprint','HERITAGE · LEAGUE ARCHIVE'));
    if (teamVariant(card) !== 'base') back.appendChild(make('span', 'dbl-cards-foil'));
    back.appendChild(favoriteAction(card));
    return back;
  }
  function frontOf(card) {
    if (card.type === 'moment') return momentFront(card);
    if (isBackgroundTest(card)) return backgroundTestFront(card);
    if (isUnderground(card)) return psychedelic.front(card, {make,art});
    if(card.type==='topps-1969-uniform')return topps69UniformFront(card);
    if(card.type==='topps-1969-player')return topps69Front(card);
    if (isToppsPlayer(card)) return toppsPlayerFront(card);
    if (isToppsUniform(card)) return toppsUniformFront(card);
    if (isTeamSeason(card)) return teamSeasonFront(card);
    const front = make('span', 'dbl-cards-face dbl-cards-front');
    // FLAGSHIP and the peak-rating season stack in the top-left.
    const heading = make('span', 'dbl-cards-front-top');
    const edition = tierMap[card.rarity];
    heading.appendChild(make('strong', 'dbl-cards-flagship', 'HERITAGE'));
    const issue = make('span', 'dbl-cards-issue');
    issue.appendChild(make('span', 'dbl-cards-year', card.era ?? 'ARCHIVE'));
    heading.appendChild(issue);
    front.appendChild(heading);
    // Peak OVR moves to the upper-right in its original circular outline.
    const playerMetrics = make('span', 'dbl-cards-player-metrics');
    playerMetrics.appendChild(make('strong', 'dbl-cards-ovr-value',
      card.ovr ?? '—'));
    playerMetrics.title = 'Peak overall rating';
    front.appendChild(playerMetrics);
    front.appendChild(art(card));
    if (edition?.mythical) {
      const aura = make('span', 'dbl-cards-mythical-aura');
      aura.setAttribute('aria-hidden', 'true');
      front.appendChild(aura);
      // Eclipse and Aurora omit the upper-right decorative symbol.
      // Preserve the peak OVR badge and all other card designs.
      if (card.rarity !== 'mythic-aurora' && card.rarity !== 'mythic-eclipse' && card.rarity !== 'mythic-aether') {
        const symbol = make('span', 'dbl-cards-mythical-symbol', '✦');
        symbol.setAttribute('aria-hidden', 'true');
        front.appendChild(symbol);
      }
      front.appendChild(make('span', 'dbl-cards-mythical-plaque',
        '✦  LEGENDS ETERNAL  ✦'));
    }

    // The team crest takes the former OVR slot beside the surname.
    // The peak-year jersey stays inline after the team name.
    const lower = make('span', 'dbl-cards-bottom');
    const identity = make('span', 'dbl-cards-identity');
    identity.appendChild(teamCrest(card));
    const jersey = api.findJersey?.(card);

    const details = make('span', 'dbl-cards-identity-details');
    const names = nameParts(card);
    if (card.rarity === 'black-label' || edition?.mythical) {
      // Place Black Label and Mythical print numbers on the same baseline,
      // aligned with the portrait edge, without moving player names.
      const firstLine = make('span', 'dbl-cards-black-first-line');
      if (names.first)
        firstLine.appendChild(make('span', 'dbl-cards-first-name', names.first));
      const editionSize = edition?.mythical ? 100 : 500;
      const serial = make('span', 'dbl-cards-black-serial',
        numberedCardSerial(card, editionSize));
      serial.setAttribute('aria-label', 'Card serial ' + serial.textContent);
      firstLine.appendChild(serial);
      details.appendChild(firstLine);
    } else if (names.first) {
      details.appendChild(make('span', 'dbl-cards-first-name', names.first));
    }
    const surname = make('strong', 'dbl-cards-name');
    surname.appendChild(make('span', 'dbl-cards-surname-glyphs',
      names.last.toLocaleUpperCase()));
    details.appendChild(surname);
    const affiliation = make('span', 'dbl-cards-affiliation');
    affiliation.appendChild(make('span', 'dbl-cards-affiliation-team',
      card.pos + ' | ' + (card.teamName || card.team)));
    if (jersey) affiliation.appendChild(make('span',
      'dbl-cards-affiliation-jersey', ' | #' + jersey));
    details.appendChild(affiliation);
    identity.appendChild(details);
    lower.appendChild(identity);

    // Premium editions retain their vertical labels; Base is unlettered.
    if (card.rarity !== 'common') {
      const rarity = make('span', 'dbl-cards-side-rarity dbl-cards-rarity-name',
        edition?.shortLabel || edition?.label.toUpperCase() || '');
      front.appendChild(rarity);
    }
    front.appendChild(lower);

    // Black Label's premium finish is now glossy lacquer with a metallic
    // sheen; do not inject the previous seven floating star decorations.
    front.appendChild(make('span', 'dbl-cards-foil'));
    return front;
  }
  function backOf(card, sealed) {
    const back = make('span', 'dbl-cards-face dbl-cards-back');
    if (sealed) {
      // The shared Underground wrapper hides the specific insert/auto finish.
      if (isUnderground(card)) {
        back.classList.add('dbl-underground-sealed-back');
        back.appendChild(newPackArt(false, 'underground-1968', true));
        return back;
      }
      if (card.type === 'topps-1969-player' || isToppsPlayer(card) || isToppsUniform(card)) {
        back.classList.add('dbl-topps-collection-preview');
        const year = card.era === 1969 ? '1969' : '1968';
        Object.assign(back.style, {background: '#fff', color: '#444', border: '1px solid #ddd', borderRadius: '0', justifyContent: 'center', gap: '7%', padding: '0'});
        back.appendChild(make('strong', 'dbl-topps-preview-date', year));
        back.appendChild(make('strong', 'dbl-topps-preview-wordmark', 'TOPPS'));
        back.appendChild(make('span', 'dbl-topps-preview-subtitle', year === '1969' ? 'PLAYER ISSUE' : 'TEST ISSUE'));
        return back;
      }
      const heritage = !isBackgroundTest(card);
      if (heritage) back.classList.add('dbl-heritage-sealed-back');
      back.appendChild(make('span', 'dbl-cards-back-logo', 'DBL'));
      back.appendChild(make('span', 'dbl-cards-back-ornament', heritage ? '▲' : '✦'));
      back.appendChild(make('strong', 'dbl-cards-back-sealed-series',
        isBackgroundTest(card) ? 'BACKGROUND TEST' :
        card.type === 'topps-1969-player' ? '1969 TOPPS' :
        (isToppsPlayer(card) || isToppsUniform(card)) ? '1968 TOPPS' : 'HERITAGE'));
      back.appendChild(make('span', 'dbl-cards-back-small', 'LEGENDS NEVER FADE'));
      back.appendChild(make('span', 'dbl-cards-back-tap', 'TAP TO REVEAL'));
      return back;
    }
    if (card.type === 'moment') return momentBack(card,back);
    if (isBackgroundTest(card)) return backgroundTestBack(card, back);
    if (isUnderground(card)) return psychedelic.back(card, {make,format,favoriteAction});
    if (card.type==='topps-1969-player'||isToppsPlayer(card) || isToppsUniform(card)) return toppsBack(card);
    if (isTeamSeason(card)) return teamSeasonBack(card, back);
    // A compact archival player dossier. Keep peak-year data distinct from
    // career averages, and use dashes rather than inventing missing figures.
    back.classList.add('dbl-series0-back', 'dbl-series0-player-back');
    const edition = tierMap[card.rarity];
    series0Masthead(back, edition?.mythical ? 'MYTHICAL ARCHIVE' : 'PLAYER ARCHIVE');
    const identity = make('span', 'dbl-series0-identity');
    identity.appendChild(make('strong', 'dbl-series0-name', card.name || 'Unknown player'));
    identity.appendChild(make('span', 'dbl-series0-subtitle',
      (card.teamName || card.team || 'DBL') + ' · ' + (card.pos || 'POSITION UNKNOWN')));
    back.appendChild(identity);
    const profile = make('span', 'dbl-series0-player-profile');
    const ovr = make('span', 'dbl-series0-ovr');
    ovr.appendChild(make('strong', 'dbl-series0-ovr-number',
      Number.isFinite(card.peak) ? format(card.peak) :
      Number.isFinite(card.ovr) ? format(card.ovr) : '—'));
    ovr.appendChild(make('span', 'dbl-series0-ovr-label', 'PEAK OVR'));
    profile.appendChild(ovr);
    const facts = make('span', 'dbl-series0-facts');
    const fact = (label, value) => {
      const row = make('span', 'dbl-series0-fact');
      row.appendChild(make('span', 'dbl-series0-fact-label', label));
      row.appendChild(make('strong', 'dbl-series0-fact-value', value));
      facts.appendChild(row);
    };
    fact('PEAK YEAR', card.peakVerified === false ? '—' : card.era ?? '—');
    const jersey = api.findJersey?.(card) ?? card.jersey;
    fact('JERSEY', jersey != null && String(jersey).trim() ?
      '#' + String(jersey).trim() : '—');
    fact('DRAFT PICK', Number.isSafeInteger(card.draftPick) &&
      card.draftPick > 0 ? '#' + format(card.draftPick) : '—');
    fact('DRAFT YEAR', Number.isSafeInteger(card.draftYear) &&
      card.draftYear > 0 ? String(card.draftYear) : '—');
    profile.appendChild(facts);
    // Print the full college name across the entire player profile.
    const college = make('span', 'dbl-series0-college');
    college.appendChild(make('span', 'dbl-series0-college-label', 'COLLEGE'));
    const school = String(card.college || '').trim() || '—';
    const collegeName = make('strong', 'dbl-series0-college-name', school);
    collegeName.title = school;
    college.appendChild(collegeName);
    profile.appendChild(college);
    back.appendChild(profile);
    const stats = make('span', 'dbl-series0-stats dbl-series0-player-stats');
    series0Metric(stats, format(card.gp), 'CAREER GAMES');
    series0Metric(stats, format(card.ppg, 1), 'CAREER PPG');
    series0Metric(stats, format(card.ws, 1), 'CAREER WIN SHARES');
    back.appendChild(stats);
    const editionLine = make('span', 'dbl-series0-edition');
    const tags = [edition?.shortLabel || edition?.label || 'BASE'];
    if (card.autograph === true) tags.push('AUTOGRAPH');
    if (card.rookie === true) tags.push('ROOKIE');
    editionLine.appendChild(make('strong', 'dbl-series0-edition-name',
      tags.join(' · ').toUpperCase()));
    if (card.rarity === 'black-label' || edition?.mythical)
      editionLine.appendChild(make('span', 'dbl-series0-serial',
        'NO. ' + numberedCardSerial(card, edition?.mythical ? 100 : 500)));
    back.appendChild(editionLine);
    series0Footer(back, 'DBL · HERITAGE COLLECTION');
    back.appendChild(make('span', 'dbl-cards-foil'));
    back.appendChild(favoriteAction(card));
    return back;
  }
  function collectionProgress(series) {
    const block = make('span','dbl-series-progress');
    const status = api.status;
    if (!status.ready || !status.hasFile || status.loading || status.season === null || status.problem) {
      block.appendChild(make('span','dbl-series-progress-note',status.loading || !status.ready ? 'Calculating completion…' : 'Load league file to calculate completion'));
      return block;
    }
    const {all,totals,collected} = checklistData(series);
    const add = (label, count, total, sub = false) => {
      const row = make('span','dbl-series-progress-row'+(sub?' is-subset':''));
      const head = make('span','dbl-series-progress-label');
      const percent = total ? count/total*100 : 0;
      head.append(make('span','',label),make('strong','',total?percent.toFixed(1)+'%':'—'));
      const track = make('span','dbl-series-progress-track');
      track.setAttribute('role','progressbar');
      track.setAttribute('aria-label',label+' completion');
      track.setAttribute('aria-valuemin','0');track.setAttribute('aria-valuemax','100');
      track.setAttribute('aria-valuenow',String(percent));
      track.setAttribute('aria-valuetext',count+' of '+total+' editions');
      const fill = make('span','dbl-series-progress-fill');
      fill.style.width = percent+'%';track.appendChild(fill);
      row.append(head,track);block.appendChild(row);
    };
    add('Overall set',collected,all.length);
    const rows = series===4?topps69Tiers:series===1?toppsCompletionTiers:series===3?undergroundCompletionTiers:completionTiers;
    for (const tier of rows) {
      const stat=totals[tier.id];
      if(!stat)continue;
      add(tier.label,stat.collected,stat.possible,true);
      if(tier.id==='team-season'||tier.id==='moment') {
        for(const variant of ['base','bronze','silver','gold']) {
          const editions=all.filter(card=>card.rarity===tier.id&&teamVariant(card)===variant);
          add('↳ '+teamVariantName({teamVariant:variant}),editions.filter(card=>card.owned).length,editions.length,true);
        }
      }
      if(tier.id==='topps-1969'||tier.id==='topps-1968'||tier.id==='underground-1968') {
        const rookies=all.filter(card=>card.rarity===tier.id&&card.rookie);
        add(tier.id.startsWith('topps-')?'↳ Rookies':'↳ New Breed rookies',rookies.filter(card=>card.owned).length,rookies.length,true);
      }
    }
    return block;
  }
  function showAllCollections() {
    const fragment = document.createDocumentFragment();
    for (const collection of CARD_COLLECTIONS) {
      if(collection.series===4&&!api.status.topps69Available)continue;
      const tile = make('button', 'dbl-cards-series-tile');
      tile.type = 'button';
      tile.setAttribute('aria-label', 'Open ' + collection.name +
        (collection.series === 2 ? ' test gallery' : ' checklist'));
      // Use the exact sealed reverse used in the Pack Room, not a static
      // image or a second, separately maintained copy of the design.
      const cover = make('span', 'dbl-cards-card is-sealed dbl-cards-series-cover');
      cover.setAttribute('aria-hidden', 'true');
      const inner = make('span', 'dbl-cards-inner');
      if (collection.series === 1||collection.series===4) {
        // Cover art may show the set; actual sealed pack backs stay identical.
        const printed = make('span', 'dbl-cards-face dbl-cards-front dbl-topps-collection-preview');
        printed.appendChild(make('strong', 'dbl-topps-preview-date', collection.series===4?'1969':'1968'));
        printed.appendChild(make('strong', 'dbl-topps-preview-wordmark', 'TOPPS'));
        printed.appendChild(make('span', 'dbl-topps-preview-subtitle', collection.series===4?'PLAYER ISSUE':'TEST ISSUE'));
        inner.appendChild(printed);
        cover.classList.remove('is-sealed');
      } else if (collection.series === 3) {
        // Share the exact wrapper used on unrevealed Underground pulls.
        const reverse = make('span', 'dbl-cards-face dbl-cards-back dbl-underground-sealed-back');
        reverse.appendChild(newPackArt(false, 'underground-1968', true));
        inner.appendChild(reverse);
      } else if (collection.series === 2) {
        // Third set is a pure visual experiment, not a collectible rarity.
        const preview = make('span', 'dbl-cards-face dbl-cards-front dbl-bgtest-cover');
        preview.appendChild(make('strong', '', 'BACKGROUND'));
        preview.appendChild(make('span', '', 'TEST'));
        preview.appendChild(make('small', '', 'OVR 50+ · ORIGINALS UNTOUCHED'));
        inner.appendChild(preview);
        cover.classList.remove('is-sealed');
      } else inner.appendChild(backOf({series: collection.series}, true));
      cover.appendChild(inner);
      tile.appendChild(cover);
      tile.appendChild(make('strong', 'dbl-cards-series-title', collection.name));
      tile.appendChild(make('span', 'dbl-cards-series-subtitle', collection.subtitle));
      const dates = make('span', 'dbl-cards-series-dates');
      for (const [label, value] of [
        ['IRL established', collection.establishedIrl],
        ['In-game established', collection.establishedInGame]
      ]) {
        const line = make('span', 'dbl-cards-series-date');
        line.appendChild(make('span', 'dbl-cards-series-date-label', label));
        line.appendChild(make('strong', 'dbl-cards-series-date-value', value));
        dates.appendChild(line);
      }
      tile.appendChild(dates);
      if(collection.series!==2) tile.appendChild(collectionProgress(collection.series));
      tile.addEventListener('click', () => {
        if (collection.series === 2) {
          openCardsSubtab(BACKGROUND_TEST_TAB_INDEX);
          return;
        }
        activeChecklistSeries = collection.series;
        checklistOpenGroups.clear();
        if (checklistViewMode) checklistViewMode.value = 'visual';
        // Open the complete checklist, rather than retaining a previous
        // rarity/search filter that could make this series look incomplete.
        checklistSearch.value = '';
        checklistRarity.value = 'all';
        checklistOwnership.value = 'all';
        checklistSort.value = 'name';
        checklistLimit = 80;
        openCardsSubtab(CHECKLIST_TAB_INDEX);
      });
      fragment.appendChild(tile);
    }
    allCollectionsGrid.replaceChildren(fragment);
  }
  // One-off reveal flourishes: no rarity-specific DOM is added until a card
  // is actually revealed. The sealed reverse therefore stays a true mystery.
  const REVEAL_EFFECTS = Object.freeze({
    crome: {duration: 1100, sparks: 5, spread: .43, glyph: '✦'},
    refractor: {duration: 1580, sparks: 10, spread: .62, glyph: '✧'},
    // Metallic Team Season variants have finish-specific reveals, not
    // the player-card Chrome/Refractor art.
    'bronze-champion': {duration: 1660, sparks: 8, spread: .46, glyph: '◆'},
    'silver-team': {duration: 1780, sparks: 10, spread: .53, glyph: '✦'},
    'gold-team': {duration: 1950, sparks: 12, spread: .60, glyph: '✧'},
    // Retain the Black Label reveal's flash, halo, ring and foil sweep.
    // Remove star-shaped particles and the star sigil per the finish redesign.
    'black-label': {duration: 2100, sparks: 0, spread: 0, glyph: ''},
    'mythic-aether': {duration: 2850, sparks: 21, spread: 1.04, glyph: '✧'},
    'mythic-eclipse': {duration: 2850, sparks: 21, spread: 1.04, glyph: '✦'},
    'mythic-aurora': {duration: 2850, sparks: 22, spread: 1.04, glyph: '✧'}
  });

  function playCardRevealEffect(button, card) {
    // Old champion Base cards retain a normal flip: only the actual metal
    // edition determines its one-time reveal treatment.
    const effect = isTeamSeason(card) ? ({
      bronze:'bronze-champion',silver:'silver-team',gold:'gold-team'
    })[teamVariant(card)] : card.rarity;
    const config = REVEAL_EFFECTS[effect];
    // Base cards have no extra effect. Respect OS reduced-motion preferences.
    if (!config || reduced()) return;
    button.querySelector('.dbl-cards-reveal-fx')?.remove();
    const fx = make('span', 'dbl-cards-reveal-fx');
    fx.setAttribute('aria-hidden', 'true');
    fx.dataset.effect = effect;
    fx.style.setProperty('--fx-duration', config.duration + 'ms');
    fx.style.setProperty('--fx-delay', '170ms');
    // Confine just the one-time glint to the card surface for reflective
    // editions; the bronze spark/ring may extend outside the silhouette.
    if (effect === 'crome' || effect === 'refractor' ||
        effect === 'black-label' || effect === 'bronze-champion' ||
        effect === 'silver-team' || effect === 'gold-team') {
      fx.appendChild(make('span', 'dbl-cards-reveal-sweep-window'));
    }
    fx.appendChild(make('span', 'dbl-cards-reveal-halo'));
    fx.appendChild(make('span', 'dbl-cards-reveal-ring'));
    if (config.glyph)
      fx.appendChild(make('span', 'dbl-cards-reveal-sigil', config.glyph));

    // Particle trajectories scale to each card; Reveal All stays lightweight.
    const width = button.getBoundingClientRect().width || 160;
    for (let index = 0; index < config.sparks; index++) {
      const angle = -Math.PI / 2 + index * 2 * Math.PI / config.sparks;
      const distance = width * config.spread * (.75 + (index % 4) * .095);
      const spark = make('span', 'dbl-cards-reveal-spark',
        index % 3 === 0 ? config.glyph : '✦');
      spark.style.setProperty('--fx-x', Math.round(Math.cos(angle) * distance) + 'px');
      spark.style.setProperty('--fx-y', Math.round(Math.sin(angle) * distance) + 'px');
      spark.style.setProperty('--fx-stagger', (index % 5) * 40 + 'ms');
      fx.appendChild(spark);
    }
    button.appendChild(fx);
    // Clean up when finished. Existing card, flip state and click events stay.
    window.setTimeout(() => fx.remove(), config.duration + 650);
  }

  // Only the handwritten autograph is abbreviated; printed names stay intact.
  function compactAutographSurname(surname) {
    const clean = String(surname || '').trim().replace(/\s+/g, ' ');
    const chars = value => Array.from(value);
    if (chars(clean).length <= 10) return clean;
    const parts = clean.split(' ');
    if (parts.length === 1) return chars(clean).slice(0, 7).join('');
    // Keep recognizable surname prefixes and abbreviate the long final word.
    const prefix = parts.slice(0, -1).join(' ');
    const tail = chars(parts[parts.length - 1]);
    const available = 10 - chars(prefix).length - 1;
    if (available < 2) return chars(clean).slice(0, 7).join('').trimEnd();
    return prefix + ' ' + tail.slice(0, Math.min(available, 3)).join('');
  }

  function autographSignatureName(fullName) {
    const clean = String(fullName || '').trim().replace(/\s+/g, ' ');
    // Straight and curly double quotes both identify a nickname.
    const nickname = clean.match(/["“]([^"“”]+)["”]/)?.[1]?.trim();
    if (nickname) return nickname;
    const parts = clean.split(' ').filter(Boolean);
    const first = parts.shift() || '';
    // Suffixes aren't part of the surname used for the signature.
    if (parts.length > 1 && /^(?:Jr\.?|Sr\.?|II|III|IV|V)$/i.test(parts[parts.length - 1]))
      parts.pop();
    const surname = compactAutographSurname(parts.join(' '));
    const initial = Array.from(first)[0] || '';
    return initial ? initial + '.' + (surname ? ' ' + surname : '') : '';
  }

  // Deterministic per-player on-card ink: an SVG signature with a
  // PID-seeded writing style, pen angle and underline. No generated
  // bitmap is saved or exported; it is redrawn from player name and PID.
  let autographGlowSequence = 0;
  function autographArtwork(card) {
    if (card.autograph !== true || !Number.isSafeInteger(Number(card.pid))) return null;
    const overlay = make('span', 'dbl-cards-autograph');
    overlay.setAttribute('aria-hidden', 'true');
    const name = String(card.name || '').trim();
    // Keep the original seed so existing embellishments remain stable.
    let seed = (Number(card.pid) + 1) >>> 0;
    for (const character of name) seed = (Math.imul(seed ^ character.charCodeAt(0), 16777619)) >>> 0;
    const signature = autographSignatureName(name);
    const svgNS = 'http://www.w3.org/2000/svg';
    const svg = document.createElementNS(svgNS, 'svg');
    // Leave padding around all four sides for ornate ascenders and flourishes.
    svg.setAttribute('viewBox', '0 0 340 150');
    svg.setAttribute('preserveAspectRatio', 'xMidYMid meet');
    svg.setAttribute('focusable', 'false');
    const text = document.createElementNS(svgNS, 'text');
    // Great Vibes is loaded explicitly in index.html, so mobile browsers
    // do not silently fall back to a generic italic serif face.
    const signatureFont = '"Great Vibes","Snell Roundhand",cursive';
    const fontSize = Math.max(46, Math.min(82, 87 - Math.max(0, signature.length - 11) * 2.8));
    const ink = '#012BB9';
    overlay.style.setProperty('--autograph-ink', ink);
    text.setAttribute('x', '170');
    text.setAttribute('y', '91');
    text.setAttribute('text-anchor', 'middle');
    text.setAttribute('font-family', signatureFont);
    text.setAttribute('font-style', 'italic');
    text.setAttribute('font-size', String(fontSize));
    text.setAttribute('font-weight', '400');
    text.setAttribute('stroke', 'currentColor');
    text.setAttribute('stroke-width', '3.0');
    text.setAttribute('stroke-linejoin', 'round');
    text.setAttribute('paint-order', 'stroke fill');
    text.setAttribute('letter-spacing', String(((seed >>> 8) % 7 - 3) / 8));
    text.setAttribute('fill', 'currentColor');
    text.setAttribute('transform',
      'rotate(' + (((seed >>> 11) % 13) - 6) + ' 170 85)');
    // Scale every signature (not just long names) into a safe inner area.
    // textLength is exact SVG layout width; the CSS viewport also clips
    // gracefully if a browser substitutes a font or lacks lengthAdjust.
    const length = Math.min(250, Math.max(72, signature.length * fontSize * .32));
    text.setAttribute('textLength', String(length));
    text.setAttribute('lengthAdjust', 'spacingAndGlyphs');
    text.textContent = signature;
    svg.appendChild(text);
    if ((seed >>> 3) % 100 < 35) {
      const flourish = document.createElementNS(svgNS, 'path');
      const start = 53 + (seed % 23);
      const end = 298 - ((seed >>> 7) % 26);
      const y = 108 + ((seed >>> 14) % 9);
      flourish.setAttribute('d', 'M ' + start + ' ' + y +
        ' C 127 ' + (y + 13) + ' 244 ' + (y - 4) +
        ' ' + end + ' ' + (y - 9));
      flourish.setAttribute('fill', 'none');
      flourish.setAttribute('stroke', 'currentColor');
      flourish.setAttribute('stroke-width', String(3.2 + (seed % 5) * .25));
      flourish.setAttribute('stroke-linecap', 'round');
      svg.appendChild(flourish);
    }
    // Most signed cards have no underline; a minority also have personal extras.
    // A stable, edition-specific hash gives a minority small personal extras
    // without changing the stored card, rarity, pull odds or autograph format.
    let extraSeed = seed ^ 0x9e3779b9;
    for (const character of String(card.id || ''))
      extraSeed = Math.imul(extraSeed ^ character.charCodeAt(0), 16777619) >>> 0;
    const extraRoll = extraSeed % 100;
    if (extraRoll < 28) { // 23% one extra, 5% two, as before.
      const recordedJersey = String(api.findJersey?.(card) ?? card.jersey ?? '').trim();
      // Numbers are strictly drawn from the player's recorded uniform.
      const jersey = /^\d{1,2}$/.test(recordedJersey) ? recordedJersey : '';
      const styles = jersey
        ? ['number', 'basketball', 'note', 'loop', 'squiggle', 'star', 'ufo']
        : ['basketball', 'note', 'loop', 'squiggle', 'star', 'ufo'];
      const firstIndex = (extraSeed >>> 8) % styles.length;
      const count = extraRoll < 5 ? 2 : 1;
      const phrases = [
        'Best wishes', 'Good luck!', 'All the best',
        'Stay sharp', 'Keep ballin!', 'Go get em!', 'Thanks!'
      ];

      // A real pen doesn't draw perfectly spaced glyphs or geometric icons.
      // Stable xorshift variation changes size, lean, spacing and stroke weight
      // for each card without changing any saved collection information.
      let randomState = extraSeed || 1;
      const random = () => {
        randomState ^= randomState << 13;
        randomState ^= randomState >>> 17;
        randomState ^= randomState << 5;
        return (randomState >>> 0) / 4294967296;
      };
      const jitter = (low, high) => low + (high - low) * random();
      const coord = (number) => Number(number).toFixed(1);
      const point = (x, y) => coord(x + jitter(-2.2, 2.2)) + ' ' +
        coord(y + jitter(-2.2, 2.2));
      const groupAt = (kind, x, y, angle, scale = 1) => {
        const group = document.createElementNS(svgNS, 'g');
        group.setAttribute('transform', 'translate(' + coord(x) + ' ' +
          coord(y) + ') rotate(' + coord(angle) + ') scale(' + coord(scale) + ')');
        group.setAttribute('data-autograph-accent', kind);
        svg.appendChild(group);
        return group;
      };
      const inkPath = (group, d, width = 2.9) => {
        const path = document.createElementNS(svgNS, 'path');
        path.setAttribute('d', d);
        path.setAttribute('fill', 'none');
        path.setAttribute('stroke', 'currentColor');
        path.setAttribute('stroke-width', coord(width * jitter(.83, 1.22)));
        path.setAttribute('stroke-linecap', 'round');
        path.setAttribute('stroke-linejoin', 'round');
        group.appendChild(path);
        return path;
      };
      const letteringAdvance = (character) => {
        if (character === ' ') return 9;
        if (/[.,!'ilI]/.test(character)) return 7;
        if (/[MWmw]/.test(character)) return 21;
        if (/[fjt]/.test(character)) return 11;
        return 15;
      };
      const scribbledLettering = (message, onLeft) => {
        // Distinct from the Great Vibes name: a casual, hastily jotted
        // Caveat note or uniform number, with individually crooked letters.
        const width = [...message].reduce((n, c) => n + letteringAdvance(c), 0);
        const scale = Math.min(1.08, 148 / Math.max(1, width));
        const drawingWidth = width * scale;
        const start = onLeft ? jitter(13, 27) :
          340 - drawingWidth - jitter(13, 27);
        const baseline = jitter(117, 128);
        const angle = jitter(-5.5, 5.5);
        const group = groupAt('handwritten-note', start, baseline, angle, scale);
        let pen = 0;
        for (const character of message) {
          const advance = letteringAdvance(character);
          if (character !== ' ') {
            const letter = document.createElementNS(svgNS, 'text');
            const y = jitter(-2.5, 2.7);
            const size = jitter(31, 37);
            letter.setAttribute('x', coord(pen));
            letter.setAttribute('y', coord(y));
            letter.setAttribute('font-family', '"Caveat","Comic Sans MS",cursive');
            letter.setAttribute('font-size', coord(size));
            letter.setAttribute('font-weight', random() < .24 ? '600' : '400');
            letter.setAttribute('letter-spacing', coord(jitter(-.8, .35)));
            letter.setAttribute('fill', 'currentColor');
            letter.setAttribute('stroke', 'currentColor');
            letter.setAttribute('stroke-width', coord(jitter(.15, .65)));
            letter.setAttribute('paint-order', 'stroke fill');
            letter.setAttribute('transform',
              'rotate(' + coord(jitter(-13, 11)) + ' ' + coord(pen) +
              ' ' + coord(y) + ')');
            letter.textContent = character;
            group.appendChild(letter);
          }
          pen += advance + jitter(-1.5, 1.3);
        }
        // Sometimes the note trails into a quick, lopsided pen flick.
        if (random() < .42)
          inkPath(group, 'M ' + point(width * .52, 7) + ' Q ' +
            point(width * .75, 12) + ' ' + point(Math.min(width, 139), 5), 1.7);
      };

      for (let extra = 0; extra < count; extra += 1) {
        const styleIndex = extra === 0 ? firstIndex :
          (firstIndex + 1 + (extraSeed >>> 23) % (styles.length - 1)) % styles.length;
        const kind = styles[styleIndex];
        // Prefer different sides if there are two extras, but don't make
        // their location, tilt, or sizes perfectly mirrored.
        const onLeft = (((extraSeed >>> 16) & 1) === 0) !== (extra === 1);
        const ballX = (onLeft ? 48 : 291) + jitter(-12, 12);
        const smallY = jitter(112, 119);
        if (kind === 'number') {
          scribbledLettering('#' + jersey, onLeft);
        } else if (kind === 'note') {
          scribbledLettering(
            phrases[(extraSeed >>> (extra ? 11 : 20)) % phrases.length], onLeft);
        } else if (kind === 'basketball') {
          const group = groupAt('sketched-basketball', ballX, smallY,
            jitter(-16, 19), jitter(.85, 1.06));
          // Intentionally unfinished/wobbly outline and uneven seams,
          // not a stamp-like SVG circle with a perfect cross.
          inkPath(group, 'M ' + point(-21, 0) + ' C ' + point(-26, -14) +
            ' ' + point(-11, -25) + ' ' + point(2, -23) +
            ' C ' + point(16, -23) + ' ' + point(25, -10) +
            ' ' + point(23, 4) + ' C ' + point(20, 19) +
            ' ' + point(5, 26) + ' ' + point(-8, 21) +
            ' C ' + point(-20, 16) + ' ' + point(-24, 8) +
            ' ' + point(-21, 0), 3.0);
          inkPath(group, 'M ' + point(-20, -3) + ' Q ' + point(1, -5) +
            ' ' + point(23, 5) + ' M ' + point(-2, -22) +
            ' C ' + point(5, -5) + ' ' + point(-7, 10) +
            ' ' + point(-4, 22), 2.4);
          inkPath(group, 'M ' + point(-16, -14) + ' C ' + point(-2, -6) +
            ' ' + point(-2, 8) + ' ' + point(-15, 15) +
            ' M ' + point(14, -14) + ' Q ' + point(2, 1) +
            ' ' + point(13, 15), 2);
        } else if (kind === 'ufo') {
          const group = groupAt('sketched-ufo', ballX, smallY,
            jitter(-15, 14), jitter(.83, 1.07));
          inkPath(group, 'M ' + point(-13, -4) + ' C ' + point(-9, -21) +
            ' ' + point(6, -21) + ' ' + point(13, -3) +
            ' M ' + point(-26, 1) + ' Q ' + point(-1, -10) +
            ' ' + point(25, 2) + ' Q ' + point(33, 9) +
            ' ' + point(3, 12) + ' Q ' + point(-20, 13) +
            ' ' + point(-26, 1), 3);
          inkPath(group, 'M ' + point(-4, 10) + ' L ' + point(-9, 22) +
            ' M ' + point(8, 10) + ' L ' + point(13, 22), 2.2);
          for (let i = -1; i <= 1; i++) {
            inkPath(group, 'M ' + point(i * 11 - 2, 4) +
              ' l ' + point(2, 1.2), 2.1);
          }
        } else if (kind === 'star') {
          const group = groupAt('rough-star', ballX, smallY,
            jitter(-20, 22), jitter(.9, 1.2));
          inkPath(group, 'M ' + point(-2, -22) + ' L ' + point(5, -5) +
            ' L ' + point(25, -3) + ' L ' + point(9, 8) +
            ' L ' + point(13, 23) + ' L ' + point(-2, 13) +
            ' L ' + point(-18, 23) + ' L ' + point(-12, 4) +
            ' L ' + point(-23, -8) + ' L ' + point(-5, -8) +
            ' L ' + point(-2, -22), 3.1);
          inkPath(group, 'M ' + point(19, -19) +
            ' L ' + point(26, -25), 2);
        } else if (kind === 'loop') {
          const anchorX = onLeft ? 86 : 251;
          const group = groupAt('loose-pen-flourish', anchorX, jitter(116, 126),
            jitter(-12, 12), jitter(.85, 1.07));
          inkPath(group, 'M ' + point(-57, 9) + ' C ' + point(-36, -8) +
            ' ' + point(-22, -12) + ' ' + point(-17, 1) +
            ' C ' + point(-12, 23) + ' ' + point(8, -22) +
            ' ' + point(24, -2) + ' S ' + point(50, 13) +
            ' ' + point(58, -8), 3.1);
          inkPath(group, 'M ' + point(28, 7) + ' Q ' + point(44, 14) +
            ' ' + point(60, 1), 1.6);
        } else {
          const anchorX = onLeft ? 75 : 259;
          const group = groupAt('freehand-squiggle', anchorX, jitter(116, 125),
            jitter(-12, 14), jitter(.92, 1.14));
          inkPath(group, 'M ' + point(-48, 4) + ' Q ' + point(-39, -19) +
            ' ' + point(-22, 3) + ' T ' + point(0, 4) +
            ' Q ' + point(12, -17) + ' ' + point(22, 3) +
            ' T ' + point(49, -8), 3.3);
          if (random() < .7)
            inkPath(group, 'M ' + point(30, 9) +
              ' Q ' + point(43, 13) + ' ' + point(58, 3), 1.7);
        }
      }
    }
    // Soft white bloom beneath the original ink, not an outlined stroke.
    // Unique filter IDs prevent cards in the binder, market and lightbox
    // from referencing each other's filters when cards are replaced.
    const glowId = 'dbl-auto-glow-' + (++autographGlowSequence);
    const inkNodes = Array.from(svg.children);
    const defs = document.createElementNS(svgNS, 'defs');
    for (const layer of [
      {name:'outer', blur:9, opacity:.52, spread:5},
      {name:'inner', blur:3.4, opacity:.62, spread:2}
    ]) {
      const filter = document.createElementNS(svgNS, 'filter');
      const id = glowId + '-' + layer.name;
      filter.setAttribute('id', id);
      filter.setAttribute('filterUnits', 'userSpaceOnUse');
      filter.setAttribute('primitiveUnits', 'userSpaceOnUse');
      filter.setAttribute('x', '-45');
      filter.setAttribute('y', '-45');
      filter.setAttribute('width', '430');
      filter.setAttribute('height', '240');
      filter.setAttribute('color-interpolation-filters', 'sRGB');
      const blur = document.createElementNS(svgNS, 'feGaussianBlur');
      blur.setAttribute('in', 'SourceGraphic');
      blur.setAttribute('stdDeviation', String(layer.blur));
      filter.appendChild(blur);
      defs.appendChild(filter);
      const glow = document.createElementNS(svgNS, 'g');
      glow.setAttribute('class', 'dbl-autograph-glow-' + layer.name);
      glow.setAttribute('filter', 'url(#' + id + ')');
      glow.setAttribute('opacity', String(layer.opacity));
      glow.setAttribute('aria-hidden', 'true');
      for (const node of inkNodes) glow.appendChild(node.cloneNode(true));
      for (const node of glow.querySelectorAll('text, path')) {
        if (node.getAttribute('fill') !== 'none') node.setAttribute('fill', '#fff');
        node.setAttribute('stroke', '#fff');
        const weight = Number(node.getAttribute('stroke-width')) || 0;
        node.setAttribute('stroke-width', String(weight + layer.spread));
        node.setAttribute('stroke-linejoin', 'round');
        node.setAttribute('stroke-linecap', 'round');
      }
      // Both white layers remain entirely blurred; the unmodified blue
      // artwork is always painted last, retaining crisp pen strokes.
      svg.insertBefore(glow, inkNodes[0]);
    }
    svg.insertBefore(defs, svg.firstChild);
    overlay.appendChild(svg);
    return overlay;
  }
  function positionAutograph(ink, placement) {
    if (!ink) return;
    if (!placement || placement.reset) {
      ink.style.removeProperty('translate');
      ink.style.removeProperty('scale');
      ink.style.removeProperty('rotate');
      return;
    }
    // Percentages in the saved record refer to the whole card, not pixels.
    const front = ink.parentElement;
    const w = parseFloat(getComputedStyle(ink).width) / (front?.clientWidth || 1);
    const h = parseFloat(getComputedStyle(ink).height) / (front?.clientHeight || 1);
    // Use layout-independent fractions even when the card is not displayed.
    const width = w > 0 && w <= 1 ? w : front?.classList.contains('dbl-topps-player-front') ? .88 : front?.classList.contains('dbl-bgtest-pack-front') ? .84 : .86;
    const height = h > 0 && h <= 1 ? h : front?.classList.contains('dbl-topps-player-front') ? .28 : front?.classList.contains('dbl-bgtest-pack-front') ? .26 : .27;
    ink.style.translate = (placement.x / width) + '% ' + (placement.y / height) + '%';
    ink.style.scale = String(placement.scale);
    ink.style.rotate = placement.rotation + 'deg';
  }
  function applyAutograph(front, card) {
    const ink = autographArtwork(card);
    if (!ink) return front;
    front.appendChild(ink);
    positionAutograph(ink,api.getAutographPlacement(card.id));
    return front;
  }

  function cardElement(card, sealed = false, onFirst = null) {
    const button = make('div', 'dbl-cards-card' + (sealed ? ' is-sealed' : ''));
    button.setAttribute('role', 'group');
    button.tabIndex = 0;
    button.dataset.cardId = card.id;
    button.dataset.cardName = card.name;
    // Mystery cards have no rarity-dependent styling until flipped over.
    // Revealed cards and cards already owned use their proper rarity color.
    if (!sealed) {
      button.dataset.rarity = card.rarity;
      if (card.autograph === true) button.dataset.autograph = 'true';
      if (isTeamSeason(card) || card.type === 'moment') button.dataset.teamVariant = teamVariant(card);
    }
    const cardLabel = isTeamSeason(card) || card.type === 'moment'
      ? String(card.era)+' '+card.name+' · '+teamVariantName(card) : card.name;
    button.setAttribute('aria-label', sealed ? 'Reveal mystery DBL card' :
      'View statistics for ' + cardLabel + ', ' + tierMap[card.rarity]?.label +
      (card.autograph ? ', autographed' : ''));
    const inner = make('span', 'dbl-cards-inner');
    inner.appendChild(applyAutograph(frontOf(card), card));
    if (isBackgroundTest(card)) {
      const action = inner.querySelector('.dbl-bgtest-pack-mask-status');
      const local = inner.querySelector('.dbl-bgtest-pack-local-button');
      const fileInput = inner.querySelector('.dbl-bgtest-pack-upload');
      const why = inner.querySelector('.dbl-bgtest-pack-why');
      const reason = inner.querySelector('.dbl-bgtest-pack-reason');
      why?.addEventListener('click', event => {
        event.stopPropagation();
        event.preventDefault();
        if (reason) reason.hidden = !reason.hidden;
      });
      local?.addEventListener('click', event => {
        event.stopPropagation();
        event.preventDefault();
        fileInput?.click();
      });
      fileInput?.addEventListener('click', event => event.stopPropagation());
      fileInput?.addEventListener('change', () => {
        const file = fileInput.files?.[0];
        fileInput.value = '';
        if (!file) return;
        const label = inner.querySelector('.dbl-bgtest-pack-mask-status');
        const image = inner.querySelector('.dbl-bgtest-pack-image');
        if (!image) return;
        if (!/^image\/(png|jpeg|webp)$/i.test(file.type) ||
            file.size > 10 * 1024 * 1024) {
          if (label) {
            label.disabled = true;
            label.textContent = 'IMAGE MUST BE PNG/JPEG/WEBP UNDER 10 MB';
          }
          return;
        }
        if (!window.DBLBackgroundTest?.createLocalPhoto) return;
        if (image._bgtestLocalUrl)
          window.DBLBackgroundTest.releaseLocalPhoto(image._bgtestLocalUrl);
        const url = window.DBLBackgroundTest.createLocalPhoto(file);
        image._bgtestLocalUrl = url;
        image._bgtestSources = [url];
        image._bgtestStockSrc = '';
        const badge = inner.querySelector('.dbl-bgtest-pack-stock-label');
        if (badge) badge.hidden = true;
        image._bgtestFailedLoad = new Set();
        image._bgtestTriedMasks = new Set();
        if (why) why.hidden = true;
        if (reason) reason.hidden = true;
        image.dataset.bgMaskStarted = '';
        image.dataset.bgMaskOriginal = '';
        image.dataset.bgMaskCutout = '';
        image.dataset.bgMaskSource = '';
        image.hidden = false;
        local.hidden = true;
        if (label) {
          label.textContent = 'LOADING LOCAL PHOTO…';
          label.disabled = true;
        }
        image.src = url;
        activateBackgroundPhoto(button, card, true);
      });
      action?.addEventListener('click', event => {
        event.stopPropagation();
        event.preventDefault();
        const image = inner.querySelector('.dbl-bgtest-pack-image');
        if (!image) return;
        if (action.dataset.action === 'retry') {
          image._bgtestTriedMasks = new Set();
          activateBackgroundPhoto(button, card, true);
        } else if (action.dataset.action === 'compare' &&
            image.dataset.bgMaskOriginal && image.dataset.bgMaskCutout) {
          const showingCutout = image.dataset.bgMaskVisible === 'cutout';
          image.src = showingCutout
            ? image.dataset.bgMaskOriginal : image.dataset.bgMaskCutout;
          image.dataset.bgMaskVisible = showingCutout ? 'original' : 'cutout';
          action.textContent = showingCutout ? 'SHOW CUTOUT' : 'SHOW ORIGINAL';
        }
      });
    }
    const reverse = backOf(card, sealed);
    inner.appendChild(reverse);
    button.appendChild(inner);
    let revealed = !sealed;
    const flipCard = () => {
      if (!revealed) {
        revealed = true;
        const newBack = backOf(card, false);
        // Newly revealed alternate-set backs need their own card-stock class;
        // all sealed cards still start with the identical mystery reverse.
        reverse.className = newBack.className;
        if (reverse.style.background) reverse.removeAttribute('style');
        reverse.replaceChildren(...Array.from(newBack.childNodes));
        button.classList.remove('is-sealed');
        button.dataset.rarity = card.rarity;
        if (card.autograph === true) button.dataset.autograph = 'true';
        if (isTeamSeason(card) || card.type === 'moment') button.dataset.teamVariant = teamVariant(card);
        playCardRevealEffect(button, card);
        activateBackgroundPhoto(button, card);
        if (isToppsUniform(card)) {
          const uniform = button.querySelector('.dbl-topps-uniform-image');
          if (uniform?.complete && uniform.naturalWidth > 0)
            activateUniformCutout(uniform);
        }
        scheduleNameFit();
        button.setAttribute('aria-label', 'View statistics for ' + cardLabel +
          ', ' + tierMap[card.rarity]?.label +
          (card.autograph === true ? ', autographed' : ''));
        if (onFirst) onFirst();
      } else {
        button.classList.toggle('is-turned');
        const favorite = button.querySelector('.dbl-cards-favorite-action');
        if (favorite) favorite.tabIndex = button.classList.contains('is-turned') ? 0 : -1;
        button.setAttribute('aria-label', button.classList.contains('is-turned')
          ? 'View front of ' + cardLabel : 'View statistics for ' + cardLabel);
        // Repeat the flourish when turning from the statistics side to the
        // front, never while displaying the readable statistics reverse.
        if (!button.classList.contains('is-turned'))
          playCardRevealEffect(button, card);
      }
    };
    // Pack Room pulls flip/reveal immediately on tap; never move them into
    // the zoom lightbox. Binder/collection cards keep their existing zoom,
    // with flip interaction inside the enlarged view. Reveal All still
    // calls _dblFlip directly and is unchanged.
    button._dblFlip = flipCard;
    if (card.autograph === true) {
      button._dblAutograph = {
        get:()=>api.getAutographPlacement(card.id),
        preview:placement=>positionAutograph(button.querySelector('.dbl-cards-autograph'),placement),
        save:placement=>api.setAutographPlacement(card.id,placement)
      };
    }
    const activateCard = () => {
      if (button.classList.contains('is-editing-autograph')) return;
      if (packStage.contains(button) || cardLightbox?.isOpen(button)) flipCard();
      else cardLightbox?.open(button);
    };
    button.addEventListener('click', activateCard);
    displayBinder?.attach(button,card);
    if (!sealed && isBackgroundTest(card)) {
      button._backgroundTestCard = card;
      if (backgroundPhotoObserver) backgroundPhotoObserver.observe(button);
    }
    button.addEventListener('keydown', event => {
      if (event.target !== button || (event.key !== 'Enter' && event.key !== ' ')) return;
      event.preventDefault();
      activateCard();
    });
    return button;
  }
  function newPackArt(tearing = false, type = packType, sealedCard = false) {
    const topps69=type==='topps-1969';
    const topps = type === 'topps-1968'||topps69;
    const background = type === 'background-test';
    const underground = type === 'underground-1968';
    const pack = make(sealedCard ? 'span' : 'div', 'dbl-cards-pack' +
      (tearing ? ' is-ripping' : '') + (sealedCard ? ' is-card-wrapper' : ''));
    pack.dataset.packType = type;
    if (type === 'mixed' || topps) {
      // Reuse each set's actual pre-flip face rather than designing a
      // separate wrapper. The tear line belongs only to the wrapper.
      const cover = make('span', 'dbl-cards-card is-sealed dbl-shared-pack-cover');
      cover.setAttribute('aria-hidden', 'true');
      const inner = make('span', 'dbl-cards-inner');
      const coverCard = topps
        ? {type: topps69 ? 'topps-1969-player' : 'topps-player', era: topps69 ? 1969 : 1968, series: topps69 ? 4 : 1}
        : {series: 0};
      inner.appendChild(backOf(coverCard, true));
      cover.appendChild(inner);
      pack.appendChild(cover);
      pack.appendChild(make('span', 'dbl-cards-pack-tear'));
      return pack;
    }
    pack.appendChild(make('span', 'dbl-cards-pack-crest',
      underground ? 'DBL / FREE PRESS' : background ? 'DBL / EXPERIMENT' : topps69?'DBL / 1969':topps ? 'DBL / 1968' : 'DBL / 1916'));
    pack.appendChild(make('strong', 'dbl-cards-pack-name',
      underground ? 'UNDERGROUND' : background ? 'MASK' : topps ? 'TOPPS' : 'HERITAGE'));
    pack.appendChild(make('span', 'dbl-cards-pack-shape',
      underground ? '✿' : background ? '02' : topps69?'69':topps ? '68' : '◇'));
    pack.appendChild(make('span', 'dbl-cards-pack-series',
      underground ? '1968 · THE UNDERGROUND' :
      background ? 'SERIES 2 · BACKGROUND TEST' :
        topps69?'1969 · PLAYER ISSUE':topps ? '1968 · TEST ISSUE' :
        'HERITAGE · THE COLLECTOR SERIES'));
    pack.appendChild(make('span', 'dbl-cards-pack-guarantee',
      sealedCard ? 'TAP TO REVEAL' : underground ? '5 CARDS · 20% HEADLINERS!' :
      background ? '5 CARDS · CURRENT OVR 50+' :
        topps69?'5 CARDS · TOPPS 1969':topps ? '5 CARDS · 1968 TOPPS ONLY' : '5 CARDS · RANDOM PULLS'));
    pack.appendChild(make('span', 'dbl-cards-pack-tear'));
    return pack;
  }
  function readyStage() {
    closeCardLightbox(true);
    packToken++;
    busy = false;
    packCards = [];
    actions.hidden = true;
    packStage.replaceChildren(newPackArt(),
      make('p', 'dbl-cards-stage-note', 'Tap Open to tear the wrapper and reveal five cards.'));
    showStatus();
  }
  function revealAll() {
    for (const card of packCards) {
      if (card.classList.contains('is-sealed')) card._dblFlip?.();
    }
    revealBtn.disabled = true;
  }
  function showPulls(picks, token, ownedBeforePack, ownedAfterPack) {
    if (token !== packToken) return;
    closeCardLightbox(true);
    busy = false;
    packStage.replaceChildren();
    packStage.appendChild(make('p', 'dbl-cards-stage-note',
      'Five cards added to your collection · Tap each card to reveal it'));
    const spread = make('div', 'dbl-cards-pull-grid');
    packCards = picks.map((card, index) => {
      // Never identify a sealed card as new or previously owned: doing so
      // could reveal information about its hidden rarity before the flip.
      const entry = make('div', 'dbl-cards-pull-entry');
      const status = make('span', 'dbl-cards-pull-status');
      const alreadyOwned = ownedBeforePack.get(card.id) || 0;
      // Include the newly collected card(s), including repeated editions
      // inside this same pack, in the compact post-reveal copy label.
      const totalOwned = ownedAfterPack.get(card.id) || alreadyOwned + 1;
      entry.appendChild(status);
      // A separate caption below the card avoids covering its portrait,
      // signature, or stats. Both rarity and estimated value stay secret
      // until the first flip; only the original card owns the price.
      const pullValue = make('div', 'dbl-cards-pull-value');
      pullValue.hidden = true;
      pullValue.title = 'Fictional DBL card market estimate; not real money';
      pullValue.appendChild(make('span', 'dbl-cards-pull-value-caption', 'EST. VALUE'));
      pullValue.appendChild(make('strong', 'dbl-cards-pull-price',
        marketMoney(api.marketValue(card))));
      // Share the existing weakly referenced value lookup with Settings
      // updates; no card copies or persistent prices are created.
      marketTags.set(pullValue, card);
      const element = cardElement(card, true, () => {
        const isNew = alreadyOwned === 0;
        status.textContent = isNew ? 'NEW CARD' : format(totalOwned) + 'x';
        // Keep the compact visible label without losing its accessible meaning.
        status.setAttribute('aria-label', isNew ? 'New card' :
          format(totalOwned) + ' copies owned including this pack');
        status.classList.add(isNew ? 'is-new' : 'is-owned');
        // This callback runs only the first time the card is revealed.
        // Repeated flips cannot replay the NEW burst or hide the value.
        pullValue.hidden = false;
        pullValue.classList.add('is-revealed');
        if (!hasUnrevealedPulls()) {
          revealBtn.disabled = true;
          showStatus();
        }
      });
      element.classList.add('dbl-cards-appearing');
      element.style.setProperty('--pack-position', index);
      entry.appendChild(element);
      entry.appendChild(pullValue);
      spread.appendChild(entry);
      return element;
    });
    packStage.appendChild(spread);
    scheduleNameFit();
    actions.hidden = false;
    revealBtn.disabled = false;
    showStatus();
  }
  function openPack() {
    if (hasUnrevealedPulls()) { showStatus(); return; }
    if (busy || clearing || transferBusy || deletingSelected ||
        api.status.merging || api.status.deletingCards ||
        !api.status.ready || api.status.loading) return;
    // Recheck when actually clicked: a stale or concurrently-opened tab
    // must not rely on the previously enabled button.
    const quota = packQuota();
    if (!quota.available) { showStatus(); return; }
    const pulled = api.getPack(packType);
    if (pulled.length !== 5) return;
    // Snapshot pre-pack ownership for the NEW CARD reveal (and only that);
    // total-copy labels will instead reflect the completed pack.
    const ownedBeforePack = new Map(api.items.map(card => [card.id, card.count]));
    // Reserve only after drawing a valid five-card pack. A failed collection
    // gets its slot back; successful openings keep their timer through
    // league-file changes, refreshes, and even clearing the collection.
    const reservation = packLimits?.reserve(packType) ||
      (packType === 'background-test'
        ? {ok:true,unlimited:true} : {ok:false});
    if (!reservation.ok) { showStatus(); return; }
    let collected = false;
    try { collected = api.collectPack(pulled); }
    catch (error) {
      packLimits?.release(reservation);
      showStatus();
      throw error;
    }
    if (!collected) {
      packLimits?.release(reservation);
      showStatus();
      return;
    }
    // Snapshot after collection succeeds: includes every copy from this
    // pack, even multiple pulls of the same edition. No inventory writes.
    const ownedAfterPack = new Map(api.items.map(card => [card.id, card.count]));
    busy = true;
    const token = ++packToken;
    actions.hidden = true;
    packStage.replaceChildren(newPackArt(true),
      make('p', 'dbl-cards-stage-note', 'Unsealing your collector pack…'));
    showStatus();
    window.setTimeout(() =>
      showPulls(pulled, token, ownedBeforePack, ownedAfterPack), reduced() ? 10 : 850);
  }
  function teamNameForCard(card) {
    const name = String(card.teamName || '').trim();
    // Older collection records may have a placeholder instead of a team name.
    return name && name !== 'Team unavailable' && name !== 'League archive'
      ? name : (String(card.team || '').trim() || name || 'Unknown team');
  }
  function syncTeamFilter() {
    // Only list teams represented by cards in the saved binder, not every
    // team from the uploaded league or the currently selected rarity.
    const teams = [...new Set(binderItems().map(teamNameForCard))]
      .sort((a, b) => a.localeCompare(b));
    const existing = Array.from(teamFilter.options).slice(1).map(option => option.value);
    if (existing.length === teams.length &&
        existing.every((value, index) => value === teams[index])) return;
    const selected = teamFilter.value;
    const all = make('option', '', 'All teams');
    all.value = 'all';
    const options = teams.map(name => {
      const option = make('option', '', name);
      option.value = name;
      return option;
    });
    teamFilter.replaceChildren(all, ...options);
    teamFilter.value = teams.includes(selected) ? selected : 'all';
  }
  function filteredCards() {
    const q = search.value.trim().toLocaleLowerCase();
    const tier = rarityFilter.value;
    const selectedTeam = teamFilter.value;
    const favoritesOnly = favoritesFilter.value === 'favorites';
    const result = binderItems().filter(item => {
      if (hideHeritage?.checked && item.series === 0) return false;
      if (favoritesOnly && !api.isFavorite(item.id)) return false;
      if (tier === 'autograph' ? item.autograph !== true :
          tier !== 'all' && tier !== item.rarity) return false;
      if (selectedTeam !== 'all' && teamNameForCard(item) !== selectedTeam) return false;
      return !q || item.name.toLocaleLowerCase().includes(q) ||
        String(item.nickname || '').toLocaleLowerCase().includes(q) ||
        item.team.toLocaleLowerCase().includes(q) ||
        item.teamName.toLocaleLowerCase().includes(q) ||
        String(item.era ?? '').includes(q);
    });
    switch (order.value) {
      case 'newest':
        // Unknown-date legacy cards come last. Among those, preserve the
        // best available historical clue: reverse their saved insertion order.
        // Newer duplicate pulls move their existing edition to the top.
        result.reverse().sort((a, b) =>
          (b.lastAddedAt || 0) - (a.lastAddedAt || 0));
        break;
      case 'name': result.sort((a, b) => a.name.localeCompare(b.name)); break;
      case 'duplicates':
        result.sort((a, b) => b.count - a.count || raritySortRank(b) - raritySortRank(a));
        break;
      case 'player':
        result.sort((a, b) => (b.peak ?? -1) - (a.peak ?? -1) ||
          raritySortRank(b) - raritySortRank(a)); break;
      case 'value':
        result.sort((a, b) => api.marketValue(b) - api.marketValue(a) ||
          a.name.localeCompare(b.name)); break;
      default:
        result.sort((a, b) => raritySortRank(b) - raritySortRank(a) ||
          (b.peak ?? -1) - (a.peak ?? -1) || a.name.localeCompare(b.name));
    }
    return result;
  }
  function updateGalleryCounts(total) {
    galleryCount.textContent = formattedCount(total) + ' card edition' +
      (total === 1 ? '' : 's') + ' shown';
    loadMore.hidden = total <= limit;
    loadMore.textContent = 'Show ' + Math.min(36, total - limit) + ' more';
  }
  // Reuse the actual front's edition classes and printed stock rather than
  // a generic beige sheet. Only the narrow exposed edges need to be drawn.
  // Do not clone portraits, controls, signatures, or complete card faces.
  function addOwnedStack(element, count) {
    if (count <= 1) return;
    const front = element.querySelector('.dbl-cards-inner > .dbl-cards-front');
    if (!front) return;
    element.dataset.ownedStack = count > 2 ? '3' : '2';
    const layers = Math.min(2, count - 1);
    for (let index = 1; index <= layers; index++) {
      const layer = make('span', front.className + ' dbl-owned-stack-layer');
      layer.dataset.stackLayer = String(index);
      layer.setAttribute('aria-hidden', 'true');
      layer.setAttribute('inert', '');
      // On 1969 cards the colored pennant reaches the exposed right edge.
      // Copy only that static typography and flag, never the photograph.
      if (front.classList.contains('dbl-topps69-front')) {
        const bar = front.querySelector('.dbl-topps69-bar');
        const footer = front.querySelector('.dbl-topps69-footer');
        if (bar && footer) layer.append(make('span', ''), bar.cloneNode(true), footer.cloneNode(true));
      }
      // Keep the live card first for existing selectors and interaction.
      element.appendChild(layer);
    }
  }
  function binderEntry(card, turned = false) {
    const cell = make('div', 'dbl-cards-binder-entry');
    cell.classList.toggle('is-selected', selectedCardIds.has(card.id));
    if (selectionMode) {
      const picker = make('label', 'dbl-cards-entry-picker');
      const checkbox = make('input', 'dbl-cards-entry-select');
      checkbox.type = 'checkbox';
      checkbox.checked = selectedCardIds.has(card.id);
      checkbox.disabled = deletingSelected || api.status.deletingCards;
      checkbox.setAttribute('aria-label', 'Select ' + card.name + ' for deletion, all copies');
      const text = make('span', '', 'Select');
      checkbox.addEventListener('change', () => {
        if (checkbox.checked) selectedCardIds.add(card.id);
        else selectedCardIds.delete(card.id);
        cell.classList.toggle('is-selected', checkbox.checked);
        updateSelectionControls();
      });
      picker.appendChild(checkbox);
      picker.appendChild(text);
      cell.appendChild(picker);
    }
    const element = cardElement(card);
    addOwnedStack(element, card.count);
    if (turned) {
      element.classList.add('is-turned');
      element.setAttribute('aria-label', 'View front of ' +
        (isTeamSeason(card) ? String(card.era) + ' ' + card.name : card.name));
      const favorite = element.querySelector('.dbl-cards-favorite-action');
      if (favorite) favorite.tabIndex = 0;
    }
    cell.appendChild(element);
    cell.appendChild(make('span', 'dbl-cards-owned',
      (card.autograph === true ? 'AUTOGRAPH · ' : '') + 'OWNED ×' + card.count));
    cell.appendChild(make('span', 'dbl-cards-binder-market',
      isBackgroundTest(card) ? 'TEST · CURRENT OVR ' + (card.currentOvr ?? '—')
        : 'EST. ' + marketMoney(api.marketValue(card))));
    return cell;
  }
  function updateSelectionControls() {
    const owned = new Map(binderItems().map(c => [c.id, c]));
    for (const id of selectedCardIds) if (!owned.has(id)) selectedCardIds.delete(id);
    const totalCopies = [...selectedCardIds].reduce((sum, id) =>
      sum + (owned.get(id)?.count || 0), 0);
    const blocked = busy || clearing || transferBusy || deletingSelected ||
      api.status.merging || api.status.deletingCards ||
      api.status.trading || !api.status.ready;
    selectToggle.disabled = blocked || owned.size === 0;
    selectToggle.setAttribute('aria-pressed', String(selectionMode));
    selectToggle.textContent = selectionMode ? 'Selecting cards' : 'Select cards';
    selectionActions.hidden = !selectionMode;
    selectionCount.textContent = selectedCardIds.size + ' edition' +
      (selectedCardIds.size === 1 ? '' : 's') + ' selected · ' +
      totalCopies + ' card' + (totalCopies === 1 ? '' : 's');
    deleteSelectedBtn.disabled = blocked || !selectedCardIds.size;
    selectVisibleBtn.disabled = blocked;
    deselectAllBtn.disabled = blocked || !selectedCardIds.size;
    cancelSelectionBtn.disabled = deletingSelected || api.status.deletingCards;
    const shown = filteredCards().slice(0, limit);
    const allShownSelected = shown.length > 0 &&
      shown.every(card => selectedCardIds.has(card.id));
    selectVisibleBtn.disabled ||= !shown.length;
    selectVisibleBtn.textContent = allShownSelected ? 'Deselect shown' : 'Select shown';
  }
  function syncSelectionChecks() {
    for (const cell of gallery.querySelectorAll('.dbl-cards-binder-entry')) {
      const id = cell.querySelector('.dbl-cards-card')?.dataset.cardId;
      const checked = selectedCardIds.has(id);
      const checkbox = cell.querySelector('.dbl-cards-entry-select');
      if (checkbox) checkbox.checked = checked;
      cell.classList.toggle('is-selected', checked);
    }
    updateSelectionControls();
  }
  function showGallery() {
    closeCardLightbox(true);
    syncTeamFilter();
    // Full redraws are still appropriate for genuine collection changes,
    // changing filters, or loading additional cards.
    const turned = new Set(Array.from(gallery.querySelectorAll(
      '.dbl-cards-card.is-turned'), card => card.dataset.cardId));
    const filtered = filteredCards();
    updateGalleryCounts(filtered.length);
    gallery.replaceChildren();
    if (!filtered.length) {
      gallery.appendChild(make('p', 'dbl-cards-empty', binderItems().length
        ? 'No cards match those filters.' :
          'Nothing in your binder yet. Open a pack to start collecting.'));
    } else {
      const fragment = document.createDocumentFragment();
      for (const card of filtered.slice(0, limit))
        fragment.appendChild(binderEntry(card, turned.has(card.id)));
      gallery.appendChild(fragment);
    }
    updateSelectionControls();
    scheduleNameFit();
  }
  function syncFavoriteButtons(id) {
    // Update every visible copy of the same edition, including pack pulls,
    // without destroying any card elements or restarting photo loads.
    const selected = api.isFavorite(id);
    for (const button of document.querySelectorAll('.dbl-cards-favorite-action')) {
      if (button.dataset.cardId !== id) continue;
      button.classList.toggle('is-favorite', selected);
      button.textContent = selected ? '♥' : '♡';
      button.setAttribute('aria-pressed', String(selected));
      button.setAttribute('aria-label',
        (selected ? 'Remove ' : 'Add ') + (button.closest('.dbl-cards-card')
          ?.dataset.cardName || 'card') +
        (selected ? ' from favorites' : ' to favorites'));
      button.title = selected ? 'Remove from favorites' : 'Add to favorites';
    }
  }
  function patchFavoritesGallery() {
    // The Favorites Only filter can gain/lose one entry while keeping every
    // other card DOM node (and its flipped state and image) untouched.
    const filtered = filteredCards();
    updateGalleryCounts(filtered.length);
    const wanted = filtered.slice(0, limit);
    const existing = new Map(Array.from(gallery.querySelectorAll(
      '.dbl-cards-binder-entry'), entry =>
      [entry.querySelector('.dbl-cards-card')?.dataset.cardId, entry]));
    if (!wanted.length) {
      for (const node of existing.values()) node.remove();
      if (!gallery.querySelector('.dbl-cards-empty'))
        gallery.appendChild(make('p', 'dbl-cards-empty',
          binderItems().length ? 'No cards match those filters.' :
            'Nothing in your binder yet. Open a pack to start collecting.'));
      updateSelectionControls();
      return;
    }
    gallery.querySelector('.dbl-cards-empty')?.remove();
    for (let i = 0; i < wanted.length; i++) {
      const card = wanted[i];
      const entry = existing.get(card.id) || binderEntry(card);
      const atPosition = gallery.children[i] || null;
      if (atPosition !== entry) gallery.insertBefore(entry, atPosition);
      existing.delete(card.id);
    }
    for (const node of existing.values()) node.remove();
    updateSelectionControls();
    scheduleNameFit();
  }
  function formattedCount(n) { return n.toLocaleString('en-US'); }

  // A checklist entry represents one player/rarity edition. Collected marks
  // are read from the saved binder, not independently entered or stored.
  function checklistData(series = activeChecklistSeries) {
    // Series 0 currently owns the checklist player pool. Only count owned
    // editions from the series selected through All Collections.
    const players = series === api.currentSeries
      ? api.checklistPlayers : [];
    // A signature annotates a physical copy, not a new checklist edition.
    // Signed-only ownership must satisfy the ORIGINAL player/rarity checklist
    // item, and signed + unsigned copies contribute to its one owned total.
    const owned = new Map();
    for (const card of api.items) {
      if ((card.series ?? api.currentSeries) !== series) continue;
      const editionId = card.autograph === true
        ? String(card.id).replace(/:auto$/, '') : card.id;
      const existing = owned.get(editionId);
      owned.set(editionId, {
        ...card,
        count: (existing?.count || 0) + card.count
      });
    }
    const totals = Object.fromEntries(completionTiers.map(tier =>
      [tier.id, {label: tier.label, possible: 0, collected: 0}]));
    const all = [];
    let collected = 0;
    if(series===4){
      const all=api.checklistTopps69.map(c=>({...c,team:c.teamName,franchiseKey:'tid:'+c.tid,franchiseName:c.franchiseName||c.teamName,label:isToppsUniform(c)?'1969 Uniform · '+c.uniform.toUpperCase():c.rookie?'Topps 1969 Rookie':'Topps 1969 Base',owned:owned.has(c.id),copies:owned.get(c.id)?.count||0}));
      const totals=Object.fromEntries(topps69Tiers.map(t=>[t.id,{label:t.id==='topps-1969'?'Base players':'1969 Uniforms',possible:0,collected:0}]));
      let collected=0;for(const card of all){const t=totals[card.rarity];if(t){t.possible++;if(card.owned){t.collected++;collected++;}}}
      return {all,collected,totals};
    }
    if (series === 3) {
      const all = [], totals = Object.fromEntries(undergroundCompletionTiers.map(t =>
        [t.id, {label:t.label, possible:0, collected:0}]));
      let collected = 0;
      for (const card of api.checklistUnderground) {
        const item = owned.get(card.id), isOwned = !!item;
        const stat = totals[card.rarity];
        if (!stat) continue;
        stat.possible++;
        if (isOwned) {stat.collected++;collected++;}
        all.push({
          id:card.id,pid:card.pid,tid:card.tid,type:card.type,
          name:card.name,team:card.teamName,era:1968,peak:card.peak,
          nickname:card.nickname || '',
          rookie:card.rookie,rarity:card.rarity,
          franchiseKey:Number.isInteger(card.tid) && card.tid >= 0 ?
            'tid:'+card.tid : 'unknown',
          franchiseName:card.franchiseName || card.teamName,
          label:card.rarity === 'underground-nickname' ?
            'They Call Him… · “' + card.nickname + '”' :
            card.rarity === 'underground-headliner' ?
            'Headliners! · Screenprint insert' :
            (card.rookie ? 'Underground · New Breed Rookie' : 'Underground · Base'),
          owned:isOwned,copies:item?.count || 0
        });
      }
      return {all,totals,collected};
    }
    if (series === 1) {
      const all = [], totals = Object.fromEntries(toppsCompletionTiers.map(t =>
        [t.id, {label: t.label, possible: 0, collected: 0}]));
      let collected = 0;
      for (const card of api.checklistTopps) {
        const item = owned.get(card.id), isOwned = !!item;
        const stat = totals[card.rarity];
        if (!stat) continue;
        stat.possible++;
        if (isOwned) {stat.collected++; collected++;}
        all.push({
          id: card.id, pid: card.pid, tid: card.franchiseTid,
          rookie: card.rookie, draftPick: card.draftPick,
          type: card.type, name: card.name,
          team: card.teamName, era: 1968,
          franchiseKey: Number.isInteger(card.franchiseTid) && card.franchiseTid >= 0
            ? 'tid:' + card.franchiseTid : 'unknown',
          franchiseName: card.franchiseName || card.teamName,
          peak: card.peak, rarity: card.rarity,
          label: card.type === 'topps-uniform' ? 'Topps Uniform · ' +
            String(card.uniform || '').toUpperCase() :
            (card.rookie ? 'Topps Rookie' : 'Topps Base'),
          owned: isOwned, copies: item?.count || 0
        });
      }
      return {all, totals, collected};
    }
    for (const player of players) {
      for (const tier of checklistTiers) {
        if (!Number.isFinite(player.peak) || player.peak < tier.minOvr) continue;
        const id = player.pid + ':' + tier.id;
        const item = owned.get(id);
        const isOwned = !!item;
        totals[tier.id].possible++;
        if (isOwned) { totals[tier.id].collected++; collected++; }
        all.push({
          id, pid: player.pid, name: player.name,
          rookie: player.rookie, draftPick: player.draftPick,
          team: player.teamName || player.team || 'Team unavailable',
          // Use the stable ZenGM franchise TID, not changing team names
          // or abbreviations, to group each eligible edition.
          franchiseKey: Number.isInteger(player.franchiseTid) && player.franchiseTid >= 0
            ? 'tid:' + player.franchiseTid : 'unknown',
          franchiseName: player.franchiseName || player.teamName || player.team || 'Team unavailable',
          peak: player.peak, era: player.era,
          rarity: tier.id, label: tier.label,
          owned: isOwned, copies: item?.count || 0
        });
      }
    }
    for (const card of api.checklistMoments) {
      const item = owned.get(card.id);
      totals.moment.possible++;
      if (item) {totals.moment.collected++; collected++;}
      all.push({...card,team:card.teamName,peak:null,label:'Moments · '+teamVariantName(card),
        franchiseKey:'moments',franchiseName:'Historical Moments',
        owned:!!item,copies:item?.count || 0});
    }
    const seasons = series === api.currentSeries
      ? api.checklistTeamSeasons : [];
    if (insertTier) {
      for (const season of seasons) {
        const item = owned.get(season.id);
        const isOwned = !!item;
        totals[insertTier.id].possible++;
        if (isOwned) {
          totals[insertTier.id].collected++;
          collected++;
        }
        all.push({
          id: season.id, type: 'team-season', tid: season.tid,
          teamVariant:teamVariant(season),
          won: season.won, lost: season.lost, tied: season.tied,
          finishKind: season.finishKind, playoffRoundsWon: season.playoffRoundsWon,
          name: season.name + ' (' + season.era + ')',
          team: season.teamName, era: season.era, peak: null,
          franchiseKey: Number.isInteger(season.tid) && season.tid >= 0
            ? 'tid:' + season.tid : 'unknown',
          franchiseName: season.franchiseName || season.teamName,
          rarity: insertTier.id, label: insertTier.label+' · '+teamVariantName(season),
          owned: isOwned, copies: item?.count || 0
        });
      }
    }
    return {all, totals, collected};
  }
  function checklistCounter(parent, label, collected, possible, rarity = 'all') {
    const box = make('button', 'dbl-cards-checklist-stat dbl-checklist-subset-link');
    box.type = 'button';
    box.setAttribute('aria-label', 'Open ' + label + ' visual checklist, ' + format(collected) + ' of ' + format(possible) + ' collected');
    box.addEventListener('click', () => {
      if (checklistViewMode) checklistViewMode.value = 'visual';
      checklistRarity.value = rarity;
      checklistSearch.value = '';
      checklistOwnership.value = 'all';
      checklistLimit = 80;
      if (rarity !== 'all') checklistOpenGroups.add(activeChecklistSeries + '|' + rarity);
      showChecklist();
      checklistList.scrollIntoView?.({block:'start',behavior:'instant'});
    });
    box.appendChild(make('strong', '', format(collected) + ' / ' + format(possible)));
    box.appendChild(make('span', '', label));
    const track = make('div', 'dbl-cards-checklist-track');
    const fill = make('span', 'dbl-cards-checklist-fill');
    fill.style.width = (possible ? collected / possible * 100 : 0).toFixed(2) + '%';
    track.appendChild(fill);
    box.appendChild(track);
    parent.appendChild(box);
  }
  function franchiseCompletionData(cards) {
    const groups = new Map();
    for (const card of cards) {
      const key = card.franchiseKey;
      if (!groups.has(key)) {
        groups.set(key, {
          key,
          name: key === 'unknown' ? 'Unassigned franchise' : card.franchiseName,
          totals: Object.fromEntries(activeCompletionTiers().map(tier => [
            tier.id, {collected: 0, possible: 0}
          ])),
          overall: {collected: 0, possible: 0}
        });
      }
      const group = groups.get(key);
      const tier = group.totals[card.rarity];
      if (!tier) continue;
      tier.possible++;
      group.overall.possible++;
      if (card.owned) {
        tier.collected++;
        group.overall.collected++;
      }
    }
    return [...groups.values()].sort((a, b) =>
      a.name.localeCompare(b.name) || a.key.localeCompare(b.key));
  }

  function compareFranchiseCompletion(a, b) {
    const fallback = a.name.localeCompare(b.name) || a.key.localeCompare(b.key);
    if (franchiseSortKey === 'franchise')
      return franchiseSortDirection === 'asc' ? fallback : -fallback;
    const key = franchiseSortKey;
    const aTally = key === 'overall' ? a.overall : a.totals[key];
    const bTally = key === 'overall' ? b.overall : b.totals[key];
    // An ineligible edition (—) is always last, regardless of sort direction.
    if (!aTally?.possible && bTally?.possible) return 1;
    if (!bTally?.possible && aTally?.possible) return -1;
    const direction = franchiseSortDirection === 'asc' ? 1 : -1;
    const aPct = aTally?.possible ? aTally.collected / aTally.possible : 0;
    const bPct = bTally?.possible ? bTally.collected / bTally.possible : 0;
    return (aPct - bPct) * direction ||
      ((aTally?.collected || 0) - (bTally?.collected || 0)) * direction ||
      ((aTally?.possible || 0) - (bTally?.possible || 0)) * direction ||
      fallback;
  }

  function renderFranchiseCompletion(cards, focusKey = null) {
    const previousScroll = checklistFranchises.querySelector('.dbl-cards-franchise-scroll')?.scrollLeft || 0;
    checklistFranchises.replaceChildren();
    const groups = franchiseCompletionData(cards).sort(compareFranchiseCompletion);
    if (!groups.length) {
      checklistFranchises.appendChild(make('p', 'dbl-cards-empty',
        'No franchise editions are eligible in this league archive.'));
      return;
    }

    const scroll = make('div', 'dbl-cards-franchise-scroll');
    scroll.tabIndex = 0;
    scroll.setAttribute('role', 'region');
    scroll.setAttribute('aria-label', 'Franchise completion by rarity, scroll horizontally to see all editions');

    const table = make('table', 'dbl-cards-franchise-table');
    const thead = make('thead');
    const head = make('tr');
    function appendSortableHeader(key, label, isOverall = false) {
      const th = make('th', isOverall ? 'is-overall' : '');
      th.scope = 'col';
      if (franchiseSortKey === key) {
        th.setAttribute('aria-sort', franchiseSortDirection === 'asc'
          ? 'ascending' : 'descending');
      }
      const button = make('button', 'dbl-cards-franchise-sort' +
        (franchiseSortKey === key ? ' is-sorted' : ''));
      button.type = 'button';
      button.dataset.sortKey = key;
      button.setAttribute('aria-label', 'Sort franchises by ' + label +
        (franchiseSortKey === key ? ', ' + franchiseSortDirection + 'ending' : ''));
      button.appendChild(make('span', '', label));
      const indicator = make('span', 'dbl-cards-franchise-sort-arrow',
        franchiseSortKey === key
          ? (franchiseSortDirection === 'asc' ? '▲' : '▼') : '↕');
      indicator.setAttribute('aria-hidden', 'true');
      button.appendChild(indicator);
      button.addEventListener('click', () => {
        if (franchiseSortKey === key) {
          franchiseSortDirection = franchiseSortDirection === 'asc' ? 'desc' : 'asc';
        } else {
          franchiseSortKey = key;
          franchiseSortDirection = key === 'franchise' ? 'asc' : 'desc';
        }
        renderFranchiseCompletion(cards, key);
      });
      th.appendChild(button);
      head.appendChild(th);
    }
    appendSortableHeader('franchise', 'Franchise');
    for (const tier of activeCompletionTiers()) appendSortableHeader(tier.id, tier.label);
    appendSortableHeader('overall', 'Overall', true);
    thead.appendChild(head);
    table.appendChild(thead);

    const tbody = make('tbody');
    function appendProgressCell(row, tally, label, groupName, overall = false) {
      const td = make('td', overall ? 'is-overall' : '');
      if (!tally.possible) {
        td.appendChild(make('span', 'dbl-cards-franchise-na', '—'));
        td.title = 'No eligible ' + label + ' editions for ' + groupName;
      } else {
        const percent = tally.collected / tally.possible * 100;
        const count = make('strong', 'dbl-cards-franchise-count',
          format(tally.collected) + ' / ' + format(tally.possible));
        const pct = make('span', 'dbl-cards-franchise-percent', percent.toFixed(1) + '%');
        const track = make('span', 'dbl-cards-franchise-track');
        const fill = make('span', 'dbl-cards-franchise-fill');
        fill.style.width = percent.toFixed(2) + '%';
        track.appendChild(fill);
        td.append(count, pct, track);
        td.title = format(tally.collected) + ' of ' + format(tally.possible) +
          ' ' + label + ' editions collected for ' + groupName;
      }
      row.appendChild(td);
    }
    for (const group of groups) {
      const tr = make('tr');
      const name = make('th', 'dbl-cards-franchise-name', group.name);
      name.scope = 'row';
      tr.appendChild(name);
      for (const tier of activeCompletionTiers()) {
        appendProgressCell(tr, group.totals[tier.id], tier.label, group.name);
      }
      appendProgressCell(tr, group.overall, 'overall', group.name, true);
      tbody.appendChild(tr);
    }
    table.appendChild(tbody);
    scroll.appendChild(table);
    checklistFranchises.appendChild(scroll);
    scroll.scrollLeft = previousScroll;
    if (focusKey !== null) {
      const button = Array.from(scroll.querySelectorAll('.dbl-cards-franchise-sort'))
        .find(item => item.dataset.sortKey === focusKey);
      button?.focus({preventScroll: true});
    }
  }

  // Use only real owned records for the artwork. A signed-only copy fills
  // its ordinary edition slot, with the actual signature intact.
  function checklistOwnedArt(series, items = api.items) {
    const owned = new Map();
    for (const card of items) {
      if ((card.series ?? api.currentSeries) !== series || !(card.count > 0)) continue;
      const id = card.autograph === true ? String(card.id).replace(/:auto$/, '') : card.id;
      if (!owned.has(id) || (owned.get(id).autograph === true && card.autograph !== true))
        owned.set(id, card);
    }
    return owned;
  }
  function clearChecklistArt() {
    checklistArtObserver?.disconnect();
    checklistArtObserver = null;
    checklistArtPending = new WeakMap();
  }
  function hydrateChecklistArt(slot) {
    const card = checklistArtPending.get(slot);
    if (!card || !slot.isConnected) return;
    checklistArtObserver?.unobserve(slot);
    checklistArtPending.delete(slot);
    slot.replaceWith(cardElement(card));
    scheduleNameFit();
  }
  function observeChecklistArt(slot, card) {
    checklistArtPending.set(slot, card);
    if (typeof window.IntersectionObserver !== 'function') {
      // Older browsers still get the real cards, not a broken placeholder.
      hydrateChecklistArt(slot);
      return;
    }
    if (!checklistArtObserver) {
      checklistArtObserver = new window.IntersectionObserver(entries => {
        for (const entry of entries) {
          if (entry.isIntersecting) hydrateChecklistArt(entry.target);
        }
      }, {rootMargin:'200px 0px'});
    }
    checklistArtObserver.observe(slot);
  }
  function renderVisualChecklist(result, totals) {
    const owned = checklistOwnedArt(activeChecklistSeries);
    const buckets = new Map();
    for (const card of result) {
      if (!buckets.has(card.rarity)) buckets.set(card.rarity, []);
      buckets.get(card.rarity).push(card);
    }
    // Group by the existing rarity subsets; keep the chosen sort within each.
    const tiers = activeCompletionTiers().map(t => t.id).filter(key => buckets.has(key));
    const extra = [...buckets.keys()].filter(key => !tiers.includes(key));
    for (const rarity of [...tiers, ...extra]) {
      const cards = buckets.get(rarity);
      const key = activeChecklistSeries + '|' + rarity;
      const group = make('details','dbl-checklist-visual-group');
      const label = totals[rarity]?.label || tierMap[rarity]?.label || 'Editions';
      const ownedCount = cards.filter(card => card.owned).length;
      const summary = make('summary','dbl-checklist-visual-heading');
      summary.append(make('strong','',label),
        make('span','dbl-checklist-visual-tally',format(ownedCount)+' / '+format(cards.length)+' collected'));
      group.appendChild(summary);
      const grid = make('div','dbl-checklist-visual-grid');
      grid.setAttribute('role','list');
      grid.setAttribute('aria-label',label+' card slots');
      group.appendChild(grid);
      let built = false;
      const fill = () => {
        if (built) return;
        built = true;
        const fragment = document.createDocumentFragment();
        const pending = [];
        for (const card of cards) {
          const actual = owned.get(card.id);
          const cell = make('div','dbl-checklist-visual-slot'+(actual?' is-owned':' is-missing'));
          cell.setAttribute('role','listitem');
          const slot = make('div','dbl-checklist-card-outline'+(actual?' is-loading':''));
          slot.setAttribute('role','img');
          slot.setAttribute('aria-label',(actual?'Collected: ':'Missing: ')+card.name+' · '+card.label);
          cell.appendChild(slot);
          const details = make('div','dbl-checklist-slot-caption');
          details.appendChild(make('strong','',card.name));
          details.appendChild(make('span','',card.label));
          details.appendChild(make('span','dbl-checklist-slot-status',actual?
            'OWNED'+(card.copies>1?' ×'+card.copies:''):'MISSING'));
          cell.appendChild(details);
          fragment.appendChild(cell);
          if (actual) pending.push([slot,actual]);
        }
        grid.appendChild(fragment);
        for (const [slot,actual] of pending) observeChecklistArt(slot,actual);
        scheduleNameFit();
      };
      group.addEventListener('toggle',() => {
        if (!group.isConnected) return;
        if (group.open) { checklistOpenGroups.add(key); fill(); }
        else checklistOpenGroups.delete(key);
      });
      checklistList.appendChild(group);
      if (checklistOpenGroups.has(key) || buckets.size===1 ||
          checklistRarity.value===rarity || checklistSearch.value.trim()) {
        group.open = true;
        fill();
      }
    }
  }

  function showChecklist() {
    if (activeCardsSubtab !== CHECKLIST_TAB_INDEX || panel.hidden) return;
    if(activeChecklistSeries===4&&!api.status.topps69Available)activeChecklistSeries=0;
    const topps69=activeChecklistSeries===4;
    const topps = activeChecklistSeries === 1, underground = activeChecklistSeries === 3;
    checklistSeriesContext.textContent = topps69?'Topps 1969 · Player issue':underground
      ? '1968 Underground · Free Press Issue' : topps
        ? '1968 Topps · Test Issue' : 'Heritage · Original collection';
    checklistDescription.textContent = topps69?'Every eligible 1969 player, including rookies, plus home and away uniform inserts.':underground
      ? 'Every eligible 1968 player as a psychedelic base card and a Headliners! insert, plus selected They Call Him… nickname cards.' : topps
      ? 'Every 1968-active player, including rookies, and home/away uniform inserts from the uploaded league archive.'
      : 'Every obtainable player edition and every eligible Base, Bronze, Silver and Gold Team Season insert. Editions check off when collected.';
    checklistFranchiseDescription.textContent = topps69?'1969 player and uniform completion by franchise.':underground
      ? '1968 Underground Base, Headliners!, and curated They Call Him… editions by historical franchise; duplicates count once.' : topps
      ? '1968 Topps player and uniform completion, grouped by 1968 franchise. Duplicates count once.'
      : 'Completion by franchise, including peak-season player editions and historical Team Season inserts. Name changes stay grouped; duplicates count once.';
    checklistNote.textContent = topps69?'One player card per eligible 1969 player plus a home and away uniform per team. Topps 1969 packs draw 95% players and 5% uniforms when both pools are available. R identifies rookies; duplicates count once.':underground
      ? 'Each eligible 1968 player has Base and Headliners! editions. They Call Him… contains only selected players with approved nicknames. If at least one is eligible, Underground-only pack slots are 90% Base, 5% Headliners!, and 5% nicknames; without eligible nicknames the split is 95% Base and 5% Headliners!. No inserts are guaranteed. Rookie indicators and saved collections remain unchanged.' : topps
      ? 'One plain-paper 1968 Topps card per eligible player, with rookie styling for first-season players, plus one home and one away uniform placeholder per 1968 team. No Chrome or Refractor tiers; rare autograph variations can appear but are not required for standard set completion. The checklist comes from the uploaded league export; owned cards remain saved even when that file is unloaded.'
      : 'One entry per player and standard eligible rarity: Base 35+, Chrome 45+, Refractor 55+, and Black Label 60+ peak OVR. Team Season Base is available for every season; Bronze for playoff teams, Silver for finalists, Gold for champions. Each finish is a separate collectible edition. Autographs remain separate; duplicates count once. Owned cards missing from a newer export stay in My Collection.';
    const s = api.status;
    if (checklistList.querySelector('.dbl-cards-lightbox-placeholder')) closeCardLightbox(true);
    clearChecklistArt();
    const visual = checklistViewMode?.value !== 'list';
    checklistList.classList.toggle('is-visual',visual);
    checklistList.setAttribute('role',visual?'region':'list');
    if (visual) checklistList.setAttribute('aria-label','Visual card checklist subsets');
    else checklistList.removeAttribute('aria-label');
    checklistStats.replaceChildren();
    checklistFranchises.replaceChildren();
    checklistList.replaceChildren();
    checklistMore.hidden = true;
    if (!s.ready) {
      checklistCaption.textContent = 'Restoring your collected cards…';
      return;
    }
    if (!s.hasFile) {
      checklistCaption.textContent =
        'Upload a league export to see every possible card. Your owned cards remain saved in My Collection.';
      checklistList.appendChild(make('p', 'dbl-cards-empty',
        'The complete checklist is generated from players in your league archive.'));
      return;
    }
    if (s.loading || (s.season === null && !s.problem)) {
      checklistCaption.textContent = 'Building the checklist from your league file…';
      return;
    }
    if (s.problem) {
      checklistCaption.textContent = s.problem;
      return;
    }
    const {all, totals, collected} = checklistData();
    const progress = all.length ? collected / all.length * 100 : 0;
    checklistCounter(checklistStats, 'Overall · ' + progress.toFixed(1) + '%',
      collected, all.length);
    if(activeChecklistSeries===4){for(const tier of topps69Tiers){const t=totals[tier.id];checklistCounter(checklistStats,t.label,t.collected,t.possible,tier.id);}}
    else if (activeChecklistSeries === 3) {
      for (const tier of undergroundCompletionTiers) {
        const t = totals[tier.id];
        checklistCounter(checklistStats, t.label, t.collected, t.possible,tier.id);
      }
    } else if (activeChecklistSeries === 1) {
      for (const tier of toppsCompletionTiers) {
        const t = totals[tier.id];
        checklistCounter(checklistStats, t.label, t.collected, t.possible,tier.id);
      }
    } else {
      for (const tier of checklistTiers) {
        const t = totals[tier.id];
        checklistCounter(checklistStats, t.label + ' · peak OVR ' + tier.minOvr + '+',
          t.collected, t.possible,tier.id);
      }
      if (insertTier) {
        const t = totals[insertTier.id];
        checklistCounter(checklistStats, 'Team Season inserts', t.collected, t.possible,insertTier.id);
      }
      checklistCounter(checklistStats,'Moments',totals.moment.collected,totals.moment.possible,'moment');
    }
    // Compute from the complete eligible Series checklist, not from the
    // player search, ownership, rarity filters or pagination.
    renderFranchiseCompletion(all);
    const query = checklistSearch.value.trim().toLocaleLowerCase();
    const rarity = checklistRarity.value;
    const ownership = checklistOwnership.value;
    const result = all.filter(card =>
      (rarity === 'all' || card.rarity === rarity) &&
      (ownership === 'all' || (ownership === 'owned') === card.owned) &&
      (!query || card.name.toLocaleLowerCase().includes(query) ||
        String(card.nickname || '').toLocaleLowerCase().includes(query) ||
        card.team.toLocaleLowerCase().includes(query) ||
        String(card.era ?? '').includes(query)));
    if (checklistSort.value === 'rating') {
      result.sort((a, b) => b.peak - a.peak ||
        a.name.localeCompare(b.name) || raritySortRank(b) - raritySortRank(a));
    } else if (checklistSort.value === 'value') {
      result.sort((a, b) => api.marketValue(b) - api.marketValue(a) ||
        a.name.localeCompare(b.name));
    } else if (checklistSort.value === 'rarity') {
      result.sort((a, b) => raritySortRank(b) - raritySortRank(a) ||
        a.name.localeCompare(b.name));
    } else {
      result.sort((a, b) => a.name.localeCompare(b.name) ||
        raritySortRank(b) - raritySortRank(a));
    }
    checklistCaption.textContent =
      format(collected) + ' of ' + format(all.length) + ' editions collected (' +
      progress.toFixed(1) + '%). ' + (visual ? format(result.length) + ' matching card slots. Open a subset to view its cards.' :
      'Showing ' + format(Math.min(checklistLimit, result.length)) + ' of ' + format(result.length) + ' matching editions.');
    if (!result.length) {
      checklistList.appendChild(make('p', 'dbl-cards-empty',
        all.length ? 'No card editions match those filters.' :
          'No eligible players are in this league export.'));
      return;
    }
    if (visual) { renderVisualChecklist(result,totals); return; }
    const fragment = document.createDocumentFragment();
    for (const card of result.slice(0, checklistLimit)) {
      const entry = make('div', 'dbl-cards-checklist-entry' +
        (card.owned ? ' is-owned' : ' is-missing'));
      entry.setAttribute('role', 'listitem');
      const mark = make('span', 'dbl-cards-checklist-mark', card.owned ? '✓' : '');
      mark.setAttribute('aria-label', card.owned ? 'Collected' : 'Not collected');
      mark.setAttribute('role', 'img');
      entry.appendChild(mark);
      const details = make('div', 'dbl-cards-checklist-player');
      details.appendChild(make('strong', '', card.name));
      details.appendChild(make('span', '', card.team +
        (card.era === null ? '' : ' · ' + card.era)));
      details.appendChild(make('span', 'dbl-cards-checklist-market',
        'EST. ' + marketMoney(api.marketValue(card))));
      entry.appendChild(details);
      entry.appendChild(make('span', 'dbl-cards-checklist-ovr',
        card.type === 'moment' ? 'EVENT' : card.type === 'team-season' ? 'TEAM' :
          isToppsUniform(card) ? 'KIT' :
          card.type === 'topps-player' ? '1968' : 'OVR ' + card.peak));
      const edition = make('span', 'dbl-cards-checklist-edition', card.label);
      edition.dataset.rarity = card.rarity;
      entry.appendChild(edition);
      entry.appendChild(make('span', 'dbl-cards-checklist-owned-label',
        card.owned ? 'OWNED' + (card.copies > 1 ? ' ×' + card.copies : '') : 'MISSING'));
      fragment.appendChild(entry);
    }
    checklistList.appendChild(fragment);
    checklistMore.hidden = result.length <= checklistLimit;
    checklistMore.textContent = 'Show ' +
      format(Math.min(80, result.length - checklistLimit)) + ' more editions';
  }
  // Five daily partners live entirely inside Cards; all card artwork,
  // estimated values and flip/lightbox behavior use the existing renderers.
  let marketNotice = '';
  const marketTitle = card => isTeamSeason(card) || card.type === 'moment'
    ? String(card.era) + ' ' + card.name + ' · ' + teamVariantName(card)
    : (card.name || 'Unknown player');
  function closeMarketDialog() {
    if (marketTradeBusy || marketOverlay.hidden) return;
    marketOverlay.hidden = true;
    document.body.style.overflow = marketScrollBefore;
    activeMarketOffer = null;
    marketSelection.clear();
    marketFeedback.textContent = '';
    if (marketPreviousFocus?.isConnected) marketPreviousFocus.focus();
    marketPreviousFocus = null;
  }
  function refreshMarketTotals() {
    if (!activeMarketOffer) return;
    const inventory = new Map(api.items.map(card=>[card.id,card]));
    let sum=0, copies=0;
    for (const [id,count] of marketSelection) {
      const card = inventory.get(id);
      if (!card || card.count < count || count < 1) {
        marketSelection.delete(id);
        continue;
      }
      sum += api.marketValue(card) * count;
      copies += count;
    }
    const wanted = api.marketValue(activeMarketOffer.card);
    marketGiveValue.textContent = marketMoney(sum);
    marketWantValue.textContent = marketMoney(wanted);
    marketSubmit.disabled = marketTradeBusy || api.status.trading || copies === 0;
  }
  function showMarketMyCards() {
    if (!activeMarketOffer) return;
    const inventory = api.items.filter(card =>
      !isBackgroundTest(card) && card.rarity !== 'background-test' &&
      card.id !== activeMarketOffer.card.id);
    const wanted = Math.max(.01, api.marketValue(activeMarketOffer.card));
    const worth = card => Math.max(.01,api.marketValue(card));
    inventory.sort((a,b) =>
      Math.abs(Math.log(worth(a)/wanted)) -
        Math.abs(Math.log(worth(b)/wanted)) ||
      a.name.localeCompare(b.name));
    const q=marketSearch.value.trim().toLowerCase();
    const matched = inventory.filter(card =>
      !q || card.name.toLowerCase().includes(q) ||
      (card.nickname || '').toLowerCase().includes(q) ||
      String(card.teamName || '').toLowerCase().includes(q) ||
      (tierMap[card.rarity]?.label || '').toLowerCase().includes(q));
    const selectedFirst = matched.filter(c => marketSelection.has(c.id));
    const others = matched.filter(c => !marketSelection.has(c.id));
    const visible = [...selectedFirst,...others].slice(0,120);
    const frag=document.createDocumentFragment();
    if (!visible.length) frag.appendChild(make('p','dbl-cards-empty',
      inventory.length ? 'No cards match this search.' :
        'No eligible cards in your collection. Open packs before making a trade.'));
    for (const card of visible) {
      const row=make('div','dbl-market-owned-row');
      const checked=marketSelection.has(card.id);
      row.classList.toggle('is-chosen',checked);
      const check=make('input','dbl-market-owned-checkbox');
      check.type='checkbox';check.checked=checked;
      check.setAttribute('aria-label','Offer ' + marketTitle(card));
      const label=make('div','dbl-market-owned-label');
      label.appendChild(make('strong','',marketTitle(card)));
      label.appendChild(make('small','',
        (tierMap[card.rarity]?.label || 'Card') +
        (card.autograph ? ' · Autograph' : '') +
        ' · Owned ×' + card.count +
        ' · ' + marketMoney(api.marketValue(card)) + ' each'));
      const amount=make('label','dbl-market-owned-quantity');
      amount.appendChild(make('span','','Copies'));
      const copies=make('input','dbl-market-quantity-input');
      copies.type='number';copies.inputMode='numeric';copies.min='1';
      copies.max=String(card.count);copies.step='1';
      copies.value=String(marketSelection.get(card.id)||1);
      copies.disabled=!checked;
      copies.setAttribute('aria-label','Number of ' + marketTitle(card) + ' copies to offer');
      const update = () => {
        const parsed=Number(copies.value);
        const n=Number.isInteger(parsed) ? Math.min(card.count,Math.max(1,parsed)):1;
        copies.value=String(n);
        if (check.checked) marketSelection.set(card.id,n);
        else marketSelection.delete(card.id);
        row.classList.toggle('is-chosen',check.checked);
        copies.disabled=!check.checked;
        marketFeedback.textContent='';
        marketFeedback.classList.remove('is-error');
        refreshMarketTotals();
      };
      check.addEventListener('change',update);
      copies.addEventListener('change',update);
      amount.appendChild(copies);
      row.append(check,label,amount);
      frag.appendChild(row);
    }
    if (matched.length>visible.length)
      frag.appendChild(make('p','dbl-market-more-hint',
        'Showing ' + visible.length + ' of ' + matched.length +
        ' matches. Search to find additional cards.'));
    marketOwnCards.replaceChildren(frag);
    refreshMarketTotals();
  }
  function openMarketDialog(offer) {
    if (!offer || offer.sold || api.status.trading || marketTradeBusy) return;
    closeCardLightbox(true);
    activeMarketOffer=offer;
    marketSelection.clear();
    marketPreviousFocus=document.activeElement;
    marketScrollBefore=document.body.style.overflow;
    document.body.style.overflow='hidden';
    marketModalTitle.textContent='Trade with ' + offer.name;
    marketModalIntro.textContent='They are offering ' + marketTitle(offer.card) +
      '. Choose some of your own cards and offer a package. ' +
      'A fair value helps, but acceptance is never guaranteed.';
    marketSearch.value='';
    marketFeedback.textContent='';
    marketFeedback.classList.remove('is-error');
    marketOverlay.hidden=false;
    showMarketMyCards();
    marketClose.focus();
  }
  function showMarket() {
    if (activeCardsSubtab !== MARKET_TAB_INDEX || panel.hidden) return;
    api.ensurePool();
    marketGrid.replaceChildren();
    const status=api.status;
    const offers=api.getMarketOffers?.() || [];
    if (!offers.length) {
      marketStatus.textContent=status.loading
        ? 'Building the collector market from your league file…'
        : 'Upload a league file in the app to see the ten collectors’ offers.';
      return;
    }
    const today=new Date().toLocaleDateString();
    marketStatus.textContent=marketNotice ||
      'Ten collectors · ' + today +
      ' · Offers refresh tomorrow · Tap a card to inspect it';
    const frag=document.createDocumentFragment();
    for (const offer of offers) {
      const dealer=make('article','dbl-market-dealer' +
        (offer.sold?' is-sold':''));
      const heading=make('div','dbl-market-dealer-header');
      heading.appendChild(make('span','dbl-market-avatar',
        offer.name.slice(4,6).toUpperCase()));
      const info=make('div','');
      info.appendChild(make('strong','',offer.name));
      info.appendChild(make('small','',offer.style));
      heading.appendChild(info);
      dealer.appendChild(heading);
      const cover=make('div','dbl-market-card-art');
      cover.appendChild(cardElement(offer.card));
      dealer.appendChild(cover);
      dealer.appendChild(make('strong','dbl-market-card-name',
        marketTitle(offer.card)));
      dealer.appendChild(make('span','dbl-market-card-edition',
        (tierMap[offer.card.rarity]?.label || 'Card') +
        (offer.card.autograph === true ? ' · Signed' : '')));
      const value=make('div','dbl-market-dealer-value');
      value.appendChild(make('span','','EST. VALUE'));
      value.appendChild(make('strong','',marketMoney(api.marketValue(offer.card))));
      dealer.appendChild(value);
      const button=make('button','dbl-market-button',
        offer.sold ? 'Traded · Come back tomorrow' : 'Trade');
      button.type='button';button.disabled=offer.sold||status.trading||
        status.merging||status.deletingCards;
      if (!offer.sold) button.addEventListener('click',()=>openMarketDialog(offer));
      dealer.appendChild(button);
      frag.appendChild(dealer);
    }
    marketGrid.appendChild(frag);
    scheduleNameFit();
  }
  marketCancel.addEventListener('click',closeMarketDialog);
  marketClose.addEventListener('click',closeMarketDialog);
  marketOverlay.addEventListener('click',event=>{
    if (event.target===marketOverlay) closeMarketDialog();
  });
  marketOverlay.addEventListener('keydown',event=>{
    if (event.key==='Escape') {
      event.preventDefault();closeMarketDialog();return;
    }
    if (event.key!=='Tab') return;
    const controls=[...marketOverlay.querySelectorAll(
      'button:not([disabled]),input:not([disabled])')];
    if (!controls.length) return;
    const first=controls[0],last=controls[controls.length-1];
    if (event.shiftKey&&document.activeElement===first) {
      event.preventDefault();last.focus();
    } else if (!event.shiftKey&&document.activeElement===last) {
      event.preventDefault();first.focus();
    }
  });
  marketSearch.addEventListener('input',showMarketMyCards);
  marketSubmit.addEventListener('click',async()=>{
    if (!activeMarketOffer || marketTradeBusy || !marketSelection.size) return;
    const selected=[...marketSelection].map(([id,count])=>({id,count}));
    marketTradeBusy=true;
    marketSubmit.disabled=true;
    marketCancel.disabled=true;
    marketClose.disabled=true;
    marketFeedback.textContent='The collector is considering your offer…';
    marketFeedback.classList.remove('is-error');
    try {
      const outcome=await api.proposeMarketTrade(activeMarketOffer.key,selected);
      if (!outcome.ok) {
        marketFeedback.textContent=outcome.error || 'Could not make this trade.';
        marketFeedback.classList.add('is-error');
      } else if (!outcome.accepted) {
        marketFeedback.textContent='Trade declined. ' +
          (outcome.reason || 'Try offering a more appealing set of cards.');
        marketFeedback.classList.add('is-error');
      } else {
        const name=marketTitle(outcome.received);
        marketNotice='Trade accepted! You received ' + name +
          ' for ' + outcome.spent.reduce((n,c)=>n+c.count,0) +
          ' card(s). The exchange is saved to My Collection.';
        // Re-enable controls before closing, but never execute a second offer.
        marketTradeBusy=false;
        marketCancel.disabled=false;marketClose.disabled=false;
        closeMarketDialog();
        showMarket();
        return;
      }
    } catch(error) {
      marketFeedback.textContent='Trade error: ' + (error?.message || 'Please try again.');
      marketFeedback.classList.add('is-error');
    } finally {
      marketTradeBusy=false;
      marketCancel.disabled=false;marketClose.disabled=false;
      refreshMarketTotals();
    }
  });
  function openCardsSubtab(index, focus = false) {
    displayBinder?.close();
    closeMarketDialog();
    closeCardLightbox(true);
    activeCardsSubtab = index;
    try {
      // Store a stable tab ID rather than an index: adding another card set
      // section must not change which tab an F5 refresh restores.
      sessionStorage.setItem(CARDS_SUBTAB_KEY, tabs[index][0].id);
    } catch (_) {
      // Card navigation still works without session storage.
    }
    // The checklist is a drill-down of All Collections. Retain its stable
    // internal route for existing shortcuts and saved navigation.
    const visibleIndex = index === CHECKLIST_TAB_INDEX ? ALL_COLLECTIONS_TAB_INDEX : index;
    tabs.forEach(([tab, view], i) => {
      const selected = i === visibleIndex;
      tab.classList.toggle('is-active', selected);
      tab.setAttribute('aria-selected', String(selected));
      tab.tabIndex = selected && !tab.hidden ? 0 : -1;
      view.hidden = i !== index;
    });
    tabs[ALL_COLLECTIONS_TAB_INDEX][0].setAttribute('aria-controls',
      index === CHECKLIST_TAB_INDEX ? 'cardsChecklistView' : 'cardsAllCollectionsView');
    if (index !== BACKGROUND_TEST_TAB_INDEX)
      window.DBLBackgroundTest?.close();
    if (index === 1) { showGallery(); scheduleNameFit(); }
    if (index === DISPLAY_BINDER_TAB_INDEX) displayBinder?.show();
    if (index === MARKET_TAB_INDEX) showMarket();
    if (index === BACKGROUND_TEST_TAB_INDEX)
      window.DBLBackgroundTest?.open();
    if (index === ALL_COLLECTIONS_TAB_INDEX) showAllCollections();
    if (index === CHECKLIST_TAB_INDEX) { checklistLimit = 80; showChecklist(); }
    if (index === 0) scheduleNameFit();
    if (focus) tabs[visibleIndex][0].focus();
  }

  function repaint() {
    showStatus();
    showCounters();
    if (activeCardsSubtab === 1) showGallery();
    if (activeCardsSubtab === DISPLAY_BINDER_TAB_INDEX && !panel.hidden) displayBinder?.show();
    if (activeCardsSubtab === MARKET_TAB_INDEX) showMarket();
    if (activeCardsSubtab === ALL_COLLECTIONS_TAB_INDEX) showAllCollections();
    if (activeCardsSubtab === CHECKLIST_TAB_INDEX) showChecklist();
    // A new file uploaded while Cards is already open should immediately
    // populate the new player pool, not require switching tabs twice.
    if (!panel.hidden) api.ensurePool();
  }
  api.subscribe(change => {
    if (change?.type === 'topps69-visibility') {
      // Only the gated controls and catalog views change at this point.
      // Leave the already-rendered binder and player photos alone.
      showStatus();
      if (activeCardsSubtab === ALL_COLLECTIONS_TAB_INDEX) showAllCollections();
      if (activeCardsSubtab === CHECKLIST_TAB_INDEX) showChecklist();
      return;
    }
    if (change?.type === 'autograph-placement') {
      for (const button of document.querySelectorAll('.dbl-cards-card')) {
        if (button.dataset.cardId === change.id && !button.classList.contains('is-editing-autograph'))
          button._dblAutograph?.preview(api.getAutographPlacement(change.id));
      }
      showCounters();
      return;
    }
    if (change?.type === 'favorite' || change?.type === 'favorite-save') {
      if (change.type === 'favorite') {
        syncFavoriteButtons(change.id);
        if (activeCardsSubtab === 1 && favoritesFilter.value === 'favorites')
          patchFavoritesGallery();
      }
      // Updating the save indicator is cheap; never rebuild the binder,
      // repopulate photos, or restart card flip animations for heart taps.
      showCounters();
      return;
    }
    repaint();
  });
  if (typeof window.ResizeObserver === 'function') {
    const nameResizeObserver = new window.ResizeObserver(scheduleNameFit);
    nameResizeObserver.observe(gallery);
    nameResizeObserver.observe(packStage);
    nameResizeObserver.observe(marketGrid);
    nameResizeObserver.observe(checklistList);
    if(displayBinder?.sheet)nameResizeObserver.observe(displayBinder.sheet);
  }
  // Always refit after viewport changes, even with ResizeObserver: rotation
  // can alter card columns/container units without changing a grid's width.
  window.addEventListener('resize', scheduleNameFit);
  window.addEventListener('orientationchange', scheduleNameFit);
  window.screen?.orientation?.addEventListener?.('change', scheduleNameFit);
  document.fonts?.ready?.then(scheduleNameFit);
  document.fonts?.addEventListener?.('loadingdone', scheduleNameFit);
  // Synchronously fit only the enlarged card before its zoom begins.
  // The rest of the binder is measured after closing, off the animation path.
  window.addEventListener('dbl:card-lightbox-open', fitLightboxNames);
  window.addEventListener('dbl:card-lightbox-close', scheduleNameFit);
  window.addEventListener('resize', () => {
    if (cardLightbox?.container) fitLightboxNames();
  });
  checklistBack?.addEventListener('click', () => openCardsSubtab(ALL_COLLECTIONS_TAB_INDEX, true));
  tabs.forEach(([tab], index) => {
    tab.addEventListener('click', () => openCardsSubtab(index));
    if (index === CHECKLIST_TAB_INDEX) return;
    tab.addEventListener('keydown', event => {
      const visible = tabs.map((entry, i) => i).filter(i => i !== CHECKLIST_TAB_INDEX && !tabs[i][0].hidden);
      const position = visible.indexOf(index);
      const next = event.key === 'ArrowRight' ?
        visible[(position + 1) % visible.length] : event.key === 'ArrowLeft' ?
        visible[(position + visible.length - 1) % visible.length] : event.key === 'Home' ?
        visible[0] : event.key === 'End' ? visible[visible.length - 1] : null;
      if (next == null) return;
      event.preventDefault();
      openCardsSubtab(next, true);
    });
  });
  for (const control of [checklistSearch, checklistRarity,
    checklistOwnership, checklistSort]) {
    control.addEventListener(control === checklistSearch ? 'input' : 'change', () => {
      checklistLimit = 80;
      showChecklist();
    });
  }
  checklistViewMode?.addEventListener('change', () => { checklistLimit = 80; showChecklist(); });
  checklistMore.addEventListener('click', () => {
    checklistLimit += 80;
    showChecklist();
  });
  function choosePackType(type) {
    if (busy || type === packType) return;
    packType = type;
    readyStage();
  }
  mixedPackType.addEventListener('click', () => choosePackType('mixed'));
  toppsPackType.addEventListener('click', () => choosePackType('topps-1968'));
  topps69PackType.addEventListener('click',()=>{if(api.status.topps69Available)choosePackType('topps-1969');});
  undergroundPackType.addEventListener('click', () => choosePackType('underground-1968'));
  openBtn.addEventListener('click', openPack);
  // A second browser tab can use packs; refresh the displayed count when
  // shared browser storage changes, or the device wakes from sleep.
  window.addEventListener('storage', event => {
    if (event.key === packLimits?.key) showStatus();
  });
  window.addEventListener('focus', showStatus);
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) showStatus();
  });
  revealBtn.addEventListener('click', revealAll);
  againBtn.addEventListener('click', readyStage);
  for (const control of [rarityFilter, teamFilter, favoritesFilter, order, search]) {
    control.addEventListener(control === search ? 'input' : 'change', () => {
      limit = 36;
      showGallery();
    });
  }
  hideHeritage?.addEventListener('change', () => {
    // Do not leave newly hidden Heritage editions selected for deletion.
    if (hideHeritage.checked) for (const card of binderItems())
      if (card.series === 0) selectedCardIds.delete(card.id);
    limit = 36;
    showGallery();
  });
  loadMore.addEventListener('click', () => { limit += 36; showGallery(); });
  selectToggle.addEventListener('click', () => {
    if (selectToggle.disabled) return;
    selectionMode = !selectionMode;
    if (!selectionMode) selectedCardIds.clear();
    selectionFeedback.textContent = '';
    showGallery();
  });
  selectVisibleBtn.addEventListener('click', () => {
    if (!selectionMode || selectVisibleBtn.disabled) return;
    const shown = filteredCards().slice(0, limit);
    const all = shown.every(card => selectedCardIds.has(card.id));
    for (const card of shown) {
      if (all) selectedCardIds.delete(card.id);
      else selectedCardIds.add(card.id);
    }
    syncSelectionChecks();
  });
  deselectAllBtn.addEventListener('click', () => {
    if (deselectAllBtn.disabled) return;
    selectedCardIds.clear();
    syncSelectionChecks();
  });
  cancelSelectionBtn.addEventListener('click', () => {
    if (deletingSelected) return;
    selectionMode = false;
    selectedCardIds.clear();
    showGallery();
  });
  deleteSelectedBtn.addEventListener('click', async () => {
    if (!selectionMode || deleteSelectedBtn.disabled) return;
    const selected = binderItems().filter(card => selectedCardIds.has(card.id));
    if (!selected.length) return;
    const copies = selected.reduce((sum, card) => sum + card.count, 0);
    const confirmed = window.confirm(
      'Delete ' + selected.length + ' selected card edition' +
      (selected.length === 1 ? '' : 's') + ' (' + copies + ' total copies)?\n\n' +
      'ALL duplicate copies of each selected edition will be removed.\n' +
      'Other cards and your pack-opening history will remain unchanged.\n\n' +
      'This cannot be undone here. An older backup may reintroduce deleted editions.'
    );
    if (!confirmed) return;
    deletingSelected = true;
    updateSelectionControls();
    selectionFeedback.textContent = 'Deleting selected card editions…';
    try {
      const result = await api.deleteSelectedCards(selected.map(card => card.id));
      if (result.saved) {
        selectedCardIds.clear();
        selectionMode = false;
        selectionFeedback.textContent = 'Deleted ' + result.deletedEditions +
          ' editions (' + result.deletedCards + ' total copies). ' +
          'Other cards and pack history were kept.';
      } else {
        selectionFeedback.textContent =
          'Deletion was not saved. Your selected cards were kept. Please try again.';
      }
    } catch (error) {
      console.warn('Could not delete selected card editions.', error);
      selectionFeedback.textContent = 'Deletion failed. Your cards were kept.';
    } finally {
      deletingSelected = false;
      repaint();
    }
  });
  // Browser-local collection backups (not the full ZenGM league file).
  // All copy/pack totals are source-aware so repeated and two-way imports
  // do not count the same previously transferred pulls twice.
  function transferMessage(message, error = false) {
    mergeFeedback.textContent = message;
    mergeFeedback.classList.toggle('is-error', error);
  }
  exportBtn.addEventListener('click', () => {
    if (!api.status.ready || transferBusy || clearing || api.status.merging) return;
    try {
      if(!window.DBLFullBackup)throw Error('Backup tools are unavailable.');
      transferMessage(window.DBLFullBackup.download());
    } catch(error) {
      transferMessage('Export failed: '+(error.message||'Unknown error'),true);
    }
  });
  mergeBtn.addEventListener('click', () => {
    if (!api.status.ready || busy || clearing || transferBusy || api.status.merging) return;
    mergeFile.click();
  });
  mergeFile.addEventListener('change', async () => {
    const file=mergeFile.files?.[0];mergeFile.value='';
    if(!file||transferBusy||busy||clearing||api.status.merging)return;
    transferBusy=true;showCounters();showStatus();
    try{
      if(!window.DBLFullBackup)throw Error('Backup tools are unavailable.');
      transferMessage('Reading backup…');
      transferMessage(await window.DBLFullBackup.importFile(file));
      if(activeCardsSubtab===1)showGallery();
      if(activeCardsSubtab===CHECKLIST_TAB_INDEX)showChecklist();
    }catch(error){
      console.warn('Backup merge failed.',error);
      transferMessage(error.message||'Import failed.',true);
    }finally{
      transferBusy=false;showCounters();showStatus();
    }
  });
  clearBtn.addEventListener('click', async () => {
    if (clearing || busy || transferBusy || deletingSelected ||
        api.status.deletingCards || api.status.merging || api.status.trading ||
        !api.status.ready || !api.status.count) return;
    const okay = window.confirm(
      'Permanently clear all collected cards (including hidden Background Test cards), duplicates, and pack counts on this device? This cannot be undone.'
    );
    if (!okay) return;
    clearing = true;
    repaint();
    try {
      const cleared = await api.clearCollection();
      if (cleared) {
        selectedCardIds.clear();
        selectionMode = false;
        selectionFeedback.textContent = '';
        readyStage();
        limit = 36;
        search.value = '';
        rarityFilter.value = 'all';
        teamFilter.value = 'all';
        favoritesFilter.value = 'all';
        if (hideHeritage) hideHeritage.checked = false;
        order.value = 'value';
        transferMessage('');
        repaint();
      } else {
        saveStatus.textContent = 'Could not clear the collection because the save failed. Your cards were kept.';
      }
    } catch (error) {
      console.warn('Could not clear card collection.', error);
      saveStatus.textContent = 'Could not clear the collection. Your cards were kept.';
    } finally {
      clearing = false;
      showStatus();
      clearBtn.disabled = !api.status.count;
    }
  });
  // A Settings change never alters ownership or the saved collection.
  // Keep current pack reveal animations and flipped states intact while
  // refreshing the computed price labels, totals and value-based sorting.
  window.addEventListener('dbl:card-values-changed', () => {
    showCounters();
    for (const tag of document.querySelectorAll('.dbl-cards-market-value, .dbl-cards-pull-value')) {
      const card = marketTags.get(tag);
      const amount = tag.querySelector('.dbl-cards-market-price, .dbl-cards-pull-price');
      if (card && amount) amount.textContent = marketMoney(api.marketValue(card));
    }
    if (activeCardsSubtab === 1 && !panel.hidden) showGallery();
    if (activeCardsSubtab === MARKET_TAB_INDEX && !panel.hidden) showMarket();
    if (activeCardsSubtab === CHECKLIST_TAB_INDEX && !panel.hidden) showChecklist();
  });
  window.addEventListener('dbl:tab-change', event => {
    if (event.detail?.panelId !== 'cardsPanel') {
      displayBinder?.close();
      closeMarketDialog();
      closeCardLightbox(true);
    }
    if (event.detail?.panelId === 'cardsPanel') {
      api.ensurePool();
      if (activeCardsSubtab === CHECKLIST_TAB_INDEX) showChecklist();
      if (activeCardsSubtab === 1) showGallery();
      if (activeCardsSubtab === DISPLAY_BINDER_TAB_INDEX) displayBinder?.show();
      if (activeCardsSubtab === MARKET_TAB_INDEX) showMarket();
      if (activeCardsSubtab === BACKGROUND_TEST_TAB_INDEX)
        window.DBLBackgroundTest?.open();
      scheduleNameFit();
    }
  });
  // Match refresh behavior of the main tab router for the nested Cards tabs.
  let startingCardsSubtab = 0;
  try {
    const navigation = window.performance?.getEntriesByType?.('navigation')?.[0];
    const isReload = navigation
      ? navigation.type === 'reload'
      : window.performance?.navigation?.type === 1;
    if (isReload) {
      const saved = sessionStorage.getItem(CARDS_SUBTAB_KEY);
      // Older versions stored numeric indices 0/1/2, with Checklist at 2.
      const legacyTabIds = ['cardsPacksTab', 'cardsCollectionTab', 'cardsChecklistTab'];
      const savedTabId = /^\d+$/.test(saved || '')
        ? legacyTabIds[Number(saved)] : saved;
      const restoredIndex = tabs.findIndex(([tab]) => tab.id === savedTabId);
      if (restoredIndex >= 0) startingCardsSubtab = restoredIndex;
    }
  } catch (_) {
    // Use Pack Room if navigation timing or storage is unavailable.
  }
  const retryPhotosBtn = document.getElementById('cardsRetryPhotos');
  retryPhotosBtn?.addEventListener('click', () => {
    const count = window.DBLCardPortraitLoader.retryMissing(cardLightbox?.container || panel);
    const feedback = document.getElementById('cardsRetryPhotosStatus');
    if (feedback) feedback.textContent = count
      ? 'Retrying ' + count + ' linked player photo' + (count === 1 ? '.' : 's.')
      : 'No linked stock portraits to retry in this view.';
  });
  readyStage();
  openCardsSubtab(startingCardsSubtab);
  repaint();
})();