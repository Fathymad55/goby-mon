/* st-letters3d.js — حروف 3D
   العربي بيتشكّل صح على كانفس (المتصفح بيعمل التشكيل)، وبعدها بنستخرج حدود الحروف من الماسك
   ونبني مجسّم حقيقي (Extrude + Bevel). مش بنستخدم TextGeometry على typeface لأنه بيكسر العربي. */
(function(){
 try{
  if(!window.STC)return;
  /* boundary trace: follows the pixel-edge crack graph so every loop is closed and
     unambiguous (the old marching-squares segment linker mis-paired saddles and
     shredded glyphs into wedges). Clockwise in screen space, holes come out too. */
  function loopsFromAlpha(alpha,W,H,thr){
   const f=function(x,y){return (x<0||y<0||x>=W||y>=H)?0:(alpha[(y*W+x)*4+3]>thr?1:0)};
   const edges=new Map();
   const push=function(x0,y0,x1,y1){const k=x0+"_"+y0;let a=edges.get(k);if(!a){a=[];edges.set(k,a)}a.push([x1,y1])};
   for(let y=0;y<H;y++)for(let x=0;x<W;x++){
    if(!f(x,y))continue;
    if(!f(x,y-1))push(x,y,x+1,y);
    if(!f(x+1,y))push(x+1,y,x+1,y+1);
    if(!f(x,y+1))push(x+1,y+1,x,y+1);
    if(!f(x-1,y))push(x,y+1,x,y);
   }
   const used=new Map();
   const isUsed=function(a,b){const s=used.get(a);return !!(s&&s.has(b))};
   const mark=function(a,b){let s=used.get(a);if(!s){s=new Set();used.set(a,s)}s.add(b)};
   const dirIdx=function(dx,dy){return dx>0?0:(dy>0?1:(dx<0?2:3))};
   const DIRS=[[1,0],[0,1],[-1,0],[0,-1]];
   const loops=[];
   const starts=Array.from(edges.keys());
   for(let si=0;si<starts.length;si++){
    const k0=starts[si];
    const outs=edges.get(k0)||[];
    for(let oi=0;oi<outs.length;oi++){
     const first=outs[oi];
     const a0=k0, b0=first[0]+"_"+first[1];
     if(isUsed(a0,b0))continue;
     const loop=[];let ca=a0,cb=b0,guard=0;
     while(cb&&!isUsed(ca,cb)&&guard++<200000){
      mark(ca,cb);
      const parts=ca.split("_");loop.push([+parts[0],+parts[1]]);
      const pa=cb.split("_");const bx=+pa[0],by=+pa[1];
      const pb=ca.split("_");const dx=bx-(+pb[0]),dy=by-(+pb[1]);
      const d=dirIdx(dx,dy);
      const cands=edges.get(cb)||[];
      let nxt=null;
      const order=[(d+1)%4,d,(d+3)%4,(d+2)%4];
      for(let t=0;t<order.length&&!nxt;t++){
       const dir=DIRS[order[t]],nx=bx+dir[0],ny=by+dir[1],nk=nx+"_"+ny;
       if(cands.some(function(c){return c[0]===nx&&c[1]===ny})&&!isUsed(cb,nk))nxt=nk;
      }
      if(!nxt)break;
      ca=cb;cb=nxt;
     }
     if(loop.length>12)loops.push(loop);
    }
   }
   return loops;
  }
  function areaOf(p){let a=0;const n=p.length;for(let i=0;i<n;i++){const q=p[i],r=p[(i+1)%n];a+=q[0]*r[1]-r[0]*q[1]}return a/2}
  function thin(p,step){if(step<=1)return p;const o=[];for(let i=0;i<p.length;i+=step)o.push(p[i]);return o.length>3?o:p}
  function chaikin(p,it){let q=p;for(let k=0;k<it;k++){const o=[];for(let i=0;i<q.length;i++){const a=q[i],b=q[(i+1)%q.length];o.push([a[0]*.75+b[0]*.25,a[1]*.75+b[1]*.25]);o.push([a[0]*.25+b[0]*.75,a[1]*.25+b[1]*.75])}q=o}return q}
  function insidePoly(pt,poly){let c=false;for(let i=0,j=poly.length-1;i<poly.length;j=i++){const xi=poly[i][0],yi=poly[i][1],xj=poly[j][0],yj=poly[j][1];if(((yi>pt[1])!==(yj>pt[1]))&&(pt[0]<(xj-xi)*(pt[1]-yi)/(yj-yi)+xi))c=!c}return c}
  function toPath3D(pts,W,H,scale,Cls){
   const path=new Cls();
   for(let i=0;i<pts.length;i++){
    const x=(pts[i][0]-W/2)*scale, y=-(pts[i][1]-H/2)*scale;
    if(i)path.lineTo(x,y);else path.moveTo(x,y);
   }
   path.closePath();
   return path;
  }
  function shapesFromLoops(loops,W,H,scale){
   const L=loops.map(function(p){return chaikin(thin(p,Math.max(1,Math.round(p.length/220))),1)});
   const items=L.map(function(p){return {p:p,a:Math.abs(areaOf(p))}});
   items.sort(function(x,y){return y.a-x.a});
   const holes=new Set(),out=[];
   for(let i=0;i<items.length;i++){
    if(holes.has(i))continue;
    const sh=toPath3D(items[i].p,W,H,scale,THREE.Shape);
    const outerSign=areaOf(items[i].p)>0;
    for(let j=i+1;j<items.length;j++){
     if(holes.has(j)||items[j].a>=items[i].a)continue;
     if(!insidePoly(items[j].p[0],items[i].p))continue;
     holes.add(j);
     let hp=items[j].p;
     if((areaOf(hp)>0)===outerSign)hp=hp.slice().reverse();
     sh.holes.push(toPath3D(hp,W,H,scale,THREE.Path));
    }
    out.push(sh);
   }
   return out;
  }
  function maskFor(text,fontPx,family,weight){
   const pad=Math.ceil(fontPx*0.3);
   const cv=document.createElement("canvas");
   const g0=cv.getContext("2d");
   const fontStr=weight+" "+fontPx+"px \""+family+"\",sans-serif";
   g0.font=fontStr;
   const w=Math.ceil(g0.measureText(text).width)+pad*2;
   const h=Math.ceil(fontPx*1.7)+pad*2;
   cv.width=Math.max(8,w);cv.height=Math.max(8,h);
   const g=cv.getContext("2d");
   g.font=fontStr;g.textAlign="center";g.textBaseline="middle";g.direction="rtl";
   g.fillStyle="#fff";g.fillText(text,cv.width/2,cv.height/2);
   return {W:cv.width,H:cv.height,data:g.getImageData(0,0,cv.width,cv.height).data};
  }
  function makeMat(p){
   const k=p.mat||"gold";
   if(!window.THREE)return null;
   if(!THREE.MeshStandardMaterial)return new THREE.MeshBasicMaterial({color:0xd9b25a});
   if(k==="gold")return new THREE.MeshStandardMaterial({color:0xe8c46a,metalness:.55,roughness:.28,emissive:new THREE.Color(0x3a2600),emissiveIntensity:.55});
   if(k==="chrome")return new THREE.MeshStandardMaterial({color:0xdfe8f2,metalness:.6,roughness:.16,emissive:new THREE.Color(0x1a2430),emissiveIntensity:.5});
   if(k==="glass")return new THREE.MeshStandardMaterial({color:0xbfe6ff,metalness:.15,roughness:.06,transparent:true,opacity:.58});
   if(k==="neon")return new THREE.MeshStandardMaterial({color:0x081c22,emissive:new THREE.Color(p.neon||"#39e6ff"),emissiveIntensity:1.7,roughness:.35,metalness:.1});
   return new THREE.MeshStandardMaterial({color:0xf2efe6,metalness:.04,roughness:.92});
  }
  let E=null;
  function engine(W,H){
   if(!window.THREE||!THREE.WebGLRenderer)return null;
   if(!E){
    const cv=document.createElement("canvas");
    const R=new THREE.WebGLRenderer({antialias:true,alpha:true,canvas:cv,preserveDrawingBuffer:true});
    R.setPixelRatio(1);
    E={R:R,cv:cv,S:new THREE.Scene(),cam:new THREE.PerspectiveCamera(42,1,.1,600),grp:new THREE.Group(),cache:{key:""}};
    E.S.add(new THREE.AmbientLight(0xffffff,.75));
    try{E.S.add(new THREE.HemisphereLight(0xffffff,0x223344,.85))}catch(e){}
    const p1=new THREE.PointLight(0xffffff,.9,120);p1.position.set(-4,3,9);E.S.add(p1);
    const d1=new THREE.DirectionalLight(0xffffff,1.25);d1.position.set(3,5,7);E.S.add(d1);
    const d2=new THREE.DirectionalLight(0x9bbcff,.6);d2.position.set(-6,-2,-4);E.S.add(d2);
    const d3=new THREE.DirectionalLight(0xffd9a8,.5);d3.position.set(0,-5,4);E.S.add(d3);
    E.S.add(E.grp);
   }
   if(E.cv.width!==W||E.cv.height!==H){E.R.setSize(W,H,false);E.cam.aspect=W/H;E.cam.updateProjectionMatrix()}
   return E;
  }
  function buildInto(grp,p){
   while(grp.children.length){const c=grp.children.pop();try{c.geometry.dispose()}catch(e){}}
   const fontPx=Math.max(48,Math.min(300,+p.fontSize||170));
   const m=maskFor(p.text||"الدولية ٢١",fontPx,p.font||"Cairo",Math.round(+p.weight||800));
   const loops=loopsFromAlpha(m.data,m.W,m.H,110);
   const target=Math.max(1,Math.min(8,+p.size||3.6));
   const scale=target/(Math.max(1,m.H)*0.66);
   const shapes=shapesFromLoops(loops,m.W,m.H,scale);
   const dep=Math.max(.02,+p.depth||.38), bev=Math.max(0,Math.min(dep*.9,+p.bevel||.05));
   const opt={depth:dep,bevelEnabled:bev>0.001,bevelSize:bev,bevelThickness:bev*.85,bevelSegments:2,curveSegments:5,steps:1};
   const mat=makeMat(p);
   let n=0;
   shapes.forEach(function(sh){
    let g;try{g=new THREE.ExtrudeGeometry(sh,opt)}catch(e){return}
    g.computeBoundingBox();
    const mesh=new THREE.Mesh(g,mat);
    mesh.userData.c=g.boundingBox.getCenter(new THREE.Vector3()).clone();
    mesh.userData.idx=n++;
    grp.add(mesh);
   });
   /* توسيط الكلمة كلها مرة واحدة — مش كل حرف لوحده (ده كان بيجمع الحروف فوق بعض) */
   let size=new THREE.Vector3(target,target*.4,dep);
   if(n){
    const box=new THREE.Box3().setFromObject(grp);
    const ctr=box.getCenter(new THREE.Vector3());
    grp.children.forEach(function(k){k.position.sub(ctr)});
    box.setFromObject(grp);box.getSize(size);
   }
   grp.userData.h=Math.max(size.x,size.y);
   grp.userData.box={x:size.x,y:size.y,z:size.z};
   grp.userData.count=n;
   return n;
  }
  const MATS=[["gold","دهبي معدني"],["chrome","كروم"],["glass","زجاج"],["neon","نيون متوهج"],["matte","مطفي"]];
  const ANIMS=[["spin","لف مستمر"],["enter","دخول من برّه"],["fly","طيران"],["pulse","نبض"],["explode","انفجار الحروف"]];
  const TOOL={
   id:"letters3d",name:"حروف 3D",cat:"3D",icon:"◆",
   desc:"اكتب كلام عربي أو إنجليزي وطلع منه مجسّم 3D بعمق وحرف بارز وخامات وحركات.",
   help:"النص بيتشكّل الأول على كانفس عشان العربي يوصل متّصل، وبعدها بيتحوّل لمجسّم حقيقي بالعمق والحرف اللي تختاره. نفس الكود بيرسم المعاينة والتصدير.",
   defaults(){return {text:"الدولية ٢١",font:"Cairo",weight:800,fontSize:170,size:3.6,depth:.38,bevel:.05,mat:"gold",neon:"#39e6ff",anim:"spin",spd:.6,bg:"#0b0d12",transparent:0,aspect:"16:9",dur:6}},
   size(p){
    const a=(p&&p.aspect)||"16:9";
    if(a==="9:16")return {w:720,h:1280};
    if(a==="1:1")return {w:900,h:900};
    return {w:1280,h:720};
   },
   render(cv,p,t){
    const ctx=cv.getContext("2d");
    ctx.setTransform(1,0,0,1,0,0);
    ctx.clearRect(0,0,cv.width,cv.height);
    if(!p.transparent){ctx.fillStyle=p.bg||"#0b0d12";ctx.fillRect(0,0,cv.width,cv.height)}
    const en=engine(cv.width,cv.height);
    if(!en){
     ctx.save();ctx.direction="rtl";ctx.textAlign="center";ctx.textBaseline="middle";
     ctx.fillStyle="#d7b25c";ctx.font=Math.round(+p.weight||800)+" "+Math.round(cv.height*.2)+"px \""+(p.font||"Cairo")+"\",sans-serif";
     ctx.fillText(p.text||"",cv.width/2,cv.height/2);ctx.restore();return;
    }
    const key=[p.text,p.font,p.weight,p.fontSize,p.size,p.depth,p.bevel,p.mat,p.neon].join("|");
    if(en.cache.key!==key){buildInto(en.grp,p);en.cache.key=key}
    const tt=Math.max(0,t||0),an=p.anim||"spin",spd=Math.max(.05,+p.spd||.6);
    en.grp.rotation.set(0,0,0);en.grp.position.set(0,0,0);en.grp.scale.set(1,1,1);
    const kids=en.grp.children;
    kids.forEach(function(k){k.position.set(0,0,0);k.rotation.set(0,0,0)});
    if(an==="spin"){en.grp.rotation.y=tt*spd}
    else if(an==="enter"){const u=Math.min(1,tt/1.1);const e=1-Math.pow(1-u,3);
     en.grp.position.z=-16*(1-e);en.grp.rotation.y=(1-e)*1.35;en.grp.scale.setScalar(.55+.45*e)}
    else if(an==="fly"){en.grp.position.x=Math.sin(tt*spd*1.6)*2.3;en.grp.position.y=Math.cos(tt*spd*1.1)*.7;en.grp.rotation.y=Math.sin(tt*spd)*.55}
    else if(an==="pulse"){const s=1+.075*Math.sin(tt*Math.max(1,spd*4));en.grp.scale.setScalar(s);en.grp.rotation.y=Math.sin(tt*.6)*.28}
    else if(an==="explode"){
     kids.forEach(function(k){
      const d=k.userData.c.clone();if(d.length()<.0001)d.set(.001,0,0);d.normalize();
      const ph=(k.userData.idx%7)/7;
      const u=Math.min(1,tt/1.6);const e=1-Math.pow(1-u,3);
      const push=(1.6+e*3.4)*(.8+ph*.5);
      k.position.set(d.x*push,d.y*push*.8+Math.sin(tt*2+ph*6)*.15,d.z*push*.6);
      k.rotation.set(tt*(.4+ph*.5),tt*(.5+ph*.3),0);
     });
    }
    const bx=en.grp.userData.box||{x:en.grp.userData.h||3.6,y:1,z:1};
    const fov=42*Math.PI/180,asp=en.cam.aspect||1;
    const needY=(bx.y/2)/Math.tan(fov/2);
    const needX=(bx.x/2)/Math.tan(fov/2)/Math.max(.2,asp);
    const dist=Math.max(needY,needX,bx.z*1.2)*1.16+2;
    en.cam.position.set(0,0,dist);
    en.cam.lookAt(0,0,0);
    en.R.render(en.S,en.cam);
    ctx.drawImage(en.cv,0,0,cv.width,cv.height);
   },
   ui(host,ctx){
    const p=ctx.get();
    const fonts=(window.S&&S.fonts)||["Cairo","Tajawal","Amiri","Noto Naskh Arabic","Almarai","Reem Kufi"];
    host.innerHTML=
     '<label class="ds-lab">النص</label>'+
     '<input class="ds-in" id="l3t" value="'+(p.text||"").replace(/"/g,"&quot;")+'" placeholder="اكتب الكلام هنا">'+
     '<label class="ds-lab" style="margin-top:8px">الشكل</label>'+
     '<div class="ds-seg" id="l3asp">'+[["16:9","عريض 16:9"],["9:16","طولي 9:16"],["1:1","مربع 1:1"]].map(function(a){return '<button type="button" data-v="'+a[0]+'" class="'+((p.aspect||"16:9")===a[0]?"on":"")+'">'+a[1]+'</button>'}).join("")+'</div>'+
     '<label class="ds-lab" style="margin-top:8px">الخط</label>'+
     '<select class="ds-in" id="l3f">'+fonts.map(function(f){return '<option '+(f===(p.font||"Cairo")?"selected":"")+'>'+f+'</option>'}).join("")+'</select>'+
     '<label class="ds-lab" style="margin-top:8px">الخامة</label>'+
     '<div class="ds-seg" id="l3m">'+MATS.map(function(m){return '<button type="button" data-v="'+m[0]+'" class="'+((p.mat||"gold")===m[0]?"on":"")+'">'+m[1]+'</button>'}).join("")+'</div>'+
     '<label class="ds-lab" style="margin-top:8px">الحركة</label>'+
     '<div class="ds-seg" id="l3a">'+ANIMS.map(function(a){return '<button type="button" data-v="'+a[0]+'" class="'+((p.anim||"spin")===a[0]?"on":"")+'">'+a[1]+'</button>'}).join("")+'</div>'+
     '<label class="ds-lab" style="margin-top:8px">الحجم</label><input type="range" id="l3sz" min="1" max="7" step="0.1" value="'+(+p.size||3.6)+'" style="width:100%">'+
     '<label class="ds-lab">العمق</label><input type="range" id="l3d" min="0.02" max="1.4" step="0.02" value="'+(+p.depth||.38)+'" style="width:100%">'+
     '<label class="ds-lab">الحرف البارز (bevel)</label><input type="range" id="l3b" min="0" max="0.25" step="0.005" value="'+(+p.bevel||.05)+'" style="width:100%">'+
     '<label class="ds-lab">سرعة الحركة</label><input type="range" id="l3sp" min="0.1" max="2.5" step="0.05" value="'+(+p.spd||.6)+'" style="width:100%">'+
     '<div class="ds-row" style="gap:6px;margin-top:8px;align-items:center">'+
      '<label class="ds-lab" style="margin:0;flex:1">لون الخلفية<input class="ds-in" type="color" id="l3bg" value="'+(p.bg||"#0b0d12")+'"></label>'+
      '<label class="ds-chk" style="flex:none"><input type="checkbox" id="l3tr" '+(p.transparent?"checked":"")+'><span>خلفية شفافة</span></label>'+
     '</div>'+
     '<p class="ds-note" style="margin:8px 0 0">العربي بيتشكّل على كانفس الأول عشان يوصل متّصل، وبعدها بيتحوّل لمجسّم حقيقي. جرّب «الدولية ٢١» أو «افتكاسات».</p>';
    const bind=function(id,k,num){
     const el=host.querySelector(id);if(!el)return;
     el.oninput=el.onchange=function(){const v=el.type==="checkbox"?(el.checked?1:0):(num?(+el.value||0):el.value);const o={};o[k]=v;ctx.set(o)};
    };
    bind("#l3t","text");bind("#l3f","font");bind("#l3sz","size",1);bind("#l3d","depth",1);
    bind("#l3b","bevel",1);bind("#l3sp","spd",1);bind("#l3bg","bg");bind("#l3tr","transparent");
    const seg=function(sel,k){const el=host.querySelector(sel);if(!el)return;
     el.onclick=function(e){const b=e.target.closest("button[data-v]");if(!b)return;const o={};o[k]=b.dataset.v;ctx.set(o,true);
      el.querySelectorAll("button").forEach(function(x){x.classList.toggle("on",x===b)})}};
    seg("#l3asp","aspect");seg("#l3m","mat");seg("#l3a","anim");
   }
  };
  try{STC.reg(TOOL)}catch(e){}
 }catch(e){try{console.error("letters3d",e)}catch(_){}}
})();
