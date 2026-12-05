/* Goby mon — مكتبة الكروت: تعريف بيانات + رندرر واحد
   كل كارت = تعريف (CARDS.defs) + نفس دالة الرسم. المحتوى (نص/صورة) منفصل عن الديكور،
   والديكور بيتشال من غير ما يبوّظ المحتوى. الحركة كلها من PHYS (دالة نقية في الوقت). */
(function(){
 if(window.CARDS)return;
 const TAU=Math.PI*2;
 const RTLRE=/[\u0600-\u06FF\u0750-\u077F\uFB50-\uFDFF\uFE70-\uFEFF]/;
 const isRTL=s=>RTLRE.test(String(s||""));
 const n=(v,d)=>{v=+v;return isFinite(v)?v:d};
 const cl=(v,a,b)=>v<a?a:(v>b?b:v);

 /* ---------- ملاءمة النص العربي تلقائيًا: تصغير ثم لف ---------- */
 function wrap(ctx,text,maxW){
  const words=String(text||"").replace(/\s+/g," ").trim().split(" ").filter(Boolean);
  const lines=[];let cur="";
  for(const w of words){
   const tryS=cur?cur+" "+w:w;
   if(ctx.measureText(tryS).width<=maxW||!cur)cur=tryS;
   else{lines.push(cur);cur=w}
  }
  if(cur)lines.push(cur);
  return lines;
 }
 /* بيرجّع {lines,fs,lh} بحيث الكتلة تدخل في maxW×maxH */
 function fitBlock(ctx,text,maxW,maxH,baseFs,family,weight,maxLines){
  let fs=baseFs,lh=fs*1.32,lines=wrap(ctx,text,maxW);
  for(let k=0;k<40;k++){
   ctx.font=(weight||700)+" "+fs+"px "+family;
   lines=wrap(ctx,text,maxW);
   lh=fs*1.32;
   const fits=lines.length*lh<=maxH&&lines.length<=(maxLines||4)&&lines.every(l=>ctx.measureText(l).width<=maxW+0.5);
   if(fits||fs<=baseFs*0.34)break;
   fs*=0.93;
  }
  ctx.font=(weight||700)+" "+fs+"px "+family;
  return {lines,fs,lh};
 }
 function drawBlock(ctx,text,x,y,maxW,maxH,opt){
  opt=opt||{};
  const rtl=isRTL(text);
  const fam=opt.family||(window.FONTS&&FONTS[0])||"sans-serif";
  const base=opt.fs||maxH*0.42;
  const b=fitBlock(ctx,text,maxW,maxH,base,fam,opt.weight||700,opt.maxLines||3);
  ctx.save();ctx.direction=rtl?"rtl":"ltr";ctx.textAlign=opt.align||(rtl?"right":"left");ctx.textBaseline="middle";
  ctx.fillStyle=opt.col||"#fff";
  if(opt.glow){ctx.shadowColor="rgba(0,0,0,.65)";ctx.shadowBlur=b.fs*0.35}
  const total=b.lines.length*b.lh;
  const ax=opt.align==="center"?x+maxW/2:(rtl?x+maxW:x);
  let cy=y+(maxH-total)/2+b.lh/2;
  for(const L of b.lines){ctx.fillText(L,ax,cy);cy+=b.lh}
  ctx.restore();
  return b;
 }
 function roundRect(ctx,x,y,w,h,r){
  r=Math.min(r,Math.abs(w)/2,Math.abs(h)/2);
  ctx.beginPath();
  if(ctx.roundRect)ctx.roundRect(x,y,w,h,r);
  else{ctx.moveTo(x+r,y);ctx.arcTo(x+w,y,x+w,y+h,r);ctx.arcTo(x+w,y+h,x,y+h,r);ctx.arcTo(x,y+h,x,y,r);ctx.arcTo(x,y,x+w,y,r);ctx.closePath()}
 }
 /* صورة بملاءمة cover من غير تشويه + موضع يدوي */
 function drawCover(ctx,el,x,y,w,h,posx,posy,rad){
  const iw=el.videoWidth||el.naturalWidth||el.width,ih=el.videoHeight||el.naturalHeight||el.height;
  if(!iw||!ih)return false;
  const k=Math.max(w/iw,h/ih);
  const sw=w/k,sh=h/k;
  const sx=cl((iw-sw)*(posx==null?.5:posx),0,iw-sw),sy=cl((ih-sh)*(posy==null?.5:posy),0,ih-sh);
  ctx.save();roundRect(ctx,x,y,w,h,rad||0);ctx.clip();
  try{ctx.drawImage(el,sx,sy,sw,sh,x,y,w,h)}catch(e){ctx.restore();return false}
  ctx.restore();return true;
 }
 /* ---------- التعريفات ---------- */
 const DEFS={
  board:{
   name:"لوح معلّق",cat:"board",
   fields:[["title","العنوان","نص"],["sub","سطر تحت","نص"]],
   def:{hang:"chain",len:.42,angle0:24,damp:.11,idle:.35,idleHz:.3,lock:0,shadow:1,
        bw:.62,pad:.045,rad:.028,panel:"#f4f1ea",ink:"#151515",cap:1}
  },
  arrow:{
   name:"سهم ليبل",cat:"arrow",
   fields:[["text","نص السهم","نص"]],
   def:{dir:"left",len:.34,th:.058,tip:.55,col:"#101010",ink:"#fff",fs:.034,off:.02,delay:0,follow:0,rad:.012}
  }
 };
 /* ---------- رسم اللوح المعلّق ---------- */
 function drawBoard(ctx,c,t,w,h){
  const P=c.p||{},d=Object.assign({},DEFS.board.def,c.card||{},P.card||{});
  const lt=Math.max(0,t-c.start);
  /* المقاس بيتحدد من المساحة المتاحة عشان اللوح والتعليق يفضلوا جوه الكادر */
  const topY=n(d.top,.055)*h;
  const hangLen=Math.min(n(d.len,.42)*h,h*.30);
  const capH=(d.cap&&((c.card&&c.card.cap)||P.cap))?h*.085:0;
  const availH=Math.max(h*.18,h-topY-hangLen-capH-h*.06);
  const bw=Math.min(n(d.bw,.62)*w,availH/1.28*0.98);
  const bh=bw*1.28;
  const px=n(P.x,.5)*w;
  const ph=window.PHYS?PHYS.pendulum({len:Math.max(.06,hangLen/Math.max(1,h))*1.7,angle0:d.lock?0:d.angle0,
    damp:d.damp,idle:d.lock?0:d.idle,idleHz:d.idleHz,gravity:9.81},lt):{angle:0};
  const ang=(d.lock?0:ph.angle)*Math.PI/180;
  const ax=px, ay=topY;                                  /* نقطة التعليق */
  const cx=ax+Math.sin(ang)*hangLen, cy=ay+Math.cos(ang)*hangLen;  /* مركز اللوح */
  ctx.save();
  if(d.shadow){
   ctx.save();ctx.globalAlpha=.34*d.shadow;ctx.filter="blur("+Math.max(2,w*.012)+"px)";ctx.fillStyle="#000";
   ctx.beginPath();ctx.ellipse(cx+Math.sin(ang)*bh*.3,cy+bh*.52,bw*.42,bh*.055,0,0,TAU);ctx.fill();ctx.restore();
  }
  /* التعليق */
  const rx=cx-bw/2, ry=cy-bh/2, rad=n(d.rad,.028)*w;
  ctx.save();ctx.strokeStyle=d.hang==="string"?"#d8cfbb":"#a9a9a9";ctx.fillStyle=ctx.strokeStyle;
  if(d.hang==="chain"){
   for(const off of [-bw*.3,bw*.3]){
    const ex=cx+off*Math.cos(ang), ey=ry+off*Math.sin(ang);
    const steps=Math.max(5,Math.round(hangLen/(w*.016)));
    for(let i=0;i<steps;i++){
     const a0=i/steps,a1=(i+1)/steps;
     const x0=ax+(ex-ax)*a0,y0=ay+(ey-ay)*a0,x1=ax+(ex-ax)*a1,y1=ay+(ey-ay)*a1;
     ctx.beginPath();ctx.lineWidth=Math.max(1,w*.003);ctx.arc((x0+x1)/2,(y0+y1)/2,Math.max(1.1,w*.0055),0,TAU);ctx.stroke();
    }
   }
  }else if(d.hang==="clip"){
   ctx.lineWidth=Math.max(1,w*.0035);ctx.beginPath();ctx.moveTo(ax,ay);ctx.lineTo(cx,ry);ctx.stroke();
   ctx.save();ctx.fillStyle="#c2c2c2";roundRect(ctx,cx-w*.018,ry-w*.008,w*.036,w*.046,w*.007);ctx.fill();ctx.restore();
  }else if(d.hang==="tape"){
   ctx.save();ctx.translate(cx,ry);ctx.rotate(ang);ctx.globalAlpha=.88;ctx.fillStyle="#e8dfc6";
   roundRect(ctx,-w*.085,-h*.014,w*.17,h*.028,w*.006);ctx.fill();ctx.restore();
  }else if(d.hang==="nail"){
   ctx.lineWidth=Math.max(1,w*.0035);ctx.beginPath();ctx.moveTo(ax,ay);ctx.lineTo(cx,ry);ctx.stroke();
   ctx.beginPath();ctx.arc(ax,ay,Math.max(2,w*.007),0,TAU);ctx.fill();
  }else{
   ctx.lineWidth=Math.max(1,w*.003);ctx.beginPath();ctx.moveTo(ax,ay);ctx.lineTo(cx,ry);ctx.stroke();
  }
  ctx.restore();
  /* اللوح */
  ctx.save();ctx.translate(ax,ay);ctx.rotate(ang);ctx.translate(-ax,-ay);
  ctx.save();ctx.shadowColor="rgba(0,0,0,.42)";ctx.shadowBlur=w*.018;ctx.shadowOffsetY=w*.006;
  ctx.fillStyle=d.panel||"#f4f1ea";roundRect(ctx,rx,ry,bw,bh,rad);ctx.fill();ctx.restore();
  const pad=n(d.pad,.042)*Math.min(w,h)*1.4;
  const iw2=bw-pad*2, ih2=bh-pad*2;
  const el=c.el||(c.media&&c.media.el);
  if(el&&(el.videoWidth||el.naturalWidth||el.width)){
   drawCover(ctx,el,rx+pad,ry+pad,iw2,ih2,P.posx,P.posy,rad*.55);
  }else{
   ctx.save();ctx.fillStyle=d.ink||"#151515";
   const title=(c.card&&c.card.title!=null)?c.card.title:(P.title||"عنوان اللوح");
   const sub=(c.card&&c.card.sub!=null)?c.card.sub:(P.sub||"");
   const th2=sub?ih2*.56:ih2*.8;
   drawBlock(ctx,title,rx+pad,ry+pad+ih2*.02,iw2,th2,{fs:iw2*.15,col:d.ink||"#151515",weight:800,maxLines:3});
   if(sub){ctx.globalAlpha=.72;
    drawBlock(ctx,sub,rx+pad,ry+pad+ih2*.60,iw2,ih2*.34,{fs:iw2*.075,col:d.ink||"#151515",weight:500,maxLines:3})}
   ctx.restore();
  }
  if(d.cap){
   const txt=(c.card&&c.card.cap)||P.cap;
   if(txt){
    const ch2=Math.max(h*.055,capH*0.92);
    ctx.save();ctx.fillStyle="rgba(8,8,10,.88)";
    roundRect(ctx,rx,ry+bh+pad*.5,bw,ch2,Math.min(rad*1.4,ch2*.28));ctx.fill();
    drawBlock(ctx,txt,rx+pad*.5,ry+bh+pad*.5,bw-pad,ch2,{fs:ch2*.46,col:"#fff",weight:600,maxLines:1,align:"center"});
    ctx.restore();
   }
  }
  ctx.restore();ctx.restore();
 }
 /* ---------- رسم سهم ليبل ---------- */
 function drawArrow(ctx,c,t,w,h){
  const P=c.p||{},d=Object.assign({},DEFS.arrow.def,c.card||{},P.card||{});
  const lt=Math.max(0,t-c.start);
  let k=1;
  const delay=n(d.delay,0);
  if(window.PHYS&&lt<delay+2.5){
   const sp=PHYS.spring({from:0,to:1,stiffness:180,damping:17},Math.max(0,lt-delay));
   k=cl(sp.value,0,1.2);
  }
  const ax=n(P.ax,P.x!=null?P.x:.5)*w, ay=n(P.ay,P.y!=null?P.y:.5)*h;
  const text=(c.card&&c.card.text)||P.text||"";
  const off=n(d.off,.02)*w;
  const len=Math.max(0,n(d.len,.34)*w*k);
  const fsBase=Math.max(9,n(d.fs,.042)*Math.min(w,h));
  const thBase=fsBase*2.5;
  /* قياس النص عشان جسم السهم يستوعبه: لو النص طويل نصغّر الخط */
  const fam=(window.FONTS&&FONTS[0])||"sans-serif";
  const th=Math.max(thBase,fsBase*2.5);   /* ارتفاع السهم كله: جسم + رأس */
  const tip=th*n(d.tip,.62);
  const shaft=Math.max(10,off+len-(off+tip)-th*.35);
  let fs=fsBase;
  ctx.save();ctx.font="700 "+fs+"px "+fam;
  let guard=0;
  while(fs>6&&ctx.measureText(text).width>shaft*0.92&&guard++<60){fs*=0.95;ctx.font="700 "+fs+"px "+fam}
  ctx.restore();
  const dir=d.dir||"left";
  ctx.save();ctx.translate(ax,ay);
  /* dir = الاتجاه اللي السهم بيشاور عليه (الرأس عند نقطة الربط) */
  if(dir==="left")ctx.rotate(0);
  else if(dir==="right")ctx.rotate(Math.PI);
  else if(dir==="up")ctx.rotate(Math.PI/2);
  else if(dir==="down")ctx.rotate(-Math.PI/2);
  ctx.globalAlpha=k>=1?1:Math.max(0,k);
  ctx.fillStyle=d.col||"#101010";
  const L=off+len;
  ctx.beginPath();
  ctx.moveTo(off,0);
  ctx.lineTo(off+tip,-th/2);
  ctx.lineTo(off+tip,-th*.3);
  ctx.lineTo(L,-th*.3);
  ctx.lineTo(L,th*.3);
  ctx.lineTo(off+tip,th*.3);
  ctx.lineTo(off+tip,th/2);
  ctx.closePath();ctx.fill();
  const tx=off+tip, tw=Math.max(8,L-tip-th*.35);
  if(text&&tw>12){
   ctx.save();ctx.beginPath();ctx.rect(tx,-th*.3,tw,th*.6);ctx.clip();
   ctx.font="700 "+fs+"px "+fam;ctx.fillStyle=d.ink||"#fff";
   ctx.direction=isRTL(text)?"rtl":"ltr";ctx.textAlign="center";ctx.textBaseline="middle";
   ctx.fillText(text,tx+tw/2,0);
   ctx.restore();
  }
  ctx.restore();
 }
 /* ---------- نقطة الدخول من drawClip ---------- */
 function draw(ctx,c,t,w,h,px,py){
  const kind=(c.card&&c.card.tpl)||c.tpl||"board";
  if(kind==="arrow")drawArrow(ctx,c,t,w,h);
  else drawBoard(ctx,c,t,w,h);
 }
 /* ---------- معاينة داخل اللوح (نفس دالة الرسم) ---------- */
 function preview(cv,c,t){
  const ctx=cv.getContext("2d");
  ctx.setTransform(1,0,0,1,0,0);ctx.clearRect(0,0,cv.width,cv.height);
  const w=cv.width,h=cv.height;const sc=1;
  draw(ctx,c,t||0,w,h,w*.5,h*.5);
 }
 /* ورقة الجاليري: كل الكروت مرسومة في شبكة */
 function sheet(kind,opt){
  opt=opt||{};
  const cw=opt.cw||540, ch=opt.ch||960;
  const cols=opt.cols||2;
  const items=opt.items||[];
  const rows=Math.ceil(items.length/cols);
  const cv=document.createElement("canvas");
  cv.width=cols*cw+ (cols+1)*10; cv.height=rows*ch+(rows+1)*10;
  const g=cv.getContext("2d");g.fillStyle="#141018";g.fillRect(0,0,cv.width,cv.height);
  items.forEach((it,i)=>{
   const x=10+(i%cols)*(cw+10), y=10+Math.floor(i/cols)*(ch+10);
   const cc=document.createElement("canvas");cc.width=cw;cc.height=ch;
   const cx2=cc.getContext("2d");
   cx2.fillStyle=it.bg||"#2a2436";cx2.fillRect(0,0,cw,ch);
   draw(cx2,it.clip,it.t==null?.9:it.t,cw,ch,cw*.5,ch*.5);
   g.drawImage(cc,x,y);
  });
  return cv;
 }
 window.CARDS={defs:DEFS,draw,preview,sheet,fitBlock,drawBlock,drawCover};
})();
