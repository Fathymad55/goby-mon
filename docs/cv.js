(()=>{const w=`
let ready=false,pending=null;
function post(o){self.postMessage(o)}
self.onmessage=function(e){
 const m=e.data||{};
 if(m.cmd==="init"){
  try{importScripts(m.url)}catch(err){post({id:m.id,err:"import: "+String(err&&err.message||err)});return}
  const go=()=>{ready=true;post({id:m.id,ok:true,ver:(self.cv.getBuildInformation?String(self.cv.getBuildInformation()).split("\\n")[1]||"":"")})};
  if(self.cv&&self.cv.Mat)go();else{self.cv=self.cv||{};self.cv.onRuntimeInitialized=go}
  return;
 }
 if(m.cmd==="enhance"){
  if(!ready){post({id:m.id,err:"not ready"});return}
  try{
   const t0=Date.now();
   const {w,h,data,amount,denoise}=m;
   const src=new self.cv.Mat(h,w,self.cv.CV_8UC4);
   src.data.set(data);
   let cur=src;
   if(denoise>0){const k=denoise>50?5:3;const d=new self.cv.Mat();self.cv.medianBlur(cur,d,k);if(cur!==src)cur.delete();cur=d}
   const blur=new self.cv.Mat();
   self.cv.GaussianBlur(cur,blur,new self.cv.Size(0,0),1.2,1.2);
   const out=new self.cv.Mat();
   const a=Math.max(0,Math.min(2,amount/50));
   self.cv.addWeighted(cur,1+a,blur,-a,0,out);
   const res=new Uint8ClampedArray(out.data);
   post({id:m.id,ok:true,data:res,w:out.cols,h:out.rows,ms:Date.now()-t0});
   src.delete();blur.delete();out.delete();if(cur!==src)cur.delete();
  }catch(err){post({id:m.id,err:String(err&&err.message||err)})}
  return;
 }
 if(m.cmd==="close"){try{self.close()}catch(e){}}
};
`;let u=null,d=null,M=0,l={};function f(){return d||(d=new Promise((e,t)=>{try{const c=URL.createObjectURL(new Blob([w],{type:"text/javascript"})),n=new Worker(c);n.onmessage=o=>{const a=o.data||{},s=l[a.id];s&&(delete l[a.id],a.err?s.rej(new Error(a.err)):s.res(a))},n.onerror=o=>{const a=new Error("worker: "+(o.message||"error"));for(const s in l)l[s].rej(a);l={},d=null},u=n;const r=++M;l[r]={res:()=>e(n),rej:t},n.postMessage({cmd:"init",id:r,url:(window.CV_BASE||"https://goby-app.pages.dev/cv/")+"opencv.js"})}catch(c){t(new Error("\u062A\u0639\u0630\u0631 \u062A\u0634\u063A\u064A\u0644 OpenCV: "+c.message))}}),d.catch(()=>{d=null}),d)}function g(e){return f().then(t=>new Promise((c,n)=>{const r=++M;l[r]={res:c,rej:n},t.postMessage(Object.assign({id:r},e))}))}function h(){try{u&&(u.postMessage({cmd:"close"}),u.terminate())}catch{}u=null,d=null,l={}}async function D(e,t,c){await f();const n=e.naturalWidth||e.videoWidth||e.width,r=e.naturalHeight||e.videoHeight||e.height,o=1600,a=Math.min(1,o/Math.max(n,r)),s=Math.max(2,Math.round(n*a)),m=Math.max(2,Math.round(r*a)),p=document.createElement("canvas");p.width=s,p.height=m;const C=p.getContext("2d",{willReadFrequently:!0});C.drawImage(e,0,0,s,m);const S=C.getImageData(0,0,s,m),i=await g({cmd:"enhance",w:s,h:m,data:S.data,amount:t,denoise:c});if(i.err)throw new Error(i.err);const v=document.createElement("canvas");return v.width=i.w,v.height=i.h,v.getContext("2d").putImageData(new ImageData(i.data,i.w,i.h),0,0),{canvas:v,ms:i.ms}}async function k(e,t){if(!e||e.type!=="media"||!e.el)return null;try{typeof MODS<"u"&&MODS.wake("cv")}catch{}if(e.el.tagName!=="IMG")throw new Error("\u0627\u0644\u0635\u0648\u0631 \u0628\u0633 \u062F\u0644\u0648\u0642\u062A\u064A");const c=e.p.cvAmt==null?50:+e.p.cvAmt,n=e.p.cvDen==null?50:+e.p.cvDen,r=await D(e.el,c,n);return e._cvOrig||(e._cvOrig=e.el),e.el=r.canvas,t||toast("\u0627\u062A\u062D\u0633\u0651\u0646\u062A \u0627\u0644\u0635\u0648\u0631\u0629 ("+r.ms+"ms)"),req(),r}function y(e){!e||!e._cvOrig||(e.el=e._cvOrig,delete e._cvOrig,req())}function b(e){const t=!!e._cvOrig,c=e.el&&e.el.tagName==="IMG",n=e.p.cvAmt==null?50:+e.p.cvAmt,r=e.p.cvDen==null?50:+e.p.cvDen;return DS.card({ic:IG("sliders",14),title:"\u062A\u062D\u0633\u064A\u0646 \u0627\u0644\u0635\u0648\u0631\u0629",badge:"OpenCV 4.10",sub:c?"\u0625\u0632\u0627\u0644\u0629 \u0636\u0648\u0636\u0627\u0621 + \u062A\u0648\u0636\u064A\u062D \u0627\u0644\u062D\u0648\u0627\u0641 (unsharp mask) \u2014 \u0628\u064A\u0634\u062A\u063A\u0644 \u0641\u064A Worker \u0645\u0646\u0641\u0635\u0644.":"\u0627\u0644\u0635\u0648\u0631 \u0628\u0633 \u062F\u0644\u0648\u0642\u062A\u064A.",body:`<label class="ds-lab">\u0642\u0648\u0629 \u0627\u0644\u062A\u0648\u0636\u064A\u062D <span id="cvAmtV">${n}</span></label>
   <input id="cvAmt" class="ds-in" type="range" min="0" max="100" value="${n}">
   <label class="ds-lab">\u0625\u0632\u0627\u0644\u0629 \u0627\u0644\u0636\u0648\u0636\u0627\u0621 <span id="cvDenV">${r}</span></label>
   <input id="cvDen" class="ds-in" type="range" min="0" max="100" value="${r}">
   <div class="ds-acts"><button class="ds-btn pri" id="cvGo"${c?"":" disabled"}>${t?"\u0625\u0639\u0627\u062F\u0629 \u0627\u0644\u062D\u0633\u0627\u0628":"\u062D\u0633\u0651\u0646 \u0627\u0644\u0635\u0648\u0631\u0629"}</button><button class="ds-btn gh" id="cvBack"${t?"":" disabled"}>\u0625\u0631\u062C\u0627\u0639</button></div>
   <p class="ds-note" id="cvMsg">${t?"\u0645\u062A\u0637\u0628\u0642\u0629":"\u0645\u0634 \u0645\u062A\u0637\u0628\u0642\u0629"} \xB7 \u0627\u0644\u0645\u062D\u0631\u0643 \u0628\u064A\u062A\u062D\u0645\u0651\u0644 \u0623\u0648\u0644 \u0645\u0631\u0629 \u0628\u0633 (~10 \u0645\u064A\u062C\u0627) \xB7 Apache-2.0</p>`})}const x=insp;insp=function(){x();const e=sel();if(!e||e.type!=="media"||!e.el)return;const t=document.getElementById("insp");if(!t||document.getElementById("cvGo"))return;const c=document.createElement("div");c.innerHTML=b(e),t.appendChild(c.firstChild);const n=t.querySelector("#cvAmt"),r=t.querySelector("#cvDen");n.oninput=()=>{e.p.cvAmt=+n.value,t.querySelector("#cvAmtV").textContent=n.value},r.oninput=()=>{e.p.cvDen=+r.value,t.querySelector("#cvDenV").textContent=r.value},t.querySelector("#cvGo").onclick=async()=>{const o=t.querySelector("#cvGo"),a=t.querySelector("#cvMsg");o.disabled=!0,a.textContent="\u0628\u064A\u0634\u062A\u063A\u0644...";try{await k(e,!0),insp()}catch(s){a.textContent="\u062E\u0637\u0623: "+s.message,o.disabled=!1}},t.querySelector("#cvBack").onclick=()=>{y(e),insp()}};typeof MODS<"u"&&MODS.register("cv",{label:"OpenCV",wake:()=>{},sleep:()=>h()});try{typeof w<"u"&&(window.CVW_SRC=w)}catch{}try{typeof g<"u"&&(window.cvCall=g)}catch{}try{typeof b<"u"&&(window.cvCard=b)}catch{}try{typeof h<"u"&&(window.cvClose=h)}catch{}try{typeof f<"u"&&(window.cvLoad=f)}catch{}try{typeof y<"u"&&(window.cvRestore=y)}catch{}try{typeof post<"u"&&(window.post=post)}catch{}try{typeof ready<"u"&&(window.ready=ready)}catch{}})();
