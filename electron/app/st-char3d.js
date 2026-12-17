/* ==========================================================
   st-char3d.js — شخوص 3D حقيقية (glTF) جوّه الاستوديو
   بيحمّل مجسم glTF مجهّز (هيكل عظمي + سكينينج + كليب مشي/جري)
   ويرسمه بـ three.js على كانفس مخفي، بعدين ينسخه على كانفس الأداة،
   فالمعاينة والتصدير بيمشوا من نفس المسار.
   ========================================================== */
(function(){
 const ID="char3d";
 const TAU_C3=Math.PI*2;
 const MODELS={
  man:{f:"vendor/models/adult_man.glb",l:"راجل بالغ",d:2.4},
  woman:{f:"vendor/models/woman_slim_cast.glb",l:"ست بالغة",d:2.4},
  teen:{f:"vendor/models/teen_lite.glb",l:"مراهق",d:2.4},
  lp_man:{f:"vendor/models/talk_man.glb",l:"راجل (كلام)",d:2.4},
  lp_woman:{f:"vendor/models/talk_woman.glb",l:"ست (كلام)",d:2.4},
  /* القرش الجديد طوله 1.82 م، فمحتاج مسافة كاميرا أطول عشان نفس التأطير */
  shark:{f:"vendor/models/reef_shark.glb",l:"قرش (سباحة)",d:4.2},
  shark_lp:{f:"vendor/models/shark_lp.glb",l:"قرش قديم (low-poly)",d:3.2}
 };
 /* اللي بيسيب مسار في الميه: بيتحرك في الكادر والزعنفة بتتحرك فوق الحركة دي */
 const SWIM={shark:1,shark_lp:1};
 /* الشخصيتين دول عليهم morph target اسمه boca بيفتح البق، فبنحركه من مظروف الصوت */
 const TALKERS={lp_man:1,lp_woman:1};
 /* dist/ty مقيسين: على 9:16 الجسم بياخد 77% من الارتفاع بهامش 11% فوق و13% تحت (كان الراس بتخرج) */
const DEF={w:1080,h:1080,who:"man",act:"walk",t0:0,spin:0,dist:2.4,ty:0.1,bg:"#20232c",ground:1,label:"",talkGain:1,spd:1,travel:1,camPan:0,life:0,l2d:"",l2dOn:0,l2dFront:0,l2dSize:1,l2dDepth:1.6,l2dX:0};

 let R=null,S=null,CAM=null,GRP=null,MX=null,SIG="",CACHE={},LOADER=null,LOADING={};
 /* طبقة 2D: صورة مسطحة بتتركّب مع المشهد 3D في نفس الكادر (2D + 3D في لقطة واحدة) */
 let L2D_IMG=null,L2D_URL="",L2D_LOADING="",L2D_PENDING=null;
 /* مظروف الصوت: مصفوفة ٣٠ قيمة في الثانية (٠..١) بتمشي مع زمن الأداة */
 let TENV=null,TENVFPS=30,TDUR=0,TNAME="";
 function mouthMesh(){
  let m=null;try{GRP.traverse(o=>{if(!m&&o.isMesh&&o.morphTargetDictionary&&o.morphTargetDictionary.boca!=null)m=o})}catch(e){}
  return m;
 }
 function setMouth(v){
  const m=mouthMesh();if(!m)return 0;
  const i=m.morphTargetDictionary.boca;
  if(m.morphTargetInfluences&&m.morphTargetInfluences[i]!=null){m.morphTargetInfluences[i]=Math.max(0,Math.min(1,v));return 1}
  return 0;
 }
 function loadVoice(file){
  return new Promise(function(res,rej){
   const fr=new FileReader();
   fr.onload=function(){
    let ac=null;
    try{ac=new (window.AudioContext||window.webkitAudioContext)()}catch(e){rej(new Error("audio"));return}
    ac.decodeAudioData(fr.result,function(buf){
     try{ac.close()}catch(e){}
     const fps=30,ch=buf.getChannelData(0),n=buf.length,step=Math.max(1,Math.floor(buf.sampleRate/fps));
     const env=[];
     for(let i=0;i<n;i+=step){let s=0;const e=Math.min(n,i+step);for(let j=i;j<e;j++){const a=ch[j];s+=a*a}env.push(Math.sqrt(s/Math.max(1,e-i)))}
     let mx=0;for(let i=0;i<env.length;i++)if(env[i]>mx)mx=env[i];
     if(mx>0)for(let i=0;i<env.length;i++)env[i]=Math.min(1,env[i]/mx);
     TENV=env;TENVFPS=fps;TDUR=buf.duration;TNAME=(file&&file.name)||"";
     res({dur:TDUR,frames:env.length});
    },function(){try{ac.close()}catch(e){};rej(new Error("decode"))});
   };
   fr.onerror=function(){rej(new Error("read"))};
   fr.readAsArrayBuffer(file);
  });
 }
 window.__C3VOICE={load:loadVoice,env:function(){return TENV},dur:function(){return TDUR}};

 function ensureLoader(cb){
  if(LOADER)return cb();
  if(!window.THREE||!THREE.GLTFLoader){
   const s=document.createElement("script");
   s.src="vendor/three/GLTFLoader.js";
   s.onload=()=>{LOADER=THREE.GLTFLoader?new THREE.GLTFLoader():null;try{if(window.reqFull)window.reqFull();else if(window.req)window.req()}catch(e){};cb()};
   s.onerror=()=>cb();
   document.head.appendChild(s);
   return;
  }
  LOADER=new THREE.GLTFLoader();cb();
 }

 /* تكستشر الظل: أبيض في النص وبيتلاشى للأطراف — بيستخدم كخريطة شفافية مع لون أسود */
 let GTEX=null;
 function groundTex(){
  if(GTEX)return GTEX;
  const c=document.createElement("canvas");c.width=c.height=256;
  const x=c.getContext("2d");
  const gr=x.createRadialGradient(128,128,8,128,128,128);
  gr.addColorStop(0,"rgba(255,255,255,.95)");
  gr.addColorStop(.45,"rgba(255,255,255,.55)");
  gr.addColorStop(.78,"rgba(255,255,255,.14)");
  gr.addColorStop(1,"rgba(255,255,255,0)");
  x.fillStyle=gr;x.fillRect(0,0,256,256);
  GTEX=new THREE.CanvasTexture(c);
  return GTEX;
 }
 function build(p,VW,VH){
  if(!R){
   const c=document.createElement("canvas");
   R=new THREE.WebGLRenderer({antialias:true,alpha:true,canvas:c,preserveDrawingBuffer:true});
   R.setPixelRatio(1);
  }
  R.setSize((VW||p.w),(VH||p.h),false);
  S=new THREE.Scene();if(p.transparentBg){S.background=null;R.setClearColor(0x000000,0)}else{S.background=new THREE.Color(p.bg)}
  CAM=new THREE.PerspectiveCamera(32,(VW||p.w)/(VH||p.h),.01,200);
  S.add(new THREE.HemisphereLight(0xffffff,0x4a4a58,1.5));
  const k=new THREE.DirectionalLight(0xfff2e0,1.7);k.position.set(-2,4,3);S.add(k);
  const f=new THREE.DirectionalLight(0x9fb6ff,.5);f.position.set(3,2,-3);S.add(f);
  GRP=new THREE.Group();S.add(GRP);
  if(p.ground){
   /* ظل أرضي ناعم: قرص بتدرّج شفافية بيتلاشى عند الحواف.
      القرص الحاد كان بيتشاف من الكاميرا الأفقية كخط أسود عريض بيقطع المجسم. */
   const g=new THREE.Mesh(new THREE.CircleGeometry(1.2,64),
     new THREE.MeshBasicMaterial({color:0x000000,transparent:true,opacity:.30,map:groundTex(),depthWrite:false}));
   g.rotation.x=-Math.PI/2;g.renderOrder=-1;GRP.add(g);GRP.userData.gnd=g;
  }
 }

 /* حدود الجسم: بتتحسب مرة واحدة لكل مجسم عند التحميل (وضع bind) وبتتخزن،
    لأن حسابها من العظام كل فريم كان بيغيّر المسافة مع كل حركة: نفس الكليب كان
    بيطلع 77% في معاينة الأداة و42% في التايم لاين حسب اللحظة اللي اتقاست فيها. */
 function bodyBox(){
  if(!GRP)return null;
  if(GRP.userData.__box)return GRP.userData.__box;
  GRP.updateMatrixWorld(true);
  const box=new THREE.Box3(),v=new THREE.Vector3();let any=false;
  GRP.traverse(o=>{
   if(o.isBone){o.getWorldPosition(v);box.expandByPoint(v);any=true}
   if((o.isSkinnedMesh||o.isMesh)&&o.geometry){
    try{if(!o.geometry.boundingBox)o.geometry.computeBoundingBox();
     const gb=o.geometry.boundingBox;
     if(gb){const bb=gb.clone().applyMatrix4(o.matrixWorld);box.union(bb);any=true}
    }catch(e){}
   }
  });
  if(!any)return null;
  const size=new THREE.Vector3();box.getSize(size);
  const ctr=new THREE.Vector3();box.getCenter(ctr);
  const o={y:size.y,cx:ctr.x,cy:ctr.y,cz:ctr.z,sx:size.x,sy:size.y,sz:size.z};
  GRP.userData.__box=o;
  return o;
 }
 function place(p){
  if(!GRP)return;
  const bb=bodyBox();if(!bb)return;
  const d=Math.max(bb.y,.6)*(p.dist||2.5)*1.12;   /* هامش فوق الراس وتحت القدم (التموضع الرأسي لسه محتاج ظبط) */
  const yaw=(p.spin||0)*Math.PI/180;
  CAM.position.set(Math.sin(yaw)*d,bb.cy,Math.cos(yaw)*d);
  CAM.lookAt(bb.cx,bb.cy+(p.ty||0),bb.cz);
 }

 function l2dImage(p){
  if(!p.l2d)return null;
  if(L2D_URL===p.l2d)return L2D_IMG;
  if(L2D_LOADING!==p.l2d){
   L2D_LOADING=p.l2d;
   const im=new Image();
   L2D_PENDING=im;   /* لازم نحتفظ بمرجع للصورة وهي بتتحمّل، وإلا الـGC بياخدها قبل ما onload ينطق */
   im.onload=function(){L2D_PENDING=null;L2D_IMG=im;L2D_URL=p.l2d;L2D_LOADING="";try{if(window.reqFull)window.reqFull();else if(window.req)window.req()}catch(e){}};
   im.onerror=function(){L2D_PENDING=null;L2D_LOADING="";L2D_URL=p.l2d;L2D_IMG=null};
   im.src=p.l2d;
  }
  return null;
 }
 /* مكان الطبقة على الشاشة: بنسقط نقطة في الفضاء 3D على الكادر، فالحجم بيتغير مع العمق زي أي مجسم */
 function l2dRect(p,cv){
  const im=l2dImage(p); if(!im||!CAM)return null;
  const bb=bodyBox(); if(!bb)return null;
  const H=Math.max(.2,bb.y*(+p.l2dSize||1));
  const d=+p.l2dDepth||1.6, sgn=(+p.l2dFront)?-1:1;
  const away=new THREE.Vector3(bb.cx-CAM.position.x,0,bb.cz-CAM.position.z);
  if(away.lengthSq()<1e-6)away.set(0,0,1);
  away.normalize();
  const rt=new THREE.Vector3(1,0,0).applyQuaternion(CAM.quaternion);
  const sx=(+p.l2dX||0)*Math.max(.4,bb.y);
  const P=new THREE.Vector3(bb.cx+away.x*d*sgn+rt.x*sx, bb.cy, bb.cz+away.z*d*sgn+rt.z*sx);
  const v=P.clone().project(CAM);
  if(!isFinite(v.x)||!isFinite(v.y))return null;
  const px=(v.x*.5+.5)*cv.width, py=(-v.y*.5+.5)*cv.height;
  const dist=Math.max(.05,CAM.position.distanceTo(P));
  const fov=(CAM.fov||32)*Math.PI/180;
  const ph=H/(2*Math.tan(fov/2)*dist)*cv.height;
  const pw=ph*((im.width||1)/(im.height||1));
  return {im,x:px-pw/2,y:py-ph/2,w:pw,h:ph,front:!!(+p.l2dFront)};
 }

 function attachModel(gl){
  try{GRP.children.slice().forEach(function(o){if(o.userData&&o.userData.__mdl)GRP.remove(o)})}catch(e){}
  try{gl.scene.userData.__mdl=1}catch(e){}
  GRP.add(gl.scene);
 }
 function render(cv,p,t){
  /* حركة كاميرا داخل المشهد: دفعة لقدام + لفة بسيطة على طول الكليب، بإيزينج ناعم مش خطي */
  if(+p.camPan>0){
   const dur=Math.max(.5,+p.dur||6), tn=Math.max(0,Math.min(1,(t||0)/dur));
   const e=tn<.5?2*tn*tn:1-Math.pow(-2*tn+2,2)/2;   /* easeInOutQuad */
   p=Object.assign({},p,{dist:(+p.dist||2.4)*(1+0.30*(+p.camPan)*(1-e)), spin:(+p.spin||0)+14*(+p.camPan)*e});
  }
  if(!window.THREE){const c=cv.getContext("2d");c.fillStyle="#141a2e";c.fillRect(0,0,cv.width,cv.height);
   c.fillStyle="#ff8a8a";c.font="bold 28px Cairo,sans-serif";c.textAlign="center";c.fillText("three.js مش محمّل",cv.width/2,cv.height/2);return}
  const m=MODELS[p.who]||MODELS.man;
  const sig=[p.who,p.w,p.h,p.bg,p.ground,p.transparentBg?1:0,cv.width,cv.height].join("~");
  if(sig!==SIG){SIG=sig;build(p,cv.width,cv.height)}
  const ctx=cv.getContext("2d");
  if(!GRP.userData.ready){
   ctx.clearRect(0,0,cv.width,cv.height);
   if(!p.transparentBg){ctx.fillStyle=new THREE.Color(p.bg).getStyle();ctx.fillRect(0,0,cv.width,cv.height)}
   ctx.fillStyle="#c9d2e6";ctx.font="600 "+Math.round(cv.width*.03)+"px Cairo,Tajawal,sans-serif";ctx.textAlign="center";
   ctx.fillText("بيحمّل "+m.l+"…",cv.width/2,cv.height/2);
   if(!CACHE[m.f]&&window.__GLB_CACHE&&window.__GLB_CACHE[m.f])CACHE[m.f]=window.__GLB_CACHE[m.f];
   if(CACHE[m.f]){
    const gl=CACHE[m.f];
    GRP.userData.ready=1;GRP.userData.url=m.f;
    attachModel(gl);
    GRP.userData.clips=gl.animations||[];
    GRP.userData.act="";
    place(p);
    return;
   }
   if(!LOADING[m.f]){
    LOADING[m.f]=1;
    ensureLoader(()=>{
     if(!LOADER){LOADING[m.f]=0;return}
     LOADER.load(m.f,gl=>{
      CACHE[m.f]=gl;LOADING[m.f]=0;GRP.userData.ready=1;GRP.userData.url=m.f;
      attachModel(gl);
      GRP.userData.clips=gl.animations||[];
      GRP.userData.act="";
      place(p);
      /* خلص تحميل: نطلب رسمة تانية وإلا الكليب يفضل على نص «بيحمّل…» في التايم لاين */
      try{if(window.reqFull)window.reqFull();else if(window.req)window.req()}catch(e){}
     },undefined,()=>{LOADING[m.f]=0});
    });
   }
   return;
  }
  const gl=CACHE[m.f];
  if(GRP.userData.url!==m.f&&gl){
   attachModel(gl);GRP.userData.url=m.f;GRP.userData.__box=null;
   GRP.userData.clips=gl.animations||[];GRP.userData.act="";
  }
  const clips=GRP.userData.clips||[];
  const want=p.act||"walk";
  if(want!==GRP.userData.act&&clips.length){
   GRP.userData.act=want;
   /* الميكسر لازم يتبني على المجسم الحالي: لو اتبنى على مجسم قديم، أكشنز المجسم الجديد
      بتتربط على عظام مش موجودة والمجسم بيفضل واقف مكانه (تاني شخصية في نفس الجلسة) */
   if(!MX||GRP.userData.mxRoot!==gl.scene){MX=new THREE.AnimationMixer(gl.scene);GRP.userData.mxRoot=gl.scene}
   MX.stopAllAction();
   const ALIAS={walk:["walk","andar","marcha","swim"],run:["swim_fast","run","correr","swim"],idle:["idle","parado","stand","swim"]};
   let clip=null;
   for(const nm of (ALIAS[want]||[want])){clip=clips.find(a=>new RegExp(nm,"i").test(a.name));if(clip)break}
   if(!clip&&want==="idle")clip=clips.find(a=>/walk|andar/i.test(a.name));
   if(!clip)clip=clips[0];
   GRP.userData.clip=clip;MX.clipAction(clip).play();
  }
  if(MX&&GRP.userData.clip){
   const dur=GRP.userData.clip.duration||1;
   const tt=want==="idle"?(p.t0||0):((p.t0||0)+t)%dur;
   /* سرعة الحركة: بتضاعف زمن الكليب، مفيدة للسباحة البطيئة */
   MX.setTime(tt*((p.spd==null?1:p.spd)||1));
  }
  /* حركة البق من مظروف الصوت — على الشخصيتين اللي عليهم morph بoca */
  if(TALKERS[p.who]){
   /* المظروف بيتخزن في بارامترات الأداة كمان، فالكليب بيفضل بيتكلم بعد ما يتحفظ في المشروع */
   const EV=(p.env&&p.env.length)?p.env:TENV;
   const FPS=+p.envFps||TENVFPS;
   if(EV&&EV.length){
    const i=Math.max(0,Math.min(EV.length-1,Math.round(Math.max(0,t||0)*FPS)));
    const g=Math.max(0,Math.min(2,+p.talkGain||1));
    setMouth((EV[i]||0)*g);
   }else setMouth(0);
  }
  place(p);
  /* الأرضية بتتلاشى لما الكاميرا تبقى أفقية: القرص بيتشاف ساعتها من الحرف كخط بيقطع الكادر */
  if(GRP&&GRP.userData.gnd){
   const gnd=GRP.userData.gnd;
   const dy=CAM.position.y-gnd.position.y;
   const hd=Math.hypot(CAM.position.x-gnd.position.x,CAM.position.z-gnd.position.z);
   const ang=Math.atan2(dy,Math.max(.001,hd))*180/Math.PI;
   const k=Math.max(0,Math.min(1,(ang-2)/18));
   gnd.material.opacity=.30*k; gnd.visible=k>0.02;
  }
  /* حركة القرش في مساره: إزاحة أفقية بنروح ونيجي، وفوقها الزعنفة/الذيل من الكليب.
     الكاميرا بتتحسب من الصندوق المخزّن (مش من مكان المجسم الحالي) فالمجسم بيعبر الكادر فعلًا. */
  if(GRP&&MX){
   const tr=SWIM[p.who]?(p.travel==null?1:+p.travel):0;
   const bb=GRP.userData.__box;
   if(tr>0&&bb){
    const per=Math.max(2.5,((GRP.userData.clip&&GRP.userData.clip.duration)||2)*3);
    const ph=((Math.max(0,t||0))/per)*Math.PI*2;
    /* المسافة محسوبة عشان القرش يفضل جوه الكادر وهو بيعبر (مش يخرج من الحواف) */
    const span=Math.max(.5,(bb.sz||bb.y))*0.8*tr;
    /* الإزاحة على محور كاميرا العرض (يمين الكادر) مش على محور العالم،
       وإلا المجسم بيقرب/يبعد عن الكاميرا لما الكاميرا تلف وبيطلع ضخم في اللقطة */
    const rt=new THREE.Vector3(1,0,0).applyQuaternion(CAM.quaternion);
    /* سقف الإزاحة محسوب من عرض الكادر عند عمق المجسم، فالمجسم ما يخرجش من الحواف
       مهما كانت نسبة الكادر أو المسافة */
    let cap=1e9;
    try{
     const ctr=new THREE.Vector3(bb.cx,bb.cy,bb.cz);
     const depth=Math.max(.5,CAM.position.distanceTo(ctr));
     const halfW=Math.tan(((CAM.fov||32)*Math.PI/180)/2)*depth*((cv.width||16)/(cv.height||9));
     const halfL=Math.max(bb.sx||0,bb.sz||0)*.5;
     cap=Math.max(0,halfW-halfL*1.06);
    }catch(e){}
    const off=Math.sin(ph)*Math.min(span/2,cap);
    GRP.position.x=rt.x*off;
    GRP.position.z=rt.z*off;
    GRP.position.y=Math.sin(ph*2)*Math.max(.02,bb.y)*.10*tr;
    GRP.rotation.y=Math.cos(ph)*0.16*tr;
   }else if(GRP.position.x||GRP.position.y||GRP.position.z||GRP.rotation.y){
    GRP.position.x=0;GRP.position.y=0;GRP.position.z=0;GRP.rotation.y=0;
   }
  }
  const L=l2dRect(p,cv);
  if(L){
   /* الطبقة 2D بتتركّب على الكادر: خلفية، صورة 2D (لو ورا)، المشهد 3D بخلفية شفافة، صورة 2D (لو قدام) */
   const bgCol=new THREE.Color(p.bg);
   const keepBg=S.background;
   S.background=null; R.setClearColor(0x000000,0);
   R.render(S,CAM);
   S.background=keepBg; R.setClearColor(bgCol,1);
   ctx.clearRect(0,0,cv.width,cv.height);
   if(!p.transparentBg){ctx.fillStyle=bgCol.getStyle();ctx.fillRect(0,0,cv.width,cv.height)}
   if(!L.front)ctx.drawImage(L.im,L.x,L.y,L.w,L.h);
   ctx.drawImage(R.domElement,0,0,cv.width,cv.height);
   if(L.front)ctx.drawImage(L.im,L.x,L.y,L.w,L.h);
  }else{
   R.render(S,CAM);
   ctx.clearRect(0,0,cv.width,cv.height);
   ctx.drawImage(R.domElement,0,0,cv.width,cv.height);
  }
  /* حياة المشهد: أشعة ضوء بتتحرك + فقاعات طالعة — كله محسوب من الزمن فالمعاينة والتصدير زي بعض */
  if(+p.life>0){
   const L=Math.max(0,Math.min(1,+p.life)),W=cv.width,H=cv.height,tt=Math.max(0,t||0);
   ctx.save();ctx.globalCompositeOperation="lighter";
   for(let i=0;i<3;i++){
    const ph=((tt*0.08+i*0.37)%1);
    const x=W*(0.15+0.7*((i*0.31+ph*0.12)%1));
    const g=ctx.createLinearGradient(x-W*0.1,0,x+W*0.2,H);
    g.addColorStop(0,"rgba(150,225,255,"+(0.055*L).toFixed(3)+")");
    g.addColorStop(1,"rgba(150,225,255,0)");
    ctx.fillStyle=g;ctx.beginPath();ctx.moveTo(x-W*0.06,0);ctx.lineTo(x+W*0.06,0);ctx.lineTo(x+W*0.24,H);ctx.lineTo(x+W*0.09,H);ctx.closePath();ctx.fill();
   }
   ctx.restore();
   const n=Math.round(16*L);
   for(let i=0;i<n;i++){
    const seed=i*97.13;
    const sp=0.05+((seed*7.7)%1)*0.09;
    const yy=H*(1-(((tt*sp+(seed%1))%1)));
    const xx=W*(((seed*13.7)%1)+0.02*Math.sin(tt*1.6+i));
    const r=Math.max(1.5,W*0.004*(0.55+((seed*3.3)%1)));
    ctx.beginPath();ctx.arc(xx,yy,r,0,TAU_C3);ctx.fillStyle="rgba(205,242,255,"+(0.32*L).toFixed(3)+")";ctx.fill();
    ctx.strokeStyle="rgba(255,255,255,"+(0.22*L).toFixed(3)+")";ctx.lineWidth=Math.max(1,r*0.3);ctx.stroke();
   }
  }
  if(p.label){
   ctx.fillStyle="#fff";ctx.font="700 "+Math.round(cv.width*.045)+"px Cairo,Tajawal,sans-serif";
   ctx.textAlign="center";ctx.textBaseline="bottom";ctx.fillText(p.label,cv.width/2,cv.height-cv.height*.04);
  }
 }

 function ui(h,ctx){
  const p=ctx.get();
  const rng=(k,lbl,mn,mx,st)=>`<label class="ds-lab">${lbl}<span class="ds-slv" data-v="${k}">${p[k]}</span></label>
   <input type="range" data-k="${k}" min="${mn}" max="${mx}" step="${st}" value="${p[k]}">`;
  h.innerHTML=`<label class="ds-lab">الشخصية</label>
   <div class="ds-seg" id="cWho">${Object.keys(MODELS).map(k=>`<button data-v="${k}" class="${p.who===k?"on":""}">${MODELS[k].l}</button>`).join("")}</div>
   <label class="ds-lab">الحركة</label>
   <div class="ds-seg" id="cAct">${["walk","run","idle"].map(k=>`<button data-v="${k}" class="${p.act===k?"on":""}">${k==="walk"?"مشي":k==="run"?"جري":"ثابت"}</button>`).join("")}</div>
   ${rng("spin","زاوية الكاميرا°",-180,180,2)}
   ${rng("dist","المسافة",1.4,6,.05)}
   ${rng("ty","ارتفاع الكادر",-.6,.6,.02)}
   ${rng("t0","بداية الحركة (ث)",0,4,.05)}
   ${rng("spd","سرعة الحركة×",.25,3,.05)}
   ${rng("travel","حركة في المسار (القرش)",0,1,.05)}
   <label class="ds-lab">نص تحت الشخصية (اختياري)</label>
   <input class="ds-in" id="cLab" value="${String(p.label).replace(/"/g,"&quot;")}">
   <div class="ds-row" style="margin-top:8px"><div><label class="ds-lab">الخلفية</label><input type="color" data-c="bg" value="${p.bg}"></div></div>
   <div class="ds-acts" style="margin-top:8px"><button class="ds-btn" id="cGnd">ظل أرضي</button><button class="ds-btn" id="cTalk">صوت الكلام</button><input type="file" id="cAud" accept="audio/*" style="display:none"></div>
   ${rng("talkGain","قوة حركة البق",.2,2,.05)}
   <label class="ds-lab">طبقة 2D جوّه الكادر (PNG بخلفية شفافة)</label>
   <div class="ds-acts"><button class="ds-btn" id="c2d">${p.l2d?"غيّر الصورة":"ارفع صورة 2D"}</button><input type="file" id="c2dF" accept="image/*" style="display:none"><button class="ds-btn" id="c2dX"${p.l2d?"":" style=\"display:none\""}>شيل الطبقة</button></div>
   <div class="ds-seg" id="c2dS"><button data-v="0" class="${p.l2dFront?"":"on"}">ورا الشخصية</button><button data-v="1" class="${p.l2dFront?"on":""}">قُدّام الشخصية</button></div>
   ${rng("l2dSize","حجم الطبقة",0.3,2.5,.05)}
   ${rng("l2dDepth","عمق الطبقة",0.2,3,.05)}
   ${rng("l2dX","تحريك جانبي",-2,2,.05)}
   <p class="ds-note" id="c2dN">${p.l2d?"الطبقة متحمّلة — بتتحفظ مع المشروع":"ارفع صورة 2D (شخصية مسطحة) تتحط في نفس الكادر مع المجسم 3D"}</p>
   ${rng("camPan","حركة الكاميرا",0,1,.05)}
   ${rng("life","حياة المشهد (ضوء وفقاعات)",0,1,.05)}
   <p class="ds-note" id="cTst">${TENV?("الصوت جاهز — "+TDUR.toFixed(1)+" ث"):"حركة البق شغالة على الشخصيتين اللي عليهم «(كلام)» — اختار صوت الأول"}</p>
   <p class="ds-note">مجسم glTF حقيقي (CC0) بهيكل عظمي وسكينينج وكليب مشي/جري، بيتحرك في زمن حقيقي — مش صورة مسطحة.</p>`;
  const seg=(id,k)=>h.querySelector(id).onclick=e=>{const b=e.target.closest("button");if(!b)return;
   [...h.querySelector(id).children].forEach(x=>x.classList.toggle("on",x===b));
   /* كل مجسم له مسافة كاميرا افتراضية بتدّي نفس التأطير */
   if(k==="who"){const mm=MODELS[b.dataset.v]||{},key=b.dataset.v;
    if(mm.d){const r=h.querySelector('input[type=range][data-k="dist"]');if(r){r.value=mm.d;const l=h.querySelector('[data-v="dist"]');if(l)l.textContent=mm.d}}
    /* القرش بيفتح على كليب السباحة السريع، وإلا حركته بتبان ضعيفة */
    const next={who:key,dist:mm.d||ctx.get().dist};
    if(SWIM[key]){next.act="run";h.querySelectorAll("#cAct button").forEach(x=>x.classList.toggle("on",x.dataset.v==="run"))}
    ctx.set(next,true);return}
   ctx.set({[k]:b.dataset.v},true)};
  seg("#cWho","who");seg("#cAct","act");
  h.querySelectorAll('input[type=range]').forEach(r=>r.oninput=()=>{const k=r.dataset.k;
   const l=h.querySelector(`[data-v="${k}"]`);if(l)l.textContent=r.value;ctx.set({[k]:+r.value})});
  h.querySelectorAll("input[type=color]").forEach(c=>c.oninput=()=>ctx.set({[c.dataset.c]:c.value}));
  h.querySelector("#cLab").oninput=e=>ctx.set({label:e.target.value});
  h.querySelector("#cGnd").onclick=()=>ctx.set({ground:p.ground?0:1},true);
  const aud=h.querySelector("#cAud"),tst=h.querySelector("#cTst");
  h.querySelector("#cTalk").onclick=()=>aud.click();
  aud.onchange=()=>{const f=aud.files&&aud.files[0];if(!f)return;
   tst.textContent="بيقرا الصوت…";
   loadVoice(f).then(r=>{tst.textContent="الصوت جاهز — "+r.dur.toFixed(1)+" ث";
    const ev=window.__C3VOICE.env();
    ctx.set({env:ev.map(v=>Math.round(v*1000)/1000),envFps:30},true)}).catch(e=>{tst.textContent="الصوت مش مقروء: "+((e&&e.message)||e)})};
  const f2=h.querySelector("#c2dF"),n2=h.querySelector("#c2dN"),x2=h.querySelector("#c2dX");
  h.querySelector("#c2d").onclick=()=>f2.click();
  f2.onchange=()=>{const f=f2.files&&f2.files[0];if(!f)return;
   const rd=new FileReader();
   rd.onload=()=>{ctx.set({l2d:String(rd.result),l2dOn:1},true);n2.textContent="الطبقة اتحمّلت — بتتحفظ مع المشروع";x2.style.display=""};
   rd.onerror=()=>{n2.textContent="الصورة مش مقروءة"};
   rd.readAsDataURL(f)};
  x2.onclick=()=>{ctx.set({l2d:"",l2dOn:0},true);n2.textContent="الطبقة اتشالت";x2.style.display="none"};
  seg("#c2dS","l2dFront");
 }

 /* تسخين في الخلفية: بنحمّل three.js + GLTFLoader + المجسم الافتراضي بعد فتح التطبيق
    في وقت مفيش تفاعل، ففتح الأداة ما بيفكّش الـ2.5 ميجا على الـmain thread وقت الضغط. */
 let WARMED=false;
 function loadScript(src,cb){try{window.__ws="script:"+src}catch(e){}const s=document.createElement("script");s.src=src;s.onload=()=>cb(true);s.onerror=()=>cb(false);document.head.appendChild(s)}
 function warm(){
  if(WARMED)return;WARMED=true;
  const go=()=>{try{window.__ws="go";ensureLoader(()=>{
    if(!LOADER)return;
    const f=MODELS[DEF.who].f;
    if(CACHE[f]||LOADING[f])return;
    LOADING[f]=1;try{window.__ws="load:"+f}catch(e){}
    LOADER.load(f,g=>{CACHE[f]=g;LOADING[f]=0;try{window.__char3dWarm=1;window.__ws="ok"}catch(e){}},undefined,()=>{LOADING[f]=0;try{window.__ws="err"}catch(e){}});
   })}catch(e){}};
  try{window.__ws="start"}catch(e){}
  if(window.THREE)return go();
  loadScript("vendor/three/three.min.js",ok=>{try{window.__ws="three:"+ok}catch(e){};if(ok)go()});
 }
 try{
  const sched=()=>{try{if(window.requestIdleCallback)requestIdleCallback(()=>warm(),{timeout:6000});else setTimeout(warm,4000)}catch(e){}};
  setTimeout(sched,3000);
 }catch(e){}

 /* تسخين كامل: نبني المشهد والرندر مرة واحدة في وقت مفيش تفاعل،
    فالفتح بيلاقي SIG مطابق ومش بيعيد البناء ولا بيكومبايل الشيدرز. */
 window.__char3dReady=function(){try{return !!(GRP&&GRP.userData&&GRP.userData.ready)}catch(e){return false}};
 window.__char3dWarmBuild=function(){
  try{
   if(!window.THREE){try{window.__warmErr="no THREE"}catch(x){};return false}
   const p=Object.assign({},DEF);
   const c=document.createElement("canvas");c.width=p.w;c.height=p.h;
   render(c,p,0);
   if(R&&S&&CAM)R.render(S,CAM);
   return !!(GRP&&GRP.userData&&GRP.userData.ready);
  }catch(e){try{window.__warmErr=String((e&&e.message)||e)}catch(x){};return false}
 };
 STC.reg({id:ID,name:"شخصيات 3D",cat:"3D",icon:IG("user",16),
  desc:"مجسمات glTF بهيكل عظمي: وقوف، لفّ، مشي وجري",
  help:"اختار الشخصية والحركة والزاوية. المجسم بيتحمّل مرة واحدة وبيلف ويمشي في زمن حقيقي. الشخصيتين اللي عليهم «(كلام)» بيتحرك بقهم مع أي ملف صوت تختاره.",
  defaults:()=>Object.assign({},DEF),
  /* كانفس الأداة بياخد نسبة المشروع: كان مربع دايمًا، فالكليب في كادر عريض
     بيتركّب بشكل مختلف والجسم بيطلع أصغر من 9:16. */
  size:p=>{
   const PJ=(function(){try{return (typeof S!=="undefined"&&S)?S:null}catch(e){return null}})();
   if(PJ&&PJ.w&&PJ.h)return {w:Math.max(2,Math.round(PJ.w)),h:Math.max(2,Math.round(PJ.h))};
   return {w:p.w||1080,h:p.h||1080};
  },
  primeOne:async(p,t)=>{const c=document.createElement("canvas");c.width=p.w;c.height=p.h;for(let i=0;i<80;i++){render(c,p,t||0);if(GRP&&GRP.userData&&GRP.userData.ready)return;await new Promise(r=>setTimeout(r,250))}},
  /* جاهزية المجسم: المعاينة لازم ترسم الفريم الحقيقي بعد ما الموديل يجهز، مش قبله */
  isReady:()=>!!(GRP&&GRP.userData&&GRP.userData.ready),
  render,ui,lib:"THREE",libSrc:"vendor/three/three.min.js",
  destroy(){try{if(R){R.dispose();if(R.forceContextLoss)R.forceContextLoss()}}catch(e){}R=null;S=null;GRP=null;MX=null;SIG="";L2D_IMG=null;L2D_URL="";L2D_LOADING=""}
 });
})();
