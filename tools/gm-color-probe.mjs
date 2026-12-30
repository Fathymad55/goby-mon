#!/usr/bin/env node
/* tools/gm-color-probe.mjs — لون التصدير مقابل لون المعاينة.
   بيصدّر مشروع فيه مستطيل سادة بلون معروف، وبيقارن:
     - البكسل في كانفس المعاينة
     - البكسل بعد فك أول فريم من الملف المصدَّر
     - metadata الألوان في الملف (ffprobe: color_range/space/primaries/transfer)

   node tools/gm-color-probe.mjs --outdir /tmp/gm-color [--formats mp4,webm] [--colors ff0000,808080,00ff00]
*/
import fs from 'fs'; import path from 'path'; import http from 'http'; import { spawnSync } from 'child_process';
const args = process.argv.slice(2);
const opt = (k, d) => { const i = args.indexOf('--' + k); return i >= 0 ? args[i + 1] : d; };
const OUT = opt('outdir', '/tmp/gm-color'); fs.mkdirSync(OUT, { recursive: true });
const FORMATS = (opt('formats', 'mp4,webm')).split(',');
const COLORS = (opt('colors', 'ff0000,808080,00ff00,000000')).split(',');
const PORT = +opt('port', 8918);
const ROOT = path.join(path.dirname(new URL(import.meta.url).pathname), '..', 'app');
const FF = process.env.FFMPEG || 'ffmpeg', FP = process.env.FFPROBE || 'ffprobe';
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.mp4': 'video/mp4', '.webm': 'video/webm', '.wasm': 'application/wasm', '.mp3': 'audio/mpeg' };
const srv = await new Promise(res => { const s = http.createServer((q, r) => {
  if (q.method === 'POST' && q.url.startsWith('/upload')) { const p = new URL(q.url, 'http://x').searchParams.get('path'); const ch = []; q.on('data', c => ch.push(c)); q.on('end', () => { fs.mkdirSync(path.dirname(p), { recursive: true }); fs.writeFileSync(p, Buffer.concat(ch)); r.writeHead(200).end('ok') }); return }
  let u = decodeURIComponent(q.url.split('?')[0]); if (u === '/') u = '/index.html';
  fs.readFile(path.join(ROOT, u), (e, b) => { if (e) return r.writeHead(404).end('nf'); r.writeHead(200, { 'Content-Type': MIME[path.extname(u).toLowerCase()] || 'application/octet-stream' }); r.end(b) }) });
  s.listen(PORT, '127.0.0.1', () => res(s)) });
const puppeteer = (await import('puppeteer-core')).default;
const browser = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', args: ['--no-sandbox', '--disable-dev-shm-usage', '--enable-unsafe-swiftshader'] });
const page = await browser.newPage();
await page.setViewport({ width: 1280, height: 800 });
const errors = []; page.on('pageerror', e => errors.push(String(e).slice(0, 300)));
await page.goto(`http://127.0.0.1:${PORT}/index.html`, { waitUntil: 'load', timeout: 180000 });
await page.waitForFunction('window.S && window.S.clips && window.EXPV3', { timeout: 180000 });
await new Promise(r => setTimeout(r, 2500));

const rows = [];
for (const fmt of FORMATS) for (const col of COLORS) {
  const file = path.join(OUT, `${col}.${fmt}`);
  const ui = await page.evaluate(async ({ col, fmt, file }) => {
    const sleep = ms => new Promise(r => setTimeout(r, ms));
    const hex = '#' + col;
    S.clips = []; S.dur = 1; S.t = 0; S.w = 640; S.h = 360;
    try { sizeCanvas() } catch (e) { }
    addClip({ type: 'shape', track: 'shape', kind: 'rect', start: 0, dur: 1, p: { col: hex, w: 1, h: 1, x: .5, y: .5, soft: false } }, false);
    S.t = 0; try { renderNow() } catch (e) { }
    await sleep(200);
    const cvs = document.getElementById('cv'), c2 = cvs.getContext('2d');
    const d = c2.getImageData(Math.round(cvs.width / 2), Math.round(cvs.height / 2), 1, 1).data;
    const previewPx = [d[0], d[1], d[2]];
    window.__OUTPATH = file; window.__UP = null;
    window.__testHook = async (b) => { const r = await fetch('/upload?path=' + encodeURIComponent(window.__OUTPATH), { method: 'POST', body: b }); window.__UP = await r.text(); return true };
    let exp = null;
    try { exp = await fastExport({ mul: 100, container: fmt === 'webm' ? 'webm' : 'mp4', vc: 'avc', t0: 0, t1: 0.4 }) } catch (e) { exp = 'err:' + e }
    await sleep(400);
    return { previewPx, exp: typeof exp === 'string' ? exp : !!exp, up: window.__UP || null, enc: window.__ENCINFO || null };
  }, { col, fmt, file });
  /* metadata + بكسل أول فريم */
  let meta = {}, px = null;
  if (fs.existsSync(file)) {
    const p = spawnSync(FP, ['-v', 'error', '-print_format', 'json', '-show_streams', file], { encoding: 'utf8' });
    try { const m = JSON.parse(p.stdout); const v = (m.streams || []).find(s => s.codec_type === 'video') || {}; meta = { codec: v.codec_name, range: v.color_range, space: v.color_space, primaries: v.color_primaries, transfer: v.color_transfer, pix: v.pix_fmt }; } catch (e) { meta = { err: 1 } }
    const d = spawnSync(FF, ['-v', 'error', '-i', file, '-frames:v', '1', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-'], { maxBuffer: 1 << 26 });
    const buf = d.stdout || Buffer.alloc(0);
    if (buf.length >= 3) { const mid = Math.floor(buf.length / 6) * 3; px = [buf[mid], buf[mid + 1], buf[mid + 2]] }
  }
  const dist = (px && ui.previewPx) ? Math.abs(px[0] - ui.previewPx[0]) + Math.abs(px[1] - ui.previewPx[1]) + Math.abs(px[2] - ui.previewPx[2]) : null;
  rows.push({ fmt, col, preview: ui.previewPx, exported: px, dist, meta, enc: ui.enc && ui.enc.codec });
  console.error(`${fmt} #${col}: معاينة ${JSON.stringify(ui.previewPx)} → تصدير ${JSON.stringify(px)} فرق ${dist} | ${JSON.stringify(meta)}`);
}
console.log(JSON.stringify({ rows, errors }, null, 1));
await browser.close(); srv.close();
