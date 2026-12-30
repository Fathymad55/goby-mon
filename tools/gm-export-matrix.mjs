#!/usr/bin/env node
/* tools/gm-export-matrix.mjs — تصدير فعلي من واجهة التطبيق لكل صيغة × كل بروفايل،
   وكل ملف بيتحفظ على القرص ويتفحص بـffprobe (والفريمات بتتفك فعليًا).

   الاستخدام:
     node tools/gm-export-matrix.mjs --outdir /tmp/gm-matrix --plan
     node tools/gm-export-matrix.mjs --outdir /tmp/gm-matrix --formats mp4,webm --profiles yt1080,reels
     node tools/gm-export-matrix.mjs --outdir /tmp/gm-matrix --case mp4:yt1080
     node tools/gm-export-matrix.mjs --outdir /tmp/gm-matrix --project empty --formats wav --profiles proj

   بيحتاج puppeteer-core (dev only) وكروم حقيقي وffmpeg/ffprobe في PATH.
*/
import fs from 'fs';
import path from 'path';
import http from 'http';
import { spawnSync } from 'child_process';

const args = process.argv.slice(2);
const opt = (k, d) => { const i = args.indexOf('--' + k); return i >= 0 ? args[i + 1] : d; };
const flag = (k) => args.includes('--' + k);
const ROOT = path.join(path.dirname(new URL(import.meta.url).pathname), '..', 'app');
const OUT = opt('outdir', '/tmp/gm-matrix');
const PORT = +opt('port', 8911);
const CHROME = opt('chrome', process.env.CHROME || '/usr/bin/google-chrome');
const PROJECT = opt('project', 'test');           // test | empty | demo
const DUR = +opt('dur', 2);                        // طول المشروع التجريبي بالثواني
const TMO = +opt('timeout', 300) * 1000;
const FORMATS = (opt('formats', 'mp4,webm,mov,mkv,wav,m4a,mp3')).split(',').map(s => s.trim()).filter(Boolean);
const PROFILES = (opt('profiles', 'yt1080,yt4k,reels,square,wa,draft,audio,camtasia,tsclayers')).split(',').map(s => s.trim()).filter(Boolean);
const ONE = opt('case', '');
const EXPECT_BLOCKED = flag('expect-blocked');
const FF = process.env.FFMPEG || 'ffmpeg';
const FP = process.env.FFPROBE || 'ffprobe';
fs.mkdirSync(OUT, { recursive: true });

const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css',
  '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg', '.gif': 'image/gif', '.webp': 'image/webp',
  '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.woff': 'font/woff', '.ttf': 'font/ttf', '.otf': 'font/otf',
  '.mp4': 'video/mp4', '.webm': 'video/webm', '.mov': 'video/quicktime', '.mkv': 'video/x-matroska',
  '.wav': 'audio/wav', '.mp3': 'audio/mpeg', '.m4a': 'audio/mp4', '.wasm': 'application/wasm',
  '.txt': 'text/plain', '.zip': 'application/zip', '.glb': 'model/gltf-binary', '.obj': 'text/plain', '.bin': 'application/octet-stream' };

function serve(port) {
  return new Promise(res => {
    const s = http.createServer((req, rep) => {
      if (req.method === 'POST' && req.url.startsWith('/upload')) {
        const p = new URL(req.url, 'http://x').searchParams.get('path');
        const ch = []; req.on('data', c => ch.push(c));
        req.on('end', () => {
          try { fs.mkdirSync(path.dirname(p), { recursive: true }); fs.writeFileSync(p, Buffer.concat(ch)); rep.writeHead(200).end('ok'); }
          catch (e) { rep.writeHead(500).end(String(e)); }
        });
        return;
      }
      let p = decodeURIComponent(req.url.split('?')[0]); if (p === '/') p = '/index.html';
      const f = path.join(ROOT, p);
      if (!f.startsWith(ROOT)) return rep.writeHead(403).end();
      fs.stat(f, (e, st) => {
        if (e || !st.isFile()) return rep.writeHead(404).end('nf');
        const type = MIME[path.extname(f).toLowerCase()] || 'application/octet-stream';
        const range = req.headers.range;
        if (range && /^bytes=/.test(range)) {
          const [a, b] = range.replace('bytes=', '').split('-');
          const start = +a || 0, end = b ? Math.min(+b, st.size - 1) : st.size - 1;
          rep.writeHead(206, { 'Content-Type': type, 'Accept-Ranges': 'bytes', 'Content-Range': `bytes ${start}-${end}/${st.size}`, 'Content-Length': end - start + 1 });
          return fs.createReadStream(f, { start, end }).pipe(rep);
        }
        rep.writeHead(200, { 'Content-Type': type, 'Content-Length': st.size, 'Accept-Ranges': 'bytes', 'Cache-Control': 'no-store' });
        fs.createReadStream(f).pipe(rep);
      });
    });
    s.listen(port, '127.0.0.1', () => res(s));
  });
}

/* البروفايلات من edit8.js — المقاس اللي البروفايل بيحطه على المشروع + نسبة التصدير */
const PROFILE = {
  yt1080: { w: 1920, h: 1080, mul: 100, kind: 'mp4' },
  yt4k: { w: 3840, h: 2160, mul: 50, kind: 'mp4' },
  reels: { w: 1080, h: 1920, mul: 100, kind: 'mp4' },
  square: { w: 1080, h: 1080, mul: 100, kind: 'mp4' },
  wa: { w: 720, h: 1280, mul: 75, kind: 'mp4' },
  draft: { w: 854, h: 480, mul: 50, kind: 'mp4' },
  audio: { w: null, h: null, mul: 100, kind: 'wav' },
  camtasia: { w: null, h: null, mul: 100, kind: 'mp4', zip: true },
  tsclayers: { w: null, h: null, mul: 100, kind: 'mp4', zip: true }
};
const even = n => Math.max(2, Math.round(n) & ~1);
const VIDEO_FMT = new Set(['mp4', 'webm', 'mov', 'mkv']);
const EXT = { mp4: 'mp4', webm: 'webm', mov: 'mov', mkv: 'mkv', wav: 'wav', m4a: 'm4a', mp3: 'mp3' };

function plan() {
  const out = [];
  for (const f of FORMATS) for (const p of PROFILES) {
    if (ONE && `${f}:${p}` !== ONE) continue;
    out.push({ format: f, profile: p });
  }
  return out;
}

/* ---------- فحص الملف الناتج ---------- */
function probe(file, expect) {
  const r = spawnSync(FP, ['-v', 'error', '-print_format', 'json', '-show_streams', '-show_format', file], { encoding: 'utf8', maxBuffer: 1 << 26 });
  if (r.status !== 0) return { pass: false, err: 'ffprobe failed: ' + String(r.stderr).slice(0, 300) };
  const meta = JSON.parse(r.stdout);
  const v = (meta.streams || []).find(s => s.codec_type === 'video');
  const a = (meta.streams || []).find(s => s.codec_type === 'audio');
  const dur = +((meta.format && meta.format.duration) || 0);
  const res = { container: (meta.format && meta.format.format_name) || '', dur: +dur.toFixed(3), bytes: +(meta.format && meta.format.size || 0), video: v ? { codec: v.codec_name, w: v.width, h: v.height, fps: v.avg_frame_rate, frames: v.nb_frames } : null, audio: a ? { codec: a.codec_name, sr: +a.sample_rate, ch: a.channels } : null, checks: [] };
  const add = (n, ok, d) => res.checks.push({ n, ok: !!ok, d });
  if (expect.video) {
    add('فيه مسار فيديو', !!v, v ? `${v.codec_name} ${v.width}x${v.height}` : 'مفيش');
    if (v) {
      add('الكوديك ' + expect.vcodec, v.codec_name === expect.vcodec, v.codec_name);
      add(`المقاس ${expect.w}x${expect.h}`, v.width === expect.w && v.height === expect.h, `${v.width}x${v.height}`);
    }
  } else {
    add('مفيش مسار فيديو (صوت فقط)', !v, v ? v.codec_name : 'ok');
  }
  if (expect.acodec) add('كوديك الصوت ' + expect.acodec, a && a.codec_name === expect.acodec, a ? a.codec_name : 'مفيش صوت');
  if (expect.dur) add(`المدة ≈ ${expect.dur}ث`, Math.abs(dur - expect.dur) <= 0.4, dur.toFixed(2) + 'ث');
  add('الحجم > 1KB', res.bytes > 1024, String(res.bytes));

  /* فك فريمات فعلية للتأكد إن الصورة مش سودة/فاضية */
  if (v) {
    const dec = spawnSync(FF, ['-v', 'error', '-i', file, '-vf', 'select=not(mod(n\\,max(1\\,trunc(30/3))))', '-vsync', '0', '-frames:v', '3', '-f', 'rawvideo', '-pix_fmt', 'gray', '-'], { maxBuffer: 1 << 26 });
    const px = dec.stdout || Buffer.alloc(0);
    const need = v.width * v.height * 3;
    if (px.length < need) add('فك 3 فريمات', false, 'فك ' + px.length + ' بايت بس');
    else {
      const stats = [];
      for (let i = 0; i < 3; i++) {
        const slice = px.subarray(i * v.width * v.height, (i + 1) * v.width * v.height);
        let sum = 0, sum2 = 0;
        for (let j = 0; j < slice.length; j++) { sum += slice[j]; sum2 += slice[j] * slice[j]; }
        const m = sum / slice.length, sd = Math.sqrt(Math.max(0, sum2 / slice.length - m * m));
        stats.push({ mean: +m.toFixed(1), std: +sd.toFixed(1) });
      }
      const alive = stats.filter(s => s.std > 4);
      add('الفريمات مش فاضية (انحراف > 4)', alive.length >= 2, JSON.stringify(stats));
    }
  }
  /* الصوت مش ساكت */
  if (a) {
    const vol = spawnSync(FF, ['-v', 'info', '-i', file, '-af', 'volumedetect', '-f', 'null', '-'], { encoding: 'utf8', maxBuffer: 1 << 24 });
    const m = String(vol.stderr || '').match(/mean_volume:\s*(-?[\d.]+) dB/);
    const mean = m ? +m[1] : null;
    res.audioMeanDb = mean;
    add('الصوت مش ساكت (mean > -70 dB)', mean == null ? false : mean > -70, mean == null ? 'مقدرتش أقيس' : mean + ' dB');
  }
  res.pass = res.checks.every(c => c.ok);
  return res;
}

/* ---------- المتصفح ---------- */
const srv = await serve(PORT);
const puppeteer = (await import('puppeteer-core')).default;
const browser = await puppeteer.launch({
  executablePath: CHROME, headless: 'new',
  args: ['--no-sandbox', '--disable-dev-shm-usage', '--window-size=1680,1000', '--autoplay-policy=no-user-gesture-required', '--enable-unsafe-swiftshader', '--use-gl=swiftshader']
});
const page = await browser.newPage();
await page.setViewport({ width: 1680, height: 1000, deviceScaleFactor: 1 });
const errors = [];
page.on('pageerror', e => errors.push(String(e).slice(0, 400)));
page.on('console', m => { if (m.type() === 'error') errors.push('console: ' + m.text().slice(0, 400)); });

await page.goto(`http://127.0.0.1:${PORT}/index.html`, { waitUntil: 'load', timeout: 180000 });
await page.waitForFunction('window.S && window.S.clips && window.EXPV3 && window.expStart', { timeout: 180000 });
await new Promise(r => setTimeout(r, 3000));
await page.evaluate(() => {
  window.__testHook = async (blob) => {
    const r = await fetch('/upload?path=' + encodeURIComponent(window.__OUTPATH), { method: 'POST', body: blob });
    window.__UP = await r.text();
    window.__UPBYTES = blob.size;
    return true;
  };
});

const info = await page.evaluate(() => ({ w: S.w, h: S.h, dur: S.dur, clips: (S.clips || []).map(c => ({ t: c.type, s: c.start, d: c.dur })), build: window.BUILD_VERSION, ver: (document.getElementById('verTag') || {}).textContent }));
console.error('[boot] ' + JSON.stringify(info));

if (PROJECT === 'empty') {
  await page.evaluate(() => { S.clips = []; S.dur = 2; try { buildTL() } catch (e) { } try { req() } catch (e) { } });
} else if (PROJECT === 'visual') {
  /* مشروع فيه صورة بس من غير أي صوت — نفس مسار الخطأ في WAV/MP3/M4A */
  await page.evaluate((dur) => {
    S.clips = []; S.t = 0; S.dur = dur;
    addClip({ type: 'shape', track: 'shape', kind: 'circle', start: 0, dur: dur, p: { col: '#ff7ab6', w: .34, h: .34, x: .5, y: .5, soft: true } }, false);
    try { buildTL() } catch (e) { } try { req() } catch (e) { }
  }, DUR);
} else if (PROJECT === 'test') {
  const built = await page.evaluate((dur) => {
    S.clips = []; S.t = 0; S.dur = dur;
    const a = ac(), n = Math.round(dur * 48000), b = a.createBuffer(2, n, 48000);
    for (let ch = 0; ch < 2; ch++) { const d = b.getChannelData(ch); for (let i = 0; i < n; i++) d[i] = 0.25 * Math.sin(2 * Math.PI * 440 * i / 48000); }
    addClip({ type: 'shape', track: 'shape', kind: 'circle', start: 0, dur: dur, p: { col: '#ff7ab6', w: .34, h: .34, x: .5, y: .5, soft: true } }, false);
    addClip({ type: 'audio', track: 'audio', start: 0, dur: dur, buf: b, p: { vol: .8 } }, false);
    try { buildTL() } catch (e) { } try { req() } catch (e) { }
    return { dur: S.dur, clips: S.clips.map(c => ({ t: c.type, s: c.start, d: c.dur, tr: c.track })) };
  }, DUR);
  console.error('[project] ' + JSON.stringify(built));
}

const cases = plan();
if (flag('plan')) { console.log(JSON.stringify({ project: PROJECT, cases }, null, 1)); await browser.close(); srv.close(); process.exit(0); }

const report = { project: PROJECT, dur: DUR, boot: info, cases: [], errors };
for (const c of cases) {
  const ext = EXT[c.format] || c.format;
  const file = path.join(OUT, `${c.format}-${c.profile}.${ext}`);
  const t0 = Date.now();
  let ui = null, guard = null;
  try {
    ui = await page.evaluate(async ({ format, profile, file, dur, pkind }) => {
      const sleep = ms => new Promise(r => setTimeout(r, ms));
      const dlg = document.getElementById('expDlg');
      if (!dlg || dlg.classList.contains('hide')) { document.getElementById('bExp').click(); await sleep(900); }
      /* إعدادات التصدير المحفوظة (ui16) بتتطبق لحظة الفتح — بنستنى تخلص قبل ما نلمس البروفايل */
      await sleep(1200);
      S.w = 1920; S.h = 1080; S.dur = dur;
      try { sizeCanvas() } catch (e) { }
      if (!document.getElementById('expDlg') || document.getElementById('expDlg').classList.contains('hide')) return { err: 'نافذة التصدير مفتحتش' };
      /* البروفايل: شيب edit8 */
      const chip = document.querySelector('#exProf button[data-p="' + profile + '"]');
      if (!chip) return { err: 'بروفايل ' + profile + ' مش موجود في النافذة' };
      chip.click(); await sleep(350);
      /* تحصين ضد سباق الإقلاع: لو البروفايل ما اطبقش، بندوس تاني مرة */
      if (pkind && document.getElementById('exKind').value !== pkind) { await sleep(500); const c2 = document.querySelector('#exProf button[data-p="' + profile + '"]'); if (c2) c2.click(); await sleep(400); }
      const st1 = { kind: document.getElementById('exKind').value, mul: document.getElementById('exMul').value, w: S.w, h: S.h,
        chipConnected: chip.isConnected, chipOnclick: typeof chip.onclick, profBoxes: document.querySelectorAll('#exProf').length,
        dlgCount: document.querySelectorAll('#expDlg').length, kindInDlg: !!document.querySelector('#expDlg #exKind'), chipInDlg: !!document.querySelector('#expDlg #exProf button[data-p="' + profile + '"]') };
      /* الصيغة: نضغط الزرار بتاعها في الواجهة */
      const kbtn = document.querySelector('#segKind button[data-v="' + format + '"]');
      if (kbtn) kbtn.click(); else { const k = document.getElementById('exKind'); k.value = format; k.dispatchEvent(new Event('change')); }
      await sleep(300);
      const st2 = { kind: document.getElementById('exKind').value, mul: document.getElementById('exMul').value, w: S.w, h: S.h };
      /* مقطع قصير: من 0 لطول المشروع التجريبي */
      const cb = document.getElementById('exRange');
      if (cb) {
        cb.checked = true; cb.dispatchEvent(new Event('change'));
        const a = document.getElementById('exT0'), b = document.getElementById('exT1');
        if (a) { a.value = '0'; a.dispatchEvent(new Event('input')); }
        if (b) { b.value = String(dur); b.dispatchEvent(new Event('input')); }
      }
      window.__OUTPATH = file; window.__UP = null; window.__lastExport = null; window.__lastExportSummary = null;
      const errBox = document.getElementById('exErr'); if (errBox) { errBox.classList.add('hide'); errBox.style.display = 'none'; }
      const st = document.getElementById('exSt'); if (st) st.textContent = '';
      const st3 = { kind: document.getElementById('exKind').value, mul: document.getElementById('exMul').value, w: S.w, h: S.h };
      document.getElementById('exGo').click();
      const started = Date.now();
      while (Date.now() - started < 240000) {
        await sleep(300);
        if (window.__UP) break;
        if (document.getElementById('expEmptyOv')) break;
        if (errBox && !errBox.classList.contains('hide') && errBox.style.display !== 'none') break;
        const t = (document.getElementById('exSt') || {}).textContent || '';
        if (/مش مدعوم|اتلغى التصدير|فشل|مقدرتش/.test(t) && !/بيبدأ/.test(t)) break;
      }
      await sleep(400);
      /* لو حارس المشروع الفاضي طلع، بنسجّل نصه وبعدين بنقفله */
      const ov = document.getElementById('expEmptyOv');
      const guardText = ov ? ov.textContent.replace(/\s+/g, ' ').trim() : null;
      if (ov) { const ok = ov.querySelector('#egOk'); if (ok) ok.click(); await sleep(200); }
      const q = id => { const e = document.getElementById(id); return e ? (e.textContent || '').replace(/\s+/g, ' ').trim() : '' };
      return {
        up: window.__UP || null, bytes: window.__UPBYTES || null,
        st: q('exSt'), sum: q('exSum'), err: q('exErrTxt'), info: q('exInfo'),
        guard: guardText,
        steps: [st1, st2, st3],
        last: window.__lastExport || null
      };
    }, { format: c.format, profile: c.profile, file, dur: DUR, pkind: (PROFILE[c.profile] || {}).kind || '' });
  } catch (e) {
    ui = { err: String((e && e.message) || e).slice(0, 300) };
  }
  if (ui && ui.guard) guard = ui.guard;
  const exists = fs.existsSync(file);
  const expect = (() => {
    const p = PROFILE[c.profile] || {};
    const base = { w: 1920, h: 1080 };
    const pw = p.w || base.w, ph = p.h || base.h;
    const w = even(pw * p.mul / 100);
    const h = even(ph * p.mul / 100);
    const e = { dur: DUR };
    if (VIDEO_FMT.has(c.format)) {
      e.video = true;
      e.vcodec = c.format === 'webm' ? 'vp9' : 'h264';
      e.w = w; e.h = h;
      e.acodec = c.format === 'webm' ? 'opus' : (c.format === 'mp4' || c.format === 'mov' || c.format === 'mkv' ? 'aac' : null);
    } else {
      e.video = false;
      e.acodec = c.format === 'mp3' ? 'mp3' : c.format === 'm4a' ? 'aac' : 'pcm_s16le';
    }
    return e;
  })();
  const v = exists ? probe(file, expect) : null;
  const blocked = !!(ui && ui.guard);
  const pass = EXPECT_BLOCKED ? (blocked && !exists && !(ui && ui.err)) : !!(v && v.pass && !(ui && ui.err));
  report.cases.push({ case: `${c.format}:${c.profile}`, file, secs: +((Date.now() - t0) / 1000).toFixed(1), exists, blocked, ui, verify: v, pass });
  if (blocked) { try { await page.screenshot({ path: path.join(OUT, `guard-${c.format}-${c.profile}.png`) }) } catch (e) { } }
  console.error(`[${report.cases[report.cases.length - 1].pass ? 'OK  ' : 'FAIL'}] ${c.format}:${c.profile} ${(Date.now() - t0) / 1000}s ` + (v ? JSON.stringify(v.checks.filter(x => !x.ok)) : 'no file') + (ui && ui.err ? ' ui=' + ui.err : ''));
  fs.writeFileSync(path.join(OUT, 'results.json'), JSON.stringify(report, null, 1));
  /* اقفل نافذة التصدير بين الحالات */
  await page.evaluate(() => { try { const x = document.getElementById('exX'); if (x) x.click() } catch (e) { } }).catch(() => { });
  await new Promise(r => setTimeout(r, 400));
}

report.pass = report.cases.every(c => c.pass);
console.log(JSON.stringify(report, null, 1));
await browser.close(); srv.close();
process.exit(report.pass ? 0 : 1);
