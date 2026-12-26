#!/usr/bin/env node
/* build.mjs — خطوة البناء (المرحلة الأولى من التحديث التدريجي)
   ==================================================================
   الهدف: مخرج واحد قابل للتشغيل من نفس الملفات المصدرية، بدون أي تغيير في السلوك،
   مع بوابة ترفض البناء لو حاجة اتكسرت:

     1) كل <script src> في index.html لازم يكون موجود على الديسك
     2) كل ملف لازم يعدّي التحليل (esbuild transform) — أي خطأ سينتاكس يوقف البناء
     3) مفيش سكربت متكرر في index.html
     4) كل ملفات .js في الجذر لازم تكون مذكورة في index.html (تقرير، مش إيقاف)

   المخرج: build/ — نسخة كاملة من المشروع مع JS مصغّر، ونفس ترتيب السكربتات،
   وbuild/build.json فيه بصمة البناء. tests/parity.py بيشغّل بوابة smoke على
   المصدر وعلى build/ ويقارن، فأي فرق سلوك بينهم بيوقف المرحلة.

   التشغيل:  node build.mjs            (أو npm run build)
             node build.mjs --check    (تحقق فقط، من غير كتابة)
*/
import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { fileURLToPath } from "node:url";
import * as esbuild from "esbuild";

const ROOT = path.dirname(fileURLToPath(import.meta.url));
const OUT = path.join(ROOT, "build");
const CHECK_ONLY = process.argv.includes("--check");
const SKIP_DIRS = new Set([".git", "node_modules", "build", "dist", ".tmp"]);
const SKIP_FILES = new Set([".DS_Store"]);
/* جسر الوحدات في المخرج: app.js بيتحوّل لسكربت كلاسيكي، فأي وحدة بتستورد منه
   كانت بتتحوّل لـrequire() وهو مش موجود في المتصفح. الشيم ده بيرجّع نفس الكائن
   اللي app.js بيعرّف عليه getters، فالقراءة وقت الاستخدام والترتيب مش مهم. */
const BRIDGE_SHIM = "var require=function(p){var M=globalThis.__MODS||(globalThis.__MODS={});var k=String(p||'').replace(/^\\.\\//,'');return M[k]||(M[k]={})};\n";

/* أسماء التصدير في ملف: export {a, b as c} + export const/let/function/class */
function exportPairs(src) {
  const out = [];
  const seen = new Set();
  const add = (local, name) => { if (!seen.has(name)) { seen.add(name); out.push({ local, name }); } };
  const re1 = /^export\s*\{([^}]*)\}/gm;
  let m;
  while ((m = re1.exec(src))) {
    m[1].split(",").map((t) => t.trim()).filter(Boolean).forEach((t) => {
      const p2 = t.split(/\s+as\s+/);
      if (p2.length === 2) add(p2[0].trim(), p2[1].trim()); else add(t, t);
    });
  }
  const re2 = /^export\s+(?:async\s+function|function|class|const|let|var)\s+([A-Za-z_$][\w$]*)/gm;
  while ((m = re2.exec(src))) add(m[1], m[1]);
  return out;
}

/* كود التسجيل: الملف بيسجّل تصديراته كـgetters على globalThis.__MODS["file.js"]
   (وapp.js كمان على __APPEXPORTS للتوافق). القراءة وقت الاستخدام، فالترتيب مش مهم. */
function bridgeCode(file, pairs) {
  if (!pairs.length) return "";
  const props = pairs.map((p2) => JSON.stringify(p2.name) + ":{get:function(){return " + p2.local + "},enumerable:true}").join(",");
  const key = JSON.stringify(file);
  let out = "\n;try{var __M=globalThis.__MODS||(globalThis.__MODS={});var __E=__M[" + key + "]||(__M[" + key + "]={});Object.defineProperties(__E,{" + props + "})}catch(e){}";
  if (file === "app.js") out += "\n;try{var __A=globalThis.__APPEXPORTS||(globalThis.__APPEXPORTS={});Object.defineProperties(__A,{" + props + "})}catch(e){}";
  return out;
}

const fail = [];
const info = [];

function readIndex() {
  return fs.readFileSync(path.join(ROOT, "index.html"), "utf8");
}
function scriptsOf(html) {
  const out = [];
  const re = /<script\b[^>]*\bsrc="([^"]+)"[^>]*><\/script>/g;
  let m;
  while ((m = re.exec(html))) out.push(m[1]);
  return out;
}

const html = readIndex();
const scripts = scriptsOf(html);
const seen = new Set();
for (const s of scripts) {
  if (seen.has(s)) fail.push(`سكربت متكرر في index.html: ${s}`);
  seen.add(s);
  if (!fs.existsSync(path.join(ROOT, s))) fail.push(`سكربت مذكور ومش موجود: ${s}`);
}

/* كل ملفات JS في الجذر لازم تكون مربوطة — تقرير عشان ما يضيعش ملف بالغلط */
const rootJs = fs.readdirSync(ROOT).filter((f) => f.endsWith(".js") && fs.statSync(path.join(ROOT, f)).isFile());
const orphans = rootJs.filter((f) => !seen.has(f));
if (orphans.length) info.push(`ملفات JS في الجذر ومش مربوطة في index.html (${orphans.length}): ${orphans.join(", ")}`);

/* تحليل كل سكربت — أي خطأ سينتاكس بيوقف البناء */
let totalIn = 0;
let totalOut = 0;
const built = [];
const esmFiles = [];
for (const s of scripts) {
  const abs = path.join(ROOT, s);
  if (!fs.existsSync(abs)) continue;
  const src = fs.readFileSync(abs, "utf8");
  totalIn += Buffer.byteLength(src);
  let code = src;
  /* ملف ES module بيتحوّل لسكربت كلاسيكي في المخرج: المتصفح بيحمّل الوحدات عبر http،
     لكن نسخة ويندوز (Electron) بتفتح index.html من الملف مباشرة (file://) والوحدات
     مش بتشتغل هناك. فالمخرج بيبقى نفس الملفات بلا import/export، بنفس الترتيب. */
  const isEsm = /^\s*(?:export|import)\s/m.test(src);
  /* جسر app.js: بيتضاف على المصدر *قبل* التصغير، عشان esbuild يغيّر أسماء
     المتغيرات في الاتنين مع بعض. لو اتضاف بعد التصغير، الـgetter بيشاور على
     اسم قديم (TABS) مش موجود في المخرج، فأي قارئ بياخد ReferenceError صامت. */
  let jsrc = src;
  {
    const pairs = exportPairs(src);
    if (pairs.length) jsrc = src + bridgeCode(s, pairs);
  }
  try {
    const r = esbuild.transformSync(jsrc, {
      minify: true, target: "es2020", loader: "js", legalComments: "none",
      ...(isEsm ? { format: "iife" } : {})
    });
    code = r.code;
    if (isEsm) esmFiles.push(s);
  } catch (e) {
    fail.push(`خطأ تحليل في ${s}: ${(e && e.message) || e}`);
    continue;
  }
  /* جسر app.js: أي وحدة بتستورد من app.js (اللي بيتحوّل لسكربت كلاسيكي في المخرج)
     كان esbuild بيحوّل الـimport لـrequire() — وهو مش موجود في المتصفح، فالسكربت
     كان بيرمي ReferenceError وما بيتنفذش خالص. الحل: الـimport بقى يقرا من جسر
     globalThis.__APPEXPORTS (getters)، وapp.js بيعرّف الجسر في آخر الملف.
     القراءة بتتم وقت الاستخدام، فالترتيب مش مهم. */
  if (isEsm && /\brequire\(/.test(code)) {
    const bad = [...code.matchAll(/require\("([^"]+)"\)/g)].map((x) => x[1]).filter((x) => !/^\.\/[^/]+\.js$/.test(x));
    if (bad.length) fail.push(`استيراد مش مدعوم في المخرج (${s}): ${[...new Set(bad)].join(", ")} (المسموح: ./ملف.js فقط)`);
    code = BRIDGE_SHIM + code;
  }
  totalOut += Buffer.byteLength(code);
  built.push({ file: s, bytesIn: Buffer.byteLength(src), bytesOut: Buffer.byteLength(code), code });
}

const stamp = {
  version: (() => { try { return JSON.parse(fs.readFileSync(path.join(ROOT, "version.json"), "utf8")).version; } catch { return null; } })(),
  built: new Date().toISOString(),
  scripts: scripts.length,
  bytesIn: totalIn,
  bytesOut: totalOut,
  files: built.map(({ file, bytesIn, bytesOut }) => ({ file, bytesIn, bytesOut })),
  esm: esmFiles
};
stamp.hash = crypto.createHash("sha256").update(JSON.stringify(stamp.files)).digest("hex").slice(0, 16);

if (info.length) info.forEach((l) => console.log("[info] " + l));

if (fail.length) {
  console.error("\nالبناء فشل:");
  fail.forEach((l) => console.error("  ✗ " + l));
  process.exit(1);
}

if (CHECK_ONLY) {
  console.log(`[check] ${scripts.length} سكربت، ${(totalIn / 1024).toFixed(0)}KB مصدر — كله سليم (مفيش كتابة)`);
  process.exit(0);
}

/* مخرج البناء: كل حاجة كبيرة بتبقى لينك للمصدر (مفيش نسخ 800 ميجا)،
   والـJS المصغّر + index.html بس هما الملفات الحقيقية اللي بتتغير.
   كده build/ بيتصرف زي نسخة كاملة من البرنامج، ومفيش نسخة قديمة بتتنسخ بالغلط. */
fs.rmSync(OUT, { recursive: true, force: true });
fs.mkdirSync(OUT, { recursive: true });
const builtMap = new Map(built.map((b) => [b.file, b.code]));
for (const entry of fs.readdirSync(ROOT)) {
  if (SKIP_DIRS.has(entry) || SKIP_FILES.has(entry)) continue;
  const src = path.join(ROOT, entry);
  const dst = path.join(OUT, entry);
  if (entry === "tests") { fs.cpSync(src, dst, { recursive: true }); continue; }
  if (entry === "index.html") continue;                            /* بيتكتب كملف حقيقي تحت */
  if (builtMap.has(entry)) { fs.writeFileSync(dst, builtMap.get(entry)); continue; }
  if (entry.startsWith(".")) continue;                             /* مش جزء من البرنامج */
  /* ملفات .js مش مربوطة في index.html وبتتحمّل بالطلب (fxall، sect): لو هي وحدات
     لازم تتحوّل زي الباقي، وإلا المتصفح بيرمي "Cannot use import statement outside a module" */
  if (entry.endsWith(".js")) {
    const t = fs.readFileSync(src, "utf8");
    if (/^\s*(?:export|import)\s/m.test(t)) {
      try {
        const pairs = exportPairs(t);
        const r = esbuild.transformSync(pairs.length ? t + bridgeCode(entry, pairs) : t, { minify: true, target: "es2020", loader: "js", legalComments: "none", format: "iife" });
        let c = r.code;
        const bad = [...c.matchAll(/require\("([^"]+)"\)/g)].map((x) => x[1]).filter((x) => !/^\.\/[^/]+\.js$/.test(x));
        if (bad.length) fail.push(`استيراد مش مدعوم في المخرج (${entry}): ${[...new Set(bad)].join(", ")}`);
        if (/\brequire\(/.test(c)) c = BRIDGE_SHIM + c;
        fs.writeFileSync(dst, c);
        esmFiles.push(entry);
        continue;
      } catch (e) {
        fail.push(`خطأ تحليل في ${entry}: ${(e && e.message) || e}`);
      }
    }
  }
  fs.symlinkSync(src, dst);
}
/* ختم البناء في index.html المخرج */
let outHtml = html.replace("</head>", `<meta name="goby-build" content="${stamp.hash} v${stamp.version}">\n</head>`);
/* في المخرج كل السكربتات كلاسيكية (الوحدات اتحوّلت فوق) */
outHtml = outHtml.replace(/<script type="module" src="([^"]+)"><\/script>/g, '<script src="$1"></script>');
fs.writeFileSync(path.join(OUT, "index.html"), outHtml);
fs.writeFileSync(path.join(OUT, "build.json"), JSON.stringify(stamp, null, 2));

console.log(`[build] ${scripts.length} سكربت • ${(totalIn / 1024).toFixed(0)}KB → ${(totalOut / 1024).toFixed(0)}KB • hash ${stamp.hash} • ${OUT}`);
