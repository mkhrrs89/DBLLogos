(() => {
  // Player-card images have a separate viewport-aware queue: large binders
  // and collections must not start downloading every offscreen portrait.
  const LIMIT = 4, TIMEOUT = 75000, BACKOFF = 2000;
  const jobs = new Map(), details = new WeakMap();
  const busyUrls = new Set(), workingUrls = new Map();
  // Only these public, direct image links are safe to cache-bust. Never
  // modify signed links, query-bearing URLs or the stored game-file URL.
  function freshUrl(source) {
    try {
      const url = new URL(source);
      if (!['https:', 'http:'].includes(url.protocol) ||
          !['i.imgur.com', 'iili.io'].includes(url.hostname) || url.search) return source;
      url.searchParams.set('_dbl_retry', Date.now().toString());
      return url.href;
    } catch (_) { return source; }
  }
  function requestUrl(job) {
    const source = job.sources[job.index];
    if (job.index >= job.customCount) return source;
    if (!job.attempts && workingUrls.has(source)) return workingUrls.get(source);
    return job.attempts > 0 || job.manual ? freshUrl(source) : source;
  }
  let active = 0, scheduled = false;
  const observer = typeof window.IntersectionObserver === 'function'
    ? new window.IntersectionObserver(entries => {
        for (const entry of entries) {
          const job = jobs.get(entry.target);
          if (!job) continue;
          job.visible = entry.isIntersecting;
          if (!job.visible && job.state === 'loading') {
            stop(job, false);
            job.attempts--;
            job.state = 'queued';
          }
        }
        schedule();
      }, {rootMargin: '250px'})
    : null;

  function schedule() {
    if (scheduled) return;
    scheduled = true;
    Promise.resolve().then(() => {
      scheduled = false;
      for (const job of jobs.values()) {
        if (active >= LIMIT) break;
        if (job.state === 'queued' && job.visible && job.area.isConnected &&
            !job.area.closest('[hidden]') && !busyUrls.has(job.sources[job.index])) start(job);
      }
    });
  }

  function stop(job, keep) {
    clearTimeout(job.timer);
    job.timer = null;
    if (job.state === 'loading') {
      active--;
      busyUrls.delete(job.sources[job.index]);
      job.image.onload = job.image.onerror = null;
      if (!keep) job.image.removeAttribute('src');
    }
    job.token++;
  }

  function dispose(job, keep) {
    stop(job, keep);
    observer?.unobserve(job.area);
    jobs.delete(job.area);
  }

  function start(job) {
    // A clean img element prevents late events from cancelled attempts being
    // mistaken for a failure of the next candidate.
    const image = job.image.cloneNode(false);
    image.removeAttribute('src');
    image.loading = 'eager';
    job.image.replaceWith(image);
    job.image = image;
    job.state = 'loading';
    const source = job.sources[job.index];
    const url = requestUrl(job);
    // First try the original no-referrer request. A retry matches normal
    // browser navigation's origin-only referrer policy on cross-origin hosts.
    image.referrerPolicy = job.index < job.customCount && (job.attempts > 0 || job.manual)
      ? 'strict-origin-when-cross-origin' : 'no-referrer';
    job.attempts++;
    active++;
    busyUrls.add(source);
    const token = ++job.token;
    function finish(success, reason = '') {
      if (job.token !== token || job.state !== 'loading') return;
      if (success) {
        dispose(job, true);
        if (job.index < job.customCount) {
          // Reuse a successful retry URL for other copies of this same photo.
          if (workingUrls.size >= 512 && !workingUrls.has(source)) workingUrls.delete(workingUrls.keys().next().value);
          workingUrls.set(source, url);
          job.displayed?.remove();
          delete job.area.dataset.portraitFailure;
        }
        image.style.removeProperty('visibility');
        job.area.dataset.portraitState = job.index < job.customCount ? 'player' : 'stock';
      } else {
        if (job.index < job.customCount) {
          if (workingUrls.get(source) === url) workingUrls.delete(source);
          job.area.dataset.portraitFailure = reason;
        }
        stop(job, false);
        if (job.attempts < 2 && job.index < job.customCount) {
          job.state = 'waiting';
          job.timer = setTimeout(() => {
            if (job.state !== 'waiting') return;
            job.timer = null;
            job.state = 'queued';
            schedule();
          }, BACKOFF);
        } else if (++job.index < job.sources.length) {
          job.attempts = 0;
          job.state = 'queued';
        } else {
          job.state = 'failed';
          dispose(job, false);
          image.remove();
          job.area.dataset.portraitState = job.displayed ? 'stock' : 'unavailable';
        }
      }
      schedule();
    }
    image.onload = () => finish(true);
    image.onerror = () => finish(false, 'image-error');
    job.timer = setTimeout(() => finish(false, 'timeout'), TIMEOUT);
    image.src = url;
  }

  function add(area, image, originals, fallback, displayed = null, manual = false) {
    const resolve = typeof originals === 'function' ? originals : () => originals;
    const custom = [...new Set(resolve().filter(Boolean))];
    const sources = [...custom];
    if (!displayed && fallback && !sources.includes(fallback)) sources.push(fallback);
    if (!sources.length) { image.remove(); return; }
    // Initials stay visible until a candidate actually loads, rather than
    // incorrectly displaying a stock portrait while the real URL is pending.
    image.style.setProperty('visibility', 'hidden');
    details.set(area, { resolve, fallback, template: image.cloneNode(false) });
    area.dataset.portraitState = displayed ? 'stock-retrying' : 'loading';
    if (!custom.length) area.dataset.portraitFailure = 'no-player-url';
    const job = { area, image, sources, customCount: custom.length, index: 0, displayed, manual,
      attempts: 0, token: 0, timer: null, state: 'queued', visible: !observer };
    jobs.set(area, job);
    observer?.observe(area);
    schedule();
  }

  function retryMissing(root = document) {
    let count = 0;
    for (const area of root.querySelectorAll('[data-portrait-state="stock"],[data-portrait-state="unavailable"]')) {
      if (area.dataset.portraitState !== 'stock' && area.dataset.portraitState !== 'unavailable') continue;
      const meta = details.get(area);
      if (!meta || jobs.has(area) || area.closest('[hidden]') || !area.getClientRects().length) continue;
      if (!meta.resolve().some(Boolean)) continue;
      const displayed = area.dataset.portraitState === 'stock'
        ? area.querySelector('.dbl-cards-player-photo') : null;
      const image = meta.template.cloneNode(false);
      image.removeAttribute('src');
      area.appendChild(image);
      add(area, image, meta.resolve, meta.fallback, displayed, true);
      count++;
    }
    return count;
  }

  // Cards can be replaced during sorting, pack changes or a league import.
  // Drop disconnected work without touching loaded images or saved data.
  // The lightbox moves existing nodes synchronously, so isConnected remains
  // true when this observer runs and their requests are not discarded.
  new MutationObserver(records => {
    if (!jobs.size) return;
    const removals = records.flatMap(record => [...(record.removedNodes || [])].filter(node => node.nodeType === 1));
    const visibilityChanged = records.some(record => record.attributeName === 'hidden');
    if (observer && !removals.length && !visibilityChanged) return;
    for (const job of jobs.values()) {
      if (!job.area.isConnected && removals.some(node => node === job.area || node.contains?.(job.area))) {
        dispose(job, false);
      } else if (job.state === 'loading' && job.area.closest('[hidden]')) {
        stop(job, false);
        job.attempts--;
        job.state = 'queued';
      }
    }
    schedule();
  }).observe(document.body, {childList: true, subtree: true, attributes: true, attributeFilter: ['hidden']});

  window.DBLCardPortraitLoader = { add, retryMissing };
})();
