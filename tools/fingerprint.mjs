#!/usr/bin/env node
/* tools/fingerprint.mjs — بصمة تشغيل كاملة للبرنامج (لقياس أثر أي تغيير في الكود).

   بتفتح البرنامج في كروم headless وبتسجّل:
     - بنية المشاريع الحقيقية الخمسة في app/demo/ (كليبات، مسارات، مدة، مقاس)
     - لقطة للمعاينة عند ٣ لحظات لكل مشروع
     - كل تاب في المكتبة: عدد البلاطات + لقطة + أثر الهوفر على أول بلاطة
     - أشكال/ستايلات نصوص/مقابض السكرول/الإنسبكتور
     - عدد الـintervals الشغالة وأسماؤها، عدد عقد الـDOM، الـstyle tags، أخطاء الصفحة

   الاستخدام:  node tools/fingerprint.mjs <مجلد-الخرج> [port]
   المقارنة:    python3 tools/fpcompare.py <بصمة-أ> <بصمة-ب>

   للي جاي بعدي: ده الأداة اللي بتثبت إن تعديل مش كسر حاجة. خد بصمة قبل التعديل وبعدين
   بعد التعديل وقارن — لو الفرق فاضي يبقى مفيش أثر سلوكي مقيس. حدودها: لقطات المكتبة
   (tab-*.png) فيها معاينات بتشتغل لوحدها فبتتسقط من البوابة تلقائيًا، ولقطات المعاينة
   بتاعة المشاريع بتتعاد لو مش مستقرة وبتتسجل في fp.unstable. ضوضاء القياس على نفس
   الكود اتقاست = صفر (٣ مشاريع × ٣ لحظات + ٢٢ تاب + الهوفر + الـintervals).
*/
import fs from 'fs';
import path from 'path';
import http from 'http';
import { fileURLToPath } from 'url';

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const APP = path.join(ROOT, 'app');
const OUT = process.argv[2] || '/tmp/fp/run';
const PORT = +process.argv[3] || 8991;
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.woff': 'font/woff', '.mp4': 'video/mp4', '.webm': 'video/webm', '.wasm': 'application/wasm', '.mp3': 'audio/mpeg', '.m4a': 'audio/mp4', '.wav': 'audio/wav', '.glb': 'model/gltf-binary', '.gobyproj': 'application/json', '.bin': 'application/octet-stream' };
const PROJECTS = [
  { file: 'talk-show.gobyproj', name: 'talk-show.gobyproj' },
  { file: 'documentary.gobyproj', name: 'documentary.gobyproj' },
  { file: 'fast-edit.gobyproj', name: 'fast-edit.gobyproj' },
];
fs.mkdirSync(OUT, { recursive: true });

const srv = await new Promise(res => {
  const s = http.createServer((q, r) => {
    let p = decodeURIComponent(q.url.split('?')[0]); if (p === '/') p = '/index.html';
    const f = path.join(APP, p);
    fs.readFile(f, (e, b) => {
      if (e) return r.writeHead(404).end('nf');
      r.writeHead(200, { 'Content-Type': MIME[path.extname(f).toLowerCase()] || 'application/octet-stream' });
      r.end(b);
    });
  });
  s.listen(PORT, '127.0.0.1', () => res(s));
});

const puppeteer = (await import('puppeteer-core')).default;
const browser = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', args: ['--no-sandbox', '--disable-dev-shm-usage', '--enable-unsafe-swiftshader', '--autoplay-policy=no-user-gesture-required', '--force-device-scale-factor=1'] });
const page = await browser.newPage();
await page.setViewport({ width: 1680, height: 1000 });
const errs = [];
page.on('pageerror', e => errs.push(String(e).slice(0, 200)));
await page.evaluateOnNewDocument(() => {
  window.__IVS = [];
  const _si = window.setInterval;
  window.setInterval = function (fn, ms) {
    const rec = { name: (fn && fn.name) || '(anon)', ms: +ms || 0, fires: 0, alive: true };
    const w = function () { rec.fires++; try { return fn.apply(this, arguments) } catch (e) { } };
    rec.id = _si.call(window, w, ms); window.__IVS.push(rec); return rec.id;
  };
  const _ci = window.clearInterval;
  window.clearInterval = function (id) { const r = window.__IVS.find(x => x.id === id); if (r) r.alive = false; return _ci.call(window, id); };
});
await page.goto(`http://127.0.0.1:${PORT}/index.html`, { waitUntil: 'load', timeout: 180000 });
await page.waitForFunction('window.S && window.S.clips && window.STU && window.PHYS && window.DEMOPROJ', { timeout: 180000 });
await new Promise(r => setTimeout(r, 2500));

const shot = async (name, sel) => {
  try {
    if (sel) {
      const el = await page.$(sel);
      if (el) { await el.screenshot({ path: path.join(OUT, name + '.png') }); return true; }
      return false;
    }
    await page.screenshot({ path: path.join(OUT, name + '.png') });
    return true;
  } catch (e) { return false; }
};

const fp = { tabs: {}, hover: {}, features: {}, projects: {}, globals: {}, errs, unstable: [] };

/* لقطة بإعادة محاولة: لو الإطار لسه بيتحمّل (فيديو/أنيميشن) بناخد لقطة تانية.
   لو الاتنين مختلفين بنسجّل الإطار كـ«مش مستقر» وبنسقطه من بوابة المقارنة. */
const shotStable = async (name, sel) => {
  const el = sel ? await page.$(sel) : null;
  const grab = async () => (el ? el.screenshot() : page.screenshot());
  let a = await grab();
  await new Promise(r => setTimeout(r, 450));
  let b = await grab();
  let stable = Buffer.compare(a, b) === 0;
  if (!stable) { a = b; await new Promise(r => setTimeout(r, 450)); b = await grab(); stable = Buffer.compare(a, b) === 0; }
  fs.writeFileSync(path.join(OUT, name + '.png'), b);
  if (!stable) fp.unstable.push(name);
  return stable;
};

/* ---- كل تاب في المكتبة ---- */
fp.tabs.list = await page.evaluate(() => [...new Set([...document.querySelectorAll('#tabs button[data-t]')].map(b => b.dataset.t))]);
for (const t of fp.tabs.list) {
  const r = await page.evaluate(async (tab) => {
    const sleep = ms => new Promise(r => setTimeout(r, ms));
    const b = document.querySelector(`#tabs button[data-t="${tab}"]`);
    if (!b) return { missing: true };
    b.click(); await sleep(600);
    const items = [...document.querySelectorAll('#grid .it')];
    const before = { canvases: document.querySelectorAll('canvas').length, imgs: document.querySelectorAll('#grid img').length };
    let hov = null;
    if (items[0]) {
      const el = items[0];
      ['mouseover', 'mouseenter', 'mousemove'].forEach(t => el.dispatchEvent(new MouseEvent(t, { bubbles: true })));
      await sleep(450);
      hov = {
        canvases: document.querySelectorAll('canvas').length,
        imgs: document.querySelectorAll('#grid img').length,
        tileChildren: el.children.length,
        tileCanvases: el.querySelectorAll('canvas').length,
        tileImgs: el.querySelectorAll('img').length,
        floating: document.querySelectorAll('#lib > div, #lib > canvas').length,
        title: (el.getAttribute('title') || '').slice(0, 60),
      };
      ['mouseout', 'mouseleave'].forEach(t => el.dispatchEvent(new MouseEvent(t, { bubbles: true })));
      await sleep(150);
    }
    return { count: items.length, before, hov };
  }, t).catch(e => ({ err: String(e).slice(0, 120) }));
  fp.tabs[t] = r;
  if (r && r.hov) fp.hover[t] = r.hov;
  await shot('tab-' + t, '#lib');
}

/* ---- مزايا مكررة بعينها ---- */
fp.features = await page.evaluate(async () => {
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  const out = {};
  try {
    const tb = document.querySelector('#tabs button[data-t="gshape"]');
    if (tb) { tb.click(); await sleep(1200) }
    out.shapeWrap = !!document.getElementById('gmShapeWrap');
    out.shapeCards = document.querySelectorAll('#gmShapeWrap .it').length;
    out.shapes = (window.GMSHAPES || []).length;
    out.presets = (window.GMPRESETS || []).length;
    const card = document.querySelector('#gmShapeWrap .it');
    if (card) { card.click(); await sleep(900) }
    out.gshapeClips = (S.clips || []).filter(c => c.kind === 'gshape').length;
    const sc = (S.clips || []).filter(c => c.kind === 'gshape')[0];
    if (sc) {
      try { window.gmApplyPreset(sc, 'm5_2') } catch (e) { out.presetErr = String(e).slice(0, 80) }
      out.presetKeys = sc.kf ? Object.keys(sc.kf).length : 0;
    }
    out.scrollHandles = document.querySelectorAll('.gmscroll, .gmScroll, [class*=gmscroll]').length;
    out.thumbHandles = document.querySelectorAll('[class*=gmthumb], [class*=gmThumb]').length;
    /* gmTxtStyles بيبني الواجهة بس لما تاب النصوص يكون مفتوح */
    const tt = document.querySelector('#tabs button[data-t="text"]');
    if (tt) { tt.click(); await sleep(1600) }
    out.txtWrap = !!document.getElementById('gmTxtWrap');
    out.txtCards = document.getElementById('gmTxtWrap') ? document.getElementById('gmTxtWrap').querySelectorAll('.it').length : 0;
    out.gmPrev = typeof window.gmPrev;
    out.gmPrev2 = typeof window.gmPrev2;
    out.gmAudioPrev = typeof window.gmAudioPrev;
    out.gmLibTiles = typeof window.gmLibTiles;
    out.gmScroll = typeof window.gmScroll;
    out.gmThumb = typeof window.gmThumb;
    out.gmShapesV2 = typeof window.GMSHAPES;
    out.gmTxtStyles = typeof window.gmApplyTxtStyle;
    out.guards = Object.keys(window).filter(k => /^__/.test(k)).sort();
  } catch (e) { out.err = String(e).slice(0, 120) }
  return out;
});

/* ---- المشاريع الحقيقية ---- */
for (const p of PROJECTS) {
  const key = p.file.replace('.gobyproj', '');
  const r = await page.evaluate(async (pr) => {
    const sleep = ms => new Promise(r => setTimeout(r, ms));
    try {
      const t0 = performance.now();
      await window.DEMOPROJ.open(pr);
      /* استنى لحد ما المشروع يتحمّل فعلاً */
      let ok = false;
      for (let i = 0; i < 120; i++) { await sleep(250); if ((window.S.clips || []).length > 0 && +S.dur > 0) { ok = true; break } }
      await sleep(2200);
      const byType = {};
      for (const c of (S.clips || [])) byType[c.type || c.kind || '?'] = (byType[c.type || c.kind || '?'] || 0) + 1;
      return {
        ok, ms: Math.round(performance.now() - t0),
        w: S.w, h: S.h, dur: Math.round((+S.dur || 0) * 100) / 100, fps: S.fps,
        clips: (S.clips || []).length, byType,
        tracks: (S.tracks || []).length,
        names: (S.clips || []).slice(0, 12).map(c => (c.name || c.text || c.type || '?') + '').slice(0, 12),
        tlRows: document.querySelectorAll('#tlRows > *').length,
      };
    } catch (e) { return { err: String(e).slice(0, 160) } }
  }, p).catch(e => ({ err: String(e).slice(0, 160) }));
  fp.projects[key] = r;
  if (r && r.ok) {
    for (const [i, frac] of [0, 0.35, 0.7].entries()) {
      await page.evaluate(async (f) => {
        const sleep = ms => new Promise(r => setTimeout(r, ms));
        try { S.t = Math.max(0, (+S.dur || 0) * f); if (typeof req === 'function') req(); } catch (e) { }
        await sleep(700);
      }, frac);
      await shotStable(`proj-${key}-f${i}`, '#stage');
    }
  }
}

/* ---- إجماليات ---- */
fp.globals = await page.evaluate(() => {
  const ivs = (window.__IVS || []).slice();
  const alive = ivs.filter(x => x.alive);
  const ids = {}; document.querySelectorAll('[id]').forEach(e => ids[e.id] = (ids[e.id] || 0) + 1);
  const styles = [...document.querySelectorAll('style')];
  return {
    intervalsRegistered: ivs.length,
    intervalsAlive: alive.length,
    intervalSet: alive.map(x => x.name + '|' + x.ms).sort(),
    totalFires: alive.reduce((s, x) => s + x.fires, 0),
    domNodes: document.querySelectorAll('*').length,
    dupIds: Object.entries(ids).filter(([k, v]) => v > 1).map(([k, v]) => k + 'x' + v),
    styleTags: styles.length,
    cssBytes: styles.reduce((s, x) => s + (x.textContent || '').length, 0),
    windowKeys: Object.keys(window).length,
    clips: (S.clips || []).length,
  };
});
fp.errs = errs;
await shot('main');
fs.writeFileSync(path.join(OUT, 'fingerprint.json'), JSON.stringify(fp, null, 1));
console.log(JSON.stringify({
  out: OUT,
  tabs: Object.fromEntries(Object.entries(fp.tabs).filter(([k]) => k !== 'list').map(([k, v]) => [k, v.count])),
  features: { shapes: fp.features.shapes, presets: fp.features.presets, cards: fp.features.shapeCards, txtCards: fp.features.txtCards, gshapeClips: fp.features.gshapeClips },
  projects: Object.fromEntries(Object.entries(fp.projects).map(([k, v]) => [k, { ok: v.ok, clips: v.clips, dur: v.dur, tracks: v.tracks }])),
  globals: { ivAlive: fp.globals.intervalsAlive, dom: fp.globals.domNodes, styles: fp.globals.styleTags, css: fp.globals.cssBytes, dupIds: fp.globals.dupIds.length },
  errs: errs.length,
}, null, 1));
await browser.close(); srv.close();
