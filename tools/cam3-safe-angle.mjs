#!/usr/bin/env node
/* tools/cam3-safe-angle.mjs — قياس حد المدار الآمن لكاميرا 3D بالبكسل.
   بيبني مشهد فيه طبقة بتغطي الكادر بالظبط، بيشغّل الكاميرا بزاوية، بيرسم الفريم
   بالمسار الحقيقي (renderNow → draw → CAM3.render)، وبيعدّ البكسلات السودة في
   أربع كورنرات 160×160 على الدقة الكاملة + على إطار الفريم.

   سواد الكورنرات = أسوأ كورنر من الأربعة (ده اللي المستخدم بيشوفه).
   الحد الآمن = آخر زاوية سواد الكورنرات فيها صفر بالبكسل.

   node tools/cam3-safe-angle.mjs --mode sweep  --aspects 16:9,9:16,4:5,1:1
   node tools/cam3-safe-angle.mjs --mode limits --aspects 16:9,9:16,4:5,1:1 --ds 0.4,0.6,0.8,1,1.5,2,3
   node tools/cam3-safe-angle.mjs --mode shots --shots 16:9@38,16:9@39
*/
import fs from 'fs';
import path from 'path';
import http from 'http';
import { fileURLToPath } from 'url';

const args = process.argv.slice(2);
const opt = (k, d) => { const i = args.indexOf('--' + k); return i >= 0 ? args[i + 1] : d; };
const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'app');
const OUT = opt('outdir', '/tmp/cam3-safe');
const MODE = opt('mode', 'sweep');
const PORT = +opt('port', 8931);
const ASPECTS = (opt('aspects', '16:9,9:16,4:5,1:1')).split(',');
const DS = (opt('ds', '1')).split(',').map(Number);
const FOVS = (opt('fovs', '50')).split(',').map(Number);
const ANGLES = (opt('angles', '5,18,25,-25,35,45,60')).split(',').map(Number);
const SHOTS = (opt('shots', '')).split(',').filter(Boolean);
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.mp4': 'video/mp4', '.webm': 'video/webm', '.wasm': 'application/wasm', '.mp3': 'audio/mpeg' };

fs.mkdirSync(OUT, { recursive: true });

const srv = await new Promise(res => {
  const s = http.createServer((q, r) => {
    let u = decodeURIComponent(q.url.split('?')[0]); if (u === '/') u = '/index.html';
    fs.readFile(path.join(ROOT, u), (e, b) => {
      if (e) return r.writeHead(404).end('nf');
      r.writeHead(200, { 'Content-Type': MIME[path.extname(u).toLowerCase()] || 'application/octet-stream' }); r.end(b);
    });
  });
  s.listen(PORT, '127.0.0.1', () => res(s));
});

const puppeteer = (await import('puppeteer-core')).default;
const browser = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', args: ['--no-sandbox', '--disable-dev-shm-usage', '--enable-unsafe-swiftshader'] });
const page = await browser.newPage();
await page.setViewport({ width: 1600, height: 900 });
const errors = []; page.on('pageerror', e => errors.push(String(e).slice(0, 300)));
await page.goto(`http://127.0.0.1:${PORT}/index.html`, { waitUntil: 'load', timeout: 180000 });
await page.waitForFunction('window.S && window.S.clips && window.CAM3 && typeof renderNow==="function"', { timeout: 180000 });
await new Promise(r => setTimeout(r, 2500));

const SIZE = { '16:9': [1920, 1080], '9:16': [1080, 1920], '4:5': [1080, 1350], '1:1': [1080, 1080], '4:3': [1440, 1080], '21:9': [2520, 1080] };

const setup = async (cfg) => page.evaluate(async (cfg) => {
  const cv = document.getElementById('cv');
  S.clips = []; S.media = []; S.sel = null; S.msel = []; S.playing = false;
  S.dur = 1; S.t = 0; S.w = cfg.w; S.h = cfg.h; S.q = 1;
  S.camMode = 'project'; S.camK3 = []; S.camK = []; S.tracks = [{ id: 1, name: 'مسار 1' }];
  try { sizeCanvas() } catch (e) { }
  if (!window.__coverImg || window.__coverW !== cfg.w || window.__coverH !== cfg.h) {
    const cn = document.createElement('canvas'); cn.width = cfg.w; cn.height = cfg.h;
    const g = cn.getContext('2d');
    g.fillStyle = '#26b34a'; g.fillRect(0, 0, cfg.w, cfg.h);
    g.strokeStyle = '#ffffff'; g.lineWidth = 8;
    for (let x = 0; x <= cfg.w; x += 120) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, cfg.h); g.stroke() }
    for (let y = 0; y <= cfg.h; y += 120) { g.beginPath(); g.moveTo(0, y); g.lineTo(cfg.w, y); g.stroke() }
    const im = new Image(); im.src = cn.toDataURL('image/png');
    await new Promise(r => { im.onload = r; setTimeout(r, 1500) });
    window.__coverImg = im; window.__coverW = cfg.w; window.__coverH = cfg.h;
  }
  window.__mkClip = () => ({ id: 'cover' + Math.random().toString(36).slice(2, 8), type: 'media', track: 1, start: 0, dur: 1,
    el: window.__coverImg, p: { fit: 'stretch', d3: true, z3: 0, rw: 1, rh: 1, cx: .5, cy: .5 } });
  S.cam3 = Object.assign(CAM3.def(), { on: true, az: 0, el: 0, d: cfg.d, fov: cfg.fov, proj: 1, mblur: 0, dof: 0 });
  S.q = 1; try { sizeCanvas() } catch (e) { }
  /* فريم تسخين: أول رسم بعد تغيير المقاس ممكن يطلع فاضي، فبنرميه قبل أي قياس */
  S.clips = [window.__mkClip()];
  try { _rSig = ''; renderNow() } catch (e) { }
  await new Promise(r => setTimeout(r, 260));
  return { w: cv.width, h: cv.height };
}, cfg);

/* قياس مجموعة زوايا في نداء واحد. لكل زاوية كليب جديد عشان كاش الأوفرسكان
   ما يعيدش استخدام حساب زاوية تانية. */
const measureMany = async (cfg) => page.evaluate(async (cfg) => {
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  const cv = document.getElementById('cv'), cx = cv.getContext('2d');
  const out = [];
  for (const az of cfg.azs) {
    S.clips = [window.__mkClip()];
    S.cam3 = Object.assign(CAM3.def(), { on: true, az: az, el: cfg.el || 0, d: cfg.d, fov: cfg.fov, proj: 1, mblur: 0, dof: 0 });
    S.camK3 = []; S.t = 0; S.q = 1;
    try { _rSig = '' } catch (e) { }
    let img = null, W = 0, H = 0;
    /* فريم فاضي تمامًا = رسم لسه ما لحقش (مش سواد حقيقي)، بنعيده مرة بمهلة أطول */
    for (let attempt = 0; attempt < 3; attempt++) {
      try { renderNow() } catch (e) { }
      await sleep(attempt ? 350 : 110);
      W = cv.width; H = cv.height;
      img = cx.getImageData(0, 0, W, H).data;
      let any = false;
      for (let i = 3; i < img.length; i += 4 * 37) { if (img[i] > 0) { any = true; break } }
      if (any) break;
    }
    if (!img) { out.push({ az, err: 'no frame' }); continue }
    const dark = o => (img[o + 3] < 250) || (0.299 * img[o] + 0.587 * img[o + 1] + 0.114 * img[o + 2] < 12);
    const P = 160;
    const patches = [[0, 0], [W - P, 0], [0, H - P], [W - P, H - P]];
    let worst = 0, sum = 0;
    for (const [x0, y0] of patches) {
      let cb = 0;
      for (let y = y0; y < y0 + P; y++) for (let x = x0; x < x0 + P; x++) if (dark((y * W + x) * 4)) cb++;
      const pc = 100 * cb / (P * P); sum += pc; if (pc > worst) worst = pc;
    }
    let eb = 0, en = 0;
    const ring = (x0, y0, x1, y1) => { for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) { en++; if (dark((y * W + x) * 4)) eb++ } };
    ring(0, 0, W, 3); ring(0, H - 3, W, H); ring(0, 3, 3, H - 3); ring(W - 3, 3, W, H - 3);
    let ab = 0, at2 = 0;
    for (let i = 0; i < img.length; i += 4 * 7) { at2++; if (dark(i)) ab++ }
    out.push({ az, corner: +worst.toFixed(2), cornerAvg: +(sum / 4).toFixed(2), edge: +(100 * eb / en).toFixed(2), frame: +(100 * ab / at2).toFixed(2), W, H });
  }
  return out;
}, cfg);

const results = { mode: MODE, errors, rows: [] };
const pad = n => String(n).padStart(2, ' ');

if (MODE === 'sweep') {
  for (const a of ASPECTS) {
    const [w, h] = SIZE[a];
    for (const d of DS) for (const fov of FOVS) {
      await setup({ w, h, d, fov });
      const rs = await measureMany({ azs: ANGLES, d, fov });
      for (const r of rs) {
        results.rows.push({ aspect: a, d, fov, ...r });
        console.log(`${a} d=${d} fov=${fov} az=${pad(r.az)}° → كورنرات ${pad(r.corner)}% إطار ${pad(r.edge)}% كادر ${pad(r.frame)}%`);
      }
    }
  }
}

if (MODE === 'limits') {
  for (const a of ASPECTS) {
    const [w, h] = SIZE[a];
    for (const d of DS) for (const fov of FOVS) {
      await setup({ w, h, d, fov });
      /* خطوة ٥° لحد أول سواد، وبعدين ١° على الأربع درجات اللي قبله */
      let last = 0, bad = null;
      const coarse = []; for (let az = 5; az <= 89; az += 5) coarse.push(az);
      const rc = await measureMany({ azs: coarse, d, fov });
      const firstBad = rc.find(r => r.corner > 0);
      if (!firstBad) { last = 89; }
      else {
        const top = firstBad.az;
        const fine = []; for (let az = Math.max(1, top - 5); az < top; az++) fine.push(az);
        const rf = fine.length ? await measureMany({ azs: fine, d, fov }) : [];
        last = Math.max(...rf.filter(r => r.corner === 0).map(r => r.az), 0);
        bad = { az: top, corner: firstBad.corner, edge: firstBad.edge };
      }
      results.rows.push({ aspect: a, d, fov, safe: last, bad, px: [w, h] });
      console.log(`${a} d=${d} fov=${fov} → الحد الآمن ${last}°   (أول سواد: ${bad ? bad.az + '° كورنرات ' + bad.corner + '%' : 'مفيش لحد ٨٩°'})`);
    }
  }
}

if (MODE === 'scan') {
  const FROM = +opt('from', 30), TO = +opt('to', 60), STEP = +opt('step', 1);
  for (const a of ASPECTS) {
    const [w, h] = SIZE[a];
    for (const d of DS) for (const fov of FOVS) {
      await setup({ w, h, d, fov });
      const azs = []; for (let az = FROM; az <= TO; az += STEP) azs.push(az);
      const rs = await measureMany({ azs, d, fov });
      let safe = 0, bad = null;
      for (const r of rs) {
        results.rows.push({ aspect: a, d, fov, ...r });
        console.log(`${a} d=${d} fov=${fov} az=${pad(r.az)}° → كورنرات ${pad(r.corner)}% إطار ${pad(r.edge)}% كادر ${pad(r.frame)}%`);
        if (!bad && r.corner > 0) bad = r;
        if (!bad) safe = r.az;
      }
      results.summary = results.summary || [];
      results.summary.push({ aspect: a, d, fov, safe, bad: bad ? { az: bad.az, corner: bad.corner } : null });
      console.log(`>>> ${a} d=${d} fov=${fov}: الحد الآمن ${safe}° — أول سواد ${bad ? bad.az + '° (' + bad.corner + '%)' : '—'}`);
    }
  }
}

if (MODE === 'shots') {
  results.shots = [];
  for (const s of SHOTS) {
    const [a, azs] = s.split('@'); const az = +azs; const [w, h] = SIZE[a];
    const d = +(s.split('@')[2] || 1);
    await setup({ w, h, d, fov: 50 });
    const r = (await measureMany({ azs: [az], d, fov: 50 }))[0];
    const png = await page.evaluate(() => document.getElementById('cv').toDataURL('image/png').split(',')[1]);
    const f = path.join(OUT, `frame-${a.replace(':', 'x')}-az${az}-d${d}.png`);
    fs.writeFileSync(f, Buffer.from(png, 'base64'));
    results.shots.push({ aspect: a, az, d, file: f, corner: r.corner, edge: r.edge });
    console.log(`صورة ${f} — كورنرات ${r.corner}% إطار ${r.edge}%`);
  }
}

fs.writeFileSync(path.join(OUT, `result-${MODE}.json`), JSON.stringify(results, null, 1));
await browser.close(); srv.close();
