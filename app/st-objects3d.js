/* ==========================================================
   st-objects3d.js — مكتبة المجسمات ثلاثية الأبعاد
   كل مجسم مبني بالكود من هندسة three.js حقيقية (مش صورة مسطحة):
   ذرة / DNA / جزيء / ترس / كوكب بحلقة / درع / صاروخ / هرم /
   شبكة بلورية / خلية / قلب مبسّط / نموذج أرضي / صندوق أدوات
   ========================================================== */
(function(){
 const ID="objects3d";
 const DEF={w:1080,h:1080,kind:"atom",count:6,c1:"#6c8cff",c2:"#ff7ab6",bg:"#0b1020",
  metal:.35,rough:.4,light:1,speed:.35,camZ:7,dur:5,wire:0,label:""};

 let R=null,S=null,CAM=null,GRP=null,SIG="",MAT=[];

 function mat(p,c){
  if(window.THREE&&THREE.MeshStandardMaterial)
   return new THREE.MeshStandardMaterial({color:new THREE.Color(c),metalness:p.metal,roughness:p.rough,
    wireframe:!!p.wire,transparent:true,opacity:.96});
  return new THREE.MeshBasicMaterial({color:new THREE.Color(c)});
 }
const GLBCACHE={}; /* المشهد المحمّل بيتخزن — إعادة البناء بتضيفه فورًا بدل ما يختفي */
function loadGlbInto(_grp,p){
  const it=(window.MODELS3D||[]).find(m=>m.id===p.model);
  if(!it)return;
  const go=()=>{
   try{
    const L=new THREE.GLTFLoader();
    if(GLBCACHE[it.id]){ try{ GRP.add(GLBCACHE[it.id]); try{if(window.S)S.dirty=true;if(window.STU&&STU.paintNow)STU.paintNow();if(window.reqFull)window.reqFull();else if(window.req)window.req()}catch(e){} }catch(e){} return }
    L.load(it.file,g=>{
     try{
      const o=g.scene;
      /* المقاس الحقيقي من الـbounding box بتاع المجسم نفسه — بيانات size_m في المكتبة
         مش مضمونة (مجسمات بتتحمل بمقاسات مختلفة تمامًا) وكانت بتخلي المجسم يطلع بره الكادر
         أو صغير جدًا فيبقى الكادر فاضي. بنوسّطه ونكبّره لمقاس ثابت ٣.٦ وحدة. */
      try{
       const box=new THREE.Box3().setFromObject(o);
       const sz=new THREE.Vector3(); box.getSize(sz);
       const maxD=Math.max(sz.x,sz.y,sz.z)||1;
       /* المقاس المناسب بيتحسب من الكادر نفسه (fov + نسبة العرض) — ٣.٦ وحدة كانت
          بتعدّي الكادر في الريلز الرأسي فالمجسم كان بيطلع مقصوص/بره الشاشة. */
       let fit=3.6;
       try{
        const vExt=2*Math.abs(CAM.position.z||7)*Math.tan((CAM.fov||45)*Math.PI/360);
        const hExt=vExt*(CAM.aspect||1);
        fit=.78*Math.min(vExt,hExt);
       }catch(e){}
       const k=fit/maxD;
       o.scale.setScalar(k);
       const box2=new THREE.Box3().setFromObject(o);
       const c=new THREE.Vector3(); box2.getCenter(c);
       o.position.sub(c);
      }catch(e){
       const sm=it.size_m||[1,1,1];
       const k=4/Math.max(.001,Math.max(sm[0],sm[1],sm[2]));
       o.scale.setScalar(k);o.position.y=-(sm[1]*k)/2;
      }
      o.traverse(n=>{if(n.isMesh&&n.material){n.material.envMapIntensity=1;if(n.material.metalness!=null)n.material.metalness=Math.min(1,(n.material.metalness||0)+.15*(p.metal||0))}});
      GLBCACHE[it.id]=o;
      /* بنضيف على المجموعة الحالية وقت ما التحميل يخلص — مش المجموعة اللي كانت موجودة
         وقت بدء التحميل (لو البناء اتعاد في النص، المجسم كان بيضيع ويطلع فاضي). */
      (GRP||_grp).add(o);
      /* المجسم بيتحمّل بعد ما الفريم اترسم — من غير طلب رسمة جديدة المعاينة بتفضل فاضية */
      try{ if(window.S)S.dirty=true;
        if(window.STU&&STU.paintNow)STU.paintNow();
        if(window.reqFull)window.reqFull(); else if(window.req)window.req();
      }catch(e){}
     }catch(e){}
    },undefined,()=>{});
   }catch(e){}
  };
  if(window.THREE&&THREE.GLTFLoader){go();return}
  const s2=document.createElement("script");s2.src="vendor/three/GLTFLoader.js";
  s2.onload=()=>{try{new THREE.GLTFLoader();go()}catch(e){}};
  s2.onerror=()=>{};
  document.head.appendChild(s2);
 }
 function build(p,VW,VH){
  if(!R){
   const c=document.createElement("canvas");
   R=new THREE.WebGLRenderer({antialias:true,alpha:true,canvas:c,preserveDrawingBuffer:true});
   R.setPixelRatio(1);
  }
  R.setSize((VW||p.w),(VH||p.h),false);
  if(S)S.traverse(o=>{if(o.geometry)o.geometry.dispose();if(o.material)o.material.dispose()});
  S=new THREE.Scene();if(p.transparentBg){S.background=null;R.setClearColor(0x000000,0)}else{S.background=new THREE.Color(p.bg)}
  CAM=new THREE.PerspectiveCamera(45,(VW||p.w)/(VH||p.h),.1,400);CAM.position.set(0,0,p.camZ);
  const L=Math.max(.2,p.light);
  S.add(new THREE.AmbientLight(0xffffff,.5*L));
  const d1=new THREE.DirectionalLight(0xffffff,1.2*L);d1.position.set(4,6,6);S.add(d1);
  const d2=new THREE.DirectionalLight(0x88aaff,.6*L);d2.position.set(-5,-3,-4);S.add(d2);
  const pt=new THREE.PointLight(0xff88cc,.8*L,40);pt.position.set(0,0,6);S.add(pt);
  GRP=new THREE.Group();S.add(GRP);
  if(p.model){loadGlbInto(GRP,p);return}
  const A=mat(p,p.c1),B=mat(p,p.c2),W=mat(p,"#ffffff");
  const K=p.kind,n=Math.max(2,Math.min(24,p.count||6));

  if(K==="atom"){
   const core=new THREE.Mesh(new THREE.SphereGeometry(1.05,32,24),A);GRP.add(core);
   for(let i=0;i<Math.min(3,n);i++){
    const ring=new THREE.Mesh(new THREE.TorusGeometry(2.1+i*.35,.045,10,72),B);
    ring.rotation.x=Math.PI/2+i*Math.PI/3;ring.rotation.z=i*.7;GRP.add(ring);
    for(let e=0;e<2;e++){
     const el=new THREE.Mesh(new THREE.SphereGeometry(.17,16,12),W);
     el.userData.orbit={r:2.1+i*.35,tilt:ring.rotation.x,ph:e*Math.PI+ i};
     GRP.add(el);
    }
   }
  }else if(K==="dna"){
   const turns=Math.max(2,n);
   const steps=turns*10;
   for(let i=0;i<steps;i++){
    const a=i/steps*Math.PI*2*turns, y=(i/steps-.5)*6;
    const m1=new THREE.Mesh(new THREE.SphereGeometry(.22,14,10),A);m1.position.set(Math.cos(a)*1.5,y,Math.sin(a)*1.5);GRP.add(m1);
    const m2=new THREE.Mesh(new THREE.SphereGeometry(.22,14,10),B);m2.position.set(-Math.cos(a)*1.5,y,-Math.sin(a)*1.5);GRP.add(m2);
    if(i%2===0){const bar=new THREE.Mesh(new THREE.CylinderGeometry(.05,.05,3,8),W);
     bar.position.set(0,y,0);bar.rotation.z=Math.PI/2;bar.rotation.y=-a;GRP.add(bar)}
   }
  }else if(K==="molecule"){
   const hub=new THREE.Mesh(new THREE.SphereGeometry(.85,28,20),A);GRP.add(hub);
   for(let i=0;i<n;i++){
    const a=i/n*Math.PI*2, ph=Math.acos(1-2*((i+.5)/n));
    const x=Math.cos(a)*Math.sin(ph)*2.4,y=Math.cos(ph)*2.4,z=Math.sin(a)*Math.sin(ph)*2.4;
    const s=new THREE.Mesh(new THREE.SphereGeometry(.42,20,14),B);s.position.set(x,y,z);GRP.add(s);
    const rod=new THREE.Mesh(new THREE.CylinderGeometry(.08,.08,Math.hypot(x,y,z),8),W);
    rod.position.set(x/2,y/2,z/2);
    rod.lookAt(new THREE.Vector3(x,y,z));rod.rotateX(Math.PI/2);GRP.add(rod);
   }
  }else if(K==="gear"){
   const teeth=Math.max(8,Math.min(28,n*2));
   const shape=new THREE.Shape();
   for(let i=0;i<teeth*2;i++){
    const r=i%2?1.55:1.9, a=i/(teeth*2)*Math.PI*2;
    i?shape.lineTo(Math.cos(a)*r,Math.sin(a)*r):shape.moveTo(Math.cos(a)*r,Math.sin(a)*r);
   }
   shape.closePath();
   const hole=new THREE.Path();hole.absarc(0,0,.62,0,Math.PI*2,true);shape.holes.push(hole);
   const g=new THREE.ExtrudeGeometry(shape,{depth:.5,bevelEnabled:true,bevelSize:.06,bevelThickness:.06,bevelSegments:2});
   g.center();GRP.add(new THREE.Mesh(g,A));
   const inner=new THREE.Mesh(new THREE.TorusGeometry(.62,.1,10,40),B);GRP.add(inner);
  }else if(K==="planet"){
   const pl=new THREE.Mesh(new THREE.SphereGeometry(1.6,36,26),A);GRP.add(pl);
   const ring=new THREE.Mesh(new THREE.RingGeometry(2.1,3.1,80),B);ring.rotation.x=Math.PI/2.35;ring.material.side=THREE.DoubleSide;GRP.add(ring);
   for(let i=0;i<n;i++){
    const a=i/n*Math.PI*2;
    const moon=new THREE.Mesh(new THREE.SphereGeometry(.16,12,10),W);
    moon.userData.moon={r:3.4,a};
    GRP.add(moon);
   }
  }else if(K==="shield"){
   const g=new THREE.CylinderGeometry(1.7,1.7,.32,6,1);
   const sh=new THREE.Mesh(g,A);sh.rotation.x=Math.PI/2;GRP.add(sh);
   const rim=new THREE.Mesh(new THREE.TorusGeometry(1.7,.09,10,6),B);rim.rotation.z=Math.PI/6;GRP.add(rim);
   const boss=new THREE.Mesh(new THREE.SphereGeometry(.5,20,14),W);boss.position.z=.25;boss.scale.z=.5;GRP.add(boss);
  }else if(K==="rocket"){
   const body=new THREE.Mesh(new THREE.CylinderGeometry(.55,.55,2.6,24),A);GRP.add(body);
   const nose=new THREE.Mesh(new THREE.ConeGeometry(.55,1.1,24),B);nose.position.y=1.85;GRP.add(nose);
   for(let i=0;i<3;i++){
    const fin=new THREE.Mesh(new THREE.BoxGeometry(.1,1,.8),B);
    const a=i/3*Math.PI*2;fin.position.set(Math.cos(a)*.5,-1.1,Math.sin(a)*.5);fin.rotation.y=-a;GRP.add(fin);
   }
   const flame=new THREE.Mesh(new THREE.ConeGeometry(.4,1.1,18),W);flame.position.y=-1.95;flame.rotation.x=Math.PI;GRP.add(flame);
  }else if(K==="pyramid"){
   const g=new THREE.ConeGeometry(1.9,2.4,4,1);const m=new THREE.Mesh(g,A);m.position.y=.2;GRP.add(m);
   const base=new THREE.Mesh(new THREE.BoxGeometry(2.7,.18,2.7),B);base.position.y=-1.05;GRP.add(base);
   for(let i=0;i<n;i++){
    const s=new THREE.Mesh(new THREE.BoxGeometry(.4,.4,.4),W);
    s.position.set((i%3-1)*2.6,-.8,Math.floor(i/3)*1.1-1);GRP.add(s);
   }
  }else if(K==="lattice"){
   const sz=Math.max(2,Math.min(5,n));
   for(let i=0;i<sz;i++)for(let j=0;j<sz;j++)for(let k=0;k<sz;k++){
    const s=new THREE.Mesh(new THREE.SphereGeometry(.16,12,10),(i+j+k)%2?A:B);
    s.position.set((i-(sz-1)/2)*1.3,(j-(sz-1)/2)*1.3,(k-(sz-1)/2)*1.3);GRP.add(s);
   }
   const box=new THREE.Mesh(new THREE.BoxGeometry(sz*1.3,sz*1.3,sz*1.3),
    new THREE.MeshBasicMaterial({color:new THREE.Color(p.c2),wireframe:true,transparent:true,opacity:.25}));
   GRP.add(box);
  }else if(K==="cell"){
   const shell=new THREE.Mesh(new THREE.SphereGeometry(1.9,32,24),
    new THREE.MeshStandardMaterial({color:new THREE.Color(p.c1),transparent:true,opacity:.22,metalness:p.metal,roughness:p.rough}));
   GRP.add(shell);
   const nuc=new THREE.Mesh(new THREE.SphereGeometry(.7,24,18),B);GRP.add(nuc);
   for(let i=0;i<n;i++){
    const a=i/n*Math.PI*2,ph=Math.acos(1-2*((i+.5)/n));
    const o=new THREE.Mesh(new THREE.SphereGeometry(.16,12,10),A);
    o.position.set(Math.cos(a)*Math.sin(ph)*1.35,Math.cos(ph)*1.35,Math.sin(a)*Math.sin(ph)*1.35);GRP.add(o);
   }
  }else if(K==="heart"){
   const g=new THREE.SphereGeometry(1.3,28,22);
   const m=new THREE.Mesh(g,A);m.scale.set(1,.92,.8);GRP.add(m);
   const top1=new THREE.Mesh(new THREE.SphereGeometry(.75,22,16),A);top1.position.set(-.6,.95,0);GRP.add(top1);
   const top2=new THREE.Mesh(new THREE.SphereGeometry(.75,22,16),A);top2.position.set(.6,.95,0);GRP.add(top2);
   const aorta=new THREE.Mesh(new THREE.CylinderGeometry(.22,.28,1.2,16),B);aorta.position.set(.35,1.75,0);aorta.rotation.z=-.25;GRP.add(aorta);
  }else if(K==="globe"){
   const g=new THREE.SphereGeometry(1.85,40,28);
   const m=new THREE.Mesh(g,new THREE.MeshStandardMaterial({color:new THREE.Color(p.c1),metalness:p.metal,roughness:p.rough,transparent:true,opacity:.9}));
   GRP.add(m);
   const wire=new THREE.Mesh(new THREE.SphereGeometry(1.87,24,16),
    new THREE.MeshBasicMaterial({color:new THREE.Color(p.c2),wireframe:true,transparent:true,opacity:.5}));GRP.add(wire);
   for(let i=0;i<Math.min(6,n);i++){
    const a=i/n*Math.PI*2,ph=Math.acos(1-2*((i+.5)/n));
    const pin=new THREE.Mesh(new THREE.SphereGeometry(.12,10,8),W);
    pin.position.set(Math.cos(a)*Math.sin(ph)*1.9,Math.cos(ph)*1.9,Math.sin(a)*Math.sin(ph)*1.9);GRP.add(pin);
   }
  }else{ // toolbox
   const box=new THREE.Mesh(new THREE.BoxGeometry(2.6,1.5,1.5),A);GRP.add(box);
   const lid=new THREE.Mesh(new THREE.BoxGeometry(2.7,.22,1.6),B);lid.position.y=.85;GRP.add(lid);
   const handle=new THREE.Mesh(new THREE.TorusGeometry(.42,.07,10,26,Math.PI),W);handle.position.y=1.05;handle.rotation.x=Math.PI/2;GRP.add(handle);
   for(let i=0;i<n;i++){
    const t=new THREE.Mesh(new THREE.BoxGeometry(.12,.9,.12),W);
    t.position.set(-1+i*.42,-.2,.85);t.rotation.z=(i%2?.2:-.2);GRP.add(t);
   }
  }
  MAT=[A,B,W];
 }

 function render(cv,p,t){
  if(!window.THREE){const c=cv.getContext("2d");c.fillStyle="#141a2e";c.fillRect(0,0,cv.width,cv.height);
   c.fillStyle="#ff8a8a";c.font="bold 28px Cairo,sans-serif";c.textAlign="center";c.fillText("three.js مش محمّل",cv.width/2,cv.height/2);return}
  const sig=[p.kind,p.model||"",p.count,p.c1,p.c2,p.bg,p.metal,p.rough,p.light,p.camZ,p.wire,p.w,p.h,p.transparentBg,cv.width,cv.height].join("~");
  if(sig!==SIG||!S){SIG=sig;build(p,cv.width,cv.height)}
  const ang=t*Math.PI*2*(p.speed||0);
  GRP.rotation.y=ang;
  GRP.rotation.x=Math.sin(t*.4)*.16;
  const pulse=1+Math.sin(t*2.2)*.03;
  GRP.children.forEach(o=>{
   if(o.userData.orbit){const {r,tilt,ph}=o.userData.orbit;const a=t*2.2+ph;
    o.position.set(Math.cos(a)*r,Math.sin(a)*r*Math.cos(tilt),Math.sin(a)*r*Math.sin(tilt)+Math.cos(tilt)*0)}
   if(o.userData.moon){const {r,a}=o.userData.moon;const aa=a+t*1.4;
    o.position.set(Math.cos(aa)*r,Math.sin(aa*.7)*.5,Math.sin(aa)*r)}
  });
  GRP.scale.setScalar(pulse);
  R.render(S,CAM);
  const ctx=cv.getContext("2d");
  ctx.clearRect(0,0,cv.width,cv.height);
  ctx.drawImage(R.domElement,0,0,cv.width,cv.height);
  if(p.label){
   ctx.fillStyle="#ffffff";ctx.font="700 "+Math.round(cv.width*.045)+"px Cairo,Tajawal,sans-serif";
   ctx.textAlign="center";ctx.textBaseline="bottom";ctx.globalAlpha=.92;
   ctx.fillText(p.label,cv.width/2,cv.height-cv.height*.04);ctx.globalAlpha=1;
  }
 }

 function ui(h,ctx){
  const p=ctx.get();
  const rng=(k,lbl,mn,mx,st)=>`<label class="ds-lab">${lbl}<span class="ds-slv" data-v="${k}">${p[k]}</span></label>
   <input type="range" data-k="${k}" min="${mn}" max="${mx}" step="${st}" value="${p[k]}">`;
  const items=[["atom","ذرة"],["dna","DNA"],["molecule","جزيء"],["gear","ترس"],["planet","كوكب بحلقة"],
   ["shield","درع"],["rocket","صاروخ"],["pyramid","هرم"],["lattice","شبكة بلورية"],["cell","خلية"],
   ["heart","قلب"],["globe","كرة أرضية"],["toolbox","صندوق أدوات"]];
  const CATAR={buildings:"مبانٍ",vehicles:"عربيات",aircraft:"طيارات",armored:"مدرعات",trees:"شجر",street:"فرش شارع"};
  const MD=(window.MODELS3D||[]);
  let mcards="";
  Object.keys(CATAR).forEach(function(c){
   const L2=MD.filter(m=>m.category===c);if(!L2.length)return;
   mcards+='<div style="grid-column:1/-1;font-size:11px;color:#8a97a8;padding:5px 2px 1px">'+CATAR[c]+' ('+L2.length+')</div>';
   mcards+=L2.map(m=>'<button data-m="'+m.id+'" title="'+m.ar+'" style="display:flex;flex-direction:column;gap:2px;padding:3px;border-radius:7px;border:1px solid '+(p.model===m.id?'#4f8cff':'#2a3142')+';background:#141a26;cursor:pointer;color:#dbe6f5;font:600 10px Cairo,sans-serif">'+(m.thumb?'<img src="'+m.thumb+'" style="width:100%;height:52px;object-fit:contain;background:#0f1524;border-radius:5px" loading="lazy">':'')+'<span style="text-align:center;line-height:1.35">'+m.ar+'</span></button>').join("");
  });
  h.innerHTML=`${MD.length?`<label class="ds-lab">مجسمات جاهزة (${MD.length} — بالمتر، Y فوق، الوش +Z)</label><div id="oGrid" style="display:grid;grid-template-columns:1fr 1fr;gap:5px;max-height:290px;overflow:auto;padding:2px">${mcards}</div>`:""}
   <label class="ds-lab">المجسم</label>
   <div class="ds-seg" id="oK">${items.map(([v,l])=>`<button data-v="${v}" class="${p.kind===v?"on":""}">${l}</button>`).join("")}</div>
   ${rng("count","عدد العناصر",3,24,1)}
   ${rng("speed","سرعة الدوران",0,1.5,.05)}
   ${rng("metal","معدن",0,1,.05)}
   ${rng("rough","خشونة",0,1,.05)}
   ${rng("light","الإضاءة",.2,2,.05)}
   ${rng("camZ","المسافة",4,16,.2)}
   <label class="ds-lab">نص تحت المجسم (اختياري)</label>
   <input class="ds-in" id="oLab" value="${String(p.label).replace(/"/g,"&quot;")}">
   <div class="ds-row" style="margin-top:8px">
     <div><label class="ds-lab">لون 1</label><input type="color" data-c="c1" value="${p.c1}"></div>
     <div><label class="ds-lab">لون 2</label><input type="color" data-c="c2" value="${p.c2}"></div>
     <div><label class="ds-lab">الخلفية</label><input type="color" data-c="bg" value="${p.bg}"></div>
   </div>
   <div class="ds-acts" style="margin-top:8px"><button class="ds-btn" id="oWire">شبكي / مصمت</button></div>
   <p class="ds-note">كل مجسم مبني من هندسة حقيقية (كرة، أسطوانة، شكل مسحوب) — مش صورة مسطحة بتلف.</p>`;
  const gsel=h.querySelector("#oGrid");
  if(gsel)gsel.onclick=e=>{const b=e.target.closest("button[data-m]");if(!b)return;ctx.set({model:b.dataset.m,kind:"glb"},true)};
  const seg=h.querySelector("#oK");
  seg.onclick=e=>{const b=e.target.closest("button");if(!b)return;
   [...seg.children].forEach(x=>x.classList.toggle("on",x===b));ctx.set({kind:b.dataset.v},true)};
  h.querySelectorAll('input[type=range]').forEach(r=>r.oninput=()=>{const k=r.dataset.k;
   const lbl=h.querySelector(`[data-v="${k}"]`);if(lbl)lbl.textContent=r.value;ctx.set({[k]:+r.value})});
  h.querySelectorAll("input[type=color]").forEach(c=>c.oninput=()=>ctx.set({[c.dataset.c]:c.value}));
  h.querySelector("#oLab").oninput=e=>ctx.set({label:e.target.value});
  h.querySelector("#oWire").onclick=()=>ctx.set({wire:p.wire?0:1},true);
 }

 window.OBJ3DDBG=function(){return {grpChildren:GRP?GRP.children.length:-1, cache:Object.keys(GLBCACHE), hasLoader:!!(window.THREE&&THREE.GLTFLoader), models:(window.MODELS3D||[]).length}};
 STC.reg({id:ID,name:"مكتبة مجسمات 3D",cat:"3D",icon:IG("cube",16),
  desc:"ذرة، DNA، جزيء، ترس، كوكب، درع، صاروخ، هرم، شبكة، خلية، قلب، كرة أرضية، صندوق أدوات",
  help:"اختار المجسم ولفّه بسرعة والإضاءة والخامات. كل مجسم هندسة حقيقية بتلف في 3D.",
  defaults:()=>Object.assign({},DEF),
  size:p=>({w:p.w,h:p.h}),
  render,ui,lib:"THREE",libSrc:"vendor/three/three.min.js",
  destroy(){try{if(R){R.dispose();if(R.forceContextLoss)R.forceContextLoss()}}catch(e){}R=null;S=null;GRP=null;SIG=""}
 });
})();
