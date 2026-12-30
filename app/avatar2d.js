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


 /* ===== رسم ناعم 3D: أطراف كبسولات مضاءة + مفاصل متداخلة + ظل تلامس ===== */
 function cap(x,ax,ay,bx,by,ra,rb,cHi,cMid,cLo){
  const dx=bx-ax,dy=by-ay,L=Math.hypot(dx,dy)||1,nx=-dy/L,ny=dx/L;
  const g=x.createLinearGradient(ax+nx*ra,ay+ny*ra,ax-nx*ra,ay-ny*ra);
  g.addColorStop(0,cHi);g.addColorStop(.42,cMid);g.addColorStop(1,cLo);
  x.beginPath();
  const a1=Math.atan2(ny,nx),a2=Math.atan2(-ny,-nx);
  x.arc(ax,ay,ra,a1,a1+Math.PI,true);x.arc(bx,by,rb,a2,a2+Math.PI,true);
  x.closePath();x.fillStyle=g;x.fill();
 }
 function joint(x,cx,cy,r,cMid,cLo){
  const g=x.createRadialGradient(cx-r*.35,cy-r*.4,r*.1,cx,cy,r);
  g.addColorStop(0,cMid);g.addColorStop(1,cLo);
  x.beginPath();x.arc(cx,cy,r,0,Math.PI*2);x.fillStyle=g;x.fill();
 }
 function hand(x,cx,cy,r,dir,skinHi,skinMid,skinLo){
  x.save();x.translate(cx,cy);x.rotate(dir);
  const g=x.createLinearGradient(-r,0,r,0);g.addColorStop(0,skinHi);g.addColorStop(.5,skinMid);g.addColorStop(1,skinLo);
  x.beginPath();x.ellipse(0,0,r*.9,r*1.15,0,0,Math.PI*2);x.fillStyle=g;x.fill();
  for(let i=0;i<4;i++){
   const fx=-r*.55+i*r*.36;
   x.beginPath();x.roundRect?x.roundRect(fx-r*.11,r*.55,r*.22,r*.95,r*.11):x.rect(fx-r*.11,r*.55,r*.22,r*.95);
   x.fillStyle=i%2?skinMid:skinHi;x.fill();
  }
  x.beginPath();x.ellipse(-r*.85,r*.15,r*.22,r*.42,-0.5,0,Math.PI*2);x.fillStyle=skinMid;x.fill();
  x.restore();
 }
 function bodySoft(x,fx,fy,H,o){
  const u=v=>v*H,X=v=>fx+v*H,Y=v=>fy+v*H;
  const t=o.t||0,br=Math.sin(t*2.1)*0.004,sway=Math.sin(t*1.3)*0.003;
  const pose=o.pose||"stand",walk=pose==="walk"?Math.sin(t*4.2):0,gest=pose==="gesture"?1:0;
  const amp=Math.max(0,Math.min(1,o.amp==null?0:o.amp));
  const SK_HI="#f0c39a",SK_MID="#d8a071",SK_LO="#a9713f";
  const CL_HI="#4b6c96",CL_MID="#2f4a6d",CL_LO="#1b2b40";
  x.save();
  /* ظل تلامس */
  const sg=x.createRadialGradient(fx,fy,u(0.01),fx,fy,u(0.10));
  sg.addColorStop(0,"rgba(0,0,0,.42)");sg.addColorStop(1,"rgba(0,0,0,0)");
  x.fillStyle=sg;x.beginPath();x.ellipse(fx,fy,u(0.10),u(0.026),0,0,Math.PI*2);x.fill();

  const hipY=-0.31+br;
  /* رجلين: فخذ + ساق + جزمة */
  [[-1,walk],[-0.35,-walk]].forEach(([sx2,sw],i)=>{
   const s2=i===0?1:1;
   const hipx=X(0.032*(i?-1:1)),hipy=Y(hipY);
   const kneex=X(0.032*(i?-1:1)+sw*0.5),kneey=Y(-0.165);
   const anklex=X(0.032*(i?-1:1)+sw),ankley=Y(-0.012);
   cap(x,hipx,hipy,kneex,kneey,u(0.030),u(0.024),SK_HI,SK_MID,SK_LO);
   joint(x,kneex,kneey,u(0.024),SK_MID,SK_LO);
   cap(x,kneex,kneey,anklex,ankley,u(0.023),u(0.017),SK_HI,SK_MID,SK_LO);
   /* جزمة */
   const g2=x.createLinearGradient(anklex,ankley-u(0.02),anklex,ankley+u(0.014));
   g2.addColorStop(0,"#4a3b33");g2.addColorStop(1,"#241d19");
   x.beginPath();x.ellipse(anklex,ankley+u(0.002),u(0.030),u(0.016),0,0,Math.PI*2);x.fillStyle=g2;x.fill();
  });
  /* جسم/جلباب بتدرّج */
  x.beginPath();
  x.moveTo(X(-0.078+sway),Y(-0.775+br));
  x.quadraticCurveTo(X(-0.098+sway),Y(-0.55),X(-0.108+sway),Y(-0.305+br));
  x.quadraticCurveTo(X(0),Y(-0.268+br),X(0.108+sway),Y(-0.305+br));
  x.quadraticCurveTo(X(0.098+sway),Y(-0.55),X(0.078+sway),Y(-0.775+br));
  x.closePath();
  const tg=x.createLinearGradient(X(-0.10+sway),Y(-0.75),X(0.10+sway),Y(-0.30));
  tg.addColorStop(0,CL_HI);tg.addColorStop(.45,CL_MID);tg.addColorStop(1,CL_LO);
  x.fillStyle=tg;x.fill();
  /* حزام */
  const bg=x.createLinearGradient(0,Y(-0.46),0,Y(-0.44));bg.addColorStop(0,"#a4813f");bg.addColorStop(1,"#6b4f27");
  x.strokeStyle=bg;x.lineWidth=Math.max(1,H*0.013);x.lineCap="round";
  x.beginPath();x.moveTo(X(-0.082+sway),Y(-0.452+br));x.quadraticCurveTo(X(sway),Y(-0.436+br),X(0.082+sway),Y(-0.452+br));x.stroke();
  /* دراعات: كتف ← مرفق ← رسغ + إيد */
  const shY=-0.755+br;
  [[-1,0],[1,gest?0.75+amp*0.15:0]].forEach(([sd,raise])=>{
   const shx=X(0.076*sd+sway),shy=Y(shY);
   const elx=X(0.098*sd+sway+raise*0.010*sd),ely=Y(shY+0.145*(1-raise*0.35));
   const wrx=X(0.088*sd+sway+raise*0.045*sd),wry=Y(shY+0.285*(1-raise*0.72));
   cap(x,shx,shy,elx,ely,u(0.030),u(0.024),CL_HI,CL_MID,CL_LO); /* كم */
   joint(x,elx,ely,u(0.023),CL_MID,CL_LO);
   cap(x,elx,ely,wrx,wry,u(0.020),u(0.016),SK_HI,SK_MID,SK_LO); /* ساعد */
   hand(x,wrx,wry,u(0.026),(sd>0?0.15:-0.15)+raise*0.4,SK_HI,SK_MID,SK_LO);
  });
  /* رقبة + رأس كرة مضاءة */
  cap(x,X(sway),Y(-0.795+br),X(sway),Y(-0.775+br),u(0.020),u(0.022),SK_MID,SK_MID,SK_LO);
  const hx0=X(sway*0.7),hy0=Y(-0.858+br),hr=u(0.083);
  const hg=x.createRadialGradient(hx0-hr*0.35,hy0-hr*0.42,hr*0.15,hx0,hy0,hr*1.06);
  hg.addColorStop(0,"#f6d0ab");hg.addColorStop(.55,SK_MID);hg.addColorStop(1,SK_LO);
  x.beginPath();x.ellipse(hx0,hy0,hr*0.90,hr,0,0,Math.PI*2);x.fillStyle=hg;x.fill();
  /* ودان */
  [-1,1].forEach(sd=>{const ex2=hx0+hr*0.86*sd;
   const eg=x.createRadialGradient(ex2-hr*.06,hy0,hr*.02,ex2,hy0,hr*.24);
   eg.addColorStop(0,"#e6b183");eg.addColorStop(1,"#9c6537");
   x.beginPath();x.ellipse(ex2,hy0+hr*0.06,hr*0.15,hr*0.21,0,0,Math.PI*2);x.fillStyle=eg;x.fill()});
  /* شعر بتدرّج */
  const hg2=x.createLinearGradient(hx0,hy0-hr,hx0,hy0-hr*0.1);
  hg2.addColorStop(0,"#3a2c25");hg2.addColorStop(1,"#1d1512");
  x.beginPath();x.ellipse(hx0,hy0-hr*0.28,hr*0.93,hr*0.76,0,Math.PI,0);x.fillStyle=hg2;x.fill();
  /* عينين: شكل لوزي + حدقة + لمعة + جفن */
  const eo=o.look||{x:0,y:0},blink=Math.max(0,Math.min(1,o.blink||0));
  [-1,1].forEach(sd=>{
   const ex2=hx0+hr*0.33*sd+eo.x*hr*0.10, ey2=hy0-hr*0.04+eo.y*hr*0.08;
   const ew=hr*0.19,eh=hr*0.13*(1-blink*0.9);
   x.save();x.translate(ex2,ey2);
   const wg=x.createRadialGradient(-ew*.2,-eh*.4,eh*.1,0,0,ew*1.2);
   wg.addColorStop(0,"#ffffff");wg.addColorStop(1,"#cfd6de");
   x.beginPath();x.ellipse(0,0,ew,Math.max(hr*0.010,eh),0,0,Math.PI*2);x.fillStyle=wg;x.fill();
   if(blink<0.65){
    x.beginPath();x.arc(eo.x*ew*0.35,0,hr*0.056,0,Math.PI*2);x.fillStyle="#2a211c";x.fill();
    x.beginPath();x.arc(eo.x*ew*0.35-hr*0.018,-hr*0.018,hr*0.016,0,Math.PI*2);x.fillStyle="#ffffffcc";x.fill();
   }
   /* جفن علوي بظل */
   x.beginPath();x.moveTo(-ew*1.05,-eh*0.35);x.quadraticCurveTo(0,-eh*1.9,ew*1.05,-eh*0.35);
   x.lineWidth=Math.max(1,H*0.005);x.strokeStyle="#8a5730";x.stroke();
   x.restore();
   /* حاجب */
   x.beginPath();x.moveTo(ex2-ew*1.0,ey2-hr*0.26-o.brow*hr*0.06);x.quadraticCurveTo(ex2,ey2-hr*0.35-o.brow*hr*0.10,ex2+ew*1.0,ey2-hr*0.26);
   x.strokeStyle="#2b201a";x.lineWidth=Math.max(1,H*0.006);x.lineCap="round";x.stroke();
  });
  /* مناخير بظل ناعم */
  const ng=x.createRadialGradient(hx0-hr*.02,hy0+hr*.20,hr*.01,hx0,hy0+hr*.22,hr*.10);
  ng.addColorStop(0,"#a9713f99");ng.addColorStop(1,"#a9713f00");
  x.beginPath();x.ellipse(hx0,hy0+hr*0.21,hr*0.09,hr*0.08,0,0,Math.PI*2);x.fillStyle=ng;x.fill();
  /* فم */
  mouth(x,hx0,hy0+hr*0.55,H,Math.max(0,Math.min(1,o.open||0)),Math.max(0,Math.min(1,o.round||0)));
  x.restore();
 }

 function draw(x,w,h,t,P){
  P=P||{};
  const H=Math.max(4,(P.h!=null?P.h:0.34)*h);
  const fx=(P.x!=null?P.x:.5)*w, fy=(P.y!=null?P.y:.92)*h;
  x.save();x.globalAlpha=(P.op!=null?P.op:1);
  if(P.flip){x.translate(fx,0);x.scale(-1,1);x.translate(-fx,0)}
  (P.soft===false?body:bodySoft)(x,fx,fy,H,{t:t,pose:P.pose||"stand",open:P.open,round:P.round,blink:P.blink,look:P.look,amp:P.amp,brow:P.brow});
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
   /* بوابة سكوت: تحت العتبة الفم مقفول تمامًا */
   const floor=Math.max(0.020,peak*0.06);
   const open=(r.rms<floor)?0:Math.min(1,Math.pow((r.rms-floor)/Math.max(1e-6,peak-floor),0.8));
   /* zcr عالي = أصوات أمامية (i/e) فم مش مدوّر، منخفض = (u/o) مدوّر */
   const zn=Math.min(1,r.zcr/0.22);
   const round=Math.max(0,Math.min(1,(0.55-zn)*2.2))*(open>0.08?1:0);
   const prev=out.length?out[out.length-1].open:0;
   const so=open>prev?open:prev*0.55+open*0.45;
   out.push({open:+so.toFixed(3),round:round});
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
