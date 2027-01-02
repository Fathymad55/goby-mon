#!/usr/bin/env node
/* tools/cam3-parallax-measure.mjs — قياس ثبات المقاس في البارالاكس بالبكسل.
   بيحط مربع ٢٠٠×٢٠٠ على طبقة واحدة، بيرسم الفريم بالمسار الحقيقي
   (renderNow → draw → CAM3.render)، وبيقيس عرض/ارتفاع المربع على الكانفس
   عند كل زاوية وكل عمق. الرقم الصح = ٢٠٠×٢٠٠ في كل الخانات.

   node tools/cam3-parallax-measure.mjs
   node tools/cam3-parallax-measure.mjs --angles 0,10,22.5,39 --depths -300,0,300 --el 0
   node tools/cam3-parallax-measure.mjs --shots 22.5     (لقطة فريم لكل عمق عند الزاوية دي)
*/
import fs from 'fs';
import path from 'path';
import http from 'http';
import { fileURLToPath } from 'url';

const args = process.argv.slice(2);
const opt = (k, d) => { const i = args.indexOf('--' + k); return i >= 0 ? args[i + 1] : d; };
const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'app');
const OUT = opt('outdir', '/tmp/cam3-parallax');
const PORT = +opt('port', 8937);
const ANGLES = (opt('angles', '0,10,22.5,39')).split(',').map(Number);
const DEPTHS = (opt('depths', '-300,0,300')).split(',').map(Number);
const EL = +opt('el', 0);
const W = +opt('w', 1280), H = +opt('h', 720);
const SQ = +opt('sq', 200);
const SC3 = +opt('sc3', 0.5);   /* مقاس الطبقة: أقل من الكادر عشان ما تبقاش طبقة تغطية (covK) */
const SHOT = opt('shots', '');
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.ttf': 'font/ttf', '.mp4': 'video/mp4', '.webm': 'video/webm', '.wasm': 'application/wasm', '.mp3': 'audio/mpeg' };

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
/* المحرّك التلقائي بيغيّر دقة المعاينة حسب سرعة الرسم (بيأثر على قياس البكسل)، فبنقفله */
await page.evaluate(() => { try { window.pqSet = function () { S.q = 1; sizeCanvas(); try { _rSig = '' } catch (e) { } }; window.__pqCeil = 1; } catch (e) { } });

/* مشهد القياس: طبقة واحدة محتواها كانفاس بمقاس الكادر فيه مربع أبيض في النص */
await page.evaluate(async (cfg) => {
  const cv = document.getElementById('cv');
  S.clips = []; S.media = []; S.sel = null; S.msel = []; S.playing = false;
  S.dur = 1; S.t = 0; S.w = cfg.W; S.h = cfg.H; S.q = 1;
  S.camMode = 'project'; S.camK3 = []; S.camK = []; S.tracks = [{ id: 1, name: 'مسار 1' }];
  /* دقة المعاينة بتتغيّر لوحدها حسب سرعة الرسم — بنثبّتها على ١ عشان كل القياسات على نفس المقاس */
  try { localStorage.setItem('goby_pq_manual', '1'); localStorage.setItem('goby_pq', '1') } catch (e) { }
  try { if (typeof pqSet === 'function') pqSet(1, true) } catch (e) { }
  S.q = 1; try { sizeCanvas() } catch (e) { }
  const cn = document.createElement('canvas'); cn.width = cfg.W; cn.height = cfg.H;
  const g = cn.getContext('2d');
  g.clearRect(0, 0, cfg.W, cfg.H);
  g.fillStyle = '#ffffff';
  const sq = cfg.SQ / cfg.SC3;   /* المربع في محتوى الطبقة، وبعد تصغير الطبقة بيطلع SQ على الشاشة */
  g.fillRect((cfg.W - sq) / 2, (cfg.H - sq) / 2, sq, sq);
  const im = new Image(); im.src = cn.toDataURL('image/png');
  await new Promise(r => { im.onload = r; setTimeout(r, 1500) });
  window.__sqImg = im;
  window.__mkClip = (z) => ({ id: 'sq' + Math.random().toString(36).slice(2, 8), type: 'media', track: 1, start: 0, dur: 1,
    el: window.__sqImg, p: { fit: 'cover', d3: true, z3: z, sc3: cfg.SC3, rw: 1, rh: 1, x: .5, y: .5 } });
  S.clips = [window.__mkClip(0)];
  S.cam3 = Object.assign(CAM3.def(), { on: true, az: 0, el: 0, d: 1, fov: 50, proj: 1, mblur: 0, dof: 0 });
  try { _rSig = ''; renderNow() } catch (e) { }
  await new Promise(r => setTimeout(r, 300));
}, { W, H, SQ, SC3 });

/* قياس: عرض/ارتفاع/مركز المربع الأبيض بالبكسل على الفريم */
const measure = async (cfg) => page.evaluate(async (cfg) => {
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  const cv = document.getElementById('cv'), cx = cv.getContext('2d');
  const out = [];
  for (const z of cfg.depths) for (const az of cfg.angles) {
    S.clips = [window.__mkClip(z)];
    S.cam3 = Object.assign(CAM3.def(), { on: true, az: az, el: cfg.el, d: 1, fov: 50, proj: 1, mblur: 0, dof: 0 });
    S.camK3 = []; S.t = 0; S.q = 1;
    try { sizeCanvas() } catch (e) { }
    { const cve = document.getElementById('cv'); if (cve.width !== cfg.W || cve.height !== cfg.H) { cve.width = cfg.W; cve.height = cfg.H } }
    try { _rSig = '' } catch (e) { }
    let img = null, Wd = 0, Hd = 0;
    for (let attempt = 0; attempt < 3; attempt++) {
      try { renderNow() } catch (e) { }
      await sleep(attempt ? 350 : 120);
      Wd = cv.width; Hd = cv.height;
      img = cx.getImageData(0, 0, Wd, Hd).data;
      let any = false;
      for (let i = 0; i < img.length; i += 4 * 37) { if (img[i] > 200 && img[i + 1] > 200 && img[i + 2] > 200) { any = true; break } }
      if (any) break;
    }
    if (!img) { out.push({ z, az, err: 'no frame' }); continue }
    let x0 = 1e9, y0 = 1e9, x1 = -1, y1 = -1, n = 0;
    for (let y = 0; y < Hd; y++) for (let x = 0; x < Wd; x++) {
      const o = (y * Wd + x) * 4;
      if (img[o + 3] > 200 && img[o] > 200 && img[o + 1] > 200 && img[o + 2] > 200) {
        n++; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y;
      }
    }
    const sc = cfg.W / Math.max(1, Wd);
    out.push({ z, az, k: +sc.toFixed(3), w: n ? +((x1 - x0 + 1) * sc).toFixed(1) : 0, h: n ? +((y1 - y0 + 1) * sc).toFixed(1) : 0, cx: n ? +((x0 + x1) / 2).toFixed(1) : null, cy: n ? +((y0 + y1) / 2).toFixed(1) : null, px: n, W: Wd, H: Hd });
  }
  return out;
}, { depths: DEPTHS, angles: ANGLES, el: EL, W, H });

const rows = await measure({});
const res = { angles: ANGLES, depths: DEPTHS, el: EL, sq: SQ, sc3: SC3, W, H, errors, rows };

/* جدول: العمق في الصفوف، الزاوية في الأعمدة */
console.log('\nمربع ' + SQ + '×' + SQ + ' — الرقم الصح ٢٠٠×٢٠٠ في كل خانة (el=' + EL + '°)\n');
console.log(['العمق'.padEnd(8), ...ANGLES.map(a => (a + '°').padStart(14))].join(''));
for (const z of DEPTHS) {
  const cells = ANGLES.map(a => {
    const r = rows.find(x => x.z === z && x.az === a);
    if (!r || r.err) return '—'.padStart(14);
    return ((r.w + '×' + r.h).padStart(9) + ' ' + (r.cx + ',' + r.cy)).padStart(14);
  });
  console.log([String(z).padEnd(8), ...cells].join(''));
}
fs.writeFileSync(path.join(OUT, 'measure.json'), JSON.stringify(res, null, 1));

if (SHOT) {
  const az = +SHOT;
  for (const z of DEPTHS) {
    await page.evaluate(async (cfg) => {
      S.clips = [window.__mkClip(cfg.z)];
      S.cam3 = Object.assign(CAM3.def(), { on: true, az: cfg.az, el: cfg.el, d: 1, fov: 50, proj: 1, mblur: 0, dof: 0 });
      S.camK3 = []; S.t = 0; S.q = 1; try { _rSig = '' } catch (e) { }
      try { renderNow() } catch (e) { } await new Promise(r => setTimeout(r, 250));
    }, { z, az, el: EL });
    const png = await page.evaluate(() => document.getElementById('cv').toDataURL('image/png').split(',')[1]);
    const f = path.join(OUT, `parallax-z${z}-az${az}.png`);
    fs.writeFileSync(f, Buffer.from(png, 'base64'));
    console.log('صورة ' + f);
  }
}

if (errors.length) console.log('\nأخطاء الصفحة:\n' + errors.slice(0, 8).join('\n'));
await browser.close(); srv.close();
