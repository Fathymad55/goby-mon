/* tests/gm-project-file-check.mjs — حفظ المشروع كملف على الجهاز وفتحه تاني (نسخة المتصفح).
   المشكلة اللي بيحمي منها الفحص: في نسخة المتصفح المشروع بيتحفظ جوه المتصفح بس، فمسح بيانات
   المتصفح أو الفتح من جهاز تاني بيضيّع الشغل. الحل: تصدير المشروع كملف (.gobymon) بينزل على
   الجهاز، واستيراده بيرجّعه — ولو الملف ناقصه وسائط لازم تبان أسماؤها للمستخدم بدل ما يفشل بسكوت.

   الفحص بيمشي زي المستخدم بالظبط:
     جهاز ١: يبني مشروع حقيقي (صورة + صوت + نص + خلفية + مؤثر + كاميرا + نمط شرح + إعدادات تصدير)
             → يحفظ → يصدّر الملف → ياخده على القرص.
     جهاز ٢ (بروفايل نضيف، مفيش فيه أي مشروع): يستورد نفس الملف → يفتحه → يتأكد إن كل حاجة رجعت
             (العناصر، المسارات، الميديا مربوطة، الكاميرا، نمط الشرح، إعدادات التصدير) → يعمل reload
             ويتأكد إن المشروع رجع تاني.
     وسائط ناقصة: بيمسح بلوب من المخزن، بيصدّر، ويتأكد إن اسم الملف الناقص بيظهر للمستخدم في
             التصدير وفي الاستيراد وفي شريط «اربط الملفات».
     مشروع قديم بصيغة JSON (من غير sv): بيتستورد ويتفتح بعناصره على مسارات من نوعها.

   التشغيل: node tests/gm-project-file-check.mjs
   اللقطات: /tmp/t/shots/gm-file-*.png */
import fs from 'fs';
import http from 'http';
import path from 'path';
import { fileURLToPath } from 'url';

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const APP = path.join(ROOT, 'app');
const OUT = '/tmp/t/shots';
const TMP = '/tmp/gm-project-file';
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.ttf': 'font/ttf', '.otf': 'font/otf', '.mp4': 'video/mp4', '.webm': 'video/webm', '.wasm': 'application/wasm', '.mp3': 'audio/mpeg', '.wav': 'audio/wav', '.gobymon': 'application/octet-stream' };

fs.mkdirSync(OUT, { recursive: true });
fs.mkdirSync(TMP, { recursive: true });

const srv = http.createServer((q, r) => {
  let p = decodeURIComponent(q.url.split('?')[0]);
  if (p === '/') p = '/index.html';
  const f = path.join(APP, p);
  if (!f.startsWith(APP)) return r.writeHead(403).end();
  fs.readFile(f, (e, b) => {
    if (e) return r.writeHead(404).end('nf');
    const mime = MIME[path.extname(f).toLowerCase()] || 'application/octet-stream';
    const range = q.headers.range;
    if (range) {
      const m = /bytes=(\d*)-(\d*)/.exec(range) || [];
      let st = m[1] ? +m[1] : 0, en = m[2] ? +m[2] : b.length - 1;
      if (en >= b.length) en = b.length - 1;
      const c = b.subarray(st, en + 1);
      return r.writeHead(206, { 'Content-Type': mime, 'Accept-Ranges': 'bytes', 'Content-Range': `bytes ${st}-${en}/${b.length}`, 'Content-Length': c.length, 'Cache-Control': 'no-store' }).end(c);
    }
    r.writeHead(200, { 'Content-Type': mime, 'Accept-Ranges': 'bytes', 'Content-Length': b.length, 'Cache-Control': 'no-store' });
    r.end(b);
  });
});
await new Promise((res) => srv.listen(0, '127.0.0.1', res));
const ORIGIN = 'http://127.0.0.1:' + srv.address().port;

let pass = 0, fail = 0;
const ok = (name, cond, extra) => { if (cond) { pass++; console.log('✔ ' + name) } else { fail++; console.log('✘ ' + name + (extra === undefined ? '' : ' → ' + JSON.stringify(extra))) } };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const puppeteer = (await import('puppeteer-core')).default;
const browser = await puppeteer.launch({
  executablePath: process.env.CHROME || '/usr/bin/google-chrome',
  headless: 'new',
  args: ['--no-sandbox', '--disable-dev-shm-usage', '--enable-unsafe-swiftshader', '--autoplay-policy=no-user-gesture-required']
});

/* تسجيل الرسائل اللي بتظهر للمستخدم (toast) عشان نتحقق إن التحذير بيوصل فعلًا */
const HOOK = () => {
  window.__toasts = [];
  const h = () => {
    if (typeof window.toast === 'function' && !window.toast.__hooked) {
      const o = window.toast;
      window.toast = function (m) { try { window.__toasts.push(String(m)) } catch (e) { } return o.apply(this, arguments) };
      window.toast.__hooked = 1;
      return true;
    }
    return false;
  };
  let n = 0; const t = setInterval(() => { if (h() || ++n > 600) clearInterval(t) }, 20);
};

async function openPage(ctx) {
  const page = await ctx.newPage();
  await page.setViewport({ width: 1680, height: 1000 });
  const errs = [];
  page.on('pageerror', (e) => errs.push('PAGEERR ' + String(e).slice(0, 240)));
  page.on('console', (m) => { if (m.type() === 'error') errs.push('CONSOLE ' + m.text().slice(0, 200)); });
  await page.evaluateOnNewDocument(HOOK);
  await page.goto(ORIGIN + '/index.html', { waitUntil: 'load', timeout: 180000 });
  await page.waitForFunction('window.S && window.PS && typeof buildTL === "function"', { timeout: 180000 });
  await sleep(2600);
  page.__errs = errs;
  return page;
}

const BUILD = async () => {
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const grab = async (url, name, type) => { const b = await (await fetch(url)).blob(); return new File([b], name, { type }) };
  await importFiles([
    await grab('/alley_bg.png', 'خلفية-الشارع.png', 'image/png'),
    await grab('/test-tone.wav', 'نغمة-الاختبار.wav', 'audio/wav')
  ]);
  await sleep(1400);
  addClip({ type: 'bg', kind: 'clay', track: 'bg', start: 0, dur: 12 });
  addClip({ type: 'text', text: 'اختبار حفظ المشروع كملف', track: 'text', start: 1, dur: 4, p: { size: 90, col: '#ffd166', font: 'Cairo' } });
  addClip({ type: 'media', kind: 'image', name: 'خلفية-الشارع.png', mediaName: 'خلفية-الشارع.png', track: 'media', start: 0.5, dur: 5 });
  addClip({ type: 'audio', name: 'نغمة-الاختبار.wav', mediaName: 'نغمة-الاختبار.wav', track: 'audio', start: 0, dur: 4 });
  addClip({ type: 'fx', kind: 'vignette', track: 'fx', start: 0, dur: 12 });
  S.capStyle = { font: 'Cairo', size: 44, color: '#ffcc00', outline: 3 };
  S.camK = [{ t: 0, x: 960, y: 540, z: 1, rot: 0 }, { t: 3, x: 1060, y: 500, z: 1.2, rot: 0.02 }];
  S.cam = { x: 960, y: 540, z: 1, rot: 0 };
  S.camMode = 'project';
  try { localStorage.montage_fps = '25' } catch (e) { }
  S.vcodec = 'hevc';
  await sleep(900);
  S.dirty = true;
  const rec = await PS.save('مشروع الملف');
  const blob = await PS.exportRec(rec);
  const bytes = new Uint8Array(await blob.arrayBuffer());
  let s = ''; const CH = 0x8000;
  for (let i = 0; i < bytes.length; i += CH) s += String.fromCharCode.apply(null, bytes.subarray(i, i + CH));
  return {
    recId: rec.id, name: rec.name, clips: rec.clips, media: (rec.media || []).map((m) => m.kind + ':' + m.name),
    json: rec.json, size: bytes.length, missing: blob.missing || null, b64: btoa(s),
    toasts: window.__toasts.slice()
  };
};

const SNAP = async () => {
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  try { forcePaint() } catch (e) { }
  await sleep(900);
  const pix = (() => {
    try {
      const c = document.getElementById('cv'); const x = c.getContext('2d');
      const d = x.getImageData(0, 0, c.width, c.height).data;
      let nb = 0, sum = 0, n = 0;
      for (let i = 0; i < d.length; i += 4 * 97) { const l = (d[i] + d[i + 1] + d[i + 2]) / 3; sum += l; n++; if (l > 8) nb++ }
      return { nonBlackPct: Math.round(100 * nb / n), avgLum: Math.round(sum / n) };
    } catch (e) { return { err: String(e && e.message || e) } }
  })();
  const kindOf = (id) => { const t = (S.tracks || []).find((t) => t.id === id); return t ? t.k : null };
  const by = {}; for (const c of S.clips) (by[c.track] = by[c.track] || []).push(c);
  let overlaps = 0;
  for (const k in by) { const a = by[k].slice().sort((x, y) => x.start - y.start); for (let i = 1; i < a.length; i++) if (a[i].start < a[i - 1].start + a[i - 1].dur - 1e-6) overlaps++ }
  return {
    clips: S.clips.length,
    list: S.clips.map((c) => ({ type: c.type, text: c.text || '', start: +(+c.start).toFixed(3), dur: +(+c.dur).toFixed(3), track: c.track, trackKind: kindOf(c.track), mediaName: c.mediaName || '', linked: c.type === 'media' ? !!c.el : (c.type === 'audio' ? !!c.buf : true) })),
    media: (S.media || []).map((m) => m.kind + ':' + m.name),
    missing: (PS.missing || []).slice(),
    overlaps,
    w: S.w, h: S.h, dur: S.dur,
    cap: S.capStyle, camK: (S.camK || []).length, camMode: S.camMode,
    fps: (() => { try { return +localStorage.montage_fps } catch (e) { return 0 } })(),
    vcodec: S.vcodec || '',
    fpsSel: (() => { const s = document.getElementById('fpsSel') || document.getElementById('pjFps'); return s ? s.value : '' })(),
    piFps: (() => { const e = document.getElementById('piFps'); return e ? e.textContent : '' })(),
    pix,
    relinkBar: (() => { const b = document.getElementById('gmRelinkBar'); return !!(b && b.style.display !== 'none') })(),
    relinkText: (() => { const t = document.getElementById('gmRelinkL'); return t ? t.textContent : '' })()
  };
};

/* ================= جهاز ١: نبني المشروع ونصدّره ================= */
console.log('\n— جهاز ١: بناء المشروع وتصديره كملف —');
const ctxA = await browser.createBrowserContext();
const pA = await openPage(ctxA);
const built = await pA.evaluate(BUILD);
const exported = Buffer.from(built.b64, 'base64');
const FILE = path.join(TMP, 'مشروع-الملف.gobymon');
fs.writeFileSync(FILE, exported);
console.log('المشروع: ' + built.clips + ' عنصر، ميديا: ' + built.media.join(' / '));
console.log('الملف: ' + FILE + ' — ' + (exported.length / 1024).toFixed(0) + ' كيلوبايت');
await pA.evaluate(async () => { try { seek(1.5) } catch (e) { } try { forcePaint() } catch (e) { } await new Promise((r) => setTimeout(r, 700)); try { PS.openPanel() } catch (e) { } await new Promise((r) => setTimeout(r, 700)) });
await pA.screenshot({ path: path.join(OUT, 'gm-file-1-built.png') });

ok('الملف الناتج مش فاضي', exported.length > 200000, exported.length);
ok('الملف بيبدأ بعلامة GOBYMON1', exported.subarray(0, 8).toString() === 'GOBYMON1', exported.subarray(0, 8).toString());
const head = JSON.parse(exported.subarray(12, 12 + exported.readUInt32LE(8)).toString());
ok('الهيدر فيه إصدار الصيغة sv=2', JSON.parse(head.json).sv === 2, JSON.parse(head.json).sv);
ok('الهيدر فيه كل الوسائط المضمّنة', (head.media || []).length === 2 && (head.media || []).every((m) => m.size > 0), head.media);
ok('التصدير ما بلّغش عن وسائط ناقصة', !(built.missing && built.missing.length), built.missing);
const j1 = JSON.parse(head.json);
ok('الملف شايل التايم لاين (5 عناصر)', (j1.clips || []).length === 5, (j1.clips || []).length);
ok('الملف شايل المسارات', (j1.tracks || []).length >= 6, (j1.tracks || []).length);
ok('الملف شايل إعدادات التصدير (fps + codec)', !!(j1.exp && j1.exp.fps === 25 && j1.exp.vc === 'hevc'), j1.exp);
ok('الملف شايل نمط الشرح', !!(j1.cap && j1.cap.font === 'Cairo'), j1.cap);
ok('الملف شايل كاميرا المشروع', (j1.camK || []).length === 2, (j1.camK || []).length);
ok('مفيش أخطاء صفحة في جهاز ١', pA.__errs.length === 0, pA.__errs.slice(0, 3));

/* ================= جهاز ٢: بروفايل نضيف — نستورد ونفتح ================= */
console.log('\n— جهاز ٢: استيراد الملف وفتحه (مفيش أي مشروع على الجهاز) —');
const ctxB = await browser.createBrowserContext();
const pB = await openPage(ctxB);
const before = await pB.evaluate(async () => (await PS.list()).filter((p) => String(p.id).startsWith('p:')).length);
ok('الجهاز الجديد مفيهوش مشاريع', before === 0, before);

const imp = await pB.evaluate(async (b64) => {
  const bin = atob(b64); const u = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i);
  const f = new File([u], 'مشروع-الملف.gobymon', { type: 'application/octet-stream' });
  window.__toasts = [];
  const rec = await PS.importFile(f);
  return { name: rec.name, clips: rec.clips, media: (rec.media || []).map((m) => m.kind + ':' + m.name), fixed: rec.fixed || null, missing: rec.missing || null, sv: JSON.parse(rec.json).sv, toasts: window.__toasts.slice() };
}, built.b64);
console.log('الاستيراد: ' + JSON.stringify(imp));
ok('الاستيراد رجّع مشروع بـ5 عناصر', imp.clips === 5, imp.clips);
ok('الاستيراد رجّع الميديا (2)', imp.media.length === 2, imp.media);
ok('الاستيراد ما رجّعش وسائط ناقصة', !(imp.missing && imp.missing.length), imp.missing);

const opened = await pB.evaluate(async (id) => {
  const rec = await PS.get('projects', id);
  await PS.openRec(rec, true);
  return true;
}, (await pB.evaluate(async () => { const all = await PS.list(); return (all.filter((p) => String(p.id).startsWith('p:')).sort((a, b) => b.ts - a.ts)[0] || {}).id })));
await pB.evaluate(async () => { try { seek(1.5) } catch (e) { } try { forcePaint() } catch (e) { } await new Promise((r) => setTimeout(r, 900)) });
await sleep(2000);
const snapB = await pB.evaluate(SNAP);
await pB.screenshot({ path: path.join(OUT, 'gm-file-2-opened.png') });

ok('المشروع اتفتح بـ5 عناصر', snapB.clips === 5, snapB.clips);
ok('مفيش عنصر ضايع أو مساره غلط', snapB.list.every((c) => c.trackKind && c.trackKind !== null), snapB.list);
ok('مفيش تراكب على المسارات', snapB.overlaps === 0, snapB.overlaps);
ok('الميديا رجعت مربوطة (صورة + صوت)', snapB.list.filter((c) => c.type === 'media' || c.type === 'audio').every((c) => c.linked), snapB.list.filter((c) => c.type === 'media' || c.type === 'audio'));
ok('مفيش ملفات ناقصة', snapB.missing.length === 0, snapB.missing);
ok('النص العربي رجع زي ما هو', snapB.list.some((c) => c.type === 'text' && c.text === 'اختبار حفظ المشروع كملف'), snapB.list.map((c) => c.text));
ok('المقاس والمدة رجعوا', snapB.w === 1920 && snapB.h === 1080 && snapB.dur === 12, [snapB.w, snapB.h, snapB.dur]);
ok('نمط الشرح رجع', !!(snapB.cap && snapB.cap.font === 'Cairo' && snapB.cap.size === 44), snapB.cap);
ok('كاميرا المشروع رجعت (2 كيفريم)', snapB.camK === 2 && snapB.camMode === 'project', [snapB.camK, snapB.camMode]);
ok('إعدادات التصدير رجعت (25fps + hevc)', snapB.fps === 25 && snapB.vcodec === 'hevc', [snapB.fps, snapB.vcodec]);
ok('معدل الإطارات باين في الواجهة (25 مش 30)', snapB.fpsSel === '25' && /25/.test(snapB.piFps), [snapB.fpsSel, snapB.piFps]);
ok('المعاينة بترسم (مش سودة)', snapB.pix.nonBlackPct > 50, snapB.pix);

/* reload: المشروع لازم يرجع بعد ما الصفحة تقفل وتفتح */
await pB.reload({ waitUntil: 'load', timeout: 180000 });
await pB.waitForFunction('window.S && window.PS && typeof buildTL === "function"', { timeout: 120000 });
await sleep(5200);
const snapB2 = await pB.evaluate(SNAP);
await pB.screenshot({ path: path.join(OUT, 'gm-file-3-reload.png') });
ok('بعد الـreload المشروع رجع بنفس العناصر', snapB2.clips === snapB.clips, [snapB2.clips, snapB.clips]);
ok('بعد الـreload الميديا رجعت مربوطة', snapB2.list.filter((c) => c.type === 'media' || c.type === 'audio').every((c) => c.linked), snapB2.list.filter((c) => c.type === 'media' || c.type === 'audio'));
ok('بعد الـreload مفيش ملفات ناقصة', snapB2.missing.length === 0, snapB2.missing);

/* ================= وسائط ناقصة: لازم تبان، مش تفشل بسكوت ================= */
console.log('\n— وسائط ناقصة: الملف اللي مش مضمّن لازم يبان اسمه —');
const miss = await pB.evaluate(async () => {
  const all = await PS.list();
  const rec = all.filter((p) => String(p.id).startsWith('p:')).sort((a, b) => b.ts - a.ts)[0];
  const im = (rec.media || []).find((m) => m.kind === 'image');
  await PS.del('blobs', im.key);           /* زي ما المخزن اتمسح أو الملف ضاع */
  window.__toasts = [];
  const blob = await PS.exportRec(rec);
  const bytes = new Uint8Array(await blob.arrayBuffer());
  let s = ''; const CH = 0x8000;
  for (let i = 0; i < bytes.length; i += CH) s += String.fromCharCode.apply(null, bytes.subarray(i, i + CH));
  return { missing: blob.missing || null, size: bytes.length, b64: btoa(s), toasts: window.__toasts.slice() };
});
console.log('التصدير الناقص: missing=' + JSON.stringify(miss.missing));
ok('التصدير بلّغ إن فيه ملف مش مضمّن', !!(miss.missing && miss.missing.length === 1 && miss.missing[0] === 'خلفية-الشارع.png'), miss.missing);
const FILE2 = path.join(TMP, 'ناقص.gobymon');
fs.writeFileSync(FILE2, Buffer.from(miss.b64, 'base64'));
const head2 = JSON.parse(fs.readFileSync(FILE2).subarray(12, 12 + fs.readFileSync(FILE2).readUInt32LE(8)).toString());
ok('الملف نفسه بيسجل الوسائط الناقصة', Array.isArray(head2.missing) && head2.missing[0] === 'خلفية-الشارع.png', head2.missing);

const ctxC = await browser.createBrowserContext();
const pC = await openPage(ctxC);
const imp2 = await pC.evaluate(async (b64) => {
  const bin = atob(b64); const u = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i);
  const f = new File([u], 'ناقص.gobymon', { type: 'application/octet-stream' });
  window.__toasts = [];
  const rec = await PS.importFile(f);
  await PS.openRec(rec, true);
  await new Promise((r) => setTimeout(r, 2600));
  try { window.MRELINK && MRELINK.show() } catch (e) { }
  await new Promise((r) => setTimeout(r, 900));
  return { missing: (rec.missing || []).slice(), psMissing: (PS.missing || []).slice(), toasts: window.__toasts.slice(), clips: S.clips.length };
}, miss.b64);
await pC.screenshot({ path: path.join(OUT, 'gm-file-4-missing.png') });
const snapC = await pC.evaluate(SNAP);
console.log('على الجهاز التاني: ' + JSON.stringify({ missing: imp2.missing, psMissing: imp2.psMissing, toasts: imp2.toasts, bar: snapC.relinkBar }));
ok('الاستيراد بيقول للمستخدم اسم الملف الناقص', (imp2.missing || []).includes('خلفية-الشارع.png'), imp2.missing);
ok('فتح المشروع بيسجل الملف المفقود في PS.missing', (imp2.psMissing || []).includes('خلفية-الشارع.png'), imp2.psMissing);
ok('العناصر بتفضل موجودة رغم الملف الناقص', imp2.clips === 5, imp2.clips);
ok('شريط «اربط الملفات» ظاهر وبيقوله الملف الناقص', snapC.relinkBar && /خلفية-الشارع/.test(snapC.relinkText), snapC.relinkText);

/* ================= مشروع قديم بصيغة JSON (من غير sv) ================= */
console.log('\n— مشروع قديم بصيغة JSON: بيتستورد ويتفتح بعناصره —');
const OLD = {
  v: 1, ts: 1, w: 1920, h: 1080, dur: 10, tid: 7, uid: 13, cam: null, camK: [], cam3: null, camK3: [], camMode: 'clip',
  tracks: [{ id: 1, k: 'fx', n: 'مؤثرات' }, { id: 2, k: 'text', n: 'نص' }, { id: 4, k: 'media', n: 'فيديو 1' }, { id: 6, k: 'audio', n: 'صوت 1' }],
  marks: [], seqs: [], seqCur: null, cardTray: [],
  clips: [
    { id: 1, type: 'text', track: 'text', start: 1, dur: 2, text: 'نص قديم', p: {} },
    { id: 2, type: 'media', kind: 'image', track: 'media', start: 0, dur: 3, mediaName: 'قديمة.png' },
    { id: 3, type: 'audio', track: 'audio', start: 0.5, dur: 1, mediaName: 'قديم.wav' }
  ],
  capStyle: { font: 'Cairo', size: 40, color: '#ffcc00', outline: 2 }
};
const imp3 = await pC.evaluate(async (txt) => {
  window.__toasts = [];
  const f = new File([txt], 'مشروع-قديم.gobyproj', { type: 'application/json' });
  const rec = await PS.importFile(f);
  await PS.openRec(rec, true);
  await new Promise((r) => setTimeout(r, 1500));
  return {
    clips: S.clips.length, sv: JSON.parse(rec.json).sv, missing: (rec.missing || []).slice(), fixed: rec.fixed || null,
    tracks: S.clips.map((c) => c.type + '@' + c.track + ':' + ((S.tracks.find((t) => t.id === c.track) || {}).k)),
    cap: S.capStyle, toasts: window.__toasts.slice()
  };
}, JSON.stringify(OLD));
console.log('القديم: ' + JSON.stringify(imp3));
ok('المشروع القديم اتستورد بعناصره (3)', imp3.clips === 3, imp3.clips);
ok('المشروع القديم اترحّل لـsv=2', imp3.sv === 2, imp3.sv);
ok('كل عنصر قعد على مسار من نوعه', imp3.tracks.every((t) => { const [ty, rest] = t.split('@'); const k = rest.split(':')[1]; return (ty === 'media' && k === 'media') || (ty === 'text' && k === 'text') || (ty === 'audio' && k === 'audio'); }), imp3.tracks);
ok('نمط الشرح القديم (capStyle) اتحوّل لـcap', !!(imp3.cap && imp3.cap.font === 'Cairo'), imp3.cap);
ok('الوسائط القديمة اتسجلت كناقصة (مش فشل صامت)', imp3.missing.length === 2, imp3.missing);
await pC.screenshot({ path: path.join(OUT, 'gm-file-5-old-json.png') });

ok('مفيش أخطاء صفحة في جهاز ٢', pB.__errs.length === 0, pB.__errs.slice(0, 3));
ok('مفيش أخطاء صفحة في جهاز ٣', pC.__errs.length === 0, pC.__errs.slice(0, 3));

await browser.close();
srv.close();
console.log('\n' + (fail ? '✘ فشل ' + fail + ' من ' + (pass + fail) : '✔ كل الفحوصات عدّت (' + pass + ')'));
process.exit(fail ? 1 : 0);
