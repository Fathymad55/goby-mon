#!/usr/bin/env node
/* tools/version.mjs — رقم نسخة واحد في مكان واحد.

   app/version.json هو المصدر الوحيد لرقم النسخة. كل الأرقام التانية بتتولد منه:
     - ختم window.BUILD_VERSION في app/app.js  (النسخة اللي الكود الشغال اتبني منها)
     - نفس الختم جوه الحزمة اللي بتتحمّل فعلاً app/_b/b5.js
     - version في package.json (اللي electron-updater بيقراه)

   الاستخدام:
     node tools/version.mjs              # فحص: كود خروج 1 لو فيه رقم مش مطابق
     node tools/version.mjs --check
     node tools/version.mjs --sync       # يكتب رقم version.json في كل الأماكن التانية
     node tools/version.mjs --set 0.99.473   # يغيّر الرقم في version.json ويزامن الباقي
*/
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const VJSON = path.join(ROOT, 'app', 'version.json');
const PKG = path.join(ROOT, 'package.json');
const STAMP_FILES = [path.join(ROOT, 'app', 'app.js'), path.join(ROOT, 'app', '_b', 'b5.js')];
const STAMP_RE = /window\.BUILD_VERSION="([^"]*)";/;

const args = process.argv.slice(2);
const setIdx = args.indexOf('--set');
const NEW = setIdx >= 0 ? args[setIdx + 1] : null;
const SYNC = args.includes('--sync') || !!NEW;

const vj = JSON.parse(fs.readFileSync(VJSON, 'utf8'));
const pkg = JSON.parse(fs.readFileSync(PKG, 'utf8'));

if (NEW && !/^\d+(\.\d+){1,3}$/.test(NEW)) { console.error('رقم غير صالح: ' + NEW); process.exit(2); }
if (NEW) { vj.version = NEW; fs.writeFileSync(VJSON, JSON.stringify(vj, null, 2) + '\n'); }

const rows = [];
const push = (where, val, ok, note) => rows.push({ where, val, ok, note });

push('app/version.json (المصدر)', vj.version, true, '');
for (const f of STAMP_FILES) {
  const txt = fs.readFileSync(f, 'utf8');
  const m = txt.match(STAMP_RE);
  const rel = path.relative(ROOT, f);
  if (!m) { push(rel + ' (ختم BUILD_VERSION)', '—', false, 'الختم مش موجود'); continue; }
  push(rel + ' (ختم BUILD_VERSION)', m[1], m[1] === vj.version, m[1] === vj.version ? '' : 'مختلف عن version.json');
}
push('package.json (version)', pkg.version, pkg.version === vj.version, pkg.version === vj.version ? '' : 'مختلف عن version.json');

if (SYNC) {
  for (const f of STAMP_FILES) {
    let txt = fs.readFileSync(f, 'utf8');
    if (!STAMP_RE.test(txt)) { console.error('مفيش ختم في ' + f); process.exit(2); }
    txt = txt.replace(STAMP_RE, `window.BUILD_VERSION="${vj.version}";`);
    fs.writeFileSync(f, txt);
  }
  if (pkg.version !== vj.version) { pkg.version = vj.version; fs.writeFileSync(PKG, JSON.stringify(pkg, null, 2) + '\n'); }
  console.log('اتزامن على ' + vj.version);
}

let bad = 0;
for (const r of rows) { if (!r.ok) bad++; console.log((r.ok ? '✔ ' : '✖ ') + r.where + ': ' + r.val + (r.note ? ' — ' + r.note : '')); }
if (SYNC) { console.log('الفحص بعد المزامنة:'); process.exit(0); }
console.log(bad ? `✖ ${bad} رقم مش مطابق للنسخة ${vj.version}` : `✔ كل الأرقام على ${vj.version}`);
process.exit(bad ? 1 : 0);
