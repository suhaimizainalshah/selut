/* Turns what the analyser found into a sludge level and four checks, each with a plain explanation and the behavioural idea behind it.
   The weights are deliberately simple and published (README.md), so anyone can see how a level is reached.

   Points: refusing on the first screen 35, equal prominence 20, nothing tracking before you chose 35, refusing takes no more clicks
   than accepting 10. Checks that could not be measured are left out, and the score is scaled to what was measured.
   There is no score if the banner's buttons could not be read, or if a good result would rest on a list of files that may be incomplete. */

var SELUT_LEVELS = [
  [80, 'clear', 'Clear water', 'Refusing is as easy as accepting, and no tracker on our list was seen before you chose.'],
  [60, 'cloudy', 'A little muddy', 'Mostly fair, with a little friction or early tracking.'],
  [35, 'muddy', 'Muddy', 'Choosing privacy takes extra effort here, or tracking starts before you choose.'],
  [0, 'sludge', 'Deep sludge', 'Accepting is easy, refusing is hard, and tracking may start before you choose.']
];

/* Sorts what was found into the three tiers. Returns names: { ads: [...], analytics: [...], tags: [...] }. */
var SELUT_AD_COOKIE_MAKERS = /Meta|TikTok|LinkedIn|Pinterest|Snapchat|Google Ads|Microsoft Advertising|Hotjar|Clarity/;
function selutTiers(a) {
  var t = { ads: [], analytics: [], tags: [] };
  (a.trackers || []).forEach(function (x) {
    var list = x.kind === 'tag manager' ? t.tags : (x.kind === 'advertising' || x.kind === 'session recording') ? t.ads : t.analytics;
    if (list.indexOf(x.name) === -1) list.push(x.name);
  });
  (a.trackingCookies || []).forEach(function (c) {
    var already = t.ads.concat(t.analytics).some(function (n) { return n.indexOf(c.by) === 0; });
    if (!already) (SELUT_AD_COOKIE_MAKERS.test(c.by) ? t.ads : t.analytics).push(c.by + ' (cookie)');
  });
  return t;
}

function selutScore(a, clicks) {
  var checks = [], earned = 0, possible = 0;
  function add(id, status, title, detail, why, points, max) {
    checks.push({ id: id, status: status, title: title, detail: detail, why: why });
    if (max) { earned += points; possible += max; }
  }
  var b = a.banner, trackers = a.trackers || [], cookieTrackers = a.trackingCookies || [];
  /* Three tiers (README.md): advertising and session recording; analytics; tag managers, which load other tools but do not track by
     themselves. A tag manager alone is not counted as tracking. Tracking cookies count as analytics unless their maker is an advertiser. */
  var tiers = selutTiers(a);
  var serious = trackers.filter(function (t) { return t.kind !== 'tag manager'; });

  // 1. a banner, and a way to refuse on its first screen
  if (!b.found && a.listIncomplete && !tiers.ads.length && !tiers.analytics.length) {
    add('refuse', 'unknown', 'No consent banner, and tracking is not certain', 'No banner was seen. This page loaded too many files to be sure whether one was needed.',
        'A fair check says when it cannot see, instead of guessing.', 0, 0);
  } else if (!b.found) {
    var tracking = tiers.ads.length || tiers.analytics.length;
    /* On a return visit the banner may be absent because you already answered it: say so, instead of implying the site never offers a choice. */
    var answered = a.answeredBefore;
    var refuseWhy = (answered && tracking)
      ? 'You were offered the choice on an earlier visit, so this is about what the site does once you have answered, not about whether it asks.'
      : 'A choice you are never offered is the strongest default of all: the site decides for you.';
    add('refuse', tiers.ads.length ? 'sludge' : tracking ? 'muddy' : 'clear',
        tracking ? (answered ? 'No consent banner on this visit, but tracking is running' : 'No consent banner, but tracking is running') : 'No consent banner, and none needed',
        tracking ? (answered ? 'Tracking is running, and no banner is shown on this visit. You may have answered this site’s banner before, so this may reflect your earlier choice.'
                            : 'Tracking loaded, but there was no visible way to say yes or no.')
                 : 'No tracker on our list was seen, so there was nothing to ask about.',
        refuseWhy, tiers.ads.length ? 0 : tracking ? 15 : 35, 35);
  } else if (b.unread) {
    add('refuse', 'unknown', 'The banner’s buttons could not be read', 'There is a banner, but it is in a protected frame or uses words Selut does not know. Look for a refuse button yourself.',
        'A fair check says when it cannot see, instead of guessing.', 0, 0);
  } else if (b.rejectOnFirstScreen) {
    add('refuse', 'clear', 'You can refuse on the first screen', 'There is a “' + b.reject.label + '” button next to “' + (b.accept ? b.accept.label : 'accept') + '”.' + (b.reject.scroll ? ' You must scroll to reach it.' : ''),
        'Making the private choice one click away removes sludge: the friction that makes a good choice harder.', 35, 35);
  } else if (b.blockedReject) {
    add('refuse', 'sludge', 'There is a refuse button, but you can’t use it', 'The page has a “' + b.blockedReject.label + '” button, but ' + b.blockedReject.problem + '.',
        'A choice you cannot see or press is not a choice: people take the one that works.', 0, 35);
  } else if (b.settingsOnly) {
    add('refuse', 'muddy', 'Refusing is hidden behind settings', 'The first screen offers “' + (b.accept ? b.accept.label : 'accept') + '” but only settings for anything else.',
        'Extra steps to refuse are classic sludge: each one makes people likelier to give up and accept.', 10, 35);
  } else {
    add('refuse', 'sludge', 'No way to refuse on the first screen', 'The banner offers no button to refuse or choose.',
        'When only “yes” is offered, accepting becomes the path of least resistance, whatever people would prefer.', 0, 35);
  }

  // 2. equal prominence
  if (b.found && b.accept && b.reject) {
    add('prominence', b.equalProminence ? 'clear' : 'muddy', b.equalProminence ? 'Accept and refuse look equally important' : 'Accept stands out more than refuse',
        b.equalProminence ? 'Both buttons are a similar size and style, and can be read.' : 'The refuse button is weaker: ' + b.unequal.join('; ') + '. These are measurements, not a legal verdict.',
        'Making one option more eye-catching steers choices through salience: people pick what they notice first.', b.equalProminence ? 20 : 6, 20);
  } else if (b.found && b.accept && !b.unread) {
    add('prominence', 'sludge', 'Only accepting is offered prominently', 'There is no refuse button you can use to compare with.',
        'Salience: the only bright button on the screen is the one most people will press.', 0, 20);
  }

  // 3. what tracked you before you chose, by tier
  var names = tiers.ads.concat(tiers.analytics);
  var beforeNote = a.answeredBefore ? ' You may have answered this site before, so this may reflect your earlier choice.' : '';
  var tagNote = tiers.tags.length ? ' A tag manager (' + tiers.tags.join(', ') + ') also loaded: on its own it does not track, but it can load tools that do.' : '';
  var waiting = (a.trackersWaiting || []).map(function (t) { return t.name; });
  tagNote += waiting.length ? ' In the page, but not seen loading: ' + waiting.join(', ') + '. This does not count against the site.' : '';
  var unseen = ' Tracking through the site’s own address, or on its servers, can’t be seen from here.';
  if (!names.length && a.listIncomplete) {
    add('before', 'unknown', 'This page loaded too many files to be sure', 'No tracker on our list was seen among the ' + a.filesListed + ' files the browser listed, but browsers may stop listing after 250.' + tagNote + beforeNote + unseen,
        'A fair check says when it cannot see, instead of guessing.', 0, 0);
  } else if (!names.length) {
    add('before', 'clear', a.answeredBefore ? 'No tracker on our list was seen on this visit' : 'No tracker on our list was seen before you chose', 'No well-known tracking services or cookies were seen.' + tagNote + beforeNote + unseen,
        'Waiting for a real choice respects people’s decisions instead of presuming them.', 35, 35);
  } else {
    var detail = (tiers.ads.length ? 'Advertising or session recording: ' + tiers.ads.join(', ') + '. ' : '') +
                 (tiers.analytics.length ? 'Analytics: ' + tiers.analytics.join(', ') + '.' : '');
    /* On a return visit, tracking runs under your earlier choice, not "before you chose": say so. The score is unchanged. */
    var beforeTitle = names.length + (names.length === 1 ? ' tracker' : ' trackers') + (a.answeredBefore ? ' running on this visit' : ' running before you chose');
    add('before', tiers.ads.length ? 'sludge' : 'muddy', beforeTitle,
        detail.trim() + tagNote + beforeNote,
        'Tracking that starts before you answer treats silence as a “yes”: a default you never agreed to.', tiers.ads.length ? 0 : 15, 35);
  }

  // 4. clicks to refuse against clicks to accept (only once both have been counted)
  if (clicks && clicks.refuse && clicks.accept) {
    var r = clicks.refuse.clicks, c = clicks.accept.clicks;
    add('clicks', r <= c ? 'clear' : r <= c + 1 ? 'cloudy' : 'sludge', 'Refusing took ' + r + (r === 1 ? ' click' : ' clicks') + ', accepting took ' + c,
        'Refusing: ' + r + (r === 1 ? ' click' : ' clicks') + ' in ' + clicks.refuse.seconds + ' s. Accepting: ' + c + (c === 1 ? ' click' : ' clicks') + ' in ' + clicks.accept.seconds + ' s.',
        'Each extra click is a small cost, and small costs change behaviour: this is what a sludge audit measures.', r <= c ? 10 : r <= c + 1 ? 5 : 0, 10);
  } else {
    add('clicks', 'unknown', 'Clicks not counted yet', 'Count the clicks to refuse and to accept, below, to compare them.',
        'Measuring effort makes sludge visible: you can only fix what you can see.', 0, 0);
  }

  var score = possible ? Math.round(100 * earned / possible) : 0;
  var level = SELUT_LEVELS.filter(function (l) { return score >= l[0]; })[0];
  /* A level compares refusing with accepting. If the banner could not be read there is nothing to compare, so no score is given. */
  if (b.unread) { score = null; level = [0, 'unknown', 'Not enough to judge', 'Selut found a banner but could not read its buttons, so it gives no score. The other checks still apply.']; }
  else if (!possible || (a.listIncomplete && !names.length && score >= 80)) { score = null; level = [0, 'unknown', 'Not enough to judge', 'This page loaded too many files for Selut to be sure that no tracker loaded, so it gives no score. The other checks still apply.']; }
  /* The visit this check was made in: 'first' (no earlier answer found) or 'return' (you may have answered before).
     The score does not change between them, but what the result means does, so it is labelled everywhere the result is shown. */
  return { score: score, level: level[1], levelName: level[2], summary: level[3], checks: checks, visit: a.answeredBefore ? 'return' : 'first' };
}

/* Click counts older than this are shown with their date, but are not used in a new score: sites change. */
var SELUT_CLICK_DAYS = 30;
function selutFresh(count, now) { return !!count && (now || Date.now()) - Date.parse(count.at) < SELUT_CLICK_DAYS * 864e5; }

/* Three visits compared: before choosing, after refusing, after accepting. Each holds the names of what was seen, never values. */
var SELUT_STAGES = [['before', 'Before choosing'], ['refuse', 'After refusing'], ['accept', 'After accepting']];
function selutVisit(a) {
  var t = selutTiers(a);
  return { at: a.checkedAt, opened: a.opened, trackers: t.ads.concat(t.analytics), tags: t.tags, cookies: a.names.cookies, storage: a.names.storage, incomplete: a.listIncomplete };
}
/* Why this page can't be saved as that visit, or '' if it can. A visit after a choice needs a page opened after that choice. */
function selutVisitProblem(stage, a, visits) {
  var asking = a.banner.found && (a.banner.accept || a.banner.reject || a.banner.unread);
  if (stage === 'before') return a.answeredBefore ? 'This site seems to have your answer already. Use a new private window, so the visit starts clean.' : '';
  if (asking) return 'The banner is still asking. Make your choice, reload the page, then save this visit.';
  var same = SELUT_STAGES.some(function (s) { return s[0] !== stage && visits[s[0]] && visits[s[0]].opened === a.opened; });
  return same ? 'This is the same page load as another saved visit. Reload the page first, so only what loads after your choice is counted.' : '';
}
function selutCompare(visits) {
  var r = visits.refuse; if (!r) return { status: 'unknown', text: 'Save a visit after refusing to see whether tracking stops.' };
  if (r.trackers.length) return { status: 'sludge', text: 'Still seen after refusing: ' + r.trackers.join(', ') + '.' };
  if (r.incomplete) return { status: 'unknown', text: 'No tracker on our list was seen after refusing, but the page loaded too many files to be sure.' };
  return { status: 'clear', text: 'No tracker on our list was seen after refusing.' + (visits.accept && visits.accept.trackers.length ? ' After accepting: ' + visits.accept.trackers.join(', ') + '.' : '') };
}
