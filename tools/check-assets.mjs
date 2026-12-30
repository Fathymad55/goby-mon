#!/usr/bin/env node
/* tools/check-assets.mjs — كل مرجع محلي في app/index.html لازم يقابل ملف موجود.

   ليه: سطر <script src="..."> بيشاور على ملف مش موجود بيفشل بصمت — التطبيق بيفتح
   ناقص ومحدش بيعرف ليه، وده بيعدّي أي فحص تاني (الحزم ممكن تكون سليمة تمامًا).

   بيفحص:
     - src="..." و href="..." في app/index.html، مع تجاهل http(s):// و // و data: و #…
     - نفس الحاجة في app/_b/*.js (لو حزمة بتعمل load لملف جانبي)

   بيطبع كل مرجع ناقص، ويرجع كود خروج 1 لو فيه أي واحد.
   الاستخدام:  node tools/check-assets.mjs
*/
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const APP = path.join(ROOT, 'app');

const SKIP = /^(https?:)?\/\/|^data:|^blob:|^mailto:|^tel:|^javascript:|^#|^$/;

function refsOf(file) {
  const txt = fs.readFileSync(file, 'utf8');
  const out = [];
  const re = /\b(?:src|href)\s*=\s*["']([^"']+)["']/g;
  let m;
  while ((m = re.exec(txt))) out.push(m[1]);
  return out;
}

const targets = [path.join(APP, 'index.html')];
const bdir = path.join(APP, '_b');
if (fs.existsSync(bdir)) {
  for (const f of fs.readdirSync(bdir)) if (f.endsWith('.js')) targets.push(path.join(bdir, f));
}

const missing = [];
let checked = 0;
for (const file of targets) {
  if (!fs.existsSync(file)) continue;
  /* المسارات كلها بتتحل من جذر app/ لأن الصفحة اللي بتشغّل الحزم هي app/index.html */
  const base = APP;
  for (const ref of refsOf(file)) {
    if (SKIP.test(ref)) continue;
    if (ref.includes('${')) continue;              /* مسار مبني في وقت التشغيل */
    const clean = ref.split('?')[0].split('#')[0];
    if (!clean) continue;
    checked++;
    const p = path.resolve(base, clean);
    if (!fs.existsSync(p)) missing.push(`${path.relative(ROOT, file)} → ${ref}`);
  }
}

if (missing.length) {
  console.log(`✖ مراجع ناقصة (${missing.length} من ${checked}):`);
  for (const x of missing) console.log('   ' + x);
  process.exit(1);
}
console.log(`✔ كل المراجع المحلية موجودة (${checked} مرجع في ${targets.length} ملف).`);
