(() => {
  // Player-card images have a separate viewport-aware queue: large binders
  // and collections must not start downloading every offscreen portrait.
  const LIMIT = 4, TIMEOUT = 75000, BACKOFF = 2000;
  const jobs = new Map();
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
            !job.area.closest('[hidden]')) start(job);
      }
    });
  }

  function stop(job, keep) {
    clearTimeout(job.timer);
    job.timer = null;
    if (job.state === 'loading') {
      active--;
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
    job.attempts++;
    active++;
    const token = ++job.token;
    function finish(success) {
      if (job.token !== token || job.state !== 'loading') return;
      if (success) {
        dispose(job, true);
        image.style.removeProperty('visibility');
        job.area.dataset.portraitState = job.index < job.customCount ? 'player' : 'stock';
      } else {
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
          job.area.dataset.portraitState = 'unavailable';
        }
      }
      schedule();
    }
    image.onload = () => finish(true);
    image.onerror = () => finish(false);
    job.timer = setTimeout(() => finish(false), TIMEOUT);
    image.src = job.sources[job.index];
  }

  function add(area, image, originals, fallback) {
    const custom = [...new Set(originals.filter(Boolean))];
    const sources = [...custom];
    if (fallback && !sources.includes(fallback)) sources.push(fallback);
    if (!sources.length) { image.remove(); return; }
    // Initials stay visible until a candidate actually loads, rather than
    // incorrectly displaying a stock portrait while the real URL is pending.
    image.style.setProperty('visibility', 'hidden');
    area.dataset.portraitState = 'loading';
    const job = { area, image, sources, customCount: custom.length, index: 0,
      attempts: 0, token: 0, timer: null, state: 'queued', visible: !observer };
    jobs.set(area, job);
    observer?.observe(area);
    schedule();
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

  window.DBLCardPortraitLoader = { add };
})();
