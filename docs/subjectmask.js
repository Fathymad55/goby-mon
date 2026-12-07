/* ==========================================================
   subjectmask.js — قناع الشخص (MediaPipe Selfie Segmenter)
   بيعمل قناع أبيض/أسود للشخص من نفس صورة الكليب، وبيتحط كقناع
   للتلوين (نفس مسار الماسك المستطيل/البيضاوي) — فالتلوين والـLUT
   والمنحنيات بيتطبقوا على الشخص بس. الموديل محلي (vendor/mp).
   ========================================================== */
(function(){
async function maskFor(c,maxSide){
 if(!c||!c.el)throw new Error("الكليب مش صورة/فيديو");
 if(typeof mpLoad!=="function")throw new Error("موديل MediaPipe مش محمّل");
 const {seg}=await mpLoad();
 const el=c.el;
 const W=el.naturalWidth||el.videoWidth||el.width,H=el.naturalHeight||el.videoHeight||el.height;
 if(!W||!H)throw new Error("مفيش أبعاد للصورة");
 const k=Math.min(1,(maxSide||512)/Math.max(W,H));
 const w=Math.max(2,Math.round(W*k)),h=Math.max(2,Math.round(H*k));
 const src=document.createElement("canvas");src.width=w;src.height=h;
 const sx=src.getContext("2d",{willReadFrequently:true});
 sx.drawImage(el,0,0,w,h);
 const res=seg.segment(src);
 const m=res.categoryMask,mw=m.width,mh=m.height,md=m.getAsUint8Array();
 const out=document.createElement("canvas");out.width=mw;out.height=mh;
 const ox=out.getContext("2d");
 const img=ox.createImageData(mw,mh),d=img.data;
 let on=0;
 for(let i=0;i<mw*mh;i++){
  const v=md[i]?255:0;if(v)on++;
  d[i*4]=v;d[i*4+1]=v;d[i*4+2]=v;d[i*4+3]=255;
 }
 ox.putImageData(img,0,0);
 if(res.close)res.close();
 return {mask:out,cover:on/(mw*mh),w:mw,h:mh};
}
async function apply(c,opt){
 opt=opt||{};
 const r=await maskFor(c,opt.maxSide);
 const g=c.g=c.g||{};
 g.mask=g.mask||{};
 g.mask.type="subject";
 g.mask.amt=opt.amt===undefined?1:opt.amt;
 g.mask.inv=!!opt.inv;
 Object.defineProperty(g.mask,"_m",{value:r.mask,enumerable:false,writable:true,configurable:true});
 return r;
}
function has(c){return !!(c&&c.g&&c.g.mask&&c.g.mask.type==="subject"&&c.g.mask._m)}
window.SUBJMASK={maskFor,apply,has};
try{if(window.MODS)MODS.register("subjectmask",{label:"قناع الشخص",wake:()=>{}})}catch(e){}
})();
