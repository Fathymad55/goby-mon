/* sbkeys.js — تايم لاين صغير جوه أداة المشهد + كي فريمز للكاميرا ولحركة العناصر.
   الفكرة: الكي فريمز بتتحسب جوه نفس مسار الرسم بتاع المحرر (draw على الزمن t)،
   فالمعاينة والتصدير بيقروا نفس الأرقام بالفريم — مفيش مسار تاني.
   المشهد بيتوسّع: العالم أكبر من الكادر (world × كادر)، والكاميرا بتتحرك جواه ومبتخرجش بره حدوده. */
const SBK=(()=>{
 const K={ start:0, dur:8, fps:30, world:1.6, worldOn:true,
  cam:[],                 /* [{t,tx,ty,z,ease}] — tx,ty مركز الكادر في العالم 0..1، z تقريب */
  objs:{} };              /* {clipId:[{t,x,y,sc,rot,op,ease}]} */
 let target="cam", P=null, raf=0, lastT=-1;

 /* ---------- استيفاء ---------- */
 const sm=x=>x*x*(3-2*x);
 function ease(a,b,u,kind){ if(kind==="linear")return a+(b-a)*u; return a+(b-a)*sm(Math.min(1,Math.max(0,u))); }
 function at(keys,t,fields){
  if(!keys||!keys.length)return null;
  const ks=keys.slice().sort((a,b)=>a.t-b.t);
  if(t<=ks[0].t)return pick(ks[0],fields);
  if(t>=ks[ks.length-1].t)return pick(ks[ks.length-1],fields);
  let i=0;while(i<ks.length-1&&ks[i+1].t<=t)i++;
  const a=ks[i],b=ks[i+1],u=(t-a.t)/Math.max(1e-6,b.t-a.t),out={};
  for(const f of fields){
   let av=a[f],bv=b[f];
   if(av==null&&bv==null){out[f]=null;continue}
   if(av==null)av=bv; if(bv==null)bv=av;
   out[f]=ease(av,bv,u,b.ease||"smooth");
  }
  return out;
 }
 function pick(k,fields){const o={};for(const f of fields){const v=k[f];if(v!=null)o[f]=v}return o;}
 function fieldsOf(ks){const s=new Set();for(const k of ks)for(const f in k)if(f!=="t"&&f!=="ease"&&typeof k[f]==="number")s.add(f);return [...s];}

 /* ---------- حدود الكاميرا ---------- */
 function camAt(t){
  const d=camDefault();
  const k=at(K.cam,t,["tx","ty","z"]);
  return k?{tx:k.tx,ty:k.ty,z:Math.max(.35,Math.min(4,k.z))}:d;
 }
 function camDefault(){return {tx:.5,ty:.5,z:1};}
 function viewRect(W,H){
  const c=camAt(localT());
  const ww=W*(K.worldOn?K.world:1), wh=H*(K.worldOn?K.world:1);
  const winW=Math.min(ww,W/Math.max(.35,c.z)), winH=Math.min(wh,H/Math.max(.35,c.z));
  let x=c.tx*ww-winW/2, y=c.ty*wh-winH/2;
  x=Math.max(0,Math.min(ww-winW,x)); y=Math.max(0,Math.min(wh-winH,y));
  return {x,y,w:winW,h:winH,ww,wh};
 }
 function localT(){ return (window.S?S.t:0)-K.start; }

 /* ---------- ربط بمسار الرسم الوحيد ---------- */
 let wrapped=false, wc=null;
 function wrap(){
  if(wrapped||typeof window.draw!=="function")return;
  wrapped=true; const base=window.draw;
  window.draw=function(ctx,t,w,h,scale,opt){
   const lt=t-K.start;
   const hasCam=K.cam.length>0&&K.worldOn;
   /* حركة العناصر: نعدّل p بتاع الكليب للفريم ده وبعدين نرجّعه */
   const touched=[];
   try{
    for(const id in K.objs){
     const ks=K.objs[id]; if(!ks||!ks.length)continue;
     const c=(window.S?S.clips:[]).find(x=>x.id===id); if(!c||!c.p)continue;
     if(t<c.start||t>=c.start+c.dur)continue;
     const v=at(ks,lt,fieldsOf(ks)); if(!v)continue;
     touched.push([c,Object.assign({},c.p)]);
     for(const f in v)if(v[f]!=null)c.p[f]=v[f];
    }
    if(!hasCam)return base(ctx,t,w,h,scale,opt);
    /* كاميرا: نرسم العالم كله على كانفس أوسع، وبعدين نقصّ نافذة الكاميرا منه */
    const r=viewRect(w,h);
    const sc=scale||1;
    const pw=Math.max(2,Math.round(r.ww*sc)), ph=Math.max(2,Math.round(r.wh*sc));
    if(!wc)wc=document.createElement("canvas");
    if(wc.width!==pw||wc.height!==ph){wc.width=pw;wc.height=ph;}
    const g=wc.getContext("2d");
    g.setTransform(1,0,0,1,0,0); g.clearRect(0,0,pw,ph);
    base(g,t,r.ww,r.wh,sc,opt);
    ctx.save(); ctx.setTransform(1,0,0,1,0,0);
    ctx.drawImage(wc, r.x*sc,r.y*sc,r.w*sc,r.h*sc,0,0,w*sc,h*sc);
    ctx.restore();
   } finally {
    for(const [c,p] of touched)c.p=p;
   }
  };
 }

 /* ---------- الكي فريمز ---------- */
 function addKey(){
  const lt=Math.round(localT()*K.fps)/K.fps;
  if(target==="cam"){
   const cur=camAt(lt);
   K.cam=K.cam.filter(k=>Math.abs(k.t-lt)>1e-4);
   K.cam.push({t:lt,tx:cur.tx,ty:cur.ty,z:cur.z,ease:"smooth"});
   K.cam.sort((a,b)=>a.t-b.t);
  }else{
   const c=(window.S?S.clips:[]).find(x=>x.id===target); if(!c)return toast&&toast("اختار عنصر الأول");
   const a=K.objs[target]||[];
   K.objs[target]=a.filter(k=>Math.abs(k.t-lt)>1e-4);
   const key={t:lt,ease:"smooth"};
   for(const f in c.p){const v=c.p[f];if(typeof v==="number"&&isFinite(v))key[f]=v}
   K.objs[target].push(key);
   K.objs[target].sort((a,b)=>a.t-b.t);
  }
  paint(); redraw(); toast&&toast("اتضاف كي فريم");
 }
 function delKey(){
  const lt=localT();
  const list=target==="cam"?K.cam:(K.objs[target]||[]);
  if(!list.length)return;
  let bi=0,bd=1e9;
  list.forEach((k,i)=>{const d=Math.abs(k.t-lt);if(d<bd){bd=d;bi=i}});
  if(bd>1/K.fps*1.5)return toast&&toast("قف على الكي فريم الأول");
  list.splice(bi,1);
  if(target!=="cam"&&!list.length)delete K.objs[target];
  paint(); redraw(); toast&&toast("اتحذف");
 }
 function jump(dir){
  const list=(target==="cam"?K.cam:(K.objs[target]||[])).slice().sort((a,b)=>a.t-b.t);
  if(!list.length)return;
  const lt=localT();
  const n=dir>0?list.find(k=>k.t>lt+1e-4):[...list].reverse().find(k=>k.t<lt-1e-4);
  if(n)seekTo(n.t);
 }
 function seekTo(ts){
  K.start=K.start||0;
  try{ seek(K.start+Math.max(0,Math.min(K.dur,ts))) }catch(e){}
  paint();
 }
 function redraw(){ try{req()}catch(e){} }

 /* ---------- التشغيل ---------- */
 function play(){
  if(raf){stop();return}
  const t0=performance.now(), s0=localT()>=K.dur-0.01?0:localT();
  const tick=()=>{
   const ts=s0+(performance.now()-t0)/1000;
   if(ts>=K.dur){stop();seekTo(K.dur-1/K.fps);return}
   seekTo(ts); raf=requestAnimationFrame(tick);
  };
  raf=requestAnimationFrame(tick); paint();
 }
 function stop(){ if(raf)cancelAnimationFrame(raf); raf=0; paint(); }

 /* ---------- الواجهة ---------- */
 function ui(){
  const panel=document.getElementById("sbPanel"); if(!panel)return;
  if(document.getElementById("sbkBox")){P=document.getElementById("sbkBox");paint();return}
  P=document.createElement("div"); P.id="sbkBox";
  P.style.cssText="margin-top:12px;padding:10px;border-radius:12px;background:#0d1424;border:1px solid #ffffff1f";
  P.innerHTML=
   '<div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap">'+
    '<b style="font-size:12px;color:#cfe">تايم لاين المشهد</b>'+
    '<span id="sbkT" style="font-family:monospace;font-size:12px;color:#9fe;background:#0a1020;padding:2px 6px;border-radius:6px">00:00.00</span>'+
    '<button id="sbkPlay" style="height:26px;padding:0 10px;border-radius:8px;border:1px solid #6c8cff66;background:#16203a;color:#cfe;font-size:12px;cursor:pointer">▶ تشغيل</button>'+
    '<label style="font-size:11px;color:#8fa0bd">مدة المشهد <input id="sbkDur" type="number" min="1" max="120" step="1" value="'+K.dur+'" style="width:52px;background:#0a1020;color:#cfe;border:1px solid #ffffff22;border-radius:6px;padding:2px 4px"></label>'+
    '<label style="font-size:11px;color:#8fa0bd"><input id="sbkWorld" type="checkbox" '+(K.worldOn?"checked":"")+'> مساحة أوسع ('+K.world+'×)</label>'+
   '</div>'+
   '<input id="sbkScrub" type="range" min="0" max="'+(K.dur*K.fps|0)+'" value="0" style="width:100%;margin:8px 0 4px">'+
   '<div id="sbkRail" style="position:relative;height:18px;border-radius:6px;background:#0a1020;border:1px solid #ffffff14;margin-bottom:8px"></div>'+
   '<div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap">'+
    '<select id="sbkTarget" style="background:#0a1020;color:#cfe;border:1px solid #ffffff22;border-radius:8px;padding:3px 6px;font-size:12px"></select>'+
    '<button id="sbkPrev" style="height:24px;padding:0 8px;border-radius:7px;border:1px solid #ffffff22;background:#101a2c;color:#cfe;font-size:12px;cursor:pointer">◀</button>'+
    '<button id="sbkAdd" style="height:24px;padding:0 9px;border-radius:7px;border:1px solid #6c8cff88;background:#1b2748;color:#cfe;font-size:12px;cursor:pointer">+ كي فريم</button>'+
    '<button id="sbkDel" style="height:24px;padding:0 9px;border-radius:7px;border:1px solid #ff8f8f55;background:#2a1620;color:#fdd;font-size:12px;cursor:pointer">حذف</button>'+
    '<button id="sbkNext" style="height:24px;padding:0 8px;border-radius:7px;border:1px solid #ffffff22;background:#101a2c;color:#cfe;font-size:12px;cursor:pointer">▶</button>'+
    '<span id="sbkInfo" style="font-size:11px;color:#8fa0bd"></span>'+
   '</div>';
  panel.appendChild(P);
  P.querySelector("#sbkPlay").onclick=play;
  P.querySelector("#sbkAdd").onclick=addKey;
  P.querySelector("#sbkDel").onclick=delKey;
  P.querySelector("#sbkPrev").onclick=()=>jump(-1);
  P.querySelector("#sbkNext").onclick=()=>jump(1);
  P.querySelector("#sbkDur").onchange=e=>{K.dur=Math.max(1,Math.min(120,+e.target.value||8));syncScrub();paint()};
  P.querySelector("#sbkWorld").onchange=e=>{K.worldOn=e.target.checked;redraw()};
  P.querySelector("#sbkScrub").oninput=e=>{seekTo((+e.target.value)/K.fps)};
  P.querySelector("#sbkTarget").onchange=e=>{target=e.target.value;paint()};
  P.querySelector("#sbkRail").onclick=e=>{
   const r=e.currentTarget.getBoundingClientRect();
   seekTo(Math.max(0,Math.min(1,(e.clientX-r.left)/r.width))*K.dur);
  };
  setInterval(()=>{ if(document.getElementById("sbkBox"))paint() },120);
  paint();
 }
 function syncScrub(){
  const sc=document.getElementById("sbkScrub"); if(!sc)return;
  sc.max=String(K.dur*K.fps|0); sc.value=String(Math.round(localT()*K.fps));
 }
 function targets(){
  const out=[["cam","الكاميرا"]];
  const cl=(window.S?S.clips:[]).filter(c=>c.type!=="audio"&&c.start<K.start+K.dur&&c.start+c.dur>K.start);
  for(const c of cl)out.push([c.id,(c.name||c.type||"عنصر")+(K.objs[c.id]?" ●":"")]);
  return out;
 }
 function paint(){
  if(!P||!document.body.contains(P))return;
  const tEl=document.getElementById("sbkT"); if(!tEl)return;
  const lt=Math.max(0,localT());
  const s=Math.floor(lt), f=Math.round((lt-s)*K.fps);
  tEl.textContent=String(Math.floor(s/60)).padStart(2,"0")+":"+String(s%60).padStart(2,"0")+"."+String(f).padStart(2,"0");
  syncScrub();
  const sel=document.getElementById("sbkTarget");
  const ts=targets(); const want=ts.map(x=>x[0]).join("|");
  if(sel.dataset.k!==want){ sel.dataset.k=want; sel.innerHTML=ts.map(([v,n])=>'<option value="'+v+'">'+n+'</option>').join(""); }
  if([...sel.options].some(o=>o.value===target))sel.value=target; else {target=ts[0][0];sel.value=target;}
  const rail=document.getElementById("sbkRail");
  const list=(target==="cam"?K.cam:(K.objs[target]||[]));
  rail.innerHTML="";
  const bar=document.createElement("div");
  bar.style.cssText="position:absolute;top:0;bottom:0;left:0;width:"+(K.dur?Math.min(100,lt/K.dur*100):0)+"%;background:#6c8cff22;border-radius:6px";
  rail.appendChild(bar);
  for(const k of list){
   const d=document.createElement("div");
   const pct=K.dur?Math.min(100,Math.max(0,k.t/K.dur*100)):0;
   d.style.cssText="position:absolute;top:4px;left:calc("+pct+"% - 5px);width:10px;height:10px;background:#ffd479;transform:rotate(45deg);border-radius:2px;cursor:pointer";
   d.onclick=ev=>{ev.stopPropagation();seekTo(k.t)};
   rail.appendChild(d);
  }
  const ph=document.createElement("div");
  const ppct=K.dur?Math.min(100,Math.max(0,lt/K.dur*100)):0;
  ph.style.cssText="position:absolute;top:0;bottom:0;left:calc("+ppct+"% - 1px);width:2px;background:#9fe";
  rail.appendChild(ph);
  const info=document.getElementById("sbkInfo");
  if(info)info.textContent=list.length+" كي فريم"+(K.worldOn?" · عالم "+K.world+"×":"");
 }
 function setScene(start,dur){
  K.start=Math.max(0,start||0); K.dur=Math.max(1,Math.round(dur||8));
  const d=document.getElementById("sbkDur"); if(d)d.value=String(K.dur);
  syncScrub(); paint();
 }

 if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",()=>{wrap();});
 else wrap();
 setTimeout(wrap,1500);
 return {K,ui,play,stop,addKey,delKey,jump,seekTo,setScene,camAt,viewRect,paint,
  get target(){return target}, set target(v){target=v},
  exportState:()=>({start:K.start,dur:K.dur,fps:K.fps,world:K.world,worldOn:K.worldOn,cam:K.cam,objs:K.objs})};
})();
window.SBK=SBK;
