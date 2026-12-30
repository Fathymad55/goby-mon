/* a12.js — محرك مبادئ الأنيمشن (كود أصلي، نسخة واحدة).
   بيتشارك بين: المقاطع (نص/صور/فيديو/بروبس/مشاهد)، شخصيات الستيكمان، وجداول التسهيل (easing) في الكيفريمز والكاميرا.
   المبادئ اللي بتتحسب فعلا: ضغط وتمدد (squash/stretch)، توقّع (anticipation)، متابعة وتجاوز (follow-through)،
   بطيء-داخل/خارج (slow in/out)، أقواس (arcs)، حركة ثانوية (secondary)، توقيت (timing)، مبالغة (exaggeration)، وإبراز (staging) كبريست.
   مبادئ الرسم (pose-to-pose، straight-ahead، solid drawing، appeal) قرارات تصميم مش معادلة:
   pose-to-pose = الكيفريمز الموجودة، وsolid drawing = دوران 360° للستيكمان (تقريب 2.5D). */
(function(){
 if(window.A12)return;
 const clamp=(v,a,b)=>Math.max(a,Math.min(b,v)),TAU=Math.PI*2;
 const sstep=(a,b,x)=>{const t=clamp((x-a)/(b-a),0,1);return t*t*(3-2*t)};
 function spring(s,zeta,om){if(s<=0)return 0;if(zeta>=.999)return 1-Math.exp(-om*s)*(1+om*s);
  const wd=om*Math.sqrt(1-zeta*zeta);return 1-Math.exp(-zeta*om*s)*(Math.cos(wd*s)+zeta/Math.sqrt(1-zeta*zeta)*Math.sin(wd*s))}
 const EZ={
  overshoot:u=>u<=0?0:u>=1?1:spring(u,.45,11)*(1-sstep(.9,1,u))+sstep(.9,1,u),
  springy:u=>u<=0?0:u>=1?1:spring(u,.3,14)*(1-sstep(.88,1,u))+sstep(.88,1,u),
  anticip:u=>{if(u<=0)return 0;if(u>=1)return 1;const a=.22;return u<a?-.12*Math.pow(Math.sin(Math.PI*u/a),2):-0+(1-Math.pow(1-(u-a)/(1-a),3))},
  slowio:u=>u<=0?0:u>=1?1:u<.5?4*u*u*u:1-Math.pow(-2*u+2,3)/2
 };
 const EASE_NAMES={overshoot:"تجاوز ورجوع (follow-through)",springy:"نابض (spring)",anticip:"توقّع ثم انطلاق (anticipation)",slowio:"بطيء داخل/خارج (slow in/out)"};
 /* كل بريست بيرجع الوضع الأساسي فقط {px,py (نسبة),sc,cr (ضغط),rot,sx?,sy?,a?}، والسرعة والتمدد بتتحسب مرة واحدة فوق */
 const PRE={
  jump:{n:"قفزة (توقّع + ضغط)",anch:1,f:(t,o)=>{const Ta=.2*(.4+o.an),D=.55/o.sp;let py=0,cr=0;
   if(t<Ta)cr=o.an*.3*Math.pow(Math.sin(Math.PI*t/Ta),2);
   else{const x=(t-Ta)/D;if(x<1)py=-o.amp*.2*o.ex*4*x*(1-x);else{const s=(x-1)*D;cr=o.sq*.3*Math.exp(-s*9)*Math.cos(s*24)}}
   return{py,cr}}},
  drop:{n:"سقوط وارتداد (ضغط عند الاصطدام)",anch:1,f:(t,o)=>{const H=o.amp*.5*o.ex,e=.3+.35*o.ft,T0=.5/o.sp;
   if(t<T0)return{py:-H*(1-(t/T0)*(t/T0)),cr:0};
   const tcs=[T0];let T=T0;for(let k=0;k<8;k++){T*=e;tcs.push(tcs[tcs.length-1]+T)}
   let k=0;while(k<8&&t>tcs[k+1])k++;const Tk=T0*Math.pow(e,k+1),x=clamp((t-tcs[k])/Tk,0,1),Hk=H*Math.pow(e,2*(k+1));
   let imp=0;for(let j=0;j<=Math.min(k+1,8);j++){const d=t-tcs[j];if(d>=0)imp+=Math.pow(e,j)*Math.exp(-d*14)}
   return{py:-Hk*4*x*(1-x),cr:o.sq*.32*Math.min(1,imp)}}},
  popin:{n:"ظهور بارتداد (pop-in)",f:(t,o)=>({sc:spring(t*o.sp,clamp(1-.8*o.ft,.15,1),13),a:clamp(t*o.sp/.08,0,1)})},
  slideL:{n:"دخول من الشمال (متابعة + قوس)",f:(t,o)=>slide(t,o,-1)},
  slideR:{n:"دخول من اليمين (متابعة + قوس)",f:(t,o)=>slide(t,o,1)},
  punch:{n:"لكمة تكبير (توقّع + نبض)",f:(t,o)=>{const Ta=.15*(.5+o.an);if(t<Ta)return{sc:1-.2*o.an*Math.pow(Math.sin(Math.PI*t/Ta),2)};
   const s=(t-Ta)*o.sp,d=5-3*o.ft;return{sc:1+.35*o.ex*sstep(0,.05,s)*Math.exp(-d*s)*Math.cos(12*s)}}},
  jelly:{n:"جيلي (ضغط وتمدد متبادل)",f:(t,o)=>{const d=2.5-1.5*o.ft,w=o.ex*.25*Math.exp(-d*t*o.sp)*Math.sin(TAU*3*t*o.sp);return{sx:1+w,sy:1/(1+w),rot:o.sec*.06*w}}},
  bounce:{n:"تنطيط مستمر",anch:1,f:(t,o)=>{const T=.8/o.sp,x=(t%T)/T;return{py:-o.amp*.12*o.ex*4*x*(1-x),cr:o.sq*.28*Math.exp(-x*T*10)*(x<.5?1:0)}}},
  emphasize:{n:"إبراز (staging)",f:(t,o)=>{const Ta=.16*o.an+.001;if(t<Ta)return{sc:1-.1*o.an*Math.pow(Math.sin(Math.PI*t/Ta),2)};
   return{sc:1+.28*o.ex*spring((t-Ta)*o.sp,clamp(1-.8*o.ft,.15,1),12)}}},
  float:{n:"طفو هادي (حركة ثانوية)",f:(t,o)=>({py:-.025*o.amp*o.ex*Math.sin(TAU*t*o.sp*.45),rot:o.sec*.03*Math.sin(TAU*t*o.sp*.45+1)})}
 };
 function slide(t,o,dir){const Ta=.18*o.an,from=dir*.6*o.amp;let px,py=0,rot=0;
  if(t<Ta)px=from+dir*.04*o.an*Math.sin(Math.PI*t/Math.max(Ta,1e-3));
  else{const s=(t-Ta)*o.sp,u=spring(s,clamp(1-.8*o.ft,.2,1),11);px=from*(1-u);py=-o.ar*.08*o.amp*Math.sin(Math.PI*clamp(u,0,1));rot=o.sec*.12*dir*Math.exp(-3*s)*Math.sin(s*14)}
  return{px,py,rot}}
 const DEF={amp:1,ex:1,sq:.7,an:.6,ft:.5,ar:.5,sec:.5,sp:1,d0:0,half:.12};
 function norm(spec){const o=Object.assign({},DEF);for(const k in DEF)if(spec&&spec[k]!=null&&isFinite(spec[k]))o[k]=+spec[k];o.sp=Math.max(.2,o.sp);return o}
 function core(P,t,o){const r=P.f(Math.max(0,t-o.d0),o);return{px:r.px||0,py:r.py||0,sc:r.sc==null?1:r.sc,cr:r.cr||0,rot:r.rot||0,sx:r.sx,sy:r.sy,a:r.a}}
 /* ينفّذ بريست على الزمن t (ثواني من بداية المقطع/المشهد) */
 function evalA(spec,t){
  const P=spec&&PRE[spec.k];const id={tx:0,ty:0,sx:1,sy:1,s:1,rot:0,a:1};if(!P)return id;
  const o=norm(spec),c=core(P,t,o),h=.016,c2=core(P,t+h,o);
  let sx,sy;
  if(c.sx!=null){sx=c.sx;sy=c.sy}
  else{
   const vx=(c2.px-c.px)/h,vy=(c2.py-c.py)/h,vs=(c2.sc-c.sc)/h;
   let st=0,axisY=true;
   if(Math.abs(vs)>Math.max(Math.abs(vx),Math.abs(vy))*.5){st=clamp(Math.abs(vs)*.06*o.ex,0,.4)}
   else{axisY=Math.abs(vy)>=Math.abs(vx);st=clamp(Math.hypot(vx,vy)*.12*o.ex,0,.45)}
   st*=o.sq;
   if(axisY){sy=1+st-c.cr;sx=1/Math.max(.35,sy)}else{sx=1+st-c.cr;sy=1/Math.max(.35,sx)}
  }
  const ty=c.py+(P.anch?(1-sy)*o.half:0);
  return{tx:c.px,ty,sx,sy,s:Math.max(.001,c.sc),rot:c.rot,a:c.a==null?1:c.a};
 }
 window.A12={eval:evalA,PRE,EASE:EZ,EASE_NAMES,DEF,spring,names:()=>Object.keys(PRE).map(k=>[k,PRE[k].n])};
 /* تسجيل جداول التسهيل في الكيفريمز بتاعة المقاطع */
 function wire(){ // جداول التسهيل الجديدة تدخل جدول الكيفريمز بتاع المقاطع (EASE العام من app.js)
  try{if(typeof EASE!=="undefined"&&EASE&&typeof EASE==="object"){for(const k in EZ)if(!EASE[k])EASE[k]=[EASE_NAMES[k],EZ[k]]}}catch(e){}
 }
 /* واجهة: قسم في الـ inspector لأي مقطع (نص/صور/فيديو/مشهد/بروبس) */
 function ui(){
  if(typeof insp!=="function"||insp.__a12)return;(window.INSP_AFTER=window.INSP_AFTER||[]).push(function(){let c=null;try{c=sel()}catch(e){}if(!c||c.type==="audio"||c.type==="fx"||c.type==="cap")return;
   const el=document.querySelector("#insp");if(!el||el.querySelector("#a12box"))return;const S=c.p.a12||{};
   /* من غير حركة مختارة مفيش قيم بتتطبق أصلاً (التقييم بيحتاج البريست)، فالسلايدرات
      كانت بتتحرك والنتيجة صفر من غير أي رسالة. بقت مقفولة بشكل ظاهر مع سبب مكتوب،
      وأول ما المستخدم يختار حركة بتتفتح وبتشتغل عادي. */
   const hasK=!!S.k;
   const sl=(k,lab,mn,mx,st)=>`<label${hasK?"":' style="opacity:.5"'}>${lab}</label><input type="range" min="${mn}" max="${mx}" step="${st}" data-a12="${k}" value="${S[k]??DEF[k]}"${hasK?"":" disabled"}>`;
   const opts=Object.keys(PRE).map(k=>`<option value="${k}" ${S.k===k?"selected":""}>${PRE[k].n}</option>`).join("");
   el.insertAdjacentHTML("beforeend",`<details id="a12box" ${S.k?"open":""} style="border:1px solid #444;border-radius:8px;padding:6px;margin:6px 0"><summary>مبادئ الأنيمشن (حركة جاهزة بالفيزياء)${hasK?"":' <span style="color:#ffd166">— اختار حركة الأول</span>'}</summary>
    <label>حركة <select id="a12k" style="width:auto"><option value="">— من غير —</option>${opts}</select></label>
    ${hasK?"":'<div id="a12why" style="margin:6px 0;padding:6px 8px;border:1px solid #ffd16666;border-radius:6px;background:#ffd16614;color:#ffd166;font-size:11px;line-height:1.7">السلايدرات دي بتعدّل الحركة المختارة، فمقفولة لحد ما تختار حركة من القائمة فوق.</div>'}
    ${sl("amp","المسافة/الحجم",.3,2,.05)}${sl("ex","مبالغة (exaggeration)",.3,2,.05)}${sl("sq","ضغط وتمدد (squash/stretch)",0,1.5,.05)}${sl("an","توقّع (anticipation)",0,1,.05)}${sl("ft","متابعة وتجاوز (follow-through)",0,1,.05)}${sl("ar","قوس الحركة (arc)",0,1,.05)}${sl("sec","حركة ثانوية (secondary)",0,1,.05)}${sl("sp","التوقيت/السرعة (timing)",.3,3,.05)}${sl("d0","تأخير البداية (ثانية)",0,5,.1)}
    <small>بتتطبق على أي نوع مقطع وبتتجمع مع الحركات والكيفريمز اللي موجودة. الضغط والتمدد على مركز العنصر، فمع القفز والسقوط بيتعوّض تقريبي.</small></details>`);
   el.querySelector("#a12k").onchange=e=>{snap();if(!e.target.value)delete c.p.a12;else c.p.a12=Object.assign({},c.p.a12||{},{k:e.target.value});req();insp()};
   el.querySelectorAll("[data-a12]").forEach(i=>{i.oninput=()=>{if(!c.p.a12)return;c.p.a12[i.dataset.a12]=parseFloat(i.value);req()};i.onchange=()=>snap()});
  });insp.__a12=1;window.insp=insp}
 addEventListener("load",()=>{try{wire()}catch(e){}try{ui()}catch(e){console.error("a12 ui",e)}try{MODS.register("a12",{label:"مبادئ الأنيمشن"})}catch(e){}});
 window.A12.ui=ui;
})();
