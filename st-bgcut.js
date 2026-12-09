/* st-bgcut.js — أداة «إزالة الخلفية» (MediaPipe Selfie Segmentation) — محلي بالكامل، مفيش شبكة.
   واجهة الأداة: زرار واحد + سلايدر شدة، والمتقدم (تنعيم/إيرود/لون بديل/عرض المات) جوه expander.
   النموذج: BGCUT = {init, render, maskFor, state} */
(function(){
 const ID="bgcut";
 const MP_DIR='vendor/mp/';
 const WASM_DIR=MP_DIR+'wasm/';
 const DEF={w:1280,h:720,src:'',strength:0.6,matte:0,feather:1,erode:0,bg:'#101820',ready:0};
 let seg=null,loading=null,err=null,maskCache=null,maskKey='';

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
 function draw(cv,srcImg,p,matteOnly){
  const W=cv.width,H=cv.height,g=cv.getContext('2d');
  g.clearRect(0,0,W,H);
  if(!drawable(srcImg)){
   g.fillStyle='#1a1f2a'; g.fillRect(0,0,W,H);
   note(g,W,H,(p&&p.src)?'بيحمّل الصورة…':'اختار صورة الأول (زرار «اختار صورة»)');
   return;
  }
  if(!seg){
   g.drawImage(srcImg,0,0,W,H);
   note(g,W,H,err?('الموديل مش اشتغل: '+String(err).slice(0,70)):'دوس «شيل الخلفية» لتشغيل الموديل');
   return;
  }
  const sc=document.createElement('canvas'); sc.width=W; sc.height=H;
  sc.getContext('2d').drawImage(srcImg,0,0,W,H);
  const mask=maskFor(sc,p.strength,p.feather,p.erode);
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
 function render(cv,p,t,opts){ draw(cv,(p&&p.__img)||currentImg(p),p,!!p.matte); }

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
   const r=new FileReader(); r.onload=()=>ctx.set({src:r.result}); r.readAsDataURL(f); };
  const st=document.createElement('span'); st.id='bcStat'; st.style.cssText='font:700 12px CairoSB,sans-serif;color:#9fb3c8';
  const rng=document.createElement('input'); rng.type='range'; rng.id='bcStr'; rng.min='1'; rng.max='100'; rng.value=String(Math.round((p.strength==null?0.6:p.strength)*100));
  rng.style.cssText='flex:1;min-width:120px';
  const rl=document.createElement('span'); rl.textContent='الشدة'; rl.style.cssText='font:700 12px CairoSB,sans-serif;color:#dfe9ff';
  rng.oninput=()=>ctx.set({strength:Number(rng.value)/100});
  bar.appendChild(btn); bar.appendChild(pick); bar.appendChild(file); bar.appendChild(rl); bar.appendChild(rng); bar.appendChild(st);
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
   st.textContent='بيحمّل الموديل…';
   try{ await init(); st.textContent='جاهز — اشتغل'; if(window.STC&&STC.refresh)STC.refresh(ID); }
   catch(e){ st.textContent='فشل: '+String((e&&e.message)||e); }
  };
  if(seg)st.textContent='جاهز'; else if(err)st.textContent='فشل سابق: '+err;
 }

 if(window.STC&&STC.reg){
  STC.reg({id:ID,name:"إزالة الخلفية",cat:"مؤثرات",icon:(window.IG?IG('cut',16):''),
   desc:'تشيل خلفية الشخص من الصورة أو الفيديو محليًا — زرار واحد وسلايدر، والمتقدم جوه الإعدادات',
   help:'اختار صورة، اضغط «شيل الخلفية». الشدة بتوسّع أو تضيّق اللي بيتشال. «عرض المات» بيوريك اللي اتشال بالظبط.',
   defaults:()=>JSON.parse(JSON.stringify(DEF)),
   size:p=>({w:p.w||1280,h:p.h||720}),
   render:render, ui:ui, destroy(){}
  });
 }
 window.BGCUT={init:init,load:load,render:function(cv,src,opts){ draw(cv,src,opts||{},!!(opts&&opts.matte)); },state:function(){return {ready:!!seg,loading:!!loading,error:err};}};
})();
