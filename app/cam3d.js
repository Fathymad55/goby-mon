/* cam3d.js — كاميرا 3D حقيقية: مدار 360° حوالين نقطة، ميل، دوران (roll)، dolly، مجال رؤية (FOV)، وانتقال النقطة المستهدفة.
   الطبقات اللي عليها "3D" بتتحط على مستوى بعمق z وبتتسقط بمنظور حقيقي على WebGL مع اختبار عمق (depth test)،
   فالكاميرا تقدر تلف حواليها وترجع. الطبقات العادية (من غير 3D) والكاميرا 2D القديمة شغالين زي ما هم.
   كل خصائص الكاميرا ليها كي فريم وتخفيف (easing). مفيش حاجة هنا بتحتاج سيرفر أو مفتاح. */
const CAM3=(()=>{
 const R=Math.PI/180;
 const PR={az:["مدار أفقي °",-720,720,1,0],el:["ارتفاع °",-89,89,1,0],d:["المسافة (dolly) ×",.2,5,.01,1],roll:["ميل جانبي °",-180,180,1,0],fov:["مجال الرؤية °",15,120,1,50],tx:["هدف X",-1500,1500,1,0],ty:["هدف Y",-1500,1500,1,0],tz:["هدف Z",-2000,2000,1,0],dof:["عمق الميدان (قوة)",0,1,.01,0],dofF:["مسافة التركيز Z",-2000,2000,10,0],dofAF:["تركيز تلقائي (يتبع الكليب)",0,1,1,1],focal:["عدسة — بُعد بؤري (مم)",12,200,1,35],fnum:["فتحة العدسة f/",1,22,.1,4],mblur:["موشن بلور كاميرا (قوة)",0,1,.01,0],proj:["إسقاط كاميرا (ثبات المقاس)",0,1,1,1]};
 /* إضاءة 3D: مصدر واحد (نقطة/سبوت) في نفس فضاء العالم اللي الطبقات عليه (z3).
    الشدة = 0 معناها مفيش إضاءة خالص، والرسم بيفضل زي ما هو بالحرف.
    lr/lg/lb لون الإضاءة (0..1 لكل قناة) وبتتظبط من عيّنة اللون في اللوحة. */
 Object.assign(PR,{lx:["إضاءة — موضع X",-3000,3000,10,-1200],ly:["إضاءة — موضع Y",-3000,3000,10,0],lz:["إضاءة — موضع Z",-3000,3000,10,1400],lint:["إضاءة — الشدة",0,4,.01,0],lrng:["إضاءة — المدى",100,8000,10,2600],lcone:["إضاءة — زاوية السبوت °",1,90,1,45],lshade:["إضاءة — تعتيم البعيد",0,1,.01,0],lr:["إضاءة — أحمر",0,1,.01,1],lg:["إضاءة — أخضر",0,1,.01,1],lb:["إضاءة — أزرق",0,1,.01,1]});
 const def=()=>{const o={on:false};for(const k in PR)o[k]=PR[k][4];return o};
 /* كاميرا خاصة بالكليب المحدد. وقت الرسم بنمرر كاميرا الكليب اللي بيترسم عبر __CAM3OVR،
    عشان كاميرا كليب ما تتسرّبش لكليب تاني. وقت التعديل (واجهة) بنستخدم الكليب المحدد. */
 const OVR=()=>window.__CAM3OVR||null;
 const clipMode=()=>{try{const m=S.camMode;if(m)return m==="clip";return !((S.camK&&S.camK.length)||(S.camK3&&S.camK3.length)||(S.cam3&&S.cam3.on))}catch(e){return true}};
 const ownClip=()=>{try{
  const c=(typeof sel==="function")?sel():null;
  if(!c||c.type==="audio")return null;
  return c;
 }catch(e){return null}};
 /* القراءة ممنوع تغيّر حالة. قبل كده أي قراءة (state/at/paint/حتى الرسم) كانت
    بتولّد كاميرا فاضية على الكليب المحدد، والكاميرا الفاضية دي بتغطي كاميرا المشروع
    في draw — فالبريسيت والتصدير كانوا بيطلعوا من غير حركة. الكاميرا الخاصة بقت
    حاجة صريحة: موجودة بس لو حد عملها بزرار «كاميرا الكليب». */
 const st=()=>{const o=OVR();if(o)return o.cam;const c=ownClip();if(c&&c.cam3)return c.cam3;return S.cam3||(S.cam3=def())};
 const KS=()=>{const o=OVR();if(o)return o.k||[];const c=ownClip();if(c&&c.cam3)return c.camK3||(c.camK3=[]);return S.camK3||(S.camK3=[])};
 let ease="ease";
 const EZ=k=>((typeof EASE!=="undefined"&&EASE[k])||[0,u=>u])[1];
 /* كل قيمة كاميرا لازم تبقى رقم. مشروع محفوظ من نسخة قديمة (أو كاميرا ناقصة خاصية)
    كانت بتخلّي القيمة undefined، فالمصفوفة تطلع NaN والكادر يبقى أسود بالكامل.
    هنا أي قيمة ناقصة أو مش رقم بترجع لقيمتها الافتراضية. */
 const DEF0=def();
 /* نسخ قراءة بس: الرسم والواجهة والتصدير والبصمة ما بيعملوش كاميرا على المشروع.
    قبل كده st() كانت بتكتب S.cam3=def() أول قراءة، فالسجل يشوف «تعديل كاميرا»
    من غير أي دوسة من المستخدم. الكتابة لسه في st()/KS() بتاعت الأزرار. */
 const stR=()=>{const o=OVR();if(o)return o.cam;const c=ownClip();if(c&&c.cam3)return c.cam3;return S.cam3||DEF0};
 const ksR=()=>{const o=OVR();if(o)return o.k||[];const c=ownClip();if(c&&c.cam3)return c.camK3||[];return S.camK3||[]};
 const san=(src,out)=>{out=out||{};for(const p in PR){const v=src?src[p]:undefined;out[p]=(v==null||!isFinite(+v))?DEF0[p]:+v}return out};
 function at(t){const b=stR(),k=ksR();const o=san(b);if(!k.length)return o;
  const s=k.slice().sort((a,c)=>a.t-c.t);
  if(t<=s[0].t)return san(s[0].v,o);const L=s[s.length-1];if(t>=L.t)return san(L.v,o);
  for(let i=0;i<s.length-1;i++){const a=s[i],c=s[i+1];if(t>=a.t&&t<=c.t){const u=EZ(a.e)((t-a.t)/Math.max(1e-6,c.t-a.t));const va=san(a.v),vb=san(c.v);for(const p in PR)o[p]=va[p]+(vb[p]-va[p])*u;return o}}
  return san(L.v,o)}
 /* القراءة بتعدّي على الحد الآمن: أي رسم أو واجهة أو تصدير بياخد زاوية جوّه الحد،
    فالمشروع القديم ما يفضلش مكسور حتى لو الكاميرا المحفوظة فيه فوق الحد. */
 const _atRaw=at;
 at=function(t){const o=_atRaw(t);try{if(!nocap()&&!orbitLike())o.az=capAz(o.az,o.d,o.fov)}catch(e){}return o};
 const on=()=>{const o=OVR();if(o)return !!(o.cam&&o.cam.on);const c=ownClip();return !!((c&&c.cam3&&c.cam3.on)||(S.cam3&&S.cam3.on))};
 // ---- رياضيات ----
 const mul=(a,b)=>{const o=new Float32Array(16);for(let i=0;i<4;i++)for(let j=0;j<4;j++){let s=0;for(let k=0;k<4;k++)s+=a[k*4+j]*b[i*4+k];o[i*4+j]=s}return o};
 const nrm=v=>{const l=Math.hypot(v[0],v[1],v[2])||1;return[v[0]/l,v[1]/l,v[2]/l]};
 const crs=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
 function viewProj(cm,w,h){const d0=(h/2)/Math.tan(cm.fov*R/2),D=d0*cm.d,el=Math.max(-89,Math.min(89,cm.el))*R,az=cm.az*R;
  const T=[cm.tx,cm.ty,cm.tz],E=[T[0]+D*Math.sin(az)*Math.cos(el),T[1]+D*Math.sin(el),T[2]+D*Math.cos(az)*Math.cos(el)];
  const f=nrm([T[0]-E[0],T[1]-E[1],T[2]-E[2]]);let r=nrm(crs(f,[0,1,0]));let u=crs(r,f);
  const cr=Math.cos(cm.roll*R),sr=Math.sin(cm.roll*R);const r2=[r[0]*cr+u[0]*sr,r[1]*cr+u[1]*sr,r[2]*cr+u[2]*sr],u2=[-r[0]*sr+u[0]*cr,-r[1]*sr+u[1]*cr,-r[2]*sr+u[2]*cr];
  const V=new Float32Array([r2[0],u2[0],-f[0],0, r2[1],u2[1],-f[1],0, r2[2],u2[2],-f[2],0, -(r2[0]*E[0]+r2[1]*E[1]+r2[2]*E[2]),-(u2[0]*E[0]+u2[1]*E[1]+u2[2]*E[2]),(f[0]*E[0]+f[1]*E[1]+f[2]*E[2]),1]);
  const n=d0*.04,fa=d0*40,t=1/Math.tan(cm.fov*R/2),a=w/h;
  const P=new Float32Array([t/a,0,0,0, 0,t,0,0, 0,0,(fa+n)/(n-fa),-1, 0,0,2*fa*n/(n-fa),0]);
  return{VP:mul(P,V),V,E}}
 function model(w,h,z,rx,ry,tx,ty){const cx=Math.cos(rx*R),sx=Math.sin(rx*R),cy=Math.cos(ry*R),sy=Math.sin(ry*R);
  // M = T(z) * Ry * Rx * S(w,h)
  const Rx=[1,0,0,0, 0,cx,sx,0, 0,-sx,cx,0, 0,0,0,1],Ry=[cy,0,-sy,0, 0,1,0,0, sy,0,cy,0, 0,0,0,1];
  const Sc=[w,0,0,0, 0,h,0,0, 0,0,1,0, 0,0,0,1],Tm=[1,0,0,0, 0,1,0,0, 0,0,1,0, +(tx||0),+(ty||0),z,1];
  return mul(new Float32Array(Tm),mul(new Float32Array(Ry),mul(new Float32Array(Rx),new Float32Array(Sc))))}
 /* ===== ثبات المقاس (proj) — الطبقة تزحلق بعمقها ومقاسها على الشاشة ما يتغيّرش =====
    التعويض القديم كان بيقيس عرض الحافة السفلية بعد الدوران (scrW) ويقسم عليه،
    فالدوران كان بيتحوّل تكبير/تصغير: ٢٠٠ → ٧٥ → ٧ بكسل، وكل عمق بيطلع بمقاس مختلف.
    الصح: الطبقة تفضل موازية للكادر (أساس الكاميرا نفسها = billboard)، والمقاس يتعوّض
    بنسبة العمق في مركزها بس (w1/w0) — العمق لوحده، مش الدوران ولا الميل.
    النتيجة: الطبقة بتزحلق بعمقها (parallax حقيقي) وحجمها ثابت في كل الزوايا،
    وطبقة العمق صفر بتفضل بمقاسها بالظبط لأن نسبة العمق عندها = ١.
    الدوران الذاتي (rx/ry) بيفضل شغال، بس متعلّق بالكادر مش بالكاميرا. */
 function projMatrix(vp,w,h,z,rx,ry,x3,y3,sc3){
  const VP=vp.VP,V=vp.V,dep=(px,py,pz)=>VP[3]*px+VP[7]*py+VP[11]*pz+VP[15];
  const w0=dep(x3,y3,0),w1=dep(x3,y3,z);
  if(!(w0>1e-3)||!(w1>1e-3))return null;          /* مركز الطبقة ورا الكاميرا — نسيب المصفوفة العادية */
  const k=Math.max(.05,Math.min(20,w1/w0));
  /* أساس الكاميرا في العالم = منقول مصفوفة العرض (أعمدة V[0..2] يمين، V[4..6] فوق، V[8..10] -قدام) */
  const Rc=new Float32Array([V[0],V[4],V[8],0, V[1],V[5],V[9],0, V[2],V[6],V[10],0, 0,0,0,1]);
  const cx=Math.cos(rx*R),sx=Math.sin(rx*R),cy=Math.cos(ry*R),sy=Math.sin(ry*R);
  const Rx=[1,0,0,0, 0,cx,sx,0, 0,-sx,cx,0, 0,0,0,1],Ry=[cy,0,-sy,0, 0,1,0,0, sy,0,cy,0, 0,0,0,1];
  const Sc=[w*k*sc3,0,0,0, 0,h*k*sc3,0,0, 0,0,1,0, 0,0,0,1],Tm=[1,0,0,0, 0,1,0,0, 0,0,1,0, x3,y3,z,1];
  return mul(new Float32Array(Tm),mul(Rc,mul(new Float32Array(Ry),mul(new Float32Array(Rx),new Float32Array(Sc)))));
 }

 /* زوايا المستوى بعد الإسقاط في إحداثيات NDC (الكادر من -1 لـ1). */
 const quadOfV=(M,vpX)=>{const a=mul(vpX.VP,M);
  const pj=(x,y)=>{const Wp=a[3]*x+a[7]*y+a[15];if(!isFinite(Wp)||Math.abs(Wp)<1e-6)return null;return[(a[0]*x+a[4]*y+a[12])/Wp,(a[1]*x+a[5]*y+a[13])/Wp]};
  const q=[pj(-.5,-.5),pj(.5,-.5),pj(.5,.5),pj(-.5,.5)];
  return q.every(Boolean)?q:null};
 /* نقطة جوّه مضلع محدّب؟ (كل حروف المضلع في نفس الجانب) */
 const inQuad=(Q,P)=>{let pos=0,neg=0;
  for(let i=0;i<4;i++){const A=Q[i],B=Q[(i+1)%4];
   const d=(B[0]-A[0])*(P[1]-A[1])-(B[1]-A[1])*(P[0]-A[0]);
   if(d>1e-9)pos++;else if(d<-1e-9)neg++}
  return !(pos&&neg)};
 const FC4=[[-1,-1],[1,-1],[1,1],[-1,1]];
 /* المستوى مغطّي الكادر كله؟ (أربع كورنرات الكادر جوّاه) — ده الاختبار الحقيقي،
    مش حساب مساحة ولا عرض/ارتفاع: المدار بيلف المستوى والمنظور بيقصّر حرف ويسطّح التاني. */
 const coversFrame=(M,vpX)=>{const Q=quadOfV(M,vpX);if(!Q)return false;
  for(const P of FC4)if(!inQuad(Q,P))return false;return true};
 /* ---- أوفرسكان ثابت للطبقة اللي بتغطي الكادر ----
    المدار بيلف المستوى، والمنظور بيصغّر الحرف البعيد ويكبّر الحرف القريب. يعني حتى لو
    الطبقة مقاس الكادر بالظبط، الحرف البعيد بيسيب كورنر أسود. الحل: نكبّر الطبقة بمقدار
    ثابت — بيتحسب مرة واحدة للكليب كله من كيفريمات الكاميرا (عينات على الكيفريمات + نص
    الطريق بينهم + أطراف الكليب) وبعد كده بيتطبق على كل الفريمات. مش حل هندسي لكل فريم:
    ده كان بيعمل تقطيع في المقاس مع كل حركة، وتكلفته في كل فريم.
    الحساب مش تقريبي: لكل كورنر من كورنرات الكادر بنشوف شعاعه بيقطع مستوى الطبقة فين،
    وبعدها بنحسب التكبير اللي يخلي النقطة دي جوّه حدود الطبقة. 1/cos(الزاوية) مش كفاية
    لأن المنظور بيسطّح الحرف البعيد أكتر من cos (الحرف القريب بيكبر والحرف البعيد بيصغر).
    COV_MAX سقف التمدد (جودة الصورة): فوقه بنقف وبنحذر في اللوحة.
    الطبقة الصغيرة (لوجو/شكل) مقاسها مقصود فمش بتاخد أوفرسكان — بس اللي بتغطي الكادر. */
 const COV_MAX=4;
 const covCache=new WeakMap();
 const NEUT={on:true,az:0,el:0,d:1,roll:0,fov:50,tx:0,ty:0,tz:0};
 const sc3of=P=>(P.sc3==null||!isFinite(+P.sc3)||+P.sc3<=0)?1:+P.sc3;
 const zof=(c,P)=>{const tr=S.tracks.find(x=>x.id===c.track),ti=Math.max(0,S.tracks.indexOf(tr));return (P.z3||0)+(S.tracks.length-ti)*.02};
 /* محاور المستوى في العالم (R = Ry*Rx زي model) */
 const axesOf=(rx,ry)=>{const cx=Math.cos(rx*R),sx=Math.sin(rx*R),cy=Math.cos(ry*R),sy=Math.sin(ry*R);
  return {e1:[cy,0,-sy],e2:[sx*sy,cx,sx*cy]}};
 /* أقل تكبير يخلّي الطبقة تغطي الكادر عند كاميرا معيّنة.
    لكل كورنر كادر: بنحل تقاطع شعاعه مع مستوى الطبقة (إحداثيات محلية u,v)، والتكبير
    المطلوب = أكبر (2|u|/w , 2|v|/h) على الكورنرات الأربعة. Infinity = مش ممكن تغطية
    (المدار عدّى الحد اللي الطبقة عنده بتختفي، أو الشعاع بيقطع المستوى ورا الكاميرا). */
 const kNeed=(vpX,w,h,z,rx,ry,x3,y3)=>{const V=vpX.VP,{e1,e2}=axesOf(rx,ry);
  const lin=(P)=>[V[0]*P[0]+V[4]*P[1]+V[8]*P[2], V[1]*P[0]+V[5]*P[1]+V[9]*P[2], V[3]*P[0]+V[7]*P[1]+V[11]*P[2]];
  const C0=[V[0]*x3+V[4]*y3+V[8]*z+V[12], V[1]*x3+V[5]*y3+V[9]*z+V[13], V[3]*x3+V[7]*y3+V[11]*z+V[15]];
  const L1=lin(e1),L2=lin(e2);
  let k=1;
  for(const c of FC4){const nx=c[0],ny=c[1];
   const a11=L1[0]-nx*L1[2], a12=L2[0]-nx*L2[2], b1=nx*C0[2]-C0[0];
   const a21=L1[1]-ny*L1[2], a22=L2[1]-ny*L2[2], b2=ny*C0[2]-C0[1];
   const det=a11*a22-a12*a21;
   if(!isFinite(det)||Math.abs(det)<1e-9)return Infinity;
   const u=(b1*a22-b2*a12)/det, v=(a11*b2-a21*b1)/det;
   const wp=C0[2]+u*L1[2]+v*L2[2];
   if(!(wp>1e-6))return Infinity;               /* نقطة التقاطع ورا الكاميرا */
   const kk=Math.max(2*Math.abs(u)/Math.max(1e-6,w),2*Math.abs(v)/Math.max(1e-6,h));
   if(kk>k)k=kk}
  return k};
 /* الطبقة بتغطي الكادر في وضعها الأساسي (كاميرا محايدة، عمق صفر)؟ العنصر الصغير لأ. */
 const isCoverClip=(c,P,w,h)=>{
  /* التغطية (أوفرسكان) لطبقة محتواها بيغطي الكادر فعلًا: خلفية أو ميديا أو مشهد ستوديو.
     قبل كده أي كليب مستواه بمقاس الكادر كان بيتعامل كطبقة تغطية — حتى النص والشكل
     اللي محتواهم صغير جوّه المستوى — فكانوا بيتكبّروا مع لفّة الكاميرا بدل ما يزحلقوا. */
  const ty=(c&&c.type)||"";if(ty!=="media"&&ty!=="bg"&&ty!=="studio")return false;
  const sc3=sc3of(P),x3=+(P.x3||0),y3=+(P.y3||0);
  return coversFrame(model(w*sc3,h*sc3,0,P.rx||0,P.ry||0,x3,y3),viewProj(NEUT,w,h))};
 const covTimes=c=>{const t0=+c.start||0,t1=t0+(+c.dur||1);let ts=[t0,t1];
  try{for(const k of KS()){const kt=+k.t;if(kt>t0&&kt<t1)ts.push(kt)}}catch(e){}
  ts.sort((a,b)=>a-b);const md=[];for(let i=0;i<ts.length-1;i++)md.push((ts[i]+ts[i+1])/2);
  ts=ts.concat(md).sort((a,b)=>a-b);
  if(ts.length>13){const o=[];for(let i=0;i<13;i++)o.push(ts[Math.round(i*(ts.length-1)/12)]);return o}
  return ts};
 /* البصمة: أي تغيير في كيفريمات الكاميرا أو في مقاس/عمق/ميل الطبقة بيلغي الحساب */
 const covSig=(c,P,w,h)=>{let s="";try{s=KS().map(a=>[(+a.t||0).toFixed(2),(+a.v.az||0).toFixed(1),(+a.v.el||0).toFixed(1),(+a.v.d||1).toFixed(2),(+a.v.roll||0).toFixed(1),(+a.v.fov||50).toFixed(0),(+a.v.tx||0).toFixed(0),(+a.v.ty||0).toFixed(0),(+a.v.tz||0).toFixed(0)].join(",")).join(";")}catch(e){}
  /* كاميرا من غير كيفريمات: قيمها الثابتة لازم تكون في البصمة، وإلا التكبير المحسوب
     عند زاوية قديمة بيفضل متخزّن والكورنرات تفضل سودة على زوايا التكبير بتاعها كفاية. */
  let bs="";try{const b=stR();if(!ksR().length&&b)bs=[(+b.az||0).toFixed(1),(+b.el||0).toFixed(1),(+b.d||1).toFixed(2),(+b.fov||50).toFixed(0),(+b.tx||0).toFixed(0),(+b.ty||0).toFixed(0),(+b.tz||0).toFixed(0),(+b.proj||0)].join(",")}catch(e){}
  return [w,h,sc3of(P),(P.z3||0),(P.x3||0),(P.y3||0),(P.rx||0),(P.ry||0),S.tracks.length,bs].join("|")+"#"+s};
 const covCalc=(c,P,w,h)=>{if(!isCoverClip(c,P,w,h))return {need:1,k:1,tmax:+S.t||0};
  let need=1,tmax=+c.start||0,worst=0;
  for(const tt of covTimes(c)){const Q=frag(c,tt),cm=at(tt);
   const kk=kNeed(viewProj(cm,w,h),w,h,zof(c,Q),Q.rx||0,Q.ry||0,+(Q.x3||0),+(Q.y3||0));
   const tilt=Math.abs(Math.cos((+cm.az||0)*R)*Math.cos((+cm.el||0)*R));
   if(kk>need){need=kk;tmax=tt;worst=tilt}}
  if(!isFinite(need))need=400;
  if(need<1)need=1;
  return {need,k:Math.min(COV_MAX,need),tmax}};
 const covK=(c,P,w,h)=>{if(!isCoverClip(c,P,w,h))return 1;
  const sig=covSig(c,P,w,h),e=covCache.get(c);if(e&&e.sig===sig)return e.k;
  const r=covCalc(c,P,w,h);
  covCache.set(c,{sig,k:r.k});return r.k};
 /* معلومات الأوفرسكان للكليب المحدد — اللوحة بتستخدمها عشان تقول للمستخدم كام التكبير
    المطلوب وهل وصل للسقف. بترجع null لو الطبقة مش طبقة تغطية (لوجو/شكل صغير). */
 function coverInfo(){try{
  const c=ownClip();if(!c||!c.p||!c.p.d3)return null;
  const w=Math.max(2,+S.w||1280),h=Math.max(2,+S.h||720),P=frag(c,+S.t||0);
  if(!isCoverClip(c,P,w,h))return null;
  const r=covCalc(c,P,w,h);
  let ang=0;
  for(const tt of covTimes(c)){const cm=at(tt),d=Math.abs(Math.cos((+cm.az||0)*R)*Math.cos((+cm.el||0)*R));
   const a2=Math.acos(Math.max(0,Math.min(1,d)))/R;if(a2>ang)ang=a2}
  /* أقصى مدار آمن للطبقة دي: أكبر زاوية لسه التكبير بتاعها جوّه السقف.
     بندوّر عليها بالتنصيف على نفس الحساب (الزاوية بتزوّد التكبير بشكل مطّرد). */
  let safeAng=null;
  if(r.need>COV_MAX+.01){
   const Q=frag(c,r.tmax),base=at(r.tmax);
   let lo=0,hi=ang;
   for(let i=0;i<14;i++){const mid=(lo+hi)/2;
    const cm=Object.assign({},base,{az:mid});
    const kk=kNeed(viewProj(cm,w,h),w,h,zof(c,Q),Q.rx||0,Q.ry||0,+(Q.x3||0),+(Q.y3||0));
    if(kk<=COV_MAX)lo=mid;else hi=mid}
   safeAng=lo;
  }
  return {need:r.need,k:r.k,ang,capped:r.need>r.k+.01,safeAng};
 }catch(e){return null}}
 /* ===== حد المدار الآمن — مقاس بالبكسل، مش بحساب هندسي =====
    كل رقم في الجدول ده = آخر زاوية سواد الكورنرات فيها صفر بالبكسل، على فريم مرسوم
    فعليًا (renderNow → draw → CAM3.render) بطبقة بتغطي الكادر، أربع كورنرات ١٦٠×١٦٠
    على الدقة الكاملة. الأداة: tools/cam3-safe-angle.mjs (بتعيد نفس الأرقام).
    الحساب الهندسي (1/cos) اتجرب قبل كده وطلع أرقام مش مطابقة للفريم، عشان المنظور
    بيسطّح الحرف البعيد أكتر من cos — فالمصدر هنا البكسل.
    الصفوف = نسبة الكادر (عرض/ارتفاع) · الأعمدة = [q, الحد] و q = d/(2·tan(fov/2))
    يعني المسافة (dolly) ومجال الرؤية داخلين في نفس المحور. */
 const SAFE_T=[
  {a:0.5625,p:[[0.214,72],[0.322,71],[0.483,69],[0.751,65],[1.072,61],[1.608,54],[2.681,38],[4.289,0]]}, /* 9:16 */
  {a:0.8000,p:[[0.214,66],[0.322,65],[0.483,63],[0.751,60],[1.072,56],[1.608,49],[2.681,33],[4.289,0]]}, /* 4:5  */
  {a:1.0000,p:[[0.214,62],[0.322,61],[0.483,59],[0.751,55],[1.072,51],[1.608,45],[2.681,30],[4.289,0]]}, /* 1:1  */
  {a:1.3333,p:[[0.214,58],[0.322,54],[0.483,51],[0.751,47],[1.072,45],[1.608,37],[2.681,26],[4.289,0]]}, /* 4:3  */
  {a:1.7778,p:[[0.214,48],[0.322,47],[0.483,45],[0.751,42],[1.072,39],[1.608,33],[2.681,21],[4.289,0]]}, /* 16:9 */
  {a:2.3333,p:[[0.214,44],[0.322,39],[0.483,35],[0.751,33],[1.072,32],[1.608,26],[2.681,17],[4.289,0]]}  /* 21:9 */
 ];
 const qOf=(d,fov)=>Math.max(.01,(+d||1)/(2*Math.tan(Math.max(10,Math.min(150,+fov||50))*R/2)));
 const interpQ=(pts,q)=>{if(q<=pts[0][0])return pts[0][1];
  for(let i=0;i<pts.length-1;i++){const A=pts[i],B=pts[i+1];
   if(q>=A[0]&&q<=B[0]){const u=(q-A[0])/Math.max(1e-6,B[0]-A[0]);return A[1]+(B[1]-A[1])*u}}
  return pts[pts.length-1][1]};
 /* الحد الآمن لزاوية المدار عند مقاس كادر ومسافة ومجال رؤية معيّنين.
    بين الصفوف بنعمل استقراء خطي (وميل الصف الأخير بيتكمل بره الجدول). */
 function safeAz(w,h,d,fov){w=Math.max(2,+w||1280);h=Math.max(2,+h||720);const a=w/h,q=qOf(d,fov);
  const L=SAFE_T.map(r=>({a:r.a,v:interpQ(r.p,q)}));
  let v;
  if(a<=L[0].a){const m=(L[1].v-L[0].v)/(L[1].a-L[0].a);v=L[0].v+(a-L[0].a)*m}
  else if(a>=L[L.length-1].a){const n=L.length,m=(L[n-1].v-L[n-2].v)/(L[n-1].a-L[n-2].a);v=L[n-1].v+(a-L[n-1].a)*m}
  else{v=L[0].v;for(let i=0;i<L.length-1;i++){if(a>=L[i].a&&a<=L[i+1].a){const u=(a-L[i].a)/(L[i+1].a-L[i].a);v=L[i].v+(L[i+1].v-L[i].v)*u;break}}}
  return Math.max(0,Math.round(v))}
 /* خطاف اختبار: بيطفي الحد عشان نقيس إنه مش متساهل (صورة عند الحد + ١°) */
 const nocap=()=>!!window.__C3NOCAP;
 const capAz=(v,d,fov)=>nocap()?(+v||0):Math.max(-safeAz(S.w,S.h,d,fov),Math.min(safeAz(S.w,S.h,d,fov),+v||0));
 /* مدار متعمد (زرار «مدار 360°» أو أي حركة بتلف أكتر من نص لفة) مش داخل تحت الحد:
    ده مش زاوية ثابتة غلط، ده تحريك مقصود والطبقة بتلف حوالين نفسها. */
 const orbitLike=()=>{const k=KS();if(k.length<2)return false;let mn=1e9,mx=-1e9;
  for(const a of k){const v=+a.v.az||0;if(v<mn)mn=v;if(v>mx)mx=v}return (mx-mn)>180};
 /* الزاوية المخزّنة نفسها بتنزل للحد لما المقاس أو المسافة يتغيّروا — مش بس المعروض.
    من غير كده مشروع قديم محفوظ على ٦٠° في 16:9 يفضل أسود في الكورنرات للأبد. */
 function capStore(){try{if(nocap())return;const b=stR();if(!b||b===DEF0||ksR().length)return;
  const L=safeAz(S.w,S.h,b.d,b.fov),a=+b.az||0;if(Math.abs(a)>L)b.az=(a<0?-1:1)*L}catch(e){}}
 // ---- WebGL ----
 let G=null,tried=false;
 function init(){if(G||tried)return G;tried=true;
  try{const c=document.createElement("canvas"),gl=c.getContext("webgl",{premultipliedAlpha:true,alpha:true,antialias:true,preserveDrawingBuffer:false});if(!gl)return null;
   const mk=(t,s)=>{const x=gl.createShader(t);gl.shaderSource(x,s);gl.compileShader(x);if(!gl.getShaderParameter(x,gl.COMPILE_STATUS))throw new Error(gl.getShaderInfoLog(x));return x};
   const p=gl.createProgram();gl.attachShader(p,mk(gl.VERTEX_SHADER,"attribute vec2 p;uniform mat4 m;uniform mat4 mw;varying vec2 uv;varying vec3 vw;void main(){uv=vec2(p.x+.5,.5-p.y);vw=(mw*vec4(p,0.,1.)).xyz;gl_Position=m*vec4(p,0.,1.);}"));
   gl.attachShader(p,mk(gl.FRAGMENT_SHADER,"precision mediump float;varying vec2 uv;varying vec3 vw;uniform sampler2D t;uniform float a;uniform float fl;uniform vec3 lp;uniform vec3 lc;uniform vec3 ld;uniform vec4 lk;uniform float lsh;uniform float lon;void main(){vec2 q=uv;if(fl>0.5)q.x=1.0-q.x;vec4 c=texture2D(t,q)*a;if(c.a<.003)discard;if(lon>0.5){float d=distance(vw,lp);float at=clamp(1.0-d/max(lk.y,1.0),0.0,1.0);at*=at;float co=1.0;if(lk.w>-1.5){co=smoothstep(lk.w,lk.z,dot(normalize(vw-lp),ld));}float k=lk.x*at*co;c.rgb*=vec3(1.0-lsh*(1.0-at))+k*lc;}gl_FragColor=c;}"));
   gl.linkProgram(p);if(!gl.getProgramParameter(p,gl.LINK_STATUS))throw new Error("link");
   const b=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,b);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-.5,-.5,.5,-.5,-.5,.5,.5,.5]),gl.STATIC_DRAW);
   G={c,gl,p,b,m:gl.getUniformLocation(p,"m"),mw:gl.getUniformLocation(p,"mw"),a:gl.getUniformLocation(p,"a"),fl:gl.getUniformLocation(p,"fl"),lp:gl.getUniformLocation(p,"lp"),lc:gl.getUniformLocation(p,"lc"),ld:gl.getUniformLocation(p,"ld"),lk:gl.getUniformLocation(p,"lk"),lsh:gl.getUniformLocation(p,"lsh"),lon:gl.getUniformLocation(p,"lon"),tex:[],lay:[],loc:gl.getAttribLocation(p,"p")}}catch(e){console.error("cam3d gl",e);G=null}
  return G}
 const frag=(c,t)=>c.kf?Object.assign({},c.p,kfP(c,t-c.start)):c.p;
 function strip(c){const k=c.kf?Object.assign({},c.kf):null;if(k){delete k.rx;delete k.ry;delete k.z3}const p=Object.assign({},c.p,{rx:0,ry:0});return Object.assign({},c,{p,kf:k&&Object.keys(k).length?k:null})}

 /* ---- التركيز التلقائي: مين الكليب اللي الكاميرا رايحة عليه دلوقتي؟ ----
    dofF كان رقم ثابت بيتظبط بالإيد: أول ما الكاميرا تتحرك، الكليب اللي رايحة عليه
    يطلع مايع واللي وراه حاد. هنا مسافة التركيز بتتحسب كل فريم من المشهد نفسه:
    الكليب اللي نقطة تصويب الكاميرا (tx,ty,tz) أقرب له في العالم هو اللي بيتظبط
    عليه الفوكس، والكليب المعلّم «موضوع التركيز» (p.focus) بياخد الأولوية.
    مفتاح التشغيل dofAF قاعد على كاميرا المشروع مش على الكيفريم، عشان بريسيتات
    عائلة «عمق الميدان» تسحب التركيز بنفسها وتطفي التتبع بدل ما الاتنين يتعارضوا.
    القراءة هنا مابتولّدش أي حالة: st() بترجّع الكاميرا الموجودة بس. */
 let LASTFOCUS={z:0,id:null,auto:true,name:""};
 const afOn=()=>{let v=1;try{const b=stR();if(b&&b.dofAF!=null&&isFinite(+b.dofAF))v=+b.dofAF}catch(e){}return v>=.5};
 function focusZ(cm,items){
  if(!afOn()){LASTFOCUS={z:+cm.dofF||0,id:null,auto:false,name:""};return LASTFOCUS}
  const tx=+cm.tx||0,ty=+cm.ty||0,tz=+cm.tz||0;
  const pick=only=>{let best=null,bd=1e18;
   for(const it of items){const P=it.P||{};if(only&&!P.focus)continue;
    const x=+(P.x3||0),y=+(P.y3||0),z=+(it.z||0);
    const d=Math.sqrt((x-tx)*(x-tx)+(y-ty)*(y-ty)+(z-tz)*(z-tz));
    if(d<bd){bd=d;best=it}}
   return best};
  const it=pick(true)||pick(false);
  if(!it){LASTFOCUS={z:tz,id:null,auto:true,name:""};return LASTFOCUS}
  const c=it.c||{};
  LASTFOCUS={z:+(it.z||0),id:c.id,auto:true,name:String(c.name||c.cap||c.text||(c.p&&(c.p.txt||c.p.cap||c.p.title))||("طبقة "+(c.track||""))).replace(/\s+/g," ").slice(0,26)};
  return LASTFOCUS;
 }
 // بترسم فريم 3D واحد على كانفس WebGL وبترجّع الكانفس (أو null لو WebGL مش متاح)
 let MBA=null;
 /* آخر مصفوفة رسم فعلية لكل طبقة. الرسم بيحسب تكبير التغطية وثبات المقاس جوّاه،
    فإعادة حسابها برّه بتطلع فرق بسيط بيكبر مع العمق. اللي بيحتاج مكان العنصر
    بالظبط (زي «الكاميرا تروح على العنصر») بياخد الرقم اللي الفريم اترسم بيه. */
 const LASTM=new Map();
 /* جودة موشن البلر: 0 = تلقائي (8 عيّنات وقت التشغيل، 16 عند الوقوف)، 1 = عالي (16 دايمًا).
    التصدير بيستخدم عالي مهما كان الاختيار: التصدير مش محتاج 60 فريم — محتاج أحسن صورة. */
 let MBQ=0;try{MBQ=(localStorage.getItem("goby_mbq")==="1")?1:0}catch(e){}
 function drawGL(ctx,list,t,w,h){const g=init();if(!g)return null;const gl=g.gl,cw=ctx.canvas.width,ch=ctx.canvas.height;
  if(g.c.width!==cw||g.c.height!==ch){g.c.width=cw;g.c.height=ch}
  const cm=at(t),vp=viewProj(cm,w,h),nT=S.tracks.length;
  /* عمق الميدان (اختياري): الطبقات البعيدة عن مستوى التركيز بتتبلور، والقريبة منه بتفضل حادة.
     لما القوة = 0 مفيش أي فلتر خالص، فالسلوك القديم ما بيتغيرش ولا بيتحسب أي حاجة زيادة. */
  const dof=Math.max(0,Math.min(1,+cm.dof||0));
  /* عدسة: البُعد البؤري الأطول والفتحة الأوسع = عمق ميدان أقل وبلور أقوى (اتجاه فيزيائي صحيح).
     التأثير هنا على عمق الميدان بس؛ الكادر نفسه بيتحكم فيه مجال الرؤية fov. */
  const lensK=Math.max(.2,Math.min(4,(+cm.focal||35)/50)), apK=Math.max(.25,Math.min(4,4/Math.max(1,+cm.fnum||4)));
  /* إسقاط كاميرا (اختياري): الطبقة اللي على عمق بتتكبر بمقدار قسمة المنظور بالظبط،
     فمقاسها على الشاشة بيفضل زي ما هو وهي على عمقها. ده اللي بيخلي تفكيك الصورة
     لطبقات عمق يبان عمق حقيقي بدل ما يبان كل عنصر صغر/كبر لوحده. */
  const proj=(+cm.proj||0)>=.5;
  /* إضاءة 3D: مصدر واحد في فضاء العالم. المسافة والمخروط بيتحسبوا لكل بكسل في الشيدر،
     فالتدرّج بيبان على سطح الطبقة نفسها (زي سبوت على لوح) مش لون مسطح.
     الشدة = 0 بتخلي lon=0 والشيدر بيرجّع اللون الأصلي بالحرف — صفر تغيير في الشكل. */
  const lon=(+cm.lint||0)>0.001, LP=[+cm.lx||0,+cm.ly||0,+cm.lz||0];
  const aim=nrm([(+cm.tx||0)-LP[0],(+cm.ty||0)-LP[1],(+cm.tz||0)-LP[2]]);
  const coneD=Math.max(1,Math.min(90,+cm.lcone||90)), noCone=coneD>=89.5;
  const lci=noCone?-2:Math.cos(Math.min(coneD,coneD*.72)*R), lco=noCone?-3:Math.cos(coneD*R);
  const items=list.map((c,i)=>{const P=frag(c,t),tr=S.tracks.find(x=>x.id===c.track),ti=Math.max(0,S.tracks.indexOf(tr)),z=(P.z3||0)+(nT-ti)*.02;
   /* مقاس وموضع كل طبقة في العالم: sc3 (مقاس) وx3/y3 (إزاحة أفقية/رأسية بوحدات الكادر) */
   const sc3=(P.sc3==null||!isFinite(+P.sc3)||+P.sc3<=0)?1:+P.sc3, x3=+(P.x3||0), y3=+(P.y3||0);
   let M=model(w*sc3,h*sc3,z,P.rx||0,P.ry||0,x3,y3);
   /* قاعدة التغطية: الطبقة اللي بتغطي الكادر لازم تفضل مغطية عند أي عمق وعند أي مدار.
      التكبير رقم ثابت للكليب كله (covK) — بيتحسب من الكيفريمات مرة واحدة، فالحركة
      بتفضل ناعمة من غير تقطيع في المقاس، والكورنرات ما بتفضاش في أي فريم. */
   {const kq=covK(c,P,w,h);
    if(kq>1.0005)M=model(w*kq*sc3,h*kq*sc3,z,P.rx||0,P.ry||0,x3,y3);
    else if(proj){const M2=projMatrix(vp,w,h,z,P.rx||0,P.ry||0,x3,y3,sc3);if(M2)M=M2}}
   const mv=mul(vp.V,M),depth=mv[14];LASTM.set(c.id,M);return{c,M,depth,op:tr&&tr.op!==undefined?tr.op:1,P,z}}).sort((a,b)=>a.depth-b.depth);
  /* التركيز بيتحسب بعد ما الطبقات اتجمعت: القرار على الكليب الأقرب لنقطة التصويب */
  const fz=focusZ(cm,items).z;
  gl.viewport(0,0,cw,ch);gl.clearColor(0,0,0,0);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
  gl.useProgram(g.p);gl.enable(gl.DEPTH_TEST);gl.depthFunc(gl.LEQUAL);gl.enable(gl.BLEND);gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA);
  gl.bindBuffer(gl.ARRAY_BUFFER,g.b);gl.enableVertexAttribArray(g.loc);gl.vertexAttribPointer(g.loc,2,gl.FLOAT,false,0,0);
  if(lon){gl.uniform3f(g.lp,LP[0],LP[1],LP[2]);gl.uniform3f(g.lc,+cm.lr||0,+cm.lg||0,+cm.lb||0);gl.uniform3f(g.ld,aim[0],aim[1],aim[2]);gl.uniform4f(g.lk,+cm.lint||0,Math.max(1,+cm.lrng||2600),lci,lco);gl.uniform1f(g.lsh,Math.max(0,Math.min(1,+cm.lshade||0)))}
  gl.uniform1f(g.lon,lon?1:0);
  items.forEach((it,i)=>{let lc=g.lay[i];if(!lc)lc=g.lay[i]=document.createElement("canvas");if(lc.width!==cw||lc.height!==ch){lc.width=cw;lc.height=ch}
   const x=lc.getContext("2d");x.setTransform(1,0,0,1,0,0);x.clearRect(0,0,cw,ch);x.setTransform(cw/w,0,0,cw/w,0,0);
   if(dof>0){const bz=Math.abs((it.z||0)-fz),kk=Math.min(1,bz/900),px=dof*kk*16*lensK*apK;x.filter=px>0.35?"blur("+px.toFixed(1)+"px)":"none"}
   /* سرعة كل طبقة لوحدها (اختياري): انزلاق بسرعة بكسل/ثانية لكل طبقة، فكل عمق
      يتحرك بمعدله هو جنب حركة الكاميرا. صفر = مفيش أي تغيير في الرسم. */
   const sp=+((it.c.p&&it.c.p.dspd)||0),spy=+((it.c.p&&it.c.p.dspdy)||0);
   try{if(sp||spy){const dt=t-(it.c.start||0);x.save();x.translate(sp*dt,spy*dt);drawClipMB(x,strip(it.c),t,w,h);x.restore()}
   else drawClipMB(x,strip(it.c),t,w,h)}catch(e){console.error("cam3d layer",e)}
   if(dof>0)x.filter="none";
   let tx=g.tex[i];if(!tx){tx=g.tex[i]=gl.createTexture()}gl.bindTexture(gl.TEXTURE_2D,tx);
   gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,true);gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,false);
   gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,lc);
   gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
   /* لو الطبقة ظهرها للكاميرا (مدار أكتر من 90°) بنعكس الإحداثي الأفقي في الشيدر،
      فالنص يتقري صح من الضهر بدل ما يطلع مقلوب — ده اللي بيحصل في مدار 360°. */
   {const M=it.M;const nx=M[8],ny=M[9],nz=M[10],cx=M[12],cy=M[13],cz=M[14];
    const E=vp.E||[0,0,0];const facing=nx*(E[0]-cx)+ny*(E[1]-cy)+nz*(E[2]-cz);
    gl.uniform1f(g.fl,facing<0?1:0)}
   gl.uniformMatrix4fv(g.m,false,mul(vp.VP,it.M));gl.uniformMatrix4fv(g.mw,false,it.M);gl.uniform1f(g.a,it.op);gl.drawArrays(gl.TRIANGLE_STRIP,0,4)});
  return g.c}
 /* موشن بلور كاميرا (اختياري): بيتحسب من سرعة الكاميرا نفسها على مدى الغالق،
    فالكاميرا الثابتة = مفيش بلور خالص مهما كانت القوة. بنجمع ٦ فريمات فرعية على
    كانفس تراكم ونعرضهم مرة واحدة. لما القوة = 0 بنرسم فريم واحد زي الأول بالظبط
    (نفس المسار القديم، مفيش أي حساب ولا حمل إضافي). */
 function render(ctx,list,t,w,h){
  const cw=ctx.canvas.width,ch=ctx.canvas.height;
  /* كانفس لسه من غير مقاس (بيحصل وقت تغيير مقاس المشروع والعرض بيرسم) كان بيرمي
     استثناء من drawImage ويوقف الفريم كله — نرجع false والطبقات ترسم عادي 2D. */
  if(!(cw>0)||!(ch>0))return false;
  const mb=Math.max(0,Math.min(1,+at(t).mblur||0));
  if(mb<=0){const c=drawGL(ctx,list,t,w,h);if(!c)return false;
   ctx.save();ctx.setTransform(1,0,0,1,0,0);ctx.drawImage(c,0,0,cw,ch);ctx.restore();return true}
  /* عدد الفريمات الفرعية من مسافة حركة الكاميرا جوّه مدى الغالق. 4 فريمات ثابتة كانت
     بتسيب أشباح متقطعة (خطوات باينة) في المدار السريع، والقياس على 60°/ث (5.4° جوّه
     الغالق) طلّع إن أقل عدد يبان ناعم هو 12 (≈0.45° بين كل عيّنة والتانية).
     السقف 16، ووقت التشغيل 8 (الفريم لازم يفضل سريع). البلور شغال بس لما mblur > 0. */
  const shut=mb*.09;
  let N=4;
  try{const a=at(t-shut/2),b=at(t+shut/2);
   const dAng=Math.abs((+b.az||0)-(+a.az||0))+Math.abs((+b.el||0)-(+a.el||0))+Math.abs((+b.roll||0)-(+a.roll||0));
   const dPos=Math.hypot((+b.tx||0)-(+a.tx||0),(+b.ty||0)-(+a.ty||0),(+b.tz||0)-(+a.tz||0));
   const dD=Math.abs((+b.d||1)-(+a.d||1))*1200;
   const capExp=!!(typeof window!=="undefined"&&window.__EXPORTING);
   const cap=capExp?16:(MBQ?16:((S&&S.playing)?8:16));
   N=Math.max(4,Math.min(cap,Math.ceil(Math.max(dAng/0.45,dPos/6,dD/6))));
  }catch(e){}
  if(!MBA||MBA.width!==cw||MBA.height!==ch){MBA=document.createElement("canvas");MBA.width=cw;MBA.height=ch}
  /* الجمع بـ lighter مش source-over: كل فريم فرعي بيضيف ألفا 1/N فالنتيجة ألفا 1 بالظبط
     ومتوسط حقيقي للفريمات. لو جمعنا بـ source-over الطبقات بتبقى شفافة جزئيًا (غلط). */
  const ax=MBA.getContext("2d");ax.setTransform(1,0,0,1,0,0);ax.globalCompositeOperation="source-over";ax.clearRect(0,0,cw,ch);
  ax.globalCompositeOperation="lighter";ax.globalAlpha=1/N;
  for(let k=0;k<N;k++){const c=drawGL(ctx,list,t+((k/(N-1))-.5)*shut,w,h);if(!c)return false;ax.drawImage(c,0,0,cw,ch)}
  ax.globalAlpha=1;ax.globalCompositeOperation="source-over";
  ctx.save();ctx.setTransform(1,0,0,1,0,0);ctx.drawImage(MBA,0,0,cw,ch);ctx.restore();return true}
 // ---- تحكم ----
 /* الكاميرا مالهاش تأثير غير على طبقات معلّمة 3D. لو مفيش ولا طبقة 3D، بنحوّل الطبقات المرئية (ميديا/نص/عناصر) لـ3D بعمق 0 عشان أي إعداد يبان فورًا. */
 function ensure3D(quiet){try{
  /* كل طبقة لسه مالهاش قرار 3D بتتعلّم 3D — مش بنقف عند أول طبقة معلّمة،
     وإلا أي فيديو يتضاف بعد ما الكاميرا اتشغّلت يفضل بره الكاميرا */
  const vis=S.clips.filter(c=>(c.type==="media"||c.type==="text"||c.type==="shape")&&!(c.p&&c.p.d3!==undefined));
  if(!vis.length)return;
  try{snap()}catch(e){}
  vis.forEach(c=>{c.p=c.p||{};c.p.d3=true;if(c.p.z3===undefined)c.p.z3=0});
  if(!quiet)try{toast("حوّلت "+vis.length+" طبقة لـ3D عشان الكاميرا تأثّر عليها")}catch(e){}
 }catch(e){}}
 function setVal(k,v){ensure3D();const b=st(),ks=KS();v=Math.max(PR[k][1]*(k==="az"?1:1),Math.min(PR[k][2],v));
  /* الحد الآمن: المنزلق ما يقبلش زاوية أكبر منه، وأي تغيير في المسافة أو المجال بيعيد الحد
     فبينزل الزاوية لو بقت فوقه */
  if(k==="az"){const c0=at(S.t);v=capAz(v,c0.d,c0.fov)}
  if(ks.length){const cur=at(S.t),o=ks.find(a=>Math.abs(a.t-S.t)<.04);if(o)o.v[k]=v;else{const nv=Object.assign({},cur);nv[k]=v;ks.push({t:+(S.t||0).toFixed(3),v:nv,e:ease});ks.sort((a,c)=>a.t-c.t)}}else b[k]=v;
  try{if(typeof _rSig!=="undefined")_rSig=""}catch(e){}
  if(k==="d"||k==="fov"){try{const a0=at(S.t),L=safeAz(S.w,S.h,a0.d,a0.fov);if(Math.abs(a0.az)>L)setVal("az",(a0.az<0?-1:1)*L)}catch(e){}}
  capStore();
  req()}
 function kfAdd(){const cur=at(S.t),ks=KS(),i=ks.findIndex(a=>Math.abs(a.t-S.t)<.04);const o={t:+(S.t||0).toFixed(3),v:Object.assign({},cur),e:ease};if(i>=0)ks[i]=o;else ks.push(o);ks.sort((a,c)=>a.t-c.t);req();paint();toast("كيفريم كاميرا 3D عند "+S.t.toFixed(2)+" ث")}
 function kfDel(){const ks=KS();let bi=-1,bd=9;ks.forEach((a,i)=>{const d=Math.abs(a.t-S.t);if(d<bd){bd=d;bi=i}});if(bi<0||bd>.35)return toast("مفيش كيفريم 3D قريب من المؤشر");ks.splice(bi,1);req();paint()}
 function orbit360(){const b=st();b.on=true;
  /* من غير كده الطبقات مش معلّمة 3D، والفلتر في draw() بيتخطاها فالكاميرا تتسجل من غير أثر */
  ensure3D();const base=at(S.t);
  const kf=[{t:0,v:Object.assign({},base,{az:0}),e:"lin"},{t:+(S.dur).toFixed(3),v:Object.assign({},base,{az:360}),e:"lin"}];
  /* المدار بيروح لكاميرا المشروع — كاميرا كليب خاصة بقت حاجة صريحة مش تلقائية */
  const ks=KS();ks.length=0;for(const k of kf)ks.push(k);
  req();paint();toast("مدار 360° كامل: بيبدأ ويرجع لنفس الزاوية")}

 /* ---- توحيد مكان الإعدادات: أي لوحة بتقعد في نفس مكان لوحة الخصائص وبنفس شكلها ---- */
 /* اللوحة مقفولة افتراضيًا وبتفتح بس بالكليك على زرارها.
    قبل كده أي نداء لـ paint() (تحميل مشروع، تغيير تاب، بريسيت) كان بيفتحها
    لأن dockPanel كان بيحط display:flex — فكانت بتظهر لوحدها في أوقات غريبة. */
 let OPEN=false;
 try{OPEN=localStorage.getItem("goby.cam3.open")==="1"}catch(e){OPEN=false}
 function setOpen(v){
  OPEN=!!v;
  try{localStorage.setItem("goby.cam3.open",OPEN?"1":"0")}catch(e){}
  if(!P)return;
  if(OPEN){dockPanel(P);P.style.display="flex"}else{P.style.display="none"}
 }
 function dockPanel(el){
  if(!el)return;
  const ins=document.getElementById("insp");
  let r=null;
  if(ins){const st=getComputedStyle(ins);if(st.display!=="none"&&ins.offsetParent!==null)r=ins.getBoundingClientRect()}
  const mob=window.innerWidth<=820;
  const bar=document.querySelector("#tlbar")||document.querySelector(".tlbar");
  let bh=0;try{bh=(bar&&bar.getBoundingClientRect().height)||0}catch(e){}
  el.style.position="fixed";
  el.style.direction="rtl";
  el.style.flexDirection="column";
  el.style.boxSizing="border-box";
  el.style.overflow="auto";el.style.webkitOverflowScrolling="touch";
  el.style.background="var(--p1,#141a2b)";
  el.style.border="1px solid var(--ln,#ffffff22)";
  el.style.borderRadius=mob?"14px 14px 0 0":"12px";
  el.style.padding="8px";
  el.style.boxShadow="0 12px 26px #000a";
  el.style.zIndex="86";
  if(r){
   let L=Math.round(r.left), T=Math.round(r.top), W=Math.round(r.width), H=Math.round(r.height);
   /* بانل الكاميرا 3D ميقعدش فوق لوحة الخصائص — ياخد مكانه جنبها على الشمال
      (لو مفيش مساحة، يفضل زي الأول) عشان الكنترولات تفضل قابلة للكليك */
   if(el.id==="cam3P"){
    const leftOf=Math.round(r.left)-W-8;
    if(leftOf>=8){ L=leftOf; H=Math.min(H,Math.round(window.innerHeight-T-8)) }
    /* مفيش مساحة على الشمال: بنحصر اللوحة في المساحة الفاضية ونصغّر عرضها بدل ما تقعد
       فوق لوحة الخصائص وتمنع الكليك عليها */
    else{ W=Math.min(W,Math.max(150,Math.round(r.left)-16)); L=8 }
   }
   el.style.left=L+"px";el.style.top=T+"px";
   el.style.right="auto";el.style.bottom="auto";
   el.style.width=W+"px";el.style.height=H+"px";
   el.style.maxHeight="none";
  }else{
   el.style.left="12px";el.style.right="12px";el.style.width="auto";
   el.style.bottom="0px";
   el.style.top="auto";
   el.style.height="auto";
   el.style.maxHeight=Math.round(window.innerHeight*0.45)+"px";
   el.style.borderRadius="0";
  }
 }
 try{window.DOCK=dockPanel}catch(e){}
 /* تغيير مقاس المشروع بيغيّر الحد الآمن، فالزاوية المخزّنة بتنزل للحد فورًا.
    من غير كده مشروع 16:9 محفوظ على ٤٥° يتفتح على 1:1 ويفضل أسود في الكورنرات. */
 try{if(typeof sizeCanvas==="function"&&!sizeCanvas.__c3cap){const _scz=sizeCanvas;sizeCanvas=function(){const r=_scz.apply(this,arguments);try{capStore()}catch(e){}return r};sizeCanvas.__c3cap=1}}catch(e){}

 // ---- واجهة ----
 let P=null,mouse=false,painted="";
 const signature=(b,cm,ks)=>JSON.stringify([clipMode(),ownClip()?.id,!!b.on,mouse,ks.length,cm]);
 function paint(){if(!P)return;capStore();if(OPEN)dockPanel(P);const b=stR(),cm=at(S.t),ks=ksR();
  painted=signature(b,cm,ks);
  /* أرقام الإضاءة بتحتاج منزلتين عشان التدرّج يبان في القيمة، وباقي الإعدادات زي ما هي */
  const decx=k=>(k==="d"||k==="lint"||k==="lshade")?2:0;
  const LKEYS=["lx","ly","lz","lint","lrng","lcone","lshade"];
  const lhex="#"+[cm.lr,cm.lg,cm.lb].map(v=>Math.round(Math.max(0,Math.min(1,+v||0))*255).toString(16).padStart(2,"0")).join("");
  /* سطر التغطية: كام الطبقة اتكبّرت عشان الكورنرات تفضل مليانة، وهل وصلنا للسقف */
  const _ci=coverInfo();
  const covRow=!_ci?"":(_ci.capped
   ?`<div id="c3cov" style="font-size:10.5px;color:#fbbf24;margin-top:6px;line-height:1.45">⚠️ المدار ${Math.round(_ci.ang)}° أوسع من اللي الطبقة تغطيه — قلّل المدار${_ci.safeAng!=null?(" لحد ≈"+Math.round(_ci.safeAng)+"°"):""} أو كبّر الطبقة.</div>`
   :`<div id="c3cov" style="font-size:10.5px;color:#7dd3a0;margin-top:6px">الكورنرات مليانة — الطبقة مكبّرة ×${_ci.k.toFixed(2)} (أقصى مدار في الكليب ${Math.round(_ci.ang)}°)</div>`);
  /* حد المدار الآمن للمقاس والمسافة الحاليين — مقاس بالبكسل (tools/cam3-safe-angle.mjs) */
  const limAz=safeAz(S.w,S.h,cm.d,cm.fov);
  const row=k=>{const isAz=k==="az",mn=isAz?-limAz:PR[k][1],mx=isAz?limAz:PR[k][2],val=isAz?Math.max(-limAz,Math.min(limAz,cm[k])):cm[k];
   const lab=isAz?(PR[k][0]+' <span style="color:#7dd3a0">· الحد الآمن '+limAz+'°</span>'):PR[k][0];
   return `<label style="display:flex;justify-content:space-between;font-size:11px;color:#cbd6ea;margin-top:5px"><span>${lab}</span><b id="c3v_${k}" style="direction:ltr">${(+val).toFixed(decx(k))}</b></label><div style="display:grid;grid-template-columns:minmax(50px,1fr) auto auto;align-items:center;gap:3px"><input type="range" data-c3="${k}" min="${mn}" max="${mx}" step="${PR[k][3]}" value="${val}"${k==="dofF"&&afOn()?' disabled style="width:100%;max-width:100%;opacity:.4"':' style="width:100%;max-width:100%"'}></div>`};
  P.innerHTML=`<div id="cam3Hdr" style="display:flex;align-items:center;gap:6px"><b style="font-size:13px;color:#fff">كاميرا 3D</b><span style="flex:1"></span><span style="font-size:10px;color:#8b9bb8">${ks.length} كيفريم</span><button class="ds-btn" id="c3x" style="min-width:32px;min-height:32px;padding:0 8px">×</button></div>
  <div style="display:flex;gap:6px;margin-top:6px"><button class="ds-btn" id="c3new" style="flex:1;font-size:10.5px">مشروع 3D جديد</button></div>
  <div style="display:flex;gap:6px;margin-top:6px"><button class="ds-btn" id="c3clip" style="flex:1;${clipMode()?'border-color:#4ade80;background:#0b2a1c;':''}font-size:10.5px">كاميرا الكليب</button><button class="ds-btn" id="c3proj" style="flex:1;${clipMode()?'':'border-color:#f59e0b;background:#2a1c07;'}font-size:10.5px">طبّق على المشروع كله</button></div>
  <label style="font-size:11px;color:#cbd6ea;display:block;margin-top:3px"><input type="checkbox" id="c3on" ${b.on?"checked":""}> تفعيل (الطبقات اللي عليها 3D بتدور حواليها)</label>
  <label style="font-size:11px;color:#cbd6ea;display:block;margin-top:3px"><input type="checkbox" id="c3ms" ${mouse?"checked":""}> تحكم بالماوس (سحب = مدار، Shift+سحب = تحريك، عجلة = قرب/بعد)</label>
  <label style="font-size:11px;color:#cbd6ea;display:block;margin-top:3px"><input type="checkbox" id="c3af" ${afOn()?"checked":""}> تركيز تلقائي — الفوكس يتبع الكليب اللي الكاميرا رايحة عليه</label>
  <div id="c3fz" style="font-size:10.5px;color:#8b9bb8;margin-top:2px">${afOn()?("الفوكس دلوقتي على: "+((LASTFOCUS.name||"—")+" · Z "+Math.round(LASTFOCUS.z))):("فوكس ثابت على Z "+Math.round(+cm.dofF||0))}</div>
  ${covRow}
  <div style="display:flex;gap:6px;align-items:center;margin-top:6px;font-size:10.5px;color:#9fb0cf"><span>جودة البلر</span><button class="ds-btn" id="c3q0" style="flex:1;font-size:10px;${MBQ?'':'border:2px solid #4ade80;background:#0b2a1c;font-weight:800;'}">${MBQ?'':'✓ '}تلقائي</button><button class="ds-btn" id="c3q1" style="flex:1;font-size:10px;${MBQ?'border:2px solid #4ade80;background:#0b2a1c;font-weight:800;':''}">${MBQ?'✓ ':''}عالي</button></div>
  <div style="font-size:9.5px;color:#7f8ea8;margin-top:2px">تلقائي: ٨ عيّنات وقت التشغيل و١٦ عند الوقوف · عالي: ١٦ دايمًا · التصدير بيستخدم عالي مهما كان الاختيار.</div>
  ${Object.keys(PR).filter(k=>LKEYS.indexOf(k)<0&&k!=="lr"&&k!=="lg"&&k!=="lb"&&k!=="dofAF").map(row).join("")}
  <div class="ds-sect" style="margin:10px 0 0;font-size:11px;color:#9fb0cf">إضاءة 3D</div>
  <div style="display:flex;gap:6px;align-items:center;margin-top:5px"><input type="color" id="c3lc" value="${lhex}" title="لون الإضاءة" style="width:46px;height:30px;padding:0;border-radius:8px;background:none;border:1px solid #ffffff26;flex:0 0 auto"><button class="ds-btn" id="c3lp" style="flex:1;font-size:10.5px">إضاءة جانبية</button><button class="ds-btn" id="c3lo" style="flex:1;font-size:10.5px">إطفاء</button></div>
  ${LKEYS.map(row).join("")}
  <div style="display:flex;gap:6px;margin-top:8px"><select id="c3e" class="ds-in" style="flex:1">${Object.keys(EASE).map(k=>`<option value="${k}" ${k===ease?"selected":""}>${EASE[k][0]}</option>`).join("")}</select><button class="ds-btn" id="c3k">+ كيفريم</button></div>
  <div style="display:flex;gap:6px;margin-top:6px"><button class="ds-btn" id="c3d" style="flex:1">حذف كيفريم</button><button class="ds-btn" id="c3c" style="flex:1">مسح الكل</button></div>
  <div style="display:flex;gap:6px;margin-top:6px"><button class="ds-btn" id="c3o" style="flex:1">مدار 360° كامل</button><button class="ds-btn" id="c3r" style="flex:1">إعادة ضبط</button></div>`;
  const q=s=>P.querySelector(s);
  const c3x=q("#c3x");if(c3x)c3x.onclick=()=>{setOpen(false)};
  const c3n=q("#c3new");if(c3n)c3n.onclick=()=>{try{start3D()}catch(e){toast("مشروع 3D مش جاهز")}};
  const setQ=v=>{MBQ=v?1:0;try{localStorage.setItem("goby_mbq",MBQ?"1":"0")}catch(e){}paint();try{req()}catch(e){}};
  const q0=q("#c3q0"),q1=q("#c3q1");if(q0)q0.onclick=()=>setQ(0);if(q1)q1.onclick=()=>setQ(1);
  q("#c3on").onchange=e=>{snap&&0;b.on=e.target.checked;if(b.on)ensure3D();req()};
  q("#c3ms").onchange=e=>{mouse=e.target.checked};
  const afEl=q("#c3af");if(afEl)afEl.onchange=e=>{const b2=st();b2.dofAF=e.target.checked?1:0;req();paint();toast(e.target.checked?"التركيز التلقائي شغال — الفوكس بيتبع الكليب اللي الكاميرا رايحة عليه":"التركيز ثابت على Z "+Math.round(+at(S.t).dofF||0))};
  /* كاميرا خاصة للكليب بقت صريحة: بتتعمل هنا بس، وبتاخد نسخة من كاميرا المشروع
     عشان ما تبدأش من الصفر وتلغي الحركة اللي متظبطة. */
  const clipB=q("#c3clip");if(clipB)clipB.onclick=()=>{const c=ownClip();
   if(!c){toast("اختار كليب الأول");return}
   c.cam3=Object.assign(def(),S.cam3||{});c.camK3=(S.camK3||[]).map(k=>({t:k.t,v:Object.assign({},k.v),e:k.e}));c.cam3Own=true;
   S.camMode="clip";req();paint();toast("كاميرا خاصة للكليب ده")};
  const projB=q("#c3proj");if(projB)projB.onclick=()=>{const c=(typeof sel==="function")?sel():null;
   if(!c||c.type==="audio"){toast("اختار كليب الأول");return}
   S.cam3=Object.assign(def(),c.cam3||{},{});S.camK3=(c.camK3||[]).map(k=>({t:k.t,v:Object.assign({},k.v),e:k.e}));
   S.camMode="project";delete c.cam3Own;req();paint();toast("كاميرا 3D بقت للمشروع كله")};
  P.querySelectorAll("[data-c3]").forEach(i=>{i.oninput=()=>{setVal(i.dataset.c3,+i.value);const v=q("#c3v_"+i.dataset.c3);if(v)v.textContent=(+i.value).toFixed(decx(i.dataset.c3))}});
  /* إضاءة: عيّنة اللون بتكتب lr/lg/lb، والأزرار بتضبط مصدر جانبي جاهز أو بتطفيه */
  const lset=o=>{try{snap()}catch(e){}for(const k in o)if(PR[k])setVal(k,o[k]);paint();try{req()}catch(e){}};
  const lcEl=q("#c3lc");if(lcEl)lcEl.oninput=e=>{const v=e.target.value;lset({lr:parseInt(v.slice(1,3),16)/255,lg:parseInt(v.slice(3,5),16)/255,lb:parseInt(v.slice(5,7),16)/255})};
  const lpB=q("#c3lp");if(lpB)lpB.onclick=()=>lset({lx:-1200,ly:200,lz:1400,lint:1.8,lrng:2600,lcone:45,lshade:.25,lr:1,lg:1,lb:1});
  const loB=q("#c3lo");if(loB)loB.onclick=()=>lset({lint:0});
  q("#c3e").onchange=e=>{ease=e.target.value};q("#c3k").onclick=kfAdd;q("#c3d").onclick=kfDel;
  q("#c3c").onclick=()=>{const c=ownClip();if(c){c.camK3=[]}else{S.camK3=[]}req();paint()};q("#c3o").onclick=orbit360;
  q("#c3r").onclick=()=>{const c=ownClip();if(c){c.cam3=Object.assign(def(),{on:b.on});c.camK3=[]}else{S.cam3=Object.assign(def(),{on:b.on});S.camK3=[]}req();paint()}}
 function mount(){
  bindGo();
  if(document.getElementById("cam3P"))return;
  P=document.createElement("div");P.id="cam3P";P.style.cssText="position:fixed;left:228px;bottom:56px;z-index:40;width:250px;max-height:72vh;overflow:auto;padding:8px;border-radius:14px;background:linear-gradient(160deg,#1d2440,#131828);border:1px solid #ffffff22;box-shadow:0 12px 26px #000a;direction:rtl;display:none";document.body.appendChild(P);
  /* index.html فيه زرار #bCam3 أصلًا بينادي openCam3؛ إنشاء واحد تاني بنفس المعرّف
     كان بيخلّي الضغط عليه غير مضمون. بنعيد استخدام الموجود بدل ما نكرّره. */
  const b=document.getElementById("bCam3")||document.createElement("button");
  if(!b.id){b.id="bCam3";b.textContent="3D";b.title="كاميرا 3D (مدار 360°)";b.style.cssText="height:30px;min-width:44px;padding:0 10px;border-radius:9px;border:1px solid #ffffff26;background:#101522;color:#cfe;font-weight:700;font-size:11px;cursor:pointer;margin-inline-start:6px;flex:0 0 auto";
  if(!b.dataset.c3wired){b.dataset.c3wired="1";b.onclick=()=>{const open=!OPEN;
   if(open){const pn=document.getElementById("cam3pP");if(pn)pn.style.display="none"}
   setOpen(open);paint()}}
  if(!b.isConnected){const host=document.getElementById("bQ");if(host&&host.parentNode)host.parentNode.insertBefore(b,host.nextSibling);else document.body.appendChild(b)}}
  /* الزرار العائم «مشروع 3D» اتشال من على الكانفس — بقى جوه اللوحة نفسها،
     فالبرنامج ميفتحش وفيه أي أثر للكاميرا 3D لحد ما المستخدم يفتحها. */
  try{const _old3=document.getElementById("bNew3D");if(_old3)_old3.remove()}catch(e){}
  setInterval(()=>{if(P.style.display==="none")return;
   /* سطر الفوكس بيتحدّث كل نص ثانية من غير ما نعيد بناء اللوحة كلها */
   const fzEl=P.querySelector("#c3fz");
   if(fzEl){const cm2=at(S.t);fzEl.textContent=afOn()?("الفوكس دلوقتي على: "+((LASTFOCUS.name||"—")+" · Z "+Math.round(LASTFOCUS.z))):("فوكس ثابت على Z "+Math.round(+cm2.dofF||0))}
   if(!P.contains(document.activeElement)&&!P.matches(":hover")&&painted!==signature(stR(),at(S.t),ksR()))paint()},500);
  /* ---- تحكم كاميرا باللمس: سحب = مدار، إصبعين = زوم، سحب بثلاثة؟ لأ: التحريك من المسارات ---- */
 try{
  if(!document.getElementById("cam3MobCss")){
   const stl=document.createElement("style");stl.id="cam3MobCss";
   stl.textContent=`@media (max-width:820px){
     #cam3P,#cam3pP{padding:10px!important;-webkit-overflow-scrolling:touch}
     #cam3P input[type=range],#cam3pP input[type=range]{height:26px}
     #cam3pP .ds-btn{font-size:12px!important;padding:8px 4px!important;min-height:34px}
     #cam3P .ds-btn{min-height:36px}
     #cam3Hdr,#cpHdr{position:sticky;top:-10px;z-index:2}
   }`;
   document.head.appendChild(stl);
  }
 }catch(e){}
 {const pts=new Map();
  const cam=()=>at(S.t);
  const dragTo=(k,delta)=>{setVal(k,delta)};
  cv.addEventListener("pointerdown",e=>{
   if(!on())return;
   if(e.pointerType==="mouse"&&!mouse)return;
   e.stopImmediatePropagation();e.preventDefault();
   try{cv.setPointerCapture(e.pointerId)}catch(_){}
   pts.set(e.pointerId,{x:e.clientX,y:e.clientY});
   if(pts.size===1){const c0=cam();cv.__c0={az:c0.az,el:c0.el,tx:c0.tx,ty:c0.ty,d:c0.d,x:e.clientX,y:e.clientY}}
   else if(pts.size===2){const a=[...pts.values()];cv.__pinch={d:Math.hypot(a[0].x-a[1].x,a[0].y-a[1].y),d0:cam().d}}
  },true);
  cv.addEventListener("pointermove",e=>{
   if(!pts.has(e.pointerId))return;
   e.stopImmediatePropagation();e.preventDefault();
   pts.set(e.pointerId,{x:e.clientX,y:e.clientY});
   if(pts.size>=2&&cv.__pinch){
    const a=[...pts.values()];const d=Math.hypot(a[0].x-a[1].x,a[0].y-a[1].y);
    setVal("d",Math.max(.2,Math.min(5,cv.__pinch.d0*(cv.__pinch.d/Math.max(1,d)))));
    return;
   }
   const c0=cv.__c0;if(!c0)return;
   const r=cv.getBoundingClientRect();
   const dx=e.clientX-c0.x,dy=e.clientY-c0.y;
   if(e.shiftKey||e.button===2){const k=S.h/r.height*c0.d;setVal("tx",c0.tx-dx*k);setVal("ty",c0.ty+dy*k)}
   else{setVal("az",c0.az-dx*.4);setVal("el",c0.el+dy*.4)}
  },true);
  const endP=e=>{pts.delete(e.pointerId);if(pts.size<2)cv.__pinch=null;if(!pts.size){cv.__c0=null;paint()}};
  cv.addEventListener("pointerup",endP,true);
  cv.addEventListener("pointercancel",endP,true);
 }
 cv.addEventListener("wheel",e=>{if(!mouse||!on())return;e.preventDefault();const c0=at(S.t);setVal("d",c0.d*(e.deltaY>0?1.08:.925));paint()},{passive:false,capture:true})}
 // ---- كارت 3D في خصائص الطبقة ----
 function inspHook(){if(typeof insp!=="function"||insp.__c3)return;(window.INSP_AFTER=window.INSP_AFTER||[]).push(function(){const c=sel();if(!c||c.type==="audio"||c.type==="fx"||(S.msel||[]).length>1)return;const el=$("#insp");if(!el)return;
   const body=`<label class="ds-lab"><input type="checkbox" id="c3L" ${c.p.d3?"checked":""}> طبقة 3D (بتتحط على مستوى بعمق Z وبتتأثر بالكاميرا 3D)</label>`+
    (c.p.d3?`<label class="ds-lab"><input type="checkbox" id="c3F" ${c.p.focus?"checked":""}> موضوع التركيز (الفوكس التلقائي بيثبت على الكليب ده)</label>`:"")+
    (c.p.d3?`<button class="ds-btn" id="c3go" style="width:100%;margin-top:6px;font-size:11px">⌖ الكاميرا تروح على العنصر ده</button>`:"")+
    (c.p.d3?`<p class="ds-note">العمق (Z) والميل X/Y عليهم كي فريم من كارت الكي فريم. تفعيل الكاميرا 3D من زر 3D أسفل الشمال. لو الكاميرا 3D مقفولة الطبقة بتتعرض عادي.</p>`:"");
   el.insertAdjacentHTML("beforeend",DS.card({title:"3D",body}));
   $("#c3L").onchange=e=>{snap();c.p.d3=e.target.checked;if(c.p.d3&&c.p.z3===undefined)c.p.z3=0;insp();req()};
   const f3=$("#c3F");if(f3)f3.onchange=e=>{snap();if(e.target.checked)c.p.focus=1;else delete c.p.focus;req()};
   const go=$("#c3go");if(go)go.onclick=()=>{snap();if(focusOn(c))toast("الكاميرا راحت على: "+nameOf(c))}});
  insp.__c3=1;window.insp=insp}
 try{if(typeof KFP!=="undefined"&&!KFP.z3)KFP.z3=["عمق Z (3D)",-2000,2000,1,0]}catch(e){}
 try{inspHook()}catch(e){console.error("cam3d insp",e)}
 addEventListener("load",()=>{try{MODS.register("cam3d",{label:"كاميرا 3D"})}catch(e){}});
 setTimeout(mount,600);
 /* ===== الكاميرا تروح على عنصر بعينه (التركيز على عنصر) =====
    الحكاية: الكاميرا بتصوّب على نقطة (tx,ty,tz). لو خلّينا النقطة دي = مركز
    العنصر في العالم، العنصر بيقع في نص الكادر بالظبط — مش تقريبًا، ده تعريف
    الإسقاط نفسه: نقطة التصويب هي اللي بتترسم على مركز الشاشة.
    وبنكتبها كيفريم في الوقت الحالي لو الكاميرا متحركة بكيفريمات، وإلا كانت
    هتتمسح مع أول فريم. */
 function worldOf(c,t){
  const P=(c&&c.p)||{};
  const nT=S.tracks.length,tr=S.tracks.find(x=>x.id===c.track),ti=Math.max(0,S.tracks.indexOf(tr));
  return {x:+(P.x3||0),y:+(P.y3||0),z:(P.z3||0)+(nT-ti)*.02};
 }
 function nameOf(c){
  const P=(c&&c.p)||{};
  return String((c&&(c.name||c.cap))||P.txt||P.cap||P.title||("عنصر "+(c&&c.id))).replace(/\s+/g," ").slice(0,28);
 }
 /* مركز العنصر الفعلي في العالم: مش مكان الطبقة وبس (x3/y3/z3) — العنصر جوه
    كليب بيكبر بإزاحة (x,y) عن نص الكادر، ولو حرّكته الإزاحة دي هي مكانه الحقيقي.
    بنضرب نقطة المركز في مصفوفة الطبقة نفسها اللي بترسم بيها، فالرقم مطابق للفريم. */
 /* نفس مصفوفة الرسم بالحرف: «ثبات المقاس» (proj) بيكبّر الطبقة الأبعد بمقدار
    قسمة المنظور، وتكبير التغطية (covK) بيكبّر اللي بيغطي الكادر. من غير الرقمين
    دول مركز العنصر بيتحسب في مكان غير اللي بيترسم فيه — والكاميرا كانت تصوّب
    على نقطة قريبة منه بدل ما العنصر يقع في النص بالظبط. */
 function renderM(c,t){
  const P=(c&&c.p)||{},w=Math.max(2,+S.w||1080),h=Math.max(2,+S.h||1920),cm=at(t==null?S.t:t);
  const nT=S.tracks.length,tr=S.tracks.find(x=>x.id===c.track),ti=Math.max(0,S.tracks.indexOf(tr));
  const z=(P.z3||0)+(nT-ti)*.02,sc3=(P.sc3==null||!isFinite(+P.sc3)||+P.sc3<=0)?1:+P.sc3;
  const rx=P.rx||0,ry=P.ry||0,x3=+(P.x3||0),y3=+(P.y3||0);
  let M=model(w*sc3,h*sc3,z,rx,ry,x3,y3);
  const kq=covK(c,P,w,h);
  if(kq>1.0005)M=model(w*kq*sc3,h*kq*sc3,z,rx,ry,x3,y3);
  else if((+cm.proj||0)>=.5){
   const M2=projMatrix(viewProj(cm,w,h),w,h,z,rx,ry,x3,y3,sc3);if(M2)M=M2;
  }
  return M;
 }
 function contentWorld(c){
  const P=(c&&c.p)||{},M=LASTM.get(c&&c.id)||renderM(c);
  const lx=(P.x==null?.5:+P.x)-.5,ly=.5-(P.y==null?.5:+P.y);
  return {x:M[0]*lx+M[4]*ly+M[12],y:M[1]*lx+M[5]*ly+M[13],z:M[2]*lx+M[6]*ly+M[14]};
 }
 function focusOn(c){
  if(!c)return false;
  ensure3D();
  const P=(c&&c.p)||{},ks=KS();
  /* نقطة بداية: مركز العنصر من مصفوفة آخر فريم */
  const w0=contentWorld(c);
  let T={x:w0.x,y:w0.y,z:w0.z};
  /* الكتابة في الكاميرا (كيفريم عند الوقت الحالي لو فيه كيفريمات، وإلا الكاميرا نفسها) */
  const write=()=>{
   const cm0=at(S.t),val=Object.assign({},cm0,{tx:T.x,ty:T.y,tz:T.z});
   if(ks.length){
    const i=ks.findIndex(a=>Math.abs(a.t-S.t)<.04);
    const o={t:+(S.t||0).toFixed(3),v:val,e:ease};
    if(i>=0)ks[i]=o;else ks.push(o);
    ks.sort((a,c2)=>a.t-c2.t);
   }else{const b=st();b.tx=T.x;b.ty=T.y;b.tz=T.z}
  };
  write();
  /* تصحيح بالقياس مش بالحساب: بعد ما الهدف بيتكتب، بنسقط مركز العنصر بنفس الكود
     اللي الفريم بيترسم بيه، ونقيس بعده عن نص الكادر بالبكسل، ونحرّك الهدف بمقدار
     الفرق في وحدات العالم. بنكرّر لحد ما الفرق يبقى أقل من نص بكسل.
     الحركة: بكسل واحد على مستوى الهدف = d وحدة عالم (d = المسافة بوحدات البعد البؤري)،
     والاتجاه من محاور الكاميرا نفسها (يمين/فوق) — مفيش أي افتراض عن الهندسة. */
  let err=1e9;
  for(let i=0;i<6;i++){
   const p=projUV(c,(P.x==null?.5:+P.x),(P.y==null?.5:+P.y));
   if(!p)break;
   const dx=p[0]-S.w/2,dy=p[1]-S.h/2;
   err=Math.hypot(dx,dy);
   if(err<0.5)break;
   const cm=at(S.t),V=viewProj(cm,S.w,S.h).V,k=Math.max(.05,+cm.d||1);
   const rx=V[0],ry=V[4],rz=V[8],ux=V[1],uy=V[5],uz=V[9];
   T={x:T.x+rx*dx*k+ux*(-dy*k),y:T.y+ry*dx*k+uy*(-dy*k),z:T.z+rz*dx*k+uz*(-dy*k)};
   write();
  }
  LASTGO={id:c.id,err:+err.toFixed(2)};
  try{req()}catch(e){}try{paint()}catch(e){}
  return true;
 }
 let LASTGO=null;
 /* إسقاط نقطة من إطار الكليب على الشاشة: (u,v) نسب من الكادر ٠..١ */
 function projUV(c,u,v){
  const M=renderM(c);
  const a=mul(viewProj(at(S.t),S.w,S.h).VP,M);
  const lx=u-.5,ly=.5-v,Wp=a[3]*lx+a[7]*ly+a[15];
  if(!isFinite(Wp)||Math.abs(Wp)<1e-6)return null;
  const x=(a[0]*lx+a[4]*ly+a[12])/Wp,y=(a[1]*lx+a[5]*ly+a[13])/Wp;
  return [(x+1)/2*S.w,(1-y)/2*S.h];
 }
 /* صندوق العنصر (مقاسه الحقيقي) في إحداثيات نسبية، بعد الميل */
 function boxUV(c){
  const P=(c&&c.p)||{},sc=(+P.sc||1),sx=sc*(+P.stx||1),sy=sc*(+P.sty||1);
  const sm=(+P.bw||.2)*Math.min(S.w,S.h);
  const asp=(c&&c.gen==="b3d_photo")?1.12:(+P.asp||.62);
  const hw=(sm*sx)/2/S.w,hh=(sm*asp*sy)/2/S.h,r=(+P.rot||0),cs=Math.cos(r),sn=Math.sin(r);
  const cx=+P.x||.5,cy=+P.y||.5;
  return [[-hw,-hh],[hw,-hh],[hw,hh],[-hw,hh]].map(([dx,dy])=>[cx+dx*cs-dy*sn,cy+dx*sn+dy*cs]);
 }
 /* أعلى عنصر ظاهر تحت المؤشر — بإسقاط حقيقي، مش بإحداثيات الإطار */
 function pickAt(clientX,clientY){
  try{
   const cvv=document.getElementById("cv");if(!cvv)return null;
   const r=cvv.getBoundingClientRect();
   const fx=(clientX-r.left)/Math.max(1,r.width)*S.w,fy=(clientY-r.top)/Math.max(1,r.height)*S.h;
   const pt=[fx,fy];
   /* الترتيب: أول مسار في القايمة هو اللي قدام، فبنبدأ بيه. اللوح (الفلين) والخلفية
      بيتخطّوا: هما ورا كل حاجة، ولو اتاخدوا الأول كان أي دبل كليك هيروح على اللوح. */
   const order=[];
   (S.tracks||[]).forEach(t=>(S.clips||[]).filter(c=>c.track===t.id).forEach(c=>order.push(c)));
   for(let i=0;i<order.length;i++){
    const c=order[i];
    if(!c||S.t<c.start||S.t>=c.start+c.dur)continue;
    const P=c.p||{};
    if(!P.d3&&!P.z3&&!P.sc3)continue;
    if(c.gen==="b3d_cork"||c.gen==="b3d_string")continue;
    if(!["b3d_photo","b3d_note","card","text","shape","media","studio"].includes(c.gen||c.type))continue;
    if(c.type==="audio"||c.type==="fx"||c.type==="bg")continue;
    const q=boxUV(c).map(([u,v])=>projUV(c,u,v)).filter(Boolean);
    if(q.length===4&&inQuad(q,pt))return c;
   }
  }catch(e){}
  return null;
 }
 /* دبل كليك على أي عنصر في المعاينة = الكاميرا تروح عليه ويقع في النص.
    الربط جوه mount: كانفاس المعاينة بيتعمل بعد تحميل الموديول، فالمستمع اللي
    كان بيتربط على طول كان بيروح على null ومابيشتغلش خالص. */
 function bindGo(){
  try{
   const cvv=document.getElementById("cv");
   if(cvv&&!cvv.__c3go){
    cvv.__c3go=1;
    cvv.addEventListener("dblclick",e=>{
     if(!on())return;
     const c=pickAt(e.clientX,e.clientY);
     if(!c)return;
     e.preventDefault();e.stopPropagation();
     if(focusOn(c)){try{toast("الكاميرا راحت على: "+nameOf(c))}catch(_){}}
    },true);
   }
  }catch(e){}
 }

 /* ===== مشروع 3D بضغطة: خلفية + عنصر على مستوى 3D + كاميرا شغالة + اللوحة مفتوحة ===== */
 function start3D(){
  const nid=()=>"c"+Math.random().toString(36).slice(2,9);
  try{
   const dur=Math.max(6,+S.dur||6);
   const vt=S.tracks.find(t=>t.k!=="audio")||S.tracks[0];
   const tid=vt&&vt.id;
   if(!S.clips.some(c=>c.type==="bg"))S.clips.push({id:(typeof uid==="function"?uid():nid()),type:"bg",track:tid,start:0,dur:dur,kind:"grad",pal:0,p:{}});
   S.clips.push({id:(typeof uid==="function"?uid():nid()),type:"text",track:tid,start:0,dur:dur,
    p:{txt:"نص 3D",size:170,col:"#ffffff",x:.5,y:.5,d3:true,z3:-150}});
  }catch(e){try{console.error("start3D clips",e)}catch(_){}}
  try{ if(typeof buildTL==="function")buildTL() }catch(e){}
  try{ if(typeof req==="function")req() }catch(e){}
  try{ if(typeof paint==="function")paint() }catch(e){}
  try{ if(typeof insp==="function")insp() }catch(e){}
  try{ S.cam3=Object.assign(def(),{on:true,az:-18,el:8,d:5.2}); S.camK3=[]; S.t=0 }catch(e){try{console.error("start3D cam",e)}catch(_){}}
  try{ if(P)setOpen(true) }catch(e){}
  try{ if(typeof req==="function")req(); if(typeof paint==="function")paint() }catch(e){}
  try{ if(typeof toast==="function")toast("مشروع 3D: اسحب في المعاينة تلف بالكاميرا · Shift+سحب تحرّك · العجلة تقرّب") }catch(e){}
  return true;
 }
 window.start3DProject=start3D;
 return{at,on,render,setVal,kfAdd,kfDel,orbit360,def,PR,viewProj,model,mul,paint,state:st,keys:KS,stateR:stR,keysR:ksR,isMouse:()=>mouse,ensure3D,focus:()=>LASTFOCUS,coverInfo,COV_MAX,focusOn,pickAt,projUV,worldOf,contentWorld,lastGo:()=>LASTGO,
  /* فتح/قفل اللوحة: من الزرار بس، والحالة بتتحفظ */
  open:()=>{setOpen(true);paint()},close:()=>setOpen(false),toggle:()=>{setOpen(!OPEN);paint()},isOpen:()=>OPEN,start3D}
})();
window.CAM3=CAM3;
