/* ==========================================================
   mp.js — MediaPipe (Apache-2.0): إزالة الخلفية للصور
   بيتحمّل lazy (ESM + wasm + موديل سيلفي سجمنتيشن ~250KB).
   النتيجة بتتحول canvas شفاف بيتحط مكان الصورة، فالمعاينة
   والتصدير بياخدوا نفس النتيجة من غير أي مسار خاص.
   ========================================================== */
const MPB=(window.MP_BASE||"https://goby-app.pages.dev/mp/");
let _mpP=null;
function mpLoad(){
 if(_mpP)return _mpP;
 _mpP=(async()=>{
  const M=await import(MPB+"vision_bundle.mjs");
  const fileset=await M.FilesetResolver.forVisionTasks(MPB+"wasm");
  const seg=await M.ImageSegmenter.createFromOptions(fileset,{
   baseOptions:{modelAssetPath:MPB+"selfie_segmenter.tflite"},
   runningMode:"IMAGE",outputCategoryMask:true,outputConfidenceMasks:false});
  return {M,seg};
 })().catch(e=>{_mpP=null;throw new Error("تعذر تحميل MediaPipe: "+e.message)});
 return _mpP;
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
 const m=res.categoryMask,mw=m.width,mh=m.height,md=m.getAsUint8Array();
 const out=document.createElement("canvas");out.width=w;out.height=h;
 const ox=out.getContext("2d");ox.drawImage(src,0,0);
 const img=ox.getImageData(0,0,w,h),d=img.data;
 const color=opt.color||null;
 const rgb=color?[parseInt(color.slice(1,3),16),parseInt(color.slice(3,5),16),parseInt(color.slice(5,7),16)]:null;
 for(let y=0;y<h;y++){
  const my=Math.min(mh-1,Math.floor(y*mh/h));
  for(let x=0;x<w;x++){
   const mx=Math.min(mw-1,Math.floor(x*mw/w));
   const person=md[my*mw+mx]?1:0;
   const i=(y*w+x)*4;
   if(!person){
    if(rgb){d[i]=rgb[0];d[i+1]=rgb[1];d[i+2]=rgb[2];d[i+3]=255}
    else d[i+3]=0;
   }
  }
 }
 ox.putImageData(img,0,0);
 if(res.close)res.close();
 return out;
}
async function mpApply(c,quiet){
 if(!c||c.type!=="media"||!c.el)return null;
 if(c.el.tagName!=="IMG")throw new Error("دلوقتي الصور بس — الفيديو في المرحلة الجاية");
 const cut=await mpCut(c.el,{color:c.p.bgColor||null});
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
 return DS.card({ic:IG("scissors",14),title:"إزالة الخلفية",badge:"MediaPipe",
  sub:isImg?"بيشتغل على الصور: بيفصل الشخص ويحط مكانه خلفية لون أو شفافية.":"الفيديو لسه مش مدعوم في المرحلة دي.",
  body:`<label class="ds-lab">الخلفية البديلة</label>
   <div class="ds-seg" id="mpSeg"><button data-m="alpha"${!c.p.bgColor?' class="on"':''}>شفافة</button><button data-m="color"${c.p.bgColor?' class="on"':''}>لون</button></div>
   <div id="mpColWrap" style="margin-top:10px;display:${c.p.bgColor?'block':'none'}">
    <label class="ds-lab">لون الخلفية</label>
    <input id="mpCol" type="color" value="${c.p.bgColor||"#101826"}">
   </div>
   <div class="ds-acts"><button class="ds-btn pri" id="mpGo"${isImg?"":" disabled"}>${on?"إعادة الحساب":"افصل الخلفية"}</button><button class="ds-btn gh" id="mpBack"${on?"":" disabled"}>إرجاع</button></div>
   <p class="ds-note" id="mpMsg">${on?"متطبقة":"مش متطبقة"}</p>`});
}
const _inspM=insp;
insp=function(){
 _inspM();
 const c=sel();if(!c||c.type!=="media"||!c.el)return;
 const el=document.getElementById("insp");if(!el||document.getElementById("mpGo"))return;
 const wrap=document.createElement("div");wrap.innerHTML=mpCard(c);el.appendChild(wrap.firstChild);
 const col=el.querySelector("#mpCol"),seg=el.querySelector("#mpSeg"),wrapC=el.querySelector("#mpColWrap"),msg=el.querySelector("#mpMsg");
 const sync=()=>{c.p.bgColor=seg.querySelector("button.on").dataset.m==="color"?(col.value||"#101826"):null};
 const redraw=()=>{if(c._bgCut){c.el=c._bgOrig;delete c._bgOrig;delete c._bgCut;el.querySelector("#mpGo").click()}};
 seg.querySelectorAll("button").forEach(b=>b.onclick=()=>{
  seg.querySelectorAll("button").forEach(x=>x.classList.toggle("on",x===b));
  wrapC.style.display=b.dataset.m==="color"?"block":"none";
  sync();redraw();
 });
 col.oninput=()=>{sync();redraw()};
 el.querySelector("#mpGo").onclick=async()=>{
  msg.textContent="بحمّل الموديل…";
  try{MODS&&MODS.wake&&MODS.wake("mp")}catch(e){}
  try{await mpApply(c);msg.textContent="متطبقة"}catch(e){msg.textContent="فشل: "+e.message}
 };
 el.querySelector("#mpBack").onclick=()=>{mpRestore(c);insp();msg.textContent="مش متطبقة"};
};
if(window.MODS&&MODS.register){
 MODS.register("mp",{label:"MediaPipe",wake:()=>mpLoad().then(()=>{}),sleep:()=>{}});
}
