/* ==========================================================
   st-motion.js — الموشن جرافيك + الطقس والإضاءة
   نصوص وحركة: حرف حرف / نيون / خطوط ضوئية / جسيمات / دخان / وميض /
   موجات صوت / خلفيات متحركة
   طقس وإضاءة: مطر / ثلج / سحاب / برق / ضباب / نجوم / أشعة شمس /
   إضاءة سينمائية متحركة
   كل العشوائية بمولّد بذرة ثابت → المعاينة والتصدير نفس النتيجة.
   ========================================================== */
(function(){
 const ID="motion";
 const DEF={w:1080,h:1080,kind:"type",
  text:"اكتب النص هنا",sub:"سطر تحت",count:120,speed:1,size:.5,
  c1:"#6c8cff",c2:"#ff7ab6",bg:"#0b1020",fg:"#eef1ff",
  wind:.25,intensity:.7,angle:-.35,dur:5,glow:1,items:[],sel:0};

 function rnd(seed){let s=seed>>>0;return()=>{s=(s*1664525+1013904223)>>>0;return s/4294967296}}
 function rr(x,a,b,w,h,r){r=Math.max(0,Math.min(r,Math.min(w,h)/2));
  x.beginPath();x.moveTo(a+r,b);x.arcTo(a+w,b,a+w,b+h,r);x.arcTo(a+w,b+h,a,b+h,r);x.arcTo(a,b+h,a,b,r);x.arcTo(a,b,a+w,b,r);x.closePath()}
 const TAU=Math.PI*2;

 function renderBase(cv,p,t,st){
  const x=cv.getContext("2d"),W=cv.width,H=cv.height;
  x.setTransform(1,0,0,1,0,0);x.clearRect(0,0,W,H);
  if(!p.alphaBg){x.fillStyle=p.bg;x.fillRect(0,0,W,H)}
  const R=rnd(12345+ (p.count||0)*7 + Math.round((p.size||.5)*100));
  const sp=Math.max(.05,p.speed||1), tt=t*sp, K=p.kind;
  const fs=Math.round(Math.min(W,H)*(p.size||.5)*.22);
  const font=(px,w)=>`${w||800} ${px}px Cairo,Tajawal,system-ui,sans-serif`;
  const grad=()=>{const g=x.createLinearGradient(0,0,W,H);g.addColorStop(0,p.c1);g.addColorStop(1,p.c2);return g};

  if(K==="type"||K==="neon"){
   x.textAlign="center";x.textBaseline="middle";
   const lines=String(p.text||"").split("\n");
   const chars=lines.join("").length||1;
   const shown=Math.max(0,Math.min(chars,Math.floor(tt*chars*.55)));
   let used=0;
   lines.forEach((ln,li)=>{
    const y=H/2+(li-(lines.length-1)/2)*fs*1.25;
    if(K==="neon"){
     x.save();x.font=font(fs);x.shadowColor=p.c1;x.shadowBlur=fs*(.5*(p.glow||1));
     const pulse=.85+.15*Math.sin(tt*6);
     x.globalAlpha=Math.max(0,Math.min(1,(tt)*1.5))*pulse;
     x.fillStyle=p.fg;x.fillText(ln,W/2,y);x.shadowBlur=fs*.9*(p.glow||1);x.fillText(ln,W/2,y);x.restore();
    }else{
     x.font=font(fs);x.fillStyle=grad();x.textAlign="left";
     const total=x.measureText(ln).width, x0=W/2-total/2;
     let cx=x0;
     if(/[\u0590-\u08FF\uFB1D-\uFDFF\uFE70-\uFEFF]/.test(ln)){
      // عربي: الحروف لازم تتشكّل وتتوصّل، فبنرسم السطر كله مرة واحدة (RTL) ونكشفه بقناع من اليمين للشمال
      const chs=Array.from(ln),n=chs.length,k=Math.max(0,Math.min(n,shown-used));used+=n;
      if(k>0){x.save();try{x.direction="rtl"}catch(e){}x.textAlign="right";
       const wk=k>=n?total:x.measureText(chs.slice(0,k).join("")).width,xr=x0+total;
       x.beginPath();x.rect(xr-wk-(k>=n?4:0),y-fs,wk+(k>=n?8:0),fs*2);x.clip();
       x.fillStyle=grad();x.fillText(ln,xr,y);x.restore()}
      x.textAlign="center";return}
     for(const ch of ln){
      const on=used<shown;used++;
      const cw=x.measureText(ch).width;
      if(on){const a=Math.min(1,(shown-used+1));x.globalAlpha=a;x.fillText(ch,cx,y);x.globalAlpha=1}
      cx+=cw;
     }
     x.textAlign="center";
    }
   });
   if(p.sub){x.globalAlpha=.75;x.font=font(Math.round(fs*.32),600);x.fillStyle=p.fg;
    x.fillText(p.sub,W/2,H/2+(lines.length*fs*.62)+fs*.5);x.globalAlpha=1}
   if(K==="neon"&&p.glow){ // كشاف ضوئي متحرك
    const sx=(tt*.35%1)*W;
    const g2=x.createLinearGradient(sx-140,0,sx+140,0);
    g2.addColorStop(0,"#ffffff00");g2.addColorStop(.5,p.c2+"55");g2.addColorStop(1,"#ffffff00");
    x.fillStyle=g2;x.fillRect(0,0,W,H);
   }
   return;
  }

  if(K==="streaks"){
   const n=Math.max(3,Math.round(p.count*.25));
   for(let i=0;i<n;i++){
    const r1=R(),r2=R(),r3=R(),r4=R();
    const y=(r1*1.2-.1)*H + Math.sin(tt*2+r2*6)*H*.05;
    const len=W*(.25+r3*.6), spd=.25+r4*.5;
    const xpos=((tt*spd+r2)%1.4-.2)*W;
    const g=x.createLinearGradient(xpos-len,y,xpos,y);
    g.addColorStop(0,p.c1+"00");g.addColorStop(.7,p.c2+"cc");g.addColorStop(1,"#ffffff");
    x.strokeStyle=g;x.lineWidth=Math.max(1.5,H*.003*(.5+r3));x.lineCap="round";
    x.beginPath();x.moveTo(xpos-len,y);x.lineTo(xpos,y);x.stroke();
   }
   return;
  }

  if(K==="particles"){
   const n=Math.max(10,Math.round(p.count*1.6));
   for(let i=0;i<n;i++){
    const r1=R(),r2=R(),r3=R(),r4=R();
    const spd=(.06+r3*.22)*sp;
    const yy=H-( (r2*H + tt*H*spd) % (H*1.1) );
    const xx=(r1*W + Math.sin(tt*1.3+r4*TAU)*W*.04 + tt*W*(p.wind||0)*.06) % W;
    const rad=Math.max(1,(H*.002+r4*H*.006)*(1+(p.intensity||.7)));
    const g=x.createRadialGradient(xx,yy,0,xx,yy,rad*4);
    g.addColorStop(0,p.c2);g.addColorStop(1,p.c2+"00");
    x.fillStyle=g;x.beginPath();x.arc(xx,yy,rad*4,0,TAU);x.fill();
   }
   return;
  }

  if(K==="smoke"){
   const n=Math.max(8,Math.round(p.count*.35));
   x.globalCompositeOperation="lighter";
   for(let i=0;i<n;i++){
    const r1=R(),r2=R(),r3=R(),r4=R();
    const life=((tt*.12*(.5+r3)+r4)%1);
    const xx=r1*W + Math.sin(tt*.6+r2*6)*W*.12;
    const yy=H*.95-life*H*.95;
    const rad=H*(.05+r3*.14)*(.4+life*1.6);
    const a=(1-life)*.22*(p.intensity||.7);
    const g=x.createRadialGradient(xx,yy,0,xx,yy,rad);
    g.addColorStop(0,i%2?p.c1+Math.round(a*255).toString(16).padStart(2,"0"):p.c2+Math.round(a*255).toString(16).padStart(2,"0"));
    g.addColorStop(1,"#00000000");
    x.fillStyle=g;x.beginPath();x.arc(xx,yy,rad,0,TAU);x.fill();
   }
   x.globalCompositeOperation="source-over";
   return;
  }

  if(K==="flicker"){
   const base=String(p.text||"");
   const fl=.55+.45*Math.abs(Math.sin(tt*13)*Math.sin(tt*3.7+1));
   x.textAlign="center";x.textBaseline="middle";x.font=font(fs);
   x.save();x.globalAlpha=fl;x.shadowColor=p.c1;x.shadowBlur=fs*.6*(p.glow||1);
   x.fillStyle=p.fg;x.fillText(base,W/2,H/2);x.restore();
   const g=x.createLinearGradient(0,0,W,H);g.addColorStop(0,p.c1+"22");g.addColorStop(1,p.c2+"22");
   x.fillStyle=g;x.fillRect(0,0,W,H);
   return;
  }

  if(K==="waves"){
   const n=3+Math.round(p.count*.02);
   for(let b=0;b<n;b++){
    const amp=H*(.04+.05*b)*(p.intensity||.7);
    const yb=H/2+(b-(n-1)/2)*H*.12;
    x.beginPath();
    for(let i=0;i<=120;i++){
     const u=i/120, xx=u*W;
     const yy=yb+Math.sin(u*TAU*(1.5+b*.6)+tt*(2+b*.4))*amp*Math.sin(u*Math.PI);
     i?x.lineTo(xx,yy):x.moveTo(xx,yy);
    }
    x.strokeStyle=b%2?p.c1:p.c2;x.lineWidth=Math.max(2,H*.005);x.globalAlpha=.8;x.stroke();x.globalAlpha=1;
   }
   return;
  }

  if(K==="bgflow"){
   for(let i=0;i<5;i++){
    const r1=R(),r2=R();
    const xx=W*(.2+.6*((r1+tt*.06*(.4+r2))%1));
    const yy=H*(.2+.6*((r2+tt*.04*(.6+r1))%1));
    const rad=Math.max(W,H)*(.35+r1*.4);
    const g=x.createRadialGradient(xx,yy,0,xx,yy,rad);
    g.addColorStop(0,i%2?p.c1+"66":p.c2+"66");g.addColorStop(1,"#00000000");
    x.fillStyle=g;x.beginPath();x.arc(xx,yy,rad,0,TAU);x.fill();
   }
   return;
  }

  /* ---------- الطقس ---------- */
  if(K==="rain"||K==="snow"){
   const n=Math.max(20,Math.round(p.count*2.2));
   for(let i=0;i<n;i++){
    const r1=R(),r2=R(),r3=R();
    const spd=(K==="rain"?.9:.18)*(.5+r3)*(p.speed||1);
    const yy=((r2*H + tt*H*spd)%(H*1.1));
    const xx=(r1*W + tt*W*(p.wind||0)*.5 + Math.sin(tt*1.2+r3*TAU)*W*.03*(K==="snow"?3:1))%W;
    if(K==="rain"){
     x.strokeStyle=p.c1+"aa";x.lineWidth=Math.max(1,H*.0022);
     x.beginPath();x.moveTo(xx,yy);x.lineTo(xx-W*.012*(p.wind||.2)*4,yy+H*.05);x.stroke();
    }else{
     x.fillStyle=(i%3?p.fg:p.c2)+"dd";
     x.beginPath();x.arc(xx,yy,Math.max(1,H*.0025*(1+r3)),0,TAU);x.fill();
    }
   }
   return;
  }

  if(K==="clouds"){
   const n=Math.max(4,Math.round(p.count*.08));
   for(let i=0;i<n;i++){
    const r1=R(),r2=R(),r3=R();
    const yy=H*(.15+r2*.6);
    const xx=((r1+tt*.02*(.4+r3))%1.3-.15)*W;
    const rad=H*(.12+r3*.18);
    const g=x.createRadialGradient(xx,yy,0,xx,yy,rad);
    g.addColorStop(0,p.fg+"33");g.addColorStop(1,p.fg+"00");
    x.fillStyle=g;x.beginPath();x.arc(xx,yy,rad,0,TAU);x.fill();
   }
   return;
  }

  if(K==="lightning"){
   if(!p.alphaBg){const amb=x.createLinearGradient(0,0,0,H);
   amb.addColorStop(0,p.c1+"2e");amb.addColorStop(1,p.bg);
   x.fillStyle=amb;x.fillRect(0,0,W,H)}
   const phase=(tt*.55)%1;
   const flash=phase<.08?Math.pow(1-phase/.08,2):0;
   x.fillStyle=p.fg;x.globalAlpha=flash*.85;x.fillRect(0,0,W,H);x.globalAlpha=1;
   if(phase<.14){
    x.strokeStyle=p.c2;x.lineWidth=Math.max(2,H*.004);x.shadowColor=p.c2;x.shadowBlur=H*.03;
    let px=W*(.3+R()*.4),py=0;x.beginPath();x.moveTo(px,py);
    const R2=rnd(Math.floor(tt*.55)*977+3);
    for(let i=0;i<12;i++){px+=(R2()-.5)*W*.09;py+=H/12;x.lineTo(px,py)}
    x.stroke();x.shadowBlur=0;
   }
   return;
  }

  if(K==="fog"){
   for(let i=0;i<6;i++){
    const r1=R(),r2=R();
    const yy=H*(.25+i*.12)+Math.sin(tt*.5+i)*H*.02;
    const g=x.createLinearGradient(0,yy-H*.06,0,yy+H*.06);
    g.addColorStop(0,p.fg+"00");g.addColorStop(.5,p.fg+Math.round(40*(p.intensity||.7)).toString(16).padStart(2,"0"));g.addColorStop(1,p.fg+"00");
    x.fillStyle=g;x.fillRect(0,yy-H*.06,W,H*.12);
   }
   return;
  }

  if(K==="stars"){
   const n=Math.max(30,Math.round(p.count*2));
   for(let i=0;i<n;i++){
    const r1=R(),r2=R(),r3=R();
    const xx=r1*W,yy=r2*H;
    const tw=.5+.5*Math.sin(tt*(1+r3*3)+r3*TAU);
    const rad=Math.max(.8,H*.0018*(.6+r3));
    x.fillStyle=p.fg;x.globalAlpha=.25+tw*.75*(p.intensity||.7);
    x.beginPath();x.arc(xx,yy,rad,0,TAU);x.fill();
   }
   x.globalAlpha=1;
   return;
  }

  if(K==="sunrays"){
   const cx=W/2, cy=H*.28;
   const g=x.createRadialGradient(cx,cy,0,cx,cy,Math.max(W,H)*.9);
   g.addColorStop(0,p.c2+"cc");g.addColorStop(.35,p.c1+"44");g.addColorStop(1,"#00000000");
   x.fillStyle=g;x.fillRect(0,0,W,H);
   x.save();x.translate(cx,cy);x.rotate(tt*.15);
   const rays=14;
   for(let i=0;i<rays;i++){
    x.rotate(TAU/rays);
    const g2=x.createLinearGradient(0,0,0,Math.max(W,H));
    g2.addColorStop(0,p.fg+"55");g2.addColorStop(1,"#00000000");
    x.fillStyle=g2;x.beginPath();x.moveTo(0,0);x.lineTo(-W*.035,Math.max(W,H));x.lineTo(W*.035,Math.max(W,H));x.closePath();x.fill();
   }
   x.restore();
   return;
  }

  if(K==="cinelight"){
   const ang=(p.angle||0)+Math.sin(tt*.8)*.18;
   x.save();x.translate(W/2,H/2);x.rotate(ang);
   const w=Math.max(W,H)*1.6;
   const g=x.createLinearGradient(-w/2,0,w/2,0);
   g.addColorStop(0,"#00000000");g.addColorStop(.42,p.c1+"00");g.addColorStop(.5,p.fg+Math.round(120*(p.intensity||.7)).toString(16).padStart(2,"0"));g.addColorStop(.58,p.c2+"00");g.addColorStop(1,"#00000000");
   x.fillStyle=g;x.fillRect(-w/2,-H,w,H*2);x.restore();
   const g3=x.createRadialGradient(W/2,H/2,Math.min(W,H)*.25,W/2,H/2,Math.max(W,H)*.75);
   g3.addColorStop(0,"#00000000");g3.addColorStop(1,"#000000aa");
   x.fillStyle=g3;x.fillRect(0,0,W,H);
   return;
  }

  // fallback
  x.fillStyle=p.fg;x.textAlign="center";x.textBaseline="middle";x.font=font(fs);
  x.fillText("نوع غير معروف",W/2,H/2);
 }


 function newItem(t){return{id:"i"+Math.random().toString(36).slice(2,7),t:t,text:t==="text"?"نص جديد":"",x:.5,y:.5,sc:1,rot:0,op:1,size:t==="text"?.12:.6,kind:t==="text"?"type":"none",col:null,src:null}}

 /* ---- تراكم مؤثرات فوق بعض: كل مؤثر بيترسم فوق نتيجة اللي قبله،
        وليه وضع دمج وشفافية، والترتيب هو ترتيب التطبيق ---- */
 const _FXP=[];
 function fxPool(i,W,H){
  let c=_FXP[i];
  if(!c){c=document.createElement("canvas");_FXP[i]=c}
  if(c.width!==W||c.height!==H){c.width=W;c.height=H}
  const g=c.getContext("2d");g.setTransform(1,0,0,1,0,0);g.globalAlpha=1;g.globalCompositeOperation="source-over";g.filter="none";g.clearRect(0,0,W,H);
  return c;
 }
 function fxApplyLayer(g,f,src,W,H,t,free){
  const k=f.type||f.kind||"none";
  const A=f.op==null?1:f.op;
  g.globalAlpha=A;
  g.globalCompositeOperation=f.blend||"source-over";
  const col=f.col||f.c1||"#6c8cff";
  if(k==="none"){g.drawImage(src,0,0);return}
  if(k==="glow"||k==="neon"){
   const b=Math.min(W,H)*(f.amount||.04);
   g.shadowColor=col;g.shadowBlur=b*2;g.shadowOffsetX=0;g.shadowOffsetY=0;
   g.drawImage(src,0,0);g.drawImage(src,0,0);
   g.shadowBlur=0;g.drawImage(src,0,0);return;
  }
  if(k==="blur"){try{g.filter="blur("+Math.round(Math.min(W,H)*(f.amount||.012))+"px)"}catch(e){}g.drawImage(src,0,0);g.filter="none";return}
  if(k==="mask"){
   g.drawImage(src,0,0);
   g.globalCompositeOperation="destination-in";
   g.beginPath();g.arc(W/2,H/2,Math.min(W,H)*(f.amount||.45),0,Math.PI*2);g.fillStyle="#fff";g.fill();
   g.globalCompositeOperation="source-over";return;
  }
  if(k==="fade"){
   g.drawImage(src,0,0);
   g.globalCompositeOperation="destination-in";
   const lg=g.createLinearGradient(0,H,0,0);
   lg.addColorStop(0,"#fff");lg.addColorStop(1,"rgba(255,255,255,"+(1-Math.min(1,f.amount==null?.6:f.amount))+")");
   g.fillStyle=lg;g.fillRect(0,0,W,H);
   g.globalCompositeOperation="source-over";return;
  }
  if(k==="fog"||k==="smoke"||k==="rain"||k==="snow"||k==="particles"||k==="stars"){
   if(free){g.globalCompositeOperation="source-over"}
   else{g.drawImage(src,0,0);g.globalCompositeOperation="source-atop"}
   const R=rnd(7777+Math.round((f.amount||.5)*100));
   const n=Math.round(60+(f.amount||.5)*160);
   for(let i=0;i<n;i++){
    const px=R()*W,py=((R()*H)+t*((k==="rain"||k==="snow")?H*.35:H*.05))%H;
    const r=Math.max(1,Math.min(W,H)*(k==="rain"?.0025:(.004+R()*.01)));
    g.fillStyle=col;g.globalAlpha=A*(.25+R()*.5);
    g.beginPath();g.arc(px,py,r,0,Math.PI*2);g.fill();
   }
   g.globalAlpha=1;g.globalCompositeOperation="source-over";return;
  }
  if(k==="cinelight"||k==="sunrays"){
   if(free){g.globalCompositeOperation="source-over"}
   else{g.drawImage(src,0,0);g.globalCompositeOperation="source-atop"}
   const ang=(f.angle||-.35)+Math.sin(t*.8)*.18;
   g.save();g.translate(W/2,H/2);g.rotate(ang);
   const w=Math.max(W,H)*1.6;
   const lg=g.createLinearGradient(-w/2,0,w/2,0);
   lg.addColorStop(0,"#00000000");lg.addColorStop(.5,col);lg.addColorStop(1,"#00000000");
   g.fillStyle=lg;g.fillRect(-w/2,-H,w,H*2);g.restore();
   g.globalAlpha=1;g.globalCompositeOperation="source-over";return;
  }
  g.drawImage(src,0,0);
 }
 function drawItemFx(x,it,W,H,t,defer){
  const all=it.fx||[];
  const under=all.filter(f=>f.layer==="under");
  const over=all.filter(f=>!f.layer||f.layer==="over");
  const top=all.filter(f=>f.layer==="top");
  const base=fxPool(0,W,H);const b=base.getContext("2d");
  itemBase(b,it,W,H);
  const run=(list,src,slot0)=>{
   let cur=src,slot=slot0;
   for(const f of list){
    const dst=fxPool(slot,W,H);const g=dst.getContext("2d");
    fxApplyLayer(g,f,cur,W,H,t||0);
    cur=dst;slot=slot===1?2:1;
   }
   return cur;
  };
  let cur=base;
  if(under.length){
   /* الطبقة السفلية: المؤثر بيتملى لوحده (من غير ما يتقص على شكل العنصر)،
      وبعدها العنصر بيترسم فوقه => المؤثر باين ورا العنصر وحواليه */
   const eff=fxPool(3,W,H);const g=eff.getContext("2d");
   for(const f of under){try{fxApplyLayer(g,f,base,W,H,t||0,true)}catch(e){}}
   const mix=fxPool(4,W,H);const m=mix.getContext("2d");
   m.drawImage(eff,0,0);m.drawImage(base,0,0);
   cur=mix;
  }
  x.save();x.globalAlpha=1;x.drawImage(cur,0,0);x.restore();
  let withOver=cur;
  if(over.length){
   withOver=run(over,cur,1);
   x.save();x.globalAlpha=1;x.drawImage(withOver,0,0);x.restore();
  }
  if(top.length&&defer){window.__dbg=(window.__dbg||0)+top.length;
   for(const f of top){
    const c=document.createElement("canvas");c.width=W;c.height=H;
    const g=c.getContext("2d");
    fxApplyLayer(g,f,withOver,W,H,t||0);
    defer.push(c);
   }
  }
 }

 function itemBase(x,it,W,H){
   const src=it.t==="vid"?it.vid:it.img;
   if(it.t!=="text"&&!src)return;
   const p=it._p||{};
   x.save();
   x.globalAlpha=(it.op==null?1:it.op);
   x.translate((it.x==null?.5:it.x)*W,(it.y==null?.5:it.y)*H);
   x.rotate((it.rot||0)*Math.PI/180);
   x.scale(it.sc||1,it.sc||1);
   const k=it.kind||"none";
   if(it.t==="text"){
    const fs=Math.round(Math.min(W,H)*(it.size||.12));
    x.font="800 "+fs+"px Cairo,Tajawal,system-ui,sans-serif";
    x.textAlign="center";x.textBaseline="middle";
    const col=it.col||p.fg||"#fff";
    if(k==="neon"||k==="glow"){
     x.shadowColor=it.col||p.c1||"#6c8cff";x.shadowBlur=fs*(k==="neon"?.6:.35);
     x.fillStyle=col;x.fillText(it.text||"",0,0);
     x.shadowBlur=0;x.fillStyle="#fff";x.fillText(it.text||"",0,0);
    }else{
     if(k==="blur"){try{x.filter="blur("+Math.round(fs*.06)+"px)"}catch(e){}}
     x.fillStyle=col;x.fillText(it.text||"",0,0);
    }
   }else{
    const sw=src.videoWidth||src.naturalWidth||src.width||1;
    const sh=src.videoHeight||src.naturalHeight||src.height||1;
    const w=Math.min(W,H)*(it.size||.6),h=w*sh/sw;
    if(k==="mask"){x.beginPath();x.arc(0,0,Math.min(w,h)*.5,0,Math.PI*2);x.clip()}
    if(k==="blur"){try{x.filter="blur("+Math.round(Math.min(W,H)*.012)+"px)"}catch(e){}}
    if(k==="glow"||k==="neon"){x.shadowColor=it.col||p.c1||"#6c8cff";x.shadowBlur=Math.min(W,H)*.05}
    try{x.drawImage(src,-w/2,-h/2,w,h)}catch(e){}
   }
   x.restore();
 }
 function itemDraw(x,p,t,W,H){
  const arr=(p&&p.items)||[];
  const defer=[];
  for(const it of arr){try{it._p=p;drawItemFx(x,it,W,H,t,defer)}catch(e){}}
  for(const c of defer){try{x.save();x.globalAlpha=1;x.drawImage(c,0,0);x.restore()}catch(e){}}
 }
 function render(cv,p,t,st){
  renderBase(cv,p,t,st);
  try{itemDraw(cv.getContext("2d"),p,t,cv.width,cv.height)}catch(e){}
 }

 const FXLIST=[["none","بدون"],["glow","توهج"],["neon","نيون"],["mask","قناع دائري"],["blur","بلور"],["fade","تلاشي"],
  ["fog","ضباب"],["smoke","دخان"],["rain","مطر"],["snow","ثلج"],["particles","جسيمات"],["stars","نجوم"],
  ["cinelight","إضاءة سينمائية"],["sunrays","أشعة شمس"],["lightning","برق"],["waves","موجات"],["flicker","وميض"],["streaks","خطوط ضوئية"]];

 /* ---- مقابض اللمس على المعاينة: سحب/تكبير/تدوير للعنصر المحدد ---- */
 function overlay(pv,cv,ctx){
  try{pv.style.position="relative"}catch(e){}
  const old=pv.querySelector("#moOv");if(old)old.remove();
  const ov=document.createElement("div");ov.id="moOv";
  ov.style.cssText="position:absolute;inset:0;touch-action:none;z-index:5;cursor:grab";
  pv.appendChild(ov);
  const box=document.createElement("div");
  box.style.cssText="position:absolute;border:2px solid #ff5fa8;border-radius:6px;pointer-events:none;display:none";
  const rot=document.createElement("div");
  rot.style.cssText="position:absolute;width:14px;height:14px;border-radius:50%;background:#ff5fa8;border:2px solid #fff;pointer-events:none;display:none";
  ov.appendChild(box);ov.appendChild(rot);
  const P=()=>ctx.get();
  const selIt=()=>{const a=P().items||[];const i=Math.min(a.length-1,Math.max(0,P().sel||0));return a[i]};
  const paintBox=()=>{
   const it=selIt();
   if(!it){box.style.display="none";rot.style.display="none";return}
   const W=ov.clientWidth,H=ov.clientHeight;if(!W||!H)return;
   const sz=(it.size||.5)*Math.min(cv.width,cv.height)*(it.sc||1);
   const bw=sz*(W/cv.width),bh=sz*(H/cv.height);
   const cxp=(it.x==null?.5:it.x)*W,cyp=(it.y==null?.5:it.y)*H;
   box.style.display="block";
   box.style.left=(cxp-bw/2)+"px";box.style.top=(cyp-bh/2)+"px";
   box.style.width=bw+"px";box.style.height=bh+"px";
   box.style.transform="rotate("+(it.rot||0)+"deg)";
   rot.style.display="block";
   rot.style.left=(cxp-7)+"px";rot.style.top=(cyp-bh/2-24)+"px";
  };
  const pt=e=>{const r=ov.getBoundingClientRect();return {x:(e.clientX-r.left)/r.width,y:(e.clientY-r.top)/r.height}};
  const hit=p=>{const a=P().items||[];
   for(let i=a.length-1;i>=0;i--){const it=a[i];const sz=(it.size||.5)*(it.sc||1)*.6;
    if(Math.abs((it.x==null?.5:it.x)-p.x)<sz&&Math.abs((it.y==null?.5:it.y)-p.y)<sz)return i}
   return Math.min(a.length-1,Math.max(0,P().sel||0))};
  const two={};
  let drag=null;
  ov.addEventListener("pointerdown",e=>{
   e.preventDefault();try{ov.setPointerCapture(e.pointerId)}catch(_){}
   two[e.pointerId]=pt(e);
   const n=Object.keys(two).length;
   if(n===1){
    const p=pt(e);const i=hit(p);
    if(i!==(P().sel||0))ctx.set({sel:i},true);
    const it=(P().items||[])[i]||{};
    drag={i,px:p.x,py:p.y,x0:it.x==null?.5:it.x,y0:it.y==null?.5:it.y};
    paintBox();
   }else if(n===2){
    const ks=Object.keys(two);const a=two[ks[0]],b=two[ks[1]];
    const it=selIt()||{};
    drag={i:P().sel||0,pinch:Math.hypot(a.x-b.x,a.y-b.y),ang:Math.atan2(b.y-a.y,b.x-a.x),sc0:it.sc||1,rot0:it.rot||0};
   }
  });
  ov.addEventListener("pointermove",e=>{
   if(!drag)return;
   const p=pt(e);
   if(two[e.pointerId])two[e.pointerId]=p;
   const a=(P().items||[]).slice();const it=a[drag.i];if(!it)return;
   a[drag.i]=Object.assign({},it);
   if(drag.pinch!=null&&Object.keys(two).length===2){
    const ks=Object.keys(two);const A=two[ks[0]],B=two[ks[1]];
    const d=Math.hypot(A.x-B.x,A.y-B.y);
    const ang=Math.atan2(B.y-A.y,B.x-A.x);
    a[drag.i].sc=Math.max(.1,Math.min(4,(drag.sc0||1)*(d/Math.max(.001,drag.pinch))));
    a[drag.i].rot=(drag.rot0||0)+(ang-drag.ang)*180/Math.PI;
   }else{
    a[drag.i].x=Math.max(-.2,Math.min(1.2,drag.x0+(p.x-drag.px)));
    a[drag.i].y=Math.max(-.2,Math.min(1.2,drag.y0+(p.y-drag.py)));
   }
   ctx.set({items:a});paintBox();
  });
  const end=e=>{delete two[e.pointerId];if(!Object.keys(two).length){drag=null;paintBox()}};
  ov.addEventListener("pointerup",end);
  ov.addEventListener("pointercancel",end);
  try{new ResizeObserver(()=>paintBox()).observe(ov)}catch(e){}
  setTimeout(paintBox,60);setTimeout(paintBox,320);
 }

 function ui(h,ctx){
  const p=ctx.get();
  const rng=(k,lbl,mn,mx,st)=>`<label class="ds-lab">${lbl}<span class="ds-slv" data-v="${k}">${p[k]}</span></label>
   <input type="range" data-k="${k}" min="${mn}" max="${mx}" step="${st}" value="${p[k]}">`;
  const groups=[["نصوص وحركة",[["type","حرف حرف"],["neon","نيون"],["streaks","خطوط ضوئية"],["particles","جسيمات"],["smoke","دخان"],["flicker","وميض"],["waves","موجات"],["bgflow","خلفية متحركة"]]],
   ["طقس",[["rain","مطر"],["snow","ثلج"],["clouds","سحاب"],["lightning","برق"],["fog","ضباب"],["stars","نجوم"]]],
   ["إضاءة",[["sunrays","أشعة شمس"],["cinelight","إضاءة سينمائية"]]]];
  const items=(p.items||[]);
  const selIdx=Math.min(items.length-1,Math.max(0,p.sel||0));
  const sel=items[selIdx];
  const elBlock=`
   <label class="ds-lab">عناصر الأداة (نص/صورة/فيديو) — المؤثر بيتطبق على المحدد</label>
   <div class="ds-acts">
     <button class="ds-btn" id="moAddT">+ نص</button>
     <button class="ds-btn" id="moAddI">+ صورة</button>
     <button class="ds-btn" id="moAddV">+ فيديو</button>
     ${items.length?'<button class="ds-btn gh" id="moDel">حذف المحدد</button>':''}
   </div>
   ${items.length?`<div class="ds-seg" id="moList">${items.map((it,i)=>`<button data-i="${i}" class="${i===selIdx?"on":""}">${it.t==="text"?"نص":it.t==="vid"?"فيديو":"صورة"} ${i+1}</button>`).join("")}</div>`:""}
   ${sel?`${sel.t==="text"?`<label class="ds-lab">نص العنصر</label><input class="ds-in" id="moIT" value="${String(sel.text||"").replace(/"/g,"&quot;")}">`:""}
     <label class="ds-lab">مؤثرات العنصر — بالترتيب، كل واحد فوق اللي قبله</label>
     <div id="moFxList">${(sel.fx||[]).map((f,i)=>`
       <div class="ds-row" style="gap:4px;margin-bottom:4px;align-items:center">
         <select class="ds-in" data-fk="${i}" style="flex:2">${FXLIST.map(([v,l])=>`<option value="${v}" ${f.type===v?"selected":""}>${l}</option>`).join("")}</select>
         <select class="ds-in" data-fl="${i}" style="flex:1.4">${[["over","فوق العنصر"],["under","تحت العنصر"],["top","فوق كل العناصر"]].map(([v,l])=>`<option value="${v}" ${(f.layer||"over")===v?"selected":""}>${l}</option>`).join("")}</select>
         <select class="ds-in" data-fb="${i}" style="flex:1.3">${[["source-over","عادي"],["screen","إضاءة"],["lighten","تفتيح"],["multiply","تعتيم"],["overlay","تراكب"],["soft-light","ناعم"]].map(([v,l])=>`<option value="${v}" ${(f.blend||"source-over")===v?"selected":""}>${l}</option>`).join("")}</select>
         <input type="range" data-fo="${i}" min="0" max="1" step="0.05" value="${f.op==null?1:f.op}" style="flex:1.6">
         <button class="ds-btn" data-fu="${i}" title="فوق">▲</button>
         <button class="ds-btn" data-fd="${i}" title="تحت">▼</button>
         <button class="ds-btn gh" data-fxr="${i}" title="حذف">×</button>
       </div>`).join("")}</div>
     <div class="ds-acts"><button class="ds-btn" id="moFxAdd">+ مؤثر فوق العنصر ده</button></div>
     <label class="ds-lab">حجم العنصر<span class="ds-slv" id="moISv">${sel.size||.5}</span></label>
     <input type="range" id="moIS" min="0.05" max="1.2" step="0.01" value="${sel.size||.5}">
     <label class="ds-lab">مكان أفقي<span class="ds-slv" id="moIXv">${Math.round((sel.x??.5)*100)}%</span></label>
     <input type="range" id="moIX" min="0" max="1" step="0.01" value="${sel.x??.5}">
     <label class="ds-lab">مكان رأسي<span class="ds-slv" id="moIYv">${Math.round((sel.y??.5)*100)}%</span></label>
     <input type="range" id="moIY" min="0" max="1" step="0.01" value="${sel.y??.5}">
     <label class="ds-lab">شفافية<span class="ds-slv" id="moIOv">${Math.round((sel.op??1)*100)}%</span></label>
     <input type="range" id="moIO" min="0" max="1" step="0.05" value="${sel.op??1}">
   `:""}
   <input type="file" id="moFile" accept="image/*,video/*" style="display:none">
  `;
  h.innerHTML=elBlock+groups.map(([g,items])=>`<label class="ds-lab">${g}</label>
   <div class="ds-seg" data-g="${g}">${items.map(([v,l])=>`<button data-v="${v}" class="${p.kind===v?"on":""}">${l}</button>`).join("")}</div>`).join("")+`
   <label class="ds-lab">النص</label><input class="ds-in" id="moT" value="${String(p.text).replace(/"/g,"&quot;")}">
   <label class="ds-lab">سطر تحت</label><input class="ds-in" id="moS" value="${String(p.sub).replace(/"/g,"&quot;")}">
   ${rng("count","عدد العناصر",10,600,10)}
   ${rng("speed","السرعة",.1,3,.05)}
   ${rng("size","حجم النص",.2,1,.02)}
   ${rng("intensity","القوة",.1,1.5,.05)}
   ${rng("wind","اتجاه الريح",-1,1,.05)}
   ${rng("glow","التوهج",0,2,.05)}
   <div class="ds-row" style="margin-top:8px">
     <div><label class="ds-lab">لون 1</label><input type="color" data-c="c1" value="${p.c1}"></div>
     <div><label class="ds-lab">لون 2</label><input type="color" data-c="c2" value="${p.c2}"></div>
     <div><label class="ds-lab">الخلفية</label><input type="color" data-c="bg" value="${p.bg}"></div>
     <div><label class="ds-lab">لون النص</label><input type="color" data-c="fg" value="${p.fg}"></div>
   </div>
   <div class="ds-acts"><button class="ds-btn" id="moAB">الخلفية: ${p.alphaBg?"شفافة (تراكب فوق مشهد)":"ملوّنة"}</button></div>
   <p class="ds-note">كل الحركة محسوبة بالكود — مفيش فيديو جاهز ولا حقوق. نفس البذرة بتدي نفس النتيجة في المعاينة والتصدير.</p>`;
  h.querySelectorAll(".ds-seg").forEach(s=>s.onclick=e=>{const b=e.target.closest("button");if(!b)return;
   h.querySelectorAll(".ds-seg button").forEach(x=>x.classList.toggle("on",x===b));ctx.set({kind:b.dataset.v},true)});
  h.querySelectorAll('input[type=range]').forEach(r=>r.oninput=()=>{const k=r.dataset.k;
   const lbl=h.querySelector(`[data-v="${k}"]`);if(lbl)lbl.textContent=r.value;ctx.set({[k]:+r.value})});
  h.querySelectorAll("input[type=color]").forEach(c=>c.oninput=()=>ctx.set({[c.dataset.c]:c.value}));
  const ab=h.querySelector("#moAB");if(ab)ab.onclick=()=>ctx.set({alphaBg:p.alphaBg?0:1},true);
  h.querySelector("#moT").oninput=e=>ctx.set({text:e.target.value});
  const setItems=(arr,si)=>{const q=ctx.get();ctx.set({items:arr,sel:si==null?(q.sel||0):si},true)};
  const addT=h.querySelector("#moAddT");if(addT)addT.onclick=()=>{const a=(ctx.get().items||[]).slice();a.push(newItem("text"));setItems(a,a.length-1)};
  const delB=h.querySelector("#moDel");if(delB)delB.onclick=()=>{const a=(ctx.get().items||[]).slice();a.splice(selIdx,1);setItems(a,0)};
  const list=h.querySelector("#moList");if(list)list.onclick=e=>{const b=e.target.closest("button");if(b)setItems((ctx.get().items||[]).slice(),+b.dataset.i)};
  const fileIn=h.querySelector("#moFile");
  const pick=(kind)=>{if(!fileIn)return;fileIn.accept=kind==="vid"?"video/*":"image/*";fileIn.value="";
   fileIn.onchange=()=>{const f=fileIn.files&&fileIn.files[0];if(!f)return;const url=URL.createObjectURL(f);
    if(kind==="vid"){const v=document.createElement("video");v.src=url;v.muted=true;v.playsInline=true;v.loop=true;
     v.onloadeddata=()=>{const a=(ctx.get().items||[]).slice();const it=newItem("vid");it.vid=v;it.src=url;a.push(it);setItems(a,a.length-1);try{v.play()}catch(e){}};}
    else{const im=new Image();im.onload=()=>{const a=(ctx.get().items||[]).slice();const it=newItem("img");it.img=im;it.src=url;a.push(it);setItems(a,a.length-1)};im.src=url;}
   };fileIn.click()};
  const addI=h.querySelector("#moAddI");if(addI)addI.onclick=()=>pick("img");
  const addV=h.querySelector("#moAddV");if(addV)addV.onclick=()=>pick("vid");
  const mut=(i,k,v)=>{const a=(ctx.get().items||[]).slice();if(!a[i])return;a[i]=Object.assign({},a[i]);a[i][k]=v;ctx.set({items:a})};
  const it2=h.querySelector("#moIT");if(it2)it2.oninput=e=>mut(selIdx,"text",e.target.value);
  const fxArr=()=>((ctx.get().items||[])[selIdx]||{}).fx||[];
  const setFx=(arr)=>{const a=(ctx.get().items||[]).slice();a[selIdx]=Object.assign({},a[selIdx]);a[selIdx].fx=arr;ctx.set({items:a},true)};
  const fxAdd=h.querySelector("#moFxAdd");if(fxAdd)fxAdd.onclick=()=>{const a=fxArr().slice();a.push({type:"glow",op:.8,blend:"screen",layer:"over"});setFx(a)};
  h.querySelectorAll("[data-fk]").forEach(el=>el.onchange=()=>{const a=fxArr().slice();a[+el.dataset.fk]=Object.assign({},a[+el.dataset.fk],{type:el.value});setFx(a)});
  h.querySelectorAll("[data-fl]").forEach(el=>el.onchange=()=>{const a=fxArr().slice();a[+el.dataset.fl]=Object.assign({},a[+el.dataset.fl],{layer:el.value});setFx(a)});
  h.querySelectorAll("[data-fb]").forEach(el=>el.onchange=()=>{const a=fxArr().slice();a[+el.dataset.fb]=Object.assign({},a[+el.dataset.fb],{blend:el.value});setFx(a)});
  h.querySelectorAll("[data-fo]").forEach(el=>el.oninput=()=>{const a=fxArr().slice();a[+el.dataset.fo]=Object.assign({},a[+el.dataset.fo],{op:+el.value});const q=(ctx.get().items||[]).slice();q[selIdx]=Object.assign({},q[selIdx]);q[selIdx].fx=a;ctx.set({items:q})});
  h.querySelectorAll("[data-fu]").forEach(el=>el.onclick=()=>{const i=+el.dataset.fu,a=fxArr().slice();if(i<=0)return;const t=a[i-1];a[i-1]=a[i];a[i]=t;setFx(a)});
  h.querySelectorAll("[data-fd]").forEach(el=>el.onclick=()=>{const i=+el.dataset.fd,a=fxArr().slice();if(i>=a.length-1)return;const t=a[i+1];a[i+1]=a[i];a[i]=t;setFx(a)});
  h.querySelectorAll("[data-fxr]").forEach(el=>el.onclick=()=>{const i=+el.dataset.fxr,a=fxArr().slice();a.splice(i,1);setFx(a)});
  {const L=h.querySelector("#moList");
   if(L){let from=-1;
    L.querySelectorAll("button").forEach(b=>{
     b.style.touchAction="none";
     b.onpointerdown=e=>{from=+b.dataset.i;try{b.setPointerCapture(e.pointerId)}catch(_){}b.style.opacity=".45"};
     b.onpointerup=e=>{
      if(from>=0){const el=document.elementFromPoint(e.clientX,e.clientY);
       const t=el&&el.closest?el.closest("#moList button"):null;
       if(t&&+t.dataset.i!==from){const a=(ctx.get().items||[]).slice();const mv=a.splice(from,1)[0];a.splice(+t.dataset.i,0,mv);ctx.set({items:a,sel:+t.dataset.i},true)}}
      from=-1};
     b.onpointercancel=()=>{from=-1};
    });}}
  const isz=h.querySelector("#moIS");if(isz)isz.oninput=e=>{mut(selIdx,"size",+e.target.value);const l=h.querySelector("#moISv");if(l)l.textContent=e.target.value};
  const ix=h.querySelector("#moIX");if(ix)ix.oninput=e=>{mut(selIdx,"x",+e.target.value);const l=h.querySelector("#moIXv");if(l)l.textContent=Math.round(e.target.value*100)+"%"};
  const iy=h.querySelector("#moIY");if(iy)iy.oninput=e=>{mut(selIdx,"y",+e.target.value);const l=h.querySelector("#moIYv");if(l)l.textContent=Math.round(e.target.value*100)+"%"};
  const io=h.querySelector("#moIO");if(io)io.oninput=e=>{mut(selIdx,"op",+e.target.value);const l=h.querySelector("#moIOv");if(l)l.textContent=Math.round(e.target.value*100)+"%"};
  h.querySelector("#moS").oninput=e=>ctx.set({sub:e.target.value});
 }

 STC.reg({id:ID,name:"موشن جرافيك وطقس وإضاءة",cat:"موشن",icon:IG("sparkle",16),
  desc:"حرف حرف، نيون، جسيمات، دخان، مطر، ثلج، برق، ضباب، نجوم، أشعة شمس وإضاءة سينمائية",
  help:"اختار النوع، اكتب النص، واضبط السرعة والقوة والألوان. المعاينة حقيقية والحركة بتتكرر بنفس الشكل في التصدير.",
  defaults:()=>Object.assign({},DEF),
  size:p=>({w:p.w,h:p.h}),
  render,ui,overlay,destroy(){}
 });
})();
