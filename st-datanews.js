/* ==========================================================
   st-datanews.js — حزمة الأرقام: شاشة أرقام كاملة الشاشة (دارك)
   عناصر: أعمدة بتكبر + إجمالي بيعدّ + شرائح فرق + عدّاد جيج + شريط أخبار + كول أوت + سطر مصدر
   كل حاجة بتتعدّل من اللوحة، والحركة كلها محسوبة من وقت الكليب.
   ========================================================== */
(function(){
 const ID="datanews";
 const DEF={
  w:1080,h:1920,
  title:"أرقام الحلقة",kicker:"ملف الأرقام",
  data:"يناير,42\nفبراير,68\nمارس,55\nأبريل,81\nمايو,64",
  totalLabel:"الإجمالي",suffix:"%",from:0,
  c1:"#6c8cff",c2:"#ff7ab6",ok:"#4ade80",warn:"#ffc442",
  bg:"#080b14",fg:"#eef1ff",dim:"#8b93a7",
  chips:"+12% عن الشهر اللي فات\n+34% عن نفس الفترة",
  gauge:72,gaugeLabel:"نسبة الإنجاز",
  ticker:"نمو الشهر ده • أعلى رقم في 6 شهور • الحصة من السوق بتزيد • التفاصيل تحت",
  callout:"أعلى رقم",calloutSub:"أبريل — أعلى شهر",
  cite:"المصدر: بيانات الحلقة — تم التجميع بكود المحرر",
  showTotal:1,showChips:1,showGauge:1,showTicker:1,showCallout:1,showCite:1,
  dur:6,spd:1
 };
 function rowsOf(p){
  const out=[];
  String(p.data||"").split(/[\n;]+/).forEach(l=>{
   const s=l.trim();if(!s)return;
   const i=s.lastIndexOf(",");
   const name=i>0?s.slice(0,i).trim():s;
   const v=i>0?parseFloat(s.slice(i+1))||0:0;
   out.push({n:name,v});
  });
  return out.slice(0,12);
 }
 const ez=t=>1-Math.pow(1-Math.max(0,Math.min(1,t)),3);
 const nf=v=>{
  const a=Math.abs(v);
  if(a>=1e9)return (v/1e9).toFixed(a>=1e10?0:1).replace(/\.0$/,"")+" مليار";
  if(a>=1e6)return (v/1e6).toFixed(a>=1e7?0:1).replace(/\.0$/,"")+" مليون";
  if(a>=1e4)return Math.round(v/1e3)+" ألف";
  return String(Math.round(v*10)/10).replace(/\.0$/,"");
 };
 function rr(x,a,b,w,h,r){r=Math.max(0,Math.min(r,Math.min(w,h)/2));x.beginPath();x.moveTo(a+r,b);x.arcTo(a+w,b,a+w,b+h,r);x.arcTo(a+w,b+h,a,b+h,r);x.arcTo(a,b+h,a,b,r);x.arcTo(a,b,a+w,b,r);x.closePath()}

 function render(cv,p,t,st){
  const x=cv.getContext("2d"),W=cv.width,H=cv.height;
  x.setTransform(1,0,0,1,0,0);x.clearRect(0,0,W,H);
  x.fillStyle=p.bg;x.fillRect(0,0,W,H);
  const u=Math.min(W,H)/100;              // وحدة مقياس
  const pad=Math.round(u*7);
  const D=rowsOf(p),maxV=Math.max(1,...D.map(r=>r.v)),sum=D.reduce((s,r)=>s+r.v,0);
  const spd=Math.max(.1,p.spd||1),tt=t*spd;
  const k=ez(Math.min(1,tt/1.1));

  /* ---------- هيدر ---------- */
  x.textAlign="right";x.direction="rtl";
  x.fillStyle=p.dim;x.font="600 "+Math.round(u*2.1)+"px Cairo,Tajawal,sans-serif";
  x.fillText(p.kicker||"",W-pad,pad+u*2);
  x.fillStyle=p.fg;x.font="800 "+Math.round(u*4.2)+"px Cairo,Tajawal,sans-serif";
  x.fillText(p.title||"",W-pad,pad+u*7.4);
  x.strokeStyle=p.c1;x.lineWidth=Math.max(2,u*.5);x.beginPath();
  x.moveTo(W-pad,pad+u*9.2);x.lineTo(W-pad-u*12*k,pad+u*9.2);x.stroke();

  /* ---------- الإجمالي + شرائح الفرق ---------- */
  let y=pad+u*15;
  if(p.showTotal){
   x.textAlign="right";
   x.fillStyle=p.dim;x.font="600 "+Math.round(u*2.2)+"px Cairo,Tajawal,sans-serif";
   x.fillText(p.totalLabel||"",W-pad,y);
   const val=(p.from||0)+(sum-(p.from||0))*k;
   x.fillStyle=p.fg;x.font="800 "+Math.round(u*7.6)+"px Cairo,Tajawal,sans-serif";
   x.fillText(nf(val)+(p.suffix||""),W-pad,y+u*8);
   y+=u*11;
  }
  if(p.showChips){
   const chips=String(p.chips||"").split(/\n+/).filter(Boolean).slice(0,3);
   let cx=W-pad;
   chips.forEach((txt,i)=>{
    const a=ez(Math.max(0,Math.min(1,(tt-0.55-i*0.22)/0.5)));
    if(a<=0)return;
    const fs=Math.round(u*1.95);
    x.font="700 "+fs+"px Cairo,Tajawal,sans-serif";
    const tw=x.measureText(txt).width,chW=tw+u*4,chH=u*4.2;
    const dx=(1-a)*u*6;
    x.globalAlpha=a;
    x.fillStyle=i===0?p.ok:p.warn;
    rr(x,cx-chW+dx,y,chW,chH,chH/2);x.fill();
    x.fillStyle="#0a0d14";x.textAlign="center";
    x.fillText(txt,cx-chW/2+dx,y+chH/2+fs*.36);
    x.globalAlpha=1;x.textAlign="right";
    cx-=chW+u*1.6;
   });
   y+=u*6;
  }

  /* ---------- الأعمدة ---------- */
  const barsTop=y+u*1;
  const gaugeH=(p.showGauge?u*20:0);
  const tickH=(p.showTicker?u*7:0);
  const citeH=(p.showCite?u*5:0);
  const barsH=Math.max(u*16,H-pad-barsTop-gaugeH-tickH-citeH-u*4);
  const rowH=barsH/Math.max(1,D.length);
  const labelW=u*15, valW=u*13;
  const barMax=W-pad*2-labelW-valW;
  const topIdx=D.reduce((bi,r,i)=>r.v>D[bi].v?i:bi,0);
  D.forEach((r,i)=>{
   const ry=barsTop+i*rowH;
   const a=ez(Math.max(0,Math.min(1,(tt-0.15-i*0.09)/0.75)));
   const bw=Math.max(0,barMax*(r.v/maxV)*a);
   const bh=Math.min(rowH*.52,u*4.2);
   x.textAlign="right";
   x.fillStyle=p.fg;x.font="700 "+Math.round(u*1.95)+"px Cairo,Tajawal,sans-serif";
   x.fillText(r.n.length>14?r.n.slice(0,14)+"…":r.n,W-pad,ry+bh*.78);
   // المسار الخلفي
   x.fillStyle="#ffffff12";
   rr(x,W-pad-labelW-barMax,ry,barMax,bh,bh/2);x.fill();
   // الشريط
   const g=x.createLinearGradient(W-pad-labelW-barMax,0,W-pad-labelW,0);
   g.addColorStop(0,p.c1);g.addColorStop(1,p.c2);
   x.fillStyle=g;rr(x,W-pad-labelW-barMax,ry,bw,bh,bh/2);x.fill();
   // القيمة
   x.fillStyle=i===topIdx?p.warn:p.fg;
   x.font="800 "+Math.round(u*1.9)+"px Cairo,Tajawal,sans-serif";
   x.textAlign="left";
   x.fillText(nf(r.v*(p.showTotal?k:1))+(p.suffix||""),W-pad-labelW+u*.6,ry+bh*.78);
   x.textAlign="right";
  });

  /* ---------- كول أوت على أعلى عمود ---------- */
  if(p.showCallout&&D.length){
   const a=ez(Math.max(0,Math.min(1,(tt-1.3)/0.6)));
   if(a>0){
    const ry=barsTop+topIdx*rowH;
    const fs=Math.round(u*1.85);
    x.font="800 "+fs+"px Cairo,Tajawal,sans-serif";
    const t1=String(p.callout||""),t2=String(p.calloutSub||"");
    const w1=x.measureText(t1).width,w2=x.measureText(t2).width;
    const cw=Math.max(w1,w2)+u*3.4,ch=u*7.4;
    const cx=W-pad-labelW-u*2-cw,cy=Math.max(barsTop-u*1,ry-ch-u*.8);
    x.globalAlpha=a;
    x.fillStyle="#0f1526";x.strokeStyle=p.c2;x.lineWidth=Math.max(1.5,u*.22);
    rr(x,cx,cy,cw,ch,u*1.4);x.fill();x.stroke();
    x.fillStyle=p.c2;x.textAlign="right";x.font="800 "+fs+"px Cairo,Tajawal,sans-serif";
    x.fillText(t1,cx+cw-u*1.2,cy+u*2.9);
    x.fillStyle=p.dim;x.font="600 "+Math.round(u*1.6)+"px Cairo,Tajawal,sans-serif";
    x.fillText(t2,cx+cw-u*1.2,cy+u*5.4);
    // سن المؤشر
    x.beginPath();x.moveTo(cx+cw-u*2.4,cy+ch);x.lineTo(cx+cw-u*3.4,cy+ch+u*1.6);x.lineTo(cx+cw-u*1.4,cy+ch);x.closePath();x.fillStyle=p.c2;x.fill();
    x.globalAlpha=1;
   }
  }

  /* ---------- الجيج ---------- */
  let gy=barsTop+barsH+u*2;
  if(p.showGauge){
   const R=u*8,cx=W-pad-R,cy=gy+R*1.05;
   const a0=Math.PI*0.75,a1=Math.PI*2.25;
   x.lineWidth=u*1.7;x.lineCap="round";
   x.strokeStyle="#ffffff14";x.beginPath();x.arc(cx,cy,R,a0,a1);x.stroke();
   const gv=Math.max(0,Math.min(100,p.gauge||0))*ez(Math.min(1,tt/1.4))/100;
   const g2=x.createLinearGradient(cx-R,0,cx+R,0);g2.addColorStop(0,p.c1);g2.addColorStop(1,p.ok);
   x.strokeStyle=g2;x.beginPath();x.arc(cx,cy,R,a0,a0+(a1-a0)*gv);x.stroke();
   x.fillStyle=p.fg;x.textAlign="center";x.font="800 "+Math.round(u*3.4)+"px Cairo,Tajawal,sans-serif";
   x.fillText(Math.round(gv*100)+"%",cx,cy+u*.6);
   x.fillStyle=p.dim;x.font="600 "+Math.round(u*1.6)+"px Cairo,Tajawal,sans-serif";
   x.fillText(String(p.gaugeLabel||""),cx,cy+u*3.4);
   x.textAlign="right";
   gy+=gaugeH;
  }

  /* ---------- شريط الأخبار ---------- */
  if(p.showTicker){
   const th=u*5.4,ty=H-pad-citeH-th;
   x.fillStyle="#0e1422";rr(x,pad,ty,W-pad*2,th,th*.28);x.fill();
   x.strokeStyle=p.c1;x.lineWidth=Math.max(1,u*.15);x.stroke();
   x.save();rr(x,pad,ty,W-pad*2,th,th*.28);x.clip();
   const items=String(p.ticker||"").split(/[•\n]+/).map(s=>s.trim()).filter(Boolean);
   const line=items.join("   •   ");
   const fs=Math.round(u*2.1);x.font="700 "+fs+"px Cairo,Tajawal,sans-serif";
   const lw=x.measureText(line).width+u*8;
   const off=((tt*W*0.10)%lw);
   x.textAlign="right";x.fillStyle=p.fg;
   for(let i=0;i<3;i++)x.fillText(line,W-pad-u*2-off+i*lw,ty+th/2+fs*.36);
   x.restore();
  }

  /* ---------- سطر المصدر ---------- */
  if(p.showCite){
   x.textAlign="right";x.fillStyle=p.dim;
   x.font="600 "+Math.round(u*1.7)+"px Cairo,Tajawal,sans-serif";
   x.fillText(String(p.cite||""),W-pad,H-pad*.7);
  }
 }

 function ui(h,ctx){
  const p=ctx.get();
  const box=document.createElement("div");
  box.innerHTML=`
   <label class="ds-lab">العنوان</label><input class="ds-in" id="dnT" value="${(p.title||"").replace(/"/g,"&quot;")}">
   <label class="ds-lab">سطر فوق العنوان</label><input class="ds-in" id="dnK" value="${(p.kicker||"").replace(/"/g,"&quot;")}">
   <label class="ds-lab">الأرقام (سطر لكل عنصر: الاسم,الرقم)</label><textarea class="ds-in" id="dnD" rows="6">${p.data||""}</textarea>
   <label class="ds-lab">اسم الإجمالي</label><input class="ds-in" id="dnTL" value="${(p.totalLabel||"").replace(/"/g,"&quot;")}">
   <label class="ds-lab">الوحدة (مثل % أو ج.م)</label><input class="ds-in" id="dnS" value="${(p.suffix||"").replace(/"/g,"&quot;")}">
   <label class="ds-lab">شرائح الفرق (سطر لكل شريحة)</label><textarea class="ds-in" id="dnC" rows="2">${p.chips||""}</textarea>
   <label class="ds-lab">الجيج (0–100)</label><input class="ds-in" id="dnG" type="number" min="0" max="100" value="${p.gauge||0}">
   <label class="ds-lab">اسم الجيج</label><input class="ds-in" id="dnGL" value="${(p.gaugeLabel||"").replace(/"/g,"&quot;")}">
   <label class="ds-lab">شريط الأخبار (افصل بـ •)</label><textarea class="ds-in" id="dnK2" rows="2">${p.ticker||""}</textarea>
   <label class="ds-lab">كول أوت</label><input class="ds-in" id="dnCO" value="${(p.callout||"").replace(/"/g,"&quot;")}">
   <input class="ds-in" id="dnCO2" value="${(p.calloutSub||"").replace(/"/g,"&quot;")}">
   <label class="ds-lab">سطر المصدر</label><input class="ds-in" id="dnCite" value="${(p.cite||"").replace(/"/g,"&quot;")}">
   <div class="ds-row" style="gap:6px;flex-wrap:wrap;margin-top:8px">
    <button class="ds-btn" id="dnO1">الإجمالي</button><button class="ds-btn" id="dnO2">شرائح الفرق</button>
    <button class="ds-btn" id="dnO3">الجيج</button><button class="ds-btn" id="dnO4">شريط الأخبار</button>
    <button class="ds-btn" id="dnO5">كول أوت</button><button class="ds-btn" id="dnO6">سطر المصدر</button>
   </div>`;
  h.appendChild(box);
  const g=id=>box.querySelector("#"+id);
  const set=(k,v)=>ctx.set({[k]:v});
  g("dnT").oninput=e=>set("title",e.target.value);
  g("dnK").oninput=e=>set("kicker",e.target.value);
  g("dnD").oninput=e=>set("data",e.target.value);
  g("dnTL").oninput=e=>set("totalLabel",e.target.value);
  g("dnS").oninput=e=>set("suffix",e.target.value);
  g("dnC").oninput=e=>set("chips",e.target.value);
  g("dnG").oninput=e=>set("gauge",Math.max(0,Math.min(100,+e.target.value||0)));
  g("dnGL").oninput=e=>set("gaugeLabel",e.target.value);
  g("dnK2").oninput=e=>set("ticker",e.target.value);
  g("dnCO").oninput=e=>set("callout",e.target.value);
  g("dnCO2").oninput=e=>set("calloutSub",e.target.value);
  g("dnCite").oninput=e=>set("cite",e.target.value);
  [["dnO1","showTotal"],["dnO2","showChips"],["dnO3","showGauge"],["dnO4","showTicker"],["dnO5","showCallout"],["dnO6","showCite"]].forEach(([id,k])=>{
   const b=g(id);const paint=()=>b.classList.toggle("on",!!p[k]);
   paint();b.onclick=()=>{set(k,p[k]?0:1);setTimeout(paint,30)};
  });
 }

 STC.reg({id:ID,name:"حزمة أرقام (شاشة كاملة)",cat:"إنفوجرافيك",icon:IG("chart",16),
  desc:"أعمدة بتكبر + إجمالي بيعدّ + شرائح فرق + جيج + شريط أخبار + كول أوت + سطر مصدر — كله ببياناتك",
  help:"اكتب الأرقام سطر لكل عنصر (الاسم,الرقم). الإجمالي بيعدّ لوحده من مجموع الأرقام، والشرائح والجيج والشريط والكول أوت كلهم بيتحركوا مع وقت الكليب. اقفل أي عنصر مش عايزه من الزراير تحت.",
  defaults:()=>JSON.parse(JSON.stringify(DEF)),
  size:p=>({w:p.w,h:p.h}),
  render,ui,destroy(){}
 });
})();
