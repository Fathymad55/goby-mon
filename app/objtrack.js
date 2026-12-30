/* objtrack.js — تتبّع عنصر عام (مش وش): المستخدم بيحدّد مستطيل على فريم،
   وبنتبعه في باقي الكليب بمطابقة قالب (NCC) على نسخة مصغّرة رمادية.
   مش بيفهم العنصر إيه — بيتبعه من شكله، فبيشتغل على شخوص 2D/3D وأي جسم. */
window.OTRK=(function(){
 const TPL_W=48;            /* عرض قالب المطابقة بالبكسل على نسخة مصغّرة */
 function grab(video,W){
  const vw=video.videoWidth||640,vh=video.videoHeight||360;
  const w=Math.max(80,Math.min(360,W)),h=Math.max(2,Math.round(w*vh/vw));
  const cv=document.createElement('canvas');cv.width=w;cv.height=h;
  const g=cv.getContext('2d',{willReadFrequently:true});
  return {cv,g,w,h};
 }
 function gray(g,w,h){
  const d=g.getImageData(0,0,w,h).data,out=new Float32Array(w*h);
  for(let i=0,j=0;i<d.length;i+=4,j++)out[j]=d[i]*0.299+d[i+1]*0.587+d[i+2]*0.114;
  return out;
 }
 function ncc(A,aw,B,bw,ax,ay,bx,by,tw,th){
  let sa=0,sb=0,saa=0,sbb=0,sab=0;const n=tw*th;
  for(let y=0;y<th;y++){
   const ra=(ay+y)*aw, rb=(by+y)*bw;
   for(let x=0;x<tw;x++){
    const va=A[ra+ax+x],vb=B[rb+bx+x];
    sa+=va;sb+=vb;saa+=va*va;sbb+=vb*vb;sab+=va*vb;
   }
  }
  const num=sab-sa*sb/n,den=Math.sqrt(Math.max(1e-9,(saa-sa*sa/n))*Math.max(1e-9,(sbb-sb*sb/n)));
  return num/den;
 }
 function seek(v,t){
  return new Promise(function(res){
   let done=false;const fin=function(){if(done)return;done=true;try{v.removeEventListener('seeked',fin)}catch(e){}res()};
   if(Math.abs(v.currentTime-t)<0.004)return fin();
   try{v.addEventListener('seeked',fin);v.currentTime=t}catch(e){return fin()}
   setTimeout(fin,1500);
  });
 }
 async function track(video,box,opt){
  opt=opt||{};
  const fps=Math.max(1,Math.min(15,opt.fps||6));
  const dur=isFinite(video.duration)?video.duration:0;
  if(!dur)throw new Error('مدة الفيديو مش معروفة');
  if(!video.isConnected){video.style.cssText='position:fixed;left:0;top:0;width:8px;height:8px;opacity:.02;pointer-events:none';document.body.appendChild(video)}
  try{await video.play()}catch(e){} video.pause();
  const {cv,g,w,h}=grab(video,opt.width||320);
  const n=Math.max(1,Math.min(300,Math.round(dur*fps)));
  await seek(video,0);g.drawImage(video,0,0,w,h);
  let base=gray(g,w,h);
  /* المستطيل جاي بنِسَب (0..1) من كادر الفيديو */
  const bw=Math.max(6,Math.round(box.w*w)),bh=Math.max(6,Math.round(box.h*h));
  const tpl=TPL_W, tph=Math.max(6,Math.round(tpl*bh/bw));
  const tmp=new Float32Array(tpl*tph);
  const bx0=Math.round(box.x*w),by0=Math.round(box.y*h);
  for(let y=0;y<tph;y++)for(let x=0;x<tpl;x++){
   const sx=bx0+Math.min(bw-1,Math.round(x*bw/tpl)),sy=by0+Math.min(bh-1,Math.round(y*bh/tph));
   tmp[y*tpl+x]=base[sy*w+sx]||0;
  }
  const out=[];let px=bx0,py=by0,prevSig=-1,prevT=-9;
  const sigOf=(a)=>{let s=0;for(let k=0;k<a.length;k+=311)s=(s+a[k])%1000003;return s};
  for(let i=0;i<n;i++){
   const t=Math.min(dur-0.001,i/fps);
   await seek(video,t);
   let cur=null,sig=-1;
   for(let att=0;att<5;att++){
    g.drawImage(video,0,0,w,h);cur=gray(g,w,h);sig=sigOf(cur);
    if(sig!==prevSig||t<=prevT+0.02)break;
    await new Promise(function(r){setTimeout(r,60)});
   }
   prevSig=sig;prevT=t;
   const R=Math.max(8,Math.round(bw*0.35)),step=Math.max(1,Math.round(R/6));
   let best=-2,bxx=px,byy=py;
   for(let dy=-R;dy<=R;dy+=step)for(let dx=-R;dx<=R;dx+=step){
    const x=px+dx,y=py+dy;
    if(x<0||y<0||x+tpl>w||y+tph>h)continue;
    const s=ncc(tmp,tpl,cur,w,0,0,x,y,tpl,tph);
    if(s>best){best=s;bxx=x;byy=y}
   }
   for(let dy=-step;dy<=step;dy++)for(let dx=-step;dx<=step;dx++){
    const x=bxx+dx,y=byy+dy;
    if(x<0||y<0||x+tpl>w||y+tph>h)continue;
    const s=ncc(tmp,tpl,cur,w,0,0,x,y,tpl,tph);
    if(s>best){best=s;bxx=x;byy=y}
   }
   /* تحسين تحت-بكسلي: بناخد سكور الجيران على كل محور ونعمل قطع مكافئ،
      فالمكان بيطلع بكسر بكسل بدل ما يتقرّب لأقرب بكسل (ده كان أكبر مصدر خطأ). */
   let fx=bxx,fy=byy;
   const sc1=function(x,y){if(x<0||y<0||x+tpl>w||y+tph>h)return null;return ncc(tmp,tpl,cur,w,0,0,x,y,tpl,tph)};
   if(best>0){
    const sL=sc1(bxx-1,byy),sR=sc1(bxx+1,byy);
    if(sL!=null&&sR!=null){const den=(sL-2*best+sR);if(den<-1e-6){let d=0.5*(sL-sR)/den;if(d>1)d=1;if(d<-1)d=-1;fx=bxx+d}}
    const sU=sc1(bxx,byy-1),sD=sc1(bxx,byy+1);
    if(sU!=null&&sD!=null){const den=(sU-2*best+sD);if(den<-1e-6){let d=0.5*(sU-sD)/den;if(d>1)d=1;if(d<-1)d=-1;fy=byy+d}}
   }
   px=bxx;py=byy;
   out.push({t:t,x:(fx+tpl/2)/w,y:(fy+tph/2)/h,score:+best.toFixed(3)});
   if(opt.onProg)opt.onProg((i+1)/n);
  }
  /* لو عيّنتين طلعوا نفس المكان بالظبط يبقى الفيديو مدّاش فريم جديد في السيك
     (بيبصل)، والعيّنة دي بتخلّي الاستيكر يتهزّ. بنستبدلها بنص المسافة بين
     اللي قبلها واللي بعدها. */
  for(let i=1;i<out.length-1;i++){
   if(Math.abs(out[i].x-out[i-1].x)<1e-6&&Math.abs(out[i].y-out[i-1].y)<1e-6){
    out[i].x=(out[i-1].x+out[i+1].x)/2;out[i].y=(out[i-1].y+out[i+1].y)/2;out[i].interp=1;
   }
  }
  const good=out.filter(function(o){return o.score>0.35}).length;
  return {samples:out,good:good,n:out.length,w:w,h:h,dur:dur};
 }
 /* بيكتب كيفريمات موضع على كليب (نص/شكل/ستيكر) من نتايج التتبّع */
 function applyKeyframes(clip,samples){
  if(!clip||!samples||!samples.length)return 0;
  clip.kf=clip.kf||{};
  const kx=[],ky=[];
  samples.forEach(function(s){kx.push({t:+s.t.toFixed(3),v:+s.x.toFixed(4),e:'lin'});ky.push({t:+s.t.toFixed(3),v:+s.y.toFixed(4),e:'lin'})});
  clip.kf['p.x']=kx;clip.kf['p.y']=ky;
  return kx.length;
 }
 return {track,applyKeyframes};
})();
