#!/usr/bin/env node
/* tools/export-e2e.mjs — تشغيل التطبيق في كروم حقيقي وتصدير فعلي، ثم فحص الملفات.
   بيغطي: البريستات (يوتيوب/ريلز/مربع)، تصدير مقطع من التايم لاين، الإلغاء أثناء
   مرحلة الصوت، وشريط التقدم — وبيصوّر نافذة التصدير.

   الاستخدام:
     node tools/export-e2e.mjs --outdir /tmp/goby-out [--chrome /usr/bin/google-chrome]
                               [--port 8899] [--skip-verify]

   محتاج puppeteer-core (dev only):  npm i -D puppeteer-core
*/
import fs from 'fs';
import path from 'path';
import http from 'http';
import { spawnSync } from 'child_process';
const args = process.argv.slice(2);
const opt = (k, d) => { const i = args.indexOf('--' + k); return i >= 0 ? args[i + 1] : d; };
const ROOT = path.join(path.dirname(new URL(import.meta.url).pathname), '..', 'app');
const OUT = opt('outdir', '/tmp/goby-export-e2e');
const PORT = +opt('port', 8899);
const CHROME = opt('chrome', process.env.CHROME || '/usr/bin/google-chrome');
const SKIP_VERIFY = args.includes('--skip-verify');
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
      let p = decodeURIComponent(req.url.split('?')[0]); if (p === '/') p = '/index.html';
      const f = path.join(ROOT, p);
      if (!f.startsWith(ROOT)) return rep.writeHead(403).end();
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

const report = { scenarios: [], errors };
async function boot() {
  await page.goto(`http://127.0.0.1:${PORT}/index.html`, { waitUntil: 'load', timeout: 120000 });
  await page.waitForFunction('window.S && window.S.clips && window.EXPV3', { timeout: 120000 });
  await new Promise(r => setTimeout(r, 2500));
  await page.evaluate(() => {
    window.__testHook = async (blob, ext) => {
      const r = await fetch('/upload?path=' + encodeURIComponent(window.__OUTPATH), { method: 'POST', body: blob });
      window.__UP = await r.text(); return true;
    };
  });
}
async function exportVia(o) {
  const r = await page.evaluate(async (o) => {
    window.__PROGRESS = [];
    const t = setInterval(() => {
      const el = document.getElementById('exPct');
      if (el && el.textContent) window.__PROGRESS.push(el.textContent.replace(/\s+/g, ' ').trim());
    }, 200);
    try {
      const ok = await fastExport(o);
      return { ok, last: window.__lastExport || null, summary: window.__lastExportSummary || null, up: window.__UP || null };
    } finally { clearInterval(t) }
  }, o);
  const prog = await page.evaluate(() => (window.__PROGRESS || []).filter((v, i, a) => a.indexOf(v) === i));
  return { ...r, progress: prog };
}
async function verify(file, extra = {}) {
  if (SKIP_VERIFY) return { skipped: true };
  const r = spawnSync(process.execPath, [path.join(ROOT, '..', 'tools', 'verify-export.mjs'), file, ...extra.args],
    { env: { ...process.env, FFMPEG: process.env.FFMPEG || 'ffmpeg', FFPROBE: process.env.FFPROBE || 'ffprobe' }, encoding: 'utf8', maxBuffer: 1 << 26 });
  let json = null; try { json = JSON.parse(r.stdout.slice(0, r.stdout.lastIndexOf('}') + 1)); } catch (e) { }
  return { code: r.status, pass: json && json.pass, checks: json && json.checks, loudness: json && json.loudness, video: json && json.video, audio: json && json.audio, stderr: r.status ? r.stderr.slice(-400) : '' };
}

await boot();

/* ---------- 1) من الواجهة: بريست يوتيوب + مقطع من التايم لاين ---------- */
{
  const file = path.join(OUT, 'e2e-youtube-ui.mp4');
  await page.evaluate(f => { window.__OUTPATH = f }, file);
  await page.evaluate(() => { document.getElementById('bExp').click(); });
  await new Promise(r => setTimeout(r, 800));
  const uiOk = await page.evaluate(() => {
    const seg = document.querySelector('#exPreSeg');
    if (!seg) return { ok: false, why: 'بريستات مش ظاهرة' };
    const btn = [...seg.querySelectorAll('button')].find(b => b.dataset.v === 'youtube');
    if (!btn) return { ok: false, why: 'بريست يوتيوب مش موجود' };
    btn.click();
    /* مقطع من التايم لاين: من 0.5 لـ 3.5 */
    const cb = document.getElementById('exRange'); cb.checked = true; cb.dispatchEvent(new Event('change'));
    const t0 = document.getElementById('exT0'), t1 = document.getElementById('exT1');
    t0.value = '0.5'; t1.value = '3.5'; t0.dispatchEvent(new Event('input')); t1.dispatchEvent(new Event('input'));
    return { ok: true, note: (document.getElementById('exPreNote') || {}).textContent || '', info: (document.getElementById('exInfo') || {}).textContent || '' };
  });
  await new Promise(r => setTimeout(r, 400));
  await page.screenshot({ path: path.join(OUT, 'shot-dialog-presets.png') });
  await page.evaluate(() => { window.__PROGRESS = []; const t = setInterval(() => { const el = document.getElementById('exPct'); if (el && el.textContent) window.__PROGRESS.push(el.textContent.replace(/\s+/g, ' ').trim()); }, 200); window.__PROGT = t; });
  await page.evaluate(() => { document.getElementById('exGo').click(); });
  await page.waitForFunction('window.__UP || window.__lastExport', { timeout: 180000 });
  await new Promise(r => setTimeout(r, 1200));
  await page.screenshot({ path: path.join(OUT, 'shot-export-done.png') });
  const res = await page.evaluate(() => { clearInterval(window.__PROGT); return { last: window.__lastExport || null, summary: window.__lastExportSummary || null, up: window.__UP || null, progress: (window.__PROGRESS || []).filter((v, i, a) => a.indexOf(v) === i), dialogInfo: (document.getElementById('exInfo') || {}).textContent || '' } });
  await page.evaluate(() => { document.getElementById('exX').click(); });
  report.scenarios.push({ name: 'UI: بريست يوتيوب + مقطع 0.5→3.5', uiOk, ...res, verify: await verify(file, { args: ['--size', '1920x1080', '--dur', '3'] }) });
}

/* ---------- 2) بريست ريلز 9:16 ---------- */
{
  const file = path.join(OUT, 'e2e-reels.mp4');
  await page.evaluate(f => { window.__OUTPATH = f; window.__UP = null }, file);
  await page.evaluate(() => { window.EXPV3.preset = 'reels'; });
  const r = await exportVia({ mul: 100, container: 'mp4', vc: 'avc', t0: 0, t1: 2 });
  report.scenarios.push({ name: 'بريست ريلز/تيك توك', ...r, verify: await verify(file, { args: ['--size', '1080x1920', '--dur', '2'] }) });
}

/* ---------- 3) بريست مربع 1:1 ---------- */
{
  const file = path.join(OUT, 'e2e-square.mp4');
  await page.evaluate(f => { window.__OUTPATH = f; window.__UP = null }, file);
  await page.evaluate(() => { window.EXPV3.preset = 'square'; });
  const r = await exportVia({ mul: 100, container: 'mp4', vc: 'avc', t0: 0, t1: 2 });
  report.scenarios.push({ name: 'بريست مربع 1080', ...r, verify: await verify(file, { args: ['--size', '1080x1080', '--dur', '2'] }) });
}

/* ---------- 4) مقاس المشروع + مقطع من المنتصف ---------- */
{
  const file = path.join(OUT, 'e2e-range.mp4');
  await page.evaluate(f => { window.__OUTPATH = f; window.__UP = null; window.EXPV3.preset = 'proj'; }, file);
  const r = await exportVia({ mul: 100, container: 'mp4', vc: 'avc', t0: 4, t1: 6 });
  report.scenarios.push({ name: 'مقطع 4→6 ث بمقاس المشروع', ...r, verify: await verify(file, { args: ['--size', '1920x1080', '--dur', '2'] }) });
}

/* ---------- 5) الإلغاء أثناء مرحلة الصوت ---------- */
{
  const file = path.join(OUT, 'e2e-cancel.mp4');
  try { fs.unlinkSync(file) } catch (e) { }
  await page.evaluate(f => { window.__OUTPATH = f; window.__UP = null; window.EXPV3.preset = 'proj'; }, file);
  await page.evaluate(() => { window.__EXPCANCEL = false; window.__stage = '' });
  const run = page.evaluate(async () => {
    try { const ok = await fastExport({ mul: 100, container: 'mp4', vc: 'avc', t0: 0, t1: 12 }); return { ok, last: window.__lastExport || null, up: window.__UP || null, summary: window.__lastExportSummary || null }; }
    catch (e) { return { error: String(e && e.message || e) } }
  });
  /* نستنى لحد ما نوصل لمرحلة الصوت وبعدين نلغي */
  let sawAudio = false;
  for (let i = 0; i < 900; i++) {
    const st = await page.evaluate(() => String(window.__stage || ''));
    if (/^(video-flush|audio|finalize)/.test(st)) { sawAudio = true; break }
    await new Promise(r => setTimeout(r, 40));
  }
  await page.evaluate(() => { window.__EXPCANCEL = true });
  const r = await run;
  const fileExists = fs.existsSync(file);
  const status = await page.evaluate(() => (document.getElementById('exSt') || {}).textContent || '');
  report.scenarios.push({ name: 'الإلغاء أثناء الصوت', sawAudio, result: r, fileExists, status, pass: sawAudio && !fileExists && r.ok === 'cancelled' });
}

/* ---------- 6) مؤشر التقدم في مرحلة الفيديو ---------- */
{
  const p = report.scenarios.find(s => s.name === 'بريست ريلز/تيك توك');
  const hasPct = (p && p.progress || []).some(t => /\d+%/.test(t));
  const hasLeft = (p && p.progress || []).some(t => /فاضل/.test(t));
  report.progress = { samples: (p && p.progress || []).slice(0, 12), hasPercent: hasPct, hasRemaining: hasLeft, pass: hasPct && hasLeft };
}

report.pass = report.scenarios.every(s => (s.verify ? s.verify.pass !== false : true) && s.pass !== false)
  && report.progress.pass && errors.length === 0;
console.log(JSON.stringify(report, null, 1));
await browser.close(); srv.close();
process.exit(report.pass ? 0 : 1);
