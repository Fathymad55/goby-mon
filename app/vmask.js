/* vmask.js — عزل الشخص في الفيديو (ذكي، MediaPipe Selfie Segmenter محلي): بيحلل الكليب كل N ثانية على دقة منخفضة (proxy)
   ويخزّن قناع ثقة 0..255 لكل عينة، وأثناء المعاينة والتصدير بيعمل دمج زمني بين أقرب قناعين ويطبّقه كألفا ناعم على إطار الفيديو
   بدقته الأصلية (حد أقصى 1280). الكروما كي موجود أصلا في خصائص الكليب (P.key) ويشتغل بعد العزل. */
(function(){
 const VM={};let segP=null;
 const MPB=(window.MP_BASE||"./vendor/mp/");
 const AW=384;
 /* النموذج بيجي من mpLoad (mp.js) اللي بيجرّب مسارين للـwasm: ./vendor/mp و ./vendor/mp/wasm.
    قبل كده هنا كان بنا يبني الـFilesetResolver من MPB+"wasm" بس — والفولدر ده مش موجود في
    الشحنة الحالية (الملفات في vendor/mp مباشرة)، فالتحليل كان بيفشل دايمًا برسالة "undefined". */
 async function getSeg(){if(segP)return segP;
  segP=(async()=>{const r=await mpLoad();return r.seg})()
   .catch(e=>{segP=null;throw new Error("تعذر تحميل نموذج العزل: "+((e&&(e.message||e.type))||e||"خطأ غير معروف"))});return segP}
 const srcT=(c,lt)=>{const sp=c.p.speed||1;return c.p.rev?(c.p.in||0)+Math.max(0,c.dur-lt)*sp:lt*sp+(c.p.in||0)};
 async function seek(v,t){if(Math.abs(v.currentTime-t)<.001)return;await new Promise(r=>{let d=false;const f=()=>{if(!d){d=true;v.removeEventListener("seeked",f);r()}};v.addEventListener("seeked",f);v.currentTime=t;setTimeout(f,2000)})}
 async function analyze(c,o){o=o||{};
  if(!c||c.type!=="media"||!c.el)throw new Error("اختار كليب فيديو أو صورة");
  const seg=await getSeg(),isV=c.el.tagName==="VIDEO",step=o.step||.1;
  const W0=isV?c.el.videoWidth:(c.el.naturalWidth||c.el.width),H0=isV?c.el.videoHeight:(c.el.naturalHeight||c.el.height);
  if(!W0||!H0)throw new Error("الكليب مش جاهز");
  const w=Math.min(AW,W0),h=Math.max(2,Math.round(w*H0/W0)),cv=document.createElement("canvas");cv.width=w;cv.height=h;const g=cv.getContext("2d",{willReadFrequently:true});
  let v=null;if(isV){v=document.createElement("video");v.muted=true;v.playsInline=true;v.preload="auto";v.src=c.el.src;
   await new Promise((ok,no)=>{v.onloadeddata=ok;v.onerror=()=>no(new Error("تعذر فتح الفيديو للتحليل"));setTimeout(()=>no(new Error("مهلة فتح الفيديو")),15000)})}
  const n=isV?Math.max(1,Math.floor(c.dur/step)+1):1,masks=[],t0=performance.now();
  for(let i=0;i<n;i++){const lt=Math.min(c.dur,i*step);
   if(isV)await seek(v,Math.min(Math.max(0,(v.duration||1e9)-.05),srcT(c,lt)));
   g.drawImage(isV?v:c.el,0,0,w,h);
   const res=seg.segment(cv),cm=res.confidenceMasks&&res.confidenceMasks[0];
   if(!cm){res.close&&res.close();throw new Error("النموذج ما رجّعش قناع")}
   const f=cm.getAsFloat32Array(),u=new Uint8Array(f.length);for(let k=0;k<f.length;k++){const x=f[k];u[k]=x<=0?0:x>=1?255:Math.round(x*255)}
   masks.push(u);res.close&&res.close();
   if(o.onp&&(i%3===0||i===n-1)){o.onp(i+1,n);await new Promise(r=>setTimeout(r,0))}}
  const sec=(performance.now()-t0)/1000;
  VM[c.id]={step,w,h,n,masks,sec,fps:n/sec};
  const p=c.vm=Object.assign({on:true,inv:false,lo:.3,hi:.7,feather:0,step},c.vm||{});p.on=true;p.n=n;p.sec=+sec.toFixed(2);
  return {n,sec,fps:n/sec,w,h}}
 // ---- رسم ----
 const AC=document.createElement("canvas"),MC=document.createElement("canvas"),last={};
 function alphaFor(c,lt,src){src=src||c;const d=VM[src.id],p=src.vm;if(!d)return null;
  const u=Math.max(0,Math.min(d.n-1,lt/d.step)),i0=Math.floor(u),i1=Math.min(d.n-1,i0+1),f=u-i0,key=[src.id,i0,i1,Math.round(f*20),p.lo,p.hi].join("|");
  if(last.key===key)return AC;
  if(AC.width!==d.w||AC.height!==d.h){AC.width=d.w;AC.height=d.h}
  const x=AC.getContext("2d"),img=x.createImageData(d.w,d.h),o=img.data,A=d.masks[i0],B=d.masks[i1],lo=p.lo,hi=Math.max(lo+.01,p.hi);
  for(let k=0;k<A.length;k++){const cf=(A[k]*(1-f)+B[k]*f)/255;let a=(cf-lo)/(hi-lo);a=a<=0?0:a>=1?1:a*a*(3-2*a);o[k*4]=255;o[k*4+1]=255;o[k*4+2]=255;o[k*4+3]=Math.round(a*255)}
  x.putImageData(img,0,0);last.key=key;return AC}
 function wrap(){if(typeof drawClipMB!=="function"||drawClipMB.__vm)return;const orig=drawClipMB;
  drawClipMB=function(ctx,c,t,w,h){
   const p=c.vm;if(!p||!p.on||c.type!=="media"||!c.el||!VM[c.id])return orig(ctx,c,t,w,h);
   const el=c.el,isV=el.tagName==="VIDEO",lt=t-c.start;
   const iw=isV?el.videoWidth:(el.naturalWidth||el.width),ih=isV?el.videoHeight:(el.naturalHeight||el.height);
   if(!iw||!ih)return orig(ctx,c,t,w,h);
   if(isV)try{syncVideo(el,c,lt)}catch(e){}
   const k=Math.min(1,1280/Math.max(iw,ih)),mw=Math.round(iw*k),mh=Math.round(ih*k);
   if(MC.width!==mw||MC.height!==mh){MC.width=mw;MC.height=mh}
   const g=MC.getContext("2d");g.setTransform(1,0,0,1,0,0);g.globalCompositeOperation="source-over";g.filter="none";g.globalAlpha=1;g.clearRect(0,0,mw,mh);
   try{g.drawImage(el,0,0,mw,mh)}catch(e){return orig(ctx,c,t,w,h)}
   const A=alphaFor(c,lt);
   if(A){g.globalCompositeOperation=p.inv?"destination-out":"destination-in";g.imageSmoothingEnabled=true;g.imageSmoothingQuality="high";
    if(p.feather>0)g.filter="blur("+(p.feather*mw/100).toFixed(1)+"px)";g.drawImage(A,0,0,mw,mh);g.filter="none";g.globalCompositeOperation="source-over"}
   c.el=MC;try{return orig(ctx,c,t,w,h)}finally{c.el=el}};
  drawClipMB.__vm=1;window.drawClipMB=drawClipMB}
 // ---- واجهة ----
 function ui(){if(typeof insp!=="function"||insp.__vm)return;(window.INSP_AFTER=window.INSP_AFTER||[]).push(function(){const c=sel();if(!c||c.type!=="media"||!c.el||(S.msel||[]).length>1)return;const el=$("#insp");if(!el)return;
   const p=c.vm,has=!!(p&&VM[c.id]),isV=c.el.tagName==="VIDEO";
   const sl=(k,lab,mn,mx,st,v)=>`<label class="ds-lab">${lab} <b class="ds-slv" id="vmv_${k}">${(+v).toFixed(2)}</b></label><input type="range" data-vm="${k}" min="${mn}" max="${mx}" step="${st}" value="${v}">`;
   const body=`<p class="ds-note" style="margin-top:0">عزل الشخص بنموذج محلي على دقة منخفضة (${AW}px) وبعدها بيتطبق كألفا ناعم على الدقة الأصلية، في المعاينة والتصدير.${isV?"":" (صورة: قناع واحد)"}</p>
    ${isV?`<label class="ds-lab">كثافة التحليل</label><select class="ds-in" id="vmStep"><option value=".2" ${(p&&p.step)===.2?"selected":""}>كل 0.2 ث (أسرع)</option><option value=".1" ${!p||p.step===.1||!p.step?"selected":""}>كل 0.1 ث</option><option value=".05" ${(p&&p.step)===.05?"selected":""}>كل 0.05 ث (أدق)</option></select>`:""}
    <div class="ds-acts"><button class="ds-btn" id="vmGo">${has?"إعادة التحليل":"تحليل وعزل الشخص"}</button>${has?`<button class="ds-btn" id="vmOff">${p.on?"إيقاف العزل":"تشغيل العزل"}</button><button class="ds-btn" id="vmDel">حذف</button>`:""}</div>
    <p class="ds-note" id="vmSt">${has?"محسوب: "+VM[c.id].n+" قناع في "+VM[c.id].sec.toFixed(1)+" ث ("+VM[c.id].fps.toFixed(1)+" عينة/ث)":(p&&p.n?"الأقنعة المحفوظة مش في الذاكرة بعد إعادة التحميل: اعمل تحليل تاني.":"")}</p>
    ${has?sl("lo","بداية الحافة",0,1,.01,p.lo)+sl("hi","نهاية الحافة",0,1,.01,p.hi)+sl("feather","ريشة (نعومة)",0,3,.1,p.feather)+`<label class="ds-lab"><input type="checkbox" id="vmInv" ${p.inv?"checked":""}> عكس (إزالة الشخص وإبقاء الخلفية)</label>`:""}`;
   el.insertAdjacentHTML("beforeend",DS.card({title:"عزل الشخص (ذكي)",badge:"PRO",body}));
   const rd=()=>{insp();req()};
   $("#vmGo").onclick=async()=>{const b=$("#vmGo"),st=$("#vmSt");b.disabled=true;try{snap();st.textContent="تحميل النموذج…";
     const st0=$("#vmStep");const r=await analyze(c,{step:st0?+st0.value:.1,onp:(i,n)=>{st.textContent="تحليل "+i+" / "+n}});
     toast("اتحلل "+r.n+" قناع بسرعة "+r.fps.toFixed(1)+" عينة/ث")}catch(e){toast("فشل العزل: "+e.message)}rd()};
   if(has){$("#vmOff").onclick=()=>{snap();p.on=!p.on;rd()};$("#vmDel").onclick=()=>{snap();delete VM[c.id];c.vm=null;rd()};
    el.querySelectorAll("[data-vm]").forEach(i=>{i.oninput=()=>{p[i.dataset.vm]=+i.value;$("#vmv_"+i.dataset.vm).textContent=(+i.value).toFixed(2);req()};i.onchange=()=>snap()});
    $("#vmInv").onchange=e=>{snap();p.inv=e.target.checked;req()}}});
  insp.__vm=1;window.insp=insp}
 // ---- حفظ القناع مع المشروع (PNG في قناة الألفا، فالحجم يفضل صغير) ----
 function dumpOne(d){
  if(!d||!d.masks||!d.masks.length)return null;
  const c2=document.createElement("canvas");c2.width=d.w;c2.height=d.h;
  const x=c2.getContext("2d");const img=x.createImageData(d.w,d.h);
  const out=[];
  for(const m of d.masks){
   for(let i=0;i<m.length;i++){const o=i*4;img.data[o]=255;img.data[o+1]=255;img.data[o+2]=255;img.data[o+3]=m[i]}
   x.putImageData(img,0,0);
   out.push(c2.toDataURL("image/png"));
  }
  return {step:d.step,w:d.w,h:d.h,n:d.n,sec:d.sec,masks:out};
 }
 function dumpAll(){
  const o={};
  for(const id in VM){try{const d=dumpOne(VM[id]);if(d)o[id]=d}catch(e){}}
  return Object.keys(o).length?o:null;
 }
 async function loadAll(obj){
  if(!obj)return 0;let n=0;
  for(const id in obj){
   const d=obj[id];if(!d||!d.masks||!d.masks.length)continue;
   const masks=[];
   for(const u of d.masks){
    const im=new Image();im.src=u;
    try{await im.decode()}catch(e){continue}
    const c2=document.createElement("canvas");c2.width=d.w;c2.height=d.h;
    const x=c2.getContext("2d",{willReadFrequently:true});x.drawImage(im,0,0,d.w,d.h);
    const px=x.getImageData(0,0,d.w,d.h).data;
    const m=new Uint8Array(d.w*d.h);
    for(let i=0;i<m.length;i++)m[i]=px[i*4+3];
    masks.push(m);
   }
   if(masks.length){VM[id]={step:d.step,w:d.w,h:d.h,n:masks.length,masks,sec:d.sec||0};n++}
  }
  return n;
 }
 window.VMASK={analyze,VM,wrap,ui,getSeg,dumpAll,loadAll,dumpOne};
 try{wrap();ui();addEventListener("load",()=>{try{MODS.register("vmask",{label:"عزل الشخص بالفيديو"})}catch(e){console.error("vmask reg",e)}})}catch(e){console.error("vmask",e)}
})();
