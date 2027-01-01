/* gm-rec-check — محور التسجيل: اللوحة، الدقة، النزول على التايم لاين، والعد التنازلي.
   بيشغّل البرنامج بأجهزة وهمية (كاميرا + مايك) وبيسجّل فعلاً، وبعدها بيقيس الكليبس
   اللي نزلت على التايم لاين. مسار الشاشة/النافذة مش بيشتغل في المتصفح بلا واجهة،
   فبنسيبه (بيتجرّب على ويندوز). */
import path from 'path'; import http from 'http';
import { sendFile } from '../tools/serve-range.mjs';
const ROOT = new URL('../app', import.meta.url).pathname;
const MIME={'.html':'text/html','.js':'text/javascript','.css':'text/css','.json':'application/json','.png':'image/png','.jpg':'image/jpeg','.webp':'image/webp','.svg':'image/svg+xml','.woff2':'font/woff2','.ttf':'font/ttf','.mp4':'video/mp4','.wasm':'application/wasm','.mp3':'audio/mpeg','.wav':'audio/wav'};
const fails=[]; let pass=0;
const ok=(c,m)=>{ if(c) pass++; else fails.push(m); };
const srv=await new Promise(r=>{const s=http.createServer((q,res)=>{let p=decodeURIComponent(q.url.split('?')[0]);if(p==='/')p='/index.html';sendFile(q,res,path.join(ROOT,p),MIME)});s.listen(9041,'127.0.0.1',()=>r(s))});
const puppeteer=(await import('puppeteer-core')).default;
const b=await puppeteer.launch({executablePath:'/usr/bin/google-chrome',headless:'new',args:['--no-sandbox','--disable-dev-shm-usage','--enable-unsafe-swiftshader','--use-fake-ui-for-media-stream','--use-fake-device-for-media-stream','--autoplay-policy=no-user-gesture-required']});
const page=await b.newPage(); await page.setViewport({width:1280,height:800});
await page.goto('http://127.0.0.1:9041/index.html',{waitUntil:'load',timeout:120000});
await page.waitForFunction('window.S && window.buildTL',{timeout:120000});
await new Promise(r=>setTimeout(r,2500));

/* ١) اللوحة بتفتح وفيها الإعدادات المطلوبة */
const panel=await page.evaluate(()=>{
  GMREC.open();
  const p=document.getElementById('gmrP');
  if(!p) return {open:false};
  const modes=[...p.querySelectorAll('.gmr-modes button')].map(b=>b.textContent.trim());
  return {open:true, modes, hasRes:!!p.querySelector('#gmrRes'), hasFps:!!p.querySelector('#gmrFps'), hasCam:!!p.querySelector('#gmrCam'),
    hasMic:!!p.querySelector('#gmrMic'), hasPlace:!!p.querySelector('#gmrPlace'), hasGo:!!p.querySelector('.gmr-go'),
    resOptions:[...p.querySelectorAll('#gmrRes option')].map(o=>o.value)};
});
ok(panel.open,'لوحة التسجيل بتفتح');
ok(panel.modes.length>=5,'فيها الأوضاع (شاشة/منطقة/نافذة/كاميرا/شاشة+كاميرا/صوت) — لقيت '+panel.modes.length);
ok(panel.hasRes&&panel.hasFps&&panel.hasMic&&panel.hasPlace&&panel.hasGo,'فيها الدقة والإطارات والمايك ومكان النزول وزر البدء');
ok(await page.evaluate(()=>{const p=document.getElementById('gmrP');const m=[...p.querySelectorAll('.gmr-modes button')].find(b=>/كاميرا|Camera/.test(b.textContent));if(m)m.click();return true}) && await new Promise(r=>setTimeout(r,600)) === undefined && await page.evaluate(()=>!!document.querySelector('#gmrP #gmrCam')),'قايمة الكاميرا بتظهر في وضع الكاميرا');
ok(JSON.stringify(panel.resOptions)===JSON.stringify(['src','1080','720','480']),'إعداد الدقة فيه زي المصدر و1080 و720 و480');

/* دالة تسجيل واحدة: وضع كاميرا + مايك، بعدد ثواني محدد، وبترجّع الكليبس الجديدة */
const record=async(opt)=>page.evaluate(async(o)=>{
  const p=document.getElementById('gmrP');
  const modeBtn=[...p.querySelectorAll('.gmr-modes button')].find(b=>/كاميرا|Camera/.test(b.textContent));
  if(modeBtn)modeBtn.click();
  await new Promise(r=>setTimeout(r,450));
  const cd=p.querySelector('#gmrCdOn'); if(cd){ if(!!cd.checked!==!!o.cd) cd.click(); }
  const rs=p.querySelector('#gmrRes'); if(rs&&rs.value!==o.res){rs.value=o.res;rs.dispatchEvent(new Event('change'))}
  const pl=p.querySelector('#gmrPlace'); if(pl&&pl.value!==o.place){pl.value=o.place;pl.dispatchEvent(new Event('change'))}
  await new Promise(r=>setTimeout(r,350));
  const before=S.clips.map(c=>c.id||c.name).join(',');
  const t0=performance.now();
  p.querySelector('.gmr-go').click();
  const stxt=()=>((document.querySelector('#gmrSt')||{}).textContent||'').trim();
  let sawCd=false, waited=0;
  while(waited<9000){ if(document.getElementById('gmrCd'))sawCd=true; if(/بيسجّل|Recording…/.test(stxt()))break; await new Promise(r=>setTimeout(r,80)); waited+=80; }
  const startedAfter=Math.round(performance.now()-t0);
  const statusWhile=stxt();
  await new Promise(r=>setTimeout(r,o.secs*1000));
  /* المؤشر على التايم لاين: بنقيسه والتسجيل شغال */
  const chipEl=document.getElementById('gmrTlChip');
  const chip1={cls:chipEl?chipEl.className:null, disp:chipEl?getComputedStyle(chipEl).display:null,
    t:chipEl&&chipEl.querySelector('#gmrTlT')?chipEl.querySelector('#gmrTlT').textContent:null,
    src:chipEl&&chipEl.querySelector('#gmrTlSrc')?chipEl.querySelector('#gmrTlSrc').textContent:null,
    inBar:!!(chipEl&&chipEl.closest('#tlbar')), dot:chipEl?getComputedStyle(chipEl.querySelector('.dot')).backgroundColor:null,
    wasOn:!!(chipEl&&chipEl.classList.contains('on'))};
  await new Promise(r=>setTimeout(r,700));
  const chip2=chipEl&&chipEl.querySelector('#gmrTlT')?chipEl.querySelector('#gmrTlT').textContent:null;
  GMREC.stop();
  let w2=0; while(w2<12000 && S.clips.map(c=>c.id||c.name).join(',')===before){await new Promise(r=>setTimeout(r,150));w2+=150}
  let w3=0; while(w3<8000 && GMREC.state.on){await new Promise(r=>setTimeout(r,100));w3+=100}
  const fresh=S.clips.filter(c=>!/camera|mic|screen|system/.test('')&&true).slice(-2);
  const clips=S.clips.slice(-2).map(c=>({type:c.type,track:c.track,start:+(c.start||0).toFixed(2),dur:+(c.dur||0).toFixed(2),name:c.name||''}));
  let dims=null;
  try{
    const vc=S.clips.filter(c=>c.type==='media').slice(-1)[0];
    if(vc&&vc.el){ const v=vc.el; if(!v.videoWidth)await new Promise(r=>{v.onloadedmetadata=()=>r();setTimeout(r,3000)}); dims={w:v.videoWidth,h:v.videoHeight}; }
  }catch(e){}
  return {startedAfter, statusWhile, sawCd, clips, dims, chip:chip1, chipT2:chip2, st:stxt(), projectEnd:Math.max(0,...S.clips.map(c=>+c.start+ +c.dur))};
},opt);

/* ٢) تسجيل ٥٨٠ بكسل بدون عد تنازلي */
const r480=await record({res:'480',cd:false,place:'playhead',secs:1.3});   /* + 0.7s قياس المؤشر = ~2s */
ok(r480.clips.length===2,'كاميرا + مايك بينزلوا كليبين ('+r480.clips.length+')');
ok(r480.clips.some(c=>c.type==='media')&&r480.clips.some(c=>c.type==='audio'),'كليب فيديو + كليب صوت');
ok(r480.clips.every(c=>Math.abs(c.dur-2)<=0.5),'المدة قريبة من ٢ ثانية ('+r480.clips.map(c=>c.dur).join(' / ')+')');
ok(Math.abs(r480.clips[0].start-r480.clips[1].start)<=0.15,'الفيديو والصوت بيبدأوا مع بعض ('+r480.clips.map(c=>c.start).join(' / ')+')');
ok(r480.startedAfter<1500,'بدون عد تنازلي التسجيل بيبدأ فورًا ('+r480.startedAfter+'ms)');
ok(!r480.sawCd,'مفيش عد تنازلي لما يكون مقفول');
ok(!!r480.dims&&Math.abs(r480.dims.h-480)<=8,'الدقة 480 بتنفّذ فعلاً (المقاس '+JSON.stringify(r480.dims)+')');

/* ٣) 720 + عد تنازلي + النزول في آخر المشروع */
const r720=await record({res:'720',cd:true,place:'end',secs:1.5});
ok(r720.sawCd,'العد التنازلي بيظهر لما يكون مفتوح');
ok(!!r720.dims&&Math.abs(r720.dims.h-720)<=10,'الدقة 720 بتنفّذ فعلاً (المقاس '+JSON.stringify(r720.dims)+')');
const lastClip=r720.clips[r720.clips.length-1];
ok(lastClip.start>=r480.projectEnd-0.05,'«آخر المشروع» بينزل بعد نهاية الكل ('+lastClip.start+' >= '+r480.projectEnd.toFixed(2)+')');
ok(/7\d\d×720|720/.test(r720.statusWhile),'سطر الحالة بيقول المقاس الحقيقي ('+r720.statusWhile+')');

/* ٤) رياضيات المنطقة: مستطيل عادي، بره الشاشة، صغير جدًا، مقاس فردي */
const rg=await page.evaluate(()=>{
  try{
  const P=GMREC.regionPx;
  return {
    normal:P({x:.25,y:.25,w:.5,h:.5},1920,1080),
    out:P({x:.8,y:.8,w:.5,h:.5},1920,1080),
    tiny:P({x:.5,y:.5,w:.005,h:.005},1920,1080),
    odd:P({x:0,y:0,w:0.3001,h:0.3001},1000,1000),
    zero:P({x:0,y:0,w:0,h:0},1920,1080),
    neg:P({x:-.5,y:-.5,w:.4,h:.4},1920,1080),
    exact:P({x:0,y:0,w:1,h:1},1920,1080)
  };
  }catch(e){ return {err:String(e&&e.message||e)} }
});
ok(!rg.err,'دالة رياضيات المنطقة موجودة ('+(rg.err||'ok')+')');
if(rg.err){ rg.normal=rg.out=rg.tiny=rg.odd=rg.zero=rg.neg=rg.exact={ok:false,w:0,h:0,x:0,y:0}; }
ok(rg.normal.ok&&rg.normal.w===960&&rg.normal.h===540,'منطقة عادية: ٥٠٪ من 1920×1080 = '+rg.normal.w+'×'+rg.normal.h);
ok(rg.exact.ok&&rg.exact.w===1920&&rg.exact.h===1080,'منطقة = الشاشة كلها بتطلع بالمقاس الكامل');
ok(rg.out.ok&&rg.out.x+rg.out.w<=1920&&rg.out.y+rg.out.h<=1080,'السحب لبره الشاشة بيتقصّ جوه الكادر ('+rg.out.x+'+'+rg.out.w+')');
ok(!rg.tiny.ok&&rg.tiny.why==='small','المنطقة الصغيرة جدًا بترفض');
ok(!rg.zero.ok,'مساحة صفر بترفض');
ok(rg.neg.ok&&rg.neg.x===0&&rg.neg.y===0,'الإحداثيات السالبة بتتظبط على صفر');
ok(rg.odd.ok&&rg.odd.w%2===0&&rg.odd.h%2===0,'المقاس الفردي بيتقرّب لزوجي ('+rg.odd.w+'×'+rg.odd.h+')');

/* ٥) رسالة رفض الصلاحية عربية ومفهومة */
const msgs=await page.evaluate(()=>{try{return {screen:GMREC.denyMsg('screen'),mic:GMREC.denyMsg('mic')}}catch(e){return {screen:'',mic:''}}});
ok(/ويندوز/.test(msgs.screen)&&!/[A-Za-z]{6,}/.test(msgs.screen),'رسالة رفض الشاشة عربية وفيها خطوة واضحة ('+msgs.screen.slice(0,40)+'…)');
ok(/مايك/.test(msgs.mic)&&/ويندوز/.test(msgs.mic),'رسالة المايك بتقول يعمل إيه ('+msgs.mic.slice(0,40)+'…)');
const goneMsg=await page.evaluate(()=>{try{return GMREC.denyMsg('window-gone')}catch(e){return ''}});
ok(/اتقفلت/.test(goneMsg)&&/نافذة تانية/.test(goneMsg),'رسالة النافذة اللي اتقفلت بتقول يعمل إيه ('+goneMsg.slice(0,40)+'…)');

/* ٦) تسجيلين في نفس الثانية: الأسماء لازم تختلف */
const same=await page.evaluate(async()=>{
  const RealDate=window.Date;
  const FIXED=1767225600000;
  function FakeDate(...a){ return a.length?new RealDate(...a):new RealDate(FIXED); }
  FakeDate.prototype=RealDate.prototype; FakeDate.now=()=>FIXED; FakeDate.parse=RealDate.parse; FakeDate.UTC=RealDate.UTC;
  window.Date=FakeDate;
  const rec=async(secs)=>{
    const p=document.getElementById('gmrP');
    const m=[...p.querySelectorAll('.gmr-modes button')].find(b=>/كاميرا|Camera/.test(b.textContent));if(m)m.click();
    await new Promise(r=>setTimeout(r,400));
    const cd=p.querySelector('#gmrCdOn'); if(cd&&cd.checked)cd.click();
    const before=S.clips.length;
    p.querySelector('.gmr-go').click();
    const st=()=>((document.querySelector('#gmrSt')||{}).textContent||'');
    let w=0;while(w<8000&&!/بيسجّل|Recording…/.test(st())){await new Promise(r=>setTimeout(r,80));w+=80}
    await new Promise(r=>setTimeout(r,secs*1000));
    GMREC.stop();
    let w2=0;while(w2<12000&&S.clips.length===before){await new Promise(r=>setTimeout(r,150));w2+=150}
    let w3=0;while(w3<8000&&GMREC.state.on){await new Promise(r=>setTimeout(r,100));w3+=100}
    return S.clips.slice(-2).map(c=>c.name||'');
  };
  const a=await rec(1); const b=await rec(1);
  window.Date=RealDate;
  return {a,b};
});
const namesA=same.a.filter(Boolean), namesB=same.b.filter(Boolean);
ok(namesA.length>0&&namesB.length>0,'التسجيلين اتنفذوا ('+namesA.join(',')+' / '+namesB.join(',')+')');
ok(namesA.every(n=>namesB.every(m=>m!==n)),'نفس الثانية: أسماء الملفات مختلفة بين التسجيلين');

/* ٧) مؤشر التسجيل على التايم لاين (اتقاس والتسجيل شغال في r480) */
ok(r480.chip&&r480.chip.wasOn,'المؤشر بيظهر على التايم لاين وقت التسجيل (cls='+(r480.chip&&r480.chip.cls)+')');
ok(r480.chip&&r480.chip.disp!=='none','المؤشر ظاهر مش مخفي (display='+(r480.chip&&r480.chip.disp)+')');
ok(r480.chip&&r480.chip.inBar,'المؤشر جوه شريط التايم لاين نفسه');
ok(r480.chip&&r480.chip.t!==r480.chipT2,'العدّاد بيمشي ('+(r480.chip&&r480.chip.t)+' → '+r480.chipT2+')');
ok(r480.chip&&/rgb\(255, 90, 77\)/.test(r480.chip.dot),'النقطة حمراء ('+(r480.chip&&r480.chip.dot)+')');
ok(r480.chip&&/كاميرا|camera/.test(r480.chip.src||''),'اسم المصدر مكتوب ('+(r480.chip&&r480.chip.src)+')');

/* ٨) نصوص اللوحة من ملف الترجمة: بتتقلب إنجليزي */
const i18n=await page.evaluate(async()=>{
  if(!window.GM_I18N) return {skip:'no-i18n'};
  const before=GM_I18N.lang;
  GM_I18N.setLang('en');
  const old=document.getElementById('gmrP'); if(old)old.remove();
  GMREC.open();
  await new Promise(r=>setTimeout(r,600));
  const p=document.getElementById('gmrP');
  const txt=(p&&p.textContent)||'';
  const hasRes=/Resolution/.test(txt), hasStart=/Start recording|Stop/.test(txt);
  GM_I18N.setLang('ar');
  const old2=document.getElementById('gmrP'); if(old2)old2.remove();
  GMREC.open();
  await new Promise(r=>setTimeout(r,500));
  const txtAr=(document.getElementById('gmrP')||{}).textContent||'';
  return {hasRes, hasStart, arOk:/الدقة/.test(txtAr), before};
});
if(i18n.skip){ ok(false,'محرك الترجمة مش موجود'); }
else {
  ok(i18n.hasRes,'اللوحة بالإنجليزي: إعداد الدقة اتترجم ('+i18n.hasRes+')');
  ok(i18n.hasStart,'اللوحة بالإنجليزي: زر البدء اتترجم');
  ok(i18n.arOk,'رجعت عربي زي الأول');
}

/* ٩) الإيقاف المؤقت: المدة بتستثني وقت الوقفة */
const pause=await page.evaluate(async()=>{
  GMREC.open(); await new Promise(r=>setTimeout(r,400));
  const p=document.getElementById('gmrP');
  const m=[...p.querySelectorAll('.gmr-modes button')].find(b=>/كاميرا|Camera/.test(b.textContent));if(m)m.click();
  await new Promise(r=>setTimeout(r,400));
  const cd=p.querySelector('#gmrCdOn'); if(cd&&cd.checked)cd.click();
  let w0=0; while(w0<8000 && GMREC.state.on){await new Promise(r=>setTimeout(r,100));w0+=100}
  const before=S.clips.length;
  p.querySelector('.gmr-go').click();
  const st=()=>((document.querySelector('#gmrSt')||{}).textContent||'');
  let w=0;while(w<8000&&!/بيسجّل|Recording…/.test(st())){await new Promise(r=>setTimeout(r,80));w+=80}
  await new Promise(r=>setTimeout(r,1000));
  document.dispatchEvent(new KeyboardEvent('keydown',{key:' ',code:'Space',bubbles:true}));   /* مسافة = وقفة */
  const pausedNow=GMREC.state.paused;
  await new Promise(r=>setTimeout(r,2000));
  document.dispatchEvent(new KeyboardEvent('keydown',{key:' ',code:'Space',bubbles:true}));   /* مسافة = استكمال */
  const resumedNow=!GMREC.state.paused;
  await new Promise(r=>setTimeout(r,1000));
  document.dispatchEvent(new KeyboardEvent('keydown',{key:'Escape',code:'Escape',bubbles:true}));  /* Esc = إيقاف */
  let w2=0;while(w2<12000&&GMREC.state.on){await new Promise(r=>setTimeout(r,150));w2+=150}
  await new Promise(r=>setTimeout(r,1200));
  const c=S.clips[S.clips.length-1];
  return {pausedNow, resumedNow, dur:c?+(c.dur||0).toFixed(2):null, stoppedByEsc:!GMREC.state.on};
});
ok(pause.pausedNow,'مسافة بتوقف التسجيل مؤقتًا');
ok(pause.resumedNow,'مسافة تانية بترجّع التسجيل');
ok(pause.stoppedByEsc,'Esc بيوقف التسجيل');
ok(pause.dur!==null&&Math.abs(pause.dur-2)<=0.7,'المدة بتستثني وقت الوقفة (٢ ثانية تسجيل + ٢ وقفة → '+pause.dur+'ث)');

/* ١٠) بيانات آخر تسجيل فيها الملفات */
const lastInfo=await page.evaluate(()=>{const L=GMREC.last;return L?{dur:L.dur,n:(L.files||[]).length,names:(L.files||[]).map(f=>f.name)}:null});
ok(!!lastInfo&&lastInfo.n>=2,'بيانات آخر تسجيل فيها الملفات ('+(lastInfo?lastInfo.n:0)+')');

await b.close(); srv.close();
console.log((fails.length?'FAIL':'PASS')+' — نجح '+pass+' / فشل '+fails.length);
fails.forEach(f=>console.log('  ✖ '+f));
process.exit(fails.length?1:0);
