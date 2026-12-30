/* Goby mon — محرك فيزياء متزامن مع التايم لاين (سبرينج + بندول)
   القاعدة: الحالة بتتحسب من الوقت t لوحدها، مفيش حالة متخزنة ولا عشوائية،
   فالفريم المصدّر = الفريم اللي في المعاينة، وفتح المشروع تاني بيرجّع نفس الحركة. */
(function(){
 if(window.PHYS)return;
 const TAU=Math.PI*2;
 function clamp(v,a,b){return v<a?a:(v>b?b:v)}
 function num(v,d){v=+v;return isFinite(v)?v:d}

 /* بندول مخمّد (زاوية صغيرة): θ(t)=A·e^(−ζω t)·cos(ωd·t)+idle·sin(2π·f·t)
    len بالمتر (أو أي وحدة متسقة)، gravity 9.81 افتراضيًا، damp نسبة تخميد 0..1+ */
 function pendulum(o,t){
  o=o||{};
  const g=num(o.gravity,9.81),L=Math.max(.02,num(o.len,.5));
  const w0=Math.sqrt(g/L);                    // التردد الطبيعي
  const z=Math.max(0,num(o.damp,.08));        // تخميد
  const A=(num(o.angle0,0.28))*Math.PI/180;   // سعة البداية بالدرجات → راديان
  const wd=w0*Math.sqrt(Math.max(0,1-z*z))||w0;
  const swing=A*Math.exp(-z*w0*t)*Math.cos(wd*t);
  const idle=Math.max(0,num(o.idle,0))*Math.PI/180;      // sway خفيف مستمر
  const idleF=num(o.idleHz,.35);
  const drift=idle?idle*Math.sin(TAU*idleF*t):0;
  return {angle:(swing+drift)*180/Math.PI,swing:swing*180/Math.PI,drift:drift*180/Math.PI,
   // الزمن اللي بعده التأرجح بيبقى أقل من نص درجة
   settle:(A>0?(Math.log(Math.abs(A)*180/Math.max(.5,num(o.eps,.5)))/(z*w0||1)):0)};
 }
 /* سبرينج مخمّد بين from وto: حل مغلق (under/critical/over) */
 function spring(o,t){
  o=o||{};
  const from=num(o.from,0),to=num(o.to,1);
  const k=Math.max(1e-6,num(o.stiffness,120)),m=Math.max(1e-6,num(o.mass,1));
  const c=Math.max(0,num(o.damping,14));
  const w0=Math.sqrt(k/m),z=c/(2*Math.sqrt(k*m));
  const x0=from-to,v0=num(o.v0,0),d=x0;
  let x;
  if(z<1){const wd=w0*Math.sqrt(1-z*z);
   x=Math.exp(-z*w0*t)*(d*Math.cos(wd*t)+((v0+z*w0*d)/wd)*Math.sin(wd*t));}
  else if(Math.abs(z-1)<1e-6){x=(d+v0*t+w0*d*t)*Math.exp(-w0*t);}
  else{const r1=-w0*(z-Math.sqrt(z*z-1)),r2=-w0*(z+Math.sqrt(z*z-1));
   const c2=(v0-r1*d)/(r2-r1),c1=d-c2;x=c1*Math.exp(r1*t)+c2*Math.exp(r2*t);}
  return {value:to+x,offset:x,vel:0,overshoot:z<1?Math.abs(d)*Math.exp(-z*Math.PI/Math.sqrt(1-z*z)):0};
 }
 /* أول زمن بيستقر فيه (مش بيتحسب كاش، دالة نقية عشان تتست) */
 function settleTime(fn,o,tol,maxT){
  tol=num(tol,.004);maxT=num(maxT,8);
  const end=fn(o,maxT);const target=typeof end==="object"?(end.value!==undefined?end.value:0):end;
  let lo=0,hi=maxT;
  for(let i=0;i<40;i++){const mid=(lo+hi)/2;const v=fn(o,mid);
   const val=typeof v==="object"?(v.value!==undefined?v.value:v.angle):v;
   if(Math.abs(val-target)<tol)hi=mid;else lo=mid;}
  return hi;
 }
 window.PHYS={pendulum,spring,settleTime,clamp};
})();
