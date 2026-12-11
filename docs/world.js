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
  chaos:0,accident:0,accAt:3,accZ:12,accWait:1.5,
  aspect:"9:16", quality:"light", geo:"road", buildings:7,
  hour:17.4, sunAz:200, sunSize:1,
  curve:.18, road:1,
  cars:6, speed:1,
  smoke:1, smokeLen:1,
  cloudDensity:.55, cloudDir:120, cloudDepth:.5, cloudSize:1, cloudsN:1,
  rain:.25, rainAngle:16, wind:1,
  lamps:1, trees:1, haze:.5, hills:1,
  ground:"grass", grassDensity:1, hillsType:"rock", hillsN:3,
  treesN:14, treesSpacing:11, treesDir:0, treesDepth:1,
  camX:0, camY:0, camZ:0, camYaw:0, camPitch:0, camFov:1, travel:0,
  lampsN:7, lampsSpacing:26, lampsDir:0, carsDir:0,
  peds:1, pedsN:10, pedsDensity:1, pedsDir:0, pedCross:.35,
  bikes:1, bikesN:4, bikesDir:0, bikeMix:.5, streetBusy:1,
  scene:"road",
  /* سكة حديد وقطر */
  debug:0,
  rail:0, railSide:0, railDist:12, trains:1, trainCars:4, trainSpeed:1, trainDir:0, trainLen:18,
  /* كوبري فوق الطريق */
  bridge:0, bridgeN:1, bridgeAt:70, bridgeGap:80, bridgeH:5.5, bridgeSpan:26
 };
 function Q(q){
  if(q==="high")return {drops:340,puffs:11,smokePerCar:18,stars:130,far:230,blades:520,pedMax:26,pedSimpleQ:.16};
  if(q==="balanced")return {drops:180,puffs:9,smokePerCar:12,stars:80,far:200,blades:300,pedMax:16,pedSimpleQ:.24};
  return {drops:90,puffs:7,smokePerCar:8,stars:44,far:170,blades:150,pedMax:9,pedSimpleQ:.34};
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
  /* كاميرا: ارتفاع، إزاحة، دوران حول الهدف، ميل، وعدسة */
  const camX=n(p.camX,0), camY=n(p.camY,0), camZ=n(p.camZ,0);
  const yaw=cl(n(p.camYaw,0),-80,80)*Math.PI/180;
  const pitch=cl(n(p.camPitch,0),-40,40)*Math.PI/180;
  const fovK=cl(n(p.camFov,1),0.45,2.2);
  const horizon=h*cl((p.horizon||0.50)+Math.tan(pitch)*0.42-camY*0.010,0.06,0.94);
  const sNear=1/ZNEAR, sFar=1/zFar;
  const curve=n(p.curve,0);
  const fn=function proj(z){
   const zz=Math.max(0.4,z+camZ);
   const s=1/zz;
   const qq=cl((s-sFar)/(sNear-sFar),0,1);
   const y=horizon+(h*1.0-horizon)*qq;
   const halfW=w*(0.035+0.50*Math.pow(qq,1.05))*fovK;
   /* دوران حوالين هدف على الطريق: الهدف بيفضل في النص، والقريب والبعيد بيلفوا حواليه */
   const orbD=Math.max(2,n(p.camOrbit,18));
   const fpx=w*0.62;
   const orbK=(zz-orbD)/Math.max(orbD,zz);
   const xc=w*0.5+curve*w*0.55*Math.pow(1-qq,2)
     +Math.tan(yaw)*fpx*orbK
     +camX*w*0.45*Math.pow(1-qq,1.1);
   const scale=w*(0.02+0.30*Math.pow(qq,1.05))*fovK;
   return {q:qq,y,xc,halfW,scale,z,yaw};
  };
  /* عمق نسبة للكاميرا: سطح الطريق لازم يفضل من الكاميرا للبعيد مهما مشت */
  fn.camZ=camZ;
  fn.camW=-camZ;   /* مكان الكاميرا في العالم */
  fn.rel=function(d){return fn(d-camZ)};
  return fn;
 }

 /* ---------------- الطريق والأرض ---------------- */
 const CROSS_Z=[13,26,44,70];
 function drawGround(ctx,p,t,w,h,sky,proj,q){
  const hz=proj(1e6).y;
  const gtype=p.ground||"grass";
  const sand=(gtype==="sand"), dirt=(gtype==="dirt");
  /* أرضية: عشب أو رمل */
  const g=ctx.createLinearGradient(0,hz,0,h);
  if(dirt){
   g.addColorStop(0,rgb(mix([168,152,124],[206,190,158],sky.light)));
   g.addColorStop(.45,rgb(mix([138,120,94],[178,158,124],sky.light)));
   g.addColorStop(1,rgb(mix([104,90,70],[142,126,98],sky.light)));
  }else if(sand){
   g.addColorStop(0,rgb(mix([176,158,124],[214,196,158],sky.light)));
   g.addColorStop(.5,rgb(mix([150,132,100],[192,172,132],sky.light)));
   g.addColorStop(1,rgb(mix([118,102,76],[158,140,104],sky.light)));
  }else{
   g.addColorStop(0,rgb(mix([96,108,80],[140,152,110],sky.light)));
   g.addColorStop(.45,rgb(mix([70,84,58],[112,128,84],sky.light)));
   g.addColorStop(1,rgb(mix([44,54,38],[74,88,56],sky.light)));
  }
  ctx.fillStyle=g;ctx.fillRect(0,hz,w,h-hz);
  /* بقع وتدرّج في الأرض عشان ما تبقاش سطح لون واحد */
  {
   const rr2=rnd(8801);
   for(let i=0;i<46;i++){
    const yy=hz+(h-hz)*Math.pow(rr2(),0.5);
    const near=(yy-hz)/(h-hz);
    const xx=rr2()*w;
    const rw=w*(0.05+rr2()*0.16)*(0.35+near*1.1);
    const rh=rw*(0.18+rr2()*0.16);
    const tone=rr2();
    const base=dirt?[150,132,104]:(sand?[186,168,134]:[86,104,66]);
    const c2=mix(base,mix(sky.bot,[240,244,250],0.6),(1-near)*0.25);
    ctx.save();ctx.globalAlpha=(0.05+0.07*tone)*(0.4+near*0.9);
    ctx.fillStyle=rgb(tone>0.5?mix(c2,[255,255,255],0.16):mix(c2,[0,0,0],0.18));
    ctx.beginPath();ctx.ellipse(xx,yy,rw,rh,0,0,TAU);ctx.fill();ctx.restore();
   }
  }

  /* تلال بطبقات: كل طبقة أغمق/أفتح حسب بعدها، وبينها ضباب */
  const hN=Math.max(0,Math.min(4,Math.round(n(p.hillsN,3))));
  if(n(p.hills,1)>0.5&&hN>0){
   const hType=p.hillsType||"rock";
   const sunX=(window.__sunX!=null?window.__sunX:0.7);
   for(let li=0;li<hN;li++){
    const depthK=(li+1)/hN;                       /* 1 = أقرب طبقة، وبنرسم من الأبعد للأقرب */
    const baseH=hz*(0.040+0.115*(1-depthK)+0.02*(hN-li)/hN);
    const hazeK=0.62*(1-depthK)+0.10;
    let col;
    if(hType==="sand")col=mix([186,160,124],[228,206,168],depthK);
    else if(hType==="snow")col=mix([170,186,200],[238,244,250],depthK);
    else col=mix([104,92,80],[178,160,132],depthK);
    col=mix(col,mix(sky.bot,[240,244,250],0.6),hazeK*0.75);
    const r=rnd(700+li*137);
    const segs=72;
    const ridge=(x)=>{
     const u=x/w;
     const o1=Math.sin(u*3.1+li*1.7)*0.5+0.5;
     const o2=Math.sin(u*7.3+li*3.1)*0.26;
     const o3=Math.sin(u*15.7+li*5.3)*0.11;
     const o4=Math.sin(u*29.1+li*2.2)*0.05;
     const peaks=Math.pow(Math.abs(Math.sin(u*4.4+li*1.1)),1.7);
     return baseH*cl(0.26+0.44*o1+o2+o3+o4+0.34*peaks,0.10,1.20);
    };
    ctx.beginPath();ctx.moveTo(-2,hz+2);
    for(let i=0;i<=segs;i++){const x=w*i/segs;ctx.lineTo(x,hz-ridge(x))}
    ctx.lineTo(w+2,hz+2);ctx.closePath();
    const vg=ctx.createLinearGradient(0,hz-baseH*1.1,0,hz);
    vg.addColorStop(0,rgba(mix(col,[255,255,255],0.10+0.14*(1-depthK)),1));
    vg.addColorStop(0.62,rgba(col,1));
    vg.addColorStop(1,rgba(mix(col,[0,0,0],0.20),1));
    ctx.fillStyle=vg;ctx.fill();
    /* إضاءة الشمس على جانب واحد + ظل على الجانب التاني */
    const lg=ctx.createLinearGradient(sunX>0.5?0:w,0,sunX>0.5?w:0,0);
    lg.addColorStop(0,rgba(mix([255,236,200],[255,255,255],0.3),0.16*depthK*sky.light));
    lg.addColorStop(0.55,"rgba(0,0,0,0)");
    lg.addColorStop(1,"rgba(0,0,0,"+(0.14*depthK).toFixed(3)+")");
    ctx.fillStyle=lg;ctx.fill();
    /* حرف مضيء من ناحية الشمس */
    ctx.strokeStyle=rgba(mix(col,[255,248,232],0.55),0.30*sky.light+0.08);
    ctx.lineWidth=Math.max(1,w*0.0014);
    ctx.beginPath();
    for(let i=0;i<=segs;i++){const x=w*i/segs;if(i===0)ctx.moveTo(x,hz-ridge(x));else ctx.lineTo(x,hz-ridge(x))}
    ctx.stroke();
    /* ضباب جوّي بيتراكم على الطبقات الأبعد */
    const hzA=0.16*(1-depthK);
    if(hzA>0.01){
     const bg=ctx.createLinearGradient(0,hz-baseH*1.25,0,hz+2);
     bg.addColorStop(0,rgba(mix(sky.bot,[240,244,250],0.55),0));
     bg.addColorStop(0.65,rgba(mix(sky.bot,[240,244,250],0.62),hzA*0.75));
     bg.addColorStop(1,rgba(mix(sky.bot,[240,244,250],0.70),hzA));
     ctx.fillStyle=bg;ctx.fillRect(0,hz-baseH*1.25,w,baseH*1.25+2);
    }
    /* نسيج صخر/رمل على الطبقة القريبة بس */
    if(li===hN-1&&depthK>0.6){
     ctx.save();ctx.globalAlpha=0.20;
     ctx.fillStyle=hType==="sand"?"rgba(255,244,214,.55)":"rgba(58,50,44,.55)";
     ctx.lineWidth=Math.max(0.7,w*0.0012);
     for(let i=0;i<130;i++){
      const x=r()*w;
      const hh=ridge(x);
      const y0=hz-hh*(0.10+r()*0.72);
      const sz=w*0.0022*(0.5+r());
      ctx.beginPath();ctx.moveTo(x,y0);ctx.lineTo(x+sz,y0+sz*0.7);ctx.lineTo(x-sz*0.4,y0+sz*1.4);ctx.closePath();ctx.fill();
     }
     ctx.restore();
    }
   }
  }

  /* الطريق */
  const nseg=28;
  ctx.beginPath();
  for(let i=0;i<=nseg;i++){const pr=proj.rel(lerp(ZNEAR,proj.__zFar||200,i/nseg));ctx.lineTo(pr.xc-pr.halfW,pr.y)}
  for(let i=nseg;i>=0;i--){const pr=proj.rel(lerp(ZNEAR,proj.__zFar||200,i/nseg));ctx.lineTo(pr.xc+pr.halfW,pr.y)}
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
   for(let i=0;i<=nseg;i++){const pr=proj.rel(lerp(ZNEAR,proj.__zFar||200,i/nseg));ctx.lineTo(pr.xc-pr.halfW*(1-kk*0.4),pr.y)}
   for(let i=nseg;i>=0;i--){const pr=proj.rel(lerp(ZNEAR,proj.__zFar||200,i/nseg));ctx.lineTo(pr.xc-pr.halfW*(1-kk*0.4-0.06),pr.y)}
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
   for(let i=0;i<=nseg;i++){const pr=proj.rel(lerp(ZNEAR,proj.__zFar||200,i/nseg));ctx.lineTo(pr.xc-pr.halfW*.9,pr.y)}
   for(let i=nseg;i>=0;i--){const pr=proj.rel(lerp(ZNEAR,proj.__zFar||200,i/nseg));ctx.lineTo(pr.xc+pr.halfW*.9,pr.y)}
   ctx.closePath();ctx.fill();ctx.restore();
  }
  /* حواف الطريق */
  ctx.lineWidth=Math.max(1.2,w*0.004);ctx.strokeStyle=rgba([240,242,238],.55);
  for(const side of [-1,1]){
   ctx.beginPath();
   for(let i=0;i<=nseg;i++){const pr=proj.rel(lerp(ZNEAR,proj.__zFar||200,i/nseg));ctx.lineTo(pr.xc+side*pr.halfW*0.94,pr.y)}
   ctx.stroke();
  }
  /* رصيف على الجنبين */
  {
   const pg=ctx.createLinearGradient(0,hz,0,h);
   pg.addColorStop(0,rgb(mix([132,130,124],[178,176,168],sky.light)));
   pg.addColorStop(1,rgb(mix([96,94,90],[150,148,142],sky.light)));
   ctx.fillStyle=pg;
   for(const side of [-1,1]){
    ctx.beginPath();
    for(let i=0;i<=nseg;i++){const pr=proj.rel(lerp(ZNEAR,proj.__zFar||200,i/nseg));ctx.lineTo(pr.xc+side*pr.halfW*1.03,pr.y)}
    for(let i=nseg;i>=0;i--){const pr=proj.rel(lerp(ZNEAR,proj.__zFar||200,i/nseg));ctx.lineTo(pr.xc+side*pr.halfW*1.62,pr.y)}
    ctx.closePath();ctx.fill();
   }
   /* حد الرصيف */
   ctx.strokeStyle=rgba([220,220,212],.45);ctx.lineWidth=Math.max(1,w*0.0035);
   for(const side of [-1,1]){
    ctx.beginPath();
    for(let i=0;i<=nseg;i++){const pr=proj.rel(lerp(ZNEAR,proj.__zFar||200,i/nseg));ctx.lineTo(pr.xc+side*pr.halfW*1.03,pr.y)}
    ctx.stroke();
   }
  }
  /* خط المنتصف المتقطع — على شبكة مطلقة فالخط بيفضل موجود مهما مشت الكاميرا */
  ctx.strokeStyle=rgba([250,246,225],.85);
  {
   const camB=proj.camW||0, Lf=proj.__zFar||200, dSp=7, dLen=3.6;
   let dz=Math.ceil((camB+ZNEAR)/dSp)*dSp;
   for(let z=dz;z<camB+Lf;z+=dSp){
    const pr=proj(z),pr2=proj(z+dLen);
    if(!pr||!pr2)continue;
    ctx.lineWidth=Math.max(1,pr.scale*0.055);
    ctx.beginPath();ctx.moveTo(pr.xc,pr.y);ctx.lineTo(pr2.xc,pr2.y);ctx.stroke();
   }
  }
  /* عواميد نور على الجنب */
  if(n(p.lamps,1)>0.5){
   const L=proj.__zFar||200;
   const lN=Math.max(0,Math.round(n(p.lampsN,7))), lSp=Math.max(6,n(p.lampsSpacing,26));
   const lDir=cl(n(p.lampsDir,0),0,360)*Math.PI/180;
   let li2=0;
   const camL=proj.camW||0;
   let lz0=Math.ceil((camL+18)/lSp)*lSp;
   for(let z=lz0;z<camL+L&&li2<lN;z+=lSp,li2++){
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
  /* شجر: جذع وفروع وطبقات ورق وظل */
  if(n(p.trees,1)>0.5){
   const L=proj.__zFar||200;
   const r=rnd(4242);
   const tN=Math.max(0,Math.round(n(p.treesN,14))), tSp=Math.max(4,n(p.treesSpacing,11));
   const tDir=cl(n(p.treesDir,0),0,360)*Math.PI/180, tDepth=cl(n(p.treesDepth,1),0,2);
   let ti=0;
   const camT=proj.camW||0;
   let tz0=Math.ceil((camT+14)/tSp)*tSp;
   for(let z=tz0;z<camT+L&&ti<tN;z+=tSp,ti++){
    const r=rnd(4242+Math.round(z/tSp)*7919);
    for(const side of [-1,1]){
     if(r()<0.35+0.30*Math.abs(Math.sin(tDir))*tDepth)continue;
     const zz=z+r()*6*tDepth;
     const pr=proj(zz);
     const x=pr.xc+side*(pr.halfW*1.08+pr.scale*(0.9+r()*1.4));
     const sp0=r();
     const hh=pr.scale*((sp0<0.28?2.9:sp0<0.58?2.1:sp0<0.80?1.5:1.05)+r()*0.9);
     const haze=cl((1-pr.q)*1.2,0,1)*0.75;
     const trunk=rgb(mix(mix([74,58,40],[122,96,64],sky.light),[150,170,175],haze*0.6));
     const leafK=0.78+r()*0.42;
     const leaf=mix(mix([36,78*leafK,46],[96,150*leafK,80],sky.light),[150,170,175],haze);
     /* ظل ناعم تحت الشجرة */
     ctx.save();ctx.globalAlpha=0.16*(0.4+0.6*sky.light);ctx.fillStyle="#000";
     ctx.beginPath();ctx.ellipse(x,pr.y,hh*0.30,hh*0.055,0,0,TAU);ctx.fill();ctx.restore();
     /* جذع */
     ctx.fillStyle=trunk;
     const tw=Math.max(1,hh*0.045);
     ctx.beginPath();
     ctx.moveTo(x-tw,pr.y);ctx.lineTo(x-tw*0.55,pr.y-hh*0.62);
     ctx.lineTo(x+tw*0.55,pr.y-hh*0.62);ctx.lineTo(x+tw,pr.y);ctx.closePath();ctx.fill();
     /* فروع */
     ctx.strokeStyle=trunk;ctx.lineWidth=Math.max(1,tw*0.7);
     for(const [bx,by,ang2] of [[0.55,-0.72],[0.62,-0.48]]){
      ctx.beginPath();ctx.moveTo(x,pr.y-hh*bx);
      ctx.lineTo(x+Math.cos(ang2*1.2)*hh*0.16,pr.y-hh*by);
      ctx.stroke();
     }
     ctx.fillStyle=rgb(leaf);
     if(sp0<0.28){
      /* نخل */
      const crownY=pr.y-hh*0.72;
      for(let f=0;f<7;f++){
       const a=-Math.PI/2+(f-3)*0.34;
       const droop=0.10+0.05*Math.abs(f-3);
       ctx.beginPath();
       ctx.ellipse(x+Math.cos(a)*hh*0.15,crownY+Math.sin(a)*hh*0.06+hh*droop,hh*0.17,hh*0.045,a,0,TAU);ctx.fill();
      }
      ctx.fillStyle=rgb(mix(leaf,[30,50,34],0.35));
      ctx.beginPath();ctx.ellipse(x,crownY,hh*0.055,hh*0.05,0,0,TAU);ctx.fill();
     }else{
      /* شجرة: طبقات ورق فوق بعض */
      const layers=sp0<0.58?4:3;
      for(let li3=0;li3<layers;li3++){
       const k3=li3/(layers-1||1);
       const cy=pr.y-hh*(0.52+k3*0.30);
       const rx=hh*(0.34-k3*0.10), ry=hh*(0.24-k3*0.06);
       ctx.fillStyle=rgb(mix(leaf,[0,0,0],0.10*(1-k3)));
       ctx.beginPath();ctx.ellipse(x+(k3-0.5)*hh*0.06,cy,rx,ry,0,0,TAU);ctx.fill();
      }
      /* لمعة الشمس على الجانب */
      ctx.fillStyle=rgb(mix(leaf,[255,250,220],0.22*sky.light));
      ctx.beginPath();ctx.ellipse(x+hh*0.10,pr.y-hh*0.78,hh*0.13,hh*0.09,0,0,TAU);ctx.fill();
     }
    }
   }
  }
  /* عشب في المقدمة بس (بيخف مع البعد) */
  if(n(p.grassDensity,1)>0.01&&(!sand||dirt)){
   const gd=cl(n(p.grassDensity,1),0,2)*(dirt?0.55:1);
   const nb=Math.round((q.blades||150)*gd);
   const r=rnd(5511);
   const curve0=n(p.curve,0);
   for(let i=0;i<nb;i++){
    const rx=r(), ry2=r(), rl=r();
    const y=hz+(h-hz)*Math.pow(ry2,0.55);
    if(y<hz+(h-hz)*0.30)continue;
    const near=(y-hz)/(h-hz);
    const x=rx*w;
    const qq=cl(near,0,1);
    const halfW0=w*(0.035+0.50*Math.pow(qq,1.05));
    const xc0=w*0.5+curve0*w*0.55*Math.pow(1-qq,2);
    if(Math.abs(x-xc0)<halfW0*1.66)continue;    /* مفيش عشب على الطريق ولا على الرصيف */
    const len=h*0.016*near*(0.6+rl*0.9);
    const sway=Math.sin(t*1.6+x*0.05+rl*6)*len*0.22*cl(n(p.wind,1),0,2);
    const col=dirt?mix([120,104,72],[176,158,112],0.25+near*0.55):mix([44,62,36],[126,150,88],0.25+near*0.55);
    ctx.strokeStyle=rgb(mix(col,mix(sky.bot,[240,244,250],0.6),(1-near)*0.35));
    ctx.lineWidth=Math.max(0.7,h*0.0012*(0.6+near));
    ctx.beginPath();ctx.moveTo(x,y);ctx.quadraticCurveTo(x+sway*0.6,y-len*0.6,x+sway,y-len);ctx.stroke();
   }
  }
  /* علامات عبور المشاة */
  if(n(p.pedCross,.35)>0.02){
   const camC=proj.camW||0, perC=76, Lc=proj.__zFar||200;
   for(const cz0 of CROSS_Z){
    const kk=Math.ceil((camC+ZNEAR+2-cz0)/perC);
    const cz=cz0+kk*perC;
    if(cz>camC+Lc)continue;
    const a=proj(cz), b=proj(cz+2.1);
    if(a.q<0.02)continue;
    ctx.fillStyle="rgba(238,238,226,.40)";
    const nSt=7;
    for(let k=0;k<nSt;k++){
     const f0=-0.94+(1.88*k)/nSt, f1=f0+(1.88/nSt)*0.58;
     ctx.beginPath();
     ctx.moveTo(a.xc+f0*a.halfW,a.y);ctx.lineTo(a.xc+f1*a.halfW,a.y);
     ctx.lineTo(b.xc+f1*b.halfW,b.y);ctx.lineTo(b.xc+f0*b.halfW,b.y);
     ctx.closePath();ctx.fill();
    }
   }
  }
  /* ضباب الأفق */
  const hzz=ctx.createLinearGradient(0,hz-h*0.10,0,hz+h*0.16);
  const hm=cl(n(p.haze,.5),0,1);
  hzz.addColorStop(0,rgba(mix(sky.bot,[240,244,250],0.6),0));
  hzz.addColorStop(.42,rgba(mix(sky.bot,[240,244,250],0.7),.55*hm));
  hzz.addColorStop(1,rgba(mix(sky.bot,[240,244,250],0.7),0));
  ctx.fillStyle=hzz;ctx.fillRect(0,hz-h*0.10,w,h*0.26);
 }

 /* ---------------- عربيات ---------------- */
 const KINDS=["car","taxi","tuktuk","bus","car2"];
 function vehicle(p,i){
  const r=rnd(1337+i*977);
  const accM=n(p.accident,0)>0.5;
  const kind=i===901?"ambulance":(i===902?"police":(i>=900?"car":(i===0?"tuktuk":KINDS[i%KINDS.length])));
  const dirK=cl(n(p.carsDir,0),0,360)*Math.PI/180;
  const awayShare=0.5+0.5*Math.cos(dirK);        /* 0° كلهم رايحين، 180° كلهم جايين */
  const away0=(i%2===0)?(awayShare>=0.5):(awayShare>0.5?false:true);
  const away=(accM||i>=900)?false:away0;
  const dir=away?1:-1;
  const lane=(i>=901)?0.50:(away?0.50:-0.50);
  const slot=Math.floor(i/2);
  return {i,kind,dir,lane,away,slot,
   v0:i>=901?15:(i===900?9:(kind==="tuktuk"?7.5:(kind==="bus"?13:16))*(0.85+r()*0.35)*n(p.speed,1)),
   turning:r()<0.35,
   route:kind==="bus"?["الجيزة - الهرم","فيصل - الجيزة","الهرم - المنيب"][i%3]:"",
   z0:5+slot*17+r()*4,
   w:0.5+r()*0.7, ph:r()*TAU,
   col:kind==="ambulance"?"#f0f0ec":(kind==="police"?"#22406e":(kind==="car2"?"#c9524f":(kind==="bus"?"#3f7f6a":"#3f78c9")))};
 }
 function carZ(car,t){
  const v=car.v0*(1+0.16*Math.sin(car.w*t+car.ph)+0.05*Math.sin(2.3*car.w*t));
  const slow=car.kind==="tuktuk"?(t-0.42*Math.sin(t*0.95+car.ph)):t;   /* التوك توك بيقف ويكمل */
  const s=car.v0*(slow-(0.16/car.w)*Math.cos(car.w*t+car.ph)-(0.05/(2.3*car.w))*Math.cos(2.3*car.w*t));
  return car.z0+car.dir*s;   /* البعيدة بتزيد بعد، والجاية بتقرّب */
 }
 let W_CAMW=0;   /* مكان الكاميرا في العالم — بيتظبط كل فريم */
 function wrapZ(z,far){
  /* إعادة تدوير على الطريق، حوالين الكاميرا: العربيات والناس بيفضلوا في المشهد مهما مشت */
  const span=far-3;
  const base=W_CAMW;
  let u=((z-base-3)%span+span)%span;
  return base+3+u;
 }
 function rr(ctx,x,y,w,h,r){
 ctx.beginPath();
 ctx.moveTo(x+r,y);ctx.lineTo(x+w-r,y);ctx.quadraticCurveTo(x+w,y,x+w,y+r);
 ctx.lineTo(x+w,y+h-r);ctx.quadraticCurveTo(x+w,y+h,x+w-r,y+h);
 ctx.lineTo(x+r,y+h);ctx.quadraticCurveTo(x,y+h,x,y+h-r);
 ctx.lineTo(x,y+r);ctx.quadraticCurveTo(x,y,x+r,y);ctx.closePath();
}
/* عربية من ورا (بعيدة) أو من قدام (جاية) — زي ما بتشوفها على طريق بيمشي بعيد */
/* ---------------- أبعاد العربية ---------------- */
function carDims(car,pr){
  const half=pr.halfW;
  const W=half*(car.kind==="bus"?0.62:(car.kind==="tuktuk"?0.42:0.53));
  const H=W*(car.kind==="bus"?1.45:(car.kind==="tuktuk"?1.30:0.74));
  return {W,H};
}
/* زجاج حقيقي: باطن غامق، اللي جوه بيبان، صبغة خفيفة، ولمعة فوق */
function glassPanel(ctx,path,box,sky,occ){
  ctx.save();
  ctx.beginPath();path();ctx.closePath();
  ctx.fillStyle="rgba(20,26,34,.92)";ctx.fill();
  ctx.save();ctx.clip();
  if(occ)occ();
  const bw=box.x1-box.x0, bh=box.y1-box.y0;
  ctx.fillStyle="rgba(146,180,212,"+(0.13+0.13*sky.light).toFixed(3)+")";
  ctx.fillRect(box.x0,box.y0,bw,bh);
  ctx.globalAlpha=0.09+0.11*sky.light;ctx.fillStyle="#ffffff";
  ctx.beginPath();
  ctx.moveTo(box.x0+bw*0.04,box.y1);ctx.lineTo(box.x0+bw*0.34,box.y0);
  ctx.lineTo(box.x0+bw*0.50,box.y0);ctx.lineTo(box.x0+bw*0.20,box.y1);
  ctx.closePath();ctx.fill();
  ctx.globalAlpha=0.06;
  ctx.beginPath();
  ctx.moveTo(box.x0+bw*0.60,box.y1);ctx.lineTo(box.x0+bw*0.80,box.y0);
  ctx.lineTo(box.x0+bw*0.88,box.y0);ctx.lineTo(box.x0+bw*0.68,box.y1);
  ctx.closePath();ctx.fill();
  ctx.restore();
  ctx.beginPath();path();ctx.closePath();
  ctx.strokeStyle="rgba(232,240,248,.24)";ctx.lineWidth=Math.max(1,bh*0.03);ctx.stroke();
  ctx.restore();
}
function occupant(ctx,cx,cy,s,skin,shirt,cap,hands){
  ctx.fillStyle=shirt;
  rr(ctx,cx-s*1.75,cy+s*0.80,s*3.5,s*2.1,s*0.55);ctx.fill();
  ctx.fillStyle=skin;
  ctx.fillRect(cx-s*0.38,cy+s*0.42,s*0.76,s*0.55);
  ctx.beginPath();ctx.arc(cx,cy,s,0,TAU);ctx.fill();
  if(cap){
   ctx.fillStyle="rgba(28,32,38,.92)";
   ctx.beginPath();ctx.arc(cx,cy-s*0.10,s*1.02,Math.PI,TAU);ctx.fill();
   ctx.fillRect(cx-s*1.06,cy-s*0.18,s*2.12,s*0.26);
  }else{
   ctx.fillStyle="rgba(32,27,23,.78)";
   ctx.beginPath();ctx.arc(cx,cy-s*0.16,s*0.99,Math.PI*1.02,TAU*0.99);ctx.fill();
  }
  if(hands){
   ctx.fillStyle=skin;
   for(const hx of hands){ctx.beginPath();ctx.arc(hx,cy+s*1.05,s*0.34,0,TAU);ctx.fill()}
  }
}
/* عجلة أسطوانة: جسم الكاوتش + جنب الكاوتش + الجنط والصرة، وبتلف مع السرعة */
function drawWheel(ctx,cx,cyBot,tyreW,dia,spin,dk,rimCol,steer,side,clipY){
  const hh=dia, tw=tyreW, cy=cyBot-hh;
  const sgn=(side===0?0:(side||1));
  ctx.save();
  /* الجزء اللي تحت حد البدن بس هو اللي بيبان */
  if(clipY!=null){ctx.beginPath();ctx.rect(cx-tw*4,clipY,tw*8,hh*3);ctx.clip()}
  if(steer){ctx.translate(cx,cyBot);ctx.rotate(steer*0.16);ctx.translate(-cx,-cyBot)}
  /* جسم الأسطوانة (المداس) مايل بره شوية */
  ctx.fillStyle="#141519";
  rr(ctx,cx+sgn*tw*0.40-tw*0.5,cy,tw,hh,tw*0.38);ctx.fill();
  /* جنب الكاوتش اللي ناحية الكاميرا */
  ctx.beginPath();ctx.ellipse(cx,cy+hh*0.5,tw*0.95,hh*0.5,0,0,TAU);
  ctx.fillStyle="#1c1e23";ctx.fill();
  ctx.strokeStyle="rgba(58,60,66,.9)";ctx.lineWidth=Math.max(1,tw*0.10);ctx.stroke();
  /* الجنط جوّه الجنب */
  const rx=tw*0.60, ry=hh*0.30, my=cy+hh*0.5;
  ctx.beginPath();ctx.ellipse(cx,my,rx,ry,0,0,TAU);
  ctx.fillStyle=rimCol||"#b9bec6";ctx.fill();
  ctx.beginPath();ctx.ellipse(cx,my,rx*0.62,ry*0.62,0,0,TAU);
  ctx.fillStyle="rgba(28,30,34,.62)";ctx.fill();
  if(dk>0.12){
   ctx.fillStyle="#767c84";
   ctx.beginPath();ctx.ellipse(cx,my,rx*0.24,ry*0.26,0,0,TAU);ctx.fill();
   ctx.fillStyle="#2a2d32";
   for(let k=0;k<5;k++){
    const a=spin+k*TAU/5;
    ctx.beginPath();ctx.ellipse(cx+Math.cos(a)*rx*0.46,my+Math.sin(a)*ry*0.46,rx*0.09,ry*0.12,0,0,TAU);ctx.fill();
   }
   ctx.globalAlpha=0.32;ctx.fillStyle="#fff";
   ctx.beginPath();ctx.ellipse(cx-rx*0.30,my-ry*0.34,rx*0.20,ry*0.18,0,0,TAU);ctx.fill();
   ctx.globalAlpha=1;
  }
  ctx.restore();
}
/* قوس العجلة: فتحة غامقة فوق الكاوتش */
function arch(ctx,cx,cy,rx,ry,a){
  ctx.save();ctx.globalAlpha=a==null?0.55:a;ctx.fillStyle="#101114";
  ctx.beginPath();ctx.ellipse(cx,cy,rx,ry,0,Math.PI,TAU);ctx.fill();ctx.restore();
}
function drawEmergency(ctx,car,pr,sky,t){
  const dim=carDims(car,pr),W=dim.W,H=dim.H;
  const x=pr.xc+car.lane*pr.halfW,y=pr.y;
  const amb=car.kind==="ambulance";
  ctx.save();ctx.translate(x,y);
  ctx.fillStyle=amb?"#d23a34":"#f2f2ee";
  rr(ctx,-W*0.47,-H*0.50,W*0.94,H*0.075,W*0.01);ctx.fill();
  if(amb){
   ctx.fillStyle="#f6f6f2";rr(ctx,-W*0.09,-H*0.70,W*0.18,H*0.15,W*0.01);ctx.fill();
   ctx.fillStyle="#d23a34";
   ctx.fillRect(-W*0.012,-H*0.68,W*0.024,H*0.11);ctx.fillRect(-W*0.05,-H*0.635,W*0.10,H*0.024);
  }
  ctx.fillStyle=amb?"#d23a34":"#1b2a44";
  ctx.font="700 "+Math.max(6,Math.round(H*0.075))+"px system-ui,sans-serif";
  ctx.textAlign="center";ctx.textBaseline="middle";
  ctx.fillText(amb?"إسعاف":"شرطة",0,-H*0.46);
  const ph=Math.floor(t*5)%2;
  const bw=W*0.46,bh=H*0.085,by=-H*1.13;
  for(const k of [0,1]){
   const on=(ph===k);
   const col=k===0?[235,40,40]:[50,100,245];
   const cx=(k===0?-1:1)*bw*0.25;
   if(on){
    const g=ctx.createRadialGradient(cx,by+bh*0.5,0,cx,by+bh*0.5,W*0.55);
    g.addColorStop(0,"rgba("+col.join(",")+",.55)");g.addColorStop(1,"rgba("+col.join(",")+",0)");
    ctx.fillStyle=g;ctx.fillRect(cx-W*0.6,by-W*0.5,W*1.2,W*1.1);
   }
   ctx.fillStyle=on?"rgb("+col.join(",")+")":"rgb("+col.map(c=>c*0.35|0).join(",")+")";
   rr(ctx,cx-bw*0.25,by,bw*0.5,bh,bh*0.3);ctx.fill();
  }
  ctx.restore();
}
function drawCar(ctx,car,pr,sky,t,w,sunK){
  const dim=carDims(car,pr), W=dim.W, H=dim.H;
  const wander=car.kind==="tuktuk"?Math.sin(t*0.8+car.ph)*0.07:Math.sin(t*0.33+car.ph)*0.025;
  const steer=car.kind==="tuktuk"?Math.cos(t*0.8+car.ph)*0.5:Math.cos(t*0.33+car.ph)*0.18;
  const x=pr.xc+(car.lane+wander)*pr.halfW, y=pr.y;
  const away=car.away;
  const fog=cl((1-pr.q)*1.15,0,1)*0.5;
  const hazeCol=mix(sky.bot,[240,244,250],.6);
  const tint=(col)=>mix(col,hazeCol,fog);
  const lit=sky.light<0.62;
  const nearA=cl((1.02-pr.q)/0.14,0,1);
  if(nearA<=0.02)return;
  const dk=cl((pr.q-0.30)/0.28,0,1);
  const body=tint(hexToRgb(car.col));
  const dark=(c,k)=>rgb(mix(c,[0,0,0],k));
  const lighten=(c,k)=>rgb(mix(c,[255,255,255],k));
  const v=car.variant||0;
  const SKIN=["#c98f63","#8d5a3a","#e0b48c"][v%3];
  const SHIRT=["#e8e4dc","#4a6a8a","#8a5a4a"][v%3];
  const rim=rgb(mix([190,194,200],hazeCol,fog));
  const spin=car.dir*car.v0*t*pr.scale/Math.max(1,W);
  const blink=car.turning&&((t*1.4+car.ph)%1<0.5);
  const dirt=(y0,y1,al)=>{
   const dg=ctx.createLinearGradient(0,y0,0,y1);
   dg.addColorStop(0,"rgba(94,82,64,0)");dg.addColorStop(1,"rgba(94,82,64,"+(al*dk).toFixed(3)+")");
   ctx.fillStyle=dg;
  };
  ctx.save();ctx.globalAlpha=nearA;ctx.translate(x,y);
  ctx.save();ctx.globalAlpha=.32*(0.35+0.65*sky.light);ctx.fillStyle="#000";
  const sx=((sunK!==undefined?sunK:0.5)-0.5)*W*1.4;
  ctx.beginPath();ctx.ellipse(sx,-W*0.02,W*0.64,W*0.13,0,0,TAU);ctx.fill();ctx.restore();
  if(lit&&!away&&dk>0.05){
   const cg=ctx.createLinearGradient(0,-H*0.20,0,H*1.1);
   cg.addColorStop(0,"rgba(255,244,206,"+(0.24*dk).toFixed(3)+")");
   cg.addColorStop(1,"rgba(255,244,206,0)");
   ctx.fillStyle=cg;
   ctx.beginPath();
   ctx.moveTo(-W*0.44,-H*0.20);ctx.lineTo(W*0.44,-H*0.20);
   ctx.lineTo(W*1.5,H*1.1);ctx.lineTo(-W*1.5,H*1.1);ctx.closePath();ctx.fill();
  }
  const wheel=(cx,cyBot,ww,hh,st,side,clipY)=>{drawWheel(ctx,cx,cyBot,ww,hh,spin,dk,rim,st||0,side,clipY)};
  /* ===== بدن بيتلف مع الكاميرا: جنب حقيقي بدل إسقاط مسطح ===== */
  const ya=pr.yaw||0, sa=Math.sin(ya), ca=Math.cos(ya);
  const sAbs=Math.min(1,Math.abs(sa)), cAbs=Math.max(0.38,Math.abs(ca));
  const Lf=(car.kind==="bus"?2.85:(car.kind==="tuktuk"?2.00:2.15));
  const Lpx=W*Lf, sidePx=Lpx*sAbs, sgn=sa>=0?1:-1;
  const yawOn=sAbs>0.05;
  if(yawOn){
   ctx.save();
   ctx.translate(sgn*(-sidePx*0.5+W*cAbs*0.5),0);
   ctx.scale(sgn*sidePx/Lpx,1);
   ctx.transform(1,-0.045*sgn,0,1,0,0);
   const L=Lpx;
   const swheel=(cx,r)=>{
    ctx.fillStyle="#15171b";ctx.beginPath();ctx.arc(cx,-r,r,0,TAU);ctx.fill();
    ctx.strokeStyle="rgba(70,72,78,.55)";ctx.lineWidth=Math.max(1,r*0.10);ctx.stroke();
    ctx.fillStyle=rim;ctx.beginPath();ctx.arc(cx,-r,r*0.56,0,TAU);ctx.fill();
    ctx.fillStyle="rgba(30,32,36,.78)";ctx.beginPath();ctx.arc(cx,-r,r*0.34,0,TAU);ctx.fill();
    ctx.fillStyle="#6e747c";ctx.beginPath();ctx.arc(cx,-r,r*0.13,0,TAU);ctx.fill();
   };
   const sarch=(cx,r)=>{ctx.save();ctx.fillStyle="rgba(14,16,20,.75)";
    ctx.beginPath();ctx.ellipse(cx,-r*0.98,r*1.22,r*1.24,0,Math.PI,TAU);ctx.fill();ctx.restore()};
   /* هيكل الجنب — التوك توك بدنه واطي والجنب مفتوح */
   ctx.fillStyle=rgb(body);
   if(car.kind==="tuktuk")rr(ctx,0,-H*0.44,L,H*0.44,W*0.035);else rr(ctx,0,-H,L,H*0.98,W*0.035);
   ctx.fill();
   if(car.kind!=="tuktuk"){
    /* خط الكتف */
    ctx.fillStyle=rgba(mix(body,[255,255,255],0.34),0.22);
    rr(ctx,0,-H*0.665,L,H*0.020,0);ctx.fill();}
   /* تنورة غامقة + تراب تحت */
   ctx.fillStyle=rgba([0,0,0],0.15);rr(ctx,0,-H*0.15,L,H*0.15,0);ctx.fill();
   if(dk>0.12){const dg=ctx.createLinearGradient(0,-H*0.30,0,0);
    dg.addColorStop(0,"rgba(94,82,64,0)");dg.addColorStop(1,"rgba(94,82,64,"+(0.42*dk).toFixed(3)+")");
    ctx.fillStyle=dg;rr(ctx,0,-H*0.30,L,H*0.30,0);ctx.fill()}
   /* مفصلات الأبواب */
   if(dk>0.12&&car.kind!=="tuktuk"){
    ctx.strokeStyle=rgba([0,0,0],0.22*dk);ctx.lineWidth=Math.max(1,W*0.010);
    const dx=car.kind==="bus"?L*0.22:L*0.46;
    ctx.beginPath();ctx.moveTo(dx,-H*0.62);ctx.lineTo(dx,-H*0.06);ctx.stroke();
   }
   if(car.kind==="bus"){
    /* شبابيك طويلة + قوايم + باب قدام */
    const wy=-H*0.865, wh=H*0.30;
    ctx.fillStyle="rgba(24,30,38,.93)";rr(ctx,L*0.05,wy,L*0.90,wh,W*0.02);ctx.fill();
    if(dk>0.10){
     const s=wh*0.30;
     for(let k=0;k<5;k++){
      const cx=L*(0.13+0.175*k);
      ctx.fillStyle="rgba(20,26,34,.95)";ctx.beginPath();ctx.arc(cx,wy+wh*0.72,s,Math.PI,TAU);ctx.fill();
      ctx.fillStyle=SKIN;ctx.beginPath();ctx.arc(cx,wy+wh*0.60,s*0.86,0,TAU);ctx.fill();
      ctx.fillStyle=SHIRT;rr(ctx,cx-s*1.5,wy+wh*0.86,s*3.0,s*0.9,s*0.4);ctx.fill();
     }
    }
    ctx.fillStyle=rgba([230,238,246],0.16);rr(ctx,L*0.05,wy,L*0.90,wh,W*0.02);ctx.fill();
    ctx.strokeStyle=rgba([18,22,28],0.85);ctx.lineWidth=Math.max(1,W*0.014);
    for(let k=0;k<=5;k++){const px=L*(0.05+0.90*k/5);
     ctx.beginPath();ctx.moveTo(px,wy);ctx.lineTo(px,wy+wh);ctx.stroke()}
    /* الباب */
    ctx.fillStyle=rgba([22,28,36],0.90);rr(ctx,L*0.005,-H*0.90,L*0.075,H*0.86,W*0.02);ctx.fill();
    ctx.fillStyle=rgba([230,238,246],0.14);rr(ctx,L*0.012,-H*0.86,L*0.060,H*0.50,W*0.015);ctx.fill();
    /* شريط الدهان */
    ctx.fillStyle=rgba(mix(body,[255,255,255],0.55),0.75);
    rr(ctx,0,-H*0.50,L,H*0.045,0);ctx.fill();
    sarch(L*0.16,H*0.115);sarch(L*0.80,H*0.115);
    swheel(L*0.16,H*0.115);swheel(L*0.80,H*0.115);
    /* رف سقف جانبي */
    ctx.strokeStyle=rgba([52,56,62],0.8);ctx.lineWidth=Math.max(1,W*0.016);
    ctx.beginPath();ctx.moveTo(L*0.04,-H*1.055);ctx.lineTo(L*0.96,-H*1.055);ctx.stroke();
   }else if(car.kind==="tuktuk"){
    /* توك توك من الجنب: الصالون مفتوح على الآخر — قوايم رفيعة وسقف قماش بس */
    const roofY=-H*0.99, floorY=-H*0.44;
    /* ضلمة جوّه الصالون */
    const gI=ctx.createLinearGradient(0,roofY,0,floorY);
    gI.addColorStop(0,"rgba(10,12,16,.62)");gI.addColorStop(1,"rgba(26,22,18,.80)");
    ctx.fillStyle=gI;rr(ctx,L*0.04,roofY,L*0.92,floorY-roofY,0);ctx.fill();
    /* بنش + راكبين */
    ctx.fillStyle="rgba(78,62,48,.95)";rr(ctx,L*0.30,floorY-H*0.055,L*0.56,H*0.055,W*0.01);ctx.fill();
    if(dk>0.10){
     for(const kx of [0.44,0.70]){
      const cx=L*kx,s=H*0.115;
      ctx.fillStyle="rgba(16,18,22,.85)";ctx.beginPath();ctx.arc(cx,floorY-H*0.19,s*0.72,Math.PI,TAU);ctx.fill();
      ctx.fillStyle=SKIN;ctx.beginPath();ctx.arc(cx,floorY-H*0.205,s*0.60,0,TAU);ctx.fill();
      ctx.fillStyle=SHIRT;rr(ctx,cx-s*1.0,floorY-H*0.16,s*2.0,s*0.75,s*0.3);ctx.fill();
     }
    }
    /* القوايم الرفيعة */
    ctx.fillStyle=dark(body,.32);
    for(const px of [L*0.07,L*0.50,L*0.93]){rr(ctx,px,roofY-H*0.01,W*0.020,floorY-roofY+H*0.01,0);ctx.fill()}
    /* سقف القماش ببروز وحرف مايل */
    ctx.fillStyle=rgba(mix(body,[0,0,0],0.44),0.96);
    ctx.beginPath();ctx.moveTo(L*0.01,roofY-H*0.055);ctx.lineTo(L*0.99,roofY-H*0.055);
    ctx.lineTo(L*0.96,roofY);ctx.lineTo(L*0.04,roofY);ctx.closePath();ctx.fill();
    ctx.fillStyle="rgba(255,255,255,.12)";rr(ctx,L*0.03,roofY-H*0.055,L*0.94,H*0.011,0);ctx.fill();
    /* اللوحة المدهونة على البدن الواطي + ملصقات */
    const st2=["#c8402f","#2f6ab0","#2f8a52","#e0a020"][v%4];
    ctx.fillStyle=st2;rr(ctx,L*0.02,-H*0.34,L*0.94,H*0.20,0);ctx.fill();
    if(dk>0.12){
     ctx.fillStyle="rgba(255,255,255,.75)";rr(ctx,L*0.10,-H*0.30,L*0.16,H*0.045,W*0.008);ctx.fill();
     ctx.fillStyle="rgba(240,230,200,.9)";rr(ctx,L*0.34,-H*0.30,L*0.10,H*0.055,W*0.008);ctx.fill();
    }
    /* صندوق ورا */
    ctx.fillStyle=rgba(mix(body,[0,0,0],0.12),1);rr(ctx,L*0.88,-H*0.70,L*0.12,H*0.62,W*0.02);ctx.fill();
    sarch(L*0.14,H*0.135);sarch(L*0.78,H*0.135);
    swheel(L*0.14,H*0.135);swheel(L*0.78,H*0.135);
   }else{
    /* عربية: كابينة، شباكين، عمود، مراية، عجلتين */
    const roofY=-H*1.0;
    ctx.fillStyle=rgba(mix(body,[255,255,255],0.10),1);
    ctx.beginPath();ctx.moveTo(L*0.26,-H*0.60);ctx.lineTo(L*0.34,roofY);
    ctx.lineTo(L*0.72,roofY);ctx.lineTo(L*0.80,-H*0.60);ctx.closePath();ctx.fill();
    const wy=-H*0.90, wh=H*0.26;
    ctx.fillStyle="rgba(24,30,38,.92)";
    rr(ctx,L*0.345,wy,L*0.155,wh,W*0.012);ctx.fill();
    rr(ctx,L*0.525,wy,L*0.175,wh,W*0.012);ctx.fill();
    if(dk>0.10){
     const s=wh*0.32;
     ctx.fillStyle=SKIN;ctx.beginPath();ctx.arc(L*0.425,wy+wh*0.52,s,0,TAU);ctx.fill();
     ctx.fillStyle=SHIRT;rr(ctx,L*0.425-s*1.4,wy+wh*0.78,s*2.8,s*0.9,s*0.4);ctx.fill();
    }
    ctx.fillStyle=rgba([230,238,246],0.15);
    rr(ctx,L*0.345,wy,L*0.155,wh,W*0.012);ctx.fill();
    rr(ctx,L*0.525,wy,L*0.175,wh,W*0.012);ctx.fill();
    /* مقبض الباب */
    if(dk>0.15){ctx.fillStyle=rgba([40,44,50],0.8);rr(ctx,L*0.50,-H*0.56,L*0.05,H*0.035,W*0.01);ctx.fill()}
    /* مراية */
    if(dk>0.15){ctx.fillStyle=dark(body,.35);rr(ctx,L*0.30,-H*0.70,W*0.035,H*0.075,W*0.01);ctx.fill()}
    sarch(L*0.20,H*0.145);sarch(L*0.76,H*0.145);
    swheel(L*0.20,H*0.145);swheel(L*0.76,H*0.145);
   }
   ctx.fillStyle="rgba(0,0,0,"+(0.10+0.10*sAbs).toFixed(3)+")";
   rr(ctx,0,-H,L,H*0.98,W*0.035);ctx.fill();
   ctx.restore();
  }
  ctx.save();
  if(yawOn){ctx.translate(-sgn*sidePx*0.5,0);ctx.scale(cAbs,1)}

  if(car.kind==="bus"){
   /* ---- أتوبيس ---- */
   ctx.fillStyle=rgb(body);rr(ctx,-W*0.5,-H,W,H*0.98,W*0.04);ctx.fill();
   if(dk>0.08){
    ctx.fillStyle=rgba(mix(body,[255,255,255],0.35),0.26*dk);
    rr(ctx,-W*0.5,-H*0.70,W,H*0.028,0);ctx.fill();
    ctx.strokeStyle=rgba([0,0,0],0.20*dk);ctx.lineWidth=Math.max(1,W*0.012);
    for(const fx of [-W*0.26,W*0.10]){ctx.beginPath();ctx.moveTo(fx,-H*0.68);ctx.lineTo(fx,-H*0.20);ctx.stroke()}
   }
   if(away){
    const wX=-W*0.40,wY=-H*0.90,wW=W*0.80,wH=H*0.32;
    glassPanel(ctx,()=>{rr(ctx,wX,wY,wW,wH,W*0.02)},{x0:wX,y0:wY,x1:wX+wW,y1:wY+wH},sky,()=>{
      const s=wH*0.17;
      for(let row=0;row<2;row++)for(let k=0;k<3;k++)
       occupant(ctx,wX+wW*(0.22+0.28*k),wY+wH*(0.36+0.40*row),s,SKIN,SHIRT,k===1);
    });
    ctx.fillStyle=dark(body,.42);rr(ctx,-W*0.5,-H*0.46,W,H*0.20,W*0.02);ctx.fill();
    ctx.fillStyle=lit?"#ff5a4a":"#c8402f";
    rr(ctx,-W*0.46,-H*0.32,W*0.14,H*0.10,W*0.02);ctx.fill();
    rr(ctx,W*0.32,-H*0.32,W*0.14,H*0.10,W*0.02);ctx.fill();
    if(dk>0.12){
     ctx.fillStyle="rgba(238,238,226,.9)";rr(ctx,-W*0.13,-H*0.19,W*0.26,H*0.075,W*0.015);ctx.fill();
     ctx.fillStyle="#20242a";ctx.font="bold "+(W*0.085).toFixed(1)+"px system-ui,sans-serif";
     ctx.textAlign="center";ctx.textBaseline="middle";ctx.fillText("٧٤٢١",0,-H*0.152);
     ctx.strokeStyle=rgba([60,64,70],0.75);ctx.lineWidth=Math.max(1,W*0.014);
     ctx.beginPath();ctx.moveTo(-W*0.42,-H*1.02);ctx.lineTo(W*0.42,-H*1.02);ctx.stroke();
     for(const px of [-W*0.30,0,W*0.30]){ctx.beginPath();ctx.moveTo(px,-H*1.02);ctx.lineTo(px,-H*1.07);ctx.stroke()}
    }
   }else{
    ctx.fillStyle=dark(body,.35);rr(ctx,-W*0.46,-H*1.02,W*0.92,H*0.19,W*0.02);ctx.fill();
    ctx.fillStyle=lit?"#ffe9a8":"#f4f2e2";
    rr(ctx,-W*0.36,-H*0.985,W*0.72,H*0.115,W*0.012);ctx.fill();
    const bW0=W*0.72;
    if(bW0>26){
     const bW=W*0.72, fsz=Math.min(H*0.11,W*0.20);
     ctx.fillStyle="#1c2026";ctx.font="bold "+fsz.toFixed(1)+"px system-ui,sans-serif";
     ctx.textAlign="center";ctx.textBaseline="middle";
     const txt=car.route||"الجيزة - الهرم";
     const mw=ctx.measureText(txt).width;
     ctx.save();
     if(mw>bW*0.92){ctx.translate(0,-H*0.925);ctx.scale((bW*0.92)/mw,1);ctx.translate(0,H*0.925)}
     ctx.fillText(txt,0,-H*0.925);
     ctx.restore();
    }
    /* حمالة سقف */
    ctx.strokeStyle=rgba([52,56,62],0.85);ctx.lineWidth=Math.max(1,W*0.018);
    ctx.beginPath();ctx.moveTo(-W*0.40,-H*1.06);ctx.lineTo(W*0.40,-H*1.06);ctx.stroke();
    for(const px of [-W*0.32,0,W*0.32]){
     ctx.beginPath();ctx.moveTo(px,-H*1.06);ctx.lineTo(px,-H*1.11);ctx.stroke();
     ctx.beginPath();ctx.moveTo(px,-H*1.11);ctx.lineTo(px+W*0.06,-H*1.11);ctx.stroke();
    }
    const wX=-W*0.44,wY=-H*0.84,wW=W*0.88,wH=H*0.38;
    glassPanel(ctx,()=>{rr(ctx,wX,wY,wW,wH,W*0.02)},{x0:wX,y0:wY,x1:wX+wW,y1:wY+wH},sky,()=>{
      const s=wH*0.16;
      occupant(ctx,wX+wW*0.78,wY+wH*0.42,s,SKIN,SHIRT,false,[wX+wW*0.62,wX+wW*0.94]);
      occupant(ctx,wX+wW*0.22,wY+wH*0.54,s*0.9,["#8d5a3a","#c98f63"][v%2],SHIRT,false);
    });
    ctx.fillStyle=dark(body,.45);rr(ctx,-W*0.5,-H*0.32,W,H*0.32,W*0.02);ctx.fill();
    ctx.fillStyle=lit?"#fff6d2":"#e8e6d8";
    rr(ctx,-W*0.40,-H*0.27,W*0.16,H*0.09,W*0.02);ctx.fill();
    rr(ctx,W*0.24,-H*0.27,W*0.16,H*0.09,W*0.02);ctx.fill();
    if(dk>0.12){
     ctx.fillStyle="rgba(238,238,226,.9)";rr(ctx,-W*0.13,-H*0.22,W*0.26,H*0.07,W*0.015);ctx.fill();
     ctx.fillStyle="#20242a";ctx.font="bold "+(W*0.075).toFixed(1)+"px system-ui,sans-serif";
     ctx.textAlign="center";ctx.textBaseline="middle";ctx.fillText("٥١٨",0,-H*0.185);
    }
   }
   if(dk>0.05){dirt(-H*0.30,0,0.40);rr(ctx,-W*0.5,-H*0.30,W,H*0.30,W*0.02);ctx.fill()}
   arch(ctx,-W*0.34,-W*0.04,W*0.15,W*0.20,0.5);arch(ctx,W*0.34,-W*0.04,W*0.15,W*0.20,0.5);
   wheel(-W*0.34,0,W*0.13,W*0.34,0,-1,-W*0.13);wheel(W*0.34,0,W*0.13,W*0.34,0,1,-W*0.13);
  }else if(car.kind==="tuktuk"){
   /* ---- توك توك بجاج: عجلة قدام، اتنين ورا، صالون ضيق مفتوح، مظلة على عواميد ---- */
   const stripe=["#c8402f","#2f6ab0","#2f8a52","#e0a020"][v%4];
   const lowY=-W*0.30;
   if(away){
    /* بدن ضيق بكتف مايل وسقف مدور */
    ctx.fillStyle=rgb(body);
    ctx.beginPath();
    ctx.moveTo(-W*0.38,lowY);
    ctx.lineTo(-W*0.40,-H*0.60);
    ctx.quadraticCurveTo(-W*0.40,-H*0.88,-W*0.30,-H*0.88);
    ctx.lineTo(W*0.30,-H*0.88);
    ctx.quadraticCurveTo(W*0.40,-H*0.88,W*0.40,-H*0.60);
    ctx.lineTo(W*0.38,lowY);
    ctx.closePath();ctx.fill();
    /* الصالون المفتوح: فتحة كبيرة مدورة، بنش وراكبين */
    const wX=-W*0.31,wY=-H*0.82,wW=W*0.62,wH=H*0.38;
    ctx.fillStyle="rgba(20,22,28,.94)";rr(ctx,wX,wY,wW,wH,W*0.07);ctx.fill();
    ctx.save();ctx.beginPath();rr(ctx,wX,wY,wW,wH,W*0.07);ctx.clip();
    /* مسند البنش */
    ctx.fillStyle="rgba(72,60,48,.95)";rr(ctx,wX,wY+wH*0.66,wW,wH*0.14,0);ctx.fill();
    const s2=wH*0.175;
    occupant(ctx,wX+wW*0.31,wY+wH*0.42,s2,["#8d5a3a","#a9714c"][v%2],SHIRT,false);
    occupant(ctx,wX+wW*0.69,wY+wH*0.44,s2*0.95,["#a9714c","#c98f63"][v%2],["#2f3a44","#8a5a4a"][v%2],false);
    ctx.restore();
    /* ستارة فينيل ملفوفة على جنب الفتحة */
    if(dk>0.25){
     ctx.fillStyle=rgba(mix(hexToRgb(stripe),[0,0,0],0.15),0.9);
     rr(ctx,-W*0.38,-H*0.80,W*0.06,H*0.34,W*0.025);ctx.fill();
     rr(ctx,W*0.32,-H*0.80,W*0.06,H*0.34,W*0.025);ctx.fill();
    }
    /* عواميد الصالون */
    ctx.fillStyle=dark(body,.45);
    rr(ctx,-W*0.34,-H*0.84,W*0.045,H*0.52,W*0.01);ctx.fill();
    rr(ctx,W*0.295,-H*0.84,W*0.045,H*0.52,W*0.01);ctx.fill();
    /* المظلة فوق ببروز */
    ctx.fillStyle=lighten(body,.20);
    ctx.beginPath();rr(ctx,-W*0.46,-H*0.95,W*0.92,H*0.11,W*0.045);ctx.fill();
    ctx.fillStyle=dark(body,.25);
    rr(ctx,-W*0.46,-H*0.95,W*0.92,H*0.03,W*0.014);ctx.fill();
    /* شنطة مزوّقة + استيكرات */
    ctx.fillStyle=rgb(hexToRgb(stripe));rr(ctx,-W*0.37,-H*0.40,W*0.74,H*0.13,W*0.02);ctx.fill();
    if(dk>0.2){
     ctx.fillStyle="rgba(255,240,180,.9)";
     for(let k=0;k<3;k++){ctx.beginPath();ctx.arc(-W*0.20+k*W*0.20,-H*0.335,W*0.038,0,TAU);ctx.fill()}
    }
    ctx.fillStyle=dark(body,.42);rr(ctx,-W*0.37,-H*0.27,W*0.74,H*0.16,W*0.02);ctx.fill();
    /* لمبات وشفاطة وشكمان */
    ctx.fillStyle=lit?"#ff6a55":"#c8402f";
    rr(ctx,-W*0.34,-H*0.24,W*0.09,H*0.08,W*0.02);ctx.fill();
    rr(ctx,W*0.25,-H*0.24,W*0.09,H*0.08,W*0.02);ctx.fill();
    if(blink){ctx.fillStyle="#ffb020";rr(ctx,W*0.34,-H*0.235,W*0.07,H*0.07,W*0.01);ctx.fill()}
    if(dk>0.12){
     ctx.fillStyle="rgba(238,238,226,.92)";rr(ctx,-W*0.11,-H*0.185,W*0.22,H*0.075,W*0.02);ctx.fill();
     ctx.fillStyle="#20242a";ctx.font="bold "+(W*0.07).toFixed(1)+"px system-ui,sans-serif";
     ctx.textAlign="center";ctx.textBaseline="middle";ctx.fillText("٣٩٨٧",0,-H*0.148);
     /* مراية على عمود */
     ctx.strokeStyle=dark(body,.3);ctx.lineWidth=Math.max(1,W*0.022);
     ctx.beginPath();ctx.moveTo(-W*0.40,-H*0.72);ctx.lineTo(-W*0.56,-H*0.78);ctx.stroke();
     ctx.fillStyle="rgba(200,214,228,.8)";rr(ctx,-W*0.62,-H*0.82,W*0.09,H*0.075,W*0.01);ctx.fill();
    }
    ctx.fillStyle=rgb(mix([92,94,100],hazeCol,fog));rr(ctx,W*0.26,-W*0.14,W*0.09,W*0.10,W*0.02);ctx.fill();
    if(dk>0.05){dirt(lowY,0,0.45);rr(ctx,-W*0.36,lowY,W*0.72,-lowY,W*0.02);ctx.fill()}
    /* العجل الورا مدسوس تحت البدن */
    wheel(-W*0.24,0,W*0.11,W*0.30,0,-1,-W*0.13);wheel(W*0.24,0,W*0.11,W*0.30,0,1,-W*0.13);
   }else{
    /* توك توك من قدام: عجلة واحدة وسواق تحت المظلة */
    ctx.fillStyle=rgb(body);
    ctx.beginPath();
    ctx.moveTo(-W*0.30,lowY);ctx.lineTo(-W*0.36,-H*0.62);
    ctx.lineTo(-W*0.30,-H*0.86);ctx.lineTo(W*0.30,-H*0.86);
    ctx.lineTo(W*0.36,-H*0.62);ctx.lineTo(W*0.30,lowY);
    ctx.closePath();ctx.fill();
    /* المظلة */
    ctx.fillStyle=lighten(body,.20);
    rr(ctx,-W*0.46,-H*0.95,W*0.92,H*0.11,W*0.045);ctx.fill();
    ctx.fillStyle=dark(body,.25);rr(ctx,-W*0.46,-H*0.95,W*0.92,H*0.03,W*0.014);ctx.fill();
    ctx.fillStyle=dark(body,.45);
    rr(ctx,-W*0.34,-H*0.84,W*0.045,H*0.52,W*0.01);ctx.fill();
    rr(ctx,W*0.295,-H*0.84,W*0.045,H*0.52,W*0.01);ctx.fill();
    const wX=-W*0.28,wY=-H*0.80,wW=W*0.56,wH=H*0.26;
    glassPanel(ctx,()=>{rr(ctx,wX,wY,wW,wH,W*0.02)},{x0:wX,y0:wY,x1:wX+wW,y1:wY+wH},sky,()=>{
      const s3=wH*0.30;
      occupant(ctx,wX+wW*0.50,wY+wH*0.50,s3,SKIN,SHIRT,true,[wX+wW*0.24,wX+wW*0.76]);
    });
    ctx.fillStyle=rgb(hexToRgb(stripe));rr(ctx,-W*0.34,-H*0.50,W*0.68,H*0.10,W*0.02);ctx.fill();
    ctx.fillStyle=dark(body,.42);rr(ctx,-W*0.30,-H*0.36,W*0.60,H*0.22,W*0.025);ctx.fill();
    ctx.fillStyle=lit?"#fff6d2":"#e8e6d8";
    ctx.beginPath();ctx.arc(0,-H*0.30,W*0.06,0,TAU);ctx.fill();
    if(blink){ctx.fillStyle="#ffb020";ctx.beginPath();ctx.arc(W*0.28,-H*0.42,W*0.05,0,TAU);ctx.fill()}
    if(dk>0.12){
     ctx.fillStyle="rgba(238,238,226,.92)";rr(ctx,-W*0.11,-H*0.20,W*0.22,H*0.07,W*0.02);ctx.fill();
     ctx.fillStyle="#20242a";ctx.font="bold "+(W*0.068).toFixed(1)+"px system-ui,sans-serif";
     ctx.textAlign="center";ctx.textBaseline="middle";ctx.fillText("٣٩٨٧",0,-H*0.165);
    }
    ctx.strokeStyle=dark(body,.3);ctx.lineWidth=Math.max(1,W*0.022);
    for(const sgn of [-1,1]){
     ctx.beginPath();ctx.moveTo(sgn*W*0.34,-H*0.74);ctx.lineTo(sgn*W*0.52,-H*0.80);ctx.stroke();
     ctx.fillStyle="rgba(200,214,228,.8)";
     rr(ctx,sgn*W*0.52-(sgn>0?0:W*0.09),-H*0.84,W*0.09,H*0.07,W*0.01);ctx.fill();
    }
    if(dk>0.05){dirt(lowY,0,0.42);rr(ctx,-W*0.30,lowY,W*0.60,-lowY,W*0.02);ctx.fill()}
    wheel(0,0,W*0.12,W*0.30,steer,0);
   }
  }else{
   /* ---- عربية ملاكي / تاكسي ---- */
   const taxi=car.kind==="taxi";
   const lowY=-W*0.30;
   /* بدن منحني: قاعدة عريضة، كتف مايل، خط كتف */
   ctx.fillStyle=rgb(body);
   ctx.beginPath();
   ctx.moveTo(-W*0.50,lowY);
   ctx.quadraticCurveTo(-W*0.53,-H*0.40,-W*0.48,-H*0.66);
   ctx.quadraticCurveTo(-W*0.46,-H*0.80,-W*0.38,-H*0.83);
   ctx.lineTo(W*0.38,-H*0.83);
   ctx.quadraticCurveTo(W*0.46,-H*0.80,W*0.48,-H*0.66);
   ctx.quadraticCurveTo(W*0.53,-H*0.40,W*0.50,lowY);
   ctx.closePath();ctx.fill();
   /* كابينة بزجاج مايل */
   ctx.fillStyle=lighten(body,.05);
   ctx.beginPath();
   ctx.moveTo(-W*0.43,-H*0.79);ctx.quadraticCurveTo(-W*0.39,-H*1.03,-W*0.29,-H*1.05);
   ctx.lineTo(W*0.29,-H*1.05);ctx.quadraticCurveTo(W*0.39,-H*1.03,W*0.43,-H*0.79);
   ctx.closePath();ctx.fill();
   if(dk>0.08){
    ctx.strokeStyle=rgba([255,255,255],0.22*dk);ctx.lineWidth=Math.max(1,W*0.016);
    ctx.beginPath();ctx.moveTo(-W*0.47,-H*0.54);ctx.quadraticCurveTo(0,-H*0.50,W*0.47,-H*0.54);ctx.stroke();
    ctx.strokeStyle=rgba([0,0,0],0.22*dk);ctx.lineWidth=Math.max(1,W*0.012);
    for(const fx of [-W*0.35,W*0.35]){
     ctx.beginPath();ctx.moveTo(fx,-H*0.76);ctx.lineTo(fx,-H*0.16);ctx.stroke();
    }
    ctx.fillStyle=rgba([30,32,36],0.75);
    rr(ctx,-W*0.27,-H*0.58,W*0.10,H*0.035,W*0.01);ctx.fill();
    rr(ctx,W*0.17,-H*0.58,W*0.10,H*0.035,W*0.01);ctx.fill();
   }
   if(away){
    const wX=-W*0.35,wY=-H*0.98,wW=W*0.70,wH=H*0.18;
    glassPanel(ctx,()=>{ctx.moveTo(-W*0.37,-H*0.80);ctx.quadraticCurveTo(-W*0.34,-H*0.97,-W*0.26,-H*0.99);ctx.lineTo(W*0.26,-H*0.99);ctx.quadraticCurveTo(W*0.34,-H*0.97,W*0.37,-H*0.80);ctx.closePath()},
     {x0:wX,y0:wY,x1:wX+wW,y1:wY+wH},sky,()=>{
      const s=wH*0.60;
      occupant(ctx,-W*0.16,-H*0.855,s,SKIN,SHIRT,v===1);
      occupant(ctx,W*0.16,-H*0.855,s*0.9,["#8d5a3a","#c98f63"][v%2],["#2f3a44","#b06a5a"][v%2],false);
     });
    ctx.fillStyle=dark(body,.42);rr(ctx,-W*0.49,-H*0.28,W*0.98,H*0.16,W*0.03);ctx.fill();
    ctx.fillStyle=lit?"#ff5747":"#c33a2c";
    rr(ctx,-W*0.46,-H*0.42,W*0.16,H*0.11,W*0.025);ctx.fill();
    rr(ctx,W*0.30,-H*0.42,W*0.16,H*0.11,W*0.025);ctx.fill();
    if(blink){ctx.fillStyle="#ffb020";rr(ctx,W*0.45,-H*0.46,W*0.08,H*0.08,W*0.02);ctx.fill()}
    if(dk>0.12){
     ctx.fillStyle="rgba(238,238,228,.92)";rr(ctx,-W*0.12,-H*0.245,W*0.24,H*0.10,W*0.02);ctx.fill();
     ctx.fillStyle="#20242a";ctx.font="bold "+(W*0.075).toFixed(1)+"px system-ui,sans-serif";
     ctx.textAlign="center";ctx.textBaseline="middle";ctx.fillText("٧٤٢١",0,-H*0.196);
     ctx.fillStyle="rgba(40,38,34,.8)";
     rr(ctx,-W*0.55,-W*0.26,W*0.10,W*0.13,W*0.02);ctx.fill();
     rr(ctx,W*0.45,-W*0.26,W*0.10,W*0.13,W*0.02);ctx.fill();
    }
    if(lit){
     const gg=ctx.createRadialGradient(0,-H*0.32,W*0.05,0,-H*0.32,W*1.1);
     gg.addColorStop(0,"rgba(255,90,70,.35)");gg.addColorStop(1,"rgba(255,90,70,0)");
     ctx.fillStyle=gg;ctx.beginPath();ctx.arc(0,-H*0.32,W*1.1,0,TAU);ctx.fill();
    }
   }else{
    const wX=-W*0.33,wY=-H*1.00,wW=W*0.66,wH=H*0.20;
    glassPanel(ctx,()=>{ctx.moveTo(-W*0.38,-H*0.80);ctx.quadraticCurveTo(-W*0.34,-H*0.98,-W*0.26,-H*1.00);ctx.lineTo(W*0.26,-H*1.00);ctx.quadraticCurveTo(W*0.34,-H*0.98,W*0.38,-H*0.80);ctx.closePath()},
     {x0:wX,y0:wY,x1:wX+wW,y1:wY+wH},sky,()=>{
      const s=wH*0.58;
      occupant(ctx,W*0.17,-H*0.885,s,SKIN,SHIRT,v===1,[W*0.03,W*0.31]);
      occupant(ctx,-W*0.17,-H*0.885,s*0.9,["#8d5a3a","#c98f63"][v%2],["#2f3a44","#b06a5a"][v%2],false);
     });
    ctx.fillStyle=dark(body,.14);rr(ctx,-W*0.48,-H*0.34,W*0.96,H*0.30,W*0.03);ctx.fill();
    ctx.fillStyle=dark(body,.50);rr(ctx,-W*0.26,-H*0.26,W*0.52,H*0.12,W*0.02);ctx.fill();
    if(dk>0.12){
     ctx.strokeStyle=rgba([0,0,0],0.25*dk);ctx.lineWidth=Math.max(1,W*0.012);
     ctx.beginPath();ctx.moveTo(-W*0.45,-H*0.62);ctx.lineTo(W*0.45,-H*0.62);ctx.stroke();
     for(let k=-2;k<=2;k++){ctx.beginPath();ctx.moveTo(k*W*0.09,-H*0.26);ctx.lineTo(k*W*0.09,-H*0.14);ctx.stroke()}
    }
    ctx.fillStyle=lit?"#fff6d2":"#e8e6d8";
    rr(ctx,-W*0.46,-H*0.44,W*0.16,H*0.12,W*0.03);ctx.fill();
    rr(ctx,W*0.30,-H*0.44,W*0.16,H*0.12,W*0.03);ctx.fill();
    if(blink){ctx.fillStyle="#ffb020";rr(ctx,W*0.46,-H*0.48,W*0.08,H*0.08,W*0.02);ctx.fill()}
    if(dk>0.12){
     ctx.fillStyle="rgba(238,238,228,.92)";rr(ctx,-W*0.12,-H*0.185,W*0.24,H*0.08,W*0.02);ctx.fill();
     ctx.fillStyle="#20242a";ctx.font="bold "+(W*0.07).toFixed(1)+"px system-ui,sans-serif";
     ctx.textAlign="center";ctx.textBaseline="middle";ctx.fillText("٧٤٢١",0,-H*0.148);
     ctx.strokeStyle=dark(body,.35);ctx.lineWidth=Math.max(1,W*0.02);
     for(const sgn of [-1,1]){
      ctx.beginPath();ctx.moveTo(sgn*W*0.44,-H*0.78);ctx.lineTo(sgn*W*0.60,-H*0.82);ctx.stroke();
      ctx.fillStyle="rgba(198,212,226,.85)";rr(ctx,sgn*W*0.60-(sgn>0?0:W*0.10),-H*0.86,W*0.10,H*0.07,W*0.01);ctx.fill();
     }
    }
    if(lit){
     const gg=ctx.createRadialGradient(0,-H*0.36,W*0.1,0,-H*0.36,W*2.0);
     gg.addColorStop(0,"rgba(255,246,210,.45)");gg.addColorStop(1,"rgba(255,246,210,0)");
     ctx.fillStyle=gg;ctx.beginPath();ctx.arc(0,-H*0.36,W*2.0,0,TAU);ctx.fill();
    }
   }
   if(dk>0.05){dirt(lowY,-W*0.02,0.40);rr(ctx,-W*0.50,lowY,W,-lowY,W*0.03);ctx.fill()}
   arch(ctx,-W*0.37,-W*0.04,W*0.15,W*0.21,0.45);arch(ctx,W*0.37,-W*0.04,W*0.15,W*0.21,0.45);
   wheel(-W*0.37,0,W*0.12,W*0.34,0,-1,-W*0.16);wheel(W*0.37,0,W*0.12,W*0.34,steer,1,-W*0.16);
   if(taxi){
    ctx.fillStyle="#f4f2e2";rr(ctx,-W*0.13,-H*1.18,W*0.26,H*0.09,W*0.015);ctx.fill();
    if(dk>0.3){
     ctx.fillStyle="#c8402f";ctx.font="bold "+(H*0.085).toFixed(1)+"px system-ui,sans-serif";
     ctx.textAlign="center";ctx.textBaseline="middle";ctx.fillText("تاكسي",0,-H*1.140);
    }
   }
  }
  ctx.restore();
  ctx.restore();
}

/* ---------------- مشاة ---------------- */
function pedestrian(p,i,t,dirK,dens,far){
  const r=rnd(9001+i*613);
  const side=(i%2===0)?1:-1;
  const away=(i%3===0)?true:((i%3===2)?false:(Math.cos(dirK)>=0));
  const sp=1.05+r()*0.55;
  const lane=1.10+r()*0.45;
  const cross=i===900||(r()<cl(n(p.pedCross,.35)+n(p.chaos,0)*0.4,0,1)&&!+p.accident);
  const skin=["#c98f63","#8d5a3a","#e0b48c","#a9714c"][i%4];
  const shirt=["#e8e4dc","#4a6a8a","#8a5a4a","#2f3a44","#6a7a4a","#b06a5a"][i%6];
  const pants=["#2f3a48","#4a3a30","#5a6270","#22262c"][i%4];
  const h=0.92+r()*0.20, ph=r()*TAU, walks=sp*(0.85+r()*0.4);
  const cz=i===900?26:(CROSS_Z[i%CROSS_Z.length]+(((i/CROSS_Z.length)|0)%5-2)*1.15);
  const r0=r();
  let z,xf,tri=0,dirn=1,fallK=0;
  if(cross){
   z=cz;
   const sim=SIM.ped.get(i);
   if(sim){tri=sim.u;dirn=sim.dirn;fallK=sim.fall||0}
   else{const u=((t*0.10*(0.8+r0*0.5)+r0)%1);tri=u<0.5?u*2:(1-u)*2;dirn=(tri<0.5)?1:-1}
   xf=(side>0?1.15:-1.15)*(1-2*tri);
   if(i===900&&sim){z=sim.z;if(sim.latOv!=null)xf=sim.latOv/4}
  }else{
   const span=Math.max(6,far-8);
   const spacing=5.2/dens;
   const base=6+i*spacing*0.7+r()*spacing*0.5;
   const u=((base+(away?1:-1)*sp*t)%span+span)%span;
   z=6+u;
   xf=side*lane;
  }
  return {z,xf,away,walks,ph,h,skin,shirt,pants,cross,side,cz,sp,tri,dirn,fall:fallK};
}
function drawPed(ctx,ped,pr,sky,t,q,proj){
  const U=pr.halfW/4;
  const k=ped.h*1.10;
  const nearA=cl((1.02-pr.q)/0.10,0,1);
  if(nearA<=0.02||U*1.72*k<1.1)return;
  const lat=ped.xf*4, z=ped.z, head=ped.head||0;
  const haze=cl((1-pr.q)*1.2,0,1)*0.55;
  const hazeCol=mix(sky.bot,[240,244,250],.6);
  const skin=mix(hexToRgb(ped.skin),hazeCol,haze);
  const shirt=mix(hexToRgb(ped.shirt),hazeCol,haze);
  const pants=mix(hexToRgb(ped.pants),hazeCol,haze);
  const hair=mix([ [30,26,22],[58,40,28],[22,20,20],[84,60,38] ][ped.hairI|0 || (Math.floor(ped.ph*7)%4)],hazeCol,haze*0.7);
  const shoeC=mix([28,26,26],hazeCol,haze);
  const ch=Math.cos(head), sh=Math.sin(head);
  const P3=(u,y,w)=>{
    if(th){const w2=w*Math.cos(th)+y*Math.sin(th),y2=Math.max(0.03,y*Math.cos(th)-w*Math.sin(th));w=w2;y=y2}
    const dz=-u*sh+w*ch, dl=u*ch+w*sh;
    const pp=proj(z+dz); const sc=pp.halfW/4;
    return {x:pp.xc+(lat+dl)*sc, y:pp.y-y*sc, s:sc, d:dz};
  };
  const spd=ped.spd||0, amp=cl(spd/1.3,0,1)*0.62;
  const ph=ped.ph+t*ped.walks*2.0;
  const bob=Math.abs(Math.cos(ph))*0.024*cl(spd/1.2,0,1);
  const lean=0.05+0.05*cl(spd/1.4,0,1);
  const th=(ped.fall||0)*Math.PI/2*0.97;
  const lit=(c,a)=>mix(c,[0,0,0],a);
  ctx.save();ctx.globalAlpha=nearA;
  const g0=P3(0,0.01,0);
  ctx.save();ctx.globalAlpha=.22*(0.4+0.6*sky.light);ctx.fillStyle="#000";
  ctx.beginPath();ctx.ellipse(g0.x,g0.y,Math.max(1,0.34*k*g0.s),Math.max(1,0.06*k*g0.s),0,0,TAU);ctx.fill();ctx.restore();
  if(U*1.72*k<Math.max(1,(ctx.canvas&&ctx.canvas.height||1080)/1080)*58){
   const hip=P3(0,0.90,0), top=P3(0,1.64,0), shd=P3(0,1.42,0), ft=P3(0,0.06,0);
   ctx.strokeStyle=rgb(pants);ctx.lineWidth=Math.max(1,0.21*k*hip.s);ctx.lineCap="round";
   ctx.beginPath();ctx.moveTo(hip.x,hip.y);ctx.lineTo(ft.x,ft.y);ctx.stroke();
   ctx.strokeStyle=rgb(shirt);ctx.lineWidth=Math.max(1,0.33*k*shd.s);
   ctx.beginPath();ctx.moveTo(shd.x,shd.y);ctx.lineTo(hip.x,hip.y);ctx.stroke();
   ctx.fillStyle=rgb(skin);ctx.beginPath();ctx.arc(top.x,top.y,Math.max(1,0.12*k*top.s),0,TAU);ctx.fill();
   ctx.restore();return;
  }
  const parts=[];
  const seg=(A,B,wd,col,cap)=>{parts.push({d:(A.d+B.d)/2,f:()=>{
    ctx.strokeStyle=rgb(col);ctx.lineWidth=Math.max(1,wd*((A.s+B.s)/2));ctx.lineCap=cap||"round";
    ctx.beginPath();ctx.moveTo(A.x,A.y);ctx.lineTo(B.x,B.y);ctx.stroke();}})};
  const sleeveLong=(ped.ph*13|0)%3!==0;
  for(const sg of [-1,1]){
    const q1=ph+(sg>0?0:Math.PI);
    const a1=amp*Math.sin(q1);
    const flex=0.10+0.85*Math.max(0,Math.sin(q1+0.95));
    const y0=0.90-bob;
    const HIP=P3(0.092*sg*k,y0,0);
    const KN=P3(0.092*sg*k,y0-0.44*Math.cos(a1),0.44*Math.sin(a1));
    const ay=y0-0.44*Math.cos(a1)-0.42*Math.cos(a1-flex), aw=0.44*Math.sin(a1)+0.42*Math.sin(a1-flex);
    const AN=P3(0.092*sg*k,ay,aw);
    const TOE=P3(0.092*sg*k,Math.max(0.025,ay-0.06),aw+0.17);
    seg(HIP,KN,0.128*k,pants);seg(KN,AN,0.098*k,pants);
    seg(AN,TOE,0.085*k,shoeC);
    const a2=-0.50*amp*Math.sin(q1);
    const SHO=P3(0.190*sg*k,1.38-bob,lean*0.5);
    const EL=P3(0.200*sg*k,1.38-bob-0.29*Math.cos(a2),lean*0.5+0.29*Math.sin(a2));
    const hw=lean*0.5+0.29*Math.sin(a2)+0.27*Math.sin(a2+0.45+0.3*Math.max(0,-Math.sin(q1)));
    const HD=P3(0.205*sg*k,1.38-bob-0.29*Math.cos(a2)-0.27*Math.cos(a2+0.45),hw);
    const sleeve=sleeveLong?lit(shirt,.10):skin;
    seg(SHO,EL,0.108*k,lit(shirt,.10));seg(EL,HD,0.088*k,sleeve);
    parts.push({d:HD.d,f:()=>{ctx.fillStyle=rgb(skin);ctx.beginPath();ctx.arc(HD.x,HD.y,Math.max(1,0.052*k*HD.s),0,TAU);ctx.fill();}});
  }
  /* الجذع */
  const tp=[];
  for(const su of [-1,1])for(const sw2 of [-1,1]){
   tp.push(P3(su*0.205*k,1.36-bob,lean*0.5+sw2*0.095));
   tp.push(P3(su*0.115*k,1.46-bob,lean*0.5+sw2*0.085));
   tp.push(P3(su*0.150*k,0.86-bob,sw2*0.085));
  }
  const hull=(pts)=>{pts=pts.slice().sort((p1,p2)=>p1.x-p2.x||p1.y-p2.y);
   const cr=(o,a2,b2)=>(a2.x-o.x)*(b2.y-o.y)-(a2.y-o.y)*(b2.x-o.x);
   const lo=[];for(const p1 of pts){while(lo.length>=2&&cr(lo[lo.length-2],lo[lo.length-1],p1)<=0)lo.pop();lo.push(p1)}
   const up=[];for(let i=pts.length-1;i>=0;i--){const p1=pts[i];while(up.length>=2&&cr(up[up.length-2],up[up.length-1],p1)<=0)up.pop();up.push(p1)}
   lo.pop();up.pop();return lo.concat(up)};
  const hl=hull(tp);
  const tdepth=tp.reduce((m2,p1)=>m2+p1.d,0)/tp.length;
  const front=-ch, side=sh;          /* front>0: وشه للكاميرا */
  parts.push({d:tdepth,f:()=>{
    const gx0=Math.min(...hl.map(p1=>p1.x)),gx1=Math.max(...hl.map(p1=>p1.x));
    const gy0=Math.min(...hl.map(p1=>p1.y)),gy1=Math.max(...hl.map(p1=>p1.y));
    const gr=ctx.createLinearGradient(gx0,0,gx1,0);
    const sd=cl(side,-1,1);
    gr.addColorStop(0,rgb(lit(shirt,sd>0?.00:.14)));gr.addColorStop(1,rgb(lit(shirt,sd>0?.14:.00)));
    ctx.fillStyle=gr;ctx.beginPath();
    hl.forEach((p1,i)=>i?ctx.lineTo(p1.x,p1.y):ctx.moveTo(p1.x,p1.y));
    ctx.closePath();ctx.lineJoin="round";ctx.fill();
    ctx.strokeStyle=rgb(lit(shirt,.28));ctx.lineWidth=Math.max(1,0.016*k*tp[0].s);ctx.stroke();
    /* بنطلون: حزام */
    const cxm=(gx0+gx1)/2, sc=tp[0].s;
    if(Math.abs(front)>0.35){
     ctx.save();ctx.beginPath();hl.forEach((p1,i)=>i?ctx.lineTo(p1.x,p1.y):ctx.moveTo(p1.x,p1.y));ctx.closePath();ctx.clip();
     if(front>0){ /* قدام: فتحة رقبة وزراير */
      const nk=P3(0,1.44-bob,lean*0.5-0.08);
      ctx.fillStyle=rgb(skin);ctx.beginPath();
      ctx.moveTo(nk.x-0.07*k*sc,gy0);ctx.lineTo(nk.x+0.07*k*sc,gy0);ctx.lineTo(nk.x,gy0+0.17*k*sc);ctx.closePath();ctx.fill();
      ctx.strokeStyle=rgb(lit(shirt,.30));ctx.lineWidth=Math.max(1,0.014*k*sc);
      ctx.beginPath();ctx.moveTo(nk.x,gy0+0.17*k*sc);ctx.lineTo(nk.x,gy1);ctx.stroke();
     }else{ /* ورا: خط ضهر وياقة عالية */
      ctx.strokeStyle=rgb(lit(shirt,.22));ctx.lineWidth=Math.max(1,0.014*k*sc);
      ctx.beginPath();ctx.moveTo(cxm,gy0+0.04*k*sc);ctx.lineTo(cxm,gy1);ctx.stroke();
      ctx.fillStyle=rgba(lit(shirt,.18),0.55);
      ctx.fillRect(gx0,gy0,gx1-gx0,0.07*k*sc);
     }
     ctx.fillStyle=rgb(lit(pants,.2));ctx.fillRect(gx0,gy1-0.05*k*sc,gx1-gx0,0.05*k*sc);
     ctx.restore();
    }
  }});
  /* الراس */
  const NECK=P3(0,1.44-bob,lean*0.5), HC=P3(0,1.58-bob,lean*0.65);
  seg(NECK,HC,0.08*k,lit(skin,.06));
  parts.push({d:HC.d-0.05,f:()=>{
    const rr2=Math.max(1,0.108*k*HC.s);
    const hx=HC.x, hy=HC.y-rr2*0.1;
    /* الجمجمة بيضاوية */
    ctx.fillStyle=rgb(skin);ctx.beginPath();ctx.ellipse(hx,hy,rr2*0.92,rr2*1.12,0,0,TAU);ctx.fill();
    /* ودن */
    if(Math.abs(side)>0.5){ctx.fillStyle=rgb(lit(skin,.1));ctx.beginPath();ctx.ellipse(hx-side*rr2*0.05,hy+rr2*0.1,rr2*0.16,rr2*0.26,0,0,TAU);ctx.fill()}
    if(front<-0.15){
      /* من ورا: شعر مغطي الراس */
      ctx.fillStyle=rgb(hair);ctx.beginPath();ctx.ellipse(hx,hy-rr2*0.04,rr2*0.97,rr2*1.14,0,0,TAU);ctx.fill();
    }else{
      /* شعر فوق الجبهة (بيقل لما يلف) */
      ctx.fillStyle=rgb(hair);ctx.beginPath();
      ctx.ellipse(hx-side*rr2*0.10,hy-rr2*0.30,rr2*0.97,rr2*0.86,0,Math.PI*1.0,TAU*1.0);ctx.closePath();ctx.fill();
      if(Math.abs(side)>0.6){ctx.beginPath();ctx.ellipse(hx-side*rr2*0.42,hy-rr2*0.05,rr2*0.5,rr2*0.9,0,0,TAU);ctx.fill()}
      /* وش */
      const fx=hx+side*rr2*0.48;
      const eo=rr2*0.34*Math.max(0.25,front), ey=hy+rr2*0.02;
      ctx.fillStyle="#f4efe8";
      for(const e of [-1,1]){const ex=fx+e*eo;
        if(Math.abs(side)>0.8&&e===(side>0?-1:1))continue;
        ctx.beginPath();ctx.ellipse(ex,ey,rr2*0.13,rr2*0.085,0,0,TAU);ctx.fill();}
      ctx.fillStyle="rgb(26,20,18)";
      for(const e of [-1,1]){const ex=fx+e*eo+side*rr2*0.04;
        if(Math.abs(side)>0.8&&e===(side>0?-1:1))continue;
        ctx.beginPath();ctx.arc(ex,ey,rr2*0.062,0,TAU);ctx.fill();}
      /* حواجب */
      ctx.strokeStyle=rgb(lit(hair,0));ctx.lineWidth=Math.max(1,rr2*0.07);ctx.lineCap="round";
      for(const e of [-1,1]){if(Math.abs(side)>0.8&&e===(side>0?-1:1))continue;const ex=fx+e*eo;
        ctx.beginPath();ctx.moveTo(ex-rr2*0.14,ey-rr2*0.17);ctx.lineTo(ex+rr2*0.14,ey-rr2*0.20);ctx.stroke();}
      /* مناخير */
      ctx.fillStyle=rgb(lit(skin,.16));ctx.beginPath();
      const nx=fx+side*rr2*0.30, ny=hy+rr2*0.30;
      ctx.moveTo(nx,ny-rr2*0.28);ctx.lineTo(nx+rr2*(0.11+0.16*Math.abs(side)),ny);ctx.lineTo(nx-rr2*0.11*(1-Math.abs(side)),ny+rr2*0.02);ctx.closePath();ctx.fill();
      /* بق */
      ctx.strokeStyle="rgb(120,60,54)";ctx.lineWidth=Math.max(1,rr2*0.06);
      ctx.beginPath();ctx.moveTo(fx-rr2*0.15*(1-0.6*Math.abs(side)),hy+rr2*0.58);ctx.lineTo(fx+rr2*0.15*(1-0.6*Math.abs(side)),hy+rr2*0.58);ctx.stroke();
    }
  }});
  parts.sort((p1,p2)=>p2.d-p1.d);
  for(const pp of parts)pp.f();
  ctx.restore();
}

/* ---------------- محاكاة الحركة: فرملة وتباعد ومشي حقيقي ---------------- */
const SIM={key:"",t:0,veh:new Map(),ped:new Map(),acc:null};
function accOn(P){return n(P.accident,0)>0.5}
function accInfo(P,q){
  const at=cl(n(P.accAt,3),1.5,9);
  const cz=cl(n(P.accZ,12),6,40),wt=cl(n(P.accWait,1.5),0,6);
  return {at,cz,carZ0:cz+2.46+9*at,spawnA:at+wt,spawnP:at+wt+1.5,emZ0:Math.min(q.far-6,cz+75)};
}
function simKey(P,q){
  return [P.cars,P.carsDir,P.bikesN,P.bikesDir,P.bikeMix,P.speed,P.streetBusy,P.rail,
    P.trains,P.trainDir,P.trainSpeed,P.trainCars,P.trainLen,
    P.pedsN,P.pedsDir,P.pedCross,P.pedDensity,P.chaos,P.accident,P.accAt,P.accZ,P.accWait,P.quality,q.far].join("|");
}
function idmAcc(v,v0,s,dv){
  const A=1.9,B=2.4,T=1.15,s0=2.3;
  const sStar=s0+Math.max(0,v*T+v*dv/(2*Math.sqrt(A*B)));
  const sn=Math.max(s,0.12);
  return cl(A*(1-Math.pow(v/Math.max(v0,0.4),4)-Math.pow(sStar/sn,2)),-7,A);
}
function simDesc(P,q){
  const carsN=Math.max(0,Math.round(n(P.cars,4)));
  const out=[];
  for(let i=0;i<carsN;i++){
    const car=vehicle(P,i);
    car.z0=6+car.slot*(q.far*0.40)+(car.away?0:q.far*0.13);
    out.push({k:"c"+i,o:car,lat:car.lane*4,dir:car.dir,
      len:car.kind==="bus"?10.5:(car.kind==="tuktuk"?2.6:4.3),wid:1.9,
      v0:car.v0,z0:wrapZ(carZ(car,0),q.far)});
  }
  const bN=Math.max(0,Math.round(n(P.bikesN,4)*cl(n(P.streetBusy,1),0,3)));
  const bDir=cl(n(P.bikesDir,0),0,360)*Math.PI/180, mixK=cl(n(P.bikeMix,.5),0,1);
  for(let i=0;i<bN;i++){
    const b=bike(P,i,bDir,mixK);
    out.push({k:"b"+i,o:b,lat:b.lane*4,dir:b.dir,len:b.moto?1.9:1.8,wid:0.8,
      v0:b.v0,z0:wrapZ(b.z0,q.far)});
  }
  {
    const plan=trainPlan(P,q), side=railSign(P);
    const span=q.far-3;
    plan.forEach((pl,i)=>{
      out.push({k:"t"+i,o:pl.tc,lat:side*cl(n(P.railDist,12),8,40),dir:pl.tc.dir,
        len:pl.len,wid:2.9,v0:pl.tc.v0,
        z0:3+((i+0.2)*span/Math.max(1,plan.length))});
    });
  }
  const lanes={};
  for(const v of out){if(v.k[0]==="t"||v.acc)continue;const kk=v.lat.toFixed(2)+"|"+v.dir;if(!lanes[kk])lanes[kk]=[];lanes[kk].push(v)}
  const span=q.far-3;
  for(const kk in lanes){
    const arr=lanes[kk];arr.sort((a,b)=>a.k<b.k?-1:1);
    const n=arr.length;
    for(let i2=0;i2<n;i2++){
      const v=arr[i2];
      v.z0=3+((i2+0.15+0.5*((i2*37)%11)/11)*span/Math.max(1,n));
    }
  }
  if(accOn(P)){
    const A=accInfo(P,q);let ci=0;
    for(const v of out){
      if(v.acc||v.k[0]!=="c")continue;
      v.z0=A.carZ0+14+ci*17;ci++;
      if(v.z0>q.far-4)v.spawnT=1e9;
    }
    for(const idx of [900,901,902]){
      const car=vehicle(P,idx);
      out.push({k:"c"+idx,o:car,lat:car.lane*4,dir:-1,len:idx===901?5.2:4.3,wid:1.9,v0:car.v0,
        z0:idx===900?A.carZ0:A.emZ0,spawnT:idx===900?0:(idx===901?A.spawnA:A.spawnP),acc:idx});
    }
  }
  window.__z0=out.map(v=>[v.k,+v.lat.toFixed(2),v.dir,+v.z0.toFixed(1),v.len]);
  return out;
}
function simStep(P,q,tTarget){
  const key=simKey(P,q);
  if(SIM.key!==key||Math.floor(tTarget*30+1e-6)<Math.round(SIM.t*30)){SIM.key=key;SIM.t=0;SIM.veh.clear();SIM.ped.clear();SIM.acc=null}
  if(!SIM.veh.size)simAdvance(P,q,0);
  /* خطوات ثابتة ١/٣٠ ثانية: النتيجة تتحدد من الوقت بس، فالمعاينة والتصدير بيطلعوا نفس الحركة */
  const steps=Math.floor(tTarget*30+1e-6);
  let guard=0;
  while(Math.round(SIM.t*30)<steps&&guard++<40000){
    simAdvance(P,q,1/30);
    SIM.t=(Math.round(SIM.t*30)+1)/30;
  }
  window.__SIM=SIM;return SIM;
}
function simAdvance(P,q,dt){
  const CH=cl(n(P.chaos,0),0,1);
  const vs=simDesc(P,q);
  for(const v of vs){
    let s=SIM.veh.get(v.k);
    if(!s){s={z:v.z0,v:v.v0,brake:false,gap:1e9};SIM.veh.set(v.k,s)}
    s.meta=v;s.hid=(v.spawnT!=null&&SIM.t<v.spawnT);
  }
  const want=Math.max(0,Math.round(n(P.pedsN,10)*cl(n(P.streetBusy,1),0,3)));
  const pDir=cl(n(P.pedsDir,0),0,360)*Math.PI/180;
  const dens=Math.max(0.15,cl(n(P.pedsDensity,1),0,3));
  const obs=[];
  const ids=[];for(let i=0;i<want*3;i++)ids.push(i);
  const AI=accOn(P)?accInfo(P,q):null;
  if(AI)ids.push(900);
  for(const i of ids){
    const pd=pedestrian(P,i,0,pDir,dens,q.far);
    if(!pd.cross)continue;
    if(i===900){
      let s9=SIM.ped.get(900);
      if(!s9){s9={u:Math.max(0,0.717-1.4*(AI.at+0.1)/9.2),dirn:1,cruise:1.4,z:AI.cz,side:1,cross:true,fall:0,latOv:null,hit:false,v:0};SIM.ped.set(900,s9)}
      const tStart=AI.at+0.1-0.717*9.2/1.4;
      const car9=SIM.veh.get("c900");
      if(!s9.hit){
        if(SIM.t>=tStart-1e-9){s9.u=Math.min(1,s9.u+1.4*dt/9.2);s9.v=1.4}else s9.v=0;
        const lat9=1.15*(1-2*s9.u)*4;
        if(car9&&Math.abs(car9.z-s9.z)<(4.3+0.62)/2&&Math.abs(lat9-(-2))<1.26){
          s9.hit=true;s9.tHit=SIM.t;s9.zHit=s9.z;s9.latHit=lat9;s9.v=0;
          SIM.acc={t:SIM.t,zHit:s9.z};
        }
        obs.push({z:s9.z,lat:lat9,len:0.62,wid:0.62,v:0,id:900});
      }else{
        const f=cl((SIM.t-s9.tHit)/0.7,0,1),e=1-(1-f)*(1-f);
        s9.z=s9.zHit-3.4*e;s9.latOv=s9.latHit+0.6*e;
        s9.fall=cl((SIM.t-s9.tHit)/0.9,0,1);s9.v=0;
        obs.push({z:s9.z-0.8,lat:s9.latOv,len:1.7,wid:0.62,v:0,id:900});
      }
      continue;
    }
    let s=SIM.ped.get(i);
    if(!s){s={u:0,dirn:1,cruise:pd.sp*0.92,z:pd.cz,side:pd.side,cross:true,lat0v:(pd.side>0?1.15:-1.15)*4};SIM.ped.set(i,s)}
    let blocked=false;
    for(const v of vs){
      const st=SIM.veh.get(v.k);
      if(!st)continue;
      if(st.v<0.4)continue;
      if(Math.abs(v.lat)>4.2)continue;
      const g=(s.z-st.z)*v.dir;
      if(g>-6&&g<0){blocked=true;break}
      if(g>0&&g<Math.max(32,st.v*3.8)&&g/Math.max(st.v,1)<3.8){blocked=true;break}
    }
    const atKerb=(s.u<=0.02||s.u>=0.98);
    let cr=s.cruise;
    if(CH>0){const q1=i*2.17;cr*=cl(1+CH*0.5*Math.sin(SIM.t*0.9+q1)-CH*0.9*Math.max(0,Math.sin(SIM.t*0.31+q1*1.9)-0.5)*2,0.05,1.7)}
    const vv=(atKerb&&blocked)?0:cr;
    s.u+=vv*dt*s.dirn/9.2;
    if(s.u>=1){s.u=1;s.dirn=-1}
    if(s.u<=0){s.u=0;s.dirn=1}
    s.v=vv;
    const lat=(s.side>0?1.15:-1.15)*(1-2*s.u)*4;
    if(Math.abs(lat)<4.8)obs.push({z:s.z,lat,len:0.62,wid:0.62,v:0});
  }
  for(const v of vs){
    const s=SIM.veh.get(v.k);
    if(s.hid)continue;
    let gap=1e9,lv=0,lz=null,lhalf=0;
    for(const w of vs){
      if(w===v||w.dir!==v.dir)continue;
      if(Math.abs(w.lat-v.lat)>=(w.wid+v.wid)/2+0.15)continue;
      const sw=SIM.veh.get(w.k);if(!sw||sw.hid)continue;
      const g=(sw.z-s.z)*v.dir;
      if(g<=0||g>55)continue;
      const gg=g-(w.len+v.len)/2;
      if(gg<gap){gap=gg;lv=sw.v;lz=sw.z;lhalf=(w.len+v.len)/2}
    }
    for(const o of obs){
      if(o.id===900&&v.acc===900&&!SIM.acc)continue;
      if(Math.abs(o.lat)>3.75)continue;
      if(Math.abs(o.lat-v.lat)>=v.wid/2+0.5)continue;
      const g=(o.z-s.z)*v.dir;
      if(g<=0||g>Math.max(36,s.v*3.4))continue;
      const gg=g-(o.len+v.len)/2;
      if(gg<gap){gap=gg;lv=0;lz=o.z;lhalf=(o.len+v.len)/2}
    }
    if((v.acc===901||v.acc===902)&&SIM.acc){
      const stopZ=SIM.acc.zHit-3.4,g=(stopZ-s.z)*v.dir;
      if(g>0){const gg=g-v.len/2;if(gg<gap){gap=gg;lv=0}}
    }
    let v0=v.v0;
    if(CH>0&&!accOn(P)&&!v.acc&&!(v.o&&v.o.kind==="train")&&Math.abs(v.lat)<9){const ph=(v.k.length*7.31+(v.k.charCodeAt(v.k.length-1)||0)*1.7+(v.k.charCodeAt(1)||0)*0.93);
      const w=Math.sin(SIM.t*(0.31+0.07*(ph%3))+ph)*0.6+Math.sin(SIM.t*0.83+ph*2.1)*0.4;
      const dz=Math.max(0,Math.sin(SIM.t*0.37+ph*3.3)-0.55)*2.2;
      v0*=cl(1+CH*0.5*w-CH*0.8*dz,0.12,1.6)}
    if(v.acc===900&&(SIM.acc||SIM.t>=AI.at-0.45))v0=SIM.acc?0:6.5;
    if(v.o&&v.o.kind==="tuktuk")v0*=cl(1-0.42*Math.cos(SIM.t*0.95+v.o.ph),0.18,1.4);
    const a=gap<1e8?idmAcc(s.v,v0,gap,s.v-lv):1.9*(1-Math.pow(s.v/Math.max(v0,0.4),4));
    s.v=cl(s.v+a*dt,0,Math.max(v0*1.12,s.v));
    s.z+=v.dir*s.v*dt;
    const span=q.far-3;
    if(s.z>q.far)s.z-=span; else if(s.z<3)s.z+=span;
    s.brake=a<-0.45;s.gap=gap;
  }
  /* تمريرة أمان: مفيش جسمين متداخلين في نفس الحارة */
  const span2=q.far-3;
  for(let pass=0;pass<3;pass++){
    let moved=false;
    for(const v of vs){
      const s=SIM.veh.get(v.k);
      if(s.hid)continue;
      for(const w of vs){
        if(w===v||w.dir!==v.dir)continue;
        if(Math.abs(w.lat-v.lat)>=(w.wid+v.wid)/2+0.12)continue;
        const sw=SIM.veh.get(w.k);
        if(sw.hid)continue;
        const g=(sw.z-s.z)*v.dir;
        if(g<=0||g>60)continue;
        const need=(w.len+v.len)/2+0.08;
        if(g<need){
          s.z-=v.dir*(need-g);
          if(s.z>q.far)s.z-=span2; else if(s.z<3)s.z+=span2;
          s.v=Math.min(s.v,sw.v);moved=true;
        }
      }
    }
    if(!moved)break;
  }
}

/* ---------------- دراجات وموتوسيكلات ---------------- */
function bike(P,i,dirK,mixK){
  const r=rnd(3100+i*457);
  const moto=r()<mixK;
  const awayShare=0.5+0.5*Math.cos(dirK);
  const away=(i%2===0)?(awayShare>=0.5):(awayShare>0.5?false:true);
  const dir=away?1:-1;
  const lane=away?0.90:-0.90;
  const slot=Math.floor(i/2);
  const v0=(moto?14:6.5)*(0.85+r()*0.4)*n(P.speed,1);
  return {i,moto,dir,away,lane,v0,z0:8+slot*19+r()*5,ph:r()*TAU,
   col:moto?(r()<0.5?"#b8452f":"#2f3a44"):(r()<0.5?"#3a4a5a":"#2f6a5a"),
   shirt:["#e8e4dc","#4a6a8a","#8a5a4a","#2f3a44"][i%4],
   lean:(r()-0.5)*0.18};
}
function drawBike(ctx,b,pr,sky,t,w){
  const half=pr.halfW;
  const U=half/4;                 /* بيكسل لكل متر */
  const W=U*(b.moto?1.00:0.92);   /* طول الموتوسيكل/العجلة بالمتر */
  const wheelR=W*0.34;
  const nearA=cl((1.02-pr.q)/0.12,0,1);
  if(nearA<=0.02||W<1.1)return;
  const x=pr.xc+b.lane*half, y=pr.y;
  const haze=cl((1-pr.q)*1.15,0,1)*0.5;
  const hazeCol=mix(sky.bot,[240,244,250],.6);
  const tint=(c)=>mix(c,hazeCol,haze);
  const dist=b.v0*t;
  const spin=dist*pr.scale/wheelR;
  const lit=sky.light<0.62;
  ctx.save();ctx.globalAlpha=nearA;ctx.translate(x,y);
  ctx.save();ctx.globalAlpha=.24*(0.4+0.6*sky.light);ctx.fillStyle="#000";
  ctx.beginPath();ctx.ellipse(0,-wheelR*0.05,W*1.0,wheelR*0.30,0,0,TAU);ctx.fill();ctx.restore();
  ctx.scale((b.away?1:-1)*0.62,1);        /* ٣/٤: العجل بيبان بيضاوي والوش مايل */
  if(b.moto)ctx.rotate(b.lean);
  const hx=-W*0.58, fx=W*0.58, wy=-wheelR;
  /* عجل بيدور مع السرعة */
  for(const wx of [hx,fx]){
   ctx.strokeStyle=rgb(tint([24,26,30]));ctx.lineWidth=Math.max(1.2,wheelR*0.20);
   ctx.beginPath();ctx.arc(wx,wy,wheelR,0,TAU);ctx.stroke();
   ctx.strokeStyle="rgba(198,204,212,.38)";ctx.lineWidth=Math.max(0.6,wheelR*0.055);
   for(let k=0;k<2;k++){
    const a=spin+k*Math.PI/3;
    ctx.beginPath();
    ctx.moveTo(wx-Math.cos(a)*wheelR*0.84,wy-Math.sin(a)*wheelR*0.84);
    ctx.lineTo(wx+Math.cos(a)*wheelR*0.84,wy+Math.sin(a)*wheelR*0.84);
    ctx.stroke();
   }
   ctx.fillStyle=rgb(tint([150,154,160]));ctx.beginPath();ctx.arc(wx,wy,wheelR*0.13,0,TAU);ctx.fill();
  }
  const frame=rgb(tint(hexToRgb(b.col)));
  ctx.strokeStyle=frame;ctx.lineWidth=Math.max(1.2,W*0.13);ctx.lineCap="round";
  /* شاسيه */
  ctx.beginPath();
  ctx.moveTo(hx,wy);ctx.lineTo(-W*0.10,-wheelR*1.15);
  ctx.lineTo(W*0.10,-wheelR*1.15);ctx.lineTo(fx,wy);ctx.stroke();
  ctx.beginPath();ctx.moveTo(-W*0.10,-wheelR*1.15);ctx.lineTo(hx,wy);ctx.stroke();
  /* مقود */
  const barX=W*0.30, barY=-wheelR*1.95;
  ctx.beginPath();ctx.moveTo(W*0.10,-wheelR*1.15);ctx.lineTo(barX,barY);ctx.stroke();
  /* سواق */
  const seatY=-wheelR*1.35;
  const leanK=b.moto?0.55:0.28;
  const shX=-W*0.02+leanK*W*0.5, shY=seatY-W*0.72;
  const headX=shX+leanK*W*0.42, headY=shY-W*0.42;
  ctx.strokeStyle=rgb(tint(hexToRgb(b.shirt)));ctx.lineWidth=Math.max(1,W*0.30);
  ctx.beginPath();ctx.moveTo(-W*0.05,seatY);ctx.lineTo(shX,shY);ctx.stroke();
  /* دراعات للمقود */
  ctx.lineWidth=Math.max(1,W*0.16);
  ctx.beginPath();ctx.moveTo(shX,shY);ctx.lineTo(barX,barY);ctx.stroke();
  /* رجلين: بدال للعجلة، وثابتة للموتوسيكل */
  const crankX=-W*0.06, crankY=-wheelR*0.62;
  const pedal=b.moto?0.4:spin*0.5;
  ctx.lineWidth=Math.max(1,W*0.17);
  for(const s of [1,-1]){
   const a=pedal+(s>0?0:Math.PI);
   const kx=crankX+Math.cos(a)*W*0.34, ky=crankY+Math.sin(a)*W*0.34;
   ctx.beginPath();ctx.moveTo(-W*0.04,seatY);ctx.lineTo(kx,ky);ctx.stroke();
  }
  /* راس/خوذة */
  ctx.fillStyle=rgb(tint([30,26,22]));
  ctx.beginPath();ctx.arc(headX,headY,W*0.20,0,TAU);ctx.fill();
  if(b.moto){
   ctx.fillStyle=rgb(tint(hexToRgb(b.col)));
   ctx.beginPath();ctx.arc(headX,headY,W*0.24,Math.PI*0.95,TAU*0.98);ctx.fill();
  }
  /* لمبة */
  const lx=b.away?-W*0.55:W*0.62, ly=b.away?-wheelR*1.35:-wheelR*1.30;
  ctx.fillStyle=lit?(b.away?"#ff5747":"#fff6d2"):(b.away?"#c33a2c":"#e8e6d8");
  ctx.beginPath();ctx.arc(lx,ly,W*0.10,0,TAU);ctx.fill();
  if(lit&&!b.away){
   const gg=ctx.createRadialGradient(lx,ly,W*0.05,lx,ly,W*1.5);
   gg.addColorStop(0,"rgba(255,246,210,.40)");gg.addColorStop(1,"rgba(255,246,210,0)");
   ctx.fillStyle=gg;ctx.beginPath();ctx.arc(lx,ly,W*1.5,0,TAU);ctx.fill();
  }
  ctx.restore();
}

function hexToRgb(h){const v=parseInt(h.slice(1),16);return [(v>>16)&255,(v>>8)&255,v&255]}

 function drawSmoke(ctx,p,t,car,pr,q,sky){
  if(n(p.smoke,1)<=0.01)return;
  const away=!!car.away;
  const dim=carDims(car,pr), W=dim.W, H=dim.H;
  const x=pr.xc+car.lane*pr.halfW;
  /* مؤخرة العربية في مكانها المحلي: تحت للبعيدة (ضهرها ناحية الكاميرا)، فوق للجاية */
  const rearY=away?(pr.y-H*0.06):(pr.y-H*0.98);
  const dirY=away?1:-1;
  const wind=cl(n(p.wind,1),0,2), wAng=n(p.rainAngle,16)*Math.PI/180;
  const cnt=Math.round(q.smokePerCar*2.2*cl(n(p.smoke,1),0,1.5));
  const life=1.5;
  for(let k=0;k<cnt;k++){
   const age0=((t/life+k/cnt)%1)*life;
   const k2=age0/life;
   const drift=age0*H*(away?2.8:1.8);                 /* العربية بعدت قد إيه فالدخان فضل ورا */
   const spread=Math.sin(age0*2.4+car.ph)*W*0.10*wind;
   const px=x+spread+Math.sin(wAng)*drift*0.40*wind;
   const py=rearY+dirY*drift+Math.cos(age0*2.1+car.ph)*H*0.05;
   const rr=W*(0.055+age0*(away?0.13:0.065));
   const a=(1-k2)*(1-k2)*0.21*cl(n(p.smokeLen,1),0,2);
   const gr=ctx.createRadialGradient(px,py,0,px,py,rr*2.1);
   gr.addColorStop(0,"rgba(202,202,210,"+a.toFixed(3)+")");
   gr.addColorStop(0.55,"rgba(200,200,208,"+(a*0.42).toFixed(3)+")");
   gr.addColorStop(1,"rgba(198,198,206,0)");
   ctx.fillStyle=gr;ctx.beginPath();ctx.arc(px,py,rr*2.1,0,TAU);ctx.fill();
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

 
/* ---------------- جغرافيا: كورنيش بمية وعمارات ---------------- */
function drawGeo(ctx,p,t,w,h,sky,proj,q){
 const geo=p.geo||"road";
 if(geo!=="corniche")return;
 const half=4, walk=2.9;
 const zs=[];for(let i=0;i<44;i++)zs.push(2+Math.pow(i/43,1.65)*(q.far*0.80));
 const zFar=zs[zs.length-1], prF=proj(zFar), ppmF=prF.halfW/half;
 const innerX=(z)=>{const pr=proj(z),ppm=pr.halfW/half;return {x:pr.xc+(half+walk)*ppm,y:pr.y,ppm}};

 /* ===== عمارات على الشمال (بتبدأ من الأبعد للأقرب) ===== */
 const bN=Math.max(0,Math.round(n(p.buildings,7)));
 if(bN>0){
  for(let i=bN-1;i>=0;i--){
   const zc=20+i*13.5;
   if(zc>q.far*0.85)continue;
   const pr=proj(zc),ppm=pr.halfW/half;
   const bwM=9+((i*37)%5)*1.4, bhM=11+((i*53)%7)*1.9;
   const xR=pr.xc-(half+walk+3.2)*ppm, bwPx=bwM*ppm, bhPx=bhM*ppm;
   const x0=xR-bwPx, y0=pr.y-bhPx;
   if(bwPx<3||bhPx<3)continue;
   /* وش المبنى */
   const pal=[[206,196,180],[186,190,196],[214,202,178],[176,172,164],[200,190,186],[190,196,188],[222,210,190]];
   const base=pal[i%pal.length];
   const fc=mix(base,mix(sky.bot,[255,255,255],.4),(1-pr.q)*0.30);
   ctx.fillStyle=rgb(fc);ctx.fillRect(x0,y0,bwPx,bhPx);
   /* حرف مضيء على الشمال + ظل على اليمين */
   ctx.fillStyle=rgba(mix(fc,[255,255,255],.5),.35);ctx.fillRect(x0,y0,Math.max(1,bwPx*0.06),bhPx);
   ctx.fillStyle="rgba(0,0,0,.16)";ctx.fillRect(x0+bwPx*0.94,y0,Math.max(1,bwPx*0.06),bhPx);
   /* سقف */
   ctx.fillStyle=rgb(mix(fc,[0,0,0],.18));ctx.fillRect(x0,y0,bwPx,Math.max(1,bhPx*0.035));
   /* شبابيك */
   const floors=Math.max(2,Math.floor(bhM/3.1)), cols=Math.max(2,Math.floor(bwM/2.6));
   const gw=bwPx/cols, gh=bhPx/floors;
   const lit=sky.light<0.55;
   for(let f=0;f<floors;f++)for(let c2=0;c2<cols;c2++){
    const wx=x0+gw*(c2+0.22), wy=y0+gh*(f+0.30), ww=gw*0.56, wh=gh*0.44;
    if(ww<1||wh<1)continue;
    const on=lit?((i*7+f*3+c2*5)%5<2):false;
    ctx.fillStyle=on?rgba([255,226,160],.92):rgba(mix(fc,[26,34,44],.62),.85);
    ctx.fillRect(wx,wy,ww,wh);
    if(pr.q>0.10){ctx.fillStyle="rgba(255,255,255,.10)";ctx.fillRect(wx,wy,ww,Math.max(1,wh*0.22))}
   }
   /* بلكونات */
   if(pr.q>0.16){
    for(let f=1;f<floors;f++){
     const by=y0+gh*f;
     ctx.fillStyle="rgba(255,255,255,.14)";ctx.fillRect(x0+bwPx*0.06,by-gh*0.06,bwPx*0.88,Math.max(1,gh*0.055));
    }
   }
  }
 }

 /* ===== المية على يمين الطريق ===== */
 ctx.save();
 ctx.beginPath();
 for(let i=0;i<zs.length;i++){const a=innerX(zs[i]);if(!i)ctx.moveTo(a.x,a.y);else ctx.lineTo(a.x,a.y)}
 ctx.lineTo(w,prF.y);ctx.lineTo(w,h);
 const a0=innerX(zs[0]);ctx.lineTo(a0.x,h);ctx.closePath();
 const wg=ctx.createLinearGradient(0,prF.y,0,h);
 wg.addColorStop(0,rgba(mix(sky.bot,[110,152,178],.55),1));
 wg.addColorStop(.28,rgba(mix([26,84,116],[104,166,194],sky.light),1));
 wg.addColorStop(1,rgba(mix([6,34,60],[14,58,88],sky.light),1));
 ctx.fillStyle=wg;ctx.fill();
 ctx.clip();
 if(sky.light>0.15){
  const sx=(window.__sunX!=null?window.__sunX:.5)*w;
  const rg=ctx.createLinearGradient(0,prF.y,0,h);
  rg.addColorStop(0,rgba([255,214,150],.28*sky.light));rg.addColorStop(1,rgba([255,214,150],0));
  ctx.fillStyle=rg;ctx.fillRect(0,prF.y,w,h-prF.y);
  for(let i=0;i<24;i++){
   const yy=prF.y+(h-prF.y)*Math.pow(i/24,1.22);
   const spread=w*(0.045+i*0.011), wob=Math.sin(t*1.6+i*0.9)*w*0.014;
   ctx.fillStyle=rgba([255,236,200],Math.max(0,(0.15-i*0.0045))*sky.light);
   ctx.beginPath();ctx.ellipse(sx+wob,yy,spread,Math.max(1,h*0.0022),0,0,TAU);ctx.fill();
  }
 }
 for(let i=0;i<32;i++){
  const k=i/32, yy=prF.y+(h-prF.y)*Math.pow(k,1.3);
  const x0=w*0.40+w*0.58*k, len=w*(0.09+0.14*Math.abs(Math.sin(i*2.1+t*0.7)));
  ctx.strokeStyle="rgba(255,255,255,"+(0.045+0.045*Math.abs(Math.sin(i*1.7+t*1.2))).toFixed(3)+")";
  ctx.lineWidth=Math.max(1,h*0.0015);
  ctx.beginPath();ctx.moveTo(x0,yy);ctx.lineTo(x0+len,yy);ctx.stroke();
 }
 ctx.restore();

 /* ===== حاجز حجري على حد المية ===== */
 ctx.save();
 ctx.beginPath();
 for(let i=0;i<zs.length;i++){const a=innerX(zs[i]);if(!i)ctx.moveTo(a.x,a.y);else ctx.lineTo(a.x,a.y)}
 for(let i=zs.length-1;i>=0;i--){const a=innerX(zs[i]);ctx.lineTo(a.x,a.y-1.05*a.ppm)}
 ctx.closePath();
 const pg=ctx.createLinearGradient(0,prF.y-1.05*ppmF,0,h);
 pg.addColorStop(0,rgba(mix([206,198,182],sky.bot,.35),1));
 pg.addColorStop(1,rgba(mix([150,142,128],[176,168,152],sky.light),1));
 ctx.fillStyle=pg;ctx.fill();
 ctx.strokeStyle="rgba(0,0,0,.18)";ctx.lineWidth=Math.max(1,h*0.0012);ctx.stroke();
 ctx.restore();
}


/* ---------------- فيزياء الكيانات: جسم لكل عنصر ---------------- */
 function bodyOf(P,it){
  if(it.type==="car"){const c=it.car;
   const len=c.kind==="bus"?10.5:(c.kind==="ambulance"?5.2:(c.kind==="tuktuk"?2.6:4.3));
   return {ref:it,z:it.z,len,wid:1.9,lat:c.lane*4,dir:c.dir,spd:c.v0,grp:"c"+c.i,acc:c.i===900}}
  if(it.type==="bike"){const b=it.b;
   return {ref:it,z:it.z,len:b.moto?1.9:1.8,wid:0.8,lat:b.lane*4,dir:b.dir,spd:b.v0,grp:"b"+b.i}}
  if(it.type==="ped"){const d=it.pd;
   return {ref:it,z:it.z,len:(d.fall>0.5?1.7:0.62),wid:0.62,acc:d.id===900,lat:d.xf*4,dir:d.cross?0:(d.away?1:-1),grp:"p"+(d.id==null?0:d.id)}}
  if(it.type==="train"){const tc=it.tc;const side=(+P.railSide||0)===1?-1:1;
   return {ref:it,z:it.z,len:tc.carLen,wid:2.9,lat:side*cl(n(P.railDist,12),8,40),dir:tc.dir,grp:"t"+tc.i}}
  return null;
 }
 function resolveBodies(list){
  /* المشاة على رصيف بشبكة حارات ثابتة: مفيش جسمين في نفس المكان */
  const peds=list.filter(x=>x.ref.type==="ped");
  const SLOT=0.64, BASE=4.35, NS=7;
  const occ={L:[],R:[]};
  peds.sort((p,q2)=>p.z-q2.z||(p.grp<q2.grp?-1:1));
  for(const x of peds){
   const side=x.lat<0?-1:1, key=side<0?"L":"R";
   if(Math.abs(x.lat)<3.9){occ[key].push({lat:x.lat,z:x.z,w:x.wid,l:x.len});continue}
   const want=cl(Math.round((Math.abs(x.lat)-BASE)/SLOT),0,NS-1);
   let bestS=want,bestD=1e9;
   for(let k=0;k<NS;k++){
    const L=side*(BASE+k*SLOT);
    if(occ[key].some(o=>Math.abs(o.lat-L)<(o.w+x.wid)/2&&Math.abs(o.z-x.z)<(o.l+x.len)/2))continue;
    const d=Math.abs(k-want);
    if(d<bestD){bestD=d;bestS=k}
   }
   x.lat=side*(BASE+bestS*SLOT);
   occ[key].push({lat:x.lat,z:x.z,w:x.wid,l:x.len});
  }
 }
 function countOverlaps(list){
  let k=0;window.__pairs=[];
  for(let i=0;i<list.length;i++)for(let j=i+1;j<list.length;j++){
   const a=list[i],b=list[j];
   if(a.grp&&b.grp&&a.grp===b.grp)continue;
   if(a.acc&&b.acc)continue;
   if(Math.abs(a.lat-b.lat)>=(a.wid+b.wid)/2)continue;
   if(Math.abs(a.z-b.z)<(a.len+b.len)/2){k++;(window.__pairs=window.__pairs||[]).push(a.grp[0]+b.grp[0]+(a.dir?'m':'s')+(b.dir?'m':'s')+' '+a.dir+b.dir+' lat'+a.lat.toFixed(2)+'/'+b.lat.toFixed(2)+' z'+a.z.toFixed(1)+'/'+b.z.toFixed(1))}
  }
  return k;
 }
 function drawBodies(ctx,P,list,w,h,proj){
  ctx.save();
  for(const b of list){
   const a=proj(b.z-b.len/2), c=proj(b.z+b.len/2);
   if(a.q<0.008||c.q<0.008)continue;
   const pma=a.halfW/4, pmc=c.halfW/4;
   const ax0=a.xc+(b.lat-b.wid/2)*pma, ax1=a.xc+(b.lat+b.wid/2)*pma;
   const cx0=c.xc+(b.lat-b.wid/2)*pmc, cx1=c.xc+(b.lat+b.wid/2)*pmc;
   ctx.beginPath();ctx.moveTo(ax0,a.y);ctx.lineTo(ax1,a.y);ctx.lineTo(cx1,c.y);ctx.lineTo(cx0,c.y);ctx.closePath();
   ctx.fillStyle=b.brake?"rgba(255,170,60,.30)":(b.dir?"rgba(70,220,150,.18)":"rgba(90,170,255,.20)");ctx.fill();
   ctx.strokeStyle=b.brake?"rgba(255,190,90,.95)":(b.dir?"rgba(130,255,190,.85)":"rgba(150,200,255,.9)");
   ctx.lineWidth=Math.max(1,w*0.0016);ctx.stroke();
  }
  ctx.restore();
 }
/* ---------------- الرسم الكامل ---------------- */
 /* ---------------- سكة حديد وقطر ---------------- */
 function railSign(p){return (+p.railSide||0)===1?-1:1}
 function drawRailTrack(ctx,p,t,w,h,sky,proj,q){
  const side=railSign(p), dist=cl(n(p.railDist,12),8,40), gauge=1.5;
  const N=34, zs=[];
  for(let i=0;i<N;i++)zs.push(3+Math.pow(i/(N-1),1.55)*(q.far*0.9));
  const px=(z,m)=>{const pz=proj(z),pm=pz.halfW/4;return {x:pz.xc+(side*dist+m)*pm,y:pz.y,pm,q:pz.q}};
  const haze=z=>cl((1-proj(z).q)*1.15,0,1)*0.6;
  ctx.save();
  /* الردمية */
  ctx.beginPath();
  for(let i=0;i<N;i++){const a=px(zs[i],-gauge*1.35);i?ctx.lineTo(a.x,a.y):ctx.moveTo(a.x,a.y)}
  for(let i=N-1;i>=0;i--){const a=px(zs[i],gauge*1.35);ctx.lineTo(a.x,a.y)}
  ctx.closePath();
  const hz=proj(1e6).y, gg=ctx.createLinearGradient(0,hz,0,h);
  gg.addColorStop(0,rgba(mix([128,120,108],sky.bot,.62),1));
  gg.addColorStop(1,rgba([100,92,82],1));
  ctx.fillStyle=gg;ctx.fill();
  /* العوارض */
  for(let i=0;i<N-1;i++){
   const z0=zs[i], z1=zs[i]+(zs[i+1]-zs[i])*0.45;
   const a=px(z0,-gauge*1.1), b=px(z1,-gauge*1.1), c=px(z1,gauge*1.1), d=px(z0,gauge*1.1);
   if(Math.abs(c.x-a.x)<1.5)continue;
   ctx.fillStyle=rgba(mix(mix([92,78,64],sky.bot,haze(z0)*0.8),[0,0,0],0.10),0.95);
   ctx.beginPath();ctx.moveTo(a.x,a.y);ctx.lineTo(b.x,b.y);ctx.lineTo(c.x,c.y);ctx.lineTo(d.x,d.y);ctx.closePath();ctx.fill();
  }
  /* القضيبين */
  for(const m of [-gauge/2,gauge/2]){
   ctx.beginPath();
   for(let i=0;i<N;i++){const a=px(zs[i],m-0.075);i?ctx.lineTo(a.x,a.y):ctx.moveTo(a.x,a.y)}
   for(let i=N-1;i>=0;i--){const a=px(zs[i],m+0.075);ctx.lineTo(a.x,a.y)}
   ctx.closePath();
   ctx.fillStyle=rgba(mix([184,188,196],sky.bot,haze(6)*0.85),0.95);
   ctx.fill();
  }
  ctx.restore();
 }
 function trainPlan(P,q){
  const tN=Math.max(0,Math.round(n(P.trains,1)));
  if(n(P.rail,0)<=0.5||tN<1)return [];
  const span=q.far-3, out=[];
  for(let i=0;i<tN;i++){
    const tc=trainSet(P,i);
    let cars=Math.max(1,Math.round(n(P.trainCars,4)));
    const maxCars=Math.floor(span*0.80/(tN*tc.carLen));
    cars=Math.max(1,Math.min(cars,Math.max(1,maxCars)));
    out.push({tc,cars,len:cars*tc.carLen});
  }
  return out;
}
function trainSet(p,i){
  const r=rnd(9173+i*577);
  const dirK=cl(n(p.trainDir,0),0,360)*Math.PI/180;
  const away=Math.cos(dirK)>=0;
  return {i,away,dir:away?1:-1,
   v0:(13+r()*7)*n(p.trainSpeed,1),
   cars:Math.max(1,Math.round(n(p.trainCars,4))),
   carLen:cl(n(p.trainLen,18),8,30),
   z0:18+i*Math.max(60,220)+r()*24,
   col:["#2c5f93","#8c2f34","#2b6f5a"][i%3],
   stripe:["#e8e4d8","#f0d9a8","#dfe8dc"][i%3]};
 }
 function drawTrainCar(ctx,tc,ci,pr,sky,t,w,p,q,z,proj){
  const side=railSign(p), dist=cl(n(p.railDist,12),8,40);
  const Wm=2.9, Hm=3.45, Lm=tc.carLen;
  const nearA=cl((1.02-pr.q)/0.14,0,1);
  if(nearA<=0.02)return;
  const fog=cl((1-pr.q)*1.15,0,1)*0.5, hazeCol=mix(sky.bot,[240,244,250],.6);
  const tint=c=>mix(c,hazeCol,fog);
  const body=tint(hexToRgb(tc.col)), stripe=tint(hexToRgb(tc.stripe));
  const px=(zz,m)=>{const pz=proj(zz),pm=pz.halfW/4;return {x:pz.xc+m*pm,y:pz.y,pm}};
  const offVis=side*(dist-Wm/2), offFar=side*(dist+Wm/2);
  const nA=px(z,offVis), fA=px(z+Lm,offVis);
  const nT={x:nA.x,y:nA.y-Hm*nA.pm}, fT={x:fA.x,y:fA.y-Hm*fA.pm};
  const XY=u=>lerp(nA.x,fA.x,u), GY=u=>lerp(nA.y,fA.y,u), TY=u=>lerp(nT.y,fT.y,u);
  const vy=(u,fr)=>lerp(GY(u),TY(u),fr);
  const quad=(u0,u1,f0,f1,fill)=>{
   ctx.beginPath();ctx.moveTo(XY(u0),vy(u0,f0));ctx.lineTo(XY(u1),vy(u1,f0));
   ctx.lineTo(XY(u1),vy(u1,f1));ctx.lineTo(XY(u0),vy(u0,f1));ctx.closePath();
   ctx.fillStyle=fill;ctx.fill();
  };
  ctx.save();
  ctx.globalAlpha=nearA;
  /* ظل على الأرض */
  const gx=px(z+Lm*0.5,offVis);
  ctx.save();ctx.globalAlpha=nearA*0.17*(0.35+0.65*sky.light);ctx.fillStyle="#000";
  ctx.beginPath();ctx.ellipse((nA.x+fA.x)/2,(nA.y+fA.y)/2,Math.max(2,Math.abs(fA.x-nA.x)*0.42+Wm*nA.pm*0.30),Math.max(1.2,Math.abs(fA.y-nA.y)*0.22+0.22*nA.pm),0,0,TAU);ctx.fill();ctx.restore();
  /* جنب العربية */
  ctx.beginPath();ctx.moveTo(nA.x,nA.y);ctx.lineTo(fA.x,fA.y);ctx.lineTo(fT.x,fT.y);ctx.lineTo(nT.x,nT.y);ctx.closePath();
  ctx.fillStyle=rgb(body);ctx.fill();
  /* شريط اللون تحت الشبابيك */
  quad(0,1,0.36,0.44,rgb(stripe));
  /* قاعدة غامقة */
  quad(0,1,0,0.16,rgb(mix(body,[0,0,0],0.42)));
  /* سقف مضيء */
  quad(0,1,0.94,1,rgb(mix(body,[255,255,255],0.22)));
  /* الشبابيك */
  const nWin=Math.max(4,Math.round(Lm/2.6));
  for(let k=0;k<nWin;k++){
   const u0=(k+0.16)/nWin, u1=(k+0.84)/nWin;
   const lit=sky.light<0.55?((k+ci)%3!==0):false;
   quad(u0,u1,0.50,0.84,lit?"rgba(255,226,160,.92)":"rgba(30,40,54,.86)");
   if(pr.q>0.10)quad(u0,u1,0.80,0.84,"rgba(255,255,255,.16)");
  }
  /* الوش القريب */
  const e0=px(z,offVis), e1=px(z,offFar);
  const ex0=Math.min(e0.x,e1.x), ew=Math.abs(e1.x-e0.x), eb=e0.y, et=eb-Hm*e0.pm;
  if(ew>2){
   rr(ctx,ex0,et,ew,Math.max(2,eb-et),Math.max(1,ew*0.09));ctx.fillStyle=rgb(body);ctx.fill();
   ctx.fillStyle="rgba(22,30,42,.86)";ctx.fillRect(ex0+ew*0.10,et+(eb-et)*0.10,ew*0.80,(eb-et)*0.24);
   ctx.fillStyle=rgba(stripe,0.85);ctx.fillRect(ex0+ew*0.06,et+(eb-et)*0.40,ew*0.88,Math.max(1,(eb-et)*0.05));
   const lampY=eb-(eb-et)*0.16, lw=Math.max(1,ew*0.14), lh=Math.max(1,(eb-et)*0.07);
   const lampCol=tc.away?"#ff5a4a":"#fff3c8";
   ctx.fillStyle=lampCol;ctx.fillRect(ex0+ew*0.12,lampY,lw,lh);ctx.fillRect(ex0+ew*0.74,lampY,lw,lh);
   if(!tc.away&&sky.light<0.7){ctx.save();ctx.globalAlpha=nearA*0.35;ctx.fillStyle="#fff3c8";
    ctx.beginPath();ctx.moveTo(ex0+ew*0.12,lampY);ctx.lineTo(ex0+ew*0.12+lw,lampY);
    ctx.lineTo(ex0+ew*0.12+lw*4,eb+lh*3);ctx.lineTo(ex0+ew*0.12-lw*2,eb+lh*3);ctx.closePath();ctx.fill();ctx.restore()}
  }
  /* حزام الشاسيه تحت العربية */
  ctx.fillStyle="rgba(18,20,24,.34)";
  ctx.fillRect(Math.min(nA.x,fA.x),Math.min(nA.y,fA.y)-Math.max(1,0.12*nA.pm),Math.abs(fA.x-nA.x),Math.max(1,0.12*nA.pm));
  ctx.restore();
 }
 /* ---------------- كوبري فوق الطريق ---------------- */
 function bridgeZ(p,i){return n(p.bridgeAt,70)+i*Math.max(20,n(p.bridgeGap,80))}
 function drawBridge(ctx,p,pr,sky,w,q){
  const ppm=pr.halfW/4;
  if(ppm<1)return;
  const clr=cl(n(p.bridgeH,5.5),3.5,12), spanM=cl(n(p.bridgeSpan,26),14,60);
  const deckY=pr.y-clr*ppm, th=Math.max(2,1.1*ppm);
  const x0=pr.xc-spanM/2*ppm, x1=pr.xc+spanM/2*ppm;
  if(x1-x0<10)return;
  const nearA=cl((1.02-pr.q)/0.14,0,1);
  if(nearA<=0.02)return;
  const fog=cl((1-pr.q)*1.15,0,1)*0.5, hazeCol=mix(sky.bot,[240,244,250],.6);
  const con=mix(hexToRgb("#b8b3a8"),hazeCol,fog);
  const conD=mix(con,[0,0,0],0.30), conL=mix(con,[255,255,255],0.26);
  ctx.save();ctx.globalAlpha=nearA;
  /* ظل الكوبري على الطريق */
  ctx.save();ctx.globalAlpha=nearA*0.26*(0.30+0.70*sky.light);ctx.fillStyle="#000";
  ctx.beginPath();ctx.ellipse(pr.xc,pr.y,(x1-x0)*0.42,Math.max(2,ppm*0.55),0,0,TAU);ctx.fill();ctx.restore();
  /* أعمدة */
  const pierW=Math.max(2,2.0*ppm), ph=pr.y-deckY;
  for(const s of [-1,1]){
   const pxx=pr.xc+s*(spanM*0.40)*ppm;
   ctx.fillStyle=rgb(conD);ctx.fillRect(pxx-pierW/2,deckY,pierW,ph);
   ctx.fillStyle=rgb(con);ctx.fillRect(pxx-pierW/2,deckY,pierW*0.60,ph);
   ctx.fillStyle=rgb(conL);ctx.fillRect(pxx-pierW/2,deckY,Math.max(1,pierW*0.16),ph);
   /* تاج تحت البلاطة */
   ctx.fillStyle=rgb(mix(con,[0,0,0],0.16));
   ctx.fillRect(pxx-pierW*0.86,deckY-Math.max(1,th*0.06),pierW*1.72,Math.max(1,th*0.40));
   /* قاعدة */
   const bh2=Math.max(1.5,0.30*ppm);
   ctx.fillStyle=rgb(mix(conD,[0,0,0],0.08));ctx.fillRect(pxx-pierW*0.95,pr.y-bh2,pierW*1.9,bh2);
  }
  /* سدّة الطرفين */
  const abutW=Math.max(2,1.2*ppm);
  for(const ax of [x0,x1-abutW]){
   ctx.fillStyle=rgb(mix(conD,[0,0,0],0.10));ctx.fillRect(ax,deckY,abutW,ph);
   ctx.fillStyle=rgb(con);ctx.fillRect(ax,deckY,abutW*0.45,ph);
  }
  /* البلاطة */
  ctx.fillStyle=rgb(conD);ctx.fillRect(x0,deckY,x1-x0,th);
  ctx.fillStyle=rgb(con);ctx.fillRect(x0,deckY-th*0.30,x1-x0,th*0.62);
  ctx.fillStyle=rgb(conL);ctx.fillRect(x0,deckY-th*0.30,x1-x0,Math.max(1,th*0.14));
  /* درابزين */
  const railTop=Math.max(2,0.95*ppm), rl=Math.max(1,0.10*ppm);
  ctx.fillStyle=rgb(mix(con,[56,62,70],0.55));
  ctx.fillRect(x0,deckY-th*0.30-railTop,x1-x0,rl);
  const posts=Math.max(4,Math.round((x1-x0)/Math.max(7,1.7*ppm)));
  for(let i=0;i<=posts;i++){
   const pxx=lerp(x0,x1,i/posts);
   ctx.fillRect(pxx,deckY-th*0.30-railTop,Math.max(1,rl),railTop);
  }
  ctx.restore();
 }
 function render(ctx,p,t,w,h){
  if(p&&p.scene==="alley"&&window.ALLEY){try{if(ALLEY.render(ctx,p,t,w,h))return}catch(e){try{console.error("alley",e)}catch(_){}}}
  const P=Object.assign({},DEF,p||{});
  /* مشي الكاميرا جوه العالم: بتحرّك الإسقاط للأمام مع الوقت، فالمشهد بيفضل متصل
     والعربيات والأشجار بتعدّي الكاميرا بدل ما الكاميرا تقف مكانها. */
  const _tv=n(P.travel,0);
  if(_tv)P.camZ=n(P.camZ,0)-_tv*(t||0);
  const q=Q(P.quality);
  const hour=cl(n(P.hour,17.4),0,24);
  const sky=skyColors(hour), sun=sunPos(hour);
  const proj=projector(P,w,h);
  proj.__zFar=q.far;
  W_CAMW=proj.camW||0;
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
    const sx=r()*w, sy=r()*horizon*0.9, al=a*(0.25+r()*0.65);
    let dim=1;
    if(window.__moonXY){const dx=sx-window.__moonXY.x, dy=sy-window.__moonXY.y;
     const dd=Math.hypot(dx,dy)/Math.max(1,window.__moonXY.r*4.2); if(dd<1)dim=0.18+0.82*dd}
    ctx.fillStyle="rgba(255,255,255,"+(al*dim).toFixed(3)+")";
    ctx.fillRect(sx,sy,Math.max(1,w*0.0015),Math.max(1,w*0.0015));
   }
  }
  /* شمس/قمر */
  const sunR=w*0.048*n(P.sunSize,1);
  const elev=cl(sun.sunUp,0,1);
  const sunCol=mix([255,132,58],[255,250,236],Math.pow(elev,0.55));
  const moonCol=[232,238,250];
  let moonXY=null;
  const drawSun=(cx,cy,r)=>{
   window.__sunX=cx/w;
   /* إكليل: طبقات ناعمة حوالين القرص */
   for(const kk of [3.4,2.2,1.35]){
    const a=(0.10+0.14*(1-elev))/Math.max(1,kk*0.55);
    const g=ctx.createRadialGradient(cx,cy,r*0.85,cx,cy,r*kk);
    g.addColorStop(0,rgba(sunCol,cl(a*1.6,0,0.5)));
    g.addColorStop(0.55,rgba(sunCol,a*0.5));
    g.addColorStop(1,rgba(sunCol,0));
    ctx.fillStyle=g;ctx.beginPath();ctx.arc(cx,cy,r*kk,0,TAU);ctx.fill();
   }
   /* القرص: قلب ساطع وحرف أغمق (limb darkening) */
   const d=ctx.createRadialGradient(cx-r*0.12,cy-r*0.12,r*0.04,cx,cy,r);
   d.addColorStop(0,rgba(mix(sunCol,[255,255,255],0.45),1));
   d.addColorStop(0.55,rgba(sunCol,1));
   d.addColorStop(0.88,rgba(mix(sunCol,[40,20,10],0.22),1));
   d.addColorStop(1,rgba(mix(sunCol,[40,20,10],0.42),0.92));
   ctx.fillStyle=d;ctx.beginPath();ctx.arc(cx,cy,r,0,TAU);ctx.fill();
  };
  const drawMoon=(cx,cy,r,hour)=>{
   moonXY={x:cx,y:cy,r:r};
   /* هالة ناعمة */
   const hg=ctx.createRadialGradient(cx,cy,r*0.85,cx,cy,r*3.4);
   hg.addColorStop(0,"rgba(216,228,250,.26)");
   hg.addColorStop(0.5,"rgba(216,228,250,.10)");
   hg.addColorStop(1,"rgba(216,228,250,0)");
   ctx.fillStyle=hg;ctx.beginPath();ctx.arc(cx,cy,r*3.4,0,TAU);ctx.fill();
   /* الطور من نفس كنترول الوقت */
   const ph=((hour/24)+0.5)%1;
   const f=(1-Math.cos(ph*TAU))/2;                 /* 0 محاق، 1 بدر */
   const waxing=ph<0.5;
   const rr=Math.max(1,r);
   /* القرص المضيء */
   ctx.save();
   ctx.beginPath();ctx.arc(cx,cy,rr,0,TAU);ctx.clip();
   ctx.fillStyle=rgba([64,70,92],1);ctx.beginPath();ctx.arc(cx,cy,rr,0,TAU);ctx.fill();
   const litG=ctx.createRadialGradient(cx-rr*0.25,cy-rr*0.25,rr*0.15,cx,cy,rr);
   litG.addColorStop(0,rgba([255,255,255],1));
   litG.addColorStop(0.7,rgba(moonCol,1));
   litG.addColorStop(1,rgba(mix(moonCol,[150,158,180],0.35),1));
   const a0=rr*Math.abs(2*f-1);
   ctx.fillStyle=litG;
   ctx.beginPath();
   if(waxing)ctx.arc(cx,cy,rr,-Math.PI/2,Math.PI/2,false);
   else ctx.arc(cx,cy,rr,Math.PI/2,-Math.PI/2,false);
   ctx.fill();
   ctx.beginPath();ctx.ellipse(cx,cy,Math.max(0.1,a0),rr,0,0,TAU);
   ctx.fillStyle=(f>0.5)?litG:rgba([64,70,92],1);
   ctx.fill();
   /* بحار القمر وفوهات: بس على الجزء المضيء */
   if(f>0.06){
    const r2=rnd(9182);
    ctx.globalAlpha=cl(f*1.15,0,1);
    for(let i=0;i<5;i++){
     const mx=cx+(r2()-0.5)*rr*1.2, my=cy+(r2()-0.5)*rr*1.2;
     const mr=rr*(0.16+r2()*0.20);
     ctx.fillStyle="rgba(150,158,178,.55)";
     ctx.beginPath();ctx.ellipse(mx,my,mr,mr*(0.7+r2()*0.5),r2()*3,0,TAU);ctx.fill();
    }
    for(let i=0;i<7;i++){
     const cx2=cx+(r2()-0.5)*rr*1.5, cy2=cy+(r2()-0.5)*rr*1.5;
     const cr=rr*(0.045+r2()*0.075);
     ctx.fillStyle="rgba(178,186,206,.65)";
     ctx.beginPath();ctx.arc(cx2,cy2,cr,0,TAU);ctx.fill();
     ctx.strokeStyle="rgba(232,238,252,.5)";ctx.lineWidth=Math.max(0.6,cr*0.30);
     ctx.beginPath();ctx.arc(cx2,cy2,cr*0.92,Math.PI*0.9,Math.PI*1.9);ctx.stroke();
    }
    ctx.globalAlpha=1;
   }
   ctx.restore();
  };
  if(sun.isDay&&elev>0.03){
   const cx=lerp(w*0.08,w*0.92,sun.dayK), cy=horizon*(1-elev*0.80);
   /* شريط ضباب دافي عند الأفق بيقوى لما الشمس تنزل */
   const bandA=0.10+0.42*(1-elev);
   const bg=ctx.createLinearGradient(0,horizon-h*0.16,0,horizon+h*0.05);
   bg.addColorStop(0,rgba(sunCol,0));
   bg.addColorStop(0.72,rgba(sunCol,bandA));
   bg.addColorStop(1,rgba(sunCol,0));
   ctx.fillStyle=bg;ctx.fillRect(0,horizon-h*0.16,w,h*0.21);
   /* توهج أوسع حوالين الشمس لما تكون واطية */
   const gl=ctx.createRadialGradient(cx,cy,sunR*0.5,cx,horizon+h*0.10,w*0.75);
   gl.addColorStop(0,rgba(sunCol,0.10+0.30*(1-elev)));
   gl.addColorStop(1,rgba(sunCol,0));
   ctx.fillStyle=gl;ctx.fillRect(0,0,w,horizon+h*0.12);
   drawSun(cx,cy,sunR);
  }else if(sun.moonUp>0.03){
   const cx=lerp(w*0.10,w*0.90,sun.moonX), cy=horizon*(1-sun.moonUp*0.72);
   drawMoon(cx,cy,sunR*0.78,hour);
  }
  window.__moonXY=moonXY;
  /* سحاب */
  drawClouds(ctx,P,t,w,h,q,sky);

  /* أرض + طريق + جنبات */
  drawGround(ctx,P,t,w,h,sky,proj,q);
  drawGeo(ctx,P,t,w,h,sky,proj,q);
  if(n(P.rail,0)>0.5)drawRailTrack(ctx,P,t,w,h,sky,proj,q);

  /* شارع حي: عربيات ودراجات ومشاة في قائمة واحدة من الأبعد للأقرب */
  const busy=cl(n(P.streetBusy,1),0,3);
  /* محاكاة الحركة: فرملة وتباعد حقيقي بدل التزحيح */
  simStep(P,q,t);
  const actors=[];
  const carsN=Math.max(0,Math.round(n(P.cars,4)));
  for(let i=0;i<carsN;i++){
   const car=vehicle(P,i);
   car.z0=6+car.slot*(q.far*0.40)+(car.away?0:q.far*0.13);
   car.variant=i%3;
   actors.push({type:"car",car,z:wrapZ(carZ(car,t),q.far)});
  }
  if(accOn(P))for(const idx of [900,901,902]){const car=vehicle(P,idx);car.variant=0;actors.push({type:"car",car,z:0})}
  {
   const plan=trainPlan(P,q);
   for(const pl of plan){
    const tc=pl.tc;
    for(let c2=0;c2<pl.cars;c2++){
     actors.push({type:"train",tc,ci:c2,z:wrapZ(tc.z0+tc.dir*tc.v0*t-c2*tc.carLen*tc.dir,q.far)});
    }
   }
  }
  if(n(P.bridge,0)>0.5){
   const bN=Math.max(1,Math.round(n(P.bridgeN,1)));
   for(let i=0;i<bN;i++){
    const zb=bridgeZ(P,i);
    if(zb>q.far*0.96)continue;
    actors.push({type:"bridge",z:zb});
   }
  }
  if(n(P.bikes,1)>0.5){
   const bN=Math.max(0,Math.round(n(P.bikesN,4)*busy));
   const bDir=cl(n(P.bikesDir,0),0,360)*Math.PI/180;
   const mixK=cl(n(P.bikeMix,.5),0,1);
   for(let i=0;i<bN;i++){
    const b=bike(P,i,bDir,mixK);
    actors.push({type:"bike",b,z:wrapZ(b.z0-b.dir*b.v0*t,q.far)});
   }
  }
  if(n(P.peds,1)>0.5){
   const want=Math.max(0,Math.round(n(P.pedsN,10)*busy));
   const pDir=cl(n(P.pedsDir,0),0,360)*Math.PI/180;
   const dens=Math.max(0.15,cl(n(P.pedsDensity,1),0,3));
   const near=[];
   for(let i=0;i<want*3&&near.length<want;i++){
    const pd=pedestrian(P,i,t,pDir,dens,q.far);
    pd.id=i;
    near.push({type:"ped",pd,z:pd.z});
   }
   near.sort((a,b)=>a.z-b.z);
   const selNear=near.slice(0,Math.min(want,q.pedMax));
  if(accOn(P)){const pd9=pedestrian(P,900,t,pDir,dens,q.far);pd9.id=900;selNear.push({type:"ped",pd:pd9,z:pd9.z})}
  for(const it of selNear){
   const pd=it.pd;
   if(pd.cross){
    const s2=SIM.ped.get(pd.id);
    pd.spd=s2?s2.v:pd.sp*0.9;
    const right=(pd.side<0&&pd.dirn>0)||(pd.side>0&&pd.dirn<0);
    const base=right?Math.PI/2:-Math.PI/2;
    const kk=cl((0.10-Math.min(pd.tri,1-pd.tri))/0.10,0,1);
    pd.head=base+kk*Math.PI*(base>0?1:-1);
   }else{pd.spd=pd.sp;pd.head=pd.away?0:Math.PI}
   if(pd.id===900&&pd.fall>0){pd.head=Math.PI;pd.spd=0}
   actors.push(it);
  }
  }
  /* جسم لكل كيان، وبعدين منع التراكب، وبعد كده الإسقاط */
  for(const it of actors){
   if(it.type==="car"||it.type==="bike"){
    const s2=SIM.veh.get(it.type==="car"?"c"+it.car.i:"b"+it.b.i);
    if(s2){it.z=s2.z;it.brake=s2.brake;it.vv=s2.v;if(s2.hid)it.skip=true}
   }else if(it.type==="train"){
    const s2=SIM.veh.get("t"+it.tc.i);
    if(s2)it.z=wrapZ(s2.z-it.ci*it.tc.carLen*it.tc.dir,q.far);
   }
  }
  const bodies=[];
  for(const it of actors){if(it.skip)continue;const bd=bodyOf(P,it);if(bd){if(it.brake)bd.brake=true;it.bd=bd;bodies.push(bd)}}
  resolveBodies(bodies);
  for(const it of actors){if(it.bd&&it.type==="ped")it.pd.xf=it.bd.lat/4}
  const live=[];
  for(const it of actors){
   if(it.skip)continue;
   if(it.bd)it.z=it.bd.z;
   it.z=wrapZ(it.z,q.far);   /* نعيد تدوير الجسم حوالين الكاميرا قبل الرسم */
   if(it.type==="ped")it.pd.z=it.z;   /* الشخص بيرسم أجزاءه بنفسه بـ proj فلازم يشوف نفس العمق المطلق */
   const pr=proj(it.z);
   /* قصّ قريب بالحجم: أي جسم هيطلع أطول من الكادر بيتشال بدل ما يبقى عمود بيغطّي الشاشة.
      المقياس ده بيغطّي كل الأنواع (عربية، عجلة، شخص) مش عمق واحد ثابت. */
   if(pr.q<0.012||pr.q>0.93)continue;
   if(pr.scale*2.2>h*0.92)continue;
   it.pr=pr;live.push(it);
  }
  live.sort((a,b)=>b.z-a.z);
  const overlaps=countOverlaps(bodies);
  window.__dbg={carsN,act:live.length,bodies:bodies.length,overlaps,braking:bodies.filter(x=>x.brake).length,far:q.far,pedMax:q.pedMax,busy};
  for(const it of live){
   if(it.type==="car"){
    /* الجاية: دخانها أبعد فبيترسم قبلها. البعيدة: دخانها أقرب فبيترسم بعدها */
    if(!it.car.away)drawSmoke(ctx,P,t,it.car,it.pr,q,sky);
    drawCar(ctx,it.car,it.pr,sky,t,w,sun.isDay?(sun.dayK):sun.moonX);
    if(it.car.kind==="ambulance"||it.car.kind==="police")drawEmergency(ctx,it.car,it.pr,sky,t);
    if(it.car.away)drawSmoke(ctx,P,t,it.car,it.pr,q,sky);
   }else if(it.type==="train"){
    drawTrainCar(ctx,it.tc,it.ci,it.pr,sky,t,w,P,q,it.z,proj);
   }else if(it.type==="bridge"){
    drawBridge(ctx,P,it.pr,sky,w,q);
   }else if(it.type==="bike"){
    drawBike(ctx,it.b,it.pr,sky,t,w);
   }else{
    drawPed(ctx,it.pd,it.pr,sky,t,q,proj);
   }
  }

  /* زرار الديبج: أجسام الكيانات + عدّ التراكبات */
  if(n(P.debug,0)>0.5){
   drawBodies(ctx,P,bodies,w,h,proj);
   const ok=overlaps===0;
   ctx.save();
   ctx.fillStyle="rgba(8,12,16,.74)";ctx.fillRect(w*0.02,h*0.028,w*0.34,h*0.072);
   ctx.fillStyle=ok?"#7dffb0":"#ff8f8f";
   ctx.font="600 "+Math.round(h*0.026)+"px system-ui,sans-serif";
   ctx.textAlign="left";ctx.textBaseline="middle";
   ctx.fillText("bodies "+bodies.length+"   overlaps "+overlaps+"   braking "+bodies.filter(x=>x.brake).length,w*0.033,h*0.064);
   ctx.restore();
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
