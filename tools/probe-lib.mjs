#!/usr/bin/env node
/* probe2.mjs — تصوير الواجهة بالإنجليزي + فحص التداخل جوه المكتبة */
import fs from 'fs'; import path from 'path'; import http from 'http';
import { sendFile } from '/workspace/ui17/tools/serve-range.mjs';

const args = process.argv.slice(2);
const opt = (k, d) => { const i = args.indexOf('--' + k); return i >= 0 ? args[i + 1] : d; };
const ROOT = opt('root', '/workspace/ui17/app');
const OUT = opt('outdir', '/workspace/shots2');
const PORT = +opt('port', 8944);
const W = +opt('w', 1600), H = +opt('h', 900);
const TAG = opt('tag', 'p');
const LANG = opt('lang', 'en');
const TAB = opt('tab', 'media');
fs.mkdirSync(OUT, { recursive: true });

const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.ttf': 'font/ttf', '.otf': 'font/otf', '.mp4': 'video/mp4', '.webm': 'video/webm', '.wasm': 'application/wasm', '.mp3': 'audio/mpeg', '.wav': 'audio/wav' };
const srv = await new Promise(res => { const s = http.createServer((q, r) => { let p = decodeURIComponent(q.url.split('?')[0]); if (p === '/') p = '/index.html'; sendFile(q, r, path.join(ROOT, p), MIME); }); s.listen(PORT, '127.0.0.1', () => res(s)); });

const puppeteer = (await import('puppeteer-core')).default;
const browser = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', args: ['--no-sandbox', '--disable-dev-shm-usage', '--enable-unsafe-swiftshader', '--autoplay-policy=no-user-gesture-required'] });
const page = await browser.newPage();
await page.setViewport({ width: W, height: H });
const errs = [];
page.on('pageerror', e => errs.push('PAGEERR ' + String(e).slice(0, 200)));
page.on('console', m => { if (m.type() === 'error') errs.push('CONSOLE ' + m.text().slice(0, 160)); });
await page.evaluateOnNewDocument((lang) => {
  try {
    localStorage.setItem('goby.lang', lang);
    const s = JSON.parse(localStorage.getItem('goby.ui16.settings') || '{}'); s.lang = lang; localStorage.setItem('goby.ui16.settings', JSON.stringify(s));
  } catch (e) {}
}, LANG);
await page.goto(`http://127.0.0.1:${PORT}/index.html`, { waitUntil: 'load', timeout: 180000 });
await page.waitForFunction('window.S && window.S.clips', { timeout: 180000 });
await new Promise(r => setTimeout(r, 2500));

/* افتح تاب الميديا */
await page.evaluate(async (tab) => {
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  const b = document.querySelector('#uiTabs .u-tab[data-t="' + tab + '"]') || document.querySelector('#tabs button[data-t="' + tab + '"]');
  if (b) { b.click(); await sleep(700); }
}, TAB);
await new Promise(r => setTimeout(r, 1200));

const data = await page.evaluate(() => {
  const R = el => { const r = el.getBoundingClientRect(); return [Math.round(r.left), Math.round(r.top), Math.round(r.width), Math.round(r.height)]; };
  const D = el => { const cs = getComputedStyle(el);
    return { tag: el.tagName, id: el.id, cls: (el.className || '').toString().slice(0, 40), txt: (el.textContent || '').trim().replace(/\s+/g, ' ').slice(0, 46),
      r: R(el), pos: cs.position, z: cs.zIndex, disp: cs.display, ov: cs.overflowY, h: el.scrollHeight, ch: el.clientHeight, st: el.scrollTop }; };
  const lib = document.getElementById('lib');
  const cats = document.getElementById('uiCats');
  const tabsRow = document.getElementById('uiTabs');
  const ml = document.getElementById('medialib');
  const grid = document.getElementById('grid');
  const out = { view: [innerWidth, innerHeight], lib: lib && D(lib), cats: cats && D(cats), tabsRow: tabsRow && D(tabsRow), medialib: ml && D(ml), grid: grid && D(grid), lang: document.documentElement.lang, dir: document.documentElement.dir };
  out.catItems = cats ? [...cats.children].map(D) : [];
  out.tabItems = tabsRow ? [...tabsRow.children].map(D) : [];
  out.mlKids = ml ? [...ml.querySelectorAll('*')].slice(0, 40).map(D) : [];
  out.gridKids = grid ? [...grid.children].slice(0, 6).map(D) : [];
  /* تداخل: كل عناصر #lib الظاهرة، أزواج مش أب/ابن */
  const all = lib ? [...lib.querySelectorAll('*')].filter(e => { const cs = getComputedStyle(e); const r = e.getBoundingClientRect();
    return cs.display !== 'none' && cs.visibility !== 'hidden' && r.width > 3 && r.height > 3 && +cs.opacity > 0.05; }) : [];
  const ov = [];
  for (let i = 0; i < all.length; i++) for (let j = i + 1; j < all.length; j++) {
    const a = all[i], b = all[j];
    if (a.contains(b) || b.contains(a)) continue;
    const ra = a.getBoundingClientRect(), rb = b.getBoundingClientRect();
    const ox = Math.min(ra.right, rb.right) - Math.max(ra.left, rb.left);
    const oy = Math.min(ra.bottom, rb.bottom) - Math.max(ra.top, rb.top);
    if (ox > 2 && oy > 2) ov.push({ a: D(a), b: D(b), ox: Math.round(ox), oy: Math.round(oy) });
  }
  out.overlaps = ov.slice(0, 30); out.overlapCount = ov.length;
  /* أي عنصر بيطلع بره #lib أو #uiCats */
  out.spill = [];
  [['#lib', lib], ['#uiCats', cats], ['#medialib', ml], ['#grid', grid]].forEach(([sel, p]) => {
    if (!p) return; const pr = p.getBoundingClientRect();
    [...p.querySelectorAll('*')].forEach(e => { const cs = getComputedStyle(e); if (cs.display === 'none' || cs.visibility === 'hidden') return;
      const r = e.getBoundingClientRect(); if (r.width < 2 || r.height < 2) return;
      if (r.right > pr.right + 2 || r.left < pr.left - 2 || r.bottom > pr.bottom + 2 || r.top < pr.top - 2) {
        if (out.spill.length < 30) out.spill.push({ p: sel, el: D(e), pbox: [Math.round(pr.left), Math.round(pr.top), Math.round(pr.width), Math.round(pr.height)] });
      } });
  });
  /* اللي مرسوم فعلاً فوق مركز أول عنصر تصنيف */
  if (cats && cats.children[0]) { const r = cats.children[0].getBoundingClientRect();
    const hit = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
    out.probeCat0 = hit ? D(hit) : null; }
  try { out.audit = window.__ui16audit && window.__ui16audit(); } catch (e) { out.audit = String(e); }
  return out;
});

await page.screenshot({ path: path.join(OUT, TAG + '-full.png') });
for (const [name, sel] of [['lib', '#lib'], ['cats', '#uiCats'], ['ml', '#medialib']]) {
  const h = await page.$(sel); if (h) await h.screenshot({ path: path.join(OUT, TAG + '-' + name + '.png') }).catch(() => {});
}
fs.writeFileSync(path.join(OUT, TAG + '.json'), JSON.stringify({ data, errs: errs.slice(-10) }, null, 1));
console.log(JSON.stringify({ tag: TAG, view: data.view, overlaps: data.overlapCount, spill: data.spill.length, errs: errs.slice(-4) }));
await browser.close(); srv.close();
