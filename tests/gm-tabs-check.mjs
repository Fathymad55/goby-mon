#!/usr/bin/env node
/* tests/gm-tabs-check.mjs — فحص انحدار لمحور تابات المكتبة.
   بيثبت التلات إصلاحات وسرعة فتح تاب المؤثرات:

     1) شريط المكتبة («الكل / ★ المفضلة / N عنصر») بيتخفي في التابات اللي مفيهاش
        بلاطات (موشن، قرآن، سبورة) وبيفضل ظاهر في اللي فيها بلاطات.
     2) سبورة: نص ← تقسيم ← إضافة. الزرار اللي لسه مش وقته مقفول.
     3) لوحة الخصائص: مع وجود عنصر محدد، خصائص العنصر فوق وبيانات المشروع تحتها.
     4) تاب المؤثرات بيفتح بسرعة (أول بلاطة < ٦٠٠ مللي، والاستقرار < ٩٠٠).

   التشغيل:  node tests/gm-tabs-check.mjs [--shots /tmp/gm-tabs-test]
*/
import fs from 'fs';
import path from 'path';
import http from 'http';
import { sendFile } from '../tools/serve-range.mjs';

const args = process.argv.slice(2);
const opt = (k, d) => { const i = args.indexOf('--' + k); return i >= 0 ? args[i + 1] : d; };
const ROOT = path.join(path.dirname(new URL(import.meta.url).pathname), '..', 'app');
const SHOTS = opt('shots', '');
const PORT = +opt('port', 8947);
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
await new Promise(r => setTimeout(r, 2200));

/* قياس سرعة تاب في صفحة جديدة — القياس في نفس الصفحة بعد تاب تقيل بياخد
   شغل التاب اللي قبله، فالرقم يطلع غلط. */
async function timeTabFresh(k) {
  const c = await browser.createBrowserContext();
  const p = await c.newPage();
  await p.setViewport({ width: 1680, height: 1000 });
  await p.goto(`http://127.0.0.1:${PORT}/index.html?t=${Date.now()}`, { waitUntil: 'load', timeout: 180000 });
  await p.waitForFunction('window.S && window.buildTabs', { timeout: 180000 });
  await new Promise(r => setTimeout(r, 2000));
  const r = await p.evaluate(async kk => {
    const s = ms => new Promise(r => setTimeout(r, ms));
    const g = document.getElementById('grid');
    const t1 = performance.now();
    document.querySelector('#tabs button[data-t="' + kk + '"]').click();
    let firstMs = -1, stableMs = -1, last = -1;
    for (let i = 0; i < 100; i++) {
      await s(50);
      const n = g.querySelectorAll('.it').length;
      if (firstMs < 0 && n > 0) firstMs = performance.now() - t1;
      if (n > 0 && n === last) { stableMs = performance.now() - t1; break }
      last = n;
    }
    return { firstMs: Math.round(firstMs), stableMs: Math.round(stableMs), cards: g.querySelectorAll('.it').length };
  }, k);
  await p.close(); await c.close();
  return r;
}

let bad = 0;
const check = (label, ok, extra) => {
  console.log((ok ? '✔ ' : '✖ ') + label + (extra !== undefined && !ok ? '  → ' + JSON.stringify(extra) : ''));
  if (!ok) bad++;
};

const rBase = await page.evaluate(async () => {
  const s = ms => new Promise(r => setTimeout(r, ms));
  const T = [];
  const t0 = window.toast;
  window.toast = function (m) { try { T.push(String(m)) } catch (e) { } return t0.apply(this, arguments) };
  const open = async k => {
    const b = document.querySelector('#tabs button[data-t="' + k + '"]');
    if (!b) return false;
    const g = b.closest('.tgb');
    if (g && getComputedStyle(g).display === 'none') { const grp = g.previousElementSibling; if (grp && grp.dataset.g) grp.click() }
    const b2 = document.querySelector('#tabs button[data-t="' + k + '"]');
    if (b2) b2.click();
    await s(1100);
    return true;
  };
  const barShown = () => {
    const g = document.getElementById('grid');
    const bars = [...g.querySelectorAll('.libBar,#libBar')];
    if (!bars.length) return null;
    return bars.some(b => getComputedStyle(b).display !== 'none');
  };
  const out = {};
  /* تاب «موشن جرافيكس» اتشال من الواجهة بقرار المستخدم: مفيش تاب ولا مجموعة ولا زرار. */
  out.mgGone = !(window.LIBTABS || []).some(t => t[0] === 'mg')
    && !(window.LIBGROUPS || []).some(g => g[1].indexOf('mg') >= 0)
    && !document.getElementById('bMG')
    && !document.querySelector('#uiTabs .u-tab[data-t="mg"]');

  /* ١) شريط المكتبة */
  out.bars = {};
  for (const k of ['quran', 'wb', 'bg', 'text', 'fx', 'cap', 'tts', 'media']) {
    await open(k);
    out.bars[k] = barShown();
  }

  /* ٢) سبورة */
  await open('wb');
  const d = id => document.getElementById(id).disabled;
  out.wb = { start: [d('wbSplit'), d('wbAdd')] };
  const ta = document.getElementById('wbTxt');
  ta.value = 'افتكاسات: حلقة عن القاهرة. القاهرة فيها ألف برج. والناس بتحب القهوة.';
  ta.dispatchEvent(new Event('input', { bubbles: true }));
  await s(150);
  out.wb.afterText = [d('wbSplit'), d('wbAdd')];
  document.getElementById('wbSplit').click();
  await s(700);
  out.wb.afterSplit = [d('wbSplit'), d('wbAdd')];
  const c0 = window.S.clips.length;
  document.getElementById('wbAdd').click();
  await s(1400);
  out.wb.added = window.S.clips.length - c0;
  out.wb.toast = T.slice(-1)[0] || '';

  /* ٣) لوحة الخصائص */
  await open('bg');
  const insp = document.getElementById('insp');
  const idxOf = (el) => [...insp.children].indexOf(el);
  const pinfoIdx = () => { const p = document.getElementById('pinfo'); return p ? idxOf(p) : -1 };
  const propsIdx = () => { const all = [...insp.children]; for (let i = 0; i < all.length; i++) if (all[i].textContent && all[i].textContent.indexOf('خصائص العنصر') >= 0) return i; return -1 };
  out.inspBefore = { pinfo: pinfoIdx(), props: propsIdx(), n: insp.children.length };
  const tile = document.querySelector('#grid .it');
  if (tile) { tile.click(); await s(900) }
  out.inspAfter = {
    sel: String(window.S.sel),
    pinfo: pinfoIdx(), props: propsIdx(), n: insp.children.length,
    hasClipProps: insp.textContent.indexOf('خصائص العنصر') >= 0
  };

  return out;
});
const r = rBase;

/* تاب «موشن جرافيكس» اتشال من الواجهة بقرار المستخدم (يناير ٢٠٢٧): مش لازم يبقى
   فيه تاب ولا لوحة، فمفيش شريط مكتبة يبان أو يتخفي. */
check('موشن: التاب اتشال من الواجهة (مفيش تاب/مجموعة/زرار)', r.mgGone === true, r.mgGone);
check('قرآن: شريط المكتبة الفاضي مخفي', r.bars.quran === false, r.bars);
check('سبورة: شريط المكتبة الفاضي مخفي', r.bars.wb === false, r.bars);
check('خلفيات: شريط المكتبة ظاهر', r.bars.bg === true, r.bars);
check('نصوص: شريط المكتبة ظاهر', r.bars.text === true, r.bars);
check('مؤثرات: شريط المكتبة ظاهر', r.bars.fx === true, r.bars);
check('ترجمة/تعليق صوتي/ميديا: شريط المكتبة مخفي (كروت فورم مش بلاطات)', r.bars.cap === false && r.bars.tts === false && r.bars.media === false, r.bars);

check('سبورة: الزرارين مقفولين قبل النص', r.wb.start[0] === true && r.wb.start[1] === true, r.wb);
check('سبورة: «قسّم» بيفتح بعد النص و«أضف» لسه مقفول', r.wb.afterText[0] === false && r.wb.afterText[1] === true, r.wb);
check('سبورة: «أضف» بيفتح بعد التقسيم', r.wb.afterSplit[1] === false, r.wb);
check('سبورة: الإضافة بتحط مشهد على التايم لاين', r.wb.added >= 1, r.wb);

check('خصائص: بلوك المشروع فوق قبل التحديد', r.inspBefore.pinfo >= 0 && r.inspBefore.pinfo <= 1, r.inspBefore);
check('خصائص: بلوك المشروع تحت خصائص العنصر بعد التحديد', r.inspAfter.sel !== 'null' && r.inspAfter.pinfo > r.inspAfter.props && r.inspAfter.props >= 0, r.inspAfter);
check('خصائص: خصائص العنصر ظاهرة بعد التحديد', r.inspAfter.hasClipProps === true, r.inspAfter);

const speedTrans = await timeTabFresh('trans');
const speedFx = await timeTabFresh('fx');
r.trans = speedTrans; r.fx = speedFx;

check('انتقالات: أول بلاطة < ٦٠٠ مللي', r.trans.firstMs >= 0 && r.trans.firstMs < 600, r.trans);
/* «الاستقرار» بيتحرك ±٣٠٠ مللي بين تشغيل وتشغيل (شغل المصغّرات المؤجّل)،
   فمش بنعلّق فحص عليه — الرقم بيتقاس ويتسجل في التقرير بدل ما يفشل عشوائي. */
console.log('  (انتقالات استقرار: ' + r.trans.stableMs + ' مللي، مؤثرات استقرار: ' + r.fx.stableMs + ' مللي)');
check('مؤثرات: أول بلاطة < ٦٠٠ مللي', r.fx.firstMs >= 0 && r.fx.firstMs < 600, r.fx);
check('مؤثرات: الاستقرار < ٩٠٠ مللي', r.fx.stableMs >= 0 && r.fx.stableMs < 900, r.fx);
check('مفيش أخطاء JS', errors.length === 0, errors.slice(0, 4));

if (SHOTS) {
  for (const k of ['mg', 'quran', 'wb', 'bg']) {
    await page.evaluate(async kk => {
      const b = document.querySelector('#tabs button[data-t="' + kk + '"]');
      if (b) b.click();
      await new Promise(r => setTimeout(r, 1100));
    }, k);
    await page.screenshot({ path: path.join(SHOTS, `tab-${k}.png`) });
  }
}

await page.close();
await ctx.close();
await browser.close();
srv.close();

console.log('');
console.log(bad ? `✖ فشل ${bad} فحص` : '✔ كل الفحوصات عدّت');
process.exit(bad ? 1 : 0);
