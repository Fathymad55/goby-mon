// @ts-check
/* ==========================================================
   st-stage3d.js — «مسرح 3D»: مشهد حقيقي متعدد المجسمات بكاميرا متحركة.
   بيحل النقص اللي كان مانع مشاهد وثائقية: مكان (أرضية + حيطة + سقف اختياري)
   + أي عدد من مجسمات المكتبة (طايرة، مدرعة، مبنى) + إضاءة + حركة كاميرا.
   نفس دالة الرسم بتشتغل في المعاينة والتصدير.
   ========================================================== */
(function(){
 if(!window.STC||!STC.reg)return;
 if(STC.get&&STC.get("stage3d"))return;
 const ID="stage3d";
 const DEF={
  w:1080,h:1920,bg:"#0e141c",ground:"#2b3138",wall:"#39424d",
  room:"hangar",roomW:34,roomD:26,roomH:11,
  key:1.05,amb:.58,warm:.42,
  camMode:"dolly",camFrom:"19,9.5,21",camTo:"13,6.5,15",target:"0,2.4,0",orbit:.16,fov:40,
  dur:6,
  items:[{id:"air-jet",x:0,z:0,ry:-.35,s:1}]
 };
 let R=null,S=null,CAM=null,ROOT=null,SIG="",LOADED={},PENDING={};

 function ensureLoader(cb){
  if(window.THREE&&THREE.GLTFLoader)return cb&&cb(true);
  if(PENDING.l)return;
  PENDING.l=1;
  const s=document.createElement("script");s.src="vendor/three/GLTFLoader.js";
  s.onload=()=>cb&&cb(true);s.onerror=()=>cb&&cb(false);
  document.head.appendChild(s);
 }
 function itemDef(id){ return (window.MODELS3D||[]).find(m=>m.id===id) }
 function addModel(rec,cb){
  window.__STG=window.__STG||{calls:[]}; window.__STG.calls.push('add:'+rec.id);
  if(LOADED[rec.id]){ window.__STG.calls.push('cache:'+rec.id); cb(LOADED[rec.id].clone(true)); return }
  const it=itemDef(rec.id); window.__STG.calls.push('def:'+(it?it.file:'MISSING')); if(!it){cb(null);return}
  ensureLoader(ok=>{
   if(!ok){try{window.__STGERR='loader script failed'}catch(_){};cb(null);return}
   try{
    window.__STG.calls.push('start');
    const _u=new URL(it.file,location.href).href; window.__STG.calls.push('url:'+_u);
    const xhr=new XMLHttpRequest();
    xhr.open('GET',_u,true); xhr.responseType='arraybuffer';
    xhr.onload=()=>{
     window.__STG.calls.push('xhr:'+xhr.status);
     if(xhr.status!==200){window.__STGERR='http '+xhr.status;cb(null);return}
     const buf=xhr.response;
     new THREE.GLTFLoader().parse(buf,'',g=>{
      window.__STG.calls.push('parsed');
      const o=g.scene;
      const box=new THREE.Box3().setFromObject(o),sz=new THREE.Vector3();box.getSize(sz);
      const maxD=Math.max(sz.x,sz.y,sz.z)||1;
      const holder=new THREE.Group();
      o.scale.setScalar(10/maxD);
      box.setFromObject(o);box.getSize(sz);
      o.position.set(-(box.min.x+sz.x/2),-box.min.y,-(box.min.z+sz.z/2));
      holder.add(o);holder.userData.src=rec.id;
      LOADED[rec.id]=holder; window.__STG.calls.push('stored');
      cb(holder.clone(true));
      try{ if(window.STU&&STU.paintNow)STU.paintNow(); if(window.reqFull)reqFull(); else if(window.req)req() }catch(e){}
     },err=>{window.__STGERR=String(err&&err.message||err);window.__STG.calls.push('parse-err');cb(null)});
    };
    xhr.onerror=()=>{window.__STGERR='xhr error';window.__STG.calls.push('xhr-err');cb(null)};
    xhr.send();
   }catch(e){cb(null)}
  });
 }
 function sigOf(p,cv){ return [p.room,p.roomW,p.roomD,p.roomH,p.ground,p.wall,p.bg,p.key,p.amb,p.warm,p.fov,JSON.stringify(p.items||[]),cv.width,cv.height].join("~") }

 function build(p,cv){
  R=new THREE.WebGLRenderer({antialias:true,alpha:true,preserveDrawingBuffer:true});
  R.setSize(cv.width,cv.height,false); R.setPixelRatio(1);
  try{if(THREE.ACESFilmicToneMapping){R.toneMapping=THREE.ACESFilmicToneMapping;R.toneMappingExposure=1.02}}catch(e){}
  try{R.shadowMap.enabled=!!(p.shadows!==0&&p.shadows!==false);R.shadowMap.type=THREE.PCFSoftShadowMap}catch(e){}
  if(R.outputColorSpace!==undefined&&THREE.SRGBColorSpace)R.outputColorSpace=THREE.SRGBColorSpace;
  S=new THREE.Scene(); S.background=new THREE.Color(p.bg||"#0e141c");
  if(p.room!=="open")S.fog=new THREE.Fog(new THREE.Color(p.bg||"#0e141c"),40,120);
  CAM=new THREE.PerspectiveCamera(p.fov||40,cv.width/cv.height,.1,600);
  ROOT=new THREE.Group(); S.add(ROOT);
  const W=+p.roomW||34, D=+p.roomD||26, H=+p.roomH||11;
  const mat=(c,r,m)=>new THREE.MeshStandardMaterial({color:new THREE.Color(c),roughness:r==null?.85:r,metalness:m||0});
  if(p.room!=="open"){
   const fl=new THREE.Mesh(new THREE.PlaneGeometry(W*1.6,D*1.6),mat(p.ground,.95,0));
   fl.rotation.x=-Math.PI/2; fl.receiveShadow=true; ROOT.add(fl);
   const wallM=mat(p.wall,.9,0);
   const back=new THREE.Mesh(new THREE.BoxGeometry(W,H,1),wallM); back.position.set(0,H/2,-D/2); ROOT.add(back);
   const left=new THREE.Mesh(new THREE.BoxGeometry(1,H,D),wallM); left.position.set(-W/2,H/2,0); ROOT.add(left);
   const right=new THREE.Mesh(new THREE.BoxGeometry(1,H,D),wallM); right.position.set(W/2,H/2,0); ROOT.add(right);
   if(p.room==="hangar"){ /* دعامات ورفوف بسيطة تدّي عمق */
    const beamM=mat("#59636f",.7,.15);
    for(let i=-1;i<=1;i+=2){
     const b=new THREE.Mesh(new THREE.BoxGeometry(.6,H,.6),beamM); b.position.set(i*W*0.34,H/2,-D*0.28); ROOT.add(b);
     const t=new THREE.Mesh(new THREE.BoxGeometry(W*.7,.5,.6),beamM); t.position.set(0,H*.82,-D*0.28); ROOT.add(t);
    }
    const ceil=new THREE.Mesh(new THREE.PlaneGeometry(W,H*0),mat(p.wall,.95,0)); ceil.visible=false; ROOT.add(ceil);
   }
   /* شبكة أرضية خفيفة تدّي إحساس بالمقياس */
   const grid=new THREE.GridHelper(Math.max(W,D)*1.5,26,0x51606e,0x3a4653);
   grid.position.y=.02; ROOT.add(grid);
  }else{
   const fl=new THREE.Mesh(new THREE.PlaneGeometry(400,400),mat(p.ground,.95,0));
   fl.rotation.x=-Math.PI/2; ROOT.add(fl);
  }
  S.add(new THREE.HemisphereLight(0xdfe9ff,0x2a2f36,(+p.amb||.6)));
  const key=new THREE.DirectionalLight(0xfff2e0,Math.max(.05,+p.key||1)); key.position.set(14,22,10); S.add(key);
  try{
   key.castShadow=!!(p.shadows!==0&&p.shadows!==false);
   key.shadow.mapSize.width=key.shadow.mapSize.height=1024;
   const sc=key.shadow.camera; sc.left=-W*.9; sc.right=W*.9; sc.top=H*1.6; sc.bottom=-H*.6; sc.near=1; sc.far=90; sc.updateProjectionMatrix();
   key.shadow.bias=-0.0008;
  }catch(e){}
  const warm=new THREE.PointLight(0xffb066,Math.max(0,+p.warm||0)*1.6,60); warm.position.set(-8,7,4); S.add(warm);
  const cool=new THREE.PointLight(0x88bbff,Math.max(0,+p.warm||0)*.9,50); cool.position.set(9,6,-6); S.add(cool);
  (p.items||[]).forEach(rec=>{
   addModel(rec,obj=>{
    if(!obj)return;
    obj.position.set(+rec.x||0,0,+rec.z||0);
    obj.rotation.y=+rec.ry||0;
    obj.scale.setScalar((+rec.s||1));
    try{obj.traverse(o=>{if(o.isMesh){o.castShadow=true;o.receiveShadow=true}})}catch(e){}
    ROOT.add(obj);
   });
  });
 }
 function vec(s,d){ const a=String(s||d).split(",").map(Number); return new THREE.Vector3(a[0]||0,a[1]||0,a[2]||0) }
 function easeIO(x){ return x<.5?2*x*x:1-Math.pow(-2*x+2,2)/2 }
 function render(cv,p,t){
  if(!window.THREE){const c=cv.getContext("2d");c.fillStyle="#141a2e";c.fillRect(0,0,cv.width,cv.height);
   c.fillStyle="#ff8a8a";c.font="bold 26px Cairo,sans-serif";c.textAlign="center";c.fillText("three.js مش محمّل",cv.width/2,cv.height/2);return}
  window.__STG=window.__STG||{calls:[]}; window.__STG.calls.push('render items='+((p.items||[]).length));
  const sig=sigOf(p,cv);
  if(sig!==SIG||!S){SIG=sig;try{if(R){R.dispose();if(R.forceContextLoss)R.forceContextLoss()}}catch(e){}build(p,cv)}
  const T=Math.max(0,+t||0), D=Math.max(.5,+p.dur||6), u=Math.min(1,T/D), e=easeIO(u);
  const A=vec(p.camFrom,"11,6.5,13"), B=vec(p.camTo,"3.2,2.6,7.5"), TG=vec(p.target,"0,1.6,0");
  if((p.camMode||"dolly")==="orbit"){
   const r=A.length()||14, ang=-.9+e*Math.PI*.9, hh=A.y;
   CAM.position.set(Math.sin(ang)*r,hh,Math.cos(ang)*r);
  }else if((p.camMode||"dolly")==="static"){
   CAM.position.copy(A);
  }else{
   CAM.position.lerpVectors(A,B,e);
   const orb=(+p.orbit||0)*Math.sin(e*Math.PI);
   const dx=CAM.position.x-TG.x, dz=CAM.position.z-TG.z;
   const ca=Math.cos(orb), sa=Math.sin(orb);
   CAM.position.x=TG.x+dx*ca-dz*sa; CAM.position.z=TG.z+dx*sa+dz*ca;
  }
  CAM.lookAt(TG);
  R.render(S,CAM);
  const ctx=cv.getContext("2d");
  ctx.clearRect(0,0,cv.width,cv.height);
  ctx.drawImage(R.domElement,0,0,cv.width,cv.height);
 }
 function ui(h,ctx){
  const p=ctx.get();
  const MD=(window.MODELS3D||[]);
  const rows=(p.items||[]).map((it,i)=>`<div class="ds-row" style="gap:4px;align-items:center;margin:3px 0">
   <span style="flex:1;font-size:11px">${(itemDef(it.id)||{ar:it.id}).ar}</span>
   <input class="ds-in" style="width:56px" type="number" step="0.5" data-k="x" data-i="${i}" value="${it.x}">
   <input class="ds-in" style="width:56px" type="number" step="0.5" data-k="z" data-i="${i}" value="${it.z}">
   <input class="ds-in" style="width:52px" type="number" step="0.1" data-k="ry" data-i="${i}" value="${it.ry}">
   <input class="ds-in" style="width:52px" type="number" step="0.1" data-k="s" data-i="${i}" value="${it.s||1}">
   <button class="ds-btn" data-del="${i}" style="padding:2px 7px">×</button></div>`).join("");
  h.innerHTML=`<label class="ds-lab">المكان</label>
   <div class="ds-seg" id="sgRoom">
    <button data-v="hangar" class="${p.room==="hangar"?"on":""}">هنجر</button>
    <button data-v="room" class="${p.room==="room"?"on":""}">أوضة</button>
    <button data-v="open" class="${p.room==="open"?"on":""}">في الهوا</button>
   </div>
   <label class="ds-lab">المجسمات (س = يمين/شمال، ع = قدام/ورا، لفة، حجم)</label>
   ${rows||'<p class="ds-note">مفيش مجسمات — اختار من تحت</p>'}
   <div style="max-height:120px;overflow:auto;display:grid;grid-template-columns:1fr 1fr;gap:3px;margin-top:4px">
    ${MD.map(m=>`<button class="ds-btn" data-add="${m.id}" style="font-size:10px;padding:3px">${m.ar}</button>`).join("")}
   </div>
   <label class="ds-lab">حركة الكاميرا</label>
   <div class="ds-seg" id="sgCam">
    <button data-v="dolly" class="${p.camMode==="dolly"?"on":""}">دخول</button>
    <button data-v="orbit" class="${p.camMode==="orbit"?"on":""}">لف</button>
    <button data-v="static" class="${p.camMode==="static"?"on":""}">ثابتة</button>
   </div>
   <div class="ds-row" style="gap:4px;margin-top:4px">
    <label class="ds-lab" style="flex:1">من<input class="ds-in" id="sgFrom" value="${p.camFrom}"></label>
    <label class="ds-lab" style="flex:1">إلى<input class="ds-in" id="sgTo" value="${p.camTo}"></label>
   </div>
   <label class="ds-lab">بيصب على (x,y,z)</label><input class="ds-in" id="sgTgt" value="${p.target}">
   <p class="ds-note">الكاميرا بتتحرك من «من» لـ«إلى» بنعومة، و«لف» بيلف حوالين نقطة التصويب.</p>`;
  h.querySelector("#sgRoom").onclick=e=>{const b=e.target.closest("button");if(b)ctx.set({room:b.dataset.v},true)};
  h.querySelector("#sgCam").onclick=e=>{const b=e.target.closest("button");if(b)ctx.set({camMode:b.dataset.v},true)};
  h.querySelectorAll("[data-add]").forEach(b=>b.onclick=()=>{
   const it=ctx.get().items||[]; const nx=it.concat([{id:b.dataset.add,x:0,z:0,ry:0,s:1}]);
   ctx.set({items:nx},true)});
  h.querySelectorAll("[data-del]").forEach(b=>b.onclick=()=>{
   const it=(ctx.get().items||[]).slice(); it.splice(+b.dataset.del,1); ctx.set({items:it},true)});
  h.querySelectorAll("[data-i]").forEach(inp=>inp.oninput=()=>{
   const it=(ctx.get().items||[]).slice(); const i=+inp.dataset.i; if(!it[i])return;
   it[i]=Object.assign({},it[i],{[inp.dataset.k]:+inp.value}); ctx.set({items:it},true)});
  const f=h.querySelector("#sgFrom"),tt=h.querySelector("#sgTo"),tg=h.querySelector("#sgTgt");
  if(f)f.onchange=()=>ctx.set({camFrom:f.value},true);
  if(tt)tt.onchange=()=>ctx.set({camTo:tt.value},true);
  if(tg)tg.onchange=()=>ctx.set({target:tg.value},true);
 }
 window.STAGE3DDBG=function(){try{
  const o={kids:ROOT?ROOT.children.length:-1, sig:!!S, loaded:Object.keys(LOADED)};
  if(ROOT){o.list=ROOT.children.map(c=>{const b=new THREE.Box3().setFromObject(c);const v=new THREE.Vector3();b.getSize(v);return {n:c.children.length,size:[Math.round(v.x),Math.round(v.y),Math.round(v.z)],pos:[Math.round(c.position.x),Math.round(c.position.y),Math.round(c.position.z)]}}) }
  return o}catch(e){return {err:String(e)}}};
 STC.reg({id:ID,name:"مسرح 3D",cat:"3D",icon:(window.IG?IG("cube",16):null),
  desc:"مشهد 3D حقيقي: هنجر أو أوضة + أي مجسمات من المكتبة + إضاءة + كاميرا بتدخل أو بتلف",
  help:"بتحط مجسمات في مكان واحد (طايرة جوّه هنجر مثلًا) وتظبط الكاميرا تدخل عليهم أو تلف حواليهم. الرندر بيتصدّر زي أي كليب.",
  defaults:()=>Object.assign({},DEF,{items:JSON.parse(JSON.stringify(DEF.items))}),
  size:p=>({w:p.w||1080,h:p.h||1920}),
  render,ui,lib:"THREE",libSrc:"vendor/three/three.min.js",
  destroy(){try{if(R){R.dispose();if(R.forceContextLoss)R.forceContextLoss()}}catch(e){}R=null;S=null;CAM=null;ROOT=null;SIG=""}
 });
})();
