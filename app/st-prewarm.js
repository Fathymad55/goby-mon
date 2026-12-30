/* ==========================================================
   st-prewarm.js — تسخين مسبق لمجسمات 3D في وقت مفيش تفاعل
   الهدف: فتح «شخصيات 3D» ما يفكّش ملف 2.5 ميجا على الـmain thread
   وقت ما المستخدم يدوس. بنحمّل three.js + GLTFLoader + نفكّ المجسم
   الافتراضي بعد فتح التطبيق، والنتيجة بتتحفظ في window.__GLB_CACHE.
   ========================================================== */
(function(){
 if(window.__prewarmStarted)return;window.__prewarmStarted=1;
 window.__prewarmBoot=run; /* محور الأداء: البوابة بتستدعيه عند فتح تاب 3D بدل التحميل بدري */
 /* محور الأداء: البوابة بتمنع التسخين التلقائي بس، التعريفات بتفضل جاهزة عشان __prewarmBoot يشتغل عند الطلب */
 var __perfGate=!!(window.PERF&&window.PERF.prewarmOK&&!window.PERF.prewarmOK());
 const MODELS={man:"vendor/models/adult_man.glb",woman:"vendor/models/woman_slim_cast.glb",teen:"vendor/models/teen_lite.glb"};
 window.__GLB_CACHE=window.__GLB_CACHE||{};
 function script(src){return new Promise(ok=>{if(document.querySelector('script[src="'+src+'"]'))return ok(true);
  const s=document.createElement("script");s.src=src;s.onload=()=>ok(true);s.onerror=()=>ok(false);document.head.appendChild(s)})}
 function idle(fn,to){if(window.requestIdleCallback)return requestIdleCallback(fn,{timeout:to||5000});return setTimeout(fn,to||4000)}
 async function run(){
  const okT=await script("vendor/three/three.min.js");if(!okT||!window.THREE)return;
  const okG=await script("vendor/three/GLTFLoader.js");if(!okG||!THREE.GLTFLoader)return;
  const L=new THREE.GLTFLoader();
  for(const f of [MODELS.man,MODELS.woman,MODELS.teen]){
   if(window.__GLB_CACHE[f])continue;
   await new Promise(res=>{try{L.load(f,g=>{window.__GLB_CACHE[f]=g;res()},undefined,()=>res())}catch(e){res()}});
   await new Promise(r=>idle(r,2000));
  }
  try{if(window.__char3dWarmBuild){window.__char3dWarmBuild();window.__char3dWarmed=1}}catch(e){}
  window.__prewarmDone=1;
 }
 /* مش بنسخّن على شبكة موبايل مقنّنة أو لما المستخدم موفّر بيانات: 7 ميجا مجسمات مش مستاهلة
    تتحمّل قبل ما يحتاجها — نفس سياسة ffmpeg في app.js. التسخين بيحصل أول ما يفتح الشخصيات. */
 function metered(){try{const c=navigator.connection||{};return !!c.saveData||/(^|-)2g|(^|-)3g/.test(String(c.effectiveType||''))}catch(e){return false}}
 if(!__perfGate)setTimeout(()=>{if(metered())return;idle(()=>{try{run()}catch(e){}},6000)},2500);
})();
