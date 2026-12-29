(() => {
  // The two galleries share a connection budget. Never rewrite saved URLs
  // or cache-bust successful images; request the original URL on retries.
  const LIMIT = 4;
  const TIMEOUT_MS = 75000;
  const RETRY_DELAY_MS = 2000;
  const MANUAL_STALL_MS = 35000;
  const controllers = new Set();
  let active = 0;
  let scheduled = false;

  function schedule() {
    if (scheduled) return;
    scheduled = true;
    Promise.resolve().then(() => {
      scheduled = false;
      for (const controller of controllers) {
        if (controller.panel.hidden) continue;
        for (const job of controller.jobs) {
          if (active >= LIMIT) return;
          if (job.state === 'queued' && job.item.isConnected) start(job);
        }
      }
    });
  }

  function paint(job) {
    job.item.classList.toggle('is-logo-pending', ['queued', 'loading', 'waiting'].includes(job.state));
    job.item.classList.toggle('is-logo-failed', job.state === 'failed');
    job.item.dataset.logoLoadState = job.state;
  }

  function transition(job, state) {
    job.state = state;
    paint(job);
    job.controller.changed();
  }

  function stop(job, keepImage = false) {
    clearTimeout(job.timer);
    job.timer = null;
    if (job.state === 'loading') {
      active -= 1;
      job.image.onload = job.image.onerror = null;
      if (!keepImage) job.image.removeAttribute('src');
    }
    // Even an already queued event from an abandoned attempt must do nothing.
    job.token += 1;
  }

  function start(job) {
    // Fresh img per attempt isolates delayed events from previous requests.
    const image = job.image.cloneNode(false);
    image.removeAttribute('src');
    job.image.replaceWith(image);
    job.image = image;
    const token = ++job.token;
    job.attempts += 1;
    job.started = Date.now();
    active += 1;
    transition(job, 'loading');
    const finish = success => {
      if (job.token !== token || job.state !== 'loading') return;
      stop(job, success);
      if (success) transition(job, 'loaded');
      else if (job.attempts < 2) {
        transition(job, 'waiting');
        job.timer = setTimeout(() => {
          job.timer = null;
          if (job.state !== 'waiting') return;
          transition(job, 'queued');
          schedule();
        }, RETRY_DELAY_MS);
      } else transition(job, 'failed');
      schedule();
    };
    image.onload = () => finish(true);
    image.onerror = () => finish(false);
    job.timer = setTimeout(() => finish(false), TIMEOUT_MS);
    image.src = job.url;
  }

  function create(panel, retryButton, onChange = () => {}) {
    const controller = {
      panel,
      jobs: new Set(),
      stats() {
        const result = { total: 0, loaded: 0, pending: 0, failed: 0 };
        for (const job of this.jobs) {
          result.total++;
          if (job.state === 'loaded') result.loaded++;
          else if (job.state === 'failed') result.failed++;
          else result.pending++;
        }
        return result;
      },
      changed() {
        const stats = this.stats();
        if (retryButton) retryButton.disabled = !stats.pending && !stats.failed;
        onChange(stats);
      },
      add(item, image, url) {
        const job = { controller: this, item, image, url, state: 'queued', attempts: 0, token: 0, timer: null };
        this.jobs.add(job);
        paint(job);
      },
      remove(item) {
        for (const job of this.jobs) {
          if (job.item !== item) continue;
          stop(job, job.state === 'loaded');
          this.jobs.delete(job);
          break;
        }
        this.changed();
        schedule();
      },
      clear() {
        for (const job of this.jobs) stop(job, job.state === 'loaded');
        this.jobs.clear();
        this.changed();
        schedule();
      },
      start() {
        this.changed();
        schedule();
      },
      pause() {
        for (const job of this.jobs) {
          if (job.state !== 'loading' && job.state !== 'waiting') continue;
          if (job.state === 'loading') job.attempts = Math.max(0, job.attempts - 1);
          stop(job);
          transition(job, 'queued');
        }
        schedule();
      },
      retryMissing() {
        for (const job of this.jobs) {
          // Do not interrupt ordinary slow downloads or successful images.
          if (job.state === 'failed' || job.state === 'waiting' ||
              (job.state === 'loading' && Date.now() - job.started >= MANUAL_STALL_MS)) {
            stop(job);
            job.attempts = 0;
            transition(job, 'queued');
          }
        }
        schedule();
      },
    };
    controllers.add(controller);
    retryButton?.addEventListener('click', () => controller.retryMissing());
    // Main navigation can hide a gallery without calling its own tab handler.
    new MutationObserver(() => {
      if (panel.hidden) controller.pause();
      else controller.start();
    }).observe(panel, { attributes: true, attributeFilter: ['hidden'] });
    controller.changed();
    return controller;
  }

  window.DBLLogoLoader = { create };
})();
