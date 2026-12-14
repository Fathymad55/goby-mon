/* st-bgcut.js — أداة «إزالة الخلفية» (MediaPipe Selfie Segmentation) — محلي بالكامل، مفيش شبكة.
   واجهة الأداة: زرار واحد + سلايدر شدة، والمتقدم (تنعيم/إيرود/لون بديل/عرض المات) جوه expander.
   النموذج: BGCUT = {init, render, maskFor, state} */
(function(){
 const ID="bgcut";
 const MP_DIR='vendor/mp/';
 const WASM_DIR=MP_DIR+'wasm/';
 const DEF={w:1280,h:720,src:'',strength:0.6,matte:0,feather:1,erode:0,bg:'#101820',ready:0};
 let seg=null,loading=null,err=null,maskCache=null,maskKey='';

 /* ---- فيديو: ماسك مسبق الحساب في worker (بره الـmain thread) ---- */
 let vEl=null,vKey='',vMasks=null,vMeta=null,wk=null,wkReady=null,vCancel=false;
 const MASK_W=256,MASK_FPS=6;

 function wkBoot(){
  if(wkReady)return wkReady;
  wkReady=(async()=>{
   const txt=await (await fetch(new URL(MP_DIR+'vision_bundle.mjs',base()).href)).text();
   const code=`
    self.importScripts=function(u){try{const x=new XMLHttpRequest();x.open('GET',u,false);x.send();(0,eval)(x.responseText)}catch(e){self.postMessage({t:'err',where:'imp',m:String(e&&e.message||e)})}};
    let seg=null;
    self.onmessage=async(e)=>{const d=e.data||{};
     if(d.t==='init'){try{const b=URL.createObjectURL(new Blob([d.txt],{type:'text/javascript'}));const mod=await import(b);
      const fs=await mod.FilesetResolver.forVisionTasks(d.wasm);
      seg=await mod.ImageSegmenter.createFromOptions(fs,{baseOptions:{modelAssetPath:d.model,delegate:'CPU'},runningMode:'IMAGE',outputCategoryMask:true,outputConfidenceMasks:true});
      self.postMessage({t:'ready'})}catch(err){self.postMessage({t:'err',where:'init',m:String((err&&err.message)||err)})}return}
     if(d.t==='frame'){try{const oc=new OffscreenCanvas(d.bmp.width,d.bmp.height);oc.getContext('2d').drawImage(d.bmp,0,0);
      const r=seg.segment(oc);const c=r.confidenceMasks&&r.confidenceMasks[0];const a=c?c.getAsFloat32Array():null;
      let cp=null;if(a){cp=new Uint8Array(a.length);for(let k=0;k<a.length;k++){const v=a[k];cp[k]=v<=0?0:(v>=1?255:(v*255)|0)}}
      self.postMessage({t:'mask',i:d.i,w:c?c.width:0,h:c?c.height:0,m:cp?cp.buffer:null},cp?[cp.buffer]:[])}catch(err){self.postMessage({t:'err',where:'frame',m:String((err&&err.message)||err)})}return}
    };`;
   const u=URL.createObjectURL(new Blob([code],{type:'text/javascript'}));
   wk=new Worker(u,{type:'module'});
   const ready=new Promise(function(res,rej){const on=function(e){const d=e.data||{};if(d.t==='ready'){wk.removeEventListener('message',on);res()}else if(d.t==='err'){wk.removeEventListener('message',on);rej(new Error(d.where+': '+d.m))}};wk.addEventListener('message',on)});
   wk.postMessage({t:'init',txt:txt,wasm:new URL(WASM_DIR,base()).href,model:new URL(MP_DIR+'selfie_segmenter.tflite',base()).href});
   await ready;return wk;
  })();
  return wkReady;
 }
 function videoFor(src){
  if(vKey===src&&vEl)return vEl;
  vKey=src;vMasks=null;vMeta=null;
  const v=document.createElement('video');v.muted=true;v.playsInline=true;v.loop=true;v.preload='auto';v.src=src;
  vEl=v;try{v.play().catch(function(){})}catch(e){}
  return v;
 }
 let vAudio=null,vAudioKey='';
 async function audioTrack(p){
  const src=p&&p.vsrc;if(!src)return null;
  const dur=Math.max(.1,+(p&&p.dur)||0);
  if(vAudioKey===src&&vAudio)return trimAudio(vAudio,dur);
  const r=await fetch(src);const ab=await r.arrayBuffer();
  const AC=window.AudioContext||window.webkitAudioContext;const ac=new AC();
  const buf=await new Promise(function(res,rej){ac.decodeAudioData(ab,res,rej)});
  try{ac.close()}catch(e){}
  if(!buf||!buf.length)return null;
  vAudioKey=src;vAudio=buf;
  return trimAudio(buf,dur);
 }
 function trimAudio(buf,dur){
  if(!dur||!buf||buf.duration<=dur+0.05)return buf;
  const n=Math.max(1,Math.min(buf.length,Math.round(dur*buf.sampleRate)));
  const OAC=window.OfflineAudioContext||window.webkitOfflineAudioContext;
  const oc=new OAC(buf.numberOfChannels,n,buf.sampleRate);
  const out=oc.createBuffer(buf.numberOfChannels,n,buf.sampleRate);
  for(let c=0;c<buf.numberOfChannels;c++)out.getChannelData(c).set(buf.getChannelData(c).subarray(0,n));
  return out;
 }
 function seekTo(v,t){
  return new Promise(function(res){let d=false,tm=null;
   const fin=function(){if(d)return;d=true;try{v.removeEventListener('seeked',fin)}catch(e){}if(tm)clearTimeout(tm);res()};
   if(Math.abs(v.currentTime-t)<0.002)return fin();
   try{v.addEventListener('seeked',fin);v.currentTime=t}catch(e){return fin()}
   tm=setTimeout(fin,2500)});
 }
 function maskAt(t){
  if(!vMasks||!vMeta||!vMasks.length)return null;
  const i=Math.max(0,Math.min(vMasks.length-1,Math.round(Math.max(0,t)*vMeta.fps)));
  return vMasks[i]||null;
 }
 async function buildVideoMasks(v,onProg,shouldStop){
  const dur=isFinite(v.duration)?v.duration:0;if(!dur)throw new Error('مدة الفيديو لسه مش معروفة');
  const W=Math.min(MASK_W,Math.max(64,v.videoWidth||MASK_W));
  const H=Math.max(2,Math.round(W*((v.videoHeight||9)/(v.videoWidth||16))));
  const fps=Math.max(2,Math.min(MASK_FPS,Math.floor(240/Math.max(.5,dur))||2));
  const n=Math.max(1,Math.min(240,Math.round(dur*fps)));
  const w=await wkBoot();
  const cv=document.createElement('canvas');cv.width=W;cv.height=H;const g=cv.getContext('2d');
  const masks=new Array(n);let i=0,bad=0;
  for(;i<n;i++){
   if(shouldStop&&shouldStop())throw new Error('__CANCEL__');
   await seekTo(v,Math.min(dur-0.001,i/fps));
   /* الفريم اللي بعد السيك ممكن يترسم فاضي (الفيديو لسه بيفكّ ترميز)، والموديل
      بيرجّع ماسك أصفار — فالخلفية تاكل الكادر كله. بنعيد الرسم والماسك لحد ٤ مرات
      لحد ما نلاقي ماسك فيه محتوى، وبنعدّ الفريمات اللي فشلت عشان نبلّغ المستخدم. */
   let m=null;
   const _noRetry=/norety/.test(location.search);
   for(let att=0;att<(_noRetry?1:4);att++){
    g.drawImage(v,0,0,W,H);
    const bmp=await createImageBitmap(cv);
    m=await new Promise(function(res,rej){
     const on=function(e){const d=e.data||{};if(d.t==='mask'&&d.i===i){w.removeEventListener('message',on);res(d)}else if(d.t==='err'){w.removeEventListener('message',on);rej(new Error(d.m))}};
     w.addEventListener('message',on);w.postMessage({t:'frame',i:i,bmp:bmp},[bmp]);
    });
    const arr=m&&m.m?new Uint8Array(m.m):null;
    let nz=0;if(arr)for(let k=0;k<arr.length;k+=7){if(arr[k]>8)nz++}
    if(arr&&nz*7>arr.length*0.01){masks[i]=arr;break}
    masks[i]=arr||null;
    await new Promise(function(r){setTimeout(r,120)});
   }
   if(!masks[i]||masks[i].every(function(x){return x<=8}))bad++;
   if(onProg)onProg((i+1)/n);
  }
  vMasks=masks;vMeta={fps:fps,w:W,h:H,n:n,bad:bad};
  return vMeta;
 }
 function maskCanvas(arr,w,h,strength){
  const s=Math.max(0.01,Math.min(1,strength==null?0.6:strength));
  const lo=0.5-(s*0.45),hi=0.5+(s*0.45);
  const out=document.createElement('canvas');out.width=w;out.height=h;
  const og=out.getContext('2d');const im=og.createImageData(w,h);
  const u8=(arr instanceof Uint8Array)||(arr.BYTES_PER_ELEMENT===1);
  for(let i=0,p2=0;i<w*h;i++,p2+=4){
   const raw=u8?arr[i]/255:arr[i];
   let a=(raw-lo)/Math.max(0.001,hi-lo);a=a<0?0:a>1?1:a;
   im.data[p2]=255;im.data[p2+1]=255;im.data[p2+2]=255;im.data[p2+3]=Math.round(a*255);
  }
  og.putImageData(im,0,0);return out;
 }

 function base(){ return (document.baseURI||location.href).replace(/[^/]*$/,''); }
 async function init(){
  if(seg)return seg;
  if(loading)return loading;
  loading=(async()=>{
   const u=new URL(MP_DIR+'vision_bundle.mjs',base()).href;
   const txt=await (await fetch(u)).text();
   const burl=URL.createObjectURL(new Blob([txt],{type:'text/javascript'}));
   const mod=await import(burl);
   const fileset=await mod.FilesetResolver.forVisionTasks(new URL(WASM_DIR,base()).href);
   seg=await mod.ImageSegmenter.createFromOptions(fileset,{
    baseOptions:{modelAssetPath:new URL(MP_DIR+'selfie_segmenter.tflite',base()).href,delegate:'CPU'},
    runningMode:'IMAGE',outputCategoryMask:true,outputConfidenceMasks:true});
   return seg;
  })();
  try{ return await loading; }catch(e){ err=String((e&&e.message)||e); loading=null; throw e; }
 }

 function loadImg(src){ return new Promise((res,rej)=>{ const im=new Image(); im.onload=()=>res(im); im.onerror=()=>rej(new Error('image_load_failed')); im.src=src; }); }

 function maskFor(srcCanvas,strength,feather,erode){
  const key=[srcCanvas.width,srcCanvas.height,strength,feather,erode,srcCanvas.__stamp||0].join(':');
  if(maskCache&&maskKey===key)return maskCache;
  const res=seg.segment(srcCanvas);
  const conf=res.confidenceMasks&&res.confidenceMasks[0];
  const data=conf?conf.getAsFloat32Array():null;
  const mw=conf?conf.width:srcCanvas.width, mh=conf?conf.height:srcCanvas.height;
  const out=document.createElement('canvas'); out.width=mw; out.height=mh;
  const og=out.getContext('2d'); const im=og.createImageData(mw,mh);
  const s=Math.max(0.01,Math.min(1,strength==null?0.6:strength));
  const lo=0.5-(s*0.45), hi=0.5+(s*0.45);
  for(let i=0,p=0;i<mw*mh;i++,p+=4){
   const v=data?data[i]:0;
   let a=(v-lo)/Math.max(0.001,(hi-lo)); a=a<0?0:(a>1?1:a);
   im.data[p]=255; im.data[p+1]=255; im.data[p+2]=255; im.data[p+3]=Math.round(a*255);
  }
  og.putImageData(im,0,0);
  if(res.categoryMask&&res.categoryMask.close)res.categoryMask.close();
  if(conf&&conf.close)conf.close();
  maskCache=out; maskKey=key;
  return out;
 }

 function drawable(im){
  try{
   if(!im)return false;
   if(im instanceof HTMLCanvasElement||im instanceof ImageBitmap||im instanceof OffscreenCanvas)return true;
   if(im instanceof HTMLVideoElement)return im.readyState>=2&&im.videoWidth>0;
   if(im instanceof HTMLImageElement)return !!im.complete&&im.naturalWidth>0;
   return false;
  }catch(e){return false}
 }
 function note(g,W,H,msg){
  try{ g.fillStyle='rgba(20,26,36,.82)'; g.fillRect(0,H-46,W,46);
   g.fillStyle='#cfe0f5'; g.font='700 17px CairoSB,sans-serif'; g.textAlign='center'; g.direction='rtl';
   g.fillText(msg,W/2,H-16); g.textAlign='left'; }catch(e){}
 }
 function draw(cv,srcImg,p,matteOnly,ma){
  const W=cv.width,H=cv.height,g=cv.getContext('2d');
  g.clearRect(0,0,W,H);
  if(!drawable(srcImg)){
   g.fillStyle='#1a1f2a'; g.fillRect(0,0,W,H);
   note(g,W,H,(p&&p.src)?'بيحمّل الصورة…':'اختار صورة الأول (زرار «اختار صورة»)');
   return;
  }
  if(!seg&&!ma){
   g.drawImage(srcImg,0,0,W,H);
   note(g,W,H,err?('الموديل مش اشتغل: '+String(err).slice(0,70)):'دوس «شيل الخلفية» لتشغيل الموديل');
   return;
  }
  const sc=document.createElement('canvas'); sc.width=W; sc.height=H;
  sc.getContext('2d').drawImage(srcImg,0,0,W,H);
  const mask=ma?maskCanvas(ma,(vMeta&&vMeta.w)||W,(vMeta&&vMeta.h)||H,p.strength):maskFor(sc,p.strength,p.feather,p.erode);
  if(matteOnly){
   g.fillStyle='#000'; g.fillRect(0,0,W,H); g.drawImage(mask,0,0,W,H); return;
  }
  if(p.bg){ g.fillStyle=p.bg; g.fillRect(0,0,W,H); }
  const layer=document.createElement('canvas'); layer.width=W; layer.height=H;
  const lg=layer.getContext('2d'); lg.drawImage(srcImg,0,0,W,H);
  lg.globalCompositeOperation='destination-in'; lg.drawImage(mask,0,0,W,H);
  g.drawImage(layer,0,0);
 }

 const imgCache={src:'',img:null};
 function currentImg(p){
  if(!p.src)return null;
  if(imgCache.src!==p.src){ imgCache.src=p.src; imgCache.img=null;
   const im=new Image(); im.onload=function(){ imgCache.img=im; imgCache.src=p.src; try{ if(window.STC&&STC.refresh)STC.refresh(ID); }catch(e){} try{ if(window.PB&&PB.drawAt)PB.drawAt((window.__tl&&__tl.state.playhead)||0); }catch(e){} }; im.src=p.src; }
  return imgCache.img;
 }
 function load(src){ return new Promise(function(res,rej){ const im=new Image(); im.onload=function(){ imgCache.src=src; imgCache.img=im; res(im); }; im.onerror=function(){ rej(new Error('image_load_failed')); }; im.src=src; }); }
 function render(cv,p,t,opts){
  const v=(p&&p.vsrc)?videoFor(p.vsrc):null;
  const srcImg=(v&&drawable(v))?v:((p&&p.__img)||currentImg(p));
  const ma=(v&&vMasks)?maskAt(t):null;
  draw(cv,srcImg,p,!!p.matte,ma);
 }
 /* التصدير بينادي دي قبل كل فريم وبيستنى، فالفيديو بيبقى واقف على الفريم الصح قبل الرسم */
 function primeOne(q,t){
  const src=q&&q.vsrc;if(!src)return Promise.resolve();
  const v=videoFor(src);if(!v||!isFinite(v.duration)||!v.duration)return Promise.resolve();
  /* التصدير بيعتمد على دي: لو الماسك مش محسوب (جلسة جديدة أو مشروع محفوظ) بنحسبه هنا مرة واحدة قبل أول فريم
     بدل ما نصدّر فيديو من غير إزالة خلفية في صمت */
  if(!vMasks){
   if(!vKey)vKey=src;
   return buildVideoMasks(v).then(function(){return seekTo(v,Math.max(0,Math.min(v.duration-0.001,t)))});
  }
  return seekTo(v,Math.max(0,Math.min(v.duration-0.001,t)));
 }

 function ui(host,ctx){
  const p=ctx.get();
  host.innerHTML='';
  const bar=document.createElement('div'); bar.style.cssText='display:flex;gap:8px;align-items:center;flex-wrap:wrap;padding:6px 0';
  const btn=document.createElement('button'); btn.id='bcRun'; btn.textContent='شيل الخلفية';
  btn.style.cssText='font:800 14px CairoSB,sans-serif;padding:10px 18px;border:0;border-radius:10px;background:#2f7d5b;color:#fff;cursor:pointer';
  const file=document.createElement('input'); file.type='file'; file.accept='image/*,video/*'; file.id='bcFile'; file.style.display='none';
  const pick=document.createElement('button'); pick.textContent='اختار صورة'; pick.style.cssText='padding:8px 14px;border-radius:10px;border:1px solid #4a5568;background:#1b2230;color:#dfe9ff;cursor:pointer';
  pick.onclick=()=>file.click();
  file.onchange=()=>{ const f=file.files&&file.files[0]; if(!f)return;
   if(/^video\//.test(f.type||'')){
    const url=URL.createObjectURL(f);const v=videoFor(url);vMasks=null;vMeta=null;
    const go=()=>{st.textContent='فيديو جاهز — دوس «شيل الخلفية»';ctx.set({vsrc:url,src:'',w:(v.videoWidth||1280)-(v.videoWidth||1280)%2,h:(v.videoHeight||720)-(v.videoHeight||720)%2});try{if(window.STU&&isFinite(v.duration)&&v.duration>0){STU.dur=Math.max(.5,Math.min(60,Math.round(v.duration*100)/100));var sd=document.querySelector('#stDur');if(sd)sd.value=STU.dur;STU.saveDraft&&STU.saveDraft()}}catch(_){}};
    if(v.readyState>=1)go();else v.addEventListener('loadedmetadata',go,{once:true});
    return;
   }
   const r=new FileReader(); r.onload=()=>ctx.set({src:r.result,vsrc:''}); r.readAsDataURL(f); };
  const st=document.createElement('span'); st.id='bcStat'; st.style.cssText='font:700 12px CairoSB,sans-serif;color:#9fb3c8';
  const rng=document.createElement('input'); rng.type='range'; rng.id='bcStr'; rng.min='1'; rng.max='100'; rng.value=String(Math.round((p.strength==null?0.6:p.strength)*100));
  rng.style.cssText='flex:1;min-width:120px';
  const rl=document.createElement('span'); rl.textContent='الشدة'; rl.style.cssText='font:700 12px CairoSB,sans-serif;color:#dfe9ff';
  rng.oninput=()=>ctx.set({strength:Number(rng.value)/100});
  const pw=document.createElement('div');pw.id='bcProg';pw.style.cssText='display:none;height:8px;border-radius:6px;background:#26303f;overflow:hidden;flex:1 1 100%';
  const pf=document.createElement('div');pf.id='bcProgF';pf.style.cssText='height:100%;width:0;background:#2f7d5b;transition:width .12s linear';pw.appendChild(pf);
  const cb=document.createElement('button');cb.id='bcCancel';cb.textContent='إلغاء';cb.style.cssText='display:none;padding:6px 12px;border-radius:10px;border:1px solid #4a5568;background:#1b2230;color:#ffb3b3;cursor:pointer';
  bar.appendChild(btn); bar.appendChild(pick); bar.appendChild(file); bar.appendChild(rl); bar.appendChild(rng); bar.appendChild(st); bar.appendChild(pw); bar.appendChild(cb);
  cb.onclick=()=>{vCancel=true;cb.disabled=true;st.textContent='بيلغي…'};
  host.appendChild(bar);

  const adv=document.createElement('details'); adv.style.cssText='margin-top:6px';
  const sum=document.createElement('summary'); sum.textContent='إعدادات متقدمة'; sum.style.cssText='cursor:pointer;font:700 13px CairoSB,sans-serif;color:#cfe0f5';
  adv.appendChild(sum);
  const box=document.createElement('div'); box.style.cssText='display:flex;gap:10px;flex-wrap:wrap;padding:8px 0;align-items:center';
  const mkChk=(label,key,val)=>{ const l=document.createElement('label'); l.style.cssText='font:700 12px CairoSB,sans-serif;color:#dfe9ff;display:flex;gap:6px;align-items:center';
   const c=document.createElement('input'); c.type='checkbox'; c.checked=!!p[key]; c.onchange=()=>ctx.set({[key]:c.checked?1:0});
   l.appendChild(c); l.appendChild(document.createTextNode(label)); return l; };
  const bgLab=document.createElement('label'); bgLab.style.cssText='font:700 12px CairoSB,sans-serif;color:#dfe9ff;display:flex;gap:6px;align-items:center';
  const bg=document.createElement('input'); bg.type='color'; bg.value=p.bg||'#101820'; bg.oninput=()=>ctx.set({bg:bg.value});
  bgLab.appendChild(document.createTextNode('خلفية بديلة')); bgLab.appendChild(bg);
  box.appendChild(mkChk('عرض المات','matte'));
  box.appendChild(bgLab);
  adv.appendChild(box); host.appendChild(adv);

  btn.onclick=async()=>{
   const P0=ctx.get()||{};
   if(P0.vsrc){
    if(!P0.vsrc)return;
    const v=videoFor(P0.vsrc);
    if(!v||!isFinite(v.duration)){st.textContent='الفيديو لسه بيحمّل…';return}
    btn.disabled=true;vCancel=false;cb.disabled=false;
    pw.style.display='block';cb.style.display='inline-block';pf.style.width='0%';
    const t0=performance.now();
    try{
     await buildVideoMasks(v,(f)=>{pf.style.width=Math.round(f*100)+'%';st.textContent='بيشيل الخلفية… '+Math.round(f*100)+'%'},()=>vCancel);
     if(vMeta.bad&&vMeta.bad>Math.max(1,Math.floor(vMeta.n*0.3))){
      /* بلاغ صادق: لو أغلب الفريمات رجعت ماسك فاضي، ده فشل مش نجاح */
      st.textContent='فشل: '+vMeta.bad+' من '+vMeta.n+' فريم مفيش فيهم شخص اتعرّف عليه — جرّب فيديو فيه شخص واحد واضح قصاد الكاميرا';
      st.style.color='#ff9a9a';vMasks=null;vMeta=null;
     }else{
      st.textContent='تم — '+vMeta.n+' فريم في '+((performance.now()-t0)/1000).toFixed(1)+' ث'+(vMeta.bad?(' (فيه '+vMeta.bad+' فريم مش واضح)'):'');
     }
    }catch(e){
     const m=String((e&&e.message)||e);
     st.textContent=(m.indexOf('__CANCEL__')>=0)?'اتلغى — '+Math.round(performance.now()-t0)+'ms':'فشل: '+m;
     if(m.indexOf('__CANCEL__')>=0){vMasks=null;vMeta=null}
    }
    btn.disabled=false;pw.style.display='none';cb.style.display='none';ctx.rerender&&ctx.rerender();return;
   }
   st.textContent='بيحمّل الموديل…';
   try{ await init(); st.textContent='جاهز — اشتغل'; ctx.rerender&&ctx.rerender(); }
   catch(e){ st.textContent='فشل: '+String((e&&e.message)||e); }
  };
  if(seg)st.textContent='جاهز'; else if(err)st.textContent='فشل سابق: '+err;
 }

 if(window.STC&&STC.reg){
  STC.reg({id:ID,name:"إزالة الخلفية",cat:"مؤثرات",icon:(window.IG?IG('cut',16):''),
   desc:'تشيل الخلفية اللي ورا شخص واقف قصاد الكاميرا — صورة أو فيديو، محليًا بالكامل',
   help:'الموديل ده بيشتغل على شخص واحد قصاد الكاميرا (زي سيلفي أو فيديو لك). في مشهد فيه ناس كتير أو قاعة، بيمسك اللي قدام ويعتبر الباقي خلفية، فالنتيجة بتبقى خشنة. اختار صورة أو فيديو، اضغط «شيل الخلفية»، والشدة بتوسّع أو تضيّق اللي بيتشال. «عرض المات» بيوريك اللي اتشال بالظبط. التصدير من الاستوديو بياخد أول 60 ثانية من الفيديو.',
   defaults:()=>JSON.parse(JSON.stringify(DEF)),
   size:p=>({w:p.w||1280,h:p.h||720}),
   render:render, primeOne:primeOne, ui:ui, audioTrack:audioTrack, destroy(){}
  });
 }
 window.BGCUT={init:init,load:load,render:function(cv,src,opts){ draw(cv,src,opts||{},!!(opts&&opts.matte)); },state:function(){return {ready:!!seg,loading:!!loading,error:err};},video:function(){return vEl},masks:function(){return {list:vMasks,meta:vMeta}}};
})();
