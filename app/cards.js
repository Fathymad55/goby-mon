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
