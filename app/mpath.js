// ===== مسار حركة (Motion Path) =====
// بيولّد مفاتيح x/y على شكل مسار (خط، قوس، دايرة، S، موجة) — والمسار بيتشاف
// على المعاينة كنقاط وخط. بيستخدم نفس محرك الكيفريمات، فشغال في التصدير كمان.
(function(){
 if(window.MPATH)return;

 const SHAPES={
  line:["خط مستقيم",(u,a)=>({x:.5-a+2*a*u,y:.5})],
  arc:["قوس",(u,a)=>({x:.5-a+2*a*u,y:.5-a*Math.sin(Math.PI*u)})],
  circle:["دايرة",(u,a)=>({x:.5+a*Math.cos(2*Math.PI*u-Math.PI/2),y:.5+a*Math.sin(2*Math.PI*u-Math.PI/2)})],
  scurve:["منحنى S",(u,a)=>({x:.5-a+2*a*u,y:.5-a*Math.sin(2*Math.PI*u)*.9})],
  wave:["موجة",(u,a)=>({x:.5-a+2*a*u,y:.5-a*.6*Math.sin(4*Math.PI*u)})]
 };

 function rot(p,ang){
  if(!ang)return p;
  const c=Math.cos(ang),s=Math.sin(ang),dx=p.x-.5,dy=p.y-.5;
  return {x:.5+dx*c-dy*s,y:.5+dx*s+dy*c};
 }

 function build(c,shape,amp,n,ang,deg){
  const f=(SHAPES[shape]||SHAPES.line)[1];
  const N=Math.max(2,Math.min(40,Math.round(n||8)));
  const A=Math.max(0,Math.min(.48,amp===undefined?.22:amp));
  const kx=[],ky=[];
  const ar=(S.w&&S.h)?(S.w/S.h):1;
  const shapeY=(shape==="circle"||shape==="arc");
  for(let i=0;i<N;i++){
   const u=N===1?0:i/(N-1);
   let p=rot(f(u,A),deg?deg*Math.PI/180:0);
   if(shapeY)p={x:p.x,y:.5+(p.y-.5)*ar};
   const t=+(c.dur*u).toFixed(3);
   kx.push([t,+p.x.toFixed(4),"lin"]);
   ky.push([t,+p.y.toFixed(4),"lin"]);
  }
  return {x:kx,y:ky};
 }

 function apply(c,shape,amp,n,ang){
  snap();
  c.kf=c.kf||{};
  const m=build(c,shape,amp,n,ang);
  c.kf.x=m.x;c.kf.y=m.y;
  c.mpath={shape,amp:amp===undefined?.22:amp,n:n||8,ang:ang||0};
  buildTL();insp();req();
  toast("اتعمل مسار: "+SHAPES[shape][0]+" — "+m.x.length+" نقطة");
 }

 function clearPath(c){
  snap();
  if(c.kf){delete c.kf.x;delete c.kf.y;if(!Object.keys(c.kf).length)delete c.kf}
  delete c.mpath;buildTL();insp();req();toast("اتمسح المسار");
 }

 // ---- رسم المسار على المعاينة ----
 function drawPath(){
  const c=sel();
  if(!c||!c.kf||!c.kf.x||!c.kf.y)return;
  let g=null;
  try{g=(typeof cx!=="undefined")?cx:null}catch(e){g=null}
  if(!g)return;
  if(S.t<c.start||S.t>=c.start+c.dur)return;
  const x=c.kf.x,y=c.kf.y,n=Math.min(x.length,y.length);
  if(n<2)return;
  const q=S.q||1;
  g.save();g.setTransform(q,0,0,q,0,0);
  g.strokeStyle="#ffd166";g.lineWidth=Math.max(2.5,4*q);g.setLineDash([8*q,5*q]);g.shadowColor="rgba(0,0,0,.65)";g.shadowBlur=6*q;
  g.beginPath();
  for(let i=0;i<n;i++){
   const px=x[i][1]*S.w,py=y[i][1]*S.h;
   i?g.lineTo(px,py):g.moveTo(px,py);
  }
  g.stroke();g.setLineDash([]);
  g.fillStyle="#ffd166";
  for(let i=0;i<n;i++){g.beginPath();g.arc(x[i][1]*S.w,y[i][1]*S.h,Math.max(4,6*q),0,7);g.fill();g.strokeStyle="#3a2a00";g.lineWidth=Math.max(1,1.5*q);g.stroke()}
  const lt=Math.max(0,Math.min(c.dur,S.t-c.start));
  const px2=(kfVal(c,"x",lt))*S.w,py2=(kfVal(c,"y",lt))*S.h;
  g.beginPath();g.arc(px2,py2,Math.max(7,10*q),0,7);g.fillStyle="#ff5d8f";g.fill();
  g.strokeStyle="#fff";g.lineWidth=Math.max(2,3*q);g.stroke();
  g.restore();
 }

 // ---- واجهة المفتش ----
 (window.INSP_AFTER=window.INSP_AFTER||[]).push(function(){
  const c=sel();
  if(!c||c.type==="audio"||c.type==="fx")return;
  const el=document.getElementById("insp");if(!el||el.querySelector("#mpBox"))return;
  const m=c.mpath||{};
  let h='<h3 style="margin-top:14px">↝ مسار حركة</h3>';
  h+='<label>شكل المسار</label><select id="mpShape">'+Object.entries(SHAPES).map(([k,v])=>`<option value="${k}" ${m.shape===k?"selected":""}>${v[0]}</option>`).join("")+'</select>';
  h+=`<label>المدى (نسبة من الإطار)</label><input type="range" id="mpAmp" min="0" max=".48" step=".01" value="${m.amp??.22}">`;
  h+=`<label>عدد النقاط</label><input type="range" id="mpN" min="2" max="24" step="1" value="${m.n??8}">`;
  h+=`<label>زاوية (°)</label><input type="range" id="mpAng" min="-180" max="180" step="5" value="${m.ang??0}">`;
  h+='<div class="row" style="margin-top:6px"><button id="mpGo">طبّق المسار</button><button id="mpClr">امسح</button></div>';
  h+='<div class="ds-note">المسار بيتملى على مدة الكليب كله بمفاتيح x/y، فبيشتغل في التصدير. النقاط الصفراء بتظهر على المعاينة.</div>';
  el.insertAdjacentHTML("beforeend",h);
  const g=id=>document.getElementById(id);
  const put=()=>apply(c,g("mpShape").value,+g("mpAmp").value,+g("mpN").value,+g("mpAng").value);
  g("mpGo").onclick=put;
  /* التغيير في الشكل أو المحددات بيتطبق فورًا: قبل كده كان المستخدم يغيّر الشكل ومفيش أي
     حاجة بتحصل لحد ما يدوس «طبّق المسار»، وكان يبان كإن الإعداد مش شغال. */
  ["mpShape","mpAmp","mpN","mpAng"].forEach(id=>{const e=g(id);if(e){e.addEventListener("change",put);e.addEventListener("input",put)}});
  g("mpClr").onclick=()=>clearPath(c);
 });

 window.MPATH={build,apply,clearPath,drawPath,SHAPES};
 setTimeout(()=>{
  try{
   const _rn=renderNow;
   if(typeof _rn==="function"){
    window.renderNow=function(){_rn.apply(this,arguments);try{drawPath()}catch(e){}};
   }
  }catch(e){}
 },0);
})();
