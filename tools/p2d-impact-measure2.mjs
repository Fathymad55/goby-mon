#!/usr/bin/env node
/* tools/p2d-impact-measure2.mjs — قياس اتجاه الضربة: قبل/بعد.
   L = سلوك قديم (من غير hitDir) • A/B/C = اتجاهات مختلفة • نفس القوة/قوى مختلفة.
   الاستخدام: node tools/p2d-impact-measure2.mjs [--outdir /tmp/p2d-impact2]
*/
import fs from 'fs';
import path from 'path';
import http from 'http';
const args = process.argv.slice(2);
const opt = (k, d) => { const i = args.indexOf('--' + k); return i >= 0 ? args[i + 1] : d; };
const ROOT = path.join(path.dirname(new URL(import.meta.url).pathname), '..', 'app');
const OUT = opt('outdir', '/tmp/p2d-impact2');
const MEDIA = opt('media', '/tmp/phys2d-media');
const PORT = +opt('port', 8927);
const CHROME = opt('chrome', process.env.CHROME || '/usr/bin/google-chrome');
fs.mkdirSync(OUT, { recursive: true });
const puppeteer = (await import('puppeteer-core')).default;
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg', '.mp4': 'video/mp4', '.ttf': 'font/ttf', '.woff2': 'font/woff2' };
const srv = await new Promise(res => {
  const s = http.createServer((req, rep) => {
    let p = decodeURIComponent(req.url.split('?')[0]); let base = ROOT;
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
  args: ['--no-sandbox', '--disable-dev-shm-usage', '--enable-unsafe-swiftshader'] });
const page = await browser.newPage();
await page.setViewport({ width: 1680, height: 1000 });
const errors = []; page.on('pageerror', e => errors.push(String(e).slice(0, 200)));
const U = `http://127.0.0.1:${PORT}/__test/`;
await page.goto(`http://127.0.0.1:${PORT}/index.html`, { waitUntil: 'load', timeout: 120000 });
await page.waitForFunction('window.S && window.PHYS2D && window.STC && window.STC.get("phys2d")', { timeout: 120000 });
await new Promise(r => setTimeout(r, 1200));

const out = await page.evaluate(async (U) => {
  const load = src => new Promise((res, rej) => { const el = new Image(); el.crossOrigin = 'anonymous'; el.onload = () => res(el); el.onerror = () => rej(new Error('load ' + src)); el.src = src; });
  const img = await load(U + 'logo.png');
  S.media = S.media || []; S.media.push({ name: 'logo.png', kind: 'image', el: img });
  const base = { elem: 'image', media: 'logo.png', mask: 'none', mode: 'explode', cut: 'alpha', gravity: 1.9, bounce: 0.5, friction: 0.3, spin: 5, shards: 9, size: 0.5, seed: 17, dur: 2.8 };
  const cfgs = [
    { id: 'L08', impulse: 0.8 },
    { id: 'L34', impulse: 3.4 },
    { id: 'A08', impulse: 0.8, hitDir: -35, focus: 0.6, hitAt: 'edge' },
    { id: 'A34', impulse: 3.4, hitDir: -35, focus: 0.6, hitAt: 'edge' },
    { id: 'B34', impulse: 3.4, hitDir: 145, focus: 0.6, hitAt: 'edge' },
    { id: 'C34', impulse: 3.4, hitDir: 90, focus: 0.6, hitAt: 'edge' }
  ];
  const runs = [];
  for (const cfg of cfgs) {
    const p = Object.assign({}, base, cfg); delete p.id;
    PHYS2D.clear();
    const bk = PHYS2D.bake(p, 1920, 1080);
    const nb = bk.nb, dt = bk.dt;
    const at = tt => { const k = Math.max(0, Math.min(bk.n - 1, Math.round(tt / dt))); const o = [];
      for (let i = 0; i < nb; i++) o.push({ x: bk.xs[k * nb + i], y: bk.ys[k * nb + i] }); return o; };
    const s0 = at(0), s10 = at(0.10), s60 = at(0.60);
    const dirs = s10.map((q, i) => Math.atan2(q.y - s0[i].y, q.x - s0[i].x) * 180 / Math.PI);
    const rr = s10.map((q, i) => Math.hypot(q.x - s0[i].x, q.y - s0[i].y));
    const rr60 = s60.map((q, i) => Math.hypot(q.x - 0.5, q.y - 0.5));
    /* الاتجاه المتوسط الدائري */
    let cx = 0, cy = 0; dirs.forEach(a => { cx += Math.cos(a * Math.PI / 180); cy += Math.sin(a * Math.PI / 180); });
    const meanDir = Math.atan2(cy, cx) * 180 / Math.PI;
    const hit = cfg.hitDir == null ? null : cfg.hitDir;
    const within = hit == null ? null : dirs.filter(a => { let d = Math.abs(((a - hit) % 360 + 540) % 360 - 180); return d <= 45; }).length;
    /* كثافة البذور: حجم القطعة مقابل بعدها عن نقطة الاصطدام (نقطة = حافة مقابلة للضربة) */
    let corr = null, cellsNear = null;
    if (cfg.hitDir != null && bk.shards && bk.shards[0] && bk.shards[0].cell) {
      const a = cfg.hitDir * Math.PI / 180, ux = Math.cos(a), uy = Math.sin(a);
      const sx2 = Math.abs(ux) > 1e-4 ? 0.5 / Math.abs(ux) : 1e9, sy2 = Math.abs(uy) > 1e-4 ? 0.5 / Math.abs(uy) : 1e9;
      const ss = Math.min(sx2, sy2) * 0.9, hx = (0.5 - ux * ss - 0.5) * (bk.box ? bk.box.w : 0.5), hy = (0.5 - uy * ss - 0.5) * (bk.box ? bk.box.h : 0.5);
      const ns = [], ds = [];
      bk.shards.forEach(sh => { const c = sh.cell; if (!c) return; ns.push(c.n); ds.push(Math.hypot(sh.cx - hx, sh.cy - hy)); });
      const mN = ns.reduce((x, y) => x + y, 0) / ns.length, mD = ds.reduce((x, y) => x + y, 0) / ds.length;
      let sc = 0, sn = 0, sd = 0;
      for (let i2 = 0; i2 < ns.length; i2++) { const dn = ns[i2] - mN, dd2 = ds[i2] - mD; sc += dn * dd2; sn += dn * dn; sd += dd2 * dd2; }
      corr = +(sc / Math.sqrt(sn * sd)).toFixed(3);
      /* نصّين: نص قريب من نقطة الاصطدام ونص بعيد */
      const medD = ds.slice().sort((a, b) => a - b)[Math.floor(ds.length / 2)];
      const nearA = ns.filter((v, i2) => ds[i2] <= medD), farA = ns.filter((v, i2) => ds[i2] > medD);
      const mean = a => +(a.reduce((x, y) => x + y, 0) / a.length).toFixed(1);
      cellsNear = { areas: ns, dists: ds.map(d => +d.toFixed(3)), nearMeanArea: mean(nearA), farMeanArea: mean(farA), ratio: +(mean(nearA) / mean(farA)).toFixed(3) };
    }
    runs.push({ id: cfg.id, corrAreaVsDist: corr, cells: cellsNear, impulse: cfg.impulse, hitDir: cfg.hitDir ?? null, focus: cfg.focus ?? null,
      nb, cellAng: s0.map(q => +(Math.atan2(q.y - 0.5, q.x - 0.5) * 180 / Math.PI).toFixed(2)),
      dirs: dirs.map(v => +v.toFixed(1)), meanDir: +meanDir.toFixed(1),
      meanR10: +(rr.reduce((a, b) => a + b, 0) / rr.length).toFixed(4),
      meanR60: +(rr60.reduce((a, b) => a + b, 0) / rr60.length).toFixed(4),
      within45: within, s10: s10.map(q => [+q.x.toFixed(4), +q.y.toFixed(4)]) });
  }
  return { runs };
}, U);

const R = Object.fromEntries(out.runs.map(r => [r.id, r]));
const legacyOld = JSON.parse(fs.readFileSync('/tmp/p2d-impact/impact-measure.json', 'utf8'));
const oldL08 = legacyOld.runs[0];
const sameAngles = JSON.stringify(R.L08.cellAng) === JSON.stringify(oldL08.cellAng);
const oldR10 = +(oldL08.s010.map(x => x.r).reduce((a, b) => a + b, 0) / oldL08.s010.length).toFixed(4);
const summary = {
  legacy_identical_geometry: sameAngles,
  legacy_old_meanR10: oldR10, legacy_new_meanR10: R.L08.meanR10,
  legacy_old_cellAng: oldL08.cellAng, legacy_new_cellAng: R.L08.cellAng,
  geometry_same_across_impulse: JSON.stringify(R.A08.cellAng) === JSON.stringify(R.A34.cellAng),
  geometry_legacy_vs_new: JSON.stringify(R.L08.cellAng) === JSON.stringify(R.A34.cellAng),
  spread_ratio_force_legacy: +(R.L34.meanR10 / R.L08.meanR10).toFixed(3),
  spread_ratio_force_dir: +(R.A34.meanR10 / R.A08.meanR10).toFixed(3),
  spread_ratio_force_dir_60: +(R.A34.meanR60 / R.A08.meanR60).toFixed(3),
  dir_flip_A_vs_B: +(((R.B34.meanDir - R.A34.meanDir) % 360 + 540) % 360 - 180).toFixed(1),
  meanDir: { A34: R.A34.meanDir, B34: R.B34.meanDir, C34: R.C34.meanDir },
  within45: { A34: R.A34.within45, B34: R.B34.within45, C34: R.C34.within45, of: R.A34.nb },
  legacy_within45_vs_minus35: R.L08.dirs.filter(a => Math.abs(((a + 35) % 360 + 540) % 360 - 180) <= 45).length
};
fs.writeFileSync(path.join(OUT, 'impact2.json'), JSON.stringify({ errors, summary, runs: out.runs }, null, 1));
console.log(JSON.stringify(summary, null, 1));
for (const r of out.runs) console.log(r.id, 'hitDir', r.hitDir, 'imp', r.impulse, '| meanDir', r.meanDir, '| meanR10', r.meanR10, 'meanR60', r.meanR60, '| within45', r.within45);
await browser.close(); srv.close();
