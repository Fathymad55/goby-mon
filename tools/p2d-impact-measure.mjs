#!/usr/bin/env node
/* tools/p2d-impact-measure.mjs — قياس: هل مكان/اتجاه تفكك القطع بيتأثر بقوة الضربة؟
   بيفتح app/index.html، بيبني نفس الانفجار (لوجو GM بتقطيع الشفافية) بقوى مختلفة،
   وبيقارن اتجاه وسرعة كل قطعة في البيك (bake) وفي فريمات مشفّرة (لو --render).
   الاستخدام: node tools/p2d-impact-measure.mjs [--outdir /tmp/p2d-impact]
*/
import fs from 'fs';
import path from 'path';
import http from 'http';
const args = process.argv.slice(2);
const opt = (k, d) => { const i = args.indexOf('--' + k); return i >= 0 ? args[i + 1] : d; };
const ROOT = path.join(path.dirname(new URL(import.meta.url).pathname), '..', 'app');
const OUT = opt('outdir', '/tmp/p2d-impact');
const MEDIA = opt('media', '/tmp/phys2d-media');
const PORT = +opt('port', 8923);
const CHROME = opt('chrome', process.env.CHROME || '/usr/bin/google-chrome');
fs.mkdirSync(OUT, { recursive: true });

const puppeteer = (await import('puppeteer-core')).default;
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg', '.mp4': 'video/mp4', '.ttf': 'font/ttf', '.woff2': 'font/woff2', '.svg': 'image/svg+xml' };
const srv = await new Promise(res => {
  const s = http.createServer((req, rep) => {
    let p = decodeURIComponent(req.url.split('?')[0]);
    let base = ROOT;
    if (p.startsWith('/__test/')) { base = MEDIA; p = p.slice(7); }
    if (p === '/') p = '/index.html';
    const f = path.join(base, p);
    if (!f.startsWith(base)) return rep.writeHead(403).end();
    fs.readFile(f, (e, b) => { if (e) return rep.writeHead(404).end('nf');
      rep.writeHead(200, { 'Content-Type': MIME[path.extname(f).toLowerCase()] || 'application/octet-stream', 'Cache-Control': 'no-store' }); rep.end(b); });
  });
  s.listen(PORT, '127.0.0.1', () => res(s));
});
const browser = await puppeteer.launch({ executablePath: CHROME, headless: 'new',
  args: ['--no-sandbox', '--disable-dev-shm-usage', '--window-size=1680,1000', '--enable-unsafe-swiftshader'] });
const page = await browser.newPage();
await page.setViewport({ width: 1680, height: 1000 });
const errors = [];
page.on('pageerror', e => errors.push(String(e).slice(0, 200)));
const U = `http://127.0.0.1:${PORT}/__test/`;
await page.goto(`http://127.0.0.1:${PORT}/index.html`, { waitUntil: 'load', timeout: 120000 });
await page.waitForFunction('window.S && window.PHYS2D && window.STC && window.STC.get("phys2d")', { timeout: 120000 });
await new Promise(r => setTimeout(r, 1500));

const out = await page.evaluate(async (U) => {
  const load = src => new Promise((res, rej) => { const el = new Image(); el.crossOrigin = 'anonymous'; el.onload = () => res(el); el.onerror = () => rej(new Error('load ' + src)); el.src = src; });
  const img = await load(U + 'logo.png');
  S.media = S.media || []; S.media.push({ name: 'logo.png', kind: 'image', el: img });
  const base = { elem: 'image', media: 'logo.png', mask: 'none', mode: 'explode', cut: 'alpha', gravity: 1.9, bounce: 0.5, friction: 0.3, spin: 5, shards: 9, size: 0.5, seed: 17, dur: 2.8 };
  const imp = [0.8, 1.9, 3.4];
  const runs = [];
  for (const v of imp) {
    const p = Object.assign({}, base, { impulse: v });
    PHYS2D.clear();
    const bk = PHYS2D.bake(p, 1920, 1080);
    const nb = bk.nb, dt = bk.dt;
    const snap = tt => {
      const k = Math.max(0, Math.min(bk.n - 1, Math.round(tt / dt)));
      const arr = [];
      for (let i = 0; i < nb; i++) {
        const x = bk.xs[k * nb + i], y = bk.ys[k * nb + i];
        arr.push({ x: +x.toFixed(4), y: +y.toFixed(4), a: +(Math.atan2(y - 0.5, x - 0.5) * 180 / Math.PI).toFixed(2), r: +Math.hypot(x - 0.5, y - 0.5).toFixed(4) });
      }
      return arr;
    };
    /* السرعة الابتدائية الحقيقية = الفرق بين الموضع عند k=0 و k=1 (bodies بتتغيّر أثناء المحاكاة) */
    const v0 = [];
    for (let i = 0; i < nb; i++) {
      const x0 = bk.xs[0 * nb + i], y0 = bk.ys[0 * nb + i], x1 = bk.xs[1 * nb + i], y1 = bk.ys[1 * nb + i];
      v0.push({ ang: +(Math.atan2(y1 - y0, x1 - x0) * 180 / Math.PI).toFixed(2), sp: +(Math.hypot(x1 - x0, y1 - y0) / dt).toFixed(4), a0: +(Math.atan2(y0 - 0.5, x0 - 0.5) * 180 / Math.PI).toFixed(2) });
    }
    runs.push({ impulse: v, nb, dt, v0, s010: snap(0.10), s015: snap(0.15), s060: snap(0.60), shardC: bk.shards.map(s => [+(s.cx).toFixed(4), +(s.cy).toFixed(4)]) });
  }
  /* الفرق بين القوى */
  const diff = (A, B) => {
    let da = 0, ds = 0, n = Math.min(A.length, B.length);
    for (let i = 0; i < n; i++) { let d = Math.abs(A[i].a - B[i].a); if (d > 180) d = 360 - d; da += d; ds += Math.abs(A[i].r - B[i].r); }
    return { meanAngleDiff: +(da / n).toFixed(3), meanRadiusDiff: +(ds / n).toFixed(4) };
  };
  const params = Object.keys(STC.get('phys2d').defaults());
  return {
    runs: runs.map(r => ({ impulse: r.impulse, nb: r.nb, v0ang: r.v0.map(x => x.ang), v0sp: r.v0.map(x => x.sp), cellAng: r.v0.map(x => x.a0), s010: r.s010, s060: r.s060 })),
    speedRatio: runs.map(r => +(r.v0.reduce((a, x) => a + x.sp, 0) / r.nb).toFixed(4)),
    shardCentroids: runs[0].shardC,
    cmp: {
      '0.8_vs_1.9_v0': diff(runs[0].v0, runs[1].v0),
      '0.8_vs_3.4_v0': diff(runs[0].v0, runs[2].v0),
      '0.8_vs_3.4_t015': diff(runs[0].s015, runs[2].s015),
      '0.8_vs_3.4_t010': diff(runs[0].s010, runs[2].s010),
      '0.8_vs_1.9_t010': diff(runs[0].s010, runs[1].s010)
    },
    toolParams: params
  };
}, U);

fs.writeFileSync(path.join(OUT, 'impact-measure.json'), JSON.stringify({ errors, ...out }, null, 1));
const R = out.runs;
console.log('pieces:', R[0].nb, '| tool params:', out.toolParams.join(','));
for (const r of R) console.log(`impulse ${r.impulse}: v0 angles ${JSON.stringify(r.v0ang)}`);
console.log('v0 speeds:', R.map(r => r.impulse + '->' + JSON.stringify(r.v0sp)).join('\n            '));
console.log('cmp:', JSON.stringify(out.cmp, null, 1));
console.log('mean speed per run:', JSON.stringify(out.speedRatio), ' ratio 3.4/0.8 =', +(out.speedRatio[2]/out.speedRatio[0]).toFixed(3));
console.log('t=0.10 radii:', R.map(r => r.impulse + ' -> ' + JSON.stringify(r.s010.map(x => x.r))).join('\n              '));
console.log('t=0.60 radii:', R.map(r => r.impulse + ' -> ' + JSON.stringify(r.s060.map(x => x.r))).join('\n                '));
await browser.close(); srv.close();
