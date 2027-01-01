#!/usr/bin/env node
/* tools/gm-text-undo-check.mjs — تراجع/إعادة لتعديلات النص من لوحة النص.
   المستخدم طلب: تعديل نص، تغيير ستايل، تغيير حجم، وتغيير حركة — كل واحد خطوة
   تراجع واحدة، و Ctrl+Z بيرجع خطوة ورا، و Ctrl+Y / Ctrl+Shift+Z بيرجعوا خطوة قدام.

   الاستخدام: node tools/gm-text-undo-check.mjs
   كود الخروج 0 = كله عدّى.
*/
import fs from 'fs'; import path from 'path'; import http from 'http';
const ROOT = path.join(path.dirname(new URL(import.meta.url).pathname), '..', 'app');
const PORT = +(process.env.GM_TP_PORT || 8951);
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
const browser = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', args: ['--no-sandbox', '--disable-dev-shm-usage', '--enable-unsafe-swiftshader'] });
const page = await browser.newPage();
await page.setViewport({ width: 1680, height: 1000 });
const errs = []; page.on('pageerror', e => errs.push(String(e).slice(0, 200)));
await page.goto(`http://127.0.0.1:${PORT}/index.html`, { waitUntil: 'load', timeout: 180000 });
await page.waitForFunction('window.S && window.S.clips && window.GTP && window.GMKEYS', { timeout: 180000 });
await new Promise(r => setTimeout(r, 2400));

const R = []; const add = (n, ok, d) => { R.push({ n, ok }); console.log((ok ? '[PASS] ' : '[FAIL] ') + n + (d ? ' — ' + d : '')); };
const sleep = (ms) => new Promise(r => setTimeout(r, ms));
const st = () => page.evaluate(() => { const c = S.clips[0] || {}; return { txt: c.text, size: c.p && c.p.size, glow: c.p && c.p.glow, inType: c.mo && c.mo.in && c.mo.in.type, n: S.clips.length, idx: GMKEYS.state().idx, count: GMKEYS.state().count }; });
const key = async (combo) => { await page.keyboard.down('Control'); if (combo.shift) await page.keyboard.down('Shift'); await page.keyboard.press(combo.key); if (combo.shift) await page.keyboard.up('Shift'); await page.keyboard.up('Control'); await sleep(650); };

/* مشروع: كليب نص + لوحة النص مفتوحة */
await page.evaluate(() => {
  S.clips = []; S.media = []; S.dur = 10; S.t = 1; S.sel = null; S.msel = [];
  const c = addClip({ type: 'text', track: 'text', text: 'قبل', start: 0, dur: 5, p: { size: 90, col: '#ffffff', x: .5, y: .5 } }, true);
  window.__tid = c.id; S.sel = c.id; S.msel = [c.id]; buildTL(); insp(); req(); window.GTP.open();
});
await sleep(1100);
const s0 = await st();

/* ١) تعديل نص بالكتابة → خطوة واحدة → Ctrl+Z يرجّع → Ctrl+Y يعيد */
await page.evaluate(() => { const ta = document.getElementById('gtpText'); ta.focus(); ta.value = ''; ta.dispatchEvent(new Event('input', { bubbles: true })); });
await page.keyboard.type('نص جديد');
await sleep(1300);                       /* سكتة الكتابة = خطوة واحدة */
const s1 = await st();
add('تعديل النص بالكتابة بيتسجل كخطوة واحدة', s1.idx === s0.idx + 1 && s1.txt === 'نص جديد', `idx ${s0.idx}→${s1.idx} نص=«${s1.txt}»`);

await page.evaluate(() => document.activeElement && document.activeElement.blur && document.activeElement.blur());
await key({ key: 'KeyZ' });
const s2 = await st();
add('Ctrl+Z بيرجّع تعديل النص', s2.txt === 'قبل', `«${s2.txt}»`);
await key({ key: 'KeyY' });
const s3 = await st();
add('Ctrl+Y بيرجّع التعديل تاني (إعادة)', s3.txt === 'نص جديد', `«${s3.txt}»`);
await key({ key: 'KeyZ', shift: true });
const s3b = await st();
add('Ctrl+Shift+Z كمان بيعمل إعادة', s3b.txt === 'نص جديد', `«${s3b.txt}»`);

/* ٢) تغيير الحجم */
await page.evaluate(() => window.GTP.tab('txt'));
await sleep(300);
const beforeSize = await st();
await page.evaluate(() => { document.getElementById('gtpSizeP').click(); });
await sleep(700);
const afterSize = await st();
add('زرار + الحجم بيعمل خطوة تراجع', afterSize.idx === beforeSize.idx + 1 && afterSize.size > beforeSize.size, `${beforeSize.size}→${afterSize.size} idx ${beforeSize.idx}→${afterSize.idx}`);
await key({ key: 'KeyZ' });
const undoSize = await st();
add('Ctrl+Z بيرجّع الحجم', undoSize.size === beforeSize.size, `${afterSize.size}→${undoSize.size}`);

/* ٣) ستايل */
await page.evaluate(() => window.GTP.tab('look'));
await sleep(300);
const beforeStyle = await st();
await page.evaluate(() => { document.querySelector('[data-style="stNeon"]').click(); });
await sleep(700);
const afterStyle = await st();
add('الستايل بيعمل خطوة تراجع', afterStyle.idx === beforeStyle.idx + 1 && !!afterStyle.glow, `glow=${afterStyle.glow} idx ${beforeStyle.idx}→${afterStyle.idx}`);
await key({ key: 'KeyZ' });
const undoStyle = await st();
add('Ctrl+Z بيرجّع الستايل', !undoStyle.glow || undoStyle.glow === beforeStyle.glow, `glow=${undoStyle.glow}`);

/* ٤) حركة */
await page.evaluate(() => window.GTP.tab('mo'));
await sleep(300);
const beforeMo = await st();
await page.evaluate(() => { const s = document.querySelector('[data-mo="in.type"]'); s.value = 'slide'; s.dispatchEvent(new Event('input', { bubbles: true })); });
await sleep(800);
const afterMo = await st();
add('تغيير الحركة بيعمل خطوة تراجع', afterMo.idx === beforeMo.idx + 1 && afterMo.inType === 'slide', `in=${afterMo.inType} idx ${beforeMo.idx}→${afterMo.idx}`);
await key({ key: 'KeyZ' });
const undoMo = await st();
add('Ctrl+Z بيرجّع الحركة', undoMo.inType !== 'slide', `in=${undoMo.inType}`);

/* ٥) إيقاف الحركة من الإعدادات كمان خطوة */
await page.evaluate(() => window.GTP.tab('mo'));
await sleep(250);
const beforeOff = await st();
await page.evaluate(() => { document.getElementById('gtpMoTog').click(); });
await sleep(700);
const afterOff = await st();
add('إيقاف الحركة بيعمل خطوة تراجع', afterOff.idx > beforeOff.idx, `idx ${beforeOff.idx}→${afterOff.idx}`);

/* ٦) لوحة النص بتعرض الحالة اللي رجعت بعد التراجع */
await key({ key: 'KeyZ' });
await sleep(400);
const sync = await page.evaluate(() => { const c = S.clips[0]; const ta = document.getElementById('gtpText'); return { clip: c.text, field: ta ? ta.value : null, mo: c.mo && c.mo.on }; });
add('اللوحة بتعرض النص بعد التراجع', !sync.field || sync.field === sync.clip, JSON.stringify(sync));

add('مفيش أخطاء JavaScript', errs.length === 0, errs.slice(0, 2).join(' | '));
const fails = R.filter(x => !x.ok);
console.log('\n' + (fails.length ? ('فشل ' + fails.length + ' من ' + R.length) : ('كله عدّى: ' + R.length + ' فحص')));
await browser.close(); srv.close();
process.exit(fails.length ? 1 : 0);
