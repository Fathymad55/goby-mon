#!/usr/bin/env node
/* tools/gm-fix-check.mjs — تحقق تشغيلي للتلات إصلاحات:
   1) الخلفية بتستبدل القديمة (ومسار واحد، وتراجع خطوة واحدة)
   2) تصدير WAV بيحترم المدى المحدد في النافذة
   3) اختيار بروفايل تصدير بيكسب على إعدادات التصدير المحفوظة (ui16)

   node tools/gm-fix-check.mjs --outdir /tmp/gm-fix
*/
import fs from 'fs'; import path from 'path'; import http from 'http'; import { spawnSync } from 'child_process';
const args = process.argv.slice(2);
const opt = (k, d) => { const i = args.indexOf('--' + k); return i >= 0 ? args[i + 1] : d; };
const ROOT = path.join(path.dirname(new URL(import.meta.url).pathname), '..', 'app');
const OUT = opt('outdir', '/tmp/gm-fix'); fs.mkdirSync(OUT, { recursive: true });
const PORT = +opt('port', 8914);
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.mp4': 'video/mp4', '.webm': 'video/webm', '.wasm': 'application/wasm', '.mp3': 'audio/mpeg' };
const srv = await new Promise(res => { const s = http.createServer((q, r) => {
  if (q.method === 'POST' && q.url.startsWith('/upload')) { const p = new URL(q.url, 'http://x').searchParams.get('path'); const ch = []; q.on('data', c => ch.push(c)); q.on('end', () => { fs.mkdirSync(path.dirname(p), { recursive: true }); fs.writeFileSync(p, Buffer.concat(ch)); r.writeHead(200).end('ok') }); return }
  let p = decodeURIComponent(q.url.split('?')[0]); if (p === '/') p = '/index.html'; const f = path.join(ROOT, p);
  fs.readFile(f, (e, b) => { if (e) return r.writeHead(404).end('nf'); r.writeHead(200, { 'Content-Type': MIME[path.extname(f).toLowerCase()] || 'application/octet-stream' }); r.end(b) }) });
  s.listen(PORT, '127.0.0.1', () => res(s)) });
const puppeteer = (await import('puppeteer-core')).default;
const browser = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', args: ['--no-sandbox', '--disable-dev-shm-usage', '--enable-unsafe-swiftshader'] });
const page = await browser.newPage();
await page.setViewport({ width: 1680, height: 1000 });
const errors = []; page.on('pageerror', e => errors.push(String(e).slice(0, 200)));
await page.goto(`http://127.0.0.1:${PORT}/index.html`, { waitUntil: 'load', timeout: 180000 });
await page.waitForFunction('window.S && window.S.clips && window.EXPV3', { timeout: 180000 });
await new Promise(r => setTimeout(r, 2500));
await page.evaluate(() => { window.__TOASTS = []; const t = window.toast; window.toast = function (m) { try { window.__TOASTS.push(String(m)) } catch (e) { } return t.apply(this, arguments) } });

const report = {};

/* ---------- 1) الخلفية ---------- */
report.background = await page.evaluate(async () => {
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  window.__TOASTS = [];
  const bgs = () => (S.clips || []).filter(c => c.type === 'bg').map(c => ({ id: c.id, pal: c.pal, dur: c.dur, track: c.track }));
  /* كل الخطوات من واجهة المستخدم: تاب «خلفية» في المكتبة + دوسة على عنصرين ورا بعض */
  const tab = document.querySelector('.libTab[data-f="bg"]'); if (tab) { tab.click(); await sleep(700) }
  const items = document.querySelectorAll('#grid .it');
  const plates = (window.PLATES && window.PLATES.length) || 0;
  const demo = bgs();
  if (items[plates]) { items[plates].click(); await sleep(900) }
  const step1 = bgs();
  if (items[plates + 1]) { items[plates + 1].click(); await sleep(900) }
  const step2 = bgs();
  const toasts = (window.__TOASTS || []).slice();
  const btn = document.getElementById('bUndo'); const btnBefore = btn ? btn.disabled : null;
  if (btn) btn.click();
  await sleep(700);
  const undo1 = bgs();
  return { demo, step1, step2, toasts, btnBefore, undo1,
    replacedEachTime: step1.length === 1 && step2.length === 1,
    sameTrack: step2.length === 1 && demo.length === 1 && step2[0].track === demo[0].track,
    undoIsOneStep: undo1.length === 1 && step2.length === 1 && undo1[0].id !== step2[0].id };
});

/* ---------- 2) WAV بالمدى ---------- */
report.wavRange = await page.evaluate(async (file) => {
  S.clips = []; S.dur = 6; S.t = 0;
  const a = ac(), n = Math.round(6 * 48000), b = a.createBuffer(2, n, 48000);
  for (let ch = 0; ch < 2; ch++) { const d = b.getChannelData(ch); for (let i = 0; i < n; i++) d[i] = 0.25 * Math.sin(2 * Math.PI * 440 * i / 48000); }
  addClip({ type: 'shape', track: 'shape', kind: 'circle', start: 0, dur: 6, p: { col: '#ff7ab6', w: .34, h: .34, x: .5, y: .5, soft: true } }, false);
  addClip({ type: 'audio', track: 'audio', start: 0, dur: 6, buf: b, p: { vol: .8 } }, false);
  window.__OUTPATH = file; window.__UP = null;
  window.__testHook = async (blob) => { const r = await fetch('/upload?path=' + encodeURIComponent(window.__OUTPATH), { method: 'POST', body: blob }); window.__UP = await r.text(); return true };
  const r = await exportWav({ t0: 1.0, t1: 1.5 });
  return { ret: r, up: window.__UP };
}, path.join(OUT, 'range-1.0-1.5.wav'));

/* ---------- 3) سباق البروفايل مع إعدادات ui16 ---------- */
report.profileRace = await page.evaluate(async () => {
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  const dlg = document.getElementById('expDlg');
  if (!dlg || dlg.classList.contains('hide')) { document.getElementById('bExp').click(); await sleep(900) }
  document.getElementById('exX').click(); await sleep(500);              // نقفل وبنفتح من جديد
  document.getElementById('bExp').click(); await sleep(300);             // 300 مللي: قبل مؤقت 700
  const chip = document.querySelector('#exProf button[data-p="yt4k"]'); if (chip) chip.click();
  const at300 = { mul: document.getElementById('exMul').value, w: S.w, h: S.h };
  await sleep(1800);                                                     // بعد ما مؤقتات ui16 تخلص
  const after = { mul: document.getElementById('exMul').value, w: S.w, h: S.h, kind: document.getElementById('exKind').value,
    openedAt: window.__exDlgOpenedAt || null, picked: window.__exProfPicked || null, now: Date.now() };
  document.getElementById('exX').click(); await sleep(300);
  return { at300, after, ok: after.mul === '50' && after.w === 3840 };
});

/* فحص مدة ملف WAV */
const wav = path.join(OUT, 'range-1.0-1.5.wav');
let dur = null;
if (fs.existsSync(wav)) {
  const r = spawnSync(process.env.FFPROBE || 'ffprobe', ['-v', 'error', '-show_format', wav], { encoding: 'utf8' });
  const m = String(r.stdout).match(/duration=([\d.]+)/); dur = m ? +m[1] : null;
}
report.wavFile = { exists: fs.existsSync(wav), duration: dur, bytes: fs.existsSync(wav) ? fs.statSync(wav).size : 0 };
report.errors = errors;
report.pass = report.background.replacedEachTime && report.background.sameTrack && report.background.undoIsOneStep
  && (report.background.toasts.filter(t => /الخلفية القديمة اتشالت/.test(t)).length >= 2)
  && report.wavFile.exists && dur != null && Math.abs(dur - 0.5) < 0.06
  && report.profileRace.ok && errors.length === 0;
console.log(JSON.stringify(report, null, 1));
await browser.close(); srv.close();
process.exit(report.pass ? 0 : 1);
