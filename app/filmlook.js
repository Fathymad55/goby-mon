/* filmlook.js — داخل القهوة البلدي + طبقة جو سينمائية (رسم بروكيدورال، مفيش نت) */
window.FILMLOOK=(function(){
 function rnd(seed){let s=seed>>>0;return function(){s=(s*1664525+1013904223)>>>0;return s/4294967296}}
 function plaster(ctx,x,y,w,h,base,seed){
  ctx.fillStyle=base;ctx.fillRect(x,y,w,h);
  const r=rnd(seed);
  for(let i=0;i<Math.round(w*h/420);i++){
   const px=x+r()*w, py=y+r()*h, s=1+r()*2.2;
   ctx.fillStyle='rgba('+(r()<0.5?'0,0,0,':'255,255,255,')+(0.03+r()*0.09).toFixed(3)+')';
   ctx.fillRect(px,py,s,s);
  }
  for(let i=0;i<46;i++){
   const px=x+r()*w, py=y+r()*h, ww=30+r()*140, hh=10+r()*70;
   const dark=r()<0.6;
   const g=ctx.createRadialGradient(px,py,1,px,py,Math.max(ww,hh));
   g.addColorStop(0,(dark?'rgba(52,38,26,':'rgba(150,124,96,')+(0.05+r()*0.10).toFixed(3)+')');
   g.addColorStop(1,(dark?'rgba(52,38,26,':'rgba(150,124,96,')+'0)');
   ctx.fillStyle=g;ctx.beginPath();ctx.ellipse(px,py,ww,hh,0,0,7);ctx.fill();
  }
  /* شقوق رأسية خفيفة */
  for(let i=0;i<7;i++){
   const px=x+r()*w;
   ctx.strokeStyle='rgba(30,20,14,'+(0.05+r()*0.07).toFixed(3)+')';ctx.lineWidth=1+r()*2;
   ctx.beginPath();ctx.moveTo(px,y);ctx.bezierCurveTo(px+8,y+h*0.4,px-6,y+h*0.7,px+4,y+h);ctx.stroke();
  }
 }
 function wood(ctx,x,y,w,h,seed){
  const r=rnd(seed);
  const g=ctx.createLinearGradient(0,y,0,y+h);
  g.addColorStop(0,'#5a3a22');g.addColorStop(0.45,'#6d4728');g.addColorStop(1,'#3d2617');
  ctx.fillStyle=g;ctx.fillRect(x,y,w,h);
  for(let i=0;i<Math.round(w/7);i++){
   const px=x+r()*w;
   ctx.strokeStyle='rgba('+(r()<0.6?'0,0,0,':'255,220,180,')+(0.04+r()*0.10).toFixed(3)+')';
   ctx.lineWidth=0.6+r()*1.6;ctx.beginPath();
   ctx.moveTo(px,y);ctx.bezierCurveTo(px+6,y+h*0.3,px-6,y+h*0.7,px+3,y+h);ctx.stroke();
  }
 }
 function tile(ctx,x,y,w,h,seed){
  const r=rnd(seed);
  ctx.fillStyle='#3a3630';ctx.fillRect(x,y,w,h);
  const tw=w/9;
  for(let i=0;i<10;i++)for(let j=0;j<3;j++){
   ctx.fillStyle='rgba('+(150+r()*40).toFixed(0)+','+(140+r()*35).toFixed(0)+','+(120+r()*30).toFixed(0)+',0.16)';
   ctx.fillRect(x+i*tw+1,y+j*(h/3)+1,tw-2,h/3-2);
  }
  const g=ctx.createLinearGradient(0,y,0,y+h);
  g.addColorStop(0,'rgba(0,0,0,0.55)');g.addColorStop(0.5,'rgba(0,0,0,0.1)');g.addColorStop(1,'rgba(0,0,0,0.35)');
  ctx.fillStyle=g;ctx.fillRect(x,y,w,h);
 }
 function contact(ctx,cx,cy,rx,ry,a){
  const g=ctx.createRadialGradient(cx,cy,1,cx,cy,Math.max(rx,ry));
  g.addColorStop(0,'rgba(0,0,0,'+a+')');g.addColorStop(0.55,'rgba(0,0,0,'+(a*0.45).toFixed(3)+')');g.addColorStop(1,'rgba(0,0,0,0)');
  ctx.save();ctx.translate(cx,cy);ctx.scale(1,ry/rx);ctx.fillStyle=g;ctx.beginPath();ctx.arc(0,0,rx,0,7);ctx.fill();ctx.restore();
 }
 /* داخل القهوة: حيطة ورا + رفوف وكوبايات + منضدة خشب + باب على اليمين + لمبة دافية */
 function ahwa(ctx,w,h,lt,pp){
  const W=w,H=h;
  /* سقف */
  ctx.fillStyle='#150e09';ctx.fillRect(0,0,W,H*0.12);
  /* الحيطة الخلفية */
  const bx0=W*0.17,bx1=W*0.83,by0=H*0.12,by1=H*0.62;
  plaster(ctx,bx0,by0,bx1-bx0,by1-by0,'#4a3a2b',7);
  /* حيطة شمال (منظور) */
  const lg=ctx.createLinearGradient(0,0,bx0,0);
  lg.addColorStop(0,'#2b2018');lg.addColorStop(1,'#3d2f23');
  ctx.fillStyle=lg;ctx.beginPath();ctx.moveTo(0,H*0.02);ctx.lineTo(bx0,by0);ctx.lineTo(bx0,by1);ctx.lineTo(0,H*0.94);ctx.closePath();ctx.fill();
  /* حيطة يمين + باب بنور دافي */
  const rg=ctx.createLinearGradient(W,0,bx1,0);
  rg.addColorStop(0,'#241a13');rg.addColorStop(1,'#3a2c21');
  ctx.fillStyle=rg;ctx.beginPath();ctx.moveTo(W,H*0.02);ctx.lineTo(bx1,by0);ctx.lineTo(bx1,by1);ctx.lineTo(W,H*0.94);ctx.closePath();ctx.fill();
  const dx0=W*0.845,dx1=W*0.985,dy0=H*0.20,dy1=H*0.80;
  const dg=ctx.createLinearGradient(dx0,dy0,dx1,dy1);
  dg.addColorStop(0,'rgba(255,186,104,0.55)');dg.addColorStop(0.45,'rgba(255,150,70,0.20)');dg.addColorStop(1,'rgba(90,55,25,0.05)');
  ctx.fillStyle=dg;ctx.beginPath();ctx.moveTo(dx0,dy0);ctx.lineTo(dx1,H*0.14);ctx.lineTo(dx1,H*0.86);ctx.lineTo(dx0,dy1);ctx.closePath();ctx.fill();
  /* إطار الباب */
  ctx.strokeStyle='rgba(28,18,12,0.95)';ctx.lineWidth=Math.max(3,W*0.006);
  ctx.beginPath();ctx.moveTo(dx0,dy0);ctx.lineTo(dx1,H*0.14);ctx.moveTo(dx0,dy1);ctx.lineTo(dx1,H*0.86);ctx.stroke();
  ctx.beginPath();ctx.moveTo(dx0,dy0);ctx.lineTo(dx0,dy1);ctx.stroke();
  const sp=ctx.createLinearGradient(dx0,0,dx0-W*0.35,0);
  sp.addColorStop(0,'rgba(255,178,96,0.16)');sp.addColorStop(1,'rgba(255,178,96,0)');
  ctx.fillStyle=sp;ctx.fillRect(dx0-W*0.35,dy0,W*0.35,dy1-dy0);
  /* أرضية بمنظور */
  ctx.save();
  ctx.beginPath();ctx.moveTo(bx0,by1);ctx.lineTo(bx1,by1);ctx.lineTo(W,H);ctx.lineTo(0,H);ctx.closePath();ctx.clip();
  tile(ctx,0,by1,W,H-by1,11);
  for(let i=-6;i<=6;i++){
   const xb=bx0+(bx1-bx0)*(i+6)/12, xf=W*0.5+i*W*0.13;
   ctx.strokeStyle='rgba(255,235,205,0.05)';ctx.lineWidth=1.5;
   ctx.beginPath();ctx.moveTo(xb,by1);ctx.lineTo(xf,H);ctx.stroke();
  }
  for(let k=1;k<=5;k++){
   const y=by1+(H-by1)*Math.pow(k/5,1.8);
   ctx.strokeStyle='rgba(255,235,205,0.045)';ctx.lineWidth=1.5;
   ctx.beginPath();ctx.moveTo(0,y);ctx.lineTo(W,y);ctx.stroke();
  }
  const fd=ctx.createLinearGradient(0,by1,0,H);
  fd.addColorStop(0,'rgba(0,0,0,0.05)');fd.addColorStop(1,'rgba(0,0,0,0.45)');
  ctx.fillStyle=fd;ctx.fillRect(0,by1,W,H-by1);
  ctx.restore();
  /* رفوف على الحيطة الخلفية */
  [0.27,0.41].forEach((sy,i)=>{
   const y=H*sy,x0=W*0.23,x1=W*0.56,hh=H*0.016;
   wood(ctx,x0,y,x1-x0,hh,20+i);
   contact(ctx,(x0+x1)/2,y+hh*2,(x1-x0)*0.5,hh*1.6,0.32);
   const r=rnd(31+i*7);
   for(let k=0;k<9;k++){
    const cw=W*0.026*(0.8+r()*0.5),ch=H*0.030*(0.8+r()*0.6);
    const cx=x0+(k+0.5)*(x1-x0)/9+(r()-0.5)*10;
    const kind=r();
    ctx.fillStyle=kind<0.4?'rgba(226,214,188,0.28)':(kind<0.75?'rgba(180,150,110,0.30)':'rgba(140,170,160,0.22)');
    if(kind<0.55){ctx.beginPath();ctx.moveTo(cx-cw/2,y);ctx.lineTo(cx+cw/2,y);ctx.lineTo(cx+cw*0.34,y-ch);ctx.lineTo(cx-cw*0.34,y-ch);ctx.closePath();ctx.fill();}
    else{ctx.fillRect(cx-cw/2,y-ch,cw,ch)}
    ctx.strokeStyle='rgba(255,242,220,0.30)';ctx.lineWidth=1.1;ctx.stroke();
    ctx.fillStyle='rgba(255,255,255,0.10)';ctx.fillRect(cx-cw*0.30,y-ch*0.92,cw*0.16,ch*0.55);
   }
  });
  /* لمبة معلقة فوق المنضدة */
  const lx=W*0.36,ly=H*0.16;
  ctx.strokeStyle='rgba(18,12,8,0.95)';ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(lx,H*0.02);ctx.lineTo(lx,ly);ctx.stroke();
  const lb=ctx.createRadialGradient(lx,ly,2,lx,ly,H*0.40);
  lb.addColorStop(0,'rgba(255,208,132,0.70)');lb.addColorStop(0.18,'rgba(255,170,84,0.26)');lb.addColorStop(1,'rgba(255,150,60,0)');
  ctx.fillStyle=lb;ctx.beginPath();ctx.arc(lx,ly,H*0.40,0,7);ctx.fill();
  ctx.fillStyle='rgba(255,244,216,0.98)';ctx.beginPath();ctx.arc(lx,ly,H*0.010,0,7);ctx.fill();
  /* ضباب يفصل البعيد */
  const hz=ctx.createLinearGradient(0,H*0.20,0,H*0.74);
  hz.addColorStop(0,'rgba(255,196,128,0.05)');hz.addColorStop(0.55,'rgba(210,160,110,0.09)');hz.addColorStop(1,'rgba(140,110,80,0.02)');
  ctx.fillStyle=hz;ctx.fillRect(0,H*0.20,W,H*0.54);
 }
 function counter(ctx,w,h,lt,pp){
  const W=w,H=h,cy=H*0.655,cx0=W*0.02,cx1=W*0.86,chh=H*0.345;
  wood(ctx,cx0,cy,cx1-cx0,chh,41);
  const top=ctx.createLinearGradient(0,cy,0,cy+H*0.055);
  top.addColorStop(0,'#b07a44');top.addColorStop(0.5,'#8a5730');top.addColorStop(1,'#573420');
  ctx.fillStyle=top;ctx.fillRect(cx0,cy,cx1-cx0,H*0.055);
  ctx.fillStyle='rgba(255,226,178,0.14)';ctx.fillRect(cx0,cy,cx1-cx0,H*0.007);
  contact(ctx,(cx0+cx1)/2,cy+chh+2,(cx1-cx0)*0.46,H*0.028,0.5);
  const r2=rnd(53);
  for(let k2=0;k2<7;k2++){
   const ccx=cx0+W*0.045+k2*W*0.062+(r2()-0.5)*8, ccy=cy+H*0.018;
   ctx.fillStyle='rgba(240,232,214,0.34)';
   ctx.beginPath();ctx.ellipse(ccx,ccy,W*0.013,H*0.015,0,0,7);ctx.fill();
   ctx.strokeStyle='rgba(255,246,228,0.45)';ctx.lineWidth=1.2;ctx.stroke();
   contact(ctx,ccx,ccy+H*0.013,W*0.015,H*0.005,0.45);
  }
  /* براد */
  const tx=cx0+W*0.30;
  ctx.fillStyle='rgba(180,186,190,0.35)';ctx.beginPath();ctx.ellipse(tx,cy+H*0.012,W*0.022,H*0.028,0,0,7);ctx.fill();
  ctx.strokeStyle='rgba(230,235,240,0.40)';ctx.lineWidth=1.4;ctx.stroke();
 }
 /* طبقة جو على الكادر كله: تعميق زوايا + حبيبات + تدرّج دافي */
 function look(ctx,w,h,lt,pp){
  const g=ctx.createRadialGradient(w*0.45,h*0.48,h*0.10,w*0.5,h*0.5,h*0.92);
  g.addColorStop(0,'rgba(0,0,0,0)');g.addColorStop(0.52,'rgba(8,5,3,0.30)');g.addColorStop(1,'rgba(4,2,1,0.78)');
  ctx.fillStyle=g;ctx.fillRect(0,0,w,h);
  ctx.globalCompositeOperation='overlay';
  const warm=ctx.createLinearGradient(0,0,w,h);
  warm.addColorStop(0,'rgba(255,186,104,0.16)');warm.addColorStop(0.55,'rgba(120,90,70,0.06)');warm.addColorStop(1,'rgba(48,78,132,0.16)');
  ctx.fillStyle=warm;ctx.fillRect(0,0,w,h);
  ctx.globalCompositeOperation='source-over';
  const r=rnd(Math.floor((lt||0)*24)+1);
  for(let i=0;i<Math.round(w*h/5200);i++){
   const x=r()*w,y=r()*h,s=r()<0.5?1:1.6;
   ctx.fillStyle='rgba(255,255,255,'+(0.012+r()*0.03).toFixed(3)+')';
   ctx.fillRect(x,y,s,s);
  }
 }
 /* كادر واحد مركّب: داخل القهوة ثم الراجل ثم المنضدة أمامه ثم الجو */
 function shot(ctx,w,h,lt,pp){
  ahwa(ctx,w,h,lt,pp);
  try{
   const p=Object.assign({who:"man",mode:"stand"},pp||{});
   const s=(p.sz==null?0.30:pp.sz)*Math.min(w,h);
   const cx=(p.x==null?0.40:p.x)*w, cy=(p.y==null?0.700:p.y)*h;
   if(window.SBFIG3D&&SBFIG3D.draw)SBFIG3D.draw(ctx,cx,cy,s,lt||0,p);
  }catch(e){}
  counter(ctx,w,h,lt,pp);
  /* ظل ناعم صاعد من حرف المنضدة (يغرق النص السفلي في الضل) */
  const sh=ctx.createLinearGradient(0,H*0.655,0,H*0.40);
  sh.addColorStop(0,'rgba(10,7,5,0.55)');sh.addColorStop(0.55,'rgba(10,7,5,0.22)');sh.addColorStop(1,'rgba(10,7,5,0)');
  ctx.fillStyle=sh;ctx.fillRect(0,H*0.40,W,H*0.255);
  /* تباين دافي/بارد: نور الشارع البارد من ناحية الباب يمين */
  const cool=ctx.createLinearGradient(W*0.55,0,W,0);
  cool.addColorStop(0,'rgba(90,140,190,0)');cool.addColorStop(1,'rgba(96,146,196,0.20)');
  ctx.save();ctx.globalCompositeOperation='screen';ctx.fillStyle=cool;ctx.fillRect(W*0.55,0,W*0.45,H);ctx.restore();
  /* عنصر مقدمة قريب (حرف باب) بيدّي عمق */
  ctx.save();
  ctx.filter='blur(10px)';
  const jg=ctx.createLinearGradient(0,0,w*0.13,0);
  jg.addColorStop(0,'rgba(12,8,6,0.96)');jg.addColorStop(0.75,'rgba(18,12,9,0.80)');jg.addColorStop(1,'rgba(18,12,9,0)');
  ctx.fillStyle=jg;ctx.fillRect(0,0,w*0.13,h);
  const jg2=ctx.createLinearGradient(w,0,w*0.90,0);
  jg2.addColorStop(0,'rgba(10,7,5,0.92)');jg2.addColorStop(1,'rgba(10,7,5,0)');
  ctx.fillStyle=jg2;ctx.fillRect(w*0.90,0,w*0.10,h);
  ctx.restore();
/* removed dup restore */




  look(ctx,w,h,lt,pp);
 }
 /* المشهد ٢: من الشارع ناحية باب القهوة */
 function street_door(ctx,w,h,lt,pp){
  const W=w,H=h;
  const dx=W*0.44,dy=H*0.16,dw=W*0.42,dh=H*0.62;
  let _s=77;const r3=()=>{_s=(_s*1103515245+12345)&0x7fffffff;return _s/0x7fffffff;};
  const ZOOM=1.12, zcx=dx+dw*0.5, zcy=dy+dh*0.55;
  ctx.save();ctx.translate(zcx,zcy);ctx.scale(ZOOM,ZOOM);ctx.translate(-zcx,-zcy);
  /* سما ليلي متدرجة */
  const sky=ctx.createLinearGradient(0,0,0,H*0.30);
  sky.addColorStop(0,'#20304a');sky.addColorStop(0.6,'#3d4b60');sky.addColorStop(1,'#8a6a4e');
  ctx.fillStyle=sky;ctx.fillRect(0,0,W,H*0.30);
  /* مباني بعيدة في شريط السما */
  ctx.save();ctx.beginPath();ctx.rect(0,0,W,H*0.26);ctx.clip();
  for(let i=0;i<9;i++){
   const bw=W*(0.06+r3()*0.09), bh=H*(0.10+r3()*0.16), bx=W*0.02+i*W*0.105;
   ctx.fillStyle='rgba('+(44+r3()*24|0)+','+(38+r3()*20|0)+','+(34+r3()*18|0)+',1)';
   ctx.fillRect(bx,H*0.26-bh,bw,bh);
   for(let k=0;k<4;k++){if(r3()<0.55){ctx.fillStyle='rgba(255,198,120,0.20)';ctx.fillRect(bx+bw*0.22,H*0.26-bh*(0.3+k*0.18),bw*0.16,bh*0.05)}}
  }
  ctx.restore();
  /* ضباب عند الأفُق يمسح الخط الحاد */
  const hz=ctx.createLinearGradient(0,H*0.16,0,H*0.30);
  hz.addColorStop(0,'rgba(150,120,92,0)');hz.addColorStop(0.55,'rgba(150,120,92,0.30)');hz.addColorStop(1,'rgba(150,120,92,0)');
  ctx.fillStyle=hz;ctx.fillRect(0,H*0.16,W,H*0.14);
  /* غسيل مفرود على الشمال */
  ctx.strokeStyle='rgba(225,222,214,0.5)';ctx.lineWidth=2;
  ctx.beginPath();ctx.moveTo(W*0.01,H*0.05);ctx.quadraticCurveTo(W*0.13,H*0.09,W*0.27,H*0.04);ctx.stroke();
  for(let i=0;i<5;i++){const cx2=W*(0.03+i*0.05),cy2=H*(0.055+Math.sin(i*1.7)*0.010);
   ctx.fillStyle=['#c9d0d8','#ded2c0','#aebbc6','#d2bcaa','#bfcac2'][i];
   ctx.fillRect(cx2,cy2,W*0.030,H*0.062);}
  /* حيطة شمال (مقدمة) + حيطة يمين */
  const lw=ctx.createLinearGradient(0,0,W*0.34,0);
  lw.addColorStop(0,'#1d1815');lw.addColorStop(1,'#332a24');
  ctx.fillStyle=lw;ctx.fillRect(0,H*0.09,W*0.34,H);
  plaster(ctx,W*0.06,H*0.12,W*0.26,H*0.60,'#4a382a',91);
  plaster(ctx,W*0.34,H*0.08,W*0.66,H*0.70,'#63452f',17);
  tile(ctx,0,H*0.72,W,H*0.28,23);
  const fd=ctx.createLinearGradient(0,H*0.72,0,H);
  fd.addColorStop(0,'rgba(0,0,0,0.30)');fd.addColorStop(1,'rgba(0,0,0,0.68)');
  ctx.fillStyle=fd;ctx.fillRect(0,H*0.72,W,H*0.28);
  /* مظلة فوق الباب */
  const ax0=dx-W*0.045,ax1=dx+dw+W*0.045,ay=H*0.150;
  ctx.fillStyle='#8c3b32';
  ctx.beginPath();ctx.moveTo(ax0,ay);ctx.quadraticCurveTo((ax0+ax1)/2,ay-H*0.055,ax1,ay);ctx.lineTo(ax1,ay+H*0.028);ctx.quadraticCurveTo((ax0+ax1)/2,ay-H*0.022,ax0,ay+H*0.028);ctx.closePath();ctx.fill();
  const n=7,seg=(ax1-ax0)/n;
  const qy=t=>ay-H*0.055*2*t*(1-t);           /* تقويس المظلة */
  for(let i=0;i<n;i++){ if(i%2)continue;
   const xa=ax0+i*seg, xb=ax0+(i+1)*seg;
   ctx.fillStyle='#efe4cf';
   ctx.beginPath();
   for(let k=0;k<=8;k++){const t=k/8;ctx.lineTo(xa+(xb-xa)*t,qy((xa+(xb-xa)*t-ax0)/(ax1-ax0)));}
   for(let k=8;k>=0;k--){const t=k/8;ctx.lineTo(xa+(xb-xa)*t,qy((xa+(xb-xa)*t-ax0)/(ax1-ax0))+H*0.028);}
   ctx.closePath();ctx.fill();
  }
  ctx.strokeStyle='rgba(30,18,14,0.5)';ctx.lineWidth=3;ctx.beginPath();ctx.moveTo(ax0,ay);ctx.quadraticCurveTo((ax0+ax1)/2,ay-H*0.055,ax1,ay);ctx.stroke();
  /* عمودين */
  ctx.strokeStyle='#3a2a20';ctx.lineWidth=W*0.006;
  ctx.beginPath();ctx.moveTo(ax0+W*0.01,ay+H*0.028);ctx.lineTo(ax0+W*0.01,ay+H*0.16);ctx.moveTo(ax1-W*0.01,ay+H*0.028);ctx.lineTo(ax1-W*0.01,ay+H*0.16);ctx.stroke();
  /* فانوس على الحيطة الشمال */
  const lx2=W*0.19,ly2=H*0.24;
  const lg2=ctx.createRadialGradient(lx2,ly2,2,lx2,ly2,H*0.20);
  lg2.addColorStop(0,'rgba(255,196,120,0.45)');lg2.addColorStop(1,'rgba(255,196,120,0)');
  ctx.fillStyle=lg2;ctx.beginPath();ctx.arc(lx2,ly2,H*0.20,0,7);ctx.fill();
  ctx.fillStyle='rgba(255,242,214,0.92)';ctx.beginPath();ctx.arc(lx2,ly2,H*0.010,0,7);ctx.fill();
  /* لوحة منيو + ترابيزة على الحيطة الشمال */
  const mx=W*0.075,my=H*0.40,mw=W*0.13,mh=H*0.20;
  ctx.fillStyle='#20160f';ctx.fillRect(mx,my,mw,mh);
  ctx.strokeStyle='rgba(220,200,170,0.35)';ctx.lineWidth=2;ctx.strokeRect(mx+4,my+4,mw-8,mh-8);
  ctx.fillStyle='rgba(235,220,195,0.55)';
  for(let i=0;i<6;i++)ctx.fillRect(mx+mw*0.12,my+mh*(0.14+i*0.13),mw*(0.5+(i%3)*0.12),3);
  /* توك توك واقف على اليمين */
  (function(){
   const tx=W*0.80,ty=H*0.58,tw=W*0.13,th=H*0.18;
   ctx.save();ctx.filter='blur(1.5px)';
   ctx.fillStyle='#3d2b1f';
   ctx.beginPath();ctx.moveTo(tx,ty+th*0.55);ctx.lineTo(tx+tw*0.12,ty+th*0.18);ctx.lineTo(tx+tw*0.62,ty+th*0.10);
   ctx.lineTo(tx+tw*0.78,ty+th*0.30);ctx.lineTo(tx+tw,ty+th*0.42);ctx.lineTo(tx+tw,ty+th*0.62);ctx.lineTo(tx,ty+th*0.66);ctx.closePath();ctx.fill();
   ctx.fillStyle='#241811';ctx.fillRect(tx+tw*0.16,ty+th*0.24,tw*0.40,th*0.22);
   ctx.fillStyle='#12100e';
   ctx.beginPath();ctx.arc(tx+tw*0.26,ty+th*0.68,th*0.16,0,7);ctx.fill();
   ctx.beginPath();ctx.arc(tx+tw*0.80,ty+th*0.68,th*0.16,0,7);ctx.fill();
   ctx.strokeStyle='rgba(255,190,110,0.5)';ctx.lineWidth=3;
   ctx.beginPath();ctx.arc(tx+tw*0.95,ty+th*0.36,th*0.05,0,7);ctx.stroke();
   ctx.restore();
  })();
  /* الباب والجوّه */
  ctx.save();
  ctx.beginPath();ctx.rect(dx,dy,dw,dh);ctx.clip();
  const sx=dw/W, sy=dh/H;
  ctx.translate(dx,dy);ctx.scale(sx,sy);
  ahwa(ctx,W,H,lt,pp);
  try{const s2=(0.42)*Math.min(W,H);
   try{if(window.SBFIG3D&&SBFIG3D.light)SBFIG3D.light({hemi:0.30,key:2.10,keyPos:[-2.6,3.4,2.2],rim:0.30,fill:0.30,fillCol:0x7a5f45,spot:0.9,spotPos:[-1.4,3.2,1.4],exposure:1.08})}catch(e){}
   /* ظل تلامس على الأرض تحت رجليه */
   const fy=0.965*H;
   const fs=ctx.createRadialGradient(0.40*W,fy,H*0.005,0.40*W,fy,H*0.075);
   fs.addColorStop(0,'rgba(8,5,3,0.72)');fs.addColorStop(1,'rgba(8,5,3,0)');
   ctx.save();ctx.translate(0,0);ctx.scale(1,0.42);ctx.translate(0,(fy-fy*0.42)/0.42);
   ctx.fillStyle=fs;ctx.beginPath();ctx.arc(0.38*W,fy,H*0.075,0,7);ctx.fill();ctx.restore();
   if(window.SBFIG3D&&SBFIG3D.draw){SBFIG3D.draw(ctx,0.38*W,0.955*H,s2,lt||0,{who:"man",mode:"stand"});
    /* تقوية الضوء على الشخصية بس (على قد السيلويت، مش مستطيل) */
    ctx.save();ctx.globalCompositeOperation='lighter';ctx.globalAlpha=0.26;
    SBFIG3D.draw(ctx,0.38*W,0.955*H,s2,lt||0,{who:"man",mode:"stand"});ctx.restore();}}catch(e){}
  ctx.save();ctx.translate(0,H*0.085);ctx.scale(1,0.90);counter(ctx,W,H,lt,pp);ctx.restore();
  /* ظل ناعم على واجهة الكاونتر تحت الشخصية */
  (function(){
   const sx=0.38*W, top=H*0.715, bot=H*0.99;
   const g2=ctx.createLinearGradient(sx-W*0.14,0,sx+W*0.14,0);
   g2.addColorStop(0,'rgba(10,6,3,0)');g2.addColorStop(0.42,'rgba(10,6,3,0.30)');g2.addColorStop(0.5,'rgba(10,6,3,0.38)');g2.addColorStop(0.62,'rgba(10,6,3,0.22)');g2.addColorStop(1,'rgba(10,6,3,0)');
   ctx.save();ctx.beginPath();ctx.rect(0,top,W,bot-top);ctx.clip();ctx.fillStyle=g2;ctx.fillRect(0,top,W,bot-top);ctx.restore();
  })();
  /* ظل درجة على الكاونتر تحت الشخصية */
  const csx=0.38*W, csy=H*0.60;
  const cs=ctx.createRadialGradient(csx,csy,H*0.01,csx,csy,H*0.20);
  cs.addColorStop(0,'rgba(12,7,4,0.55)');cs.addColorStop(1,'rgba(12,7,4,0)');
  ctx.save();ctx.beginPath();ctx.rect(0,H*0.55,W,H*0.16);ctx.clip();ctx.fillStyle=cs;ctx.fillRect(0,H*0.55,W,H*0.16);ctx.restore();
  ctx.fillStyle='rgba(38,24,14,0.95)';ctx.fillRect(0,H*0.955,W,H*0.05);
  ctx.fillStyle='rgba(20,12,8,0.08)';ctx.fillRect(0,0,W,H);
  ctx.restore();
  ctx.strokeStyle='rgba(30,20,14,0.95)';ctx.lineWidth=Math.max(6,W*0.010);
  ctx.strokeRect(dx,dy,dw,dh);
  const lampGlow=ctx.createRadialGradient(0.52*W,0.26*H,4,0.52*W,0.26*H,H*0.22);
  lampGlow.addColorStop(0,'rgba(255,206,140,0.42)');lampGlow.addColorStop(1,'rgba(255,206,140,0)');
  ctx.save();ctx.globalCompositeOperation='screen';ctx.fillStyle=lampGlow;ctx.fillRect(0,0,W,H);ctx.restore();
  const spill=ctx.createRadialGradient(dx+dw*0.5,dy+dh*0.6,H*0.02,dx+dw*0.5,dy+dh*0.6,H*0.55);
  spill.addColorStop(0,'rgba(255,178,96,0.30)');spill.addColorStop(1,'rgba(255,178,96,0)');
  ctx.save();ctx.globalCompositeOperation='screen';ctx.fillStyle=spill;ctx.fillRect(0,0,W,H);ctx.restore();
  /* عنصر مقدمة: برميل قهاوي معتم على الشمال (مقروء) */
  ctx.save();ctx.filter='blur(3px)';
  const bx0=W*0.045,by0=H*0.70,bw=W*0.10,bh=H*0.28;
  const bg=ctx.createLinearGradient(bx0,0,bx0+bw,0);
  bg.addColorStop(0,'rgba(18,12,8,0.98)');bg.addColorStop(0.45,'rgba(58,40,26,0.95)');bg.addColorStop(1,'rgba(16,11,7,0.98)');
  ctx.fillStyle=bg;ctx.beginPath();
  ctx.moveTo(bx0+bw*0.10,by0);ctx.lineTo(bx0+bw*0.90,by0);ctx.lineTo(bx0+bw,by0+bh);ctx.lineTo(bx0,by0+bh);ctx.closePath();ctx.fill();
  ctx.fillStyle='rgba(120,92,60,0.55)';ctx.fillRect(bx0,by0,bw,H*0.012);ctx.fillRect(bx0,by0+bh*0.55,bw,H*0.012);
  ctx.fillStyle='rgba(10,7,4,0.85)';ctx.beginPath();ctx.ellipse(bx0+bw*0.5,by0+bh,bw*0.62,H*0.012,0,0,7);ctx.fill();
  ctx.restore();
/* removed dup restore */
  /* ضوء بارد من الشارع على الحيطة الشمال والأرض */
  (function(){
   const cw2=ctx.createLinearGradient(0,0,dx,0);
   cw2.addColorStop(0,'rgba(60,100,165,0.26)');cw2.addColorStop(1,'rgba(60,100,165,0.02)');
   ctx.save();ctx.globalCompositeOperation='screen';ctx.fillStyle=cw2;ctx.fillRect(0,0,dx,H);ctx.restore();
   const fl=ctx.createLinearGradient(0,H*0.52,0,H);
   fl.addColorStop(0,'rgba(50,85,140,0)');fl.addColorStop(0.45,'rgba(50,85,140,0.11)');fl.addColorStop(1,'rgba(40,70,120,0.04)');
   ctx.save();ctx.globalCompositeOperation='screen';ctx.fillStyle=fl;ctx.fillRect(0,H*0.52,W,H*0.48);ctx.restore();
  })();
  /* ضوء بارد خفيف من الشارع على الحيطتين (تباين دافي/بارد) */
  const cool=ctx.createLinearGradient(0,0,0,H);
  cool.addColorStop(0,'rgba(70,110,170,0.16)');cool.addColorStop(0.7,'rgba(70,110,170,0.05)');cool.addColorStop(1,'rgba(40,70,120,0.10)');
  ctx.save();ctx.globalCompositeOperation='screen';ctx.fillStyle=cool;ctx.fillRect(0,0,W,H);ctx.restore();
  look(ctx,w,h,lt,pp);
 }
 function reg(){
  if(!window.DRAW||!DRAW.register)return false;
  DRAW.register("street_door","من الشارع ناحية الباب","مشهد",(ctx,w,h,lt,pp)=>street_door(ctx,w,h,lt,pp),{sz:1,x:0.5,y:0.5});
  DRAW.register("ahwa_shot","كادر القهوة مركّب","مشهد",(ctx,w,h,lt,pp)=>shot(ctx,w,h,lt,pp),{sz:0.30,x:0.40,y:0.700});
  DRAW.register("ahwa_int","داخل القهوة","مشهد",(ctx,w,h,lt,pp)=>ahwa(ctx,w,h,lt,pp),{sz:1,x:0.5,y:0.5});
  DRAW.register("counter_front","المنضدة أمام الشخصية","مشهد",(ctx,w,h,lt,pp)=>counter(ctx,w,h,lt,pp),{sz:1,x:0.5,y:0.5});
  DRAW.register("film_look","طبقة جو سينمائي","مشهد",(ctx,w,h,lt,pp)=>look(ctx,w,h,lt,pp),{sz:1,x:0.5,y:0.5});
  return true;
 }
 return {reg:reg,ahwa:ahwa,look:look,street_door:street_door,shot:shot};
})();
try{FILMLOOK.reg()}catch(e){}
