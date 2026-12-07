/* avatar2d.js — أفاتار 2D مرسوم بالكانفس وقت التشغيل (vector، من غير أي صور أو موديلات).
   جسم كامل: رأس، رقبة، جسم/جلباب، دراعين، إيدين، رجلين، جزمة. عينين ورمش وبؤبؤ بيتحرك،
   حواجب، مناخير، وفم بـ٤ أشكال (مقفول/نص/مفتوح/مدوّر) بيتحرك من visemes الصوت.
   الوضعيات: وقوف، مشي، إيماءة يد. كل حاجة معاملات، فالحركة والإيقاع بيتحكموا من التايم لاين. */
window.AVATAR2D=(()=>{
 const C={skin:"#d8a071",skinD:"#b98455",ink:"#20242c",cloth:"#2f4a6d",clothD:"#243a56",trim:"#e8e2d2",
  hair:"#2b2320",eye:"#ffffff",pupil:"#20242c",shoe:"#3a2f2a",belt:"#8a6a3d"};

 function rrect(x,a,b,w,h,r){x.beginPath();x.moveTo(a+r,b);x.arcTo(a+w,b,a+w,b+h,r);x.arcTo(a+w,b+h,a,b+h,r);x.arcTo(a,b+h,a,b,r);x.arcTo(a,b,a+w,b,r);x.closePath()}

 /* فم: open 0..1 (مقفول..مفتوح)، round 0..1 (مدوّر زي و/أو) */
 function mouth(x,cx,cy,H,open,round){
  const w=(0.030-round*0.014)*H, h=Math.max(0.0018,open*0.026)*H;
  x.save();x.translate(cx,cy);
  x.fillStyle="#5a2b2b";x.strokeStyle=C.ink;x.lineWidth=Math.max(1,H*0.0035);
  if(open<0.10){x.beginPath();x.moveTo(-w/2,0);x.quadraticCurveTo(0,h*1.6,w/2,0);x.stroke()}
  else{
   x.beginPath();x.ellipse(0,0,w/2,h/2,0,0,Math.PI*2);x.fill();x.stroke();
   if(open>0.45){x.fillStyle="#f2f2f2";x.beginPath();x.ellipse(0,-h*0.22,w*0.34,h*0.14,0,0,Math.PI*2);x.fill()}
   if(open>0.7){x.fillStyle="#a4535a";x.beginPath();x.ellipse(0,h*0.22,w*0.28,h*0.16,0,0,Math.PI*2);x.fill()}
  }
  x.restore();
 }

 /* الجسم كله: (fx,fy) مركز القدمين، H طول الشخصية بالبكسل */
 function body(x,fx,fy,H,o){
  const u=v=>v*H, X=v=>fx+v*H, Y=v=>fy+v*H;
  const t=o.t||0, br=Math.sin(t*2.1)*0.004, sway=Math.sin(t*1.3)*0.004;
  const pose=o.pose||"stand";
  const walk=pose==="walk"?Math.sin(t*4.2):0;
  const gesture=pose==="gesture"?1:0;
  const amp=Math.max(0,Math.min(1,o.amp==null?0:o.amp));
  x.save();
  x.lineJoin="round";x.lineCap="round";x.strokeStyle=C.ink;x.lineWidth=Math.max(1,H*0.0042);

  /* رجلين */
  const hipY=-0.31+br, footY=0;
  const legSwing=walk*0.055;
  [[-1,legSwing],[1,-legSwing]].forEach(([s,sw])=>{
   const hx=X(0.030*s),hy=Y(hipY),kx=X(0.030*s+sw*0.6),ky=Y(-0.17),ax=X(0.030*s+sw),ay=Y(footY-0.012);
   x.beginPath();x.moveTo(hx,hy);x.quadraticCurveTo(kx,ky,ax,ay);x.strokeStyle=C.skinD;x.lineWidth=Math.max(1.8,H*0.030);x.stroke();
   x.strokeStyle=C.ink;x.lineWidth=Math.max(1,H*0.0042);
   x.fillStyle=C.shoe;rrect(x,ax-u(0.022),ay-u(0.014),u(0.048),u(0.020),u(0.007));x.fill();x.stroke();
  });

  /* جلباب */
  x.beginPath();
  x.moveTo(X(-0.075+sway),Y(-0.775+br));
  x.quadraticCurveTo(X(-0.095+sway),Y(-0.55),X(-0.108+sway),Y(-0.305+br));
  x.quadraticCurveTo(X(0),Y(-0.272+br),X(0.108+sway),Y(-0.305+br));
  x.quadraticCurveTo(X(0.095+sway),Y(-0.55),X(0.075+sway),Y(-0.775+br));
  x.closePath();
  const g=x.createLinearGradient(X(-0.08),Y(-0.7),X(0.08),Y(-0.3));
  g.addColorStop(0,C.cloth);g.addColorStop(1,C.clothD);
  x.fillStyle=g;x.fill();x.stroke();
  /* حزام */
  x.strokeStyle=C.belt;x.lineWidth=Math.max(1,H*0.012);
  x.beginPath();x.moveTo(X(-0.072+sway),Y(-0.455+br));x.quadraticCurveTo(X(sway),Y(-0.44+br),X(0.072+sway),Y(-0.455+br));x.stroke();
  x.strokeStyle=C.ink;x.lineWidth=Math.max(1,H*0.0042);

  /* دراعات */
  const armL=(ang,bend,hand)=>{}; // (غير مستخدم)
  /* شمال (يمين الشاشة): لأسفل */
  const shY=-0.75+br;
  const arm=(side,raise,bend)=>{
   const sx=X(0.070*side+sway),sy=Y(shY);
   const ex=X(0.105*side+sway+raise*0.02*side),ey=Y(shY+0.16*(1-raise*0.55));
   const hx2=X(0.098*side+sway+raise*0.05*side+bend*0.02*side),hy2=Y(shY+0.31*(1-raise*0.85));
   /* كم قصير ثم ساعد مكشوف */
   x.strokeStyle=C.cloth;x.lineWidth=Math.max(1.6,H*0.028);
   x.beginPath();x.moveTo(sx,sy);x.quadraticCurveTo((sx+ex)/2,(sy+ey)/2,ex,ey);x.stroke();
   x.strokeStyle=C.skinD;x.lineWidth=Math.max(1.4,H*0.020);
   x.beginPath();x.moveTo(ex,ey);x.quadraticCurveTo((ex+hx2)/2,(ey+hy2)/2,hx2,hy2);x.stroke();
   x.strokeStyle=C.ink;x.lineWidth=Math.max(1,H*0.0042);
   x.fillStyle=C.skin;x.beginPath();x.arc(hx2,hy2,u(0.021),0,Math.PI*2);x.fill();x.stroke();
  };
  arm(-1,0,0);
  arm(1,gesture?0.75+amp*0.18:0,gesture?0.35:0);

  /* رقبة ورأس */
  const headY=-0.855+br+sway*0.3;
  x.fillStyle=C.skin;x.strokeStyle=C.ink;
  x.beginPath();x.moveTo(X(-0.017+sway),Y(-0.775+br));x.lineTo(X(-0.017+sway),Y(-0.80+br));x.lineTo(X(0.017+sway),Y(-0.80+br));x.lineTo(X(0.017+sway),Y(-0.775+br));x.closePath();x.fill();x.stroke();
  const hx0=X(sway*0.6),hy0=Y(headY),hr=u(0.072);
  x.beginPath();x.ellipse(hx0,hy0,hr*0.92,hr,0,0,Math.PI*2);x.fillStyle=C.skin;x.fill();x.stroke();
  /* شعر */
  x.beginPath();x.ellipse(hx0,hy0-hr*0.34,hr*0.95,hr*0.72,0,Math.PI,0);x.fillStyle=C.hair;x.fill();x.stroke();
  /* ودان */
  [-1,1].forEach(s=>{x.beginPath();x.ellipse(hx0+hr*0.92*s,hy0+hr*0.08,hr*0.16,hr*0.22,0,0,Math.PI*2);x.fillStyle=C.skin;x.fill();x.stroke()});
  /* عينين */
  const eo=o.look||{x:0,y:0},blink=Math.max(0,Math.min(1,o.blink||0));
  [-1,1].forEach(s=>{
   const ex2=hx0+hr*0.34*s+eo.x*hr*0.12, ey2=hy0-hr*0.05+eo.y*hr*0.10;
   const ew=hr*0.17,eh=hr*0.115*(1-blink*0.92);
   x.beginPath();x.ellipse(ex2,ey2,ew,Math.max(hr*0.012,eh),0,0,Math.PI*2);x.fillStyle=C.eye;x.fill();x.stroke();
   if(blink<0.7){x.beginPath();x.arc(ex2+eo.x*ew*0.4,ey2,hr*0.058,0,Math.PI*2);x.fillStyle=C.pupil;x.fill()}
   x.beginPath();x.moveTo(ex2-ew,ey2-eh*0.5);x.quadraticCurveTo(ex2,ey2-eh*1.5,ex2+ew,ey2-eh*0.5);x.strokeStyle=C.skin;x.lineWidth=Math.max(1,H*0.006);x.stroke();
   x.strokeStyle=C.ink;x.lineWidth=Math.max(1,H*0.0042);
   /* حاجب */
   x.beginPath();x.moveTo(ex2-ew*0.9,ey2-hr*0.30-o.brow*hr*0.08);x.quadraticCurveTo(ex2,ey2-hr*0.40-o.brow*hr*0.12,ex2+ew*0.9,ey2-hr*0.30);x.strokeStyle=C.hair;x.lineWidth=Math.max(1,H*0.005);x.stroke();x.strokeStyle=C.ink;x.lineWidth=Math.max(1,H*0.0042);
  });
  /* مناخير */
  x.beginPath();x.moveTo(hx0,hy0+hr*0.10);x.quadraticCurveTo(hx0-hr*0.08,hy0+hr*0.24,hx0,hy0+hr*0.26);x.stroke();
  /* فم */
  mouth(x,hx0,hy0+hr*0.56,H,Math.max(0,Math.min(1,o.open||0)),Math.max(0,Math.min(1,o.round||0)));
  x.restore();
 }

 function draw(x,w,h,t,P){
  P=P||{};
  const H=Math.max(4,(P.h!=null?P.h:0.34)*h);
  const fx=(P.x!=null?P.x:.5)*w, fy=(P.y!=null?P.y:.92)*h;
  x.save();x.globalAlpha=(P.op!=null?P.op:1);
  if(P.flip){x.translate(fx,0);x.scale(-1,1);x.translate(-fx,0)}
  body(x,fx,fy,H,{t:t,pose:P.pose||"stand",open:P.open,round:P.round,blink:P.blink,look:P.look,amp:P.amp,brow:P.brow});
  x.restore();
 }

 function reg(){
  if(!window.DRAW||!DRAW.register)return false;
  return DRAW.register("avatar2d","أفاتار 2D بيتكلم (vector)","char",(x,w,h,t,P)=>draw(x,w,h,t,P),
   {h:.34,x:.5,y:.92,pose:"stand",open:0,round:0,blink:0});
 }

 /* ===== visemes من الصوت: لكل فريم نطلع فتحة الفم واستدارته ===== */
 function analyze(buf,fps){
  const sr=buf.sampleRate,hop=Math.max(1,Math.round(sr/(fps||30)));
  const d=buf.getChannelData(0),n=Math.floor(d.length/hop),out=[];
  let peak=0;const raw=[];
  for(let i=0;i<n;i++){
   const a=i*hop,b=Math.min(d.length,a+hop);let s=0,zc=0,pv=0;
   for(let j=a;j<b;j++){const v=d[j];s+=v*v;if((v>=0)!==(pv>=0))zc++;pv=v}
   const rms=Math.sqrt(s/Math.max(1,b-a));raw.push({rms:rms,zcr:zc/Math.max(1,b-a)});
   if(rms>peak)peak=rms;
  }
  for(let i=0;i<raw.length;i++){
   const r=raw[i];const amp=peak>1e-5?Math.min(1,r.rms/peak):0;
   const open=Math.pow(amp,0.75);
   /* zcr عالي = أصوات أمامية (i/e) فم مش مدوّر، منخفض = (u/o) مدوّر */
   const zn=Math.min(1,r.zcr/0.22);
   const round=Math.max(0,Math.min(1,(0.55-zn)*2.2))*(open>0.08?1:0);
   out.push({open:open,round:round});
  }
  return out;
 }

 function reg(){
  if(!window.DRAW||!DRAW.register)return false;
  const ok=DRAW.register("avatar2d","أفاتار 2D بيتكلم (vector)","char",(x,w,h,t,P)=>draw(x,w,h,t,P),
   {h:.34,x:.5,y:.92,pose:"stand",open:0,round:0,blink:0});
  return ok;
 }
 try{if(window.addEventListener)window.addEventListener("load",()=>{try{reg()}catch(e){}});setTimeout(()=>{try{reg()}catch(e){}},300)}catch(e){}
 return {draw,reg,analyze};
})();
