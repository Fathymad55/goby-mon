#!/usr/bin/env node
/* i18n-check.mjs — عدّ النصوص العربية في الواجهة اللي لسه مش متغطية بالترجمة.
   Usage: node tools/i18n-check.mjs [--list] [--json]
   Exit code 1 لو فيه نص ناقص، 0 لو كله متغطي. */
import fs from 'fs';
import path from 'path';

const ROOT = path.resolve(process.argv[2] && !process.argv[2].startsWith('--') ? process.argv[2] : '.');
const APP = path.join(ROOT, 'app');
const AR = /[\u0600-\u06FF\u0750-\u077F\uFB50-\uFDFF\uFE70-\uFEFF]/;
const LIST = process.argv.includes('--list');
const JSONOUT = process.argv.includes('--json');

/* 1) الترجمة: نحمّل الباك والرولز في ساندبوكس */
const packSrc = fs.readFileSync(path.join(APP, 'gm-i18n-pack.js'), 'utf8');
const sandbox = { window: {} };
const stubDoc = { addEventListener() {}, body: {}, querySelectorAll() { return []; }, createElement() { return {}; } };
try {
  new Function('window', 'document', 'setTimeout', 'setInterval', 'MutationObserver', 'console', packSrc)(
    sandbox.window, stubDoc, () => 0, () => 0, function () { this.observe = () => {}; }, { warn() {}, log() {} });
} catch (e) {
  /* بعض الأجزاء بتشتغل وقت التحميل بس في المتصفح — بنقرأ الباك بأي حال */
}
const PACK = sandbox.window.GM_I18N_PACK || {};
const RULES = sandbox.window.GM_I18N_RULES || [];
const arSet = new Set();
for (const k in PACK) { const p = PACK[k]; if (p && p[0]) arSet.add(String(p[0]).trim()); }
const ruleRes = [];
for (const r of RULES) { try { ruleRes.push(new RegExp(r[0])); } catch (e) {} }

/* 2) المصادر: كل ملفات الواجهة ما عدا ملفات الترجمة نفسها */
const SKIP = /^(gm-i18n\.js|gm-i18n-pack\.js|i18n\.js|i18n-words\.js|trans\d*\.js|quran\.js)$/;   /* quran.js = نص قرآني، مش واجهة */
const files = fs.readdirSync(APP).filter(f => /\.(js|html)$/.test(f) && !SKIP.test(f));
const found = new Map();   // نص -> [{file,line}]
const tpls = new Map();    // قالب فيه متغيّر -> [{file,line}]
function addTpl(txt, file, line) {
  let s = String(txt).replace(/\s+/g, ' ').trim();
  if (!s || !AR.test(s) || s.length > 400) return;
  if (!tpls.has(s)) tpls.set(s, []);
  const arr = tpls.get(s);
  if (arr.length < 3) arr.push({ file, line });
}

function add(txt, file, line) {
  let s = String(txt).replace(/\s+/g, ' ').trim();
  if (!s || !AR.test(s)) return;
  if (s.length > 400) return;
  if (!found.has(s)) found.set(s, []);
  const arr = found.get(s);
  if (arr.length < 4 && !arr.some(x => x.file === file && x.line === line)) arr.push({ file, line });
}

function tokenize(src) {
  /* مستخرج نصوص حقيقي: بيتخطى التعليقات وبيقرا النصوص بعلامات اقتباس واحدة/مزدوجة/backtick (متعددة السطور) */
  const out = [];
  let i = 0, line = 1, n = src.length;
  const push = (str, ln) => out.push({ s: str, line: ln });
  while (i < n) {
    const ch = src[i], nx = src[i + 1];
    if (ch === '\n') { line++; i++; continue; }
    if (ch === '/' && nx === '/') { while (i < n && src[i] !== '\n') i++; continue; }
    if (ch === '/' && nx === '*') { i += 2; while (i < n && !(src[i] === '*' && src[i + 1] === '/')) { if (src[i] === '\n') line++; i++; } i += 2; continue; }
    if (ch === '\'' || ch === '"' || ch === '`') {
      const q = ch, startLine = line; let j = i + 1, buf = '';
      while (j < n) {
        const cj = src[j];
        if (cj === '\\') { buf += src[j + 1] || ''; j += 2; continue; }
        if (cj === q) break;
        if (cj === '\n') { line++; if (q !== '`') break; }
        buf += cj; j++;
      }
      push(buf, startLine);
      i = j + 1; continue;
    }
    i++;
  }
  return out;
}

function looksLikeCode(s) {
  if (s.length < 2) return true;
  if (/[<>{}]/.test(s)) return true;                                   /* ماركب/CSS */
  if (/=>|\bfunction\b|\breturn\b|\bconst\b|\blet\b|\bvar\b|document\.|window\.|\.style/.test(s)) return true;
  if (/;\s*$/.test(s)) return true;
  if (/rgba?\(|var\(|#[0-9a-fA-F]{3,8}\b|\b\d+px\b/.test(s)) return true;
  if (/^[\s\d.,:%+\-*/()\s]+$/.test(s)) return true;
  if (/^https?:/.test(s)) return true;
  if (/\.(js|css|png|jpg|jpeg|webp|svg|json|mp4)\b/.test(s)) return true;
  return false;
}


function scanFragment(src, file, baseLine) {
  /* نص بين وسوم */
  const clean = src.replace(/\$\{[^}]*\}/g, ' ');
  clean.split(/<[^>]*>/).forEach(seg => {
    const t = seg.replace(/\s+/g, ' ').trim();
    if (t && AR.test(t) && t.length >= 2) add(t, file, baseLine);
  });
  /* خصائص ظاهرة */
  const re = /\b(title|placeholder|aria-label|alt|data-tip|value)="([^"]*)"/g;
  let m;
  while ((m = re.exec(clean))) {
    const t = m[2].replace(/\s+/g, ' ').trim();
    if (t && AR.test(t)) add(t, file, baseLine);
  }
}

function scanJs(src, file) {
  for (const tok of tokenize(src)) {
    /* نص فيه ${} = قالب متغيّر: بيتغطى بقاعدة مش بمفتاح، فبنسجّله في قايمة الرولز */
    if (tok.s.indexOf('<') >= 0) {          /* ماركب جوه قالب: نستخرج النص والخصائص منه */
      scanFragment(tok.s, file, tok.line);
      continue;
    }
    if (/\$\{/.test(tok.s)) {
      const tpl = tok.s.replace(/\$\{[^}]*\}/g, '@');
      if (AR.test(tpl) && !looksLikeCode(tpl)) addTpl(tpl, file, tok.line);
      continue;
    }
    if (looksLikeCode(tok.s)) continue;
    if (!AR.test(tok.s)) continue;
    add(tok.s, file, tok.line);
  }
}
function scanHtml(src, file) {
  const lines = src.split('\n');
  lines.forEach((ln, i) => {
    if (/^\s*<!--/.test(ln)) return;
    // نص بين وسوم
    const t = ln.replace(/<[^>]*>/g, '\u0001');
    t.split('\u0001').forEach(seg => { if (AR.test(seg)) add(seg, file, i + 1); });
    // خصائص ظاهرة
    const re = /\b(title|placeholder|aria-label|alt|data-tip|value)="([^"]*)"/g;
    let m;
    while ((m = re.exec(ln))) if (AR.test(m[2])) add(m[2], file, i + 1);
  });
}

for (const f of files) {
  const src = fs.readFileSync(path.join(APP, f), 'utf8');
  if (f.endsWith('.js')) scanJs(src, f); else scanHtml(src, f);
}

/* 3) التغطية */
const missing = [], byRule = [];
for (const [s, where] of found) {
  if (arSet.has(s)) continue;
  if (ruleRes.some(re => re.test(s))) { byRule.push(s); continue; }
  missing.push({ text: s, where });
}
missing.sort((a, b) => a.text.localeCompare(b.text, 'ar'));

if (JSONOUT) {
  console.log(JSON.stringify({ files: files.length, unique: found.size, covered: found.size - missing.length - byRule.length, byRule: byRule.length, missing: missing.length, templates: tpls.size, list: missing }, null, 1));
} else {
  console.log(`ملفات الواجهة المفحوصة: ${files.length}`);
  console.log(`نصوص عربية مختلفة: ${found.size}`);
  console.log(`متغطية بمفتاح: ${found.size - missing.length - byRule.length}`);
  console.log(`متغطية بقاعدة: ${byRule.length}`);
  console.log(`ناقصة: ${missing.length}`);
  console.log(`قوالب فيها متغيّر (محتاجة قاعدة): ${tpls.size}`);
  if (LIST) missing.forEach(m => console.log(`  ${m.text}   [${m.where.map(w => w.file + ':' + w.line).join(', ')}]`));
}
process.exit(missing.length ? 1 : 0);
