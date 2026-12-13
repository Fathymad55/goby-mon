/* ==========================================================
   cpp3d-fx.js — 96 print/graphics effects for Goby mon, ported from
   cpp-3d-styles (#Print + #Graphics families). One WebGL2 program,
   12 kernels, 96 presets. Each preset reads an element's canvas and
   returns it restyled: it works on any layer or text, costs one
   fullscreen pass, and keeps the layer's alpha shape.
   Mount: <script src="cpp3d-fx.js"></script> after st-fxlib.js
   ========================================================== */
(function(){
 if(window.CPP3D) return;
 const PRESETS = [{"id":"c3:16","n":16,"name":"Hammered sunlight","k":"printgrid","ink":"#eab059","accent":"#c9f26d","scale":0.98,"fam":"Graphics"},{"id":"c3:33","n":33,"name":"Echo contours","k":"poster","ink":"#59d2ea","accent":"#6d7ef2","scale":1.17,"fam":"Graphics"},{"id":"c3:36","n":36,"name":"Moonlit mezzotint","k":"engrave","ink":"#ea7259","accent":"#f2e16d","scale":0.91,"fam":"Print"},{"id":"c3:71","n":71,"name":"Phosphor contouring","k":"blueprint","ink":"#5959ea","accent":"#c96df2","scale":0.91,"fam":"Graphics"},{"id":"c3:85","n":85,"name":"Anamorphic freight graphics","k":"poster","ink":"#5986ea","accent":"#a06df2","scale":0.91,"fam":"Graphics"},{"id":"c3:88","n":88,"name":"Ballpoint tangles","k":"printgrid","ink":"#5978ea","accent":"#ad6df2","scale":1.11,"fam":"Graphics"},{"id":"c3:92","n":92,"name":"Sunshade pictograms","k":"printgrid","ink":"#59eace","accent":"#6daef2","scale":0.91,"fam":"Graphics"},{"id":"c3:95","n":95,"name":"White correction pen","k":"blueprint","ink":"#ea6459","accent":"#f2d46d","scale":1.11,"fam":"Graphics"},{"id":"c3:102","n":102,"name":"Continuous vermilion contour","k":"duotone","ink":"#ead959","accent":"#a4f26d","scale":1.11,"fam":"Graphics"},{"id":"c3:106","n":106,"name":"Couture in negative space","k":"duotone","ink":"#ea9f59","accent":"#daf26d","scale":0.91,"fam":"Graphics"},{"id":"c3:123","n":123,"name":"Clocked colour proofs","k":"halftone","ink":"#598cea","accent":"#9a6df2","scale":1.11,"fam":"Print"},{"id":"c3:127","n":127,"name":"Constructivism","k":"newsprint","ink":"#ea7359","accent":"#f2e26d","scale":0.91,"fam":"Print"},{"id":"c3:131","n":131,"name":"Laundry negative","k":"engrave","ink":"#eac259","accent":"#b9f26d","scale":1.17,"fam":"Print"},{"id":"c3:134","n":134,"name":"Swiss International Typographic Style","k":"poster","ink":"#ea7f59","accent":"#f2ed6d","scale":0.91,"fam":"Graphics"},{"id":"c3:136","n":136,"name":"Cel shading","k":"printgrid","ink":"#ea8059","accent":"#f2ee6d","scale":1.04,"fam":"Graphics"},{"id":"c3:141","n":141,"name":"Flexographic air pillows","k":"halftone","ink":"#59eac7","accent":"#6db4f2","scale":0.91,"fam":"Print"},{"id":"c3:155","n":155,"name":"Tear strip illustration","k":"comic","ink":"#597dea","accent":"#a86df2","scale":0.91,"fam":"Print"},{"id":"c3:162","n":162,"name":"Confectionery in register","k":"duotone","ink":"#ea5975","accent":"#f2b06d","scale":0.91,"fam":"Graphics"},{"id":"c3:172","n":172,"name":"Lifted aquatint","k":"newsprint","ink":"#eaab59","accent":"#cef26d","scale":1.11,"fam":"Print"},{"id":"c3:175","n":175,"name":"Carbon transfer relief","k":"woodcut","ink":"#eaab59","accent":"#cef26d","scale":0.85,"fam":"Print"},{"id":"c3:197","n":197,"name":"Variable width race numerals","k":"poster","ink":"#ea7b59","accent":"#f2e96d","scale":0.91,"fam":"Graphics"},{"id":"c3:203","n":203,"name":"Travel-time terrain","k":"blueprint","ink":"#599eea","accent":"#8a6df2","scale":0.85,"fam":"Graphics"},{"id":"c3:211","n":211,"name":"Fluted slab serifs","k":"blueprint","ink":"#59cbea","accent":"#6d78f2","scale":0.91,"fam":"Graphics"},{"id":"c3:218","n":218,"name":"Monoline punctuation rigging","k":"duotone","ink":"#ea9e59","accent":"#daf26d","scale":0.91,"fam":"Graphics"},{"id":"c3:221","n":221,"name":"Swell cut engraving","k":"engrave","ink":"#eaa559","accent":"#d4f26d","scale":1.11,"fam":"Print"},{"id":"c3:224","n":224,"name":"Following cutaway","k":"printgrid","ink":"#ea7b59","accent":"#f2e96d","scale":0.85,"fam":"Graphics"},{"id":"c3:228","n":228,"name":"Drypoint burr","k":"engrave","ink":"#eaae59","accent":"#ccf26d","scale":1.11,"fam":"Print"},{"id":"c3:231","n":231,"name":"Exploded axial drawing","k":"blueprint","ink":"#59a8ea","accent":"#816df2","scale":0.85,"fam":"Graphics"},{"id":"c3:234","n":234,"name":"Voxel art animation","k":"duotone","ink":"#59d3ea","accent":"#6d80f2","scale":1.04,"fam":"Graphics"},{"id":"c3:235","n":235,"name":"Open bite etching","k":"engrave","ink":"#eadc59","accent":"#a1f26d","scale":1.11,"fam":"Print"},{"id":"c3:239","n":239,"name":"Psychedelic poster","k":"poster","ink":"#a959ea","accent":"#f26dd0","scale":0.91,"fam":"Graphics"},{"id":"c3:242","n":242,"name":"Roulette engraving","k":"engrave","ink":"#eab159","accent":"#c9f26d","scale":1.11,"fam":"Print"},{"id":"c3:260","n":260,"name":"Split chevron camouflage","k":"printgrid","ink":"#eaab59","accent":"#cef26d","scale":0.91,"fam":"Graphics"},{"id":"c3:277","n":277,"name":"Monotype ghost pull","k":"newsprint","ink":"#ea5963","accent":"#f2c06d","scale":1.11,"fam":"Print"},{"id":"c3:281","n":281,"name":"Magnetic flip signs","k":"poster","ink":"#eadb59","accent":"#a3f26d","scale":0.91,"fam":"Graphics"},{"id":"c3:284","n":284,"name":"Blind embossed white","k":"letterpress","ink":"#ea8d59","accent":"#eaf26d","scale":1.11,"fam":"Print"},{"id":"c3:291","n":291,"name":"Bridged stencil print","k":"halftone","ink":"#ea5f59","accent":"#f2d06d","scale":1.11,"fam":"Print"},{"id":"c3:298","n":298,"name":"Grease lithograph","k":"newsprint","ink":"#eab859","accent":"#c2f26d","scale":1.11,"fam":"Print"},{"id":"c3:305","n":305,"name":"Ukiyo-e woodblock printing","k":"woodcut","ink":"#ea9859","accent":"#dff26d","scale":1.11,"fam":"Print"},{"id":"c3:326","n":326,"name":"Brazilian cordel woodcut","k":"woodcut","ink":"#eac059","accent":"#bbf26d","scale":1.11,"fam":"Print"},{"id":"c3:372","n":372,"name":"Racquet string graphics","k":"printgrid","ink":"#59b9ea","accent":"#716df2","scale":0.91,"fam":"Graphics"},{"id":"c3:386","n":386,"name":"Banded pole graphics","k":"duotone","ink":"#eacf59","accent":"#adf26d","scale":0.91,"fam":"Graphics"},{"id":"c3:399","n":399,"name":"Braided sorting machine","k":"blueprint","ink":"#59afea","accent":"#7b6df2","scale":0.85,"fam":"Graphics"},{"id":"c3:417","n":417,"name":"Subtractive shadow printing","k":"halftone","ink":"#eaa359","accent":"#d5f26d","scale":1.11,"fam":"Print"},{"id":"c3:424","n":424,"name":"Cut light portraiture","k":"newsprint","ink":"#eaaa59","accent":"#cff26d","scale":1.11,"fam":"Print"},{"id":"c3:428","n":428,"name":"Radial breakfast layout","k":"printgrid","ink":"#ea7859","accent":"#f2e76d","scale":0.91,"fam":"Graphics"},{"id":"c3:449","n":449,"name":"Editorial halftone","k":"halftone","ink":"#eac659","accent":"#b6f26d","scale":0.91,"fam":"Print"},{"id":"c3:456","n":456,"name":"Pop Art","k":"poster","ink":"#ead459","accent":"#a9f26d","scale":0.91,"fam":"Graphics"},{"id":"c3:463","n":463,"name":"Op Art","k":"printgrid","ink":"#ea6d59","accent":"#f2dd6d","scale":0.91,"fam":"Graphics"},{"id":"c3:470","n":470,"name":"Risograph","k":"riso","ink":"#597cea","accent":"#a96df2","scale":0.91,"fam":"Print"},{"id":"c3:496","n":496,"name":"Comic book animation","k":"comic","ink":"#eab059","accent":"#c9f26d","scale":1.24,"fam":"Print"},{"id":"c3:509","n":509,"name":"Two-tone graphic silhouettes","k":"poster","ink":"#ea7859","accent":"#f2e66d","scale":1.17,"fam":"Graphics"},{"id":"c3:510","n":510,"name":"Digital rain","k":"duotone","ink":"#59ea95","accent":"#6de2f2","scale":1.24,"fam":"Graphics"},{"id":"c3:511","n":511,"name":"Black ink stippling","k":"newsprint","ink":"#ea8a59","accent":"#edf26d","scale":0.85,"fam":"Print"},{"id":"c3:516","n":516,"name":"Japanese gyotaku fish printing","k":"halftone","ink":"#ea9459","accent":"#e3f26d","scale":1.17,"fam":"Print"},{"id":"c3:517","n":517,"name":"Sachplakat object poster","k":"poster","ink":"#eac559","accent":"#b7f26d","scale":1.24,"fam":"Graphics"},{"id":"c3:521","n":521,"name":"Variable-width kinetic typography","k":"poster","ink":"#595cea","accent":"#c66df2","scale":1.04,"fam":"Graphics"},{"id":"c3:522","n":522,"name":"Didone fashion masthead","k":"duotone","ink":"#ea596c","accent":"#f2b86d","scale":1.11,"fam":"Graphics"},{"id":"c3:523","n":523,"name":"Y2K liquid chrome lettering","k":"blueprint","ink":"#59a6ea","accent":"#836df2","scale":1.17,"fam":"Graphics"},{"id":"c3:525","n":525,"name":"Hidden-line instruction drawing","k":"poster","ink":"#ea9059","accent":"#e7f26d","scale":0.85,"fam":"Graphics"},{"id":"c3:526","n":526,"name":"Engineering blueprint","k":"blueprint","ink":"#599bea","accent":"#8d6df2","scale":0.91,"fam":"Print"},{"id":"c3:529","n":529,"name":"Kinetic action anime","k":"poster","ink":"#ea596f","accent":"#f2b56d","scale":1.11,"fam":"Graphics"},{"id":"c3:530","n":530,"name":"Retro mecha anime","k":"duotone","ink":"#59abea","accent":"#7e6df2","scale":1.17,"fam":"Graphics"},{"id":"c3:533","n":533,"name":"Colour ASCII art","k":"poster","ink":"#ea5f59","accent":"#f2cf6d","scale":0.91,"fam":"Graphics"},{"id":"c3:534","n":534,"name":"One-bit ordered dithering","k":"dither","ink":"#ea6a59","accent":"#f2d96d","scale":0.98,"fam":"Graphics"},{"id":"c3:535","n":535,"name":"Isometric pixel art","k":"blueprint","ink":"#ea8f59","accent":"#e8f26d","scale":1.04,"fam":"Graphics"},{"id":"c3:536","n":536,"name":"Hidden-line wireframe","k":"printgrid","ink":"#ea5d59","accent":"#f2ce6d","scale":1.11,"fam":"Graphics"},{"id":"c3:537","n":537,"name":"Soft 3D app icon","k":"poster","ink":"#598aea","accent":"#9d6df2","scale":1.17,"fam":"Graphics"},{"id":"c3:539","n":539,"name":"Mesh gradient abstraction","k":"blueprint","ink":"#6f59ea","accent":"#de6df2","scale":0.85,"fam":"Graphics"},{"id":"c3:540","n":540,"name":"Responsive modular layout","k":"printgrid","ink":"#ea8a59","accent":"#edf26d","scale":0.91,"fam":"Graphics"},{"id":"c3:541","n":541,"name":"Botanical cyanotype","k":"newsprint","ink":"#599dea","accent":"#8b6df2","scale":0.98,"fam":"Print"},{"id":"c3:552","n":552,"name":"Synthwave","k":"printgrid","ink":"#ea59ac","accent":"#f27d6d","scale":1.24,"fam":"Graphics"},{"id":"c3:553","n":553,"name":"Digital glitch","k":"poster","ink":"#59bcea","accent":"#6f6df2","scale":0.85,"fam":"Graphics"},{"id":"c3:556","n":556,"name":"Knolling","k":"blueprint","ink":"#59bcea","accent":"#6f6df2","scale":1.04,"fam":"Graphics"},{"id":"c3:557","n":557,"name":"Editorial duotone","k":"duotone","ink":"#eae759","accent":"#98f26d","scale":1.11,"fam":"Print"},{"id":"c3:558","n":558,"name":"Split-screen match cut","k":"duotone","ink":"#ea6659","accent":"#f2d66d","scale":1.17,"fam":"Graphics"},{"id":"c3:560","n":560,"name":"Sports broadcast opener","k":"printgrid","ink":"#5989ea","accent":"#9d6df2","scale":0.85,"fam":"Graphics"},{"id":"c3:563","n":563,"name":"Force-directed network","k":"blueprint","ink":"#ea8e59","accent":"#e9f26d","scale":1.04,"fam":"Graphics"},{"id":"c3:564","n":564,"name":"Global flow map","k":"printgrid","ink":"#5999ea","accent":"#8e6df2","scale":1.11,"fam":"Graphics"},{"id":"c3:576","n":576,"name":"Reduction linocut","k":"woodcut","ink":"#ea9e59","accent":"#daf26d","scale":0.98,"fam":"Print"},{"id":"c3:580","n":580,"name":"Polish theatre poster","k":"poster","ink":"#ea7359","accent":"#f2e26d","scale":1.24,"fam":"Print"},{"id":"c3:591","n":591,"name":"Mid-century limited animation","k":"comic","ink":"#59e1ea","accent":"#6d8cf2","scale":1.04,"fam":"Graphics"},{"id":"c3:592","n":592,"name":"Chibi anime","k":"printgrid","ink":"#b7ea59","accent":"#6df273","scale":1.11,"fam":"Graphics"},{"id":"c3:594","n":594,"name":"Newspaper comic strip","k":"comic","ink":"#eaaa59","accent":"#d0f26d","scale":1.24,"fam":"Print"},{"id":"c3:598","n":598,"name":"Memphis Milano","k":"printgrid","ink":"#ea9859","accent":"#e0f26d","scale":1.04,"fam":"Graphics"},{"id":"c3:602","n":602,"name":"Early home-console 3D","k":"dither","ink":"#ea9759","accent":"#e1f26d","scale":0.85,"fam":"Graphics"},{"id":"c3:616","n":616,"name":"Negative-space logo reveal","k":"printgrid","ink":"#ea8759","accent":"#eff26d","scale":0.85,"fam":"Graphics"},{"id":"c3:617","n":617,"name":"Industrial design marker sketch","k":"engrave","ink":"#599dea","accent":"#8c6df2","scale":0.91,"fam":"Graphics"},{"id":"c3:619","n":619,"name":"Schematic transit map","k":"blueprint","ink":"#59ceea","accent":"#6d7bf2","scale":1.04,"fam":"Graphics"},{"id":"c3:623","n":623,"name":"Gold foil stationery","k":"letterpress","ink":"#eac359","accent":"#b8f26d","scale":0.85,"fam":"Print"},{"id":"c3:624","n":624,"name":"Isotype pictorial statistics","k":"riso","ink":"#eaaf59","accent":"#caf26d","scale":0.91,"fam":"Graphics"},{"id":"c3:625","n":625,"name":"Inflatable typography","k":"poster","ink":"#ea5962","accent":"#f2c16d","scale":0.98,"fam":"Graphics"},{"id":"c3:626","n":626,"name":"Neumorphic controls","k":"duotone","ink":"#ea8b59","accent":"#ecf26d","scale":1.04,"fam":"Graphics"},{"id":"c3:628","n":628,"name":"Long-shadow graphics","k":"printgrid","ink":"#59e7ea","accent":"#6d91f2","scale":1.17,"fam":"Graphics"},{"id":"c3:629","n":629,"name":"Wayfinding pictograms","k":"poster","ink":"#5992ea","accent":"#956df2","scale":1.24,"fam":"Graphics"},{"id":"c3:630","n":630,"name":"Liquid motion graphics","k":"duotone","ink":"#ea9a59","accent":"#def26d","scale":0.85,"fam":"Graphics"}];
 const BY_ID = {}; PRESETS.forEach(p=>BY_ID[p.id]=p);

 const VS = "#version 300 es\nin vec2 aPos; out vec2 vUv;\nvoid main(){vUv=aPos*0.5+0.5;gl_Position=vec4(aPos,0.,1.);}";

 const FS = `#version 300 es
precision highp float;
in vec2 vUv; out vec4 outColor;
uniform sampler2D uSrc;
uniform vec2 uRes;
uniform int uMode;
uniform float uScale, uAmt, uTime;
uniform vec3 uInk, uAcc;

float hash(vec2 p){ p=fract(p*vec2(123.34,345.45)); p+=dot(p,p+34.345); return fract(p.x*p.y); }
float noise(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.0-2.0*f);
  float a=hash(i), b=hash(i+vec2(1,0)), c=hash(i+vec2(0,1)), d=hash(i+vec2(1,1));
  return mix(mix(a,b,f.x),mix(c,d,f.x),f.y); }
float lum(vec3 c){ return dot(c, vec3(0.2126,0.7152,0.0722)); }
vec3 paperCol(){ return vec3(0.945,0.925,0.885); }
vec3 tex(vec2 uv){ return texture(uSrc, uv).rgb; }

float bayer4(vec2 p){
  int x=int(mod(p.x,4.0)), y=int(mod(p.y,4.0));
  float m[16] = float[16](0.,8.,2.,10., 12.,4.,14.,6., 3.,11.,1.,9., 15.,7.,13.,5.);
  return (m[y*4+x]+0.5)/16.0;
}
// ---- 0 halftone: dot screen at 24 degrees, dot area follows ink coverage
vec3 mHalftone(vec2 uv, vec3 c){
  float cov = 1.0-lum(c);
  vec2 p = uv*uRes/max(1.0,uScale);
  float a=0.4189; mat2 R=mat2(cos(a),-sin(a),sin(a),cos(a));
  vec2 q=R*p; vec2 f=fract(q)-0.5;
  float r=0.70*sqrt(clamp(cov,0.0,1.0));
  float dotm=1.0-smoothstep(r-0.09,r,length(f));
  vec3 col=mix(paperCol(), uInk, dotm);
  return mix(c,col,uAmt);
}
// ---- 1 dither: ordered 4x4, two inks
vec3 mDither(vec2 uv, vec3 c){
  float l=lum(c);
  float b=bayer4(uv*uRes/uScale);
  float on=step(b,l);
  return mix(uAcc,uInk,on);
}
// ---- 2 riso: two spot inks, slight misregistration, paper grain
vec3 mRiso(vec2 uv, vec3 c){
  vec2 off=vec2(0.0022,-0.0011)*uAmt;
  float l1=1.0-lum(c), l2=1.0-lum(tex(uv+off));
  vec3 p=paperCol()*(0.94+0.10*noise(uv*uRes*0.35));
  p=mix(p,uInk,step(0.42,l1)*0.88);
  p=mix(p,uAcc,step(0.34,l2)*0.66);
  return p;
}
// ---- 3 duotone
vec3 mDuotone(vec2 uv, vec3 c){
  float l=clamp((lum(c)-0.10)/0.80,0.0,1.0);
  vec3 col=mix(uInk,uAcc,pow(l,0.85));
  col*=0.94+0.12*noise(uv*uRes*0.5);
  return col;
}
// ---- 4 comic: flat inks, outline, screentone in midtones
vec3 mComic(vec2 uv, vec3 c){
  float l=lum(c);
  vec2 e=1.5/uRes;
  float lx=lum(tex(uv+vec2(e.x,0.0))), ly=lum(tex(uv+vec2(0.0,e.y)));
  float edge=length(vec2(lx-l,ly-l));
  float flatL=floor(l*4.0)/4.0;
  vec3 col=mix(paperCol(),uInk,clamp(1.0-flatL,0.0,1.0));
  float tone=step(0.5,fract((uv.x*uRes.x+uv.y*uRes.y)/(uScale*0.5)));
  col=mix(col,uAcc,smoothstep(0.45,0.55,flatL)*(0.20+0.25*tone));
  col*=1.0-smoothstep(0.06,0.14,edge)*0.92;
  return col;
}
// ---- 5 poster: hard posterise, saturated palette
vec3 mPoster(vec2 uv, vec3 c){
  float l=clamp((lum(c)-0.10)/0.80,0.0,1.0);
  float n=4.0;
  float q=floor(l*n)/(n-1.0);
  vec3 col=mix(uInk,uAcc,clamp(q,0.0,1.0));
  col*=0.90+0.20*step(0.5,fract(l*n));
  return mix(c,col,0.92);
}
// ---- 6 newsprint: grey + fine screen + fibre
vec3 mNewsprint(vec2 uv, vec3 c){
  float g=lum(c);
  vec2 p=uv*uRes/max(1.0,uScale*1.15);
  float a=0.785; mat2 R=mat2(cos(a),-sin(a),sin(a),cos(a));
  vec2 q=R*p; vec2 f=fract(q)-0.5;
  float r=0.68*sqrt(clamp(1.0-g,0.0,1.0));
  float dotm=1.0-smoothstep(r-0.1,r,length(f));
  vec3 col=mix(paperCol()*(0.96+0.08*noise(uv*uRes*0.6)), vec3(0.09,0.09,0.10), dotm*0.95);
  return col;
}
// ---- 7 engrave: curved hatching, density follows shadow
vec3 mEngrave(vec2 uv, vec3 c){
  float l=lum(c);
  vec2 p=uv*uRes;
  float ang=0.85+0.30*sin(uv.y*4.0);
  float d=dot(p,vec2(cos(ang),sin(ang)));
  float lines=0.5+0.5*sin(d*(1.15/max(0.6,uScale)));
  float inkCov=clamp((1.0-l)*(0.30+1.25*lines),0.0,1.0);
  return mix(paperCol(),uInk,inkCov);
}
// ---- 8 woodcut: rough high-contrast carve
vec3 mWoodcut(vec2 uv, vec3 c){
  float l=lum(c);
  float n=noise(uv*uRes*0.035)*0.5+noise(uv*uRes*0.12)*0.5;
  float th=0.5+(n-0.5)*0.30*uAmt;
  float ink=step(l,th);
  vec3 col=mix(paperCol(),uInk,ink);
  col*=0.95+0.10*noise(uv*uRes*0.9);
  return col;
}
// ---- 9 blueprint: cyan linework on drafting blue + grid
vec3 mBlueprint(vec2 uv, vec3 c){
  float l=lum(c);
  vec2 e=1.6/uRes;
  float gx=abs(lum(tex(uv+vec2(e.x,0.0)))-l), gy=abs(lum(tex(uv+vec2(0.0,e.y)))-l);
  float edge=clamp((gx+gy)*7.0,0.0,1.0);
  vec3 bg=vec3(0.045,0.10,0.22);
  vec2 g=abs(fract(uv*uRes/(uScale*14.0))-0.5);
  float grid=smoothstep(0.47,0.5,max(g.x,g.y))*0.22;
  vec3 col=bg+vec3(0.15,0.55,0.75)*grid;
  col=mix(col, vec3(0.80,0.95,1.0), edge);
  col=mix(col, uInk, smoothstep(0.85,0.15,l)*0.20);
  return col;
}
// ---- 10 letterpress: ink sits in a pressed relief
vec3 mLetterpress(vec2 uv, vec3 c){
  float l=clamp((lum(c)-0.10)/0.80,0.0,1.0);
  vec2 e=2.0/uRes;
  float dx=lum(tex(uv+vec2(e.x,0.0)))-lum(tex(uv-vec2(e.x,0.0)));
  float dy=lum(tex(uv+vec2(0.0,e.y)))-lum(tex(uv-vec2(0.0,e.y)));
  float relief=clamp(0.5+ (dx*0.5+dy*0.5)*3.0*uAmt,0.0,1.0);
  vec3 col=mix(paperCol()*(0.93+0.12*noise(uv*uRes*0.8)), uInk, clamp(1.0-l,0.0,1.0)*0.95);
  col*=0.86+0.30*relief;
  return col;
}
// ---- 11 printgrid: pattern overlay on a flattened graphic
vec3 mPrintGrid(vec2 uv, vec3 c){
  float l=lum(c);
  vec3 base=mix(uInk,uAcc,clamp(l,0.0,1.0));
  vec2 p=uv*uRes/(uScale*18.0);
  float g=step(0.92,fract(p.x))*0.5+step(0.92,fract(p.y))*0.5;
  vec3 col=mix(base, paperCol(), clamp(g,0.0,1.0)*0.35);
  return mix(c,col,0.88);
}

void main(){
  vec4 s=texture(uSrc,vUv);
  if(s.a<0.004){ outColor=vec4(0.0); return; }
  vec3 c=s.rgb;
  vec3 col;
  if(uMode==0) col=mHalftone(vUv,c);
  else if(uMode==1) col=mDither(vUv,c);
  else if(uMode==2) col=mRiso(vUv,c);
  else if(uMode==3) col=mDuotone(vUv,c);
  else if(uMode==4) col=mComic(vUv,c);
  else if(uMode==5) col=mPoster(vUv,c);
  else if(uMode==6) col=mNewsprint(vUv,c);
  else if(uMode==7) col=mEngrave(vUv,c);
  else if(uMode==8) col=mWoodcut(vUv,c);
  else if(uMode==9) col=mBlueprint(vUv,c);
  else if(uMode==10) col=mLetterpress(vUv,c);
  else col=mPrintGrid(vUv,c);
  outColor=vec4(clamp(col,0.0,1.0)*s.a, s.a);
}`;

 const MODE={halftone:0,dither:1,riso:2,duotone:3,comic:4,poster:5,newsprint:6,engrave:7,woodcut:8,blueprint:9,letterpress:10,printgrid:11};
 const MODE_AR={halftone:'هافتون',dither:'ديزر',riso:'ريزو',duotone:'ديوثون',comic:'كوميك',poster:'بوستر',newsprint:'جرنال',engrave:'حفر',woodcut:'لينوكوت',blueprint:'بلوبرنت',letterpress:'ليتربرس',printgrid:'جرافيك'};

 let gl=null, prog=null, vao=null, tex=null, cv=null, W=0, H=0, fails=0;
 function init(){
  cv=document.createElement('canvas'); cv.width=cv.height=2;
  gl=cv.getContext('webgl2',{alpha:true,premultipliedAlpha:false,antialias:false,preserveDrawingBuffer:true,depth:false});
  if(!gl) return false;
  const mk=(t,src)=>{const s=gl.createShader(t);gl.shaderSource(s,src);gl.compileShader(s);
    if(!gl.getShaderParameter(s,gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s));return s;};
  prog=gl.createProgram();
  gl.attachShader(prog,mk(gl.VERTEX_SHADER,VS));
  gl.attachShader(prog,mk(gl.FRAGMENT_SHADER,FS));
  gl.bindAttribLocation(prog,0,'aPos');
  gl.linkProgram(prog);
  if(!gl.getProgramParameter(prog,gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(prog));
  vao=gl.createVertexArray(); gl.bindVertexArray(vao);
  const b=gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER,b);
  gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,1,-1,-1,1,1,1]),gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0,2,gl.FLOAT,false,0,0);
  gl.bindVertexArray(null);
  tex=gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D,tex);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
  gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,false);
  return true;
 }
 function hex(h){ h=(h||'#888888').replace('#','');
   return [parseInt(h.slice(0,2),16)/255,parseInt(h.slice(2,4),16)/255,parseInt(h.slice(4,6),16)/255]; }

 /* STFX-compatible: g is the 2D context that receives the result, src is the element's canvas */
 function apply(g,f,src,w,h,t,free){
  if(!gl && !init()) return;
  const p=BY_ID[f.type]||PRESETS[0];
  const RW=Math.min(1920,Math.max(2,Math.round(w))), RH=Math.min(1920,Math.max(2,Math.round(h)));
  if(cv.width!==RW||cv.height!==RH){ cv.width=RW; cv.height=RH; }
  gl.viewport(0,0,RW,RH);
  gl.bindTexture(gl.TEXTURE_2D,tex);
  try{ gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,src); }
  catch(e){ fails++; return; }
  gl.useProgram(prog);
  gl.bindVertexArray(vao);
  gl.uniform1i(gl.getUniformLocation(prog,'uSrc'),0);
  gl.uniform2f(gl.getUniformLocation(prog,'uRes'),RW,RH);
  gl.uniform1i(gl.getUniformLocation(prog,'uMode'),MODE[p.k]||0);
  gl.uniform1f(gl.getUniformLocation(prog,'uScale'),(p.scale||1)*Math.max(1,RW/1080)* (f.scale||1));
  gl.uniform1f(gl.getUniformLocation(prog,'uAmt'),f.amount==null?1:f.amount);
  gl.uniform1f(gl.getUniformLocation(prog,'uTime'),t||0);
  const ik=hex(f.ink||p.ink), ak=hex(f.accent||p.accent);
  gl.uniform3f(gl.getUniformLocation(prog,'uInk'),ik[0],ik[1],ik[2]);
  gl.uniform3f(gl.getUniformLocation(prog,'uAcc'),ak[0],ak[1],ak[2]);
  gl.drawArrays(gl.TRIANGLE_STRIP,0,4);
  gl.bindVertexArray(null);
  g.save();
  g.globalAlpha=f.op==null?1:f.op;
  if(f.blend) g.globalCompositeOperation=f.blend;
  g.drawImage(cv,0,0,w,h);
  g.restore();
  return true;
 }
 function list(){ return PRESETS.map(p=>[p.id, '#'+p.n+' '+p.name]); }
 function groups(){ const out={}; PRESETS.forEach(p=>{ (out[p.k]=out[p.k]||[]).push(p.id); });
   return Object.keys(out).map(k=>[MODE_AR[k]+' ('+out[k].length+')', out[k]]); }
 function defaults(id){ const p=BY_ID[id]||PRESETS[0];
   return {type:p.id, op:1, blend:'source-over', layer:'over', amount:1, ink:p.ink, accent:p.accent, scale:1}; }

 /* shader-only bench: upload the source once, then time N pure draws */
 function bench(src,w,h,id,n){
  if(!gl && !init()) return 0;
  const p=BY_ID[id]||PRESETS[0];
  if(cv.width!==w||cv.height!==h){ cv.width=w; cv.height=h; }
  gl.viewport(0,0,w,h);
  gl.bindTexture(gl.TEXTURE_2D,tex);
  gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,src);
  gl.useProgram(prog); gl.bindVertexArray(vao);
  gl.uniform1i(gl.getUniformLocation(prog,'uSrc'),0);
  gl.uniform2f(gl.getUniformLocation(prog,'uRes'),w,h);
  gl.uniform1i(gl.getUniformLocation(prog,'uMode'),MODE[p.k]||0);
  gl.uniform1f(gl.getUniformLocation(prog,'uScale'),p.scale||1);
  gl.uniform1f(gl.getUniformLocation(prog,'uAmt'),1);
  gl.uniform1f(gl.getUniformLocation(prog,'uTime'),0);
  const ik=hex(p.ink), ak=hex(p.accent);
  gl.uniform3f(gl.getUniformLocation(prog,'uInk'),ik[0],ik[1],ik[2]);
  gl.uniform3f(gl.getUniformLocation(prog,'uAcc'),ak[0],ak[1],ak[2]);
  const t=[];
  for(let i=0;i<n;i++){
    const t0=performance.now();
    gl.drawArrays(gl.TRIANGLE_STRIP,0,4);
    gl.finish();
    t.push(performance.now()-t0);
  }
  gl.bindVertexArray(null);
  t.sort((a,b)=>a-b);
  return +t[Math.floor(n/2)].toFixed(3);
 }
 window.CPP3D={list,groups,defaults,apply,bench,presets:PRESETS,info:id=>BY_ID[id],MODE_AR,version:1};

 /* zero-patch integration: hook the editor's own effect pipeline, so every preset
    shows up in the existing right-click / effect menus with no edit to st-fxlib.js */
 try{
  if(window.STFX && !window.STFX.__cpp3d){
   const orig=window.STFX.apply;
   window.STFX.apply=function(g,f,src,w,h,t,free){
    if(f && typeof f.type==='string' && f.type.indexOf('c3:')===0) return apply(g,f,src,w,h,t,free);
    return orig.apply(window.STFX,arguments);
   };
   window.STFX.LIST.push.apply(window.STFX.LIST, list());
   if(window.STFX.GROUPS) window.STFX.GROUPS.push.apply(window.STFX.GROUPS, groups());
   window.STFX.__cpp3d=1;
  }
 }catch(e){}

})();
