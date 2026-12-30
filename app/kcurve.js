// ===== محرر منحنيات الكيفريمات (Graph Editor) =====
// بيرسم منحنيات كل معامل عليه مفاتيح، وتقدر تسحب أي مفتاح أفقي (وقت) أو
// رأسي (قيمة)، وتحذفه. بيعدّل نفس بيانات c.kf اللي الريندر بيقراها.
(function(){
 if(window.KCURVE)return;

 const COL=["#ffd166","#7dd3fc","#ff9ecb","#a3e635","#c084fc","#fb923c","#4ade80","#f87171"];
 let drag=null,curKey=null;

 /* دالة تقييم المحرك نفسها (kfVal من app.js) — المحرر ما بيحسبش منحنى بنفسه،
    بينده اللي الريندر بينده بالحرف. لو مش موجودة بنرسم خطوط مستقيمة وبنقول للمستخدم. */
 function evalFn(){try{return typeof kfVal==="function"?kfVal:(window.kfVal||null)}catch(e){return null}}
 /* عدد العينات = عرض اللوحة بالبكسل (بحد أدنى وأقصى) عشان المنحنى يطلع ناعم
    من غير ما نحرق وقت في لوحة ضيقة */
 function sampN(W){return Math.max(64,Math.min(640,Math.round(W||300)))}
 /* مدى القيمة: المفاتيح + أقصى/أدنى المنحنى نفسه (التجاوز والنبض بيطلعوا بره
    قيم المفاتيح، ولو المدى اتقفل على المفاتيح كان طرف المنحنى بيتقص) */
 function rangeOf(c,k,W){
  const a=c.kf[k];
  let lo=Infinity,hi=-Infinity;
  for(const p of a){if(p[1]<lo)lo=p[1];if(p[1]>hi)hi=p[1]}
  const ev=evalFn();
  if(ev){const n=Math.min(192,sampN(W)),dur=Math.max(.001,c.dur);
   for(let i=0;i<=n;i++){const v=ev(c,k,dur*i/n);if(v<lo)lo=v;if(v>hi)hi=v}}
  if(!isFinite(lo)||!isFinite(hi)){lo=0;hi=1}
  if(hi-lo<1e-6){hi=lo+1;lo-=1}
  const pad=(hi-lo)*.06;
  return [lo-pad,hi+pad];
 }

 function draw(c,cv){
  const W=cv.width/ (window.devicePixelRatio>1?1:1), H=cv.height;
  const g=cv.getContext("2d");
  g.setTransform(1,0,0,1,0,0);g.clearRect(0,0,W,H);
  g.fillStyle="#141418";g.fillRect(0,0,W,H);
  const keys=Object.keys(c.kf||{}).filter(k=>c.kf[k]&&c.kf[k].length);
  if(!keys.length){g.fillStyle="#777";g.font="11px sans-serif";g.fillText("مفيش مفاتيح على العنصر ده",8,20);return}
  // grid
  g.strokeStyle="#242430";g.lineWidth=1;
  for(let i=1;i<4;i++){const y=H*i/4;g.beginPath();g.moveTo(0,y);g.lineTo(W,y);g.stroke()}
  // playhead
  const lt=Math.max(0,Math.min(c.dur,S.t-c.start)),px=lt/Math.max(.001,c.dur)*W;
  g.strokeStyle="#ff5d8f";g.beginPath();g.moveTo(px,0);g.lineTo(px,H);g.stroke();
  const ev=evalFn();
  keys.forEach((k,ki)=>{
   const a=c.kf[k];
   /* أثناء السحب بنثبّت المدى اللي اتقفل عند الضغط، وإلا الرسمة بتتحرك تحت الإصبع */
   const [lo,hi]=(drag&&drag.k===k)?[drag.lo,drag.hi]:rangeOf(c,k,W);
   const col=COL[ki%COL.length];
   g.strokeStyle=col;g.lineWidth=(k===curKey?2.6:1.6);
   g.beginPath();
   if(!ev){
    for(let i=0;i<a.length;i++){
     const x=a[i][0]/Math.max(.001,c.dur)*W, y=H-((a[i][1]-lo)/(hi-lo))*(H-10)-5;
     i?g.lineTo(x,y):g.moveTo(x,y);
    }
   }else{
    /* نفس اللي المحرك بيعمله: نقيّم kfVal على طول الكليب (قبل أول مفتاح وبعد
       آخر مفتاح القيمة ثابتة زي المحرك بالظبط) وبنوصل النقط */
    const n=sampN(W), dur=Math.max(.001,c.dur);
    for(let i=0;i<=n;i++){
     const t=dur*i/n, v=ev(c,k,t);
     const x=t/dur*W, y=H-((v-lo)/(hi-lo))*(H-10)-5;
     i?g.lineTo(x,y):g.moveTo(x,y);
    }
   }
   g.stroke();
   if(!ev&&ki===0){g.fillStyle="#ff9a9a";g.font="10px sans-serif";g.fillText("kfVal مش متاح — الرسمة خطوط تقريبية",8,H-6)}
   g.fillStyle=col;
   for(let i=0;i<a.length;i++){
    const x=a[i][0]/Math.max(.001,c.dur)*W, y=H-((a[i][1]-lo)/(hi-lo))*(H-10)-5;
    g.beginPath();g.arc(x,y,4,0,7);g.fill();
   }
  });
 }

 function hit(c,cv,mx,my){
  const W=cv.width,H=cv.height;
  const keys=Object.keys(c.kf||{}).filter(k=>c.kf[k]&&c.kf[k].length);
  let best=null;
  keys.forEach(k=>{
   const a=c.kf[k],[lo,hi]=rangeOf(c,k,W);
   a.forEach((p,i)=>{
    const x=p[0]/Math.max(.001,c.dur)*W, y=H-((p[1]-lo)/(hi-lo))*(H-10)-5;
    const d=Math.hypot(x-mx,y-my);
    if(d<12&&(!best||d<best.d))best={k,i,d,lo,hi};
   });
  });
  return best;
 }

 /* البانل بيتبني في _inspBuild، وinsp() نفسها مؤجّلة لـrequestAnimationFrame.
    أي حاجة بتتضاف جوه insp() (زي ما كان هنا) بتتمسح في الفريم اللي بعده لأن
    الباني بيعمل el.innerHTML=h من الأول. عشان كده بنتعلّق بالباني نفسه:
    البلوك بيتبني مع البانل في كل مرة، مش قبله. */
 function mount(){
  const c=sel();
  if(!c||c.type==="audio"||c.type==="fx")return;
  const el=document.getElementById("insp");if(!el||el.querySelector("#kcBox"))return;
  el.insertAdjacentHTML("beforeend",'<div id="kcBox"><h3 style="margin-top:14px">◠ محرر منحنيات</h3><canvas id="kcCv" style="width:100%;height:130px;border-radius:8px;display:block;touch-action:none"></canvas><div class="ds-note">اسحب أي نقطة: أفقي = الوقت، رأسي = القيمة. اختار نقطة وزر «امسح المفتاح» يشيلها.</div><div class="row" style="margin-top:6px"><button id="kcDel">امسح المفتاح</button><button id="kcFit">مفاتيح تلقائية</button></div></div>');
  const cv=document.getElementById("kcCv");
  if(!cv)return;
  const dpr=Math.min(2,window.devicePixelRatio||1);
  const fitW=()=>Math.max(160,Math.round((cv.clientWidth||el.clientWidth||300)));
  cv.width=Math.round(fitW()*dpr);
  cv.height=Math.round(130*dpr);
  const g=cv.getContext("2d");
  const logical=()=>{const l=document.createElement("canvas");l.width=Math.round(cv.width/dpr);l.height=Math.round(cv.height/dpr);return l};
  const paint=()=>{
   const l=logical();draw(c,l);
   g.setTransform(1,0,0,1,0,0);g.clearRect(0,0,cv.width,cv.height);
   g.drawImage(l,0,0,cv.width,cv.height);
  };
  paint();
  setTimeout(()=>{try{if(cv.clientWidth&&Math.abs(cv.clientWidth*dpr-cv.width)>4){cv.width=Math.round(cv.clientWidth*dpr);paint()}}catch(e){}},180);

  const pos=e=>{const r=cv.getBoundingClientRect();return {x:(e.clientX-r.left)*(cv.width/dpr)/r.width,y:(e.clientY-r.top)*(cv.height/dpr)/r.height}};
  cv.onpointerdown=e=>{
   e.preventDefault();
   const p=pos(e),lw=cv.width/dpr,lh=cv.height/dpr;
   const h=hit(c,{width:lw,height:lh},p.x,p.y);
   if(!h)return;
   curKey=h.k;drag={k:h.k,i:h.i,lo:h.lo,hi:h.hi,lw,lh};
   try{cv.setPointerCapture(e.pointerId)}catch(_){}
   paint();
  };
  cv.onpointermove=e=>{
   if(!drag)return;
   const p=pos(e),a=c.kf[drag.k];if(!a||!a[drag.i])return;
   const t=Math.max(0,Math.min(c.dur,p.x/drag.lw*c.dur));
   let v=drag.hi-(p.y/drag.lh)*(drag.hi-drag.lo);
   if(KFP[drag.k])v=Math.max(KFP[drag.k][1],Math.min(KFP[drag.k][2],v));
   a[drag.i][0]=+t.toFixed(3);a[drag.i][1]=+v.toFixed(4);
   a.sort((x,y)=>x[0]-y[0]);
   drag.i=a.findIndex(q=>Math.abs(q[0]-t)<1e-6);
   paint();req();
  };
  cv.onpointerup=()=>{if(drag){drag=null;buildTL();paint()}};
  cv.onpointercancel=()=>{drag=null;paint()};

  const del=document.getElementById("kcDel");
  if(del)del.onclick=()=>{
   if(!curKey||!c.kf||!c.kf[curKey])return toast("اختار نقطة من الرسمة الأول");
   snap();
   const a=c.kf[curKey];const lt=S.t-c.start;
   let bi=0,bd=1e9;a.forEach((p,i)=>{const d=Math.abs(p[0]-lt);if(d<bd){bd=d;bi=i}});
   a.splice(bi,1);
   if(!a.length)delete c.kf[curKey];
   if(c.kf&&!Object.keys(c.kf).length)delete c.kf;
   buildTL();insp();req();toast("اتشال أقرب مفتاح للمؤشر");
  };
  const fit=document.getElementById("kcFit");
  if(fit)fit.onclick=()=>{
   if(!c.kf||!Object.keys(c.kf).length)return toast("مفيش مفاتيح تعملها بداية/نهاية");
   snap();
   for(const k in c.kf){const a=c.kf[k];if(!a||a.length<2)continue;
    const first=a[0][1],last=a[a.length-1][1];
    a[0][0]=0;a[a.length-1][0]=+c.dur.toFixed(3);
    a[0][1]=first;a[a.length-1][1]=last;
   }
   buildTL();insp();req();toast("المفاتيح اتوزّعت من أول الكليب لآخره");
  };
 }
 /* متعلّقين بالباني (زي afx وgm-motion) — كده البلوك بيعيش مع إعادة بناء البانل */
 function hook(){
  try{
   if(typeof _inspBuild!=="function"||_inspBuild.__kc)return false;
   const w=_inspBuild;
   _inspBuild=function(){w.apply(this,arguments);try{mount()}catch(e){}};
   _inspBuild.__kc=1;
   return true;
  }catch(e){return false}
 }
 if(!hook()){
  /* احتياطي لنسخة ما فيهاش _inspBuild: نرجع للطريقة القديمة */
  const _insp0=insp;
  window.insp=function(){_insp0();try{mount()}catch(e){}};
  addEventListener("load",()=>{if(hook()){try{insp()}catch(e){}}});
 }

 window.KCURVE={draw,range:(c,k,W)=>rangeOf(c,k,W||300),pt:(c,k,i,W,H)=>{
  const a=c.kf&&c.kf[k];if(!a||!a[i])return null;
  const [lo,hi]=rangeOf(c,k,W||300);
  return {x:a[i][0]/Math.max(.001,c.dur)*W,y:H-((a[i][1]-lo)/(hi-lo))*(H-10)-5,lo,hi,t:a[i][0],v:a[i][1]};
 }};
})();
