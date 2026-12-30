/* amask.js — أقنعة شفافية للكليب (مستطيل/دائرة/بيضاوي/مستطيل مدوّر) + ريشة + عكس
   + كيفريمات للقناع + تتبع تلقائي (مطابقة قالب SAD، بدون مكتبات). تتطبق في المعاينة والتصدير. */
(function(){
 const SH=[["rect","مستطيل"],["round","مستطيل مدوّر"],["ellipse","بيضاوي / دائرة"]];
 const TMP=document.createElement("canvas");
 function def(){return{on:true,shape:"ellipse",x:.5,y:.5,w:.4,h:.4,rot:0,feather:.02,inv:false,kf:[]}}
 function at(am,lt){const o={x:am.x,y:am.y,w:am.w,h:am.h,rot:am.rot},k=am.kf;
  if(!k||!k.length)return o;
  const f=k.slice().sort((a,b)=>a[0]-b[0]);
  const pick=r=>({x:r[1],y:r[2],w:r[3],h:r[4],rot:r[5]});
  if(lt<=f[0][0])return pick(f[0]);if(lt>=f[f.length-1][0])return pick(f[f.length-1]);
  for(let i=0;i<f.length-1;i++){const a=f[i],b=f[i+1];if(lt>=a[0]&&lt<=b[0]){const u=(lt-a[0])/Math.max(1e-6,b[0]-a[0]);
    const s=u*u*(3-2*u),L=j=>a[j]+(b[j]-a[j])*s;return{x:L(1),y:L(2),w:L(3),h:L(4),rot:L(5)}}}
  return o}
 function path(g,am,m,w,h){const cx=m.x*w,cy=m.y*h,mw=m.w*w,mh=m.h*h;
  g.save();g.translate(cx,cy);g.rotate((m.rot||0)*Math.PI/180);g.beginPath();
  if(am.shape==="ellipse")g.ellipse(0,0,Math.max(1,mw/2),Math.max(1,mh/2),0,0,Math.PI*2);
  else{const r=am.shape==="round"?Math.min(mw,mh)*.2:0,x=-mw/2,y=-mh/2;
   g.moveTo(x+r,y);g.arcTo(x+mw,y,x+mw,y+mh,r);g.arcTo(x+mw,y+mh,x,y+mh,r);g.arcTo(x,y+mh,x,y,r);g.arcTo(x,y,x+mw,y,r);g.closePath()}
  g.restore()}
 function wrap(){
  if(typeof drawClipMB!=="function"||drawClipMB.__am)return;
  const orig=drawClipMB;
  drawClipMB=function(ctx,c,t,w,h){
   const am=c.am;if(!am||!am.on||am.shape==="none")return orig(ctx,c,t,w,h);
   const cv=ctx.canvas;if(TMP.width!==cv.width||TMP.height!==cv.height){TMP.width=cv.width;TMP.height=cv.height}
   const g=TMP.getContext("2d");g.setTransform(1,0,0,1,0,0);g.globalCompositeOperation="source-over";g.globalAlpha=1;g.filter="none";g.clearRect(0,0,TMP.width,TMP.height);
   let M;try{M=ctx.getTransform()}catch(e){M=new DOMMatrix([1,0,0,1,0,0])}
   g.setTransform(M);orig(g,c,t,w,h);
   const m=at(am,t-c.start),sc=Math.hypot(M.a,M.b)||1,fe=Math.max(0,am.feather||0)*Math.min(w,h)*sc;
   g.save();g.setTransform(M);g.globalCompositeOperation=am.inv?"destination-out":"destination-in";
   if(fe>.3)g.filter="blur("+fe.toFixed(2)+"px)";
   g.fillStyle="#000";path(g,am,m,w,h);g.fill();g.restore();
   ctx.save();ctx.setTransform(1,0,0,1,0,0);ctx.drawImage(TMP,0,0);ctx.restore()};
  drawClipMB.__am=1;window.drawClipMB=drawClipMB}
 // ---- تتبع ----
 const TW=200;
 async function frameAt(c,t,cv){
  const v=c.type==="media"&&c.el&&c.el.tagName==="VIDEO"?c.el:null;
  if(v){const sp=c.p.speed||1;let want=c.p.rev?(c.p.in||0)+Math.max(0,c.dur-(t-c.start))*sp:(t-c.start)*sp+(c.p.in||0);
   want=Math.min(want,Math.max(0,(v.duration||1e9)-.05));if(Math.abs(v.currentTime-want)>.001)await new Promise(r=>{let d=false;const f=()=>{if(!d){d=true;v.removeEventListener("seeked",f);r()}};v.addEventListener("seeked",f);v.currentTime=want;setTimeout(f,1500)})}
  const g=cv.getContext("2d");g.setTransform(1,0,0,1,0,0);g.fillStyle="#808080";g.fillRect(0,0,cv.width,cv.height);
  g.setTransform(cv.width/S.w,0,0,cv.width/S.w,0,0);
  const sv=window.CS;try{window.CS=cv.width/S.w}catch(e){}
  drawClip(g,c,t,S.w,S.h);
  g.setTransform(1,0,0,1,0,0);
  const d=g.getImageData(0,0,cv.width,cv.height).data,o=new Float32Array(cv.width*cv.height);
  for(let i=0;i<o.length;i++)o[i]=d[i*4]*.3+d[i*4+1]*.59+d[i*4+2]*.11;return o}
 function patch(f,W,x0,y0,pw,ph){const o=new Float32Array(pw*ph);for(let y=0;y<ph;y++)for(let x=0;x<pw;x++)o[y*pw+x]=f[(y0+y)*W+x0+x];return o}
 function match(f,W,H,T,pw,ph,cx,cy,R){let best=1e18,bx=cx,by=cy;
  for(let dy=-R;dy<=R;dy++)for(let dx=-R;dx<=R;dx++){const x0=cx+dx,y0=cy+dy;if(x0<0||y0<0||x0+pw>W||y0+ph>H)continue;
   let s=0;for(let y=0;y<ph;y+=2){const r=(y0+y)*W+x0,q=y*pw;for(let x=0;x<pw;x+=2){const e=f[r+x]-T[q+x];s+=e<0?-e:e}if(s>=best)break}
   if(s<best){best=s;bx=x0;by=y0}}
  return{x:bx,y:by,cost:best/(pw*ph/4)}}
 async function track(c,onp){
  const am=c.am;if(!am||!am.on)throw new Error("فعّل قناع الأول");
  const H=Math.round(TW*S.h/S.w),cv=document.createElement("canvas");cv.width=TW;cv.height=H;
  const lt0=Math.max(0,Math.min(c.dur,S.t-c.start)),step=.05,pts=[];
  const m0=at(am,lt0);let pw=Math.max(8,Math.round(m0.w*TW)),ph=Math.max(8,Math.round(m0.h*H));
  pw=Math.min(pw,TW-4);ph=Math.min(ph,H-4);
  let cx=Math.round(m0.x*TW-pw/2),cy=Math.round(m0.y*H-ph/2);cx=Math.max(0,Math.min(TW-pw,cx));cy=Math.max(0,Math.min(H-ph,cy));
  let f=await frameAt(c,c.start+lt0,cv),T=patch(f,TW,cx,cy,pw,ph);
  const out=[[lt0,m0.x,m0.y,m0.w,m0.h,m0.rot,0]];let lost=0,worst=0;
  const T0=Float32Array.from(T),n=Math.floor((c.dur-lt0)/step),CAP=Math.max(4,Math.round(TW*.025)),costs=[],spans=[];
  let curLost=false,ls=0,hold=0;
  for(let i=1;i<=n;i++){const lt=lt0+i*step;
   f=await frameAt(c,c.start+lt,cv);
   const med=costs.length?costs.slice(-8).sort((a,b)=>a-b)[Math.floor(Math.min(costs.length,8)/2)]:0;
   const thr=Math.max(14,med*2.2+4);
   let r=match(f,TW,H,T,pw,ph,cx,cy,CAP);
   // حد أقصى للإزاحة: لو القفزة أكبر من CAP نعتبرها غير موثوقة
   const jump=Math.hypot(r.x-cx,r.y-cy);
   let bad=r.cost>thr||jump>CAP*1.05||(Math.abs(r.x-cx)>=CAP&&Math.abs(r.y-cy)>=CAP);
   if(bad||curLost){
    // إعادة اكتشاف: بحث واسع بالقالب الأصلي
    const rr=match(f,TW,H,T0,pw,ph,cx,cy,Math.round(TW*.5));
    const rr2=match(f,TW,H,T,pw,ph,cx,cy,Math.round(TW*.25));
    const q=rr.cost<=rr2.cost?rr:rr2;
    if(q.cost<=Math.max(18,thr*.9)&&Math.hypot(q.x-cx,q.y-cy)<=TW*.5&&(!curLost||true)&&q.cost<(curLost?16:thr)){
     if(curLost){spans.push([+ls.toFixed(2),+lt.toFixed(2)]);curLost=false}
     r=q;bad=false}
   }
   worst=Math.max(worst,r.cost);
   if(bad){lost++;if(!curLost){curLost=true;ls=lt}
    out.push([lt,(cx+pw/2)/TW,(cy+ph/2)/H,m0.w,m0.h,m0.rot,1])}
   else{
    costs.push(r.cost);cx=r.x;cy=r.y;
    out.push([lt,(cx+pw/2)/TW,(cy+ph/2)/H,m0.w,m0.h,m0.rot,0]);
    const nt=patch(f,TW,cx,cy,pw,ph);for(let k=0;k<T.length;k++)T[k]=T[k]*.85+nt[k]*.15}
   if(onp&&i%5===0){onp(i,n);await new Promise(r=>setTimeout(r,0))}}
  if(curLost)spans.push([+ls.toFixed(2),+(lt0+n*step).toFixed(2)]);
  return{kf:out,lost,worst,spans}}
 // ---- واجهة ----
 function ui(){
  if(typeof insp!=="function"||insp.__am)return;(window.INSP_AFTER=window.INSP_AFTER||[]).push(function(){const c=sel();if(!c||c.type==="audio"||c.type==="fx"||(S.msel||[]).length>1)return;
   const el=$("#insp");if(!el)return;const am=c.am,on=!!(am&&am.on);
   const lt=Math.max(0,Math.min(c.dur,S.t-c.start)),m=on?at(am,lt):null;
   const sl=(k,lab,mn,mx,st,v)=>`<label class="ds-lab">${lab} <b class="ds-slv" id="amv_${k}">${(+v).toFixed(2)}</b></label><input type="range" data-am="${k}" min="${mn}" max="${mx}" step="${st}" value="${v}">`;
   const body=`<div class="ds-acts"><button class="ds-btn" id="amOn">${on?"إلغاء القناع":"إضافة قناع"}</button></div>`+(on?
    `<label class="ds-lab">الشكل</label><select class="ds-in" id="amShape">${SH.map(s=>`<option value="${s[0]}" ${am.shape===s[0]?"selected":""}>${s[1]}</option>`).join("")}</select>`+
    sl("x","أفقي",-.5,1.5,.01,m.x)+sl("y","رأسي",-.5,1.5,.01,m.y)+sl("w","العرض",.02,2,.01,m.w)+sl("h","الارتفاع",.02,2,.01,m.h)+sl("rot","دوران°",-180,180,1,m.rot)+sl("feather","ريشة الحافة",0,.3,.005,am.feather)+
    `<label class="ds-lab"><input type="checkbox" id="amInv" ${am.inv?"checked":""}> عكس القناع</label>
     <div class="ds-acts"><button class="ds-btn" id="amKf">كي فريم للقناع (${(am.kf||[]).length})</button><button class="ds-btn" id="amKc">مسح الكيفريمات</button></div>
     <div class="ds-acts"><button class="ds-btn" id="amTr">تتبع تلقائي من المؤشر للنهاية</button></div>
     ${am.lostSpans&&am.lostSpans.length?`<p class="ds-note" style="color:#ff6b6b">⚠ التتبع فقد الهدف في: ${am.lostSpans.map(x=>x[0]+"–"+x[1]+"ث").join("، ")} — القناع هناك واقف في آخر مكان موثوق.</p>`:(am.tracked?`<p class="ds-note" style="color:#6bd48a">التتبع ثابت طول المدة.</p>`:"")}
     <p class="ds-note" id="amSt">التتبع بيتابع الحركة (إزاحة) بس، ولو الجسم بيدور أو بيكبر أو بيتغطى صحّح بكيفريم يدوي.</p>`:"");
   el.insertAdjacentHTML("beforeend",DS.card({title:"قناع الشفافية",body}));
   const rd=()=>{insp();req()};
   $("#amOn").onclick=()=>{snap();if(on)c.am=null;else c.am=def();rd()};
   if(!on)return;
   $("#amShape").onchange=e=>{snap();am.shape=e.target.value;req()};
   el.querySelectorAll("[data-am]").forEach(i=>i.oninput=()=>{const k=i.dataset.am,v=+i.value;$("#amv_"+k).textContent=v.toFixed(2);
    if(k==="feather"){am.feather=v}else if(am.kf&&am.kf.length){const idx={x:1,y:2,w:3,h:4,rot:5}[k];let r=am.kf.find(a=>Math.abs(a[0]-lt)<.04);
      if(!r){const q=at(am,lt);r=[lt,q.x,q.y,q.w,q.h,q.rot];am.kf.push(r)}r[idx]=v}else am[k]=v;req()});
   el.querySelectorAll("[data-am]").forEach(i=>i.onchange=()=>snap());
   $("#amInv").onchange=e=>{snap();am.inv=e.target.checked;req()};
   $("#amKf").onclick=()=>{snap();const q=at(am,lt);am.kf=(am.kf||[]).filter(a=>Math.abs(a[0]-lt)>=.04);am.kf.push([lt,q.x,q.y,q.w,q.h,q.rot]);toast("اتضاف كي فريم للقناع");rd()};
   $("#amKc").onclick=()=>{snap();am.kf=[];rd()};
   $("#amTr").onclick=async()=>{const b=$("#amTr"),st=$("#amSt");b.disabled=true;try{
     const r=await track(c,(i,n)=>{st.textContent="تتبع… "+i+" / "+n});snap();
     am.kf=(am.kf||[]).filter(a=>a[0]<lt-.04).concat(r.kf);am.lostSpans=r.spans;am.tracked=true;
     toast(r.lost?"⚠ التتبع فقد الهدف في "+r.lost+" إطار ("+r.spans.map(x=>x[0]+"–"+x[1]+"ث").join("، ")+") — صحّح بكيفريم يدوي":"التتبع خلص: "+r.kf.length+" كي فريم");}catch(e){toast("التتبع فشل: "+e.message)}
     rd()}});
  insp.__am=1;window.insp=insp}
 window.AMASK={at,track,def,wrap,ui};
 try{wrap();ui();addEventListener("load",()=>{try{MODS.register("amask",{label:"أقنعة الشفافية"})}catch(e){console.error("amask reg",e)}})}catch(e){console.error("amask",e)}
})();
