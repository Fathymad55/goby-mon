/* Goby mon — «الحارة»: مشهد حارة مصرية بـ three.js. كل حاجة دالة في الوقت t.
   طوب بمداميك وجير، شبابيك خشب بحلوق وعتبات وشيش، قهوة بلدي بكراسي وترابيزات، كشك، بلكونات، غسيل.
   مفيش حالة مخزنة بين الفريمات: نفس t = نفس الصورة. */
(function(){
 if(window.ALLEY)return;
 const TAU=Math.PI*2;
 const cl=(v,a,b)=>v<a?a:(v>b?b:v);
 const sm=x=>{x=cl(x,0,1);return x*x*(3-2*x)};
 const hash=(a,b)=>{let h=Math.imul((a|0)^0x9e3779b9,0x85ebca6b)^Math.imul((b|0)+0x7f4a7c15,0xc2b2ae35);h^=h>>>13;h=Math.imul(h,0x27d4eb2f);h^=h>>>15;return (h>>>0)/4294967296};
 let R=null,S=null,CAM=null,CV=null,SIG="",ANIM={};

 /* ---------- خامات إجرائية ---------- */
 function canvasTex(w,h,draw,rep){
  const c=document.createElement("canvas");c.width=w;c.height=h;
  const g=c.getContext("2d");draw(g,w,h);
  const t=new THREE.CanvasTexture(c);
  t.wrapS=t.wrapT=THREE.RepeatWrapping;t.encoding=THREE.sRGBEncoding;
  if(rep)t.repeat.set(rep[0],rep[1]);
  t.anisotropy=8;return {tex:t,canvas:c};
 }
 function bumpFrom(c,rep){const t=new THREE.CanvasTexture(c);t.wrapS=t.wrapT=THREE.RepeatWrapping;if(rep)t.repeat.set(rep[0],rep[1]);t.anisotropy=8;return t}
 function speckle(g,w,h,n,a,seed){
  for(let i=0;i<n;i++){const x=hash(i,seed)*w,y=hash(i,seed+9)*h,r=0.6+hash(i,seed+3)*1.8;
   g.fillStyle="rgba("+(hash(i,seed+5)>.5?"255,235,210":"20,12,8")+","+(a*hash(i,seed+7)).toFixed(3)+")";g.fillRect(x,y,r,r)}
 }
 function brickMaps(){
  const W=512,H=512,rows=14,bh=H/rows,bw=bh*2.9;
  const col=canvasTex(W,H,(g)=>{
   g.fillStyle="#7d6f60";g.fillRect(0,0,W,H);
   for(let r=0;r<rows;r++){
    const off=(r%2)*bw/2;
    for(let k=-1;k<Math.ceil(W/bw)+1;k++){
     const x=k*bw+off,y=r*bh,s=hash(r,k);
     const cv=(hash(r,k+3)-.5)*14;
     const base=[132+s*28+cv,114+s*24+cv*.8,98+s*20+cv*.7];
     const dull=hash(r*3,k*7)<.3;
     if(dull){base[0]=146+s*22;base[1]=126+s*18;base[2]=106+s*14}
     if(hash(r,k+9)<.035){base[0]*=.82;base[1]*=.82;base[2]*=.82}
     g.fillStyle="rgb("+base.map(v=>v|0).join(",")+")";
     g.fillRect(x+2,y+2,bw-4,bh-4);
     const gr=g.createLinearGradient(x,y,x,y+bh);gr.addColorStop(0,"rgba(255,230,200,.07)");gr.addColorStop(.5,"rgba(0,0,0,0)");gr.addColorStop(1,"rgba(0,0,0,.16)");
     g.fillStyle=gr;g.fillRect(x+2,y+2,bw-4,bh-4);
    }
   }

   const st=g.createLinearGradient(0,0,0,H);st.addColorStop(0,"rgba(30,20,12,.0)");st.addColorStop(1,"rgba(30,20,12,.16)");
   g.fillStyle=st;g.fillRect(0,0,W,H);
  },[2,2]);
  const bump=canvasTex(W,H,(g)=>{
   g.fillStyle="#7a7a7a";g.fillRect(0,0,W,H);
   for(let r=0;r<rows;r++){const off=(r%2)*bw/2;
    for(let k=-1;k<Math.ceil(W/bw)+1;k++){const x=k*bw+off,y=r*bh,s=hash(r,k+40);
     g.fillStyle="rgb("+(168+s*24|0)+","+(168+s*24|0)+","+(168+s*24|0)+")";g.fillRect(x+4,y+4,bw-8,bh-8)}}
 
  },[2,2]);
  return {map:col.tex,bump:bumpFrom(bump.canvas,[2,2])};
 }
 function plasterMaps(base,seed,patchy){
  const W=512,H=512;
  /* بؤج: مونة ناعمة، ضربات مالج، بقع دهان مقشّر، شقوق شعرية، رطوبة */
  const tooth=(g,amp)=>{ /* حبيبات ٣-٥ بكسل = ٢-٤ سم على الحيطة */
   for(let i=0;i<2600;i++){const x=hash(i,seed+201)*W,y=hash(i,seed+202)*H,r=.8+hash(i,seed+203)*1.0;
    g.fillStyle=(hash(i,seed+204)>.5?"rgba(255,252,244,":"rgba(64,56,46,")+(amp*.5*hash(i,seed+205)).toFixed(3)+")";
    g.beginPath();g.arc(x,y,r,0,TAU);g.fill()}
  };
  const col=canvasTex(W,H,(g)=>{
   g.fillStyle=base;g.fillRect(0,0,W,H);
   /* بقع كبيرة: غامق/فاتح */
   for(let i=0;i<16;i++){const x=hash(i,seed+60)*W,y=hash(i,seed+61)*H,r=60+hash(i,seed+62)*150;
    const gr2=g.createRadialGradient(x,y,2,x,y,r);const dk=hash(i,seed+63)>.45;
    gr2.addColorStop(0,dk?"rgba(92,84,70,.13)":"rgba(255,250,238,.15)");gr2.addColorStop(1,"rgba(0,0,0,0)");
    g.fillStyle=gr2;g.fillRect(x-r,y-r,r*2,r*2)}
   /* ضربات المالج: بيضاوي طويل، مائل، حافته ناعمة */
   for(let i=0;i<34;i++){
    const x=hash(i,seed+210)*W,y=hash(i,seed+211)*H,rx=26+hash(i,seed+212)*70,ry=8+hash(i,seed+213)*22,a=(hash(i,seed+214)-.5)*.13,rot=(hash(i,seed+215)-.5)*.9;
    g.save();g.translate(x,y);g.rotate(rot);g.scale(1,ry/rx);
    const gr=g.createRadialGradient(0,0,1,0,0,rx);
    gr.addColorStop(0,a>0?"rgba(255,251,240,"+a.toFixed(3)+")":"rgba(74,66,54,"+(-a).toFixed(3)+")");
    gr.addColorStop(.75,a>0?"rgba(255,251,240,"+(a*.5).toFixed(3)+")":"rgba(74,66,54,"+(-a*.5).toFixed(3)+")");
    gr.addColorStop(1,"rgba(0,0,0,0)");
    g.fillStyle=gr;g.beginPath();g.arc(0,0,rx,0,TAU);g.fill();g.restore();
   }
   /* رطوبة من الأرض + شمس فوق */
   const bt=g.createLinearGradient(0,H,0,H*.42);bt.addColorStop(0,"rgba(70,63,50,.40)");bt.addColorStop(.6,"rgba(70,63,50,.13)");bt.addColorStop(1,"rgba(70,63,50,0)");
   g.fillStyle=bt;g.fillRect(0,0,W,H);
   const tp=g.createLinearGradient(0,0,0,H*.55);tp.addColorStop(0,"rgba(255,251,240,.20)");tp.addColorStop(1,"rgba(255,251,240,0)");
   g.fillStyle=tp;g.fillRect(0,0,W,H);
   /* بقع دهان مقشّر: شكل غير منتظم بلون مختلف وحافة غامقة رقيقة */
   if(patchy)for(let i=0;i<14;i++){
    const cx=hash(i,seed+31)*W,cy=hash(i,seed+32)*H,rw=16+hash(i,seed+33)*34,rh=13+hash(i,seed+34)*26;
    const pts=[];for(let k=0;k<11;k++){const a=k/11*TAU,rr=.62+hash(i*13+k,seed+35)*.5;pts.push([cx+Math.cos(a)*rw*rr,cy+Math.sin(a)*rh*rr])}
    const tint=hash(i,seed+36);
    g.fillStyle=tint>.55?"rgba(196,182,158,.20)":(tint>.28?"rgba(150,138,118,.18)":"rgba(120,104,84,.15)");
    g.beginPath();g.moveTo(pts[0][0],pts[0][1]);for(let k=1;k<pts.length;k++)g.lineTo(pts[k][0],pts[k][1]);g.closePath();g.fill();
    g.strokeStyle="rgba(56,46,34,.14)";g.lineWidth=1.1;g.stroke();
    g.strokeStyle="rgba(255,250,236,.18)";g.lineWidth=.9;g.save();g.translate(0,-1.4);g.stroke();g.restore();
   }
   tooth(g,.085);
   /* شقوق شعرية: خط غامق وخط فاتح جنبه */
   for(let i=0;i<12;i++){let x=hash(i,seed+8)*W,y=hash(i,seed+9)*H*.75;const len=50+hash(i,seed+7)*210;
    const pts=[[x,y]];for(let k=1;k<=7;k++){x+=(hash(i*7+k,seed+11)-.5)*16;y+=len/7;pts.push([x,y])}
    g.strokeStyle="rgba(48,40,32,.34)";g.lineWidth=.9;g.beginPath();g.moveTo(pts[0][0],pts[0][1]);for(const q of pts)g.lineTo(q[0],q[1]);g.stroke();
    g.strokeStyle="rgba(255,250,238,.14)";g.lineWidth=.7;g.beginPath();g.moveTo(pts[0][0]+1,pts[0][1]);for(const q of pts)g.lineTo(q[0]+1,q[1]);g.stroke();}
  },[1.5,1.5]);
  /* خريطة بارزة: نفس ضربات المالج + الحبيبات، من غير ضوضاء بكسل */
  const bump=canvasTex(W,H,(g)=>{
   g.fillStyle="#808080";g.fillRect(0,0,W,H);
   for(let i=0;i<34;i++){
    const x=hash(i,seed+210)*W,y=hash(i,seed+211)*H,rx=26+hash(i,seed+212)*70,ry=8+hash(i,seed+213)*22,a=(hash(i,seed+214)-.5)*.34,rot=(hash(i,seed+215)-.5)*.9;
    g.save();g.translate(x,y);g.rotate(rot);g.scale(1,ry/rx);
    const gr=g.createRadialGradient(0,0,1,0,0,rx);
    gr.addColorStop(0,a>0?"rgba(255,255,255,"+a.toFixed(3)+")":"rgba(0,0,0,"+(-a).toFixed(3)+")");
    gr.addColorStop(1,"rgba(0,0,0,0)");
    g.fillStyle=gr;g.beginPath();g.arc(0,0,rx,0,TAU);g.fill();g.restore();
   }

  },[1.5,1.5]);
  return {map:col.tex,bump:bumpFrom(bump.canvas,[1.5,1.5])};
 }
 function woodMap(base,seed,planks,vert){
  const W=256,H=256;
  const c=canvasTex(W,H,(g)=>{
   g.fillStyle=base;g.fillRect(0,0,W,H);
   const n=planks||4,pw=(vert?W:H)/n;
   for(let p=0;p<n;p++){
    g.save();if(vert){g.translate(p*pw,0)}else{g.translate(0,p*pw)}
    for(let i=0;i<46;i++){const o=hash(p*60+i,seed)*(pw-2);const len=(vert?H:W);
     g.strokeStyle="rgba("+(hash(i,seed+p)>.5?"30,18,8":"230,190,140")+","+(.06+.16*hash(i,seed+p+4)).toFixed(3)+")";g.lineWidth=.6+hash(i,seed+p+9)*1.4;
     g.beginPath();if(vert){g.moveTo(o,0);g.bezierCurveTo(o+4*Math.sin(i),len*.3,o-5,len*.7,o+2,len)}else{g.moveTo(0,o);g.bezierCurveTo(len*.3,o+4*Math.sin(i),len*.7,o-5,len,o+2)}g.stroke()}
    g.fillStyle="rgba(15,8,2,.65)";if(vert)g.fillRect(-1,0,2,H);else g.fillRect(0,-1,W,2);
    g.restore();
   }
   speckle(g,W,H,900,.3,seed+2);
  });
  return c.tex;
 }
 function wovenMap(){
  return canvasTex(128,128,(g,w,h)=>{
   g.fillStyle="#6b4a24";g.fillRect(0,0,w,h);
   for(let y=0;y<h;y+=8)for(let x=0;x<w;x+=8){const o=((x+y)/8)%2;g.fillStyle=o?"#8a6430":"#4a3118";g.fillRect(x+(o?0:1),y+(o?1:0),7,3);g.fillStyle=o?"#4a3118":"#8a6430";g.fillRect(x+(o?1:0),y+(o?0:1),3,7)}
  },[3,3]).tex;
 }
 function cobbleMaps(){
  const W=512,H=512;
  const cells=[];
  const gx=14,gy=37;
  const pts=[];for(let r=0;r<gy;r++)for(let c=0;c<gx;c++)pts.push([(c+.5+(hash(r*gx+c,41)-.5)*.7)*W/gx,(r+.5+(hash(r*gx+c,42)-.5)*.7)*H/gy,hash(r*gx+c,43)]);
  const draw=(g,bump)=>{
   g.fillStyle=bump?"#2e2e2e":"#6b6153";g.fillRect(0,0,W,H);
   for(const p of pts){
    const n=5+((p[2]*3)|0),rad=(W/gx)*.92*(.92+.16*hash(p[2]*1000|0,44)),ry0=(H/gy)*.62/((W/gx)*.62);
    g.beginPath();for(let k=0;k<n;k++){const a=k/n*TAU+p[2]*6,rr=rad*(.78+.3*hash(k+(p[2]*1000|0),45));g.lineTo(p[0]+Math.cos(a)*rr,p[1]+Math.sin(a)*rr*ry0)}g.closePath();
    if(bump){g.fillStyle="rgb("+(150+p[2]*90|0)+","+(150+p[2]*90|0)+","+(150+p[2]*90|0)+")";g.fill()}
    else{const v=p[2];const dk2=hash((p[2]*10000)|0,61);const mul=dk2<.18?.58:(dk2>.93?1.42:(dk2>.86?1.18:1));
     g.fillStyle="rgb("+(Math.min(255,88+v*62)*mul|0)+","+(Math.min(255,80+v*54)*mul|0)+","+(Math.min(255,70+v*44)*mul|0)+")";g.fill();g.strokeStyle="rgba(40,34,26,.45)";g.lineWidth=1.2;g.stroke();
     const gr=g.createLinearGradient(p[0]-rad,p[1]-rad,p[0]+rad,p[1]+rad);gr.addColorStop(0,"rgba(255,235,200,.13)");gr.addColorStop(1,"rgba(0,0,0,.34)");g.fillStyle=gr;g.fill()}
   }
   if(!bump)speckle(g,W,H,7000,.3,77)
  };
  const col=canvasTex(W,H,(g)=>draw(g,false),[3,14]);
  const bump=canvasTex(W,H,(g)=>draw(g,true),[3,14]);
  return {map:col.tex,bump:bumpFrom(bump.canvas,[3,14])};
 }
 function clothMap(c1,c2,seed){
  return canvasTex(128,128,(g,w,h)=>{g.fillStyle=c1;g.fillRect(0,0,w,h);
   for(let y=0;y<h;y+=12){g.fillStyle=c2;g.globalAlpha=.55;g.fillRect(0,y,w,5)}g.globalAlpha=1;speckle(g,w,h,500,.25,seed)}).tex;
 }

 /* ---------- مواد ---------- */
 const MATS={};
 function mats(){
  if(MATS.brick)return MATS;
  const b=brickMaps();
  MATS.brick=new THREE.MeshStandardMaterial({map:b.map,bumpMap:b.bump,bumpScale:.075,roughness:.98,metalness:0,color:0xc6bdb4});
  const p1=plasterMaps("#c9c2b2",3,true);MATS.plasterA=new THREE.MeshStandardMaterial({map:p1.map,bumpMap:p1.bump,bumpScale:.22,roughness:.95,color:0xc2c4c2});
  const p2=plasterMaps("#c3bdaf",5,true);MATS.plasterB=new THREE.MeshStandardMaterial({map:p2.map,bumpMap:p2.bump,bumpScale:.22,roughness:.95,color:0xbdbebc});
  const p3=plasterMaps("#b8b6ac",8,true);MATS.plasterC=new THREE.MeshStandardMaterial({map:p3.map,bumpMap:p3.bump,bumpScale:.22,roughness:.95,color:0xb6b8b6});
  const cb=cobbleMaps();MATS.ground=new THREE.MeshStandardMaterial({map:cb.map,bumpMap:cb.bump,bumpScale:3,roughness:.92,color:0xffd9a6});
  MATS.woodDark=new THREE.MeshStandardMaterial({map:woodMap("#4a2e18",31,4,true),roughness:.8});
  MATS.woodMid=new THREE.MeshStandardMaterial({map:woodMap("#7a4e2a",32,3,true),roughness:.78});
  MATS.woodBlue=new THREE.MeshStandardMaterial({map:woodMap("#2f5f78",33,5,true),roughness:.74});
  MATS.woodGreen=new THREE.MeshStandardMaterial({map:woodMap("#3f6b4a",34,5,true),roughness:.74});
  MATS.seat=new THREE.MeshStandardMaterial({map:wovenMap(),roughness:.9});
  MATS.metal=new THREE.MeshStandardMaterial({color:0x34312d,roughness:.5,metalness:.7});
  MATS.tin=new THREE.MeshStandardMaterial({color:0x9a9a94,roughness:.45,metalness:.8});
  MATS.glass=new THREE.MeshStandardMaterial({color:0x182026,roughness:.08,metalness:.6});
  MATS.glassWarm=new THREE.MeshStandardMaterial({color:0x3a2210,emissive:0xff9a3c,emissiveIntensity:.9,roughness:.2});
  MATS.stone=new THREE.MeshStandardMaterial({color:0xb4aa98,roughness:.9});
  MATS.marble=(()=>{const c=document.createElement("canvas");c.width=128;c.height=128;const g=c.getContext("2d");
   g.fillStyle="#b6ad9c";g.fillRect(0,0,128,128);
   for(let i=0;i<26;i++){g.strokeStyle="rgba(120,112,98,"+(.10+.14*hash(i,401)).toFixed(2)+")";g.lineWidth=.7+hash(i,402)*1.4;
    g.beginPath();g.moveTo(hash(i,403)*128,0);g.bezierCurveTo(hash(i,404)*128,42,hash(i,405)*128,86,hash(i,406)*128,128);g.stroke()}
   for(let i=0;i<9;i++){const x=hash(i,411)*128,y=hash(i,412)*128,r=5+hash(i,413)*16;
    const gr=g.createRadialGradient(x,y,1,x,y,r);gr.addColorStop(0,"rgba(72,60,44,.22)");gr.addColorStop(1,"rgba(72,60,44,0)");g.fillStyle=gr;g.fillRect(x-r,y-r,r*2,r*2)}
   const t=new THREE.CanvasTexture(c);t.wrapS=t.wrapT=THREE.RepeatWrapping;
   return new THREE.MeshStandardMaterial({map:t,color:0xcac2b2,roughness:.42})})();
  MATS.dark=new THREE.MeshStandardMaterial({color:0x120c08,roughness:1});
  MATS.laundry=[clothMap("#cdc8bb","#b4ae9f",11),clothMap("#6d848c","#5c727a",12),clothMap("#8d6a60","#75544c",13),clothMap("#bdb094","#a4977c",14),clothMap("#d9d6cd","#c1beb3",15),clothMap("#75786f","#5f625a",16)].map(t=>new THREE.MeshStandardMaterial({map:t,roughness:1,side:THREE.DoubleSide}));
  MATS.cloth=[clothMap("#dcd6c6","#c2bba8",1),clothMap("#45606a","#364d56",2),clothMap("#8a5044","#6f3e35",3),clothMap("#b09054","#96793f",4),clothMap("#e2e0d8","#cac8c0",5)].map(t=>new THREE.MeshStandardMaterial({map:t,roughness:1,side:THREE.DoubleSide}));
  return MATS;
 }
 const BX=(w,h,d,m,x,y,z,parent,cast)=>{const o=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),m);o.position.set(x,y,z);o.castShadow=cast!==false;o.receiveShadow=true;if(parent)parent.add(o);return o};
 const CY=(r1,r2,h,m,x,y,z,parent,seg)=>{const o=new THREE.Mesh(new THREE.CylinderGeometry(r1,r2,h,seg||14),m);o.position.set(x,y,z);o.castShadow=true;o.receiveShadow=true;if(parent)parent.add(o);return o};

 /* ---------- حاجات حقيقية الشكل ---------- */
 function chair(M,seed){ /* كرسي قهوة بلدي: رجلين خلفية طويلة، مقعد قش، ٣ شرايح ضهر، وصلات */
  const g=new THREE.Group(),W=.42,D=.40,SH=.45;
  const wood=seed%2?M.woodDark:M.woodMid;
  for(const sx of[-1,1])for(const sz of[-1,1]){
   const back=sz<0;
   const leg=CY(.016,.021,back?.92:SH,wood,sx*(W/2-.02),(back?.46:SH/2),sz*(D/2-.02),g,10);
   if(back){leg.rotation.x=-.05;leg.position.z-=.01}
  }
  BX(W,.035,D,M.seat,0,SH,0,g);
  BX(W+.02,.03,.03,wood,0,SH-.02,D/2-.01,g);BX(W+.02,.03,.03,wood,0,SH-.02,-D/2+.01,g);
  BX(.03,.03,D,wood,-W/2+.01,SH-.02,0,g);BX(.03,.03,D,wood,W/2-.01,SH-.02,0,g);
  for(const sx of[-1,1]){BX(.022,.022,D-.06,wood,sx*(W/2-.02),.19,0,g);}
  BX(W-.06,.022,.022,wood,0,.17,D/2-.04,g);
  for(let i=0;i<3;i++){const s=BX(W-.07,.07,.018,wood,0,.62+i*.1,-D/2-.02-.01*i,g);s.rotation.x=-.08-.02*i;s.scale.y=1-.06*i}
  g.rotation.y=(hash(seed,3)-.5)*.5;
  return g;
 }
 function table(M,sq){ /* ترابيزة قهوة: وش رخام/مفرش، رجل معدن بصليب */
  const g=new THREE.Group(),H=.72;
  const top=sq?BX(.62,.035,.62,M.marble,0,H,0,g):CY(.34,.34,.035,M.marble,0,H,0,g,28);
  BX(.64,.012,.64,M.metal,0,H-.024,0,g).visible=!!sq;
  CY(.022,.03,H-.03,M.metal,0,H/2-.015,0,g,12);
  for(let i=0;i<4;i++){const a=i*Math.PI/2;const f=BX(.30,.025,.04,M.metal,Math.cos(a)*.15,.02,Math.sin(a)*.15,g);f.rotation.y=-a}
  return g;
 }
 function glassCup(M,tea){
  const g=new THREE.Group();
  const gl=new THREE.Mesh(new THREE.CylinderGeometry(.034,.027,.085,18,1,true),new THREE.MeshStandardMaterial({color:0xffffff,transparent:true,opacity:.28,roughness:.05,metalness:.1,side:THREE.DoubleSide}));
  gl.position.y=.0425;g.add(gl);
  if(tea){const t=CY(.031,.026,.07,new THREE.MeshStandardMaterial({color:0x8a3a0a,emissive:0x3a1200,emissiveIntensity:.6,transparent:true,opacity:.92,roughness:.2}),0,.037,0,g,18)}
  const sa=CY(.058,.05,.008,new THREE.MeshStandardMaterial({color:0xece8de,roughness:.4}),0,.004,0,g,24);
  return g;
 }
 function windowUnit(M,o){ /* شباك: حلق خشب، عتبة، زجاج غاير، شيش بشرائح */
  const g=new THREE.Group(),w=o.w||.9,h=o.h||1.35,fm=o.frame||M.woodGreen;
  BX(w+.2,h+.2,.05,M.dark,0,0,-.01,g,false);
  BX(w+.14,.07,.09,fm,0,h/2+.04,.02,g);BX(w+.14,.07,.09,fm,0,-h/2-.02,.02,g);
  BX(.07,h+.1,.09,fm,-w/2-.03,0,.02,g);BX(.07,h+.1,.09,fm,w/2+.03,0,.02,g);
  BX(.04,h,.05,fm,0,0,.0,g);BX(w,.04,.05,fm,0,h*.1,.0,g);
  const glass=BX(w-.02,h-.02,.015,o.lit?M.glassWarm:M.glass,0,0,-.02,g,false);
  BX(w+.34,.07,.30,M.stone,0,-h/2-.1,.1,g);
  BX(w+.34,.03,.34,M.stone,0,-h/2-.14,.1,g);
  const open=o.open==null?.6:o.open;
  for(const sx of[-1,1]){
   const sh=new THREE.Group();sh.position.set(sx*(w/2+.03),0,.07);
   sh.rotation.y=-sx*open*1.35;
   const pw=w/2;
   BX(pw,h,.025,M.woodDark,-sx*pw/2,0,0,sh);
   for(let i=0;i<14;i++){const sl=BX(pw-.06,.04,.012,fm,-sx*pw/2,-h/2+.06+i*(h-.1)/13,.02,sh);sl.rotation.x=.5}
   g.add(sh);
  }
  return g;
 }
 function balcony(M,w){
  const g=new THREE.Group();
  BX(w,.1,.9,M.stone,0,0,.45,g);
  for(let i=0;i<=Math.round(w/.18);i++)BX(.025,.9,.025,M.metal,-w/2+.04+i*(w-.08)/Math.round(w/.18),.5,.88,g);
  BX(w,.04,.04,M.metal,0,.95,.88,g);BX(w,.03,.03,M.metal,0,.1,.88,g);
  for(const sx of[-1,1])for(let i=0;i<=4;i++)BX(.025,.9,.025,M.metal,sx*(w/2-.04),.5,.1+i*.19,g);
  return g;
 }
 function laundry(M,x0,y0,z0,x1,y1,z1,n,seed){
  const g=new THREE.Group();
  const a=new THREE.Vector3(x0,y0,z0),b=new THREE.Vector3(x1,y1,z1);
  const pts=[];for(let i=0;i<=24;i++){const k=i/24;pts.push(new THREE.Vector3().lerpVectors(a,b,k).add(new THREE.Vector3(0,-Math.sin(k*Math.PI)*.35,0)))}
  const rope=new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts),24,.006,4),M.metal);g.add(rope);
  g.userData.items=[];
  for(let i=0;i<n;i++){
   const k=(i+.7)/(n+.4),p=new THREE.Vector3().lerpVectors(a,b,k);p.y-=Math.sin(k*Math.PI)*.35;
   const big=hash(i,seed+31)>.78;const cw=(big?1.1:.3)+hash(i,seed)*.4,ch=(big?1.0:.4)+hash(i,seed+1)*.62;
   const geo=new THREE.PlaneGeometry(cw,ch,6,8);geo.translate(0,-ch/2,0);
   const m=new THREE.Mesh(geo,M.laundry[(i+seed)%M.laundry.length]);m.position.copy(p);
   m.position.y-=.05+hash(i,seed+21)*.34;m.rotation.y=(hash(i,seed+22)-.5)*(big?1.15:.42);m.rotation.z=(hash(i,seed+23)-.5)*(big?.5:.15);
   m.castShadow=true;m.receiveShadow=true;
   m.userData={base:geo.attributes.position.array.slice(),ch,ph:hash(i,seed+3)*TAU};g.add(m);g.userData.items.push(m);
   for(const px of[-cw*.35,cw*.35]){const pg=BX(.025,.07,.02,M.woodMid,p.x+px,p.y,p.z,g,false)}
  }
  return g;
 }

 /* ---------- بناء المشهد ---------- */
 let GLBCACHE={};
 function glbLoad(url,cb){
  if(window.__glbLoading){window.__glbQueue=window.__glbQueue||[];window.__glbQueue.push([url,cb]);return}
  const go=()=>{if(!(window.THREE&&THREE.GLTFLoader)){cb(null);return}
   if(GLBCACHE[url]){cb(GLBCACHE[url]);return}
   new THREE.GLTFLoader().load(url,g=>{GLBCACHE[url]=g;cb(g)},undefined,()=>cb(null))};
  if(window.THREE&&THREE.GLTFLoader)return go();
  window.__glbLoading=1;
  const s=document.createElement("script");s.src="vendor/three/GLTFLoader.js";
  s.onload=()=>{window.__glbLoading=0;go();(window.__glbQueue||[]).forEach(q=>glbLoad(q[0],q[1]));window.__glbQueue=[]};
  s.onerror=()=>{window.__glbLoading=0;cb(null)};document.head.appendChild(s);
 }
 function build(p){
  const M=mats();
  if(p.flatWall){[M.plasterA,M.plasterB,M.plasterC].forEach(mm=>{mm.map=null;mm.bumpMap=null;mm.needsUpdate=true})}
  S=new THREE.Scene();ANIM={laundry:[],steam:[],pigeons:[],dust:null,cat:null,boy:null,tuk:null};
  const AW=4.4,ZF=-40,ZN=14;
  S.background=new THREE.Color(0xf2c48a);
  S.fog=new THREE.FogExp2(0xc9c2b6,.024);
  /* أرضية */
  const gGeo=new THREE.PlaneGeometry(AW,ZN-ZF,26,64);
  {const pa=gGeo.attributes.position;for(let i=0;i<pa.count;i++){const xx=pa.getX(i);pa.setZ(i,.036*(1-Math.pow(Math.abs(xx)/(AW/2),2)))}gGeo.computeVertexNormals()}
  const gr=new THREE.Mesh(gGeo,M.ground);gr.rotation.x=-Math.PI/2;gr.position.set(0,0,(ZN+ZF)/2);gr.receiveShadow=true;S.add(gr);
  /* مصرف على جنب الحارة: مجرى حجر بحوايط + غطيان حديد */
  const gutX=AW/2-.62;
  BX(.26,.012,ZN-ZF,new THREE.MeshStandardMaterial({color:0x3b322a,roughness:.5}),gutX,.008,(ZN+ZF)/2,S,false);
  for(const gx2 of[gutX-.15,gutX+.15])BX(.05,.022,ZN-ZF,M.stone,gx2,.012,(ZN+ZF)/2,S,false);
  for(let i=0;i<10;i++)BX(.24,.018,.46,M.metal,gutX,.017,10.5-i*4.4,S,false);
  /* واجهات: يمين ويسار. قاعدة طوب وفوقها بياض مبقّع */
  const sides=[{x:-AW/2,dir:1,plas:[M.plasterA,M.plasterB]},{x:AW/2,dir:-1,plas:[M.plasterC,M.plasterA]}];
  let seed=0;
  for(const sd of sides){
   let z=ZN;
   while(z>ZF){
    const len=3.4+hash(seed,5)*2.6, hgt=8.5+hash(seed,6)*3.2, top=sd.plas[seed%2];
    const zc=z-len/2;seed++;
    const brickH=hash(seed,81)<.22?0:(1.05+hash(seed,82)*.75);
    const bm=M.brick.clone();bm.map=M.brick.map.clone();bm.map.needsUpdate=true;bm.map.repeat.set(len/1.45,brickH/1.02);bm.bumpMap=M.brick.bumpMap.clone();bm.bumpMap.repeat.copy(bm.map.repeat);bm.bumpMap.needsUpdate=true;bm.map.offset.set(hash(seed,71)*.8,hash(seed,72)*.8);bm.color.setScalar(.78+hash(seed,73)*.34);
    const cafeSeg=(sd.dir>0&&zc<-2.2&&zc>-11.2);
    if(!cafeSeg&&brickH>0)BX(.3,brickH,len,[bm,bm,bm,bm,bm,bm],sd.x+sd.dir*.15,brickH/2,zc,S);
    const pm=top.clone();pm.map=top.map.clone();pm.map.repeat.set(len/3,(hgt-brickH)/3);pm.map.needsUpdate=true;if(top.bumpMap){pm.bumpMap=top.bumpMap.clone();pm.bumpMap.repeat.copy(pm.map.repeat);pm.bumpMap.needsUpdate=true}
    if(cafeSeg){
     const openTop=2.4;
     BX(.3,hgt-openTop,len,pm,sd.x+sd.dir*.15,openTop+(hgt-openTop)/2,zc,S);
     BX(.34,.22,len,M.woodDark,sd.x+sd.dir*.15,openTop+.06,zc,S);
    } else {
     BX(.3,hgt-brickH,len,pm,sd.x+sd.dir*.15,brickH+(hgt-brickH)/2,zc,S);
    }
    if(brickH>0)BX(.5,.14,len+.04,M.stone,sd.x+sd.dir*.02,brickH+.05,zc,S);
    BX(.55,.2,len+.1,M.stone,sd.x+sd.dir*.08,hgt,zc,S);
    /* شبابيك في الأدوار */
    const nW=Math.max(1,Math.round(len/1.9));
    for(let fl=0;fl<3;fl++)for(let k=0;k<nW;k++){
     if(fl===0&&sd.dir>0&&zc<ZN-1&&zc>-11)continue;
     const wz=z-len*(k+.5)/nW,wy=3.5+fl*2.5;
     if(hash(seed*7+fl,k)<.18)continue;
     const wu=windowUnit(M,{w:.82,h:1.3,frame:hash(seed+fl,k+3)>.5?M.woodGreen:M.woodBlue,open:.2+hash(seed+fl,k)*.9,lit:hash(seed*3+fl,k+8)>.7});
     wu.position.set(sd.x+sd.dir*.3,wy,wz);wu.rotation.y=sd.dir>0?Math.PI/2:-Math.PI/2;S.add(wu);
     if(fl===1&&hash(seed,k+11)>.45){const b=balcony(M,1.5);b.position.set(sd.x+sd.dir*.3,wy-.78,wz);b.rotation.y=sd.dir>0?Math.PI/2:-Math.PI/2;S.add(b)}
    }
    /* خزان مية وصلات سطح */
    BX(.9,.12,len,M.stone,sd.x+sd.dir*.6,hgt-.02,zc,S);
    BX(.12,.5,len,pm,sd.x+sd.dir*.1,hgt+.25,zc,S);BX(.12,.5,len,pm,sd.x+sd.dir*1.1,hgt+.25,zc,S);
    BX(.9,.5,.12,pm,sd.x+sd.dir*.6,hgt+.25,zc-len/2,S);
    if(hash(seed,14)>.35){const ax=sd.x+sd.dir*.7;BX(.03,1.6,.03,M.metal,ax,hgt+.9,zc+.6,S);for(let k=0;k<4;k++)BX(.5-k*.08,.02,.02,M.metal,ax,hgt+.7+k*.3,zc+.6,S)}
    if(hash(seed,15)>.55){const dsh=new THREE.Mesh(new THREE.SphereGeometry(.35,14,8,0,TAU,0,1.1),M.tin);dsh.position.set(sd.x+sd.dir*.8,hgt+.6,zc-.8);dsh.rotation.z=sd.dir*.6;dsh.castShadow=true;S.add(dsh)}
    if(hash(seed,12)>.4){const t=CY(.5,.5,.9,M.tin,sd.x+sd.dir*.7,hgt+1.05,zc+.9,S,18);for(const lx of[-.35,.35])for(const lz of[-.35,.35])BX(.05,.6,.05,M.metal,sd.x+sd.dir*.7+lx,hgt+.35,zc+.9+lz,S)}
    z-=len;
   }
  }
  /* حبال غسيل عرض الحارة */
  const L1=laundry(M,-AW/2+.2,7.2,2.5,AW/2-.2,7.5,2.5,5,1),L2=laundry(M,-AW/2+.2,5.4,-6,AW/2-.2,5.7,-6.4,6,7),L3=laundry(M,-AW/2+.2,8.4,-15,AW/2-.2,8.2,-15,4,13);
  [L1,L2,L3].forEach(l=>{S.add(l);ANIM.laundry.push(...l.userData.items)});
  /* ===== قهوة بلدي على الشمال ===== */
  const cx=-AW/2;
  const cafe=new THREE.Group();cafe.position.y=.024;S.add(cafe);
  /* فتحة الواجهة: بنركّب إطار خشب وتندة */
  BX(.35,.2,8,M.woodDark,cx+.18,2.45,-6.6,cafe);
  for(const zz of[-2.7,-10.5])BX(.3,2.4,.28,M.woodMid,cx+.2,1.2,zz,cafe);
  BX(.12,2.05,.14,M.woodMid,cx+.14,1.02,-6.6,cafe);
  /* تندة واحدة متصلة: ورقة مائلة + حاشية + شراشيب + كوابيل في الحيطة كل ٣ شراشيب */
  const awY=3.18,awW=1.28,awL=8.4,awTilt=-.15;
  const aw=BX(awW,.06,awL,M.cloth[2],cx+.78,awY,-6.6,cafe);aw.rotation.z=awTilt;
  const awUnder=BX(awW-.06,.02,awL-.06,new THREE.MeshStandardMaterial({color:0x6e5a4c,roughness:1}),cx+.78,awY-.042,-6.6,cafe,false);awUnder.rotation.z=awTilt;
  const awOutX=cx+.78+Math.cos(awTilt)*awW/2, awOutY=awY+Math.sin(awTilt)*awW/2;
  const val=BX(.03,.18,awL,M.cloth[2],awOutX,awOutY-.09,-6.6,cafe);
  const scG=new THREE.CircleGeometry(.345,16,Math.PI,Math.PI);
  for(let i=0;i<14;i++){const sc=new THREE.Mesh(scG,M.cloth[0]);sc.position.set(awOutX+.015,awOutY-.17,-2.6-i*.6);sc.rotation.y=Math.PI/2;sc.castShadow=true;cafe.add(sc)}
  for(let i=0;i<14;i+=3){
   const bz=-2.6-i*.6;
   const dx=awOutX-(cx+.2),dy=(awOutY-.06)-2.60,len=Math.hypot(dx,dy);
   const st=BX(len,.05,.05,M.metal,cx+.2+dx/2,2.60+dy/2,bz,cafe);st.rotation.z=Math.atan2(dy,dx);
   BX(.07,.26,.07,M.metal,cx+.21,2.60,bz,cafe);
  }
  BX(2.4,.05,.6,M.woodDark,cx+.3,3.15,-6.6,cafe,false);
  /* غرفة القهوة من جوه: جدران وسقف وأرضية، مقفولة */
  const room=new THREE.Mesh(new THREE.BoxGeometry(3.2,2.35,7.9),new THREE.MeshStandardMaterial({color:0x1b100a,roughness:.99,side:THREE.BackSide}));
  room.position.set(cx-1.55,1.17,-6.6);room.receiveShadow=true;cafe.add(room);
  for(let r=0;r<3;r++){BX(.2,.04,5.6,M.woodDark,cx-.62,1.05+r*.44,-6.6,cafe);
   BX(.05,.02,5.6,M.woodMid,cx-.72,1.05+r*.44,-6.6,cafe,false);
   for(let k=0;k<18;k++){const gl=glassCup(M,hash(k,r)>.5);gl.position.set(cx-.6,1.07+r*.44,-4.1-k*.3);gl.scale.setScalar(.95);cafe.add(gl)}}
  const sg2=new THREE.Mesh(new THREE.PlaneGeometry(2.2,1.2),new THREE.MeshStandardMaterial({color:0x6a4a2a,roughness:1}));sg2.position.set(cx-3.1,1.9,-8.2);sg2.rotation.y=Math.PI/2;cafe.add(sg2);
  /* جوه: أرضية دافية وضوء وبنك وموقد */
  BX(2.6,.02,7.4,new THREE.MeshStandardMaterial({color:0x3a2c20,roughness:.92}),cx-1.35,.012,-6.6,cafe,false);
  BX(.15,2.3,7.4,new THREE.MeshStandardMaterial({color:0x2b1c12,roughness:.98}),cx-3.1,1.15,-6.6,cafe);
  for(let i=0;i<5;i++){BX(1.2,.05,.3,M.woodMid,cx-2.65+.0,1.2+i*.35,-3.5-i*0.9,cafe).rotation.y=0}
  const bank=BX(2.4,1.05,.7,M.woodDark,cx-.9,.52,-9.4,cafe);BX(2.5,.06,.8,M.marble,cx-.9,1.07,-9.4,cafe);
  BX(.5,.92,3.2,M.woodDark,cx-.55,.46,-5.6,cafe);
  BX(.62,.07,3.3,M.marble,cx-.55,.95,-5.6,cafe);
  /* موقد وإبريق */
  const stove=BX(.55,.7,.5,M.metal,cx-1.3,.35,-4.1,cafe);
  const pot=CY(.12,.16,.22,new THREE.MeshStandardMaterial({color:0xb87333,roughness:.35,metalness:.85}),cx-1.3,.81,-4.1,cafe,18);
  const kt=CY(.05,.1,.14,M.tin,cx-1.3,.99,-4.1,cafe,14);
  /* ترابيزات وكراسي بره على الحارة: مفيش تداخل، كل ترابيزة بتشيل ٢-٣ كراسي */
  const T=[[-1.55,-5.2],[-1.55,-7.4],[-1.0,-3.4],[-1.25,-9.0]];
  T.forEach((tp,i)=>{
   const tb=table(M,i%2===0);tb.position.set(tp[0],0,tp[1]);cafe.add(tb);
   const ch=i===1?3:2;
   for(let c=0;c<ch;c++){
    const a=(i*1.1)+c*(TAU/ch)*0.9+(c?0.4:0);
    const r=.63;
    const cr=chair(M,i*5+c);cr.position.set(tp[0]+Math.cos(a)*r,0,tp[1]+Math.sin(a)*r);cr.rotation.y=-a-Math.PI/2+(hash(i,c)-.5)*.3;cafe.add(cr)}
   if(i===0){const cup=glassCup(M,true);cup.position.set(tp[0]+.1,.738,tp[1]-.05);cafe.add(cup);const sp=glassCup(M,false);sp.position.set(tp[0]-.12,.738,tp[1]+.1);cafe.add(sp)}
  });
  /* طاولة نرد */
  const bg=BX(.55,.04,.38,M.woodDark,-.8,.74,-6.4,cafe);bg.visible=false;
  /* زبون قاعد على الترابيزة في الضل */
  {
   const man=new THREE.Group();man.position.set(-1.9,.024,-5.2);man.rotation.y=Math.PI/2;
   const shirt3=new THREE.MeshStandardMaterial({color:0x3a3a30,roughness:.95});
   const pant3=new THREE.MeshStandardMaterial({color:0x26262c,roughness:.95});
   const skin3=new THREE.MeshStandardMaterial({color:0x8a6042,roughness:.75});
   const seatY=.46;
   BX(.34,.16,.28,pant3,0,seatY+.08,0,man);
   const back3=BX(.36,.42,.1,shirt3,0,seatY+.34,-.12,man);back3.rotation.x=-.12;
   BX(.42,.14,.24,shirt3,0,seatY+.52,.02,man);
   BX(.3,.34,.2,shirt3,0,seatY+.34,.04,man);
   CY(.045,.05,.1,skin3,0,seatY+.63,.03,man,10);
   const head3=new THREE.Mesh(new THREE.SphereGeometry(.1,18,14),skin3);head3.position.set(0,seatY+.73,.04);head3.scale.set(.95,1.05,.95);man.add(head3);
   const cap3=new THREE.Mesh(new THREE.SphereGeometry(.104,16,12,0,TAU,0,Math.PI*.45),new THREE.MeshStandardMaterial({color:0x4a4238,roughness:1}));cap3.position.set(0,seatY+.755,.04);man.add(cap3);
   BX(.2,.015,.09,new THREE.MeshStandardMaterial({color:0x4a4238,roughness:1}),0,seatY+.735,.14,man,false);
   for(const sx of[-1,1]){
    const up=CY(.048,.045,.3,shirt3,sx*.2,seatY+.44,.05,man,10);up.rotation.x=-.55;up.rotation.z=sx*.12;
    const fo=CY(.042,.038,.3,skin3,sx*.2,seatY+.3,.24,man,10);fo.rotation.x=-1.15;
    const hand3=new THREE.Mesh(new THREE.SphereGeometry(.042,10,8),skin3);hand3.position.set(sx*.2,seatY+.22,.37);man.add(hand3);
   }
   for(const sx of[-1,1]){
    const th3=CY(.075,.068,.42,pant3,sx*.1,seatY-.02,.14,man,10);th3.rotation.x=-1.4;
    const sh3=CY(.06,.055,.44,pant3,sx*.1,.13,.4,man,10);sh3.rotation.x=.08;
    BX(.09,.05,.19,new THREE.MeshStandardMaterial({color:0x2a1e16,roughness:.9}),sx*.1,.06,.62,man);
   }
   man.traverse(o=>{if(o.isMesh){o.castShadow=true;o.receiveShadow=true}});
   cafe.add(man);
  }
  /* نور جوه القهوة: لمبتين بس، غرفة غامقة */
  for(let i=0;i<2;i++){const bz=-4.6-i*3.2;
   BX(.008,.5,.008,M.dark,cx-.85,2.12,bz,cafe,false);
   const bulb=new THREE.Mesh(new THREE.SphereGeometry(.07,12,10),new THREE.MeshBasicMaterial({color:0xffe6bc}));bulb.position.set(cx-.85,1.86,bz);cafe.add(bulb);
   const gl2=new THREE.Mesh(new THREE.SphereGeometry(.12,12,10),new THREE.MeshBasicMaterial({map:softDot(),color:0xffb45c,transparent:true,opacity:.6,depthWrite:false,blending:THREE.AdditiveBlending}));gl2.position.copy(bulb.position);gl2.scale.set(1.5,1.5,1.5);cafe.add(gl2);
   const pl=new THREE.PointLight(0xffa244,1.6,3.6,2.0);pl.position.set(cx-.85,1.82,bz);cafe.add(pl);
  }
  const stoveGlow=new THREE.PointLight(0xff7a20,1.2,1.7,2.2);stoveGlow.position.set(cx-1.3,.86,-4.1);cafe.add(stoveGlow);
  const backTex=(()=>{const c=document.createElement("canvas");c.width=128;c.height=128;const g=c.getContext("2d");
   g.fillStyle="#1d120b";g.fillRect(0,0,128,128);
   for(let i=0;i<2;i++){const gr=g.createRadialGradient(64,44+i*52,2,64,44+i*52,44);gr.addColorStop(0,"rgba(120,70,32,.34)");gr.addColorStop(1,"rgba(20,12,6,0)");g.fillStyle=gr;g.fillRect(0,0,128,128)}
   return new THREE.CanvasTexture(c)})();
  const flame=new THREE.Mesh(new THREE.ConeGeometry(.075,.26,10),new THREE.MeshBasicMaterial({color:0xffb848}));flame.position.set(cx-1.3,.79,-4.1);cafe.add(flame);ANIM.flame=flame;
  /* ===== كشك على اليمين ===== */
  const kx=AW/2-.62;
  const ks=new THREE.Group();ks.position.set(kx,.016,-1.2);S.add(ks);
  BX(1.0,1.9,1.5,M.woodBlue,0,.95,0,ks);BX(1.12,.08,1.62,M.woodDark,0,1.95,0,ks);
  BX(.82,.62,.08,new THREE.MeshStandardMaterial({color:0x1a1310,emissive:0x4a2408,emissiveIntensity:.4,roughness:.6}),-.04,1.25,.78,ks).rotation.y=0;
  BX(.9,.05,.05,M.woodDark,0,1.57,.79,ks);BX(.9,.05,.05,M.woodDark,0,.93,.79,ks);BX(.05,.64,.05,M.woodDark,-.44,1.25,.79,ks);BX(.05,.64,.05,M.woodDark,.44,1.25,.79,ks);
  const kshelf=BX(.9,.05,.34,M.woodMid,0,.95,.92,ks);
  /* بضاعة مكوّمة ورا الشباك */
  for(let i=0;i<4;i++){BX(.13,.2,.09,M.cloth[i%5],-.34+i*.16,1.06,.9,ks);BX(.12,.16,.08,M.cloth[(i+2)%5],-.33+i*.16,1.24,.9,ks)}
  /* ستاند مقرمشات معلق */
  for(let i=0;i<9;i++)BX(.11,.13,.02,M.cloth[(i*3)%5],.3,1.62-i*.13,.9,ks,false);
  BX(.12,.02,.02,M.metal,.3,1.72,.9,ks,false);
  /* تلاجة صغيرة */
  BX(.42,.72,.38,new THREE.MeshStandardMaterial({color:0xd6d2c6,roughness:.5}),.28,.36,-.55,ks);
  BX(.3,.5,.02,new THREE.MeshStandardMaterial({color:0x2a3238,emissive:0x6a4a18,emissiveIntensity:.35,roughness:.3}),.28,.5,-.36,ks,false);
  /* كرسي ورا الكشك */
  const kst=BX(.34,.05,.34,M.woodMid,-.55,.46,-.35,ks);for(const c of[[-.14,-.14],[.14,-.14],[-.14,.14],[.14,.14]])BX(.035,.46,.035,M.woodDark,-.55+c[0],.23,-.35+c[1],ks);
  /* لوحة أسعار */
  const ptxt=(()=>{const c=document.createElement("canvas");c.width=128;c.height=96;const g=c.getContext("2d");
   g.fillStyle="#e8e2d2";g.fillRect(0,0,128,96);g.fillStyle="#3a3028";g.font="bold 15px sans-serif";g.textAlign="center";
   g.fillText("أسعار",64,20);g.font="12px sans-serif";
   for(let i=0;i<4;i++){g.fillRect(14,30+i*16,52,4);g.fillRect(84,30+i*16,22,4)}
   return new THREE.CanvasTexture(c)})();
  const pb=new THREE.Mesh(new THREE.PlaneGeometry(.3,.24),new THREE.MeshStandardMaterial({map:ptxt,roughness:.9}));
  pb.position.set(-.02,1.62,.86);ks.add(pb);
  const ksign=BX(.9,.26,.04,M.woodDark,0,1.7,.78,ks);
  /* وسخ بيغمق ناحية الأرض ورطوبة */
  const grimeTex=(()=>{const c=document.createElement("canvas");c.width=32;c.height=128;const g=c.getContext("2d");const gr=g.createLinearGradient(0,128,0,0);gr.addColorStop(0,"rgba(20,12,6,.75)");gr.addColorStop(.45,"rgba(30,20,10,.28)");gr.addColorStop(1,"rgba(30,20,10,0)");g.fillStyle=gr;g.fillRect(0,0,32,128);
   for(let i=0;i<60;i++){g.fillStyle="rgba(15,10,5,"+(.05+.1*hash(i,91)).toFixed(2)+")";g.fillRect(hash(i,92)*32,hash(i,93)*128,1+hash(i,94)*4,6+hash(i,95)*30)}return new THREE.CanvasTexture(c)})();
  const grimeMat=new THREE.MeshBasicMaterial({map:grimeTex,transparent:true,depthWrite:false});
  for(const sd of sides){const gm=new THREE.Mesh(new THREE.PlaneGeometry(ZN-ZF,2.6),grimeMat);gm.rotation.y=sd.dir>0?Math.PI/2:-Math.PI/2;gm.position.set(sd.x+sd.dir*.006,1.3,(ZN+ZF)/2);S.add(gm)}
  /* تظليل التقاء الحيطة بالأرض */
  const aoTex=(()=>{const c=document.createElement("canvas");c.width=64;c.height=8;const g=c.getContext("2d");const gr=g.createLinearGradient(0,0,64,0);gr.addColorStop(0,"rgba(10,6,3,.7)");gr.addColorStop(1,"rgba(10,6,3,0)");g.fillStyle=gr;g.fillRect(0,0,64,8);return new THREE.CanvasTexture(c)})();
  for(const sd of sides){const ao=new THREE.Mesh(new THREE.PlaneGeometry(.8,ZN-ZF),new THREE.MeshBasicMaterial({map:aoTex,transparent:true,depthWrite:false}));ao.rotation.x=-Math.PI/2;ao.rotation.z=sd.dir>0?0:Math.PI;ao.position.set(sd.x+sd.dir*.4,.014,(ZN+ZF)/2);S.add(ao)}
  const blobTex=softDot();
  const blob=(x,z,r,a)=>{const m=new THREE.Mesh(new THREE.PlaneGeometry(r*2,r*2),new THREE.MeshBasicMaterial({map:blobTex,color:0x000000,transparent:true,opacity:a,depthWrite:false}));m.rotation.x=-Math.PI/2;m.position.set(x,.016,z);S.add(m)};
  T.forEach(tp=>{blob(tp[0],tp[1],.7,.5);for(let k=0;k<3;k++)blob(tp[0]+Math.cos(k*2.1)*.62,tp[1]+Math.sin(k*2.1)*.62,.33,.45)});
  blob(kx,-1.2,1.2,.5);
  /* ===== حيطة الشمال: حياة حقيقية بمقاسات حقيقية ===== */
  {
   const sdL=sides.find(q=>q.dir>0), wx=sdL.x+sdL.dir*.32;
   const mtl=(c,r,m)=>new THREE.MeshStandardMaterial({color:c,roughness:r==null?.8:r,metalness:m||0});
   const dz=0.6,dw=1.05,dh=2.1;
   BX(.16,dh+.3,dw+.3,mtl(0x9a9184,.92),wx-.06,dh/2+.1,dz,S);
   BX(.1,dh,dw+.06,mtl(0x1e1a16,.95),wx+.02,dh/2,dz,S,false);
   BX(.07,dh,dw,mtl(0x2f4a42,.62,.25),wx+.05,dh/2,dz,S);
   /* كوابل بارزة على الباب */
   for(let i=0;i<2;i++)for(let k=0;k<2;k++)
    BX(.02,.5,dw-.3,mtl(0x2a453e,.6,.2),wx+.09,.52+i*.9,dz,S,false);
   for(const py of[.32,.62,1.42,1.72])BX(.03,.03,dw-.3,mtl(0x24403a,.55,.2),wx+.1,py,dz,S,false);
   /* مقبض بلمعة */
   BX(.1,.05,.05,mtl(0x2a2622,.5,.7),wx+.1,1.02,dz+dw/2-.16,S);
   const hd2=CY(.028,.028,.11,new THREE.MeshStandardMaterial({color:0xb8a888,roughness:.35,metalness:.75}),wx+.14,1.02,dz+dw/2-.22,S,10);hd2.rotation.z=Math.PI/2;
   /* عتبة ووسخ تحت الباب */
   BX(.5,.09,dw+.5,mtl(0xa9a091,.9),wx-.12,.045,dz,S);
   const dgr=(()=>{const c=document.createElement("canvas");c.width=64;c.height=64;const g=c.getContext("2d");
    const gr=g.createLinearGradient(0,64,0,0);gr.addColorStop(0,"rgba(18,12,6,.75)");gr.addColorStop(1,"rgba(18,12,6,0)");
    g.fillStyle=gr;g.fillRect(0,0,64,64);return new THREE.CanvasTexture(c)})();
   const dgm=new THREE.Mesh(new THREE.PlaneGeometry(dw,.4),new THREE.MeshBasicMaterial({map:dgr,transparent:true,depthWrite:false}));
   dgm.position.set(wx+.086,.2,dz);dgm.rotation.y=Math.PI/2;S.add(dgm);
   const stx=(()=>{const c=document.createElement("canvas");c.width=256;c.height=80;const g=c.getContext("2d");
    g.fillStyle="#6b4a2e";g.fillRect(0,0,256,80);
    g.strokeStyle="rgba(30,18,8,.5)";g.lineWidth=3;g.strokeRect(6,6,244,68);
    g.fillStyle="#e8dcc0";g.font="bold 40px sans-serif";g.textAlign="center";g.textBaseline="middle";
    g.fillText("بقالة",128,44);
    return new THREE.CanvasTexture(c)})();
   BX(.07,.44,1.4,mtl(0x6b4a2e,.85),wx+.03,2.55,dz,S);
   const sf=new THREE.Mesh(new THREE.PlaneGeometry(1.3,.4),new THREE.MeshStandardMaterial({map:stx,roughness:.85}));
   sf.position.set(wx+.075,2.55,dz);sf.rotation.y=Math.PI/2;S.add(sf);
   BX(.22,.34,.28,mtl(0x8c8578,.7,.3),wx+.11,1.85,-1.35,S);
   BX(.02,.26,.2,mtl(0x2b2723,.5,.2),wx+.22,1.85,-1.35,S,false);
   const dial=(()=>{const c=document.createElement("canvas");c.width=96;c.height=96;const g=c.getContext("2d");
    g.fillStyle="#efe9d8";g.fillRect(0,0,96,96);g.strokeStyle="rgba(40,34,26,.7)";g.lineWidth=2;
    for(let i=0;i<12;i++){const a=i/12*TAU;g.beginPath();g.moveTo(48+Math.cos(a)*30,48+Math.sin(a)*30);g.lineTo(48+Math.cos(a)*40,48+Math.sin(a)*40);g.stroke()}
    g.strokeStyle="#8c2f24";g.lineWidth=3;g.beginPath();g.moveTo(48,48);g.lineTo(48+Math.cos(1.1)*34,48+Math.sin(1.1)*34);g.stroke();
    g.fillStyle="rgba(30,26,20,.55)";for(let i=0;i<3;i++)g.fillRect(18,72+i*7,60,3);
    return new THREE.CanvasTexture(c)})();
   const dpm=new THREE.Mesh(new THREE.PlaneGeometry(.17,.17),new THREE.MeshStandardMaterial({map:dial,roughness:.6}));
   dpm.position.set(wx+.232,1.87,-1.35);dpm.rotation.y=Math.PI/2;S.add(dpm);
   BX(.03,.06,.05,mtl(0x6a6458,.6,.4),wx+.235,1.72,-1.24,S,false);
   BX(.03,.03,.03,mtl(0x2a2622,.5,.6),wx+.24,1.72,-1.24,S,false);
   BX(.03,.34,.03,mtl(0x6a6458,.6,.3),wx+.24,1.85,-1.49,S,false);
   /* فوق ٢.٥م: شباك بقفلقة + مواسير + كابل ملفوف + لمبة حديد */
   {const wu2=windowUnit(M,{w:.9,h:1.35,frame:M.woodGreen,open:.85,lit:false});
    wu2.position.set(wx+.02,3.62,2.05);wu2.rotation.y=Math.PI/2;S.add(wu2);
    BX(.26,.06,1.16,mtl(0x9a9083,.92),wx+.1,4.3,2.05,S);
    BX(.3,.08,1.24,mtl(0x9d9486,.9),wx+.1,2.9,2.05,S);
    for(let k=0;k<6;k++)BX(.05,.62,.1,mtl(0x6d5b42,.85),wx+.16,3.62,1.56+k*.19,S);}
   {const wu3=windowUnit(M,{w:.8,h:1.2,frame:M.woodBlue,open:.35,lit:false});
    wu3.position.set(wx+.02,3.5,-4.15);wu3.rotation.y=Math.PI/2;S.add(wu3);
    BX(.3,.09,1.1,mtl(0xa89e90,.9),wx+.1,4.15,-4.15,S);}
   /* شباك تالت في وسط الكادر + كسرة حجرية + فتحة تهوية */
   {const wu4=windowUnit(M,{w:.85,h:1.28,frame:M.woodGreen,open:.55,lit:false});
    wu4.position.set(wx+.02,3.42,.35);wu4.rotation.y=Math.PI/2;S.add(wu4);
    BX(.22,.06,1.1,mtl(0x9a9083,.92),wx+.08,4.12,.35,S);
    BX(.2,.05,1.12,mtl(0xa2988a,.92),wx+.07,2.74,.35,S);}
   BX(.06,.05,ZN-ZF,mtl(0xa2988a,.94),wx+.05,2.58,(ZN+ZF)/2,S,false);
   {BX(.1,.22,.3,mtl(0x6d675c,.8),wx+.06,2.92,-1.95,S);
    for(let k=0;k<4;k++)BX(.02,.04,.26,mtl(0x8b857a,.7),wx+.11,2.86+k*.05,-1.95,S,false);}
   /* ماسورة مية نازلة من السطح لكابل ملتوي */
   BX(.06,6.4,.06,mtl(0x8d8578,.72,.25),wx+.05,3.6,1.05,S);
   for(const py of[2.6,4.2,5.4])BX(.1,.05,.14,mtl(0x6a6458,.7,.3),wx+.06,py,1.05,S,false);
   /* كابل ملفوف معلّق */
   {const cg=new THREE.Group();cg.position.set(wx+.09,3.05,-.75);
    for(let k=0;k<4;k++){const t=new THREE.Mesh(new THREE.TorusGeometry(.19+k*.02,.011,6,18),mtl(0x2b2723,.75));t.rotation.set(0,Math.PI/2,.1*k);cg.add(t)}
    cg.position.y=3.06;S.add(cg);}
   /* لمبة حديد على كسرة */
   {BX(.3,.05,.05,mtl(0x3a3630,.6,.5),wx+.15,4.0,-2.9,S);
    BX(.03,.34,.03,mtl(0x3a3630,.6,.5),wx+.3,3.86,-2.9,S,false);
    const shade=new THREE.Mesh(new THREE.ConeGeometry(.17,.14,12,1,true),new THREE.MeshStandardMaterial({color:0x4a5a4e,roughness:.7,metalness:.3,side:THREE.DoubleSide}));
    shade.position.set(wx+.3,3.68,-2.9);S.add(shade);
    const blb=new THREE.Mesh(new THREE.SphereGeometry(.045,10,8),new THREE.MeshBasicMaterial({color:0xffe9c4}));blb.position.set(wx+.3,3.63,-2.9);S.add(blb);}
   BX(.03,1.5,.03,mtl(0x3a3630,.7),wx+.03,1.0,-1.35,S,false);
   BX(.03,.12,.03,mtl(0x3a3630,.7),wx+.03,1.72,-1.35,S,false);
   const acz=-2.45,acy=3.62;
   BX(.28,.42,.72,mtl(0xd8d3c8,.55,.1),wx+.14,acy,acz,S);
   BX(.05,.36,.68,mtl(0xbfb9ad,.6,.1),wx+.29,acy,acz,S,false);
   for(let i=0;i<6;i++)BX(.02,.3,.02,mtl(0xc8c2b6,.6),wx+.31,acy,acz-.28+i*.11,S,false);
   for(const bz2 of[acz-.26,acz+.26]){const br=BX(.3,.04,.04,mtl(0x6f6a60,.6,.5),wx+.13,acy-.24,bz2,S);br.rotation.z=.45}
   BX(.03,acy-.1,.03,mtl(0x9a9488,.7),wx+.06,acy/2-.05,acz+.34,S,false);
   BX(.03,acy-.1,.03,mtl(0x9a9488,.7),wx+.06,acy/2-.05,acz-.34,S,false);
   const damp=(()=>{const c=document.createElement("canvas");c.width=32;c.height=128;const g=c.getContext("2d");
    const gr=g.createLinearGradient(0,0,0,128);gr.addColorStop(0,"rgba(46,40,32,.45)");gr.addColorStop(1,"rgba(46,40,32,0)");
    g.fillStyle=gr;g.fillRect(8,0,16,128);return new THREE.CanvasTexture(c)})();
   const dp=new THREE.Mesh(new THREE.PlaneGeometry(.3,1.5),new THREE.MeshBasicMaterial({map:damp,transparent:true,depthWrite:false}));
   dp.position.set(wx+.012,2.15,-1.9);dp.rotation.y=Math.PI/2;S.add(dp);
   for(const pr of[[1.45,.045],[1.62,.028]]){
    CY(pr[1],pr[1],7.4,mtl(0x8b8578,.62,.3),wx+.09,3.8,pr[0],S,10);
    for(let i=0;i<9;i++)BX(.13,.05,.13,mtl(0x6f6a60,.7,.3),wx+.09,.6+i*.8,pr[0],S,false);
   }
   /* بوسترات مطبوعة: هيدر ملوّن، عنوان عربي، سطور، صورة، واحد مقطوع وتاني متبري */
   const posterTex=(kind)=>{const c=document.createElement("canvas");c.width=256;c.height=360;const g=c.getContext("2d");
    g.fillStyle="#e9e1cc";g.fillRect(0,0,256,360);
    const head=["#8c2f24","#1f4f6b","#3f5f33"][kind%3];
    g.fillStyle=head;g.fillRect(0,0,256,74);
    g.fillStyle="#f4efe2";g.font="bold 34px serif";g.textAlign="center";g.textBaseline="middle";
    g.fillText(["فرصة عمل","دروس خصوصية","صيانة أجهزة"][kind%3],128,38);
    /* صورة/شكل */
    g.fillStyle="#b9ab90";g.fillRect(16,86,224,104);
    g.fillStyle="#8a7c62";g.beginPath();g.arc(70,140,26,0,TAU);g.fill();
    g.fillStyle="#6e6248";g.fillRect(110,110,110,80);
    g.fillStyle="rgba(255,255,255,.25)";g.fillRect(110,110,110,10);
    /* سطور نص */
    g.fillStyle="rgba(44,38,30,.8)";
    for(let i=0;i<7;i++){const w=200-(i%3)*34;g.fillRect(24,208+i*19,w,7)}
    g.fillStyle=head;g.fillRect(24,344,120,10);
    /* قصبة/تمزّق */
    if(kind===1){g.save();g.globalCompositeOperation="destination-out";g.beginPath();g.moveTo(256,120);
     for(let k=0;k<9;k++)g.lineTo(256-18-hash(k,7)*26,120+k*13);g.lineTo(256,240);g.closePath();g.fill();g.restore()}
    if(kind===2){/* طرف متبري */
     g.save();g.globalCompositeOperation="destination-out";g.beginPath();g.moveTo(0,360);g.lineTo(52,360);g.lineTo(30,332);g.lineTo(44,318);g.lineTo(0,300);g.closePath();g.fill();g.restore()}
    return new THREE.CanvasTexture(c)};
   const posterSpots=[[-.72,1.52,.52,.72,0,0],[-1.95,1.6,.44,.62,1,-.06],[-1.86,1.44,.34,.48,2,.05]];
   for(const pp of posterSpots){
    const tex=posterTex(pp[4]);
    const pm=new THREE.Mesh(new THREE.PlaneGeometry(pp[2],pp[3]),new THREE.MeshStandardMaterial({map:tex,roughness:.95,transparent:true,alphaTest:.4}));
    pm.position.set(wx+.022+pp[4]*.004,pp[1],pp[0]);pm.rotation.y=Math.PI/2;pm.rotation.z=pp[5];pm.castShadow=false;S.add(pm);
   }
   /* بوستر متبري الطرف: زاوية ملفوفة */
   {const curl=new THREE.Mesh(new THREE.PlaneGeometry(.14,.1),new THREE.MeshStandardMaterial({color:0xf2ecdc,roughness:.9,side:THREE.DoubleSide}));
    curl.position.set(wx+.035,1.2,-.52);curl.rotation.set(0,Math.PI/2,.7);S.add(curl)}
   BX(.06,.16,.06,mtl(0x3a3630,.6,.5),wx+.03,3.35,-.2,S);
   CY(.16,.07,.14,mtl(0x8a8478,.5,.4),wx+.2,3.22,-.2,S,14);
   BX(.1,.02,.1,new THREE.MeshBasicMaterial({color:0xffe2b0}),wx+.2,3.15,-.2,S,false);
  }
  /* آخر مدماكين مبلولين عند الأرض */
  const wetMat=new THREE.MeshStandardMaterial({color:0x3c322a,roughness:.3,metalness:.18});
  for(const sd of sides){const segs=sd.dir>0?[[ZN,-2.2],[-11.2,ZF]]:[[ZN,ZF]];
   for(const zz of segs){BX(.02,.24,Math.abs(zz[0]-zz[1]),wetMat,sd.x+sd.dir*.32,.12,(zz[0]+zz[1])/2,S,false)}}
  /* حيطة اليمين: كابلات ولافتة ووسخ عند الأرض */
  {
   const sdR2=sides.find(q=>q.dir<0), wx4=sdR2.x+sdR2.dir*.34;
   const cab2=new THREE.MeshStandardMaterial({color:0x1c1a18,roughness:.85});
   for(const cb of[[3.2,-2,-16,.08],[4.2,0,-12,.06],[2.9,-18,-30,.1]]){
    const cy3=cb[0],cz3a=cb[1],cz3b=cb[2],sg3=cb[3];
    const pts=[];for(let i=0;i<=14;i++){const k=i/14;pts.push(new THREE.Vector3(wx4,cy3-Math.sin(k*Math.PI)*sg3,cz3a+(cz3b-cz3a)*k))}
    const m=new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts),14,.013,5),cab2);m.castShadow=true;S.add(m);
    for(let i=1;i<6;i++){const k=i/6;BX(.05,.02,.02,new THREE.MeshStandardMaterial({color:0x8a8478,roughness:.6}),wx4+.02,cy3-Math.sin(k*Math.PI)*sg3-.02,cz3a+(cz3b-cz3a)*k,S,false)}
   }
   const sgn=(()=>{const c=document.createElement("canvas");c.width=192;c.height=64;const g=c.getContext("2d");
    g.fillStyle="#2f4a3a";g.fillRect(0,0,192,64);g.strokeStyle="rgba(230,220,190,.6)";g.lineWidth=3;g.strokeRect(5,5,182,54);
    g.fillStyle="#e8e2d2";g.font="bold 30px serif";g.textAlign="center";g.textBaseline="middle";g.fillText("نجار",96,34);
    return new THREE.CanvasTexture(c)})();
   const sm2=new THREE.Mesh(new THREE.PlaneGeometry(.9,.3),new THREE.MeshStandardMaterial({map:sgn,roughness:.9}));
   sm2.position.set(wx4-.02,2.5,-14.5);sm2.rotation.y=-Math.PI/2;S.add(sm2);
  }
  /* كابلات مدبّسة على الحيطة + طبق دش بكابله */
  {
   const sdL=sides.find(q=>q.dir>0), wx2=sdL.x+sdL.dir*.34;
   const cabMat=new THREE.MeshStandardMaterial({color:0x1c1a18,roughness:.85});
   for(const [cy2,cz1,cz2,sag2] of[[3.05,6,-14,.06],[3.9,4,-18,.10],[4.55,2,-9,.05]]){
    const pts=[];for(let i=0;i<=16;i++){const k=i/16;pts.push(new THREE.Vector3(wx2,cy2-Math.sin(k*Math.PI)*sag2,cz1+(cz2-cz1)*k))}
    const m=new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts),16,.014,5),cabMat);m.castShadow=true;S.add(m);
    for(let i=1;i<7;i++){const k=i/7;BX(.05,.02,.02,new THREE.MeshStandardMaterial({color:0x8a8478,roughness:.6}),wx2-.02,cy2-Math.sin(k*Math.PI)*sag2-.02,cz1+(cz2-cz1)*k,S,false)}
   }
   /* طبق دش على الحيطة اليمين */
   const sdR=sides.find(q=>q.dir<0), wx3=sdR.x+sdR.dir*.36;
   const dish=new THREE.Mesh(new THREE.SphereGeometry(.42,18,12,0,TAU,0,1.15),new THREE.MeshStandardMaterial({color:0xbdb6a8,roughness:.7,metalness:.15,side:THREE.DoubleSide}));
   dish.position.set(wx3-.12,2.75,-6.2);dish.rotation.set(-.5,0,-.9);dish.castShadow=true;S.add(dish);
   BX(.06,.06,.5,new THREE.MeshStandardMaterial({color:0x6a6458,roughness:.6}),wx3-.02,2.75,-6.2,S,false);
   const drop=[];for(let i=0;i<=10;i++){const k=i/10;drop.push(new THREE.Vector3(wx3-.02,2.6-k*2.1,-6.2-Math.sin(k*Math.PI)*.05))}
   const dm2=new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(drop),10,.012,5),cabMat);S.add(dm2);
  }
  /* كابلات وأسلاك */
  const cable=(a,b,sag)=>{const pts=[];for(let i=0;i<=20;i++){const k=i/20;pts.push(new THREE.Vector3(a[0]+(b[0]-a[0])*k,a[1]+(b[1]-a[1])*k-Math.sin(k*Math.PI)*sag,a[2]+(b[2]-a[2])*k))}
   const m=new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts),20,.012,5),M.dark);m.castShadow=true;S.add(m)};
  cable([-AW/2,9.4,6],[AW/2,9.0,5],.5);cable([-AW/2,8.8,-3],[AW/2,9.3,-2],.4);cable([-AW/2,10,-12],[AW/2,9.6,-13],.6);cable([-AW/2,7.6,-20],[AW/2,8,-21],.5);cable([-AW/2,9.5,-25],[AW/2,9.1,-24],.5);
  for(const sd of sides){if(sd.dir>0){cable([sd.x+sd.dir*.02,3.1,ZN],[sd.x+sd.dir*.02,3.0,-1.9],.0);cable([sd.x+sd.dir*.02,3.05,-11.4],[sd.x+sd.dir*.02,3.0,ZF],.0)}else cable([sd.x+sd.dir*.02,3.1,ZN],[sd.x+sd.dir*.02,3.0,ZF],.0);cable([sd.x+sd.dir*.02,6.2,ZN],[sd.x+sd.dir*.02,6.4,ZF],.05)}
  /* برج حمام على كوابيل في الحيطة: مش طاير في الهوا */
  {
   const pc=new THREE.Group();const py=8.55,pz=-3.6,px=AW/2-.62;
   BX(.95,.85,.75,M.woodMid,px,py,pz,pc);
   BX(1.02,.07,.82,M.woodDark,px,py+.45,pz,pc);
   BX(.95,.05,.8,M.woodDark,px,py-.44,pz,pc);
   for(let i=0;i<6;i++)BX(.9,.05,.02,M.woodDark,px,py-.34+i*.15,pz-.39,pc);
   BX(.55,.5,.02,M.dark,px,py+.02,pz-.385,pc);
   for(const bz of[-.28,.28]){const br=BX(.06,.06,.6,M.metal,px,py-.55,pz+bz,pc);br.rotation.x=.6}
   for(let i=0;i<3;i++){const pg=new THREE.Mesh(new THREE.SphereGeometry(.075,10,8),new THREE.MeshStandardMaterial({color:i%2?0x8a8a92:0xb0a89c,roughness:.9}));pg.scale.set(1,.85,1.25);pg.position.set(px-.12+i*.13,py-.4,pz-.42);pg.castShadow=true;pc.add(pg);
    const hd=new THREE.Mesh(new THREE.SphereGeometry(.035,8,6),new THREE.MeshStandardMaterial({color:0x6a6a72,roughness:.9}));hd.position.set(px-.12+i*.13,py-.34,pz-.5);pc.add(hd)}
   S.add(pc);
  }
  /* آخر الحارة: شارع حقيقي فيه حركة */
  /* الشارع اللي الحارة بتفتح عليه: واجهة قدامها بعمق + عربية + واحد بيعدي */
  const farZ=-33.5;
  {
   const fc=document.createElement("canvas");fc.width=768;fc.height=384;const fg=fc.getContext("2d");
   const sky2=fg.createLinearGradient(0,0,0,384);sky2.addColorStop(0,"#cfd8dc");sky2.addColorStop(.55,"#e6d3ae");sky2.addColorStop(1,"#d8bd93");
   fg.fillStyle=sky2;fg.fillRect(0,0,768,384);
   const wallG=fg.createLinearGradient(0,120,0,340);wallG.addColorStop(0,"#d6bd97");wallG.addColorStop(1,"#a8885f");
   fg.fillStyle=wallG;fg.fillRect(0,120,768,220);
   fg.fillStyle="rgba(70,54,36,.22)";fg.fillRect(0,120,768,7);fg.fillRect(0,214,768,6);
   for(let r=0;r<2;r++)for(let i=0;i<7;i++){
    const wx2=40+i*104,wy2=136+r*92;
    fg.fillStyle="#3a2c1e";fg.fillRect(wx2,wy2,52,62);
    fg.fillStyle="#6b5236";fg.fillRect(wx2+3,wy2+3,46,56);
    fg.fillStyle="rgba(255,214,150,"+(hash(i,r+9)>.55?".55":".18")+")";fg.fillRect(wx2+6,wy2+6,40,50);
    fg.fillStyle=hash(i,r+3)>.5?"#3f5f4a":"#2f4f6b";
    fg.fillRect(wx2-11,wy2+2,12,58);fg.fillRect(wx2+51,wy2+2,12,58);
    fg.fillStyle="rgba(0,0,0,.25)";for(let k=0;k<7;k++){fg.fillRect(wx2-10,wy2+6+k*8,10,2);fg.fillRect(wx2+52,wy2+6+k*8,10,2)}
    fg.fillStyle="#3a2c1e";fg.fillRect(wx2+25,wy2+3,2,56);fg.fillRect(wx2+5,wy2+30,42,2);
    fg.fillStyle="#3a2c1e";fg.fillRect(wx2-6,wy2+62,64,4);
    fg.fillStyle="rgba(40,30,20,.6)";for(let k=0;k<6;k++)fg.fillRect(wx2-4+k*12,wy2+54,2,10);
   }
   fg.fillStyle="#2a2018";fg.fillRect(60,252,150,88);
   fg.fillStyle="rgba(255,196,120,.55)";fg.fillRect(66,258,138,76);
   fg.fillStyle="#8c3a2e";fg.fillRect(54,246,162,10);
   fg.fillStyle="#3a2a1c";fg.fillRect(420,252,64,88);fg.fillStyle="#5c452c";fg.fillRect(426,258,52,76);
   fg.fillStyle="#2a2018";fg.fillRect(430,268,44,10);fg.fillRect(430,286,44,10);
   fg.fillStyle="#2f4f6b";fg.fillRect(300,240,104,26);
   fg.fillStyle="#e8e2d2";fg.font="bold 16px sans-serif";fg.textAlign="center";fg.fillText("ورشة",352,259);
   fg.fillStyle="#8a7a62";fg.fillRect(0,340,768,44);
   const farTex=new THREE.CanvasTexture(fc);farTex.encoding=THREE.sRGBEncoding;
   const facade=new THREE.Mesh(new THREE.PlaneGeometry(26,13),new THREE.MeshBasicMaterial({map:farTex,color:0x8e97a0,fog:true}));
   facade.position.set(0,5.6,farZ);if(!p.noStreet)S.add(facade);
   const crossG=new THREE.Mesh(new THREE.PlaneGeometry(30,7),M.ground);crossG.rotation.x=-Math.PI/2;crossG.position.set(0,.002,farZ+4.2);
   if(!p.noStreet)S.add(crossG);
   const carM=new THREE.MeshStandardMaterial({color:0x3f4a55,roughness:.5,metalness:.35});
   const car=new THREE.Group();car.position.set(-3.2,.02,farZ+3.4);car.rotation.y=.12;
   BX(1.7,.6,3.6,carM,0,.62,0,car);BX(1.55,.5,1.7,carM,0,1.15,-.15,car,false);
   for(const w of[[-.85,-1.15],[.85,-1.15],[-.85,1.15],[.85,1.15]]){const wh=CY(.29,.29,.19,new THREE.MeshStandardMaterial({color:0x141414,roughness:.9}),w[0],.29,w[1],car,12);wh.rotation.z=Math.PI/2}
   if(!p.noStreet)S.add(car);
   const walker=new THREE.Group();walker.position.set(2.6,.02,farZ+2.4);
   const wm2=new THREE.MeshStandardMaterial({color:0x2e2a26,roughness:.95});
   CY(.05,.045,.42,wm2,0,.5,0,walker,8);CY(.05,.045,.42,wm2,0,.1,0,walker,8);
   const wt=CY(.14,.12,.5,wm2,0,.95,0,walker,10);wt.scale.z=.7;
   const wh2=new THREE.Mesh(new THREE.SphereGeometry(.09,12,10),new THREE.MeshStandardMaterial({color:0x6a4a34,roughness:.8}));wh2.position.set(0,1.3,0);walker.add(wh2);
   ANIM.walker=walker;if(!p.noStreet)S.add(walker);
   const hazeM=new THREE.MeshBasicMaterial({color:0xb9bcb8,transparent:true,opacity:.5,depthWrite:false,fog:false});
   const haze=new THREE.Mesh(new THREE.PlaneGeometry(15,10),hazeM);haze.position.set(0,4.4,farZ+7.6);
   const haze2=new THREE.Mesh(new THREE.PlaneGeometry(12,8),new THREE.MeshBasicMaterial({color:0xc4c6c0,transparent:true,opacity:.34,depthWrite:false,fog:false}));haze2.position.set(0,3.6,farZ+12.5);
   if(!p.noStreet)S.add(haze);
  }
  /* بقع ندية غامقة (في الضل) + زبالة صغيرة */
  const dampMat=new THREE.MeshStandardMaterial({color:0x0d0b09,roughness:.6,metalness:0,transparent:true,opacity:.38});
  [[-1.35,-4.2,.55,.3],[-1.5,-10.4,.5,.28],[-1.15,-16.5,.6,.32],[-1.45,-1.6,.4,.24]].forEach(q=>{
   const shp=new THREE.Shape();const N2=13;
   for(let k=0;k<N2;k++){const a2=k/N2*TAU,rr=.62+.38*hash(k,701);const px=Math.cos(a2)*rr,py=Math.sin(a2)*rr;
    if(k===0)shp.moveTo(px,py);else shp.lineTo(px,py)}
   const gg2=new THREE.ShapeGeometry(shp);
   const m=new THREE.Mesh(gg2,dampMat);m.rotation.x=-Math.PI/2;m.scale.set(q[2],q[3],1);
   m.position.set(q[0],.032,q[1]);S.add(m)});
  const paperMat=new THREE.MeshStandardMaterial({color:0x9a917c,roughness:.98,side:THREE.DoubleSide});
  for(let i=0;i<5;i++){const lx=-1.55+hash(i,301)*2.4,lz=1.0-hash(i,302)*13;
   const pc=new THREE.Mesh(new THREE.PlaneGeometry(.07+hash(i,303)*.06,.09+hash(i,304)*.06),paperMat);
   pc.rotation.x=-Math.PI/2;pc.rotation.z=hash(i,305)*TAU;pc.position.set(lx,.035,lz);pc.castShadow=true;S.add(pc)}
  const buttMat=new THREE.MeshStandardMaterial({color:0xbfae90,roughness:1});
  for(let i=0;i<9;i++){const b=new THREE.Mesh(new THREE.CylinderGeometry(.008,.008,.035,6),buttMat);
   b.rotation.z=Math.PI/2;b.rotation.y=hash(i,311)*TAU;b.position.set(-1.6+hash(i,312)*2.9,.04,.8-hash(i,313)*12);S.add(b)}
  /* لمعة ندية في الضل بس */
  const wetMat2=new THREE.MeshStandardMaterial({color:0x191613,roughness:.10,metalness:.10,transparent:true,opacity:.9});
  for(const wq of[[-1.45,-4.6,.5,.28],[-1.5,-8.2,.42,.24],[-1.35,-12.6,.55,.3],[-1.55,-16.2,.4,.22]]){
   const shp2=new THREE.Shape();const N3=11;
   for(let k=0;k<N3;k++){const a3=k/N3*TAU,rr=.6+.4*hash(k,811);const px=Math.cos(a3)*rr,py=Math.sin(a3)*rr;
    if(k===0)shp2.moveTo(px,py);else shp2.lineTo(px,py)}
   const m2=new THREE.Mesh(new THREE.ShapeGeometry(shp2),wetMat2);m2.rotation.x=-Math.PI/2;
   m2.scale.set(wq[2],wq[3],1);m2.position.set(wq[0],.034,wq[1]);S.add(m2);
  }
  /* ===== شمس واطية + سما + إضاءة ===== */
  const hemi=new THREE.HemisphereLight(0x9fb6cc,0x4a3626,.62);S.add(hemi);
  const sun=new THREE.DirectionalLight(0xffab52,4.7);
  sun.position.set(-3,9,-32);sun.target.position.set(0,0,-4);S.add(sun);S.add(sun.target);
  sun.castShadow=true;sun.shadow.mapSize.set(2048,2048);
  const sc=sun.shadow.camera;sc.left=-14;sc.right=14;sc.top=14;sc.bottom=-14;sc.near=1;sc.far=70;sun.shadow.bias=-.0009;sun.shadow.normalBias=.14;
  ANIM.sun=sun;if(p.noShadow)sun.castShadow=false;
  /* شعاع نور: مسطحات إضافية خفيفة */
  const shaft=new THREE.Group();
  {
   const sm=new THREE.ShaderMaterial({transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,side:THREE.DoubleSide,fog:false,
    uniforms:{uT:{value:0}},
    vertexShader:"varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}",
    fragmentShader:"varying vec2 vUv;uniform float uT;void main(){float e=smoothstep(0.,.16,vUv.x)*smoothstep(1.,.84,vUv.x);float v=smoothstep(0.,.08,vUv.y)*smoothstep(1.,.70,vUv.y);float n=.74+.26*sin(vUv.y*19.+uT*1.6+vUv.x*27.)*sin(vUv.x*15.-uT*.8+vUv.y*6.);gl_FragColor=vec4(1.,.82,.55,e*v*n*.115);}"});
   const cone=new THREE.Mesh(new THREE.CylinderGeometry(.22,2.3,9.6,28,1,true),sm);
   cone.position.set(-.3,4.5,-13);cone.rotation.x=-.26;cone.rotation.z=.04;shaft.add(cone);
   ANIM.shaftMat=sm;
  }
  if(!p.noShaft)S.add(shaft);ANIM.shaft=shaft;
  /* غبار في الشمس */
  const dg=new THREE.BufferGeometry(),N=300,pp=new Float32Array(N*3);
  for(let i=0;i<N;i++){const yy=.4+hash(i,2)*5.2;pp[i*3]=(hash(i,1)-.5)*(1.5+yy*.22)-.3;pp[i*3+1]=yy;pp[i*3+2]=-7.5-hash(i,3)*15}
  dg.setAttribute("position",new THREE.BufferAttribute(pp,3));
  const dust=new THREE.Points(dg,new THREE.PointsMaterial({color:0xffe6b0,size:.017,transparent:true,opacity:.26,depthWrite:false,fog:false}));
  dust.userData.base=pp.slice();S.add(dust);ANIM.dust=dust;
  /* سقف بعيد: قبة سما وشمس */
  const sk=new THREE.Mesh(new THREE.SphereGeometry(90,16,12),new THREE.ShaderMaterial({side:THREE.BackSide,depthWrite:false,fog:false,
   vertexShader:"varying vec3 v;void main(){v=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}",
   fragmentShader:"varying vec3 v;void main(){float h=clamp(v.y*1.6+.12,0.,1.);vec3 lo=vec3(1.,.74,.42),hi=vec3(.36,.52,.78);vec3 c=mix(lo,hi,pow(h,.7));c=mix(vec3(.70,.66,.60),c,clamp(v.y*5.,0.,1.));float s=smoothstep(.985,.998,dot(v,normalize(vec3(-.07,.2,-1.))));c+=s*vec3(1.,.82,.6)*.30;gl_FragColor=vec4(c,1.);}"}));
  S.add(sk);
  /* ===== شخصيات: الواد (من ورا) والتوك توك ===== */
  ANIM.boy=boy(M);S.add(ANIM.boy);
  /* ===== المشّاء الحقيقي: adult_cast.glb. السكيل جوه الأرماتشر ٠.٠١، فمفيش سكيل على الجروب ===== */
  ANIM.glb={obj:null,mixer:null,ready:false,hipY:null,minY:null,maxY:null,clip:""};
  window.__alleyGlb=ANIM.glb;
  const WALKER_URL="";/* فاضي لحد ما الملف المعاد بناؤه يوصل */
  const wireWalker=(g)=>{
   if(!g||!g.scene)return;
   const o=g.scene;o.scale.set(1,1,1);
   /* الألوان جوّه الملف. مفيش أي override هنا. */
   o.traverse(n=>{if(n.isMesh){n.castShadow=true;n.receiveShadow=true}});
   o.updateWorldMatrix(true,true);
   const v=new THREE.Vector3();let mn=1e9,mx=-1e9,hip=null;
   o.traverse(n=>{if(n.isBone){n.getWorldPosition(v);mn=Math.min(mn,v.y);mx=Math.max(mx,v.y);
    if(!hip&&/hips/i.test(n.name)){hip=v.y}}});
   ANIM.glb.hipY=hip;ANIM.glb.minY=mn;ANIM.glb.maxY=mx;
   const clip=(g.animations||[]).find(c=>/walk/i.test(c.name))||(g.animations||[])[0];
   if(clip){const mx2=new THREE.AnimationMixer(o);mx2.clipAction(clip).play();ANIM.glb.mixer=mx2;ANIM.glb.clip=clip.name}
   S.add(o);ANIM.glb.obj=o;ANIM.glb.ready=true;
  };
  if(WALKER_URL)glbLoad(WALKER_URL,wireWalker);
  const bBlob=new THREE.Mesh(new THREE.PlaneGeometry(.62,.62),new THREE.MeshBasicMaterial({map:softDot(),color:0x000000,transparent:true,opacity:.5,depthWrite:false}));
  bBlob.rotation.x=-Math.PI/2;bBlob.position.y=.03;S.add(bBlob);ANIM.boyBlob=bBlob;
  ANIM.tuk=tuktuk(M);S.add(ANIM.tuk);
  /* بخار من الإبريق */
  const sg=new THREE.BufferGeometry(),NS=60,sp=new Float32Array(NS*3);sg.setAttribute("position",new THREE.BufferAttribute(sp,3));
  const steam=new THREE.Points(sg,new THREE.PointsMaterial({color:0xffffff,size:.16,transparent:true,opacity:.16,depthWrite:false,map:softDot()}));
  steam.position.set(cx-1.3,1.1,-4.1);S.add(steam);ANIM.steamPts=steam;
 }
function shaftTex(){if(shaftTex.t)return shaftTex.t;const c=document.createElement("canvas");c.width=64;c.height=128;const g=c.getContext("2d");
  const a=g.createLinearGradient(0,0,64,0);a.addColorStop(0,"rgba(255,255,255,0)");a.addColorStop(.5,"rgba(255,255,255,1)");a.addColorStop(1,"rgba(255,255,255,0)");g.fillStyle=a;g.fillRect(0,0,64,128);
  g.globalCompositeOperation="destination-in";const b=g.createLinearGradient(0,0,0,128);b.addColorStop(0,"rgba(0,0,0,0)");b.addColorStop(.35,"rgba(0,0,0,1)");b.addColorStop(1,"rgba(0,0,0,0)");g.fillStyle=b;g.fillRect(0,0,64,128);return shaftTex.t=new THREE.CanvasTexture(c)}
 function softDot(){
  if(softDot.t)return softDot.t;
  const c=document.createElement("canvas");c.width=c.height=64;const g=c.getContext("2d");
  const gr=g.createRadialGradient(32,32,2,32,32,32);gr.addColorStop(0,"rgba(255,255,255,1)");gr.addColorStop(1,"rgba(255,255,255,0)");g.fillStyle=gr;g.fillRect(0,0,64,64);
  return softDot.t=new THREE.CanvasTexture(c);
 }
 function boy(M){ /* واد صغير من ورا: قميص بقماش وطيّات، دراعات مكشوفة، صينية في إيديه */
  const g=new THREE.Group();
  const skin=new THREE.MeshStandardMaterial({color:0xa06c46,roughness:.72});
  const shirtTex=(()=>{const c=document.createElement("canvas");c.width=96;c.height=96;const gg=c.getContext("2d");
   gg.fillStyle="#5f6f78";gg.fillRect(0,0,96,96);
   for(let i=0;i<22;i++){const x=hash(i,3)*96;gg.strokeStyle="rgba(40,46,50,"+(.10+.16*hash(i,4)).toFixed(2)+")";gg.lineWidth=1+hash(i,5)*2.2;
    gg.beginPath();gg.moveTo(x,0);gg.quadraticCurveTo(x+7*hash(i,6)-3.5,48,x+5*hash(i,7)-2.5,96);gg.stroke()}
   const gr=gg.createLinearGradient(0,0,0,96);gr.addColorStop(0,"rgba(255,255,255,.20)");gr.addColorStop(.62,"rgba(0,0,0,0)");gr.addColorStop(1,"rgba(20,16,10,.30)");
   gg.fillStyle=gr;gg.fillRect(0,0,96,96);
   gg.fillStyle="rgba(30,26,20,.35)";gg.fillRect(0,90,96,6);
   return new THREE.CanvasTexture(c)})();
  const shirt=new THREE.MeshStandardMaterial({map:shirtTex,roughness:.94});
  const pants=new THREE.MeshStandardMaterial({color:0x2f3742,roughness:.92});
  const shoe=new THREE.MeshStandardMaterial({color:0x2a1e16,roughness:.9});
  g.userData.parts={};
  /* رجلين */
  const legL=new THREE.Group(),legR=new THREE.Group();legL.position.set(-.075,.62,0);legR.position.set(.075,.62,0);
  for(const l of[legL,legR]){
   CY(.052,.044,.30,pants,0,-.15,0,l,10);
   CY(.041,.038,.30,pants,0,-.45,0,l,10);
   BX(.03,.06,.06,pants,0,-.60,0,l,false);
   BX(.082,.045,.17,shoe,0,-.615,.035,l);
   g.add(l)}
  /* جسم */
  const torso=new THREE.Group();torso.position.set(0,.62,0);g.add(torso);
  const chest=CY(.125,.105,.42,shirt,0,.21,0,torso,16);chest.scale.z=.66;
  const hem=CY(.108,.112,.05,shirt,0,-.015,0,torso,16);hem.scale.z=.7;
  /* ياقة */
  const collar=new THREE.Mesh(new THREE.TorusGeometry(.045,.011,6,14),shirt);collar.position.set(0,.42,0);collar.rotation.x=Math.PI/2;torso.add(collar);
  /* رقبة وراس */
  CY(.035,.04,.07,skin,0,.45,0,torso,10);
  const head=new THREE.Mesh(new THREE.SphereGeometry(.098,20,16),skin);head.position.set(0,.55,.005);head.scale.set(.94,1.06,.96);head.castShadow=true;torso.add(head);
  for(const sx of[-1,1]){const ear=new THREE.Mesh(new THREE.SphereGeometry(.022,8,8),skin);ear.position.set(sx*.093,.55,0);ear.scale.set(.6,1,.8);torso.add(ear)}
  const hair=new THREE.Mesh(new THREE.SphereGeometry(.101,20,16,0,TAU,0,Math.PI*.58),new THREE.MeshStandardMaterial({color:0x120f0b,roughness:1}));
  hair.position.set(0,.556,-.004);hair.scale.set(1,1.02,1.02);torso.add(hair);
  /* دراعات: كم قصير + ساعد مكشوف + إيد */
  const armL=new THREE.Group(),armR=new THREE.Group();armL.position.set(-.145,.36,0);armR.position.set(.145,.36,0);
  for(const a of[armL,armR]){
   const up=CY(.042,.036,.15,shirt,0,-.07,.03,a,10);up.rotation.x=-1.15;
   const fo=CY(.03,.026,.17,skin,0,-.17,.19,a,10);fo.rotation.x=-1.25;
   const hd=new THREE.Mesh(new THREE.SphereGeometry(.032,10,8),skin);hd.position.set(0,-.22,.3);a.add(hd);
   a.rotation.x=0;torso.add(a)}
  /* صينية */
  const tray=new THREE.Group();tray.position.set(0,.27,.33);torso.add(tray);
  CY(.2,.2,.014,M.tin,0,0,0,tray,28);
  for(let i=0;i<5;i++){const c=glassCup(M,true);c.position.set(Math.cos(i*1.26)*.1,.008,Math.sin(i*1.26)*.1);tray.add(c)}
  g.traverse(o=>{if(o.isMesh){o.castShadow=true;o.receiveShadow=true}});
  g.userData.parts={legL,legR,torso,tray,armL,armR};
  return g;
 }
 function tuktuk(M){
  const g=new THREE.Group();
  const body=new THREE.MeshStandardMaterial({color:0x2e5aa8,roughness:.5,metalness:.2});
  const yel=new THREE.MeshStandardMaterial({color:0xe3b21c,roughness:.5});
  BX(1.2,.7,1.9,body,0,.75,0,g);BX(1.1,.08,1.5,yel,0,1.55,-.15,g);
  BX(1.0,.55,.08,M.glass,0,1.2,.78,g);
  for(const sx of[-1,1])BX(.04,.8,.04,M.metal,sx*.55,1.15,.72,g);
  const wm=new THREE.MeshStandardMaterial({color:0x151515,roughness:.9});
  g.userData.wheels=[];
  for(const [x,z] of[[-.6,-.7],[.6,-.7],[0,.85]]){const w=CY(.27,.27,.16,wm,x,.27,z,g,20);w.rotation.z=Math.PI/2;g.userData.wheels.push(w)}
  const hl=new THREE.Mesh(new THREE.SphereGeometry(.08,10,8),new THREE.MeshBasicMaterial({color:0xfff2c0}));hl.position.set(0,.9,.97);g.add(hl);
  return g;
 }

 /* ---------- كاميرا: لقطات ---------- */
 const SHOTS=[ /* t0,t1, from{pos,look,fov}, to{...} */
  /* ١ كرين */
  {t0:2,t1:7,ease:"inOut",from:{p:[1.0,6.8,6.2],l:[-.35,1.75,-9.0],f:47},to:{p:[.35,1.72,3.6],l:[-.3,1.4,-9.5],f:48}},
  /* ٢ دفع */
  {t0:7,t1:11,ease:"out",from:{p:[.5,1.5,3.5],l:[-1.6,1.1,-7],f:50},to:{p:[.35,1.42,-3.2],l:[-1.7,1.12,-9],f:49}},
  /* ٣ كلوز أب الزجاج */
  {t0:11,t1:15,ease:"drift",from:{p:[-1.30,1.52,-4.55],l:[-2.80,1.42,-6.30],f:38},to:{p:[-1.62,1.44,-5.15],l:[-2.86,1.38,-6.55],f:33}},
  /* ٤ من ورا المشّاء */
  {t0:15,t1:18,ease:"gentle",from:{p:[-1,1.35,-6.4],l:[-1.75,1.02,-8.9],f:48},to:{p:[-.72,1.28,-7.35],l:[-1.55,.98,-9.4],f:46}},
  /* ٥ واطي عند الرجلين */
  {t0:18,t1:20,ease:"out",from:{p:[.55,.30,-3.9],l:[-.15,.22,-8.4],f:60},to:{p:[.45,.25,-4.7],l:[-.25,.18,-9.2],f:58}}
 ];
 /* منحنيات حركة الكاميرا: مفيش خط مستقيم في أي لقطة */
 const EASE={
  inOut:u=>u<.5?4*u*u*u:1-Math.pow(-2*u+2,3)/2,
  out:u=>1-Math.pow(1-u,3),
  in:u=>u*u*u,
  gentle:u=>u*u*(3-2*u),
  drift:u=>.5-.5*Math.cos(Math.PI*u)
 };
 function camAt(t){
  let i=0;for(let k=0;k<SHOTS.length;k++){if(t>=SHOTS[k].t0)i=k}
  const s=SHOTS[i],d=Math.max(.0001,s.t1-s.t0);
  const e=(EASE[s.ease]||EASE.inOut)(cl((t-s.t0)/d,0,1));
  const L=(a,b)=>a+(b-a)*e;
  const P=s.from.p.map((v,k)=>L(v,s.to.p[k])),Lk=s.from.l.map((v,k)=>L(v,s.to.l[k]));
  const sw=(f,a,ph)=>Math.sin(t*f+ph)*a;
  P[0]+=sw(.63,.006,0)+sw(1.71,.0022,1.3);
  P[1]+=sw(.51,.005,2.1)+sw(1.33,.0018,.7);
  Lk[0]+=sw(.43,.010,1.1);Lk[1]+=sw(.37,.008,2.6);
  return {p:P,l:Lk,f:L(s.from.f,s.to.f)};
 }

 /* ---------- الحركة كدالة في الوقت ---------- */
 function animate(t,p){
  const sway=(x,z,ph)=>Math.sin(t*1.3+x*2.1+ph)*.5+Math.sin(t*2.7+z*3.3+ph*1.7)*.25;
  for(const m of ANIM.laundry){
   const pos=m.geometry.attributes.position,b=m.userData.base;
   for(let i=0;i<pos.count;i++){
    const y=-b[i*3+1];const k=y/m.userData.ch;
    pos.array[i*3+2]=sway(b[i*3],0,m.userData.ph)*k*.09;
    pos.array[i*3]=b[i*3]*(1-.04*k*Math.abs(sway(b[i*3],0,m.userData.ph)));
   }
   pos.needsUpdate=true;m.geometry.computeVertexNormals();
  }
  const d=ANIM.dust;if(d){const a=d.geometry.attributes.position,b=d.userData.base;
   for(let i=0;i<a.count;i++){a.array[i*3]=b[i*3]+Math.sin(t*.3+i)*.25;a.array[i*3+1]=b[i*3+1]+Math.sin(t*.22+i*1.7)*.2-((t*.03*(1+hash(i,4)))%1)*0;a.array[i*3+2]=b[i*3+2]+Math.cos(t*.25+i*.7)*.2}
   a.needsUpdate=true}
  const sp=ANIM.steamPts;if(sp){const a=sp.geometry.attributes.position;
   for(let i=0;i<a.count;i++){const age=((t*.5+hash(i,7))%1);a.array[i*3]=Math.sin(age*7+i)*.06*age+age*.05;a.array[i*3+1]=age*.95;a.array[i*3+2]=Math.cos(age*6+i*2)*.05*age}
   a.needsUpdate=true;sp.material.opacity=.16}
  if(ANIM.shaftMat)ANIM.shaftMat.uniforms.uT.value=t;
  if(ANIM.flame){const f=1+.25*Math.sin(t*23)+.15*Math.sin(t*37+1);ANIM.flame.scale.set(1,f,1);ANIM.flame.position.y=.72+.07*f}
  if(ANIM.walker){const wu=((t*.55)%1);ANIM.walker.position.x=3.4-wu*7.2;ANIM.walker.rotation.y=-Math.PI/2}
  if(ANIM.street)ANIM.street.forEach((m,i)=>{const sp=1.2+i*.35,x=((t*sp+i*3.1)%14)-7;m.position.x=(i%2?-1:1)*x})
  /* الواد: يعدّي القدّام عند ٧-١١ ثم يخرج من باب القهوة ١٥-١٨ ماشي في الحارة */
  const b=ANIM.boy;
  const walk=(t0,t1,z0,z1,x0,x1,face)=>{
   const u=cl((t-t0)/(t1-t0),0,1);return {z:z0+(z1-z0)*u,x:x0+(x1-x0)*u,u,face}};
  let bp;
  /* المشّاء ماشي بـ ١.٥ م/ث = سرعة الكليب الأرضية (خطوة ٠.٩٦م × خطوتين في الثانية) */
  if(t<12.8)bp=walk(6.6,12.6,1.2,-7.8,.9,.9,Math.PI);
  else if(t<15.2)bp={z:-4.3,x:-1.9,u:0,face:0,idle:1};
  else bp=walk(15.2,18.3,-4.3,-8.9,-1.6,.0,Math.PI);
  b.position.set(bp.x,.024,bp.z);b.rotation.y=bp.face;
  const moving=!bp.idle&&bp.u>0&&bp.u<1;
  const ph=t*7.2;
  const P=b.userData.parts;
  P.legL.rotation.x=moving?Math.sin(ph)*.55:0;P.legR.rotation.x=moving?-Math.sin(ph)*.55:0;
  P.torso.position.y=.62+(moving?Math.abs(Math.sin(ph))*.018:0);
  P.torso.rotation.z=moving?Math.sin(ph)*.03:0;
  P.tray.rotation.z=moving?Math.sin(ph*2)*.03:0;
  P.armL.rotation.x=moving?-Math.sin(ph)*.34:0;P.armR.rotation.x=moving?Math.sin(ph)*.34:0;
  if(ANIM.glb&&ANIM.glb.ready){
   const G=ANIM.glb;G.obj.position.set(bp.x,.024,bp.z);G.obj.rotation.y=bp.face;
   if(G.mixer)G.mixer.setTime(t);
  }
  b.visible=false;
  if(ANIM.boyBlob){ANIM.boyBlob.visible=b.visible;ANIM.boyBlob.position.set(bp.x,.03,bp.z)}
  /* التوك توك: يقطع الكادر ١٨-٢٠ */
  const tk=ANIM.tuk;const tu=cl((t-17.9)/(2.5),0,1);
  tk.position.set(1.15,.024,-9.0-tu*13);tk.rotation.y=Math.PI;tk.visible=t>=17.7;
  for(const w of tk.userData.wheels)w.rotation.x=-tu*40;
  tk.position.y=Math.sin(t*30)*.004;
 }

 /* ---------- الصوت: جدول مبني على نفس أرقام الحركة ---------- */
 const WALK=[{t0:6.6,t1:12.6,z0:1.2,z1:-7.8},{t0:15.2,t1:18.3,z0:-4.3,z1:-8.9}];
 const STEP=0.5;                       /* خطوتين في الثانية = الكليب ١.٠ث */
 function soundSchedule(){
  const ev=[],lp=[];
  /* أرضية الشارع والكشك والغسيل: loops مستمرة طول المشهد */
  lp.push({id:"street_bed",gain:.5,from:0,to:20.5});
  lp.push({id:"kiosk_radio",gain:.28,from:2,to:20.5});
  lp.push({id:"awning_cloth",gain:.22,from:1.5,to:20.5});
  /* خطوات على البلدورة، كل ٠.٥ث في نوافذ المشي، بتغيير خفيف في المستوى */
  let k=0;
  for(const w of WALK){
   for(let t=w.t0;t<=w.t1+1e-6;t+=STEP){
    const u=(t-w.t0)/(w.t1-w.t0);
    ev.push({t:+t.toFixed(3),id:"footstep_setts",gain:+(.55+.18*hash(k,7)).toFixed(3),rate:+(.97+.07*hash(k,11)).toFixed(3)});
    if(k%2===0)ev.push({t:+t.toFixed(3),id:"tray_rattle",gain:+(.30+.14*hash(k,13)).toFixed(3),rate:+(.98+.05*hash(k,17)).toFixed(3)});
    k++;
   }
  }
  /* باب القهوة عند الخروج */
  ev.push({t:15.18,id:"door_metal",gain:.42});
  /* عربيات بعيدة تعبر */
  ev.push({t:4.2,id:"traffic_pass",gain:.34,rate:.95});
  ev.push({t:13.8,id:"traffic_pass",gain:.26,rate:1.05});
  /* التوك توك: موتور loop مع عبور */
  lp.push({id:"tuktuk_engine",gain:.5,from:17.9,to:20.4});
  ev.push({t:19.2,id:"tuktuk_pass",gain:.6});
  /* كبايات على الترابيزة وقت اللقطة القريبة */
  ev.push({t:11.6,id:"cafe_clink",gain:.3});
  return {events:ev.sort((a,b)=>a.t-b.t),loops:lp};
 }

 function render(ctx,p,t,w,h){
  if(!window.THREE)return false;
  if(!R){CV=document.createElement("canvas");R=new THREE.WebGLRenderer({antialias:true,canvas:CV,preserveDrawingBuffer:true,alpha:false});R.setPixelRatio(1);
   R.shadowMap.enabled=true;R.shadowMap.type=THREE.PCFSoftShadowMap;R.outputEncoding=THREE.sRGBEncoding;R.toneMapping=THREE.ACESFilmicToneMapping;R.toneMappingExposure=1.0}
  const sg="alley"+(p.noStreet?"|ns":"")+(p.noShaft?"|nh":"")+(p.flatWall?"|fw":"")+(p.noShadow?"|nsh":"");
  if(!S||SIG!==sg){build(p);SIG=sg}
  R.setSize(w,h,false);
  if(!CAM)CAM=new THREE.PerspectiveCamera(48,w/h,.1,160);
  const tt=Math.max(0,+t||0);
  const c=p.camFree?{p:[+p.cx||0,+p.cy||1.6,+p.cz||6],l:[+p.lx||0,+p.ly||1.4,+p.lz||-8],f:+p.cf||48}:camAt(tt);
  CAM.aspect=w/h;CAM.fov=(w<h)?c.f*1.28:c.f;CAM.updateProjectionMatrix();
  CAM.position.set(c.p[0],c.p[1],c.p[2]);CAM.lookAt(c.l[0],c.l[1],c.l[2]);
  animate(tt,p);
  if(window.SND&&SND.tick)SND.tick(tt);
  R.render(S,CAM);
  ctx.drawImage(CV,0,0,w,h);
  return true;
 }
 window.ALLEY={render,camAt,sound:soundSchedule,build:()=>{SIG=""}};
})();
