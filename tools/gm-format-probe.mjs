#!/usr/bin/env node
/* tools/gm-format-probe.mjs — أي صيغة بتوصل لمحرك التصدير فعلًا؟
   بيفتح نافذة التصدير، بيدوس على الصيغة المطلوبة، وبيسجّل:
     - قيمة #exKind بعد الدوسة مباشرة وبعد ٢ ثانية (هل إعدادات ui16 بترجّعها؟)
     - أنهي دالة تصدير اتنادت وبأي وسيطات
     - الملف الناتج: امتداده وكوديكاته (ffprobe)

   node tools/gm-format-probe.mjs --format m4a --outdir /tmp/gm-fmt [--delay 300]
*/
import fs from 'fs'; import path from 'path'; import http from 'http'; import { spawnSync } from 'child_process';
const args = process.argv.slice(2);
const opt = (k, d) => { const i = args.indexOf('--' + k); return i >= 0 ? args[i + 1] : d; };
const FMT = opt('format', 'm4a');
const DELAY = +opt('delay', 300);
const OUT = opt('outdir', '/tmp/gm-fmt'); fs.mkdirSync(OUT, { recursive: true });
const PORT = +opt('port', 8916);
const ROOT = path.join(path.dirname(new URL(import.meta.url).pathname), '..', 'app');
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.mp4': 'video/mp4', '.wasm': 'application/wasm', '.mp3': 'audio/mpeg' };
const srv = await new Promise(res => { const s = http.createServer((q, r) => {
  if (q.method === 'POST' && q.url.startsWith('/upload')) { const p = new URL(q.url, 'http://x').searchParams.get('path'); const ch = []; q.on('data', c => ch.push(c)); q.on('end', () => { fs.mkdirSync(path.dirname(p), { recursive: true }); fs.writeFileSync(p, Buffer.concat(ch)); r.writeHead(200).end('ok') }); return }
  let u = decodeURIComponent(q.url.split('?')[0]); if (u === '/') u = '/index.html';
  fs.readFile(path.join(ROOT, u), (e, b) => { if (e) return r.writeHead(404).end('nf'); r.writeHead(200, { 'Content-Type': MIME[path.extname(u).toLowerCase()] || 'application/octet-stream' }); r.end(b) }) });
  s.listen(PORT, '127.0.0.1', () => res(s)) });
const puppeteer = (await import('puppeteer-core')).default;
const browser = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', args: ['--no-sandbox', '--disable-dev-shm-usage', '--enable-unsafe-swiftshader'] });
const page = await browser.newPage();
await page.setViewport({ width: 1680, height: 1000 });
const errors = []; page.on('pageerror', e => errors.push(String(e).slice(0, 300)));
await page.goto(`http://127.0.0.1:${PORT}/index.html`, { waitUntil: 'load', timeout: 180000 });
await page.waitForFunction('window.S && window.S.clips && window.EXPV3', { timeout: 180000 });
await new Promise(r => setTimeout(r, 2500));

const file = path.join(OUT, 'export.' + FMT);
const out = await page.evaluate(async ({ fmt, delay, file }) => {
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  S.clips = []; S.dur = 2; S.t = 0;
  const a = ac(), n = Math.round(2 * 48000), b = a.createBuffer(2, n, 48000);
  for (let ch = 0; ch < 2; ch++) { const d = b.getChannelData(ch); for (let i = 0; i < n; i++) d[i] = 0.25 * Math.sin(2 * Math.PI * 440 * i / 48000); }
  addClip({ type: 'shape', track: 'shape', kind: 'circle', start: 0, dur: 2, p: { col: '#ff7ab6', w: .34, h: .34, x: .5, y: .5, soft: true } }, false);
  addClip({ type: 'audio', track: 'audio', start: 0, dur: 2, buf: b, p: { vol: .8 } }, false);

  /* نسجّل أي دالة تصدير بتتنادى وبأي وسيطات */
  window.__CALLS = [];
  ['exportM4a', 'exportMp3', 'exportWav', 'fastExport', 'expStart'].forEach(k => {
    const f = window[k]; if (typeof f !== 'function') return;
    window[k] = function () { try { window.__CALLS.push({ fn: k, a0: JSON.stringify(arguments[0] || {}).slice(0, 120) }) } catch (e) { } return f.apply(this, arguments) };
  });
  window.__testHook = async (blob, ext) => { window.__HOOKEXT = ext; const r = await fetch('/upload?path=' + encodeURIComponent(file), { method: 'POST', body: blob }); window.__UP = await r.text(); return true };

  const kindVal = () => (document.getElementById('exKind') || {}).value;
  /* مين بيكتب على #exKind؟ بنسجّل الستاك بتاع أي كتابة */
  window.__setLog = [];
  try {
    const el = document.getElementById('exKind');
    const d = Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'value');
    Object.defineProperty(el, 'value', {
      configurable: true,
      get() { return d.get.call(this) },
      set(v) { try { window.__setLog.push({ v: String(v), t: Date.now(), stack: (new Error()).stack.split('\n').slice(1, 5).map(x => x.trim().slice(0, 110)) }) } catch (e) { } d.set.call(this, v) }
    });
  } catch (e) { }
  const dlg = document.getElementById('expDlg');
  if (!dlg || dlg.classList.contains('hide')) document.getElementById('bExp').click();
  await sleep(delay);                       /* المستخدم بيدوس بسرعة بعد الفتح */
  const btn = document.querySelector('#segKind button[data-v="' + fmt + '"]');
  if (btn) btn.click(); else { const k = document.getElementById('exKind'); k.value = fmt; k.dispatchEvent(new Event('change')) }
  const right = kindVal();
  const samples = [];
  for (let i = 0; i < 16; i++) { await sleep(150); samples.push({ t: (i + 1) * 150, k: kindVal(), touched: !!window.__exUserTouched, picked: !!window.__exProfPicked }); }
  const later = kindVal();
  const cb = document.getElementById('exRange'); if (cb) { cb.checked = true; cb.dispatchEvent(new Event('change')); const t1 = document.getElementById('exT1'); if (t1) { t1.value = '2'; t1.dispatchEvent(new Event('input')) } }
  document.getElementById('exGo').click();
  const t0 = Date.now();
  while (Date.now() - t0 < 120000) { await sleep(300); if (window.__UP) break; if (document.getElementById('expEmptyOv')) break; const st = (document.getElementById('exSt') || {}).textContent || ''; if (/مش مدعوم|فشل|اتلغى/.test(st)) break }
  await sleep(500);
  return { right, later, samples, setLog: window.__setLog, ui16: window.__ui16log || null, calls: window.__CALLS || [], hookExt: window.__HOOKEXT || null, up: window.__UP || null,
    st: (document.getElementById('exSt') || {}).textContent || '', sum: (document.getElementById('exSum') || {}).textContent || '',
    err: (document.getElementById('exErrTxt') || {}).textContent || '' };
}, { fmt: FMT, delay: DELAY, file });

let probe = null;
if (fs.existsSync(file)) {
  const r = spawnSync(process.env.FFPROBE || 'ffprobe', ['-v', 'error', '-print_format', 'json', '-show_streams', '-show_format', file], { encoding: 'utf8' });
  try {
    const m = JSON.parse(r.stdout);
    probe = { ext: path.extname(file), container: m.format && m.format.format_name, dur: m.format && +m.format.duration,
      streams: (m.streams || []).map(s => ({ t: s.codec_type, c: s.codec_name, w: s.width, h: s.height })) };
  } catch (e) { probe = { err: String(r.stderr).slice(0, 200) } }
}
const ok = !!(probe && probe.streams && !probe.streams.some(s => s.t === 'video') && probe.streams.some(s => s.t === 'audio' && s.c === 'aac') && path.extname(file) === '.m4a');
console.log(JSON.stringify({ format: FMT, delay: DELAY, file, ui: out, probe, errors, pass: FMT === 'm4a' ? ok : undefined }, null, 1));
await browser.close(); srv.close();
process.exit(0);
