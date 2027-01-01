#!/usr/bin/env node
/* tests/gm-tlmenu-check.mjs — فحص انحدار لشريط التايم لاين وقائمة الكليك يمين.

   بيتأكد من:
     1) الشريط فيه بس: إضافة مسار فيديو/صوت، قص، حذف، وزوم (−، +، ملء، سلايدر)
        + شريط معلومات. أي زرار تاني مخفي، ومفيش تكرار.
     2) قائمة الكليك يمين على العنصر: أوامر العنصر بس — مفيش أي أمر انتقالات
        (تلاشي داخل/خارج، دخول من اليمين…) ولا أوامر زيادة عن كمتازيا.
     3) كل أمر في القائمة بيشتغل فعلًا (بنقيس أثره على المشروع).
     4) قائمة المساحة الفاضية فيها المجموعات (مسارات/رسم/مجموعات/صوت/نص/سجل/ملاءمة)
        وأوامرها شغالة.
     5) صفر أخطاء JS.

   التشغيل:  node tests/gm-tlmenu-check.mjs [--shots /tmp/gm-tlmenu]
*/
import fs from 'fs';
import path from 'path';
import http from 'http';
import { sendFile } from '../tools/serve-range.mjs';
import { seedClips } from './_seed.mjs';

const args = process.argv.slice(2);
const opt = (k, d) => { const i = args.indexOf('--' + k); return i >= 0 ? args[i + 1] : d; };
const ROOT = path.join(path.dirname(new URL(import.meta.url).pathname), '..', 'app');
const SHOTS = opt('shots', '');
const PORT = +opt('port', 8964);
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
await new Promise(r=>setTimeout(r,1200));
await seedClips(page);
await new Promise(r=>setTimeout(r,600));
await new Promise(r => setTimeout(r, 2600));

let bad = 0;
const check = (label, ok, extra) => {
  console.log((ok ? '✔ ' : '✖ ') + label + (extra !== undefined && !ok ? '  → ' + JSON.stringify(extra) : ''));
  if (!ok) bad++;
};

const r = await page.evaluate(async () => {
  const s = ms => new Promise(r => setTimeout(r, ms));
  const vis = el => { const b = el.getBoundingClientRect(), st = getComputedStyle(el); return b.width > 1 && b.height > 1 && st.display !== 'none' };
  const out = {};

  /* ١) الشريط */
  const bar = document.getElementById('tlbar');
  out.bar = [...bar.children].filter(el => (el.tagName === 'BUTTON' || el.tagName === 'INPUT') && vis(el)).map(el => el.id || el.tagName);
  out.barHasInfo = !!document.getElementById('tlInfo') && vis(document.getElementById('tlInfo'));
  out.barInfoText = (document.getElementById('tlInfo') || {}).textContent || '';

  /* ٢) قائمة العنصر */
  const openClipMenu = async (clipId) => {
    const clip = clipId != null ? (document.querySelector('.clip[data-id="' + clipId + '"]') || document.querySelector('.clip')) : document.querySelector('.clip');
    const cr = clip.getBoundingClientRect();
    clip.dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, cancelable: true, clientX: Math.round(cr.left + cr.width / 2), clientY: Math.round(cr.top + cr.height / 2), button: 2 }));
    await s(450);
    const m = document.getElementById('cm');
    return m ? [...m.querySelectorAll('button')].map(b => (b.textContent || '').replace(/\s+/g, ' ').trim()).filter(t => t && t !== '×') : [];
  };
  out.clipMenu = await openClipMenu();
  /* #cm عنصر دائم في التطبيق — شيله من الـDOM بيكسر القائمة كلها، فبنسيبها مخفية */
  const closeMenu = () => { try { hideCM() } catch (e) { const m = document.getElementById('cm'); if (m) m.style.display = 'none' } };

  /* ٣) كل أمر في القائمة بيشتغل */
  const ensureClip = () => {
    if (document.querySelector('.clip')) return;
    window.addClip({ type: 'bg', track: 'bg', start: 0, dur: 5, p: {} });
  };
  const clickItem = async (label, setup, clipId) => {
    closeMenu();
    ensureClip();
    if (setup) await setup();
    await openClipMenu(clipId);
    const m = document.getElementById('cm');
    if (!m) { closeMenu(); return { found: false, noMenu: true } }
    const btn = [...m.querySelectorAll('button')].find(b => (b.textContent || '').replace(/\s+/g, ' ').trim().startsWith(label));
    if (!btn) { closeMenu(); return { found: false } }
    const before = { clips: window.S.clips.length, gid: (window.S.clips.find(c => c.id === window.S.sel) || {}).gid };
    btn.click();
    await s(500);
    const after = { clips: window.S.clips.length, gid: (window.S.clips.find(c => c.id === window.S.sel) || {}).gid };
    return { found: true, before, after, changed: before.clips !== after.clips || before.gid !== after.gid };
  };

  /* قص: لازم المؤشر يبقى جوه الكليب */
  out.cmdSplit = await clickItem('قص عند المؤشر', async () => {
    const c = window.S.clips.find(x => x.type === 'media' || x.type === 'bg' || x.type === 'text') || window.S.clips[0];
    window.S.sel = c.id; window.S.msel = [c.id]; window.S.t = c.start + c.dur / 2;
  });
  out.cmdDup = await clickItem('تكرار');
  out.cmdCopy = await clickItem('نسخ');
  out.cmdPaste = await clickItem('لصق عند المؤشر');
  out.cmdDelete = await clickItem('حذف');
  out.cmdRipple = await clickItem('حذف وسد الفراغ');
  out.cmdProps = await clickItem('خصائص العنصر');
  let groupTarget = null;
  out.cmdGroup = await clickItem('اعمل مجموعة من المحدد', async () => {
    const two = window.S.clips.slice(0, 2);
    two.forEach(c => { c.gid = undefined });
    window.S.msel = two.map(c => c.id); window.S.sel = two[0].id;
    groupTarget = two[0].id;
    window.buildTL(); window.insp();
  }, null);
  /* نعيد الكرّة بس بالكليك على كليب من ضمن التحديد (زي ما المستخدم بيعمل) */
  if (!(out.cmdGroup && out.cmdGroup.changed)) {
    out.cmdGroup = await (async () => {
      closeMenu();
      const two = window.S.clips.slice(0, 2);
      two.forEach(c => { c.gid = undefined });
      window.S.msel = two.map(c => c.id); window.S.sel = two[0].id;
      window.buildTL(); window.insp();
      await openClipMenu(two[0].id);
      const m = document.getElementById('cm');
      const btn = m ? [...m.querySelectorAll('button')].find(b => (b.textContent || '').includes('مجموعة')) : null;
      if (!btn) { closeMenu(); return { found: false } }
      btn.click(); await s(500);
      return { found: true, gid: (window.S.clips.find(c => c.id === two[0].id) || {}).gid, changed: (window.S.clips.find(c => c.id === two[0].id) || {}).gid != null };
    })();
  }
  closeMenu();

  /* ٤) قائمة المساحة الفاضية */
  const lane = document.querySelector('#lanes .lane');
  const lr = lane.getBoundingClientRect();
  const openEmpty = async () => {
    const prev = document.getElementById('gmCM');
    if (prev) prev.style.display = 'none';
    lane.dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, cancelable: true, clientX: Math.round(lr.left + lr.width * 0.92), clientY: Math.round(lr.top + 10), button: 2 }));
    await s(500);
    return document.getElementById('gmCM');
  };
  const gm = await openEmpty();
  out.emptyMenu = gm ? [...gm.querySelectorAll('button')].map(b => (b.textContent || '').replace(/\s+/g, ' ').trim()).filter(t => t && t !== '×') : [];
  /* أمرين للتأكيد إنهم شغالين: نص (بيضيف كليب) ومغناطيس (بيقلب الحالة) */
  const clickEmpty = async label => {
    const items = [...gm.querySelectorAll('button')];
    const b = items.find(x => (x.textContent || '').replace(/\s+/g, ' ').trim().startsWith(label));
    if (!b) return { found: false };
    const before = window.S.clips.length;
    b.click();
    await s(500);
    return { found: true, delta: window.S.clips.length - before };
  };
  out.emptyText = null;
  const snapBtn = document.getElementById('bSnapT');
  const snapBefore = snapBtn ? snapBtn.textContent : '';
  const gm2 = await openEmpty();
  out.emptySnap = await (async () => {
    const b = gm2 ? [...gm2.querySelectorAll('button')].find(x => (x.textContent || '').includes('مغناطيس')) : null;
    if (!b) return { found: false };
    b.click(); await s(400);
    return { found: true, before: snapBefore, after: (document.getElementById('bSnapT') || {}).textContent || '' };
  })();
  const gmText = await openEmpty();
  out.emptyText = await (async () => {
    const b = gmText ? [...gmText.querySelectorAll('button')].find(x => (x.textContent || '').replace(/\s+/g, ' ').trim().startsWith('نص')) : null;
    if (!b) return { found: false };
    const before = window.S.clips.length; b.click(); await s(500);
    return { found: true, delta: window.S.clips.length - before };
  })();
  const gm3 = document.getElementById('gmCM'); if (gm3) gm3.style.display = 'none';
  return out;
});

/* ===== التقييم ===== */
const allowedBar = ['bAddV', 'bAddA', 'bSplit', 'bDel', 'bZo', 'bZi', 'zoom', 'bFit'];
const extraBar = r.bar.filter(id => !allowedBar.includes(id));
check('الشريط: مفيش زرار بره القائمة المسموحة', extraBar.length === 0, extraBar);
check('الشريط: مفيش تكرار', new Set(r.bar).size === r.bar.length, r.bar);
check('الشريط: فيه قص وحذف وإضافة مسار وزوم', ['bSplit', 'bDel', 'bAddV', 'bAddA', 'bZo', 'bZi'].every(id => r.bar.includes(id)), r.bar);
check('الشريط: شريط معلومات ظاهر', r.barHasInfo === true, r.barHasInfo);

const TRANS_WORDS = ['تلاشي', 'ظهور', 'اختفاء', 'دخول من', 'تكبير', 'تصغير', 'النفاذ', 'استرجاع الأصل'];
const trInMenu = r.clipMenu.filter(t => TRANS_WORDS.some(w => t.includes(w)));
check('قائمة العنصر: مفيش أي أمر انتقالات', trInMenu.length === 0, trInMenu);
check('قائمة العنصر: فيها العمليات الأساسية', ['قص عند المؤشر', 'نسخ', 'تكرار', 'حذف', 'حذف وسد الفراغ', 'خصائص العنصر'].every(t => r.clipMenu.some(x => x.startsWith(t))), r.clipMenu);
check('قائمة العنصر: مفيش تكرار', new Set(r.clipMenu).size === r.clipMenu.length, r.clipMenu);

for (const [label, key] of [['قص', 'cmdSplit'], ['تكرار', 'cmdDup'], ['نسخ', 'cmdCopy'], ['لصق', 'cmdPaste'], ['حذف', 'cmdDelete'], ['حذف وسد الفراغ', 'cmdRipple'], ['خصائص', 'cmdProps'], ['مجموعة', 'cmdGroup']]) {
  const c = r[key];
  check(`أمر «${label}» موجود وبيشتغل`, !!(c && c.found && (c.changed || key === 'cmdCopy' || key === 'cmdProps')), c);
}

check('قائمة المساحة الفاضية: فيها المجموعات', ['أدوات الرسم', 'مجموعة', 'معالجات الصوت', 'نص', 'السجل', 'مغناطيس'].every(w => r.emptyMenu.some(t => t.includes(w))), r.emptyMenu);
check('قائمة المساحة الفاضية: أمر «نص» بيضيف عنصر', !!(r.emptyText && r.emptyText.found && r.emptyText.delta >= 1), r.emptyText);
check('قائمة المساحة الفاضية: «مغناطيس» بيقلب الحالة', !!(r.emptySnap && r.emptySnap.found && r.emptySnap.before !== r.emptySnap.after), r.emptySnap);
check('مفيش أخطاء JS', errors.length === 0, errors.slice(0, 4));

if (SHOTS) {
  await page.screenshot({ path: path.join(SHOTS, 'after-toolbar.png') });
  await page.evaluate(async () => {
    const clip = document.querySelector('.clip');
    const cr = clip.getBoundingClientRect();
    clip.dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, cancelable: true, clientX: Math.round(cr.left + cr.width / 2), clientY: Math.round(cr.top + cr.height / 2), button: 2 }));
    await new Promise(r => setTimeout(r, 450));
  });
  await page.screenshot({ path: path.join(SHOTS, 'clip-menu.png') });
  await page.evaluate(async () => {
    try { hideCM() } catch (e) { }
    const lane = document.querySelector('#lanes .lane');
    const lr = lane.getBoundingClientRect();
    lane.dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, cancelable: true, clientX: Math.round(lr.left + lr.width * 0.9), clientY: Math.round(lr.top + 10), button: 2 }));
    await new Promise(r => setTimeout(r, 450));
  });
  await page.screenshot({ path: path.join(SHOTS, 'empty-menu.png') });
}

await page.close();
await ctx.close();
await browser.close();
srv.close();
console.log('');
console.log(bad ? `✖ فشل ${bad} فحص` : '✔ كل الفحوصات عدّت');
process.exit(bad ? 1 : 0);
