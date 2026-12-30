#!/usr/bin/env node
/* tools/gate.mjs — بوابة المزامنة: المصدر ↔ الحزمة اللي بتتحمّل فعلاً.

   التطبيق في المتصفح بيقرأ app/_b/b1..b9.js. أي تعديل في app/*.js من غير الحزمة
   مش بيوصل للمستخدم — والبوابة دي هي اللي بتمنع الدفع في الحالة دي.

   بتشغّل فحصين وترجع كود خروج 1 لو أي واحد فيهم فشل:
     1) node tools/sync-bundle.mjs    — كل موديول في المصدر يطابق نسخته في الحزمة
     2) node tools/bundle.mjs --check — كل حزمة تتبني بايت-بايت من موديولاتها

   بتتنادى من:
     - .githooks/pre-push            (بتوقف الدفع)
     - .github/workflows/gate.yml    (على كل دفعة وPR)

   الاستخدام اليدوي:  node tools/gate.mjs
*/
import { spawnSync } from 'child_process';
import path from 'path';
import { fileURLToPath } from 'url';

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');

const STEPS = [
  ['المصدر ↔ الحزمة (sync-bundle)', ['tools/sync-bundle.mjs']],
  ['بناء الحزم من المصدر (bundle --check)', ['tools/bundle.mjs', '--check']],
];

let bad = 0;
for (const [label, args] of STEPS) {
  const r = spawnSync(process.execPath, args, { cwd: ROOT, encoding: 'utf8' });
  const out = ((r.stdout || '') + (r.stderr || '')).trim();
  const ok = r.status === 0;
  console.log((ok ? '✔ ' : '✖ ') + label);
  if (out) console.log(out.split('\n').map(l => '   ' + l).join('\n'));
  if (!ok) bad++;
}

if (bad) {
  console.log('');
  console.log('✖ البوابة فشلت (' + bad + ' من ' + STEPS.length + '): الحزمة اللي بتتحمّل مختلفة عن المصدر.');
  console.log('  الموديول ده في أنهي حزمة:  node tools/sync-bundle.mjs --list');
  console.log('  بعد المراجعة:              node tools/sync-bundle.mjs --fix <اسم-الموديول>');
  console.log('  القاعدة: الحزمة هي الأصل لأنها اللي بتشتغل، والمصدر يتبعها.');
  process.exit(1);
}
console.log('');
console.log('✔ البوابة عدّت: المصدر والحزم متزامنين.');
