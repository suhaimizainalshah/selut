/* Selut's analyser. Runs inside the page you are viewing, only when you ask, and returns a summary to the Selut popup.
   It reads the page as it appears in your browser. It sends nothing anywhere: there are no network requests in this file.

   What it checks:
   1. The consent banner: is there one, and which consent provider made it?
   2. Its first screen: is there a button to refuse, and is it as prominent as the button to accept?
   3. What loaded before you chose: well-known tracking services the browser asked for, and tracking cookies (names only, never values).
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

/* Any CSS colour as [red, green, blue, opacity], read from one painted pixel so every notation works. */
var selutPixel = null;
function selutColour(css) {
  selutPixel = selutPixel || Object.assign(document.createElement('canvas'), { width: 1, height: 1 }).getContext('2d', { willReadFrequently: true });
  selutPixel.clearRect(0, 0, 1, 1); selutPixel.fillStyle = 'rgba(0,0,0,0)'; selutPixel.fillStyle = css; selutPixel.fillRect(0, 0, 1, 1);
  var d = selutPixel.getImageData(0, 0, 1, 1).data; return [d[0], d[1], d[2], d[3] / 255];
}
function selutParent(n) { return n.assignedSlot || n.parentElement || (n.getRootNode && n.getRootNode().host) || null; }
function selutInside(n, outer) { for (; n; n = selutParent(n)) if (n === outer) return true; return false; }

/* How easily a button's words can be read against what is behind them: 1 (invisible) to 21 (black on white). This is the
   contrast ratio in the W3C's accessibility guidelines. null when it cannot be measured, such as over a picture. */
function selutContrast(el) {
  var layers = [], back = [255, 255, 255];
  for (var n = el; n; n = selutParent(n)) {
    var s = getComputedStyle(n); if (s.backgroundImage !== 'none') return null;
    var c = selutColour(s.backgroundColor); if (c[3] > 0) layers.push(c); if (c[3] === 1) break;
  }
  function over(top, under) { return [0, 1, 2].map(function (i) { return top[i] * top[3] + under[i] * (1 - top[3]); }); }
  while (layers.length) back = over(layers.pop(), back);
  function light(rgb) { var v = rgb.map(function (x) { x /= 255; return x <= 0.04045 ? x / 12.92 : Math.pow((x + 0.055) / 1.055, 2.4); }); return 0.2126 * v[0] + 0.7152 * v[1] + 0.0722 * v[2]; }
  var words = el; while (words.children.length === 1 && words.textContent.trim() === words.children[0].textContent.trim()) words = words.children[0];
  var a = light(over(selutColour(getComputedStyle(words).color), back)), b = light(back);
  return Math.round(10 * (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05)) / 10;
}

/* Can a person see and press this button? Returns { problem: '' or the reason it can't be used, scroll: true if it must be scrolled to }. */
function selutUsable(el) {
  var seen = 1, fixed = false, scrolls = false, r = el.getClientRects()[0] || el.getBoundingClientRect(), x = r.left + r.width / 2, y = r.top + r.height / 2;
  if (el.disabled || el.getAttribute('aria-disabled') === 'true' || el.matches('fieldset[disabled] *')) return { problem: 'it is switched off' };
  if (getComputedStyle(el).pointerEvents === 'none') return { problem: 'it does not respond to clicks' };
  for (var n = el; n; n = selutParent(n)) {
    var s = getComputedStyle(n); seen *= parseFloat(s.opacity || '1');
    if (n !== el && !fixed && n !== document.documentElement && n !== document.body && /auto|scroll/.test(s.overflowY + s.overflowX)) {
      var b = n.getBoundingClientRect(), left = b.left - n.scrollLeft, top = b.top - n.scrollTop;
      if ((y > b.bottom || y < b.top || x > b.right || x < b.left) && x >= left && x <= left + n.scrollWidth && y >= top && y <= top + n.scrollHeight) scrolls = true;
    }
    if (s.position === 'fixed') fixed = true;
  }
  if (seen < 0.3) return { problem: 'it is too faint to see' };
  if (scrolls) return { problem: '', scroll: true };
  if (x < 0 || y < 0 || x > innerWidth || y > innerHeight) {
    var doc = document.documentElement, px = x + scrollX, py = y + scrollY;
    return !fixed && px >= 0 && py >= 0 && px <= doc.scrollWidth && py <= doc.scrollHeight ? { problem: '', scroll: true } : { problem: 'it is placed off the screen' };
  }
  var root = el.getRootNode(), clear = [0.5, 0.2, 0.8].some(function (f) {
    var hit = root.elementFromPoint(r.left + r.width * f, y); return !hit || selutInside(hit, el) || selutInside(el, hit);
  });
  return { problem: clear ? '' : 'something else covers it' };
}

/* A link that explains refusing is not a way to refuse. */
var SELUT_HELP = /^(how|what|why|where|when|learn|read|find out|about|more about|help|cara|bagaimana|kenapa|mengapa|comment|pourquoi|wie|warum|c[óo]mo|por qu[ée]|come|perch[ée]|hoe|waarom|como|por que|jak|dlaczego)(?!\p{L})/iu;

function selutButtons(banner) {
  var found = [], seen = new Set();
  selutRoots(banner).forEach(function (root) {
    root.querySelectorAll(SELUT_CLICKABLE).forEach(function (el) {
      if (seen.has(el) || !selutVisible(el)) return;
      seen.add(el);
      var label = ((el.innerText || el.value || el.getAttribute('aria-label') || '') + '').replace(/\s+/g, ' ').trim().slice(0, 60);
      if (!label) return;
      var kind = SELUT_WORDS.reject.test(label) ? 'reject' : SELUT_WORDS.settings.test(label) ? 'settings' : SELUT_WORDS.accept.test(label) ? 'accept' : 'other';
      if ((kind === 'reject' || kind === 'accept') && SELUT_HELP.test(label)) kind = 'other';
      var use = selutUsable(el);
      found.push(Object.assign({ label: label, kind: kind, problem: use.problem, scroll: !!use.scroll, contrast: selutContrast(el) }, selutLook(el)));
    });
  });
  return found;
}

/* Trackers the browser asked for (seen), and tracker addresses that are in the page but were not seen loading (waiting), such as a
   script held back until you agree. Browsers may stop listing files after 250, so from there the list may be incomplete. */
var SELUT_LIST_LIMIT = 250;
function selutTrackers() {
  var asked = [], written = [], known = true;
  try { performance.getEntriesByType('resource').forEach(function (e) { asked.push(e.name); }); } catch (e) { known = false; }
  document.querySelectorAll('script[src], iframe[src], img[src]').forEach(function (el) { written.push(el.src); });
  var seen = selutMatch(asked), names = seen.map(function (t) { return t.name; });
  return { seen: seen, waiting: selutMatch(written).filter(function (t) { return names.indexOf(t.name) === -1; }), incomplete: !known || asked.length >= SELUT_LIST_LIMIT, files: asked.length };
}
function selutMatch(urls) {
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

function selutNames(read) { try { return Array.from(new Set(read().filter(Boolean))).sort().slice(0, 200); } catch (e) { return []; } }

function selutAnalyse() {
  var b = selutFindBanner(), buttons = b ? selutButtons(b.el) : [];
  function biggest(kind, usable) { return buttons.filter(function (x) { return x.kind === kind && (!usable || !x.problem); }).sort(function (a, c) { return c.area - a.area; })[0] || null; }
  var accept = biggest('accept', true) || biggest('accept'), reject = biggest('reject', true), blocked = reject ? null : biggest('reject');
  /* Equal prominence: the refuse button is at least 70% the size of the accept button, is filled if the accept button is, can be
     read (contrast of 3 or more, or no worse than accept) and needs no more scrolling than accept. */
  var why = [];
  if (accept && reject) {
    if (reject.area < 0.7 * accept.area) why.push('it is ' + Math.round(100 * reject.area / accept.area) + '% of the size');
    if (accept.filled && !reject.filled) why.push('it has no solid background, and accept does');
    if (reject.contrast !== null && reject.contrast < 3 && (accept.contrast === null || reject.contrast < accept.contrast)) why.push('its words have a contrast of ' + reject.contrast + ' to 1' + (accept.contrast === null ? '' : ', against ' + accept.contrast + ' to 1 for accept'));
    if (reject.scroll && !accept.scroll) why.push('you must scroll to reach it');
  }
  var equal = !!(accept && reject && !why.length), loaded = selutTrackers();
  var cookies = selutCookies();
  /* Unread: there is a banner, but Selut did not recognise its buttons (a protected frame, or a language it does not know).
     Then it cannot say whether refusing is offered, and must not guess. */
  var lang = (document.documentElement.lang || '').slice(0, 2).toLowerCase();
  var unread = !!b && !reject && !blocked && (!accept || (!!lang && SELUT_LANGUAGES.indexOf(lang) === -1));
  return {
    host: location.hostname, checkedAt: new Date().toISOString(),
    banner: { found: !!b, unread: unread, provider: b ? b.provider : '', buttons: buttons, accept: accept, reject: reject, blockedReject: blocked, unequal: why,
              rejectOnFirstScreen: !!reject, equalProminence: equal, settingsOnly: !reject && buttons.some(function (x) { return x.kind === 'settings'; }) },
    trackers: loaded.seen, trackersWaiting: loaded.waiting, listIncomplete: loaded.incomplete, filesListed: loaded.files, trackingCookies: cookies.tracking,
    /* A banner still asking means no answer yet, even if its provider has already set a cookie (OneTrust sets one as it opens). */
    answeredBefore: cookies.consentRecorded && !accept && !reject, links: selutLinks(),
    /* For comparing visits: names only, never values. opened tells one page load from another. */
    names: { cookies: selutNames(function () { return document.cookie.split(';').map(function (c) { return c.split('=')[0].trim(); }); }),
             storage: selutNames(function () { return Object.keys(localStorage).concat(Object.keys(sessionStorage)); }) }, opened: Math.round(performance.timeOrigin)
  };
}
