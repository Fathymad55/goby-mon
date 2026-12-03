/* ==========================================================
   audio-panel.js — مسار الصوت الحقيقي: باص رئيسي + باص لكل مسار،
   عدّادات L/R مع peak hold، وميكسر بفيدر وكتم وسولو.
   كل عدّاد بيقرأ من AnalyserNode حقيقي — مفيش عدّاد بيعرض وهم.
   ========================================================== */
const AUDP={bus:null,anL:null,anR:null,trk:new Map(),peak:{l:0,r:0,hl:0,hr:0},raf:0,el:null,on:false};

function audBus(){
 const a=ac();
 if(AUDP.bus)return AUDP.bus;
 const m=a.createGain();m.gain.value=1;
 const sp=a.createChannelSplitter(2);
 const l=a.createAnalyser(),r=a.createAnalyser();
 l.fftSize=1024;r.fftSize=1024;l.smoothingTimeConstant=.55;r.smoothingTimeConstant=.55;
 m.connect(sp);sp.connect(l,0);sp.connect(r,1);m.connect(a.destination);
 AUDP.bus=m;AUDP.anL=l;AUDP.anR=r;
 return m;
}
function audTrack(id){
 const a=ac();const key=String(id);
 if(AUDP.trk.has(key))return AUDP.trk.get(key);
 const tr=S.tracks.find(t=>String(t.id)===key)||{};
 const g=a.createGain();
 const an=a.createAnalyser();an.fftSize=512;an.smoothingTimeConstant=.5;
 g.gain.value=(tr.vol==null?1:tr.vol)*(tr.mute?0:1);
 g.connect(an);an.connect(audBus());
 const o={g,an,tr};AUDP.trk.set(key,o);return o;
}
function audTrackApply(tr){
 const o=AUDP.trk.get(String(tr.id));if(!o)return;
 const solo=S.tracks.some(t=>t.solo);
 const on=solo?!!tr.solo:!tr.mute;
 o.g.gain.value=(tr.vol==null?1:tr.vol)*(on?1:0);
}
function audLevel(an){
 if(!an)return {rms:0,peak:0};
 const d=new Float32Array(an.fftSize);an.getFloatTimeDomainData(d);
 let s=0,pk=0;for(let i=0;i<d.length;i++){const v=d[i];s+=v*v;const av=v<0?-v:v;if(av>pk)pk=av}
 return {rms:Math.sqrt(s/d.length),peak:pk};
}
const AUDP_DB=v=>v>0?20*Math.log10(v):-90;
function audDraw(cv,l,r,hl,hr){
 if(!cv)return;const g=cv.getContext("2d"),W=cv.width,H=cv.height;
 g.clearRect(0,0,W,H);
 const col=v=>v>0.89?"#ff5d8f":v>0.6?"#ffd166":"#3fd9b4";
 const bar=(x,val,hold)=>{
  const h=Math.max(0,Math.min(1,(AUDP_DB(val)+60)/60));
  g.fillStyle="#0f1013";g.fillRect(x,0,W/2-2,H);
  g.fillStyle=col(val);g.fillRect(x,H*(1-h),W/2-2,H*h);
  if(hold>0.001){const y=H*(1-Math.max(0,Math.min(1,(AUDP_DB(hold)+60)/60)));g.fillStyle="#fff";g.fillRect(x,y,W/2-2,1.5)}
 };
 bar(0,l,hl);bar(W/2,r,hr);
}
function audTick(){
 if(!AUDP.on)return;
 const a=audLevel(AUDP.anL),b=audLevel(AUDP.anR);
 const decay=0.94;
 AUDP.peak.l=Math.max(a.peak,AUDP.peak.l*decay);AUDP.peak.r=Math.max(b.peak,AUDP.peak.r*decay);
 AUDP.peak.hl=Math.max(a.peak,AUDP.peak.hl-0.004);AUDP.peak.hr=Math.max(b.peak,AUDP.peak.hr-0.004);
 const m=document.getElementById("audMeter");if(m)audDraw(m,AUDP.peak.l,AUDP.peak.r,AUDP.peak.hl,AUDP.peak.hr);
 const lv=document.getElementById("audLv");
 if(lv)lv.textContent=(AUDP_DB(Math.max(AUDP.peak.l,AUDP.peak.r))).toFixed(1)+" dB";

}
function audStartMeter(){if(AUDP.on)return;AUDP.on=true;audBus();AUDP.raf=setInterval(audTick,33)}
function audStopMeter(){AUDP.on=false;if(AUDP.raf)clearInterval(AUDP.raf);AUDP.raf=0}

/* ---------- الميكسر ---------- */
function audMixerBuild(){
 const el=document.getElementById("audMix");
 if(!el)return;
 const tracks=S.tracks.filter(t=>t.k==="audio"||S.clips.some(c=>c.track===t.id&&(c.type==="audio"||(c.type==="media"&&c.abuf))));
 if(!tracks.length){el.innerHTML='<p class="ds-note">مفيش مسارات صوت لسه. ضيف مسار صوت أو كليب فيه صوت.</p>';return}
 el.innerHTML=tracks.map(tr=>{
  const vol=Math.round((tr.vol==null?1:tr.vol)*100);
  return `<div class="audrow" data-id="${tr.id}">
   <div class="audnm">${tr.n||"صوت"}<span>${vol}%</span></div>
   <div class="audmid"><input type="range" class="audf" min="0" max="150" value="${vol}" data-id="${tr.id}">
     <div class="audbtn"><button data-m="${tr.id}" class="${tr.mute?"on":""}" title="كتم">M</button><button data-s="${tr.id}" class="${tr.solo?"on":""}" title="سولو">S</button></div></div>
   <canvas class="audm" width="26" height="54" data-an="${tr.id}"></canvas>
  </div>`}).join("");
 el.querySelectorAll(".audf").forEach(r=>r.oninput=()=>{
  const tr=S.tracks.find(t=>String(t.id)===r.dataset.id);if(!tr)return;
  tr.vol=(+r.value)/100;audTrackApply(tr);S.dirty=true;
  const s=r.parentElement.parentElement.querySelector(".audnm span");if(s)s.textContent=r.value+"%"});
 el.querySelectorAll("[data-m]").forEach(b=>b.onclick=()=>{
  const tr=S.tracks.find(t=>String(t.id)===b.dataset.m);if(!tr)return;tr.mute=!tr.mute;b.classList.toggle("on",!!tr.mute);audTrackApply(tr);S.dirty=true});
 el.querySelectorAll("[data-s]").forEach(b=>b.onclick=()=>{
  const tr=S.tracks.find(t=>String(t.id)===b.dataset.s);if(!tr)return;tr.solo=!tr.solo;b.classList.toggle("on",!!tr.solo);
  S.tracks.forEach(audTrackApply);S.dirty=true});

}
function audMixTick(){
 if(!AUDP.on)return;
 document.querySelectorAll("#audMix canvas[data-an]").forEach(cv=>{
  const o=AUDP.trk.get(String(cv.dataset.an));
  if(!o){const g=cv.getContext("2d");g.clearRect(0,0,cv.width,cv.height);return}
  const v=audLevel(o.an);
  audDraw(cv,v.peak,v.peak,v.peak,v.peak);
 });

}

function audOpen(){
 let el=document.getElementById("audMix");
 if(el&&el.style.display!=="none"){el.style.display="none";return}
 if(!el){
  el=document.createElement("div");el.id="audMix";
  el.style.cssText="position:fixed;z-index:60;inset-inline-start:12px;bottom:96px;width:min(340px,92vw);max-height:60vh;overflow:auto;padding:10px;background:var(--p1);border:1px solid var(--ln);border-radius:10px;direction:rtl;font-size:12px;color:var(--tx)";
  document.body.appendChild(el);
  const st=document.createElement("style");st.textContent=`
  #audMix .audrow{display:flex;align-items:center;gap:8px;padding:7px 0;border-bottom:1px solid var(--ln)}
  #audMix .audnm{flex:0 0 88px;font-size:11.5px;display:flex;flex-direction:column;gap:2px}
  #audMix .audnm span{color:var(--mu);font-size:10px}
  #audMix .audmid{flex:1;display:flex;flex-direction:column;gap:5px}
  #audMix .audf{width:100%}
  #audMix .audbtn{display:flex;gap:5px}
  #audMix .audbtn button{flex:0 0 28px;padding:2px 0;font-size:10.5px;font-weight:800}
  #audMix .audbtn button.on{background:var(--ac)!important;border-color:var(--ac)!important;color:#12121a!important}
  #audMix .audm{border:1px solid var(--ln);border-radius:4px;background:#0f1013}
  `;document.head.appendChild(st);
 }
 el.style.display="";audMixerBuild();
 if(!AUDP.mixRaf)AUDP.mixRaf=setInterval(audMixTick,60);
 if(!AUDP.on){audStartMeter()}
}

/* عدّاد رئيسي في شريط النقل */
function audMeterMount(){
 const ctl=document.getElementById("ctl")||document.getElementById("tlbar");
 if(!ctl||document.getElementById("audMeter"))return;
 const box=document.createElement("div");
 box.style.cssText="display:flex;align-items:center;gap:6px;flex:none";
 box.innerHTML=`<canvas id="audMeter" width="18" height="34" title="مستوى الصوت L/R"></canvas><span id="audLv" style="font-size:10.5px;color:var(--mu);min-width:52px;direction:ltr;text-align:center">-90 dB</span>`;
 ctl.appendChild(box);
}
try{
 addEventListener("load",()=>{try{audMeterMount()}catch(e){}});
 setTimeout(()=>{try{audMeterMount()}catch(e){}},1200);
}catch(e){}
