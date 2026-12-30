/* facepuppet-track.js — تتبع الوش في فيديو (خطوة 4): عينات من مركز العينين + المسافة بينهم + ميل الخط،
   وبعدها استيفاء خطي لأي وقت. كل الكشف محلي (MediaPipe Face Landmarker).
   FACE.track(video,{fps,onProg}) → {samples:[{t,nx,ny,s,roll}],fps,w,h,dur}
   FACE.trackAt(trk,t) → {nx,ny,s,roll} مستوفاة، FACE.seekVideo(v,t), FACE.videoRig(...) */
(function(){
 if(!window.FACE)return;
 function seek(v,t){
  return new Promise(function(res){
   let done=false;
   const fin=function(){
    if(done)return;done=true;
    try{v.removeEventListener('seeked',fin)}catch(e){}
    clearTimeout(tm);
    /* فريم واحد إضافي يتلوّن بعد السيك، وإلا drawImage بيرسم الفريم القديم */
    requestAnimationFrame(function(){res()});
   };
   const tm=setTimeout(fin,2000);
   if(Math.abs(v.currentTime-t)<0.004)return fin();
   try{v.addEventListener('seeked',fin);v.currentTime=t}catch(e){return fin()}
  });
 }
 async function track(video,opt){
  opt=opt||{};
  const fps=Math.max(2,Math.min(30,opt.fps||12));
  const dur=isFinite(video.duration)?video.duration:0;
  if(!dur)throw new Error('مدة الفيديو لسه مش معروفة');
  /* الفيديو لازم يبقى في الصفحة (حتى لو مستخبي) عشان المتصفح يفك ترميز الفريمات وقت السيك */
  if(!video.isConnected){
   video.style.cssText='position:fixed;left:-4000px;top:0;width:640px;height:360px;opacity:.01;pointer-events:none';
   document.body.appendChild(video);
  }
  const vw=video.videoWidth||1280,vh=video.videoHeight||720;
  const W=Math.min(480,Math.max(160,Math.round(vw/2))),H=Math.max(2,Math.round(W*vh/vw));
  const cv=document.createElement('canvas');cv.width=W;cv.height=H;const g=cv.getContext('2d');
  /* تشغيل/إيقاف سريع عشان المتصفح يبدأ يفك ترميز الفريمات فعليًا */
  try{await video.play();}catch(e){}
  video.pause();
  const n=Math.max(1,Math.min(900,Math.round(dur*fps)));
  const S=[];
  /* الفريم اللي بعد السيك ممكن يترسم لسه اللي قبله (الفيديو لسه بيفكّ ترميز)،
     فكل العينات بتطلع نفس الرقم والوش «بيتتبّع» وهو واقف. بنرسم لحد ما البصمة
     تتغيّر فعلًا قبل ما نشتغل على الفريم. */
  let prevSig=-1,prevT=-9;
  const sigOf=()=>{const d=g.getImageData(0,0,W,H).data;let s=0;for(let k=0;k<d.length;k+=997)s=(s+d[k])%1000003;return s};
  for(let i=0;i<n;i++){
   const t=Math.min(dur-0.001,i/fps);
   await seek(video,t);
   let sig=-1;
   for(let att=0;att<6;att++){
    g.drawImage(video,0,0,W,H);
    sig=sigOf();
    if(sig!==prevSig||t<=prevT+0.02)break;
    await new Promise(function(r){setTimeout(r,70)});
   }
   prevSig=sig;prevT=t;
   let d=null;
   try{d=await FACE.detect(cv)}catch(e){}
   if(d&&d.L&&d.L.length){
    const a=FACE.anchors(d.L,W,H);
    S.push({t:t,nx:(a.eyeL.x+a.eyeR.x)/2/W,ny:(a.eyeL.y+a.eyeR.y)/2/H,s:a.ipd,roll:a.roll});
   }else S.push({t:t,miss:1});
   if(opt.onProg)opt.onProg((i+1)/n);
  }
  const good=S.filter(function(x){return !x.miss}).length;
  if(!good)throw new Error('مفيش وش واضح في الفيديو');
  if(good<S.length*0.5)throw new Error('الوش اتلقط في '+good+' من '+S.length+' فريم بس');
  /* الفراغات بتتاخد من أقرب عينة صالحة قبلها أو بعدها */
  const out=S.map(function(x,i){
   if(!x.miss)return x;
   let a=null,b=null;
   for(let k=i;k>=0;k--)if(!S[k].miss){a=S[k];break}
   for(let k=i;k<S.length;k++)if(!S[k].miss){b=S[k];break}
   const src=a||b;return {t:x.t,nx:src.nx,ny:src.ny,s:src.s,roll:src.roll};
  });
  return {samples:out,fps:fps,w:W,h:H,dur:dur};
 }
 function trackAt(trk,t){
  const S=trk.samples;if(!S||!S.length)return null;
  const x=Math.max(0,t)*trk.fps;
  const i=Math.max(0,Math.min(S.length-1,Math.floor(x))),j=Math.min(S.length-1,i+1),f=Math.max(0,Math.min(1,x-i));
  const a=S[i],b=S[j],L=function(p,q){return p+(q-p)*f};
  return {nx:L(a.nx,b.nx),ny:L(a.ny,b.ny),s:L(a.s,b.s),roll:L(a.roll,b.roll)};
 }
 /* رِج الوش من فريم مرجعي: القص والمحرك مبنيين مرة واحدة، والباقي بيتبع العينات */
 async function videoRig(video,trk,tRef,W,H){
  await seek(video,tRef);
  const cv=document.createElement('canvas');cv.width=W;cv.height=H;const g=cv.getContext('2d');
  const vw=video.videoWidth||W,vh=video.videoHeight||H;
  const k=Math.min(W/vw,H/vh),dw=vw*k,dh=vh*k,ox=(W-dw)/2,oy=(H-dh)/2;
  g.drawImage(video,ox,oy,dw,dh);
  const d=await FACE.detect(cv);
  if(!d||!d.L)throw new Error('مفيش وش في الفريم المرجعي');
  const cut=FACE.cutout(cv,d.L);
  const P=FACE.puppet(cv,d.L,cut);
  const ref=trackAt(trk,tRef);
  return {P:P,fit:{ox:ox,oy:oy,dw:dw,dh:dh},ref:ref,W:W,H:H};
 }
 FACE.track=track;FACE.trackAt=trackAt;FACE.seekVideo=seek;FACE.videoRig=videoRig;
})();
