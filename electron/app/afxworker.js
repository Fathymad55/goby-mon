/* afxworker.js — معالجة العينات (بوابة/تطبيع/مونو/اتساع/تلاشي/قص صمت/DC) بره الـmain thread */
function fxDspChans(chans,len,sr,fx){
 const ch=chans.length,n=len;
 if(fx.dc){for(let c=0;c<ch;c++){const d=chans[c];let px=0,py=0;const R=.995;
  for(let i=0;i<n;i++){const x=d[i];const y=x-px+R*py;px=x;py=y;d[i]=y}}}
 if(fx.gate>0){const th=Math.pow(10,-(70-fx.gate*60)/20);
  for(let c=0;c<ch;c++){const d=chans[c];let env=0;const atk=Math.exp(-1/(sr*.002)),rel=Math.exp(-1/(sr*.08));
   for(let i=0;i<n;i++){const a=Math.abs(d[i]);env=a>env?atk*env+(1-atk)*a:rel*env+(1-rel)*a;d[i]*=env<th?0:1}}}
 if(fx.norm){let pk=0;for(let c=0;c<ch;c++){const d=chans[c];for(let i=0;i<n;i++){const a=Math.abs(d[i]);if(a>pk)pk=a}}
  if(pk>1e-6){const g=.891/pk;for(let c=0;c<ch;c++){const d=chans[c];for(let i=0;i<n;i++)d[i]*=g}}}
 if(fx.mono&&ch>1){const d0=chans[0],d1=chans[1];for(let i=0;i<n;i++){const m=(d0[i]+d1[i])*.5;d0[i]=m;d1[i]=m}
  for(let c=2;c<ch;c++){const d=chans[c],s=chans[0];for(let i=0;i<n;i++)d[i]=s[i]}}
 if(ch>1&&Math.abs(fx.width-1)>1e-3){const w=Math.max(0,Math.min(2,fx.width)),L=chans[0],R=chans[1];
  for(let i=0;i<n;i++){const m=(L[i]+R[i])*.5,s=(L[i]-R[i])*.5*w;L[i]=m+s;R[i]=m-s}}
 if(fx.fin>0){const k=Math.max(1,Math.floor(sr*fx.fin));
  for(let c=0;c<ch;c++){const d=chans[c];for(let i=0;i<k&&i<n;i++)d[i]*=i/k}}
 if(fx.fout>0){const k=Math.max(1,Math.floor(sr*fx.fout));
  for(let c=0;c<ch;c++){const d=chans[c];for(let i=0;i<k&&i<n;i++)d[n-1-i]*=i/k}}
 let a=0,z=n-1;
 if(fx.trim){const thr=Math.pow(10,-45/20);
  const test=i=>{for(let c=0;c<ch;c++)if(Math.abs(chans[c][i])>thr)return true;return false};
  while(a<n&&!test(a))a++;while(z>a&&!test(z))z--;
  if(z>a){const pad=Math.floor(sr*.04);a=Math.max(0,a-pad);z=Math.min(n-1,z+pad)}else{a=0;z=n-1}
 }
 return {chans,len:z-a+1,off:a};
}
self.onmessage=e=>{
 const d=e.data;const chans=d.chans.map(b=>new Float32Array(b));
 const r=fxDspChans(chans,d.len,d.sr,d.fx);
 self.postMessage({id:d.id,chans:r.chans.map(c=>c.buffer),len:r.len,off:r.off},r.chans.map(c=>c.buffer));
};
