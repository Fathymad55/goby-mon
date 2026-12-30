/* ==========================================================
   st-carousel3d.js — الكاروسيل ثلاثي الأبعاد (v2: رسم 2D بمنظور حقيقي، من غير WebGL)
   أشكال: كرة / حلقة / أسطوانة / قوس / شبكة / صف بطاقات / مكعب
   كل عنصر ممكن يشيل صورته أو مقطعه (صور + فيديو بالتناوب لو أقل من العناصر).
   الرسم 2D بيدّي نفس شكل العناصر (بتبص دايمًا للكاميرا) وبيشتغل على أي موبايل، والتصدير فريم فريم.
   ========================================================== */
(function(){
 const ID="carousel3d";
 const DEF={w:1080,h:1080,shape:"sphere",count:10,radius:2.3,item:.95,speed:.35,dir:1,
  bg:"#0b1020",c1:"#6c8cff",c2:"#ff7ab6",text:"عنصر",img:"",dur:5,fov:45,camZ:6.4,light:1,spin:1,
  tilt:7,axis:"y",ease:"lin",paused:0,angle0:0,round:.09,slots:[]};
 const VF=(window.CAR_VF=window.CAR_VF||{});   // id -> {name,frames:[canvas],fps,dur}
 const IMC=new Map(),TXC=new Map();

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


 function roundRect(x,a,b,w,h,r){x.beginPath();x.moveTo(a+r,b);x.arcTo(a+w,b,a+w,b+h,r);x.arcTo(a+w,b+h,a,b+h,r);x.arcTo(a,b+h,a,b,r);x.arcTo(a,b,a+w,b,r);x.closePath()}
 function imgOf(d){if(!d)return null;
 if(window.ANIMIMG&&!ANIMIMG.has(d))ANIMIMG.fromURL(d,d).then(()=>{if(window.req)try{req()}catch(_){}});
 let e=IMC.get(d);if(!e){e={im:new Image(),ok:false};e.im.onload=()=>{e.ok=true;if(window.req)try{req()}catch(_){}};e.im.src=d;IMC.set(d,e)}return e.ok?e.im:null}
function imgAt(d,t){if(!d)return null;
 if(window.ANIMIMG){const cv=ANIMIMG.pick(d,t);if(cv)return cv}
 return imgOf(d)}
 function textTile(p){const key=p.text+"|"+p.c1+"|"+p.c2;let c=TXC.get(key);if(c)return c;
  c=document.createElement("canvas");c.width=c.height=256;const x=c.getContext("2d"),g=x.createLinearGradient(0,0,256,256);g.addColorStop(0,p.c1);g.addColorStop(1,p.c2);
  x.fillStyle=g;x.fillRect(0,0,256,256);x.fillStyle="#fff";x.font="bold 40px Cairo,Tajawal,sans-serif";x.textAlign="center";x.textBaseline="middle";x.direction="rtl";
  const words=String(p.text||"").split(/\s+/);let line="",lines=[];for(const w of words){const t=line?line+" "+w:w;if(x.measureText(t).width>210){lines.push(line);line=w}else line=t}if(line)lines.push(line);
  lines.slice(0,4).forEach((l,i)=>x.fillText(l,128,128+(i-(lines.length-1)/2)*48));TXC.set(key,c);return c}
 function slotSrc(p,i,t){
  const S0=p.slots||[];
  if(S0.length){const s=S0[i%S0.length];
   if(s.k==="i"){const im=imgAt(s.d,t);if(im)return im}
   else if(s.k==="v"){const v=VF[s.id];if(v&&v.frames.length){const n=v.frames.length,k=Math.floor(((t*(v.fps||12))%n+n)%n);return v.frames[Math.min(n-1,k)]}}
   return textTile(p)}
  if(p.img){const im=imgAt(p.img,t);if(im)return im}
  return textTile(p)}
 function drawCover(x,src,sz,r,p){if(window.TMEDIA&&p)return !!TMEDIA.draw(x,src,-sz/2,-sz/2,sz,sz,p,r*sz);
  const w=src.videoWidth||src.naturalWidth||src.width,h=src.videoHeight||src.naturalHeight||src.height;if(!w||!h)return;
  const s=Math.max(sz/w,sz/h);x.save();roundRect(x,-sz/2,-sz/2,sz,sz,r*sz);x.clip();x.drawImage(src,-w*s/2,-h*s/2,w*s,h*s);x.restore()}
 function angleAt(p,t){
  if(p.paused)return (p.angle0||0)*Math.PI/180;
  const sp=(p.speed||0)*(p.dir||1),T=Math.max(.5,p.dur||5);
  if(p.ease==="smooth"){const u=Math.min(1,t/T);return 2*Math.PI*sp*T*(u*u*(3-2*u))+(p.angle0||0)*Math.PI/180}
  if(p.ease==="pulse")return 2*Math.PI*sp*(t+Math.sin(t*1.7)*.35)+(p.angle0||0)*Math.PI/180;
  return 2*Math.PI*sp*t+(p.angle0||0)*Math.PI/180}
 function render(cv,p,t){
  const x=cv.getContext("2d"),W=cv.width,H=cv.height;x.setTransform(1,0,0,1,0,0);x.clearRect(0,0,W,H);
  if(!(p.alphaBg||p.bg==="none"||p.bg==="transparent")){x.fillStyle=p.bg;x.fillRect(0,0,W,H);}
  const pos=layout(p.shape,Math.max(1,Math.min(80,p.count|0)),p.radius),a=angleAt(p,t);
  const tx=(p.tilt||0)*Math.PI/180+(p.spin?Math.sin(t*.35)*.12:0);
  const ca=Math.cos(a),sa=Math.sin(a),cx=Math.cos(tx),sx=Math.sin(tx);
  const tanF=Math.tan((p.fov||45)*Math.PI/360);
  const f=(H/2)/tanF;
  /* لو الكادر طويل (بورتريه) الحلقة بتطلع بره الحدود، فبنبعد الكاميرا لحد ما تدخل */
  const fitZ=((p.radius||1)*1.18)/(tanF*Math.min(1,W/H));
  const cz=Math.max(p.camZ||6.4,fitZ);
  const items=[];
  pos.forEach((q,i)=>{let X=q[0],Y=q[1],Z=q[2],u,v,w;
   if(p.axis==="x"){v=Y*ca-Z*sa;w=Y*sa+Z*ca;u=X;X=u;Y=v;Z=w}
   else if(p.axis==="z"){u=X*ca-Y*sa;v=X*sa+Y*ca;X=u;Y=v}
   else{u=X*ca+Z*sa;w=-X*sa+Z*ca;X=u;Z=w}
   if(p.axis!=="x"){v=Y*cx-Z*sx;w=Y*sx+Z*cx;Y=v;Z=w}   // ميلان إضافي حوالين X
   const dz=cz-Z;if(dz<.2)return;const d0=Math.hypot(q[0],q[1],q[2]),s=1-Math.min(.35,d0/((p.radius||1)*2.6));
   items.push({i,sx:W/2+X*f/dz,sy:H/2-Y*f/dz,sz:(p.item||1)*s*f/dz,z:Z})});
  items.sort((A,B)=>A.z-B.z);
  const lit=Math.max(.2,p.light||1);
  for(const it of items){const src=slotSrc(p,it.i,t);x.save();x.translate(it.sx,it.sy);
   const shade=Math.max(.45,Math.min(1,.7+it.z/((p.radius||1)*6)));x.globalAlpha=1;
   x.shadowColor="rgba(0,0,0,.45)";x.shadowBlur=it.sz*.12;
   drawCover(x,src,it.sz,p.round==null?.09:p.round,p);x.shadowBlur=0;
   if(shade<1){x.globalAlpha=(1-shade)*.55/Math.max(.6,lit);x.fillStyle="#000";roundRect(x,-it.sz/2,-it.sz/2,it.sz,it.sz,(p.round==null?.09:p.round)*it.sz);x.fill()}
   x.restore()}
 }
 // استخراج فريمات من فيديو (12 فريم/ث، لحد 6 ثواني، بدقة 320) عشان الرسم فريم فريم يبقى ثابت وقت التصدير
 async function extract(file,onP){
  const url=URL.createObjectURL(file),v=document.createElement("video");v.muted=true;v.playsInline=true;v.preload="auto";v.src=url;
  await new Promise((ok,no)=>{v.onloadeddata=ok;v.onerror=()=>no(new Error("الفيديو ده مش بيتفتح في المتصفح"));setTimeout(()=>no(new Error("الفيديو أخد وقت طويل في التحميل")),20000)});
  const fps=12,dur=Math.min(6,v.duration||3),n=Math.max(2,Math.floor(dur*fps)),frames=[],sz=320;
  for(let k=0;k<n;k++){v.currentTime=Math.min(v.duration-.05,k/fps);await new Promise(r=>{const h=()=>{v.removeEventListener("seeked",h);r()};v.addEventListener("seeked",h);setTimeout(r,1500)});
   const c=document.createElement("canvas");c.width=c.height=sz;const g=c.getContext("2d");const w=v.videoWidth,h=v.videoHeight,s=Math.max(sz/w,sz/h);g.drawImage(v,(sz-w*s)/2,(sz-h*s)/2,w*s,h*s);frames.push(c);onP&&onP(k+1,n)}
  URL.revokeObjectURL(url);return {frames,fps,dur}}
 function shrink(file,max=512){return new Promise((ok,no)=>{const u=URL.createObjectURL(file),im=new Image();im.onload=()=>{const s=Math.min(1,max/Math.max(im.width,im.height)),c=document.createElement("canvas");c.width=Math.round(im.width*s);c.height=Math.round(im.height*s);c.getContext("2d").drawImage(im,0,0,c.width,c.height);URL.revokeObjectURL(u);ok(c.toDataURL("image/jpeg",.86))};im.onerror=()=>no(new Error("الصورة دي مش بتتفتح"));im.src=u})}

 function ui(h,ctx){
  const p=ctx.get();
  const rng=(k,lbl,mn,mx,st)=>`<label class="ds-lab">${lbl}<span class="ds-slv" data-v="${k}">${p[k]}</span></label>
   <input type="range" data-k="${k}" min="${mn}" max="${mx}" step="${st}" value="${p[k]}">`;
  const seg=(id,arr,cur)=>`<div class="ds-seg" id="${id}">${arr.map(([v,l])=>`<button data-v="${v}" class="${String(cur)===String(v)?"on":""}">${l}</button>`).join("")}</div>`;
  h.innerHTML=`
   <label class="ds-lab">الشكل</label>
   ${seg("cShape",[["sphere","كرة"],["ring","حلقة"],["cylinder","أسطوانة"],["arc","قوس"],["grid","شبكة"],["row","بطاقات"],["cube","مكعب"]],p.shape)}
   <label class="ds-lab">عدد العناصر <span class="ds-slv" id="cN">${p.count}</span></label>
   <div class="ds-row" style="align-items:center"><button class="ds-btn" id="cMinus" style="flex:none;width:44px">−</button><input type="range" id="cCount" data-k="count" min="1" max="60" step="1" value="${p.count}"><button class="ds-btn" id="cPlus" style="flex:none;width:44px">+</button></div>
   <label class="ds-lab">صور وفيديوهات العناصر <span class="ds-slv" id="cSN">${(p.slots||[]).length}</span></label>
   <input class="ds-in" type="file" accept="image/*,video/*" multiple id="cMed">
   <div id="cSl" style="display:flex;gap:6px;flex-wrap:wrap;margin:6px 0"></div>
   <div class="ds-note" id="cMsg">كل عنصر بياخد صورة أو مقطع بالترتيب، ولو العناصر أكتر بيتكرروا. الفيديو بيتاخد منه أول 6 ثواني ويفضل في الجلسة دي بس (الصور بتتحفظ مع المشروع).</div>
   <div class="ds-row"><button class="ds-btn" id="cClr">مسح كل الوسائط</button></div>
   <label class="ds-lab">النص جوه العناصر (لو مفيش وسائط)</label>
   <input class="ds-in" id="cText" value="${String(p.text).replace(/"/g,"&quot;")}">
   <b class="ds-lab">الحركة</b>
   <label class="ds-lab"><input type="checkbox" id="cPause" ${p.paused?"checked":""}> إيقاف الدوران (زاوية ثابتة)</label>
   ${rng("angle0","زاوية البداية / الثابتة (درجة)",0,360,1)}
   ${rng("speed","سرعة الدوران",0,2,.05)}
   <label class="ds-lab">الاتجاه</label>${seg("cDir",[[1,"مع عقارب الساعة"],[-1,"عكس"]],p.dir)}
   <label class="ds-lab">محور اللفّ</label>${seg("cAxis",[["y","رأسي"],["x","أفقي"],["z","عجلة"]],p.axis)}
   <label class="ds-lab">نعومة الحركة</label>${seg("cEase",[["lin","ثابتة"],["smooth","بطيء ثم سريع ثم بطيء"],["pulse","نبض"]],p.ease)}
   ${rng("tilt","ميلان (درجة)",-45,45,1)}
   ${rng("radius","الحجم/القطر",1,5,.1)}
   ${rng("item","حجم العنصر",.3,2,.05)}
   ${rng("round","استدارة الزوايا",0,.5,.01)}
   ${rng("light","تعتيم الخلفي",.2,2,.05)}
   ${rng("camZ","المسافة/المنظور",3,14,.2)}
   <div class="ds-row" style="margin-top:8px">
     <div><label class="ds-lab">لون 1</label><input type="color" data-c="c1" value="${p.c1}"></div>
     <div><label class="ds-lab">لون 2</label><input type="color" data-c="c2" value="${p.c2}"></div>
     <div><label class="ds-lab">الخلفية</label><input type="color" data-c="bg" value="${p.bg}"></div>
   </div>
   <label class="ds-chk" style="margin-top:8px"><input type="checkbox" id="cAlpha" ${p.alphaBg?"checked":""}><span>خلفية شفافة (تتراكب على الفيديو اللي تحتها)</span></label>
   <p class="ds-note">المعاينة رسم 2D بمنظور حقيقي (شغّالة على أي موبايل). زر «إضافة إلى Timeline» بيحط العنصر في المونتاج. لو شيلت علامة «خلفية شفافة» العنصر هيغطي اللي تحته بلون الخلفية.</p>`;
  const msg=m=>{h.querySelector("#cMsg").textContent=m};
  const segOn=(id,fn)=>{const s=h.querySelector("#"+id);s.onclick=e=>{const b=e.target.closest("button");if(!b)return;[...s.children].forEach(x=>x.classList.toggle("on",x===b));fn(b.dataset.v)}};
  segOn("cShape",v=>ctx.set({shape:v}));segOn("cDir",v=>ctx.set({dir:+v}));segOn("cAxis",v=>ctx.set({axis:v}));segOn("cEase",v=>ctx.set({ease:v}));
  const setCount=n=>{n=Math.max(1,Math.min(60,n|0));h.querySelector("#cCount").value=n;h.querySelector("#cN").textContent=n;ctx.set({count:n})};
  h.querySelector("#cMinus").onclick=()=>setCount(ctx.get().count-1);h.querySelector("#cPlus").onclick=()=>setCount(ctx.get().count+1);
  h.querySelectorAll('input[type=range]').forEach(r=>{r.oninput=()=>{const k=r.dataset.k,v=+r.value;if(k==="count"){setCount(v);return}const l=h.querySelector(`[data-v="${k}"]`);if(l)l.textContent=v;ctx.set({[k]:v})}});
  h.querySelectorAll("input[type=color]").forEach(c=>{c.oninput=()=>ctx.set({[c.dataset.c]:c.value})});
  h.querySelector("#cText").oninput=e=>ctx.set({text:e.target.value});
  h.querySelector("#cPause").onchange=e=>ctx.set({paused:e.target.checked?1:0});
  const ca0=h.querySelector("#cAlpha"); if(ca0)ca0.onchange=()=>ctx.set({alphaBg:ca0.checked?1:0});
  if(window.TMEDIA&&window.__TMUI!==0)try{
   const mEl=()=>{const sl=ctx.get().slots||[];if(!sl.length)return null;const s0=sl[0];return s0.k==="i"?imgAt(s0.d,STU.t):null};
   TMEDIA.ui(h,ctx,{title:"صور وفيديوهات العناصر",media:mEl});
   const cv=document.querySelector("#stPv canvas");
   TMEDIA.wire(document.querySelector("#stPv"),ctx,{input:"#cMed",media:mEl,
    box:()=>{const c=document.querySelector("#stPv canvas");return c&&TMEDIA.last?{x:0,y:0,w:c.width,h:c.height}:null},
    sync:()=>{const c=h.querySelector("[data-tm]");if(c&&c.__sync)c.__sync()}});
  }catch(e){}
  const drawSlots=()=>{const box=h.querySelector("#cSl"),sl=ctx.get().slots||[];h.querySelector("#cSN").textContent=sl.length;box.innerHTML="";
   sl.forEach((s,i)=>{const d=document.createElement("div");d.style.cssText="position:relative;width:54px;height:54px;border-radius:8px;overflow:hidden;background:#222;border:1px solid #ffffff22";
    if(s.k==="i"){const im=document.createElement("img");im.src=s.d;im.style.cssText="width:100%;height:100%;object-fit:cover";d.appendChild(im)}
    else{const v=VF[s.id];if(v&&v.frames[0]){const c=document.createElement("canvas");c.width=c.height=54;c.getContext("2d").drawImage(v.frames[0],0,0,54,54);c.style.cssText="width:100%;height:100%";d.appendChild(c)}else{d.innerHTML=IG("film",18);d.style.cssText+=";display:grid;place-items:center;text-align:center"}
     const b=document.createElement("span");b.textContent="▶";b.style.cssText="position:absolute;bottom:1px;left:3px;font-size:10px;color:#fff;text-shadow:0 0 3px #000";d.appendChild(b)}
    const x=document.createElement("button");x.textContent="×";x.style.cssText="position:absolute;top:0;right:0;width:20px;height:20px;border:0;background:#000a;color:#fff;border-radius:0 0 0 8px;font-size:14px;line-height:1;padding:0";
    x.onclick=()=>{const a=(ctx.get().slots||[]).slice();a.splice(i,1);ctx.set({slots:a});drawSlots()};d.appendChild(x);box.appendChild(d)})};
  drawSlots();
  h.querySelector("#cClr").onclick=()=>{ctx.set({slots:[],img:""});drawSlots()};
  h.querySelector("#cMed").onchange=async e=>{const files=[...e.target.files];e.target.value="";let a=(ctx.get().slots||[]).slice(),bad=0;
   for(const f of files){try{
     if(f.type.startsWith("video/")||/\.(mp4|webm|mov|m4v)$/i.test(f.name)){msg("بجهّز الفيديو "+f.name+" …");const r=await extract(f,(k,n)=>msg("فيديو "+f.name+": "+k+"/"+n));const id="v"+Date.now().toString(36)+Math.random().toString(36).slice(2,5);VF[id]={name:f.name,...r};a.push({k:"v",id,name:f.name})}
     else if(f.type.startsWith("image/")){
      if(/gif|webp|apng/i.test(f.type||"")&&window.ANIMIMG){
       const du=await new Promise(ok=>{const rr=new FileReader();rr.onload=()=>ok(rr.result);rr.readAsDataURL(f)});
       const an=await ANIMIMG.fromFile(f,du);
       if(an){a.push({k:"i",d:du,anim:1});continue}
      }
      a.push({k:"i",d:await shrink(f)})}else bad++}catch(err){bad++;msg(err.message)}}
   ctx.set({slots:a});drawSlots();msg("اتضاف "+(files.length-bad)+" ملف"+(bad?" ، وفشل "+bad:"")+". العناصر بتاخد الوسائط بالترتيب وبتتكرر.")};
 }

 STC.reg({id:ID,name:"كاروسيل 3D",cat:"3D",icon:IG("refresh",16),
  desc:"كرة أو حلقة أو أسطوانة أو شبكة بعناصر بتلف — نصوص وصور وفيديو",
  help:"اختار الشكل وعدد العناصر، وحط صور أو فيديوهات (كل عنصر ياخد واحد)، وظبط الحركة: السرعة والاتجاه والميلان والمحور والنعومة.",
  defaults:()=>JSON.parse(JSON.stringify(DEF)),
  size:p=>({w:p.w,h:p.h}),
  render,ui,destroy(){}
 });
 window.CAR3D={extract,VF,angleAt,layout};
})();
