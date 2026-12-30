/* ==========================================================
   st-geo.js — خريطة تحليل (مسارات ومسافات ودوائر مدى وكروت)
   حدود الدول من Natural Earth (public domain) مدمجة في geo-ne.js (مفيش إنترنت مطلوب).
   المشهد كله بيانات JSON قابلة للتعديل: نقاط، مسارات بعدّاد كم، دوائر مدى، كروت، وشريط ثابت.
   رسم توضيحي بالكود فقط. مفيش لقطات حقيقية.
   ========================================================== */
(function(){
 const ID="geo";
 const SCENE={
  view:{x0:0,y0:0,s:38,lon0:20,latTop:33,wDeg:50.5,hDeg:28.4,cardX:.555,cardW:.41},
  dam:{lon:35.09306,lat:11.21528,name:"سد النهضة"},
  fills:{Egypt:"#1d2f3d",Ethiopia:"#241f2b"},borders:{Egypt:"#c9a227",Ethiopia:"#b0413e"},
  nile:[[35.093,11.215],[34.9,11.6],[34.6,12.1],[34.3,12.7],[34.0,13.2],[33.8,13.9],[33.6,14.6],[33.2,15.1],[32.53,15.55],[32.7,16.2],[33.2,17.0],[33.97,17.69],[33.9,18.5],[33.32,19.53],[32.6,19.7],[31.5,19.5],[30.7,19.3],[30.48,19.17],[30.4,19.8],[30.6,20.5],[30.9,21.2],[31.32,21.79],[31.9,22.5],[32.5,23.3],[32.8998,24.0889],[32.85,24.7],[32.64,25.69],[32.6,26.2],[32.0,26.6],[31.4,27.2],[31.1,27.9],[30.9,28.7],[30.95,29.5],[31.2357,30.0444]],
  nileT:[.3,4.8],
  labels:[[30.5,27.0,"مصر",52,"#f0b42e"],[29.8,14.6,"السودان",30,"#9aa7b8"],[40.6,7.2,"إثيوبيا",42,"#e86a62"],[31.2,7.4,"جنوب السودان",25,"#828e9e"],[39.0,15.8,"إريتريا",25,"#828e9e"],[41.6,24.5,"السعودية",25,"#828e9e"],[26.2,21.5,"ليبيا",25,"#6e7888"],[35.75,13.9,"النيل الأزرق",25,"#5abeff"],[36.9,21.6,"البحر الأحمر",25,"#5a8cbe",-38]],
  cities:[[31.2357,30.0444,"القاهرة",1],[32.8998,24.0889,"أسوان",0],[32.53,15.55,"الخرطوم",0],[38.74,9.03,"أديس أبابا",0]],
  routes:[{from:[31.2357,30.0444],color:"#ffc442",dash:1,t0:5.5,t1:9,km:1},{from:[32.8998,24.0889],color:"#34d399",dash:0,t0:11.3,t1:14,km:1}],
  circles:[{center:[32.8998,24.0889],km:1850,color:"#34d399",t0:12.5,t1:14.5,label:"رافال: مدى معلن نحو 1٬850 كم"},{center:[32.8998,24.0889],km:550,color:"#fb923c",t0:13,t1:14.5,label:"إف-16: مدى معلن نحو 550 كم"}],
  cards:[{title:"سد النهضة",lines:["أكبر مشروع كهرومائي في أفريقيا","على النيل الأزرق قرب الحدود مع السودان"],accent:"#38b6ff",t0:1.5,t1:4.8},
   {title:"من القاهرة: نحو {d0} كم",lines:["أبعد من المدى القتالي المعلن","لأي مقاتلة في القوات الجوية المصرية"],accent:"#ffc442",t0:6.5,t1:11},
   {title:"من أسوان: نحو {d1} كم",lines:["رافال: مدى معلن نحو 1٬850 كم، يصل نظريًا","إف-16: مدى معلن نحو 550 كم، لا يصل"],accent:"#34d399",t0:12.5,t1:18.3},
   {title:"الخلاصة",lines:["أي خيار جوي يحتاج قاعدة جنوبية","أو تزودًا بالوقود في الجو","أرقام تقريبية منشورة تتغير حسب الحمولة والمهمة"],accent:"#e85046",t0:18.6,t1:99}],
  label:"رسم توضيحي: سيناريو افتراضي لأغراض التحليل",
  source:"المصادر: ويكيبيديا لموقع السد والمقاتلات، وأرقام المدى القتالي المنشورة"
 };
 const DEF={w:1920,h:1080,dur:12,scene:JSON.stringify(SCENE),mode:"route",cam:"fit",cnt:"all",cntSec:5,stops:[{q:"القاهرة",lon:31.2357,lat:30.0444,name:"القاهرة"},{q:"أسوان",lon:32.8998,lat:24.0889,name:"أسوان"}],legs:null,place:null};
 const ez=t=>1-Math.pow(1-Math.max(0,Math.min(1,t)),3),c01=v=>Math.max(0,Math.min(1,v));
 const prog=(t,a,b)=>c01((t-a)/Math.max(.001,b-a));
 const AR=n=>String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g,"٬").replace(/\d/g,d=>"٠١٢٣٤٥٦٧٨٩"[d]);
 function hav(a,b){const R=6371,r=Math.PI/180,dp=(b[1]-a[1])*r,dl=(b[0]-a[0])*r,h=Math.sin(dp/2)**2+Math.cos(a[1]*r)*Math.cos(b[1]*r)*Math.sin(dl/2)**2;return 2*R*Math.asin(Math.sqrt(h))}
 function ring(c,km,n=180){const R=6371,d=km/R,r=Math.PI/180,p1=c[1]*r,l1=c[0]*r,o=[];for(let i=0;i<=n;i++){const b=i*2*Math.PI/n,p2=Math.asin(Math.sin(p1)*Math.cos(d)+Math.cos(p1)*Math.sin(d)*Math.cos(b)),l2=l1+Math.atan2(Math.sin(b)*Math.sin(d)*Math.cos(p1),Math.cos(d)-Math.sin(p1)*Math.sin(p2));o.push([l2/r,p2/r])}return o}
 const parsed=new Map();
 const AD=t=>String(t).replace(/\d/g,d=>"٠١٢٣٤٥٦٧٨٩"[d]);
 function sc(p){let k=p.scene;if(parsed.has(k))return parsed.get(k);let o;try{o=JSON.parse(k);
  (o.cards||[]).forEach(c=>{c.lines=c.lines.map(AD)});(o.circles||[]).forEach(c=>{c.label=AD(c.label||"")});
  (o.labels||[]).forEach(l=>{l[2]=AD(l[2])});(o.cities||[]).forEach(l=>{l[2]=AD(l[2])});o.label=AD(o.label||"");o.source=AD(o.source||"")}catch(e){o=null}parsed.set(k,o);return o}
 const F=(px,w)=>`${w||700} ${px}px Cairo,Tajawal,"Noto Sans Arabic",system-ui,sans-serif`;
 function chip(x,txt,cx,cy,font,fg,bg,bd,pad){x.font=font;x.direction="rtl";const m=x.measureText(txt),w=m.width+pad*2,h=parseFloat(font.match(/([\d.]+)px/)[1])*1.45+pad*.6;
  x.fillStyle=bg;x.strokeStyle=bd;x.lineWidth=2;x.beginPath();x.roundRect(cx-w/2,cy-h/2,w,h,14);x.fill();x.stroke();
  x.fillStyle=fg;x.textAlign="center";x.textBaseline="middle";x.fillText(txt,cx,cy+1)}
 function renderScene(cv,p,t){
  const x=cv.getContext("2d"),W=cv.width,H=cv.height,S0=sc(p);x.setTransform(1,0,0,1,0,0);x.clearRect(0,0,W,H);
  x.fillStyle="#0a131f";x.fillRect(0,0,W,H);
  if(!S0||!window.GEO_NE){x.fillStyle="#fff";x.font=F(36);x.textAlign="center";x.fillText("مشهد غير صالح (JSON)",W/2,H/2);return}
  const k=H/1080,V=S0.view,tall=W/H<1.25;
  /* مقاس الخريطة: مفيش قص ولا تمدّد.
     العريض: الخريطة بتملا الكادر زي ما هو.
     الطولي/المربع: الخريطة بتاخد ~٥٧٪ من الطول، والشباك بيضيق أفقيًا حوالين
     محتوى المشهد (النيل والسد والمدن) — فمصر والسودان وإثيوبيا يفضلوا كاملين
     والكادر يبان مليان مش سايبة نصه فاضي. */
  let VW=V.wDeg,VL=V.lon0,s;
  if(tall){
   s=H*.57/V.hDeg;VW=W/s;
   const key=[S0.dam?[S0.dam.lon,S0.dam.lat]:null].concat((S0.cities||[]).map(c=>[c[0],c[1]]),(S0.routes||[]).map(r=>r.from)).filter(Boolean);
   const c0=key.length?key.reduce((a,q)=>a+q[0],0)/key.length:V.lon0+V.wDeg/2;
   VL=Math.max(V.lon0,Math.min(V.lon0+V.wDeg-VW,c0-VW/2));
  }else s=Math.min(W/V.wDeg,H/V.hDeg);
  const pw=VW*s,ph=V.hDeg*s,X0=(W-pw)/2,Y0=0,X=lo=>X0+(lo-VL)*s,Y=la=>Y0+(V.latTop-la)*s;
  /* mk: مقياس نص الخريطة نفسه (نسبة لمقاس المشهد الأصلي) — عشان الأسماء والخطوط
     تفضل متناسبة مع الخريطة مهما كان مقاس الكادر */
  const mk=s/(V.s||38);
  const fa=ez(t/.6);x.globalAlpha=fa;
  // البانل
  const og=x.createLinearGradient(0,Y0,0,Y0+ph);og.addColorStop(0,"#0a131f");og.addColorStop(1,"#0c1826");x.fillStyle=og;x.fillRect(X0,Y0,pw,ph);
  x.save();x.beginPath();x.rect(X0,Y0,pw,ph);x.clip();
  for(const c of GEO_NE){const f=S0.fills[c.n]||"#16222e",b=S0.borders[c.n]||"#2e4258";x.fillStyle=f;x.strokeStyle=b;x.lineWidth=(S0.borders[c.n]?2:1)*mk;x.lineJoin="round";
   for(const r of c.r){x.beginPath();r.forEach((q,i)=>i?x.lineTo(X(q[0]),Y(q[1])):x.moveTo(X(q[0]),Y(q[1])));x.closePath();x.fill();x.stroke()}}
  // النيل
  const N=S0.nile,np=prog(t,S0.nileT[0],S0.nileT[1]);
  if(N&&N.length>1&&np>0){const n=Math.floor((N.length-1)*np),fr=(N.length-1)*np-n,pts=N.slice(0,n+1).map(q=>[X(q[0]),Y(q[1])]);
   if(n<N.length-1){const a=N[n],b=N[n+1];pts.push([X(a[0]+(b[0]-a[0])*fr),Y(a[1]+(b[1]-a[1])*fr)])}
   x.lineCap="round";x.lineJoin="round";for(const[w,c] of [[9*mk,"rgba(40,120,180,.55)"],[4*mk,"#38b6ff"]]){x.strokeStyle=c;x.lineWidth=w;x.beginPath();pts.forEach((q,i)=>i?x.lineTo(q[0],q[1]):x.moveTo(q[0],q[1]));x.stroke()}}
  // دوائر المدى
  const dam=[S0.dam.lon,S0.dam.lat];
  for(const c of S0.circles||[]){const pr=ez(prog(t,c.t0,c.t1));if(pr<=0)continue;const pts=ring(c.center,c.km*pr);x.strokeStyle=c.color;x.lineWidth=3*mk;x.setLineDash([]);x.fillStyle=c.color+"22";
   x.beginPath();pts.forEach((q,i)=>i?x.lineTo(X(q[0]),Y(q[1])):x.moveTo(X(q[0]),Y(q[1])));x.closePath();x.fill();x.stroke()}
  // مسارات
  const planes=[];
  for(const r of S0.routes||[]){const pr=ez(prog(t,r.t0,r.t1));if(pr<=0)continue;const a=[X(r.from[0]),Y(r.from[1])],b=[X(dam[0]),Y(dam[1])],e=[a[0]+(b[0]-a[0])*pr,a[1]+(b[1]-a[1])*pr];
   x.strokeStyle=r.color;x.lineWidth=4*mk;x.setLineDash(r.dash?[16*mk,11*mk]:[]);x.beginPath();x.moveTo(a[0],a[1]);x.lineTo(e[0],e[1]);x.stroke();x.setLineDash([]);
   planes.push({e,ang:Math.atan2(b[1]-a[1],b[0]-a[0]),color:r.color,km:hav(r.from,dam)*pr,done:pr>=1,mid:[(a[0]+e[0])/2,(a[1]+e[1])/2]})}
  for(const q of planes){x.save();x.translate(q.e[0],q.e[1]);x.rotate(q.ang);x.fillStyle=q.color;x.beginPath();x.moveTo(12*mk,0);x.lineTo(-9*mk,-8*mk);x.lineTo(-4*mk,0);x.lineTo(-9*mk,8*mk);x.closePath();x.fill();x.restore()}
  // السد (نبض)
  const dx=X(dam[0]),dy=Y(dam[1]);if(t>S0.nileT[1]-.5){const ph2=((t*1.1)%1);x.strokeStyle=`rgba(232,80,70,${1-ph2})`;x.lineWidth=3*mk;x.beginPath();x.arc(dx,dy,(10+ph2*34)*mk,0,7);x.stroke()}
  x.fillStyle="#e85046";x.strokeStyle="#fff";x.lineWidth=2*mk;x.beginPath();x.arc(dx,dy,8*mk,0,7);x.fill();x.stroke();
  x.restore();
  // أسماء ومدن
  x.direction="rtl";x.textAlign="center";x.textBaseline="middle";
  const shadow=(txt,px,py,font,col)=>{x.font=font;x.fillStyle="rgba(0,0,0,.8)";for(const[a,b] of [[-1,0],[1,0],[0,-1],[0,1],[0,2]])x.fillText(txt,px+a,py+b);x.fillStyle=col;x.fillText(txt,px,py)};
  for(const l of S0.labels||[]){const px=X(l[0]),py=Y(l[1]);if(l[5]){x.save();x.translate(px,py);x.rotate(l[5]*Math.PI/180);shadow(l[2],0,0,F(l[3]*mk*1.25),l[4]);x.restore()}else shadow(l[2],px,py,F(l[3]*mk*1.25),l[4])}
  for(const c of S0.cities||[]){const px=X(c[0]),py=Y(c[1]);if(c[3]){x.fillStyle="#ffd65a";x.beginPath();for(let i=0;i<10;i++){const a=-Math.PI/2+i*Math.PI/5,r=(i%2?4:9)*mk;x.lineTo(px+r*Math.cos(a),py+r*Math.sin(a))}x.closePath();x.fill()}else{x.fillStyle="#e6ecf4";x.beginPath();x.arc(px,py,5*mk,0,7);x.fill()}
   shadow(c[2],px+78*mk*.6,py-8*mk,F(32*mk),"#e4eaf2")}
  shadow(S0.dam.name,dx+95*mk,dy+22*mk,F(36*mk),"#ffb4ad");
  // عدّاد الكم
  for(const q of planes){chip(x,AR(Math.round(q.km/10)*10)+" كم",q.mid[0]+(q.mid[0]<X0+pw/2?120*k:-120*k),q.mid[1],F(44*k,800),"#fff","rgba(16,26,38,.92)","#5a7896",20*k)}
  // دوائر: تسميات على محيط الدايرة
  (S0.circles||[]).forEach((c,i)=>{if(prog(t,c.t0,c.t1)>=1&&c.label){const pts=ring(c.center,c.km,180),b=i?300:135,q=pts[Math.round(b/2)];
   /* التسمية بتتقص لجوه الكادر لو الدايرة واسعة وخرجت بره */
   x.font=F(32*mk,700);const lw=x.measureText(c.label).width+36*mk,lcx=Math.max(lw/2+8*mk,Math.min(W-lw/2-8*mk,X(q[0])));
   chip(x,c.label,lcx,Y(q[1]),F(32*mk,700),c.color,"rgba(10,16,24,.92)",c.color,18*mk)}});
  // الكروت
  const dist=(i)=>AR(Math.round(hav((S0.routes[i]||{from:dam}).from,dam)/10)*10);
  const kf=Math.min(k,W/1080),wide=W/H>=1.25,stripY=H-62*k;
  const vis=[];for(const c of S0.cards||[]){const a=ez(prog(t,c.t0,c.t0+.6))*(1-ez(prog(t,c.t1,c.t1+.5)));if(a>.01)vis.push({c,a})}
  /* الكروت: في العريض عمود على اليمين، وفي الطولي تحت الخريطة على طول —
     وبالمقاس اللي يخلّي كل الكروت الظاهرة تدخل قبل الشريط */
  let kc=k;
  if(!wide){const av=Math.max(80,stripY-30*k-(ph+34*k));const c0=c=>26*k*2+66*k+c.lines.length*52*k-8*k;
   const tot0=vis.reduce((q,v)=>q+c0(v.c)+16*k,0)-16*k;
   if(tot0>av)kc=k*Math.max(.5,av/tot0);}
  const cardH=c=>26*kc*2+66*kc+c.lines.length*52*kc-8*kc;
  let cx0,cw;const ys=[];
  if(wide){cx0=V.cardX!=null?V.cardX*W:X0+pw+50*k;cw=V.cardX!=null?V.cardW*W:W-cx0-60*k;
   vis.forEach(v=>{const idx=(S0.cards||[]).indexOf(v.c);ys.push(Y0+(idx===3?120:idx===0?40:150)*k+(1-v.a)*30*k)})}
  else{cx0=24*k;cw=W-48*k;let y=ph+34*k;
   vis.forEach(v=>{ys.push(y);y+=cardH(v.c)+16*kc})}
  vis.forEach((v,vi)=>{const c=v.c,a=v.a,pad=26*kc,lh=52*kc,h=cardH(c),y=ys[vi];
   const title=AD(c.title.replace("{d0}",dist(0)).replace("{d1}",dist(1)));
   x.save();x.globalAlpha=fa*a;x.fillStyle="rgba(14,22,34,.94)";x.strokeStyle="#2b3d54";x.lineWidth=2;x.beginPath();x.roundRect(cx0,y,cw,h,18);x.fill();x.stroke();
   x.fillStyle=c.accent;x.fillRect(cx0+cw-8,y+10,8,h-20);x.textAlign="right";x.textBaseline="top";x.direction="rtl";
   /* النص بيتصغّر لو مش داخل في الكارت — عشان ما يطلعش بره الصندوق على أي مقاس */
   fitT(x,title,q=>F(q*kc,800),46,cw-pad*2-10,cx0+cw-pad-10,y+pad,c.accent);
   c.lines.forEach((ln,li)=>fitT(x,ln,q=>F(q*kc,500),33,cw-pad*2-10,cx0+cw-pad-10,y+pad+66*kc+li*lh,"#cdd8e4"));x.restore()});
  x.globalAlpha=1;
  // الشريط الثابت (دايمًا ظاهر) + المصدر
  if(S0.label)chip(x,S0.label,W/2,stripY,F(32*kf,600),"#ffcd6e","rgba(30,22,10,.86)","#b48228",20*kf);
  if(S0.source){x.direction="rtl";x.textAlign="left";x.textBaseline="middle";let sq=24*k,mw=W-40*k;x.font=F(sq,500);while(sq>12*k&&x.measureText(S0.source).width>mw){sq-=k;x.font=F(sq,500)}x.fillStyle="#96a5b6";x.fillText(S0.source,20*k,H-18*k)}
 }
 function uiScene(h,ctx){const p=ctx.get();
  h.innerHTML=`<label class="ds-lab">الشريط الثابت (بيظهر طول الوقت)</label><input id="gLb" class="ds-in" value="">
  <label class="ds-lab">المشهد (JSON): نقاط، مسارات، دوائر مدى، كروت</label><textarea id="gJs" class="ds-in" rows="12" style="direction:ltr;font-size:11px"></textarea>
  <div class="ds-note" id="gEr"></div><p class="ds-note">حدود الدول: Natural Earth (public domain). الأرقام والمسافات بتتحسب من الإحداثيات (haversine).</p>`;
  let S1;try{S1=JSON.parse(p.scene)}catch(e){S1={}}
  h.querySelector("#gLb").value=S1.label||"";h.querySelector("#gJs").value=JSON.stringify(S1,null,1);
  h.querySelector("#gLb").oninput=e=>{try{const o=JSON.parse(ctx.get().scene);o.label=e.target.value;ctx.set({scene:JSON.stringify(o)});h.querySelector("#gJs").value=JSON.stringify(o,null,1)}catch(_){}};
  h.querySelector("#gJs").oninput=e=>{try{JSON.parse(e.target.value);h.querySelector("#gEr").textContent="";ctx.set({scene:JSON.stringify(JSON.parse(e.target.value))})}catch(err){h.querySelector("#gEr").textContent="JSON فيه غلط: "+err.message}}}
 /* ===== وضع المسار والمكان: بحث بالاسم (Nominatim/OSM) + مسافات (خط مستقيم أو طريق عبر OSRM) ===== */
 const sleep=ms=>new Promise(r=>setTimeout(r,ms));
 const NOM="https://nominatim.openstreetmap.org/search";
 let NQ=Promise.resolve(),NLAST=0;const NC=new Map();
 function queued(url,gap){const run=async()=>{const w=gap-(Date.now()-NLAST);if(w>0)await sleep(w);NLAST=Date.now();const r=await fetch(url);if(!r.ok)throw new Error("HTTP "+r.status);return r.json()};
  const pr=NQ.then(run);NQ=pr.catch(()=>{});return pr}
 async function geocode(q,poly){q=String(q||"").trim();if(!q)throw new Error("اكتب اسم المكان");const key=(poly?"P|":"S|")+q;if(NC.has(key))return NC.get(key);
  const u=NOM+"?format=jsonv2&limit="+(poly?10:5)+"&accept-language=ar&q="+encodeURIComponent(q)+(poly?"&polygon_geojson=1&polygon_threshold=0":"");
  const a=await queued(u,1100);const out=a.map(o=>({name:o.display_name,short:(o.name||o.display_name.split(",")[0]),lon:+o.lon,lat:+o.lat,type:o.addresstype||o.type,bb:o.boundingbox?[+o.boundingbox[2],+o.boundingbox[0],+o.boundingbox[3],+o.boundingbox[1]]:null,rings:poly?gjRings(o.geojson):null,osm:o.osm_type+"/"+o.osm_id}));if(poly)out.forEach(c=>{c.raw=c.rings?c.rings.raw:0;c.pts=c.rings?c.rings.reduce((s,r)=>s+r.length,0):0});
  NC.set(key,out);return out}
 function dec(r,n){if(r.length<=n)return r;const k=r.length/n,o=[];for(let i=0;i<n;i++)o.push(r[Math.floor(i*k)]);o.push(r[r.length-1]);return o}
 function gjRings(g){if(!g)return null;let rs=[];if(g.type==="Polygon")rs=[g.coordinates[0]];else if(g.type==="MultiPolygon")rs=g.coordinates.map(p=>p[0]);else return null;
  rs=rs.filter(r=>r&&r.length>2).sort((a,b)=>b.length-a.length).slice(0,80);const raw=rs.reduce((s,r)=>s+r.length,0);
  const cap=Math.max(600,Math.floor(14000/Math.max(1,rs.length>6?rs.length/3:1)));
  const out=rs.map(r=>dec(r.map(q=>[+(+q[0]).toFixed(6),+(+q[1]).toFixed(6)]),r===rs[0]?6000:Math.min(cap,1500)));out.raw=raw;return out}
 const merY=la=>{const r=Math.max(-85,Math.min(85,la))*Math.PI/180;return Math.log(Math.tan(Math.PI/4+r/2))*180/Math.PI};
 const lerp=(a,b,f)=>a+(b-a)*f,sm=f=>f*f*(3-2*f);
 function legOf(p,i){const st=p.stops,a=[st[i].lon,st[i].lat],b=[st[i+1].lon,st[i+1].lat],L=p.legs&&p.legs[i];
  const ok=L&&Math.abs(L.a[0]-a[0])<1e-6&&Math.abs(L.a[1]-a[1])<1e-6&&Math.abs(L.b[0]-b[0])<1e-6&&Math.abs(L.b[1]-b[1])<1e-6;
  return{a,b,km:hav(a,b),geo:gc(a,b),kind:"line"}}
 function gc(a,b){const r=Math.PI/180,p1=a[1]*r,l1=a[0]*r,p2=b[1]*r,l2=b[0]*r,d=2*Math.asin(Math.sqrt(Math.sin((p2-p1)/2)**2+Math.cos(p1)*Math.cos(p2)*Math.sin((l2-l1)/2)**2));if(d<1e-6)return[a,b];const n=Math.max(2,Math.min(120,Math.ceil(d*6371/40))),o=[];for(let i=0;i<=n;i++){const f=i/n,A=Math.sin((1-f)*d)/Math.sin(d),B=Math.sin(f*d)/Math.sin(d),x=A*Math.cos(p1)*Math.cos(l1)+B*Math.cos(p2)*Math.cos(l2),y=A*Math.cos(p1)*Math.sin(l1)+B*Math.cos(p2)*Math.sin(l2),z=A*Math.sin(p1)+B*Math.sin(p2);let lo=Math.atan2(y,x)/r;if(o.length){const pv=o[o.length-1][0];while(lo-pv>180)lo-=360;while(lo-pv<-180)lo+=360}o.push([lo,Math.atan2(z,Math.hypot(x,y))/r])}o[0]=a;o[o.length-1]=[o[o.length-1][0],b[1]];return o}
 function polyLen(g){const c=[0];for(let i=1;i<g.length;i++)c.push(c[i-1]+Math.hypot(g[i][0]-g[i-1][0],(merY(g[i][1])-merY(g[i-1][1]))));return c}
 function ptAt(g,c,f){const T=c[c.length-1]*f;let i=1;while(i<c.length-1&&c[i]<T)i++;const s=c[i]-c[i-1]||1,q=Math.max(0,Math.min(1,(T-c[i-1])/s));return[lerp(g[i-1][0],g[i][0],q),lerp(g[i-1][1],g[i][1],q),i,q]}
 function nice(x){const e=Math.pow(10,Math.floor(Math.log10(x))),m=x/e;return(m<1.5?1:m<3.5?2:m<7.5?5:10)*e}
 const TCg={};let TREPAINT=0;
 function gtile(z,tx,ty){const n=Math.pow(2,z);tx=((tx%n)+n)%n;if(ty<0||ty>=n)return null;const key=z+"/"+tx+"/"+ty,c=TCg[key];if(c)return c===-1?null:(c.complete&&c.naturalWidth?c:null);
  const im=new Image();im.crossOrigin="anonymous";TCg[key]=im;im.onload=()=>{clearTimeout(TREPAINT);TREPAINT=setTimeout(()=>{try{window.STU&&STU.paint&&STU.paint()}catch(e){}},120)};im.onerror=()=>{TCg[key]=-1};im.src="https://tile.openstreetmap.org/"+key+".png";return null}
 function drawOsm(x,W,H,X,Y,warm){const s=X(1)-X(0),cx=(W/2-X(0))/s,cy=(Y(0)-H/2)/s;
  let z=Math.max(2,Math.min(17,Math.round(Math.log2(360*s/300))));
  const rng=z=>{const n=Math.pow(2,z),u=360/n;const lx0=cx-W/2/s,lx1=cx+W/2/s,my0=cy-H/2/s,my1=cy+H/2/s;return{n,u,tx0:Math.floor((lx0+180)/u),tx1:Math.floor((lx1+180)/u),ty0:Math.floor((180-my1)/u),ty1:Math.floor((180-my0)/u)}};
  let R=rng(z);while((R.tx1-R.tx0+1)*(R.ty1-R.ty0+1)>80&&z>2){z--;R=rng(z)}
  const tilePx=R.u*s;let miss=0;
  for(let tx=R.tx0;tx<=R.tx1;tx++)for(let ty=R.ty0;ty<=R.ty1;ty++){
   const px=X(tx*R.u-180),py=(cy-(180-ty*R.u))*s+H/2;let im=gtile(z,tx,ty),sx=0,sy=0,sw=256,sh=256;
   if(!im){miss++;for(let d=1;d<=3&&z-d>=0&&!im;d++){const f=Math.pow(2,d),a=gtile(z-d,Math.floor(tx/f),Math.floor(ty/f));if(a){im=a;sw=256/f;sh=256/f;sx=(tx%f+f)%f*sw;sy=(ty%f+f)%f*sh}}}
   if(im){try{x.drawImage(im,sx,sy,sw,sh,px,py,tilePx+1,tilePx+1)}catch(e){}}}
  window.__GEOMISS_LAST=miss;
  if(window.__EXPORTING&&miss)window.__GEOMISS=(window.__GEOMISS||0)+1;
  x.fillStyle="rgba(10,19,31,.28)";x.fillRect(0,0,W,H)}
 function warmOsm(pts,W,H){const key=pts.map(q=>q[0].toFixed(2)+q[1].toFixed(2)).join("|");if(window.__geoWarm===key)return;window.__geoWarm=key;let n=0;
  for(const z of [5,6,7,8,9,10]){for(const q of pts){const nn=Math.pow(2,z),tx=Math.floor((q[0]+180)/360*nn),my=merY(q[1]),ty=Math.floor((180-my)/360*nn);for(let dx=-1;dx<=1;dx++)for(let dy=-1;dy<=1;dy++){if(n++>260)return;gtile(z,tx+dx,ty+dy)}}}}
 /* أسماء الدول العربية للخريطة الأساسية — الخريطة كانت بتطلع سادة من غير أسماء،
    والاسم العربي بيفرّق كتير للمشاهد اللي بيتفرج مش بيقرا خرايط.
    المركز بيتحسب مرة واحدة وبيتخزن (مركز مساحة أكبر حلقة) عشان الرسم يفضل سريع. */
 const ARN={Egypt:"مصر","Saudi Arabia":"السعودية",Sudan:"السودان","South Sudan":"جنوب السودان",Libya:"ليبيا",Ethiopia:"إثيوبيا",Eritrea:"إريتريا",Djibouti:"جيبوتي",Somalia:"الصومال",Somaliland:"صوماليلاند",Kenya:"كينيا",Uganda:"أوغندا",Chad:"تشاد","Central African Republic":"أفريقيا الوسطى","Democratic Republic of the Congo":"الكونغو الديمقراطية",Yemen:"اليمن",Jordan:"الأردن",Israel:"إسرائيل",Palestine:"فلسطين",Lebanon:"لبنان",Syria:"سوريا",Iraq:"العراق",Iran:"إيران",Turkey:"تركيا",Greece:"اليونان",Cyprus:"قبرص","Northern Cyprus":"شمال قبرص"};
 const CCT={};
 function cCenter(c){
  if(CCT[c.n])return CCT[c.n];
  let best=null,ba=0;
  for(const r of c.r){let a=0,b=1e9,d=-1e9,e=1e9,f=-1e9;
   r.forEach(q=>{a=Math.max(a,(q[0]-r[0][0])*(q[1]-r[0][1]));b=Math.min(b,q[0]);d=Math.max(d,q[0]);e=Math.min(e,q[1]);f=Math.max(f,q[1])});
   const ar=(d-b)*(f-e);if(ar>ba){ba=ar;best={r,bb:[b,e,d,f]}}}
  if(!best){CCT[c.n]=null;return null}
  /* مركز المساحة (shoelace) على أكبر حلقة — أدق من مركز المستطيل */
  const r=best.r;let cx=0,cy=0,A=0;
  for(let i=0;i<r.length;i++){const p1=r[i],p2=r[(i+1)%r.length];const f2=(p1[0]*p2[1]-p2[0]*p1[1]);A+=f2;cx+=(p1[0]+p2[0])*f2;cy+=(p1[1]+p2[1])*f2}
  if(Math.abs(A)<1e-9){cx=(best.bb[0]+best.bb[2])/2;cy=(best.bb[1]+best.bb[3])/2}else{cx/=(3*A);cy/=(3*A)}
  /* مركز المساحة في مصر مثلًا بيقع في الصحرا الغربية. فلو مركز المستطيل جوه
     الدولة نفسها بنستخدمه — أقرب للنص البصري وأبعد عن الحدود */
  const bx=(best.bb[0]+best.bb[2])/2,by=(best.bb[1]+best.bb[3])/2;
  let inPoly=false;for(let i=0,j=r.length-1;i<r.length;j=i++){const xi=r[i][0],yi=r[i][1],xj=r[j][0],yj=r[j][1];if(((yi>by)!==(yj>by))&&(bx<(xj-xi)*(by-yi)/((yj-yi)||1e-12)+xi))inPoly=!inPoly}
  if(inPoly){cx=bx;cy=by}
  CCT[c.n]={lon:cx,lat:cy,bb:best.bb};return CCT[c.n];
 }
 /* النيل — مسار مبسّط من Natural Earth (rivers 10m) عشان مصر تتقري فورًا على الخريطة */
 const GEO_NILE_SEG=[[[32.879,23.988],[32.924,24.442],[32.878,24.49],[32.934,24.689],[32.865,24.905],[32.882,25.015],[32.836,25.105],[32.56,25.283],[32.554,25.424],[32.483,25.55],[32.682,25.775],[32.764,25.802],[32.729,25.882],[32.786,26.007],[32.763,26.112],[32.649,26.18],[32.266,26.03],[32.117,26.218],[32.016,26.181],[32.013,26.259],[31.824,26.413],[31.808,26.541],[31.704,26.544],[31.714,26.626],[31.636,26.65],[31.28,27.158],[31.115,27.202],[31.111,27.27],[31.035,27.284],[30.849,27.46],[30.886,27.801],[30.844,27.852],[30.837,28.038],[30.746,28.133],[30.741,28.322],[30.835,28.448],[30.837,28.627],[30.91,28.83],[31.221,29.233],[31.213,29.429],[31.304,29.669],[31.269,29.733],[31.289,29.885],[31.221,30.008],[31.237,30.124]],[[33.693,18.489],[33.688,18.691],[33.56,18.76],[33.562,19.179],[33.425,19.269],[33.351,19.444],[33.058,19.529],[32.87,19.436],[32.657,19.165],[32.509,19.148],[32.344,18.889],[32.192,18.892],[32.037,18.785],[32.046,18.619],[31.879,18.567],[31.778,18.366],[31.529,18.081],[31.207,17.984],[30.962,18.054],[30.769,18.169],[30.7,18.328],[30.703,18.468],[30.587,18.593],[30.485,18.86],[30.489,19.371],[30.366,19.773],[30.303,19.828],[30.336,19.882],[30.587,19.972],[30.587,20.272],[30.523,20.347],[30.388,20.362],[30.299,20.582],[30.37,20.717],[30.349,20.802],[30.567,20.858],[30.604,21.028],[30.714,21.092],[30.693,21.205],[30.973,21.381],[30.962,21.454],[31.091,21.609]],[[34.38,11.783],[34.305,12.137],[34.352,12.365],[34.147,12.515],[34.186,12.591],[34.137,12.654],[34.143,12.775],[34.039,12.893],[33.992,12.865],[34.021,12.928],[33.943,13.071],[33.972,13.16],[33.921,13.17],[33.951,13.237],[33.87,13.321],[33.715,13.322],[33.626,13.578],[33.57,13.594],[33.619,13.694],[33.551,13.751],[33.625,13.773],[33.544,13.832],[33.61,13.862],[33.585,13.962],[33.631,13.977],[33.612,14.037],[33.681,14.14],[33.61,14.211],[33.621,14.291],[33.549,14.35],[33.544,14.435],[33.459,14.5],[33.338,14.751],[33.307,14.743],[33.167,15.134],[33.003,15.286],[32.788,15.357],[32.575,15.619],[32.489,15.633]],[[37.387,11.634],[37.396,11.55],[37.615,11.488],[37.871,11.224],[38.28,11.155],[38.482,11.026],[38.526,10.776],[38.471,10.607],[38.498,10.371],[38.419,10.142],[38.246,10.117],[38.192,10.055],[37.703,9.843],[37.531,10.007],[37.368,10.063],[37.315,10.022],[37.289,10.095],[37.186,10.135],[37.181,10.262],[36.757,10.377],[36.554,10.379],[36.5,10.477],[36.433,10.446],[36.283,10.161],[35.979,10.138],[35.89,10.031],[35.728,10.049],[35.72,9.973],[35.67,9.963],[35.496,10.107],[35.351,10.149]],[[31.125,9.432],[31.42,9.343],[31.51,9.364],[31.613,9.448],[31.669,9.62],[31.976,9.768],[32.125,9.919],[32.283,10.185],[32.232,10.43],[32.109,10.451],[32.112,10.549],[32.647,11.034],[32.641,11.309],[32.769,11.728],[32.721,12.221],[32.797,12.496],[32.752,12.907],[32.81,13.037],[32.577,13.357],[32.613,13.626],[32.51,13.674],[32.472,13.794],[32.34,13.916],[32.159,14.379],[32.209,14.723],[32.424,14.962],[32.49,15.635]],[[31.148,6.83],[30.846,7.034],[30.54,7.509],[30.567,7.556],[30.494,7.657],[30.549,7.801],[30.384,8.116],[30.311,8.15],[30.36,8.46],[30.275,8.559],[30.309,8.685],[30.227,8.76],[30.254,8.794],[30.191,8.99],[30.358,9.2],[30.325,9.348],[30.488,9.528],[30.96,9.514],[31.125,9.432]],[[32.49,15.635],[32.55,15.883],[32.54,16.138],[32.608,16.251],[32.863,16.499],[32.995,16.548],[33.127,16.535],[33.279,16.66],[33.599,16.765],[33.73,16.964],[33.702,17.104],[33.753,17.294],[33.975,17.613],[33.989,17.806],[33.928,18.265],[33.897,18.317],[33.817,18.318],[33.751,18.462],[33.693,18.489]],[[32.879,23.988],[32.863,23.894],[32.918,23.749],[32.856,23.539],[32.943,23.307],[32.801,23.197],[32.592,22.91],[32.571,22.772],[32.373,22.62],[32.292,22.634],[32.185,22.751],[31.994,22.682],[31.861,22.474],[31.419,22.15],[31.317,21.88],[31.091,21.609]],[[35.351,10.149],[35.288,10.468],[35.135,10.617],[35.201,10.893],[35.166,11.003],[35.193,11.108],[35.065,11.233],[34.778,11.296]],[[34.38,11.783],[34.419,11.591],[34.778,11.296]],[[33.693,18.489],[33.693,18.49]],[[33.791,18.352],[33.693,18.489]]];
 function drawBase(x,W,H,k,X,Y,sp,avoid){x.fillStyle="#0a131f";x.fillRect(0,0,W,H);
  if(window.GEO_NE&&!window.__NOC)for(const c of GEO_NE){x.fillStyle="#2b4459";x.strokeStyle="#7ba3c7";x.lineWidth=1.9*k;x.lineJoin="round";for(const r of c.r){x.beginPath();r.forEach((q,i)=>i?x.lineTo(X(q[0]),Y(q[1])):x.moveTo(X(q[0]),Y(q[1])));x.closePath();x.fill();x.stroke()}}
  /* النيل: خط أزرق رفيع فوق الأرض وتحت الأسماء */
  if(!window.__NONILE){x.save();x.strokeStyle="rgba(95,168,216,.9)";x.lineWidth=Math.max(1.1,3.4*k);x.lineJoin="round";x.lineCap="round";x.beginPath();
   for(const sg of GEO_NILE_SEG){sg.forEach((q,i)=>i?x.lineTo(X(q[0]),Y(q[1])):x.moveTo(X(q[0]),Y(q[1])))}x.stroke();x.restore()}
  /* أسماء الدول — بتترسم قبل أي حاجة تانية، وبتتخطى لو مش داخلة أو هتتراكب */
  if(window.GEO_NE&&!window.__NON&&!window.__NOG){const taken=(avoid||[]).slice();
   for(const c of GEO_NE){const nm=ARN[c.n];if(!nm)continue;const ct=cCenter(c);if(!ct)continue;
    const bx0=X(ct.bb[0]),bx1=X(ct.bb[2]),by0=Y(ct.bb[3]),by1=Y(ct.bb[1]);
    const bw=bx1-bx0,bh=by1-by0;if(bw<70*k||bh<44*k)continue;
    const px=X(ct.lon),py=Y(ct.lat);if(px<-40*k||px>W+40*k||py<20*k||py>H-20*k)continue;
    const sz=Math.max(17*k,Math.min(34*k,bw*.055));x.font=F(sz,600);x.direction="rtl";x.textAlign="center";x.textBaseline="middle";
    const tw=x.measureText(nm).width,hh=sz*1.25,r=[px-tw/2-8*k,py-hh/2-4*k,px+tw/2+8*k,py+hh/2+4*k];
    if(r[0]<6*k||r[2]>W-6*k||r[1]<6*k||r[3]>H-6*k)continue;
    if(taken.some(q=>r[0]<q[2]&&r[2]>q[0]&&r[1]<q[3]&&r[3]>q[1]))continue;
    taken.push(r);
    x.fillStyle="rgba(0,0,0,.55)";for(const[a,b2] of [[-1,0],[1,0],[0,-1],[0,1]])x.fillText(nm,px+a,py+b2);
    x.fillStyle="#93a8bd";x.fillText(nm,px,py)}
  }
  if(window.__NOG)return;const st=nice(sp/6);x.strokeStyle="rgba(120,150,180,.12)";x.lineWidth=1*k;x.beginPath();const lo0=Math.floor((-180)/st)*st;
  for(let lo=Math.floor((vx0(X,W))/st)*st;lo<=vx1(X,W);lo+=st){x.moveTo(X(lo),0);x.lineTo(X(lo),H)}
  for(let la=Math.floor(vlat(Y,H,1)/st)*st;la<=vlat(Y,0,1);la+=st){x.moveTo(0,Y(la));x.lineTo(W,Y(la))}x.stroke()}
 // عكس الإسقاط التقريبي لخطوط الشبكة
 function vx0(X,W){return invX(X,0)}function vx1(X,W){return invX(X,W)}
 function invX(X,px){const a=X(0),b=X(1);return(px-a)/(b-a)}
 function vlat(Y,py){const my=(py-Y(0))/(Y(1)-Y(0));return mlat(my)}
 function mlat(my){return(2*Math.atan(Math.exp(my*Math.PI/180))-Math.PI/2)*180/Math.PI}
 function mkProj(W,H,cx,cy,sp){const s=W/sp;return{X:lo=>(lo-cx)*s+W/2,Y:la=>(cy-merY(la))*s+H/2,s}}
 function fitView(pts,W,H,pad){let x0=1e9,x1=-1e9,y0=1e9,y1=-1e9;for(const q of pts){x0=Math.min(x0,q[0]);x1=Math.max(x1,q[0]);const m=merY(q[1]);y0=Math.min(y0,m);y1=Math.max(y1,m)}
  const sp=Math.max(.04,(x1-x0)*pad,(y1-y0)*pad*W/H);return{cx:(x0+x1)/2,cy:(y0+y1)/2+(y1-y0)*.12,sp}}
 function fitT(x,txt,font,px,maxW,cx,cy,col){let q=px;x.font=font(q);while(q>12&&x.measureText(txt).width>maxW){q-=2;x.font=font(q)}x.fillStyle=col;x.fillText(txt,cx,cy)}
 function chipC(x,txt,cx,cy,px,fg,k){chip(x,txt,cx,cy,F(px*k,800),fg||"#fff","rgba(16,26,38,.92)","#5a7896",18*k)}
 function renderRoute(cv,p,t){const x=cv.getContext("2d"),W=cv.width,H=cv.height,k=H/1080;x.setTransform(1,0,0,1,0,0);x.clearRect(0,0,W,H);
  const st=(p.stops||[]).filter(s=>s.lon!=null&&s.lat!=null);const dur=p.dur||12;
  if(st.length<2){x.fillStyle="#0a131f";x.fillRect(0,0,W,H);x.fillStyle="#cdd8e4";x.font=F(40*k,700);x.textAlign="center";x.textBaseline="middle";x.direction="rtl";x.fillText("حط محطتين على الأقل وحدّدهم",W/2,H/2);return}
  const pp=Object.assign({},p,{stops:st}),legs=[];for(let i=0;i<st.length-1;i++)legs.push(legOf(pp,i));
  const cums=legs.map(l=>polyLen(l.geo)),tot=legs.reduce((s,l)=>s+l.km,0),kinds=new Set(legs.map(l=>l.kind));
  const t0=.6,t1=(p.drawDur>0)?t0+Math.max(.5,p.drawDur/Math.max(.25,p.drawSp||1)):Math.max(t0+1,dur-1.2),u=sm(prog(t,t0,t1)),D=u*tot;
  // أي مرحلة وأي جزء
  let acc=0,li=0,lf=0;for(let i=0;i<legs.length;i++){if(D<=acc+legs[i].km||i===legs.length-1){li=i;lf=Math.max(0,Math.min(1,(D-acc)/legs[i].km));break}acc+=legs[i].km}
  const done=D>=tot-1e-9,allPts=[];legs.forEach(l=>l.geo.forEach(q=>allPts.push(q)));
  const fit=fitView(allPts,W,H,1.9);const head=ptAt(legs[li].geo,cums[li],lf);
  let cam=fit;if(p.cam==="follow"){const ext=legs.map(l=>{const f=fitView(l.geo,W,H,1);return f.sp});const avg=ext.reduce((a,b)=>a+b,0)/ext.length;const fsp=Math.max(.04,Math.min(fit.sp,avg*1.6));
   const fol={cx:head[0],cy:merY(head[1]),sp:fsp};const b1=sm(prog(t,t0,t0+1.2))*(1-sm(prog(t,dur-1.2,dur-.2)));
   cam={cx:lerp(fit.cx,fol.cx,b1),cy:lerp(fit.cy,fol.cy,b1),sp:Math.exp(lerp(Math.log(fit.sp),Math.log(fol.sp),b1))}}
  const P0=mkProj(W,H,cam.cx,cam.cy,cam.sp),X=P0.X,Y=P0.Y;
  x.globalAlpha=1;
  /* مستطيل كارت المسافة: أسماء الدول ما تترسمش تحته عشان ما تبانش مقطوعة */
  const cw0=Math.min(W*.94,1100*k),ch0=(legs.length>1?200:160)*k,cardR=[W/2-cw0/2-8*k,30*k-8*k,W/2+cw0/2+8*k,30*k+ch0+8*k];
  drawBase(x,W,H,k,X,Y,cam.sp,[cardR]);if(p.base==="osm"){if(p.cam==="follow"||1)warmOsm(allPts.filter((q,i)=>i%Math.ceil(allPts.length/30)===0),W,H);drawOsm(x,W,H,X,Y)}
  x.lineCap="round";x.lineJoin="round";
  // مراحل
  for(let i=0;i<legs.length;i++){const l=legs[i],g=l.geo,c=cums[i];const f=i<li?1:i===li?lf:0;if(f<=0)continue;
   const pts=[];const e=ptAt(g,c,f);for(let j=0;j<e[2];j++)pts.push(g[j]);pts.push([e[0],e[1]]);
   for(const[w,col,ds] of [[16*k,"rgba(6,12,22,.9)",0],[8*k,"#ffc442",1]]){x.strokeStyle=col;x.lineWidth=w;x.setLineDash(ds&&l.kind==="line"?[22*k,20*k]:[]);x.lineCap=ds&&l.kind==="line"?"butt":"round";x.beginPath();pts.forEach((q,j)=>j?x.lineTo(X(q[0]),Y(q[1])):x.moveTo(X(q[0]),Y(q[1])));x.stroke()}x.setLineDash([])}
  // محطات
  const many=st.length>12;
  for(let i=0;i<st.length;i++){const reached=i===0||i===st.length-1||i<=li||(done)||(i===li+1&&lf>=.999);if(!reached)continue;const px=X(st[i].lon),py=Y(st[i].lat);
   x.fillStyle=i===0?"#34d399":i===st.length-1?"#e85046":"#e6ecf4";x.strokeStyle="#0a131f";x.lineWidth=2.5*k;x.beginPath();x.arc(px,py,(many?7:10)*k,0,7);x.fill();x.stroke();
   if(!many||i===0||i===st.length-1){chipC(x,AD(st[i].name||st[i].q||""),px,py-34*k,many?28:32,"#fff",k)}}
  // رأس المسار
  if(!done){const px=X(head[0]),py=Y(head[1]);x.fillStyle="#ffc442";x.strokeStyle="#fff";x.lineWidth=2.5*k;x.beginPath();x.arc(px,py,8*k,0,7);x.fill();x.stroke()}
  // مسافة كل مرحلة بعد ما تخلص
  if(legs.length<=12)for(let i=0;i<legs.length;i++){if(i>=li&&!(done)&&!(i===li&&lf>=1))continue;const m=ptAt(legs[i].geo,cums[i],.5);if(legs.length===1&&!done)continue;chipC(x,AR(legs[i].km)+" كم",X(m[0]),Y(m[1])+30*k,26,"#ffd65a",k)}
  // العدّاد
  const cnt=p.cnt==="sec"?(1-sm(prog(t,(p.cntSec||5),(p.cntSec||5)+.4)))*sm(prog(t,0,.3)):sm(prog(t,0,.3));
  if(cnt>.01&&p.cnt!=="off"){x.save();x.globalAlpha=cnt;{const cs=Math.max(.4,Math.min(2.2,p.cardS||1)),cyC=(30+(legs.length>1?100:80))*k;x.translate(W/2+(p.cardDx||0)*W,cyC+(p.cardDy||0)*H);x.scale(cs,cs);x.translate(-W/2,-cyC)}const lab="مسافة خط الطيران (أقصر مسافة على سطح الأرض)";
   const cw=Math.min(W*.94,1100*k),ch=(legs.length>1?200:160)*k,cx0=W/2-cw/2,cy0=30*k,mw=cw-50*k;
   x.fillStyle="#0e1622";x.strokeStyle="#2b3d54";x.lineWidth=2;x.beginPath();x.roundRect(cx0,cy0,cw,ch,18*k);x.fill();x.stroke();x.fillStyle="#ffc442";x.fillRect(cx0+cw-8*k,cy0+12*k,8*k,ch-24*k);
   x.direction="rtl";x.textAlign="center";x.textBaseline="middle";const F8=q=>F(q*k,800),F6=q=>F(q*k,600),F7=q=>F(q*k,700);
   fitT(x,AR(Math.round(D))+" كم",F8,70,mw,W/2,cy0+60*k,"#ffc442");
   fitT(x,lab+(legs.length>1?" • الإجمالي "+AR(tot)+" كم":""),F6,26,mw,W/2,cy0+112*k,"#9fb0c3");
   if(legs.length>1){const a=st[Math.min(li,st.length-2)],b=st[Math.min(li+1,st.length-1)];fitT(x,AD("المرحلة "+(li+1)+" من "+legs.length+": "+(a.name||a.q)+" ← "+(b.name||b.q)+" • "+Math.round(legs[li].km)+" كم"),F7,28,mw,W/2,cy0+156*k,"#cdd8e4")}
   else fitT(x,AD((st[0].name||st[0].q)+" ← "+(st[1].name||st[1].q)),F7,30,mw,W/2,cy0+138*k,"#cdd8e4");
   x.restore()}
  if(p.base==="osm"){x.fillStyle="rgba(10,19,31,.82)";x.fillRect(0,H-36*k,W,36*k)}x.font=F(22*k,500);x.direction="rtl";x.textAlign="left";x.textBaseline="middle";x.fillStyle="#96a5b6";x.fillText("بيانات الخريطة: © مساهمو OpenStreetMap (ODbL) • الحدود: Natural Earth",20*k,H-16*k)}
 function renderPlace(cv,p,t){const x=cv.getContext("2d"),W=cv.width,H=cv.height,k=H/1080;x.setTransform(1,0,0,1,0,0);x.clearRect(0,0,W,H);const pl=(p.place&&!p.place.rings&&p.ringKm>0)?Object.assign({},p.place,{rings:[ring([p.place.lon,p.place.lat],p.ringKm)],bb:null}):p.place;
  if(!pl||pl.lon==null){x.fillStyle="#0a131f";x.fillRect(0,0,W,H);x.fillStyle="#cdd8e4";x.font=F(40*k,700);x.textAlign="center";x.textBaseline="middle";x.direction="rtl";x.fillText("اكتب اسم المكان وحدّده",W/2,H/2);return}
  const pts=[];if(pl.rings)pl.rings.forEach(r=>r.forEach(q=>pts.push(q)));else if(pl.bb){pts.push([pl.bb[0],pl.bb[1]],[pl.bb[2],pl.bb[3]])}else pts.push([pl.lon,pl.lat]);
  const fit=fitView(pts,W,H,1.7),z=sm(prog(t,.2,2));const sp=Math.exp(lerp(Math.log(fit.sp*3),Math.log(fit.sp),z));
  const cx=lerp(pl.lon,fit.cx,z),cy=lerp(merY(pl.lat),fit.cy,z);const P0=mkProj(W,H,cx,cy,sp),X=P0.X,Y=P0.Y;
  drawBase(x,W,H,k,X,Y,sp);if(p.base==="osm")drawOsm(x,W,H,X,Y);const a=sm(prog(t,1.2,2.4));
  if(pl.rings){x.lineJoin="round";for(const r of pl.rings){x.beginPath();r.forEach((q,i)=>i?x.lineTo(X(q[0]),Y(q[1])):x.moveTo(X(q[0]),Y(q[1])));x.closePath();x.fillStyle=`rgba(255,196,66,${.26*a})`;x.fill();x.strokeStyle=`rgba(255,196,66,${a})`;x.lineWidth=4*k;x.stroke()}}
  else if(pl.bb){x.strokeStyle=`rgba(255,196,66,${a})`;x.lineWidth=3*k;x.setLineDash([12*k,8*k]);x.strokeRect(X(pl.bb[0]),Y(pl.bb[3]),X(pl.bb[2])-X(pl.bb[0]),Y(pl.bb[1])-Y(pl.bb[3]));x.setLineDash([])}
  const px=X(pl.lon),py=Y(pl.lat),pa=sm(prog(t,.8,1.6));x.fillStyle="#e85046";x.strokeStyle="#fff";x.lineWidth=3*k;x.beginPath();x.arc(px,py,(10+8*(1-pa))*k,0,7);x.fill();x.stroke();
  chipC(x,AD(pl.name||pl.q||""),px,py-46*k,40,"#fff",k);
  if(p.base==="osm"){x.fillStyle="rgba(10,19,31,.82)";x.fillRect(0,H-36*k,W,36*k)}x.font=F(22*k,500);x.direction="rtl";x.textAlign="left";x.textBaseline="middle";x.fillStyle="#96a5b6";x.fillText("بيانات الخريطة: © مساهمو OpenStreetMap (ODbL) • الحدود: Natural Earth"+(pl.rings?"":" • مفيش حدود منطقة للمكان ده (نقطة فقط)"),20*k,H-16*k)}
 function render(cv,p,t){const g0=cv.getContext('2d');g0.globalAlpha=1;g0.setLineDash([]);g0.shadowColor='transparent';g0.globalCompositeOperation='source-over';g0.filter='none';const m=p.mode;if(m==="route"&&p.stops)return renderRoute(cv,p,t);if(m==="place")return renderPlace(cv,p,t);return renderScene(cv,p,t)}
 function ui(h,ctx){const p0=ctx.get(),mode=p0.mode||"scene";
  h.innerHTML=`<div style="display:flex;gap:6px;margin-bottom:8px"><button class="ds-btn" data-m="route">مسار (من/إلى + محطات)</button><button class="ds-btn" data-m="place">مكان واحد</button><button class="ds-btn" data-m="scene">JSON متقدم</button></div><div id="gBody"></div>`;
  h.querySelectorAll("[data-m]").forEach(b=>{b.style.cssText="flex:1;padding:8px 4px;font-size:12px;border-radius:8px;border:1px solid "+(b.dataset.m===mode?"#ffc442":"#2b3d54")+";background:"+(b.dataset.m===mode?"#2a2410":"#121c2a")+";color:#e4eaf2;cursor:pointer";
   b.onclick=()=>{ctx.set({mode:b.dataset.m});ui(h,ctx)}});
  {const bs=document.createElement("div");bs.innerHTML=`<label class="ds-lab">الخريطة الأساسية</label><select class="ds-in" id="gBase" style="width:100%"><option value="ne">مسطحة خفيفة (حدود الدول، بدون نت)</option><option value="osm">تفاصيل OpenStreetMap (شوارع ومدن وأسماء، محتاجة نت)</option></select>`;h.insertBefore(bs,h.querySelector("#gBody"));const sel=bs.querySelector("#gBase");sel.value=p0.base||"ne";sel.onchange=()=>ctx.set({base:sel.value})}
  const body=h.querySelector("#gBody");
  if(mode==="scene"){const d=document.createElement("div");body.appendChild(d);uiScene(d,ctx);return}
  const msg=document.createElement("div");msg.className="ds-note";msg.style.cssText="min-height:18px;margin:6px 0";
  if(mode==="route"){uiRoute(body,ctx,msg);uiExtra(body,ctx,false)}else uiPlace(body,ctx,msg);body.appendChild(msg);
  const nt=document.createElement("p");nt.className="ds-note";nt.textContent="البحث بالاسم: Nominatim (OpenStreetMap) بحد طلب واحد في الثانية، والمسافة بالخط المستقيم (الدائرة العظمى) محسوبة من الإحداثيات، مش طريق. © مساهمو OpenStreetMap (ODbL). حدود الدول: Natural Earth.";body.appendChild(nt)}
 function inp(v,ph){const i=document.createElement("input");i.className="ds-in";i.value=v||"";i.placeholder=ph||"";i.style.cssText="width:100%;box-sizing:border-box";return i}
 function btn(t,fn){const b=document.createElement("button");b.textContent=t;b.style.cssText="padding:8px 10px;font-size:12px;border-radius:8px;border:1px solid #2b3d54;background:#121c2a;color:#e4eaf2;cursor:pointer";b.onclick=fn;return b}
 function lab(t){const l=document.createElement("label");l.className="ds-lab";l.textContent=t;return l}
 function uiRoute(B,ctx,msg){const get=()=>ctx.get();let stops=(get().stops||[]).map(s=>Object.assign({},s));
  const list=document.createElement("div");B.appendChild(list);
  const save=(rebuild)=>{ctx.set({stops:stops.map(s=>Object.assign({},s))});if(rebuild)draw()};
  function draw(){list.innerHTML="";stops.forEach((s,i)=>{const row=document.createElement("div");row.style.cssText="margin:6px 0;padding:6px;border:1px solid #2b3d54;border-radius:8px";
    const lb=lab(i===0?"من":i===stops.length-1&&stops.length>1?"إلى":"محطة "+(i+1));const ip=inp(s.q,"اسم المكان (عربي أو إنجليزي)");
    const st=document.createElement("div");st.className="ds-note";st.style.margin="4px 0";st.textContent=s.lon!=null?"✔ "+(s.full||s.name||""):"لسه متحددش";
    ip.oninput=()=>{s.q=ip.value;s.lon=s.lat=null;s.name=ip.value;s.cand=null;st.textContent="لسه متحددش";ctx.set({stops:stops.map(z=>Object.assign({},z)),legs:null})};
    ip.onkeydown=e=>{if(e.key==="Enter")one(i)};
    const bs=document.createElement("div");bs.style.cssText="display:flex;gap:6px";bs.append(btn("حدّد",()=>one(i)),btn("حذف",()=>{if(stops.length>2){stops.splice(i,1);save(true)}else msg.textContent="لازم محطتين على الأقل"}));
    row.append(lb,ip,st);if(s.cand&&s.cand.length>1){const sel=document.createElement("select");sel.className="ds-in";sel.style.width="100%";s.cand.forEach((c,j)=>{const o=document.createElement("option");o.value=j;o.textContent=c.name.slice(0,70);sel.appendChild(o)});sel.value=s.ci||0;
     sel.onchange=()=>{const c=s.cand[+sel.value];s.ci=+sel.value;s.lon=c.lon;s.lat=c.lat;s.name=(s.q||c.short);s.full=c.name;st.textContent="✔ "+c.name;ctx.set({stops:stops.map(z=>Object.assign({},z)),legs:null})};row.appendChild(sel)}
    row.appendChild(bs);list.appendChild(row)})}
  async function one(i){const s=stops[i];msg.textContent="بدور على «"+s.q+"»…";try{const r=await geocode(s.q,false);if(!r.length){msg.textContent="مفيش نتيجة لـ «"+s.q+"». جرّب اسم تاني أو أضف المحافظة/الدولة.";return}
    const c=r[0];s.cand=r.map(z=>({name:z.name,short:z.short,lon:z.lon,lat:z.lat}));s.ci=0;s.lon=c.lon;s.lat=c.lat;s.name=(s.q||c.short);s.full=c.name;ctx.set({stops:stops.map(z=>Object.assign({},z)),legs:null});draw();msg.textContent="اتحدد: "+c.name+(r.length>1?" (فيه "+r.length+" نتايج، اختار من القايمة لو غلط)":"")}catch(e){msg.textContent="فشل البحث: "+e.message}}
  const add=btn("+ محطة",()=>{if(stops.length>=50)return msg.textContent="الحد الأقصى 50 محطة";stops.push({q:"",lon:null,lat:null,name:""});save(true)});
  const all=btn("حدّد كل المحطات",async()=>{for(let i=0;i<stops.length;i++)if(stops[i].lon==null&&stops[i].q.trim())await one(i);msg.textContent="خلصت الأماكن"});
  const camSel=document.createElement("select");camSel.className="ds-in";camSel.innerHTML='<option value="fit">الكاميرا: تبعد وتشوف المنطقة كلها</option><option value="follow">الكاميرا: تتبع المسار</option>';camSel.value=get().cam||"fit";camSel.onchange=()=>ctx.set({cam:camSel.value});
  const cntSel=document.createElement("select");cntSel.className="ds-in";cntSel.innerHTML='<option value="all">العدّاد: طول الفيديو</option><option value="sec">العدّاد: مدة محددة</option><option value="off">العدّاد: مخفي</option>';cntSel.value=get().cnt||"all";
  const cs=inp(String(get().cntSec||5),"ثواني");cs.type="number";cs.min=1;cs.style.width="90px";cs.style.display=cntSel.value==="sec"?"":"none";cntSel.onchange=()=>{ctx.set({cnt:cntSel.value});cs.style.display=cntSel.value==="sec"?"":"none"};cs.oninput=()=>ctx.set({cntSec:Math.max(1,+cs.value||5)});
  const top=document.createElement("div");top.style.cssText="display:flex;gap:6px;flex-wrap:wrap;margin:6px 0";top.append(add,all);
  draw();B.append(top,camSel,cntSel,cs);[camSel,cntSel].forEach(e=>e.style.cssText+=";margin-top:6px;width:100%;box-sizing:border-box")}
 function uiExtra(B,ctx,hasSpeed){const p=ctx.get();const wrap=document.createElement("div");wrap.style.cssText="margin-top:8px;padding:6px;border:1px solid #2b3d54;border-radius:8px";
  const sl=(k,lbl,mn,mx,st,def,fmt)=>{const l=lab(lbl);const sp=document.createElement("span");sp.style.cssText="margin-inline-start:6px;color:#ffc442";const v=p[k]==null?def:p[k];sp.textContent=fmt?fmt(v):v;l.appendChild(sp);const r=document.createElement("input");r.type="range";r.min=mn;r.max=mx;r.step=st;r.value=v;r.style.width="100%";r.oninput=()=>{sp.textContent=fmt?fmt(+r.value):r.value;ctx.set({[k]:+r.value})};wrap.append(l,r)};
  const h=document.createElement("div");h.className="ds-note";h.textContent="صندوق الوصف (المسافة/الاسم)";wrap.appendChild(h);
  sl("cardS","حجم الصندوق",.4,2.2,.05,1,v=>Math.round(v*100)+"%");sl("cardDx","مكانه أفقي (يمين/شمال)",-.5,.5,.01,0,v=>Math.round(v*100));sl("cardDy","مكانه رأسي (فوق/تحت)",-.05,.85,.01,0,v=>Math.round(v*100));
  const h2=document.createElement("div");h2.className="ds-note";h2.style.marginTop="8px";h2.textContent="رسم المسار";wrap.appendChild(h2);
  const l=lab("مدة رسم المسار بالثواني (٠ = تلقائي)");const ip=inp(String(p.drawDur||0),"ثواني");ip.type="number";ip.min=0;ip.max=120;ip.step=.5;ip.oninput=()=>ctx.set({drawDur:Math.max(0,parseFloat(ip.value)||0)});wrap.append(l,ip);
  if(!hasSpeed)sl("drawSp","سرعة الرسم",.25,4,.05,1,v=>"×"+v);
  B.appendChild(wrap)}
 const LV=[["all","كل المستويات"],["country","دولة"],["state","محافظة/إقليم"],["city","مدينة/مركز"],["district","حي/منطقة"],["village","قرية"],["other","أخرى (شارع/مبنى...)"]];
 const lvOf=t=>/^country$/.test(t)?"country":/state|region|province|governorate/.test(t)?"state":/^(city|town|county|municipality)$/.test(t)?"city":/suburb|district|quarter|neighbourhood|borough|city_district/.test(t)?"district":/village|hamlet|isolated/.test(t)?"village":"other";
 const LVN={country:"دولة",state:"محافظة",city:"مدينة",district:"حي",village:"قرية",other:"أخرى"};
 function uiPlace(B,ctx,msg){const get=()=>ctx.get(),pl=get().place||{};B.appendChild(lab("اسم المكان: دولة، محافظة، مدينة، حي، قرية…"));const ip=inp(pl.q,"مثال: طنطا أو قرية ميت أبو الكوم");B.appendChild(ip);
  const st=document.createElement("div");st.className="ds-note";const info=c=>c.rings?"حدود حقيقية من OSM: "+c.pts+" نقطة"+(c.raw&&c.raw>c.pts?" (من "+c.raw+")":""):"نقطة بس (OSM مفيهوش حدود لشكل ده)";
  st.textContent=pl.lon!=null?"✔ "+(pl.full||pl.name)+(pl.rings?" • "+pl.rings.reduce((s,r)=>s+r.length,0)+" نقطة":""):"لسه متحددش";B.appendChild(st);let cands=[];const selw=document.createElement("div");B.appendChild(selw);
  const apply=c=>{ctx.set({place:{q:ip.value,name:ip.value.trim()||c.short,full:c.name,lon:c.lon,lat:c.lat,bb:c.bb,rings:c.rings,lvl:lvOf(c.type),osm:c.osm}});st.textContent="✔ "+c.name+" • "+LVN[lvOf(c.type)]+" • "+info(c)};
  const lvSel=document.createElement("select");lvSel.className="ds-in";lvSel.style.cssText="width:100%;margin-top:6px";lvSel.innerHTML=LV.map(o=>`<option value="${o[0]}">${o[1]}</option>`).join("");
  const show=()=>{selw.innerHTML="";const f=cands.filter(c=>lvSel.value==="all"||lvOf(c.type)===lvSel.value);if(!f.length){selw.textContent="مفيش نتيجة بالمستوى ده، اختار «كل المستويات».";return}
   const sel=document.createElement("select");sel.className="ds-in";sel.style.cssText="width:100%;margin-top:6px";f.forEach((c,j)=>{const o=document.createElement("option");o.value=j;o.textContent=LVN[lvOf(c.type)]+" • "+c.name.slice(0,60)+(c.rings?" ◻ "+c.pts:" ●");sel.appendChild(o)});sel.onchange=()=>apply(f[+sel.value]);selw.appendChild(sel);apply(f[0])};
  lvSel.onchange=show;B.appendChild(lab("المستوى (لو الاسم له أكتر من نتيجة)"));B.appendChild(lvSel);
  const go=async()=>{msg.textContent="بدور وبجيب حدود المكان…";try{cands=await geocode(ip.value,true);if(!cands.length){msg.textContent="مفيش نتيجة. جرّب اسم تاني.";return}
    const pr=c=>({country:0,state:0,city:0,district:1,village:1,other:3})[lvOf(c.type)];cands=cands.map((c,i)=>[c,i]).sort((a,b)=>(pr(a[0])-pr(b[0]))||((b[0].rings?1:0)-(a[0].rings?1:0))||(a[1]-b[1])).map(a=>a[0]);show();msg.textContent="اتحدد ("+cands.length+" نتيجة). ◻ = ليه حدود بعدد النقط، ● = نقطة بس."}catch(e){msg.textContent="فشل البحث: "+e.message}};
  ip.onkeydown=e=>{if(e.key==="Enter")go()};const b=btn("حدّد المكان",go);b.style.marginTop="6px";B.appendChild(b);
  const rl=lab("لو مفيش حدود: دايرة تقريبية بنصف قطر (كم، ٠ = بدون) — مش شكل حقيقي");B.appendChild(rl);const ri=inp(String(get().ringKm||0),"كم");ri.type="number";ri.min=0;ri.step=.1;ri.oninput=()=>ctx.set({ringKm:Math.max(0,parseFloat(ri.value)||0)});B.appendChild(ri)}
 STC.reg({id:ID,name:"خريطة تحليل",cat:"خرائط",icon:IG("compass",16),
  desc:"خريطة بحدود دول، مسارات بعدّاد كم، دوائر مدى، وكروت تحليل",
  help:"اكتب اسم مكان من/إلى (أو أكتر من محطة لحد 50) أو مكان واحد، والخريطة بتحدده والعدّاد بيحسب المسافة. الـJSON القديم لسه موجود في تبويب «JSON متقدم».",
  defaults:()=>JSON.parse(JSON.stringify(DEF)),size:p=>({w:p.w,h:p.h}),render,ui,destroy(){}});
 window.GEO_SCENE_DEFAULT=SCENE;
 window.GEOX={ring,geocode,uiRoute,uiPlace,uiExtra,gc,hav,AR,btn,inp,lab};
})();
