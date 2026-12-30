// ===== كشف المشاهد وتقسيم الفيديو (Auto-Cut) =====
// بياخد عيّنات فريمات من الفيديو (4 في الثانية)، بيبني بصمة ألوان صغيرة لكل
// عيّنة، ويقارن كل عيّنة باللي بعدها — الفرق الكبير = قطع مشهد.
// كود أصلي بتاعنا، من غير أي مكتبة خارجية.
(function(){
 if(window.SCENE)return;

 const GW=8,GH=6; // شبكة البصمة
 function sig(g,w,h){
  const s=new Array(GW*GH*3);
  const d=g.getImageData(0,0,w,h).data;
  for(let gy=0;gy<GH;gy++)for(let gx=0;gx<GW;gx++){
   let r=0,gg=0,b=0,n=0;
   const x0=Math.floor(gx*w/GW),x1=Math.floor((gx+1)*w/GW),y0=Math.floor(gy*h/GH),y1=Math.floor((gy+1)*h/GH);
   for(let y=y0;y<y1;y+=2)for(let x=x0;x<x1;x+=2){const i=(y*w+x)*4;r+=d[i];gg+=d[i+1];b+=d[i+2];n++}
   if(!n)n=1;
   const k=(gy*GW+gx)*3;s[k]=r/n;s[k+1]=gg/n;s[k+2]=b/n;
  }
  return s;
 }
 function diff(a,b){let s=0;for(let i=0;i<a.length;i++)s+=Math.abs(a[i]-b[i]);return s/a.length}

 function videoOf(c){
  const el=c.el;
  if(el&&el.tagName==="VIDEO")return el;
  if(c.src)return c.src;
  return null;
 }

 // بياخد قائمة أزمنة (بالثواني من بداية الملف) وبيرجّع بصمات
 async function sampleVideo(src,times){
  const v=document.createElement("video");
  v.muted=true;v.playsInline=true;v.preload="auto";v.crossOrigin="anonymous";
  v.src=(typeof src==="string")?src:src.currentSrc||src.src;
  await new Promise((res,rej)=>{v.onloadeddata=res;v.onerror=()=>rej(new Error("الفيديو مش بيتحمّل"));setTimeout(()=>rej(new Error("مهلة تحميل الفيديو")),15000)});
  const cv=document.createElement("canvas");cv.width=64;cv.height=36;
  const g=cv.getContext("2d",{willReadFrequently:true});
  const out=[];
  for(const t of times){
   await new Promise((res,rej)=>{
    let done=false;
    const ok=()=>{if(done)return;done=true;res()};
    v.onseeked=ok;
    try{v.currentTime=Math.max(0,Math.min((v.duration||1)-0.05,t))}catch(e){}
    setTimeout(ok,1200);
   });
   g.drawImage(v,0,0,64,36);
   out.push(sig(g,64,36));
  }
  try{v.removeAttribute("src");v.load()}catch(e){}
  return out;
 }

 // عيّنات من كانفس/صورة (لاختبار أو لعناصر مش فيديو)
 function sampleCanvas(el,times){
  const cv=document.createElement("canvas");cv.width=64;cv.height=36;
  const g=cv.getContext("2d",{willReadFrequently:true});
  return times.map(()=>{g.drawImage(el,0,0,64,36);return sig(g,64,36)});
 }

 // كشف القطع الحاد + الانتقال التدريجي (fade/dissolve):
 // الحاد = فرق خطوة واحدة فوق الحد. التدريجي = تغيّر كبير عبر نافذة زمنية
 // من غير أي خطوة كبيرة لوحدها (يعني تغيّر ناعم ومستمر).
 function findCuts(sigs,times,thr,minGap,opt){
  opt=opt||{};
  const n=sigs.length;if(n<2)return [];
  const d=new Array(n).fill(0);
  for(let i=1;i<n;i++)d[i]=diff(sigs[i-1],sigs[i]);
  const cand=[];
  for(let i=1;i<n;i++)if(d[i]>=thr)cand.push({t:(times[i-1]+times[i])/2,s:d[i]});
  if(opt.gradual!==false){
   const w=Math.max(2,Math.round((opt.winSec||1.2)/Math.max(.001,(times[1]-times[0])||.25)));
   for(let i=w;i<n-w;i++){
    const total=diff(sigs[i-w],sigs[i+w]);
    let localMax=0;for(let j=i-w+1;j<=i+w;j++)if(d[j]>localMax)localMax=d[j];
    if(total>=Math.max(18,thr*.7)&&localMax<thr){
     let bi=i,bv=d[i];for(let j=i-w+1;j<=i+w;j++)if(d[j]>bv){bv=d[j];bi=j}
     cand.push({t:times[bi],s:total});
    }
   }
  }
  cand.sort((a,b)=>a.t-b.t);
  const out=[];
  for(const c of cand){
   if(out.length&&c.t-out[out.length-1]<minGap)continue;
   out.push(c.t);
  }
  return out;
 }

 function splitAt(c,times){
  // times: أزمنة مطلقة على التايم لاين
  const ts=times.slice().sort((a,b)=>a-b).filter(t=>t>c.start+0.05&&t<c.start+c.dur-0.05);
  if(!ts.length)return [];
  snap();
  const inOff=c.p.in||0;
  const bounds=[c.start].concat(ts,[c.start+c.dur]);
  const out=[];
  for(let i=0;i<bounds.length-1;i++){
   const s=bounds[i],e=bounds[i+1];
   if(e-s<0.05)continue;
   const n=Object.assign({},c,{id:S.uid++,start:s,dur:e-s,p:Object.assign({},c.p,{in:inOff+(s-c.start)})});
   out.push(n);
  }
  S.clips=S.clips.filter(x=>x!==c).concat(out);
  S.sel=out[0]?out[0].id:null;
  buildTL();insp();req();
  return out;
 }

 async function analyze(c,opt){
  opt=opt||{};
  const sens=Math.max(0,Math.min(100,opt.sens===undefined?50:opt.sens));
  const thr=18+(100-sens)*0.72;      // 18 (حساس جدًا) → 90 (حساس قليل)
  const fps=Math.max(1,Math.min(8,opt.fps||4));
  const dur=c.dur||1,inOff=c.p.in||0;
  const n=Math.max(2,Math.min(240,Math.round(dur*fps)));
  const times=[];for(let i=0;i<n;i++)times.push(inOff+dur*i/Math.max(1,n-1));
  const src=videoOf(c);
  if(!src)throw new Error("العنصر مش فيديو");
  const sigs=await sampleVideo(src,times);
  const cutsFile=findCuts(sigs,times,thr,opt.minGap===undefined?0.5:opt.minGap,{gradual:opt.gradual,winSec:opt.winSec});
  const cutsTL=cutsFile.map(t=>c.start+(t-inOff));
  return {thr,cuts:cutsTL,samples:n,diffs:sigs.map((s,i)=>i?Math.round(diff(sigs[i-1],s)):0)};
 }

 async function run(c,opt){
  const r=await analyze(c,opt);
  if(!r.cuts.length)return Object.assign({},r,{clips:[]});
  const clips=splitAt(c,r.cuts);
  return Object.assign(r,{clips:clips.map(x=>({start:+x.start.toFixed(2),dur:+x.dur.toFixed(2),in:+(x.p.in||0).toFixed(2)}))});
 }

 let lastMsg="";
 (window.INSP_AFTER=window.INSP_AFTER||[]).push(function(){
  const el=document.getElementById("insp");if(!el||el.querySelector("#scBox"))return;
  const c=sel();
  if(!c||c.type!=="media")return;
  const isVid=(c.el&&c.el.tagName==="VIDEO")||c.src;
  el.insertAdjacentHTML("beforeend",'<h3 style="margin-top:14px">'+IG('scissors',14)+' كشف المشاهد</h3><div class="ds-note">بيحلّل الفيديو ويقسّمه عند كل تغيير مشهد. '+(isVid?'':'العنصر ده مش فيديو — الأداة محتاجة فيديو.')+'</div><label>الحساسية</label><input type="range" id="scSens" min="0" max="100" step="5" value="50"><div class="row" style="margin-top:6px"><button id="scGo" '+(isVid?'':'disabled')+'>تحليل وتقسيم</button></div><div id="scOut" class="ds-note" style="margin-top:6px">${lastMsg}</div>');
  const go=document.getElementById("scGo");
  const say=t=>{lastMsg=t;const n=document.getElementById("scOut");if(n)n.textContent=t};
  if(go)go.onclick=async()=>{
   say("بيحلّل…");
   try{
    const r=await run(c,{sens:+document.getElementById("scSens").value});
    say(r.cuts.length?("لقى "+r.cuts.length+" قطع — اتقسم لـ "+r.clips.length+" مقطع ("+r.samples+" عيّنة، حد الفرق "+Math.round(r.thr)+")"):("مفيش قطع فوق الحساسية دي ("+r.samples+" عيّنة) — جرّب حساسية أعلى"));
   }catch(e){say("فشل: "+e.message)}
  };
 });

 window.SCENE={analyze,run,splitAt,findCuts,sampleCanvas,sampleVideo,diff};
})();
