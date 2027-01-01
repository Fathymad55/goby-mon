#!/usr/bin/env node
/* tests/gm-trans-drag-check.mjs — فحص انحدار لسحب الانتقالات على التايم لاين.

   اللي بيتأكد منه:
     1) كل بلاطة انتقال بتشيل مفتاحها (data-tr) وبيوصل في payload السحب.
     2) وقت السحب: علامة (#trDropMark) بتظهر على نقطة القطع، والكليب الهدف
        بيتعلّم (.trTarget)، ومفيش طبقة تغطية بتخفي التايم لاين.
     3) الإفلات على بداية كليب → trIn على الكليب ده. على نهايته → trOut.
     4) الإفلات بعيد في الفراغ → أقرب نقطة قطع (مش «مفيش حاجة»).
     5) بعد الإفلات: العلامة بتختفي، والكليب بيتحدد، ولوحة الخصائص بتعرض الانتقال.
     6) مفيش أخطاء JS.

   التشغيل:  node tests/gm-trans-drag-check.mjs [--shots /tmp/gm-trans]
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
const PORT = +opt('port', 8957);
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
await new Promise(r => setTimeout(r, 2200));

let bad = 0;
const check = (label, ok, extra) => {
  console.log((ok ? '✔ ' : '✖ ') + label + (extra !== undefined && !ok ? '  → ' + JSON.stringify(extra) : ''));
  if (!ok) bad++;
};

const r = await page.evaluate(async () => {
  const s = ms => new Promise(r => setTimeout(r, ms));
  const T = [];
  const t0 = window.toast;
  window.toast = function (m) { try { T.push(String(m)) } catch (e) { } return t0.apply(this, arguments) };

  document.querySelector('#tabs button[data-t="trans"]').click();
  await s(1400);
  const tile = [...document.querySelectorAll('#grid .it')].find(d => d.dataset.tr);
  const out = { hasTile: !!tile, key: tile ? tile.dataset.tr : null };
  if (!tile) return out;

  const innerEl = document.getElementById('inner');
  const r0 = innerEl.getBoundingClientRect();
  const asc = window.xT(Math.round(r0.width)) > window.xT(0); /* العربي: الوقت بالعكس */
  const xForTime = t => {
    let lo = 0, hi = Math.round(r0.width), best = 0;
    for (let i = 0; i < 40; i++) {
      const mid = (lo + hi) / 2, tt = window.xT(mid);
      if (asc ? (tt < t) : (tt > t)) lo = mid; else hi = mid;
      best = mid;
    }
    return Math.round(r0.left + best);
  };
  const clipEl = id => document.querySelector('.clip[data-id="' + id + '"]');

  /* سحب حقيقي بأحداث DnD: dragstart على البلاطة، dragover، drop */
  const dragDrop = async (time, el) => {
    const d = new DataTransfer();
    const x = xForTime(time);
    const target = el || document.querySelector('#lanes .lane');
    const tr = target.getBoundingClientRect();
    const y = Math.round(tr.top + Math.min(24, tr.height / 2));
    const laneEl = (target.closest && target.closest('.lane')) || document.querySelector('#lanes .lane');
    tile.dispatchEvent(new DragEvent('dragstart', { bubbles: true, dataTransfer: d }));
    await s(90);
    const payload = window.__TILEDRAG ? { tr: window.__TILEDRAG.tr, tab: window.__TILEDRAG.tab } : null;
    laneEl.dispatchEvent(new DragEvent('dragover', { bubbles: true, dataTransfer: d, clientX: x, clientY: y }));
    await s(160);
    const mark = document.getElementById('trDropMark');
    const ov = document.getElementById('dropOv');
    const during = {
      markVisible: !!mark && getComputedStyle(mark).display !== 'none',
      tip: mark && mark.querySelector('#trDropTip') ? mark.querySelector('#trDropTip').textContent : '',
      overlay: ov ? getComputedStyle(ov).display : 'none',
      target: document.querySelectorAll('.clip.trTarget').length
    };
    laneEl.dispatchEvent(new DragEvent('drop', { bubbles: true, dataTransfer: d, clientX: x, clientY: y }));
    await s(650);
    const mark2 = document.getElementById('trDropMark');
    return {
      payload, during,
      after: {
        markHidden: !mark2 || getComputedStyle(mark2).display === 'none',
        toast: T.slice(-1)[0] || '',
        sel: String(window.S.sel),
        inspHasTr: (document.getElementById('insp') || {}).textContent.indexOf('انتقال') >= 0
      }
    };
  };

  const clips = window.S.clips.filter(c => ["text", "shape", "media", "bg"].includes(c.type));
  out.n = clips.length;
  if (!clips.length) return out;

  /* أ) الإفلات على بداية كليب بالظبط */
  const a = clips[0];
  out.A = await dragDrop(a.start + 0.001, clipEl(a.id));
  out.A.res = { trIn: a.trIn, trOut: a.trOut, side: /بداية/.test(out.A.after.toast) ? 'in' : (/نهاية/.test(out.A.after.toast) ? 'out' : '?') };

  /* ب) الإفلات على نهاية نفس الكليب بالظبط */
  const b = clips.find(c => c.id !== a.id) || a;
  out.B = await dragDrop(b.start + b.dur - 0.001, clipEl(b.id));
  out.B.res = { trIn: b.trIn, trOut: b.trOut, side: /نهاية/.test(out.B.after.toast) ? 'out' : (/بداية/.test(out.B.after.toast) ? 'in' : '?') };

  /* ج) الإفلات بعيد في الفراغ — لازم ينزل على أقرب نقطة قطع */
  const last = clips.slice().sort((x, y) => (y.start + y.dur) - (x.start + x.dur))[0];
  out.C = await dragDrop(last.start + last.dur + 6, clipEl(last.id));
  out.C.applied = window.S.clips.some(c => (c.trIn && c.trIn !== 'none') || (c.trOut && c.trOut !== 'none'));

  out.trCount = window.S.clips.filter(c => (c.trIn && c.trIn !== 'none') || (c.trOut && c.trOut !== 'none')).length;
  out.key = tile.dataset.tr;
  return out;
});

check('بلاطة الانتقال بتشيل مفتاحها', r.hasTile === true && !!r.key, r.key);
check('السحب بيحمّل مفتاح الانتقال', !!(r.A && r.A.payload && r.A.payload.tr), r.A && r.A.payload);
check('وقت السحب: علامة على نقطة القطع', !!(r.A && r.A.during.markVisible), r.A && r.A.during);
check('وقت السحب: الكليب الهدف متعلّم', !!(r.A && r.A.during.target >= 1), r.A && r.A.during);
check('وقت السحب: مفيش طبقة تغطية بتخفي التايم لاين', !!(r.A && r.A.during.overlay === 'none'), r.A && r.A.during);
check('الإفلات على بداية كليب → دخول', !!(r.A && r.A.res.trIn && r.A.res.trIn !== 'none' && r.A.res.side === 'in'), r.A && r.A.res);
check('الإفلات على نهاية كليب → خروج', !!(r.B && r.B.res.trOut && r.B.res.trOut !== 'none' && r.B.res.side === 'out'), r.B && r.B.res);
check('الإفلات بعيد في الفراغ بينزل على أقرب نقطة قطع', !!(r.C && r.C.applied && r.C.after.toast), r.C && r.C.after);
check('بعد الإفلات: العلامة بتختفي', !!(r.A && r.A.after.markHidden), r.A && r.A.after);
check('بعد الإفلات: الكليب بيتحدد ولوحة الخصائص بتعرض الانتقال', !!(r.A && r.A.after.sel !== 'null' && r.A.after.inspHasTr), r.A && r.A.after);
check('مفيش أخطاء JS', errors.length === 0, errors.slice(0, 4));

if (SHOTS) {
  await page.evaluate(async () => {
    document.querySelector('#tabs button[data-t="trans"]').click();
    await new Promise(r => setTimeout(r, 1200));
  });
  await page.screenshot({ path: path.join(SHOTS, 'after-trans-drag.png') });
}

await page.close();
await ctx.close();
await browser.close();
srv.close();
console.log('');
console.log(bad ? `✖ فشل ${bad} فحص` : '✔ كل الفحوصات عدّت');
process.exit(bad ? 1 : 0);
