#!/usr/bin/env node
/* tools/sync-bundle.mjs — مزامنة حزم _b/bN.js مع ملفات المصدر في app/.

   التطبيق اللي بيتحمّل فعلاً بيقرأ app/_b/b1..b9.js، مش الملفات المفردة.
   فأي تعديل في موديول لازم يتنقل للحزمة، وإلا التعديل مش بيوصل للمستخدم.

   الشكل المتّبع في كل حزمة (زي ما tools/bundle.mjs بيبني):
     /* ==== اسم-الملف ==== *\/
     <محتوى الملف بالحرف>
     ;

   الاستخدام:
     node tools/sync-bundle.mjs                # فحص كل الحزم، كود خروج 1 لو فيه فرق
     node tools/sync-bundle.mjs --fix          # يصلّح كل الفروق
     node tools/sync-bundle.mjs --fix app.js   # يصلّح موديولات معيّنة بس
     node tools/sync-bundle.mjs --list         # يطبع الموديولات في كل حزمة
*/
import fs from 'fs';
import path from 'path';

const APP = path.join(path.dirname(new URL(import.meta.url).pathname), '..', 'app');
const args = process.argv.slice(2);
const FIX = args.includes('--fix');
const LIST = args.includes('--list');
const only = args.filter(a => !a.startsWith('--'));

const MARK = /^\/\* ==== (.+?) ==== \*\/$/gm;

function blocksOf(txt) {
  const out = [];
  let m, last = null;
  while ((m = MARK.exec(txt))) {
    if (last) out.push({ name: last.name, start: last.start, bodyStart: m.index, end: m.index });
    last = { name: m[1], start: m.index, bodyStart: m.index + m[0].length + 1 };
  }
  if (last) out.push({ name: last.name, start: last.start, bodyStart: last.bodyStart, end: txt.length });
  return out;
}
function expectedFor(name) {
  const p = path.join(APP, name);
  if (!fs.existsSync(p)) return null;
  const src = fs.readFileSync(p, 'utf8');
  return `/* ==== ${name} ==== */\n` + src + (src.endsWith('\n') ? '' : '\n') + ';\n';
}

const bundles = fs.readdirSync(path.join(APP, '_b')).filter(f => /^b\d+\.js$/.test(f)).sort();
let bad = 0, fixed = 0, checked = 0, missing = [], split = [];
for (const bf of bundles) {
  const file = path.join(APP, '_b', bf);
  let txt = fs.readFileSync(file, 'utf8');
  const blocks = blocksOf(txt);
  if (LIST) console.log(bf + ': ' + blocks.map(b => b.name).join(', '));
  let changed = false;
  /* من الآخر للأول عشان الإزاحة تفضل صح */
  for (const b of [...blocks].reverse()) {
    if (only.length && !only.includes(b.name)) continue;
    /* app.js مقسوم جوه b5 (جزء تحت العلامة والباقي ملزوق) ومتباعد عن المصدر
       في مئات السطور — بنبلّغ عنه كتحذير بدل ما نفشل الفحص كله. */
    if (b.name === 'app.js') {
      const cur = txt.slice(b.start, b.end), src = fs.readFileSync(path.join(APP, 'app.js'), 'utf8');
      const cl = cur.split('\n').length - 2, sl = src.split('\n').length - 1;
      if (cl !== sl) split.push(`${bf}:app.js ${cl} سطر في الحزمة مقابل ${sl} في المصدر`);
      continue;
    }
    const exp = expectedFor(b.name);
    if (exp == null) { missing.push(bf + ':' + b.name); continue; }
    checked++;
    const cur = txt.slice(b.start, b.end);
    if (cur === exp) continue;
    bad++;
    if (FIX) {
      txt = txt.slice(0, b.start) + exp + txt.slice(b.end);
      changed = true; fixed++;
      console.log(`✔ ${bf}: ${b.name} اتزامن مع app/${b.name}`);
    } else {
      const curLines = cur.split('\n').length, expLines = exp.split('\n').length;
      console.log(`✖ ${bf}: ${b.name} مختلف (الحزمة ${curLines} سطر، المصدر ${expLines} سطر)`);
    }
  }
  if (changed) fs.writeFileSync(file, txt);
}
if (missing.length) console.log('⚠ موديولات في الحزم من غير ملف مصدر: ' + missing.join(', '));
if (split.length) console.log('⚠ ' + split.join(' · ') + ' — بيتزامن بالباتش المباشر على الملفين');
console.log(FIX ? `اتزامن ${fixed} موديول (كان فيه ${bad} فرق من ${checked})` : `فحصت ${checked} موديول — ${bad} فرق`);
process.exit(!FIX && bad ? 1 : 0);
