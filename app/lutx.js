// ===== تصدير LUT (.cube) من التلوين =====
// بيبني شبكة 33×33×33، بيمرّرها على نفس شيدر التدريج (GRADE)، ويكتب ملف .cube.
(function(){
 if(window.LUTX)return;
 const N=33;

 function lattice(){
  const cv=document.createElement("canvas");
  cv.width=N;cv.height=N*N;
  const g=cv.getContext("2d");
  const img=g.createImageData(N,N*N);
  for(let b=0;b<N;b++)for(let gg=0;gg<N;gg++)for(let r=0;r<N;r++){
   const y=b*N+gg,i=(y*N+r)*4;
   img.data[i]=Math.round(r/(N-1)*255);
   img.data[i+1]=Math.round(gg/(N-1)*255);
   img.data[i+2]=Math.round(b/(N-1)*255);
   img.data[i+3]=255;
  }
  g.putImageData(img,0,0);
  return cv;
 }

 function build(gr){
  if(!window.GRADE)throw new Error("محرك التلوين مش متاح");
  if(!GRADE.has||!GRADE.has(gr))throw new Error("مفيش تلوين مطبّق على الكليب");
  const src=lattice();
  const out=GRADE.box(src,N,N*N,gr);
  if(!out)throw new Error("الشيدر مرجّعش نتيجة (WebGL مش متاح؟)");
  // كانفس الشيدر ويب جي إل — بننسخه على كانفس 2D عشان نقدر نقرأ البكسلات
  const flat=document.createElement("canvas");
  flat.width=N;flat.height=N*N;
  const fg=flat.getContext("2d",{willReadFrequently:true});
  fg.drawImage(out,0,0,N,N*N);
  const d=fg.getImageData(0,0,N,N*N).data;
  const lines=[];
  lines.push("# Goby mon — LUT من التلوين الحالي");
  lines.push("TITLE \"Goby mon grade\"");
  lines.push("LUT_3D_SIZE "+N);
  lines.push("DOMAIN_MIN 0.0 0.0 0.0");
  lines.push("DOMAIN_MAX 1.0 1.0 1.0");
  const f=v=>(v/255).toFixed(6);
  for(let b=0;b<N;b++)for(let gg=0;gg<N;gg++)for(let r=0;r<N;r++){
   const y=b*N+gg,i=(y*N+r)*4;
   lines.push(f(d[i])+" "+f(d[i+1])+" "+f(d[i+2]));
  }
  return {text:lines.join("\n")+"\n",size:N,count:N*N*N};
 }

 function exportNow(){
  const c=(typeof sel==="function")?sel():null;
  if(!c)return toast("اختار كليب الأول");
  let r;
  try{r=build(c.g)}catch(e){return toast(e.message)}
  const nm=((typeof cur!=="undefined"&&cur&&cur.name)?cur.name:"montage").replace(/[\\/:*?"<>|]+/g,"-").slice(0,60)||"montage";
  const u=URL.createObjectURL(new Blob([r.text],{type:"text/plain;charset=utf-8"}));
  const a=document.createElement("a");a.href=u;a.download=nm+"-grade.cube";a.click();
  setTimeout(()=>URL.revokeObjectURL(u),2000);
  toast("اتصدّر LUT: "+r.count+" نقطة ("+r.size+"³)");
  return r;
 }

 (window.INSP_AFTER=window.INSP_AFTER||[]).push(function(){
  const el=document.getElementById("insp");if(!el||el.querySelector("#lutBox"))return;
  const c=sel();
  if(!c||c.type!=="media")return;
  if(!window.GRADE)return;
  el.insertAdjacentHTML("beforeend",'<h3 style="margin-top:14px">⬇ تصدير LUT</h3><div class="ds-note">بيصدّر التلوين الحالي كملف .cube تستخدمه في برامج تانية (أو ترجّعه هنا).</div><div class="row" style="margin-top:6px"><button id="lutGo">تصدير .cube</button></div>');
  const b=document.getElementById("lutGo");
  if(b)b.onclick=()=>{try{exportNow()}catch(e){toast("فشل: "+e.message)}};
 });

 window.LUTX={build,exportNow,N};
})();
