/* camclip.js — كاميرا 2D لكل كليب: الكليب اللي عنده كيفريمات كاميرا بيتحرك بكاميرته لوحده،
   وباقي الكليبات مش بتتأثر. وضع «المشروع كله» بيفضل شغال زي الأول للمشاريع القديمة. */
(function(){
 if(window.__CAMCLIP)return;
 let tries=0;
 function install(){
  if(!window.CAM||!window.drawClip){if(tries++<40)setTimeout(install,150);return}
  if(window.__CAMCLIP)return;window.__CAMCLIP=1;
 const orig=window.drawClip;
 window.drawClip=function(ctx,c,t,w,h,sub){
  const mode=S.camMode||(((S.camK&&S.camK.length)||(S.camK3&&S.camK3.length))?"project":"clip");
  /* كاميرا الكليب لو عنده واحدة؛ وإلا كاميرا المشروع في وضع «المشروع» بس.
     كده تعديل كليب ما بيغيّرش كاميرا المشروع، وكاميرا المشروع القديمة بتفضل شغالة على باقي الكليبات. */
  const k=(c&&c.camK&&c.camK.length)?c.camK:((mode==="project")?(S.camK||[]):null);
  if(!k||!k.length)return orig.apply(this,arguments);
  const cm=CAM.at(t,k);
  if(!cm)return orig.apply(this,arguments);
  ctx.save();
  /* إحداثيات الكاميرا متسجلة بمقاس المشروع، والرسم ممكن يكون بمقاس أصغر (معاينة/تصدير)،
     فبنحوّلها لمقاس الرسم — من غير كده الكليب يطلع برة الكادر وتبقى الشاشة سوداء. */
  const kx=w/((S&&S.w)||w), ky=h/((S&&S.h)||h);
  ctx.translate(w/2,h/2);ctx.scale(cm.z,cm.z);ctx.rotate(-(cm.rot||0));ctx.translate(-cm.x*kx,-cm.y*ky);
  try{return orig.apply(this,arguments)}finally{ctx.restore()}
  };
 }
 install();
})();
