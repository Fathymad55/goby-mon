/* cartoon2d.js — شخصية كرتون كلاسيك: ألوان مسطحة، كونتور واضح، تعبيرات مبالغ فيها، squash/stretch خفيف.
   كل حاجة دالة في الوقت t. نفس الدالة بترسم المعاينة والتصدير. */
(function(){
 if(window.CARTOON2D)return;
 const TAU=Math.PI*2, D=Math.PI/180;
 const L=(a,b,u)=>a+(b-a)*u, sm=u=>u*u*(3-2*u);
 const lerpPose=(A,B,u)=>{const o={};for(const k in A)o[k]=L(A[k],B[k]==null?A[k]:B[k],u);return o};

 /* ---------- أشكال ---------- */
 function shape(g,pts,fill,ink,lw){
  g.beginPath();g.moveTo(pts[0][0],pts[0][1]);
  for(let i=1;i<pts.length;i++)g.lineTo(pts[i][0],pts[i][1]);
  g.closePath();
  if(fill){g.fillStyle=fill;g.fill()}
  if(ink){g.strokeStyle=ink;g.lineWidth=lw;g.stroke()}
 }
 function blob(g,cx,cy,rx,ry,fill,ink,lw,rot){
  g.save();g.translate(cx,cy);if(rot)g.rotate(rot);
  g.beginPath();g.ellipse(0,0,rx,ry,0,0,TAU);
  if(fill){g.fillStyle=fill;g.fill()}
  if(ink){g.strokeStyle=ink;g.lineWidth=lw;g.stroke()}
  g.restore();
 }
 /* طرف (ذراع/رجل): شكل متسع من a لـb */
 function limb(g,ax,ay,bx,by,w1,w2,fill,ink,lw){
  const dx=bx-ax,dy=by-ay,len=Math.hypot(dx,dy)||1,nx=-dy/len,ny=dx/len;
  const p=[[ax+nx*w1,ay+ny*w1],[bx+nx*w2,by+ny*w2],[bx-nx*w2,by-ny*w2],[ax-nx*w1,ay-ny*w1]];
  shape(g,p,fill,ink,lw);
  blob(g,bx,by,w2,w2,fill,ink,lw);
 }

 /* ---------- أوضاع ---------- */
 function pose(act,t){
  const bob=Math.sin(t*TAU*1.1)*.02;
  const base={hipY:0,lean:0,head:0,headX:0,aU1:16,aU2:6,aL1:-14,aL2:-8,bU1:16,bU2:6,bL1:-14,bL2:-8,
   lU1:6,lL1:4,rU1:-6,rL1:-4,mouth:.15,brow:0,eye:1,squash:1,sway:0};
  if(act==="idle"){
   const s=Math.sin(t*TAU*.55);
   return Object.assign(base,{hipY:bob*.5,lean:s*1.2,head:s*1.5,headX:s*.6,
    aU1:14+s*3,aL1:-12-s*3,bU1:14-s*3,bL1:-12+s*3,mouth:.1,squash:1+bob*.4});
  }
  if(act==="walk"){
   const c=t*TAU*1.6, s=Math.sin(c), c2=Math.cos(c);
   return Object.assign(base,{hipY:-Math.abs(c2)*.035,lean:3,
    lU1:s*30,lL1:Math.max(0,-s)*38,rU1:-s*30,rL1:Math.max(0,s)*38,
    aU1:14-s*26,aL1:-16-s*10,bU1:14+s*26,bL1:-16+s*10,
    head:-s*2,mouth:.16,squash:1+Math.abs(c2)*.03,sway:s*.8});
  }
  if(act==="talk"){
   const s=Math.sin(t*TAU*2.6), n=Math.sin(t*TAU*.9);
   return Object.assign(base,{hipY:bob,lean:n*2,head:n*3,headX:n*2,
    aU1:20+n*10,aL1:10+n*16,bU1:16-n*6,bL1:-14+n*10,
    mouth:.15+Math.abs(s)*.55,brow:n*3,eye:1-Math.abs(s)*.08,squash:1});
  }
  if(act==="wave"){
   const s=Math.sin(t*TAU*2.2);
   return Object.assign(base,{hipY:bob,lean:-2,head:3,headX:-1,
    aU1:-105+s*6,aL1:-75+s*22,bU1:16,bL1:-12,mouth:.42,brow:2,squash:1});
  }
  if(act==="surprise"){
   return Object.assign(base,{hipY:-.02,lean:-3,head:-4,headX:0,aU1:-40,aL1:-20,bU1:-40,bL1:-20,
    mouth:.75,brow:7,eye:1.18,squash:1.04});
  }
  if(act==="sad"){
   const n=Math.sin(t*TAU*.6);
   return Object.assign(base,{hipY:bob*1.4,lean:4,head:9,headX:1,aU1:22,aL1:-4,bU1:22,bL1:-4,
    mouth:.02,brow:-6,eye:.92,squash:.99,sway:n*.5});
  }
  if(act==="sit"){
   return Object.assign(base,{hipY:.06,lean:-2,head:1,
    lU1:80,lL1:0,rU1:80,rL1:0,aU1:26,aL1:34,bU1:26,bL1:34,mouth:.12,squash:1});
  }
  return base;
 }

 /* ---------- الرسم ---------- */
 function render(cv,p,t){
  const g=cv.getContext("2d"),W=cv.width,H=cv.height;
  g.setTransform(1,0,0,1,0,0);g.clearRect(0,0,W,H);
  p=p||{};const ch=p.char||{};
  const ink=ch.ink||"#20161c";
  const skin=ch.skin||"#f0c19b", hair=ch.hair||"#221a16", shirt=ch.shirt||"#3f7fd0",
        pants=ch.pants||"#2f3550", shoes=ch.shoes||"#241d20";
  const act=p.act||"idle";
  const P=pose(act,Math.max(0,t||0));
  const S=(p.scale||1)*(H/720)*430;          /* طول الجسم بالبكسل */
  const cx=W*(p.x==null?.5:p.x), cy=H*(p.y==null?.92:p.y);
  const yaw=(p.yaw==null?-14:p.yaw)*D, cosY=Math.cos(yaw), sinY=Math.sin(yaw);
  const lw=Math.max(2.2,S*.016);
  g.lineJoin="round";g.lineCap="round";
  /* ظل على الأرض */
  g.save();g.globalAlpha=.16;blob(g,cx,cy+S*.02,S*.26,S*.045,"#000");g.restore();

  g.save();
  g.translate(cx,cy);
  g.scale(P.squash,P.squash>1?2-P.squash:1+(1-P.squash)*.4);
  g.rotate(P.lean*D*.35);
  const hip=[0,-S*.46-P.hipY*S], sh=[0,-S*.78], neck=-S*.83, headR=S*.205, headY=neck-headR*.92;
  const side=(a)=>a*cosY;   /* دوران الجسم */

  /* الرجلين */
  const leg=(hx,up,lo,w,fill)=>{
   const kx=hx+Math.sin(up*D)*S*.24, ky=hip[1]+Math.cos(up*D)*S*.24;
   const fx=kx+Math.sin((up+lo)*D)*S*.24, fy=ky+Math.cos((up+lo)*D)*S*.24;
   limb(g,hx,hip[1],kx,ky,w,w*.86,fill,ink,lw);
   limb(g,kx,ky,fx,fy,w*.86,w*.7,fill,ink,lw);
   /* الجزمة */
   g.save();g.translate(fx,fy);g.rotate((up+lo)*D*.2);
   shape(g,[[-w*.95,0],[w*1.25,0],[w*1.35,w*.42],[-w*.95,w*.42]],shoes,ink,lw);
   g.restore();
  };
  const legW=S*.066;
  leg(side(-S*.055),P.lU1,P.lL1,legW,pants);
  leg(side(S*.055),P.rU1,P.rL1,legW,pants);

  /* الجسم */
  const bodyW=S*.165;
  shape(g,[[side(-bodyW*.86),sh[1]],[side(bodyW*.86),sh[1]],[side(bodyW*.72),hip[1]+S*.02],[side(-bodyW*.72),hip[1]+S*.02]],shirt,ink,lw);
  /* ذراعين */
  const armW=S*.052;
  const arm=(sx,up,lo,fill)=>{
   const ex=side(sx)+Math.sin(up*D)*S*.2, ey=sh[1]+Math.cos(up*D)*S*.2;
   const hx2=ex+Math.sin((up+lo)*D)*S*.2, hy2=ey+Math.cos((up+lo)*D)*S*.2;
   limb(g,side(sx),sh[1],ex,ey,armW,armW*.9,fill,ink,lw);
   limb(g,ex,ey,hx2,hy2,armW*.9,armW*.72,fill,ink,lw);
   blob(g,hx2,hy2,armW*1.05,armW*1.05,skin,ink,lw);
  };
  arm(-bodyW*.92,P.bU1,P.bL1,shirt);
  arm(bodyW*.92,P.aU1,P.aL1,shirt);

  /* الرقبة والراس */
  shape(g,[[side(-S*.032),sh[1]+S*.01],[side(S*.032),sh[1]+S*.01],[side(S*.03),neck],[side(-S*.03),neck]],skin,ink,lw);
  g.save();g.translate(side(P.headX*S*.004),headY+P.head*0+S*.0);g.rotate(P.head*D*.5);
  blob(g,0,0,headR,headR*1.08,skin,ink,lw);
  /* شعر */
  g.beginPath();
  g.ellipse(0,-headR*.34,headR*1.03,headR*.72,0,Math.PI*1.02,Math.PI*2.02);
  g.closePath();g.fillStyle=hair;g.fill();g.strokeStyle=ink;g.lineWidth=lw;g.stroke();
  if(ch.hairStyle==="long"){shape(g,[[-headR*1.0,-headR*.2],[-headR*1.12,headR*.9],[-headR*.55,headR*.95],[-headR*.62,-headR*.1]],hair,ink,lw);
   shape(g,[[headR*1.0,-headR*.2],[headR*1.12,headR*.9],[headR*.55,headR*.95],[headR*.62,-headR*.1]],hair,ink,lw);}
  if(ch.beard){g.beginPath();g.ellipse(0,headR*.52,headR*.82,headR*.6,0,0,Math.PI);g.fillStyle=hair;g.globalAlpha=.85;g.fill();g.globalAlpha=1;g.strokeStyle=ink;g.lineWidth=lw*.8;g.stroke()}
  /* ودان */
  blob(g,-headR*.98,headR*.02,headR*.17,headR*.24,skin,ink,lw*.8);
  blob(g,headR*.98,headR*.02,headR*.17,headR*.24,skin,ink,lw*.8);
  /* عيون كبيرة */
  const eR=headR*.33*P.eye, eY=-headR*.10, eX=headR*.36*cosY;
  const eyes=[[-eX,eY],[eX,eY]];
  for(const [ex,ey] of eyes){
   blob(g,ex,ey,eR*.92,eR*1.06,"#fff",ink,lw*.9);
   const px=ex+Math.sin(yaw)*eR*.5;
   blob(g,px,ey+eR*.06,eR*.56,eR*.62,"#1b1420",null,0);
  }
  /* حواجب */
  const browY=eY-eR*1.35-P.brow*headR*.05;
  const brow=(x,dir)=>{g.beginPath();g.moveTo(x-eR*.9, browY+dir*headR*.02);g.quadraticCurveTo(x,browY-eR*.42,x+eR*.9,browY+dir*headR*.02);
   g.strokeStyle=ink;g.lineWidth=lw*1.25;g.stroke()};
  brow(-eX,-1);brow(eX,1);
  /* مناخير وفم */
  g.beginPath();g.moveTo(0,eY+eR*.9);g.quadraticCurveTo(headR*.12,eY+eR*1.5,0,eY+eR*1.62);
  g.strokeStyle=ink;g.lineWidth=lw;g.stroke();
  const mY=eY+eR*2.15, mW=headR*.44, mO=P.mouth;
  g.beginPath();g.moveTo(-mW,mY);g.quadraticCurveTo(0,mY+mO*headR*1.15,mW,mY);
  if(mO>.14){g.quadraticCurveTo(0,mY-mO*headR*.25,-mW,mY);}
  g.closePath();
  g.fillStyle=mO>.14?"#7d2b34":"#2a1a1e";g.fill();g.strokeStyle=ink;g.lineWidth=lw;g.stroke();
  g.restore(); /* الراس */
  g.restore(); /* الجسم */

  /* كلمة فوق الراس لو مطلوب */
  if(p.label){g.fillStyle="#dfe8f7";g.font=Math.round(H*.028)+"px system-ui";g.textAlign="center";
   g.fillText(p.label,cx,H*.965)}
 }

 /* تسجيل الأداة */
 function reg(){
  if(!window.STC||STC.get("toon2d"))return;
  STC.reg({id:"toon2d",name:"شخصية كرتون",cat:"شخصيات",icon:"☺",
   desc:"كرتون كلاسيك: ألوان مسطحة، كونتور واضح، تعبيرات كبيرة، حركة مرنة.",
   defaults(){return {x:.5,y:.92,scale:1,yaw:-14,act:"idle",dur:6,
    char:{skin:"#f0c19b",hair:"#221a16",shirt:"#3f7fd0",pants:"#2f3550",shoes:"#241d20",hairStyle:"short",beard:0}}},
   size(){return {w:1280,h:720}},
   render(cv,p,t){render(cv,p,t)}});
 }
 if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",reg);else reg();
 setTimeout(reg,1200);setTimeout(reg,3000);
 window.CARTOON2D={render,pose,reg};
})();
