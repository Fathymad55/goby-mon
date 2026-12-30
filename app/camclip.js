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
  /* الكادر لازم يفضل مليان. قبل كده بان 200 بكسل كان بيسيب 18.5% من الكادر أسود،
     وزوم أوت كان بيسيب 36%. الحل أوفرسكان تلقائي: بنكبّر قد ما البان محتاج بالظبط
     (قد ما الكاميرا تبعد عن النص)، فالحركة بتفضل كاملة والكادر بيفضل مليان،
     والزوم مابينزلش تحت 1 لأن تحت 1 معناها صورة أصغر من الكادر = أسود حوالينها. */
  const wantX=cm.x*kx, wantY=cm.y*ky, dx=wantX-w/2, dy=wantY-h/2;
  const need=Math.max(1,1+2*Math.abs(dx)/w,1+2*Math.abs(dy)/h);
  const z=Math.max(need,Math.min(8,+cm.z||1));
  const hw=w/(2*z), hh=h/(2*z);
  const cx=Math.max(hw,Math.min(w-hw,wantX)), cy=Math.max(hh,Math.min(h-hh,wantY));
  ctx.translate(w/2,h/2);ctx.scale(z,z);ctx.rotate(-(cm.rot||0));ctx.translate(-cx,-cy);
  try{return orig.apply(this,arguments)}finally{ctx.restore()}
  };
 }
 install();
})();
