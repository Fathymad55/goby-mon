/* draw.js — محرك الرسم بالكود: جرافيكس متولّد بالكود بالكامل (مفيش صور ولا أصول خارجية).
   كل ستايل دالة بترسم على الكانفس في أي لحظة زمنية، فبيشتغل في المعاينة والتصدير بنفس الكود.
   جاليري بفئات وبحث ومفضلة، والضغط على أي ستايل بيضيفه كليب على التايم لاين. */
(function(){
 /* الموديولات اللي قبلنا (patches في آخر app.js) بتعمل window.DRAW={render} قبل ما نوصل،
    فالحارس القديم كان بيرجع من هنا وبيقتل الجاليري وDRAW.register — وأي موديول بعده (viz، إلخ)
    كان بيرمي استثناء ويوقف باقي الحزمة (remux وSTC وغيرهم). الحارس بقى على register نفسه،
    والـrender القديم بيتسلسل بعد بتاعنا عشان باتشات dubframe/gshape تفضل شغالة. */
 if(window.DRAW&&window.DRAW.register)return;
 const __PREVDRAW=(window.DRAW&&window.DRAW.render)||null;
 const G={};
 const CATS={shape:"أشكال هندسية",line:"خطوط وشبكات",part:"جزيئات وضوء",pat:"أنماط",fx:"حبيبات وتشويه",viz:"فيجوالايزرز"};
 function add(id,n,cat,fn,def){G[id]={id,n,cat,fn,def:def||{}}}
 const TAU=Math.PI*2;
 function prng(s){let x=s|0||1;return()=>{x^=x<<13;x^=x>>>17;x^=x<<5;return((x>>>0)%100000)/100000}}
 /* 1 */
 add("waves","موجات مائية","shape",(x,w,h,t,P)=>{
  const n=7,cols=[P.c1,P.c2];
  for(let i=0;i<n;i++){
   const y=h*(.18+i*.11)+Math.sin(t*(.7+i*.12)+i)*h*.035;
   x.beginPath();x.moveTo(0,y);
   for(let px=0;px<=w;px+=Math.max(6,w/60)){const yy=y+Math.sin(px/w*TAU*(1.2+i*.35)+t*(1.1+i*.2))*h*.03;x.lineTo(px,yy)}
   x.lineTo(w,h);x.lineTo(0,h);x.closePath();
   x.globalAlpha=(.10+.06*(n-i)/n);x.fillStyle=cols[i%2];x.fill();
  }
  x.globalAlpha=1;
 });
 /* 2 */
 add("grid","شبكة منظورية","line",(x,w,h,t,P)=>{
  const hy=h*.55,van=w*.5;x.strokeStyle=P.c1;x.lineWidth=Math.max(1,w/900);x.globalAlpha=.5;
  for(let i=-10;i<=10;i++){x.beginPath();x.moveTo(van+i*w*.06,hy);x.lineTo(van+i*w*.42,h);x.stroke()}
  for(let k=0;k<14;k++){
   const f=((k/14)+(t*.18)%(1/14));const y=hy+Math.pow(f,2.2)*(h-hy);
   x.globalAlpha=.18+.5*f;x.beginPath();x.moveTo(0,y);x.lineTo(w,y);x.stroke();
  }
  x.globalAlpha=1;
 });
 /* 3 */
 add("particles","جزيئات طائرة","part",(x,w,h,t,P)=>{
  const r=prng(7),n=Math.round(40+120*(P.den??.5));
  for(let i=0;i<n;i++){
   const sp=.15+r()*.5,sz=(.6+r()*2.4)*w/700;
   const px=(r()*w+t*sp*w*.06)%w,py=(r()*h-t*sp*h*.04+h*2)%h;
   x.globalAlpha=.25+r()*.6;x.fillStyle=i%3?P.c1:P.c2;
   x.beginPath();x.arc(px,py,sz,0,TAU);x.fill();
  }
  x.globalAlpha=1;
 });
 /* 4 */
 add("rings","دوائر نابضة","shape",(x,w,h,t,P)=>{
  const cx=w*.5,cy=h*.5,mx=Math.min(w,h);
  for(let i=0;i<6;i++){
   const f=((t*.35+i/6)%1),rr=mx*(.08+f*.62);
   x.globalAlpha=(1-f)*.55;x.strokeStyle=i%2?P.c1:P.c2;x.lineWidth=Math.max(1.5,mx*.006*(1-f)+.6);
   x.beginPath();x.arc(cx,cy,rr,0,TAU);x.stroke();
  }
  x.globalAlpha=1;
 });
 /* 5 */
 add("bars","أشرطة قطرية","line",(x,w,h,t,P)=>{
  const gap=Math.max(14,w/26),sl=w*.9;
  x.save();x.translate(w/2,h/2);x.rotate(-.42);x.translate(-w/2,-h/2);
  for(let i=-4;i<Math.ceil((w+h)/gap)+4;i++){
   const xx=i*gap+((t*60)%gap);
   x.globalAlpha=.10+(((i%4)+4)%4)*.05;x.fillStyle=i%2?P.c1:P.c2;
   x.fillRect(xx,-h,Math.max(2,gap*.35),h*3);
  }
  x.restore();x.globalAlpha=1;
 });
 /* 6 */
 add("blobs","ضوء ناعم","part",(x,w,h,t,P)=>{
  for(let i=0;i<4;i++){
   const cx=w*(.5+Math.sin(t*.6+i*1.7)*.32),cy=h*(.5+Math.cos(t*.45+i*2.1)*.3),rr=Math.min(w,h)*(.22+.06*i);
   const g=x.createRadialGradient(cx,cy,0,cx,cy,rr);
   g.addColorStop(0,i%2?P.c1:P.c2);g.addColorStop(1,"rgba(0,0,0,0)");
   x.globalAlpha=.32;x.fillStyle=g;x.beginPath();x.arc(cx,cy,rr,0,TAU);x.fill();
  }
  x.globalAlpha=1;
 });
 /* 7 */
 add("contour","خطوط كنتور","line",(x,w,h,t,P)=>{
  const cx=w*.5,cy=h*.5,mx=Math.min(w,h);
  x.strokeStyle=P.c1;x.lineWidth=Math.max(1,w/800);
  for(let k=0;k<10;k++){
   const rr=mx*(.12+k*.055)+Math.sin(t*1.2+k*.5)*mx*.012;
   x.globalAlpha=.18+.05*k;x.beginPath();
   for(let a=0;a<=TAU+.01;a+=.12){const rr2=rr*(1+Math.sin(a*3+t)*.09);const px=cx+Math.cos(a)*rr2,py=cy+Math.sin(a)*rr2;k?a?x.lineTo(px,py):x.moveTo(px,py):x.moveTo(px,py)}
   x.stroke();
  }
  x.globalAlpha=1;
 });
 /* 8 */
 add("mesh","شبكة مثلثات","line",(x,w,h,t,P)=>{
  const r=prng(21),cols=6,rows=4;
  const pts=[];for(let j=0;j<=rows;j++)for(let i=0;i<=cols;i++){
   const jx=(r()-.5)*w*.05,jy=(r()-.5)*h*.05;
   pts.push([w*i/cols+jx+Math.sin(t*.8+i+j)*w*.008,h*j/rows+jy+Math.cos(t*.6+i*2+j)*h*.008]);
  }
  x.strokeStyle=P.c1;x.lineWidth=Math.max(1,w/1000);x.globalAlpha=.55;
  for(let j=0;j<rows;j++)for(let i=0;i<cols;i++){
   const a=pts[j*(cols+1)+i],b=pts[j*(cols+1)+i+1],c2=pts[(j+1)*(cols+1)+i],d=pts[(j+1)*(cols+1)+i+1];
   x.beginPath();x.moveTo(a[0],a[1]);x.lineTo(b[0],b[1]);x.lineTo(d[0],d[1]);x.closePath();x.stroke();
   x.beginPath();x.moveTo(a[0],a[1]);x.lineTo(c2[0],c2[1]);x.lineTo(d[0],d[1]);x.closePath();x.stroke();
  }
  x.globalAlpha=1;
 });
 /* 9 */
 add("rays","أشعة دائرية","part",(x,w,h,t,P)=>{
  const cx=w*.5,cy=h*.5,R=Math.hypot(w,h),n=28;
  x.save();x.translate(cx,cy);x.rotate(t*.25);
  for(let i=0;i<n;i++){
   const a=i/n*TAU,lw=TAU/n*.42;
   x.globalAlpha=.10+((i%3===0)?.12:0);x.fillStyle=i%2?P.c1:P.c2;
   x.beginPath();x.moveTo(0,0);x.arc(0,0,R,a,a+lw);x.closePath();x.fill();
  }
  x.restore();x.globalAlpha=1;
 });
 /* 10 */
 add("grain","حبيبات فيلم","fx",(x,w,h,t,P)=>{
  const r=prng(Math.floor(t*24)+11),n=Math.round(1200+2600*(P.den??.5));
  x.globalAlpha=.16;
  for(let i=0;i<n;i++){x.fillStyle=r()>.5?"#fff":"#000";x.fillRect(r()*w,r()*h,Math.max(1,w/900),Math.max(1,w/900))}
  x.globalAlpha=1;
 });
 /* 11 */
 add("islamic","نمط هندسي إسلامي","pat",(x,w,h,t,P)=>{
  const s=Math.max(28,Math.min(w,h)/8),off=(t*10)%s;
  x.strokeStyle=P.c1;x.lineWidth=Math.max(1,w/900);x.globalAlpha=.42;
  for(let gy=-1;gy*s<h+s;gy++)for(let gx=-1;gx*s<w+s;gx++){
   const cx=gx*s+off+s/2,cy=gy*s+off+s/2;
   x.beginPath();
   for(let k=0;k<8;k++){const a=k/8*TAU-Math.PI/8;const px=cx+Math.cos(a)*s*.42,py=cy+Math.sin(a)*s*.42;k?x.lineTo(px,py):x.moveTo(px,py)}
   x.closePath();x.stroke();
   x.beginPath();x.arc(cx,cy,s*.12,0,TAU);x.stroke();
  }
  x.globalAlpha=1;
 });
 /* 12 */
 add("audiobars","موجة صوت","fx",(x,w,h,t,P)=>{
  const n=48,bw=w/n*.62,gap=w/n;
  for(let i=0;i<n;i++){
   const v=Math.abs(Math.sin(t*2.4+i*.35)*Math.cos(t*.9+i*.12))*.8+.06;
   const bh=v*h*.42;
   x.globalAlpha=.75;x.fillStyle=i%2?P.c1:P.c2;
   x.fillRect(i*gap+w*.02,(h-bh)/2,bw,bh);
  }
  x.globalAlpha=1;
 });

 /* ---------- الدفعة التانية: لحد 34 ستايل ---------- */
 /* 13 */
 add("spiral","دوامة","shape",(x,w,h,t,P)=>{
  const cx=w*.5,cy=h*.5,mx=Math.min(w,h);x.strokeStyle=P.c1;x.lineWidth=Math.max(1.2,w/700);
  for(let k=0;k<3;k++){
   x.globalAlpha=.35;x.beginPath();
   for(let a=0;a<TAU*4;a+=.08){const rr=mx*.04+a*mx*.012;const px=cx+Math.cos(a+t*(1+k*.2))*(rr*(1+k*.12)),py=cy+Math.sin(a+t*(1+k*.2))*(rr*(1+k*.12));a?x.lineTo(px,py):x.moveTo(px,py)}
   x.stroke();
  }
  x.globalAlpha=1;
 });
 /* 14 */
 add("checker","شطرنج متحرك","pat",(x,w,h,t,P)=>{
  const n=8,s=w/n,off=(t*s*.4)%(s*2);
  for(let j=-1;j<n+2;j++)for(let i=-1;i<n+2;i++){
   if((i+j)%2)continue;
   x.globalAlpha=.22;x.fillStyle=P.c1;x.fillRect(i*s+off,j*s,s,s);
  }
  x.globalAlpha=1;
 });
 /* 15 */
 add("drops","قطرات ماء","part",(x,w,h,t,P)=>{
  const r=prng(31);
  for(let i=0;i<7;i++){
   const cx=r()*w,cy=r()*h,ph=(t*.5+r())%1,rr=Math.min(w,h)*(.03+ph*.16);
   x.globalAlpha=(1-ph)*.5;x.strokeStyle=P.c1;x.lineWidth=Math.max(1,w/900);
   x.beginPath();x.arc(cx,cy,rr,0,TAU);x.stroke();
  }
  x.globalAlpha=1;
 });
 /* 16 */
 add("horizon","أفق متوهج","part",(x,w,h,t,P)=>{
  const y=h*(.62+Math.sin(t*.5)*.03),g=x.createLinearGradient(0,y-h*.3,0,y+h*.3);
  g.addColorStop(0,"rgba(0,0,0,0)");g.addColorStop(.5,P.c1);g.addColorStop(1,"rgba(0,0,0,0)");
  x.globalAlpha=.55;x.fillStyle=g;x.fillRect(0,y-h*.3,w,h*.6);
  x.globalAlpha=.9;x.strokeStyle=P.c2;x.lineWidth=Math.max(1,w/700);
  x.beginPath();for(let px=0;px<=w;px+=w/40){const yy=y+Math.sin(px/w*TAU*2+t)*h*.008;px?x.lineTo(px,yy):x.moveTo(px,yy)}x.stroke();
  x.globalAlpha=1;
 });
 /* 17 */
 add("snow","عاصفة ثلج","part",(x,w,h,t,P)=>{
  const r=prng(53),n=Math.round(60+120*(P.den??.5));
  for(let i=0;i<n;i++){
   const sp=.2+r()*.7,sz=(.8+r()*2)*w/800;
   const px=(r()*w+Math.sin(t*1.4+i)*w*.02+w)%w,py=(r()*h+t*sp*h*.12)%h;
   x.globalAlpha=.35+r()*.55;x.fillStyle="#fff";x.beginPath();x.arc(px,py,sz,0,TAU);x.fill();
  }
  x.globalAlpha=1;
 });
 /* 18 */
 add("rain","مطر","line",(x,w,h,t,P)=>{
  const r=prng(71),n=Math.round(50+90*(P.den??.5));
  x.strokeStyle=P.c1;x.lineWidth=Math.max(1,w/1100);
  for(let i=0;i<n;i++){
   const sp=.6+r()*.9,px=r()*w,py=((r()*h)+t*sp*h*.5)%h,ln=h*(.03+r()*.05);
   x.globalAlpha=.25+r()*.4;x.beginPath();x.moveTo(px,py);x.lineTo(px-w*.004,py+ln);x.stroke();
  }
  x.globalAlpha=1;
 });
 /* 19 */
 add("venn","دوائر متداخلة","shape",(x,w,h,t,P)=>{
  x.globalCompositeOperation="screen";
  for(let i=0;i<3;i++){
   const cx=w*(.5+Math.cos(t*.7+i*TAU/3)*.16),cy=h*(.5+Math.sin(t*.7+i*TAU/3)*.16),rr=Math.min(w,h)*.24;
   x.globalAlpha=.4;x.fillStyle=i%2?P.c1:P.c2;x.beginPath();x.arc(cx,cy,rr,0,TAU);x.fill();
  }
  x.globalCompositeOperation="source-over";x.globalAlpha=1;
 });
 /* 20 */
 add("soundlines","موجات صوتية","line",(x,w,h,t,P)=>{
  for(let k=0;k<9;k++){
   const y=h*(.2+k*.075);x.strokeStyle=k%2?P.c1:P.c2;x.lineWidth=Math.max(1,w/900);x.globalAlpha=.45;
   x.beginPath();
   for(let px=0;px<=w;px+=w/70){const a=px/w*TAU*(2+k*.3);const yy=y+Math.sin(a+t*(2+k*.25))*h*.012*(1+k*.2);px?x.lineTo(px,yy):x.moveTo(px,yy)}
   x.stroke();
  }
  x.globalAlpha=1;
 });
 /* 21 */
 add("rects","مستطيلات","shape",(x,w,h,t,P)=>{
  const r=prng(97),n=14;
  for(let i=0;i<n;i++){
   const px=r()*w,py=r()*h,bw=w*(.04+r()*.14),bh=h*(.03+r()*.12);
   const ph=(t*.25+r())%1;
   x.globalAlpha=.10+.25*(1-ph);x.fillStyle=i%2?P.c1:P.c2;
   x.fillRect(px,py,bw*(1+ph*.3),bh*(1+ph*.3));
  }
  x.globalAlpha=1;
 });
 /* 22 */
 add("constellation","نقاط متصلة","line",(x,w,h,t,P)=>{
  const r=prng(113),n=26,pts=[];
  for(let i=0;i<n;i++)pts.push([r()*w+Math.sin(t*.4+i)*w*.012,r()*h+Math.cos(t*.35+i)*h*.012]);
  x.fillStyle=P.c2;x.globalAlpha=.85;
  pts.forEach(p=>{x.beginPath();x.arc(p[0],p[1],Math.max(1.2,w/600),0,TAU);x.fill()});
  x.strokeStyle=P.c1;x.lineWidth=Math.max(.8,w/1400);x.globalAlpha=.3;
  for(let i=0;i<n;i++)for(let j=i+1;j<n;j++){
   const d=Math.hypot(pts[i][0]-pts[j][0],pts[i][1]-pts[j][1]);
   if(d<Math.min(w,h)*.22){x.globalAlpha=.3*(1-d/(Math.min(w,h)*.22));x.beginPath();x.moveTo(pts[i][0],pts[i][1]);x.lineTo(pts[j][0],pts[j][1]);x.stroke()}
  }
  x.globalAlpha=1;
 });
 /* 23 */
 add("gradient","تدرج متحرك","shape",(x,w,h,t,P)=>{
  const a=t*.5,g=x.createLinearGradient(0,0,w*Math.cos(a),h*Math.sin(a));
  g.addColorStop(0,P.c1);g.addColorStop(1,P.c2);
  x.globalAlpha=.45;x.fillStyle=g;x.fillRect(0,0,w,h);x.globalAlpha=1;
 });
 /* 24 */
 add("fractal","كسور فراكتال","line",(x,w,h,t,P)=>{
  x.strokeStyle=P.c1;x.lineWidth=Math.max(1,w/1000);
  const tri=(ax,ay,bx,by,cx2,cy2,d)=>{
   if(d<=0){x.globalAlpha=.4;x.beginPath();x.moveTo(ax,ay);x.lineTo(bx,by);x.lineTo(cx2,cy2);x.closePath();x.stroke();return}
   const mx=(ax+bx)/2,my=(ay+by)/2,nx=(bx+cx2)/2,ny=(by+cy2)/2,ox=(ax+cx2)/2,oy=(ay+cy2)/2;
   tri(ax,ay,mx,my,ox,oy,d-1);tri(mx,my,bx,by,nx,ny,d-1);tri(ox,oy,nx,ny,cx2,cy2,d-1);
  };
  const wob=Math.sin(t*.8)*w*.01;
  tri(w*.5,h*.12+wob,w*.12,h*.9,w*.88,h*.9,3);x.globalAlpha=1;
 });
 /* 25 */
 add("tunnel","نفق دوائر","shape",(x,w,h,t,P)=>{
  const cx=w*.5,cy=h*.5,mx=Math.min(w,h);
  for(let i=0;i<10;i++){
   const f=((i/10)+t*.25)%1,rr=mx*(.06+Math.pow(f,1.6)*.7);
   x.globalAlpha=.5*(1-f);x.strokeStyle=i%2?P.c1:P.c2;x.lineWidth=Math.max(1,mx*.008*(1-f)+.5);
   x.beginPath();x.arc(cx,cy,rr,0,TAU);x.stroke();
  }
  x.globalAlpha=1;
 });
 /* 26 */
 add("silk","خيوط حرير","line",(x,w,h,t,P)=>{
  for(let k=0;k<5;k++){
   x.strokeStyle=k%2?P.c1:P.c2;x.globalAlpha=.3;x.lineWidth=Math.max(1.2,w/700);
   x.beginPath();
   for(let px=0;px<=w;px+=w/50){
    const f=px/w,yy=h*(.15+k*.16)+Math.sin(f*TAU*1.5+t*(1+k*.3))*h*.05+Math.cos(f*TAU*3+t*.7)*h*.02;
    px?x.lineTo(px,yy):x.moveTo(px,yy);
   }
   x.stroke();
  }
  x.globalAlpha=1;
 });
 /* 27 */
 add("dotmatrix","شبكة نقاط","pat",(x,w,h,t,P)=>{
  const s=Math.max(16,Math.min(w,h)/16),off=(t*14)%s;
  for(let gy=0;gy*s<h+s;gy++)for(let gx=0;gx*s<w+s;gx++){
   const pulse=.35+.65*Math.abs(Math.sin(t*2+gx*.4+gy*.3));
   x.globalAlpha=.25*pulse;x.fillStyle=P.c1;
   x.beginPath();x.arc(gx*s+off,gy*s+off,Math.max(1,s*.07),0,TAU);x.fill();
  }
  x.globalAlpha=1;
 });
 /* 28 */
 add("laser","شعاع ليزر","line",(x,w,h,t,P)=>{
  const y=h*(.5+Math.sin(t*1.3)*.28);
  const g=x.createLinearGradient(0,y-h*.06,0,y+h*.06);
  g.addColorStop(0,"rgba(0,0,0,0)");g.addColorStop(.5,P.c2);g.addColorStop(1,"rgba(0,0,0,0)");
  x.globalAlpha=.85;x.fillStyle=g;x.fillRect(0,y-h*.06,w,h*.12);
  x.globalAlpha=1;
 });
 /* 29 */
 add("ecg","نبض","line",(x,w,h,t,P)=>{
  x.strokeStyle=P.c1;x.lineWidth=Math.max(1.5,w/600);x.globalAlpha=.9;x.beginPath();
  const base=h*.6,amp=h*.16;
  for(let px=0;px<=w;px+=w/200){
   const ph=((px/w)*4 - t*1.2)%1;
   let v=0;
   if(ph>.42&&ph<.5)v=Math.sin((ph-.42)/.08*Math.PI);
   else if(ph>=.5&&ph<.56)v=-.45*Math.sin((ph-.5)/.06*Math.PI);
   const yy=base-v*amp;
   px?x.lineTo(px,yy):x.moveTo(px,yy);
  }
  x.stroke();x.globalAlpha=1;
 });
 /* 30 */
 add("torus","حلقات ثلاثية","shape",(x,w,h,t,P)=>{
  const cx=w*.5,cy=h*.5,mx=Math.min(w,h);
  for(let k=0;k<4;k++){
   x.globalAlpha=.4;x.strokeStyle=k%2?P.c1:P.c2;x.lineWidth=Math.max(2,mx*.012);
   x.save();x.translate(cx,cy);x.rotate(t*(.4+k*.15)+k);
   x.beginPath();x.ellipse(0,0,mx*(.28-k*.04),mx*(.11+k*.02),0,0,TAU);x.stroke();x.restore();
  }
  x.globalAlpha=1;
 });
 /* 31 */
 add("stripes","أشرطة أفقية","pat",(x,w,h,t,P)=>{
  const s=Math.max(10,h/26),off=(t*20)%(s*2);
  for(let i=-1;i*s<h+s*2;i++){
   x.globalAlpha=.14;x.fillStyle=i%2?P.c1:P.c2;
   x.fillRect(0,i*s+off,w,s*.7);
  }
  x.globalAlpha=1;
 });
 /* 32 */
 add("glow","جزيئات متوهجة","part",(x,w,h,t,P)=>{
  const r=prng(149),n=Math.round(18+30*(P.den??.5));
  for(let i=0;i<n;i++){
   const px=(r()*w+Math.sin(t*.9+i)*w*.03+w)%w,py=(r()*h+Math.cos(t*.7+i)*h*.03+h)%h;
   const rr=Math.min(w,h)*(.012+r()*.03);
   const g=x.createRadialGradient(px,py,0,px,py,rr*3);
   g.addColorStop(0,i%2?P.c1:P.c2);g.addColorStop(1,"rgba(0,0,0,0)");
   x.globalAlpha=.5;x.fillStyle=g;x.beginPath();x.arc(px,py,rr*3,0,TAU);x.fill();
  }
  x.globalAlpha=1;
 });
 /* 33 */
 add("waterrings","حلقات مائية","part",(x,w,h,t,P)=>{
  const r=prng(167);
  for(let i=0;i<5;i++){
   const cx=r()*w,cy=r()*h,ph=(t*.4+r())%1;
   x.globalAlpha=(1-ph)*.45;x.strokeStyle=i%2?P.c1:P.c2;x.lineWidth=Math.max(1,w/800);
   for(let k=0;k<3;k++){x.beginPath();x.arc(cx,cy,Math.min(w,h)*(.02+ph*.18+k*.03),0,TAU);x.stroke()}
  }
  x.globalAlpha=1;
 });
 /* 34 */
 add("arabesque","أرابيسك","pat",(x,w,h,t,P)=>{
  const s=Math.max(30,Math.min(w,h)/6),off=(t*8)%s;
  x.strokeStyle=P.c1;x.lineWidth=Math.max(1,w/900);x.globalAlpha=.35;
  for(let gy=-1;gy*s<h+s;gy++)for(let gx=-1;gx*s<w+s;gx++){
   const cx=gx*s+off+s/2,cy=gy*s+off+s/2;
   x.beginPath();
   for(let k=0;k<=24;k++){
    const a=k/24*TAU,rr=s*.4*(1+.22*Math.sin(a*4+t));
    const px=cx+Math.cos(a)*rr,py=cy+Math.sin(a)*rr;
    k?x.lineTo(px,py):x.moveTo(px,py);
   }
   x.closePath();x.stroke();
  }
  x.globalAlpha=1;
 });

 const LIST=Object.keys(G).map(k=>G[k]);
 const DRAW={
  list:LIST,cats:CATS,
  render:function(ctx,c,lt,w,h,P){
   const g=G[c.gen]; if(!g)return;
   const p=Object.assign({c1:"#6c8cff",c2:"#ff4d8d",sp:1,den:.5},g.def||{},P||{});
   ctx.save();
   try{g.fn(ctx,w,h,lt*(p.sp||1),p,c)}catch(e){}
   ctx.restore();
  },
  register:function(id,n,cat,fn,def){if(G[id])return false;G[id]={id,n,cat,fn,def:def||{}};LIST.push(G[id]);return true},
  add:function(id){
   const g=G[id]; if(!g)return null;
   const c=addClip({type:"code",gen:id,name:g.n,track:"v2",dur:S.defDur||5,p:{c1:"#6c8cff",c2:"#ff4d8d",sp:1,den:.5,op:1}},true);
   try{req();buildTL();insp()}catch(e){}
   try{toast("اتضاف: "+g.n)}catch(e){}
   return c;
  }
 };
 window.DRAW=DRAW;
 if(__PREVDRAW){const __core=DRAW.render;DRAW.render=function(ctx,c,lt,w,h,P){
  /* كليب الباتشات (بيتعمل بـkind زي dubframe/gshape وأي باتش جديد) بيروح لسلسلة
     الباتشات القديمة، وكليب المحرك (بيتعمل بـgen عن طريق DRAW.add) بيروح للرسم هنا.
     الفرق بينهم في البيانات نفسها (kind مقابل gen) مش في قائمة أسماء مكتوبة. */
  if(c&&c.kind){try{return __PREVDRAW.apply(this,arguments)}catch(e){}}
  return __core.apply(this,arguments)}}
 /* ---------- جاليري ---------- */
 const FK="goby.drawfav";
 let favs=[];try{favs=JSON.parse(localStorage.getItem(FK)||"[]")||[]}catch(e){favs=[]}
 const saveF=()=>{try{localStorage.setItem(FK,JSON.stringify(favs))}catch(e){}};
 function gallery(){
  let d=document.getElementById("drawGal"); if(d){d.remove();return}
  d=document.createElement("div"); d.id="drawGal";
  d.style.cssText="position:fixed;inset:0;z-index:200;background:#080c16f2;direction:rtl;color:#e8eefc;font:700 12px Cairo,system-ui;display:flex;flex-direction:column";
  const hd=document.createElement("div");
  hd.style.cssText="display:flex;align-items:center;gap:8px;padding:10px 12px;border-bottom:1px solid #ffffff1c";
  hd.innerHTML='<b style="flex:1;font-size:14px">رسم بالكود — جرافيكس متولّد بالكود</b>';
  const x=document.createElement("button");x.textContent="✕";x.style.cssText="width:28px;height:28px;border-radius:9px;border:1px solid #ffffff2a;background:#0006;color:#cfd6ff";x.onclick=()=>d.remove();
  hd.appendChild(x);d.appendChild(hd);
  const bar=document.createElement("div");bar.style.cssText="display:flex;gap:6px;padding:8px 12px;flex-wrap:wrap;align-items:center";
  const search=document.createElement("input");search.placeholder="بحث…";search.style.cssText="flex:1;min-width:120px;padding:6px 9px;border-radius:9px;border:1px solid #ffffff26;background:#0d1224;color:#e8eefc;font:700 12px Cairo,system-ui";
  bar.appendChild(search);d.appendChild(bar);
  const chips=document.createElement("div");chips.style.cssText="display:flex;gap:6px;padding:0 12px 8px;flex-wrap:wrap";
  bar.appendChild(chips);
  const grid=document.createElement("div");grid.style.cssText="flex:1;overflow:auto;display:grid;grid-template-columns:repeat(auto-fill,minmax(140px,1fr));gap:10px;padding:4px 12px 16px";
  d.appendChild(grid);
  let curCat="all",q="";
  const cats=[["all","الكل"],["fav","المفضلة"]].concat(Object.keys(CATS).map(k=>[k,CATS[k]]));
  cats.forEach(([k,n])=>{
   const b=document.createElement("button");b.textContent=n;b.dataset.c=k;
   b.style.cssText="padding:4px 9px;border-radius:9px;border:1px solid #ffffff26;background:#0e1424;color:#dbe3ff;font:700 11px Cairo,system-ui;cursor:pointer";
   b.onclick=()=>{curCat=k;chips.querySelectorAll("button").forEach(z=>{const on=z===b;z.style.borderColor=on?"#6c8cff":"#ffffff26";z.style.background=on?"#1b2a55":"#0e1424"});paint()};
   if(k==="all"){b.style.borderColor="#6c8cff";b.style.background="#1b2a55"}
   chips.appendChild(b);
  });
  search.oninput=()=>{q=search.value.trim();paint()};
  const cards=[];
  function paint(){
   cards.forEach(c=>c.style.display="none");
   let shown=0;
   LIST.forEach(g=>{
    const show=(curCat==="all"||(curCat==="fav"?favs.includes(g.id):g.cat===curCat))&&(!q||g.n.includes(q)||g.id.includes(q));
    const el=cards.find(c=>c.dataset.g===g.id);
    if(el){el.style.display=show?"":"none";if(show)shown++}
   });
   empty.style.display=shown?"none":"block";
  }
  const empty=document.createElement("div");empty.textContent="مفيش نتايج";empty.style.cssText="display:none;color:#8fa0c8;padding:14px;grid-column:1/-1";
  LIST.forEach(g=>{
   const card=document.createElement("div");card.dataset.g=g.id;
   card.style.cssText="background:#0f1626;border:1px solid #ffffff1c;border-radius:12px;padding:8px;display:flex;flex-direction:column;gap:6px";
   const cv=document.createElement("canvas");cv.width=240;cv.height=135;cv.style.cssText="width:100%;height:auto;border-radius:8px;background:#060a12";
   const nm=document.createElement("div");nm.textContent=g.n;nm.style.cssText="font-size:12px";
   const row=document.createElement("div");row.style.cssText="display:flex;gap:6px;align-items:center";
   const ad=document.createElement("button");ad.textContent="أضف";ad.style.cssText="flex:1;padding:5px 8px;border-radius:8px;border:0;background:#2b6cff;color:#fff;font:700 11px Cairo,system-ui;cursor:pointer";
   ad.onclick=()=>{DRAW.add(g.id)};
   const fv=document.createElement("button");fv.innerHTML=IGF("star",14);fv.title="مفضلة";
   fv.style.cssText="width:28px;height:26px;border-radius:8px;border:1px solid #ffffff26;background:#0006;color:"+(favs.includes(g.id)?"#ffd166":"#5c6a8f")+";cursor:pointer";
   fv.onclick=()=>{const i=favs.indexOf(g.id);i<0?favs.push(g.id):favs.splice(i,1);saveF();fv.style.color=favs.includes(g.id)?"#ffd166":"#5c6a8f";paint()};
   row.appendChild(ad);row.appendChild(fv);
   card.appendChild(cv);card.appendChild(nm);card.appendChild(row);
   grid.appendChild(card);cards.push(card);
   const ctx=cv.getContext("2d");
   const t0=performance.now();
   const loop=()=>{ if(!document.body.contains(cv))return;
    if(cv.offsetParent!==null){const t=(performance.now()-t0)/1000;ctx.clearRect(0,0,cv.width,cv.height);
     const grad=ctx.createLinearGradient(0,0,cv.width,cv.height);grad.addColorStop(0,"#0a1020");grad.addColorStop(1,"#141c30");ctx.fillStyle=grad;ctx.fillRect(0,0,cv.width,cv.height);
     DRAW.render(ctx,{gen:g.id,p:{c1:"#6c8cff",c2:"#ff4d8d",sp:1,den:.5}},t,cv.width,cv.height,{c1:"#6c8cff",c2:"#ff4d8d",sp:1,den:.5});
    }
    requestAnimationFrame(loop);
   };
   requestAnimationFrame(loop);
  });
  grid.appendChild(empty);
  document.body.appendChild(d);
  paint();
  return d;
 }
 window.DRAWSHOW=gallery;
 function boot(){
  if(document.getElementById("bDraw"))return;
  const bar=document.getElementById("tlbar"); if(!bar)return;
  const b=document.createElement("button"); b.id="bDraw"; b.title="رسم بالكود — جرافيكس متولّد بالكود";
  b.innerHTML='<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" style="vertical-align:-2px"><path d="M4 20l6-14 4 9 3-6 3 11"/></svg> رسم';
  b.onclick=gallery;
  const del=document.getElementById("bDel");
  if(del&&del.nextSibling)bar.insertBefore(b,del.nextSibling.nextSibling||null); else bar.appendChild(b);
 }
 if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",()=>setTimeout(boot,360)); else setTimeout(boot,360);
 setTimeout(boot,1600);
})();
