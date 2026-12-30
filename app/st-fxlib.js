/* ==========================================================
   st-fxlib.js — مكتبة مؤثرات واحدة مشتركة
   كل أنواع الموشن والطقس والإضاءة في كتالوج واحد: النوع، الاسم،
   البارامترات الافتراضية، ووضع الدمج والطبقة والشفافية.
   بتستهلكها أداة الموشن وأي أداة تانية وكليب المؤثر على التايم لاين،
   فمفيش نسختين من نفس المؤثر في المشروع.
   ========================================================== */
(function(){
 if(window.STFX)return;
 const LIST=[["none","بدون"],["glow","توهج"],["neon","نيون"],["mask","قناع دائري"],["blur","بلور"],["fade","تلاشي"],
  ["fog","ضباب"],["smoke","دخان"],["rain","مطر"],["snow","ثلج"],["particles","جسيمات"],["stars","نجوم"],
  ["cinelight","إضاءة سينمائية"],["sunrays","أشعة شمس"],["lightning","برق"],["waves","موجات"],["flicker","وميض"],["streaks","خطوط ضوئية"]];
 const GROUPS=[["نصوص وحركة",["type","neon","streaks","particles","smoke","flicker","waves","bgflow"]],
  ["طقس",["rain","snow","clouds","lightning","fog","stars"]],
  ["إضاءة",["sunrays","cinelight"]]];
 const BLENDS=[["source-over","عادي"],["screen","إضاءة"],["lighten","تفتيح"],["multiply","تعتيم"],["overlay","تراكب"],["soft-light","ناعم"]];
 const LAYERS=[["over","فوق العنصر"],["under","تحت العنصر"],["top","فوق كل العناصر"]];
 const DEFAULTS={glow:{op:.8,blend:"screen",col:"#6c8cff"},neon:{op:.9,blend:"screen",col:"#7cf0ff"},
  fog:{op:.6,blend:"source-over",col:"#88bbff"},rain:{op:.7,blend:"source-over",col:"#9fd0ff"},
  snow:{op:.8,blend:"source-over",col:"#ffffff"},cinelight:{op:.6,blend:"screen",col:"#ffd08a"},
  sunrays:{op:.5,blend:"screen",col:"#ffd27a"},fade:{op:1,blend:"source-over"}};
 function rnd(seed){let s=seed>>>0||1;return function(){s=(s*1664525+1013904223)>>>0;return s/4294967296}}
 function norm(f){f=f||{};const d=DEFAULTS[f.type]||{};
  return Object.assign({type:f.type||f.kind||"none",op:f.op==null?1:f.op,blend:f.blend||"source-over",layer:f.layer||"over"},d,f)}
 function apply(g,f,src,W,H,t,free){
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
 /* تراكم المؤثرات فوق بعض: under → العنصر → over → top (بعد كل العناصر) */
 function stackItem(x,it,W,H,t,defer,drawBase){
  const all=(it.fx||[]).map(norm);
  const under=all.filter(f=>f.layer==="under"),over=all.filter(f=>f.layer==="over"),top=all.filter(f=>f.layer==="top");
  const base=document.createElement("canvas");base.width=W;base.height=H;
  drawBase(base.getContext("2d"),it,W,H);
  let cur=base;
  if(under.length){
   const eff=document.createElement("canvas");eff.width=W;eff.height=H;const g=eff.getContext("2d");
   for(const f of under){try{apply(g,f,base,W,H,t||0,true)}catch(e){}}
   const mix=document.createElement("canvas");mix.width=W;mix.height=H;const m=mix.getContext("2d");
   m.drawImage(eff,0,0);m.drawImage(base,0,0);cur=mix;
  }
  x.save();x.globalAlpha=1;x.drawImage(cur,0,0);x.restore();
  let withOver=cur;
  if(over.length){
   withOver=cur;
   for(const f of over){
    const d=document.createElement("canvas");d.width=W;d.height=H;const g=d.getContext("2d");
    apply(g,f,withOver,W,H,t||0,false);withOver=d;
   }
   x.save();x.globalAlpha=1;x.drawImage(withOver,0,0);x.restore();
  }
  if(top.length&&defer){
   for(const f of top){
    const c=document.createElement("canvas");c.width=W;c.height=H;const g=c.getContext("2d");
    apply(g,f,withOver,W,H,t||0,false);defer.push(c);
   }
  }
 }
 window.STFX={LIST,GROUPS,BLENDS,LAYERS,DEFAULTS,norm,apply,stackItem,rnd,version:1};
})();
