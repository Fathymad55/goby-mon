#!/usr/bin/env python3
"""يبني «ريل افتكاسات» جوه المحرر (مشروع تجريبي كبير) ويحفظه .gobyproj + لقطات.

بيستخدم أدوات حقيقية: خلفيات، أدوات استوديو، نص كلمة بكلمة، انتقالات، فلاتر، كي فريمز.
كل مقطع بيتسجّل نجاحه/فشله — والفشل بيطبع السبب مش بيعدّي بصمت.
"""
import json, os, sys, threading, socket
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from playwright.sync_api import sync_playwright

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, "docs", "demo")
SHOTS = os.path.join(ROOT, "tests", ".tmp")
os.makedirs(OUT, exist_ok=True); os.makedirs(SHOTS, exist_ok=True)

STYLES = {
  "talk": {
    "file": "talk-show.gobyproj", "dur": 60, "w": 1920, "h": 1080, "tour": True, "tourStart": 60,
    "segs": [
      ("hook",      0, 6,  "كل حاجة في المونتاج بتتباع لك كأنها سحر",   {"anim": "pop",    "size": 100}, None),
      ("truth",     6, 8,  "الحقيقة: إيقاع ومعلومة ومؤثر صوت",          {"anim": "fadeUp", "size": 96},  "charts"),
      ("graphics", 14, 8,  "الجرافيك اللي بيقطع على الكلام",            {"anim": "slideR", "size": 92},  "datanews"),
      ("caption",  22, 8,  "الكابشن كلمة بكلمة هو اللي بيمسك المتابع",   {"anim": "blurIn", "size": 88},  None),
      ("zoom",     30, 8,  "الزوم مش عشوائي — زوم على المعلومة",        {"anim": "pop",    "size": 92},  "cpp3d"),
      ("tools",    38, 8,  "كل أداة ليها وقت ومكان",                    {"anim": "fadeUp", "size": 94},  "carousel3d"),
      ("last",     46, 7,  "وآخر حاجة: اللوجو بيفضل في الدماغ",         {"anim": "slideR", "size": 90},  "particles"),
      ("logo",     53, 7,  "افتكاسات",                                  {"anim": "pop",    "size": 160}, None),
    ]},
  "doc": {
    "file": "documentary.gobyproj", "dur": 60, "w": 1920, "h": 1080,
    "segs": [
      ("open",   0, 12, "في مكان ما، حكاية لسه بتتحكي",                {"anim": "fadeUp", "size": 78}, None),
      ("arch1", 12, 12, "الأرقام بتقول إن الحكاية أقدم مما تتخيل",      {"anim": "fadeUp", "size": 70}, "charts"),
      ("arch2", 24, 12, "كل صورة هنا ليها تاريخ",                      {"anim": "fadeUp", "size": 72}, None),
      ("map",   36, 12, "ومن هنا بدأت الرحلة",                          {"anim": "fadeUp", "size": 70}, "map"),
      ("end",   48, 12, "افتكاسات — حكايات بتتحكي صح",                 {"anim": "fadeUp", "size": 86}, None),
    ]},
  "fast": {
    "file": "fast-edit.gobyproj", "dur": 20, "w": 1920, "h": 1080,
    "segs": [
      ("hook",   0, 3, "متضيّعش ثانية",           {"anim": "pop",    "size": 150}, None),
      ("b1",     3, 2, "المونتاج هو الفلتر",       {"anim": "slideR", "size": 120}, "particles"),
      ("b2",     5, 2, "أول ٣ ثواني بتحسم",        {"anim": "pop",    "size": 120}, None),
      ("b3",     7, 2, "قطع أسرع",                 {"anim": "slideR", "size": 120}, "charts"),
      ("b4",     9, 2, "نص أكبر",                  {"anim": "pop",    "size": 128}, None),
      ("b5",    11, 2, "صوت على الإيقاع",          {"anim": "slideR", "size": 120}, "datanews"),
      ("b6",    13, 2, "مشهد واحد واضح",           {"anim": "pop",    "size": 120}, None),
      ("b7",    15, 2, "وخلاص",                    {"anim": "slideR", "size": 128}, "carousel3d"),
      ("logo",  17, 3, "افتكاسات",                 {"anim": "pop",    "size": 190}, None),
    ]},
}

BUILD = """(payload) => {
  const segs = payload.segs; const w = payload.w, h = payload.h, dur = payload.dur;
  const S = window.S;
  const log = [];
  S.clips.length = 0;
  S.w = w; S.h = h; S.dur = dur;
  try { if (typeof sizeCanvas === 'function') sizeCanvas(); } catch (e) {}
  const plates = (window.PLATES || []).map(p => p.ar || p.name || p.id);
  const toolIds = (window.STC ? STC.list().map(t => t.id) : []);
  const tText = (S.tracks || []).find(t => t.k === 'text') || { id: 'text' };
  const tMedia = (S.tracks || []).find(t => t.k === 'media') || { id: 'media' };
  const tOver = (S.tracks || []).find(t => t.k === 'overlay' || t.k === 'shape') || tMedia;

  segs.forEach((sg, i) => {
    const [key, start, dur, text, params, tool] = sg;
    // خلفية من البلاطات (18 متاحة) بالتناوب
    try {
      const pname = plates[i % plates.length];
      if (pname && typeof addPlate === 'function') {
        addPlate((window.PLATES || []).find(p => (p.ar || p.name || p.id) === pname));
        const c = S.clips[S.clips.length - 1];
        if (c) { c.start = start; c.dur = dur; c.track = tMedia.id; c.filt = i % 3 === 0 ? 'warm' : (i % 3 === 1 ? 'cool' : 'none');
          c.trIn = i ? 'fade' : 'none'; log.push({seg: key, bg: pname}); }
      }
    } catch (e) { log.push({seg: key, bgErr: String(e).slice(0, 120)}); }

    // أداة استوديو حقيقية
    if (tool && toolIds.indexOf(tool) >= 0) {
      try {
        const t = STC.get(tool);
        const params2 = t && t.defaults ? t.defaults() : {};
        addClip({type: 'studio', track: tOver.id, st: {tool: tool, params: params2}, dur: dur, start: start, p: {}});
        log.push({seg: key, tool: tool});
      } catch (e) { log.push({seg: key, toolErr: tool + ': ' + String(e).slice(0, 120)}); }
    } else if (tool) { log.push({seg: key, toolMissing: tool}); }

    // نص كلمة بكلمة + انتقال دخول
    try {
      const c = addClip({type: 'text', track: tText.id, text: text,
                         p: Object.assign({size: 96, col: '#ffffff', anim: params.anim, trIn: 'fade', y: key === 'logo' ? .5 : .78}, params),
                         dur: dur, start: start});
      if (c) { log.push({seg: key, text: text, font: c.p.font, cap: !!c.cap, words: (c.words || []).length}); }
    } catch (e) { log.push({seg: key, textErr: String(e).slice(0, 120)}); }
  });

  // تثبيت التوقيتات: addClip أحيانًا بيزحزح البداية — نعيد ضبطها من الجدول ثم نمنع تراكب كابشنين فوق بعض
  segs.forEach(sg => {
    const [, start, dur, text] = sg;
    const c = S.clips.find(x => x.type === 'text' && x.text === text);
    if (c) { c.start = start; c.dur = dur; }
  });
  {
    const tc = S.clips.filter(x => x.type === 'text').sort((a, b) => a.start - b.start);
    for (let i = 1; i < tc.length; i++) {
      const pv = tc[i - 1], cu = tc[i];
      const sameY = Math.abs((cu.p.y ?? .78) - (pv.p.y ?? .78)) < 0.02;
      if (sameY && cu.start < pv.start + pv.dur - 0.01) {
        const room = cu.start - pv.start;
        if (room > 0.5) pv.dur = room; else cu.start = pv.start + pv.dur;
        log.push({fix: 'captionOverlap', at: cu.start, text: (cu.text || '').slice(0, 24)});
      }
    }
  }

  // جولة أدوات: كل أداة في الاستوديو تاخد مقطع 3 ثواني مع اسمها — عشان المشروع يغطي كل الإمكانيات
  if (payload.tour) {
    const used = new Set(segs.filter(x => x[5]).map(x => x[5]));
    const rest = (window.STC ? STC.list() : []).map(t => t.id).filter(id => !used.has(id));
    let t0 = payload.tourStart || 60;
    rest.forEach((id, i) => {
      const st = t0 + i * 3;
      try {
        const t = STC.get(id);
        addClip({type: 'studio', track: tOver.id, st: {tool: id, params: t && t.defaults ? t.defaults() : {}}, dur: 3, start: st, p: {}});
        addClip({type: 'text', track: tText.id, text: (t && t.name) || id, dur: 3, start: st,
                 p: {size: 54, col: '#ffffff', y: .88, anim: 'fadeUp', trIn: 'fade'}});
        log.push({tour: id, at: st});
      } catch (e) { log.push({tourErr: id + ': ' + String(e).slice(0, 100)}); }
    });
    if (rest.length) { S.dur = t0 + rest.length * 3; log.push({tourCount: rest.length, dur: S.dur}); }
  }

  // كي فريمز على آخر خلفية (زووم + بان)
  try {
    const media = S.clips.filter(c => c.type === 'bg' || c.type === 'media');
    if (media.length) {
      const c = media[media.length - 1];
      c.kf = {sc: [[0, 1], [Math.max(.5, c.dur / 2), 1.12], [c.dur, 1.02]], x: [[0, .5], [c.dur, .58]]};
      log.push({kf: 'ok', clip: c.type});
    }
  } catch (e) { log.push({kfErr: String(e).slice(0, 120)}); }

  try { S.dur = Math.max(dur, ...S.clips.map(c => (c.start || 0) + (c.dur || 0))); } catch (e) {}
  try { buildTL(); sizeCanvas(); req(); } catch (e) {}
  return {clips: S.clips.length, dur: S.dur, tracks: S.tracks.length, log: log};
}"""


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
    res = {}
    with sync_playwright() as pw:
        b = pw.chromium.launch(args=["--no-sandbox"])
        ctx = b.new_context(viewport={"width": 1440, "height": 900}, accept_downloads=True)
        pg = ctx.new_page()
        errs = []
        pg.on("pageerror", lambda e: errs.append(str(e)[:200]))
        pg.goto(f"http://127.0.0.1:{port}/index.html", wait_until="domcontentloaded")
        pg.wait_for_function("() => !!window.S", timeout=30000)
        pg.wait_for_timeout(2500)
        res = {}
        for key, cfg in STYLES.items():
            out = pg.evaluate(BUILD, {"segs": cfg["segs"], "w": cfg["w"], "h": cfg["h"], "dur": cfg["dur"], "tour": cfg.get("tour", False), "tourStart": cfg.get("tourStart", cfg["dur"])})
            pg.wait_for_timeout(800)
            shots = []
            step = max(1, cfg["dur"] // 6)
            for t in [2, step * 2, step * 3, step * 4, step * 5, max(1, cfg["dur"] - 3)]:
                pg.evaluate("(t) => { S.t = t; window.reqFull && window.reqFull(); window.req && window.req(); }", t)
                pg.wait_for_timeout(700)
                f = os.path.join(SHOTS, f"{key}_{int(t)}s.png")
                pg.screenshot(path=f)
                ink = pg.evaluate("""() => { const c=window.cv; const d=c.getContext('2d').getImageData(0,0,c.width,c.height).data;
                  let n=0,tot=0; for(let i=0;i<d.length;i+=4*97){tot++; if(d[i]+d[i+1]+d[i+2]>40)n++} return +(n/tot).toFixed(3) }""")
                shots.append({"t": t, "file": os.path.basename(f), "ink": ink})
            pg.evaluate("(d) => { S.dur = d; try { buildTL(); req(); } catch (e) {} }", out.get("dur") or cfg["dur"])
            # صوت: موسيقى خلفية + مؤثر على كل انتقال (مفيش قطع ساكت)
            aud = pg.evaluate("""async (dur) => {
              const log = [];
              const load = async (url, name, type) => {
                const r = await fetch(url, {cache: 'no-store'});
                if (!r.ok) throw new Error(url + ' ' + r.status);
                const b = await r.blob();
                await importFiles([new File([b], name, {type: type})]);
                return (S.media || []).find(m => m.name === name);
              };
              const tr = (S.tracks || []).find(t => t.k === 'audio');
              if (!tr) return {err: 'no audio track'};
              try {
                const m = await load('assets/music/first-light.mp3', 'first-light.mp3', 'audio/mpeg');
                if (m) {
                  let t = 0;
                  while (t < dur) {
                    addClip({type: 'audio', track: tr.id, kind: 'audio', mediaName: m.name, dur: Math.min(m.dur || 30, dur - t), start: t, p: {vol: .55}});
                    t += Math.min(m.dur || 30, dur - t);
                  }
                  log.push({music: m.name, dur: m.dur});
                }
              } catch (e) { log.push({musicErr: String(e).slice(0, 120)}); }
              try {
                const s1 = await load('sound/cutlery.ogg', 'cutlery.ogg', 'audio/ogg');
                if (s1) {
                  for (let t = 0; t < dur; t += 12) {
                    addClip({type: 'audio', track: tr.id, kind: 'audio', mediaName: s1.name, dur: Math.min(s1.dur || 1.2, 1.2), start: t, p: {vol: .8}});
                  }
                  log.push({sfx: 'cutlery'});
                }
              } catch (e) { log.push({sfxErr: String(e).slice(0, 120)}); }
              try { buildTL(); req(); } catch (e) {}
              return {log: log, audioClips: S.clips.filter(c => c.type === 'audio').length};
            }""", out.get("dur") or cfg["dur"])
            out["audio"] = aud

            pg.wait_for_timeout(400)
            try:
                with pg.expect_download(timeout=60000) as dl:
                    pg.evaluate("() => document.getElementById('bSaveProj').click()")
                path = os.path.join(OUT, cfg["file"])
                dl.value.save_as(path)
                doc = json.load(open(path, encoding="utf-8"))
                saved = {"path": cfg["file"], "bytes": os.path.getsize(path), "clips": len(doc.get("clips", [])), "dur": doc.get("dur")}
            except Exception as e:
                saved = {"err": f"{type(e).__name__}: {str(e)[:120]}"}
            res[key] = {"build": {"clips": out.get("clips"), "dur": out.get("dur"), "audio": out.get("audio")}, "saved": saved, "shots": shots,
                        "fails": [x for x in out.get("log", []) if any(k.endswith("Err") or k.endswith("Missing") for k in x)]}
        b.close()
    h.shutdown()
    print(json.dumps(res, ensure_ascii=False, indent=1)[:4000])
    return 0


if __name__ == "__main__":
    sys.exit(main())
