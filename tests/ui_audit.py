#!/usr/bin/env python3
"""اختبار واجهة آلي للمحرر: بيفتح docs/ على سيرفر محلي، وبيشغّل المسارات
الأساسية بالكليك الحقيقي، وبيجمّع أي خطأ في الكونسول، وبيرجع كود خروج 1 لو
فيه فشل. التشغيل:  python3 tests/ui_audit.py
محتاج playwright + chrome (نفس اللي بيتستعمل في اختبارات المشروع)."""
import http.server, socketserver, threading, functools, os, sys, json, time, tempfile

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DOCS = os.path.join(ROOT, "docs")
PORT = 8137
FAILS = []
LOGS = []

def note(ok, name, detail=""):
    LOGS.append({"ok": bool(ok), "name": name, "detail": detail})
    if not ok:
        FAILS.append(name)
    print(("PASS " if ok else "FAIL ") + name + ((" — " + str(detail)) if detail else ""), flush=True)

def serve():
    handler = functools.partial(http.server.SimpleHTTPRequestHandler, directory=ROOT)
    socketserver.TCPServer.allow_reuse_address = True
    # بورت 0 = النظام يختار بورت فاضي، فمفيش تعارض مع تشغيل سابق
    httpd = socketserver.TCPServer(("127.0.0.1", 0), handler)
    threading.Thread(target=httpd.serve_forever, daemon=True).start()
    return httpd

def main():
    from playwright.sync_api import sync_playwright
    httpd = serve()
    global PORT
    PORT = httpd.server_address[1]
    tmp = tempfile.mkdtemp(prefix="goby-audit-")
    img = os.path.join(tmp, "audit image.png")
    vid = os.path.join(tmp, "audit clip.mp4")
    from PIL import Image, ImageDraw
    im = Image.new("RGB", (640, 480), (30, 60, 120)); d = ImageDraw.Draw(im)
    d.rectangle([40, 40, 600, 440], outline=(255, 200, 0), width=6); im.save(img)
    os.system("ffmpeg -v error -y -f lavfi -i testsrc=size=320x180:rate=30:duration=3 -pix_fmt yuv420p '%s'" % vid)

    errors = []
    with sync_playwright() as pw:
        # استخدم كروم النظام لو playwright من غير براوزر مدمج، أو GOBY_CHROME
        exe = os.environ.get("GOBY_CHROME") or ("/usr/bin/google-chrome" if os.path.exists("/usr/bin/google-chrome") else None)
        br = pw.chromium.launch(executable_path=exe, args=["--no-sandbox", "--use-gl=swiftshader", "--enable-unsafe-swiftshader", "--disable-dev-shm-usage"])
        pg = br.new_context(viewport={"width": 1440, "height": 900}, accept_downloads=True).new_page()
        pg.on("pageerror", lambda e: errors.append("pageerror: " + str(e)[:160]))
        pg.on("console", lambda m: errors.append("console." + m.type + ": " + m.text[:160]) if m.type == "error" else None)

        pg.goto("http://127.0.0.1:%d/docs/" % PORT, wait_until="domcontentloaded", timeout=45000)
        pg.wait_for_function("()=>typeof S!=='undefined'&&!!document.getElementById('bExp')", timeout=30000)
        note(True, "editor loads and exposes S + export button")

        # library search finds a background by name (before any panel changes)
        try:
            tb = pg.evaluate("""()=>{const b=document.querySelector('#tabs button[data-t="bg"]');if(!b)return null;
                const r=b.getBoundingClientRect();return {x:r.left+r.width/2,y:r.top+r.height/2}}""")
            if tb:
                pg.mouse.click(tb["x"], tb["y"]); pg.wait_for_timeout(800)
            pg.wait_for_selector("#libQ", timeout=8000)
            pg.fill("#libQ", "حارة"); pg.wait_for_timeout(1200)
            n = pg.evaluate("()=>LIB.vis.length")
            note(n > 0, "library search finds the alley background", {"matches": n})
        except Exception as e:
            note(False, "library search", str(e)[:160])


        # import onto the timeline through the real file input
        pg.evaluate("()=>{window.__importToTimeline=true}")
        pg.set_input_files("#file", [img, vid]); pg.wait_for_timeout(5000)
        st = pg.evaluate("()=>({clips:S.clips.length,media:S.clips.filter(c=>c.type==='media').length,withEl:S.clips.filter(c=>c.el).length})")
        note(st["media"] >= 2 and st["withEl"] >= 2, "import two files onto the timeline", st)

        # select a media clip with a real click, move playhead, split
        cid = pg.evaluate("()=>S.clips.filter(c=>c.type==='media')[0].id")
        box = pg.evaluate("""(id)=>{const el=document.querySelector('.lane[data-k="media"] .clip[data-id="'+id+'"]');
            if(!el)return null;const r=el.getBoundingClientRect();return {x:r.left+r.width/2,y:r.top+r.height/2}}""", cid)
        if box:
            pg.mouse.click(box["x"], box["y"]); pg.wait_for_timeout(400)
            sel = pg.evaluate("()=>({sel:S.sel,msel:S.msel})")
            note(sel["sel"] == cid, "clicking a clip selects it", sel)
            pg.evaluate("()=>{S.t=1;req();buildTL()}"); pg.wait_for_timeout(300)
            before = pg.evaluate("()=>S.clips.length")
            pg.evaluate("()=>document.getElementById('bSplit').click()"); pg.wait_for_timeout(700)
            after = pg.evaluate("()=>S.clips.length")
            note(after == before + 1, "split adds a clip", {"before": before, "after": after})
            pg.evaluate("()=>document.getElementById('bUndo').click()"); pg.wait_for_timeout(500)
            note(pg.evaluate("()=>S.clips.length") == before, "undo restores the clip count")
        else:
            note(False, "timeline clip element found")

        # save + reopen through the UI
        try:
            with pg.expect_download(timeout=25000) as dl:
                pg.evaluate("()=>document.getElementById('bSaveProj').click()")
            saved = os.path.join(tmp, "audit.gobyproj"); dl.value.save_as(saved)
            proj = json.load(open(saved, encoding="utf-8"))
            note(bool(proj.get("tracks")) and all(c.get("mediaName") for c in proj["clips"] if c["type"] == "media"),
                 "saved project carries tracks and media links",
                 {"tracks": len(proj.get("tracks") or []), "files": len(proj.get("files") or [])})
            with pg.expect_file_chooser(timeout=20000) as fc:
                pg.evaluate("()=>document.getElementById('bOpenProj').click()")
            fc.value.set_files([saved]); pg.wait_for_timeout(5000)
            re1 = pg.evaluate("()=>({clips:S.clips.length,withEl:S.clips.filter(c=>c.el).length})")
            note(re1["clips"] == len(proj["clips"]) and re1["withEl"] >= 2, "reopening restores clips and media", re1)
        except Exception as e:
            note(False, "save and reopen", str(e)[:160])

        # small export
        try:
            pg.evaluate("()=>{S.w=640;S.h=360;S.dur=2;try{sizeCanvas()}catch(e){};req()}"); pg.wait_for_timeout(600)
            pg.evaluate("()=>document.getElementById('bExp').click()"); pg.wait_for_timeout(600)
            pg.evaluate("()=>document.getElementById('exGo').click()")
            t0 = time.time(); summary = ""
            while time.time() - t0 < 180:
                pg.wait_for_timeout(1500)
                s = pg.evaluate("()=>({d:!!document.getElementById('egB0'),sum:(document.getElementById('exSum')||{}).textContent})")
                if s["d"]:
                    pg.evaluate("()=>document.getElementById('egB0').click()"); continue
                if (s["sum"] or "").strip():
                    summary = s["sum"]; break
            note("540" in summary or "60" in summary or "فريمات مطابقة" in summary, "export 2s 640x360", summary[:120])
        except Exception as e:
            note(False, "export", str(e)[:160])

        br.close()

    note(not errors, "no console errors or page errors", errors[:5])
    httpd.shutdown()
    print("\n%d checks, %d failed" % (len(LOGS), len(FAILS)), flush=True)
    return 1 if FAILS else 0

if __name__ == "__main__":
    sys.exit(main())
