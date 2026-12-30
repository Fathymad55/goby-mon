#!/usr/bin/env node
/* tools/gm-frame-offset.mjs — إزاحة الفريم بين المعاينة والتصدير.

   الطريقة: فيديو مولَّد فيه كل فريم لونه بيدل على رقمه (r=13N, g=7N, b=3N mod 256).
   بنقرا لون البكسل في المعاينة عند زمن معيّن، ولون أول فريم في التصدير لنفس الزمن،
   ونقارن رقم الفريم. مفيش OCR ومفيش تخمين.

   وكمان: كليبين بلونين متقاطعين عند لحظة قص معروفة — أول فريم بعد القص لونه إيه؟

   node tools/gm-frame-offset.mjs --outdir /tmp/gm-off [--fps 24,25,30,60] [--t 5]
*/
import fs from 'fs'; import path from 'path'; import http from 'http'; import { spawnSync } from 'child_process';
const args = process.argv.slice(2);
const opt = (k, d) => { const i = args.indexOf('--' + k); return i >= 0 ? args[i + 1] : d; };
const OUT = opt('outdir', '/tmp/gm-off'); fs.mkdirSync(OUT, { recursive: true });
const SRC = opt('src', '/workspace/gm-media/colors25.mp4');
const FPSLIST = (opt('fps', '24,25,30,60')).split(',').map(Number);
const T = +opt('t', 5);
const PORT = +opt('port', 8917);
const ROOT = path.join(path.dirname(new URL(import.meta.url).pathname), '..', 'app');
const FF = process.env.FFMPEG || 'ffmpeg', FP = process.env.FFPROBE || 'ffprobe';
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.mp4': 'video/mp4', '.wasm': 'application/wasm', '.mp3': 'audio/mpeg' };

const srv = await new Promise(res => { const s = http.createServer((q, r) => {
  if (q.method === 'POST' && q.url.startsWith('/upload')) { const p = new URL(q.url, 'http://x').searchParams.get('path'); const ch = []; q.on('data', c => ch.push(c)); q.on('end', () => { fs.mkdirSync(path.dirname(p), { recursive: true }); fs.writeFileSync(p, Buffer.concat(ch)); r.writeHead(200).end('ok') }); return }
  if (q.url.startsWith('/media/')) { const f = path.join('/workspace/gm-media', path.basename(decodeURIComponent(q.url.split('?')[0]))); if (!fs.existsSync(f)) return r.writeHead(404).end('nf'); r.writeHead(200, { 'Content-Type': 'video/mp4', 'Accept-Ranges': 'bytes' }); return fs.createReadStream(f).pipe(r) }
  let u = decodeURIComponent(q.url.split('?')[0]); if (u === '/') u = '/index.html';
  fs.readFile(path.join(ROOT, u), (e, b) => { if (e) return r.writeHead(404).end('nf'); r.writeHead(200, { 'Content-Type': MIME[path.extname(u).toLowerCase()] || 'application/octet-stream' }); r.end(b) }) });
  s.listen(PORT, '127.0.0.1', () => res(s)) });

const puppeteer = (await import('puppeteer-core')).default;
const browser = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', args: ['--no-sandbox', '--disable-dev-shm-usage', '--enable-unsafe-swiftshader', '--autoplay-policy=no-user-gesture-required'] });
const page = await browser.newPage();
await page.setViewport({ width: 1280, height: 800 });
const errors = []; page.on('pageerror', e => errors.push(String(e).slice(0, 300)));
await page.goto(`http://127.0.0.1:${PORT}/index.html`, { waitUntil: 'load', timeout: 180000 });
await page.waitForFunction('window.S && window.S.clips && window.EXPV3', { timeout: 180000 });
await new Promise(r => setTimeout(r, 2500));

const report = { src: SRC, t: T, cases: [], boundary: null, errors };

for (const fps of FPSLIST) {
  const file = path.join(OUT, `fps${fps}-t${T}.mp4`);
  const r = await page.evaluate(async ({ fps, t, file }) => {
    const sleep = ms => new Promise(r => setTimeout(r, ms));
    /* مشروع نضيف: فيديو اللوان من الأول */
    S.clips = []; S.tracks = S.tracks.filter(x => x.k !== 'media' || true); S.dur = 12; S.t = t;
    localStorage.setItem('montage_fps', String(fps));
    const blob = await (await fetch('/media/colors25.mp4')).blob();
    const url = URL.createObjectURL(blob);
    const v = document.createElement('video'); v.src = url; v.muted = true; v.playsInline = true; v.preload = 'auto';
    await new Promise(res => { v.onloadeddata = res; v.onerror = res });
    const seekTo = async (x) => { await new Promise(res => { const h = () => { v.removeEventListener('seeked', h); res() }; v.addEventListener('seeked', h); v.currentTime = x; setTimeout(res, 3000) }) };
    addClip({ type: 'media', track: 'media', el: v, file: blob, src: url, start: 0, dur: 12, p: { fit: 'cover', vol: 0, mute: true } }, false);
    try { sizeCanvas() } catch (e) { }

    /* ---- المعاينة: نحرّك الفيديو للزمن ونرسم كانفس المعاينة ونقرا لون النص ---- */
    await seekTo(t);
    await sleep(250);
    S.t = t; try { renderNow() } catch (e) { }
    await sleep(200);
    const cvs = document.getElementById('cv');
    const c2 = cvs.getContext('2d');
    const px = (cx, cy) => { const d = c2.getImageData(Math.round(cx), Math.round(cy), 1, 1).data; return [d[0], d[1], d[2]] };
    const previewPx = px(cvs.width / 2, cvs.height / 2);

    /* ---- التصدير: نفس الزمن، مقطع قصير ---- */
    window.__OUTPATH = file; window.__UP = null;
    window.__testHook = async (b) => { const rr = await fetch('/upload?path=' + encodeURIComponent(window.__OUTPATH), { method: 'POST', body: b }); window.__UP = await rr.text(); return true };
    let exp = null;
    try { exp = await fastExport({ mul: 100, container: 'mp4', vc: 'avc', t0: t, t1: t + 0.3 }) } catch (e) { exp = 'err:' + e }
    await sleep(500);
    return { previewPx, exp: typeof exp === 'string' ? exp : !!exp, up: window.__UP || null, fpsNow: (typeof FPS === 'function' ? FPS() : null) };
  }, { fps, t: T, file });
  /* نفك أول فريم من الملف ونقرا لونه */
  let firstPx = null;
  if (fs.existsSync(file)) {
    const d = spawnSync(FF, ['-v', 'error', '-i', file, '-frames:v', '1', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-'], { maxBuffer: 1 << 26 });
    const buf = d.stdout || Buffer.alloc(0);
    if (buf.length >= 3) { const mid = Math.floor(buf.length / 6) * 3; firstPx = [buf[mid], buf[mid + 1], buf[mid + 2]] }
  }
  report.cases.push({ fps, file, ...r, firstPx });
}

/* ---------- اختبار الحدود: كليبين بلونين، قص عند 1.0 ث ---------- */
{
  const file = path.join(OUT, 'boundary.mp4');
  const b = await page.evaluate(async (file) => {
    const sleep = ms => new Promise(r => setTimeout(r, ms));
    localStorage.setItem('montage_fps', '25');
    S.clips = []; S.dur = 3; S.t = 0;
    addClip({ type: 'shape', track: 'shape', kind: 'rect', start: 0, dur: 1, p: { col: '#ff0000', w: 1, h: 1, x: .5, y: .5, soft: false } }, false);
    addClip({ type: 'shape', track: 'shape', kind: 'rect', start: 1, dur: 1, p: { col: '#0000ff', w: 1, h: 1, x: .5, y: .5, soft: false } }, false);
    try { sizeCanvas() } catch (e) { }
    /* المعاينة عند 1.0 بالظبط */
    S.t = 1.0; try { renderNow() } catch (e) { }
    await sleep(200);
    const cvs = document.getElementById('cv'), c2 = cvs.getContext('2d');
    const d = c2.getImageData(Math.round(cvs.width / 2), Math.round(cvs.height / 2), 1, 1).data;
    const previewPx = [d[0], d[1], d[2]];
    window.__OUTPATH = file; window.__UP = null;
    window.__testHook = async (bb) => { const rr = await fetch('/upload?path=' + encodeURIComponent(window.__OUTPATH), { method: 'POST', body: bb }); window.__UP = await rr.text(); return true };
    let exp = null;
    try { exp = await fastExport({ mul: 100, container: 'mp4', vc: 'avc', t0: 1.0, t1: 1.2 }) } catch (e) { exp = 'err:' + e }
    await sleep(400);
    return { previewPx, exp: typeof exp === 'string' ? exp : !!exp, up: window.__UP || null };
  }, file);
  let firstPx = null;
  if (fs.existsSync(file)) {
    const d = spawnSync(FF, ['-v', 'error', '-i', file, '-frames:v', '1', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-'], { maxBuffer: 1 << 26 });
    const buf = d.stdout || Buffer.alloc(0);
    if (buf.length >= 3) { const mid = Math.floor(buf.length / 6) * 3; firstPx = [buf[mid], buf[mid + 1], buf[mid + 2]] }
  }
  report.boundary = { ...b, firstPx };
}

/* حلّل: أي رقم فريم بيطابق اللون؟ (r=13N, g=7N, b=3N mod 256) */
function frameOf(px) {
  if (!px) return null;
  let best = null, bd = 1e9;
  for (let n = 0; n < 400; n++) {
    const d = Math.abs(((13 * n) % 256) - px[0]) + Math.abs(((7 * n) % 256) - px[1]) + Math.abs(((3 * n) % 256) - px[2]);
    if (d < bd) { bd = d; best = n }
  }
  return { n: best, dist: bd };
}
for (const c of report.cases) { c.previewFrame = frameOf(c.previewPx); c.exportFrame = frameOf(c.firstPx) }
report.summary = report.cases.map(c => ({ fps: c.fps, preview: c.previewFrame && c.previewFrame.n, export: c.exportFrame && c.exportFrame.n,
  delta: (c.previewFrame && c.exportFrame) ? c.exportFrame.n - c.previewFrame.n : null, deltaMs: (c.previewFrame && c.exportFrame) ? Math.round((c.exportFrame.n - c.previewFrame.n) / 25 * 1000) : null }));
console.log(JSON.stringify(report, null, 1));
await browser.close(); srv.close();
