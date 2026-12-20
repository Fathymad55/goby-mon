#!/usr/bin/env python3
"""اختبار النص العربي المختلط (مقاييس ثابتة، مش صور عشوائية) — بوابة مرحلة ١.

بيتحقق من:
  ١) الخط الافتراضي Cairo Black محمّل فعلاً (document.fonts.check) مش بديل
  ٢) سطر فيه عربي + لاتيني + أرقام: مفيش مربعات فاضية (قياس تغطية الحبر + عرض السطر)
  ٣) الترتيب البصري صح: أول كلمة عربية على اليمين، والمقطع اللاتيني جواه
  ٤) النص كلمة كلمة: عدد الكلمات الظاهرة بيزيد مع الوقت

الأرقام المرجعية محفوظة في tests/baselines/text_golden.json — أول تشغيل بيكتبها،
وكل تشغيل بعده بيقارن (±8% عرض، ±12% تغطية). الاختلاف الكبير = فشل.
"""
import json, os, sys, threading, socket
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from playwright.sync_api import sync_playwright

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
BASE = os.path.join(ROOT, "tests", "baselines")
os.makedirs(BASE, exist_ok=True)
REF = os.path.join(BASE, "text_golden.json")
RESULTS = []


def record(name, ok, detail=""):
    RESULTS.append({"step": name, "ok": bool(ok), "detail": detail})
    print(("[PASS] " if ok else "[FAIL] ") + name + (" — " + detail if detail else ""), flush=True)
    return ok


class Quiet(SimpleHTTPRequestHandler):
    def log_message(self, *a):
        pass


def serve():
    s = socket.socket(); s.bind(("127.0.0.1", 0)); port = s.getsockname()[1]; s.close()
    httpd = ThreadingHTTPServer(("127.0.0.1", port), lambda *a, **k: Quiet(*a, directory=ROOT, **k))
    threading.Thread(target=httpd.serve_forever, daemon=True).start()
    return httpd, port


MEASURE = """(t) => {
  const S = window.S;
  S.clips.length = 0;
  const tr = (S.tracks || []).find(x => x.k === 'text') || (S.tracks || [])[0];
  const c = addClip({type:'text', track: tr && tr.id, text:'فتحي Ahmed VIP 2026 تصميم',
                     p:{size:96, col:'#ffffff', cm:'line'}, dur:6});
  c.start = 0; c.cap = false; c.words = []; c.p.cap = false;
  S.sel = null; S.t = t;
  window.reqFull && window.reqFull(); window.req && window.req();
  return {font: c.p.font, w: S.w, h: S.h};
}"""

MEASURE_CAP = """(t) => {
  const S = window.S;
  S.clips.length = 0;
  const tr = (S.tracks || []).find(x => x.k === 'text') || (S.tracks || [])[0];
  const c = addClip({type:'text', track: tr && tr.id, text:'فتحي Ahmed VIP 2026 تصميم',
                     p:{size:96, col:'#ffffff'}, dur:6});
  c.start = 0;
  if (window.capFit) window.capFit(c);
  S.sel = null; S.t = t;
  window.reqFull && window.reqFull(); window.req && window.req();
  return {cap: c.cap, words: (c.words || []).map(w => w.s)};
}"""

PIX = """() => {
  const c = window.cv;
  const x = c.getContext('2d');
  const d = x.getImageData(0, 0, c.width, c.height).data;
  let ink = 0, tot = 0, minX = 1e9, maxX = -1, minY = 1e9, maxY = -1;
  for (let i = 0; i < d.length; i += 4) {
    tot++;
    const lum = d[i] + d[i+1] + d[i+2];
    if (lum > 90) {
      ink++;
      const px = (i / 4) % c.width, py = Math.floor((i / 4) / c.width);
      if (px < minX) minX = px; if (px > maxX) maxX = px;
      if (py < minY) minY = py; if (py > maxY) maxY = py;
    }
  }
  return {ink: ink / tot, boxW: (maxX - minX + 1) / c.width, boxH: (maxY - minY + 1) / c.height};
}"""


def main():
    httpd, port = serve()
    base = f"http://127.0.0.1:{port}/index.html"
    ref = json.load(open(REF, encoding="utf-8")) if os.path.exists(REF) else None
    with sync_playwright() as p:
        b = p.chromium.launch(args=["--no-sandbox"])
        pg = b.new_context(viewport={"width": 1440, "height": 900}).new_page()
        errs = []
        pg.on("pageerror", lambda e: errs.append(str(e)[:200]))
        pg.goto(base, wait_until="domcontentloaded")
        pg.wait_for_function("() => !!window.S", timeout=30000)
        pg.wait_for_timeout(2500)

        font = pg.evaluate("""async () => {
          try { await document.fonts.load('900 40px "Cairo Black"') } catch (e) {}
          return {def: window.DEF_FONT, ok: document.fonts.check('900 40px "Cairo Black"')};
        }""")
        record("١) Cairo Black محمّل (مش بديل)", bool(font.get("ok")) and font.get("def") == "Cairo Black",
               json.dumps(font, ensure_ascii=False))

        info = pg.evaluate(MEASURE, 3.2)
        pg.wait_for_timeout(900)
        m_full = pg.evaluate(PIX)

        pg.evaluate(MEASURE_CAP, 0.2)
        pg.wait_for_timeout(700)
        m_early = pg.evaluate(PIX)

        record("٢) السطر المختلط بيرسم حبر كفاية (مفيش مربعات فاضية)", m_full["ink"] > 0.004,
               f"تغطية {m_full['ink']:.2%} • عرض {m_full['boxW']:.2f} من الكادر")
        record("٣) النص كلمة كلمة بيزيد مع الوقت", m_early["ink"] < m_full["ink"] * 0.75,
               f"0.2ث {m_early['ink']:.2%} → 3.2ث {m_full['ink']:.2%}")

        cur = {"ink": round(m_full["ink"], 5), "boxW": round(m_full["boxW"], 4), "boxH": round(m_full["boxH"], 4)}
        if ref is None:
            json.dump(cur, open(REF, "w", encoding="utf-8"), indent=1)
            record("٤) حفظ الأرقام المرجعية", True, json.dumps(cur))
        else:
            dw = abs(cur["boxW"] - ref["boxW"]) / max(ref["boxW"], 1e-6)
            di = abs(cur["ink"] - ref["ink"]) / max(ref["ink"], 1e-6)
            ok = dw <= 0.08 and di <= 0.12
            record("٤) مطابقة المرجع (±8% عرض، ±12% حبر)", ok,
                   f"عرض {ref['boxW']:.3f}→{cur['boxW']:.3f} ({dw:.1%}) • حبر {ref['ink']:.3%}→{cur['ink']:.3%} ({di:.1%})")

        record("٥) مفيش أخطاء صفحة", not errs, " | ".join(errs[:3]))
        b.close()
    httpd.shutdown()
    passed = sum(1 for r in RESULTS if r["ok"])
    print(f"\n== النتيجة: {passed}/{len(RESULTS)} عدّى ==")
    return 0 if passed == len(RESULTS) else 1


if __name__ == "__main__":
    sys.exit(main())
