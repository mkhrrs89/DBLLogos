(() => {
  // The full timeline has thousands of cells (often many copies of one
  // URL). Keep native lazy loading; only explicitly retry missing images.
  const LIMIT = 4, TIMEOUT = 75000;
  const missing = img => !(img.complete && img.naturalWidth > 0);
  const source = img => img.getAttribute('src') || '';

  function nearViewport(img, wrap) {
    const r = img.getBoundingClientRect(), w = wrap.getBoundingClientRect();
    const margin = 150;
    return r.width > 0 && r.height > 0 &&
      r.right >= Math.max(0, w.left) - margin &&
      r.left <= Math.min(window.innerWidth, w.right) + margin &&
      r.bottom >= Math.max(0, w.top) - margin &&
      r.top <= Math.min(window.innerHeight, w.bottom) + margin;
  }

  function bind(panel, wrap, button, status) {
    if (!panel || !wrap || !button) return;
    let run = null;
    const isCurrent = img => img.isConnected && wrap.contains(img);
    const say = message => { if (status) status.textContent = message; };
    function cancel() {
      if (!run) return;
      const previous = run;
      run = null;
      for (const abort of previous.aborts) abort();
      button.disabled = false;
      say('');
    }

    function retryMissing() {
      if (run) return;
      const groups = new Map();
      for (const img of wrap.querySelectorAll('.logo-cell img')) {
        const url = source(img);
        if (!url || !missing(img)) continue;
        // Incomplete off-screen lazy images haven't necessarily failed.
        // Leave them for the browser to fetch normally when scrolled into view.
        const nearby = nearViewport(img, wrap);
        if (!img.complete && !nearby) continue;
        let group = groups.get(url);
        if (!group) groups.set(url, group = { url, images: [], nearby: false });
        group.images.push(img);
        group.nearby ||= nearby;
      }
      const queue = [...groups.values()].sort((a, b) => Number(b.nearby) - Number(a.nearby));
      if (!queue.length) { say('No missing logos to retry.'); return; }
      const state = run = { queue, next: 0, active: 0, done: 0, success: 0, aborts: new Set() };
      button.disabled = true;
      const total = queue.length;
      function progress() {
        say(`Retrying ${state.done}/${total} logo links…`);
      }
      function pump() {
        if (run !== state) return;
        if (panel.hidden) { cancel(); return; }
        while (state.active < LIMIT && state.next < total) {
          const group = queue[state.next++];
          // Skip stale cells if the user switched primary/secondary,
          // filtered the timeline, or if the native request already loaded.
          if (!group.images.some(img => isCurrent(img) && source(img) === group.url && missing(img))) {
            state.done++;
            continue;
          }
          start(group);
        }
        if (!state.active && state.next === total) {
          button.disabled = false;
          say(`Reloaded ${state.success} of ${total} logo links.`);
          run = null;
        } else progress();
      }
      function start(group) {
        state.active++;
        const probe = new Image();
        probe.referrerPolicy = 'no-referrer';
        probe.decoding = 'async';
        let finished = false;
        const timer = setTimeout(() => finish(false), TIMEOUT);
        const abort = () => finish(false);
        state.aborts.add(abort);
        function finish(ok) {
          if (finished) return;
          finished = true;
          clearTimeout(timer);
          probe.onload = probe.onerror = null;
          state.aborts.delete(abort);
          state.active--;
          if (!ok) probe.removeAttribute('src');
          if (run !== state) return;
          if (ok) {
            state.success++;
            // The fresh image request succeeded; repoint only cells still
            // missing the exact same URL. Already loaded cells stay untouched.
            for (const img of group.images) {
              if (!isCurrent(img) || source(img) !== group.url || !missing(img)) continue;
              const replacement = img.cloneNode(false);
              replacement.removeAttribute('src');
              img.replaceWith(replacement);
              replacement.src = group.url;
            }
          }
          state.done++;
          pump();
        }
        probe.onload = () => finish(true);
        probe.onerror = () => finish(false);
        probe.src = group.url;
      }
      pump();
    }
    button.addEventListener('click', retryMissing);
    new MutationObserver(() => { if (panel.hidden) cancel(); })
      .observe(panel, { attributes: true, attributeFilter: ['hidden'] });
  }

  bind(document.getElementById('logosPanel'), document.getElementById('timelineWrap'),
    document.getElementById('timelineRetryLogos'), document.getElementById('timelineRetryStatus'));
  bind(document.getElementById('timelineFullscreen'), document.getElementById('timelineFullscreenWrap'),
    document.getElementById('timelineFullscreenRetryLogos'), document.getElementById('timelineFullscreenRetryStatus'));
})();
