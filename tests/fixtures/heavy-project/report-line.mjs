#!/usr/bin/env node
/* report-line.mjs — بيحوّل تقرير التصدير لسطر واحد بيتقرا من غير تسجيل دخول.
   الاستخدام:
     node report-line.mjs <heavy|standard> <path-to-json>
   بيطبع سطر واحد فيه الأرقام المهمة (الحجم، الزمن، فريم/ثانية، المشفّر، الرام).
   السبب: لوج الـActions والـartifacts محتاجين توكن، والـannotation لأ — فالسطر ده
   بيتحول لـ::notice على الـrun. */
import fs from 'fs';

const [kind, file] = process.argv.slice(2);
if (!file || !fs.existsSync(file)) {
  console.log('مفيش تقرير في ' + (file || '(مسارات فاضية)'));
  process.exit(0);
}
const d = JSON.parse(fs.readFileSync(file, 'utf8'));
const mb = (b) => (Math.round(((b || 0) / 1048576) * 10) / 10);
const min = (ms) => (Math.round(((ms || 0) / 60000) * 10) / 10);

if (kind === 'heavy') {
  const ex = d.export || {};
  const last = ex.last || {};
  const ram = d.ram || {};
  const f = d.file || {};
  const fps = last.secs ? Math.round(((last.frames || 0) / last.secs) * 10) / 10 : null;
  const parts = [
    'الحجم=' + mb(f.bytes) + 'MB',
    'زمن_التصدير=' + min(d.exportWallMs) + 'د',
    'فريمات=' + (last.frames ?? '?'),
    'ثواني_ترميز=' + (last.secs ?? '?'),
    'fps=' + (fps ?? '?'),
    'مشفّر=' + (last.hwName || (last.hw ? 'عتادي' : 'برمجي')),
    'hw=' + (last.hw ?? '?'),
    'رام_أول=' + Math.round(ram.first || 0),
    'رام_قمّة=' + Math.round(ram.peak || 0),
    'رام_آخر=' + Math.round(ram.last || 0),
    'قراءات=' + (ram.samples ?? 0),
    'خطأ=' + (ex.threw || ex.harnessError || 'لا'),
  ];
  console.log(parts.join(' · '));
} else {
  const e = d.export || {};
  const enc = d.encoder || {};
  const ram = d.ram || {};
  const parts = [
    'الحجم=' + mb(e.bytes) + 'MB',
    'مشفّر=' + (enc.name || '?'),
    'hw=' + (enc.hw ?? '?'),
    'fps=' + (enc.fps ?? '?'),
    'فريمات=' + (enc.frames ?? '?'),
    'رام_قمّة=' + (ram.maxMB ?? '?'),
    'حد_الرام=' + (ram.limitMB ?? '?'),
    'النتيجة=' + (d.ok ? 'نجح' : 'فشل'),
    'السبب=' + (d.err || 'لا'),
  ];
  console.log(parts.join(' · '));
}
