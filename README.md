<p align="center"><img src="icons/logo.svg" width="96" alt="Selut logo: a dripping blob of sludge beside a clear drop of water"></p>

# Selut: privacy sludge checker

*Selut* means “mud” or “sludge” in Malay. Selut is a browser extension that answers one question about any website:

> **How easy is it to say no to tracking?**

It checks the consent banner, what tracked you before you chose, and how many clicks it takes to refuse compared with
accepting, then shows a level from **Clear water** to **Deep sludge**, with a plain explanation of every check.

**Everything happens on your computer. Selut sends nothing anywhere:** no browsing data, no results, no analytics. It makes
no network requests at all. A privacy tool that collected your browsing would defeat its own purpose.

## The behavioural science behind it
Behavioural economics shows that small frictions change what people do. A choice that takes one click is made far more often
than one that takes five, whatever people would actually prefer.

- **Sludge.** Richard Thaler coined “sludge” (in the phrase “nudge, not sludge”) for friction that makes good choices harder:
  the opposite of a helpful nudge. Five clicks to refuse cookies and one to accept is a textbook example.
- **Sludge audits.** Cass Sunstein proposed that organisations measure their sludge, so it can be found and removed. Selut is
  a small sludge audit for privacy choices, one website at a time.
- **Choice architecture.** Richard Thaler and Cass Sunstein's *Nudge* (2008) showed how the way choices are presented, which
  option is the default, which is most visible, how many steps each takes, shapes the choices people make.
- **EAST.** The Behavioural Insights Team, now part of Nesta, distilled decades of research into four principles: make a
  behaviour **Easy, Attractive, Social and Timely**. Selut asks whether refusing tracking is as easy and as visible as
  accepting it, at the moment the choice is offered.

## What Selut checks
| Check | What it looks for | The behavioural idea |
| --- | --- | --- |
| **Refusing on the first screen** | A button to refuse, next to the button to accept, not hidden behind “settings” | Each extra step is sludge |
| **Equal prominence** | Whether “refuse” is as large and as colourful as “accept”, can be read, and is on screen, uncovered and switched on | Salience: people choose what they notice |
| **Tracking before you chose** | Well-known tracking services the browser asked for, and tracking cookies set, before any answer | A default you never agreed to |
| **Clicks to refuse and to accept** | Counted as you click, in a recording mode | Measuring effort makes sludge visible |

Banner wording is recognised in **English, Malay, Indonesian, French, German, Spanish, Italian, Dutch, Portuguese and Polish**,
and sixteen common consent providers
(OneTrust, Cookiebot, Didomi, Usercentrics and others) are recognised by name.

### How the level is worked out
Points: refusing on the first screen **35**, equal prominence **20**, nothing tracking before you chose **35**, refusing
taking no more clicks than accepting **10**. Analytics alone earns part of the points (15 of 35); advertising or session recording earns none. Checks that could not be measured are left out, and the score is scaled to what
was measured. If a banner is there but its buttons could not be read, Selut says **Not enough to judge** and gives no score.
It does the same when a page loaded 250 files or more, no tracker was seen and the other checks are good, because browsers may stop
listing files at that point. A tracker address that is in the page but was not seen loading is listed, and costs no points.
Click counts older than 30 days are shown with their date but are not used in the score. Only clicks on the banner and its settings count.
**80 or more:** Clear water. **60–79:** A little muddy. **35–59:** Muddy. **Below 35:** Deep sludge.
The rules are in `scoring.js`, in plain code with comments.

### The report, and first visits
The result can be shared two ways, both made on your device: **Download JSON** (the full result, for machines) and
**Download PDF** (the same result laid out to read: the level and score, each check with what is failing and why, the rules
for the chosen region, and the clicks if they were counted). **Copy summary** gives the same in plain text.

Every result is labelled with the visit it was made in. A **first visit** means no earlier answer to the site's banner was
found on this device, so the check shows the site as a new visitor meets it. A banner that is still asking counts as a first
visit, even if its provider has already set a cookie. A **return visit** means you may have answered
the banner before: the banner may not be shown, and tracking may reflect that earlier choice, so a return visit can look
cleaner than the first visit was. Selut does not clear the site's cookies to force a first visit (that would erase your
choice), so for a fresh check, open the site in a private window, first allowing Selut in private windows in the browser's
extension settings. The score is the same either way; only the wording changes, so a return visit is not mistaken for a
site that never asks.

### Before and after
**Before and after** compares up to three visits to one site: before choosing, after refusing and after accepting. Each holds the names
of the trackers, cookies and storage entries seen, never their values. It then says whether a tracker on Selut's list was still seen
after refusing. Start each choice in a new private window, and reload after choosing: Selut will not save a visit while the banner is
still asking, or twice from the same page load. It cannot tell which choice you made, so save each visit under the right button.

## Two questions, kept apart
Selut separates **sludge**, a behavioural question with the same answer everywhere (is refusing as easy as accepting?), from
**the rules**, which differ by region. A site with no banner can be fine in Singapore and a problem in France.

**Tracking is checked first, in three tiers:**
| Tier | Examples | Why it is separate |
| --- | --- | --- |
| Advertising and session recording | Meta Pixel, TikTok Pixel, Hotjar | Consent is generally expected wherever consent rules apply |
| Analytics | Google Analytics, Microsoft Clarity's statistics | Depends on the region **and on how it is set up**, which Selut cannot see from outside |
| Tag managers alone | Google Tag Manager | A container that loads other tools; it does not track by itself |

**Rules for visitors in your region.** Below the sludge level, a panel compares the page with what the rules generally expect in
the **European Union, the United Kingdom, Switzerland, California, other US states, Singapore, Malaysia or Indonesia**. The region
is **suggested from your computer's time zone**, worked out on your device (no location is requested), and you can **change it**
at any time: what matters is where a site's visitors are, not only where you are. Your choice is remembered on your device.
Each region's summary, sources and “last checked” date are in `rules.js`. For example, the same Google Analytics reads as
“generally needs consent first” in the EU, but as “may be exempt if used only for statistics” in the UK, after the Data (Use
and Access) Act 2025. **This is general guidance, not legal advice.** Corrections are welcome.

Two extra checks support it: whether the page links to a **privacy notice**, and, for California, whether it offers a
**“Do Not Sell or Share”** choice.

## Privacy, in detail
| | |
| --- | --- |
| **Permissions** | `activeTab` (Selut can read a page only when you click its icon), `scripting` (to run the checks on that page), `storage` (to keep click counts on your device). No access to your history, no access to websites in the background. |
| **What it reads** | The page you are viewing, as it appears to you: the banner, its buttons, the addresses of files the page loaded, and cookie **names** (never their values). |
| **What it keeps** | Click counts, the visits you save for comparison and your region choice, per website, in your browser's own storage. Clear them any time from the popup. |
| **What it sends** | Nothing. Results leave your computer only if you choose “Copy summary”, “Download JSON” or “Download PDF”, and share them yourself. |

## Install (for now, from the code)
1. Download this repository, and unzip it.
2. In Chrome, open `chrome://extensions`, and switch on **Developer mode**.
3. Click **Load unpacked**, and choose the `selut` folder.
4. Open a website, and click the Selut icon.

**For a fair check of a site you have visited before,** open it in a private window: allow Selut there first, under
**Details → Allow in Incognito** on the extensions page. Otherwise, the page may reflect a choice you made earlier, and Selut says so.

## Limits
- **Banners differ by country:** visitors in the EU, the UK and Asia often see different versions. Note where a check was made.
- **Some banners cannot be read:** a few sit inside protected frames, or use a language not listed above. Selut then gives no score,
  and it does not save a count of zero clicks.
- **Sites change:** every result is a dated snapshot.
- **The tracker list is short on purpose:** well-known services only. A site can track in other ways Selut does not see,
  such as through its own address, on its servers, or with cookies that pages are not allowed to read.
- **Websites only:** Selut cannot check mobile apps.
- **Selut measures; it does not judge legality.** Whether a banner complies with the law depends on the country and the facts.

## Using results responsibly
If you share or publish results about named websites, state the date, the country and the method; stick to what was measured
(“refusing took five clicks; accepting took one”); give the site a chance to respond first; and correct mistakes promptly.
Selut is a measuring tool, not a verdict, and this is not legal advice.

## Chrome Web Store
Everything for the listing is in this repository:
- **`STORE-LISTING.md`:** an answer for every field and question in the developer dashboard (description, category, permissions,
  data use, privacy policy, reviewer instructions, the trader declaration).
- **`store-assets/`:** the store icon (128 × 128), four screenshots (1280 × 800), the small promo tile (440 × 280) and the marquee
  (1400 × 560). The screenshots show an invented shop, so no real company is shown in a poor light.
- **`dist/`:** the upload package, rebuilt from the current code by `scripts/build-store-zip.sh`.
- **`docs/`:** a small website with the **privacy policy**, published by GitHub Pages (Settings → Pages → `main`, folder `/docs`) at
  `aibenar.dev/Selut/privacy.html`, the public address the store requires.
- **`GITHUB-REPO.md`:** the repository's About description, topics and settings.

## Tests
`tests/test_store_kit.py` checks the store images' sizes, the summary's length and the package's contents.
`tests/test_extension.py` loads Selut as a real extension in Chromium and checks test pages (including fair, sludgy, French, Malay,
German, unreadable banners and tracking with no banner) through the popup, counts clicks, and checks accessibility in light and dark mode.
`pip install pytest playwright && python -m playwright install chromium && npm install --no-save axe-core@4 && pytest -q tests`

## About
Selut is made by [AI Benar Advisory](https://aibenar.dev/), alongside Samaran and Pertolongan. MIT licence.
