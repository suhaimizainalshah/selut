/* What the rules generally expect, by region, when a website tracks its visitors.
   This is GENERAL GUIDANCE, NOT LEGAL ADVICE. Whether a rule applies depends on where a site's visitors are, what a tool actually
   does (which Selut cannot see from outside), and the facts. Rules change: each region lists its sources and when they were checked.
   To correct or update a region, edit it here, update "checked", and say why in the commit message.

   Selut keeps two questions apart: the sludge level (behavioural: is refusing as easy as accepting? the same everywhere), and this
   panel (legal: what is generally expected for visitors in the chosen region). */

var SELUT_REGIONS = {
  EU: {
    name: 'European Union', checked: '2026-11-30',
    summary: 'Consent is generally needed BEFORE non-essential cookies and trackers load, and refusing should be as easy as accepting.',
    consentFor: ['ads', 'analytics'],
    sources: [['ePrivacy Directive, Article 5(3), and the GDPR', 'https://eur-lex.europa.eu/eli/dir/2002/58/oj']]
  },
  UK: {
    name: 'United Kingdom', checked: '2026-11-30',
    summary: 'Consent is generally needed before tracking, but since the Data (Use and Access) Act 2025 some analytics used only for statistics, ' +
             'and cookies that remember appearance, are exempt if visitors are told. Advertising still needs consent.',
    consentFor: ['ads'], analyticsMaybeExempt: true,
    sources: [['ICO: the Data (Use and Access) Act 2025', 'https://ico.org.uk/about-the-ico/what-we-do/legislation-we-cover/data-use-and-access-act-2025/the-data-use-and-access-act-2025-what-does-it-mean-for-organisations']]
  },
  CH: {
    name: 'Switzerland', checked: '2026-11-30',
    summary: 'Visitors must generally be informed about cookies and tracking, and be able to refuse them: an opt-out, rather than consent first.',
    consentFor: [], needsNotice: true, needsRefusal: true,
    sources: [['Federal Data Protection and Information Commissioner (FDPIC)', 'https://www.edoeb.admin.ch/']]
  },
  US_CA: {
    name: 'United States: California', checked: '2026-11-30',
    summary: 'No consent banner is generally required, but where personal data is sold or shared for advertising, sites are expected to offer a ' +
             '“Do Not Sell or Share” choice and respect the browser’s Global Privacy Control signal.',
    consentFor: [], needsDoNotSellIfAds: true, needsNotice: true,
    sources: [['California Attorney General: the CCPA', 'https://oag.ca.gov/privacy/ccpa']]
  },
  US: {
    name: 'United States: other states', checked: '2026-11-30',
    summary: 'There is no general federal rule requiring consent for cookies. Several states have their own privacy laws, often with opt-out rights.',
    consentFor: [], needsNotice: true, sources: []
  },
  SG: {
    name: 'Singapore', checked: '2026-11-30',
    summary: 'The Personal Data Protection Act is based on notice and consent for personal data. It has no specific cookie-banner rule; a clear privacy notice is expected.',
    consentFor: [], needsNotice: true,
    sources: [['Personal Data Protection Commission (PDPC)', 'https://www.pdpc.gov.sg/']]
  },
  MY: {
    name: 'Malaysia', checked: '2026-11-30',
    summary: 'The Personal Data Protection Act 2010 is based on notice and choice for personal data. It has no specific cookie-banner rule; a clear privacy notice is expected.',
    consentFor: [], needsNotice: true,
    sources: [['Department of Personal Data Protection (JPDP)', 'https://www.pdp.gov.my/']]
  },
  ID: {
    name: 'Indonesia', checked: '2026-11-30',
    summary: 'The Personal Data Protection Law (Law No. 27 of 2022) requires a lawful basis, such as consent, for processing personal data. It has no specific cookie-banner rule.',
    consentFor: [], needsNotice: true, sources: []
  },
  OTHER: {
    name: 'Elsewhere', checked: '2026-11-30',
    summary: 'Rules differ by country. The sludge level above still applies: refusing should be as easy as accepting.',
    consentFor: [], sources: []
  }
};
var SELUT_REGION_ORDER = ['EU', 'UK', 'CH', 'US_CA', 'US', 'SG', 'MY', 'ID', 'OTHER'];

/* A first guess at the region, from the computer's time zone. Worked out on the device: no location is requested or sent.
   Only a guess: what matters is where a site's visitors are, so the person can always change it. */
var SELUT_EU_ZONES = /^Europe\/(Amsterdam|Athens|Berlin|Bratislava|Brussels|Bucharest|Budapest|Copenhagen|Dublin|Helsinki|Lisbon|Ljubljana|Luxembourg|Madrid|Malta|Nicosia|Paris|Prague|Riga|Rome|Sofia|Stockholm|Tallinn|Vienna|Vilnius|Warsaw|Zagreb)$|^Atlantic\/(Canary|Madeira|Azores)$/;
function selutGuessRegion(tz) {
  tz = tz || (Intl.DateTimeFormat().resolvedOptions().timeZone || '');
  if (/^Europe\/(London|Belfast)$|^Europe\/(Guernsey|Jersey|Isle_of_Man)$/.test(tz)) return 'UK';
  if (/^Europe\/Zurich$/.test(tz)) return 'CH';
  if (SELUT_EU_ZONES.test(tz)) return 'EU';
  if (/^America\/Los_Angeles$/.test(tz)) return 'US_CA';
  if (/^America\/(New_York|Chicago|Denver|Phoenix|Anchorage|Detroit|Boise)$|^Pacific\/Honolulu$|^America\/Indiana\//.test(tz)) return 'US';
  if (/^Asia\/Singapore$/.test(tz)) return 'SG';
  if (/^Asia\/(Kuala_Lumpur|Kuching)$/.test(tz)) return 'MY';
  if (/^Asia\/(Jakarta|Pontianak|Makassar|Jayapura)$/.test(tz)) return 'ID';
  return 'OTHER';
}

/* What the chosen region's rules generally expect, given what Selut found. Returns { region, items: [{status, text}] }. */
function selutRules(a, code) {
  var r = SELUT_REGIONS[code] || SELUT_REGIONS.OTHER, items = [], tiers = selutTiers(a), b = a.banner, links = a.links || {};
  var before = !a.answeredBefore;                     // if she answered before, early tracking may reflect that answer
  if (r.consentFor.indexOf('ads') !== -1 && tiers.ads.length && before) {
    items.push({ status: 'sludge', text: 'Advertising or session recording (' + tiers.ads.join(', ') + ') loaded before any choice. These generally need consent first.' });
  }
  if (r.consentFor.indexOf('analytics') !== -1 && tiers.analytics.length && before) {
    items.push({ status: 'muddy', text: 'Analytics (' + tiers.analytics.join(', ') + ') loaded before any choice. Non-essential analytics generally need consent first.' });
  }
  if (r.analyticsMaybeExempt && tiers.analytics.length && before) {
    items.push({ status: 'cloudy', text: 'Analytics (' + tiers.analytics.join(', ') + ') loaded before any choice. This may be exempt if it is used only for statistics ' +
                 'and visitors are told; it depends on how it is set up, which Selut cannot see.' });
  }
  if (r.consentFor.length && (tiers.ads.length || (r.consentFor.indexOf('analytics') !== -1 && tiers.analytics.length)) && !b.found) {
    items.push({ status: 'sludge', text: 'No consent banner was found, although tracking that generally needs consent is running.' });
  }
  if (b.unread && (r.consentFor.length || r.needsRefusal)) {
    items.push({ status: 'unknown', text: 'A banner was found, but its buttons could not be read, so Selut cannot say whether refusing is offered.' });
  }
  if (r.consentFor.length && b.found && !b.unread && !b.rejectOnFirstScreen) {
    items.push({ status: 'muddy', text: 'Refusing is not offered on the first screen. Regulators’ guidance generally expects refusing to be as easy as accepting.' });
  }
  if (r.needsRefusal && (tiers.ads.length || tiers.analytics.length) && !b.unread && !(b.found && b.reject)) {
    items.push({ status: 'muddy', text: 'Tracking is running, and no clear way to refuse it was found on this page.' });
  }
  if (r.needsDoNotSellIfAds && tiers.ads.length) {
    items.push(links.doNotSell ? { status: 'clear', text: 'A “Do Not Sell or Share” choice was found on the page.' }
                               : { status: 'muddy', text: 'Advertising trackers are running, but no “Do Not Sell or Share” link was found on this page.' });
  }
  if (r.needsNotice || r.consentFor.length) {
    items.push(links.privacyNotice ? { status: 'clear', text: 'A privacy notice link was found.' }
                                   : { status: 'muddy', text: 'No privacy notice link was found on this page.' });
  }
  if (!items.length) {
    /* "Elsewhere" has no rule profile, so saying "nothing stands out" would mislead: invite a choice instead */
    items.push(code === 'OTHER' ? { status: 'unknown', text: 'Choose a region above to compare this page with its rules.' }
                                : { status: 'clear', text: 'Nothing here stands out against these rules.' });
  }
  return { code: code, region: r, items: items };
}
