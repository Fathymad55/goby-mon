/* ==========================================================
   worklog.js — عداد ساعات العمل: لكل مشروع لوحده + إجمالي التطبيق.
   خفيف جدًا: عداد كل ٣٠ ثانية + حفظ عند تصغير الصفحة أو قفلها.
   مفيش أي شغل جوه حلقة الرسم (draw/req) ولا أي حساب لكل فريم.
   ========================================================== */
(function(){
 const K="goby.worklog";
 function load(){try{const j=JSON.parse(localStorage.getItem(K)||"{}");
  return {total:+(j.total||0),proj:j.proj||{},last:+(j.last||0)}}catch(e){return {total:0,proj:{},last:0}}}
 const D=load();
 const curId=()=>{try{return (window.PS&&PS.cur&&PS.cur.id)||"unnamed"}catch(e){return "unnamed"}};
 /* بيعد بس وهو شغال: النافذة مفتوحة وفيه تركيز، وفيه حركة فعلية. أول ما تصغّر أو تقفل أو تسيبه من غير حركة بيوقف. */
 const IDLE_S=180;   /* ٣ دقايق من غير أي إدخال = وقف العدّ */
 let lastInput=Date.now();
 ["mousemove","pointerdown","mousedown","keydown","wheel","touchstart","input"].forEach(ev=>
  addEventListener(ev,()=>{lastInput=Date.now()},{passive:true,capture:true}));
 const focused=()=>{try{return document.visibilityState==="visible"&&(document.hasFocus?document.hasFocus():true)}catch(e){return true}};
 const active=()=>focused()&&((Date.now()-lastInput)/1000<IDLE_S);
 let lastTick=Date.now(),dirty=false;
 function save(){if(!dirty)return;try{localStorage.setItem(K,JSON.stringify(D));dirty=false}catch(e){}}
 function flush(){
  const now=Date.now();let dt=(now-lastTick)/1000;lastTick=now;
  if(!isFinite(dt)||dt<0||dt>120)dt=0;      /* الجهاز نايم أو الصفحة متجمدة: مش بنحسبها */
  if(!active()||!dt)return save();
  D.total+=dt;const id=curId();D.proj[id]=(D.proj[id]||0)+dt;D.last=now;dirty=true;save();
 }
 setInterval(()=>{try{flush()}catch(e){}},30000);
 addEventListener("visibilitychange",()=>{if(document.hidden)flush();else lastTick=Date.now()});
 addEventListener("blur",flush);addEventListener("focus",()=>{lastTick=Date.now();lastInput=Date.now()});
 addEventListener("pagehide",flush);addEventListener("beforeunload",flush);
 function fmt(s){s=Math.max(0,Math.round(s));const h=Math.floor(s/3600),m=Math.floor(s%3600/60);
  return h?(h+" س "+m+" د"):(m+" د")}
 function line(){const id=curId();return "ساعات العمل — المشروع ده: "+fmt(D.proj[id]||0)+" • التطبيق كله: "+fmt(D.total)}
 function shortLine(){const id=curId();return "ساعات العمل: "+fmt(D.proj[id]||0)+" • إجمالي التطبيق: "+fmt(D.total)}
 /* الظهور الوحيد: وقت الرندر (شريط تقدم التصدير) + جوه الإعدادات. مفيش أي حاجة في واجهة المونتاج */
 function attach(){
  const pan=document.getElementById("setPanel");if(!pan||!pan.classList.contains("on"))return;
  let d=pan.querySelector("#wlSet");
  if(d){d.textContent=shortLine();return}
  d=document.createElement("div");d.id="wlSet";
  d.style.cssText="position:absolute;inset-inline-start:12px;bottom:10px;padding:6px 10px;border-radius:9px;background:#ffffff10;border:1px solid #ffffff20;color:#cfe4ff;font-size:12px;direction:rtl;pointer-events:none";
  d.textContent=shortLine();
  const cs=getComputedStyle(pan);if(cs.position==="static")pan.style.position="relative";
  pan.appendChild(d);
 }
 /* شريط تقدم الرندر: بياخد نفس نص التقدم ويضاف عليه الساعات والدقايق */
 function wrapProg(){
  if(!window.expProg||window.expProg.__wl)return;
  const _ep=window.expProg;
  const f=function(t){try{if(typeof t==="string"&&t.indexOf("ساعات العمل")<0)t=t+"  •  "+shortLine()}catch(e){}return _ep.apply(this,arguments)};
  f.__wl=1;window.expProg=f;
 }
 setInterval(()=>{try{attach();wrapProg()}catch(e){}},1500);
 window.WORKLOG={get:()=>({total:D.total,proj:Object.assign({},D.proj)}),fmt,line,shortLine,flush,attach,wrapProg,idleSecs:IDLE_S,active,lastInputAt:()=>lastInput};
})();
