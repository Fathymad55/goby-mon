/* Goby mon — صندوق بيانات المشروع + زر تشغيل أخضر + شريط تمرير أخضر للمعاينة.
   خفيف: قراءة S فقط، وبيكتب في الـDOM لما القيمة تتغير. */
(function(){
 if(window.__PINFO)return;window.__PINFO=1;
 const st=document.createElement("style");
 st.textContent=`
#lanes .lane{contain:layout style;content-visibility:auto;contain-intrinsic-size:auto 44px}
#pinfo{margin:8px 10px 4px;padding:8px 10px;border:1px solid var(--ln,#2a2f3a);border-radius:10px;background:rgba(255,255,255,.03);font-size:12px}
#pinfo b{display:block;margin-bottom:6px;font-size:12px}
#pinfo .r{display:flex;justify-content:space-between;gap:8px;padding:2px 0}
#pinfo .r span:first-child{color:var(--mu,#8b93a7)}
#pinfo .r span:last-child{direction:ltr;font-variant-numeric:tabular-nums;font-weight:700}
#ctl #play,#ctl #play:hover,#ctl #play:active{background:#22c55e!important;background-image:none!important;outline:0!important;color:#06220f!important;border:0!important;border-radius:50%!important;width:38px!important;height:38px!important;min-width:38px;padding:0!important;display:inline-flex;align-items:center;justify-content:center;box-shadow:0 2px 10px #22c55e55}
#ctl #play:hover{background:#34d874!important}
#ctl #play>*{display:none!important}#ctl #play::after{content:'\\25B6';font-size:17px;line-height:1;margin-inline-start:2px;color:#06220f}#ctl #play.pl::after{content:'\\275A\\275A';font-size:13px;letter-spacing:1px;margin:0}
#pvScrub{flex:1 1 120px;min-width:90px;max-width:100%;accent-color:#22c55e;height:8px;cursor:pointer;direction:rtl}
#pvScrub::-webkit-slider-runnable-track{height:8px;border-radius:4px;background:linear-gradient(270deg,#22c55e var(--p,0%),#2b3140 var(--p,0%))}
#pvScrub::-webkit-slider-thumb{-webkit-appearance:none;width:16px;height:16px;border-radius:50%;background:#22c55e;margin-top:-4px;border:2px solid #fff}
`;
 document.head.appendChild(st);
 const $=s=>document.querySelector(s);
 const tc=s=>{s=Math.max(0,+s||0);const m=Math.floor(s/60),x=s-m*60;return String(m).padStart(2,"0")+":"+x.toFixed(2).padStart(5,"0")};
 function mount(){
  const insp=$("#insp"),ctl=$("#ctl");
  if(!insp||!ctl||typeof S==="undefined")return setTimeout(mount,400);
  if(!$("#pinfo")){
   const b=document.createElement("div");b.id="pinfo";
   b.innerHTML='<div class="inspTop"><span class="t">الخصائص</span><span class="k">بيانات المشروع</span></div><div class="projBlk"><div><label>الكادر</label><b id="piSz"></b></div><div><label>المعدل</label><b id="piFps"></b></div><div><label>المدة</label><b id="piDur"></b></div></div>';
   /* ترتيب واحد ثابت للهيدر: شريط التابات (#rightTabs) الأول، وبعده #pinfo.
      قبل كده كان الكود بيفرض إن #pinfo هو firstChild، وui16 بيفرض إن #rightTabs هو
      firstChild — فالاتنين كانوا بيفضلوا يزقّوا بعض ~٢٠٠ حركة/ثانية على مشروع واقف،
      وكل حركة كانت بتفجّر settle() كامل (قياس layout + إعادة ستايل) كل فريم. */
   /* لما فيه عنصر محدد، خصائصه هي المهمة: بلوك المشروع ينزل تحت خصائص العنصر.
      من غير تحديد (أو مع تحديد متعدد) بيفضل فوق زي ما كان. */
   const hasSel=()=>{try{return !!(window.S&&window.S.sel!=null)}catch(e){return false}};
   const place=()=>{const x=$("#pinfo")||b,t=document.getElementById("rightTabs");
    if(hasSel()){
     if(x.parentElement!==insp||insp.lastElementChild!==x)insp.appendChild(x);
     return}
    if(t&&t.parentElement===insp){if(x.parentElement!==insp||x.previousElementSibling!==t)insp.insertBefore(x,t.nextSibling)}
    else if(x.parentElement!==insp||insp.firstElementChild!==x)insp.prepend(x)};
   place();
   new MutationObserver(place).observe(insp,{childList:true});
  }
  if(!$("#pvScrub")){
   const r=document.createElement("input");r.type="range";r.id="pvScrub";r.min=0;r.max=1000;r.step=1;r.value=0;r.title="شريط التشغيل";
   const sp=ctl.querySelector('span[style*="flex:1"]');ctl.insertBefore(r,sp||null);
   let drag=0;
   r.addEventListener("pointerdown",()=>{drag=1});r.addEventListener("pointerup",()=>{drag=0});
   r.addEventListener("input",()=>{try{seek(S.dur*r.value/1000)}catch(e){}});
   r._drag=()=>drag;
  }
  let last="";
  (function loop(){
   try{
    const pb=$("#play");if(pb)pb.classList.toggle("pl",!!S.playing);
    /* معدل الإطارات اللي بيتعرض في «بيانات المشروع» لازم يكون نفس اللي بيتصدّر بيه.
       الشريط القديم فيه #fpsSel والواجهة الحالية فيها #pjFps، وكان الكود بيقرا الأول بس
       فبيفتكر إن كل مشروع 30fps حتى لو المشروع محفوظ على 25. */
    const f=$("#fpsSel")||$("#pjFps"),fps=(typeof FPS==="function")?String(FPS()):(f?f.value:"30");
    const k=S.w+"|"+S.h+"|"+fps+"|"+S.dur+"|"+Math.round(S.t*30);
    if(k!==last){
     last=k;
     $("#piSz").textContent=S.w+" × "+S.h;$("#piFps").textContent=fps+" fps";try{$("#piFps").setAttribute("data-i18n-skip","1")}catch(e){}$("#piDur").textContent=tc(S.dur);
     const r=$("#pvScrub");
     if(r&&!(r._drag&&r._drag())){const v=S.dur>0?Math.round(S.t/S.dur*1000):0;r.value=v;r.style.setProperty("--p",(v/10)+"%")}
    }
   }catch(e){}
   requestAnimationFrame(loop);
  })();
 }
 if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",mount);else mount();
})();
