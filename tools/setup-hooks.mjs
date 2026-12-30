#!/usr/bin/env node
/* tools/setup-hooks.mjs — يفعّل بوابة الدفع من غير ما حد يفتكر يظبطها.

   الريبو فيه مجلد .githooks فيه pre-push. السكربت ده:
     1) يخلي git يستخدم .githooks بدل .git/hooks  (git config core.hooksPath)
     2) يخلي سكربتات الـhooks قابلة للتنفيذ (chmod +x) — git بيتجاهل hook مش executable

   بيتنادى تلقائيًا من "npm install" (سكربت prepare)، والأمر اليدوي:  npm run hooks
*/
import { execFileSync } from 'child_process';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const DIR = path.join(ROOT, '.githooks');

try {
  execFileSync('git', ['rev-parse', '--git-dir'], { cwd: ROOT, stdio: 'ignore' });
} catch (e) {
  console.log('مش ريبو git — مفيش حاجة تتعمل.');
  process.exit(0);
}
if (!fs.existsSync(DIR)) {
  console.log('مفيش مجلد .githooks — مفيش حاجة تتعمل.');
  process.exit(0);
}

execFileSync('git', ['config', 'core.hooksPath', '.githooks'], { cwd: ROOT, stdio: 'inherit' });

let n = 0;
for (const f of fs.readdirSync(DIR)) {
  try { fs.chmodSync(path.join(DIR, f), 0o755); n++; } catch (e) {}
}

console.log('✔ بوابة الدفع اتفعّلت: core.hooksPath = .githooks (' + n + ' hook).');
console.log('  الفحص اليدوي:  node tools/gate.mjs');
