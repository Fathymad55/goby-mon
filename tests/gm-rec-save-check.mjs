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
  app: { getPath: () => TMP, whenReady: () => ({ then: (cb) => { try { cb(); } catch (e) {} return { catch: () => {} }; } }) },
  session: { defaultSession: { setDisplayMediaRequestHandler(fn){ handlers['__display']=fn; }, setPermissionRequestHandler(){} } },
  desktopCapturer: { getSources: async () => ([
    { id: 'screen:0:0', name: 'الشاشة 1', thumbnail: { isEmpty: () => true, toDataURL: () => '' }, appIcon: null, display_id: '0' },
    { id: 'window:99:0', name: 'نافذة', thumbnail: { isEmpty: () => true, toDataURL: () => '' }, appIcon: null, display_id: '' }
  ]) },
  ipcMain: { handle: (name, fn) => { handlers[name] = fn; } },
  webContents: { fromFrame: () => null },
  shell: { showItemInFolder(){} },
  dialog: { showOpenDialog: async () => ({ canceled: false, filePaths: [path.join(TMP, 'مجلد-مخصص')] }) }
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

/* ---- اختيار مجلد الحفظ ---- */
const dir0 = await handlers['rec-dir']({ sender: { id: 1 } });
const setd = await handlers['rec-setdir']({ sender: { id: 1 } });
ok(setd.ok && /مجلد-مخصص$/.test(setd.dir), 'المستخدم يقدر يغيّر مجلد الحفظ ('+setd.dir+')');
const dir1 = await handlers['rec-dir']({ sender: { id: 1 } });
ok(dir1.dir === setd.dir && dir1.dir !== dir0.dir, 'المجلد الجديد بقى هو المستخدم');
const sNew = await handlers['rec-save']({ sender: { id: 1 } }, { name: 'rec-in-new-dir.webm', data: new Uint8Array([7]).buffer });
ok(sNew.ok && sNew.path.indexOf('مجلد-مخصص') >= 0, 'التسجيل بيتحفظ في المجلد الجديد ('+path.basename(sNew.path)+')');

/* ---- البثّ على القرص: فتح/إضافة/قفل ---- */
const op = await handlers['rec-open']({ sender: { id: 1 } }, { name: 'rec-camera-stream.webm' });
ok(op.ok && !!op.key && fs.existsSync(op.path), 'ملف التسجيل بيتفتح على القرص مع البداية');
const a1 = await handlers['rec-append']({ sender: { id: 1 } }, { key: op.key, data: new Uint8Array([1,2,3]).buffer });
const a2 = await handlers['rec-append']({ sender: { id: 1 } }, { key: op.key, data: new Uint8Array([4,5]).buffer });
ok(a1.ok && a2.ok && a2.size === 5, 'القطع بتتضاف بالترتيب ('+a1.size+' → '+a2.size+' بايت)');
const midSize = fs.statSync(op.path).size;
ok(midSize === 5, 'الملف على القرص بيكبر قبل ما التسجيل يخلص ('+midSize+' بايت)');
const cl = await handlers['rec-close']({ sender: { id: 1 } }, { key: op.key });
ok(cl.ok && cl.path === op.path && cl.size === 5, 'القفل بيرجّع المسار والحجم');
ok(JSON.stringify([...fs.readFileSync(op.path)]) === JSON.stringify([1,2,3,4,5]), 'محتوى الملف = القطع بترتيبها');
const badAppend = await handlers['rec-append']({ sender: { id: 1 } }, { key: 'nope', data: new Uint8Array([1]).buffer });
ok(!badAppend.ok, 'إضافة على ملف مقفول بترفض بدل ما تضيع بصمت');

/* ---- هاندلر اختيار المصدر: نافذة اتقفلت مينفعش تتحول لشاشة في صمت ---- */
const disp = handlers['__display'];
ok(!!disp, 'هاندلر getDisplayMedia متسجّل');
const callHandler = (request) => new Promise(res => { let done = false; disp(request, (v) => { if (!done) { done = true; res(v); } }); setTimeout(() => { if (!done) { done = true; res({ timeout: true }); } }, 3000); });

await handlers['rec-pick']({ sender: { id: 1 } }, 'window:55:0');   /* نافذة اتقفلت: مش في القايمة */
const gone = await callHandler({ audioRequested: false, frame: null });
ok(!gone.video, 'مصدر مش موجود (نافذة اتقفلت) بيرفض بدل ما يسجّل الشاشة كلها');
const denyH = handlers['rec-deny'];
ok(!!denyH, 'هاندلر rec-deny متسجّل');
const why = denyH ? await denyH({ sender: { id: 1 } }) : { reason: '(مفيش هاندلر)' };
ok(why.reason === 'source-gone', 'سبب الرفض متسجّل: ' + why.reason);

await handlers['rec-pick']({ sender: { id: 1 } }, 'screen:0:0');
const okc = await callHandler({ audioRequested: false, frame: null });
ok(!!(okc && okc.video && String(okc.video.id).startsWith('screen')), 'المصدر الموجود بيتسلّم زي ما هو');
const why2 = denyH ? await denyH({ sender: { id: 1 } }) : { reason: '(مفيش هاندلر)' };
ok(why2.reason === '', 'بعد التقاط ناجح مفيش سبب رفض قديم متعلّق');

try { fs.rmSync(TMP, { recursive: true, force: true }); } catch (e) {}
console.log((fails.length?'FAIL':'PASS')+' — نجح '+pass+' / فشل '+fails.length);
fails.forEach(f=>console.log('  ✖ '+f));
process.exit(fails.length?1:0);
