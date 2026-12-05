function chromaOld(x,w,h,col,tol,soft){const d=x.getImageData(0,0,w,h),a=d.data,kr=parseInt(col.slice(1,3),16),kg=parseInt(col.slice(3,5),16),kb=parseInt(col.slice(5,7),16);
 const cb=(r,g,b)=>[-.169*r-.331*g+.5*b,.5*r-.419*g-.081*b],[kcb,kcr]=cb(kr,kg,kb),T=tol*180,Sf=soft*180+1;
 for(let i=0;i<a.length;i+=4){const [pb,pr]=cb(a[i],a[i+1],a[i+2]),dd=Math.hypot(pb-kcb,pr-kcr);
  if(dd<T)a[i+3]=0;else if(dd<T+Sf){const f=(dd-T)/Sf;a[i+3]*=f;const sp=1-f;if(a[i+1]>a[i]&&a[i+1]>a[i+2])a[i+1]=Math.max(a[i],a[i+2])*sp+a[i+1]*(1-sp)}}
 x.putImageData(d,0,0)}
