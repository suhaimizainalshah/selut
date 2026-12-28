/* Selut's popup. When you click the Selut icon, it checks the page you are on, and shows the result.
   Everything happens in your browser: the analyser runs inside the page, and results are kept in chrome.storage.local. */

var $ = function (s, r) { return (r || document).querySelector(s); };
var current = null;   // { analysis, result, clicks, tab, region: { code, chosen } }
var ICON = { clear: '✓', cloudy: '~', muddy: '!', sludge: '✕', unknown: '?' };

function el(tag, attrs, kids) {
  var n = document.createElement(tag);
  Object.keys(attrs || {}).forEach(function (k) { if (k === 'text') n.textContent = attrs[k]; else n.setAttribute(k, attrs[k]); });
  (kids || []).forEach(function (c) { if (c) n.appendChild(c); });
  return n;
}

function message(title, text) {
  $('#main').replaceChildren(el('div', { class: 'empty' }, [el('h2', { text: title }), el('p', { text: text })]));
}

/* The tab to check: normally the active tab. (?tab=<id> lets the automated tests open the popup for a chosen tab.) */
function getTab() {
  var id = new URLSearchParams(location.search).get('tab');
  if (id) return chrome.tabs.get(parseInt(id, 10));
  return chrome.tabs.query({ active: true, lastFocusedWindow: true }).then(function (t) { return t[0]; });
}

function run() {
  getTab().then(function (tab) {
    if (!tab || !/^https?:/.test(tab.url || '')) {
      message('Selut checks websites', 'Open a website, then click the Selut icon to check how easy it is to refuse tracking.');
      return;
    }
    var target = { tabId: tab.id };
    chrome.scripting.executeScript({ target: target, files: ['trackers.js', 'analyser.js', 'recorder.js'] })
      .then(function () { return chrome.scripting.executeScript({ target: target, func: function () { return selutAnalyse(); } }); })
      .then(function (res) {
        var analysis = res[0].result;
        /* Is the industry's standard consent framework present? It lives in the page's own scripts, so it is checked there. */
        return chrome.scripting.executeScript({ target: target, world: 'MAIN', func: function () { return typeof window.__tcfapi === 'function'; } })
          .then(function (t) { analysis.tcf = !!(t[0] && t[0].result); return analysis; }, function () { return analysis; });
      })
      .then(function (analysis) {
        return chrome.storage.local.get(['results', 'region', 'visits']).then(function (r) {
          var clicks = (r.results || {})[analysis.host] || null;
          /* the region: the person's own choice if made, otherwise a guess from the time zone (worked out on this device) */
          var region = r.region && SELUT_REGIONS[r.region] ? { code: r.region, chosen: true } : { code: selutGuessRegion(), chosen: false };
          current = { analysis: analysis, clicks: clicks, tab: tab, region: region, visits: (r.visits || {})[analysis.host] || {},
                      result: selutScore(analysis, clicks && { refuse: selutFresh(clicks.refuse) && clicks.refuse, accept: selutFresh(clicks.accept) && clicks.accept }) };
          render();
        });
      })
      .catch(function () {
        message('This page can’t be checked', 'Some pages, such as the browser’s own pages and extension stores, don’t allow extensions to read them.');
      });
  });
}

function render() {
  var a = current.analysis, r = current.result, t = $('#result').content.cloneNode(true);
  $('.host', t).textContent = a.host;
  $('.hero', t).classList.add('lv-' + r.level);
  $('.level', t).textContent = r.levelName;
  if (r.score === null) $('.score', t).hidden = true; else $('.num', t).textContent = r.score;
  // name the consent provider only when Selut recognised it: "Banner by unrecognised provider" would read oddly
  var known = a.banner.found && a.banner.provider && a.banner.provider !== 'unrecognised provider';
  $('.summary', t).textContent = r.summary + (known ? ' Banner by ' + a.banner.provider + (a.tcf ? ' (IAB consent framework).' : '.') : '');
  /* The visit this check was made in, shown every time: it changes what the result means. A return visit is not a fresh
     check, because the banner may not be shown and tracking may reflect an earlier choice. */
  var visit = $('.visit-note', t);
  if (a.answeredBefore) {
    visit.classList.add('visit-return');
    visit.textContent = 'Return visit: you may have answered this site’s banner before. The banner may not be shown, and tracking may reflect that earlier choice. For a fresh check, open the site in a private window (first allow Selut in private windows, in the browser’s extension settings).';
  } else {
    visit.textContent = 'First visit: no earlier answer to this site’s banner was found on this device, so this is the site as a new visitor meets it.';
  }
  var list = $('.checks', t);
  r.checks.forEach(function (c) {
    list.appendChild(el('li', { class: 'check st-' + c.status }, [
      el('div', { class: 'head' }, [
        el('span', { class: 'badge', 'aria-hidden': 'true', text: ICON[c.status] }),
        el('div', {}, [el('h3', { text: c.title }), el('p', { text: c.detail }),
          el('details', { class: 'why' }, [el('summary', { text: 'Why it matters' }), el('p', { text: c.why })])])
      ])
    ]));
  });
  renderBars($('.bars', t), $('.reset', t));
  $('#main').replaceChildren(t);
  var sel = $('#region');
  SELUT_REGION_ORDER.forEach(function (code) { sel.appendChild(el('option', { value: code, text: SELUT_REGIONS[code].name })); });
  sel.value = current.region.code;
  sel.addEventListener('change', function () {
    current.region = { code: sel.value, chosen: true };
    chrome.storage.local.set({ region: sel.value });      // remembered on this device only
    renderRules();
  });
  renderRules();
  renderVisits();
  document.querySelectorAll('[data-stage]').forEach(function (b) { b.addEventListener('click', function () { saveVisit(b.dataset.stage); }); });
  $('.visits-clear').addEventListener('click', function () { setVisits(null); });
  document.querySelectorAll('[data-mode]').forEach(function (b) { b.addEventListener('click', function () { startCount(b.dataset.mode); }); });
  var reset = $('.reset');
  if (reset) reset.addEventListener('click', clearCounts);
  $('#copy').disabled = false; $('#save').disabled = false; $('#save-pdf').disabled = false;
}

function renderRules() {
  var rr = selutRules(current.analysis, current.region.code), r = rr.region;
  current.rules = rr;
  $('.rules-why').textContent = current.region.chosen ? 'Your choice. Change it to see another region’s rules.' :
    'Suggested from your computer’s time zone. What matters is where a site’s visitors are, so change it if you need to.';
  $('.rules-summary').textContent = r.summary;
  $('.rules-items').replaceChildren.apply($('.rules-items'), rr.items.map(function (i) {
    return el('li', { class: 'st-' + i.status }, [el('span', { class: 'badge', 'aria-hidden': 'true', text: ICON[i.status] }), el('span', { text: i.text })]);
  }));
  var foot = $('.rules-foot');
  foot.replaceChildren(document.createTextNode('General guidance, not legal advice. Checked ' + r.checked + (r.sources.length ? '. Source: ' : '.')));
  r.sources.forEach(function (s, i) {
    if (i) foot.appendChild(document.createTextNode('; '));
    foot.appendChild(el('a', { href: s[1], target: '_blank', rel: 'noopener', text: s[0] }));
  });
}

function renderBars(box, reset) {
  var c = current.clicks;
  if (!c || (!c.refuse && !c.accept)) return;
  var max = Math.max((c.refuse || {}).clicks || 0, (c.accept || {}).clicks || 0, 1);
  [['refuse', 'Refuse'], ['accept', 'Accept']].forEach(function (m) {
    var v = c[m[0]];
    var fill = el('span', { class: 'fill ' + m[0] });
    fill.style.width = v ? Math.max(6, 100 * v.clicks / max) + '%' : '0';
    box.appendChild(el('div', { class: 'bar' }, [el('span', { text: m[1] }), el('span', { class: 'track' }, [fill]),
      el('span', { text: v ? v.clicks + (v.clicks === 1 ? ' click' : ' clicks') + ', ' + v.seconds + ' s' : 'not counted' })]));
    if (v && !selutFresh(v)) box.appendChild(el('p', { class: 'hint', text: 'Counted on ' + String(v.at).slice(0, 10) + ', more than ' + SELUT_CLICK_DAYS + ' days ago, so it is not used in the score. Count again to update it.' }));
  });
  reset.hidden = false;
}

/* Before and after: three visits to the same site, saved by the person on this device, then compared. */
function renderVisits(note) {
  var v = current.visits, any = SELUT_STAGES.some(function (s) { return v[s[0]]; }), result = selutCompare(v);
  document.querySelectorAll('[data-stage]').forEach(function (b) { b.classList.toggle('saved', !!v[b.dataset.stage]); });
  $('.visits-note').textContent = note || ''; $('.visits-clear').hidden = !any;
  var box = $('.visits-result'); box.replaceChildren(); if (!any) return;
  box.appendChild(el('p', { class: 'visits-verdict st-' + result.status }, [el('span', { class: 'badge', 'aria-hidden': 'true', text: ICON[result.status] }), el('span', { text: result.text })]));
  function row(name, pick) { return el('tr', {}, [el('th', { scope: 'row', text: name })].concat(SELUT_STAGES.map(function (s) { return el('td', { text: v[s[0]] ? pick(v[s[0]]) : 'not saved' }); }))); }
  function list(key) { return function (x) { return x[key].length ? x[key].length + ': ' + x[key].slice(0, 6).join(', ') + (x[key].length > 6 ? ' and more' : '') : 'none seen'; }; }
  box.appendChild(el('div', { class: 'visits-table', tabindex: '0', role: 'region', 'aria-label': 'The visits compared' }, [el('table', {}, [
    el('thead', {}, [el('tr', {}, [el('td', {})].concat(SELUT_STAGES.map(function (s) { return el('th', { scope: 'col', text: s[1] }); })))]),
    el('tbody', {}, [row('Trackers', list('trackers')), row('Cookies', list('cookies')), row('Site storage', list('storage')), row('Saved', function (x) { return x.at.slice(0, 16).replace('T', ' ') + ' UTC'; })])])]));
}
function setVisits(visits, note) {
  return chrome.storage.local.get('visits').then(function (r) {
    var all = r.visits || {}; if (visits) all[current.analysis.host] = visits; else delete all[current.analysis.host];
    return chrome.storage.local.set({ visits: all });
  }).then(function () { current.visits = visits || {}; renderVisits(note); });
}
function saveVisit(stage) {
  var problem = selutVisitProblem(stage, current.analysis, current.visits); if (problem) return renderVisits(problem);
  var next = Object.assign({}, current.visits); next[stage] = selutVisit(current.analysis);
  setVisits(next, stage === 'before' ? 'Saved. Now refuse on the page, reload it, open Selut again and save “After refusing”.' : 'Saved. For the next visit, close every private window and open a new one, so it starts clean.');
}

function startCount(mode) {
  chrome.scripting.executeScript({ target: { tabId: current.tab.id }, func: function (m) { return selutRecord(m); }, args: [mode] }).then(function () {
    message('Counting has started', 'Now ' + (mode === 'refuse' ? 'refuse' : 'accept') + ' on the page, as you normally would. A small chip in the corner counts your clicks, and stops when the banner closes. Then open Selut again to see the result.');
    setTimeout(function () { window.close(); }, 2500);
  });
}

function clearCounts() {
  chrome.storage.local.get('results').then(function (r) {
    var all = r.results || {};
    delete all[current.analysis.host];
    return chrome.storage.local.set({ results: all });
  }).then(run);
}

function summaryText() {
  var a = current.analysis, r = current.result;
  var lines = ['Selut check: ' + a.host, 'Result: ' + r.levelName + (r.score === null ? ' (no score)' : ' (' + r.score + '/100)'),
    'Visit: ' + (r.visit === 'return' ? 'return visit — you may have answered this site’s banner before' : 'first visit — no earlier answer found'),
    'Checked: ' + a.checkedAt.slice(0, 16).replace('T', ' ') + ' (UTC)', ''];
  r.checks.forEach(function (c) { lines.push('- ' + c.title + ': ' + c.detail); });
  if (current.rules) {
    lines.push('', 'Rules for visitors in ' + current.rules.region.name + ' (general guidance, not legal advice):');
    current.rules.items.forEach(function (i) { lines.push('- ' + i.text); });
  }
  if (Object.keys(current.visits).length) {
    lines.push('', 'Before and after: ' + selutCompare(current.visits).text);
    SELUT_STAGES.forEach(function (s) { var v = current.visits[s[0]]; if (v) lines.push('- ' + s[1] + ' (' + v.at.slice(0, 16).replace('T', ' ') + ' UTC): trackers ' + (v.trackers.join(', ') || 'none seen') + '; ' + v.cookies.length + ' cookies; ' + v.storage.length + ' storage entries'); });
  }
  lines.push('', 'Checked with Selut, on the device; results are a snapshot, and banners can differ by country and over time.');
  return lines.join('\n');
}

/* The report, in the shape both downloads share: JSON for machines, PDF for people. */
function reportObject() {
  return { tool: 'Selut', version: chrome.runtime.getManifest().version, result: current.result, analysis: current.analysis, clicks: current.clicks,
           visits: current.visits, comparison: selutCompare(current.visits),
           region: current.region, visit: current.result.visit,
           rules: current.rules ? { region: current.rules.region.name, checked: current.rules.region.checked, summary: current.rules.region.summary, items: current.rules.items } : null };
}

$('#copy').addEventListener('click', function () {
  navigator.clipboard.writeText(summaryText()).then(function () { $('#copy').textContent = 'Copied'; setTimeout(function () { $('#copy').textContent = 'Copy summary'; }, 1500); });
});
$('#save').addEventListener('click', function () {
  var a = el('a', { href: URL.createObjectURL(new Blob([JSON.stringify(reportObject(), null, 2)], { type: 'application/json' })),
                    download: 'selut-' + current.analysis.host + '-' + current.analysis.checkedAt.slice(0, 10) + '.json' });
  document.body.appendChild(a); a.click(); a.remove();
});
$('#save-pdf').addEventListener('click', function () {
  var pdf = selutReportPdf(reportObject());
  var a = el('a', { href: URL.createObjectURL(new Blob([pdf], { type: 'application/pdf' })),
                    download: 'selut-' + current.analysis.host + '-' + current.analysis.checkedAt.slice(0, 10) + '.pdf' });
  document.body.appendChild(a); a.click(); a.remove();
});

run();
