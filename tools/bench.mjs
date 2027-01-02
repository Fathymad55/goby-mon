#!/usr/bin/env node
/* bench.mjs — PERF-BENCH: قياس أداء ثابت وقابل للمقارنة بين الإصدارات.

   بيقيس على مشروع ثابت (bench/fixture.json) خمس حاجات:
     openMs        فتح التطبيق: من أول تحميل الصفحة لحد ما التطبيق يبقى جاهز ومرسوم
     buildMs       بناء التايم لاين: من تايم لاين فاضي لمشروع القياس كامل (٨٠+ كليب)
     rebuildMs     إعادة البناء: buildTL() كاملة على نفس المشروع (وسيط ٥ مرات)
     playLongTask  إجمالي الـlong tasks في أول ٥ ثواني تشغيل بعد ضغط play
     ramMb         الرام بعد دقيقة تشغيل (مجموع RSS لكل عمليات المتصفح) + JS heap

   التشغيل:  npm run bench              (٣ جولات على docs/ أو على البناء لو موجود)
             npm run bench -- --repeat 5
             npm run bench -- --root .src/work/build
             npm run bench -- --update-baseline
             npm run bench -- --no-fail        (تقرير من غير فشل)

   النتيجة بتتحفظ في bench/results/ باسم فيه التاريخ ورقم الإصدار، والمقارنة بتتم
   مع bench/baseline.json. لو رقم اتدهور أكتر من الحد في bench/thresholds.json
   السكربت بيرجع exit code 1 (عشان الـCI يفشل).
*/
import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';
import os from 'node:os';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const REPO = path.resolve(HERE, '..');
const BENCH = path.join(REPO, 'bench');
const RESULTS = path.join(BENCH, 'results');

let chromium;
try {
  ({ chromium } = await import('playwright'));
} catch {
  console.error('[bench] playwright مش متثبت. شغّل:  npm i --no-save playwright && npx playwright install chromium');
  process.exit(2);
}

// ---------------- args ----------------
const argv = process.argv.slice(2);
const arg = (name, def = null) => {
  const i = argv.indexOf('--' + name);
  if (i < 0) return def;
  const v = argv[i + 1];
  return v && !v.startsWith('--') ? v : true;
};
const REPEAT = Math.max(1, Number(arg('repeat', 3)));
const WARMUP = Math.max(0, Number(arg('warmup', 1)));
const PLAY_MS = Number(arg('play-ms', 5000));
const RAM_AT_MS = Number(arg('ram-at-ms', 60000));
const NO_FAIL = !!arg('no-fail', false);
const UPDATE_BASELINE = !!arg('update-baseline', false);
const QUIET = !!arg('quiet', false);
const ROOT_ARG = arg('root', null);

// ---------------- app root ----------------
function resolveRoot() {
  const cands = [];
  if (ROOT_ARG && ROOT_ARG !== true) cands.push(path.resolve(ROOT_ARG));
  if (process.env.BENCH_ROOT) cands.push(path.resolve(process.env.BENCH_ROOT));
  cands.push(path.join(REPO, '.src/work/build'), path.join(REPO, 'docs'));
  for (const c of cands) {
    if (fs.existsSync(path.join(c, 'index.html'))) return c;
  }
  throw new Error('مفيش index.html في أي مسار مرشح: ' + cands.join(' , '));
}
const ROOT = resolveRoot();

const appVersion = (() => {
  for (const f of ['version.json', 'package.json']) {
    try {
      const j = JSON.parse(fs.readFileSync(path.join(ROOT, f), 'utf8'));
      if (j.version) return j.version;
    } catch {}
  }
  return 'unknown';
})();

const git = (args) => {
  try {
    return execFileSync('git', args, { cwd: REPO, encoding: 'utf8' }).trim();
  } catch { return ''; }
};
const commit = git(['rev-parse', '--short', 'HEAD']) || 'nogit';
const branch = git(['rev-parse', '--abbrev-ref', 'HEAD']) || 'nogit';
const dirty = !!git(['status', '--porcelain']);

// ---------------- static server (with Range, no-store) ----------------
const MIME = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript',
  '.css': 'text/css; charset=utf-8', '.json': 'application/json; charset=utf-8', '.png': 'image/png',
  '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp', '.gif': 'image/gif',
  '.svg': 'image/svg+xml', '.wasm': 'application/wasm', '.mp4': 'video/mp4', '.webm': 'video/webm',
  '.mp3': 'audio/mpeg', '.wav': 'audio/wav', '.ogg': 'audio/ogg', '.m4a': 'audio/mp4',
  '.woff': 'font/woff', '.woff2': 'font/woff2', '.ttf': 'font/ttf', '.otf': 'font/otf',
  '.glb': 'model/gltf-binary', '.vtt': 'text/vtt', '.txt': 'text/plain; charset=utf-8',
};

function serve(root) {
  const srv = http.createServer((req, res) => {
    const url = decodeURIComponent((req.url || '/').split('?')[0]);
    // /__bench/<file> = أصول القياس من جذر الريبو (زي test_vid.webm) مش من مجلد التطبيق
    const fromRepo = url.startsWith('/__bench/');
    const rel = fromRepo ? url.slice('/__bench/'.length) : (url === '/' ? 'index.html' : url);
    let file = path.join(fromRepo ? REPO : root, rel);
    if (!file.startsWith(fromRepo ? REPO : root)) { res.writeHead(403); return res.end(); }
    fs.stat(file, (err, st) => {
      if (err || !st.isFile()) { res.writeHead(404); return res.end('not found'); }
      const type = MIME[path.extname(file).toLowerCase()] || 'application/octet-stream';
      const range = req.headers.range && /bytes=(\d*)-(\d*)/.exec(req.headers.range);
      if (range) {
        const start = range[1] ? Number(range[1]) : 0;
        const end = range[2] ? Number(range[2]) : st.size - 1;
        res.writeHead(206, {
          'content-type': type, 'accept-ranges': 'bytes',
          'content-range': `bytes ${start}-${end}/${st.size}`,
          'content-length': end - start + 1, 'cache-control': 'no-store',
        });
        return fs.createReadStream(file, { start, end }).pipe(res);
      }
      res.writeHead(200, { 'content-type': type, 'content-length': st.size, 'accept-ranges': 'bytes', 'cache-control': 'no-store' });
      fs.createReadStream(file).pipe(res);
    });
  });
  return new Promise((ok) => srv.listen(0, '127.0.0.1', () => ok(srv)));
}

// ---------------- process RSS (Linux only) ----------------
function descendantsRssMb() {
  if (process.platform !== 'linux') return null;
  const kids = new Map();
  let total = 0;
  let procs;
  try { procs = fs.readdirSync('/proc').filter((d) => /^\d+$/.test(d)); } catch { return null; }
  const info = [];
  for (const pid of procs) {
    try {
      const stat = fs.readFileSync(`/proc/${pid}/stat`, 'utf8');
      const ppid = Number(stat.slice(stat.lastIndexOf(')') + 2).split(' ')[1]);
      const status = fs.readFileSync(`/proc/${pid}/status`, 'utf8');
      const m = /VmRSS:\s+(\d+) kB/.exec(status);
      // PSS بيوزّع الصفحات المشتركة على أصحابها — أدق من RSS في المتصفح
      let pss = 0;
      try {
        const roll = fs.readFileSync(`/proc/${pid}/smaps_rollup`, 'utf8');
        const pm = /^Pss:\s+(\d+) kB/m.exec(roll);
        if (pm) pss = Number(pm[1]);
      } catch {}
      info.push({ pid: Number(pid), ppid, rss: m ? Number(m[1]) : 0, pss });
    } catch {}
  }
  for (const p of info) {
    if (!kids.has(p.ppid)) kids.set(p.ppid, []);
    kids.get(p.ppid).push(p);
  }
  const stack = [...(kids.get(process.pid) || [])];
  let pssTotal = 0, anyPss = false;
  while (stack.length) {
    const p = stack.pop();
    total += p.rss;
    if (p.pss) { pssTotal += p.pss; anyPss = true; }
    for (const k of kids.get(p.pid) || []) stack.push(k);
  }
  // PSS لو متاح (أدق)، وإلا RSS
  const kb = anyPss ? pssTotal : total;
  return kb ? +(kb / 1024).toFixed(1) : null;
}

// ---------------- in-page helpers ----------------
// بيمسك لحظة ما التطبيق يبقى جاهز (S + cv + تايم لاين) في أول فريم
const READY_PROBE = () => {
  window.__benchReadyAt = 0;
  const tick = () => {
    if (!window.__benchReadyAt && window.S && window.cv && document.getElementById('tl')) {
      window.__benchReadyAt = performance.now();
    }
    if (!window.__benchReadyAt) requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
};

async function buildFixedProject(page, fx) {
  return page.evaluate(async (fx) => {
    const S = window.S;
    const out = {};
    const mkTrack = (k) => {
      const t = (S.tracks || []).find((x) => x.k === k);
      return t ? t.id : undefined;
    };

    // --- تصفير الحالة
    S.clips.length = 0;
    if (Array.isArray(S.media)) S.media.length = 0;
    S.sel = null; S.t = 0;
    window.buildTL();

    // --- الأصول (مش داخلة في القياس)
    const card = document.createElement('canvas');
    card.width = 1280; card.height = 720;
    const g = card.getContext('2d');
    const grd = g.createLinearGradient(0, 0, 1280, 720);
    grd.addColorStop(0, '#1b4fa0'); grd.addColorStop(1, '#e8a33d');
    g.fillStyle = grd; g.fillRect(0, 0, 1280, 720);
    g.fillStyle = '#fff'; g.font = 'bold 90px sans-serif'; g.fillText('BENCH', 430, 390);
    const cardURL = card.toDataURL('image/png');
    const pngBlob = await new Promise((r) => card.toBlob(r, 'image/png'));

    // نغمة WAV متولّدة في الصفحة (نفس البايتات كل مرة)
    const { seconds, rate } = fx.media.tone;
    const n = rate * seconds;
    const buf = new ArrayBuffer(44 + n * 2);
    const dv = new DataView(buf);
    const wr = (o, s) => { for (let i = 0; i < s.length; i++) dv.setUint8(o + i, s.charCodeAt(i)); };
    wr(0, 'RIFF'); dv.setUint32(4, 36 + n * 2, true); wr(8, 'WAVEfmt ');
    dv.setUint32(16, 16, true); dv.setUint16(20, 1, true); dv.setUint16(22, 1, true);
    dv.setUint32(24, rate, true); dv.setUint32(28, rate * 2, true);
    dv.setUint16(32, 2, true); dv.setUint16(34, 16, true); wr(36, 'data'); dv.setUint32(40, n * 2, true);
    for (let i = 0; i < n; i++) dv.setInt16(44 + i * 2, Math.round(Math.sin(i / 16) * 8000), true);

    const files = [
      new File([pngBlob], fx.media.image.name, { type: 'image/png' }),
      new File([buf], fx.media.tone.name, { type: 'audio/wav' }),
    ];
    try {
      const vr = await fetch('/__bench/' + fx.media.video);
      const vb = await vr.blob();
      files.push(new File([vb], 'bench-vid.webm', { type: 'video/webm' }));
    } catch (e) { out.videoErr = String(e); }
    try { await window.importFiles(files); } catch (e) { out.importErr = String(e); }
    await new Promise((r) => setTimeout(r, 50));
    out.media = (S.media || []).map((m) => m.name);

    // --- مقاس الكانفس الثابت بتاع مشروع القياس
    if (fx.canvas) { S.w = fx.canvas.w; S.h = fx.canvas.h; }

    // --- القياس: بناء التايم لاين من الصفر
    const t0 = performance.now();
    for (const c of fx.clips) {
      const spec = { type: c.type, dur: c.dur, start: c.start, p: c.p || {} };
      if (c.type === 'text') { spec.text = c.text; spec.track = mkTrack('text'); }
      else if (c.type === 'shape') { spec.kind = c.kind; spec.track = mkTrack('shape'); }
      else if (c.type === 'bg') { spec.kind = 'img'; spec.src = cardURL; spec.track = mkTrack('bg'); }
      else if (c.type === 'media') {
        spec.kind = c.kind; spec.mediaName = c.mediaName;
        spec.track = mkTrack(c.kind === 'audio' ? 'audio' : 'media');
      }
      try { window.addClip(spec); } catch (e) { out.addErr = (out.addErr || 0) + 1; }
    }
    S.dur = fx.duration;
    window.buildTL();
    if (window.sizeCanvas) window.sizeCanvas();
    void document.body.offsetHeight;
    out.buildMs = +(performance.now() - t0).toFixed(1);

    // --- القياس: إعادة بناء كاملة على نفس المشروع (٥ مرات، بناخد الوسيط)
    const reb = [];
    for (let i = 0; i < 5; i++) {
      const a = performance.now();
      window.buildTL();
      void document.body.offsetHeight;
      reb.push(+(performance.now() - a).toFixed(1));
    }
    out.rebuilds = reb;

    out.clips = (S.clips || []).length;
    out.expected = fx.clips.length;
    out.nodes = document.getElementsByTagName('*').length;
    out.playing = !!S.playing;
    return out;
  }, fx);
}

async function measurePlay(page, ms) {
  const btn = await page.$('#play');
  if (!btn) throw new Error('زرار play مش موجود في الصفحة');
  // الضغط الأول (بياخد وقته لو الmain thread مشغول)، وبعديه بندقّق نافذة القياس
  await btn.click();
  await page.evaluate(() => {
    window.__lt = []; window.__fr = []; window.__rafStop = false;
    window.__t0 = performance.now();
    try {
      window.__lto = new PerformanceObserver((l) => { for (const e of l.getEntries()) window.__lt.push(Math.round(e.duration)); });
      window.__lto.observe({ entryTypes: ['longtask'] });
    } catch (e) {}
    // فريمات حقيقية: طول كل فريم من rAF
    let last = performance.now();
    const loop = (t) => {
      const d = t - last; last = t;
      if (d > 0 && d < 2000) window.__fr.push(d);
      if (!window.__rafStop) requestAnimationFrame(loop);
    };
    requestAnimationFrame(loop);
  });
  await page.waitForTimeout(ms);
  const r = await page.evaluate(() => {
    try { window.__lto && window.__lto.disconnect(); } catch (e) {}
    window.__rafStop = true;
    const wallMs = Math.max(1, performance.now() - window.__t0);
    const lt = window.__lt || [];
    const total = lt.reduce((a, b) => a + b, 0);
    const fr = (window.__fr || []).slice().sort((a, b) => a - b);
    const p95 = fr.length ? fr[Math.min(fr.length - 1, Math.floor(fr.length * 0.95))] : 0;
    return {
      count: lt.length,
      totalMs: total,
      maxMs: lt.length ? Math.max(...lt) : 0,
      wallMs: Math.round(wallMs),
      blockedPct: +((total / wallMs) * 100).toFixed(1),
      frames: fr.length,
      fps: fr.length ? +((fr.length / (wallMs / 1000))).toFixed(1) : 0,
      p95FrameMs: +p95.toFixed(1),
      playing: !!window.S.playing, t: window.S.t,
    };
  });
  // وقف التشغيل تاني
  await page.evaluate(() => { if (window.S && window.S.playing) { const b = document.getElementById('play'); b && b.click(); } });
  return r;
}

async function measureMemory(page, client) {
  let heapMb = null, nodes = null;
  try {
    await page.evaluate(() => { try { window.gc && window.gc(); } catch (e) {} });
    await page.waitForTimeout(300);
    const m = await page.evaluate(() => {
      const pm = performance.memory || {};
      return { used: pm.usedJSHeapSize || null, total: pm.totalJSHeapSize || null };
    });
    if (m.used) heapMb = +(m.used / 1048576).toFixed(1);
  } catch {}
  try {
    if (client) {
      const { metrics } = await client.send('Performance.getMetrics');
      const get = (n) => (metrics.find((x) => x.name === n) || {}).value;
      const h = get('JSHeapUsedSize');
      if (h && heapMb == null) heapMb = +(h / 1048576).toFixed(1);
      nodes = get('Nodes') || null;
    }
  } catch {}
  return { heapMb, nodes, rssMb: descendantsRssMb() };
}

// ---------------- thresholds ----------------
const DEFAULT_THRESHOLDS = {
  openMs: { pct: 0.30, floor: 250, dir: 'up', label: 'فتح التطبيق (ms)' },
  buildMs: { pct: 0.30, floor: 40, dir: 'up', label: 'بناء التايم لاين (ms)' },
  rebuildMs: { pct: 0.30, floor: 15, dir: 'up', label: 'إعادة البناء (ms)' },
  playLongTaskMs: { pct: 0.35, floor: 40, dir: 'up', label: 'long tasks بعد play (ms)' },
  playP95FrameMs: { pct: 0.30, floor: 8, dir: 'up', label: 'فريم p95 أثناء play (ms)' },
  ramMb: { pct: 0.25, floor: 60, dir: 'up', label: 'الرام بعد دقيقة (MB)' },
  heapMb: { pct: 0.30, floor: 40, dir: 'up', label: 'JS heap بعد دقيقة (MB)' },
};
function loadThresholds() {
  try {
    const j = JSON.parse(fs.readFileSync(path.join(BENCH, 'thresholds.json'), 'utf8'));
    return { ...DEFAULT_THRESHOLDS, ...(j.metrics || j) };
  } catch { return DEFAULT_THRESHOLDS; }
}
const THRESHOLDS = loadThresholds();

const median = (a) => {
  const b = a.filter((x) => typeof x === 'number' && isFinite(x)).slice().sort((x, y) => x - y);
  if (!b.length) return null;
  return b.length % 2 ? b[Math.floor(b.length / 2)] : (b[b.length / 2 - 1] + b[b.length / 2]) / 2;
};

// ---------------- run ----------------
const t_start = Date.now();
const srv = await serve(ROOT);
const base = `http://127.0.0.1:${srv.address().port}`;
const fx = JSON.parse(fs.readFileSync(path.join(BENCH, 'fixture.json'), 'utf8'));

if (!QUIET) {
  console.log(`\n=== PERF-BENCH ===`);
  console.log(`app root : ${path.relative(REPO, ROOT) || '.'}  (version ${appVersion}, ${branch}@${commit}${dirty ? ' + تعديلات غير مرفوعة' : ''})`);
  console.log(`fixture  : ${fx.clips.length} كليب، ${fx.duration}ث — ${REPEAT} جولات، كل جولة: play ${PLAY_MS}ms + رام عند ${RAM_AT_MS}ms`);
}

const browser = await chromium.launch({
  executablePath: process.env.CHROME_PATH || undefined,
  args: [
    '--no-sandbox', '--disable-dev-shm-usage',
    '--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist',
    '--autoplay-policy=no-user-gesture-required',
    '--enable-precise-memory-info',
    '--js-flags=--expose-gc',
    '--disable-background-timer-throttling', '--disable-renderer-backgrounding',
  ],
});
const browserVersion = browser.version();

const runs = [];
const errors = [];
const TOTAL_ROUNDS = WARMUP + REPEAT;
try {
  for (let i = 0; i < TOTAL_ROUNDS; i++) {
    const warm = i < WARMUP;
    const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 } });
    // كل الشبكة الخارجية مقطوعة — القياس على الملفات المحلية بس، عشان الأرقام متتأرجحش
    await ctx.route('**/*', (route) => {
      const u = route.request().url();
      return u.startsWith(base) ? route.continue() : route.abort();
    });
    await ctx.addInitScript(READY_PROBE);
    const page = await ctx.newPage();
    const pageErrors = [];
    page.on('pageerror', (e) => pageErrors.push(String(e).slice(0, 200)));
    page.setDefaultTimeout(120000);

    const openedAt = Date.now();
    await page.goto(base + '/index.html', { waitUntil: 'domcontentloaded', timeout: 120000 });
    await page.waitForFunction(() => !!window.__benchReadyAt || (window.S && window.cv), { timeout: 120000, polling: 50 });
    const nav = await page.evaluate(() => {
      const n = performance.getEntriesByType('navigation')[0] || {};
      return {
        ready: Math.round(window.__benchReadyAt || performance.now()),
        dcl: Math.round(n.domContentLoadedEventEnd || 0),
        load: Math.round(n.loadEventEnd || 0),
      };
    });
    const openMs = nav.ready;

    const built = await buildFixedProject(page, fx);
    const play = await measurePlay(page, PLAY_MS);

    // جولة التسخين مش بتستنى الدقيقة ومش بتقيس الرام — بتسخّن الكاش والـJIT بس
    let mem = { heapMb: null, nodes: null, rssMb: null };
    if (!warm) {
      const waitFor = RAM_AT_MS - (Date.now() - openedAt);
      if (waitFor > 0) await page.waitForTimeout(waitFor);
      const client = await ctx.newCDPSession(page).catch(() => null);
      if (client) { try { await client.send('Performance.enable'); } catch {} }
      mem = await measureMemory(page, client);
    }

    const run = {
      openMs,
      buildMs: built.buildMs,
      rebuildMs: median(built.rebuilds),
      playLongTaskMs: play.totalMs,
      playLongTaskCount: play.count,
      playLongTaskMaxMs: play.maxMs,
      playBlockedPct: play.blockedPct,
      playFps: play.fps,
      playP95FrameMs: play.p95FrameMs,
      playWindowMs: play.wallMs,
      ramMb: mem.rssMb,
      heapMb: mem.heapMb,
      domNodes: mem.nodes || built.nodes,
      clips: built.clips,
      expectedClips: built.expected,
      playAdvanced: play.t,
      errors: pageErrors,
    };
    if (warm) {
      if (!QUIET) console.log(`  تسخين ${i + 1}/${WARMUP}: open ${run.openMs}ms · build ${run.buildMs}ms · longtask ${run.playLongTaskMs}ms (مش داخل في النتيجة)`);
      await ctx.close();
      continue;
    }
    runs.push(run);
    if (!QUIET) {
      console.log(
        `  جولة ${i + 1 - WARMUP}/${REPEAT}: open ${run.openMs}ms · build ${run.buildMs}ms · rebuild ${run.rebuildMs}ms · ` +
        `longtask ${run.playLongTaskMs}ms · fps ${run.playFps} · ram ${run.ramMb == null ? 'n/a' : run.ramMb + 'MB'} · heap ${run.heapMb}MB · ` +
        `كليبات ${run.clips}/${run.expectedClips}` +
        (run.errors.length ? ` · أخطاء ${run.errors.length}` : '')
      );
    }
    if (built.clips < built.expected * 0.9) errors.push(`التايم لاين مبنى ناقص: ${built.clips}/${built.expected} كليب`);
    if (built.addErr) errors.push(`${built.addErr} كليب فشل في الإضافة`);
    if (built.importErr) errors.push('فشل استيراد الأصول: ' + built.importErr);
    if (!(play.t > 0.5)) errors.push('التشغيل مشي أقل من نصف ثانية — يمكن play مش بيشتغل');
    if (pageErrors.length) errors.push('أخطاء صفحة: ' + pageErrors.slice(0, 2).join(' | '));
    await ctx.close();
  }
} finally {
  await browser.close();
  srv.close();
}

// ---------------- aggregate ----------------
const METRIC_KEYS = ['openMs', 'buildMs', 'rebuildMs', 'playLongTaskMs', 'playP95FrameMs', 'ramMb', 'heapMb'];
const agg = {};
for (const k of METRIC_KEYS) {
  const vals = runs.map((r) => r[k]).filter((v) => typeof v === 'number' && isFinite(v));
  const m = median(vals);
  const mn = vals.length ? Math.min(...vals) : null;
  const mx = vals.length ? Math.max(...vals) : null;
  agg[k] = { median: m, min: mn, max: mx, spreadPct: m ? +(((mx - mn) / m) * 100).toFixed(1) : null, values: vals };
}

// ---------------- baseline compare ----------------
const baselinePath = path.join(BENCH, 'baseline.json');
let baseline = null;
try { baseline = JSON.parse(fs.readFileSync(baselinePath, 'utf8')); } catch {}

const rows = [];
let regressed = 0;
for (const k of METRIC_KEYS) {
  const t = THRESHOLDS[k] || DEFAULT_THRESHOLDS[k];
  const cur = agg[k].median;
  const old = baseline && baseline.metrics && baseline.metrics[k] ? baseline.metrics[k].median : null;
  let deltaPct = null, verdict = 'new';
  if (old != null && cur != null && old > 0) {
    deltaPct = +(((cur - old) / old) * 100).toFixed(1);
    const limit = old * (1 + (t.pct || 0.3)) + (t.floor || 0);
    verdict = cur > limit ? 'REGRESSED' : 'ok';
    if (verdict === 'REGRESSED') regressed++;
  }
  rows.push({ key: k, label: (t && t.label) || k, baseline: old, current: cur, deltaPct, verdict,
    limit: old != null && t ? +(old * (1 + (t.pct || 0.3)) + (t.floor || 0)).toFixed(1) : null,
    spreadPct: agg[k].spreadPct, values: agg[k].values });
}

// ---------------- report ----------------
const date = new Date();
const stamp = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}_${String(date.getHours()).padStart(2, '0')}${String(date.getMinutes()).padStart(2, '0')}`;
const fmt = (v, d = 1) => (v == null ? '—' : (typeof v === 'number' ? v.toFixed(d).replace(/\.0$/, '') : String(v)));

const header = ['metric', 'baseline', 'current', 'الحد', 'Δ%', 'تأرجح', 'الحكم', 'المقياس'];
const table = [];
table.push(header);
for (const r of rows) {
  table.push([
    r.key, fmt(r.baseline), fmt(r.current), fmt(r.limit),
    r.deltaPct == null ? '—' : (r.deltaPct > 0 ? '+' : '') + r.deltaPct + '%',
    r.spreadPct == null ? '—' : '±' + r.spreadPct + '%',
    r.verdict === 'REGRESSED' ? 'FAIL' : r.verdict === 'new' ? 'new' : 'ok',
    r.label,
  ]);
}
const widths = header.map((_, i) => Math.max(...table.map((row) => String(row[i]).length)));
const line = (row) => row.map((c, i) => String(c).padEnd(widths[i])).join('  ');
const tableText = [line(table[0]), widths.map((w) => '-'.repeat(w)).join('  '), ...table.slice(1).map(line)].join('\n');

if (!QUIET) {
  console.log('\n' + tableText + '\n');
  console.log(`جولات: ${runs.length} · قيمة كل جولة: ` + METRIC_KEYS.map((k) => `${k}=[${agg[k].values.join(', ')}]`).join('  '));
  if (errors.length) console.log('ملاحظات:\n - ' + errors.join('\n - '));
  if (!baseline) console.log('مفيش baseline لسه — أول قياس اتحفظ، شغّل تاني للمقارنة.');
}

// markdown
const md = [
  `### PERF-BENCH — ${appVersion} (${commit}${dirty ? '+' : ''}) — ${date.toISOString().slice(0, 16).replace('T', ' ')}`,
  '',
  `المشروع الثابت: ${fx.clips.length} كليب / ${fx.duration}ث · ${runs.length} جولات · chromium ${browserVersion}`,
  '',
  '| المقياس | metric | baseline | current | الحد | Δ% | تأرجح | الحكم |',
  '|---|---|---|---|---|---|---|---|',
  ...rows.map((r) => `| ${r.label} | \`${r.key}\` | ${fmt(r.baseline)} | **${fmt(r.current)}** | ${fmt(r.limit)} | ${r.deltaPct == null ? '—' : (r.deltaPct > 0 ? '+' : '') + r.deltaPct + '%'} | ${r.spreadPct == null ? '—' : '±' + r.spreadPct + '%'} | ${r.verdict === 'REGRESSED' ? '✗ تدهور' : r.verdict === 'new' ? 'أول قياس' : '✓'} |`),
  '',
].join('\n');

// ---------------- save ----------------
fs.mkdirSync(RESULTS, { recursive: true });
const record = {
  format: 'goby-perf-bench', v: 1,
  date: date.toISOString(), dateLocal: stamp,
  version: appVersion, commit, branch, dirty,
  root: path.relative(REPO, ROOT) || '.',
  chromium: browserVersion, repeat: REPEAT, playMs: PLAY_MS, ramAtMs: RAM_AT_MS,
  fixture: { clips: fx.clips.length, duration: fx.duration, file: 'bench/fixture.json' },
  metrics: agg, runs, rows, errors,
  verdict: errors.length || regressed ? 'fail' : 'pass',
  durationMs: Date.now() - t_start,
};
const outFile = path.join(RESULTS, `${stamp}_${appVersion}_${commit}.json`);
fs.writeFileSync(outFile, JSON.stringify(record, null, 1));
fs.writeFileSync(path.join(RESULTS, 'latest.json'), JSON.stringify(record, null, 1));
fs.writeFileSync(path.join(RESULTS, 'latest.md'), md);
if (UPDATE_BASELINE) {
  fs.writeFileSync(baselinePath, JSON.stringify({
    format: 'goby-perf-baseline', v: 1, date: record.date, version: appVersion, commit,
    metrics: agg, thresholds: THRESHOLDS,
  }, null, 1) + '\n');
  if (!QUIET) console.log(`baseline اتحدّث: ${path.relative(REPO, baselinePath)}`);
}
if (process.env.GITHUB_STEP_SUMMARY) {
  try { fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY, md + '\n'); } catch {}
}
if (!QUIET) {
  console.log(`النتيجة: ${path.relative(REPO, outFile)}  (${((Date.now() - t_start) / 1000).toFixed(0)}ث)`);
  console.log(`الحكم النهائي: ${record.verdict === 'pass' ? 'تمام' : 'فيه مشكلة'}`);
}

process.exit(record.verdict === 'pass' || NO_FAIL ? 0 : 1);
