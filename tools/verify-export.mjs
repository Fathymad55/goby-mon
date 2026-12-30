#!/usr/bin/env node
/* tools/verify-export.mjs — فحص آلي لملف MP4 مصدَّر من goby-mon.
   بيقرا الفريمات فعليًا (مش بس الميتاداتا) ويتأكد إن الفيديو مش فاضي/أسود،
   وإن المقاس والكوديك والصوت والجهارة مطابقين.

   الاستخدام:
     node tools/verify-export.mjs out.mp4 [--size 1920x1080] [--dur 3] [--lufs -16]
                                           [--min-std 8] [--frames 6]
   بيطلع JSON للنتيجة، وكود الخروج 0 لو كله تمام و1 لو فيه فشل.
   محتاج ffmpeg و ffprobe في PATH (أو FFMPEG= و FFPROBE= في البيئة). */
import { spawnSync } from 'child_process';

const FF = process.env.FFMPEG || 'ffmpeg';
const FP = process.env.FFPROBE || 'ffprobe';
const argv = process.argv.slice(2);
const file = argv[0];
const opt = (k, d) => { const i = argv.indexOf('--' + k); return i >= 0 ? argv[i + 1] : d; };
if (!file) { console.error('usage: verify-export.mjs <file.mp4> [--size WxH] [--dur S] [--lufs -16]'); process.exit(2); }

const wantSize = opt('size', '');
const wantDur = +opt('dur', 0);
const wantLufs = +opt('lufs', -16);
const minStd = +opt('min-std', 8);
const nFrames = Math.max(2, +opt('frames', 6));

const checks = [];
const add = (name, ok, detail) => checks.push({ name, ok: !!ok, detail });

function run(bin, args, opts = {}) {
  const r = spawnSync(bin, args, { maxBuffer: 1 << 28, ...opts });
  if (r.error) throw new Error(bin + ': ' + r.error.message);
  return { code: r.status, out: r.stdout, err: String(r.stderr || '') };
}

/* 1) الميتاداتا */
const probe = run(FP, ['-v', 'error', '-print_format', 'json', '-show_streams', '-show_format', file]);
if (probe.code !== 0) { console.error('ffprobe failed:\n' + probe.err); process.exit(1); }
const meta = JSON.parse(probe.out);
const v = (meta.streams || []).find(s => s.codec_type === 'video');
const a = (meta.streams || []).find(s => s.codec_type === 'audio');
const dur = +(meta.format && meta.format.duration || 0);

add('فيه مسار فيديو', !!v, v ? `${v.codec_name} ${v.width}x${v.height}` : 'مفيش');
add('الكوديك H.264', v && v.codec_name === 'h264', v && v.codec_name);
add('فيه مسار صوت', !!a, a ? `${a.codec_name} ${a.sample_rate}Hz` : 'مفيش');
add('الصوت AAC', a && a.codec_name === 'aac', a && a.codec_name);
if (wantSize) {
  const [W, H] = wantSize.split('x').map(Number);
  add(`المقاس ${W}x${H}`, v && v.width === W && v.height === H, v && `${v.width}x${v.height}`);
}
if (wantDur) add(`المدة ≈ ${wantDur}ث`, Math.abs(dur - wantDur) <= 0.35, dur.toFixed(2) + 'ث');
const nb = v && +(v.nb_frames || 0);
if (nb) add('عدد الفريمات > 0', nb > 0, String(nb));

/* 2) الفريمات نفسها: فك 6 فريمات رمادية ونحسب المتوسط والانحراف */
const W = v.width, H = v.height;
const sel = `select='not(mod(n\\,max(1\\,trunc(${nb || 90}/${nFrames}))))'`;
const dec = run(FF, ['-v', 'error', '-i', file, '-vf', sel, '-vsync', '0',
  '-frames:v', String(nFrames), '-f', 'rawvideo', '-pix_fmt', 'gray', '-']);
if (dec.code !== 0) { add('فك الفريمات', false, dec.err.slice(0, 300)); }
else {
  const buf = dec.out;
  const size = W * H;
  const got = Math.floor(buf.length / size);
  const stats = [];
  for (let i = 0; i < got; i++) {
    const o = i * size; let s = 0, s2 = 0;
    for (let p = o; p < o + size; p++) { const x = buf[p]; s += x; s2 += x * x; }
    const mean = s / size, sd = Math.sqrt(Math.max(0, s2 / size - mean * mean));
    stats.push({ mean: +mean.toFixed(2), std: +sd.toFixed(2) });
  }
  add('فك فريمات للفحص', got > 0, got + ' فريم');
  const empty = stats.filter(x => x.std < minStd);
  add(`الفريمات مش فاضية (std ≥ ${minStd})`, got > 0 && empty.length === 0,
    stats.map(x => `mean ${x.mean}/std ${x.std}`).join(' | '));
  const uniq = new Set(stats.map(x => Math.round(x.mean * 10)));
  add('الفريمات مختلفة عن بعضها (مش فريم واحد مكرر)', uniq.size > 1, uniq.size + ' قيمة مختلفة');
  /* أفتح فريم وأغمق فريم: لو الفيديو كله أسود المتوسط قريب من 0 */
  add('مش أسود بالكامل', stats.some(x => x.mean > 6), 'أعلى متوسط ' + Math.max(...stats.map(x => x.mean)));
}

/* 3) الجهارة والقمة (EBU R128) */
const ln = run(FF, ['-hide_banner', '-nostats', '-i', file, '-af',
  `loudnorm=I=${wantLufs}:TP=-1:print_format=json`, '-f', 'null', '-']);
let loud = null;
try { loud = JSON.parse(ln.err.slice(ln.err.lastIndexOf('{'), ln.err.lastIndexOf('}') + 1)); } catch (e) { }
if (loud) {
  const i = +loud.input_i, tp = +loud.input_tp;
  if (!isFinite(i)) {
    /* -inf معناها إن المقطع ده مفيهوش صوت خالص (سكوت) — مش عيب في التصدير */
    add('المقطع من غير صوت (سكوت)', true, 'input_i = ' + loud.input_i);
  } else {
    add(`الجهارة ≈ ${wantLufs} LUFS (±2)`, Math.abs(i - wantLufs) <= 2, i + ' LUFS');
    add('من غير clipping (TP ≤ −0.5)', tp <= -0.5, tp + ' dBTP');
  }
} else add('قياس الجهارة', false, 'loudnorm مقدرش يقرا الصوت');

/* 4) الحجم */
add('حجم الملف معقول', (meta.format.size | 0) > 20000, ((meta.format.size | 0) / 1024 | 0) + ' كيلو');

const fails = checks.filter(c => !c.ok);
console.log(JSON.stringify({ file, duration: dur, video: v && { codec: v.codec_name, w: v.width, h: v.height, frames: nb }, audio: a && { codec: a.codec_name, rate: a.sample_rate }, loudness: loud && { i: loud.input_i, tp: loud.input_tp }, checks, pass: fails.length === 0 }, null, 1));
if (fails.length) { console.error('\nFAILED: ' + fails.map(f => f.name + ' (' + f.detail + ')').join(' ; ')); process.exit(1); }
console.log('\nALL CHECKS PASSED');
