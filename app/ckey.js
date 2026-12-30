/* ckey.js — مفتاح كروما محسّن (Chroma Key 2): كشف تلقائي للون الخلفية، حواف ناعمة، choke، شيل انعكاس اللون (despill)،
   وتنضيف ألوان الحواف. بيشتغل فوق نفس خانة «إزالة الخلفية». المشاريع القديمة (من غير keyMode) بتفضل على المفتاح الكلاسيك زي ما هي. */
(function(){
 if(typeof chroma!=="function"||chroma.__ck2)return;
 const orig=chroma;
 const cbcr=(r,g,b)=>[-.169*r-.331*g+.5*b,.5*r-.419*g-.081*b];
 const hex=h=>[parseInt(h.slice(1,3),16),parseInt(h.slice(3,5),16),parseInt(h.slice(5,7),16)];
 const toHex=c=>"#"+c.map(v=>Math.max(0,Math.min(255,Math.round(v))).toString(16).padStart(2,"0")).join("");
 const cache=new WeakMap();
 /* كشف لون الخلفية: عينات من الحواف الخارجية، أكتر مجموعة لونية مشبعة. بترجع {col:[r,g,b], tol, ok} */
 function detect(a,w,h,seed){
  const bw=Math.max(2,Math.round(Math.min(w,h)*.05)),step=Math.max(1,Math.round(Math.max(w,h)/160));
  const bins=new Map(),pts=[];
  const add=(x,y)=>{const i=(y*w+x)*4;if(a[i+3]<200)return;const r=a[i],g=a[i+1],b=a[i+2],[cb,cr]=cbcr(r,g,b);const s=Math.hypot(cb,cr);if(s<22)return;
   const k=Math.round(cb/10)+","+Math.round(cr/10);let o=bins.get(k);if(!o){o={n:0,r:0,g:0,b:0};bins.set(k,o)}o.n++;o.r+=r;o.g+=g;o.b+=b;pts.push([x,y,cb,cr])};
  for(let y=0;y<h;y+=step){for(let x=0;x<bw;x+=step)add(x,y);for(let x=w-bw;x<w;x+=step)add(x,y)}
  for(let x=bw;x<w-bw;x+=step){for(let y=0;y<bw;y+=step)add(x,y);for(let y=h-bw;y<h;y+=step)add(x,y)}
  if(seed){return tune(a,w,h,seed,pts)}
  let best=null;bins.forEach(o=>{if(!best||o.n>best.n)best=o});
  const total=Math.max(1,(Math.ceil(h/step)*Math.ceil(bw/step)*2+Math.ceil(w/step)*Math.ceil(bw/step)*2));
  if(!best||best.n<total*.12)return{ok:false};
  const col0=[best.r/best.n,best.g/best.n,best.b/best.n];
  const r=tune(a,w,h,col0,pts);r.conf=best.n/total;return r;
 }
 /* ضبط تلقائي: يلاقي مركز عنقود لون المفتاح في الصورة كلها وأول «وادي» بعده في توزيع المسافات، منه الحساسية */
 function tune(a,w,h,seed,pts){
  const st=Math.max(1,Math.round(Math.sqrt(w*h/20000))),[scb,scr]=cbcr(seed[0],seed[1],seed[2]);
  let sr=0,sg=0,sb=0,n=0;const H=new Float32Array(64);let tot=0;
  for(let y=0;y<h;y+=st)for(let x=0;x<w;x+=st){const i=(y*w+x)*4;if(a[i+3]<200)continue;const [cb,cr]=cbcr(a[i],a[i+1],a[i+2]),d=Math.hypot(cb-scb,cr-scr);
   if(d<18){sr+=a[i];sg+=a[i+1];sb+=a[i+2];n++}if(d<128){H[Math.floor(d/2)]++;tot++}}
  const col=n>20?[sr/n,sg/n,sb/n]:seed.slice();
  let pk=0;for(let i=0;i<8;i++)if(H[i]>H[pk])pk=i;
  let v=pk;const lim=Math.max(2,H[pk]*.06);
  for(let i=pk+1;i<62;i++){if(H[i]<=lim&&H[i+1]<=lim){v=i;break}v=i}
  let tol=(v+1)*2*.9;
  if(pts&&pts.length){const ds=pts.map(p=>Math.hypot(p[2]-scb,p[3]-scr)).filter(d=>d<60).sort((x,y)=>x-y);if(ds.length)tol=Math.max(tol,ds[Math.floor(ds.length*.9)]*1.2+4)}
  return{ok:n>20,col,tol:Math.max(14,Math.min(70,tol)),conf:n/Math.max(1,tot)};
 }
 function boxBlur(src,w,h,r,tmp){ // blur أفقي ورأسي
  if(r<1)return src;const out=new Float32Array(w*h),t=tmp||new Float32Array(w*h),n=2*r+1;
  for(let y=0;y<h;y++){let s=0,o=y*w;for(let x=-r;x<=r;x++)s+=src[o+Math.min(w-1,Math.max(0,x))];
   for(let x=0;x<w;x++){t[o+x]=s/n;s+=src[o+Math.min(w-1,x+r+1)]-src[o+Math.max(0,x-r)]}}
  for(let x=0;x<w;x++){let s=0;for(let y=-r;y<=r;y++)s+=t[Math.min(h-1,Math.max(0,y))*w+x];
   for(let y=0;y<h;y++){out[y*w+x]=s/n;s+=t[Math.min(h-1,y+r+1)*w+x]-t[Math.max(0,y-r)*w+x]}}
  return out;
 }
 function erode(src,w,h,r){ // أقل قيمة في نافذة (شيل بكسلات الحافة والنقط الشاردة)
  if(r<1)return src;const t=new Float32Array(w*h),o=new Float32Array(w*h);
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){let m=1;const a=Math.max(0,x-r),b=Math.min(w-1,x+r);for(let k=a;k<=b;k++){const v=src[y*w+k];if(v<m)m=v}t[y*w+x]=m}
  for(let x=0;x<w;x++)for(let y=0;y<h;y++){let m=1;const a=Math.max(0,y-r),b=Math.min(h-1,y+r);for(let k=a;k<=b;k++){const v=t[k*w+x];if(v<m)m=v}o[y*w+x]=m}
  return o;
 }
 const sstep=(a,b,x)=>{if(b<=a)return x>=a?1:0;const t=Math.max(0,Math.min(1,(x-a)/(b-a)));return t*t*(3-2*t)};
 function key2(x,w,h,col,tol,soft,P){
  const mode=P.keyMode,d=x.getImageData(0,0,w,h),a=d.data,sc=Math.max(1,w/1280);
  let kc,T,sf;
  if(mode==="auto"){
   let st=cache.get(P);const seed=P.keyPick?hex(P.keyPick):null;const det=detect(a,w,h,seed);
   if(det.ok){ if(!st)st={col:det.col.slice(),tol:det.tol};else{for(let i=0;i<3;i++)st.col[i]+=(det.col[i]-st.col[i])*.25;st.tol+=(det.tol-st.tol)*.25}st.ok=true}
   else if(!st)st={col:seed||hex(P.keyCol||"#00ff00"),tol:40,ok:false};
   cache.set(P,st);P.__kfound=toHex(st.col);P.__kok=st.ok;
   kc=st.col;T=st.tol;sf=Math.max(18,T*.8);
  }else{kc=hex(col||"#00ff00");T=(tol==null?.35:tol)*180*.8;sf=Math.max(1,(soft==null?.15:soft)*180)}
  const [kcb,kcr]=cbcr(kc[0],kc[1],kc[2]),kl=Math.hypot(kcb,kcr)||1,ux=kcb/kl,uy=kcr/kl;
  const N=w*h;let al=new Float32Array(N);
  for(let p=0,i=0;p<N;p++,i+=4){
   const r=a[i],g=a[i+1],b=a[i+2],[cb,cr]=cbcr(r,g,b);
   // مسافة اللون بس (من غير السطوع) + عقوبة لو البكسل مش في نفس اتجاه لون المفتاح
   const dd=Math.hypot(cb-kcb,cr-kcr);
   al[p]=sstep(T,T+sf,dd)*(a[i+3]/255);
  }
  const ch=Math.round((P.keyChoke??0)*sc),fe=Math.round((P.keyFeather??0)*sc);
  if(ch>0)al=erode(al,w,h,ch);
  if(fe>0)al=boxBlur(al,w,h,fe);
  // تثبيت: قيم قريبة من 0/1 بتتثبت عشان مفيش هالة ولا فتحات صغيرة
  for(let p=0;p<N;p++){const v=al[p];al[p]=v<.04?0:v>.96?1:v}
  const sp=P.keySpill??(mode==='auto'?Math.min(1,.5+kl/120):.8),ed=P.keyEdge??1;
  for(let p=0,i=0;p<N;p++,i+=4){
   const A=al[p];
   if(A<=0){a[i+3]=0;continue}
   let r=a[i],g=a[i+1],b=a[i+2];
   if(A<1&&ed>0){ // فك امتزاج لون الخلفية من البكسل نصف الشفاف
    const k=ed*(1-A),Y0=.299*r+.587*g+.114*b,[cb0,cr0]=cbcr(r,g,b);
    const ncb=(cb0-k*kcb)/(1-k),ncr=(cr0-k*kcr)/(1-k); // فك الامتزاج في الكروما بس، السطوع زي ما هو (أأمن مع الإضاءة غير المنتظمة)
    r=Math.max(0,Math.min(255,Y0+1.402*ncr));g=Math.max(0,Math.min(255,Y0-.344136*ncb-.714136*ncr));b=Math.max(0,Math.min(255,Y0+1.772*ncb));
   }
   if(sp>0){ // despill: شيل مكوّن لون المفتاح من الكروما (السطوع ثابت)
    const Y=.299*r+.587*g+.114*b,[cb,cr]=cbcr(r,g,b),s=cb*ux+cr*uy,m=Math.hypot(cb,cr)||1;
    if(s>0){const cosA=s/m,wgt=sstep(.35,.8,cosA)*sp,ncb=cb-ux*s*wgt,ncr=cr-uy*s*wgt;
     r=Y+1.402*ncr;g=Y-.344136*ncb-.714136*ncr;b=Y+1.772*ncb}
    r=Math.max(0,Math.min(255,r));g=Math.max(0,Math.min(255,g));b=Math.max(0,Math.min(255,b));
   }
   a[i]=r;a[i+1]=g;a[i+2]=b;a[i+3]=Math.round(255*A);
  }
  x.putImageData(d,0,0);
 }
 const w2=function(x,W,H,col,tol,soft,P){
  if(P&&col!=="luma"&&(P.keyMode==="auto"||P.keyMode==="manual"))return key2(x,W,H,col,tol,soft,P);
  return orig.apply(this,arguments)};
 w2.__ck2=1;w2.__lk=orig.__lk;chroma=w2;window.chroma=w2;window.CKEY={detect,key2,cbcr};
 function ui(){if(typeof insp!=="function"||insp.__ck2)return;(window.INSP_AFTER=window.INSP_AFTER||[]).push(function(){let c=null;try{c=sel()}catch(e){}if(!c||c.type!=="media"||!c.p.key||c.p.keyCol==="luma")return;const el=document.querySelector("#insp");if(!el||el.querySelector("#ckMode"))return;
   const ck=el.querySelector("#ck");if(!ck)return;const host=ck.closest("label");if(!host)return;const P=c.p,m=P.keyMode||"classic";
   const sl=(k,lab,mn,mx,st,df)=>`<label>${lab}</label><input type="range" min="${mn}" max="${mx}" step="${st}" data-ck="${k}" value="${P[k]??df}">`;
   let h=`<div id="ckbox" style="border:1px solid #444;border-radius:8px;padding:6px;margin:4px 0"><label style="display:block">وضع الكروما <select id="ckMode" style="width:auto"><option value="classic" ${m==="classic"?"selected":""}>كلاسيك (القديم)</option><option value="auto" ${m==="auto"?"selected":""}>تلقائي (يكتشف اللون)</option><option value="manual" ${m==="manual"?"selected":""}>يدوي متقدم</option></select></label>`;
   if(m==="auto")h+=`<div style="margin:4px 0"><label>لون تختاره (اختياري، أي لون)</label><input type="color" data-ck="keyPick" value="${P.keyPick||P.__kfound||"#00ff00"}"> ${window.EyeDropper?'<button id="ckEye" class="btn">التقط من الشاشة</button>':""} <button id="ckClr" class="btn">اكتشاف من الحواف</button><br>اللون اللي اتكشف: <span id="ckSw" style="display:inline-block;width:18px;height:18px;vertical-align:middle;border:1px solid #888;background:${P.__kfound||"#888"}"></span> <small>${P.__kok===false?"مش لاقي خلفية واضحة على الحواف، استخدم اليدوي":"من حواف الصورة"}</small></div>`;
   if(m==="auto"||m==="manual"){
    if(m==="manual")h+=`<label>لون الخلفية</label><input type="color" data-ck="keyCol" value="${P.keyCol||"#00ff00"}"> ${window.EyeDropper?'<button id="ckEye" class="btn">التقط من الشاشة</button>':""}<br><button id="ckDet" class="btn">كشف تلقائي للون</button>`+sl("keyTol","الحساسية (tolerance)",.05,.9,.01,.35)+sl("keySoft","النعومة (softness)",0,.5,.01,.15);
    h+=sl("keyChoke","تقليص الحافة (choke) بكسل",0,6,1,0)+sl("keyFeather","تنعيم الحافة (feather) بكسل",0,6,1,0)+sl("keySpill","شيل انعكاس اللون (despill)",0,1,.05,.8)+sl("keyEdge","تنضيف ألوان الحافة",0,1,.05,1)}
   h+="</div>";host.insertAdjacentHTML("afterend",h);
   el.querySelector("#ckMode").onchange=e=>{snap();const v=e.target.value;if(v==="classic")delete P.keyMode;else{P.keyMode=v;if(v==="auto")cache.delete(P)}req();insp()};
   el.querySelectorAll("[data-ck]").forEach(i=>{i.oninput=()=>{P[i.dataset.ck]=i.type==="color"?i.value:parseFloat(i.value);if(i.dataset.ck==="keyPick")cache.delete(P);req()};i.onchange=()=>snap()});
   const det=el.querySelector("#ckDet");if(det)det.onclick=()=>{snap();P.keyMode="auto";cache.delete(P);req();setTimeout(()=>{if(P.__kok&&P.__kfound){P.keyCol=P.__kfound}P.keyMode="manual";req();insp()},150)};
   const ey=el.querySelector("#ckEye");if(ey)ey.onclick=async()=>{try{const r=await new EyeDropper().open();snap();if(P.keyMode==="auto"){P.keyPick=r.sRGBHex;cache.delete(P)}else P.keyCol=r.sRGBHex;req();insp()}catch(e){}};
   const cl=el.querySelector("#ckClr");if(cl)cl.onclick=()=>{snap();delete P.keyPick;cache.delete(P);req();insp()};
  });
  insp.__ck2=1;window.insp=insp}
 try{ui()}catch(e){console.error("ckey ui",e)}
 addEventListener("load",()=>{try{MODS.register("ckey2",{label:"كروما محسّن"})}catch(e){}});
 window.CKEY2=true;
})();
