/* مشروع قديم بصيغة v0.99.367 (٢١ ديسمبر) لازم يفتح على النسخة الحالية بنفس عناصره ومساراتاته.
   القديم كان بيحفظ مسار العنصر باسم النوع ("fx"/"text"/"bg")، والتايم لاين بقى بيدوّر بالرقم —
   فالعناصر كانت بتفتح على تايم لاين فاضي ومعاينة سودة من غير أي رسالة.
   الفحص بيبني المشروع بنفس عناصر demo() القديمة، بيفتحه زي ما زر «المشاريع» بيفتحه،
   وبيتأكد من: عدد العناصر، بداية ومدة ونوع ونص كل عنصر، عدد المسارات وأنواعها،
   وعنصر واحد على الأقل مرسوم فعلاً على التايم لاين + معاينة مش سودة.
   التشغيل:  node tests/gm-old-project-check.mjs
*/
import path from 'path'; import http from 'http';
import { sendFile } from '../tools/serve-range.mjs';
const ROOT = new URL('../app', import.meta.url).pathname;
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.ttf': 'font/ttf', '.mp4': 'video/mp4', '.wasm': 'application/wasm', '.mp3': 'audio/mpeg', '.wav': 'audio/wav' };
const PORT = 8987;
const srv = await new Promise(r => { const s = http.createServer((q, res) => { let p = decodeURIComponent(q.url.split('?')[0]); if (p === '/') p = '/index.html'; sendFile(q, res, path.join(ROOT, p), MIME) }); s.listen(PORT, '127.0.0.1', () => r(s)) });

/* الشكل اللي v0.99.367 كان بيكتبه: من غير pid/demo/cardTray/cap، والعناصر بمسارات نصية */
const OLD = {
  v: 1, ts: 1, w: 1920, h: 1080, dur: 12, tid: 7, uid: 13,
  cam: null, camK: [], cam3: null, camK3: [], camMode: 'clip',
  tracks: [{ id: 1, k: 'fx', n: 'مؤثرات', op: 1, blend: 'normal' }, { id: 2, k: 'text', n: 'نص' },
    { id: 3, k: 'shape', n: 'عناصر' }, { id: 4, k: 'media', n: 'فيديو 1' },
    { id: 5, k: 'bg', n: 'خلفية' }, { id: 6, k: 'audio', n: 'صوت 1' }],
  marks: [{ id: 'mk1', t: 3, name: 'علامة', c: '#ffff00' }],
  seqs: [], seqCur: null, cardTray: [],
  clips: [
    { id: 1, type: 'bg', track: 'bg', kind: 'clay', pal: 0, start: 0, dur: 12, p: {} },
    { id: 2, type: 'fx', track: 'fx', kind: 'vignette', start: 0, dur: 12 },
    { id: 3, type: 'fx', track: 'fx', kind: 'grain', start: 0, dur: 12, _bgc: 'data:image/png;base64,AAAA' },
    { id: 4, type: 'fx', track: 'fx', kind: 'dust', start: 0, dur: 12 },
    { id: 5, type: 'shape', track: 'shape', kind: 'circle', start: 0.3, dur: 5, p: { col: '#ff7ab6', w: 0.34, h: 0.34, x: 0.5, y: 0.3, soft: true, float: true }, trIn: 'pop' },
    { id: 6, type: 'shape', track: 'shape', kind: 'star', start: 1.2, dur: 4.5, p: { col: '#fbbf24', w: 0.16, h: 0.16, x: 0.78, y: 0.18, soft: true, float: true, rot: 0.3 }, trIn: 'spin' },
    { id: 7, type: 'text', track: 'text', text: 'افتكاسات', start: 0.8, dur: 4, p: { size: 190, col: '#fff', anim: 'pop', glow: '#6c8cff', y: 0.3 }, trOut: 'fade' },
    { id: 8, type: 'text', track: 'text', text: 'مونتاج بسيط وسريع بإمكانيات كبيرة', start: 2.2, dur: 6, p: { size: 80, col: '#ffd166', anim: 'fadeUp', y: 0.55 }, trOut: 'blur' },
    { id: 9, type: 'text', track: 'text', text: 'اسحب، قص، وصدّر', start: 5, dur: 6, p: { size: 64, col: '#fff', pill: '#6c8cffcc', anim: 'slideR', y: 0.72 } },
    { id: 10, type: 'audio', track: 'audio', synth: 'whoosh', start: 0.2, dur: 0.7, p: { vol: 0.4 } },
    { id: 11, type: 'audio', track: 'audio', synth: 'pop', start: 0.45, dur: 0.18, p: { vol: 0.5 } },
    { id: 12, type: 'audio', track: 'audio', synth: 'sparkle', start: 2.2, dur: 0.9, p: { vol: 0.3 } }
  ]
};

let pass = 0, fail = 0;
const ok = (n, c, d) => { if (c) { pass++; console.log('✔', n) } else { fail++; console.log('✘', n, d === undefined ? '' : '→ ' + JSON.stringify(d)) } };

const puppeteer = (await import('puppeteer-core')).default;
const b = await puppeteer.launch({ executablePath: process.env.CHROME || '/usr/bin/google-chrome', headless: 'new', args: ['--no-sandbox', '--disable-dev-shm-usage', '--enable-unsafe-swiftshader', '--autoplay-policy=no-user-gesture-required'] });
try {
  const ctx = await b.createBrowserContext(); const page = await ctx.newPage(); await page.setViewport({ width: 1680, height: 1000 });
  const errs = []; page.on('pageerror', e => errs.push(String(e).slice(0, 200)));
  await page.goto('http://127.0.0.1:' + PORT + '/index.html', { waitUntil: 'load', timeout: 120000 });
  await page.waitForFunction('window.S && window.PS && typeof buildTL === "function"', { timeout: 120000 });
  await new Promise(r => setTimeout(r, 1200));

  const res = await page.evaluate(async (OLD) => {
    const s = ms => new Promise(r => setTimeout(r, ms));
    const pix = () => { try { const c = document.getElementById('cv'); const x = c.getContext('2d'); const d = x.getImageData(0, 0, c.width, c.height).data; let n = 0; const st = 4 * Math.max(1, Math.floor(d.length / 4 / 3000)); for (let i = 0; i < d.length; i += st) { if (d[i] || d[i + 1] || d[i + 2]) n++ } return n } catch (e) { return -1 } };
    const rec = { id: 't:old367', prof: PS.profId(), name: 'مشروع قديم 0.99.367', ts: 1, json: JSON.stringify(OLD), media: [], masks: null, w: OLD.w, h: OLD.h, dur: OLD.dur, clips: OLD.clips.length };
    await PS.put('projects', rec);
    let thrown = null;
    try { await PS.openRec(rec, true) } catch (e) { thrown = String(e && e.message || e); }
    try { (0, eval)('_rSig=""') } catch (e) { }
    try { forcePaint() } catch (e) { }
    await s(900);
    const lanes = document.getElementById('lanes');
    const nodes = lanes ? lanes.querySelectorAll('[data-id]').length : -1;
    const got = (S.clips || []).map(c => ({ id: String(c.id), type: c.type, start: c.start, dur: c.dur, text: c.text, track: c.track }));
    const trackKinds = {}; (S.tracks || []).forEach(t => trackKinds[t.id] = t.k);
    return { thrown, clips: (S.clips || []).length, tracks: (S.tracks || []).length, kinds: (S.tracks || []).map(t => t.k), nodes, paint: pix(), got, marks: (S.marks || []).length, trackKinds };
  }, OLD);

  ok('المشروع القديم اتحمّل من غير خطأ', res.thrown === null, res.thrown);
  ok('عدد العناصر زي ما هو (12)', res.clips === 12, res.clips);
  ok('عدد المسارات زي ما هو (6)', res.tracks === 6, res.tracks);
  ok('أنواع المسارات زي ما هي', JSON.stringify(res.kinds) === JSON.stringify(OLD.tracks.map(t => t.k)), res.kinds);
  ok('العلامات محفوظة (1)', res.marks === 1, res.marks);

  /* كل عنصر: نفس البداية والمدة والنوع والنص. المقارنة عنصر بعنصر مش إجمالي. */
  const byId = {}; res.got.forEach(c => byId[c.id] = c);
  const bad = [];
  OLD.clips.forEach(src => {
    const g = byId[String(src.id)];
    if (!g) { bad.push({ id: src.id, field: 'missing' }); return }
    for (const k of ['start', 'dur', 'type', 'text']) {
      if (src[k] === undefined && g[k] === undefined) continue;
      if (JSON.stringify(src[k]) !== JSON.stringify(g[k])) bad.push({ id: src.id, field: k, want: src[k], got: g[k] });
    }
  });
  ok('بداية ومدة ونوع ونص كل عنصر زي الأصل', bad.length === 0, bad.slice(0, 6));

  /* مسار كل عنصر لازم يكون مسار نوعه زي الأصل: قبل الإصلاح كانت كل العناصر بتقع على مسار واحد،
     فالمشروع بيفتح ويرسم لكن التخطيط كله مدمّر — وده اللي الفحص لازم يمسكه. */
  const wrongTrack = [];
  OLD.clips.forEach(src => {
    const g = byId[String(src.id)];
    const gotKind = g ? res.trackKinds[g.track] : null;
    if (gotKind !== src.track) wrongTrack.push({ id: src.id, want: src.track, got: g && g.track, gotKind });
  });
  ok('كل عنصر على مسار نوعه زي الأصل', wrongTrack.length === 0, wrongTrack.slice(0, 6));

  /* ده اللي بيمسك الكسر التاني: العناصر كانت بتتحمّل في الذاكرة وما بتترسمش على التايم لاين */
  ok('فيه عنصر واحد على الأقل مرسوم على التايم لاين', res.nodes > res.tracks, { nodes: res.nodes, tracks: res.tracks });
  ok('المعاينة بترسم (مش سودة)', res.paint > 0, res.paint);
  /* التشغيل: المشغل لازم يتقدّم من الصفر. مشغل واقف بيبان سليم في كل الفحوص التانية. */
  const play = await page.evaluate(async () => {
    const s = ms => new Promise(r => setTimeout(r, ms));
    try { S.t = 0; if (typeof seek === 'function') seek(0); } catch (e) { }
    try { buildTL(); req(); } catch (e) { }
    await s(200);
    const before = +S.t || 0;
    let err = null;
    try { play() } catch (e) { err = String(e && e.message || e) }
    await s(1100);
    const after = +S.t || 0;
    try { pause() } catch (e) { }
    return { before, after, advanced: +(after - before).toFixed(2), err };
  });
  ok('المشغل بيتقدّم من الصفر (~ثانية)', !play.err && play.advanced > 0.3, play);
  ok('مفيش أخطاء JS', errs.length === 0, errs);

  console.log(`\n${pass} ناجح / ${fail} فاشل`);
} finally {
  await b.close(); srv.close();
}
process.exit(fail ? 1 : 0);
