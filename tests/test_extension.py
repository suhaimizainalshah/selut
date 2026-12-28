"""End-to-end tests: Selut is loaded as a real extension in Chromium, and each test page is checked through the real popup.

For testing only, a temporary copy of the extension adds (1) permission to check the local test pages without a click on the icon, and
(2) a tiny background script, so the test can find the extension's ID. The extension that ships has neither.
Tracking services are never contacted: their addresses are answered locally by the test.

Run:  pip install pytest playwright && playwright install chromium && pytest -q tests
"""
import functools
import http.server
import json
import shutil
import threading
from pathlib import Path

import pytest
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parent.parent
FIXTURES = Path(__file__).resolve().parent / "fixtures"


@pytest.fixture(scope="module")
def server():
    handler = functools.partial(type("Q", (http.server.SimpleHTTPRequestHandler,), {"log_message": lambda *a: None}), directory=str(FIXTURES))
    srv = http.server.ThreadingHTTPServer(("127.0.0.1", 0), handler)
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    yield f"http://127.0.0.1:{srv.server_address[1]}"
    srv.shutdown()


@pytest.fixture(scope="module")
def browser(tmp_path_factory):
    ext = tmp_path_factory.mktemp("ext") / "selut"
    shutil.copytree(ROOT, ext, ignore=shutil.ignore_patterns("tests", "store-assets", "*.md", ".git*", "node_modules", "LICENSE"))
    m = json.loads((ext / "manifest.json").read_text())
    m["host_permissions"] = ["http://127.0.0.1/*"]                       # testing only
    m["background"] = {"service_worker": "test-background.js"}            # testing only
    (ext / "manifest.json").write_text(json.dumps(m))
    (ext / "test-background.js").write_text("// testing only\n")
    for axe in (Path("/tmp/axe.js"), ROOT / "node_modules" / "axe-core" / "axe.min.js"):
        if axe.exists():
            shutil.copy(axe, ext / "axe.js")                              # testing only: the accessibility checker
            break
    with sync_playwright() as pw:
        ctx = pw.chromium.launch_persistent_context(str(tmp_path_factory.mktemp("profile")), headless=False,
                                                    args=["--headless=new", f"--disable-extensions-except={ext}", f"--load-extension={ext}"])
        # tracking services are answered locally: nothing leaves the test machine
        ctx.route("**/*", lambda r: r.fulfill(status=200, body="", content_type="application/javascript")
                  if "127.0.0.1" not in r.request.url and not r.request.url.startswith("chrome-extension") else r.continue_())
        sw = ctx.service_workers[0] if ctx.service_workers else ctx.wait_for_event("serviceworker")
        ext_id = sw.url.split("/")[2]
        yield ctx, sw, ext_id
        ctx.close()


def check(browser, url, scheme="light", fresh=True):
    ctx, sw, ext_id = browser
    if fresh:
        ctx.clear_cookies()       # every test page shares one address, so start each check as a fresh visitor, with no cookies
    page = ctx.new_page()
    page.goto(url)
    page.wait_for_timeout(300)
    # the newest tab with this address: an earlier tab may have the same address
    tab = sw.evaluate("u => chrome.tabs.query({}).then(t => Math.max(...t.filter(x => x.url === u).map(x => x.id)))", page.url)
    popup = ctx.new_page()
    popup.emulate_media(color_scheme=scheme)
    popup.goto(f"chrome-extension://{ext_id}/popup.html?tab={tab}")
    popup.wait_for_selector(".level")
    out = {"level": popup.inner_text(".level"), "score": int(popup.inner_text(".num")) if popup.is_visible(".score") else None,
           "checks": [c.inner_text().split("\n")[1] for c in popup.query_selector_all(".check")]}
    return page, popup, out


def test_a_fair_banner_is_clear_water(server, browser):
    page, popup, r = check(browser, server + "/fair.html")
    assert r["level"] == "Clear water" and r["score"] == 100
    assert "You can refuse on the first screen" in r["checks"] and "No tracker on our list was seen before you chose" in r["checks"]
    page.close(); popup.close()


def test_a_sludgy_banner_with_early_tracking_is_deep_sludge(server, browser):
    page, popup, r = check(browser, server + "/sludgy.html")
    assert r["level"] == "Deep sludge"
    assert "Refusing is hidden behind settings" in r["checks"]
    assert any("running before you chose" in c for c in r["checks"])
    detail = popup.inner_text(".checks")
    for name in ("Google Tag Manager", "Meta (Facebook) Pixel", "Hotjar (session recording)", "Google Analytics (cookie)"):
        assert name in detail
    page.close(); popup.close()


def test_french_and_malay_banners_are_read(server, browser):
    page, popup, r = check(browser, server + "/french.html")
    assert "You can refuse on the first screen" in r["checks"] and "Accept stands out more than refuse" in r["checks"]
    page.close(); popup.close()
    page, popup, r = check(browser, server + "/malay.html")
    assert r["level"] == "Clear water" and "Accept and refuse look equally important" in r["checks"]
    page.close(); popup.close()


def test_tracking_with_no_banner_is_flagged(server, browser):
    page, popup, r = check(browser, server + "/none.html")
    assert "No consent banner, but tracking is running" in r["checks"] and r["level"] == "Muddy"     # analytics only: muddy, not deep sludge
    page.close(); popup.close()


def test_counting_clicks_to_refuse_and_accept(server, browser):
    ctx, sw, ext_id = browser
    page, popup, _ = check(browser, server + "/sludgy.html")
    popup.click("[data-mode=refuse]")
    page.wait_for_timeout(300)
    page.click("#manage"); page.click("#rej2")                          # two clicks to refuse
    page.wait_for_timeout(1500)
    page.reload(); page.wait_for_timeout(300)
    page2, popup2, _ = check(browser, page.url, fresh=False)
    popup2.click("[data-mode=accept]")
    page2.wait_for_timeout(300)
    page2.click("#acc")                                                 # one click to accept
    page2.wait_for_timeout(1500)
    page3, popup3, r = check(browser, page2.url, fresh=False)
    assert "Refusing took 2 clicks, accepting took 1" in r["checks"]
    assert "2 clicks" in popup3.inner_text(".bars") and "1 click" in popup3.inner_text(".bars")
    for p in (page, popup, page2, popup2, page3, popup3):
        if not p.is_closed():
            p.close()


def test_a_return_visit_is_labelled_and_worded_honestly(server, browser):
    page, popup, r = check(browser, server + "/none.html")
    assert "First visit" in popup.inner_text(".visit-note")
    page.evaluate("document.cookie = 'OptanonConsent=1; path=/'")   # answered this site's banner before
    page.reload(); page.wait_for_timeout(300)
    _, popup2, r2 = check(browser, page.url, fresh=False)
    assert "Return visit" in popup2.inner_text(".visit-note")
    detail = popup2.inner_text(".checks")
    assert "No consent banner on this visit" in detail and "running on this visit" in detail
    assert "before you chose" not in detail
    assert r2["level"] == r["level"] and r2["score"] == r["score"]   # labelling only: the score does not change
    page.close(); popup.close(); popup2.close()


def test_the_pdf_report_downloads(server, browser):
    page, popup, r = check(browser, server + "/sludgy.html")
    assert "First visit" in popup.inner_text(".visit-note")
    with popup.expect_download() as download_info:
        popup.click("#save-pdf")
    download = download_info.value
    assert download.suggested_filename.startswith("selut-127.0.0.1-") and download.suggested_filename.endswith(".pdf")
    data = Path(download.path()).read_bytes()
    assert data[:8] == b"%PDF-1.4"
    for phrase in (b"Deep sludge", b"First visit", b"Refusing is hidden behind settings", b"Why it matters"):
        assert phrase in data
    page.close(); popup.close()


@pytest.mark.parametrize("scheme", ["light", "dark"])
def test_the_popup_is_accessible(server, browser, scheme):
    axe = next((p for p in (Path("/tmp/axe.js"), ROOT / "node_modules" / "axe-core" / "axe.min.js") if p.exists()), Path("/none"))
    if not axe.exists():
        pytest.skip("axe-core not available")
    page, popup, _ = check(browser, server + "/sludgy.html", scheme)
    popup.add_script_tag(url=f"chrome-extension://{browser[2]}/axe.js")   # extension pages only run scripts from the extension itself
    v = popup.evaluate("axe.run(document,{runOnly:{type:'tag',values:['wcag2a','wcag2aa']}}).then(r=>r.violations.map(v=>v.id+': '+v.nodes.slice(0,2).map(n=>n.target.join(' ')).join(' | ')))")
    popup.screenshot(path=f"/tmp/selut-popup-{scheme}.png", full_page=True)
    assert v == []
    page.close(); popup.close()


def rules(popup):
    return popup.inner_text(".rules-items")


def choose(popup, code):
    popup.select_option("#region", code)
    popup.wait_for_timeout(150)


def test_a_tag_manager_alone_is_not_counted_as_tracking(server, browser):
    page, popup, r = check(browser, server + "/gtm.html")
    assert "No tracker on our list was seen before you chose" in r["checks"] and r["level"] == "Clear water"
    assert "tag manager" in popup.inner_text(".checks")
    page.close(); popup.close()


def test_the_same_analytics_reads_differently_in_the_eu_and_the_uk(server, browser):
    page, popup, _ = check(browser, server + "/none.html")
    choose(popup, "EU")
    assert "generally need consent first" in rules(popup) and "No consent banner was found" in rules(popup)
    choose(popup, "UK")
    assert "may be exempt" in rules(popup) and "No consent banner was found" not in rules(popup)
    choose(popup, "SG")
    assert "No privacy notice link was found" in rules(popup) and "consent first" not in rules(popup)
    page.close(); popup.close()


def test_california_looks_for_do_not_sell(server, browser):
    page, popup, _ = check(browser, server + "/sludgy.html")
    choose(popup, "US_CA")
    assert "no “Do Not Sell or Share” link was found" in rules(popup)
    page.close(); popup.close()
    page, popup, _ = check(browser, server + "/california.html")
    choose(popup, "US_CA")
    assert "A “Do Not Sell or Share” choice was found" in rules(popup) and "A privacy notice link was found" in rules(popup)
    page.close(); popup.close()


def test_the_region_choice_is_remembered_and_labelled(server, browser):
    ctx, sw, ext_id = browser
    sw.evaluate("chrome.storage.local.remove('region')")
    page, popup, _ = check(browser, server + "/fair.html")
    assert "Suggested from your computer’s time zone" in popup.inner_text(".rules-why")
    choose(popup, "CH")
    assert "Your choice" in popup.inner_text(".rules-why")
    assert sw.evaluate("chrome.storage.local.get('region').then(r => r.region)") == "CH"
    page2, popup2, _ = check(browser, server + "/fair.html")
    assert popup2.input_value("#region") == "CH"
    for p in (page, popup, page2, popup2):
        p.close()
    sw.evaluate("chrome.storage.local.remove('region')")


@pytest.mark.parametrize("tz,code", [("Europe/London", "UK"), ("Europe/Paris", "EU"), ("Europe/Zurich", "CH"), ("America/Los_Angeles", "US_CA"),
                                     ("America/New_York", "US"), ("Asia/Singapore", "SG"), ("Asia/Kuala_Lumpur", "MY"), ("Asia/Jakarta", "ID"), ("Asia/Tokyo", "OTHER")])
def test_the_time_zone_suggestion(tz, code):
    import subprocess
    js = (ROOT / "rules.js").read_text()
    out = subprocess.run(["node", "-e", js + f"\nprocess.stdout.write(selutGuessRegion('{tz}'))"], capture_output=True, text=True)
    assert out.stdout == code


def test_elsewhere_invites_a_choice_instead_of_saying_all_is_well(server, browser):
    page, popup, _ = check(browser, server + "/sludgy.html")
    choose(popup, "OTHER")
    assert "Choose a region above" in rules(popup) and "Nothing here stands out" not in rules(popup)
    page.close(); popup.close()


def test_a_german_banner_is_read(server, browser):
    page, popup, r = check(browser, server + "/german.html")
    assert "You can refuse on the first screen" in r["checks"] and r["level"] == "Clear water"
    page.close(); popup.close()


@pytest.mark.parametrize("name", ["unknown-language", "protected-frame"])
def test_an_unreadable_banner_is_never_accused(server, browser, name):
    page, popup, r = check(browser, server + f"/{name}.html")
    assert r["level"] == "Not enough to judge" and r["score"] is None
    assert "The banner’s buttons could not be read" in r["checks"]
    assert "No way to refuse on the first screen" not in r["checks"] and "Only accepting is offered prominently" not in r["checks"]
    for code in ("EU", "CH"):
        choose(popup, code)
        assert "could not be read" in rules(popup) and "Refusing is not offered" not in rules(popup) and "no clear way to refuse" not in rules(popup)
    with popup.expect_download() as d:
        popup.click("#save-pdf")
    data = Path(d.value.path()).read_bytes()
    assert b"Not enough to judge" in data and b"null" not in data
    page.close(); popup.close()


def test_a_banner_in_a_closed_shadow_root_is_read_and_counted(server, browser):
    page, popup, r = check(browser, server + "/closed-shadow.html")
    assert "You can refuse on the first screen" in r["checks"]
    popup.click("[data-mode=refuse]")
    page.wait_for_timeout(1500)
    assert page.query_selector("[data-selut]"), "counting must not stop while the banner is still showing"
    page.mouse.click(*page.evaluate("window.refuseAt()"))
    page.wait_for_timeout(1800)
    assert browser[1].evaluate("chrome.storage.local.get('results').then(r => r.results['127.0.0.1'].refuse.clicks)") == 1
    page.close(); popup.close()


def test_a_cookie_set_as_the_banner_opens_is_still_a_first_visit(server, browser):
    page, popup, r = check(browser, server + "/onetrust.html")
    assert "First visit" in popup.inner_text(".visit-note")
    page.close(); popup.close()


def test_counting_goes_on_when_a_second_screen_replaces_the_first(server, browser):
    page, popup, _ = check(browser, server + "/onetrust.html")
    popup.click("[data-mode=refuse]")
    page.wait_for_timeout(300)
    page.click("#manage"); page.wait_for_timeout(1800); page.click("#rej")
    page.wait_for_timeout(1800)
    assert browser[1].evaluate("chrome.storage.local.get('results').then(r => r.results['127.0.0.1'].refuse.clicks)") == 2
    page.close(); popup.close()


def test_zero_clicks_are_not_saved(server, browser):
    page, popup, _ = check(browser, server + "/protected-frame.html")
    browser[1].evaluate("chrome.storage.local.remove('results')")
    popup.click("[data-mode=refuse]")
    page.wait_for_timeout(300)
    page.evaluate("document.querySelector('iframe').remove()")
    page.wait_for_timeout(1800)
    assert browser[1].evaluate("chrome.storage.local.get('results').then(r => r.results || null)") is None
    page.close(); popup.close()


@pytest.mark.parametrize("kind,labels", [
    ("reject", ["Reject all", "Do not consent", "Accept only necessary", "Accept essential cookies", "Necessary cookies only", "Don’t accept", "Tolak semua",
                "Tout refuser", "Continuer sans accepter", "Alle ablehnen", "Nur notwendige Cookies", "Weiter ohne Einwilligung", "Rechazar todo",
                "Solo necesarias", "Rifiuta tutto", "Continua senza accettare", "Alles weigeren", "Alleen noodzakelijke cookies", "Rejeitar tudo",
                "Apenas necessários", "Odrzuć wszystkie", "Tylko niezbędne", "Nie zgadzam się"]),
    ("accept", ["Accept all", "Consent", "I agree", "Accept necessary cookies and analytics", "Terima semua", "Tout accepter", "J’accepte", "Alle akzeptieren",
                "Aceptar todo", "Accetta tutti", "Alles accepteren", "Aceitar tudo", "Akceptuję wszystkie", "Zgadzam się"]),
    ("settings", ["Manage options", "Allow selection", "Consent preferences", "Paramétrer", "Einstellungen", "Auswahl erlauben", "Configurar", "Personalizza",
                  "Instellingen", "Definições", "Ustawienia", "Więcej"]),
    ("other", ["Privacy policy", "Close", "Datenschutzerklärung", "Subscribe", "Booking", "Elutasítom"])])
def test_button_words(kind, labels):
    import subprocess
    js = (ROOT / "analyser.js").read_text() + """
      var W = SELUT_WORDS;
      console.log(JSON.stringify(JSON.parse(process.argv[1]).map(l => W.reject.test(l) ? 'reject' : W.settings.test(l) ? 'settings' : W.accept.test(l) ? 'accept' : 'other')))"""
    out = json.loads(subprocess.run(["node", "-e", js, json.dumps(labels)], capture_output=True, text=True, check=True).stdout)
    assert {l: k for l, k in zip(labels, out) if k != kind} == {}


BANNER = '<!doctype html><html lang="en"><meta charset="utf-8"><title>x</title><body><p>hi</p><div role="dialog" style="position:fixed;bottom:0;left:0;right:0;background:#fff;z-index:9;padding:20px;max-height:120px;overflow:auto">We use cookies. %s</div>%s'
SIZE = "width:150px;height:44px;border:0;"


def button(text, style="background:#eee;color:#111;", extra=""):
    return f'<button style="{SIZE}{style}" {extra}>{text}</button>'


ACCEPT = button("Accept all")


def made(browser, server, buttons, after="", name="made.html"):
    """Opens a page made for one test, at the local test address."""
    ctx = browser[0]
    ctx.route(f"**/{name}", lambda r: r.fulfill(status=200, content_type="text/html", body=BANNER % (buttons, after)))
    try:
        return check(browser, f"{server}/{name}")
    finally:
        ctx.unroute(f"**/{name}")


@pytest.mark.parametrize("refuse, reason", [
    (button("Reject all", "background:#fff;color:#ddd;"), "contrast of 1.4 to 1"),
    (button("Reject all", "background:#eee;position:fixed;left:-5000px;"), "placed off the screen"),
    ('<span style="opacity:0">' + button("Reject all") + "</span>", "too faint to see"),
    (button("Reject all", extra="disabled"), "switched off"),
    ('<span style="position:relative;display:inline-block">' + button("Reject all") + '<i style="position:absolute;inset:0;background:#fff"></i></span>', "something else covers it"),
    (f'<a href="/p" style="display:inline-block;background:#eee;{SIZE}">How to reject cookies</a>', "no button to refuse"),
])
def test_a_refuse_button_people_cannot_use_is_not_equal(server, browser, refuse, reason):
    page, popup, r = made(browser, server, ACCEPT + refuse)
    assert r["score"] < 100 and "Accept and refuse look equally important" not in r["checks"] and reason in popup.inner_text(".checks"), popup.inner_text(".checks")
    page.close(); popup.close()


def test_equal_readable_buttons_are_still_equal_and_scrolling_is_described(server, browser):
    page, popup, r = made(browser, server, button("Accept all", "background:#075;color:#fff;") + button("Reject all", "background:#075;color:#fff;"))
    assert r["score"] == 100 and "Accept and refuse look equally important" in r["checks"]
    page.close(); popup.close()
    page, popup, r = made(browser, server, ACCEPT + '<div style="height:300px"></div>' + button("Reject all"))
    assert "You can refuse on the first screen" in r["checks"] and "You must scroll to reach it" in popup.inner_text(".checks")
    page.close(); popup.close()


def test_a_script_held_back_until_consent_is_not_a_running_tracker(server, browser):
    held = '<script type="text/plain" src="https://connect.facebook.net/x.js"></script>'
    page, popup, r = made(browser, server, ACCEPT + button("Reject all"), held)
    assert r["score"] == 100 and "not seen loading: Meta (Facebook) Pixel" in popup.inner_text(".checks")
    page.close(); popup.close()
    page, popup, r = made(browser, server, ACCEPT + button("Reject all"), held.replace(' type="text/plain"', ""))
    assert "1 tracker running before you chose" in r["checks"]
    page.close(); popup.close()


def test_a_full_file_list_never_gives_a_clean_result(server, browser):
    many = "<script>for (let i = 0; i < 260; i++) new Image().src = '/p.png?' + i</script>"
    page, popup, r = made(browser, server, ACCEPT + button("Reject all"), many)
    popup.close(); page.wait_for_timeout(1500)
    sw = browser[1]; popup = browser[0].new_page()
    tab = sw.evaluate("u => chrome.tabs.query({}).then(t => t.find(x => x.url === u).id)", page.url)
    popup.goto(f"chrome-extension://{browser[2]}/popup.html?tab={tab}"); popup.wait_for_selector(".level")
    assert popup.inner_text(".level") == "Not enough to judge", popup.inner_text(".checks") + str(sw.evaluate("chrome.storage.local.get()"))
    assert "too many files to be sure" in popup.inner_text(".checks") and not popup.is_visible(".score")
    page.close(); popup.close()


def test_only_clicks_on_the_banner_are_counted_and_old_counts_are_not_scored(server, browser):
    sw = browser[1]; sw.evaluate("chrome.storage.local.clear()")
    page, popup, _ = made(browser, server, ACCEPT + button("Reject all", extra='onclick="this.parentNode.remove()"'), '<button id="other">Unrelated</button>')
    popup.click("[data-mode=refuse]"); page.wait_for_timeout(300)
    for _ in range(3):
        page.click("#other")
    page.click("text=Reject all"); page.wait_for_timeout(1800)
    saved = sw.evaluate("chrome.storage.local.get('results')")["results"]["127.0.0.1"]
    assert saved["refuse"]["clicks"] == 1
    page.close(); popup.close() if not popup.is_closed() else None
    old = {"clicks": 1, "seconds": 1, "at": "2020-01-02T00:00:00.000Z"}
    sw.evaluate("r => chrome.storage.local.set({ results: { '127.0.0.1': r } })", {"refuse": old, "accept": old})
    page, popup, r = made(browser, server, ACCEPT + button("Reject all"))
    assert "Clicks not counted yet" in r["checks"] and "Counted on 2020-01-02" in popup.inner_text(".bars")
    sw.evaluate("chrome.storage.local.clear()"); page.close(); popup.close()


@pytest.mark.parametrize("honest", [True, False])
def test_before_and_after_finds_tracking_after_a_refusal(server, browser, honest, tmp_path):
    """A site that stops tracking when refused, and one that does not."""
    ctx, sw, ext_id = browser; sw.evaluate("chrome.storage.local.clear()"); name = "visits.html"
    load = "const s = document.createElement('script'); s.src = 'https://connect.facebook.net/x.js'; document.head.append(s);"
    script = ("<script>const said = document.cookie.match(/cookie_consent=(\\w+)/)?.[1]; const box = document.querySelector('[role=dialog]'); if (said) box.remove();"
              f"if (said === 'yes' || (said === 'no' && {str(not honest).lower()})) {{ {load} }} function say(x) {{ document.cookie = 'cookie_consent=' + x; box.remove(); }}</script>")
    body = BANNER % (button("Accept all", extra="onclick=\"say('yes')\"") + button("Reject all", extra="onclick=\"say('no')\""), script)
    ctx.route(f"**/{name}", lambda r: r.fulfill(status=200, content_type="text/html", body=body))
    ctx.clear_cookies(); page = ctx.new_page(); page.goto(f"{server}/{name}")

    def save(stage):
        tab = sw.evaluate("u => chrome.tabs.query({}).then(t => Math.max(...t.filter(x => x.url === u).map(x => x.id)))", page.url)
        popup = ctx.new_page(); popup.goto(f"chrome-extension://{ext_id}/popup.html?tab={tab}"); popup.wait_for_selector(".level")
        popup.click(f"[data-stage={stage}]"); popup.wait_for_timeout(300); return popup

    save("before").close()
    p = save("refuse"); assert "still asking" in p.inner_text(".visits-note"); p.close()
    page.click("text=Reject all")
    p = save("refuse"); assert "Reload the page first" in p.inner_text(".visits-note"); p.close()
    page.reload(); page.wait_for_timeout(400); p = save("refuse")
    assert ("No tracker on our list was seen after refusing" if honest else "Still seen after refusing: Meta (Facebook) Pixel") in p.inner_text(".visits-verdict"); p.close()
    p = save("before"); assert "private window" in p.inner_text(".visits-note"); p.close()
    ctx.clear_cookies(); page.reload(); page.click("text=Accept all"); page.reload(); page.wait_for_timeout(400); p = save("accept")
    assert "1: Meta (Facebook) Pixel" in p.inner_text(".visits-table")
    with p.expect_download() as d:
        p.click("#save")
    report = json.loads(Path(d.value.path()).read_text())
    assert report["comparison"]["status"] == ("clear" if honest else "sludge") and set(report["visits"]) == {"before", "refuse", "accept"} and "=" not in "".join(report["visits"]["accept"]["cookies"])
    with p.expect_download() as d:
        p.click("#save-pdf")
    assert Path(d.value.path()).read_bytes().startswith(b"%PDF")
    for s in ("light", "dark"):
        p.emulate_media(color_scheme=s); p.set_viewport_size({"width": 380, "height": 900}); p.screenshot(path=str(tmp_path / f"{s}.png"), full_page=True)
    p.close(); page.close(); ctx.unroute(f"**/{name}"); sw.evaluate("chrome.storage.local.clear()")
