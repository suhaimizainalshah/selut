# Chrome Web Store listing: Selut

Everything the Chrome Web Store developer dashboard asks for, in the order it asks. Copy each answer into its field.
The upload package is `dist/selut-0.4.1-chrome-web-store.zip`; the images are in `store-assets/`.

---

## Package
**Upload:** `dist/selut-0.4.1-chrome-web-store.zip` (the manifest is at the top level of the zip, as the store requires).

---

## Store listing tab

### Name
Selut: privacy sludge checker

*(Taken from the manifest; 30 characters.)*

### Summary
How easy is it to refuse tracking? Selut checks consent banners, early tracking and the clicks to say no, on your device only.

*(Taken from the manifest's description; 126 characters, within the 132-character limit.)*

### Description
```
How easy is it to say no to tracking?

Selut checks any website you visit and answers in one glance, from Clear water to Deep sludge.

WHAT IT CHECKS
• Can you refuse on the first screen, or is refusing hidden behind “settings”?
• Is “Reject” as visible as “Accept”, or does one button shout louder?
• What tracked you before you chose: advertising and session recording, analytics, and tag managers, sorted into tiers.
• How many clicks it takes to refuse, compared with accepting. Start the counter, make your choice as usual, and see the difference.

RULES FOR YOUR REGION
Below the result, Selut compares the page with what the rules generally expect for visitors in the European Union, the United Kingdom, Switzerland, California, other US states, Singapore, Malaysia or Indonesia. The region is suggested from your computer’s time zone, and you can change it at any time. This is general guidance, not legal advice.

THE BEHAVIOURAL SCIENCE
Small frictions change what people do. Richard Thaler named the friction that makes good choices harder “sludge”; Cass Sunstein proposed measuring it in “sludge audits”. Selut is a small sludge audit for privacy choices. It also draws on the Behavioural Insights Team’s EAST framework: good choices should be Easy, Attractive, Social and Timely.

PRIVATE BY DESIGN
• Selut runs entirely in your browser. It sends nothing anywhere, and makes no network requests at all.
• It reads a page only when you click its icon.
• It reads the names of cookies, never their values.
• Click counts are kept on your device, and you can clear them at any time.
• Results leave your computer only if you choose “Copy summary”, “Download JSON” or “Download PDF”.

LANGUAGES
Banner wording is recognised in English, Malay, Indonesian, French, German, Spanish, Italian, Dutch, Portuguese and Polish, and sixteen common consent providers are recognised by name.

LIMITS
Banners can differ by country and change over time, so each result is a dated snapshot. If a banner cannot be read, Selut says so and gives no score. Selut checks websites, not mobile apps. It measures; it does not judge whether a site breaks the law.

Made by AI Benar Advisory, London. Open source, under the MIT licence.
```

### Category
**Make Chrome Yours → Privacy & Security.** If the dashboard does not offer it, choose **Productivity → Tools**.

### Language
English (United Kingdom)

### Graphic assets
| Field | File | Size |
| --- | --- | --- |
| Store icon | `store-assets/store-icon-128.png` | 128 × 128 (artwork 96 × 96, transparent padding) |
| Screenshots (up to 5) | `store-assets/screenshot-1-deep-sludge.png`, `-2-rules.png`, `-3-count-the-clicks.png`, `-4-clear-water.png` | 1280 × 800 each |
| Small promo tile | `store-assets/small-promo-440x280.png` | 440 × 280 |
| Marquee promo tile | `store-assets/marquee-1400x560.png` | 1400 × 560 |
| Promo video | (none) | |

The screenshots show an **invented shop** (“Harbour & Co.”) with a generic banner, so no real company or consent provider is shown in a poor light.

### Additional fields
| Field | Answer |
| --- | --- |
| Official URL | `https://aibenar.dev/` (verify it in Google Search Console first, if the dashboard asks) |
| Homepage URL | `https://aibenar.dev/Selut/` |
| Support URL | `https://github.com/suhaimizainalshah/Selut/issues` |
| Mature content | No |

---

## Privacy practices tab

### Single purpose
```
Selut has one purpose: to show how easy a website makes it to refuse tracking. When the user clicks its icon, it checks the page’s consent banner, the tracking services that loaded before any choice, and (when the user asks) the clicks it takes to refuse compared with accepting, then shows the result and what the rules generally expect in the user’s chosen region.
```

### Permission justifications
**activeTab**
```
Selut reads only the page the user is viewing, and only when the user clicks the Selut icon. activeTab grants that one-off access without any permission to read websites in the background.
```

**scripting**
```
Used to run Selut’s checking code in the current tab after the user clicks the icon: it reads the consent banner and its buttons, the addresses of files the page loaded, and the names of cookies, then returns a summary to the popup. It is also used to start the optional click counter on that page.
```

**storage**
```
Used to keep, on the user’s own device only, the click counts the user records and the visits the user saves for each website (names of trackers, cookies and storage entries, never values), and the user’s chosen region. Nothing stored is ever sent anywhere, and the user can clear them from the popup.
```

**Host permissions**
```
None requested. Selut uses activeTab instead, so it can only read a page when the user clicks its icon.
```

### Remote code
**No, I am not using remote code.**
```
All of Selut’s code is included in the package. It loads no scripts from the internet and makes no network requests.
```

### Data usage
**What user data do you plan to collect from users now or in the future?** Tick **none** of the boxes:

| Data type | Collected? |
| --- | --- |
| Personally identifiable information | No |
| Health information | No |
| Financial and payment information | No |
| Authentication information | No |
| Personal communications | No |
| Location | No (the region is suggested from the time zone on the device, and never sent) |
| Web history | No |
| User activity | No |
| Website content | No (the page is read on the device to show the result, and nothing is collected or sent) |

**Certifications:** tick all three.
- I do not sell or transfer user data to third parties, outside of the approved use cases.
- I do not use or transfer user data for purposes that are unrelated to my item’s single purpose.
- I do not use or transfer user data to determine creditworthiness or for lending purposes.

### Privacy policy URL
`https://aibenar.dev/Selut/privacy.html`

*(Served from the `docs/` folder once GitHub Pages is switched on for this repository; see the README. If the repository is named differently, the address changes to match, since GitHub Pages addresses are case-sensitive.)*

---

## Distribution tab
| Field | Answer |
| --- | --- |
| Visibility | Public |
| Distribution | All regions |
| Pricing | Free |

---

## Test instructions for the reviewer (optional field)
```
1. Install Selut and open any website with a cookie consent banner (for example, a large news or shopping site), ideally in a fresh profile or a private window, so no earlier choice is remembered.
2. Click the Selut icon. The popup shows a level from Clear water to Deep sludge, four checks with explanations, and below them, the rules for the chosen region (change the region with the menu).
3. To test the click counter, click “Count clicks to refuse”, then refuse on the page as normal. A small chip in the corner counts the clicks and stops when the banner closes. Reopen Selut to see the count.
4. Selut makes no network requests: this can be confirmed in the browser’s developer tools, on the Network tab of the popup.
No account or login is needed.
```

---

## Account: trader declaration
The dashboard asks whether you are a **trader** (under the EU’s Digital Services Act). As AI Benar Advisory is a business, the answer is
likely **Yes, trader**, which shows your business name, address, email and phone number publicly on the listing. Register as a sole
trader first, and use a business address and email you are happy to publish. If you are unsure, check the dashboard’s own guidance.

---

## Before submitting
- [ ] GitHub Pages is on for this repository (from the `docs/` folder), and `privacy.html` opens at the address above.
- [ ] The support URL opens (the repository's Issues page is on).
- [ ] The tests pass: `pytest -q tests`.
- [ ] The upload package is the one in `dist/`, built from the current code (`scripts/build-store-zip.sh`).
- [ ] The version in `manifest.json` is higher than any version already uploaded.
