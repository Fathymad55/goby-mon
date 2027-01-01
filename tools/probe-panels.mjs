#!/usr/bin/env node
/* probe-panels.mjs — تصوير تاب الميديا مع ملفات حقيقية + فحص قفل اللوحات (X / Escape / كليك بره) */
import fs from 'fs'; import path from 'path'; import http from 'http';
import { sendFile } from '/workspace/ui17/tools/serve-range.mjs';

const args = process.argv.slice(2);
const opt = (k, d) => { const i = args.indexOf('--' + k); return i >= 0 ? args[i + 1] : d; };
const ROOT = opt('root', '/workspace/ui17/app');
const OUT = opt('outdir', '/workspace/shots3');
const PORT = +opt('port', 8961);
const W = +opt('w', 1600), H = +opt('h', 900);
const TAG = opt('tag', 'p');
const LANG = opt('lang', 'en');
fs.mkdirSync(OUT, { recursive: true });

const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.ttf': 'font/ttf', '.otf': 'font/otf', '.mp4': 'video/mp4', '.webm': 'video/webm', '.wasm': 'application/wasm', '.mp3': 'audio/mpeg', '.wav': 'audio/wav' };
const srv = await new Promise(res => { const s = http.createServer((q, r) => { let p = decodeURIComponent(q.url.split('?')[0]); if (p === '/') p = '/index.html'; sendFile(q, r, path.join(ROOT, p), MIME); }); s.listen(PORT, '127.0.0.1', () => res(s)); });

const puppeteer = (await import('puppeteer-core')).default;
const browser = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', args: ['--no-sandbox', '--disable-dev-shm-usage', '--enable-unsafe-swiftshader', '--autoplay-policy=no-user-gesture-required'] });
const page = await browser.newPage();
await page.setViewport({ width: W, height: H });
const errs = [];
page.on('pageerror', e => errs.push('PAGEERR ' + String(e).slice(0, 200)));
page.on('console', m => { if (m.type() === 'error') errs.push('CONSOLE ' + m.text().slice(0, 160)); });
await page.evaluateOnNewDocument((lang) => { try { localStorage.setItem('goby.lang', lang); const s = JSON.parse(localStorage.getItem('goby.ui16.settings') || '{}'); s.lang = lang; localStorage.setItem('goby.ui16.settings', JSON.stringify(s)); } catch (e) {} }, LANG);
await page.goto(`http://127.0.0.1:${PORT}/index.html`, { waitUntil: 'load', timeout: 180000 });
await page.waitForFunction('window.S && window.S.clips', { timeout: 180000 });
await new Promise(r => setTimeout(r, 2500));

const sleep = ms => new Promise(r => setTimeout(r, ms));
const visible = (sel) => page.evaluate((s) => { const e = document.querySelector(s); if (!e) return null; const cs = getComputedStyle(e); const r = e.getBoundingClientRect(); return { disp: cs.display, vis: cs.visibility, w: Math.round(r.width), h: Math.round(r.height), on: !(cs.display === 'none' || cs.visibility === 'hidden' || r.width < 2 || r.height < 2) }; }, sel);

/* ---------- 1) استيراد حقيقي لملفات من خلال input#file ---------- */
const made = [];
for (const [n, col] of [['beach-sunset.jpg', '#e08a3c'], ['city-night.jpg', '#2b4b8f'], ['portrait.jpg', '#8f2b5b'], ['logo-mark.png', '#2f8f6b'], ['sky.png', '#3c6ce0'], ['paper-bg.jpg', '#b8ab92']]) {
  const f = path.join('/tmp/gmimp', n);
  fs.mkdirSync('/tmp/gmimp', { recursive: true });
  if (!fs.existsSync(f)) {
    const b64 = await page.evaluate((c) => {
      const cv = document.createElement('canvas'); cv.width = 320; cv.height = 180;
      const g = cv.getContext('2d'); g.fillStyle = c; g.fillRect(0, 0, 320, 180);
      g.fillStyle = '#ffffff22'; g.beginPath(); g.arc(240, 60, 40, 0, 7); g.fill();
      return cv.toDataURL('image/png').split(',')[1];
    }, col);
    fs.writeFileSync(f, Buffer.from(b64, 'base64'));
  }
  made.push(f);
}
let imported = 0;
for (const f of made) {
  try {
    const inp = await page.$('#file');
    if (!inp) break;
    await inp.uploadFile(f);
    await sleep(700);
    imported++;
  } catch (e) { errs.push('upload ' + e.message.slice(0, 80)); }
}
await sleep(1500);
const mediaCount = await page.evaluate(() => (window.S && S.media ? S.media.length : -1));

/* افتح تاب الميديا واصوّر */
await page.evaluate(async () => { const b = document.querySelector('#uiTabs .u-tab[data-t="media"]'); if (b) b.click(); await new Promise(r => setTimeout(r, 600)); });
await sleep(1200);
await page.screenshot({ path: path.join(OUT, TAG + '-files-full.png') });
const libEl = await page.$('#lib'); if (libEl) await libEl.screenshot({ path: path.join(OUT, TAG + '-files-lib.png') });

const overlap = await page.evaluate(() => {
  const lib = document.getElementById('lib'); if (!lib) return { n: -1 };
  const vis = e => { const cs = getComputedStyle(e), r = e.getBoundingClientRect(); return cs.display !== 'none' && cs.visibility !== 'hidden' && +cs.opacity > 0.05 && r.width > 3 && r.height > 3; };
  const clipRect = (e) => { const r = e.getBoundingClientRect(); let x0 = r.left, y0 = r.top, x1 = r.right, y1 = r.bottom, p = e.parentElement;
    while (p) { const cs = getComputedStyle(p); if (cs.overflow !== 'visible' || cs.overflowX !== 'visible' || cs.overflowY !== 'visible') { const pr = p.getBoundingClientRect(); x0 = Math.max(x0, pr.left); y0 = Math.max(y0, pr.top); x1 = Math.min(x1, pr.right); y1 = Math.min(y1, pr.bottom); } p = p.parentElement; }
    return { left: x0, top: y0, right: x1, bottom: y1 }; };
  const all = [...lib.querySelectorAll('*')].filter(vis); const out = [];
  for (let i = 0; i < all.length; i++) for (let j = i + 1; j < all.length; j++) {
    const a = all[i], b = all[j]; if (a.contains(b) || b.contains(a)) continue;
    const ta = a.closest('.it'), tb = b.closest('.it'); if (ta && ta === tb) continue;
    const ra = clipRect(a), rb = clipRect(b);
    const ox = Math.min(ra.right, rb.right) - Math.max(ra.left, rb.left), oy = Math.min(ra.bottom, rb.bottom) - Math.max(ra.top, rb.top);
    if (ox > 2 && oy > 2) out.push({ a: a.id || a.className || a.tagName, b: b.id || b.className || b.tagName, ox: Math.round(ox), oy: Math.round(oy) });
  }
  return { n: out.length, sample: out.slice(0, 6), tiles: document.querySelectorAll('#grid .mlTiles .it').length };
});

/* ---------- 2) فحص القفل: X / Escape / كليك بره ---------- */
const res = { x: {}, esc: {}, outside: {}, notes: [] };
async function clickSel(sel) { const ok = await page.evaluate((s) => { const e = document.querySelector(s); if (!e) return false; e.click(); return true; }, sel); await sleep(500); return ok; }
async function esc() { await page.keyboard.press('Escape'); await sleep(450); }
async function outsideClick() { await page.mouse.click(40, 60); await sleep(450); }

/* لوحة الخصائص */
res.x.insp = { opened: await clickSel('#bInsp'), after: null };
if (await visible('#insp') && !(await visible('#insp')).on) { await clickSel('#bInsp'); await sleep(400); }
await clickSel('#inspX'); res.x.insp.after = (await visible('#insp')) || { gone: true };
await clickSel('#bInsp'); await sleep(400); const inspBack = (await visible('#insp')) || {};
res.x.insp.reopened = inspBack.on;

/* نافذة الإعدادات */
res.esc.uSetOv = { opened: await clickSel('#bSet') };
if (await page.$('#uSetOv')) { await esc(); res.esc.uSetOv.after = (await visible('#uSetOv')) || { gone: true }; }
res.esc.uSetOv.reopened = (await clickSel('#bSet')) && ((await visible('#uSetOv')) || {}).on;
if (await page.$('#uSetOv')) { await outsideClick(); res.esc.uSetOv.afterOutside = (await visible('#uSetOv')) || { gone: true }; }
await page.evaluate(() => { const o = document.getElementById('uSetOv'); if (o) o.classList.remove('on'); });

/* نافذة التصدير */
res.esc.expDlg = { opened: await clickSel('#bExp') };
if (await page.$('#expDlg')) { await esc(); res.esc.expDlg.after = (await visible('#expDlg')) || { gone: true }; }
await page.evaluate(() => { const d = document.getElementById('expDlg'); if (d) d.classList.remove('on'); if (d) d.style.display = 'none'; });

/* لوحة ملفات المشروع */
res.x.pf = { opened: await clickSel('#bPF') };
if (await page.$('#pf')) { await clickSel('#pfX'); res.x.pf.after = (await visible('#pf')) || { gone: true }; }

/* لوحة الميديا: مفيش زرار قفل ميت */
res.notes.push(await page.evaluate(() => ({ gridX: !!document.getElementById('gridX'), mlX: !!document.getElementById('mlX'), medialib: !!document.getElementById('medialib') })));

/* موشن جرافيكس لازم مايكونش له أي طريق */
res.mg = await page.evaluate(() => ({
  tab: !!document.querySelector('#uiTabs .u-tab[data-t="mg"], #tabs button[data-t="mg"]'),
  btn: !!document.getElementById('bMG'),
  inGroups: (window.LIBGROUPS || []).some(g => g[1].indexOf('mg') >= 0),
  inTabs: (window.LIBTABS || []).some(t => t[0] === 'mg'),
  panel: !!document.querySelector('#grid .ds-panel')
}));

fs.writeFileSync(path.join(OUT, TAG + '-panels.json'), JSON.stringify({ mediaCount, imported, overlap, res, errs: errs.slice(-12) }, null, 1));
console.log(JSON.stringify({ tag: TAG, mediaCount, imported, overlap, res, errs: errs.slice(-4) }, null, 1));
await browser.close(); srv.close();
