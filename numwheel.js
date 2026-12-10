/* ==========================================================
   numwheel.js — كل إعداد رقمي في البرنامج: عجلة ماوس + خانة تكتب فيها الرقم
   الطريقة: بنلفّ أي input[type=range] بيتضاف للصفحة (بـMutationObserver، فبيشتغل
   مع كل أداة وكل لوحة خصائص من غير ما نلمس كودها):
     - عجلة الماوس فوق السلايدر بتزوّد/تنقّص بالخطوة (Shift ×١٠، Alt ÷١٠)
     - خانة رقم صغيرة جنبه بتعرض القيمة الحالية وبتقبل الكتابة والكتابة بأرقام عربية
     - أي تغيير من الخانة بيتبعت للسلايدر كـinput/change حقيقي، فكل المستمعين
       الموجودين بيشتغلوا زي ما هما.
   مفيش تغيير في ترتيب العناصر: الخانة بتتضاف جوه الأب بتاع السلايدر في آخره.
   ========================================================== */
(function(){
 if(window.NW)return;
 var ENH=new WeakSet();
 var AR="٠١٢٣٤٥٦٧٨٩";
 function toLatin(s){
  s=String(s==null?"":s);
  for(var i=0;i<10;i++)s=s.split(AR[i]).join(String(i));
  s=s.replace(/[٠-٩]/g,function(c){return String(AR.indexOf(c))});
  return s.replace(/[^0-9.\-+]/g,"");
 }
 function dec(v){
  var s=String(v);
  var i=s.indexOf(".");
  return i<0?0:(s.length-i-1);
 }
 function fmt(r,v){
  var st=parseFloat(r.step||"1");
  var d=st&&st<1?Math.min(4,dec(st)):0;
  var n=parseFloat(v);
  if(!isFinite(n))n=0;
  return d?n.toFixed(d):String(Math.round(n));
 }
 function fire(r){
  try{r.dispatchEvent(new Event("input",{bubbles:true}))}catch(e){}
  try{r.dispatchEvent(new Event("change",{bubbles:true}))}catch(e){}
 }
 function stepOf(r){
  var st=parseFloat(r.step||"1");
  if(!isFinite(st)||st<=0)st=1;
  return st;
 }
 function clampTo(r,v){
  var mn=r.min===""?-Infinity:parseFloat(r.min);
  var mx=r.max===""?Infinity:parseFloat(r.max);
  if(isFinite(mn)&&v<mn)v=mn;
  if(isFinite(mx)&&v>mx)v=mx;
  return v;
 }
 function nudge(r,dir,mult){
  var st=stepOf(r)*(mult||1);
  var cur=parseFloat(r.value);
  if(!isFinite(cur))cur=0;
  var v=clampTo(r,cur+st*dir);
  /* نعدّل بالخطوة الصح لو السلايدر مش مضبوط على شبكة الخطوات */
  v=clampTo(r,parseFloat(v.toFixed(6)));
  r.value=String(v);
  fire(r);
  sync(r);
  badgeSync(r);
 }
 function sync(r){
  var box=r._nwb;
  if(!box)return;
  if(document.activeElement!==box)box.value=fmt(r,r.value);
 }
 /* بادج القيمة اللي جنب العنوان (b.ds-slv) لازم يتحدّث مع العجلة/الخانة/السحب */
 function badgeFor(r){
  var par=r.parentElement;
  if(par&&par.querySelector){var b=par.querySelector(".ds-slv");if(b)return b}
  var n=r.previousElementSibling,guard=0;
  while(n&&guard++<3){
   if(n.classList&&n.classList.contains("ds-slv"))return n;
   var q=n.querySelector?n.querySelector(".ds-slv"):null;if(q)return q;
   n=n.previousElementSibling;
  }
  var pp=par&&par.previousElementSibling;
  if(pp&&pp.querySelector){var q2=pp.querySelector(".ds-slv");if(q2)return q2}
  return null;
 }
 function badgeSync(r){
  var b=badgeFor(r);if(!b)return;
  var txt=String(b.textContent||"").trim();
  var suf=/[%٪]$/.test(txt)?"%":"";
  var cur=parseFloat(toLatin(txt)),v=parseFloat(r.value);
  if(isFinite(cur)&&Math.abs(cur-v)<1e-9)return;
  b.textContent=fmt(r,r.value)+suf;
 }
 function enhance(r){
  if(!r||ENH.has(r))return;
  if(r.type!=="range")return;
  ENH.add(r);
  r.setAttribute("data-nw","1");
  /* عجلة الماوس */
  r.addEventListener("wheel",function(e){
   if(e.ctrlKey&&!e.shiftKey&&!e.altKey)return;   /* زوم الصفحة بCtrl يفضل زي ما هو */
   e.preventDefault();
   var mult=e.shiftKey?10:(e.altKey?.1:1);
   nudge(r,e.deltaY<0?1:-1,mult);
  },{passive:false});
  /* خانة الرقم */
  var host=r.parentElement;
  if(!host)return;
  var box=document.createElement("input");
  box.type="text";
  box.inputMode="decimal";
  box.className="nw-box";
  box.dir="ltr";
  box.value=fmt(r,r.value);
  box.title="اكتب الرقم أو لف العجلة على الشريط";
  box.setAttribute("data-nwbox","1");
  box.style.cssText="width:56px;flex:0 0 auto;margin:0 4px;vertical-align:middle;padding:2px 6px;border-radius:7px;border:1px solid #ffffff2e;background:#0f1424;color:#dfe9ff;font:700 11px CairoSB,sans-serif;text-align:center;direction:ltr";
  box.addEventListener("input",function(){
   var t=toLatin(box.value);
   if(t===""||t==="-"||t===".")return;
   var v=parseFloat(t);
   if(!isFinite(v))return;
   r.value=String(clampTo(r,v));
   fire(r);
  });
  box.addEventListener("change",function(){box.value=fmt(r,r.value)});
  box.addEventListener("blur",function(){box.value=fmt(r,r.value)});
  box.addEventListener("keydown",function(e){
   if(e.key==="ArrowUp"||e.key==="ArrowDown"){
    e.preventDefault();
    nudge(r,e.key==="ArrowUp"?1:-1,e.shiftKey?10:1);
   }else if(e.key==="Enter"){box.blur()}
   e.stopPropagation();
  });
  box.addEventListener("wheel",function(e){
   e.preventDefault();e.stopPropagation();
   nudge(r,e.deltaY<0?1:-1,e.shiftKey?10:(e.altKey?.1:1));
  },{passive:false});
  try{r.insertAdjacentElement("afterend",box)}catch(e){host.appendChild(box)}
  r._nwb=box;
  r.addEventListener("input",function(){sync(r);badgeSync(r)});
  sync(r);
 }
 function scan(root){
  if(!root||root.nodeType!==1&&root.nodeType!==9&&root.nodeType!==11)return;
  if(root.nodeType===1&&root.matches&&root.matches('input[type="range"]'))enhance(root);
  var list=root.querySelectorAll?root.querySelectorAll('input[type="range"]'):null;
  if(list)for(var i=0;i<list.length;i++)enhance(list[i]);
 }
 function count(){
  var all=document.querySelectorAll('input[type="range"]');
  var n=0;for(var i=0;i<all.length;i++)if(all[i].getAttribute("data-nw"))n++;
  return {ranges:all.length,enhanced:n};
 }
 window.NW={enhance:enhance,scan:scan,count:count,badgeSync:badgeSync};
 function boot(){
  scan(document.body);
  var mo=new MutationObserver(function(ms){
   for(var i=0;i<ms.length;i++){
    var m=ms[i];
    for(var j=0;j<m.addedNodes.length;j++)scan(m.addedNodes[j]);
   }
  });
  mo.observe(document.body,{childList:true,subtree:true});
 }
 if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",boot);else boot();
})();
