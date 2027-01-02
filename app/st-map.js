/* ==========================================================
   st-map.js — مسار الحركة على خريطة حقيقية
   بلاطات OpenStreetMap (© OpenStreetMap contributors) بترسم على
   كانفس بالـWeb Mercator، فوقها خط المسار والمحطات ومركبة متحركة
   وكاميرا بتتبع المركبة. لو مفيش إنترنت: شبكة بديلة + تنبيه واضح.
   ========================================================== */
(function(){
 const ID="map";
 const DEF={w:1080,h:1080,zoom:11,route:"30.0444,31.2357 القاهرة\n30.0626,31.2497 وسط البلد\n30.0768,31.2336 الزمالك\n30.0459,31.2243 الجيزة",
  c1:"#6c8cff",c2:"#ff7ab6",bg:"#0b1020",fg:"#eef1ff",speed:.55,marker:1,label:1,
  vehicle:"plane",trail:1,dur:10,zoomOut:.85,mode:"route",cam:"fit",cnt:"all",cntSec:5,ls:"solid",
  stops:[{q:"القاهرة",lon:31.2357,lat:30.0444,name:"القاهرة"},{q:"الإسكندرية",lon:29.9187,lat:31.2001,name:"الإسكندرية"}],place:null};

 const TC={};let LOADED=0,FAILED=0;
 function merc(lat,lon,z){
  const s=256*Math.pow(2,z), x=(lon+180)/360*s;
  const sy=Math.sin(lat*Math.PI/180);
  const y=(.5-Math.log((1+sy)/(1-sy))/(4*Math.PI))*s;
  return [x,y];
 }
 function parse(str){
  const out=[];
  String(str||"").split("\n").forEach(l=>{
   const m=l.trim().match(/^(-?[\d.]+)\s*,\s*(-?[\d.]+)\s*(.*)$/);
   if(m)out.push({lat:parseFloat(m[1]),lon:parseFloat(m[2]),n:(m[3]||"").trim()});
  });
  return out.length>=2?out:[{lat:30.0444,lon:31.2357,n:"القاهرة"},{lat:30.0768,lon:31.2336,n:"الزمالك"}];
 }
 function tile(z,x,y,cb){
  const key=z+"/"+x+"/"+y;
  if(TC[key]){cb(TC[key]);return}
  const im=new Image();im.crossOrigin="anonymous";
  im.onload=()=>{TC[key]=im;LOADED++;cb(im)};
  im.onerror=()=>{TC[key]=-1;FAILED++;cb(null)};
  im.src="https://tile.openstreetmap.org/"+key+".png";
 }
 const VEH={circle:{n:"نقطة",kmh:0},plane:{n:"طيارة",k:"plane",kmh:800,rot:-Math.PI/4},car:{n:"عربية",k:"car",kmh:80,rot:0},ship:{n:"مركب",k:"ship",kmh:30,rot:0},train:{n:"قطر",k:"train",kmh:120,rot:0}};
 /* مركبات مرسومة بالكود على الكانفس — بدون إيموجي ولا صور */
 function drawVeh(x,kind,W){
  const r=W*.034,s=r*1.15;x.save();x.fillStyle="#fff";x.lineWidth=Math.max(1,r*.3);x.lineJoin="round";
  if(kind==="plane"){x.beginPath();x.moveTo(0,-s);x.lineTo(s*.55,0);x.lineTo(s*.2,s*.15);x.lineTo(s*.3,s);x.lineTo(0,s*.62);x.lineTo(-s*.3,s);x.lineTo(-s*.2,s*.15);x.lineTo(-s*.55,0);x.closePath();x.fill()}
  else if(kind==="car"){x.beginPath();x.moveTo(-s*.9,s*.45);x.lineTo(-s*.9,-s*.1);x.quadraticCurveTo(-s*.55,-s*.6,s*.35,-s*.5);x.lineTo(s*.9,-s*.1);x.lineTo(s*.9,s*.45);x.closePath();x.fill();x.fillStyle="#0b0b0f";x.beginPath();x.arc(-s*.5,s*.55,r*.22,0,7);x.arc(s*.5,s*.55,r*.22,0,7);x.fill()}
  else if(kind==="ship"){x.beginPath();x.moveTo(-s,s*.1);x.lineTo(s,s*.1);x.lineTo(s*.6,s*.62);x.lineTo(-s*.6,s*.62);x.closePath();x.fill();x.fillRect(-s*.1,-s*.9,s*.2,s*.85)}
  else{x.beginPath();x.moveTo(-s*.8,-s*.85);x.lineTo(s*.8,-s*.85);x.lineTo(s*.8,s*.85);x.lineTo(-s*.8,s*.85);x.closePath();x.fill();x.fillStyle="#0b0b0f";x.fillRect(-s*.55,-s*.55,s*1.1,s*.32);x.fillRect(-s*.55,s*.1,s*1.1,s*.32)}
  x.restore();
 }
 const hasStops=p=>p.mode!=="place"&&Array.isArray(p.stops)&&p.stops.filter(s=>s.lon!=null&&s.lat!=null).length>=2;
 function ptsOf(p){if(hasStops(p))return p.stops.filter(s=>s.lon!=null&&s.lat!=null).map(s=>({lat:s.lat,lon:s.lon,n:s.name||s.q||""}));return parse(p.route)}
 function dense(pts){/* قطع مستقيمة حقيقية (دائرة عظمى) بين المحطات */const o=[pts[0]],G=window.GEOX;for(let i=1;i<pts.length;i++){const a=pts[i-1],b=pts[i];const g=G?G.gc([a.lon,a.lat],[b.lon,b.lat]):null;if(g&&g.length>2){for(let j=1;j<g.length;j++)o.push({lat:g[j][1],lon:g[j][0],n:j===g.length-1?b.n:"",st:j===g.length-1?i:-1})}else o.push(Object.assign({st:i},b))}o[0].st=0;return o}
 /* مكان كارت المسافة: الكارت كان قاعد على H*.03 فوق خريطة المسار وبيغطي أعلى الكادر
    وطرف المدينة في المسارات القصيرة. دلوقتي بنحسب المنطقة اللي المسار والمحطات واخدينها
    بالبكسل، وبنختار أول مكان من ستة (فوق/تحت × نص/شمال/يمين) مش بيتقاطع معاها؛
    لو كلهم بيتقاطعوا بناخد اللي تقاطعه أقل. الإزاحة اليدوية (cardDx/cardDy) بتتضاف
    بعد كده زي ما هي، فالسلايدر لسه شغال. */
 function mapCardPos(W,H,cw,ch,seg){
  let x0=1e9,y0=1e9,x1=-1e9,y1=-1e9;
  for(const s of (seg||[])){
   if(!s)continue;const px=+s[0],py=+s[1];if(!isFinite(px)||!isFinite(py))continue;
   if(px<x0)x0=px;if(px>x1)x1=px;if(py<y0)y0=py;if(py>y1)y1=py;
  }
  if(x1<x0){x0=0;x1=0;y0=0;y1=0}
  /* هامش بيسيب مكان أسماء المحطات (بتترسم فوق النقط) والمركبة */
  const padX=W*.05,padY=W*.06;
  const R=[x0-padX,y0-padY,x1+padX,y1+padY];
  const M=W*.025, SMIN=.5;   /* أقل تصغير مقروء */
  const at=(cx,cy,sc)=>{                  /* مكان الكارت بمقاس مصغّر، مربوطة بالركن */
   const w=cw*sc,h=ch*sc;
   let x=cx==="c"?(W-w)/2:cx==="l"?M:W-w-M;
   let y=cy==="t"?M:H-h-M;
   return [x,y,sc];
  };
  const CORNERS=[["c","t"],["l","t"],["r","t"],["c","b"],["l","b"],["r","b"]];
  const ov=r=>{const w=Math.min(r[0]+cw*r[2],R[2])-Math.max(r[0],R[0]),h=Math.min(r[1]+ch*r[2],R[3])-Math.max(r[1],R[1]);return (w>0&&h>0)?w*h:0};
  /* ١) مقاس كامل في مكان فاضي؟  ٢) إلّا أصغر مقاس لسه فاضي  ٣) إلّا الأقل تقاطع */
  for(const [cx,cy] of CORNERS){const r=at(cx,cy,1);if(ov(r)<=0)return {x:r[0],y:r[1],s:1}}
  let best=null,bestS=0;
  for(let i=0;i<=10;i++){
   const sc=1-(1-SMIN)*i/10;
   for(const [cx,cy] of CORNERS){const r=at(cx,cy,sc);if(ov(r)<=0&&sc>bestS){bestS=sc;best={x:r[0],y:r[1],s:sc}}}
   if(best)break;
  }
  if(best)return best;
  let bo=Infinity,br=null;
  for(const [cx,cy] of CORNERS){const r=at(cx,cy,SMIN),o=ov(r);if(o<bo){bo=o;br=r}}
  return {x:br[0],y:br[1],s:br[2]};
 }
 function render(cv,p,t){
  const x=cv.getContext("2d"),W=cv.width,H=cv.height,NEW=hasStops(p)||(p.mode==="place"&&p.place&&p.place.lon!=null);
  x.setTransform(1,0,0,1,0,0);x.clearRect(0,0,W,H);x.globalAlpha=1;x.setLineDash([]);x.shadowColor="transparent";x.textAlign="left";
  x.fillStyle=p.bg;x.fillRect(0,0,W,H);
  const PL=p.mode==="place"&&p.place&&p.place.lon!=null;if(PL&&!p.place.rings&&p.ringKm>0&&window.GEOX)p=Object.assign({},p,{place:Object.assign({},p.place,{rings:[window.GEOX.ring([p.place.lon,p.place.lat],p.ringKm)],bb:null})});
  let stopsP=PL?[{lat:p.place.lat,lon:p.place.lon,n:p.place.name||""},{lat:p.place.lat,lon:p.place.lon,n:""}]:ptsOf(p);
  const pts0=stopsP,pts=(NEW&&!PL)?dense(pts0):pts0;
  let z=Math.max(0,Math.min(19,Math.round(p.zoom)));
  let FIT=null;
  if(NEW&&(p.cam||"fit")==="fit"){let a=1e9,b=-1e9,c=1e9,d=-1e9;const src=PL&&p.place.bb?[{lon:p.place.bb[0],lat:p.place.bb[1]},{lon:p.place.bb[2],lat:p.place.bb[3]}]:pts0;
   src.forEach(q=>{const m=merc(q.lat,q.lon,0);a=Math.min(a,m[0]);b=Math.max(b,m[0]);c=Math.min(c,m[1]);d=Math.max(d,m[1])});
   const bw=Math.max(b-a,1e-4),bh=Math.max(d-c,1e-4);const zf=Math.log2(Math.min(W*.78/bw,H*.66/bh)/1);
   z=Math.max(2,Math.min(17,Math.floor(zf)+Math.max(-1,Math.min(2,Math.round(p.detail||0)))));const sc=Math.min(W*.78/(bw*Math.pow(2,z)),H*.66/(bh*Math.pow(2,z)));
   FIT={a:(a+b)/2*Math.pow(2,z),c:(c+d)/2*Math.pow(2,z)-(H*.08)/sc,sc:sc*256/256}}
  const sp=Math.max(.05,p.speed||1);
  const trav=p.drawDur>0?Math.max(.5,p.drawDur/(sp/.55)):Math.max(1.5,((p.dur||5)-1)*.55/(sp/.55));
  const prog=NEW?(PL?0:(function(u){return u*u*(3-2*u)})(Math.min(1,Math.max(0,(t-.4)/trav)))):Math.min(1,Math.max(0,(t*sp)%1.35/1));
  // موضع المركبة على المسار (بالمسافة التراكمية)
  const seg=[],dist=[0];
  for(let i=0;i<pts.length;i++){
   const a=merc(pts[i].lat,pts[i].lon,z);
   if(i){const b=merc(pts[i-1].lat,pts[i-1].lon,z);dist.push(dist[i-1]+Math.hypot(a[0]-b[0],a[1]-b[1]))}
   seg.push(a);
  }
  const total=dist[dist.length-1]||1, want=total*prog;
  let idx=1;while(idx<dist.length-1&&dist[idx]<want)idx++;
  const t0=dist[idx-1]||0,t1=dist[idx]||total,k=(want-t0)/((t1-t0)||1);
  const carX=seg[idx-1][0]+(seg[idx][0]-seg[idx-1][0])*k;
  const carY=seg[idx-1][1]+(seg[idx][1]-seg[idx-1][1])*k;
  const scale=FIT?FIT.sc:Math.min(W,H)/256*Math.pow(2,(p.zoomOut||1)-1)*1.15;
  const cx=FIT?FIT.a:carX, cy=FIT?FIT.c:carY;
  const toPx=(wx,wy)=>[(wx-cx)*scale+W/2,(wy-cy)*scale+H/2];
  // بلاطات
  const tilePx=256*scale;
  const halfW=W/2/tilePx+.5, halfH=H/2/tilePx+.5;
  const tx0=Math.floor(cx/256-halfW), tx1=Math.ceil(cx/256+halfW);
  const ty0=Math.floor(cy/256-halfH), ty1=Math.ceil(cy/256+halfH);
  if(NEW&&!PL&&!p.__w){const key=z+"|"+pts0.map(q=>q.lat+","+q.lon).join(";");if(window.__mapWarm!==key){window.__mapWarm=key;let n=0;const n2=Math.pow(2,z);for(const q of pts){const w=merc(q.lat,q.lon,z),X0=Math.floor(w[0]/256),Y0=Math.floor(w[1]/256);for(let dx=-2;dx<=2&&n<400;dx++)for(let dy=-2;dy<=2&&n<400;dy++){const xx=((X0+dx)%n2+n2)%n2,yy=Y0+dy;if(yy<0||yy>=n2||TC[z+"/"+xx+"/"+yy])continue;n++;tile(z,xx,yy,()=>{})}}}}
  let drew=0,miss=0;
  for(let tx=tx0;tx<=tx1;tx++)for(let ty=ty0;ty<=ty1;ty++){
   if(ty<0||ty>=Math.pow(2,z))continue;
   const px=((tx*256-cx)*scale+W/2), py=((ty*256-cy)*scale+H/2);
   const im=TC[z+"/"+(((tx%Math.pow(2,z))+Math.pow(2,z))%Math.pow(2,z))+"/"+ty];
   if(im&&im!==-1){try{x.drawImage(im,px,py,tilePx+1,tilePx+1);drew++}catch(e){}}
   else{miss++;tile(z,(((tx%Math.pow(2,z))+Math.pow(2,z))%Math.pow(2,z)),ty,()=>{})}
  }
  window.__MAPMISS_LAST=miss;
  if(window.__EXPORTING&&miss)window.__MAPMISS=(window.__MAPMISS||0)+1;
  if(!drew){ // بديل بدون إنترنت
   x.strokeStyle=p.fg+"14";x.lineWidth=1;
   for(let gx=0;gx<W;gx+=64){x.beginPath();x.moveTo(gx,0);x.lineTo(gx,H);x.stroke()}
   for(let gy=0;gy<H;gy+=64){x.beginPath();x.moveTo(0,gy);x.lineTo(W,gy);x.stroke()}
   x.fillStyle=p.fg+"88";x.font="600 "+Math.round(W*.026)+"px Cairo,sans-serif";x.textAlign="center";
   x.fillText("الخرائط محتاجة إنترنت لتحميل بلاطات OpenStreetMap",W/2,H*.06);
  }
  if(PL&&p.place.rings){x.save();x.lineJoin="round";
   /* الحلقات الصغيرة (جزر) بتترسم بخط رفيع — بخط الحدود العريض كانت بتطلع
      دايرة زرقا مفتوحة في البحر شكلها آرتيفاكت */
   const rr=p.place.rings.map(r=>{let a=1e9,b=-1e9,c2=1e9,d=-1e9;r.forEach(q=>{const w=merc(q[1],q[0],z),[px,py]=toPx(w[0],w[1]);a=Math.min(a,px);b=Math.max(b,px);c2=Math.min(c2,py);d=Math.max(d,py)});return{r,big:(b-a)*(d-c2)}});
   const mx=Math.max.apply(null,rr.map(o=>o.big))||1;
   rr.forEach(o=>{x.beginPath();o.r.forEach((q,i)=>{const w=merc(q[1],q[0],z),[px,py]=toPx(w[0],w[1]);i?x.lineTo(px,py):x.moveTo(px,py)});x.fillStyle=p.c1+(o.big<mx*.04?"26":"40");x.fill("evenodd");x.strokeStyle=p.c1;x.lineWidth=o.big<mx*.04?Math.max(1.5,W*.0016):Math.max(3,W*.006);x.setLineDash(p.ls==='dash'?[18,12]:[]);x.stroke()});
   x.restore()}
  // خط المسار
  if(p.trail&&!PL){
   x.lineWidth=Math.max(5,W*.0135);x.lineCap="round";x.lineJoin="round";
   /* الحافة الغامقة بتمشي مع المسار المرسوم بس — قبل كده كانت بتترسم على المسار
      كله من أول فريم، فيبان خط رمادي كأنه خلص قبل ما المركبة تتحرك */
   x.strokeStyle="#00000040";x.beginPath();
   for(let i=0;i<=idx;i++){const [px,py]=toPx(seg[i][0],seg[i][1]);i?x.lineTo(px,py):x.moveTo(px,py)}
   {const [cxp0,cyp0]=toPx(carX,carY);x.lineTo(cxp0,cyp0)}x.stroke();
   const g=x.createLinearGradient(0,0,W,H);g.addColorStop(0,p.c1);g.addColorStop(1,p.c2);
   x.lineWidth=Math.max(5,W*.0135);x.strokeStyle=g;x.setLineDash(p.ls==='dash'?[x.lineWidth*2.2,x.lineWidth*2.4]:p.ls==='dot'?[1,x.lineWidth*2.6]:[]);x.beginPath();
   for(let i=1;i<=idx;i++){const s=seg[i];const [px,py]=toPx(s[0],s[1]);if(i===1)x.moveTo(...toPx(seg[0][0],seg[0][1]));x.lineTo(px,py)}
   const [cxp,cyp]=toPx(carX,carY);x.lineTo(cxp,cyp);const PP=new Path2D();{x.save();x.setLineDash([]);}x.restore();x.save();x.setLineDash([]);x.strokeStyle="#000000d0";x.lineWidth=x.lineWidth+Math.max(4,W*.007);x.stroke();x.restore();x.stroke();x.setLineDash([]);
  }
  // محطات
  const LAB=[];
  if(p.marker){
   seg.forEach((s,i)=>{
    if(PL&&i>0)return;
    if(NEW&&!PL&&pts[i].st==null&&i>0)return;if(NEW&&!PL&&pts[i].st===-1)return;
    const [px,py]=toPx(s[0],s[1]);
    x.beginPath();x.arc(px,py,Math.max(5,W*.009),0,7);
    x.fillStyle=i===0?p.c1:i===seg.length-1?p.c2:"#ffffff";x.fill();
    x.lineWidth=Math.max(2,W*.003);x.strokeStyle="#00000088";x.stroke();
    if(p.label&&pts[i]&&pts[i].n)LAB.push([px,py,pts[i].n]);
   });
  }
  // المركبة
  const [cxp,cyp]=toPx(carX,carY);
  const rr2=Math.max(7,W*.013);
  const pulse=1+Math.sin(t*6)*.12;
  const VV=VEH[p.vehicle]||VEH.circle;
  /* المركبة بتترسم في وضع المسار بس — في وضع «مكان واحد» مفيها مسار تمشي عليه،
     وكانت بتتقعد فوق علامة المكان وتغطي اسمه. */
  if(NEW&&VV.k&&!PL){const a0=seg[Math.max(0,idx-1)],a1=seg[idx];let ang=Math.atan2(a1[1]-a0[1],a1[0]-a0[0]);x.save();x.translate(cxp,cyp);x.fillStyle="#000000aa";x.beginPath();x.arc(0,0,W*.034,0,7);x.fill();
   if(p.vehicle==="plane")x.rotate(ang+(VV.rot||0));else if(Math.cos(ang)<0)x.scale(-1,1);
   drawVeh(x,VV.k,W);x.restore()}
  else{
  x.beginPath();x.arc(cxp,cyp,rr2*2.1*pulse,0,7);x.fillStyle=p.c2+"44";x.fill();
  x.beginPath();x.arc(cxp,cyp,rr2,0,7);x.fillStyle=p.c2;x.fill();
  x.lineWidth=Math.max(2,W*.004);x.strokeStyle="#fff";x.stroke();}
  /* أسماء المحطات بتترسم بعد المركبة: قبل كده السهم كان بيقعد فوق الاسم
     لما المركبة توصل لمحطة، والاسم يتغطى */
  for(const[px,py,nm] of LAB){
   x.font="700 "+Math.round(W*.024)+"px Cairo,Tajawal,sans-serif";x.textAlign="center";x.textBaseline="bottom";
   const tw=x.measureText(nm).width;
   x.fillStyle="#000000aa";const bx=px-tw/2-8,by=py-Math.max(5,W*.009)-Math.round(W*.052)-6;
   x.beginPath();x.roundRect?x.roundRect(bx,by,tw+16,Math.round(W*.03)+4,6):x.rect(bx,by,tw+16,Math.round(W*.03)+4);x.fill();
   x.fillStyle=p.fg;x.fillText(nm,px,by+Math.round(W*.028));
  }
  if(PL&&p.place.rings){}
  // عدّاد المسافة (خط مستقيم / دائرة عظمى)
  if(NEW&&!PL&&p.cnt!=="off"&&window.GEOX&&(p.cnt!=="sec"||t<=(p.cntSec||5))){const G=window.GEOX;let tot=0,run=0;const real=pts0;const cum=[0];for(let i=1;i<real.length;i++){const d=G.hav([real[i-1].lon,real[i-1].lat],[real[i].lon,real[i].lat]);tot+=d;cum.push(tot)}
   run=tot*prog;const kmh=VV.kmh;const hrs=kmh?run/kmh:0;const hh=Math.floor(hrs),mm=Math.round((hrs-hh)*60);
   const cw=W*.9,ch=W*.2;const _sp=(seg||[]).map(q=>toPx(q[0],q[1]));try{_sp.push(toPx(carX,carY))}catch(e){}const _cc=mapCardPos(W,H,cw,ch,_sp);const cx0=_cc.x,cy0=_cc.y;x.save();{const cs=Math.max(.4,Math.min(2.2,p.cardS||1))*_cc.s;x.translate(cx0+(p.cardDx||0)*W,cy0+(p.cardDy||0)*H);x.scale(cs,cs);x.translate(-cx0,-cy0)}x.direction="rtl";x.fillStyle="rgba(14,22,34,.92)";x.strokeStyle="#2b3d54";x.lineWidth=2;x.beginPath();x.roundRect(cx0,cy0,cw,ch,W*.02);x.fill();x.stroke();
   x.textAlign="center";x.textBaseline="middle";x.fillStyle="#ffc442";x.font="800 "+Math.round(W*.085)+"px Cairo,Tajawal,sans-serif";x.fillText(G.AR(run)+" كم",W/2,cy0+ch*.38);
   x.fillStyle="#9fb0c3";x.font="600 "+Math.round(W*.028)+"px Cairo,Tajawal,sans-serif";
   x.fillText("مسافة خط مستقيم (دائرة عظمى) • الإجمالي "+G.AR(tot)+" كم"+(kmh?" • زمن تقديري "+G.AR(hh)+" س "+G.AR(mm)+" د (بسرعة "+VV.n+")":""),W/2,cy0+ch*.78,cw*.94);x.restore()}
  // إسناد إلزامي
  x.save();x.direction="ltr";
  x.fillStyle="#000000aa";const at="© OpenStreetMap contributors";
  x.font="600 "+Math.round(W*.021)+"px system-ui,sans-serif";x.textAlign="right";x.textBaseline="bottom";
  const aw=x.measureText(at).width;
  x.fillRect(W-aw-20,H-Math.round(W*.05),aw+16,Math.round(W*.034));
  x.fillStyle="#ffffffdd";x.fillText(at,W-12,H-Math.round(W*.014));x.restore();
 }

 function legacyStops(p){return parse(p.route).map(s=>({q:s.n,name:s.n,lat:s.lat,lon:s.lon}))}
 function ui(h,ctx){const p=ctx.get(),G=window.GEOX,mode=p.mode||"route";
 /* لافتة الاتصال: البلاطات بتيجي من OpenStreetMap على النت، ولازم المستخدم يعرف قبل ما يصدّر */
 try{
  var _nt=document.createElement("p");_nt.className="ds-note";
  var _on=(typeof navigator!=="undefined"&&navigator.onLine===false)?false:true;
  _nt.textContent=_on?"الخريطة بتحتاج اتصال بالنت عشان بلاطات OpenStreetMap تتحمّل. من غير نت المسار بيظهر على شبكة فاضية.":"مفيش اتصال بالنت دلوقتي — بلاطات الخريطة مش هتتحمّل، والمسار هيظهر على شبكة فاضية.";
  if(!_on)_nt.style.color="#ffd166";
  h.appendChild(_nt);
  var _hOn=function(){try{_nt.style.color="";_nt.textContent="النت رجع — البلاطات هتتحمل من أول رسم جديد."}catch(e){}};
  var _hOff=function(){try{_nt.style.color="#ffd166";_nt.textContent="مفيش اتصال بالنت دلوقتي — بلاطات الخريطة مش هتتحمّل، والمسار هيظهر على شبكة فاضية."}catch(e){}};
  addEventListener("online",_hOn);addEventListener("offline",_hOff);
 }catch(e){}
  const rng=(k,lbl,mn,mx,st)=>`<label class="ds-lab">${lbl}<span class="ds-slv" data-v="${k}">${p[k]==null?0:p[k]}</span></label><input type="range" data-k="${k}" min="${mn}" max="${mx}" step="${st}" value="${p[k]==null?0:p[k]}">`;
  const opt=(a,v)=>a.map(o=>`<option value="${o[0]}"${o[0]===v?" selected":""}>${o[1]}</option>`).join("");
  h.innerHTML=`<div id="mpTop" style="display:flex;gap:6px;margin-bottom:8px"><button class="ds-btn" data-m="route">مسار (محطات بالاسم)</button><button class="ds-btn" data-m="place">مكان واحد</button></div>
   <div id="mpBody"></div>
   <label class="ds-lab">شكل المركبة</label><select class="ds-in" id="mpV" style="width:100%">${opt(Object.keys(VEH).map(k=>[k,VEH[k].n]),p.vehicle||"circle")}</select>
   <label class="ds-lab">شكل الخط</label><select class="ds-in" id="mpLs" style="width:100%">${opt([["solid","خط متصل"],["dash","متقطّع"],["dot","نقط"]],p.ls||"solid")}</select>
   ${rng("speed","سرعة الحركة (مع مدة الرسم)",.1,2,.05)}${rng("zoom","التكبير (لما الكاميرا تتبع)",3,16,1)}${rng("detail","تفاصيل الخريطة (أماكن وطرق أكتر، -١ إلى +٢)",-1,2,1)}
   <div class="ds-row" style="margin-top:8px"><div><label class="ds-lab">لون 1</label><input type="color" data-c="c1" value="${p.c1}"></div><div><label class="ds-lab">لون 2</label><input type="color" data-c="c2" value="${p.c2}"></div><div><label class="ds-lab">الخلفية</label><input type="color" data-c="bg" value="${p.bg}"></div></div>
   <div class="ds-acts" style="margin-top:8px"><button class="ds-btn" id="mpM">المحطات</button><button class="ds-btn" id="mpL">الأسماء</button><button class="ds-btn" id="mpT">خط المسار</button></div>
   <p class="ds-note">الخريطة: بلاطات OpenStreetMap الحقيقية (© مساهمو OpenStreetMap، ODbL) والإسناد مطبوع على الفريم. البحث بالاسم: Nominatim (OSM) بحد طلب في الثانية. الخط بين المحطات مستقيم (دائرة عظمى) مش طريق، والزمن تقديري بسرعة المركبة. لو مفيش إنترنت بتظهر شبكة بديلة وتنبيه.</p>`;
  h.querySelectorAll("[data-m]").forEach(b=>{const on=b.dataset.m===mode;b.style.cssText="flex:1;padding:8px 4px;font-size:12px;border-radius:8px;border:1px solid "+(on?"#ffc442":"#2b3d54")+";background:"+(on?"#2a2410":"#121c2a")+";color:#e4eaf2;cursor:pointer";b.onclick=()=>{ctx.set({mode:b.dataset.m});ui(h,ctx)}});
  const body=h.querySelector("#mpBody"),msg=document.createElement("div");msg.className="ds-note";msg.style.cssText="min-height:18px;margin:6px 0";
  if(!G){body.textContent="وحدة البحث بالاسم مش متحملة."}else{
   const w={get:()=>{const q=ctx.get();return q.stops&&q.stops.length?q:Object.assign({},q,{stops:legacyStops(q)})},set:(o,a)=>ctx.set(o,a)};
   if(mode==="place")G.uiPlace(body,w,msg);else{G.uiRoute(body,w,msg);G.uiExtra(body,w,true)}body.appendChild(msg)}
  h.querySelector("#mpV").onchange=e=>ctx.set({vehicle:e.target.value});h.querySelector("#mpLs").onchange=e=>ctx.set({ls:e.target.value});
  h.querySelectorAll('input[type=range]').forEach(r=>r.oninput=()=>{const k=r.dataset.k,l=h.querySelector(`[data-v="${k}"]`);if(l)l.textContent=r.value;ctx.set({[k]:+r.value})});
  h.querySelectorAll("input[type=color]").forEach(c=>c.oninput=()=>ctx.set({[c.dataset.c]:c.value}));
  h.querySelector("#mpM").onclick=()=>ctx.set({marker:p.marker?0:1});h.querySelector("#mpL").onclick=()=>ctx.set({label:p.label?0:1});h.querySelector("#mpT").onclick=()=>ctx.set({trail:p.trail?0:1});
 }

 /* ===== تسخين البلاطات قبل التصدير =====
    التصدير بيرسم الفريمات بسرعة، والبلاطات بتيجي من النت بشكل غير متزامن.
    من غير التسخين ده أول فريمات الفيديو بتطلع بشبكة فاضية وسطر «محتاجة إنترنت».
    الدالة بترسم كليب الخريطة عند وقته لِحد ما مفيش بلاطة ناقصة (أو لحد المهلة). */
 window.__PREWARM_MAPS=async function(budget){
  const clips=((typeof S!=="undefined"&&S.clips)||[]).filter(c=>c&&c.type==="studio"&&c.st&&/^(map|geo)$/.test(c.st.tool));
  if(!clips.length)return 0;
  const until=Date.now()+(budget||6000);const cv=document.createElement("canvas");let rounds=0;
  while(Date.now()<until){
   let miss=0;
   for(const c of clips){
    const tool=window.STC&&STC.get&&STC.get(c.st.tool);if(!tool||!tool.render)continue;
    let sz={w:1080,h:1080};try{sz=(c.st.w&&c.st.h)?{w:c.st.w,h:c.st.h}:(tool.size?tool.size(c.st.params||{}):sz)}catch(e){}
    if(cv.width!==sz.w||cv.height!==sz.h){cv.width=sz.w;cv.height=sz.h}
    window.__MAPMISS_LAST=0;window.__GEOMISS_LAST=0;
    try{tool.render(cv,c.st.params||{},Math.max(0,c.start||0),{})}catch(e){}
    miss+=(window.__MAPMISS_LAST||0)+(window.__GEOMISS_LAST||0);
   }
   rounds++;
   if(!miss)break;
   await new Promise(r=>setTimeout(r,140));
  }
  return rounds;
 };
 STC.reg({id:ID,name:"مسار على خريطة",cat:"خرائط",icon:IG("map",16),
  desc:"مسار على خريطة OpenStreetMap حقيقية: اكتب أسماء المحطات (لحد 50) وتتحدد لوحدها، عدّاد مسافة، مكان واحد بحدوده",
  help:"اكتب اسم كل محطة، اتأكد من العلامة على الخريطة أو اختار نتيجة تانية، والمركبة بتمشي بخط مستقيم بينهم مع عدّاد كم.",
  defaults:()=>Object.assign({},DEF),
  size:p=>({w:p.w,h:p.h}),
  render,ui,destroy(){}
 });
})();
