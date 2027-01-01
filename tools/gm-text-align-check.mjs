#!/usr/bin/env node
/* tools/gm-text-align-check.mjs — محاذاة النص على الكادر بالأرقام.
   بيقيس الصندوق الظاهر من بكسل الكانفس نفسه (مش من حسابات اللوحة):
   ١) يمين/شمال/وسط أفقي: حرف الصندوق على هامش ٤٪ أو على المركز (±١ بكسل).
   ٢) فوق/تحت/وسط رأسي: نفس الحكاية.
   ٣) بعد دوران 0.4 راديان: المحاذاة لسه على الحد (±١٫٥ بكسل).
   ٤) بعد تغيير مقاس الكادر (1920×1080 → 1080×1920): المحاذاة بتتظبط لوحدها.
   ٥) سناب السحب: تسييب النص جنب المركز بيرجّعه على المركز بالظبط.
   ٦) الشبكة ٣×٣: السحب جنب خط التلت بيرجّعه على الخط.

   الاستخدام: node tools/gm-text-align-check.mjs   (SHOTS=dir لحفظ اللقطات)
*/
import fs from 'fs'; import path from 'path'; import http from 'http';
const ROOT = path.join(path.dirname(new URL(import.meta.url).pathname), '..', 'app');
const PORT = +(process.env.GM_ALIGN_PORT || 8956);
const SHOTS = process.env.SHOTS || '';
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.woff': 'font/woff', '.ttf': 'font/ttf', '.mp4': 'video/mp4', '.webm': 'video/webm', '.wasm': 'application/wasm', '.mp3': 'audio/mpeg' };
const srv = await new Promise(res => {
  const s = http.createServer((q, r) => {
    let p = decodeURIComponent(q.url.split('?')[0]); if (p === '/') p = '/index.html';
    const f = path.join(ROOT, p);
    fs.readFile(f, (e, b) => { if (e) return r.writeHead(404).end('nf'); r.writeHead(200, { 'Content-Type': MIME[path.extname(f).toLowerCase()] || 'application/octet-stream' }); r.end(b); });
  });
  s.listen(PORT, '127.0.0.1', () => res(s));
});
const puppeteer = (await import('puppeteer-core')).default;
const browser = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', args: ['--no-sandbox', '--disable-dev-shm-usage', '--enable-unsafe-swiftshader', '--use-gl=swiftshader'] });
const page = await browser.newPage();
await page.setViewport({ width: 1680, height: 1000 });
const errs = []; page.on('pageerror', e => errs.push(String(e).slice(0, 250)));
await page.goto(`http://127.0.0.1:${PORT}/index.html`, { waitUntil: 'load', timeout: 180000 });
await page.waitForFunction('window.S && window.S.clips && window.GTP', { timeout: 180000 });
await new Promise(r => setTimeout(r, 2400));
const sleep = ms => new Promise(r => setTimeout(r, ms));
const shot = async n => { if (SHOTS) { try { await page.screenshot({ path: path.join(SHOTS, n + '.png') }); } catch (e) { } } };
const R = []; const add = (n, ok, d) => { R.push({ n, ok }); console.log((ok ? '[PASS] ' : '[FAIL] ') + n + (d ? ' — ' + d : '')); };

/* الصندوق الظاهر من بكسلات الكانفس على مقاس الكادر الحقيقي */
const bbox = () => page.evaluate(() => {
  const W = S.w, H = S.h;
  const cv = document.createElement('canvas'); cv.width = W; cv.height = H;
  const g = cv.getContext('2d', { willReadFrequently: true });
  g.fillStyle = '#000'; g.fillRect(0, 0, W, H);
  draw(g, S.t, W, H, 1);
  const d = g.getImageData(0, 0, W, H).data;
  let x0 = 1e9, y0 = 1e9, x1 = -1, y1 = -1;
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const i = (y * W + x) * 4;
      if (d[i] + d[i + 1] + d[i + 2] > 150) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
    }
  }
  if (x1 < 0) return null;
  return { x0, x1, y0, y1, cx: (x0 + x1) / 2, cy: (y0 + y1) / 2, W, H };
});
const align = (h, v) => page.evaluate((h, v) => {
  const c = S.clips.find(x => x.type === 'text');
  const btn = document.querySelector('[data-aln="' + h + v + '"]');
  if (btn) { btn.click(); return true; }
  return false;
}, h, v);

/* مشروع: نص لوحده على خلفية سودا */
await page.evaluate(() => {
  S.clips = []; S.media = []; S.dur = 10; S.t = 1; S.sel = null; S.msel = [];
  const c = addClip({ type: 'text', track: 'text', text: 'عنوان', start: 0, dur: 6, p: { size: 120, col: '#ffffff', x: .5, y: .5 } }, true);
  window.__tid = c.id; S.sel = c.id; S.msel = [c.id]; buildTL(); insp(); req();
  window.GTP.open();
});
await sleep(1200);
await page.evaluate(() => window.GTP.tab('txt'));
await sleep(300);
const M = 0.04;

/* ١) أفقي: يمين / شمال / وسط */
await align('r', 'm'); await sleep(350);
let b = await bbox();
add('يمين: حرف الصندوق على الهامش', Math.abs(b.x1 - (b.W * (1 - M) - 1)) <= 1.5, `x1=${b.x1} والمتوقع ${Math.round(b.W * (1 - M))}`);
await shot('align-01-right');
await align('l', 'm'); await sleep(350);
b = await bbox();
add('شمال: حرف الصندوق على الهامش', Math.abs(b.x0 - b.W * M) <= 1.5, `x0=${b.x0} والمتوقع ${Math.round(b.W * M)}`);
await align('c', 'm'); await sleep(350);
b = await bbox();
add('وسط أفقي: مركز الصندوق على مركز الكادر', Math.abs(b.cx - b.W / 2) <= 1.5, `cx=${b.cx.toFixed(1)} والمتوقع ${b.W / 2}`);

/* ٢) رأسي: فوق / تحت / وسط */
await align('c', 't'); await sleep(350);
b = await bbox();
add('فوق: حرف الصندوق على الهامش العلوي', Math.abs(b.y0 - b.H * M) <= 1.5, `y0=${b.y0} والمتوقع ${Math.round(b.H * M)}`);
await align('c', 'b'); await sleep(350);
b = await bbox();
add('تحت: حرف الصندوق على الهامش السفلي', Math.abs(b.y1 - (b.H * (1 - M) - 1)) <= 1.5, `y1=${b.y1} والمتوقع ${Math.round(b.H * (1 - M))}`);
await align('c', 'm'); await sleep(350);
b = await bbox();
add('وسط رأسي: مركز الصندوق على مركز الكادر', Math.abs(b.cy - b.H / 2) <= 1.5, `cy=${b.cy.toFixed(1)} والمتوقع ${b.H / 2}`);

/* ٣) الدوران */
await page.evaluate(() => { const c = S.clips.find(x => x.type === 'text'); c.p.rot = 0.4; req(); });
await sleep(250);
await align('r', 'm'); await sleep(400);
b = await bbox();
add('بعد دوران 0.4: لسه على الهامش اليمين', Math.abs(b.x1 - (b.W * (1 - M) - 1)) <= 2, `x1=${b.x1} والمتوقع ${Math.round(b.W * (1 - M))}`);
await shot('align-02-rotated');

/* ٤) تغيير مقاس الكادر */
await page.evaluate(() => {
  const c = S.clips.find(x => x.type === 'text');
  c.p.rot = 0; S.w = 1080; S.h = 1920; sizeCanvas(); req();
});
await sleep(1200);   /* فترة إعادة التطبيق */
b = await bbox();
add('بعد تغيير الكادر لـ1080×1920: المحاذاة اتظبطت لوحدها', Math.abs(b.x1 - (b.W * (1 - M) - 1)) <= 2, `x1=${b.x1} والمتوقع ${Math.round(b.W * (1 - M))} من ${b.W}`);
await shot('align-03-frame-changed');
await page.evaluate(() => { S.w = 1920; S.h = 1080; sizeCanvas(); req(); });
await sleep(900);

/* ٥) سناب السحب: نسحب النص جنب المركز ونسيبه */
const cvBox = await page.evaluate(() => { const r = document.getElementById('cv').getBoundingClientRect(); return { x: r.x, y: r.y, w: r.width, h: r.height }; });
await page.evaluate(() => { const c = S.clips.find(x => x.type === 'text'); c.p.x = .18; c.p.y = .22; c.aln = null; req(); });
await sleep(300);
const start = { x: cvBox.x + cvBox.w * .18, y: cvBox.y + cvBox.h * .22 };
await page.mouse.move(start.x, start.y);
await page.mouse.down();
await page.mouse.move(cvBox.x + cvBox.w * .5 + 5, cvBox.y + cvBox.h * .5 + 4, { steps: 8 });
await page.mouse.up();
await sleep(500);
const afterSnap = await page.evaluate(() => { const c = S.clips.find(x => x.type === 'text'); return { x: c.p.x, y: c.p.y }; });
add('سناب: تسييب النص ٥ بكسل جنب المركز بيرجّعه على المركز', Math.abs(afterSnap.x - .5) < .004 && Math.abs(afterSnap.y - .5) < .004, JSON.stringify(afterSnap));
await shot('align-04-snap-center');

/* ٦) الشبكة ٣×٣ */
await page.evaluate(() => { const b = document.getElementById('gtpGridBtn'); if (b && !b.classList.contains('on')) b.click(); });
await sleep(300);
await page.evaluate(() => { const c = S.clips.find(x => x.type === 'text'); c.p.x = .1; c.p.y = .5; c.aln = null; req(); });
await sleep(300);
await page.mouse.move(cvBox.x + cvBox.w * .1, cvBox.y + cvBox.h * .5);
await page.mouse.down();
await page.mouse.move(cvBox.x + cvBox.w * (1 / 3) + 6, cvBox.y + cvBox.h * .5, { steps: 8 });
await page.mouse.up();
await sleep(500);
const afterGrid = await page.evaluate(() => { const c = S.clips.find(x => x.type === 'text'); return { x: c.p.x, grid: document.getElementById('gtpGridOv') ? document.getElementById('gtpGridOv').classList.contains('on') : false }; });
add('شبكة ٣×٣: السحب جنب خط التلت بيرجّعه على الخط', Math.abs(afterGrid.x - 1 / 3) < .004, JSON.stringify(afterGrid));
add('خطوط الشبكة ظاهرة على المعاينة', afterGrid.grid === true, String(afterGrid.grid));
await shot('align-05-grid');

add('مفيش أخطاء JavaScript', errs.length === 0, errs.slice(0, 3).join(' | '));
const fails = R.filter(x => !x.ok);
console.log('\n' + (fails.length ? ('فشل ' + fails.length + ' من ' + R.length) : ('كله عدّى: ' + R.length + ' فحص')));
await browser.close(); srv.close();
process.exit(fails.length ? 1 : 0);
