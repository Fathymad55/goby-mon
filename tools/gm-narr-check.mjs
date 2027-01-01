#!/usr/bin/env node
/* tools/gm-narr-check.mjs — تحقق تشغيلي لمحور التسجيل والتعليق الصوتي (app/narr17.js)

   كروم هيدلس بمايك وهمي ثابت (١ث سكوت + ٣ث نغمة ٤٤٠ + ٣ث سكوت، بتتكرر) ويقيس من الواقع:
     • التسجيل بيدخل كليب صوت على التايم لاين بمدة حقيقية وموجة حقيقية
     • العدّاد والمستوى بيتحركوا أثناء التسجيل، والشريط العائم بيبان والمعاينة باينة وراه
     • المشروع بيلعب أثناء التسجيل والمؤشر بيتحرك
     • الإيقاف بيحفظ، والإلغاء بيرمي (مفيش كليب)
     • «على المشهد المحدد»: التسجيل يبتدي من أول المشهد ويقف لوحده عند آخره
     • الملف المصدَّر فيه الصوت المسجّل فعلًا (بنقيس تراك الصوت في الـMP4 بـffmpeg)

   node tools/gm-narr-check.mjs [--port 8944] [--cdp 9244] [--outdir /tmp/gm-narr]
   كود الخروج 0 = كل الفحوصات عدّت.
*/
import fs from 'fs'; import path from 'path'; import http from 'http'; import os from 'os';
import { sendFile } from './serve-range.mjs';
import { spawn, spawnSync } from 'child_process';

const args = process.argv.slice(2);
const opt = (k, d) => { const i = args.indexOf('--' + k); return i >= 0 ? args[i + 1] : d; };
const ROOT = path.join(path.dirname(new URL(import.meta.url).pathname), '..', 'app');
const PORT = +opt('port', 8944), CDP = +opt('cdp', 9244);
const OUT = opt('outdir', '/tmp/gm-narr'); fs.mkdirSync(OUT, { recursive: true });
const FF = ['/opt/instinct/media/bin/ffmpeg', 'ffmpeg'].find(p => spawnSync(p, ['-version'], { stdio: 'ignore' }).status === 0);
const FFP = ['/opt/instinct/media/bin/ffprobe', 'ffprobe'].find(p => spawnSync(p, ['-version'], { stdio: 'ignore' }).status === 0);

/* ---------- مايك وهمي ---------- */
const FAKE = path.join(OUT, 'fake-mic.wav');
(function mkFake() {
  const sr = 48000, seg = [[1, 0], [3, 0.5], [3, 0]];
  let n = 0; for (const [d] of seg) n += Math.round(d * sr);
  const b = Buffer.alloc(44 + n * 4);
  b.write('RIFF', 0); b.writeUInt32LE(36 + n * 4, 4); b.write('WAVE', 8); b.write('fmt ', 12);
  b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(2, 22); b.writeUInt32LE(sr, 24);
  b.writeUInt32LE(sr * 4, 28); b.writeUInt16LE(4, 32); b.writeUInt16LE(16, 34); b.write('data', 36); b.writeUInt32LE(n * 4, 40);
  let o = 44;
  for (const [d, a] of seg) { const k = Math.round(d * sr); for (let i = 0; i < k; i++) { const v = Math.round(Math.sin(2 * Math.PI * 440 * i / sr) * a * 32767); b.writeInt16LE(v, o); b.writeInt16LE(v, o + 2); o += 4; } }
  fs.writeFileSync(FAKE, b);
})();

const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.mp4': 'video/mp4', '.webm': 'video/webm', '.wasm': 'application/wasm', '.mp3': 'audio/mpeg', '.wav': 'audio/wav' };
const srv = await new Promise(res => { const s = http.createServer((q, r) => {
  let p = decodeURIComponent(q.url.split('?')[0]); if (p === '/') p = '/index.html';
  sendFile(q, r, path.join(ROOT, p), MIME);
}); s.listen(PORT, '127.0.0.1', () => res(s)); });
const chrome = spawn('/usr/bin/google-chrome', ['--headless=new', '--remote-debugging-port=' + CDP,
  '--user-data-dir=' + path.join(os.tmpdir(), 'gm-narr-chrome-' + CDP), '--no-sandbox', '--disable-dev-shm-usage',
  '--enable-unsafe-swiftshader', '--autoplay-policy=no-user-gesture-required', '--window-size=1600,1000',
  '--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream',
  '--use-file-for-fake-audio-capture=' + FAKE, 'about:blank'], { stdio: ['ignore', 'ignore', 'ignore'] });
let ws, send, ev, shot;
for (let i = 0; i < 80 && !send; i++) {
  await new Promise(r => setTimeout(r, 250));
  try {
    const list = await (await fetch(`http://127.0.0.1:${CDP}/json/list`)).json();
    const page = list.find(t => t.type === 'page'); if (!page) continue;
    ws = new WebSocket(page.webSocketDebuggerUrl);
    await new Promise((res, rej) => { ws.onopen = res; ws.onerror = () => rej(new Error('ws')); });
    let id = 0; const pend = new Map(); const errs = [];
    ws.onmessage = e => { const m = JSON.parse(e.data);
      if (m.id && pend.has(m.id)) { pend.get(m.id)(m); pend.delete(m.id); }
      if (m.method === 'Runtime.exceptionThrown') errs.push(String(m.params.exceptionDetails.exception?.description || m.params.exceptionDetails.text).slice(0, 300)); };
    send = (method, params = {}) => new Promise(r => { const i = ++id; pend.set(i, r); ws.send(JSON.stringify({ id: i, method, params })); });
    ev = async (expr) => { const r = await send('Runtime.evaluate', { expression: expr, returnByValue: true, awaitPromise: true, userGesture: true });
      if (r.result?.exceptionDetails) return 'EXC ' + (r.result.exceptionDetails.exception?.description || r.result.exceptionDetails.text);
      return r.result?.result?.value; };
    shot = async (file) => { const r = await send('Page.captureScreenshot', { format: 'png' }); fs.writeFileSync(file, Buffer.from(r.result.data, 'base64')); };
    await send('Runtime.enable'); await send('Page.enable'); await send('Network.enable'); await send('Network.setCacheDisabled', { cacheDisabled: true });
  } catch (e) { send = null; }
}
if (!send) { console.error('كروم مشتغلش'); process.exit(2); }

const R = {}; const fail = [];
const ok = (cond, name, info) => { if (!cond) fail.push(name); return { name, pass: !!cond, ...info }; };

await send('Page.navigate', { url: `http://127.0.0.1:${PORT}/index.html?nc=${Date.now()}` });
for (let i = 0; i < 90; i++) { await new Promise(r => setTimeout(r, 500)); if (await ev('!!(window.S&&window.S.clips)') === true) break; }
/* إعدادات محفوظة من تشغيل قديم بتخفي الافتراضي الجديد — بنمسحها وبنعيد التحميل
   عشان الفحص يقيس اللي المستخدم بيشوفه أول مرة (عدّاد ٣ ومفيش مراجعة). */
await ev("localStorage.removeItem('goby.narr17')");
await send('Page.reload', { ignoreCache: true });
for (let i = 0; i < 90; i++) { await new Promise(r => setTimeout(r, 500)); if (await ev('!!(window.S&&window.S.clips)') === true) break; }
await new Promise(r => setTimeout(r, 2500));
/* الافتراضي اللي المستخدم بيشوفه أول مرة — بنقيسه قبل أي فحص يغيّر الإعدادات */
const DEF_CD = await ev('NARR17.ST.cd'), DEF_REV = await ev('NARR17.ST.review');

const checks = [];

/* ---------- ١) تسجيل ٥ ثواني من المايك ---------- */
R.rec = await ev(`(async()=>{
  const sleep=ms=>new Promise(r=>setTimeout(r,ms));
  S.clips=[]; S.dur=20; S.t=0; S.zoom=100; S.fitTL=false; S.playing=false;
  try{buildTL()}catch(e){}
  NARR17.ST.play=false; NARR17.ST.cd=0; NARR17.ST.norm=false; NARR17.ST.mic=''; NARR17.ST.where='cursor';
  NARR17.open(); await sleep(500);
  const before=S.clips.length;
  document.querySelector('#nrOv #nrGo').click();
  await sleep(1200);
  const t1=document.querySelector('#nrOv #nrTimer').textContent;
  const lvl1=document.querySelector('#nrOv #nrFLvl').style.width;
  /* المايك الوهمي: ١ث سكوت / ٣ث نغمة / ٣ث سكوت — بناخد أعلى قراءة على طول التسجيل */
  let lvlMax=0;
  for(let i=0;i<26;i++){ await sleep(160); const w=parseFloat(document.querySelector('#nrOv #nrFLvl').style.width)||0; if(w>lvlMax)lvlMax=w; }
  const t2=document.querySelector('#nrOv #nrTimer').textContent;
  const lvl2=lvlMax+'%';
  const floatShown=getComputedStyle(document.querySelector('#nrOv #nrFloat')).display;
  const boxShown=getComputedStyle(document.querySelector('#nrOv #nrBox')).display;
  const ftimer=document.getElementById('nrFTimer').textContent;
  document.querySelector('#nrOv #nrFStop').click();       /* إيقاف من الشريط العائم */
  for(let i=0;i<80 && S.clips.length===before;i++) await sleep(150);
  await sleep(800);
  const c=S.clips.find(x=>x.type==='audio');
  const out={before, after:S.clips.length, t1,t2, lvl1,lvl2, floatShown, boxShown, ftimer,
    dur:c?+c.dur.toFixed(2):null, start:c?+c.start.toFixed(2):null, hasBuf:!!(c&&c.buf), name:c?c.name:null,
    msg:document.querySelector('#nrOv #nrMsg').textContent};
  /* الموجة بتترسم على rAF بعد ما الدلاء بتتحسب — بنستنى الرسم نفسه (__wvSig)
     وبعدين نقيس مرتين على فريمين ورا بعض ونطلب نفس القراءة، مش setTimeout ثابت. */
  const measure=()=>{ const cc=S.clips.find(x=>x.type==='audio');
    if(!cc||!cc._pc)return null; const cv=cc._pc,g=cv.getContext('2d'),W=cv.width,H=cv.height,d=g.getImageData(0,0,W,H).data;
    const cols=[];for(let x=0;x<W;x++){let n=0;for(let y=0;y<H;y++)if(d[(y*W+x)*4+3]>8)n++;cols.push(n)}
    const w=(a,b)=>{const i0=Math.floor(a*W),i1=Math.floor(b*W),sl=cols.slice(i0,i1);return {max:Math.max(...sl),empty:sl.filter(v=>v<=1).length+'/'+sl.length}};
    return {peaks:cc._wv?cc._wv.length:0, sig:cv.__wvSig||'', loud:w(0.22,0.62), sil:w(0.02,0.16)}; };
  let wave=null, tries=0;
  for(;tries<160;tries++){
    const cc=S.clips.find(x=>x.type==='audio');
    if(!cc||!cc._pc){ await sleep(50); continue }
    if(!(cc._pc.__wvSig)){ try{buildTL()}catch(e){}; await sleep(50); continue }
    const m1=measure();
    await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));
    const m2=measure();
    if(m1&&m2&&m1.loud.max===m2.loud.max&&m1.sil.max===m2.sil.max){
      wave=m2;
      if(m2.peaks>0&&m2.loud.max>4&&m2.sil.max<=1)break;
    }
    await sleep(50);
  }
  out.wave=wave; out.waveTries=tries; out.waveSig=wave?wave.sig.slice(0,24):'';
  return JSON.stringify(out);
})()`);
const RC = JSON.parse(R.rec || '{}');
checks.push(ok(RC.after === RC.before + 1, 'التسجيل دخل كليب صوت واحد', { before: RC.before, after: RC.after }));
checks.push(ok(RC.dur >= 4.3 && RC.dur <= 6.2, 'مدة الكليب حقيقية (~٥ث)', { dur: RC.dur }));
checks.push(ok(RC.hasBuf, 'الكليب جواه AudioBuffer', {}));
checks.push(ok(RC.t1 !== '00:00.0' && RC.t2 !== RC.t1 && RC.ftimer !== '00:00.0', 'العدّاد بيمشي (في اللوحة وفي الشريط العائم)', { t1: RC.t1, t2: RC.t2, float: RC.ftimer }));
checks.push(ok(parseFloat(RC.lvl1) > 0 && parseFloat(RC.lvl2) > 0, 'مؤشر المستوى بيتحرك', { lvl1: RC.lvl1, lvl2: RC.lvl2 }));
checks.push(ok(RC.floatShown === 'flex' && RC.boxShown === 'none', 'وقت التسجيل: اللوحة بتتصغّر لشريط عائم والمعاينة باينة', { float: RC.floatShown, box: RC.boxShown }));
checks.push(ok(RC.wave && RC.wave.peaks > 0, 'الموجة اتحسبت', { ...(RC.wave||{}), tries: RC.waveTries }));
checks.push(ok(RC.wave && RC.wave.loud && RC.wave.loud.max > 4 && RC.wave.sil && RC.wave.sil.max <= 1,
  'الموجة باينة في النغمة وفاضية في السكوت', { ...(RC.wave||{}), tries: RC.waveTries }));
await shot(path.join(OUT, 'narr-after-rec.png'));

/* ---------- ٢) المزامنة: التسجيل والمشروع شغال ---------- */
R.sync = await ev(`(async()=>{
  const sleep=ms=>new Promise(r=>setTimeout(r,ms));
  S.clips=[]; S.dur=20; S.t=2; S.zoom=100; S.fitTL=false;
  try{buildTL()}catch(e){}
  NARR17.ST.play=true; NARR17.ST.cd=0; NARR17.ST.where='cursor';
  document.querySelector('#nrOv #nrGo').click();
  await sleep(1500);
  const a={t:+S.t.toFixed(2), playing:!!S.playing, box:getComputedStyle(document.querySelector('#nrOv #nrBox')).display};
  await sleep(1500);
  const b={t:+S.t.toFixed(2), playing:!!S.playing};
  document.querySelector('#nrOv #nrFStop').click();
  for(let i=0;i<60 && !S.clips.some(x=>x.type==='audio');i++) await sleep(150);
  await sleep(600);
  const c=S.clips.find(x=>x.type==='audio');
  return JSON.stringify({a,b,start:c?+c.start.toFixed(2):null,dur:c?+c.dur.toFixed(2):null});
})()`);
const SY = JSON.parse(R.sync || '{}');
checks.push(ok(SY.a && SY.a.playing && SY.b && SY.b.t > SY.a.t + 1, 'المشروع بيلعب أثناء التسجيل والمؤشر بيتحرك', { a: SY.a, b: SY.b }));
checks.push(ok(SY.start === 2, 'الكليب ابتدى عند مكان المؤشر (٢ث)', { start: SY.start }));

/* ---------- ٣) الإلغاء ---------- */
R.cancel = await ev(`(async()=>{
  const sleep=ms=>new Promise(r=>setTimeout(r,ms));
  S.clips=[]; S.t=0; NARR17.ST.play=false;
  document.querySelector('#nrOv #nrGo').click(); await sleep(1600);
  const onBtn=document.querySelector('#nrOv #nrGo').textContent;
  document.querySelector('#nrOv #nrFCancel').click(); await sleep(2000);
  return JSON.stringify({onBtn, clips:S.clips.length, msg:document.querySelector('#nrOv #nrMsg').textContent,
    float:getComputedStyle(document.querySelector('#nrOv #nrFloat')).display});
})()`);
const CN = JSON.parse(R.cancel || '{}');
checks.push(ok(CN.clips === 0, 'الإلغاء بيرمي التسجيل (مفيش كليب)', CN));
checks.push(ok(CN.float === 'none', 'بعد الإلغاء اللوحة رجعت زي ما كانت', { float: CN.float }));

/* ---------- ٤) التعليق على مشهد: يبتدي من أول المشهد ويقف عند آخره ---------- */
R.scene = await ev(`(async()=>{
  const sleep=ms=>new Promise(r=>setTimeout(r,ms));
  S.clips=[]; S.dur=20; S.zoom=100; S.fitTL=false;
  const cv=document.createElement('canvas');cv.width=320;cv.height=180;const g=cv.getContext('2d');g.fillStyle='#2a7';g.fillRect(0,0,320,180);
  const im=new Image();im.src=cv.toDataURL();await new Promise(r=>{im.onload=r});
  const sc=addClip({type:'media',track:'media',start:3,dur:5,name:'scene-test.png',el:im,p:{fit:'cover',vol:1}},false);
  S.sel=sc.id; S.t=0; NARR17.ST.where='scene'; NARR17.ST.play=true; NARR17.ST.cd=0;
  try{buildTL();insp()}catch(e){}
  await sleep(600);
  NARR17.open(); await sleep(500);
  const info=document.getElementById('nrSceneInfo').textContent;
  const before=S.clips.filter(x=>x.type==='audio').length;
  document.querySelector('#nrOv #nrGo').click();
  await sleep(1500);
  const t0={t:+S.t.toFixed(2), playing:!!S.playing};
  await sleep(4600);                       /* المفروض يقف لوحده عند ٨ث */
  const t1={t:+S.t.toFixed(2), playing:!!S.playing};
  for(let i=0;i<40 && S.clips.filter(x=>x.type==='audio').length===before;i++) await sleep(150);
  await sleep(700);
  const a=S.clips.filter(x=>x.type==='audio')[0];
  return JSON.stringify({info,t0,t1,start:a?+a.start.toFixed(2):null,dur:a?+a.dur.toFixed(2):null,
    msg:document.querySelector('#nrOv #nrMsg').textContent, float:getComputedStyle(document.querySelector('#nrOv #nrFloat')).display});
})()`);
const SC = JSON.parse(R.scene || '{}');
checks.push(ok(SC.start === 3, 'التسجيل على المشهد ابتدى من أول المشهد (٣ث)', { start: SC.start, info: SC.info }));
checks.push(ok(SC.dur >= 4.4 && SC.dur <= 5.4, 'وقف لوحده عند آخر المشهد (~٥ث)', { dur: SC.dur }));
checks.push(ok(SC.t1 && !SC.t1.playing, 'المشروع وقف مع نهاية المشهد', { t1: SC.t1 }));
await shot(path.join(OUT, 'narr-scene.png'));

/* ---------- ٥) العدّاد ٣-٢-١: على المعاينة، والتسجيل يبتدي بعده ---------- */
R.cd = await ev(`(async()=>{
  const sleep=ms=>new Promise(r=>setTimeout(r,ms));
  S.clips=[]; S.dur=20; S.t=2; S.zoom=100; S.fitTL=false; S.playing=false;
  try{buildTL()}catch(e){}
  NARR17.ST.play=true; NARR17.ST.cd=3; NARR17.ST.where='cursor'; NARR17.ST.norm=false;
  NARR17.open(); await sleep(600);
  const selCd=(document.querySelector('#nrOv #nrCD')||{}).value;
  const revBox=document.querySelector('#nrOv #nrRev');
  const rev=revBox?revBox.checked:null;
  const t0=performance.now();
  document.querySelector('#nrOv #nrGo').click();
  const seen=[]; let overlay=null, boxDuring=null, startedAt=null;
  for(let i=0;i<70;i++){
    const el2=document.getElementById('nrCd'), n=document.querySelector('#nrCdNum');
    const on=el2&&el2.classList.contains('on');
    if(on&&n){
      const tx=String(n.textContent||'').trim();
      if(tx&&seen[seen.length-1]!==tx)seen.push(tx);
      if(!overlay){
        const r=el2.getBoundingClientRect(), p=document.getElementById('cv').getBoundingClientRect();
        overlay={w:Math.round(r.width),h:Math.round(r.height),dx:Math.round(r.left-p.left),dy:Math.round(r.top-p.top),
          cvW:Math.round(p.width),cvH:Math.round(p.height)};
        boxDuring=getComputedStyle(document.querySelector('#nrOv #nrBox')).display;
      }
    }
    const go=document.querySelector('#nrOv #nrGo');
    if(go&&/وقّف/.test(go.textContent)&&startedAt==null)startedAt=Math.round(performance.now()-t0);
    await sleep(90);
    if(startedAt!=null)break;            /* خلص العدّ — منقيسش وقت إضافي مع التسجيل */
  }
  const floatDuring=getComputedStyle(document.querySelector('#nrOv #nrFloat')).display;
  await sleep(1600);                       /* بنسجّل ~١.٦ث بعد ما العدّ خلص */
  document.querySelector('#nrOv #nrFStop').click();
  for(let i=0;i<80 && !S.clips.some(x=>x.type==='audio');i++) await sleep(150);
  await sleep(700);
  const clip=S.clips.find(x=>x.type==='audio');
  return JSON.stringify({selCd,rev,seen,overlay,boxDuring,startedAt,floatDuring,
    start:clip?+clip.start.toFixed(2):null,dur:clip?+clip.dur.toFixed(2):null,
    selected:clip?String(S.sel)===String(clip.id):false,
    msg:document.querySelector('#nrOv #nrMsg').textContent});
})()`);
const CD = JSON.parse(R.cd || '{}');
checks.push(ok(DEF_CD === 3, 'العدّاد الافتراضي ٣ ثواني', { def: DEF_CD, ui: CD.selCd }));
checks.push(ok(DEF_REV === false && CD.rev === false, 'المراجعة مقفولة افتراضيًا — الكليب بينزل على طول', { def: DEF_REV, ui: CD.rev }));
checks.push(ok(JSON.stringify(CD.seen) === JSON.stringify(['3', '2', '1']), 'العدّاد ظهر ٣ → ٢ → ١', { seen: CD.seen }));
checks.push(ok(CD.overlay && Math.abs(CD.overlay.dx) <= 2 && Math.abs(CD.overlay.dy) <= 2 && CD.overlay.w > 200 && CD.overlay.w === CD.overlay.cvW,
  'العدّاد قاعد على الصورة نفسها (مستطيل المعاينة)', CD.overlay || {}));
checks.push(ok(CD.boxDuring === 'none', 'اللوحة بتختفي وقت العدّ عشان الصورة تبان', { box: CD.boxDuring }));
checks.push(ok(CD.startedAt >= 2600 && CD.startedAt <= 4800, 'التسجيل بيبتدي بعد العدّ (~٣ث)', { ms: CD.startedAt }));
checks.push(ok(CD.floatDuring === 'flex', 'بعد العدّ بيبدأ التسجيل بشريط عائم', { float: CD.floatDuring }));
checks.push(ok(CD.start === 2, 'الكليب نزل عند مكان المؤشر (٢ث) مش بعد العدّ', { start: CD.start }));
checks.push(ok(CD.dur >= 1.0 && CD.dur <= 3.0, 'مدة الكليب = وقت التسجيل بس من غير العدّ', { dur: CD.dur }));
checks.push(ok(CD.selected === true, 'الكليب الجديد محدد بعد ما نزل', { selected: CD.selected }));

/* ---------- ٦) التصدير: الصوت المسجّل في الملف الناتج ---------- */
R.export = await ev(`(async()=>{
  const sleep=ms=>new Promise(r=>setTimeout(r,ms));
  S.clips=[]; S.dur=5; S.t=0; S.zoom=100; S.fitTL=false; S.w=640; S.h=360;
  try{sizeCanvas()}catch(e){}
  const cv=document.createElement('canvas');cv.width=640;cv.height=360;const g=cv.getContext('2d');g.fillStyle='#345';g.fillRect(0,0,640,360);
  const im=new Image();im.src=cv.toDataURL();await new Promise(r=>{im.onload=r});
  addClip({type:'media',track:'media',start:0,dur:5,name:'scene.png',el:im,p:{fit:'cover',vol:1}},false);
  /* كليب صوت بسكوت ١ث وبعده نغمة ٢ث: عشان نقيس إن الصوت المصدَّر هو اللي سجلناه */
  const a=ac(),sr=48000,n=sr*4,b=a.createBuffer(2,n,sr);
  for(let ch=0;ch<2;ch++){const d=b.getChannelData(ch);
   for(let i=0;i<n;i++){const t=i/sr;d[i]=(t>=1&&t<3)?Math.sin(2*Math.PI*440*t)*0.5:0}}
  addClip({type:'audio',track:'audio',start:0,dur:4,name:'rec.wav',buf:b,p:{vol:1}},false);
  try{buildTL();req()}catch(e){}
  await sleep(500);
  window.__testHook=(bl,ext)=>{window.__outBlob=bl;window.__outExt=ext};
  try{await fastExport0({mul:50,t0:0,t1:5})}catch(e){return JSON.stringify({error:String(e&&e.message||e)})}
  const bl=window.__outBlob;
  if(!bl) return JSON.stringify({error:'مفيش ملف اتصدّر'});
  const ab=await bl.arrayBuffer(); const u8=new Uint8Array(ab);
  let s=''; const CH=0x8000; for(let i=0;i<u8.length;i+=CH) s+=String.fromCharCode.apply(null,u8.subarray(i,i+CH));
  window.__outB64=btoa(s);
  return JSON.stringify({ext:window.__outExt, size:u8.length, b64:window.__outB64.length});
})()`);
const EX = JSON.parse(R.export || '{}');
if (EX.b64 && EX.size > 1000) {
  const buf = Buffer.from(await ev('window.__outB64'), 'base64');
  const mp4 = path.join(OUT, 'export.mp4');
  fs.writeFileSync(mp4, buf);
  const pr = spawnSync(FFP, ['-v', 'error', '-show_streams', '-show_format', '-of', 'json', mp4], { encoding: 'utf8' });
  let streams = []; try { streams = JSON.parse(pr.stdout || '{}').streams || [] } catch (e) { }
  const aStream = streams.find(s => s.codec_type === 'audio');
  const vStream = streams.find(s => s.codec_type === 'video');
  /* بنفك تراك الصوت لـWAV ونقيس العيّنات بنفسنا: سكوت ٠-١ث، نغمة ١-٣ث، سكوت ٣.5-٤.5 */
  const wav = path.join(OUT, 'export-audio.wav');
  spawnSync(FF, ['-v', 'error', '-y', '-i', mp4, '-vn', '-ac', '1', '-ar', '8000', '-f', 'wav', wav], { stdio: 'ignore' });
  const pcm = (() => { const b = fs.readFileSync(wav); let o = 12, data = null, sr = 0;
    while (o + 8 <= b.length) { const id = b.toString('ascii', o, o + 4), sz = b.readUInt32LE(o + 4);
      if (id === 'fmt ') sr = b.readUInt32LE(o + 12);
      if (id === 'data') { data = b.subarray(o + 8, o + 8 + sz); break } o += 8 + sz + (sz & 1) }
    return { sr: sr || 8000, data }; })();
  const seg = (a, b) => { const sr = pcm.sr, i0 = Math.floor(a * sr) * 2, i1 = Math.min(pcm.data.length, Math.floor(b * sr) * 2);
    let pk = 0, sum = 0, n = 0;
    for (let i = i0; i + 1 < i1; i += 2) { const v = pcm.data.readInt16LE(i) / 32768; const av = Math.abs(v); if (av > pk) pk = av; sum += v * v; n++ }
    return { peak: +pk.toFixed(3), rms: +(n ? Math.sqrt(sum / n) : 0).toFixed(4), ms: Math.round(n / pcm.sr * 1000) }; };
  const all = seg(0, 5), tone = seg(1.2, 2.8), sil = seg(3.5, 4.5), lead = seg(0, 0.9);
  R.exportMeasured = { file: mp4, size: buf.length, video: vStream && vStream.codec_name, audio: aStream && aStream.codec_name,
    audioDur: aStream && aStream.duration, sampleRate: aStream && aStream.sample_rate, lead, tone, sil, all };
  checks.push(ok(!!aStream, 'الملف المصدَّر فيه تراك صوت', { audio: aStream && aStream.codec_name }));
  checks.push(ok(tone.peak > 0.1 && sil.peak < 0.01 && lead.peak < 0.01,
    'الصوت المصدَّر هو اللي اتسجل بالحرف: نغمة في ١-٣ث وسكوت برّاها', { tone, sil, lead }));
  checks.push(ok(aStream && Math.abs(+aStream.duration - 5) < 0.2, 'مدة تراك الصوت = مدة المشروع', { dur: aStream && aStream.duration }));
} else {
  R.exportMeasured = EX;
  checks.push(ok(false, 'التصدير أنتج ملف', EX));
}

/* ---------- ٧) لقطات حقيقية من البرنامج: العدّاد، التسجيل، والكليب على التايم لاين ---------- */
await ev(`(async()=>{
  const sleep=ms=>new Promise(r=>setTimeout(r,ms));
  S.clips=[]; S.dur=20; S.t=2; S.zoom=110; S.fitTL=false; S.playing=false; S.sel=null;
  const cv=document.createElement('canvas');cv.width=960;cv.height=540;const g=cv.getContext('2d');
  const gr=g.createLinearGradient(0,0,960,540);gr.addColorStop(0,'#1b3b5a');gr.addColorStop(1,'#7b3f2a');
  g.fillStyle=gr;g.fillRect(0,0,960,540);g.fillStyle='#ffffff22';g.beginPath();g.arc(760,150,90,0,7);g.fill();
  g.fillStyle='#fff';g.font='700 46px Cairo, sans-serif';g.textAlign='center';g.fillText('مشهد من الحلقة',480,300);
  const im=new Image();im.src=cv.toDataURL();await new Promise(r=>{im.onload=r});
  addClip({type:'media',track:'media',start:0,dur:8,name:'scene.png',el:im,p:{fit:'cover',vol:1}},false);
  addClip({type:'text',track:'text',start:0,dur:6,text:'افتكاسات',p:{size:80,col:'#fff',x:.5,y:.2}},false);
  const a=ac(),sr=a.sampleRate,n=Math.floor(sr*8),b=a.createBuffer(1,n,sr),d=b.getChannelData(0);
  for(let i=0;i<n;i++){const t=i/sr;d[i]=Math.sin(2*Math.PI*220*t)*0.15*(0.5+0.5*Math.sin(t*2))}
  addClip({type:'audio',track:'audio',start:0,dur:8,name:'موسيقى.wav',buf:b,p:{vol:.35}},false);
  try{buildTL();insp();req()}catch(e){}
  NARR17.ST.play=true;NARR17.ST.cd=3;NARR17.ST.where='cursor';NARR17.ST.norm=true;
  NARR17.open();await sleep(500);
  document.querySelector('#nrOv #nrGo').click();
  return 'ok';
})()`);
await new Promise(r => setTimeout(r, 1400)); await shot(path.join(OUT, 'narr-countdown.png'));
await new Promise(r => setTimeout(r, 3000)); await shot(path.join(OUT, 'narr-recording.png'));
await ev("document.querySelector('#nrOv #nrFStop').click()");
await new Promise(r => setTimeout(r, 2500));
/* بعد ما الكليب ينزل: نقفل اللوحة ونصوّر التايم لاين عشان الموجة الحقيقية تبان */
await ev(`(async()=>{const sleep=ms=>new Promise(r=>setTimeout(r,ms));
  NARR17.close(); await sleep(400);
  const a=S.clips.find(x=>x.type==='audio'&&/تعليق/.test(x.name||''));
  if(a){S.sel=a.id;S.t=a.start+Math.min(0.6,a.dur/2);}
  try{buildTL();insp();req()}catch(e){}
  await sleep(1200); return 'ok'})()`);
await new Promise(r => setTimeout(r, 900)); await shot(path.join(OUT, 'narr-timeline.png'));

R.checks = checks; R.pass = fail.length === 0; R.fail = fail;
console.log(JSON.stringify(R, null, 1));
ws.close(); chrome.kill('SIGKILL'); srv.close();
process.exit(R.pass ? 0 : 1);
