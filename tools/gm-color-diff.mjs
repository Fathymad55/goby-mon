#!/usr/bin/env node
/* tools/gm-color-diff.mjs — مقارنة بكسل ببكسل بين كانفس المعاينة وفريم التصدير.
   بيبيّن هل فرق اللون في مساحات كبيرة (مشكلة مدى/مصفوفة) ولا على الحدود بس (4:2:0).

   node tools/gm-color-diff.mjs --outdir /tmp/gm-cdiff
*/
import fs from 'fs'; import path from 'path'; import http from 'http'; import { spawnSync } from 'child_process';
const opt = (k, d) => { const i = process.argv.indexOf('--' + k); return i >= 0 ? process.argv[i + 1] : d; };
const OUT = opt('outdir', '/tmp/gm-cdiff'); fs.mkdirSync(OUT, { recursive: true });
const PORT = +opt('port', 8919);
const ROOT = path.join(path.dirname(new URL(import.meta.url).pathname), '..', 'app');
const FF = process.env.FFMPEG || 'ffmpeg';
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.mp4': 'video/mp4', '.wasm': 'application/wasm' };
const srv = await new Promise(res => { const s = http.createServer((q, r) => {
  if (q.method === 'POST' && q.url.startsWith('/upload')) { const p = new URL(q.url, 'http://x').searchParams.get('path'); const ch = []; q.on('data', c => ch.push(c)); q.on('end', () => { fs.mkdirSync(path.dirname(p), { recursive: true }); fs.writeFileSync(p, Buffer.concat(ch)); r.writeHead(200).end('ok') }); return }
  let u = decodeURIComponent(q.url.split('?')[0]); if (u === '/') u = '/index.html';
  fs.readFile(path.join(ROOT, u), (e, b) => { if (e) return r.writeHead(404).end('nf'); r.writeHead(200, { 'Content-Type': MIME[path.extname(u).toLowerCase()] || 'application/octet-stream' }); r.end(b) }) });
  s.listen(PORT, '127.0.0.1', () => res(s)) });
const puppeteer = (await import('puppeteer-core')).default;
const browser = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', args: ['--no-sandbox', '--disable-dev-shm-usage', '--enable-unsafe-swiftshader'] });
const page = await browser.newPage();
await page.setViewport({ width: 1280, height: 800 });
const errors = []; page.on('pageerror', e => errors.push(String(e).slice(0, 200)));
await page.goto(`http://127.0.0.1:${PORT}/index.html`, { waitUntil: 'load', timeout: 180000 });
await page.waitForFunction('window.S && window.S.clips && window.EXPV3', { timeout: 180000 });
await new Promise(r => setTimeout(r, 2500));

const file = path.join(OUT, 'text.mp4');
const rawPng = path.join(OUT, 'preview.png');
const ui = await page.evaluate(async ({ file }) => {
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  S.clips = []; S.dur = 2; S.t = 0; S.w = 640; S.h = 360;
  /* جودة المعاينة 100% عشان كانفس المعاينة يبقى بنفس مقاس التصدير */
  try { S.q = 1; window.__pqCeil = 1; localStorage.setItem('montage_pq', '1'); localStorage.setItem('goby_pq_manual', '1') } catch (e) { }
  try { sizeCanvas() } catch (e) { }
  addClip({ type: 'shape', track: 'shape', kind: 'rect', start: 0, dur: 2, p: { col: '#0b1a3a', w: 1, h: 1, x: .5, y: .5, soft: false } }, false);
  addClip({ type: 'text', track: 'text', start: 0, dur: 2, text: 'تجربة ألوان التصدير', p: { font: 'Cairo Black', size: 64, col: '#00ffff', x: .5, y: .35, bold: true } }, false);
  addClip({ type: 'text', track: 'text', start: 0, dur: 2, text: 'CAPTION', p: { font: 'Cairo Black', size: 52, col: '#ff00fd', x: .5, y: .7, bold: true } }, false);
  S.t = 0; try { renderNow() } catch (e) { }
  await sleep(400);
  /* المرجع = نفس دالة الرسم اللي التصدير بيناديها، بنفس المقاس بالظبط */
  const off = document.createElement('canvas'); off.width = 640; off.height = 360;
  const octx = off.getContext('2d');
  draw(octx, 0, 640, 360, 1, {});
  const cvs = off;
  window.__OUTPATH = file; window.__UP = null;
  window.__testHook = async (b) => { const r = await fetch('/upload?path=' + encodeURIComponent(window.__OUTPATH), { method: 'POST', body: b }); window.__UP = await r.text(); return true };
  let exp = null;
  try { exp = await fastExport({ mul: 100, container: 'mp4', vc: 'avc', t0: 0, t1: 0.5 }) } catch (e) { exp = 'err:' + e }
  await sleep(500);
  return { w: cvs.width, h: cvs.height, dataUrl: cvs.toDataURL('image/png'), exp: typeof exp === 'string' ? exp : !!exp, up: window.__UP || null };
}, { file });

/* كانفس المعاينة → PNG على القرص */
fs.writeFileSync(rawPng, Buffer.from(String(ui.dataUrl).split(',')[1], 'base64'));

/* فريم التصدير → PNG بنفس المقاس */
const expPng = path.join(OUT, 'export.png');
spawnSync(FF, ['-y', '-v', 'error', '-i', file, '-frames:v', '1', '-pix_fmt', 'rgb24', expPng]);

/* مقارنة في مساحة ‎node عبر ffmpeg rawvideo للاتنين */
function raw(p) { return spawnSync(FF, ['-v', 'error', '-i', p, '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-'], { maxBuffer: 1 << 28 }).stdout }
const A = raw(rawPng), B = raw(expPng);
const W = ui.w, H = ui.h;
const res = { size: [W, H], bytesA: A.length, bytesB: B.length, samples: 0, mean: 0, p50: 0, p95: 0, max: 0, over20: 0, worst: [] };
if (A.length === B.length && A.length >= W * H * 3) {
  const deltas = [];
  let sum = 0;
  for (let y = 0; y < H; y += 2) for (let x = 0; x < W; x += 2) {
    const i = (y * W + x) * 3;
    const d = Math.abs(A[i] - B[i]) + Math.abs(A[i + 1] - B[i + 1]) + Math.abs(A[i + 2] - B[i + 2]);
    deltas.push(d); sum += d;
    if (d > 20 && res.worst.length < 8) res.worst.push({ x, y, preview: [A[i], A[i + 1], A[i + 2]], exported: [B[i], B[i + 1], B[i + 2]], d });
  }
  deltas.sort((a, b) => a - b);
  res.samples = deltas.length;
  res.mean = +(sum / deltas.length).toFixed(2);
  res.p50 = deltas[Math.floor(deltas.length * .5)];
  res.p95 = deltas[Math.floor(deltas.length * .95)];
  res.max = deltas[deltas.length - 1];
  res.over20 = deltas.filter(d => d > 20).length;
  res.over20pct = +(100 * res.over20 / deltas.length).toFixed(2);
}
console.log(JSON.stringify({ ui: { exp: ui.exp, up: ui.up }, res, errors }, null, 1));
await browser.close(); srv.close();
