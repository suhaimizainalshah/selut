/* Well-known tracking and advertising services, recognised by the domain a page loads them from.
   Selut only checks names against this list, on your device; it never contacts these services itself.
   Kept short and well-known on purpose: a service listed here is one most people would want to be asked about first. */
var SELUT_TRACKERS = [
  // [domain ending, name, what it does]
  ['google-analytics.com', 'Google Analytics', 'analytics'],
  ['googletagmanager.com', 'Google Tag Manager', 'tag manager'],
  ['doubleclick.net', 'Google advertising (DoubleClick)', 'advertising'],
  ['googleadservices.com', 'Google Ads', 'advertising'],
  ['googlesyndication.com', 'Google AdSense', 'advertising'],
  ['connect.facebook.net', 'Meta (Facebook) Pixel', 'advertising'],
  ['facebook.com/tr', 'Meta (Facebook) Pixel', 'advertising'],
  ['analytics.tiktok.com', 'TikTok Pixel', 'advertising'],
  ['snap.licdn.com', 'LinkedIn Insight', 'advertising'],
  ['px.ads.linkedin.com', 'LinkedIn Ads', 'advertising'],
  ['bat.bing.com', 'Microsoft Advertising', 'advertising'],
  ['clarity.ms', 'Microsoft Clarity (session recording)', 'session recording'],
  ['hotjar.com', 'Hotjar (session recording)', 'session recording'],
  ['hotjar.io', 'Hotjar (session recording)', 'session recording'],
  ['fullstory.com', 'FullStory (session recording)', 'session recording'],
  ['mouseflow.com', 'Mouseflow (session recording)', 'session recording'],
  ['criteo.com', 'Criteo', 'advertising'],
  ['criteo.net', 'Criteo', 'advertising'],
  ['taboola.com', 'Taboola', 'advertising'],
  ['outbrain.com', 'Outbrain', 'advertising'],
  ['adsrvr.org', 'The Trade Desk', 'advertising'],
  ['amazon-adsystem.com', 'Amazon Advertising', 'advertising'],
  ['ads-twitter.com', 'X (Twitter) Ads', 'advertising'],
  ['static.ads-twitter.com', 'X (Twitter) Ads', 'advertising'],
  ['segment.com', 'Segment', 'analytics'],
  ['segment.io', 'Segment', 'analytics'],
  ['mixpanel.com', 'Mixpanel', 'analytics'],
  ['amplitude.com', 'Amplitude', 'analytics'],
  ['heap.io', 'Heap', 'analytics'],
  ['heapanalytics.com', 'Heap', 'analytics'],
  ['scorecardresearch.com', 'Comscore', 'analytics'],
  ['quantserve.com', 'Quantcast', 'advertising'],
  ['pinimg.com/ct', 'Pinterest Tag', 'advertising'],
  ['ct.pinterest.com', 'Pinterest Tag', 'advertising'],
  ['sc-static.net', 'Snapchat Pixel', 'advertising'],
  ['yandex.ru/metrika', 'Yandex Metrica', 'analytics'],
  ['mc.yandex.ru', 'Yandex Metrica', 'analytics']
];

/* Cookies set by tracking services. Selut reads only cookie NAMES the page can see, never their values. */
var SELUT_TRACKING_COOKIES = [
  [/^_ga(_|$)/, 'Google Analytics'], [/^_gid$/, 'Google Analytics'], [/^_gat/, 'Google Analytics'],
  [/^_gcl_/, 'Google Ads'], [/^_fbp$/, 'Meta (Facebook) Pixel'], [/^_fbc$/, 'Meta (Facebook) Pixel'],
  [/^_hj/, 'Hotjar'], [/^_clck$|^_clsk$/, 'Microsoft Clarity'], [/^_uetsid$|^_uetvid$/, 'Microsoft Advertising'],
  [/^_tt_enable_cookie$|^_ttp$/, 'TikTok Pixel'], [/^li_fat_id$|^_li/, 'LinkedIn'], [/^_pin_unauth$/, 'Pinterest'],
  [/^_scid/, 'Snapchat'], [/^ajs_/, 'Segment'], [/^mp_.*mixpanel/, 'Mixpanel'], [/^amp_/, 'Amplitude']
];
