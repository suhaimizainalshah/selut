"""Checks the Chrome Web Store kit, so an upload is never rejected for a wrong size, a long summary or a stray file."""
import json, subprocess, zipfile
from pathlib import Path
import pytest
from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
A = ROOT / "store-assets"


@pytest.mark.parametrize("name,size", [("store-icon-128.png", (128, 128)), ("small-promo-440x280.png", (440, 280)), ("marquee-1400x560.png", (1400, 560)),
                                       ("screenshot-1-deep-sludge.png", (1280, 800)), ("screenshot-2-rules.png", (1280, 800)),
                                       ("screenshot-3-count-the-clicks.png", (1280, 800)), ("screenshot-4-clear-water.png", (1280, 800))])
def test_every_image_is_the_size_the_store_requires(name, size):
    im = Image.open(A / name)
    assert im.size == size
    if name != "store-icon-128.png":
        assert im.mode == "RGB", "screenshots and promo tiles must have no transparency"


def test_the_summary_fits_the_store_limit():
    assert len(json.loads((ROOT / "manifest.json").read_text())["description"]) <= 132


def test_the_store_package_holds_only_the_extension():
    subprocess.run(["bash", str(ROOT / "scripts" / "build-store-zip.sh")], check=True, capture_output=True)
    version = json.loads((ROOT / "manifest.json").read_text())["version"]
    names = zipfile.ZipFile(ROOT / "dist" / f"selut-{version}-chrome-web-store.zip").namelist()
    assert "manifest.json" in names, "the manifest must be at the top level"
    assert not [n for n in names if n.startswith(("tests/", "store-assets/", "docs/", "dist/")) or n.endswith(".md")]
    for f in ("popup.html", "popup.js", "analyser.js", "rules.js", "scoring.js", "recorder.js", "trackers.js"):
        assert f in names


def test_the_privacy_policy_page_matches_the_promise():
    text = (ROOT / "docs" / "privacy.html").read_text()
    assert "makes no network requests" in text and "never their values" in text
