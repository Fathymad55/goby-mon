#!/usr/bin/env node
/* tools/gm-insp-check.mjs — فحص تشغيلي لأقسام الموديولات في لوحة الخصائص.
   الفحص بيشغّل التطبيق الحقيقي في كروم هيدلس ويتأكد من الحاجات دي:
   1) أقسام الموديولات (تصحيح ثانوي HSL / تونايت HDR / مبادئ الأنيمشن / مسار حركة / عزل الشخص)
      بتفضل ظاهرة على اللوحة بعد البناء (مش بتظهر فريم وتتمسح).
   2) القيم اللي بتتغيّر من الواجهة بتوصل فعلًا للكليب (c.sec / c.tm / c.mpath / c.p.a12).
   3) سلايدرات مبادئ الأنيمشن مقفولة بسبب مكتوب قبل اختيار حركة، وبتشتغل بعدها.
   4) عزل الشخص بيحمّل MediaPipe من vendor/mp ويطلع أقنعة.

   الاستخدام:  node tools/gm-insp-check.mjs
   كود الخروج 0 = كله عدّى، 1 = فيه فشل.
*/
import fs from 'fs'; import path from 'path'; import http from 'http';
const ROOT = path.join(path.dirname(new URL(import.meta.url).pathname), '..', 'app');
const PORT = +(process.env.GM_INSP_PORT || 8941);
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.mp4': 'video/mp4', '.webm': 'video/webm', '.wasm': 'application/wasm', '.mp3': 'audio/mpeg', '.tflite': 'application/octet-stream' };
const srv = await new Promise(res => {
  const s = http.createServer((q, r) => {
    let p = decodeURIComponent(q.url.split('?')[0]); if (p === '/') p = '/index.html';
    const f = path.join(ROOT, p);
    fs.readFile(f, (e, b) => { if (e) return r.writeHead(404).end('nf'); r.writeHead(200, { 'Content-Type': MIME[path.extname(f).toLowerCase()] || 'application/octet-stream' }); r.end(b) });
  });
  s.listen(PORT, '127.0.0.1', () => res(s));
});
const puppeteer = (await import('puppeteer-core')).default;
const browser = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', args: ['--no-sandbox', '--disable-dev-shm-usage', '--enable-unsafe-swiftshader'] });
const page = await browser.newPage();
await page.setViewport({ width: 1680, height: 1000 });
const pageErrors = []; page.on('pageerror', e => pageErrors.push(String(e).slice(0, 200)));
await page.goto(`http://127.0.0.1:${PORT}/index.html`, { waitUntil: 'load', timeout: 180000 });
await page.waitForFunction('window.S && window.S.clips && window.EXPV3', { timeout: 180000 });
await new Promise(r => setTimeout(r, 2500));
await page.evaluate(() => { window.__TOASTS = []; const t = window.toast; window.toast = function (m) { try { window.__TOASTS.push(String(m)) } catch (e) { } return t.apply(this, arguments) } });

const R = await page.evaluate(async () => {
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  const fire = (el, type) => el.dispatchEvent(new Event(type, { bubbles: true }));
  const out = [];
  const add = (name, pass, detail) => out.push({ name, pass: !!pass, detail: String(detail) });
  const freshShape = async () => {
    S.clips = []; S.media = []; S.dur = 10; S.t = 1; S.sel = null; S.msel = [];
    const c = addClip({ type: 'shape', track: 'shape', kind: 'circle', start: 0, dur: 5, p: { col: '#ff7ab6', w: .34, h: .34, x: .5, y: .5, soft: true } }, true);
    await sleep(500); insp(); await sleep(500);
    return clipById(c.id) || c;
  };
  const shot = () => {
    const cv = document.createElement('canvas'); cv.width = 320; cv.height = 180;
    const g = cv.getContext('2d', { willReadFrequently: true });
    g.fillStyle = '#000'; g.fillRect(0, 0, 320, 180);
    try { draw(g, S.t, 320, 180, 1) } catch (e) { return -1 }
    const d = g.getImageData(0, 0, 320, 180).data;
    let s = 0; for (let i = 0; i < d.length; i += 4) s += d[i] + d[i + 1] + d[i + 2];
    return s;
  };

  /* 1) الأقسام بتفضل ظاهرة */
  const c1 = await freshShape();
  const present = { hsl: !!document.querySelector('#hslsec'), tm: !!document.querySelector('#tonemap'), a12: !!document.querySelector('#a12box'), mp: !!document.querySelector('#mpShape') };
  add('module panels persist', present.hsl && present.tm && present.a12 && present.mp, JSON.stringify(present));
  await sleep(1200);
  add('still there after 1.2s', !!document.querySelector('#hslsec') && !!document.querySelector('#mpShape'), 'hsl=' + !!document.querySelector('#hslsec') + ' mp=' + !!document.querySelector('#mpShape'));
  add('no duplicate path block', document.querySelectorAll('#mpShape').length === 1, 'count=' + document.querySelectorAll('#mpShape').length);

  /* 2) HSL: القيمة بتوصل للكليب، والنطاق المختار بس هو اللي بيتغيّر */
  const at = (x, y) => {
    const cv = document.createElement('canvas'); cv.width = 320; cv.height = 180;
    const g = cv.getContext('2d', { willReadFrequently: true });
    g.fillStyle = '#000'; g.fillRect(0, 0, 320, 180);
    try { draw(g, S.t, 320, 180, 1) } catch (e) { return null }
    const d = g.getImageData(x, y, 1, 1).data; return [d[0], d[1], d[2], d[3]];
  };
  const c0 = at(160, 90);
  const on = document.querySelector('#hslOn');
  if (!on) { add('hslsec writes c.sec', false, '#hslsec مش موجود على اللوحة'); add('hslsec keeps pixels outside range', false, '-'); add('hslsec corrects pixels inside range', false, '-'); }
  else {
  on.checked = true; fire(on, 'input');
  await sleep(300);
  const cCyan = at(160, 90);
  add('hslsec writes c.sec', c1.sec && c1.sec.on === true, JSON.stringify(c1.sec));
  add('hslsec keeps pixels outside range', JSON.stringify(c0) === JSON.stringify(cCyan), JSON.stringify(c0) + ' -> ' + JSON.stringify(cCyan));
  const h0 = document.querySelector('#hslH0'); h0.value = '300'; fire(h0, 'input');
  const h1 = document.querySelector('#hslH1'); h1.value = '360'; fire(h1, 'input');
  const sa = document.querySelector('#hslSa'); sa.value = '0'; fire(sa, 'input');
  await sleep(300);
  const cPink = at(160, 90);
  const gray = cPink && Math.max(...cPink.slice(0, 3)) - Math.min(...cPink.slice(0, 3)) <= 12;
  add('hslsec corrects pixels inside range', gray, JSON.stringify(cPink) + ' (sa=0 => رمادي)');
  }

  /* 3) مسار حركة */
  const c2 = await freshShape();
  const shp = document.querySelector('#mpShape'), mpGo = document.querySelector('#mpGo');
  if (shp && mpGo) { shp.value = 'circle'; fire(shp, 'change'); mpGo.click(); await sleep(400) }
  add('mpath writes c.mpath + keys', c2.mpath && c2.mpath.shape === 'circle' && c2.kf && c2.kf.x && c2.kf.x.length === 8, JSON.stringify(c2.mpath) + ' kf=' + (c2.kf && c2.kf.x ? c2.kf.x.length : 0));

  /* 4) تونايت */
  const c3 = await freshShape();
  const tm0 = shot();
  const ton = document.querySelector('#tmOn'), tms = document.querySelector('#tmS');
  if (ton && tms) { ton.checked = true; fire(ton, 'change'); tms.value = '90'; fire(tms, 'input'); await sleep(300) }
  const tm1 = shot();
  add('tonemap writes c.tm', c3.tm === 90, 'c.tm=' + c3.tm);
  add('tonemap reaches render', tm0 !== tm1, 'px ' + tm0 + ' -> ' + tm1);

  /* 5) مبادئ الأنيمشن */
  const c4 = await freshShape();
  const sl = [...document.querySelectorAll('[data-a12]')];
  add('a12 sliders disabled w/o preset', sl.length === 9 && sl.every(i => i.disabled), 'disabled ' + sl.filter(i => i.disabled).length + '/' + sl.length);
  add('a12 written reason', !!document.querySelector('#a12why'), (document.querySelector('#a12box summary') || {}).textContent || '');
  const amp = document.querySelector('[data-a12="amp"]'); if (amp) { amp.value = '1.8'; fire(amp, 'input'); await sleep(150) }
  add('a12 no silent write w/o preset', !c4.p.a12, JSON.stringify(c4.p.a12 || null));
  const k = document.querySelector('#a12k'); if (k) { k.value = 'jump'; fire(k, 'change'); await sleep(700) }
  const sl2 = [...document.querySelectorAll('[data-a12]')];
  add('a12 enabled after preset', sl2.length === 9 && sl2.every(i => !i.disabled), 'disabled ' + sl2.filter(i => i.disabled).length + '/' + sl2.length);
  const amp2 = document.querySelector('[data-a12="amp"]'); if (amp2) { amp2.value = '1.8'; fire(amp2, 'input'); await sleep(150) }
  add('a12 writes c.p.a12 after preset', c4.p.a12 && c4.p.a12.k === 'jump' && c4.p.a12.amp === 1.8, JSON.stringify(c4.p.a12));

  /* 6) القيم بتتحفظ في ملف المشروع (نفس دالة الحفظ: كل الخصائص غير الدالة) */
  const clean = (() => { const o = {}; for (const k in c3) { if (['el', 'file', 'buf', 'abuf', 'rb', 'th', 'lot', 'seq'].includes(k)) continue; if (typeof c3[k] === 'function') continue; o[k] = c3[k] } return o })();
  const round = JSON.parse(JSON.stringify({ clips: [clean] })).clips[0];
  add('values survive project JSON', round.tm === 90, 'tm=' + round.tm);

  /* 7) عزل الشخص: النموذج بيحمّل من vendor/mp */
  S.clips = []; S.media = []; S.dur = 6; S.t = .5; S.sel = null; S.msel = [];
  const cv = document.createElement('canvas'); cv.width = 480; cv.height = 360;
  const g = cv.getContext('2d'); g.fillStyle = '#2a3f8f'; g.fillRect(0, 0, 480, 360);
  g.fillStyle = '#ffcf5a'; g.beginPath(); g.arc(240, 180, 90, 0, 7); g.fill();
  const img = new Image(); img.src = cv.toDataURL('image/png'); await new Promise(r => { img.onload = r });
  const c5 = addClip({ type: 'media', track: 'media', el: img, name: 'probe.png', dur: 3, p: { x: .5, y: .5, w: .6 } }, true);
  await sleep(700); insp(); await sleep(700);
  const hasVm = !!document.querySelector('#vmGo');
  if (hasVm) document.querySelector('#vmGo').click();
  let vmOk = false;
  for (let i = 0; i < 45; i++) { await sleep(1000); if (c5.vm && c5.vm.n) { vmOk = true; break } if (/فشل/.test((window.__TOASTS || []).join('|'))) break }
  add('vmask loads MediaPipe + masks', hasVm && vmOk, 'vm=' + JSON.stringify(c5.vm || null) + ' toasts=' + JSON.stringify((window.__TOASTS || []).slice(-2)));
  return out;
});

let bad = 0;
for (const r of R) { if (!r.pass) bad++; console.log((r.pass ? 'PASS' : 'FAIL') + ' — ' + r.name + ' — ' + r.detail); }
if (pageErrors.length) { console.log('PAGE ERRORS: ' + pageErrors.slice(0, 5).join(' | ')); bad++ }
console.log(bad === 0 ? '\nكله عدّى: ' + R.length + ' فحص، 0 فشل' : '\nفشل ' + bad + ' من ' + R.length);
await browser.close(); srv.close();
process.exit(bad === 0 ? 0 : 1);
