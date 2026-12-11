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
  const useClip=(mode==="clip")&&c&&c.camK&&c.camK.length;
  if(!useClip)return orig.apply(this,arguments);
  const cm=CAM.at(t,c.camK);
  if(!cm)return orig.apply(this,arguments);
  ctx.save();
  ctx.translate(w/2,h/2);ctx.scale(cm.z,cm.z);ctx.rotate(-(cm.rot||0));ctx.translate(-cm.x,-cm.y);
  try{return orig.apply(this,arguments)}finally{ctx.restore()}
  };
 }
 install();
})();
