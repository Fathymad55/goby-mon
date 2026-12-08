/* sbplaces.js — أماكن زيادة لمكتبة المشاهد: كل مكان دالة في الوقت t (مفيش صور من النت). */
(function(){
 const LIB=window.SBLIB||(window.SBLIB={BGS:{},PROPS:{}});
 if(!LIB.BGS)LIB.BGS={};
 const TAU=Math.PI*2;
 const grad=(c,w,h,a,b)=>{const g=c.createLinearGradient(0,0,0,h);g.addColorStop(0,a);g.addColorStop(1,b);c.fillStyle=g;c.fillRect(0,0,w,h)};
 const box=(c,x,y,w,h,f)=>{c.fillStyle=f;c.fillRect(x,y,w,h)};
 const rr=(c,x,y,w,h,r,f)=>{c.fillStyle=f;c.beginPath();r=Math.min(r,w/2,h/2);c.moveTo(x+r,y);c.arcTo(x+w,y,x+w,y+h,r);c.arcTo(x+w,y+h,x,y+h,r);c.arcTo(x,y+h,x,y,r);c.arcTo(x,y,x+w,y,r);c.closePath();c.fill()};
 const circ=(c,x,y,r,f)=>{c.fillStyle=f;c.beginPath();c.arc(x,y,r,0,TAU);c.fill()};
 const wob=(t,s)=>Math.sin(t*s)*1;

 const ADD={
  cafe_in:["قهوة من جوه",(c,w,h,t)=>{
   grad(c,w,h,"#2a1d17","#4a3226");
   box(c,0,h*.62,w,h*.38,"#3a2a20");
   for(let i=0;i<7;i++){const y=h*(.16+i*.055);box(c,w*.06,y,w*.26,h*.028,"#5a4232");box(c,w*.07,y+h*.004,w*.24,h*.02,"#2a1c14")}
   for(let i=0;i<5;i++){const x=w*(.1+i*.045);rr(c,x,h*(.16+i*.055)+h*.005,w*.012,h*.016,2,"#d8d2c4")}
   box(c,w*.44,h*.5,w*.5,h*.05,"#5a3f2c");
   box(c,w*.46,h*.55,w*.03,h*.3,"#4a3324");box(c,w*.9,h*.55,w*.03,h*.3,"#4a3324");
   circ(c,w*.62,h*.44,w*.035,"#c8bda8");circ(c,w*.62,h*.435,w*.028,"#3a2214");
   for(let i=0;i<4;i++){const x=w*(.5+i*.11);rr(c,x-w*.02,h*.6,w*.04,h*.03,3,"#2a1c14");box(c,x-w*.018,h*.63,w*.036,h*.06,"#241812")}
   c.globalAlpha=.16;for(let i=0;i<3;i++){const g=c.createRadialGradient(w*(.55+i*.12),h*.42,2,w*(.55+i*.12),h*.42,w*.12);g.addColorStop(0,"#ffd9a0");g.addColorStop(1,"#ffd9a000");c.fillStyle=g;c.beginPath();c.arc(w*(.55+i*.12),h*.42,w*.12,0,TAU);c.fill()}c.globalAlpha=1;
   box(c,w*.36,h*.06,w*.28,h*.06,"#1e1510");
  }],
  alley_narrow:["حارة ضيقة",(c,w,h,t)=>{
   grad(c,w,h,"#121a26","#2c2433");
   box(c,0,h*.55,w*.32,h*.45,"#5a4a3c");box(c,w*.68,h*.55,w*.32,h*.45,"#4e4034");
   for(let i=0;i<4;i++){const y=h*(.1+i*.11);box(c,w*.03,y,w*.1,h*.07,"#1a2230");box(c,w*.87,y,w*.1,h*.07,"#161e2a")}
   box(c,w*.32,h*.28,w*.36,h*.27,"#3a3140");
   box(c,w*.42,h*.55,w*.16,h*.3,"#241a14");
   box(c,w*.32,h*.85,w*.36,h*.15,"#3a2a20");
   box(c,w*.34,h*.72,w*.32,h*.13,"#4a3a2c");
   c.globalAlpha=.22;const g=c.createRadialGradient(w*.5,h*.1,4,w*.5,h*.1,w*.5);g.addColorStop(0,"#ffd9a0");g.addColorStop(1,"#ffd9a000");c.fillStyle=g;c.fillRect(0,0,w,h);c.globalAlpha=1;
   for(let i=0;i<3;i++)circ(c,w*(.4+i*.1),h*.06,w*.012,"#ffe4b0");
  }],
  shop:["دكان",(c,w,h,t)=>{
   grad(c,w,h,"#2a2620","#453a2c");
   box(c,0,h*.6,w,h*.4,"#3a2f26");
   for(let i=0;i<4;i++){const y=h*(.14+i*.11);box(c,w*.06,y,w*.88,h*.08,"#5a4a38");for(let j=0;j<9;j++)rr(c,w*(.08+j*.095),y+h*.012,w*.06,h*.056,3,["#c4553f","#3a7a6a","#c8a45a","#4a5f8a"][(i+j)%4])}
   box(c,w*.06,h*.6,w*.88,h*.03,"#2a2018");
   rr(c,w*.42,h*.66,w*.16,h*.08,4,"#c8a45a");
  }],
  barber:["حلاق",(c,w,h,t)=>{
   grad(c,w,h,"#26302e","#4a5a52");
   box(c,0,h*.68,w,h*.32,"#3a4440");
   box(c,w*.08,h*.3,w*.34,h*.4,"#8a9a94");box(c,w*.09,h*.32,w*.32,h*.36,"#6a7a74");
   rr(c,w*.1,h*.36,w*.1,h*.02,2,"#dfe8e4");rr(c,w*.1,h*.4,w*.14,h*.02,2,"#c8d4d0");
   box(c,w*.62,h*.42,w*.26,h*.26,"#5a6a64");circ(c,w*.75,h*.4,w*.05,"#c8d4d0");
   for(let i=0;i<3;i++){box(c,w*(.7+i*.02),h*.1,w*.012,h*.28,"#dfe8e4")}
  }],
  bakery:["فرن",(c,w,h,t)=>{
   grad(c,w,h,"#2a1a12","#5a3a24");
   box(c,0,h*.66,w,h*.34,"#3a241a");
   box(c,w*.18,h*.4,w*.3,h*.3,"#5a3a26");rr(c,w*.24,h*.48,w*.18,h*.14,8,"#2a160e");
   c.globalAlpha=.35+Math.sin(t*3)*.05;const g=c.createRadialGradient(w*.33,h*.55,4,w*.33,h*.55,w*.2);g.addColorStop(0,"#ffb45a");g.addColorStop(1,"#ffb45a00");c.fillStyle=g;c.fillRect(0,0,w,h);c.globalAlpha=1;
   box(c,w*.58,h*.5,w*.34,h*.04,"#6a4a32");
   for(let i=0;i<6;i++)rr(c,w*(.6+i*.055),h*.44,w*.045,h*.055,6,"#c8a06a");
  }],
  rooftop_night:["سطح بالليل",(c,w,h,t)=>{
   grad(c,w,h,"#0a1020","#1c2438");
   for(let i=0;i<50;i++)circ(c,(i*97%w),(i*53%h*.5),1.1,"#dfe8ff");
   box(c,0,h*.66,w,h*.34,"#2a2a30");
   box(c,w*.06,h*.5,w*.34,h*.16,"#3a3a42");box(c,w*.08,h*.52,w*.3,h*.12,"#4a4a52");
   for(let i=0;i<4;i++){box(c,w*(.72+i*.06),h*.5,w*.03,h*.2,"#33333a")}
   box(c,w*.7,h*.7,w*.2,h*.02,"#55555e");
   c.globalAlpha=.5;circ(c,w*.86,h*.16,w*.05,"#e8eeff");c.globalAlpha=1;
  }],
  workshop:["ورشة",(c,w,h,t)=>{
   grad(c,w,h,"#1e2226","#3a3a34");
   box(c,0,h*.7,w,h*.3,"#2e2e28");
   box(c,w*.06,h*.44,w*.36,h*.26,"#4a4a40");
   for(let i=0;i<5;i++)circ(c,w*(.1+i*.03),h*.48,w*.008,"#8a8a7a");
   box(c,w*.56,h*.56,w*.3,h*.14,"#5a4a3a");
   for(let i=0;i<4;i++)box(c,w*(.6+i*.06),h*.3,w*.012,h*.24,"#7a7a6a");
   c.globalAlpha=.2;const g=c.createRadialGradient(w*.5,h*.2,4,w*.5,h*.2,w*.4);g.addColorStop(0,"#ffe0a0");g.addColorStop(1,"#ffe0a000");c.fillStyle=g;c.fillRect(0,0,w,h);c.globalAlpha=1;
  }],
  pharmacy:["صيدلية",(c,w,h,t)=>{
   grad(c,w,h,"#e8eef0","#b8c8cc");
   box(c,0,h*.72,w,h*.28,"#8a9a9c");
   for(let i=0;i<3;i++){box(c,w*(.08+i*.3),h*.24,w*.24,h*.44,"#cfdce0");for(let j=0;j<4;j++)rr(c,w*(.1+i*.3),h*(.28+j*.1),w*.2,h*.06,3,["#7ac0a8","#c0d8e0","#e0c0a0"][j%3])}
   rr(c,w*.42,h*.1,w*.16,h*.1,6,"#2a8a5a");box(c,w*.47,h*.12,w*.06,h*.06,"#fff");
  }],
  village:["كفر",(c,w,h,t)=>{
   grad(c,w,h,"#8ab4d8","#d8c8a0");
   box(c,0,h*.6,w,h*.4,"#8a7a4a");
   for(let i=0;i<5;i++){const x=w*(.05+i*.19);box(c,x,h*(.34+((i*37)%3)*.03),w*.16,h*.3,"#c8b48a");box(c,x,h*.32,w*.16,h*.03,"#8a6a4a");box(c,x+w*.06,h*.46,w*.04,h*.08,"#3a2a1a")}
   box(c,w*.78,h*.2,w*.03,h*.4,"#6a5a3a");circ(c,w*.795,h*.2,w*.06,"#3a6a3a");
   for(let i=0;i<9;i++)box(c,w*(.02+i*.12),h*.66,w*.008,h*.1,"#6a5a3a");
  }],
  schoolyard:["فناء مدرسة",(c,w,h,t)=>{
   grad(c,w,h,"#9ac0e0","#e0d8b8");
   box(c,0,h*.62,w,h*.38,"#a89a78");
   box(c,w*.04,h*.22,w*.5,h*.4,"#d8cfae");
   for(let i=0;i<4;i++){box(c,w*(.08+i*.11),h*.28,w*.07,h*.09,"#4a6a8a")}
   box(c,w*.62,h*.3,w*.3,h*.32,"#c8bf9e");
   for(let i=0;i<3;i++)box(c,w*(.66+i*.09),h*.36,w*.05,h*.2,"#3a4a5a");
   box(c,w*.1,h*.58,w*.34,h*.03,"#7a6a4a");
   for(let i=0;i<4;i++)box(c,w*(.12+i*.09),h*.61,w*.02,h*.06,"#5a4a3a");
  }]
 };
 for(const k in ADD)if(!LIB.BGS[k])LIB.BGS[k]=ADD[k];
 if(window.BG)for(const k in ADD)if(!BG[k])BG[k]=ADD[k];
 try{window.__placesAdded=Object.keys(ADD).length}catch(e){}
})();
