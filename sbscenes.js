/* sbscenes.js — مكتبة مشاهد وعناصر مرسومة بالكود لبناء المشهد من وصف.
   مفيش صور ولا أصول خارجية: كل خلفية وكل عنصر دالة رسم على الكانفس، فبتشتغل في المعاينة والتصدير بنفس الكود.
   الخلفيات بتتضاف على BG (effects.js)، والعناصر بتتسجل في DRAW كعناصر قابلة للتحريك والتكبير والحذف. */
window.SBLIB=(()=>{
 /* خامات CC0 من ambientCG — ملفات محلية جوه المشروع، مفيش أي طلب نت وقت التشغيل */
 const TEX={};
 const loadTex=(k,url)=>{try{const im=new Image();im.onload=()=>{try{req()}catch(e){}};im.src=url;TEX[k]=im;
  try{if(window.SBD)SBD.reg(k,url)}catch(e){}}catch(e){}};
 loadTex("wall","assets/tex/Bricks075A_1K-JPG/Bricks075A_1K-JPG_Color.jpg");
 loadTex("plaster","assets/tex/Plaster001_1K-JPG/Plaster001_1K-JPG_Color.jpg");
 loadTex("ground","assets/tex/Ground037_1K-JPG/Ground037_1K-JPG_Color.jpg");
 loadTex("asphalt","assets/tex/Asphalt012_1K-JPG/Asphalt012_1K-JPG_Color.jpg");
 const fillTex=(c,im,x,y,ww,hh,scale,alpha,tint)=>{
  try{if(!im||!im.complete||!im.width)return false;const p=c.createPattern(im,"repeat");if(!p)return false;
   if(p.setTransform&&window.DOMMatrix)p.setTransform(new DOMMatrix([scale,0,0,scale,0,0]));
   c.save();c.globalAlpha=alpha;c.fillStyle=p;c.fillRect(x,y,ww,hh);
   if(tint){c.globalAlpha=alpha*.55;c.fillStyle=tint;c.fillRect(x,y,ww,hh)}
   c.restore();return true}catch(e){return false}};
 const TAU=Math.PI*2;
 const rnd=i=>{const x=Math.sin(i*127.1+11.7)*43758.5453;return x-Math.floor(x)};
 const grad=(c,w,h,a,b)=>{const g=c.createLinearGradient(0,0,0,h);g.addColorStop(0,a);g.addColorStop(1,b);c.fillStyle=g;c.fillRect(0,0,w,h)};
 const sun=(c,x,y,r,col,glow)=>{if(glow){const g=c.createRadialGradient(x,y,r*.15,x,y,r*glow);g.addColorStop(0,col+"cc");g.addColorStop(.4,col+"55");g.addColorStop(1,col+"00");c.fillStyle=g;c.beginPath();c.arc(x,y,r*glow,0,TAU);c.fill()}c.fillStyle=col;c.beginPath();c.arc(x,y,r,0,TAU);c.fill()};
 const wave=(c,w,h,base,amp,seed,col,steps)=>{c.fillStyle=col;c.beginPath();c.moveTo(0,h);const n=steps||60;
  for(let i=0;i<=n;i++){const x=w*i/n;const y=base+Math.sin(i/n*3.1+seed)*amp*.55+Math.sin(i/n*7.3+seed*1.7)*amp*.22;c.lineTo(x,y)}c.lineTo(w,h);c.closePath();c.fill()};
 const box=(c,x,y,w,h,col)=>{c.fillStyle=col;c.fillRect(x,y,w,h)};
 const rr=(c,x,y,w,h,r,col)=>{c.fillStyle=col;c.beginPath();c.moveTo(x+r,y);c.arcTo(x+w,y,x+w,y+h,r);c.arcTo(x+w,y+h,x,y+h,r);c.arcTo(x,y+h,x,y,r);c.arcTo(x,y,x+w,y,r);c.closePath();c.fill()};
 const stars=(c,w,h,n,seed,frac)=>{for(let i=0;i<n;i++){const s=rnd(i+seed);c.fillStyle="rgba(255,255,255,"+(.18+s*.72)+")";const sz=s>.93?2.6:1.5;c.fillRect(rnd(i+seed+1)*w,rnd(i+seed+2)*h*(frac||1),sz,sz)}};
 const floorGrid=(c,w,h,y0,col,n)=>{c.strokeStyle=col;c.lineWidth=Math.max(1,w/700);for(let i=0;i<=(n||10);i++){const y=y0+(h-y0)*Math.pow(i/(n||10),1.7);c.beginPath();c.moveTo(0,y);c.lineTo(w,y);c.stroke()}};

 /* ================= الخلفيات ================= */
 const BGS={
  mtn_dawn:["جبال وقت الفجر",(c,w,h,t,p)=>{
   grad(c,w,h,"#1b2440","#f2a06a");sun(c,w*.62,h*.44,w*.055,"#ffe0b0",3.4);
   wave(c,w,h,h*.5,h*.09,1.3,"#4a4f6e");wave(c,w,h,h*.6,h*.08,3.1,"#333a56");wave(c,w,h,h*.72,h*.07,5.2,"#232a42");
   c.fillStyle="rgba(255,225,190,.5)";for(let i=0;i<5;i++){const x=w*(.1+i*.2);c.beginPath();c.moveTo(x,h*.5-h*.02);c.lineTo(x+w*.035,h*.5+h*.05);c.lineTo(x-w*.035,h*.5+h*.05);c.closePath();c.fill()}
   wave(c,w,h,h*.88,h*.05,7.4,"#161b2c")}],

  desert_night:["صحراء بالليل",(c,w,h,t,p)=>{
   grad(c,w,h,"#05070f","#2a2340");stars(c,w,h,150,3,.62);sun(c,w*.24,h*.2,w*.035,"#e8eeff",2.6);
   wave(c,w,h,h*.6,h*.04,1.9,"#3a3050");wave(c,w,h,h*.72,h*.05,4.2,"#241e38");wave(c,w,h,h*.86,h*.04,6.8,"#151024")}],

  river:["نهر",(c,w,h,t,p)=>{
   grad(c,w,h,"#12324a","#7fb6c9");wave(c,w,h,h*.42,h*.05,2.2,"#1d4a3e");
   box(c,0,h*.46,w,h*.54,"#14405c");
   for(let i=0;i<12;i++){const y=h*.48+i*h*.043;c.fillStyle="rgba(200,235,255,"+(.16-i*.011)+")";c.fillRect(0,y,w,Math.max(1,h*.004))}
   for(let i=0;i<20;i++){const x=rnd(i)*w,y=h*.48+((t*w*.02+rnd(i+4)*h*.5)%(h*.5));c.fillStyle="rgba(255,255,255,.14)";c.fillRect(x,y,w*.04,1.4)}
   box(c,0,h*.9,w,h*.1,"#0e2c1e")}],

  beach:["شاطئ",(c,w,h,t,p)=>{
   grad(c,w,h,"#4fa3d9","#cfeaf7");sun(c,w*.78,h*.16,w*.045,"#fff6c8",3);
   box(c,0,h*.42,w,h*.2,"#2f8fc0");for(let i=0;i<7;i++){c.fillStyle="rgba(255,255,255,"+(.3-i*.03)+")";c.fillRect(0,h*.42+i*h*.026,w,2)}
   c.fillStyle="#e8d3a8";c.beginPath();c.moveTo(0,h*.62);for(let i=0;i<=20;i++){c.lineTo(w*i/20,h*(.62+Math.sin(i*.7)*.012))}c.lineTo(w,h);c.lineTo(0,h);c.closePath();c.fill();
   box(c,0,h*.86,w,h*.14,"#d8bf8c")}],

  farm:["مزرعة",(c,w,h,t,p)=>{
   grad(c,w,h,"#8fc7e8","#f6f0d0");sun(c,w*.16,h*.14,w*.04,"#fff3b0",2.8);
   wave(c,w,h,h*.5,h*.03,1.4,"#7fae5c");box(c,0,h*.56,w,h*.44,"#6f9c4e");
   for(let i=0;i<7;i++){const x=w*(.08+i*.14),y=h*.58;for(let k=0;k<3;k++){c.strokeStyle="#4c7334";c.lineWidth=2;c.beginPath();c.moveTo(x+k*4,y);c.lineTo(x+k*4,y-h*.05);c.stroke()}}
   for(let i=0;i<9;i++){const y=h*(.64+i*.035);c.strokeStyle="rgba(70,110,50,.5)";c.lineWidth=1.4;c.beginPath();c.moveTo(0,y);c.lineTo(w,y);c.stroke()}
   rr(c,w*.72,h*.44,w*.18,h*.14,4,"#b3452f");c.fillStyle="#7c2f21";c.beginPath();c.moveTo(w*.71,h*.44);c.lineTo(w*.81,h*.36);c.lineTo(w*.91,h*.44);c.closePath();c.fill()}],

  snow:["تلج",(c,w,h,t,p)=>{
   grad(c,w,h,"#9fb6cf","#e9f2fb");wave(c,w,h,h*.5,h*.06,1.8,"#cddced");wave(c,w,h,h*.66,h*.05,3.9,"#b6c9dd");
   box(c,0,h*.8,w,h*.2,"#eef5fc");
   for(let i=0;i<70;i++){const x=(rnd(i)*w+t*w*.02)%w,y=(rnd(i+3)*h+t*h*.05)%h;c.fillStyle="rgba(255,255,255,.85)";c.beginPath();c.arc(x,y,1.7,0,TAU);c.fill()}
   for(let i=0;i<4;i++){const x=w*(.1+i*.25),y=h*.78;c.strokeStyle="#5b6b52";c.lineWidth=3;c.beginPath();c.moveTo(x,y);c.lineTo(x,y-h*.14);c.stroke();c.fillStyle="#eaf3fb";c.beginPath();c.moveTo(x-14,y-h*.1);c.lineTo(x,y-h*.24);c.lineTo(x+14,y-h*.1);c.closePath();c.fill()}}],

  road:["شارع رئيسي",(c,w,h,t,p)=>{
   grad(c,w,h,"#1b2233","#3a4560");stars(c,w,h,60,9,.3);
   box(c,0,h*.4,w,h*.6,"#20262f");
   for(let i=0;i<8;i++){const y=h*(.42+i*.075);box(c,w*(.42-i*.04),y,w*(.16+i*.08),h*.05,i%2?"#2a3140":"#242b38")}
   box(c,w*.47,h*.4,w*.06,h*.6,"#2f3745");
   for(let i=0;i<7;i++){const y=h*(.5+i*.07);box(c,w*.485,y,w*.03,h*.03,"#e8e2c0")}
   box(c,0,h*.98,w,h*.02,"#12161d")}],

  market:["سوق شعبي",(c,w,h,t,p)=>{
   grad(c,w,h,"#2c1d2a","#7a4a33");
   for(let i=0;i<6;i++){const x=w*(i/6),cw=w/6;box(c,x,h*.3,cw*.9,h*.3,"#3a2a30");
    for(let k=0;k<3;k++){c.fillStyle=k%2?"#c4553f":"#e0a33c";c.beginPath();c.moveTo(x,h*.3);c.lineTo(x+cw*.45,h*.24);c.lineTo(x+cw*.9,h*.3);c.closePath();c.fill()}}
   for(let i=0;i<6;i++){const x=w*(.08+i*.16);rr(c,x-w*.05,h*.62,w*.1,h*.06,3,"#5a3b28");box(c,x-w*.05,h*.66,w*.1,h*.2,"#43291c")}
   for(let i=0;i<10;i++){c.fillStyle=["#e8c15a","#cf5f45","#7fae5c"][i%3];c.beginPath();c.arc(w*(.06+i*.095),h*.61,w*.012,0,TAU);c.fill()}
   box(c,0,h*.86,w,h*.14,"#2a1a14")}],

  bridge:["كوبري",(c,w,h,t,p)=>{
   grad(c,w,h,"#16233a","#5b7899");stars(c,w,h,50,5,.28);
   box(c,0,h*.62,w,h*.38,"#101a28");
   c.strokeStyle="#8fa8c8";c.lineWidth=Math.max(2,w*.012);
   c.beginPath();c.moveTo(w*.05,h*.62);c.quadraticCurveTo(w*.5,h*.18,w*.95,h*.62);c.stroke();
   for(let i=0;i<9;i++){const x=w*(.05+i*.1125),y=h*.62-Math.sin(i/8*Math.PI)*h*.3;c.beginPath();c.moveTo(x,h*.62);c.lineTo(x,y);c.stroke()}
   box(c,0,h*.6,w,h*.04,"#2a3a52");box(c,0,h*.74,w,h*.03,"#1d2a3c")}],

  metro:["محطة مترو",(c,w,h,t,p)=>{
   grad(c,w,h,"#101820","#2a3644");
   box(c,0,0,w,h*.14,"#0d141b");
   for(let i=0;i<3;i++){rr(c,w*(.1+i*.3),h*.05,w*.2,h*.035,6,"#1f2b36")}
   box(c,w*.3,h*.14,w*.4,h*.5,"#0a1118");
   box(c,w*.34,h*.2,w*.32,h*.38,"#16222c");
   c.fillStyle="rgba(220,240,255,.16)";for(let i=0;i<6;i++)c.fillRect(w*.35+i*w*.052,h*.22,w*.02,h*.34);
   box(c,0,h*.62,w,h*.05,"#3a4a5a");
   for(let i=0;i<8;i++){box(c,w*(.05+i*.12),h*.58,w*.03,h*.04,"#c8d8e8")}
   floorGrid(c,w,h,h*.67,"rgba(255,255,255,.08)",8);box(c,0,h*.67,w,h*.33,"#141c24")}],

  petrol:["محطة بنزين",(c,w,h,t,p)=>{
   grad(c,w,h,"#1a2436","#4a5f7a");box(c,0,h*.6,w,h*.4,"#232b33");
   rr(c,w*.12,h*.26,w*.3,h*.36,4,"#c9d3dc");box(c,w*.14,h*.3,w*.26,h*.06,"#c0392b");
   for(let i=0;i<2;i++){const x=w*(.55+i*.16);box(c,x-w*.02,h*.44,w*.04,h*.18,"#8a939c");rr(c,x-w*.03,h*.4,w*.06,h*.06,3,"#d94f3d");box(c,x-w*.008,h*.46,w*.016,h*.1,"#3a424a")}
   box(c,0,h*.58,w,h*.03,"#39424c");box(c,0,h*.86,w,h*.14,"#1a2028")}],

  terrace:["تراس كافيه",(c,w,h,t,p)=>{
   grad(c,w,h,"#2a2036","#c07a52");
   for(let i=0;i<5;i++){const x=w*(.12+i*.2);box(c,x-w*.012,h*.1,w*.024,h*.5,"#3a2a24")}
   for(let i=0;i<5;i++){const x=w*(.12+i*.2);c.fillStyle=i%2?"#c4553f":"#e0a33c";c.beginPath();c.moveTo(x-w*.1,h*.16);c.lineTo(x,h*.1);c.lineTo(x+w*.1,h*.16);c.closePath();c.fill()}
   box(c,0,h*.6,w,h*.4,"#4a3226");
   for(let i=0;i<3;i++){const x=w*(.22+i*.3);c.fillStyle="#1d1512";c.beginPath();c.ellipse(x,h*.68,w*.09,h*.02,0,0,TAU);c.fill();box(c,x-w*.006,h*.68,w*.012,h*.14,"#1d1512")}
   box(c,0,h*.86,w,h*.14,"#3a251c")}],

  living:["صالون",(c,w,h,t,p)=>{
   grad(c,w,h,"#3a2a30","#6b4a45");
   box(c,0,h*.72,w,h*.28,"#4a3028");
   rr(c,w*.08,h*.5,w*.36,h*.24,10,"#8a5f52");rr(c,w*.1,h*.46,w*.32,h*.1,8,"#a3715f");
   rr(c,w*.62,h*.52,w*.3,h*.22,10,"#6a4a52");
   box(c,w*.2,h*.3,w*.22,h*.16,"#161a20");box(c,w*.21,h*.31,w*.2,h*.14,"#25333d");
   for(let i=0;i<4;i++){box(c,w*.72+i*w*.02,h*.28+i*w*.02,w*.02,h*.02,"#c8a45a")}
   rr(c,w*.44,h*.6,w*.12,h*.05,4,"#2a1e1a");box(c,w*.48,h*.65,w*.04,h*.08,"#2a1e1a")}],

  kitchen:["مطبخ",(c,w,h,t,p)=>{
   grad(c,w,h,"#e8e2d8","#b8b0a4");
   box(c,0,h*.6,w,h*.4,"#5a4a3e");
   box(c,0,h*.5,w,h*.1,"#3a3028");
   for(let i=0;i<6;i++){box(c,w*(.06+i*.16),h*.52,w*.12,h*.09,"#c8c0b4")}
   box(c,w*.36,h*.56,w*.3,h*.04,"#2a2420");box(c,w*.4,h*.58,w*.22,h*.12,"#8a8478");
   rr(c,w*.72,h*.28,w*.2,h*.32,4,"#9aa4ac");box(c,w*.74,h*.32,w*.16,h*.1,"#6a747c");
   box(c,w*.1,h*.3,w*.14,h*.18,"#c8c0b4");for(let i=0;i<3;i++){c.fillStyle="#a8a094";c.beginPath();c.arc(w*(.13+i*.04),h*.3,w*.02,Math.PI,TAU);c.fill()}}],

  bedroom:["أوضة نوم",(c,w,h,t,p)=>{
   grad(c,w,h,"#2a2434","#4a4058");
   box(c,0,h*.74,w,h*.26,"#3a3040");
   rr(c,w*.1,h*.5,w*.5,h*.26,8,"#6a5a7a");rr(c,w*.12,h*.46,w*.46,h*.1,6,"#8a7a9a");
   box(c,w*.66,h*.42,w*.16,h*.32,"#2a2430");
   c.fillStyle="#c8b88a";c.beginPath();c.moveTo(w*.4,h*.46);c.lineTo(w*.5,h*.38);c.lineTo(w*.6,h*.46);c.closePath();c.fill();
   box(c,w*.66,h*.42,w*.16,h*.02,"#3a3444")}],

  balcony:["بلكونة",(c,w,h,t,p)=>{
   grad(c,w,h,"#1e2a3a","#8a6a5a");stars(c,w,h,40,7,.2);
   for(let i=0;i<9;i++){const x=w*(.06+i*.11);box(c,x,h*.5,w*.012,h*.34,"#5a5a5a")}
   box(c,0,h*.5,w,h*.03,"#7a7a7a");box(c,0,h*.84,w,h*.03,"#6a6a6a");
   for(let i=0;i<4;i++){const x=w*(.15+i*.24);rr(c,x-w*.04,h*.74,w*.08,h*.08,4,"#b25a3a");c.fillStyle="#3a6a3a";c.beginPath();c.arc(x,h*.72,w*.05,Math.PI,TAU);c.fill()}
   box(c,0,h*.87,w,h*.13,"#4a3a34")}],

  roof:["سطح",(c,w,h,t,p)=>{
   grad(c,w,h,"#1a2438","#7a6a7a");stars(c,w,h,70,11,.35);
   box(c,0,h*.62,w,h*.38,"#5a4a44");
   rr(c,w*.12,h*.42,w*.22,h*.2,4,"#8a8a8a");box(c,w*.13,h*.44,w*.2,h*.03,"#6a6a6a");
   for(let i=0;i<3;i++){box(c,w*.55+i*w*.06,h*.5,w*.04,h*.12,"#4a4a4a")}
   box(c,w*.78,h*.3,w*.02,h*.32,"#3a3a3a");c.fillStyle="#2a2a2a";c.beginPath();c.arc(w*.79,h*.28,w*.05,0,TAU);c.fill();
   for(let i=0;i<5;i++){c.strokeStyle="#5a5a5a";c.lineWidth=1.4;c.beginPath();c.moveTo(0,h*(.66+i*.05));c.lineTo(w,h*(.66+i*.05));c.stroke()}}],

  office:["مكتب",(c,w,h,t,p)=>{
   grad(c,w,h,"#20303c","#3d5568");
   box(c,0,h*.66,w,h*.34,"#2a343c");
   box(c,w*.06,h*.3,w*.36,h*.3,"#1a222a");c.fillStyle="rgba(160,210,240,.18)";c.fillRect(w*.07,h*.32,w*.34,h*.26);
   rr(c,w*.5,h*.52,w*.4,h*.04,3,"#6a7a84");box(c,w*.52,h*.56,w*.03,h*.12,"#4a5a64");box(c,w*.85,h*.56,w*.03,h*.12,"#4a5a64");
   rr(c,w*.56,h*.42,w*.14,h*.1,3,"#0f1620");box(c,w*.57,h*.43,w*.12,h*.08,"#2a4a5a");
   rr(c,w*.76,h*.34,w*.14,h*.2,4,"#4a5a64");
   for(let i=0;i<4;i++){box(c,w*.78+i*w*.03,h*.36,w*.02,h*.16,i%2?"#8a6a3a":"#3a6a5a")}}],

  newsdesk:["استوديو أخبار",(c,w,h,t,p)=>{
   grad(c,w,h,"#07121e","#12304a");
   for(let i=0;i<4;i++){const x=w*(.08+i*.26);c.fillStyle="rgba(70,160,220,.10)";c.fillRect(x,h*.1,w*.18,h*.4)}
   rr(c,w*.2,h*.56,w*.6,h*.2,6,"#0e2236");box(c,w*.22,h*.58,w*.56,h*.05,"#2a7ab0");
   c.fillStyle="rgba(120,200,255,.14)";c.beginPath();c.arc(w*.5,h*.42,w*.16,0,TAU);c.fill();
   box(c,0,h*.76,w,h*.24,"#050c14")}],

  courtroom:["قاعة محكمة",(c,w,h,t,p)=>{
   grad(c,w,h,"#2a2218","#5a4a32");
   box(c,0,h*.7,w,h*.3,"#3a2e20");
   for(let i=0;i<4;i++){box(c,w*(.05+i*.24),h*.1,w*.03,h*.6,"#4a3a26")}
   box(c,w*.06,h*.1,w*.88,h*.04,"#5a4630");
   rr(c,w*.34,h*.56,w*.32,h*.16,4,"#6a5236");box(c,w*.36,h*.54,w*.28,h*.04,"#8a6a44");
   box(c,w*.44,h*.44,w*.12,h*.1,"#4a3a26");
   for(let i=0;i<3;i++){rr(c,w*(.1+i*.28),h*.78,w*.16,h*.06,4,"#5a4630")}}],

  bank:["شباك بنك",(c,w,h,t,p)=>{
   grad(c,w,h,"#1c2a34","#41586a");
   box(c,0,h*.62,w,h*.38,"#2a3844");
   rr(c,w*.12,h*.24,w*.76,h*.3,4,"#cfd8de");
   c.fillStyle="rgba(180,215,235,.55)";c.fillRect(w*.14,h*.26,w*.72,h*.26);
   for(let i=0;i<4;i++){box(c,w*(.2+i*.18),h*.3,w*.03,h*.2,"#9aa8b2")}
   rr(c,w*.3,h*.58,w*.4,h*.06,3,"#8a98a4");box(c,w*.44,h*.64,w*.12,h*.16,"#3a4854");
   c.fillStyle="rgba(255,255,255,.06)";c.fillRect(0,0,w,h*.1)}],

  classroom:["فصل",(c,w,h,t,p)=>{
   grad(c,w,h,"#e2e0d0","#a8a898");
   box(c,w*.08,h*.12,w*.6,h*.34,"#2f4a3a");c.strokeStyle="rgba(255,255,255,.5)";c.lineWidth=2;
   for(let i=0;i<4;i++){c.beginPath();c.moveTo(w*.12,h*(.2+i*.06));c.lineTo(w*(.5+Math.sin(i)*.1),h*(.2+i*.06));c.stroke()}
   box(c,w*.72,h*.12,w*.2,h*.3,"#c8c4b4");
   box(c,0,h*.62,w,h*.38,"#8a8474");
   for(let i=0;i<3;i++){const x=w*(.2+i*.3);rr(c,x-w*.12,h*.66,w*.24,h*.05,3,"#b8a074");box(c,x-w*.01,h*.71,w*.02,h*.14,"#6a6050")}
   box(c,0,h*.9,w,h*.1,"#6a6454")}],
  gulf:["خليجي",(c,w,h,t,p)=>{
   grad(c,w,h,"#2a1a12","#e0a86a");sun(c,w*.7,h*.22,w*.06,"#fff0c8",3.2);
   for(let i=0;i<5;i++){const x=w*(.02+i*.2),bw=w*.17,bh=h*(.22+((i*7)%5)*.03);box(c,x,h*.58-bh,bw,bh,"#c8a882");
    box(c,x+bw*.2,h*.58-bh*.55,bw*.6,bh*.55,"#b89772");box(c,x+bw*.35,h*.58-bh*.95,bw*.3,bh*.4,"#c8a882")}
   for(let i=0;i<6;i++){const x=w*(.08+i*.16);c.strokeStyle="#4a6a3a";c.lineWidth=Math.max(2,w*.008);c.beginPath();c.moveTo(x,h*.62);c.lineTo(x,h*.5);c.stroke();
    c.fillStyle="#3f7a46";for(let k=0;k<4;k++){c.beginPath();c.ellipse(x+(k-1.5)*w*.02,h*.5,w*.008,w*.03,(k-1.5)*.5,0,TAU);c.fill()}}
   box(c,0,h*.6,w,h*.4,"#d8bb92")}],

  northafrica:["شمال أفريقيا",(c,w,h,t,p)=>{
   grad(c,w,h,"#2a3a55","#a8c8e0");sun(c,w*.24,h*.18,w*.04,"#fff6d8",3);
   box(c,0,h*.62,w,h*.38,"#cfc6b4");
   for(let i=0;i<6;i++){const x=w*(i/6),bw=w*.15,bh=h*(.2+(i%3)*.05);box(c,x,h*.62-bh,bw,bh,i%2?"#e8e2d4":"#dcd2c0");
    box(c,x+bw*.15,h*.62-bh*.5,bw*.28,bh*.3,"#2f6a8a");box(c,x+bw*.6,h*.62-bh*.4,bw*.24,bh*.22,"#2f6a8a")}
   for(let i=0;i<4;i++){const x=w*(.1+i*.26);box(c,x,h*.2,w*.02,h*.2,"#3a4a3a");c.fillStyle="#c4553f";c.beginPath();c.moveTo(x-w*.03,h*.2);c.lineTo(x+w*.01,h*.14);c.lineTo(x+w*.05,h*.2);c.closePath();c.fill()}
   box(c,0,h*.9,w,h*.1,"#b8ae9c")}],

  europe:["أوروبي",(c,w,h,t,p)=>{
   grad(c,w,h,"#3a4a68","#c8d8e8");
   box(c,0,h*.64,w,h*.36,"#9a9488");
   for(let i=0;i<5;i++){const x=w*(.04+i*.19),bw=w*.16,bh=h*(.24+(i%2)*.05);box(c,x,h*.64-bh,bw,bh,i%2?"#d8c8b0":"#c8b8a0");
    c.fillStyle="#8a4a3a";c.beginPath();c.moveTo(x-w*.01,h*.64-bh);c.lineTo(x+bw/2,h*.64-bh-h*.09);c.lineTo(x+bw*.01+w*.0,h*.64-bh);c.closePath();c.fill();
    for(let k=0;k<2;k++)box(c,x+bw*(.22+k*.34),h*.64-bh*.62,bw*.16,bh*.24,"#3a4a5a")}
   box(c,w*.72,h*.2,w*.03,h*.44,"#8a8478");box(c,w*.72,h*.2,w*.12,h*.03,"#8a8478");
   for(let i=0;i<10;i++){c.fillStyle="#7a7468";c.fillRect(w*(i/10),h*.86,w*.1,h*.02)}
   box(c,0,h*.96,w,h*.04,"#7a7468")}],

  eastasia:["شرق آسيوي",(c,w,h,t,p)=>{
   grad(c,w,h,"#1a2430","#7a4a4a");stars(c,w,h,40,13,.25);
   c.fillStyle="#2a1e1e";c.beginPath();c.moveTo(w*.3,h*.7);c.lineTo(w*.5,h*.34);c.lineTo(w*.7,h*.7);c.closePath();c.fill();
   c.fillStyle="#3a2626";c.beginPath();c.moveTo(w*.24,h*.72);c.lineTo(w*.5,h*.3);c.lineTo(w*.76,h*.72);c.closePath();c.fill();
   for(let i=0;i<5;i++){const x=w*(.08+i*.2);box(c,x-w*.012,h*.24,w*.024,h*.5,"#4a3030");c.fillStyle="#d94f3d";c.beginPath();c.ellipse(x,h*.3,w*.035,h*.05,0,0,TAU);c.fill();
    const g=c.createRadialGradient(x,h*.3,1,x,h*.3,w*.1);g.addColorStop(0,"rgba(255,140,90,.35)");g.addColorStop(1,"rgba(255,140,90,0)");c.fillStyle=g;c.beginPath();c.arc(x,h*.3,w*.1,0,TAU);c.fill()}
   box(c,0,h*.72,w,h*.28,"#241a1a")}],

  america:["أمريكي",(c,w,h,t,p)=>{
   grad(c,w,h,"#101a28","#3a4a68");stars(c,w,h,50,17,.3);
   for(let i=0;i<7;i++){const x=w*(i/7),bw=w*.13,bh=h*(.26+(i%3)*.06);box(c,x,h*.68-bh,bw,bh,"#1d2634");
    for(let r=0;r<8;r++)for(let k=0;k<3;k++){if(rnd(i*9+r*3+k)>.5){c.fillStyle="rgba(255,220,150,"+(.3+rnd(i+r+k)*.5)+")";c.fillRect(x+bw*.18+k*bw*.26,h*.68-bh+h*.02+r*h*.035,bw*.16,h*.016)}}}
   for(let i=0;i<3;i++){const x=w*(.2+i*.3);rr(c,x-w*.07,h*.5,w*.14,h*.1,2,i%2?"#d94f3d":"#3fa3d9");x.fillStyle="#fff";x.fillRect(x-w*.05,h*.52,w*.1,h*.02)}
   box(c,0,h*.7,w,h*.3,"#141c26")}],

  southasia:["جنوب آسيوي",(c,w,h,t,p)=>{
   grad(c,w,h,"#3a2a1a","#d8a86a");sun(c,w*.78,h*.2,w*.05,"#fff0c0",3.2);
   for(let i=0;i<4;i++){const x=w*(.04+i*.25),bw=w*.2,bh=h*(.26+(i%2)*.06);box(c,x,h*.66-bh,bw,bh,i%2?"#c8a882":"#b89a74");
    box(c,x+bw*.2,h*.66-bh*.55,bw*.3,bh*.35,"#6a4a2a");box(c,x+bw*.6,h*.66-bh*.45,bw*.24,bh*.25,"#6a4a2a")}
   for(let i=0;i<7;i++){const x=w*(.05+i*.14);c.fillStyle=i%2?"#c4553f":"#e0a33c";c.beginPath();c.moveTo(x,h*.66);c.lineTo(x+w*.06,h*.62);c.lineTo(x+w*.12,h*.66);c.closePath();c.fill()}
   box(c,0,h*.68,w,h*.32,"#c8b090")}],

  africa:["أفريقي",(c,w,h,t,p)=>{
   grad(c,w,h,"#2a1a10","#e0a060");sun(c,w*.5,h*.3,w*.09,"#ffe0a0",3.6);
   wave(c,w,h,h*.66,h*.03,1.6,"#b8863f");box(c,0,h*.7,w,h*.3,"#a8783a");
   for(let i=0;i<3;i++){const x=w*(.16+i*.3),y=h*.7;c.strokeStyle="#3a2a1a";c.lineWidth=Math.max(2,w*.01);c.beginPath();c.moveTo(x,y);c.lineTo(x,y-h*.22);c.stroke();
    c.fillStyle="#4a3a1a";c.beginPath();c.ellipse(x,y-h*.24,w*.12,h*.03,0,0,TAU);c.fill()}
   for(let i=0;i<20;i++){c.fillStyle="rgba(60,40,20,.35)";c.fillRect(rnd(i+21)*w,h*.72+rnd(i+5)*h*.24,2,h*.012)}}],
  plains:["سهول",(c,w,h,t,p)=>{
   grad(c,w,h,"#8ab8dd","#f0e6c8");sun(c,w*.2,h*.18,w*.05,"#fff4c0",3);
   wave(c,w,h,h*.58,h*.02,1.2,"#8fae5c");box(c,0,h*.62,w,h*.38,"#9fb862");
   for(let i=0;i<14;i++){const y=h*(.64+i*.026);c.strokeStyle="rgba(120,150,80,.35)";c.lineWidth=1.2;c.beginPath();c.moveTo(0,y);c.lineTo(w,y);c.stroke()}
   wave(c,w,h,h*.9,h*.03,3.4,"#7a9648")}],

  hospital:["مستشفى",(c,w,h,t,p)=>{
   grad(c,w,h,"#d8e4ec","#a8bcc8");
   box(c,0,h*.72,w,h*.28,"#8fa4b0");
   rr(c,w*.14,h*.28,w*.72,h*.44,4,"#eef4f8");box(c,w*.16,h*.3,w*.68,h*.06,"#7fa8c0");
   for(let i=0;i<4;i++)for(let k=0;k<3;k++)box(c,w*(.2+i*.17),h*(.4+k*.1),w*.1,h*.06,"#9ac0d8");
   c.fillStyle="#c0392b";c.fillRect(w*.46,h*.16,w*.08,h*.03);c.fillRect(w*.485,h*.135,w*.03,h*.08);
   box(c,w*.44,h*.62,w*.12,h*.1,"#6a8ea0")}],

  police:["قسم شرطة",(c,w,h,t,p)=>{
   grad(c,w,h,"#1a2230","#4a5a6a");
   box(c,0,h*.7,w,h*.3,"#2a3440");
   rr(c,w*.1,h*.3,w*.8,h*.4,3,"#3a4a58");box(c,w*.12,h*.32,w*.76,h*.05,"#24303a");
   for(let i=0;i<5;i++)for(let k=0;k<2;k++)box(c,w*(.16+i*.15),h*(.42+k*.12),w*.08,h*.07,"#8ab0c8");
   c.fillStyle="#1d4a7a";c.fillRect(w*.44,h*.2,w*.06,h*.1);c.fillStyle="#e8e2c0";c.fillRect(w*.46,h*.22,w*.02,h*.02);
   box(c,w*.42,h*.62,w*.16,h*.1,"#1a2430")}],

  parliament:["برلمان",(c,w,h,t,p)=>{
   grad(c,w,h,"#2a3448","#8a94a8");
   box(c,0,h*.74,w,h*.26,"#5a6474");
   for(let i=0;i<8;i++){box(c,w*(.06+i*.115),h*.34,w*.05,h*.4,"#c8ccd4");box(c,w*(.06+i*.115),h*.34,w*.05,h*.02,"#9aa0aa")}
   c.fillStyle="#b8bcc4";c.beginPath();c.moveTo(w*.18,h*.34);c.lineTo(w*.5,h*.1);c.lineTo(w*.82,h*.34);c.closePath();c.fill();
   c.fillStyle="#8a94a8";c.beginPath();c.moveTo(w*.3,h*.34);c.lineTo(w*.5,h*.2);c.lineTo(w*.7,h*.34);c.closePath();c.fill();
   for(let i=0;i<3;i++)box(c,w*(.2+i*.22),h*.64,w*.08,h*.1,"#3a4454")}],


  stock:["بورصة",(c,w,h,t,p)=>{
   grad(c,w,h,"#0a1220","#1a2c44");
   box(c,0,0,w,h*.16,"#0d1826");
   for(let i=0;i<10;i++){const bh=h*(.06+((i*7)%9)*.012);box(c,w*(.06+i*.09),h*.16-bh,w*.05,bh,i%2?"#2a8a6a":"#8a3a3a")}
   c.strokeStyle="#4ad8a0";c.lineWidth=Math.max(2,w*.006);c.beginPath();
   for(let i=0;i<24;i++){const x=w*(.05+i*.04),y=h*(.5-Math.sin(i*.7)*.06-i*.006);if(i)c.lineTo(x,y);else c.moveTo(x,y)}c.stroke();
   rr(c,w*.1,h*.62,w*.8,h*.16,4,"#16283c");box(c,w*.12,h*.64,w*.76,h*.03,"#2a8ac8");
   for(let i=0;i<6;i++)box(c,w*(.16+i*.13),h*.5,w*.08,h*.1,"#0f1c2c")}],

  meeting:["قاعة اجتماعات",(c,w,h,t,p)=>{
   grad(c,w,h,"#20262e","#3c4a58");
   box(c,0,h*.68,w,h*.32,"#2a3038");
   rr(c,w*.12,h*.5,w*.76,h*.16,6,"#6a7a86");box(c,w*.14,h*.52,w*.72,h*.04,"#8a9aa6");
   for(let i=0;i<5;i++){const x=w*(.18+i*.16);rr(c,x-w*.05,h*.66,w*.1,h*.08,4,"#3a4450")}
   box(c,w*.08,h*.14,w*.3,h*.26,"#1a222a");c.fillStyle="rgba(150,200,235,.22)";c.fillRect(w*.09,h*.15,w*.28,h*.24);
   for(let i=0;i<3;i++){c.fillStyle="rgba(255,230,170,.5)";c.beginPath();c.arc(w*(.4+i*.1),h*.1,w*.03,0,TAU);c.fill()}}],

  server:["غرفة سيرفرات",(c,w,h,t,p)=>{
   grad(c,w,h,"#080c12","#141c26");
   for(let i=0;i<5;i++){const x=w*(.04+i*.19);rr(c,x,h*.2,w*.16,h*.6,3,"#1a222c");
    for(let r=0;r<12;r++){c.fillStyle=r%3===0?"#3ad88a":"#2a3a48";c.fillRect(x+w*.02,h*(.24+r*.045),w*.12,h*.012);
     if(r%4===0){c.fillStyle="#4ad8ff";c.fillRect(x+w*.02,h*(.24+r*.045),w*.02,h*.012)}}}
   box(c,0,h*.8,w,h*.2,"#0c1218");c.fillStyle="rgba(60,200,140,.10)";c.fillRect(0,h*.8,w,h*.05)}],

  airport:["مطار",(c,w,h,t,p)=>{
   grad(c,w,h,"#8ab4d8","#d8e8f4");
   box(c,0,h*.6,w,h*.4,"#9aa4ac");
   for(let i=0;i<5;i++){const x=w*(.05+i*.2);rr(c,x,h*.28,w*.16,h*.32,3,"#c8d4dc");box(c,x+w*.02,h*.32,w*.12,h*.2,"#5a7a9a")}
   box(c,w*.6,h*.1,w*.36,h*.06,"#3a4a58");c.fillStyle="#e8e2c0";c.fillRect(w*.62,h*.12,w*.3,h*.02);
   for(let i=0;i<8;i++){c.fillStyle="rgba(255,255,255,.5)";c.fillRect(w*(.05+i*.12),h*.72,w*.08,h*.012)}
   box(c,w*.42,h*.18,w*.12,h*.02,"#7a8894")}],

  garage:["جراج وورشة",(c,w,h,t,p)=>{
   grad(c,w,h,"#1c2026","#3a4048");
   box(c,0,h*.72,w,h*.28,"#242a30");
   rr(c,w*.06,h*.3,w*.5,h*.42,3,"#2a3038");
   for(let i=0;i<4;i++){c.fillStyle="#4a525a";c.fillRect(w*(.08+i*.12),h*.32,w*.02,h*.4)}
   box(c,w*.62,h*.5,w*.3,h*.22,"#3a4450");
   for(let i=0;i<3;i++){c.fillStyle="#c8a43a";c.beginPath();c.arc(w*(.68+i*.08),h*.48,w*.025,0,TAU);c.fill()}
   box(c,w*.66,h*.14,w*.02,h*.3,"#4a4a52");c.fillStyle="#8a3a2a";c.beginPath();c.arc(w*.67,h*.12,w*.04,0,TAU);c.fill()}],

  tunnel:["نفق",(c,w,h,t,p)=>{
   grad(c,w,h,"#0c1016","#20262e");
   c.fillStyle="#0a0e14";c.beginPath();c.moveTo(0,h);c.lineTo(0,h*.4);c.quadraticCurveTo(w*.5,h*.02,w,h*.4);c.lineTo(w,h);c.closePath();c.fill();
   for(let i=0;i<6;i++){const k=i/6;c.fillStyle="rgba(255,225,150,"+(.5-k*.06)+")";c.beginPath();c.arc(w*.5,h*(.42+k*.02),w*.02,0,TAU);c.fill();
    const g=c.createRadialGradient(w*.5,h*(.42+k*.02),1,w*.5,h*(.42+k*.02),w*.18*(1-k*.6));g.addColorStop(0,"rgba(255,225,150,.22)");g.addColorStop(1,"rgba(255,225,150,0)");c.fillStyle=g;c.beginPath();c.arc(w*.5,h*(.42+k*.02),w*.18*(1-k*.6),0,TAU);c.fill()}
   box(c,0,h*.78,w,h*.22,"#141a20");c.fillStyle="#c8b03a";c.fillRect(w*.46,h*.8,w*.08,h*.03)}],

  square:["ميدان",(c,w,h,t,p)=>{
   grad(c,w,h,"#2a3444","#7a8a9a");
   for(let i=0;i<6;i++){const x=w*(i/6),bh=h*(.26+(i%3)*.07);box(c,x,h*.62-bh,w*.15,bh,i%2?"#3a4452":"#323c48")}
   c.fillStyle="#8a949c";c.beginPath();c.arc(w*.5,h*.62,w*.16,Math.PI,TAU);c.fill();
   box(c,w*.46,h*.46,w*.08,h*.16,"#b8bcc4");c.fillStyle="#c8a45a";c.beginPath();c.arc(w*.5,h*.44,w*.03,0,TAU);c.fill();
   box(c,0,h*.62,w,h*.38,"#4a525c");
   for(let i=0;i<7;i++){c.fillStyle="rgba(200,205,215,.35)";c.fillRect(w*(.1+i*.12),h*.66,w*.04,h*.02)}}],

  restaurant:["مطعم",(c,w,h,t,p)=>{
   grad(c,w,h,"#241812","#5a3a28");
   box(c,0,h*.72,w,h*.28,"#3a2418");
   for(let i=0;i<3;i++){const x=w*(.22+i*.28);rr(c,x-w*.1,h*.6,w*.2,h*.04,3,"#d8c8a8");box(c,x-w*.02,h*.64,w*.04,h*.12,"#5a3a24");
    c.fillStyle="rgba(255,220,160,.5)";c.beginPath();c.arc(x,h*.42,w*.05,0,TAU);c.fill()}
   for(let i=0;i<2;i++){const x=w*(.5+i*.3);rr(c,x-w*.07,h*.66,w*.14,h*.07,3,"#8a6a44")}
   c.fillStyle="rgba(255,210,150,.12)";c.fillRect(0,0,w,h)}],

  kiosk:["كشك",(c,w,h,t,p)=>{
   grad(c,w,h,"#1a2434","#4a5a6a");
   rr(c,w*.24,h*.34,w*.52,h*.36,4,"#2f6b8a");box(c,w*.26,h*.36,w*.48,h*.14,"#9ac0d8");
   for(let i=0;i<4;i++){c.fillStyle=["#c4553f","#e0a33c","#3fa35a","#c8c0b4"][i];c.fillRect(w*(.28+i*.12),h*.54,w*.1,h*.1)}
   c.fillStyle="#c4553f";c.beginPath();c.moveTo(w*.2,h*.34);c.lineTo(w*.5,h*.26);c.lineTo(w*.8,h*.34);c.closePath();c.fill();
   box(c,w*.48,h*.7,w*.04,h*.14,"#3a4450");box(c,0,h*.84,w,h*.16,"#2a3440")}],
  sea:["بحر وغروب",(c,w,h,t,p)=>{
   grad(c,w,h,"#2a1b4e","#ff9a5a");const sy=h*.52;sun(c,w*.5,sy,w*.11,"#ffd9a0",3.2);
   box(c,0,sy,w,h-sy,"#1b1230");
   for(let i=0;i<9;i++){const y=sy+(h-sy)*(i/9)*(1+t*.02);c.fillStyle="rgba(255,200,140,"+(.22-i*.02)+")";const bw=w*(.16-i*.012);c.fillRect(w*.5-bw/2+(i%2?w*.02:-w*.02),y,bw,Math.max(1,h*.004))}
   for(let i=0;i<16;i++){const x=rnd(i)*w,y=sy+((t*w*.05+rnd(i+7)*h)%(h-sy));c.fillStyle="rgba(255,255,255,.10)";c.fillRect(x,y,w*.03,1.5)}
   wave(c,w,h,h*.99,h*.02,1.2,"#0d0a18")}],
  desert:["صحراء",(c,w,h,t,p)=>{
   grad(c,w,h,"#f2b06a","#8a4b2a");sun(c,w*.72,h*.3,w*.09,"#fff0c0",3.4);
   wave(c,w,h,h*.62,h*.05,2.1,"#d99a55");wave(c,w,h,h*.72,h*.06,4.4,"#b97b3f");wave(c,w,h,h*.84,h*.05,6.7,"#8d5729");
   for(let i=0;i<120;i++){c.fillStyle="rgba(255,240,200,.10)";c.fillRect(rnd(i)*w,h*.62+rnd(i+3)*h*.38,2,2)}}],
  mountains:["جبال",(c,w,h,t,p)=>{
   grad(c,w,h,"#0e1a2e","#5b7fa8");sun(c,w*.2,h*.22,w*.06,"#eaf4ff",3);
   wave(c,w,h,h*.5,h*.1,1.7,"#33465e");wave(c,w,h,h*.62,h*.12,3.3,"#22303f");
   c.fillStyle="#e8f4ff";for(let i=0;i<7;i++){const x=w*(.1+i*.12);c.beginPath();c.moveTo(x,h*.5-2);c.lineTo(x+w*.03,h*.5+h*.05);c.lineTo(x-w*.03,h*.5+h*.05);c.closePath();c.fill()}
   wave(c,w,h,h*.78,h*.09,5.1,"#16202b")}],
  citynight:["مدينة بالليل",(c,w,h,t,p)=>{
   grad(c,w,h,"#05060f","#1b2440");stars(c,w,h,90,1,.5);sun(c,w*.82,h*.16,w*.035,"#dfe9ff",2.6);
   const n=9;for(let i=0;i<n;i++){const bw=w/n*.92,bx=i*w/n,by=h*.42+rnd(i)*h*.12;box(c,bx,by,bw,h-by,"#0b1020");
    for(let r=0;r<12;r++)for(let k=0;k<3;k++){if(rnd(i*40+r*3+k)>.55){c.fillStyle="rgba(255,214,140,"+(.35+rnd(i+r+k)*.5)+")";c.fillRect(bx+bw*.15+k*bw*.28,by+h*.03+r*h*.05,bw*.16,h*.02)}}}
   box(c,0,h*.94,w,h*.06,"#05060f")}],
  /* ============ حارة مصرية بمنظور حقيقي ============
     كاميرا على ارتفاع 1.6م بتبصّ في نص الحارة، وكل نقطة (X,Y,Z) بتتحوّل بإسقاط منظر حقيقي
     على نفس نقطة التلاشي: الحيطان والشبابيك والمشربيات والشيش والرصيف واليفط كلهم بنفس المنظور.
     الخامات بتترسم بشرائح (strip mapping) فالبِرسْبِكتِف صح على الحيطة والأرض. */
  street:["حارة مصرية",(c,w,h,t,p)=>{
   const f=w*.92,cx=w*.5,cy=h*.52,EH=1.6;
   const P=(X,Y,Z)=>({x:cx+f*X/Z,y:cy-f*(Y-EH)/Z});
   const WL=-1.75,WR=1.75,WH=13,ZN=1.0,ZF=34,SW=1.06,ZG=220;
   const quad=(pts,col)=>{c.beginPath();c.moveTo(pts[0].x,pts[0].y);for(let i=1;i<pts.length;i++)c.lineTo(pts[i].x,pts[i].y);c.closePath();c.fillStyle=col;c.fill()};
   /* خامة على حيطة رأسية: شرائح 2px، ومصدر كل شريحة بيتحسب من العمق Z */
   const wallTex=(img,X,side,alpha,tint,tileM)=>{
    if(!img||!img.complete||!img.width)return;
    const tw=img.width,th=img.height,ax=Math.abs(X),step=2;
    const from=side<0?0:cx,to=side<0?cx:w;
    for(let sx=from;sx<to;sx+=step){
     const d=side<0?(cx-sx):(sx-cx);if(d<=.5)continue;
     const Z0=Math.max(ZN,Math.min(ZF,f*ax/d)),Z1=Math.max(ZN,Math.min(ZF,f*ax/(d+step)));
     if(Z1<=Z0)continue;
     const yT=cy-f*(WH-EH)/Z0,yB=cy+f*EH/Z0;
     const u0=((Z0/tileM)%1),u1=((Z1/tileM)%1);
     let sw=(u1-u0)*tw;if(sw<=0)sw=tw*.02;
     c.globalAlpha=alpha;
     c.drawImage(img,u0*tw,0,Math.min(sw,tw-u0*tw),th,sx,yT,step+1.2,Math.abs(yB-yT));
     if(tint){c.globalAlpha=alpha*.5;c.fillStyle=tint;c.fillRect(sx,yT,step+1.2,Math.abs(yB-yT))}
    }
    c.globalAlpha=1;
   };
   /* خامة على الأرض: شرائح أفقية 2px */
   const groundTex=(img,xa,xb,alpha,tint,tileM,yStart)=>{
    if(!img||!img.complete||!img.width)return;
    const tw=img.width,th=img.height,x0m=Math.min(xa,xb),x1m=Math.max(xa,xb);
    for(let y=Math.max(cy+1,yStart||cy+1);y<h;y+=2){
     const Z1=f*EH/(y-cy),Z2=f*EH/(y+2-cy);
     if(Z1>ZG)continue;
     const xl=cx+f*x0m/Z1,xr=cx+f*x1m/Z1;
     const v=((Z1/tileM)%1)*th,sh=Math.min(th-v,Math.max(2,((Z1-Z2)/tileM)*th));
     c.globalAlpha=alpha;
     c.drawImage(img,0,v,tw,sh,xl,y,Math.max(1,xr-xl),2.4);
     if(tint){c.globalAlpha=alpha*.45;c.fillStyle=tint;c.fillRect(xl,y,Math.max(1,xr-xl),2.4)}
    }
    c.globalAlpha=1;
   };
   const wq=(X,Z0,Z1,Y0,Y1)=>[P(X,Y1,Z0),P(X,Y1,Z1),P(X,Y0,Z1),P(X,Y0,Z0)];
   const wline=(X,Z0,Z1,Y,col,lw)=>{const a=P(X,Y,Z0),b=P(X,Y,Z1);c.strokeStyle=col;c.lineWidth=lw||Math.max(1,w*.0018);c.beginPath();c.moveTo(a.x,a.y);c.lineTo(b.x,b.y);c.stroke()};
   const vline=(X,Z,Y0,Y1,col,lw)=>{const a=P(X,Y0,Z),b=P(X,Y1,Z);c.strokeStyle=col;c.lineWidth=lw||Math.max(1,w*.0018);c.beginPath();c.moveTo(a.x,a.y);c.lineTo(b.x,b.y);c.stroke()};

   /* ---------- سما + آخر الحارة ---------- */
   const skyG=c.createLinearGradient(0,0,0,cy+h*.08);
   skyG.addColorStop(0,"#101733");skyG.addColorStop(.55,"#3a3550");skyG.addColorStop(1,"#c08a60");
   c.fillStyle=skyG;c.fillRect(0,0,w,cy+h*.1);
   for(let i=0;i<70;i++){const s=rnd(i+3);c.fillStyle="rgba(255,255,255,"+(.10+s*.45)+")";c.fillRect(rnd(i+7)*w,rnd(i+11)*cy*.8,1.6,1.6)}
   const fw=Math.abs(f*WR/ZF)*3.4,fh=Math.abs(f*WH/ZF);
   const yG=cy+f*EH/ZF;
   c.fillStyle="#54402f";c.fillRect(cx-fw/2,yG-fh,fw,fh+2);
   c.fillStyle="#3a2c22";for(let i=0;i<4;i++)c.fillRect(cx-fw/2+fw*(.1+i*.21),yG-fh*.82,fw*.12,fh*.18);
   const base=c.createLinearGradient(0,yG-fh*.22,0,yG);
   base.addColorStop(0,"rgba(0,0,0,0)");base.addColorStop(1,"rgba(0,0,0,.30)");
   c.fillStyle=base;c.fillRect(cx-fw/2,yG-fh*.22,fw,fh*.22);
   const gl=c.createRadialGradient(cx,yG-fh*.12,2,cx,yG-fh*.12,fw*1.2);
   gl.addColorStop(0,"rgba(255,206,140,.85)");gl.addColorStop(1,"rgba(255,206,140,0)");
   c.fillStyle=gl;c.beginPath();c.arc(cx,yG-fh*.12,fw*1.2,0,TAU);c.fill();

   /* ---------- الأرض: أسفلت + رصيفين (كل سطح مقصوص على شكله) ---------- */
   c.fillStyle="#3a2d23";c.fillRect(0,cy,w,h-cy);
   const clipPoly=(pts)=>{c.beginPath();c.moveTo(pts[0].x,pts[0].y);for(let i=1;i<pts.length;i++)c.lineTo(pts[i].x,pts[i].y);c.closePath();c.clip()};
   /* رصيفين */
   for(const side of [-1,1]){
    const Xi=side*SW,Xo=side*WL;
    const top=[P(Xi,.14,ZN),P(Xo,.14,ZN),P(Xo,.14,ZG),P(Xi,.14,ZG)];
    c.save();clipPoly(top);
    c.fillStyle="#6f6357";c.fillRect(0,cy,w,h-cy);
    groundTex(TEX.plaster,Xo,Xi,.75,"rgba(120,110,100,.35)",1.5);
    c.strokeStyle="rgba(255,255,255,.07)";c.lineWidth=Math.max(1,w*.0016);
    for(let i=0;i<10;i++){const Z=ZN+i*3.2;if(Z>ZF)break;const a=P(Xo,.15,Z),b=P(Xi,.15,Z);
     c.beginPath();c.moveTo(a.x,a.y);c.lineTo(b.x,b.y);c.stroke()}
    c.restore();
    /* وش الرصيف */
    c.save();clipPoly([P(Xi,0,ZN),P(Xi,.14,ZN),P(Xi,.14,ZG),P(Xi,0,ZG)]);
    c.fillStyle="#4e453c";c.fillRect(0,cy,w,h-cy);c.restore();
   }
   /* الطريق */
   const road=[P(-SW,0,ZN),P(SW,0,ZN),P(SW,0,ZG),P(-SW,0,ZG)];
   c.save();clipPoly(road);
   c.fillStyle="#1a1817";c.fillRect(0,cy,w,h-cy);
   groundTex(TEX.asphalt,-SW,SW,.55,"rgba(18,16,15,.55)",1.3);
   /* ضباب دافي في آخر الحارة — بيمنع البقعة السودة عند الأفق */
   const haze=c.createRadialGradient(cx,yG,2,cx,yG,w*.55);
   haze.addColorStop(0,"rgba(255,196,132,.42)");haze.addColorStop(.45,"rgba(255,180,120,.16)");haze.addColorStop(1,"rgba(255,180,120,0)");
   c.fillStyle=haze;c.beginPath();c.ellipse(cx,yG,w*.55,h*.14,0,0,TAU);c.fill();
   /* بقع وعلامات على الأسفلت */
   for(let i=0;i<9;i++){const Z=ZN+1.5+rnd(i+5)*20;if(Z>ZF)break;
    const a=P(-.8+rnd(i)*1.6,0,Z),r=f*.5/Z;
    c.fillStyle="rgba(0,0,0,"+(.10+rnd(i+3)*.16)+")";c.beginPath();c.ellipse(a.x,a.y,r,r*.4,0,0,TAU);c.fill()}
   c.restore();

   /* ---------- الحيطين + الخامة ---------- */
   for(const side of [-1,1]){
    const X=side<0?WL:WR;
    quad([P(X,WH,ZN),P(X,WH,ZF),P(X,0,ZF),P(X,0,ZN)],side<0?"#6d4c3b":"#5f4535");
   }
   wallTex(TEX.wall,WL,-1,.6,"rgba(150,100,70,.20)",2.6);
   wallTex(TEX.plaster,WR,1,.5,"rgba(120,90,70,.24)",2.4);
   for(const side of [-1,1]){
    const X=side<0?WL:WR;
    for(let i=0;i<12;i++){const Z=ZN+1.4+i*2.4;if(Z>ZF)break;const Y=1.1+rnd(i+side)*8.4;
     const a=P(X,Y,Z),b=P(X,Y-.5,Z+.04),d=P(X,Y-.95,Z-.03);
     c.strokeStyle="rgba(28,18,14,.45)";c.lineWidth=Math.max(1,w*.0022);
     c.beginPath();c.moveTo(a.x,a.y);c.lineTo(b.x,b.y);c.lineTo(d.x,d.y);c.stroke()}
   }

   /* ---------- شبابيك/مشربيات/شيش/ستاير ---------- */
   const drawWindow=(X,Z0,Z1,Y0,Y1,kind)=>{
    quad(wq(X,Z0,Z1,Y0,Y1),"#3a2a1e");
    const i0=.07;
    const q2=wq(X,Z0+i0,Z1-i0,Y0+i0,Y1-i0);
    const p0=P(X,Y1,Z0),p1=P(X,Y0,Z1);
    const gg=c.createLinearGradient(p0.x,p0.y,p1.x,p1.y);
    gg.addColorStop(0,"#2a3340");gg.addColorStop(.55,"#46596e");gg.addColorStop(1,"#1b2129");
    quad(q2,"#2b3440");c.fillStyle=gg;c.fill();
    if(kind===0){
     quad(q2,"rgba(58,38,22,.5)");
     for(let i=1;i<7;i++){const zz=Z0+i0+(Z1-Z0-2*i0)*i/7;vline(X,zz,Y0+i0,Y1-i0,"#8a5a2e",Math.max(1,w*.0022))}
     for(let i=1;i<9;i++){const yy=Y0+i0+(Y1-Y0-2*i0)*i/9;wline(X,Z0+i0,Z1-i0,yy,"#8a5a2e",Math.max(1,w*.002))}
     for(let i=0;i<5;i++)for(let j=0;j<3;j++){
      const zz=Z0+i0+(Z1-Z0-2*i0)*(i+.5)/5,yy=Y0+i0+(Y1-Y0-2*i0)*(j+.5)/3;
      const pp=P(X,yy,zz);c.fillStyle="#c8a26a";c.beginPath();c.arc(pp.x,pp.y,Math.max(1.3,f*.012/zz),0,TAU);c.fill()}
    } else if(kind===1){
     quad(q2,"#4a3524");
     for(let i=0;i<10;i++){const yy=Y0+i0+(Y1-Y0-2*i0)*i/10;wline(X,Z0+i0,Z1-i0,yy,"rgba(126,94,60,.9)",Math.max(1,w*.0018))}
     vline(X,Z0+(Z1-Z0)/2,Y0+i0,Y1-i0,"#2a1c12",Math.max(1.5,w*.003));
    } else {
     c.save();const cp=q2;c.beginPath();c.moveTo(cp[0].x,cp[0].y);c.lineTo(cp[1].x,cp[1].y);c.lineTo(cp[2].x,cp[2].y);c.lineTo(cp[3].x,cp[3].y);c.closePath();c.clip();
     const xa=Math.min(cp[0].x,cp[1].x),xb=Math.max(cp[0].x,cp[1].x),ya=Math.min(cp[0].y,cp[3].y),yb=Math.max(cp[0].y,cp[3].y);
     c.fillStyle="rgba(214,168,138,.55)";c.fillRect(xa,ya,(xb-xa)*.28,yb-ya);
     c.fillStyle="rgba(150,58,48,.45)";c.fillRect(xb-(xb-xa)*.3,ya,(xb-xa)*.3,yb-ya);
     c.restore();
     for(let i=1;i<4;i++){const yy=Y0+i0+(Y1-Y0-2*i0)*i/4;wline(X,Z0+i0,Z1-i0,yy,"rgba(18,14,12,.5)",Math.max(1,w*.0016))}
    }
    quad(wq(X,Z0-.06,Z1+.06,Y0-.18,Y0-.05),"#9a8b78");
   };
   const drawBalcony=(X,Z0,Z1,Y0)=>{
    const side=X<0?-1:1,Xo=X+side*.62,th=.20;
    const sh0=P(X,Y0-th,Z0),sh1=P(X,Y0-th,Z1),sh2=P(X,Y0-th-.55,Z1),sh3=P(X,Y0-th-.55,Z0);
    const sg=c.createLinearGradient(0,sh0.y,0,sh3.y);
    sg.addColorStop(0,"rgba(0,0,0,.38)");sg.addColorStop(1,"rgba(0,0,0,0)");
    c.fillStyle=sg;c.beginPath();c.moveTo(sh0.x,sh0.y);c.lineTo(sh1.x,sh1.y);c.lineTo(sh2.x,sh2.y);c.lineTo(sh3.x,sh3.y);c.closePath();c.fill();
    quad([P(Xo,Y0,Z0),P(Xo,Y0,Z1),P(Xo,Y0-th,Z1),P(Xo,Y0-th,Z0)],"#6e6156");
    quad([P(X,Y0,Z0),P(Xo,Y0,Z0),P(Xo,Y0-th,Z0),P(X,Y0-th,Z0)],"#5b4f45");
    quad([P(X,Y0,Z1),P(Xo,Y0,Z1),P(Xo,Y0-th,Z1),P(X,Y0-th,Z1)],"#4e443c");
    quad([P(X,Y0,Z0),P(X,Y0,Z1),P(Xo,Y0,Z1),P(Xo,Y0,Z0)],"#93826f");
    for(let i=0;i<=8;i++){const zz=Z0+(Z1-Z0)*i/8;vline(Xo,zz,Y0,Y0+.95,"#241c16",Math.max(1,w*.0022))}
    for(let i=0;i<3;i++){const yy=Y0+.3+i*.3;wline(Xo,Z0,Z1,yy,"rgba(36,28,22,.8)",Math.max(1,w*.0018))}
    wline(Xo,Z0,Z1,Y0+.97,"#2e241c",Math.max(2.4,w*.005));
    wline(Xo,Z0,Z1,Y0+.05,"#2e241c",Math.max(2.4,w*.005));
    const ra=P(Xo,Y0+.93,Z0+.1),rb=P(Xo,Y0+.93,Z1-.1);
    c.strokeStyle="rgba(235,235,225,.55)";c.lineWidth=Math.max(1,w*.0018);
    c.beginPath();c.moveTo(ra.x,ra.y);c.quadraticCurveTo((ra.x+rb.x)/2,(ra.y+rb.y)/2+Math.max(2,f*.06/((Z0+Z1)/2)),rb.x,rb.y);c.stroke();
    for(let i=0;i<3;i++){
     const zz=Z0+(Z1-Z0)*(.22+i*.28),top=P(Xo,Y0+.93,zz);
     const cw=Math.max(3,f*.26/zz),chh=Math.max(5,f*.42/zz);
     c.fillStyle="#6a6a62";c.fillRect(top.x-1.2,top.y-2,2.4,Math.max(2,f*.025/zz));
     const cc=["#d8e4f0","#e8c8b8","#c8d8c0"][i];
     c.fillStyle=cc;c.beginPath();
     c.moveTo(top.x-cw*.5,top.y);c.lineTo(top.x+cw*.5,top.y);
     c.lineTo(top.x+cw*.42,top.y+chh);c.lineTo(top.x-cw*.42,top.y+chh);c.closePath();c.fill();
     c.fillStyle="rgba(0,0,0,.16)";c.fillRect(top.x-cw*.42,top.y,cw*.18,chh);
     c.fillStyle="rgba(255,255,255,.18)";c.fillRect(top.x+cw*.1,top.y,cw*.16,chh);
    }
   };
   const winL=[];
   for(let fl=0;fl<4;fl++){const Y0=3.1+fl*2.5,Y1=Y0+1.35;
    for(let k=0;k<4;k++){const Z0=3.2+k*3.1+fl*.35,Z1=Z0+1.15;if(Z1>ZF-1)continue;
     winL.push({Z0,Z1,Y0,Y1,kind:(k+fl)%3})}}
   const winR=[];
   for(let fl=0;fl<4;fl++){const Y0=4.1+fl*2.3,Y1=Y0+1.25;
    for(let k=0;k<3;k++){const Z0=3.9+k*3.6+fl*.4,Z1=Z0+1.1;if(Z1>ZF-1)continue;
     winR.push({Z0,Z1,Y0,Y1,kind:(k*2+fl)%3})}}

   /* ---------- محلّات + يفط عربي في الباند المحجوز فوق الفتحة ---------- */
   const SIGNS=[["بقالة الحاج سيد","#c9a83c","#241a10"],["ورشة نجارة","#2f6b8a","#f2f6fa"],
                ["صيدلية النور","#2f7a48","#f4f8f2"],["كافيه الأمانة","#a8452f","#fff4e8"]];
   /* ملاءمة مقاس الخط بالتناسب: قياس واحد + تصحيحين، بدل ما نصغّر ٧٪ كل مرة */
   const fitFont=(txt,target,start)=>{
    let f=Math.max(4,start);
    c.font="700 "+f+"px CairoSB, Tajawal, sans-serif";
    for(let i=0;i<4;i++){
     const m=c.measureText(txt).width;
     if(!m||m<=0)break;
     if(m<=target)break;
     f=Math.max(4,f*target/m*.995);
     c.font="700 "+f+"px CairoSB, Tajawal, sans-serif";
    }
    return f;
   };
   /* النص على حيطة مايلة: اتجاه القراءة على الحيطة بيتقدّم ناحية الشمال على الشاشة،
     فأول النص هو الكورنر اللي على أقصى اليمين، والقاعدة بتتقدّم منه للشمال ولفوق لتحت.
     لو بدأنا من الكورنر الشمال بقت الحروف مقلوبة (دي كانت بتطلع مايلة بالمقلوب). */
  const textOnQuad=(txt,X,Z0,Z1,Y0,Y1,bw,bh,fontPx,col)=>{
    const a=P(X,Y1,Z0),b=P(X,Y1,Z1),d=P(X,Y0,Z1),e=P(X,Y0,Z0);
    const start=a.x>=b.x?a:b, end=a.x>=b.x?b:a;
    const base=start===a?e:d;
    c.save();
    c.transform((end.x-start.x)/bw,(end.y-start.y)/bw,(base.x-start.x)/bh,(base.y-start.y)/bh,start.x,start.y);
    c.fillStyle=col;c.textAlign="center";c.textBaseline="alphabetic";
    const fs=fitFont(txt,bw*.86,fontPx);
    c.font="700 "+fs+"px CairoSB, Tajawal, sans-serif";
    c.fillText(txt,bw*.5,bh*.5+fs*.36);
    c.restore();
   };
   /* لافتة بارزة عمودية على الحيطة — وشّها للكاميرا فبتتقري من غير تشويه */
   const projSign=(X,Z,txt,bg,fg,Y0,Y1,dep)=>{
    const d=dep||.95,Xi=X-(X<0?-d:d);
    const xa=cx+f*Math.min(X,Xi)/Z,xb=cx+f*Math.max(X,Xi)/Z;
    const ya=cy-f*(Y1-EH)/Z,yb=cy-f*(Y0-EH)/Z;
    const ww=xb-xa,hh=yb-ya;
    if(ww<6||hh<6)return;
    /* كتيفتين حديد مربوطين في الحيطة */
    c.strokeStyle="#2a241e";c.lineWidth=Math.max(1.6,w*.003);
    const wa=P(X,Y1-.04,Z),wb=P(Xi,Y1-.04,Z),wc=P(Xi,Y0+.04,Z),wd=P(X,Y0+.04,Z);
    c.beginPath();c.moveTo(wa.x,wa.y);c.lineTo(wb.x,wb.y);c.stroke();
    c.beginPath();c.moveTo(wd.x,wd.y);c.lineTo(wc.x,wc.y);c.stroke();
    const wm=P(X,(Y0+Y1)/2,Z);
    c.beginPath();c.moveTo(wm.x,wm.y);c.lineTo(wb.x,(wb.y+wc.y)/2);c.stroke();
    /* اللوحة */
    c.fillStyle="#1c1712";c.fillRect(xa-2,ya-2,ww+4,hh+4);
    c.fillStyle=bg;c.fillRect(xa,ya,ww,hh);
    c.fillStyle="rgba(0,0,0,.18)";c.fillRect(xa,ya+hh*.86,ww,hh*.14);
    c.fillStyle="rgba(255,255,255,.10)";c.fillRect(xa,ya,ww,hh*.06);
    /* النص: مقاسه من قياس opentype على عرض اللوحة */
    const fs=fitFont(txt,ww*.88,hh*.52);
    c.font="700 "+fs+"px CairoSB, Tajawal, sans-serif";
    c.textAlign="center";c.textBaseline="middle";c.direction="rtl";c.fillStyle=fg;
    c.fillText(txt,xa+ww*.5,ya+hh*.5);
    return {x:xa,y:ya,w:ww,h:hh,fs:fs};
   };
   /* محلّات: فتحة مضاءة + مظلة + باند لافتة محجوز فوق الفتحة */
   for(let i=0;i<3;i++){
    const X=WR,Z0=5.6+i*3.9,Z1=Z0+2.6,Y1=2.5;
    quad(wq(X,Z0,Z1,0,Y1),"#241c18");
    const qi=wq(X,Z0+.14,Z1-.14,.14,Y1-.16);
    quad(qi,"#e8b060");
    const p0=P(X,Y1-.16,Z0),p1=P(X,.14,Z1);
    const lg=c.createLinearGradient(p0.x,p0.y,p1.x,p1.y);
    lg.addColorStop(0,"#ffd89a");lg.addColorStop(1,"#7a4c22");
    c.globalAlpha=.8;c.fillStyle=lg;c.fill();c.globalAlpha=1;
    for(let r=0;r<3;r++){const yy=.5+r*.62;wline(X,Z0+.24,Z1-.24,yy,"rgba(80,44,16,.55)",Math.max(1,w*.002))}
    for(let k=0;k<5;k++){const zz=Z0+.14+(Z1-Z0-.28)*k/4;vline(X,zz,.14,Y1-.16,"rgba(26,18,14,.7)",Math.max(1,w*.0026))}
    /* مظلة قماش */
    quad([P(X,Y1+.03,Z0),P(X,Y1+.03,Z1),P(X-.6,Y1-.24,Z1),P(X-.6,Y1-.24,Z0)],i%2?"#b8452f":"#2f6b5a");
    for(let k=0;k<5;k++){const zz=Z0+(Z1-Z0)*k/4,a=P(X,Y1+.03,zz),b=P(X-.6,Y1-.24,zz);
     c.strokeStyle="rgba(255,255,255,.16)";c.lineWidth=1;c.beginPath();c.moveTo(a.x,a.y);c.lineTo(b.x,b.y);c.stroke()}
    /* باند اللافتة فوق الفتحة (مش عليها) */
    const sg=SIGNS[i%SIGNS.length],sy0=Y1+.12,sy1=Y1+.92;
    quad(wq(X,Z0+.04,Z1-.04,sy0-.09,sy0+.02),"rgba(0,0,0,.35)");
    quad(wq(X,Z0+.02,Z1-.02,sy0-.03,sy1+.03),"#2a2018");
    quad(wq(X,Z0+.06,Z1-.06,sy0,sy1),sg[1]);
    quad(wq(X,Z0+.06,Z1-.06,sy0,sy0+.12),"rgba(0,0,0,.22)");
    quad(wq(X,Z0+.06,Z1-.06,sy1-.05,sy1),"rgba(255,255,255,.12)");
    const q0=P(X,sy1,Z0+.06),q1=P(X,sy1,Z1-.06),q3=P(X,sy0,Z0+.06);
    const bw=Math.abs(q1.x-q0.x),bh=Math.abs(q3.y-q0.y);
    if(bw>12&&bh>6)textOnQuad(sg[0],X,Z0+.06,Z1-.06,sy0,sy1,bw,bh,Math.max(6,bh*.5),sg[2]);
   }
   /* لافتات بارزة تقرا من بعيد */
   projSign(WR,5.4,"بقالة الحاج سيد","#c9a83c","#241a10",3.05,3.95,.55);
   projSign(WL,7.8,"ورشة نجارة","#2f6b8a","#f2f6fa",3.2,4.05,.52);
   projSign(WR,9.6,"صيدلية النور","#2f7a48","#f4f8f2",3.35,4.15,.5);
   projSign(WL,12.4,"كافيه الأمانة","#a8452f","#fff4e8",3.6,4.35,.5);
   /* ---------- ترتيب الرسم: شبابيك + بلكونات ---------- */
   winL.forEach(sp=>{drawWindow(WL,sp.Z0,sp.Z1,sp.Y0,sp.Y1,sp.kind);drawBalcony(WL,sp.Z0-.05,sp.Z1+.05,sp.Y0-.55)});
   winR.forEach(sp=>drawWindow(WR,sp.Z0,sp.Z1,sp.Y0,sp.Y1,sp.kind));

   /* ---------- تكييفات ومواسير ودشوش ---------- */
   for(const side of [-1,1]){
    const X=side<0?WL:WR;
    for(let i=0;i<4;i++){const Z=ZN+2+i*4.2;if(Z>ZF)break;const Y=3.7+i*1.7;
     quad(wq(X,Z,Z+.75,Y,Y+.5),"#c9cdd2");
     quad(wq(X,Z,Z+.75,Y+.4,Y+.5),"#9aa0a8");
     wline(X,Z+.05,Z+.7,Y+.36,"#7a8088",Math.max(1,w*.002));
     const a=P(X,Y,Z+.4),b=P(X,Y-1.6,Z+.4);
     c.strokeStyle="#6f6a60";c.lineWidth=Math.max(1.4,w*.003);c.beginPath();c.moveTo(a.x,a.y);c.lineTo(b.x,b.y);c.stroke();
    }
    for(const Z of [ZN+1.2,ZN+7.4,ZN+14]){
     if(Z>ZF)break;const a=P(X,0,Z),b=P(X,WH*.8,Z);
     c.strokeStyle="#4a4038";c.lineWidth=Math.max(2,w*.0045);
     c.beginPath();c.moveTo(a.x,a.y);c.lineTo(b.x,b.y);c.stroke();
     for(let k=0;k<5;k++){const pp=P(X,.6+k*1.4,Z);
      c.fillStyle="#3a332c";c.fillRect(pp.x-Math.max(1.5,w*.004),pp.y,Math.max(3,w*.008),Math.max(2,w*.004))}
    }
    for(const Z of [ZN+4.6,ZN+11]){
     if(Z>ZF)break;
     const wall=P(X,6.2,Z), cen=P(X-side*.30,6.34,Z), r=Math.max(5,f*.34/Z);
     c.strokeStyle="#2a2622";c.lineWidth=Math.max(1.6,w*.0032);
     c.beginPath();c.moveTo(wall.x,wall.y);c.lineTo(cen.x,cen.y+r*.28);c.stroke();
     c.beginPath();c.moveTo(wall.x,wall.y-Math.max(4,r*.5));c.lineTo(cen.x,cen.y+r*.28);c.stroke();
     c.fillStyle="#b9bec4";c.beginPath();c.ellipse(cen.x,cen.y+r*.28,r,r*.62,side*.35,0,TAU);c.fill();
     c.fillStyle="#8a9098";c.beginPath();c.ellipse(cen.x,cen.y+r*.28,r*.72,r*.44,side*.35,0,TAU);c.fill();
     c.fillStyle="#c9ced4";c.beginPath();c.arc(cen.x,cen.y+r*.28,Math.max(2,r*.12),0,TAU);c.fill();
    }
   }
   /* كابلات */
   for(let i=0;i<3;i++){
    const Y=6.4+i*.9,a=P(WL,Y,ZN+1+i*2),b=P(WR,Y,ZN+2.5+i*2);
    c.strokeStyle="rgba(18,14,12,.6)";c.lineWidth=Math.max(1,w*.0022);
    c.beginPath();c.moveTo(a.x,a.y);c.quadraticCurveTo((a.x+b.x)/2,(a.y+b.y)/2+Math.max(8,h*.018),b.x,b.y);c.stroke();
   }
   /* بضاعة على الرصيف — فوق الرصيف مش على الأسفلت */
   for(const side of [-1,1]){
    const X=side*(SW+.34);
    for(let i=0;i<3;i++){
     const Z=ZN+3.6+i*4.2;if(Z>ZF)break;
     const hgt=.42,wid=.42,dp=.42;
     const a=P(X-wid*.5,0,Z),b=P(X+wid*.5,0,Z),cc=P(X+wid*.5,0,Z+dp),d=P(X-wid*.5,0,Z+dp);
     const at=P(X-wid*.5,hgt,Z),bt=P(X+wid*.5,hgt,Z),ct=P(X+wid*.5,hgt,Z+dp),dt=P(X-wid*.5,hgt,Z+dp);
     const col=["#8a6a44","#6a7a5a","#7a5a5a"][i%3];
     c.fillStyle=col;c.beginPath();c.moveTo(a.x,a.y);c.lineTo(b.x,b.y);c.lineTo(bt.x,bt.y);c.lineTo(at.x,at.y);c.closePath();c.fill();
     c.fillStyle="rgba(0,0,0,.28)";c.beginPath();c.moveTo(b.x,b.y);c.lineTo(cc.x,cc.y);c.lineTo(ct.x,ct.y);c.lineTo(bt.x,bt.y);c.closePath();c.fill();
     c.fillStyle="rgba(255,255,255,.16)";c.beginPath();c.moveTo(at.x,at.y);c.lineTo(bt.x,bt.y);c.lineTo(ct.x,ct.y);c.lineTo(dt.x,dt.y);c.closePath();c.fill();
     c.strokeStyle="rgba(0,0,0,.35)";c.lineWidth=Math.max(1,w*.0016);
     c.beginPath();c.moveTo(a.x,a.y);c.lineTo(b.x,b.y);c.lineTo(cc.x,cc.y);c.lineTo(d.x,d.y);c.closePath();c.stroke();
    }
   }
   /* بقع نور + لمبات */
   for(let i=0;i<4;i++){
    const Z=ZN+2.4+i*4.2;if(Z>ZF)break;
    const pp=P(0,0,Z),r=f*1.15/Z;
    const g3=c.createRadialGradient(pp.x,pp.y,1,pp.x,pp.y,r);
    g3.addColorStop(0,"rgba(255,196,120,.20)");g3.addColorStop(1,"rgba(255,196,120,0)");
    c.fillStyle=g3;c.beginPath();c.ellipse(pp.x,pp.y,r,r*.42,0,0,TAU);c.fill();
   }
   for(let i=0;i<4;i++){
    const Z=ZN+2.4+i*4.2;if(Z>ZF)break;
    const top=P(0,WH,Z),bulb=P(0,4.6,Z);
    c.strokeStyle="#120e0c";c.lineWidth=Math.max(1,w*.0022);
    c.beginPath();c.moveTo(top.x,top.y);c.lineTo(bulb.x,bulb.y);c.stroke();
    const pulse=.82+Math.sin(t*2.2+i)*.18,r=Math.max(9,f*1.5/Z);
    const g2=c.createRadialGradient(bulb.x,bulb.y,1,bulb.x,bulb.y,r);
    g2.addColorStop(0,"rgba(255,214,140,"+(.45*pulse)+")");g2.addColorStop(1,"rgba(255,214,140,0)");
    c.fillStyle=g2;c.beginPath();c.arc(bulb.x,bulb.y,r,0,TAU);c.fill();
    c.fillStyle="#ffe9a8";c.beginPath();c.arc(bulb.x,bulb.y,Math.max(2,f*.075/Z),0,TAU);c.fill();
   }
   for(let i=0;i<40;i++){const x=rnd(i+71)*w,y=rnd(i+91)*h;c.fillStyle="rgba(255,235,200,"+(.02+rnd(i)*.05)+")";c.fillRect(x,y,1.4,1.4)}
  }],
  forest:["غابة",(c,w,h,t,p)=>{
   grad(c,w,h,"#0d2a1e","#4b7a4a");
   for(let i=0;i<7;i++){const x=w*(i/6),bw=w*.03+rnd(i)*w*.03;box(c,x-bw/2,0,bw,h,i%2?"#12241a":"#0c1a13")}
   c.fillStyle="rgba(20,60,40,.55)";for(let i=0;i<12;i++){c.beginPath();c.arc(rnd(i)*w,rnd(i+5)*h*.5,w*.09,0,TAU);c.fill()}
   wave(c,w,h,h*.88,h*.05,2.4,"#0a1710")}],
  rain:["مطر",(c,w,h,t,p)=>{
   grad(c,w,h,"#1a2230","#4a5568");
   c.strokeStyle="rgba(190,215,255,.35)";c.lineWidth=1.2;
   for(let i=0;i<160;i++){const x=rnd(i)*w,y=((rnd(i+9)*h+t*h*.9)%h);c.beginPath();c.moveTo(x,y);c.lineTo(x-w*.006,y+h*.05);c.stroke()}
   box(c,0,h*.9,w,h*.1,"#0a0e14")}],
  stars:["سما نجوم",(c,w,h,t,p)=>{
   grad(c,w,h,"#03040c","#122040");stars(c,w,h,260,1,.86);
   const g=c.createLinearGradient(0,h*.2,w,h*.7);g.addColorStop(0,"rgba(140,170,255,0)");g.addColorStop(.5,"rgba(160,190,255,.10)");g.addColorStop(1,"rgba(140,170,255,0)");c.fillStyle=g;c.fillRect(0,0,w,h);
   wave(c,w,h,h*.88,h*.04,3.3,"#05070f")}],
  campfire:["نار ومخيم",(c,w,h,t,p)=>{
   grad(c,w,h,"#08060c","#241826");stars(c,w,h,120,2,.5);
   const fx=w*.5,fy=h*.78;
   const g=c.createRadialGradient(fx,fy,1,fx,fy,w*.5);g.addColorStop(0,"rgba(255,170,60,.55)");g.addColorStop(.4,"rgba(255,120,40,.18)");g.addColorStop(1,"rgba(255,120,40,0)");c.fillStyle=g;c.fillRect(0,0,w,h);
   for(let i=0;i<5;i++){const hh=h*(.09+Math.sin(t*6+i)*.012);c.fillStyle=i%2?"#ffb347":"#ff7a2e";c.beginPath();c.moveTo(fx-w*.03+i*w*.015,fy);c.quadraticCurveTo(fx-w*.02+i*w*.012,fy-hh*.6,fx+i*w*.004,fy-hh);c.quadraticCurveTo(fx+w*.02+i*w*.008,fy-hh*.5,fx+w*.025+i*w*.012,fy);c.closePath();c.fill()}
   box(c,0,h*.92,w,h*.08,"#0a070c")}],
  cafe:["قهوة",(c,w,h,t,p)=>{
   grad(c,w,h,"#2b1d16","#6b4426");
   for(let i=0;i<4;i++){c.fillStyle="rgba(255,214,150,.10)";c.beginPath();c.arc(w*(.2+i*.2),h*.18,w*.07,0,TAU);c.fill()}
   box(c,0,h*.62,w,h*.38,"rgba(20,12,8,.85)");
   for(let i=0;i<3;i++){const x=w*(.22+i*.28);c.fillStyle="#1a1008";c.beginPath();c.ellipse(x,h*.66,w*.1,h*.02,0,0,TAU);c.fill();
    c.fillStyle="#f3e2c8";c.fillRect(x-w*.012,h*.58,w*.024,h*.08)}
   const g=c.createLinearGradient(0,0,w,0);g.addColorStop(0,"rgba(255,200,120,.16)");g.addColorStop(1,"rgba(255,200,120,0)");c.fillStyle=g;c.fillRect(0,0,w,h)}]
 };

 /* ================= العناصر (props) =================
    كل عنصر بيترسم وقاعدته على (cx,cy) وبعرض s، فبيتحط على الأرض بسهولة وبيتكبّر بـ p.sc. */
 const P={};
 const def=(id,n,fn)=>P[id]={id,n,fn};
 const R=(x,cx,cy,w,h,col,r)=>{if(r){rr(x,cx-w/2,cy-h,w,h,r,col)}else box(x,cx-w/2,cy-h,w,h,col)};

 def("palm","نخلة",(x,cx,cy,s)=>{
  const h=s*2.1;x.strokeStyle="#6b4a2a";x.lineWidth=Math.max(2,s*.05);x.beginPath();x.moveTo(cx,cy);x.quadraticCurveTo(cx-s*.06,cy-h*.55,cx,cy-h);x.stroke();
  for(let i=0;i<7;i++){const a=-Math.PI/2+(i-3)*.42;x.strokeStyle="#2f6b3a";x.lineWidth=Math.max(2,s*.045);x.beginPath();x.moveTo(cx,cy-h);
   x.quadraticCurveTo(cx+Math.cos(a)*s*.6,cy-h+Math.sin(a)*s*.55,cx+Math.cos(a)*s*1.05,cy-h+Math.sin(a)*s*.9+s*.12);x.stroke()}
  x.fillStyle="#8a5a2a";x.beginPath();x.arc(cx,cy-h,s*.05,0,TAU);x.fill()});

 def("tree","شجرة",(x,cx,cy,s)=>{
  const h=s*1.7;R(x,cx,cy,s*.1,h*.5,"#5a3f2a");
  x.fillStyle="#2f6b3a";for(let i=0;i<3;i++){x.beginPath();x.arc(cx+(i-1)*s*.28,cy-h*.72-(i===1?s*.12:0),s*(i===1?.42:.33),0,TAU);x.fill()}
  x.fillStyle="#3f8a4a";x.beginPath();x.arc(cx-s*.1,cy-h*.8,s*.3,0,TAU);x.fill()});

 def("cactus","صبّار",(x,cx,cy,s)=>{
  const h=s*1.5;R(x,cx,cy,s*.18,h,"#3f7a4a",s*.08);R(x,cx-s*.22,cy-h*.45,s*.16,h*.3,"#3f7a4a",s*.06);
  R(x,cx+s*.2,cy-h*.6,s*.16,h*.26,"#3f7a4a",s*.06);R(x,cx-s*.14,cy-h*.45,s*.2,s*.1,"#3f7a4a");
  R(x,cx+s*.12,cy-h*.6,s*.2,s*.1,"#3f7a4a")});

 def("bush","شجيرة",(x,cx,cy,s)=>{x.fillStyle="#3a7a46";for(let i=0;i<3;i++){x.beginPath();x.arc(cx+(i-1)*s*.3,cy-s*.2,s*.3,0,TAU);x.fill()}
  x.fillStyle="#4a8f55";x.beginPath();x.arc(cx,cy-s*.3,s*.26,0,TAU);x.fill()});

 def("rock","حجر",(x,cx,cy,s)=>{x.fillStyle="#6a6a72";x.beginPath();x.moveTo(cx-s*.4,cy);x.lineTo(cx-s*.22,cy-s*.35);x.lineTo(cx+s*.1,cy-s*.42);x.lineTo(cx+s*.4,cy);x.closePath();x.fill();
  x.fillStyle="#8a8a94";x.beginPath();x.moveTo(cx-s*.22,cy-s*.35);x.lineTo(cx+s*.1,cy-s*.42);x.lineTo(cx+s*.02,cy-s*.2);x.closePath();x.fill()});

 def("boat","مركب",(x,cx,cy,s)=>{x.fillStyle="#3a2a1e";x.beginPath();x.moveTo(cx-s*.5,cy-s*.12);x.lineTo(cx+s*.5,cy-s*.12);x.lineTo(cx+s*.32,cy);x.lineTo(cx-s*.34,cy);x.closePath();x.fill();
  x.strokeStyle="#6a5a3a";x.lineWidth=Math.max(2,s*.04);x.beginPath();x.moveTo(cx,cy-s*.12);x.lineTo(cx,cy-s*.75);x.stroke();
  x.fillStyle="#e8e0c8";x.beginPath();x.moveTo(cx+s*.02,cy-s*.72);x.lineTo(cx+s*.34,cy-s*.16);x.lineTo(cx+s*.02,cy-s*.16);x.closePath();x.fill()});

 def("umbrella","شمسية",(x,cx,cy,s)=>{x.strokeStyle="#8a7a6a";x.lineWidth=Math.max(2,s*.04);x.beginPath();x.moveTo(cx,cy);x.lineTo(cx,cy-s*.9);x.stroke();
  x.fillStyle="#d95a4a";x.beginPath();x.moveTo(cx-s*.55,cy-s*.85);x.quadraticCurveTo(cx,cy-s*1.15,cx+s*.55,cy-s*.85);x.closePath();x.fill();
  x.fillStyle="#f0e6d2";x.beginPath();x.moveTo(cx,cy-s*1.02);x.quadraticCurveTo(cx+s*.3,cy-s*1.02,cx+s*.55,cy-s*.85);x.lineTo(cx,cy-s*.85);x.closePath();x.fill()});

 def("bench","مقعد",(x,cx,cy,s)=>{
  const w2=s*1.05;R(x,cx,cy-s*.16,w2,s*.12,"#8a5a34");
  R(x,cx,cy-s*.52,w2,s*.14,"#8a5a34");
  R(x,cx-w2*.42,cy-s*.52,s*.09,s*.4,"#4a4a52");R(x,cx+w2*.42,cy-s*.52,s*.09,s*.4,"#4a4a52");
  R(x,cx-w2*.42,cy-s*.16,s*.09,s*.16,"#4a4a52");R(x,cx+w2*.42,cy-s*.16,s*.09,s*.16,"#4a4a52")});

 def("streetlamp","عمود نور",(x,cx,cy,s)=>{
  R(x,cx,cy,s*.09,s*1.5,"#3a3a42");
  R(x,cx+s*.18,cy-s*1.5,s*.38,s*.08,"#3a3a42");
  const g=x.createRadialGradient(cx+s*.34,cy-s*1.42,1,cx+s*.34,cy-s*1.42,s*.55);g.addColorStop(0,"rgba(255,225,150,.6)");g.addColorStop(1,"rgba(255,225,150,0)");x.fillStyle=g;x.beginPath();x.arc(cx+s*.34,cy-s*1.42,s*.55,0,TAU);x.fill();
  rr(x,cx+s*.22,cy-s*1.46,s*.26,s*.1,4,"#ffe9a8")});

 def("trafficlight","إشارة مرور",(x,cx,cy,s)=>{R(x,cx,cy,s*.06,s*1.3,"#3a3a42");rr(x,cx-s*.11,cy-s*1.75,s*.22,s*.5,3,"#1d1d22");
  [["#d94f3d",-.06],["#e0a33c",0],["#3fa35a",.06]].forEach(a=>{x.fillStyle=a[0];x.beginPath();x.arc(cx,cy-s*1.63+a[1]*s*3,s*.035,0,TAU);x.fill()})});

 def("car","عربية",(x,cx,cy,s)=>{rr(x,cx-s*.5,cy-s*.3,s,s*.22,6,"#3a5f8a");rr(x,cx-s*.32,cy-s*.46,s*.64,s*.2,6,"#4a72a0");
  x.fillStyle="rgba(190,220,255,.7)";x.beginPath();x.moveTo(cx-s*.26,cy-s*.31);x.lineTo(cx-s*.2,cy-s*.43);x.lineTo(cx+s*.2,cy-s*.43);x.lineTo(cx+s*.26,cy-s*.31);x.closePath();x.fill();
  x.fillStyle="#1a1a1e";[-s*.3,s*.3].forEach(o=>{x.beginPath();x.arc(cx+o,cy-s*.08,s*.09,0,TAU);x.fill()})});

 def("bus","أتوبيس",(x,cx,cy,s)=>{rr(x,cx-s*.5,cy-s*.62,s,s*.54,6,"#c8b03a");
  x.fillStyle="rgba(180,215,240,.75)";for(let i=0;i<3;i++)x.fillRect(cx-s*.42+i*s*.3,cy-s*.56,s*.22,s*.18);
  x.fillStyle="#1a1a1e";[-s*.32,s*.32].forEach(o=>{x.beginPath();x.arc(cx+o,cy-s*.08,s*.1,0,TAU);x.fill()})});

 def("tuktuk","توك توك",(x,cx,cy,s)=>{rr(x,cx-s*.3,cy-s*.44,s*.6,s*.34,6,"#2f6b8a");
  x.fillStyle="#1d1d22";x.beginPath();x.moveTo(cx-s*.3,cy-s*.44);x.lineTo(cx,cy-s*.66);x.lineTo(cx+s*.3,cy-s*.44);x.closePath();x.fill();
  x.fillStyle="rgba(200,230,255,.6)";x.fillRect(cx-s*.2,cy-s*.42,s*.4,s*.14);
  x.fillStyle="#1a1a1e";[-s*.22,s*.22].forEach(o=>{x.beginPath();x.arc(cx+o,cy-s*.06,s*.08,0,TAU);x.fill()})});

 def("stall","بسطة",(x,cx,cy,s)=>{R(x,cx,cy,s*.9,s*.42,"#6a4a2a");R(x,cx,cy-s*.42,s*.96,s*.05,"#8a6a3a");
  x.fillStyle="#c4553f";for(let i=0;i<5;i++){x.beginPath();x.moveTo(cx-s*.48+i*s*.19,cy-s*.47);x.lineTo(cx-s*.4+i*s*.19,cy-s*.66);x.lineTo(cx-s*.29+i*s*.19,cy-s*.47);x.closePath();x.fill()}
  x.fillStyle="#e8c15a";for(let i=0;i<4;i++){x.beginPath();x.arc(cx-s*.28+i*s*.19,cy-s*.46,s*.04,0,TAU);x.fill()}});

 def("crate","صندوق",(x,cx,cy,s)=>{rr(x,cx-s*.22,cy-s*.34,s*.44,s*.34,3,"#8a6a3a");
  x.strokeStyle="#6a4a24";x.lineWidth=2;x.beginPath();x.moveTo(cx-s*.22,cy-s*.24);x.lineTo(cx+s*.22,cy-s*.24);x.stroke()});

 def("barrel","برميل",(x,cx,cy,s)=>{rr(x,cx-s*.18,cy-s*.42,s*.36,s*.42,6,"#3a6a8a");
  x.strokeStyle="#2a4a5a";x.lineWidth=2;x.beginPath();x.moveTo(cx-s*.18,cy-s*.3);x.lineTo(cx+s*.18,cy-s*.3);x.stroke()});

 def("awning","مظلة محل",(x,cx,cy,s)=>{x.fillStyle="#c4553f";x.beginPath();x.moveTo(cx-s*.5,cy-s*.5);x.lineTo(cx+s*.5,cy-s*.5);x.lineTo(cx+s*.4,cy-s*.36);x.lineTo(cx-s*.4,cy-s*.36);x.closePath();x.fill();
  x.fillStyle="#f0e6d2";for(let i=0;i<4;i++){x.beginPath();x.moveTo(cx-s*.44+i*s*.24,cy-s*.5);x.lineTo(cx-s*.36+i*s*.24,cy-s*.5);x.lineTo(cx-s*.34+i*s*.24,cy-s*.36);x.lineTo(cx-s*.4+i*s*.24,cy-s*.36);x.closePath();x.fill()}});

 def("table","ترابيزة",(x,cx,cy,s)=>{
  const w2=s*.95;R(x,cx,cy-s*.34,w2,s*.14,"#8a6a44");
  R(x,cx-w2*.44,cy-s*.34,s*.11,s*.34,"#6a4a2a");R(x,cx+w2*.44,cy-s*.34,s*.11,s*.34,"#6a4a2a");
  R(x,cx-w2*.44,cy-s*.34,w2*.88,s*.07,"#6a4a2a")});

 def("chair","كرسي",(x,cx,cy,s)=>{
  const w2=s*.52;R(x,cx,cy-s*.34,w2,s*.1,"#8a6a44");
  R(x,cx+w2*.42,cy-s*.34,s*.1,s*.62,"#8a6a44");
  R(x,cx,cy-s*.34,s*.1,s*.34,"#8a6a44");
  R(x,cx-w2*.42,cy-s*.34,s*.08,s*.34,"#6a4a2a");R(x,cx+w2*.42,cy-s*.34,s*.08,s*.34,"#6a4a2a")});

 def("cup","كوباية",(x,cx,cy,s)=>{
  const w2=s*.3,h2=s*.34;
  rr(x,cx-w2/2,cy-h2,w2,h2,4,"#f2eee2");
  x.strokeStyle="#d8d2c0";x.lineWidth=Math.max(2,s*.03);x.beginPath();x.arc(cx+w2*.52,cy-h2*.55,w2*.22,-1.1,1.1);x.stroke();
  x.fillStyle="#6a4a2a";x.beginPath();x.ellipse(cx,cy-h2,w2*.46,w2*.12,0,0,TAU);x.fill();
  x.fillStyle="rgba(255,255,255,.35)";x.fillRect(cx-w2*.28,cy-h2*.86,w2*.12,h2*.5)});

 /* ---------- طقم قهوة بلدي: كل عنصر مقاسه الحقيقي نسبةً لعرضه ----------
    عرابيز وكراسي القهاوي نسبة الارتفاع للعرض فيها معروفة، فالعنصر بيتحط بمقياسه
    الحقيقي من الإسقاط: s = عرضه بالمتر × f/Z. */
 def("cafe_table","ترابيزة قهوة",(x,cx,cy,s)=>{
  const h=s*1.05,top=s*.98,th=Math.max(3,s*.055),lw=Math.max(2,s*.055);
  x.fillStyle="#5a3f28";
  x.fillRect(cx-top*.42,cy-h,lw,h);x.fillRect(cx+top*.42-lw,cy-h,lw,h);
  x.fillRect(cx-top*.40,cy-h*.44,top*.80,Math.max(2,s*.035));
  rr(x,cx-top/2,cy-h,top,th,Math.max(2,s*.02),"#8a6a44");
  x.fillStyle="rgba(255,255,255,.08)";x.fillRect(cx-top*.46,cy-h,top*.92,Math.max(1,th*.3))});

 def("cafe_chair","كرسي قهوة",(x,cx,cy,s)=>{
  const h=s*2.05,sw=s*.9,lw=Math.max(2,s*.09);
  x.fillStyle="#5a3f28";
  x.fillRect(cx-sw*.44,cy-h*.48,lw,h*.48);x.fillRect(cx+sw*.44-lw,cy-h*.48,lw,h*.48);
  x.fillRect(cx-sw*.40,cy-h,lw,h*.52);x.fillRect(cx+sw*.40-lw,cy-h,lw,h*.52);
  x.fillStyle="#6a4a2a";x.fillRect(cx-sw*.46,cy-h*.48,sw*.92,Math.max(2,s*.08));
  x.fillStyle="#c9a96a";x.fillRect(cx-sw*.42,cy-h*.53,sw*.84,Math.max(2,s*.1));
  x.fillStyle="#6a4a2a";
  x.fillRect(cx-sw*.44,cy-h,sw*.88,Math.max(2,s*.1));
  x.fillRect(cx-sw*.44,cy-h*.82,sw*.88,Math.max(2,s*.08));
  x.fillRect(cx-sw*.44,cy-h*.64,sw*.88,Math.max(2,s*.08))});

 def("cafe_awning","مظلة قهوة",(x,cx,cy,s)=>{
  const w=s,h=s*.34,y=cy-h,n=8;
  x.fillStyle="#4a4a52";x.fillRect(cx-w*.46,cy-h,s*.04,h);x.fillRect(cx+w*.42,cy-h,s*.04,h);
  for(let i=0;i<n;i++){x.fillStyle=i%2?"#c4553f":"#f0e6d2";
   x.beginPath();x.moveTo(cx-w/2+i*w/n,y);x.lineTo(cx-w/2+(i+1)*w/n,y);
   x.lineTo(cx-w/2+(i+1)*w/n,y+h*.62);x.lineTo(cx-w/2+i*w/n,y+h*.62);x.closePath();x.fill()}
  for(let i=0;i<n*2;i++){x.fillStyle=i%2?"#c4553f":"#f0e6d2";
   x.beginPath();x.arc(cx-w/2+i*w/(n*2)+w/(n*4),y+h*.62,w/(n*4),0,Math.PI);x.fill()}});

 def("lantern","فانوس",(x,cx,cy,s)=>{
  const h=s*1.6,top=cy-h;
  x.strokeStyle="#2a2a30";x.lineWidth=Math.max(1,s*.04);x.beginPath();x.moveTo(cx,top-s*.55);x.lineTo(cx,top);x.stroke();
  const g=x.createRadialGradient(cx,cy-h*.45,1,cx,cy-h*.45,s*1.7);
  g.addColorStop(0,"rgba(255,190,90,.5)");g.addColorStop(1,"rgba(255,190,90,0)");
  x.fillStyle=g;x.beginPath();x.arc(cx,cy-h*.45,s*1.7,0,TAU);x.fill();
  x.fillStyle="#c8a45a";x.beginPath();x.moveTo(cx-s*.28,top+s*.12);x.lineTo(cx+s*.28,top+s*.12);x.lineTo(cx+s*.2,top);x.lineTo(cx-s*.2,top);x.closePath();x.fill();
  rr(x,cx-s*.26,top+s*.12,s*.52,h*.52,Math.max(2,s*.05),"#e8c46a");
  rr(x,cx-s*.17,top+s*.22,s*.34,h*.34,3,"#ffe9a8");
  x.fillStyle="#c8a45a";x.beginPath();x.moveTo(cx-s*.3,top+h*.64);x.lineTo(cx+s*.3,top+h*.64);x.lineTo(cx+s*.18,top+h*.8);x.lineTo(cx-s*.18,top+h*.8);x.closePath();x.fill()});

 def("teapot","براد شاي",(x,cx,cy,s)=>{
  const h=s*.95;
  rr(x,cx-s*.3,cy-h*.72,s*.6,h*.6,Math.max(2,s*.08),"#b9c2c8");
  x.fillStyle="#9aa4ac";x.fillRect(cx-s*.34,cy-h*.74,s*.68,Math.max(2,s*.1));
  x.strokeStyle="#9aa4ac";x.lineWidth=Math.max(2,s*.07);
  x.beginPath();x.moveTo(cx+s*.28,cy-h*.6);x.quadraticCurveTo(cx+s*.5,cy-h*.5,cx+s*.3,cy-h*.3);x.stroke();
  x.beginPath();x.moveTo(cx-s*.3,cy-h*.55);x.lineTo(cx-s*.48,cy-h*.72);x.stroke();
  x.fillStyle="#3a2a20";x.beginPath();x.arc(cx,cy-h*.78,s*.06,0,TAU);x.fill()});

 def("radio","راديو",(x,cx,cy,s)=>{
  const h=s*.7;rr(x,cx-s*.5,cy-h,s,h,Math.max(2,s*.06),"#6a4a2a");
  x.fillStyle="#c9b48a";x.fillRect(cx-s*.42,cy-h*.92,s*.36,h*.6);
  for(let i=0;i<4;i++){x.fillStyle="#3a2a20";x.fillRect(cx-s*.4,cy-h*.88+i*h*.15,s*.32,Math.max(1,h*.04))}
  x.fillStyle="#2a2018";x.beginPath();x.arc(cx+s*.26,cy-h*.62,s*.1,0,TAU);x.fill();
  x.fillStyle="#e8c46a";x.beginPath();x.arc(cx+s*.26,cy-h*.62,s*.04,0,TAU);x.fill()});

 def("sofa","كنبة",(x,cx,cy,s)=>{rr(x,cx-s*.45,cy-s*.3,s*.9,s*.2,6,"#7a5a52");rr(x,cx-s*.45,cy-s*.5,s*.9,s*.16,6,"#8a6a62");
  R(x,cx-s*.4,cy-s*.3,s*.06,s*.12,"#5a3f3a");R(x,cx+s*.4,cy-s*.3,s*.06,s*.12,"#5a3f3a")});

 def("plant","نبتة",(x,cx,cy,s)=>{rr(x,cx-s*.11,cy-s*.16,s*.22,s*.16,3,"#b25a3a");
  x.fillStyle="#3a7a46";for(let i=0;i<4;i++){x.beginPath();x.ellipse(cx+(i-1.5)*s*.08,cy-s*.34,s*.07,s*.18,(i-1.5)*.4,0,TAU);x.fill()}});

 def("tv","تليفزيون",(x,cx,cy,s)=>{R(x,cx,cy-s*.2,s*.4,s*.14,"#1a1a1e");rr(x,cx-s*.42,cy-s*.62,s*.84,s*.44,3,"#0f1418");
  x.fillStyle="rgba(120,190,230,.35)";x.fillRect(cx-s*.4,cy-s*.6,s*.8,s*.4)});

 def("fridge","تلاجة",(x,cx,cy,s)=>{rr(x,cx-s*.2,cy-s*.95,s*.4,s*.95,4,"#c8d0d6");
  x.strokeStyle="#9aa4ac";x.lineWidth=2;x.beginPath();x.moveTo(cx-s*.2,cy-s*.6);x.lineTo(cx+s*.2,cy-s*.6);x.stroke();
  R(x,cx+s*.13,cy-s*.78,s*.03,s*.12,"#7a848c");R(x,cx+s*.13,cy-s*.5,s*.03,s*.16,"#7a848c")});

 def("stove","بوتاجاز",(x,cx,cy,s)=>{R(x,cx,cy,s*.6,s*.5,"#b8bcc2");
  x.fillStyle="#2a2a2e";for(let i=0;i<2;i++){x.beginPath();x.arc(cx+(i?1:-1)*s*.15,cy-s*.48,s*.07,0,TAU);x.fill()}
  x.fillStyle="#2a2a2e";x.fillRect(cx-s*.24,cy-s*.34,s*.48,s*.1)});

 def("bed","سرير",(x,cx,cy,s)=>{R(x,cx,cy-s*.16,s*.9,s*.16,"#6a5a4a");rr(x,cx-s*.44,cy-s*.34,s*.88,s*.18,6,"#e8e4d8");
  rr(x,cx-s*.3,cy-s*.4,s*.24,s*.1,4,"#f4f2ea");R(x,cx-s*.46,cy-s*.5,s*.08,s*.4,"#5a4a3a")});

 def("desk","مكتب",(x,cx,cy,s)=>{R(x,cx,cy-s*.3,s*.9,s*.06,"#8a6a44");
  R(x,cx-s*.4,cy-s*.3,s*.06,s*.3,"#6a4a2a");R(x,cx+s*.34,cy-s*.3,s*.06,s*.3,"#6a4a2a");
  R(x,cx+s*.16,cy-s*.62,s*.16,s*.26,"#3a4a56")});

 def("monitor","شاشة",(x,cx,cy,s)=>{
  const w2=s*.62,h2=s*.42;
  rr(x,cx-w2/2,cy-s*.86,w2,h2,4,"#20262e");
  x.fillStyle="#2f7fa8";x.fillRect(cx-w2*.44,cy-s*.82,w2*.88,h2*.78);
  x.fillStyle="rgba(180,230,255,.45)";x.fillRect(cx-w2*.4,cy-s*.78,w2*.5,h2*.2);
  R(x,cx,cy-s*.44,s*.08,s*.18,"#20262e");R(x,cx,cy-s*.26,s*.34,s*.06,"#20262e")});

 def("mic","ميكروفون",(x,cx,cy,s)=>{R(x,cx,cy,s*.04,s*.5,"#3a3a42");R(x,cx,cy-s*.5,s*.16,s*.04,"#3a3a42");
  rr(x,cx-s*.07,cy-s*.9,s*.14,s*.34,7,"#2a2a30");
  x.fillStyle="rgba(220,230,240,.5)";for(let i=0;i<5;i++)x.fillRect(cx-s*.05,cy-s*.86+i*s*.06,s*.1,2)});

 def("gavel","مطرقة",(x,cx,cy,s)=>{x.save();x.translate(cx,cy-s*.3);x.rotate(-.5);R(x,0,0,s*.05,s*.5,"#8a6a44");R(x,0,-s*.5,s*.3,s*.16,"#5a3f2a");x.restore()});

 def("counter","شباك",(x,cx,cy,s)=>{R(x,cx,cy,s*.95,s*.5,"#9aa8b2");R(x,cx,cy-s*.5,s*1.02,s*.06,"#c8d0d6");
  x.fillStyle="rgba(180,215,235,.35)";x.fillRect(cx-s*.45,cy-s*.95,s*.9,s*.45);
  x.strokeStyle="#8a98a2";x.lineWidth=2;for(let i=0;i<3;i++){x.beginPath();x.moveTo(cx-s*.45+i*s*.3,cy-s*.95);x.lineTo(cx-s*.45+i*s*.3,cy-s*.5);x.stroke()}});

 def("blackboard","سبورة",(x,cx,cy,s)=>{rr(x,cx-s*.45,cy-s*.75,s*.9,s*.5,3,"#2f4a3a");
  x.strokeStyle="rgba(255,255,255,.6)";x.lineWidth=2;for(let i=0;i<3;i++){x.beginPath();x.moveTo(cx-s*.36,cy-s*.64+i*s*.1);x.lineTo(cx+s*.2,cy-s*.64+i*s*.1);x.stroke()}
  R(x,cx,cy-s*.24,s*.9,s*.04,"#8a7a5a")});

 def("sign","لافتة",(x,cx,cy,s)=>{R(x,cx,cy,s*.05,s*.9,"#5a5a62");rr(x,cx-s*.3,cy-s*.95,s*.6,s*.24,3,"#e0a33c");
  x.fillStyle="#2a2018";for(let i=0;i<3;i++)x.fillRect(cx-s*.22+i*s*.16,cy-s*.88,s*.1,s*.04)});

 def("watertank","خزان مياه",(x,cx,cy,s)=>{rr(x,cx-s*.2,cy-s*.5,s*.4,s*.4,4,"#c8d0d6");
  R(x,cx-s*.16,cy-s*.1,s*.04,s*.1,"#8a98a2");R(x,cx+s*.16,cy-s*.1,s*.04,s*.1,"#8a98a2")});

 def("dish","طبق دش",(x,cx,cy,s)=>{R(x,cx,cy,s*.04,s*.5,"#5a5a62");
  x.fillStyle="#c8d0d6";x.beginPath();x.ellipse(cx,cy-s*.55,s*.3,s*.16,-.4,0,TAU);x.fill();
  x.fillStyle="#8a98a2";x.beginPath();x.arc(cx,cy-s*.55,s*.04,0,TAU);x.fill()});

 def("minaret","مأذنة",(x,cx,cy,s)=>{R(x,cx,cy,s*.16,s*1.5,"#d8cfb8");R(x,cx,cy-s*1.5,s*.24,s*.12,"#c8bfa8");
  x.fillStyle="#3a6a5a";x.beginPath();x.moveTo(cx-s*.13,cy-s*1.62);x.lineTo(cx,cy-s*1.9);x.lineTo(cx+s*.13,cy-s*1.62);x.closePath();x.fill();
  x.fillStyle="rgba(255,225,150,.5)";x.fillRect(cx-s*.04,cy-s*1.3,s*.08,s*.1)});

 def("dome","قبة",(x,cx,cy,s)=>{R(x,cx,cy,s*.9,s*.4,"#d8cfb8");
  x.fillStyle="#3a6a5a";x.beginPath();x.arc(cx,cy-s*.4,s*.3,Math.PI,TAU);x.fill();
  x.fillStyle="#c8a45a";x.beginPath();x.arc(cx,cy-s*.7,s*.04,0,TAU);x.fill()});

 /* ================= شخصيات: عصا مرسومة (مش صور أشخاص) =================
    الحركة بتتولّد من زمن الكليب نفسه، فبتشتغل في المعاينة والتصدير بنفس الشكل. */
 const SKIN=["#f2d0b0","#e8b98a","#c98f5f","#a06a3f","#7a4a28","#5a3418"];
 const HAIR=["#1e1a18","#2f2620","#4a3524","#7a5a34","#a8843f","#8a8a90"];
 const CLOTH=["#4a6fa8","#3f7a5a","#8a5a3a","#6a4a7a","#b5a06a","#3a3f4a","#a84a4a"];
 const figure=(x,cx,cy,s,mode,t,P)=>{
  P=P||{};
  const skin=P.skin||SKIN[0],hair=P.hair||HAIR[0],cloth=P.cloth||CLOTH[0],hs=P.hs||"short";
  const h=s*1.8;x.lineCap="round";x.lineJoin="round";
  const cyc=t*2.2,sw=mode==="walk"?Math.sin(cyc):0,sw2=mode==="walk"?Math.sin(cyc+Math.PI):0;
  const bob=mode==="walk"?Math.abs(Math.cos(cyc))*h*.02:0;
  const hipY=cy-h*.42-bob,shY=cy-h*.78-bob,headY=cy-h*.9-bob,headR=h*.1;
  const legW=h*.075,armW=h*.06;
  const leg=(x1,y1,x2,y2)=>{x.strokeStyle=cloth;x.lineWidth=legW;x.beginPath();x.moveTo(x1,y1);x.lineTo(x2,y2);x.stroke();
   x.strokeStyle="#2a2a30";x.lineWidth=legW*.9;x.beginPath();x.moveTo(x2,y2);x.lineTo(x2+(x2<x1?-h*.03:h*.03),y2+h*.02);x.stroke()};
  if(mode==="sit"){leg(cx,hipY,cx+h*.16,hipY+h*.02);leg(cx,hipY,cx+h*.04,hipY+h*.02)}
  else{leg(cx,hipY,cx+sw*h*.16,cy);leg(cx,hipY,cx+sw2*h*.16,cy)}
  x.fillStyle=cloth;x.beginPath();
  x.moveTo(cx-h*.085,shY);x.lineTo(cx+h*.085,shY);x.lineTo(cx+h*.07,hipY+h*.02);x.lineTo(cx-h*.07,hipY+h*.02);x.closePath();x.fill();
  const armY=shY+h*.05;
  const arm=(x1,y1,x2,y2)=>{x.strokeStyle=cloth;x.lineWidth=armW;x.beginPath();x.moveTo(x1,y1);x.lineTo(x2,y2);x.stroke();
   x.strokeStyle=skin;x.lineWidth=armW*.85;x.beginPath();x.moveTo(x2,y2);x.lineTo(x2+(x2<x1?-h*.02:h*.02),y2+h*.03);x.stroke()};
  if(mode==="point"){arm(cx,armY,cx+h*.24,armY-h*.12);arm(cx,armY,cx-h*.06,armY+h*.17)}
  else if(mode==="wave"){arm(cx,armY,cx+h*.17,armY-h*.24+Math.sin(t*6)*h*.05);arm(cx,armY,cx-h*.1,armY+h*.15)}
  else if(mode==="sit"){arm(cx,armY,cx+h*.13,armY+h*.16);arm(cx,armY,cx-h*.1,armY+h*.16)}
  else {arm(cx,armY,cx+h*.11+sw*h*.05,armY+h*.21);arm(cx,armY,cx-h*.11+sw2*h*.05,armY+h*.21)}
  x.strokeStyle=skin;x.lineWidth=h*.05;x.beginPath();x.moveTo(cx,shY);x.lineTo(cx,headY+headR*.7);x.stroke();
  x.fillStyle=skin;x.beginPath();x.arc(cx,headY,headR,0,TAU);x.fill();
  x.fillStyle=hair;
  if(hs==="wrap"){x.beginPath();x.arc(cx,headY-headR*.12,headR*1.06,Math.PI*1.02,Math.PI*1.98);x.fill();x.fillRect(cx-headR*1.06,headY-headR*.12,headR*.3,headR*1.2);x.fillRect(cx+headR*.76,headY-headR*.12,headR*.3,headR*1.2)}
  else if(hs==="long"){x.beginPath();x.arc(cx,headY,headR*1.04,Math.PI,TAU);x.fill();x.fillRect(cx-headR*1.04,headY-headR*.1,headR*.36,headR*1.5);x.fillRect(cx+headR*.68,headY-headR*.1,headR*.36,headR*1.5)}
  else if(hs==="cap"){x.beginPath();x.arc(cx,headY-headR*.08,headR*1.02,Math.PI,TAU);x.fill();x.fillRect(cx-headR*1.02,headY-headR*.16,headR*2.04,headR*.2)}
  else {x.beginPath();x.arc(cx,headY-headR*.1,headR*1.02,Math.PI,TAU);x.fill()}
 };
 const FIG={walk:"ماشي",stand:"واقف",point:"بيشاور",wave:"بيحيّي",sit:"قاعد"};
 for(const k in FIG)def("stick_"+k,"شخصية "+FIG[k],(x,cx,cy,s,t,P)=>figure(x,cx,cy,s,k,t||0,P));
 try{window.SBLOOKS={SKIN,HAIR,CLOTH,STYLES:["short","long","wrap","cap"]}}catch(e){}
 /* قياس النص العربي بـ opentype.js (MIT) على خط Cairo الجوّه البرنامج — بيرجّع عرض الضربة بالظبط
    وحدود الحبر، فاللافتة بتتحشر على مقاسها من غير تخمين. الرسم نفسه بـ fillText عشان الشكل المتصل والـRTL. */
 try{
  window.SBTEXT={ready:false,
   width:(t,fs)=>{if(!window.SBD)return t.length*fs*.5;
    try{return SBD.width(t,fs,"CairoSB")}catch(e){return t.length*fs*.5}},
   box:(t,fs)=>{try{return SBD.bbox(t,fs,"CairoSB")}catch(e){return {w:t.length*fs*.5,h:fs*.7,y1:-fs*.7,y2:0}}},
   fit:(t,maxW,fs)=>{let f=fs,g=0;while(window.SBTEXT.width(t,f)>maxW&&g++<14)f*=.93;return f}};
  if(window.SBD&&SBD.otLoad)SBD.otLoad("assets/fonts/Cairo-Variable.ttf",f=>{if(f)window.SBTEXT.ready=true});
 }catch(e){}

 /* تسجيل كل عنصر في DRAW عشان كليب الكود يرسمه فعلاً في التايم لاين (المعاينة والتصدير) */
 let DRAWREG=false;
 const regDRAW=()=>{
  if(DRAWREG||!window.DRAW||!DRAW.register)return false;
  DRAWREG=true;
  try{
   for(const k in P){const pr=P[k];
    DRAW.register("sbp_"+k,pr.n,"مشهد",(ctx,w,h,lt,pp)=>{
     const s=(pp.sz==null?.24:pp.sz)*Math.min(w,h);
     const cx=(pp.x==null?.5:pp.x)*w, cy=(pp.y==null?.86:pp.y)*h;
     pr.fn(ctx,cx,cy,s,lt,pp);
    },{sz:.24,sp:1,x:.5,y:.86});
   }
  }catch(e){}
  return true;
 };
 regDRAW();
 if(!DRAWREG){try{window.addEventListener("load",regDRAW);setTimeout(regDRAW,0);setTimeout(regDRAW,800)}catch(e){}}

 /* طبقة تفاصيل مشتركة على كل لوكيشن: عمق وظل وإضاءة دافية متدرجة وحبيبات خفيفة */
 const detail=(c,w,h,t)=>{
  const v=c.createRadialGradient(w*.5,h*.45,Math.min(w,h)*.15,w*.5,h*.55,Math.max(w,h)*.78);
  v.addColorStop(0,"rgba(0,0,0,0)");v.addColorStop(1,"rgba(0,0,0,.34)");
  c.fillStyle=v;c.fillRect(0,0,w,h);
  const wm=c.createLinearGradient(0,0,0,h*.5);
  wm.addColorStop(0,"rgba(255,214,150,.10)");wm.addColorStop(1,"rgba(255,214,150,0)");
  c.fillStyle=wm;c.fillRect(0,0,w,h*.5);
  const gb=c.createLinearGradient(0,h*.62,0,h);
  gb.addColorStop(0,"rgba(0,0,0,0)");gb.addColorStop(1,"rgba(0,0,0,.28)");
  c.fillStyle=gb;c.fillRect(0,h*.62,w,h*.38);
  c.fillStyle="rgba(255,255,255,.03)";
  for(let i=0;i<90;i++){const x=rnd(i+31)*w,y=rnd(i+57)*h;c.fillRect(x,y,1.4,1.4)}
 };
 for(const k in BGS){const f=BGS[k][1];BGS[k][1]=(c,w,h,t,p)=>{f(c,w,h,t,p);try{detail(c,w,h,t)}catch(e){}}}
 /* كاميرا المشاهد اللي ليها عمق — بإحداثيات نسبية عشان تتحسب قبل أول رسم */
 const CAMS={street:{f:.92,cx:.5,cy:.52,EH:1.6}};
 return {BGS,PROPS:P,CAMS,cam:id=>(CAMS[id]||null),regDRAW};
})();
