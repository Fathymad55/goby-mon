/* alley_parallax.js — مشهد حارة مصرية مسطح بستايل أنمي، طبقات بارالاكس + إضاءة متغيرة.
   كل حاجة دالة في الوقت t: نفس t = نفس الفريم. مفيش حالة مخزنة. */
window.ALLEYP=(function(){
 const TAU=Math.PI*2;
 const cl=(v,a,b)=>v<a?a:(v>b?b:v);
 const hash=(a,b)=>{let h=Math.imul((a|0)^0x9e3779b9,0x85ebca6b)^Math.imul((b|0)+0x7f4a7c15,0xc2b2ae35);h^=h>>>13;h=Math.imul(h,0x27d4eb2f);h^=h>>>15;return (h>>>0)/4294967296};
 const lerp=(a,b,u)=>a+(b-a)*u;
 const easeIO=u=>u<.5?2*u*u:1-Math.pow(-2*u+2,2)/2;
 const easeOut=u=>1-Math.pow(1-u,3);
 const backOut=u=>{const c1=1.70158,c3=c1+1;return 1+c3*Math.pow(u-1,3)+c1*Math.pow(u-1,2)};

 const PAL={
  skyTop:"#2c3a63", skyMid:"#7a5a8c", skyLow:"#e08a5c", sun:"#ffd9a0",
  far:"#3a3f63", farHi:"#4a5178",
  mid:"#8a5a48", midHi:"#a8725a", midDark:"#6a4238",
  near:"#c98d63", nearHi:"#dfa87c", nearDark:"#8a5a40",
  ink:"#2a1c22", warm:"#ffb877", cool:"#6f7fbf",
  street:"#4a3a3a", streetHi:"#5e4a46", curb:"#6a5850"
 };

 function layer(g,W,H,scroll,scale,draw){
  g.save();
  g.translate(-scroll*scale,0);
  draw(g,W*scale,H);
  g.restore();
 }

 /* ---------- طبقة السما ---------- */
 function sky(g,W,H,t){
  const gd=g.createLinearGradient(0,0,0,H*.72);
  gd.addColorStop(0,PAL.skyTop);gd.addColorStop(.55,PAL.skyMid);gd.addColorStop(1,PAL.skyLow);
  g.fillStyle=gd;g.fillRect(0,0,W,H);
  /* شمس غاربة */
  const sx=W*.72, sy=H*.30;
  const rg=g.createRadialGradient(sx,sy,6,sx,sy,W*.22);
  rg.addColorStop(0,"rgba(255,225,170,.95)");rg.addColorStop(.3,"rgba(255,190,130,.45)");rg.addColorStop(1,"rgba(255,190,130,0)");
  g.fillStyle=rg;g.beginPath();g.arc(sx,sy,W*.22,0,TAU);g.fill();
  g.fillStyle="#ffe9c4";g.beginPath();g.arc(sx,sy,W*.035,0,TAU);g.fill();
  /* سحاب مسطح */
  for(let i=0;i<7;i++){
   const x=((i*W*.21+W*.05)+t*6*(1+i*.05))%(W*1.3)-W*.1, y=H*(.12+((i*37)%40)/260);
   g.fillStyle="rgba(255,205,170,"+(0.10+0.05*Math.sin(i+t*.3))+")";
   g.beginPath();g.ellipse(x,y,W*.11,H*.022,0,0,TAU);g.fill();
   g.beginPath();g.ellipse(x+W*.05,y-H*.012,W*.07,H*.017,0,0,TAU);g.fill();
  }
 }

 /* ---------- طبقة بعيدة: مآذن وقباب ---------- */
 function far(g,W,H,t){
  g.fillStyle=PAL.far;
  for(let i=0;i<9;i++){
   const x=W*(.04+i*.115), bw=W*(.06+hash(i,3)*.05), bh=H*(.16+hash(i,7)*.12);
   g.fillRect(x,H*.745-bh,bw,bh);
  }
  /* مأذنة */
  const mx=W*.28, mh=H*.34;
  g.fillRect(mx,H*.745-mh,W*.016,mh);
  g.beginPath();g.moveTo(mx-W*.006,H*.745-mh);g.lineTo(mx+W*.008,H*.745-mh-H*.035);g.lineTo(mx+W*.022,H*.745-mh);g.closePath();g.fill();
  g.fillRect(mx+W*.016,H*.745-mh-H*.012,W*.01,H*.012);
  /* قبة */
  const dx=W*.62;
  g.beginPath();g.arc(dx,H*.62,W*.045,Math.PI,TAU);g.fill();
  g.fillRect(dx-W*.045,H*.62,W*.09,H*.04);
  g.fillStyle=PAL.farHi;
  for(let i=0;i<9;i++){const x=W*(.04+i*.115);g.fillRect(x,H*.745-H*(.02+hash(i,11)*.03),W*(.06+hash(i,3)*.05),H*.008)}
 }

 /* ---------- طبقة وسطى: عمارات وشبابيك ---------- */
 function mid(g,W,H,t){
  for(let i=0;i<7;i++){
   const x=W*(.02+i*.155), bw=W*.135, bh=H*(.30+hash(i,21)*.14), y=H*.80-bh;
   g.fillStyle=i%2?PAL.mid:PAL.midDark;
   g.fillRect(x,y,bw,bh+H*.06);
   g.strokeStyle=PAL.ink;g.lineWidth=3;g.strokeRect(x,y,bw,bh+H*.06);
   /* حافة مضيئة */
   g.fillStyle=PAL.midHi;g.fillRect(x,y,bw,H*.006);
   /* شبابيك */
   const cols=2, rows=Math.max(2,Math.round(bh/(H*.075)));
   for(let r=0;r<rows;r++)for(let c=0;c<cols;c++){
    const wx=x+bw*(.18+c*.36), wy=y+bh*(.10+r*.16);
    const lit=hash(i*31+r*7+c,5)>.45;
    g.fillStyle=lit?"#ffd08a":"#2a2334";
    g.fillRect(wx,wy,bw*.2,bh*.085);
    g.fillStyle=PAL.ink;g.fillRect(wx,wy,bw*.2,H*.004);
    if(lit){g.fillStyle="rgba(255,200,120,.18)";g.fillRect(wx-bw*.03,wy-bh*.01,bw*.26,bh*.11)}
   }
   /* مشربية خشب */
   if(i%3===0){g.fillStyle="#6a4a32";g.fillRect(x+bw*.62,y+bh*.22,bw*.24,bh*.16);
    g.fillStyle="#8a6242";for(let k=0;k<3;k++)g.fillRect(x+bw*.64,y+bh*.24+k*bh*.05,bw*.2,H*.004)}
   /* تكييف */
   if(hash(i,9)>.5){g.fillStyle="#b8b0a4";g.fillRect(x+bw*.08,y+bh*.6,bw*.14,bh*.06);g.fillStyle=PAL.ink;g.fillRect(x+bw*.08,y+bh*.6,bw*.14,H*.003)}
  }
 }

 /* ---------- طبقة قريبة: قهوة بلدي ومحلات ---------- */
 function near(g,W,H,t){
  /* الأرض */
  g.fillStyle=PAL.street;g.fillRect(0,H*.80,W,H*.20);
  g.fillStyle=PAL.streetHi;g.fillRect(0,H*.80,W,H*.010);
 /* منظور: خطوط الأرض بتتجمع عند نقطة تلاشي */
 const vx=W*.80, vy=H*.80;
 g.strokeStyle="rgba(28,18,24,.30)";g.lineWidth=2.5;
 for(let i=0;i<8;i++){const bx=W*(-.15+i*.20);g.beginPath();g.moveTo(bx,H*1.05);g.lineTo(vx+(bx-vx)*.10,vy);g.stroke();}
 /* رصيف مايل */
 g.fillStyle=PAL.curb;
 g.beginPath();g.moveTo(0,H*.80);g.lineTo(vx,vy);g.lineTo(vx,H*.818);g.lineTo(0,H*.852);g.closePath();g.fill();
 g.strokeStyle=PAL.ink;g.lineWidth=3;g.beginPath();g.moveTo(0,H*.852);g.lineTo(vx,H*.818);g.stroke();
  /* رصيف */
  g.fillStyle=PAL.curb;g.fillRect(0,H*.782,W,H*.022);
  /* واجهة قهوة على الشمال */
  const x0=W*.04, w0=W*.30, y0=H*.34, h0=H*.465;
  g.fillStyle="#a8724a";g.fillRect(x0,y0,w0,h0);
  g.fillStyle="#8a5a3a";g.fillRect(x0,y0,w0,H*.014);
  /* مظلة */
  g.fillStyle="#c0392b";
  g.beginPath();g.moveTo(x0-W*.02,H*.40);g.lineTo(x0+w0+W*.02,H*.40);g.lineTo(x0+w0-W*.01,H*.345);g.lineTo(x0+W*.01,H*.345);g.closePath();g.fill();
  g.fillStyle="#e0a33c";
  for(let i=0;i<5;i++){const x=x0-W*.02+i*(w0+W*.04)/5;g.beginPath();g.moveTo(x,H*.40);g.lineTo(x+(w0+W*.04)/10,H*.40);g.lineTo(x+(w0+W*.04)/10-w0*.02,H*.345);g.lineTo(x-w0*.02,H*.345);g.closePath();g.fill()}
  /* كراسي وترابيزة */
  for(let i=0;i<3;i++){
   const cx=x0+w0*(.18+i*.3), cy=H*.68;
   g.fillStyle="#3a2a22";g.fillRect(cx,cy-H*.055,W*.028,H*.055);
   g.fillStyle="#5a4030";g.fillRect(cx-W*.006,cy-H*.075,W*.04,H*.022);
  }
  g.fillStyle="#4a3324";g.fillRect(x0+w0*.2,H*.63,w0*.5,H*.012);
  /* باب القهوة */
  g.fillStyle="#2a1c16";g.fillRect(x0+w0*.62,H*.46,w0*.2,h0*.62);
  g.fillStyle="#c8a45a";g.fillRect(x0+w0*.70,H*.60,w0*.012,h0*.06);
  /* فوانيس معلقة */
  for(let i=0;i<4;i++){
   const fx=x0+w0*(.12+i*.24), fy=H*.415+Math.sin(t*1.6+i)*H*.002;
   g.strokeStyle=PAL.ink;g.lineWidth=2;g.beginPath();g.moveTo(fx,H*.345);g.lineTo(fx,fy);g.stroke();
   g.fillStyle="#ffd08a";g.beginPath();g.arc(fx,fy+H*.012,W*.009,0,TAU);g.fill();
   g.fillStyle="rgba(255,200,120,.25)";g.beginPath();g.arc(fx,fy+H*.012,W*.024,0,TAU);g.fill();
  }
  /* كشك على اليمين */
  const kx=W*.66, kw=W*.24;
  g.fillStyle="#3f6a5a";g.fillRect(kx,H*.46,kw,H*.345);
  g.fillStyle="#2a4a40";g.fillRect(kx,H*.46,kw,H*.016);
  g.fillStyle="#ffd08a";g.fillRect(kx+kw*.12,H*.50,kw*.76,H*.14);
  g.fillStyle="#2a3a34";for(let i=0;i<4;i++)g.fillRect(kx+kw*(.16+i*.19),H*.51,kw*.1,H*.115);
  /* غسيل معلق */
  g.strokeStyle=PAL.ink;g.lineWidth=2;
  g.beginPath();g.moveTo(W*.36,H*.30);g.quadraticCurveTo(W*.55,H*.335,W*.68,H*.30);g.stroke();
  const cloth=["#e0a33c","#c0392b","#dfe8f4","#4a7ec4","#7a9a5a"];
  for(let i=0;i<5;i++){
   const u=i/4, cx=lerp(W*.37,W*.67,u), cy=H*.30+Math.sin(u*Math.PI)*H*.028;
   const sw=Math.sin(t*2.6+i*1.3)*W*.009;
   g.fillStyle=cloth[i];
   g.beginPath();g.moveTo(cx-W*.014,cy);g.lineTo(cx+W*.014,cy);g.lineTo(cx+W*.012+sw,cy+H*.045);g.lineTo(cx-W*.016+sw,cy+H*.045);g.closePath();g.fill();
  }
  /* نخلة */
  g.fillStyle="#3a2a20";g.fillRect(W*.60,H*.42,W*.012,H*.30);
  g.fillStyle="#2f5a3a";
  for(let i=0;i<7;i++){const a=-Math.PI/2+(i-3)*.42+Math.sin(t*.7+i)*.03;
   g.beginPath();g.moveTo(W*.606,H*.42);
   g.quadraticCurveTo(W*.606+Math.cos(a)*W*.07,H*.42+Math.sin(a)*H*.07,W*.606+Math.cos(a)*W*.11,H*.42+Math.sin(a)*H*.05+H*.02);
   g.quadraticCurveTo(W*.606+Math.cos(a)*W*.06,H*.42+Math.sin(a)*H*.045,W*.606,H*.42);g.fill()}
 }

 /* ---------- طبقة قدام: حافة وأشكال ---------- */
 function fore(g,W,H,t){
  /* حافة الأرض القدام */
  g.fillStyle="#241a1a";g.fillRect(0,H*.965,W,H*.035);
  /* قطة */
  const cx=W*.30, cy=H*.945;
  g.fillStyle="#1a1418";
  g.beginPath();g.ellipse(cx,cy,W*.016,H*.012,0,0,TAU);g.fill();
  g.beginPath();g.arc(cx+W*.013,cy-H*.008,W*.008,0,TAU);g.fill();
  g.beginPath();g.moveTo(cx+W*.008,cy-H*.014);g.lineTo(cx+W*.011,cy-H*.021);g.lineTo(cx+W*.014,cy-H*.014);g.fill();
  g.beginPath();g.moveTo(cx+W*.006,cy-H*.013);g.lineTo(cx+W*.009,cy-H*.020);g.lineTo(cx+W*.012,cy-H*.013);g.fill();
  g.beginPath();g.moveTo(cx-W*.015,cy);g.quadraticCurveTo(cx-W*.03,cy-H*.02+Math.sin(t*1.4)*H*.004,cx-W*.034,cy-H*.006);g.lineWidth=H*.004;g.strokeStyle="#1a1418";g.stroke();
  /* سلك كهربا */
  g.strokeStyle="#141018";g.lineWidth=H*.005;
  g.beginPath();g.moveTo(0,H*.18);g.quadraticCurveTo(W*.5,H*.26,W,H*.16);g.stroke();
 }

 function haze(g,W,H,a){
  const gd=g.createLinearGradient(0,H*.45,0,H*.86);
  gd.addColorStop(0,"rgba(210,170,150,0)");gd.addColorStop(1,"rgba(210,170,150,"+a+")");
  g.fillStyle=gd;g.fillRect(0,H*.40,W,H*.50);
 }

 function detail(g,W,H,t){
  /* بسطة فاكهة */
  const sx=W*.015, sy=H*.865;
  g.fillStyle="#6a4224";g.fillRect(sx,sy,W*.14,H*.055);
  g.strokeStyle=PAL.ink;g.lineWidth=3;g.strokeRect(sx,sy,W*.14,H*.055);
  const fr=["#d94f2b","#e0a33c","#8aa63c","#c0392b","#e8b04a"];
  for(let i=0;i<5;i++){g.fillStyle=fr[i];g.beginPath();g.arc(sx+W*.018+i*W*.026,sy-H*.008,W*.009,0,TAU);g.fill();g.strokeStyle=PAL.ink;g.lineWidth=2;g.stroke()}
  /* تكاتك */
  const tx=W*.26, ty=H*.905, tw=W*.16, th=H*.075;
  g.fillStyle="#1f6f5a";g.beginPath();g.moveTo(tx,ty);g.lineTo(tx+tw*.18,ty-th*.95);g.lineTo(tx+tw*.86,ty-th*.95);g.lineTo(tx+tw,ty-th*.25);g.lineTo(tx+tw,ty);g.closePath();g.fill();
  g.strokeStyle=PAL.ink;g.lineWidth=3.5;g.stroke();
  g.fillStyle="#123f34";g.beginPath();g.moveTo(tx+tw*.2,ty-th*.9);g.lineTo(tx+tw*.82,ty-th*.9);g.lineTo(tx+tw*.9,ty-th*.55);g.lineTo(tx+tw*.16,ty-th*.55);g.closePath();g.fill();
  g.fillStyle="#0f0c10";
  g.beginPath();g.arc(tx+tw*.22,ty,W*.016,0,TAU);g.fill();
  g.beginPath();g.arc(tx+tw*.84,ty,W*.016,0,TAU);g.fill();
  g.fillStyle="#c8c0b0";g.beginPath();g.arc(tx+tw*.22,ty,W*.006,0,TAU);g.fill();
  /* يافطة عربي */
  const gx=W*.455, gy=H*.585, gw=W*.105, gh=H*.048;
  g.fillStyle="#e8dcc0";g.fillRect(gx,gy,gw,gh);
  g.strokeStyle=PAL.ink;g.lineWidth=3.5;g.strokeRect(gx,gy,gw,gh);
  g.fillStyle="#2a1c22";g.font="bold "+Math.round(H*.030)+"px 'Noto Naskh Arabic',serif";g.textAlign="center";g.textBaseline="middle";
  g.fillText("قهوة",gx+gw/2,gy+gh*.52);
 }

 /* ---------- عناصر متحركة بجد ---------- */
 let CH=null;
 function charCv(){
  if(!CH){CH=document.createElement("canvas");CH.width=420;CH.height=620;}
  return CH;
 }
 function drawWalker(g,W,H,t,opt){
  const o=opt||{};
  const u=cl((t-(o.t0||0))/(o.dur||12),0,1);
  const uu=u<0.88?easeIO(u/0.88):1+0.012*Math.sin((u-0.88)/0.12*Math.PI);
  const x=lerp(o.x0,o.x1,uu);
  const y=o.y||H*.95, sc=o.sc||0.62;
  if(!window.CARTOON2D)return;
  const cv=charCv();const cg=cv.getContext('2d');
  cg.setTransform(1,0,0,1,0,0);cg.clearRect(0,0,cv.width,cv.height);
  window.CARTOON2D.render(cv,{x:.5,y:.97,scale:1,yaw:o.yaw==null?-16:o.yaw,act:"walk",
   char:o.char||{skin:"#e8b98f",hair:"#221a16",shirt:"#3f7fd0",pants:"#2f3550",shoes:"#241d20",hairStyle:"short"}},t*o.rate||t);
  const h=H*sc, w=h*cv.width/cv.height;
  g.drawImage(cv,x-w/2,y-h,w,h);
 }
 function smoke(g,W,H,t){
  for(let i=0;i<9;i++){
   const ph=easeOut(((t*0.32+i*0.13)%1));
   const x=W*.20+Math.sin(ph*6+i)*W*.012+ph*W*.03, y=H*.34-ph*H*.22;
   const r=W*(.005+ph*.024)*(1+0.10*Math.sin(t*3+i));
   g.fillStyle="rgba(232,226,220,"+(0.32*(1-ph)*(1-ph))+")";
   g.beginPath();g.arc(x,y,r,0,TAU);g.fill();
  }
 }
 function doorSwing(g,W,H,t){
  const x0=W*.04, w0=W*.30, y0=H*.34, h0=H*.465;
  const dx=x0+w0*.62, dw=w0*.20, dy=y0+h0*.20, dh=h0*.62;
  const u=cl((t-1.2)/2.2,0,1);
  let a;
  if(u<0.15) a=-0.14*(u/0.15);                       /* تحضير: الباب بيرجع شوية */
  else if(u<0.62) a=backOut((u-0.15)/0.47)*1.12;      /* يفتح بتجاوز */
  else a=1.12-0.10*Math.sin((u-0.62)/0.38*Math.PI);   /* يرتد ويستقر */
  const ww=dw*Math.abs(Math.cos(a));
  g.fillStyle="#120c0e";g.fillRect(dx,dy,dw,dh);
  g.fillStyle="#6a4630";
  g.beginPath();g.moveTo(dx,dy);g.lineTo(dx+ww,dy+dh*.03);g.lineTo(dx+ww,dy+dh*.97);g.lineTo(dx,dy+dh);g.closePath();g.fill();
  g.strokeStyle=PAL.ink;g.lineWidth=3;g.stroke();
  g.fillStyle="#c8a45a";g.beginPath();g.arc(dx+ww*.82,dy+dh*.52,W*.004,0,TAU);g.fill();
  if(u>.02&&u<.98){g.fillStyle="rgba(255,200,130,"+(0.28*(1-u))+")";g.fillRect(dx,dy,dw,dh)}
 }
 function catMove(g,W,H,t){
  const u=cl(t/12,0,1);
  const cu=cl((t-0.4)/1.1,0,1);                       /* قفزة القطة */
  let hop=0, sq=1;
  if(cu>0&&cu<0.22){sq=1-0.16*(cu/0.22);}             /* تحضير: تنضغط */
  else if(cu>=0.22&&cu<0.72){const v=(cu-0.22)/0.5;hop=Math.sin(v*Math.PI)*H*.045;sq=1+0.14*Math.sin(v*Math.PI);}
  else if(cu>=0.72&&cu<1){sq=1-0.10*Math.sin((cu-0.72)/0.28*Math.PI);}
  const cx=lerp(W*.30,W*.52,easeIO(u)), cy=H*.945+Math.sin(t*3)*H*.002-hop;
  const sw=Math.sin(t*2.4)*W*.002;
  g.fillStyle="#1a1418";
  g.beginPath();g.ellipse(cx,cy,W*.016,H*.012,0,0,TAU);g.fill();
  g.beginPath();g.arc(cx+W*.013,cy-H*.008,W*.008,0,TAU);g.fill();
  g.beginPath();g.moveTo(cx+W*.008,cy-H*.014);g.lineTo(cx+W*.011,cy-H*.021);g.lineTo(cx+W*.014,cy-H*.014);g.fill();
  g.beginPath();g.moveTo(cx+W*.006,cy-H*.013);g.lineTo(cx+W*.009,cy-H*.020);g.lineTo(cx+W*.012,cy-H*.013);g.fill();
  g.strokeStyle="#1a1418";g.lineWidth=H*.004;
  g.beginPath();g.moveTo(cx-W*.015,cy);g.quadraticCurveTo(cx-W*.030,cy-H*.022+sw,cx-W*.036,cy-H*.004+sw);g.stroke();
 }

 /* ---------- إضاءة ---------- */
 function light(g,W,H,t){
  /* شعاع بين العمارات */
  const u=(Math.sin(t*.35)*.5+.5);
  g.save();g.globalCompositeOperation="lighter";
  const gx=W*(.58+u*.06);
  const gd=g.createLinearGradient(gx,0,gx-W*.12,H);
  gd.addColorStop(0,"rgba(255,196,130,.20)");gd.addColorStop(1,"rgba(255,196,130,0)");
  g.fillStyle=gd;
  g.beginPath();g.moveTo(gx-W*.02,0);g.lineTo(gx+W*.06,0);g.lineTo(gx-W*.14,H);g.lineTo(gx-W*.26,H);g.closePath();g.fill();
  g.restore();
  /* تحول اللون مع الوقت */
  g.save();g.globalCompositeOperation="soft-light";g.globalAlpha=.35;
  const warm=cl(.5+.5*Math.sin(t*.5),0,1);
  const gd2=g.createLinearGradient(0,0,W,H);
  gd2.addColorStop(0,"rgba("+Math.round(255)+","+Math.round(150+40*warm)+",90,.5)");
  gd2.addColorStop(1,"rgba(80,110,190,.45)");
  g.fillStyle=gd2;g.fillRect(0,0,W,H);g.restore();
  /* ذرات تراب */
  for(let i=0;i<40;i++){
   const x=(hash(i,3)*W+t*W*.012)%W, y=H*.25+hash(i,7)*H*.55+Math.sin(t*.8+i)*H*.006;
   g.fillStyle="rgba(255,225,180,"+(.06+hash(i,11)*.12)+")";
   g.beginPath();g.arc(x,y,1.2+hash(i,13)*1.6,0,TAU);g.fill();
  }
  /* فينييت */
  const vg=g.createRadialGradient(W*.5,H*.5,H*.35,W*.5,H*.5,H*.95);
  vg.addColorStop(0,"rgba(0,0,0,0)");vg.addColorStop(1,"rgba(10,6,14,.55)");
  g.fillStyle=vg;g.fillRect(0,0,W,H);
 }

 function render(cv,p,t,W,H){
  const g=cv.getContext("2d");
  W=W||cv.width;H=H||cv.height;
  g.setTransform(1,0,0,1,0,0);g.clearRect(0,0,W,H);
  const dur=(p&&p.dur)||12;
  const u=cl(t/dur,0,1);
  const vert=(H/W)>1.2;
  const Hb=vert?Math.round(W*1.08):H;
  const oy=vert?Math.round((H-Hb)*0.30):0;
  if(vert){
   /* سما ممتدة لفوق وأرض ممتدة لتحت عشان الكادر يبقى مليان */
   const gd=g.createLinearGradient(0,0,0,oy+Hb*.62);
   gd.addColorStop(0,PAL.skyTop);gd.addColorStop(.6,PAL.skyMid);gd.addColorStop(1,PAL.skyLow);
   g.fillStyle=gd;g.fillRect(0,0,W,H);
   g.fillStyle=PAL.street;g.fillRect(0,oy+Hb*.795,W,H-(oy+Hb*.795));
   g.fillStyle=PAL.streetHi;g.fillRect(0,oy+Hb*.795,W,Hb*.010);
  }
  const pan=lerp(-W*.035,W*.035,u);
  const zoom=(vert?1.30:1)+u*.045;
  g.save();
  g.translate(0,oy);
  g.translate(W/2,Hb/2);g.scale(zoom,zoom);g.translate(-W/2,-Hb/2);
  layer(g,W,Hb,pan*.12,1.0,(gg,ww,hh)=>sky(gg,ww,hh,t));
  layer(g,W,Hb,pan*.28,1.0,(gg,ww,hh)=>far(gg,ww,hh,t));
  haze(g,W,Hb,.20);
  layer(g,W,Hb,pan*.55,1.0,(gg,ww,hh)=>mid(gg,ww,hh,t));
  haze(g,W,Hb,.12);
  layer(g,W,Hb,pan*.95,1.0,(gg,ww,hh)=>{near(gg,ww,hh,t);doorSwing(gg,ww,hh,t);smoke(gg,ww,hh,t)});
  layer(g,W,Hb,pan*1.35,1.0,(gg,ww,hh)=>{fore(gg,ww,hh,t);detail(gg,ww,hh,t);catMove(gg,ww,hh,t)});
  layer(g,W,Hb,pan*1.10,1.0,(gg,ww,hh)=>drawWalker(gg,ww,hh,t,{x0:W*.28,x1:W*.92,y:Hb*.795,sc:.24,yaw:-150,rate:1.15,
   char:{skin:"#d9a273",hair:"#1a1418",shirt:"#8a5a48",pants:"#3a3f52",shoes:"#241d20",hairStyle:"short"}}));
  layer(g,W,Hb,pan*1.20,1.0,(gg,ww,hh)=>drawWalker(gg,ww,hh,t,{x0:W*.99,x1:W*.42,y:Hb*.905,sc:.42,yaw:-16,rate:1,
   char:{skin:"#e8b98f",hair:"#221a16",shirt:"#c0392b",pants:"#2f3550",shoes:"#241d20",hairStyle:"short"}}));
  light(g,W,Hb,t);
  g.restore();
  if(vert){
   /* فينييت عمودي فوق وتحت */
   const vg=g.createLinearGradient(0,0,0,H);
   vg.addColorStop(0,"rgba(8,6,12,.55)");vg.addColorStop(.18,"rgba(8,6,12,0)");
   vg.addColorStop(.82,"rgba(8,6,12,0)");vg.addColorStop(1,"rgba(8,6,12,.55)");
   g.fillStyle=vg;g.fillRect(0,0,W,H);
  }
 }
 return {render};
})();
