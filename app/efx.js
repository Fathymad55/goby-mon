/* efx.js — تأثيرات العناصر (كود أصلي، نسخة واحدة): مرايا/انعكاس، توهج، ظل، أثر حركة، glitch، موجة.
   اختيارية لكل عنصر (نص/صور/فيديو/مشهد ستيكمان كامل/بروبس/لوجو)، كل تأثير له تحكماته. بتشتغل في المعاينة والتصدير بنفس الدالة.
   المعادلات والعشوائية بذرة ثابتة، فنفس الفريم بيطلع نفس الشكل. */
(function(){
 if(window.EFX||typeof drawClip!=="function")return;
 const orig=drawClip;
 const SPEC={
  mirror:{n:"مرايا / انعكاس",d:{axis:"h",oy:.8,ox:.5,str:.55,fade:.7,rip:0,amp:.012,freq:40,sp:2},
   c:[["axis","اتجاه المرايا",{h:"أفقي (تحت خط)",v:"رأسي (جنب خط)"}],["oy","نقطة الأصل رأسي",0,1,.01],["ox","نقطة الأصل أفقي",0,1,.01],["str","قوة الانعكاس",0,1,.01],["fade","تلاشي الانعكاس",0,1,.01],["rip","موجة مية (تأثير البحر)",0,1,.01],["amp","ارتفاع الموجة",0,.05,.001],["freq","كثافة الموجة",5,120,1],["sp","سرعة الموجة",0,8,.1]]},
  glow:{n:"توهج",d:{str:.8,r:24},c:[["str","القوة",0,2,.05],["r","نصف القطر",2,80,1]]},
  shadow:{n:"ظل ساقط",d:{str:.5,dist:24,ang:60,r:12},c:[["str","القوة",0,1,.01],["dist","المسافة",0,120,1],["ang","الزاوية °",0,360,1],["r","نعومة",0,60,1]]},
  trail:{n:"أثر حركة",d:{n:5,str:.5,dt:.05},c:[["n","عدد النسخ",1,8,1],["str","القوة",0,1,.01],["dt","التباعد (ث)",.01,.2,.005]]},
  glitch:{n:"Glitch",d:{str:.5,sp:6,split:.012},c:[["str","القوة",0,1,.01],["sp","سرعة التغيّر",1,24,1],["split","فصل الألوان",0,.04,.001]]},
  edge:{n:"حواف",d:{side:"out",th:10,col:"#ffd400",col2:"",op:1,join:"round",glow:0,glowR:18,glowCol:"",bev:0,bevD:12,bevAng:135},
   c:[["side","مكان الحافة",{out:"خارجية",in:"داخلية",mid:"وسط"}],["th","السمك",0,60,.5],["col","اللون","color"],["col2","لون تدرج (اختياري)","color"],["op","الشفافية",0,1,.01],
      ["join","شكل الوصلة",{round:"مدور",miter:"حاد",bevel:"مشطوف"}],["glow","توهج حول الحافة",0,1,.01],["glowR","نصف قطر التوهج",2,60,1],
      ["glowCol","لون التوهج (اختياري)","color"],["bev","بروز 3D",0,1,.01],["bevD","عمق البروز (بكسل)",0,60,1],["bevAng","اتجاه الإضاءة °",0,360,1]]},
  wave:{n:"موجة / Ripple",d:{amp:.015,freq:30,sp:3,dir:"h"},c:[["dir","الاتجاه",{h:"أفقي",v:"رأسي"}],["amp","الارتفاع",0,.08,.001],["freq","الكثافة",3,100,1],["sp","السرعة",0,10,.1]]}
 };
 const pool=[];
 function cvs(w,h){let c=pool.pop();if(!c)c=document.createElement("canvas");c.width=w;c.height=h;return c}
 function free(c){pool.push(c)}
 const rnd=s=>{const x=Math.sin(s*127.1+311.7)*43758.5453;return x-Math.floor(x)};
 function strips(dst,src,w,h,amp,freq,sp,t,vertical,k){ // موجة: شرائح بتتزحزح بجيب
  const x=dst.getContext("2d"),st=2;
  if(!vertical){for(let y=0;y<h;y+=st){const dx=Math.sin(y/h*freq+t*sp)*amp*w*(k==null?1:k(y));x.drawImage(src,0,y,w,st,dx,y,w,st)}}
  else{for(let xx=0;xx<w;xx+=st){const dy=Math.sin(xx/w*freq+t*sp)*amp*h;x.drawImage(src,xx,0,st,h,xx,dy,st,h)}}
 }
 function render(ctx,c,t,w,h,dt,E,base){
  const BEHIND=[];
  const raw=document.createElement("canvas");// خلفية شفافة للعنصر لوحده
  const draw1=(tt)=>{const o=cvs(w,h),x=o.getContext("2d");const p0=c.p;c.p=Object.assign({},p0,{efx:null});try{orig(x,c,tt,w,h,dt)}finally{c.p=p0}return o};
  const o0=draw1(t);const sec=[];
  let cur=o0;
  // ترتيب: wave/glitch يغيّروا شكل العنصر الأساسي، ثم مرايا/ظل/توهج/أثر
  if(E.wave&&E.wave.on){const W=E.wave,n=cvs(w,h);strips(n,cur,w,h,W.amp,W.freq,W.sp,t,W.dir==="v");sec.push(cur);cur=n}
  if(E.glitch&&E.glitch.on){const G=E.glitch,n=cvs(w,h),x=n.getContext("2d"),ts=Math.floor(t*G.sp);
   const sh=6+Math.floor(rnd(ts)*10);
   x.globalCompositeOperation="source-over";
   for(let i=0;i<sh;i++){const y=Math.floor(rnd(ts*13+i)*h),hh=Math.floor(4+rnd(ts*7+i)*h*.06*G.str*2),on=rnd(ts*5+i)<.45+G.str*.3;const dx=on?(rnd(ts*3+i)-.5)*w*.1*G.str:0;x.drawImage(cur,0,y,w,hh,dx,y,w,hh)}
   const rest=cvs(w,h),rx=rest.getContext("2d");rx.drawImage(cur,0,0);
   // الأجزاء الغير مزحزحة + فصل قنوات اللون
   x.globalCompositeOperation="destination-over";x.drawImage(cur,0,0);x.globalCompositeOperation="source-over";
   const sp=G.split*w*G.str*(.5+rnd(ts));
   if(sp>.5){const tint=(col,dx)=>{const q=cvs(w,h),qx=q.getContext("2d");qx.drawImage(n,0,0);qx.globalCompositeOperation="source-in";qx.fillStyle=col;qx.fillRect(0,0,w,h);return q};
    const r=tint("#ff0040"),b=tint("#00e5ff");x.save();x.globalCompositeOperation="lighter";x.globalAlpha=.55*G.str;x.drawImage(r,sp,0);x.drawImage(b,-sp,0);x.restore();free(r);free(b)}
   free(rest);sec.push(cur);cur=n}
  // خلفية الانعكاس تحت العنصر
  if(E.mirror&&E.mirror.on){const M=E.mirror,m=cvs(w,h),mx=m.getContext("2d");
   if(M.axis==="v"){const ox=M.ox*w;mx.save();mx.translate(ox,0);mx.scale(-1,1);mx.translate(-ox,0);mx.drawImage(cur,0,0);mx.restore()}
   else{const oy=M.oy*h;mx.save();mx.translate(0,oy);mx.scale(1,-1);mx.translate(0,-oy);mx.drawImage(cur,0,0);mx.restore()}
   let mm=m;
   if(M.rip>0){const r2=cvs(w,h);strips(r2,m,w,h,M.amp*M.rip*3,M.freq,M.sp,t,M.axis==="v",y=>{const d=M.axis==="v"?1:Math.max(0,(y-M.oy*h)/h)*3+.3;return d});mm=r2;free(m)}
   // تلاشي بعيد عن خط المرايا + قصّ الجزء اللي قبل الخط
   const mk=mm.getContext("2d");mk.globalCompositeOperation="destination-in";
   if(M.axis==="v"){const ox=M.ox*w,g=mk.createLinearGradient(ox,0,ox+(w-ox)*(1-M.fade*.9)+1,0);g.addColorStop(0,"rgba(0,0,0,1)");g.addColorStop(1,"rgba(0,0,0,"+(1-M.fade)+")");mk.fillStyle=g;mk.fillRect(ox,0,w-ox,h)}
   else{const oy=M.oy*h,g=mk.createLinearGradient(0,oy,0,h);g.addColorStop(0,"rgba(0,0,0,1)");g.addColorStop(1,"rgba(0,0,0,"+(1-M.fade)+")");mk.fillStyle=g;mk.fillRect(0,oy,w,h-oy)}
   ctx.save();ctx.globalAlpha*=M.str;ctx.drawImage(mm,0,0,w,h);ctx.restore();free(mm)}
  if(E.shadow&&E.shadow.on){const S=E.shadow,a=S.ang*Math.PI/180,q=cvs(w,h),qx=q.getContext("2d");qx.drawImage(cur,0,0);qx.globalCompositeOperation="source-in";qx.fillStyle="#000";qx.fillRect(0,0,w,h);
   ctx.save();ctx.globalAlpha*=S.str;ctx.filter="blur("+(S.r*w/1080)+"px)";ctx.drawImage(q,Math.cos(a)*S.dist*w/1080,Math.sin(a)*S.dist*w/1080,w,h);ctx.restore();free(q)}
  if(E.trail&&E.trail.on){const T=E.trail;for(let i=T.n;i>=1;i--){const tt=t-i*T.dt,q=draw1(Math.max(c.start,tt));ctx.save();ctx.globalAlpha*=T.str*(1-i/(T.n+1))*.8;ctx.drawImage(q,0,0,w,h);ctx.restore();free(q)}}
  if(E.glow&&E.glow.on){const G=E.glow;ctx.save();ctx.globalCompositeOperation="lighter";ctx.filter="blur("+(G.r*w/1080)+"px) brightness(1.3)";ctx.globalAlpha*=Math.min(1,G.str);ctx.drawImage(cur,0,0,w,h);if(G.str>1){ctx.globalAlpha=G.str-1;ctx.drawImage(cur,0,0,w,h)}ctx.restore()}
  ctx.drawImage(cur,0,0,w,h);
  for(const [gq,ga] of BEHIND){ctx.save();ctx.globalCompositeOperation="lighter";ctx.globalAlpha*=ga;ctx.drawImage(gq,0,0,w,h);ctx.restore();free(gq)}
  /* حواف: حد خارجي/داخلي/وسط حول حدود ألفا العنصر (بعد الماسك)، بلون أو تدرج،
     مع توهج وبروز 3D. صفر سمك = مفيش أي رسم ولا أي حساب زيادة. */
  if(E.edge&&E.edge.on){
   const V=E.edge,th=+V.th||0;
   if(th>0.05){
    const solid=(src,col)=>{const q=cvs(w,h),x=q.getContext("2d");x.drawImage(src,0,0);x.globalCompositeOperation="source-in";x.fillStyle=col;x.fillRect(0,0,w,h);return q};
    const dil=(src,t)=>{const q=cvs(w,h),x=q.getContext("2d");const n=Math.max(8,Math.round(t*2));
     for(let i=0;i<n;i++){const a=i/n*Math.PI*2;x.drawImage(src,Math.cos(a)*t,Math.sin(a)*t)}x.drawImage(src,0,0);return q};
    const ero=(src,t)=>{const q=cvs(w,h),x=q.getContext("2d");x.drawImage(src,0,0);x.globalCompositeOperation="destination-in";const n=Math.max(8,Math.round(t*2));
     for(let i=0;i<n;i++){const a=i/n*Math.PI*2;x.drawImage(src,Math.cos(a)*t,Math.sin(a)*t)}return q};
    const sil=solid(cur,"#fff");
    const paint=(q)=>{ // لون أو تدرج
     const x=q.getContext("2d");x.globalCompositeOperation="source-in";
     if(V.col2&&String(V.col2).trim()){const a=(+V.bevAng||135)*Math.PI/180,g=x.createLinearGradient(w/2-Math.cos(a)*w*.6,h/2-Math.sin(a)*h*.6,w/2+Math.cos(a)*w*.6,h/2+Math.sin(a)*h*.6);
      g.addColorStop(0,V.col||"#fff");g.addColorStop(1,V.col2);x.fillStyle=g}
     else x.fillStyle=V.col||"#fff";
     x.fillRect(0,0,w,h)};
    let ring;
    if(V.side==="in"){const e=ero(sil,th);ring=cvs(w,h);const rx=ring.getContext("2d");rx.drawImage(sil,0,0);rx.globalCompositeOperation="destination-out";rx.drawImage(e,0,0);free(e)}
    else if(V.side==="mid"){const hf=th/2;const d=dil(sil,hf),e=ero(sil,hf),a=cvs(w,h),ax=a.getContext("2d");
     ax.drawImage(d,0,0);ax.globalCompositeOperation="destination-out";ax.drawImage(sil,0,0);free(d);
     const b=cvs(w,h),bx=b.getContext("2d");bx.drawImage(sil,0,0);bx.globalCompositeOperation="destination-out";bx.drawImage(e,0,0);free(e);
     ring=cvs(w,h);const rx=ring.getContext("2d");rx.drawImage(a,0,0);rx.drawImage(b,0,0);free(a);free(b)}
    else{const d=dil(sil,th);ring=cvs(w,h);const rx=ring.getContext("2d");rx.drawImage(d,0,0);rx.globalCompositeOperation="destination-out";rx.drawImage(sil,0,0);free(d)}
    paint(ring);
    // توهج: نفس الحلقة مبلورة ورا العنصر
    if((+V.glow||0)>0){const gg=cvs(w,h),gx=gg.getContext("2d");gx.filter="blur("+Math.max(1,(+V.glowR||18)*w/1080)+"px)";gx.drawImage(ring,0,0);gx.filter="none";
     if(V.glowCol&&String(V.glowCol).trim()){gx.globalCompositeOperation="source-in";gx.fillStyle=V.glowCol;gx.fillRect(0,0,w,h)}
     BEHIND.push([gg,Math.min(1,+V.glow)])}
    // بروز 3D: لمعة على اتجاه الإضاءة وظل على العكس، جوّه حدود الحلقة
    if((+V.bev||0)>0){const b=Math.max(1,(+V.bev||0)*(+V.bevD||th)),a=(+V.bevAng||135)*Math.PI/180,dx=Math.cos(a)*b,dy=-Math.sin(a)*b;
     const lit=solid(ring,"#ffffff"),sh=solid(ring,"#000000");
     ctx.save();ctx.globalAlpha*=Math.min(1,+V.bev);ctx.drawImage(sh,-dx,-dy,w,h);ctx.globalCompositeOperation="lighter";ctx.drawImage(lit,dx,dy,w,h);ctx.restore();free(lit);free(sh)}
    ctx.save();ctx.globalAlpha*=Math.max(0,Math.min(1,+V.op==null?1:+V.op));ctx.drawImage(ring,0,0,w,h);ctx.restore();
    free(ring);free(sil);
   }
  }
  free(cur);if(cur!==o0)free(o0);
 }
 const wrapped=function(ctx,c,t,w,h,dt){
  const E=c&&c.p&&c.p.efx;if(!E||!window.EFX||!Object.keys(E).some(k=>E[k]&&E[k].on))return orig(ctx,c,t,w,h,dt);
  return render(ctx,c,t,w,h,dt,E);
 };
 drawClip=wrapped;window.drawClip=wrapped;
 window.EFX={SPEC,wrapped,orig};
 function ui(){
  if(typeof insp!=="function"||insp.__efx)return;(window.INSP_AFTER=window.INSP_AFTER||[]).push(function(){let c=null;try{c=sel()}catch(e){}if(!c||c.type==="audio"||c.type==="fx"||c.type==="cap")return;
   const el=document.querySelector("#insp");if(!el||el.querySelector("#efxbox"))return;const E=c.p.efx||{};
   let h=`<details id="efxbox" ${Object.keys(E).some(k=>E[k]&&E[k].on)?"open":""} style="border:1px solid #444;border-radius:8px;padding:6px;margin:6px 0"><summary>تأثيرات العنصر (مرايا، توهج، ظل، أثر، glitch، موجة)</summary>`;
   for(const k in SPEC){const S=SPEC[k],V=Object.assign({},S.d,E[k]||{});h+=`<div style="border-top:1px solid #333;margin-top:6px;padding-top:4px"><label><input type="checkbox" data-efx="${k}" data-p="on" ${V.on?"checked":""} style="width:auto"> <b>${S.n}</b></label>`;
    if(V.on)for(const r of S.c){if(r[2]==="color")h+=`<label>${r[1]}</label><input type="color" data-efx="${k}" data-p="${r[0]}" value="${V[r[0]]||"#ffffff"}" style="width:100%;height:28px;background:none;border:1px solid #444;border-radius:6px">`;
     else if(typeof r[2]==="object")h+=`<label>${r[1]} <select data-efx="${k}" data-p="${r[0]}" style="width:auto">${Object.keys(r[2]).map(o=>`<option value="${o}" ${V[r[0]]===o?"selected":""}>${r[2][o]}</option>`).join("")}</select></label>`;
     else h+=`<label>${r[1]}</label><input type="range" min="${r[2]}" max="${r[3]}" step="${r[4]}" data-efx="${k}" data-p="${r[0]}" value="${V[r[0]]}">`}
    h+="</div>"}
   h+="<small>التأثيرات اختيارية وبتتطبق على العنصر كله (للمشهد الستيكمان كله مش لشخصية لوحدها). المعاينة والتصدير بنفس الكود.</small></details>";
   el.insertAdjacentHTML("beforeend",h);
   el.querySelectorAll("[data-efx]").forEach(i=>{const k=i.dataset.efx,p=i.dataset.p;
    const set=()=>{c.p.efx=c.p.efx||{};c.p.efx[k]=Object.assign({},SPEC[k].d,c.p.efx[k]||{});c.p.efx[k][p]=i.type==="checkbox"?i.checked:(i.tagName==="SELECT"||i.type==="color"?i.value:parseFloat(i.value))};
    if(i.type==="checkbox")i.onchange=()=>{snap();set();req();insp()};else{i.oninput=()=>{set();req()};i.onchange=()=>{if(i.tagName==="SELECT"){snap();set();req()}else snap()}}});
  });insp.__efx=1;window.insp=insp}
 addEventListener("load",()=>{try{ui()}catch(e){console.error("efx ui",e)}try{MODS.register("efx",{label:"تأثيرات العناصر"})}catch(e){}});
})();
