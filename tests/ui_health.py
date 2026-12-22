#!/usr/bin/env python3
"""اختبار صحة الواجهة — Goby mon.

بيغطي أعطال ظهرت في تدقيق ٢٢ ديسمبر ٢٠٢٦ على كروم headless:

  ١) M4A: كروم على الكمبيوتر مش بيدعم ترميز AAC. قبل الإصلاح كانت نافذة التصدير
     تفضل على «تجهيز الصوت…» للأبد من غير رسالة. المطلوب: رسالة واضحة في النافذة.
  ٢) حزمة المؤثرات الشفافة: مسارات الـCDN بترجع 404، والملفات موجودة محليًا في
     assets/fxpack. المطلوب: الصور المصغّرة تتحمّل من البديل المحلي، والـCDN يتعلّم
     إنه واقع عشان ما نعملش مئات الطلبات الفاشلة كل مرة.
  ٣) مفيش أخطاء صفحة أثناء فتح اللوحات والتبويبات.

التشغيل: python3 tests/ui_health.py
"""
import json
import os
import socket
import sys
import threading
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
TMP = os.path.join(ROOT, "tests", ".tmp")
RESULTS = []
CURRENT = {"step": "البداية"}


def record(name, ok, detail=""):
    RESULTS.append({"step": name, "ok": bool(ok), "detail": detail})
    print(f"[{'PASS' if ok else 'FAIL'}] {name}" + (f" — {detail}" if detail else ""), flush=True)
    return ok


def free_port():
    s = socket.socket()
    s.bind(("127.0.0.1", 0))
    p = s.getsockname()[1]
    s.close()
    return p


class Quiet(SimpleHTTPRequestHandler):
    def log_message(self, *a):
        pass


def serve():
    port = free_port()
    httpd = ThreadingHTTPServer(("127.0.0.1", port), lambda *a, **k: Quiet(*a, directory=ROOT, **k))
    threading.Thread(target=httpd.serve_forever, daemon=True).start()
    return httpd, port


M4A_JS = r"""
async () => {
  if (!window.EXPUI || !EXPUI.el || EXPUI.el.classList.contains('hide')) expDialog();
  const k = document.getElementById('exKind');
  k.value = 'm4a'; k.dispatchEvent(new Event('change'));
  window.__lastExport = null;
  document.getElementById('exGo').click();
  for (let i = 0; i < 40; i++) {
    await new Promise(r => setTimeout(r, 250));
    const err = document.getElementById('exErr');
    const shown = err && err.style.display !== 'none' && !err.classList.contains('hide');
    if (shown || window.__lastExport) break;
  }
  const err = document.getElementById('exErr');
  return {
    errShown: !!(err && err.style.display !== 'none' && !err.classList.contains('hide')),
    errText: (document.getElementById('exErrTxt') || {}).textContent || '',
    status: (document.getElementById('exSt') || {}).textContent || '',
    aac: window.__aacOK === undefined ? null : window.__aacOK
  };
}
"""

FX_JS = r"""
async () => {
  // نمسح الذاكرة عشان نجرّب سيناريو أول تشغيل
  try { localStorage.removeItem('goby.fxpack.cdn.dead') } catch (e) {}
  const tabs = [...document.querySelectorAll('#tabs button')];
  // تاب حزمة المؤثرات الشفافة عنوانه «مؤثرات» بالظبط (مش «عناصر ومؤثرات» ولا «مؤثرات VFX»)
  const vfx = tabs.find(b => b.textContent.trim() === 'مؤثرات');
  if (!vfx) throw new Error('تاب «مؤثرات» مش موجود');
  vfx.click();
  await new Promise(r => setTimeout(r, 9000));
  const L = window.FXPACK || [];
  const TH = window.__TH || {};
  let loaded = 0, sample = null;
  for (const it of L) {
    const im = TH[it.thumb];
    if (im && im.complete && im.naturalWidth) { loaded++; if (!sample) sample = im.src; }
  }
  return {
    items: L.length,
    thumbsLoaded: loaded,
    sample: sample ? sample.slice(-60) : null,
    alt: !!(window.FXPACK_ALT && Object.keys(window.FXPACK_ALT).length),
    cdnMarkedDead: (() => { try { return +localStorage.getItem('goby.fxpack.cdn.dead') > 0 } catch (e) { return false } })()
  };
}
"""


def main():
    from playwright.sync_api import sync_playwright

    os.makedirs(TMP, exist_ok=True)
    httpd, port = serve()
    base = f"http://127.0.0.1:{port}/index.html"
    with sync_playwright() as p:
        browser = p.chromium.launch(headless=True, args=[
            "--use-gl=swiftshader", "--enable-unsafe-swiftshader", "--disable-dev-shm-usage",
            "--autoplay-policy=no-user-gesture-required",
        ])
        page = browser.new_context(viewport={"width": 1440, "height": 900}, accept_downloads=True).new_page()
        page.set_default_timeout(60000)
        errs = []
        page.on("pageerror", lambda e: errs.append(str(e)[:200]))
        try:
            page.goto(base, wait_until="domcontentloaded")
            page.wait_for_function("() => !!window.S && !!window.expDialog", timeout=30000)
            page.wait_for_timeout(2500)
            page.evaluate("() => { S.w = 640; S.h = 360; S.dur = Math.min(S.dur || 3, 2); }")

            CURRENT["step"] = "١) M4A"
            m = page.evaluate(M4A_JS)
            ok1 = (m["errShown"] and "AAC" in (m["errText"] or "")) or bool(m.get("aac"))
            record("١) M4A: رسالة واضحة (أو ترميز مدعوم فعلاً) بدل الوقوف على «تجهيز الصوت…»", ok1,
                   f"AAC={m.get('aac')} • خطأ ظاهر={m['errShown']} • الحالة={m['status'][:40]}")

            CURRENT["step"] = "٢) حزمة المؤثرات"
            fx = page.evaluate(FX_JS)
            ok2 = fx["items"] > 0 and fx["thumbsLoaded"] >= max(1, int(fx["items"] * 0.5))
            record("٢أ) صور المؤثرات اتحمّلت بالبديل المحلي", ok2,
                   f"تحمّل {fx['thumbsLoaded']}/{fx['items']} • نموذج: {fx['sample']}")
            record("٢ب) الـCDN اتعلّم إنه واقع (مفيش مئات الطلبات الفاشلة كل مرة)", fx["cdnMarkedDead"],
                   json.dumps({"alt": fx["alt"], "dead": fx["cdnMarkedDead"]}, ensure_ascii=False))

            CURRENT["step"] = "٣) المشاريع التجريبية"
            demo = page.evaluate("""async () => {
              const out = [];
              for (const p of (window.DEMOPROJ ? DEMOPROJ.list : [])) {
                const before = (window.S && S.clips || []).length;
                let req = null;
                const of = window.fetch;
                window.fetch = function (u) { req = String(u); return of.apply(this, arguments) };
                await DEMOPROJ.open(p);
                window.fetch = of;
                await new Promise(r => setTimeout(r, 900));
                const after = (window.S && S.clips || []).length;
                out.push({file: p.file, req: req, clips: after, changed: after !== before});
              }
              return out;
            }""")
            bad = [d for d in demo if d["clips"] == 0]
            record("٣) المشاريع التجريبية الثلاثة بتفتح (مفيش 404 على demo/*.gobyproj)", len(demo) >= 3 and not bad,
                   json.dumps(demo, ensure_ascii=False)[:220])

            CURRENT["step"] = "٤) أخطاء الصفحة"
            record("٤) مفيش أخطاء صفحة", not errs, " • ".join(errs[:3]))
        except Exception as e:
            record(f'فشل في {CURRENT["step"]}', False, f"{type(e).__name__}: {e}"[:300])
        finally:
            browser.close()
            httpd.shutdown()

    total = len(RESULTS)
    passed = sum(1 for r in RESULTS if r["ok"])
    failed = [r for r in RESULTS if not r["ok"]]
    print("\n== النتيجة: %d/%d عدّى ==" % (passed, total), flush=True)
    with open(os.path.join(TMP, "ui-health-report.json"), "w", encoding="utf-8") as f:
        json.dump({"total": total, "passed": passed, "results": RESULTS}, f, ensure_ascii=False, indent=1)
    if failed:
        print("فشل: " + "، ".join(r["step"] for r in failed), flush=True)
        return 1
    return 0


if __name__ == "__main__":
    sys.exit(main())
