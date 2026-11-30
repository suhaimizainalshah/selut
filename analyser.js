/* Selut's analyser. Runs inside the page you are viewing, only when you ask, and returns a summary to the Selut popup.
   It reads the page as it appears in your browser. It sends nothing anywhere: there are no network requests in this file.

   What it checks:
   1. The consent banner: is there one, and which consent provider made it?
   2. Its first screen: is there a button to refuse, and is it as prominent as the button to accept?
   3. What loaded before you chose: well-known tracking services, and tracking cookies (names only, never values).
   4. Whether you may already have answered this site before (then the results reflect your earlier choice). */

/* Consent providers, recognised by the page elements they create. [selector, provider name] */
var SELUT_CMPS = [
  ['#onetrust-banner-sdk', 'OneTrust'], ['#onetrust-consent-sdk', 'OneTrust'],
  ['#CybotCookiebotDialog', 'Cookiebot'], ['#didomi-host', 'Didomi'], ['#didomi-notice', 'Didomi'],
  ['.qc-cmp2-container', 'Quantcast'], ['#usercentrics-root', 'Usercentrics'], ['#uc-banner', 'Usercentrics'],
  ['#truste-consent-track', 'TrustArc'], ['.truste_box_overlay', 'TrustArc'], ['.osano-cm-window', 'Osano'],
  ['.cky-consent-container', 'CookieYes'], ['#cookie-law-info-bar', 'CookieYes'], ['#cmplz-cookiebanner-container', 'Complianz'],
  ['.cmplz-cookiebanner', 'Complianz'], ['#iubenda-cs-banner', 'iubenda'], ['.termly-styles-root', 'Termly'],
  ['#ccm-widget', 'Cookie Consent Manager'], ['.cc-window', 'Cookie Consent (Osano open source)'], ['#axeptio_overlay', 'Axeptio'],
  ['#sp_message_container', 'Sourcepoint'], ['[id^="sp_message_container"]', 'Sourcepoint'], ['#tarteaucitronRoot', 'tarteaucitron']
];

/* Cookies a consent provider sets once you have answered its banner. If one is present, you have probably answered before. */
var SELUT_CONSENT_COOKIES = [/^OptanonAlertBoxClosed$/, /^OptanonConsent$/, /^CookieConsent$/, /^euconsent-v2$/, /^didomi_token$/,
  /^cookieyes-consent$/, /^cmplz_/, /^osano_consentmanager/, /^cookie_consent/i, /^cookies?_accepted/i, /^gdpr/i, /^consent/i];

/* What each button says, in English, Malay, Indonesian and French. Refusing is checked first, because "accept only necessary" refuses. */
var SELUT_WORDS = {
  reject: /\b(reject|decline|refuse|deny|disagree|no,? thanks|necessary only|only necessary|essential only|only essential|strictly necessary only|continue without (accepting|agreeing)|use necessary|tolak|tidak setuju|hanya (yang )?(perlu|penting|diperlukan)|refuser|tout refuser|je refuse|continuer sans accepter|non merci|uniquement (les )?(n[ée]cessaires|essentiels))\b/i,
  accept: /\b(accept|agree|allow|ok(ay)?|got it|i understand|continue|yes|enable all|terima|setuju|benarkan|izinkan|baik|faham|accepter|tout accepter|j'accepte|autoriser|d'accord|compris)\b/i,
  settings: /\b(settings|preferences|manage|customi[sz]e|options|choices|more options|details|learn more|tetapan|pilihan|urus|pengaturan|kelola|param[eè]tres|personnaliser|g[ée]rer|en savoir plus|choisir)\b/i
};
var SELUT_TOPIC = /cookie|consent|privacy|tracking|kuki|persetujuan|privasi|pelacakan|donn[ée]es|confidentialit[ée]|traceurs|consentement/i;

function selutVisible(el) {
  if (!el || !el.getBoundingClientRect) return false;
  var r = el.getBoundingClientRect(), s = getComputedStyle(el);
  return r.width > 4 && r.height > 4 && s.visibility !== 'hidden' && s.display !== 'none' && parseFloat(s.opacity || '1') > 0.05;
}

/* Elements to search, including inside an open shadow root (some providers, such as Usercentrics, use one). */
function selutRoots(el) { return el.shadowRoot ? [el, el.shadowRoot] : [el]; }

function selutFindBanner() {
  for (var i = 0; i < SELUT_CMPS.length; i++) {
    var el = document.querySelector(SELUT_CMPS[i][0]);
    if (el && (selutVisible(el) || (el.shadowRoot && el.shadowRoot.childElementCount))) return { el: el, provider: SELUT_CMPS[i][1] };
  }
  /* No known provider: look for a fixed or floating box that talks about cookies or privacy and has buttons. */
  var best = null, bestZ = -1;
  document.querySelectorAll('div, section, aside, dialog, form, [role="dialog"], [role="alertdialog"]').forEach(function (el) {
    var s = getComputedStyle(el);
    if (!(s.position === 'fixed' || s.position === 'sticky' || el.getAttribute('role') === 'dialog' || el.tagName === 'DIALOG')) return;
    if (!selutVisible(el)) return;
    var text = (el.innerText || '').slice(0, 2000);
    if (!SELUT_TOPIC.test(text) || !el.querySelector('button, a, [role="button"], input[type="button"], input[type="submit"]')) return;
    var z = parseInt(s.zIndex, 10) || 0;
    if (z >= bestZ) { best = el; bestZ = z; }
  });
  return best ? { el: best, provider: 'unrecognised provider' } : null;
}

/* A button's appearance: its area, and whether it is "filled" (a solid background colour) or looks like plain text. */
function selutLook(el) {
  var r = el.getBoundingClientRect(), s = getComputedStyle(el), bg = s.backgroundColor || '';
  var m = bg.match(/rgba?\(([^)]+)\)/), alpha = 1;
  if (m) { var parts = m[1].split(',').map(function (x) { return parseFloat(x); }); alpha = parts.length > 3 ? parts[3] : 1; }
  var transparent = !m || alpha < 0.2 || bg === 'transparent';
  return { area: Math.round(r.width * r.height), filled: !transparent, colour: transparent ? '' : bg };
}

function selutButtons(banner) {
  var found = [], seen = new Set();
  selutRoots(banner).forEach(function (root) {
    root.querySelectorAll('button, a, [role="button"], input[type="button"], input[type="submit"]').forEach(function (el) {
      if (seen.has(el) || !selutVisible(el)) return;
      seen.add(el);
      var label = ((el.innerText || el.value || el.getAttribute('aria-label') || '') + '').replace(/\s+/g, ' ').trim().slice(0, 60);
      if (!label) return;
      var kind = SELUT_WORDS.reject.test(label) ? 'reject' : SELUT_WORDS.settings.test(label) ? 'settings' : SELUT_WORDS.accept.test(label) ? 'accept' : 'other';
      found.push(Object.assign({ label: label, kind: kind }, selutLook(el)));
    });
  });
  return found;
}

function selutTrackers() {
  var urls = [];
  try { performance.getEntriesByType('resource').forEach(function (e) { urls.push(e.name); }); } catch (e) { /* not available */ }
  document.querySelectorAll('script[src], iframe[src], img[src]').forEach(function (el) { urls.push(el.src); });
  var found = {}, own = location.hostname.replace(/^www\./, '');
  urls.forEach(function (u) {
    var host = '', path = '';
    try { var x = new URL(u, location.href); host = x.hostname; path = x.pathname; } catch (e) { return; }
    if (host.endsWith(own)) return;                                   // the site's own files are not third-party tracking
    SELUT_TRACKERS.forEach(function (t) {
      var d = t[0], slash = d.indexOf('/'), dom = slash > 0 ? d.slice(0, slash) : d, p = slash > 0 ? d.slice(slash) : '';
      if ((host === dom || host.endsWith('.' + dom)) && (!p || path.indexOf(p) === 0)) found[t[1]] = { name: t[1], kind: t[2], host: host };
    });
  });
  return Object.keys(found).map(function (k) { return found[k]; });
}

function selutCookies() {
  var names = document.cookie.split(';').map(function (c) { return c.split('=')[0].trim(); }).filter(Boolean);
  var tracking = {}, consent = [];
  names.forEach(function (n) {
    SELUT_TRACKING_COOKIES.forEach(function (c) { if (c[0].test(n)) tracking[c[1]] = (tracking[c[1]] || 0) + 1; });
    if (SELUT_CONSENT_COOKIES.some(function (rx) { return rx.test(n); })) consent.push(n);
  });
  return { tracking: Object.keys(tracking).map(function (k) { return { by: k, count: tracking[k] }; }), consentRecorded: consent.length > 0 };
}

/* Links that rules in some places expect: a privacy notice (almost everywhere), and in California a "Do Not Sell or Share" choice.
   Found by their words, in English, Malay, Indonesian and French. Only whether they exist is recorded, not where they lead. */
var SELUT_PRIVACY_LINK = /privacy|privasi|kerahsiaan|confidentialit[ée]|donn[ée]es personnelles|protection des donn[ée]es|data protection|personal data/i;
var SELUT_DO_NOT_SELL = /do not sell|do not share|don.t sell|your privacy choices|opt.out of (the )?sale/i;
function selutLinks() {
  var privacy = false, doNotSell = false;
  document.querySelectorAll('a').forEach(function (a) {
    var words = ((a.innerText || '') + ' ' + (a.getAttribute('aria-label') || '') + ' ' + (a.getAttribute('href') || '')).slice(0, 300);
    if (SELUT_PRIVACY_LINK.test(words)) privacy = true;
    if (SELUT_DO_NOT_SELL.test(words)) doNotSell = true;
  });
  return { privacyNotice: privacy, doNotSell: doNotSell };
}

function selutAnalyse() {
  var b = selutFindBanner(), buttons = b ? selutButtons(b.el) : [];
  var accept = buttons.filter(function (x) { return x.kind === 'accept'; }).sort(function (a, c) { return c.area - a.area; })[0] || null;
  var reject = buttons.filter(function (x) { return x.kind === 'reject'; }).sort(function (a, c) { return c.area - a.area; })[0] || null;
  /* Equal prominence: the refuse button is at least 70% the size of the accept button, and is filled if the accept button is. */
  var equal = !!(accept && reject && reject.area >= 0.7 * accept.area && (reject.filled || !accept.filled));
  var cookies = selutCookies();
  return {
    host: location.hostname, checkedAt: new Date().toISOString(),
    banner: { found: !!b, provider: b ? b.provider : '', buttons: buttons, accept: accept, reject: reject,
              rejectOnFirstScreen: !!reject, equalProminence: equal, settingsOnly: !reject && buttons.some(function (x) { return x.kind === 'settings'; }) },
    trackers: selutTrackers(), trackingCookies: cookies.tracking, answeredBefore: cookies.consentRecorded, links: selutLinks()
  };
}
