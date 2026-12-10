/* st-facepuppet.js — أداة «وش بيتكلم»: تختار صورة وش + ملف صوت، والفم بيتحرك مع الكلام لوحده،
   مع رمش تلقائي. التحليل كله محلي على الجهاز (FACE.envelope + FACE.puppet من facepuppet.js). */
(function(){
 const ID="facepuppet";
 const DEF={w:1280,h:720,src:'',asrc:'',mouthSize:1,gain:1,smile:0,blink:1,bg:'#101820'};
 let key='',rig=null,rigBusy=null,rigErr='';
 let akey='',env=null,envFps=30,aBusy=null,aErr='';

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
   return rig;
  })();
  rigBusy=rigBusy.catch(function(e){rigErr=String((e&&e.message)||e);rigBusy=null;throw e});
  return rigBusy;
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
  g.fillStyle=(p&&p.bg)||'#101820';g.fillRect(0,0,W,H);
  const r=rig;
  if(!r){
   if(p&&p.src&&key!==p.src&&!rigBusy)loadRig(p.src).then(function(){try{if(window.STC&&STC.refresh)STC.refresh(ID)}catch(e){}},function(){});
   note(g,W,H,rigErr?('الوش مش جاهز: '+String(rigErr).slice(0,70)):((p&&p.src)?'بيجهّز الوش…':'اختار صورة وش الأول'));
   return;
  }
  let open=0;
  if(env&&env.length){ const i=Math.max(0,Math.min(env.length-1,Math.round(Math.max(0,t||0)*envFps))); open=Math.min(1,env[i]*((p&&p.gain)||1)); }
  const bk=blinkAt(t||0)*((p&&p.blink)?1:0);
  const hh=r.h+r.pad;
  const k=Math.min(W*0.92/r.w,H*0.96/hh);
  r.render(g,(W-r.w*k)/2,H-hh*k,k,{open:open,smile:(p&&p.smile)||0,blinkL:bk,blinkR:bk,mouthSize:(p&&p.mouthSize)||1});
 }
 function primeOne(q,t){
  const jobs=[];
  if(q&&q.src)jobs.push(loadRig(q.src).catch(function(){}));
  if(q&&q.asrc)jobs.push(loadEnv(q.asrc).catch(function(){}));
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
  const bImg=document.createElement('button');bImg.textContent='اختار صورة الوش';bImg.style.cssText='padding:9px 14px;border-radius:10px;border:1px solid #4a5568;background:#1b2230;color:#dfe9ff;cursor:pointer;font:700 13px CairoSB,sans-serif';
  const bAud=document.createElement('button');bAud.textContent='اختار ملف الصوت';bAud.style.cssText=bImg.style.cssText;
  const bPlay=document.createElement('button');bPlay.textContent='شغّل المعاينة';bPlay.style.cssText='padding:9px 14px;border-radius:10px;border:0;background:#2f7d5b;color:#fff;cursor:pointer;font:800 13px CairoSB,sans-serif';
  const st=document.createElement('span');st.id='fpStat';st.style.cssText='font:700 12px CairoSB,sans-serif;color:#9fb3c8';
  bar.appendChild(bImg);bar.appendChild(bAud);bar.appendChild(bPlay);bar.appendChild(imgIn);bar.appendChild(audIn);bar.appendChild(st);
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
  wrap.appendChild(rows);
  host.appendChild(wrap);

  function params(){const q=ctx.get()||{};return {src:q.src||'',asrc:q.asrc||'',bg:q.bg||'#101820',mouthSize:(q.mouthSize||100)/100,gain:(q.gain||100)/100,smile:(q.smile||0)/100,blink:q.blink}};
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
  bImg.onclick=function(){imgIn.click()};
  bAud.onclick=function(){audIn.click()};
  if(p.src&&key!==p.src)loadRig(p.src).then(function(){paint()},function(){});
  if(p.asrc&&akey!==p.asrc)loadEnv(p.asrc).then(function(){paint()},function(){});
  if(rigErr)st.textContent='فشل: '+rigErr;else if(rig&&env)st.textContent='جاهز';else if(rig)st.textContent='الوش جاهز — اختار الصوت';
  paint((window.__tl&&__tl.state&&__tl.state.playhead)||0);
 }
 if(window.STC&&STC.reg){
  STC.reg({id:ID,name:"وش بيتكلم",cat:"مؤثرات",icon:(window.IG?IG('user',16):''),
   desc:'صورة وش + صوت → الفم بيتحرك مع الكلام لوحده، مع رمش. كله محلي على الجهاز',
   help:'اختار صورة وش واضح (وش واحد قصاد الكاميرا)، واختار ملف الصوت اللي عايز الوش يتكلم بيه (مثلاً WAV من «صوت من نص»). الفم بيفتح ويقفل مع الكلام تلقائيًا، وبيغمض عينه كل شوية. «حساسية الصوت» بتكبّر أو تصغّر حركة الفم، و«حجم الفم» بيظبط مقدار الفتح. «شغّل المعاينة» بيسمّعك الصوت ويوريك الحركة في نفس الوقت. لسه مفيش تتبع لوش متحرك في فيديو — ده الخطوة الجاية.',
   defaults:function(){return JSON.parse(JSON.stringify(DEF))},
   size:function(p){return {w:p.w||1280,h:p.h||720}},
   render:render,primeOne:primeOne,ui:ui,audioTrack:audioTrack,destroy:function(){}
  });
 }
 window.FACEP={render:render,load:loadRig,loadEnv:loadEnv,rig:function(){return rig},env:function(){return env}};
})();
