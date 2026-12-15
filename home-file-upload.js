(() => {
  const input = document.getElementById('leagueFile');
  const button = document.getElementById('headerNewLeagueFileBtn');
  const clear = document.getElementById('homeClearLeagueFileBtn');
  const status = document.getElementById('homeLeagueFileStatus');
  const hub = window.DBLLeagueFileHub;
  if (!input || !button) return;

  // The one canonical file input is recognized by the shared hub and by
  // app.js's fallback loader. Open it synchronously from a user gesture
  // (important for iOS) and allow the same file to be selected again.
  button.addEventListener('click', () => {
    input.value = '';
    input.click();
  });
  if (!clear || !status || !hub?.subscribe) return;

  clear.addEventListener('click', () => {
    // Use the original Clear button: its existing app.js handler clears all
    // generated views, while the file hub also deletes the persisted file.
    const original = document.getElementById('clearLeagueFileBtn');
    if (original) original.click();
    input.value = '';
  });

  hub.subscribe(({ file, source }) => {
    if (!file) {
      status.textContent = 'No league file loaded.';
      input.value = '';
      return;
    }
    const name = typeof file.name === 'string' && file.name
      ? file.name : 'league file';
    status.textContent = (source === 'restore' || source === 'current'
      ? 'Saved league file: ' : 'Selected league file: ') + name;
  });

  // The hub's restore is asynchronous; subscription receives the restored
  // file when it is available. This also handles an existing file at startup.
  const existing = hub.getCurrentFile?.();
  if (existing) {
    status.textContent = 'Saved league file: ' + (existing.name || 'league file');
  }
})();