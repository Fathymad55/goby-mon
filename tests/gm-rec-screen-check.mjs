/* gm-rec-screen-check — محور التسجيل: مسار الشاشة الحقيقي (مش بديل الكاميرا).
   --------------------------------------------------------------------------
   الفحص القديم (gm-rec-check.mjs) بيسجّل بالكاميرا الوهمية بس، لأن الالتقاط في
   المتصفح بلا واجهة مش بيشتغل. الفحص ده بيشغّل البرنامج بواجهة حقيقية على شاشة
   افتراضية (Xvfb) مع اختيار الشاشة تلقائي، فبيسجّل الشاشة فعلًا وبيقيس:

     ١) اللوحة فيها أوضاع الشاشة/المنطقة/النافذة + قايمة المايك + كتم صوت النظام.
     ٢) تسجيل شاشة + مايك + صوت نظام: الكليبس التلاتة بينزلوا متزامنين على التايم لاين.
     ٣) كتم صوت النظام: مفيش كليب صوت نظام خالص.
     ٤) المنطقة: الكليب بيتقص للمستطيل المحدد فعلًا.
     ٥) العد التنازلي بيأخّر البدء.
     ٦) «شاشة + كاميرا»: الكاميرا كليب تاني على مسار لوحده في نفس اللحظة (PiP).
     ٧) مكان النزول عند المؤشر.

   التشغيل:  xvfb-run -a node tests/gm-rec-screen-check.mjs
   على ويندوز:  node tests/gm-rec-screen-check.mjs
*/
import path from 'path'; import http from 'http';
import { sendFile } from '../tools/serve-range.mjs';
const ROOT = new URL('../app', import.meta.url).pathname;
const MIME={'.html':'text/html','.js':'text/javascript','.css':'text/css','.json':'application/json','.png':'image/png','.jpg':'image/jpeg','.webp':'image/webp','.svg':'image/svg+xml','.woff2':'font/woff2','.ttf':'font/ttf','.mp4':'video/mp4','.wasm':'application/wasm','.mp3':'audio/mpeg','.wav':'audio/wav'};
const SHOTS = process.env.SHOTS || '';
const fails=[]; let pass=0;
const ok=(c,m)=>{ if(c) pass++; else fails.push(m); };
const srv=await new Promise(r=>{const s=http.createServer((q,res)=>{let p=decodeURIComponent(q.url.split('?')[0]);if(p==='/')p='/index.html';sendFile(q,res,path.join(ROOT,p),MIME)});s.listen(9042,'127.0.0.1',()=>r(s))});
const puppeteer=(await import('puppeteer-core')).default;
const b=await puppeteer.launch({
  executablePath: process.env.CHROME || '/usr/bin/google-chrome',
  headless:false,          /* الالتقاط محتاج واجهة حقيقية */
  args:['--no-sandbox','--disable-dev-shm-usage','--enable-unsafe-swiftshader',
    '--allow-http-screen-capture','--auto-select-desktop-capture-source=Entire screen',
    '--use-fake-ui-for-media-stream','--use-fake-device-for-media-stream',
    '--autoplay-policy=no-user-gesture-required','--window-size=1400,900']
});
const page=await b.newPage(); await page.setViewport({width:1400,height:900});
const errs=[]; page.on('pageerror',e=>errs.push(String(e&&e.message||e)));
await page.goto('http://127.0.0.1:9042/index.html',{waitUntil:'load',timeout:120000});
await page.waitForFunction('window.S && window.buildTL',{timeout:120000});
await new Promise(r=>setTimeout(r,2500));

/* ١) اللوحة: الأوضاع، قايمة المايك، كتم صوت النظام */
const panel=await page.evaluate(async()=>{
  GMREC.open(); await new Promise(r=>setTimeout(r,900));
  const p=document.getElementById('gmrP'); if(!p) return {open:false};
  const modeBtns=[...p.querySelectorAll('.gmr-modes button')].map(b=>b.dataset.m);
  const micSel=p.querySelector('#gmrMic');
  const sys=p.querySelector('#gmrSysOn'), micOn=p.querySelector('#gmrMicOn'), cd=p.querySelector('#gmrCdOn');
  const micOpts=micSel?[...micSel.querySelectorAll('option')].map(o=>o.textContent.trim()):[];
  return {open:true, modeBtns, micOpts, hasMicSel:!!micSel, sys:sys?{checked:sys.checked,disabled:sys.disabled}:null,
    micOn:!!micOn, cd:!!cd};
});
ok(panel.open,'لوحة التسجيل بتفتح');
ok(['screen','region','window'].every(m=>panel.modeBtns.includes(m)),'فيها أوضاع الشاشة والمنطقة والنافذة ('+panel.modeBtns.join(',')+')');
ok(panel.hasMicSel&&panel.micOpts.length>=1,'قايمة المايك موجودة وفيها أجهزة ('+panel.micOpts.join(' | ')+')');
ok(!!panel.sys&&!panel.sys.disabled,'مفتاح صوت النظام متاح (يتكتم ويشتغل)');
ok(panel.micOn&&panel.cd,'فيها مفتاح صوت المايك والعد التنازلي');

/* دالة تسجيل واحدة على مسار الشاشة الحقيقي */
const rec=async(o)=>page.evaluate(async(o)=>{
  const p=document.getElementById('gmrP'); if(!p){ GMREC.open(); await new Promise(r=>setTimeout(r,600)); }
  const P=document.getElementById('gmrP');
  const mb=[...P.querySelectorAll('.gmr-modes button')].find(b=>b.dataset.m===o.mode);
  if(mb&&!mb.classList.contains('on')){ mb.click(); await new Promise(r=>setTimeout(r,700)); }
  const P2=document.getElementById('gmrP');
  const cd=P2.querySelector('#gmrCdOn'); if(cd&&!!cd.checked!==!!o.cd) cd.click();
  const micOn=P2.querySelector('#gmrMicOn'); if(micOn&&!!micOn.checked!==!!o.mic) micOn.click();
  const sys=P2.querySelector('#gmrSysOn'); if(sys&&!sys.disabled&&!!sys.checked!==!!o.sys) sys.click();
  const pl=P2.querySelector('#gmrPlace'); if(pl&&pl.value!==o.place){pl.value=o.place;pl.dispatchEvent(new Event('change'))}
  if(o.mode==='region'){ GMREC.state.region=o.region||{x:.25,y:.25,w:.5,h:.5}; }
  else GMREC.state.region=null;
  if(o.playhead!=null){ S.t=o.playhead; try{buildTL()}catch(e){} }
  await new Promise(r=>setTimeout(r,400));
  const before=S.clips.length;
  const t0=performance.now();
  P2.querySelector('.gmr-go').click();
  const st=()=>((document.querySelector('#gmrSt')||{}).textContent||'').trim();
  let sawCd=false,w=0;
  while(w<20000){ if(document.getElementById('gmrCd'))sawCd=true; if(/بيسجّل|Recording…/.test(st()))break; await new Promise(r=>setTimeout(r,80)); w+=80; }
  const startedAfter=Math.round(performance.now()-t0);
  const statusWhile=st();
  await new Promise(r=>setTimeout(r,o.secs*1000));
  GMREC.stop();
  let w2=0; while(w2<20000 && S.clips.length===before){ await new Promise(r=>setTimeout(r,150)); w2+=150; }
  let w3=0; while(w3<20000 && GMREC.state.on){ await new Promise(r=>setTimeout(r,100)); w3+=100; }
  await new Promise(r=>setTimeout(r,1600));
  const fresh=S.clips.slice(before).map(c=>({type:c.type,track:c.track,start:+(+c.start).toFixed(3),dur:+(+c.dur).toFixed(3),
    name:c.name||'', hasEl:!!(c.el&&c.el.src), vw:c.el&&c.el.videoWidth, vh:c.el&&c.el.videoHeight,
    pip:c.p&&c.p.sc!=null?c.p.sc:null}));
  return {startedAfter,statusWhile,sawCd,clips:fresh,before,st:st(),
    lastDur:GMREC.last?GMREC.last.dur:null,
    lastFiles:(GMREC.last&&GMREC.last.files||[]).map(f=>f.name||'')};
},o);
const byLabel=(clips,k)=>clips.filter(c=>new RegExp(k).test(c.name));

/* ٢) شاشة + مايك + صوت النظام: لازم التلاتة ينزلوا متزامنين */
const rScreen=await rec({mode:'screen',cd:false,mic:true,sys:true,place:'playhead',secs:2.4});
const vids=rScreen.clips.filter(c=>c.type==='media');
const auds=rScreen.clips.filter(c=>c.type==='audio');
ok(vids.length===1,'تسجيل الشاشة نزّل كليب فيديو واحد ('+vids.length+')');
ok(!!vids[0]&&vids[0].vw>200&&vids[0].vh>200,'كليب الشاشة فيه صورة حقيقية ('+(vids[0]?vids[0].vw+'×'+vids[0].vh:'—')+')');
ok(!!vids[0]&&vids[0].hasEl,'كليب الشاشة قابل للتشغيل جوه البرنامج');
ok(/بيسجّل|Recording/.test(rScreen.statusWhile)&&/\d+×\d+/.test(rScreen.statusWhile),'سطر الحالة بيقول المقاس الحقيقي ('+rScreen.statusWhile+')');
const sysClip=byLabel(rScreen.clips,'system')[0];
const micClip=byLabel(rScreen.clips,'mic')[0];
ok(auds.length===2,'صوت النظام والمايك نزلوا كليبين صوت ('+auds.length+')');
ok(!!sysClip&&!!micClip,'الملفات اسمها واضح: نظام ('+(sysClip&&sysClip.name)+') ومايك ('+(micClip&&micClip.name)+')');
const base=vids[0]?vids[0].start:0;
ok(!!sysClip&&Math.abs(sysClip.start-base)<=0.15,'صوت النظام متزامن مع الصورة (نزل '+sysClip.start+' × الصورة '+base+')');
ok(!!micClip&&Math.abs(micClip.start-base)<=0.15,'المايك متزامن مع الصورة (نزل '+micClip.start+' × الصورة '+base+')');
ok(!!sysClip&&!!micClip&&sysClip.track!==micClip.track,'صوت النظام والمايك على مسارين مختلفين — مش ملزوقين ورا بعض');
ok(!!vids[0]&&Math.abs(vids[0].dur-2.4)<=0.9,'مدة الفيديو قريبة من ٢.٤ ثانية ('+(vids[0]&&vids[0].dur)+')');
if(SHOTS){ await page.screenshot({path:path.join(SHOTS,'rec-screen-after.png')}); }

/* ٣) كتم صوت النظام */
const rMute=await rec({mode:'screen',cd:false,mic:true,sys:false,place:'end',secs:1.6});
ok(byLabel(rMute.clips,'system').length===0,'مع كتم صوت النظام مفيش كليب صوت نظام خالص');
ok(rMute.clips.filter(c=>c.type==='media').length===1,'لما صوت النظام مكتوم الفيديو بينزل عادي');
ok(byLabel(rMute.clips,'mic').length===1,'المايك بيفضل شغال وصوت النظام مكتوم');

/* ٤) المنطقة: قص فعلي */
const screenW=vids[0]?vids[0].vw:0, screenH=vids[0]?vids[0].vh:0;
const rRegion=await rec({mode:'region',cd:false,mic:false,sys:false,place:'end',secs:1.6,region:{x:.25,y:.25,w:.5,h:.5}});
const rv=rRegion.clips.filter(c=>c.type==='media')[0];
ok(!!rv,'وضع المنطقة سجّل كليب فيديو');
ok(!!rv&&!!screenW&&Math.abs(rv.vw-screenW*0.5)<=12&&Math.abs(rv.vh-screenH*0.5)<=12,
  'كليب المنطقة متقص لنص الشاشة ('+(rv?rv.vw+'×'+rv.vh:'—')+' من '+screenW+'×'+screenH+')');
ok(!!rv&&rv.vw%2===0&&rv.vh%2===0,'مقاس المنطقة زوجي — مفيش كادر بيكسر المشغّل');
if(SHOTS){ await page.screenshot({path:path.join(SHOTS,'rec-region.png')}); }

/* ٥) العد التنازلي */
const rCd=await rec({mode:'screen',cd:true,mic:false,sys:false,place:'end',secs:1.2});
ok(rCd.sawCd,'العد التنازلي بيظهر على الشاشة');
ok(rCd.startedAfter>=2600,'التسجيل استنى العد التنازلي قبل ما يبدأ ('+rCd.startedAfter+'ms)');

/* ٦) شاشة + كاميرا: الكاميرا كليب تاني على مسار لوحده في نفس اللحظة */
const rBoth=await rec({mode:'both',cd:false,mic:false,sys:false,place:'end',secs:1.8});
const bv=rBoth.clips.filter(c=>c.type==='media');
ok(bv.length===2,'«شاشة + كاميرا» نزّل كليبين فيديو ('+bv.length+')');
ok(bv.length===2&&bv[0].track!==bv[1].track,'الشاشة والكاميرا على مسارين مختلفين');
ok(bv.length===2&&Math.abs(bv[0].start-bv[1].start)<=0.15,'الشاشة والكاميرا بيبدأوا مع بعض (PiP) ('+bv.map(c=>c.start).join(' / ')+')');
ok(bv.length===2&&bv.some(c=>c.pip!=null&&c.pip<1),'كاميرا الشاشة+كاميرا نزلت صورة صغيرة في الركن');

/* ٧) مكان النزول عند المؤشر */
const rAt=await rec({mode:'screen',cd:false,mic:false,sys:false,place:'playhead',secs:1.2,playhead:6});
const av=rAt.clips.filter(c=>c.type==='media')[0];
ok(!!av&&Math.abs(av.start-6)<=0.2,'«عند المؤشر» بينزل عند ٦ ثانية ('+(av&&av.start)+')');

ok(errs.length===0,'مفيش أخطاء JavaScript ('+(errs[0]||'ok')+')');
if(SHOTS){ await page.screenshot({path:path.join(SHOTS,'rec-timeline.png')}); }

await b.close(); srv.close();
console.log((fails.length?'FAIL':'PASS')+' — نجح '+pass+' / فشل '+fails.length);
fails.forEach(f=>console.log('  ✖ '+f));
process.exit(fails.length?1:0);
