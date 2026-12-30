#!/usr/bin/env node
/* tools/build-win.mjs — مثبّت ويندوز بملف واحد + تحديث تلقائي تفاضلي.

   الاستخدام:
     node tools/build-win.mjs                    # يبني release/Goby-mon-<ver>-setup.exe
     node tools/build-win.mjs --dir              # فولدر مفتوح (بدون مثبّت) للفحص
     node tools/build-win.mjs --publish          # يبني ويرفع Release على GitHub (محتاج GH_TOKEN)
     node tools/build-win.mjs --no-ffmpeg        # من غير ما ينزّل ffmpeg.exe
     node tools/build-win.mjs --no-verify        # يتخطى فحوص ما قبل البناء
     node tools/build-win.mjs --delta <old.exe>  # يقيس حجم التحديث التفاضلي مقابل نسخة قديمة

   اللي بيطلع من غير --dir:
     release/Goby-mon-<ver>-setup.exe        الملف اللي المستخدم بينزّله ويثبّته
     release/Goby-mon-<ver>-setup.exe.blockmap   خريطة البلوكات (التحديث التفاضلي)
     release/latest.yml                      المانيفست اللي electron-updater بيقراه
     release/build-info.json                 أحجام + بصمات للتوثيق

   اختبار الميزات اللي بتستخدم WebGL (MediaPipe / إزالة الخلفية / قناع الفيديو):
   شغّل الحزمة بـ`--use-gl=angle --use-angle=swiftshader`. من غير كده سياق WebGL
   مش بيتعمل، وImageSegmenter بيرمي Event، والرسالة بتطلع «تعذر تحميل MediaPipe»
   وهي مشكلة بيئة مش برنامج. اتأكد الأول من: document.createElement('canvas')
   .getContext('webgl2') !== null.

   ffmpeg: البرنامج بيدوّر على resources/ffmpeg/ffmpeg.exe (main.js: ffmpegPath).
   لو مش موجود والسكربت شغال بنت، بينزّل بناء LGPL ساكن ويفك ffmpeg.exe منه بس.
*/
import fs from 'fs';
import path from 'path';
import zlib from 'zlib';
import crypto from 'crypto';
import { spawnSync } from 'child_process';
import { fileURLToPath } from 'url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const REL = path.join(ROOT, 'release');
const FF_DIR = path.join(ROOT, 'resources', 'ffmpeg');
const FF_EXE = path.join(FF_DIR, 'ffmpeg.exe');
/* بناء LGPL ساكن (ملف واحد، من غير DLL وجانبه): مش GPL، فمفيش مشكلة ترخيص.
   اسم الأصل ثابت لكن محتواه بيتحدث؛ البصمة بتتسجل في build-info.json كل بناء. */
const FF_URL = process.env.GM_FFMPEG_URL ||
  'https://github.com/FFmpeg-Builds/FFmpeg-Builds/releases/download/latest/ffmpeg-n9.1-latest-win64-lgpl-9.1.zip';
const FF_SHA = process.env.GM_FFMPEG_SHA256 || '';   /* فاضي = من غير تحقق مسبق، البصمة تتسجل */

const args = process.argv.slice(2);
const has = (f) => args.includes(f);
const argOf = (f) => { const i = args.indexOf(f); return i >= 0 ? args[i + 1] : null; };
const PUBLISH = has('--publish');
const UNPACKED = has('--dir');
const NO_FFMPEG = has('--no-ffmpeg');
const NO_VERIFY = has('--no-verify');
const DELTA_OLD = argOf('--delta');

const log = (...a) => console.log(...a);
const bad = (m) => { console.error('\n✖ ' + m + '\n'); process.exit(1); };
const mb = (n) => (n / 1048576).toFixed(1) + ' MB';
const sha = (f, alg = 'sha256') => crypto.createHash(alg).update(fs.readFileSync(f)).digest('hex');

function run(cmd, argv, opts = {}) {
  const r = spawnSync(cmd, argv, { cwd: ROOT, stdio: 'inherit', env: { ...process.env, ...(opts.env || {}) } });
  if (r.error) bad(`${cmd}: ${r.error.message}`);
  if (r.status !== 0) bad(`${path.basename(cmd)} ${argv.join(' ')} — كود خروج ${r.status}`);
}

/* ---------- 1) النسخة ---------- */
const VJ = JSON.parse(fs.readFileSync(path.join(ROOT, 'app', 'version.json'), 'utf8'));
const VER = VJ.version;
const PKG = JSON.parse(fs.readFileSync(path.join(ROOT, 'package.json'), 'utf8'));
log(`\n=== بناء ويندوز ${VER} ===`);

if (!NO_VERIFY) {
  if (PKG.version !== VER) bad(`package.json (${PKG.version}) مش مطابق لـ app/version.json (${VER}) — شغّل node tools/version.mjs --sync`);
  /* كل ملف جافاسكريبت بيشتغل في الـmain لازم يعدي node --check */
  const mains = ['main.js', 'preload.js', 'rec-main.js', 'narration-main.js', 'tts.js', 'voicestudio.js'];
  for (const f of mains) {
    const p = path.join(ROOT, f);
    if (!fs.existsSync(p)) bad('ملف ناقص: ' + f);
    const r = spawnSync(process.execPath, ['--check', p], { cwd: ROOT, encoding: 'utf8' });
    if (r.status !== 0) bad(`node --check ${f}\n${r.stderr || ''}`);
  }
  log(`✔ فحص الصيغة: ${mains.length} ملف main سليم · النسخة ${VER} متزامنة`);
}

/* ---------- 2) ffmpeg.exe ---------- */
function ensureFfmpeg() {
  fs.mkdirSync(FF_DIR, { recursive: true });
  if (fs.existsSync(FF_EXE)) {
    const st = fs.statSync(FF_EXE);
    log(`✔ ffmpeg.exe موجود (${mb(st.size)}) — هيتشحن في resources/ffmpeg`);
    return { ok: true, size: st.size, sha256: sha(FF_EXE), fetched: false };
  }
  if (NO_FFMPEG) {
    log('⚠ --no-ffmpeg: المثبّت هيطلع من غير ffmpeg.exe (تحويل MOV/MKV والتصدير الأصلي هيفشل)');
    return { ok: false };
  }
  log('… بننزّل ffmpeg.exe (بناء LGPL ساكن)');
  const zip = path.join(FF_DIR, '_ffmpeg.zip');
  const dl = spawnSync('curl', ['-L', '--fail', '--retry', '2', '-o', zip, FF_URL], { stdio: 'inherit' });
  if (dl.status !== 0 || !fs.existsSync(zip)) {
    log('⚠ تنزيل ffmpeg فشل — هنكمل من غيره. نزّله يدوي في resources/ffmpeg/ffmpeg.exe');
    return { ok: false };
  }
  if (FF_SHA) {
    const got = sha(zip);
    if (got !== FF_SHA) bad(`بصمة ffmpeg مختلفة عن المتوقعة\nمتوقع ${FF_SHA}\nواقع  ${got}`);
  }
  const zipSha = sha(zip);
  /* فك الضغط: unzip على لينكس، tar (bsdtar) على ويندوز */
  const outDir = path.join(FF_DIR, '_x');
  fs.rmSync(outDir, { recursive: true, force: true });
  fs.mkdirSync(outDir, { recursive: true });
  let ex = spawnSync('unzip', ['-q', '-o', zip, '-d', outDir], { stdio: 'inherit' });
  if (ex.error || ex.status !== 0) ex = spawnSync('tar', ['-xf', zip, '-C', outDir], { stdio: 'inherit' });
  if (ex.error || ex.status !== 0) bad('فك ضغط ffmpeg فشل (محتاج unzip أو tar)');
  const found = [];
  (function walk(d) {
    for (const e of fs.readdirSync(d, { withFileTypes: true })) {
      const p = path.join(d, e.name);
      if (e.isDirectory()) walk(p);
      else if (e.name.toLowerCase() === 'ffmpeg.exe') found.push(p);
    }
  })(outDir);
  if (!found.length) bad('مفيش ffmpeg.exe جوه الأرشيف');
  fs.copyFileSync(found[0], FF_EXE);
  fs.rmSync(zip, { force: true });
  fs.rmSync(outDir, { recursive: true, force: true });
  const st = fs.statSync(FF_EXE);
  log(`✔ ffmpeg.exe اتجهّز (${mb(st.size)})`);
  return { ok: true, size: st.size, sha256: sha(FF_EXE), fetched: true, zipSha256: zipSha, url: FF_URL };
}

fs.mkdirSync(FF_DIR, { recursive: true });   /* electron-builder محتاج المجلد موجود */
/* ffmpeg مطلوب في الحالتين: --dir كمان بيتشحن فيه extraResources، وبوابة
   السيلف-تست بتشغّل التطبيق من الفولدر المفتوح فمحتاجاه. */
const ff = ensureFfmpeg();

/* ---------- 3) البناء ---------- */
fs.mkdirSync(REL, { recursive: true });
const cli = path.join(ROOT, 'node_modules', 'electron-builder', 'cli.js');
if (!fs.existsSync(cli)) bad('electron-builder مش متسطّب — شغّل npm install');

const ebArgs = [cli, '--win', '--x64'];
if (UNPACKED) ebArgs.push('--dir');
ebArgs.push('--publish', PUBLISH ? 'always' : 'never');
log(`\n… electron-builder ${ebArgs.slice(2).join(' ')}\n`);
const t0 = Date.now();
run(process.execPath, ebArgs, PUBLISH ? { env: { GH_TOKEN: process.env.GH_TOKEN || process.env.GITHUB_TOKEN || '' } } : {});
const buildSec = ((Date.now() - t0) / 1000).toFixed(0);

/* ---------- 4) التحقق من الناتج ---------- */
function findOne(re, dir = REL) {
  if (!fs.existsSync(dir)) return null;
  const hits = fs.readdirSync(dir).filter((f) => re.test(f)).map((f) => path.join(dir, f));
  hits.sort((a, b) => fs.statSync(b).mtimeMs - fs.statSync(a).mtimeMs);
  return hits[0] || null;
}

const info = {
  version: VER,
  builtAt: new Date().toISOString(),
  buildSeconds: Number(buildSec),
  ffmpeg: ff,
  publish: PUBLISH
};

if (UNPACKED) {
  const dir = path.join(REL, 'win-unpacked');
  if (!fs.existsSync(dir)) bad('مفيش release/win-unpacked بعد البناء');
  const exe = path.join(dir, 'Goby mon.exe');
  if (!fs.existsSync(exe)) bad('مفيش Goby mon.exe في win-unpacked');
  info.exe = { path: path.relative(ROOT, exe), size: fs.statSync(exe).size, sha256: sha(exe) };
  const du = spawnSync('du', ['-sh', dir], { encoding: 'utf8' });
  info.unpackedSize = (du.stdout || '').trim().split(/\s+/)[0] || '?';
  log(`\n✔ فولدر مفتوح: ${info.exe.path} (${mb(info.exe.size)}) — الحجم كله ${info.unpackedSize}`);
} else {
  const setup = findOne(/setup\.exe$/i);
  if (!setup) bad('مفيش مثبّت في release/');
  const map = setup + '.blockmap';
  if (!fs.existsSync(map)) bad('مفيش blockmap جانب المثبّت — التحديث التفاضلي مش هيشتغل');
  const yml = path.join(REL, 'latest.yml');
  if (!fs.existsSync(yml)) bad('مفيش latest.yml — electron-updater مش هيلاقي تحديثات');
  const y = fs.readFileSync(yml, 'utf8');
  if (!/^version:\s*'?"?0\./m.test(y)) bad('latest.yml مفيهوش رقم نسخة');
  if (!y.includes(path.basename(setup))) bad('latest.yml مش بيشاور على المثبّت اللي اتبنى');

  info.installer = { path: path.relative(ROOT, setup), size: fs.statSync(setup).size, sha256: sha(setup), sha512: sha(setup, 'sha512') };
  info.blockmap = { path: path.relative(ROOT, map), size: fs.statSync(map).size };
  info.latestYml = { path: path.relative(ROOT, yml), size: fs.statSync(yml).size };
  log(`\n✔ المثبّت: ${info.installer.path} (${mb(info.installer.size)})`);
  log(`✔ البلوك ماب: ${mb(info.blockmap.size)} · latest.yml ${info.latestYml.size} بايت · البناء ${buildSec}ث`);
}

/* ---------- 5) قياس التحديث التفاضلي (اختياري) ---------- */
if (DELTA_OLD) {
  info.delta = measureDelta(DELTA_OLD, info.installer && path.join(ROOT, info.installer.path));
}

function readBlockmap(p) {
  if (!fs.existsSync(p)) bad('مفيش blockmap: ' + p);
  const buf = fs.readFileSync(p);
  let json = null;
  try { json = JSON.parse(buf.toString('utf8')); } catch (_) {
    try { json = JSON.parse(zlib.gunzipSync(buf).toString('utf8')); } catch (_) { bad('البلوك ماب مش JSON مقروء: ' + p); }
  }
  const out = [];
  for (const f of json.files || []) {
    let off = 0;
    for (const b of f.sizes || []) { out.push({ off, size: b, sum: (f.checksums || [])[out.length] }); off += b; }
  }
  return out;
}

/* نفس منطق electron-updater التفاضلي: أي بلوك جديد بصمته مش موجودة في القديم بيتنزّل */
function measureDelta(oldFile, newFile) {
  const oldMap = readBlockmap(oldFile + '.blockmap');
  const newMap = readBlockmap(newFile + '.blockmap');
  const have = new Set(oldMap.map((b) => b.sum));
  let bytes = 0, blocks = 0;
  for (const b of newMap) if (!have.has(b.sum)) { bytes += b.size; blocks++; }
  const total = newMap.reduce((s, b) => s + b.size, 0);
  const pct = total ? (100 * bytes / total) : 0;
  log(`\n✔ التفاضلي: ${mb(bytes)} من ${mb(total)} (${pct.toFixed(2)}%) — ${blocks} بلوك من ${newMap.length}`);
  return { old: path.basename(oldFile), new: path.basename(newFile), bytes, blocks, totalBlocks: newMap.length, totalBytes: total, percent: Number(pct.toFixed(3)) };
}

fs.writeFileSync(path.join(REL, 'build-info.json'), JSON.stringify(info, null, 2) + '\n');
log(`\n📄 ${path.relative(ROOT, path.join(REL, 'build-info.json'))}\n`);
