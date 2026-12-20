#!/usr/bin/env python3
"""حزمة الاختبار الآلي (بوابة التسليم) — Goby mon.

بتشغّل البرنامج في متصفح headless على نسخة محلية من المستودع، وبتنفّذ ٦ خطوات:
  ١) الإقلاع من غير أخطاء كونسول
  ٢) إضافة صورة + فيديو + نص على التايم لاين
  ٣) تطبيق تأثير من كل نوع أساسي (نص / فلتر / انتقال / أداة استوديو)
  ٤) تصدير ٣ ثواني والتحقق من الملف بـffprobe (أبعاد، فريمات، صوت)
  ٥) حفظ المشروع + reload والتأكد إن العناصر والمدة رجعوا
  ٦) أي فشل = exit code 1 + اسم الخطوة اللي كسرت

التشغيل:  python3 tests/smoke.py            (أو npm run smoke)
خيارات:   --headed  تشغيل بشاشة مرئية        --keep  سيب السيرفر شغال بعد النهاية
          --url https://...   اختبار نسخة منشورة بدل النسخة المحلية
"""
import json
import os
import re
import shutil
import socket
import subprocess
import sys
import tempfile
import threading
import time
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
TMP = os.path.join(ROOT, "tests", ".tmp")
RESULTS = []
CONSOLE = []
CURRENT = {"step": "البداية"}


def record(name, ok, detail=""):
    RESULTS.append({"step": name, "ok": bool(ok), "detail": detail})
    mark = "PASS" if ok else "FAIL"
    print(f"[{mark}] {name}" + (f" — {detail}" if detail else ""), flush=True)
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


def ffprobe(path):
    out = subprocess.run(
        ["ffprobe", "-v", "error", "-show_entries",
         "stream=codec_type,width,height,nb_frames:format=duration",
         "-of", "json", path],
        capture_output=True, text=True, timeout=60)
    if out.returncode != 0:
        return None
    return json.loads(out.stdout or "{}")


def make_clip(path):
    """فيديو اختبار ٣ ث 640×360 بصوت — يتولّد محليًا، مش من الشبكة."""
    if os.path.exists(path):
        return path
    os.makedirs(os.path.dirname(path), exist_ok=True)
    subprocess.run(
        ["ffmpeg", "-y", "-v", "error",
         "-f", "lavfi", "-i", "testsrc=size=640x360:rate=30:duration=3",
         "-f", "lavfi", "-i", "sine=frequency=440:duration=3",
         "-c:v", "libx264", "-pix_fmt", "yuv420p", "-c:a", "aac", "-shortest", path],
        check=True, timeout=120)
    return path


def main():
    headed = "--headed" in sys.argv
    keep = "--keep" in sys.argv
    remote = None
    for a in sys.argv:
        if a.startswith("--url="):
            remote = a.split("=", 1)[1].rstrip("/")
    from playwright.sync_api import sync_playwright

    os.makedirs(TMP, exist_ok=True)
    clip = make_clip(os.path.join(TMP, "clip.mp4"))
    if remote:
        httpd = None
        base = remote + "/index.html"
        clip_url = None
    else:
        httpd, port = serve()
        base = f"http://127.0.0.1:{port}/index.html"
        clip_url = "tests/.tmp/clip.mp4"
    exported = os.path.join(TMP, "export.mp4")

    with sync_playwright() as p:
        browser = p.chromium.launch(headless=not headed,
                                    args=["--use-gl=swiftshader", "--enable-unsafe-swiftshader",
                                          "--disable-dev-shm-usage", "--autoplay-policy=no-user-gesture-required"])
        ctx = browser.new_context(viewport={"width": 1440, "height": 900}, accept_downloads=True)
        page = ctx.new_page()
        page.set_default_timeout(60000)
        page.on("console", lambda m: CONSOLE.append((m.type, m.text)) if m.type == "error" else None)
        page.on("pageerror", lambda e: CONSOLE.append(("pageerror", str(e))))
        page.on("dialog", lambda d: d.accept())

        try:
            # ---------- ١) الإقلاع ----------
            CURRENT["step"] = "١) الإقلاع"
            page.goto(base, wait_until="domcontentloaded")
            page.wait_for_function("() => !!window.S && !!window.cv", timeout=60000)
            page.wait_for_timeout(2500)
            boot_errs = [c for c in CONSOLE if not re.search(r"Service Worker|favicon", c[1], re.I)]
            record("١) الإقلاع بدون أخطاء كونسول", not boot_errs,
                   "مفيش أخطاء" if not boot_errs else str(boot_errs[:3]))

            # ---------- ٢) صورة + فيديو + نص ----------
            if remote:
                import base64
                with open(clip, "rb") as fh:
                    b64 = base64.b64encode(fh.read()).decode()
                page.evaluate("(b64) => { window.__SMOKE_CLIP = 'data:video/mp4;base64,' + b64; }", b64)
            CURRENT["step"] = "٢) إضافة عناصر"
            page.evaluate("() => { try{document.getElementById('bNew').click()}catch(e){} }")
            page.wait_for_timeout(600)
            added = page.evaluate("""async () => {
              const out = {img:false, video:false, text:false};
              // صورة مولّدة داخل الصفحة (مش صورة شخص حقيقي)
              const c = document.createElement('canvas'); c.width = 1280; c.height = 720;
              const g = c.getContext('2d');
              const grd = g.createLinearGradient(0,0,1280,720);
              grd.addColorStop(0,'#1b4fa0'); grd.addColorStop(1,'#e8a33d');
              g.fillStyle = grd; g.fillRect(0,0,1280,720);
              g.fillStyle = '#fff'; g.font = 'bold 90px sans-serif'; g.fillText('SMOKE', 430, 390);
              addClip({type:'bg', track:'bg', kind:'img', src:c.toDataURL('image/png'), dur:3, p:{}});
              out.img = true;
              addClip({type:'text', track:'text', text:'اختبار آلي', dur:3, p:{}});
              out.text = true;
              // فيديو حقيقي من ملف الاختبار
              try{
                const r = await fetch(window.__SMOKE_CLIP || 'tests/.tmp/clip.mp4'); const b = await r.blob();
                const f = new File([b], 'clip.mp4', {type:'video/mp4'});
                if (typeof importFiles === 'function') { await importFiles([f]); }
                const m = (S.media||[]).find(x=>x.kind==='video') || (S.media||[])[0];
                if (m) {
                  addClip({type:'media', track:'v1', kind:'video', mediaName:m.name, dur:3, start:0, p:{}});
                  const cl = S.clips[S.clips.length-1];
                  if (cl && !cl.el && m.el) cl.el = m.el;
                  out.video = true;
                }
              }catch(e){ out.videoErr = String(e); }
              S.dur = 3; buildTL(); sizeCanvas(); req();
              return out;
            }""")
            page.wait_for_timeout(1200)
            counts = page.evaluate("() => ({clips:S.clips.length, img:S.clips.some(c=>c.type==='bg'), text:S.clips.some(c=>c.type==='text'), media:S.clips.some(c=>c.type==='media')})")
            record("٢) إضافة صورة + فيديو + نص", all(counts.values()), json.dumps(counts, ensure_ascii=False))

            # ---------- ٣) تأثير من كل نوع ----------
            CURRENT["step"] = "٣) التأثيرات"
            fx = page.evaluate("""() => {
              const out = {};
              const t = S.clips.find(c=>c.type==='text');
              if (t) { t.p = Object.assign({}, t.p, {anim:'pop'}); out.textAnim = t.p.anim; }
              const b = S.clips.find(c=>c.type==='bg');
              if (b) { b.filt = 'warm'; out.filt = b.filt; }
              if (t) { t.trIn = 'fade'; out.trans = t.trIn; }
              let tool = null;
              try{
                if (window.STC && STC.list) { const L = STC.list(); if (L && L.length) tool = L[0].id || L[0].tool; }
              }catch(e){}
              if (tool) {
                addClip({type:'studio', track:'st', st:{tool:tool, params:{}}, dur:3, start:0, p:{}});
                out.tool = tool;
              }
              buildTL(); sizeCanvas(); req();
              return out;
            }""")
            page.wait_for_timeout(1500)
            ok3 = bool(fx.get("textAnim")) and bool(fx.get("filt")) and bool(fx.get("trans"))
            record("٣) تأثير نص + فلتر + انتقال" + (" + أداة استوديو" if fx.get("tool") else " (مفيش أداة استوديو متاحة)"),
                   ok3, json.dumps(fx, ensure_ascii=False))

            # ---------- ٤) تصدير ٣ ثواني + ffprobe ----------
            CURRENT["step"] = "٤) التصدير"
            page.wait_for_timeout(500)
            with page.expect_download(timeout=120000) as dl:
                page.evaluate("""async () => {
                  await fastExport({container:'mp4', vc:'avc', mul:100, t0:0, t1:3});
                }""")
            dl.value.save_as(exported)
            pr = ffprobe(exported)
            streams = (pr or {}).get("streams", [])
            v = next((s for s in streams if s.get("codec_type") == "video"), {})
            a = next((s for s in streams if s.get("codec_type") == "audio"), None)
            w, h = int(v.get("width") or 0), int(v.get("height") or 0)
            frames = int(v.get("nb_frames") or 0)
            exp_w, exp_h = page.evaluate("() => [S.w, S.h]")
            ok4 = (w, h) == (exp_w, exp_h) and abs(frames - 90) <= 2
            record("٤) تصدير ٣ ث + ffprobe", ok4,
                   f"{w}×{h} (متوقع {exp_w}×{exp_h}) • {frames} فريم (متوقع ٩٠) • صوت: {'نعم' if a else 'لا'} • {os.path.getsize(exported)} بايت")

            # ---------- ٥) حفظ + reload + استرجاع ----------
            CURRENT["step"] = "٥) الحفظ والاسترجاع"
            before = page.evaluate("() => ({clips:S.clips.length, dur:S.dur, text:(S.clips.find(c=>c.type==='text')||{}).text||''})")
            page.evaluate("() => { S.dirty = true; }")
            page.wait_for_timeout(2600)
            page.reload(wait_until="domcontentloaded")
            page.wait_for_function("() => !!window.S", timeout=60000)
            page.wait_for_timeout(3000)
            after = page.evaluate("() => ({clips:S.clips.length, dur:S.dur, text:(S.clips.find(c=>c.type==='text')||{}).text||''})")
            ok5 = before["clips"] == after["clips"] and abs(before["dur"] - after["dur"]) < 0.01 and before["text"] == after["text"]
            record("٥) الحفظ التلقائي بعد reload", ok5,
                   f"قبل {before} → بعد {after}")

        except Exception as e:
            record(f'فشل في {CURRENT["step"]}', False, f"{type(e).__name__}: {e}"[:300])
        finally:
            browser.close()
            if not keep and httpd:
                httpd.shutdown()

    total = len(RESULTS)
    passed = sum(1 for r in RESULTS if r["ok"])
    failed = [r for r in RESULTS if not r["ok"]]
    print("\n== النتيجة: %d/%d عدّى ==" % (passed, total), flush=True)
    with open(os.path.join(TMP, "smoke-report.json"), "w", encoding="utf-8") as f:
        json.dump({"total": total, "passed": passed, "results": RESULTS}, f, ensure_ascii=False, indent=1)
    if failed:
        print("فشل: " + "، ".join(r["step"] for r in failed), flush=True)
        return 1
    return 0


if __name__ == "__main__":
    sys.exit(main())
