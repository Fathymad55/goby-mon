/* chanmap.js — توجيه قنوات المسار: مونو (جمع القناتين)، تبديل يمين/شمال، وعرض ستيريو.
   بيتبني كسلسلة Splitter → أربع مكاسب → Merger، فبيشتغل بنفس الشكل في المعاينة
   والتصدير. الإعداد بيتحفظ على المسار (tr.ch) فبيعيش مع المشروع. */
(function(){
 if(window.CHAN)return;
 const MODES={stereo:"ستيريو",mono:"مونو",swap:"تبديل L/R"};

 function cfg(tr){const c=tr&&tr.ch;if(!c)return null;
  const mode=(c.mode==="mono"||c.mode==="swap")?c.mode:"stereo";
  const width=Math.max(0,Math.min(2,c.width==null?1:+c.width));
  if(mode==="stereo"&&Math.abs(width-1)<1e-6)return null;
  return {mode:mode,width:width};
 }
 /* معاملات المصفوفة: L→L, R→L, L→R, R→R */
 function matrix(o){
  if(o.mode==="mono")return [.5,.5,.5,.5];
  if(o.mode==="swap")return [0,1,1,0];
  const w=o.width;return [(1+w)/2,(1-w)/2,(1-w)/2,(1+w)/2];
 }
 /* سلسلة جاهزة: input → splitter → مكاسب → merger → output (أو null لو مفيش توجيه) */
 function chain(ctx,tr){
  const o=cfg(tr);if(!o)return null;
  const [ll,rl,lr,rr]=matrix(o);
  const inp=ctx.createGain(),out=ctx.createGain();
  const sp=ctx.createChannelSplitter(2),mr=ctx.createChannelMerger(2);
  const g=[[ll,rl],[lr,rr]].map((row,side)=>row.map((v,src)=>{
   const n=ctx.createGain();n.gain.value=v;
   sp.connect(n,src);
   n.connect(mr,0,side);
   return n;
  }));
  inp.connect(sp);mr.connect(out);
  return {inp:inp,out:out,nodes:g};
 }
 function set(tr,opt){
  if(!tr)return {err:"مفيش مسار"};
  tr.ch=Object.assign({mode:"stereo",width:1},tr.ch||{},opt||{});
  try{S.dirty=true}catch(e){}
  try{audTrackApply&&audTrackApply(tr)}catch(e){}
  try{startAudio&&S.playing&&startAudio()}catch(e){}
  return {ok:true,ch:tr.ch};
 }
 function reset(tr){if(tr)delete tr.ch;try{S.dirty=true}catch(e){}return {ok:true}}
 function label(tr){const o=cfg(tr);if(!o)return "ستيريو";return o.mode==="mono"?"مونو":(o.mode==="swap"?"تبديل L/R":("عرض "+Math.round(o.width*100)+"%"))}

 /* محرر صغير للمسار */
 function editor(tr){
  const old=document.getElementById("chEd");if(old)old.remove();
  const box=document.createElement("div");box.id="chEd";
  box.style.cssText="position:fixed;inset-inline-start:12px;bottom:150px;z-index:70;width:min(320px,92vw);background:var(--p1,#16181d);border:1px solid var(--ln,#2a3140);border-radius:12px;padding:10px;direction:rtl;color:var(--tx,#e8eefc);font:600 12px CairoSB,sans-serif;box-shadow:0 12px 40px #000a";
  const cur=cfg(tr)||{mode:"stereo",width:1};
  box.innerHTML='<div style="display:flex;align-items:center;gap:6px;margin-bottom:8px"><b style="flex:1">توجيه القنوات — '+(tr.n||"مسار")+'</b><button data-x="1" class="ds-btn gh" style="padding:3px 8px">✕</button></div>'
   +'<div class="ds-seg" id="chSeg">'+["stereo","mono","swap"].map(m=>'<button type="button" data-m="'+m+'" class="'+(cur.mode===m?"on":"")+'">'+MODES[m]+'</button>').join("")+'</div>'
   +'<label style="display:block;margin:8px 0 2px">عرض الستيريو <b id="chWv">'+Math.round(cur.width*100)+'%</b></label>'
   +'<input id="chW" type="range" min="0" max="2" step="0.05" value="'+cur.width+'" style="width:100%">'
   +'<div class="ds-note" style="margin-top:6px">مونو = جمع القناتين في النص · تبديل = يمين مكان شمال · العرض ٠٪ = مونو، ٢٠٠٪ = ستيريو واسع.</div>';
  document.body.appendChild(box);
  const seg=box.querySelector("#chSeg"),wv=box.querySelector("#chWv"),w=box.querySelector("#chW");
  const push=()=>{
   const mode=(seg.querySelector("button.on")||{dataset:{m:"stereo"}}).dataset.m;
   set(tr,{mode:mode,width:+w.value});
   wv.textContent=Math.round(+w.value*100)+"%";
   seg.querySelectorAll("button").forEach(b=>b.classList.toggle("on",b.dataset.m===mode));
  };
  seg.querySelectorAll("button").forEach(b=>b.onclick=()=>{seg.querySelectorAll("button").forEach(x=>x.classList.remove("on"));b.classList.add("on");push()});
  w.oninput=()=>{wv.textContent=Math.round(+w.value*100)+"%";push()};
  box.querySelector('[data-x="1"]').onclick=()=>box.remove();
  return box;
 }

 window.CHAN={cfg,matrix,chain,set,reset,label,editor,MODES};
})();
