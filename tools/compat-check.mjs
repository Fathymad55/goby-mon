#!/usr/bin/env node
/* tools/compat-check.mjs — حماية توافق المشاريع القديمة.
   بياخد دالة التطبيع normalizeProject من app/pstore.js زي ما هي (من غير نسخة تانية
   تفرق مع الوقت) وبيمشّي عليها حالات مشاريع من نسخ قديمة، وبيتأكد إن:
     - مفيش عنصر ضاع ولا اتشال من غير ما يبان في __fixes
     - كل عنصر قعد على مسار موجود من نوعه (مش على أول مسار في المشروع)
     - مفيش عنصرين اتكدسوا على نفس المسار في نفس الوقت
     - الحقول اللي النسخة الحالية مش عارفها بتفضل زي ما هي (مش بتتمسح)
     - مشروع تالف بالكامل بيرمي رسالة، ما بيفتحش كأنه فاضي
     - مشروع بالصيغة الحالية بيعدي من غير أي تغيير
   أي تغيير في صيغة المشروع لازم يعدي من هنا. الاستخدام: node tools/compat-check.mjs
*/
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const SRC = fs.readFileSync(path.join(ROOT, 'app', 'pstore.js'), 'utf8');

/* نقطع بلوك normalizeProject من المصدر نفسه */
/* من SCHEMA (رقم الإصدار + خطوات الترحيل) لحد آخر normalizeProject — كله بيتقطع من
   المصدر نفسه عشان الاختبار ما يبقاش نسخة تانية تفرق مع الوقت. */
const START = ' const SCHEMA=2;';
const END = '  j.__fixes=fx;';
const i0 = SRC.indexOf(START);
const i1 = SRC.indexOf(END, i0);
if (i0 < 0 || i1 < 0) { console.error('✖ مش لاقي normalizeProject في app/pstore.js — اتغيّر شكله؟'); process.exit(1); }
const block = SRC.slice(i0, i1 + END.length + 40);
const cut = block.indexOf('return j}');
if (cut < 0) { console.error('✖ مش لاقي آخر normalizeProject'); process.exit(1); }
const normalizeProject = new Function(block.slice(0, cut + 'return j}'.length) + '\nreturn normalizeProject;')();

let bad = 0;
const ok = (name, cond, extra) => {
  if (cond) console.log('  ✔ ' + name);
  else { bad++; console.log('  ✖ ' + name + (extra ? ' — ' + extra : '')); }
};
const kindOf = (j, id) => { const t = (j.tracks || []).find(t => t.id === id); return t ? t.k : null; };
function overlaps(j) {
  const by = {};
  for (const c of j.clips) (by[c.track] = by[c.track] || []).push(c);
  let n = 0;
  for (const k in by) { const a = by[k].sort((x, y) => x.start - y.start);
    for (let i = 1; i < a.length; i++) if (a[i].start < a[i - 1].start + a[i - 1].dur - 1e-6) n++; }
  return n;
}
const clone = o => JSON.parse(JSON.stringify(o));

/* ---------- 1) مشروع من نسخة قديمة: مسار باسم النوع، حقول ناقصة ---------- */
{
  const j = normalizeProject({
    w: 1920, h: 1080, dur: 10,
    tracks: [{ id: 1, k: 'fx', n: 'fx' }, { id: 2, k: 'text', n: 't' }, { id: 4, k: 'media', n: 'v' }, { id: 6, k: 'audio', n: 'a' }],
    clips: [
      { id: 1, type: 'text', track: 'text', start: 1, dur: 2, text: 'قديم' },
      { id: 2, type: 'media', kind: 'image', track: 'media', start: 0, dur: 3, mediaName: 'a.png' },
      { id: 3, type: 'audio', track: 'audio', start: 0.5, dur: 1, mediaName: 'b.wav' }
    ]
  });
  console.log('1) مشروع قديم بمسارات نصية');
  ok('العناصر كلها موجودة (3)', j.clips.length === 3, 'طلع ' + j.clips.length);
  ok('مفيش مسار نصي فاضل', j.clips.every(c => typeof c.track === 'number'));
  ok('النص على مسار نص', kindOf(j, j.clips[0].track) === 'text');
  ok('الميديا على مسار ميديا', kindOf(j, j.clips[1].track) === 'media');
  ok('الصوت على مسار صوت', kindOf(j, j.clips[2].track) === 'audio');
  ok('الترحيل متسجل في __fixes', (j.__fixes || []).length > 0);
}

/* ---------- 2) مشروع ناقص المسارات كلها ---------- */
{
  const j = normalizeProject({ w: 1280, h: 720, dur: 8, clips: [
    { id: 'a', type: 'media', kind: 'video', track: 12, start: 0, dur: 2, mediaName: 'v.mp4' },
    { id: 'b', type: 'text', track: 2, start: 1, dur: 2 }
  ] });
  console.log('2) مشروع من غير مسارات');
  ok('اتعملت مسارات افتراضية', Array.isArray(j.tracks) && j.tracks.length >= 6);
  ok('عنصر الميديا على مسار ميديا مش على أول مسار', kindOf(j, j.clips[0].track) === 'media', 'وقع على ' + j.clips[0].track + ':' + kindOf(j, j.clips[0].track));
  ok('النص على مسار نص', kindOf(j, j.clips[1].track) === 'text');
  ok('المسار مش موجود متسجل', (j.__fixes || []).some(f => /مسار/.test(f)));
}

/* ---------- 3) عشر عناصر نصية كلها بمسار نصي واحد: لازم يتفرقوا ---------- */
{
  const clips = [];
  /* متراكبة في الوقت عن قصد: لو رحّلناهم كلهم على مسار واحد هيغطي بعضهم */
  for (let i = 0; i < 10; i++) clips.push({ id: 't' + i, type: 'text', track: 'text', start: i * 0.5, dur: 1, text: 'x' + i });
  const j = normalizeProject({ w: 1920, h: 1080, dur: 30,
    tracks: [1, 2, 3, 4, 5].map(n => ({ id: n, k: 'text' })), clips });
  console.log('3) عناصر كتير بمسار نصي واحد');
  ok('مفيش تراكب بعد الترحيل', overlaps(j) === 0, 'تراكب: ' + overlaps(j));
  ok('اتوزعوا على أكتر من مسار', new Set(j.clips.map(c => c.track)).size > 1, 'مسارات: ' + new Set(j.clips.map(c => c.track)).size);
}

/* ---------- 4) حقول قديمة / ناقصة ---------- */
{
  const j = normalizeProject({ clips: [
    { type: 'text', t: 4 },                          /* start اسمه t زمان، ومن غير dur/track/p */
    { type: 'media', track: 4, start: 0 },           /* من غير dur */
    null,                                            /* عنصر تالف */
    'نص مش كائن'
  ] });
  console.log('4) حقول قديمة وناقصة');
  ok('العنصرين الصح فضلوا', j.clips.length === 2, 'طلع ' + j.clips.length);
  ok('start اتاخد من t', j.clips[0].start === 4, 'طلع ' + j.clips[0].start);
  ok('dur الافتراضي اتحط', j.clips[0].dur === 5 && j.clips[1].dur === 5);
  ok('p اتعمل', typeof j.clips[0].p === 'object');
  ok('العناصر التالفة متسجلة', (j.__fixes || []).some(f => /تالف/.test(f)));
}

/* ---------- 5) حقول النسخة الجديدة على مشروع قديم بتفضل ---------- */
{
  const j = normalizeProject({ clips: [{ id: 1, type: 'text', track: 2, start: 0, dur: 2,
    kf: [{ t: 0, v: 1 }], trIn: 'fade', trOut: 'slide', filt: 'warm', st: { tool: 'x' }, custom: 'keep' }] });
  console.log('5) حقول زيادة مش معروفة');
  const c = j.clips[0];
  ok('kf/trIn/filt/st/custom كلهم زي ما هم', JSON.stringify([c.kf, c.trIn, c.trOut, c.filt, c.st, c.custom]) ===
    JSON.stringify([[{ t: 0, v: 1 }], 'fade', 'slide', 'warm', { tool: 'x' }, 'keep']));
}

/* ---------- 6) مشروع تالف بالكامل ---------- */
{
  console.log('6) مشروع تالف');
  let threw = false;
  try { normalizeProject({ clips: [null, 5, 'x'] }); } catch (e) { threw = true; }
  ok('بيرمي رسالة بدل ما يفتح فاضي', threw);
  let threw2 = false;
  try { normalizeProject('نص'); } catch (e) { threw2 = true; }
  ok('مدخل مش كائن بيرمي', threw2);
}

/* ---------- 7) مشروع بالصيغة الحالية: مفيش أي تغيير ---------- */
{
  const cur = { v: 1, ts: 1, pid: 'p1', demo: false, w: 1920, h: 1080, dur: 12, t: 0, tls: 0, tid: 7, uid: 3,
    cam: null, camK: [], cam3: null, camK3: [], camMode: 'clip',
    tracks: [{ id: 1, k: 'fx' }, { id: 2, k: 'text' }, { id: 4, k: 'media' }, { id: 6, k: 'audio' }],
    marks: [], seqs: [], seqCur: null, cardTray: [], cap: null,
    clips: [{ id: 1, type: 'text', track: 2, start: 0, dur: 3, p: {}, text: 'x' },
            { id: 2, type: 'media', kind: 'image', track: 4, start: 1, dur: 4, p: {}, mediaName: 'a.png' }] };
  const before = clone(cur);
  const j = normalizeProject(cur);
  console.log('7) مشروع بالصيغة الحالية (ما يتلمسش)');
  ok('__fixes فاضي', (j.__fixes || []).length === 0, JSON.stringify(j.__fixes));
  ok('المحتوى زي ما هو', JSON.stringify(j.clips) === JSON.stringify(before.clips));
  ok('المسارات زي ما هي', JSON.stringify(j.tracks) === JSON.stringify(before.tracks));
}

/* ---------- 8) نمط الشرح بالاسم القديم (capStyle) ---------- */
{
  const j = normalizeProject({ clips: [], capStyle: { font: 'Cairo', size: 42, color: '#ff0' } });
  console.log('8) نمط الشرح بالاسم القديم');
  ok('capStyle اتحوّل لـcap', j.cap && j.cap.font === 'Cairo' && j.cap.size === 42, JSON.stringify(j.cap));
  const j2 = normalizeProject({ clips: [], cap: { font: 'Cairo Black' }, capStyle: { font: 'Cairo' } });
  ok('cap الحديث بيفوز على capStyle', j2.cap && j2.cap.font === 'Cairo Black');
  const j3 = normalizeProject({ clips: [] });
  ok('من غير أي نمط بيفضل null', j3.cap === null);
}

/* ---------- 9) رقم إصدار الصيغة (sv) ---------- */
{
  console.log('9) رقم إصدار الصيغة');
  /* مشروع قديم من غير sv خالص: بيتعامل كإصدار 1 وبيترحّل وبياخد الرقم الحالي */
  const legacy = normalizeProject({ clips: [{ id: 1, type: 'text', track: 2, start: 0, dur: 2, p: {} }], capStyle: { font: 'Cairo' } });
  ok('مشروع قديم من غير sv اتحوّل لـ2', legacy.sv === 2, 'طلع ' + legacy.sv);
  ok('خطوة الترحيل اتسجلت', (legacy.__fixes || []).some(f => /صيغة أقدم/.test(f)), JSON.stringify(legacy.__fixes));
  ok('التحويل حصل (capStyle→cap)', legacy.cap && legacy.cap.font === 'Cairo');

  /* مشروع بالصيغة الحالية: مفيش أي ترحيل */
  const cur = normalizeProject({ sv: 2, clips: [{ id: 1, type: 'text', track: 2, start: 0, dur: 2, p: {} }] });
  ok('مشروع sv:2 مفيش عليه ترحيل', !(cur.__fixes || []).some(f => /صيغة/.test(f)), JSON.stringify(cur.__fixes));
  ok('sv فضل 2', cur.sv === 2);

  /* مشروع من نسخة أحدث: بيتفتح زي ما هو وميتعلمش عليه بالترحيل */
  const newer = normalizeProject({ sv: 9, clips: [{ id: 1, type: 'text', track: 2, start: 0, dur: 2, p: {}, حقل_مستقبلي: 1 }] });
  ok('مشروع من نسخة أحدث بيتفتح', newer.clips.length === 1 && newer.clips[0].حقل_مستقبلي === 1);
  ok('بيتعلم إنه أحدث (__newer=9)', newer.__newer === 9, 'طلع ' + newer.__newer);
  ok('sv مابينزلش لورا', newer.sv === 9, 'طلع ' + newer.sv);

  /* الترحيل بيتنفذ مرة واحدة: تطبيع تاني ما بيغيّرش حاجة */
  const again = normalizeProject(JSON.parse(JSON.stringify(legacy)));
  ok('التطبيع التاني مفيش عليه ترحيل', !(again.__fixes || []).some(f => /صيغة أقدم/.test(f)), JSON.stringify(again.__fixes));
}

/* ---------- 10) الأداء: مشروع 1000 عنصر ---------- */
{
  const clips = [];
  for (let i = 0; i < 1000; i++) clips.push({ id: 'c' + i, type: i % 2 ? 'text' : 'media', track: i % 2 ? 'text' : 'media', start: i * 0.2, dur: 0.2 });
  const t0 = Date.now();
  const j = normalizeProject({ clips });
  const ms = Date.now() - t0;
  console.log('10) الأداء (1000 عنصر)');
  ok('خلص في أقل من ثانية (' + ms + 'ms)', ms < 1000);
  ok('مفيش تراكب', overlaps(j) === 0);
  ok('العدد 1000', j.clips.length === 1000);
}

console.log('');
if (bad) { console.log('✖ فحص التوافق فشل (' + bad + ' حالة) — أي تغيير في صيغة المشروع لازم يعدي من هنا.'); process.exit(1); }
console.log('✔ فحص التوافق عدّى: المشاريع القديمة بتفتح كاملة وبتتوزع على مساراتها الصح.');
