/* Goby mon — ستايلات كروت إضافية (فضاء، ورق، جريمة، أخبار)
   كل ستايل = دالة رسم مستقلة: بتاخد نفس (ctx,c,t,w,h) زي drawBoard.
   القاعدة: الرسم يشتغل من غير صورة، والنص العربي يتقاس بـ fitBlock عشان مايتقطعش. */
(function(){
 if(window.CARDSTYLES)return;
 const RTLRE=/[\u0600-\u06FF\u0750-\u077F\uFB50-\uFDFF\uFE70-\uFEFF]/;
 const isRTL=s=>RTLRE.test(String(s||""));
 const n=(v,d)=>{v=+v;return isFinite(v)?v:d};
 const cl=(v,a,b)=>v<a?a:(v>b?b:v);
 const fam=()=>(window.FONTS&&FONTS[0])||"sans-serif";
 const easeOut=x=>1-Math.pow(1-cl(x,0,1),3);
 const easeInOut=x=>{x=cl(x,0,1);return x<.5?4*x*x*x:1-Math.pow(-2*x+2,3)/2};

 function txt(c){const P=c.p||{};return {
  ttl:(c.card&&c.card.title!=null)?c.card.title:(P.title||""),
  sub:(c.card&&c.card.sub!=null)?c.card.sub:(P.sub||""),
  cap:(c.card&&c.card.cap)||P.cap||"",
  tag:(c.card&&c.card.tag)||P.tag||"",
  tagCol:(c.card&&c.card.tagCol)||P.tagCol||"#c62828",
  ink:(c.card&&c.card.ink)||P.ink||"#f4f1ea",
  acc:(c.card&&c.card.acc)||P.acc||"#38b6ff",
  big:(c.card&&c.card.big)||P.big||""
 }}

 function fit2(ctx,d,maxW,h1,f1,w1,m1,h2,f2,w2,m2,gap){
  const b=window.CARDS.fitBlock(ctx,d.ttl||" ",maxW,h1,f1,fam(),w1,m1);
  const b2=d.sub?window.CARDS.fitBlock(ctx,d.sub,maxW,h2,f2,fam(),w2,m2):null;
  const hh=b.lines.length*b.lh+(b2?gap+b2.lines.length*b2.lh:0);
  return {b:b,b2:b2,h:hh,gap:gap};
 }
 function midY(top,bot,blockH){return top+Math.max(0,((bot-top)-blockH)/2)}

 /* ---------- فضاء ---------- */
 const STARS=[];
 for(let i=0;i<190;i++){STARS.push({x:(i*73.137)%1,y:(i*191.71)%1,r:.4+((i*37)%100)/100*1.5,ph:(i*11)%628/100})}
 function drawSpace(ctx,c,t,w,h){
  const lt=Math.max(0,t-(c.start||0));
  const d=txt(c);
  const S=Math.min(w,h);
  /* خلفية: تدرّج ليلي + سديم */
  const g=ctx.createLinearGradient(0,0,w*.35,h);
  g.addColorStop(0,"#05060f");g.addColorStop(.55,"#0a0f24");g.addColorStop(1,"#120a20");
  ctx.fillStyle=g;ctx.fillRect(0,0,w,h);
  for(let i=0;i<3;i++){
   const cx=w*(.22+.28*i), cy=h*(.30+.16*i), rr=S*(.55+.18*i);
   const rg=ctx.createRadialGradient(cx,cy,0,cx,cy,rr);
   const cols=["rgba(56,182,255,.16)","rgba(150,80,255,.13)","rgba(255,120,90,.08)"];
   rg.addColorStop(0,cols[i]);rg.addColorStop(1,"rgba(0,0,0,0)");
   ctx.fillStyle=rg;ctx.fillRect(0,0,w,h);
  }
  /* نجوم + بارالاكس بطيء */
  for(const s of STARS){
   const tw=.55+.45*Math.sin(lt*1.7+s.ph);
   const x=((s.x-lt*.006)%1+1)%1*w, y=s.y*h;
   ctx.globalAlpha=tw;
   ctx.fillStyle="#dfe9ff";
   ctx.beginPath();ctx.arc(x,y,s.r,0,6.2832);ctx.fill();
  }
  ctx.globalAlpha=1;
  /* إطار مضيء */
  const pad=S*.055, a=easeOut(lt/.55);
  ctx.save();
  ctx.strokeStyle="rgba(140,210,255,"+(.55*a)+")";ctx.lineWidth=Math.max(1,S*.0022);
  ctx.shadowColor="rgba(90,180,255,.85)";ctx.shadowBlur=S*.02;
  const ix=pad, iy=pad, iw=w-pad*2, ih=h-pad*2;
  ctx.beginPath();
  const cch=Math.min(iw,ih)*.10;
  ctx.moveTo(ix+cch,iy);ctx.lineTo(ix+iw-cch,iy);ctx.lineTo(ix+iw,iy+cch);
  ctx.lineTo(ix+iw,iy+ih-cch);ctx.lineTo(ix+iw-cch,iy+ih);ctx.lineTo(ix+cch,iy+ih);
  ctx.lineTo(ix,iy+ih-cch);ctx.lineTo(ix,iy+cch);ctx.closePath();ctx.stroke();
  ctx.restore();
  /* كرة/صورة دائرية لو فيه صورة */
  const el=c.media&&c.media.el;
  const hasImg=!!(el&&(el.videoWidth||el.naturalWidth||el.width));
  let top=iy+cch*1.2;
  if(hasImg){
   const R=S*.17, cx=ix+iw/2, cy=iy+cch+R*1.25;
   ctx.save();ctx.beginPath();ctx.arc(cx,cy,R,0,6.2832);ctx.clip();
   try{window.CARDS.drawCover(ctx,el,cx-R,cy-R,R*2,R*2)}catch(e){}
   ctx.restore();
   ctx.save();ctx.strokeStyle="rgba(140,210,255,"+(.5*a)+")";ctx.lineWidth=S*.004;ctx.shadowColor="rgba(90,180,255,.7)";ctx.shadowBlur=S*.02;
   ctx.beginPath();ctx.arc(cx,cy,R,0,6.2832);ctx.stroke();ctx.restore();
   top=cy+R+S*.04;
  }
  /* عنوان + سطر */
  const mctx=ctx, padT=S*.055, maxW=iw-padT*2;
  let y=top+S*.02;
  if(d.ttl){
   const b=window.CARDS.fitBlock(mctx,d.ttl,maxW,ih*.34,S*.105,fam(),800,3);
   ctx.save();ctx.textAlign=(c.card&&c.card.big)?"center":(isRTL(d.ttl)?"right":"left");ctx.fillStyle="#eef4ff";
   ctx.shadowColor="rgba(120,200,255,.45)";ctx.shadowBlur=S*.012;
   let ty=y;for(const l of b.lines){ctx.fillText(l,(c.card&&c.card.big)?ix+iw/2:(isRTL(d.ttl)?ix+iw-padT:ix+padT),ty+b.fs);ty+=b.lh}
   ctx.restore();y+=b.lines.length*b.lh+S*.055;
  }
  if(!hasImg){
   /* قوس كوكب أسفل الكادر يملأ الفراغ من غير صورة */
   const cy2=iy+ih+S*.30, rr2=S*.52;
   const pg2=ctx.createRadialGradient(ix+iw*.72,cy2-rr2*.5,rr2*.1,ix+iw*.5,cy2,rr2);
   pg2.addColorStop(0,"rgba(90,160,255,.30)");pg2.addColorStop(.55,"rgba(40,70,150,.22)");pg2.addColorStop(1,"rgba(6,10,26,0)");
   ctx.save();ctx.beginPath();ctx.arc(ix+iw*.5,cy2,rr2,0,6.2832);ctx.fillStyle=pg2;ctx.fill();
   ctx.strokeStyle="rgba(140,210,255,"+(.28*a)+")";ctx.lineWidth=S*.0022;ctx.stroke();ctx.restore();
  }
  if(d.sub){
   const b2=window.CARDS.fitBlock(mctx,d.sub,maxW,ih*.18,S*.042,fam(),500,3);
   ctx.save();ctx.textAlign=(c.card&&c.card.big)?"center":(isRTL(d.sub)?"right":"left");ctx.fillStyle="rgba(200,220,255,.86)";
   let ty=y;for(const l of b2.lines){ctx.fillText(l,(c.card&&c.card.big)?ix+iw/2:(isRTL(d.sub)?ix+iw-padT:ix+padT),ty+b2.fs);ty+=b2.lh}
   ctx.restore();
  }
 }

 /* ---------- ورق (قصاصة ملزوقة بشريط) ---------- */
 function drawPaper(ctx,c,t,w,h){
  const lt=Math.max(0,t-(c.start||0));
  const d=txt(c);const S=Math.min(w,h);
  /* خلفية خشب/حيطة دافية */
  const g=ctx.createLinearGradient(0,0,0,h);
  g.addColorStop(0,"#3a2f26");g.addColorStop(1,"#221a14");
  ctx.fillStyle=g;ctx.fillRect(0,0,w,h);
  const e=easeOut(lt/.6);
  const pw=w*.78, ph=h*.62;
  const cx=w*.5, cy=h*.5;
  ctx.save();
  ctx.translate(cx,cy);
  ctx.rotate((-2.2+Math.sin(lt*.6)*.25)*Math.PI/180);
  const sc=.94+.06*e;ctx.scale(sc,sc);
  ctx.shadowColor="rgba(0,0,0,.55)";ctx.shadowBlur=S*.035;ctx.shadowOffsetY=S*.014;
  /* الورقة بحواف ممزقة */
  ctx.beginPath();
  const L=-pw/2,R=pw/2,T=-ph/2,B=ph/2, seg=14;
  ctx.moveTo(L,T);
  for(let i=1;i<=seg;i++){const k=i/seg;ctx.lineTo(L+pw*k,T+(Math.sin(i*2.7)*S*.006))}
  for(let i=1;i<=seg;i++){const k=i/seg;ctx.lineTo(R+(Math.sin(i*3.1)*S*.006),T+ph*k)}
  for(let i=1;i<=seg;i++){const k=i/seg;ctx.lineTo(R-pw*k,B+(Math.sin(i*2.3)*S*.006))}
  for(let i=1;i<=seg;i++){const k=i/seg;ctx.lineTo(L+(Math.sin(i*3.7)*S*.006),B-ph*k)}
  ctx.closePath();
  const pg=ctx.createLinearGradient(L,T,R,B);
  pg.addColorStop(0,"#f6f1e2");pg.addColorStop(1,"#e7dfc9");
  ctx.fillStyle=pg;ctx.fill();
  ctx.shadowColor="transparent";
  /* شريط لزق */
  ctx.save();ctx.translate(0,T+S*.02);ctx.rotate(-.06);
  ctx.fillStyle="rgba(230,225,200,.72)";ctx.fillRect(-pw*.16,-S*.028,pw*.32,S*.056);
  ctx.restore();
  /* صورة اختيارية داخل الورقة */
  let ty=T+ph*.16;
  const el=c.media&&c.media.el;
  const hasImg=!!(el&&(el.videoWidth||el.naturalWidth||el.width));
  if(hasImg){
   const ih2=ph*.42, iw2=pw*.78, ix2=-iw2/2, iy2=T+ph*.12;
   ctx.save();ctx.beginPath();ctx.rect(ix2,iy2,iw2,ih2);ctx.clip();
   try{window.CARDS.drawCover(ctx,el,ix2,iy2,iw2,ih2)}catch(e2){}
   ctx.restore();
   ty=iy2+ih2+ph*.14;
  }
  const maxW=pw*.82;
  const LP=fit2(ctx,d,maxW,ph*.34,S*.10,800,3,ph*.20,S*.040,500,3,ph*.035);
  ty=midY(ty,B-ph*.09,LP.h);
  {const b=LP.b;ctx.save();ctx.textAlign="center";ctx.fillStyle="#241d15";ctx.font="800 "+b.fs+"px "+fam();
   let yy=ty;for(const l of b.lines){ctx.fillText(l,0,yy+b.fs);yy+=b.lh}
   ctx.restore();ty=yy+ph*.035;}
  if(LP.b2){const b2=LP.b2;ctx.save();ctx.textAlign="center";ctx.fillStyle="#5a4a36";ctx.font="500 "+b2.fs+"px "+fam();
   let yy=ty;for(const l of b2.lines){ctx.fillText(l,0,yy+b2.fs);yy+=b2.lh}
   ctx.restore();}
  ctx.restore();

 }

 /* ---------- جريمة ---------- */
 function drawCrime(ctx,c,t,w,h){
  const lt=Math.max(0,t-(c.start||0));const d=txt(c);const S=Math.min(w,h);
  const g=ctx.createLinearGradient(0,0,w,h);
  g.addColorStop(0,"#141112");g.addColorStop(.6,"#1d1416");g.addColorStop(1,"#0d0b0c");
  ctx.fillStyle=g;ctx.fillRect(0,0,w,h);
  /* شريط أحمر مايل */
  const e=easeOut(lt/.7);
  ctx.save();ctx.translate(w*.5,h*.16);ctx.rotate(-.10);
  ctx.fillStyle="rgba(180,30,30,"+(.92*e)+")";
  ctx.fillRect(-w*.62,-S*.035,w*1.24,S*.07);ctx.restore();
  /* خطوط تحقيق رأسية */
  ctx.save();ctx.globalAlpha=.10;ctx.strokeStyle="#ff6b5a";ctx.lineWidth=1;
  for(let x=0;x<w;x+=S*.06){ctx.beginPath();ctx.moveTo(x,0);ctx.lineTo(x,h);ctx.stroke()}
  ctx.restore();
  const pad=S*.07, maxW=w-pad*2;
  const el=c.media&&c.media.el;
  const hasImg=!!(el&&(el.videoWidth||el.naturalWidth||el.width));
  let y=h*.24;
  if(hasImg){
   const ih2=h*.40,iy2=h*.22;
   ctx.save();ctx.beginPath();ctx.rect(pad,iy2,maxW,ih2);ctx.clip();
   try{window.CARDS.drawCover(ctx,el,pad,iy2,maxW,ih2)}catch(e2){}
   ctx.restore();
   ctx.save();ctx.strokeStyle="rgba(200,40,40,.8)";ctx.lineWidth=S*.004;ctx.strokeRect(pad,iy2,maxW,ih2);ctx.restore();
   y=iy2+ih2+S*.05;
  }
  const LC=fit2(ctx,d,maxW,h*.30,S*.105,900,3,h*.16,S*.044,500,3,S*.050);
  y=midY(y,h-S*.075,LC.h);
  {const b=LC.b;ctx.save();ctx.textAlign=isRTL(d.ttl)?"right":"left";ctx.fillStyle="#f2eaea";ctx.font="900 "+b.fs+"px "+fam();
   ctx.shadowColor="rgba(200,40,40,.45)";ctx.shadowBlur=S*.02;
   let ty=y;for(const l of b.lines){ctx.fillText(l,isRTL(d.ttl)?w-pad:pad,ty+b.fs);ty+=b.lh}
   ctx.restore();y=ty+S*.035;}
  if(LC.b2){const b2=LC.b2;ctx.save();ctx.textAlign=isRTL(d.sub)?"right":"left";ctx.fillStyle="rgba(230,200,200,.85)";ctx.font="500 "+b2.fs+"px "+fam();
   let ty=y;for(const l of b2.lines){ctx.fillText(l,isRTL(d.sub)?w-pad:pad,ty+b2.fs);ty+=b2.lh}
   ctx.restore();}
  /* شريط سفلي */
  ctx.fillStyle="rgba(180,30,30,.85)";ctx.fillRect(0,h-S*.045,w,S*.045);
  ctx.save();ctx.fillStyle="#fff";ctx.font="700 "+(S*.026)+"px "+fam();ctx.textAlign="center";
  ctx.fillText("تقارير — جوبي مون",w/2,h-S*.014);ctx.restore();
 }

 /* ---------- أخبار (لور ثيرد) ---------- */
 function drawNews(ctx,c,t,w,h){
  const lt=Math.max(0,t-(c.start||0));const d=txt(c);const S=Math.min(w,h);
  const g=ctx.createLinearGradient(0,0,0,h);
  g.addColorStop(0,"#1b2430");g.addColorStop(1,"#0d131a");
  ctx.fillStyle=g;ctx.fillRect(0,0,w,h);
  const el=c.media&&c.media.el;
  const hasImg=!!(el&&(el.videoWidth||el.naturalWidth||el.width));
  const barH=hasImg?h*.34:h*.62, barY=h-barH;
  if(hasImg){
   ctx.save();ctx.beginPath();ctx.rect(0,0,w,barY);ctx.clip();
   try{window.CARDS.drawCover(ctx,el,0,0,w,barY)}catch(e2){}
   ctx.restore();
   const sg=ctx.createLinearGradient(0,barY-S*.12,0,barY);
   sg.addColorStop(0,"rgba(13,19,26,0)");sg.addColorStop(1,"rgba(13,19,26,.95)");
   ctx.fillStyle=sg;ctx.fillRect(0,barY-S*.12,w,S*.12);
  }
  if(!hasImg){
   /* من غير صورة: خطوط مايلة + التاج مكتوب كبير في النص الفاضي */
   ctx.save();ctx.globalAlpha=.10;ctx.strokeStyle=d.acc;ctx.lineWidth=Math.max(1,S*.002);
   for(let i=0;i<20;i++){const xx=-w*.25+i*S*.11;ctx.beginPath();ctx.moveTo(xx,0);ctx.lineTo(xx+h*.55,h*.44);ctx.stroke()}
   ctx.restore();
  }
  /* شريط اللور ثيرد */
  const e=easeOut(lt/.55);
  ctx.save();ctx.translate(-(1-e)*w*.25,0);
  ctx.fillStyle="#0f1720";ctx.fillRect(0,barY,w,barH);
  ctx.fillStyle=d.acc;ctx.fillRect(0,barY,w,S*.008);
  /* تاج */
  const tagTxt=d.tag||"عاجل";
  const tg=ctx.createLinearGradient(0,barY,0,barY+S*.06);
  tg.addColorStop(0,d.tagCol);tg.addColorStop(1,"rgba(0,0,0,.35)");
  const tw2=S*.22, th2=S*.062, py=S*.05;
  ctx.fillStyle=d.tagCol;ctx.fillRect(isRTL(tagTxt)?w-tw2-S*.045:S*.045,py,tw2,th2);
  ctx.fillStyle="#fff";ctx.font="800 "+(S*.032)+"px "+fam();ctx.textAlign="center";ctx.textBaseline="middle";
  ctx.fillText(tagTxt,isRTL(tagTxt)?w-tw2/2-S*.045:S*.045+tw2/2,py+th2/2);
  ctx.fillStyle="rgba(255,255,255,.18)";ctx.fillRect(S*.045,py+th2+S*.035,w-S*.09,Math.max(1,S*.002));
  ctx.textBaseline="alphabetic";
  /* عنوان */
  const tx=isRTL(d.ttl)?w-S*.05:S*.05, maxW=w-S*.10;
  const LN=fit2(ctx,d,maxW,barH*.50,S*.088,800,3,barH*.22,S*.044,500,2,S*.105);
  let ty=midY(barY+S*.12,barY+barH-S*.045,LN.h);
  {const b=LN.b;ctx.textAlign=isRTL(d.ttl)?"right":"left";ctx.fillStyle="#f2f6fa";ctx.font="800 "+b.fs+"px "+fam();
   for(const l of b.lines){ctx.fillText(l,tx,ty+b.fs);ty+=b.lh}}
  if(LN.b2){const b2=LN.b2;ctx.fillStyle="rgba(190,205,220,.85)";ctx.font="500 "+b2.fs+"px "+fam();
   for(const l of b2.lines){ctx.fillText(l,tx,ty+b2.fs);ty+=b2.lh}}
  ctx.restore();
 }

 /* ---------- تك / شبكة ---------- */
 function drawTech(ctx,c,t,w,h){
  const lt=Math.max(0,t-(c.start||0));const d=txt(c);const S=Math.min(w,h);
  ctx.fillStyle="#060a10";ctx.fillRect(0,0,w,h);
  /* شبكة متحركة */
  ctx.save();ctx.strokeStyle="rgba(56,182,255,.16)";ctx.lineWidth=1;
  const step=S*.055, off=(lt*S*.02)%step;
  for(let x=-off;x<w+step;x+=step){ctx.beginPath();ctx.moveTo(x,0);ctx.lineTo(x,h);ctx.stroke()}
  for(let y=-off;y<h+step;y+=step){ctx.beginPath();ctx.moveTo(0,y);ctx.lineTo(w,y);ctx.stroke()}
  ctx.restore();
  /* توهج */
  const rg=ctx.createRadialGradient(w*.5,h*.42,0,w*.5,h*.42,S*.7);
  rg.addColorStop(0,"rgba(56,182,255,.20)");rg.addColorStop(1,"rgba(0,0,0,0)");
  ctx.fillStyle=rg;ctx.fillRect(0,0,w,h);
  /* إطار + زوايا */
  const pad=S*.06,a=easeOut(lt/.5);
  ctx.save();ctx.strokeStyle="rgba(56,182,255,"+(.7*a)+")";ctx.lineWidth=Math.max(1,S*.0025);
  const L=Math.min(w,h)*.12;
  const corner=(x,y,dx,dy)=>{ctx.beginPath();ctx.moveTo(x+dx*L,y);ctx.lineTo(x,y);ctx.lineTo(x,y+dy*L);ctx.stroke()};
  corner(pad,pad,1,1);corner(w-pad,pad,-1,1);corner(pad,h-pad,1,-1);corner(w-pad,h-pad,-1,-1);
  ctx.restore();
  const el=c.media&&c.media.el;
  const hasImg=!!(el&&(el.videoWidth||el.naturalWidth||el.width));
  let y=h*.30;
  if(hasImg){
   const iw2=w-pad*4, ih2=h*.34, ix2=pad*2, iy2=h*.22;
   ctx.save();ctx.beginPath();ctx.rect(ix2,iy2,iw2,ih2);ctx.clip();
   try{window.CARDS.drawCover(ctx,el,ix2,iy2,iw2,ih2)}catch(e2){}
   ctx.restore();y=iy2+ih2+S*.05;
  }
  const maxW=w-pad*3;
  const LT=fit2(ctx,d,maxW,h*.26,S*.090,800,3,h*.14,S*.040,500,3,S*.032);
  y=midY(y,h-pad*1.5,LT.h);
  {const b=LT.b;ctx.save();ctx.textAlign="center";ctx.fillStyle="#e8f6ff";ctx.font="800 "+b.fs+"px "+fam();
   ctx.shadowColor="rgba(56,182,255,.7)";ctx.shadowBlur=S*.025;
   let ty=y;for(const l of b.lines){ctx.fillText(l,w/2,ty+b.fs);ty+=b.lh}
   ctx.restore();y=ty+S*.032;}
  if(LT.b2){const b2=LT.b2;ctx.save();ctx.textAlign="center";ctx.fillStyle="rgba(150,205,235,.9)";ctx.font="500 "+b2.fs+"px "+fam();
   let ty=y;for(const l of b2.lines){ctx.fillText(l,w/2,ty+b2.fs);ty+=b2.lh}
   ctx.restore();}
 }

 /* ---------- زجاج عايم ---------- */
 function drawGlass(ctx,c,t,w,h){
  const lt=Math.max(0,t-(c.start||0));const d=txt(c);const S=Math.min(w,h);
  const g=ctx.createLinearGradient(0,0,w,h);
  g.addColorStop(0,"#20263a");g.addColorStop(.5,"#2d2033");g.addColorStop(1,"#141a26");
  ctx.fillStyle=g;ctx.fillRect(0,0,w,h);
  /* بقع ضوء ناعمة */
  for(let i=0;i<3;i++){
   const cx=w*(.2+.3*i)+Math.sin(lt*.4+i)*S*.03, cy=h*(.25+.22*i);
   const rg=ctx.createRadialGradient(cx,cy,0,cx,cy,S*(.5+.1*i));
   rg.addColorStop(0,i===1?"rgba(255,150,120,.18)":"rgba(120,170,255,.16)");rg.addColorStop(1,"rgba(0,0,0,0)");
   ctx.fillStyle=rg;ctx.fillRect(0,0,w,h);
  }
  const e=easeInOut(lt/.8);
  const pw=w*.80, ph=h*.56, cx2=w/2, cy2=h*.5;
  ctx.save();
  ctx.translate(cx2,cy2);ctx.scale(.92+.08*e,.92+.08*e);
  /* لوح زجاج */
  const r=S*.05;
  const rr=(x,y,ww,hh,rad)=>{ctx.beginPath();ctx.moveTo(x+rad,y);ctx.lineTo(x+ww-rad,y);ctx.quadraticCurveTo(x+ww,y,x+ww,y+rad);ctx.lineTo(x+ww,y+hh-rad);ctx.quadraticCurveTo(x+ww,y+hh,x+ww-rad,y+hh);ctx.lineTo(x+rad,y+hh);ctx.quadraticCurveTo(x,y+hh,x,y+hh-rad);ctx.lineTo(x,y+rad);ctx.quadraticCurveTo(x,y,x+rad,y);ctx.closePath()};
  rr(-pw/2,-ph/2,pw,ph,r);
  ctx.fillStyle="rgba(255,255,255,.10)";ctx.fill();
  ctx.save();ctx.clip();
  const gl=ctx.createLinearGradient(-pw/2,-ph/2,pw/2,ph/2);
  gl.addColorStop(0,"rgba(255,255,255,.22)");gl.addColorStop(.45,"rgba(255,255,255,.04)");gl.addColorStop(1,"rgba(255,255,255,.12)");
  ctx.fillStyle=gl;ctx.fillRect(-pw/2,-ph/2,pw,ph);ctx.restore();
  ctx.strokeStyle="rgba(255,255,255,.35)";ctx.lineWidth=Math.max(1,S*.002);rr(-pw/2,-ph/2,pw,ph,r);ctx.stroke();
  /* محتوى */
  const maxW=pw*.84;let y=-ph*.30;
  if(d.ttl){
   const b=window.CARDS.fitBlock(ctx,d.ttl,maxW,ph*.42,S*.078,fam(),800,3);
   ctx.textAlign="center";ctx.fillStyle="#ffffff";
   let ty=y;for(const l of b.lines){ctx.fillText(l,0,ty+b.fs);ty+=b.lh}
   y+=b.lines.length*b.lh+S*.02;
  }
  if(d.sub){
   const b2=window.CARDS.fitBlock(ctx,d.sub,maxW,ph*.22,S*.034,fam(),500,3);
   ctx.textAlign="center";ctx.fillStyle="rgba(255,255,255,.8)";
   let ty=y;for(const l of b2.lines){ctx.fillText(l,0,ty+b2.fs);ty+=b2.lh}
  }
  ctx.restore();
 }

 /* ---------- رقم مع مؤشر ---------- */
 function drawStat(ctx,c,t,w,h){
  const lt=Math.max(0,t-(c.start||0));const d=txt(c);const S=Math.min(w,h);
  const g=ctx.createLinearGradient(0,0,0,h);
  g.addColorStop(0,"#0f1720");g.addColorStop(1,"#1a2330");
  ctx.fillStyle=g;ctx.fillRect(0,0,w,h);
  const cx=w/2, cy=h*.42, R=S*.28, e=easeOut(lt/.9);
  /* حلقة */
  ctx.save();ctx.lineWidth=S*.028;ctx.strokeStyle="rgba(255,255,255,.10)";
  ctx.beginPath();ctx.arc(cx,cy,R,0,6.2832);ctx.stroke();
  const grd=ctx.createLinearGradient(cx-R,cy-R,cx+R,cy+R);
  grd.addColorStop(0,d.acc);grd.addColorStop(1,"#7ad1ff");
  ctx.strokeStyle=grd;ctx.lineCap="round";
  ctx.beginPath();ctx.arc(cx,cy,R,-Math.PI/2,-Math.PI/2+6.2832*.78*e);ctx.stroke();
  ctx.restore();
  if(d.ttl){
   const b=window.CARDS.fitBlock(ctx,d.ttl,R*1.5,R*.9,S*.20,fam(),900,1);
   ctx.save();ctx.textAlign="center";ctx.fillStyle="#ffffff";
   let ty=cy-R*.35;for(const l of b.lines){ctx.fillText(l,cx,ty+b.fs);ty+=b.lh}
   ctx.restore();
  }
  if(d.sub){
   const b2=window.CARDS.fitBlock(ctx,d.sub,w*.78,h*.2,S*.042,fam(),500,3);
   ctx.save();ctx.textAlign="center";ctx.fillStyle="rgba(200,215,230,.9)";
   let ty=cy+R+S*.09;for(const l of b2.lines){ctx.fillText(l,cx,ty+b2.fs);ty+=b2.lh}
   ctx.restore();
  }
 }

 /* ---------- تصريح ---------- */
 function drawQuote(ctx,c,t,w,h){
  const lt=Math.max(0,t-(c.start||0));const d=txt(c);const S=Math.min(w,h);
  const strip=x=>String(x==null?"":x).replace(/^[\s\u00AB\u00BB"\u201C\u201D]+/,"").replace(/[\s\u00AB\u00BB"\u201C\u201D]+$/,"");
  d.ttl=strip(d.ttl);d.sub=strip(d.sub);
  ctx.fillStyle="#f4efe4";ctx.fillRect(0,0,w,h);
  ctx.fillStyle="rgba(20,16,12,.06)";ctx.fillRect(0,0,w,h*.10);
  const e=easeOut(lt/.8);
  ctx.save();ctx.globalAlpha=.16*e;ctx.fillStyle="#8c3a2e";
  ctx.font="900 "+(S*.42)+"px "+fam();ctx.textAlign="left";
  ctx.fillText("\u201D",w*.06,h*.26);ctx.restore();
  const maxW=w*.82;
  const LQ=fit2(ctx,d,maxW,h*.46,S*.105,700,4,h*.16,S*.046,600,2,S*.035);
  let qy=midY(h*.24,h*.86,LQ.h+S*.06);
  {const b=LQ.b;ctx.save();ctx.textAlign=isRTL(d.ttl)?"right":"left";ctx.fillStyle="#1b1712";ctx.font="700 "+b.fs+"px "+fam();
   for(const l of b.lines){ctx.fillText(l,isRTL(d.ttl)?w*.91:w*.09,qy+b.fs);qy+=b.lh}
   ctx.restore();}
  ctx.save();ctx.fillStyle="#8c3a2e";ctx.fillRect(isRTL(d.ttl)?w*.91-S*.16:w*.09,qy+S*.055,S*.16,S*.007);ctx.restore();
  if(LQ.b2){const b2=LQ.b2;let ty=qy+S*.035+S*.07;ctx.save();ctx.textAlign=isRTL(d.sub)?"right":"left";ctx.fillStyle="#6a5a48";ctx.font="600 "+b2.fs+"px "+fam();
   for(const l of b2.lines){ctx.fillText(l,isRTL(d.sub)?w*.91:w*.09,ty+b2.fs);ty+=b2.lh}
   ctx.restore();}
 }

 /* ---------- رياضة ---------- */
 function drawSport(ctx,c,t,w,h){
  const lt=Math.max(0,t-(c.start||0));const d=txt(c);const S=Math.min(w,h);
  ctx.fillStyle="#0a1a12";ctx.fillRect(0,0,w,h);
  const e=easeOut(lt/.7);
  ctx.save();
  ctx.fillStyle="rgba(0,160,90,.22)";
  ctx.beginPath();ctx.moveTo(0,0);ctx.lineTo(w,0);ctx.lineTo(0,h*.62);ctx.closePath();ctx.fill();
  ctx.restore();
  ctx.save();ctx.strokeStyle="rgba(120,255,190,.55)";ctx.lineWidth=Math.max(2,S*.004);
  ctx.beginPath();ctx.moveTo(w,h*.06);ctx.lineTo(0,h*.66);ctx.stroke();ctx.restore();
  /* بلوك النتيجة */
  const bw2=w*.5, bh2=S*.12, bx=w*.5-bw2/2, by=h*.14;
  ctx.save();ctx.globalAlpha=e;
  ctx.fillStyle="rgba(6,30,20,.85)";ctx.fillRect(bx,by,bw2,bh2);
  ctx.strokeStyle="rgba(120,255,190,.6)";ctx.lineWidth=Math.max(1,S*.0022);ctx.strokeRect(bx,by,bw2,bh2);
  const score=d.big||d.ttl||"";
  if(score){ctx.fillStyle="#eafff5";ctx.textAlign="center";ctx.font="900 "+(bh2*.62)+"px "+fam();ctx.fillText(score,w/2,by+bh2*.74)}
  ctx.restore();
  const sg2=ctx.createLinearGradient(0,h*.40,0,h);
  sg2.addColorStop(0,"rgba(6,26,18,0)");sg2.addColorStop(1,"rgba(6,26,18,.88)");
  ctx.fillStyle=sg2;ctx.fillRect(0,h*.40,w,h*.60);
  const maxW=w*.84;
  const LS=fit2(ctx,d,maxW,h*.26,S*.098,800,2,h*.16,S*.042,500,3,S*.030);
  let y=midY(by+bh2+S*.06,h*.93,LS.h);
  {const b=LS.b;ctx.save();ctx.textAlign="center";ctx.fillStyle="#ffffff";ctx.font="800 "+b.fs+"px "+fam();
   let ty=y;for(const l of b.lines){ctx.fillText(l,w/2,ty+b.fs);ty+=b.lh}
   ctx.restore();y=ty+S*.030;}
  if(LS.b2){const b2=LS.b2;ctx.save();ctx.textAlign="center";ctx.fillStyle="rgba(190,255,220,.88)";ctx.font="500 "+b2.fs+"px "+fam();
   let ty=y;for(const l of b2.lines){ctx.fillText(l,w/2,ty+b2.fs);ty+=b2.lh}
   ctx.restore();}
 }

 /* ---------- عاجل جدًا ---------- */
 function drawBreaking(ctx,c,t,w,h){
  const lt=Math.max(0,t-(c.start||0));const d=txt(c);const S=Math.min(w,h);
  ctx.fillStyle="#120607";ctx.fillRect(0,0,w,h);
  const pulse=.5+.5*Math.sin(lt*4.2);
  const g=ctx.createRadialGradient(w*.5,h*.3,0,w*.5,h*.3,S*.9);
  g.addColorStop(0,"rgba(210,30,30,"+(.28+.12*pulse)+")");g.addColorStop(1,"rgba(0,0,0,0)");
  ctx.fillStyle=g;ctx.fillRect(0,0,w,h);
  /* شرايط مايلة */
  ctx.save();ctx.globalAlpha=.16;
  const nSt=Math.ceil((w+S*.4)/(S*.10))+6;
  for(let i=-4;i<nSt;i++){ctx.fillStyle=i%2?"#ff3b30":"#ffffff";ctx.fillRect(-w*.2+i*S*.10,0,S*.05,h*1.6)}
  ctx.restore();
  /* شارة عاجل */
  const e=easeOut(lt/.5);
  ctx.save();ctx.globalAlpha=e;
  const bw2=w*.56,bh2=S*.085,bx=w/2-bw2/2,by=h*.12;
  ctx.fillStyle="#d21e1e";ctx.fillRect(bx,by,bw2,bh2);
  ctx.fillStyle="#fff";ctx.textAlign="center";ctx.textBaseline="middle";
  ctx.font="900 "+(S*.046)+"px "+fam();ctx.fillText(d.tag||"عاجل الآن",w/2,by+bh2*.54);
  ctx.textBaseline="alphabetic";ctx.restore();
  const maxW=w*.84;
  const LB=fit2(ctx,d,maxW,h*.34,S*.100,900,3,h*.18,S*.042,600,3,S*.050);
  let y=midY(by+bh2+S*.05,h*.92,LB.h);
  {const b=LB.b;ctx.save();ctx.textAlign="center";ctx.fillStyle="#ffffff";ctx.font="900 "+b.fs+"px "+fam();
   ctx.shadowColor="rgba(0,0,0,.6)";ctx.shadowBlur=S*.02;
   let ty=y;for(const l of b.lines){ctx.fillText(l,w/2,ty+b.fs);ty+=b.lh}
   ctx.restore();y=ty+S*.030;}
  if(LB.b2){const b2=LB.b2;ctx.save();ctx.textAlign="center";ctx.fillStyle="rgba(255,225,225,.9)";ctx.font="600 "+b2.fs+"px "+fam();
   let ty=y;for(const l of b2.lines){ctx.fillText(l,w/2,ty+b2.fs);ty+=b2.lh}
   ctx.restore();}
 }

 window.CARDSTYLES={
  space:{name:"فضاء",draw:drawSpace},
  stat:{name:"رقم ومؤشر",draw:drawStat},
  quote:{name:"تصريح",draw:drawQuote},
  sport:{name:"رياضة",draw:drawSport},
  breaking:{name:"عاجل الآن",draw:drawBreaking},
  paper:{name:"ورق ملزوق",draw:drawPaper},
  crime:{name:"جريمة",draw:drawCrime},
  news:{name:"أخبار — لور ثيرد",draw:drawNews},
  tech:{name:"تك / شبكة",draw:drawTech},
  glass:{name:"زجاج عايم",draw:drawGlass}
 };
})();
