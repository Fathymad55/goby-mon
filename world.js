/* Goby mon — «المشهد»: عالم مرسوم بالكود، كله دالة نقية في الوقت.
   الشريحة 1: طريق بمنظور حقيقي + عربيات بتسارع ناعم + دخان شكمان
   + سما بشمس وقمر + سحابة ناعمة بهالة + مطر بخطوط.
   مافيش أي حالة مخزنة بين الفريمات: نفس t = نفس الصورة، فالمعاينة والتصدير واحد. */
(function(){
 if(window.WORLD)return;
 const TAU=Math.PI*2;
 const n=(v,d)=>{v=+v;return isFinite(v)?v:d};
 const cl=(v,a,b)=>v<a?a:(v>b?b:v);
 const lerp=(a,b,k)=>a+(b-a)*k;
 const mix=(c1,c2,k)=>[Math.round(lerp(c1[0],c2[0],k)),Math.round(lerp(c1[1],c2[1],k)),Math.round(lerp(c1[2],c2[2],k))];
 const rgb=c=>"rgb("+c[0]+","+c[1]+","+c[2]+")";
 const rgba=(c,a)=>"rgba("+c[0]+","+c[1]+","+c[2]+","+a+")";
 function rnd(seed){let s=(seed>>>0)||1;return()=>{s^=s<<13;s>>>=0;s^=s>>17;s^=s<<5;s>>>=0;return (s%100000)/100000}}

 const DEF={
  aspect:"9:16", quality:"light",
  hour:17.4, sunAz:200, sunSize:1,
  curve:.18, road:1,
  cars:6, speed:1,
  smoke:1, smokeLen:1,
  cloudDensity:.55, cloudDir:120, cloudDepth:.5, cloudSize:1, cloudsN:1,
  rain:.25, rainAngle:16, wind:1,
  lamps:1, trees:1, haze:.5, hills:1,
  treesN:14, treesSpacing:11, treesDir:0, treesDepth:1,
  lampsN:7, lampsSpacing:26, lampsDir:0, carsDir:0
 };
 function Q(q){
  if(q==="high")return {drops:340,puffs:11,smokePerCar:18,stars:130,far:230};
  if(q==="balanced")return {drops:180,puffs:9,smokePerCar:12,stars:80,far:200};
  return {drops:90,puffs:7,smokePerCar:8,stars:44,far:170};
 }

 /* ---------------- السما ---------------- */
 function skyColors(hour){
  const stops=[
   {h:0,  top:[7,11,28],  bot:[16,20,44],  light:.10, tint:[110,140,215]},
   {h:4.6,top:[18,26,60], bot:[70,60,92],  light:.22, tint:[255,150,140]},
   {h:6.4,top:[74,116,186],bot:[255,176,124],light:.60,tint:[255,208,172]},
   {h:12, top:[66,148,226],bot:[190,222,247],light:1, tint:[255,250,240]},
   {h:16.6,top:[62,132,212],bot:[238,192,152],light:.88,tint:[255,226,192]},
   {h:18.6,top:[40,60,124], bot:[236,138,96], light:.46,tint:[255,170,130]},
   {h:20.6,top:[13,19,46],  bot:[42,42,84],  light:.16,tint:[130,150,220]},
   {h:24, top:[7,11,28],   bot:[16,20,44],  light:.10,tint:[110,140,215]}
  ];
  for(let i=0;i<stops.length-1;i++){
   const a=stops[i],b=stops[i+1];
   if(hour>=a.h&&hour<=b.h){
    const k=(hour-a.h)/Math.max(.001,b.h-a.h);
    return {top:mix(a.top,b.top,k),bot:mix(a.bot,b.bot,k),light:lerp(a.light,b.light,k),tint:mix(a.tint,b.tint,k)};
   }
  }
  return stops[0];
 }
 function sunPos(hour){
  const day=(hour-6)/12, isDay=hour>=6&&hour<=18;
  const moonDay=(((hour+12)%24)-6)/12;
  return {isDay,dayK:cl(day,0,1),sunUp:Math.sin(cl(day,0,1)*Math.PI),
          moonUp:Math.sin(cl(moonDay,0,1)*Math.PI),moonX:cl(moonDay,0,1)};
 }

 /* ---------------- الإسقاط: عمق حقيقي 1/z ---------------- */
 const ZNEAR=5.5;
 function projector(p,w,h){
  const q=Q(p.quality);
  const zFar=q.far;
  const horizon=h*(p.horizon||0.50);
  const sNear=1/ZNEAR, sFar=1/zFar;
  const curve=n(p.curve,0);
  return function proj(z){
   const s=1/Math.max(0.4,z);
   const qq=cl((s-sFar)/(sNear-sFar),0,1);
   const y=horizon+(h*1.0-horizon)*qq;
   const halfW=w*(0.035+0.50*Math.pow(qq,1.05));
   const xc=w*0.5+curve*w*0.55*Math.pow(1-qq,2);
   const scale=w*(0.02+0.30*Math.pow(qq,1.05));
   return {q:qq,y,xc,halfW,scale,z};
  };
 }

 /* ---------------- الطريق والأرض ---------------- */
 function drawGround(ctx,p,t,w,h,sky,proj,fg){
  const hz=proj(1e6).y;
  /* أرضية */
  const g=ctx.createLinearGradient(0,hz,0,h);
  g.addColorStop(0,rgb(mix([88,104,86],[132,148,120],sky.light)));
  g.addColorStop(.45,rgb(mix([62,78,62],[104,126,96],sky.light)));
  g.addColorStop(1,rgb(mix([36,46,36],[64,80,62],sky.light)));
  ctx.fillStyle=g;ctx.fillRect(0,hz,w,h-hz);

  /* تلال بعيدة */
  if(n(p.hills,1)>0.5){
   ctx.save();ctx.globalAlpha=.85;
   ctx.fillStyle=rgba(mix([110,126,132],[150,168,170],sky.light),.9);
   ctx.beginPath();ctx.moveTo(0,hz+2);
   for(let i=0;i<=24;i++){
    const x=w*i/24;
    const hh=hz*(0.025+0.035*Math.sin(i*0.55)+0.022*Math.sin(i*1.35+1.1)+0.012*Math.sin(i*2.9));
    ctx.lineTo(x,hz-hh);
   }
   ctx.lineTo(w,hz+2);ctx.closePath();ctx.fill();ctx.restore();
  }

  /* الطريق */
  const nseg=28;
  ctx.beginPath();
  for(let i=0;i<=nseg;i++){const pr=proj(lerp(ZNEAR,proj.__zFar||200,i/nseg));ctx.lineTo(pr.xc-pr.halfW,pr.y)}
  for(let i=nseg;i>=0;i--){const pr=proj(lerp(ZNEAR,proj.__zFar||200,i/nseg));ctx.lineTo(pr.xc+pr.halfW,pr.y)}
  ctx.closePath();
  const rg=ctx.createLinearGradient(0,hz,0,h);
  rg.addColorStop(0,rgb(mix([74,78,84],[104,108,112],sky.light)));
  rg.addColorStop(1,rgb(mix([38,40,44],[60,62,66],sky.light)));
  ctx.fillStyle=rg;ctx.fill();

  /* نسيج أسفلت خفيف */
  ctx.save();ctx.globalAlpha=.10;ctx.fillStyle="#000";
  for(let k=1;k<=3;k++){
   const kk=k/4;
   ctx.beginPath();
   for(let i=0;i<=nseg;i++){const pr=proj(lerp(ZNEAR,proj.__zFar||200,i/nseg));ctx.lineTo(pr.xc-pr.halfW*(1-kk*0.4),pr.y)}
   for(let i=nseg;i>=0;i--){const pr=proj(lerp(ZNEAR,proj.__zFar||200,i/nseg));ctx.lineTo(pr.xc-pr.halfW*(1-kk*0.4-0.06),pr.y)}
   ctx.closePath();ctx.fill();
  }
  ctx.restore();
  /* لمعة أسفلت لما يكون فيه مطر */
  const wet=cl(n(p.rain,0),0,1);
  if(wet>0.05){
   const wg=ctx.createLinearGradient(0,hz,0,h);
   wg.addColorStop(0,"rgba(190,205,225,0)");
   wg.addColorStop(.6,"rgba(190,205,225,"+(0.05*wet).toFixed(3)+")");
   wg.addColorStop(1,"rgba(210,225,245,"+(0.10*wet).toFixed(3)+")");
   ctx.save();ctx.globalCompositeOperation="lighter";ctx.fillStyle=wg;
   ctx.beginPath();
   for(let i=0;i<=nseg;i++){const pr=proj(lerp(ZNEAR,proj.__zFar||200,i/nseg));ctx.lineTo(pr.xc-pr.halfW*.9,pr.y)}
   for(let i=nseg;i>=0;i--){const pr=proj(lerp(ZNEAR,proj.__zFar||200,i/nseg));ctx.lineTo(pr.xc+pr.halfW*.9,pr.y)}
   ctx.closePath();ctx.fill();ctx.restore();
  }
  /* حواف الطريق */
  ctx.lineWidth=Math.max(1.2,w*0.004);ctx.strokeStyle=rgba([240,242,238],.55);
  for(const side of [-1,1]){
   ctx.beginPath();
   for(let i=0;i<=nseg;i++){const pr=proj(lerp(ZNEAR,proj.__zFar||200,i/nseg));ctx.lineTo(pr.xc+side*pr.halfW*0.94,pr.y)}
   ctx.stroke();
  }
  /* خط المنتصف المتقطع */
  ctx.strokeStyle=rgba([250,246,225],.85);
  for(let i=0;i<nseg;i++){
   if(i%2)continue;
   const pr=proj(lerp(ZNEAR,proj.__zFar||200,i/nseg)),pr2=proj(lerp(ZNEAR,proj.__zFar||200,(i+1)/nseg));
   ctx.lineWidth=Math.max(1,pr.scale*0.055);
   ctx.beginPath();ctx.moveTo(pr.xc,pr.y);ctx.lineTo(pr2.xc,pr2.y);ctx.stroke();
  }
  /* عواميد نور على الجنب */
  if(n(p.lamps,1)>0.5){
   const L=proj.__zFar||200;
   const lN=Math.max(0,Math.round(n(p.lampsN,7))), lSp=Math.max(6,n(p.lampsSpacing,26));
   const lDir=cl(n(p.lampsDir,0),0,360)*Math.PI/180, lSide=Math.sin(lDir);
   let li=0;
   for(let z=18;z<L&&li<lN;z+=lSp,li++){
    for(const side of [-1,1]){
     const pr=proj(z);
     const poleH=pr.scale*2.4;
     const x=pr.xc+side*(pr.halfW*1.06);
     ctx.strokeStyle=rgba(mix([70,74,80],[150,154,160],sky.light),.9);
     ctx.lineWidth=Math.max(1,pr.scale*0.06);
     ctx.beginPath();ctx.moveTo(x,pr.y);ctx.lineTo(x,pr.y-poleH);ctx.stroke();
     ctx.beginPath();ctx.moveTo(x,pr.y-poleH);ctx.lineTo(x-side*pr.scale*0.5,pr.y-poleH*0.97);ctx.stroke();
     const on=sky.light<0.55;
     if(on){
      const gx=x-side*pr.scale*0.5, gy=pr.y-poleH*0.95;
      const gg=ctx.createRadialGradient(gx,gy,1,gx,gy,pr.scale*1.5);
      gg.addColorStop(0,"rgba(255,236,180,.85)");gg.addColorStop(1,"rgba(255,236,180,0)");
      ctx.fillStyle=gg;ctx.beginPath();ctx.arc(gx,gy,pr.scale*1.5,0,TAU);ctx.fill();
     }
    }
   }
  }
  /* شجر على الجنب */
  if(n(p.trees,1)>0.5){
   const L=proj.__zFar||200;
   const r=rnd(4242);
   const tN=Math.max(0,Math.round(n(p.treesN,14))), tSp=Math.max(4,n(p.treesSpacing,11));
   const tDir=cl(n(p.treesDir,0),0,360)*Math.PI/180, tDepth=cl(n(p.treesDepth,1),0,2);
   let ti=0;
   for(let z=14;z<L&&ti<tN;z+=tSp,ti++){
    for(const side of [-1,1]){
     const sideW=side*(0.5+0.5*Math.sin(tDir)*(side>0?1:-1));
     if(r()<0.35+0.30*Math.abs(Math.sin(tDir))*tDepth)continue;
     const zz=z+r()*6*tDepth;
     const pr=proj(zz);
     const x=pr.xc+side*(pr.halfW*1.08+pr.scale*(0.9+r()*1.4));
     const sp0=r();                                  /* نوع الشجرة */
     const hh=pr.scale*((sp0<0.30?2.9:sp0<0.62?2.0:1.25)+r()*1.0);
     const haze=cl((1-pr.q)*1.2,0,1)*0.75;
     const trunk=rgba(mix([60,52,40],[92,80,60],sky.light),1);
     ctx.fillStyle=trunk;
     ctx.fillRect(x-hh*0.03,pr.y-hh*0.45,hh*0.06,hh*0.45);
     const leafK=0.75+r()*0.5;
     const leaf=mix(mix([34,80*leafK,48],[92,152*leafK,84],sky.light),[150,170,175],haze);
     ctx.fillStyle=rgb(leaf);
     if(sp0<0.30){
      /* نخل: جذع طويل وخوص */
      const crownY=pr.y-hh*0.88;
      for(let f=0;f<7;f++){
       const a=-Math.PI/2+(f-3)*0.34;
       const droop=0.10+0.05*Math.abs(f-3);
       ctx.beginPath();
       ctx.ellipse(x+Math.cos(a)*hh*0.15,crownY+Math.sin(a)*hh*0.06+hh*droop,hh*0.17,hh*0.045,a,0,TAU);ctx.fill();
      }
      ctx.fillStyle=rgb(mix(leaf,[30,50,34],0.35));
      ctx.beginPath();ctx.ellipse(x,crownY,hh*0.055,hh*0.05,0,0,TAU);ctx.fill();
      ctx.fillStyle=rgb(leaf);
     }else if(sp0<0.62){
      /* شجرة مدوّرة */
      ctx.beginPath();ctx.ellipse(x,pr.y-hh*0.58,hh*0.32,hh*0.30,0,0,TAU);ctx.fill();
      ctx.beginPath();ctx.ellipse(x-hh*0.18,pr.y-hh*0.44,hh*0.21,hh*0.18,0,0,TAU);ctx.fill();
      ctx.beginPath();ctx.ellipse(x+hh*0.19,pr.y-hh*0.46,hh*0.22,hh*0.19,0,0,TAU);ctx.fill();
     }else{
      /* شجيرة قصيرة */
      ctx.beginPath();ctx.ellipse(x,pr.y-hh*0.42,hh*0.34,hh*0.26,0,0,TAU);ctx.fill();
      ctx.beginPath();ctx.ellipse(x+hh*0.20,pr.y-hh*0.30,hh*0.20,hh*0.16,0,0,TAU);ctx.fill();
     }
    }
   }
  }
  /* ضباب الأفق */
  const hzz=ctx.createLinearGradient(0,hz-h*0.10,0,hz+h*0.16);
  const hm=cl(n(p.haze,.5),0,1);
  hzz.addColorStop(0,rgba(mix(sky.bot,[240,244,250],.6),0));
  hzz.addColorStop(.42,rgba(mix(sky.bot,[240,244,250],.7),.55*hm));
  hzz.addColorStop(1,rgba(mix(sky.bot,[240,244,250],.7),0));
  ctx.fillStyle=hzz;ctx.fillRect(0,hz-h*0.10,w,h*0.26);
 }

 /* ---------------- عربيات ---------------- */
 const KINDS=["car","car2","tuktuk","bus"];
 function vehicle(p,i){
  const r=rnd(1337+i*977);
  const kind=i===0?"tuktuk":KINDS[i%KINDS.length];
  const dirK=cl(n(p.carsDir,0),0,360)*Math.PI/180;
  const awayShare=0.5+0.5*Math.cos(dirK);        /* 0° كلهم رايحين، 180° كلهم جايين */
  const away=(i%2===0)?(awayShare>=0.5):(awayShare>0.5?false:true);
  const dir=away?1:-1;
  const lane=away?0.50:-0.50;                   /* بيسوق يمين: اللي بعيد يمين الشاشة */
  const slot=Math.floor(i/2);
  return {i,kind,dir,lane,away,slot,
   v0:(kind==="tuktuk"?10:(kind==="bus"?13:16))*(0.85+r()*0.35)*n(p.speed,1),
   z0:5+slot*17+r()*4,
   w:0.5+r()*0.7, ph:r()*TAU,
   col:kind==="car2"?"#c9524f":(kind==="bus"?"#3f7f6a":"#3f78c9")};
 }
 function carZ(car,t){
  const v=car.v0*(1+0.16*Math.sin(car.w*t+car.ph)+0.05*Math.sin(2.3*car.w*t));
  const s=car.v0*(t-(0.16/car.w)*Math.cos(car.w*t+car.ph)-(0.05/(2.3*car.w))*Math.cos(2.3*car.w*t));
  return car.z0-car.dir*s;
 }
 function wrapZ(z,far){
  /* إعادة تدوير على الطريق */
  const span=far-3;
  let u=((z-3)%span+span)%span;
  return 3+u;
 }
 function rr(ctx,x,y,w,h,r){
 ctx.beginPath();
 ctx.moveTo(x+r,y);ctx.lineTo(x+w-r,y);ctx.quadraticCurveTo(x+w,y,x+w,y+r);
 ctx.lineTo(x+w,y+h-r);ctx.quadraticCurveTo(x+w,y+h,x+w-r,y+h);
 ctx.lineTo(x+r,y+h);ctx.quadraticCurveTo(x,y+h,x,y+h-r);
 ctx.lineTo(x,y+r);ctx.quadraticCurveTo(x,y,x+r,y);ctx.closePath();
}
/* عربية من ورا (بعيدة) أو من قدام (جاية) — زي ما بتشوفها على طريق بيمشي بعيد */
function drawCar(ctx,car,pr,sky,t,w,sunK){
  const half=pr.halfW;
  const x=pr.xc+car.lane*half, y=pr.y;
  const away=car.away;
  const W=half*(car.kind==="bus"?0.60:0.52), H=W*(car.kind==="bus"?1.45:(car.kind==="tuktuk"?1.05:0.72));
  const fog=cl((1-pr.q)*1.15,0,1)*0.5;
  const hazeCol=mix(sky.bot,[240,244,250],.6);
  const tint=(col)=>mix(col,hazeCol,fog);
  const lit=sky.light<0.62;
  const nearA=cl((1.02-pr.q)/0.14,0,1);            /* العربية بتخفّ بدل ما تتقص عند حد الكادر */
  if(nearA<=0.02)return;
  ctx.save();ctx.globalAlpha=nearA;ctx.translate(x,y);
  /* ظل */
  ctx.save();ctx.globalAlpha=.32*(0.35+0.65*sky.light);ctx.fillStyle="#000";
  const sx=((sunK!==undefined?sunK:0.5)-0.5)*W*1.4;
  ctx.beginPath();ctx.ellipse(sx,-W*0.02,W*0.62,W*0.13,0,0,TAU);ctx.fill();ctx.restore();
  const body=tint(hexToRgb(car.col));
  const dark=(c,k)=>rgb(mix(c,[0,0,0],k));
  const lighten=(c,k)=>rgb(mix(c,[255,255,255],k));
  /* عجل */
  ctx.fillStyle=rgb(mix([24,25,28],hazeCol,fog*0.6));
  rr(ctx,-W*0.52,-W*0.24,W*0.20,W*0.24,W*0.05);ctx.fill();
  rr(ctx,W*0.32,-W*0.24,W*0.20,W*0.24,W*0.05);ctx.fill();
  if(car.kind==="bus"){
   /* أتوبيس من ورا */
   ctx.fillStyle=rgb(body);
   rr(ctx,-W*0.5,-H,W,H,W*0.05);ctx.fill();
   ctx.fillStyle="rgba(210,232,248,.85)";
   rr(ctx,-W*0.40,-H*0.88,W*0.80,H*0.30,W*0.03);ctx.fill();
   ctx.fillStyle=dark(body,.45);
   rr(ctx,-W*0.5,-H*0.16,W,H*0.16,W*0.02);ctx.fill();
   ctx.fillStyle=lit?"#ff5a4a":"#c8402f";
   rr(ctx,-W*0.44,-H*0.30,W*0.13,H*0.10,W*0.02);ctx.fill();
   rr(ctx,W*0.31,-H*0.30,W*0.13,H*0.10,W*0.02);ctx.fill();
  }else if(car.kind==="tuktuk"){
   /* توك توك من ورا */
   ctx.fillStyle=rgb(body);
   rr(ctx,-W*0.44,-H*0.98,W*0.88,H*0.98,W*0.07);ctx.fill();
   ctx.fillStyle="rgba(40,44,52,.9)";              /* فتحة الكنبة */
   rr(ctx,-W*0.34,-H*0.80,W*0.68,H*0.44,W*0.04);ctx.fill();
   ctx.fillStyle=lighten(body,.35);                 /* إطار السقف */
   rr(ctx,-W*0.46,-H*1.02,W*0.92,H*0.16,W*0.05);ctx.fill();
   ctx.fillStyle=dark(body,.5);
   rr(ctx,-W*0.44,-H*0.20,W*0.88,H*0.20,W*0.03);ctx.fill();
   ctx.fillStyle=lit?"#ff6a55":"#c8402f";
   rr(ctx,-W*0.40,-H*0.34,W*0.10,H*0.09,W*0.02);ctx.fill();
   rr(ctx,W*0.30,-H*0.34,W*0.10,H*0.09,W*0.02);ctx.fill();
  }else{
   /* عربية من ورا: بودي + شنطة + زجاج */
   ctx.fillStyle=rgb(body);
   rr(ctx,-W*0.5,-H*0.86,W,H*0.86,W*0.06);ctx.fill();
   /* سقف أضيق (منظور) */
   ctx.fillStyle=lighten(body,.06);
   ctx.beginPath();
   ctx.moveTo(-W*0.44,-H*0.80);ctx.lineTo(-W*0.34,-H*1.06);
   ctx.lineTo(W*0.34,-H*1.06);ctx.lineTo(W*0.44,-H*0.80);ctx.closePath();ctx.fill();
   /* زجاج خلفي */
   ctx.fillStyle="rgba(38,44,54,.92)";
   ctx.beginPath();
   ctx.moveTo(-W*0.37,-H*0.82);ctx.lineTo(-W*0.30,-H*1.00);
   ctx.lineTo(W*0.30,-H*1.00);ctx.lineTo(W*0.37,-H*0.82);ctx.closePath();ctx.fill();
   ctx.fillStyle="rgba(180,205,228,.25)";
   ctx.beginPath();
   ctx.moveTo(-W*0.36,-H*0.84);ctx.lineTo(-W*0.30,-H*0.97);
   ctx.lineTo(-W*0.10,-H*0.97);ctx.lineTo(-W*0.16,-H*0.84);ctx.closePath();ctx.fill();
   /* شنطة و لمبات */
   ctx.fillStyle=dark(body,.42);
   rr(ctx,-W*0.5,-H*0.26,W,H*0.26,W*0.03);ctx.fill();
   const tl=lit?"#ff5747":"#c33a2c";
   ctx.fillStyle=tl;
   rr(ctx,-W*0.46,-H*0.40,W*0.16,H*0.11,W*0.025);ctx.fill();
   rr(ctx,W*0.30,-H*0.40,W*0.16,H*0.11,W*0.025);ctx.fill();
   /* نمرة */
   ctx.fillStyle="rgba(238,238,228,.9)";
   rr(ctx,-W*0.12,-H*0.22,W*0.24,H*0.10,W*0.02);ctx.fill();
   if(lit){
    const gg=ctx.createRadialGradient(0,-H*0.30,W*0.05,0,-H*0.30,W*1.1);
    gg.addColorStop(0,"rgba(255,90,70,.35)");gg.addColorStop(1,"rgba(255,90,70,0)");
    ctx.fillStyle=gg;ctx.beginPath();ctx.arc(0,-H*0.30,W*1.1,0,TAU);ctx.fill();
   }
  }
  /* لمبات قدام للجاية */
  if(!away&&lit){
   const gg=ctx.createRadialGradient(0,-H*0.34,W*0.1,0,-H*0.34,W*2.0);
   gg.addColorStop(0,"rgba(255,246,210,.45)");gg.addColorStop(1,"rgba(255,246,210,0)");
   ctx.fillStyle=gg;ctx.beginPath();ctx.arc(0,-H*0.34,W*2.0,0,TAU);ctx.fill();
  }
  ctx.restore();
}
function hexToRgb(h){const v=parseInt(h.slice(1),16);return [(v>>16)&255,(v>>8)&255,v&255]}

 function drawSmoke(ctx,p,t,car,pr,q,sky){
  if(n(p.smoke,1)<=0.01)return;
  const s=pr.halfW*0.30, x=pr.xc+car.lane*pr.halfW, y=pr.y;
  const cnt=Math.round(q.smokePerCar*cl(n(p.smoke,1),0,1.5));
  const life=1.5;
  for(let k=0;k<cnt;k++){
   const age0=((t*(1/1.5)+k/cnt)%1)*life;      /* عمر ثابت التوزيع */
   const k2=age0/life;
   const px=x-car.dir*s*0.6-(age0*s*0.9)+Math.sin(age0*3+car.ph)*s*0.10;
   const py=y-s*0.18-(age0*s*0.35)+Math.cos(age0*2.6+car.ph)*s*0.05;
   const rr=s*(0.10+age0*0.22);
   const a=(1-k2)*0.30*cl(n(p.smokeLen,1),0,2);
   ctx.fillStyle="rgba(196,196,204,"+a.toFixed(3)+")";
   ctx.beginPath();ctx.arc(px,py,rr,0,TAU);ctx.fill();
  }
 }

 /* ---------------- سحاب ---------------- */
 function drawClouds(ctx,p,t,w,h,q,sky){
  const dens=cl(n(p.cloudDensity,.55),0,1);
  if(dens<=0.01)return;
  const dir=n(p.cloudDir,120)*Math.PI/180;
  const depth=cl(n(p.cloudDepth,.5),0,1);
  const size=n(p.cloudSize,1);
  const drift=Math.sin(t*0.05)*w*0.01;
  const nCl=Math.max(1,Math.min(4,Math.round(n(p.cloudsN,1))));
  for(let ci=0;ci<nCl;ci++){
  const dirC=dir+ci*0.35;
  const sideK=(nCl>1)?(ci-(nCl-1)/2):0;          /* كل مجموعة في ناحية مختلفة من السما */
  const cx=w*0.5+Math.cos(dirC)*w*0.45*(0.35+depth)+drift+sideK*w*0.52;
  const cy=h*(0.20+Math.abs(sideK)*0.07)+Math.sin(dirC)*h*0.05;
  const base=w*0.105*size*(1-Math.abs(sideK)*0.18);
  const puffs=Math.max(4,Math.round(q.puffs*Math.max(.5,dens)*(1-ci*0.12)));
  /* هالة ضباب حوالين الكتلة كلها (مش صندوق): طبقتين ناعمتين */
  for(const [rad,a] of [[base*4.2,0.07],[base*2.8,0.10]]){
   const hz=ctx.createRadialGradient(cx,cy,base*0.4,cx,cy,rad);
   hz.addColorStop(0,"rgba(240,244,252,"+(a*dens).toFixed(3)+")");
   hz.addColorStop(.6,"rgba(240,244,252,"+(a*dens*0.5).toFixed(3)+")");
   hz.addColorStop(1,"rgba(240,244,252,0)");
   ctx.fillStyle=hz;ctx.beginPath();ctx.arc(cx,cy,rad,0,TAU);ctx.fill();
  }
  /* كتل منفصلة: كل كتلة ليها قلب معتم وحرف ناعم، مرتبة على شكل سحابة (قاعدة مسطحة) */
  const litK=0.55+0.45*sky.light;
  for(let i=0;i<puffs;i++){
   const u=i/(Math.max(1,puffs-1));
   const arc=Math.sin(u*Math.PI);
   const rr=base*(0.55+0.55*arc)*(0.85+0.30*Math.sin(i*2.7+1.3));
   const px=cx+(u-0.5)*base*3.4+Math.sin(t*0.07+i*1.9)*w*0.004;
   const py=cy-arc*base*0.55+Math.cos(i*2.1)*base*0.10+Math.cos(t*0.06+i)*h*0.003;
   const g=ctx.createRadialGradient(px,py-rr*0.28,rr*0.10,px,py,rr);
   const a0=(0.42+0.16*arc)*dens*litK;
   g.addColorStop(0,"rgba(255,255,255,"+Math.min(1,a0*1.25).toFixed(3)+")");
   g.addColorStop(.62,"rgba(250,251,255,"+a0.toFixed(3)+")");
   g.addColorStop(.88,"rgba(232,238,250,"+(a0*0.45).toFixed(3)+")");
   g.addColorStop(1,"rgba(226,234,248,0)");
   ctx.fillStyle=g;ctx.beginPath();ctx.arc(px,py,rr,0,TAU);ctx.fill();
   /* ظل خفيف أسفل الكتلة يبيّن إنها جسم مش بقعة */
   const sg=ctx.createLinearGradient(0,py+rr*0.15,0,py+rr*0.95);
   sg.addColorStop(0,"rgba(176,188,206,"+(0.16*dens).toFixed(3)+")");
   sg.addColorStop(1,"rgba(176,188,206,0)");
   ctx.fillStyle=sg;ctx.beginPath();ctx.ellipse(px,py+rr*0.42,rr*0.85,rr*0.42,0,0,TAU);ctx.fill();
  }
  }
 }

/* ---------------- مطر ---------------- */
 function drawRain(ctx,p,t,w,h,q){
  const inten=cl(n(p.rain,0),0,1);
  if(inten<=0.01)return;
  const cnt=Math.round(q.drops*inten);
  const ang=n(p.rainAngle,16)*Math.PI/180;
  const wind=n(p.wind,1);
  ctx.save();ctx.lineCap="round";
  for(let i=0;i<cnt;i++){
   const r=rnd(i*7919+13);
   const sx=r()*w, sy=r()*h, sp=0.55+r()*1.1, near=r();
   const len=h*(0.018+0.030*near);
   const y=((sy+t*sp*h*1.1)%(h*1.1));
   const x=((sx+Math.sin(ang)*t*sp*h*0.7*wind)%(w*1.3)+w*1.3)%(w*1.3);
   ctx.strokeStyle="rgba(214,230,246,"+(0.10+0.20*inten*near).toFixed(3)+")";
   ctx.lineWidth=Math.max(0.8,w*(0.0009+0.0011*near));
   ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x-Math.sin(ang)*len,y+len);ctx.stroke();
  }
  ctx.restore();
 }

 /* ---------------- الرسم الكامل ---------------- */
 function render(ctx,p,t,w,h){
  const P=Object.assign({},DEF,p||{});
  const q=Q(P.quality);
  const hour=cl(n(P.hour,17.4),0,24);
  const sky=skyColors(hour), sun=sunPos(hour);
  const proj=projector(P,w,h);
  proj.__zFar=q.far;
  ctx.save();ctx.clearRect(0,0,w,h);

  /* سما */
  const horizon=proj(1e6).y;
  const sg=ctx.createLinearGradient(0,0,0,horizon+2);
  sg.addColorStop(0,rgb(sky.top));sg.addColorStop(1,rgb(sky.bot));
  ctx.fillStyle=sg;ctx.fillRect(0,0,w,horizon+2);
  /* نجوم */
  if(sky.light<0.34){
   const a=(0.34-sky.light)/0.34;
   for(let i=0;i<q.stars;i++){
    const r=rnd(i*3571+7);
    ctx.fillStyle="rgba(255,255,255,"+(a*(0.25+r()*0.65)).toFixed(3)+")";
    ctx.fillRect(r()*w,r()*horizon*0.9,Math.max(1,w*0.0015),Math.max(1,w*0.0015));
   }
  }
  /* شمس/قمر */
  const sunR=w*0.048*n(P.sunSize,1);
  const disc=(cx,cy,rr,col,glow)=>{
   const gg=ctx.createRadialGradient(cx,cy,rr*0.15,cx,cy,rr*glow);
   gg.addColorStop(0,rgba(col,.95));gg.addColorStop(.35,rgba(col,.34));gg.addColorStop(1,rgba(col,0));
   ctx.fillStyle=gg;ctx.beginPath();ctx.arc(cx,cy,rr*glow,0,TAU);ctx.fill();
   ctx.fillStyle=rgba(col,1);ctx.beginPath();ctx.arc(cx,cy,rr,0,TAU);ctx.fill();
  };
  if(sun.isDay&&sun.sunUp>0.03){
   disc(lerp(w*0.08,w*0.92,sun.dayK),horizon*(1-sun.sunUp*0.80),sunR,[255,240,190],4.4);
  }else if(sun.moonUp>0.03){
   disc(lerp(w*0.10,w*0.90,sun.moonX),horizon*(1-sun.moonUp*0.72),sunR*0.78,[230,236,248],3.4);
  }
  /* سحاب */
  drawClouds(ctx,P,t,w,h,q,sky);

  /* أرض + طريق + جنبات */
  drawGround(ctx,P,t,w,h,sky,proj);

  /* عربيات مرتبة من الأبعد للأقرب */
  const carsN=Math.max(0,Math.round(n(P.cars,4)));
  const list=[];
  for(let i=0;i<carsN;i++){
   const car=vehicle(P,i);
   /* توزيع العربيات على عمق الطريق كله بدل ما يتلموا في نقطة */
   car.z0=6+car.slot*(q.far*0.40)+(car.away?0:q.far*0.13);
   const z=wrapZ(carZ(car,t),q.far);
   const pr=proj(z);
   if(pr.q<0.012||pr.q>1.02)continue;
   list.push({car,pr,z});
  }
  list.sort((a,b)=>b.z-a.z);
  for(const it of list){
   drawCar(ctx,it.car,it.pr,sky,t,w,sun.isDay?(sun.dayK):sun.moonX);
   drawSmoke(ctx,P,t,it.car,it.pr,q,sky);
  }

  /* مطر */
  drawRain(ctx,P,t,w,h,q);

  /* جو عام */
  if(sky.light<0.55){
   ctx.fillStyle=rgba(sky.tint,(0.55-sky.light)*0.30);ctx.fillRect(0,0,w,h);
  }
  ctx.restore();
 }

 window.WORLD={defaults:()=>Object.assign({},DEF),render:render,Q:Q,skyColors:skyColors,sunPos:sunPos,vehicle:vehicle,carZ:carZ};
})();
