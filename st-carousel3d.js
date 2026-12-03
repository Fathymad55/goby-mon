/* ==========================================================
   st-carousel3d.js — أداة الكاروسيل ثلاثي الأبعاد (Three.js)
   أشكال: كرة / حلقة / أسطوانة / قوس / شبكة / صف بطاقات / مكعب
   ========================================================== */
(function(){
 const ID="carousel3d";
 const DEF={w:1080,h:1080,shape:"sphere",count:10,radius:2.3,item:.95,speed:.35,dir:1,
  bg:"#0b1020",c1:"#6c8cff",c2:"#ff7ab6",text:"عنصر",img:"",dur:5,fov:45,camZ:6.4,light:1,spin:1};

 let R=null,S=null,CAM=null,GRP=null,SIG="",TEX=new Map(),WCV=null;

 function texCanvas(p){
  const key=p.text+"|"+p.c1+"|"+p.c2+"|"+(p.img?p.img.length:0);
  if(TEX.has(key))return TEX.get(key);
  const c=document.createElement("canvas");c.width=c.height=512;
  const x=c.getContext("2d");
  if(p.img){
   const im=new Image();
   im.onload=()=>{x.clearRect(0,0,512,512);const s=Math.max(512/im.width,512/im.height);
    x.drawImage(im,(512-im.width*s)/2,(512-im.height*s)/2,im.width*s,im.height*s)};
   im.src=p.img;
  }else{
   const g=x.createLinearGradient(0,0,512,512);g.addColorStop(0,p.c1);g.addColorStop(1,p.c2);
   x.fillStyle=g;roundRect(x,10,10,492,492,46);x.fill();
   x.fillStyle="#fff";x.font="bold 74px Cairo,Tajawal,sans-serif";x.textAlign="center";x.textBaseline="middle";
   const words=String(p.text||"").split(/\s+/);let line="",lines=[];
   for(const w of words){const t=line?line+" "+w:w;if(x.measureText(t).width>420){lines.push(line);line=w}else line=t}
   if(line)lines.push(line);
   lines.slice(0,4).forEach((l,i)=>x.fillText(l,256,256+(i-(lines.length-1)/2)*86));
  }
  const tx=new THREE.CanvasTexture(c);tx.encoding=THREE.sRGBEncoding;TEX.set(key,tx);return tx;
 }
 function roundRect(x,a,b,w,h,r){x.beginPath();x.moveTo(a+r,b);x.arcTo(a+w,b,a+w,b+h,r);x.arcTo(a+w,b+h,a,b+h,r);x.arcTo(a,b+h,a,b,r);x.arcTo(a,b,a+w,b,r);x.closePath()}

 function layout(shape,n,Rd){
  const out=[];
  if(shape==="ring"||shape==="arc"){
   const span=shape==="arc"?Math.PI:Math.PI*2;
   for(let i=0;i<n;i++){const a=(i/n)*span-(span/2);out.push([Math.sin(a)*Rd,0,Math.cos(a)*Rd])}
  }else if(shape==="sphere"){
   const ga=Math.PI*(3-Math.sqrt(5));
   for(let i=0;i<n;i++){const y=1-(i/(n-1||1))*2,r=Math.sqrt(Math.max(0,1-y*y)),th=ga*i;
    out.push([Math.cos(th)*r*Rd,y*Rd,Math.sin(th)*r*Rd])}
  }else if(shape==="cylinder"){
   const turns=2;
   for(let i=0;i<n;i++){const a=(i/n)*Math.PI*2*turns;out.push([Math.sin(a)*Rd,(i/(n-1||1)-.5)*Rd*1.4,Math.cos(a)*Rd])}
  }else if(shape==="grid"){
   const cols=Math.ceil(Math.sqrt(n)),rows=Math.ceil(n/cols);
   for(let i=0;i<n;i++){const cxi=i%cols,cyi=Math.floor(i/cols);
    out.push([(cxi-(cols-1)/2)*Rd*.85,((rows-1)/2-cyi)*Rd*.85,0])}
  }else if(shape==="row"){
   for(let i=0;i<n;i++)out.push([(i-(n-1)/2)*Rd*.9,0,0]);
  }else{ // cube
   const faces=[[0,0,1],[1,0,0],[0,0,-1],[-1,0,0],[0,1,0],[0,-1,0]];
   for(let i=0;i<n;i++){const f=faces[i%6],k=Math.floor(i/6);
    out.push([f[0]*Rd+((i%6)===0?0:0),f[1]*Rd+(f[1]?0:(k-(n/6-1)/2)*.01),f[2]*Rd])}
  }
  return out;
 }

 function build(p){
  if(!R){
   WCV=document.createElement("canvas");
   R=new THREE.WebGLRenderer({antialias:true,alpha:true,canvas:WCV,preserveDrawingBuffer:true});
   R.setPixelRatio(1);
  }
  R.setSize(p.w,p.h,false);
  if(S){S.traverse(o=>{if(o.geometry)o.geometry.dispose();if(o.material){if(o.material.map&&!TEX.has("keep")){}o.material.dispose()}})}
  S=new THREE.Scene();
  S.background=new THREE.Color(p.bg);
  CAM=new THREE.PerspectiveCamera(p.fov,p.w/p.h,.1,200);
  CAM.position.set(0,0,p.camZ);
  const amb=new THREE.AmbientLight(0xffffff,.55*Math.max(.3,p.light));S.add(amb);
  const d1=new THREE.DirectionalLight(0xffffff,1.1*Math.max(.2,p.light));d1.position.set(3,4,5);S.add(d1);
  const d2=new THREE.DirectionalLight(0x88aaff,.5*Math.max(.2,p.light));d2.position.set(-4,-2,-3);S.add(d2);
  GRP=new THREE.Group();S.add(GRP);
  const pos=layout(p.shape,p.count,p.radius);
  for(let i=0;i<pos.length;i++){
   const tx=texCanvas(p);
   const mat=new THREE.MeshBasicMaterial({map:tx,transparent:true,side:THREE.DoubleSide});
   const geo=new THREE.PlaneGeometry(p.item,p.item);
   const m=new THREE.Mesh(geo,mat);
   m.position.set(pos[i][0],pos[i][1],pos[i][2]);
   m.userData.base=pos[i].slice();
   GRP.add(m);
  }
 }

 function render(cv,p,t){
  if(!window.THREE){const c=cv.getContext("2d");c.fillStyle="#141a2e";c.fillRect(0,0,cv.width,cv.height);c.fillStyle="#ff8a8a";c.font="bold 30px Cairo,sans-serif";c.textAlign="center";c.fillText("three.js مش محمّل",cv.width/2,cv.height/2);return}
  const sig=[p.shape,p.count,p.radius,p.item,p.c1,p.c2,p.text,(p.img||"").length,p.bg,p.fov,p.camZ,p.light,p.w,p.h].join("~");
  if(sig!==SIG||!S){SIG=sig;build(p)}
  const ang=t*Math.PI*2*(p.speed||0)*(p.dir||1);
  GRP.rotation.y=ang;GRP.rotation.x=Math.sin(t*.35)*(p.spin?0.12:0);
  for(const m of GRP.children){
   m.lookAt(CAM.position);
   const d=m.position.distanceTo(new THREE.Vector3(0,0,0));
   const s=1-Math.min(.35,d/(p.radius*2.6));m.scale.setScalar(s);
  }
  R.render(S,CAM);
  const ctx=cv.getContext("2d");
  ctx.clearRect(0,0,cv.width,cv.height);
  ctx.drawImage(WCV,0,0,cv.width,cv.height);
 }

 function ui(h,ctx){
  const p=ctx.get();
  const rng=(k,lbl,mn,mx,st)=>`<label class="ds-lab">${lbl}<span class="ds-slv" data-v="${k}">${p[k]}</span></label>
   <input type="range" data-k="${k}" min="${mn}" max="${mx}" step="${st}" value="${p[k]}">`;
  h.innerHTML=`
   <label class="ds-lab">الشكل</label>
   <div class="ds-seg" id="cShape">${[["sphere","كرة"],["ring","حلقة"],["cylinder","أسطوانة"],["arc","قوس"],["grid","شبكة"],["row","بطاقات"],["cube","مكعب"]]
     .map(([v,l])=>`<button data-v="${v}" class="${p.shape===v?"on":""}">${l}</button>`).join("")}</div>
   ${rng("count","عدد العناصر",3,40,1)}
   ${rng("radius","الحجم/القطر",1,5,.1)}
   ${rng("item","حجم العنصر",.3,2,.05)}
   ${rng("speed","سرعة الدوران",0,2,.05)}
   <label class="ds-lab">الاتجاه</label>
   <div class="ds-seg" id="cDir"><button data-v="1" class="${p.dir>0?"on":""}">مع عقارب الساعة</button><button data-v="-1" class="${p.dir<0?"on":""}">عكس</button></div>
   <label class="ds-lab">النص جوه العناصر</label>
   <input class="ds-in" id="cText" value="${String(p.text).replace(/"/g,"&quot;")}">
   <label class="ds-lab">صورة (اختياري — بتتحط مكان النص)</label>
   <input class="ds-in" type="file" accept="image/*" id="cImg">
   <div class="ds-row" style="margin-top:8px">
     <div><label class="ds-lab">لون 1</label><input type="color" data-c="c1" value="${p.c1}"></div>
     <div><label class="ds-lab">لون 2</label><input type="color" data-c="c2" value="${p.c2}"></div>
     <div><label class="ds-lab">الخلفية</label><input type="color" data-c="bg" value="${p.bg}"></div>
   </div>
   ${rng("light","الإضاءة",.2,2,.05)}
   ${rng("camZ","المسافة/المنظور",3,14,.2)}
   <p class="ds-note">المعاينة حقيقية (WebGL). زر «إضافة إلى Timeline» بيحط العنصر في مشروع المونتاج ويفضل قابل للتحرير.</p>`;
  const seg=(id,key)=>{const s=h.querySelector(id);s.onclick=e=>{const b=e.target.closest("button");if(!b)return;
   [...s.children].forEach(x=>x.classList.toggle("on",x===b));
   const v=b.dataset.v;ctx.set({[key]:key==="shape"?v:+v},true)}};
  seg("#cShape","shape");seg("#cDir","dir");
  h.querySelectorAll('input[type=range]').forEach(r=>{r.oninput=()=>{const k=r.dataset.k;const v=+r.value;
   const lbl=h.querySelector(`[data-v="${k}"]`);if(lbl)lbl.textContent=v;ctx.set({[k]:v})}});
  h.querySelectorAll("input[type=color]").forEach(c=>{c.oninput=()=>ctx.set({[c.dataset.c]:c.value})});
  h.querySelector("#cText").oninput=e=>ctx.set({text:e.target.value});
  h.querySelector("#cImg").onchange=e=>{const f=e.target.files[0];if(!f)return;
   const rd=new FileReader();rd.onload=()=>ctx.set({img:rd.result},true);rd.readAsDataURL(f)};
 }

 STC.reg({id:ID,name:"كاروسيل 3D",cat:"3D",icon:"🌀",
  desc:"كرة أو حلقة أو أسطوانة أو شبكة بعناصر بتلف — نصوص وصور",
  help:"اختار الشكل وعدد العناصر والسرعة، واكتب النص اللي جوه كل عنصر. المعاينة حقيقية ثلاثية الأبعاد.",
  defaults:()=>Object.assign({},DEF),
  size:p=>({w:p.w,h:p.h}),
  render,ui,lib:"THREE",libSrc:"vendor/three/three.min.js",
  destroy(){try{if(R){R.dispose();if(R.forceContextLoss)R.forceContextLoss()}}catch(e){}
   R=null;S=null;GRP=null;SIG="";TEX.clear();WCV=null}
 });
})();
