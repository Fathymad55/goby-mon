/* proxy.js — ميديا بروكسي: نسخة فيديو خفيفة (عرض 480) للمعاينة بس، عن طريق ffmpeg.wasm. التصدير بيستخدم الأصلي دايما. */
(function(){
 const P={on:true,busy:0};
 P.use=c=>{if(!P.on||window.__EXPORTING||!c.el||c.el.tagName!=="VIDEO")return null;const m=(S.media||[]).find(x=>x.el===c.el);return m&&m.pel&&m.pel.videoWidth?m.pel:null};
 P.make=async m=>{if(!m||m.kind!=="video"||!m.file||!window.FFIMP)throw new Error("مفيش ملف أصلي");
  P.busy++;try{const u=await FFIMP.transcode(m.file,{maxW:480});const v=document.createElement("video");v.src=u;v.playsInline=true;v.muted=true;v.preload="auto";
   await new Promise((ok,no)=>{v.onloadeddata=ok;v.onerror=()=>no(new Error("proxy load"));setTimeout(()=>no(new Error("timeout")),30000)});m.pel=v;req();return v}finally{P.busy--}};
 P.clear=m=>{if(m&&m.pel){try{URL.revokeObjectURL(m.pel.src)}catch(e){}delete m.pel;req()}};
 window.PXY=P;
 function ui(){const ins=document.getElementById("insp");if(!ins||document.getElementById("pxyBox"))return;}
 const old=window.binPreview;
 try{const _bp=binPreview;binPreview=function(m){_bp(m);if(m.kind!=="video")return;const pv=document.getElementById("binpv");if(!pv)return;
  const d=document.createElement("div");d.style.cssText="padding:6px;display:flex;gap:6px;align-items:center;flex-wrap:wrap";
  const b=document.createElement("button");b.id="pxyBtn";b.textContent=m.pel?"حذف البروكسي":"إنشاء بروكسي (معاينة خفيفة)";
  const st=document.createElement("span");st.id="pxySt";st.style.cssText="font-size:11px;color:var(--mu)";st.textContent=m.pel?"البروكسي شغال للمعاينة. التصدير بالأصلي.":"";
  b.onclick=async()=>{if(m.pel){P.clear(m);b.textContent="إنشاء بروكسي (معاينة خفيفة)";st.textContent="اتحذف";return}
   b.disabled=true;st.textContent="بحوّل… (أول مرة بيحمّل ffmpeg)";try{await P.make(m);b.textContent="حذف البروكسي";st.textContent="جاهز. المعاينة بالبروكسي والتصدير بالأصلي."}catch(e){st.textContent="فشل: "+e.message}b.disabled=false};
  d.append(b,st);pv.appendChild(d)}}catch(e){}
})();
