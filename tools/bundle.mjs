#!/usr/bin/env node
/* tools/bundle.mjs — يعيد بناء حزم _b/bN.js من ملفات الموديولات.
   التطبيق في المتصفح بيقرأ _b/b1..b9.js (مش الملفات المفردة)، فأي تعديل في موديول
   لازم يتنقل للحزمة. القاعدة اللي بتبني بيها الحزم (مطابقة بايت للنسخة المشحونة):
     لكل موديول: علامة البداية + محتوى الملف + سطر جديد لو ناقص + ";"
   b5 فيها app.js مقسوم: الجزء الأول تحت علامة `app.js` (مصدره app/app.js)،
   والجزء الملزوق في آخر الحزمة بعد physx علامته `app.tail.js` (مصدره app/app.tail.js).
   الترتيب ده هو الترتيب اللي بيتحمّل فعلاً، وبنعيد بناء b5 زي ما هو عشان الـdiff يفضل على قد التعديل بس.
   الاستخدام:  node tools/bundle.mjs [--check]
*/
import fs from 'fs';
import path from 'path';
const APP = path.join(path.dirname(new URL(import.meta.url).pathname), '..', 'app');
const ORDER = {
  b5: ["expsess.js", "sfx.js", "models3d.js", "plates.js", "bus.js", "busedit.js", "busindex.js", "busscene.js", "busmedia.js", "asstdict.js", "assistprofile.js", "assistcraft.js", "assistcaps.js", "assistant.js", "relay-client.js", "bridge.js", "app.js", "modload.js", "fxchain.js", "gradeassist.js", "subjectmask.js", "amask.js", "ffimp.js", "proxy.js", "pvzoom.js", "mb.js", "projinfo.js", "layoutfit.js", "facecore.js", "facepuppet.js", "facepuppet-track.js", "objtrack.js", "otrk-ui.js", "ttsui.js", "asr.js", "tlgest.js", "pstore.js", "vmask.js", "cam3d.js", "cam3presets.js", "worklog.js", "depthstack.js", "expguard.js", "expres.js", "physx.js", "app.tail.js"],
  b6: ["cards.js", "perf.js", "fxpackui.js", "p2d.js", "settings.js", "edit2.js", "edit3.js", "edit4.js", "edit5.js", "edit6.js", "edit7.js", "edit8.js", "draw.js", "edit9.js", "viz.js", "edit10.js", "kfx.js", "matte.js", "mpath.js", "kcurve.js", "assx.js", "sizeest.js", "lutx.js", "scenedet.js", "autocut.js", "beats.js", "noise.js", "remux.js", "freeze.js", "groups.js", "safeareas.js", "nested.js", "parent.js", "mods.js", "a12.js", "audiofx.js", "mg.js", "mp.js", "cv.js", "presets.js", "st-core.js", "st-cpp3d.js", "st-letters3d.js", "animimg.js", "toolmedia.js", "phys2d.js", "st-phys2d.js"],
  b9: ['expv3.js', 'efx-ae.js']
};
const HEADER = n => `/* ==== ${n} ==== */\n`;
function read(p){ return fs.readFileSync(path.join(APP, p), 'utf8'); }
function bundle(names){
  let out = '';
  for (const n of names) { const s = read(n); out += HEADER(n) + s + (s.endsWith('\n') ? '' : '\n') + ';\n'; }
  return out;
}
function markersOf(txt){
  const out = []; txt.split('\n').forEach(l => { const m = l.match(/^\/\* ==== (.+) ==== \*\/$/); if (m) out.push(m[1]); });
  return out;
}
const check = process.argv.includes('--check');
for (const b of Object.keys(ORDER)) {
  const file = path.join(APP, '_b', b + '.js');
  const old = fs.existsSync(file) ? fs.readFileSync(file, 'utf8') : null;
  const cur = old ? markersOf(old) : null;
  if (cur && cur.join('|') !== ORDER[b].join('|')) {
    console.error(`${b}: manifest مختلف عن الحزمة الموجودة — مش هلمسها`);
    process.exitCode = 2; continue;
  }
  const next = bundle(ORDER[b]);
  if (check) {
    const same = next === old;
    console.log(`${b}: ${same ? 'مطابقة' : 'مختلفة'}`);
    /* --check لازم يرجع كود خروج 1 لو فيه حزمة مختلفة، وإلا البوابة (tools/gate.mjs)
       هتعدّي وهي فاكرة إن كل حاجة تمام. */
    if (!same) process.exitCode = 1;
    continue;
  }
  if (next !== old) { fs.writeFileSync(file, next); console.log(`${b}: اتبنت (${ORDER[b].length} موديول)`); }
  else console.log(`${b}: زي ما هي`);
}

/* الحزم اللي مش في ORDER (b1..b4, b7, b8) كانت مش متفحوصة خالص: b7 فيها st-tsc.js
   وb3 فيها uilayout.js، وأي تعديل عليهم من غير sync كان بيوصل للمستخدم غير المصدر
   والبواية تعدّي. هنا بنعيد بناء كل حزمة موجودة من المانيفست اللي جواها نفسها ونقارن. */
const BDIR = path.join(APP, '_b');
if (fs.existsSync(BDIR)) {
  const extra = fs.readdirSync(BDIR).filter(f => /^b\d+\.js$/.test(f)).sort((a, c) => a.localeCompare(c, 'en', {numeric: true}));
  for (const f of extra) {
    const name = f.replace(/\.js$/, '');
    if (ORDER[name]) continue;                       /* اتفحصت فوق بالمانيفست الرسمي */
    const file = path.join(BDIR, f);
    const old = fs.readFileSync(file, 'utf8');
    const mods = markersOf(old);
    if (!mods.length) { console.log(`${name}: مفيش مانيفست جوه الحزمة — اتخطّت`); continue; }
    const missing = mods.filter(m => !fs.existsSync(path.join(APP, m)));
    if (missing.length) { console.error(`${name}: موديولات مش موجودة في المصدر — ${missing.slice(0,4).join(', ')}`); process.exitCode = 1; continue; }
    const next = bundle(mods);
    if (check) {
      const same = next === old;
      console.log(`${name}: ${same ? 'مطابقة' : 'مختلفة'} (${mods.length} موديول)`);
      if (!same) process.exitCode = 1;
      continue;
    }
    if (next !== old) { fs.writeFileSync(file, next); console.log(`${name}: اتبنت (${mods.length} موديول)`); }
    else console.log(`${name}: زي ما هي`);
  }
}
