#!/usr/bin/env node
/* tests/gm-cam3-check.mjs — فحص انحدار لكاميرا 3D: مقفولة افتراضيًا، بتفتح بالزرار بس.

   بيتأكد من:
     1) اللوحة مقفولة أول ما البرنامج يفتح، ومفيش أي أثر ليها على الشاشة
        (ولا زرار عائم «مشروع 3D»).
     2) مشروع جديد: الكاميرا 3D مش مفعّلة، ومفيش أي كليب عليه كاميرا 3D.
     3) مفيش فتح تلقائي: اختيار عناصر، تغيير تابات، ونداء paint() من أي موديول
        مش بيفتحها.
     4) بتفتح من زرارها بس، والحالة بتتحفظ في التخزين المحلي.
     5) بتتقفل بزرار الإغلاق وبتفضل مقفولة.
     6) لوحة خصائص العنصر مفيهاش كارت «كاميرا 3D».
     7) صفر أخطاء JS.

   التشغيل:  node tests/gm-cam3-check.mjs [--shots /tmp/gm-cam3]
*/
import fs from 'fs';
import path from 'path';
import http from 'http';
import { sendFile } from '../tools/serve-range.mjs';

const args = process.argv.slice(2);
const opt = (k, d) => { const i = args.indexOf('--' + k); return i >= 0 ? args[i + 1] : d; };
const ROOT = path.join(path.dirname(new URL(import.meta.url).pathname), '..', 'app');
const SHOTS = opt('shots', '');
const PORT = +opt('port', 8967);
if (SHOTS) fs.mkdirSync(SHOTS, { recursive: true });

const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.ttf': 'font/ttf', '.otf': 'font/otf', '.mp4': 'video/mp4', '.webm': 'video/webm', '.wasm': 'application/wasm', '.mp3': 'audio/mpeg', '.wav': 'audio/wav' };

const srv = await new Promise(res => {
  const s = http.createServer((q, r) => {
    let p = decodeURIComponent(q.url.split('?')[0]);
    if (p === '/') p = '/index.html';
    sendFile(q, r, path.join(ROOT, p), MIME);
  });
  s.listen(PORT, '127.0.0.1', () => res(s));
});

const puppeteer = (await import('puppeteer-core')).default;
const browser = await puppeteer.launch({
  executablePath: '/usr/bin/google-chrome',
  headless: 'new',
  args: ['--no-sandbox', '--disable-dev-shm-usage', '--enable-unsafe-swiftshader']
});
const ctx = await browser.createBrowserContext();
const page = await ctx.newPage();
await page.setViewport({ width: 1680, height: 1000 });
const errors = [];
page.on('pageerror', e => errors.push(String(e).slice(0, 200)));
page.on('console', m => { if (m.type() === 'error') errors.push('console: ' + m.text().slice(0, 150)); });

await page.goto(`http://127.0.0.1:${PORT}/index.html?t=${Date.now()}`, { waitUntil: 'load', timeout: 180000 });
await page.waitForFunction('window.S && window.S.clips && window.buildTabs', { timeout: 180000 });
await new Promise(r => setTimeout(r, 2600));

let bad = 0;
const check = (label, ok, extra) => {
  console.log((ok ? '✔ ' : '✖ ') + label + (extra !== undefined && !ok ? '  → ' + JSON.stringify(extra) : ''));
  if (!ok) bad++;
};

const r = await page.evaluate(async () => {
  const s = ms => new Promise(r => setTimeout(r, ms));
  const out = {};
  const isOpen = () => { const p = document.getElementById('cam3P'); return !!p && getComputedStyle(p).display !== 'none' };

  out.atStart = isOpen();
  out.floatingBtn = !!document.getElementById('bNew3D');
  out.cam3DefaultOn = !!(window.S.cam3 && window.S.cam3.on);
  out.clipsWith3D = (window.S.clips || []).filter(c => c.cam3 && c.cam3.on).length;
  out.storedAtStart = localStorage.getItem('goby.cam3.open');

  /* ٣) مفيش فتح تلقائي */
  const clip = document.querySelector('.clip'); if (clip) clip.click();
  await s(400);
  for (const k of ['text', 'trans', 'fx', 'mg', 'bg']) {
    const b = document.querySelector('#tabs button[data-t="' + k + '"]');
    if (b) { b.click(); await s(450) }
  }
  out.afterTabs = isOpen();
  try { window.CAM3.paint() } catch (e) { }
  await s(300);
  out.afterPaint = isOpen();
  /* نفس اللي بيحصل عند تحميل مشروع */
  try { window.S.cam3 = window.S.cam3 || {}; window.CAM3.paint() } catch (e) { }
  await s(250);
  out.afterProjectPaint = isOpen();

  /* ٤) الفتح بالزرار */
  const btn = document.getElementById('bCam3');
  out.hasButton = !!btn;
  if (btn) { btn.click(); await s(700) }
  out.afterButton = isOpen();
  out.storedAfterOpen = localStorage.getItem('goby.cam3.open');

  /* ٦) لوحة الخصائص */
  out.inspHas3DCard = !!document.querySelector('#insp #camB') || (document.getElementById('insp') || {}).textContent.indexOf('كاميرا 3D') >= 0;

  /* ٥) الإغلاق */
  const x = document.querySelector('#cam3P #c3x');
  out.hasClose = !!x;
  if (x) { x.click(); await s(450) }
  out.afterClose = isOpen();
  out.storedAfterClose = localStorage.getItem('goby.cam3.open');

  /* إعادة التحميل: الحالة المحفوظة (مقفولة) بتفضل مقفولة */
  return out;
});

check('اللوحة مقفولة أول ما البرنامج يفتح', r.atStart === false, r.atStart);
check('مفيش زرار عائم «مشروع 3D» على الشاشة', r.floatingBtn === false, r.floatingBtn);
check('مشروع جديد: الكاميرا 3D مش مفعّلة', r.cam3DefaultOn === false, r.cam3DefaultOn);
check('مفيش أي كليب عليه كاميرا 3D', r.clipsWith3D === 0, r.clipsWith3D);
check('اختيار عناصر وتغيير تابات مش بيفتحها', r.afterTabs === false, r.afterTabs);
check('نداء paint() من أي موديول مش بيفتحها', r.afterPaint === false && r.afterProjectPaint === false, { paint: r.afterPaint, proj: r.afterProjectPaint });
check('زرار الكاميرا 3D موجود في الشريط', r.hasButton === true, r.hasButton);
check('الزرار بيفتح اللوحة', r.afterButton === true, r.afterButton);
check('حالة الفتح بتتحفظ', r.storedAfterOpen === '1', r.storedAfterOpen);
check('زرار الإغلاق بيقفلها', r.hasClose === true && r.afterClose === false, { close: r.hasClose, open: r.afterClose });
check('حالة القفل بتتحفظ', r.storedAfterClose === '0', r.storedAfterClose);
check('لوحة خصائص العنصر مفيهاش كارت كاميرا 3D', r.inspHas3DCard === false, r.inspHas3DCard);
check('مفيش أخطاء JS', errors.length === 0, errors.slice(0, 4));

if (SHOTS) {
  await page.screenshot({ path: path.join(SHOTS, 'cam3-closed.png') });
  await page.evaluate(async () => {
    const b = document.getElementById('bCam3');
    if (b) b.click();
    await new Promise(r => setTimeout(r, 700));
  });
  await page.screenshot({ path: path.join(SHOTS, 'cam3-open.png') });
}

await page.close();
await ctx.close();
await browser.close();
srv.close();
console.log('');
console.log(bad ? `✖ فشل ${bad} فحص` : '✔ كل الفحوصات عدّت');
process.exit(bad ? 1 : 0);
