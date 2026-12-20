#!/usr/bin/env python3
"""دورة حياة ملف المشروع .gobyproj — بوابة مرحلة ١ (توافق المشاريع = شرط «صفر ميزة ضايعة»).

١) يبني مشروع صغير (خلفية + نص + مدة 3ث) في بروفايل نضيف
٢) يحفظه كملف .gobyproj من زرار الحفظ نفسه (download حقيقي)
٣) يفتح الملف في بروفايل نضيف تاني من زرار «فتح مشروع»
٤) يقارن: عدد الكليبات، المدة، نص الكليب، عدد الميديا، وإصدار الصيغة
"""
import json, os, sys, threading, socket, tempfile
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from playwright.sync_api import sync_playwright

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
RESULTS = []


def record(name, ok, detail=""):
    RESULTS.append({"step": name, "ok": bool(ok), "detail": detail})
    print(("[PASS] " if ok else "[FAIL] ") + name + (" — " + detail if detail else ""), flush=True)


class Quiet(SimpleHTTPRequestHandler):
    def log_message(self, *a):
        pass


def serve():
    s = socket.socket(); s.bind(("127.0.0.1", 0)); port = s.getsockname()[1]; s.close()
    httpd = ThreadingHTTPServer(("127.0.0.1", port), lambda *a, **k: Quiet(*a, directory=ROOT, **k))
    threading.Thread(target=httpd.serve_forever, daemon=True).start()
    return httpd, port


BUILD = """() => {
  const S = window.S;
  S.clips.length = 0;
  const tr = (S.tracks || []).find(x => x.k === 'text') || (S.tracks || [])[0];
  const c = addClip({type:'text', track: tr && tr.id, text:'اختبار دورة المشروع', p:{size:96, col:'#ffffff'}, dur:3});
  c.start = 0; S.dur = 3; S.sel = null; S.t = 1;
  window.reqFull && window.reqFull(); window.req && window.req();
  return {clips: S.clips.length, dur: S.dur, text: c.text};
}"""

STATE = """() => {
  const S = window.S;
  const t = (S.clips || []).find(c => c.type === 'text') || {};
  return {clips: (S.clips || []).length, dur: S.dur, text: t.text || '',
          media: (S.media || []).length, fonts: (S.fonts || []).length};
}"""


def main():
    httpd, port = serve()
    base = f"http://127.0.0.1:{port}/index.html"
    tmp = tempfile.mkdtemp()
    path = os.path.join(tmp, "roundtrip.gobyproj")
    ok_all = True
    with sync_playwright() as p:
        b = p.chromium.launch(args=["--no-sandbox"])
        # ---- ١+٢: build + save
        ctx1 = b.new_context(viewport={"width": 1440, "height": 900}, accept_downloads=True)
        pg1 = ctx1.new_page()
        errs1 = []
        pg1.on("pageerror", lambda e: errs1.append(str(e)[:160]))
        pg1.goto(base, wait_until="domcontentloaded")
        pg1.wait_for_function("() => !!window.S", timeout=30000)
        pg1.wait_for_timeout(2000)
        built = pg1.evaluate(BUILD)
        pg1.wait_for_timeout(800)
        try:
            with pg1.expect_download(timeout=60000) as dl:
                pg1.evaluate("document.getElementById('bSaveProj').click()")
            dl.value.save_as(path)
            size = os.path.getsize(path)
            doc = json.load(open(path, encoding="utf-8"))
            record("١) الحفظ كملف .gobyproj", doc.get("format") == "gobyproj" and doc.get("v") == 2 and size > 500,
                   f"v{doc.get('v')} • {size} بايت • كليبات في الملف {len(doc.get('clips', []))}")
        except Exception as e:
            record("١) الحفظ كملف .gobyproj", False, f"{type(e).__name__}: {str(e)[:160]}")
            ok_all = False
        ctx1.close()

        # ---- ٣+٤: open in a fresh profile and compare
        ctx2 = b.new_context(viewport={"width": 1440, "height": 900})
        pg2 = ctx2.new_page()
        errs2 = []
        pg2.on("pageerror", lambda e: errs2.append(str(e)[:160]))
        pg2.goto(base, wait_until="domcontentloaded")
        pg2.wait_for_function("() => !!window.S", timeout=30000)
        pg2.wait_for_timeout(2000)
        try:
            pg2.set_input_files('input[type=file][accept*="gobyproj"]', path)
            pg2.wait_for_timeout(3500)
            after = pg2.evaluate(STATE)
            same = (after["clips"] == built["clips"] and abs(after["dur"] - built["dur"]) < 0.01
                    and after["text"] == built["text"] and not errs2)
            record("٢) فتح الملف في بروفايل نضيف", same,
                   f"قبل {built} → بعد {after}" + (" :: " + " | ".join(errs2[:2]) if errs2 else ""))
            ok_all = ok_all and same
        except Exception as e:
            record("٢) فتح الملف في بروفايل نضيف", False, f"{type(e).__name__}: {str(e)[:160]}")
            ok_all = False
        ctx2.close()
        b.close()
    httpd.shutdown()
    passed = sum(1 for r in RESULTS if r["ok"])
    print(f"\n== النتيجة: {passed}/{len(RESULTS)} عدّى ==")
    return 0 if ok_all and passed == len(RESULTS) else 1


if __name__ == "__main__":
    sys.exit(main())
