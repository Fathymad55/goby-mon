/* ==========================================================
   st-charts.js — الإنفوجرافيك والرسوم البيانية
   أنواع: أعمدة / أعمدة أفقية / دائري / دونات / خطي / مساحي /
          عدادات (حلقات تقدم) / جدول / خط زمني
   البيانات: يدوي (سطر لكل عنصر) أو CSV ملصق
   ========================================================== */
(function(){
 const ID="charts";
 const DEF={w:1080,h:1080,type:"bars",
  data:"يناير,42\nفبراير,68\nمارس,55\nأبريل,81\nمايو,64",
  title:"عنوان الإنفوجرافيك",sub:"المصدر: بياناتك",suffix:"%",
  c1:"#6c8cff",c2:"#ff7ab6",bg:"#0b1020",fg:"#eef1ff",grid:"#ffffff22",
  anim:1,dur:5,pad:.09,round:.28,donut:.62,showVal:1,showLbl:1,
  rows:[{l:"يناير",v:42,u:"def"},{l:"فبراير",v:68,u:"def"},{l:"مارس",v:55,u:"def"},{l:"أبريل",v:81,u:"def"},{l:"مايو",v:64,u:"def"}],
  scale:"auto",sort:"none",top:0,hl:1,note:1};

 function parse(str){
  const out=[];
  String(str||"").split(/[\n;]+/).forEach(line=>{
   const s=line.trim();if(!s)return;
   const m=s.match(/^(.*?)[,:\t]\s*(-?[\d.]+)\s*$/);
   if(m)out.push({l:m[1].trim().replace(/^"|"$/g,""),v:parseFloat(m[2])||0});
   else out.push({l:s,v:0});
  });
  return out.slice(0,200);
 }
 function rr(x,a,b,w,h,r){r=Math.max(0,Math.min(r,Math.min(w,h)/2));
  x.beginPath();x.moveTo(a+r,b);x.arcTo(a+w,b,a+w,b+h,r);x.arcTo(a+w,b+h,a,b+h,r);x.arcTo(a,b+h,a,b,r);x.arcTo(a,b,a+w,b,r);x.closePath()}
 const ez=t=>t<0?0:t>1?1:1-Math.pow(1-t,3);
 const num=v=>Math.abs(v)>=1000?Math.round(v).toLocaleString("en-US"):(Math.round(v*10)/10).toString();
 const unitOf=(d,p)=>(d.u==null||d.u==="def")?(p.suffix||""):d.u==="none"?"":d.u;
 const nf=(v,p,d)=>num(v)+(d?unitOf(d,p):(p.suffix||""));
 /* أي صف جاي من مشروع محفوظ أو من ctx.set ممكن يكون null (صفوف اتشالت/اتحركت)،
    وكان بيرمي «Cannot read properties of undefined (reading 'l')» ويمنع الرسم كله. */
 function cleanRows(a){return (Array.isArray(a)?a:[]).filter(r=>r&&typeof r==='object').map(r=>({l:String(r.l==null?'':r.l),v:parseFloat(r.v)||0,u:r.u==null?'def':r.u}))}
 function rowsOf(p){return(Array.isArray(p.rows)&&p.rows.length?cleanRows(p.rows):cleanRows(parse(p.data)))}
 function prep(p){let R=rowsOf(p);const all=R.slice();
  if(p.sort==="desc")R=R.map((r,i)=>[r,i]).sort((a,b)=>b[0].v-a[0].v||a[1]-b[1]).map(a=>a[0]);
  else if(p.sort==="asc")R=R.map((r,i)=>[r,i]).sort((a,b)=>a[0].v-b[0].v||a[1]-b[1]).map(a=>a[0]);
  const tn=Math.max(0,parseInt(p.top)||0);if(tn>0&&tn<R.length){if(p.sort==="none")R=R.slice(0,tn);else R=R.slice(0,tn)}
  let hiV=null,loV=null;if(R.length>=3&&p.hl){const vs=R.map(r=>r.v),a=Math.max(...vs),b=Math.min(...vs);if(a!==b){hiV=a;loV=b}}
  const tot=R.reduce((a,r)=>a+Math.max(0,r.v),0),mx=Math.max(...R.map(r=>r.v),0);
  const allPct=R.length>0&&R.every(r=>unitOf(r,p).trim()==="%"||unitOf(r,p).trim()==="٪");
  let mode=p.scale||"auto";if(mode==="auto")mode=allPct?"pct":"max";
  let den=mode==="pct"?Math.max(100,mx):mode==="total"?(tot||1):(mx||1);
  return{R,all,hiV,loV,tot,mx,den,mode}}
 function noteOf(p,P){const A=P.all.slice().sort((a,b)=>b.v-a.v);if(A.length<2)return"";const a=A[0],b=A[1],ua=unitOf(a,p),ub=unitOf(b,p);
  const tot=A.reduce((s,r)=>s+Math.max(0,r.v),0);const same=A.every(r=>unitOf(r,p)===ua);
  let t="الأعلى: "+a.l+" ("+nf(a.v,p,a)+")";
  if(ua===ub)t+=" • الفرق عن التاني: "+num(Math.round((a.v-b.v)*10)/10)+ua;
  if(same&&tot>0&&!/%|٪/.test(ua))t+=" • حصته من الإجمالي: "+Math.round(a.v/tot*100)+"%";
  const z=A[A.length-1];t+=" • الأدنى: "+z.l+" ("+nf(z.v,p,z)+")";return t}
 const HI="#ffc442",LO="#ff6b6b";

 function render(cv,p,t,st){
  const x=cv.getContext("2d"),W=cv.width,H=cv.height;
  x.setTransform(1,0,0,1,0,0);x.clearRect(0,0,W,H);
  x.fillStyle=p.bg;x.fillRect(0,0,W,H);
  const P=prep(p),D=P.R,n=D.length;
  const pad=Math.round(Math.min(W,H)*(p.pad||.09));
  const spd=Math.max(.05,p.anim||1);
  const k=ez(Math.min(1,Math.max(0,t*spd)));
  // title
  let top=pad;
  if(p.title){
   const fs=Math.round(Math.min(W,H)*.062);
   x.fillStyle=p.fg;x.font="800 "+fs+"px Cairo,Tajawal,system-ui,sans-serif";x.textAlign="center";x.textBaseline="top";
   x.fillText(p.title,W/2,pad, W-pad*2);top=pad+fs*1.45;
  }
  if(p.sub){const fs2=Math.round(Math.min(W,H)*.03);x.fillStyle=p.fg+"aa";x.font="500 "+fs2+"px Cairo,Tajawal,system-ui,sans-serif";
   x.fillText(p.sub,W/2,top,W-pad*2);top+=fs2*1.9}
  const noteTxt=(p.note&&n)?noteOf(p,P):"";const noteH=noteTxt?Math.round(Math.min(W,H)*.06):0;
  const box={x:pad,y:top+Math.round(Math.min(W,H)*.02),w:W-pad*2,h:H-top-pad-Math.round(Math.min(W,H)*.02)-noteH};
  if(noteTxt){const nfz=Math.round(Math.min(W,H)*.026);x.fillStyle=p.fg+"cc";x.font="600 "+nfz+"px Cairo,Tajawal,sans-serif";x.textAlign="center";x.textBaseline="middle";x.direction="rtl";x.fillText(noteTxt,W/2,box.y+box.h+noteH*.55,W-pad*2)}
  if(!n){x.fillStyle=p.fg+"99";x.font="600 "+Math.round(W*.035)+"px Cairo,sans-serif";x.textAlign="center";
   x.fillText("اكتب البيانات: سطر لكل عنصر — الاسم,القيمة",W/2,H/2);return}
  const max=P.den;const colOf=(i)=>P.hiV!=null&&D[i].v===P.hiV?HI:P.loV!=null&&D[i].v===P.loV?LO:null;
  const grad=(i)=>{const g=x.createLinearGradient(box.x,box.y,box.x+box.w,box.y+box.h);
   g.addColorStop(0,p.c1);g.addColorStop(1,p.c2);return g};

  if(p.type==="bars"||p.type==="hbars"){
   if(p.type==="bars"){
    const rot=n>9,lblH=rot?Math.min(box.h*.2,Math.round(Math.min(W,H)*.13)):Math.round(Math.min(W,H)*.045);const bh=box.h-lblH;
    const bw=box.w/(n*1.3),gap=(box.w-bw*n)/(n+1);
    D.forEach((d,i)=>{
     const h=Math.max(2,bh*.86*Math.max(0,d.v/max)*k);
     const bx=box.x+gap+i*(bw+gap), by=box.y+bh-h;
     const cc=p.hl?colOf(i):null;x.fillStyle=cc||grad(i);rr(x,bx,by,bw,h,bw*(p.round||.2));x.fill();
     if(p.showVal){const fz=Math.max(10,Math.min(Math.round(bw*.42),Math.round(box.w/n*.5)));x.fillStyle=cc||p.fg;x.font="800 "+fz+"px Cairo,sans-serif";x.textAlign="center";x.textBaseline="bottom";
      const txt=nf(d.v*k,p,d);if(rot&&bw<fz*2.2){x.save();x.translate(bx+bw/2,by-6);x.rotate(-Math.PI/2);x.textAlign="left";x.textBaseline="middle";x.fillText(txt,0,0,bh*.4);x.restore()}else x.fillText(txt,bx+bw/2,by-6,bw*1.9)}
     if(p.showLbl){const fz=Math.max(9,Math.round(Math.min(bw*.5,box.w*.026)));x.fillStyle=p.fg+"cc";x.font="600 "+fz+"px Cairo,sans-serif";
      if(rot){x.save();x.translate(bx+bw/2,box.y+bh+8);x.rotate(Math.PI/2);x.textAlign="left";x.textBaseline="middle";x.fillText(d.l,0,0,lblH-10);x.restore()}
      else{x.textAlign="center";x.textBaseline="top";x.fillText(d.l,bx+bw/2,box.y+bh+8,bw*1.5)}}
    });
   }else{
    const rh=box.h/(n*1.18),gap=(box.h-rh*n)/(n+1);const fz=Math.max(10,Math.min(Math.round(rh*.55),Math.round(box.w*.05)));
    const lx=box.x,lw=box.w*.3,bx0=box.x+box.w*.32,bmax=box.w*.5;
    D.forEach((d,i)=>{
     const w=Math.max(2,bmax*Math.max(0,d.v/max)*k);
     const by=box.y+gap+i*(rh+gap);const cc=p.hl?colOf(i):null;
     if(p.showLbl){x.fillStyle=cc||(p.fg+"cc");x.font="700 "+fz+"px Cairo,sans-serif";x.textAlign="left";x.textBaseline="middle";x.fillText(d.l,lx,by+rh/2,lw)}
     x.fillStyle=cc||grad(i);rr(x,bx0,by,w,rh,rh*(p.round||.3));x.fill();
     if(p.showVal){x.fillStyle=cc||p.fg;x.font="800 "+fz+"px Cairo,sans-serif";x.textAlign="left";x.textBaseline="middle";
      x.fillText(nf(d.v*k,p,d),bx0+w+10,by+rh/2,Math.max(30,box.x+box.w-(bx0+w+10)))}
    });
   }
  }else if(p.type==="pie"||p.type==="donut"){
   const R=Math.min(box.w,box.h)*.36, cx=box.x+box.w/2, cy=box.y+box.h/2;
   const tot=P.tot||1;let a0=-Math.PI/2;
   D.forEach((d,i)=>{
    const sw=(Math.max(0,d.v)/tot)*Math.PI*2*k,a1=a0+sw;
    x.beginPath();x.moveTo(cx,cy);x.arc(cx,cy,R,a0,a1);x.closePath();
    const cc=p.hl?colOf(i):null;x.fillStyle=cc||(i===0?p.c1:i===1?p.c2:mix(p.c1,p.c2,i/(n-1||1)));x.fill();
    x.strokeStyle=p.bg;x.lineWidth=Math.max(1,R*.012);x.stroke();
    if(sw>.09&&p.showLbl&&k>.95){const am=(a0+a1)/2,fz=Math.max(10,Math.round(Math.min(W,H)*(n>14?.02:.027)));x.fillStyle=p.fg;x.font="700 "+fz+"px Cairo,sans-serif";
     x.textAlign=Math.cos(am)>=0?"left":"right";x.textBaseline="middle";x.fillText(d.l+" "+Math.round(Math.max(0,d.v)/tot*100)+"%",cx+Math.cos(am)*(R+14),cy+Math.sin(am)*(R+14),box.w*.28)}
    a0=a1;
   });
   if(p.type==="donut"){x.save();x.globalCompositeOperation="destination-out";
    x.beginPath();x.arc(cx,cy,R*(p.donut||.6),0,7);x.fill();x.restore()}
   if(p.showVal){x.fillStyle=p.fg;x.font="800 "+Math.round(R*.26)+"px Cairo,sans-serif";x.textAlign="center";x.textBaseline="middle";
    const u0=unitOf(D[0],p),same=D.every(r=>unitOf(r,p)===u0);if(same&&!/%|٪/.test(u0))x.fillText(num(P.tot*k)+u0,cx,cy,R*1.1)}
  }else if(p.type==="line"||p.type==="area"){
   const pts=D.map((d,i)=>[box.x+(box.w*(i/(n-1||1))),box.y+box.h-(box.h*.88*(d.v/max))]);
   const cur=pts.map(pt=>pt);
   const shown=Math.max(1,Math.ceil(pts.length*k));
   const vis=cur.slice(0,shown);
   if(p.type==="area"&&vis.length>1){
    const g=x.createLinearGradient(0,box.y,0,box.y+box.h);g.addColorStop(0,p.c2+"cc");g.addColorStop(1,p.c2+"00");
    x.beginPath();x.moveTo(vis[0][0],box.y+box.h);vis.forEach(pt=>x.lineTo(pt[0],pt[1]));
    x.lineTo(vis[vis.length-1][0],box.y+box.h);x.closePath();x.fillStyle=g;x.fill();
   }
   x.strokeStyle=p.c1;x.lineWidth=Math.max(3,Math.min(W,H)*.008);x.lineJoin="round";x.lineCap="round";
   x.beginPath();vis.forEach((pt,i)=>i?x.lineTo(pt[0],pt[1]):x.moveTo(pt[0],pt[1]));x.stroke();
   vis.forEach((pt,i)=>{x.beginPath();x.arc(pt[0],pt[1],Math.max(4,W*.008),0,7);x.fillStyle=p.c2;x.fill()});
   if(p.showLbl){x.fillStyle=p.fg+"cc";x.font="600 "+Math.round(W*.024)+"px Cairo,sans-serif";x.textAlign="center";x.textBaseline="top";
    D.forEach((d,i)=>{const pt=pts[i];if(i>=shown)return;x.fillText(d.l,pt[0],box.y+box.h+12,box.w/(n||1))})}
  }else if(p.type==="rings"){
   const cols=Math.min(n,Math.ceil(Math.sqrt(n))),rows=Math.ceil(n/cols);
   const cw=box.w/cols, ch=box.h/rows, R=Math.min(cw,ch)*.33;
   D.forEach((d,i)=>{
    const cxi=box.x+cw*(i%cols)+cw/2, cyi=box.y+ch*Math.floor(i/cols)+ch/2;
    const v=Math.max(0,Math.min(1,(d.v/max)))*k;
    x.lineWidth=Math.max(8,R*.34);x.strokeStyle=p.fg+"1f";x.beginPath();x.arc(cxi,cyi,R,0,7);x.stroke();
    x.strokeStyle=(p.hl&&colOf(i))||p.c1;x.lineCap="round";x.beginPath();x.arc(cxi,cyi,R,-Math.PI/2,-Math.PI/2+Math.PI*2*v);x.stroke();
    x.fillStyle=p.fg;x.font="800 "+Math.round(R*.55)+"px Cairo,sans-serif";x.textAlign="center";x.textBaseline="middle";
    x.fillText(nf(d.v*k,p,d),cxi,cyi,R*1.6);
    if(p.showLbl){x.font="600 "+Math.round(R*.3)+"px Cairo,sans-serif";x.fillStyle=p.fg+"cc";x.fillText(d.l,cxi,cyi+R*1.5,cw*.9)}
   });
  }else if(p.type==="table"){
   const cols=n>16?2:1,per=Math.ceil(n/cols),gapc=cols>1?box.w*.04:0,cw=(box.w-gapc*(cols-1))/cols,rh=box.h/(per+1);
   for(let c=0;c<cols;c++){const bx=box.x+c*(cw+gapc);
    x.fillStyle=p.c1;rr(x,bx,box.y,cw,rh*.86,rh*.28);x.fill();
    x.fillStyle="#0b1020";x.font="800 "+Math.max(10,Math.round(rh*.44))+"px Cairo,sans-serif";x.textAlign="left";x.textBaseline="middle";
    x.fillText("العنصر",bx+12,box.y+rh*.45);x.textAlign="right";x.fillText("القيمة",bx+cw-12,box.y+rh*.45);
    for(let j=0;j<per;j++){const i=c*per+j;if(i>=n)break;const d=D[i],yy=box.y+rh*(j+1);
     if(j%2===0){x.fillStyle=p.fg+"0d";rr(x,bx,yy,cw,rh*.92,rh*.2);x.fill()}
     x.fillStyle=p.fg;x.font="600 "+Math.max(10,Math.round(rh*.4))+"px Cairo,sans-serif";x.textAlign="left";x.textBaseline="middle";
     x.fillText(d.l,bx+12,yy+rh*.46,cw*.58);
     x.font="800 "+Math.max(10,Math.round(rh*.42))+"px Cairo,sans-serif";x.textAlign="right";x.fillStyle=(p.hl&&colOf(i))||p.fg;
     x.fillText(nf(d.v*k,p,d),bx+cw-12,yy+rh*.46,cw*.3)}}
  }else{ // timeline
   const cy=box.y+box.h*.5;
   x.strokeStyle=p.fg+"33";x.lineWidth=Math.max(4,W*.006);
   x.beginPath();x.moveTo(box.x,cy);x.lineTo(box.x+box.w*k,cy);x.stroke();
   D.forEach((d,i)=>{
    const px=box.x+box.w*(i/(n-1||1));
    if(px>box.x+box.w*k+1)return;
    const up=i%2===0;
    x.beginPath();x.arc(px,cy,Math.max(7,W*.011),0,7);x.fillStyle=p.c1;x.fill();
    x.strokeStyle=p.c2;x.lineWidth=Math.max(2,W*.003);x.stroke();
    x.fillStyle=p.fg;x.font="700 "+Math.round(W*.026)+"px Cairo,sans-serif";
    x.textAlign=i===0?"left":i===n-1?"right":"center";x.textBaseline=up?"bottom":"top";
    x.fillText(d.l,px,cy+(up?-18:18),box.w/(n||1)*.95);
    if(p.showVal){x.fillStyle=p.fg+"bb";x.font="600 "+Math.round(W*.022)+"px Cairo,sans-serif";
     x.fillText(nf(d.v,p,d),px,cy+(up?-18-Math.round(W*.032):18+Math.round(W*.032)),box.w/(n||1)*.95)}
   });
  }
 }
 function mix(a,b,t){
  const h=c=>[parseInt(c.slice(1,3),16),parseInt(c.slice(3,5),16),parseInt(c.slice(5,7),16)];
  const A=h(a.length>7?a.slice(0,7):a),B=h(b.length>7?b.slice(0,7):b);
  return "rgb("+A.map((v,i)=>Math.round(v+(B[i]-v)*t)).join(",")+")";
 }

 function ui(h,ctx){
  const p=ctx.get();
  const rng=(k,lbl,mn,mx,st)=>`<label class="ds-lab">${lbl}<span class="ds-slv" data-v="${k}">${p[k]}</span></label>
   <input type="range" data-k="${k}" min="${mn}" max="${mx}" step="${st}" value="${p[k]}">`;
  h.innerHTML=`
   <label class="ds-lab">نوع الرسم</label>
   <div class="ds-seg" id="chT">${[["bars","أعمدة"],["hbars","أعمدة أفقية"],["pie","دائري"],["donut","دونات"],["line","خطي"],["area","مساحي"],["rings","عدادات"],["table","جدول"],["timeline","خط زمني"]]
     .map(([v,l])=>`<button data-v="${v}" class="${p.type===v?"on":""}">${l}</button>`).join("")}</div>
   <label class="ds-lab">الصفوف — اسم + رقم + وحدة لكل صف</label>
   <div id="chRows"></div>
   <div class="ds-acts" style="margin-top:6px"><button class="ds-btn" id="chAdd">+ صف</button><button class="ds-btn" id="chAdd5">+ ٥ صفوف</button></div>
   <div id="chMsg" class="ds-note" style="min-height:16px"></div>
   <label class="ds-lab">حجم الأعمدة/الأقواس</label>
   <select class="ds-in" id="chSc" style="width:100%">${[["auto","تلقائي (نسب مئوية = من ١٠٠، غير كده = من أكبر رقم)"],["pct","نسبة من ١٠٠"],["max","نسبة من أكبر رقم"],["total","نسبة من المجموع"]].map(o=>`<option value="${o[0]}"${(p.scale||"auto")===o[0]?" selected":""}>${o[1]}</option>`).join("")}</select>
   <label class="ds-lab">الترتيب</label>
   <select class="ds-in" id="chSo" style="width:100%">${[["none","زي ما كتبت"],["desc","من الأكبر للأصغر"],["asc","من الأصغر للأكبر"]].map(o=>`<option value="${o[0]}"${(p.sort||"none")===o[0]?" selected":""}>${o[1]}</option>`).join("")}</select>
   <label class="ds-lab">أظهر أعلى كام صف (٠ = الكل)</label><input class="ds-in" id="chTop" type="number" min="0" max="200" value="${p.top||0}" style="width:100%">
   <div class="ds-acts" style="margin-top:6px"><button class="ds-btn" id="chHl">تمييز الأعلى والأدنى: ${p.hl?"شغال":"مقفول"}</button><button class="ds-btn" id="chNt">ملحوظة محسوبة: ${p.note?"شغالة":"مقفولة"}</button></div>
   <details style="margin-top:8px"><summary class="ds-note" style="cursor:pointer">متقدم: لصق نص/CSV (سطر لكل عنصر: الاسم,القيمة)</summary>
   <textarea class="ds-in" id="chD" rows="5" style="min-height:90px;font-family:ui-monospace,monospace"></textarea>
   <button class="ds-btn" id="chLoad" style="margin-top:4px">حمّل الصفوف من النص (بيستبدل الصفوف)</button></details>
   <label class="ds-lab">العنوان</label><input class="ds-in" id="chTi" value="${String(p.title).replace(/"/g,"&quot;")}">
   <label class="ds-lab">سطر المصدر</label><input class="ds-in" id="chSu" value="${String(p.sub).replace(/"/g,"&quot;")}">
   <label class="ds-lab">لاحقة القيمة (٪ أو ج.م ...)</label><input class="ds-in" id="chSf" value="${String(p.suffix).replace(/"/g,"&quot;")}">
   ${rng("anim","سرعة الحركة",.2,3,.1)}
   <div class="ds-row" style="margin-top:8px">
     <div><label class="ds-lab">لون 1</label><input type="color" data-c="c1" value="${p.c1}"></div>
     <div><label class="ds-lab">لون 2</label><input type="color" data-c="c2" value="${p.c2}"></div>
     <div><label class="ds-lab">الخلفية</label><input type="color" data-c="bg" value="${p.bg}"></div>
     <div><label class="ds-lab">لون النص</label><input type="color" data-c="fg" value="${p.fg}"></div>
   </div>
   <div class="ds-acts" style="margin-top:8px">
     <button class="ds-btn" id="chV">إظهار القيم</button><button class="ds-btn" id="chL">إظهار الأسماء</button>
   </div>
   <p class="ds-note">البيانات ملكك — الأرقام الافتراضية مجرد مثال. الأرقام بتتحرك مع الوقت في المعاينة والتصدير.</p>`;
  const seg=h.querySelector("#chT");
  seg.onclick=e=>{const b=e.target.closest("button");if(!b)return;
   [...seg.children].forEach(x=>x.classList.toggle("on",x===b));ctx.set({type:b.dataset.v},true)};
  h.querySelectorAll('input[type=range]').forEach(r=>r.oninput=()=>{const k=r.dataset.k;
   const lbl=h.querySelector(`[data-v="${k}"]`);if(lbl)lbl.textContent=r.value;ctx.set({[k]:+r.value})});
  h.querySelectorAll("input[type=color]").forEach(c=>c.oninput=()=>ctx.set({[c.dataset.c]:c.value}));
  const bind=(id,k)=>h.querySelector(id).oninput=e=>ctx.set({[k]:e.target.value});
  bind("#chTi","title");bind("#chSu","sub");bind("#chSf","suffix");
  let rows=(Array.isArray(p.rows)&&p.rows.length?cleanRows(p.rows):cleanRows(parse(p.data))).map(r=>Object.assign({},r));
  const msg=h.querySelector("#chMsg"),box=h.querySelector("#chRows"),UN=[["def","الوحدة العامة"],["%","٪"],["none","بدون"],["ج.م","ج.م"],["كجم","كجم"],["كم","كم"],["مليون","مليون"]];
  const sync=()=>{rows=cleanRows(rows);ctx.set({rows:rows.map(r=>Object.assign({},r)),data:rows.map(r=>r.l+","+r.v).join("\n")})};
  const st="padding:6px;font-size:13px;border-radius:7px;border:1px solid #2b3d54;background:#121c2a;color:#e4eaf2;";
  function draw(){box.innerHTML="";rows.forEach((r,i)=>{const d=document.createElement("div");d.style.cssText="display:flex;gap:4px;align-items:center;margin:4px 0";
   const l=document.createElement("input");l.className="ds-in";l.value=r.l;l.placeholder="الاسم";l.style.cssText=st+"flex:1.6;min-width:0";l.oninput=()=>{r.l=l.value;sync()};
   const v=document.createElement("input");v.className="ds-in";v.type="number";v.step="any";v.value=r.v;v.placeholder="الرقم";v.style.cssText=st+"flex:1;min-width:0";v.oninput=()=>{r.v=v.value===""?0:parseFloat(v.value);sync()};
   const u=document.createElement("select");u.className="ds-in";u.style.cssText=st+"flex:.9;min-width:0";u.innerHTML=UN.map(o=>`<option value="${o[0]}"${(r.u||"def")===o[0]?" selected":""}>${o[1]}</option>`).join("");u.onchange=()=>{r.u=u.value;sync()};
   const mk=(t,fn)=>{const b=document.createElement("button");b.textContent=t;b.style.cssText=st+"flex:none;width:28px;cursor:pointer";b.onclick=fn;return b};
   d.append(l,v,u,mk("↑",()=>{if(i>0){[rows[i-1],rows[i]]=[rows[i],rows[i-1]];sync();draw()}}),mk("↓",()=>{if(i<rows.length-1){[rows[i+1],rows[i]]=[rows[i],rows[i+1]];sync();draw()}}),mk("✕",()=>{if(rows.length>1){rows.splice(i,1);sync();draw()}else msg.textContent="لازم صف واحد على الأقل"}));box.appendChild(d)})}
  const addN=n=>{for(let j=0;j<n&&rows.length<200;j++)rows.push({l:"",v:0,u:"def"});if(rows.length>=200)msg.textContent="الحد الأقصى ٢٠٠ صف";sync();draw()};
  h.querySelector("#chAdd").onclick=()=>addN(1);h.querySelector("#chAdd5").onclick=()=>addN(5);draw();
  h.querySelector("#chD").value=rows.map(r=>r.l+","+r.v).join("\n");
  h.querySelector("#chLoad").onclick=()=>{const nr=parse(h.querySelector("#chD").value);if(!nr.length){msg.textContent="النص فاضي";return}rows=nr.map(r=>({l:r.l,v:r.v,u:"def"}));sync();draw();msg.textContent="اتحمّل "+rows.length+" صف"};
  h.querySelector("#chSc").onchange=e=>ctx.set({scale:e.target.value});h.querySelector("#chSo").onchange=e=>ctx.set({sort:e.target.value});
  h.querySelector("#chTop").oninput=e=>ctx.set({top:Math.max(0,parseInt(e.target.value)||0)});
  h.querySelector("#chHl").onclick=e=>{const v=p.hl?0:1;p.hl=v;ctx.set({hl:v});e.target.textContent="تمييز الأعلى والأدنى: "+(v?"شغال":"مقفول")};
  h.querySelector("#chNt").onclick=e=>{const v=p.note?0:1;p.note=v;ctx.set({note:v});e.target.textContent="ملحوظة محسوبة: "+(v?"شغالة":"مقفولة")};
  h.querySelector("#chV").onclick=()=>{p.showVal=p.showVal?0:1;ctx.set({showVal:p.showVal})};
  h.querySelector("#chL").onclick=()=>{p.showLbl=p.showLbl?0:1;ctx.set({showLbl:p.showLbl})};
 }

 STC.reg({id:ID,name:"إنفوجرافيك ورسوم بيانية",cat:"إنفوجرافيك",icon:IG("chart",16),
  desc:"أعمدة، دائري، دونات، خطي، مساحي، عدادات، جدول، وخط زمني — ببياناتك",
  help:"اكتب كل صف: الاسم في خانة والرقم في خانة، وزوّد صفوف زي ما تحب (لحد ٢٠٠). اختار نوع الرسم والألوان، والأرقام بتتحرك لوحدها.",
  defaults:()=>JSON.parse(JSON.stringify(DEF)),
  size:p=>({w:p.w,h:p.h}),
  render,ui,destroy(){}
 });
})();
