"""Chromium smoke tests for the optional Reddit app promotion, with no network."""
from pathlib import Path
import sys

from playwright.sync_api import sync_playwright


REPO = Path(__file__).resolve().parent
source = Path(sys.argv[1] if len(sys.argv) > 1 else REPO / "reddit-thread-summary.user.js").read_text()
start = source.index("  function installMobileAppPromoDismissal() {")
end = source.index("  if (typeof document === 'undefined') return;\n  if (window.top", start)
script = source[start:end] + "\ninstallMobileAppPromoDismissal();"
url = "https://www.reddit.com/"


with sync_playwright() as pw:
    browser = pw.chromium.launch()
    context = browser.new_context(
        viewport={"width": 390, "height": 844},
        is_mobile=True,
        has_touch=True,
        device_scale_factor=2,
    )
    context.route("**/*", lambda r: r.fulfill(
        content_type="text/html",
        body='''<meta name="viewport" content="width=device-width,initial-scale=1">
        <style>body {min-height:260vh} button {min-height:35px}</style>
        <button id="page-action" onclick="++window.pageClicks">Page action</button>
        <div id="unrelated" role="dialog"><h2>View in Reddit App</h2>
          <button onclick="++window.unrelated" aria-label="Close">×</button>
        </div>
        <faceplate-bottom-sheet id="app-upsell-blocking-bottom-sheet-direct">
          <h2>View in Reddit App</h2><button onclick="++window.unrelated">X</button>
          <button onclick="++window.opened">Open</button>
        </faceplate-bottom-sheet>
        <faceplate-portal></faceplate-portal>
        <script>
        window.nativeCloses = window.opened = window.unrelated = window.pageClicks = 0;
        window.popNative = window.popCss = window.popDialog = null;
        </script>''',
    ))
    page = context.new_page()
    page.on("pageerror", lambda err: print(f"Fixture page error: {err}"))
    page.add_init_script(script)
    page.goto(url)

    def check_touch_navigation():
        page.locator("#page-action").tap()
        # Use actual touch events, not page.evaluate(scrollTo), so a lingering
        # full-screen backdrop or scroll lock also fails this smoke test.
        cdp = context.new_cdp_session(page)
        cdp.send("Input.dispatchTouchEvent", {"type": "touchStart", "touchPoints": [{"x": 170, "y": 690}]})
        for y in (650, 590, 525, 460, 385, 300):
            cdp.send("Input.dispatchTouchEvent", {"type": "touchMove", "touchPoints": [{"x": 170, "y": y}]})
        cdp.send("Input.dispatchTouchEvent", {"type": "touchEnd", "touchPoints": []})
        page.wait_for_function("window.scrollY > 30")
        page.evaluate("window.scrollTo(0,0)")
        page.wait_for_function("window.scrollY === 0")
        cdp.detach()

    # A grouped title and SVG-only X inside a late-hydrating shadow portal,
    # exactly the narrow structure that v1.1.98 missed.
    page.evaluate("""() => {
        const portal = document.querySelector('faceplate-portal').attachShadow({mode:'open'});
        const root = document.createElement('div');
        root.className = 'configured-xpromo-bottom-sheet-v2';
        root.innerHTML = '<h2>View in <strong>Reddit App</strong></h2>' +
          '<button id="x"><svg icon-name="close-outline" width="14" height="14"></svg></button>' +
          '<button id="app">Open</button>';
        root.querySelector('#x').onclick = () => {
          ++window.nativeCloses;
          root.hidden = true;
          document.body.style.overflow = '';
        };
        root.querySelector('#app').onclick = () => ++window.opened;
        document.body.style.overflow = 'hidden';
        portal.append(root);
        window.popNative = root;
    }""")
    page.wait_for_function("window.nativeCloses === 1 && window.popNative.hidden", timeout=3000)
    assert page.evaluate("document.body.style.overflow") == ""
    page.evaluate("window.popNative.hidden = false")
    page.wait_for_function("window.nativeCloses === 2 && window.popNative.hidden")

    # If a site handler ignores synthetic clicks, close only the app sheet's
    # real dialog so the browser itself removes the top-layer backdrop/inertness.
    page.evaluate("""() => {
        const shell = document.createElement('faceplate-bottom-sheet');
        shell.id = 'xpromo-bottom-sheet';
        const shadow = shell.attachShadow({mode:'open'});
        shadow.innerHTML = '<dialog style="position:fixed;bottom:0;padding:12px">' +
          '<h2>View <span>in Reddit App</span></h2>' +
          '<button id="x"><svg width="14" height="14"><use href="#close-outline"></use></svg></button>' +
          '<button id="app">Open</button></dialog>';
        const dialog = shadow.querySelector('dialog');
        dialog.querySelector('#x').onclick = ev => { if (ev.isTrusted) dialog.close(); };
        dialog.querySelector('#app').onclick = () => ++window.opened;
        document.body.append(shell);
        dialog.showModal();
        window.popDialog = dialog;
    }""")
    page.wait_for_function("!window.popDialog.open && !window.popDialog.matches(':modal')")
    check_touch_navigation()
    assert page.evaluate("window.pageClicks") == 1

    # Non-dialog variant with its own scrim and an unimplemented icon control:
    # fallback hides only that recognized promo host, not another same-title dialog.
    page.evaluate("""() => {
        const root = document.createElement('xpromo-bottom-bar');
        root.innerHTML = '<div style="position:fixed;inset:0;background:#0008"></div>' +
          '<div style="position:fixed;bottom:0"><h2>View in Reddit App</h2>' +
          '<button slot="close-button">✕</button><button id="app">Open</button></div>';
        root.querySelector('#app').onclick = () => ++window.opened;
        document.body.append(root);
        window.popCss = root;
    }""")
    page.wait_for_function("getComputedStyle(window.popCss).display === 'none'")
    check_touch_navigation()
    assert page.evaluate("window.pageClicks") == 2
    assert page.locator("#unrelated").is_visible()
    assert page.locator("#app-upsell-blocking-bottom-sheet-direct").is_visible()
    assert page.evaluate("window.opened") == 0
    assert page.evaluate("window.unrelated") == 0
    print("PASS: mobile viewport, SVG dismissal, late shadow portal, reused X, native modal, scoped CSS fallback and usable touch scrolling.")
    browser.close()
