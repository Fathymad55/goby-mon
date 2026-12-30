#!/usr/bin/env node
/* tools/gm-phys2d-e2e.mjs — تجربة فعلية لكليب «فيزياء 2D» جوه التطبيق نفسه.
   بيفتح app/index.html في كروم، بيبني مشروع فيه كليبات فيزياء (كلمة/شكل/صورة/فيديو/انفجار)،
   بيصوّر الواجهة، بيقيس تكلفة الرسم عند 1080p، وبيصدّر MP4 من محرك التصدير بتاع البرنامج.
   الاستخدام: node tools/gm-phys2d-e2e.mjs --outdir /tmp/phys2d-e2e [--t1 14] [--bench-only]
*/
import fs from 'fs';
import path from 'path';
import http from 'http';
const args = process.argv.slice(2);
const opt = (k, d) => { const i = args.indexOf('--' + k); return i >= 0 ? args[i + 1] : d; };
const ROOT = path.join(path.dirname(new URL(import.meta.url).pathname), '..', 'app');
const OUT = opt('outdir', '/tmp/phys2d-e2e');
const MEDIA = opt('media', '/tmp/phys2d-media');
const PORT = +opt('port', 8911);
const CHROME = opt('chrome', process.env.CHROME || '/usr/bin/google-chrome');
const T1 = +opt('t1', 22.4);
const BENCH_ONLY = args.includes('--bench-only');
fs.mkdirSync(OUT, { recursive: true });

const puppeteer = (await import('puppeteer-core')).default;
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg', '.gif': 'image/gif', '.webp': 'image/webp', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.woff': 'font/woff', '.ttf': 'font/ttf', '.mp4': 'video/mp4', '.webm': 'video/webm', '.wav': 'audio/wav', '.mp3': 'audio/mpeg', '.wasm': 'application/wasm', '.txt': 'text/plain' };
function serve(port) {
  return new Promise(res => {
    const s = http.createServer((req, rep) => {
      if (req.method === 'POST' && req.url.startsWith('/upload')) {
        const p = new URL(req.url, 'http://x').searchParams.get('path');
        const ch = []; req.on('data', c => ch.push(c));
        req.on('end', () => { fs.mkdirSync(path.dirname(p), { recursive: true }); fs.writeFileSync(p, Buffer.concat(ch)); rep.writeHead(200).end('ok'); });
        return;
      }
      let p = decodeURIComponent(req.url.split('?')[0]);
      let base = ROOT;
      if (p.startsWith('/__test/')) { base = MEDIA; p = p.slice(7); }
      if (p === '/') p = '/index.html';
      const f = path.join(base, p);
      if (!f.startsWith(base)) return rep.writeHead(403).end();
      fs.readFile(f, (e, b) => {
        if (e) return rep.writeHead(404).end('nf');
        rep.writeHead(200, { 'Content-Type': MIME[path.extname(f).toLowerCase()] || 'application/octet-stream', 'Cache-Control': 'no-store' }); rep.end(b);
      });
    });
    s.listen(port, '127.0.0.1', () => res(s));
  });
}
const srv = await serve(PORT);
const browser = await puppeteer.launch({
  executablePath: CHROME, headless: 'new',
  args: ['--no-sandbox', '--disable-dev-shm-usage', '--window-size=1680,1000',
    '--autoplay-policy=no-user-gesture-required', '--enable-unsafe-swiftshader']
});
const page = await browser.newPage();
await page.setViewport({ width: 1680, height: 1000, deviceScaleFactor: 1 });
const errors = [];
page.on('pageerror', e => errors.push(String(e).slice(0, 300)));
page.on('console', m => { if (m.type() === 'error') errors.push('console: ' + m.text().slice(0, 300)); });
const report = { errors, steps: [] };

const U = `http://127.0.0.1:${PORT}/__test/`;
await page.goto(`http://127.0.0.1:${PORT}/index.html`, { waitUntil: 'load', timeout: 120000 });
await page.waitForFunction('window.S && window.S.clips && window.EXPV3 && window.STC && window.STC.get("phys2d") && window.PHYS2D', { timeout: 120000 });
await new Promise(r => setTimeout(r, 2500));
report.registered = await page.evaluate(() => {
  const t = STC.get('phys2d');
  return t ? { id: t.id, name: t.name, cat: t.cat, hasRender: typeof t.render === 'function', size: t.size(t.defaults()) } : null;
});

/* ---------- الميديا: صورة PNG مفرّغة + فيديو، من نفس طريقة المشروع ---------- */
report.media = await page.evaluate(async (U) => {
  const load = (tag, src) => new Promise((res, rej) => {
    const el = document.createElement(tag);
    el.crossOrigin = 'anonymous';
    if (tag === 'video') { el.muted = true; el.playsInline = true; el.loop = true; }
    el.onload = () => res(el); el.onerror = () => rej(new Error('load ' + src));
    if (tag === 'video') el.onloadeddata = () => res(el);
    el.src = src;
    if (tag === 'video') { el.load(); }
  });
  const img = await load('img', U + 'logo.png');
  const img2 = await load('img', U + 'skin.png');
  const vid = await load('video', U + 'tex.mp4');
  S.media = S.media || [];
  S.media.push({ name: 'logo.png', kind: 'image', el: img });
  S.media.push({ name: 'skin.png', kind: 'image', el: img2 });
  S.media.push({ name: 'tex.mp4', kind: 'video', el: vid, dur: isFinite(vid.duration) ? vid.duration : 5 });
  return { count: S.media.length, video: { w: vid.videoWidth, h: vid.videoHeight, dur: vid.duration } };
}, U);

/* ---------- لقطة 1: الأداة مفتوحة في الاستوديو ---------- */
if (!BENCH_ONLY) {
  try {
    await page.evaluate(() => { STU.open(); });
    await new Promise(r => setTimeout(r, 600));
    await page.evaluate(() => { STU.openTool('phys2d'); });
    await new Promise(r => setTimeout(r, 1400));
    report.toolOpen = await page.evaluate(() => ({
      name: (document.getElementById('stName') || {}).textContent || '',
      canvas: !!document.querySelector('#stPv canvas'),
      panelInputs: document.querySelectorAll('#stPanel input, #stPanel select').length
    }));
    await page.screenshot({ path: path.join(OUT, 'shot-tool.png') });
    await page.evaluate(() => { STU.close(); });
    await new Promise(r => setTimeout(r, 400));
  } catch (e) { report.steps.push({ toolOpen: 'error', why: String(e).slice(0, 200) }); }
}

/* ---------- المشروع: خمس لقطات فيزياء ---------- */
report.project = await page.evaluate(() => {
  S.w = 1920; S.h = 1080;
  S.clips = (S.clips || []).filter(c => c.type !== 'studio');
  S.tracks = (S.tracks || []).filter(t => !t.studio);
  const bg = '#12100E';
  const specs = [
    { dur: 2.8, params: { elem: 'word', text: 'افتكاسات', color: '#FFD84D', mask: 'none', mode: 'fall', gravity: 1.9, bounce: 0.55, friction: 0.4, impulse: 1.6, spin: 0.5, size: 0.5, dust: 0.9, bg, seed: 3 } },
    { dur: 2.8, params: { elem: 'shape', shape: 'star', color: '#C84630', mask: 'circle', mode: 'collide', gravity: 1.8, bounce: 0.5, friction: 0.35, impulse: 1.4, spin: 2.5, count: 6, size: 0.22, dust: 0.5, bg, seed: 11 } },
    { dur: 2.8, params: { elem: 'image', media: 'skin.png', mask: 'star', mode: 'fall', gravity: 1.7, bounce: 0.4, friction: 0.5, impulse: 1.4, spin: 1.2, size: 0.46, dust: 0.6, bg, seed: 5 } },
    { dur: 2.8, params: { elem: 'video', media: 'tex.mp4', mask: 'hex', mode: 'fall', gravity: 1.6, bounce: 0.45, friction: 0.4, impulse: 1.5, spin: 0.7, size: 0.44, dust: 0.6, bg, seed: 9 } },
    { dur: 2.8, params: { elem: 'image', media: 'logo.png', mask: 'none', mode: 'explode', cut: 'alpha', gravity: 1.9, bounce: 0.5, friction: 0.3, impulse: 1.9, spin: 5, shards: 9, size: 0.5, dust: 1, bg, seed: 17 } },
    /* اتجاه الضربة: نفس اللوجو ونفس القوة، ضربة من تحت-شمال (القطع تطير فوق-يمين) */
    { dur: 2.8, params: { elem: 'image', media: 'logo.png', mask: 'none', mode: 'explode', cut: 'alpha', gravity: 1.9, bounce: 0.5, friction: 0.3, impulse: 1.9, spin: 5, shards: 9, size: 0.5, dust: 1, bg, seed: 17, hitDir: -35, focus: 0.6, hitAt: 'edge' } },
    /* نفس القوة بالظبط، الضربة من الاتجاه المضاد */
    { dur: 2.8, params: { elem: 'image', media: 'logo.png', mask: 'none', mode: 'explode', cut: 'alpha', gravity: 1.9, bounce: 0.5, friction: 0.3, impulse: 1.9, spin: 5, shards: 9, size: 0.5, dust: 1, bg, seed: 17, hitDir: 145, focus: 0.6, hitAt: 'edge' } },
    /* كسر بشقوق: نفس الضربة، تقطيع بالشقوق بدل خلايا Voronoi */
    { dur: 2.8, params: { elem: 'image', media: 'logo.png', mask: 'none', mode: 'explode', cut: 'crack', cracks: 7, gravity: 1.9, bounce: 0.5, friction: 0.3, impulse: 1.9, spin: 5, size: 0.5, dust: 1, bg, seed: 17, hitDir: -35, focus: 0.6, hitAt: 'edge' } },
  ];
  const made = [];
  let t = 0;
  for (const sp of specs) {
    S.t = t;
    const c = STCLIP.addToTimeline({ tool: 'phys2d', params: sp.params, dur: sp.dur });
    if (c) made.push({ id: c.id, start: c.start, dur: c.dur, w: c.p.w, elem: sp.params.elem, mode: sp.params.mode });
    t += sp.dur;
  }
  S.dur = t;
  try { buildTL() } catch (e) {}
  return { clips: made, dur: S.dur, w: S.w, h: S.h };
});

/* ---------- لقطة 2: تايم لاين + كادر معاينة ---------- */
if (!BENCH_ONLY) {
  try {
    await page.evaluate(() => { S.t = 5.0; try { req() } catch (e) {} try { forcePaint() } catch (e) {} });
    await new Promise(r => setTimeout(r, 900));
    await page.screenshot({ path: path.join(OUT, 'shot-timeline.png') });
  } catch (e) { report.steps.push({ timelineShot: 'error', why: String(e).slice(0, 200) }); }
}

/* ---------- قياس تكلفة الرسم عند 1080p ---------- */
report.bench = await page.evaluate(() => {
  const cv = document.createElement('canvas');
  cv.width = 1920; cv.height = 1080;
  const ctx = cv.getContext('2d');
  const p = { elem: 'image', media: 'skin.png', mask: 'star', mode: 'fall', gravity: 1.8, bounce: 0.45, friction: 0.4, impulse: 1.5, spin: 1.5, size: 0.5, dust: 0.8, seed: 5, shadow: 1 };
  const t0 = performance.now();
  const bk = PHYS2D.bake(p, 1920, 1080);
  const bakeMs = performance.now() - t0;
  const N = 120, times = [];
  for (let i = 0; i < N; i++) {
    const t = (i / N) * 3;
    const a = performance.now();
    PHYS2D.draw(ctx, p, t, 1920, 1080);
    times.push(performance.now() - a);
  }
  const pe = { elem: 'word', text: 'GOBY', mask: 'square', mode: 'explode', shards: 9, impulse: 3.4, spin: 5, dust: 1, size: 0.46, seed: 17 };
  const t1 = performance.now(); PHYS2D.bake(pe, 1920, 1080); const bakeExplode = performance.now() - t1;
  const t2 = performance.now(); PHYS2D.bake(p, 1920, 1080); const bakeCached = performance.now() - t2;
  times.sort((a, b) => a - b);
  return {
    bakeMs: +bakeMs.toFixed(2), bakeCachedMs: +bakeCached.toFixed(3), bakeExplodeMs: +bakeExplode.toFixed(2),
    drawAvgMs: +(times.reduce((a, b) => a + b, 0) / times.length).toFixed(2),
    drawP50: +times[Math.floor(N * 0.5)].toFixed(2), drawP95: +times[Math.floor(N * 0.95)].toFixed(2),
    drawMax: +times[N - 1].toFixed(2), frames: bk.n, bodies: bk.nb
  };
});

/* ---------- اختبار سبرينج: نفس المسار اللي بيرسم الحركة ---------- */
report.spring = await page.evaluate(async () => {
  const out = {};
  /* 1) التايم لاين الرئيسي: EASE.spring + kfVal (نفس دالة الرسم) */
  try {
    const c = { id: 999, start: 0, dur: 1, p: { sc: 1 }, kf: { sc: [[0, 1, 'spring'], [1, 2, 'spring']] } };
    const vals = [0, 0.15, 0.3, 0.45, 0.6, 0.8, 1].map(t => +kfVal(c, 'sc', t).toFixed(4));
    out.main = { vals, max: Math.max(...vals), overshoots: Math.max(...vals) > 2.0001, end: vals[vals.length - 1] };
    /* ζ/ω لكل كي فريم: تخميد قوي = مفيش زيادة، تخميد خفيف = زيادة أكبر */
    const soft = { id: 998, start: 0, dur: 1, p: { sc: 1 }, kf: { sc: [[0, 1, 'spring', [0.2, 14]], [1, 2, 'spring']] } };
    const crit = { id: 997, start: 0, dur: 1, p: { sc: 1 }, kf: { sc: [[0, 1, 'spring', [1.2, 6]], [1, 2, 'spring']] } };
    const sv = [0.1, 0.2, 0.3, 0.45, 0.7, 1].map(t => +kfVal(soft, 'sc', t).toFixed(4));
    const cv = [0.1, 0.2, 0.3, 0.45, 0.7, 1].map(t => +kfVal(crit, 'sc', t).toFixed(4));
    out.perKey = { softVals: sv, softMax: Math.max(...sv), critVals: cv, critMax: Math.max(...cv),
      softOvershoots: Math.max(...sv) > 2.001, critOvershoots: Math.max(...cv) > 2.001, bothEndAt2: sv[sv.length-1] === 2 && cv[cv.length-1] === 2 };
  } catch (e) { out.main = { error: String(e).slice(0, 200) }; }
  /* 2) kf2.js (الشل الجديد): easeFn سبرينج بيتحسب من ζ و ω */
  try {
    if (!window.KF2) await new Promise((res, rej) => {
      const sc = document.createElement('script'); sc.src = 'kf2.js?v=1';
      sc.onload = res; sc.onerror = () => rej(new Error('kf2 load'));
      document.head.appendChild(sc);
    });
    const clip = { dur: 1, p: { x: 0 }, kf: { x: [{ t: 0, v: 0, e: 'spring', b: [0.35, 9] }, { t: 1, v: 100, e: 'spring' }] } };
    const vals = [0, 0.1, 0.2, 0.3, 0.45, 0.6, 0.8, 1].map(t => +KF2.valueAt(clip, 'x', t, 0).toFixed(2));
    const soft = { dur: 1, p: { x: 0 }, kf: { x: [{ t: 0, v: 0, e: 'spring', b: [0.9, 6] }, { t: 1, v: 100, e: 'spring' }] } };
    const vals2 = [0.2, 0.45, 0.8].map(t => +KF2.valueAt(soft, 'x', t, 0).toFixed(2));
    out.kf2 = { vals, max: Math.max(...vals), overshoots: Math.max(...vals) > 100.01, end: vals[vals.length - 1], damped09: vals2, inList: (KF2.EASE || []).includes('spring') };
  } catch (e) { out.kf2 = { error: String(e).slice(0, 200) }; }
  return out;
});

/* ---------- التصدير من محرك التصدير بتاع البرنامج ---------- */
if (!BENCH_ONLY) {
  const file = path.join(OUT, 'gm-phys2d-export.mp4');
  try { fs.unlinkSync(file) } catch (e) { }
  await page.evaluate((f) => {
    window.__OUTPATH = f; window.__UP = null;
    window.__testHook = async (blob) => {
      const r = await fetch('/upload?path=' + encodeURIComponent(window.__OUTPATH), { method: 'POST', body: blob });
      window.__UP = await r.text(); return true;
    };
    window.__PROGRESS = [];
    window.__PROGT = setInterval(() => {
      const el = document.getElementById('exPct');
      if (el && el.textContent) window.__PROGRESS.push(el.textContent.replace(/\s+/g, ' ').trim());
    }, 300);
  }, file);
  const t0 = Date.now();
  report.export = await page.evaluate(async (t1) => {
    try {
      const ok = await fastExport({ mul: 100, container: 'mp4', vc: 'avc', t0: 0, t1 });
      return { ok, last: window.__lastExport || null, summary: window.__lastExportSummary || null, up: window.__UP || null };
    } catch (e) { return { error: String(e && e.message || e) } }
  }, T1);
  report.export.wallMs = Date.now() - t0;
  report.export.progress = await page.evaluate(() => { clearInterval(window.__PROGT); return (window.__PROGRESS || []).filter((v, i, a) => a.indexOf(v) === i).slice(0, 10); });
  report.export.file = file;
  report.export.size = fs.existsSync(file) ? fs.statSync(file).size : 0;
}

report.errors = errors.slice(0, 12);
console.log(JSON.stringify(report, null, 1));
await browser.close(); srv.close();
