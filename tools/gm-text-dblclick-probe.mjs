#!/usr/bin/env node
/* tools/gm-text-dblclick-probe.mjs — قياس تحرير النص بالدبل كليك من المعاينة.
   بيقيس بالرقم: هل التحرير بيفتح؟ المؤشر بيروح فين؟ العربي بيتكتب صح وإنت بتكتب؟
   Esc بيخرج؟ التعديل بيتسجل خطوة تراجع واحدة؟

   الاستخدام: node tools/gm-text-dblclick-probe.mjs   (SHOTS=dir لحفظ اللقطات)
*/
import fs from 'fs'; import path from 'path'; import http from 'http';
const ROOT = path.join(path.dirname(new URL(import.meta.url).pathname), '..', 'app');
const PORT = +(process.env.GM_PROBE_PORT || 8955);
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
await page.waitForFunction('window.S && window.S.clips && window.EXPV3', { timeout: 180000 });
await new Promise(r => setTimeout(r, 2400));
const sleep = ms => new Promise(r => setTimeout(r, ms));
const shot = async n => { if (SHOTS) { try { await page.screenshot({ path: path.join(SHOTS, n + '.png') }); } catch (e) { } } };
const out = [];
const say = (k, v) => { out.push(k + ': ' + (typeof v === 'string' ? v : JSON.stringify(v))); console.log(k + ':', typeof v === 'string' ? v : JSON.stringify(v)); };

say('build', await page.evaluate(() => (window.VERSION || (document.querySelector('.gmVerBtn') || {}).textContent || '?') + ' / ' + (document.getElementById('gmVerBtn') || {}).textContent));
say('hasInlineAPI', await page.evaluate(() => !!(window.GTP && window.GTP.inline)));

/* مشروع: صورة + نص فوقها، والنص متحدد من التايم لاين زي ما المستخدم بيعمل */
await page.evaluate(async () => {
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  const cvv = document.createElement('canvas'); cvv.width = 320; cvv.height = 180;
  const g = cvv.getContext('2d'); const gr = g.createLinearGradient(0, 0, 320, 180);
  gr.addColorStop(0, '#14324a'); gr.addColorStop(1, '#4a2436'); g.fillStyle = gr; g.fillRect(0, 0, 320, 180);
  const im = new Image(); im.src = cvv.toDataURL('image/png'); await new Promise(r => { im.onload = r; });
  S.clips = []; S.media = []; S.dur = 10; S.t = 1; S.sel = null; S.msel = [];
  addClip({ type: 'media', track: 'media', el: im, name: 'bg.png', start: 0, dur: 8, p: { fit: 'cover', x: .5, y: .5 } }, true);
  const c = addClip({ type: 'text', track: 'text', text: 'نص تجريبي للاختبار', start: 0, dur: 5, p: { size: 110, col: '#ffffff', x: .5, y: .5 } }, true);
  window.__tid = c.id; S.sel = c.id; S.msel = [c.id]; buildTL(); insp(); req(); await sleep(300);
});
await sleep(1200);
await shot('dbl-00-selected');

/* مكان النص على الشاشة + مستطيل صندوقه */
const geom = await page.evaluate(() => {
  const cvr = document.getElementById('cv').getBoundingClientRect();
  const c = S.clips.find(x => x.id === window.__tid);
  const k = cvr.width / S.w;
  const bb = c._bb || null;
  return { cv: { x: cvr.x, y: cvr.y, w: cvr.width, h: cvr.height }, k, bb, cx: cvr.x + cvr.width / 2, cy: cvr.y + cvr.height / 2 };
});
say('canvas', geom.cv);
say('textBoxPx', geom.bb ? { w: Math.round(geom.bb.w * geom.k), h: Math.round(geom.bb.h * geom.k) } : null);

/* دبل كليك على النص في المعاينة */
await page.mouse.click(geom.cx, geom.cy);
await sleep(250);
await page.mouse.click(geom.cx, geom.cy, { clickCount: 2 });
await sleep(700);
const d1 = await page.evaluate(() => {
  const el = document.getElementById('gtpInline');
  const c = S.clips.find(x => x.id === window.__tid);
  const cvr = document.getElementById('cv').getBoundingClientRect();
  const sel = window.getSelection();
  let rangeInfo = null;
  if (sel && sel.rangeCount) {
    const r = sel.getRangeAt(0);
    rangeInfo = { collapsed: r.collapsed, anchorOffset: r.startOffset, endOffset: r.endOffset, text: String(r.toString()).slice(0, 40) };
  }
  return {
    open: !!el,
    rect: el ? (() => { const q = el.getBoundingClientRect(); return { x: Math.round(q.x - cvr.x), y: Math.round(q.y - cvr.y), w: Math.round(q.width), h: Math.round(q.height) }; })() : null,
    text: el ? el.innerText : null,
    focused: el ? document.activeElement === el : false,
    contentEditable: el ? el.isContentEditable : null,
    range: rangeInfo,
    canvasTextHidden: c ? (!!c._gtpEdit) : null,
    dir: el ? getComputedStyle(el).direction : null,
    font: el ? getComputedStyle(el).fontSize + ' ' + getComputedStyle(el).fontFamily.slice(0, 22) : null
  };
});
say('dblclickOpens', d1.open);
say('overlayRect', d1.rect);
say('focused', d1.focused);
say('selection', d1.range);
say('canvasTextHiddenWhileEditing', d1.canvasTextHidden);
say('dir/font', d1.dir + ' / ' + d1.font);
await shot('dbl-01-open');

/* الكتابة العربية حرف حرف (زي ما بيدخل من لوحة المفاتيح) */
await page.evaluate(() => { const el = document.getElementById('gtpInline'); if (el) { el.focus(); const s = window.getSelection(); s.removeAllRanges(); const r = document.createRange(); r.selectNodeContents(el); r.collapse(false); s.addRange(r); } });
const typed = 'مرحبا بالعالم';
for (const ch of typed) { await page.keyboard.sendCharacter(ch); await sleep(35); }
await sleep(500);
const d2 = await page.evaluate(() => {
  const el = document.getElementById('gtpInline');
  const c = S.clips.find(x => x.id === window.__tid);
  return { overlayText: el ? el.innerText : null, clipText: c.text, panelField: (document.getElementById('gtpText') || {}).value, caret: (() => { const s = window.getSelection(); return s && s.rangeCount ? s.getRangeAt(0).startOffset : null; })() };
});
say('afterTypingArabic', d2);
await shot('dbl-02-typing-arabic');

/* العربي بيتعرض على الكانفس صح؟ (بكسلات + مش معكوس) */
const px = await page.evaluate(() => {
  const cv = document.createElement('canvas'); cv.width = 320; cv.height = 180;
  const g = cv.getContext('2d', { willReadFrequently: true }); g.fillStyle = '#000'; g.fillRect(0, 0, 320, 180);
  const c = S.clips.find(x => x.id === window.__tid); const op = c.p.op;
  c.p.op = 1; try { draw(g, S.t, 320, 180, 1); } finally { c.p.op = op; }
  const d = g.getImageData(0, 0, 320, 180).data; let s = 0; for (let i = 0; i < d.length; i += 4) s += d[i] + d[i + 1] + d[i + 2]; return s;
});
say('canvasPixelsWhileTyping', px);

/* مطابقة اللف: عدد السطور في صندوق الكتابة مقابل اللي الكانفس بيرسمه */
const wrap = await page.evaluate(() => {
  const el = document.getElementById('gtpInline'); const c = S.clips.find(x => x.id === window.__tid);
  const lh = parseFloat(getComputedStyle(el).lineHeight) || 1;
  const boxLines = Math.round((el.scrollHeight - 4) / lh);
  const op = c.p.op; c.p.op = 1;
  const cv = document.createElement('canvas'); cv.width = 960; cv.height = 540;
  const g = cv.getContext('2d'); draw(g, S.t, 960, 540, 1); c.p.op = op;
  return { boxLines, canvasLines: c._bb ? c._bb.lines : null, boxW: Math.round(el.getBoundingClientRect().width) };
});
say('wrapLines', wrap);

/* Esc يخرج ويرجّع النص القديم */
await page.keyboard.press('Escape');
await sleep(500);
const d3 = await page.evaluate(() => ({ open: !!document.getElementById('gtpInline'), text: S.clips.find(x => x.id === window.__tid).text, op: S.clips.find(x => x.id === window.__tid).p.op, idx: GMKEYS.state().idx }));
say('afterEsc', d3);
await shot('dbl-03-after-esc');

/* تاني: كتابة + Enter + خطوة تراجع واحدة */
const before = await page.evaluate(() => ({ txt: S.clips.find(x => x.id === window.__tid).text, idx: GMKEYS.state().idx }));
await page.mouse.click(geom.cx, geom.cy, { clickCount: 2 });
await sleep(600);
await page.evaluate(() => { const el = document.getElementById('gtpInline'); if (el) { el.focus(); const s = window.getSelection(); s.removeAllRanges(); const r = document.createRange(); r.selectNodeContents(el); r.collapse(false); s.addRange(r); } });
for (const ch of 'عنوان جديد') { await page.keyboard.sendCharacter(ch); await sleep(35); }
await sleep(300);
await page.keyboard.press('Enter');
await sleep(700);
const d4 = await page.evaluate(() => ({ open: !!document.getElementById('gtpInline'), text: S.clips.find(x => x.id === window.__tid).text, idx: GMKEYS.state().idx, count: GMKEYS.state().count, labels: GMKEYS.state().labels.slice(-2) }));
say('afterEnter', d4);
say('oneUndoStep', d4.idx - before.idx);
await shot('dbl-04-committed');
await page.evaluate(() => document.activeElement && document.activeElement.blur && document.activeElement.blur());
await page.keyboard.down('Control'); await page.keyboard.press('KeyZ'); await page.keyboard.up('Control');
await sleep(700);
const d5 = await page.evaluate(() => ({ text: S.clips.find(x => x.id === window.__tid).text, idx: GMKEYS.state().idx }));
say('afterCtrlZ', d5);
say('errors', errs.slice(0, 4));

await browser.close(); srv.close();
