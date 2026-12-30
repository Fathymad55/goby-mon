#!/usr/bin/env node
/* لقطات مقارنة: تقطيع الشفافية (Voronoi) مقابل الكسر بالشقوق — من نفس الضربة */
import fs from 'fs'; import path from 'path'; import http from 'http';
const ROOT = path.join(path.dirname(new URL(import.meta.url).pathname), '..', 'app');
const OUT = process.argv[2] || '/tmp/p2d-crack';
const MEDIA = process.argv[3] || '/tmp/phys2d-media';
const PORT = 8937;
fs.mkdirSync(OUT, { recursive: true });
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
await pg.setViewport({ width: 1680, height: 1000 });
await pg.goto(`http://127.0.0.1:${PORT}/index.html`, { waitUntil: 'load', timeout: 120000 });
await pg.waitForFunction('window.S && window.PHYS2D', { timeout: 120000 });
await new Promise(r => setTimeout(r, 1200));
const U = `http://127.0.0.1:${PORT}/__test/`;
const res = await pg.evaluate(async (U) => {
  const load = src => new Promise((a, b) => { const el = new Image(); el.crossOrigin = 'anonymous'; el.onload = () => a(el); el.onerror = () => b(new Error(src)); el.src = src; });
  const img = await load(U + 'logo.png');
  S.media = S.media || []; S.media.push({ name: 'logo.png', kind: 'image', el: img });
  const base = { elem: 'image', media: 'logo.png', mask: 'none', mode: 'explode', gravity: 1.9, bounce: 0.5, friction: 0.3, spin: 5, size: 0.5, seed: 17, dur: 2.8, hitDir: -35, focus: 0.6, hitAt: 'edge', bg: '#12100E' };
  const shots = [], info = [];
  for (const cut of ['alpha', 'crack']) {
    const p = Object.assign({}, base, { cut, shards: 9, cracks: 7 });
    PHYS2D.clear();
    const bk = PHYS2D.bake(p, 1280, 720);
    const sizes = (bk.shards || []).map(s => s.cell ? s.cell.n : 0).sort((a, b) => b - a);
    info.push({ cut, pieces: bk.nb, sizes });
    for (const t of [0.02, 0.35, 0.9]) {
      const cv = document.createElement('canvas'); cv.width = 1280; cv.height = 720;
      PHYS2D.draw(cv.getContext('2d'), p, t, 1280, 720);
      shots.push({ cut, t, data: cv.toDataURL('image/png') });
    }
  }
  /* شبكة الشقوق نفسها */
  const dbg = [];
  for (const cut of ['crack']) {
    const p = Object.assign({}, base, { cut, shards: 9, cracks: 7 });
    const cv = PHYS2D.crackDebug(p);
    if (cv) dbg.push({ cut, data: cv.toDataURL('image/png') });
  }
  return { shots, info, dbg };
}, U);
for (const s of (res.dbg || [])) fs.writeFileSync(path.join(OUT, `dbg-${s.cut}.png`), Buffer.from(s.data.split(',')[1], 'base64'));
for (const s of res.shots) {
  const f = path.join(OUT, `${s.cut}-${String(s.t).replace('.', '_')}.png`);
  fs.writeFileSync(f, Buffer.from(s.data.split(',')[1], 'base64'));
}
fs.writeFileSync(path.join(OUT, 'info.json'), JSON.stringify(res.info, null, 1));
console.log(JSON.stringify(res.info.map(i => ({ cut: i.cut, pieces: i.pieces, top: i.sizes.slice(0, 5), min: i.sizes.slice(-3) }))));
await br.close(); srv.close();
