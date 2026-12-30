#!/usr/bin/env node
/* قياس تكلفة رسم الانفجار: تقطيع الشفافية مقابل الشقوق (مللي ثانية/فريم عند 1080p) */
import path from 'path'; import http from 'http'; import fs from 'fs';
const ROOT = path.join(path.dirname(new URL(import.meta.url).pathname), '..', 'app');
const MEDIA = process.argv[2] || '/tmp/phys2d-media';
const PORT = 8947;
const puppeteer = (await import('puppeteer-core')).default;
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.jpg': 'image/jpeg', '.ttf': 'font/ttf', '.woff2': 'font/woff2', '.mp4': 'video/mp4' };
const srv = await new Promise(res => { const s = http.createServer((req, rep) => {
  let p = decodeURIComponent(req.url.split('?')[0]); let base = ROOT;
  if (p.startsWith('/__test/')) { base = MEDIA; p = p.slice(7); }
  if (p === '/') p = '/index.html';
  const f = path.join(base, p); if (!f.startsWith(base)) return rep.writeHead(403).end();
  fs.readFile(f, (e, b) => { if (e) return rep.writeHead(404).end('nf');
    rep.writeHead(200, { 'Content-Type': MIME[path.extname(f).toLowerCase()] || 'application/octet-stream' }); rep.end(b); });
}); s.listen(PORT, '127.0.0.1', () => res(s)); });
const br = await puppeteer.launch({ executablePath: process.env.CHROME || '/usr/bin/google-chrome', headless: 'new', args: ['--no-sandbox', '--disable-dev-shm-usage', '--enable-unsafe-swiftshader'] });
const pg = await br.newPage();
await pg.goto(`http://127.0.0.1:${PORT}/index.html`, { waitUntil: 'load', timeout: 120000 });
await pg.waitForFunction('window.S && window.PHYS2D', { timeout: 120000 });
await new Promise(r => setTimeout(r, 1000));
const U = `http://127.0.0.1:${PORT}/__test/`;
const res = await pg.evaluate(async (U) => {
  const load = src => new Promise((a, b) => { const el = new Image(); el.crossOrigin = 'anonymous'; el.onload = () => a(el); el.onerror = () => b(new Error(src)); el.src = src; });
  const logo = await load(U + 'logo.png'), skin = await load(U + 'skin.png');
  S.media = S.media || []; S.media.push({ name: 'logo.png', kind: 'image', el: logo }); S.media.push({ name: 'skin.png', kind: 'image', el: skin });
  const base = { mask: 'none', mode: 'explode', gravity: 1.9, bounce: 0.5, friction: 0.3, spin: 5, size: 0.5, seed: 17, dur: 2.8, hitDir: -35, focus: 0.6, hitAt: 'edge', bg: '#12100E' };
  const out = [];
  const cv = document.createElement('canvas'); cv.width = 1920; cv.height = 1080;
  const ctx = cv.getContext('2d');
  for (const cfg of [
    { id: 'alpha-logo', p: { elem: 'image', media: 'logo.png', cut: 'alpha', shards: 9 } },
    { id: 'crack-logo', p: { elem: 'image', media: 'logo.png', cut: 'crack', cracks: 7 } },
    { id: 'crack-disc', p: { elem: 'image', media: 'skin.png', cut: 'crack', cracks: 9 } }
  ]) {
    const p = Object.assign({}, base, cfg.p);
    PHYS2D.clear();
    const t0 = performance.now(); PHYS2D.bake(p, 1920, 1080); const bakeMs = performance.now() - t0;
    const N = 40; const ts = [];
    for (let i = 0; i < N; i++) { const a = performance.now(); PHYS2D.draw(ctx, p, 0.1 + i * 0.02, 1920, 1080); ts.push(performance.now() - a); }
    ts.sort((a, b) => a - b);
    out.push({ id: cfg.id, bakeMs: +bakeMs.toFixed(1), drawP50: +ts[Math.floor(N / 2)].toFixed(2), drawP90: +ts[Math.floor(N * 0.9)].toFixed(2), pieces: PHYS2D.bake(p, 1920, 1080).nb });
  }
  return out;
}, U);
console.log(JSON.stringify(res, null, 1));
await br.close(); srv.close();
