/* Goby mon — كارت 3D: وش الكارت نفسه بيتلف في الفراغ، والنص والصورة مطبوعين عليه.
   السلسلة حلقات 3D متوصلة بنقطة التعليق، والكارت يتمرجح ببندول (جاذبية + تخميد + زيادة).
   كل حاجة دالة نقية في الوقت: المعاينة والتصدير نفس الصورة. */
(function(){
 if(window.CARD3D)return;
 const TAU=Math.PI*2, DEG=Math.PI/180;
 const n=(v,d)=>{v=+v;return isFinite(v)?v:d};
 const cl=(v,a,b)=>v<a?a:(v>b?b:v);

 /* البندول: تكامل بخطوة ثابتة من الصفر — نفس النتيجة كل مرة */
 function swing(d,t){
  const L=Math.max(.10,n(d.len,.42));
  const amp=cl(n(d.swAmp,1),0,3), spd=cl(n(d.swSpd,1),0,4), dk=cl(n(d.swDamp,.5),0,1);
  const damp=0.35+(1-dk)*3.4;
  let th=n(d.angle0,0)*DEG, om=0;
  const dt=1/120, steps=Math.min(1500,Math.max(0,Math.round((t||0)/dt)));
  for(let i=0;i<steps;i++){
   const tt=i*dt;
   const drive=amp*2.2*Math.sin(tt*spd*2.1+0.6);
   const acc=-(9.81/L)*Math.sin(th)-damp*om+drive;
   om+=acc*dt; th+=om*dt;
  }
  return th;
 }

 function draw(g,c,t,w,h){
  if(!window.CARDS||!CARDS.face)return;
  const d=Object.assign({},c.card||{});
  const fac=CARDS.face(c,t,w,h);
  const R=fac.rect;
  if(!R)return;
  const bw=R.w, bh=R.h, src=fac.cv;
  const th=swing(d,t);
  const roll=th*(cl(n(d.rollK,1),0,2));
  const yawA=cl(n(d.rotY,0),0,80)*DEG;
  const yawSpd=n(d.rotSpd,.6), dir=(n(d.rotDir,1)>=0?1:-1);
  const yaw=yawA*Math.sin((t||0)*yawSpd*1.6)*dir+cl(n(d.yaw0,0),-80,80)*DEG;
  const pitch=cl(n(d.tiltX,0),-70,70)*DEG;
  const ax=(R.ax!=null)?R.ax:(n(c.p&&c.p.x,.5)*w);
  const topY=(R.ay!=null)?R.ay:(n(d.top,.055)*h);
  const hangLen=(R.cy!=null&&R.ay!=null)?Math.max(20,R.cy-R.ay):n(d.len,.42)*h;
  const cx=ax+Math.sin(th)*hangLen, cy=topY+Math.cos(th)*hangLen;
  const foc=Math.max(w,h)*1.6;
  let K=1;
  const P=(lx,ly)=>{
   const x1=lx*Math.cos(yaw), z1=-lx*Math.sin(yaw);
   const y2=ly*Math.cos(pitch)-z1*Math.sin(pitch), z2=ly*Math.sin(pitch)+z1*Math.cos(pitch);
   const x3=x1*Math.cos(roll)-y2*Math.sin(roll), y3=x1*Math.sin(roll)+y2*Math.cos(roll);
   const k=foc/(foc+z2);
   return {x:cx+x3*k, y:cy+y3*k, k:k};
  };
  /* ملاءمة: لو الكارت المايل خرج عن الكادر بنصغّره لحد ما يدخل */
  (function(){
   const pts=[[-bw/2,0],[bw/2,0],[bw/2,bh],[-bw/2,bh]];
   for(let it=0;it<10;it++){
    let mnx=1e9,mny=1e9,mxx=-1e9,mxy=-1e9;
    for(const [lx,ly] of pts){const q=P(lx*K,ly*K);mnx=Math.min(mnx,q.x);mxx=Math.max(mxx,q.x);mny=Math.min(mny,q.y);mxy=Math.max(mxy,q.y)}
    const fx=(w*0.96)/(mxx-mnx), fy=(h*0.97)/(mxy-mny), fl=(w*0.03)/(Math.min(mnx,mxx)===0?1:Math.min(mnx+1e-6,1));
    let need=1;
    if(mxx>w*0.97||mnx<w*0.03)need=Math.min(need,fx);
    if(mxy>h*0.97)need=Math.min(need,fy);
    if(need>=0.999)break;
    K*=Math.max(0.5,need*0.97);
   }
  })();
  /* ظل */
  if(d.shadow){
   g.save();g.globalAlpha=.30*cl(n(d.shadow,1),0,1.6);g.filter="blur("+Math.max(2,w*.014)+"px)";g.fillStyle="#000";
   g.beginPath();g.ellipse(cx+Math.sin(th)*bh*.25,cy+bh*1.02,bw*.44,bh*.05,0,0,TAU);g.fill();g.restore();
  }
  /* السلسلة: حلقات حقيقية متوصلة من نقطة التعليق لحد حرف الكارت */
  const dist=Math.hypot(cx-ax,cy-topY);
  const flex=cl(n(d.chainFlex,.6),0,1);
  const linkW=Math.max(6,bw*0.072);
  const links=Math.max(3,Math.min(44,Math.round(dist/Math.max(5,linkW*0.72))));
  const tan=Math.atan2(cy-topY,cx-ax);
  for(let i=0;i<links;i++){
   const u=(i+.5)/links;
   const sag=flex*dist*0.13*Math.sin(u*Math.PI);
   const px=ax+(cx-ax)*u+sag*0.30, py=topY+(cy-topY)*u+sag;
   const lw=linkW*(1-u*0.10);
   const wide=(i%2===0);
   const rx0=wide?lw*0.60:lw*0.22, ry0=wide?lw*0.30:lw*0.44;
   g.save();g.translate(px,py);g.rotate(tan);
   g.lineWidth=Math.max(1.8,lw*0.20);g.strokeStyle="rgba(108,110,118,.98)";
   g.beginPath();g.ellipse(0,0,rx0,ry0,0,0,TAU);g.stroke();
   g.lineWidth=Math.max(.7,lw*0.06);g.strokeStyle="rgba(240,242,246,.9)";
   g.beginPath();g.ellipse(0,-ry0*0.12,rx0*0.86,ry0*0.72,0,Math.PI*1.02,Math.PI*1.92);g.stroke();
   g.restore();
  }
  /* حلقة التعليق على حرف الكارت */
  g.save();g.translate(cx,cy);
  g.lineWidth=Math.max(1.6,linkW*0.20);g.strokeStyle="rgba(128,130,136,.95)";
  g.beginPath();g.ellipse(0,0,linkW*0.34,linkW*0.24,0,0,TAU);g.stroke();g.restore();
  /* خلفية ورق قبل الشرائح: تسدّ أي خط رفيع بين الشرائح */
  (function(){
   const b00=P(-bw*K/2,0), b10=P(bw*K/2,0), b11=P(bw*K/2,bh*K), b01=P(-bw*K/2,bh*K);
   g.save();g.fillStyle=d.panel||"#f4f1ea";
   g.beginPath();g.moveTo(b00.x,b00.y);g.lineTo(b10.x,b10.y);g.lineTo(b11.x,b11.y);g.lineTo(b01.x,b01.y);g.closePath();g.fill();g.restore();
  })();
  /* وش الكارت: شرائح مضروبة في المنظور — النص والصورة على السطح مش طبقة فوقه */
  const N=Math.max(12,Math.min(34,Math.round(bw/13)));
  for(let i=0;i<N;i++){
   const x0=R.x+(bw*i)/N, x1=R.x+(bw*(i+1))/N;
   const ov=1.6;                                  /* تداخل بسيط بين الشرائح عشان مايبانش خط فاصل */
   const sx0=Math.max(R.x,x0-ov), sx1=Math.min(R.x+bw,x1+ov);
   const lx0=sx0-(R.x+bw/2), lx1=sx1-(R.x+bw/2);
   const p00=P(lx0*K,0), p10=P(lx1*K,0), p01=P(lx0*K,bh*K), p11=P(lx1*K,bh*K);
   const sw=Math.max(1,sx1-sx0), sh=bh;
   const a=(p10.x-p00.x)/sw, b=(p10.y-p00.y)/sw;
   const cc=(p01.x-p00.x)/(bh*K), dd=(p01.y-p00.y)/(bh*K);
   const e=p00.x-a*sx0-cc*R.y, f=p00.y-b*sx0-dd*R.y;
   g.save();
   g.setTransform(a,b,cc,dd,e,f);
   g.drawImage(src,sx0,R.y,sw,sh,sx0,R.y,sw,sh);
   g.restore();
  }
  /* حرف الكارت: خط رفيع يبيّن السماكة */
  const q00=P(-bw*K/2,0), q10=P(bw*K/2,0), q11=P(bw*K/2,bh*K), q01=P(-bw*K/2,bh*K);
  g.save();g.lineWidth=Math.max(1,w*.0018);g.strokeStyle="rgba(0,0,0,.22)";
  g.beginPath();g.moveTo(q00.x,q00.y);g.lineTo(q10.x,q10.y);g.lineTo(q11.x,q11.y);g.lineTo(q01.x,q01.y);g.closePath();g.stroke();
  g.restore();
 }
 window.CARD3D={draw:draw,swing:swing};
})();
