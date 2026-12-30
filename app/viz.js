/* viz.js — فيجوالايزرز صوتية: 6 أنماط بتترسم من بيانات الصوت الفعلية اللي تحت المؤشر.
   الباندات بتتحسب بـ Goertzel على نافذة من بافر الكليب الصوتي، فالمعاينة والتصدير بيستخدموا نفس الحساب. */
(function(){
 if(!window.DRAW)return;
 const N=32;
 function goertzel(d,off,len,freq,sr){
  const k=2*Math.cos(2*Math.PI*freq/sr);let s0=0,s1=0,s2=0;
  for(let i=0;i<len;i++){s0=d[off+i]+k*s1-s2;s2=s1;s1=s0}
  return Math.sqrt(s1*s1+s2*s2-k*s1*s2)/len;
 }
 function bandsAt(absT){
  const out=new Float32Array(N);
  try{
   for(const c of S.clips){
    if(c.type!=="audio"||c.p.mute)continue;
    if(absT<c.start||absT>c.start+c.dur)continue;
    const b=(typeof bufferOf==="function")?bufferOf(c):null; if(!b)continue;
    const sr=b.sampleRate,sp=c.p.speed||1;
    const pos=Math.floor(((absT-c.start)*sp+(c.p.in||0))*sr);
    const d=b.getChannelData(0),len=Math.min(1024,Math.max(64,d.length-pos));
    if(len<=64)continue;
    for(let i=0;i<N;i++){
     const f=60*Math.pow(2,i/ (N-1) * 5.6); // 60Hz → ~3kHz
     const v=goertzel(d,pos,len,f,sr);
     out[i]=Math.max(out[i],Math.min(1,v*7));
    }
   }
  }catch(e){}
  return out;
 }
 const TAU=Math.PI*2;
 function abs(c,lt){return (c&&c.start!=null?c.start:0)+lt}
 DRAW.register("viz_bars","فيجوالايزر: أشرطة","viz",(x,w,h,t,P,c)=>{
  const B=bandsAt(abs(c,t)),n=N,bw=w/n*.62,gap=w/n;
  for(let i=0;i<n;i++){
   const v=B[i],bh=Math.max(h*.012,v*h*.6);
   x.globalAlpha=.85;x.fillStyle=i%2?P.c1:P.c2;
   x.fillRect(i*gap+w*.01,h*.85-bh,bw,bh);
  }
  x.globalAlpha=1;
 },{c1:"#6c8cff",c2:"#22d3ee"});
 DRAW.register("viz_radial","فيجوالايزر: دائرة","viz",(x,w,h,t,P,c)=>{
  const B=bandsAt(abs(c,t)),cx=w*.5,cy=h*.5,R=Math.min(w,h)*.18;
  for(let i=0;i<N;i++){
   const a=i/N*TAU-Math.PI/2,v=B[i],rr=R+Math.max(2,v*Math.min(w,h)*.32);
   x.strokeStyle=i%2?P.c1:P.c2;x.lineWidth=Math.max(2,Math.min(w,h)*.008);x.globalAlpha=.85;
   x.beginPath();x.moveTo(cx+Math.cos(a)*R,cy+Math.sin(a)*R);x.lineTo(cx+Math.cos(a)*rr,cy+Math.sin(a)*rr);x.stroke();
  }
  x.globalAlpha=.25;x.beginPath();x.arc(cx,cy,R,0,TAU);x.stroke();x.globalAlpha=1;
 },{c1:"#ff4d8d",c2:"#ffd166"});
 DRAW.register("viz_wave","فيجوالايزر: موجة","viz",(x,w,h,t,P,c)=>{
  const B=bandsAt(abs(c,t));
  x.strokeStyle=P.c1;x.lineWidth=Math.max(2,w*.003);x.globalAlpha=.9;x.beginPath();
  for(let i=0;i<=120;i++){
   const f=i/120,bi=Math.floor(f*(N-1)),v=B[bi];
   const px=f*w,py=h*.5+Math.sin(f*TAU*3+t*2)*v*h*.32;
   i?x.lineTo(px,py):x.moveTo(px,py);
  }
  x.stroke();x.globalAlpha=1;
 },{c1:"#4ade80"});
 DRAW.register("viz_particles","فيجوالايزر: جزيئات","viz",(x,w,h,t,P,c)=>{
  const B=bandsAt(abs(c,t));let sum=0;for(let i=0;i<N;i++)sum+=B[i];
  const energy=sum/N,n=Math.round(20+energy*120);
  const r=(function(s){let x2=s|0||1;return()=>{x2^=x2<<13;x2^=x2>>>17;x2^=x2<<5;return((x2>>>0)%10000)/10000}})(Math.floor(t*8)+3);
  for(let i=0;i<n;i++){
   const px=r()*w,py=r()*h,rr=Math.min(w,h)*(.004+r()*.014)*(1+energy*2);
   x.globalAlpha=.5;x.fillStyle=i%2?P.c1:P.c2;x.beginPath();x.arc(px,py,rr,0,TAU);x.fill();
  }
  x.globalAlpha=1;
 },{c1:"#6c8cff",c2:"#ff4d8d"});
 DRAW.register("viz_rings","فيجوالايزر: حلقات","viz",(x,w,h,t,P,c)=>{
  const B=bandsAt(abs(c,t)),cx=w*.5,cy=h*.5;
  for(let k=0;k<4;k++){
   const v=B[Math.floor(k*(N-1)/3)],rr=Math.min(w,h)*(.10+k*.06)+v*Math.min(w,h)*.18;
   x.globalAlpha=.55-v*.2;x.strokeStyle=k%2?P.c1:P.c2;x.lineWidth=Math.max(1.5,Math.min(w,h)*.006);
   x.beginPath();x.arc(cx,cy,rr,0,TAU);x.stroke();
  }
  x.globalAlpha=1;
 },{c1:"#22d3ee",c2:"#a78bfa"});
 DRAW.register("viz_blocks","فيجوالايزر: بلوكات","viz",(x,w,h,t,P,c)=>{
  const B=bandsAt(abs(c,t)),cols=8,rows=6,cw=w/cols,ch=h/rows;
  for(let j=0;j<rows;j++)for(let i=0;i<cols;i++){
   const bi=Math.floor(i/cols*N),v=B[bi];
   if(v<.06)continue;
   x.globalAlpha=Math.min(.9,v*1.3);x.fillStyle=(i+j)%2?P.c1:P.c2;
   x.fillRect(i*cw+cw*.08,j*ch+ch*.08,cw*.84,ch*.84);
  }
  x.globalAlpha=1;
 },{c1:"#fb923c",c2:"#f472b6"});
 window.VIZ={bandsAt};
})();
