/* p2d.js — محرّك جزئيات حقيقي داخل المحرر. كل فريم بيتحسب من الزمن مباشرة (من غير محاكاة
   متتابعة)، فاللي بيتشاف في المعاينة هو نفسه اللي بيتصدّر بالظبط، والـseek بيشتغل عادي.
   المدخل الوحيد للبريستات هو particle-presets.json (147 بريست). */
(function(){
 if(window.P2D)return;
 var P={presets:[],byId:{},units:null,name:""};
 function rng(seed){var a=seed>>>0;return function(){a|=0;a=a+0x6D2B79F5|0;var t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296}}
 function lerp(a,b,t){return a+(b-a)*t}
 function rampAt(ramp,t){if(!ramp||!ramp.length)return[1,1,1];if(t<=ramp[0].t)return ramp[0].rgb;for(var i=1;i<ramp.length;i++){if(t<=ramp[i].t){var a=ramp[i-1],b=ramp[i],k=(t-a.t)/Math.max(1e-6,b.t-a.t);return[lerp(a.rgb[0],b.rgb[0],k),lerp(a.rgb[1],b.rgb[1],k),lerp(a.rgb[2],b.rgb[2],k)]}}return ramp[ramp.length-1].rgb}
 function rgba(c,a){return "rgba("+(c[0]*255|0)+","+(c[1]*255|0)+","+(c[2]*255|0)+","+Math.max(0,Math.min(1,a)).toFixed(3)+")"}
 function blendOf(b){return b==="add"?"lighter":b==="screen"?"screen":b==="overlay"?"overlay":"source-over"}

 /* يحسب جزئية واحدة عند زمنها tao — كل حاجة مشتقة من الـseed فمفيش حالة محفوظة */
 function particle(pre,i,t,w,h,n){
  var sp=pre.spawn||{},rate=sp.rate||30,mode=sp.mode||"continuous";
  var r=rng((pre.seed||1)*7919+i*104729);
  var lf=pre.lifetime||[1,1],life=lerp(lf[0],lf[1],r());
  var tao;
  if(mode!=="burst"&&pre.stream!==false){
   /* تيار مستمر: كل جزئية بتتولد في نافذة دورة حياتها وبتعيد تدوير نفسها —
      فمفيش إعادة تشغيل جماعية للكل، يعني مفيش قفزة في المشهد مهما طالت المدة */
   var nn=Math.max(1,Math.round(n||pre.spawn&&pre.spawn.count||40));
   var birthS=(i%nn)/nn*life;
   tao=t-birthS;
   tao=((tao%life)+life)%life;
  }else{
   var birth=mode==="burst"?0:(i/Math.max(1e-3,rate));
   if(birth>(pre.duration||2)+0.001)return null;
   tao=t-birth;
   if(tao<0||tao>life)return null;
  }
  var f=tao/life;
  var spd=pre.speed||[0.3,0.3],v0=lerp(spd[0],spd[1],r());
  var dir=((pre.direction||0)+(r()-0.5)*(pre.spread||0))*Math.PI/180;
  var vx=Math.sin(dir)*v0,vy=-Math.cos(dir)*v0;      /* 0 = فوق، والاتجاه مع عقارب الساعة */
  var g=(pre.gravity||0),k=Math.max(0,pre.drag||0),wind=pre.wind||0;
  var ex=Math.exp(-k*tao);
  var dx=k>0?vx*(1-ex)/k:vx*tao;
  var dy=k>0?(vy*(1-ex)/k)+(g/k)*(tao-(1-ex)/k):vy*tao+0.5*g*tao*tao;
  var em=pre.emitter||{shape:"point",position:[.5,.5],size:[0,0]},sz=em.size||[0,0];
  var px0=em.position[0],py0=em.position[1];
  if(em.shape==="line")px0+=(r()-0.5)*sz[0];
  else if(em.shape==="rect"){px0+=(r()-0.5)*sz[0];py0+=(r()-0.5)*sz[1]}
  else if(em.shape==="circle"||em.shape==="ring"){var ang=r()*Math.PI*2,rad=(sz[0]||0)*0.5*(em.shape==="ring"?1:Math.sqrt(r()));px0+=Math.cos(ang)*rad;py0+=Math.sin(ang)*rad}
  var tb=pre.turbulence||{},ts=tb.strength||0,ph=r()*6.283;
  var tx=ts?Math.sin(tao*(tb.speed||1)*2.1+ph)*Math.cos(tao*(tb.speed||1)*1.3+ph*1.7)*ts:0;
  var ty=ts?Math.cos(tao*(tb.speed||1)*1.7+ph*2.3)*Math.sin(tao*(tb.speed||1)*1.1+ph)*ts:0;
  var X=(px0+dx+wind*tao+tx)*w, Y=(py0+dy+ty)*h;
  var sr=(pre.size&&pre.size.range)||[0.05,0.05];
  var s0=lerp(sr[0],sr[1],r())*(1+((r()-0.5)*(pre.sizeVariance||0)));
  var es=(pre.size&&pre.size.endScale!=null)?pre.size.endScale:1;
  var s=Math.max(0.0005,s0*(1+(es-1)*f))*w;
  var op=pre.opacity||{},a0=op.start!=null?op.start:0.8,fi=op.fadeInPct||0,curve=op.fadeOutCurve||1;
  var a=f<fi?a0*(f/Math.max(1e-3,fi)):a0*Math.pow(Math.max(0,1-(f-fi)/Math.max(1e-3,1-fi)),1/Math.max(0.2,curve));
  var col=(pre.colorMode==="random-from-ramp")?rampAt(pre.colorRamp,r()):rampAt(pre.colorRamp,f);
  var flick=pre.flicker?(0.75+0.25*Math.sin(tao*37+ph*9)):1;
  return {x:X,y:Y,s:s,a:a*flick,col:col,vx:vx*w,vy:vy*h,f:f};
 }
 function sprite(ctx,pt,pre){
  var t=(pre.sprite&&pre.sprite.type)||"soft-glow",soft=(pre.sprite&&pre.sprite.softness!=null)?pre.sprite.softness:0.7;
  var c=rgba(pt.col,pt.a),R=Math.max(0.6,pt.s);
  ctx.fillStyle=c;
  if(t==="streak"){
   ctx.strokeStyle=c;ctx.lineWidth=Math.max(0.8,R*0.3);
   var sx=pt.vx*0.04,sy=pt.vy*0.04,ln=Math.sqrt(sx*sx+sy*sy);
   if(ln<1e-3){sx=R*1.4;sy=0}   /* خط ثابت السرعة كان بيرسم طول صفر */
   ctx.beginPath();ctx.moveTo(pt.x,pt.y);ctx.lineTo(pt.x-sx,pt.y-sy);ctx.stroke();return}
  if(t==="spark-dot"||t==="spark-core"){
   ctx.beginPath();ctx.arc(pt.x,pt.y,R*0.45,0,6.2832);ctx.fill();return}
  if(t==="ring"){
   ctx.strokeStyle=c;ctx.lineWidth=Math.max(0.6,R*0.18);ctx.beginPath();ctx.arc(pt.x,pt.y,R*0.5,0,6.2832);ctx.stroke();return}
  if(t==="star4"){
   ctx.beginPath();for(var i=0;i<8;i++){var ang=i*Math.PI/4,rr=(i%2?R*0.28:R*0.9);var X=pt.x+Math.cos(ang)*rr,Y=pt.y+Math.sin(ang)*rr;i?ctx.lineTo(X,Y):ctx.moveTo(X,Y)}ctx.closePath();ctx.fill();return}
  var gr=ctx.createRadialGradient(pt.x,pt.y,0,pt.x,pt.y,R);
  gr.addColorStop(0,c);
  gr.addColorStop(Math.max(0.05,Math.min(0.95,soft*0.8)),rgba(pt.col,pt.a*0.45));
  gr.addColorStop(1,rgba(pt.col,0));
  ctx.fillStyle=gr;ctx.beginPath();ctx.arc(pt.x,pt.y,R,0,6.2832);ctx.fill();
 }
 /* الرسم الكامل لكليب جزئيات عند زمن lt (ثانية من بداية الكليب) */
 function draw(ctx,c,lt,w,h){
  var pre=(c.p&&c.p.pre)||{},live=(c.p&&c.p.live)||{};
  pre=applyLive(pre,live);
  var n=Math.min(3000,Math.max(1,Math.round(pre.spawn&&pre.spawn.count||40)));
  var dur=pre.duration||c.dur||2;
  var _cont=!((pre.spawn&&pre.spawn.mode)==="burst");
  if(pre.loop!==false&&lt>dur&&!_cont)lt=lt%dur;
  ctx.save();ctx.globalCompositeOperation=blendOf(pre.blend);
  /* وميض + موجة صدمة (الانفجارات): كانوا في البريسِتات من غير تنفيذ */
  try{
   var em0=pre.emitter||{},cx0=(em0.position?em0.position[0]:.5)*w,cy0=(em0.position?em0.position[1]:.5)*h;
   var fl=pre.flash,sw=pre.shockwave,op0=Math.max(.65,(pre.opacity&&pre.opacity.start!=null)?pre.opacity.start:1);
   if(fl&&fl.enabled!==false&&fl.duration){var kf=Math.min(1,lt/fl.duration),af=(1-kf)*op0;
    if(af>0.01){var rf=Math.max(1,(fl.radius||.3)*w*(.4+.6*kf)),gf=ctx.createRadialGradient(cx0,cy0,0,cx0,cy0,rf);
     var fc=fl.color||[1,1,1];gf.addColorStop(0,rgba(fc,af));gf.addColorStop(.55,rgba(fc,af*.45));gf.addColorStop(1,rgba(fc,0));
     ctx.fillStyle=gf;ctx.beginPath();ctx.arc(cx0,cy0,rf,0,6.2832);ctx.fill()}}
   if(sw&&sw.enabled!==false&&sw.duration&&lt<=sw.duration){var ks=lt/sw.duration,rs=Math.max(1,(sw.radius||.4)*w*ks),as=(1-ks)*op0;
    if(as>0.01){var sc2=sw.color||[1,1,1];ctx.strokeStyle=rgba(sc2,as);ctx.lineWidth=Math.max(1,(sw.thickness||.02)*w);
     ctx.beginPath();ctx.arc(cx0,cy0,rs,0,6.2832);ctx.stroke()}}
  }catch(e){}

  var mb=pre.motionBlur||{samples:1,shutter:0},sam=Math.max(1,Math.min(6,mb.samples||1)),sh=(mb.shutter||0)/60;
  for(var i=0;i<n;i++){
   for(var j=0;j<sam;j++){
    var pt=particle(pre,i,lt-j*sh,w,h,n);
    if(!pt)continue;
    if(j)pt.a*=0.45;
    sprite(ctx,pt,pre);
   }
  }
  ctx.restore();
 }
 function applyLive(pre,live){
  if(!live||!Object.keys(live).length)return pre;
  var p=JSON.parse(JSON.stringify(pre));
  if(live.count!=null){p.spawn=p.spawn||{};p.spawn.count=live.count;p.spawn.rate=Math.max(1,live.count/(p.duration||2))}
  if(live.direction!=null)p.direction=live.direction;
  if(live.spread!=null)p.spread=live.spread;
  if(live.speed!=null){var m=live.speed;p.speed=[(p.speed[0]||0.3)*m,(p.speed[1]||0.3)*m]}
  if(live.size!=null){var s=live.size;p.size=p.size||{};p.size.range=[(p.size.range?p.size.range[0]:0.05)*s,(p.size.range?p.size.range[1]:0.05)*s]}
  if(live.gravity!=null)p.gravity=live.gravity;
  if(live.turbulence!=null){p.turbulence=p.turbulence||{};p.turbulence.strength=live.turbulence}
  if(live.opacity!=null){p.opacity=p.opacity||{};p.opacity.start=live.opacity}
  if(live.lifetime!=null){var L=p.lifetime||[1,1];p.lifetime=[L[0]*live.lifetime,L[1]*live.lifetime]}
  if(live.hue!=null&&p.colorRamp){var sh=live.hue/360;p.colorRamp=p.colorRamp.map(function(s){var r=s.rgb[0],g=s.rgb[1],b=s.rgb[2];var mx=Math.max(r,g,b),mn=Math.min(r,g,b);var d=mx-mn;var hh=0;if(d>1e-6){if(mx===r)hh=((g-b)/d)%6;else if(mx===g)hh=(b-r)/d+2;else hh=(r-g)/d+4;hh*=60}hh=(hh+sh*360+360)%360;var l=(mx+mn)/2,sa=l>0.5?d/(2-mx-mn):d/(mx+mn);function f(n){var k=(n+hh/30)%12;var a=sa*Math.min(l,1-l);return l-a*Math.max(-1,Math.min(k-3,Math.min(9-k,1)))}return{t:s.t,rgb:[f(0),f(8),f(4)]}})}
  return p;
 }
 window.P2D={
  get presets(){return P.presets}, units:function(){return P.units},
  load:function(json){P.presets=(json&&json.presets)||[];P.units=json&&json.units||null;P.name=json&&json.name||"";P.byId={};P.presets.forEach(function(x){P.byId[x.id]=x});return P.presets.length},
  get:function(id){return P.byId[id]},
  draw:draw, particle:particle
 };
 /* البريستات بتتحمّل من الملف */
 fetch("assets/particles/particle-presets.json").then(function(r){return r.ok?r.json():null}).then(function(j){if(j){var n=P2D.load(j);try{console.log("p2d presets",n)}catch(e){}try{_rSig="";req()}catch(e){}}}).catch(function(){});
})();
