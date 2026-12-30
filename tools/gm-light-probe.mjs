#!/usr/bin/env node
/* tools/gm-light-probe.mjs — قياس إضاءة 3D في مشهد كاميرا 3D.
   بيبني مشهد بطبقات على أعماق مختلفة، بيرسمه في المعاينة الحقيقية (نفس draw)،
   وبيقيس متوسط السطوع YAVG لكل طبقة على حدة من بكسلات الكادر.
   كمان: تصدير MP4 وقياس نفس المناطق في الفريم المصدَّر، وحفظ/فتح المشروع.

   node tools/gm-light-probe.mjs --outdir /tmp/gm-light --tag before|after [--scenes depth,side,mixed,export,saveload]
*/
import fs from 'fs'; import path from 'path'; import http from 'http'; import { spawnSync } from 'child_process';
const args = process.argv.slice(2);
const opt = (k, d) => { const i = args.indexOf('--' + k); return i >= 0 ? args[i + 1] : d; };
const OUT = opt('outdir', '/tmp/gm-light'); fs.mkdirSync(OUT, { recursive: true });
const TAG = opt('tag', 'run');
const SCENES = (opt('scenes', 'depth,side,mixed,export,saveload')).split(',');
const PORT = +opt('port', 8919);
const ROOT = path.join(path.dirname(new URL(import.meta.url).pathname), '..', 'app');
const FF = process.env.FFMPEG || 'ffmpeg';
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.mp4': 'video/mp4', '.webm': 'video/webm', '.wasm': 'application/wasm', '.mp3': 'audio/mpeg' };
const srv = await new Promise(res => { const s = http.createServer((q, r) => {
  if (q.method === 'POST' && q.url.startsWith('/upload')) { const p = new URL(q.url, 'http://x').searchParams.get('path'); const ch = []; q.on('data', c => ch.push(c)); q.on('end', () => { fs.mkdirSync(path.dirname(p), { recursive: true }); fs.writeFileSync(p, Buffer.concat(ch)); r.writeHead(200).end('ok') }); return }
  let u = decodeURIComponent(q.url.split('?')[0]); if (u === '/') u = '/index.html';
  fs.readFile(path.join(ROOT, u), (e, b) => { if (e) return r.writeHead(404).end('nf'); r.writeHead(200, { 'Content-Type': MIME[path.extname(u).toLowerCase()] || 'application/octet-stream' }); r.end(b) }) });
  s.listen(PORT, '127.0.0.1', () => res(s)) });

const puppeteer = (await import('puppeteer-core')).default;
const browser = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', args: ['--no-sandbox', '--disable-dev-shm-usage', '--enable-unsafe-swiftshader'] });
const page = await browser.newPage();
await page.setViewport({ width: 1600, height: 900 });
const errors = []; page.on('pageerror', e => errors.push(String(e).slice(0, 300)));
await page.goto(`http://127.0.0.1:${PORT}/index.html`, { waitUntil: 'load', timeout: 180000 });
await page.waitForFunction('window.S && window.S.clips && window.EXPV3', { timeout: 180000 });
await new Promise(r => setTimeout(r, 2500));

/* المشاهد: كل مشهد بيتبني في الصفحة، بيترسم، وبيتقاس */
const SC = {
  depth: { light: true, layers: [{ y3: 230, z3: -400 }, { y3: 0, z3: 0 }, { y3: -230, z3: 400 }],
    cam: { az: 0, el: 0, d: 1, fov: 50 }, L: { lx: -1200, ly: 0, lz: 1400, lint: 2.2, lrng: 2600, lcone: 45, lshade: 0, lr: 1, lg: 1, lb: 1 } },
  depthOff: { light: false, layers: [{ y3: 230, z3: -400 }, { y3: 0, z3: 0 }, { y3: -230, z3: 400 }],
    cam: { az: 0, el: 0, d: 1, fov: 50 }, L: {} },
  side: { light: true, layers: [{ x3: -200 }, { x3: 0 }, { x3: 200 }],
    cam: { az: 0, el: 0, d: 1, fov: 50 }, L: { lx: -1500, ly: 200, lz: 900, lint: 2.5, lrng: 2600, lcone: 30, lshade: 0, lr: 1, lg: 1, lb: 1 } },
  mixed: { light: false, mixed: true, cam: { az: 18, el: 7, d: 1.1, fov: 50, dof: .5, dofF: 0, mblur: .4, proj: 1 }, L: {} }
};

const pageRun = async (cfg) => page.evaluate(async (cfg) => {
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  const cv = document.getElementById('cv'), cx = cv.getContext('2d');
  S.clips = []; S.media = []; S.sel = null; S.msel = []; S.playing = false;
  S.dur = 1; S.t = 0; S.w = 1280; S.h = 720; S.q = 1; S.camMode = 'project'; S.camK3 = []; S.camK = [];
  S.tracks = [{ id: 1, name: 'مسار 1' }];
  try { sizeCanvas() } catch (e) { }
  const cam = Object.assign((window.CAM3 && CAM3.def) ? CAM3.def() : {}, { on: true, az: 0, el: 0, d: 1, roll: 0, fov: 50, tx: 0, ty: 0, tz: 0 }, cfg.cam || {}, cfg.L || {});
  S.cam3 = cam;
  /* كل طبقة = صورة رمادية سادة على خلفية شفافة (مسار الميديا هو اللي بيرسم بلون صريح)،
     فالمنطقة المعتمة في الكادر معروفة بالظبط وبنقيس جواها. */
  const RW = .30, RH = .30;
  const mkImg = (col, rw, rh, cx, cy) => { const cn = document.createElement('canvas'); cn.width = S.w; cn.height = S.h;
    const g = cn.getContext('2d'); g.fillStyle = col; g.fillRect((cx - rw / 2) * S.w, (cy - rh / 2) * S.h, rw * S.w, rh * S.h);
    const im = new Image(); im.src = cn.toDataURL('image/png'); return im; };
  if (cfg.mixed) {
    const i1 = mkImg('#3a7bd5', RW, RH, .3, .5), i2 = mkImg('#c8a020', RW, RH, .74, .62);
    await Promise.all([i1, i2].map(im => new Promise(r => { im.onload = r; setTimeout(r, 1500) })));
    S.clips = [
      { id: 'm1', type: 'media', track: 1, start: 0, dur: 1, el: i1, p: { fit: 'stretch', d3: true, z3: -300, ry: 22 } },
      { id: 'm2', type: 'text', track: 1, start: 0, dur: 1, p: { txt: 'إضاءة 3D', size: 120, col: '#ffffff', x: .5, y: .5, d3: true, z3: 150, rx: 12 } },
      { id: 'm3', type: 'media', track: 1, start: 0, dur: 1, el: i2, p: { fit: 'stretch', d3: true, z3: 400 } }
    ];
    S.clips.forEach(c => { if (c.type === 'media') { c.p.rw = RW; c.p.rh = RH; c.p.cx = c.el === i1 ? .3 : .74; c.p.cy = c.el === i1 ? .5 : .62 } });
  } else {
    const ims = cfg.layers.map(() => mkImg('#808080', RW, RH, .5, .5));
    await Promise.all(ims.map(im => new Promise(r => { im.onload = r; setTimeout(r, 1500) })));
    S.clips = cfg.layers.map((L, i) => ({ id: 'L' + i, type: 'media', track: 1, start: 0, dur: 1, el: ims[i],
      p: { fit: 'stretch', d3: true, z3: L.z3 || 0, x3: L.x3 || 0, y3: L.y3 || 0, rw: RW, rh: RH, cx: .5, cy: .5 } }));
  }
  /* مقاس الكادر مثبّت: محرك جودة المعاينة بيغيّر S.q لوحده، وبكده البكسلات
     بتتقارن قبل/بعد على نفس المقاس بالظبط */
  S.q = 1; try { sizeCanvas() } catch (e) { }
  try { _rSig = '' } catch (e) { }
  try { renderNow() } catch (e) { return { err: String(e) } }
  await sleep(350);
  const W = cv.width, H = cv.height;
  const img = cx.getImageData(0, 0, W, H).data;
  const cm = CAM3.at(0), vp = CAM3.viewProj(cm, S.w, S.h), nT = S.tracks.length;
  const boxes = S.clips.map((c, i) => {
    const p = c.p, z = (+p.z3 || 0) + (nT - 1) * .02;
    const M = CAM3.model(S.w, S.h, z, p.rx || 0, p.ry || 0, p.x3 || 0, p.y3 || 0);
    const A = CAM3.mul(vp.VP, M);
    const pj = (x, y) => { const Wp = A[3] * x + A[7] * y + A[15]; return [((A[0] * x + A[4] * y + A[12]) / Wp + 1) * .5 * W, (1 - (A[1] * x + A[5] * y + A[13]) / Wp) * .5 * H] };
    const rx = (p.rw || .3) / 2, ry = (p.rh || .3) / 2;
    const ox = (p.cx == null ? .5 : p.cx) - .5, oy = (p.cy == null ? .5 : p.cy) - .5;
    const pts = [[ox - rx, oy + ry], [ox + rx, oy + ry], [ox - rx, oy - ry], [ox + rx, oy - ry]].map(q => pj(q[0], q[1]));
    const xs = pts.map(q => q[0]), ys = pts.map(q => q[1]);
    const x0 = Math.max(0, Math.floor(Math.min(...xs))), x1 = Math.min(W - 1, Math.ceil(Math.max(...xs)));
    const y0 = Math.max(0, Math.floor(Math.min(...ys))), y1 = Math.min(H - 1, Math.ceil(Math.max(...ys)));
    const dx = (x1 - x0) * .25, dy = (y1 - y0) * .25;
    const a0 = Math.round(x0 + dx), a1 = Math.round(x1 - dx), b0 = Math.round(y0 + dy), b1 = Math.round(y1 - dy);
    let sum = 0, n = 0;
    for (let y = b0; y <= b1; y++) for (let x = a0; x <= a1; x++) { const o = (y * W + x) * 4; sum += .299 * img[o] + .587 * img[o + 1] + .114 * img[o + 2]; n++ }
    return { id: c.id, yavg: n ? +(sum / n).toFixed(2) : null, px: n, norm: [x0 / W, y0 / H, x1 / W, y1 / H], box: [a0, b0, a1, b1] };
  });
  /* بصمة البكسل الخام للمقارنة قبل/بعد */
  let bin = ''; const CH = 8192;
  for (let i = 0; i < img.length; i += CH) bin += String.fromCharCode.apply(null, img.subarray(i, i + CH));
  const b64 = btoa(bin);
  const png = cv.toDataURL('image/png').split(',')[1];
  return { W, H, yavg: boxes, b64, png, cam: { on: !!cam.on, lint: cam.lint, lx: cam.lx, lrng: cam.lrng }, errs: (window.__ERRLOG || []).slice(0, 3) };
}, cfg);

const results = { tag: TAG, errors, scenes: {} };
for (const name of SCENES) {
  if (name === 'export') continue;
  if (name === 'saveload') continue;
  const cfg = SC[name]; if (!cfg) continue;
  const r = await pageRun(cfg);
  if (r.err) { results.scenes[name] = r; continue }
  fs.writeFileSync(path.join(OUT, `${TAG}-${name}.rgba`), Buffer.from(r.b64, 'base64'));
  fs.writeFileSync(path.join(OUT, `${TAG}-${name}.png`), Buffer.from(r.png, 'base64'));
  results.scenes[name] = { canvas: [r.W, r.H], yavg: r.yavg, cam: r.cam };
  console.log(`${name}: ` + r.yavg.map(b => `${b.id}=${b.yavg}`).join('  '));
}

if (SCENES.includes('export')) {
  await pageRun(SC.depth);            /* نفس مشهد العمق بإضاءة شغالة، وبعدها تصدير */
  const file = path.join(OUT, `${TAG}-export.mp4`);
  const r = await page.evaluate(async (file) => {
    window.__OUTPATH = file; window.__UP = null;
    window.__testHook = async (b) => { const r = await fetch('/upload?path=' + encodeURIComponent(window.__OUTPATH), { method: 'POST', body: b }); window.__UP = await r.text(); return true };
    let exp = null; try { exp = await fastExport({ mul: 100, container: 'mp4', vc: 'avc', t0: 0, t1: .4 }) } catch (e) { exp = 'err:' + e }
    await new Promise(r => setTimeout(r, 600));
    const cm = CAM3.at(0), vp = CAM3.viewProj(cm, S.w, S.h), W = S.w, H = S.h;
    const boxes = S.clips.map(c => { const p = c.p, z = (+p.z3 || 0);
      const M = CAM3.model(W, H, z, p.rx || 0, p.ry || 0, p.x3 || 0, p.y3 || 0), A = CAM3.mul(vp.VP, M);
      const pj = (x, y) => { const Wp = A[3] * x + A[7] * y + A[15]; return [((A[0] * x + A[4] * y + A[12]) / Wp + 1) * .5 * W, (1 - (A[1] * x + A[5] * y + A[13]) / Wp) * .5 * H] };
      const rx = (p.rw || .3) / 2, ry = (p.rh || .3) / 2;
      const ox = (p.cx == null ? .5 : p.cx) - .5, oy = (p.cy == null ? .5 : p.cy) - .5;
      const pts = [[ox - rx, oy + ry], [ox + rx, oy + ry], [ox - rx, oy - ry], [ox + rx, oy - ry]].map(q => pj(q[0], q[1]));
      const xs = pts.map(q => q[0]), ys = pts.map(q => q[1]);
      const x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
      const dx = (x1 - x0) * .25, dy = (y1 - y0) * .25;
      return { id: c.id, box: [x0 + dx, y0 + dy, x1 - dx, y1 - dy] };
    });
    return { exp: typeof exp === 'string' ? exp : !!exp, up: window.__UP, size: [W, H], boxes };
  }, file);
  let exported = null;
  if (fs.existsSync(file) && r.boxes) {
    const raw = spawnSync(FF, ['-v', 'error', '-i', file, '-frames:v', '1', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-'], { maxBuffer: 1 << 27 });
    if (raw.status === 0 && raw.stdout.length) {
      const [W, H] = r.size, buf = raw.stdout;
      exported = r.boxes.map(b => { let s = 0, n = 0;
        for (let y = Math.round(b.box[1]); y <= Math.round(b.box[3]); y++) for (let x = Math.round(b.box[0]); x <= Math.round(b.box[2]); x++) {
          if (x < 0 || y < 0 || x >= W || y >= H) continue; const o = (y * W + x) * 3; s += .299 * buf[o] + .587 * buf[o + 1] + .114 * buf[o + 2]; n++ }
        return { id: b.id, yavg: n ? +(s / n).toFixed(2) : null, px: n } });
      fs.writeFileSync(path.join(OUT, `${TAG}-export-frame.png`), Buffer.from(spawnSync(FF, ['-v', 'error', '-i', file, '-frames:v', '1', '-f', 'image2pipe', '-vcodec', 'png', '-'], { maxBuffer: 1 << 27 }).stdout));
    }
  }
  results.scenes.export = { file, up: r.up, exported };
  console.log('export: ' + (exported ? exported.map(b => `${b.id}=${b.yavg}`).join('  ') : 'FAILED ' + JSON.stringify(r)));
}

if (SCENES.includes('saveload')) {
  const r = await page.evaluate(async () => {
    const sleep = ms => new Promise(r => setTimeout(r, ms));
    const cv = document.getElementById('cv'), cx = cv.getContext('2d');
    S.clips = []; S.media = []; S.sel = null; S.msel = []; S.dur = 1; S.t = 0; S.w = 1280; S.h = 720; S.camMode = 'project'; S.camK3 = []; S.camK = [];
    S.tracks = [{ id: 1, name: 'مسار 1' }];
    try { sizeCanvas() } catch (e) { }
    S.cam3 = Object.assign(CAM3.def(), { on: true, az: 0, el: 0, d: 1, fov: 50, tx: 0, ty: 0, tz: 0, lx: -1200, ly: 0, lz: 1400, lint: 2.2, lrng: 2600, lcone: 45, lshade: 0, lr: 1, lg: 1, lb: 1 });
    S.clips = [{ id: 'b1', type: 'bg', track: 1, start: 0, dur: 1, kind: 'gobybg', pal: 0, p: { d3: true, z3: 0 } }];
    const meas = () => { const W = cv.width, H = cv.height, img = cx.getImageData(0, 0, W, H).data;
      const box = (x0, x1) => { let s = 0, n = 0; for (let y = Math.round(H * .3); y < H * .7; y++) for (let x = Math.round(W * x0); x < W * x1; x++) { const o = (y * W + x) * 4; s += .299 * img[o] + .587 * img[o + 1] + .114 * img[o + 2]; n++ } return n ? +(s / n).toFixed(2) : null };
      return { left: box(.1, .35), right: box(.65, .9) } };
    try { _rSig = '' } catch (e) { } try { renderNow() } catch (e) { }
    await sleep(300);
    const before = meas();
    const proj = Object.assign(JSON.parse(ser()), { format: 'gobyproj' });
    const saved = { lint: proj.cam3 && proj.cam3.lint, lx: proj.cam3 && proj.cam3.lx, lr: proj.cam3 && proj.cam3.lr, lcone: proj.cam3 && proj.cam3.lcone, lshade: proj.cam3 && proj.cam3.lshade };
    const inp = document.querySelector('input[type=file][accept*="gobyproj"]');
    if (!inp) return { saved, before, err: 'مفيش حقل فتح المشروع' };
    const dt = new DataTransfer(); dt.items.add(new File([JSON.stringify(proj)], 'p.gobyproj', { type: 'application/json' }));
    inp.files = dt.files; inp.dispatchEvent(new Event('change'));
    await sleep(3000);
    try { S.q = 1; sizeCanvas(); _rSig = ''; renderNow() } catch (e) { }
    await sleep(400);
    const after = meas();
    return { saved, loaded: { clips: S.clips.length, cam3: S.cam3 && { lint: S.cam3.lint, lx: S.cam3.lx, lr: S.cam3.lr, lcone: S.cam3.lcone, lshade: S.cam3.lshade } }, before, after };
  });
  results.scenes.saveload = r;
  console.log('saveload: ' + JSON.stringify(r));
}

/* لقطة لوحة الإضاءة */
try {
  await page.evaluate(() => { const b = document.getElementById('bCam3'); if (b) b.click(); });
  await new Promise(r => setTimeout(r, 700));
  const el = await page.$('#cam3P');
  if (el) { await el.screenshot({ path: path.join(OUT, `${TAG}-panel.png`) }).catch(() => { }); }
  await page.screenshot({ path: path.join(OUT, `${TAG}-ui.png`) });
} catch (e) { }

fs.writeFileSync(path.join(OUT, `${TAG}-result.json`), JSON.stringify(results, null, 1));
await browser.close(); srv.close();
