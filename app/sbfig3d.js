/* sbfig3d.js — شخصيات 3D حقيقية (glTF مجهّز) جوّه مشاهد الوصف.
   مجسمات CC0 موجودة في المشروع (vendor/models) بهيكل عظمي وسكينينج وكليب مشي/جري.
   بتترسم بـ three.js على كانفس مخفي وبعدين بتتلصق على كانفس المشهد،
   فالمعاينة والتصدير والـAPK بيمشوا من نفس المسار — مفيش أي طلب نت وقت التشغيل. */
window.SBFIG3D=(()=>{
 const MODELS={
  man:{f:"vendor/models/adult_man.glb",l:"راجل"},
  woman:{f:"vendor/models/woman_cast.glb",l:"ست"},
  cafe:{f:"vendor/models/cafe_man.glb",l:"راجل قاعد"},
  teen:{f:"vendor/models/teen_lite.glb",l:"مراهق"},
  child:{f:"vendor/models/child_cast.glb",l:"طفل"}
 };
 const ACT={walk:"walk",run:"run",stand:"idle",sit:"sit",point:"idle",wave:"idle"};
 let LOADER=null,LIBREQ=false;
 const CACHE={},LOADING={},READY={};
 const W=288,H=576;

 function ensureLib(cb){
  if(window.THREE&&THREE.GLTFLoader){LOADER=LOADER||new THREE.GLTFLoader();return cb&&cb(true)}
  if(LIBREQ){setTimeout(()=>ensureLib(cb),250);return}
  LIBREQ=true;
  const s1=document.createElement("script");
  s1.src="vendor/three/three.min.js";
  s1.onload=()=>{const s2=document.createElement("script");s2.src="vendor/three/GLTFLoader.js";
   s2.onload=()=>{try{LOADER=new THREE.GLTFLoader()}catch(e){LOADER=null}cb&&cb(!!LOADER)};
   s2.onerror=()=>cb&&cb(false);document.head.appendChild(s2)};
  s1.onerror=()=>cb&&cb(false);
  document.head.appendChild(s1);
 }

 function mkRenderer(){
  const cv=document.createElement("canvas");cv.width=W;cv.height=H;
  const r=new THREE.WebGLRenderer({antialias:true,alpha:true,canvas:cv,preserveDrawingBuffer:true});
  r.setPixelRatio(1);r.setSize(W,H,false);r.setClearColor(0x000000,0);
  return r;
 }

 function build(who){
  const st=READY[who]||(READY[who]={});
  if(st.R)return st;
  st.R=mkRenderer();
  st.scene=new THREE.Scene();
  st.cam=new THREE.PerspectiveCamera(30,W/H,.01,200);
  st.scene.add(new THREE.HemisphereLight(0x6b5a48,0x241c16,1.05));
  const key=new THREE.DirectionalLight(0xffc487,1.25);key.position.set(-2,4,3);st.scene.add(key);
  const rim=new THREE.DirectionalLight(0x5f74a8,.5);rim.position.set(3,2,-3);st.scene.add(rim);
  st.R.toneMappingExposure=.92;
  st.grp=new THREE.Group();st.scene.add(st.grp);
  return st;
 }

 function place(st){
  const box=new THREE.Box3(),v=new THREE.Vector3();
  st.grp.traverse(o=>{if(o.isBone||o.isSkinnedMesh){o.getWorldPosition(v);box.expandByPoint(v)}});
  if(box.isEmpty()){box.setFromCenterAndSize(new THREE.Vector3(0,1,0),new THREE.Vector3(.6,1.8,.4))}
  const size=new THREE.Vector3();box.getSize(size);
  const ctr=new THREE.Vector3();box.getCenter(ctr);
  const d=Math.max(size.y,.6)*2.9;
  const yaw=.42;   /* زاوية ٣/٤ خفيفة */
  st.cam.position.set(Math.sin(yaw)*d,ctr.y+d*.06,Math.cos(yaw)*d);
  st.cam.lookAt(ctr.x,ctr.y,ctr.z);
 }

 function load(who,cb){
  const m=MODELS[who]||MODELS.man;
  if(!window.THREE){ensureLib(()=>{if(window.THREE)load(who,cb)});return}
  const st=build(who);
  if(st.ready)return cb&&cb(st);
  if(LOADING[m.f])return;
  LOADING[m.f]=1;
  ensureLib(ok=>{
   if(!ok||!LOADER){LOADING[m.f]=0;return}
   LOADER.load(m.f,gl=>{
    st.grp.add(gl.scene);st.clips=gl.animations||[];st.ready=1;LOADING[m.f]=0;
    try{st.mixer=new THREE.AnimationMixer(gl.scene)}catch(e){st.mixer=null}
    place(st);cb&&cb(st);
   },undefined,()=>{LOADING[m.f]=0});
  });
}

 function act(st,mode){
  const want=ACT[mode]||"walk";
  if(st.act===want)return;
  st.act=want;
  if(!st.mixer||!st.clips||!st.clips.length)return;
  st.mixer.stopAllAction();
  let clip=st.clips.find(a=>new RegExp(want,"i").test(a.name));
  if(!clip&&want==="idle")clip=st.clips.find(a=>/idle/i.test(a.name))||st.clips.find(a=>/walk/i.test(a.name));
  if(!clip)clip=st.clips[0];
  st.clip=clip;
  const a=st.mixer.clipAction(clip);a.reset();a.play();
}

 /* بيرجّع كانفس فيه الشخصية على شفاف، أو null لو لسه بيحمّل */
 function frame(who,mode,t){
  if(!window.THREE){load(who);return null}
  const st=READY[who];
  if(!st||!st.ready){load(who);return null}
  try{
   act(st,mode);
   if(st.mixer&&st.clip){const dur=st.clip.duration||1;st.mixer.setTime(t%dur)}
   place(st);
   st.R.render(st.scene,st.cam);
   return st.R.domElement;
  }catch(e){return null}
}

 /* الرسم على كانفس المشهد: (cx,cy) قاعدة الشخصية على الأرض، s وحدة المقاس */
 function draw(ctx,cx,cy,s,t,p){
  const who=(p&&p.who)||"man",mode=(p&&p.mode)||"walk";
  const t0=(p&&p.t0)||0;
  const cv=frame(who,mode,(t||0)+t0);
  if(!cv)return false;
  const hh=s*1.85,ww=hh*(W/H);
  ctx.save();
  if(p&&p.op!=null)ctx.globalAlpha*=p.op;
  /* ظل على الأرض تحت الرجلين */
  try{
   ctx.save();ctx.globalAlpha*=.45;
   const g=ctx.createRadialGradient(cx,cy,1,cx,cy,ww*.62);
   g.addColorStop(0,"rgba(0,0,0,.75)");g.addColorStop(1,"rgba(0,0,0,0)");
   ctx.fillStyle=g;ctx.beginPath();ctx.ellipse(cx,cy,ww*.62,ww*.2,0,0,Math.PI*2);ctx.fill();ctx.restore();
  }catch(e){}
  if(p&&p.flip){ctx.translate(cx,0);ctx.scale(-1,1);ctx.drawImage(cv,-ww*.5,cy-hh,ww,hh)}
  else ctx.drawImage(cv,cx-ww*.5,cy-hh,ww,hh);
  ctx.restore();
  return true;
 }

 function preload(who,cb){load(who||"man",cb)}

 function reg(){
  if(!window.DRAW||!DRAW.register)return false;
  let ok=false;
  for(const mode of ["walk","run","stand","sit","point","wave"]){
   ok=DRAW.register("f3d_"+mode,"شخصية 3D "+mode,"مشهد",(ctx,w,h,lt,pp)=>{
    const s=(pp.sz==null?.24:pp.sz)*Math.min(w,h);
    const cx=(pp.x==null?.5:pp.x)*w, cy=(pp.y==null?.86:pp.y)*h;
    const p=Object.assign({who:"man",mode:mode},pp||{});
    const done=draw(ctx,cx,cy,s,lt,p);
    if(!done&&window.SBLIB&&SBLIB.PROPS&&SBLIB.PROPS["stick_"+mode]){
     try{SBLIB.PROPS["stick_"+mode].fn(ctx,cx,cy,s,lt,p)}catch(e){}
    }
   },{sz:.24,sp:1,x:.5,y:.86,who:"man"})||ok;
  }
  return ok;
 }
 reg();
 if(!window.DRAW||!DRAW.register){try{window.addEventListener("load",reg);setTimeout(reg,0);setTimeout(reg,900)}catch(e){}}
 return {draw,frame,preload,reg,models:MODELS,reg_ok:()=>reg()};
})();
