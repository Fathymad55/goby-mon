/* facepuppet.js — تحريك الوش المقصوص بالصوت: الفم بيفتح بدرجات (فك + تجويف + أسنان)، تقويس الشفة (ابتسامة)، رمشة/غمزة.
   FACE.puppet(srcCanvasOrImg, L, cut) → {render(g,x,y,scale,params)};  FACE.envelope(audioBuffer, fps, opt) → Float32Array درجة الفتح 0..1 لكل فريم.
   params: {open:0..1, smile:-1..1, blinkL:0..1, blinkR:0..1, mouthSize:0.5..1.5} */
(function(){
 if(!window.FACE)return;
 const clamp=(v,a,b)=>Math.max(a,Math.min(b,v)),sm=t=>t*t*(3-2*t);
 /* ---- الصوت → فتح الفم: RMS لكل فريم، نطاق ديناميكي من الـpercentile، هجوم سريع وانطلاق أبطأ ---- */
 function envelope(buf,fps,opt){
  opt=opt||{};fps=fps||30;
  const sr=buf.sampleRate,ch=buf.getChannelData(0),hop=sr/fps,n=Math.ceil(buf.duration*fps);
  const rms=new Float32Array(n);
  for(let i=0;i<n;i++){const a=Math.floor(i*hop),b=Math.min(ch.length,Math.floor((i+1)*hop)+Math.floor(hop*.5));let s=0;for(let k=a;k<b;k++)s+=ch[k]*ch[k];rms[i]=Math.sqrt(s/Math.max(1,b-a))}
  const sorted=Array.from(rms).sort((x,y)=>x-y);
  const lo=Math.max(sorted[Math.floor(n*.2)]||0,1e-4)*1.5,hi=Math.max(sorted[Math.floor(n*.95)]||0,lo*2);
  const out=new Float32Array(n);let y=0;const atk=opt.attack||.65,rel=opt.release||.28;
  for(let i=0;i<n;i++){
   let v=clamp((rms[i]-lo)/(hi-lo),0,1);v=Math.pow(v,opt.gamma||.8);
   y+=(v-y)*(v>y?atk:rel);out[i]=y;
  }
  return out;
 }
 function puppet(src,L,cut){
  const bx=cut.box.x,by=cut.box.y,w=cut.cv.width,h=cut.cv.height;
  const W0=src.naturalWidth||src.videoWidth||src.width,H0=src.naturalHeight||src.videoHeight||src.height;
  const P=i=>({x:L[i].x*W0-bx,y:L[i].y*H0-by});
  const mid=(a,b)=>({x:(a.x+b.x)/2,y:(a.y+b.y)/2});
  const upIn=[78,191,80,81,82,13,312,311,310,415,308].map(P),loIn=[78,95,88,178,87,14,317,402,318,324,308].map(P);
  const cL=P(61),cR=P(291),lipC=mid(P(13),P(14)),chin=P(152);
  const mw=Math.hypot(cR.x-cL.x,cR.y-cL.y),fh=chin.y-P(10).y;
  const eye=(o,i,a,b)=>({c:mid(P(o),P(i)),w:Math.hypot(P(o).x-P(i).x,P(o).y-P(i).y),up:P(a),lo:P(b)});
  const eyeL=eye(33,133,159,145),eyeR=eye(362,263,386,374);
  /* لون الجلد من الخد القريب من العين */
  const skRGB=(()=>{try{const g=cut.cv.getContext("2d"),p=P(50),d=g.getImageData(clamp(Math.round(p.x),0,w-1),clamp(Math.round(p.y),0,h-1),4,4).data;let r=0,gg=0,b=0;for(let i=0;i<d.length;i+=4){r+=d[i];gg+=d[i+1];b+=d[i+2]}const n=d.length/4;return [r/n,gg/n,b/n]}catch(e){return [197,140,106]}})();
  const sk="rgb("+Math.round(skRGB[0])+","+Math.round(skRGB[1])+","+Math.round(skRGB[2])+")";
  /* حدود التجويف من نقاط الشفايف نفسها: من الشفة العليا الداخلية لحد أطرف نقطة في الشفة السفلية.
     كده التجويف ما يطلعش فوق الشنب ولا ينزل على الدقن، مهما كانت قوة الفتح. */
  const lipTop=Math.min.apply(null,upIn.map(q=>q.y));
  const lipBot=P(17).y-mw*.02;
  const maxH=Math.max(mw*.09,Math.min((lipBot-lipTop)*1.15,mw*.40));
  const PADB=Math.ceil(fh*.16);
  const lipDark=(()=>{try{const g=cut.cv.getContext("2d"),p=P(14),d=g.getImageData(clamp(Math.round(p.x),0,w-1),clamp(Math.round(p.y+mw*.03),0,h-1),2,2).data;return [d[0],d[1],d[2]]}catch(e){return [120,60,60]}})();
  function render(g,x,y,sc,p){
   p=p||{};const o=clamp(p.open||0,0,1)*(p.mouthSize||1),sm0=clamp(p.smile||0,-1,1);
   /* الوضع الخفيف (الافتراضي): فتحة صغيرة + ظل على الشفة بدل فتح كامل،
      لأن صورة ساكنة مفيهاش معلومة عن جوّه الفم، فالفتحة الكبيرة بتبان بقعة. */
   const sub=(p.subtle===0)?0:1;
   const jaw=o*(sub?.42:1)*fh*.13,ramp=fh*.40,yc=lipC.y;
   g.save();g.translate(x,y);g.scale(sc,sc);
   const tmp=document.createElement("canvas");tmp.width=w;tmp.height=h+PADB;const t=tmp.getContext("2d");
   /* الجزء العلوي ثابت */
   t.drawImage(cut.cv,0,0,w,Math.ceil(yc),0,0,w,Math.ceil(yc));
   /* الجزء السفلي: شرائح بتتزاح لتحت تدريجيًا = فك بيتحرك من غير فجوات */
   const step=2;
   for(let sy=Math.floor(yc);sy<h;sy+=step){
    const d0=jaw*sm(clamp((sy-yc)/ramp,0,1)),d1=jaw*sm(clamp((sy+step-yc)/ramp,0,1));
    t.drawImage(cut.cv,0,sy,w,Math.min(step,h-sy),0,sy+d0,w,Math.min(step,h-sy)+(d1-d0)+.6);
   }
   /* تجويف الفم: شفة علوية داخلية ثابتة، سفلية متزاحة بقيمة jaw */
   if(o>.03){
    /* التجويف بشكل فم حقيقي: قطع ناقص جوه الشفايف (مش مثلث)، بأسنان في النص العلوي ولسان تحت.
       الارتفاع محصور بين الشفة العليا الداخلية وأطرف نقطة في الشفة السفلية، فما بيطلعش على الشنب ولا الدقن. */
    const cx=(cL.x+cR.x)/2;
    const lipTopY=Math.min.apply(null,upIn.map(q=>q.y));
    const lipGap=Math.max.apply(null,loIn.map(q=>q.y))-lipTopY;
    const openK=Math.max(0,Math.min(1.2,o));
    const hMax=(maxH!=null?maxH:lipGap*1.15);
    const hMin=lipGap*.22;
    let hh=Math.max(1.0,hMin+(hMax-hMin)*Math.min(1,openK));
    if(sub)hh=Math.min(hh,Math.max(1.2,lipGap*.55));
    const ry=hh/2, cyy=lipTopY+ry, rx=Math.max(2,mw*.44);
    /* التجويف بيترسم على كانفس صغير بحواف مبلورة (blur) بدل قطع ناقص صريح،
       فبيدوب في الشفايف الحقيقية بدل ما يبان فم مرسوم. */
    const pd=Math.ceil(Math.max(rx,ry)*.9)+2;
    const mc=document.createElement("canvas");
    mc.width=Math.ceil(rx*2+pd*2); mc.height=Math.ceil(ry*2+pd*2);
    const m2=mc.getContext("2d");
    const MX=rx+pd, MY=ry+pd;
    const blur=Math.max(1.2,Math.min(rx,ry)*.42);
    const gr=m2.createLinearGradient(0,MY-ry,0,MY+ry);
    if(sub){gr.addColorStop(0,"rgba(58,26,30,.92)");gr.addColorStop(.55,"rgba(40,16,20,.86)");gr.addColorStop(1,"rgba(28,11,15,.72)");}
    else{gr.addColorStop(0,"#2a0d12");gr.addColorStop(.5,"#150609");gr.addColorStop(1,"#0c0407");}
    m2.save();m2.filter="blur("+blur+"px)";
    m2.beginPath();m2.ellipse(MX,MY,rx*.94,ry*.94,0,0,Math.PI*2);m2.fillStyle=gr;m2.fill();
    m2.restore();
    /* ظل الشفة العليا جوه التجويف */
    m2.save();m2.beginPath();m2.ellipse(MX,MY,rx*.9,ry*.9,0,0,Math.PI*2);m2.clip();
    m2.filter="blur("+Math.max(1,blur*.7)+"px)";
    const sh2=m2.createLinearGradient(0,MY-ry,0,MY-ry*.05);
    sh2.addColorStop(0,"rgba(0,0,0,.75)");sh2.addColorStop(1,"rgba(0,0,0,0)");
    m2.fillStyle=sh2;m2.fillRect(0,MY-ry,mc.width,ry*1.05);
    /* أسنان علوية رقيقة، بس لما الفم يفتح كفاية */
    if(!sub&&openK>.3){
     const th=ry*(.30+.16*Math.min(1,openK));
     m2.fillStyle="rgba(212,204,188,"+(.45+.30*Math.min(1,openK)).toFixed(2)+")";
     m2.beginPath();
     m2.moveTo(MX-rx*.90,MY-ry);
     m2.lineTo(MX+rx*.90,MY-ry);
     m2.quadraticCurveTo(MX+rx*.50,MY-ry+th*1.25,MX,MY-ry+th);
     m2.quadraticCurveTo(MX-rx*.50,MY-ry+th*1.25,MX-rx*.90,MY-ry);
     m2.closePath();m2.fill();
    }
    /* لسان خفيف لما الفتحة تبقى كبيرة */
    if(!sub&&openK>.55){
     m2.fillStyle="rgba(118,44,54,"+(.30+.22*Math.min(1,openK)).toFixed(2)+")";
     m2.beginPath();m2.ellipse(MX,MY+ry*.62,rx*.44,ry*.34,0,0,Math.PI*2);m2.fill();
    }
    m2.restore();
    t.drawImage(mc,cx-MX,cyy-MY);
    /* ظل تحت الشفة العليا + لمعة خفيفة على الشفة السفلى: بيدّي إحساس بالحركة
       بدل ما العين تشوف «فتحة» بس. */
    if(sub&&o>.03){
     const shH=Math.max(1.5,mw*.10)*(.4+.6*Math.min(1,o));
     t.save();
     t.filter="blur("+Math.max(1,mw*.035).toFixed(1)+"px)";
     const sg=t.createLinearGradient(0,lipTopY-shH,0,lipTopY+ry*.5);
     sg.addColorStop(0,"rgba(0,0,0,0)");sg.addColorStop(.65,"rgba(0,0,0,"+(.20+.18*Math.min(1,o)).toFixed(2)+")");sg.addColorStop(1,"rgba(0,0,0,0)");
     t.fillStyle=sg;t.fillRect(cx-rx*1.15,lipTopY-shH,rx*2.3,shH+ry*.5);
     t.filter="none";
     const hg=t.createLinearGradient(0,cyy+ry*.6,0,cyy+ry*2.6);
     hg.addColorStop(0,"rgba(255,240,230,"+(.10+.10*Math.min(1,o)).toFixed(2)+")");hg.addColorStop(1,"rgba(255,240,230,0)");
     t.save();t.filter="blur("+Math.max(1,mw*.03).toFixed(1)+"px)";
     t.fillStyle=hg;t.beginPath();t.ellipse(cx,cyy+ry*1.5,rx*.62,Math.max(1,ry*.9),0,0,7);t.fill();t.restore();
     t.restore();
    }
   }
   /* تقويس الشفة: بنزحزح زوايا الفم لفوق/تحت بتشويه خفيف حوالين الزاوية */
   if(Math.abs(sm0)>.02){
    const lift=sm0*mw*.07,cpy=document.createElement("canvas");cpy.width=w;cpy.height=tmp.height;cpy.getContext("2d").drawImage(tmp,0,0);
    for(const c of [cL,cR]){
     const rx=mw*.22,ry=mw*.15;t.save();t.beginPath();t.ellipse(c.x,c.y+ry*.2,rx,ry,0,0,7);t.clip();
     t.drawImage(cpy,c.x-rx,c.y-ry,2*rx,2*ry,c.x-rx,c.y-ry-lift,2*rx,2*ry);t.restore();
    }
   }
   /* رمشة/غمزة: جفن بلون الجلد بيقفل من فوق لتحت */
   for(const [e,bk] of [[eyeL,p.blinkL||0],[eyeR,p.blinkR||0]]){
    if(bk<=.02)continue;
    const ew=e.w*1.12,top=e.up.y-ew*.10,bot=e.lo.y+ew*.04,b=clamp(bk,0,1),cur=top+(bot-top)*b;
    const eh=Math.max(2,e.lo.y-e.up.y),sw=ew*.62;
    t.save();t.beginPath();t.ellipse(e.c.x,(e.up.y+e.lo.y)/2,sw,eh*.75+ew*.07,0,0,7);t.clip();
    t.drawImage(tmp,e.c.x-sw,e.lo.y+eh*.25,sw*2,eh*1.6,e.c.x-sw,top,sw*2,(bot-top));
    t.restore();
    t.save();t.strokeStyle="rgba(35,18,12,"+(0.45+0.35*b)+")";t.lineWidth=Math.max(1.2,ew*.05);
    t.beginPath();t.moveTo(e.c.x-sw*.9,cur);t.quadraticCurveTo(e.c.x,cur+ew*.09*b,e.c.x+sw*.9,cur);t.stroke();t.restore();
   }
   g.drawImage(tmp,0,0);g.restore();
  }
  return {render,w,h,pad:PADB,box:cut.box,lipTop:lipTop,lipBot:lipBot,maxH:maxH,anchors:{cL,cR,lipC,chin,eyeL,eyeR,mw,fh}};
 }
 FACE.puppet=puppet;FACE.envelope=envelope;
})();
