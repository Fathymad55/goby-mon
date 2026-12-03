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
"uniform vec3 li,ga;",
"void main(){",
" vec4 s=texture2D(tx,v);vec3 o=s.rgb,c=o;",
" c*=pow(2.,ex);",                       // exposure (stops)
" c=(c-.5)*ct+.5;",                      // contrast
" c.r+=tp*.10;c.b-=tp*.10;",             // temperature warm/cool
" c.g+=tn*.09;c.r-=tn*.045;c.b-=tn*.045;",// tint green/magenta
" float l=dot(c,vec3(.2126,.7152,.0722));",// luma (Rec.709)
" c=mix(vec3(l),c,sa);",                 // saturation
" c=c*ga+li;",                           // gain + lift
" c=pow(max(c,0.),vec3(1./max(gm,.05)));",// gamma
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
let cv=null,g=null,prog=null,U={},tex=null,failed=false,src=null,sx=null;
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
  ["ex","ct","sa","tp","tn","gm","vg","vf","li","ga"].forEach(n=>U[n]=g.getUniformLocation(prog,n));
  tex=g.createTexture();g.bindTexture(g.TEXTURE_2D,tex);
  g.texParameteri(g.TEXTURE_2D,g.TEXTURE_WRAP_S,g.CLAMP_TO_EDGE);g.texParameteri(g.TEXTURE_2D,g.TEXTURE_WRAP_T,g.CLAMP_TO_EDGE);
  g.texParameteri(g.TEXTURE_2D,g.TEXTURE_MIN_FILTER,g.LINEAR);g.texParameteri(g.TEXTURE_2D,g.TEXTURE_MAG_FILTER,g.LINEAR);
  g.pixelStorei(g.UNPACK_PREMULTIPLY_ALPHA_WEBGL,false);
  src=document.createElement("canvas");sx=src.getContext("2d");
  return true;
 }catch(e){failed=true;try{console.warn("GRADE disabled:",e&&e.message)}catch(_){}return false}
}
function active(v,k){return v!==undefined&&Math.abs(v-(DEF[k]!==undefined?DEF[k]:0))>1e-6}
function has(gr){
 if(!gr||window.__gOff)return false;
 for(const k in DEF)if(active(gr[k],k))return true;
 return false;
}
// يرسم المصدر في كانفس بنفس مقاسه المعروض، يمرره على الشيدر، ويرجّع كانفس جاهز للرسم
function box(el,dw,dh,gr){
 if(!has(gr))return null;
 if(!setup())return null;
 const W=Math.max(2,Math.min(1440,Math.round(dw))),H=Math.max(2,Math.min(1440,Math.round(dh)));
 if(src.width!==W||src.height!==H){src.width=W;src.height=H}
 sx.setTransform(1,0,0,1,0,0);sx.clearRect(0,0,W,H);
 try{sx.drawImage(el,0,0,W,H)}catch(e){return null}
 return run(gr,W,H);
}
function run(gr,W,H){
 if(cv.width!==W||cv.height!==H){cv.width=W;cv.height=H}
 g.viewport(0,0,W,H);
 g.bindTexture(g.TEXTURE_2D,tex);
 try{g.texImage2D(g.TEXTURE_2D,0,g.RGBA,g.RGBA,g.UNSIGNED_BYTE,src)}catch(e){return null}
 g.uniform1f(U.ex,gr.ex||0);g.uniform1f(U.ct,gr.ct===undefined?1:gr.ct);g.uniform1f(U.sa,gr.sa===undefined?1:gr.sa);
 g.uniform1f(U.tp,gr.tp||0);g.uniform1f(U.tn,gr.tn||0);g.uniform1f(U.gm,gr.gm||1);
 g.uniform1f(U.vg,gr.vg||0);g.uniform1f(U.vf,.34);
 g.uniform3f(U.li,gr.li||0,gr.li||0,gr.li||0);g.uniform3f(U.ga,gr.ga===undefined?1:gr.ga,gr.ga===undefined?1:gr.ga,gr.ga===undefined?1:gr.ga);
 g.clearColor(0,0,0,0);g.clear(g.COLOR_BUFFER_BIT);
 g.drawArrays(g.TRIANGLE_STRIP,0,4);
 return cv;
}
window.GRADE={has,box,run,LOOKS,DEF,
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
  c=c.map(x=>Math.pow(Math.max(0,x),1/Math.max(gm,.05)));
  if(vg>0){const d=Math.hypot(1,1)/1.41421356;const t=Math.min(1,Math.max(0,(d-.34)/.45));c=c.map(x=>x*(1-vg*(t*t*(3-2*t))))}
  return c.map(x=>f(x));
 }};
})();
try{if(window.MODS)MODS.register("grade",{label:"تلوين سينمائي",wake:()=>{window.GRADE&&GRADE.ok()}})}catch(e){}
