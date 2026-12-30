#!/usr/bin/env node
/* قياس الكسر بالشقوق مقابل تقطيع الشفافية: عدد القطع، أحجامها، ونسبة الفقد عند t≈0
   (الفقد = بكسلات الفن اللي الشقوق شالتها، ودي بصمة الشقوق في فريم واحد).
   الاستخدام: node tools/p2d-crack-measure.mjs [--outdir /tmp/p2d-crackm] */
import fs from 'fs'; import path from 'path'; import http from 'http';
const args = process.argv.slice(2);
const opt = (k, d) => { const i = args.indexOf('--' + k); return i >= 0 ? args[i + 1] : d; };
const ROOT = path.join(path.dirname(new URL(import.meta.url).pathname), '..', 'app');
const OUT = opt('outdir', '/tmp/p2d-crackm');
const MEDIA = opt('media', '/tmp/phys2d-media');
const PORT = +opt('port', 8941);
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
  const logo = await load(U + 'logo.png'), skin = await load(U + 'skin.png');
  S.media = S.media || []; S.media.push({ name: 'logo.png', kind: 'image', el: logo }); S.media.push({ name: 'skin.png', kind: 'image', el: skin });
  const arts = [
    { id: 'logo', p: { elem: 'image', media: 'logo.png' } },
    { id: 'word', p: { elem: 'word', text: 'افتكاسات', color: '#FFD84D' } },
    { id: 'disc', p: { elem: 'image', media: 'skin.png' } }
  ];
  const base = { mask: 'none', mode: 'explode', gravity: 1.9, bounce: 0.5, friction: 0.3, spin: 5, size: 0.5, seed: 17, dur: 2.8, hitDir: -35, focus: 0.6, hitAt: 'edge', bg: '#12100E' };
  const W = 900, H = 506;
  const out = { shots: [], stats: [] };
  for (const a of arts) {
    for (const cut of ['alpha', 'crack']) {
      const p = Object.assign({}, base, a.p, { cut, shards: 9, cracks: 7 });
      PHYS2D.clear();
      const bk = PHYS2D.bake(p, W, H);
      const sizes = (bk.shards || []).map(s => s.cell ? s.cell.n : 0).sort((x, y) => y - x);
      const cv0 = document.createElement('canvas'); cv0.width = W; cv0.height = H;
      PHYS2D.draw(cv0.getContext('2d'), p, 0.002, W, H);
      const cv1 = document.createElement('canvas'); cv1.width = W; cv1.height = H;
      PHYS2D.draw(cv1.getContext('2d'), p, 0.35, W, H);
      const cvm = document.createElement('canvas'); cvm.width = W; cvm.height = H;
      PHYS2D.draw(cvm.getContext('2d'), p, 0.06, W, H);
      /* نسبة الفقد: بكسلات مش خلفية في فريم البداية مقابل مساحة الفن الأصلية */
      const d0 = cv0.getContext('2d').getImageData(0, 0, W, H).data;
      let painted = 0;
      for (let i = 0; i < W * H; i++) {
        const r = d0[i * 4], g = d0[i * 4 + 1], b = d0[i * 4 + 2];
        if (Math.abs(r - 18) > 10 || Math.abs(g - 16) > 10 || Math.abs(b - 14) > 10) painted++;
      }
      out.shots.push({ art: a.id, cut, t0: cv0.toDataURL('image/png'), t35: cv1.toDataURL('image/png'), t06: cvm.toDataURL('image/png') });
      out.stats.push({ art: a.id, cut, pieces: bk.nb, max: sizes[0] || 0, median: sizes[Math.floor(sizes.length / 2)] || 0, min: sizes[sizes.length - 1] || 0, painted });
    }
  }
  return out;
}, U);
for (const s of res.shots) {
  fs.writeFileSync(path.join(OUT, `${s.art}-${s.cut}-t0.png`), Buffer.from(s.t0.split(',')[1], 'base64'));
  fs.writeFileSync(path.join(OUT, `${s.art}-${s.cut}-t35.png`), Buffer.from(s.t35.split(',')[1], 'base64'));
  fs.writeFileSync(path.join(OUT, `${s.art}-${s.cut}-t06.png`), Buffer.from(s.t06.split(',')[1], 'base64'));
}
/* نسبة الفقد للشقوق = (alpha.painted - crack.painted) / alpha.painted */
const by = {};
for (const s of res.stats) { (by[s.art] = by[s.art] || {})[s.cut] = s; }
const summary = Object.keys(by).map(a => ({
  art: a,
  alpha: { pieces: by[a].alpha.pieces, max: by[a].alpha.max, median: by[a].alpha.median, min: by[a].alpha.min },
  crack: { pieces: by[a].crack.pieces, max: by[a].crack.max, median: by[a].crack.median, min: by[a].crack.min },
  gapPct: +(((by[a].alpha.painted - by[a].crack.painted) / by[a].alpha.painted) * 100).toFixed(2)
}));
fs.writeFileSync(path.join(OUT, 'stats.json'), JSON.stringify(summary, null, 1));
console.log(JSON.stringify(summary, null, 1));
await br.close(); srv.close();
