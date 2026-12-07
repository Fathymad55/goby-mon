/* ============================================================
   Goby mon — ENP CINEMATIC COLOR ENGINE  (grade.js)
   تلوين حقيقي بالـWebGL على مستوى البكسل لكل كليب.
   مش فلتر CSS ومش صورة جاهزة: كل شيدر بيتحسب لكل بكسل
   (تعريض، تباين، تشبع، حرارة، صبغة، جاما، رفع الظلال، قوة الإضاءة، فينييت).
   الأصل ما بيتغيّرش: الإعدادات بتتحفظ على الكليب وبتتطبق في المعاينة والتصدير.
   ============================================================ */
(function(){
const VS="attribute vec2 a;varying vec2 v;void main(){v=a*.5+.5;gl_Position=vec4(a,0.,1.);}";
const FS=[
"precision highp float;varying vec2 v;",
"uniform sampler2D tx;",
"uniform float ex,ct,sa,tp,tn,gm,vg,vf;",
"uniform vec3 li,ga,gc,lf,gn;",
"uniform sampler2D crv;",
"uniform sampler2D lut;",
"uniform float mkOn,mkType,mkX,mkY,mkW,mkH,mkF,mkInv,mkAmt;",
"uniform sampler2D mktx;",
"uniform float lutOn,lutN,lutAmt;",
"uniform float con;",
"vec3 lutSample(vec3 c){",
" c=clamp(c,0.,1.);",
" float n=lutN;",
" float slice=1.0/n;",
" float pix=slice/n;",
" float inner=pix*(n-1.0);",
" float z0=floor(c.b*(n-1.0));",
" float z1=min(z0+1.0,n-1.0);",
" float xo=pix*0.5+c.r*inner;",
" float y=(c.g*(n-1.0)+0.5)/n;",
" vec3 t0=texture2D(lut,vec2(xo+z0*slice,y)).rgb;",
" vec3 t1=texture2D(lut,vec2(xo+z1*slice,y)).rgb;",
" return mix(t0,t1,c.b*(n-1.0)-z0);",
"}",
"void main(){",
" vec4 s=texture2D(tx,v);vec3 o=s.rgb,c=o;",
" c*=pow(2.,ex);",                       // exposure (stops)
" c=(c-.5)*ct+.5;",                      // contrast
" c.r+=tp*.10;c.b-=tp*.10;",             // temperature warm/cool
" c.g+=tn*.09;c.r-=tn*.045;c.b-=tn*.045;",// tint green/magenta
" float l=dot(c,vec3(.2126,.7152,.0722));",// luma (Rec.709)
" c=mix(vec3(l),c,sa);",                 // saturation
" c=c*ga+li;",                           // gain + lift (scalar + wheels)
" c=c*gn+lf;",                           // per-channel gain/lift from wheels
" c=pow(max(c,0.),vec3(1./max(gm,.05)));",// gamma
" c=pow(max(c,0.),1./max(gc,vec3(.05)));",// per-channel gamma from wheels
" if(con>0.5){",
"  float l=dot(c,vec3(.2126,.7152,.0722));",
"  float nl=texture2D(crv,vec2(clamp(l,0.,1.),.5)).a;",
"  vec3 cc=vec3(texture2D(crv,vec2(clamp(c.r,0.,1.),.5)).r,texture2D(crv,vec2(clamp(c.g,0.,1.),.5)).g,texture2D(crv,vec2(clamp(c.b,0.,1.),.5)).b);",
"  if(nl>.001)cc*=nl/max(l,.001);",
"  c=cc;",
" }",
" if(lutOn>0.5){c=mix(c,lutSample(c),lutAmt);}",
" if(mkOn>0.5){",
"  float mv=1.0;",
"  vec2 q=v-vec2(mkX,1.0-mkY);",
"  if(mkType<0.5){",
"   vec2 e=vec2(max(mkW,0.001)*0.5,max(mkH,0.001)*0.5);",
"   vec2 dd=abs(q)/e;",
"   float inside=max(dd.x,dd.y);",
"   mv=1.0-smoothstep(1.0-max(mkF,0.001),1.0,inside);",
"  }else if(mkType<1.5){",
"   float rr=length(q/vec2(max(mkW,0.001)*0.5,max(mkH,0.001)*0.5));",
"   mv=1.0-smoothstep(1.0-max(mkF,0.001),1.0,rr);",
"  }else{",
"   mv=texture2D(mktx,vec2(v.x,1.0-v.y)).r;",
"  }",
"  if(mkInv>0.5)mv=1.0-mv;",
"  c=mix(o,c,clamp(mv*mkAmt,0.0,1.0));",
" }",
" vec2 d=(v-.5)*2.;float r=length(d)/1.41421356;",
" c*=1.-vg*smoothstep(vf,vf+.45,r);",    // vignette
" gl_FragColor=vec4(clamp(c,0.,1.),s.a);",
"}"].join("\n");

const DEF={ex:0,ct:1,sa:1,tp:0,tn:0,gm:1,li:0,ga:1,vg:0};
const LOOKS=[
 ["سينمائي",{ex:.06,ct:1.14,sa:1.06,tp:-.06,li:-.015,ga:1.04,vg:.22}],
 ["تيل أورانج",{ct:1.12,sa:1.12,tp:-.22,tn:.06,li:-.025,ga:1.05,vg:.18}],
 ["دافئ",{tp:.28,ct:1.05,sa:1.1,ex:.03}],
 ["بارد",{tp:-.28,tn:-.06,ct:1.06,sa:1.02}],
 ["نوار",{sa:0,ct:1.3,ex:.05,vg:.34,ga:.98}],
 ["فينتاج",{sa:.78,tp:.16,li:.05,ga:.94,ct:.94,vg:.28}],
 ["درامي",{ct:1.34,ex:-.1,sa:.94,vg:.4,li:-.02}],
 ["حلمي",{sa:1.02,li:.06,ga:.96,ct:.92,vg:.16,gm:1.12}],
 ["طبيعي",{}]
];
let cv=null,g=null,prog=null,U={},tex=null,failed=false,src=null,sx=null,ctex=null,ckey='',ltex=null,lkey='',mtex=null,mkey='';
function setup(){
 if(g||failed)return !!g;
 try{
  cv=document.createElement("canvas");cv.width=cv.height=2;
  g=cv.getContext("webgl",{premultipliedAlpha:true,preserveDrawingBuffer:true,alpha:true})||cv.getContext("experimental-webgl");
  if(!g)throw new Error("no webgl");
  const sh=(t,s)=>{const o=g.createShader(t);g.shaderSource(o,s);g.compileShader(o);if(!g.getShaderParameter(o,g.COMPILE_STATUS))throw new Error(g.getShaderInfoLog(o));return o};
  prog=g.createProgram();g.attachShader(prog,sh(g.VERTEX_SHADER,VS));g.attachShader(prog,sh(g.FRAGMENT_SHADER,FS));g.linkProgram(prog);
  if(!g.getProgramParameter(prog,g.LINK_STATUS))throw new Error(g.getProgramInfoLog(prog));
  g.useProgram(prog);
  const b=g.createBuffer();g.bindBuffer(g.ARRAY_BUFFER,b);g.bufferData(g.ARRAY_BUFFER,new Float32Array([-1,-1,1,-1,-1,1,1,1]),g.STATIC_DRAW);
  const a=g.getAttribLocation(prog,"a");g.enableVertexAttribArray(a);g.vertexAttribPointer(a,2,g.FLOAT,false,0,0);
  ["ex","ct","sa","tp","tn","gm","vg","vf","li","ga","lf","gn","gc","crv","con","lut","lutOn","lutN","lutAmt","mkOn","mkType","mkX","mkY","mkW","mkH","mkF","mkInv","mkAmt","mktx"].forEach(n=>U[n]=g.getUniformLocation(prog,n));
  tex=g.createTexture();g.bindTexture(g.TEXTURE_2D,tex);
  g.texParameteri(g.TEXTURE_2D,g.TEXTURE_WRAP_S,g.CLAMP_TO_EDGE);g.texParameteri(g.TEXTURE_2D,g.TEXTURE_WRAP_T,g.CLAMP_TO_EDGE);
  g.texParameteri(g.TEXTURE_2D,g.TEXTURE_MIN_FILTER,g.LINEAR);g.texParameteri(g.TEXTURE_2D,g.TEXTURE_MAG_FILTER,g.LINEAR);
  g.pixelStorei(g.UNPACK_PREMULTIPLY_ALPHA_WEBGL,false);
  ctex=g.createTexture();g.bindTexture(g.TEXTURE_2D,ctex);
  g.texParameteri(g.TEXTURE_2D,g.TEXTURE_WRAP_S,g.CLAMP_TO_EDGE);g.texParameteri(g.TEXTURE_2D,g.TEXTURE_WRAP_T,g.CLAMP_TO_EDGE);
  g.texParameteri(g.TEXTURE_2D,g.TEXTURE_MIN_FILTER,g.LINEAR);g.texParameteri(g.TEXTURE_2D,g.TEXTURE_MAG_FILTER,g.LINEAR);
  g.texImage2D(g.TEXTURE_2D,0,g.RGBA,256,1,0,g.RGBA,g.UNSIGNED_BYTE,new Uint8Array(256*4));
  ltex=g.createTexture();g.activeTexture(g.TEXTURE2);g.bindTexture(g.TEXTURE_2D,ltex);
  g.texParameteri(g.TEXTURE_2D,g.TEXTURE_WRAP_S,g.CLAMP_TO_EDGE);g.texParameteri(g.TEXTURE_2D,g.TEXTURE_WRAP_T,g.CLAMP_TO_EDGE);
  g.texParameteri(g.TEXTURE_2D,g.TEXTURE_MIN_FILTER,g.LINEAR);g.texParameteri(g.TEXTURE_2D,g.TEXTURE_MAG_FILTER,g.LINEAR);
  g.texImage2D(g.TEXTURE_2D,0,g.RGBA,2,2,0,g.RGBA,g.UNSIGNED_BYTE,new Uint8Array(16).fill(255));
  g.activeTexture(g.TEXTURE0);
  src=document.createElement("canvas");sx=src.getContext("2d");
  return true;
 }catch(e){failed=true;try{console.warn("GRADE disabled:",e&&e.message)}catch(_){}return false}
}
// ===== LUT (.CUBE) =====
const LUTS={};
const LUTKEY="goby.luts.v1";
function b64(u8){let s2="";for(let i=0;i<u8.length;i++)s2+=String.fromCharCode(u8[i]);return btoa(s2)}
function unb64(b){const s2=atob(b),u=new Uint8Array(s2.length);for(let i=0;i<s2.length;i++)u[i]=s2.charCodeAt(i);return u}
function lutSave(){
 try{const o={};for(const k in LUTS)o[k]={n:LUTS[k].n,d:b64(LUTS[k].data)};localStorage.setItem(LUTKEY,JSON.stringify(o))}catch(e){}
}
function lutLoad(){
 try{const o=JSON.parse(localStorage.getItem(LUTKEY)||"{}");
  for(const k in o){try{LUTS[k]={n:o[k].n,data:unb64(o[k].d)}}catch(e){}}}catch(e){}
}
function parseCUBE(txt,name){
 const lines=String(txt).split(/\r?\n/);
 let n=0,vals=[],dmin=[0,0,0],dmax=[1,1,1],is1d=0;
 for(const ln of lines){
  const s2=ln.trim();if(!s2||s2[0]==="#"||s2[0]==="T")continue;
  const u=s2.toUpperCase();
  if(u.startsWith("LUT_3D_SIZE")){n=parseInt(s2.split(/\s+/)[1],10);continue}
  if(u.startsWith("LUT_1D_SIZE")){is1d=parseInt(s2.split(/\s+/)[1],10);continue}
  if(u.startsWith("DOMAIN_MIN")){dmin=s2.split(/\s+/).slice(1).map(Number);continue}
  if(u.startsWith("DOMAIN_MAX")){dmax=s2.split(/\s+/).slice(1).map(Number);continue}
  if(/^[-+\d.eE]/.test(s2)){const p3=s2.split(/\s+/).map(Number);if(p3.length>=3&&p3.every(v=>isFinite(v)))vals.push(p3[0],p3[1],p3[2])}
 }
 if(is1d&&!n)throw new Error("LUT_1D غير مدعوم — استخدم LUT_3D_SIZE");
 if(!n||n<2||n>65)throw new Error("حجم LUT غير مدعوم ("+n+")");
 if(vals.length<n*n*n*3)throw new Error("بيانات LUT ناقصة");
 const data=new Uint8Array(n*n*n*3);
 const span=[dmax[0]-dmin[0]||1,dmax[1]-dmin[1]||1,dmax[2]-dmin[2]||1];
 for(let i=0;i<n*n*n;i++){
  for(let ch=0;ch<3;ch++){
   let v=(vals[i*3+ch]-dmin[ch])/span[ch];
   data[i*3+ch]=Math.max(0,Math.min(255,Math.round(v*255)));
  }}
 return {n,data};
}
function uploadLUT(name){
 const L=LUTS[name];if(!L)return false;
 const key=name+":"+L.n;if(key===lkey)return true;lkey=key;
 const n=L.n,W=n*n,H=n,buf=new Uint8Array(W*H*4);
 for(let b=0;b<n;b++)for(let gg=0;gg<n;gg++)for(let r=0;r<n;r++){
  const i=(r+gg*n+b*n*n)*3,px=((b*n+r)+gg*W)*4;
  buf[px]=L.data[i];buf[px+1]=L.data[i+1];buf[px+2]=L.data[i+2];buf[px+3]=255;
 }
 g.activeTexture(g.TEXTURE2);g.bindTexture(g.TEXTURE_2D,ltex);
 g.texImage2D(g.TEXTURE_2D,0,g.RGBA,W,H,0,g.RGBA,g.UNSIGNED_BYTE,buf);
 g.activeTexture(g.TEXTURE0);
 return true;
}
function maskActive(gr){const m=gr&&gr.mask;
 if(!m||!m.type||m.type==="none")return false;
 if(m.type==="subject"&&!m._m)return false;
 return (m.amt===undefined?1:m.amt)>0.001}
function lutActive(gr){return !!(gr&&gr.lut&&LUTS[gr.lut.name]&&(gr.lut.amt===undefined?1:gr.lut.amt)>0.001)}
// منحنى ناعم (monotone cubic) → جدول 256 قيمة
function curveLUT(pts){
 const p=(pts&&pts.length>1?pts:[[0,0],[1,1]]).slice().sort((a,b)=>a[0]-b[0]);
 const n=p.length,xs=p.map(q=>q[0]),ys=p.map(q=>q[1]);
 const d=[],m=[];
 for(let i=0;i<n-1;i++){const h=Math.max(1e-6,xs[i+1]-xs[i]);d.push((ys[i+1]-ys[i])/h)}
 m[0]=d[0];m[n-1]=d[n-2];
 for(let i=1;i<n-1;i++)m[i]=(d[i-1]+d[i])/2;
 for(let i=0;i<n-1;i++){if(d[i]===0){m[i]=0;m[i+1]=0;continue}
  const a=m[i]/d[i],b=m[i+1]/d[i],h=a*a+b*b;
  if(h>9){const t=3/Math.sqrt(h);m[i]=t*a*d[i];m[i+1]=t*b*d[i]}}
 const out=new Uint8Array(256);
 for(let i=0;i<256;i++){
  const x=i/255;let y=x;
  if(x<=xs[0])y=ys[0];else if(x>=xs[n-1])y=ys[n-1];
  else{let k=0;while(k<n-2&&x>xs[k+1])k++;
   const h=xs[k+1]-xs[k],t=(x-xs[k])/h,t2=t*t,t3=t2*t;
   y=(2*t3-3*t2+1)*ys[k]+(t3-2*t2+t)*h*m[k]+(-2*t3+3*t2)*ys[k+1]+(t3-t2)*h*m[k+1]}
  out[i]=Math.max(0,Math.min(255,Math.round(y*255)));
 }
 return out;
}
function curvesActive(cv2){
 if(!cv2)return false;
 for(const k of ["m","r","g","b"]){const p=cv2[k];if(p&&p.length>2)return true;if(p&&p.length===2&&(Math.abs(p[0][0])>1e-4||Math.abs(p[0][1])>1e-4||Math.abs(p[1][0]-1)>1e-4||Math.abs(p[1][1]-1)>1e-4))return true}
 return false;
}
function uploadCurves(cv2){
 const key=JSON.stringify(cv2||{});
 if(key===ckey)return;
 ckey=key;
 const L={m:curveLUT(cv2&&cv2.m),r:curveLUT(cv2&&cv2.r),g:curveLUT(cv2&&cv2.g),b:curveLUT(cv2&&cv2.b)};
 const buf=new Uint8Array(256*4);
 for(let i=0;i<256;i++){buf[i*4]=L.r[i];buf[i*4+1]=L.g[i];buf[i*4+2]=L.b[i];buf[i*4+3]=L.m[i]}
 g.activeTexture(g.TEXTURE1);
 g.bindTexture(g.TEXTURE_2D,ctex);
 g.texImage2D(g.TEXTURE_2D,0,g.RGBA,256,1,0,g.RGBA,g.UNSIGNED_BYTE,buf);
 g.activeTexture(g.TEXTURE0);
}
function active(v,k){return v!==undefined&&Math.abs(v-(DEF[k]!==undefined?DEF[k]:0))>1e-6}
// عجلة لون: (x,y) من -1 لـ1 → إزاحة في RGB (x = أحمر/أزرق، y = أخضر/ماجنتا)
function wheelVec(w,k){
 if(!w)return [0,0,0];
 const x=Math.max(-1,Math.min(1,w[0]||0)),y=Math.max(-1,Math.min(1,w[1]||0));
 const r=x*k, b=-x*k, g=y*k*.85;
 return [r-g*.5, g, b-g*.5];
}
function wheelActive(w){return !!w&&(Math.abs(w[0]||0)>1e-4||Math.abs(w[1]||0)>1e-4)}
function has(gr){
 if(!gr||window.__gOff)return false;
 for(const k in DEF)if(active(gr[k],k))return true;
 if(wheelActive(gr.wl)||wheelActive(gr.wm)||wheelActive(gr.wh))return true;
 if(curvesActive(gr.curves))return true;
 if(lutActive(gr))return true;
 if(maskActive(gr))return true;
 return false;
}
// يرسم المصدر في كانفس بنفس مقاسه المعروض، يمرره على الشيدر، ويرجّع كانفس جاهز للرسم
function box(el,dw,dh,gr){
 if(!has(gr))return null;
 if(!setup())return null;
 const W=Math.max(2,Math.min(2560,Math.round(dw))),H=Math.max(2,Math.min(2560,Math.round(dh)));
 if(src.width!==W||src.height!==H){src.width=W;src.height=H}
 sx.setTransform(1,0,0,1,0,0);sx.clearRect(0,0,W,H);
 try{sx.drawImage(el,0,0,W,H)}catch(e){return null}
 return run(gr,W,H);
}
function run(gr,W,H){
 if(cv.width!==W||cv.height!==H){cv.width=W;cv.height=H}
 g.viewport(0,0,W,H);
 g.bindTexture(g.TEXTURE_2D,tex);
 g.pixelStorei(g.UNPACK_FLIP_Y_WEBGL,true);
 try{g.texImage2D(g.TEXTURE_2D,0,g.RGBA,g.RGBA,g.UNSIGNED_BYTE,src)}catch(e){g.pixelStorei(g.UNPACK_FLIP_Y_WEBGL,false);return null}
 g.pixelStorei(g.UNPACK_FLIP_Y_WEBGL,false);
 g.uniform1f(U.ex,gr.ex||0);g.uniform1f(U.ct,gr.ct===undefined?1:gr.ct);g.uniform1f(U.sa,gr.sa===undefined?1:gr.sa);
 g.uniform1f(U.tp,gr.tp||0);g.uniform1f(U.tn,gr.tn||0);g.uniform1f(U.gm,gr.gm||1);
 const con=curvesActive(gr.curves);
 if(con){uploadCurves(gr.curves);g.uniform1i(U.crv,1)}
 const lOn=lutActive(gr)&&uploadLUT(gr.lut.name);
 g.uniform1f(U.lutOn,lOn?1:0);
 if(lOn){g.uniform1i(U.lut,2);g.uniform1f(U.lutN,LUTS[gr.lut.name].n);g.uniform1f(U.lutAmt,gr.lut.amt===undefined?1:gr.lut.amt)}
 g.uniform1f(U.con,con?1:0);
 const mk=gr.mask||{},mOn=maskActive(gr);
 g.uniform1f(U.mkOn,mOn?1:0);
 if(mOn){
  const isSubj=mk.type==="subject"&&mk._m;
  g.uniform1f(U.mkType,mk.type==="subject"?2:(mk.type==="ellipse"?1:0));
  if(isSubj){
   if(!mtex){mtex=g.createTexture()}
   g.activeTexture(g.TEXTURE3);g.bindTexture(g.TEXTURE_2D,mtex);
   g.pixelStorei(g.UNPACK_FLIP_Y_WEBGL,false);
   try{g.texImage2D(g.TEXTURE_2D,0,g.RGBA,g.RGBA,g.UNSIGNED_BYTE,mk._m)}catch(e){}
   g.texParameteri(g.TEXTURE_2D,g.TEXTURE_MIN_FILTER,g.LINEAR);g.texParameteri(g.TEXTURE_2D,g.TEXTURE_MAG_FILTER,g.LINEAR);
   g.texParameteri(g.TEXTURE_2D,g.TEXTURE_WRAP_S,g.CLAMP_TO_EDGE);g.texParameteri(g.TEXTURE_2D,g.TEXTURE_WRAP_T,g.CLAMP_TO_EDGE);
   g.uniform1i(U.mktx,3);
   g.activeTexture(g.TEXTURE0);
  }
  g.uniform1f(U.mkX,mk.x===undefined?.5:mk.x);g.uniform1f(U.mkY,mk.y===undefined?.5:mk.y);
  g.uniform1f(U.mkW,mk.w===undefined?.6:mk.w);g.uniform1f(U.mkH,mk.h===undefined?.6:mk.h);
  g.uniform1f(U.mkF,mk.feather===undefined?.12:mk.feather);
  g.uniform1f(U.mkInv,mk.inv?1:0);g.uniform1f(U.mkAmt,mk.amt===undefined?1:mk.amt);
 }
 g.uniform1f(U.vg,gr.vg||0);g.uniform1f(U.vf,.34);
 g.uniform3f(U.li,gr.li||0,gr.li||0,gr.li||0);g.uniform3f(U.ga,gr.ga===undefined?1:gr.ga,gr.ga===undefined?1:gr.ga,gr.ga===undefined?1:gr.ga);
 const wl=wheelVec(gr.wl,.14),wm=wheelVec(gr.wm,.14),wh=wheelVec(gr.wh,.20);
 g.uniform3f(U.lf,wl[0],wl[1],wl[2]);
 g.uniform3f(U.gn,1+wh[0],1+wh[1],1+wh[2]);
 g.uniform3f(U.gc,1+wm[0],1+wm[1],1+wm[2]);
 g.clearColor(0,0,0,0);g.clear(g.COLOR_BUFFER_BIT);
 g.drawArrays(g.TRIANGLE_STRIP,0,4);
 return cv;
}
function drawWheel(cv2,w){
 const c=cv2.getContext("2d"),W=cv2.width,H=cv2.height,cx=W/2,cy=H/2,R=W/2-3;
 c.clearRect(0,0,W,H);
 const gr=c.createRadialGradient(cx,cy,0,cx,cy,R);
 gr.addColorStop(0,"#1c1d21");gr.addColorStop(.72,"#1c1d21");gr.addColorStop(1,"#2a2b31");
 c.fillStyle=gr;c.beginPath();c.arc(cx,cy,R,0,7);c.fill();
 for(let i=0;i<72;i++){const a=i/72*Math.PI*2;c.beginPath();c.arc(cx,cy,R-2.5,a,a+.075);c.strokeStyle="hsl("+Math.round(i/72*360)+",70%,55%)";c.lineWidth=4;c.stroke()}
 c.strokeStyle="#3a3b42";c.lineWidth=1;c.beginPath();c.moveTo(cx-R+6,cy);c.lineTo(cx+R-6,cy);c.moveTo(cx,cy-R+6);c.lineTo(cx,cy+R-6);c.stroke();
 const x=(w&&w[0])||0,y=(w&&w[1])||0;
 c.beginPath();c.arc(cx+x*(R-7),cy-y*(R-7),4.5,0,7);c.fillStyle="#e7e8ec";c.fill();c.strokeStyle="#000";c.lineWidth=1;c.stroke();
}
function drawCurve(canvas,curves,ch){
 const c=canvas.getContext("2d"),W=canvas.width,H=canvas.height,pad=6;
 c.clearRect(0,0,W,H);
 c.fillStyle="#111216";c.fillRect(0,0,W,H);
 c.strokeStyle="#26272c";c.lineWidth=1;
 for(let i=1;i<4;i++){const gx=pad+(W-2*pad)*i/4,gy=pad+(H-2*pad)*i/4;
  c.beginPath();c.moveTo(gx,pad);c.lineTo(gx,H-pad);c.moveTo(pad,gy);c.lineTo(W-pad,gy);c.stroke()}
 c.strokeStyle="#33343a";c.beginPath();c.moveTo(pad,H-pad);c.lineTo(W-pad,pad);c.stroke();
 const pts=(curves&&curves[ch])||[[0,0],[1,1]];
 const lut=curveLUT(pts);
 const col=ch==="r"?"#ff5d6c":ch==="g"?"#3fd9b4":ch==="b"?"#6c9bff":"#e7e8ec";
 c.strokeStyle=col;c.lineWidth=1.6;c.beginPath();
 for(let i=0;i<256;i++){const x=pad+(W-2*pad)*(i/255),y=H-pad-(H-2*pad)*(lut[i]/255);i?c.lineTo(x,y):c.moveTo(x,y)}
 c.stroke();
 for(const p of pts){const x=pad+(W-2*pad)*Math.max(0,Math.min(1,p[0])),y=H-pad-(H-2*pad)*Math.max(0,Math.min(1,p[1]));
  c.beginPath();c.arc(x,y,3.6,0,7);c.fillStyle="#e7e8ec";c.fill();c.strokeStyle="#000";c.lineWidth=1;c.stroke()}
}
const STC=document.createElement("canvas");STC.width=64;STC.height=36;
function stats(el){
 const t=STC.getContext("2d",{willReadFrequently:true});
 try{t.clearRect(0,0,64,36);t.drawImage(el,0,0,64,36)}catch(e){return null}
 const d=t.getImageData(0,0,64,36).data;let r=0,g2=0,b=0,n=0;
 for(let i=0;i<d.length;i+=4){if(d[i+3]<8)continue;r+=d[i];g2+=d[i+1];b+=d[i+2];n++}
 if(!n)return null;
 r/=n;g2/=n;b/=n;
 return {r:r/255,g:g2/255,b:b/255,l:(.2126*r+.7152*g2+.0722*b)/255};
}
function matchCurves(cur,ref){
 if(!cur||!ref)return null;
 const mk=(m,t)=>{const a=Math.max(.02,Math.min(.98,m)),b2=Math.max(0,Math.min(1,t));return [[0,0],[+a.toFixed(4),+b2.toFixed(4)],[1,1]]};
 return {r:mk(cur.r,ref.r),g:mk(cur.g,ref.g),b:mk(cur.b,ref.b)};
}
window.GRADE={has,box,run,LOOKS,DEF,stats,matchCurves,LUTS,parseCUBE,lutSave,lutLoad,uploadLUT,lutActive,wheelVec,drawWheel,drawCurve,curveLUT,curvesActive,
 ok:()=>!!(setup()&&!failed),
 // تقييم رياضي للمعادلة على لون واحد (يستخدمه الاختبار الآلي)
 evalColor(r,gg,b,gr){
  const f=(x,n)=>Math.min(1,Math.max(0,x));
  let c=[r,gg,b];const ex=gr.ex||0,ct=gr.ct===undefined?1:gr.ct,sa=gr.sa===undefined?1:gr.sa,tp=gr.tp||0,tn=gr.tn||0,gm=gr.gm||1,vg=gr.vg||0,li=gr.li||0,ga=gr.ga===undefined?1:gr.ga;
  c=c.map(x=>x*Math.pow(2,ex));
  c=c.map(x=>(x-.5)*ct+.5);
  c[0]+=tp*.10;c[2]-=tp*.10;c[1]+=tn*.09;c[0]-=tn*.045;c[2]-=tn*.045;
  const l=.2126*c[0]+.7152*c[1]+.0722*c[2];
  c=c.map(x=>l+(x-l)*sa);
  c=c.map(x=>x*ga+li);
  const wl=wheelVec(gr.wl,.14),wm=wheelVec(gr.wm,.14),wh=wheelVec(gr.wh,.20);
  c=c.map((x,i)=>x*(1+wh[i])+wl[i]);
  c=c.map((x,i)=>Math.pow(Math.max(0,x),1/Math.max(1+wm[i],.05)));
  c=c.map(x=>Math.pow(Math.max(0,x),1/Math.max(gm,.05)));
  if(vg>0){const d=Math.hypot(1,1)/1.41421356;const t=Math.min(1,Math.max(0,(d-.34)/.45));c=c.map(x=>x*(1-vg*(t*t*(3-2*t))))}
  return c.map(x=>f(x));
 }};
})();
try{lutLoad()}catch(e){}
try{if(window.MODS)MODS.register("grade",{label:"تلوين سينمائي",wake:()=>{window.GRADE&&GRADE.ok()}})}catch(e){}
