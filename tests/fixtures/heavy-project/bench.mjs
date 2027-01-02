/* bench.mjs — heavy-project test harness for goby-mon (works on Linux/Windows/macOS)
 *
 * Builds a 9-minute, 10-track, 141-clip project from REAL imported media
 * (6x 90s 1080p H.264 + 15x 1080p PNG + 3 real audio files, ~340 MB), then
 * measures the things that break on heavy projects:
 *
 *   build      timeline build, first frame, playback fps, zoom, drag
 *   autosave   localStorage vs IndexedDB autosave (PS.autoTs), saveRec cost
 *   crash      SIGKILL the browser mid-session, relaunch, check that the
 *              project AND its media came back (not just clip names)
 *   export     export a range to a real .mp4 and report time / fps / RAM
 *
 * Usage:
 *   node gen_media.sh           # first: generate the media (see that script)
 *   node bench.mjs all          # everything, one process
 *   node bench.mjs build        # one stage
 *   node bench.mjs crash
 *   node bench.mjs export --t0 0 --t1 540
 *
 * Env (all optional, sensible defaults):
 *   GM_APP     path to the app/ folder          (default ./app)
 *   GM_MEDIA   folder with v1..v6.mp4 img1..15.png music/voice/sting.mp3
 *   GM_OUT     where reports + exported files go
 *   GM_PROFILE chrome profile dir (persist for the crash test)
 *   GM_CHROME  chrome/edge executable (auto-detected when omitted)
 *   GM_PORT    local http port (default 8931)
 *
 * Requires: ffmpeg on PATH (only for gen_media.sh), puppeteer-core installed,
 * and a Chrome/Chromium binary. Nothing else.
 */
import fs from 'fs';
import path from 'path';
import http from 'http';
import { spawnSync } from 'child_process';

const ENV = process.env;
const ROOT = path.resolve(ENV.GM_APP || './app');
const MEDIA = path.resolve(ENV.GM_MEDIA || './media');
const OUT = path.resolve(ENV.GM_OUT || './bench-out');
const PROFILE = path.resolve(ENV.GM_PROFILE || './bench-profile');
const PORT = +(ENV.GM_PORT || 8931);
/* طول التايم لاين بالثواني: ٩ دقايق افتراضيًا، والـCI بينادي بـ١٨٠ */
const DUR = Math.max(30, +(ENV.GM_DUR || 540));
fs.mkdirSync(OUT, { recursive: true });

function findChrome() {
  if (ENV.GM_CHROME) return ENV.GM_CHROME;
  const cands = [
    '/usr/bin/google-chrome', '/usr/bin/chromium', '/usr/bin/chromium-browser',
    'C:/Program Files/Google/Chrome/Application/chrome.exe',
    'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe',
    'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
    '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'
  ];
  for (const c of cands) if (fs.existsSync(c)) return c;
  throw new Error('No Chrome found — set GM_CHROME');
}

const args = process.argv.slice(2);
const mode = args[0] || 'all';
const opt = (k, d) => { const i = args.indexOf('--' + k); return i >= 0 ? args[i + 1] : d; };

const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg', '.gif': 'image/gif', '.webp': 'image/webp', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.woff': 'font/woff', '.ttf': 'font/ttf', '.mp4': 'video/mp4', '.webm': 'video/webm', '.wav': 'audio/wav', '.mp3': 'audio/mpeg', '.wasm': 'application/wasm', '.txt': 'text/plain' };

function serve() {
  return new Promise(res => {
    const s = http.createServer((req, rep) => {
      if (req.method === 'POST' && req.url.startsWith('/upload')) {
        const p = new URL(req.url, 'http://x').searchParams.get('path');
        const ws = fs.createWriteStream(p + '.part');
        let n = 0; req.on('data', c => { n += c.length; });
        req.pipe(ws);
        ws.on('finish', () => { fs.renameSync(p + '.part', p); rep.writeHead(200).end(JSON.stringify({ bytes: n })); });
        ws.on('error', e => { try { rep.writeHead(500).end(String(e)); } catch (_) { } });
        return;
      }
      let p = decodeURIComponent(req.url.split('?')[0]); if (p === '/') p = '/index.html';
      if (p === '/project.json') {
        const pf = path.join(OUT, 'project.json');
        if (!fs.existsSync(pf)) return rep.writeHead(404).end('no');
        rep.writeHead(200, { 'content-type': 'application/json' });
        return fs.createReadStream(pf).pipe(rep);
      }
      const f = path.join(ROOT, p);
      if (!f.startsWith(ROOT) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) return rep.writeHead(404).end('no');
      const st = fs.statSync(f), type = MIME[path.extname(f).toLowerCase()] || 'application/octet-stream';
      const range = req.headers.range;
      if (range) {
        const m = /bytes=(\d*)-(\d*)/.exec(range) || [];
        let a = m[1] ? +m[1] : 0, b = m[2] ? +m[2] : st.size - 1;
        if (a >= st.size) { rep.writeHead(416, { 'content-range': `bytes */${st.size}` }).end(); return; }
        b = Math.min(b, st.size - 1);
        rep.writeHead(206, { 'content-type': type, 'content-length': b - a + 1, 'accept-ranges': 'bytes', 'content-range': `bytes ${a}-${b}/${st.size}` });
        return fs.createReadStream(f, { start: a, end: b }).pipe(rep);
      }
      rep.writeHead(200, { 'content-type': type, 'content-length': st.size, 'accept-ranges': 'bytes' });
      fs.createReadStream(f).pipe(rep);
    });
    s.listen(PORT, '127.0.0.1', () => res(s));
  });
}

/* ---------- whole-process RAM (all chrome children of this profile) ---------- */
function rssMB() {
  if (process.platform !== 'linux') return null;
  let tot = 0;
  for (const pid of fs.readdirSync('/proc').filter(x => /^\d+$/.test(x))) {
    try {
      if (!fs.readFileSync(`/proc/${pid}/cmdline`, 'utf8').includes(PROFILE)) continue;
      const m = /VmRSS:\s+(\d+) kB/.exec(fs.readFileSync(`/proc/${pid}/status`, 'utf8'));
      if (m) tot += +m[1];
    } catch (_) { }
  }
  return Math.round(tot / 1024);
}
let ramTimer = null, ramSamples = [];
function ramStart() { ramSamples = []; const t0 = Date.now(); ramTimer = setInterval(() => { const v = rssMB(); if (v) ramSamples.push({ t: +((Date.now() - t0) / 1000).toFixed(1), mb: v }); }, 2000); }
function ramStop() {
  if (ramTimer) clearInterval(ramTimer); ramTimer = null;
  const v = ramSamples.map(x => x.mb); if (!v.length) return null;
  const k = Math.max(1, Math.floor(v.length / 3)), avg = a => Math.round(a.reduce((x, y) => x + y, 0) / a.length);
  return { first: v[0], peak: Math.max(...v), last: v[v.length - 1], samples: v.length, firstThird: avg(v.slice(0, k)), lastThird: avg(v.slice(-k)) };
}

const NVID = Math.max(1, +(ENV.GM_VID || 6));
const FILES = [
  ...Array.from({ length: NVID }, (_, i) => path.join(MEDIA, `v${i + 1}.mp4`)),
  ...Array.from({ length: 15 }, (_, i) => path.join(MEDIA, `img${i + 1}.png`)),
  path.join(MEDIA, 'music.mp3'), path.join(MEDIA, 'voice.mp3'), path.join(MEDIA, 'sting.mp3')
];

/* the project: 9:00, 10 tracks, 141 clips */
const BUILD_FN = String.raw`
function buildProject(DURIN) {
  const T = performance.now();
  const DUR = Math.max(30, Math.round(DURIN || 540));
  S.clips = []; S.sel = null; S.msel = []; S.dur = DUR; S.w = 1920; S.h = 1080; S.t = 0;
  S.tracks = [
    { id: 1, k: 'fx', n: 'مؤثرات', op: 1 },
    { id: 2, k: 'text', n: 'نص عربي' },
    { id: 3, k: 'text', n: 'نص إنجليزي' },
    { id: 4, k: 'media', n: 'فيديو 1' },
    { id: 5, k: 'media', n: 'صور' },
    { id: 6, k: 'media', n: 'فيديو 2' },
    { id: 7, k: 'audio', n: 'موسيقى' },
    { id: 8, k: 'audio', n: 'تعليق' },
    { id: 9, k: 'audio', n: 'مؤثر صوتي' },
    { id: 10, k: 'bg', n: 'خلفية' }
  ];
  S.tid = 10;
  const by = {}; (S.media || []).forEach(m => { by[m.name] = m; });
  const vids = Object.keys(by).filter(n => /^v\d+\.mp4$/.test(n))
    .sort((a, b) => parseInt(a.slice(1)) - parseInt(b.slice(1))).map(n => by[n]);
  const imgs = Object.keys(by).filter(n => /^img\d+\.png$/.test(n)).sort((a,b)=>parseInt(a.slice(3))-parseInt(b.slice(3))).map(n => by[n]);
  const music = by['music.mp3'], voice = by['voice.mp3'], sting = by['sting.mp3'];
  const trs = ['fade','wipeR','slideL','zoomIn','iris','glitch','blindsH','actionWipe','mosaic','swing'];
  const fxF = ['vignette','grain','leak','flash','bars','scan','dust'];
  const ar = ['مشروع تقيل تسع دقايق','عشرة مسارات','فيديو ١٠٨٠','صور ومؤثرات','انتقالات حقيقية','صوت مستورد',
    'تايم لاين كبير','معاينة سريعة','تصدير كامل','قياس الرام','حفظ تلقائي','استرجاع بعد انهيار'];
  let n = 0;
  const add = (c) => { try { addClip(c, false); n++; } catch (e) { console.warn('addClip fail', e && e.message); } };
  // مدة المقطع من المصدر نفسه، والتايم لاين يفضل ٥٤٠ ثانية مهما كانت مدة الميديا:
  // لو المصدر اتولّد أقصر (SEG_SECS أصغر) بنكرر المقاطع بالتتابع لحد آخر التايم لاين.
  const srcDur = (m) => {
    const d = (m && m.el && isFinite(m.el.duration) && m.el.duration > 0) ? m.el.duration : (m && m.dur > 0 ? m.dur : 90);
    return Math.max(5, Math.round(d));
  };
  for (let i = 0, st = 0; vids.length && st < DUR; i++, st += srcDur(vids[i % vids.length])) {
    const m = vids[i % vids.length], d = Math.min(srcDur(m), DUR - st);
    add({ type: 'media', track: 4, el: m.el, file: m.file, name: m.name, start: st, dur: d,
      trIn: i ? trs[i % trs.length] : 'none', trOut: trs[(i + 3) % trs.length], trD: .6,
      p: { fit: 'cover', in: 0, vol: 0, x: .5, y: .5 } });
  }
  const imgDur = DUR / Math.max(1, imgs.length);
  imgs.forEach((m, i) => add({ type: 'media', track: 5, el: m.el, file: m.file, name: m.name, start: +(i * imgDur).toFixed(3), dur: +imgDur.toFixed(3),
    trIn: 'fade', trOut: 'fade', trD: .5,
    p: { fit: 'cover', kb: true, sc: .42, x: i % 2 ? .26 : .74, y: .34, vol: 0 } }));
  for (let i = 0, st = 15; vids.length && st < DUR; i++, st += srcDur(vids[i % vids.length])) {
    const m = vids[i % vids.length], d = Math.min(Math.round(srcDur(m) / 2), DUR - st);
    add({ type: 'media', track: 6, el: m.el, file: m.file, name: m.name, start: st, dur: d,
      trIn: 'fade', trOut: 'fade', trD: .4,
      p: { fit: 'cover', sc: .34, x: .78, y: .74, vol: 0 } });
  }
  const N2 = 60, d2 = DUR / N2;
  for (let i = 0; i < N2; i++) add({ type: 'text', track: 2, start: +(i * d2).toFixed(3), dur: +d2.toFixed(3),
    text: ar[i % ar.length] + ' — ' + (i + 1),
    p: { size: 64, x: .5, y: .86, col: '#ffffff', al: 'center', anim: 'fadeUp', animD: .3, stroke: '#000000aa', sw: .05 } });
  const N3 = 24, d3 = DUR / N3;
  for (let i = 0; i < N3; i++) add({ type: 'text', track: 3, start: +(i * d3).toFixed(3), dur: +d3.toFixed(3),
    text: 'Part ' + (i + 1) + ' — Heavy Project Test',
    p: { size: 88, x: .5, y: .12, col: '#ffe9a8', al: 'center', anim: 'type' } });
  const N4 = 40, d4 = DUR / N4;
  for (let i = 0; i < N4; i++) add({ type: 'fx', track: 1, start: +(i * d4).toFixed(3), dur: +d4.toFixed(3), kind: fxF[i % fxF.length], pal: i % 10, p: { amt: 1 } });
  if (music) add({ type: 'audio', track: 7, buf: music.buf, name: music.name, start: 0, dur: DUR, p: { vol: .35 } });
  if (voice) add({ type: 'audio', track: 8, buf: voice.buf, name: voice.name, start: +(DUR * 0.05).toFixed(3), dur: +Math.min(300, DUR * 0.55).toFixed(3), p: { vol: .6 } });
  if (sting) add({ type: 'audio', track: 9, buf: sting.buf, name: sting.name, start: 0, dur: Math.min(15, DUR), p: { vol: .5 } });
  add({ type: 'bg', track: 10, kind: 'grad', start: 0, dur: DUR, p: {} });
  S.dur = DUR;
  return { made: n, clips: S.clips.length, tracks: S.tracks.length, dur: DUR,
    perTrack: S.tracks.map(t => t.id + ':' + S.clips.filter(c => c.track === t.id).length).join(','),
    buildFnMs: +(performance.now() - T).toFixed(1) };
}`;

/* media health: are the actual files attached to the clips, or just names? */
const MEDIA_FN = String.raw`
function mediaHealth() {
  const vids = (S.media || []).filter(m => m.kind === 'video');
  const imgs = (S.media || []).filter(m => m.kind === 'image');
  const auds = (S.media || []).filter(m => m.kind === 'audio');
  const mclips = (S.clips || []).filter(c => c.type === 'media');
  return {
    mediaCount: (S.media || []).length,
    videosWithPixels: vids.filter(m => m.el && m.el.videoWidth > 0).length,
    videosTotal: vids.length,
    imagesLoaded: imgs.filter(m => m.el && m.el.complete && m.el.naturalWidth > 0).length,
    imagesTotal: imgs.length,
    audioDecoded: auds.filter(m => m.buf && m.buf.duration > 0).length,
    audioTotal: auds.length,
    mediaClips: mclips.length,
    mediaClipsAttached: mclips.filter(c => c.el && (c.el.tagName !== 'VIDEO' || c.el.src)).length,
    missingList: (window.PS && PS.missing ? PS.missing.slice(0, 10) : [])
  };
}`;

function report(name, obj) {
  const f = path.join(OUT, name + '.json');
  fs.writeFileSync(f, JSON.stringify(obj, null, 2));
  console.log('=== ' + name + ' ===');
  console.log(JSON.stringify(obj, null, 2));
  return f;
}

const sleep = ms => new Promise(r => setTimeout(r, ms));

(async () => {
  if (mode === 'verify') {
    const file = opt('file');
    const r = spawnSync('ffprobe', ['-v', 'error', '-print_format', 'json', '-show_format', '-show_streams', file], { encoding: 'utf8', maxBuffer: 1 << 26 });
    let j = null; try { j = JSON.parse(r.stdout); } catch (e) { }
    return report('verify', { file, bytes: fs.existsSync(file) ? fs.statSync(file).size : null, ffprobe: j && { duration: +j.format.duration, bit_rate: +j.format.bit_rate, streams: j.streams.map(s => ({ codec: s.codec_name, type: s.codec_type, w: s.width, h: s.height, fps: s.r_frame_rate, nb_frames: s.nb_frames, sr: s.sample_rate, ch: s.channels })) }, stderr: r.stderr.slice(-300) });
  }

  const missing = FILES.filter(f => !fs.existsSync(f));
  if (missing.length) { console.error('missing media files (run gen_media.sh first):', missing.slice(0, 3)); process.exit(1); }
  if (!fs.existsSync(path.join(ROOT, 'index.html'))) { console.error('GM_APP must point at the app/ folder'); process.exit(1); }

  const srv = await serve();
  const puppeteer = (await import('puppeteer-core')).default;
  const chrome = findChrome();
  const launch = () => puppeteer.launch({
    executablePath: chrome, headless: true, userDataDir: PROFILE, protocolTimeout: 6 * 3600 * 1000,
    args: ['--no-sandbox', '--disable-dev-shm-usage', '--window-size=1680,1000',
      '--autoplay-policy=no-user-gesture-required', '--enable-unsafe-swiftshader',
      '--disable-background-timer-throttling', '--disable-renderer-backgrounding',
      '--disable-backgrounding-occluded-windows']
  });

  const R = { mode, when: new Date().toISOString(), dur: DUR, app: ROOT, media: MEDIA, mediaBytes: FILES.reduce((a, f) => a + fs.statSync(f).size, 0), errors: [] };
  let browser = await launch();
  let page = await browser.newPage();
  await page.setViewport({ width: 1680, height: 1000, deviceScaleFactor: 1 });
  const watch = p => { p.on('pageerror', e => R.errors.push(String(e).slice(0, 300))); p.on('console', m => { if (m.type() === 'error') R.errors.push('console: ' + m.text().slice(0, 300)); }); p.on('crash', () => R.errors.push('PAGE CRASH')); };
  watch(page);

  async function boot(p) {
    const t0 = Date.now();
    await p.goto(`http://127.0.0.1:${PORT}/index.html`, { waitUntil: 'load', timeout: 300000 });
    await p.waitForFunction('window.S && window.S.clips && window.EXPV3', { timeout: 300000 });
    await sleep(1500);
    return Date.now() - t0;
  }
  async function importAndBuild(p) {
    const tImp = Date.now();
    const input = await p.$('#file');
    await input.uploadFile(...FILES);
    /* العدد من قائمة الملفات نفسها: كان مكتوب ٢٤ ثابت، ولما قلّلنا الفيديوهات
       لـ٣ (٢١ ملف) الاستيراد كان بيستنى ١٥ دقيقة وبعدها يفشل. */
    await p.waitForFunction('(window.S && S.media && S.media.length >= ' + FILES.length + ')', { timeout: 900000 });
    const importMs = Date.now() - tImp;
    /* p.evaluate على نص فيه function declaration بيرجّع undefined، فـ&& كان
       بيقفز على buildProject خالص والتايم لاين يفضل فاضي ("expguard-empty").
       بنستدعي الاتنين بالترتيب من غير شرط. */
    await p.evaluate(BUILD_FN);
    const build = await p.evaluate((d) => buildProject(d), DUR);
    const clips = await p.evaluate(() => (window.S && window.S.clips ? window.S.clips.length : -1));
    if (!clips || clips < 10) throw new Error('التايم لاين فضي بعد البناء: clips=' + clips);
    return { importMs, build };
  }

  R.bootMs = await boot(page);

  if (mode === 'build' || mode === 'all') {
    R.import = await importAndBuild(page);
    R.buildTL = await page.evaluate(() => { const t = performance.now(); buildTL(); req(); return +(performance.now() - t).toFixed(1); });
    R.firstFrame = await page.evaluate(() => new Promise(r => { const t = performance.now(); requestAnimationFrame(() => requestAnimationFrame(() => r(+(performance.now() - t).toFixed(1)))); }));
    R.canvas = await page.evaluate(() => ({ w: cv.width, h: cv.height }));
    R.play = await page.evaluate(() => new Promise(res => {
      S.t = 60; try { req() } catch (e) { }
      const gaps = [], drawT = []; let last = null, n = 0;
      const rn = window.renderNow;
      window.renderNow = function () { const a = performance.now(); const r = rn.apply(this, arguments); drawT.push(performance.now() - a); return r };
      try { play() } catch (e) { }
      const t0 = performance.now();
      const tick = () => {
        const now = performance.now();
        if (last) { gaps.push(now - last); n++; }
        last = now;
        if (now - t0 < 5000) requestAnimationFrame(tick);
        else {
          window.renderNow = rn; try { pause() } catch (e) { }
          const s = gaps.slice().sort((a, b) => a - b), d = drawT.slice().sort((a, b) => a - b);
          const p = q => s.length ? +s[Math.min(s.length - 1, Math.floor(s.length * q))].toFixed(1) : null;
          const q2 = q => d.length ? +d[Math.min(d.length - 1, Math.floor(d.length * q))].toFixed(1) : null;
          res({ frames: n, fps: +(n / ((now - t0) / 1000)).toFixed(1), frameMsP50: p(.5), frameMsP95: p(.95), droppedOver33ms: gaps.filter(g => g > 33.4).length, drawMsP50: q2(.5), drawMsP95: q2(.95) });
        }
      };
      requestAnimationFrame(tick);
    }));
    R.zoom = await page.evaluate(() => {
      const out = {};
      for (const z of [1, 3, 8]) { S.fitTL = false; S.zoom = z; const t = performance.now(); buildTL(); req(); out['z' + z] = +(performance.now() - t).toFixed(1); }
      S.fitTL = true; buildTL();
      return out;
    });
    R.drag = await (async () => {
      await page.evaluate(() => { S.fitTL = false; S.zoom = 3; buildTL(); document.getElementById('scroll').scrollLeft = 0; });
      const id = await page.evaluate(() => { const c = S.clips.find(x => x.type === 'text' && x.track === 2); return c && c.id; });
      const box = await page.evaluate((id) => {
        const el = document.querySelector('.clip[data-id="' + id + '"]');
        if (!el) return null; const r = el.getBoundingClientRect();
        return { x: r.x + r.width / 2, y: r.y + r.height / 2, start: S.clips.find(c => c.id === id).start };
      }, id);
      if (!box) return { err: 'clip element not found' };
      const t0 = Date.now();
      await page.mouse.move(box.x, box.y); await page.mouse.down();
      for (let i = 1; i <= 20; i++) await page.mouse.move(box.x + i * 6, box.y, { steps: 1 });
      await page.mouse.up();
      const ms = Date.now() - t0;
      const after = await page.evaluate((id) => { const c = S.clips.find(x => x.id === id); return c ? c.start : null; }, id);
      return { dragMs: ms, steps: 20, msPerStep: +(ms / 20).toFixed(1), startBefore: box.start, startAfter: after };
    })();
    R.mediaHealth = await page.evaluate(MEDIA_FN);
    await page.screenshot({ path: path.join(OUT, 'shot-built.png') });
  }

  if (mode === 'autosave' || mode === 'all') {
    if (mode === 'autosave') R.import = await importAndBuild(page);
    R.autosave = await page.evaluate(async () => {
      const out = {};
      const t1 = performance.now(); const s = ser(); out.serMs = +(performance.now() - t1).toFixed(1); out.jsonKB = Math.round(s.length / 1024);
      const t2 = performance.now(); localStorage.setItem('montage-autosave', s); out.localStorageMs = +(performance.now() - t2).toFixed(1);
      // one full saveRec = project + media blobs (the cost the 30s autosave pays)
      const t3 = performance.now();
      let ok = null, err = null;
      try { await PS.autoSave(); ok = true; } catch (e) { err = String(e && e.message || e); }
      out.saveRecMs = +(performance.now() - t3).toFixed(1); out.saveRecOk = ok; out.saveRecErr = err;
      out.autoTsAfterSave = await PS.autoTs();
      return out;
    });
    // now edit and wait 35s with NO other save, to see whether the 30s IDB autosave fires on its own
    await page.evaluate(() => { const c = S.clips.find(x => x.type === 'text' && x.track === 2); c.text = 'تعديل قبل قياس الحفظ التلقائي'; S.dirty = true; buildTL(); req(); });
    const tsBefore = await page.evaluate(() => PS.autoTs());
    await sleep(35000);
    R.autosaveTick = await page.evaluate(async (tsBefore) => ({
      tsBefore, tsAfter: await PS.autoTs(),
      lsKB: Math.round((localStorage.getItem('montage-autosave') || '').length / 1024),
      fired: (await PS.autoTs()) > tsBefore
    }), tsBefore);
  }

  if (mode === 'crash' || mode === 'all') {
    if (mode === 'crash') R.import = await importAndBuild(page);
    R.beforeCrash = await page.evaluate(() => ({
      clips: S.clips.length,
      edit: (() => { const c = S.clips.find(x => x.type === 'text' && x.track === 2); c.text = 'تعديل قبل الانهيار'; c.start = 123.5; buildTL(); req(); return { id: c.id, start: c.start }; })()
    }));
    await page.evaluate(async () => { try { await PS.autoSave(); } catch (e) { } });
    await sleep(6000);
    R.beforeCrash.autoTs = await page.evaluate(() => PS.autoTs());
    R.beforeCrash.mediaHealth = await page.evaluate(MEDIA_FN);
    // hard kill: no unload handlers fire, like a power cut
    try { process.kill(browser.process().pid, 'SIGKILL'); } catch (e) { }
    await sleep(4000);
    browser = await launch(); page = await browser.newPage(); watch(page);
    const tR = Date.now();
    await page.goto(`http://127.0.0.1:${PORT}/index.html`, { waitUntil: 'load', timeout: 300000 });
    let restored = null;
    try {
      await page.waitForFunction('(window.S && S.clips && S.clips.length > 100)', { timeout: 180000 });
      await sleep(6000); // let media relink / IDB restore finish
      restored = await page.evaluate((fn) => {
        const h = eval('(' + fn + ')')();
        const c = S.clips.find(x => x.text === 'تعديل قبل الانهيار');
        return { clips: S.clips.length, edit: c ? { start: c.start, text: c.text } : null, health: h, restoredByIDB: !!window.__lastRestoreIDB };
      }, MEDIA_FN);
    } catch (e) { restored = { err: 'no restore', clips: await page.evaluate(() => (window.S && S.clips ? S.clips.length : null)) }; }
    restored.ms = Date.now() - tR;
    R.afterCrash = restored;
    await page.screenshot({ path: path.join(OUT, 'shot-restore.png') }).catch(() => { });
  }

  if (mode === 'export' || mode === 'all') {
    const t0 = +opt('t0', 0), t1 = +opt('t1', 60);
    const outFile = opt('out', path.join(OUT, `heavy-${t0}-${t1}.mp4`));
    if (mode === 'export') {
      // open the project the harness saved earlier (or rebuild it)
      R.import = await importAndBuild(page);
    }
    await page.evaluate((f) => {
      window.__noSavePicker = 1; window.__UP = null;
      window.__testHook = async (blob) => {
        try { const r = await fetch('/upload?path=' + encodeURIComponent(f), { method: 'POST', body: blob }); window.__UP = { ok: r.ok, size: blob.size, text: await r.text() }; }
        catch (e) { window.__UP = { ok: false, err: String(e), size: blob.size }; }
        return true;
      };
    }, outFile);
    ramStart();
    const tExp = Date.now();
    let res;
    try {
      res = await page.evaluate(async (o) => {
        const t = performance.now();
        try {
          const ok = await fastExport({ mul: 100, container: 'mp4', vc: 'avc', t0: o.t0, t1: o.t1 });
          return { ok, ms: +(performance.now() - t).toFixed(0), last: window.__lastExport || null, summary: window.__lastExportSummary || null, enc: window.__ENCINFO || null, stall: !!window.__EXPSTALL };
        } catch (e) { return { threw: String((e && e.message) || e), ms: +(performance.now() - t).toFixed(0), stage: window.__EXPSTAGE || null, last: window.__lastExport || null }; }
      }, { t0, t1 });
    } catch (e) { res = { harnessError: String((e && e.message) || e) }; }
    R.export = res; R.exportWallMs = Date.now() - tExp;
    R.ram = ramStop();
    R.upload = await page.evaluate(() => window.__UP);
    try { R.file = { path: outFile, bytes: fs.statSync(outFile).size }; } catch (e) { R.file = { path: outFile, missing: true }; }
    await page.screenshot({ path: path.join(OUT, 'shot-export.png') }).catch(() => { });
  }

  report(mode === 'all' ? 'all' : mode, R);
  try { await browser.close(); } catch (e) { }
  srv.close();
  process.exit(0);
})().catch(e => { console.error('HARNESS ERROR', e); process.exit(1); });
