/* ==========================================================
   cv.js — OpenCV.js (Apache-2.0) — تثبيت الحركة (stabilization)
   بيتحمّل lazy أول ما تحتاجه، بيسحب عينات من كليب الفيديو،
   بيتابع نقاط بين الفريمات، وبيحسب إزاحة لكل لحظة. الإزاحة دي
   بتتطبق وقت الرسم في المعاينة والتصدير (نفس المسار).
   ========================================================== */
let _cvP=null;
function cvLoad(){
 if(window.cv&&window.cv.Mat)return Promise.resolve(window.cv);
 if(_cvP)return _cvP;
 _cvP=new Promise((res,rej)=>{
  const saved=window.Module;              // مكتبات تانية بتعرّف Module وبتكسر تشغيل OpenCV
  try{delete window.Module}catch(e){}
  const restore=()=>{try{if(saved!==undefined)window.Module=saved}catch(e){}};
  const wait=()=>{
   const t0=Date.now();
   const iv=setInterval(()=>{
    if(window.cv&&window.cv.Mat){clearInterval(iv);restore();res(window.cv)}
    else if(Date.now()-t0>30000){clearInterval(iv);restore();_cvP=null;rej(new Error("OpenCV ما جهزش"))}
   },200);
  };
  const s=document.createElement("script");s.src="vendor/cv/opencv.js";s.async=true;
  s.onerror=()=>{restore();_cvP=null;rej(new Error("تعذر تحميل OpenCV"))};
  document.head.appendChild(s);wait();
 });
 return _cvP;
}
function cvFrame(v,wd){
 const ar=(v.videoHeight||9)/(v.videoWidth||16),ht=Math.max(24,Math.round(wd*ar));
 const c=document.createElement("canvas");c.width=wd;c.height=ht;
 const x=c.getContext("2d",{willReadFrequently:true});x.drawImage(v,0,0,wd,ht);
 return c;
}
function cvSeek(v,t){return new Promise(r=>{let d=false;const f=()=>{if(d)return;d=true;v.removeEventListener("seeked",f);r()};v.addEventListener("seeked",f);try{v.currentTime=t}catch(e){r()}setTimeout(f,1200)})}
async function cvStab(c,onProg){
 const v=c.el;if(!v||v.tagName!=="VIDEO")throw new Error("الكليب مش فيديو");
 const CV=await cvLoad();
 const FPS=4,step=1/FPS,span=Math.max(.2,c.dur),n=Math.max(2,Math.min(120,Math.round(span/step)));
 const base=v.currentTime,pts=[];
 let prevGray=null,prevPts=null,acc={x:0,y:0};
 for(let i=0;i<n;i++){
  const tt=Math.max(0,(c.p.in||0)+i*step);
  await cvSeek(v,Math.min((v.duration||span)-.02,tt));
  const fc=cvFrame(v,320);
  const src=CV.imread(fc),gray=new CV.Mat();
  CV.cvtColor(src,gray,CV.COLOR_RGBA2GRAY);
  if(prevGray&&prevPts){
   const next=new CV.Mat(),st=new CV.Mat(),err=new CV.Mat();
   CV.calcOpticalFlowPyrLK(prevGray,gray,prevPts,next,st,err);
   const dx=[],dy=[];
   for(let k=0;k<prevPts.rows;k++){
    if(st.data[k]===0)continue;
    const ax=prevPts.data32F[k*2],ay=prevPts.data32F[k*2+1],bx=next.data32F[k*2],by=next.data32F[k*2+1];
    dx.push(bx-ax);dy.push(by-ay);
   }
   const med=a=>{if(!a.length)return 0;a.sort((p,q)=>p-q);return a[a.length>>1]};
   acc={x:acc.x+med(dx),y:acc.y+med(dy)};
   pts.push({t:i*step,dx:acc.x/320,dy:acc.y/320});
   next.delete();st.delete();err.delete();
  }else pts.push({t:0,dx:0,dy:0});
  if(prevPts)prevPts.delete();
  prevPts=new CV.Mat();CV.goodFeaturesToTrack(gray,prevPts,120,0.01,8);
  if(prevGray)prevGray.delete();
  prevGray=gray;src.delete();
  if(onProg)onProg((i+1)/n);
 }
 if(prevGray)prevGray.delete();if(prevPts)prevPts.delete();
 try{v.currentTime=base}catch(e){}
 const W=6,sm=pts.map((p,i)=>{let sx=0,sy=0,k=0;for(let j=Math.max(0,i-W);j<=Math.min(pts.length-1,i+W);j++){sx+=pts[j].dx;sy+=pts[j].dy;k++}return {t:p.t,dx:sx/k,dy:sy/k}});
 return pts.map((p,i)=>({t:p.t,dx:Math.max(-.2,Math.min(.2,sm[i].dx-p.dx)),dy:Math.max(-.2,Math.min(.2,sm[i].dy-p.dy))}));
}
function cvStabAt(c,lt){
 const s=c._stab;if(!s||!s.length)return null;
 let a=s[0],b=s[s.length-1];
 for(let i=0;i<s.length-1;i++){if(lt>=s[i].t&&lt<=s[i+1].t){a=s[i];b=s[i+1];break}}
 const span=Math.max(1e-6,b.t-a.t),k=Math.max(0,Math.min(1,(lt-a.t)/span));
 return {dx:a.dx+(b.dx-a.dx)*k,dy:a.dy+(b.dy-a.dy)*k};
}
const _drawClipS=drawClip;
drawClip=function(ctx,c,t,w,h,dt){
 if(c&&c.type==="media"&&c._stab&&c._stab.length){
  const lt=t-c.start,o=cvStabAt(c,lt);
  if(o&&(o.dx||o.dy)){
   ctx.save();ctx.translate(w/2,h/2);const z=1+(c.p.stabZoom??0.08);ctx.scale(z,z);
   ctx.translate(-w/2-o.dx*w,-h/2-o.dy*h);
   const r=_drawClipS.apply(this,arguments);ctx.restore();return r;
  }
 }
 return _drawClipS.apply(this,arguments);
};
function cvCard(c){
 const on=!!(c._stab&&c._stab.length);
 return DS.card({ic:"🎯",title:"تثبيت الحركة",badge:"OpenCV · Apache-2.0",
  sub:"بيحلل حركة الكاميرا في الكليب ويعدّلها عشان الصورة تبقى ثابتة.",
  body:`<div class="ds-row"><button class="ds-btn pri" id="cvGo">${on?"إعادة الحساب":"حلّل وثبّت"}</button><button class="ds-btn gh" id="cvClr">${on?"إلغاء التثبيت":"إلغاء"}</button></div>
  <p class="ds-note" id="cvMsg">${on?"متطبق على "+c._stab.length+" عينة":"مش متطبق"}</p>`});
}
const _inspC=insp;
insp=function(){
 _inspC();
 const c=sel();if(!c||c.type!=="media"||!c.el||c.el.tagName!=="VIDEO")return;
 const el=document.getElementById("insp");if(!el||document.getElementById("cvGo"))return;
 const wrap=document.createElement("div");wrap.innerHTML=cvCard(c);el.appendChild(wrap.firstChild);
 el.querySelector("#cvGo").onclick=async()=>{
  const m=el.querySelector("#cvMsg");m.textContent="بحمّل OpenCV…";
  try{MODS&&MODS.wake&&MODS.wake("cv")}catch(e){}
  try{
   const r=await cvStab(c,p=>{m.textContent="بحلل "+Math.round(p*100)+"%";});
   c._stab=r;req();m.textContent="متطبق على "+r.length+" عينة";toast("اتطبق التثبيت");
  }catch(e){m.textContent="فشل: "+e.message}
 };
 el.querySelector("#cvClr").onclick=()=>{delete c._stab;insp();req()};
};
if(window.MODS&&MODS.register){
 MODS.register("cv",{label:"OpenCV",wake:()=>cvLoad().then(()=>{}),sleep:()=>{}});
}
