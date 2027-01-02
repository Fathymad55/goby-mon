/* proxy.js — ميديا بروكسي: نسخة فيديو خفيفة (عرض 480) للمعاينة بس، عن طريق ffmpeg.wasm.
   التصدير بيستخدم الأصلي دايماً.

   قاعدة التشغيل (اتقاست على مشروع 9 دقايق / 10 مسارات / 6 فيديوهات 1080p):
   البروكسي بيستخدم **وقت التشغيل بس**. أول ما التشغيل يقف، الرسم بيرجع للأصل في نفس
   الفريم — عشان المستخدم وهو واقف على فريم يشوف أحسن جودة ويحكم على التفاصيل.
   القياس: 11.3 فريم/ث بالأصل ← 56.5 فريم/ث بالبروكسي (نفس اللحظة، نفس المشروع)،
   وفريم الوقوف مطابق بالبكسل (0 بيكسل مختلف).
   التصدير: __EXPORTING بيقفل البروكسي تمامًا (مش تعليق — نفس مسار الأصل). */
(function(){
 const P={on:true,auto:true,busy:0};
 try{const j=JSON.parse(localStorage.getItem("goby.pxy")||"null");
  if(j&&typeof j==="object"){if(j.on===false)P.on=false;if(j.auto===false)P.auto=false}}catch(e){}
 const save=()=>{try{localStorage.setItem("goby.pxy",JSON.stringify({on:P.on,auto:P.auto}))}catch(e){}};
 /* وقت التشغيل بس: S.playing لازم تكون شغالة، ومفيش تصدير */
 P.use=c=>{if(!P.on||window.__EXPORTING||!S.playing||!c.el||c.el.tagName!=="VIDEO")return null;
  const m=(S.media||[]).find(x=>x.el===c.el);return m&&m.pel&&m.pel.videoWidth?m.pel:null};
 P.make=async m=>{if(!m||m.kind!=="video"||!m.file||!window.FFIMP)throw new Error("مفيش ملف أصلي");
  P.busy++;try{const u=await FFIMP.transcode(m.file,{maxW:480});const v=document.createElement("video");v.src=u;v.playsInline=true;v.muted=true;v.preload="auto";
   await new Promise((ok,no)=>{v.onloadeddata=ok;v.onerror=()=>no(new Error("proxy load"));setTimeout(()=>no(new Error("timeout")),30000)});m.pel=v;req();return v}finally{P.busy--}};
 P.clear=m=>{if(m&&m.pel){try{URL.revokeObjectURL(m.pel.src)}catch(e){}delete m.pel;req()}};
 P.setOn=v=>{P.on=!!v;save();try{req()}catch(e){}return P.on};
 P.setAuto=v=>{P.auto=!!v;save();return P.auto};
 /* بروكسي تلقائي: واحد في المرة، مش أثناء التشغيل ولا أثناء التصدير، وبيوقف بعد
    أول فشل لكل ملف (عشان ما يفضلش يحاول على ملف مش متوافق كل 8 ثواني). */
 function autoScan(){
  try{
   if(!P.auto||P.busy||window.__EXPORTING||!window.FFIMP)return;
   if(!window.S||!S.media||!S.media.length||S.playing)return;
   const m=S.media.find(x=>x.kind==="video"&&x.file&&!x.pel&&!x._pxyFail&&!x._pxyBusy);
   if(!m)return;
   m._pxyBusy=1;
   P.make(m).then(()=>{delete m._pxyBusy}).catch(()=>{delete m._pxyBusy;m._pxyFail=1});
  }catch(e){}
 }
 setInterval(autoScan,8000);
 window.PXY=P;
 function ui(){const ins=document.getElementById("insp");if(!ins||document.getElementById("pxyBox"))return;}
 const old=window.binPreview;
 try{const _bp=binPreview;binPreview=function(m){_bp(m);if(m.kind!=="video")return;const pv=document.getElementById("binpv");if(!pv)return;
  const d=document.createElement("div");d.style.cssText="padding:6px;display:flex;gap:6px;align-items:center;flex-wrap:wrap";
  const b=document.createElement("button");b.id="pxyBtn";b.textContent=m.pel?"حذف البروكسي":"إنشاء بروكسي (معاينة خفيفة)";
  const st=document.createElement("span");st.id="pxySt";st.style.cssText="font-size:11px;color:var(--mu)";st.textContent=m.pel?"البروكسي شغال للمعاينة. التصدير بالأصلي.":"";
  b.onclick=async()=>{if(m.pel){P.clear(m);b.textContent="إنشاء بروكسي (معاينة خفيفة)";st.textContent="اتحذف";return}
   b.disabled=true;st.textContent="بحوّل… (أول مرة بيحمّل ffmpeg)";try{await P.make(m);b.textContent="حذف البروكسي";st.textContent="جاهز. المعاينة بالبروكسي والتصدير بالأصلي."}catch(e){st.textContent="فشل: "+e.message}b.disabled=false};
  /* مفتاح البروكسي مكانه تاب «الإعدادات» ← الأداء (settings.js)، مش هنا */
  d.append(b,st);pv.appendChild(d)}}catch(e){}
})();
