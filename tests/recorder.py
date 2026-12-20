#!/usr/bin/env python3
"""اختبار مسجّل الشاشة/الكاميرا — يسجّل بكاميرا وهمية ويتأكد إن الملف دخل التايم لاين."""
import json, os, sys, threading, socket, tempfile
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from playwright.sync_api import sync_playwright

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
RESULTS = []


def record(n, ok, d=""):
    RESULTS.append({"step": n, "ok": bool(ok), "detail": d})
    print(("[PASS] " if ok else "[FAIL] ") + n + (" — " + d if d else ""), flush=True)


class Quiet(SimpleHTTPRequestHandler):
    def log_message(self, *a):
        pass


def serve():
    s = socket.socket(); s.bind(("127.0.0.1", 0)); p = s.getsockname()[1]; s.close()
    h = ThreadingHTTPServer(("127.0.0.1", p), lambda *a, **k: Quiet(*a, directory=ROOT, **k))
    threading.Thread(target=h.serve_forever, daemon=True).start()
    return h, p


def main():
    h, port = serve()
    with sync_playwright() as pw:
        b = pw.chromium.launch(args=[
            "--no-sandbox",
            "--use-fake-ui-for-media-stream",
            "--use-fake-device-for-media-stream",
            "--auto-select-desktop-capture-source=Entire screen",
            "--autoplay-policy=no-user-gesture-required",
        ])
        ctx = b.new_context(viewport={"width": 1440, "height": 900}, permissions=["camera", "microphone"])
        pg = ctx.new_page()
        errs = []
        pg.on("pageerror", lambda e: errs.append(str(e)[:200]))
        pg.goto(f"http://127.0.0.1:{port}/index.html", wait_until="domcontentloaded")
        pg.wait_for_function("() => !!window.S", timeout=30000)
        pg.wait_for_timeout(2000)

        ok_mount = pg.evaluate("() => !!document.getElementById('bRec')")
        record("١) زرار التسجيل موجود في الشريط", ok_mount)

        pg.evaluate("() => document.getElementById('bRec').click()")
        pg.wait_for_timeout(300)
        vis = pg.evaluate("() => { const p=document.getElementById('recP'); return p && getComputedStyle(p).display!=='none' }")
        record("٢) لوحة التسجيل بتفتح", bool(vis))

        # كاميرا + بدون عدّ تنازلي
        pg.evaluate("""() => {
          const s=document.getElementById('recSrc'); s.value='cam'; s.dispatchEvent(new Event('change'));
          const c=document.getElementById('recCd'); c.checked=false;
        }""")
        pg.evaluate("() => document.getElementById('recGo').click()")
        pg.wait_for_timeout(3500)
        state = pg.evaluate("() => ({on: window.REC && REC.on, st: (document.getElementById('recSt')||{}).textContent})")
        record("٣) التسجيل بدأ فعلاً", bool(state.get("on")), json.dumps(state, ensure_ascii=False))

        pg.evaluate("() => document.getElementById('recGo').click()")
        pg.wait_for_timeout(4000)
        res = pg.evaluate("""() => {
          const S = window.S;
          const m = (S.media||[]).find(x=>x.recorded);
          const c = (S.clips||[]).filter(x=>x.type==='media').pop();
          return {media: !!m, name: m&&m.name, dur: m&&m.dur, clip: !!c, clipDur: c&&c.dur,
                  size: m&&m.size, st: (document.getElementById('recSt')||{}).textContent};
        }""")
        ok = res["media"] and res["clip"] and 1.0 <= (res["dur"] or 0) <= 8.0 and not errs
        record("٤) التسجيل دخل المكتبة والتايم لاين بمدة حقيقية", ok,
               json.dumps(res, ensure_ascii=False) + (" :: " + " | ".join(errs[:2]) if errs else ""))
        pg.screenshot(path=os.path.join(ROOT, "tests", ".tmp", "recorder.png"))
        b.close()
    h.shutdown()
    passed = sum(1 for r in RESULTS if r["ok"])
    print(f"\n== النتيجة: {passed}/{len(RESULTS)} عدّى ==")
    return 0 if passed == len(RESULTS) else 1


if __name__ == "__main__":
    sys.exit(main())
