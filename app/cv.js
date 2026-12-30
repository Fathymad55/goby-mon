/* ==========================================================
   cv.js — OpenCV.js (Apache-2.0, OpenCV 4.10.0)
   بيتحمّل في Worker منفصل عبر Blob + importScripts (ده الحل
   اللي اشتغل بعد ما التحميل العادي في الصفحة كان بيعلّق).
   الـWorker بيتقفل عند إغلاق اللوحة/تبديل التاب، فمفيش ذاكرة
   محجوزة ولا CPU وهو مش مستخدم.
   ========================================================== */
const CVW_SRC = `
let ready=false,pending=null;
function post(o){self.postMessage(o)}
self.onmessage=function(e){
 const m=e.data||{};
 if(m.cmd==="init"){
  try{importScripts(m.url)}catch(err){post({id:m.id,err:"import: "+String(err&&err.message||err)});return}
  const go=()=>{ready=true;post({id:m.id,ok:true,ver:(self.cv.getBuildInformation?String(self.cv.getBuildInformation()).split("\\n")[1]||"":"")})};
  if(self.cv&&self.cv.Mat)go();else{self.cv=self.cv||{};self.cv.onRuntimeInitialized=go}
  return;
 }
 if(m.cmd==="enhance"){
  if(!ready){post({id:m.id,err:"not ready"});return}
  try{
   const t0=Date.now();
   const {w,h,data,amount,denoise}=m;
   const src=new self.cv.Mat(h,w,self.cv.CV_8UC4);
   src.data.set(data);
   let cur=src;
   if(denoise>0){const k=denoise>50?5:3;const d=new self.cv.Mat();self.cv.medianBlur(cur,d,k);if(cur!==src)cur.delete();cur=d}
   const blur=new self.cv.Mat();
   self.cv.GaussianBlur(cur,blur,new self.cv.Size(0,0),1.2,1.2);
   const out=new self.cv.Mat();
   const a=Math.max(0,Math.min(2,amount/50));
   self.cv.addWeighted(cur,1+a,blur,-a,0,out);
   const res=new Uint8ClampedArray(out.data);
   post({id:m.id,ok:true,data:res,w:out.cols,h:out.rows,ms:Date.now()-t0});
   src.delete();blur.delete();out.delete();if(cur!==src)cur.delete();
  }catch(err){post({id:m.id,err:String(err&&err.message||err)})}
  return;
 }
 if(m.cmd==="close"){try{self.close()}catch(e){}}
};
`;
let _cvW=null,_cvP=null,_cvId=0,_cvQ={};
function cvLoad(){
 if(_cvP)return _cvP;
 _cvP=new Promise((res,rej)=>{
  try{
   const url=URL.createObjectURL(new Blob([CVW_SRC],{type:"text/javascript"}));
   const w=new Worker(url);
   w.onmessage=e=>{const m=e.data||{};const q=_cvQ[m.id];if(!q)return;delete _cvQ[m.id];m.err?q.rej(new Error(m.err)):q.res(m)};
   w.onerror=e=>{const err=new Error("worker: "+(e.message||"error"));for(const k in _cvQ){_cvQ[k].rej(err)}_cvQ={};_cvP=null};
   _cvW=w;
   const id=++_cvId;
   _cvQ[id]={res:()=>res(w),rej:rej};
   w.postMessage({cmd:"init",id,url:(window.CV_BASE||"https://goby-app.pages.dev/cv/")+"opencv.js"});
  }catch(e){rej(new Error("تعذر تشغيل OpenCV: "+e.message))}
 });
 _cvP.catch(()=>{_cvP=null});
 return _cvP;
}
function cvCall(msg){
 return cvLoad().then(w=>new Promise((res,rej)=>{
  const id=++_cvId;_cvQ[id]={res,rej};w.postMessage(Object.assign({id},msg));
 }));
}
function cvClose(){
 try{if(_cvW){_cvW.postMessage({cmd:"close"});_cvW.terminate()}}catch(e){}
 _cvW=null;_cvP=null;_cvQ={};
}
async function cvEnhance(el,amount,denoise){
 await cvLoad();
 const W=el.naturalWidth||el.videoWidth||el.width,H=el.naturalHeight||el.videoHeight||el.height;
 const maxSide=1600,k=Math.min(1,maxSide/Math.max(W,H));
 const w=Math.max(2,Math.round(W*k)),h=Math.max(2,Math.round(H*k));
 const src=document.createElement("canvas");src.width=w;src.height=h;
 const sx=src.getContext("2d",{willReadFrequently:true});sx.drawImage(el,0,0,w,h);
 const img=sx.getImageData(0,0,w,h);
 const r=await cvCall({cmd:"enhance",w,h,data:img.data,amount,denoise});
 if(r.err)throw new Error(r.err);
 const out=document.createElement("canvas");out.width=r.w;out.height=r.h;
 out.getContext("2d").putImageData(new ImageData(r.data,r.w,r.h),0,0);
 return {canvas:out,ms:r.ms};
}
async function cvApply(c,quiet){
 if(!c||c.type!=="media"||!c.el)return null;
 try{if(typeof MODS!=="undefined")MODS.wake("cv")}catch(e){}
 if(c.el.tagName!=="IMG")throw new Error("الصور بس دلوقتي");
 const amt=c.p.cvAmt==null?50:+c.p.cvAmt;
 const den=c.p.cvDen==null?50:+c.p.cvDen;
 const r=await cvEnhance(c.el,amt,den);
 if(!c._cvOrig)c._cvOrig=c.el;
 c.el=r.canvas;
 if(!quiet)toast("اتحسّنت الصورة ("+r.ms+"ms)");
 req();return r;
}
function cvRestore(c){
 if(!c||!c._cvOrig)return;
 c.el=c._cvOrig;delete c._cvOrig;req();
}
function cvCard(c){
 const on=!!c._cvOrig,isImg=c.el&&c.el.tagName==="IMG";
 const amt=c.p.cvAmt==null?50:+c.p.cvAmt,den=c.p.cvDen==null?50:+c.p.cvDen;
 return DS.card({ic:IG("sliders",14),title:"تحسين الصورة",badge:"OpenCV 4.10",
  sub:isImg?"إزالة ضوضاء + توضيح الحواف (unsharp mask) — بيشتغل في Worker منفصل.":"الصور بس دلوقتي.",
  body:`<label class="ds-lab">قوة التوضيح <span id="cvAmtV">${amt}</span></label>
   <input id="cvAmt" class="ds-in" type="range" min="0" max="100" value="${amt}">
   <label class="ds-lab">إزالة الضوضاء <span id="cvDenV">${den}</span></label>
   <input id="cvDen" class="ds-in" type="range" min="0" max="100" value="${den}">
   <div class="ds-acts"><button class="ds-btn pri" id="cvGo"${isImg?"":" disabled"}>${on?"إعادة الحساب":"حسّن الصورة"}</button><button class="ds-btn gh" id="cvBack"${on?"":" disabled"}>إرجاع</button></div>
   <p class="ds-note" id="cvMsg">${on?"متطبقة":"مش متطبقة"} · المحرك بيتحمّل أول مرة بس (~10 ميجا) · Apache-2.0</p>`});
}
(window.INSP_AFTER=window.INSP_AFTER||[]).push(function(){
 const c=sel();if(!c||c.type!=="media"||!c.el)return;
 const el=document.getElementById("insp");if(!el||document.getElementById("cvGo"))return;
 const wrap=document.createElement("div");wrap.innerHTML=cvCard(c);el.appendChild(wrap.firstChild);
 const amt=el.querySelector("#cvAmt"),den=el.querySelector("#cvDen");
 amt.oninput=()=>{c.p.cvAmt=+amt.value;el.querySelector("#cvAmtV").textContent=amt.value};
 den.oninput=()=>{c.p.cvDen=+den.value;el.querySelector("#cvDenV").textContent=den.value};
 el.querySelector("#cvGo").onclick=async()=>{
  const b=el.querySelector("#cvGo"),msg=el.querySelector("#cvMsg");
  b.disabled=true;msg.textContent="بيشتغل...";
  try{await cvApply(c,true);insp();}catch(e){msg.textContent="خطأ: "+e.message;b.disabled=false}
 };
 el.querySelector("#cvBack").onclick=()=>{cvRestore(c);insp()};
});
if(typeof MODS!=="undefined"){
 MODS.register("cv",{label:"OpenCV",wake:()=>{},sleep:()=>cvClose()});
}
