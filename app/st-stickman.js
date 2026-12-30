/* ==========================================================
   st-stickman.js — ستيك مان: مشهد بالكود (كانفس) بدون أي صور
   1-4 شخصيات، أكشنات، تعابير، بيئات بثلاث طبقات (بعيد/وسط/قريب)،
   طقس، وقت اليوم، إضاءة بتأثر على الشخصيات والأرض، موشن بلور،
   وفيزياء حركة (استعداد/تجاوز/سكوِاش) بسلايدر قوة.
   كل العشوائية بمولّد بذرة ثابت → المعاينة والتصدير نفس النتيجة.
   ========================================================== */
(function(){
 const ID="stickman",TAU=Math.PI*2;
 const ACTS={explain:"شرح (بيشاور ويتكلم)",stand:"وقوف",walk:"مشي",wave:"سلام (بيلوّح)",run:"جري",jump:"نط",fall:"وقوع (كعبلة)",point:"إشارة",talk:"كلام",think:"تفكير",drag:"سحب",hold:"شايل",throw:"رمي",sit:"قعدة",celebrate:"فرحة",shrug:"مش عارف",sleep:"نوم",fight:"خناق",climb:"تسلق",cry:"عياط",surprise:"مفاجأة"};
 const EXPR={neutral:"عادي",happy:"مبسوط",angry:"غضبان",sad:"حزين",shocked:"مصدوم",tired:"تعبان"};
 const ENVS={plain:"لون سادة",street:"شارع",road:"طريق عام",desert:"صحرا",river:"نهر (النيل)",home:"بيت (صالة)",office:"مكتب",beach:"شاطئ"};
 const TIMES={day:"نهار",sunset:"غروب",night:"ليل"};
 const WEATHER={clear:"صافي",rain:"مطر",dust:"غبار",fog:"ضباب",wind:"رياح"};
 const LIGHTS={sun:"شمس بظل",lamp:"مصباح",street:"عمود إنارة",neon:"نيون",flicker:"وميض",glow:"توهج ناعم",none:"بدون"};
 const STYLES={color:"ألوان",bw:"أبيض وأسود",neon:"نيون",sketch:"اسكتش",blueprint:"بلوبرنت"};
 const CAMS={static:"ثابتة",zoomin:"زووم إن",zoomout:"زووم أوت",pan:"بان",follow:"تتبّع",shake:"اهتزاز",push:"دفع بطيء"};
 const DEF={w:1280,h:720,dur:6,env:"street",time:"day",weather:"clear",light:"sun",style:"color",cam:"static",
  blur:.5,phys:.7,speed:1,caption:"",bg:"#dfe9f3",
  figs:[{act:"walk",expr:"happy",size:1,color:"#222222",hat:0,glasses:0,tie:0,dress:0}]};

 const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
 const sm=t=>{t=clamp(t,0,1);return t*t*(3-2*t)};
 const outB=t=>{t=clamp(t,0,1);const c1=1.7,c3=c1+1;return 1+c3*Math.pow(t-1,3)+c1*Math.pow(t-1,2)};
 function rnd(seed){let s=seed>>>0;return()=>{s=(s*1664525+1013904223)>>>0;return s/4294967296}}
 const mix=(a,b,k)=>a+(b-a)*k;
 function hex(c){c=c.replace("#","");if(c.length===3)c=c.split("").map(x=>x+x).join("");return[parseInt(c.slice(0,2),16),parseInt(c.slice(2,4),16),parseInt(c.slice(4,6),16)]}
 function rgb(a){return"rgb("+a.map(v=>Math.round(clamp(v,0,255))).join(",")+")"}

 /* ---------- الوضعيات: كل زاوية مطلقة من "لتحت" والموجب = ناحية الأمام ---------- */
 // تعيد: y (رفع الحوض بوحدة الطول), lean, tilt, rot (دوران الجسم كله حوالين القدمين), sy (سكوِاش),
 //       A[2] ذراع [فوق, تحت] , L[2] رجل [فوق, تحت], mouth, gx (إزاحة), flail
 function pose(act,t,ph,i){
  const P={y:0,lean:0,tilt:0,rot:0,sy:1,gx:0,mouth:0,speed:0,
   A:[[.12,.08],[-.12,-.08]],L:[[.06,.06],[-.06,-.06]],prop:null,z:0};
  const br=Math.sin(t*2.2+i)*.012;P.y=br;
  const cyc=(p)=>((t%p)+p)%p;
  switch(act){
  case"walk":{const w=t*TAU*1.0;
   P.L=[[Math.sin(w)*.55,Math.sin(w)*.55-.5*(.5+.5*Math.cos(w))],[-Math.sin(w)*.55,-Math.sin(w)*.55-.5*(.5-.5*Math.cos(w))]];
   P.A=[[-Math.sin(w)*.5,-Math.sin(w)*.5+.25],[Math.sin(w)*.5,Math.sin(w)*.5+.25]];
   P.y=Math.abs(Math.sin(w))*.02;P.lean=.06*ph;P.speed=1;break}
  case"run":{const w=t*TAU*1.8;
   P.L=[[Math.sin(w)*.95,Math.sin(w)*.95-1.0*(.5+.5*Math.cos(w))],[-Math.sin(w)*.95,-Math.sin(w)*.95-1.0*(.5-.5*Math.cos(w))]];
   P.A=[[-Math.sin(w)*.9,-Math.sin(w)*.9+1.2],[Math.sin(w)*.9,Math.sin(w)*.9+1.2]];
   P.y=Math.abs(Math.sin(w))*.05;P.lean=.12+.25*ph;P.speed=2.4;break}
  case"jump":{const u=cyc(2),P0=.4,AIR=.5;
   if(u<P0){const k=sm(u/P0)*ph;P.y=-.12*k;P.lean=.18*k;P.A=[[-.7*k,-.5*k],[-.7*k,-.5*k]];P.L=[[.7*k,-.4*k],[.7*k,-.4*k]];P.sy=1-.06*k}
   else if(u<P0+AIR){const q=(u-P0)/AIR,h=.55*4*q*(1-q);P.y=h;P.A=[[2.6,2.8],[2.6,2.8]];P.L=[[.4,-.5],[-.1,-.7]];P.sy=1+.05*ph*(1-Math.abs(2*q-1))}
   else if(u<P0+AIR+.3){const q=(u-P0-AIR)/.3,k=Math.sin(q*Math.PI)*ph;P.y=-.14*k;P.sy=1-.12*k;P.lean=.12*k;P.A=[[.5,.3],[.5,.3]];P.L=[[.8*k,-.6*k],[.8*k,-.6*k]]}
   else{const q=(u-P0-AIR-.3);P.y=Math.sin(q*14)*Math.exp(-q*5)*.025*ph}
   P.mouth=u>P0&&u<P0+AIR?.5:0;break}
  case"fall":{const u=cyc(3.2);
   const k=sm((u-.5)/.9);const bounce=u>1.4?Math.exp(-(u-1.4)*6)*Math.sin((u-1.4)*18)*.05*ph:0;
   const trip=u<.5?sm(u/.5)*.25*ph:0;
   P.rot=(k*1.5+bounce)*(1);P.lean=trip;P.A=[[2.2*k+.3,2.8*k],[2.5*k+.3,2.9*k]];P.L=[[.3*k,.1],[-.2*k,-.1]];P.mouth=k>0&&k<1?.8:0;
   if(u>2.4)P.rot=1.5;P.z=1;break}
  case"point":{P.A=[[.1,.1],[1.55+Math.sin(t*3)*.05,1.55]];P.lean=.05;P.mouth=.2*(Math.sin(t*8)>0);break}
  case"talk":{P.A=[[.2+Math.sin(t*4)*.25,.8+Math.sin(t*4)*.3],[-.2-Math.sin(t*3.3)*.25,.6+Math.sin(t*3.3)*.3]];
   P.mouth=Math.abs(Math.sin(t*9))*.8;P.tilt=Math.sin(t*2)*.05;break}
  case"explain":{P.A=[[.3,1.0],[.1,.15]];P.lean=.03;break}
  case"think":{P.A=[[.1,.1],[.9,2.9]];P.tilt=.18;P.lean=-.03;P.mouth=0;break}
  case"drag":{const w=t*TAU*.8;P.lean=-.3*ph-.05;P.A=[[1.5,1.5],[1.5,1.5]];
   P.L=[[Math.sin(w)*.35,Math.sin(w)*.35-.2],[-Math.sin(w)*.35,-Math.sin(w)*.35-.2]];P.speed=-.5;P.prop="rope";break}
  case"hold":{P.A=[[1.1,1.9],[1.1,1.9]];P.prop="box";P.lean=-.04;break}
  case"throw":{const u=cyc(2.2);
   if(u<.6){const k=sm(u/.6)*ph;P.lean=-.18*k;P.A=[[.2,.1],[-2.4*k,-2.0*k]];P.L=[[-.15*k,-.1],[.2*k,.1]];P.prop="ball"}
   else if(u<.85){const q=(u-.6)/.25;P.lean=mix(-.18*ph,.28*ph,q);P.A=[[.2,.1],[mix(-2.4*ph,1.9,q),mix(-2.0*ph,1.7,q)]];P.prop=q<.55?"ball":null}
   else{const q=u-.85;P.lean=.28*ph*Math.exp(-q*3);P.A=[[.2,.1],[1.9-q*1.2,1.7-q]];}
   P.mouth=u>.6&&u<1.1?.6:0;break}
  case"sit":{P.y=-.22;P.L=[[1.5,.2],[1.45,.1]];P.A=[[.35,.9],[.3,.9]];P.lean=-.02;P.z=2;break}
  case"wave":{const sw=Math.sin(t*7);P.A=[[2.55+Math.sin(t*3.5)*.06,2.45+sw*.55],[.12,.08]];P.lean=.02;P.mouth=.25*(Math.sin(t*5)>0.6);break}
  case"celebrate":{const w=t*TAU*1.3;const jb=Math.abs(Math.sin(w));P.y=jb*.1*ph;
   P.A=[[2.6+Math.sin(w*2)*.3,2.8],[-2.6-Math.sin(w*2)*.3,-2.8]];P.L=[[.2,-.2*jb],[-.2,.2*jb]];P.mouth=.9;P.sy=1+.03*ph*jb;break}
  case"shrug":{const k=.5+.5*Math.sin(t*2.4);P.A=[[.9+.3*k,2.3+.2*k],[-.9-.3*k,-2.3-.2*k]];P.tilt=.14*k;P.y=.02*k;break}
  case"sleep":{P.rot=-Math.PI/2*.0+1.5707;P.y=-.02;P.A=[[.2,.2],[-.2,-.2]];P.z=3;break}
  case"fight":{const u=cyc(1.6);
   if(u<.35){const k=sm(u/.35)*ph;P.lean=-.12*k;P.A=[[.9,2.2],[-.6*k,-1.6*k]];P.L=[[.35,.05],[-.5,-.2]]}
   else if(u<.55){const q=(u-.35)/.2;P.lean=mix(-.12*ph,.3*ph,q);P.A=[[.9,2.2],[mix(-.6*ph,1.57,q),mix(-1.6*ph,1.6,q)]];P.L=[[.5,.1],[-.6,-.1]];P.gx=q*.08}
   else{const q=u-.55;const ov=outB(Math.min(1,q/.3));P.lean=.3*ph*Math.exp(-q*4);P.A=[[.9,2.2],[1.57+Math.sin(q*14)*.08*ph*Math.exp(-q*4),1.6]];P.L=[[.4,.1],[-.5,-.1]];P.gx=.08*(1-Math.min(1,q/.8))}
   P.mouth=.5;P.fx=u>.5&&u<.75?1:0;break}
  case"climb":{const w=t*TAU*.7;P.A=[[Math.PI-.3+Math.sin(w)*.4,Math.PI-.2+Math.sin(w)*.3],[Math.PI-.3-Math.sin(w)*.4,Math.PI-.2-Math.sin(w)*.3]];
   P.L=[[.8+Math.sin(w+Math.PI)*.4,-.2],[.8-Math.sin(w+Math.PI)*.4,-.2]];P.lean=.05;P.y=.04*Math.sin(w*2);P.z=4;break}
  case"cry":{P.A=[[.5,2.4],[.5,2.4]];P.lean=.12;P.tilt=.12;P.y=Math.sin(t*14)*.008;P.mouth=.6;P.tears=1;break}
  case"surprise":{const u=cyc(2.4);const k=sm(u/.18)*(u<1.4?1:0)+(u>=1.4?Math.exp(-(u-1.4)*5):0);
   P.lean=-.22*k*ph;P.y=.06*Math.min(1,u/.18)*(u<.6?1:0)*ph;P.A=[[-.9*k,.6*k],[.9*k,-.6*k]];P.L=[[-.3*k,-.2],[.25*k,.1]];P.mouth=.9*k;break}
  }
  return P;
 }

 /* ---------- ألوان وقت اليوم ---------- */
 function tod(time){
  if(time==="night")return{top:[8,14,40],bot:[28,40,80],amb:[.28,.32,.5],dark:.55,sun:0};
  if(time==="sunset")return{top:[70,60,120],bot:[255,160,90],amb:[1,.78,.62],dark:.18,sun:.5};
  return{top:[110,175,235],bot:[220,238,250],amb:[1,1,1],dark:0,sun:1};
 }

 /* ---------- البيئات: كل بيئة 3 طبقات + خط أرض ---------- */
 function drawEnv(x,p,t,W,H,GY,cam,scroll,TD,R){
  const style=p.style,bw=style==="bw",bp=style==="blueprint";
  const sk=TD;
  let g=x.createLinearGradient(0,0,0,GY);
  if(p.env==="plain"){x.fillStyle=p.bg;x.fillRect(-W*1.5,-H*1.5,W*4,H*4)}
  else{g.addColorStop(0,rgb(sk.top));g.addColorStop(1,rgb(sk.bot));x.fillStyle=g;x.fillRect(-W*1.5,-H*1.5,W*4,H*1.5+GY)}
  const px=(f)=>-(cam.x*f)-scroll*f-(cam.kx||0)*f; // إزاحة الطبقة حسب العمق
  const ink=bp?"#dbeaff":bw?"#111":null;
  const col=(c)=>bp?"#14498f":bw?"#e4e4e4":c;
  const night=p.time==="night";
  const E=p.env;
  function groundFill(c){x.fillStyle=col(c);x.fillRect(-W*1.5,GY,W*4,H*2);if(ink){x.strokeStyle=ink;x.lineWidth=3;x.beginPath();x.moveTo(0,GY);x.lineTo(W,GY);x.stroke()}}
  function block(xx,w,h,c,windows){x.fillStyle=col(c);x.fillRect(xx,GY-h,w,h);if(ink){x.strokeStyle=ink;x.lineWidth=2;x.strokeRect(xx,GY-h,w,h)}
   if(windows){const rr=rnd(Math.round(xx)+7);for(let wy=GY-h+16;wy<GY-30;wy+=34)for(let wx=xx+10;wx<xx+w-18;wx+=28){
     const on=night?rr()<.55:rr()<.2;x.fillStyle=ink?ink:(on?(night?"#ffd477":"#9ec3e6"):"#00000022");if(ink){x.globalAlpha=.3}x.fillRect(wx,wy,14,20);x.globalAlpha=1}}}
  if(E==="plain"){groundFill("#00000012")}
  else if(E==="street"||E==="road"){
   // بعيد: مباني باهتة
   const off0=px(.15);x.save();x.globalAlpha=.55;
   for(let k=-2;k<18;k++){const rr=rnd(k*13+5);const w=90+rr()*80,h=120+rr()*180;const X=((k*170+off0)%(W+340)+W+340)%(W+340)-170;block(X,w,h,rgb([150,165,185].map(v=>v*(night?.5:1))),false)}x.restore();
   // وسط: مباني بشبابيك
   const off1=px(.45);
   for(let k=-2;k<12;k++){const rr=rnd(k*31+9);const w=130+rr()*90,h=200+rr()*160;const X=((k*260+off1)%(W+520)+W+520)%(W+520)-260;block(X,w,h,rgb([[180,150,130],[140,160,190],[190,180,150],[160,140,170]][k&3].map(v=>v*(night?.55:1))),true)}
   groundFill(E==="road"?"#55585e":"#8a8d94");
   if(E==="road"){x.fillStyle=col("#e9e9e9");const off2=px(1);for(let k=-2;k<14;k++){const X=((k*170+off2)%(W+340)+W+340)%(W+340)-170;x.fillRect(X,GY+(H-GY)*.45,90,8)}}
   else{x.fillStyle=col("#6f7279");x.fillRect(0,GY,W,10)}
   // قريب: عمود إنارة وشجرة
   const off3=px(1.3);
   for(let k=-1;k<5;k++){const X=((k*520+off3)%(W+1040)+W+1040)%(W+1040)-260;x.strokeStyle=col("#2a2d33");x.lineWidth=7;x.beginPath();x.moveTo(X,GY+8);x.lineTo(X,GY-210);x.lineTo(X+40,GY-224);x.stroke();
    x.fillStyle=col(night?"#ffe9a8":"#444");x.beginPath();x.arc(X+46,GY-224,9,0,TAU);x.fill()}
  }
  else if(E==="desert"){
   x.fillStyle=col(rgb(night?[60,50,70]:[230,190,120]));
   for(let L=0;L<3;L++){const off=px(.1+L*.25);x.fillStyle=col(rgb([[215,170,105],[225,180,112],[235,195,125]][L].map(v=>v*(night?.4:1))));
    x.beginPath();x.moveTo(0,GY);for(let X=0;X<=W+40;X+=40){x.lineTo(X,GY-(70-L*18)-Math.sin((X+off)*(.004+L*.002))*(50-L*10))}x.lineTo(W,GY);x.fill()}
   groundFill(rgb([232,196,128].map(v=>v*(night?.4:1))));
   const off3=px(1.2);for(let k=-1;k<4;k++){const X=((k*620+off3)%(W+1240)+W+1240)%(W+1240)-300;x.strokeStyle=col("#3e6b3a");x.lineWidth=12;x.lineCap="round";x.beginPath();x.moveTo(X,GY+6);x.lineTo(X,GY-80);x.moveTo(X,GY-40);x.lineTo(X+26,GY-40);x.lineTo(X+26,GY-70);x.moveTo(X,GY-52);x.lineTo(X-24,GY-52);x.lineTo(X-24,GY-76);x.stroke()}
  }
  else if(E==="river"){
   const off=px(.2);x.fillStyle=col(rgb([70,110,90].map(v=>v*(night?.4:1))));x.beginPath();x.moveTo(0,GY);for(let X=0;X<=W+40;X+=40)x.lineTo(X,GY-30-Math.sin((X+off)*.01)*14);x.lineTo(W,GY);x.fill();
   // نهر
   const wy=GY-6,wh=(H-GY)*.55;const wg=x.createLinearGradient(0,wy,0,wy+wh);wg.addColorStop(0,rgb(night?[20,40,80]:[90,160,205]));wg.addColorStop(1,rgb(night?[10,25,55]:[50,120,170]));x.fillStyle=ink||wg;x.fillRect(0,wy,W,wh);
   x.strokeStyle=ink||"#ffffff66";x.lineWidth=2;const off2=px(.7);for(let r=0;r<5;r++){x.beginPath();const Y=wy+14+r*(wh/5);for(let X=0;X<=W;X+=20)x.lineTo(X,Y+Math.sin((X+off2)*.03+t*1.5+r)*3);x.stroke()}
   // الضفة
   x.fillStyle=col(rgb([150,120,75].map(v=>v*(night?.45:1))));x.fillRect(0,wy+wh,W,H-wy-wh);
   const off3=px(1.1);for(let k=-1;k<5;k++){const X=((k*380+off3)%(W+760)+W+760)%(W+760)-200;x.strokeStyle=col("#5a4023");x.lineWidth=8;x.beginPath();x.moveTo(X,wy+wh+12);x.lineTo(X+4,wy+wh-90);x.stroke();x.fillStyle=col("#2f6b3a");for(let a=0;a<5;a++){x.beginPath();x.ellipse(X+4+Math.cos(a*1.3)*34,wy+wh-96+Math.sin(a*1.3)*12,30,8,a*1.3-.3,0,TAU);x.fill()}}
  }
  else if(E==="home"||E==="office"){
   x.save();x.translate(-(cam.kx||0),0);
   const wall=E==="home"?[222,205,180]:[205,215,225];x.fillStyle=col(rgb(wall.map(v=>v*(night?.5:1))));x.fillRect(-W*2,0,W*5,GY);
   // شباك
   const wx=((px(.2)%W)+W)%W;const winX=W*.12+(wx*0),winW=W*.2;x.fillStyle=ink||rgb(night?[20,30,70]:[160,205,235]);x.fillRect(winX,GY*.18,winW,GY*.42);x.strokeStyle=col("#fff");x.lineWidth=6;x.strokeRect(winX,GY*.18,winW,GY*.42);x.beginPath();x.moveTo(winX+winW/2,GY*.18);x.lineTo(winX+winW/2,GY*.6);x.stroke();
   if(E==="home"){x.fillStyle=col(rgb([150,95,80].map(v=>v*(night?.5:1))));x.fillRect(W*.55,GY-150,W*.3,150);x.fillRect(W*.55,GY-230,W*.3,90);x.fillStyle=col(rgb([180,120,100].map(v=>v*(night?.5:1))));x.fillRect(W*.55-14,GY-100,W*.3+28,40)}
   else{x.fillStyle=col(rgb([120,90,60].map(v=>v*(night?.5:1))));x.fillRect(W*.55,GY-110,W*.3,14);x.fillRect(W*.58,GY-96,10,96);x.fillRect(W*.82,GY-96,10,96);x.fillStyle=col("#2b2f36");x.fillRect(W*.62,GY-150,W*.1,40)}
   x.fillStyle=col(rgb((E==="home"?[150,110,80]:[120,125,135]).map(v=>v*(night?.5:1))));x.fillRect(-W*2,GY,W*5,H*2);x.restore();
  }
  else if(E==="beach"){
   const wg=x.createLinearGradient(0,GY*.55,0,GY);wg.addColorStop(0,rgb(night?[15,35,75]:[70,150,200]));wg.addColorStop(1,rgb(night?[25,60,100]:[130,195,225]));x.fillStyle=ink||wg;x.fillRect(0,GY*.55,W,GY*.45+6);
   x.strokeStyle=ink||"#ffffff88";x.lineWidth=3;const off=px(.3);for(let r=0;r<4;r++){x.beginPath();const Y=GY*.62+r*28;for(let X=0;X<=W;X+=16)x.lineTo(X,Y+Math.sin((X+off)*.02+t*1.8+r)*5);x.stroke()}
   groundFill(rgb([238,214,160].map(v=>v*(night?.45:1))));
   const off3=px(1.2);for(let k=-1;k<4;k++){const X=((k*600+off3)%(W+1200)+W+1200)%(W+1200)-300;x.strokeStyle=col("#6b4a26");x.lineWidth=10;x.beginPath();x.moveTo(X,GY+10);x.quadraticCurveTo(X+20,GY-90,X+8,GY-180);x.stroke();x.fillStyle=col("#2e8b4a");for(let a=0;a<6;a++){const an=a/6*TAU;x.beginPath();x.ellipse(X+8+Math.cos(an)*36,GY-180+Math.sin(an)*14,40,7,an,0,TAU);x.fill()}}
  }
  // شمس / قمر
  if(E!=="home"&&E!=="office"&&E!=="plain"){
   const sx=W*.8-cam.x*.05,sy=GY*.25+(p.time==="sunset"?GY*.35:0);
   if(p.time==="night"){x.fillStyle=ink||"#f4f1d8";x.beginPath();x.arc(sx,sy,28,0,TAU);x.fill();const rr=rnd(77);x.fillStyle=ink||"#fff";for(let i=0;i<50;i++){const X=rr()*W,Y=rr()*GY*.6;x.globalAlpha=.4+.6*Math.abs(Math.sin(t*2+i));x.fillRect(X,Y,2,2)}x.globalAlpha=1}
   else{const rg=x.createRadialGradient(sx,sy,0,sx,sy,90);rg.addColorStop(0,p.time==="sunset"?"#ffb05a":"#fff6c2");rg.addColorStop(1,"#ffffff00");x.fillStyle=rg;x.fillRect(sx-100,sy-100,200,200);x.fillStyle=ink||(p.time==="sunset"?"#ff9a3c":"#ffe27a");x.beginPath();x.arc(sx,sy,34,0,TAU);x.fill()}
  }
 }

 /* ---------- رسم الشخصية ---------- */
 function drawFig(x,f,P,cx,GY,s,col,p,t,idx){
  const lw=Math.max(3,s*.034);
  const yw=((f.yaw||0)+(f.spin||0)*t)*Math.PI/180,cY=Math.cos(yw),sY=Math.sin(yw),fxs=cY,dz=sY,sg=cY<0?-1:1;
  const style=p.style;const sketch=style==="sketch";
  const jr=rnd(idx*91+Math.floor(t*10));
  const J=()=>sketch?(jr()-.5)*s*.012:0;
  x.save();x.translate(cx+P.gx*s*sg,GY);
  // قدم الدوران = الأرض
  x.rotate(P.rot*sg);
  x.scale(1,P.sy);
  x.lineCap="round";x.lineJoin="round";x.strokeStyle=col;x.fillStyle=col;x.lineWidth=lw;
  if(style==="neon"){x.shadowColor=col;x.shadowBlur=s*.05}
  const legT=.22*s,legS=.23*s,torso=.31*s,armU=.15*s,armF=.15*s,hr=.085*s;
  const hipY=-(legT+legS)*(1)+(-P.y*s*(-1))*0; // الحوض
  const hy=-(legT+legS)-(-P.y)*s*1;
  const hx=0;
  const seg=(x0,y0,a,L)=>[x0+Math.sin(a)*L*fxs,y0+Math.cos(a)*L];
  const line=(a,b,c,d)=>{x.beginPath();x.moveTo(a+J(),b+J());x.lineTo(c+J(),d+J());x.stroke()};
  const sh=[hx+Math.sin(P.lean)*torso*fxs,hy-Math.cos(P.lean)*torso];
  const drawArm=(A,k)=>{const rx=sh[0]+(k?1:-1)*sY*s*.075,ry=sh[1],e=seg(rx,ry,A[0],armU),h=seg(e[0],e[1],A[1],armF);x.beginPath();x.moveTo(rx,ry);x.lineTo(e[0],e[1]);x.lineTo(h[0],h[1]);x.stroke();return h};
  const drawLeg=(L,k0)=>{const lx=hx+(k0?1:-1)*sY*s*.04,k=seg(lx,hy,L[0],legT),fo=seg(k[0],k[1],L[1],legS);x.beginPath();x.moveTo(lx,hy);x.lineTo(k[0],k[1]);x.lineTo(fo[0],fo[1]);x.lineTo(fo[0]+s*.045*(Math.abs(sY)>.6?0:fxs),fo[1]);x.stroke()};
  // ظل خفيف للجهة البعيدة
  x.globalAlpha=.55;drawLeg(P.L[1],1);const hB=drawArm(P.A[1],1);x.globalAlpha=1;
  // جسم
  x.beginPath();x.moveTo(hx,hy);x.lineTo(sh[0],sh[1]);x.stroke();
  if(f.dress){x.beginPath();x.moveTo(sh[0],sh[1]+s*.02);x.lineTo(hx-s*.14,hy+s*.1);x.lineTo(hx+s*.14,hy+s*.1);x.closePath();x.globalAlpha=.85;x.fill();x.globalAlpha=1}
  if(f.tie){const sw=Math.sin(t*5)*s*.01*(P.speed?3:1);x.fillStyle="#c0392b";x.beginPath();x.moveTo(sh[0],sh[1]+s*.01);x.lineTo(sh[0]-s*.018+sw,sh[1]+s*.1);x.lineTo(sh[0]+s*.018+sw,sh[1]+s*.1);x.closePath();x.fill();x.fillStyle=col}
  drawLeg(P.L[0],0);const hF=drawArm(P.A[0],0);
  if(Math.abs(sY)>.25){const a=Math.abs(sY);x.beginPath();x.moveTo(sh[0]-a*s*.075,sh[1]);x.lineTo(sh[0]+a*s*.075,sh[1]);x.moveTo(hx-a*s*.04,hy);x.lineTo(hx+a*s*.04,hy);x.stroke()}
  // رأس
  const ha=(P.lean+P.tilt)*fxs+(P.nod||0)*0;const hcx=sh[0]+Math.sin(P.lean+P.tilt)*(hr*1.35)*fxs,hcy=sh[1]-Math.cos(P.lean+P.tilt)*(hr*1.35)+(P.nod||0)*hr*.25;
  x.save();x.translate(hcx,hcy);x.rotate(ha);
  x.beginPath();x.arc(0,0,hr,0,TAU);
  if(style==="bw"||style==="blueprint"||style==="sketch"){x.fillStyle=style==="blueprint"?"#0f3d7a":"#ffffff";x.fill()}else if(style==="neon"){x.fillStyle="#00000055";x.fill()}else{x.fillStyle="#f2d7b5";x.fill()}
  x.stroke();
  // وش (يتبع اتجاه الجسم 360: yaw)
  x.fillStyle=col;x.shadowBlur=0;const E=f.expr;
  const vis=dz>-.25,fz=Math.max(0,dz),fxo=cY*hr*.5*(1-.35*fz);
  const ex=hr*.38*(.28+.72*fz),ey=-hr*.12-(P.brow||0)*hr*.05;
  if(vis){
   const blink=P.blink||E==="tired";
   const eyeR=E==="shocked"?hr*.2:hr*.11;
   if(blink){x.lineWidth=lw*.6;line(fxo-ex-hr*.14,ey,fxo-ex+hr*.14,ey);line(fxo+ex-hr*.14,ey,fxo+ex+hr*.14,ey)}
   else{x.beginPath();x.arc(fxo-ex,ey,eyeR,0,TAU);x.arc(fxo+ex,ey,eyeR,0,TAU);x.fill()}
   x.lineWidth=lw*.6;
   const bl=(P.brow||0)*hr*.22;
   if(E==="angry"){line(fxo-ex-hr*.22,ey-hr*.28,fxo-ex+hr*.2,ey-hr*.12);line(fxo+ex+hr*.22,ey-hr*.28,fxo+ex-hr*.2,ey-hr*.12)}
   else if(E==="sad"){line(fxo-ex-hr*.2,ey-hr*.1,fxo-ex+hr*.2,ey-hr*.28);line(fxo+ex+hr*.2,ey-hr*.1,fxo+ex-hr*.2,ey-hr*.28)}
   else if(bl>0){line(fxo-ex-hr*.18,ey-hr*.3-bl,fxo-ex+hr*.18,ey-hr*.3-bl);line(fxo+ex-hr*.18,ey-hr*.3-bl,fxo+ex+hr*.18,ey-hr*.3-bl)}
   const my=hr*.42,mx=fxo*1.15,mo=Math.max(P.mouth||0,E==="shocked"?.8:0);x.beginPath();
   const mw=hr*(.2+.14*(P.mw||0)-.1*(P.mr||0))*(.45+.55*fz+.25*(1-fz));
   if(mo>.12){x.ellipse(mx,my,mw,hr*(.05+.26*mo),0,0,TAU);x.fill()}
   else if(P.speaking){x.moveTo(mx-hr*.2*(.4+.6*fz+.3),my);x.lineTo(mx+hr*.2*(.4+.6*fz+.3),my);x.stroke()}
   else if(E==="happy"){x.arc(mx,my-hr*.1,hr*.32*(.5+.5*fz),.15*Math.PI,.85*Math.PI);x.stroke()}
   else if(E==="sad"||E==="angry"){x.arc(mx,my+hr*.35,hr*.3*(.5+.5*fz),1.15*Math.PI,1.85*Math.PI);x.stroke()}
   else{x.moveTo(mx-hr*.25*(.4+.6*fz+.3),my);x.lineTo(mx+hr*.25*(.4+.6*fz+.3),my);x.stroke()}
   if(P.tears||E==="sad"&&P.z!==3){x.strokeStyle="#4aa3ff";x.lineWidth=lw*.5;for(let k=0;k<2;k++){const ph=(t*1.5+k*.5)%1;line(fxo-ex+k*ex*2,ey+hr*.15,fxo-ex+k*ex*2,ey+hr*.15+ph*hr*1.4)}x.strokeStyle=col}
   x.lineWidth=lw;
   if(f.glasses){x.beginPath();x.arc(fxo-ex,ey,hr*.3,0,TAU);x.arc(fxo+ex,ey,hr*.3,0,TAU);x.moveTo(fxo-ex+hr*.3,ey);x.lineTo(fxo+ex-hr*.3,ey);x.lineWidth=lw*.55;x.stroke();x.lineWidth=lw}
  }else{ // ضهره للكاميرا: شعر بس
   x.globalAlpha=.8;x.beginPath();x.arc(0,0,hr*.96,Math.PI*1.02,Math.PI*1.98);x.lineTo(0,-hr*.1);x.closePath();x.fill();x.globalAlpha=1;
  }
  if(f.hat){x.fillStyle="#7a4b1e";x.fillRect(-hr*1.15,-hr*1.05,hr*2.3,hr*.26);x.fillRect(-hr*.7,-hr*1.75,hr*1.4,hr*.75);x.fillStyle=col}
  x.restore();
  // برّه: بروب
  if(P.prop==="box"){x.fillStyle="#b9824a";const bx=hF[0]-s*.05,by=hF[1]-s*.07;x.fillRect(bx,by,s*.16,s*.14);x.strokeRect(bx,by,s*.16,s*.14)}
  if(P.prop==="ball"){x.fillStyle="#d64545";x.beginPath();x.arc(hF[0]+s*.03,hF[1]-s*.04,s*.04,0,TAU);x.fill()}
  if(P.prop==="rope"){x.lineWidth=lw*.6;line(hF[0],hF[1],hF[0]+s*.5,hF[1]+s*.18)}
  if(P.z===3){x.fillStyle=col;x.font="700 "+s*.12+"px Cairo,sans-serif";for(let k=0;k<3;k++){const ph=(t*.6+k/3)%1;x.globalAlpha=1-ph;x.fillText("z",sh[0]+s*.1+ph*s*.15,hcy-s*.1-ph*s*.25-k*4)}x.globalAlpha=1}
  if(P.fx){x.fillStyle="#ffcc00";x.beginPath();for(let k=0;k<8;k++){const a=k/8*TAU,r=k%2?s*.05:s*.12;x.lineTo(hF[0]+s*.1+Math.cos(a)*r,hF[1]+Math.sin(a)*r)}x.closePath();x.fill()}
  x.restore();
 }

 function drawShadow(x,cx,GY,s,TD,p,P){
  if(p.light!=="sun"&&p.light!=="street"&&p.light!=="lamp")return;
  if(TD.sun<=0&&p.light==="sun")return;
  const dir=p.light==="sun"?(p.time==="sunset"?-1.6:-.6):0;
  x.save();x.translate(cx+dir*s*.3,GY+s*.03);x.scale(1+Math.abs(dir)*.8,.18);x.globalAlpha=.22*(p.light==="sun"?TD.sun:.7);x.fillStyle="#000";x.beginPath();x.arc(0,0,s*.16*(1+Math.abs(P.y)),0,TAU);x.fill();x.restore();
 }
 let x; // سياق مؤقت للظل
 function figX(i,n,W){return W*((i+1)/(n+1))}

 /* ---------- كلام: خط زمني للفم من النص (مقاطع) أو من ملف صوت ---------- */
 const VOW={"ا":[.95,0,0],"أ":[.95,0,0],"آ":[1,0,0],"إ":[.8,0,0],"ى":[.8,0,.2],"و":[.5,1,0],"ي":[.45,0,1],"ة":[.35,0,.3],"َ":[.8,0,0],"ُ":[.5,1,0],"ِ":[.4,0,1],
  a:[.95,0,0],e:[.6,0,.6],i:[.45,0,1],o:[.6,1,0],u:[.5,1,0]};
 const BILAB="مبفmbpfv";
 const SPK=1.25; // ثابت بطء: ~150 كلمة/دقيقة تقريبًا زي أصوات TTS العربية
 const spCache={};
 function buildSpeech(text){
  text=String(text||"");if(spCache[text])return spCache[text];
  const ev=[],words=[];let tc=0,ws=null,wl=0,wi=0,k=0;
  const push=(w,o,r,wd)=>{w*=SPK;ev.push({t0:tc,t1:tc+w,o:o,r:r,wd:wd});tc+=w};
  const endW=()=>{if(ws!==null){words.push({t0:ws,t1:tc,len:wl,i:wi++});ws=null;wl=0}};
  for(const ch of text){
   if(/\s/.test(ch)){endW();push(.09,0,0,0);continue}
   if(/[.!؟?،,؛;:…\-]/.test(ch)){endW();push(/[.!؟?…]/.test(ch)?.3:.15,0,0,0);continue}
   if(ws===null){ws=tc;wl=0}wl++;
   const v=VOW[ch];
   if(v)push(.08,v[0],v[1],v[2]);
   else if(BILAB.indexOf(ch)>=0)push(.06,0,0,0);
   else{k++;push(.065,k%2?.55:.3,0,0)}
  }
  endW();
  const beats=[];words.forEach((w,i)=>{if(i===0||(w.len>=4&&i%2===0)||(w.len>=6))beats.push(w.t0)});
  const sp={total:tc,ev,words,beats};spCache[text]=sp;return sp;
 }
 const AUD={}; // ملفات صوت متحمّلة (مش بتتحفظ مع المشروع)
 function audioSpeech(id){return AUD[id]||null}
 function mouthAt(sp,t){
  const ev=sp.ev;if(!ev.length)return{o:0,r:0,wd:0};
  let lo=0,hi=ev.length-1;
  while(lo<hi){const m=(lo+hi+1)>>1;if(ev[m].t0<=t)lo=m;else hi=m-1}
  const c=ev[lo],pv=ev[Math.max(0,lo-1)];
  if(t<c.t0||t>c.t1+.1)return{o:0,r:0,wd:0};
  const k=sm((t-c.t0)/Math.max(.02,(c.t1-c.t0)*.55));
  return{o:mix(pv.o,c.o,k),r:mix(pv.r,c.r,k),wd:mix(pv.wd,c.wd,k)};
 }
 function beatEnv(beats,t){
  let g=0,idx=0;
  for(let i=0;i<beats.length;i++){const d=t-beats[i];let v=0;
   if(d>=-.14&&d<0)v=sm((d+.14)/.14);else if(d>=0&&d<1.2)v=Math.exp(-d*3);
   if(v>g){g=v;idx=i}}
  return{g,idx};
 }
 const GEST={stand:1,talk:1,explain:1,point:1,think:1,shrug:1};
 function speakFx(P,f,p,t,i){
  const sa=p.say;if(!sa||(sa.fig|0)!==i)return;
  const au=sa.env&&sa.env.data&&sa.env.data.length?envInfo(sa.env):null;
  if(!au&&!sa.text)return;
  const sp=au?null:buildSpeech(sa.text);
  const tt=(t-(sa.t0==null?.25:sa.t0))*(sa.rate||1);
  const total=au?au.dur:sp.total;
  P.speaking=1;
  if(tt<0||tt>total+.15){if(f.act==="talk")P.mouth=0;return}
  let g=0,gi=0;
  if(au){const k=Math.min(au.env.length-1,Math.max(0,Math.floor(tt*au.rate)));P.mouth=clamp(au.env[k]*1.15,0,1);P.mw=.3;P.mr=P.mouth>.6?.2:0;const be=beatEnv(au.beats,tt);g=be.g;gi=be.idx}
  else{const m=mouthAt(sp,tt);P.mouth=m.o;P.mr=m.r;P.mw=m.wd;const be=beatEnv(sp.beats,tt);g=be.g;gi=be.idx}
  if(GEST[f.act]){
   const ar=gi%2,A=P.A;
   const open=[.28+.55*g+Math.sin(tt*2.1)*.05,.95+.75*g+Math.sin(tt*2.7)*.06];
   const rest=[.1+.05*Math.sin(tt*1.3),.15+.05*Math.sin(tt*1.9)];
   if(f.act==="stand"||f.act==="talk"||f.act==="explain"){A[ar]=open;A[1-ar]=rest;if(f.act!=="explain"&&g>.5&&gi%3===0)A[1-ar]=[.28+.4*g,.9+.5*g]}
   P.tilt+=.045*Math.sin(tt*1.7)+.06*g*(gi%2?-1:1);P.nod=g;P.y+=.012*g;P.lean+=.035*g;P.brow=g;
  }
  P.blink=((tt*.37+i*.19)%1)<.05?1:0;
 }
 /* ---------- كيفريمز (باث/سرعة/تسهيل/دوران) ---------- */
 function bez(x1,y1,x2,y2){return u=>{if(u<=0)return 0;if(u>=1)return 1;let a=u;for(let k=0;k<8;k++){const cx=3*x1*a*(1-a)*(1-a)+3*x2*a*a*(1-a)+a*a*a-u;const d=3*x1*(1-a)*(1-a)+6*(x2-x1)*a*(1-a)+3*(1-x2)*a*a;if(Math.abs(d)<1e-5)break;a-=cx/d;a=clamp(a,0,1)}return 3*y1*a*(1-a)*(1-a)+3*y2*a*a*(1-a)+a*a*a}}
 const EASE={linear:u=>u,smooth:sm,in:u=>u*u*u,out:u=>1-Math.pow(1-u,3),inout:u=>u<.5?4*u*u*u:1-Math.pow(-2*u+2,3)/2,
  back:u=>{const c1=1.70158,c3=c1+1;return 1+c3*Math.pow(u-1,3)+c1*Math.pow(u-1,2)},
  bounce:u=>{const n=7.5625,d=2.75;if(u<1/d)return n*u*u;if(u<2/d)return n*(u-=1.5/d)*u+.75;if(u<2.5/d)return n*(u-=2.25/d)*u+.9375;return n*(u-=2.625/d)*u+.984375},
  elastic:u=>u===0||u===1?u:Math.pow(2,-10*u)*Math.sin((u*10-.75)*(TAU/3))+1,hold:u=>u<1?0:1};
 if(window.A12)for(const n in A12.EASE)if(!EASE[n])EASE[n]=A12.EASE[n];
 const bzc={};
 function easeFn(e){
  if(!e)return EASE.smooth;if(EASE[e])return EASE[e];
  if(typeof e==="string"&&e.indexOf("b:")===0){if(bzc[e])return bzc[e];const a=e.slice(2).split(",").map(Number);if(a.length===4&&a.every(isFinite)){return bzc[e]=bez(a[0],a[1],a[2],a[3])}}
  return EASE.smooth;
 }
 // keys: [{t:ثواني, e:تسهيل للمقطع اللي بعده, ...قيم}] → قيمة كل خاصية بالتداخل بين المفاتيح (غير الموجودة تفضل على الافتراضي)
 function evalKeys(keys,t,def){
  const out=Object.assign({},def);if(!keys||!keys.length)return out;
  const ks=keys.slice().sort((a,b)=>a.t-b.t);
  Object.keys(def).forEach(prop=>{
   const pk=ks.filter(k=>k[prop]!=null&&isFinite(k[prop]));if(!pk.length)return;
   if(t<=pk[0].t){out[prop]=pk[0][prop];return}
   const L=pk[pk.length-1];if(t>=L.t){out[prop]=L[prop];return}
   for(let i=0;i<pk.length-1;i++){const a=pk[i],b=pk[i+1];if(t>=a.t&&t<b.t){const u=(t-a.t)/Math.max(1e-6,b.t-a.t);out[prop]=mix(a[prop],b[prop],easeFn(a.e)(u));return}}
  });
  return out;
 }
 const CAMDEF={x:0,y:0,z:1,r:0,sh:0};
 const FIGDEF={x:0,y:0,s:1,yaw:null};
 /* بريسيتات جاهزة (بتتحط كمفاتيح قابلة للتعديل بعدها) */
 const CAMPRE={
  push_in:{n:"دفع للداخل (دراما)",k:d=>[{t:0,z:1,e:"inout"},{t:d,z:1.35}]},
  pull_out:{n:"سحب للخارج",k:d=>[{t:0,z:1.4,e:"inout"},{t:d,z:1}]},
  pan_lr:{n:"بان شمال ليمين",k:d=>[{t:0,x:-.12,e:"smooth"},{t:d,x:.12}]},
  pan_rl:{n:"بان يمين لشمال",k:d=>[{t:0,x:.12,e:"smooth"},{t:d,x:-.12}]},
  crane_up:{n:"كرين لفوق",k:d=>[{t:0,y:-.1,z:1.1,e:"inout"},{t:d,y:.12,z:1}]},
  push_over:{n:"تقريب بتجاوز (follow-through)",k:d=>[{t:0,z:1,e:"overshoot"},{t:d,z:1.35}]},
  whip_ant:{n:"بان بتوقّع (anticipation)",k:d=>[{t:0,x:0,e:"anticip"},{t:d,x:.5}]},
  whip:{n:"ويب بان سريع",k:d=>[{t:0,x:-.4,e:"out"},{t:Math.min(.35,d/3),x:0},{t:d,x:0}]},
  zoom_snap:{n:"زووم سريع + اهتزاز",k:d=>[{t:0,z:1,sh:0,e:"out"},{t:.15,z:1.6,sh:.8,e:"out"},{t:Math.min(d,.8),z:1.5,sh:0},{t:d,z:1.5}]},
  roll:{n:"ميلان كاميرا (دوتش)",k:d=>[{t:0,r:0,e:"inout"},{t:d,r:8}]},
  spin360:{n:"لفة 360 كاميرا",k:d=>[{t:0,r:0,e:"inout"},{t:d,r:360}]},
  hitch:{n:"دولي زووم (هيتشكوك)",k:d=>[{t:0,z:1,e:"inout"},{t:d,z:1.6}]},
  shake_long:{n:"اهتزاز مستمر",k:d=>[{t:0,sh:.5},{t:d,sh:.5}]},
  float:{n:"طفو ناعم",k:d=>[{t:0,x:-.02,y:-.01,e:"inout"},{t:d/2,x:.02,y:.012,e:"inout"},{t:d,x:-.02,y:-.01}]}
 };
 const FIGPRE={
  l2r:{n:"يعدّي شمال لليمين",k:d=>[{t:0,x:-.62,yaw:0,e:"linear"},{t:d,x:.62,yaw:0}]},
  r2l:{n:"يعدّي يمين للشمال",k:d=>[{t:0,x:.62,yaw:180,e:"linear"},{t:d,x:-.62,yaw:180}]},
  enter_l:{n:"يدخل من الشمال ويقف",k:d=>[{t:0,x:-.6,yaw:0,e:"out"},{t:Math.min(d,2.2),x:0,yaw:0},{t:Math.min(d,2.2)+.4,yaw:90,e:"smooth"},{t:d+.4,yaw:90}]},
  to_camera:{n:"يقرّب للكاميرا",k:d=>[{t:0,s:.55,yaw:90,e:"inout"},{t:d,s:1.15,yaw:90}]},
  away:{n:"يمشي بعيد (ضهره)",k:d=>[{t:0,s:1.1,yaw:270,e:"inout"},{t:d,s:.5,yaw:270}]},
  turntable:{n:"لفة 360 حوالين نفسه",k:d=>[{t:0,yaw:0,e:"linear"},{t:d,yaw:360}]},
  turn_cam:{n:"يلف ويبص للكاميرا",k:d=>[{t:0,yaw:0,e:"inout"},{t:Math.min(d,1.2),yaw:90}]},
  bounce_in:{n:"يدخل بنطّة",k:d=>[{t:0,y:.5,s:.8,e:"bounce"},{t:Math.min(d,1.2),y:0,s:1}]},
  circle:{n:"بيلف دايرة",k:d=>{const a=[];for(let i=0;i<=8;i++){const u=i/8,th=u*TAU;a.push({t:u*d,x:Math.sin(th)*.3,s:1+Math.cos(th)*.12,yaw:(u*360+0)%360||0,e:"linear"})}a[8].yaw=360;return a}},
  jump_across:{n:"يقفز عبر المشهد",k:d=>{const a=[];for(let i=0;i<=6;i++){const u=i/6;a.push({t:u*d,x:-.5+u,y:Math.abs(Math.sin(u*Math.PI*3))*.18,yaw:0,e:"linear"})}return a}}
 };
 /* فقاعة كلام */
 function wrapAr(c,text,maxW){
  const words=String(text).split(/\s+/),lines=[];let cur="";
  words.forEach(w=>{const tst=cur?cur+" "+w:w;if(c.measureText(tst).width>maxW&&cur){lines.push(cur);cur=w}else cur=tst});
  if(cur)lines.push(cur);return lines;
 }
 function drawBubble(c,text,tx,ty,W,H,k){
  c.save();c.setTransform(1,0,0,1,0,0);
  const fs=Math.round(H*.04);c.font="700 "+fs+"px Cairo,Tajawal,system-ui,sans-serif";c.direction="rtl";c.textAlign="center";c.textBaseline="middle";
  const lines=wrapAr(c,text,W*.34).slice(0,4);const lh=fs*1.35;
  const bw=Math.max(...lines.map(l=>c.measureText(l).width))+fs*1.4,bh=lines.length*lh+fs*.9;
  let bx=clamp(tx-bw/2,10,W-bw-10),by=clamp(ty-bh-fs*1.6,10,H-bh-10);
  const sc=outB(k);c.translate(tx,by+bh);c.scale(sc,sc);c.translate(-tx,-(by+bh));
  c.fillStyle="#fff";c.strokeStyle="#222";c.lineWidth=3;
  c.beginPath();c.roundRect?c.roundRect(bx,by,bw,bh,fs*.7):c.rect(bx,by,bw,bh);c.fill();c.stroke();
  const tx2=clamp(tx,bx+fs,bx+bw-fs);c.beginPath();c.moveTo(tx2-fs*.5,by+bh-1);c.lineTo(tx,by+bh+fs*.9);c.lineTo(tx2+fs*.5,by+bh-1);c.closePath();c.fillStyle="#fff";c.fill();
  c.beginPath();c.moveTo(tx2-fs*.5,by+bh);c.lineTo(tx,by+bh+fs*.9);c.lineTo(tx2+fs*.5,by+bh);c.stroke();
  c.fillStyle="#111";lines.forEach((l,i)=>c.fillText(l,bx+bw/2,by+fs*.45+lh*(i+.5)));
  c.restore();
 }

 /* ---------- المشهد ---------- */
 function renderScene(cx_,p,t,W,H,sub){
  x=cx_;
  const TD=tod(p.time);if(p.style==="bw")TD.top=[250,250,250],TD.bot=[225,225,225];if(p.style==="blueprint")TD.top=[10,45,105],TD.bot=[24,80,160];const GY=H*.78;
  const figs=p.figs&&p.figs.length?p.figs.slice(0,4):DEF.figs;
  const sp=p.speed||1,tt=t*sp;
  // الكاميرا
  const cam={x:0,y:0,z:1,r:0,kx:0,sh:0};
  const c=p.cam;
  if(c==="zoomin")cam.z=1+.18*sm(t/p.dur);
  if(c==="zoomout")cam.z=1.25-.25*sm(t/p.dur);
  if(c==="push")cam.z=1+.08*(t/p.dur);
  if(c==="pan")cam.x=(t/p.dur-.5)*W*.5;
  const hasCK=p.camKeys&&p.camKeys.length;
  if(hasCK){const v=evalKeys(p.camKeys,t,CAMDEF);cam.kx=v.x*W;cam.y=v.y*H;cam.z=v.z;cam.r=v.r;cam.sh=v.sh}
  if(p.camFollow!=null&&p.camFollow>=0&&figs[p.camFollow|0]){const fi=p.camFollow|0,ff=figs[fi],fv=evalKeys(ff.keys,tt,FIGDEF);cam.kx+=(figX(fi,figs.length,W)-W/2)+fv.x*W}
  let sx=0,sy=0;if(cam.sh>0){const r=rnd(Math.floor(t*30)+3);sx=(r()-.5)*W*.02*cam.sh;sy=(r()-.5)*H*.02*cam.sh}
  if(c==="shake"){const r=rnd(Math.floor(t*30)+3);sx=(r()-.5)*W*.012;sy=(r()-.5)*H*.012}
  let scroll=0;
  const f0=figs[0];const P0=pose(f0.act,tt,p.phys,0);
  const f0k=f0.keys&&f0.keys.length>1;
  if(!f0k&&(c==="follow"||P0.speed))scroll=tt*P0.speed*W*.22*(c==="follow"?1:.8)*(-1)*(-1);
  x.save();x.setTransform(1,0,0,1,0,0);
  x.translate(W/2+sx,H*.75+sy);x.rotate(cam.r*Math.PI/180);x.scale(cam.z,cam.z);x.translate(-W/2,-H*.75+cam.y);
  drawEnv(x,p,tt,W,H,GY,cam,scroll,TD,rnd(5));
  const n=figs.length;
  if(p.style==="neon"){x.save();x.setTransform(1,0,0,1,0,0);x.fillStyle="#05060f";x.globalAlpha=.72;x.fillRect(0,0,W,H);x.restore()}
  // الشخصيات (مع موشن بلور بتراكم زمني)
  const col0=p.style==="bw"?"#000":p.style==="blueprint"?"#ffffff":null;
  const speedy=figs.some(f=>["run","jump","fight","throw","celebrate"].indexOf(f.act)>=0);
  const nb=(p.blur>0.02&&speedy)?Math.round(2+p.blur*5):1;
  const span=.045*p.blur*3;
  for(let b=nb-1;b>=0;b--){
   const tb=tt-b*span/Math.max(1,nb-1||1);
   x.globalAlpha=nb===1?1:(b===0?1:(.32/nb+.05)*(1-b/nb));
   for(let i=0;i<n;i++){
    const f=figs[i];const P=pose(f.act,tb,p.phys,i);speakFx(P,f,p,tb/sp,i);
    const fk=evalKeys(f.keys,tb/ (1),FIGDEF);
    const s=H*.36*(f.size||1)*fk.s;
    const cx=figX(i,n,W)+fk.x*W-cam.kx;
    const fq=fk.yaw!=null?Object.assign({},f,{yaw:(f.yaw||0)+fk.yaw}):f;
    const gyy=GY-fk.y*H;
    if(b===0)drawShadow(x,cx,GY,s,TD,p,P);
    let col=col0||f.color||"#222";if(!col0&&p.style==="neon")col=["#39f5ff","#ff4fd8","#b6ff3c","#ffd23c"][i%4];if(!col0&&TD.dark>0){const c3=hex(col),k=Math.min(1,TD.dark*1.5);col=rgb(c3.map(v=>mix(v,235,k)))}
    const a12=f.a12k&&window.A12?A12.eval({k:f.a12k,ex:f.a12ex,sq:f.a12sq,an:f.a12an,ft:f.a12ft,sp:f.a12sp,amp:f.a12amp,ar:f.a12ar,sec:f.a12sec,d0:f.a12d0,half:0},tb):null;
    if(a12){x.save();const fx=cx+a12.tx*W,fy=gyy+a12.ty*H;x.globalAlpha*=a12.a;x.translate(fx,fy);x.rotate(a12.rot);x.scale(a12.sx*a12.s,a12.sy*a12.s);x.translate(-cx,-gyy);drawFig(x,fq,P,cx,gyy,s,col,p,tb,i);x.restore()}
    else drawFig(x,fq,P,cx,gyy,s,col,p,tb,i);
   }
  }
  x.globalAlpha=1;
  x.restore();
  // طقس
  weather(x,p,t,W,H,GY);
  // إضاءة/وقت: تعتيم فوق المشهد (بيأثر على الأرض والشخصيات)
  light(x,p,t,W,H,GY,TD,figs,n);
  // فقاعة كلام (مكانها بعد تأثير الكاميرا تقريبًا)
  if(p.say&&p.say.bubble&&p.say.text){const sa=p.say,fi=Math.min(figs.length-1,sa.fig|0),t0=sa.t0==null?.3:sa.t0;
   const au=sa.env&&sa.env.data&&sa.env.data.length?envInfo(sa.env):null;const tot=au?au.dur:buildSpeech(sa.text).total;
   if(t>=t0&&t<=t0+tot+.6){const ff=figs[fi],fv=evalKeys(ff.keys,t*sp,FIGDEF),s0=H*.36*(ff.size||1)*fv.s;
    const wx=figX(fi,figs.length,W)+fv.x*W,wy=GY-fv.y*H-s0*1.02;
    const scx=(wx-cam.kx-W/2)*cam.z+W/2,scy=(wy+cam.y-H*.75)*cam.z+H*.75;
    drawBubble(x,sa.text,scx,scy,W,H,Math.min(1,(t-t0)/.25))}}
  // كابشن
  if(p.caption){x.save();x.setTransform(1,0,0,1,0,0);const fs=Math.round(H*.058);x.font="800 "+fs+"px Cairo,Tajawal,system-ui,sans-serif";x.direction="rtl";x.textAlign="center";x.textBaseline="middle";
   const wd=Math.min(W*.9,x.measureText(p.caption).width+fs*1.2);x.fillStyle="#000000b0";const bx=W/2-wd/2,by=H-fs*2.1;x.beginPath();x.roundRect?x.roundRect(bx,by,wd,fs*1.5,fs*.3):x.rect(bx,by,wd,fs*1.5);x.fill();x.fillStyle="#fff";x.fillText(p.caption,W/2,by+fs*.78);x.restore()}
 }

 function weather(x,p,t,W,H,GY){
  const w=p.weather;if(w==="clear")return;
  x.save();x.setTransform(1,0,0,1,0,0);
  if(w==="rain"){const R=rnd(11);x.strokeStyle="#cfe6ff";x.lineWidth=2;x.globalAlpha=.7;
   for(let i=0;i<260;i++){const bx=R()*W*1.2,sp=900+R()*500,ph=R(),y=((ph*H+t*sp)%H);const X=bx-(y*.2);x.beginPath();x.moveTo(X,y);x.lineTo(X-6,y+22);x.stroke()}
   // ترشيش على الأرض
   x.globalAlpha=.6;x.lineWidth=1.5;const R2=rnd(33);for(let i=0;i<40;i++){const X=R2()*W,Y=GY+8+R2()*(H-GY-12),ph=((t*2.2+R2()*3)%1);x.beginPath();x.ellipse(X,Y,ph*16,ph*5,0,0,TAU);x.globalAlpha=.7*(1-ph);x.stroke()}
   x.globalAlpha=.18;x.fillStyle="#223";x.fillRect(0,0,W,H)}
  if(w==="dust"){const R=rnd(21);x.fillStyle="#d9b27a";for(let i=0;i<160;i++){const X=((R()*W+t*(220+R()*260))%(W+40))-20,Y=R()*H;x.globalAlpha=.35;x.fillRect(X,Y+Math.sin(t*3+i)*6,3+R()*5,2)}
   x.globalAlpha=.22;x.fillStyle="#c9a063";x.fillRect(0,0,W,H)}
  if(w==="fog"){const g=x.createLinearGradient(0,0,0,H);g.addColorStop(0,"#ffffff55");g.addColorStop(.6,"#ffffffaa");g.addColorStop(1,"#ffffff66");x.fillStyle=g;x.globalAlpha=.4;x.fillRect(0,0,W,H);
   x.globalAlpha=.25;x.fillStyle="#fff";for(let i=0;i<6;i++){const X=((i*260+t*30)%(W+400))-200;x.beginPath();x.ellipse(X,GY-40+i*14,240,36,0,0,TAU);x.fill()}}
  if(w==="wind"){x.strokeStyle="#ffffffaa";x.lineWidth=2;const R=rnd(41);for(let i=0;i<24;i++){const Y=R()*GY,ph=(t*.7+R())%1,X=ph*(W+300)-150;x.globalAlpha=.6*Math.sin(ph*Math.PI);x.beginPath();x.moveTo(X,Y);x.bezierCurveTo(X+40,Y-10,X+80,Y+10,X+130,Y);x.stroke()}}
  x.restore();
 }

 function light(x,p,t,W,H,GY,TD,figs,n){
  x.save();x.setTransform(1,0,0,1,0,0);
  let dark=TD.dark;
  // تعتيم
  if(dark>0){x.globalCompositeOperation="multiply";x.fillStyle=rgb(TD.amb.map(v=>v*255));x.globalAlpha=1;x.fillRect(0,0,W,H);x.globalCompositeOperation="source-over"}
  if(p.time==="night"||p.time==="sunset"||p.light==="lamp"||p.light==="street"||p.light==="neon"||p.light==="flicker"||p.light==="glow"){
   const L=p.light;
   let pulse=1;if(L==="flicker"){const r=rnd(Math.floor(t*14)+1);pulse=r()<.3?.25:1}
   const pools=[];
   if(L==="lamp")for(let i=0;i<n;i++)pools.push([figX(i,n,W)+W*.05,GY-H*.34,H*.5,"255,200,120",.55]);
   if(L==="street")pools.push([W*.22,GY-H*.3,H*.65,"255,220,150",.6]);
   if(L==="neon"){pools.push([W*.25,GY-H*.2,H*.6,"255,40,200",.45]);pools.push([W*.75,GY-H*.2,H*.6,"40,200,255",.45])}
   if(L==="flicker")pools.push([W*.5,GY-H*.4,H*.9,"255,235,190",.55*pulse]);
   if(L==="glow")pools.push([W*.5,GY-H*.25,H*1.0,"255,240,220",.35]);
   x.globalCompositeOperation=(p.time==="day"?"source-over":"lighter");
   pools.forEach(q=>{const g=x.createRadialGradient(q[0],q[1],0,q[0],q[1],q[2]);g.addColorStop(0,"rgba("+q[3]+","+q[4]+")");g.addColorStop(1,"rgba("+q[3]+",0)");x.fillStyle=g;x.fillRect(0,0,W,H)});
   x.globalCompositeOperation="source-over";
  }
  if(p.light==="sun"&&p.time!=="night"){const g=x.createRadialGradient(W*.8,H*.2,0,W*.8,H*.2,W*.7);g.addColorStop(0,p.time==="sunset"?"rgba(255,170,90,.35)":"rgba(255,248,200,.25)");g.addColorStop(1,"rgba(255,255,255,0)");x.globalCompositeOperation="lighter";x.fillStyle=g;x.fillRect(0,0,W,H);x.globalCompositeOperation="source-over"}
  x.restore();
 }

 /* ---------- مشاهد متعددة (حلقة) ---------- */
 const SHOT_KEYS=["env","time","weather","light","cam","camKeys","camFollow","figs","caption","say","bg","style","blur","phys"];
 function shotAt(p,t){
  if(!p.shots||!p.shots.length)return null;
  let acc=0;const n=p.shots.length;
  for(let i=0;i<n;i++){const d=Math.max(.5,+p.shots[i].dur||3);if(t<acc+d||i===n-1)return{i,s:p.shots[i],t0:acc,dur:d,tl:Math.min(t-acc,d)};acc+=d}
  return null;
 }
 function totalDur(p){return p.shots&&p.shots.length?p.shots.reduce((a,s)=>a+Math.max(.5,+s.dur||3),0):(p.dur||6)}
 function renderBase(cv,p,t,o){
  const W=p.w||1280,H=p.h||720;
  if(cv.width!==W||cv.height!==H){cv.width=W;cv.height=H}
  const c=cv.getContext("2d");c.setTransform(1,0,0,1,0,0);c.clearRect(0,0,W,H);
  if(p.rvBg){c.save();c.fillStyle=p.rvBg;c.fillRect(0,0,W,H);c.restore()}
  const sh=shotAt(p,t);
  if(!sh){renderScene(c,Object.assign({},p,o&&o.dur?{dur:o.dur}:{}),t,W,H);return}
  const q=Object.assign({},p);delete q.shots;SHOT_KEYS.forEach(k=>{if(sh.s[k]!==undefined)q[k]=sh.s[k]});q.dur=sh.dur;q.shotIdx=sh.i;
  renderScene(c,q,sh.tl,W,H);
  const fd=p.shotFade==null?.2:p.shotFade;
  if(sh.i>0&&fd>0&&sh.tl<fd){c.save();c.setTransform(1,0,0,1,0,0);c.globalAlpha=1-sm(sh.tl/fd);c.fillStyle="#000";c.fillRect(0,0,W,H);c.restore()}
 }
 /* ---------- reveal: المشهد يترسم قدامك (خلفية الأول وبعدها الشخصيات) ---------- */
 let __rvCan=null;
 function render(cv,p,t,o){
  if(!p||!p.reveal)return renderBase(cv,p,t,o);
  const W=cv.width||p.w||1280,H=cv.height||p.h||720;
  if(cv.width!==W||cv.height!==H){cv.width=W;cv.height=H}
  if(!__rvCan)__rvCan=document.createElement("canvas");
  if(__rvCan.width!==W||__rvCan.height!==H){__rvCan.width=W;__rvCan.height=H}
  renderBase(__rvCan,p,t,o);
  const c=cv.getContext("2d");c.setTransform(1,0,0,1,0,0);c.clearRect(0,0,W,H);
  if(p.rvBg){c.save();c.fillStyle=p.rvBg;c.fillRect(0,0,W,H);c.restore()}
  const dur=Math.max(.3,+p.dur||6);
  const ink1=Math.max(.05,Math.min(dur,p.rvInk==null?dur*.5:p.rvInk));
  const ch0=Math.max(0,ink1*.9);
  const ch1=Math.max(ch0+.05,Math.min(dur,p.rvChar==null?dur*.82:p.rvChar));
  const a=Math.max(0,Math.min(1,t/ink1));
  const b=Math.max(0,Math.min(1,(t-ch0)/Math.max(.001,ch1-ch0)));
  if(a>=1&&b>=1){c.drawImage(__rvCan,0,0);return}
  const cut=W*(.86*a+.14*b);
  if(cut<=0.5)return;
  const edge=(yy)=>{
   const i=Math.round(yy/(H/24));
   return Math.sin(i*1.7+t*5.5)*W*.008+Math.sin(i*.63+t*2.1)*W*.0045;
  };
  c.save();
  c.beginPath();c.moveTo(-4,0);
  const steps=24;
  for(let i=0;i<=steps;i++)c.lineTo(cut+edge(H*i/steps),H*i/steps);
  c.lineTo(-4,H);c.closePath();c.clip();
  c.drawImage(__rvCan,0,0);
  c.restore();
  if(cut<W*.995){
   const col=p.style==="bw"?"0,0,0":(p.style==="blueprint"?"255,255,255":"30,30,30");
   c.save();c.beginPath();
   for(let i=0;i<=steps;i++){const yy=H*i/steps;const xx=cut+edge(yy);i?c.lineTo(xx,yy):c.moveTo(xx,yy)}
   c.lineWidth=Math.max(1.2,W*.0032);c.strokeStyle="rgba("+col+",.42)";c.stroke();
   c.lineWidth=Math.max(2.5,W*.006);c.strokeStyle="rgba("+col+",.12)";c.stroke();
   c.restore();
  }
 }
 /* ---------- تحويل السكريبت لمشاهد (قواعد، من غير ذكاء اصطناعي) ---------- */
 const K_ENV=[["hospital",/مستشفى|عيادة|دكتور|طبيب/],["police",/قسم شرطة|قسم الشرطة|شرطة|ظابط|ضابط/],["school",/مدرسة|فصل|مدرس|حصة/],["bank",/بنك|ماكينة صراف/],["court",/محكمة|قاضي|جلسة/],["prison",/سجن|زنزانة|حبس/],
  ["market",/سوق|محل|دكان|بياع/],["cafe",/كافيه|قهوة|ع القهوة/],["farm",/مزرعة|غيط|فلاح|زرع/],["factory",/مصنع|ورشة|ماكينات/],["airport",/مطار|طيارة|رحلة طيران/],["stadium",/ملعب|ستاد|ماتش|كورة/],
  ["carIn",/جوه العربية|في العربية|داخل السيارة|ركب العربية/],["bedroom",/غرفة نوم|أوضة النوم|سرير/],["kitchen",/مطبخ/],["houseExt",/باب البيت|قدام البيت|برا البيت/],
  ["river",/نيل|نهر|كورنيش/],["beach",/شاطئ|بحر|ساحل|مصيف/],["desert",/صحرا|صحراء|رمال/],["office",/مكتب|شركة|اجتماع|ميتينج/],["home",/بيت|شقة|صالة|منزل|أوضة/],["road",/طريق سريع|طريق|اتوستراد|سفر/],["street",/شارع|حارة|ميدان|رصيف/]];
 const K_ACT=[["fight",/ضرب|خناق|اتخانق|يتخانق|عراك|اشتبك/],["fall",/وقع|كعبل|يقع|اتكعبل|سقط|اتزحلق/],["run",/جري|جرى|يجري|هرب|يهرب|ركض|بيجري/],["jump",/نط|قفز|يقفز|ينط/],["throw",/رمى|يرمي|رماه|قذف|يرمى/],["climb",/طلع|تسلق|يتسلق|يطلع/],
  ["cry",/بكى|يعيط|عيط|بيعيط|دموع|بكاء/],["surprise",/اتفاجئ|اتصدم|مفاجأة|اتخض|صدمة|مصدوم/],["celebrate",/فرح|احتفل|يحتفل|فرحان|مبسوط جدا|هتف/],["sleep",/نام|ينام|نايم|نوم/],["sit",/قعد|يقعد|جلس|يجلس|قاعد/],["shrug",/مش عارف|معرفش|مدري/],
  ["think",/فكر|يفكر|بيفكر|تفكير|اتساءل|استغرب/],["drag",/سحب|يسحب|جر|يجر/],["hold",/شال|حمل|يشيل|يحمل|ماسك/],["point",/شاور|أشار|يشاور|بيشاور|ده ده|بص هناك/],["walk",/مشي|يمشي|راح|رايح|ماشي|وصل|دخل/],["explain",/شرح|يشرح|بيشرح|اوضح|وضح|عرض|يعرض|قدم/],["talk",/قال|يقول|بيقول|رد|يرد|سأل|يسأل|اتكلم|تكلم|حكى|قالت|نادى/]];
 const K_EXPR=[["sad",/حزين|زعلان|حزن|مكسور/],["angry",/غضبان|عصبي|زعل|غضب|متنرفز|متضايق|متضايقة|مضايق/],["happy",/فرحان|مبسوط|سعيد|ضحك|يضحك/],["shocked",/متفاجئ|مصدوم|مندهش|اتخض/],["tired",/تعبان|مرهق|نعسان|مرهقة/]];
 const K_TIME=[["night",/ليل|الليل|بليل|منتصف الليل|ضلمة|ظلام/],["sunset",/مغرب|غروب|عصاري|الغروب/]];
 const K_WX=[["rain",/مطر|شتا|تمطر|بتمطر/],["dust",/غبار|ترابية|عاصفة رملية/],["fog",/ضباب|شبورة/],["wind",/رياح|ريح|هوا شديد/]];
 const K_PROP=[["money",/فلوس|مبلغ|جنيه|رشوة|دولار/],["coins",/عملات|فكة|قروش/],["chart",/رسم بياني|إحصائية|ارتفاع الأسعار|نسبة|شارت/],["phone",/موبايل|تليفون|اتصل|مكالمة/],["laptop",/لابتوب|كمبيوتر/],["clock",/ساعة|وقت|تأخر|ميعاد/],["cloud",/سحابة|غيمة|غيوم/],["sun",/شمس/],["house",/بيت|منزل/],["car",/عربية|سيارة|عربيته/],["plane",/طيارة|طائرة/],["boat",/مركب|سفينة|قارب/],["map",/خريطة|خرايط/],["bottle",/زجاجة|ازازة|مية|عصير/],["bread",/عيش|خبز/],["box",/صندوق|كرتونة|علبة/],["arrow",/سهم|اتجاه/],["sign",/لافتة|يافطة|إعلان/],["bomb",/قنبلة|انفجار|متفجرات/],["heart",/قلب|حب|بحبك|عشق/]];
 const KAMS=[["fight",["shake"]],["fall",["shake"]],["run",["follow"]],["walk",["pan"]],["surprise",["zoomin"]],["angry",["zoomin"]]];
 function firstMatch(tbl,s){for(const r of tbl)if(r[1].test(s))return r[0];return null}
 function parseScript(text,opt){
  opt=opt||{};
  text=String(text||"").replace(/\r/g,"").trim();if(!text)return[];
  // 1) نقسّم لكتل: سطر فاضي أو "مشهد" أو ---
  let blocks=text.split(/\n\s*\n|\n?\s*-{3,}\s*\n?|\n(?=\s*(?:مشهد|scene)\b)/i).map(b=>b.trim()).filter(Boolean);
  // 2) لو كتلة واحدة طويلة: قسّم بالجمل (2 جملة لكل مشهد)
  if(blocks.length===1){
   const sent=blocks[0].split(/(?<=[.!؟?])\s+|\n+/).map(x=>x.trim()).filter(Boolean);
   if(sent.length>2){blocks=[];for(let i=0;i<sent.length;i+=2)blocks.push(sent.slice(i,i+2).join(" "))}
  }
  const shots=[];let last={env:"street",time:"day",weather:"clear"};
  blocks.forEach((b,bi)=>{
   b=b.replace(/^\s*(?:مشهد|scene)\s*\d*\s*[:\-–]?\s*/i,"");
   // أسماء المتكلمين:  "أحمد: كلام"
   const lines=b.split(/\n/).map(x=>x.trim()).filter(Boolean);
   const speakers=[],said=[],narr=[];
   lines.forEach(l=>{const m=l.match(/^([^\s:：«"“]{1,14}(?:\s[^\s:：«"“]{1,14})?)\s*[:：]\s*(.+)$/);
    if(m&&!/^(?:مشهد|scene)/i.test(m[1])){let si=speakers.indexOf(m[1]);if(si<0){speakers.push(m[1]);si=speakers.length-1}said.push({sp:si,text:m[2].replace(/^[«"“]|[»"”]$/g,"")})}
    else narr.push(l)});
   // اقتباسات « » " " داخل السرد
   const narrTxt=narr.join(" ");
   const qs=[];narrTxt.replace(/[«"“]([^»"”]{2,200})[»"”]/g,(m,g)=>{qs.push(g);return m});
   const narrClean=narrTxt.replace(/[«"“][^»"”]{2,200}[»"”]/g,"").replace(/\s+/g," ").trim();
   const all=b;
   const env=firstMatch(K_ENV,all)||last.env,time=firstMatch(K_TIME,all)||last.time,wx=firstMatch(K_WX,all)||"clear";
   // عدد الشخصيات
   let nf=Math.max(1,Math.min(4,speakers.length||1));
   if(speakers.length<2){if(/اتنين|اثنين|شخصين|صاحبين|الاتنين/.test(all))nf=Math.max(nf,2);else if(/تلاتة|ثلاثة/.test(all))nf=Math.max(nf,3);else if(/اربعة|أربعة/.test(all))nf=4}
   const figs=[];
   for(let i=0;i<nf;i++){
    const spk=said.find(s=>s.sp===i);
    const ctxTxt=spk?spk.text+" "+narrClean:narrClean||all;
    let act=firstMatch(K_ACT,narrClean||(said.length?"":all))||(spk||qs.length?"talk":"stand");
    if(spk&&(act==="stand"))act="talk";
    if(spk&&act==="walk")act="walk";
    const expr=firstMatch(K_EXPR,all)||({surprise:"shocked",cry:"sad",celebrate:"happy",fight:"angry",fall:"shocked"}[act]||"neutral");
    figs.push({act:i>0&&nf>1&&!spk?(i%2?"stand":act):act,expr,size:1,color:["#222222","#7a2e2e","#1f4e79","#3a6b35"][i],hat:0,glasses:0,tie:/كرافتة|بدلة|مدير|رجل أعمال/.test(all)&&i===0?1:0,dress:/ست|بنت|مدام|فستان|هي /.test(all)&&i===1?1:0,yaw:nf>1?(i%2?180:0):0});
   }
   let say=null;
   if(said.length){say={fig:said[0].sp,text:said.map(s=>s.text).join(" "),t0:.3}}
   else if(qs.length){say={fig:0,text:qs.join(" "),t0:.3}}
   // كاميرا
   let cam="static";const f0=figs[0].act;
   for(const r of KAMS){if(r[0]===f0||r[0]===figs[0].expr){cam=r[1][0];break}}
   if(cam==="static"&&(figs[0].act==="talk"||figs[0].act==="explain"))cam=bi%2?"push":"zoomin";
   if(cam==="static"&&bi%3===1)cam="pan";
   const wc=(narrClean||all).split(/\s+/).length+(say?say.text.split(/\s+/).length:0);
   let dur=Math.max(3,Math.min(9,Math.round((wc*.42+1)*2)/2));
   if(say){const sp=buildSpeech(say.text);dur=Math.max(dur,Math.ceil((sp.total+.8)*2)/2)}
   const light=time==="night"?"street":"sun";
   const sh={dur,env:ENVS[env]?env:"plain",time,weather:wx,light,cam,figs,caption:narrClean&&!say?narrClean:(narrClean||"").slice(0,120),say:say};
   if(!ENVS[env])sh.note="البيئة المطلوبة ("+env+") لسه مش مبنية، استخدمت سادة";
   // إكسسوار (نفس الأداة بتحط props لسه 3 بس)
   const pr=firstMatch(K_PROP,all);if(pr)sh.propHint=pr;
   if(wx==="rain")sh.light=time==="night"?"street":"sun";
   if(said.length>1){ // حوار: مشهد لكل جملة (متكلم واحد في المرة)
    said.forEach((sd,j)=>{const c=JSON.parse(JSON.stringify(sh));c.say={fig:sd.sp,text:sd.text,t0:.3};c.caption="";
     c.figs.forEach((f,fi)=>{f.act=fi===sd.sp?"talk":"stand"});
     const spj=buildSpeech(sd.text);c.dur=Math.max(3,Math.ceil((spj.total+.8)*2)/2);
     if(j>0)c.cam=j%2?"zoomin":"push";shots.push(c)});
   }else shots.push(sh);
   last={env:ENVS[env]?env:last.env,time,weather:wx};
  });
  return shots;
 }

 /* ---------- الواجهة ---------- */
 function envInfo(e){
  if(!e||!e.data)return null;if(e._i)return e._i;
  const d=e.data.map(v=>v/99),n=d.length,beats=[];let low=true,lastB=-1;
  for(let i=0;i<n;i++){if(d[i]<.18)low=true;else if(d[i]>.35&&low&&(i/e.rate-lastB)>.25){beats.push(i/e.rate);lastB=i/e.rate;low=false}}
  const info={env:d,rate:e.rate,dur:n/e.rate,beats};try{Object.defineProperty(e,"_i",{value:info,enumerable:false})}catch(x){}return info;
 }
 function bufEnv(buf){
  const ch=buf.getChannelData(0),sr=buf.sampleRate,rate=50,step=Math.floor(sr/rate),n=Math.floor(ch.length/step),raw=new Float32Array(n);
  for(let i=0;i<n;i++){let s=0;for(let j=0;j<step;j++){const v=ch[i*step+j];s+=v*v}raw[i]=Math.sqrt(s/step)}
  const sorted=Array.from(raw).sort((a,b)=>a-b),ref=sorted[Math.floor(n*.95)]||1e-6;
  const sm2=new Float32Array(n);for(let i=0;i<n;i++){const a=raw[Math.max(0,i-1)],b=raw[i],c=raw[Math.min(n-1,i+1)];sm2[i]=Math.min(1,((a+2*b+c)/4)/ref)}
  return{rate,data:Array.from(sm2,v=>Math.round(clamp(v,0,1)*99))};
 }
 function ui(h,ctx){
  const refresh=()=>ui(h,ctx);
  const P=()=>ctx.get();
  const esc=s=>String(s==null?"":s).replace(/&/g,"&amp;").replace(/"/g,"&quot;").replace(/</g,"&lt;");
  const opts=(o,v)=>Object.keys(o).map(k=>`<option value="${k}" ${v===k?"selected":""}>${o[k]}</option>`).join("");
  const sel=(attr,lbl,o,v)=>`<label class="ds-lab">${lbl}</label><select class="ds-in" ${attr}>${opts(o,v)}</select>`;
  const clone=o=>JSON.parse(JSON.stringify(o));
  const p0=P();if(!p0.figs||!p0.figs.length)p0.figs=clone(DEF.figs);
  const EASES={smooth:"ناعم",linear:"خطي",in:"بطيء ثم سريع",out:"سريع ثم بطيء",inout:"ناعم الطرفين",back:"ارتداد",bounce:"نطّ",elastic:"مطاطي",hold:"ثبات (قفزة)"};
  if(window.A12)Object.assign(EASES,A12.EASE_NAMES);
  const CAMP={};Object.keys(CAMPRE).forEach(k=>CAMP[k]=CAMPRE[k].n);
  const FIGP={};Object.keys(FIGPRE).forEach(k=>FIGP[k]=FIGPRE[k].n);
  const num=(attr,v,st,w)=>`<input type="number" class="ds-in" style="width:${w||58}px" step="${st||.05}" value="${v==null?"":v}" ${attr}>`;
  const keyRows=(keys,kind,cols,sc)=>(keys||[]).map((k,ki)=>`<div class="ds-row" style="flex-wrap:wrap;gap:3px;align-items:center;margin:2px 0">
     <span style="font-size:11px">ث</span>${num(`data-kk="${kind}" data-ki="${ki}" data-kp="t" ${sc}`,k.t,.1,52)}
     ${cols.map(c=>`<span style="font-size:11px">${c[1]}</span>${num(`data-kk="${kind}" data-ki="${ki}" data-kp="${c[0]}" ${sc}`,k[c[0]],c[2]||.05,52)}`).join("")}
     <select class="ds-in" style="width:80px" data-kk="${kind}" data-ki="${ki}" data-kp="e" ${sc}>${opts(EASES,(k.e&&EASES[k.e])?k.e:(k.e&&k.e.indexOf("b:")===0?"":"smooth"))}</select>
     <input class="ds-in" style="width:96px" placeholder="بيزييه x1,y1,x2,y2" data-kk="${kind}" data-ki="${ki}" data-kp="bz" ${sc} value="${k.e&&k.e.indexOf("b:")===0?esc(k.e.slice(2)):""}">
     <button class="ds-btn" data-kdel="${kind}" data-ki="${ki}" ${sc}>×</button></div>`).join("");
  const figUI=(f,i,sc)=>`<div class="ds-card" data-fi="${i}" ${sc} style="padding:6px;margin:6px 0;border:1px solid #ffffff22;border-radius:8px">
    <b>شخصية ${i+1}</b>
    <div class="ds-row"><select class="ds-in" data-f="act" ${sc}>${opts(ACTS,f.act)}</select><select class="ds-in" data-f="expr" ${sc}>${opts(EXPR,f.expr)}</select></div>
    <div class="ds-row"><input type="color" data-f="color" ${sc} value="${f.color||"#222222"}"><input type="range" data-f="size" ${sc} min=".6" max="1.4" step=".05" value="${f.size||1}">
    <label><input type="checkbox" data-f="hat" ${sc} ${f.hat?"checked":""}>طاقية</label><label><input type="checkbox" data-f="glasses" ${sc} ${f.glasses?"checked":""}>نضارة</label>
    <label><input type="checkbox" data-f="tie" ${sc} ${f.tie?"checked":""}>كرافتة</label><label><input type="checkbox" data-f="dress" ${sc} ${f.dress?"checked":""}>فستان</label></div>
    <label class="ds-lab">اتجاه الجسم 360° <span class="ds-slv">${Math.round(f.yaw||0)}°</span> <small>(0 = بيبص يمين، 90 = للكاميرا، 180 = شمال، 270 = ضهره)</small></label>
    <input type="range" data-f="yaw" ${sc} min="0" max="359" step="1" value="${f.yaw||0}">
    <label class="ds-lab">لفّة مستمرة (درجة/ثانية) <span class="ds-slv">${f.spin||0}</span></label><input type="range" data-f="spin" ${sc} min="-360" max="360" step="10" value="${f.spin||0}">
    <details><summary>مبادئ الأنيمشن للشخصية</summary>
     <div class="ds-row"><select class="ds-in" data-f="a12k" ${sc}>${opts(Object.assign({"":"— من غير —"},window.A12?Object.fromEntries(A12.names()):{}),f.a12k||"")}</select></div>
     ${[["a12ex","مبالغة",.3,2,.05,1],["a12sq","ضغط وتمدد",0,1.5,.05,.7],["a12an","توقّع",0,1,.05,.6],["a12ft","متابعة وتجاوز",0,1,.05,.5],["a12ar","قوس",0,1,.05,.5],["a12sec","ثانوية",0,1,.05,.5],["a12sp","توقيت/سرعة",.3,3,.05,1],["a12amp","مسافة",.3,2,.05,1],["a12d0","تأخير (ث)",0,5,.1,0]].map(r=>`<label class="ds-lab">${r[1]}</label><input type="range" data-f="${r[0]}" ${sc} min="${r[2]}" max="${r[3]}" step="${r[4]}" value="${f[r[0]]??r[5]}">`).join("")}
    </details>
    <details><summary>حركة الشخصية (مسار/سرعة/تسهيل/دوران)</summary>
     <div class="ds-row">${sel(`data-fpre="${i}" ${sc}`,"بريست جاهز",Object.assign({"":"— اختار —"},FIGP),"")}</div>
     ${keyRows(f.keys,"fk"+i,[["x","x"],["y","y"],["s","حجم"],["yaw","اتجاه°",1]],sc)}
     <button class="ds-btn" data-kadd="fk${i}" ${sc}>+ كي فريم</button> <small>x/y كسور من العرض/الارتفاع، الصفر = مكانها</small>
    </details></div>`;
  const sceneEd=(o,si)=>{const sc=`data-sh="${si}"`;const figs=o.figs&&o.figs.length?o.figs:clone(DEF.figs);const say=o.say||{};
   return `${sel(`data-sf="env" ${sc}`,"البيئة",ENVS,o.env||"street")}${sel(`data-sf="time" ${sc}`,"الوقت",TIMES,o.time||"day")}${sel(`data-sf="weather" ${sc}`,"الطقس",WEATHER,o.weather||"clear")}${sel(`data-sf="light" ${sc}`,"الإضاءة",LIGHTS,o.light||"sun")}${sel(`data-sf="cam" ${sc}`,"كاميرا سريعة",CAMS,o.cam||"static")}
    ${si>=0?`<label class="ds-lab">مدة المشهد (ث)</label>${num(`data-sf="dur" ${sc}`,o.dur,.5,70)}`:""}
    <label class="ds-lab">كابشن (عربي)</label><input class="ds-in" data-sf="caption" ${sc} value="${esc(o.caption)}">
    <div class="ds-card" style="padding:6px;margin:6px 0;border:1px solid #ffffff22;border-radius:8px"><b>${IG('mic',14)} كلام الشخصية</b>
     <div class="ds-row"><select class="ds-in" data-sy="fig" ${sc}>${figs.map((f,i)=>`<option value="${i}" ${(say.fig|0)===i?"selected":""}>شخصية ${i+1}</option>`).join("")}</select>${num(`data-sy="t0" ${sc}`,say.t0==null?.3:say.t0,.1,54)}<small>بداية الكلام (ث)</small></div>
     <textarea class="ds-in" rows="2" data-sy="text" ${sc} placeholder="النص اللي بيتقال (بيحرك الفم واليدين والراس)">${esc(say.text)}</textarea>
     <label><input type="checkbox" data-sy="bubble" ${sc} ${say.bubble?"checked":""}>فقاعة كلام</label>
     <div class="ds-acts"><button class="ds-btn" data-tts="${si}">${IG('speaker',14)} ولّد صوت Gemini وزامن الفم</button><button class="ds-btn" data-ttsadd="${si}">${IG('plus',14)} ضيف الصوت لمسار الصوت</button></div>
     <small>${say.env?"مزامنة من الصوت الحقيقي ("+(say.env.data.length/say.env.rate).toFixed(1)+" ث). ":"من غير صوت: الفم بيتحرك من النص بتوقيت تقديري. "}</small></div>
    <details><summary>${IG('camera',14)} كاميرا جوه المشهد (كي فريمز)</summary>
     <div class="ds-row">${sel(`data-cpre="1" ${sc}`,"بريست كاميرا",Object.assign({"":"— اختار —"},CAMP),"")}</div>
     <label class="ds-lab">تتبّع شخصية</label><select class="ds-in" data-sf="camFollow" ${sc}><option value="-1">بدون</option>${figs.map((f,i)=>`<option value="${i}" ${o.camFollow===i?"selected":""}>شخصية ${i+1}</option>`).join("")}</select>
     ${keyRows(o.camKeys,"ck",[["x","x"],["y","y"],["z","زووم",.05],["r","ميل°",1],["sh","اهتزاز"]],sc)}
     <button class="ds-btn" data-kadd="ck" ${sc}>+ كي فريم كاميرا</button> <button class="ds-btn" data-kclr="ck" ${sc}>مسح الكاميرا</button>
     <small>الكي فريم الفاضي = مش متحرك. التسهيل بيتطبق من الكي فريم للي بعده. x/y كسور من العرض/الارتفاع.</small></details>
    <div id="sFigs${si}">${figs.map((f,i)=>figUI(f,i,sc)).join("")}</div>
    <div class="ds-acts"><button class="ds-btn" data-add="${si}">+ شخصية</button><button class="ds-btn" data-del="${si}">- شخصية</button></div>`};
  const rng=(k,lbl,mn,mx,st)=>`<label class="ds-lab">${lbl}<span class="ds-slv" data-v="${k}">${p0[k]}</span></label><input type="range" data-k="${k}" min="${mn}" max="${mx}" step="${st}" value="${p0[k]}">`;
  const hasShots=p0.shots&&p0.shots.length;
  h.innerHTML=`
   <details ${hasShots?"":"open"}><summary><b>${IG('scroll',14)} سكريبت حلقة كاملة → مشاهد</b></summary>
    <textarea class="ds-in" id="sScr" rows="6" placeholder="الصق السكريبت هنا. افصل المشاهد بسطر فاضي. للحوار: اسم: كلام. للكلام جوه السرد: «كلام»">${esc(p0.script||"")}</textarea>
    <div class="ds-acts"><button class="ds-btn" id="sSplit">قسّم لمشاهد وابنيها</button><button class="ds-btn" id="sClear">رجوع لمشهد واحد</button></div>
    <small>التقسيم بقواعد (كلمات مفتاحية عربي) مش ذكاء اصطناعي: بيستنتج البيئة والوقت والطقس والحركة والتعبير وعدد الشخصيات والكلام والكاميرا، وكل مشهد بعدها قابل للتعديل. بيئات كتير لسه مش مبنية (بتتحط سادة مع ملاحظة).</small></details>
   ${hasShots?`<p class="ds-note">الحلقة: ${p0.shots.length} مشهد، ${totalDur(p0).toFixed(1)} ثانية. مدة العنصر على التايم لاين بتتظبط تلقائي.</p>
    ${p0.shots.map((s,i)=>`<details class="ds-card" ${i===0?"open":""}><summary><b>مشهد ${i+1}</b> · ${esc(ENVS[s.env]||s.env)} · ${(+s.dur||3).toFixed(1)}ث ${s.note?"· ⚠ "+esc(s.note):""}</summary>${sceneEd(s,i)}
      <div class="ds-acts"><button class="ds-btn" data-dup="${i}">نسخ</button><button class="ds-btn" data-up="${i}">↑</button><button class="ds-btn" data-dn="${i}">↓</button><button class="ds-btn" data-rm="${i}">حذف المشهد</button></div></details>`).join("")}
    <div class="ds-acts"><button class="ds-btn" id="sNewShot">+ مشهد جديد</button></div>`
   :sceneEd(p0,-1)}
   <hr>${sel(`id="sS"`,"الستايل (كل الحلقة)",STYLES,p0.style)}
   <label class="ds-chk" style="margin-top:6px"><input type="checkbox" id="sRv" ${p0.reveal?"checked":""}><span>يترسم قدامك (يبدأ فاضي ويتكمل)</span></label>
   <div class="ds-row" id="sRvRow" style="gap:6px;align-items:center;display:${p0.reveal?"flex":"none"}">
     <label class="ds-lab" style="margin:0;flex:1">رسم الخلفية (ث)<input class="ds-in" type="number" min="0.05" max="30" step="0.1" id="sRvInk" value="${(+((p0.rvInk==null?0:p0.rvInk)||(+(p0.dur||6))*.5)).toFixed(1)}"></label>
     <label class="ds-lab" style="margin:0;flex:1">رسم الشخصيات (ث)<input class="ds-in" type="number" min="0.05" max="30" step="0.1" id="sRvChar" value="${(+((p0.rvChar==null?0:p0.rvChar)||(+(p0.dur||6))*.82)).toFixed(1)}"></label>
   </div>
   <div class="ds-row" id="sRvBgRow" style="gap:6px;align-items:center;display:${p0.reveal?"flex":"none"}">
     <label class="ds-lab" style="margin:0;flex:1">لون اللي لسه مااترسمش<input class="ds-in" type="color" id="sRvBg" value="${p0.rvBg||"#ffffff"}"></label>
     <button class="ds-btn" id="sRvPaper" style="flex:none">ورقة بيضا</button>
     <button class="ds-btn" id="sRvNone" style="flex:none">زي خلفية المشروع</button>
   </div>
   ${rng("blur","قوة موشن بلور",0,1,.05)}${rng("phys","قوة الفيزياء (استعداد وتجاوز)",0,1,.05)}${rng("speed","سرعة",.3,2.5,.1)}${hasShots?"":rng("dur","المدة (ثانية)",2,60,1)}
   <p class="ds-note">كل حاجة مرسومة بالكود. البلور في المعاينة والتصدير مع الحركة السريعة بس. الفم: بيتحرك من منحنى الصوت الحقيقي لو ولّدت صوت Gemini (محتاج مفتاحك المحلي وإنترنت)، وإلا من النص بتوقيت تقديري. الاتجاه 360 تقريب 2.5D مش مجسم 3D.</p>`;
  // ---- ربط ----
  const getTarget=(pp,si)=>si<0?pp:pp.shots[si];
  const mut=(si,fn,re)=>{const pp=clone(P());const t=getTarget(pp,si);if(!t)return;fn(t,pp);
   if(pp.shots&&pp.shots.length){const d=totalDur(pp);pp.dur=d;try{if(window.STU){STU.dur=Math.max(.5,Math.min(600,d));const e=document.getElementById("stDur");if(e)e.value=STU.dur}}catch(x){}}
   ctx.set(si<0?{figs:pp.figs,env:pp.env,time:pp.time,weather:pp.weather,light:pp.light,cam:pp.cam,caption:pp.caption,say:pp.say,camKeys:pp.camKeys,camFollow:pp.camFollow,dur:pp.dur,shots:pp.shots}:{shots:pp.shots,dur:pp.dur});
   if(re)refresh()};
  h.querySelector("#sS").onchange=e=>ctx.set({style:e.target.value});
  {const cb=h.querySelector("#sRv");if(cb)cb.onchange=()=>{const on=cb.checked?1:0;
     const row=h.querySelector("#sRvRow");if(row)row.style.display=on?"flex":"none";
     const rowB=h.querySelector("#sRvBgRow");if(rowB)rowB.style.display=on?"flex":"none";
     const d0=Math.max(.5,+(STU&&STU.dur||p0.dur||6));
     const set={reveal:on};
     if(on){const i1=h.querySelector("#sRvInk"),i2=h.querySelector("#sRvChar");
       if(i1&&!+i1.value)i1.value=(d0*.5).toFixed(1);
       if(i2&&!+i2.value)i2.value=(d0*.82).toFixed(1);
       set.rvInk=Math.max(.05,+((i1&&i1.value)||d0*.5));set.rvChar=Math.max(.05,+((i2&&i2.value)||d0*.82));}
     ctx.set(set)};
   const bg=h.querySelector("#sRvBg");
   if(bg)bg.oninput=()=>ctx.set({rvBg:bg.value});
   {const bp=h.querySelector("#sRvPaper");if(bp)bp.onclick=()=>{if(bg)bg.value="#ffffff";ctx.set({rvBg:"#ffffff"})};
    const bn=h.querySelector("#sRvNone");if(bn)bn.onclick=()=>ctx.set({rvBg:null})}
   const i1=h.querySelector("#sRvInk"),i2=h.querySelector("#sRvChar");
   if(i1)i1.onchange=()=>ctx.set({rvInk:Math.max(.05,+i1.value||0)});
   if(i2)i2.onchange=()=>ctx.set({rvChar:Math.max(.05,+i2.value||0)});}
  h.querySelectorAll('input[type=range][data-k]').forEach(r=>r.oninput=()=>{const k=r.dataset.k;const l=h.querySelector(`[data-v="${k}"]`);if(l)l.textContent=r.value;ctx.set({[k]:+r.value})});
  const si_=el=>+el.dataset.sh;
  h.querySelectorAll("[data-sf]").forEach(el=>{el.onchange=el.oninput=()=>{const k=el.dataset.sf;let v=el.value;if(k==="dur")v=Math.max(.5,+v||3);if(k==="camFollow")v=+v;
    mut(si_(el),t=>{t[k]=v},el.tagName==="SELECT"&&(k==="env"||k==="time")?false:false);}});
  h.querySelectorAll("[data-sy]").forEach(el=>{el.onchange=el.oninput=()=>{const k=el.dataset.sy;let v=el.type==="checkbox"?el.checked:el.value;if(k==="fig"||k==="t0")v=+v||0;
    mut(si_(el),t=>{t.say=Object.assign({fig:0,text:"",t0:.3},t.say||{});t.say[k]=v;if(k==="text"){delete t.say.env;}})}});
  h.querySelectorAll("[data-fi]").forEach(card=>{const i=+card.dataset.fi,si=+card.dataset.sh;
   card.querySelectorAll("[data-f]").forEach(el=>{el.onchange=el.oninput=()=>{const k=el.dataset.f;const v=el.type==="checkbox"?(el.checked?1:0):(el.type==="range"?+el.value:el.value);
    const lab=el.previousElementSibling;if(el.type==="range"&&lab&&lab.querySelector&&lab.querySelector(".ds-slv"))lab.querySelector(".ds-slv").textContent=(k==="yaw"?Math.round(v)+"°":v);
    mut(si,t=>{t.figs=t.figs&&t.figs.length?t.figs:clone(DEF.figs);t.figs[i][k]=v})}})});
  h.querySelectorAll("[data-add]").forEach(b=>b.onclick=()=>{mut(+b.dataset.add,t=>{t.figs=t.figs&&t.figs.length?t.figs:clone(DEF.figs);if(t.figs.length<4)t.figs.push({act:"stand",expr:"neutral",size:1,color:"#222222",hat:0,glasses:0,tie:0,dress:0,yaw:0})},true)});
  h.querySelectorAll("[data-del]").forEach(b=>b.onclick=()=>{mut(+b.dataset.del,t=>{if(t.figs&&t.figs.length>1)t.figs.pop()},true)});
  // كي فريمز (كاميرا/شخصية)
  const keysOf=(t,kind)=>{if(kind==="ck"){t.camKeys=t.camKeys||[];return t.camKeys}const i=+kind.slice(2);t.figs=t.figs&&t.figs.length?t.figs:clone(DEF.figs);t.figs[i].keys=t.figs[i].keys||[];return t.figs[i].keys};
  const durOf=(t,pp)=>t.dur||pp.dur||6;
  h.querySelectorAll("[data-kk]").forEach(el=>{el.onchange=()=>{const kind=el.dataset.kk,ki=+el.dataset.ki,kp=el.dataset.kp;
    mut(si_(el),t=>{const ks=keysOf(t,kind),k=ks[ki];if(!k)return;
     if(kp==="bz"){const v=el.value.trim();if(v&&/^[-\d.\s,]+$/.test(v))k.e="b:"+v.replace(/\s+/g,"");else if(!v&&k.e&&k.e.indexOf("b:")===0)k.e="smooth"}
     else if(kp==="e"){k.e=el.value}
     else if(el.value==="")delete k[kp];else k[kp]=+el.value})}});
  h.querySelectorAll("[data-kadd]").forEach(b=>b.onclick=()=>{mut(si_(b),(t,pp)=>{const kind=b.dataset.kadd,ks=keysOf(t,kind);const lt=ks.length?Math.max(...ks.map(k=>k.t)):-1;const nk={t:+(Math.min(durOf(t,pp),lt+1)).toFixed(2),e:"smooth"};if(kind==="ck"){nk.z=1}else{nk.x=0}ks.push(nk)},true)});
  h.querySelectorAll("[data-kdel]").forEach(b=>b.onclick=()=>{mut(si_(b),t=>{keysOf(t,b.dataset.kdel).splice(+b.dataset.ki,1)},true)});
  h.querySelectorAll("[data-kclr]").forEach(b=>b.onclick=()=>{mut(si_(b),t=>{t.camKeys=[];t.camFollow=-1},true)});
  h.querySelectorAll("[data-cpre]").forEach(el=>{el.onchange=()=>{if(!el.value)return;mut(si_(el),(t,pp)=>{t.camKeys=CAMPRE[el.value].k(Math.max(1,durOf(t,pp)));t.cam="static"},true)}});
  h.querySelectorAll("[data-fpre]").forEach(el=>{el.onchange=()=>{if(!el.value)return;const i=+el.dataset.fpre;mut(si_(el),(t,pp)=>{t.figs=t.figs&&t.figs.length?t.figs:clone(DEF.figs);t.figs[i].keys=FIGPRE[el.value].k(Math.max(1,durOf(t,pp)))},true)}});
  // سكريبت ومشاهد
  h.querySelector("#sScr").oninput=e=>ctx.set({script:e.target.value});
  h.querySelector("#sSplit").onclick=()=>{const txt=h.querySelector("#sScr").value;const shots=parseScript(txt);if(!shots.length)return;
   const d=totalDur({shots});ctx.set({script:txt,shots,dur:d});try{if(window.STU){STU.dur=Math.min(600,d);const e=document.getElementById("stDur");if(e)e.value=STU.dur}}catch(x){}refresh()};
  h.querySelector("#sClear").onclick=()=>{ctx.set({shots:[]});refresh()};
  const sm_=h.querySelector("#sNewShot");if(sm_)sm_.onclick=()=>{const pp=clone(P());const last=pp.shots[pp.shots.length-1];pp.shots.push(clone(last));ctx.set({shots:pp.shots,dur:totalDur(pp)});refresh()};
  h.querySelectorAll("[data-dup]").forEach(b=>b.onclick=()=>{const pp=clone(P()),i=+b.dataset.dup;pp.shots.splice(i+1,0,clone(pp.shots[i]));ctx.set({shots:pp.shots,dur:totalDur(pp)});refresh()});
  h.querySelectorAll("[data-up]").forEach(b=>b.onclick=()=>{const pp=clone(P()),i=+b.dataset.up;if(i>0){const t=pp.shots[i];pp.shots[i]=pp.shots[i-1];pp.shots[i-1]=t;ctx.set({shots:pp.shots});refresh()}});
  h.querySelectorAll("[data-dn]").forEach(b=>b.onclick=()=>{const pp=clone(P()),i=+b.dataset.dn;if(i<pp.shots.length-1){const t=pp.shots[i];pp.shots[i]=pp.shots[i+1];pp.shots[i+1]=t;ctx.set({shots:pp.shots});refresh()}});
  h.querySelectorAll("[data-rm]").forEach(b=>b.onclick=()=>{const pp=clone(P()),i=+b.dataset.rm;pp.shots.splice(i,1);ctx.set({shots:pp.shots,dur:totalDur(pp)});refresh()});
  // صوت Gemini (دالة التطبيق الأصلية ttsOne) + مزامنة الفم من منحنى الصوت
  h.querySelectorAll("[data-tts]").forEach(b=>b.onclick=async()=>{
   const si=+b.dataset.tts,t=getTarget(P(),si),txt=t&&t.say&&t.say.text;if(!txt)return stNote("اكتب النص الأول");
   const key=localStorage.getItem("montage_gk");if(!key)return stNote("حط مفتاحك المحلي الأول (في إعدادات التعليق الصوتي)");
   if(typeof ttsOne!=="function")return stNote("توليد الصوت مش متاح في النسخة دي");
   const old=b.textContent;b.disabled=true;b.textContent="بيولد...";
   try{const voiceEl=document.getElementById("ttV"),styleEl=document.getElementById("ttS");const buf=await ttsOne(txt,voiceEl?voiceEl.value:"Kore",styleEl?styleEl.value.trim():"",key);
    const env=bufEnv(buf);TTSBUF[si+"|"+txt]=buf;
    mut(si,(tt,pp)=>{tt.say=Object.assign({fig:0,text:txt,t0:.3},tt.say||{});tt.say.env=env;tt.say.t0=tt.say.t0==null?.3:tt.say.t0;if(si>=0)tt.dur=Math.max(+tt.dur||3,Math.ceil((tt.say.t0+buf.duration+.4)*2)/2)},true)}
   catch(e){stNote("فشل توليد الصوت: "+(e&&e.message||e));b.disabled=false;b.textContent=old}});
  h.querySelectorAll("[data-ttsadd]").forEach(b=>b.onclick=()=>{
   const si=+b.dataset.ttsadd,t=getTarget(P(),si),txt=t&&t.say&&t.say.text,buf=TTSBUF[si+"|"+txt];
   if(!buf)return stNote("ولّد الصوت الأول (الصوت المتحمل بيتحفظ في الجلسة دي بس)");
   try{const c=(S.clips||[]).find(c=>c.type==="studio"&&c.st&&c.st.tool==="stickman"&&(c.id===S.sel))||(S.clips||[]).filter(c=>c.type==="studio"&&c.st&&c.st.tool==="stickman").pop();
    if(!c)return stNote("ضيف عنصر ستيك مان للتايم لاين الأول، وبعدين ضيف الصوت");
    let off=0;if(si>=0){const sh=(c.st.params.shots||[]);for(let i=0;i<si;i++)off+=Math.max(.5,+sh[i].dur||3)}
    snap();addClip({type:"audio",track:"audio",buf,name:"صوت ستيك مان",start:c.start+off+(t.say.t0||0),dur:buf.duration,p:{vol:1}});buildTL();req();toast("اتضاف الصوت على مسار الصوت")}catch(e){stNote("مقدرتش أضيف الصوت: "+(e&&e.message||e))}});
 }
 const TTSBUF={};


 STC.reg({id:ID,name:"ستيك مان",cat:"شخصيات",icon:IG("person",16),
  desc:"مشاهد ستيك مان بالكود: 1-4 شخصيات، أكشنات وتعابير، بيئات، طقس وإضاءة، وموشن بلور وفيزياء حركة",
  help:"اختار البيئة والوقت والطقس والإضاءة، وظبّط كل شخصية (حركة وتعبير ومظهر). قوة الفيزياء بتتحكم في الاستعداد والتجاوز، وقوة البلور على الحركة السريعة.",
  defaults:()=>JSON.parse(JSON.stringify(DEF)),
  size:p=>({w:p.w||1280,h:p.h||720}),
  render,ui,destroy(){}
 });
 try{window.STICK={pose,ACTS,EXPR,ENVS,parseScript,buildSpeech,mouthAt,evalKeys,CAMPRE,FIGPRE,shotAt,totalDur,_bufEnv:bufEnv}}catch(e){}
})();
