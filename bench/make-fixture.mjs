/* make-fixture.mjs — بيولّد مشروع القياس الثابت bench/fixture.json (PERF-BENCH).
   المشروع ثابت ومتولّد ببذرة رقم ثابتة، فكل تشغيل بيقيس نفس المشروع بالحرف.
   التشغيل: node bench/make-fixture.mjs        (يكتب bench/fixture.json)
   بعد التوليد متعدّلش الملف بإيدك — عدّل هنا وولّد تاني. */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));

// بذرة ثابتة (mulberry32) — نفس الأرقام كل مرة
let seed = 0x60B7B3;
function rnd() {
  seed |= 0; seed = (seed + 0x6D2B79F5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}
const pick = (a) => a[Math.floor(rnd() * a.length)];
const between = (a, b) => +(a + rnd() * (b - a)).toFixed(2);

const DURATION = 120;
const clips = [];

// ٢) خلفية واحدة طول المشروع
clips.push({ type: 'bg', kind: 'img', src: 'image:bench-card', start: 0, dur: DURATION, p: {} });

// ٣) فيديو: ١٠ مقاطع × ٦ث من ملف الاختبار الموجود في الريبو
for (let i = 0; i < 10; i++) {
  clips.push({
    type: 'media', kind: 'video', mediaName: 'bench-vid.webm',
    start: +(i * 11.5).toFixed(2), dur: 6, p: { vol: 0.8 },
  });
}

// ٤) صور: ١٢ صورة
for (let i = 0; i < 12; i++) {
  clips.push({
    type: 'media', kind: 'img', mediaName: 'bench-card.png',
    start: +(4 + i * 9.4).toFixed(2), dur: between(3, 6), p: {},
  });
}

// ٥) نص: ٣٦ كليب نص عربي/إنجليزي بأنماط حركة مختلفة
const WORDS = ['افتكاسات', 'GM', 'عينة أداء', 'PERF', 'القياس الثابت', 'bench', 'مونتاج', 'Eftekasat'];
const ANIMS = ['pop', 'fade', 'slide', 'zoom', 'type', 'none'];
const FONTS = ['Cairo Black', 'Cairo', 'Tajawal', 'system-ui'];
for (let i = 0; i < 36; i++) {
  clips.push({
    type: 'text', text: `${pick(WORDS)} ${i + 1}`,
    start: between(0, DURATION - 6), dur: between(2.5, 6),
    p: { size: pick([64, 72, 96, 120]), col: pick(['#ffffff', '#ffd166', '#7cc7ff']), anim: pick(ANIMS), font: pick(FONTS), y: between(0.15, 0.75) },
  });
}

// ٦) أشكال: ٢٠ شكل
const SHAPES = ['circle', 'rect', 'star', 'triangle', 'line', 'ring'];
for (let i = 0; i < 20; i++) {
  clips.push({
    type: 'shape', kind: pick(SHAPES),
    start: between(0, DURATION - 5), dur: between(2, 5),
    p: { col: pick(['#6c8cff', '#ff6b6b', '#4ecdc4', '#ffd166']), x: between(0.1, 0.8), y: between(0.1, 0.8) },
  });
}

// ٧) صوت: ١٢ مقطع من نغمة مولّدة (موجة حقيقية عشان شكل الموجة على التايم لاين)
for (let i = 0; i < 12; i++) {
  clips.push({
    type: 'media', kind: 'audio', mediaName: 'bench-tone.wav',
    start: +(i * 9.7).toFixed(2), dur: 6, p: { vol: 0.7 },
  });
}

const fixture = {
  format: 'goby-bench-fixture',
  v: 1,
  name: 'PERF-BENCH — مشروع قياس ثابت',
  duration: DURATION,
  canvas: { w: 1280, h: 720 },
  media: {
    video: 'test_vid.webm',
    image: { name: 'bench-card.png', w: 1280, h: 720 },
    tone: { name: 'bench-tone.wav', seconds: 20, rate: 16000 },
  },
  clips,
};

const out = path.join(HERE, 'fixture.json');
fs.writeFileSync(out, JSON.stringify(fixture, null, 1) + '\n');
console.log(`wrote ${out}: ${clips.length} clips, ${DURATION}s`);
const byType = clips.reduce((a, c) => (a[c.type] = (a[c.type] || 0) + 1, a), {});
console.log('by type:', JSON.stringify(byType));
