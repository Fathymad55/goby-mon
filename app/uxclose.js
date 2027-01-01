/* uxclose.js — قاعدة الإغلاق الموحّدة:
   أي حاجة بتتفتح من قائمة الكليك يمين لازم يبقى ليها × ظاهر في نفس الركن (فوق شمال) و Esc يقفلها.
   الكود بيشتغل عام: بيراقب أي طبقة (fixed/absolute فوق z-index معين) بتظهر بعد الكليك يمين وبيضيف ليها الزرار لو مش موجود. */
(function(){
 const MINZ=40,ARM_MS=3000,SKIP_MS=140;
 let armedAt=0;
 document.addEventListener("contextmenu",()=>{armedAt=Date.now()},true);
 const stack=[];
 function visible(el){
  if(!el||el.nodeType!==1)return false;
  if(el.classList&&el.classList.contains("hide"))return false;
  const s=getComputedStyle(el);
  if(s.display==="none"||s.visibility==="hidden"||+s.opacity===0)return false;
  const r=el.getBoundingClientRect();
  return r.width>60&&r.height>40;
 }
 function isOverlay(el){
  if(!(el instanceof HTMLElement))return false;
  const s=getComputedStyle(el);
  if(s.position!=="fixed"&&s.position!=="absolute")return false;
  if((parseInt(s.zIndex||"0",10)||0)<MINZ)return false;
  return visible(el);
 }
 function hasClose(el){
  if(el.querySelector("[data-uxclose]"))return true;
  const b=el.querySelector("button");
  if(b&&/^\s*[×✕✖x]\s*$/i.test(b.textContent||""))return true;
  if(/إغلاق|قفل/.test((el.querySelector("button")||{}).textContent||""))return true;
  return false;
 }
 function close(el){
  if(!el)return;
  try{
   if(el.classList&&el.classList.contains("hide")){el.classList.add("hide");return}
   const cs=getComputedStyle(el);
   if(cs.position==="fixed"||cs.position==="absolute"){el.style.display="none"}
   else el.classList.add("hide");
  }catch(e){}
 }
 function decorate(el){
  if(!isOverlay(el)||el.dataset.uxc||hasClose(el))return;
  /* قوايم الكليك يمين مالهاش زرار ×: بتتقفل بالضغط برة أو Esc. الزرار ده كان
     بيظهر جوه القائمة نفسها وبياكل مساحة من أول بند. */
  if(el.id==='gmCM'||el.id==='cm'||el.getAttribute&&el.getAttribute('role')==='menu')return;
  const s=getComputedStyle(el);
  if(s.position!=="fixed")return; // بنلمس الطبقات الثابتة بس، مش كل عنصر absolute
  const b=document.createElement("button");
  b.type="button";b.dataset.uxclose="1";b.textContent="×";
  b.title="إغلاق (Esc)";
  b.style.cssText="position:absolute;top:6px;left:6px;width:26px;height:26px;border-radius:8px;border:1px solid #ffffff2e;background:#0e1424;color:#dbe3ff;font:700 16px/1 system-ui;cursor:pointer;z-index:5";
  b.onclick=(ev)=>{ev.stopPropagation();close(el)};
  if(getComputedStyle(el).position==="fixed"&&!el.style.position)el.style.position="fixed";
  el.appendChild(b);
  el.dataset.uxc="1";
  if(stack.indexOf(el)<0)stack.push(el);
 }
 function scan(){
  if(!armedAt||Date.now()-armedAt>ARM_MS)return;
  if(Date.now()-armedAt<SKIP_MS)return; // القائمة نفسها مش محتاجة ×
  const kids=document.body.children;
  for(let i=0;i<kids.length;i++){const el=kids[i];if(el.tagName==="SCRIPT"||el.tagName==="STYLE")continue;decorate(el)}
 }
 document.addEventListener("keydown",e=>{
  if(e.key!=="Escape")return;
  let target=null;
  for(let i=document.body.children.length-1;i>=0;i--){
   const el=document.body.children[i];
   if(el.tagName==="SCRIPT"||el.tagName==="STYLE")continue;
   if(!isOverlay(el))continue;
   if(!visible(el))continue;
   target=el;break;
  }
  if(target){e.preventDefault();close(target);try{window.req&&req()}catch(_){}}
 },true);
 setInterval(scan,300);
 window.UXCLOSE={decorate,close,scan};
})();
