/* Selut's click counter. Started from the popup: "Count the clicks to refuse" (or to accept).
   While it runs, a small chip in the corner of the page shows the count, so it is always clear that Selut is counting.
   It counts your clicks on the banner and its settings screens, and the seconds, until the consent banner disappears (or you press Done).
   The result is saved ONLY in your browser (chrome.storage.local), for this site. Nothing is sent anywhere.
   Behavioural note: this is a small "sludge audit" (Cass Sunstein's idea): measuring how much effort a choice takes. */

function selutRecord(mode) {
  if (window.__selutRecording) return 'already';
  window.__selutRecording = true;
  var clicks = 0, start = Date.now(), host = location.hostname, done = false, goneAt = 0;
  var banner = (typeof selutFindBanner === 'function') ? selutFindBanner() : null;

  /* The chip lives in its own shadow root, so the page's styles cannot change it, and its clicks are not counted. */
  var holder = document.createElement('div');
  holder.setAttribute('data-selut', 'counter');
  holder.style.cssText = 'all:initial;position:fixed;z-index:2147483647;right:16px;bottom:16px';
  var root = holder.attachShadow({ mode: 'closed' });
  root.innerHTML = '<style>' +
    '.c{font:600 13px/1.3 system-ui,-apple-system,"Segoe UI",sans-serif;background:#2b2118;color:#fbf6ef;border-radius:14px;padding:10px 12px;' +
    'box-shadow:0 8px 28px rgba(0,0,0,.28);display:flex;gap:10px;align-items:center;max-width:320px}' +
    '.n{font-size:20px;font-weight:800;color:#e9c79b;min-width:1.4em;text-align:center}' +
    'button{font:600 12px system-ui,sans-serif;border:0;border-radius:999px;padding:6px 10px;cursor:pointer}' +
    '.d{background:#7fd6c8;color:#14302c}.x{background:transparent;color:#d9cbb8;border:1px solid #6b5a49}' +
    'button:focus-visible{outline:2px solid #e9c79b;outline-offset:2px}</style>' +
    '<div class="c" role="status" aria-live="polite"><span class="n" id="n">0</span><span id="t">Selut is counting your clicks to ' +
    (mode === 'refuse' ? 'refuse' : 'accept') + '. Make your choice as usual.</span>' +
    '<button class="d" id="d">Done</button><button class="x" id="x" aria-label="Cancel counting">✕</button></div>';
  document.documentElement.appendChild(holder);
  var n = root.getElementById('n'), t = root.getElementById('t');

  /* Inside the banner, or inside another box about cookies or privacy, such as a settings screen opened from it. */
  function consentClick(path) {
    var own = banner.el.getRootNode(), hiddenIn = own.mode === 'closed' ? own.host : null;   // a closed shadow root shows only its host in the path
    return path.some(function (x) {
      if (x === banner.el || x === hiddenIn) return true;
      if (x.nodeType !== 1 || x === document.body || x === document.documentElement) return false;
      return (/^(dialog|alertdialog)$/.test(x.getAttribute('role') || '') || x.tagName === 'DIALOG' || /fixed|sticky/.test(getComputedStyle(x).position)) && SELUT_TOPIC.test((x.innerText || '').slice(0, 2000));
    });
  }

  function onClick(e) {
    if (done || e.composedPath().indexOf(holder) !== -1) return;   // clicks on the chip itself are not counted
    if (banner && !consentClick(e.composedPath())) return;         // nor are clicks elsewhere on the page
    clicks++;
    n.textContent = clicks;
  }
  document.addEventListener('click', onClick, true);

  function finish(saved) {
    if (done) return;
    done = true;
    document.removeEventListener('click', onClick, true);
    clearInterval(timer);
    var seconds = Math.round((Date.now() - start) / 1000);
    if (saved && !clicks) {
      /* Clicks inside another website's frame cannot be seen. "0 clicks" would be a false result, so it is not kept. */
      t.textContent = 'No clicks were counted, so nothing was saved. This banner may be in a protected frame that Selut cannot see into.';
    } else if (saved) {
      chrome.storage.local.get('results', function (r) {
        var all = r.results || {};
        all[host] = all[host] || {};
        all[host][mode] = { clicks: clicks, seconds: seconds, at: new Date().toISOString() };
        chrome.storage.local.set({ results: all });
      });
      t.textContent = 'Done: ' + clicks + (clicks === 1 ? ' click' : ' clicks') + ', ' + seconds + ' s. Open Selut to compare.';
    } else {
      t.textContent = 'Counting cancelled.';
    }
    root.getElementById('d').remove(); root.getElementById('x').remove();
    setTimeout(function () { holder.remove(); window.__selutRecording = false; }, 4000);
  }
  root.getElementById('d').addEventListener('click', function () { finish(true); });
  root.getElementById('x').addEventListener('click', function () { finish(false); });

  /* Stop by itself once the banner has gone: the choice has been made. If a second screen (such as settings) has taken its
     place, keep counting until that has gone too. */
  var timer = setInterval(function () {
    if (!banner || (banner.el.isConnected && selutShown(banner.el))) return;
    if (!goneAt) { goneAt = Date.now(); return; }
    var next = selutFindBanner();
    if (next && selutButtons(next.el).some(function (x) { return x.kind === 'accept' || x.kind === 'reject'; })) { banner = next; goneAt = 0; return; }
    finish(true);
  }, 500);
  return 'started';
}
