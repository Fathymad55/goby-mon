#!/usr/bin/env node
/* tools/gm-expguard-e2e.mjs — اختبار حارس «آخر المشروع فاضي» في كروم حقيقي.
   السيناريو: مشروع مدّته ١٢ ث وآخر محتوى فيه عند ٦ ث، وبعدين تصدير MP4 من غير
   أي ضغطة من المستخدم (زي تشغيل آلي أو مستخدم سايب الشاشة).

   بيقيس:
     - هل ظهر سؤال قبل التصدير؟ وهل الرسالة بتقول «مستني إجابتك»؟
     - هل التصدير خلص وطلع MP4 سليم؟ ولا اترمى «export start timeout»؟
     - عدد مرات ظهور رسالة الفشل المضللة.
     - الاختيار بيتفتكر ولا بيسأل تاني لنفس المشروع؟ ولو المدة اتغيرت بيسأل؟

   الاستخدام:
     node tools/gm-expguard-e2e.mjs --tag before [--outdir /downloads] [--port 8901]
                                    [--scenario basic|remember] [--wait 90000]
*/
import fs from 'fs';
import path from 'path';
import http from 'http';
import { sendFile } from './serve-range.mjs';

const args = process.argv.slice(2);
const opt = (k, d) => { const i = args.indexOf('--' + k); return i >= 0 ? args[i + 1] : d; };
const ROOT = path.join(path.dirname(new URL(import.meta.url).pathname), '..', 'app');
const OUT = opt('outdir', '/downloads');
const TAG = opt('tag', 'run');
const PORT = +opt('port', 8901);
const SCEN = opt('scenario', 'basic');
const WAIT = +opt('wait', 90000);
const CHROME = opt('chrome', process.env.CHROME || '/usr/bin/google-chrome');
const TMP = '/tmp/gm-exp';
fs.mkdirSync(OUT, { recursive: true });
fs.mkdirSync(TMP, { recursive: true });

const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.gif': 'image/gif', '.webp': 'image/webp', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.woff': 'font/woff', '.ttf': 'font/ttf', '.otf': 'font/otf', '.mp4': 'video/mp4', '.webm': 'video/webm', '.wasm': 'application/wasm', '.mp3': 'audio/mpeg', '.wav': 'audio/wav', '.txt': 'text/plain' };

const srv = await new Promise(res => {
  const s = http.createServer((req, rep) => {
    if (req.method === 'POST' && req.url.startsWith('/upload')) {
      const p = new URL(req.url, 'http://x').searchParams.get('path');
      const ch = []; req.on('data', c => ch.push(c));
      req.on('end', () => { fs.mkdirSync(path.dirname(p), { recursive: true }); fs.writeFileSync(p, Buffer.concat(ch)); rep.writeHead(200).end('ok'); });
      return;
    }
    let p = decodeURIComponent(req.url.split('?')[0]); if (p === '/') p = '/index.html';
    const f = path.join(ROOT, p);
    if (!f.startsWith(ROOT)) return rep.writeHead(403).end();
    sendFile(req, rep, f, MIME);
  });
  s.listen(PORT, '127.0.0.1', () => res(s));
});

const sleep = ms => new Promise(r => setTimeout(r, ms));
const puppeteer = (await import('puppeteer-core')).default;
const browser = await puppeteer.launch({
  executablePath: CHROME, headless: 'new',
  args: ['--no-sandbox', '--disable-dev-shm-usage', '--window-size=1680,1000',
    '--autoplay-policy=no-user-gesture-required', '--enable-unsafe-swiftshader']
});
const page = await browser.newPage();
await page.setViewport({ width: 1680, height: 1000, deviceScaleFactor: 1 });
const logs = [];
page.on('console', m => logs.push(m.type() + ': ' + m.text().slice(0, 300)));
page.on('pageerror', e => logs.push('PAGEERR ' + String(e).slice(0, 300)));

const report = { tag: TAG, scenario: SCEN, steps: [], logs: [] };

await page.goto(`http://127.0.0.1:${PORT}/index.html`, { waitUntil: 'load', timeout: 180000 });
await page.waitForFunction('window.S && window.S.clips && window.fastExport && window.EXPGUARD', { timeout: 180000 });
await sleep(2000);

/* مشروع: نص من ٠ لـ٦ ث، والتايم لاين ١٢ ث */
const seeded = await page.evaluate(() => {
  try {
    S.clips = [];
    S.dur = 12;
    S.pid = 'expguard-e2e';
    const c = window.addClip({ type: 'text', track: 'text', text: 'اختبار الحارس', start: 0, dur: 6, p: { size: 80, col: '#ffffff', x: .5, y: .5 } }, false);
    S.dur = 12;
    try { buildTL() } catch (e) {}
    try { insp() } catch (e) {}
    try { req() } catch (e) {}
    try { localStorage.removeItem('goby.expguard.choice') } catch (e) {}
    return { ok: !!(c && c.id != null), clips: S.clips.length, dur: S.dur, last: EXPGUARD.lastContent(), pid: S.pid };
  } catch (e) { return { ok: false, err: String(e) }; }
});
report.seeded = seeded;

/* نافذة التصدير الحقيقية مفتوحة زي المستخدم: سطر الحالة (#exSt) بيظهر فيها */
await page.evaluate(() => { try { if (window.expDialog) window.expDialog() } catch (e) {} });
await sleep(900);
report.dialogOpen = await page.evaluate(() => !!document.getElementById('exSt'));

async function uiState() {
  return await page.evaluate(() => {
    const st = document.getElementById('exSt');
    const ov = document.getElementById('expGuardOv');
    const cd = document.getElementById('egCd');
    return {
      status: st ? st.textContent : null,
      dialog: !!ov,
      buttons: ov ? Array.from(ov.querySelectorAll('button')).map(b => b.textContent) : [],
      countdown: cd ? cd.textContent : null,
      stage: window.__EXPSTAGE || null,
      exportPct: (document.getElementById('exPct') || {}).textContent || null
    };
  });
}

async function runExport(name, ms, opts = {}) {
  const outPath = path.join(TMP, name + '.mp4');
  try { fs.unlinkSync(outPath) } catch (e) {}
  const t0 = Date.now();
  await page.evaluate((o) => {
    window.__UP = null; window.__OUTPATH = o.out;
    window.__testHook = async (blob, ext) => {
      const r = await fetch('/upload?path=' + encodeURIComponent(window.__OUTPATH), { method: 'POST', body: blob });
      window.__UP = await r.text();
      try { window.__UPBYTES = blob.size } catch (e) {}
      return true;
    };
    window.__EXPSTALL = 0; window.__expDone = 0; window.__lastExport = null;
    window.__expP = window.fastExport({ container: 'mp4' })
      .then(ok => ({ ok })).catch(e => ({ err: String((e && e.message) || e) }))
      .finally(() => { window.__expDone = 1; });
  }, { out: outPath });

  const shots = [];
  const polls = [];
  const deadline = t0 + ms;
  let clicked = false;
  while (Date.now() < deadline) {
    await sleep(1000);
    const s = await uiState();
    const el = Date.now() - t0;
    polls.push({ t: Math.round(el / 1000), status: s.status, dialog: s.dialog, countdown: s.countdown, stage: s.stage });
    if (s.dialog && !shots.length) {
      const p = path.join(OUT, 'expguard-' + TAG + '-' + name + '-dialog.png');
      await page.screenshot({ path: p });
      shots.push(p);
      report['dialogState_' + name] = s;
    }
    if (opts.clickAt && !clicked && Date.now() - t0 >= opts.clickAt && s.dialog) {
      await page.click('#' + (opts.clickId || 'egB2')); clicked = true;
    }
    if (s.dialog && opts.leaveOpen && Date.now() - t0 > ms - 3000) { /* مش بنضغط */ }
    /* خلص التصدير؟ */
    const done = await page.evaluate(() => !!window.__expDone);
    if (done) break;
  }
  let res = null;
  try {
    res = await page.evaluate((w) => Promise.race([
      window.__expP,
      new Promise(r => setTimeout(() => r({ hung: true }), w))
    ]), Math.max(5000, deadline + 15000 - Date.now()));
  } catch (e) { res = { evalErr: String(e) }; }
  const after = await uiState();
  const step = {
    name, ms: Date.now() - t0, result: res, dialogShown: shots.length > 0,
    screenshots: shots, statusAfter: after.status, exportPct: after.exportPct,
    lastExport: await page.evaluate(() => window.__lastExport || null),
    uploaded: fs.existsSync(outPath) ? fs.statSync(outPath).size : 0, outPath,
    timeoutErrors: logs.filter(l => /export start timeout/.test(l)).length,
    polls: polls.slice(0, 60)
  };
  report.steps.push(step);
  /* اقفل أي نافذة حارس سايبة عشان الخطوة اللي بعدها تبدأ نضيفة */
  await page.evaluate(() => { const o = document.getElementById('expGuardOv'); if (o) o.remove(); window.__EXPGUARD_PENDING = false; });
  return step;
}

if (SCEN === 'basic') {
  await runExport('A', WAIT);
} else if (SCEN === 'full') {
  /* مشروع عادي: المحتوى بيغطي المدة كلها — المفروض مفيش سؤال خالص */
  await page.evaluate(() => { try { S.clips[0].dur = 12; S.dur = 12; buildTL() } catch (e) {} });
  const a = await runExport('F', Math.min(WAIT, 60000));
  report.fullProject = { asked: a.dialogShown, ok: !!(a.result && a.result.ok), lastExport: a.lastExport };
} else if (SCEN === 'shorten') {
  /* «قصّر المدة» بتغيّر الملف: لازم تتسأل تاني بدل ما تتفتكر */
  const a = await runExport('A', Math.min(WAIT, 60000), { clickAt: 2500, clickId: 'egB0' });
  const b = await runExport('B', Math.min(WAIT, 60000), { clickAt: 2500, clickId: 'egB0' });
  report.shorten = { firstAsked: a.dialogShown, firstOk: !!(a.result && a.result.ok), firstT1: a.lastExport && a.lastExport.t1,
    secondAsked: b.dialogShown, secondOk: !!(b.result && b.result.ok) };
} else if (SCEN === 'click') {
  /* المستخدم ضغط «كمّل زي ما هو» بنفسه: القرار لازم يتفتكر بعد كده */
  const a = await runExport('A', Math.min(WAIT, 60000), { clickAt: 2500, clickId: 'egB2' });
  const b = await runExport('B', Math.min(WAIT, 60000));
  await page.evaluate(() => { S.dur = 14; try { buildTL() } catch (e) {} });
  const c = await runExport('C', Math.min(WAIT, 60000));
  report.remember = {
    firstAsked: a.dialogShown, firstOk: !!(a.result && a.result.ok),
    secondAsked: b.dialogShown, secondOk: !!(b.result && b.result.ok),
    afterDurChangeAsked: c.dialogShown, afterDurChangeOk: !!(c.result && c.result.ok),
    memo: await page.evaluate(() => { try { return localStorage.getItem('goby.expguard.memo') } catch (e) { return null } })
  };
} else {
  /* الاختيار بيتفتكر: تصدير أول من غير ضغطة (هيكمل تلقائيًا)، وبعدين نفس المشروع تاني، وبعدين مدة أطول */
  const a = await runExport('A', Math.min(WAIT, 60000));
  const b = await runExport('B', Math.min(WAIT, 60000));
  /* المدة اتغيرت: لازم يسأل تاني */
  await page.evaluate(() => { S.dur = 14; try { buildTL() } catch (e) {} });
  const c = await runExport('C', Math.min(WAIT, 60000));
  report.remember = {
    firstAsked: a.dialogShown, firstOk: !!(a.result && a.result.ok),
    secondAsked: b.dialogShown, secondOk: !!(b.result && b.result.ok),
    afterDurChangeAsked: c.dialogShown, afterDurChangeOk: !!(c.result && c.result.ok)
  };
}

report.logs = logs.filter(l => /export|EXP|expguard/i.test(l)).slice(0, 80);
report.pageErrors = logs.filter(l => /PAGEERR/.test(l)).slice(0, 20);
await browser.close();
srv.close();
fs.writeFileSync('/tmp/expguard-' + TAG + '.json', JSON.stringify(report, null, 1));
console.log(JSON.stringify({
  tag: report.tag, seeded: report.seeded,
  steps: report.steps.map(s => ({
    name: s.name, ms: s.ms, result: s.result, dialogShown: s.dialogShown,
    statusAfter: s.statusAfter, uploaded: s.uploaded, lastExport: s.lastExport, timeoutErrors: s.timeoutErrors
  })),
  remember: report.remember || null,
  dialogState: report['dialogState_A'] || null,
  pageErrors: report.pageErrors
}, null, 1));
