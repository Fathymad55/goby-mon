/* gm-rec-save-check — حفظ التسجيل على القرص: المجلد بيتعمل، والأسماء مش بتتكرر.
   بيحمّل rec-main.js في Node بستَب لـelectron (مفيش Electron في البيئة)، وبينادي
   نفس الهاندلر اللي البرنامج بينادي عليه. */
import { createRequire } from 'module';
import fs from 'fs'; import os from 'os'; import path from 'path';
const require = createRequire(import.meta.url);
const fails=[]; let pass=0;
const ok=(c,m)=>{ if(c) pass++; else fails.push(m); };

const TMP = fs.mkdtempSync(path.join(os.tmpdir(), 'gm-rec-'));
const handlers = {};
const fakeElectron = {
  app: { getPath: () => TMP, whenReady: () => ({ then: () => {} }) },
  session: { defaultSession: { setDisplayMediaRequestHandler(){}, setPermissionRequestHandler(){} } },
  desktopCapturer: { getSources: async () => [] },
  ipcMain: { handle: (name, fn) => { handlers[name] = fn; } },
  webContents: { fromFrame: () => null },
  shell: { showItemInFolder(){} }
};
const Module = require('module');
const origLoad = Module._load;
Module._load = function (req, parent, isMain) {
  if (req === 'electron') return fakeElectron;
  return origLoad.apply(this, arguments);
};
const REPO = new URL('..', import.meta.url).pathname;
require(path.join(REPO, 'rec-main.js'));
Module._load = origLoad;

ok(!!handlers['rec-save'], 'هاندلر rec-save متسجّل');
ok(!!handlers['rec-dir'], 'هاندلر rec-dir متسجّل');

const dirRes = await handlers['rec-dir']({ sender: { id: 1 } });
ok(dirRes.ok && /GM Recordings$/.test(dirRes.dir), 'المجلد اسمه GM Recordings ('+dirRes.dir+')');
ok(!fs.existsSync(dirRes.dir), 'قبل أول تسجيل المجلد مش موجود');

const payload = { name: 'rec-camera-20270101-181541.webm', data: new Uint8Array([1,2,3,4]).buffer };
const s1 = await handlers['rec-save']({ sender: { id: 1 } }, payload);
ok(s1.ok && fs.existsSync(s1.path), 'أول تسجيل اتحفظ على القرص');
ok(fs.existsSync(dirRes.dir), 'المجلد اتعمل لوحده وقت الحفظ');
ok(s1.size === 4, 'حجم الملف زي اللي اتبعت ('+s1.size+')');

const s2 = await handlers['rec-save']({ sender: { id: 1 } }, payload);
ok(s2.ok && s2.path !== s1.path, 'تسجيل تاني بنفس الاسم مش بيكتب فوق الأول ('+path.basename(s2.path)+')');
ok(/-2\.webm$/.test(s2.path), 'الاسم التاني أخد لاحقة -2 ('+path.basename(s2.path)+')');
ok(fs.readFileSync(s1.path).length === 4 && fs.readFileSync(s2.path).length === 4, 'الملفين موجودين وبمحتوياتهم');

const bad = await handlers['rec-save']({ sender: { id: 1 } }, { name: 'a/b:c*?.webm', data: new Uint8Array([9]).buffer });
ok(bad.ok && !/[\\/:*?]/.test(path.basename(bad.path).replace(/^[A-Za-z]:/,'')), 'الأسماء الوسخة بتتنضّف ('+path.basename(bad.path)+')');

try { fs.rmSync(TMP, { recursive: true, force: true }); } catch (e) {}
console.log((fails.length?'FAIL':'PASS')+' — نجح '+pass+' / فشل '+fails.length);
fails.forEach(f=>console.log('  ✖ '+f));
process.exit(fails.length?1:0);
