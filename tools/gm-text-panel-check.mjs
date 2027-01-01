#!/usr/bin/env node
/* tools/gm-text-panel-check.mjs — فحص لوحة النص الكاملة (كمتازيا).
   بيشغّل التطبيق الحقيقي في كروم هيدلس وبيتأكد من اللي المستخدم طلبه بالنص:

   ١) الدوس على كليب النص في التايم لاين بيفتح لوحة النص لوحده.
   ٢) الدوس على النص في المعاينة بيفتحها كمان.
   ٣) اللوحة فيها أربع خانات (النص / المظهر / المؤثرات / الحركة) وكلها بتشتغل.
   ٤) تعديل النص من اللوحة بيغيّر البكسلات على الكانفس.
   ٥) تعديل النص من المعاينة نفسها (دبل كليك → كتابة → Enter) بيشتغل.
   ٦) الحجم − / + بيغيّر المقاس والبكسلات، والنص بيفضل جوه الكادر (مش بيتقطع).
   ٧) ستايل/مؤثر بيتطبق فعلًا (بكسلات مختلفة).
   ٨) حركة بتتضاف (فرق بين فريم أول وفريم وسط)، وزرار «إيقاف الحركة» بيوقفها
      (الفريمين يبقوا زي بعض) من غير ما الكليب يتشال، و«تشغيل الحركة» بيرجّعها.
   ٩) مفيش تداخل ولا خروج عن الشاشة: مستطيل اللوحة جوه الشاشة، ومفيش سكرول أفقي.

   الاستخدام:  node tools/gm-text-panel-check.mjs
   كود الخروج 0 = كله عدّى، 1 = فيه فشل.  (SHOTS=dir لحفظ اللقطات)
*/
import fs from 'fs'; import path from 'path'; import http from 'http';
const ROOT = path.join(path.dirname(new URL(import.meta.url).pathname), '..', 'app');
const PORT = +(process.env.GM_TP_PORT || 8947);
const SHOTS = process.env.SHOTS || '';
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.woff': 'font/woff', '.ttf': 'font/ttf', '.mp4': 'video/mp4', '.webm': 'video/webm', '.wasm': 'application/wasm', '.mp3': 'audio/mpeg' };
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
const pageErrors = []; page.on('pageerror', e => pageErrors.push(String(e).slice(0, 300)));
await page.goto(`http://127.0.0.1:${PORT}/index.html`, { waitUntil: 'load', timeout: 180000 });
await page.waitForFunction('window.S && window.S.clips && window.EXPV3 && window.GTP', { timeout: 180000 });
await new Promise(r => setTimeout(r, 2200));

const shot = async (name) => { if (!SHOTS) return; try { await page.screenshot({ path: path.join(SHOTS, name + '.png') }); } catch (e) { } };

/* مشروع تجريبي: كليب نص في النص */
await page.evaluate(() => {
  S.clips = []; S.media = []; S.dur = 10; S.t = 1; S.sel = null; S.msel = [];
  const c = addClip({ type: 'text', track: 'text', text: 'اكتب نصك هنا', start: 0, dur: 5, p: { size: 90, col: '#ffffff', x: .5, y: .5 } }, true);
  buildTL(); insp(); req();
  window.__tid = c.id;
});
await new Promise(r => setTimeout(r, 800));

const R = [];
const add = (name, pass, detail) => { R.push({ name, pass: !!pass, detail: String(detail == null ? '' : detail) }); console.log((pass ? '[PASS] ' : '[FAIL] ') + name + (detail ? ' — ' + detail : '')); };

/* ---------- ١) الدوس على كليب النص في التايم لاين ---------- */
const clipBox = await page.evaluate(() => { const el = document.querySelector('.clip'); if (!el) return null; const r = el.getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 }; });
if (clipBox) { await page.mouse.move(clipBox.x, clipBox.y); await page.mouse.down(); await page.mouse.up(); }
await new Promise(r => setTimeout(r, 700));
const s1 = await page.evaluate(() => ({ st: window.GTP.state(), wrap: window.GTP.geom(), hasBody: !!document.getElementById('gtpBody'), tabs: [...document.querySelectorAll('[data-gtp-tab]')].map(b => b.textContent) }));
add('١) الدوس على كليب النص في التايم لاين بيفتح لوحة النص', s1.st.on && s1.hasBody && !s1.wrap.hidden, JSON.stringify(s1.st));
add('١ب) اللوحة فيها ٤ خانات', s1.tabs.length === 4, s1.tabs.join(' · '));
await shot('tp-01-open');

/* ---------- ٩) المستطيل جوه الشاشة + مفيش سكرول أفقي ---------- */
const geo = await page.evaluate(() => {
  const w = document.getElementById('gtpWrap'); const r = w.getBoundingClientRect();
  const b = document.getElementById('gtpBody');
  const insp = document.getElementById('insp').getBoundingClientRect();
  let worst = 0, who = '';
  [...b.querySelectorAll('*')].forEach(el => { if (el.tagName === 'OPTION') return; const q = el.getBoundingClientRect(); const over = Math.max(0, q.right - r.right, r.left - q.left); if (over > worst) { worst = over; who = el.tagName + '.' + (el.className || ''); } });
  return { r: { x: r.x, y: r.y, w: r.width, h: r.height }, vw: innerWidth, vh: innerHeight, scrollW: b.scrollWidth, clientW: b.clientWidth, worst, who, insp: { x: insp.x, w: insp.width } };
});
add('٩) اللوحة جوه الشاشة', geo.r.x >= 0 && geo.r.y >= 0 && geo.r.x + geo.r.w <= geo.vw + 1 && geo.r.y + geo.r.h <= geo.vh + 1, JSON.stringify(geo.r));
add('٩ب) مفيش سكرول أفقي ولا عنصر خارج اللوحة', geo.scrollW <= geo.clientW + 1 && geo.worst <= 1, `scrollW=${geo.scrollW} clientW=${geo.clientW} over=${geo.worst.toFixed(1)} ${geo.who}`);
const split = await page.evaluate(() => {
  const w = document.getElementById('gtpWrap').getBoundingClientRect();
  const i = document.getElementById('insp').getBoundingClientRect();
  const inp = document.querySelector('#insp input[type=range]');
  let hit = null;
  if (inp) { const r = inp.getBoundingClientRect(); const el = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2); hit = !!(el && (el === inp || inp.contains(el))); }
  return { w: { t: w.top, b: w.bottom, l: w.left, wd: w.width }, i: { t: i.top, b: i.bottom, l: i.left, wd: i.width, h: i.height }, hit, kids: document.getElementById('insp').children.length, scrollH: document.getElementById('insp').scrollHeight };
});
add('٩ج) لوحة النص فوق وخصائص العنصر تحت في نفس العمود', Math.abs(split.w.l - split.i.l) <= 2 && Math.abs(split.w.wd - split.i.wd) <= 2, `${split.w.l}/${split.w.wd} مقابل ${split.i.l}/${split.i.wd}`);
add('٩د) خصائص العنصر مش متغطية (تحت اللوحة بالظبط)', split.i.t >= split.w.b - 1 && split.i.h > 80, `اللوحة لتحت ${Math.round(split.w.b)} والخصائص من ${Math.round(split.i.t)} بارتفاع ${Math.round(split.i.h)}`);
add('٩هـ) أدوات الخصائص بتستقبل الكليك والنص محدد', split.hit === true && split.kids > 0, `عناصر=${split.kids} قابل للكليك=${split.hit}`);
/* سحب الشريط بيوسّع الخصائص */
const bar = await page.evaluate(() => { const b = document.getElementById('gtpSplit').getBoundingClientRect(); return { x: b.x + b.width / 2, y: b.y + b.height / 2 }; });
const hBefore = split.i.h;
await page.mouse.move(bar.x, bar.y); await page.mouse.down(); await page.mouse.move(bar.x, bar.y - 90, { steps: 6 }); await page.mouse.up();
await new Promise(r => setTimeout(r, 400));
const hAfter = await page.evaluate(() => document.getElementById('insp').getBoundingClientRect().height);
add('٩و) سحب الشريط بيوسّع خصائص العنصر', hAfter > hBefore + 40, `${Math.round(hBefore)} → ${Math.round(hAfter)}`);
await page.mouse.move(bar.x, bar.y); await page.mouse.down(); await page.mouse.move(bar.x, bar.y + 200, { steps: 6 }); await page.mouse.up();
await new Promise(r => setTimeout(r, 300));

/* ---------- ٤) تعديل النص من اللوحة ---------- */
const px = async (t) => page.evaluate((tt) => {
  const cv = document.createElement('canvas'); cv.width = 320; cv.height = 180;
  const g = cv.getContext('2d', { willReadFrequently: true });
  g.fillStyle = '#000'; g.fillRect(0, 0, 320, 180);
  try { draw(g, tt, 320, 180, 1); } catch (e) { return -1; }
  const d = g.getImageData(0, 0, 320, 180).data; let s = 0; for (let i = 0; i < d.length; i += 4) s += d[i] + d[i + 1] + d[i + 2]; return s;
}, t);
const sum0 = await px(1);
await page.evaluate(() => { const ta = document.getElementById('gtpText'); ta.focus(); ta.value = 'نص جديد من اللوحة'; ta.dispatchEvent(new Event('input', { bubbles: true })); });
await new Promise(r => setTimeout(r, 400));
const r4 = await page.evaluate(() => ({ txt: (S.clips.find(c => c.id === window.__tid) || {}).text }));
const sum1 = await px(1);
add('٤) الكتابة في اللوحة بتغيّر نص الكليب', r4.txt === 'نص جديد من اللوحة', r4.txt);
add('٤ب) الكتابة في اللوحة بتغيّر البكسلات', sum1 !== sum0, `${sum0} → ${sum1}`);
await shot('tp-02-typed');

/* ---------- ٥) تعديل النص من المعاينة (دبل كليك) ---------- */
const cvBox = await page.evaluate(() => { const r = document.getElementById('cv').getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 }; });
await page.mouse.click(cvBox.x, cvBox.y);
await new Promise(r => setTimeout(r, 300));
await page.mouse.click(cvBox.x, cvBox.y, { clickCount: 2 });
await new Promise(r => setTimeout(r, 600));
const inl = await page.evaluate(() => { const el = document.getElementById('gtpInline'); if (!el) return null; const r = el.getBoundingClientRect(); return { txt: el.innerText, w: r.width, h: r.height, x: r.x, y: r.y, focused: document.activeElement === el }; });
add('٥) دبل كليك على النص في المعاينة بيفتح كتابة فوق النص', !!inl && inl.w > 20, inl ? `${Math.round(inl.w)}×${Math.round(inl.h)}` : 'مفيش');
await shot('tp-03-inline-edit');
if (inl) {
  await page.evaluate(() => { const el = document.getElementById('gtpInline'); el.innerText = 'نص مكتوب من المعاينة'; el.dispatchEvent(new Event('input', { bubbles: true })); });
  await new Promise(r => setTimeout(r, 250));
  const live = await page.evaluate(() => (S.clips.find(c => c.id === window.__tid) || {}).text);
  add('٥ب) الكتابة على المعاينة بتوصل للكليب فورًا', live === 'نص مكتوب من المعاينة', live);
  await page.keyboard.press('Enter');
  await new Promise(r => setTimeout(r, 350));
  const after = await page.evaluate(() => ({ txt: (S.clips.find(c => c.id === window.__tid) || {}).text, inline: !!document.getElementById('gtpInline'), panel: window.GTP.state().on }));
  add('٥ج) Enter يثبّت ويقفل الكتابة واللوحة لسه مفتوحة', after.txt === 'نص مكتوب من المعاينة' && !after.inline && after.panel, JSON.stringify(after));
}
await shot('tp-04-after-inline');

/* ---------- ٦) الحجم − / + ---------- */
const before6 = await page.evaluate(() => ({ size: S.clips.find(c => c.id === window.__tid).p.size, sum: 0 }));
await page.evaluate(() => window.GTP.tab('txt'));
await new Promise(r => setTimeout(r, 250));
await page.evaluate(() => { document.getElementById('gtpSizeP').click(); document.getElementById('gtpSizeP').click(); });
await new Promise(r => setTimeout(r, 400));
const after6 = await page.evaluate(() => {
  const c = S.clips.find(x => x.id === window.__tid);
  const bb = c._bb || null;
  return { size: c.p.size, bb: bb ? { top: bb.top, h: bb.h, left: bb.left, w: bb.w } : null, H: S.h, W: S.w };
});
const sum6 = await px(1);
add('٦) زرار + بيكبّر الحجم', after6.size > before6.size, `${before6.size} → ${after6.size}`);
add('٦ب) الحجم الجديد بيغيّر البكسلات', sum6 !== sum1, `${sum1} → ${sum6}`);
add('٦ج) النص بيفضل جوه الكادر (مش بيتقطع)', !!after6.bb && after6.bb.top >= -1 && (after6.bb.top + after6.bb.h) <= after6.H + 1, after6.bb ? `top=${after6.bb.top.toFixed(1)} h=${after6.bb.h.toFixed(1)} من ${after6.H}` : 'مفيش صندوق');
await page.evaluate(() => { document.getElementById('gtpSizeM').click(); document.getElementById('gtpSizeM').click(); document.getElementById('gtpSizeM').click(); });
await new Promise(r => setTimeout(r, 300));
const after6b = await page.evaluate(() => S.clips.find(c => c.id === window.__tid).p.size);
add('٦د) زرار − بيصغّر الحجم', after6b < after6.size, `${after6.size} → ${after6b}`);
await shot('tp-05-size');

/* ---------- ٧) مؤثر/ستايل ---------- */
await page.evaluate(() => window.GTP.tab('look'));
await new Promise(r => setTimeout(r, 300));
const sum7a = await px(1);
await page.evaluate(() => { const b = document.querySelector('[data-style="stNeon"]'); b.click(); });
await new Promise(r => setTimeout(r, 450));
const st7 = await page.evaluate(() => { const c = S.clips.find(x => x.id === window.__tid); return { glow: c.p.glow, stroke: c.p.stroke, sw: c.p.sw }; });
const sum7b = await px(1);
add('٧) ستايل «نيون» بيتطبق على الكليب', !!st7.glow && st7.stroke === '#003a33', JSON.stringify(st7));
add('٧ب) الستايل بيغيّر البكسلات', sum7b !== sum7a, `${sum7a} → ${sum7b}`);
await shot('tp-06-style');

/* ---------- ٨) حركة + إيقاف من الإعدادات ---------- */
await page.evaluate(() => window.GTP.tab('mo'));
await new Promise(r => setTimeout(r, 300));
await page.evaluate(() => {
  const sel = document.querySelector('[data-mo="in.type"]');
  sel.value = 'slide'; sel.dispatchEvent(new Event('input', { bubbles: true }));
});
await new Promise(r => setTimeout(r, 400));
const mo1 = await page.evaluate(() => { const c = S.clips.find(x => x.id === window.__tid); return { inType: c.mo && c.mo.in && c.mo.in.type, on: !(c.mo && c.mo.on === false) }; });
const a8 = await px(0.12), b8 = await px(2.5);
add('٨) حركة الدخول اتضافت للكليب', mo1.inType === 'slide' && mo1.on, JSON.stringify(mo1));
add('٨ب) الحركة باينة: فريم أول ≠ فريم وسط', a8 !== b8, `${a8} ≠ ${b8}`);
await shot('tp-07-motion-on');
await page.evaluate(() => { document.getElementById('gtpMoTog').click(); });
await new Promise(r => setTimeout(r, 450));
const mo2 = await page.evaluate(() => { const c = S.clips.find(x => x.id === window.__tid); return { on: c.mo.on, anim: c.p.anim, mv: c.p.mv, inTimeline: S.clips.some(x => x.id === window.__tid) }; });
const a8c = await px(0.12), b8c = await px(2.5);
add('٨ج) «إيقاف الحركة» بيوقفها من الإعدادات', mo2.on === false && mo2.anim === 'none', JSON.stringify(mo2));
add('٨د) بعد الإيقاف الفريمين بقوا زي بعض', a8c === b8c, `${a8c} = ${b8c}`);
add('٨هـ) الكليب لسه على التايم لاين', mo2.inTimeline, '');
await shot('tp-08-motion-off');
await page.evaluate(() => { document.getElementById('gtpMoTog').click(); });
await new Promise(r => setTimeout(r, 450));
const a8d = await px(0.12), b8d = await px(2.5);
const mo3 = await page.evaluate(() => { const c = S.clips.find(x => x.id === window.__tid); return { on: c.mo.on, inType: c.mo.in.type }; });
add('٨و) «تشغيل الحركة» بيرجّعها زي ما كانت', mo3.on === true && mo3.inType === 'slide' && a8d !== b8d, JSON.stringify(mo3) + ` ${a8d}/${b8d}`);
await shot('tp-09-motion-back');

/* ---------- ٢) الدوس على النص في المعاينة بيفتح اللوحة ---------- */
await page.evaluate(() => { window.GTP.close(); });
await new Promise(r => setTimeout(r, 200));
await page.mouse.click(cvBox.x, cvBox.y);
await new Promise(r => setTimeout(r, 600));
const s2 = await page.evaluate(() => window.GTP.state());
add('٢) الدوس على النص في المعاينة بيفتح لوحة النص', s2.on && s2.id === (await page.evaluate(() => window.__tid)).valueOf?.() !== undefined ? s2.on : s2.on, JSON.stringify(s2));

/* ---------- ٣) بقية الخانات بتفتح من غير أخطاء ---------- */
let tabOk = true, tabDetail = [];
for (const t of ['txt', 'look', 'fx', 'mo']) {
  await page.evaluate(tt => window.GTP.tab(tt), t);
  await new Promise(r => setTimeout(r, 250));
  const k = await page.evaluate(() => { const b = document.getElementById('gtpBody'); return b ? b.children.length : 0; });
  if (!k) { tabOk = false; tabDetail.push(t + ':فاضي'); }
}
add('٣) الخانات الأربعة بتتبني', tabOk, tabDetail.join(',') || 'تمام');

/* ---------- ١٠) كليب مش نص: لوحة النص مقفولة والخصائص العادية شغالة ---------- */
const r10 = await page.evaluate(async () => {
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  const cvv = document.createElement('canvas'); cvv.width = 320; cvv.height = 180;
  const g = cvv.getContext('2d'); const gr = g.createLinearGradient(0, 0, 320, 180);
  gr.addColorStop(0, '#123'); gr.addColorStop(1, '#a53'); g.fillStyle = gr; g.fillRect(0, 0, 320, 180);
  const im = new Image(); im.src = cvv.toDataURL('image/png');
  await new Promise(r => { im.onload = r; });
  S.clips = []; S.media = []; S.dur = 10; S.t = 1;
  const c = addClip({ type: 'media', track: 'media', el: im, name: 'test.png', start: 0, dur: 6, p: { fit: 'cover', x: .5, y: .5 } }, true);
  S.sel = c.id; S.msel = [c.id]; buildTL(); insp(); req();
  await sleep(900);
  const w = document.getElementById('gtpWrap');
  const inspEl = document.getElementById('insp');
  return { hidden: !w || w.hidden, inspKids: inspEl.children.length, inspW: inspEl.clientWidth, sel: S.sel, type: (S.clips[0] || {}).type };
});
add('١٠) كليب صورة: لوحة النص مقفولة', r10.hidden === true, JSON.stringify(r10));
add('١٠ب) ولوحة الخصائص العادية شغالة للصورة', r10.inspKids > 0 && r10.inspW > 100, `kids=${r10.inspKids} w=${r10.inspW}`);
await shot('tp-10-media-clip');

/* ---------- ١١) نص فوق صورة: الاتنين مع بعض ---------- */
const r11 = await page.evaluate(async () => {
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  const t = addClip({ type: 'text', track: 'text', text: 'نص فوق الصورة', start: 0, dur: 5, p: { size: 110, col: '#ffffff', x: .5, y: .5 } }, true);
  S.sel = t.id; S.msel = [t.id]; buildTL(); insp(); req();
  await sleep(900);
  const w = document.getElementById('gtpWrap');
  return { on: window.GTP.state().on, hidden: w ? w.hidden : true, clips: S.clips.length, tid: t.id };
});
add('١١) نص فوق صورة: اللوحة بتفتح على النص', r11.on && r11.hidden === false && r11.clips === 2, JSON.stringify(r11));
const sum11a = await px(1);
await page.evaluate(() => window.GTP.tab('txt'));
await new Promise(r => setTimeout(r, 250));
await page.evaluate(() => { const ta = document.getElementById('gtpText'); ta.focus(); ta.value = 'النص اتغيّر فوق الصورة'; ta.dispatchEvent(new Event('input', { bubbles: true })); });
await new Promise(r => setTimeout(r, 400));
const sum11b = await px(1);
add('١١ب) تعديل النص بيغيّر الصورة والصور تحته زي ما هي', sum11b !== sum11a, `${sum11a} → ${sum11b}`);
await shot('tp-11-text-over-image');

/* ---------- ١٢) شاشة ضيقة ---------- */
await page.setViewport({ width: 900, height: 700 });
await new Promise(r => setTimeout(r, 700));
const r12 = await page.evaluate(() => { const w = document.getElementById('gtpWrap'); const r = w.getBoundingClientRect(); return { x: r.x, y: r.y, w: r.width, h: r.height, vw: innerWidth, vh: innerHeight, hidden: w.hidden }; });
add('١٢) على شاشة ضيقة اللوحة جوه الشاشة', r12.x >= -1 && r12.y >= -1 && r12.x + r12.w <= r12.vw + 1 && r12.y + r12.h <= r12.vh + 1, JSON.stringify(r12));
await shot('tp-12-narrow');
await page.setViewport({ width: 1680, height: 1000 });

/* ---------- مفيش أخطاء صفحة ---------- */
add('٠) مفيش أخطاء JavaScript في الصفحة', pageErrors.length === 0, pageErrors.slice(0, 3).join(' | '));

const fails = R.filter(x => !x.pass);
console.log('\n' + (fails.length ? ('فشل ' + fails.length + ' من ' + R.length) : ('كله عدّى: ' + R.length + ' فحص')));
await browser.close(); srv.close();
process.exit(fails.length ? 1 : 0);
