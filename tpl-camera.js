/* tpl-camera.js — حركات الكاميرا المسماة للقوالب، بأرقام مقاسة وثابتة
   ==================================================================
   المحركات موجودة (imgmotion.js للحركة بالكيفريم على الكليب، camera.js للكاميرا 2D،
   cam3d.js + cam3presets.js للكاميرا 3D). هنا بنرفع السلوك لمجموعة مسماة لكل قالب
   بأرقام مقاسة من الكانفس، فتشتغل بنفس الشكل كل مرة.

   كل بريسيت بيرجّع كيفريمات بنفس صيغة المحرر: c.kf[prop] = [[t,v,ease],...]
   (x وy نسب من الكادر، sc مضاعف حجم، rx/ry ميل بالدرجات، lin = سرعة ثابتة بدون تخفيف).

   الكروت والتاج مدبوسة في الكادر (pinFrame) فمش بتاخد حركة النزول — بتفضل في مكانها
   والقاعدة هي اللي بتتحرك تحتها، زي ما بيحصل في سلسلة الأحداث.
   ================================================================== */
(function(){
 if(window.TPLCAM)return;

 /* الأرقام المقاسة — كلها من الـ layout، مفيش رقم مكتوب في مكانين */
 function numbers(id,L){
  const W=L.w,H=L.h,U=L.unit;
  switch(id){
   case "travel": return {travelPx:L.travel,perSecond:+(L.travel/L.slot).toFixed(1),ease:"lin",scale:1};
   case "push":   return {scaleFrom:1,scaleTo:1.06,px:Math.round(U*.06),ease:"lin"};
   case "pull":   return {scaleFrom:1.06,scaleTo:1,px:Math.round(U*.06),ease:"lin"};
   case "pan":    return {panPx:Math.round(W*.12),from:-(W*.06),to:(W*.06),ease:"lin"};
   case "tilt":   return {degFrom:-2.5,degTo:2.5,parallax:[.35,.65,1],ease:"lin"};
   case "locked": return {motion:0};
   default:       return {};
  }
 }

 /* عمق الطبقة: الأبعد بيتحرك أقل (باراللاكس) */
 function depthOf(c,i,n){
  if(c.p&&c.p.z3!=null)return Math.max(0,Math.min(1,1-(+c.p.z3||0)/1000));
  return n>1?i/(n-1):1;
 }

 /* build: بيرجّع كائن كيفريمات لكليب واحد. span = مدة الحركة (ثواني من بداية الكليب) */
 function build(id,L,span,depth,base,override){
  const N=numbers(id,L),d=Math.max(.2,+span||+L.slot||3);
  const B=base||{};
  const bx=B.x!=null?+B.x:.5,by=B.y!=null?+B.y:.5,bs=B.sc!=null?+B.sc:1;
  const k=(prop,a,b,ease)=>[[0,a,ease||"lin"],[+d.toFixed(3),b,ease||"lin"]];
  switch(id){
   case "travel":{
    /* نزول لأسفل = المحتوى بيطلع لفوق. مسافة L.travel بكسل على طول الكادر، سرعة ثابتة.
       لو اللوح أطول من الشاشة، المسافة بتبقى طول اللوح الزايد عشان مفيش ورق فاضي في الآخر. */
    const dy=(override&&override.travelPx?override.travelPx:N.travelPx)/L.h;
    return {y:k("y",by,by-dy,"lin")};
   }
   case "push": return {sc:k("sc",bs,bs*1.06,"lin")};
   case "pull": return {sc:k("sc",bs*1.06,bs,"lin")};
   case "pan":{
    const dx=(N.panPx/L.w)/2;
    return {x:k("x",bx-dx,bx+dx,"lin")};
   }
   case "tilt":{
    const p=N.parallax,depthK=p[Math.min(p.length-1,Math.round((depth==null?1:depth)*(p.length-1)))];
    return {ry:k("ry",N.degFrom*depthK,N.degTo*depthK,"lin"),x:k("x",bx-.012*depthK,bx+.012*depthK,"lin")};
   }
   case "locked": return {};
   default: return {};
  }
 }

 /* تطبيق بريسيت على مجموعة كليبات (اللوح + أي ميديا دخلت).
   opts: {clips, layout, span, skip(c)=bool} — اللي بيرجع منه skip=true بيفضل مدبوس في الكادر. */
 function apply(id,opts){
  const o=opts||{},clips=(o.clips||[]).filter(c=>c&&c.type!=="audio"&&c.type!=="fx");
  const L=o.layout||{w:1080,h:1920,unit:1080,travel:1800,slot:3.2};
  const movable=clips.filter(c=>!(o.skip&&o.skip(c)));
  let n=0;
  movable.forEach((c,i)=>{
   const depth=depthOf(c,i,Math.max(1,movable.length-1));
   const span=o.span!=null?Math.min(+o.span,c.dur):c.dur;
   const kf=build(id,L,span,depth,{x:(c.p&&c.p.x!=null?c.p.x:.5),y:(c.p&&c.p.y!=null?c.p.y:.5),sc:(c.p&&c.p.sc!=null?c.p.sc:1)},{travelPx:o.travelPx});
   if(!Object.keys(kf).length){delete c.kf;return}
   c.kf=c.kf||{};
   for(const prop in kf)c.kf[prop]=kf[prop].map(a=>[a[0],a[1],a[2]]);
   n++;
  });
  if(id==="locked"){movable.forEach(c=>{delete c.kf});n=movable.length}
  return {ok:true,id:id,n:n,numbers:numbers(id,L)};
 }

 /* وصف عربي مختصر للأرقام — بيظهر جنب الزرار عشان الأرقام تفضل مرئية */
 function label(id,L){
  const N=numbers(id,L);
  switch(id){
   case "travel": return "نزول "+N.travelPx+"px · سرعة ثابتة";
   case "push":   return "زووم داخل 1 → "+N.scaleTo.toFixed(2);
   case "pull":   return "زووم خارج "+N.scaleFrom.toFixed(2)+" → 1";
   case "pan":    return "بان يسار ← يمين "+N.panPx+"px";
   case "tilt":   return "ميل ±"+Math.abs(N.degFrom)+"° · باراللاكس";
   case "locked": return "كاميرا مقفولة — بدون حركة";
   default: return id;
  }
 }
 const NAMES={travel:"نزول اللوح 1800",push:"دفع داخل",pull:"سحب خارج",pan:"بان يسار ← يمين",tilt:"ميل وباراللاكس",still:"ثابتة",locked:"مقفولة"};
 const ALL={reel:["travel","push","pull","pan","still"],whatif:["push","pan","tilt"],songs:["locked"]};

 window.TPLCAM={numbers:numbers,build:build,apply:apply,label:label,names:NAMES,list:seriesId=>ALL[seriesId]||[]};
})();
