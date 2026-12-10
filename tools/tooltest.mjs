/* tooltest.mjs — هارنس اختبار الأدوات: بيفتح كل أداة في البرنامج، بيدوّر كل تحكم رقمي
   وكل زرار بأحداث حقيقية، بيقيس الوقت وأطول longtask، وبيطلّع تقرير لكل بيلد.
   التشغيل: node tools/tooltest.mjs   (بيقرا نسخة version.json وبيحط التقرير في reports/)
   في CI بيستخدم كروم Playwright؛ محليًا لو موجود CHROME_PATH بيستخدمه. */
import { chromium } from 'playwright';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';

const ROOT = path.resolve(process.cwd(), 'docs');
const PORT = Number(process.env.PORT || 8199);
const CHROME = process.env.CHROME_PATH || undefined;
const MAX_CTRL = Number(process.env.MAX_CTRL || 8);
const MAX_BTN = Number(process.env.MAX_BTN || 6);
const HANG_MS = Number(process.env.HANG_MS || 5000);
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css',
  '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg',
  '.webp': 'image/webp', '.svg': 'image/svg+xml', '.wasm': 'application/wasm', '.mp4': 'video/mp4',
  '.webm': 'video/webm', '.mp3': 'audio/mpeg', '.wav': 'audio/wav', '.woff2': 'font/woff2', '.ttf': 'font/ttf', '.glb': 'model/gltf-binary' };

function serve() {
  return new Promise(res => {
    const srv = http.createServer((req, rq) => {
      const u = decodeURIComponent((req.url || '/').split('?')[0]);
      let f = path.join(ROOT, u === '/' ? 'index.html' : u);
      if (!f.startsWith(ROOT)) { rq.writeHead(403); return rq.end(); }
      fs.readFile(f, (e, buf) => {
        if (e) { rq.writeHead(404); return rq.end('nf'); }
        rq.writeHead(200, { 'content-type': MIME[path.extname(f).toLowerCase()] || 'application/octet-stream' });
        rq.end(buf);
      });
    });
    srv.listen(PORT, () => res(srv));
  });
}

const version = (() => { try { return JSON.parse(fs.readFileSync(path.join(ROOT, 'version.json'), 'utf8')).version } catch { return 'unknown' } })();

const MEASURE = `async (cfg) => {
  const o = { open: !!window.STU && !!STU.cv, controls: 0, btns: 0, fails: 0, times: [], longest: 0 };
  const lt = []; const po = new PerformanceObserver(l => { for (const e of l.getEntries()) lt.push(Math.round(e.duration)) });
  try { po.observe({ entryTypes: ['longtask'] }) } catch (e) {}
  const ranges = [...document.querySelectorAll('#stPanel input[type=range]')];
  o.controls = ranges.length;
  for (const r of ranges.slice(0, cfg.maxCtrl)) {
    const t0 = performance.now();
    const v = +r.value, mn = +r.min || 0, mx = +r.max || 100;
    r.value = String(Math.min(mx, Math.max(mn, v + (mx - mn) * 0.1)));
    r.dispatchEvent(new Event('input', { bubbles: true }));
    r.dispatchEvent(new Event('change', { bubbles: true }));
    await new Promise(rr => requestAnimationFrame(() => setTimeout(rr, 0)));
    o.times.push(Math.round(performance.now() - t0));
  }
  const bs = [...document.querySelectorAll('#stPanel button')].filter(b => !/تصدير|Camtasia|نزّل|تحميل|حذف/.test(b.textContent || ''));
  o.btns = bs.length;
  for (const b of bs.slice(0, cfg.maxBtn)) {
    try { b.click(); await new Promise(rr => setTimeout(rr, 120)) } catch (e) { o.fails++ }
  }
  await new Promise(r => setTimeout(r, 400));
  try { po.disconnect() } catch (e) {}
  o.longest = lt.length ? Math.max(...lt) : 0;
  o.median = o.times.length ? o.times.slice().sort((a, b) => a - b)[Math.floor(o.times.length / 2)] : 0;
  o.max = o.times.length ? Math.max(...o.times) : 0;
  return o;
}`;

(async () => {
  const srv = await serve();
  const browser = await chromium.launch({ executablePath: CHROME, args: ['--no-sandbox', '--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const rows = [];
  try {
    const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
    const pg0 = await ctx.newPage();
    await pg0.goto(`http://127.0.0.1:${PORT}/index.html`, { waitUntil: 'load', timeout: 60000 });
    await pg0.waitForTimeout(3000);
    const tools = await pg0.evaluate(() => {
      try { return STC.list().map(t => ({ id: t.id, name: t.name })) } catch (e) { return [] }
    });
    if (!tools.length) throw new Error('tool registry not found (STC.list)');
    const LIMIT = Number(process.env.TOOLS_LIMIT || tools.length);
    for (const t of tools.slice(0, LIMIT)) {
      const row = { id: t.id, name: t.name };
      const pg = await ctx.newPage();
      pg.setDefaultTimeout(30000);
      const errs = []; pg.on('pageerror', e => errs.push(String(e.message).slice(0, 90)));
      const t0 = Date.now();
      try {
        await pg.goto(`http://127.0.0.1:${PORT}/index.html`, { waitUntil: 'load', timeout: 60000 });
        await pg.waitForTimeout(2500);
        await pg.evaluate(async (id) => { STU.open(); await STU.loadTool(id); STU.openTool(id) }, t.id);
        await pg.waitForTimeout(t.id.match(/3d|world|rig2d|stickman|toon2d/) ? 4500 : 2500);
        const m = await Promise.race([
          pg.evaluate(new Function('cfg', 'return (' + MEASURE + ')(cfg)'), { maxCtrl: MAX_CTRL, maxBtn: MAX_BTN }),
          new Promise((_, rej) => setTimeout(() => rej(new Error('hang >' + HANG_MS + 'ms')), HANG_MS))
        ]);
        Object.assign(row, m);
      } catch (e) {
        row.error = String(e.message || e).split('\n')[0].slice(0, 110);
      }
      row.secs = +((Date.now() - t0) / 1000).toFixed(1);
      row.pageErrors = errs.slice(0, 2);
      rows.push(row);
      console.log(JSON.stringify(row));
      await pg.close().catch(() => {});
    }
    await ctx.close().catch(() => {});
  } finally {
    await browser.close(); srv.close();
  }
  const bad = rows.filter(r => r.error || r.fails);
  const md = [];
  md.push(`# تقرير الأدوات — ${version}\n`);
  md.push(`${rows.length} أداة، ${bad.length} فيها مشكلة. أرقام الـ٣دي على رندر برمجي (SwiftShader) فمتضخّمة.\n`);
  md.push('| أداة | تحكم | أزرار | وسيط مللي | أطول longtask | فشل | ثواني | ملاحظة |');
  md.push('|---|---|---|---|---|---|---|---|');
  for (const r of rows) md.push(`| ${r.name || r.id} | ${r.controls ?? '—'} | ${r.btns ?? '—'} | ${r.median ?? '—'} | ${r.longest ?? '—'} | ${r.fails ?? '—'} | ${r.secs} | ${r.error || ''} |`);
  fs.mkdirSync('reports', { recursive: true });
  fs.writeFileSync(path.join('reports', `tooltest-${version}.md`), md.join('\n') + '\n');
  fs.writeFileSync(path.join('reports', `tooltest-${version}.json`), JSON.stringify({ version, rows }, null, 1));
  fs.writeFileSync(path.join('reports', 'tooltest-latest.md'), md.join('\n') + '\n');
  console.log(`report: reports/tooltest-${version}.md`);
  if (process.env.STRICT === '1' && bad.length) process.exit(1);
})();
