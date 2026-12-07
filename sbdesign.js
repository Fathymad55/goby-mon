/* sbdesign.js — طبقة تصميم مشتركة لكل الأدوات والمشاهد.
   كل حاجة بتتوصف كعناصر (items) في مشهد واحد وبتترسم على كانفس 2D:
   أشكال ومسارات وSVG، تدرجات وخامات وpatterns، clip وmask، فلاتر (blur/ظل/glow/noise/displacement)،
   طبقات وترتيب وblend modes وشفافية، نص عربي RTL، منظور وdepth، فرشاة وتعبئة، ونظام prefab.
   كل الدوال متزامنة وبترسم على نفس الكانفس، فالمعاينة والتصدير والـAPK بيمشوا من نفس المسار. */
window.SBD=(()=>{
 const TAU=Math.PI*2;
 const PRE={};
 const num=v=>typeof v==="number"?v:parseFloat(v)||0;

 /* ---------- ألوان/تدرجات/خامات ---------- */
 function resolve(f,c,W,H){
  if(f==null)return null;
  if(typeof f==="string")return f;
  if(f.grad==="lin"){const g=c.createLinearGradient(num(f.x0)*W,num(f.y0)*H,num(f.x1)*W,num(f.y1)*H);
   (f.stops||[]).forEach(s=>g.addColorStop(Math.max(0,Math.min(1,s[0])),s[1]));return g}
  if(f.grad==="radial"){const g=c.createRadialGradient(num(f.x0)*W,num(f.y0)*H,num(f.r0)*W,num(f.x1)*W,num(f.y1)*H,num(f.r1)*W);
   (f.stops||[]).forEach(s=>g.addColorStop(Math.max(0,Math.min(1,s[0])),s[1]));return g}
  if(f.pat)return pattern(c,f.pat,f.scale,f.rot);
  return "#000";
 }
 function pattern(c,key,scale,rot){
  const im=PRE[key];if(!im||!im.complete||!im.width)return null;
  try{const p=c.createPattern(im,"repeat");if(!p)return null;
   const s=scale==null?1:scale;
   if(p.setTransform&&window.DOMMatrix){const m=new DOMMatrix();m.a=s;m.d=s;if(rot)m.rotateSelf(rot);p.setTransform(m)}
   return p}catch(e){return null}
 }
 function img(key){return PRE[key]}
 function reg(key,url){const im=new Image();im.onload=()=>{try{req()}catch(e){}};im.src=url;PRE[key]=im;return im}

 /* ---------- هندسة ---------- */
 function pathOf(it,W,H){
  const p=new Path2D();
  const t=it.t;
  if(t==="rect")p.rect(num(it.x)*W,num(it.y)*H,num(it.w)*W,num(it.h)*H);
  else if(t==="rrect"){const x=num(it.x)*W,y=num(it.y)*H,w=num(it.w)*W,h=num(it.h)*H,r=Math.min(num(it.r)*W,w/2,h/2);
   p.moveTo(x+r,y);p.arcTo(x+w,y,x+w,y+h,r);p.arcTo(x+w,y+h,x,y+h,r);p.arcTo(x,y+h,x,y,r);p.arcTo(x,y,x+w,y,r);p.closePath()}
  else if(t==="circ"){p.arc(num(it.x)*W,num(it.y)*H,num(it.r)*W,0,TAU)}
  else if(t==="ellip")p.ellipse(num(it.x)*W,num(it.y)*H,num(it.rx)*W,num(it.ry)*H,it.rot||0,0,TAU);
  else if(t==="poly"||t==="line"){const pts=it.pts||[];if(!pts.length)return p;
   p.moveTo(num(pts[0][0])*W,num(pts[0][1])*H);
   for(let i=1;i<pts.length;i++)p.lineTo(num(pts[i][0])*W,num(pts[i][1])*H);
   if(t==="poly")p.closePath()}
  else if(t==="path"||t==="svg"){if(it.d){try{const q=new Path2D(it.d);return q}catch(e){}}}
  return p;
 }
 function applyStyle(c,it,W,H){
  if(it.fill!=null){const f=resolve(it.fill,c,W,H);if(f)c.fillStyle=f}
  if(it.stroke!=null){const s=resolve(it.stroke,c,W,H);if(s)c.strokeStyle=s;c.lineWidth=it.sw==null?1:num(it.sw)*W;
   c.lineCap=it.cap||"round";c.lineJoin=it.join||"round";c.setLineDash(it.dash||[])}
  if(it.alpha!=null)c.globalAlpha*=num(it.alpha);
  if(it.blend)c.globalCompositeOperation=it.blend;
 }
 function paint(c,it,W,H,fill,stroke){
  const p=pathOf(it,W,H);
  if(fill&&it.fill!=null){const f=resolve(it.fill,c,W,H);if(f){c.fillStyle=f;c.fill(p)}}
  if(stroke&&it.stroke!=null){const s=resolve(it.stroke,c,W,H);if(s){c.strokeStyle=s;c.lineWidth=it.sw==null?1:num(it.sw)*W;
   c.lineCap=it.cap||"round";c.lineJoin=it.join||"round";c.setLineDash(it.dash||[]);c.stroke(p)}}
  return p;
 }
 function filterStr(f){
  const a=[];
  if(f.blur)a.push("blur("+num(f.blur)+"px)");
  if(f.shadow)a.push("drop-shadow("+num(f.shadow[0])+"px "+num(f.shadow[1])+"px "+num(f.shadow[2])+"px "+f.shadow[3]+")");
  if(f.glow)a.push("drop-shadow(0 0 "+num(f.glow[1])+"px "+f.glow[0]+")");
  if(f.bright)a.push("brightness("+num(f.bright)+")");
  if(f.sat)a.push("saturate("+num(f.sat)+")");
  if(f.contrast)a.push("contrast("+num(f.contrast)+")");
  return a.join(" ")||"";
 }

 /* ---------- رسم عنصر ---------- */
 function item(c,it,W,H){
  if(it.vis===false)return;
  c.save();
  if(it.op!=null)c.globalAlpha=num(it.op);
  if(it.blend)c.globalCompositeOperation=it.blend;
  if(it.filter){const s=filterStr(it.filter);if(s)c.filter=s}
  if(it.clip){const cp=it.clip.t?pathOf(it.clip,W,H):(it.clip.d?pathOf(it.clip,W,H):null);if(cp)c.clip(cp)}
  const t=it.t;
  if(t==="path"||t==="svg"){
   c.save();c.scale(W,H);
   const p=pathOf(it,W,H);
   if(it.fill!=null){const f=resolve(it.fill,c,W,H);if(f){c.fillStyle=f;c.fill(p)}}
   if(it.stroke!=null){const st=resolve(it.stroke,c,W,H);if(st){c.strokeStyle=st;c.lineWidth=it.sw==null?.002:num(it.sw);
    c.lineCap=it.cap||"round";c.lineJoin=it.join||"round";c.stroke(p)}}
   c.restore();
  }
  else if(t==="rect"||t==="rrect"||t==="circ"||t==="ellip"||t==="poly")paint(c,it,W,H,true,true);
  else if(t==="line"){const p=pathOf(it,W,H);if(it.stroke!=null){const s=resolve(it.stroke,c,W,H);c.strokeStyle=s||"#000";
   c.lineWidth=it.sw==null?1:num(it.sw)*W;c.lineCap=it.cap||"round";c.lineJoin="round";c.setLineDash(it.dash||[]);c.stroke(p)}}
  else if(t==="text"){
   const sz=num(it.size)*H,fam=it.font||"CairoSB, Tajawal, sans-serif";
   c.font=(it.weight||700)+" "+sz+"px "+fam;
   c.direction=it.rtl===false?"ltr":"rtl";
   c.textAlign=it.align||"center";c.textBaseline=it.base||"middle";
   const f=resolve(it.fill,c,W,H);if(f)c.fillStyle=f;
   if(it.stroke!=null){const s=resolve(it.stroke,c,W,H);if(s){c.strokeStyle=s;c.lineWidth=num(it.sw)*W;c.strokeText(it.s,num(it.x)*W,num(it.y)*H)}}
   c.fillText(it.s,num(it.x)*W,num(it.y)*H);
  }
  else if(t==="img"||t==="tex"){
   const im=it.img?img(it.img):null;
   if(im&&im.complete&&im.width){
    if(t==="img")c.drawImage(im,num(it.x)*W,num(it.y)*H,num(it.w)*W,num(it.h)*H);
    else texQuad(c,im,[[num(it.q[0][0])*W,num(it.q[0][1])*H],[num(it.q[1][0])*W,num(it.q[1][1])*H],[num(it.q[2][0])*W,num(it.q[2][1])*H],[num(it.q[3][0])*W,num(it.q[3][1])*H]],it.tile||1,it.alpha==null?1:num(it.alpha),it.tint);
   }
  }
  else if(t==="brush"){brush(c,it,W,H)}
  else if(t==="noise"){noise(c,it,W,H)}
  else if(t==="group"){(it.items||[]).forEach(k=>item(c,k,W,H))}
  c.restore();
 }
 function scene(c,sc,W,H){
  const w=W||sc.w,h=H||sc.h;
  (sc.items||[]).forEach(it=>{try{item(c,it,w,h)}catch(e){}});
 }

 /* ---------- خامة على مستطيل بمنظور (strip mapping) ---------- */
 function texQuad(c,im,q,tile,alpha,tint){
  if(!im||!im.complete||!im.width)return;
  const tw=im.width,th=im.height;
  const N=Math.max(8,Math.min(160,Math.round(Math.abs(q[1][0]-q[0][0]))));
  c.save();if(alpha!=null)c.globalAlpha=alpha;
  for(let i=0;i<N;i++){
   const u0=i/N,u1=(i+1)/N;
   const x0=q[0][0]+(q[1][0]-q[0][0])*u0,x1=q[0][0]+(q[1][0]-q[0][0])*u1;
   const yT=q[0][1]+(q[1][1]-q[0][1])*u0,yT1=q[0][1]+(q[1][1]-q[0][1])*u1;
   const yB=q[3][1]+(q[2][1]-q[3][1])*u0;
   const su=((u0*(tile||1))%1)*tw,sw=Math.max(1,((u1-u0)*(tile||1))*tw);
   c.drawImage(im,su,0,Math.min(sw,tw-su),th,Math.min(x0,x1),Math.min(yT,yT1),Math.abs(x1-x0)+1,Math.abs(yB-yT));
  }
  if(tint){c.globalAlpha=(alpha==null?1:alpha)*.4;c.fillStyle=tint;
   c.beginPath();c.moveTo(q[0][0],q[0][1]);c.lineTo(q[1][0],q[1][1]);c.lineTo(q[2][0],q[2][1]);c.lineTo(q[3][0],q[3][1]);c.closePath();c.fill()}
  c.restore();
 }

 /* ---------- فرشاة حرة ---------- */
 function brush(c,it,W,H){
  const pts=it.pts||[];if(pts.length<2)return;
  const w0=num(it.w||.01)*W,col=it.col||"#000";
  c.strokeStyle=col;c.lineCap="round";c.lineJoin="round";c.fillStyle=col;
  for(let i=1;i<pts.length;i++){
   const a=pts[i-1],b=pts[i];
   const t=it.press?num(it.press[i]||1):1;
   c.lineWidth=Math.max(1,w0*t);
   c.beginPath();c.moveTo(num(a[0])*W,num(a[1])*H);c.lineTo(num(b[0])*W,num(b[1])*H);c.stroke();
  }
 }

 /* ---------- noise / displacement ---------- */
 function noise(c,it,W,H){
  const amt=num(it.amt==null?.06:it.amt),step=Math.max(1,it.step||2);
  let pat=NTILE;
  if(!pat){
   const n=128,t=document.createElement("canvas");t.width=t.height=n;
   const tc=t.getContext("2d"),d=tc.createImageData(n,n);
   for(let i=0;i<n*n;i++){const v=((Math.sin(i*12.9898)*43758.5453)%1+1)%1*255;
    d.data[i*4]=v;d.data[i*4+1]=v;d.data[i*4+2]=v;d.data[i*4+3]=255}
   tc.putImageData(d,0,0);NTILE=t;pat=c.createPattern(t,"repeat");
  } else pat=c.createPattern(NTILE,"repeat");
  c.save();c.globalAlpha=amt;c.globalCompositeOperation=it.blend||"overlay";
  c.fillStyle=pat;c.fillRect(0,0,W,H);c.restore();
 }
 let NTILE=null;
 function displace(srcCtx,x,y,w,h,amt){
  try{
   const d=srcCtx.getImageData(x,y,w,h),o=srcCtx.createImageData(w,h);
   for(let j=0;j<h;j++)for(let i=0;i<w;i++){
    const dx=Math.round(Math.sin((j+h)*.35)*amt),dy=Math.round(Math.sin((i+w)*.31)*amt);
    const si=(((j+dy+h)%h)*w+((i+dx+w)%w))*4,di=(j*w+i)*4;
    o.data[di]=d.data[si];o.data[di+1]=d.data[si+1];o.data[di+2]=d.data[si+2];o.data[di+3]=d.data[si+3];
   }
   srcCtx.putImageData(o,x,y);return true;
  }catch(e){return false}
 }

 /* ---------- نص: قياس بـ opentype لو متاح ---------- */
 let OT=null,OTFONT=null;
 function otLoad(url,cb){
  if(!window.opentype){cb&&cb(null);return}
  fetch(url).then(r=>r.arrayBuffer()).then(b=>{try{OTFONT=opentype.parse(b);OT=url;cb&&cb(OTFONT)}catch(e){cb&&cb(null)}}).catch(()=>cb&&cb(null));
 }
 function width(str,size,font){
  if(OTFONT&&(!font||/Cairo/i.test(font))){try{return OTFONT.getAdvanceWidth(str,size)}catch(e){}}
  const c=CACHE_CV.getContext("2d");
  c.font="700 "+size+"px "+(font||"CairoSB, sans-serif");
  return c.measureText(str).width;
 }
 function bbox(str,size,font){
  if(OTFONT){try{const bb=OTFONT.getPath(str,0,0,size).getBoundingBox();
   return {w:bb.x2-bb.x1,h:bb.y2-bb.y1,x1:bb.x1,y1:bb.y1,x2:bb.x2,y2:bb.y2}}catch(e){}}
  return {w:width(str,size,font),h:size*.72,x1:0,y1:-size*.72,x2:width(str,size,font),y2:0};
 }
 const CACHE_CV=document.createElement("canvas");

 /* ---------- SVG import ---------- */
 function svgImport(txt,map){
  const out=[];
  try{
   let doc=new DOMParser().parseFromString(txt,"image/svg+xml");
   let root=doc.documentElement;
   if(!root||root.tagName==="parsererror"||root.getElementsByTagName("parsererror").length){
    const fixed=txt.replace(/<svg\b/i,'<svg xmlns="http://www.w3.org/2000/svg"');
    doc=new DOMParser().parseFromString(fixed,"image/svg+xml");
    root=doc.documentElement;
    if(!root||root.tagName==="parsererror"||root.getElementsByTagName("parsererror").length)return out;
   }
   const vb=(root.getAttribute("viewBox")||"0 0 100 100").split(/[ ,]+/).map(Number);
   const sx=vb[2]||100,sy=vb[3]||100;
   const conv=el=>{
    const tag=el.tagName.toLowerCase();
    const g=k=>el.getAttribute(k);
    const fill=g("fill")||"#000",stroke=g("stroke"),sw=g("stroke-width");
    const nx=v=>v==null?0:parseFloat(v)/sx,ny=v=>v==null?0:parseFloat(v)/sy;
    if(tag==="rect")out.push({t:"rect",x:nx(g("x")),y:ny(g("y")),w:nx(g("width")),h:ny(g("height")),fill,stroke,sw:sw?parseFloat(sw)/sx:0});
    else if(tag==="circle")out.push({t:"circ",x:nx(g("cx")),y:ny(g("cy")),r:nx(g("r")),fill,stroke,sw:sw?parseFloat(sw)/sx:0});
    else if(tag==="ellipse")out.push({t:"ellip",x:nx(g("cx")),y:ny(g("cy")),rx:nx(g("rx")),ry:ny(g("ry")),fill,stroke,sw:sw?parseFloat(sw)/sx:0});
    else if(tag==="polygon"||tag==="polyline"){
     const pts=(g("points")||"").trim().split(/[\s,]+/).map(Number);const a=[];
     for(let i=0;i+1<pts.length;i+=2)a.push([pts[i]/sx,pts[i+1]/sy]);
     out.push({t:tag==="polygon"?"poly":"line",pts:a,fill:tag==="polygon"?fill:null,stroke:stroke||fill,sw:sw?parseFloat(sw)/sx:.01});
    }
    else if(tag==="path"){const d=g("d");if(d){
     const sc=d.replace(/(-?\d*\.?\d+)/g,(m)=>{const v=parseFloat(m);return String(v/sx)});
     out.push({t:"path",d:sc,fill,stroke,sw:sw?parseFloat(sw)/sx:0})}}
    else if(tag==="g"||tag==="svg"){[...el.children].forEach(conv)}
   };
   [...root.children].forEach(conv);
   if(map)out.forEach(o=>{for(const k in map){if(typeof o[k]==="number")o[k]=o[k]*map[k]+(map[k+"_o"]||0)}});
  }catch(e){}
  return out;
 }

 /* تحط مسار مستورد من SVG جوه مربع محدد (بيحوّل أزواج الإحداثيات) */
 function placePath(it,x,y,w,h){
  if(!it||!it.d)return it;
  let i=0;
  const d=it.d.replace(/-?\d*\.?\d+/g,m=>{const v=parseFloat(m);const r=(i%2===0)?x+v*w:y+v*h;i++;return String(r)});
  return Object.assign({},it,{d:d});
 }
 /* ---------- منظورش/إسقاط ---------- */
 function proj(f,cx,cy,EH){return (X,Y,Z)=>({x:cx+f*X/Z,y:cy-f*(Y-EH)/Z})}

 /* ---------- prefabs ---------- */
 const PREFABS={};
 function def(name,fn){PREFABS[name]=fn}
 function make(name,props){const f=PREFABS[name];return f?f(props||{}):[]}

 /* ---------- مشهد ---------- */
 function newScene(w,h){return {w:w,h:h,items:[],add(it){this.items.push(it);return it},
  group(it){this.items.push(Object.assign({t:"group"},it));return this.items[this.items.length-1]}}}

 return {reg,img,pattern,resolve,pathOf,paint,item,scene,newScene,texQuad,brush,noise,displace,placePath,
  width,bbox,otLoad,svgImport,proj,def,make,prefabs:PREFABS,filterStr};
})();
