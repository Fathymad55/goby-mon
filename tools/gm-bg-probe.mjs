#!/usr/bin/env node
/* تشخيص: سلوك «الخلفية» — بتستبدل ولا بتضيف؟ */
import fs from 'fs'; import path from 'path'; import http from 'http';
const ROOT = path.join(path.dirname(new URL(import.meta.url).pathname), '..', 'app');
const PORT = 8913;
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.mp4': 'video/mp4', '.webm': 'video/webm', '.wasm': 'application/wasm', '.mp3': 'audio/mpeg' };
const srv = await new Promise(res => { const s = http.createServer((q, r) => { let p = decodeURIComponent(q.url.split('?')[0]); if (p === '/') p = '/index.html'; const f = path.join(ROOT, p); fs.readFile(f, (e, b) => { if (e) return r.writeHead(404).end('nf'); r.writeHead(200, { 'Content-Type': MIME[path.extname(f).toLowerCase()] || 'application/octet-stream' }); r.end(b) }) }); s.listen(PORT, '127.0.0.1', () => res(s)) });
const puppeteer = (await import('puppeteer-core')).default;
const browser = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', args: ['--no-sandbox', '--disable-dev-shm-usage', '--enable-unsafe-swiftshader'] });
const page = await browser.newPage();
await page.setViewport({ width: 1680, height: 1000 });
page.on('pageerror', e => console.error('PAGEERR', String(e).slice(0, 200)));
await page.goto(`http://127.0.0.1:${PORT}/index.html`, { waitUntil: 'load', timeout: 180000 });
await page.waitForFunction('window.S && window.S.clips && window.EXPV3', { timeout: 180000 });
await new Promise(r => setTimeout(r, 2500));
const out = await page.evaluate(() => {
  const bgs = () => (S.clips || []).filter(c => c.type === 'bg');
  S.clips = []; S.dur = 6; S.t = 0;
  const before = bgs().length;
  /* نفس اللي زرار الخلفية في المكتبة بينادي بالحرف */
  addClip({ type: 'bg', track: 'bg', kind: 'grad', pal: 0, dur: 3, p: {} }, false);
  const after1 = bgs().map(c => ({ id: c.id, start: c.start, dur: c.dur, kind: c.kind, pal: c.pal }));
  addClip({ type: 'bg', track: 'bg', kind: 'grad', pal: 3, dur: 6, p: {} }, false);
  const after2 = bgs().map(c => ({ id: c.id, start: c.start, dur: c.dur, kind: c.kind, pal: c.pal, track: c.track }));
  const tracks = S.tracks.map(t => ({ id: t.id, k: t.k, n: t.n }));
  /* مين اللي بيترسم في t=0؟ بنسأل دالة الرسم نفسها */
  let drawn = [];
  try { drawn = S.clips.filter(c => c.type === 'bg' && S.t >= c.start && S.t < c.start + c.dur).map(c => c.id + ':' + c.kind + ':' + c.pal) } catch (e) { }
  return { before, after1, after2, bgCount: after2.length, tracks: tracks.filter(t => t.k === 'bg'), drawnAt0: drawn };
});
console.log(JSON.stringify(out, null, 1));
await browser.close(); srv.close();
