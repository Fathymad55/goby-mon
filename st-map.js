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
  vehicle:"circle",trail:1,dur:5,zoomOut:.85};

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
 function render(cv,p,t){
  const x=cv.getContext("2d"),W=cv.width,H=cv.height;
  x.setTransform(1,0,0,1,0,0);x.clearRect(0,0,W,H);
  x.fillStyle=p.bg;x.fillRect(0,0,W,H);
  const pts=parse(p.route);
  const sp=Math.max(.05,p.speed||1);
  const prog=Math.min(1,Math.max(0,(t*sp)%1.35/1));
  // موضع المركبة على المسار (بالمسافة التراكمية)
  const seg=[],dist=[0];
  for(let i=0;i<pts.length;i++){
   const a=merc(pts[i].lat,pts[i].lon,p.zoom);
   if(i){const b=merc(pts[i-1].lat,pts[i-1].lon,p.zoom);dist.push(dist[i-1]+Math.hypot(a[0]-b[0],a[1]-b[1]))}
   seg.push(a);
  }
  const total=dist[dist.length-1]||1, want=total*prog;
  let idx=1;while(idx<dist.length-1&&dist[idx]<want)idx++;
  const t0=dist[idx-1]||0,t1=dist[idx]||total,k=(want-t0)/((t1-t0)||1);
  const carX=seg[idx-1][0]+(seg[idx][0]-seg[idx-1][0])*k;
  const carY=seg[idx-1][1]+(seg[idx][1]-seg[idx-1][1])*k;
  const zoom=p.zoom*(p.zoomOut||1)+ (p.zoom-(p.zoomOut||1)*p.zoom)*0; // ثابت
  const scale=Math.min(W,H)/256*Math.pow(2,zoom-p.zoom+1)*1.15;
  const cx=carX, cy=carY;
  const toPx=(wx,wy)=>[(wx-cx)*scale+W/2,(wy-cy)*scale+H/2];
  // بلاطات
  const tilePx=256*scale, z=Math.round(zoom);
  const halfW=W/2/tilePx+.5, halfH=H/2/tilePx+.5;
  const tx0=Math.floor(cx/256-halfW), tx1=Math.ceil(cx/256+halfW);
  const ty0=Math.floor(cy/256-halfH), ty1=Math.ceil(cy/256+halfH);
  let drew=0;
  for(let tx=tx0;tx<=tx1;tx++)for(let ty=ty0;ty<=ty1;ty++){
   if(ty<0||ty>=Math.pow(2,z))continue;
   const px=((tx*256-cx)*scale+W/2), py=((ty*256-cy)*scale+H/2);
   const im=TC[z+"/"+(((tx%Math.pow(2,z))+Math.pow(2,z))%Math.pow(2,z))+"/"+ty];
   if(im&&im!==-1){try{x.drawImage(im,px,py,tilePx+1,tilePx+1);drew++}catch(e){}}
   else tile(z,(((tx%Math.pow(2,z))+Math.pow(2,z))%Math.pow(2,z)),ty,()=>{});
  }
  if(!drew){ // بديل بدون إنترنت
   x.strokeStyle=p.fg+"14";x.lineWidth=1;
   for(let gx=0;gx<W;gx+=64){x.beginPath();x.moveTo(gx,0);x.lineTo(gx,H);x.stroke()}
   for(let gy=0;gy<H;gy+=64){x.beginPath();x.moveTo(0,gy);x.lineTo(W,gy);x.stroke()}
   x.fillStyle=p.fg+"88";x.font="600 "+Math.round(W*.026)+"px Cairo,sans-serif";x.textAlign="center";
   x.fillText("الخرايط محتاجة إنترنت لتحميل بلاطات OpenStreetMap",W/2,H*.06);
  }
  // خط المسار
  if(p.trail){
   x.lineWidth=Math.max(3,W*.008);x.lineCap="round";x.lineJoin="round";
   x.strokeStyle="#00000066";x.beginPath();
   seg.forEach((s,i)=>{const [px,py]=toPx(s[0],s[1]);i?x.lineTo(px,py):x.moveTo(px,py)});x.stroke();
   const g=x.createLinearGradient(0,0,W,H);g.addColorStop(0,p.c1);g.addColorStop(1,p.c2);
   x.strokeStyle=g;x.beginPath();
   for(let i=1;i<=idx;i++){const s=seg[i];const [px,py]=toPx(s[0],s[1]);if(i===1)x.moveTo(...toPx(seg[0][0],seg[0][1]));x.lineTo(px,py)}
   const [cxp,cyp]=toPx(carX,carY);x.lineTo(cxp,cyp);x.stroke();
  }
  // محطات
  if(p.marker){
   seg.forEach((s,i)=>{
    const [px,py]=toPx(s[0],s[1]);
    x.beginPath();x.arc(px,py,Math.max(5,W*.009),0,7);
    x.fillStyle=i===0?p.c1:i===seg.length-1?p.c2:"#ffffff";x.fill();
    x.lineWidth=Math.max(2,W*.003);x.strokeStyle="#00000088";x.stroke();
    if(p.label&&pts[i]&&pts[i].n){
     x.font="700 "+Math.round(W*.024)+"px Cairo,Tajawal,sans-serif";x.textAlign="center";x.textBaseline="bottom";
     const tw=x.measureText(pts[i].n).width;
     x.fillStyle="#000000aa";const bx=px-tw/2-8,by=py-Math.max(5,W*.009)-Math.round(W*.03)-6;
     x.beginPath();x.roundRect?x.roundRect(bx,by,tw+16,Math.round(W*.03)+4,6):x.rect(bx,by,tw+16,Math.round(W*.03)+4);x.fill();
     x.fillStyle=p.fg;x.fillText(pts[i].n,px,by+Math.round(W*.028));
    }
   });
  }
  // المركبة
  const [cxp,cyp]=toPx(carX,carY);
  const rr2=Math.max(7,W*.013);
  const pulse=1+Math.sin(t*6)*.12;
  x.beginPath();x.arc(cxp,cyp,rr2*2.1*pulse,0,7);x.fillStyle=p.c2+"44";x.fill();
  x.beginPath();x.arc(cxp,cyp,rr2,0,7);x.fillStyle=p.c2;x.fill();
  x.lineWidth=Math.max(2,W*.004);x.strokeStyle="#fff";x.stroke();
  // إسناد إلزامي
  x.fillStyle="#000000aa";const at="© OpenStreetMap contributors";
  x.font="600 "+Math.round(W*.021)+"px system-ui,sans-serif";x.textAlign="right";x.textBaseline="bottom";
  const aw=x.measureText(at).width;
  x.fillRect(W-aw-20,H-Math.round(W*.05),aw+16,Math.round(W*.034));
  x.fillStyle="#ffffffdd";x.fillText(at,W-12,H-Math.round(W*.014));
 }

 function ui(h,ctx){
  const p=ctx.get();
  const rng=(k,lbl,mn,mx,st)=>`<label class="ds-lab">${lbl}<span class="ds-slv" data-v="${k}">${p[k]}</span></label>
   <input type="range" data-k="${k}" min="${mn}" max="${mx}" step="${st}" value="${p[k]}">`;
  h.innerHTML=`
   <label class="ds-lab">المحطات — كل سطر: خط العرض,خط الطول الاسم</label>
   <textarea class="ds-in" id="mpR" rows="6" style="min-height:120px;font-family:ui-monospace,monospace">${String(p.route).replace(/</g,"&lt;")}</textarea>
   ${rng("zoom","التكبير",3,16,1)}
   ${rng("speed","سرعة الحركة",.1,2,.05)}
   ${rng("zoomOut","حجم الخريطة",.5,1.4,.05)}
   <div class="ds-row" style="margin-top:8px">
     <div><label class="ds-lab">لون 1</label><input type="color" data-c="c1" value="${p.c1}"></div>
     <div><label class="ds-lab">لون 2</label><input type="color" data-c="c2" value="${p.c2}"></div>
     <div><label class="ds-lab">الخلفية</label><input type="color" data-c="bg" value="${p.bg}"></div>
   </div>
   <div class="ds-acts" style="margin-top:8px">
     <button class="ds-btn" id="mpM">المحطات</button><button class="ds-btn" id="mpL">الأسماء</button><button class="ds-btn" id="mpT">خط المسار</button>
   </div>
   <p class="ds-note">الخريطة حقيقية من OpenStreetMap والإسناد مطبوع على الفريم. لو مفيش إنترنت بتظهر شبكة بديلة وتنبيه واضح بدل ما تدّعي خريطة.</p>`;
  h.querySelector("#mpR").oninput=e=>ctx.set({route:e.target.value},true);
  h.querySelectorAll('input[type=range]').forEach(r=>r.oninput=()=>{const k=r.dataset.k;
   const lbl=h.querySelector(`[data-v="${k}"]`);if(lbl)lbl.textContent=r.value;ctx.set({[k]:+r.value})});
  h.querySelectorAll("input[type=color]").forEach(c=>c.oninput=()=>ctx.set({[c.dataset.c]:c.value}));
  h.querySelector("#mpM").onclick=()=>ctx.set({marker:p.marker?0:1});
  h.querySelector("#mpL").onclick=()=>ctx.set({label:p.label?0:1});
  h.querySelector("#mpT").onclick=()=>ctx.set({trail:p.trail?0:1});
 }

 STC.reg({id:ID,name:"مسار على خريطة",cat:"خرايط",icon:"🗺️",
  desc:"مسار متحرك على خريطة OpenStreetMap حقيقية بمحطات ومركبة وكاميرا بتتبع",
  help:"اكتب إحداثيات المحطات سطر لكل محطة (خط العرض,خط الطول الاسم) وشوف المركبة ماشية على الطريق.",
  defaults:()=>Object.assign({},DEF),
  size:p=>({w:p.w,h:p.h}),
  render,ui,destroy(){}
 });
})();
