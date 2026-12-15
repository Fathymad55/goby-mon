/* ==========================================================
   numwheel.js — كل إعداد رقمي في البرنامج: عجلة ماوس + خانة تكتب فيها الرقم
   بجانب الحقول الرقمية عجلة للسحب بالماوس أو اللمس. السلايدر له كمان خانة
   رقمية، أما حقل الرقم الموجود فبيفضل زي ما هو. نفس المدى والخطوات في الاتنين.
   ========================================================== */
(function(){
 if(window.NW)return;
 var ENH=new WeakSet();
 var AR="٠١٢٣٤٥٦٧٨٩";
 function toLatin(s){
  s=String(s==null?"":s);
  for(var i=0;i<10;i++)s=s.split(AR[i]).join(String(i));
  s=s.replace(/[٠-٩]/g,function(c){return String(AR.indexOf(c))});
  return s.replace(/٫/g,".").replace(/[^0-9.\-+]/g,"");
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
 function setValue(r,v){
  const mn=r.min===""?NaN:Number(r.min),base=Number.isFinite(mn)?mn:0,st=stepOf(r);
  if(r.step!=="any")v=base+st*Math.round((v-base)/st);
  r.value=String(clampTo(r,+v.toFixed(8)));
 }
 function nudge(r,dir,mult){
  const cur=Number(r.value)||0;
  setValue(r,cur+stepOf(r)*dir*(mult||1));fire(r);sync(r);badgeSync(r);
 }
 function addDial(r){
  const d=document.createElement('button');d.type='button';d.className='nw-dial';
  const title=r.getAttribute('aria-label')||r.title||r.labels?.[0]?.textContent.trim()||r.previousElementSibling?.closest('label')?.textContent.trim();
  d.title='لف بالسحب يمين أو شمال';
  d.setAttribute('aria-label',title?'عجلة '+title:'تغيير القيمة بالسحب');
  d.innerHTML='<span aria-hidden="true">◔</span>';
  d.style.cssText='display:inline-grid;place-items:center;width:22px;height:22px;min-width:22px;flex:0 0 22px;margin:0 3px;padding:0;border:1px solid #ffffff40;border-radius:50%;background:#131d31;color:#b4d9ff;vertical-align:middle;cursor:ew-resize;touch-action:none;user-select:none';
  let active=null;
  d.onpointerdown=e=>{if(r.disabled||r.readOnly||!e.isPrimary||e.button!==0)return;e.preventDefault();e.stopPropagation();d.focus({preventScroll:true});
   active={id:e.pointerId,x:e.clientX,y:e.clientY,v:Number(r.value)||0,steps:0};d.setPointerCapture(e.pointerId)};
  d.onpointermove=e=>{if(!active||active.id!==e.pointerId)return;
   const dx=e.clientX-active.x,dy=active.y-e.clientY;
   const steps=Math.trunc((Math.abs(dx)>=Math.abs(dy)?dx:dy)/5)*(e.shiftKey?10:1);
   if(steps===active.steps)return;active.steps=steps;
   const prev=r.value;setValue(r,active.v+steps*stepOf(r));if(prev===r.value)return;
   active.changed=true;d.firstElementChild.style.transform='rotate('+((steps*12)%360)+'deg)';
   r.dispatchEvent(new Event('input',{bubbles:true}));sync(r);badgeSync(r);
  };
  const end=e=>{if(active?.id!==e.pointerId)return;const changed=active.changed;active=null;
   if(changed)r.dispatchEvent(new Event('change',{bubbles:true}));};
  d.onpointerup=d.onpointercancel=d.onlostpointercapture=end;
  d.onkeydown=e=>{if(r.disabled||r.readOnly||!['ArrowLeft','ArrowRight','ArrowUp','ArrowDown'].includes(e.key))return;
   e.preventDefault();e.stopPropagation();nudge(r,e.key==='ArrowRight'||e.key==='ArrowUp'?1:-1,e.shiftKey?10:1)};
  r.insertAdjacentElement('afterend',d);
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
  if(suf&&Number(r.max)<=1){const pct=Math.round(100*v)+suf;if(txt!==pct)b.textContent=pct;return;}
  if(isFinite(cur)&&Math.abs(cur-v)<1e-9)return;
  b.textContent=fmt(r,r.value)+suf;
 }
 function enhance(r){
  if(!r||ENH.has(r))return;
  if(r.type!=="range"&&r.type!=="number")return;
  ENH.add(r);
  r.setAttribute("data-nw","1");
  addDial(r);
  /* عجلة الماوس */
  r.addEventListener("wheel",function(e){
   if(r.disabled||r.readOnly||e.ctrlKey&&!e.shiftKey&&!e.altKey)return;   /* زوم الصفحة بCtrl يفضل زي ما هو */
   e.preventDefault();
   var mult=e.shiftKey?10:(e.altKey?.1:1);
   nudge(r,e.deltaY<0?1:-1,mult);
  },{passive:false});
  if(r.type==='number'){
   r.addEventListener('change',()=>{if(r.value!==''&&Number.isFinite(Number(r.value)))setValue(r,Number(r.value))},true);
   return;
  }
  /* خانة الرقم */
  var host=r.parentElement;
  if(!host)return;
  if(r.style.width==="100%"&&!r.style.maxWidth)r.style.maxWidth="calc(100% - 94px)";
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
   setValue(r,v);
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
  if(root.nodeType===1&&root.matches&&root.matches('input[type="range"],input[type="number"]'))enhance(root);
  var list=root.querySelectorAll?root.querySelectorAll('input[type="range"],input[type="number"]'):null;
  if(list)for(var i=0;i<list.length;i++)enhance(list[i]);
 }
 function count(){
  var all=document.querySelectorAll('input[type="range"],input[type="number"]');
  var n=0;for(var i=0;i<all.length;i++)if(all[i].getAttribute("data-nw"))n++;
  return {controls:all.length,enhanced:n,ranges:document.querySelectorAll('input[type="range"]').length,numbers:document.querySelectorAll('input[type="number"]').length};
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
