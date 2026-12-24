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

/* What each button says, in English, Malay, Indonesian, French, German, Spanish, Italian, Dutch, Portuguese and Polish.
   Refusing is checked first, because "accept only necessary" refuses. Whole words only: the edges are "not next to a letter",
   because the usual \b does not understand accented letters. */
function selutWords(list) { return new RegExp('(?<!\\p{L})(' + list.join('|') + ')(?!\\p{L})', 'iu'); }
var SELUT_LANGUAGES = ['en', 'ms', 'id', 'fr', 'de', 'es', 'it', 'nl', 'pt', 'pl'];
var SELUT_WORDS = {
  reject: selutWords([
    'reject', 'decline', 'refuse', 'deny', 'disagree', 'no,? thanks', '(do not|don[’\']t) (accept|agree|consent|allow)',
    'only (use |accept |allow )?(strictly )?(necessary|essential|required)', '(necessary|essential|required)( cookies)? only', 'use (strictly )?necessary',
    '(accept|allow) (strictly )?(necessary|essential|required)(?!( cookies)? *(,|&|\\+|and ))', 'continue without (accepting|agreeing|consent(ing)?)',
    'tolak', 'tidak setuju', 'hanya (yang )?(perlu|penting|diperlukan)',
    'refuser', 'je refuse', 'continuer sans accepter', 'non merci', 'uniquement (les )?(cookies )?(n[ée]cessaires|essentiels)',
    'ablehnen', 'verweigern', 'nicht (zustimmen|akzeptieren|einverstanden)', 'nur (die )?(technisch |unbedingt )?(notwendigen?|erforderlichen?|essenziellen?)', '(weiter )?ohne (zustimmung|einwilligung)( fortfahren)?',
    'rechazar', 'rechazo', 'denegar', 'no (acepto|aceptar)', 's[oó]lo (las |los )?(cookies )?(necesari[ao]s|esenciales)', 'continuar sin aceptar',
    'rifiut[ao]', 'rifiutare', 'nega', 'non accett(o|are)', 'solo (i )?(cookie )?(necessari|essenziali|tecnici)', 'continua(re)? senza accettare',
    'weiger(en)?', 'afwijzen', 'niet (akkoord|accepteren|toestaan)', 'alleen (de )?(strikt )?(noodzakelijke?|essenti[ëe]le|functionele)', '(doorgaan|verder) zonder (te )?accepteren',
    'rejeitar', 'recus(ar|o)', 'n[ãa]o (aceito|aceitar|concordo)', '(apenas|somente|s[óo]) (os |as )?(cookies )?(necess[áa]rios|essenciais)', 'continuar sem aceitar',
    'odrzu[ćc]', 'odrzucam', 'odm[óo]w', 'odmawiam', 'nie (zgadzam|wyra[żz]am|akceptuj[ęe])', 'tylko (niezb[ęe]dne|konieczne|wymagane)']),
  accept: selutWords([
    'accept', 'agree', 'allow', 'ok(ay)?', 'got it', 'i understand', 'continue', 'yes', 'enable all', '^(i )?consent$',
    'terima', 'setuju', 'benarkan', 'izinkan', 'baik', 'faham',
    'accepter', 'j[’\']accepte', 'autoriser', 'd[’\']accord', 'compris',
    'akzeptieren', 'akzeptiere', 'zustimmen', 'stimme zu', 'annehmen', 'einverstanden', 'erlauben', 'zulassen', 'verstanden',
    'aceptar', 'acepto', 'permitir', 'de acuerdo', 'entendido',
    'accett[ao]', 'accettare', 'consenti', 'ho capito', 'va bene',
    'accepte(ren|er)', 'akkoord', 'toestaan', 'begrepen',
    'aceit(ar|o)', 'concordo', 'entendi',
    'akceptuj[ęe]?', 'zaakceptuj', 'zgadzam si[ęe]', 'zezw[óo]l', 'wyra[żz]am zgod[ęe]', 'rozumiem']),
  settings: selutWords([
    'settings', 'preferences', 'manage', 'customi[sz]e', 'options', 'choices', 'selection', 'details', 'learn more',
    'tetapan', 'pilihan', 'urus', 'pengaturan', 'kelola',
    'param[eè]tres', 'param[ée]trer', 'personnaliser', 'g[ée]rer', 'en savoir plus', 'choisir', 's[ée]lection',
    'einstellungen', 'anpassen', 'verwalten', 'optionen', 'auswahl', 'mehr erfahren',
    'configurar', 'configuraci[óo]n', 'ajustes', 'preferencias', 'gestionar', 'personalizar', 'opciones', 'selecci[óo]n', 'm[áa]s informaci[óo]n',
    'impostazioni', 'preferenze', 'personalizza', 'gestisci', 'opzioni', 'selezione', 'scopri di pi[ùu]', 'maggiori informazioni',
    'instellingen', 'instellen', 'voorkeuren', 'aanpassen', 'beheren', 'opties', 'selectie', 'meer informatie',
    'configura[çc][õo]es', 'defini[çc][õo]es', 'prefer[êe]ncias', 'gerir', 'gerenciar', 'op[çc][õo]es', 'sele[çc][ãa]o', 'sa(iba|ber) mais',
    'ustawienia', 'preferencje', 'zarz[ąa]dzaj', 'dostosuj', 'opcje', 'wi[ęe]cej'])
};
var SELUT_TOPIC = /cookie|consent|privacy|tracking|kuki|persetujuan|privasi|pelacakan|donn[ée]es|confidentialit[ée]|traceurs|datenschutz|einwilligung|privacidad|consentim|riservatezza|consenso|toestemming|prywatno|ciasteczk/i;
var SELUT_CLICKABLE = 'button, a, [role="button"], input[type="button"], input[type="submit"]';

function selutVisible(el) {
  if (!el || !el.getBoundingClientRect) return false;
  var r = el.getBoundingClientRect(), s = getComputedStyle(el);
  return r.width > 4 && r.height > 4 && s.visibility !== 'hidden' && s.display !== 'none' && parseFloat(s.opacity || '1') > 0.05;
}

/* An element's shadow root, if it has one. Some providers keep their banner in a closed one, which pages cannot read but
   Chrome lets extensions read (chrome.dom needs no permission). */
function selutShadow(el) {
  try { return chrome.dom.openOrClosedShadowRoot(el); } catch (e) { return el.shadowRoot || null; }
}

/* A part of the page, plus every shadow root inside it. */
function selutRoots(start) {
  var roots = [start], own = start.nodeType === 1 ? selutShadow(start) : null;
  if (own) roots.push(own);
  for (var i = 0; i < roots.length; i++) {
    roots[i].querySelectorAll('*').forEach(function (el) { var s = selutShadow(el); if (s && roots.indexOf(s) === -1) roots.push(s); });
  }
  return roots;
}

/* Is a banner on show? Its outer element can have no size of its own when everything visible is in its shadow root. */
function selutShown(el) {
  if (selutVisible(el)) return true;
  var root = el && selutShadow(el);
  return !!root && Array.prototype.some.call(root.querySelectorAll(SELUT_CLICKABLE), selutVisible);
}

function selutFindBanner() {
  for (var i = 0; i < SELUT_CMPS.length; i++) {
    var el = document.querySelector(SELUT_CMPS[i][0]);
    if (el && selutShown(el)) return { el: el, provider: SELUT_CMPS[i][1] };
  }
  /* No known provider: look for a fixed or floating box that talks about cookies or privacy and has buttons. */
  var best = null, bestZ = -1;
  function consider(el, inside) {
    var s = getComputedStyle(el);
    if (!(s.position === 'fixed' || s.position === 'sticky' || el.getAttribute('role') === 'dialog' || el.tagName === 'DIALOG')) return;
    if (!selutShown(el)) return;
    var text = inside === el ? (el.innerText || '') : Array.prototype.map.call(inside.children, function (c) { return c.tagName === 'STYLE' ? '' : c.innerText || ''; }).join(' ');
    if (!SELUT_TOPIC.test(text.slice(0, 2000)) || !inside.querySelector(SELUT_CLICKABLE)) return;
    var z = parseInt(s.zIndex, 10) || 0;
    if (z >= bestZ) { best = el; bestZ = z; }
  }
  selutRoots(document).forEach(function (root) {
    if (root.host) consider(root.host, root);
    root.querySelectorAll('div, section, aside, dialog, form, [role="dialog"], [role="alertdialog"]').forEach(function (el) { consider(el, el); });
  });
  if (best) return { el: best, provider: 'unrecognised provider' };
  /* Last, a banner in a frame from another website. Its buttons cannot be read, but it should not be reported as missing. */
  var frame = Array.prototype.filter.call(document.querySelectorAll('iframe'), function (f) {
    var r = f.getBoundingClientRect();
    return selutVisible(f) && r.width * r.height > 20000 && /consent|cookie/i.test([f.id, f.name, f.title, f.src].join(' '));
  })[0];
  return frame ? { el: frame, provider: 'unrecognised provider' } : null;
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
    root.querySelectorAll(SELUT_CLICKABLE).forEach(function (el) {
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
    if (host === own || host.endsWith('.' + own)) return;                                   // the site's own files are not third-party tracking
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
   Found by their words, in the same languages as the buttons. Only whether they exist is recorded, not where they lead. */
var SELUT_PRIVACY_LINK = /privacy|privasi|kerahsiaan|confidentialit[ée]|donn[ée]es personnelles|protection des donn[ée]es|data protection|personal data|datenschutz|privacidad|protecci[óo]n de datos|riservatezza|trattamento dei dati|gegevensbescherming|prote[çc][ãa]o de dados|prywatno|ochrona danych/i;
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
  /* Unread: there is a banner, but Selut did not recognise its buttons (a protected frame, or a language it does not know).
     Then it cannot say whether refusing is offered, and must not guess. */
  var lang = (document.documentElement.lang || '').slice(0, 2).toLowerCase();
  var unread = !!b && !reject && (!accept || (!!lang && SELUT_LANGUAGES.indexOf(lang) === -1));
  return {
    host: location.hostname, checkedAt: new Date().toISOString(),
    banner: { found: !!b, unread: unread, provider: b ? b.provider : '', buttons: buttons, accept: accept, reject: reject,
              rejectOnFirstScreen: !!reject, equalProminence: equal, settingsOnly: !reject && buttons.some(function (x) { return x.kind === 'settings'; }) },
    trackers: selutTrackers(), trackingCookies: cookies.tracking, 
    /* A banner still asking means no answer yet, even if its provider has already set a cookie (OneTrust sets one as it opens). */
    answeredBefore: cookies.consentRecorded && !accept && !reject, links: selutLinks()
  };
}
