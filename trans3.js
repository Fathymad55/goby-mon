/* ==========================================================
   trans3.js — انتقالات محتاجة طبقة فوق الكليب (v0.97.2)
   dip to black / dip to white / flash / وهج دافئ.
   الطريقة: بنلفّ trState (حساب الحالة) وdrawClip (الرسم).
   لو الانتقال من النوع الجديد، بنرسم الكليب في كانفاس مؤقت بنفس
   ترانسفورم الكاميرا، وبعدين نركّب فوقه طبقة اللون بـsource-atop
   فتبقى الطبقة على بكسلات الكليب بس. لو مفيش انتقال جديد، المسار
   القديم بالظبط من غير أي كلفة زيادة.
   كود أصلي بتاعنا، مفيش أي أصل أو كود خارجي.
   ========================================================== */
(function(){
 if(typeof drawClip!=="function"||typeof TRANS!=="object")return;

 /* دالة الانتقال بترجّع الحالة العادية + طبقة اختيارية */
 var ADV={
  dipB:function(p){return {ovl:{col:"#000000",a:Math.pow(1-p,1.6)}}},
  dipW:function(p){return {ovl:{col:"#ffffff",a:Math.pow(1-p,1.6)}}},
  flash:function(p){return {ovl:{col:"#ffffff",a:Math.pow(1-p,3)*.92}}},
  warmGlow:function(p){return {ovl:{col:"#ff8a3d",a:Math.pow(1-p,1.4)*.55}}}
 };
 /* الانتقالات العادية بترجّع {} فمفيش طبقة */
 var NAMES={dipB:"تلاشي للأسود",dipW:"تلاشي للأبيض",flash:"فلاش",warmGlow:"وهج دافئ"};
 for(var k in ADV){if(!TRANS[k])TRANS[k]={n:NAMES[k],f:function(){return {}}}}

 function advOf(c,t){
  var lt=t-c.start,d=c.trD||0;
  if(!d)return null;
  if(c.trIn&&ADV[c.trIn]&&lt<d){var p1=clamp(lt/d);return ADV[c.trIn](p1)}
  var rem=c.dur-lt;
  if(c.trOut&&ADV[c.trOut]&&rem<d){var p2=1-clamp(rem/d);return ADV[c.trOut](p2)}
  return null;
 }

 var SCR=document.createElement("canvas"),SX=null;
 var _dc=drawClip;
 drawClip=function(ctx,c,t,w,h,dt){
  var adv=null;
  try{adv=advOf(c,t+(dt||0))}catch(e){}
  if(!adv||!adv.ovl)return _dc.apply(this,arguments);
  var cw=ctx.canvas.width,ch=ctx.canvas.height;
  if(SCR.width!==cw||SCR.height!==ch){SCR.width=cw;SCR.height=ch;SX=null}
  if(!SX)SX=SCR.getContext("2d");
  var s=SX;
  s.setTransform(1,0,0,1,0,0);s.clearRect(0,0,cw,ch);
  try{s.setTransform(ctx.getTransform())}catch(e){}
  s.globalAlpha=1;s.globalCompositeOperation="source-over";
  _dc.call(this,s,c,t,w,h,dt);
  ctx.save();
  try{ctx.setTransform(1,0,0,1,0,0)}catch(e){}
  ctx.globalAlpha=1;ctx.globalCompositeOperation="source-over";ctx.filter="none";
  ctx.drawImage(SCR,0,0);
  ctx.globalCompositeOperation="source-atop";
  ctx.globalAlpha=Math.max(0,Math.min(1,adv.ovl.a));
  ctx.fillStyle=adv.ovl.col;
  ctx.fillRect(0,0,cw,ch);
  ctx.restore();
 };
})();
