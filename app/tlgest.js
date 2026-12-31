/* tlgest.js — إيماءات التايم لاين
   إصبع واحد: سحب = تحريك التايم لاين (بان) · إصبعين: قرص = زووم حوالين نفس النقطة.
   ماوس: Alt أو Shift أو الزر الأوسط + سحب = تحريك · عجلة + Ctrl = زووم (موجود أصلاً).
   نفس طبقة الإيماءات المستخدمة في معاينة الأدوات (TMEDIA) وفي معاينة المشروع (pvzoom). */
function tlgestBoot(){
 const sc=document.getElementById("scroll");if(!sc||sc.__tlgest)return;sc.__tlgest=1;
 const cl=(v,a,b)=>v<a?a:(v>b?b:v);
 const zoomEl=()=>document.getElementById("zoom");
 const setZoom=z=>{
  if(typeof S==="undefined")return;
  S.fitTL=false;S.zoom=cl(z,1,300);
  const zi=zoomEl();if(zi)zi.value=S.zoom;
  try{buildTL()}catch(e){}
 };
 const dist=a=>Math.hypot(a[0].x-a[1].x,a[0].y-a[1].y)||1;
 let pts=new Map(),st=null;
 const onClip=t=>!!(t&&t.closest&&t.closest(".clip"));
 sc.addEventListener("pointerdown",e=>{
  const mouse=e.pointerType==="mouse";
  /* المسطرة وخيط رأس التشغيل مش بان: السحب عليهم = تنقيل المؤشر */
  if(e.target&&e.target.closest&&e.target.closest("#ruler,#phgrab"))return;
  if(mouse&&!(e.button===1||e.altKey||e.shiftKey))return;
  if(!mouse&&onClip(e.target))return;
  if(mouse)try{sc.setPointerCapture(e.pointerId)}catch(_){}
  pts.set(e.pointerId,{x:e.clientX,y:e.clientY});
  if(pts.size===1)st={x:e.clientX,y:e.clientY,sl:sc.scrollLeft,moved:0,pinch:false};
  else if(pts.size===2&&st){
   const a=[...pts.values()];
   st.pinch=true;st.d0=dist(a);st.z0=(typeof S!=="undefined"?S.zoom:80);
   st.mid=(a[0].x+a[1].x)/2;st.sl=sc.scrollLeft;st.moved=99;
  }
 },{passive:true});
 sc.addEventListener("pointermove",e=>{
  if(!pts.has(e.pointerId)||!st)return;
  pts.set(e.pointerId,{x:e.clientX,y:e.clientY});
  if(pts.size>=2&&st.pinch){
   const a=[...pts.values()],d=dist(a),mid=(a[0].x+a[1].x)/2;
   setZoom(st.z0*(d/st.d0));
   sc.scrollLeft=Math.max(0,st.sl+(st.mid-mid));
   e.preventDefault();return;
  }
  if(pts.size!==1)return;
  const dx=e.clientX-st.x,dy=e.clientY-st.y;
  st.moved+=Math.abs(dx)+Math.abs(dy);
  if(Math.abs(dx)>2){
   sc.scrollLeft=Math.max(0,st.sl-dx);
   if(Math.abs(dx)>Math.abs(dy))e.preventDefault();
  }
 },{passive:false});
 const end=e=>{pts.delete(e.pointerId);if(!pts.size)st=null;else if(pts.size<2&&st)st.pinch=false};
 sc.addEventListener("pointerup",end);sc.addEventListener("pointercancel",end);
 /* لمس صريح: بيشتغل حتى لو المتصفح حاول ياخد القرص لنفسه */
 let tpts=new Map(),tst=null;
 sc.addEventListener("touchstart",e=>{
  if(e.touches.length===1&&onClip(e.target))return;
  tpts.clear();for(const t of e.touches)tpts.set(t.identifier,{x:t.clientX,y:t.clientY});
  if(e.touches.length===1){const t=e.touches[0];tst={x:t.clientX,sl:sc.scrollLeft,moved:0,pinch:false}}
  else if(e.touches.length===2){const a=[...tpts.values()];
   tst={pinch:true,d0:dist(a),z0:(typeof S!=="undefined"?S.zoom:80),mid:(a[0].x+a[1].x)/2,sl:sc.scrollLeft,moved:99}}
 },{passive:true});
 sc.addEventListener("touchmove",e=>{
  if(!tst)return;
  if(e.touches.length>=2&&tst.pinch){
   const a=[...e.touches].map(t=>({x:t.clientX,y:t.clientY})),d=dist(a),mid=(a[0].x+a[1].x)/2;
   setZoom(tst.z0*(d/tst.d0));sc.scrollLeft=Math.max(0,tst.sl+(tst.mid-mid));
   e.preventDefault();return;
  }
  if(e.touches.length===1&&!tst.pinch){
   const t=e.touches[0],dx=t.clientX-tst.x;
   tst.moved+=Math.abs(dx);
   if(Math.abs(dx)>3){sc.scrollLeft=Math.max(0,tst.sl-dx);e.preventDefault()}
  }
 },{passive:false});
 sc.addEventListener("touchend",()=>{tst=null});sc.addEventListener("touchcancel",()=>{tst=null});
}
function tlgestTry(){const sc=document.getElementById("scroll");if(!sc)return false;tlgestBoot();return !!sc.__tlgest}
if(!tlgestTry()){
 document.addEventListener("DOMContentLoaded",tlgestTry);addEventListener("load",tlgestTry);
 let n=0;const iv=setInterval(()=>{if(tlgestTry()||++n>60)clearInterval(iv)},200);
}
