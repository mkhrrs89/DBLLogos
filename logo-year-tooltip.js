(() => {
  // Native desktop hover titles for the two historical logo galleries.
  const desktop = window.matchMedia('(min-width: 681px) and (hover: hover) and (pointer: fine)');
  const selector = '[data-logo-year-range]';
  const normalizeUrl = value => typeof value === 'string' ? value.trim() : '';

  function logoUrlFor(entry, mode) {
    const primary = normalizeUrl(entry?.primaryLogoURL);
    const secondary = normalizeUrl(entry?.smallLogoURL);
    if (mode === 'secondary') return secondary;
    if (mode === 'primary') return primary;
    return primary || secondary;
  }

  function rangeFor(entriesByYear, url, mode = 'primary-with-fallback') {
    if (!(entriesByYear instanceof Map) || !url) return '';
    const years = [...new Set([...entriesByYear]
      .filter(([, entry]) => logoUrlFor(entry, mode) === url)
      .map(([year]) => Number(year))
      .filter(Number.isInteger))].sort((a, b) => a - b);
    const ranges = [];
    for (const year of years) {
      const last = ranges[ranges.length - 1];
      if (last && year === last[1] + 1) last[1] = year;
      else ranges.push([year, year]);
    }
    return ranges.map(([first, last]) => first === last ? String(first) : `${first}-${last}`).join(', ');
  }

  function refresh(item) {
    const title = desktop.matches ? item.dataset.logoYearRange : item.dataset.logoYearFallback;
    if (title) item.title = title;
    else item.removeAttribute('title');
  }

  function attach(item, range, fallback = '') {
    if (!range) return;
    item.dataset.logoYearRange = range;
    item.dataset.logoYearFallback = fallback;
    refresh(item);
  }

  function clear(item) {
    delete item.dataset.logoYearRange;
    delete item.dataset.logoYearFallback;
  }

  function refreshAll() {
    document.querySelectorAll(selector).forEach(refresh);
  }
  if (desktop.addEventListener) desktop.addEventListener('change', refreshAll);
  else desktop.addListener?.(refreshAll);

  window.DBLLogoYearTooltip = { rangeFor, attach, clear };
})();
