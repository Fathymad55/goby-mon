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
 const visible=()=>{try{return document.visibilityState==="visible"}catch(e){return true}};
 let lastTick=Date.now(),dirty=false;
 function save(){if(!dirty)return;try{localStorage.setItem(K,JSON.stringify(D));dirty=false}catch(e){}}
 function flush(){
  const now=Date.now();let dt=(now-lastTick)/1000;lastTick=now;
  if(!isFinite(dt)||dt<0||dt>120)dt=0;      /* الجهاز نايم أو الصفحة متجمدة: مش بنحسبها */
  if(!visible()||!dt)return save();
  D.total+=dt;const id=curId();D.proj[id]=(D.proj[id]||0)+dt;D.last=now;dirty=true;save();
 }
 setInterval(()=>{try{flush()}catch(e){}},30000);
 addEventListener("visibilitychange",()=>{if(document.hidden)flush();else lastTick=Date.now()});
 addEventListener("pagehide",flush);addEventListener("beforeunload",flush);
 function fmt(s){s=Math.max(0,Math.round(s));const h=Math.floor(s/3600),m=Math.floor(s%3600/60);
  return h?(h+" س "+m+" د"):(m+" د")}
 function line(){const id=curId();return "ساعات العمل — المشروع ده: "+fmt(D.proj[id]||0)+" • التطبيق كله: "+fmt(D.total)}
 function attach(){
  const pan=document.getElementById("psPanel");if(!pan)return;
  let d=pan.querySelector("#wlLine");
  if(d){d.textContent=line();return}
  d=document.createElement("div");d.id="wlLine";
  d.style.cssText="margin:6px 0;padding:6px 9px;border-radius:9px;background:#ffffff12;border:1px solid #ffffff22;color:#cfe4ff;font-size:12px;direction:rtl";
  d.textContent=line();
  const card=pan.querySelector(".ds-card");(card||pan).appendChild(d);
 }
 setInterval(()=>{try{attach()}catch(e){}},1500);
 window.WORKLOG={get:()=>({total:D.total,proj:Object.assign({},D.proj)}),fmt,line,flush,attach};
})();
