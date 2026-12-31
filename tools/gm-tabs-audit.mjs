#!/usr/bin/env node
/* tools/gm-tabs-audit.mjs — مراجعة تابات المكتبة واحدة واحدة (نسخة معزولة).
   كل تاب بيتفتح في تحميل صفحة جديد، عشان بناء شبكة تاب ميسرقش من اللي بعده.

   node tools/gm-tabs-audit.mjs --outdir /tmp/gm-tabs [--only bg,text] [--maxctl 40]
   النتيجة: <outdir>/tab-<k>.json + <outdir>/tab-<k>.png
*/
import fs from 'fs';
import path from 'path';
import http from 'http';
import { sendFile } from './serve-range.mjs';

const args = process.argv.slice(2);
const opt = (k, d) => { const i = args.indexOf('--' + k); return i >= 0 ? args[i + 1] : d; };
const ROOT = path.join(path.dirname(new URL(import.meta.url).pathname), '..', 'app');
const OUT = opt('outdir', '/tmp/gm-tabs');
const PORT = +opt('port', 8931);
const MAXCTL = +opt('maxctl', 40);
fs.mkdirSync(OUT, { recursive: true });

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
  args: ['--no-sandbox', '--disable-dev-shm-usage', '--enable-unsafe-swiftshader', '--autoplay-policy=no-user-gesture-required']
});

let errors = [];
const sleep = ms => new Promise(r => setTimeout(r, ms));

async function freshPage() {
  /* سياق منفصل لكل تاب: مفضلة/بحث/تاب محفوظين في التخزين المحلي كانوا بيسرّبوا
     حالة تاب للي بعده، فالتاب اللي بعده يبان فاضي */
  const ctx = await browser.createBrowserContext();
  const page = await ctx.newPage();
  await page.setViewport({ width: 1680, height: 1000 });
  errors = [];
  page.on('pageerror', e => errors.push(String(e).slice(0, 240)));
  page.on('console', m => { if (m.type() === 'error') errors.push('console: ' + m.text().slice(0, 180)); });
  page.on('filechooser', fc => { try { fc.cancel(); } catch (e) { } });
  await page.goto(`http://127.0.0.1:${PORT}/index.html?a=${Date.now()}`, { waitUntil: 'load', timeout: 180000 });
  await page.waitForFunction('window.S && window.S.clips && window.buildTabs', { timeout: 180000 });
  await sleep(2200);
  await page.evaluate(() => {
    window.__TOASTS = [];
    const t = window.toast;
    window.toast = function (m) { try { window.__TOASTS.push(String(m)) } catch (e) { } return t.apply(this, arguments) };
    window.__FC = 0;
    const _ic = HTMLInputElement.prototype.click;
    HTMLInputElement.prototype.click = function () { if (this.type === 'file') { window.__FC++; return; } return _ic.apply(this, arguments) };
    window.__openTab = function (k) {
      const b = document.querySelector('#tabs button[data-t="' + k + '"]');
      if (!b) return false;
      const g = b.closest('.tgb');
      if (g && getComputedStyle(g).display === 'none') { const grp = g.previousElementSibling; if (grp && grp.dataset.g) grp.click(); }
      const b2 = document.querySelector('#tabs button[data-t="' + k + '"]');
      if (!b2) return false;
      b2.click();
      return true;
    };
    window.__probe = function () {
      const g = document.getElementById('grid');
      const insp = document.getElementById('insp');
      const S = window.S || {};
      const sel = S.sel == null ? '' : String(S.sel);
      let selJson = '';
      try { const c = (S.clips || []).find(x => String(x.id) === sel); selJson = c ? JSON.stringify(c) : ''; } catch (e) { }
      return {
        clips: (S.clips || []).length,
        kinds: (S.clips || []).map(c => c.kind).join('|'),
        sel, selJson,
        gridN: g ? g.querySelectorAll('*').length : 0,
        gridTxt: g ? g.textContent.replace(/\s+/g, ' ').trim().slice(0, 160) : '',
        inspTxt: insp ? insp.textContent.replace(/\s+/g, ' ').trim().slice(0, 140) : '',
        toasts: (window.__TOASTS || []).length,
        lastToast: (window.__TOASTS || []).slice(-1)[0] || '',
        overlays: document.querySelectorAll('.modal,dialog[open],#gmCM,.gm-pop').length
      };
    };
  });
  page.__ctx = ctx;
  return page;
}

async function closePage(page) { try { await page.close(); await page.__ctx.close(); } catch (e) { } }

const first = await freshPage();
const tabs = await first.evaluate(() => [...document.querySelectorAll('#tabs button[data-t]')].map(b => ({ t: b.dataset.t, label: b.textContent.trim() })));
await closePage(first);

const only = (opt('only', '') || '').split(',').filter(Boolean);
const list = only.length ? tabs.filter(b => only.includes(b.t)) : tabs;
console.log('tabs:', tabs.length, '| auditing:', list.map(x => x.t).join(','));

const SKIP_TEXT = /تصدير|export|حذف الكل|مسح الكل|إعادة تعيين|reset|تنزيل|download|تحديث البرنامج|إغلاق البرنامج|حذف المشروع/i;

for (const tb of list) {
  const page = await freshPage();
  const ok = await page.evaluate(k => window.__openTab(k), tb.t);
  if (!ok) { console.log('!! missing', tb.t); await closePage(page); continue; }
  /* نستنى كروت التاب تبان وتستقر */
  const settle = async () => {
    let lastN = -1;
    for (let i = 0; i < 20; i++) {
      const n = await page.evaluate(() => document.querySelectorAll('#grid .it').length);
      if (n > 0 && n === lastN) return n;
      lastN = n;
      await sleep(400);
    }
    return lastN;
  };
  let nCards = await settle();
  if (nCards <= 0) { /* دوسة تانية — أحيانًا بناء التاب بييجي قبل ما موديوله يخلص تحميل */
    await page.evaluate(k => window.__openTab(k), tb.t);
    nCards = await settle();
  }
  await sleep(500);
  const shot = path.join(OUT, `tab-${tb.t}.png`);
  await page.screenshot({ path: shot });

  if (opt('shots-only', '') !== '' || args.includes('--shots-only')) {
    fs.writeFileSync(path.join(OUT, `tab-${tb.t}.json`), JSON.stringify({ ...tb, shot, cards: nCards }, null, 1));
    console.log(`${tb.t} (${tb.label}): cards=${nCards} shot=${shot}`);
    await closePage(page);
    continue;
  }
  const res = await page.evaluate(async (maxCtl, skipSrc) => {
    const SKIP = new RegExp(skipSrc, 'i');
    const sleep = ms => new Promise(r => setTimeout(r, ms));
    const vis = el => { const r = el.getBoundingClientRect(); const s = getComputedStyle(el); return r.width > 1 && r.height > 1 && s.visibility !== 'hidden' && s.display !== 'none'; };
    const txt = el => (el.textContent || el.value || el.placeholder || '').replace(/\s+/g, ' ').trim().slice(0, 46);
    const desc = el => `${el.tagName.toLowerCase()}${el.id ? '#' + el.id : ''}${el.className && typeof el.className === 'string' ? '.' + el.className.split(/\s+/).slice(0, 2).join('.') : ''} "${txt(el)}"`;
    const grid = document.getElementById('grid');
    const out = {
      tab: window.tab,
      dbg: { its: grid ? grid.querySelectorAll('.it').length : -1, gp: document.body.className, rect: grid ? Math.round(grid.getBoundingClientRect().width) : -1, disp: grid ? getComputedStyle(grid).display : '', bar: (document.querySelector('#gridBar b') || {}).textContent || '' },
      cards: grid ? [...grid.querySelectorAll('.it')].filter(vis).length : 0, controls: [], cardsTested: []
    };

    /* ١) كروت المكتبة */
    const cards = grid ? [...grid.querySelectorAll('.it')].filter(vis) : [];
    const pick = [0, Math.floor(cards.length / 2), cards.length - 1].filter((v, i, a) => v >= 0 && a.indexOf(v) === i);
    for (const idx of pick) {
      const c = cards[idx];
      if (!c) continue;
      const b = window.__probe(); const fcB = window.__FC;
      const label = txt(c);
      try { c.click(); } catch (e) { out.cardsTested.push({ idx, label, error: String(e).slice(0, 120) }); continue; }
      await sleep(450);
      const a = window.__probe();
      out.cardsTested.push({
        idx, label, clips: a.clips - b.clips,
        addedKind: a.kinds.length > b.kinds.length ? a.kinds.slice(b.kinds.length + 1) : '',
        selChanged: a.sel !== b.sel,
        toast: a.toasts > b.toasts ? a.lastToast : '',
        gridChanged: a.gridN !== b.gridN, inspChanged: a.inspTxt !== b.inspTxt,
        verdict: (a.clips !== b.clips) ? 'أضاف عنصر' : (window.__FC > fcB) ? 'يفتح اختيار ملف' : (a.gridN !== b.gridN || a.toasts > b.toasts) ? 'غيّر المكتبة' : 'ميت'
      });
    }

    /* ٢) أدوات المكتبة المشتركة + أدوات التاب */
    const sel = [];
    ['#libQ', '#libFav', '#libRec', '#libPre', '#libMore'].forEach(s => { const e = document.querySelector(s); if (e && vis(e)) sel.push(e) });
    [...document.querySelectorAll('#grid .lb-chip,#grid .libTab')].filter(vis).forEach(e => sel.push(e));
    const star = document.querySelector('#grid .lb-star'); if (star && vis(star)) sel.push(star);
    const panel = [...document.querySelectorAll('#grid button,#grid input,#grid select,#grid textarea')]
      .filter(e => vis(e) && !e.closest('.it') && !sel.includes(e) && e.type !== 'file');
    panel.slice(0, maxCtl).forEach(e => sel.push(e));

    for (const el of sel) {
      if (!el.isConnected) continue;
      const label = desc(el);
      if (SKIP.test(txt(el))) { out.controls.push({ label, skipped: 'خطير' }); continue; }
      const b = window.__probe(); const fcB = window.__FC;
      let err = '';
      try {
        if (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA') {
          const type = (el.type || '').toLowerCase();
          if (type === 'range' || type === 'number') { const old = +el.value || 0; el.value = String(type === 'range' ? (old >= 50 ? 20 : 80) : (old || 1) + 1) }
          else if (type === 'checkbox' || type === 'radio') el.click();
          else if (type === 'color') el.value = '#ff3366';
          else el.value = /بحث|search/i.test(el.placeholder || '') ? 'عنوان' : 'تجربة';
          el.dispatchEvent(new Event('input', { bubbles: true }));
          el.dispatchEvent(new Event('change', { bubbles: true }));
        } else if (el.tagName === 'SELECT') {
          if (el.options.length > 1) { el.selectedIndex = (el.selectedIndex + 1) % el.options.length; el.dispatchEvent(new Event('change', { bubbles: true })) }
          else { out.controls.push({ label, skipped: 'اختيار واحد' }); continue }
        } else el.click();
      } catch (e) { err = String(e).slice(0, 120) }
      await sleep(350);
      const a = window.__probe();
      const changed = [];
      if (a.clips !== b.clips) changed.push('عناصر:' + (a.clips - b.clips));
      if (a.sel !== b.sel) changed.push('تحديد');
      if (a.selJson !== b.selJson) changed.push('العنصر المحدد اتغيّر');
      if (a.gridN !== b.gridN) changed.push('المكتبة');
      if (a.gridTxt !== b.gridTxt) changed.push('نص المكتبة');
      if (a.inspTxt !== b.inspTxt) changed.push('المفتش');
      if (a.overlays !== b.overlays) changed.push('نافذة');
      const toast = a.toasts > b.toasts ? a.lastToast : '';
      if (toast) changed.push('رسالة');
      const pickedFile = window.__FC > fcB;
      out.controls.push({
        label, err, toast, changed, verdict:
          err ? 'كسر' : pickedFile ? 'يفتح اختيار ملف' :
            changed.includes('العنصر المحدد اتغيّر') ? 'بيغيّر العنصر' :
              changed.some(c => c.startsWith('عناصر')) ? 'أضاف عنصر' :
                changed.length ? 'بيعمل حاجة' : 'ميت'
      });
    }
    return out;
  }, MAXCTL, SKIP_TEXT.source);

  res.errors = errors.slice(0, 8);
  fs.writeFileSync(path.join(OUT, `tab-${tb.t}.json`), JSON.stringify({ ...tb, shot, ...res }, null, 1));
  const dead = res.controls.filter(c => c.verdict === 'ميت').length;
  const broke = res.controls.filter(c => c.verdict === 'كسر').length;
  const cardsDead = res.cardsTested.filter(c => c.verdict === 'ميت').length;
  console.log(`${tb.t} (${tb.label}): cards=${res.cards} deadCards=${cardsDead} ctrls=${res.controls.length} dead=${dead} broke=${broke} errs=${res.errors.length}`);
  await closePage(page);
}

await browser.close();
srv.close();
console.log('done');
