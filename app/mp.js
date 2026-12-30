/* ==========================================================
   mp.js — MediaPipe (Apache-2.0): إزالة الخلفية للصور
   بيتحمّل lazy (ESM + wasm + موديل سيلفي سجمنتيشن ~250KB).
   النتيجة بتتحول canvas شفاف بيتحط مكان الصورة، فالمعاينة
   والتصدير بياخدوا نفس النتيجة من غير أي مسار خاص.

   الحافة: الموديل بيرجّع قناع ثقة (0..1) بدقة 256، وبنكبّره لخطي
   على مقاس الصورة وبعدها عتبة بنطاق ناعم + ريشة 1-2 بكسل. قبل كده
   كنا بناخد outputCategoryMask (0/1) ونكبّره بأقرب بكسل، فالشعر كان
   بيطلع درج مربّع.
   ========================================================== */
const MPB=(window.MP_BASE||"./vendor/mp/");
/* المسار بيتحسب من عنوان الصفحة مش من عنوان السكربت: الكود ده بيتحط جوه
   الحزمة _b/b6.js، وimport() جوه الحزمة كان بيدوّر على _b/vendor/mp
   (مش موجود) فالموديل ما كانش بيحمّل خالص في التطبيق. */
function mpRoot(){try{return new URL(MPB,document.baseURI).href}catch(e){return MPB}}
function mpWasmDirs(){
 const root=mpRoot().replace(/\/+$/,"");
 return [root,root+"/wasm"];   /* الشحنة القديمة كان فيها فولدر wasm/ — بنجرّب الاتنين */
}
let _mpP=null;
function mpLoad(){
 if(_mpP)return _mpP;
 _mpP=(async()=>{
  const M=await import(mpRoot()+"vision_bundle.mjs");
  const model=mpRoot()+"selfie_segmenter.tflite";
  let last=null;
  for(const dir of mpWasmDirs()){
   try{
    const fileset=await M.FilesetResolver.forVisionTasks(dir);
    const seg=await M.ImageSegmenter.createFromOptions(fileset,{
     baseOptions:{modelAssetPath:model},
     runningMode:"IMAGE",outputCategoryMask:true,outputConfidenceMasks:true});
    return {M,seg,wasmDir:dir};
   }catch(e){last=e}
  }
  throw last||new Error("wasm مش موجود");
 })().catch(e=>{_mpP=null;throw new Error("تعذر تحميل MediaPipe: "+((e&&(e.message||e.type))||e))});
 return _mpP;
}
/* تكبير خطي (bilinear) لقناع الثقة من مقاس الموديل لمقاس الصورة */
function mpBilinear(f,mw,mh,w,h){
 const out=new Float32Array(w*h),sx=mw/w,sy=mh/h;
 const cl=(v,n)=>v<0?0:(v>n-1?n-1:v);
 for(let y=0;y<h;y++){
  const fy=(y+.5)*sy-.5,y0=Math.floor(fy),ty=fy-y0;
  const r0=cl(y0,mh)*mw,r1=cl(y0+1,mh)*mw;
  for(let x=0;x<w;x++){
   const fx=(x+.5)*sx-.5,x0=Math.floor(fx),tx=fx-x0;
   const c0=cl(x0,mw),c1=cl(x0+1,mw);
   const a=f[r0+c0],b=f[r0+c1],c=f[r1+c0],d=f[r1+c1];
   const top=a+(b-a)*tx,bot=c+(d-c)*tx;
   out[y*w+x]=top+(bot-top)*ty;
  }
 }
 return out;
}
/* نعومة الحافة: box blur منفصل (أفقي ثم رأسي) — تكلفته خطية */
function mpBlur(A,w,h,r){
 r=Math.max(1,Math.round(r));
 const tmp=new Uint16Array(w*h),res=new Uint8Array(w*h),n=2*r+1;
 for(let y=0;y<h;y++){
  const row=y*w;let sum=0;
  for(let k=-r;k<=r;k++)sum+=A[row+(k<0?0:(k>w-1?w-1:k))];
  for(let x=0;x<w;x++){
   tmp[row+x]=(sum/n)|0;
   const xa=x-r<0?0:(x-r>w-1?w-1:x-r),xb=x+r+1>w-1?w-1:x+r+1;
   sum+=A[row+xb]-A[row+xa];
  }
 }
 for(let x=0;x<w;x++){
  let sum=0;
  for(let k=-r;k<=r;k++)sum+=tmp[(k<0?0:(k>h-1?h-1:k))*w+x];
  for(let y=0;y<h;y++){
   res[y*w+x]=(sum/n)|0;
   const ya=y-r<0?0:(y-r>h-1?h-1:y-r),yb=y+r+1>h-1?h-1:y+r+1;
   sum+=tmp[yb*w+x]-tmp[ya*w+x];
  }
 }
 return res;
}
/* النموذج بيرجّع قناة ثقة واحدة، ومش مضمون إنها «الشخص» ولا «الخلفية» —
   بنحددها بمقارنة متوسطها بنسبة بكسل الشخص في categoryMask (الموديل بيرجّع
   الاتنين في نفس النداء). قبل كده الكود كان بيفترض إنها الشخص على طول. */
function mpPersonInverted(conf,mw,mh,cat){
 if(!cat)return false;
 const u=cat.getAsUint8Array(),step=Math.max(1,Math.floor(conf.length/20000));
 let sp=0,np=0,sb=0,nb=0;
 for(let k=0;k<conf.length;k+=step){ if(u[k]){sp+=conf[k];np++} else {sb+=conf[k];nb++} }
 if(!np||!nb)return false;
 return (sp/np)<(sb/nb);   /* الشخص لازم يكون أعلى ثقة — لو أقل، القناة معكوسة */
}
/* قناع ثقة → ألفا 0..255 على مقاس الصورة: عتبة بنطاق ناعم + ريشة */
function mpAlpha(conf,mw,mh,w,h,thr,feather,inv){
 const f0=mpBilinear(conf,mw,mh,w,h);
 let f=f0;
 if(inv){f=new Float32Array(f0.length);for(let i=0;i<f0.length;i++)f[i]=1-f0[i]}
 const t=thr==null?.5:Math.max(.02,Math.min(.98,+thr));
 const lo=t-.06,hi=t+.06;                      /* نطاق العتبة: 0.12 عشان التدرّج يبان */
 const A=new Uint8Array(w*h);
 for(let i=0;i<A.length;i++){
  let a=(f[i]-lo)/(hi-lo);
  a=a<=0?0:(a>=1?1:a);
  A[i]=(a*a*(3-2*a)*255)|0;                     /* smoothstep */
 }
 const fr=feather==null?1.5:+feather;
 return fr>0?mpBlur(A,w,h,fr):A;
}
async function mpCut(el,opt){
 opt=opt||{};
 const {seg}=await mpLoad();
 const W=el.naturalWidth||el.videoWidth||el.width,H=el.naturalHeight||el.videoHeight||el.height;
 const maxSide=1280,k=Math.min(1,maxSide/Math.max(W,H));
 const w=Math.max(2,Math.round(W*k)),h=Math.max(2,Math.round(H*k));
 const src=document.createElement("canvas");src.width=w;src.height=h;
 const sx=src.getContext("2d",{willReadFrequently:true});sx.drawImage(el,0,0,w,h);
 const res=seg.segment(src);
 const out=document.createElement("canvas");out.width=w;out.height=h;
 const ox=out.getContext("2d");ox.drawImage(src,0,0);
 const img=ox.getImageData(0,0,w,h),d=img.data;
 const color=opt.color||null;
 const rgb=color?[parseInt(color.slice(1,3),16),parseInt(color.slice(3,5),16),parseInt(color.slice(5,7),16)]:null;
 const conf=res.confidenceMasks&&res.confidenceMasks[0];
 let A=null;
 if(conf){
  try{
   const inv=mpPersonInverted(conf.getAsFloat32Array(),conf.width,conf.height,res.categoryMask);
   A=mpAlpha(conf.getAsFloat32Array(),conf.width,conf.height,w,h,opt.threshold,opt.feather,false); /* القناة = احتمال الشخص (مقاس ٨٧٥×١٣١٣: 1 في الوش و0 في الركن) */
  }catch(e){A=null}
 }
 if(!A){
  /* احتياطي: لو الموديل رجّع categoryMask بس، بنستخدمه ثنائي زي الأول */
  const m=res.categoryMask,md=m?m.getAsUint8Array():null;
  A=new Uint8Array(w*h);
  for(let y=0;y<h;y++){
   const my=Math.min(m.height-1,Math.floor(y*m.height/h));
   for(let x=0;x<w;x++){
    const mx=Math.min(m.width-1,Math.floor(x*m.width/w));
    A[y*w+x]=md&&md[my*m.width+mx]?0:255; /* غير صفر = خلفية */
   }
  }
 }
 for(let i=0;i<w*h;i++){
  const a=A[i],p=i*4;
  if(rgb){
   if(a<255){const t=a/255;
    d[p]=d[p]*t+rgb[0]*(1-t);d[p+1]=d[p+1]*t+rgb[1]*(1-t);d[p+2]=d[p+2]*t+rgb[2]*(1-t)}
   d[p+3]=255;
  }else d[p+3]=a;
 }
 ox.putImageData(img,0,0);
 if(res.close)res.close();
 return out;
}
async function mpApply(c,quiet){
 if(!c||c.type!=="media"||!c.el)return null;
 if(c.el.tagName!=="IMG")throw new Error("دلوقتي الصور بس — الفيديو في المرحلة الجاية");
 const cut=await mpCut(c.el,{color:c.p.bgColor||null,threshold:c.p.bgThr,feather:c.p.bgFeather});
 if(!c._bgOrig)c._bgOrig=c.el;
 c._bgCut=cut;c.el=cut;
 if(!quiet)toast("اتشالت الخلفية");
 req();return cut;
}
function mpRestore(c){
 if(!c||!c._bgOrig)return;
 c.el=c._bgOrig;delete c._bgOrig;delete c._bgCut;req();
}
function mpCard(c){
 const on=!!c._bgCut;
 const isImg=c.el&&c.el.tagName==="IMG";
 const th=c.p.bgThr==null?.5:c.p.bgThr, fe=c.p.bgFeather==null?1.5:c.p.bgFeather;
 return DS.card({ic:IG("scissors",14),title:"إزالة الخلفية",badge:"MediaPipe",
  sub:isImg?"بيشتغل على الصور: بيفصل الشخص ويحط مكانه خلفية لون أو شفافية.":"الفيديو لسه مش مدعوم في المرحلة دي.",
  body:`<label class="ds-lab">الخلفية البديلة</label>
   <div class="ds-seg" id="mpSeg"><button data-m="alpha"${!c.p.bgColor?' class="on"':''}>شفافة</button><button data-m="color"${c.p.bgColor?' class="on"':''}>لون</button></div>
   <div id="mpColWrap" style="margin-top:10px;display:${c.p.bgColor?'block':'none'}">
    <label class="ds-lab">لون الخلفية</label>
    <input id="mpCol" type="color" value="${c.p.bgColor||"#101826"}">
   </div>
   <label class="ds-lab" style="margin-top:10px">عتبة الحافة <b class="ds-slv" id="mpThrV">${(+th).toFixed(2)}</b></label>
   <input id="mpThr" type="range" min="0.3" max="0.7" step="0.01" value="${th}">
   <label class="ds-lab">ريشة الحافة (بكسل) <b class="ds-slv" id="mpFeV">${(+fe).toFixed(1)}</b></label>
   <input id="mpFe" type="range" min="0" max="3" step="0.5" value="${fe}">
   <div class="ds-acts"><button class="ds-btn pri" id="mpGo"${isImg?"":" disabled"}>${on?"إعادة الحساب":"افصل الخلفية"}</button><button class="ds-btn gh" id="mpBack"${on?"":" disabled"}>إرجاع</button></div>
   <p class="ds-note" id="mpMsg">${on?"متطبقة":"مش متطبقة"}</p>`});
}
(window.INSP_AFTER=window.INSP_AFTER||[]).push(function(){
 const c=sel();if(!c||c.type!=="media"||!c.el)return;
 const el=document.getElementById("insp");if(!el||document.getElementById("mpGo"))return;
 const wrap=document.createElement("div");wrap.innerHTML=mpCard(c);el.appendChild(wrap.firstChild);
 const col=el.querySelector("#mpCol"),seg=el.querySelector("#mpSeg"),wrapC=el.querySelector("#mpColWrap"),msg=el.querySelector("#mpMsg");
 const thr=el.querySelector("#mpThr"),fe=el.querySelector("#mpFe");
 const sync=()=>{c.p.bgColor=seg.querySelector("button.on").dataset.m==="color"?(col.value||"#101826"):null;
  c.p.bgThr=+thr.value;c.p.bgFeather=+fe.value};
 const redraw=()=>{if(c._bgCut){c.el=c._bgOrig;delete c._bgOrig;delete c._bgCut;el.querySelector("#mpGo").click()}};
 seg.querySelectorAll("button").forEach(b=>b.onclick=()=>{
  seg.querySelectorAll("button").forEach(x=>x.classList.toggle("on",x===b));
  wrapC.style.display=b.dataset.m==="color"?"block":"none";
  sync();redraw();
 });
 col.oninput=()=>{sync();redraw()};
 thr.oninput=()=>{el.querySelector("#mpThrV").textContent=(+thr.value).toFixed(2);sync();redraw()};
 fe.oninput=()=>{el.querySelector("#mpFeV").textContent=(+fe.value).toFixed(1);sync();redraw()};
 el.querySelector("#mpGo").onclick=async()=>{
  msg.textContent="بحمّل الموديل…";
  try{MODS&&MODS.wake&&MODS.wake("mp")}catch(e){}
  try{await mpApply(c);msg.textContent="متطبقة"}catch(e){msg.textContent="فشل: "+e.message}
 };
 el.querySelector("#mpBack").onclick=()=>{mpRestore(c);insp();msg.textContent="مش متطبقة"};
});
if(window.MODS&&MODS.register){
 MODS.register("mp",{label:"MediaPipe",wake:()=>mpLoad().then(()=>{}),sleep:()=>{}});
}
