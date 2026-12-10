/* facecore.js — نواة «الوش المتكلم»: كشف الوش + نقاط الملامح (MediaPipe Face Landmarker محلي، من غير شبكة)
   وقص الوش بألفا (قناع بيضاوي متنعّم). الكشف في أي thread، والرسم على canvas عادي.
   FACE = {init, detect(src), oval(L,W,H), cutout(src,L,opt), anchors(L,W,H)} */
(function(){
 const OVAL=[10,338,297,332,284,251,389,356,454,323,361,288,397,365,379,378,400,377,152,148,176,149,150,136,172,58,132,93,234,127,162,21,54,103,67,109];
 const LIPS_OUT=[61,146,91,181,84,17,314,405,321,375,291,409,270,269,267,0,37,39,40,185];
 const LIPS_IN=[78,95,88,178,87,14,317,402,318,324,308,415,310,311,312,13,82,81,80,191];
 let fl=null,loading=null,err=null;
 const base=()=>document.baseURI;
 async function init(){
  if(fl)return fl; if(loading)return loading;
  loading=(async()=>{
   try{
    const mod=await import(new URL('vendor/mp/vision_bundle.mjs',base()).href);
    const fs=await mod.FilesetResolver.forVisionTasks(new URL('vendor/mp/wasm/',base()).href);
    fl=await mod.FaceLandmarker.createFromOptions(fs,{baseOptions:{modelAssetPath:new URL('vendor/mp/face_landmarker.task',base()).href,delegate:'CPU'},runningMode:'IMAGE',numFaces:1,outputFaceBlendshapes:true});
    return fl;
   }catch(e){err=e;loading=null;throw e}
  })();
  return loading;
 }
 /* src: صورة/فيديو/canvas. بيرجع {L:[{x,y}] مقيسة 0..1, bs:{اسم:قيمة}} أو null لو مفيش وش */
 async function detect(src){
  const m=await init();
  const r=m.detect(src);
  if(!r.faceLandmarks||!r.faceLandmarks.length)return null;
  const bs={};((r.faceBlendshapes&&r.faceBlendshapes[0]&&r.faceBlendshapes[0].categories)||[]).forEach(c=>{bs[c.categoryName]=c.score});
  return {L:r.faceLandmarks[0],bs};
 }
 const pt=(L,i,W,H)=>({x:L[i].x*W,y:L[i].y*H});
 function anchors(L,W,H){
  const m=(a,b)=>{const p=pt(L,a,W,H),q=pt(L,b,W,H);return {x:(p.x+q.x)/2,y:(p.y+q.y)/2}};
  const eyeL=m(33,133),eyeR=m(362,263),mouth=m(13,14);
  const mc=m(61,291),w=Math.hypot(pt(L,291,W,H).x-pt(L,61,W,H).x,pt(L,291,W,H).y-pt(L,61,W,H).y);
  const fw=Math.hypot(pt(L,454,W,H).x-pt(L,234,W,H).x,pt(L,454,W,H).y-pt(L,234,W,H).y);
  const roll=Math.atan2(eyeR.y-eyeL.y,eyeR.x-eyeL.x);
  return {eyeL,eyeR,mouth:mc,mouthW:w,faceW:fw,roll,ipd:Math.hypot(eyeR.x-eyeL.x,eyeR.y-eyeL.y)};
 }
 function path(g,L,idx,W,H){g.beginPath();idx.forEach((i,k)=>{const p=pt(L,i,W,H);k?g.lineTo(p.x,p.y):g.moveTo(p.x,p.y)});g.closePath()}
 /* قص الوش: بيرجع {cv, box:{x,y,w,h}} — الـcanvas بحجم صندوق الوش بس، وألفا حقيقي (مفيش خلفية) */
 function cutout(src,L,opt){
  opt=opt||{};
  const W=src.naturalWidth||src.videoWidth||src.width,H=src.naturalHeight||src.videoHeight||src.height;
  let x0=1e9,y0=1e9,x1=-1e9,y1=-1e9;OVAL.forEach(i=>{const p=pt(L,i,W,H);x0=Math.min(x0,p.x);y0=Math.min(y0,p.y);x1=Math.max(x1,p.x);y1=Math.max(y1,p.y)});
  const pad=Math.round((x1-x0)*.08);x0=Math.max(0,Math.floor(x0-pad));y0=Math.max(0,Math.floor(y0-pad));x1=Math.min(W,Math.ceil(x1+pad));y1=Math.min(H,Math.ceil(y1+pad));
  const w=x1-x0,h=y1-y0;
  const mask=document.createElement('canvas');mask.width=w;mask.height=h;
  const mg=mask.getContext('2d');mg.translate(-x0,-y0);mg.fillStyle='#fff';
  const fe=Math.max(1,(opt.feather!=null?opt.feather:.012)*(x1-x0));
  mg.filter='blur('+fe.toFixed(1)+'px)';path(mg,L,OVAL,W,H);mg.fill();mg.filter='none';
  const cv=document.createElement('canvas');cv.width=w;cv.height=h;const g=cv.getContext('2d');
  g.drawImage(src,x0,y0,w,h,0,0,w,h);g.globalCompositeOperation='destination-in';g.drawImage(mask,0,0);
  return {cv:cv,box:{x:x0,y:y0,w:w,h:h}};
 }
 window.FACE={init,detect,anchors,cutout,OVAL,LIPS_OUT,LIPS_IN,path,state:()=>({ready:!!fl,loading:!!loading,err:err&&String(err)})};
})();
