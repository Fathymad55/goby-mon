/* st-bgcut.js — إزالة خلفية الشخص (MediaPipe Selfie Segmentation) محليًا بدون أي شبكة.
   الموديل والـwasm متكومّتين في vendor/mp. الواجهة: BGCUT.init() / BGCUT.segment(img) / BGCUT.render(cv,src,opts) */
(function(){
 const WASM_DIR='vendor/mp/';
 let seg=null, loading=null, err=null;
 function base(){ return (document.baseURI||location.href).replace(/[^/]*$/,''); }
 async function init(){
  if(seg)return seg;
  if(loading)return loading;
  loading=(async()=>{
   let mod=window.vision||window.Vision||null;
   if(!mod){
    const u=new URL(WASM_DIR+'vision_bundle.mjs',base()).href;
    const txt=await (await fetch(u)).text();
    const burl=URL.createObjectURL(new Blob([txt],{type:'text/javascript'}));
    mod=await import(burl);
   }
   if(!mod||!mod.FilesetResolver)throw new Error('vision_bundle_missing');
   const fileset=await mod.FilesetResolver.forVisionTasks(new URL(WASM_DIR,base()).href);
   seg=await mod.ImageSegmenter.createFromOptions(fileset,{
    baseOptions:{modelAssetPath:new URL(WASM_DIR+'selfie_segmenter.tflite',base()).href,delegate:'CPU'},
    runningMode:'IMAGE', outputCategoryMask:true, outputConfidenceMasks:true
   });
   return seg;
  })();
  try{ return await loading; }catch(e){ err=String(e&&e.message||e); loading=null; throw e; }
 }
 function maskCanvas(src,w,h,strength){
  const c=document.createElement('canvas'); c.width=w; c.height=h;
  const g=c.getContext('2d'); g.drawImage(src,0,0,w,h);
  const res=seg.segment(c);
  const conf=res.confidenceMasks&&res.confidenceMasks[0];
  const data=conf?conf.getAsFloat32Array():null;
  const mw=conf?conf.width:w, mh=conf?conf.height:h;
  const out=document.createElement('canvas'); out.width=mw; out.height=mh;
  const og=out.getContext('2d'); const im=og.createImageData(mw,mh);
  const s=Math.max(0.01,Math.min(1,strength==null?0.6:strength));
  const lo=0.5-(s*0.45), hi=0.5+(s*0.45);
  for(let i=0,p=0;i<mw*mh;i++,p+=4){
   let v=data?data[i]:0;
   let a=(v-lo)/Math.max(0.001,(hi-lo)); a=Math.max(0,Math.min(1,a));
   im.data[p]=255; im.data[p+1]=255; im.data[p+2]=255; im.data[p+3]=Math.round(a*255);
  }
  og.putImageData(im,0,0);
  if(res.categoryMask&&res.categoryMask.close)res.categoryMask.close();
  if(conf&&conf.close)conf.close();
  return out;
 }
 function render(cv,src,opts){
  opts=opts||{};
  const W=cv.width,H=cv.height;
  const g=cv.getContext('2d'); g.clearRect(0,0,W,H);
  if(!seg)throw new Error(err||'not_init');
  const mask=maskCanvas(src,W,H,opts.strength);
  if(opts.matte){
   g.fillStyle='#000'; g.fillRect(0,0,W,H);
   g.drawImage(mask,0,0,W,H);
   return {matte:true};
  }
  if(opts.bg){ g.fillStyle=opts.bg; g.fillRect(0,0,W,H); }
  const layer=document.createElement('canvas'); layer.width=W; layer.height=H;
  const lg=layer.getContext('2d'); lg.drawImage(src,0,0,W,H);
  lg.globalCompositeOperation='destination-in'; lg.drawImage(mask,0,0,W,H);
  g.drawImage(layer,0,0);
  return {ok:true};
 }
 window.BGCUT={init:init,render:render,state:function(){return {ready:!!seg,loading:!!loading,error:err};}};
})();
