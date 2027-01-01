/* ==== cards.js ==== */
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

 /* كانفس قياس واحد للنص: الكود كان بيعمل كانفس جديد كل فريم لمجرد قياس النص
    وبيرميه بعد كده (ده كان سبب توليد مئات الكانفسات في التصغير والتصدير) */
 let _mcv=null,_mctx=null;
 function mctxOf(d){
  if(d&&d.__mctx)return d.__mctx;
  if(!_mctx&&typeof document!=="undefined"){_mcv=document.createElement("canvas");_mcv.width=8;_mcv.height=8;_mctx=_mcv.getContext("2d")}
  return _mctx
 }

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
  const ax=opt.align==="center"?x+maxW/2:(opt.align==="right"?x+maxW:(opt.align==="left"?x:(rtl?x+maxW:x)));
  let cy=y+(maxH-total)/2+b.lh/2;
  for(const L of b.lines){ctx.fillText(L,ax,cy);cy+=b.lh}
  ctx.restore();
  return b;
 }
 /* عنوان + سطر كبلوك واحد: بيتقاسوا ويتوزّعوا بمحاذاة واحدة على مساحة الورقة */
 function tsBlock(ctx,mctx,ttl,sbb,box,o){
  o=o||{};
  const fam=o.family||(window.FONTS&&FONTS[0])||"sans-serif";
  const align=o.align||((isRTL(sbb||"")||isRTL(ttl||""))?"right":"left");
  const tFs=o.tFs||box.w*.15, sFs=o.sFs||box.w*.075;
  let tH=tFs*1.32, sH=sbb?sFs*1.32:0;
  if(mctx){
   const b1=fitBlock(mctx,ttl||" ",box.w,sbb?box.h*.68:box.h,tFs,fam,800,3);
   tH=Math.max(tFs*1.1,b1.lines.length*b1.lh);
   if(sbb){const b2=fitBlock(mctx,sbb,box.w,box.h*.34,sFs,fam,500,3);sH=Math.max(sFs*1.1,b2.lines.length*b2.lh)}
  }
  const gap=sbb?Math.max((o.pad||0)*.5,tFs*.3):0;
  const total=tH+gap+sH;
  const free=Math.max(0,box.h-total);
  const anc=o.anchor||"top";
  const y0=box.y+(anc==="bottom"?free:(anc==="center"?free/2:0));
  const lv=o.level||((x,y,w2,h2,fn)=>fn());
  lv(box.x,y0,box.w,tH,()=>drawBlock(ctx,ttl||" ",box.x,y0,box.w,tH,{fs:tFs,col:o.col,weight:800,maxLines:3,align:align}));
  if(sbb)lv(box.x,y0+tH+gap,box.w,sH,()=>{if(o.subAlpha!=null)ctx.globalAlpha=o.subAlpha;
   drawBlock(ctx,sbb,box.x,y0+tH+gap,box.w,sH,{fs:sFs,col:o.col2||o.col,weight:500,maxLines:3,align:align})});
  return {y0,tH,gap,sH,total};
 }
 function roundRect(ctx,x,y,w,h,r){
  r=Math.min(r,Math.abs(w)/2,Math.abs(h)/2);
  ctx.beginPath();
  if(ctx.roundRect)ctx.roundRect(x,y,w,h,r);
  else{ctx.moveTo(x+r,y);ctx.arcTo(x+w,y,x+w,y+h,r);ctx.arcTo(x+w,y+h,x,y+h,r);ctx.arcTo(x,y+h,x,y,r);ctx.arcTo(x,y,x+w,y,r);ctx.closePath()}
 }
 /* صورة بملاءمة cover من غير تشويه + موضع يدوي */
 function drawCover(ctx,el,x,y,w,h,posx,posy,rad,p){
  if(window.TMEDIA&&p){const r=TMEDIA.draw(ctx,el,x,y,w,h,p,rad);return !!r}
  const iw=el.videoWidth||el.naturalWidth||el.width,ih=el.videoHeight||el.naturalHeight||el.height;
  if(!iw||!ih)return false;
  const k=Math.max(w/iw,h/ih);
  const sw=w/k,sh=h/k;
  const sx=cl((iw-sw)*(posx==null?.5:posx),0,iw-sw),sy=cl((ih-sh)*(posy==null?.5:posy),0,ih-sh);
  ctx.save();roundRect(ctx,x,y,w,h,rad||0);ctx.clip();
  try{ctx.drawImage(el,sx,sy,sw,sh,x,y,w,h)}catch(e){ctx.restore();return false}
  ctx.restore();return true;
 }

 /* سجل مستطيلات مشترك للفريم الواحد: الكروت والكابشن والأسهم مايتصادموش */
 function occ(ctx){const now=(typeof performance!=="undefined"?performance.now():Date.now());
  const o=ctx.__cardOcc;if(!o||now-o.ts>150){ctx.__cardOcc={ts:now,rects:[]};return ctx.__cardOcc}return o}
 function addRect(ctx,r){try{occ(ctx).rects.push(r)}catch(e){}}
 function collides(ctx,r){try{return occ(ctx).rects.some(q=>!(r.x+r.w<=q.x||q.x+q.w<=r.x||r.y+r.h<=q.y||q.y+q.h<=r.y))}catch(e){return false}}

 /* ---------- التعريفات ---------- */
 const DEFS={
  board:{
   name:"لوح معلّق",cat:"board",
   fields:[["title","العنوان","نص"],["sub","سطر تحت","نص"]],
   def:{hang:"chain",len:.42,angle0:24,damp:.11,idle:.35,idleHz:.3,lock:0,shadow:1,
        bw:null,pad:.045,rad:.028,panel:"#f4f1ea",ink:"#151515",cap:1}
  },
  arrow:{
   name:"سهم ليبل",cat:"arrow",
   fields:[["text","نص السهم","نص"]],
   def:{dir:"left",len:.30,th:.013,tip:2.4,col:"#141414",op:.82,ink:"#ffffff",fs:.030,off:.014,delay:0,follow:0,rad:.012,margin:.05}
  }
 };
 /* ---------- رسم اللوح المعلّق ---------- */
 /* ظل الأرض تحت الكارت: كان بيتعمل كل فريم بفلتر blur على الكانفس،
    والكروم بيراستر الفلتر على مساحة الكانفس كلها مش على الشكل نفسه، فكان بياكل ~٢٥ مجم من كل فريم.
    بقى صورة واحدة متخزّنة بنفس المقاس والنعومة، وبتترسم كل فريم بـ drawImage. */
 const _gsh={},_gshQ=[];
 function groundShadow(rx,ry,blur,alpha){
  const key=Math.round(rx)+"|"+Math.round(ry)+"|"+Math.round(blur*10)+"|"+alpha.toFixed(3);
  const hit=_gsh[key];if(hit)return hit;
  const pad=Math.ceil(blur*2.4)+2;
  const cw=Math.max(4,Math.ceil(rx*2)+pad*2), ch=Math.max(4,Math.ceil(ry*2)+pad*2);
  const cv=document.createElement("canvas");cv.width=cw;cv.height=ch;
  const g2=cv.getContext("2d");
  g2.filter="blur("+blur+"px)";
  g2.fillStyle="rgba(0,0,0,"+alpha.toFixed(4)+")";
  g2.beginPath();g2.ellipse(cw/2,ch/2,rx,ry,0,0,TAU);g2.fill();
  const e={cv:cv,pad:pad};
  _gsh[key]=e;_gshQ.push(key);
  if(_gshQ.length>6){try{delete _gsh[_gshQ.shift()]}catch(_){}}
  return e;
 }
 function drawBoard(ctx,c,t,w,h){
  const FACE=(typeof window!=="undefined")&&window.__CARDFACE;
  const P=c.p||{},d=Object.assign({},DEFS.board.def,c.card||{},P.card||{});
  const lt=Math.max(0,t-c.start);
  /* المقاس بيتحدد من المساحة المتاحة عشان اللوح والتعليق يفضلوا جوه الكادر */
  const S0=Math.min(w,h);
  const pad=n(d.pad,.042)*S0*1.4;
  const capGap=pad*.85;
  const topY=n(d.top,.055)*h;
  const noHang=d.hang==="none";
  const capTxt=(c.card&&c.card.cap)||P.cap||"";
  const TXT_OFF=!!d.notext;   /* تصدير خام: نفس المقاس بالظبط، من غير أي حبر */
  const hangMin=Math.max(h*.05,h*n(d.lenMin,.05));
  /* مقاس الكارت من الضلع الأقصر مش من العرض: تغيير الشكل مايصغّرش الكارت */
  const tall=h>w*1.2;
  const AR=Math.max(0,+d.ar||0);
  const rat=AR>0?1/AR:1.28;
  const bwBase=(d.bw==null||!isFinite(+d.bw)||+d.bw<=0)?(tall?.78:.62):+d.bw;
  const bwT=AR>0?Math.min(w*.78,(h*.62)*AR)*Math.max(.3,Math.min(2,n(d.scale,1))):bwBase*S0*Math.max(.3,Math.min(2,n(d.scale,1)));
  const room=h-topY-hangMin-h*.06;
  /* الميل بياكل مساحة رأسية: بنحجزها من الأول عشان الكابشن مايخرجش بره الكادر */
  const tiltK=Math.sin(Math.min(70,Math.abs(n(d.angle0,0)))*Math.PI/180)*.5;
  const bw=Math.max(S0*.18,Math.min(bwT,room/(rat*(capTxt?1.13:1)+tiltK)));
  const bh0=bw*rat;
  let capH=capTxt?bh0*.13:0;
  let hangLen=noHang?0:cl(h-topY-bh0-capGap-capH-h*.06,hangMin,n(d.len,.42)*h);
  const el0=c.el||(c.media&&c.media.el);
  const hasImg=!!(el0&&(el0.videoWidth||el0.naturalWidth||el0.width));
  const ttl=(c.card&&c.card.title!=null)?c.card.title:(P.title||"");
  const sbb=(c.card&&c.card.sub!=null)?c.card.sub:(P.sub||"");
  let bh=bw*rat;
  /* لو مفيش صورة: اللوح بيتقلّص على قد النص (أو يفضل مقاسه لو النص طويل) */
  if(!hasImg&&(ttl||sbb)&&d.fit!==0){
   const iw0=bw-pad*2;
   const mctx=mctxOf(d);
   if(mctx){
    const fam0=(window.FONTS&&FONTS[0])||"sans-serif";
    const b1=fitBlock(mctx,ttl||" ",iw0,iw0*.9,iw0*.15,fam0,800,3);
    const b2=sbb?fitBlock(mctx,sbb,iw0,iw0*.6,iw0*.075,fam0,500,3):null;
    const need=pad*2+b1.lines.length*b1.lh+(b2?pad*.6+b2.lines.length*b2.lh:0)+pad*.8;
    bh=cl(need,bw*.42,bw*rat);
   }
  }
  capH=capTxt?bh*.13:0;
  hangLen=noHang?0:cl(h-topY-bh-capGap-capH-h*.06,hangMin,n(d.len,.42)*h);
  const px=n(P.x,.5)*w;
  const ph=window.PHYS?PHYS.pendulum({len:Math.max(.06,hangLen/Math.max(1,h))*1.7,angle0:d.lock?0:d.angle0,
    damp:d.damp,idle:d.lock?0:d.idle,idleHz:d.idleHz,gravity:9.81},lt):{angle:0};
  const ang=(FACE||noHang)?0:((d.lock?0:ph.angle)*Math.PI/180);
  const ax=px, ay=noHang?Math.max(h*.05,(h-bh-capH)*.5):topY;                                  /* نقطة التعليق */
  const cx=ax+Math.sin(ang)*hangLen, cy=ay+Math.cos(ang)*hangLen;  /* مركز اللوح */
  ctx.save();
  if(d.shadow&&!FACE){
   const gs=groundShadow(bw*.42,bh*.055,Math.max(2,w*.012),.34*d.shadow);
   ctx.save();
   ctx.drawImage(gs.cv,cx+Math.sin(ang)*bh*.3-gs.cv.width/2,cy+bh*1.02-gs.cv.height/2);
   ctx.restore();
  }
  /* التعليق */
  const rx=cx-bw/2, ry=cy, rad=n(d.rad,.028)*w;
  try{if(window.CARDS)window.CARDS.lastRect={x:rx,y:ry,w:bw,h:bh,ax:ax,ay:ay,ang:ang}}catch(e){}   /* نهاية التعليق = حد اللوح العلوي، فاللوح كله تحت المشبك */
  if(FACE){
   /* الكابشن جزء من سطح الكارت: بنضمه لمساحة الوش عشان يتلف مع الكارت */
   const capTxt0=(c.card&&c.card.cap)||P.cap||"";
   FACE.rect={x:rx,y:ry,w:bw,h:bh,bh:bh,ax:ax,ay:ay,cx:cx,cy:cy,rad:rad,ang:ang};
  }
  ctx.save();ctx.strokeStyle=d.hang==="string"?"#d8cfbb":"#a9a9a9";ctx.fillStyle=ctx.strokeStyle;
  if(!FACE&&!noHang){
  if(d.hang==="chain"||d.hang==="chain2"){
   const cols=d.hang==="chain2"?[-bw*.3,bw*.3]:[0];
   for(const off of cols){
    const ex=cx+off*Math.cos(ang), ey=ry+off*Math.sin(ang);
    const dxs=ex-ax, dys=ey-ay, L2=Math.hypot(dxs,dys)||1;
    const ux=dxs/L2, uy=dys/L2;
    const lw=Math.max(5,Math.min(w,h)*.0165);       /* عرض الحلقة */
    const lh=lw*1.9, step=lh*.74;
    const cnt=Math.max(1,Math.round(L2/step));
    for(let i=0;i<cnt;i++){
     const px2=ax+ux*(i+.5)*(L2/cnt), py2=ay+uy*(i+.5)*(L2/cnt);
     ctx.save();ctx.translate(px2,py2);ctx.rotate(Math.atan2(uy,ux)+(i%2?Math.PI/2:0));
     ctx.lineWidth=Math.max(1,w*.0026);ctx.strokeStyle="#b9b9b9";
     ctx.beginPath();ctx.ellipse(0,0,lh*.42,lw*.42,0,0,TAU);ctx.stroke();
     ctx.restore();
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
  ctx.restore();}
  /* اللوح */
  if(!FACE)addRect(ctx,{x:rx,y:ry,w:bw,h:bh+(capH?capH+pad*.5:0)});
  ctx.save();ctx.translate(ax,ay);ctx.rotate(ang);ctx.translate(-ax,-ay);
  ctx.save();
  if(!FACE){ctx.shadowColor="rgba(0,0,0,.42)";ctx.shadowBlur=w*.018;ctx.shadowOffsetY=w*.006}
  STY_BACK(ctx,d.style,rx,ry,bw,bh,rad,w);
  if(d.panelImg&&d.panelImg.width){
   ctx.save();roundRect(ctx,rx,ry,bw,bh,rad);ctx.clip();
   const pi=d.panelImg,pir=pi.width/pi.height,br2=bw/bh;
   let sw2,sh2,sx2,sy2;
   if(pir>br2){sh2=pi.height;sw2=sh2*br2;sx2=(pi.width-sw2)/2;sy2=0}
   else{sw2=pi.width;sh2=sw2/br2;sx2=0;sy2=(pi.height-sh2)/2}
   ctx.drawImage(pi,sx2,sy2,sw2,sh2,rx,ry,bw,bh);ctx.restore();
  }else{ctx.fillStyle=d.panel||"#f4f1ea";roundRect(ctx,rx,ry,bw,bh,rad);ctx.fill()}
  ctx.restore();
  STY_FRONT(ctx,d.style,rx,ry,bw,bh,rad,w);
  const iw2=bw-pad*2, ih2=bh-pad*2;
  /* النص جوه لوح مايل يفضل أفقي: بندوّر الصندوق بعكس ميل اللوح حوالين مركزه */
  const level=(x,y,w2,h2,fn)=>{ctx.save();const mx=x+w2/2,my=y+h2/2;
   ctx.translate(mx,my);ctx.rotate(-ang);ctx.translate(-mx,-my);try{fn()}finally{ctx.restore()}};
  /* شريحة تصنيف (عاجل/تحذير/تصحيح) — بتترسم أفقية زي النص */
  const drawTag=(x,y)=>{
   if(TXT_OFF)return 0;
   const txt=String(d.tag||"").trim();if(!txt)return 0;
   const fam=(window.FONTS&&FONTS[0])||"sans-serif";
   const fs2=Math.max(10,Math.min(bw*.075,bw*.062));
   const mctx2=mctxOf(d);
   let tw=bw*.3;
   if(mctx2){mctx2.font="800 "+fs2+"px "+fam;tw=mctx2.measureText(txt).width+fs2*1.1}
   const th=fs2*1.75;
   level(x,y,tw,th,()=>{
    ctx.save();ctx.fillStyle=d.tagCol||"#c62828";
    roundRect(ctx,x,y,tw,th,th*.34);ctx.fill();
    ctx.fillStyle="#fff";ctx.direction="rtl";ctx.textAlign="center";ctx.textBaseline="middle";
    ctx.font="800 "+fs2+"px "+fam;ctx.fillText(txt,x+tw/2,y+th/2+fs2*.04);ctx.restore();
   });
   return th;
  };
  const el=c.el||(c.media&&c.media.el);
  const lay0=d.lay||"auto";
  const hasText=!!(ttl||sbb);
  /* "auto" مع صورة/فيديو ونص: النص يترسم فوق الميديا (كان بيضيع) */
  const lay=(lay0==="auto"&&hasText)?"over":lay0;
  if(el&&(el.videoWidth||el.naturalWidth||el.width)){
   if(lay==="over"&&hasText){
    /* صورة تملأ اللوح والعنوان فوقها على تدرّج غامق */
    drawCover(ctx,el,rx+pad,ry+pad,iw2,ih2,P.posx,P.posy,rad,P);
    drawTag(rx+pad,ry+pad);
    const scH=TXT_OFF?0:ih2*Math.max(.22,Math.min(.7,n(d.scrim,.5)));
    if(!TXT_OFF){const gr=ctx.createLinearGradient(0,ry+pad+ih2-scH,0,ry+pad+ih2);
    gr.addColorStop(0,"rgba(0,0,0,0)");gr.addColorStop(.55,"rgba(0,0,0,.55)");gr.addColorStop(1,"rgba(0,0,0,.86)");
    ctx.save();roundRect(ctx,rx+pad,ry+pad,iw2,ih2,rad);ctx.clip();
    ctx.fillStyle=gr;ctx.fillRect(rx+pad,ry+pad+ih2-scH,iw2,scH);ctx.restore();}
    const tw=iw2-pad*.7, tx3=rx+pad+pad*.35;
    const famM=(window.FONTS&&FONTS[0])||"sans-serif";
    const mctx=mctxOf(d);
    const bottomY=ry+pad+ih2-pad*.45;
    let ttlH=scH*.46, subH=scH*.26, gap2=scH*.06;
    if(mctx){
     const b1=fitBlock(mctx,ttl||" ",tw,scH*.52,iw2*.125,famM,800,2);
     const b2=sbb?fitBlock(mctx,sbb,tw,scH*.26,iw2*.058,famM,500,2):null;
     ttlH=b1.lines.length*b1.lh*1.06;
     subH=b2?b2.lines.length*b2.lh*1.06:0;
     gap2=b2?scH*.05:0;
    }
    const subY=bottomY-subH, ttlY=subY-gap2-ttlH;
    if(!TXT_OFF){
    level(tx3,ttlY,tw,ttlH,()=>{
     drawBlock(ctx,ttl,tx3,ttlY,tw,ttlH,{fs:iw2*.125,col:"#ffffff",weight:800,maxLines:2})});
    if(sbb)level(tx3,subY,tw,subH,()=>{
     drawBlock(ctx,sbb,tx3,subY,tw,subH,{fs:iw2*.058,col:"rgba(255,255,255,.94)",weight:500,maxLines:2})});}
   }else if(lay==="under"&&hasText){
    /* صورة فوق والنص تحتها جوه نفس الورقة */
    const split=Math.max(.42,Math.min(.78,n(d.split,.62)));
    const ih3=ih2*split;
    drawCover(ctx,el,rx+pad,ry+pad,iw2,ih3,P.posx,P.posy,rad,P);
    drawTag(rx+pad,ry+pad);
    const ty0=ry+pad+ih3+pad*.55, room2=Math.max(pad*2,ih2-ih3-pad*1.1);
    const mctxU=mctxOf(d);
    if(!TXT_OFF)tsBlock(ctx,mctxU,ttl,sbb,{x:rx+pad,y:ty0,w:iw2,h:room2},
     {tFs:d.big?iw2*.34:iw2*.125,sFs:d.big?iw2*.07:iw2*.058,family:(window.FONTS&&FONTS[0])||"sans-serif",
      col:d.ink||"#151515",anchor:"center",pad:pad,level:level});
   }else{
    drawCover(ctx,el,rx+pad,ry+pad,iw2,ih2,P.posx,P.posy,rad,P);
   }
  }else if(!hasText&&d.ph!==0&&!TXT_OFF){
   /* مفيش صورة ومفيش نص: خانة صورة مقصودة، مش لوح فاضي */
   ctx.save();
   ctx.fillStyle="rgba(0,0,0,.045)";roundRect(ctx,rx+pad,ry+pad,iw2,ih2,rad*.5);ctx.fill();
   ctx.strokeStyle="rgba(0,0,0,.28)";ctx.lineWidth=Math.max(1.2,w*.0028);
   ctx.setLineDash([Math.max(4,w*.012),Math.max(3,w*.008)]);
   roundRect(ctx,rx+pad+w*.012,ry+pad+w*.012,iw2-w*.024,ih2-w*.024,rad*.5);ctx.stroke();ctx.setLineDash([]);
   const gx=rx+bw/2, gy=ry+bh/2-ih2*.05, gs=Math.min(iw2,ih2)*.16;
   ctx.fillStyle="rgba(0,0,0,.32)";
   roundRect(ctx,gx-gs,gy-gs*.72,gs*2,gs*1.44,gs*.18);ctx.fill();
   ctx.fillStyle=d.panel||"#f4f1ea";
   ctx.beginPath();ctx.arc(gx-gs*.34,gy-gs*.18,gs*.17,0,TAU);ctx.fill();
   ctx.beginPath();ctx.moveTo(gx-gs*.8,gy+gs*.6);ctx.lineTo(gx-gs*.1,gy-gs*.06);ctx.lineTo(gx+gs*.8,gy+gs*.62);ctx.closePath();ctx.fill();
   ctx.fillStyle="rgba(0,0,0,.42)";ctx.direction="rtl";ctx.textAlign="center";ctx.textBaseline="middle";
   const fam0=(window.FONTS&&FONTS[0])||"sans-serif";
   let lbl="خانة صورة — اختار صورة من اللوحة",lf=Math.max(9,iw2*.062);
   ctx.font="600 "+lf+"px "+fam0;
   let g2=0;
   while(ctx.measureText(lbl).width>iw2*.88&&lf>8&&g2++<40){lf*=0.94;ctx.font="600 "+lf+"px "+fam0}
   if(ctx.measureText(lbl).width>iw2*.88)lbl="خانة صورة";
   ctx.fillText(lbl,gx,gy+gs*1.3);
   ctx.restore();
  }else{
   ctx.save();ctx.fillStyle=d.ink||"#151515";
   const title=ttl,sub=sbb;
   const chipH=d.tag?drawTag(rx+pad,ry+pad)+pad*.35:0;
   const capInside=(FACE&&d.cap)?Math.max(h*.055,capH*0.92):0;
   const innerY=ry+pad+chipH, innerH=Math.max(pad*2,ih2-chipH-capInside);
   const al=d.align||"top";
   const mctxN=mctxOf(d);
   if(!TXT_OFF)tsBlock(ctx,mctxN,title,sub,{x:rx+pad,y:innerY,w:iw2,h:innerH},
    {tFs:d.big?iw2*.34:iw2*.15,sFs:iw2*.075,family:(window.FONTS&&FONTS[0])||"sans-serif",
     col:d.ink||"#151515",subAlpha:.72,anchor:al==="center"?"center":(al==="bottom"?"bottom":"top"),pad:pad,level:level});
   ctx.restore();
  }
  if(d.cap){
   const txt=(c.card&&c.card.cap)||P.cap;
   if(txt&&FACE){
    /* في مود 3D الكابشن مطبوع على سطح الكارت نفسه، مقصوص على حدوده */
    const ch2=Math.max(h*.055,capH*0.92);
    const cy2=ry+bh-ch2;
    ctx.save();
    ctx.beginPath();roundRect(ctx,rx,ry,bw,bh,rad);ctx.clip();
    ctx.fillStyle="rgba(8,8,10,.94)";
    ctx.fillRect(rx,cy2,bw,ch2+rad);
    if(!TXT_OFF)drawBlock(ctx,txt,rx+pad*.5,cy2,bw-pad,ch2,{fs:ch2*.46,col:"#fff",weight:600,maxLines:1,align:"center"});
    ctx.restore();
   }else if(txt){
    const ch2=Math.max(h*.055,capH*0.92);
    const cy2=ry+bh+capGap;
    addRect(ctx,{x:rx,y:cy2,w:bw,h:ch2});
    ctx.save();ctx.fillStyle=FACE?"rgba(8,8,10,1)":"rgba(8,8,10,.88)";
    roundRect(ctx,rx,cy2,bw,ch2,Math.min(rad*1.4,ch2*.28));ctx.fill();
    if(!TXT_OFF)drawBlock(ctx,txt,rx+pad*.5,cy2,bw-pad,ch2,{fs:ch2*.46,col:"#fff",weight:600,maxLines:1,align:"center"});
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
  const text=(c.card&&c.card.text)||P.text||"";
  const dir=d.dir||"left";
  const mS=Math.min(w,h);
  const off=n(d.off,.014)*mS;
  const margin=n(d.margin,.05);
  const th=Math.max(2,n(d.th,.013)*mS);          /* سُمك السهم — رفيع، هو مش الموضوع */
  const tip=th*n(d.tip,2.4);
  const fsBase=Math.max(9,n(d.fs,.030)*mS);
  const fam=(window.FONTS&&FONTS[0])||"sans-serif";
  const DV={left:[-1,0],right:[1,0],up:[0,-1],down:[0,1]}[dir]||[-1,0];
  const ax=cl(n(P.ax,P.x!=null?P.x:.5)*w,margin*w,w-margin*w);
  const ay=cl(n(P.ay,P.y!=null?P.y:.5)*h,margin*h,h-margin*h);
  const roomFor=(v)=>{
   const rx=v[0]<0?(ax-margin*w):(v[0]>0?(w-margin*w-ax):Infinity);
   const ry=v[1]<0?(ay-margin*h):(v[1]>0?(h-margin*h-ay):Infinity);
   return Math.max(0,Math.min(rx,ry)-off);
  };
  let BD=[-DV[0],-DV[1]];
  const want=Math.max(24,n(d.len,.30)*w*k);
  if(roomFor(BD)<want&&roomFor([-BD[0],-BD[1]])>roomFor(BD))BD=[-BD[0],-BD[1]];
  /* مستطيل جسم السهم في إحداثيات الكادر — عشان مايدخلش جوه كارت أو كابشن */
  const bodyRect=(v,len2)=>{
   const x2=ax+v[0]*len2, y2=ay+v[1]*len2;
   return {x:Math.min(ax,x2)-th*1.3,y:Math.min(ay,y2)-th*1.3,w:Math.abs(x2-ax)+th*2.6,h:Math.abs(y2-ay)+th*2.6};
  };
  const alt=[-BD[0],-BD[1]];
  const fits=(v,len2)=>roomFor(v)>=len2&&!collides(ctx,bodyRect(v,len2));
  let len0=Math.min(Math.max(16,roomFor(BD)),Math.max(want,24));
  if(!fits(BD,len0)&&fits(alt,len0))BD=alt;
  if(!fits(BD,len0)){
   /* قصّر لحد ما يخرج من الكارت */
   for(let q=1;q<=8;q++){const cand=len0*(1-q*0.11);if(cand>16&&fits(BD,cand)){len0=cand;break}}
  }
  const avail=Math.max(16,roomFor(BD));
  const len=Math.min(avail,Math.max(len0,16));
  const alpha=n(d.op,.82)*(k>=1?1:Math.max(0,k));
  /* جسم السهم نفسه */
  ctx.save();ctx.translate(ax,ay);ctx.rotate(Math.atan2(BD[1],BD[0]));
  ctx.globalAlpha=alpha;ctx.fillStyle=d.col||"#141414";
  const L=off+len;
  ctx.beginPath();
  ctx.moveTo(off,0);
  ctx.lineTo(off+tip,-th*1.15);
  ctx.lineTo(off+tip,-th*.34);
  ctx.lineTo(L,-th*.34);
  ctx.lineTo(L,th*.34);
  ctx.lineTo(off+tip,th*.34);
  ctx.lineTo(off+tip,th*1.15);
  ctx.closePath();ctx.fill();
  ctx.restore();
  if(!text)return;
  /* النص أفقي دايمًا — العربي مايتقريش بالعرض */
  const mid=[ax+BD[0]*L/2,ay+BD[1]*L/2];
  const N=[-BD[1],BD[0]];
  const maxW=Math.min(w*.46,Math.max(w*.26,L*.95));
  ctx.save();let fs=fsBase;ctx.font="700 "+fs+"px "+fam;
  let g=0;
  while(fs>8&&wrap(ctx,text,maxW).length>2&&g++<40){fs*=0.94;ctx.font="700 "+fs+"px "+fam}
  const lines=wrap(ctx,text,maxW),lh=fs*1.26,bh2=lines.length*lh;
  let bwid=8;for(const l2 of lines)bwid=Math.max(bwid,ctx.measureText(l2).width);
  ctx.restore();
  const padL=fs*.55;
  const place=(sgn,extra)=>{
   const dist=th*1.5+extra+bh2/2;
   let x=mid[0]+N[0]*sgn*dist-bwid/2-padL, y=mid[1]+N[1]*sgn*dist-bh2/2-fs*.2;
   x=cl(x,margin*w,w-margin*w-(bwid+padL*2));
   y=cl(y,margin*h,h-margin*h-bh2);
   return {x,y,w:bwid+padL*2,h:bh2+fs*.4};
  };
  let box=null;
  for(const sgn of [1,-1]){
   for(const extra of [0,bh2*.85,bh2*1.8]){
    const cand=place(sgn,extra);
    if(!collides(ctx,cand)){box=cand;break}
   }
   if(box)break;
  }
  if(!box)box=place(1,0);
  addRect(ctx,box);
  ctx.save();
  ctx.globalAlpha=Math.min(1,alpha+.2);
  if(d.pill!==0){
   ctx.fillStyle="rgba(8,8,10,"+n(d.pillOp,.55)+")";
   roundRect(ctx,box.x,box.y,box.w,box.h,Math.min(box.h*.34,fs*.5));ctx.fill();
  }
  const rtl=isRTL(text);
  ctx.direction=rtl?"rtl":"ltr";ctx.textAlign=rtl?"right":"left";ctx.textBaseline="top";
  ctx.font="700 "+fs+"px "+fam;ctx.fillStyle=d.ink||"#fff";
  let ty=box.y+(box.h-bh2)/2;
  const tx2=rtl?box.x+box.w-padL:box.x+padL;
  for(const l2 of lines){ctx.fillText(l2,tx2,ty);ty+=lh}
  ctx.restore();
 }
 /* ---------- نقطة الدخول من drawClip ---------- */
 function draw(ctx,c,t,w,h,px,py){
  if((c.card&&c.card.m3d)||c.m3d){if(window.CARD3D){try{CARD3D.draw(ctx,c,t,w,h);return}catch(e){try{console.error("card3d",e)}catch(_){}}}}
  const kind=(c.card&&c.card.tpl)||c.tpl||"board";
  if(kind==="arrow")drawArrow(ctx,c,t,w,h);
  else drawBoard(ctx,c,t,w,h);
 }
 /* ---------- رسم وش الكارت لوحده (للنسخة الـ3D) ---------- */
 function face(c,t,w,h){
  const cv=document.createElement("canvas");cv.width=Math.max(2,Math.round(w));cv.height=Math.max(2,Math.round(h));
  const g=cv.getContext("2d");
  const hold={rect:null};window.__CARDFACE=hold;
  try{drawBoard(g,c,t,cv.width,cv.height)}catch(e){try{console.error("face",e)}catch(_){}}
  finally{window.__CARDFACE=null}
  return {cv:cv,rect:hold.rect};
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

 /* ---------- ستايلات الكارت: ديكور حوالين نفس اللوح، بدون أي كانفس جديد ---------- */
 const STYLE_LIST=[
  ["clean","نضيف"],
  ["tape","شرايط لاصقة"],
  ["pin","دبوس"],
  ["clip","كلبس ورق"],
  ["frame","برواز خشب"],
  ["mat","باسبارتو"],
  ["ruled","ورق مسطر"],
  ["scallop","حواف موجة"],
  ["sticker","استيكر"],
  ["twine","خيط كرافت"],
  ["metal","لوح معدن"],
  ["ribbon","شريط قماش"],
  ["peg","ملقط خشب"],
  ["wax","ختم شمع"],
  ["sleeve","جراب بلاستيك"],
  ["spiral","دفتر حلزوني"],
  ["ticket","تذكرة مثقبة"],
  ["cork","لوح فلين"],
  ["brass","برواز نحاس"],
  ["chalk","سبورة"],
  ["stack","ورق مركوم"],
  ["hazard","شريط تحذير"],
  ["wood","لوح خشب"],
  ["crumple","ورق مجعد"],
  ["sticky","ملاحظة لاصقة"],
  ["badge","بج بحبل"],
  ["stamp","ختم بريدي"],
  ["glass","لوح زجاج"],
  ["zigzag","حواف زجزاج"],
  ["measure","شريط قياس"],
  ["tv","برواز تلفزيون"],
  ["notebook","دفتر مخيط"],
  ["chalktray","سبورة بطباشير"],
  ["leather","جلد مخيط"],
  ["holo","ورق هولوجرام"],
  ["folder","فولدر بلسان"],
  ["receipt","فاتورة"],
  ["neon","نيون"],
  ["canvas","لوحة كانفاس"],
  ["clipboard","برواز كلبس"],
  ["mosaic","فسيفساء"],
  ["kraft","كرافت مخيّط"],
  ["blueprint","مخطط هندسي"],
  ["carbon","ألياف كربون"],
  ["postcard","بطاقة بريدية"],
  ["marble","رخام"],
  ["gridgraph","شبكة جراف"],
  ["perforated","حواف مثقّبة"],
  ["goldfoil","ورق ذهبي"],
  ["denim","جينز"]
 ];
 function rr(g,x,y,w2,h2,r2){r2=Math.max(0,Math.min(r2,Math.min(w2,h2)*.5));
  g.beginPath();g.moveTo(x+r2,y);g.lineTo(x+w2-r2,y);g.quadraticCurveTo(x+w2,y,x+w2,y+r2);
  g.lineTo(x+w2,y+h2-r2);g.quadraticCurveTo(x+w2,y+h2,x+w2-r2,y+h2);
  g.lineTo(x+r2,y+h2);g.quadraticCurveTo(x,y+h2,x,y+h2-r2);
  g.lineTo(x,y+r2);g.quadraticCurveTo(x,y,x+r2,y);g.closePath()}
 function tapeStrip(g,x,y,w2,h2,ang){
  g.save();g.translate(x,y);g.rotate(ang);
  g.fillStyle="rgba(228,214,178,.86)";g.fillRect(-w2/2,-h2/2,w2,h2);
  g.strokeStyle="rgba(180,165,130,.55)";g.lineWidth=Math.max(1,h2*.06);
  for(let i=-1;i<=1;i++){g.beginPath();g.moveTo(-w2/2,h2*i*.26);g.lineTo(w2/2,h2*i*.26);g.stroke()}
  g.restore();
 }
 const STYB={
  frame(g,st,x,y,w2,h2,rad,w){
   if(st!=="frame"&&st!=="metal")return;
   const b=Math.min(w2,h2)*.035;
   if(st==="frame"){
    const gr=g.createLinearGradient(x,y,x+w2,y+h2);
    gr.addColorStop(0,"#8a5a30");gr.addColorStop(.5,"#6d4522");gr.addColorStop(1,"#4e3117");
    g.fillStyle=gr;rr(g,x-b,y-b,w2+b*2,h2+b*2,rad+b*.6);g.fill();
    g.strokeStyle="rgba(0,0,0,.35)";g.lineWidth=Math.max(1,b*.18);rr(g,x-b*.35,y-b*.35,w2+b*.7,h2+b*.7,rad+b*.3);g.stroke();
   }else{
    const gr=g.createLinearGradient(x,y,x+w2*.4,y+h2);
    gr.addColorStop(0,"#9aa3ad");gr.addColorStop(.45,"#c8cfd6");gr.addColorStop(1,"#7d868f");
    g.fillStyle=gr;rr(g,x-b,y-b,w2+b*2,h2+b*2,rad*.5);g.fill();
   }
  },
  mat(g,st,x,y,w2,h2,rad){
   if(st!=="mat")return;
   const b=Math.min(w2,h2)*.07;
   g.fillStyle="#fbfaf7";rr(g,x-b,y-b,w2+b*2,h2+b*2,rad*.4);g.fill();
   g.strokeStyle="rgba(0,0,0,.14)";g.lineWidth=Math.max(1,b*.05);rr(g,x-b*.55,y-b*.55,w2+b*1.1,h2+b*1.1,rad*.3);g.stroke();
  },
  stack(g,st,x,y,w2,h2,rad){
   if(st!=="stack")return;
   const d=Math.max(6,Math.min(w2,h2)*.06);
   g.save();
   g.fillStyle="rgba(222,209,182,.97)";rr(g,x+d,y-d*.7,w2,h2,rad);g.fill();
   g.strokeStyle="rgba(0,0,0,.12)";g.lineWidth=Math.max(1,d*.1);rr(g,x+d,y-d*.7,w2,h2,rad);g.stroke();
   g.fillStyle="rgba(240,232,214,.98)";rr(g,x+d*.5,y+d*.35,w2,h2,rad);g.fill();
   g.restore();
  },
  sleeve(g,st,x,y,w2,h2,rad,w){
   if(st!=="sleeve")return;
   const b=Math.min(w2,h2)*.045;
   g.save();g.fillStyle="rgba(255,255,255,.20)";rr(g,x-b,y-b,w2+b*2,h2+b*2,rad*1.4);g.fill();
   g.strokeStyle="rgba(255,255,255,.75)";g.lineWidth=Math.max(1.5,b*.12);rr(g,x-b,y-b,w2+b*2,h2+b*2,rad*1.4);g.stroke();
   g.restore();
  },
  cork(g,st,x,y,w2,h2,rad,w){
   if(st!=="cork")return;
   const b=Math.min(w2,h2)*.06;
   g.save();g.fillStyle="#c99a63";rr(g,x-b,y-b,w2+b*2,h2+b*2,rad*.7);g.fill();
   g.globalAlpha=.35;g.strokeStyle="#8a5f33";g.lineWidth=Math.max(1,b*.05);
   for(let i=0;i<14;i++){const px=x-b+((i*97)%Math.max(1,(w2+b*2))), py=y-b+((i*61)%Math.max(1,(h2+b*2)));
    g.beginPath();g.arc(px,py,Math.max(1,b*.12),0,TAU);g.stroke()}
   g.restore();
  },
  brass(g,st,x,y,w2,h2,rad,w){
   if(st!=="brass")return;
   const b=Math.min(w2,h2)*.04;
   const gr=g.createLinearGradient(x,y,x+w2,y+h2);
   gr.addColorStop(0,"#e6c987");gr.addColorStop(.4,"#b98f3f");gr.addColorStop(.7,"#e8d29a");gr.addColorStop(1,"#96702a");
   g.fillStyle=gr;rr(g,x-b,y-b,w2+b*2,h2+b*2,rad*.9);g.fill();
   g.strokeStyle="rgba(60,44,14,.5)";g.lineWidth=Math.max(1,b*.1);rr(g,x-b*.45,y-b*.45,w2+b*.9,h2+b*.9,rad*.5);g.stroke();
  },
  ticket(g,st,x,y,w2,h2,rad,w){
   if(st!=="ticket")return;
   const n2=Math.max(4,Math.round(h2/(Math.min(w2,h2)*.11))), r=Math.max(6,Math.min(w2,h2)*.042);
   g.save();g.fillStyle="rgba(0,0,0,0)";
   g.globalCompositeOperation="destination-out";
   for(let i=0;i<n2;i++){const yy=y+(i+.5)*(h2/n2);
    g.beginPath();g.arc(x,yy,r,0,TAU);g.fill();
    g.beginPath();g.arc(x+w2,yy,r,0,TAU);g.fill()}
   g.restore();
  },
  wood(g,st,x,y,w2,h2,rad,w){
   if(st!=="wood")return;
   const b=Math.min(w2,h2)*.05;
   g.save();g.fillStyle="#9c6b3f";rr(g,x-b,y-b,w2+b*2,h2+b*2,rad*.6);g.fill();
   g.strokeStyle="rgba(70,44,20,.45)";g.lineWidth=Math.max(1,b*.08);
   for(let i=1;i<4;i++){const yy=y-b+(h2+b*2)*i/4;g.beginPath();g.moveTo(x-b,yy);g.lineTo(x+w2+b,yy+((i%2)?1.5:-1.5));g.stroke()}
   g.globalAlpha=.22;g.strokeStyle="#5d3a18";
   for(let i=0;i<9;i++){const yy=y+((i*53)%Math.max(1,h2));g.beginPath();g.moveTo(x,yy);g.bezierCurveTo(x+w2*.3,yy+4,x+w2*.6,yy-5,x+w2,yy+2);g.stroke()}
   g.restore();
  },
  sticky(g,st,x,y,w2,h2,rad,w){
   if(st!=="sticky")return;
   const c2=Math.min(w2,h2)*.2;
   g.save();
   g.fillStyle="rgba(0,0,0,.22)";
   g.beginPath();g.moveTo(x+w2-c2,y+h2);g.lineTo(x+w2,y+h2-c2);g.lineTo(x+w2-c2*.15,y+h2+c2*.42);g.closePath();g.fill();
   g.fillStyle="rgba(255,255,255,.55)";
   g.beginPath();g.moveTo(x+w2-c2,y+h2);g.lineTo(x+w2,y+h2-c2);g.lineTo(x+w2-c2*.62,y+h2-c2*.1);g.closePath();g.fill();
   g.restore();
  },
  glass(g,st,x,y,w2,h2,rad,w){
   if(st!=="glass")return;
   const b=Math.min(w2,h2)*.05;
   g.save();g.fillStyle="rgba(198,226,238,.22)";rr(g,x-b,y-b,w2+b*2,h2+b*2,rad*1.2);g.fill();
   g.strokeStyle="rgba(255,255,255,.8)";g.lineWidth=Math.max(1.5,b*.16);rr(g,x-b,y-b,w2+b*2,h2+b*2,rad*1.2);g.stroke();
   g.globalAlpha=.18;g.fillStyle="#ffffff";g.beginPath();
   g.moveTo(x-b,y+h2*.55);g.lineTo(x+w2*.55,y-b);g.lineTo(x+w2*.72,y-b);g.lineTo(x-b,y+h2*.78);g.closePath();g.fill();
   g.restore();
  },
  tv(g,st,x,y,w2,h2,rad,w){
   if(st!=="tv")return;
   const b=Math.min(w2,h2)*.07;
   g.save();g.fillStyle="#20242a";rr(g,x-b,y-b,w2+b*2,h2+b*2,rad*1.6);g.fill();
   g.strokeStyle="rgba(255,255,255,.16)";g.lineWidth=Math.max(1,b*.1);rr(g,x-b*.5,y-b*.5,w2+b,h2+b,rad*1.2);g.stroke();
   g.restore();
  },
  notebook(g,st,x,y,w2,h2,rad,w){
   if(st!=="notebook")return;
   const b=Math.max(4,Math.min(w2,h2)*.03);
   g.save();g.strokeStyle="rgba(92,62,36,.95)";g.lineWidth=Math.max(2.5,b*.95);
   const n2=Math.max(4,Math.round(h2/(Math.min(w2,h2)*.1)));
   for(let i=0;i<n2;i++){const yy=y+b+i*(h2-b*2)/(n2-1||1);
    g.beginPath();g.moveTo(x-b*1.6,yy);g.lineTo(x+b*.6,yy);g.stroke()}
   g.strokeStyle="rgba(90,60,34,.5)";g.lineWidth=Math.max(1,b*.35);
   g.beginPath();g.moveTo(x-b*.5,y);g.lineTo(x-b*.5,y+h2);g.stroke();
   g.restore();
  },
  leather(g,st,x,y,w2,h2,rad,w){
   if(st!=="leather")return;
   const b=Math.min(w2,h2)*.055;
   const gr=g.createLinearGradient(x,y,x+w2,y+h2);
   gr.addColorStop(0,"#6b4a2f");gr.addColorStop(.5,"#54371f");gr.addColorStop(1,"#3d2715");
   g.save();g.fillStyle=gr;rr(g,x-b,y-b,w2+b*2,h2+b*2,rad*1.2);g.fill();
   g.strokeStyle="rgba(232,214,180,.65)";g.lineWidth=Math.max(1,b*.12);g.setLineDash([b*.7,b*.5]);
   rr(g,x-b*.45,y-b*.45,w2+b*.9,h2+b*.9,rad*.9);g.stroke();g.setLineDash([]);
   g.restore();
  },
  folder(g,st,x,y,w2,h2,rad,w){
   if(st!=="folder")return;
   const b=Math.max(6,Math.min(w2,h2)*.09);
   g.save();g.fillStyle="#d9a94e";
   g.beginPath();g.moveTo(x-b,y-b);g.lineTo(x+w2*.42,y-b);g.lineTo(x+w2*.5,y-b*.35);g.lineTo(x+w2+b,y-b*.35);
   g.lineTo(x+w2+b,y+h2+b);g.lineTo(x-b,y+h2+b);g.closePath();g.fill();
   g.restore();
  },
  clipboard(g,st,x,y,w2,h2,rad,w){
   if(st!=="clipboard")return;
   const b=Math.max(6,Math.min(w2,h2)*.05);
   g.save();g.fillStyle="#8a6b45";rr(g,x-b,y-b,w2+b*2,h2+b*2,rad*.8);g.fill();
   g.fillStyle="#c9ced4";rr(g,x+w2*.36,y-b*1.5,w2*.28,b*1.5,b*.3);g.fill();
   g.restore();
  },
  scallop(g,st,x,y,w2,h2,rad){
   if(st!=="scallop")return;
   const b=Math.min(w2,h2)*.03,n2=Math.max(6,Math.round(w2/(b*2.2)));
   g.fillStyle="#f3ead6";g.beginPath();
   for(let i=0;i<n2;i++){const t=(i+.5)/n2;g.arc(x+w2*t,y-b,b*.9,0,Math.PI,true)}
   g.fill();
   g.beginPath();
   for(let i=0;i<n2;i++){const t=(i+.5)/n2;g.arc(x+w2*t,y+h2+b,b*.9,0,Math.PI,false)}
   g.fill();
  },
  sticker(g,st,x,y,w2,h2,rad,w){
   if(st!=="sticker")return;
   const b=Math.min(w2,h2)*.035;
   g.save();g.shadowColor="rgba(0,0,0,.35)";g.shadowBlur=w*.012;g.shadowOffsetY=w*.004;
   g.fillStyle="#ffffff";rr(g,x-b,y-b,w2+b*2,h2+b*2,rad+b);g.fill();g.restore();
  },
  twine(g,st,x,y,w2,h2,rad,w){
   if(st!=="twine")return;
   const k=Math.min(w2,h2), lw=Math.max(3,k*.016);
   const ax=x+w2*.5, ay=y-k*.22;
   g.save();g.strokeStyle="#c79a63";g.lineWidth=lw;g.lineCap="round";
   g.beginPath();g.moveTo(x+w2*.12,y);g.quadraticCurveTo(x+w2*.24,ay+k*.05,ax,ay);g.stroke();
   g.beginPath();g.moveTo(x+w2*.88,y);g.quadraticCurveTo(x+w2*.76,ay+k*.05,ax,ay);g.stroke();
   g.strokeStyle="rgba(120,84,48,.55)";g.lineWidth=lw*.45;
   g.beginPath();g.moveTo(x+w2*.12,y);g.quadraticCurveTo(x+w2*.24,ay+k*.05,ax,ay);g.stroke();
   g.beginPath();g.moveTo(x+w2*.88,y);g.quadraticCurveTo(x+w2*.76,ay+k*.05,ax,ay);g.stroke();
   g.fillStyle="#a8763f";g.beginPath();g.arc(ax,ay,lw*.9,0,TAU);g.fill();
   g.restore();
  },
 };
 const STYF={
  tape(g,st,x,y,w2,h2){
   if(st!=="tape")return;
   const tw=w2*.34,th=Math.min(w2,h2)*.085;
   tapeStrip(g,x+tw*.32,y+th*.12,tw,th,-0.42);
   tapeStrip(g,x+w2-tw*.32,y+th*.12,tw,th,0.42);
  },
  pin(g,st,x,y,w2,h2,rad,w){
   if(st!=="pin")return;
   const r=Math.max(5,Math.min(w2,h2)*.055);
   g.save();g.shadowColor="rgba(0,0,0,.45)";g.shadowBlur=w*.012;g.shadowOffsetY=w*.005;
   const gr=g.createRadialGradient(x+w2*.5-r*.4,y-r*.45,r*.1,x+w2*.5,y,r);
   gr.addColorStop(0,"#ff9a9a");gr.addColorStop(.55,"#d92b2b");gr.addColorStop(1,"#8e1414");
   g.fillStyle=gr;g.beginPath();g.arc(x+w2*.5,y,r,0,TAU);g.fill();g.restore();
   g.fillStyle="rgba(255,255,255,.75)";g.beginPath();g.arc(x+w2*.5-r*.32,y-r*.36,r*.24,0,TAU);g.fill();
  },
  clip(g,st,x,y,w2,h2,rad,w){
   if(st!=="clip")return;
   const s2=Math.max(12,Math.min(w2,h2)*.085),lw=Math.max(2,s2*.2);
   g.save();g.strokeStyle="#cfd6dd";g.lineWidth=lw;g.lineCap="round";g.lineJoin="round";
   g.shadowColor="rgba(0,0,0,.35)";g.shadowBlur=w*.008;
   g.translate(x+w2*.70,y-s2*.55);
   g.beginPath();g.moveTo(0,s2*1.55);g.lineTo(0,s2*.7);
   g.bezierCurveTo(0,-s2*.3,s2*1.15,-s2*.3,s2*1.15,s2*.7);
   g.lineTo(s2*1.15,s2*1.75);g.stroke();
   g.lineWidth=lw*.55;g.strokeStyle="#eef2f6";
   g.beginPath();g.moveTo(s2*.34,s2*1.45);g.lineTo(s2*.34,s2*.8);
   g.bezierCurveTo(s2*.34,s2*.2,s2*.82,s2*.2,s2*.82,s2*.8);
   g.lineTo(s2*.82,s2*1.55);g.stroke();
   g.restore();
  },
  ruled(g,st,x,y,w2,h2){
   if(st!=="ruled")return;
   const gap=Math.max(6,h2*.055);
   g.save();g.strokeStyle="rgba(64,104,166,.5)";g.lineWidth=Math.max(1.5,h2*.006);
   for(let yy=y+gap*2;yy<y+h2-gap*.4;yy+=gap){g.beginPath();g.moveTo(x+w2*.02,yy);g.lineTo(x+w2*.98,yy);g.stroke()}
   g.strokeStyle="rgba(200,70,70,.5)";g.beginPath();g.moveTo(x+w2*.12,y);g.lineTo(x+w2*.12,y+h2);g.stroke();
   g.restore();
  },
  ribbon(g,st,x,y,w2,h2,rad,w){
   if(st!=="ribbon")return;
   const t=Math.min(w2,h2)*.13;
   g.save();g.translate(x+w2,y);g.rotate(-Math.PI/4);
   const gr=g.createLinearGradient(0,0,t,0);
   gr.addColorStop(0,"#c62828");gr.addColorStop(.5,"#e53935");gr.addColorStop(1,"#a31515");
   g.fillStyle=gr;g.fillRect(-t*1.4,-t*.5,t*2.8,t);
   g.strokeStyle="rgba(255,255,255,.25)";g.lineWidth=Math.max(1,t*.08);
   g.beginPath();g.moveTo(-t*1.4,t*.22);g.lineTo(t*1.4,t*.22);g.stroke();
   g.restore();
  },
  peg(g,st,x,y,w2,h2,rad,w){
   if(st!=="peg")return;
   const k=Math.max(26,Math.min(w2,h2)*.22), lw=k*.46;
   g.save();g.translate(x+w2*.5,y);
   g.fillStyle="#d9b382";g.strokeStyle="rgba(90,60,30,.55)";g.lineWidth=Math.max(1,lw*.12);
   g.beginPath();g.roundRect?g.roundRect(-lw*.55,-k*.9,lw*1.1,k*1.5,lw*.35):g.rect(-lw*.55,-k*.9,lw*1.1,k*1.5);
   g.fill();g.stroke();
   g.fillStyle="#8f8f96";g.beginPath();g.arc(0,-k*.62,lw*.16,0,TAU);g.fill();
   g.restore();
  },
  wax(g,st,x,y,w2,h2,rad,w){
   if(st!=="wax")return;
   const r=Math.max(9,Math.min(w2,h2)*.075), cx=x+w2*.86, cy=y+h2*.84;
   g.save();g.shadowColor="rgba(0,0,0,.35)";g.shadowBlur=w*.01;g.shadowOffsetY=w*.003;
   const gr=g.createRadialGradient(cx-r*.3,cy-r*.35,r*.15,cx,cy,r);
   gr.addColorStop(0,"#d64b4b");gr.addColorStop(.6,"#a81d1d");gr.addColorStop(1,"#7a1010");
   g.fillStyle=gr;g.beginPath();
   for(let i=0;i<10;i++){const a=i/10*TAU, rr2=r*(i%2?1.02:.86);
    const px=cx+Math.cos(a)*rr2, py=cy+Math.sin(a)*rr2; i?g.lineTo(px,py):g.moveTo(px,py)}
   g.closePath();g.fill();g.restore();
  },
  spiral(g,st,x,y,w2,h2,rad,w){
   if(st!=="spiral")return;
   const k=Math.max(7,Math.min(w2,h2)*.05), n2=Math.max(4,Math.round(h2/(k*2.1)));
   g.save();g.strokeStyle="#6f7a84";g.lineWidth=Math.max(2,k*.36);
   for(let i=0;i<n2;i++){
    const yy=y+k*.9+i*(h2-k*1.8)/(n2-1||1);
    g.beginPath();g.arc(x-k*.15,yy,k*.8,Math.PI*.5,Math.PI*1.5);g.stroke();
   }
   g.restore();
  },
  chalk(g,st,x,y,w2,h2,rad,w){
   if(st!=="chalk")return;
   const b=Math.min(w2,h2)*.035;
   g.save();g.strokeStyle="rgba(214,196,150,.55)";g.lineWidth=Math.max(2,b*.35);
   rr(g,x+b*.4,y+b*.4,w2-b*.8,h2-b*.8,rad*.6);g.stroke();
   g.globalAlpha=.18;g.strokeStyle="#ffffff";g.lineWidth=Math.max(1,b*.18);
   for(let i=0;i<8;i++){const yy=y+h2*(.15+.1*i);
    g.beginPath();g.moveTo(x+w2*.08,yy);g.lineTo(x+w2*(.92-((i*37)%20)/100),yy+1.5);g.stroke()}
   g.restore();
  },
  hazard(g,st,x,y,w2,h2,rad,w){
   if(st!=="hazard")return;
   const t=Math.max(8,Math.min(w2,h2)*.10);
   g.save();g.translate(x,y+h2);g.rotate(-Math.PI/4);
   g.fillStyle="#f2c300";g.fillRect(-t*2,-t*.5,t*4,t);
   g.fillStyle="#1c1c1c";
   for(let i=-2;i<4;i++)g.fillRect(i*t*.9,-t*.5,t*.45,t);
   g.restore();
  },
  crumple(g,st,x,y,w2,h2,rad,w){
   if(st!=="crumple")return;
   const lw=Math.max(1.5,Math.min(w2,h2)*.01);
   g.save();g.lineWidth=lw;
   for(let i=0;i<9;i++){
    const x1=x+w2*((i*17)%100)/100, x2=x+w2*((i*29+30)%100)/100;
    g.strokeStyle=(i%2)?"rgba(255,255,255,.42)":"rgba(0,0,0,.26)";
    g.beginPath();g.moveTo(x1,y);g.lineTo(x2,y+h2);g.stroke();
   }
   g.strokeStyle="rgba(0,0,0,.30)";g.lineWidth=lw*1.4;
   g.beginPath();g.moveTo(x,y+h2*.62);g.lineTo(x+w2*.42,y+h2*.30);g.lineTo(x+w2,y+h2*.56);g.stroke();
   g.strokeStyle="rgba(255,255,255,.45)";
   g.beginPath();g.moveTo(x,y+h2*.66);g.lineTo(x+w2*.42,y+h2*.34);g.lineTo(x+w2,y+h2*.60);g.stroke();
   g.restore();
  },
  badge(g,st,x,y,w2,h2,rad,w){
   if(st!=="badge")return;
   const sw=Math.max(10,Math.min(w2,h2)*.16), sh=Math.max(5,Math.min(w2,h2)*.045);
   g.save();g.globalCompositeOperation="destination-out";
   rr(g,x+w2*.5-sw/2,y-sh*.55,sw,sh*1.1,sh*.4);g.fill();
   g.restore();
   g.save();g.strokeStyle="rgba(40,52,66,.85)";g.lineWidth=Math.max(2,sh*.55);
   g.beginPath();g.moveTo(x+w2*.34,y-sh*.2);g.quadraticCurveTo(x+w2*.5,y-sh*2.4,x+w2*.66,y-sh*.2);g.stroke();
   g.restore();
  },
  stamp(g,st,x,y,w2,h2,rad,w){
   if(st!=="stamp")return;
   const r=Math.max(4,Math.min(w2,h2)*.022);
   const nx=Math.max(5,Math.round(w2/(r*2.6))), ny=Math.max(4,Math.round(h2/(r*2.6)));
   g.save();g.globalCompositeOperation="destination-out";
   for(let i=0;i<nx;i++){const xx=x+(i+.5)*w2/nx;
    g.beginPath();g.arc(xx,y,r,0,TAU);g.fill();
    g.beginPath();g.arc(xx,y+h2,r,0,TAU);g.fill()}
   for(let i=0;i<ny;i++){const yy=y+(i+.5)*h2/ny;
    g.beginPath();g.arc(x,yy,r,0,TAU);g.fill();
    g.beginPath();g.arc(x+w2,yy,r,0,TAU);g.fill()}
   g.restore();
  },
  zigzag(g,st,x,y,w2,h2,rad,w){
   if(st!=="zigzag")return;
   const n2=Math.max(6,Math.round(h2/(Math.min(w2,h2)*.06))), d=Math.min(w2,h2)*.03;
   g.save();g.globalCompositeOperation="destination-out";
   for(let i=0;i<n2;i++){const y0=y+i*h2/n2, y1=y0+h2/n2/2, y2=y0+h2/n2;
    g.beginPath();g.moveTo(x-d,y0);g.lineTo(x+d,y1);g.lineTo(x-d,y2);g.closePath();g.fill();
    g.beginPath();g.moveTo(x+w2+d,y0);g.lineTo(x+w2-d,y1);g.lineTo(x+w2+d,y2);g.closePath();g.fill()}
   g.restore();
  },
  measure(g,st,x,y,w2,h2,rad,w){
   if(st!=="measure")return;
   const t=Math.max(8,Math.min(w2,h2)*.09), n2=Math.max(6,Math.round(w2/(t*.55)));
   g.save();g.fillStyle="rgba(246,214,86,.95)";g.fillRect(x,y-t,w2,t);
   g.strokeStyle="rgba(40,34,10,.75)";g.lineWidth=Math.max(1,t*.09);
   for(let i=0;i<=n2;i++){const xx=x+i*w2/n2, hh=(i%5===0)?t*.62:t*.34;
    g.beginPath();g.moveTo(xx,y-t);g.lineTo(xx,y-t+hh);g.stroke()}
   g.restore();
  },
  holo(g,st,x,y,w2,h2,rad,w){
   if(st!=="holo")return;
   g.save();g.globalCompositeOperation="overlay";g.globalAlpha=.5;
   const gr=g.createLinearGradient(x,y,x+w2,y+h2);
   gr.addColorStop(0,"#ff9ad5");gr.addColorStop(.35,"#9ad5ff");gr.addColorStop(.7,"#c6ff9a");gr.addColorStop(1,"#ffe29a");
   g.fillStyle=gr;rr(g,x,y,w2,h2,rad);g.fill();
   g.globalAlpha=.25;g.strokeStyle="#ffffff";g.lineWidth=Math.max(2,Math.min(w2,h2)*.02);
   for(let i=-2;i<6;i++){g.beginPath();g.moveTo(x+w2*i/5,y+h2);g.lineTo(x+w2*(i+2)/5,y);g.stroke()}
   g.restore();
  },
  receipt(g,st,x,y,w2,h2,rad,w){
   if(st!=="receipt")return;
   const d=Math.max(4,Math.min(w2,h2)*.03), n2=Math.max(6,Math.round(w2/(d*2.2)));
   g.save();g.globalCompositeOperation="destination-out";
   for(let i=0;i<n2;i++){const x0=x+(i+.5)*w2/n2;
    g.beginPath();g.moveTo(x0-d,y+h2);g.lineTo(x0,y+h2-d*1.4);g.lineTo(x0+d,y+h2);g.closePath();g.fill()}
   g.restore();
   g.save();g.strokeStyle="rgba(60,60,60,.55)";g.lineWidth=Math.max(1,Math.min(w2,h2)*.006);
   for(let i=1;i<5;i++){const yy=y+h2*.18*i;g.beginPath();g.moveTo(x+w2*.1,yy);g.lineTo(x+w2*(.55+((i*13)%30)/100),yy);g.stroke()}
   g.restore();
  },
  neon(g,st,x,y,w2,h2,rad,w){
   if(st!=="neon")return;
   g.save();g.shadowColor="#39e6ff";g.shadowBlur=w*.02;
   g.strokeStyle="rgba(150,240,255,.95)";g.lineWidth=Math.max(2,Math.min(w2,h2)*.012);
   rr(g,x,y,w2,h2,rad);g.stroke();g.stroke();
   g.restore();
  },
  canvas(g,st,x,y,w2,h2,rad,w){
   if(st!=="canvas")return;
   g.save();g.globalAlpha=.34;g.strokeStyle="#6d5c3c";g.lineWidth=1.2;
   for(let xx=x;xx<x+w2;xx+=4){g.beginPath();g.moveTo(xx,y);g.lineTo(xx,y+h2);g.stroke()}
   for(let yy=y;yy<y+h2;yy+=4){g.beginPath();g.moveTo(x,yy);g.lineTo(x+w2,yy);g.stroke()}
   g.restore();
  },
  postcard(g,st,x,y,w2,h2,rad,w){
   if(st!=="postcard")return;
   const u=Math.min(w2,h2);
   g.save();
   g.strokeStyle="rgba(60,60,70,.5)";g.lineWidth=Math.max(1,u*.004);
   g.setLineDash([Math.max(3,u*.014),Math.max(2,u*.01)]);
   rr(g,x+w2-u*.30,y+u*.055,u*.22,u*.16,u*.012);g.stroke();
   g.setLineDash([]);
   g.strokeStyle="rgba(60,60,70,.38)";
   for(let i=0;i<3;i++){const yy=y+h2-u*.30+i*u*.055;g.beginPath();g.moveTo(x+w2*.10,yy);g.lineTo(x+w2*.62,yy);g.stroke()}
   g.restore();
  },
  gridgraph(g,st,x,y,w2,h2,rad,w){
   if(st!=="gridgraph")return;
   const s2=Math.max(8,Math.min(w2,h2)*.035),u=Math.min(w2,h2);
   g.save();
   g.strokeStyle="rgba(40,90,140,.20)";g.lineWidth=1;
   for(let xx=x;xx<=x+w2;xx+=s2){g.beginPath();g.moveTo(xx,y);g.lineTo(xx,y+h2);g.stroke()}
   for(let yy=y;yy<=y+h2;yy+=s2){g.beginPath();g.moveTo(x,yy);g.lineTo(x+w2,yy);g.stroke()}
   g.strokeStyle="rgba(30,40,60,.75)";g.lineWidth=Math.max(1.5,u*.006);
   const k=u*.06;
   [[x,y,1,1],[x+w2,y,-1,1],[x,y+h2,1,-1],[x+w2,y+h2,-1,-1]].forEach(function(c){
    g.beginPath();g.moveTo(c[0]+c[2]*k,c[1]);g.lineTo(c[0],c[1]);g.lineTo(c[0],c[1]+c[3]*k);g.stroke()});
   g.restore();
  },
  perforated(g,st,x,y,w2,h2,rad,w){
   if(st!=="perforated")return;
   const u=Math.min(w2,h2),step=u*.045,r2=u*.014;
   g.save();g.fillStyle="rgba(20,20,26,.55)";
   for(let xx=x;xx<=x+w2;xx+=step){
    g.beginPath();g.arc(xx,y,r2,0,TAU);g.fill();
    g.beginPath();g.arc(xx,y+h2,r2,0,TAU);g.fill()}
   for(let yy=y;yy<=y+h2;yy+=step){
    g.beginPath();g.arc(x,yy,r2,0,TAU);g.fill();
    g.beginPath();g.arc(x+w2,yy,r2,0,TAU);g.fill()}
   g.restore();
  },
  mosaic(g,st,x,y,w2,h2,rad,w){
   if(st!=="mosaic")return;
   const s2=Math.max(10,Math.min(w2,h2)*.09);
   g.save();g.strokeStyle="rgba(255,255,255,.5)";g.lineWidth=Math.max(1,s2*.08);
   for(let xx=x;xx<x+w2;xx+=s2){g.beginPath();g.moveTo(xx,y);g.lineTo(xx,y+h2);g.stroke()}
   for(let yy=y;yy<y+h2;yy+=s2){g.beginPath();g.moveTo(x,yy);g.lineTo(x+w2,yy);g.stroke()}
   g.restore();
  },
  chalktray(g,st,x,y,w2,h2,rad,w){
   if(st!=="chalktray")return;
   const hgt=Math.max(8,Math.min(w2,h2)*.09), over=Math.min(w2,h2)*.03;
   g.save();
   const gr=g.createLinearGradient(0,y+h2,0,y+h2+hgt);
   gr.addColorStop(0,"#8a5f33");gr.addColorStop(1,"#5d3d1d");
   g.fillStyle=gr;rr(g,x-over,y+h2-hgt*.25,w2+over*2,hgt,Math.max(2,hgt*.25));g.fill();
   g.fillStyle="#f2efe6";rr(g,x+w2*.22,y+h2-hgt*.85,w2*.2,Math.max(3,hgt*.34),hgt*.2);g.fill();
   g.fillStyle="#f2d75a";rr(g,x+w2*.56,y+h2-hgt*.8,w2*.16,Math.max(3,hgt*.3),hgt*.2);g.fill();
   g.restore();
  },
  kraft(g,st,x,y,w2,h2,rad,w){
   if(st!=="kraft")return;
   g.save();
   for(let i=0;i<70;i++){const yy=y+((i*37)%Math.max(1,h2|0));g.globalAlpha=.05+((i*13)%7)/140;
    g.strokeStyle="#6b4a22";g.lineWidth=1;g.beginPath();g.moveTo(x,yy);g.lineTo(x+w2,yy+((i%5)-2));g.stroke()}
   g.globalAlpha=.55;g.strokeStyle="#b98a4e";g.lineWidth=Math.max(1,Math.min(w2,h2)*.006);
   g.setLineDash([Math.max(4,Math.min(w2,h2)*.03),Math.max(3,Math.min(w2,h2)*.02)]);
   rr(g,x+Math.min(w2,h2)*.045,y+Math.min(w2,h2)*.045,w2-Math.min(w2,h2)*.09,h2-Math.min(w2,h2)*.09,rad*.7);g.stroke();
   g.setLineDash([]);g.restore();
  },
  blueprint(g,st,x,y,w2,h2,rad,w){
   if(st!=="blueprint")return;
   const s2=Math.max(10,Math.min(w2,h2)*.055),s3=s2*5;
   g.save();
   g.strokeStyle="rgba(190,220,255,.22)";g.lineWidth=1;
   for(let xx=x;xx<=x+w2;xx+=s2){g.beginPath();g.moveTo(xx,y);g.lineTo(xx,y+h2);g.stroke()}
   for(let yy=y;yy<=y+h2;yy+=s2){g.beginPath();g.moveTo(x,yy);g.lineTo(x+w2,yy);g.stroke()}
   g.strokeStyle="rgba(220,240,255,.4)";
   for(let xx=x;xx<=x+w2;xx+=s3){g.beginPath();g.moveTo(xx,y);g.lineTo(xx,y+h2);g.stroke()}
   for(let yy=y;yy<=y+h2;yy+=s3){g.beginPath();g.moveTo(x,yy);g.lineTo(x+w2,yy);g.stroke()}
   g.restore();
  },
  carbon(g,st,x,y,w2,h2,rad,w){
   if(st!=="carbon")return;
   const s2=Math.max(5,Math.min(w2,h2)*.022);
   g.save();
   const gr=g.createLinearGradient(x,y,x+w2,y+h2);
   gr.addColorStop(0,"rgba(255,255,255,.10)");gr.addColorStop(.45,"rgba(255,255,255,.02)");
   gr.addColorStop(.55,"rgba(255,255,255,.07)");gr.addColorStop(1,"rgba(255,255,255,.015)");
   g.fillStyle=gr;g.fillRect(x,y,w2,h2);
   g.strokeStyle="rgba(255,255,255,.13)";g.lineWidth=1;
   for(let d=-h2;d<w2;d+=s2){g.beginPath();g.moveTo(x+d,y);g.lineTo(x+d+h2,y+h2);g.stroke()}
   g.strokeStyle="rgba(0,0,0,.35)";
   for(let d=0;d<w2+h2;d+=s2){g.beginPath();g.moveTo(x+d,y);g.lineTo(x+d-h2,y+h2);g.stroke()}
   g.restore();
  },
  marble(g,st,x,y,w2,h2,rad,w){
   if(st!=="marble")return;
   g.save();g.strokeStyle="rgba(120,120,135,.30)";g.lineWidth=Math.max(1,Math.min(w2,h2)*.004);
   for(let i=0;i<7;i++){
    const t=i/7, y0=y+h2*(.12+t*.72);
    g.beginPath();g.moveTo(x,y0);
    g.bezierCurveTo(x+w2*.28,y0-h2*.10*(i%2?-1:1),x+w2*.62,y0+h2*.12*(i%3?-1:1),x+w2,y0-h2*.05);
    g.stroke()}
   g.globalAlpha=.25;g.strokeStyle="rgba(255,255,255,.6)";g.lineWidth=Math.max(1,Math.min(w2,h2)*.002);
   for(let i=0;i<5;i++){const y0=y+h2*(.2+i*.15);g.beginPath();g.moveTo(x,y0);g.lineTo(x+w2,y0+h2*.03);g.stroke()}
   g.restore();
  },
  goldfoil(g,st,x,y,w2,h2,rad,w){
   if(st!=="goldfoil")return;
   g.save();
   const bands=[[-.15,.10],[.35,.16],[.75,.08]];
   bands.forEach(function(b){
    const gr=g.createLinearGradient(x+w2*b[0],y,x+w2*(b[0]+b[1]),y+h2);
    gr.addColorStop(0,"rgba(255,255,255,0)");gr.addColorStop(.5,"rgba(255,252,235,.55)");gr.addColorStop(1,"rgba(255,255,255,0)");
    g.fillStyle=gr;g.fillRect(x,y,w2,h2)});
   g.strokeStyle="rgba(120,86,10,.55)";g.lineWidth=Math.max(1,Math.min(w2,h2)*.005);
   rr(g,x+Math.min(w2,h2)*.03,y+Math.min(w2,h2)*.03,w2-Math.min(w2,h2)*.06,h2-Math.min(w2,h2)*.06,rad*.6);g.stroke();
   g.restore();
  },
  denim(g,st,x,y,w2,h2,rad,w){
   if(st!=="denim")return;
   const s2=Math.max(4,Math.min(w2,h2)*.014);
   g.save();g.strokeStyle="rgba(255,255,255,.13)";g.lineWidth=1;
   for(let d=-h2;d<w2;d+=s2*2){g.beginPath();g.moveTo(x+d,y);g.lineTo(x+d+h2,y+h2);g.stroke()}
   g.strokeStyle="rgba(0,0,0,.16)";
   for(let d=0;d<w2+h2;d+=s2*2){g.beginPath();g.moveTo(x+d,y);g.lineTo(x+d-h2,y+h2);g.stroke()}
   g.strokeStyle="rgba(230,240,255,.5)";g.setLineDash([Math.max(5,Math.min(w2,h2)*.035),Math.max(4,Math.min(w2,h2)*.028)]);
   g.lineWidth=Math.max(1,Math.min(w2,h2)*.006);
   rr(g,x+Math.min(w2,h2)*.05,y+Math.min(w2,h2)*.05,w2-Math.min(w2,h2)*.10,h2-Math.min(w2,h2)*.10,rad*.7);g.stroke();
   g.setLineDash([]);g.restore();
  },
  metal(g,st,x,y,w2,h2,rad,w){
   if(st!=="metal")return;
   const r=Math.max(4,Math.min(w2,h2)*.03);
   g.strokeStyle="rgba(255,255,255,.55)";g.lineWidth=Math.max(1,r*.35);
   rr(g,x+r*2.2,y+r*2.2,w2-r*4.4,h2-r*4.4,rad*.4);g.stroke();
   [[x+r*2.6,y+r*2.6],[x+w2-r*2.6,y+r*2.6],[x+r*2.6,y+h2-r*2.6],[x+w2-r*2.6,y+h2-r*2.6]].forEach(function(pt){
    const gr=g.createRadialGradient(pt[0]-r*.35,pt[1]-r*.35,r*.1,pt[0],pt[1],r);
    gr.addColorStop(0,"#ffffff");gr.addColorStop(1,"#8b959e");
    g.fillStyle=gr;g.beginPath();g.arc(pt[0],pt[1],r,0,TAU);g.fill();
    g.strokeStyle="rgba(0,0,0,.4)";g.lineWidth=Math.max(1,r*.16);g.stroke()});
  },
 };
 /* ستايلات بتفرض ورقها بنفسها (زي الكرافت للخيط والسبورة الغامقة) */
 const STY_PAPER={twine:{kind:"kraft"},kraft:{kind:"kraft"},chalk:{panel:"#242a2d",ink:"#f4f6f4"},metal:{panel:"#e9ecef",ink:"#1b1f22"},
  blueprint:{panel:"#123058",ink:"#eaf3ff"},carbon:{panel:"#1c1f24",ink:"#eef2f7"},marble:{panel:"#f5f2ec",ink:"#23262b"},
  goldfoil:{panel:"#f7e7b6",ink:"#3a2a00"},denim:{panel:"#2a4a70",ink:"#f2f6fb"}};
 function STY_PAPER_FOR(st){return STY_PAPER[st]||null}
 function STY_BACK(g,st,x,y,w2,h2,rad,w){
  if(!st||st==="clean")return;
  for(const k in STYB)try{STYB[k](g,st,x,y,w2,h2,rad,w)}catch(e){}
 }
 function STY_FRONT(g,st,x,y,w2,h2,rad,w){
  if(!st||st==="clean")return;
  for(const k in STYF)try{STYF[k](g,st,x,y,w2,h2,rad,w)}catch(e){}
 }


 /* ---------- تصدير المكوّنات لوحدها بخلفية شفافة ---------- */
 function _newCv(w,h){const cv=document.createElement("canvas");cv.width=Math.max(2,Math.round(w));cv.height=Math.max(2,Math.round(h));return cv}
 /* وش الكارت لوحده: ورق + تاب + نص، من غير سلسلة ولا خلفية */
 function facePNG(p,w,h,t){
  const cv=_newCv(w,h);
  try{
   const q=p||{};
   const card={title:q.title||"",sub:q.sub||"",cap:q.cap||"",align:q.align||"top",
    lay:q.lay||"auto",big:q.big?1:0,tag:q.tag||"",tagCol:q.tagCol||"#c62828",
    scale:Math.max(.3,Math.min(2,+q.scale||1)),split:+q.split||.62,scrim:+q.scrim||.46,
    ph:((q.texts&&q.texts.length)||(q.shape&&q.shape!=="clean"))?0:1,
    notext:q.notext?1:0,
    ar:(q.aspect==="free"?Math.max(.35,Math.min(3.2,+q.ar||1.6)):0),
    hang:"none",len:+q.len||.42,angle0:+q.angle0||0,damp:+q.damp||.11,
    idle:q.lock?0:(+q.idle||0),lock:q.lock?1:0,shadow:0,
    panel:q.panel||"#f4f1ea",ink:q.ink||"#151515",
    m3d:0,rotY:0,rotSpd:.6,rotDir:1,yaw0:0,tiltX:0,rollK:1,swAmp:1,swSpd:1,swDamp:.5,chainFlex:.6,
    style:q.style||"clean",paper:q.paper,paperKind:q.paperKind,torn:q.torn,shape:q.shape,unf:0};
   /* نفس ترتيب الورق والحبر اللي المشغّل بيمشيه (st-card.js render):
      من غير كده الوش المصدَّر بيطلع بورق فاتح بينما التطبيق بيعرضه غامق (سبورة/مخطط/جلد…) */
   try{
    const SH0=(q.shape&&q.shape!=="clean")?q.shape:(q.torn?"torn":"");
    const PK0=q.paperKind||"aged";
    const PC0={cream:{panel:"#f7f1e4",ink:"#2b2317"},beige:{panel:"#e8d6b8",ink:"#241a10"},
               kraft:{panel:"#bb8b56",ink:"#20160d"},old:{panel:"#96754b",ink:"#1a1208"}}[PK0];
    if(PC0){card.panel=SH0?"rgba(0,0,0,0)":PC0.panel;card.ink=PC0.ink}
    const fp0=STY_PAPER_FOR(q.style||"clean");
    if(fp0){
     const PC1=fp0.kind?{cream:{panel:"#f7f1e4",ink:"#2b2317"},beige:{panel:"#e8d6b8",ink:"#241a10"},
               kraft:{panel:"#bb8b56",ink:"#20160d"},old:{panel:"#96754b",ink:"#1a1208"}}[fp0.kind]:null;
     if(PC1){card.panel=SH0?"rgba(0,0,0,0)":PC1.panel;card.ink=PC1.ink}
     if(fp0.panel){card.panel=fp0.panel;card.noTex=1}
     if(fp0.ink)card.ink=fp0.ink;
    }
   }catch(e){}
   const c={start:0,dur:+q.dur||6,el:null,card:card,p:{x:.5,posx:+q.posx||.5,posy:+q.posy||.5}};
   const f=face(c,t||0,cv.width,cv.height);
   const g=cv.getContext("2d");g.clearRect(0,0,cv.width,cv.height);g.drawImage(f.cv,0,0);
  }catch(e){try{console.error("facePNG",e)}catch(_){}}
  try{return cv.toDataURL("image/png")}catch(e){return ""}
 }
 /* التعليق لوحده: chain, chain2, clip, nail, string, tape */
 const HANG_KINDS=["chain","chain2","clip","nail","string","tape"];
 function hangArt(kind,w,h,opt){
  const cv=_newCv(w,h),g=cv.getContext("2d");
  const W=cv.width,H=cv.height;
  const ax=W/2,ay=0,cx=W/2,cy=H,ang=0,bw=W*.62;
  const o=opt||{};
  g.clearRect(0,0,W,H);
  if(kind==="chain"||kind==="chain2"){
   const cols=kind==="chain2"?[-bw*.3,bw*.3]:[0];
   for(const off of cols){
    const ex=cx+off*Math.cos(ang), ey=cy+off*Math.sin(ang);
    const dxs=ex-ax, dys=ey-ay, L2=Math.hypot(dxs,dys)||1;
    const ux=dxs/L2, uy=dys/L2;
    const lw=Math.max(5,Math.min(W,H)*.0165);
    const lh=lw*1.9, step=lh*.74;
    const cnt=Math.max(1,Math.round(L2/step));
    for(let i=0;i<cnt;i++){
     const px2=ax+ux*(i+.5)*(L2/cnt), py2=ay+uy*(i+.5)*(L2/cnt);
     g.save();g.translate(px2,py2);g.rotate(Math.atan2(uy,ux)+(i%2?Math.PI/2:0));
     g.lineWidth=Math.max(1,W*.0026);g.strokeStyle="#b9b9b9";
     g.beginPath();g.ellipse(0,0,lh*.42,lw*.42,0,0,TAU);g.stroke();
     g.restore();
    }
   }
  }else if(kind==="clip"){
   g.strokeStyle="#a9a9a9";g.fillStyle="#a9a9a9";
   g.lineWidth=Math.max(1,W*.0035);g.beginPath();g.moveTo(ax,ay);g.lineTo(cx,cy);g.stroke();
   g.fillStyle="#c2c2c2";roundRect(g,cx-W*.018,cy-W*.008,W*.036,W*.046,W*.007);g.fill();
  }else if(kind==="nail"){
   g.strokeStyle="#a9a9a9";g.fillStyle="#a9a9a9";
   g.lineWidth=Math.max(1,W*.0035);g.beginPath();g.moveTo(ax,ay);g.lineTo(cx,cy);g.stroke();
   g.beginPath();g.arc(ax,ay,Math.max(2,W*.007),0,TAU);g.fill();
  }else if(kind==="string"){
   g.strokeStyle="#d8cfbb";g.lineWidth=Math.max(1,W*.003);
   g.beginPath();g.moveTo(ax,ay);g.lineTo(cx,cy);g.stroke();
  }else if(kind==="tape"){
   g.save();g.translate(cx,cy);g.rotate(ang);g.globalAlpha=.88;g.fillStyle="#e8dfc6";
   roundRect(g,-W*.42,-H*.10,W*.84,H*.20,W*.02);g.fill();g.restore();
  }
  try{return cv.toDataURL("image/png")}catch(e){return ""}
 }
 /* لزق لوحده: جسم بألفا جزئي وحواف ناعمة */
 function tapeArt(w,h,alpha,opt){
  const cv=_newCv(w,h),g=cv.getContext("2d");
  const W=cv.width,H=cv.height;
  const o=opt||{};
  const a=Math.max(.15,Math.min(.75,alpha==null?.5:+alpha));
  const base=o.color||"228,214,178";
  g.clearRect(0,0,W,H);
  g.fillStyle="rgba("+base+","+a+")";g.fillRect(0,0,W,H);
  /* تنعيم الحواف: قناع متدرّج أفقي ورأسي */
  g.globalCompositeOperation="destination-in";
  const gh=g.createLinearGradient(0,0,W,0);
  gh.addColorStop(0,"rgba(0,0,0,0)");gh.addColorStop(.10,"rgba(0,0,0,1)");
  gh.addColorStop(.90,"rgba(0,0,0,1)");gh.addColorStop(1,"rgba(0,0,0,0)");
  g.fillStyle=gh;g.fillRect(0,0,W,H);
  const gv=g.createLinearGradient(0,0,0,H);
  gv.addColorStop(0,"rgba(0,0,0,0)");gv.addColorStop(.18,"rgba(0,0,0,1)");
  gv.addColorStop(.82,"rgba(0,0,0,1)");gv.addColorStop(1,"rgba(0,0,0,0)");
  g.fillStyle=gv;g.fillRect(0,0,W,H);
  g.globalCompositeOperation="source-over";
  /* خطوط اللزق الخفيفة */
  g.strokeStyle="rgba(180,165,130,"+(a*.5).toFixed(3)+")";g.lineWidth=Math.max(1,H*.05);
  for(let i=-1;i<=1;i++){g.beginPath();g.moveTo(W*.06,H/2+H*i*.24);g.lineTo(W*.94,H/2+H*i*.24);g.stroke()}
  try{return cv.toDataURL("image/png")}catch(e){return ""}
 }


 /* خلفية كاملة بخامة مادة من المكتبة: 1080×1920 أو 1920×1080، من غير كارت ولا نص */
 function backArt(style,w,h,opt){
  const cv=_newCv(w,h),g=cv.getContext("2d");
  const W=cv.width,H=cv.height,o=opt||{};
  g.clearRect(0,0,W,H);
  const pf=STY_PAPER_FOR(style)||{};
  g.fillStyle=o.panel||pf.panel||"#f4f1ea";
  g.fillRect(0,0,W,H);
  try{
   const n=Math.min(W,H)*.12|0;
   for(let i=0;i<n;i++){
    const x=Math.random()*W, y=Math.random()*H, r=Math.random()*1.6+.3;
    g.fillStyle="rgba(0,0,0,"+(Math.random()*.035).toFixed(3)+")";
    g.beginPath();g.arc(x,y,r,0,TAU);g.fill();
   }
  }catch(e){}
  try{STY_BACK(g,style,0,0,W,H,0,Math.min(W,H))}catch(e){}
  try{STY_FRONT(g,style,0,0,W,H,0,Math.min(W,H))}catch(e){}
  const FLAT={clipboard:1,folder:1,mat:1,sleeve:1,sticker:1,tv:1,clean:1};
  if(FLAT[style]){
   g.save();
   const step=Math.max(8,Math.min(W,H)*.018);
   g.strokeStyle="rgba(0,0,0,.10)";g.lineWidth=Math.max(1,step*.14);
   for(let d=-H;d<W+H;d+=step*2){g.beginPath();g.moveTo(d,0);g.lineTo(d+H,H);g.stroke()}
   g.strokeStyle="rgba(255,255,255,.10)";g.lineWidth=Math.max(1,step*.10);
   for(let d=-H;d<W+H;d+=step*2){g.beginPath();g.moveTo(d,H);g.lineTo(d+H,0);g.stroke()}
   const nf=Math.round(W*H/900);
   for(let i=0;i<nf;i++){
    const fx=Math.random()*W, fy=Math.random()*H, fl=2+Math.random()*Math.min(W,H)*.012;
    g.strokeStyle="rgba(0,0,0,"+(0.02+Math.random()*0.05).toFixed(3)+")";
    g.lineWidth=Math.max(1,Math.min(W,H)*.0016);
    g.beginPath();g.moveTo(fx,fy);g.lineTo(fx+fl,fy+(Math.random()-.5)*fl*.5);g.stroke();
   }
   g.restore();
   g.save();
   const m=Math.min(W,H)*.035;
   g.strokeStyle="rgba(0,0,0,.16)";g.lineWidth=Math.max(2,Math.min(W,H)*.004);
   g.strokeRect(m,m,W-m*2,H-m*2);
   const vg=g.createRadialGradient(W/2,H/2,Math.min(W,H)*.25,W/2,H/2,Math.max(W,H)*.75);
   vg.addColorStop(0,"rgba(0,0,0,0)");vg.addColorStop(1,"rgba(0,0,0,.18)");
   g.fillStyle=vg;g.fillRect(0,0,W,H);
   g.restore();
  }
  try{return cv.toDataURL("image/png")}catch(e){return ""}
 }

 window.CARDS={face:face,defs:DEFS,draw,preview,sheet,fitBlock,drawBlock,drawCover,styles:STYLE_LIST,paperFor:STY_PAPER_FOR,facePNG:facePNG,hangArt:hangArt,tapeArt:tapeArt,backArt:backArt,hangKinds:HANG_KINDS};
})();
;
/* ==== perf.js ==== */
/* ==========================================================
   perf.js — عدّاد فريمات للتشخيص (مش جزء من الواجهة الأساسية)
   بيقيس: فريمات الواجهة (median / p90 / أسوأ) في آخر ٦٠ فريم،
   وأول فريم بعد أي إضافة عنصر للتايم لاين.
   بيتفتح من زر «تشخيص» الصغير في الشريط، أو ?perf=1 في اللينك.
   ========================================================== */
(function () {
  "use strict";
  if (window.PERF) return;

  var N = 60, fr = [], addMs = [], on = false, raf = 0, last = 0;
  var panel = null, btn = null, tFps = null, tAdd = null, tNote = null;

  function push(a, v) { a.push(v); if (a.length > N) a.shift(); }
  function med(a) { if (!a.length) return 0; var b = a.slice().sort(function (x, y) { return x - y; }); return b[Math.floor(b.length / 2)]; }
  function p90(a) { if (!a.length) return 0; var b = a.slice().sort(function (x, y) { return x - y; }); return b[Math.min(b.length - 1, Math.floor(b.length * 0.9))]; }
  function mx(a) { var m = 0; for (var i = 0; i < a.length; i++) if (a[i] > m) m = a[i]; return m; }
  function r1(v) { return Math.round(v * 10) / 10; }

  function tick(t) {
    if (!last) last = t;
    var d = t - last; last = t;
    if (d > 0 && d < 500) push(fr, d);
    if (on) paint();
    raf = requestAnimationFrame(tick);
  }

  function paint() {
    if (!panel) return;
    if (tFps) tFps.textContent = "فريمات الواجهة: وسيط " + r1(med(fr)) + " مللي · p90 " + r1(p90(fr)) + " · أسوأ " + r1(mx(fr)) + " (من " + fr.length + ")";
    if (tAdd) tAdd.textContent = "أول فريم بعد إضافة: " + (addMs.length ? r1(addMs[addMs.length - 1]) + " مللي · وسيط آخر " + addMs.length + ": " + r1(med(addMs)) : "لسه مفيش إضافة");
  }

  function mkPanel() {
    if (panel) return panel;
    panel = document.createElement("div");
    panel.id = "perfPanel";
    panel.style.cssText = "position:fixed;left:8px;bottom:8px;z-index:60;background:#14161c;border:1px solid #3a4256;" +
      "border-radius:12px;padding:8px 10px;font:12px/1.7 system-ui,sans-serif;color:#dfe3ea;max-width:min(420px,92vw);" +
      "box-shadow:0 10px 30px #000b;direction:rtl";
    panel.innerHTML = '<div style="display:flex;gap:8px;align-items:center;margin-bottom:4px">' +
      '<b style="font-size:12px">تشخيص الأداء</b><span style="flex:1"></span>' +
      '<button id="perfReset" style="padding:2px 8px;border-radius:8px;background:#ffffff12;border:1px solid #ffffff22;color:#dfe3ea;font-size:11px">تصفير</button>' +
      '<button id="perfClose" style="padding:2px 8px;border-radius:8px;background:#ffffff12;border:1px solid #ffffff22;color:#dfe3ea;font-size:11px">×</button></div>' +
      '<div id="perfFps">—</div><div id="perfAdd">—</div>' +
      '<div id="perfNote" style="color:#8b93a7;font-size:11px;margin-top:2px">افتح اللوحة قبل ما تضيف عنصر، والرقم بيتحدّث لوحده.</div>';
    document.body.appendChild(panel);
    tFps = panel.querySelector("#perfFps"); tAdd = panel.querySelector("#perfAdd"); tNote = panel.querySelector("#perfNote");
    panel.querySelector("#perfClose").onclick = function () { show(false); };
    panel.querySelector("#perfReset").onclick = function () { fr.length = 0; addMs.length = 0; paint(); };
    return panel;
  }

  function show(v) {
    on = !!v;
    if (on) { mkPanel(); panel.style.display = "block"; paint(); }
    else if (panel) panel.style.display = "none";
    if (btn) btn.classList.toggle("on", on);
  }

  function addBtn() {
    var top = document.body;
    if (!top || btn) return;
    btn = document.createElement("button");
    btn.id = "perfBtn";
    btn.type = "button";
    btn.title = "تشخيص الأداء: قياس فريمات الواجهة وأول فريم بعد الإضافة";
    btn.textContent = "تشخيص";
    btn.style.cssText = "position:fixed;top:6px;left:50%;transform:translateX(-50%);z-index:58;white-space:nowrap;padding:4px 10px;border-radius:9px;background:#1a1d26ee;border:1px solid #ffffff26;color:#b9bcc4;font-size:11px";
    btn.onclick = function (e) { e.stopPropagation(); show(!on); };
    top.insertBefore(btn, top.firstChild);
    try{btn.style.setProperty("flex","0 0 auto","important");btn.style.setProperty("min-width","56px","important");btn.style.setProperty("min-height","22px","important");btn.style.setProperty("display","inline-flex","important");btn.style.setProperty("align-items","center","important");btn.style.setProperty("justify-content","center","important");}catch(e){}
  }

  /* قياس أول فريم بعد إضافة عنصر: بنلف addClip بعد ما كل الموديولات تلفها */
  function hookAdd() {
    if (typeof window.addClip !== "function" || window.addClip.__perfHooked) return;
    var orig = window.addClip;
    var wrapped = function () {
      var t0 = performance.now();
      var r = orig.apply(this, arguments);
      requestAnimationFrame(function () {
        requestAnimationFrame(function () {
          push(addMs, performance.now() - t0);
          if (on) paint();
        });
      });
      return r;
    };
    wrapped.__perfHooked = 1;
    window.addClip = wrapped;
  }

  function boot() {
    addBtn(); hookAdd();
    raf = requestAnimationFrame(tick);
    try { if (/[?&]perf=1/.test(location.search)) show(true); } catch (e) {}
  }

  window.PERF = { show: show, stats: function () { return { frames: fr.length, median: r1(med(fr)), p90: r1(p90(fr)), max: r1(mx(fr)), adds: addMs.length, lastAdd: addMs.length ? r1(addMs[addMs.length - 1]) : null, medianAdd: addMs.length ? r1(med(addMs)) : null }; } };

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", function () { setTimeout(boot, 0); });
  else setTimeout(boot, 0);
})();
;
/* ==== fxpackui.js ==== */
/* fxpackui.js — تاب المؤثرات الشفافة (WebM VP9 alpha): بيعرض حزمة FXPACK مجمّعة بالفئة،
   وبيضيف المؤثر كليب ميديا عادي (نفس الترانسفورم والدخول/الخروج والتكديس)، من غير أي كي. */
(function(){
 var CAT={"blood":"دم","impacts":"اصطدامات","horror":"رعب","lower-thirds":"لوَر ثيرد","titles":"عناوين","transitions":"انتقالات","shape-wipes":"مسحات أشكال","light-leaks":"تسريب ضوء","bokeh":"بوكيه","particles":"جسيمات","dust-grain":"غبار وحبيبات","hud":"HUD","countdowns":"عدّادات","arrows":"أسهم","social":"سوشيال","fire":"نار","smoke":"دخان","sparks":"شرر","explosions":"انفجارات","weather":"طقس","water":"ماء","energy":"طاقة","lightning":"برق"};
 function alphaOK(){
  try{
   var ua=navigator.userAgent||"";
   if(/iPhone|iPad|iPod/.test(ua))return false;
   if(/Safari/.test(ua)&&!/Chrome|Chromium|Edg|Android/.test(ua))return false;
   return !!document.createElement("video").canPlayType('video/webm; codecs="vp9"');
  }catch(e){return false}
 }
 var CACHE={};
 async function addFx(it){
  if(!alphaOK()){toast("المتصفح ده مش بيفك شفافية WebM (سفاري/آيفون). استخدم نسخة ويندوز أو أندرويد أو كروم.");return null}
  try{
   var v=document.createElement("video");v.muted=true;v.playsInline=true;v.preload="auto";v.src=it.file;
   // المعاينة بترسم بعد ما الـseek يخلص؛ لازم نعيد الرسم لما الفريم يوصل وإلا الكليب يبان فاضي
   var redraw=function(){try{if(window.S&&S.playing)return;try{_rSig=""}catch(e2){}req()}catch(e){}};
   v.addEventListener("seeked",redraw);v.addEventListener("loadeddata",redraw);
   var ok=await new Promise(function(r){v.onloadeddata=function(){r(true)};v.onerror=function(){r(false)};setTimeout(function(){r(false)},10000)});
   if(!ok){toast("مقدرتش أحمّل المؤثر");return null}
   // الافتراضي: لو نسبة المشروع زي نسبة المؤثر نستخدم fit الحزمة، ولو مختلفة (مشروع أفقي مثلاً) نحتوي المؤثر
   var pa=(S.w||16)/(S.h||9),ia=(it.w||540)/(it.h||960),fitD=Math.abs(pa-ia)/ia<0.06?(it.fit||"cover"):"contain";
   var c=addClip({type:"media",track:"media",el:v,src:it.file,name:it.ar,dur:it.dur||3,p:{fit:fitD,anc:it.anchor||"center",vol:0,bm:(it.blend==="add"?"lighter":(it.blend&&it.blend!=="normal"?it.blend:undefined))}});
   if(c){c.fxpack=it.id;c.licence=it.licence;c.alpha=true;toast("المؤثر «"+it.ar+"» اتحط على التايم لاين")}
   return c;
  }catch(e){toast("مقدرتش أضيف المؤثر");return null}
 }
 window.addFxPack=addFx;
 window.fxPackGrid=function(add,g){
  var L=window.FXPACK||[];if(!L.length)return;
  var ok=alphaOK();
  var hd=document.createElement("div");hd.style.cssText="grid-column:1/-1;font-size:12px;color:#8fe0a8;padding:6px 2px";
  hd.textContent="مؤثرات شفافة ("+L.length+") — فيديو WebM بقناة شفافية، من غير كي"+(ok?"":" — المتصفح ده مش بيفك الشفافية");
  if(!ok)hd.style.color="#ffd166";
  g.appendChild(hd);
  var last="";
  L.forEach(function(it){
   if(it.cat!==last){last=it.cat;var h=document.createElement("div");h.style.cssText="grid-column:1/-1;font-size:11px;color:#8a97a8;padding:4px 2px;border-top:1px solid #1f2733";h.textContent=CAT[it.cat]||it.cat;g.appendChild(h)}
   /* البلاطة بقت صورة المصغّر الحقيقية من assets/fxpack/thumbs بتحميل كسول —
      مفيش تحميل جماعي لكل المصغّرات وقت فتح التاب، ومفيش إعادة بناء للشبكة.
      أي عنصر مالوش مصغّر بيعرض أول فريم من ملف الفيديو بتاعه. */
   var el=(window.GMLIBTH&&GMLIBTH.tile(it))||thumb(function(x,s){
     x.fillStyle="#141c2b";x.fillRect(0,0,s,s);
     x.strokeStyle="#39d0ff55";for(var i=0;i<s;i+=8){x.beginPath();x.moveTo(i,0);x.lineTo(i,s);x.stroke()}
     x.fillStyle="#39d0ff";x.font="700 11px Cairo,sans-serif";x.textAlign="center";x.textBaseline="middle";x.fillText(CAT[it.cat]||it.cat,s/2,s/2-6);
     x.fillStyle="#8fb6d6";x.font="700 9px Cairo,sans-serif";x.fillText((it.dur||3)+" ث · شفاف",s/2,s/2+12)
   });
   add(it.ar,el,function(){return addFx(it)});
  });
 };
})();
;
/* ==== p2d.js ==== */
/* p2d.js — محرّك جزئيات حقيقي داخل المحرر. كل فريم بيتحسب من الزمن مباشرة (من غير محاكاة
   متتابعة)، فاللي بيتشاف في المعاينة هو نفسه اللي بيتصدّر بالظبط، والـseek بيشتغل عادي.
   المدخل الوحيد للبريستات هو particle-presets.json (147 بريست). */
(function(){
 if(window.P2D)return;
 var P={presets:[],byId:{},units:null,name:""};
 function rng(seed){var a=seed>>>0;return function(){a|=0;a=a+0x6D2B79F5|0;var t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296}}
 function lerp(a,b,t){return a+(b-a)*t}
 function rampAt(ramp,t){if(!ramp||!ramp.length)return[1,1,1];if(t<=ramp[0].t)return ramp[0].rgb;for(var i=1;i<ramp.length;i++){if(t<=ramp[i].t){var a=ramp[i-1],b=ramp[i],k=(t-a.t)/Math.max(1e-6,b.t-a.t);return[lerp(a.rgb[0],b.rgb[0],k),lerp(a.rgb[1],b.rgb[1],k),lerp(a.rgb[2],b.rgb[2],k)]}}return ramp[ramp.length-1].rgb}
 function rgba(c,a){return "rgba("+(c[0]*255|0)+","+(c[1]*255|0)+","+(c[2]*255|0)+","+Math.max(0,Math.min(1,a)).toFixed(3)+")"}
 function blendOf(b){return b==="add"?"lighter":b==="screen"?"screen":b==="overlay"?"overlay":"source-over"}

 /* يحسب جزئية واحدة عند زمنها tao — كل حاجة مشتقة من الـseed فمفيش حالة محفوظة */
 function particle(pre,i,t,w,h,n){
  var sp=pre.spawn||{},rate=sp.rate||30,mode=sp.mode||"continuous";
  var r=rng((pre.seed||1)*7919+i*104729);
  var lf=pre.lifetime||[1,1],life=lerp(lf[0],lf[1],r());
  var tao;
  if(mode!=="burst"&&pre.stream!==false){
   /* تيار مستمر: كل جزئية بتتولد في نافذة دورة حياتها وبتعيد تدوير نفسها —
      فمفيش إعادة تشغيل جماعية للكل، يعني مفيش قفزة في المشهد مهما طالت المدة */
   var nn=Math.max(1,Math.round(n||pre.spawn&&pre.spawn.count||40));
   var birthS=(i%nn)/nn*life;
   tao=t-birthS;
   tao=((tao%life)+life)%life;
  }else{
   var birth=mode==="burst"?0:(i/Math.max(1e-3,rate));
   if(birth>(pre.duration||2)+0.001)return null;
   tao=t-birth;
   if(tao<0||tao>life)return null;
  }
  var f=tao/life;
  var spd=pre.speed||[0.3,0.3],v0=lerp(spd[0],spd[1],r());
  var dir=((pre.direction||0)+(r()-0.5)*(pre.spread||0))*Math.PI/180;
  var vx=Math.sin(dir)*v0,vy=-Math.cos(dir)*v0;      /* 0 = فوق، والاتجاه مع عقارب الساعة */
  var g=(pre.gravity||0),k=Math.max(0,pre.drag||0),wind=pre.wind||0;
  var ex=Math.exp(-k*tao);
  var dx=k>0?vx*(1-ex)/k:vx*tao;
  var dy=k>0?(vy*(1-ex)/k)+(g/k)*(tao-(1-ex)/k):vy*tao+0.5*g*tao*tao;
  var em=pre.emitter||{shape:"point",position:[.5,.5],size:[0,0]},sz=em.size||[0,0];
  var px0=em.position[0],py0=em.position[1];
  if(em.shape==="line")px0+=(r()-0.5)*sz[0];
  else if(em.shape==="rect"){px0+=(r()-0.5)*sz[0];py0+=(r()-0.5)*sz[1]}
  else if(em.shape==="circle"||em.shape==="ring"){var ang=r()*Math.PI*2,rad=(sz[0]||0)*0.5*(em.shape==="ring"?1:Math.sqrt(r()));px0+=Math.cos(ang)*rad;py0+=Math.sin(ang)*rad}
  var tb=pre.turbulence||{},ts=tb.strength||0,ph=r()*6.283;
  var tx=ts?Math.sin(tao*(tb.speed||1)*2.1+ph)*Math.cos(tao*(tb.speed||1)*1.3+ph*1.7)*ts:0;
  var ty=ts?Math.cos(tao*(tb.speed||1)*1.7+ph*2.3)*Math.sin(tao*(tb.speed||1)*1.1+ph)*ts:0;
  var X=(px0+dx+wind*tao+tx)*w, Y=(py0+dy+ty)*h;
  var sr=(pre.size&&pre.size.range)||[0.05,0.05];
  var s0=lerp(sr[0],sr[1],r())*(1+((r()-0.5)*(pre.sizeVariance||0)));
  var es=(pre.size&&pre.size.endScale!=null)?pre.size.endScale:1;
  var s=Math.max(0.0005,s0*(1+(es-1)*f))*w;
  var op=pre.opacity||{},a0=op.start!=null?op.start:0.8,fi=op.fadeInPct||0,curve=op.fadeOutCurve||1;
  var a=f<fi?a0*(f/Math.max(1e-3,fi)):a0*Math.pow(Math.max(0,1-(f-fi)/Math.max(1e-3,1-fi)),1/Math.max(0.2,curve));
  var col=(pre.colorMode==="random-from-ramp")?rampAt(pre.colorRamp,r()):rampAt(pre.colorRamp,f);
  var flick=pre.flicker?(0.75+0.25*Math.sin(tao*37+ph*9)):1;
  return {x:X,y:Y,s:s,a:a*flick,col:col,vx:vx*w,vy:vy*h,f:f};
 }
 function sprite(ctx,pt,pre){
  var t=(pre.sprite&&pre.sprite.type)||"soft-glow",soft=(pre.sprite&&pre.sprite.softness!=null)?pre.sprite.softness:0.7;
  var c=rgba(pt.col,pt.a),R=Math.max(0.6,pt.s);
  ctx.fillStyle=c;
  if(t==="streak"){
   ctx.strokeStyle=c;ctx.lineWidth=Math.max(0.8,R*0.3);
   var sx=pt.vx*0.04,sy=pt.vy*0.04,ln=Math.sqrt(sx*sx+sy*sy);
   if(ln<1e-3){sx=R*1.4;sy=0}   /* خط ثابت السرعة كان بيرسم طول صفر */
   ctx.beginPath();ctx.moveTo(pt.x,pt.y);ctx.lineTo(pt.x-sx,pt.y-sy);ctx.stroke();return}
  if(t==="spark-dot"||t==="spark-core"){
   ctx.beginPath();ctx.arc(pt.x,pt.y,R*0.45,0,6.2832);ctx.fill();return}
  if(t==="ring"){
   ctx.strokeStyle=c;ctx.lineWidth=Math.max(0.6,R*0.18);ctx.beginPath();ctx.arc(pt.x,pt.y,R*0.5,0,6.2832);ctx.stroke();return}
  if(t==="star4"){
   ctx.beginPath();for(var i=0;i<8;i++){var ang=i*Math.PI/4,rr=(i%2?R*0.28:R*0.9);var X=pt.x+Math.cos(ang)*rr,Y=pt.y+Math.sin(ang)*rr;i?ctx.lineTo(X,Y):ctx.moveTo(X,Y)}ctx.closePath();ctx.fill();return}
  var gr=ctx.createRadialGradient(pt.x,pt.y,0,pt.x,pt.y,R);
  gr.addColorStop(0,c);
  gr.addColorStop(Math.max(0.05,Math.min(0.95,soft*0.8)),rgba(pt.col,pt.a*0.45));
  gr.addColorStop(1,rgba(pt.col,0));
  ctx.fillStyle=gr;ctx.beginPath();ctx.arc(pt.x,pt.y,R,0,6.2832);ctx.fill();
 }
 /* الرسم الكامل لكليب جزئيات عند زمن lt (ثانية من بداية الكليب) */
 function draw(ctx,c,lt,w,h){
  var pre=(c.p&&c.p.pre)||{},live=(c.p&&c.p.live)||{};
  pre=applyLive(pre,live);
  var n=Math.min(3000,Math.max(1,Math.round(pre.spawn&&pre.spawn.count||40)));
  var dur=pre.duration||c.dur||2;
  var _cont=!((pre.spawn&&pre.spawn.mode)==="burst");
  if(pre.loop!==false&&lt>dur&&!_cont)lt=lt%dur;
  ctx.save();ctx.globalCompositeOperation=blendOf(pre.blend);
  /* وميض + موجة صدمة (الانفجارات): كانوا في البريسِتات من غير تنفيذ */
  try{
   var em0=pre.emitter||{},cx0=(em0.position?em0.position[0]:.5)*w,cy0=(em0.position?em0.position[1]:.5)*h;
   var fl=pre.flash,sw=pre.shockwave,op0=Math.max(.65,(pre.opacity&&pre.opacity.start!=null)?pre.opacity.start:1);
   if(fl&&fl.enabled!==false&&fl.duration){var kf=Math.min(1,lt/fl.duration),af=(1-kf)*op0;
    if(af>0.01){var rf=Math.max(1,(fl.radius||.3)*w*(.4+.6*kf)),gf=ctx.createRadialGradient(cx0,cy0,0,cx0,cy0,rf);
     var fc=fl.color||[1,1,1];gf.addColorStop(0,rgba(fc,af));gf.addColorStop(.55,rgba(fc,af*.45));gf.addColorStop(1,rgba(fc,0));
     ctx.fillStyle=gf;ctx.beginPath();ctx.arc(cx0,cy0,rf,0,6.2832);ctx.fill()}}
   if(sw&&sw.enabled!==false&&sw.duration&&lt<=sw.duration){var ks=lt/sw.duration,rs=Math.max(1,(sw.radius||.4)*w*ks),as=(1-ks)*op0;
    if(as>0.01){var sc2=sw.color||[1,1,1];ctx.strokeStyle=rgba(sc2,as);ctx.lineWidth=Math.max(1,(sw.thickness||.02)*w);
     ctx.beginPath();ctx.arc(cx0,cy0,rs,0,6.2832);ctx.stroke()}}
  }catch(e){}

  var mb=pre.motionBlur||{samples:1,shutter:0},sam=Math.max(1,Math.min(6,mb.samples||1)),sh=(mb.shutter||0)/60;
  for(var i=0;i<n;i++){
   for(var j=0;j<sam;j++){
    var pt=particle(pre,i,lt-j*sh,w,h,n);
    if(!pt)continue;
    if(j)pt.a*=0.45;
    sprite(ctx,pt,pre);
   }
  }
  ctx.restore();
 }
 function applyLive(pre,live){
  if(!live||!Object.keys(live).length)return pre;
  var p=JSON.parse(JSON.stringify(pre));
  if(live.count!=null){p.spawn=p.spawn||{};p.spawn.count=live.count;p.spawn.rate=Math.max(1,live.count/(p.duration||2))}
  if(live.direction!=null)p.direction=live.direction;
  if(live.spread!=null)p.spread=live.spread;
  if(live.speed!=null){var m=live.speed;p.speed=[(p.speed[0]||0.3)*m,(p.speed[1]||0.3)*m]}
  if(live.size!=null){var s=live.size;p.size=p.size||{};p.size.range=[(p.size.range?p.size.range[0]:0.05)*s,(p.size.range?p.size.range[1]:0.05)*s]}
  if(live.gravity!=null)p.gravity=live.gravity;
  if(live.turbulence!=null){p.turbulence=p.turbulence||{};p.turbulence.strength=live.turbulence}
  if(live.opacity!=null){p.opacity=p.opacity||{};p.opacity.start=live.opacity}
  if(live.lifetime!=null){var L=p.lifetime||[1,1];p.lifetime=[L[0]*live.lifetime,L[1]*live.lifetime]}
  if(live.hue!=null&&p.colorRamp){var sh=live.hue/360;p.colorRamp=p.colorRamp.map(function(s){var r=s.rgb[0],g=s.rgb[1],b=s.rgb[2];var mx=Math.max(r,g,b),mn=Math.min(r,g,b);var d=mx-mn;var hh=0;if(d>1e-6){if(mx===r)hh=((g-b)/d)%6;else if(mx===g)hh=(b-r)/d+2;else hh=(r-g)/d+4;hh*=60}hh=(hh+sh*360+360)%360;var l=(mx+mn)/2,sa=l>0.5?d/(2-mx-mn):d/(mx+mn);function f(n){var k=(n+hh/30)%12;var a=sa*Math.min(l,1-l);return l-a*Math.max(-1,Math.min(k-3,Math.min(9-k,1)))}return{t:s.t,rgb:[f(0),f(8),f(4)]}})}
  return p;
 }
 window.P2D={
  get presets(){return P.presets}, units:function(){return P.units},
  load:function(json){P.presets=(json&&json.presets)||[];P.units=json&&json.units||null;P.name=json&&json.name||"";P.byId={};P.presets.forEach(function(x){P.byId[x.id]=x});return P.presets.length},
  get:function(id){return P.byId[id]},
  draw:draw, particle:particle
 };
 /* البريستات بتتحمّل من الملف */
 fetch("assets/particles/particle-presets.json").then(function(r){return r.ok?r.json():null}).then(function(j){if(j){var n=P2D.load(j);try{console.log("p2d presets",n)}catch(e){}try{_rSig="";req()}catch(e){}}}).catch(function(){});
})();
;
/* ==== settings.js ==== */
/* ==========================================================
   settings.js — لوحة الإعدادات الحقيقية + تثبيت «المعاينة السريعة»
   (v0.97.0)
   قسم الإعدادات بقى لوحة فيها: عام (جودة المعاينة والموديولات)،
   المعاينة (كارت المعاينة السريعة مثبّت هنا افتراضيًا مع خيار عائم)،
   التراخيص (كل مكتبة خارجية بترخيصها ومصدرها وحالتها)، والاختصارات.
   كود أصلي بتاعنا، مفيش أي أصل خارجي هنا.
   ========================================================== */
(function(){
"use strict";
if(window.SETP)return;

/* ---------- حالة تثبيت المعاينة السريعة ---------- */
var DOCKK="goby.qcdock";
var QCD={mode:"dock"};
try{var m0=localStorage.getItem(DOCKK);if(m0==="float"||m0==="dock")QCD.mode=m0}catch(e){}
function dockSave(){try{localStorage.setItem(DOCKK,QCD.mode)}catch(e){}}
function Q(){try{if(typeof qc!=="undefined"&&qc)return qc}catch(e){}return document.getElementById("qc")}
window.QCD=QCD;

/* ---------- لوحة الإعدادات ---------- */
var P=null,bodyEl=null,cur="gen",liveT=0;
/* التابات مبنية على نوافذ تفضيلات Camtasia 2024 (Program / Timing / Partners / Hotkeys / Canvas / Advanced)
   ومحوّلة للي البرنامج بيعمله فعلًا. اللي مش موجود عندنا مكتوب «مش مدعوم» ومش زرار ميت. */
var SECTS=[
 ["gen","عام","<path d='M4 7h10M18 7h2M4 12h4M12 12h8M4 17h12M20 17h0'/><circle cx='16' cy='7' r='2'/><circle cx='10' cy='12' r='2'/><circle cx='18' cy='17' r='2'/>"],
 ["proj","المشروع","<rect x='3' y='4' width='18' height='16' rx='2'/><path d='M3 9h18M9 9v11'/>"],
 ["rec","التسجيل","<circle cx='12' cy='12' r='7'/><circle cx='12' cy='12' r='2.5'/>"],
 ["cap","الترجمة","<rect x='3' y='5' width='18' height='14' rx='2'/><path d='M7 11h4M7 15h10M13 11h4'/>"],
 ["exp","التصدير","<path d='M12 16V4M8 8l4-4 4 4M5 15v4h14v-4'/>"],
 ["perf","الأداء","<path d='M4 18a8 8 0 1 1 16 0'/><path d='M12 14l4-5'/><circle cx='12' cy='14' r='1.6'/>"],
 ["store","التخزين","<path d='M4 6h16v12H4zM4 12h16'/><circle cx='8' cy='9' r='1'/><circle cx='8' cy='15' r='1'/>"],
 ["share","المشاركة","<circle cx='6' cy='12' r='2.4'/><circle cx='18' cy='6' r='2.4'/><circle cx='18' cy='18' r='2.4'/><path d='M8.2 11l7.6-4M8.2 13l7.6 4'/>"],
 ["prev","المعاينة","<rect x='3' y='4' width='18' height='13' rx='2'/><path d='M8 21h8'/>"],
 ["keys","الاختصارات","<rect x='3' y='6' width='18' height='12' rx='2'/><path d='M7 10h.01M11 10h.01M15 10h.01M8 14h8'/>"],
 ["upd","التحديثات","<path d='M20 12a8 8 0 1 1-2.4-5.7M20 4v5h-5'/>"],
 ["asst","المساعد","<path d='M4 5h16v11H9l-5 4z'/><path d='M8 10h8'/>"],
 ["lic","التراخيص","<path d='M6 3h9l4 4v14H6z'/><path d='M9 12h7M9 16h5'/>"]
];
function icon(d){return '<svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">'+d+'</svg>'}

/* المكتبات الخارجية الموجودة فعلًا في مجلد vendor — الحالة «متأكد» فقط لما الترخيص مقروء من الملف نفسه */
var LIBS=[
 {n:"anime.js",f:"vendor/anime.min.js",lic:"MIT",src:"https://github.com/juliangarnier/anime",ok:1},
 {n:"KUTE.js",f:"vendor/kute.min.js",lic:"MIT",src:"https://github.com/thednp/kute.js",ok:1},
 {n:"wbicons",f:"vendor/wbicons.js",lic:"MIT",src:"مكتبة أيقونات داخلية في المشروع",ok:1},
 {n:"GSAP",f:"vendor/gsap.min.js",lic:"GSAP Standard License (مجاني للاستخدام العادي)",src:"https://gsap.com/standard-license",ok:0},
 {n:"lottie-web",f:"vendor/lottie.min.js",lic:"MIT (بيتحمّل من CDN عند الاستيراد فقط)",src:"https://github.com/airbnb/lottie-web",ok:0},
 {n:"lame.js (MP3)",f:"vendor/lame.min.js",lic:"LGPL",src:"https://github.com/zhuker/lamejs",ok:0},
 {n:"webm-muxer",f:"vendor/webm-muxer.js",lic:"MIT",src:"https://github.com/Vanilagy/webm-muxer",ok:0},
 {n:"Tone.js",f:"vendor/tone.min.js",lic:"MIT",src:"https://github.com/Tonejs/Tone.js",ok:0},
 {n:"Three.js",f:"vendor/three/",lic:"MIT",src:"https://github.com/mrdoob/three.js",ok:0},
 {n:"ffmpeg.wasm",f:"vendor/ffmpeg/",lic:"LGPL / GPL حسب البنية",src:"https://github.com/ffmpegwasm/ffmpeg.wasm",ok:0}
];

function panel(){
 if(P)return P;
 P=document.createElement("div");P.id="setPanel";
 P.innerHTML='<div class="sph"><b>الإعدادات</b><span class="sp"></span><button id="setX" class="spx" title="قفل">✕</button></div>'+
  '<div class="spb"><div class="spn" id="setNav"></div><div class="spc" id="setBody"></div></div>';
 document.body.appendChild(P);
 var st=document.createElement("style");
 st.textContent=`
 #setPanel{position:fixed;inset:0;z-index:350;display:none;flex-direction:column;background:linear-gradient(170deg,#0b1020,#121a2e 60%,#0a0e1a);
  direction:rtl;color:var(--tx);font-family:inherit}
 #setPanel.on{display:flex}
 #setPanel .sph{display:flex;align-items:center;gap:8px;padding:10px 12px;border-bottom:1px solid var(--ln);background:#0b0f1ccc}
 #setPanel .sph b{font-size:14px}#setPanel .sph .sp{flex:1}
 #setPanel .spx{width:30px;height:30px;border-radius:9px;border:1px solid var(--ln);background:#0006;color:var(--mu);cursor:pointer}
 #setPanel .spb{flex:1;display:flex;min-height:0}
 #setPanel .spn{flex:0 0 148px;display:flex;flex-direction:column;gap:6px;padding:10px;border-inline-end:1px solid var(--ln);overflow:auto}
 #setPanel .spn button{display:flex;align-items:center;gap:7px;padding:9px 10px;border-radius:11px;border:1px solid var(--ln);
  background:#0006;color:var(--mu);font:700 12px Cairo,Tajawal,sans-serif;cursor:pointer;text-align:start}
 #setPanel .spn button.on{background:linear-gradient(135deg,var(--ac),var(--ac2));color:#0b0d16;border-color:transparent}
 #setPanel .spc{flex:1;overflow:auto;padding:12px;display:flex;flex-direction:column;gap:10px;min-width:0}
 #setPanel .sc{border:1px solid var(--ln);border-radius:14px;padding:11px 12px;background:#ffffff08;display:flex;flex-direction:column;gap:8px}
 #setPanel .sc h4{margin:0;font-size:12.5px;display:flex;align-items:center;gap:6px}
 #setPanel .sc p{margin:0;font:600 10.5px/1.8 Cairo,Tajawal,sans-serif;color:var(--mu)}
 #setPanel .row{display:flex;align-items:center;gap:8px;flex-wrap:wrap}
 #setPanel .row .g{flex:1;min-width:120px}
 #setPanel select,#setPanel .sin{height:32px;border-radius:10px;border:1px solid var(--ln);background:#0007;color:var(--tx);font:700 11.5px Cairo,Tajawal,sans-serif;padding:0 8px}
 #setPanel select.sin{max-width:240px}
 #setPanel .sbtn{height:32px;padding:0 12px;border-radius:10px;border:1px solid var(--ln);background:#0007;color:var(--tx);font:700 11.5px Cairo,Tajawal,sans-serif;cursor:pointer}
 #setPanel .sbtn.pri{background:linear-gradient(135deg,var(--ac),var(--ac2));color:#0b0d16;border-color:transparent}
 #setPanel .sbtn.on{color:#ffd166;border-color:#ffd16666;background:#ffd1661a}
 #setPanel .lic{display:flex;flex-direction:column;gap:4px;padding:8px;border:1px solid #ffffff14;border-radius:11px;background:#0005}
 #setPanel .lic b{font:700 12px Cairo,Tajawal,sans-serif}
 #setPanel .lic small{font:600 10.5px/1.7 Cairo,Tajawal,sans-serif;color:var(--mu);word-break:break-word}
 #setPanel .lic .ok{color:#34d399}#setPanel .lic .no{color:#ffd166}
 #setPanel .kbd{display:grid;grid-template-columns:1fr auto;gap:6px 10px;font:600 11.5px Cairo,Tajawal,sans-serif}
 #setPanel .kbd b{background:#0007;border:1px solid var(--ln);border-radius:7px;padding:2px 8px;font-weight:700;direction:ltr}
 #setPanel .kv{display:flex;align-items:center;gap:8px;font:600 11px Cairo,Tajawal,sans-serif;color:var(--mu)}
 #setPanel .kv span{flex:1}#setPanel .kv b{color:var(--tx);font-weight:700;font-size:11px;max-width:64%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
 #setPanel .sbar{height:8px;border-radius:99px;background:#0007;border:1px solid var(--ln);overflow:hidden;margin:2px 0 4px}
 #setPanel .sbar i{display:block;height:100%;background:linear-gradient(90deg,var(--ac),var(--ac2))}
 #setPanel p.pre{white-space:pre-line}
 #qcHost{display:flex;flex-direction:column;gap:8px;align-items:flex-start}
 #qcHost #qc{position:static!important;left:auto!important;top:auto!important;box-shadow:none;width:100%;max-width:320px;background:#0f1424;border:1px solid var(--ln)}
 #qcHost #qc .qcrs,#qcHost #qc .qchint{display:none!important}
 #qcHost #qc .qcgrip{display:none}
 @media(max-width:620px){#setPanel .spb{flex-direction:column}#setPanel .spn{flex:none;flex-direction:row;overflow-x:auto;border-inline-end:0;border-bottom:1px solid var(--ln)}
  #setPanel .spn button{flex:none}}
 `;
 document.head.appendChild(st);
 P.querySelector("#setX").onclick=close;
 buildNav();render();
 return P;
}
function buildNav(){
 var n=P.querySelector("#setNav");n.innerHTML="";
 SECTS.forEach(function(s){
  var b=document.createElement("button");b.innerHTML=icon(s[2])+"<span>"+s[1]+"</span>";
  b.className=(cur===s[0]?"on":"");b.onclick=function(){cur=s[0];buildNav();render()};
  n.appendChild(b);
 });
}
function render(){
 bodyEl=P.querySelector("#setBody");bodyEl.innerHTML="";
 clearLive();
 var f={gen:renderGen,proj:renderProj,rec:renderRec,cap:renderCap,exp:renderExp,perf:renderPerf,store:renderStore,share:renderShare,prev:renderPrev,keys:renderKeys,upd:renderUpd,lic:renderLic,asst:renderAsst}[cur];
 if(!f)f=renderGen;
 try{f()}catch(e){card("خطأ في التاب","",String(e&&e.message||e))}
}
function clearLive(){if(liveT){clearInterval(liveT);liveT=0}}
/* أدوات صغيرة للصفوف */
function row(parent,label,ctrl){
 var r=document.createElement("div");r.className="row";
 if(label){var g=document.createElement("span");g.className="g";g.textContent=label;r.appendChild(g)}
 if(ctrl)r.appendChild(ctrl);
 parent.appendChild(r);return r;
}
function sbtn(txt,on,pri){var b=document.createElement("button");b.className="sbtn"+(pri?" pri":"");b.textContent=txt;b.onclick=on;return b}
function selBox(opts,val,onch){
 var s=document.createElement("select");s.className="sin";
 (opts||[]).forEach(function(o){var e=document.createElement("option");e.value=String(o[0]);e.textContent=o[1];s.appendChild(e)});
 try{s.value=String(val)}catch(e){}
 s.onchange=function(){try{onch(s.value)}catch(e){}};return s;
}
function numBox(val,onch,min,max,step){
 var i=document.createElement("input");i.type="number";i.className="sin";i.style.width="100px";
 if(min!=null)i.min=min;if(max!=null)i.max=max;i.step=step||1;i.value=val;
 i.onchange=function(){try{onch(+i.value)}catch(e){}};return i;
}
function kv(parent,label,value){
 var r=document.createElement("div");r.className="kv";
 r.innerHTML="<span>"+label+"</span><b dir=ltr>"+String(value)+"</b>";
 parent.appendChild(r);return r;
}
function bar(pct,col){
 var d=document.createElement("div");d.className="sbar";
 var f=document.createElement("i");f.style.width=Math.max(2,Math.min(100,pct))+"%";
 if(col)f.style.background=col;d.appendChild(f);return d;
}
function note(parent,txt,color){
 var p=document.createElement("p");p.className="pre";p.textContent=txt;
 if(color)p.style.color=color;parent.appendChild(p);return p;
}
function card(title,html,note){
 var d=document.createElement("div");d.className="sc";
 d.innerHTML="<h4>"+title+"</h4>"+(html||"")+(note?"<p>"+note+"</p>":"");
 bodyEl.appendChild(d);return d;
}
function renderGen(){
 var q=card("جودة المعاينة","","المحرك بيقلل الجودة تلقائيًا لو الجهاز بطيء أو المشروع تقيل. القيمة اليدوية بتتغلب على التلقائي.");
 var sel=document.createElement("select");sel.className="sin";
 var QL=[];try{QL=window.QL||[]}catch(e){}
 (QL.length?QL:[[1,"كاملة"],[.5,"نصف"],[.25,"ربع"]]).forEach(function(x){
  var o=document.createElement("option");o.value=x[0];o.textContent=x[1];sel.appendChild(o);
 });
 try{sel.value=String(S.q)}catch(e){}
 sel.onchange=function(){try{window.pqSet?pqSet(+sel.value,true):(S.q=+sel.value,sizeCanvas(),req())}catch(e){}};
 var qr=document.createElement("div");qr.className="row";qr.appendChild(sel);q.appendChild(qr);
 var mods=card("إدارة الموديولات","","موديول واحد شغال في اللحظة (التاب المفتوح) والباقي معلّق، ده اللي بيخلي التطبيق خفيف.");
 var rw=document.createElement("div");rw.className="row";
 var b1=document.createElement("button");b1.className="sbtn";b1.textContent="تلقائي";
 try{b1.classList.toggle("on",!!MODS.auto)}catch(e){}
 b1.onclick=function(){try{MODS.auto=!MODS.auto;b1.classList.toggle("on",!!MODS.auto);MODS.paint()}catch(e){}};
 var b2=document.createElement("button");b2.className="sbtn";b2.textContent="مؤشر الحالة في الشريط";
 try{b2.classList.toggle("on",!!MODS.pillOn)}catch(e){}
 b2.onclick=function(){try{MODS.togglePill();b2.classList.toggle("on",!!MODS.pillOn)}catch(e){}};
 rw.appendChild(b1);rw.appendChild(b2);mods.appendChild(rw);
 try{
  var rep=MODS.report();
  var p=document.createElement("p");
  p.textContent="الجهاز: "+(rep.dev.label||"?")+" · وزن المشروع: "+rep.weight.tier+" · الجودة الحالية: "+Math.round(rep.quality*100)+"% · الموديولات الشغالة: "+(rep.active.join(", ")||"لا شيء");
  mods.appendChild(p);
 }catch(e){}
 var lg=card("اللغة","","التبديل بيغيّر الواجهة كلها فورًا من غير ما يلمس المشروع.");
 var curL="ar";try{curL=I18N.lang}catch(e){}
 row(lg,"لغة الواجهة",selBox([["ar","العربية"],["en","English"]],curL,function(v){
  try{I18N.setLang(v);try{langPaint()}catch(e){};_rSig="";req()}catch(e){}
 }));
}

/* ===== المشروع (Canvas / Timing في Camtasia) ===== */
function renderProj(){
 var d=card("افتراضيات المشروع","","القيم اللي مكتوب جنبها «فورًا» بتتطبق على المشروع المفتوح حالًا، والباقي على المشاريع الجديدة.");
 var AS=[["1080x1920","9:16 — 1080×1920"],["1920x1080","16:9 — 1920×1080"],["1080x1080","1:1 — 1080×1080"],["1080x1350","4:5 — 1080×1350"],["1440x1080","4:3 — 1440×1080"]];
 var curWH="1080x1920";try{curWH=S.w+"x"+S.h}catch(e){}
 row(d,"مقاس الكانفس (فورًا)",selBox(AS,curWH,function(v){
  try{var p=v.split("x");S.w=+p[0];S.h=+p[1];sizeCanvas();_rSig="";req();
   try{chromeSet("bAspect",aspLabel(),aspLabel())}catch(e){};toast("مقاس الكانفس "+v)}catch(e){}
 }));
 var fpsv=30;try{fpsv=FPS()}catch(e){}
 row(d,"معدل الإطارات (فورًا)",selBox([[20,"20"],[24,"24"],[25,"25"],[30,"30"],[50,"50"],[60,"60"]],fpsv,function(v){
  try{localStorage.montage_fps=v;toast("معدل الإطارات "+v+" — للمعاينة والتصدير")}catch(e){}
 }));
 var dd=5;try{dd=S.defDur||5}catch(e){}
 row(d,"مدة العنصر الجديد (فورًا)",numBox(dd,function(v){
  try{S.defDur=Math.max(.1,+v||5);toast("المدة الافتراضية "+S.defDur+" ثانية")}catch(e){}
 },.1,120,.1));
 var pq=".5";try{pq=localStorage.getItem("goby_pq")||String(S.q||.5)}catch(e){}
 row(d,"جودة المعاينة",selBox([[1,"كاملة"],[.5,"نصف"],[.25,"ربع"]],pq,function(v){
  try{if(window.pqSet)pqSet(+v,true);else{localStorage.setItem("goby_pq",v);localStorage.setItem("goby_pq_manual","1")}}catch(e){}
 }));
 note(d,"لو الجهاز بطيء البرنامج بينزل الجودة لوحده؛ الاختيار اليدوي هنا بيتغلب على التلقائي.");
}

/* ===== التسجيل ===== */
function renderRec(){
 var d=card("التسجيل","","");
 note(d,"مفيش تسجيل شاشة ولا مايك جوّه البرنامج، ومش هنحط زرار بيعمل حاجة وهمية. اللي موجود فعلًا:\n• استيراد فيديو/صوت جاهز من جهازك.\n• تعليق صوتي من أدوات الصوت بتاعتك (VoiceStudio / نطق / صوت مصر) بيتسحب على المسار الصوتي.\n• استيراد ترجمة SRT جاهزة من المكتبة.","#ffd166");
 row(d,"استيراد ملفات",sbtn("+ ملفات",function(){try{document.getElementById("file").click()}catch(e){}}));
}

/* ===== الترجمة ===== */
function renderCap(){
 var pr={};try{pr=window.SRTX?SRTX.prefs():{}}catch(e){}
 var d=card("الترجمة (SRT)","","الترجمة بتتبني من نصوص التايم لاين، والقيم دي محفوظة وبتتطبق وقت التصدير.");
 row(d,"أقصى حروف في السطر",numBox(pr.wrap||42,function(v){
  try{var p=SRTX.prefs();p.wrap=Math.max(10,Math.min(80,+v||42));SRTX.save(p);toast("أقصى حروف "+p.wrap)}catch(e){}
 },10,80,1));
 row(d,"إزاحة التوقيت (ثانية)",numBox(pr.offset||0,function(v){
  try{var p=SRTX.prefs();p.offset=+v||0;SRTX.save(p);toast("إزاحة "+p.offset+"ث")}catch(e){}
 },-10,10,.1));
 row(d,"",sbtn("صدّر SRT دلوقتي",function(){try{SRTX.exportNow()}catch(e){toast("تعذّر التصدير")}},1));
}

/* ===== التصدير ===== */
function renderExp(){
 var d=card("الترميز والجودة","","الإعدادات دي بتتدخل في ملف التصدير نفسه، مش في المعاينة.");
 var vc="avc";try{vc=S.vcodec||"avc"}catch(e){}
 row(d,"الترميز",selBox([["avc","H.264 (AVC)"],["hevc","H.265 (HEVC)"],["av1","AV1"]],vc,function(v){
  try{S.vcodec=v;toast("الترميز "+((window.VC_NAMES&&VC_NAMES[v])||v))}catch(e){}
 }));
 var qb=1;try{qb=+(window.QBR||1)}catch(e){}
 row(d,"جودة الصورة (مضاعف البِت ريت)",selBox([[0.6,"موفّر — 60%"],[1,"عادي — 100%"],[1.5,"عالي — 150%"],[2,"أقصى — 200%"]],qb,function(v){
  try{window.QBR=+v;localStorage.setItem("goby_qbr",v);toast("جودة التصدير "+Math.round(+v*100)+"%")}catch(e){}
 }));
 var br=6e6;try{br=(S.w*S.h>1.5e6?10e6:6e6)*qb}catch(e){}
 kv(d,"أقصى بِت ريت للفيديو",Math.round(br/1e6*10)/10+" ميجابت/ث");
 var fp=30;try{fp=FPS()}catch(e){}
 kv(d,"معدل الإطارات",fp+" fps");
 note(d,"مسار العتاد (هاردوير) بيتظبط من تاب «الأداء». لو الجهاز مش بيدعم الترميز المختار، البرنامج بيقولك وبيصدّر بـH.264.");
}

/* ===== الأداء: GPU / RAM / قرص العمل ===== */
function renderPerf(){
 var g=card("كرت الشاشة (GPU)","","الأرقام دي مقروءة من الجهاز دلوقتي، مش مكتوبة.");
 var gBox=document.createElement("div");g.appendChild(gBox);
 note(gBox,"بيتحقق من الجهاز…");
 var mode="auto";try{mode=PERF.gpuMode()}catch(e){}
 row(g,"مسار ترميز التصدير",selBox([["auto","تلقائي — البرنامج يختار"],["max","أقصى تسريع عتاد"],["off","برمجي فقط"]],mode,function(v){
  try{PERF.setGpu(v);toast(v==="max"?"التصدير هيطلب عتاد":v==="off"?"التصدير برمجي":"التصدير تلقائي")}catch(e){}
 }));
 try{PERF.probeGPU().then(function(o){
  gBox.innerHTML="";
  kv(gBox,"كرت الشاشة",o.renderer||"مش مقروء");
  if(o.devices&&o.devices.length)kv(gBox,"اسم الكرت من النظام",o.devices[0].deviceString||o.devices[0].vendorId||"—");
  kv(gBox,"فك الفيديو بالعتاد",(o.feature&&o.feature.video_decode)?o.feature.video_decode:(o.dec==="ok"?"مدعوم (فحص WebCodecs)":o.dec==="no"?"غير مدعوم — فك برمجي":"مش متاح الفحص"));
  kv(gBox,"ترميز الفيديو بالعتاد",(o.feature&&o.feature.video_encode)?o.feature.video_encode:(o.encTest==="ok"?"مدعوم (فحص WebCodecs)":o.encTest==="no"?"غير مدعوم — ترميز برمجي":"مش متاح الفحص"));
  if(o.last)kv(gBox,"آخر تصدير استخدم",(o.last.hw?"عتاد":"برمجي")+" · "+(o.last.codec||"")+" · "+Math.round(o.last.secs||0)+"ث");
  else kv(gBox,"آخر تصدير استخدم","مفيش تصدير في الجلسة دي");
  var hwOK=(o.feature&&o.feature.video_encode==="enabled")||o.encTest==="ok";
  if(!hwOK)note(gBox,"الجهاز ده مش بيعرض ترميز فيديو بالعتاد. لو اخترت «أقصى تسريع عتاد» هنا، التصدير هيقع على مسار برمجي — الأرقام فوق من الفحص الحقيقي للجهاز.","#ffd166");
 }).catch(function(e){gBox.innerHTML="";note(gBox,"تعذّر قراءة كرت الشاشة: "+String(e&&e.message||e),"#ffd166")});}catch(e){}

 var m=card("الذاكرة (RAM)","","البرنامج بيلتزم بالحد ده: لما الذاكرة تقرب منه بينزّل جودة المعاينة لوحده، ولما يوصله بيوقف المعاينة بدل ما يقفل.");
 var mBox=document.createElement("div");m.appendChild(mBox);
 var lim=1024;try{lim=PERF.ramLimit()}catch(e){}
 row(m,"حد التطبيق (م.ب)",numBox(lim,function(v){
  try{PERF.setRam(v);toast("حد الذاكرة "+PERF.ramLimit()+" م.ب");paintMem()}catch(e){}
 },128,8192,64));
 var rec=1024,auto=true;try{rec=PERF.recommend();auto=PERF.isAuto()}catch(e){}
 kv(m,"الموصى به لجهازك",rec+" م.ب (35% من ذاكرة الجهاز)");
 kv(m,"النمط",auto?"تلقائي — بيتبع ذاكرة الجهاز":"يدوي — الرقم اللي كتبته");
 row(m,"",sbtn("رجّع الموصى به",function(){
  try{PERF.setRam(0);toast("رجعت لحد الموصى به: "+PERF.ramLimit()+" م.ب");render()}catch(e){}
 }));
 note(m,"الرقم الافتراضي بيتحسب من ذاكرة الجهاز نفسه: 35% منها، وبين 512 و2048 م.ب. تقدر تكتب أي رقم بدالك، وزرار «رجّع الموصى به» بيرجّعك للحساب التلقائي.");
 function paintMem(){
  try{
   var o=PERF.heap(),lm=PERF.ramLimit(),st=PERF.state()||{},lv=st.level||0;
   mBox.innerHTML="";
   kv(mBox,"المستخدم الآن",o.used+" م.ب من "+lm+" م.ب");
   mBox.appendChild(bar(Math.round(o.used/Math.max(1,lm)*100),o.used>lm?"#ff6b6b":o.used>lm*.85?"#ffd166":"#34d399"));
   var dv=st.mem||{};
   if(dv.sys&&dv.total)kv(mBox,"ذاكرة الجهاز",dv.free+" م.ب متاحة من "+dv.total+" م.ب");
   kv(mBox,"الحالة",lv===0?"طبيعي":lv===1?"نزّلت جودة المعاينة":"وقفت المعاينة — الحد وصل");
   if(window.__lastExport&&window.__lastExport.bytes)kv(mBox,"آخر تصدير",Math.round(window.__lastExport.bytes/1048576*10)/10+" م.ب · "+(window.__lastExport.frames||0)+" فريم");
  }catch(e){}
 }
 try{PERF.probeMem().then(paintMem).catch(paintMem)}catch(e){}
 paintMem();
 liveT=setInterval(function(){try{if(!document.body.contains(mBox)){clearLive();return}paintMem()}catch(e){}},2000);

 var s=card("قرص العمل المؤقت (Scratch)","","مجلد من اختيارك بيتكتب فيه نسخة احتياطية للمشروع، وبيتمسح الأقدم لوحده لما يوصل للمساحة المحجوزة.");
 var sBox=document.createElement("div");s.appendChild(sBox);
 function paintScr(){
  try{PERF.probeScratch().then(function(o){
   sBox.innerHTML="";
   if(!o.native){note(sBox,"نسخة المتصفح ملهاش وصول لمجلدات على القرص، فقرص العمل مش متاح هنا. النسخ الاحتياطي شغال في ملفات المشروع على الجهاز نفسه.","#ffd166");return}
   kv(sBox,"المجلد",o.dir||"مفيش مجلد مختار");
   if(o.dir){
    kv(sBox,"نسخ محفوظة",(o.files|0)+" ملف · "+(Math.round((o.bytes|0)/1048576*10)/10)+" م.ب");
    if(o.total)kv(sBox,"مساحة القرص",o.free+" م.ب متاحة من "+o.total+" م.ب");
    if(o.err)kv(sBox,"خطأ",o.err);
   }
  }).catch(function(e){sBox.innerHTML="";note(sBox,"تعذّر قراءة المجلد: "+String(e&&e.message||e),"#ffd166")})}catch(e){}
 }
 paintScr();
 row(s,"",sbtn("اختار مجلد",function(){try{PERF.pickScratch().then(function(r){paintScr();toast(r&&r.dir?"قرص العمل: "+r.dir:"مفيش تغيير")})}catch(e){}}));
 var rsv=512;try{rsv=PERF.reserve()}catch(e){}
 row(s,"المساحة المحجوزة (م.ب)",numBox(rsv,function(v){try{PERF.setReserve(v);toast("محجوز "+PERF.reserve()+" م.ب");paintScr()}catch(e){}},64,8192,64));
 row(s,"",sbtn("نسخة احتياطية دلوقتي",function(){try{PERF.backupNow().then(function(r){paintScr();toast(r&&r.ok?"اتكتبت نسخة في قرص العمل":"مفيش قرص عمل متاح")})}catch(e){}}));
 row(s,"",sbtn("امسح نسخي من المجلد",function(){try{PERF.purgeScratch().then(function(){paintScr();toast("اتمسحت")})}catch(e){}}));
}

/* ===== التخزين ===== */
function renderStore(){
 var d=card("مساحة التخزين","","أرقام حقيقية من المتصفح عن مساحة مشاريعك وملفاتك.");
 var b=document.createElement("div");d.appendChild(b);
 note(b,"بيتحسب…");
 try{
  navigator.storage.estimate().then(function(e){
   b.innerHTML="";
   kv(b,"مستخدم",Math.round(e.usage/1048576)+" م.ب");
   kv(b,"متاح للتطبيق",Math.round(e.quota/1048576)+" م.ب");
   b.appendChild(bar(Math.round(e.usage/Math.max(1,e.quota)*100)));
  }).catch(function(){b.innerHTML="";note(b,"المتصفح مش بيسمح بقياس المساحة هنا.","#ffd166")});
 }catch(e){b.innerHTML="";note(b,"المتصفح مش بيسمح بقياس المساحة هنا.","#ffd166")}
}

/* ===== المشاركة ===== */
function renderShare(){
 var d=card("المشاركة","","");
 note(d,"النسخة دي مش بترفع على يوتيوب ولا سيرفر ولا شبكة اجتماعية، ومش هنحط زرار نشر بيوهمك بغير كده.\nاللي بيشتغل فعلًا: تصدير الملف على جهازك ثم ترفعه بنفسك، أو تفتح مجلد التصدير من البرنامج.","#ffd166");
}

/* ===== التحديثات ===== */
function renderUpd(){
 var v="—";try{v=window.BUILD_VERSION||window.VERSION||"—"}catch(e){}
 var d=card("التحديثات","","التحديث بيتجاب من صفحة إصدارات GitHub، والبرنامج بيقولك إن في نسخة جديدة وتشغّلها بنفسك.");
 kv(d,"النسخة الحالية",v);
 kv(d,"المصدر","GitHub releases");
 var n=null;try{n=window.montageNative}catch(e){}
 row(d,"",sbtn("اتأكد من التحديث",function(){
  try{if(n&&n.update){n.update.check();toast("بيتحقق من التحديثات…")}else toast("نسخة المتصفح بتتحدّث لوحدها من السيرفر")}catch(e){}
 },1));
 if(n&&n.update)row(d,"",sbtn("شغّل النسخة الجديدة بعد التنزيل",function(){try{n.update.restart()}catch(e){}}));

 var el2=card("سجل الأخطاء","","أي خطأ يحصل جوه البرنامج بيتسجل هنا بالرسالة والستاك والنسخة. نزّله وابعته لو حصلت مشكلة.");
 try{
  var cnt=(window.ERRLOG&&ERRLOG.count())||0;
  var row2=document.createElement("div");row2.className="st-row";
  var t2=document.createElement("span");t2.textContent=cnt?("فيه "+cnt+" خطأ مسجل"):"مفيش أخطاء مسجلة";
  row2.appendChild(t2);
  var b1=document.createElement("button");b1.className="st-btn";b1.textContent="نزّل السجل";b1.disabled=!cnt;
  b1.onclick=function(){try{ERRLOG.download()?toast("السجل اتنزّل"):toast("مش قادر أنزّل السجل")}catch(e){}};
  var b2=document.createElement("button");b2.className="st-btn";b2.textContent="امسح السجل";b2.disabled=!cnt;
  b2.onclick=function(){try{ERRLOG.clear();render()}catch(e){}};
  row2.appendChild(b1);row2.appendChild(b2);
  el2.appendChild(row2);
  if(cnt){
   var pre=document.createElement("pre");pre.style.cssText="max-height:180px;overflow:auto;font-size:11px;direction:ltr;text-align:left;white-space:pre-wrap;background:#0b0e14;padding:8px;border-radius:8px";
   pre.textContent=ERRLOG.text().slice(-3000);el2.appendChild(pre);
  }
  d.appendChild(el2);
 }catch(e){}

}
function renderPrev(){
 var d=card("كارت «المعاينة السريعة»","","الكارت اللي فيه التكبير والشفافية للعنصر المحدد. الافتراضي إنه مثبّت هنا جوه الإعدادات، وتقدر تخليه عائم لو تحب.");
 var host=document.createElement("div");host.id="qcHost";d.appendChild(host);
 var row=document.createElement("div");row.className="row";
 var bd=document.createElement("button");bd.className="sbtn"+(QCD.mode==="dock"?" on":"");bd.textContent="مثبّت في الإعدادات";
 var bf=document.createElement("button");bf.className="sbtn"+(QCD.mode==="float"?" on":"");bf.textContent="عائم (يتسحب)";
 bd.onclick=function(){setMode("dock")};bf.onclick=function(){setMode("float")};
 row.appendChild(bd);row.appendChild(bf);
 var br=document.createElement("button");br.className="sbtn";br.textContent="رجّع مكانه الأصلي";
 br.onclick=function(){try{QCS.x=null;QCS.y=null;qcSave();toast("رجعت المعاينة لمكانها")}catch(e){}};
 row.appendChild(br);
 d.appendChild(row);
 var note=document.createElement("p");
 note.textContent="وضع العائم: اسحب الكارت من عنوانه، وكبّر من الزاوية. الاختيار بيتحفظ ويفضل زي ما هو بعد ما تقفل البرنامج.";
 d.appendChild(note);
 if(QCD.mode==="dock"&&host){
  var el=Q();
  if(el){host.appendChild(el);try{qcShow()}catch(e){}}
  if(!el||el.style.display==="none"){
   var msg=document.createElement("p");msg.id="qcHostMsg";
   msg.textContent="اختار عنصر نص أو شكل أو صورة في التايم لاين عشان الكارت يظهر هنا.";
   host.appendChild(msg);
  }
 }
}
function setMode(m){
 QCD.mode=m;dockSave();
 try{
  if(m==="float"){
   var el2=Q();
   if(el2&&el2.parentNode!==document.body)document.body.appendChild(el2);
   try{QCS.x=null;QCS.y=null;qcSave()}catch(e){}
  }
  render();
  try{qcShow()}catch(e){}
  toast(m==="dock"?"المعاينة السريعة اتثبتت في الإعدادات":"المعاينة السريعة بقت عائمة — اسحبها من عنوانها");
 }catch(e){toast("مش قادر أبدل الوضع")}
}

function renderLic(){
 card("الأصول والكود","","كل الأدوات والمؤثرات والانتقالات والستايلات في البرنامج مكتوبة بالكود عندنا. المكتبات الخارجية تحت، كل واحدة بمصدرها وترخيصها، واللي حالته «محتاج مراجعة» لسه بيتأكد قبل ما نعتمد عليه.");
 LIBS.forEach(function(L){
  var d=document.createElement("div");d.className="lic";
  d.innerHTML="<b>"+L.n+" <span class='"+(L.ok?"ok":"no")+"'>"+(L.ok?"✔ ترخيص مقروء من الملف":"⚠ محتاج مراجعة")+"</span></b>"+
   "<small>"+L.lic+"</small><small dir=ltr>"+L.f+"</small><small dir=ltr>"+L.src+"</small>";
  bodyEl.appendChild(d);
 });
}
function renderKeys(){
 var d=card("اختصارات الكيبورد","","");
 if(window.KEYS&&KEYS.renderInto){KEYS.renderInto(d);return}
 var rows=[["مسافة","تشغيل / إيقاف"],["S","قص عند المؤشر"],["Q","قص قبل المؤشر"],["W","قص بعد المؤشر"],["R","حذف وسد الفراغ"],["Delete","حذف المحدد"],["← →","إطار بإطار (Shift = ثانية)"],["+ / -","تكبير / تصغير التايم لاين"],["Ctrl+Z","تراجع"],["Ctrl+عجلة الماوس","تكبير التايم لاين"]];
 var g=document.createElement("div");g.className="kbd";
 rows.forEach(function(r){var a=document.createElement("span");a.textContent=r[1];var b=document.createElement("b");b.textContent=r[0];g.appendChild(a);g.appendChild(b)});
 d.appendChild(g);
}
function open(){panel().classList.add("on");render()}
function close(){if(P)P.classList.remove("on")}
window.SETP={open:open,close:close,setMode:setMode,get mode(){return QCD.mode}};

/* ---------- ربط كارت المعاينة السريعة بالوضع المختار ---------- */
(function(){
 var _qcShow=qcShow;
 qcShow=function(){
  _qcShow.apply(this,arguments);
  try{
   var el=Q();if(!el)return;
   /* زرار التبديل جوه عنوان الكارت */
   var hd=el.querySelector("#qcHd");
   if(hd&&!hd.querySelector("#qcDk")){
    var b=document.createElement("button");b.id="qcDk";b.type="button";
    b.style.cssText="margin-inline-start:auto;padding:1px 7px;border-radius:8px;border:1px solid #ffffff33;background:#0006;color:#fff;font:700 10px Cairo,Tajawal,sans-serif;cursor:pointer";
    b.textContent=QCD.mode==="dock"?"عائم":"تثبيت";
    b.onclick=function(e){e.stopPropagation();setMode(QCD.mode==="dock"?"float":"dock")};
    hd.appendChild(b);
   }
   if(QCD.mode==="dock"){
    var host=document.getElementById("qcHost");
    if(!host){el.style.display="none";return}
    if(el.parentNode!==host)host.appendChild(el);
    el.style.position="static";el.style.left="auto";el.style.top="auto";
    var rs=el.querySelector("#qcRs");if(rs)rs.style.display="none";
    if(hd)hd.onpointerdown=null;
    var hint=el.querySelector("#qcHint");if(hint)hint.textContent="مثبّت في الإعدادات";
   }else{
    if(el.parentNode!==document.body)document.body.appendChild(el);
    el.style.position="fixed";
    var rs2=el.querySelector("#qcRs");if(rs2)rs2.style.display="";
    var hint2=el.querySelector("#qcHint");if(hint2)hint2.textContent="اسحب من هنا للنقل · الزاوية للتكبير";
    try{qcWire()}catch(e){}
   }
  }catch(e){}
 };
})();

/* ---------- قسم الإعدادات في التنقل ---------- */
(function(){
 function boot(){
  try{
   try{var el0=document.getElementById("qc");if(el0&&QCD.mode==="dock")el0.style.display="none"}catch(e){}
   var b=document.getElementById("bKeys");
   if(b){
    var clone=b.cloneNode(true);b.parentNode.replaceChild(clone,b);
    clone.onclick=function(){open()};
   }
   /* زرار الإعدادات في الشريط العلوي + Ctrl+, زي Camtasia */
   var sb=document.getElementById("bSet");
   if(sb)sb.onclick=function(){open()};
   if(!window.__setKeyOn){
    window.__setKeyOn=1;
    addEventListener("keydown",function(e){
     try{if((e.ctrlKey||e.metaKey)&&(e.key===","||e.code==="Comma")){e.preventDefault();open()}}catch(_e){}
    },true);
   }
  }catch(e){}
 }
 if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",function(){setTimeout(boot,200)});
 else setTimeout(boot,200);
 setTimeout(boot,1200);
})();
function renderAsst(){
 var vis=true;try{vis=localStorage.getItem("goby.asst.vis")!=="0"}catch(e){}
 var ico=true;try{ico=localStorage.getItem("goby.asst.icon")!=="0"}catch(e){}
 var c1=card("المساعد","","أيقونة المساعد في الشريط العلوي، ونافذته. الاتنين بيتحفظوا ويفضلوا زي ما هما بعد ما تقفل البرنامج وتفتحه.");
 row(c1,"أيقونة المساعد",selBox([["1","ظاهرة"],["0","مخفية"]],ico?"1":"0",function(v){
  try{window.asstIcon(v==="1")}catch(e){}
 }));
 row(c1,"نافذة المساعد",selBox([["1","مفتوحة"],["0","مقفولة"]],vis?"1":"0",function(v){
  try{window.asstShow(v==="1")}catch(e){}
 }));
 var L=[];try{L=(window.ASSTCMD&&ASSTCMD.list())||[]}catch(e){}
 var c2=card("قاموس الأوامر","","كل أمر معروض هنا بينفّذ فعلاً — القايمة بتتولّد من نفس قواعد التنفيذ، مش قايمة مكتوبة بإيد.");
 var inp=document.createElement("input");inp.className="sin";inp.placeholder="دوّر على أمر…";inp.style.width="100%";c2.appendChild(inp);
 var list=document.createElement("div");c2.appendChild(list);
 var cnt=document.createElement("p");cnt.className="pre";c2.appendChild(cnt);
 function paint(){
  list.innerHTML="";var q=inp.value.trim(),n=0;
  L.forEach(function(x){
   if(q&&x.ex.indexOf(q)<0&&!(x.ar||[]).some(function(a){return a.indexOf(q)>=0}))return;
   n++;
   var r=document.createElement("div");r.className="st-row";
   var sp=document.createElement("span");sp.textContent=x.ex+"  ·  "+x.kind+"  ·  "+x.src;
   r.appendChild(sp);list.appendChild(r);
  });
  cnt.textContent=n+" أمر من "+L.length;
 }
 inp.oninput=paint;paint();
}
})();
;
/* ==== edit2.js ==== */
/* ==========================================================
   edit2.js — أدوات مونتاج ناقصة (v0.97.4)
   1) مناطق آمنة على المعاينة (90% عنوان / 93% حركة) — طبقة واجهة
      بس، مش بتتصدّر، وبتتحفظ حالتها.
   2) فريز فريم: بياخد الفريم اللي عند المؤشر ويحطه كليب صورة
      بنفس المسار ويزحزح اللي بعده، مع تراجع عادي.
   كود أصلي بتاعنا.
   ========================================================== */
(function(){
"use strict";
if(window.EDIT2)return;
window.EDIT2={};

/* ---------- 1) مناطق آمنة ---------- */
var SAFEK="goby.safe";
var safeOn=false;
try{safeOn=localStorage.getItem(SAFEK)==="1"}catch(e){}
function ensureSafe(){
 var prev=document.getElementById("prev");if(!prev)return null;
 var d=document.getElementById("safeOv");
 if(d)return d;
 d=document.createElement("div");d.id="safeOv";
 d.innerHTML='<i class="sa" style="inset:5%"></i><i class="sa" style="inset:3.5%"></i>';
 prev.appendChild(d);
 var st=document.createElement("style");
 st.textContent=`
 #safeOv{position:absolute;inset:0;z-index:6;pointer-events:none;display:none}
 #safeOv.on{display:block}
 #safeOv .sa{position:absolute;border:1px dashed #ffffff66;border-radius:6px}
 #safeOv .sa:nth-child(1){border-color:#7dd3fc99}
 #safeOv .sa:nth-child(2){border-color:#ffd16677}
 `;
 document.head.appendChild(st);
 return d;
}
function paintSafe(){
 var d=ensureSafe();if(!d)return;
 d.classList.toggle("on",safeOn);
 var b=document.getElementById("bSafe");
 if(b)b.classList.toggle("on",safeOn);
}
function toggleSafe(){
 safeOn=!safeOn;
 try{localStorage.setItem(SAFEK,safeOn?"1":"0")}catch(e){}
 paintSafe();
 toast(safeOn?"مناطق الأمان ظاهرة (للعنوان 90% وللحركة 93%)":"مناطق الأمان اتخفت");
}
function addSafeBtn(){
 var ctl=document.getElementById("ctl");if(!ctl||document.getElementById("bSafe"))return;
 var b=document.createElement("button");b.id="bSafe";b.title="مناطق آمنة (شبكة العنوان والحركة)";
 b.textContent="▣ آمن";
 b.style.cssText="padding:0 8px;border-radius:8px;border:1px solid var(--ln);background:#0006;color:var(--mu);font:700 10.5px Cairo,Tajawal,sans-serif;cursor:pointer";
 b.onclick=toggleSafe;
 ctl.appendChild(b);
 paintSafe();
}

/* ---------- 2) فريز فريم ---------- */
function seekTo(el,tt){
 return new Promise(function(res){
  var done=function(){try{el.removeEventListener("seeked",done)}catch(e){};res()};
  try{el.addEventListener("seeked",done)}catch(e){res();return}
  try{el.currentTime=Math.max(0,Math.min((el.duration||tt)-.02,tt))}catch(e){res();return}
  setTimeout(done,1400);
 });
}
async function freezeHere(c){
 if(!c)return toast("اختار عنصر الأول");
 if(c.type!=="media")return toast("فريز فريم للفيديو والصور بس");
 var t=S.t;
 if(t<c.start||t>c.start+c.dur)return toast("حط المؤشر جوه العنصر");
 var el=c.el;
 if(!el)return toast("العنصر مفيهوش صورة");
 try{snap()}catch(e){}
 if(el.tagName==="VIDEO"){
  var lt=t-c.start,sp=c.p.speed||1,tt=(c.p.in||0)+lt*sp;
  await seekTo(el,tt);
 }
 var iw=el.videoWidth||el.naturalWidth||el.width||S.w,ih=el.videoHeight||el.naturalHeight||el.height||S.h;
 var cnv=document.createElement("canvas");cnv.width=iw;cnv.height=ih;
 try{cnv.getContext("2d").drawImage(el,0,0,iw,ih)}catch(e){return toast("مش قادر ألتقط الفريم ده")}
 var dur=2;
 var nc=null;
 try{
  nc=addClip({type:"media",track:c.track,kind:"image",el:cnv,name:"فريز فريم",start:t,dur:dur,
   p:{fit:c.p.fit||"contain"}},false);
 }catch(e){return toast("مش قادر أضيف الكليب")}
 for(var i=0;i<S.clips.length;i++){
  var o=S.clips[i];
  if(o===nc||o.track!==c.track)continue;
  if(o.start>=t-.001)o.start+=dur;
 }
 try{S.dur=Math.max(S.dur,Math.ceil(t+dur+1))}catch(e){}
 try{buildTL();insp();req()}catch(e){}
 toast("فريز فريم ٢ ثانية — واللي بعده اتزحزح");
}

/* ---------- تركيب ---------- */
(function(){
 if(typeof showCM==="function"){
  var _cm=showCM;
  showCM=function(x,y,c){
   _cm.apply(this,arguments);
   try{
    if(!c||c.type!=="media")return;
    var cmEl=null;try{cmEl=cm}catch(e){}if(!cmEl)cmEl=document.getElementById("cm");if(!cmEl)return;
    var b=document.createElement("button");
    b.innerHTML='<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"><rect x="3" y="5" width="18" height="14" rx="2"/><path d="M9 5v14M15 5v14"/></svg><span>فريز فريم هنا</span>';
    b.onclick=function(){try{hideCM()}catch(e){};freezeHere(c)};
    cmEl.insertBefore(b,cmEl.lastElementChild?cmEl.lastElementChild.previousElementSibling:null);
   }catch(e){}
  };
 }
 function boot(){addSafeBtn();paintSafe()}
 if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",function(){setTimeout(boot,260)});
 else setTimeout(boot,260);
 setTimeout(boot,1300);
})();
window.EDIT2.freeze=freezeHere;
window.EDIT2.safe=function(v){safeOn=!!v;try{localStorage.setItem(SAFEK,safeOn?"1":"0")}catch(e){}paintSafe()};
})();
;
/* ==== edit3.js ==== */
/* edit3.js — تحرير دقيق على التايم لاين: سليب (Alt+سحب) وسلايد (Shift+سحب). كود أصلي بتاعنا.
   1) سليب: بتحرك محتوى الكليب جوه مصدره من غير ما تلمس مكانه أو مدته (Alt + سحب أفقي).
   2) سلايد: بتحرك الكليب وتزحزح جيرانه: اللي قبله بيتمدد/يتقلص واللي بعده بيتزحزح معاه (Shift + سحب أفقي). */
(function(){
 const EDIT3={};
 function srcDur(c){
  try{ if(c.type==="audio"&&c.buf&&isFinite(c.buf.duration))return c.buf.duration;
   if(c.el&&isFinite(c.el.duration)&&c.el.duration>0)return c.el.duration; }catch(e){}
  return 0;
 }
 /* سليب: dSec موجب = المصدر يتقدم للأمام جوه الكليب */
 EDIT3.slip=function(c,dSec){
  if(!c||!c.p)return {ok:false,msg:"مفيش كليب"};
  const sd=srcDur(c); if(!sd)return {ok:false,msg:"الكليب ده مفيهوش مصدر يقبل السحب (صورة أو نص)"};
  const sp=c.p.speed||1,in0=c.p.in||0,need=c.dur*sp,maxIn=Math.max(0,sd-need);
  const ni=Math.min(maxIn,Math.max(0,in0+dSec));
  c.p.in=ni;
  return {ok:true,from:in0,to:ni,max:maxIn,msg:"سليب: من "+ni.toFixed(2)+"ث"+(maxIn>0?" / أقصى "+maxIn.toFixed(2)+"ث":"")};
 };
 /* سلايد: dSec موجب = لليمين */
 EDIT3.slide=function(c,dSec){
  if(!c||!S||!S.clips)return {ok:false,msg:"مفيش كليب"};
  const same=S.clips.filter(o=>o!==c&&o.track===c.track).sort((a,b)=>a.start-b.start);
  const end=c.start+c.dur;
  let prev=null,next=null;
  for(const o of same)if(o.start+o.dur<=c.start+1e-3&&(!prev||o.start+o.dur>prev.start+prev.dur))prev=o;
  for(const o of same)if(o.start>=end-1e-3&&(!next||o.start<next.start))next=o;
  const lo=Math.max(prev?-(prev.dur-0.1):-c.start,-c.start);
  const hi=next?Math.max(0,40):Infinity;
  let d=Math.min(hi,Math.max(lo,dSec));
  if(!isFinite(d))d=0;
  if(Math.abs(d)<1e-6)return {ok:false,msg:"مفيش مساحة للتحريك"};
  c.start+=d; if(prev)prev.dur+=d; if(next)next.start+=d;
  return {ok:true,delta:d,prev:prev?prev.id:null,next:next?next.id:null,msg:"سلايد: "+c.start.toFixed(2)+"ث"};
 };
 /* واجهة السحب */
 function tipEl(){
  let t=document.getElementById("ed3Tip");
  if(!t){t=document.createElement("div");t.id="ed3Tip";
   t.style.cssText="position:fixed;z-index:80;pointer-events:none;background:#000d;color:#fff;font:700 11px/1 Cairo,system-ui,sans-serif;padding:4px 8px;border-radius:7px;border:1px solid #6c8cff;display:none;white-space:nowrap";
   document.body.appendChild(t)}
  return t;
 }
 function startDrag(e){
  if(e.button>0||!(e.altKey||e.shiftKey))return;
  const el=e.target.closest?e.target.closest(".clip"):null; if(!el)return;
  const c=S.clips.find(x=>x.id==+el.dataset.id); if(!c)return;
  const tr=S.tracks.find(t=>t.id===c.track); if(tr&&tr.lock)return;
  if(c.type!=="media"&&c.type!=="audio")return;
  const mode=e.altKey?"slip":"slide";
  if(mode==="slip"&&!srcDur(c)){toast("سليب بيشتغل على الفيديو والصوت بس");return}
  e.preventDefault(); e.stopPropagation();
  const tip=tipEl(),x0=e.clientX; let last=0,acc=null;
  tip.style.display="block"; tip.style.left=Math.min(innerWidth-140,Math.max(6,e.clientX-40))+"px"; tip.style.top=Math.max(6,e.clientY-46)+"px";
  const mv=ev=>{
   const d=(ev.clientX-x0)/(S.zoom||1);
   const r=mode==="slip"?EDIT3.slip(c,-(d-last)):EDIT3.slide(c,d-last);
   last=d; if(r.ok){acc=r;try{req()}catch(_){}}
   tip.textContent=(r.msg||"")+(mode==="slide"&&!r.ok?"":""); tip.style.left=Math.min(innerWidth-140,Math.max(6,ev.clientX-40))+"px"; tip.style.top=Math.max(6,ev.clientY-46)+"px";
  };
  const up=()=>{
   document.removeEventListener("pointermove",mv,true); document.removeEventListener("pointerup",up,true);
   tip.style.display="none";
   try{buildTL()}catch(_){} try{insp()}catch(_){} try{req()}catch(_){}
   if(acc&&acc.ok)toast(mode==="slip"?"سليب: محتوى الكليب اتزحزح جوه مصدره":"سلايد: الكليب وجيرانه اتحركوا");
  };
  document.addEventListener("pointermove",mv,true); document.addEventListener("pointerup",up,true);
 }
 document.addEventListener("pointerdown",startDrag,true);
 window.EDIT3=EDIT3;
})();
;
/* ==== edit4.js ==== */
/* edit4.js — علامات على التايم لاين (markers). كود أصلي بتاعنا.
   إضافة عند المؤشر، ظاهرة على المسطرة، دوس عليها تروحلها، كليك يمين تعدّل/تحذف، وبتتحفظ مع المشروع. */
(function(){
 S.marks=S.marks||[];
 const EDIT4={};
 const COL=["#ffd166","#6c8cff","#4ade80","#f472b6","#22d3ee","#fb923c"];
 const FLAG='<svg viewBox="0 0 24 24" width="12" height="12" fill="currentColor"><path d="M6 2.5a1 1 0 0 1 2 0V4h7.2a1.4 1.4 0 0 1 1.1 2.2L14.4 9l1.9 2.8A1.4 1.4 0 0 1 15.2 14H8v7a1 1 0 0 1-2 0Z"/></svg>';
 function ensure(){
  let L=document.getElementById("mkLayer");
  if(L)return L;
  const inner=document.getElementById("inner"); if(!inner)return null;
  L=document.createElement("div"); L.id="mkLayer";
  L.style.cssText="position:absolute;left:0;top:0;bottom:0;right:0;pointer-events:none;z-index:6";
  inner.appendChild(L); return L;
 }
 EDIT4.add=function(t,name){
  t=Math.max(0,+t||0);
  S.uid=(S.uid||1)||1;const mid=S.uid++;const m={id:mid,t,name:(name||"").trim()||("علامة "+(S.marks.length+1)),c:COL[S.marks.length%COL.length]};
  S.marks.push(m); S.marks.sort((a,b)=>a.t-b.t); paint(); try{S.dirty=true}catch(e){}
  return m;
 };
 EDIT4.remove=function(id){ const i=S.marks.findIndex(m=>m.id===id); if(i<0)return false; S.marks.splice(i,1); paint(); try{S.dirty=true}catch(e){} return true };
 EDIT4.rename=function(id,n){ const m=S.marks.find(x=>x.id===id); if(!m)return false; m.name=(n||"").trim()||m.name; paint(); return true };
 EDIT4.move=function(id,t){ const m=S.marks.find(x=>x.id===id); if(!m)return false; m.t=Math.max(0,+t||0); S.marks.sort((a,b)=>a.t-b.t); paint(); return true };
 function paint(){
  const L=ensure(); if(!L)return;
  const z=S.zoom||80;
  L.innerHTML="";
  for(const m of S.marks){
   const w=document.createElement("div");
   w.style.cssText="position:absolute;top:0;bottom:0;width:0;left:"+(m.t*z)+"px";
   const ln=document.createElement("div");
   ln.style.cssText="position:absolute;top:24px;bottom:0;width:0;border-left:1.5px dashed "+m.c+"99";
   const b=document.createElement("button");
   b.dataset.mk=m.id; b.title=m.name+" · "+m.t.toFixed(2)+"ث";
   const px=m.t*z;
   b.style.cssText="position:absolute;top:2px;left:"+(px<52?"2px":"-1px")+";transform:"+(px<52?"none":"translateX(-50%)")+";pointer-events:auto;display:flex;align-items:center;gap:3px;padding:2px 5px;height:20px;border-radius:6px;border:1px solid "+m.c+"aa;background:"+m.c+"22;color:"+m.c+";font:700 10px/1 Cairo,system-ui,sans-serif;cursor:pointer;white-space:nowrap";
   b.innerHTML=FLAG+"<span>"+escT(m.name)+"</span>";
   b.onclick=ev=>{ev.stopPropagation();try{seek(m.t)}catch(e){S.t=m.t};};
   b.oncontextmenu=ev=>{ev.preventDefault();ev.stopPropagation();menu(ev.clientX,ev.clientY,m)};
   w.appendChild(ln); w.appendChild(b); L.appendChild(w);
  }
 }
 function menu(x,y,m){
  let d=document.getElementById("mkMenu");
  if(d)d.remove();
  d=document.createElement("div"); d.id="mkMenu";
  d.style.cssText="position:fixed;z-index:90;background:#141a2e;border:1px solid #ffffff22;border-radius:10px;padding:4px;display:flex;flex-direction:column;gap:2px;box-shadow:0 12px 30px #000b;min-width:150px";
  const mk=(t,f)=>{const b=document.createElement("button");b.textContent=t;b.style.cssText="text-align:right;padding:7px 9px;border-radius:7px;background:none;border:0;color:#e8eefc;font:700 12px Cairo,system-ui;cursor:pointer";b.onmouseenter=()=>b.style.background="#ffffff12";b.onmouseleave=()=>b.style.background="none";b.onclick=()=>{d.remove();f()};d.appendChild(b)};
  mk("روح للعلامة",()=>{try{seek(m.t)}catch(e){S.t=m.t}});
  mk("انقلها للمؤشر",()=>{EDIT4.move(m.id,S.t);toast("العلامة اتنقلت لـ "+S.t.toFixed(2)+"ث")});
  mk("غيّر الاسم",()=>{
   d.innerHTML="";
   const inp=document.createElement("input"); inp.value=m.name; inp.type="text";
   inp.style.cssText="width:100%;box-sizing:border-box;padding:7px 9px;border-radius:7px;border:1px solid #ffffff33;background:#0d1224;color:#e8eefc;font:700 12px Cairo,system-ui;direction:rtl";
   const ok=document.createElement("button"); ok.textContent="حفظ"; ok.style.cssText="margin-top:4px;padding:7px 9px;border-radius:7px;border:0;background:#2b6cff;color:#fff;font:700 12px Cairo,system-ui;cursor:pointer";
   const done=()=>{EDIT4.rename(m.id,inp.value);d.remove();toast("اسم العلامة اتغيّر")};
   ok.onclick=done; inp.onkeydown=ev=>{if(ev.key==="Enter"){ev.preventDefault();done()}else if(ev.key==="Escape"){ev.preventDefault();d.remove()}};
   d.appendChild(inp); d.appendChild(ok); document.body.appendChild(d); setTimeout(()=>{inp.focus();inp.select()},30);
  });
  mk("حذف العلامة",()=>{EDIT4.remove(m.id);toast("العلامة اتحذفت")});
  d.style.left=Math.min(innerWidth-170,x)+"px"; d.style.top=Math.min(innerHeight-160,y)+"px";
  document.body.appendChild(d);
  setTimeout(()=>document.addEventListener("pointerdown",function h(e){if(!d.contains(e.target)){d.remove();document.removeEventListener("pointerdown",h)}},{once:false}),0);
 }
 function btn(){
  if(document.getElementById("bMark"))return;
  const bar=document.getElementById("tlbar"); if(!bar)return;
  const b=document.createElement("button"); b.id="bMark"; b.title="علامة عند المؤشر (M)";
  b.innerHTML='<svg viewBox="0 0 24 24" width="14" height="14" fill="currentColor" style="vertical-align:-2px"><path d="M6 2.5a1 1 0 0 1 2 0V4h7.2a1.4 1.4 0 0 1 1.1 2.2L14.4 9l1.9 2.8A1.4 1.4 0 0 1 15.2 14H8v7a1 1 0 0 1-2 0Z"/></svg> علامة';
  b.onclick=()=>{const m=EDIT4.add(S.t);toast("علامة «"+m.name+"» عند "+m.t.toFixed(2)+"ث")};
  const del=document.getElementById("bDel");
  if(del&&del.nextSibling)bar.insertBefore(b,del.nextSibling); else bar.appendChild(b);
 }
 document.addEventListener("keydown",e=>{
  if(e.ctrlKey||e.metaKey||e.altKey)return;
  const t=e.target; if(t&&(t.tagName==="INPUT"||t.tagName==="TEXTAREA"||t.isContentEditable))return;
  if((e.key==="m"||e.key==="M"||e.key==="م")&&!e.shiftKey){e.preventDefault();const m=EDIT4.add(S.t);toast("علامة «"+m.name+"» عند "+m.t.toFixed(2)+"ث")}
 });
 function boot(){
  btn(); paint();
  const z=document.getElementById("zoom"); if(z)z.addEventListener("input",paint);
  if(typeof buildTL==="function"&&!buildTL.__mk){const _b=buildTL;const w=function(){const r=_b.apply(this,arguments);paint();return r};w.__mk=1;try{buildTL=w;window.buildTL=w}catch(e){}}
 }
 if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",()=>setTimeout(boot,300)); else setTimeout(boot,300);
 setTimeout(boot,1400);
 window.EDIT4=EDIT4;
})();
;
/* ==== edit5.js ==== */
/* edit5.js — مجموعات كليبات + سحب متعدد. كود أصلي بتاعنا.
   1) مجموعة: بتخلي الكليبات المحددة تتحرك وتتحدد مع بعض (gid بتتحفظ مع الكليب في المشروع).
   2) سحب متعدد: سحب أي كليب متحدد بيحرك كل المحدد معاه بنفس المسافة. */
(function(){
 const EDIT5={};
 const GC=["#6c8cff","#4ade80","#f472b6","#22d3ee","#fb923c","#ffd166"];
 function gcol(gid){return GC[Math.abs(+gid||0)%GC.length]}
 EDIT5.group=function(){
  const L=(typeof mselList==="function")?mselList():(S.clips.filter(c=>c.id===S.sel));
  if(L.length<2){toast("حدد كليبين على الأقل الأول");return null}
  const gid=(S.uid=(S.uid||1)||1)+0; S.uid++;
  for(const c of L)c.gid=gid;
  try{S.dirty=true}catch(e){}; paint(); try{buildTL()}catch(e){}; toast("مجموعة من "+L.length+" كليب — بيتحركوا مع بعض");
  return gid;
 };
 EDIT5.ungroup=function(){
  const L=(typeof mselList==="function")?mselList():(S.clips.filter(c=>c.id===S.sel));
  let n=0; for(const c of L)if(c.gid!=null){c.gid=null;n++}
  try{S.dirty=true}catch(e){}; paint(); try{buildTL()}catch(e){}; if(n)toast("فك المجموعة ("+n+" كليب)"); else toast("مفيش مجموعة في المحدد");
  return n;
 };
 EDIT5.members=function(c){ return c&&c.gid!=null?S.clips.filter(x=>x.gid===c.gid):(c?[c]:[]) };
 function paint(){
  document.querySelectorAll(".clip").forEach(el=>{
   const c=S.clips.find(x=>x.id==+el.dataset.id); if(!c)return;
   if(c.gid!=null){el.style.boxShadow="inset 0 3px 0 "+gcol(c.gid);el.dataset.gid=c.gid}else if(el.dataset.gid){el.style.boxShadow="";delete el.dataset.gid}
  });
 }
 /* اختيار المجموعة كلها + سحب متعدد */
 function down(e){
  if(e.button>0||e.altKey||e.shiftKey||e.ctrlKey||e.metaKey)return;
  const el=e.target.closest?e.target.closest(".clip"):null; if(!el)return;
  const c=S.clips.find(x=>x.id==+el.dataset.id); if(!c)return;
  const tr=S.tracks.find(t=>t.id===c.track); if(tr&&tr.lock)return;
  let list=[];
  if(c.gid!=null)list=EDIT5.members(c);
  else if((S.msel||[]).includes(c.id)&&(S.msel||[]).length>1)list=S.clips.filter(x=>(S.msel||[]).includes(x.id));
  if(!list.length)return;
  if(c.gid!=null){
   S.msel=list.map(x=>x.id); S.sel=c.id;
   try{buildTL()}catch(_){}; try{insp()}catch(_){}
   el=document.querySelector('.clip[data-id="'+c.id+'"]')||el;
  }
  e.preventDefault(); e.stopPropagation();
  const x0=e.clientX,starts=new Map(list.map(x=>[x.id,x.start])); let moved=false;
  const tip=document.getElementById("ed3Tip")||(()=>{const t=document.createElement("div");t.id="ed3Tip";t.style.cssText="position:fixed;z-index:80;pointer-events:none;background:#000d;color:#fff;font:700 11px/1 Cairo,system-ui,sans-serif;padding:4px 8px;border-radius:7px;border:1px solid #6c8cff;display:none;white-space:nowrap";document.body.appendChild(t);return t})();
  const mv=ev=>{
   let d=(ev.clientX-x0)/(S.zoom||80);
   if(Math.abs(d)>0.005)moved=true;
   const minStart=Math.min(...[...starts.values()]);
   d=Math.max(d,-minStart);
   for(const c2 of list)c2.start=starts.get(c2.id)+d;
   tip.style.display="block"; tip.textContent=list.length+" كليب · "+d.toFixed(2)+"ث";
   tip.style.left=Math.min(innerWidth-130,Math.max(6,ev.clientX-30))+"px"; tip.style.top=Math.max(6,ev.clientY-46)+"px";
   try{buildTL()}catch(_){}
  };
  const up=()=>{
   document.removeEventListener("pointermove",mv,true); document.removeEventListener("pointerup",up,true);
   tip.style.display="none";
   if(moved){try{S.dirty=true}catch(_){};try{buildTL()}catch(_){};try{insp()}catch(_){};try{req()}catch(_){};toast(list.length+" كليب اتحركوا مع بعض")}
  };
  document.addEventListener("pointermove",mv,true); document.addEventListener("pointerup",up,true);
 }
 /* أزرار + قائمة الزر الأيمن */
 function btns(){
  const bar=document.getElementById("tlbar"); if(!bar||document.getElementById("bGrp"))return;
  const mk=(id,txt,title,fn)=>{const b=document.createElement("button");b.id=id;b.title=title;b.textContent=txt;b.onclick=fn;return b};
  const del=document.getElementById("bDel"); const anchor=del&&del.nextSibling?del.nextSibling:null;
  const g=mk("bGrp","مجموعة","مجموعة من المحدد (Ctrl+G)",()=>EDIT5.group());
  const u=mk("bUng","فك","فك المجموعة",()=>EDIT5.ungroup());
  if(anchor){bar.insertBefore(u,anchor);bar.insertBefore(g,anchor)}else{bar.appendChild(g);bar.appendChild(u)}
 }
 function wrapCM(){
  if(typeof showCM!=="function"||showCM.__g5)return;
  const _s=showCM; const w=function(x,y,c){
   _s.apply(this,arguments);
   try{
    const cmEl=document.getElementById("cm"); if(!cmEl||!c)return;
    const add=(t,f)=>{try{if([...cmEl.querySelectorAll("button")].some(x=>(x.textContent||"").trim()===t))return}catch(e){}
     const b=document.createElement("button");b.innerHTML='<span>'+t+'</span>';b.onclick=()=>{try{hideCM()}catch(e){};f()};cmEl.insertBefore(b,cmEl.lastElementChild?cmEl.lastElementChild.previousElementSibling:null)};
    if(c.gid!=null)add("فك المجموعة",()=>EDIT5.ungroup()); else add("اعمل مجموعة من المحدد",()=>EDIT5.group());
   }catch(e){}
  }; w.__g5=1; showCM=w; window.showCM=w;
 }
 document.addEventListener("keydown",e=>{
  if(!(e.ctrlKey||e.metaKey)||e.key.toLowerCase()!=="g")return;
  const t=e.target; if(t&&(t.tagName==="INPUT"||t.tagName==="TEXTAREA"||t.isContentEditable))return;
  e.preventDefault(); e.shiftKey?EDIT5.ungroup():EDIT5.group();
 });
 function boot(){
  btns(); paint(); wrapCM();
  if(typeof buildTL==="function"&&!buildTL.__g5){const _b=buildTL;const w=function(){const r=_b.apply(this,arguments);paint();return r};w.__g5=1;try{buildTL=w;window.buildTL=w}catch(e){}}
 }
 if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",()=>setTimeout(boot,320)); else setTimeout(boot,320);
 setTimeout(boot,1500);
 document.addEventListener("pointerdown",down,true);
 window.EDIT5=EDIT5;
})();
;
/* ==== edit6.js ==== */
/* edit6.js — محرر اختصارات حقيقي. كود أصلي بتاعنا.
   كل اختصار ليه افتراضي من كود التطبيق، وتقدر تغيّره وتتحفظ على الجهاز،
   والاختصار القديم بيتبطّل لوحده عشان مفيش تعارض. الواجهة بتظهر جوه الإعدادات > الاختصارات. */
(function(){
 if(window.KEYS)return;
 const KSTORE="goby.keys";
 const K=[];
 function add(id,label,def,run,own){K.push({id,label,def,run,own:!!own})}
 const G=n=>{try{return window[n]}catch(e){return null}};
 add("play","تشغيل / إيقاف","Space",()=>{try{S.playing?pause():play()}catch(e){}});
 add("split","قص عند المؤشر","KeyS",()=>{const f=G("split");f&&f()});
 add("trimL","قص قبل المؤشر","KeyQ",()=>{const f=G("trimTo");f&&f("l")});
 add("trimR","قص بعد المؤشر","KeyW",()=>{const f=G("trimTo");f&&f("r")});
 add("ripple","حذف وسد الفراغ","KeyR",()=>{const f=G("ripple");f&&f()});
 add("del","حذف المحدد","Delete",()=>{const f=G("delSel");f&&f()});
 add("left","إطار للخلف","ArrowLeft",()=>{const f=G("seek");f&&f(S.t-1/30)});
 add("right","إطار للأمام","ArrowRight",()=>{const f=G("seek");f&&f(S.t+1/30)});
 add("zin","تكبير التايم لاين","Equal",()=>{const f=G("setZ");f&&f(S.zoom*1.3)});
 add("zout","تصغير التايم لاين","Minus",()=>{const f=G("setZ");f&&f(S.zoom/1.3)});
 add("undo","تراجع","Ctrl+KeyZ",()=>{const f=G("undo");f&&f()});
 add("redo","إعادة","Ctrl+Shift+KeyZ",()=>{const f=G("redoStep");f&&f()});
 add("copy","نسخ الكليب","Ctrl+KeyC",()=>{const f=G("copySel");if(f)return f();const c=typeof sel==="function"?sel():null;if(c&&window.clipboard!==undefined){}});
 add("paste","لصق","Ctrl+KeyV",()=>{const f=G("pasteClip");f&&f()});
 add("dup","تكرار بعده","Ctrl+Shift+KeyD",()=>{const f=G("dup");f&&f()});
 add("dupStack","نسخة فوقه","Ctrl+KeyD",()=>{const f=G("dupStack");f&&f()});
 add("mark","علامة عند المؤشر","KeyM",()=>{if(window.EDIT4)EDIT4.add(S.t);toast("علامة عند "+S.t.toFixed(2)+"ث")});
 add("group","مجموعة من المحدد","Ctrl+KeyG",()=>{if(window.EDIT5)EDIT5.group()});
 add("ungroup","فك المجموعة","Ctrl+Shift+KeyG",()=>{if(window.EDIT5)EDIT5.ungroup()});
 add("safe","مساحات الأمان (تيك توك / ريلز)","Shift+KeyS",()=>{if(window.SAFEAREA)SAFEAREA.toggle()});
 add("freeze","فريز فريم عند المؤشر","KeyF",()=>{const f=G("FREEZE");if(f)f.freeze(null,2).then(r=>{if(r&&r.err)toast(r.err)})},true);
 add("exp","نافذة التصدير","Ctrl+KeyE",()=>{const f=G("expDialog");f&&f()},true);

 const NAME={Space:"مسافة",Delete:"Delete",Backspace:"Backspace",ArrowLeft:"←",ArrowRight:"→",ArrowUp:"↑",ArrowDown:"↓",Equal:"=",Minus:"-",Comma:",",Period:".",Slash:"/",Semicolon:"؛",Quote:"'",BracketLeft:"[",BracketRight:"]",Backslash:"\\",Enter:"Enter",Tab:"Tab",Escape:"Esc",NumpadAdd:"+ (رقمي)",NumpadSubtract:"- (رقمي)",NumpadEnter:"Enter (رقمي)"};
 function pretty(code){
  if(!code)return "—";
  return code.split("+").map(p=>{
   if(p==="Ctrl")return "Ctrl"; if(p==="Shift")return "Shift"; if(p==="Alt")return "Alt";
   if(NAME[p])return NAME[p];
   if(/^Key[A-Z]$/.test(p))return p.slice(3);
   if(/^Digit\d$/.test(p))return p.slice(5);
   if(/^F\d{1,2}$/.test(p))return p;
   return p;
  }).join(" + ");
 }
 let custom={};
 try{custom=JSON.parse(localStorage.getItem(KSTORE)||"{}")||{}}catch(e){custom={}}
 function save(){try{localStorage.setItem(KSTORE,JSON.stringify(custom))}catch(e){}}
 function eff(k){return custom[k.id]||k.def}
 function comboOf(e){
  const c=[]; if(e.ctrlKey||e.metaKey)c.push("Ctrl"); if(e.shiftKey)c.push("Shift"); if(e.altKey)c.push("Alt");
  c.push(e.code||e.key); return c.join("+");
 }
 function byCombo(cb){return K.find(k=>eff(k)===cb)||null}
 /* التقاط: بنعمل الاختصار المخصص، وبنسدّ الافتراضي القديم لو اتغيّر */
 function onKey(e){
  const t=e.target;
  if(t&&(t.tagName==="INPUT"||t.tagName==="TEXTAREA"||t.tagName==="SELECT"||t.isContentEditable))return;
  if(window.KEYS&&KEYS._capture){e.preventDefault();e.stopImmediatePropagation();KEYS._capture(comboOf(e),e);return}
  const cb=comboOf(e);
  const hit=K.find(k=>eff(k)===cb&&eff(k)!==k.def);
  if(hit){e.preventDefault();e.stopImmediatePropagation();try{hit.run()}catch(x){};return}
  const own=K.find(k=>k.own&&eff(k)===cb);
  if(own){e.preventDefault();e.stopImmediatePropagation();try{own.run()}catch(x){};return}
  const stale=K.find(k=>k.def===cb&&eff(k)!==k.def);
  if(stale){e.preventDefault();e.stopImmediatePropagation();return}
 }
 window.addEventListener("keydown",onKey,true);
 function resetAll(){custom={};save();toast("الاختصارات رجعت للافتراضي")}
 function row(k,host){
  const r=document.createElement("div");r.className="row";r.style.cssText="display:flex;align-items:center;gap:6px;margin:5px 0";
  const lab=document.createElement("span");lab.textContent=k.label;lab.style.cssText="flex:1;font-size:12px";
  const chip=document.createElement("b");chip.textContent=pretty(eff(k));chip.style.cssText="flex:0 0 auto;white-space:nowrap;font:700 11px Cairo,system-ui;padding:3px 8px;border-radius:7px;border:1px solid #ffffff2a;background:#ffffff10;color:#e8eefc;min-width:64px;text-align:center;direction:ltr";
  const ch=document.createElement("button");ch.textContent="غيّر";ch.className="sbtn";ch.style.cssText="flex:0 0 auto;display:inline-flex;align-items:center;justify-content:center;height:26px;min-width:56px;font-size:11px;padding:0 8px;white-space:nowrap";
  const rs=document.createElement("button");rs.textContent="افتراضي";rs.className="sbtn";rs.style.cssText="flex:0 0 auto;display:inline-flex;align-items:center;justify-content:center;height:26px;min-width:56px;font-size:11px;padding:0 8px;white-space:nowrap";
  ch.onclick=()=>{
   chip.textContent="دوس المفتاح..."; chip.style.borderColor="#6c8cff";
   KEYS._capture=(cb,e)=>{
    if(e.code==="Escape"&&!e.ctrlKey&&!e.shiftKey&&!e.altKey){KEYS._capture=null;chip.textContent=pretty(eff(k));chip.style.borderColor="#ffffff2a";return}
    if(["ShiftLeft","ShiftRight","ControlLeft","ControlRight","AltLeft","AltRight"].includes(e.code))return;
    const owner=K.find(o=>o!==k&&eff(o)===cb);
    if(owner){toast("الاختصار ده مستخدم عند «"+owner.label+"»");chip.textContent=pretty(eff(k));chip.style.borderColor="#ffffff2a";KEYS._capture=null;return}
    custom[k.id]=cb;save();KEYS._capture=null;chip.textContent=pretty(cb);chip.style.borderColor="#ffffff2a";toast("«"+k.label+"» بقى "+pretty(cb));
   };
  };
  rs.onclick=()=>{delete custom[k.id];save();chip.textContent=pretty(eff(k));toast("«"+k.label+"» رجع لـ "+pretty(k.def))};
  r.appendChild(lab);r.appendChild(chip);r.appendChild(ch);r.appendChild(rs);host.appendChild(r);
 }
 const KEYS={_capture:null,list:K,eff,pretty,reset:resetAll,
  renderInto:function(host){
   host.querySelectorAll(".krow").forEach(x=>x.remove());
   const wrap=document.createElement("div");wrap.className="krow";
   const p=document.createElement("p");p.textContent="دوس «غيّر» وبعدين اضغط المفتاح الجديد (Esc يلغي). الاختصار القديم بيتبطّل لوحده، واللي مش متغيّر بيفضل زي ما هو. بيتحفظ على الجهاز.";
   p.style.cssText="margin:0 0 6px;color:var(--mu);font-size:11px;line-height:1.7";wrap.appendChild(p);
   K.forEach(k=>row(k,wrap));
   const b=document.createElement("button");b.className="sbtn";b.textContent="كل الافتراضي";b.style.cssText="margin-top:8px";b.onclick=resetAll;wrap.appendChild(b);
   host.appendChild(wrap);
   return wrap;
  }
 };
 window.KEYS=KEYS;
})();
;
/* ==== edit7.js ==== */
/* edit7.js — أدوات صوت للكليب: بالانس (pan)، تطبيع (normalize)، بوابة ضجيج (noise gate)، دكّ (ducking)، واسترجاع الأصل.
   المعالجة الثقيلة بتتعمل مرة واحدة على البافر (offline) فبتظهر في المعاينة والتصدير مع بعض. كود أصلي بتاعنا. */
(function(){
 const AUDX={};
 function bufOf(c){try{if(c.type==="audio")return c.buf||null;return c.abuf||null}catch(e){return null}}
 function setBuf(c,b){ if(c.type==="audio")c.buf=b; else c.abuf=b }
 function peakOf(b){let p=0;for(let ch=0;ch<b.numberOfChannels;ch++){const d=b.getChannelData(ch);for(let i=0;i<d.length;i+=1){const v=d[i]<0?-d[i]:d[i];if(v>p)p=v}}return p}
 AUDX.pan=function(c,v){c.p.pan=Math.max(-1,Math.min(1,+v||0));try{S.dirty=true}catch(e){};return c.p.pan};
 AUDX.normalize=function(c){
  const b=bufOf(c); if(!b)return {ok:false,msg:"مفيش صوت في الكليب ده"};
  const p=peakOf(b); if(!p)return {ok:false,msg:"الكليب ساكت"};
  const target=0.891; // -1dBFS
  const g=Math.min(8,target/p);
  c.p.gain=(c.p.gain||1)*g;
  try{S.dirty=true}catch(e){}
  return {ok:true,peakDb:+(20*Math.log10(p)).toFixed(1),gainDb:+(20*Math.log10(g)).toFixed(1),gain:+g.toFixed(3)};
 };
 AUDX.gainReset=function(c){delete c.p.gain;try{S.dirty=true}catch(e){};return true};
 /* بوابة ضجيج: تحت العتبة الصوت بيتقفل، وفوقها بيفتح، مع هجوم/انفراج ناعم */
 AUDX.gate=function(c,thrDb){
  const b=bufOf(c); if(!b)return {ok:false,msg:"مفيش صوت في الكليب ده"};
  if(!c._orig){c._orig={audio:c.buf||null,media:c.abuf||null}}
  const sr=b.sampleRate,n=b.length,thr=Math.pow(10,(thrDb||-45)/20);
  const out=ac().createBuffer(b.numberOfChannels,n,sr);
  const atk=1-Math.exp(-1/(sr*0.004)),rel=1-Math.exp(-1/(sr*0.09));
  let open=0,cut=0;
  for(let ch=0;ch<b.numberOfChannels;ch++){
   const src=b.getChannelData(ch),dst=out.getChannelData(ch);
   open=0;
   for(let i=0;i<n;i++){
    const a=src[i]<0?-src[i]:src[i];
    const target=a>thr?1:0;
    const k=target>open?atk:rel;
    open+=(target-open)*k;
    if(target===0)cut++;
    dst[i]=src[i]*open;
   }
  }
  setBuf(c,out); try{S.dirty=true}catch(e){}
  return {ok:true,cutPct:+((cut/Math.max(1,n*b.numberOfChannels))*100).toFixed(1),thrDb:thrDb||-45};
 };
 /* دكّ: بيقلل صوت الموسيقى وقت الكلام (أي كليب صوتي تاني في التايم لاين) */
 AUDX.duck=function(c,amount,ramp){
  const b=bufOf(c); if(!b)return {ok:false,msg:"مفيش صوت في الكليب ده"};
  const amt=Math.max(0,Math.min(.95,+amount||0.45)),rp=Math.max(.05,+ramp||0.25);
  const others=S.clips.filter(o=>o!==c&&o.type==="audio"&&!o.p.mute&&!(o.p.vol===0));
  if(!others.length)return {ok:false,msg:"مفيش كليب صوت تاني يعمل دكّ"};
  if(!c._orig){c._orig={audio:c.buf||null,media:c.abuf||null}}
  const sr=b.sampleRate,n=b.length,sp=c.p.speed||1;
  /* نافذة الدكّ بالعينات بالنسبة لبداية الكليب */
  const wins=others.map(o=>({a:(o.start-c.start)/sp,b:(o.start+o.dur-c.start)/sp})).filter(w=>w.b>0&&w.a<c.dur/sp).map(w=>({a:Math.max(0,w.a),b:Math.min(c.dur/sp,w.b)}));
  const out=ac().createBuffer(b.numberOfChannels,n,sr),step=1/sr;
  for(let ch=0;ch<b.numberOfChannels;ch++){
   const src=b.getChannelData(ch),dst=out.getChannelData(ch);
   for(let i=0;i<n;i++){
    const t=i*step; let g=1;
    for(const w of wins){
     if(t>=w.a-rp&&t<=w.b+rp){
      const inA=t<w.a?1-(w.a-t)/rp:(t>w.b?1-(t-w.b)/rp:1);
      const k=Math.max(0,Math.min(1,inA));
      const gg=1-amt*k; if(gg<g)g=gg;
     }
    }
    dst[i]=src[i]*g;
   }
  }
  setBuf(c,out); try{S.dirty=true}catch(e){}
  return {ok:true,windows:wins.length,amount:amt};
 };
 AUDX.restore=function(c){
  if(!c._orig)return {ok:false,msg:"مفيش نسخة أصلية محفوظة"};
  if(c.type==="audio")c.buf=c._orig.audio||c.buf; else c.abuf=c._orig.media||c.abuf;
  c._orig=null; try{S.dirty=true}catch(e){}
  return {ok:true};
 };
 /* ---------- واجهة ---------- */
 function panel(c){
  let d=document.getElementById("audx");
  if(d)d.remove();
  d=document.createElement("div"); d.id="audx";
  d.style.cssText="position:fixed;inset:auto 8px 8px 8px;z-index:120;background:#121a2e;border:1px solid #ffffff26;border-radius:14px;padding:10px;direction:rtl;color:#e8eefc;font:700 12px Cairo,system-ui;box-shadow:0 -10px 40px #000b;max-height:70vh;overflow:auto";
  const row=(html)=>{const r=document.createElement("div");r.style.cssText="display:flex;align-items:center;gap:8px;margin:7px 0";r.innerHTML=html;d.appendChild(r);return r};
  const h=document.createElement("div");h.style.cssText="display:flex;align-items:center;gap:8px;margin-bottom:6px";
  h.innerHTML='<b style="flex:1">أدوات صوت — '+escT(c.name||"كليب")+'</b>';
  const x=document.createElement("button");x.textContent="✕";x.style.cssText="width:26px;height:26px;border-radius:8px;border:1px solid #ffffff2a;background:#0006;color:#cfd6ff";x.onclick=()=>d.remove();
  h.appendChild(x);d.appendChild(h);
  const st=document.createElement("div");st.style.cssText="color:#8fa0c8;font-size:11px;line-height:1.7;margin-bottom:4px";d.appendChild(st);
  const msg=t=>{st.textContent=t};
  const btn=(t,fn)=>{const b=document.createElement("button");b.textContent=t;b.style.cssText="flex:1;padding:7px 8px;border-radius:9px;border:1px solid #ffffff22;background:#1b2440;color:#e8eefc;font:700 12px Cairo,system-ui";b.onclick=()=>{try{fn()}catch(e){msg("خطأ: "+e.message)}};return b};
  /* بالانس */
  const pr=row('<span style="flex:0 0 74px">بالانس</span>');
  const pin=document.createElement("input");pin.type="range";pin.min="-1";pin.max="1";pin.step="0.05";pin.value=c.p.pan||0;pin.style.flex="1";
  const pv=document.createElement("b");pv.textContent=Math.round((c.p.pan||0)*100)+"%";pv.style.cssText="min-width:44px;text-align:center;direction:ltr";
  pin.oninput=()=>{AUDX.pan(c,+pin.value);pv.textContent=Math.round(c.p.pan*100)+"%";try{startAudio()}catch(e){}};
  pr.appendChild(pin);pr.appendChild(pv);
  /* تطبيع */
  const r2=row('<span style="flex:0 0 74px">تطبيع</span>');
  r2.appendChild(btn("طبّع الصوت",()=>{const r=AUDX.normalize(c);msg(r.ok?("القمة كانت "+r.peakDb+"dB → زوّدنا "+r.gainDb+"dB (الهدف -1dB)"):r.msg)}));
  r2.appendChild(btn("رجّع المستوى",()=>{AUDX.gainReset(c);msg("المستوى رجع زي ما كان")}));
  /* بوابة */
  const r3=row('<span style="flex:0 0 74px">بوابة ضجيج</span>');
  const gi=document.createElement("input");gi.type="range";gi.min="-70";gi.max="-20";gi.step="1";gi.value=-45;gi.style.flex="1";
  const gv=document.createElement("b");gv.textContent="-45dB";gv.style.cssText="min-width:52px;text-align:center;direction:ltr";
  gi.oninput=()=>gv.textContent=gi.value+"dB";
  r3.appendChild(gi);r3.appendChild(gv);r3.appendChild(btn("طبّق",()=>{const r=AUDX.gate(c,+gi.value);msg(r.ok?("البوابة قفلت "+r.cutPct+"% من العينات تحت "+r.thrDb+"dB"):r.msg);try{startAudio()}catch(e){}}));
  /* دكّ */
  const r4=row('<span style="flex:0 0 74px">دكّ</span>');
  const di=document.createElement("input");di.type="range";di.min="0";di.max="0.9";di.step="0.05";di.value=0.45;di.style.flex="1";
  const dv=document.createElement("b");dv.textContent="45%";dv.style.cssText="min-width:44px;text-align:center;direction:ltr";
  di.oninput=()=>dv.textContent=Math.round(di.value*100)+"%";
  r4.appendChild(di);r4.appendChild(dv);r4.appendChild(btn("دُكّ تحت الكلام",()=>{const r=AUDX.duck(c,+di.value);msg(r.ok?("اتعمل دكّ "+Math.round(r.amount*100)+"% على "+r.windows+" فترة كلام"):r.msg);try{startAudio()}catch(e){}}));
  /* أوتوميشن */
  const r6=row('<span style="flex:0 0 74px">أوتوميشن</span>');
  const cw=document.createElement("canvas");cw.width=300;cw.height=64;cw.style.cssText="flex:1;background:#0c1224;border:1px solid #ffffff1f;border-radius:8px;touch-action:none;direction:ltr";
  r6.appendChild(cw);
  const drawAuto=()=>{
   const g=cw.getContext("2d");g.clearRect(0,0,cw.width,cw.height);
   g.strokeStyle="#ffffff18";g.beginPath();g.moveTo(0,cw.height/2);g.lineTo(cw.width,cw.height/2);g.stroke();
   const A=c.p.autos||[],n=Math.max(1,A.length-1);
   g.strokeStyle="#6c8cff";g.lineWidth=2;g.beginPath();
   const px=t=>t/Math.max(.01,c.dur)*cw.width, py=v=>cw.height-6-v*(cw.height-12);
   g.moveTo(0,py(window.autoG(c,0)));
   for(let i=0;i<=40;i++){const t=c.dur*i/40;g.lineTo(px(t),py(window.autoG(c,t)))}
   g.stroke();
   A.forEach(p=>{g.fillStyle="#ffd166";g.beginPath();g.arc(px(p.t),py(p.v),4,0,7);g.fill()});
  };
  const hit=(x,y)=>{const A=c.p.autos||[];for(const p of A){const px=p.t/Math.max(.01,c.dur)*cw.width,py=cw.height-6-p.v*(cw.height-12);if(Math.hypot(px-x,py-y)<12)return p}return null};
  let drag=null;
  const pos=e=>{const r=cw.getBoundingClientRect();return {x:(e.clientX-r.left)*(cw.width/r.width),y:(e.clientY-r.top)*(cw.height/r.height)}};
  cw.addEventListener("pointerdown",e=>{
   const p=pos(e),h=hit(p.x,p.y);
   if(e.button===2||(h&&e.shiftKey)){if(h){c.p.autos=c.p.autos.filter(q=>q!==h);try{S.dirty=true}catch(_){};drawAuto();msg("نقطة اتشالت")}return}
   if(h){drag=h}
   else{const t=Math.max(0,Math.min(c.dur,p.x/cw.width*c.dur)),v=Math.max(0,Math.min(1,1-(p.y-6)/(cw.height-12)));drag=AUDX.autoAdd(c,t,v)}
   try{cw.setPointerCapture(e.pointerId)}catch(_){};drawAuto();
  });
  cw.addEventListener("pointermove",e=>{
   if(!drag)return; const p=pos(e);
   drag.t=Math.max(0,Math.min(c.dur,p.x/cw.width*c.dur));
   drag.v=Math.max(0,Math.min(1,1-(p.y-6)/(cw.height-12)));
   (c.p.autos||[]).sort((a,b)=>a.t-b.t); drawAuto();
  });
  cw.addEventListener("pointerup",()=>{if(drag){drag=null;try{S.dirty=true}catch(e){};try{startAudio()}catch(e){};msg("أوتوميشن: "+((c.p.autos||[]).length)+" نقطة")}});
  cw.addEventListener("contextmenu",e=>e.preventDefault());
  const ra=row(""); ra.appendChild(btn("امسح الأوتوميشن",()=>{AUDX.autoClear(c);drawAuto();msg("الأوتوميشن اتمسح")}));
  drawAuto();
  /* استرجاع */
  const r5=row("");
  r5.appendChild(btn("استرجاع الصوت الأصلي",()=>{const r=AUDX.restore(c);msg(r.ok?"الصوت رجع للأصل":"مفيش نسخة أصلية محفوظة");try{startAudio()}catch(e){}}));
  r5.appendChild(btn("قفل",()=>d.remove()));
  document.body.appendChild(d);
  return d;
 }

 /* ---------- أوتوميشن مستوى الصوت (keyframes) ---------- */
 window.autoG=function(c,t){
  const A=c&&c.p&&c.p.autos;
  if(!A||!A.length)return 1;
  if(t<=A[0].t)return A[0].v;
  if(t>=A[A.length-1].t)return A[A.length-1].v;
  for(let i=0;i<A.length-1;i++){
   if(t>=A[i].t&&t<=A[i+1].t){const d=A[i+1].t-A[i].t;if(d<=0)return A[i+1].v;const k=(t-A[i].t)/d;return A[i].v+(A[i+1].v-A[i].v)*k}
  }
  return 1;
 };
 AUDX.autoAdd=function(c,t,v){
  c.p.autos=c.p.autos||[];
  const q={t:Math.max(0,Math.min(c.dur,+t||0)),v:Math.max(0,Math.min(1,v==null?1:+v))};
  c.p.autos.push(q); c.p.autos.sort((a,b)=>a.t-b.t); try{S.dirty=true}catch(e){}; return q;
 };
 AUDX.autoClear=function(c){c.p.autos=[];try{S.dirty=true}catch(e){};return true};
 AUDX.autoAt=function(c,t){return window.autoG(c,t)};

 AUDX.panel=panel;
 /* زر في قائمة الزر الأيمن */
 function wrapCM(){
  if(typeof showCM!=="function"||showCM.__a7)return;
  const _s=showCM;const w=function(x,y,c){
   _s.apply(this,arguments);
   try{
    if(!c||(c.type!=="audio"&&c.type!=="media"))return;
    const el=document.getElementById("cm"); if(!el)return;
    const b=document.createElement("button");
    b.innerHTML='<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"><path d="M4 12v3M8 8v9M12 5v14M16 9v7M20 11v3"/></svg><span>أدوات صوت</span>';
    b.onclick=()=>{try{hideCM()}catch(e){};panel(c)};
    el.insertBefore(b,el.lastElementChild?el.lastElementChild.previousElementSibling:null);
   }catch(e){}
  };w.__a7=1;showCM=w;window.showCM=w;
 }
 function boot(){wrapCM()}
 if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",()=>setTimeout(boot,340)); else setTimeout(boot,340);
 setTimeout(boot,1600);
 window.AUDX=AUDX;
})();
;
/* ==== edit8.js ==== */
/* edit8.js — بروفايلات تصدير جاهزة (يوتيوب، ريلز/شورتس، مربع، واتساب، مسودة، صوت فقط) + بروفايل مخصص بيتحفظ.
   البروفايل بيظبط مقاس المشروع + نوع الملف + نسبة الفريمات قبل التصدير. كود أصلي بتاعنا. */
(function(){
 const PK="goby.exprof";
 const P=[
  {id:"yt1080",n:"يوتيوب 1080p",w:1920,h:1080,k:"mp4",mul:"100"},
  {id:"yt4k",n:"يوتيوب 4K",w:3840,h:2160,k:"mp4",mul:"50"},
  {id:"reels",n:"ريلز / شورتس",w:1080,h:1920,k:"mp4",mul:"100"},
  {id:"square",n:"إنستجرام مربع",w:1080,h:1080,k:"mp4",mul:"100"},
  {id:"wa",n:"واتساب",w:720,h:1280,k:"mp4",mul:"75"},
  {id:"draft",n:"مسودة سريعة",w:854,h:480,k:"mp4",mul:"50"},
  {id:"camtasia",n:"مشروع كمتازيا",w:null,h:null,k:"mp4",mul:"100",vc:"avc"},
  {id:"tsclayers",n:"مشروع كمتازيا بطبقات",w:null,h:null,k:"mp4",mul:"100",vc:"avc"},
  {id:"audio",n:"صوت فقط",w:null,h:null,k:"wav",mul:"100"}
 ];
 let custom=null;
 try{custom=JSON.parse(localStorage.getItem(PK)||"null")}catch(e){custom=null}
 if(custom&&custom.id==="custom")P.push(custom);
 function apply(p){
  const el=document.getElementById("expDlg"); if(!el)return false;
  /* البروفايل اللي المستخدم دُس عليه لازم يكسب على إعدادات التصدير المحفوظة (ui16)
     اللي كانت بتتطبق بعد 700 مللي من فتح النافذة وبتكتب فوق «نسبة الفريمات». */
  try{window.__exProfPicked=Date.now()}catch(e){}
  if(p.w&&p.h){ S.w=p.w; S.h=p.h; try{sizeCanvas()}catch(e){} }
  const k=el.querySelector("#exKind"); if(k){k.value=p.k;const seg=el.querySelector("#segKind");if(seg)seg.querySelectorAll("button").forEach(b=>b.classList.toggle("on",b.dataset.v===p.k))}
  const m=el.querySelector("#exMul"); if(m){m.value=p.mul;const seg2=el.querySelector("#segMul");if(seg2)seg2.querySelectorAll("button").forEach(b=>b.classList.toggle("on",b.dataset.v===p.mul))}
  if(p.vc){const vs=el.querySelector("#exVC");if(vs){vs.value=p.vc;const sg=el.querySelector("#segVC");if(sg)sg.querySelectorAll("button").forEach(b=>b.classList.toggle("on",b.dataset.v===p.vc));try{vs.dispatchEvent(new Event("change"))}catch(e){}}}
  try{k.dispatchEvent(new Event("change"))}catch(e){}
  try{localStorage.setItem(PK,JSON.stringify(p))}catch(e){}
  try{buildTL();req()}catch(e){}
  try{const extra=(p.id==="camtasia")?" · هيطلع zip مشروع كمتازيا":((p.id==="tsclayers")?" · هيطلع zip بطبقات: نصوص قابلة للتعديل":"");toast("بروفايل: "+p.n+" — "+((p.w&&p.h)?(p.w+"×"+p.h):"من غير تغيير مقاس")+" · "+p.k.toUpperCase()+extra)}catch(e){}
  return true;
 }
 function chips(el){
  if(el.querySelector("#exProf"))return;
  const box=document.createElement("div"); box.id="exProf";
  box.style.cssText="margin:2px 0 10px";
  const lab=document.createElement("label"); lab.className="ds-lab"; lab.textContent="بروفايل تصدير جاهز"; box.appendChild(lab);
  const row=document.createElement("div"); row.style.cssText="display:flex;gap:6px;flex-wrap:wrap"; box.appendChild(row);
  let last=null; try{last=JSON.parse(localStorage.getItem(PK)||"null")}catch(e){}
  P.forEach(p=>{
   const b=document.createElement("button"); b.type="button"; b.textContent=p.n; b.dataset.p=p.id;
   b.style.cssText="padding:5px 9px;border-radius:9px;border:1px solid "+(last&&last.id===p.id?"#6c8cff":"#ffffff26")+";background:"+(last&&last.id===p.id?"#1b2a55":"#0e1424")+";color:#dbe3ff;font:700 11px Cairo,system-ui;cursor:pointer";
   b.onclick=()=>{apply(p);row.querySelectorAll("button").forEach(x=>{const on=x===b;x.style.borderColor=on?"#6c8cff":"#ffffff26";x.style.background=on?"#1b2a55":"#0e1424"})};
   if(p.id==="camtasia"){b.style.boxShadow="0 0 0 1px #a06cff88";b.style.color="#e6dcff"}
   row.appendChild(b);
  });
  const sv=document.createElement("button"); sv.type="button"; sv.textContent="احفظ الحالي كبروفايلي";
  sv.style.cssText="padding:5px 9px;border-radius:9px;border:1px dashed #ffffff33;background:none;color:#9fb0d8;font:700 11px Cairo,system-ui;cursor:pointer";
  sv.onclick=()=>{
   const k=el.querySelector("#exKind"),m=el.querySelector("#exMul");
   const p={id:"custom",n:"بروفايلي",w:S.w,h:S.h,k:k?k.value:"mp4",mul:m?m.value:"100"};
   const i=P.findIndex(x=>x.id==="custom"); if(i>=0)P[i]=p; else P.push(p);
   custom=p; try{localStorage.setItem(PK,JSON.stringify(p))}catch(e){}
   box.remove(); chips(el); toast("اتحفظ بروفايلك: "+S.w+"×"+S.h+" · "+p.k.toUpperCase());
  };
  row.appendChild(sv);
  const head=el.querySelector(".ds-card"); const first=head?head.querySelector(".ds-lab"):null;
  if(first&&first.parentNode===head)head.insertBefore(box,first); else el.appendChild(box);
 }
 function wrap(){
  if(typeof expDialog!=="function"||expDialog.__p8)return;
  const _e=expDialog; const w=function(){
   const r=_e.apply(this,arguments);
   const put=()=>{try{const el=document.getElementById("expDlg"); if(el&&!el.classList.contains("hide"))chips(el)}catch(e){}};
   put();setTimeout(put,120);setTimeout(put,450);
   return r;
  }; w.__p8=1; expDialog=w; window.expDialog=w;
 }
 if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",()=>setTimeout(wrap,400)); else setTimeout(wrap,400);
 setTimeout(wrap,1700);
 window.EXPROF={list:P,apply:apply};
})();
;
/* ==== draw.js ==== */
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
;
/* ==== edit9.js ==== */
/* edit9.js — مخزن الأصول: احفظ شكل أي كليب (فلتر + تأثيرات + انتقالات + بارامترات) كأصل باسم وفئة،
   ورجّعه على أي كليب تاني أو أضفه كليب جديد، مع تصدير واستيراد المخزن كملف JSON. كود أصلي بتاعنا. */
(function(){
 if(window.ASSET)return;
 const KEY="goby.assets";
 function load(){try{return JSON.parse(localStorage.getItem(KEY)||"[]")||[]}catch(e){return[]}}
 function save(){try{localStorage.setItem(KEY,JSON.stringify(list))}catch(e){}}
 let list=load();
 function uid(){return "a"+Date.now().toString(36)+Math.floor(Math.random()*999).toString(36)}
 const STYLE_KEYS=["filt","trIn","trOut","trD"];
 const P_KEYS=["c1","c2","col","size","font","sw","stroke","op","sh","bl","bm","den","sp","pal","fit","sc","x","y","r","rx","ry","w","h","efx","anim","cm","soft","kf"];
 function styleOf(c){
  const out={type:c.type,kind:c.kind,gen:c.gen,style:{},p:{}};
  STYLE_KEYS.forEach(k=>{if(c[k]!==undefined)out.style[k]=c[k]});
  P_KEYS.forEach(k=>{if(c.p&&c.p[k]!==undefined)out.p[k]=JSON.parse(JSON.stringify(c.p[k]))});
  if(c.type==="text")out.text=c.text||"";
  return out;
 }
 function starter(){
  const S1={id:uid(),name:"سينمائي دافي",cat:"ستايلات",kind:"style",data:{type:"media",style:{filt:"cine",trIn:"fade",trOut:"fade",trD:.6},p:{efx:{glow:{on:true}}}}};
  const S2={id:uid(),name:"نظيف حيوي",cat:"ستايلات",kind:"style",data:{type:"media",style:{filt:"none",trIn:"fade",trD:.4},p:{}}};
  const S3={id:uid(),name:"أبيض وأسود سينمائي",cat:"ستايلات",kind:"style",data:{type:"media",style:{filt:"noir",trD:.5},p:{}}};
  const S4={id:uid(),name:"حلم بنفسجي",cat:"ستايلات",kind:"style",data:{type:"media",style:{filt:"dream"},p:{efx:{blur:{on:true}}}}};
  const S5={id:uid(),name:"أصل نص أبيض",cat:"نصوص",kind:"style",data:{type:"text",text:"نص جديد",style:{},p:{col:"#ffffff",size:90,sh:8,sw:0}}};
  const S6={id:uid(),name:"أصل نص أصفر بحد",cat:"نصوص",kind:"style",data:{type:"text",text:"نص جديد",style:{},p:{col:"#ffd166",size:96,stroke:"#000000",sw:.12,sh:6}}};
  list=list.concat([S1,S2,S3,S4,S5,S6]); save();
 }
 if(!list.length)starter();
 const ASSET={
  get list(){return list},
  save:function(c,name,cat){
   if(!c)return null;
   const a={id:uid(),name:(name||"").trim()||("أصل "+(list.length+1)),cat:cat||"أصولي",kind:"style",data:styleOf(c)};
   list.push(a);save();try{toast("اتحفظ الأصل: "+a.name)}catch(e){}
   return a;
  },
  applyStyle:function(c,a){
   if(!c||!a||!a.data)return false;
   const d=a.data;
   if(d.style)for(const k in d.style)c[k]=d.style[k];
   if(d.p)c.p=Object.assign({},c.p||{},JSON.parse(JSON.stringify(d.p)));
   if(d.text&&c.type==="text")c.text=d.text;
   try{S.dirty=true}catch(e){}
   try{insp();req();buildTL()}catch(e){}
   return true;
  },
  addAt:function(a){
   if(!a||!a.data)return null;
   const d=a.data;
   const base={type:d.type||"shape",kind:d.kind,gen:d.gen,start:S.t,dur:S.defDur||5,p:JSON.parse(JSON.stringify(d.p||{}))};
   if(d.type==="text")base.text=d.text||"نص جديد",base.track="text";
   else if(d.type==="code")base.track="v2",base.name=(a.name||"رسم");
   else if(d.type==="shape")base.kind=d.kind||"circle",base.track="v2";
   else if(d.type==="bg")base.kind=d.kind||"grad",base.track="bg";
   else base.type="shape",base.kind="rect",base.track="v2";
   if(d.style)for(const k in d.style)base[k]=d.style[k];
   const c=addClip(base,true);
   try{req();buildTL();insp()}catch(e){}
   try{toast("اتضاف من المخزن: "+a.name)}catch(e){}
   return c;
  },
  remove:function(id){const i=list.findIndex(x=>x.id===id);if(i<0)return false;list.splice(i,1);save();return true},
  exportJSON:function(){return JSON.stringify({v:1,assets:list},null,1)},
  importJSON:function(txt){
   try{const j=JSON.parse(txt);const arr=Array.isArray(j)?j:(j.assets||[]);let n=0,skip=0;
    const have=new Set(list.map(a=>a.id));
    arr.forEach(a=>{if(!a||!a.data)return;if(a.id&&have.has(a.id)){skip++;return}a.id=a.id||uid();have.add(a.id);list.push(a);n++});save();window.__astSkipped=skip;return n}catch(e){return -1}
  }
 };
 window.ASSET=ASSET;
 /* ---------- الواجهة ---------- */
 function panel(){
  let d=document.getElementById("astGal"); if(d){d.remove();return}
  d=document.createElement("div");d.id="astGal";
  d.style.cssText="position:fixed;inset:0;z-index:210;background:#080c16f5;direction:rtl;color:#e8eefc;font:700 12px Cairo,system-ui;display:flex;flex-direction:column";
  const hd=document.createElement("div");hd.style.cssText="display:flex;align-items:center;gap:8px;padding:10px 12px;border-bottom:1px solid #ffffff1c";
  hd.innerHTML='<b style="flex:1;font-size:14px">مخزن الأصول</b>';
  const x=document.createElement("button");x.textContent="✕";x.style.cssText="width:28px;height:28px;border-radius:9px;border:1px solid #ffffff2a;background:#0006;color:#cfd6ff";x.onclick=()=>d.remove();hd.appendChild(x);d.appendChild(hd);
  const bar=document.createElement("div");bar.style.cssText="display:flex;gap:6px;padding:8px 12px;flex-wrap:wrap;align-items:center";
  const search=document.createElement("input");search.placeholder="بحث في الأصول…";search.style.cssText="flex:1;min-width:110px;padding:6px 9px;border-radius:9px;border:1px solid #ffffff26;background:#0d1224;color:#e8eefc;font:700 12px Cairo,system-ui";
  bar.appendChild(search);
  const btn=(t,fn,st)=>{const b=document.createElement("button");b.textContent=t;b.style.cssText="padding:5px 9px;border-radius:9px;border:1px solid #ffffff26;background:#0e1424;color:#dbe3ff;font:700 11px Cairo,system-ui;cursor:pointer;"+(st||"");b.onclick=fn;return b};
  bar.appendChild(btn("احفظ المحدد",()=>{
   const c=(typeof sel==="function")?sel():null;
   if(!c)return toast("حدد كليب الأول");
   const n=prompt("اسم الأصل",c.name||"أصل جديد"); if(n==null)return;
   ASSET.save(c,n,"أصولي"); render();
  }));
  bar.appendChild(btn("تصدير المخزن",()=>{
   const u=URL.createObjectURL(new Blob([ASSET.exportJSON()],{type:"application/json"})),a=document.createElement("a");a.href=u;a.download="goby-assets.json";a.click();setTimeout(()=>URL.revokeObjectURL(u),2000);
  }));
  bar.appendChild(btn("استيراد",()=>{
   const i=document.createElement("input");i.type="file";i.accept=".json,application/json";
   i.onchange=async()=>{if(!i.files[0])return;const n=ASSET.importJSON(await i.files[0].text());toast(n>0?("اتضاف "+n+" أصل"):"الملف مش مفهوم");render()};
   i.click();
  }));
  d.appendChild(bar);
  const listEl=document.createElement("div");listEl.style.cssText="flex:1;overflow:auto;padding:4px 12px 16px;display:flex;flex-direction:column;gap:8px";d.appendChild(listEl);
  function render(){
   listEl.innerHTML="";
   const q=search.value.trim();
   const items=list.filter(a=>!q||a.name.includes(q)||(a.cat||"").includes(q));
   if(!items.length){const e=document.createElement("div");e.textContent="المخزن فاضي — حدد كليب واضغط «احفظ المحدد»";e.style.cssText="color:#8fa0c8;padding:12px";listEl.appendChild(e)}
   items.forEach(a=>{
    const row=document.createElement("div");row.style.cssText="display:flex;align-items:center;gap:8px;background:#0f1626;border:1px solid #ffffff1c;border-radius:11px;padding:8px";
    const info=document.createElement("div");info.style.cssText="flex:1;min-width:0";
    info.innerHTML='<div style="font-size:12px">'+a.name+'</div><div style="color:#8fa0c8;font-size:10px">'+(a.cat||"—")+' · '+(a.data&&a.data.type||"?")+'</div>';
    const b1=btn("أضف",()=>ASSET.addAt(a));
    const b2=btn("طبّق على المحدد",()=>{const c=(typeof sel==="function")?sel():null;if(!c)return toast("حدد كليب الأول");ASSET.applyStyle(c,a);toast("اتطبق على: "+(c.name||c.type))});
    const b3=btn("حذف",()=>{ASSET.remove(a.id);render()},"border-color:#ff6b6b55;color:#ff9d9d");
    row.appendChild(info);row.appendChild(b1);row.appendChild(b2);row.appendChild(b3);
    listEl.appendChild(row);
   });
  }
  search.oninput=render;
  document.body.appendChild(d);render();
  return d;
 }
 window.ASSETSHOW=panel;
 function boot(){
  if(document.getElementById("bAst"))return;
  const bar=document.getElementById("tlbar");if(!bar)return;
  const b=document.createElement("button");b.id="bAst";b.title="مخزن الأصول";
  b.innerHTML='<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" style="vertical-align:-2px"><path d="M3 8l9-5 9 5v8l-9 5-9-5z"/><path d="M3 8l9 5 9-5"/></svg> أصول';
  b.onclick=panel;
  const del=document.getElementById("bDel");
  if(del&&del.nextSibling)bar.insertBefore(b,del.nextSibling);else bar.appendChild(b);
 }
 if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",()=>setTimeout(boot,380));else setTimeout(boot,380);
 setTimeout(boot,1700);
})();
;
/* ==== viz.js ==== */
/* viz.js — فيجوالايزرز صوتية: 6 أنماط بتترسم من بيانات الصوت الفعلية اللي تحت المؤشر.
   الباندات بتتحسب بـ Goertzel على نافذة من بافر الكليب الصوتي، فالمعاينة والتصدير بيستخدموا نفس الحساب. */
(function(){
 if(!window.DRAW)return;
 const N=32;
 function goertzel(d,off,len,freq,sr){
  const k=2*Math.cos(2*Math.PI*freq/sr);let s0=0,s1=0,s2=0;
  for(let i=0;i<len;i++){s0=d[off+i]+k*s1-s2;s2=s1;s1=s0}
  return Math.sqrt(s1*s1+s2*s2-k*s1*s2)/len;
 }
 function bandsAt(absT){
  const out=new Float32Array(N);
  try{
   for(const c of S.clips){
    if(c.type!=="audio"||c.p.mute)continue;
    if(absT<c.start||absT>c.start+c.dur)continue;
    const b=(typeof bufferOf==="function")?bufferOf(c):null; if(!b)continue;
    const sr=b.sampleRate,sp=c.p.speed||1;
    const pos=Math.floor(((absT-c.start)*sp+(c.p.in||0))*sr);
    const d=b.getChannelData(0),len=Math.min(1024,Math.max(64,d.length-pos));
    if(len<=64)continue;
    for(let i=0;i<N;i++){
     const f=60*Math.pow(2,i/ (N-1) * 5.6); // 60Hz → ~3kHz
     const v=goertzel(d,pos,len,f,sr);
     out[i]=Math.max(out[i],Math.min(1,v*7));
    }
   }
  }catch(e){}
  return out;
 }
 const TAU=Math.PI*2;
 function abs(c,lt){return (c&&c.start!=null?c.start:0)+lt}
 DRAW.register("viz_bars","فيجوالايزر: أشرطة","viz",(x,w,h,t,P,c)=>{
  const B=bandsAt(abs(c,t)),n=N,bw=w/n*.62,gap=w/n;
  for(let i=0;i<n;i++){
   const v=B[i],bh=Math.max(h*.012,v*h*.6);
   x.globalAlpha=.85;x.fillStyle=i%2?P.c1:P.c2;
   x.fillRect(i*gap+w*.01,h*.85-bh,bw,bh);
  }
  x.globalAlpha=1;
 },{c1:"#6c8cff",c2:"#22d3ee"});
 DRAW.register("viz_radial","فيجوالايزر: دائرة","viz",(x,w,h,t,P,c)=>{
  const B=bandsAt(abs(c,t)),cx=w*.5,cy=h*.5,R=Math.min(w,h)*.18;
  for(let i=0;i<N;i++){
   const a=i/N*TAU-Math.PI/2,v=B[i],rr=R+Math.max(2,v*Math.min(w,h)*.32);
   x.strokeStyle=i%2?P.c1:P.c2;x.lineWidth=Math.max(2,Math.min(w,h)*.008);x.globalAlpha=.85;
   x.beginPath();x.moveTo(cx+Math.cos(a)*R,cy+Math.sin(a)*R);x.lineTo(cx+Math.cos(a)*rr,cy+Math.sin(a)*rr);x.stroke();
  }
  x.globalAlpha=.25;x.beginPath();x.arc(cx,cy,R,0,TAU);x.stroke();x.globalAlpha=1;
 },{c1:"#ff4d8d",c2:"#ffd166"});
 DRAW.register("viz_wave","فيجوالايزر: موجة","viz",(x,w,h,t,P,c)=>{
  const B=bandsAt(abs(c,t));
  x.strokeStyle=P.c1;x.lineWidth=Math.max(2,w*.003);x.globalAlpha=.9;x.beginPath();
  for(let i=0;i<=120;i++){
   const f=i/120,bi=Math.floor(f*(N-1)),v=B[bi];
   const px=f*w,py=h*.5+Math.sin(f*TAU*3+t*2)*v*h*.32;
   i?x.lineTo(px,py):x.moveTo(px,py);
  }
  x.stroke();x.globalAlpha=1;
 },{c1:"#4ade80"});
 DRAW.register("viz_particles","فيجوالايزر: جزيئات","viz",(x,w,h,t,P,c)=>{
  const B=bandsAt(abs(c,t));let sum=0;for(let i=0;i<N;i++)sum+=B[i];
  const energy=sum/N,n=Math.round(20+energy*120);
  const r=(function(s){let x2=s|0||1;return()=>{x2^=x2<<13;x2^=x2>>>17;x2^=x2<<5;return((x2>>>0)%10000)/10000}})(Math.floor(t*8)+3);
  for(let i=0;i<n;i++){
   const px=r()*w,py=r()*h,rr=Math.min(w,h)*(.004+r()*.014)*(1+energy*2);
   x.globalAlpha=.5;x.fillStyle=i%2?P.c1:P.c2;x.beginPath();x.arc(px,py,rr,0,TAU);x.fill();
  }
  x.globalAlpha=1;
 },{c1:"#6c8cff",c2:"#ff4d8d"});
 DRAW.register("viz_rings","فيجوالايزر: حلقات","viz",(x,w,h,t,P,c)=>{
  const B=bandsAt(abs(c,t)),cx=w*.5,cy=h*.5;
  for(let k=0;k<4;k++){
   const v=B[Math.floor(k*(N-1)/3)],rr=Math.min(w,h)*(.10+k*.06)+v*Math.min(w,h)*.18;
   x.globalAlpha=.55-v*.2;x.strokeStyle=k%2?P.c1:P.c2;x.lineWidth=Math.max(1.5,Math.min(w,h)*.006);
   x.beginPath();x.arc(cx,cy,rr,0,TAU);x.stroke();
  }
  x.globalAlpha=1;
 },{c1:"#22d3ee",c2:"#a78bfa"});
 DRAW.register("viz_blocks","فيجوالايزر: بلوكات","viz",(x,w,h,t,P,c)=>{
  const B=bandsAt(abs(c,t)),cols=8,rows=6,cw=w/cols,ch=h/rows;
  for(let j=0;j<rows;j++)for(let i=0;i<cols;i++){
   const bi=Math.floor(i/cols*N),v=B[bi];
   if(v<.06)continue;
   x.globalAlpha=Math.min(.9,v*1.3);x.fillStyle=(i+j)%2?P.c1:P.c2;
   x.fillRect(i*cw+cw*.08,j*ch+ch*.08,cw*.84,ch*.84);
  }
  x.globalAlpha=1;
 },{c1:"#fb923c",c2:"#f472b6"});
 window.VIZ={bandsAt};
})();
;
/* ==== edit10.js ==== */
/* edit10.js — تصدير تسلسل صور PNG/JPEG في ملف ZIP واحد.
   ZIP بيتكتب بالكود (بدون مكتبات خارجية)، وبيتكتب **على القرص تدريجيًا** (OPFS) عشان
   المشاريع الطويلة ما تفجّرش الرام: بنضيف صورة، بنكتبها، وبنحرّرها.

   التعديلات (باتش ٤):
   أ) عدّ الصور بقى مضبوط: مدى ثانية عند 30fps = 30 صورة (آخر صورة عند t1−1/fps)،
      و«ثانية» على 3 ثواني = 3 صور. قبل كده كانت بتزوّد صورة زيادة دايمًا.
   ب) الذاكرة: كتابة الـZIP تدريجيًا على القرص بدل تجميع كل الصور في الرام + نسخة تانية،
      وتقدير للحجم قبل البدء بسؤال لو عدّى السقف.
   ج) التسلسل بيحترم بريست التصدير ونسبة الأبعاد (#exResW/H + #exMul) زي الفيديو،
      وبيكتب المقاس في الواجهة صريح.
   د) اسم المشروع في أسماء الملفات + اختيار جودة JPEG.
*/
(function(){
 if(window.SEQ&&window.SEQ.__v4)return;
 const SEQ=window.SEQ||{};
 SEQ.__v4=1;
 const CRC=(function(){const t=new Uint32Array(256);for(let n=0;n<256;n++){let c=n;for(let k=0;k<8;k++)c=c&1?0xEDB88320^(c>>>1):c>>>1;t[n]=c>>>0}return t})();
 function crc32(u8){let c=0xFFFFFFFF;for(let i=0;i<u8.length;i++)c=CRC[(c^u8[i])&0xFF]^(c>>>8);return (c^0xFFFFFFFF)>>>0}
 function enc(str){return new TextEncoder().encode(str)}

 /* ---------- بناء ZIP ---------- */
 /* كاتب ZIP واحد بيستخدم للرام وللقرص: بيبني الهيدر والسنترال ديركتوري بنفس الأرقام. */
 function zipParts(name,data,crc,off){
  const nm=enc(name),len=data.length;
  /* bit 11 = الأسماء UTF-8. من غيره أي اسم عربي بيتقرا رموز غريبة في ويندوز و7-Zip. */
  const FLAG=/[^\x00-\x7F]/.test(name)?0x0800:0;
  const lh=new Uint8Array(30+nm.length),dv=new DataView(lh.buffer);
  dv.setUint32(0,0x04034b50,true);dv.setUint16(4,20,true);dv.setUint16(6,FLAG,true);dv.setUint16(8,0,true);
  dv.setUint16(10,0,true);dv.setUint16(12,0,true);dv.setUint32(14,crc,true);dv.setUint32(18,len,true);dv.setUint32(22,len,true);
  dv.setUint16(26,nm.length,true);dv.setUint16(28,0,true);
  lh.set(nm,30);
  const ch=new Uint8Array(46+nm.length),cv2=new DataView(ch.buffer);
  cv2.setUint32(0,0x02014b50,true);cv2.setUint16(4,20,true);cv2.setUint16(6,20,true);cv2.setUint16(8,FLAG,true);cv2.setUint16(10,0,true);
  cv2.setUint16(12,0,true);cv2.setUint16(14,0,true);cv2.setUint32(16,crc,true);cv2.setUint32(20,len,true);cv2.setUint32(24,len,true);
  cv2.setUint16(28,nm.length,true);cv2.setUint16(30,0,true);cv2.setUint16(32,0,true);cv2.setUint16(34,0,true);cv2.setUint16(36,0,true);
  cv2.setUint32(38,0,true);cv2.setUint32(42,off,true);
  ch.set(nm,46);
  return {lh,ch,len};
 }
 function endRecord(n,cdSize,cdOff){
  const end=new Uint8Array(22),ev=new DataView(end.buffer);
  ev.setUint32(0,0x06054b50,true);ev.setUint16(8,n,true);ev.setUint16(10,n,true);
  ev.setUint32(12,cdSize,true);ev.setUint32(16,cdOff,true);
  return end;
 }
 /* النسخة القديمة (كل حاجة في الرام) — بتفضل كخطة بديلة لو مفيش OPFS */
 SEQ.zip=function(files){
  const parts=[],central=[];let off=0;
  for(const f of files){
   const crc=crc32(f.data),z=zipParts(f.name,f.data,crc,off);
   parts.push(z.lh,f.data);central.push(z.ch);off+=z.lh.length+z.len;
  }
  const cdSize=central.reduce((a,b)=>a+b.length,0);
  const all=parts.concat(central,[endRecord(files.length,cdSize,off)]);
  const total=all.reduce((a,b)=>a+b.length,0),out=new Uint8Array(total);let p=0;
  for(const a of all){out.set(a,p);p+=a.length}
  return out;
 };

 /* كاتب على القرص: صورة واحدة في الرام في أي لحظة. بيرجع File جاهز للتسليم. */
 async function diskZip(prefix){
  if(!(navigator.storage&&navigator.storage.getDirectory))return null;
  const root=await navigator.storage.getDirectory();
  try{for await(const [nm] of root.entries()){if(/^goby-seq-/.test(nm)){try{await root.removeEntry(nm)}catch(_){}}}}catch(_){}
  const nm="goby-seq-"+Date.now()+".zip";
  const fh=await root.getFileHandle(nm,{create:true});
  const ws=await fh.createWritable();
  let off=0,n=0;const central=[];let cdSize=0;
  return {
    async add(name,data){
     const crc=crc32(data),z=zipParts(name,data,crc,off);
     await ws.write(z.lh);await ws.write(data);
     central.push(z.ch);cdSize+=z.ch.length;off+=z.lh.length+z.len;n++;
    },
    async finish(){
     for(const c of central)await ws.write(c);
     await ws.write(endRecord(n,cdSize,off));
     await ws.close();
     const f=await fh.getFile();
     /* مش بنمسح الملف فورًا: File اللي جاي من OPFS بيتقفل لوحده لو اتمسح الإدخال،
        ووقتها التسليم/التحميل بيفشل. بنسيبه، والتنضيف بيحصل في أول تصدير جاي. */
     try{setTimeout(()=>{try{root.removeEntry(nm)}catch(_){}},120000)}catch(_){}
     return f;
    },
    async abort(){try{await ws.abort()}catch(_){};try{await root.removeEntry(nm)}catch(_){}}
  };
 }

 /* toBlob من غير مهلة كان بيعلّق التصدير للأبد: الكولباك مابيرجعش (كانفس كبير + ضغط ذاكرة)،
    والواجهة تفضل على «صورة 25/456» من غير أي خطأ ولا نهاية. دلوقتي مهلة ٨ ثواني، ولو عدت
    بنرجع null والمستدعي بيعيد المحاولة على كانفس جديد وبعدها يفشل برسالة فيها الفريم والعناصر. */
 function blobOf(canvas,fmt,q,ms){
  return new Promise(res=>{
   let done=false;
   const to=setTimeout(()=>{if(done)return;done=true;res(null)},ms||8000);
   const fin=b=>{if(done)return;done=true;clearTimeout(to);res(b||null)};
   try{canvas.toBlob(b=>fin(b),fmt,q)}catch(e){fin(null)}
  })
 }
 function safeName(s){return String(s||"goby").replace(/[\\/:*?"<>|]+/g,"-").replace(/\s+/g,"-").slice(0,40)||"goby"}

 /* ---------- الرسم: نفس دالة التصدير، بمقاس التصدير ---------- */
 async function drawAt(fc,t,W,H){
  const ctx=fc.getContext("2d");
  try{ctx.setTransform(1,0,0,1,0,0);ctx.clearRect(0,0,W,H)}catch(e){}
  /* فيديو: نحرّك المصدر للزمن المطلوب زي التصدير بالظبط، وإلا كل الصور هتطلع نفس الفريم */
  try{
   for(const c of (S.clips||[])){
    if(c.type!=="media"||!c.el||c.el.tagName!=="VIDEO")continue;
    if(t<c.start||t>=c.start+c.dur)continue;
    const sp=c.p&&c.p.speed||1;
    const want=((t-c.start)*sp)+((c.p&&c.p.in)||0);
    if(Math.abs(c.el.currentTime-want)>.02){
     await new Promise(r=>{let d=false;const f=()=>{if(!d){d=true;c.el.removeEventListener("seeked",f);r()}};c.el.addEventListener("seeked",f);try{c.el.currentTime=want}catch(e){f()};setTimeout(f,1200)});
    }
   }
  }catch(e){}
  (window.draw||draw)(ctx,t,W,H,1,{});
 }

 /* ---------- الالتقاط ---------- */
 /* عدد الصور = (t1−t0)/step بالضبط؛ آخر صورة عند t1−step (مش عند t1). */
 SEQ.count=function(t0,t1,step){const n=Math.round((t1-t0)/step);return Math.max(1,n)};

 SEQ.capture=async function(t0,t1,step,fmt,q,onProg,opt){
  opt=opt||{};
  const W=Math.max(2,Math.round(opt.W||S.w||2)),H=Math.max(2,Math.round(opt.H||S.h||2));
  const n=SEQ.count(t0,t1,step);
  const prefix=safeName(opt.name||(window.S&&S.name)||"goby");
  const ext=fmt==="image/jpeg"?".jpg":".png";
  const files=[];
  const oldT=S.t;try{S.playing=false}catch(e){}
  if(!SEQ._fc)SEQ._fc=document.createElement("canvas");
  let fc=SEQ._fc;
  if(fc.width!==W||fc.height!==H){fc.width=W;fc.height=H}
  /* اسم العناصر اللي بتترسم عند زمن معيّن — بيتكتب في اللوج ومع رسالة التعليق/الفشل */
  const who=t=>{try{return (S.clips||[]).filter(c=>t>=c.start&&t<c.start+c.dur)
   .map(c=>String(c.name||c.mediaName||(c.text?String(c.text).slice(0,24):"")||c.type||"?").slice(0,28)).slice(0,6).join(" · ")}catch(e){return ""}};
  /* حارس تعليق: لو مفيش صورة جديدة خلال ٥ ثواني، الواجهة تقول «واقف عند صورة N» بدل ETA كدّاب */
  let lastAt=performance.now(),lastI=0,lastWho="";
  const stallT=setInterval(()=>{try{if(lastI>0&&performance.now()-lastAt>5000&&window.__seqStallNote)window.__seqStallNote(lastI,n,lastWho)}catch(e){}},1000);
  const writer=opt.stream?await diskZip(prefix):null;
  try{
   for(let i=0;i<n;i++){
    /* الإلغاء في التسلسل: الحلقة دي كانت مابتقراش العلم خالص، فزرار «إلغاء»
       كان بيقول «مفيش تصدير شغال» والسلسلة تكمل وتتحفظ. */
    if(window.__EXPCANCEL)throw {__expCancel:true};
    const t=Math.min(t1-step*0.000001,t0+i*step);
    await drawAt(fc,t,W,H);
    let b=await blobOf(fc,fmt,q);
    if(!b){
     /* الكانفس المشترك هو المشتبه الأول في تعليق toBlob — بنجرّب واحد جديد مرة واحدة */
     try{if(window.EXPLOGPUSH)EXPLOGPUSH("صورة "+(i+1)+" ("+t.toFixed(2)+"ث): toBlob ما رجعش في ٨ ثواني — إعادة محاولة على كانفس جديد",'warn')}catch(_){}
     fc=document.createElement("canvas");fc.width=W;fc.height=H;SEQ._fc=fc;
     await drawAt(fc,t,W,H);
     b=await blobOf(fc,fmt,q);
     if(!b)throw new Error("التحويل لصورة فشل عند صورة "+(i+1)+" من "+n+" (زمن "+t.toFixed(2)+"ث) — العناصر: "+who(t));
    }
    if(b){
     const data=new Uint8Array(await b.arrayBuffer());
     const name=prefix+"_"+String(i+1).padStart(4,"0")+ext;
     if(writer){
     /* الكتابة على القرص (OPFS) من غير مهلة كانت ممكن تعلّق التصدير للأبد لو المساحة خلصت */
     const wt=await Promise.race([writer.add(name,data).then(()=>true),new Promise(r=>setTimeout(()=>r(false),20000))]);
     if(!wt)throw new Error("الكتابة على القرص واقفة عند صورة "+(i+1)+" من "+n+" — غالبًا المساحة مش كفاية ("+(data.length/1048576).toFixed(1)+" ميجا للصورة)");
    } else files.push({name,data});
    }
    lastAt=performance.now();lastI=i+1;lastWho=who(t);
    try{if(window.EXPLOGPUSH&&(i<3||(i+1)%25===0))EXPLOGPUSH("صورة "+(i+1)+"/"+n+" @ "+t.toFixed(2)+"ث — "+who(t))}catch(_){}
    if(onProg)onProg(i+1,n,who(t));
    await new Promise(r=>setTimeout(r,0));
   }
  }catch(e){if(writer)await writer.abort();throw e}
  finally{try{clearInterval(stallT)}catch(e){};try{S.t=oldT;if(typeof renderNow==="function")renderNow()}catch(e){}}
  if(writer)return {file:await writer.finish(),count:n,streamed:true};
  return {files,count:n,streamed:false};
 };

 /* ---------- التسليم ---------- */
 SEQ.download=function(files,name){
  const z=SEQ.zip(files),u=URL.createObjectURL(new Blob([z],{type:"application/zip"})),a=document.createElement("a");
  a.href=u;a.download=name||"goby-frames.zip";a.click();setTimeout(()=>URL.revokeObjectURL(u),4000);
  return z.length;
 };

 /* ---------- التقدير قبل البدء ----------
    كل الأرقام من قياس حقيقي على مشروع 1920×1080 (فيديو+نص+صوت):
    PNG ~0.22 بايت/بكسل، JPEG ~0.06، والزمن ~0.25 ث/صورة للمقاس الكبير و0.21 للريلز. */
 const ZIP_CAP=4*1024*1024*1024;      /* حد ملف ZIP (بدون ZIP64) */
 function estimate(sz,fmt,n){
  const px=Math.max(1,sz.W*sz.H);
  /* القياس الحقيقي (ديسمبر ٣١): PNG لمشروع فيه فيديو ونص وأشكال = ~1.2 ميجا للصورة
     بمقاس 1280×720 (0.92 ميجا بكسل) ≈ **1.3 بايت/بكسل**، مش 0.22. التقدير القديم كان
     بيقول ٦ ميجا لـ٣٠ صورة وهي طلعت ٣٤ ميجا (٥–٦ أضعاف)، فبوابة «المساحة مش كفاية»
     كانت مابتضربش أصلاً والكتابة على القرص هي اللي تفشل/تعلّق. بنقدّر أعلى شوية
     (1.3 للـPNG و0.2 للـJPEG) وبعد كده بنصحّح من أول صورة فعلية. */
  const perByte=px*(fmt==="image/jpeg"?0.2:1.3);
  const perSec=px>=1.5e6?0.25:0.18;
  return {bytes:perByte*n, secs:perSec*n, perByte};
 }
 function fmtBytes(b){return b>=1073741824?(b/1073741824).toFixed(1)+" جيجا":(b/1048576).toFixed(0)+" ميجا"}
 function fmtMins(s){return s>=90?Math.round(s/60)+" دقيقة":Math.round(s)+" ثانية"}

 /* ---------- الواجهة ---------- */
 function targetSize(el){
  /* بريست التصدير بيكتب مقاسه في #exResW/#exResH، ونسبة الأبعاد في #exMul — زي الفيديو بالظبط */
  const num=v=>{const n=parseFloat(v);return isFinite(n)&&n>0?n:0};
  const mul=Math.max(10,Math.min(100,num(el.querySelector("#exMul")&&el.querySelector("#exMul").value)||100));
  /* #exResW/H بيبقى ليه معنى بس لما expres في وضع «مقاس مخصص» (بريست غير مقاس المشروع).
     في وضع «مقاس المشروع» القيمة الافتراضية 1920×1080 ومش مقاس المشروع — فبناخد S.w/S.h. */
  const custom=!!(window.EXPRES&&EXPRES.mode==="custom");
  const pw=(custom&&num(el.querySelector("#exResW")&&el.querySelector("#exResW").value))||S.w;
  const ph=(custom&&num(el.querySelector("#exResH")&&el.querySelector("#exResH").value))||S.h;
  return {W:Math.max(2,Math.round(pw*mul/100)&~1),H:Math.max(2,Math.round(ph*mul/100)&~1),pw,ph,mul};
 }
 function inject(el){
  if(el.querySelector("#seqGo"))return;
  const card=el.querySelector(".ds-card"); if(!card)return;
  const box=document.createElement("div");box.style.cssText="margin:8px 0;padding:8px;border:1px solid #ffffff1f;border-radius:10px;background:#0b1020";
  box.innerHTML='<div style="font-size:12px;margin-bottom:6px">تسلسل صور (ZIP)</div>';
  const row=document.createElement("div");row.style.cssText="display:flex;gap:6px;align-items:center;flex-wrap:wrap";
  const fmt=document.createElement("select");fmt.id="seqFmt";fmt.className="ds-in";fmt.style.cssText="flex:0 0 92px";
  fmt.innerHTML='<option value="image/png">PNG</option><option value="image/jpeg">JPEG</option>';
  const qSel=document.createElement("select");qSel.id="seqQ";qSel.className="ds-in";qSel.style.cssText="flex:0 0 92px;display:none";
  qSel.innerHTML='<option value="0.7">جودة 70%</option><option value="0.85">جودة 85%</option><option value="0.92" selected>جودة 92%</option><option value="1">جودة 100%</option>';
  const stepSel=document.createElement("select");stepSel.id="seqStep";stepSel.className="ds-in";stepSel.style.cssText="flex:0 0 120px";
  /* القيمة هنا عدد فريمات: «ثانية» قيمتها فريم/ثانية المشروع وبتتظبط وقت الدوس */
  stepSel.innerHTML='<option value="1">كل فريم</option><option value="2">كل فريمين</option><option value="5">كل 5 فريمات</option><option value="0.5">نص ثانية</option><option value="sec">ثانية</option>';
  stepSel.selectedIndex=0;
  const go=document.createElement("button");go.type="button";go.id="seqGo";go.className="ds-btn gh";go.textContent="صدّر التسلسل";
  const st=document.createElement("div");st.id="seqSt";st.style.cssText="color:#8fa0c8;font-size:11px;margin-top:6px;min-height:14px";
  const info=document.createElement("div");info.id="seqInfo";info.style.cssText="color:#9fb0d8;font-size:11px;margin-top:4px";
  row.appendChild(fmt);row.appendChild(qSel);row.appendChild(stepSel);row.appendChild(go);
  box.appendChild(row);box.appendChild(info);box.appendChild(st);
  const goRow=el.querySelector("#exGo");
  if(goRow&&goRow.parentNode)goRow.parentNode.parentNode.insertBefore(box,goRow.parentNode);
  else card.appendChild(box);
  fmt.onchange=()=>{qSel.style.display=fmt.value==="image/jpeg"?"":"none"};
  const paintInfo=()=>{
   const rg=el.querySelector("#exRange"),t0el=el.querySelector("#exT0"),t1el=el.querySelector("#exT1");
   const t0=rg&&rg.checked?Math.max(0,+t0el.value||0):0, t1=rg&&rg.checked?Math.min(S.dur,+t1el.value||S.dur):S.dur;
   const fps=(typeof FPS==="function"?FPS():30);
   /* «ثانية» = فريم/ثانية كاملة من fps المشروع. قيمة مستقلة (sec) بدل ما نكتب فوق
      قيمة الخيار وقت الدوس — الطريقة القديمة كانت بتخلي «ثانية» و«كل فريم» نفس القيمة. */
   const sv=stepSel.value, per=sv==="sec"?fps:(+sv||1), step=per>=1?per/fps:per;
   const n=SEQ.count(t0,t1,step);
   const sz=targetSize(el);
   /* مصدر المقاس: لو مختلف عن مقاس المشروع المكتوب في النافذة يبقى بريست/نسبة */
   const pjW=parseFloat((el.querySelector("#pjW")||{}).value)||0, pjH=parseFloat((el.querySelector("#pjH")||{}).value)||0;
   const isPreset=(pjW&&pjH)?(sz.W!==pjW||sz.H!==pjH):(sz.mul!==100);
   const src=isPreset?("بريست التصدير"+(sz.mul!==100?" × "+sz.mul+"%":"")):"مقاس المشروع";
   const es=estimate(sz,fmt.value,n);
   info.textContent="المقاس: "+sz.W+"×"+sz.H+" ("+src+") · "+n+" صورة · تقدير أولي ~"+fmtBytes(es.bytes)+" · ~"+fmtMins(es.secs);
  };
  ["#exRange","#exT0","#exT1","#exMul","#exResW","#exResH","#seqStep","#seqFmt"].forEach(sel=>{
   const n=el.querySelector(sel);if(n){n.addEventListener("input",paintInfo);n.addEventListener("change",paintInfo)}
  });
  paintInfo();
  go.onclick=async()=>{
   const rg=el.querySelector("#exRange"),t0el=el.querySelector("#exT0"),t1el=el.querySelector("#exT1");
   const t0=rg&&rg.checked?Math.max(0,+t0el.value||0):0, t1=rg&&rg.checked?Math.min(S.dur,+t1el.value||S.dur):S.dur;
   const fps=(typeof FPS==="function"?FPS():30);
   const sv=stepSel.value, per=sv==="sec"?fps:(+sv||1);
   const step=per>=1?per/fps:per;
   const fmtv=fmt.value,q=fmtv==="image/jpeg"?(+qSel.value||0.92):undefined;
   const n=SEQ.count(t0,t1,step);
   const sz=targetSize(el);
   if(n<1){st.textContent="مفيش صور في المدى المحدد";return}
   /* ثلاث بوابات قبل أي شغل: حد الـZIP، المساحة المتاحة، والزمن (معلومة مش رفض). */
   const es=estimate(sz,fmtv,n);
   if(es.bytes>ZIP_CAP){
    st.style.color="#ffb4b4";
    st.textContent="السلسلة دي هتطلع حوالي "+fmtBytes(es.bytes)+" ("+n+" صورة)، وحد ملف الـZIP ٤ جيجا. قلّل المدى أو خلّي الخطوة أكبر.";
    try{toast("حد الـZIP ٤ جيجا — "+fmtBytes(es.bytes))}catch(e){}
    return;
   }
   let free=null;
   try{const e2=await navigator.storage.estimate();free=Math.max(0,(e2.quota||0)-(e2.usage||0))}catch(e){}
   if(free!=null&&es.bytes>free*0.95){
    st.style.color="#ffb4b4";
    st.textContent="السلسلة دي محتاجة حوالي "+fmtBytes(es.bytes)+" والمتاح على الجهاز "+fmtBytes(free)+". قلّل المدى أو امسح مساحة، أو خلّي الخطوة أكبر.";
    try{toast("مساحة مش كفاية — محتاج "+fmtBytes(es.bytes))}catch(e){}
    return;
   }
   /* تقدير أولي عدّى، بس الرقم التحليلي متحفظ (بيطلع أعلى من الحقيقي في المشاريع البسيطة).
      بنصوّر أول صورة فعلًا ونقيس حجمها، وبعدها نعيد البوابتين على رقم حقيقي. */
   st.style.color="#8fa0c8";
   st.textContent="بجهّز أول صورة للتقدير…";
   go.disabled=true;
   let realOne=0;
   try{
    const p1=await SEQ.capture(t0,Math.min(t1,t0+step),step,fmtv,q,null,{W:sz.W,H:sz.H,stream:false,name:S.name});
    realOne=(p1.files&&p1.files[0])?p1.files[0].data.length:0;
   }catch(e){}
   if(realOne>0){
    const est2=realOne*n*1.15;
    if(est2>ZIP_CAP){
     st.style.color="#ffb4b4";
     st.textContent="السلسلة دي هتطلع حوالي "+fmtBytes(est2)+" ("+n+" صورة)، وحد ملف الـZIP ٤ جيجا. قلّل المدى أو خلّي الخطوة أكبر.";
     go.disabled=false;return;
    }
    if(free!=null&&est2>free*0.95){
     st.style.color="#ffb4b4";
     st.textContent="السلسلة دي محتاجة حوالي "+fmtBytes(est2)+" والمتاح على الجهاز "+fmtBytes(free)+". قلّل المدى أو امسح مساحة، أو خلّي الخطوة أكبر.";
     go.disabled=false;return;
    }
    es.bytes=est2;
   }
   if(es.secs>60)st.textContent="هياخد حوالي "+fmtMins(es.secs)+" ("+n+" صورة · ~"+fmtBytes(es.bytes)+").";
   try{
    /* التقدير من الصورة اللي اتقاست فوق. قبل كده كان فيه استدعاء تاني لنفس الصورة —
       بيضاعف وقت البدء وبيعرّضنا لنفس تعليق toBlob مرة تانية قبل ما التصدير يبدأ. */
    const stream=!!(navigator.storage&&navigator.storage.getDirectory);
    const est=realOne>0?Math.round(realOne*n*1.15):es.bytes;
    const CAP=1.5*1024*1024*1024;
    if(est>CAP){
     const mb=(est/1048576).toFixed(0);
     const ok=await (window.askBanner?askBanner("التسلسل ده هيطلع حوالي "+mb+" ميجا ("+n+" صورة بمقاس "+sz.W+"×"+sz.H+"). تكمّل؟","كمّل","رجوع"):Promise.resolve(confirm("التسلسل ده هيطلع حوالي "+mb+" ميجا. تكمّل؟")));
     if(!ok){st.textContent="اتلغى — "+n+" صورة كانت هتطلع ~"+mb+" ميجا";go.disabled=false;return}
    }
    st.textContent="بصدّر 0/"+n+"…";
    window.__EXPORTING=1;window.__EXPCANCEL=false;
    let r=null;
    try{
     window.__seqStallNote=(i,tot,names)=>{try{st.style.color="#ffb4b4";st.textContent="واقف عند صورة "+i+" من "+tot+" — مفيش صورة جديدة من ٥ ثواني. آخر عناصر: "+(names||"—")}catch(e){}};
     r=await SEQ.capture(t0,t1,step,fmtv,q,(i,tot,names)=>{try{st.style.color="#8fa0c8"}catch(e){};st.textContent="صورة "+i+"/"+tot+(names?(" — "+names):"")+"…"}, {W:sz.W,H:sz.H,stream,name:S.name});
    }catch(e){
     if(e&&e.__expCancel){
      window.__EXPCANCEL=false;
      /* ملف الـZIP المؤقت اللي اتكتب على القرص يتمسح في نفس اللحظة */
      try{const root=await navigator.storage.getDirectory();for await(const [nm] of root.entries()){if(/^goby-seq-/.test(nm)){try{await root.removeEntry(nm)}catch(_){}}}}catch(_){}
      st.style.color="#8fa0c8";
      st.textContent="اتلغى التصدير — مفيش ملف اتحفظ";
      go.disabled=false;window.__EXPORTING=0;return;
     }
     throw e;
    }finally{window.__EXPORTING=0}
    let bytes=0;
    if(r.streamed){bytes=r.file.size;await deliverBlob(r.file,"zip")}
    else{bytes=SEQ.download(r.files,(safeName(S.name)+"-frames.zip"))}
    st.textContent="تم: "+r.count+" صورة بمقاس "+sz.W+"×"+sz.H+" في ZIP ("+(bytes/1048576).toFixed(1)+" ميجا)";
   }catch(e){st.textContent="فشل: "+((e&&e.message)||e)}
   go.disabled=false;
  };
 }
 function wrap(){
  if(typeof expDialog!=="function"||expDialog.__s10v4)return;
  const _e=expDialog;const w=function(){const r=_e.apply(this,arguments);
   try{const el=document.getElementById("expDlg");if(el&&!el.classList.contains("hide"))inject(el)}catch(e){};return r};
  w.__s10v4=1;expDialog=w;window.expDialog=w;
 }
 if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",()=>setTimeout(wrap,420));else setTimeout(wrap,420);
 setTimeout(wrap,1800);
 window.SEQ=SEQ;
})();
;
/* ==== kfx.js ==== */
// ===== per-parameter keyframes (كل معامل له كي فريم) =====
// يدعم: مبالغ عقد الفلاتر (fx.N)، معاملات التدريج (g.XX)، وأي مفتاح رقمي في c.p
(function(){
 if(window.KFX)return;

 // ---- تطبيق الكيفريمات على الكليب قبل الرسم ----
 function apply(c,t){
  if(!c||!c.kf)return c;
  const lt=t-c.start;let o=null,fxDone=false;
  for(const k in c.kf){
   const a=c.kf[k];if(!a||!a.length)continue;
   if(k.indexOf("fx.")===0){
    if(fxDone)continue;fxDone=true;
    if(!c.fx||!c.fx.length)continue;
    const fx=c.fx.map((n,j)=>{const kk="fx."+j;return (c.kf[kk]&&c.kf[kk].length)?Object.assign({},n,{amt:kfVal(c,kk,lt)}):n});
    o=o||Object.assign({},c);o.fx=fx;
   }else if(k.indexOf("g.")===0){
    const gk=k.slice(2);o=o||Object.assign({},c);o.g=Object.assign({},c.g||{});o.g[gk]=kfVal(c,k,lt);
   }
  }
  return o||c;
 }

 // ---- أسماء المعاملات المتاحة ----
 function fxOpts(c){const out=[];(c.fx||[]).forEach((n,i)=>{const N=(window.NODES&&NODES[n.k])||{};out.push(["fx."+i,(i+1)+". "+(N.n||n.k)])});return out}
 function labOf(i){
  let e=i.previousElementSibling;
  while(e&&e.tagName!=="LABEL")e=e.previousElementSibling;
  if(!e)return "";
  const q=e.cloneNode(true);q.querySelectorAll("b").forEach(b=>b.remove());
  return q.textContent.replace(/\s+/g," ").trim();
 }
 function gradeOpts(){
  const out=[];
  document.querySelectorAll("#insp [data-g]").forEach(i=>{
   out.push(["g."+i.dataset.g,"تدريج: "+(labOf(i)||i.dataset.g)]);
  });
  return out;
 }
 function pOpts(c){
  const out=[];
  document.querySelectorAll("#insp input[type=range][data-p]").forEach(i=>{
   const k=i.dataset.p;if(KFP[k])return;
   out.push([k,"خاصية: "+(labOf(i)||k)]);
  });
  return out;
 }
 const nice=k=>{
  if(k.indexOf("fx.")===0){const i=+k.slice(3);return "فلتر "+(i+1)}
  if(k.indexOf("g.")===0)return "تدريج "+k.slice(2);
  if(KFP[k])return KFP[k][0];
  return k;
 };

 // ---- لوحة الكيفريمات لكل معامل ----
 let pickKey="";
 (window.INSP_AFTER=window.INSP_AFTER||[]).push(function(){
  const c=sel();
  if(!c)return;
  const el=document.getElementById("insp");if(!el)return;
  if(!el.querySelector("#kfxBox")){
   /* قسم واحد للكي فريم: قسم app.js بيحط #kfxBox جواه. لو العنصر نوعه صوت/مؤثر
      (مالوش قسم KFP) بنعمل القسم هنا بعنوانه. */
   if(c.type==="audio"||c.type==="fx")el.insertAdjacentHTML("beforeend",'<h3 style="margin-top:14px">◆ كي فريم</h3><div id="kfxBox"></div>');
   else el.insertAdjacentHTML("beforeend",'<div id="kfxBox"></div>');
  }
  const box=document.getElementById("kfxBox");if(!box)return;
  const lt=Math.max(0,Math.min(c.dur,S.t-c.start));
  const opts=fxOpts(c).concat(gradeOpts()).concat(pOpts(c));
  if(!pickKey||!opts.some(x=>x[0]===pickKey))pickKey=opts[0]?opts[0][0]:"";
  const cur=pickKey;
  let h="";
  if(opts.length){
   h+='<label>اختار المعامل</label><select id="kfxSel" style="width:100%">'+opts.map(([k,n])=>`<option value="${k}" ${k===cur?"selected":""}>${n}</option>`).join("")+'</select>';
   const on=c.kf&&c.kf[cur]&&c.kf[cur].some(a=>Math.abs(a[0]-lt)<.04);
   h+=`<div class="row" style="margin-top:6px"><button id="kfxAdd" style="flex:1;${on?"background:#ff5d8f":""}">◆ ${on?"شيل المفتاح":"حط مفتاح هنا"}</button><button id="kfxGo0" style="flex:1">${IG("refresh",12)} أول مفتاح</button></div>`;
  }
  const act=Object.keys(c.kf||{}).filter(k=>c.kf[k]&&c.kf[k].length);
  if(act.length){
   h+='<label style="margin-top:8px">مفاتيح موجودة ('+act.length+' معامل)</label>';
   for(const k of act){
    const n=c.kf[k].length;
    h+=`<div class="row" style="align-items:center;gap:4px;margin:2px 0"><span style="flex:3;font-size:11px">${nice(k)} <b style="color:#ff5d8f">${n}</b></span><button data-kfxgo="${k}" style="flex:1" title="أول مفتاح">${IG("refresh",12)}</button><button data-kfxdel="${k}" style="flex:1" title="امسح مفاتيح المعامل">${IG("close",12)}</button></div>`;
   }
  }else h+='<div class="ds-note" style="margin-top:6px">لسه مفيش مفاتيح على المعاملات — حط مفتاح، اتحرك في الزمن، غيّر القيمة، وهيتعمل مفتاح تاني تلقائي.</div>';
  box.innerHTML=h;
  const s=document.getElementById("kfxSel");
  if(s)s.onchange=()=>{pickKey=s.value;insp()};
  const add=document.getElementById("kfxAdd");
  if(add)add.onclick=()=>{kfxToggleAny(c,cur)};
  const g0=document.getElementById("kfxGo0");
  if(g0)g0.onclick=()=>{const a=c.kf&&c.kf[cur];if(!a||!a.length)return toast("مفيش مفاتيح للمعامل ده");S.t=c.start+a[0][0];buildTL();insp();req()};
  box.querySelectorAll("[data-kfxgo]").forEach(b=>b.onclick=()=>{const a=c.kf[b.dataset.kfxgo];if(!a||!a.length)return;S.t=c.start+a[0][0];buildTL();insp();req()});
  box.querySelectorAll("[data-kfxdel]").forEach(b=>b.onclick=()=>{snap();delete c.kf[b.dataset.kfxdel];if(c.kf&&!Object.keys(c.kf).length)delete c.kf;buildTL();insp();req();toast("اتشالت مفاتيح المعامل")});
 });

 function kfxToggleAny(c,k){
  if(!k)return;
  const lt=S.t-c.start;
  if(lt<0||lt>c.dur)return toast("حط المؤشر داخل العنصر");
  snap();c.kf=c.kf||{};const a=c.kf[k]=c.kf[k]||[];
  const i=a.findIndex(x=>Math.abs(x[0]-lt)<.04);
  if(i>=0){a.splice(i,1);if(!a.length)delete c.kf[k]}
  else{a.push([lt,kfVal(c,k,lt),kfEase]);a.sort((p,q)=>p[0]-q[0])}
  if(c.kf&&!Object.keys(c.kf).length)delete c.kf;
  buildTL();insp();req();
  toast(i>=0?"اتشال المفتاح":"اتضاف مفتاح — غيّر القيمة بعد ما تتحرك في الزمن");
 }

 window.KFX={apply,keys:()=>Object.keys(KFP)};
})();
;
/* ==== matte.js ==== */
// ===== قناع مسار (Track Matte) =====
// بيستخدم كليب من مسار تاني كقناع شفافية (ألفا) أو قناع إضاءة (luma) للكليب ده.
// كود أصلي بتاعنا. بيشتغل في المعاينة والتصدير لأن الاتنين بيمرّوا من drawClipMB.
(function(){
 if(window.MATTE)return;

 function topClip(trackId,t){
  const list=(S.clips||[]).filter(c=>c.track===trackId&&c.type!=="audio"&&c.type!=="fx"&&t>=c.start&&t<c.start+c.dur);
  return list.length?list[list.length-1]:null;
 }
 function mk(cv,w,h){if(!cv){cv=document.createElement("canvas")}if(cv.width!==w||cv.height!==h){cv.width=w;cv.height=h}return cv}
 let C1=null,C2=null,C3=null,C4=null;

 function lumaToAlpha(cv,w,h){
  // سقف دقة القناع عشان يفضل خفيف على أجهزة 4GB
  const cap=640,k=Math.min(1,cap/Math.max(w,h));
  const tw=Math.max(2,Math.round(w*k)),th=Math.max(2,Math.round(h*k));
  const t=mk(C4,tw,th),x=t.getContext("2d",{willReadFrequently:true});
  x.clearRect(0,0,tw,th);x.drawImage(cv,0,0,tw,th);
  let d;try{d=x.getImageData(0,0,tw,th)}catch(e){return null}
  const p=d.data;
  for(let i=0;i<p.length;i+=4){
   const a=(p[i]*0.2126+p[i+1]*0.7152+p[i+2]*0.0722)*p[i+3]/255;
   p[i]=255;p[i+1]=255;p[i+2]=255;p[i+3]=a;
  }
  x.putImageData(d,0,0);
  return t;
 }

 function drawMatted(ctx,c,t,w,h,raw){
  const m=c.matte;
  const src=topClip(m.track,t);
  if(!src)return raw.call(this,ctx,c,t,w,h);
  const cw=ctx.canvas.width,chh=ctx.canvas.height;
  if(!cw||!chh)return raw.call(this,ctx,c,t,w,h);
  C1=mk(C1,cw,chh);const a=C1.getContext("2d");
  a.setTransform(1,0,0,1,0,0);a.clearRect(0,0,cw,chh);
  try{a.setTransform(ctx.getTransform())}catch(e){a.setTransform(1,0,0,1,0,0)}
  raw.call(this,a,c,t,w,h);

  C2=mk(C2,cw,chh);const b=C2.getContext("2d");
  b.setTransform(1,0,0,1,0,0);b.clearRect(0,0,cw,chh);
  try{b.setTransform(ctx.getTransform())}catch(e){b.setTransform(1,0,0,1,0,0)}
  raw.call(this,b,src,t,w,h);

  let matteCv=C2;
  if(m.mode==="luma"){
   const l=lumaToAlpha(C2,cw,chh);
   if(l){matteCv=mk(C3,cw,chh);const g=matteCv.getContext("2d");g.setTransform(1,0,0,1,0,0);g.clearRect(0,0,cw,chh);g.drawImage(l,0,0,cw,chh)}
  }
  if(m.inv){
   const inv=mk(C3===matteCv?null:C3,cw,chh);const g=inv.getContext("2d");
   g.setTransform(1,0,0,1,0,0);g.globalCompositeOperation="source-over";g.clearRect(0,0,cw,chh);
   g.fillStyle="#fff";g.fillRect(0,0,cw,chh);
   g.globalCompositeOperation="destination-out";g.drawImage(matteCv,0,0);
   g.globalCompositeOperation="source-over";
   matteCv=inv;
  }
  // القوة: نلخبط ألفا القناع ناحية 1 بدل ما نخلط طبقتين (أخف وأدق)
  const amt=m.amt===undefined?1:Math.max(0,Math.min(1,m.amt));
  if(amt<1){
   const g=matteCv.getContext("2d");
   g.save();g.setTransform(1,0,0,1,0,0);g.globalCompositeOperation="source-over";
   g.globalAlpha=1-amt;g.fillStyle="#fff";g.fillRect(0,0,cw,chh);g.restore();
  }
  a.setTransform(1,0,0,1,0,0);
  a.globalCompositeOperation="destination-in";
  a.drawImage(matteCv,0,0);
  a.globalCompositeOperation="source-over";

  ctx.save();ctx.setTransform(1,0,0,1,0,0);
  ctx.drawImage(C1,0,0);
  ctx.restore();
 }

 function install(){
  if(window.__matteInstalled||typeof window.drawClipMB!=="function")return;
  window.__matteInstalled=true;
  const raw=window.drawClipMB;
  window.drawClipMB=function(ctx,c,t,w,h){
   if(!c||!c.matte||!c.matte.track)return raw.apply(this,arguments);
   try{return drawMatted.call(this,ctx,c,t,w,h,raw)}catch(e){return raw.apply(this,arguments)}
  };
 }

 // ---- واجهة المفتش ----
 (window.INSP_AFTER=window.INSP_AFTER||[]).push(function(){
  const c=sel();
  if(!c||c.type==="audio"||c.type==="fx")return;
  const el=document.getElementById("insp");if(!el)return;
  if(el.querySelector("#mtBox"))return;
  const tracks=(S.tracks||[]).filter(tr=>tr.id!==c.track&&tr.k!=="audio"&&tr.k!=="fx");
  const m=c.matte||{};
  let h='<h3 style="margin-top:14px">◧ قناع مسار (Track Matte)</h3>';
  if(!tracks.length)h+='<div class="ds-note">محتاج مسار تاني فيه كليب عشان تستخدمه كقناع.</div>';
  else{
   h+='<label>المسار المصدر (الكليب اللي فوق يبقى القناع)</label><select id="mtTrack"><option value="">بدون قناع</option>'+tracks.map(tr=>`<option value="${tr.id}" ${m.track===tr.id?"selected":""}>${tr.n||("مسار "+tr.id)}</option>`).join("")+'</select>';
   h+=`<label>نوع القناع</label><select id="mtMode"><option value="alpha" ${m.mode!=="luma"?"selected":""}>شفافية (ألفا)</option><option value="luma" ${m.mode==="luma"?"selected":""}>إضاءة (luma)</option></select>`;
   h+=`<label><input type="checkbox" id="mtInv" ${m.inv?"checked":""} style="width:auto"> اعكس القناع</label>`;
   h+=`<label>قوة القناع</label><input type="range" id="mtAmt" min="0" max="1" step=".05" value="${m.amt??1}">`;
   h+='<div class="ds-note">الكليب المصدر بيفضل ظاهر — خبّي مساره بعين المسار لو مش عايزه.</div>';
  }
  el.insertAdjacentHTML("beforeend",h);
  const tr=document.getElementById("mtTrack");
  if(tr)tr.onchange=()=>{snap();if(!tr.value){delete c.matte}else{c.matte=Object.assign({mode:"alpha",amt:1},c.matte||{},{track:+tr.value})}insp();req()};
  const md=document.getElementById("mtMode");
  if(md)md.onchange=()=>{if(!c.matte)return;snap();c.matte.mode=md.value;req()};
  const iv=document.getElementById("mtInv");
  if(iv)iv.onchange=()=>{if(!c.matte)return;snap();c.matte.inv=iv.checked;req()};
  const am=document.getElementById("mtAmt");
  if(am)am.oninput=()=>{if(!c.matte)return;c.matte.amt=+am.value;req()};
 });

 window.MATTE={install,topClip};
 setTimeout(install,0);
})();
;
/* ==== mpath.js ==== */
// ===== مسار حركة (Motion Path) =====
// بيولّد مفاتيح x/y على شكل مسار (خط، قوس، دايرة، S، موجة) — والمسار بيتشاف
// على المعاينة كنقاط وخط. بيستخدم نفس محرك الكيفريمات، فشغال في التصدير كمان.
(function(){
 if(window.MPATH)return;

 const SHAPES={
  line:["خط مستقيم",(u,a)=>({x:.5-a+2*a*u,y:.5})],
  arc:["قوس",(u,a)=>({x:.5-a+2*a*u,y:.5-a*Math.sin(Math.PI*u)})],
  circle:["دايرة",(u,a)=>({x:.5+a*Math.cos(2*Math.PI*u-Math.PI/2),y:.5+a*Math.sin(2*Math.PI*u-Math.PI/2)})],
  scurve:["منحنى S",(u,a)=>({x:.5-a+2*a*u,y:.5-a*Math.sin(2*Math.PI*u)*.9})],
  wave:["موجة",(u,a)=>({x:.5-a+2*a*u,y:.5-a*.6*Math.sin(4*Math.PI*u)})]
 };

 function rot(p,ang){
  if(!ang)return p;
  const c=Math.cos(ang),s=Math.sin(ang),dx=p.x-.5,dy=p.y-.5;
  return {x:.5+dx*c-dy*s,y:.5+dx*s+dy*c};
 }

 function build(c,shape,amp,n,ang,deg){
  const f=(SHAPES[shape]||SHAPES.line)[1];
  const N=Math.max(2,Math.min(40,Math.round(n||8)));
  const A=Math.max(0,Math.min(.48,amp===undefined?.22:amp));
  const kx=[],ky=[];
  const ar=(S.w&&S.h)?(S.w/S.h):1;
  const shapeY=(shape==="circle"||shape==="arc");
  for(let i=0;i<N;i++){
   const u=N===1?0:i/(N-1);
   let p=rot(f(u,A),deg?deg*Math.PI/180:0);
   if(shapeY)p={x:p.x,y:.5+(p.y-.5)*ar};
   const t=+(c.dur*u).toFixed(3);
   kx.push([t,+p.x.toFixed(4),"lin"]);
   ky.push([t,+p.y.toFixed(4),"lin"]);
  }
  return {x:kx,y:ky};
 }

 function apply(c,shape,amp,n,ang){
  snap();
  c.kf=c.kf||{};
  const m=build(c,shape,amp,n,ang);
  c.kf.x=m.x;c.kf.y=m.y;
  c.mpath={shape,amp:amp===undefined?.22:amp,n:n||8,ang:ang||0};
  buildTL();insp();req();
  toast("اتعمل مسار: "+SHAPES[shape][0]+" — "+m.x.length+" نقطة");
 }

 function clearPath(c){
  snap();
  if(c.kf){delete c.kf.x;delete c.kf.y;if(!Object.keys(c.kf).length)delete c.kf}
  delete c.mpath;buildTL();insp();req();toast("اتمسح المسار");
 }

 // ---- رسم المسار على المعاينة ----
 function drawPath(){
  const c=sel();
  if(!c||!c.kf||!c.kf.x||!c.kf.y)return;
  let g=null;
  try{g=(typeof cx!=="undefined")?cx:null}catch(e){g=null}
  if(!g)return;
  if(S.t<c.start||S.t>=c.start+c.dur)return;
  const x=c.kf.x,y=c.kf.y,n=Math.min(x.length,y.length);
  if(n<2)return;
  const q=S.q||1;
  g.save();g.setTransform(q,0,0,q,0,0);
  g.strokeStyle="#ffd166";g.lineWidth=Math.max(2.5,4*q);g.setLineDash([8*q,5*q]);g.shadowColor="rgba(0,0,0,.65)";g.shadowBlur=6*q;
  g.beginPath();
  for(let i=0;i<n;i++){
   const px=x[i][1]*S.w,py=y[i][1]*S.h;
   i?g.lineTo(px,py):g.moveTo(px,py);
  }
  g.stroke();g.setLineDash([]);
  g.fillStyle="#ffd166";
  for(let i=0;i<n;i++){g.beginPath();g.arc(x[i][1]*S.w,y[i][1]*S.h,Math.max(4,6*q),0,7);g.fill();g.strokeStyle="#3a2a00";g.lineWidth=Math.max(1,1.5*q);g.stroke()}
  const lt=Math.max(0,Math.min(c.dur,S.t-c.start));
  const px2=(kfVal(c,"x",lt))*S.w,py2=(kfVal(c,"y",lt))*S.h;
  g.beginPath();g.arc(px2,py2,Math.max(7,10*q),0,7);g.fillStyle="#ff5d8f";g.fill();
  g.strokeStyle="#fff";g.lineWidth=Math.max(2,3*q);g.stroke();
  g.restore();
 }

 // ---- واجهة المفتش ----
 (window.INSP_AFTER=window.INSP_AFTER||[]).push(function(){
  const c=sel();
  if(!c||c.type==="audio"||c.type==="fx")return;
  const el=document.getElementById("insp");if(!el||el.querySelector("#mpBox"))return;
  const m=c.mpath||{};
  let h='<h3 style="margin-top:14px">↝ مسار حركة</h3>';
  h+='<label>شكل المسار</label><select id="mpShape">'+Object.entries(SHAPES).map(([k,v])=>`<option value="${k}" ${m.shape===k?"selected":""}>${v[0]}</option>`).join("")+'</select>';
  h+=`<label>المدى (نسبة من الإطار)</label><input type="range" id="mpAmp" min="0" max=".48" step=".01" value="${m.amp??.22}">`;
  h+=`<label>عدد النقاط</label><input type="range" id="mpN" min="2" max="24" step="1" value="${m.n??8}">`;
  h+=`<label>زاوية (°)</label><input type="range" id="mpAng" min="-180" max="180" step="5" value="${m.ang??0}">`;
  h+='<div class="row" style="margin-top:6px"><button id="mpGo">طبّق المسار</button><button id="mpClr">امسح</button></div>';
  h+='<div class="ds-note">المسار بيتملى على مدة الكليب كله بمفاتيح x/y، فبيشتغل في التصدير. النقاط الصفراء بتظهر على المعاينة.</div>';
  el.insertAdjacentHTML("beforeend",h);
  const g=id=>document.getElementById(id);
  const put=()=>apply(c,g("mpShape").value,+g("mpAmp").value,+g("mpN").value,+g("mpAng").value);
  g("mpGo").onclick=put;
  /* التغيير في الشكل أو المحددات بيتطبق فورًا: قبل كده كان المستخدم يغيّر الشكل ومفيش أي
     حاجة بتحصل لحد ما يدوس «طبّق المسار»، وكان يبان كإن الإعداد مش شغال. */
  ["mpShape","mpAmp","mpN","mpAng"].forEach(id=>{const e=g(id);if(e){e.addEventListener("change",put);e.addEventListener("input",put)}});
  g("mpClr").onclick=()=>clearPath(c);
 });

 window.MPATH={build,apply,clearPath,drawPath,SHAPES};
 setTimeout(()=>{
  try{
   const _rn=renderNow;
   if(typeof _rn==="function"){
    window.renderNow=function(){_rn.apply(this,arguments);try{drawPath()}catch(e){}};
   }
  }catch(e){}
 },0);
})();
;
/* ==== kcurve.js ==== */
// ===== محرر منحنيات الكيفريمات (Graph Editor) =====
// بيرسم منحنيات كل معامل عليه مفاتيح، وتقدر تسحب أي مفتاح أفقي (وقت) أو
// رأسي (قيمة)، وتحذفه. بيعدّل نفس بيانات c.kf اللي الريندر بيقراها.
(function(){
 if(window.KCURVE)return;

 const COL=["#ffd166","#7dd3fc","#ff9ecb","#a3e635","#c084fc","#fb923c","#4ade80","#f87171"];
 let drag=null,curKey=null;

 /* دالة تقييم المحرك نفسها (kfVal من app.js) — المحرر ما بيحسبش منحنى بنفسه،
    بينده اللي الريندر بينده بالحرف. لو مش موجودة بنرسم خطوط مستقيمة وبنقول للمستخدم. */
 function evalFn(){try{return typeof kfVal==="function"?kfVal:(window.kfVal||null)}catch(e){return null}}
 /* عدد العينات = عرض اللوحة بالبكسل (بحد أدنى وأقصى) عشان المنحنى يطلع ناعم
    من غير ما نحرق وقت في لوحة ضيقة */
 function sampN(W){return Math.max(64,Math.min(640,Math.round(W||300)))}
 /* مدى القيمة: المفاتيح + أقصى/أدنى المنحنى نفسه (التجاوز والنبض بيطلعوا بره
    قيم المفاتيح، ولو المدى اتقفل على المفاتيح كان طرف المنحنى بيتقص) */
 function rangeOf(c,k,W){
  const a=c.kf[k];
  let lo=Infinity,hi=-Infinity;
  for(const p of a){if(p[1]<lo)lo=p[1];if(p[1]>hi)hi=p[1]}
  const ev=evalFn();
  if(ev){const n=Math.min(192,sampN(W)),dur=Math.max(.001,c.dur);
   for(let i=0;i<=n;i++){const v=ev(c,k,dur*i/n);if(v<lo)lo=v;if(v>hi)hi=v}}
  if(!isFinite(lo)||!isFinite(hi)){lo=0;hi=1}
  if(hi-lo<1e-6){hi=lo+1;lo-=1}
  const pad=(hi-lo)*.06;
  return [lo-pad,hi+pad];
 }

 function draw(c,cv){
  const W=cv.width/ (window.devicePixelRatio>1?1:1), H=cv.height;
  const g=cv.getContext("2d");
  g.setTransform(1,0,0,1,0,0);g.clearRect(0,0,W,H);
  g.fillStyle="#141418";g.fillRect(0,0,W,H);
  const keys=Object.keys(c.kf||{}).filter(k=>c.kf[k]&&c.kf[k].length);
  if(!keys.length){g.fillStyle="#777";g.font="11px sans-serif";g.fillText("مفيش مفاتيح على العنصر ده",8,20);return}
  // grid
  g.strokeStyle="#242430";g.lineWidth=1;
  for(let i=1;i<4;i++){const y=H*i/4;g.beginPath();g.moveTo(0,y);g.lineTo(W,y);g.stroke()}
  // playhead
  const lt=Math.max(0,Math.min(c.dur,S.t-c.start)),px=lt/Math.max(.001,c.dur)*W;
  g.strokeStyle="#ff5d8f";g.beginPath();g.moveTo(px,0);g.lineTo(px,H);g.stroke();
  const ev=evalFn();
  keys.forEach((k,ki)=>{
   const a=c.kf[k];
   /* أثناء السحب بنثبّت المدى اللي اتقفل عند الضغط، وإلا الرسمة بتتحرك تحت الإصبع */
   const [lo,hi]=(drag&&drag.k===k)?[drag.lo,drag.hi]:rangeOf(c,k,W);
   const col=COL[ki%COL.length];
   g.strokeStyle=col;g.lineWidth=(k===curKey?2.6:1.6);
   g.beginPath();
   if(!ev){
    for(let i=0;i<a.length;i++){
     const x=a[i][0]/Math.max(.001,c.dur)*W, y=H-((a[i][1]-lo)/(hi-lo))*(H-10)-5;
     i?g.lineTo(x,y):g.moveTo(x,y);
    }
   }else{
    /* نفس اللي المحرك بيعمله: نقيّم kfVal على طول الكليب (قبل أول مفتاح وبعد
       آخر مفتاح القيمة ثابتة زي المحرك بالظبط) وبنوصل النقط */
    const n=sampN(W), dur=Math.max(.001,c.dur);
    for(let i=0;i<=n;i++){
     const t=dur*i/n, v=ev(c,k,t);
     const x=t/dur*W, y=H-((v-lo)/(hi-lo))*(H-10)-5;
     i?g.lineTo(x,y):g.moveTo(x,y);
    }
   }
   g.stroke();
   if(!ev&&ki===0){g.fillStyle="#ff9a9a";g.font="10px sans-serif";g.fillText("kfVal مش متاح — الرسمة خطوط تقريبية",8,H-6)}
   g.fillStyle=col;
   for(let i=0;i<a.length;i++){
    const x=a[i][0]/Math.max(.001,c.dur)*W, y=H-((a[i][1]-lo)/(hi-lo))*(H-10)-5;
    g.beginPath();g.arc(x,y,4,0,7);g.fill();
   }
  });
 }

 function hit(c,cv,mx,my){
  const W=cv.width,H=cv.height;
  const keys=Object.keys(c.kf||{}).filter(k=>c.kf[k]&&c.kf[k].length);
  let best=null;
  keys.forEach(k=>{
   const a=c.kf[k],[lo,hi]=rangeOf(c,k,W);
   a.forEach((p,i)=>{
    const x=p[0]/Math.max(.001,c.dur)*W, y=H-((p[1]-lo)/(hi-lo))*(H-10)-5;
    const d=Math.hypot(x-mx,y-my);
    if(d<12&&(!best||d<best.d))best={k,i,d,lo,hi};
   });
  });
  return best;
 }

 (window.INSP_AFTER=window.INSP_AFTER||[]).push(function(){
  const c=sel();
  if(!c||c.type==="audio"||c.type==="fx")return;
  const el=document.getElementById("insp");if(!el||el.querySelector("#kcBox"))return;
  el.insertAdjacentHTML("beforeend",'<div id="kcBox"><h3 style="margin-top:14px">◠ محرر منحنيات</h3><canvas id="kcCv" style="width:100%;height:130px;border-radius:8px;display:block;touch-action:none"></canvas><div class="ds-note">اسحب أي نقطة: أفقي = الوقت، رأسي = القيمة. اختار نقطة وزر «امسح المفتاح» يشيلها.</div><div class="row" style="margin-top:6px"><button id="kcDel">امسح المفتاح</button><button id="kcFit">مفاتيح تلقائية</button></div></div>');
  const cv=document.getElementById("kcCv");
  if(!cv)return;
  const dpr=Math.min(2,window.devicePixelRatio||1);
  const fitW=()=>Math.max(160,Math.round((cv.clientWidth||el.clientWidth||300)));
  cv.width=Math.round(fitW()*dpr);
  cv.height=Math.round(130*dpr);
  const g=cv.getContext("2d");
  const logical=()=>{const l=document.createElement("canvas");l.width=Math.round(cv.width/dpr);l.height=Math.round(cv.height/dpr);return l};
  const paint=()=>{
   const l=logical();draw(c,l);
   g.setTransform(1,0,0,1,0,0);g.clearRect(0,0,cv.width,cv.height);
   g.drawImage(l,0,0,cv.width,cv.height);
  };
  paint();
  setTimeout(()=>{try{if(cv.clientWidth&&Math.abs(cv.clientWidth*dpr-cv.width)>4){cv.width=Math.round(cv.clientWidth*dpr);paint()}}catch(e){}},180);

  const pos=e=>{const r=cv.getBoundingClientRect();return {x:(e.clientX-r.left)*(cv.width/dpr)/r.width,y:(e.clientY-r.top)*(cv.height/dpr)/r.height}};
  cv.onpointerdown=e=>{
   e.preventDefault();
   const p=pos(e),lw=cv.width/dpr,lh=cv.height/dpr;
   const h=hit(c,{width:lw,height:lh},p.x,p.y);
   if(!h)return;
   curKey=h.k;drag={k:h.k,i:h.i,lo:h.lo,hi:h.hi,lw,lh};
   try{cv.setPointerCapture(e.pointerId)}catch(_){}
   paint();
  };
  cv.onpointermove=e=>{
   if(!drag)return;
   const p=pos(e),a=c.kf[drag.k];if(!a||!a[drag.i])return;
   const t=Math.max(0,Math.min(c.dur,p.x/drag.lw*c.dur));
   let v=drag.hi-(p.y/drag.lh)*(drag.hi-drag.lo);
   if(KFP[drag.k])v=Math.max(KFP[drag.k][1],Math.min(KFP[drag.k][2],v));
   a[drag.i][0]=+t.toFixed(3);a[drag.i][1]=+v.toFixed(4);
   a.sort((x,y)=>x[0]-y[0]);
   drag.i=a.findIndex(q=>Math.abs(q[0]-t)<1e-6);
   paint();req();
  };
  cv.onpointerup=()=>{if(drag){drag=null;buildTL();paint()}};
  cv.onpointercancel=()=>{drag=null;paint()};

  const del=document.getElementById("kcDel");
  if(del)del.onclick=()=>{
   if(!curKey||!c.kf||!c.kf[curKey])return toast("اختار نقطة من الرسمة الأول");
   snap();
   const a=c.kf[curKey];const lt=S.t-c.start;
   let bi=0,bd=1e9;a.forEach((p,i)=>{const d=Math.abs(p[0]-lt);if(d<bd){bd=d;bi=i}});
   a.splice(bi,1);
   if(!a.length)delete c.kf[curKey];
   if(c.kf&&!Object.keys(c.kf).length)delete c.kf;
   buildTL();insp();req();toast("اتشال أقرب مفتاح للمؤشر");
  };
  const fit=document.getElementById("kcFit");
  if(fit)fit.onclick=()=>{
   if(!c.kf||!Object.keys(c.kf).length)return toast("مفيش مفاتيح تعملها بداية/نهاية");
   snap();
   for(const k in c.kf){const a=c.kf[k];if(!a||a.length<2)continue;
    const first=a[0][1],last=a[a.length-1][1];
    a[0][0]=0;a[a.length-1][0]=+c.dur.toFixed(3);
    a[0][1]=first;a[a.length-1][1]=last;
   }
   buildTL();insp();req();toast("المفاتيح اتوزّعت من أول الكليب لآخره");
  };
 });

 window.KCURVE={draw,range:(c,k,W)=>rangeOf(c,k,W||300),pt:(c,k,i,W,H)=>{
  const a=c.kf&&c.kf[k];if(!a||!a[i])return null;
  const [lo,hi]=rangeOf(c,k,W||300);
  return {x:a[i][0]/Math.max(.001,c.dur)*W,y:H-((a[i][1]-lo)/(hi-lo))*(H-10)-5,lo,hi,t:a[i][0],v:a[i][1]};
 }};
})();
;
/* ==== assx.js ==== */
// ===== تصدير ASS (Advanced SubStation Alpha) =====
// بيصدّر نصوص المشروع كملف .ass بستايل واحد + مواضع مخصصة للكليب اللي مش في
// المكان الافتراضي. كود أصلي بتاعنا.
(function(){
 if(window.ASSX)return;

 const clean=t=>String(t||"").replace(/<[^>]*>/g," ").replace(/[\u200b\u200e\u200f]/g,"").replace(/\s+/g," ").trim();
 function assTime(t){
  t=Math.max(0,+t||0);
  const h=Math.floor(t/3600),m=Math.floor((t%3600)/60),s=Math.floor(t%60);
  let cs=Math.round((t-Math.floor(t))*100);
  if(cs>99)cs=99;
  return h+":"+String(m).padStart(2,"0")+":"+String(s).padStart(2,"0")+"."+String(cs).padStart(2,"0");
 }
 function assColor(hex,a){
  const m=/^#?([0-9a-f]{6})$/i.exec(String(hex||""));
  if(!m)return null;
  const v=m[1];
  const r=v.slice(0,2),g=v.slice(2,4),b=v.slice(4,6);
  // في ASS: 00 = معتم تمامًا، FF = شفاف تمامًا — فالشفافية = (1 - العتامة)
  const al=Math.round((1-Math.max(0,Math.min(1,a===undefined?1:a)))*255).toString(16).padStart(2,"0");
  return "&H"+al+b+g+r; // ASS: &HAABBGGRR
 }
 function wrapLine(t,n){
  const w=t.split(" ");if(t.length<=n||w.length<2)return t;
  let a="",b="";
  for(const x of w){if((a+" "+x).trim().length<=n)a=(a+" "+x).trim();else b=(b+" "+x).trim()}
  return b?a+"\\N"+b:a;
 }
 function srcClips(){
  let cs=[];
  try{if(window.capClips)cs=capClips()||[]}catch(e){cs=[]}
  if(!cs.length)cs=(S.clips||[]).filter(c=>c.type==="text");
  return cs;
 }
 function build(opt){
  opt=opt||{};
  const W=Math.round(S.w||1080),H=Math.round(S.h||1920);
  const cs=srcClips();
  const pr=(window.srtPrefs&&srtPrefs())||{};
  const wrap=Math.max(10,+(opt.wrap||pr.wrap||42)),off=+(opt.offset!==undefined?opt.offset:(pr.offset||0));
  const rows=cs.map(c=>({s:Math.max(0,c.start+off),e:Math.max(0,c.start+c.dur+off),t:clean(c.text),c}))
   .filter(r=>r.t&&(r.e-r.s)>0.05).sort((a,b)=>a.s-b.s);
  for(let i=0;i<rows.length-1;i++){if(rows[i].e>rows[i+1].s)rows[i].e=Math.max(rows[i].s+0.08,rows[i+1].s-0.01)}
  const first=rows[0]&&rows[0].c;
  const sizePx=Math.round((first&&first.p&&first.p.size?Math.max(.01,first.p.size):.05)*H);
  const col=(first&&assColor(first.p&&first.p.col,1))||"&H00FFFFFF";
  const font=(first&&first.p&&first.p.font)||"Arial";
  const lines=[];
  lines.push("[Script Info]");
  lines.push("; Goby mon — تصدير ASS");
  lines.push("Title: Goby mon subtitles");
  lines.push("ScriptType: v4.00+");
  lines.push("WrapStyle: 2");
  lines.push("ScaledBorderAndShadow: yes");
  lines.push("PlayResX: "+W);
  lines.push("PlayResY: "+H);
  lines.push("");
  lines.push("[V4+ Styles]");
  lines.push("Format: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding");
  lines.push(["Style: Default",font,sizePx,col,"&H00FFFFFF","&H00000000","&H80000000",0,0,0,0,100,100,0,0,1,Math.max(1,Math.round(sizePx*.06)),0,2,Math.round(W*.06),Math.round(W*.06),Math.round(H*.06),1].join(","));
  lines.push("");
  lines.push("[Events]");
  lines.push("Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text");
  for(const r of rows){
   const P=r.c&&r.c.p||{};
   const tags=[];
   const x=P.x===undefined?.5:P.x,y=P.y===undefined?.5:P.y;
   if(Math.abs(x-.5)>0.02||Math.abs(y-.5)>0.02)tags.push("\\an5\\pos("+Math.round(x*W)+","+Math.round(y*H)+")");
   if(P.sc&&Math.abs(P.sc-1)>0.02)tags.push("\\fscx"+Math.round(P.sc*100)+"\\fscy"+Math.round(P.sc*100));
   if(P.col){const c2=assColor(P.col,1);if(c2)tags.push("\\c"+c2)}
   if(P.fi)tags.push("\\fad("+Math.round(P.fi*1000)+",0)");
   else if(P.fo)tags.push("\\fad(0,"+Math.round(P.fo*1000)+")");
   const txt=(tags.length?"{"+tags.join("")+"}":"")+wrapLine(r.t,wrap);
   lines.push(["Dialogue: 0",assTime(r.s),assTime(r.e),"Default","",0,0,0,"",txt].join(","));
  }
  return {text:lines.join("\n")+"\n",count:rows.length,wrap,offset:off,W,H,sizePx};
 }

 function exportNow(){
  const r=build();
  if(!r.count)return toast("مفيش نصوص للتصدير");
  const nm=((typeof cur!=="undefined"&&cur&&cur.name)?cur.name:"montage").replace(/[\\/:*?"<>|]+/g,"-").slice(0,60)||"montage";
  const u=URL.createObjectURL(new Blob([r.text],{type:"text/plain;charset=utf-8"}));
  const a=document.createElement("a");a.href=u;a.download=nm+".ass";a.click();
  setTimeout(()=>URL.revokeObjectURL(u),2000);
  toast("اتصدّر ASS: "+r.count+" سطر · "+r.sizePx+"px");
  return r;
 }

 // ---- زرار في المفتش ----
 (window.INSP_AFTER=window.INSP_AFTER||[]).push(function(){
  const el=document.getElementById("insp");if(!el||el.querySelector("#assBox"))return;
  const c=sel();
  const texts=(S.clips||[]).filter(x=>x.type==="text").length;
  if(!texts)return;
  let h='<h3 style="margin-top:14px">⬇ تصدير نصوص</h3>';
  h+=`<div class="ds-note">${texts} نص في المشروع — ASS بيحفظ الستايل والمواضع، SRT بيحفظ التوقيت بس.</div>`;
  h+='<div class="row" style="margin-top:6px"><button id="assGo">ASS</button><button id="srtGo">SRT</button></div>';
  el.insertAdjacentHTML("beforeend",h);
  const a=document.getElementById("assGo");
  if(a)a.onclick=()=>{try{exportNow()}catch(e){toast("التصدير فشل: "+e.message)}};
  const s=document.getElementById("srtGo");
  if(s)s.onclick=()=>{try{if(window.SRTX&&SRTX.exportNow)SRTX.exportNow()}catch(e){toast("التصدير فشل: "+e.message)}};
 });

 window.ASSX={build,exportNow,assTime,assColor};
})();
;
/* ==== sizeest.js ==== */
// ===== تقدير حجم التصدير =====
// بيحسب الحجم المتوقع من نفس البِت ريت اللي الإنكودر بيستخدمه فعلًا + مدة التصدير.
(function(){
 if(window.SZEST)return;
 function vbit(){return (S.w*S.h>1.5e6?10e6:6e6)*(window.QBR||1)}
 function abits(k){return k==="wav"?null:(k==="mp3"?192000:(k==="m4a"?192000:128000))}
 function fmt(b){
  return b>=1073741824?(b/1073741824).toFixed(2)+" جيجا":(b>=1048576?(b/1048576).toFixed(1)+" ميجا":Math.max(1,Math.round(b/1024))+" كيلو");
 }
 function estimate(k,D){
  D=Math.max(.05,+D||S.dur||1);
  if(k==="wav"){const bytes=Math.round(48000*2*2*D);return {bytes,k,D,v:0,a:null}}
  const v=(k==="mp3"||k==="m4a")?0:vbit();
  const a=abits(k)||128000;
  return {bytes:Math.round((v+a)/8*D),k,D,v,a};
 }
 function append(k,D){
  const el=document.getElementById("exInfo");if(!el)return;
  const base=String(el.textContent||"").split("\nالحجم المتوقع")[0];
  const r=estimate(k,D);
  const extra="\nالحجم المتوقع ≈ "+fmt(r.bytes)+(r.v?(" — فيديو "+Math.round(r.v/1000)+"k + صوت "+Math.round(r.a/1000)+"k"):" — صوت 48kHz استيريو");
  el.textContent=base+extra;
 }
 window.SZEST={estimate,append,fmt};
})();
;
/* ==== lutx.js ==== */
// ===== تصدير LUT (.cube) من التلوين =====
// بيبني شبكة 33×33×33، بيمرّرها على نفس شيدر التدريج (GRADE)، ويكتب ملف .cube.
(function(){
 if(window.LUTX)return;
 const N=33;

 function lattice(){
  const cv=document.createElement("canvas");
  cv.width=N;cv.height=N*N;
  const g=cv.getContext("2d");
  const img=g.createImageData(N,N*N);
  for(let b=0;b<N;b++)for(let gg=0;gg<N;gg++)for(let r=0;r<N;r++){
   const y=b*N+gg,i=(y*N+r)*4;
   img.data[i]=Math.round(r/(N-1)*255);
   img.data[i+1]=Math.round(gg/(N-1)*255);
   img.data[i+2]=Math.round(b/(N-1)*255);
   img.data[i+3]=255;
  }
  g.putImageData(img,0,0);
  return cv;
 }

 function build(gr){
  if(!window.GRADE)throw new Error("محرك التلوين مش متاح");
  if(!GRADE.has||!GRADE.has(gr))throw new Error("مفيش تلوين مطبّق على الكليب");
  const src=lattice();
  const out=GRADE.box(src,N,N*N,gr);
  if(!out)throw new Error("الشيدر مرجّعش نتيجة (WebGL مش متاح؟)");
  // كانفس الشيدر ويب جي إل — بننسخه على كانفس 2D عشان نقدر نقرأ البكسلات
  const flat=document.createElement("canvas");
  flat.width=N;flat.height=N*N;
  const fg=flat.getContext("2d",{willReadFrequently:true});
  fg.drawImage(out,0,0,N,N*N);
  const d=fg.getImageData(0,0,N,N*N).data;
  const lines=[];
  lines.push("# Goby mon — LUT من التلوين الحالي");
  lines.push("TITLE \"Goby mon grade\"");
  lines.push("LUT_3D_SIZE "+N);
  lines.push("DOMAIN_MIN 0.0 0.0 0.0");
  lines.push("DOMAIN_MAX 1.0 1.0 1.0");
  const f=v=>(v/255).toFixed(6);
  for(let b=0;b<N;b++)for(let gg=0;gg<N;gg++)for(let r=0;r<N;r++){
   const y=b*N+gg,i=(y*N+r)*4;
   lines.push(f(d[i])+" "+f(d[i+1])+" "+f(d[i+2]));
  }
  return {text:lines.join("\n")+"\n",size:N,count:N*N*N};
 }

 function exportNow(){
  const c=(typeof sel==="function")?sel():null;
  if(!c)return toast("اختار كليب الأول");
  let r;
  try{r=build(c.g)}catch(e){return toast(e.message)}
  const nm=((typeof cur!=="undefined"&&cur&&cur.name)?cur.name:"montage").replace(/[\\/:*?"<>|]+/g,"-").slice(0,60)||"montage";
  const u=URL.createObjectURL(new Blob([r.text],{type:"text/plain;charset=utf-8"}));
  const a=document.createElement("a");a.href=u;a.download=nm+"-grade.cube";a.click();
  setTimeout(()=>URL.revokeObjectURL(u),2000);
  toast("اتصدّر LUT: "+r.count+" نقطة ("+r.size+"³)");
  return r;
 }

 (window.INSP_AFTER=window.INSP_AFTER||[]).push(function(){
  const el=document.getElementById("insp");if(!el||el.querySelector("#lutBox"))return;
  const c=sel();
  if(!c||c.type!=="media")return;
  if(!window.GRADE)return;
  el.insertAdjacentHTML("beforeend",'<h3 style="margin-top:14px">⬇ تصدير LUT</h3><div class="ds-note">بيصدّر التلوين الحالي كملف .cube تستخدمه في برامج تانية (أو ترجّعه هنا).</div><div class="row" style="margin-top:6px"><button id="lutGo">تصدير .cube</button></div>');
  const b=document.getElementById("lutGo");
  if(b)b.onclick=()=>{try{exportNow()}catch(e){toast("فشل: "+e.message)}};
 });

 window.LUTX={build,exportNow,N};
})();
;
/* ==== scenedet.js ==== */
// ===== كشف المشاهد وتقسيم الفيديو (Auto-Cut) =====
// بياخد عيّنات فريمات من الفيديو (4 في الثانية)، بيبني بصمة ألوان صغيرة لكل
// عيّنة، ويقارن كل عيّنة باللي بعدها — الفرق الكبير = قطع مشهد.
// كود أصلي بتاعنا، من غير أي مكتبة خارجية.
(function(){
 if(window.SCENE)return;

 const GW=8,GH=6; // شبكة البصمة
 function sig(g,w,h){
  const s=new Array(GW*GH*3);
  const d=g.getImageData(0,0,w,h).data;
  for(let gy=0;gy<GH;gy++)for(let gx=0;gx<GW;gx++){
   let r=0,gg=0,b=0,n=0;
   const x0=Math.floor(gx*w/GW),x1=Math.floor((gx+1)*w/GW),y0=Math.floor(gy*h/GH),y1=Math.floor((gy+1)*h/GH);
   for(let y=y0;y<y1;y+=2)for(let x=x0;x<x1;x+=2){const i=(y*w+x)*4;r+=d[i];gg+=d[i+1];b+=d[i+2];n++}
   if(!n)n=1;
   const k=(gy*GW+gx)*3;s[k]=r/n;s[k+1]=gg/n;s[k+2]=b/n;
  }
  return s;
 }
 function diff(a,b){let s=0;for(let i=0;i<a.length;i++)s+=Math.abs(a[i]-b[i]);return s/a.length}

 function videoOf(c){
  const el=c.el;
  if(el&&el.tagName==="VIDEO")return el;
  if(c.src)return c.src;
  return null;
 }

 // بياخد قائمة أزمنة (بالثواني من بداية الملف) وبيرجّع بصمات
 async function sampleVideo(src,times){
  const v=document.createElement("video");
  v.muted=true;v.playsInline=true;v.preload="auto";v.crossOrigin="anonymous";
  v.src=(typeof src==="string")?src:src.currentSrc||src.src;
  await new Promise((res,rej)=>{v.onloadeddata=res;v.onerror=()=>rej(new Error("الفيديو مش بيتحمّل"));setTimeout(()=>rej(new Error("مهلة تحميل الفيديو")),15000)});
  const cv=document.createElement("canvas");cv.width=64;cv.height=36;
  const g=cv.getContext("2d",{willReadFrequently:true});
  const out=[];
  for(const t of times){
   await new Promise((res,rej)=>{
    let done=false;
    const ok=()=>{if(done)return;done=true;res()};
    v.onseeked=ok;
    try{v.currentTime=Math.max(0,Math.min((v.duration||1)-0.05,t))}catch(e){}
    setTimeout(ok,1200);
   });
   g.drawImage(v,0,0,64,36);
   out.push(sig(g,64,36));
  }
  try{v.removeAttribute("src");v.load()}catch(e){}
  return out;
 }

 // عيّنات من كانفس/صورة (لاختبار أو لعناصر مش فيديو)
 function sampleCanvas(el,times){
  const cv=document.createElement("canvas");cv.width=64;cv.height=36;
  const g=cv.getContext("2d",{willReadFrequently:true});
  return times.map(()=>{g.drawImage(el,0,0,64,36);return sig(g,64,36)});
 }

 // كشف القطع الحاد + الانتقال التدريجي (fade/dissolve):
 // الحاد = فرق خطوة واحدة فوق الحد. التدريجي = تغيّر كبير عبر نافذة زمنية
 // من غير أي خطوة كبيرة لوحدها (يعني تغيّر ناعم ومستمر).
 function findCuts(sigs,times,thr,minGap,opt){
  opt=opt||{};
  const n=sigs.length;if(n<2)return [];
  const d=new Array(n).fill(0);
  for(let i=1;i<n;i++)d[i]=diff(sigs[i-1],sigs[i]);
  const cand=[];
  for(let i=1;i<n;i++)if(d[i]>=thr)cand.push({t:(times[i-1]+times[i])/2,s:d[i]});
  if(opt.gradual!==false){
   const w=Math.max(2,Math.round((opt.winSec||1.2)/Math.max(.001,(times[1]-times[0])||.25)));
   for(let i=w;i<n-w;i++){
    const total=diff(sigs[i-w],sigs[i+w]);
    let localMax=0;for(let j=i-w+1;j<=i+w;j++)if(d[j]>localMax)localMax=d[j];
    if(total>=Math.max(18,thr*.7)&&localMax<thr){
     let bi=i,bv=d[i];for(let j=i-w+1;j<=i+w;j++)if(d[j]>bv){bv=d[j];bi=j}
     cand.push({t:times[bi],s:total});
    }
   }
  }
  cand.sort((a,b)=>a.t-b.t);
  const out=[];
  for(const c of cand){
   if(out.length&&c.t-out[out.length-1]<minGap)continue;
   out.push(c.t);
  }
  return out;
 }

 function splitAt(c,times){
  // times: أزمنة مطلقة على التايم لاين
  const ts=times.slice().sort((a,b)=>a-b).filter(t=>t>c.start+0.05&&t<c.start+c.dur-0.05);
  if(!ts.length)return [];
  snap();
  const inOff=c.p.in||0;
  const bounds=[c.start].concat(ts,[c.start+c.dur]);
  const out=[];
  for(let i=0;i<bounds.length-1;i++){
   const s=bounds[i],e=bounds[i+1];
   if(e-s<0.05)continue;
   const n=Object.assign({},c,{id:S.uid++,start:s,dur:e-s,p:Object.assign({},c.p,{in:inOff+(s-c.start)})});
   out.push(n);
  }
  S.clips=S.clips.filter(x=>x!==c).concat(out);
  S.sel=out[0]?out[0].id:null;
  buildTL();insp();req();
  return out;
 }

 async function analyze(c,opt){
  opt=opt||{};
  const sens=Math.max(0,Math.min(100,opt.sens===undefined?50:opt.sens));
  const thr=18+(100-sens)*0.72;      // 18 (حساس جدًا) → 90 (حساس قليل)
  const fps=Math.max(1,Math.min(8,opt.fps||4));
  const dur=c.dur||1,inOff=c.p.in||0;
  const n=Math.max(2,Math.min(240,Math.round(dur*fps)));
  const times=[];for(let i=0;i<n;i++)times.push(inOff+dur*i/Math.max(1,n-1));
  const src=videoOf(c);
  if(!src)throw new Error("العنصر مش فيديو");
  const sigs=await sampleVideo(src,times);
  const cutsFile=findCuts(sigs,times,thr,opt.minGap===undefined?0.5:opt.minGap,{gradual:opt.gradual,winSec:opt.winSec});
  const cutsTL=cutsFile.map(t=>c.start+(t-inOff));
  return {thr,cuts:cutsTL,samples:n,diffs:sigs.map((s,i)=>i?Math.round(diff(sigs[i-1],s)):0)};
 }

 async function run(c,opt){
  const r=await analyze(c,opt);
  if(!r.cuts.length)return Object.assign({},r,{clips:[]});
  const clips=splitAt(c,r.cuts);
  return Object.assign(r,{clips:clips.map(x=>({start:+x.start.toFixed(2),dur:+x.dur.toFixed(2),in:+(x.p.in||0).toFixed(2)}))});
 }

 let lastMsg="";
 (window.INSP_AFTER=window.INSP_AFTER||[]).push(function(){
  const el=document.getElementById("insp");if(!el||el.querySelector("#scBox"))return;
  const c=sel();
  if(!c||c.type!=="media")return;
  const isVid=(c.el&&c.el.tagName==="VIDEO")||c.src;
  el.insertAdjacentHTML("beforeend",'<h3 style="margin-top:14px">'+IG('scissors',14)+' كشف المشاهد</h3><div class="ds-note">بيحلّل الفيديو ويقسّمه عند كل تغيير مشهد. '+(isVid?'':'العنصر ده مش فيديو — الأداة محتاجة فيديو.')+'</div><label>الحساسية</label><input type="range" id="scSens" min="0" max="100" step="5" value="50"><div class="row" style="margin-top:6px"><button id="scGo" '+(isVid?'':'disabled')+'>تحليل وتقسيم</button></div><div id="scOut" class="ds-note" style="margin-top:6px">${lastMsg}</div>');
  const go=document.getElementById("scGo");
  const say=t=>{lastMsg=t;const n=document.getElementById("scOut");if(n)n.textContent=t};
  if(go)go.onclick=async()=>{
   say("بيحلّل…");
   try{
    const r=await run(c,{sens:+document.getElementById("scSens").value});
    say(r.cuts.length?("لقى "+r.cuts.length+" قطع — اتقسم لـ "+r.clips.length+" مقطع ("+r.samples+" عيّنة، حد الفرق "+Math.round(r.thr)+")"):("مفيش قطع فوق الحساسية دي ("+r.samples+" عيّنة) — جرّب حساسية أعلى"));
   }catch(e){say("فشل: "+e.message)}
  };
 });

 window.SCENE={analyze,run,splitAt,findCuts,sampleCanvas,sampleVideo,diff};
})();
;
/* ==== autocut.js ==== */
// ===== أوتو كات: نقطة واحدة =====
// زرار واحد على كليب الفيديو: كشف المشاهد + قص الصمت من صوت الكليب نفسه.
// وبيفضل فيه كل أداة لوحدها (قص الصمت للصوت، كشف المشاهد للفيديو).
// مش بيعيد كتابة أي منطق — بينادي silenceMap و SCENE الموجودين.
(function(){
 if(window.AUTOCUT)return;

 let lastMsg="";
 const say=t=>{lastMsg=t;const n=document.getElementById("acOut");if(n)n.textContent=t};
 const kindOf=c=>{
  if(!c)return null;
  if(c.type==="audio")return "audio";
  if(c.type==="media"){const el=c.el;if((el&&el.tagName==="VIDEO")||c.src)return "video";return "media"}
  return null;
 };

 async function autoCut(c,opt){
  opt=opt||{};
  const sens=opt.sens===undefined?50:opt.sens;
  const doSil=opt.silence!==false;
  const db=opt.db===undefined?-40:opt.db;
  const ms=opt.ms===undefined?0.4:opt.ms;
  const pad=(opt.pad===undefined?80:opt.pad)/1000;
  const inOff=c.p.in||0;

  // ١) كشف المشاهد
  let cuts=[];
  if(window.SCENE){
   const r=await SCENE.analyze(c,{sens,gradual:opt.gradual!==false,winSec:opt.winSec});
   cuts=r.cuts||[];
  }
  const bounds=[c.start].concat(cuts.filter(t=>t>c.start+.05&&t<c.start+c.dur-.05),[c.start+c.dur]);
  const segs=[];
  for(let i=0;i<bounds.length-1;i++){const s=bounds[i],e=bounds[i+1];if(e-s>.05)segs.push({start:s,dur:e-s,in:inOff+(s-c.start)})}

  // ٢) صوت الكليب نفسه
  let buf=null;
  if(c.type==="media"){
   try{buf=c.abuf||c._abuf0||(window.ensureMediaAudio?await ensureMediaAudio(c):null)}catch(e){buf=null}
  }

  // ٣) بناء المقاطع النهائية
  snap();
  const out=[];let cur=c.start,silentDropped=0;
  for(const sg of segs){
   let spans=[[sg.in,sg.in+sg.dur]];
   if(doSil&&buf&&window.silenceMap){
    try{
     const fake=Object.assign({},c,{buf:buf,p:Object.assign({},c.p,{in:0}),dur:buf.duration});
     const loud=silenceMap(fake,db,ms)||[];
     const cl=loud.map(([s,e])=>[Math.max(s,sg.in),Math.min(e,sg.in+sg.dur)]).filter(([s,e])=>e-s>.03);
     if(cl.length)spans=cl.map(([s,e])=>[Math.max(sg.in,s-pad),Math.min(sg.in+sg.dur,e+pad)]).filter(([s,e])=>e-s>.05);
     else {silentDropped++;spans=[]}
    }catch(e){}
   }
   for(const [s,e] of spans){
    const dur=e-s;if(dur<.05)continue;
    out.push(Object.assign({},c,{id:S.uid++,start:cur,dur:dur,p:Object.assign({},c.p,{in:s})}));
    cur+=dur;
   }
  }
  if(!out.length)return {cuts:cuts.length,clips:0,before:c.dur,after:0,silentDropped};

  S.clips=S.clips.filter(x=>x!==c).concat(out);
  S.sel=out[0].id;buildTL();insp();req();
  return {cuts:cuts.length,clips:out.length,before:c.dur,after:out.reduce((s,x)=>s+x.dur,0),silentDropped};
 }

 function acBuild(){
  const el=document.getElementById("insp");if(!el)return;
  const c=sel();
  const k=kindOf(c);
  // الكروت القديمة بتتشال — مصدر واحد لكل أداة
  const o1=el.querySelector("#acut");if(o1)o1.remove();
  const o2=el.querySelector("#scBox");if(o2)o2.remove();
  if(!k||el.querySelector("#acBox"))return;

  let h='<div id="acBox"><h3 style="margin-top:14px">'+IG('scissors',14)+' أوتو كات</h3>';
  if(k==="audio"){
   h+='<div class="ds-note">بيشيل الصمت من كليب الصوت ويلزق الكلام ورا بعضه.</div>';
   h+='<div class="row"><div><label>حد الصمت (dB)</label><input type="number" id="acDb" value="-40" min="-70" max="-15"></div><div><label>أقل مدة صمت (ث)</label><input type="number" id="acMs" value="0.4" step="0.1" min="0.1"></div><div><label>هامش قبل/بعد (مللي ث)</label><input type="number" id="acPad" value="80" step="10" min="0" max="2000"></div></div>';
   h+='<button id="acGo" style="width:100%;margin-top:8px">قص الصمت</button>';
   h+='<button id="acAll" style="width:100%;margin-top:6px">قص الصمت للتايم لاين كله</button>';
  }else if(k==="video"){
   h+='<div class="ds-note">بيقسّم الفيديو عند كل تغيير مشهد، وبعدها بيشيل الصمت من صوت الكليب نفسه ويلزق الكلام ورا بعضه.</div>';
   h+='<label>حساسية كشف المشاهد</label><input type="range" id="acSens" min="0" max="100" step="5" value="50">';
   h+='<label><input type="checkbox" id="acSil" checked style="width:auto"> شيل الصمت كمان (من صوت الفيديو)</label>';
   h+='<div class="row"><div><label>حد الصمت (dB)</label><input type="number" id="acDb" value="-40" min="-70" max="-15"></div><div><label>أقل مدة صمت (ث)</label><input type="number" id="acMs" value="0.4" step="0.1" min="0.1"></div><div><label>هامش قبل/بعد (مللي ث)</label><input type="number" id="acPad" value="80" step="10" min="0" max="2000"></div></div>';
   h+='<label><input type="checkbox" id="acGrad" checked style="width:auto"> كشف الانتقالات التدريجية (fade/dissolve)</label>';
   h+='<div class="row" style="margin-top:8px"><button id="acGo">أوتو كات</button><button id="acSc">كشف مشاهد بس</button></div>';
  }else{
   h+='<div class="ds-note">الأداة دي بتشتغل على كليب صوت (قص الصمت) أو كليب فيديو (كشف المشاهد + قص الصمت). العنصر المحدد مش واحد منهم.</div>';
  }
  h+=`<div id="acOut" class="ds-note" style="margin-top:6px">${lastMsg}</div></div>`;
  el.insertAdjacentHTML("beforeend",h);

  const val=id=>{const e=document.getElementById(id);return e?e.value:undefined};
  const chk=id=>{const e=document.getElementById(id);return e?e.checked:false};

  const go=document.getElementById("acGo");
  if(go)go.onclick=async()=>{
   if(k==="audio"){
    try{
     const before=S.clips.filter(x=>x.type==="audio").length;
     await autoSilence(c,+(val("acDb")||-40),+(val("acMs")||0.4),+(val("acPad")==null?80:+val("acPad")),false);
     const after=S.clips.filter(x=>x.type==="audio");
     if(after.length!==before)say("قص الصمت: "+after.length+" مقطع · المدة بقت "+after.reduce((s,x)=>s+x.dur,0).toFixed(2)+" ث");
    }catch(e){say("فشل: "+e.message)}
    return;
   }
   say("بيحلّل…");
   try{
    const r=await autoCut(c,{sens:+(val("acSens")||50),silence:chk("acSil"),db:+(val("acDb")||-40),ms:+(val("acMs")||0.4),pad:+(val("acPad")==null?80:+val("acPad")),gradual:chk("acGrad")});
    if(!r.clips)return say("مفيش حاجة اتقسمت — جرّب حساسية أعلى");
    say("أوتو كات: "+r.cuts+" قطع مشهد · "+r.clips+" مقطع · المدة "+(+r.before.toFixed(2))+" → "+(+r.after.toFixed(2))+" ث"+(r.silentDropped?(" · "+r.silentDropped+" مقطع صامت اتشال"):""));
   }catch(e){say("فشل: "+e.message)}
  };

  const allB=document.getElementById("acAll");
  if(allB)allB.onclick=async()=>{
   try{
    const keep=(S.clips||[]).filter(x=>x.type==="audio"||(x.type==="media"&&(x.abuf||x._abuf0))).length;
    if(!keep)return say("مفيش كليب صوت على التايم لاين");
    const before=(S.clips||[]).filter(x=>x.type==="audio").reduce((s,x)=>s+x.dur,0);
    await autoSilence(c,+(val("acDb")||-40),+(val("acMs")||0.4),(val("acPad")==null?80:+val("acPad")),true);
    const after=(S.clips||[]).filter(x=>x.type==="audio");
    say("التايم لاين كله: "+after.length+" مقطع · المدة "+before.toFixed(2)+" → "+after.reduce((s,x)=>s+x.dur,0).toFixed(2)+" ث");
   }catch(e){say("فشل: "+e.message)}
  };

  const sc=document.getElementById("acSc");
  if(sc)sc.onclick=async()=>{
   say("بيحلّل…");
   try{
    const r=await SCENE.run(c,{sens:+(val("acSens")||50),gradual:chk("acGrad")});
    say(r.cuts.length?("كشف مشاهد: "+r.cuts.length+" قطع — "+r.clips.length+" مقطع"):("مفيش قطع فوق الحساسية دي ("+r.samples+" عيّنة)"));
   }catch(e){say("فشل: "+e.message)}
  };
 }
 const _insp0=insp;
 window.insp=function(){_insp0();try{acBuild()}catch(e){}};
 try{const _h=document.getElementById("insp");if(_h)new MutationObserver(function(){try{acBuild()}catch(e){}}).observe(_h,{childList:true,subtree:true})}catch(e){}

 window.AUTOCUT={autoCut,kindOf};
})();
;
/* ==== beats.js ==== */
// ===== كشف النبض (Beat detection) → علامات على التايم لاين =====
// بيحسب غلاف الطاقة كل 10ms، بيشتق «تدفق» (flux) = الزيادة الموجبة، وبيعتبر
// أي قمة أعلى من متوسط محلي × عتبة = نبضة. الـBPM من وسيط المسافات بين النبضات.
// كود أصلي بتاعنا، من غير أي مكتبة.
(function(){
 if(window.BEATS)return;

 function envelope(buf){
  const d=buf.getChannelData(0),sr=buf.sampleRate||48000,hop=Math.round(sr*.01);
  const n=Math.max(1,Math.floor(d.length/hop));
  const e=new Float32Array(n);
  for(let i=0;i<n;i++){
   let s=0;
   for(let j=0;j<hop;j+=4){const v=d[i*hop+j];s+=v*v}
   e[i]=Math.sqrt(s/(hop/4));
  }
  return {e,rate:sr/hop};
 }

 function detect(buf,opt){
  opt=opt||{};
  const sens=Math.max(0,Math.min(100,opt.sens===undefined?50:opt.sens));
  const k=2.6-sens*0.012;               // 2.6 (حساس قليل) → 1.4 (حساس عالي)
  const {e,rate}=envelope(buf);
  const flux=new Float32Array(e.length);
  for(let i=1;i<e.length;i++)flux[i]=Math.max(0,e[i]-e[i-1]);
  const w=Math.max(3,Math.round(rate*.3));
  const onsets=[];
  let peak=0;for(let i=0;i<e.length;i++)if(e[i]>peak)peak=e[i];
  const floor=Math.max(.01,peak*.12);
  for(let i=1;i<e.length;i++){
   let sum=0,c=0,esum=0;
   for(let j=Math.max(0,i-w);j<Math.min(e.length,i+w);j++){sum+=flux[j];esum+=e[j];c++}
   const mean=sum/Math.max(1,c),emean=esum/Math.max(1,c);
   // لازم يكون فيه قفزة طاقة محلية فعلية (مش بس تدفق عالي زي الضوضاء المستمرة)
   if(flux[i]>mean*k&&flux[i]>.008&&e[i]>floor&&e[i]>emean*1.12){
    const t=i/rate;
    if(!onsets.length||t-onsets[onsets.length-1]>(opt.minGap||.12))onsets.push(t);
   }
  }
  let bpm=0;
  if(onsets.length>3){
   const iv=[];
   for(let i=1;i<onsets.length;i++)iv.push(onsets[i]-onsets[i-1]);
   iv.sort((a,b)=>a-b);
   const med=iv[Math.floor(iv.length/2)];
   if(med>.2&&med<1.2)bpm=Math.round(60/med);
  }
  return {onsets,bpm,count:onsets.length,peak};
 }

 function bufFor(c){
  if(!c)return null;
  if(c.type==="audio")return (window.bufferOf?bufferOf(c):c.buf)||null;
  return c.abuf||c.buf||null;
 }

 function apply(c,opt){
  const buf=bufFor(c);
  if(!buf)return {err:"مفيش صوت في العنصر ده"};
  const r=detect(buf,opt);
  if(!r.count)return {err:"ملقاش نبضات — جرّب حساسية أعلى"};
  if(!window.EDIT4||!EDIT4.add)return {err:"نظام العلامات مش متاح"};
  const inOff=c.p&&c.p.in||0;
  let added=0;
  for(const t of r.onsets){
   const tl=c.start+(t-inOff);
   if(tl<0||tl>c.start+c.dur)continue;
   EDIT4.add(tl,"نبضة");
   added++;
  }
  return {added,bpm:r.bpm,count:r.count};
 }

 (window.INSP_AFTER=window.INSP_AFTER||[]).push(function(){
  const el=document.getElementById("insp");if(!el||el.querySelector("#btBox"))return;
  const c=sel();
  if(!c||(c.type!=="audio"&&c.type!=="media"))return;
  if(!bufFor(c))return;
  el.insertAdjacentHTML("beforeend",'<div id="btBox"><h3 style="margin-top:14px">'+IG('drum',14)+' كشف النبض</h3><div class="ds-note">بيحلّل صوت العنصر ويحط علامة على كل نبضة (تقدر تنقلها أو تحذفها زي أي علامة).</div><label>الحساسية</label><input type="range" id="btSens" min="0" max="100" step="5" value="50"><div class="row" style="margin-top:6px"><button id="btGo">حط علامات على النبضات</button></div><div id="btOut" class="ds-note" style="margin-top:6px"></div></div>');
  const go=document.getElementById("btGo");
  if(go)go.onclick=()=>{
   const out=document.getElementById("btOut");
   try{
    const r=apply(c,{sens:+document.getElementById("btSens").value});
    out.textContent=r.err?r.err:("اتحطت "+r.added+" علامة"+(r.bpm?(" · الإيقاع ~"+r.bpm+" BPM"):"")+" (من "+r.count+" نبضة)");
   }catch(e){out.textContent="فشل: "+e.message}
  };
 });

 window.BEATS={detect,apply,bufFor};
})();
;
/* ==== noise.js ==== */
// ===== تقليل ضوضاء الصوت (Noise reduction) =====
// طرح طيفي (spectral subtraction) بكود أصلي: FFT راديکس-2 بتاعنا، نافذة Hann،
// تداخل 75% (hop = N/4)، تقدير بصمة الضوضاء من أهدأ الإطارات (أو من مقطع تحدده)،
// وبوابة ربح لكل بنّد مع تنعيم زمني/ترددي عشان «الموسيقى المعدنية» تقل.
// مفيش أي مكتبة خارجية.
(function(){
 if(window.NR)return;

 function makeFFT(n){
  const levels=Math.round(Math.log(n)/Math.LN2);
  const rev=new Uint32Array(n);
  for(let i=0;i<n;i++){let r=0;for(let b=0;b<levels;b++)r|=((i>>b)&1)<<(levels-1-b);rev[i]=r}
  const half=n>>1,cos=new Float32Array(half),sin=new Float32Array(half);
  for(let i=0;i<half;i++){cos[i]=Math.cos(2*Math.PI*i/n);sin[i]=Math.sin(2*Math.PI*i/n)}
  return function(re,im,inv){
   for(let i=0;i<n;i++){const j=rev[i];if(j>i){let t=re[i];re[i]=re[j];re[j]=t;t=im[i];im[i]=im[j];im[j]=t}}
   for(let size=2;size<=n;size<<=1){
    const h=size>>1,step=n/size;
    for(let i=0;i<n;i+=size){
     for(let j=0,k=0;j<h; j++,k+=step){
      const c=cos[k],s=inv?sin[k]:-sin[k];
      const a=i+j,b=a+h;
      const tr=re[b]*c-im[b]*s, ti=re[b]*s+im[b]*c;
      re[b]=re[a]-tr; im[b]=im[a]-ti; re[a]+=tr; im[a]+=ti;
     }
    }
   }
   if(inv){for(let i=0;i<n;i++){re[i]/=n;im[i]/=n}}
  }
 }

 const N=1024, HOP=256, BINS=(N>>1)+1;
 const WIN=(()=>{const w=new Float32Array(N);for(let i=0;i<N;i++)w[i]=0.5-0.5*Math.cos(2*Math.PI*i/N);return w})();
 const FFT=makeFFT(N);

 // بصمة الضوضاء: متوسط المقدار لكل بنّد في أهدأ الإطارات
 function profileOf(data,sr,range){
  const nF=Math.max(1,Math.floor((data.length-N)/HOP)+1);
  const from=range?Math.max(0,Math.floor(range[0]*sr)):0;
  const to=range?Math.min(data.length,Math.ceil(range[1]*sr)):data.length;
  const re=new Float32Array(N),im=new Float32Array(N);
  const mags=[];const energy=new Float32Array(nF);
  for(let f=0;f<nF;f++){
   const off=f*HOP;if(off+N>data.length)break;
   if(off+N<from||off>to)continue;
   let e=0;
   for(let i=0;i<N;i++){re[i]=data[off+i]*WIN[i];im[i]=0;e+=re[i]*re[i]}
   energy[f]=e;
   FFT(re,im,false);
   const m=new Float32Array(BINS);
   for(let k=0;k<BINS;k++)m[k]=Math.sqrt(re[k]*re[k]+im[k]*im[k]);
   mags.push({f,m});
  }
  if(!mags.length)return null;
  const prof=new Float32Array(BINS);
  if(range){
   for(const it of mags)for(let k=0;k<BINS;k++)prof[k]+=it.m[k];
   for(let k=0;k<BINS;k++)prof[k]/=mags.length;
   return prof;
  }
  // أهدأ 20% من الإطارات = الضوضاء الخلفية
  const sorted=mags.slice().sort((a,b)=>energy[a.f]-energy[b.f]);
  const take=Math.max(1,Math.round(sorted.length*0.2));
  for(let i=0;i<take;i++)for(let k=0;k<BINS;k++)prof[k]+=sorted[i].m[k];
  for(let k=0;k<BINS;k++)prof[k]/=take;
  return prof;
 }

 // التنفيذ الفعلي على قناة واحدة
 function channel(data,prof,alpha,floorAmt,dst,acc){
  const nF=Math.max(1,Math.floor((data.length-N)/HOP)+1);
  const re=new Float32Array(N),im=new Float32Array(N);
  const gPrev=new Float32Array(BINS);
  for(let f=0;f<nF;f++){
   const off=f*HOP;if(off+N>data.length)break;
   for(let i=0;i<N;i++){re[i]=data[off+i]*WIN[i];im[i]=0}
   FFT(re,im,false);
   const g=new Float32Array(BINS);
   for(let k=0;k<BINS;k++){
    const m=Math.sqrt(re[k]*re[k]+im[k]*im[k]);
    let v=m>1e-9?Math.max(floorAmt,(m-alpha*prof[k])/m):floorAmt;
    if(v>1)v=1;
    // تنعيم ترددي (3 بنّدات)
    g[k]=v;
    gPrev[k]=0.55*gPrev[k]+0.45*v;   // تنعيم زمني: يقلل الموسيقى المعدنية
   }
   for(let k=1;k<BINS-1;k++){const sm=(gPrev[k-1]+2*gPrev[k]+gPrev[k+1])/4;g[k]=sm}
   g[0]=gPrev[0];g[BINS-1]=gPrev[BINS-1];
   for(let k=0;k<BINS;k++){
    re[k]*=g[k];im[k]*=g[k];
    if(k>0&&k<N-k){re[N-k]*=g[k];im[N-k]*=g[k]}
   }
   FFT(re,im,true);
   for(let i=0;i<N;i++){
    const p=off+i;if(p>=dst.length)break;
    dst[p]+=re[i]*WIN[i];
    acc[p]+=WIN[i]*WIN[i];
   }
  }
 }

 async function reduce(buf,opt,onProg){
  opt=opt||{};
  const amt=Math.max(0,Math.min(100,opt.amount===undefined?60:opt.amount));
  const alpha=1.0+(amt/100)*1.7;         // 1.0 → 2.7 قوة الطرح
  const floorAmt=0.20-(amt/100)*0.17;    // .20 → .03 أرضية الربح
  const out=new AudioBuffer({length:buf.length,numberOfChannels:buf.numberOfChannels,sampleRate:buf.sampleRate});
  const prof=opt.profile||profileOf(buf.getChannelData(0),buf.sampleRate,opt.range||null);
  if(!prof)return {err:"مفيش بيانات كفاية لتحليل الضوضاء"};
  const t0=(typeof performance!=="undefined"&&performance.now)?performance.now():Date.now();
  for(let ch=0;ch<buf.numberOfChannels;ch++){
   const dst=out.getChannelData(ch),acc=new Float32Array(buf.length);
   channel(buf.getChannelData(ch),prof,alpha,floorAmt,dst,acc);
   for(let i=0;i<dst.length;i++){const a=acc[i];dst[i]=a>1e-6?dst[i]/a:dst[i]}
   if(onProg)onProg((ch+1)/buf.numberOfChannels);
   await new Promise(r=>setTimeout(r,0));   // نسيب الواجهة تتنفس
  }
  const ms=((typeof performance!=="undefined"&&performance.now)?performance.now():Date.now())-t0;
  return {buf:out,ms:Math.round(ms),alpha:Math.round(alpha*100)/100,floor:Math.round(floorAmt*100)/100};
 }

 function bufFor(c){
  if(!c)return null;
  if(c.type==="audio")return (window.bufferOf?bufferOf(c):c.buf)||null;
  return c.abuf||c.buf||null;
 }

 // قياس بسيط: مستوى الضوضاء في أهدأ 20% مقابل أعلى 20% (RMS)
 function levels(b){
  if(!b)return null;
  const d=b.getChannelData(0),w=Math.max(1,Math.round(b.sampleRate*0.05));
  const arr=[];
  for(let i=0;i+w<=d.length;i+=w){let s=0;for(let j=0;j<w;j++)s+=d[i+j]*d[i+j];arr.push(Math.sqrt(s/w))}
  if(!arr.length)return null;
  arr.sort((a,b)=>a-b);
  const q=(p)=>arr[Math.min(arr.length-1,Math.floor(arr.length*p))];
  const db=x=>x>0?Math.round(20*Math.log10(x)*10)/10:-120;
  return {noiseDb:db(q(.2)),loudDb:db(q(.95))};
 }

 async function apply(c,opt){
  const b=bufFor(c);
  if(!b)return {err:"مفيش صوت في العنصر ده"};
  const before=levels(b);
  const r=await reduce(b,opt);
  if(r.err)return r;
  snap();
  if(c.type==="audio"){c.buf=r.buf;c.rb=null;c.p.nr=opt&&opt.amount!==undefined?opt.amount:60}
  else {c.abuf=r.buf;c.p.nr=opt&&opt.amount!==undefined?opt.amount:60}
  const after=levels(r.buf);
  return {ms:r.ms,alpha:r.alpha,floor:r.floor,before,after,restore:true};
}

 // بعد ما المشروع يفتح ويعمل ديكود للصوت، نعيد تطبيق التقليل على الكليبات اللي كانت متقفلة
 async function reapplyAll(){
  if(typeof S==="undefined"||!S||!S.clips)return 0;
  let n=0;
  for(const c of S.clips){
   const amt=c.p&&c.p.nr;
   if(!amt||c._nrDone)continue;
   const b=bufFor(c);if(!b)continue;
   c._nrDone=1;
   try{
    const r=await reduce(b,{amount:amt});
    if(r.err)continue;
    if(c.type==="audio"){c.buf=r.buf;c.rb=null}else{c.abuf=r.buf}
    n++;
   }catch(e){}
  }
  if(n){try{buildTL();req()}catch(e){}}
  return n;
 }

 window.NR={reduce,apply,levels,profileOf,reapplyAll};

 (window.INSP_AFTER=window.INSP_AFTER||[]).push(function(){
  const el=document.getElementById("insp");if(!el||el.querySelector("#nrBox"))return;
  const c=(typeof sel==="function")?sel():null;
  if(!c||(c.type!=="audio"&&c.type!=="media"))return;
  if(!bufFor(c))return;
  el.insertAdjacentHTML("beforeend",'<div id="nrBox"><h3 style="margin-top:14px">'+IG('speaker',14)+' تقليل ضوضاء الصوت</h3><div class="ds-note">بيشيل الهسيس/الدوشة من صوت العنصر بطرح طيفي، من غير ما يغيّر الصورة. بيشتغل على الصوت المدمج في الفيديو كمان.</div><label>قوة التنقية <span id="nrAmtV">60</span></label><input type="range" id="nrAmt" min="0" max="100" step="5" value="60"><div class="row" style="margin-top:6px"><button id="nrGo">نقّي الصوت</button><button id="nrChk" class="ds-btn">قِس الضوضاء</button></div><div id="nrOut" class="ds-note" style="margin-top:6px"></div></div>');
  const amtEl=document.getElementById("nrAmt"),amtV=document.getElementById("nrAmtV");
  if(amtEl)amtEl.oninput=()=>{amtV.textContent=amtEl.value};
  const out=document.getElementById("nrOut");
  const chk=document.getElementById("nrChk");
  if(chk)chk.onclick=()=>{
   const l=levels(bufFor(c));
   out.textContent=l?("الضوضاء الحالية ~"+l.noiseDb+" dB · أعلى مستوى ~"+l.loudDb+" dB (الفرق "+(Math.round((l.loudDb-l.noiseDb)*10)/10)+" dB)"):"مفيش صوت";
  };
  const go=document.getElementById("nrGo");
  if(go)go.onclick=async()=>{
   go.disabled=true;out.textContent="جاري التنقية…";
   try{
    const r=await apply(c,{amount:+amtEl.value});
    if(r.err){out.textContent=r.err}
    else{
     out.textContent="اتنقّى في "+r.ms+"ms · الضوضاء "+(r.before?r.before.noiseDb:"?")+" → "+(r.after?r.after.noiseDb:"?")+" dB · الفرق "+(r.before&&r.after?Math.round((r.after.loudDb-r.after.noiseDb)*10)/10:"?")+" dB (Ctrl+Z للرجوع)";
     try{req()}catch(e){}
    }
   }catch(e){out.textContent="فشل: "+e.message}
   go.disabled=false;
  };
 });
})();
;
/* ==== remux.js ==== */
// ===== تصدير حاويات إضافية: MOV و MKV =====
// بنصدّر MP4 (H.264/AAC) بالمسار السريع، وبعدين نحول الحاوية بس (stream copy)
// عن طريق ffmpeg.wasm المُجهّز عندنا — من غير إعادة ترميز، فالجودة زي ما هي
// والوقت ثواني. الكود الأصلي بتاعنا؛ ffmpeg.wasm أصل خارجي مذكور في الكريدتس.
(function(){
 if(window.REMUX)return;

 const MIME={mov:"video/quicktime",mkv:"video/x-matroska"};

 // نمسك الملف اللي التصدير السريع بيطلعه بدل ما ينزّله على طول
 const _dl=window.deliverBlob;
 window.deliverBlob=async function(b,e){
  if(window.__captureExport){const f=window.__captureExport;window.__captureExport=null;f({blob:b,ext:e});return}
  return _dl(b,e);
 };

 async function convert(blob,kind){
  if(!window.FFIMP)throw new Error("محرك ffmpeg مش محمّل");
  const msg=m=>{try{expProg(m)}catch(e){}};
  const f=await FFIMP.load(msg);
  const ts=Date.now(),inn="rmx_in_"+ts+".mp4",out="rmx_out_"+ts+"."+kind;
  const prog=({progress})=>{if(progress>0&&progress<=1)msg("تحويل الحاوية… "+Math.round(progress*100)+"%")};
  f.on("progress",prog);
  try{
   await f.writeFile(inn,new Uint8Array(await blob.arrayBuffer()));
   // MOV: الفيديو بيتنسخ زي ما هو، والصوت بيتعاد ترميزه AAC لأن ffmpeg بيفشل
   // في نسخ صوت MP4 (esds) جوه حاوية MOV. MKV بينسخ الاتنين زي ما هما.
   const args=kind==="mov"
    ?["-i",inn,"-c:v","copy","-c:a","aac","-b:a","192k","-movflags","+faststart","-f","mov","-y",out]
    :["-i",inn,"-c:v","copy","-c:a","aac","-b:a","192k","-f","matroska","-y",out];
   const rc=await f.exec(args);
   if(rc!==0)throw new Error("ffmpeg exit "+rc);
   const d=await f.readFile(out);
   return {blob:new Blob([d.buffer],{type:MIME[kind]||"application/octet-stream"}),ext:kind,bytes:d.length};
  }finally{
   f.off("progress",prog);
   for(const n of [inn,out]){try{await f.deleteFile(n)}catch(e){}}
  }
 }

 async function aacFix(blob){
  if(!window.FFIMP)throw new Error("محرك ffmpeg مش محمّل");
  const msg=m=>{try{expProg(m)}catch(e){}};
  const f=await FFIMP.load(msg);
  const ts=Date.now(),inn="aac_in_"+ts+".mp4",out="aac_out_"+ts+".mp4";
  const prog=({progress})=>{if(progress>0&&progress<=1)msg("تحويل الصوت لـ AAC… "+Math.round(progress*100)+"%")};
  f.on("progress",prog);
  try{
   await f.writeFile(inn,new Uint8Array(await blob.arrayBuffer()));
   const rc=await f.exec(["-i",inn,"-c:v","copy","-c:a","aac","-b:a","192k","-movflags","+faststart","-f","mp4","-y",out]);
   if(rc!==0)throw new Error("ffmpeg exit "+rc);
   const d=await f.readFile(out);
   return new Blob([d.buffer],{type:"video/mp4"});
  }finally{
   f.off("progress",prog);
   for(const n of [inn,out]){try{await f.deleteFile(n)}catch(e){}}
  }
 }

 async function exportAs(kind,opts){
  opts=opts||{};
  if(typeof fastExport!=="function")throw new Error("التصدير السريع مش متاح");
  let cap;const got=new Promise(r=>cap=r);
  window.__captureExport=cap;
  let ok=false;
  try{ok=await fastExport(Object.assign({},opts,{container:"mp4"}))}
  finally{window.__captureExport=null}
  if(ok!==true)throw new Error("التصدير السريع (WebCodecs) مش مدعوم على الجهاز ده");
  const r=await got;
  if(!r||!r.blob)throw new Error("مفيش ملف اتولد من التصدير");
  return await convert(r.blob,kind);
 }

 window.REMUX={convert,exportAs,aacFix};
})();
;
/* ==== freeze.js ==== */
// ===== فريز فريم (Freeze frame) =====
// بياخد الفريم اللي المؤشر واقف عليه من كليب الفيديو، يحوّله صورة، ويحطه كليب
// بمدة تختارها في نفس المكان — والتايم لاين بيتزحلق بعده عشان المزامنة تفضل مظبوطة.
// كود أصلي، مفيش مكتبات.
(function(){
 if(window.FREEZE)return;

 async function grab(c){
  const el=c.el;
  if(!el||el.tagName!=="VIDEO")return null;
  const lt=S.t-c.start;
  const sp=c.p.speed||1;
  const want=c.p.rev?(c.p.in||0)+Math.max(0,c.dur-lt)*sp:(lt*sp)+(c.p.in||0);
  if(Math.abs(el.currentTime-want)>.05){
   await new Promise(r=>{let done=false;const f=()=>{if(!done){done=true;el.removeEventListener("seeked",f);r()}};
    el.addEventListener("seeked",f);el.currentTime=want;setTimeout(f,900)});
  }
  // الفيديو ممكن يكون لسه ما فكّش الفريم بعد السيك: نستنى بيانات حقيقية ونتأكد إن الصورة مش سودة
  if(el.readyState<2){await new Promise(function(r){var d=false;var f=function(){if(!d){d=true;r()}};el.addEventListener("loadeddata",f,{once:true});setTimeout(f,2000)})}
  const w=el.videoWidth||S.w,h=el.videoHeight||S.h;
  if(!w||!h)return null;
  const cv2=document.createElement("canvas");cv2.width=w;cv2.height=h;
  const g2=cv2.getContext("2d");
  for(let k=0;k<5;k++){
   g2.drawImage(el,0,0,w,h);
   // فريم سودا معناها إن الفيديو لسه ما جابش الصورة — نستنى شوية ونجرب تاني
   let bright=0;try{const d2=g2.getImageData(0,0,Math.min(w,80),Math.min(h,80)).data;for(let i2=0;i2<d2.length;i2+=4)bright+=d2[i2]+d2[i2+1]+d2[i2+2]}catch(e){bright=999}
   if(bright>300){const im=new Image();im.src=cv2.toDataURL("image/png");try{await im.decode()}catch(e){}return im}
   await new Promise(function(r){setTimeout(r,180)});
  }
  return null;
 }

 async function freeze(c,dur){
  c=c||(typeof sel==="function"?sel():null);
  if(!c||c.type!=="media")return {err:"اختار كليب فيديو الأول"};
  if(!c.el||c.el.tagName!=="VIDEO")return {err:"الفريز بيشتغل على كليب فيديو"};
  const lt=S.t-c.start;
  if(lt<0.01||lt>c.dur-0.01)return {err:"حط المؤشر جوه الكليب (مش على أوله أو آخره)"};
  const d=Math.max(0.1,Math.min(30,dur||2));
  const im=await grab(c);
  if(!im)return {err:"مش قادر آخد الفريم من الفيديو"};
  const at=S.t;
  snap();
  const name="فريز "+new Date().toLocaleTimeString("ar-EG");
  S.media.push({name,kind:"image",el:im,th:thumb((x,s)=>x.drawImage(im,0,0,s,s))});
  // نقسم الكليب عند المؤشر (الدالة split الموجودة في المحرر)
  const before=S.clips.length;
  if(typeof split==="function")split();
  // بعد القسمة: الكليب الأصلي بقى الجزء الشمال، والجزء اليمين كليب جديد
  for(const x of S.clips)if(x.start>=at-0.001)x.start+=d;
  addClip({type:"media",track:c.track,kind:"image",name,el:im,start:at,dur:d,p:{fit:c.p&&c.p.fit?c.p.fit:"cover",kb:false,vol:0,mute:true}});
  S.dur=Math.max(S.dur,at+d);
  S.sel=c.id;   // نرجّع التحديد لكليب الفيديو عشان كارت الفريز يفضل ظاهر
  buildTL();insp();req();
  return {ok:1,dur:d,at,name,clips:S.clips.length};
 }

 window.FREEZE={freeze};

 (window.INSP_AFTER=window.INSP_AFTER||[]).push(function(){
  const el=document.getElementById("insp");if(!el||el.querySelector("#fzBox"))return;
  const c=(typeof sel==="function")?sel():null;
  if(!c||c.type!=="media"||!c.el||c.el.tagName!=="VIDEO")return;
  el.insertAdjacentHTML("beforeend",'<div id="fzBox"><h3 style="margin-top:14px">'+IG('snow',14)+' فريز فريم</h3><div class="ds-note">بياخد الفريم اللي المؤشر واقف عليه ويحطه كليب ثابت بالمدة اللي تحددها، والتايم لاين بيتزحلق بعده.</div><label>مدة الفريز (ثواني)</label><input class="ds-in" id="fzDur" type="number" min="0.1" max="30" step="0.1" value="2"><div class="row" style="margin-top:6px"><button id="fzGo">اعمل فريز فريم</button></div><div id="fzOut" class="ds-note" style="margin-top:6px"></div></div>');
  const go=document.getElementById("fzGo");
  if(go)go.onclick=async()=>{
   const out=document.getElementById("fzOut");go.disabled=true;out.textContent="بياخد الفريم…";
   try{
    const dv=+document.getElementById("fzDur").value;
    const r=await freeze(c,dv);
    // الفريز بيعيد بناء المفتش، فالرسالة بتتحط في الكارت الجديد
    try{if(typeof insp==="function")insp()}catch(e){}
    const o2=document.getElementById("fzOut")||out;
    o2.textContent=r.err?r.err:("اتعمل فريز "+r.dur+" ث عند "+r.at.toFixed(2)+" ث — بقى عندك "+r.clips+" كليب");
    const g2=document.getElementById("fzGo");
    if(g2){g2.disabled=false;g2.onclick=()=>{document.getElementById("fzDur").value=dv;document.getElementById("fzGo").click()}}
    const b2=document.getElementById("fzBox");if(b2)b2.scrollIntoView({block:"center"});
   }catch(e){out.textContent="فشل: "+e.message}
   go.disabled=false;
  };
 });
})();
;
/* ==== groups.js ==== */
// ===== تجميع الكليبات (Clip groups) =====
// بتعلّم مجموعة كليبات بمعرّف واحد: أي كليب في المجموعة بيتحدد معاها كلها،
// والسحب بيحرّكهم كلهم بنفس الحركة. التجميع بيتحفظ مع المشروع لأنه بيانات على الكليب.
(function(){
 if(window.GROUP)return;
 const list=()=>(typeof mselList==="function")?mselList():[];
 function make(){
  const L=list();
  if(L.length<2)return {err:"اختار كليبين على الأقل (Ctrl/Shift + كليك)"};
  snap();
  const id="g"+(S.uid++);
  for(const c of L)c.grp=id;
  buildTL();insp();
  return {ok:1,id,n:L.length};
 }
 function unmake(){
  const L=list().filter(c=>c.grp);
  if(!L.length)return {err:"مفيش كليبات مجمّعة في التحديد"};
  snap();
  const ids=new Set(L.map(c=>c.grp));
  for(const c of S.clips)if(c.grp&&ids.has(c.grp))delete c.grp;
  buildTL();insp();
  return {ok:1,n:L.length};
 }
 window.GROUP={make,unmake,list};

 (window.INSP_AFTER=window.INSP_AFTER||[]).push(function(){
  const el=document.getElementById("insp");if(!el||el.querySelector("#grpBox"))return;
  const L=list();
  const selGrp=L.filter(c=>c.grp);
  if(L.length<2&&!selGrp.length)return;
  const n=selGrp.length?S.clips.filter(c=>c.grp&&c.grp===selGrp[0].grp).length:0;
  el.insertAdjacentHTML("beforeend",'<div id="grpBox"><h3 style="margin-top:14px">'+IG('link',14)+' تجميع الكليبات</h3><div class="ds-note">'+
   (n?("في المجموعة "+n+" كليب — أي سحب بيحرّكهم كلهم مع بعض."):("محدد "+L.length+" كليب — لو جمّعتهم، أي سحب بيحرّكهم مع بعض."))+
   '</div><div class="row" style="margin-top:6px"><button id="grpGo">اجمع الكليبات</button><button id="grpOff" class="ds-btn">فك التجميع</button></div><div id="grpOut" class="ds-note" style="margin-top:6px"></div></div>');
  const out=document.getElementById("grpOut");
  const go=document.getElementById("grpGo");
  if(go)go.onclick=()=>{
   const r=make();
   try{insp()}catch(e){}
   const o2=document.getElementById("grpOut")||out;
   o2.textContent=r.err?r.err:("اتجمّع "+r.n+" كليب — اسحب أي واحد فيهم وهما يتحركوا مع بعض");
  };
  const off=document.getElementById("grpOff");
  if(off)off.onclick=()=>{
   const r=unmake();
   try{insp()}catch(e){}
   const o2=document.getElementById("grpOut")||out;
   o2.textContent=r.err?r.err:("اتفك تجميع "+r.n+" كليب");
  };
 });
})();
;
/* ==== safeareas.js ==== */
// ===== المساحات الآمنة (Safe areas) =====
// طبقة إرشادات فوق البريفبو (مش جوه الفيديو، فمش بتتصدّر): آمن للحركة 90%،
// آمن للنص 80%، خطوط التلت، ومناطق واجهة تيك توك/ريلز/شورتس (يمين + تحت + فوق).
(function(){
 if(window.SAFEAREA)return;
 let on=false,ov=null;

 function build(){
  const stage=document.getElementById("stage");if(!stage)return null;
  if(ov&&ov.parentNode)return ov;
  ov=document.createElement("div");ov.id="saOv";
  ov.style.cssText="position:absolute;inset:0;pointer-events:none;display:none;z-index:6";
  ov.innerHTML='<svg viewBox="0 0 100 100" preserveAspectRatio="none" style="width:100%;height:100%;overflow:visible">'+
   '<rect x="5" y="5" width="90" height="90" fill="none" stroke="#5ad1ff" stroke-width=".45" stroke-dasharray="2 1.4" opacity=".9"/>'+
   '<rect x="10" y="10" width="80" height="80" fill="none" stroke="#ffd166" stroke-width=".45" stroke-dasharray="1.2 1.2" opacity=".95"/>'+
   '<line x1="33.33" y1="0" x2="33.33" y2="100" stroke="#ffffff" stroke-width=".25" opacity=".28"/>'+
   '<line x1="66.66" y1="0" x2="66.66" y2="100" stroke="#ffffff" stroke-width=".25" opacity=".28"/>'+
   '<line x1="0" y1="33.33" x2="100" y2="33.33" stroke="#ffffff" stroke-width=".25" opacity=".28"/>'+
   '<line x1="0" y1="66.66" x2="100" y2="66.66" stroke="#ffffff" stroke-width=".25" opacity=".28"/>'+
   '<line x1="50" y1="47" x2="50" y2="53" stroke="#fff" stroke-width=".5" opacity=".7"/>'+
   '<line x1="47" y1="50" x2="53" y2="50" stroke="#fff" stroke-width=".5" opacity=".7"/>'+
   // مناطق واجهة تيك توك / ريلز / شورتس
   '<rect x="82" y="52" width="16" height="40" fill="#ff3b6b" fill-opacity=".13" stroke="#ff3b6b" stroke-width=".4" opacity=".9"/>'+
   '<rect x="2" y="82" width="78" height="16" fill="#ff3b6b" fill-opacity=".13" stroke="#ff3b6b" stroke-width=".4" opacity=".9"/>'+
   '<rect x="2" y="2" width="96" height="8" fill="#ff3b6b" fill-opacity=".09" stroke="#ff3b6b" stroke-width=".35" opacity=".8"/>'+
   '</svg>'+
   '<div style="position:absolute;left:50%;bottom:3px;transform:translateX(-50%);font:700 10px/1 Cairo,sans-serif;color:#ffd166;background:#000a;padding:3px 7px;border-radius:6px;white-space:nowrap">آمن للنص 80% · آمن للحركة 90% · المناطق الحمرا = واجهة تيك توك/ريلز</div>';
  stage.appendChild(ov);
  return ov;
 }

 function sync(){
  const o=ov,stage=document.getElementById("stage"),cv=document.getElementById("cv");
  if(!o||!stage||!cv)return;
  const a=stage.getBoundingClientRect(),b=cv.getBoundingClientRect();
  if(!b.width||!b.height)return;
  o.style.left=(b.left-a.left)+"px";o.style.top=(b.top-a.top)+"px";
  o.style.width=b.width+"px";o.style.height=b.height+"px";o.style.inset="auto";
 }
 function apply(){
  const o=build();if(!o)return false;
  o.style.display=on?"block":"none";
  if(on)sync();
  const btn=document.getElementById("saBtn");
  if(btn)btn.style.background=on?"#6c8cff":"#0009";
  return on;
 }

 function toggle(v){
  on=(v===undefined)?!on:!!v;
  apply();
  try{localStorage.setItem("goby.safe",on?"1":"0")}catch(e){}
  try{toast(on?"مساحات الأمان ظاهرة (مش بتتصدّر)":"مساحات الأمان اتخفت")}catch(e){}
  return on;
 }

 function btn(){
  const stage=document.getElementById("stage");if(!stage||document.getElementById("saBtn"))return;
  const b=document.createElement("button");b.id="saBtn";b.type="button";b.textContent="⌗ آمن";
  b.title="مساحات الأمان ومناطق واجهة تيك توك (Shift+S) — إرشادات بس، مش بتتصدّر";
  b.style.cssText="position:absolute;top:6px;right:6px;z-index:7;font:700 10.5px/1 Cairo,sans-serif;color:#fff;background:#0009;border:1px solid #ffffff33;border-radius:8px;padding:5px 8px;cursor:pointer";
  b.onclick=ev=>{ev.stopPropagation();toggle()};
  stage.appendChild(b);
  apply();
  addEventListener("resize",()=>{if(on)sync()});
  setInterval(()=>{if(on)sync()},700);
 }

 function init(){
  try{on=localStorage.getItem("goby.safe")==="1"}catch(e){}
  btn();
  const comboOf=e=>{const c=[];if(e.ctrlKey||e.metaKey)c.push("Ctrl");if(e.shiftKey)c.push("Shift");if(e.altKey)c.push("Alt");c.push(e.code||e.key);return c.join("+")};
  const wantKey=()=>{try{const k=window.KEYS&&KEYS.list&&KEYS.list.find(x=>x.id==="safe");if(k&&KEYS.eff)return KEYS.eff(k)}catch(e){}return "Shift+KeyS"};
  addEventListener("keydown",e=>{
   const t=e.target;if(t&&(t.tagName==="INPUT"||t.tagName==="SELECT"||t.tagName==="TEXTAREA"||t.isContentEditable))return;
   if(comboOf(e)===wantKey()){e.preventDefault();toggle()}
  });
 }
 if(document.readyState==="loading")addEventListener("DOMContentLoaded",init);else init();
 window.SAFEAREA={toggle,get on(){return on},apply,build};
})();
;
/* ==== nested.js ==== */
// ===== السيكوينسات المتداخلة (Nested sequences) =====
// تحدد كليبات وتجمعها في سيكوينس واحد بيظهر كليب واحد في التايم لاين،
// وتدخل جواه تعدّل براحتك، وأي تعديل بيظهر بره فورًا. السيكوينس بيتحفظ مع المشروع.
// كود أصلي، مفيش مكتبات.
(function(){
 if(window.NEST)return;
 const CV=document.createElement("canvas");
 let depth=0;
 const chain=[];   // سلسلة السيكوينسات اللي بتترندر دلوقتي (لمنع الدواير)
 const list=()=>{if(!Array.isArray(S.seqs))S.seqs=[];return S.seqs};
 const byId=id=>list().find(s=>s.id===id);
 const path=()=>{if(!Array.isArray(S.seqPath))S.seqPath=[];return S.seqPath};
 const stack=[];   // سياق التايم لاين الخارجي وقت الدخول

 function paint(ctx,c,t,w,h,P,lt){
  const sq=byId(c.seqId);if(!sq||depth>=6||chain.indexOf(sq.id)>=0)return;
  const off=(P&&P.in)||0,inner=lt-off;
  if(inner<0||inner>=sq.dur)return;
  const sc=Math.min(1,CS||1);
  const cw=Math.max(2,Math.round(w*sc)),chh=Math.max(2,Math.round(h*sc));
  if(CV.width!==cw||CV.height!==chh){CV.width=cw;CV.height=chh}
  const g=CV.getContext("2d");g.setTransform(1,0,0,1,0,0);g.clearRect(0,0,cw,chh);
  const save={c:S.clips,tr:S.tracks,d:S.dur,ck:S.camK};
  S.clips=sq.clips;S.tracks=sq.tracks;S.dur=sq.dur;S.camK=sq.camK||[];
  depth++;chain.push(sq.id);
  try{draw(g,inner,w,h,sc,{})}catch(e){}
  chain.pop();depth--;
  S.clips=save.c;S.tracks=save.tr;S.dur=save.d;S.camK=save.ck;
  const k=(P&&P.fit==="contain"?Math.min:Math.max)(w/cw,h/chh);
  ctx.drawImage(CV,w/2-cw*k/2,h/2-chh*k/2,cw*k,chh*k);
 }

 const clone=o=>JSON.parse(JSON.stringify(o));
 function stripMedia(c){const o=clone(c);delete o.el;delete o.buf;delete o.rb;delete o.abuf;delete o.srcFile;delete o._nrDone;o.mediaName=o.mediaName||c.name;return o}
 const endOf=cl=>cl.reduce((m,c)=>Math.max(m,c.start+c.dur),0);

 function make(){
  const sel=mselList();if(!sel.length)return toast("حدد كليب أو أكتر الأول");
  const t0=Math.min(...sel.map(c=>c.start));
  const name="سيكوينس "+(list().length+1);
  const sq={id:"sq"+(S.uid++),name,dur:0,clips:sel.map(c=>{const o=stripMedia(c);o.start=+(o.start-t0).toFixed(3);return o}),tracks:clone(S.tracks),camK:[]};
  sq.dur=+endOf(sq.clips).toFixed(3);
  const ids=new Set(sel.map(c=>c.id));
  const track=Math.min(...sel.map(c=>c.track));
  S.clips=S.clips.filter(c=>!ids.has(c.id));
  const nid=S.uid++;
  S.clips.push({id:nid,type:"seq",track,seqId:sq.id,start:+t0.toFixed(3),dur:sq.dur,name,p:{fit:"cover",op:1}});
  list().push(sq);
  S.sel=nid;S.msel=[nid];S.dur=Math.max(S.dur,endOf(S.clips));
  snap();buildTL();insp();req();S.dirty=true;
  toast("اتعمل «"+name+"» — دوس عليه دبل كليك تدخل جواه");
  return sq.id;
 }

 function enter(id){
  const sq=byId(id);if(!sq)return toast("السيكوينس مش موجود");
  if(path().includes(id))return toast("مش ممكن سيكوينس يدخل جواه");
  path().push(id);
  stack.push({clips:S.clips,tracks:S.tracks,dur:S.dur,camK:S.camK,t:S.t});
  S.clips=sq.clips;S.tracks=sq.tracks;S.dur=sq.dur;S.camK=sq.camK||[];
  S.seqCur=id;S.sel=null;S.msel=[];S.t=0;S.playing=false;
  buildTL();insp();req();crumb();toast("داخل «"+sq.name+"» — ارجع بالسهم");
 }

 function leave(){
  if(!path().length)return;
  const id=path().pop();
  const sq=byId(id);
  if(sq){
   sq.clips=S.clips;sq.tracks=S.tracks;sq.camK=S.camK||[];
   sq.dur=+endOf(S.clips).toFixed(3);
   // كل كليب سيكوينس في المستوى الأعلى بياخد المدة الجديدة
   const syncIn=arr=>arr.forEach(c=>{if(c.type==="seq"&&c.seqId===id)c.dur=sq.dur});
   syncIn(S.clips);
   list().forEach(s=>syncIn(s.clips));
  }
  S.seqCur=path().length?path()[path().length-1]:null;
  const ctx=stack.pop()||{clips:S.clips,tracks:S.tracks,dur:S.dur,camK:S.camK,t:0};
  S.clips=ctx.clips;S.tracks=ctx.tracks;S.dur=ctx.dur;S.camK=ctx.camK;
  S.sel=null;S.msel=[];S.t=Math.min(ctx.t||0,S.dur);buildTL();insp();req();crumb();
 }

 function explode(){
  const c=sel();if(!c||c.type!=="seq")return toast("اختار كليب سيكوينس");
  const sq=byId(c.seqId);if(!sq)return;
  snap();
  const at=c.start,tr=c.track;
  S.clips=S.clips.filter(x=>x.id!==c.id);
  sq.clips.forEach(x=>{const o=clone(x);o.id=S.uid++;o.start=+(at+o.start).toFixed(3);o.track=tr;S.clips.push(o)});
  S.dur=Math.max(S.dur,endOf(S.clips));
  S.sel=null;S.msel=[];buildTL();insp();req();S.dirty=true;toast("اتفك السيكوينس على التايم لاين");
 }

 function fix(){
  // بعد فتح مشروع: نرجّع ربط الميديا جوه كل سيكوينس
  list().forEach(s=>{const save={c:S.clips,tr:S.tracks,d:S.dur,ck:S.camK};
   S.clips=s.clips;S.tracks=s.tracks;S.dur=s.dur;
   try{if(typeof relink==="function")relink()}catch(e){}
   s.clips=S.clips;S.clips=save.c;S.tracks=save.tr;S.dur=save.d;S.camK=save.ck});
 }

 // ---- واجهة ----
 function crumb(){
  let el=document.getElementById("nestCrumb");
  const nb=document.getElementById("nestBtn");if(nb)nb.style.display=path().length?"none":"";
  if(!path().length){if(el)el.remove();return}
  if(!el){el=document.createElement("div");el.id="nestCrumb";
   el.style.cssText="position:static;display:flex;gap:6px;align-items:center;font:700 11px/1 Cairo,sans-serif;color:#fff;background:#0007;border:1px solid #ffffff33;border-radius:8px;padding:3px 6px";
   const bar=document.getElementById("tlbar");if(bar)bar.appendChild(el);else document.body.appendChild(el)}
  const sq=byId(S.seqCur);
  el.innerHTML="";
  const b=document.createElement("button");b.type="button";b.textContent="↩ بره";b.style.cssText="font:700 11px/1 Cairo,sans-serif;color:#0b0d16;background:#6c8cff;border:0;border-radius:6px;padding:4px 7px;cursor:pointer";
  b.onclick=ev=>{ev.stopPropagation();leave()};
  const s=document.createElement("span");s.textContent="داخل: "+(sq?sq.name:"سيكوينس");
  el.append(b,s);
 }
 function btn(){
  const bar=document.getElementById("tlbar");if(!bar||document.getElementById("nestBtn"))return;
  const b=document.createElement("button");b.id="nestBtn";b.type="button";b.textContent="⧉ سيكوينس";
  b.title="اجمع الكليبات المحددة في سيكوينس متداخل (دبل كليك على كليب السيكوينس تدخل جواه)";
  /* مكانه في شريط أدوات التايم لاين، مش فوق أزرار التشغيل */
  /* جوّه المعاينة بس على الحرف الجانبي في نص الارتفاع — بعيد عن أزرار التشغيل اللي تحت */
  b.style.cssText="position:absolute;top:50%;right:6px;transform:translateY(-50%);z-index:9;display:inline-flex;align-items:center;justify-content:center;min-width:78px;height:22px;box-sizing:border-box;white-space:nowrap;font:700 11px/1 Cairo,sans-serif;color:#fff;background:#0009;border:1px solid #ffffff33;border-radius:8px;padding:0 8px;cursor:pointer";
  b.onclick=ev=>{ev.stopPropagation();make()};
  const stage=document.getElementById("stage");
  if(stage)stage.appendChild(b);else bar.appendChild(b);
 }
 function init(){
  btn();
  // دبل كليك على كليب سيكوينس = ادخل جواه
  addEventListener("dblclick",e=>{
   const lane=e.target&&e.target.closest&&e.target.closest(".clip,[data-id]");
   if(!lane)return;
   const id=+(lane.dataset.id||lane.dataset.cid||0);
   const c=S.clips.find(x=>x.id===id);
   if(c&&c.type==="seq"){e.preventDefault();enter(c.seqId)}
  },true);
  (window.INSP_AFTER=window.INSP_AFTER||[]).push(function(){const c=sel();if(!c||c.type!=="seq")return;const el=document.getElementById("insp");if(!el)return;
   const sq=byId(c.seqId);
   el.insertAdjacentHTML("beforeend","<h3 style='margin-top:14px'>⧉ سيكوينس</h3><div class='row'><b style='flex:1'>"+(sq?sq.name:"مفقود")+"</b></div><div class='row'><button id='nstOpen'>افتح جواه</button><button id='nstEx'>فك على التايم لاين</button></div><div class='row'><label>نقطة البداية جوه السيكوينس (ث)</label><input id='nstIn' type='number' step='0.1' min='0' value='"+(c.p.in||0)+"'></div>");
   const o=document.getElementById("nstOpen"),x=document.getElementById("nstEx"),i=document.getElementById("nstIn");
   if(o)o.onclick=()=>enter(c.seqId);
   if(x)x.onclick=()=>explode();
   if(i)i.onchange=()=>{snap();c.p.in=Math.max(0,Math.min(sq?sq.dur:c.dur,+i.value||0));req();buildTL();S.dirty=true};
  });
  addEventListener("keydown",e=>{const t=e.target;if(t&&(t.tagName==="INPUT"||t.tagName==="TEXTAREA"||t.tagName==="SELECT"||t.isContentEditable))return;
   if(e.key==="Escape"&&path().length){e.preventDefault();leave()}},true);
 }
 if(document.readyState==="loading")addEventListener("DOMContentLoaded",()=>setTimeout(init,200));else setTimeout(init,200);
 setTimeout(init,1200);
 window.NEST={paint,make,enter,leave,explode,fix,get path(){return path()},list,byId};
})();
;
/* ==== parent.js ==== */
// ===== ربط الأب والابن (parent / child animation) =====
// بتخلي كليب «أب» يورّث حركته لأي كليب «ابن»: أي حركة أو كي فريم أو تكبير أو دوران
// على الأب بيتنقل للابن تلقائيًا، وتقدر تفك الربط في أي وقت. كود أصلي، مفيش مكتبات.
(function(){
 if(window.PARENT)return;

 function xf(c,t){
  let tx=0,ty=0,s=1,rot=0,a=1,cur=c;
  const seen={};
  while(cur&&cur.parent&&!seen[cur.parent]){
   seen[cur.parent]=1;
   const p=S.clips.find(x=>x.id===cur.parent);if(!p)break;
   const lt=t-p.start;
   const P=p.kf?Object.assign({},p.p||{},kfP(p,lt)):(p.p||{});
   tx+=((P.x??.5)-.5);ty+=((P.y??.5)-.5);s*=(P.sc??1);rot+=((P.rot||0)*Math.PI/180);a*=(P.op??1);
   cur=p;
  }
  return {tx,ty,s,rot,a};
 }

 const CROPK=["cl","cr","ct","cb","kx0","ky0","kx1","ky1"];
 function crop(c,P,t){
  // الابن بيورّث القص من الأب لو هو مش حاطط قص بنفسه
  let cur=c,g=0;
  while(cur&&cur.parent&&g++<20){
   const p=S.clips.find(x=>x.id===cur.parent);if(!p)break;
   const lt=t-p.start,PP=p.kf?Object.assign({},p.p||{},kfP(p,lt)):(p.p||{});
   for(const k of CROPK)if(P[k]===undefined&&PP[k]!==undefined)P[k]=PP[k];
   cur=p;
  }
  return P;
 }
 // كليب الأب اللي بيتسلف منه قناع عزل الشخص (لو الابن ملوش قناع)
 function maskSrc(c){
  if(!c||!window.VMASK)return null;
  const VM=VMASK.VM||{};
  if(VM[c.id])return c;
  if(!c.parent)return null;
  let cur=c,g=0;
  while(cur&&cur.parent&&g++<20){
   const p=S.clips.find(x=>x.id===cur.parent);if(!p)break;
   if(VM[p.id]&&p.vm)return p;
   cur=p;
  }
  return null;
 }
 function shareMask(c){
  try{
   if(!window.VMASK||!c||!c.parent)return;
   const VM=VMASK.VM,p=S.clips.find(x=>x.id===c.parent);
   if(p&&VM[p.id]&&p.vm){VM[c.id]=VM[p.id];c.vm=Object.assign({on:true,lo:0,hi:1,feather:.2,inv:false,step:.1},p.vm);c.vmFrom=p.id}
  }catch(e){}
 }
 function unshare(c){
  try{if(window.VMASK&&c&&c.vmFrom){const VM=VMASK.VM;if(VM[c.id]&&VM[c.id]===VM[c.vmFrom])delete VM[c.id];delete c.vmFrom}}catch(e){}
 }
 function sync(c){
  try{
   if(!window.VMASK||!c||!c.parent||!c.vmFrom)return;
   const VM=VMASK.VM,p=S.clips.find(x=>x.id===c.parent);
   if(!p||!VM[p.id])return;
   if(VM[c.id]!==VM[p.id])VM[c.id]=VM[p.id];
   if(c.vm&&p.vm)c.vm.on=p.vm.on;
  }catch(e){}
 }
 function setParent(c,pid){
  if(!c)return;
  if(pid===c.id)return toast("مش ممكن الكليب يكون أب لنفسه");
  // منع الدايرة: لو pid من نسل c
  let cur=S.clips.find(x=>x.id===pid),g=0;
  while(cur&&cur.parent&&g++<50){if(cur.parent===c.id)return toast("ده بيعمل دايرة (الكليب ده أصلاً أب للأب)");cur=S.clips.find(x=>x.id===cur.parent)}
  snap();
  if(pid){c.parent=pid;shareMask(c)}else{unshare(c);delete c.parent}
  S.dirty=true;buildTL();try{insp()}catch(e){}req();
  toast(pid?"اتربط بالأب — حركته بقت تورّث":"اتفك الربط");
 }

 const kids=id=>S.clips.filter(c=>c.parent===id);

 function injectPC(){
  const el=document.getElementById("insp");if(!el)return;
  if(el.querySelector("#parSel"))return;   /* متحقنش مرتين */
  const c=sel();if(!c)return;
   const par=c.parent?S.clips.find(x=>x.id===c.parent):null;
   const opts=S.clips.filter(x=>x.id!==c.id).map(x=>{
    const nm=(x.name||x.text||x.kind||x.type||"كليب")+"";
    return "<option value='"+x.id+"'"+(c.parent===x.id?" selected":"")+">"+(nm.length>22?nm.slice(0,22)+"…":nm)+"</option>";
   }).join("");
   const n=kids(c.id).length;
   el.insertAdjacentHTML("beforeend","<h3 style='margin-top:14px'>"+IG("link",14)+" أب / ابن</h3>"+
    (par?"<div class='row'><b style='flex:1;font-size:12px'>الأب: "+((par.name||par.text||par.kind||par.type)+"").slice(0,20)+"</b></div>":"")+
    "<div class='row'><select id='parSel' style='flex:1'><option value=''>— مفيش أب —</option>"+opts+"</select></div>"+
    "<div class='row'><button id='parSet'>اربط بالأب</button><button id='parClr'>افك الربط</button></div>"+
    (n?"<div class='row'><small style='font-size:11px;opacity:.8'>تحته "+n+" كليب ابن — حركته بتورّث لهم</small></div>":""));
   const s=document.getElementById("parSel");
   if(s&&c.parent)s.value=String(c.parent);
   const b1=document.getElementById("parSet"),b2=document.getElementById("parClr");
   if(b1)b1.onclick=()=>{const v=s?s.value:"";if(!v)return toast("اختار كليب الأب الأول");setParent(c,+v)};
   if(b2)b2.onclick=()=>setParent(c,null);
 }
 function init(){
  if(window.__parInit)return;window.__parInit=1;
  /* الحقن بعد آخر repaint: مراقب على #insp بيعيد الحقن كل ما البانل يتمسح ويتعاد بناؤه،
     بدل ما نلفّ insp() — اللف بيفقد الحقن لو أي موديول تاني أعاد تعريف insp بعده. */
  const hook=()=>{
   const el=document.getElementById("insp");if(!el)return false;
   if(!window.__parObs){window.__parObs=new MutationObserver(()=>{try{injectPC()}catch(e){}});window.__parObs.observe(el,{childList:true});}
   try{injectPC()}catch(e){}
   return true};
  if(!hook()){setTimeout(hook,800);setTimeout(hook,2000);setTimeout(hook,4000);}
 }
 if(document.readyState==="loading")addEventListener("DOMContentLoaded",()=>setTimeout(init,250));else setTimeout(init,250);
 setTimeout(init,1500);
 window.PARENT={xf,setParent,kids,crop,maskSrc,shareMask,unshare,sync};
})();
;
/* ==== mods.js ==== */
/* ==========================================================
   mods.js — دورة حياة الموديولات + الجدولة التكيفية (v0.29)
   قاعدة: موديول واحد شغّال في اللحظة (التاب المفتوح)، والباقي
   suspended: بيتقفل، بيتفضّى من الكاش/الذاكرة، ومابيستهلكش CPU.
   الجدولة بتقرر كمان جودة المعاينة حسب الجهاز والحمل ووزن المشروع.
   ========================================================== */
const MODS={
 reg:{}, active:new Set(), tab:"core", log:[], ft:0, heap:0, q:null, auto:true,
 dev:{cores:navigator.hardwareConcurrency||4, mem:navigator.deviceMemory||0, gpu:"", wc:!!(window.VideoEncoder)},
 register(id,def){this.reg[id]=Object.assign({state:"off",wake:null,sleep:null,label:id},def);return this.reg[id]},
 async wake(id){const m=this.reg[id];if(!m)return;if(m.state==="active")return;
  try{if(m.wake)await m.wake()}catch(e){}
  m.state="active";this.active.add(id);this.log.push(["wake",id,Date.now()]);this.paint()},
 async sleep(id){const m=this.reg[id];if(!m)return;if(m.state!=="active")return;
  try{if(m.sleep)await m.sleep()}catch(e){}
  m.state="suspended";this.active.delete(id);this.log.push(["sleep",id,Date.now()]);this.paint()},
 async sleepAllBut(keep){for(const id in this.reg)if(id!==keep&&this.reg[id].state==="active")await this.sleep(id)},
 probe(){
  try{const c=document.createElement("canvas");const gl=c.getContext("webgl")||c.getContext("experimental-webgl");
   if(gl){const d=gl.getExtension("WEBGL_debug_renderer_info");this.dev.gpu=d?String(gl.getParameter(d.UNMASKED_RENDERER_WEBGL)).slice(0,60):"webgl";
    const lc=gl.getExtension("WEBGL_lose_context");if(lc)lc.loseContext()}}catch(e){}
  this.dev.tier=this.dev.cores>=8&&(!this.dev.mem||this.dev.mem>=8)?"high":(this.dev.cores>=4?"mid":"low");
  this.dev.label=(this.dev.cores||"?")+" كور · "+(this.dev.mem?this.dev.mem+"GB RAM":"RAM غير معلن")+" · "+(this.dev.tier==="high"?"قوي":this.dev.tier==="mid"?"متوسط":"خفيف");
  return this.dev},
 weight(){const cl=S.clips||[];let fx=0,med=0;for(const c of cl){if(c.filt&&c.filt!=="none")fx++;if(c.type==="media")med++}
  const tracks=(S.tracks||[]).length||1;
  const w=tracks*2+cl.length+fx*2+med*2;
  return {tracks,clips:cl.length,fx,med,w,tier:w>120?"ثقيل":w>40?"متوسط":"خفيف"}},
 sample(){try{if(performance.memory)this.heap=Math.round(performance.memory.usedJSHeapSize/1048576)}catch(e){}},
 plan(){const d=this.dev,w=this.weight();let q=1;
  if(d.tier==="low")q=Math.min(q,.5);
  if(w.tier==="ثقيل")q=Math.min(q,.5);
  if(w.tier==="ثقيل"&&d.tier==="low")q=Math.min(q,.25);
  if(this.ft>34&&q>.25)q=q===1?.5:.25;
  else if(this.ft<18&&q<1&&d.tier==="high"&&w.tier!=="ثقيل")q=q===.25?.5:1;
  this.q=q;return q},
 applyQuality(){if(!this.auto)return;let q=this.plan();
  try{if(window.pqManual&&pqManual()){const c=+window.__pqCeil||S.q;q=Math.min(q,c)}}catch(e){}
  try{if(window.__perfQCeil)q=Math.min(q,+window.__perfQCeil)}catch(e){}
  const tgt=QL.find(x=>Math.abs(x[0]-q)<.01);
  if(tgt&&S.q!==tgt[0]){S.q=tgt[0];try{qLabel();sizeCanvas();req()}catch(e){}}},
 onTab(t){this.tab=t;const mod=t==="wb"?"wb":t==="quran"?"quran":"core";this.sleepAllBut(mod);this.wake(mod)},
 async tick(){this.sample();this.applyQuality();this.paint()},
 paint(){const p=document.getElementById("modPill");if(!p)return;
  const on=this.active.size,tot=Object.keys(this.reg).length;
  const qn=(QL.find(x=>x[0]===S.q)||[1,"كاملة"])[1];
  p.innerHTML=(this.auto?IG("gear",13)+" تلقائي · ":IG("gear",13)+" يدوي · ")+qn+" · "+on+"/"+tot;
  p.title="الموديولات الشغالة: "+(Array.from(this.active).join(", ")||"لا شيء")+"\nالمعلّقة: "+Object.keys(this.reg).filter(k=>this.reg[k].state==="suspended").join(", ")+"\nالجهاز: "+this.dev.label+"\nوزن المشروع: "+this.weight().tier+"\nضغط الزرار للتبديل بين تلقائي/يدوي";
  p.style.cssText="display:"+(this.pillOn?"inline-flex":"none")+";align-items:center;gap:6px;font:700 11px Cairo,Tajawal,sans-serif;padding:4px 10px;border-radius:999px;background:#0006;border:1px solid var(--ln);color:var(--mu);cursor:pointer;margin-inline-start:8px";
  p.onclick=()=>{this.auto=!this.auto;this.paint()}},
 pillOn:(()=>{try{return localStorage.getItem("goby.pill")==="1"}catch(e){return false}})(),
 togglePill(){this.pillOn=!this.pillOn;try{localStorage.setItem("goby.pill",this.pillOn?"1":"0")}catch(e){}this.paint()},
 report(){return {device:this.dev,weight:this.weight(),quality:S.q,ft:Math.round(this.ft*10)/10,heapMB:this.heap,
  active:Array.from(this.active),states:Object.fromEntries(Object.entries(this.reg).map(([k,v])=>[k,v.state]))}}
};
MODS.register("core",{label:"المحرر"});
MODS.register("wb",{label:"السبورة",sleep:()=>{try{for(const k in WBCACHE)delete WBCACHE[k]}catch(e){}}});
MODS.register("quran",{label:"القرآن"});
MODS.register("gl",{label:"انتقالات GL",wake:()=>{try{if(window.glInit)glInit()}catch(e){}},
 sleep:()=>{try{const gl=window.GLE&&GLE.gl;if(gl){const lc=gl.getExtension("WEBGL_lose_context");if(lc)lc.loseContext()}if(window.GLE){GLE.gl=null;GLE.c=null;GLE.progs={};GLE.tex=[null,null]}}catch(e){}}});
MODS.register("audio",{label:"الصوت",sleep:()=>{try{if(window.actx&&actx.state==="running")actx.suspend()}catch(e){}}});
MODS.register("logo",{label:"حركة الشعار",wake:()=>{try{logoStart()}catch(e){}},sleep:()=>{try{const c=document.getElementById("logo3d");if(c&&c._raf)cancelAnimationFrame(c._raf);if(c)c._raf=0}catch(e){}}});
(function(){
 MODS.probe();
 if(typeof buildGrid==="function"){const _bg=buildGrid;buildGrid=function(){const r=_bg.apply(this,arguments);try{MODS.onTab(tab)}catch(e){}return r}}
 document.addEventListener("visibilitychange",()=>{
  if(document.hidden){MODS.sleep("logo");MODS.sleep("gl");MODS.sleep("audio")}
  else{MODS.wake("logo");MODS.wake("gl")}
 });
 setInterval(()=>MODS.tick(),2500);
 function dock(){const top=document.querySelector("#top");if(!top||document.getElementById("modPill"))return;
  const s=document.createElement("span");s.id="modPill";top.appendChild(s);MODS.paint()}
 setTimeout(()=>{MODS.wake("core");MODS.wake("gl");MODS.wake("logo");dock()},1200);
 setTimeout(dock,2400);
 addEventListener("keydown",e=>{if(e.ctrlKey&&e.altKey&&(e.key==="d"||e.key==="D")){e.preventDefault();MODS.togglePill()}},true);
})();
window.MODS=MODS;
;
/* ==== a12.js ==== */
/* a12.js — محرك مبادئ الأنيمشن (كود أصلي، نسخة واحدة).
   بيتشارك بين: المقاطع (نص/صور/فيديو/بروبس/مشاهد)، شخصيات الستيكمان، وجداول التسهيل (easing) في الكيفريمز والكاميرا.
   المبادئ اللي بتتحسب فعلا: ضغط وتمدد (squash/stretch)، توقّع (anticipation)، متابعة وتجاوز (follow-through)،
   بطيء-داخل/خارج (slow in/out)، أقواس (arcs)، حركة ثانوية (secondary)، توقيت (timing)، مبالغة (exaggeration)، وإبراز (staging) كبريست.
   مبادئ الرسم (pose-to-pose، straight-ahead، solid drawing، appeal) قرارات تصميم مش معادلة:
   pose-to-pose = الكيفريمز الموجودة، وsolid drawing = دوران 360° للستيكمان (تقريب 2.5D). */
(function(){
 if(window.A12)return;
 const clamp=(v,a,b)=>Math.max(a,Math.min(b,v)),TAU=Math.PI*2;
 const sstep=(a,b,x)=>{const t=clamp((x-a)/(b-a),0,1);return t*t*(3-2*t)};
 function spring(s,zeta,om){if(s<=0)return 0;if(zeta>=.999)return 1-Math.exp(-om*s)*(1+om*s);
  const wd=om*Math.sqrt(1-zeta*zeta);return 1-Math.exp(-zeta*om*s)*(Math.cos(wd*s)+zeta/Math.sqrt(1-zeta*zeta)*Math.sin(wd*s))}
 const EZ={
  overshoot:u=>u<=0?0:u>=1?1:spring(u,.45,11)*(1-sstep(.9,1,u))+sstep(.9,1,u),
  springy:u=>u<=0?0:u>=1?1:spring(u,.3,14)*(1-sstep(.88,1,u))+sstep(.88,1,u),
  anticip:u=>{if(u<=0)return 0;if(u>=1)return 1;const a=.22;return u<a?-.12*Math.pow(Math.sin(Math.PI*u/a),2):-0+(1-Math.pow(1-(u-a)/(1-a),3))},
  slowio:u=>u<=0?0:u>=1?1:u<.5?4*u*u*u:1-Math.pow(-2*u+2,3)/2
 };
 const EASE_NAMES={overshoot:"تجاوز ورجوع (follow-through)",springy:"نابض (spring)",anticip:"توقّع ثم انطلاق (anticipation)",slowio:"بطيء داخل/خارج (slow in/out)"};
 /* كل بريست بيرجع الوضع الأساسي فقط {px,py (نسبة),sc,cr (ضغط),rot,sx?,sy?,a?}، والسرعة والتمدد بتتحسب مرة واحدة فوق */
 const PRE={
  jump:{n:"قفزة (توقّع + ضغط)",anch:1,f:(t,o)=>{const Ta=.2*(.4+o.an),D=.55/o.sp;let py=0,cr=0;
   if(t<Ta)cr=o.an*.3*Math.pow(Math.sin(Math.PI*t/Ta),2);
   else{const x=(t-Ta)/D;if(x<1)py=-o.amp*.2*o.ex*4*x*(1-x);else{const s=(x-1)*D;cr=o.sq*.3*Math.exp(-s*9)*Math.cos(s*24)}}
   return{py,cr}}},
  drop:{n:"سقوط وارتداد (ضغط عند الاصطدام)",anch:1,f:(t,o)=>{const H=o.amp*.5*o.ex,e=.3+.35*o.ft,T0=.5/o.sp;
   if(t<T0)return{py:-H*(1-(t/T0)*(t/T0)),cr:0};
   const tcs=[T0];let T=T0;for(let k=0;k<8;k++){T*=e;tcs.push(tcs[tcs.length-1]+T)}
   let k=0;while(k<8&&t>tcs[k+1])k++;const Tk=T0*Math.pow(e,k+1),x=clamp((t-tcs[k])/Tk,0,1),Hk=H*Math.pow(e,2*(k+1));
   let imp=0;for(let j=0;j<=Math.min(k+1,8);j++){const d=t-tcs[j];if(d>=0)imp+=Math.pow(e,j)*Math.exp(-d*14)}
   return{py:-Hk*4*x*(1-x),cr:o.sq*.32*Math.min(1,imp)}}},
  popin:{n:"ظهور بارتداد (pop-in)",f:(t,o)=>({sc:spring(t*o.sp,clamp(1-.8*o.ft,.15,1),13),a:clamp(t*o.sp/.08,0,1)})},
  slideL:{n:"دخول من الشمال (متابعة + قوس)",f:(t,o)=>slide(t,o,-1)},
  slideR:{n:"دخول من اليمين (متابعة + قوس)",f:(t,o)=>slide(t,o,1)},
  punch:{n:"لكمة تكبير (توقّع + نبض)",f:(t,o)=>{const Ta=.15*(.5+o.an);if(t<Ta)return{sc:1-.2*o.an*Math.pow(Math.sin(Math.PI*t/Ta),2)};
   const s=(t-Ta)*o.sp,d=5-3*o.ft;return{sc:1+.35*o.ex*sstep(0,.05,s)*Math.exp(-d*s)*Math.cos(12*s)}}},
  jelly:{n:"جيلي (ضغط وتمدد متبادل)",f:(t,o)=>{const d=2.5-1.5*o.ft,w=o.ex*.25*Math.exp(-d*t*o.sp)*Math.sin(TAU*3*t*o.sp);return{sx:1+w,sy:1/(1+w),rot:o.sec*.06*w}}},
  bounce:{n:"تنطيط مستمر",anch:1,f:(t,o)=>{const T=.8/o.sp,x=(t%T)/T;return{py:-o.amp*.12*o.ex*4*x*(1-x),cr:o.sq*.28*Math.exp(-x*T*10)*(x<.5?1:0)}}},
  emphasize:{n:"إبراز (staging)",f:(t,o)=>{const Ta=.16*o.an+.001;if(t<Ta)return{sc:1-.1*o.an*Math.pow(Math.sin(Math.PI*t/Ta),2)};
   return{sc:1+.28*o.ex*spring((t-Ta)*o.sp,clamp(1-.8*o.ft,.15,1),12)}}},
  float:{n:"طفو هادي (حركة ثانوية)",f:(t,o)=>({py:-.025*o.amp*o.ex*Math.sin(TAU*t*o.sp*.45),rot:o.sec*.03*Math.sin(TAU*t*o.sp*.45+1)})}
 };
 function slide(t,o,dir){const Ta=.18*o.an,from=dir*.6*o.amp;let px,py=0,rot=0;
  if(t<Ta)px=from+dir*.04*o.an*Math.sin(Math.PI*t/Math.max(Ta,1e-3));
  else{const s=(t-Ta)*o.sp,u=spring(s,clamp(1-.8*o.ft,.2,1),11);px=from*(1-u);py=-o.ar*.08*o.amp*Math.sin(Math.PI*clamp(u,0,1));rot=o.sec*.12*dir*Math.exp(-3*s)*Math.sin(s*14)}
  return{px,py,rot}}
 const DEF={amp:1,ex:1,sq:.7,an:.6,ft:.5,ar:.5,sec:.5,sp:1,d0:0,half:.12};
 function norm(spec){const o=Object.assign({},DEF);for(const k in DEF)if(spec&&spec[k]!=null&&isFinite(spec[k]))o[k]=+spec[k];o.sp=Math.max(.2,o.sp);return o}
 function core(P,t,o){const r=P.f(Math.max(0,t-o.d0),o);return{px:r.px||0,py:r.py||0,sc:r.sc==null?1:r.sc,cr:r.cr||0,rot:r.rot||0,sx:r.sx,sy:r.sy,a:r.a}}
 /* ينفّذ بريست على الزمن t (ثواني من بداية المقطع/المشهد) */
 function evalA(spec,t){
  const P=spec&&PRE[spec.k];const id={tx:0,ty:0,sx:1,sy:1,s:1,rot:0,a:1};if(!P)return id;
  const o=norm(spec),c=core(P,t,o),h=.016,c2=core(P,t+h,o);
  let sx,sy;
  if(c.sx!=null){sx=c.sx;sy=c.sy}
  else{
   const vx=(c2.px-c.px)/h,vy=(c2.py-c.py)/h,vs=(c2.sc-c.sc)/h;
   let st=0,axisY=true;
   if(Math.abs(vs)>Math.max(Math.abs(vx),Math.abs(vy))*.5){st=clamp(Math.abs(vs)*.06*o.ex,0,.4)}
   else{axisY=Math.abs(vy)>=Math.abs(vx);st=clamp(Math.hypot(vx,vy)*.12*o.ex,0,.45)}
   st*=o.sq;
   if(axisY){sy=1+st-c.cr;sx=1/Math.max(.35,sy)}else{sx=1+st-c.cr;sy=1/Math.max(.35,sx)}
  }
  const ty=c.py+(P.anch?(1-sy)*o.half:0);
  return{tx:c.px,ty,sx,sy,s:Math.max(.001,c.sc),rot:c.rot,a:c.a==null?1:c.a};
 }
 window.A12={eval:evalA,PRE,EASE:EZ,EASE_NAMES,DEF,spring,names:()=>Object.keys(PRE).map(k=>[k,PRE[k].n])};
 /* تسجيل جداول التسهيل في الكيفريمز بتاعة المقاطع */
 function wire(){ // جداول التسهيل الجديدة تدخل جدول الكيفريمز بتاع المقاطع (EASE العام من app.js)
  try{if(typeof EASE!=="undefined"&&EASE&&typeof EASE==="object"){for(const k in EZ)if(!EASE[k])EASE[k]=[EASE_NAMES[k],EZ[k]]}}catch(e){}
 }
 /* واجهة: قسم في الـ inspector لأي مقطع (نص/صور/فيديو/مشهد/بروبس) */
 function ui(){
  if(typeof insp!=="function"||insp.__a12)return;(window.INSP_AFTER=window.INSP_AFTER||[]).push(function(){let c=null;try{c=sel()}catch(e){}if(!c||c.type==="audio"||c.type==="fx"||c.type==="cap")return;
   const el=document.querySelector("#insp");if(!el||el.querySelector("#a12box"))return;const S=c.p.a12||{};
   /* من غير حركة مختارة مفيش قيم بتتطبق أصلاً (التقييم بيحتاج البريست)، فالسلايدرات
      كانت بتتحرك والنتيجة صفر من غير أي رسالة. بقت مقفولة بشكل ظاهر مع سبب مكتوب،
      وأول ما المستخدم يختار حركة بتتفتح وبتشتغل عادي. */
   const hasK=!!S.k;
   const sl=(k,lab,mn,mx,st)=>`<label${hasK?"":' style="opacity:.5"'}>${lab}</label><input type="range" min="${mn}" max="${mx}" step="${st}" data-a12="${k}" value="${S[k]??DEF[k]}"${hasK?"":" disabled"}>`;
   const opts=Object.keys(PRE).map(k=>`<option value="${k}" ${S.k===k?"selected":""}>${PRE[k].n}</option>`).join("");
   el.insertAdjacentHTML("beforeend",`<details id="a12box" ${S.k?"open":""} style="border:1px solid #444;border-radius:8px;padding:6px;margin:6px 0"><summary>مبادئ الأنيمشن (حركة جاهزة بالفيزياء)${hasK?"":' <span style="color:#ffd166">— اختار حركة الأول</span>'}</summary>
    <label>حركة <select id="a12k" style="width:auto"><option value="">— من غير —</option>${opts}</select></label>
    ${hasK?"":'<div id="a12why" style="margin:6px 0;padding:6px 8px;border:1px solid #ffd16666;border-radius:6px;background:#ffd16614;color:#ffd166;font-size:11px;line-height:1.7">السلايدرات دي بتعدّل الحركة المختارة، فمقفولة لحد ما تختار حركة من القائمة فوق.</div>'}
    ${sl("amp","المسافة/الحجم",.3,2,.05)}${sl("ex","مبالغة (exaggeration)",.3,2,.05)}${sl("sq","ضغط وتمدد (squash/stretch)",0,1.5,.05)}${sl("an","توقّع (anticipation)",0,1,.05)}${sl("ft","متابعة وتجاوز (follow-through)",0,1,.05)}${sl("ar","قوس الحركة (arc)",0,1,.05)}${sl("sec","حركة ثانوية (secondary)",0,1,.05)}${sl("sp","التوقيت/السرعة (timing)",.3,3,.05)}${sl("d0","تأخير البداية (ثانية)",0,5,.1)}
    <small>بتتطبق على أي نوع مقطع وبتتجمع مع الحركات والكيفريمز اللي موجودة. الضغط والتمدد على مركز العنصر، فمع القفز والسقوط بيتعوّض تقريبي.</small></details>`);
   el.querySelector("#a12k").onchange=e=>{snap();if(!e.target.value)delete c.p.a12;else c.p.a12=Object.assign({},c.p.a12||{},{k:e.target.value});req();insp()};
   el.querySelectorAll("[data-a12]").forEach(i=>{i.oninput=()=>{if(!c.p.a12)return;c.p.a12[i.dataset.a12]=parseFloat(i.value);req()};i.onchange=()=>snap()});
  });insp.__a12=1;window.insp=insp}
 addEventListener("load",()=>{try{wire()}catch(e){}try{ui()}catch(e){console.error("a12 ui",e)}try{MODS.register("a12",{label:"مبادئ الأنيمشن"})}catch(e){}});
 window.A12.ui=ui;
})();
;
/* ==== audiofx.js ==== */
/* ==========================================================
   audiofx.js — ٢٠ معالج صوت (Web Audio API + DSP على العينات)
   كل المعالجة بتتحسب offline مرة واحدة على بافر الكليب، والنتيجة
   واحدة في المعاينة وفي التصدير (نفس البافر).
   المعالجات: EQ ثلاثي، High-pass، Low-pass، Gate، Compressor،
   Limiter، De-esser، Normalize، Reverb، Echo، Drive، Width،
   Mono، DC block، Fade in، Fade out، Trim silence، Gain.
   ========================================================== */
const FXKEYS=["low","mid","high","hp","lp","gate","comp","lim","deess","norm","rev","echo","drive","width","mono","dc","fin","fout","trim","gain"];
const FXDEF={low:0,mid:0,high:0,hp:0,lp:0,gate:0,comp:0,lim:0,deess:0,norm:0,rev:0,echo:0,drive:0,width:1,mono:0,dc:0,fin:0,fout:0,trim:0,gain:0};
function fxNorm(fx){const o={};for(const k of FXKEYS)o[k]=fx&&fx[k]!==undefined?fx[k]:FXDEF[k];return o}
function fxHas(fx){
 if(!fx)return false;
 const d=fxNorm(fx);
 return FXKEYS.some(k=>k==="width"?Math.abs(d.width-1)>1e-3:!!d[k]);
}
function fxCount(fx){const d=fxNorm(fx);return FXKEYS.filter(k=>k==="width"?Math.abs(d.width-1)>1e-3:!!d[k]).length}
let _afxW=null,_afxSeq=0;const _afxPend=new Map();
function afxWorker(){
 if(_afxW)return _afxW;
 try{
  _afxW=new Worker("afxworker.js");
  _afxW.onmessage=e=>{const p=_afxPend.get(e.data.id);if(p){_afxPend.delete(e.data.id);p(e.data)}};
  _afxW.onerror=()=>{_afxW=null};
 }catch(e){_afxW=null}
 return _afxW;
}
function fxImpulse(oc,sec){const len=Math.max(1,Math.floor(oc.sampleRate*sec)),b=oc.createBuffer(2,len,oc.sampleRate);
 for(let c=0;c<2;c++){const d=b.getChannelData(c);for(let i=0;i<len;i++){const t=i/len;d[i]=(Math.random()*2-1)*Math.pow(1-t,2.6)}}return b}
function fxCurve(k){const n=1024,c=new Float32Array(n),d=1+k*24;for(let i=0;i<n;i++){const x=i*2/n-1;c[i]=Math.tanh(x*d)/Math.tanh(d)}return c}

/* ---- ١) السلسلة العقدية: الفلاتر والضغط والتأخير ---- */
function fxRender(buf,fx){
 return new Promise((res,rej)=>{try{
  const d=fxNorm(fx);
  const oc=new OfflineAudioContext(buf.numberOfChannels||2,buf.length,buf.sampleRate);
  const src=oc.createBufferSource();src.buffer=buf;
  let node=src;
  const put=(n)=>{node.connect(n);node=n;return n};
  if(d.gain){const g=oc.createGain();g.gain.value=Math.pow(10,d.gain/20);put(g)}
  /* Q هنا بالديسيبل في Web Audio: 0 dB = Butterworth من غير أي رنين.
    كان .7 dB فبيدّي رفعة صغيرة عند تردد القطع، ودي اللي كانت بتخلي RMS يعلى بدل ما ينزل. */
  if(d.hp>0){const f=oc.createBiquadFilter();f.type="highpass";f.frequency.value=Math.max(20,d.hp);f.Q.value=0;put(f)}
  if(d.low||d.mid||d.high){
   const lo=oc.createBiquadFilter();lo.type="lowshelf";lo.frequency.value=200;lo.gain.value=d.low||0;put(lo);
   const mid=oc.createBiquadFilter();mid.type="peaking";mid.frequency.value=1200;mid.Q.value=1;mid.gain.value=d.mid||0;put(mid);
   const hi=oc.createBiquadFilter();hi.type="highshelf";hi.frequency.value=4500;hi.gain.value=d.high||0;put(hi);
  }
  if(d.lp>0){const f=oc.createBiquadFilter();f.type="lowpass";f.frequency.value=Math.max(20,Math.min(20000,d.lp));f.Q.value=0;put(f)}
  if(d.deess>0){const f=oc.createBiquadFilter();f.type="highshelf";f.frequency.value=6200;f.gain.value=-d.deess*14;put(f)}
  if(d.drive>0){const ws=oc.createWaveShaper();ws.curve=fxCurve(d.drive);ws.oversample="2x";put(ws)}
  if(d.comp>0){const cp=oc.createDynamicsCompressor();
   cp.threshold.value=-10-d.comp*30;cp.ratio.value=1+d.comp*11;cp.knee.value=12;cp.attack.value=.006;cp.release.value=.2;put(cp)}
  if(d.echo>0){const dry=oc.createGain();dry.gain.value=1;node.connect(dry);
   const dl=oc.createDelay(2);dl.delayTime.value=.22;
   const fb=oc.createGain();fb.gain.value=.18+d.echo*.5;
   const wet=oc.createGain();wet.gain.value=d.echo*.55;
   node.connect(dl);dl.connect(fb);fb.connect(dl);dl.connect(wet);
   const mix=oc.createGain();dry.connect(mix);wet.connect(mix);node=mix}
  /* صدى حقيقي: ConvolverNode بيفتح بـimpulse بيتبني من fxImpulse (ضجيج
     بيتلاشى أُسّيًا). قبل كده كان شبكة تأخير (٣ تأخيرات + تغذية راجعة) —
     بتدّي تكرار مسموع مش صدى. القوة بتطول الذيل وبترفع المبلول. */
  if(d.rev>0){const w=Math.min(1,d.rev);
   const dry=oc.createGain();dry.gain.value=1-w*.35;
   const wet=oc.createGain();wet.gain.value=w*1.8;
   const pre=oc.createDelay(1);pre.delayTime.value=.02;
   const cv=oc.createConvolver();cv.normalize=true;
   cv.buffer=fxImpulse(oc,.55+w*1.8);
   node.connect(dry);dry.connect(oc.destination);
   node.connect(pre);pre.connect(cv);cv.connect(wet);wet.connect(oc.destination);
  }else{node.connect(oc.destination)}
  src.start(0);
  oc.startRendering().then(async b=>{
   try{
    const f=fxNorm(fx);
    /* مرحلة الأمان بتحتاج تمر على العينات دايمًا، حتى لو المستخدم مختارش معالج عيّنات */
    const needSample=true;
    const w=afxWorker();
    if(!w){res(fxDsp(b,f));return}
    /* معالجة العينات في worker: الـmain thread بيفضل مستجيب */
    const chans=[];for(let c=0;c<b.numberOfChannels;c++)chans.push(b.getChannelData(c).slice().buffer);
    const r=await new Promise((ok,no)=>{
     const id=++_afxSeq;_afxPend.set(id,ok);
     setTimeout(()=>{if(_afxPend.has(id)){_afxPend.delete(id);no(new Error("worker timeout"))}},4000);
     w.postMessage({id,chans,len:b.length,sr:b.sampleRate,fx:f},chans);
    });
    const out=new AudioBuffer({numberOfChannels:b.numberOfChannels,length:r.len,sampleRate:b.sampleRate});
    for(let c=0;c<b.numberOfChannels;c++){
     const src=new Float32Array(r.chans[c]);
     out.getChannelData(c).set(src.subarray(r.off,r.off+r.len));
    }
    res(out);
   }catch(e){try{res(fxDsp(b,fxNorm(fx)))}catch(_e){res(b)}}
  }).catch(rej);
 }catch(e){rej(e)}});
}

/* ---- ٢) معالجة على العينات: Gate، Normalize، Width، Mono، DC، Limiter، Fades، Trim ---- */
/* ليمتر ذروة حقيقي: السقف = -٣dBFS × قيمة الليمتر. بيحسب احتياج كل عيّنة من أعلى قيمة
   في القناتين، بياخد أقل احتياج في نافذة lookahead عشان يفتح ويقفل بنعومة، وبعدين بيطبّق
   مكسب نازل فورًا وطالع ببطء — فالذروة الخارجة مضمونة تحت السقف، مش تقدير بالـRMS. */
function fxLimit(chans,n,sr,amount,ceilDb){
 const th=ceilDb==null?Math.pow(10,-3*Math.max(.05,Math.min(1,amount))/20):Math.pow(10,ceilDb/20);
 const ch=chans.length,look=Math.max(1,Math.floor(sr*.003)),rel=Math.exp(-1/(sr*.08));
 const req=new Float32Array(n);
 for(let i=0;i<n;i++){let p=0;for(let c=0;c<ch;c++){const a=Math.abs(chans[c][i]);if(a>p)p=a}
  req[i]=p>th?th/p:1}
 const m=new Float32Array(n),dq=new Int32Array(n+1);let h=0,t=0;
 for(let i=n-1;i>=0;i--){
  if(h===t){h=0;t=0}
  while(h<t&&dq[h]>i+look)h++;
  while(t>h&&req[dq[t-1]]>=req[i])t--;
  dq[t++]=i;m[i]=req[dq[h]];
 }
 let g=1;
 for(let i=0;i<n;i++){
  if(m[i]<g)g=m[i];else g=rel*g+(1-rel)*m[i];
  for(let c=0;c<ch;c++)chans[c][i]*=g;
 }
}
/* لو الذروة عدّت السقف، نمرّرها على نفس الليمتر بسقف −0.1 dBFS؛ ولو تحت السقف مفيش أي لمس. */
function fxSafety(chans,n,sr,ceilDb){
 const th=Math.pow(10,(ceilDb==null?-0.1:ceilDb)/20);
 let pk=0;for(let c=0;c<chans.length;c++){const d=chans[c];for(let i=0;i<n;i++){const a=Math.abs(d[i]);if(a>pk)pk=a}}
 if(pk<=th)return false;
 fxLimit(chans,n,sr,1,ceilDb==null?-0.1:ceilDb);
 return true;
}
function fxDsp(b,fx){
 const ch=b.numberOfChannels,n=b.length;
 const data=[];for(let c=0;c<ch;c++)data.push(b.getChannelData(c));
 // DC block (high-pass 20Hz على العينات)
 if(fx.dc){for(let c=0;c<ch;c++){const d=data[c];let px=0,py=0;const R=.995;
  for(let i=0;i<n;i++){const x=d[i];const y=x-px+R*py;px=x;py=y;d[i]=y}}}
 // Gate
 if(fx.gate>0){const th=Math.pow(10,-(70-fx.gate*60)/20);
  for(let c=0;c<ch;c++){const d=data[c];let env=0;const atk=Math.exp(-1/(b.sampleRate*.002)),rel=Math.exp(-1/(b.sampleRate*.08));
   for(let i=0;i<n;i++){const a=Math.abs(d[i]);env=a>env?atk*env+(1-atk)*a:rel*env+(1-rel)*a;const g=env<th?0:1;d[i]*=g}}}
 // Normalize (peak إلى -1 dBFS)
 if(fx.norm){let pk=0;for(let c=0;c<ch;c++){const d=data[c];for(let i=0;i<n;i++){const a=Math.abs(d[i]);if(a>pk)pk=a}}
  if(pk>1e-6){const g=.891/pk;for(let c=0;c<ch;c++){const d=data[c];for(let i=0;i<n;i++)d[i]*=g}}}
 // Mono
 if(fx.mono&&ch>1){const d0=data[0],d1=data[1];for(let i=0;i<n;i++){const m=(d0[i]+d1[i])*.5;d0[i]=m;d1[i]=m}
  for(let c=2;c<ch;c++){const d=data[c],s=data[0];for(let i=0;i<n;i++)d[i]=s[i]}}
 // Stereo width (mid/side)
 if(ch>1&&Math.abs(fx.width-1)>1e-3){const w=Math.max(0,Math.min(2,fx.width));
  const L=data[0],R=data[1];
  for(let i=0;i<n;i++){const m=(L[i]+R[i])*.5,s=(L[i]-R[i])*.5*w;L[i]=m+s;R[i]=m-s}}
 // Limiter (آخر مرحلة قبل الفيدات: بيضمن إن الذروة المصدَّرة تحت السقف)
 if(fx.lim>0)fxLimit(data,n,b.sampleRate,fx.lim);
 /* مرحلة أمان: من غير ليمتر من المستخدم، أي معالج بيرفع المستوى (تشبّع، EQ، ضغط)
    مايقدرش يطلّع الملف مقصوص — الذروة الخارجة ≤ −0.1 dBFS. */
 else fxSafety(data,n,b.sampleRate);
 /* Fades: التلاشي بيتطبق على حدود الكليب (fadeG) مش على بافر الملف كله.
    لو اتطبق هنا كان بيحصل في آخر الملف الأصلي (١٣١ ثانية مثلاً) ومالوش أي أثر
    في أول ٦ ثواني — ده اللي كان بيخلي مفتاح التلاشي يبان ميت. */
 // Trim silence (سيب 40ms حواف)
 let out=b;
 if(fx.trim){
  const thr=Math.pow(10,-45/20);let a=0,z=n-1;
  const test=i=>{for(let c=0;c<ch;c++)if(Math.abs(data[c][i])>thr)return true;return false};
  while(a<n&&!test(a))a++;while(z>a&&!test(z))z--;
  if(z>a){const pad=Math.floor(b.sampleRate*.04);a=Math.max(0,a-pad);z=Math.min(n-1,z+pad);
   const len=z-a+1;const nb=new AudioBuffer({numberOfChannels:ch,length:len,sampleRate:b.sampleRate});
   for(let c=0;c<ch;c++)nb.getChannelData(c).set(data[c].subarray(a,z+1));
   out=nb}
 }
 return out;
}

async function fxApply(c,quiet){
 if(!c)return null;
 /* لوحة المؤثرات فيها «تلاشي داخلي/خارجي» — بنوصلهم على مسار التلاشي بتاع الكليب نفسه
    (p.fi/p.fo) عشان يبقى في مسار واحد بس، ويشتغلوا في المعاينة والتصدير بنفس الشكل. */
 try{const f=c.p&&c.p.fx;if(f){if("fin" in f){c.p.fi=Math.max(0,+f.fin||0)}if("fout" in f){c.p.fo=Math.max(0,+f.fout||0)}}}catch(e){}if(c.type!=="audio"&&c._abuf0===undefined)c._abuf0=c.abuf||null;
 const buf=c.type==="audio"?bufferOf(c):c._abuf0;
 if(!buf)return null;
 if(!fxHas(c.p.fx)){delete c._fxbuf;c._fxkey=null;if(c.type!=="audio"&&c._abuf0)c.abuf=c._abuf0;req();return null}
 const key=JSON.stringify(fxNorm(c.p.fx));
 if(c._fxkey===key&&c._fxbuf)return c._fxbuf;
 try{
  const out=await fxRender(buf,c.p.fx);
  c._fxbuf=out;c._fxkey=key;
  if(c.type!=="audio")c.abuf=out;
  req();
  if(!quiet)toast("اتطبّق "+fxCount(c.p.fx)+" معالج");
  return out;
 }catch(e){if(!quiet)toast("فشلت معالجة الصوت: "+e.message);return null}
}
// المعاينة والتصدير يستخدموا نفس البافر المعالج
const _bufferOf0=bufferOf;
bufferOf=function(c){if(c&&c._fxbuf&&c._fxkey===JSON.stringify(fxNorm(c.p&&c.p.fx)))return c._fxbuf;return _bufferOf0(c)};
if(window.renderAudioOffline){
 const _rao=renderAudioOffline;
 renderAudioOffline=async function(dur,sr,off){
  for(const c of S.clips){if(c.p&&c.p.fx&&fxHas(c.p.fx)&&!c._fxbuf){try{await fxApply(c,true)}catch(e){}}}
  return _rao.apply(this,arguments);
 };
}

/* ---- ٣) لوحة الصوت: ٢٠ معالج في مجموعات ---- */
const FXUI=[
 ["تسوية",[["gain","مكسب",-24,12,1,"db"],["norm","تطبيع الذروة",0,1,.05,"pct"],["lim","ليمتر",0,1,1,"pct"]]],
 ["فلاتر",[["hp","قطع المنخفض (Hz)",0,400,10,"hz"],["low","EQ منخفض",-12,12,1,"db"],["mid","EQ متوسط",-12,12,1,"db"],["high","EQ عالي",-12,12,1,"db"],["lp","قطع العالي (Hz)",0,20000,100,"hz"]]],
 ["ديناميك",[["gate","بوابة ضجيج",0,1,.05,"pct"],["comp","ضغط",0,1,.05,"pct"],["deess","إزالة صفير",0,1,.05,"pct"]]],
 ["مكان",[["rev","صدى",0,1,.05,"pct"],["echo","إيكو",0,1,.05,"pct"],["width","اتساع ستيريو",0,2,.05,"x"],["mono","مونو",0,1,1,"pct"]]],
 ["نهاية",[["fin","تلاشي داخلي (ث)",0,3,.1,"sec"],["fout","تلاشي خارجي (ث)",0,3,.1,"sec"],["trim","قص الصمت",0,1,1,"pct"],["dc","إزالة DC",0,1,1,"pct"],["drive","تشبّع",0,1,.05,"pct"]]]
];
const FXFMT=(k,v,u)=>u==="db"?v+" dB":u==="hz"?(v>0?v+" Hz":"مقفول"):u==="sec"?v.toFixed(1)+" ث":u==="x"?v.toFixed(2)+"×":Math.round(v*100)+"%";
function fxCard(c){
 const fx=fxNorm(c.p.fx);
 const rows=FXUI.map(([g,items])=>`<div class="ds-grp"><b>${g}</b>${items.map(([k,lab,mi,ma,st,u])=>
  `<label class="ds-lab">${lab} <span class="ds-slv" id="fxv_${k}">${FXFMT(k,fx[k],u)}</span></label>
   <input type="range" id="fx_${k}" data-k="${k}" data-u="${u}" min="${mi}" max="${ma}" step="${st}" value="${fx[k]}">`).join("")}</div>`).join("");
 return DS.card({ic:IG("sliders",14),title:"أدوات الصوت — ٢٠ معالج",badge:fxHas(fx)?(fxCount(fx)+" شغّال"):"مفيش",
  sub:"المعالجة بتتحسب مرة واحدة على الكليب وبتتطبق في المعاينة والتصدير بنفس البافر.",
  body:rows+`<div class="ds-row" style="margin-top:10px"><button class="ds-btn" id="fxGo">تطبيق</button><button class="ds-btn gh" id="fxClr">مسح</button><button class="ds-btn gh" id="fxAuto">مستوى تلقائي</button></div>
   <p class="ds-note" id="fxMsg">${fxHas(fx)?fxCount(fx)+" معالج متطبّق على الكليب ده":"مفيش معالجة"}</p>`});
}
/* ضبط المستوى التلقائي: بيقيس جهارة الكليب (LUFS) ويكتب p.vol اللي يوصلها للهدف.
   بيغيّر رقم الكليب نفسه، فالمعاينة والتصدير بياخدوا نفس القيمة بالظبط. */
function gmAutoLevel(c,target){
 if(!c||!c.p)return null;
 target=target==null?-16:target;
 const buf=(typeof bufferOf==="function")?(bufferOf(c)||c.buf):(c.buf||null);
 if(!buf||typeof audLufs!=="function")return null;
 const m=audLufs(buf);
 if(!m||!isFinite(m.lufs))return null;
 /* البافر بيدخل الخلط من غير p.vol (الفوليوم بيتطبق في الميكسر)، فالمطلوب
    هو القيمة المطلقة اللي توصل البافر للهدف — مش ضربها في المستوى الحالي. */
 let next=Math.pow(10,(target-m.lufs)/20);
 next=Math.max(0,Math.min(2,next));
 c.p.vol=Math.round(next*1000)/1000;
 try{S.dirty=true}catch(e){}
 return {before:m.lufs,after:target,vol:c.p.vol,target:target};
}
try{window.gmAutoLevel=gmAutoLevel}catch(e){}
(window.INSP_AFTER=window.INSP_AFTER||[]).push(function(){
 const c=sel();if(!c||(c.type!=="audio"&&!(c.type==="media"&&c.abuf)))return;
 const el=document.getElementById("insp");if(!el||document.getElementById("fx_gain"))return;
 const wrap=document.createElement("div");wrap.innerHTML=fxCard(c);el.prepend(wrap.firstChild);
 const box=el.querySelector(".ds-card");
 /* القراءة مش كتابة: الكارت بيعرض fxNorm في fxCard، ومش من حقه يحط
    سلسلة معالجة كلها أصفار على الكليب لمجرد إن لوحة الخصائص اترسمت —
    ده كان بيسجّل خطوة تراجع وهمية بعد أي اختيار لكليب صوت. */
 const _fx0=fxNorm(c.p.fx);
 el.querySelectorAll(".ds-card input[type=range]").forEach(inp=>{
  inp.oninput=e=>{const k=e.target.dataset.k,u=e.target.dataset.u,v=+e.target.value;
   if(!c.p.fx)c.p.fx=_fx0;
   c.p.fx[k]=v;const lab=el.querySelector("#fxv_"+k);if(lab)lab.textContent=FXFMT(k,v,u);
   delete c._fxbuf;c._fxkey=null;
   /* من غير كده المعاينة تفضل على البافر الجاف لحد ما المستخدم يدوس «تطبيق» */
   clearTimeout(c._fxT);c._fxT=setTimeout(()=>{try{fxApply(c,true).then(()=>{try{req()}catch(e){}})}catch(e){}},350);};
 });
 el.querySelector("#fxGo").onclick=async()=>{
  const m=el.querySelector("#fxMsg");m.textContent="بحسب…";
  try{MODS.wake("tone")}catch(e){}
  const r=await fxApply(c);m.textContent=r?(fxCount(c.p.fx||_fx0)+" معالج متطبّق على المعاينة والتصدير"):"مفيش معالجة محددة";
  insp();req();
 };
 el.querySelector("#fxClr").onclick=()=>{c.p.fx=Object.assign({},FXDEF);delete c._fxbuf;c._fxkey=null;insp();req()};
 /* مستوى تلقائي: بيقيس جهارة الكليب (LUFS) ويظبط p.vol عشان يوصل لهدف.
    بيكتب رقم في الكليب نفسه، فالمعاينة والتصدير بياخدوا نفس القيمة. */
 const ab=el.querySelector("#fxAuto");
 if(ab)ab.onclick=()=>{
  const m=el.querySelector("#fxMsg");
  const r=gmAutoLevel(c,-16);
  if(!r){if(m)m.textContent="مفيش صوت في الكليب ده";return}
  try{toast("مستوى الكليب اتظبط تلقائيًا على "+r.target+" LUFS")}catch(e){}
  req();insp();
  /* insp() بيعيد بناء الكارت، فالرسالة بتتحط بعده */
  const m2=document.getElementById("fxMsg");
  if(m2)m2.textContent="المستوى اتظبط: "+r.before.toFixed(1)+" LUFS ← "+r.target+" LUFS (المستوى "+Math.round(r.vol*100)+"%)";
 };
});
if(window.MODS&&MODS.register){
 MODS.register("audiofx",{label:"أدوات الصوت",wake:()=>{},sleep:()=>{try{if(window.actx&&actx.state==="running")actx.suspend()}catch(e){}}});
}
window.FXKEYS=FXKEYS;window.FXDEF=FXDEF;window.fxNorm=fxNorm;window.fxCount=fxCount;
;
/* ==== mg.js ==== */
/* ==========================================================
   mg.js — وضع «موشن جرافيكس» (v0.31)
   نموذج وصفي مستوحى من Motion Canvas (MIT): مشهد = طبقات، كل طبقة
   بتدخل/تخرج بحركة، وبتتحول كليبات في التايم لاين الرئيسي عشان
   تتصدّر بنفس محرك التطبيق (فريم-فريم) من غير أي محرك زيادة.
   ========================================================== */
const MG_MOVES=["fade","pop","slide","zoomIn","blurIn","fadeUp","wipe"];
function mgMoves(){return MG_MOVES.filter(k=>TRANS&&TRANS[k])}
function mgPanel(add,g){
 const mv=mgMoves();
 const opts=mv.map(k=>`<option value="${k}">${TRANS[k].n||k}</option>`).join("");
 const box=document.createElement("div");box.className="ds-panel";
 box.innerHTML=DS.card({ic:IG("film",14),title:"موشن جرافيكس",badge:"نموذج مشاهد",
  sub:"اكتب المشهد، واختار الحركة، والتطبيق يحوّله طبقات متحركة في التايم لاين (تتصدّر زي أي كليب).",
  body:`<label class="ds-lab">العنوان</label><input id="mgT" class="ds-in" value="فكرة كبيرة">
  <label class="ds-lab">السطر الثاني (اختياري)</label><input id="mgS" class="ds-in" value="بسطر توضيحي صغير">
  <div class="ds-row"><div><label class="ds-lab">حجم العنوان</label><input id="mgSize" type="number" class="ds-in" value="120" min="30" max="260"></div>
  <div><label class="ds-lab">لون</label><input id="mgCol" type="color" value="#ffffff" style="width:100%;height:34px;border:0;background:none"></div></div>
  <div class="ds-row"><div><label class="ds-lab">حركة الدخول</label><select id="mgIn" class="ds-in">${opts}</select></div>
  <div><label class="ds-lab">حركة الخروج</label><select id="mgOut" class="ds-in"><option value="none">بدون</option>${opts}</select></div></div>
  <div class="ds-row"><div><label class="ds-lab">مدة العنصر (ث)</label><input id="mgDur" type="number" class="ds-in" value="3" min=".5" step=".5"></div>
  <div><label class="ds-lab">فاصل بين الطبقات</label><input id="mgStg" type="number" class="ds-in" value=".35" min="0" step="0.05"></div></div>
  <label class="ds-chk"><input id="mgShape" type="checkbox"> شريط خلف العنوان</label>
  <div class="ds-row" style="margin-top:10px"><button id="mgGo" class="ds-btn pri">أضف المشهد للتايم لاين</button></div>
  <p class="ds-note">النموذج الوصفي مستوحى من Motion Canvas (MIT) — التشغيل والتصدير بمحرك التطبيق نفسه.</p>`});
 g.appendChild(box);
 const el=id=>box.querySelector("#"+id);
 el("mgGo").onclick=()=>{
  const T=(el("mgT").value||"").trim(),SUB=(el("mgS").value||"").trim();
  if(!T&&!SUB)return toast("اكتب عنوان الأول");
  const size=Math.max(30,Math.min(260,+el("mgSize").value||120)),col=el("mgCol").value||"#fff";
  const tin=el("mgIn").value,tout=el("mgOut").value,du=Math.max(.5,+el("mgDur").value||3),stg=Math.max(0,+el("mgStg").value||0);
  snap();let t=S.t;const made=[];
  if(el("mgShape").checked&&T){
   const w=Math.min(.86,Math.max(.25,T.length*size/(S.w*1.6)));
   const c=addClip({type:"shape",track:"shape",kind:"rect",start:t,dur:du,p:{col:"#6c8cff",w:w,h:Math.min(.2,size/S.h*1.5),x:.5,y:.44,rot:0,soft:true,float:false,op:.9}},false);
   c.trIn="zoomIn";c.trOut=tout;c.trD=.4;made.push(c);
  }
  if(T){
   const c=addClip({type:"text",track:"text",text:T,start:t,dur:du,p:{size:size,col:col,x:.5,y:.5}},false);
   c.trIn=tin;c.trOut=tout;c.trD=.5;made.push(c);
  }
  if(SUB){
   const c=addClip({type:"text",track:"text",text:SUB,start:t+stg,dur:Math.max(1,du-stg),p:{size:Math.round(size*.38),col:col,x:.5,y:.62,op:.92}},false);
   c.trIn=tin;c.trOut=tout;c.trD=.45;made.push(c);
  }
  S.dur=Math.max(S.dur,Math.ceil(t+du+1));S.sel=made[0]?made[0].id:null;
  buildTL();insp();req();toast("اتضاف مشهد ("+made.length+" طبقة)");
 };
}
function mgBtn(){const top=document.querySelector("#top");if(!top||document.getElementById("bMG"))return;
 const b=document.createElement("button");b.id="bMG";b.className="ib";b.dataset.tip="موشن جرافيكس: مشهد متحرك من سطر";b.dataset.sc="";
 b.innerHTML='<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="4" width="18" height="14" rx="3"/><path d="M10 9l5 3-5 3z"/><path d="M8 21h8"/></svg>';
 b.onclick=()=>{tab="mg";buildTabs();buildGrid();gPanel(true)};
 const wb=document.getElementById("bWB")||document.getElementById("bExp");
 if(wb&&wb.parentNode)wb.parentNode.insertBefore(b,wb);else top.appendChild(b)}
/* زر «موشن جرافيكس» اتشال من الشريط: اللوحة اتشالت من الواجهة بقرار المستخدم
   («مش عايزها»). الكود باقي هنا ومش بيتنادى من أي حتة. */
;
/* ==== mp.js ==== */
/* ==========================================================
   mp.js — MediaPipe (Apache-2.0): إزالة الخلفية للصور
   بيتحمّل lazy (ESM + wasm + موديل سيلفي سجمنتيشن ~250KB).
   النتيجة بتتحول canvas شفاف بيتحط مكان الصورة، فالمعاينة
   والتصدير بياخدوا نفس النتيجة من غير أي مسار خاص.

   الحافة: الموديل بيرجّع قناع ثقة (0..1) بدقة 256، وبنكبّره لخطي
   على مقاس الصورة وبعدها عتبة بنطاق ناعم + ريشة 1-2 بكسل. قبل كده
   كنا بناخد outputCategoryMask (0/1) ونكبّره بأقرب بكسل، فالشعر كان
   بيطلع درج مربّع.
   ========================================================== */
const MPB=(window.MP_BASE||"./vendor/mp/");
/* المسار بيتحسب من عنوان الصفحة مش من عنوان السكربت: الكود ده بيتحط جوه
   الحزمة _b/b6.js، وimport() جوه الحزمة كان بيدوّر على _b/vendor/mp
   (مش موجود) فالموديل ما كانش بيحمّل خالص في التطبيق. */
function mpRoot(){try{return new URL(MPB,document.baseURI).href}catch(e){return MPB}}
function mpWasmDirs(){
 const root=mpRoot().replace(/\/+$/,"");
 return [root,root+"/wasm"];   /* الشحنة القديمة كان فيها فولدر wasm/ — بنجرّب الاتنين */
}
let _mpP=null;
function mpLoad(){
 if(_mpP)return _mpP;
 _mpP=(async()=>{
  const M=await import(mpRoot()+"vision_bundle.mjs");
  const model=mpRoot()+"selfie_segmenter.tflite";
  let last=null;
  for(const dir of mpWasmDirs()){
   try{
    const fileset=await M.FilesetResolver.forVisionTasks(dir);
    const seg=await M.ImageSegmenter.createFromOptions(fileset,{
     baseOptions:{modelAssetPath:model},
     runningMode:"IMAGE",outputCategoryMask:true,outputConfidenceMasks:true});
    return {M,seg,wasmDir:dir};
   }catch(e){last=e}
  }
  throw last||new Error("wasm مش موجود");
 })().catch(e=>{_mpP=null;throw new Error("تعذر تحميل MediaPipe: "+((e&&(e.message||e.type))||e))});
 return _mpP;
}
/* تكبير خطي (bilinear) لقناع الثقة من مقاس الموديل لمقاس الصورة */
function mpBilinear(f,mw,mh,w,h){
 const out=new Float32Array(w*h),sx=mw/w,sy=mh/h;
 const cl=(v,n)=>v<0?0:(v>n-1?n-1:v);
 for(let y=0;y<h;y++){
  const fy=(y+.5)*sy-.5,y0=Math.floor(fy),ty=fy-y0;
  const r0=cl(y0,mh)*mw,r1=cl(y0+1,mh)*mw;
  for(let x=0;x<w;x++){
   const fx=(x+.5)*sx-.5,x0=Math.floor(fx),tx=fx-x0;
   const c0=cl(x0,mw),c1=cl(x0+1,mw);
   const a=f[r0+c0],b=f[r0+c1],c=f[r1+c0],d=f[r1+c1];
   const top=a+(b-a)*tx,bot=c+(d-c)*tx;
   out[y*w+x]=top+(bot-top)*ty;
  }
 }
 return out;
}
/* نعومة الحافة: box blur منفصل (أفقي ثم رأسي) — تكلفته خطية */
function mpBlur(A,w,h,r){
 r=Math.max(1,Math.round(r));
 const tmp=new Uint16Array(w*h),res=new Uint8Array(w*h),n=2*r+1;
 for(let y=0;y<h;y++){
  const row=y*w;let sum=0;
  for(let k=-r;k<=r;k++)sum+=A[row+(k<0?0:(k>w-1?w-1:k))];
  for(let x=0;x<w;x++){
   tmp[row+x]=(sum/n)|0;
   const xa=x-r<0?0:(x-r>w-1?w-1:x-r),xb=x+r+1>w-1?w-1:x+r+1;
   sum+=A[row+xb]-A[row+xa];
  }
 }
 for(let x=0;x<w;x++){
  let sum=0;
  for(let k=-r;k<=r;k++)sum+=tmp[(k<0?0:(k>h-1?h-1:k))*w+x];
  for(let y=0;y<h;y++){
   res[y*w+x]=(sum/n)|0;
   const ya=y-r<0?0:(y-r>h-1?h-1:y-r),yb=y+r+1>h-1?h-1:y+r+1;
   sum+=tmp[yb*w+x]-tmp[ya*w+x];
  }
 }
 return res;
}
/* النموذج بيرجّع قناة ثقة واحدة، ومش مضمون إنها «الشخص» ولا «الخلفية» —
   بنحددها بمقارنة متوسطها بنسبة بكسل الشخص في categoryMask (الموديل بيرجّع
   الاتنين في نفس النداء). قبل كده الكود كان بيفترض إنها الشخص على طول. */
function mpPersonInverted(conf,mw,mh,cat){
 if(!cat)return false;
 const u=cat.getAsUint8Array(),step=Math.max(1,Math.floor(conf.length/20000));
 let sp=0,np=0,sb=0,nb=0;
 for(let k=0;k<conf.length;k+=step){ if(u[k]){sp+=conf[k];np++} else {sb+=conf[k];nb++} }
 if(!np||!nb)return false;
 return (sp/np)<(sb/nb);   /* الشخص لازم يكون أعلى ثقة — لو أقل، القناة معكوسة */
}
/* قناع ثقة → ألفا 0..255 على مقاس الصورة: عتبة بنطاق ناعم + ريشة */
function mpAlpha(conf,mw,mh,w,h,thr,feather,inv){
 const f0=mpBilinear(conf,mw,mh,w,h);
 let f=f0;
 if(inv){f=new Float32Array(f0.length);for(let i=0;i<f0.length;i++)f[i]=1-f0[i]}
 const t=thr==null?.5:Math.max(.02,Math.min(.98,+thr));
 const lo=t-.06,hi=t+.06;                      /* نطاق العتبة: 0.12 عشان التدرّج يبان */
 const A=new Uint8Array(w*h);
 for(let i=0;i<A.length;i++){
  let a=(f[i]-lo)/(hi-lo);
  a=a<=0?0:(a>=1?1:a);
  A[i]=(a*a*(3-2*a)*255)|0;                     /* smoothstep */
 }
 const fr=feather==null?1.5:+feather;
 return fr>0?mpBlur(A,w,h,fr):A;
}
async function mpCut(el,opt){
 opt=opt||{};
 const {seg}=await mpLoad();
 const W=el.naturalWidth||el.videoWidth||el.width,H=el.naturalHeight||el.videoHeight||el.height;
 const maxSide=1280,k=Math.min(1,maxSide/Math.max(W,H));
 const w=Math.max(2,Math.round(W*k)),h=Math.max(2,Math.round(H*k));
 const src=document.createElement("canvas");src.width=w;src.height=h;
 const sx=src.getContext("2d",{willReadFrequently:true});sx.drawImage(el,0,0,w,h);
 const res=seg.segment(src);
 const out=document.createElement("canvas");out.width=w;out.height=h;
 const ox=out.getContext("2d");ox.drawImage(src,0,0);
 const img=ox.getImageData(0,0,w,h),d=img.data;
 const color=opt.color||null;
 const rgb=color?[parseInt(color.slice(1,3),16),parseInt(color.slice(3,5),16),parseInt(color.slice(5,7),16)]:null;
 const conf=res.confidenceMasks&&res.confidenceMasks[0];
 let A=null;
 if(conf){
  try{
   const inv=mpPersonInverted(conf.getAsFloat32Array(),conf.width,conf.height,res.categoryMask);
   A=mpAlpha(conf.getAsFloat32Array(),conf.width,conf.height,w,h,opt.threshold,opt.feather,false); /* القناة = احتمال الشخص (مقاس ٨٧٥×١٣١٣: 1 في الوش و0 في الركن) */
  }catch(e){A=null}
 }
 if(!A){
  /* احتياطي: لو الموديل رجّع categoryMask بس، بنستخدمه ثنائي زي الأول */
  const m=res.categoryMask,md=m?m.getAsUint8Array():null;
  A=new Uint8Array(w*h);
  for(let y=0;y<h;y++){
   const my=Math.min(m.height-1,Math.floor(y*m.height/h));
   for(let x=0;x<w;x++){
    const mx=Math.min(m.width-1,Math.floor(x*m.width/w));
    A[y*w+x]=md&&md[my*m.width+mx]?0:255; /* غير صفر = خلفية */
   }
  }
 }
 for(let i=0;i<w*h;i++){
  const a=A[i],p=i*4;
  if(rgb){
   if(a<255){const t=a/255;
    d[p]=d[p]*t+rgb[0]*(1-t);d[p+1]=d[p+1]*t+rgb[1]*(1-t);d[p+2]=d[p+2]*t+rgb[2]*(1-t)}
   d[p+3]=255;
  }else d[p+3]=a;
 }
 ox.putImageData(img,0,0);
 if(res.close)res.close();
 return out;
}
async function mpApply(c,quiet){
 if(!c||c.type!=="media"||!c.el)return null;
 if(c.el.tagName!=="IMG")throw new Error("دلوقتي الصور بس — الفيديو في المرحلة الجاية");
 const cut=await mpCut(c.el,{color:c.p.bgColor||null,threshold:c.p.bgThr,feather:c.p.bgFeather});
 if(!c._bgOrig)c._bgOrig=c.el;
 c._bgCut=cut;c.el=cut;
 if(!quiet)toast("اتشالت الخلفية");
 req();return cut;
}
function mpRestore(c){
 if(!c||!c._bgOrig)return;
 c.el=c._bgOrig;delete c._bgOrig;delete c._bgCut;req();
}
function mpCard(c){
 const on=!!c._bgCut;
 const isImg=c.el&&c.el.tagName==="IMG";
 const th=c.p.bgThr==null?.5:c.p.bgThr, fe=c.p.bgFeather==null?1.5:c.p.bgFeather;
 return DS.card({ic:IG("scissors",14),title:"إزالة الخلفية",badge:"MediaPipe",
  sub:isImg?"بيشتغل على الصور: بيفصل الشخص ويحط مكانه خلفية لون أو شفافية.":"الفيديو لسه مش مدعوم في المرحلة دي.",
  body:`<label class="ds-lab">الخلفية البديلة</label>
   <div class="ds-seg" id="mpSeg"><button data-m="alpha"${!c.p.bgColor?' class="on"':''}>شفافة</button><button data-m="color"${c.p.bgColor?' class="on"':''}>لون</button></div>
   <div id="mpColWrap" style="margin-top:10px;display:${c.p.bgColor?'block':'none'}">
    <label class="ds-lab">لون الخلفية</label>
    <input id="mpCol" type="color" value="${c.p.bgColor||"#101826"}">
   </div>
   <label class="ds-lab" style="margin-top:10px">عتبة الحافة <b class="ds-slv" id="mpThrV">${(+th).toFixed(2)}</b></label>
   <input id="mpThr" type="range" min="0.3" max="0.7" step="0.01" value="${th}">
   <label class="ds-lab">ريشة الحافة (بكسل) <b class="ds-slv" id="mpFeV">${(+fe).toFixed(1)}</b></label>
   <input id="mpFe" type="range" min="0" max="3" step="0.5" value="${fe}">
   <div class="ds-acts"><button class="ds-btn pri" id="mpGo"${isImg?"":" disabled"}>${on?"إعادة الحساب":"افصل الخلفية"}</button><button class="ds-btn gh" id="mpBack"${on?"":" disabled"}>إرجاع</button></div>
   <p class="ds-note" id="mpMsg">${on?"متطبقة":"مش متطبقة"}</p>`});
}
(window.INSP_AFTER=window.INSP_AFTER||[]).push(function(){
 const c=sel();if(!c||c.type!=="media"||!c.el)return;
 const el=document.getElementById("insp");if(!el||document.getElementById("mpGo"))return;
 const wrap=document.createElement("div");wrap.innerHTML=mpCard(c);el.appendChild(wrap.firstChild);
 const col=el.querySelector("#mpCol"),seg=el.querySelector("#mpSeg"),wrapC=el.querySelector("#mpColWrap"),msg=el.querySelector("#mpMsg");
 const thr=el.querySelector("#mpThr"),fe=el.querySelector("#mpFe");
 const sync=()=>{c.p.bgColor=seg.querySelector("button.on").dataset.m==="color"?(col.value||"#101826"):null;
  c.p.bgThr=+thr.value;c.p.bgFeather=+fe.value};
 const redraw=()=>{if(c._bgCut){c.el=c._bgOrig;delete c._bgOrig;delete c._bgCut;el.querySelector("#mpGo").click()}};
 seg.querySelectorAll("button").forEach(b=>b.onclick=()=>{
  seg.querySelectorAll("button").forEach(x=>x.classList.toggle("on",x===b));
  wrapC.style.display=b.dataset.m==="color"?"block":"none";
  sync();redraw();
 });
 col.oninput=()=>{sync();redraw()};
 thr.oninput=()=>{el.querySelector("#mpThrV").textContent=(+thr.value).toFixed(2);sync();redraw()};
 fe.oninput=()=>{el.querySelector("#mpFeV").textContent=(+fe.value).toFixed(1);sync();redraw()};
 el.querySelector("#mpGo").onclick=async()=>{
  msg.textContent="بحمّل الموديل…";
  try{MODS&&MODS.wake&&MODS.wake("mp")}catch(e){}
  try{await mpApply(c);msg.textContent="متطبقة"}catch(e){msg.textContent="فشل: "+e.message}
 };
 el.querySelector("#mpBack").onclick=()=>{mpRestore(c);insp();msg.textContent="مش متطبقة"};
});
if(window.MODS&&MODS.register){
 MODS.register("mp",{label:"MediaPipe",wake:()=>mpLoad().then(()=>{}),sleep:()=>{}});
}
;
/* ==== cv.js ==== */
/* ==========================================================
   cv.js — OpenCV.js (Apache-2.0, OpenCV 4.10.0)
   بيتحمّل في Worker منفصل عبر Blob + importScripts (ده الحل
   اللي اشتغل بعد ما التحميل العادي في الصفحة كان بيعلّق).
   الـWorker بيتقفل عند إغلاق اللوحة/تبديل التاب، فمفيش ذاكرة
   محجوزة ولا CPU وهو مش مستخدم.
   ========================================================== */
const CVW_SRC = `
let ready=false,pending=null;
function post(o){self.postMessage(o)}
self.onmessage=function(e){
 const m=e.data||{};
 if(m.cmd==="init"){
  try{importScripts(m.url)}catch(err){post({id:m.id,err:"import: "+String(err&&err.message||err)});return}
  const go=()=>{ready=true;post({id:m.id,ok:true,ver:(self.cv.getBuildInformation?String(self.cv.getBuildInformation()).split("\\n")[1]||"":"")})};
  if(self.cv&&self.cv.Mat)go();else{self.cv=self.cv||{};self.cv.onRuntimeInitialized=go}
  return;
 }
 if(m.cmd==="enhance"){
  if(!ready){post({id:m.id,err:"not ready"});return}
  try{
   const t0=Date.now();
   const {w,h,data,amount,denoise}=m;
   const src=new self.cv.Mat(h,w,self.cv.CV_8UC4);
   src.data.set(data);
   let cur=src;
   if(denoise>0){const k=denoise>50?5:3;const d=new self.cv.Mat();self.cv.medianBlur(cur,d,k);if(cur!==src)cur.delete();cur=d}
   const blur=new self.cv.Mat();
   self.cv.GaussianBlur(cur,blur,new self.cv.Size(0,0),1.2,1.2);
   const out=new self.cv.Mat();
   const a=Math.max(0,Math.min(2,amount/50));
   self.cv.addWeighted(cur,1+a,blur,-a,0,out);
   const res=new Uint8ClampedArray(out.data);
   post({id:m.id,ok:true,data:res,w:out.cols,h:out.rows,ms:Date.now()-t0});
   src.delete();blur.delete();out.delete();if(cur!==src)cur.delete();
  }catch(err){post({id:m.id,err:String(err&&err.message||err)})}
  return;
 }
 if(m.cmd==="close"){try{self.close()}catch(e){}}
};
`;
let _cvW=null,_cvP=null,_cvId=0,_cvQ={};
function cvLoad(){
 if(_cvP)return _cvP;
 _cvP=new Promise((res,rej)=>{
  try{
   const url=URL.createObjectURL(new Blob([CVW_SRC],{type:"text/javascript"}));
   const w=new Worker(url);
   w.onmessage=e=>{const m=e.data||{};const q=_cvQ[m.id];if(!q)return;delete _cvQ[m.id];m.err?q.rej(new Error(m.err)):q.res(m)};
   w.onerror=e=>{const err=new Error("worker: "+(e.message||"error"));for(const k in _cvQ){_cvQ[k].rej(err)}_cvQ={};_cvP=null};
   _cvW=w;
   const id=++_cvId;
   _cvQ[id]={res:()=>res(w),rej:rej};
   w.postMessage({cmd:"init",id,url:(window.CV_BASE||"https://goby-app.pages.dev/cv/")+"opencv.js"});
  }catch(e){rej(new Error("تعذر تشغيل OpenCV: "+e.message))}
 });
 _cvP.catch(()=>{_cvP=null});
 return _cvP;
}
function cvCall(msg){
 return cvLoad().then(w=>new Promise((res,rej)=>{
  const id=++_cvId;_cvQ[id]={res,rej};w.postMessage(Object.assign({id},msg));
 }));
}
function cvClose(){
 try{if(_cvW){_cvW.postMessage({cmd:"close"});_cvW.terminate()}}catch(e){}
 _cvW=null;_cvP=null;_cvQ={};
}
async function cvEnhance(el,amount,denoise){
 await cvLoad();
 const W=el.naturalWidth||el.videoWidth||el.width,H=el.naturalHeight||el.videoHeight||el.height;
 const maxSide=1600,k=Math.min(1,maxSide/Math.max(W,H));
 const w=Math.max(2,Math.round(W*k)),h=Math.max(2,Math.round(H*k));
 const src=document.createElement("canvas");src.width=w;src.height=h;
 const sx=src.getContext("2d",{willReadFrequently:true});sx.drawImage(el,0,0,w,h);
 const img=sx.getImageData(0,0,w,h);
 const r=await cvCall({cmd:"enhance",w,h,data:img.data,amount,denoise});
 if(r.err)throw new Error(r.err);
 const out=document.createElement("canvas");out.width=r.w;out.height=r.h;
 out.getContext("2d").putImageData(new ImageData(r.data,r.w,r.h),0,0);
 return {canvas:out,ms:r.ms};
}
async function cvApply(c,quiet){
 if(!c||c.type!=="media"||!c.el)return null;
 try{if(typeof MODS!=="undefined")MODS.wake("cv")}catch(e){}
 if(c.el.tagName!=="IMG")throw new Error("الصور بس دلوقتي");
 const amt=c.p.cvAmt==null?50:+c.p.cvAmt;
 const den=c.p.cvDen==null?50:+c.p.cvDen;
 const r=await cvEnhance(c.el,amt,den);
 if(!c._cvOrig)c._cvOrig=c.el;
 c.el=r.canvas;
 if(!quiet)toast("اتحسّنت الصورة ("+r.ms+"ms)");
 req();return r;
}
function cvRestore(c){
 if(!c||!c._cvOrig)return;
 c.el=c._cvOrig;delete c._cvOrig;req();
}
function cvCard(c){
 const on=!!c._cvOrig,isImg=c.el&&c.el.tagName==="IMG";
 const amt=c.p.cvAmt==null?50:+c.p.cvAmt,den=c.p.cvDen==null?50:+c.p.cvDen;
 return DS.card({ic:IG("sliders",14),title:"تحسين الصورة",badge:"OpenCV 4.10",
  sub:isImg?"إزالة ضوضاء + توضيح الحواف (unsharp mask) — بيشتغل في Worker منفصل.":"الصور بس دلوقتي.",
  body:`<label class="ds-lab">قوة التوضيح <span id="cvAmtV">${amt}</span></label>
   <input id="cvAmt" class="ds-in" type="range" min="0" max="100" value="${amt}">
   <label class="ds-lab">إزالة الضوضاء <span id="cvDenV">${den}</span></label>
   <input id="cvDen" class="ds-in" type="range" min="0" max="100" value="${den}">
   <div class="ds-acts"><button class="ds-btn pri" id="cvGo"${isImg?"":" disabled"}>${on?"إعادة الحساب":"حسّن الصورة"}</button><button class="ds-btn gh" id="cvBack"${on?"":" disabled"}>إرجاع</button></div>
   <p class="ds-note" id="cvMsg">${on?"متطبقة":"مش متطبقة"} · المحرك بيتحمّل أول مرة بس (~10 ميجا) · Apache-2.0</p>`});
}
(window.INSP_AFTER=window.INSP_AFTER||[]).push(function(){
 const c=sel();if(!c||c.type!=="media"||!c.el)return;
 const el=document.getElementById("insp");if(!el||document.getElementById("cvGo"))return;
 const wrap=document.createElement("div");wrap.innerHTML=cvCard(c);el.appendChild(wrap.firstChild);
 const amt=el.querySelector("#cvAmt"),den=el.querySelector("#cvDen");
 amt.oninput=()=>{c.p.cvAmt=+amt.value;el.querySelector("#cvAmtV").textContent=amt.value};
 den.oninput=()=>{c.p.cvDen=+den.value;el.querySelector("#cvDenV").textContent=den.value};
 el.querySelector("#cvGo").onclick=async()=>{
  const b=el.querySelector("#cvGo"),msg=el.querySelector("#cvMsg");
  b.disabled=true;msg.textContent="بيشتغل...";
  try{await cvApply(c,true);insp();}catch(e){msg.textContent="خطأ: "+e.message;b.disabled=false}
 };
 el.querySelector("#cvBack").onclick=()=>{cvRestore(c);insp()};
});
if(typeof MODS!=="undefined"){
 MODS.register("cv",{label:"OpenCV",wake:()=>{},sleep:()=>cvClose()});
}
;
/* ==== presets.js ==== */
/* ==========================================================
   presets.js — 100 لوحة ألوان جاهزة (Visual identities)
   كل لوحة بتحدد: لون النص + لون الهالة/الجلو + لون الحد الخارجي
   + لون الأيقونات. التوليد من موديل واحد فمفيش لوحات مكررة.
   ========================================================== */
const PAL_FAMS=[
 {k:"warm",n:"دافي",h0:8,h1:44,s0:72,s1:96,l0:64,l1:82,gl:52,st:12},
 {k:"cool",n:"بارد",h0:190,h1:252,s0:62,s1:92,l0:66,l1:84,gl:50,st:10},
 {k:"neon",n:"نيون",h0:120,h1:330,s0:96,s1:100,l0:70,l1:90,gl:58,st:5},
 {k:"pastel",n:"باستيل",h0:10,h1:330,s0:44,s1:62,l0:86,l1:94,gl:72,st:34},
 {k:"cinema",n:"سينمائي",hs:[22,32,190,200,28,182,206,36,196,24],h0:18,h1:206,s0:58,s1:86,l0:62,l1:80,gl:44,st:8},
 {k:"egypt",n:"مصري تحريري",hs:[42,48,36,198,206,190,30,212,45,200],h0:34,h1:212,s0:48,s1:78,l0:60,l1:78,gl:42,st:14},
 {k:"mono",n:"مونو",h0:220,h1:220,s0:0,s1:8,l0:78,l1:96,gl:56,st:6},
 {k:"contrast",n:"تباين عالي",h0:0,h1:60,s0:88,s1:100,l0:72,l1:88,gl:50,st:0},
 {k:"candy",n:"كاندي",h0:288,h1:360,s0:70,s1:94,l0:70,l1:86,gl:56,st:12},
 {k:"earth",n:"ترابي",h0:24,h1:120,s0:34,s1:56,l0:62,l1:78,gl:40,st:16},
 {k:"ocean",n:"محيط",h0:186,h1:216,s0:70,s1:96,l0:48,l1:66,gl:36,st:8},
 {k:"ice",n:"جليدي",h0:172,h1:196,s0:36,s1:58,l0:86,l1:95,gl:74,st:30},
 {k:"mint",n:"نعناعي",h0:150,h1:172,s0:52,s1:74,l0:74,l1:88,gl:60,st:18},
 {k:"forest",n:"غابة",h0:96,h1:140,s0:44,s1:68,l0:52,l1:70,gl:34,st:10},
 {k:"sand",n:"رملي",h0:32,h1:44,s0:26,s1:44,l0:78,l1:90,gl:64,st:26},
 {k:"rust",n:"صدأ",h0:10,h1:26,s0:58,s1:80,l0:44,l1:60,gl:30,st:6},
 {k:"berry",n:"توت",h0:306,h1:338,s0:56,s1:82,l0:56,l1:74,gl:38,st:10},
 {k:"violet",n:"بنفسجي",h0:262,h1:288,s0:60,s1:88,l0:62,l1:80,gl:44,st:8},
 {k:"royal",n:"ملكي",h0:246,h1:264,s0:74,s1:96,l0:40,l1:58,gl:28,st:6},
 {k:"sunset",n:"غروب",hs:[12,20,28,336,344,352,8,16,340,348],h0:16,h1:348,s0:76,s1:98,l0:58,l1:76,gl:44,st:8}
];
const PAL_VARS=["فاتح","غامق","هادئ","جريء","كلاسيك","عصري","ناعم","قوي","مضيء","عميق"];
const PALETTES=(()=>{
 const out=[];
 /* فاصل بسيط بين لونين على عجلة HSL — بيستخدم عشان نضمن مفيش لوحة مكررة */
 const hd=(a,b)=>{let d=Math.abs(a-b)%360;return d>180?360-d:d};
 const clash=(h,s,l)=>{
  for(const p of out){
   const q=p._hsl;
   if(hd(h,q[0])<9&&Math.abs(s-q[1])<9&&Math.abs(l-q[2])<5)return true;
  }
  return false;
 };
 PAL_FAMS.forEach((f,fi)=>{
  for(let i=0;i<10;i++){
   const t=i/9;
   const h0=f.hs?f.hs[i]:Math.round(f.h0+(f.h1-f.h0)*t);
   const s0=Math.round(f.s0+(f.s1-f.s0)*((i%3)/2));
   const l0=Math.round(f.l0+(f.l1-f.l0)*(i/9));
   let h=h0,s=s0,l=l0,tries=0;
   /* لو اللون قريب من لوحة موجودة، نبعّد الإضاءة شوية لحد ما يبقى مختلف */
   while(fi>=10&&clash(h,s,l)&&tries<8){l=Math.max(28,Math.min(94,l+(tries%2?7:-7)-Math.floor(tries/2)*2));tries++}
   const fill=`hsl(${h} ${s}% ${l}%)`;
   const glow=`hsl(${(h+16)%360} ${Math.min(100,s+8)}% ${Math.max(30,f.gl)}%)`;
   const stroke=`hsl(${h} ${Math.max(12,s-38)}% ${f.st}%)`;
   const icon=`hsl(${(h+34)%360} ${Math.min(100,s+12)}% ${Math.min(78,Math.max(52,l-6))}%)`;
   const p={id:f.k+"-"+(i+1),fam:f.k,famN:f.n,name:f.n+" · "+PAL_VARS[i],fill,glow,stroke,icon,_hsl:[h,s,l]};
   out.push(p);
  }
 });
 out.forEach(p=>{delete p._hsl});
 return out;
})();
let _palSel=null,_palQ="",_palFam="all";
function palApply(p,quiet){
 if(!p)return 0;
 let n=0;
 S.clips.forEach(c=>{
  if(c.type==="text"){c.p.col=p.fill;c.p.glow=p.glow;c.p.stroke=p.stroke;if(!c.p.sw)c.p.sw=.12;n++}
  else if(c.type==="shape"){c.p.col=p.icon;n++}
 });
 S.palId=p.id;
 try{req();buildTL()}catch(e){}
 if(!quiet)toast("اتطبقت اللوحة: "+p.name);
 return n;
}
function palCard(){
 const cur=PALETTES.find(p=>p.id===S.palId);
 return `<div class="ds-card" id="palCard"><div class="ds-hd"><span class="ds-ic">${IG('palette',14)}</span><b>لوحة الألوان</b><span class="ds-badge">${PALETTES.length} لوحة</span></div>
  <p class="ds-note" style="margin-top:0">${cur?("الحالية: <b>"+cur.name+"</b>"):"اختار لوحة تطبّق على كل النصوص (لون + هالة + حد) والأيقونات مرة واحدة."}</p>
  <div class="ds-acts"><button class="ds-btn pri" id="palOpen">${cur?"تغيير اللوحة":"افتح اللوحات"}</button></div></div>`;
}
function palOpen(){
 if(document.getElementById("palOv")){document.getElementById("palOv").remove();return}
 const ov=document.createElement("div");ov.id="palOv";
 ov.style.cssText="position:fixed;inset:0;z-index:330;background:#000b;backdrop-filter:blur(7px);display:flex;align-items:center;justify-content:center;padding:14px";
 const fams=[["all","الكل"]].concat(PAL_FAMS.map(f=>[f.k,f.n]));
 ov.innerHTML=`<div class="ds-card" style="max-width:760px;width:100%;max-height:90vh;display:flex;flex-direction:column">
  <div class="ds-hd"><span class="ds-ic">${IG('palette',14)}</span><b>لوحات الألوان</b><span class="ds-badge">${PALETTES.length} هوية</span></div>
  <div class="ds-row" style="gap:8px;align-items:center"><input class="ds-in" id="palSearch" placeholder="ابحث بالاسم أو العائلة…" style="flex:1"><button class="ds-btn gh" id="palX" style="flex:0 0 auto">إغلاق</button></div>
  <div class="ds-seg" id="palFams" style="margin-top:8px;flex-wrap:wrap"></div>
  <div id="palGrid" style="margin-top:10px;overflow:auto;display:grid;grid-template-columns:repeat(auto-fill,minmax(126px,1fr));gap:8px;padding:2px"></div>
  <div class="ds-row" style="margin-top:10px;align-items:center"><span class="ds-note" id="palSelN" style="margin:0;flex:1">اختار لوحة…</span><button class="ds-btn pri" id="palGo" style="flex:0 0 auto" disabled>طبّق على الكل</button></div>
 </div>`;
 document.body.appendChild(ov);
 const grid=ov.querySelector("#palGrid"),famBox=ov.querySelector("#palFams"),selN=ov.querySelector("#palSelN"),go=ov.querySelector("#palGo");
 const paintFams=()=>{famBox.innerHTML="";fams.forEach(([k,l])=>{const b=document.createElement("button");b.textContent=l;if(k===_palFam)b.classList.add("on");b.onclick=()=>{_palFam=k;paintFams();paint()};famBox.appendChild(b)})};
 const paint=()=>{
  const q=_palQ.trim();
  const list=PALETTES.filter(p=>(_palFam==="all"||p.fam===_palFam)&&(!q||p.name.includes(q)||p.famN.includes(q)));
  grid.innerHTML="";
  list.forEach(p=>{
   const b=document.createElement("button");
   b.style.cssText="display:flex;flex-direction:column;align-items:center;gap:4px;padding:10px 6px;border-radius:14px;cursor:pointer;border:1px solid "+(_palSel===p.id?"#fff":"#ffffff1f")+";background:linear-gradient(160deg,#1b2036,#0f1322);box-shadow:0 6px 14px #0007,inset 0 1px 0 #ffffff1a";
   b.innerHTML=`<span style="font-size:19px;font-weight:800;color:${p.fill};text-shadow:0 0 9px ${p.glow},0 0 2px ${p.glow};-webkit-text-stroke:1px ${p.stroke}">أبجد</span>
    <span style="font-size:10px;color:#a9b7d4">${p.name}</span>
    <span style="display:flex;gap:4px;margin-top:2px"><i style="width:12px;height:12px;border-radius:4px;background:${p.fill};box-shadow:0 0 6px ${p.glow}"></i><i style="width:12px;height:12px;border-radius:4px;background:${p.stroke};border:1px solid #ffffff33"></i><i style="width:12px;height:12px;border-radius:4px;background:${p.icon}"></i></span>`;
   b.onclick=()=>{_palSel=p.id;selN.innerHTML="اللوحة: <b>"+p.name+"</b>";go.disabled=false;paint()};
   grid.appendChild(b);
  });
  if(!list.length)grid.innerHTML='<div class="ds-note" style="grid-column:1/-1;text-align:center;padding:16px">مفيش لوحة بالبحث ده.</div>';
 };
 ov.querySelector("#palSearch").oninput=e=>{_palQ=e.target.value;paint()};
 ov.querySelector("#palX").onclick=()=>ov.remove();
 go.onclick=()=>{const p=PALETTES.find(x=>x.id===_palSel);if(!p)return;const n=palApply(p);ov.remove();try{insp()}catch(e){};toast("اتطبقت على "+n+" عنصر")};
 paintFams();paint();
}
(window.INSP_AFTER=window.INSP_AFTER||[]).push(function(){
 const c=sel();if(!c||c.type!=="text")return;
 const el=document.getElementById("insp");if(!el||document.getElementById("palCard"))return;
 const wrap=document.createElement("div");wrap.innerHTML=palCard();el.appendChild(wrap.firstChild);
 const b=el.querySelector("#palOpen");if(b)b.onclick=()=>palOpen();
});
window.palOpen=palOpen;window.palApply=palApply;window.PALETTES=PALETTES;
;
/* ==== st-core.js ==== */
/* ==========================================================
   Goby mon — PRO MOTION GRAPHICS & 3D STUDIO
   st-core.js — النواة المشتركة: سجل الأدوات، المشاريع، الكي فريمز،
   جسر الرسم داخل التايم لاين، وجسر التصدير.
   ========================================================== */
const STC={
 key:"goby.studio.v1", tools:{}, order:[],
 reg(def){this.tools[def.id]=def;this.order.push(def.id);return def},
 get(id){return this.tools[id]||null},
 manifest(){return (window.TOOLMAN||[])},
 list(){
  const out=[],seen=new Set();
  for(const e of this.manifest()){const t=this.tools[e.id];
   out.push(t||{id:e.id,name:e.name,cat:e.cat||"أدوات",desc:"",icon:"◆",stub:1,file:e.file});seen.add(e.id)}
  for(const id of this.order){const t=this.tools[id];if(t&&!seen.has(id))out.push(t)}
  return out.filter(Boolean)},
 drop(id){try{delete this.tools[id]}catch(e){}this.order=this.order.filter(x=>x!==id)},
 read(k,d){try{const v=JSON.parse(localStorage.getItem(this.key+"."+k)||"null");return v==null?d:v}catch(e){return d}},
 write(k,v){try{localStorage.setItem(this.key+"."+k,JSON.stringify(v))}catch(e){}},
 favs(){return this.read("fav",[])},
 isFav(id){return this.favs().indexOf(id)>=0},
 setFav(id,on){const f=this.favs().filter(x=>x!==id);if(on)f.unshift(id);this.write("fav",f)},
 recent(){return this.read("recent",[])},
 pushRecent(id){const r=this.recent().filter(x=>x!==id);r.unshift(id);this.write("recent",r.slice(0,8))},
 projects(){return this.read("projects",[])},
 saveProject(p){const all=this.projects();const i=all.findIndex(x=>x.id===p.id);p.ts=Date.now();
  if(i<0)all.unshift(p);else all[i]=p;this.write("projects",all.slice(0,40));return p},
 delProject(id){this.write("projects",this.projects().filter(x=>x.id!==id))},
 newId(){try{if(typeof S!=="undefined"&&S&&typeof S.uid==="number")return S.uid++}catch(e){}
  return Date.now()},
 clamp(v,a,b){return Math.max(a,Math.min(b,v))},
 ease(k,t){const E={lin:t=>t,smooth:t=>t*t*(3-2*t),in:t=>t*t*t,out:t=>1-Math.pow(1-t,3),back:t=>{const c1=1.70158,c3=c1+1;return 1+c3*Math.pow(t-1,3)+c1*Math.pow(t-1,2)}};
  return (E[k]||E.lin)(STC.clamp(t,0,1))}
};

/* ---------- جسر الرسم داخل التايم لاين الرئيسي ---------- */
const STCLIP={
 cache:new Map(),dbg:{calls:0,off:0,renders:0,err:[]},
 /* مكتبة الأداة (three.js لأدوات 3D مثلًا) لازم تكون محمّلة قبل الرسم. الأداة لما المكتبة
    مش موجودة بترسم رسالة «مش محمّل» ويفضل الكليب ناقص — وده اللي كان بيحصل مع أي مشروع
    محفوظ فيه كليب 3D بيتفتح على طول. بنحمّلها مرة واحدة وبنطلب رسمة تانية بعدها. */
 libs:{},
 ensureLib(tool){
  if(!tool||!tool.libSrc||!tool.lib)return true;
  try{if(window[tool.lib])return true}catch(e){return true}
  if(this.libs[tool.libSrc])return false;
  this.libs[tool.libSrc]=1;
  try{
   const s=document.createElement("script");
   s.src=tool.libSrc;
   s.onload=()=>{this.libs[tool.libSrc]=0;
   /* المعاينة بتترسم عند الطلب، فمجرّد تحميل المكتبة مش كفاية: بنطلب رسمة كذا مرة
      لحد ما الأداة تلاقي مكتبتها وتطلع الكليب بدل رسالة «مش محمّل» */
   let n=0;const iv=setInterval(()=>{n++;try{if(window.S)window.S.dirty=true;if(window.reqFull)window.reqFull();else if(window.req)window.req()}catch(e){}if(n>7)clearInterval(iv)},450);};
   s.onerror=()=>{this.libs[tool.libSrc]=0};
   document.head.appendChild(s);
  }catch(e){this.libs[tool.libSrc]=0}
  return false;
 },
 off(c){
  const tool=STC.get(c.st&&c.st.tool);
  if(!tool||tool.stub){this.need(c.st&&c.st.tool);return null}
  if(!this.ensureLib(tool))return null;
  let size={w:1080,h:1080};try{size=tool.size?tool.size(c.st.params):size}catch(e){}
  /* دقة رسم الأداة: ١ في التصدير، وأقل منها أثناء التشغيل — الكارت بيتحسب بالحجم الكامل كل فريم
     وهو معروض في كادر أصغر منه بكتير. الرسم نفسه هو نفس الكود، بس على كانفس أصغر. */
  const k=Math.max(.2,Math.min(1,+this.pq||1));
  const rw=Math.max(2,Math.round(size.w*k)), rh=Math.max(2,Math.round(size.h*k));
  const key=c.id+"|"+rw+"x"+rh;
  let e=this.cache.get(key);
  if(!e){const cv=document.createElement("canvas");cv.width=rw;cv.height=rh;
   const gl=document.createElement("canvas");gl.width=rw;gl.height=rh;
   e={cv,gl,ok:false};this.cache.set(key,e)}
  return {tool,size,cv:e.cv,gl:e.gl,entry:e};
 },
 draw(ctx,c,t,w,h,px,py){
  this.dbg.calls++;
  const o=this.off(c);if(!o){this.dbg.off++;return}
  let local=Math.max(0,t-(c.start||0));
  if(c.st&&c.st.rev)local=Math.max(0,(c.dur||1)-local);
  try{
   let sp=c.st.params;
   if(c.kf){let any=false;const cp=Object.assign({},sp);
    for(const k in c.kf){if(k.indexOf("st.")!==0)continue;if(!c.kf[k]||!c.kf[k].length)continue;cp[k.slice(3)]=kfVal(c,k,local);any=true}
    if(any)sp=cp}
   o.tool.render(o.gl,sp,local,c.st);
   const g2=o.cv.getContext("2d");
   g2.clearRect(0,0,o.cv.width,o.cv.height);
   g2.drawImage(o.gl,0,0,o.cv.width,o.cv.height);
   o.entry.ok=true;this.dbg.renders++;
   try{const dd=g2.getImageData(0,0,Math.min(80,o.cv.width),Math.min(80,o.cv.height)).data;let n=0;
    for(let i=3;i<dd.length;i+=4)if(dd[i]>8)n++;this.dbg.px=n}catch(e){this.dbg.px="err:"+e.message}
  }catch(e){this.dbg.err.push(String(e&&e.message||e));if(!o.entry.ok)return}
  const dw=(c.p&&c.p.w?c.p.w:.6)*w, dh=dw*o.size.h/o.size.w;
  ctx.drawImage(o.cv,px-dw/2,py-dh/2,dw,dh);
 },
 need(id){
  if(!id)return;this._need=this._need||{};
  if(this._need[id])return;this._need[id]=1;
  if(window.STU&&STU.loadTool)STU.loadTool(id).then(ok=>{this._need[id]=0;if(ok){try{if(window.reqFull)window.reqFull();else if(window.req)window.req()}catch(e){}}});
 },
 free(id){for(const k of [...this.cache.keys()])if(k.startsWith(id+"|"))this.cache.delete(k)},
 addToTimeline(proj){
  if(typeof S==="undefined"||typeof buildTL!=="function")return null;
  const tool=STC.get(proj.tool);if(!tool)return null;
  const size=tool.size?tool.size(proj.params):{w:1080,h:1080};
  let tr=S.tracks.find(t=>t.studio);
  if(!tr){tr={id:"t"+Date.now().toString(36),k:"media",n:"استوديو",studio:true};S.tracks.unshift(tr)}
  try{if(typeof snap==="function")snap()}catch(e){}
  const dur=Math.max(.5,proj.dur||5);
  let wf=.6;
  try{const pj=(S.w&&S.h)?S.w/S.h:0,ta=size.w/size.h;if(pj&&Math.abs(ta/pj-1)<.06)wf=1}catch(e){}
  const c={id:STC.newId(),type:"studio",track:tr.id,start:Math.max(0,S.t||0),dur,
   p:{x:.5,y:.5,sc:1,op:1,w:wf},st:{tool:proj.tool,params:JSON.parse(JSON.stringify(proj.params)),w:size.w,h:size.h}};
  S.clips.push(c);S.dur=Math.max(S.dur||0,c.start+dur);S.sel=c.id;S.dirty=true;
  try{buildTL();insp();req();toast("اتضاف للتايم لاين — تقدر تحركه وتغيّر حجمه")}catch(e){}
  return c;
 }
};

try{window.STC=STC;window.STCLIP=STCLIP}catch(e){}

/* ---------- تصدير لقطة PNG من أي أداة ---------- */
function stDownload(blob,name){const a=document.createElement("a");a.href=URL.createObjectURL(blob);a.download=name;
 document.body.appendChild(a);a.click();setTimeout(()=>{URL.revokeObjectURL(a.href);a.remove()},1500)}
async function stExportPNG(canvas,name){return new Promise(res=>{canvas.toBlob(b=>{if(b){stDownload(b,name||"studio.png")}res(!!b)},"image/png")})}
;
/* ==== st-cpp3d.js ==== */
/* st-cpp3d.js — «مكتبة cpp-3d» كأداة جوّه Goby mon.
   ٩٦ ستايل طباعة/جرافيك بتتسطّب كتأثيرات على أي layer/نص عن طريق cpp3d-fx.js،
   والأداة دي بتعرض شيت المعاينة + مقياس أداء على جهاز المستخدم.
   التسطيب: install.md */
(function(){
 if(window.STCPP3D) return;
 const ID='cpp3d';
 const DEF={ w:1080, h:1350, cols:6, ink:'#d8a94a', bg:'#0b0d11', label:1, family:'print', dur:6, amt:1 };

 function sheetPrep(p,W,H){
  const fx=p.family==='optics'?window.CPP3D2:window.CPP3D;
  const list=(fx&&fx.presets)||[];
  const cols=Math.max(2,Math.min(10,p.cols|0));
  const rows=Math.max(1,Math.ceil(list.length/cols));
  const footer=p.label?Math.round(H*.083):0;
  return {fx:fx,list:list,cols:cols,rows:rows,footer:footer,cw:W/cols,chh:(H-footer)/rows};
 }
 /* خلايا الشيت من from لـto — بتتقسم على دفعات عشان فتح الأداة ما يعلّقش الواجهة */
 function sheetCells(g,p,W,H,st,from,to){
  const fx=st.fx,list=st.list,cols=st.cols,cw=st.cw,chh=st.chh;
  if(!fx){ g.fillStyle='#fff'; g.font='28px Cairo,sans-serif'; g.fillText('cpp3d-fx.js مش محمّل',40,80); return; }
  const cell=document.createElement('canvas');
  cell.width=Math.max(2,Math.round(cw)); cell.height=Math.max(2,Math.round(chh));
  const cg=cell.getContext('2d');
  const demo=document.createElement('canvas'); demo.width=cell.width; demo.height=cell.height;
  const dg=demo.getContext('2d');
  const grd=dg.createLinearGradient(0,0,cell.width,cell.height);
  grd.addColorStop(0,'#f2e6d0'); grd.addColorStop(0.5,'#c9a24a'); grd.addColorStop(1,'#2b2f3a');
  dg.fillStyle=grd; dg.fillRect(0,0,cell.width,cell.height);
  dg.fillStyle='#12151c'; dg.beginPath(); dg.arc(cell.width*0.42,cell.height*0.5,cell.height*0.30,0,Math.PI*2); dg.fill();
  dg.fillStyle='#e8ecf3'; dg.font=Math.round(cell.height*0.42)+'px Cairo,sans-serif';
  dg.textAlign='center'; dg.textBaseline='middle'; dg.fillText('ن',cell.width*0.5,cell.height*0.52);
  const end=Math.min(to,list.length);
  for(let i=from;i<end;i++){
    const pr=list[i];
    const x=(i%cols)*cw, y=Math.floor(i/cols)*chh;
    cg.clearRect(0,0,cell.width,cell.height);
    try{ fx.apply(cg, fx.defaults(pr.id), demo, cell.width, cell.height, 0, false); }
    catch(e){ cg.drawImage(demo,0,0); }
    g.drawImage(cell,x,y,cw,chh);
    if(p.label){
      const bar=Math.max(7,Math.min(20,Math.round(chh*.35)));
      g.fillStyle='rgba(0,0,0,.55)'; g.fillRect(x,y+chh-bar,cw,bar);
      g.fillStyle=p.ink; g.font=Math.max(6,Math.round(bar*.68))+'px Cairo,sans-serif'; g.textAlign='left'; g.textBaseline='middle';
      g.fillText('#'+pr.n,x+3,y+chh-bar/2);
    }
  }
 }
 function sheetFooter(g,p,W,H,st){
  if(!p.label) return;
  const scale=W/1080, footer=st.footer;
  g.fillStyle=p.ink;g.font='700 '+Math.max(12,Math.round(38*scale))+'px Cairo,sans-serif';g.textAlign='right';
  g.fillText(st.list.length+(p.family==='optics'?' ستايل بصريات وخامات':' ستايل طباعة وجرافيك'),W-16*scale,H-footer*.6,W-32*scale);
  g.fillStyle='#8b96a6';g.font=Math.max(9,Math.round(22*scale))+'px Cairo,sans-serif';
  g.fillText('المعرض المرجعي الكامل: ٦٣٠ ستايل',W-16*scale,H-footer*.22,W-32*scale);
 }
 function sheet(g, params, W, H){
  const p=Object.assign({},DEF,params||{});
  g.save();
  g.fillStyle=p.bg; g.fillRect(0,0,W,H);
  const st=sheetPrep(p,W,H);
  if(!st.fx){ g.fillStyle='#fff'; g.font='28px Cairo,sans-serif'; g.fillText('cpp3d-fx.js مش محمّل',40,80); g.restore(); return; }
  sheetCells(g,p,W,H,st,0,st.list.length);
  sheetFooter(g,p,W,H,st);
  g.restore();
 }

 const sheets=new Map(), builds=new Map();
 function paintSheet(cv,params){
  const p=Object.assign({},DEF,params||{}),W=cv.width,H=cv.height;
  const fx=p.family==='optics'?window.CPP3D2:window.CPP3D;
  const key=JSON.stringify([W,H,p.family,p.cols,p.bg,p.ink,p.label,fx&&fx.presets?fx.presets.length:0]);
  const hit=sheets.get(key);
  const g=cv.getContext('2d');
  if(hit){ g.clearRect(0,0,W,H); g.drawImage(hit,0,0); return; }
  /* كانفس المعاينة الحيّ بس هو اللي بيترسم على دفعات؛ التصدير وكليبات التايم لاين
     بيفضلوا يرنّدوا مرة واحدة كاملة عشان ما يتصدّرش شيت نصّه فاضي */
  let live=false;
  try{ const pv=document.getElementById('stPv'); live=!!(pv&&pv.contains(cv)); }catch(e){}
  if(!live){
   const sc=document.createElement('canvas');sc.width=W;sc.height=H;
   sheet(sc.getContext('2d'),p,W,H);
   sheets.set(key,sc);if(sheets.size>2)sheets.delete(sheets.keys().next().value);
   g.clearRect(0,0,W,H); g.drawImage(sc,0,0);
   return;
  }
  let b=builds.get(key);
  if(!b){
   const sc=document.createElement('canvas'); sc.width=W; sc.height=H;
   const sg=sc.getContext('2d');
   sg.fillStyle=p.bg; sg.fillRect(0,0,W,H);
   b={cv:sc,i:0,st:sheetPrep(p,W,H)};
   builds.set(key,b);
   const step=function(){
    if(builds.get(key)!==b) return;
    const CH=4;
    try{ sheetCells(b.cv.getContext('2d'),p,W,H,b.st,b.i,Math.min(b.st.list.length,b.i+CH)); }catch(e){}
    b.i=Math.min(b.st.list.length,b.i+CH);
    try{ const gg=cv.getContext('2d'); gg.clearRect(0,0,W,H); gg.drawImage(b.cv,0,0); }catch(e){}
    if(b.i>=b.st.list.length){
     try{ sheetFooter(b.cv.getContext('2d'),p,W,H,b.st); }catch(e){}
     sheets.set(key,b.cv); if(sheets.size>2)sheets.delete(sheets.keys().next().value);
     builds.delete(key);
     return;
    }
    (window.requestAnimationFrame||function(f){setTimeout(f,16)})(step);
   };
   (window.requestAnimationFrame||function(f){setTimeout(f,16)})(step);
  }
  g.clearRect(0,0,W,H); g.drawImage(b.cv,0,0);
 }
 /* تطبيق ستايل بضغطة على الشيت: كل خلية في الشيت = ستايل، والضغطة بتحوّلها لكليب تأثير */
 let lastFxClip=null;
 function applyStyleById(id,family,amt){
  try{
   const c=(typeof sel==='function')?sel():null;
   if(!window.addLibFxClip)return null;
   const start=c?c.start:(S.t||0);
   const dur=c?c.dur:Math.max(1,(S.dur||6)-(S.t||0));
   const a=(amt==null)?1:Math.max(0,Math.min(1,+amt));
   const clip=addLibFxClip([{type:'cpp3d',id:id,family:family||'print',amount:a}],start,dur);
   if(clip){lastFxClip=clip;try{clip.name='cpp-3d #'+id;buildTL();insp();req()}catch(e){}}
   if(typeof toast==='function')toast(clip?('اتطبّق ستايل cpp-3d #'+id+(c?' على الكليب المحدد':' على التايم لاين')):'مفيش مسار مؤثرات فاضي');
   return clip;
  }catch(e){return null}
 }
 function bindSheetClicks(){
  const pv=document.getElementById('stPv');
  if(!pv||pv.dataset.cppClick)return;
  pv.dataset.cppClick='1';
  pv.addEventListener('click',function(e){
   try{
    if(!window.STU||!STU.tool||STU.tool.id!==ID)return;
    const cv=pv.querySelector('canvas');if(!cv)return;
    const r=cv.getBoundingClientRect();if(!r.width||!r.height)return;
    const x=(e.clientX-r.left)/r.width*cv.width,y=(e.clientY-r.top)/r.height*cv.height;
    const q=Object.assign({},DEF,STU.params||{});
    const fx=q.family==='optics'?window.CPP3D2:window.CPP3D;if(!fx||!fx.presets)return;
    const cols=Math.max(2,Math.min(10,q.cols|0)),rows=Math.ceil(fx.presets.length/cols);
    const footer=q.label?Math.round(cv.height*.083):0;
    const cw=cv.width/cols,chh=(cv.height-footer)/rows;
    if(chh<=0)return;
    const col=Math.floor(x/cw),row=Math.floor(y/chh);
    if(row<0||row>=rows)return;
    const pr=fx.presets[row*cols+col];if(!pr)return;
    applyStyleById(pr.id,q.family,q.amt==null?1:q.amt);
   }catch(err){}
  });
 }
 const TOOL={
  id:ID, name:'مكتبة cpp-3d', cat:'جرافيك', icon:'◆',
  desc:'٣٠١ ستايل من cpp-3d-styles كتأثيرات، ومعرض مرجعي للـ٦٣٠ كامل.',
  params:DEF,
  size:function(p){ const q=Object.assign({},DEF,p||{}); return {w:q.w,h:q.h}; },
  render:paintSheet,
  ui:function(host,ctx){
   const p=ctx.get()||DEF;
   host.innerHTML='<label class="ds-lab" for="cppFamily">مجموعة المعاينة</label><select id="cppFamily" class="ds-in"><option value="print">طباعة وجرافيك (٩٦)</option><option value="optics">بصريات وخامات (٢٠٥)</option></select>'+
    '<label class="ds-lab" for="cppAmt">قوة الستايل <b id="cppAmtV"></b></label><input id="cppAmt" class="ds-in" type="range" min="0.05" max="1" step="0.05" value="'+(p.amt==null?1:p.amt)+'">'+
    '<label class="ds-lab" for="cppCols">الأعمدة</label><input id="cppCols" class="ds-in" type="number" min="2" max="10" value="6">'+
    '<p class="ds-note">دوس على أي ستايل في الشيت وهيتحط كتأثير على الكليب المحدد (أو على التايم لاين). سلايدر القوة بيحدد قوة الستايل الجديد، ولو كليب cpp-3d محدد بيتعدل معاه فورًا. المعرض المرجعي بيعرض كل الـ٦٣٠.</p>'+
    '<a href="assets/cpp3d/index.html" target="_blank" rel="noopener" class="ds-btn">افتح المعرض المرجعي</a>';
   const family=host.querySelector('#cppFamily'),cols=host.querySelector('#cppCols'),amtEl=host.querySelector('#cppAmt'),amtV=host.querySelector('#cppAmtV');family.value=p.family||'print';cols.value=p.cols||6;
   function paintAmt(){amtV.textContent=' '+Math.round((+amtEl.value)*100)+'%';}
   paintAmt();
   amtEl.oninput=function(){
    const v=Math.max(.05,Math.min(1,+amtEl.value||1));
    paintAmt();ctx.set({amt:v});
    try{
     const cands=[];
     try{ if(typeof sel==='function')cands.push(sel()); }catch(e){}
     if(lastFxClip&&(S.clips||[]).indexOf(lastFxClip)>=0)cands.push(lastFxClip);
     for(const c of cands){
      const fx=c&&c.p&&c.p.fx;
      if(fx&&fx.length&&fx[0].type==='cpp3d'){fx[0].amount=v;if(typeof req==='function')req();break;}
     }
    }catch(e){}
   };
   family.onchange=()=>ctx.set({family:family.value,cols:family.value==='optics'?10:6},true);
   cols.onchange=()=>ctx.set({cols:Math.max(2,Math.min(10,+cols.value||6))});
   bindSheetClicks();
  },
  /* مقياس أداء على جهاز المستخدم: متوسط ms/فريم لكل kernel عند 1080p */
  bench:function(){
   const fx=window.CPP3D; if(!fx) return null;
   const W=1920,H=1080;
   const src=document.createElement('canvas'); src.width=W; src.height=H;
   const sg=src.getContext('2d');
   const grd=sg.createLinearGradient(0,0,W,H);
   grd.addColorStop(0,'#f2e6d0'); grd.addColorStop(0.5,'#c9a24a'); grd.addColorStop(1,'#2b2f3a');
   sg.fillStyle=grd; sg.fillRect(0,0,W,H);
   const dst=document.createElement('canvas'); dst.width=W; dst.height=H;
   const dg=dst.getContext('2d');
   const out={}; const seen={};
   fx.presets.forEach(function(p){
    if(seen[p.k]) return; seen[p.k]=1;
    const f=fx.defaults(p.id);
    for(let i=0;i<3;i++) fx.apply(dg,f,src,W,H,0,false);
    const t0=performance.now();
    for(let i=0;i<6;i++){ fx.apply(dg,f,src,W,H,i*0.01,false); dg.getImageData(0,0,1,1); }
    out[p.k]=+((performance.now()-t0)/6).toFixed(2);
   });
   return out;
  }
 };

 try{ if(window.STC&&STC.reg) STC.reg(TOOL); }catch(e){}
 try{
  window.TOOLMAN=window.TOOLMAN||[];
  if(!window.TOOLMAN.some(function(x){return x.id===ID}))
   window.TOOLMAN.push({id:ID,file:'st-cpp3d.js',name:'مكتبة cpp-3d',cat:'جرافيك'});
 }catch(e){}
 window.STCPP3D=TOOL;
})();
;
/* ==== st-letters3d.js ==== */
/* st-letters3d.js — حروف 3D
   العربي بيتشكّل صح على كانفس (المتصفح بيعمل التشكيل)، وبعدها بنستخرج حدود الحروف من الماسك
   ونبني مجسّم حقيقي (Extrude + Bevel). مش بنستخدم TextGeometry على typeface لأنه بيكسر العربي. */
(function(){
 try{
  if(!window.STC)return;
  /* boundary trace: follows the pixel-edge crack graph so every loop is closed and
     unambiguous (the old marching-squares segment linker mis-paired saddles and
     shredded glyphs into wedges). Clockwise in screen space, holes come out too. */
  function loopsFromAlpha(alpha,W,H,thr){
   const f=function(x,y){return (x<0||y<0||x>=W||y>=H)?0:(alpha[(y*W+x)*4+3]>thr?1:0)};
   const edges=new Map();
   const push=function(x0,y0,x1,y1){const k=x0+"_"+y0;let a=edges.get(k);if(!a){a=[];edges.set(k,a)}a.push([x1,y1])};
   for(let y=0;y<H;y++)for(let x=0;x<W;x++){
    if(!f(x,y))continue;
    if(!f(x,y-1))push(x,y,x+1,y);
    if(!f(x+1,y))push(x+1,y,x+1,y+1);
    if(!f(x,y+1))push(x+1,y+1,x,y+1);
    if(!f(x-1,y))push(x,y+1,x,y);
   }
   const used=new Map();
   const isUsed=function(a,b){const s=used.get(a);return !!(s&&s.has(b))};
   const mark=function(a,b){let s=used.get(a);if(!s){s=new Set();used.set(a,s)}s.add(b)};
   const dirIdx=function(dx,dy){return dx>0?0:(dy>0?1:(dx<0?2:3))};
   const DIRS=[[1,0],[0,1],[-1,0],[0,-1]];
   const loops=[];
   const starts=Array.from(edges.keys());
   for(let si=0;si<starts.length;si++){
    const k0=starts[si];
    const outs=edges.get(k0)||[];
    for(let oi=0;oi<outs.length;oi++){
     const first=outs[oi];
     const a0=k0, b0=first[0]+"_"+first[1];
     if(isUsed(a0,b0))continue;
     const loop=[];let ca=a0,cb=b0,guard=0;
     while(cb&&!isUsed(ca,cb)&&guard++<200000){
      mark(ca,cb);
      const parts=ca.split("_");loop.push([+parts[0],+parts[1]]);
      const pa=cb.split("_");const bx=+pa[0],by=+pa[1];
      const pb=ca.split("_");const dx=bx-(+pb[0]),dy=by-(+pb[1]);
      const d=dirIdx(dx,dy);
      const cands=edges.get(cb)||[];
      let nxt=null;
      const order=[(d+1)%4,d,(d+3)%4,(d+2)%4];
      for(let t=0;t<order.length&&!nxt;t++){
       const dir=DIRS[order[t]],nx=bx+dir[0],ny=by+dir[1],nk=nx+"_"+ny;
       if(cands.some(function(c){return c[0]===nx&&c[1]===ny})&&!isUsed(cb,nk))nxt=nk;
      }
      if(!nxt)break;
      ca=cb;cb=nxt;
     }
     if(loop.length>12)loops.push(loop);
    }
   }
   return loops;
  }
  function areaOf(p){let a=0;const n=p.length;for(let i=0;i<n;i++){const q=p[i],r=p[(i+1)%n];a+=q[0]*r[1]-r[0]*q[1]}return a/2}
  function thin(p,step){if(step<=1)return p;const o=[];for(let i=0;i<p.length;i+=step)o.push(p[i]);return o.length>3?o:p}
  function chaikin(p,it){let q=p;for(let k=0;k<it;k++){const o=[];for(let i=0;i<q.length;i++){const a=q[i],b=q[(i+1)%q.length];o.push([a[0]*.75+b[0]*.25,a[1]*.75+b[1]*.25]);o.push([a[0]*.25+b[0]*.75,a[1]*.25+b[1]*.75])}q=o}return q}
  function insidePoly(pt,poly){let c=false;for(let i=0,j=poly.length-1;i<poly.length;j=i++){const xi=poly[i][0],yi=poly[i][1],xj=poly[j][0],yj=poly[j][1];if(((yi>pt[1])!==(yj>pt[1]))&&(pt[0]<(xj-xi)*(pt[1]-yi)/(yj-yi)+xi))c=!c}return c}
  function toPath3D(pts,W,H,scale,Cls){
   const path=new Cls();
   for(let i=0;i<pts.length;i++){
    const x=(pts[i][0]-W/2)*scale, y=-(pts[i][1]-H/2)*scale;
    if(i)path.lineTo(x,y);else path.moveTo(x,y);
   }
   path.closePath();
   return path;
  }
  function shapesFromLoops(loops,W,H,scale){
   const L=loops.map(function(p){return chaikin(thin(p,Math.max(1,Math.round(p.length/220))),1)});
   const items=L.map(function(p){return {p:p,a:Math.abs(areaOf(p))}});
   items.sort(function(x,y){return y.a-x.a});
   const holes=new Set(),out=[];
   for(let i=0;i<items.length;i++){
    if(holes.has(i))continue;
    const sh=toPath3D(items[i].p,W,H,scale,THREE.Shape);
    const outerSign=areaOf(items[i].p)>0;
    for(let j=i+1;j<items.length;j++){
     if(holes.has(j)||items[j].a>=items[i].a)continue;
     if(!insidePoly(items[j].p[0],items[i].p))continue;
     holes.add(j);
     let hp=items[j].p;
     if((areaOf(hp)>0)===outerSign)hp=hp.slice().reverse();
     sh.holes.push(toPath3D(hp,W,H,scale,THREE.Path));
    }
    out.push(sh);
   }
   return out;
  }
  function maskFor(text,fontPx,family,weight){
   const pad=Math.ceil(fontPx*0.3);
   const cv=document.createElement("canvas");
   const g0=cv.getContext("2d");
   const fontStr=weight+" "+fontPx+"px \""+family+"\",sans-serif";
   g0.font=fontStr;
   const w=Math.ceil(g0.measureText(text).width)+pad*2;
   const h=Math.ceil(fontPx*1.7)+pad*2;
   cv.width=Math.max(8,w);cv.height=Math.max(8,h);
   const g=cv.getContext("2d");
   g.font=fontStr;g.textAlign="center";g.textBaseline="middle";g.direction="rtl";
   g.fillStyle="#fff";g.fillText(text,cv.width/2,cv.height/2);
   return {W:cv.width,H:cv.height,data:g.getImageData(0,0,cv.width,cv.height).data};
  }
  function makeMat(p){
   const k=p.mat||"gold";
   if(!window.THREE)return null;
   if(!THREE.MeshStandardMaterial)return new THREE.MeshBasicMaterial({color:0xd9b25a});
   if(k==="gold")return new THREE.MeshStandardMaterial({color:0xe8c46a,metalness:.55,roughness:.28,emissive:new THREE.Color(0x3a2600),emissiveIntensity:.55});
   if(k==="chrome")return new THREE.MeshStandardMaterial({color:0xdfe8f2,metalness:.6,roughness:.16,emissive:new THREE.Color(0x1a2430),emissiveIntensity:.5});
   if(k==="glass")return new THREE.MeshStandardMaterial({color:0xbfe6ff,metalness:.15,roughness:.06,transparent:true,opacity:.58});
   if(k==="neon")return new THREE.MeshStandardMaterial({color:0x081c22,emissive:new THREE.Color(p.neon||"#39e6ff"),emissiveIntensity:1.7,roughness:.35,metalness:.1});
   return new THREE.MeshStandardMaterial({color:0xf2efe6,metalness:.04,roughness:.92});
  }
  let E=null;
  function engine(W,H){
   if(!window.THREE||!THREE.WebGLRenderer)return null;
   if(!E){
    const cv=document.createElement("canvas");
    const R=new THREE.WebGLRenderer({antialias:true,alpha:true,canvas:cv,preserveDrawingBuffer:true});
    R.setPixelRatio(1);
    E={R:R,cv:cv,S:new THREE.Scene(),cam:new THREE.PerspectiveCamera(42,1,.1,600),grp:new THREE.Group(),cache:{key:""}};
    E.S.add(new THREE.AmbientLight(0xffffff,.75));
    try{E.S.add(new THREE.HemisphereLight(0xffffff,0x223344,.85))}catch(e){}
    const p1=new THREE.PointLight(0xffffff,.9,120);p1.position.set(-4,3,9);E.S.add(p1);
    const d1=new THREE.DirectionalLight(0xffffff,1.25);d1.position.set(3,5,7);E.S.add(d1);
    const d2=new THREE.DirectionalLight(0x9bbcff,.6);d2.position.set(-6,-2,-4);E.S.add(d2);
    const d3=new THREE.DirectionalLight(0xffd9a8,.5);d3.position.set(0,-5,4);E.S.add(d3);
    E.S.add(E.grp);
   }
   if(E.cv.width!==W||E.cv.height!==H){E.R.setSize(W,H,false);E.cam.aspect=W/H;E.cam.updateProjectionMatrix()}
   return E;
  }
  function buildInto(grp,p){
   while(grp.children.length){const c=grp.children.pop();try{c.geometry.dispose()}catch(e){}}
   const fontPx=Math.max(48,Math.min(300,+p.fontSize||170));
   const m=maskFor(p.text||"الدولية ٢١",fontPx,p.font||"Cairo",Math.round(+p.weight||800));
   const loops=loopsFromAlpha(m.data,m.W,m.H,110);
   const target=Math.max(1,Math.min(8,+p.size||3.6));
   const scale=target/(Math.max(1,m.H)*0.66);
   const shapes=shapesFromLoops(loops,m.W,m.H,scale);
   const dep=Math.max(.02,+p.depth||.38), bev=Math.max(0,Math.min(dep*.9,+p.bevel||.05));
   const opt={depth:dep,bevelEnabled:bev>0.001,bevelSize:bev,bevelThickness:bev*.85,bevelSegments:2,curveSegments:5,steps:1};
   const mat=makeMat(p);
   let n=0;
   shapes.forEach(function(sh){
    let g;try{g=new THREE.ExtrudeGeometry(sh,opt)}catch(e){return}
    g.computeBoundingBox();
    const mesh=new THREE.Mesh(g,mat);
    mesh.userData.c=g.boundingBox.getCenter(new THREE.Vector3()).clone();
    mesh.userData.idx=n++;
    grp.add(mesh);
   });
   /* توسيط الكلمة كلها مرة واحدة — مش كل حرف لوحده (ده كان بيجمع الحروف فوق بعض) */
   let size=new THREE.Vector3(target,target*.4,dep);
   if(n){
    const box=new THREE.Box3().setFromObject(grp);
    const ctr=box.getCenter(new THREE.Vector3());
    grp.children.forEach(function(k){k.position.sub(ctr)});
    box.setFromObject(grp);box.getSize(size);
   }
   grp.userData.h=Math.max(size.x,size.y);
   grp.userData.box={x:size.x,y:size.y,z:size.z};
   grp.userData.count=n;
   return n;
  }
  const MATS=[["gold","دهبي معدني"],["chrome","كروم"],["glass","زجاج"],["neon","نيون متوهج"],["matte","مطفي"]];
  const ANIMS=[["spin","لف مستمر"],["enter","دخول من برّه"],["fly","طيران"],["pulse","نبض"],["explode","انفجار الحروف"]];
  const TOOL={
   id:"letters3d",name:"حروف 3D",cat:"3D",icon:"◆",
   desc:"اكتب كلام عربي أو إنجليزي وطلع منه مجسّم 3D بعمق وحرف بارز وخامات وحركات.",
   help:"النص بيتشكّل الأول على كانفس عشان العربي يوصل متّصل، وبعدها بيتحوّل لمجسّم حقيقي بالعمق والحرف اللي تختاره. نفس الكود بيرسم المعاينة والتصدير.",
   defaults(){return {text:"الدولية ٢١",font:"Cairo",weight:800,fontSize:170,size:3.6,depth:.38,bevel:.05,mat:"gold",neon:"#39e6ff",anim:"spin",spd:.6,bg:"#0b0d12",transparent:0,aspect:"16:9",dur:6}},
   size(p){
    const a=(p&&p.aspect)||"16:9";
    if(a==="9:16")return {w:720,h:1280};
    if(a==="1:1")return {w:900,h:900};
    return {w:1280,h:720};
   },
   render(cv,p,t){
    const ctx=cv.getContext("2d");
    ctx.setTransform(1,0,0,1,0,0);
    ctx.clearRect(0,0,cv.width,cv.height);
    if(!p.transparent){ctx.fillStyle=p.bg||"#0b0d12";ctx.fillRect(0,0,cv.width,cv.height)}
    const en=engine(cv.width,cv.height);
    if(!en){
     ctx.save();ctx.direction="rtl";ctx.textAlign="center";ctx.textBaseline="middle";
     ctx.fillStyle="#d7b25c";ctx.font=Math.round(+p.weight||800)+" "+Math.round(cv.height*.2)+"px \""+(p.font||"Cairo")+"\",sans-serif";
     ctx.fillText(p.text||"",cv.width/2,cv.height/2);ctx.restore();return;
    }
    const key=[p.text,p.font,p.weight,p.fontSize,p.size,p.depth,p.bevel,p.mat,p.neon].join("|");
    if(en.cache.key!==key){buildInto(en.grp,p);en.cache.key=key}
    const tt=Math.max(0,t||0),an=p.anim||"spin",spd=Math.max(.05,+p.spd||.6);
    en.grp.rotation.set(0,0,0);en.grp.position.set(0,0,0);en.grp.scale.set(1,1,1);
    const kids=en.grp.children;
    kids.forEach(function(k){k.position.set(0,0,0);k.rotation.set(0,0,0)});
    if(an==="spin"){en.grp.rotation.y=tt*spd}
    else if(an==="enter"){const u=Math.min(1,tt/1.1);const e=1-Math.pow(1-u,3);
     en.grp.position.z=-16*(1-e);en.grp.rotation.y=(1-e)*1.35;en.grp.scale.setScalar(.55+.45*e)}
    else if(an==="fly"){en.grp.position.x=Math.sin(tt*spd*1.6)*2.3;en.grp.position.y=Math.cos(tt*spd*1.1)*.7;en.grp.rotation.y=Math.sin(tt*spd)*.55}
    else if(an==="pulse"){const s=1+.075*Math.sin(tt*Math.max(1,spd*4));en.grp.scale.setScalar(s);en.grp.rotation.y=Math.sin(tt*.6)*.28}
    else if(an==="explode"){
     kids.forEach(function(k){
      const d=k.userData.c.clone();if(d.length()<.0001)d.set(.001,0,0);d.normalize();
      const ph=(k.userData.idx%7)/7;
      const u=Math.min(1,tt/1.6);const e=1-Math.pow(1-u,3);
      const push=(1.6+e*3.4)*(.8+ph*.5);
      k.position.set(d.x*push,d.y*push*.8+Math.sin(tt*2+ph*6)*.15,d.z*push*.6);
      k.rotation.set(tt*(.4+ph*.5),tt*(.5+ph*.3),0);
     });
    }
    const bx=en.grp.userData.box||{x:en.grp.userData.h||3.6,y:1,z:1};
    const fov=42*Math.PI/180,asp=en.cam.aspect||1;
    const needY=(bx.y/2)/Math.tan(fov/2);
    const needX=(bx.x/2)/Math.tan(fov/2)/Math.max(.2,asp);
    const dist=Math.max(needY,needX,bx.z*1.2)*1.16+2;
    en.cam.position.set(0,0,dist);
    en.cam.lookAt(0,0,0);
    en.R.render(en.S,en.cam);
    ctx.drawImage(en.cv,0,0,cv.width,cv.height);
   },
   ui(host,ctx){
    const p=ctx.get();
    const fonts=(window.S&&S.fonts)||["Cairo","Tajawal","Amiri","Noto Naskh Arabic","Almarai","Reem Kufi"];
    host.innerHTML=
     '<label class="ds-lab">النص</label>'+
     '<input class="ds-in" id="l3t" value="'+(p.text||"").replace(/"/g,"&quot;")+'" placeholder="اكتب الكلام هنا">'+
     '<label class="ds-lab" style="margin-top:8px">الشكل</label>'+
     '<div class="ds-seg" id="l3asp">'+[["16:9","عريض 16:9"],["9:16","طولي 9:16"],["1:1","مربع 1:1"]].map(function(a){return '<button type="button" data-v="'+a[0]+'" class="'+((p.aspect||"16:9")===a[0]?"on":"")+'">'+a[1]+'</button>'}).join("")+'</div>'+
     '<label class="ds-lab" style="margin-top:8px">الخط</label>'+
     '<select class="ds-in" id="l3f">'+fonts.map(function(f){return '<option '+(f===(p.font||"Cairo")?"selected":"")+'>'+f+'</option>'}).join("")+'</select>'+
     '<label class="ds-lab" style="margin-top:8px">الخامة</label>'+
     '<div class="ds-seg" id="l3m">'+MATS.map(function(m){return '<button type="button" data-v="'+m[0]+'" class="'+((p.mat||"gold")===m[0]?"on":"")+'">'+m[1]+'</button>'}).join("")+'</div>'+
     '<label class="ds-lab" style="margin-top:8px">الحركة</label>'+
     '<div class="ds-seg" id="l3a">'+ANIMS.map(function(a){return '<button type="button" data-v="'+a[0]+'" class="'+((p.anim||"spin")===a[0]?"on":"")+'">'+a[1]+'</button>'}).join("")+'</div>'+
     '<label class="ds-lab" style="margin-top:8px">الحجم</label><input type="range" id="l3sz" min="1" max="7" step="0.1" value="'+(+p.size||3.6)+'" style="width:100%">'+
     '<label class="ds-lab">العمق</label><input type="range" id="l3d" min="0.02" max="1.4" step="0.02" value="'+(+p.depth||.38)+'" style="width:100%">'+
     '<label class="ds-lab">الحرف البارز (bevel)</label><input type="range" id="l3b" min="0" max="0.25" step="0.005" value="'+(+p.bevel||.05)+'" style="width:100%">'+
     '<label class="ds-lab">سرعة الحركة</label><input type="range" id="l3sp" min="0.1" max="2.5" step="0.05" value="'+(+p.spd||.6)+'" style="width:100%">'+
     '<div class="ds-row" style="gap:6px;margin-top:8px;align-items:center">'+
      '<label class="ds-lab" style="margin:0;flex:1">لون الخلفية<input class="ds-in" type="color" id="l3bg" value="'+(p.bg||"#0b0d12")+'"></label>'+
      '<label class="ds-chk" style="flex:none"><input type="checkbox" id="l3tr" '+(p.transparent?"checked":"")+'><span>خلفية شفافة</span></label>'+
     '</div>'+
     '<p class="ds-note" style="margin:8px 0 0">العربي بيتشكّل على كانفس الأول عشان يوصل متّصل، وبعدها بيتحوّل لمجسّم حقيقي. جرّب «الدولية ٢١» أو «افتكاسات».</p>';
    const bind=function(id,k,num){
     const el=host.querySelector(id);if(!el)return;
     el.oninput=el.onchange=function(){const v=el.type==="checkbox"?(el.checked?1:0):(num?(+el.value||0):el.value);const o={};o[k]=v;ctx.set(o)};
    };
    bind("#l3t","text");bind("#l3f","font");bind("#l3sz","size",1);bind("#l3d","depth",1);
    bind("#l3b","bevel",1);bind("#l3sp","spd",1);bind("#l3bg","bg");bind("#l3tr","transparent");
    const seg=function(sel,k){const el=host.querySelector(sel);if(!el)return;
     el.onclick=function(e){const b=e.target.closest("button[data-v]");if(!b)return;const o={};o[k]=b.dataset.v;ctx.set(o,true);
      el.querySelectorAll("button").forEach(function(x){x.classList.toggle("on",x===b)})}};
    seg("#l3asp","aspect");seg("#l3m","mat");seg("#l3a","anim");
   }
  };
  try{STC.reg(TOOL)}catch(e){}
 }catch(e){try{console.error("letters3d",e)}catch(_){}}
})();
;
/* ==== animimg.js ==== */
/* Goby mon — animimg.js
   صورة متحركة (GIF / WebP متحرك / APNG) بتتفك لفريمات مرة واحدة، وكل أداة بتسأل عن الفريم
   اللي عند الوقت t. المعاينة والتصدير بيسألوا بنفس t، فالصورة بتتحرك في الاتنين بنفس الشكل.
   لو المتصفح مفيهوش ImageDecoder، بترجع null والأداة بترسم الصورة الثابتة زي الأول. */
(function(){
 if(window.ANIMIMG)return;
 const C=new Map();                 /* key → {frames:[{cv,dur}],w,h,total} */
 const busy=new Set();
 async function decode(data,type){
  if(!window.ImageDecoder)return null;
  let dec=null;
  try{
   dec=new ImageDecoder({data,type});
   try{await dec.tracks.ready}catch(e){}
   const tr=dec.tracks.selectedTrack;
   const n=Math.min(600,(tr&&tr.frameCount)||0);
   if(!n)return null;
   const frames=[];
   for(let i=0;i<n;i++){
    let r;try{r=await dec.decode({frameIndex:i,completeFramesOnly:true})}catch(e){break}
    const im=r.image;
    const cv=document.createElement("canvas");cv.width=im.displayWidth||im.codedWidth;cv.height=im.displayHeight||im.codedHeight;
    cv.getContext("2d").drawImage(im,0,0);
    frames.push({cv,dur:Math.max(20,(im.duration||100000)/1000)});
    if(im.close)im.close();
   }
   return frames.length?frames:null;
  }catch(e){return null}
  finally{try{if(dec)dec.close()}catch(e){}}
 }
 function rec(frames){return {frames,w:frames[0].cv.width,h:frames[0].cv.height,total:frames.reduce((a,f)=>a+f.dur,0)}}
 async function fromFile(file,key){
  const ty=(file&&file.type)||"";
  if(!/gif|webp|apng/i.test(ty))return null;
  const frames=await decode(await file.arrayBuffer(),ty);
  if(!frames)return null;
  const r=rec(frames);if(key)C.set(key,r);
  return r;
 }
 async function fromURL(url,key){
  const k=key||url;
  if(C.has(k))return C.get(k);
  if(busy.has(k))return null;
  busy.add(k);
  try{
   const r=await fetch(url);
   const ty=(r.headers.get("content-type")||"").split(";")[0];
   if(!/gif|webp|apng/i.test(ty)){busy.delete(k);return null}
   const frames=await decode(await r.arrayBuffer(),ty);
   if(!frames){busy.delete(k);return null}
   const out=rec(frames);C.set(k,out);busy.delete(k);
   return out;
  }catch(e){busy.delete(k);return null}
 }
 function at(r,t,loop){
  if(!r||!r.frames||!r.frames.length)return null;
  const tot=r.total||1;
  let ms=(+t||0)*1000;
  if(loop===false)ms=Math.max(0,Math.min(ms,tot-1));
  else ms=((ms%tot)+tot)%tot;
  for(const f of r.frames){if(ms<f.dur)return f.cv;ms-=f.dur}
  return r.frames[r.frames.length-1].cv;
 }
 /* الفريم عند الوقت t لمفتاح مخزّن (أو null لو مش صورة متحركة معروفة) */
 function pick(key,t,loop){const r=C.get(key);return r?at(r,t,loop):null}
 window.ANIMIMG={fromFile,fromURL,at,pick,has:k=>C.has(k),get:k=>C.get(k),count:()=>C.size,decode};
})();
;
/* ==== toolmedia.js ==== */
/* Goby mon — toolmedia.js
   طبقة الوسائط المشتركة لكل أداة بتاخد صورة أو فيديو: نفس المفاتيح، نفس الحساب، نفس الواجهة.
   أداة جديدة تاخد صورة أو فيديو بتحصل على الطبقة دي بمجرد إنها تقرا الإعدادات من p وتنده
   TMEDIA.draw / TMEDIA.time، وتحط TMEDIA.ui في البانل.

   المفاتيح في إعدادات الأداة (params):
     mLoop  1 = يلف على طول المدة (افتراضي) · 0 = مرة واحدة
     mRep   عدد اللفات (0 = على قد المدة)
     mFit   "auto" (افتراضي) | "contain" | "cover"
     mScale حجم إضافي (1 = زي ما هو)
     mZoom  تكبير القص (1 = بدون، أكبر = تقرّب على جزء)
     mPanX/mPanY إزاحة داخل الإطار (-1..1)
*/
(function(){
 if(window.TMEDIA)return;
 const n=(v,d)=>{v=+v;return isFinite(v)?v:d};
 const cl=(v,a,b)=>v<a?a:(v>b?b:v);
 let last=null; /* آخر مستطيل رسمته الطبقة: أساس السحب واللمس */

 function cfg(p){
  p=p||{};
  return {loop:p.mLoop==null?1:(+p.mLoop?1:0),
   rep:Math.max(0,Math.round(n(p.mRep,0))),
   fit:(p.mFit==="contain"||p.mFit==="cover")?p.mFit:"auto",
   scale:cl(n(p.mScale,1),.1,4),
   zoom:cl(n(p.mZoom,1),.2,8),edge:cl(n(p.mEdge,0),0,1),
   panX:cl(n(p.mPanX,0),-1,1),panY:cl(n(p.mPanY,0),-1,1)};
 }
 /* وقت الوسائط عند زمن المشهد: يلف لآخر المدة أو لعدد لفات، وبعدها يقف على الآخر */
 function time(p,t,dur){
  const c=cfg(p),x=Math.max(0,+t||0);
  if(!c.loop||!(dur>0))return Math.max(0,Math.min(x,Math.max(0,(dur||1)-.001)));
  if(c.rep>0){const max=dur*c.rep;return x>=max?dur-.001:x%dur}
  return x%dur;
 }
 /* مقياس الاحتواء: أكبر مقياس يخلي الميديا كلها جوه الإطار من غير قص ولا تشويه */
 function autoScale(sw,sh,bw,bh,cover){
  if(!(sw>0&&sh>0&&bw>0&&bh>0))return 1;
  return cover?Math.max(bw/sw,bh/sh):Math.min(bw/sw,bh/sh);
 }
 /* التلقائي: يملأ لو النسبة قريبة (أقل من ١٥٪ فرق)، ويحتوي من غير قص لو مختلفة كتير */
 function fitMode(c,sw,sh,bw,bh){
  if(c.fit!=="auto")return c.fit;
  if(!(sw>0&&sh>0&&bw>0&&bh>0))return "cover";
  const a=Math.abs((sw/sh)/(bw/bh)-1);
  return a<=.15?"cover":"contain";
 }
 function metrics(src,bw,bh,p){
  const c=cfg(p);
  const sw=src&&(src.videoWidth||src.naturalWidth||src.width),sh=src&&(src.videoHeight||src.naturalHeight||src.height);
  if(!sw||!sh)return null;
  const mode=fitMode(c,sw,sh,bw,bh);
  const base=autoScale(sw,sh,bw,bh,mode==="cover");
  const s=base*c.scale*c.zoom;
  return {sw,sh,mode,base,s,dw:sw*s,dh:sh*s,c};
 }
 /* رسم داخل مستطيل: قص + ملاءمة + حجم + تكبير + إزاحة. المعاينة والتصدير نفس الدالة. */
 function draw(g,src,x,y,w,h,p,rad){
  if(!src)return null;
  const m=metrics(src,w,h,p);
  if(!m)return null;
  const cx=x+w/2+m.c.panX*w, cy=y+h/2+m.c.panY*h;
  g.save();
  if(rad&&g.beginPath&&g.roundRect){g.beginPath();g.roundRect(x,y,w,h,rad);g.clip()}
  else{g.beginPath();g.rect(x,y,w,h);g.clip()}
  try{g.drawImage(src,cx-m.dw/2,cy-m.dh/2,m.dw,m.dh)}catch(e){g.restore();return null}
  /* عمق الأطراف للداخل: ظل داخلي بيمشي مع حدود الإطار (نفس زوايا الورقة) */
  if(m.c.edge>0){
   const k=m.c.edge,bl=Math.max(2,Math.min(w,h)*.16*k);
   g.beginPath();g.rect(x-w,y-h,w*3,h*3);
   if(rad&&g.roundRect)g.roundRect(x,y,w,h,rad);else g.rect(x,y,w,h);
   g.shadowColor="rgba(0,0,0,"+(.35+.55*k).toFixed(3)+")";g.shadowBlur=bl;g.shadowOffsetX=0;g.shadowOffsetY=0;
   g.fillStyle="#000";g.fill("evenodd");
   g.shadowColor="transparent";g.shadowBlur=0;
  }
  g.restore();
  const r={x:cx-m.dw/2,y:cy-m.dh/2,w:m.dw,h:m.dh,box:{x,y,w,h},mode:m.mode,scale:m.s,base:m.base,src};
  last=r;
  return r;
 }
 function esc(s){return String(s==null?"":s).replace(/[&<>"]/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]))}
 /* واجهة واحدة لكل أداة: لف/تكرار + ملاءمة + حجم + تكبير + إزاحة + رجوع للتلقائي */
 function ui(host,ctx,opts){
  opts=opts||{};
  const p=ctx.get(),c=cfg(p);
  const pk=opts.panKeys||["mPanX","mPanY"];
  const card=document.createElement("div");
  card.className="ds-card";card.style.margin="10px 0 0";card.setAttribute("data-tm","1");
  card.innerHTML=`<div class="ds-hd"><span class="ds-ic">▣</span><b>${esc(opts.title||"الصورة أو الفيديو")}</b></div>
   <label class="ds-lab" style="margin-top:0">التكرار</label>
   <div class="ds-seg" data-seg="loop">
    <button type="button" data-v="1" class="${c.loop?"on":""}">يلف على طول المدة</button>
    <button type="button" data-v="0" class="${c.loop?"":"on"}">مرة واحدة بس</button>
   </div>
   <div class="ds-row" style="gap:6px;align-items:center;margin-top:6px">
    <label class="ds-lab" style="margin:0;flex:1">عدد اللفات (0 = على قد المدة)<input class="ds-in" type="number" min="0" max="20" step="1" data-num="mRep" value="${c.rep}"></label>
   </div>
   <label class="ds-lab" style="margin-top:8px">الملاءمة</label>
   <div class="ds-seg" data-seg="fit">
    <button type="button" data-v="auto" class="${c.fit==="auto"?"on":""}">تلقائي</button>
    <button type="button" data-v="contain" class="${c.fit==="contain"?"on":""}">جوه الإطار (بدون قص)</button>
    <button type="button" data-v="cover" class="${c.fit==="cover"?"on":""}">يملا الإطار</button>
   </div>
   <p class="ds-note" data-fitnote style="margin:4px 0 0"></p>
   <label class="ds-lab" style="margin-top:6px">الحجم <span data-v="mScale">${c.scale.toFixed(2)}</span></label>
   <input type="range" data-rng="mScale" min="0.2" max="3" step="0.02" value="${c.scale}">
   <label class="ds-lab" style="margin-top:6px">تكبير القص (زووم) <span data-v="mZoom">${c.zoom.toFixed(2)}</span></label>
   <input type="range" data-rng="mZoom" min="1" max="4" step="0.02" value="${c.zoom}">
   <label class="ds-lab" style="margin-top:6px">عمق تأثير الأطراف للداخل <span data-v="mEdge">${c.edge.toFixed(2)}</span></label>
   <input type="range" data-rng="mEdge" min="0" max="1" step="0.02" value="${c.edge}">
   <div class="ds-row" style="gap:6px;align-items:center;margin-top:6px">
    <label class="ds-lab" style="margin:0;flex:1">إزاحة أفقية<input class="ds-in" type="range" min="-1" max="1" step="0.02" data-rng="${pk[0]}" value="${cl(n(p[pk[0]],0),-1,1)}"></label>
    <label class="ds-lab" style="margin:0;flex:1">إزاحة رأسية<input class="ds-in" type="range" min="-1" max="1" step="0.02" data-rng="${pk[1]}" value="${cl(n(p[pk[1]],0),-1,1)}"></label>
   </div>
   <div class="ds-acts" style="margin-top:6px"><button class="ds-btn" data-reset style="flex:1">رجّع التلقائي</button></div>`;
  host.appendChild(card);
  const set=(patch,rebuild)=>{Object.assign(p,patch);ctx.set(patch,rebuild)};
  card.querySelectorAll("[data-seg]").forEach(seg=>{
   seg.onclick=e=>{const b=e.target.closest("button");if(!b)return;
    seg.querySelectorAll("button").forEach(x=>x.classList.toggle("on",x===b));
    const k=seg.dataset.seg==="loop"?"mLoop":"mFit";
    set(k==="mLoop"?{mLoop:+b.dataset.v}:{mFit:b.dataset.v},true)};
  });
  card.querySelectorAll("[data-rng]").forEach(r=>{
   r.oninput=()=>{const k=r.dataset.rng;const v=+r.value;
    const lab=card.querySelector(`[data-v="${k}"]`);if(lab)lab.textContent=v.toFixed(2);
    set({[k]:v})};
  });
  const rep=card.querySelector('[data-num="mRep"]');
  if(rep)rep.onchange=()=>set({mRep:Math.max(0,Math.min(20,Math.round(+rep.value||0)))},true);
  const pc=(opts.panCenter==null?0:opts.panCenter);
  card.querySelector("[data-reset]").onclick=()=>set({mFit:"auto",mScale:1,mZoom:1,mEdge:opts.edgeDef||0,[pk[0]]:pc,[pk[1]]:pc},true);
  const note=card.querySelector("[data-fitnote]");
  const paintNote=()=>{
   if(!note)return;
   let src=null;try{src=opts.media&&opts.media()}catch(e){src=null}
   const box=opts.box&&opts.box();const m=src&&box?metrics(src,box.w,box.h,p):null;
   if(!m){note.textContent="التلقائي: بيملا الإطار لو النسبة قريبة، ويحتوي من غير قص لو مختلفة كتير.";return}
   note.textContent="التلقائي دلوقتي: "+(m.mode==="cover"?"يملا الإطار":"جوه الإطار من غير قص")+
    " · نسبة الميديا "+m.sw+"×"+m.sh+" داخل "+Math.round(box.w)+"×"+Math.round(box.h);
  };
  const sync=()=>{
   const q=ctx.get();
   card.querySelectorAll("[data-rng]").forEach(r=>{
    const k=r.dataset.rng,v=+q[k];
    if(isFinite(v)&&document.activeElement!==r)r.value=v;
    const lab=card.querySelector(`[data-v="${k}"]`);if(lab&&isFinite(v))lab.textContent=v.toFixed(2);
   });
   const rn=card.querySelector('[data-num="mRep"]');if(rn&&document.activeElement!==rn)rn.value=cfg(q).rep;
   const segs=card.querySelectorAll("[data-seg]");
   segs.forEach(seg=>{const k=seg.dataset.seg==="loop"?"mLoop":"mFit",cur=String(cfg(q)[k]);
    seg.querySelectorAll("button").forEach(b=>b.classList.toggle("on",b.dataset.v===cur))});
   paintNote();
  };
  card.__sync=sync;
  paintNote();
  return {paint:paintNote,sync};
 }
 /* تحكم مباشر في المعاينة: سحب بإصبع واحد يحرّك، إصبعين يقرّبوا/يبعدوا،
   لمسة من غير سحب تفتح اختيار الصورة أو الفيديو، وإفلات ملف على المعاينة يقبله. */
 function wire(el,ctx,opts){
  if(!el)return null;
  el.style.touchAction="none";
  el.__tmCtx=ctx;el.__tmOpts=Object.assign(el.__tmOpts||{},opts||{});
  const O=()=>el.__tmOpts||{},C=()=>el.__tmCtx||ctx;
  const cv=()=>el.tagName==="CANVAS"?el:el.querySelector("canvas");
  if(el.__tmWire)return {sync:()=>{const c=document.querySelector("[data-tm]");if(c&&c.__sync)c.__sync()},area:()=>O().box?O().box():last?last.box:null};
  el.__tmWire=1;
  const inpOf=()=>{const i=O().input;return typeof i==="string"?document.querySelector(i):(i||null)};
  const pick=()=>{if(O().pick)return O().pick();const i=inpOf();if(i)i.click()};
  const sync=()=>{if(O().sync)return O().sync();const c=document.querySelector("[data-tm]");if(c&&c.__sync)c.__sync()};
  const src=()=>{try{return O().media?O().media():null}catch(e){return null}};
  const area=()=>{if(O().box){try{return O().box()}catch(e){return null}}return last?last.box:null};
  const pt=e=>{const c=cv();if(!c)return {x:0,y:0};const r=c.getBoundingClientRect();
   return {x:(e.clientX-r.left)*c.width/(r.width||1),y:(e.clientY-r.top)*c.height/(r.height||1)}};
  const ptr=new Map();let start=null,raf=0,pending=null,pinch=null;
  const apply=()=>{raf=0;if(!pending)return;const patch=pending;pending=null;C().set(patch);sync()};
  const push=p=>{pending=Object.assign(pending||{},p);if(!raf)raf=requestAnimationFrame(apply)};
  el.addEventListener("pointerdown",e=>{
   if(e.pointerType==="mouse"&&e.button!==0)return;
   try{el.setPointerCapture(e.pointerId)}catch(_){}
   const q=pt(e);ptr.set(e.pointerId,q);
   if(ptr.size===1)start={x:q.x,y:q.y,t:Date.now(),moved:0,panX:cfg(C().get()).panX,panY:cfg(C().get()).panY};
   else if(ptr.size===2){const a=[...ptr.values()];
    pinch={d:Math.hypot(a[0].x-a[1].x,a[0].y-a[1].y)||1,z:cfg(C().get()).zoom,
     cx:(a[0].x+a[1].x)/2,cy:(a[0].y+a[1].y)/2,panX:cfg(C().get()).panX,panY:cfg(C().get()).panY};
    if(start)start.moved=99}
   e.preventDefault();
  },{passive:false});
  el.addEventListener("pointermove",e=>{
   if(!ptr.has(e.pointerId))return;
   const prev=ptr.get(e.pointerId),q=pt(e);ptr.set(e.pointerId,q);
   if(ptr.size===2&&pinch){
    const a=[...ptr.values()],d=Math.hypot(a[0].x-a[1].x,a[0].y-a[1].y)||1;
    const mid={x:(a[0].x+a[1].x)/2,y:(a[0].y+a[1].y)/2};
    const b=area();
    const patch={mZoom:+cl(pinch.z*(d/pinch.d),1,4).toFixed(3)};
    if(b&&b.w>0&&b.h>0){patch.mPanX=+cl(pinch.panX+(mid.x-pinch.cx)/b.w,-1,1).toFixed(3);
     patch.mPanY=+cl(pinch.panY+(mid.y-pinch.cy)/b.h,-1,1).toFixed(3)}
    push(patch);e.preventDefault();return;
   }
   if(ptr.size===1&&start){
    start.moved+=Math.abs(q.x-prev.x)+Math.abs(q.y-prev.y);
    const b=area();
    if(!b||b.w<=0||b.h<=0||start.moved<2)return;
    push({mPanX:+cl(start.panX+(q.x-start.x)/b.w,-1,1).toFixed(3),
          mPanY:+cl(start.panY+(q.y-start.y)/b.h,-1,1).toFixed(3)});
    e.preventDefault();
   }
  },{passive:false});
  const end=e=>{
   const had=ptr.delete(e.pointerId);
   if(ptr.size<2)pinch=null;
   if(ptr.size===0&&had&&start){
    const tap=start.moved<10&&Date.now()-start.t<500;
    start=null;
    if(tap&&(area()||!O().slotOnly))pick();
   }
   if(ptr.size===0)start=null;
  };
  el.addEventListener("pointerup",end);el.addEventListener("pointercancel",end);
  el.addEventListener("dragover",e=>{e.preventDefault();el.style.outline="2px dashed #6cf"});
  el.addEventListener("dragleave",()=>{el.style.outline=""});
  el.addEventListener("drop",e=>{
   e.preventDefault();el.style.outline="";
   const f=e.dataTransfer&&e.dataTransfer.files&&e.dataTransfer.files[0];if(!f)return;
   const inp=inpOf();if(!inp)return;
   try{const dt=new DataTransfer();dt.items.add(f);inp.files=dt.files;inp.dispatchEvent(new Event("change",{bubbles:true}))}catch(_){}
  });
  return {sync,area};
 }
 window.TMEDIA={cfg,time,autoScale,fitMode,metrics,draw,ui,wire,get last(){return last},version:1};
})();
;
/* ==== phys2d.js ==== */
/* phys2d.js — محرّك فيزياء 2D حقيقي داخل المحرر.
   الأساس: src/core-physics.js من universe-lab (أجسام صلبة، ارتداد، احتكاك كولوم، دوران)،
   معاد كتابته كوحدة واحدة في المحرر + طبقة زمن.

   المهم: المحاكاة بتتحسب مرة واحدة بخطوة ثابتة (bake) وبتتخزن، وبعد كده كل فريم بياخد
   حالته من المسار عند الزمن t — يعني الرسم دالة في t، مفيش حالة متتابعة بتتنقل بين الفريمات.
   النتيجة: المعاينة = التصدير، والـseek والقفز لأي وقت بيشتغلوا، وإعادة الرسم بنفس t
   بتطلع نفس الصورة بالحرف.

   الوحدات: كل الحساب في مساحة مطبَّعة [0..1] على عرض الكادر، فالبايك واحد للمعاينة
   (كانفس صغير) والتصدير (1080) — مفيش فرق بينهم ولا بايك تاني وقت التصدير. */
(function () {
  if (window.PHYS2D) return;

  /* ---------- عشوائية مثبتة بالبذرة ---------- */
  function rng(seed) {
    var a = seed >>> 0;
    return function () {
      a |= 0; a = a + 0x6D2B79F5 | 0;
      var t = Math.imul(a ^ a >>> 15, 1 | a);
      t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
      return ((t ^ t >>> 14) >>> 0) / 4294967296;
    };
  }
  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function lerp(a, b, t) { return a + (b - a) * t; }

  /* ---------- أشكال الماسك: مسار في إحداثيات محلية مركزها 0,0 ---------- */
  function maskPath(ctx, kind, w, h) {
    var x = -w / 2, y = -h / 2, i, a;
    ctx.beginPath();
    switch (kind) {
      case "circle":
        ctx.ellipse(0, 0, w / 2, h / 2, 0, 0, 6.2832); break;
      case "square":
        ctx.rect(x, y, w, h); break;
      case "rounded": {
        var r = Math.min(w, h) * 0.18;
        ctx.moveTo(x + r, y); ctx.lineTo(x + w - r, y); ctx.quadraticCurveTo(x + w, y, x + w, y + r);
        ctx.lineTo(x + w, y + h - r); ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
        ctx.lineTo(x + r, y + h); ctx.quadraticCurveTo(x, y + h, x, y + h - r);
        ctx.lineTo(x, y + r); ctx.quadraticCurveTo(x, y, x + r, y); ctx.closePath(); break;
      }
      case "triangle":
        ctx.moveTo(0, y); ctx.lineTo(x + w, y + h); ctx.lineTo(x, y + h); ctx.closePath(); break;
      case "star": {
        var R = Math.min(w, h) / 2, r2 = R * 0.44, cx = 0, cy = 0;
        for (i = 0; i < 10; i++) {
          a = -Math.PI / 2 + i * Math.PI / 5;
          var rr = i % 2 ? r2 : R;
          var px = cx + Math.cos(a) * rr * (w / Math.min(w, h)), py = cy + Math.sin(a) * rr * (h / Math.min(w, h));
          i ? ctx.lineTo(px, py) : ctx.moveTo(px, py);
        }
        ctx.closePath(); break;
      }
      case "hex": {
        for (i = 0; i < 6; i++) {
          a = -Math.PI / 2 + i * Math.PI / 3;
          var hx = Math.cos(a) * w / 2, hy = Math.sin(a) * h / 2;
          i ? ctx.lineTo(hx, hy) : ctx.moveTo(hx, hy);
        }
        ctx.closePath(); break;
      }
      default: ctx.rect(x, y, w, h);
    }
  }

  /* ---------- العنصر اللي جوه الماسك ---------- */
  function fontOf(p) { return (p.fontWeight || 900) + " " + 100 + "px " + (p.font || "Cairo") + ",sans-serif"; }

  function elemBox(p, W) {
    var ew = clamp(p.size || 0.42, 0.05, 1) * W;
    var kind = p.elem || "word";
    var ar = 1;
    if (kind === "image" || kind === "video") {
      var m = media(p);
      var w0 = 0, h0 = 0;
      try {
        if (m) { if (m.el && m.el.videoWidth) { w0 = m.el.videoWidth; h0 = m.el.videoHeight; }
          else if (m.el && m.el.naturalWidth) { w0 = m.el.naturalWidth; h0 = m.el.naturalHeight; }
          else if (m.el && m.el.width) { w0 = m.el.width; h0 = m.el.height; } }
      } catch (e) {}
      if (w0 && h0) ar = w0 / h0;
    } else if (kind === "shape") ar = 1;
    else ar = clamp(p.textAspect || 2.4, 0.4, 6);
    return { w: ew, h: ew / ar };
  }

  function media(p) {
    try {
      var list = (typeof S !== "undefined" && S && S.media) || [];
      if (!list.length) return null;
      if (p.media) { var f = list.find(function (x) { return x.name === p.media }); if (f) return f; }
      var want = p.elem === "video" ? "video" : "image";
      return list.find(function (x) { return x.kind === want }) || null;
    } catch (e) { return null; }
  }

  function drawElem(ctx, p, box, lt) {
    var kind = p.elem || "word";
    var w = box.w, h = box.h;
    if (kind === "shape") {
      ctx.fillStyle = p.color || "#FFD84D";
      ctx.beginPath();
      var s = p.shape || "circle";
      if (s === "rect") ctx.rect(-w / 2, -h / 2, w, h);
      else if (s === "star") { maskPath(ctx, "star", w, h); }
      else if (s === "triangle") { maskPath(ctx, "triangle", w, h); }
      else ctx.ellipse(0, 0, w / 2, h / 2, 0, 0, 6.2832);
      ctx.fill();
      return;
    }
    if (kind === "image" || kind === "video") {
      var m = media(p);
      if (m && m.el) {
        try {
          if (kind === "video") {
            var v = m.el;
            /* الفيديو بيتقدّم للزمن المطلوب عشان الفريم يبقى دالة في t (مش الفريم اللي صادف وقته) */
            if (v.readyState >= 2 && Math.abs((v.currentTime || 0) - lt) > 0.04 && !v.seeking) {
              try { v.currentTime = Math.max(0, lt); } catch (e) {}
            }
          }
          ctx.drawImage(m.el, -w / 2, -h / 2, w, h);
          return;
        } catch (e) {}
      }
      /* مفيش ميديا: بلوك ملوّن بدل ما العنصر يختفي من غير ما المستخدم يعرف */
      ctx.fillStyle = p.color || "#4E827D";
      ctx.fillRect(-w / 2, -h / 2, w, h);
      ctx.fillStyle = "#ffffffcc"; ctx.font = "700 " + Math.round(h * 0.16) + "px Cairo,sans-serif";
      ctx.textAlign = "center"; ctx.textBaseline = "middle";
      ctx.fillText(kind === "video" ? "اختار فيديو" : "اختار صورة", 0, 0);
      return;
    }
    /* كلمة */
    var txt = p.text || "افتكاسات";
    ctx.font = fontOf(p);
    ctx.textAlign = "center"; ctx.textBaseline = "middle";
    var mw = 1;
    try { mw = ctx.measureText(txt).width || 1; } catch (e) {}
    var k = Math.min(w / mw, h / (100 * 0.82));
    ctx.save();
    ctx.scale(k, k);
    ctx.fillStyle = p.color || "#F8F7F2";
    try { ctx.fillText(txt, 0, 0); } catch (e) {}
    ctx.restore();
  }

  /* ---------- بايك المحاكاة ---------- */
  var CACHE = new Map(), CACHE_MAX = 10;

  function shardGrid(p, box, W) {
    var K = clamp(Math.round(p.shards || 7), 2, 40);
    var ar = box.w / box.h;
    var cols = Math.max(1, Math.round(Math.sqrt(K * ar))), rows = Math.max(1, Math.round(K / cols));
    var r = rng((p.seed || 1) * 7919 + 13);
    var xs = [0], ys = [0], i;
    for (i = 1; i < cols; i++) xs.push(i / cols + (r() - 0.5) * 0.5 / cols);
    for (i = 1; i < rows; i++) ys.push(i / rows + (r() - 0.5) * 0.5 / rows);
    xs.push(1); ys.push(1);
    var out = [];
    for (var cy = 0; cy < rows; cy++) for (var cx = 0; cx < cols; cx++) {
      var x0 = xs[cx], x1 = xs[cx + 1], y0 = ys[cy], y1 = ys[cy + 1];
      var cw = (x1 - x0) * box.w, ch = (y1 - y0) * box.h;
      /* مضلع القطعة في إحداثيات العنصر (مركزها 0,0) */
      var poly = [
        [x0 * box.w - box.w / 2, y0 * box.h - box.h / 2],
        [x1 * box.w - box.w / 2, y0 * box.h - box.h / 2],
        [x1 * box.w - box.w / 2, y1 * box.h - box.h / 2],
        [x0 * box.w - box.w / 2, y1 * box.h - box.h / 2]
      ];
      out.push({ poly: poly, cx: (x0 + x1) / 2 * box.w - box.w / 2, cy: (y0 + y1) / 2 * box.h - box.h / 2,
        rad: 0.5 * Math.hypot(cw, ch) / W, w: cw, h: ch });
    }
    return out;
  }


  /* ---------- تقطيع من شفافية الفن (بدل شبكة المربعات) ----------
     بنرسم العنصر مرة واحدة على كانفس صغير، بنقرا الشفافية، بنحط K بذرة متباعدة
     (farthest-point) جوه الشكل نفسه، وكل بكسل بيتنسب لأقرب بذرة (Voronoi).
     النتيجة: القطع بتمشي على شكل الفن — اللوجو بيتقطع على خطوطه مش على شبكة.
     كل قطعة بتتحفظ كصورة جاهزة (الفن مقصوص على خليتها) فالرسم بعد كده drawImage واحدة. */
  var ART = new Map(), ART_MAX = 6;

  /* ---------- اتجاه الضربة ونقطة الاصطدام ----------
     p.hitDir (بالدرجات، 0 = يمين، 90 = تحت في إحداثيات الشاشة) = الاتجاه اللي القطع بتطير فيه.
     نقطة الاصطدام = الحافة المقابلة لاتجاه الضربة (افتراضي)، أو p.hitX/p.hitY لو المستخدم حدّدها.
     لو hitDir مش موجود خالص → null، والمحرك بيرجع للسلوك القديم حرفيًا (مشاريع قديمة متتكسرش). */
  function hitInfo(p, box) {
    if (p.hitDir == null || !isFinite(+p.hitDir)) return null;
    var a = (+p.hitDir) * Math.PI / 180;
    var ux = Math.cos(a), uy = Math.sin(a);
    var f = clamp(p.focus == null ? 0.6 : +p.focus, 0, 1);
    var hx, hy;
    if (p.hitAt === "center" || (p.hitX != null && p.hitY != null)) {
      hx = p.hitX != null ? clamp(+p.hitX, 0, 1) : 0.5;
      hy = p.hitY != null ? clamp(+p.hitY, 0, 1) : 0.5;
    } else {
      var sx = Math.abs(ux) > 1e-4 ? 0.5 / Math.abs(ux) : Infinity;
      var sy = Math.abs(uy) > 1e-4 ? 0.5 / Math.abs(uy) : Infinity;
      var s = Math.min(sx, sy) * 0.9;
      hx = 0.5 - ux * s; hy = 0.5 - uy * s;
    }
    return { ux: ux, uy: uy, hx: hx, hy: hy, f: f };
  }

  function artCells(p, cut) {
    var key = JSON.stringify([p.elem, p.text, p.shape, p.color, p.media, p.shards, p.seed, cut, p.fontWeight, p.textAspect,
      p.hitDir == null ? null : p.hitDir, p.hitAt || null, p.hitX == null ? null : p.hitX, p.hitY == null ? null : p.hitY, p.focus == null ? null : p.focus]);
    var hit = ART.get(key);
    if (hit) return hit;
    var box = elemBox(p, 1);
    var RW = 320, RH = Math.max(8, Math.round(RW * box.h / box.w));
    var art = document.createElement("canvas"); art.width = RW; art.height = RH;
    var ac = art.getContext("2d");
    /* العنصر بيترسم حوالين نقطة الأصل، فبننقل للأوسط قبل الرسم */
    ac.save(); ac.translate(RW / 2, RH / 2);
    drawElem(ac, p, { w: RW, h: RH }, 0);
    ac.restore();
    var img = ac.getImageData(0, 0, RW, RH).data;
    var K = clamp(Math.round(p.shards || 7), 2, 40);
    var pix = [];
    for (var y = 0; y < RH; y++) for (var x = 0; x < RW; x++) {
      if (img[(y * RW + x) * 4 + 3] > 128) pix.push([x, y]);
    }
    var res = { rw: RW, rh: RH, art: art, cells: [] };
    if (!pix.length) { ART.set(key, res); return res; }
    /* نقطة الاصطدام: لو المستخدم مختارش نقطة، بتتاخد من الحافة اللي في وش اتجاه الضربة
       (الحاجة اللي بتتضرب بتتضرب من برّه، مش من نصّها). لو مفيش hitDir → سلوك قديم بالظبط. */
    var H = hitInfo(p, box);
    /* بذور متباعدة: أول واحدة عند نقطة الاصطدام (أو مركز الشكل)، وكل واحدة بعدها أبعد نقطة
       عن أقرب بذرة — والاختيار بيترجّح ناحية نقطة الاصطدام عشان القطع تبقى أصغر هناك. */
    var sx = 0, sy = 0, i, j;
    for (i = 0; i < pix.length; i++) { sx += pix[i][0]; sy += pix[i][1]; }
    sx /= pix.length; sy /= pix.length;
    var bias = null, hpx = sx, hpy = sy;
    if (H && H.f > 0) {
      hpx = H.hx * RW; hpy = H.hy * RH;
      var dmax = 1e-6;
      bias = new Float64Array(pix.length);
      for (i = 0; i < pix.length; i++) {
        var bx = (pix[i][0] - hpx) / RW, by = (pix[i][1] - hpy) / RH;
        bias[i] = Math.sqrt(bx * bx + by * by);
        if (bias[i] > dmax) dmax = bias[i];
      }
      for (i = 0; i < pix.length; i++) bias[i] = 1 + 3.5 * H.f * (1 - bias[i] / dmax);
    }
    var seeds = [], best = -1, bi = 0;
    for (i = 0; i < pix.length; i++) {
      var d0 = (pix[i][0] - hpx) * (pix[i][0] - hpx) + (pix[i][1] - hpy) * (pix[i][1] - hpy);
      if (best < 0 || d0 < best) { best = d0; bi = i; }
    }
    seeds.push(pix[bi]);
    var mind = new Float64Array(pix.length);
    for (i = 0; i < pix.length; i++) mind[i] = (pix[i][0] - seeds[0][0]) ** 2 + (pix[i][1] - seeds[0][1]) ** 2;
    for (var s = 1; s < K; s++) {
      var far = -1, fi = 0;
      for (i = 0; i < pix.length; i++) { var sc0 = bias ? mind[i] * bias[i] : mind[i]; if (sc0 > far) { far = sc0; fi = i; } }
      seeds.push(pix[fi]);
      for (i = 0; i < pix.length; i++) {
        var dd = (pix[i][0] - seeds[s][0]) ** 2 + (pix[i][1] - seeds[s][1]) ** 2;
        if (dd < mind[i]) mind[i] = dd;
      }
    }
    /* انتساب + إحصاء كل خلية */
    var lab = new Int16Array(RW * RH).fill(-1);
    var cnt = new Float64Array(K), cxs = new Float64Array(K), cys = new Float64Array(K), rad = new Float64Array(K);
    for (i = 0; i < pix.length; i++) {
      var px = pix[i][0], py = pix[i][1], bn = 0, bd = Infinity;
      for (j = 0; j < K; j++) {
        var q = (px - seeds[j][0]) ** 2 + (py - seeds[j][1]) ** 2;
        if (q < bd) { bd = q; bn = j; }
      }
      lab[py * RW + px] = bn;
      cnt[bn]++; cxs[bn] += px; cys[bn] += py;
    }
    for (i = 0; i < pix.length; i++) {
      var k = lab[pix[i][1] * RW + pix[i][0]];
      var dx = pix[i][0] - cxs[k] / cnt[k], dy = pix[i][1] - cys[k] / cnt[k];
      var r = dx * dx + dy * dy;
      if (r > rad[k]) rad[k] = r;
    }
    for (var kk = 0; kk < K; kk++) {
      if (!cnt[kk]) continue;
      /* خليتها كقناع أبيض + صورة القطعة (الفن مقصوص عليها) */
      var mk = document.createElement("canvas"); mk.width = RW; mk.height = RH;
      var mc = mk.getContext("2d");
      var md = mc.createImageData(RW, RH);
      for (i = 0; i < RW * RH; i++) {
        if (lab[i] === kk) { md.data[i * 4] = 255; md.data[i * 4 + 1] = 255; md.data[i * 4 + 2] = 255; md.data[i * 4 + 3] = 255; }
      }
      mc.putImageData(md, 0, 0);
      /* تصحيح: كان الرسم بيحط القطعة في مكانها الأصلي جوه الكانفس، والجسم بيتحرك لمركز
         القطعة — فالقطعة كانت بتتباعد مرتين (مرة بالمركز ومرة بالرسم). بنزح الرسم عشان
         مركز القطعة يبقى وسط الكانفس. مقصور على المشاريع الجديدة (hitDir موجود) عشان
         المشاريع القديمة تفضل زي ما هي بالظبط. */
      var pc = document.createElement("canvas"); pc.width = RW; pc.height = RH;
      var pctx = pc.getContext("2d");
      var fixC = p.hitDir != null;
      var shx = fixC ? RW / 2 - (cxs[kk] / cnt[kk]) : 0;
      var shy = fixC ? RH / 2 - (cys[kk] / cnt[kk]) : 0;
      var mks = mk;
      if (fixC) {
        mks = document.createElement("canvas"); mks.width = RW; mks.height = RH;
        var mksc = mks.getContext("2d"); mksc.drawImage(mk, shx, shy);
      }
      pctx.drawImage(art, shx, shy);
      pctx.globalCompositeOperation = "destination-in";
      pctx.drawImage(mks, 0, 0);
      pctx.globalCompositeOperation = "source-over";
      res.cells.push({
        cx: (cxs[kk] / cnt[kk]) / RW, cy: (cys[kk] / cnt[kk]) / RH,
        rad: Math.sqrt(rad[kk]) / RW, mask: mks, piece: pc, n: cnt[kk]
      });
    }
    ART.set(key, res);
    if (ART.size > ART_MAX) ART.delete(ART.keys().next().value);
    return res;
  }

  /* ---------- كسر بشقوق حقيقية (بدل خلايا Voronoi) ----------
     الشق بيبدأ من نقطة الاصطدام وبيجري في خط في اتجاه برّه، بيتشعّب، وبيتحط عليه
     حلقة (أو حلقتين) كسر تانية — زي الزجاج. القطع هي المناطق المقفولة بين الشقوق،
     مش خلايا حوالين بذور. نفس المبدأ: البيك مرة واحدة، والرسم بيقرا بالزمن. */
  function crackCells(p) {
    var key = JSON.stringify(["crack", p.elem, p.text, p.shape, p.color, p.media, p.seed, p.fontWeight, p.textAspect,
      p.hitDir == null ? null : p.hitDir, p.hitAt || null, p.hitX == null ? null : p.hitX,
      p.hitY == null ? null : p.hitY, p.focus == null ? null : p.focus, p.cracks == null ? null : p.cracks]);
    var hit = ART.get(key);
    if (hit) return hit;
    var box = elemBox(p, 1);
    var RW = 320, RH = Math.max(8, Math.round(RW * box.h / box.w));
    var art = document.createElement("canvas"); art.width = RW; art.height = RH;
    var ac = art.getContext("2d");
    ac.save(); ac.translate(RW / 2, RH / 2);
    drawElem(ac, p, { w: RW, h: RH }, 0);
    ac.restore();
    var img = ac.getImageData(0, 0, RW, RH).data;
    var res = { rw: RW, rh: RH, art: art, cells: [] };
    var solid = function (x, y) {
      if (x < 0 || y < 0 || x >= RW || y >= RH) return false;
      return img[(y * RW + x) * 4 + 3] > 128;
    };
    /* نقطة الاصطدام جوه الفن: لو الحافة بعيدة عن أي بكسل، نقرّبها لأقرب بكسل فن */
    var H = hitInfo(p, box);
    var ix = (H ? H.hx : 0.5) * RW, iy = (H ? H.hy : 0.5) * RH;
    if (!solid(Math.round(ix), Math.round(iy))) {
      var bd = Infinity, bx2 = ix, by2 = iy;
      for (var y0 = 0; y0 < RH; y0 += 2) for (var x0 = 0; x0 < RW; x0 += 2) {
        if (!solid(x0, y0)) continue;
        var d2 = (x0 - ix) * (x0 - ix) + (y0 - iy) * (y0 - iy);
        if (d2 < bd) { bd = d2; bx2 = x0; by2 = y0; }
      }
      if (bd < Infinity) { ix = bx2; iy = by2; }
    }
    var barrier = new Uint8Array(RW * RH);
    function mark(x, y) {
      var xi = Math.round(x), yi = Math.round(y);
      /* شكل + : سمك ٢ بكسل فعليًا — ٣×٣ كان بياكل ١٨٪ من اللوجو الرفيع */
      var off = [0, 0, -1, 0, 1, 0, 0, -1, 0, 1];
      for (var q = 0; q < off.length; q += 2) {
        var mx = xi + off[q], my = yi + off[q + 1];
        if (mx < 0 || my < 0 || mx >= RW || my >= RH) continue;
        barrier[my * RW + mx] = 1;
      }
    }
    function seg(x1, y1, x2, y2) {
      var dx = x2 - x1, dy = y2 - y1, n = Math.max(1, Math.round(Math.hypot(dx, dy)));
      for (var k = 0; k <= n; k++) mark(x1 + dx * k / n, y1 + dy * k / n);
    }
    var rr2 = rng((p.seed || 1) * 7717 + 13);
    var base = H ? Math.atan2(H.uy, H.ux) : 0;      /* اتجاه الضربة */
    var rays = clamp(Math.round(p.cracks == null ? 7 : p.cracks), 3, 18);
    /* حدود الفن نفسه — الحلقات والشقوق بتتقاس عليه مش على كانفس الأداة */
    var ax0 = RW, ay0 = RH, ax1 = 0, ay1 = 0;
    for (var pi2 = 0; pi2 < RW * RH; pi2++) {
      if (img[pi2 * 4 + 3] <= 128) continue;
      var pxx = pi2 % RW, pyy = (pi2 - pxx) / RW;
      if (pxx < ax0) ax0 = pxx; if (pxx > ax1) ax1 = pxx;
      if (pyy < ay0) ay0 = pyy; if (pyy > ay1) ay1 = pyy;
    }
    var artW = Math.max(8, ax1 - ax0), artH = Math.max(8, ay1 - ay0);
    var artDiag = Math.hypot(artW, artH);
    function markS(x, y) { if (solid(Math.round(x), Math.round(y))) mark(x, y); }
    function segS(x1, y1, x2, y2) {
      var dx = x2 - x1, dy = y2 - y1, n = Math.max(1, Math.round(Math.hypot(dx, dy)));
      for (var k = 0; k <= n; k++) markS(x1 + dx * k / n, y1 + dy * k / n);
    }
    /* شق شعاعي: بيعدّي الفراغات في الفن (شق في الزجاج بيكمل عبر الفتحة)
       وبيقطع كل حاجة صلبة في طريقه، وبيمشي بخط متعرّج وبيتشعّب. */
    function ray(x, y, a, cap, depth) {
      var wob = (rr2() - 0.5) * 0.10, px = x, py = y, len = 0, gap = 0;
      var brAt = depth === 0 ? cap * (0.25 + 0.45 * rr2()) : Infinity;
      var brDone = false;
      while (len < cap) {
        a += wob + (rr2() - 0.5) * 0.09;
        var nx = px + Math.cos(a) * 1.6, ny = py + Math.sin(a) * 1.6;
        if (nx < 0 || ny < 0 || nx >= RW || ny >= RH) break;
        if (!solid(Math.round(nx), Math.round(ny))) { gap += 1.6; if (gap > artDiag * 0.35) break; }
        else { gap = 0; segS(px, py, nx, ny); }
        px = nx; py = ny; len += 1.6;
        if (!brDone && len >= brAt && depth < 2) {
          brDone = true;
          var side = rr2() < 0.5 ? -1 : 1;
          ray(px, py, a + side * (0.35 + 0.45 * rr2()), (cap - len) * 0.7, depth + 1);
        }
      }
    }
    for (var i = 0; i < rays; i++) {
      /* نص الشقوق في اتجاه الضربة، والباقي موزّع حواليه */
      var spread = H ? 4.6 : 6.2832;
      var a0 = H ? base - spread / 2 + spread * (i + 0.5) / rays : 6.2832 * (i + 0.5) / rays;
      ray(ix, iy, a0 + (rr2() - 0.5) * 0.20, artDiag * 0.95, 0);
    }
    /* حلقات كسر (زي الزجاج): بتقسّم الطول لشرايح */
    var rings = 3;
    for (var g = 0; g < rings; g++) {
      var rad = artDiag * (0.14 + 0.20 * g + 0.04 * rr2());
      var steps = Math.max(96, Math.round(rad * 4));
      for (var k2 = 0; k2 <= steps; k2++) {
        var aa = 6.2832 * k2 / steps;
        var rr4 = rad * (1 + 0.10 * Math.sin(aa * 3 + g));
        markS(ix + Math.cos(aa) * rr4, iy + Math.sin(aa) * rr4);
      }
    }
    /* مناطق: flood fill على بكسلات الفن اللي مش على شق */
    var lab = new Int16Array(RW * RH).fill(-1), regs = [], stack = [];
    for (var y1 = 0; y1 < RH; y1++) for (var x1 = 0; x1 < RW; x1++) {
      var id0 = y1 * RW + x1;
      if (lab[id0] >= 0 || barrier[id0] || !solid(x1, y1)) continue;
      var id = regs.length;
      if (id >= 900) continue;
      var px2 = [], sx2 = 0, sy2 = 0;
      stack.push(id0); lab[id0] = id;
      while (stack.length) {
        var c2 = stack.pop(), cxx = c2 % RW, cyy = (c2 - cxx) / RW;
        px2.push(c2); sx2 += cxx; sy2 += cyy;
        var nb = [c2 - 1, c2 + 1, c2 - RW, c2 + RW];
        for (var q2 = 0; q2 < 4; q2++) {
          var n2 = nb[q2];
          if (n2 < 0 || n2 >= RW * RH) continue;
          if (lab[n2] >= 0 || barrier[n2]) continue;
          var nx2 = n2 % RW, ny2 = (n2 - nx2) / RW;
          if (Math.abs(nx2 - cxx) > 1) continue;   /* متلفّش على الصف */
          if (!solid(nx2, ny2)) continue;
          lab[n2] = id; stack.push(n2);
        }
      }
      if (px2.length < 14) { for (var z = 0; z < px2.length; z++) barrier[px2[z]] = 1; continue; }
      regs.push({ id: id, n: px2.length, cx: sx2 / px2.length, cy: sy2 / px2.length });
    }
    /* بكسلات الشق نفسها بتتنسب لأقرب منطقة: القطع بتترص جنب بعض بالظبط، والفن بيبقى
       كامل وقت السكون (مفيش أكل في اللوجو)، والشق بيبان كخط لما القطع تتباعد. */
    if (regs.length) {
      var bfs = [], seenB = 0;
      for (var i3 = 0; i3 < RW * RH; i3++) if (lab[i3] >= 0) bfs.push(i3);
      for (var head = 0; head < bfs.length; head++) {
        var c3 = bfs[head], x3 = c3 % RW, y3 = (c3 - x3) / RW;
        var nb3 = [c3 - 1, c3 + 1, c3 - RW, c3 + RW];
        for (var q5 = 0; q5 < 4; q5++) {
          var n5 = nb3[q5];
          if (n5 < 0 || n5 >= RW * RH) continue;
          var nx5 = n5 % RW, ny5 = (n5 - nx5) / RW;
          if (Math.abs(nx5 - x3) > 1) continue;
          if (lab[n5] >= 0 || !barrier[n5]) continue;
          lab[n5] = lab[c3]; bfs.push(n5); seenB++;
        }
      }
      /* إعادة حساب الحجم والمركز بعد الضم */
      for (var r4 = 0; r4 < regs.length; r4++) { regs[r4].n = 0; regs[r4].cx = 0; regs[r4].cy = 0; }
      for (var i4 = 0; i4 < RW * RH; i4++) {
        var lb = lab[i4];
        if (lb < 0) continue;
        var x4 = i4 % RW, y4 = (i4 - x4) / RW;
        for (var r5 = 0; r5 < regs.length; r5++) {
          if (regs[r5].id !== lb) continue;
          regs[r5].n++; regs[r5].cx += x4; regs[r5].cy += y4; break;
        }
      }
      for (var r6 = 0; r6 < regs.length; r6++) {
        if (!regs[r6].n) continue;
        regs[r6].cx /= regs[r6].n; regs[r6].cy /= regs[r6].n;
      }
    }
    /* صورة تشخيص: الفن رمادي والشقوق حمراء — بتستخدم في الفحص البصري */
    try {
      var dbg = document.createElement("canvas"); dbg.width = RW; dbg.height = RH;
      var dc = dbg.getContext("2d");
      dc.fillStyle = "#101010"; dc.fillRect(0, 0, RW, RH);
      dc.drawImage(art, 0, 0);
      dc.globalAlpha = 0.25; dc.drawImage(art, 0, 0); dc.globalAlpha = 1;
      var di = dc.getImageData(0, 0, RW, RH);
      for (var bi2 = 0; bi2 < RW * RH; bi2++) {
        if (barrier[bi2]) { di.data[bi2 * 4] = 255; di.data[bi2 * 4 + 1] = 40; di.data[bi2 * 4 + 2] = 40; di.data[bi2 * 4 + 3] = 255; }
      }
      dc.putImageData(di, 0, 0);
      res.dbg = dbg;
    } catch (e) {}
    if (!regs.length) { ART.set(key, res); return res; }
    var maxN = 0;
    for (var q3 = 0; q3 < regs.length; q3++) if (regs[q3].n > maxN) maxN = regs[q3].n;
    for (var r3 = 0; r3 < regs.length; r3++) {
      var rg = regs[r3];
      var mk = document.createElement("canvas"); mk.width = RW; mk.height = RH;
      var mc = mk.getContext("2d");
      var md = mc.createImageData(RW, RH);
      var rad2 = 0;
      for (var yy = 0; yy < RH; yy++) for (var xx = 0; xx < RW; xx++) {
        if (lab[yy * RW + xx] !== rg.id) continue;
        md.data[(yy * RW + xx) * 4] = 255; md.data[(yy * RW + xx) * 4 + 1] = 255; md.data[(yy * RW + xx) * 4 + 2] = 255; md.data[(yy * RW + xx) * 4 + 3] = 255;
        var ddx = xx - rg.cx, ddy = yy - rg.cy, rr3 = ddx * ddx + ddy * ddy;
        if (rr3 > rad2) rad2 = rr3;
      }
      mc.putImageData(md, 0, 0);
      /* نفس تصحيح المركز: الفن بيتزح عشان مركز القطعة يبقى وسط الكانفس */
      var shx2 = RW / 2 - rg.cx, shy2 = RH / 2 - rg.cy;
      var mks2 = document.createElement("canvas"); mks2.width = RW; mks2.height = RH;
      mks2.getContext("2d").drawImage(mk, shx2, shy2);
      var pcv2 = document.createElement("canvas"); pcv2.width = RW; pcv2.height = RH;
      var pctx2 = pcv2.getContext("2d");
      pctx2.drawImage(art, shx2, shy2);
      pctx2.globalCompositeOperation = "destination-in";
      pctx2.drawImage(mks2, 0, 0);
      pctx2.globalCompositeOperation = "source-over";
      res.cells.push({ cx: rg.cx / RW, cy: rg.cy / RH, rad: Math.sqrt(rad2) / RW, mask: mks2, piece: pcv2, n: rg.n });
    }
    ART.set(key, res);
    if (ART.size > ART_MAX) ART.delete(ART.keys().next().value);
    return res;
  }

  function bake(p, W, H) {
    var key = JSON.stringify([p.elem, p.text, p.shape, p.mask, p.media, p.gravity, p.bounce, p.friction,
      p.impulse, p.spin, p.mode, p.count, p.shards, p.size, p.seed, p.dur, p.textAspect, p.cut || "alpha",
      p.hitDir == null ? null : p.hitDir, p.hitAt || null, p.hitX == null ? null : p.hitX, p.hitY == null ? null : p.hitY, p.focus == null ? null : p.focus,
      p.cracks == null ? null : p.cracks]);
    var hit = CACHE.get(key);
    if (hit) return hit;

    var dur = Math.max(0.2, p.dur || 3);
    var dt = 1 / 120, N = Math.ceil(dur / dt) + 1;
    var G = (p.gravity == null ? 1.8 : p.gravity);            /* ارتفاع شاشة/ث² */
    var e0 = clamp(p.bounce == null ? 0.45 : p.bounce, 0, 0.95);
    var mu = clamp(p.friction == null ? 0.35 : p.friction, 0, 1);
    var imp = p.impulse == null ? 2.2 : p.impulse;
    var spin = p.spin == null ? 2 : p.spin;
    var mode = p.mode || "fall";
    var box = elemBox(p, 1);                                   /* مطبَّع */
    var ground = 1 - 0.04, wallL = 0.02, wallR = 0.98;
    var r = rng((p.seed || 1) * 104729 + 7);

    var bodies = [], i, j;
    var shards = null, artCells0 = null;
    if (mode === "explode") {
      var cutMode = p.cut || "alpha";
      if (cutMode === "crack") {
        var CC = crackCells(p);
        artCells0 = CC;
        shards = CC.cells.map(function (c) {
          return { cell: c, cx: (c.cx - 0.5) * box.w, cy: (c.cy - 0.5) * box.h, rad: c.rad * box.w * 0.9 };
        });
        if (!shards.length) shards = shardGrid(p, box, 1).map(function (s2) { return { poly: s2.poly, cx: s2.cx, cy: s2.cy, rad: s2.rad }; });
      } else if (cutMode === "alpha") {
        var A = artCells(p, "alpha");
        artCells0 = A;
        shards = A.cells.map(function (c) {
          return { cell: c, cx: (c.cx - 0.5) * box.w, cy: (c.cy - 0.5) * box.h, rad: c.rad * box.w * 0.9 };
        });
        if (!shards.length) shards = shardGrid(p, box, 1).map(function (s2) { return { poly: s2.poly, cx: s2.cx, cy: s2.cy, rad: s2.rad }; });
      } else {
        shards = shardGrid(p, box, 1);
      }
      /* اتجاه الضربة: القطع اللي في اتجاه الضربة بتطير أبعد وأسرع، واللي في الضد تفضل قريبة.
         من غير hitDir السلوك زي الأول بالظبط (sp شعاعي + عشوائية + -0.4 لفوق). */
      var HI = hitInfo(p, box);
      var hpx0 = HI ? (HI.hx - 0.5) * box.w : 0, hpy0 = HI ? (HI.hy - 0.5) * box.h : 0;
      var span0 = 0.5 * Math.hypot(box.w, box.h);
      for (i = 0; i < shards.length; i++) {
        var sh = shards[i];
        var ang = Math.atan2(sh.cy, sh.cx) + (r() - 0.5) * 0.5;
        var sp = imp * 0.3 * (0.55 + 0.9 * r());
        var vx0 = Math.cos(ang) * sp, vy0 = Math.sin(ang) * sp - 0.4;
        if (HI && HI.f > 0) {
          var along = (sh.cx - hpx0) * HI.ux + (sh.cy - hpy0) * HI.uy;
          var al = clamp(along / Math.max(1e-3, span0), -1, 1);       /* -1 = عكس الضربة، +1 = معاها */
          var wgt = 0.3 + 1.5 * (0.5 + 0.5 * al);                     /* 0.3 .. 1.8 */
          var push = imp * 0.55 * HI.f * (0.6 + 0.8 * r()) * wgt;
          vx0 = vx0 * (1 - 0.65 * HI.f) + HI.ux * push;
          /* رفع -0.4 القديم كان بيقلل استجابة الدفعة (ثابت مش متأثر بالقوة)، فبيتشال في مسار الضربة */
          vy0 = Math.sin(ang) * sp * (1 - 0.65 * HI.f) + HI.uy * push;
        }
        bodies.push({ x: 0.5 + sh.cx, y: 0.5 + sh.cy, vx: vx0, vy: vy0,
          rad: Math.max(0.012, sh.rad), crad: Math.max(0.012, sh.rad) * (HI ? 0.3 : 1),
          ang: 0, va: (r() - 0.5) * spin * 1.4, shard: sh, e: e0, mu: mu });
      }
    } else if (mode === "collide") {
      var n = clamp(Math.round(p.count || 5), 2, 24);
      for (i = 0; i < n; i++) {
        bodies.push({ x: 0.2 + (0.6 * (i + 0.5) / n) + (r() - 0.5) * 0.05, y: -0.08 - i * 0.16,
          vx: (r() - 0.5) * imp * 0.25, vy: imp * 0.15 * r(), rad: Math.max(0.02, box.w * 0.5),
          ang: (r() - 0.5) * 0.6, va: (r() - 0.5) * spin, shard: null, e: e0, mu: mu });
      }
    } else {
      bodies.push({ x: 0.5, y: 0.08, vx: imp * 0.02 * (r() - 0.5) * 2, vy: -imp * 0.1,
        rad: Math.max(0.02, Math.min(box.w, box.h) * 0.45), ang: 0, va: spin * 0.5, shard: null, e: e0, mu: mu });
    }

    var nb = bodies.length;
    var xs = new Float32Array(N * nb), ys = new Float32Array(N * nb), as = new Float32Array(N * nb);
    var impacts = [], touched = {};

    function put(k) { for (var q = 0; q < nb; q++) { xs[k * nb + q] = bodies[q].x; ys[k * nb + q] = bodies[q].y; as[k * nb + q] = bodies[q].ang; } }
    put(0);
    for (var s = 1; s < N; s++) {
      var t = s * dt;
      for (i = 0; i < nb; i++) {
        var b = bodies[i];
        b.vy += G * dt;
        b.vx *= (1 - 0.12 * dt); b.vy *= (1 - 0.06 * dt); b.va *= (1 - 0.5 * dt);
        b.x += b.vx * dt; b.y += b.vy * dt; b.ang += b.va * dt;
        /* الأرض */
        if (b.y + b.rad > ground) {
          b.y = ground - b.rad;
          if (b.vy > 0) {
            if (!touched[i] && b.vy > 0.35) { touched[i] = 1; impacts.push({ t: t, x: b.x, y: ground, v: b.vy, i: i }); }
            b.vy = -b.vy * b.e;
            if (Math.abs(b.vy) < 0.06) b.vy = 0;
          }
          /* احتكاك كولوم: بيبطّأ الانزلاق وبيحوّل الانزلاق لدوران */
          var vt = b.vx - b.va * b.rad;
          var dv = -Math.sign(vt) * Math.min(Math.abs(vt), mu * (1 + b.e) * G * dt * 1.6);
          b.vx += dv; b.va -= dv / Math.max(0.02, b.rad) * 0.5;
          b.vx *= (1 - mu * 0.9 * dt * 6);
        }
        if (b.x - b.rad < wallL) { b.x = wallL + b.rad; b.vx = Math.abs(b.vx) * b.e; b.va *= -0.7; }
        if (b.x + b.rad > wallR) { b.x = wallR - b.rad; b.vx = -Math.abs(b.vx) * b.e; b.va *= -0.7; }
      }
      /* تصادم جسم-جسم (دوائر): اندفاع مع ارتداد + احتكاك */
      /* نافذة انفصال: قطع الانفجار بتبدأ متلاصقة، فتصحيح التراكب بينها في أول 0.12 ث
         كان بيغلب قوة الانفجار نفسها. بنشيل التصادم بين القطع في النافذة دي بس (مسار hitDir). */
      var sepWin = HI && t < 0.12;
      if (!sepWin) for (i = 0; i < nb; i++) for (j = i + 1; j < nb; j++) {
        var A = bodies[i], B = bodies[j];
        var dx = B.x - A.x, dy = B.y - A.y, d = Math.hypot(dx, dy), rr = (A.crad || A.rad) + (B.crad || B.rad);
        if (d > 0 && d < rr) {
          var nx = dx / d, ny = dy / d, pen = rr - d;
          A.x -= nx * pen * 0.5; A.y -= ny * pen * 0.5; B.x += nx * pen * 0.5; B.y += ny * pen * 0.5;
          var rvx = B.vx - A.vx, rvy = B.vy - A.vy, vn = rvx * nx + rvy * ny;
          if (vn < 0) {
            var e = Math.min(A.e, B.e), jn = -(1 + e) * vn / 2;
            A.vx -= jn * nx; A.vy -= jn * ny; B.vx += jn * nx; B.vy += jn * ny;
            var tx = -ny, ty = nx, vt2 = rvx * tx + rvy * ty;
            var jt = clamp(-vt2 / 2, -Math.abs(jn) * mu, Math.abs(jn) * mu);
            A.vx -= jt * tx; A.vy -= jt * ty; B.vx += jt * tx; B.vy += jt * ty;
            A.va += (r() - 0.5) * 1.2; B.va += (r() - 0.5) * 1.2;
          }
        }
      }
      put(s);
    }

    var out = { key: key, dt: dt, n: N, nb: nb, xs: xs, ys: ys, as: as, bodies: bodies, shards: shards,
      box: box, impacts: impacts, mode: mode, dur: dur, ground: ground };
    CACHE.set(key, out);
    if (CACHE.size > CACHE_MAX) CACHE.delete(CACHE.keys().next().value);
    return out;
  }

  function sample(bk, t) {
    var f = clamp(t / bk.dt, 0, bk.n - 1);
    var i0 = Math.floor(f), i1 = Math.min(bk.n - 1, i0 + 1), u = f - i0;
    var out = [];
    for (var q = 0; q < bk.nb; q++) {
      out.push({
        x: lerp(bk.xs[i0 * bk.nb + q], bk.xs[i1 * bk.nb + q], u),
        y: lerp(bk.ys[i0 * bk.nb + q], bk.ys[i1 * bk.nb + q], u),
        ang: lerp(bk.as[i0 * bk.nb + q], bk.as[i1 * bk.nb + q], u)
      });
    }
    return out;
  }

  /* ---------- الغبار: جزيئات محسوبة من الزمن (زي p2d) مش محاكاة ---------- */
  function drawDust(ctx, bk, t, W, H, p) {
    var amt = p.dust == null ? 0.7 : p.dust;
    if (amt <= 0.01) return;
    var per = Math.round(14 * amt) + 4;
    ctx.save();
    for (var k = 0; k < bk.impacts.length; k++) {
      var im = bk.impacts[k], age = t - im.t;
      if (age < 0 || age > 1.6) continue;
      var rr = rng((p.seed || 1) * 31 + k * 977);
      for (var i = 0; i < per; i++) {
        var dir = -Math.PI / 2 + (rr() - 0.5) * Math.PI * 1.35;
        var sp = 0.25 + rr() * 0.75;
        var vx = Math.cos(dir) * sp, vy = Math.sin(dir) * sp;
        var g = 1.9;
        var px = (im.x + vx * age) * W, py = (im.y + vy * age + 0.5 * g * age * age) * H;
        var life = 0.45 + rr() * 0.9;
        if (age > life) continue;
        var a = (1 - age / life) * 0.5 * amt;
        var rad = (0.004 + rr() * 0.012) * W * (1 + age * 1.6);
        var gr = ctx.createRadialGradient(px, py, 0, px, py, rad);
        gr.addColorStop(0, "rgba(255,246,222," + a.toFixed(3) + ")");
        gr.addColorStop(1, "rgba(255,246,222,0)");
        ctx.fillStyle = gr;
        ctx.beginPath(); ctx.arc(px, py, rad, 0, 6.2832); ctx.fill();
      }
    }
    ctx.restore();
  }

  /* ---------- الرسم الكامل عند زمن lt ---------- */
  var SCRATCH = null;
  var stats = { bakes: 0, draws: 0, lastBakeMs: 0, lastDrawMs: 0 };
  function draw(ctx, p, lt, W, H) {
    var t0 = (window.performance || Date).now();
    if (p.bg && p.bg !== "#00000000" && p.bg !== "transparent") { ctx.fillStyle = p.bg; ctx.fillRect(0, 0, W, H); }
    var bk = bake(p, W, H);
    stats.bakes++;
    var st = sample(bk, Math.max(0, lt));
    var box = { w: bk.box.w * W, h: bk.box.h * H };
    var mask = p.mask || "none";
    var shadow = p.shadow == null ? 1 : p.shadow;

    /* ظل التماس على الأرض */
    if (shadow > 0.01) {
      for (var q = 0; q < st.length; q++) {
        var b0 = st[q], rad0 = bk.bodies[q].rad;
        var hgt = clamp((bk.ground - b0.y) / 0.6, 0, 1);
        var sa = (1 - hgt) * 0.34 * shadow * (bk.bodies[q].shard ? 0.45 : 1);
        if (sa <= 0.01) continue;
        ctx.save();
        ctx.globalAlpha = sa;
        ctx.fillStyle = "#000";
        ctx.beginPath();
        ctx.ellipse(b0.x * W, bk.ground * H + rad0 * H * 0.15, rad0 * W * (1.1 - hgt * 0.4), rad0 * H * 0.34 * (1 - hgt * 0.4), 0, 0, 6.2832);
        ctx.fill();
        ctx.restore();
      }
    }

    for (var i = 0; i < st.length; i++) {
      var b = st[i], meta = bk.bodies[i];
      ctx.save();
      ctx.translate(b.x * W, b.y * H);
      ctx.rotate(b.ang);
      if (meta.shard && meta.shard.cell) {
        /* قطعة من الشفافية: الفن مقصوص على خليتها من الأول */
        var cell = meta.shard.cell;
        var pcv = cell.piece, msk = cell.mask;
        if ((p.elem === "video") && pcv) {
          /* الفيديو بيتغيّر كل فريم: بنرسمه في كانفس مؤقت وبنقص بقناع الخلية */
          var scratch = SCRATCH || (SCRATCH = document.createElement("canvas"));
          if (scratch.width !== pcv.width || scratch.height !== pcv.height) { scratch.width = pcv.width; scratch.height = pcv.height; }
          var sctx = scratch.getContext("2d");
          sctx.clearRect(0, 0, scratch.width, scratch.height);
          sctx.save();
          sctx.scale(scratch.width / box.w, scratch.height / box.h);
          sctx.translate(box.w / 2, box.h / 2);
          drawElem(sctx, p, box, Math.max(0, lt));
          sctx.restore();
          sctx.globalCompositeOperation = "destination-in";
          sctx.drawImage(msk, 0, 0);
          sctx.globalCompositeOperation = "source-over";
          ctx.drawImage(scratch, -box.w / 2, -box.h / 2, box.w, box.h);
        } else if (pcv) {
          ctx.drawImage(pcv, -box.w / 2, -box.h / 2, box.w, box.h);
        }
      } else if (meta.shard) {
        /* تقطيع الشبكة القديم: قص على مضلع القطعة */
        ctx.beginPath();
        var poly = meta.shard.poly;
        for (var v = 0; v < poly.length; v++) {
          var px = poly[v][0] * W, py = poly[v][1] * H;
          v ? ctx.lineTo(px, py) : ctx.moveTo(px, py);
        }
        ctx.closePath();
        ctx.clip();
        drawElem(ctx, p, box, Math.max(0, lt));
      } else {
        if (mask !== "none") { maskPath(ctx, mask, box.w, box.h); ctx.clip(); }
        drawElem(ctx, p, box, Math.max(0, lt));
      }
      ctx.restore();
    }
    drawDust(ctx, bk, Math.max(0, lt), W, H, p);
    stats.draws++;
    stats.lastDrawMs = (window.performance || Date).now() - t0;
  }

  window.PHYS2D = {
    draw: draw,
    bake: bake,
    sample: sample,
    stats: stats,
    clear: function () { CACHE.clear(); },
    masks: ["none", "circle", "square", "rounded", "triangle", "star", "hex"],
    crackDebug: function (p) { try { var c = crackCells(p); return c.dbg || null; } catch (e) { return null; } }
  };
})();
;
/* ==== st-phys2d.js ==== */
/* st-phys2d.js — نوع كليب «فيزياء 2D» على التايم لاين.
   الجسم (كلمة / شكل / صورة / فيديو) بيتحرك بمحرك phys2d.js: جاذبية، ارتداد، احتكاك،
   دفعة أولى، دوران، وثلاثة أوضاع: سقوط / تصادم / انفجار (تكسير لقطع). الماسك شكل
   بيتقص عليه العنصر (دايرة/مربع/مستدير/مثلث/نجمة/سُدَاسي).
   كل فريم بيتحسب من الزمن، فالمعاينة هي التصدير والـseek مظبوط. */
(function () {
  if (window.__STPHYS2D) return;
  window.__STPHYS2D = 1;
  var ID = "phys2d";

  var DEF = {
    elem: "word", text: "افتكاسات", color: "#F8F7F2", font: "Cairo", fontWeight: 900,
    shape: "circle", mask: "none", media: "",
    gravity: 1.8, bounce: 0.45, friction: 0.35, impulse: 2.2, spin: 0.8,
    mode: "fall", count: 5, shards: 7, cut: "alpha", dust: 0.7, size: 0.42, seed: 7,
    hitDir: -35, focus: 0.6, hitAt: "edge", cracks: 7,
    shadow: 1, bg: "#00000000", dur: 4, w: 1080, h: 1080
  };

  function mediaList(kind) {
    try {
      return ((typeof S !== "undefined" && S && S.media) || []).filter(function (m) {
        return kind === "video" ? m.kind === "video" : m.kind === "image";
      });
    } catch (e) { return []; }
  }

  function render(cv, p, t) {
    var ctx = cv.getContext("2d");
    ctx.clearRect(0, 0, cv.width, cv.height);
    if (!window.PHYS2D) return;
    try { window.PHYS2D.draw(ctx, p, t, cv.width, cv.height); } catch (e) {
      ctx.fillStyle = "#e0524a"; ctx.font = "700 20px Cairo,sans-serif"; ctx.textAlign = "center";
      ctx.fillText("خطأ في الفيزياء: " + (e && e.message), cv.width / 2, cv.height / 2);
    }
  }

  var LASTUI = null;
  function ui(h, ctx) {
    /* بنحتفظ بآخر (حاوية، ctx) عشان لو الوضع/نوع العنصر اتغيّر نعيد بناء اللوحة —
       من غير كده الخيارات المشروطة (التقطيع/عدد القطع/اتجاه الضربة) ما كانتش بتظهر
       إلا لو المستخدم قفل الأداة وفتحها تاني. */
    LASTUI = { h: h, ctx: ctx };
    var p = ctx.get();
    var E = window.PHYS2D || { masks: ["none"] };
    function sel(k, label, opts, val) {
      return '<label class="ds-lab">' + label + '</label><select class="ds-in" data-s="' + k + '">' +
        opts.map(function (o) {
          var v = o.v != null ? o.v : o, n = o.n != null ? o.n : o;
          return '<option value="' + v + '"' + (String(val) === String(v) ? " selected" : "") + '>' + n + '</option>';
        }).join("") + '</select>';
    }
    function rng(k, label, mn, mx, st, val) {
      return '<label class="ds-lab">' + label + '<span class="ds-slv" data-v="' + k + '">' + val + '</span></label>' +
        '<input type="range" data-k="' + k + '" min="' + mn + '" max="' + mx + '" step="' + st + '" value="' + val + '">';
    }
    var imgs = mediaList("image"), vids = mediaList("video");
    var mediaOpts = '<option value="">— أول ' + (p.elem === "video" ? "فيديو" : "صورة") + ' في المشروع —</option>' +
      (p.elem === "video" ? vids : imgs).map(function (m) {
        return '<option value="' + m.name + '"' + (p.media === m.name ? " selected" : "") + '>' + m.name + '</option>';
      }).join("");

    h.innerHTML =
      sel("elem", "نوع العنصر", [{ v: "word", n: "كلمة" }, { v: "shape", n: "شكل" }, { v: "image", n: "صورة" }, { v: "video", n: "فيديو" }], p.elem) +
      (p.elem === "word" ? '<label class="ds-lab">الكلمة</label><input class="ds-in" data-t="text" value="' + (p.text || "") + '">' : "") +
      (p.elem === "shape" ? sel("shape", "الشكل", [{ v: "circle", n: "دايرة" }, { v: "rect", n: "مربع" }, { v: "star", n: "نجمة" }, { v: "triangle", n: "مثلث" }], p.shape) : "") +
      ((p.elem === "image" || p.elem === "video") ? '<label class="ds-lab">الميديا من المشروع</label><select class="ds-in" data-s="media">' + mediaOpts + '</select>' +
        '<p class="ds-note" style="margin:4px 0 8px">' + (p.elem === "video" ? vids.length + " فيديو" : imgs.length + " صورة") + ' في المشروع</p>' : "") +
      sel("mask", "شكل الماسك", E.masks.map(function (m) {
        return { v: m, n: { none: "بدون (مستطيل)", circle: "دايرة", square: "مربع", rounded: "مستدير", triangle: "مثلث", star: "نجمة", hex: "سُداسي" }[m] || m };
      }), p.mask) +
      sel("mode", "الوضع", [{ v: "fall", n: "سقوط وارتداد" }, { v: "collide", n: "تصادم أجسام" }, { v: "explode", n: "انفجار / تكسير" }], p.mode) +
      rng("size", "حجم العنصر", 0.08, 0.9, 0.01, p.size) +
      rng("gravity", "الجاذبية (ارتفاع/ث²)", 0, 6, 0.05, p.gravity) +
      rng("bounce", "الارتداد", 0, 0.95, 0.01, p.bounce) +
      rng("friction", "الاحتكاك", 0, 1, 0.01, p.friction) +
      rng("impulse", "الدفعة الأولى", 0, 6, 0.05, p.impulse) +
      rng("spin", "الدوران (لفة/ث)", -8, 8, 0.1, p.spin) +
      (p.mode === "collide" ? rng("count", "عدد الأجسام", 2, 24, 1, p.count) : "") +
      (p.mode === "explode" ? sel("cut", "طريقة التقطيع", [{ v: "alpha", n: "من شفافية الفن" }, { v: "crack", n: "شقوق (كسر حقيقي)" }, { v: "grid", n: "شبكة مربعات" }], p.cut || "alpha") : "") +
      (p.mode === "explode" && (p.cut || "alpha") !== "crack" ? rng("shards", "عدد القطع", 2, 40, 1, p.shards) : "") +
      (p.mode === "explode" && (p.cut || "alpha") === "crack" ? rng("cracks", "عدد الشقوق", 3, 18, 1, p.cracks == null ? 7 : p.cracks) : "") +
      (p.mode === "explode" ? rng("hitDir", "اتجاه الضربة °", -180, 180, 5, p.hitDir == null ? -35 : p.hitDir) : "") +
      (p.mode === "explode" ? rng("focus", "قوة اتجاه الضربة", 0, 1, 0.05, p.focus == null ? 0.6 : p.focus) : "") +
      (p.mode === "explode" ? sel("hitAt", "نقطة الاصطدام", [{ v: "edge", n: "أقرب حافة (تلقائي)" }, { v: "center", n: "المركز" }], p.hitAt || "edge") : "") +
      rng("dust", "الغبار عند الاصطدام", 0, 1, 0.05, p.dust) +
      rng("seed", "البذرة (شكل التكسير)", 1, 99, 1, p.seed) +
      '<div class="ds-row" style="margin-top:8px"><div><label class="ds-lab">اللون</label><input type="color" data-c="color" value="' + (p.color || "#F8F7F2").slice(0, 7) + '"></div>' +
      '<div><label class="ds-lab">الخلفية</label><input type="color" data-c="bg" value="' + (p.bg || "#00000000").slice(0, 7) + '"></div></div>' +
      '<p class="ds-note">كل فريم بيتحسب من الزمن: المعاينة = التصدير، والـseek مظبوط. الفيزياء بتتحسب مرة واحدة وتتخزن، والرسم بياخد حالته من الزمن.</p>';

    h.querySelectorAll("[data-k]").forEach(function (r) {
      r.oninput = function () {
        var k = r.dataset.k, lbl = h.querySelector('[data-v="' + k + '"]');
        if (lbl) lbl.textContent = r.value;
        var o = {}; o[k] = +r.value; ctx.set(o);
      };
    });
    h.querySelectorAll("[data-s]").forEach(function (s) {
      s.onchange = function () {
        var o = {}; o[s.dataset.s] = s.value;
        ctx.set(o, s.dataset.s === "elem");
        if (s.dataset.s === "mode" || s.dataset.s === "elem" || s.dataset.s === "cut") { try { ui(LASTUI.h, LASTUI.ctx) } catch (e) {} }
      };
    });
    h.querySelectorAll("[data-t]").forEach(function (i) {
      i.oninput = function () { var o = {}; o[i.dataset.t] = i.value; ctx.set(o); };
    });
    h.querySelectorAll("input[type=color]").forEach(function (c) {
      c.oninput = function () { var o = {}; o[c.dataset.c] = c.value; ctx.set(o); };
    });
  }

  STC.reg({
    id: ID, name: "فيزياء 2D", cat: "حركة", icon: "◆",
    desc: "كلمة أو شكل أو صورة أو فيديو بيتحرك بجاذبية وارتداد واحتكاك — سقوط، تصادم، أو انفجار لقطع",
    help: "اختار العنصر والماسك والوضع، واضبط الجاذبية والارتداد والاحتكاك والدفعة. كل فريم بيتحسب من الزمن فالمعاينة هي التصدير.",
    defaults: function () { return Object.assign({}, DEF); },
    /* حجم كانفس الأداة بيتبع نسبة المشروع عشان الكليب يغطي الكادر كامل (مش مربع جوه 16:9) */
    size: function (p) {
      var w = 1080, h = 1080;
      try { if (typeof S !== "undefined" && S && S.w && S.h) h = Math.round(1080 * S.h / S.w / 2) * 2; } catch (e) {}
      return { w: w, h: h };
    },
    render: render,
    ui: ui,
    destroy: function () {}
  });
})();
;
