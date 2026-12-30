#!/usr/bin/env node
/* tools/gm-sig-probe.mjs — إثبات بالبكسل: أي تعديل على كليب لازم يعيد رسم المعاينة.

   لكل حالة: بنبني مشهد، بناخد فريم (أ)، بنعدّل الحقل من نفس مسار الواجهة اللي
   المستخدم بيستخدمه، وبنستنى إعادة الرسم اللي طلبتها (req)، وبناخد فريم (ب)،
   وبعدين بنجبر رسمة كاملة (forcePaint) وناخد فريم (ج).

     diff(A,B) = 0   → تعديل المستخدم ماوصلش للشاشة (عطل البصمة)
     diff(A,C) > 0   → الحقل بيغيّر الفريم فعلًا، فلازم يبقى جوّه البصمة

   الاستخدام:
     node tools/gm-sig-probe.mjs [--outdir /tmp/gm-sig] [--port 8931] [--only matte_mode,fx_chain]
*/
import fs from 'fs';
import path from 'path';
import http from 'http';
import { fileURLToPath } from 'url';

const arg = (k, d) => { const i = process.argv.indexOf('--' + k); return i >= 0 ? process.argv[i + 1] : d; };
const OUT = arg('outdir', '/tmp/gm-sig');
const PORT = +arg('port', 8931);
const ONLY = (arg('only', '') || '').split(',').map(s => s.trim()).filter(Boolean);
const APP = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'app');
fs.mkdirSync(OUT, { recursive: true });

const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.woff': 'font/woff', '.ttf': 'font/ttf', '.mp4': 'video/mp4', '.mp3': 'audio/mpeg', '.wav': 'audio/wav', '.wasm': 'application/wasm' };

const srv = await new Promise(res => {
  const s = http.createServer((q, r) => {
    let u = decodeURIComponent((q.url || '/').split('?')[0]);
    if (u === '/') u = '/index.html';
    const f = path.join(APP, u);
    fs.readFile(f, (e, b) => {
      if (e) return r.writeHead(404).end('nf');
      r.writeHead(200, { 'Content-Type': MIME[path.extname(f).toLowerCase()] || 'application/octet-stream' });
      r.end(b);
    });
  });
  s.listen(PORT, '127.0.0.1', () => res(s));
});

const puppeteer = (await import('puppeteer-core')).default;
const CHROME = process.env.CHROME || '/usr/bin/google-chrome';
const browser = await puppeteer.launch({
  executablePath: CHROME,
  headless: 'new',
  args: ['--no-sandbox', '--disable-dev-shm-usage', '--enable-unsafe-swiftshader', '--autoplay-policy=no-user-gesture-required', '--disable-background-timer-throttling', '--disable-backgrounding-occluded-windows', '--disable-renderer-backgrounding']
});
const page = await browser.newPage();
await page.setViewport({ width: 1400, height: 900 });
const pageErrors = [];
page.on('pageerror', e => pageErrors.push(String(e).slice(0, 300)));
await page.goto(`http://127.0.0.1:${PORT}/index.html`, { waitUntil: 'load', timeout: 180000 });
await page.waitForFunction('window.S && window.S.clips && window.EXPV3', { timeout: 180000 });
await new Promise(r => setTimeout(r, 2500));

/* ---------- مساعدات جوه الصفحة ---------- */
await page.evaluate(() => {
  window.__H = {
    frames: () => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(() => setTimeout(r, 90)))),
    grab() { const g = cv.getContext('2d'); return g.getImageData(0, 0, cv.width, cv.height).data },
    cmp(ref) {
      const b = this.grab(), a = window[ref];
      if (!a) return -1;
      if (a.length !== b.length) return -2;
      let n = 0;
      for (let i = 0; i < a.length; i += 4) {
        if (Math.abs(a[i] - b[i]) > 2 || Math.abs(a[i + 1] - b[i + 1]) > 2 || Math.abs(a[i + 2] - b[i + 2]) > 2) n++;
      }
      return n;
    },
    png() { return cv.toDataURL('image/png') },
    /* مشهد نضيف: نفس نقطة البداية لكل حالة */
    fresh(t) {
      S.playing = false; S.clips = []; S.dur = 8; S.t = t == null ? 1 : t; S.w = 640; S.h = 360; S.sel = null;
      /* كل حالة بتبدأ من نفس الحالة: مفيش مسار مخفي أو شفاف من الحالة اللي قبلها */
      try { (S.tracks || []).forEach(tr => { tr.hid = false; tr.solo = false; delete tr.op; delete tr.blend }) } catch (e) { }
      window.__pvHover = false; window.__pvDrag = false;
      try { sizeCanvas() } catch (e) { }
      try { forcePaint() } catch (e) { }
    },
    add(o) { return addClip(o, false) },
    /* رسمة كاملة (مسح البصمة) + حفظ لقطة (أ) */
    base() {
      forcePaint();
      window.__A = this.grab();
      return cv.width + 'x' + cv.height;
    },
    force() { forcePaint() },
    el(q) { return document.querySelector(q) },
    fire(q, v, ev) {
      const e = this.el(q); if (!e) return 'missing:' + q;
      if (v !== undefined && v !== null) e.value = v;
      e.dispatchEvent(new Event(ev || (e.tagName === 'SELECT' ? 'change' : 'input'), { bubbles: true }));
      return 'ok';
    },
    click(q) { const e = this.el(q); if (!e) return 'missing:' + q; e.click(); return 'ok' }
  };
});

const save = (name, dataUrl) => {
  const f = path.join(OUT, name + '.png');
  fs.writeFileSync(f, Buffer.from(String(dataUrl).split(',')[1], 'base64'));
  return f;
};

/* ---------- الحالات ---------- */
const CASES = [
  {
    id: 'matte_mode', what: 'قناع مسار: تغيير النوع ألفا → إضاءة',
    build: function () {
      __H.fresh(1);
      const red = __H.add({ type: 'shape', track: 'shape', kind: 'rect', start: 0, dur: 8, p: { col: '#e02020', w: 1, h: 1, x: .5, y: .5, soft: false } });
      const src = __H.add({ type: 'shape', track: 'shape', kind: 'rect', start: 0, dur: 8, p: { col: '#808080', w: .5, h: 1, x: .25, y: .5, soft: false } });
      red.matte = { track: src.track, mode: 'alpha', amt: 1 };
      S.sel = red.id; buildTL(); insp();
      return { red: red.id, srcTrack: src.track, redTrack: red.track, hasMode: !!document.getElementById('mtMode') };
    },
    mutate: function () { return __H.fire('#mtMode', 'luma'); }
  },
  {
    id: 'matte_inv', what: 'قناع مسار: عكس القناع',
    build: function () {
      __H.fresh(1);
      const red = __H.add({ type: 'shape', track: 'shape', kind: 'rect', start: 0, dur: 8, p: { col: '#e02020', w: 1, h: 1, x: .5, y: .5, soft: false } });
      const src = __H.add({ type: 'shape', track: 'shape', kind: 'rect', start: 0, dur: 8, p: { col: '#ffffff', w: .5, h: 1, x: .25, y: .5, soft: false } });
      red.matte = { track: src.track, mode: 'alpha', amt: 1 };
      S.sel = red.id; buildTL(); insp();
      return { red: red.id, srcTrack: src.track, hasInv: !!document.getElementById('mtInv') };
    },
    mutate: function () { return __H.click('#mtInv'); }
  },
  {
    id: 'matte_track', what: 'قناع مسار: تغيير المسار المصدر',
    build: function () {
      __H.fresh(1);
      const red = __H.add({ type: 'shape', track: 'shape', kind: 'rect', start: 0, dur: 8, p: { col: '#e02020', w: 1, h: 1, x: .5, y: .5, soft: false } });
      const srcA = __H.add({ type: 'shape', track: 'shape', kind: 'rect', start: 0, dur: 8, p: { col: '#ffffff', w: .5, h: 1, x: .25, y: .5, soft: false } });
      const srcB = __H.add({ type: 'shape', track: 'shape', kind: 'rect', start: 0, dur: 8, p: { col: '#ffffff', w: .5, h: 1, x: .75, y: .5, soft: false } });
      red.matte = { track: srcA.track, mode: 'alpha', amt: 1 };
      S.sel = red.id; buildTL(); insp();
      return { red: red.id, srcA: srcA.track, srcB: srcB.track, distinctTracks: String(srcA.track) !== String(srcB.track), hasSel: !!document.getElementById('mtTrack') };
    },
    mutate: function () { return __H.fire('#mtTrack', String(window.__caseBuild.srcB)); }
  },
  {
    id: 'panel_filt', what: 'لوحة الخصائص: حقل filt (فلتر)',
    build: function () {
      __H.fresh(1);
      const c = __H.add({ type: 'shape', track: 'shape', kind: 'rect', start: 0, dur: 8, p: { col: '#e02020', w: .8, h: .8, x: .5, y: .5, soft: false } });
      S.sel = c.id; buildTL(); insp();
      return { clip: c.id, hasFilt: !!document.querySelector('[data-f="filt"]') };
    },
    mutate: function () { return __H.fire('[data-f="filt"]', 'bw'); }
  },
  {
    id: 'panel_trIn', what: 'لوحة الخصائص: حقل trIn (انتقال الدخول)',
    build: function () {
      __H.fresh(.3);
      const c = __H.add({ type: 'shape', track: 'shape', kind: 'rect', start: 0, dur: 8, p: { col: '#e02020', w: .8, h: .8, x: .5, y: .5, soft: false } });
      c.trIn = 'none'; c.trD = 1;
      S.sel = c.id; buildTL(); insp();
      const keys = Object.keys(TRANS).filter(k => k !== 'none');
      return { clip: c.id, hasTrIn: !!document.querySelector('[data-f="trIn"]'), key: keys[0] || null };
    },
    mutate: function () { return __H.fire('[data-f="trIn"]', window.__caseBuild.key); }
  },
  {
    id: 'panel_trD', what: 'لوحة الخصائص: حقل trD (مدة الانتقال)',
    build: function () {
      __H.fresh(.6);
      const c = __H.add({ type: 'shape', track: 'shape', kind: 'rect', start: 0, dur: 8, p: { col: '#e02020', w: .8, h: .8, x: .5, y: .5, soft: false } });
      c.trIn = 'fade'; c.trD = 1;
      S.sel = c.id; buildTL(); insp();
      return { clip: c.id, hasTrD: !!document.querySelector('[data-f="trD"]') };
    },
    mutate: function () { return __H.fire('[data-f="trD"]', '2'); }
  },
  {
    id: 'panel_start', what: 'لوحة الخصائص: حقل start (بداية الكليب)',
    build: function () {
      __H.fresh(1);
      const c = __H.add({ type: 'shape', track: 'shape', kind: 'rect', start: 0, dur: 8, p: { col: '#e02020', w: .8, h: .8, x: .5, y: .5, soft: false } });
      c.trIn = 'fade'; c.trD = 1;
      S.sel = c.id; buildTL(); insp();
      return { clip: c.id, hasStart: !!document.querySelector('[data-f="start"]') };
    },
    mutate: function () { const c = sel(); const before = c.start; c.start = .6; buildTL(); req(); return { before, after: c.start } }
  },
  {
    id: 'fx_chain', what: 'سلسلة المؤثرات: إضافة عقدة بلور من الكارت',
    build: function () {
      __H.fresh(1);
      const c = __H.add({ type: 'shape', track: 'shape', kind: 'rect', start: 0, dur: 8, p: { col: '#e02020', w: .8, h: .8, x: .5, y: .5, soft: false } });
      S.sel = c.id; buildTL(); insp();
      const add = document.getElementById('fxAdd');
      if (add) add.value = 'blur';
      return { clip: c.id, hasUI: !!document.getElementById('fxAddB') };
    },
    mutate: function () {
      const b = document.getElementById('fxAddB');
      if (b) { b.click(); return 'ui' }
      const c = sel(); c.fx = [{ k: 'blur', amt: 12 }]; req(); return 'model';
    }
  },
  {
    id: 'clip_text', what: 'نص الكليب (c.text) — مسار busedit',
    build: function () {
      __H.fresh(1);
      const c = __H.add({ type: 'text', track: 'text', start: 0, dur: 8, text: 'AAAA', p: { font: 'Cairo', size: 90, col: '#ffffff', x: .5, y: .5 } });
      S.sel = c.id; buildTL(); insp();
      return { clip: c.id };
    },
    mutate: function () { const c = sel(); c.text = 'BBBB'; req(); return 'model' }
  },
  {
    id: 'clip_grade', what: 'تلوين (c.g): عجلة اللون',
    build: async function () {
      __H.fresh(1);
      const g = document.createElement('canvas'); g.width = 320; g.height = 180;
      const x = g.getContext('2d');
      const lg = x.createLinearGradient(0, 0, 320, 180);
      lg.addColorStop(0, '#2b6cff'); lg.addColorStop(.5, '#22c55e'); lg.addColorStop(1, '#f59e0b');
      x.fillStyle = lg; x.fillRect(0, 0, 320, 180);
      const im = new Image(); im.src = g.toDataURL('image/png'); await im.decode();
      const c = __H.add({ type: 'media', track: 'media', start: 0, dur: 8, p: { fit: 'contain' } });
      c.el = im; c.pxw = 320; c.pxh = 180;
      S.sel = c.id; buildTL(); insp();
      return { clip: c.id, hasGrade: !!(window.GRADE && GRADE.has) };
    },
    mutate: function () { const c = sel(); c.g = c.g || {}; c.g.wm = [.7, .5]; req(); return 'model' }
  },
  {
    id: 'clip_pal', what: 'لوحة ألوان الخلفية (c.pal)',
    build: function () {
      __H.fresh(1);
      const keys = Object.keys(BG);
      const kind = keys.includes('grad') ? 'grad' : keys[0];
      const c = __H.add({ type: 'bg', track: 'bg', kind, start: 0, dur: 8, pal: 0, p: {} });
      S.sel = c.id; buildTL(); insp();
      return { clip: c.id, kind };
    },
    mutate: function () { const c = sel(); c.pal = 3; req(); return 'model' }
  },
  {
    id: 'clip_start_anim', what: 'بداية كليب متحرك (c.start): بتغيّر طور الحركة',
    build: function () {
      __H.fresh(.8);
      const c = __H.add({ type: 'text', track: 'text', start: 0, dur: 8, text: 'حركة', p: { font: 'Cairo', size: 90, col: '#ffffff', x: .5, y: .5, anim: 'fadeUp' } });
      S.sel = c.id; buildTL(); insp();
      return { clip: c.id };
    },
    mutate: function () { const c = sel(); const before = c.start; c.start = .4; buildTL(); req(); return { before, after: c.start } }
  },
  {
    id: 'clip_dur_anim', what: 'مدة كليب متحرك (c.dur): بتغيّر طور الحركة',
    build: function () {
      __H.fresh(.8);
      const c = __H.add({ type: 'text', track: 'text', start: 0, dur: 8, text: 'حركة', p: { font: 'Cairo', size: 90, col: '#ffffff', x: .5, y: .5, anim: 'fadeUp' } });
      S.sel = c.id; buildTL(); insp();
      return { clip: c.id };
    },
    mutate: function () { const c = sel(); const before = c.dur; c.dur = 3; buildTL(); req(); return { before, after: c.dur } }
  },
  {
    id: 'track_hid', what: 'عين المسار (tr.hid): إخفاء مسار',
    build: function () {
      __H.fresh(1);
      const c = __H.add({ type: 'shape', track: 'shape', kind: 'rect', start: 0, dur: 8, p: { col: '#e02020', w: .8, h: .8, x: .5, y: .5, soft: false } });
      S.sel = c.id; buildTL(); insp();
      return { clip: c.id, track: c.track };
    },
    mutate: function () {
      const c = sel(); const tr = S.tracks.find(t => t.id === c.track); const before = !!tr.hid;
      tr.hid = true; buildTL(); req(); return { before, after: !!tr.hid };
    }
  },
  {
    id: 'track_op', what: 'شفافية المسار (tr.op)',
    build: function () {
      __H.fresh(1);
      const c = __H.add({ type: 'shape', track: 'shape', kind: 'rect', start: 0, dur: 8, p: { col: '#e02020', w: .8, h: .8, x: .5, y: .5, soft: false } });
      S.sel = c.id; buildTL(); insp();
      return { clip: c.id, track: c.track };
    },
    mutate: function () {
      const c = sel(); const tr = S.tracks.find(t => t.id === c.track); const before = tr.op;
      tr.op = .3; req(); return { before, after: tr.op, inTracks: S.tracks.indexOf(tr) };
    }
  },
  {
    id: 'clip_dur_trOut', what: 'مدة كليب مع انتقال خروج (c.dur): ذيل التلاشي',
    build: function () {
      __H.fresh(7.6);
      const c = __H.add({ type: 'shape', track: 'shape', kind: 'rect', start: 0, dur: 8, p: { col: '#e02020', w: .8, h: .8, x: .5, y: .5, soft: false } });
      c.trOut = 'fade'; c.trD = 1;
      S.sel = c.id; buildTL(); insp();
      return { clip: c.id };
    },
    mutate: function () { const c = sel(); const before = c.dur; c.dur = 9.5; buildTL(); req(); return { before, after: c.dur } }
  },
  {
    id: 'track_solo', what: 'سولو مسار (tr.solo)',
    build: function () {
      __H.fresh(1);
      const a = __H.add({ type: 'shape', track: 'shape', kind: 'rect', start: 0, dur: 8, p: { col: '#e02020', w: .8, h: .8, x: .5, y: .5, soft: false } });
      const b = __H.add({ type: 'shape', track: 'shape', kind: 'circle', start: 0, dur: 8, p: { col: '#2050ff', w: .5, h: .5, x: .5, y: .5, soft: false } });
      S.sel = b.id; buildTL(); insp();
      return { clip: b.id, track: b.track, otherTrack: a.track };
    },
    mutate: function () {
      const c = sel(); const tr = S.tracks.find(t => t.id === c.track);
      tr.solo = true; req(); return { after: !!tr.solo };
    }
  },
  {
    id: 'track_blend', what: 'دمج المسار (tr.blend) فوق محتوى تحته',
    build: function () {
      __H.fresh(1);
      /* الكليب اللي بيتضاف الأول بياخد المسار الأعلى (بيترسم آخر حاجة = فوق) */
      const top = __H.add({ type: 'shape', track: 'shape', kind: 'rect', start: 0, dur: 8, p: { col: '#2050ff', w: .5, h: .5, x: .5, y: .5, soft: false } });
      const under = __H.add({ type: 'shape', track: 'shape', kind: 'rect', start: 0, dur: 8, p: { col: '#c02020', w: 1, h: 1, x: .5, y: .5, soft: false } });
      S.sel = top.id; buildTL(); insp();
      return { clip: top.id, track: top.track, underTrack: under.track, distinct: String(top.track) !== String(under.track) };
    },
    mutate: function () {
      const c = sel(); const tr = S.tracks.find(t => t.id === c.track);
      tr.blend = 'screen'; req(); return { after: tr.blend };
    }
  },
  {
    id: 'clip_track', what: 'نقل الكليب لمسار تاني (c.track)',
    build: function () {
      __H.fresh(1);
      const red = __H.add({ type: 'shape', track: 'shape', kind: 'rect', start: 0, dur: 8, p: { col: '#e02020', w: .8, h: .8, x: .5, y: .5, soft: false } });
      const blue = __H.add({ type: 'shape', track: 'shape', kind: 'rect', start: 0, dur: 8, p: { col: '#2050ff', w: .4, h: .4, x: .5, y: .5, soft: false } });
      S.sel = red.id; buildTL(); insp();
      return { clip: red.id, from: red.track, to: blue.track };
    },
    mutate: function () {
      const c = sel(); const to = window.__caseBuild.to;
      c.track = to; buildTL(); req(); return { after: c.track };
    }
  },
  {
    id: 'cam_kf_add', what: 'كيفريم كاميرا 3D للكليب (c.camK3)',
    build: function () {
      __H.fresh(2);
      const c = __H.add({ type: 'shape', track: 'shape', kind: 'rect', start: 0, dur: 8, p: { col: '#e02020', w: .5, h: .5, x: .5, y: .5, soft: false, d3: true, z3: 0 } });
      c.cam3 = Object.assign(CAM3.def(), { on: true, az: 0, d: 1, fov: 50 }); c.cam3Own = true; S.camMode = 'clip'; c.camK3 = []; S.camK3 = [];
      S.sel = c.id; buildTL(); insp();
      return { clip: c.id, camOn: (() => { try { return CAM3.on() } catch (e) { return 'ERR' } })() };
    },
    mutate: function () {
      const c = sel(); const v = Object.assign({}, c.cam3);
      c.camK3 = [{ t: 0, v: Object.assign({}, v, { az: 0 }), e: 'lin' }, { t: 8, v: Object.assign({}, v, { az: 160 }), e: 'lin' }];
      req(); return { keys: c.camK3.length };
    }
  },
  {
    id: 'cam_kf_clear', what: 'مسح كيفريمات كاميرا الكليب (#c3c)',
    build: function () {
      __H.fresh(2);
      const c = __H.add({ type: 'shape', track: 'shape', kind: 'rect', start: 0, dur: 8, p: { col: '#e02020', w: .5, h: .5, x: .5, y: .5, soft: false, d3: true, z3: 0 } });
      c.cam3 = Object.assign(CAM3.def(), { on: true, az: 0, d: 1, fov: 50 }); c.cam3Own = true; S.camMode = 'clip';
      const v = Object.assign({}, c.cam3);
      c.camK3 = [{ t: 0, v: Object.assign({}, v, { az: 0 }), e: 'lin' }, { t: 8, v: Object.assign({}, v, { az: 160 }), e: 'lin' }];
      S.sel = c.id; buildTL(); insp();
      return { clip: c.id, keys: c.camK3.length };
    },
    mutate: function () { const c = sel(); c.camK3 = []; req(); return { keys: 0 } }
  },
  {
    id: 'cam_orbit', what: 'مدار 360° (#c3o → orbit360)',
    build: function () {
      __H.fresh(2);
      const c = __H.add({ type: 'shape', track: 'shape', kind: 'rect', start: 0, dur: 8, p: { col: '#e02020', w: .5, h: .5, x: .5, y: .5, soft: false, d3: true, z3: 0 } });
      c.cam3 = Object.assign(CAM3.def(), { on: true, az: 0, d: 1, fov: 50 }); c.cam3Own = true; S.camMode = 'clip'; c.camK3 = [];
      S.sel = c.id; buildTL(); insp();
      return { clip: c.id };
    },
    mutate: function () { CAM3.orbit360(); return 'orbit' }
  },
  {
    id: 'cam_to_project', what: 'كاميرا الكليب بقت للمشروع (#c3proj)',
    build: function () {
      __H.fresh(2);
      /* كليب تاني مالوش كاميرا خاصة — شايف كاميرا المشروع. لما الكاميرا الخاصة تتشال،
         الكليب ده بيتحوّل لكاميرا المشروع اللي واخدة إعدادات الكليب الأول ⇒ الفريم بيتغير */
      __H.add({ type: 'shape', track: 'shape', kind: 'rect', start: 0, dur: 8, p: { col: '#2050ff', w: .35, h: .35, x: .7, y: .3, soft: false, d3: true, z3: 200 } });
      const c = __H.add({ type: 'shape', track: 'shape', kind: 'rect', start: 0, dur: 8, p: { col: '#e02020', w: .5, h: .5, x: .3, y: .6, soft: false, d3: true, z3: 0 } });
      S.cam3 = Object.assign(CAM3.def(), { on: true, az: 0, d: 1, fov: 50 }); S.camK3 = [];
      c.cam3 = Object.assign(CAM3.def(), { on: true, az: 70, d: 1, fov: 50 }); c.cam3Own = true; c.camK3 = []; S.camMode = 'clip';
      S.sel = c.id; buildTL(); insp();
      return { clip: c.id };
    },
    mutate: function () {
      const c = sel();
      S.cam3 = Object.assign(CAM3.def(), c.cam3 || {}); S.camK3 = (c.camK3 || []).map(k => ({ t: k.t, v: Object.assign({}, k.v), e: k.e }));
      S.camMode = 'project'; delete c.cam3Own; req(); return 'toProject';
    }
  },
  {
    id: 'cam_kf_del', what: 'مسح كيفريم كاميرا (#c3d → kfDel)',
    build: function () {
      __H.fresh(2);
      const c = __H.add({ type: 'shape', track: 'shape', kind: 'rect', start: 0, dur: 8, p: { col: '#e02020', w: .5, h: .5, x: .5, y: .5, soft: false, d3: true, z3: 0 } });
      c.cam3 = Object.assign(CAM3.def(), { on: true, az: 0, d: 1, fov: 50 }); c.cam3Own = true; S.camMode = 'clip';
      const v = Object.assign({}, c.cam3);
      c.camK3 = [{ t: 0, v: Object.assign({}, v, { az: 0 }), e: 'lin' }, { t: 2, v: Object.assign({}, v, { az: 160 }), e: 'lin' }];
      S.sel = c.id; buildTL(); insp();
      return { clip: c.id, keys: c.camK3.length };
    },
    mutate: function () { CAM3.kfDel(); return { keys: (sel().camK3 || []).length } }
  },
  /* ---- ضوابط سلبية: لازم تطلع صفر فرق في (ج) كمان ---- */
  {
    id: 'neg_name', what: 'ضابط: c.name (اسم الكليب)',
    build: function () {
      __H.fresh(1);
      const c = __H.add({ type: 'shape', track: 'shape', kind: 'rect', start: 0, dur: 8, p: { col: '#e02020', w: .8, h: .8, x: .5, y: .5, soft: false } });
      S.sel = c.id; buildTL(); insp();
      return { clip: c.id };
    },
    mutate: function () { const c = sel(); c.name = 'اسم تاني'; req(); return 'model' }
  },
  {
    id: 'neg_opacity', what: 'ضابط: c.opacity (حقل أعلى الكليب)',
    build: function () {
      __H.fresh(1);
      const c = __H.add({ type: 'shape', track: 'shape', kind: 'rect', start: 0, dur: 8, p: { col: '#e02020', w: .8, h: .8, x: .5, y: .5, soft: false } });
      S.sel = c.id; buildTL(); insp();
      return { clip: c.id };
    },
    mutate: function () { const c = sel(); c.opacity = .25; req(); return 'model' }
  },
  {
    id: 'neg_speed', what: 'ضابط: c.speed (حقل أعلى الكليب)',
    build: function () {
      __H.fresh(1);
      const c = __H.add({ type: 'shape', track: 'shape', kind: 'rect', start: 0, dur: 8, p: { col: '#e02020', w: .8, h: .8, x: .5, y: .5, soft: false } });
      S.sel = c.id; buildTL(); insp();
      return { clip: c.id };
    },
    mutate: function () { const c = sel(); c.speed = 2.5; req(); return 'model' }
  }
];

const rows = [];
for (const cs of CASES) {
  if (ONLY.length && !ONLY.includes(cs.id)) continue;
  const row = { id: cs.id, what: cs.what };
  try {
    row.build = await page.evaluate(async (src) => {
      window.__caseBuild = await (new Function('return (' + src + ')')())();
      return window.__caseBuild;
    }, cs.build.toString());
    await page.evaluate(() => __H.frames());
    row.size = await page.evaluate(() => __H.base());
    row.pngA = save(cs.id + '-A', await page.evaluate(() => __H.png()));

    row.mutateHow = await page.evaluate(async (src) => {
      const r = await (new Function('return (' + src + ')')())();
      await __H.frames();
      return r;
    }, cs.mutate.toString());
    row.diffUser = await page.evaluate(() => __H.cmp('__A'));
    row.pngB = save(cs.id + '-B', await page.evaluate(() => __H.png()));

    await page.evaluate(() => { __H.force(); });
    row.diffForced = await page.evaluate(() => __H.cmp('__A'));
    row.pngC = save(cs.id + '-C', await page.evaluate(() => __H.png()));
  } catch (e) {
    row.error = String(e).slice(0, 400);
  }
  rows.push(row);
  const st = row.error ? 'ERR' : (row.diffUser === 0 && row.diffForced > 0 ? 'SKIPPED-BUG' : (row.diffForced > 0 ? 'drawn' : 'no-pixel-change'));
  console.log(`${cs.id.padEnd(14)} user=${String(row.diffUser).padStart(7)} forced=${String(row.diffForced).padStart(7)}  ${st}${row.error ? '  ' + row.error : ''}`);
}

/* ---------- الأداء ---------- */
const perf = await page.evaluate(async () => {
  __H.fresh(1);
  S.dur = 20;
  for (let i = 0; i < 12; i++) {
    __H.add({ type: 'shape', track: 'shape', kind: 'rect', start: i * 1.2, dur: 3, p: { col: '#2050c0', w: .3, h: .3, x: .1 + (i % 5) * .18, y: .3 + (i % 3) * .2, soft: false } });
  }
  for (let i = 0; i < 10; i++) {
    __H.add({ type: 'text', track: 'text', start: i * 1.5, dur: 2.5, text: 'نص ' + i, p: { font: 'Cairo', size: 40, col: '#ffffff', x: .5, y: .2 + (i % 4) * .2, anim: i === 0 ? 'fadeUp' : 'none' } });
  }
  for (let i = 0; i < 8; i++) {
    __H.add({ type: 'shape', track: 'shape', kind: 'circle', start: i * 1.7, dur: 3, p: { col: '#c02020', w: .2, h: .2, x: .2 + (i % 4) * .2, y: .5 } });
  }
  S.t = 2; buildTL();
  await __H.frames();

  let draws = 0, frames = 0;
  const rawRender = window.renderNow;
  window.renderNow = function () { frames++; return rawRender.apply(this, arguments) };
  const rawClip = window.drawClipMB;
  window.drawClipMB = function () { draws++; return rawClip.apply(this, arguments) };

  let playErr = '';
  const measurePlay = (secs) => new Promise(res => {
    draws = 0; frames = 0; S.t = 0; S.playing = false; try { renderNow() } catch (e) { }
    let manual = false;
    try { play() } catch (e) { playErr = String(e).slice(0, 160); manual = true }
    if (manual) {
      S.playing = true;
      const t0 = performance.now();
      const tick = () => {
        if (performance.now() - t0 > secs * 1000) { S.playing = false; return res({ d: draws, f: frames }) }
        S.t = Math.min(S.dur, (performance.now() - t0) / 1000);
        try { renderNow() } catch (e) { }
        requestAnimationFrame(tick);
      };
      return requestAnimationFrame(tick);
    }
    setTimeout(() => { try { pause() } catch (e) { } res({ d: draws, f: frames }) }, secs * 1000);
  });
  const play1 = await measurePlay(3);
  const play2 = await measurePlay(3);
  const playSec = (r) => ({ clipDrawsPerSec: +(r.d / 3).toFixed(1), framesPerSec: +(r.f / 3).toFixed(1) });

  /* المشهد واقف: ٦٠ طلب رسم من غير أي تغيير — المفروض صفر كليب يترسم */
  let idleDraws = 0;
  window.drawClipMB = function () { idleDraws++; return rawClip.apply(this, arguments) };
  const sigRun = () => { const t = performance.now(); for (let i = 0; i < 300; i++) { try { req() } catch (e) { } renderNow() } return (performance.now() - t) / 300 };
  const sigMsA = sigRun(), sigMsB = sigRun();
  const idleMs = Math.min(sigMsA, sigMsB);
  window.drawClipMB = rawClip;
  window.renderNow = rawRender;

  let sigLen = 0;
  try { sigLen = String(_rSig || '').length } catch (e) { }

  return { playErr, typeofDraw: typeof window.draw, typeofRenderNow: typeof window.renderNow, clips: S.clips.length, tracks: S.tracks.length, play: [playSec(play1), playSec(play2)], idleDraws, sigMsPerCall: +idleMs.toFixed(4), sigMsRuns: [+sigMsA.toFixed(4), +sigMsB.toFixed(4)], sigLen };
});

console.log('');
console.log('perf:', JSON.stringify(perf));
const report = { when: new Date().toISOString(), cases: rows, perf, pageErrors: pageErrors.slice(0, 10) };
fs.writeFileSync(path.join(OUT, 'report.json'), JSON.stringify(report, null, 2));
console.log('report: ' + path.join(OUT, 'report.json'));

await browser.close();
srv.close();
