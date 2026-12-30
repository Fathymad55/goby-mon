#!/usr/bin/env node
/* tools/gm-audio-e2e.mjs — محور الصوت: قياس فعلي لكل إعداد في الملف المصدَّر.
   بيفتح app/ في كروم هيدلس، يبني مشروع صوت محدد (كلام + موسيقى + ضجيج)،
   يعمل تصدير M4A حقيقي، ويرفع الملف على القرص عشان tools/gm-audio-analyze.py يقيسه.

   الاستخدام: node tools/gm-audio-e2e.mjs [--outdir /tmp/gm-audio] [--only id,id]
*/
import fs from 'fs';
import path from 'path';
import http from 'http';
import { spawnSync } from 'child_process';
import { sendFile } from './serve-range.mjs';

const args = process.argv.slice(2);
const opt = (k, d) => { const i = args.indexOf('--' + k); return i >= 0 ? args[i + 1] : d; };
const ROOT = path.join(path.dirname(new URL(import.meta.url).pathname), '..', 'app');
const OUT = opt('outdir', '/tmp/gm-audio');
const PORT = +opt('port', 8955);
const CHROME = opt('chrome', process.env.CHROME || '/usr/bin/google-chrome');
const ONLY = (opt('only', '') || '').split(',').filter(Boolean);
const MP4 = args.includes('--mp4');   /* تصدير فيديو MP4 حقيقي بدل M4A */
const MEDIA = path.join(OUT, 'media');
fs.mkdirSync(MEDIA, { recursive: true });

const FF = ['/opt/instinct/media/bin/ffmpeg', 'ffmpeg'].find(p => spawnSync(p, ['-version'], { stdio: 'ignore' }).status === 0);
function ff(a) { const r = spawnSync(FF, ['-y', '-v', 'error', ...a], { encoding: 'utf8' }); if (r.status) throw new Error('ffmpeg: ' + r.stderr); }

/* ---------- وسائط الاختبار ---------- */
function buildMedia() {
  /* كلام: نغمات ٤٤٠/٨٨٠ بتقطيع زي الكلام (٠.٤٥ ث صوت / ٠.١٥ ث سكوت) */
  const segs = [];
  for (let i = 0; i < 10; i++) {
    const s = path.join(MEDIA, `v${i}.wav`);
    ff(['-f', 'lavfi', '-i', `sine=frequency=440:sample_rate=48000:duration=0.45`, '-af', 'volume=5.5', '-ac', '2', s]);
    const q = path.join(MEDIA, `q${i}.wav`);
    ff(['-f', 'lavfi', '-i', 'anullsrc=r=48000:cl=stereo', '-t', '0.15', q]);
    segs.push(s, q);
  }
  fs.writeFileSync(path.join(MEDIA, 'vlist.txt'), segs.map(p => `file '${p}'`).join('\n'));
  ff(['-f', 'concat', '-safe', '0', '-i', path.join(MEDIA, 'vlist.txt'), '-ac', '2', path.join(MEDIA, 'voice.wav')]);
  /* موسيقى: نغمة ٢٢٠ مستمرة، منخفضة */
  ff(['-f', 'lavfi', '-i', 'sine=frequency=220:sample_rate=48000:duration=6', '-af', 'volume=0.82', '-ac', '2', path.join(MEDIA, 'music.wav')]);
  /* ضجيج وردي: بيبان فيه تأثير الـEQ والقطع */
  ff(['-f', 'lavfi', '-i', 'anoisesrc=color=pink:sample_rate=48000:duration=6:amplitude=0.58', '-ac', '2', path.join(MEDIA, 'pink.wav')]);
  /* إشارة عالية عشان الليمتر */
  ff(['-f', 'lavfi', '-i', 'sine=frequency=300:sample_rate=48000:duration=6', '-af', 'volume=11.2', '-ac', '2', path.join(MEDIA, 'hot.wav')]);
}

/* ---------- سيرفر ---------- */
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.woff': 'font/woff', '.ttf': 'font/ttf', '.mp4': 'video/mp4', '.webm': 'video/webm', '.wav': 'audio/wav', '.ogg': 'audio/ogg', '.mp3': 'audio/mpeg', '.wasm': 'application/wasm', '.txt': 'text/plain' };
const srv = await new Promise(res => {
  const s = http.createServer((q, r) => {
    if (q.method === 'POST' && q.url.startsWith('/upload')) {
      const p = new URL(q.url, 'http://x').searchParams.get('path');
      const ch = []; q.on('data', c => ch.push(c));
      q.on('end', () => { fs.mkdirSync(path.dirname(p), { recursive: true }); fs.writeFileSync(p, Buffer.concat(ch)); r.writeHead(200).end('ok'); });
      return;
    }
    let p = decodeURIComponent(q.url.split('?')[0]); if (p === '/') p = '/index.html';
    const f = p.startsWith('/media/') ? path.join(MEDIA, p.slice(7)) : path.join(ROOT, p);
    sendFile(q, r, f, MIME);
  });
  s.listen(PORT, '127.0.0.1', () => res(s));
});

buildMedia();

const puppeteer = (await import('puppeteer-core')).default;
const browser = await puppeteer.launch({
  executablePath: CHROME, headless: 'new',
  args: ['--no-sandbox', '--disable-dev-shm-usage', '--window-size=1680,1000',
    '--autoplay-policy=no-user-gesture-required', '--enable-unsafe-swiftshader']
});
const page = await browser.newPage();
await page.setViewport({ width: 1680, height: 1000 });
const errors = [];
page.on('pageerror', e => errors.push(String(e).slice(0, 300)));
page.on('console', m => { if (m.type() === 'error') errors.push('console: ' + m.text().slice(0, 200)); });

await page.goto(`http://127.0.0.1:${PORT}/index.html`, { waitUntil: 'load', timeout: 120000 });
await page.waitForFunction('window.S && window.S.clips && window.EXPV3 && window.GMAUD', { timeout: 120000 });
await new Promise(r => setTimeout(r, 2000));

/* أدوات داخل الصفحة */
await page.evaluate(() => {
  const cache = {};
  async function buf(name) {
    if (cache[name]) return cache[name];
    const r = await fetch('/media/' + name);
    const ab = await r.arrayBuffer();
    cache[name] = await ac().decodeAudioData(ab);
    return cache[name];
  }
  window.__AUD = {
    async proj(cfg) {
      const need = new Set(); cfg.clips.forEach(c => need.add(c.media));
      const B = {}; for (const n of need) B[n] = await buf(n);
      S.clips = []; S.tracks = [];
      (cfg.tracks || []).forEach(t => S.tracks.push(Object.assign({ id: t.id, k: 'audio', n: t.n || t.id, vol: 1, pan: 0 }, t.props || {})));
      cfg.clips.forEach((c, i) => S.clips.push({
        id: 'ac' + i, type: 'audio', track: c.track, buf: B[c.media], name: c.media,
        start: c.start || 0, dur: c.dur || B[c.media].duration, p: Object.assign({ vol: 1 }, c.p || {})
      }));
      if (cfg.visual) {
        S.tracks.push({ id: 'tt', k: 'text', n: 'نص' });
        S.clips.push({ id: 'tx1', type: 'text', track: 'tt', text: 'اختبار الصوت', start: 0, dur: cfg.dur || 6, p: { size: 90, col: '#ffffff', x: 0.5, y: 0.5 } });
      }
      if (window.EXPV3 && typeof cfg.loud === 'boolean') EXPV3.loud = cfg.loud;
      S.dur = cfg.dur || 6;
      S.master = cfg.master == null ? 1 : cfg.master;
      S.limit = cfg.limit == null ? true : cfg.limit;
      /* loud: بيتغير بس لو الاختبار حدده؛ غير كده بنسيب افتراضي البرنامج */
      try { GMAUD.invalidate(); } catch (e) { }
      const r = { clips: S.clips.length, tracks: S.tracks.length, dur: S.dur };
      if (cfg.auto && window.gmAutoLevel) r.auto = window.gmAutoLevel(S.clips[0], -16);
      return r;
    },
    async renderWav() {
      const b = await renderAudioOffline(S.dur, 48000, 0);
      if (!b) return null;
      window.__RAWBUF = b;
      return await GMAUD.bufferToWav(b).text();
    },
    async stats() {
      const b = window.__RAWBUF; if (!b) return null;
      const d = b.getChannelData(0); let s = 0, pk = 0;
      for (let i = 0; i < d.length; i++) { const v = d[i]; s += v * v; const a = Math.abs(v); if (a > pk) pk = a; }
      return { rmsDb: 20 * Math.log10(Math.sqrt(s / d.length) || 1e-9), peakDb: 20 * Math.log10(pk || 1e-9), len: b.length };
    }
  };
  window.__testHook = async (blob, ext) => {
    const p = window.__OUTPATH || ('/tmp/x.' + ext);
    const r = await fetch('/upload?path=' + encodeURIComponent(p), { method: 'POST', body: blob });
    window.__UP = await r.text();
    return true;
  };
});

async function run(id, cfg) {
  const file = path.join(OUT, id + (MP4 ? '.mp4' : '.m4a'));
  await page.evaluate(f => { window.__OUTPATH = f; window.__UP = null; }, file);
  const built = await page.evaluate(c => window.__AUD.proj(c), cfg);
  /* التصدير الحقيقي (M4A = نفس مسار الصوت في تصدير الفيديو) */
  const exp = await page.evaluate(async (mp4) => {
    try {
      if (mp4) { await fastExport({ mul: 25, container: 'mp4', vc: 'avc', t0: 0, t1: S.dur }); return { ok: 1, up: window.__UP, last: window.__lastExport || null } }
      await exportM4a({ t0: 0, t1: S.dur }); return { ok: 1, up: window.__UP, last: window.__lastExport || null } }
    catch (e) { return { err: String(e && e.message || e) } }
  });
  const bufStats = await page.evaluate(() => window.__AUD.stats());
  const size = fs.existsSync(file) ? fs.statSync(file).size : 0;
  return { id, built, exp, bufStats, file: size ? file : null, size };
}

/* ---------- السيناريوهات ---------- */
const VOICE = [{ media: 'voice.wav', track: 'ta', p: { vol: 1 } }];
const S = {
  /* --- المرجع --- */
  'ref-voice': { tracks: [{ id: 'ta' }], clips: VOICE },
  'ref-music': { tracks: [{ id: 'tm' }], clips: [{ media: 'music.wav', track: 'tm', p: { vol: 1 } }] },
  /* --- مستوى --- */
  'clip-vol-50': { tracks: [{ id: 'ta' }], clips: [{ media: 'voice.wav', track: 'ta', p: { vol: 0.5 } }] },
  'track-vol-50': { tracks: [{ id: 'ta', props: { vol: 0.5 } }], clips: VOICE },
  'master-50': { tracks: [{ id: 'ta' }], clips: VOICE, master: 0.5 },
  /* --- بان --- */
  'clip-pan-L': { tracks: [{ id: 'ta' }], clips: [{ media: 'voice.wav', track: 'ta', p: { vol: 1, pan: -1 } }] },
  'track-pan-R': { tracks: [{ id: 'ta', props: { pan: 1 } }], clips: VOICE },
  /* --- سرعة --- */
  'speed-2': { tracks: [{ id: 'ta' }], clips: [{ media: 'voice.wav', track: 'ta', p: { vol: 1, speed: 2 } }] },
  /* --- تلاشي --- */
  'fade-in-2': { tracks: [{ id: 'ta' }], clips: [{ media: 'voice.wav', track: 'ta', p: { vol: 1, fi: 2 } }] },
  'fade-out-2': { tracks: [{ id: 'ta' }], clips: [{ media: 'voice.wav', track: 'ta', p: { vol: 1, fo: 2 } }] },
  /* --- مؤثرات الكليب (audiofx) --- */
  'fx-gain-m12': { tracks: [{ id: 'ta' }], clips: [{ media: 'voice.wav', track: 'ta', p: { vol: 1, fx: { gain: -12 } } }] },
  'fx-hp-400': { tracks: [{ id: 'ta' }], clips: [{ media: 'pink.wav', track: 'ta', p: { vol: 1, fx: { hp: 400 } } }] },
  'ref-pink': { tracks: [{ id: 'ta' }], clips: [{ media: 'pink.wav', track: 'ta', p: { vol: 1 } }] },
  'fx-norm': { tracks: [{ id: 'ta' }], clips: [{ media: 'music.wav', track: 'ta', p: { vol: 0.3, fx: { norm: 1 } } }] },
  'fx-comp': { tracks: [{ id: 'ta' }], clips: [{ media: 'voice.wav', track: 'ta', p: { vol: 1, fx: { comp: 0.8 } } }] },
  'fx-mono': { tracks: [{ id: 'ta' }], clips: [{ media: 'voice.wav', track: 'ta', p: { vol: 1, pan: -1, fx: { mono: 1 } } }] },
  /* --- مؤثرات المسار (audio17) --- */
  'trk-fx-hp': { tracks: [{ id: 'ta', props: { fx: { hp: 400 } } }], clips: [{ media: 'pink.wav', track: 'ta', p: { vol: 1 } }] },
  'trk-fx-low-m12': { tracks: [{ id: 'ta', props: { fx: { low: -18 } } }], clips: [{ media: 'pink.wav', track: 'ta', p: { vol: 1 } }] },
  'trk-denoise': { tracks: [{ id: 'ta' }], clips: [{ media: 'pink.wav', track: 'ta', p: { vol: 1, denoise: 1 } }] },
  'trk-enhance': { tracks: [{ id: 'ta' }], clips: [{ media: 'voice.wav', track: 'ta', p: { vol: 1, enhance: 1 } }] },
  'duck-amount-50': { tracks: [{ id: 'ta' }, { id: 'tm', props: { duck: { on: true, by: 'ta', amount: 0.5 } } }], clips: [{ media: 'voice.wav', track: 'ta', p: { vol: 1 } }, { media: 'music.wav', track: 'tm', p: { vol: 0.5 } }], loud: false },
  'trk-fadein': { tracks: [{ id: 'ta', props: { afi: 2 } }], clips: VOICE },
  'trk-autos': { tracks: [{ id: 'ta', props: { autos: [{ t: 0, v: 0 }, { t: 6, v: 1 }] } }], clips: VOICE },
  /* --- كتم/سولو --- */
  'mute': { tracks: [{ id: 'ta', props: { mute: true } }], clips: VOICE },
  'solo': { tracks: [{ id: 'ta' }, { id: 'tm', props: { solo: false } }], clips: [{ media: 'voice.wav', track: 'ta', p: { vol: 1 } }, { media: 'music.wav', track: 'tm', p: { vol: 1 } }] },
  /* --- ليمتر --- */
  'hot-limit-on': { tracks: [{ id: 'ta' }], clips: [{ media: 'hot.wav', track: 'ta', p: { vol: 1 } }], limit: true },
  'hot-limit-off': { tracks: [{ id: 'ta' }], clips: [{ media: 'hot.wav', track: 'ta', p: { vol: 1 } }], limit: false },
  /* --- تطبيع الجهارة في التصدير (مفعّل افتراضيًا) --- */
  'master-150': { tracks: [{ id: 'ta' }], clips: VOICE, master: 1.5 },
  'master-200': { tracks: [{ id: 'ta' }], clips: VOICE, master: 2.0 },
  'clip-vol-25': { tracks: [{ id: 'ta' }], clips: [{ media: 'voice.wav', track: 'ta', p: { vol: 0.25 } }] },
  'master-200-quiet': { tracks: [{ id: 'ta' }], clips: [{ media: 'voice.wav', track: 'ta', p: { vol: 0.25 } }], master: 2.0 },
  'master-200-nolimit': { tracks: [{ id: 'ta' }], clips: VOICE, master: 2.0, limit: false },
  'master-50-default': { tracks: [{ id: 'ta' }], clips: VOICE, master: 0.5 },
  'loud-on-clip50': { tracks: [{ id: 'ta' }], clips: [{ media: 'voice.wav', track: 'ta', p: { vol: 0.5 } }], loud: true },
  'loud-off-clip50': { tracks: [{ id: 'ta' }], clips: [{ media: 'voice.wav', track: 'ta', p: { vol: 0.5 } }], loud: false },
  /* --- خلط كلام + موسيقى (للدك) --- */
  'autolevel': { tracks: [{ id: 'ta' }], clips: [{ media: 'voice.wav', track: 'ta', p: { vol: 0.25 } }], loud: false, auto: true },
  'autolevel-loud': { tracks: [{ id: 'ta' }], clips: [{ media: 'voice.wav', track: 'ta', p: { vol: 0.25 } }], loud: true, auto: true },
  'mp4-noduck': { visual: true, tracks: [{ id: 'ta' }, { id: 'tm' }], clips: [{ media: 'voice.wav', track: 'ta', p: { vol: 1 } }, { media: 'music.wav', track: 'tm', p: { vol: 0.5 } }], loud: false },
  'mp4-duck': { visual: true, tracks: [{ id: 'ta' }, { id: 'tm', props: { duck: { on: true, by: 'ta', amount: 0.8 } } }], clips: [{ media: 'voice.wav', track: 'ta', p: { vol: 1 } }, { media: 'music.wav', track: 'tm', p: { vol: 0.5 } }], loud: false },
  'mix-noduck': { tracks: [{ id: 'ta' }, { id: 'tm' }], clips: [{ media: 'voice.wav', track: 'ta', p: { vol: 1 } }, { media: 'music.wav', track: 'tm', p: { vol: 0.5 } }], loud: false },
  'mix-duck': { tracks: [{ id: 'ta' }, { id: 'tm', props: { duck: { on: true, by: 'ta', amount: 0.8 } } }], clips: [{ media: 'voice.wav', track: 'ta', p: { vol: 1 } }, { media: 'music.wav', track: 'tm', p: { vol: 0.5 } }], loud: false }
};

const report = { out: OUT, results: [], errors };
for (const [id, cfg] of Object.entries(S)) {
  if (ONLY.length && !ONLY.includes(id)) continue;
  try { report.results.push(await run(id, cfg)); }
  catch (e) { report.results.push({ id, err: String(e && e.message || e) }); }
}
report.errors = errors.slice(0, 20);
console.log(JSON.stringify(report, null, 1));
fs.writeFileSync(path.join(OUT, 'report.json'), JSON.stringify(report, null, 1));
await browser.close(); srv.close();
process.exit(0);
