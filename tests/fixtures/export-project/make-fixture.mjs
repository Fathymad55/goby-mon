#!/usr/bin/env node
/* make-fixture.mjs — بيبني مشروع اختبار التصدير الكبير من tests/fixtures/export-project/project.json.

   المشكلة اللي الملف ده بيحلها: اختبار الدخان القديم كان بيولّد مقطع واحد ١٠٨٠p ويصدّره،
   فمشروع مونتاج حقيقي (مسارات كتير، صور، نصوص عربي/إنجليزي، انتقالات، مؤثر، صوت) ما كانش
   بيلمس مسار التصدير خالص. المشروع هنا ثابت ومحفوظ في الريبو، والوسائط اللي بتتقله
   (فيديو ١٠٨٠p وصور وصوت) بتتولّد بـffmpeg وقت التشغيل — فمفيش ملفات ضخمة في الريبو.

   الاستخدام:
     node tests/fixtures/export-project/make-fixture.mjs
     node tests/fixtures/export-project/make-fixture.mjs --out /tmp/goby-export-fixture
     node tests/fixtures/export-project/make-fixture.mjs --ffmpeg "release/win-unpacked/resources/ffmpeg/ffmpeg.exe"
     node tests/fixtures/export-project/make-fixture.mjs --check-only     # يتحقق من project.json بس
     node tests/fixtures/export-project/make-fixture.mjs --force          # يعيد توليد الوسائط

   اللي بيطلع:
     <out>/media/fixture-vid-{1,2,3}.webm   ١٠٨٠p ٣٠fps VP8 (Chromium بيفكها من غير كوديك مدفوع)
     <out>/media/fixture-img-{1,2}.png      ١٩٢٠×١٠٨٠
     <out>/media/fixture-tone.wav           ٤٤ ثانية ٤٨kHz ستيريو
     <out>/export-fixture.gobymon           ملف مشروع Goby mon حقيقي (MAGIC + هيدر + وسائط)
     <out>/fixture-manifest.json            الأرقام المتوقعة اللي اختبار التصدير بيتحقق منها

   الوسائط كلها من مولّدات ffmpeg المدمجة (lavfi) — مجانية بالكامل ومفيش أي أصل محمي. */
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '..', '..', '..');
const PROJECT_FILE = path.join(HERE, 'project.json');

const args = process.argv.slice(2);
const opt = (k, d) => { const i = args.indexOf('--' + k); return i >= 0 ? args[i + 1] : d; };
const has = (k) => args.includes('--' + k);

const OUT = path.resolve(opt('out', path.join(HERE, 'build')));
const MEDIA = path.join(OUT, 'media');
const FORCE = has('force');
const CHECK_ONLY = has('check-only');

function ffmpegBin() {
  const cand = [
    opt('ffmpeg', ''),
    process.env.FFMPEG || '',
    path.join(ROOT, 'resources', 'ffmpeg', 'ffmpeg.exe'),
    path.join(ROOT, 'resources', 'ffmpeg', 'ffmpeg'),
    'ffmpeg',
  ].filter(Boolean);
  for (const c of cand) {
    if (c === 'ffmpeg') return c;
    try { if (fs.existsSync(c)) return c; } catch (e) {}
  }
  return 'ffmpeg';
}

function fail(msg) {
  console.error('✖ ' + msg);
  process.exit(1);
}

function ff(bin, argv) {
  const r = spawnSync(bin, argv, { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });
  if (r.error) fail('ffmpeg ما اشتغلش (' + bin + '): ' + r.error.message);
  if (r.status !== 0) {
    const tail = String(r.stderr || '').split('\n').slice(-8).join('\n');
    fail('ffmpeg رجع كود ' + r.status + '\n' + tail);
  }
  return String(r.stderr || '');
}

/* مدة الملف من ffmpeg -i (ffprobe مش بيتشحن مع البرنامج، فبنقرا من ستريم الخطأ) */
function mediaDur(bin, file) {
  const r = spawnSync(bin, ['-hide_banner', '-i', file], { encoding: 'utf8' });
  const txt = String(r.stderr || '');
  const m = txt.match(/Duration:\s*(\d+):(\d+):(\d+(?:\.\d+)?)/);
  if (!m) fail('مش قادر أقرا مدة ' + file);
  return (+m[1]) * 3600 + (+m[2]) * 60 + (+m[3]);
}

/* ---------------- ١) المشروع: قراءة وتحقق ---------------- */
function readProject() {
  let j;
  try { j = JSON.parse(fs.readFileSync(PROJECT_FILE, 'utf8')); }
  catch (e) { fail('project.json مش مقروء: ' + e.message); }
  const problems = [];
  if (!(j.w >= 1920) || !(j.h >= 1080)) problems.push('المقاس لازم ١٩٢٠×١٠٨٠ على الأقل (واقع ' + j.w + '×' + j.h + ')');
  if (!(j.dur >= 40)) problems.push('المدة لازم ٤٠ ثانية على الأقل (واقعة ' + j.dur + ')');
  if (!Array.isArray(j.tracks) || j.tracks.length < 4) problems.push('محتاج ٤ مسارات على الأقل');
  if (!Array.isArray(j.clips) || !j.clips.length) problems.push('مفيش كليبات');

  const trackIds = new Set((j.tracks || []).map((t) => t.id));
  const used = new Set();
  for (const c of j.clips || []) {
    if (!trackIds.has(c.track)) problems.push('كليب ' + c.id + ' على مسار مش موجود (' + c.track + ')');
    if (!(c.start >= 0) || !(c.dur > 0)) problems.push('كليب ' + c.id + ' مدة/بداية غير صالحة');
    if (c.start + c.dur > j.dur + 1e-6) problems.push('كليب ' + c.id + ' بيعدّي مدة المشروع');
    used.add(c.track);
  }
  if (used.size < 4) problems.push('الكليبات على ' + used.size + ' مسار بس — المطلوب ٤ على الأقل');

  const texts = (j.clips || []).filter((c) => c.type === 'text');
  if (!texts.some((c) => /[\u0600-\u06FF]/.test(c.text || ''))) problems.push('مفيش نص عربي');
  if (!texts.some((c) => /[A-Za-z]/.test(c.text || ''))) problems.push('مفيش نص إنجليزي');

  const trans = (j.clips || []).filter((c) => (c.trIn && c.trIn !== 'none') || (c.trOut && c.trOut !== 'none'));
  if (trans.length < 2) problems.push('محتاج انتقالين على الأقل (واقع ' + trans.length + ')');
  if (!(j.clips || []).some((c) => c.type === 'fx')) problems.push('مفيش مؤثر (كليب fx)');
  if (!(j.clips || []).some((c) => c.type === 'audio')) problems.push('مفيش كليب صوت');
  const vids = (j.clips || []).filter((c) => c.type === 'media' && c.kind === 'video');
  const imgs = (j.clips || []).filter((c) => c.type === 'media' && c.kind === 'image');
  if (vids.length < 1) problems.push('مفيش فيديو');
  if (imgs.length < 1) problems.push('مفيش صور');

  if (problems.length) fail('المشروع مش مطابق لشروط الاختبار:\n  - ' + problems.join('\n  - '));

  const names = new Set();
  for (const c of j.clips) if (c.type === 'media' || c.type === 'audio') {
    const n = c.mediaName || c.name;
    if (!n) problems.push('كليب ' + c.id + ' من غير mediaName');
    else names.add(n);
  }
  if (problems.length) fail('مشروع ناقص أسماء وسائط:\n  - ' + problems.join('\n  - '));

  return { project: j, mediaNames: [...names], stats: { tracks: used.size, clips: j.clips.length, transitions: trans.length, videos: vids.length, images: imgs.length, texts: texts.length } };
}

/* ---------------- ٢) الوسائط: توليد بـffmpeg ---------------- */
function genMedia(bin, need) {
  fs.mkdirSync(MEDIA, { recursive: true });
  const made = {};
  const want = (name, argv, kind) => {
    const file = path.join(MEDIA, name);
    const ok = fs.existsSync(file) && fs.statSync(file).size > 1024 && !FORCE;
    if (!ok) {
      const t0 = Date.now();
      ff(bin, ['-hide_banner', '-y'].concat(argv, [file]));
      console.log('  ✔ ' + name + ' (' + Math.round(fs.statSync(file).size / 1024) + ' كيلو · ' + ((Date.now() - t0) / 1000).toFixed(1) + 'ث)');
    } else {
      console.log('  · ' + name + ' موجود');
    }
    made[name] = { file, kind, size: fs.statSync(file).size, dur: kind === 'image' ? 0 : +mediaDur(bin, file).toFixed(3) };
  };

  const SRC = 'size=1920x1080:rate=30';
  /* ١٠٨٠p ٣٠fps. VP8 (libvpx) مش H.264: بناء ffmpeg اللي بيتشحن LGPL ومفيهوش x264،
     وChromium بيفك VP8 من غير أي كوديك مدفوع. */
  const vargs = (filter) => ['-f', 'lavfi', '-i', filter, '-t', '16',
    '-c:v', 'libvpx', '-b:v', '6M', '-deadline', 'realtime', '-cpu-used', '8', '-pix_fmt', 'yuv420p', '-an'];

  if (need.has('fixture-vid-1.webm')) want('fixture-vid-1.webm', vargs('testsrc2=' + SRC), 'video');
  if (need.has('fixture-vid-2.webm')) want('fixture-vid-2.webm', vargs('mandelbrot=' + SRC), 'video');
  if (need.has('fixture-vid-3.webm')) want('fixture-vid-3.webm', vargs('gradients=' + SRC + ':speed=0.04:c0=0x0b1e3a:c1=0xff7ab6:c2=0x6c8cff'), 'video');
  if (need.has('fixture-img-1.png')) want('fixture-img-1.png', ['-f', 'lavfi', '-i', 'gradients=size=1920x1080:c0=0xffb347:c1=0xff5e62:c2=0x3a1020', '-frames:v', '1'], 'image');
  if (need.has('fixture-img-2.png')) want('fixture-img-2.png', ['-f', 'lavfi', '-i', 'smptehdbars=size=1920x1080', '-frames:v', '1'], 'image');
  if (need.has('fixture-tone.wav')) want('fixture-tone.wav', ['-f', 'lavfi', '-i', 'sine=frequency=440:sample_rate=48000:duration=44',
    '-af', 'volume=0.35,tremolo=f=3:d=0.4', '-ac', '2', '-c:a', 'pcm_s16le'], 'audio');

  for (const n of need) if (!made[n]) fail('مفيش وسيط اسمه ' + n + ' — project.json بيشاور على ملف مش معروف للمولّد');
  return made;
}

/* ---------------- ٣) التغليف: ملف .gobymon حقيقي ---------------- */
/* نفس شكل المشروع اللي البرنامج بيصدّره (app/pstore.js): "GOBYMON1" + u32 طول الهيدر + هيدر JSON + الوسائط. */
function pack(project, media) {
  const order = [];
  for (const c of project.clips) {
    const n = c.mediaName || c.name;
    if (!n) continue;
    if (!order.includes(n)) order.push(n);
  }
  const mediaList = order.map((n) => {
    const m = media[n];
    return { name: n, kind: m.kind, dur: m.dur, size: m.size, type: m.kind === 'video' ? 'video/webm' : m.kind === 'image' ? 'image/png' : 'audio/wav' };
  });
  const head = {
    v: 1, app: 'gobymon', name: project.name || 'GM export fixture',
    json: JSON.stringify(project),
    w: project.w, h: project.h, dur: project.dur, clips: project.clips.length,
    th: '', masks: null, media: mediaList, exported: Date.now(),
  };
  const headBuf = Buffer.from(JSON.stringify(head), 'utf8');
  const len = Buffer.alloc(4); len.writeUInt32LE(headBuf.length, 0);
  const parts = [Buffer.from('GOBYMON1', 'ascii'), len, headBuf];
  for (const m of mediaList) parts.push(fs.readFileSync(media[m.name].file));
  const buf = Buffer.concat(parts);
  const out = path.join(OUT, 'export-fixture.gobymon');
  fs.writeFileSync(out, buf);
  return { out, bytes: buf.length, mediaList };
}

/* ---------------- main ---------------- */
const { project, mediaNames, stats } = readProject();
console.log('مشروع الاختبار: ' + project.w + '×' + project.h + ' · ' + project.dur + 'ث · ' + stats.clips + ' كليب على ' + stats.tracks + ' مسار · ' + stats.transitions + ' انتقال');
if (CHECK_ONLY) { console.log('✔ المشروع مطابق للشروط'); process.exit(0); }

const bin = ffmpegBin();
console.log('ffmpeg: ' + bin);
console.log('المخرجات: ' + OUT);

const media = genMedia(bin, new Set(mediaNames));
const packed = pack(project, media);

const manifest = {
  format: 'goby-export-fixture',
  v: 1,
  builtAt: new Date().toISOString(),
  project: 'tests/fixtures/export-project/project.json',
  gobymon: packed.out,
  bytes: packed.bytes,
  expect: {
    w: project.w, h: project.h, dur: project.dur,
    clips: project.clips.length, tracks: stats.tracks,
    transitions: stats.transitions, videos: stats.videos, images: stats.images, texts: stats.texts,
    minExportBytes: 20 * 1024 * 1024,
  },
  media: packed.mediaList,
};
const manifestFile = path.join(OUT, 'fixture-manifest.json');
fs.writeFileSync(manifestFile, JSON.stringify(manifest, null, 1) + '\n');
console.log('✔ ' + packed.out + ' (' + (packed.bytes / 1048576).toFixed(1) + ' ميجا · ' + packed.mediaList.length + ' وسيط)');
console.log('✔ ' + manifestFile);
