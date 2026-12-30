/* st-facepuppet.js — أداة «وش بيتكلم»: تختار صورة وش + ملف صوت، والفم بيتحرك مع الكلام لوحده،
   مع رمش تلقائي. التحليل كله محلي على الجهاز (FACE.envelope + FACE.puppet من facepuppet.js). */
(function(){
 const ID="facepuppet";
 const DEF={w:1280,h:720,src:'',vsrc:'',asrc:'',mouthSize:1,gain:1,smile:0,blink:1,bg:'#101820',inplace:1,subtle:1};
 let key='',rig=null,rigBusy=null,rigErr='';
 let akey='',env=null,envFps=30,aBusy=null,aErr='';
 let vkey='',vtrack=null,vrig=null,vbusy=null,verr='',vprog=0;

 function base(){ return (document.baseURI||location.href).replace(/[^/]*$/,''); }
 function note(g,W,H,msg){
  try{ g.fillStyle='rgba(20,26,36,.82)'; g.fillRect(0,H-46,W,46);
   g.fillStyle='#cfe0f5'; g.font='700 17px CairoSB,sans-serif'; g.textAlign='center'; g.direction='rtl';
   g.fillText(msg,W/2,H-16); g.textAlign='left'; }catch(e){}
 }
 /* ---- تجهيز الوش: كشف + قص + محرك التحريك ---- */
 function loadRig(src){
  if(!src)return Promise.reject(new Error('مفيش صورة'));
  if(key===src&&rig)return Promise.resolve(rig);
  if(rigBusy&&key===src)return rigBusy;
  key=src;rig=null;rigErr='';
  rigBusy=(async()=>{
   const im=await new Promise(function(res,rej){const i=new Image();i.onload=function(){res(i)};i.onerror=function(){rej(new Error('الصورة مش بتفتح'))};i.src=src});
   const d=await FACE.detect(im);
   if(!d||!d.L||!d.L.length)throw new Error('مفيش وش واضح في الصورة');
   const cut=FACE.cutout(im,d.L);
   rig=FACE.puppet(im,d.L,cut);
   try{rig.im=im}catch(e){}
   return rig;
  })();
  rigBusy=rigBusy.catch(function(e){rigErr=String((e&&e.message)||e);rigBusy=null;throw e});
  return rigBusy;
 }
 /* ---- فيديو الوش: تتبع الوش في الفيديو مرة واحدة، وبعدها الحركة بتتحسب من العينات ---- */
 function loadVideo(src,W,H){
  if(!src)return Promise.reject(new Error('مفيش فيديو'));
  if(vkey===src&&vtrack&&vrig)return Promise.resolve({trk:vtrack,rig:vrig});
  if(vbusy&&vkey===src)return vbusy;
  vkey=src;vtrack=null;vrig=null;verr='';vprog=0;
  vbusy=(async()=>{
   const v=document.createElement('video');
   v.muted=true;v.playsInline=true;v.preload='auto';v.src=src;
   await new Promise(function(res,rej){
    const ok=function(){res()};
    v.addEventListener('loadedmetadata',ok,{once:true});
    v.addEventListener('error',function(){rej(new Error('الفيديو مش بيتفتح'))},{once:true});
    setTimeout(ok,8000);
   });
   if(!v.videoWidth)throw new Error('الفيديو مش مقروء');
   const trk=await FACE.track(v,{fps:12,onProg:function(x){vprog=x}});
   if(!trk||!trk.samples||!trk.samples.length)throw new Error('مفيش وش اتلقى في الفيديو');
   const good=trk.samples.filter(function(s){return !s.miss});
   if(!good.length)throw new Error('مفيش وش واضح في الفيديو');
   const tRef=good[Math.floor(good.length/2)].t;
   const rig=await FACE.videoRig(v,trk,tRef,W||1280,H||720);
   vtrack=trk;vrig=rig;vprog=1;
   return {trk:trk,rig:rig};
  })();
  vbusy=vbusy.catch(function(e){verr=String((e&&e.message)||e);vbusy=null;throw e});
  return vbusy;
 }

 /* ---- الصوت → منحنى فتح الفم ---- */
 function loadEnv(src){
  if(!src)return Promise.reject(new Error('مفيش صوت'));
  if(akey===src&&env)return Promise.resolve(env);
  if(aBusy&&akey===src)return aBusy;
  akey=src;env=null;aErr='';
  aBusy=(async()=>{
   const ab=await (await fetch(src)).arrayBuffer();
   const AC=window.AudioContext||window.webkitAudioContext;const ac=new AC();
   const buf=await new Promise(function(res,rej){ac.decodeAudioData(ab,res,function(){rej(new Error('ملف الصوت مش مقروء'))})});
   try{ac.close()}catch(e){}
   env=FACE.envelope(buf,envFps);
   env.__dur=buf.duration;
   return env;
  })();
  aBusy=aBusy.catch(function(e){aErr=String((e&&e.message)||e);aBusy=null;throw e});
  return aBusy;
 }
 /* رمشة كل ~3.4 ثانية */
 function blinkAt(t){ const P=3.4,ph=((t%P)+P)%P; if(ph<3.2)return 0; return Math.sin(((ph-3.2)/0.2)*Math.PI); }
 function render(cv,p,t){
  const W=cv.width,H=cv.height,g=cv.getContext('2d');
  g.clearRect(0,0,W,H);
  /* خلفية شفافة: الوش يتركّب فوق فيديو/صورة تحته بدل ما يغطيها */
  if(!p||p.bg!=='none'){g.fillStyle=(p&&p.bg)||'#101820';g.fillRect(0,0,W,H)}
  const vmode=!!(p&&p.vsrc&&vtrack&&vrig);
  const r=vmode?vrig.P:rig;
  if(!r){
   if(p&&p.src&&key!==p.src&&!rigBusy)loadRig(p.src).then(function(){try{if(window.STC&&STC.refresh)STC.refresh(ID)}catch(e){}},function(){});
   if(p&&p.vsrc&&!vtrack&&!vbusy&&vkey!==p.vsrc)loadVideo(p.vsrc,W,H).then(function(){try{if(window.STC&&STC.refresh)STC.refresh(ID)}catch(e){}},function(){});
   const msg=(p&&p.vsrc)?(verr?('الفيديو: '+String(verr).slice(0,60)):(vbusy?('بيتبع الوش… '+Math.round(vprog*100)+'%'):'بيجهّز الفيديو…')):(rigErr?('الوش مش جاهز: '+String(rigErr).slice(0,70)):((p&&p.src)?'بيجهّز الوش…':'اختار صورة وش أو فيديو وش الأول'));
   note(g,W,H,msg);
   return;
  }
  let open=0;
  if(env&&env.length){ const i=Math.max(0,Math.min(env.length-1,Math.round(Math.max(0,t||0)*envFps))); open=Math.min(1,env[i]*((p&&p.gain)||1)); }
  const bk=blinkAt(t||0)*((p&&p.blink)?1:0);
  const hh=r.h+r.pad;
  let k=Math.min(W*0.92/r.w,H*0.96/hh);
  let ox=(W-r.w*k)/2, oy=H-hh*k, rot=0;
  if(vmode){
   const tr=FACE.trackAt(vtrack,t||0)||vrig.ref, rf=vrig.ref||{nx:.5,ny:.5,s:.2,roll:0};
   const rs=(rf.s>1e-4)?(tr.s/rf.s):1;
   k*=Math.max(.35,Math.min(2.6,rs));
   ox+=((tr.nx||.5)-(rf.nx||.5))*W;
   oy+=((tr.ny||.5)-(rf.ny||.5))*H;
   rot=(tr.roll||0)-(rf.roll||0);
  }
  /* وضع «في مكانه»: بنرسم الصورة الأصلية نفسها، وبناخد من الدمية الفم بس —
     فمافيش راس مكرّرة ولا قص بيضاوي، والتعديل على نفس الوش في نفس مكانه. */
  if(p&&p.inplace&&r.im&&!p.vsrc){
   const bx=r.box.x,by=r.box.y,iw=r.im.naturalWidth,ih=r.im.naturalHeight;
   g.drawImage(r.im,ox-bx*k,oy-by*k,iw*k,ih*k);
   const oc=document.createElement('canvas');oc.width=W;oc.height=H;
   const og=oc.getContext('2d');
   r.render(og,ox,oy,k,{open:open,smile:(p&&p.smile)||0,blinkL:0,blinkR:0,mouthSize:(p&&p.mouthSize)||1,subtle:(p&&p.subtle===0)?0:1});
   const A=r.anchors||{},cx0=(A.cL?A.cL.x:0),cx1=(A.cR?A.cR.x:0),mwA=Math.abs(cx1-cx0)||r.w*0.2;
   const mx0=Math.max(0,Math.floor(ox+(Math.min(cx0,cx1)-mwA*0.35)*k));
   const mx1=Math.min(W,Math.ceil(ox+(Math.max(cx0,cx1)+mwA*0.35)*k));
   const my0=Math.max(0,Math.floor(oy+(r.lipTop-(r.maxH||mwA*0.4))*k));
   const my1=Math.min(H,Math.ceil(oy+(r.lipBot+(r.maxH||mwA*0.4))*k));
   if(mx1>mx0&&my1>my0){
    /* الترقيع بحواف مبلّلة، وإلا بيبان خط مستطيل حوالين الفم */
    const pw=mx1-mx0,ph=my1-my0;
    const pc=document.createElement('canvas');pc.width=pw;pc.height=ph;
    const pg=pc.getContext('2d');
    pg.drawImage(oc,mx0,my0,pw,ph,0,0,pw,ph);
    /* الحواف بتتلحّم بقناع متبلر لوحده، فمحتوى الترقيع بيفضل حاد */
    const f=Math.max(2,Math.round(Math.min(pw,ph)*.18));
    const mk=document.createElement('canvas');mk.width=pw;mk.height=ph;
    const mg=mk.getContext('2d');
    mg.filter="blur("+Math.round(f*.6)+"px)";
    mg.fillStyle="#fff";mg.fillRect(f,f,Math.max(1,pw-2*f),Math.max(1,ph-2*f));
    mg.filter="none";
    pg.globalCompositeOperation="destination-in";
    pg.drawImage(mk,0,0);
    pg.globalCompositeOperation="source-over";
    g.drawImage(pc,mx0,my0);
   }
   return;
  }
  if(rot){
   g.save();g.translate(W/2,H/2);g.rotate(rot);g.translate(-W/2,-H/2);
   r.render(g,ox,oy,k,{open:open,smile:(p&&p.smile)||0,blinkL:bk,blinkR:bk,mouthSize:(p&&p.mouthSize)||1,subtle:(p&&p.subtle===0)?0:1});
   g.restore();
  } else r.render(g,ox,oy,k,{open:open,smile:(p&&p.smile)||0,blinkL:bk,blinkR:bk,mouthSize:(p&&p.mouthSize)||1,subtle:(p&&p.subtle===0)?0:1});
 }
 function primeOne(q,t){
  const jobs=[];
  if(q&&q.src)jobs.push(loadRig(q.src).catch(function(){}));
  if(q&&q.asrc)jobs.push(loadEnv(q.asrc).catch(function(){}));
  if(q&&q.vsrc)jobs.push(loadVideo(q.vsrc,(q.w||1280),(q.h||720)).catch(function(){}));
  return Promise.all(jobs);
 }
 function audioTrack(p){
  const src=p&&p.asrc;if(!src)return null;
  return fetch(src).then(function(r){return r.arrayBuffer()}).then(function(ab){
   const AC=window.AudioContext||window.webkitAudioContext;const ac=new AC();
   return new Promise(function(res,rej){ac.decodeAudioData(ab,function(b){try{ac.close()}catch(e){}res(b)},function(){try{ac.close()}catch(e){}rej(new Error('audio_decode_failed'))})});
  });
 }
 function ui(host,ctx){
  const p=ctx.get();
  host.innerHTML='';
  const wrap=document.createElement('div');wrap.style.cssText='display:flex;flex-direction:column;gap:8px;padding:4px 0';
  const bar=document.createElement('div');bar.style.cssText='display:flex;gap:8px;align-items:center;flex-wrap:wrap';
  const imgIn=document.createElement('input');imgIn.type='file';imgIn.accept='image/*';imgIn.style.display='none';imgIn.id='fpImg';
  const audIn=document.createElement('input');audIn.type='file';audIn.accept='audio/*';audIn.style.display='none';audIn.id='fpAud';
  const vidIn=document.createElement('input');vidIn.type='file';vidIn.accept='video/*';vidIn.style.display='none';vidIn.id='fpVid';
  const bVid=document.createElement('button');bVid.textContent='اختار فيديو الوش';bVid.style.cssText='padding:9px 14px;border-radius:10px;border:1px solid #4a5568;background:#1b2230;color:#dfe9ff;cursor:pointer;font:700 13px CairoSB,sans-serif';
  const bImg=document.createElement('button');bImg.textContent='اختار صورة الوش';bImg.style.cssText='padding:9px 14px;border-radius:10px;border:1px solid #4a5568;background:#1b2230;color:#dfe9ff;cursor:pointer;font:700 13px CairoSB,sans-serif';
  const bAud=document.createElement('button');bAud.textContent='اختار ملف الصوت';bAud.style.cssText=bImg.style.cssText;
  const bPlay=document.createElement('button');bPlay.textContent='شغّل المعاينة';bPlay.style.cssText='padding:9px 14px;border-radius:10px;border:0;background:#2f7d5b;color:#fff;cursor:pointer;font:800 13px CairoSB,sans-serif';
  const st=document.createElement('span');st.id='fpStat';st.style.cssText='font:700 12px CairoSB,sans-serif;color:#9fb3c8';
  bar.appendChild(bVid);bar.appendChild(bImg);bar.appendChild(bAud);bar.appendChild(bPlay);bar.appendChild(imgIn);bar.appendChild(vidIn);bar.appendChild(audIn);bar.appendChild(st);
  wrap.appendChild(bar);
  const pv=document.createElement('canvas');pv.id='fpPrev';pv.width=480;pv.height=270;
  pv.style.cssText='width:100%;max-width:520px;border-radius:10px;background:#0d1117';
  wrap.appendChild(pv);
  const sld=(label,key,min,max,val)=>{const l=document.createElement('label');l.style.cssText='display:flex;gap:8px;align-items:center;font:700 12px CairoSB,sans-serif;color:#dfe9ff';
   const s=document.createElement('input');s.type='range';s.min=min;s.max=max;s.value=val;s.style.cssText='flex:1;min-width:110px';
   const v=document.createElement('span');v.textContent=val;v.style.cssText='min-width:30px;color:#9fb3c8';
   s.oninput=function(){v.textContent=s.value;ctx.set({[key]:Number(s.value)});paint()};
   l.appendChild(document.createTextNode(label));l.appendChild(s);l.appendChild(v);return l};
  const rows=document.createElement('div');rows.style.cssText='display:flex;flex-direction:column;gap:6px';
  rows.appendChild(sld('حجم الفم',"mouthSize",60,160,Math.round((p.mouthSize||1)*100)));
  rows.appendChild(sld('حساسية الصوت',"gain",60,160,Math.round((p.gain||1)*100)));
  rows.appendChild(sld('ابتسامة',"smile",-100,100,Math.round((p.smile||0)*100)));
  const chk=document.createElement('label');chk.style.cssText='display:flex;gap:6px;align-items:center;font:700 12px CairoSB,sans-serif;color:#dfe9ff';
  const cb=document.createElement('input');cb.type='checkbox';cb.checked=!!p.blink;cb.onchange=function(){ctx.set({blink:cb.checked?1:0});paint()};
  chk.appendChild(cb);chk.appendChild(document.createTextNode('رمش تلقائي'));
  rows.appendChild(chk);
  /* «في مكانه»: الصورة الأصلية زي ما هي والفم بس بيتحرك — من غير راس مقصوصة مكرّرة */
  const chk2=document.createElement('label');chk2.style.cssText='display:flex;gap:6px;align-items:center;font:700 12px CairoSB,sans-serif;color:#dfe9ff';
  const cb2=document.createElement('input');cb2.type='checkbox';cb2.id='fpInPlace';cb2.checked=(p.inplace!==0);
  cb2.onchange=function(){ctx.set({inplace:cb2.checked?1:0});paint();ctx.rerender&&ctx.rerender()};
  chk2.appendChild(cb2);chk2.appendChild(document.createTextNode('في مكانه (الصورة الأصلية، الفم بس بيتحرك)'));
  rows.appendChild(chk2);
  /* «خفيف»: فتحة صغيرة وظل على الشفة — الشكل المقنع من صورة ساكنة */
  const chk3=document.createElement('label');chk3.style.cssText='display:flex;gap:6px;align-items:center;font:700 12px CairoSB,sans-serif;color:#dfe9ff';
  const cb3=document.createElement('input');cb3.type='checkbox';cb3.id='fpSubtle';cb3.checked=(p.subtle!==0);
  cb3.onchange=function(){ctx.set({subtle:cb3.checked?1:0});paint();ctx.rerender&&ctx.rerender()};
  chk3.appendChild(cb3);chk3.appendChild(document.createTextNode('حركة خفيفة (فتحة صغيرة + ظل شفة)'));
  rows.appendChild(chk3);
  wrap.appendChild(rows);
  host.appendChild(wrap);

  function params(){const q=ctx.get()||{};return {src:q.src||'',vsrc:q.vsrc||'',asrc:q.asrc||'',bg:q.bg||'#101820',mouthSize:(q.mouthSize||100)/100,gain:(q.gain||100)/100,smile:(q.smile||0)/100,blink:q.blink,subtle:(q.subtle===0)?0:1}};
  function paint(t){ render(pv,params(),t||0); }
  imgIn.onchange=function(){const f=imgIn.files&&imgIn.files[0];if(!f)return;
   const r=new FileReader();r.onload=function(){ctx.set({src:r.result});st.textContent='بيجهّز الوش…';
    loadRig(r.result).then(function(){st.textContent='الوش جاهز';paint();ctx.rerender&&ctx.rerender()},function(e){st.textContent='فشل: '+String(e.message||e)})};
   r.readAsDataURL(f)};
  audIn.onchange=function(){const f=audIn.files&&audIn.files[0];if(!f)return;
   const r=new FileReader();r.onload=function(){ctx.set({asrc:r.result});st.textContent='بيحلّل الصوت…';
    loadEnv(r.result).then(function(e){const d=(env&&env.__dur)||0;st.textContent='الصوت جاهز — '+d.toFixed(1)+' ث';
      try{if(window.STU&&d>0){STU.dur=Math.max(.5,Math.min(120,Math.round(d*100)/100));var sd=document.querySelector('#stDur');if(sd)sd.value=STU.dur;STU.saveDraft&&STU.saveDraft()}}catch(_){}
      paint();ctx.rerender&&ctx.rerender()},function(e){st.textContent='فشل: '+String(e.message||e)})};
   r.readAsDataURL(f)};
  let au=null,raf=0;
  bPlay.onclick=function(){
   const q=ctx.get()||{};if(!q.asrc){st.textContent='اختار ملف الصوت الأول';return}
   try{if(au){au.pause();cancelAnimationFrame(raf)} }catch(e){}
   au=new Audio(q.asrc);
   au.onloadedmetadata=function(){};
   au.onended=function(){cancelAnimationFrame(raf);paint(0)};
   au.play().then(function(){
    const tick=function(){if(!au||au.paused)return;paint(au.currentTime);raf=requestAnimationFrame(tick)};
    tick();
   }).catch(function(){st.textContent='المتصفح منع التشغيل — دوس تاني'});
  };
  vidIn.onchange=function(){const f=vidIn.files&&vidIn.files[0];if(!f)return;
   const rd=new FileReader();rd.onload=function(){ctx.set({vsrc:rd.result});st.textContent='بيتبع الوش في الفيديو…';
    const W=pv.width,H=pv.height;
    loadVideo(rd.result,W,H).then(function(){st.textContent='الفيديو متتبَّع — '+(vtrack.samples.length)+' عينة';paint(0);ctx.rerender&&ctx.rerender()},
     function(e){st.textContent='فشل: '+String(e.message||e)})};
   rd.readAsDataURL(f)};
  bVid.onclick=function(){vidIn.click()};
  bImg.onclick=function(){imgIn.click()};
  bAud.onclick=function(){audIn.click()};
  /* خلفية شفافة: الوش يتركّب فوق الفيديو/الصورة اللي تحته */
  const bgLbl=document.createElement('label');bgLbl.style.cssText='display:inline-flex;gap:5px;align-items:center;font:700 11px Cairo,sans-serif;color:#dfe9ff;cursor:pointer';
  const bgChk=document.createElement('input');bgChk.type='checkbox';bgChk.id='fpBgNone';bgChk.checked=(p.bg==='none');
  bgChk.onchange=function(){ctx.set({bg:bgChk.checked?'none':'#101820'});try{ctx.rerender&&ctx.rerender()}catch(e){}paint()};
  bgLbl.appendChild(bgChk);bgLbl.appendChild(document.createTextNode('خلفية شفافة'));
  bar.appendChild(bgLbl);
  if(p.vsrc&&vkey!==p.vsrc)loadVideo(p.vsrc,pv.width,pv.height).then(function(){paint()},function(){});
  else if(p.src&&key!==p.src)loadRig(p.src).then(function(){paint()},function(){});
  if(p.asrc&&akey!==p.asrc)loadEnv(p.asrc).then(function(){paint()},function(){});
  if(rigErr)st.textContent='فشل: '+rigErr;else if(rig&&env)st.textContent='جاهز';else if(rig)st.textContent='الوش جاهز — اختار الصوت';
  paint((window.__tl&&__tl.state&&__tl.state.playhead)||0);
 }
 if(window.STC&&STC.reg){
  STC.reg({id:ID,name:"وش بيتكلم",cat:"مؤثرات",icon:(window.IG?IG('user',16):''),
   desc:'صورة وش + صوت → الفم بيتحرك مع الكلام لوحده، مع رمش. كله محلي على الجهاز',
   help:'اختار صورة وش واضح (وش واحد قصاد الكاميرا)، واختار ملف الصوت اللي عايز الوش يتكلم بيه (مثلاً WAV من «صوت من نص»). الفم بيفتح ويقفل مع الكلام تلقائيًا، وبيغمض عينه كل شوية. «حساسية الصوت» بتكبّر أو تصغّر حركة الفم، و«حجم الفم» بيظبط مقدار الفتح. «شغّل المعاينة» بيسمّعك الصوت ويوريك الحركة في نفس الوقت. «اختار فيديو الوش» بيتبع الوش في الفيديو كله (تتبع محلي على الجهاز) والوش بيفضل لازق في مكانه مع الحركة والزوم والدوران، والفم بيتحرك مع الصوت اللي تختاره.',
   defaults:function(){return JSON.parse(JSON.stringify(DEF))},
   size:function(p){return {w:p.w||1280,h:p.h||720}},
   render:render,primeOne:primeOne,ui:ui,audioTrack:audioTrack,destroy:function(){}
  });
 }
 window.FACEP={render:render,load:loadRig,loadEnv:loadEnv,rig:function(){return rig},env:function(){return env}};
})();
