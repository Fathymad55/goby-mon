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
  wind:.25,intensity:.7,angle:-.35,dur:5,glow:1};

 function rnd(seed){let s=seed>>>0;return()=>{s=(s*1664525+1013904223)>>>0;return s/4294967296}}
 function rr(x,a,b,w,h,r){r=Math.max(0,Math.min(r,Math.min(w,h)/2));
  x.beginPath();x.moveTo(a+r,b);x.arcTo(a+w,b,a+w,b+h,r);x.arcTo(a+w,b+h,a,b+h,r);x.arcTo(a,b+h,a,b,r);x.arcTo(a,b,a+w,b,r);x.closePath()}
 const TAU=Math.PI*2;

 function render(cv,p,t,st){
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

 function ui(h,ctx){
  const p=ctx.get();
  const rng=(k,lbl,mn,mx,st)=>`<label class="ds-lab">${lbl}<span class="ds-slv" data-v="${k}">${p[k]}</span></label>
   <input type="range" data-k="${k}" min="${mn}" max="${mx}" step="${st}" value="${p[k]}">`;
  const groups=[["نصوص وحركة",[["type","حرف حرف"],["neon","نيون"],["streaks","خطوط ضوئية"],["particles","جسيمات"],["smoke","دخان"],["flicker","وميض"],["waves","موجات"],["bgflow","خلفية متحركة"]]],
   ["طقس",[["rain","مطر"],["snow","ثلج"],["clouds","سحاب"],["lightning","برق"],["fog","ضباب"],["stars","نجوم"]]],
   ["إضاءة",[["sunrays","أشعة شمس"],["cinelight","إضاءة سينمائية"]]]];
  h.innerHTML=groups.map(([g,items])=>`<label class="ds-lab">${g}</label>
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
  h.querySelector("#moS").oninput=e=>ctx.set({sub:e.target.value});
 }

 STC.reg({id:ID,name:"موشن جرافيك وطقس وإضاءة",cat:"موشن",icon:IG("sparkle",16),
  desc:"حرف حرف، نيون، جسيمات، دخان، مطر، ثلج، برق، ضباب، نجوم، أشعة شمس وإضاءة سينمائية",
  help:"اختار النوع، اكتب النص، واضبط السرعة والقوة والألوان. المعاينة حقيقية والحركة بتتكرر بنفس الشكل في التصدير.",
  defaults:()=>Object.assign({},DEF),
  size:p=>({w:p.w,h:p.h}),
  render,ui,destroy(){}
 });
})();
