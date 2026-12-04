/* ==========================================================
   st-stickman.js — ستيك مان: مشهد بالكود (كانفس) بدون أي صور
   1-4 شخصيات، أكشنات، تعابير، بيئات بثلاث طبقات (بعيد/وسط/قريب)،
   طقس، وقت اليوم، إضاءة بتأثر على الشخصيات والأرض، موشن بلور،
   وفيزياء حركة (استعداد/تجاوز/سكوِاش) بسلايدر قوة.
   كل العشوائية بمولّد بذرة ثابت → المعاينة والتصدير نفس النتيجة.
   ========================================================== */
(function(){
 const ID="stickman",TAU=Math.PI*2;
 const ACTS={stand:"وقوف",walk:"مشي",run:"جري",jump:"نط",fall:"وقوع (كعبلة)",point:"إشارة",talk:"كلام",think:"تفكير",drag:"سحب",hold:"شايل",throw:"رمي",sit:"قعدة",celebrate:"فرحة",shrug:"مش عارف",sleep:"نوم",fight:"خناق",climb:"تسلق",cry:"عياط",surprise:"مفاجأة"};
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
  if(p.env==="plain"){x.fillStyle=p.bg;x.fillRect(0,0,W,H)}
  else{g.addColorStop(0,rgb(sk.top));g.addColorStop(1,rgb(sk.bot));x.fillStyle=g;x.fillRect(0,0,W,GY)}
  const px=(f)=>-(cam.x*f)-scroll*f; // إزاحة الطبقة حسب العمق
  const ink=bp?"#dbeaff":bw?"#111":null;
  const col=(c)=>bp?"#14498f":bw?"#e4e4e4":c;
  const night=p.time==="night";
  const E=p.env;
  function groundFill(c){x.fillStyle=col(c);x.fillRect(0,GY,W,H-GY);if(ink){x.strokeStyle=ink;x.lineWidth=3;x.beginPath();x.moveTo(0,GY);x.lineTo(W,GY);x.stroke()}}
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
   const wall=E==="home"?[222,205,180]:[205,215,225];x.fillStyle=col(rgb(wall.map(v=>v*(night?.5:1))));x.fillRect(0,0,W,GY);
   // شباك
   const wx=((px(.2)%W)+W)%W;const winX=W*.12+(wx*0),winW=W*.2;x.fillStyle=ink||rgb(night?[20,30,70]:[160,205,235]);x.fillRect(winX,GY*.18,winW,GY*.42);x.strokeStyle=col("#fff");x.lineWidth=6;x.strokeRect(winX,GY*.18,winW,GY*.42);x.beginPath();x.moveTo(winX+winW/2,GY*.18);x.lineTo(winX+winW/2,GY*.6);x.stroke();
   if(E==="home"){x.fillStyle=col(rgb([150,95,80].map(v=>v*(night?.5:1))));x.fillRect(W*.55,GY-150,W*.3,150);x.fillRect(W*.55,GY-230,W*.3,90);x.fillStyle=col(rgb([180,120,100].map(v=>v*(night?.5:1))));x.fillRect(W*.55-14,GY-100,W*.3+28,40)}
   else{x.fillStyle=col(rgb([120,90,60].map(v=>v*(night?.5:1))));x.fillRect(W*.55,GY-110,W*.3,14);x.fillRect(W*.58,GY-96,10,96);x.fillRect(W*.82,GY-96,10,96);x.fillStyle=col("#2b2f36");x.fillRect(W*.62,GY-150,W*.1,40)}
   x.fillStyle=col(rgb((E==="home"?[150,110,80]:[120,125,135]).map(v=>v*(night?.5:1))));x.fillRect(0,GY,W,H-GY);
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
  const style=p.style;const sketch=style==="sketch";
  const jr=rnd(idx*91+Math.floor(t*10));
  const J=()=>sketch?(jr()-.5)*s*.012:0;
  x.save();x.translate(cx+P.gx*s,GY);
  // قدم الدوران = الأرض
  x.rotate(P.rot);
  x.scale(1,P.sy);
  x.lineCap="round";x.lineJoin="round";x.strokeStyle=col;x.fillStyle=col;x.lineWidth=lw;
  if(style==="neon"){x.shadowColor=col;x.shadowBlur=s*.05}
  const legT=.22*s,legS=.23*s,torso=.31*s,armU=.15*s,armF=.15*s,hr=.085*s;
  const hipY=-(legT+legS)*(1)+(-P.y*s*(-1))*0; // الحوض
  const hy=-(legT+legS)-(-P.y)*s*1;
  const hx=0;
  const seg=(x0,y0,a,L)=>[x0+Math.sin(a)*L,y0+Math.cos(a)*L];
  const line=(a,b,c,d)=>{x.beginPath();x.moveTo(a+J(),b+J());x.lineTo(c+J(),d+J());x.stroke()};
  const sh=[hx+Math.sin(P.lean)*torso,hy-Math.cos(P.lean)*torso];
  const drawArm=(A)=>{const e=seg(sh[0],sh[1],A[0],armU),h=seg(e[0],e[1],A[1],armF);x.beginPath();x.moveTo(sh[0],sh[1]);x.lineTo(e[0],e[1]);x.lineTo(h[0],h[1]);x.stroke();return h};
  const drawLeg=(L)=>{const k=seg(hx,hy,L[0],legT),fo=seg(k[0],k[1],L[1],legS);x.beginPath();x.moveTo(hx,hy);x.lineTo(k[0],k[1]);x.lineTo(fo[0],fo[1]);x.lineTo(fo[0]+s*.045,fo[1]);x.stroke()};
  // ظل خفيف للجهة البعيدة
  x.globalAlpha=.55;drawLeg(P.L[1]);const hB=drawArm(P.A[1]);x.globalAlpha=1;
  // جسم
  x.beginPath();x.moveTo(hx,hy);x.lineTo(sh[0],sh[1]);x.stroke();
  if(f.dress){x.beginPath();x.moveTo(sh[0],sh[1]+s*.02);x.lineTo(hx-s*.14,hy+s*.1);x.lineTo(hx+s*.14,hy+s*.1);x.closePath();x.globalAlpha=.85;x.fill();x.globalAlpha=1}
  if(f.tie){const sw=Math.sin(t*5)*s*.01*(P.speed?3:1);x.fillStyle="#c0392b";x.beginPath();x.moveTo(sh[0],sh[1]+s*.01);x.lineTo(sh[0]-s*.018+sw,sh[1]+s*.1);x.lineTo(sh[0]+s*.018+sw,sh[1]+s*.1);x.closePath();x.fill();x.fillStyle=col}
  drawLeg(P.L[0]);const hF=drawArm(P.A[0]);
  // رأس
  const ha=P.lean+P.tilt;const hcx=sh[0]+Math.sin(ha)*(hr*1.35),hcy=sh[1]-Math.cos(ha)*(hr*1.35);
  x.save();x.translate(hcx,hcy);x.rotate(ha);
  x.beginPath();x.arc(0,0,hr,0,TAU);
  if(style==="bw"||style==="blueprint"||style==="sketch"){x.fillStyle=style==="blueprint"?"#0f3d7a":"#ffffff";x.fill()}else if(style==="neon"){x.fillStyle="#00000055";x.fill()}else{x.fillStyle="#f2d7b5";x.fill()}
  x.stroke();
  // وش
  x.fillStyle=col;x.shadowBlur=0;const ex=hr*.38,ey=-hr*.12;const E=f.expr;
  const eyeR=E==="shocked"?hr*.2:hr*.11;
  if(E==="tired"){x.lineWidth=lw*.6;line(-ex-hr*.14,ey,-ex+hr*.14,ey);line(ex-hr*.14,ey,ex+hr*.14,ey)}
  else{x.beginPath();x.arc(-ex,ey,eyeR,0,TAU);x.arc(ex,ey,eyeR,0,TAU);x.fill()}
  x.lineWidth=lw*.6;
  if(E==="angry"){line(-ex-hr*.22,ey-hr*.28,-ex+hr*.2,ey-hr*.12);line(ex+hr*.22,ey-hr*.28,ex-hr*.2,ey-hr*.12)}
  if(E==="sad"){line(-ex-hr*.2,ey-hr*.1,-ex+hr*.2,ey-hr*.28);line(ex+hr*.2,ey-hr*.1,ex-hr*.2,ey-hr*.28)}
  const my=hr*.42;x.beginPath();
  const mo=P.mouth;
  if(mo>.15||E==="shocked"){x.ellipse(0,my,hr*.2,hr*(.12+.2*Math.max(mo,E==="shocked"?.8:0)),0,0,TAU);x.fill()}
  else if(E==="happy"){x.arc(0,my-hr*.1,hr*.32,.15*Math.PI,.85*Math.PI);x.stroke()}
  else if(E==="sad"||E==="angry"){x.arc(0,my+hr*.35,hr*.3,1.15*Math.PI,1.85*Math.PI);x.stroke()}
  else{x.moveTo(-hr*.25,my);x.lineTo(hr*.25,my);x.stroke()}
  if(P.tears||E==="sad"&&P.z!==3){x.strokeStyle="#4aa3ff";x.lineWidth=lw*.5;for(let k=0;k<2;k++){const ph=(t*1.5+k*.5)%1;line(-ex+k*ex*2,ey+hr*.15,-ex+k*ex*2,ey+hr*.15+ph*hr*1.4)}x.strokeStyle=col}
  x.lineWidth=lw;
  if(f.glasses){x.beginPath();x.arc(-ex,ey,hr*.3,0,TAU);x.arc(ex,ey,hr*.3,0,TAU);x.moveTo(-ex+hr*.3,ey);x.lineTo(ex-hr*.3,ey);x.lineWidth=lw*.55;x.stroke();x.lineWidth=lw}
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

 /* ---------- المشهد ---------- */
 function renderScene(cx_,p,t,W,H,sub){
  x=cx_;
  const TD=tod(p.time);if(p.style==="bw")TD.top=[250,250,250],TD.bot=[225,225,225];if(p.style==="blueprint")TD.top=[10,45,105],TD.bot=[24,80,160];const GY=H*.78;
  const figs=p.figs&&p.figs.length?p.figs.slice(0,4):DEF.figs;
  const sp=p.speed||1,tt=t*sp;
  // الكاميرا
  const cam={x:0,z:1};
  const c=p.cam;
  if(c==="zoomin")cam.z=1+.18*sm(t/p.dur);
  if(c==="zoomout")cam.z=1.25-.25*sm(t/p.dur);
  if(c==="push")cam.z=1+.08*(t/p.dur);
  if(c==="pan")cam.x=(t/p.dur-.5)*W*.5;
  let sx=0,sy=0;if(c==="shake"){const r=rnd(Math.floor(t*30)+3);sx=(r()-.5)*W*.012;sy=(r()-.5)*H*.012}
  let scroll=0;
  const f0=figs[0];const P0=pose(f0.act,tt,p.phys,0);
  if(c==="follow"||P0.speed)scroll=tt*P0.speed*W*.22*(c==="follow"?1:.8)*(-1)*(-1);
  x.save();x.setTransform(1,0,0,1,0,0);
  x.translate(W/2+sx,H*.75+sy);x.scale(cam.z,cam.z);x.translate(-W/2,-H*.75);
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
    const f=figs[i];const P=pose(f.act,tb,p.phys,i);
    const s=H*.36*(f.size||1);
    const cx=figX(i,n,W)+(i%2?-1:1)*0;
    if(b===0)drawShadow(x,cx,GY,s,TD,p,P);
    let col=col0||f.color||"#222";if(!col0&&p.style==="neon")col=["#39f5ff","#ff4fd8","#b6ff3c","#ffd23c"][i%4];if(!col0&&TD.dark>0){const c3=hex(col),k=Math.min(1,TD.dark*1.5);col=rgb(c3.map(v=>mix(v,235,k)))}
    drawFig(x,f,P,cx,GY,s,col,p,tb,i);
   }
  }
  x.globalAlpha=1;
  x.restore();
  // طقس
  weather(x,p,t,W,H,GY);
  // إضاءة/وقت: تعتيم فوق المشهد (بيأثر على الأرض والشخصيات)
  light(x,p,t,W,H,GY,TD,figs,n);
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

 function render(cv,p,t){
  const W=p.w||1280,H=p.h||720;
  if(cv.width!==W||cv.height!==H){cv.width=W;cv.height=H}
  const c=cv.getContext("2d");c.setTransform(1,0,0,1,0,0);c.clearRect(0,0,W,H);
  renderScene(c,p,t,W,H);
 }

 /* ---------- الواجهة ---------- */
 function ui(h,ctx){
  const p=ctx.get();if(!p.figs||!p.figs.length)p.figs=JSON.parse(JSON.stringify(DEF.figs));
  const opts=(o,v)=>Object.keys(o).map(k=>`<option value="${k}" ${v===k?"selected":""}>${o[k]}</option>`).join("");
  const sel=(id,lbl,o,v)=>`<label class="ds-lab">${lbl}</label><select class="ds-in" id="${id}">${opts(o,v)}</select>`;
  const rng=(k,lbl,mn,mx,st)=>`<label class="ds-lab">${lbl}<span class="ds-slv" data-v="${k}">${p[k]}</span></label><input type="range" data-k="${k}" min="${mn}" max="${mx}" step="${st}" value="${p[k]}">`;
  const figUI=(f,i)=>`<div class="ds-card" data-fi="${i}" style="padding:6px;margin:6px 0;border:1px solid #ffffff22;border-radius:8px">
    <b>شخصية ${i+1}</b>
    <div class="ds-row"><select class="ds-in" data-f="act">${opts(ACTS,f.act)}</select><select class="ds-in" data-f="expr">${opts(EXPR,f.expr)}</select></div>
    <div class="ds-row"><input type="color" data-f="color" value="${f.color||"#222222"}"><input type="range" data-f="size" min=".6" max="1.4" step=".05" value="${f.size||1}">
    <label><input type="checkbox" data-f="hat" ${f.hat?"checked":""}>طاقية</label><label><input type="checkbox" data-f="glasses" ${f.glasses?"checked":""}>نضارة</label>
    <label><input type="checkbox" data-f="tie" ${f.tie?"checked":""}>كرافتة</label><label><input type="checkbox" data-f="dress" ${f.dress?"checked":""}>فستان</label></div></div>`;
  h.innerHTML=`${sel("sE","البيئة",ENVS,p.env)}${sel("sT","الوقت",TIMES,p.time)}${sel("sW","الطقس",WEATHER,p.weather)}${sel("sL","الإضاءة",LIGHTS,p.light)}${sel("sS","الستايل",STYLES,p.style)}${sel("sC","الكاميرا",CAMS,p.cam)}
   ${rng("blur","قوة موشن بلور",0,1,.05)}${rng("phys","قوة الفيزياء (استعداد وتجاوز)",0,1,.05)}${rng("speed","سرعة",.3,2.5,.1)}${rng("dur","المدة (ثانية)",2,20,1)}
   <label class="ds-lab">كابشن (عربي)</label><input class="ds-in" id="sCap" value="${String(p.caption||"").replace(/"/g,"&quot;")}">
   <div class="ds-acts"><button class="ds-btn" id="sAdd">+ شخصية</button><button class="ds-btn" id="sDel">- شخصية</button></div>
   <div id="sFigs">${p.figs.map(figUI).join("")}</div>
   <p class="ds-note">كل حاجة مرسومة بالكود. البلور بيتطبق في المعاينة والتصدير مع الحركة السريعة بس (جري/نط/خناق/رمي/فرحة). الفيزياء: استعداد قبل الحركة وتجاوز بعدها وسكوِاش عند الهبوط.</p>`;
  const sets=(id,key)=>{h.querySelector(id).onchange=e=>ctx.set({[key]:e.target.value},true)};
  sets("#sE","env");sets("#sT","time");sets("#sW","weather");sets("#sL","light");sets("#sS","style");sets("#sC","cam");
  h.querySelectorAll('input[type=range][data-k]').forEach(r=>r.oninput=()=>{const k=r.dataset.k;const l=h.querySelector(`[data-v="${k}"]`);if(l)l.textContent=r.value;ctx.set({[k]:+r.value})});
  h.querySelector("#sCap").oninput=e=>ctx.set({caption:e.target.value});
  const wire=()=>h.querySelectorAll("[data-fi]").forEach(card=>{const i=+card.dataset.fi;
   card.querySelectorAll("[data-f]").forEach(el=>{el.onchange=el.oninput=()=>{const figs=JSON.parse(JSON.stringify(ctx.get().figs));const k=el.dataset.f;
    figs[i][k]=el.type==="checkbox"?(el.checked?1:0):(el.type==="range"?+el.value:el.value);ctx.set({figs})}})});
  wire();
  h.querySelector("#sAdd").onclick=()=>{const figs=JSON.parse(JSON.stringify(ctx.get().figs));if(figs.length<4){figs.push({act:"stand",expr:"neutral",size:1,color:"#222222",hat:0,glasses:0,tie:0,dress:0});ctx.set({figs},true)}};
  h.querySelector("#sDel").onclick=()=>{const figs=JSON.parse(JSON.stringify(ctx.get().figs));if(figs.length>1){figs.pop();ctx.set({figs},true)}};
 }

 STC.reg({id:ID,name:"ستيك مان",cat:"شخصيات",icon:"🕴️",
  desc:"مشاهد ستيك مان بالكود: 1-4 شخصيات، أكشنات وتعابير، بيئات، طقس وإضاءة، وموشن بلور وفيزياء حركة",
  help:"اختار البيئة والوقت والطقس والإضاءة، وظبّط كل شخصية (حركة وتعبير ومظهر). قوة الفيزياء بتتحكم في الاستعداد والتجاوز، وقوة البلور على الحركة السريعة.",
  defaults:()=>JSON.parse(JSON.stringify(DEF)),
  size:p=>({w:p.w||1280,h:p.h||720}),
  render,ui,destroy(){}
 });
 try{window.STICK={pose,ACTS,EXPR,ENVS}}catch(e){}
})();
