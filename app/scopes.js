/* ============================================================
   Goby mon — SCOPES (scopes.js)
   سكوبس حقيقية بتتحسب من بكسلات المعاينة نفسها:
   Waveform / RGB Parade / Vectorscope / Histogram.
   مفيش رسومات ديكورية: كل نقطة = بكسل حقيقي من الفريم.
   ============================================================ */
(function(){
const W=336,H=284,PW=168,PH=116;   // مقاس اللوحة وكل سكوب
const SW=168,SH=104;               // دقة القراءة من المعاينة
let box=null,cvs=null,ctx2=null,tmp=null,tx=null,raf=0,on=false,last=0;
let wf=null,pd=null,vs=null,hsR=null,hsG=null,hsB=null;

function ui(){
 if(box)return box;
 box=document.createElement("div");box.id="scopes";
 box.style.cssText="position:absolute;inset-inline-start:10px;bottom:10px;width:"+W+"px;height:"+H+"px;z-index:9;"+
  "background:#0c0d10ee;border:1px solid var(--ln);border-radius:10px;box-shadow:0 10px 30px #000b;padding:6px;display:none";
 cvs=document.createElement("canvas");cvs.width=W;cvs.height=H;cvs.style.cssText="width:100%;height:100%;display:block;border-radius:6px";
 box.appendChild(cvs);ctx2=cvs.getContext("2d");
 const xb=document.createElement("button");xb.textContent="×";xb.title="قفل السكوبس";
 xb.style.cssText="position:absolute;inset-inline-end:4px;top:2px;width:20px;height:18px;padding:0;border:1px solid var(--ln);background:var(--p2);color:var(--tx);border-radius:5px;font-size:13px;line-height:1;cursor:pointer;z-index:2";
 xb.onclick=()=>{toggle(false);const b=document.getElementById("bScopes");if(b)b.classList.remove("on")};
 box.appendChild(xb);
 tmp=document.createElement("canvas");tmp.width=SW;tmp.height=SH;tx=tmp.getContext("2d",{willReadFrequently:true});
 wf=new Float32Array(SW*PH);pd=new Float32Array(SW*PH);vs=new Float32Array(PW*PH);hsR=new Float32Array(W);hsG=new Float32Array(W);hsB=new Float32Array(W);
 const st=document.getElementById("stage");if(st){st.style.position="relative";st.appendChild(box)}else document.body.appendChild(box);
 return box;
}
function lbl(t,x,y){ctx2.fillStyle="#8f9199";ctx2.font="10px system-ui,sans-serif";ctx2.textAlign="left";ctx2.fillText(t,x,y)}
function panel(x,y,w,h,title){
 ctx2.fillStyle="#111216";ctx2.fillRect(x,y,w,h);
 ctx2.strokeStyle="#2a2b30";ctx2.lineWidth=1;ctx2.strokeRect(x+.5,y+.5,w-1,h-1);
 lbl(title,x+5,y-3);
}
function clearAll(){wf.fill(0);pd.fill(0);vs.fill(0);hsR.fill(0);hsG.fill(0);hsB.fill(0)}
function readFrame(){
 const cv=document.getElementById("cv");if(!cv)return null;
 try{tx.clearRect(0,0,SW,SH);tx.drawImage(cv,0,0,SW,SH);return tx.getImageData(0,0,SW,SH).data}catch(e){return null}
}
function accum(d){
 clearAll();
 for(let y=0;y<SH;y++)for(let x=0;x<SW;x++){
  const i=(y*SW+x)*4,r=d[i]/255,g=d[i+1]/255,b=d[i+2]/255,a=d[i+3]/255;
  if(a<.02)continue;
  const l=.2126*r+.7152*g+.0722*b;
  const py=Math.min(PH-1,Math.max(0,Math.round((1-l)*(PH-1))));
  wf[py*SW+x]+=1;
  const pw=Math.floor(SW/3),off=(x<pw?0:x<2*pw?1:2),cx0=off*pw+Math.floor((x%pw));
  const v=off===0?r:off===1?g:b;
  const p2=Math.min(PH-1,Math.max(0,Math.round((1-v)*(PH-1))));
  pd[p2*SW+Math.min(SW-1,cx0)]+=1;
  const cb=-.169*r-.331*g+.5*b,cr=.5*r-.419*g-.081*b;
  const vx=Math.round((PW-1)/2+cb*1.6*(PW-1)/2),vy=Math.round((PH-1)/2-cr*1.6*(PH-1)/2);
  if(vx>=0&&vx<PW&&vy>=0&&vy<PH)vs[vy*PW+vx]+=1;
  hsR[Math.min(W-1,Math.round(r*(W-1)))]+=1;
  hsG[Math.min(W-1,Math.round(g*(W-1)))]+=1;
  hsB[Math.min(W-1,Math.round(b*(W-1)))]+=1;
 }
}
function paint(){
 if(!ctx2)return;
 ctx2.clearRect(0,0,W,H);
 // waveform
 panel(4,22,PW-6,PH,"الموجة · سطوع");
 const img=ctx2.getImageData(4,22,PW-6,PH),a=img.data;
 for(let y=0;y<PH;y++)for(let x=0;x<SW&&x<PW-6;x++){
  const v=wf[y*SW+x];if(!v)continue;
  const k=Math.min(1,v*.5),p=((y)*(PW-6)+x)*4;
  a[p]=Math.round(120+135*k);a[p+1]=Math.round(220*k+40*k);a[p+2]=Math.round(150*k);a[p+3]=255;
 }
 ctx2.putImageData(img,4,22);
 // parade
 panel(PW+4,22,PW-6,PH,"باريد RGB");
 const im2=ctx2.getImageData(PW+4,22,PW-6,PH),b2=im2.data;
 for(let y=0;y<PH;y++)for(let x=0;x<SW&&x<PW-6;x++){
  const v=pd[y*SW+x];if(!v)continue;
  const p=(y*(PW-6)+x)*4,k=Math.min(1,v*.5),ch=Math.floor(x/(SW/3));
  b2[p]=ch===0?Math.round(255*k):0;b2[p+1]=ch===1?Math.round(255*k):0;b2[p+2]=ch===2?Math.round(255*k):0;b2[p+3]=255;
 }
 ctx2.putImageData(im2,PW+4,22);
 // vectorscope
 panel(4,PH+42,PW-6,PH,"فيكتورسكوب");
 ctx2.strokeStyle="#2a2b30";ctx2.beginPath();ctx2.arc(4+(PW-6)/2,PH+42+PH/2,PH*.44,0,7);ctx2.stroke();
 const im3=ctx2.getImageData(4,PH+42,PW-6,PH),b3=im3.data;
 for(let y=0;y<PH;y++)for(let x=0;x<PW-6&&x<PW;x++){
  const v=vs[y*PW+x];if(!v)continue;
  const p=(y*(PW-6)+x)*4,k=Math.min(1,v*.6);
  b3[p]=Math.round(90+165*k);b3[p+1]=Math.round(200*k);b3[p+2]=Math.round(230*k);b3[p+3]=255;
 }
 ctx2.putImageData(im3,4,PH+42);
 // histogram
 panel(PW+4,PH+42,PW-6,PH,"هيستوجرام");
 const im4=ctx2.getImageData(PW+4,PH+42,PW-6,PH),b4=im4.data,hw=PW-6;
 const sets=[hsR,hsG,hsB],cols=[[255,90,120],[90,220,150],[110,150,255]];
 let mx=1;for(const arr of sets)for(let i=0;i<W;i++)if(arr[i]>mx)mx=arr[i];
 for(let ch=0;ch<3;ch++){const arr=sets[ch];
  for(let x=0;x<hw;x++){
   const v=arr[Math.min(W-1,Math.round(x/hw*(W-1)))]/mx;
   const hgt=Math.round(Math.pow(v,.45)*PH);
   for(let y=0;y<hgt;y++){const p=((PH-1-y)*hw+x)*4;b4[p]=Math.min(255,b4[p]+cols[ch][0]/3);b4[p+1]=Math.min(255,b4[p+1]+cols[ch][1]/3);b4[p+2]=Math.min(255,b4[p+2]+cols[ch][2]/3);b4[p+3]=255}
  }}
 ctx2.putImageData(im4,PW+4,PH+42);
}
function tick(){
 if(!on)return;
 const d=readFrame();if(!d)return;
 accum(d);paint();
}
function toggle(force){
 ui();
 on=force===undefined?!on:!!force;
 box.style.display=on?"block":"none";
 if(on&&!raf)raf=setInterval(tick,120);
 if(!on&&raf){clearInterval(raf);raf=0}
 return on;
}
function mountBtn(){
 const ctl=document.getElementById("ctl");if(!ctl||document.getElementById("bScopes"))return;
 const b=document.createElement("button");b.id="bScopes";b.textContent="السكوبس";b.title="Waveform / Parade / Vectorscope / Histogram";
 b.onclick=()=>{const v=toggle();b.classList.toggle("on",v)};
 const fps=document.getElementById("fps");ctl.insertBefore(b,fps||null);
}
window.SCOPES={toggle,paint,accum,tick,ok:()=>true};
try{if(window.MODS)MODS.register("scopes",{label:"السكوبس",sleep:()=>{try{toggle(false)}catch(e){}}})}catch(e){}
addEventListener("load",()=>{try{mountBtn()}catch(e){}});
setTimeout(()=>{try{mountBtn()}catch(e){}},1500);
})();
