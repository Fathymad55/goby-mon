#!/usr/bin/env node
/* tests/perf-settings.mjs — اختبار إعدادات الأداء (حد الرام + المساحة المحجوزة)
   بيمنع رجوع العيب اللي المستخدم شافه: «برفع الحد وبيرجع تاني لوحده».

   اللي بيتأكد منه:
   1) القيمة بتتحفظ وبيفضل نفس الرقم بعد إعادة تحميل الصفحة (localStorage في المتصفح،
      وملف perf-settings.json على القرص في Electron — المسار ده متغطي في اختبار
      التشغيل الحقيقي لأن المتصفح ملوش وصول للقرص).
   2) القيمة المرفوضة مابتتغيّرش صامتة: setRam بيرجع {ok:false, reason} والقيمة القديمة بتفضل.
   3) الحد بيتطبق فعلًا: لما الذاكرة توصل ٨٥٪ جودة المعاينة بتنزل، وعند ١٠٠٪ المعاينة بتقف.
   4) المساحة المحجوزة نفس المنطق.

   التشغيل:  node tests/perf-settings.mjs
   (محتاج كروم على /usr/bin/google-chrome زي باقي أدوات المشروع) */
import fs from 'fs';
import path from 'path';
import http from 'http';
import puppeteer from 'puppeteer-core';

const ROOT = path.join(path.dirname(new URL(import.meta.url).pathname), '..', 'app');
const PORT = 8944;
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png', '.ttf': 'font/ttf', '.woff2': 'font/woff2', '.mp4': 'video/mp4', '.webm': 'video/webm', '.mp3': 'audio/mpeg' };
const srv = http.createServer((q, r) => {
  let p = decodeURIComponent((q.url || '/').split('?')[0]); if (p === '/') p = '/index.html';
  const f = path.join(ROOT, p);
  fs.readFile(f, (e, b) => {
    if (e) return r.writeHead(404).end('nf');
    r.writeHead(200, { 'Content-Type': MIME[path.extname(f).toLowerCase()] || 'application/octet-stream', 'Cache-Control': 'no-store' });
    r.end(b);
  });
});
await new Promise(res => srv.listen(PORT, '127.0.0.1', res));

const results = [];
function check(name, ok, detail) { results.push({ name, ok: !!ok, detail }); }

const browser = await puppeteer.launch({
  executablePath: '/usr/bin/google-chrome', headless: 'new',
  userDataDir: fs.mkdtempSync('/tmp/gmperfset-'),
  args: ['--no-sandbox', '--disable-dev-shm-usage', '--enable-unsafe-swiftshader'],
  protocolTimeout: 180000
});
const page = await browser.newPage();
await page.setViewport({ width: 1280, height: 900 });
const errs = [];
page.on('pageerror', e => errs.push(String(e).slice(0, 200)));
const url = 'http://127.0.0.1:' + PORT + '/index.html';
const boot = async () => {
  await page.goto(url, { waitUntil: 'load', timeout: 120000 });
  await page.waitForFunction('window.PERF && window.PERF.setRam && window.S && typeof buildTL==="function"', { timeout: 90000 });
};

await boot();

/* 1) الحفظ + البقاء بعد إعادة التحميل */
const saved = await page.evaluate(() => {
  try { localStorage.removeItem('goby.perf.settings') } catch (e) { }
  const r = PERF.setRam(1500);
  return { r, limit: PERF.ramLimit(), settings: PERF.settings() };
});
check('setRam(1500) اتحفظ', saved.r && saved.r.ok && saved.limit === 1500, JSON.stringify(saved));

await boot();
const afterReload = await page.evaluate(() => ({ limit: PERF.ramLimit(), settings: PERF.settings() }));
check('القيمة فضلت بعد إعادة التحميل', afterReload.limit === 1500 && afterReload.settings.ram === 1500, JSON.stringify(afterReload));

/* 2) الرفض من غير تغيير صامت */
const rejected = await page.evaluate(() => {
  const before = PERF.ramLimit();
  const r = PERF.setRam(99999);
  return { r, before, after: PERF.ramLimit() };
});
check('القيمة المستحيلة اترفضت بسبب', rejected.r && rejected.r.ok === false && !!rejected.r.reason, JSON.stringify(rejected.r));
check('القيمة القديمة فضلت زي ما هي', rejected.after === rejected.before, rejected.before + ' -> ' + rejected.after);

const tooSmall = await page.evaluate(() => { const r = PERF.setRam(8); return { r, limit: PERF.ramLimit() }; });
check('القيمة الأقل من الحد الأدنى اترفضت', tooSmall.r && tooSmall.r.ok === false && tooSmall.limit === 1500, JSON.stringify(tooSmall));

/* 4) المساحة المحجوزة */
const reserve = await page.evaluate(() => {
  const ok = PERF.setReserve(700);
  const bad = PERF.setReserve(999999);
  return { ok, bad, value: PERF.reserve() };
});
check('المساحة المحجوزة اتحفظت', reserve.ok && reserve.ok.ok && reserve.value === 700, JSON.stringify(reserve.ok));
check('مساحة مستحيلة اترفضت والقيمة فضلت', reserve.bad && reserve.bad.ok === false && reserve.value === 700, JSON.stringify(reserve.bad));

await boot();
const reserveReload = await page.evaluate(() => PERF.reserve());
check('المساحة المحجوزة فضلت بعد إعادة التحميل', reserveReload === 700, String(reserveReload));

/* 3) الحد بيتطبق فعلًا (بمحاكاة الذاكرة: بنلفّ PERF.stats في الاختبار بس) */
const enforce = await page.evaluate(async () => {
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  PERF.setRam(128);
  const real = PERF.stats;
  let fake = 20;
  PERF.stats = function () { const s = real.apply(this, arguments); return Object.assign({}, s, { heapMB: fake }); };
  try { play(); } catch (e) { }
  await sleep(200);
  const playingBefore = !!(window.S && S.playing);
  fake = 120; await sleep(2400);                       /* 93% من 128 */
  const mid = { level: PERF.state().level, q: window.S ? S.q : null };
  fake = 200; await sleep(2400);                       /* فوق الحد */
  const top = { level: PERF.state().level, playing: !!(window.S && S.playing) };
  fake = 10; await sleep(2400);
  const back = { level: PERF.state().level };
  PERF.stats = real;
  return { playingBefore, mid, top, back };
});
check('المعاينة كانت شغالة قبل الضغط', enforce.playingBefore, JSON.stringify(enforce));
check('عند ٨٥٪ نزّلت جودة المعاينة', enforce.mid.level === 1, JSON.stringify(enforce.mid));
check('عند الحد وقفت المعاينة', enforce.top.level === 2 && enforce.top.playing === false, JSON.stringify(enforce.top));
check('بعد ما الذاكرة نزلت رجع طبيعي', enforce.back.level === 0, JSON.stringify(enforce.back));

check('مفيش أخطاء صفحة', errs.length === 0, errs.join(' | '));

await browser.close();
srv.close();

const bad = results.filter(r => !r.ok);
for (const r of results) console.log((r.ok ? '✔ ' : '✘ ') + r.name + (r.ok ? '' : '  → ' + r.detail));
console.log(bad.length ? '\nفشل ' + bad.length + ' من ' + results.length : '\nكله عدّى: ' + results.length + ' فحص');
process.exitCode = bad.length ? 1 : 0;
