/* ==========================================================================
   gm-board3d.js — «لوحة تحقيق» جاهزة بضغطة (Investigation board)
   --------------------------------------------------------------------------
   المستخدم شاف مشهد لوحة تحقيق (كروك بورد + بولارويدات على أعماق مختلفة +
   كاميرا 3D + ورق تعليق بخط اليد) وعايزه جوه البرنامج بضغطة، مش يتبني بالإيد.

   كل عنصر في اللوحة كليب عادي (type:"code") بيتحرك ويتكبّر ويتقص وياخد كيفريم
   زي أي طبقة تانية — مفيش مشهد مقفول. العمق (z3) والكاميرا من محرك CAM3 الموجود،
   فالتصدير بياخد نفس اللي في المعاينة بالظبط.

   العناصر: b3d_cork (اللوح) · b3d_photo (بولارويد) · b3d_note (ورقة تعليق)
            · b3d_string (خيط أحمر بين الدبابيس)
   ========================================================================== */
(function(){
 if(window.BOARD3D)return;
 const TAU=Math.PI*2;
 const FONT_HAND='"Aref Ruqaa", "Reem Kufi Ink", "Marhey", Cairo, sans-serif';
 const FONT_MONO='"Caveat", "Patrick Hand", Cairo, monospace';

 /* ---------- أدوات صغيرة ---------- */
 const cl=(v,a,b)=>v<a?a:(v>b?b:v);
 function prng(seed){let s=(seed|0)||7;return()=>{s=(s*1103515245+12345)&0x7fffffff;return s/0x7fffffff}}
 function rrect(g,x,y,w,h,r){r=Math.max(0,Math.min(r,Math.min(w,h)/2));
  g.beginPath();
  if(g.roundRect){g.roundRect(x,y,w,h,r);return}
  g.moveTo(x+r,y);g.lineTo(x+w-r,y);g.quadraticCurveTo(x+w,y,x+w,y+r);g.lineTo(x+w,y+h-r);
  g.quadraticCurveTo(x+w,y+h,x+w-r,y+h);g.lineTo(x+r,y+h);g.quadraticCurveTo(x,y+h,x,y+h-r);
  g.lineTo(x,y+r);g.quadraticCurveTo(x,y,x+r,y);g.closePath()}
 function mediaEl(name){
  try{const m=(S.media||[]).find(x=>x.name===name&&(x.kind==="image"||x.kind==="video"));
   if(!m)return null;const el=m.el;if(!el)return null;
   if(el.videoWidth||el.naturalWidth||(el.width&&el.height))return el}catch(e){}
  return null}
 /* نسبة الفيديو/الصورة: «تغطية» بتملا الإطار (بتقص الزيادة)، و«احتواء» بيسيب
    الإطار كامل من غير قص ولا تمديد — ده اللي بيتستخدم مع الفيديو. */
 function fitRect(el,x,y,w,h,mode){
  const iw=el.videoWidth||el.naturalWidth||el.width,ih=el.videoHeight||el.naturalHeight||el.height;
  if(!iw||!ih)return null;
  const k=(mode==="contain"?Math.min:Math.max)(w/iw,h/ih),dw=iw*k,dh=ih*k;
  return{x:x+(w-dw)/2,y:y+(h-dh)/2,w:dw,h:dh};
 }
 /* الفيديو جوه البولارويد لازم يمشي مع التايم لاين: في التشغيل بيلعب، وواقف بيتنقل
    للفريم الصح وبيطلب رسمة تانية بعد ما الـseek يخلص. الصوت مقفول افتراضيًا. */
 function vidSync(el,lt,P){
  try{
   const sp=Math.max(.1,+P.speed||1);
   el.muted=P.mute!==false;el.playbackRate=sp;
   const want=Math.max(0,(+P.in||0)+lt*sp);
   if(S.playing){if(el.paused)el.play().catch(()=>{})}
   else{
    if(!el.paused)el.pause();
    if(Math.abs(el.currentTime-want)>.05&&!el.seeking){
     el.currentTime=want;
     if(!el.__b3dVid){el.__b3dVid=1;el.addEventListener("seeked",()=>{try{window.reqFull?reqFull():req()}catch(e){}})}
    }
   }
  }catch(e){}
 }
 function coverRect(el,x,y,w,h){const iw=el.videoWidth||el.naturalWidth||el.width,ih=el.videoHeight||el.naturalHeight||el.height;
  if(!iw||!ih)return null;const k=Math.max(w/iw,h/ih),dw=iw*k,dh=ih*k;
  return{x:x+(w-dw)/2,y:y+(h-dh)/2,w:dw,h:dh}}
 function shade(hex,amt){
  const h=String(hex||"#6b4526").replace("#","");
  const n=parseInt(h.length===3?h.split("").map(c=>c+c).join(""):h,16);
  const r=(n>>16)&255,g=(n>>8)&255,b=n&255;
  const f=v=>cl(Math.round(amt>=0?v+(255-v)*amt:v*(1+amt)),0,255);
  return "rgb("+f(r)+","+f(g)+","+f(b)+")";
 }

 /* الخطوط لازم تكون محمّلة قبل قياس النص: القياس بخط بديل بيرجّع عرض غلط،
    والنص بعد كده بيتقص أو بيتضغط. بنحمّلها مرة واحدة وبنطلب رسمة تانية بعدها. */
 try{
  if(document.fonts&&document.fonts.load){
   /* بنحمّل الخط بأوزانه الحقيقية ٤٠٠/٧٠٠/٩٠٠ من ملف الخط نفسه: الوزن التقيل لازم
      ييجي من الخط، مش من تسمين المتصفح الصناعي. */
   const fams=["Cairo","\"Aref Ruqaa\"","\"Reem Kufi\"","Marhey"];
   [400,700,900].forEach(w=>fams.forEach(fam=>{
    try{document.fonts.load(w+" 40px "+fam).then(()=>{try{window.reqFull?reqFull():req()}catch(e){}}).catch(()=>{})}catch(e){}
   }));
   ["400 30px \"Caveat\"","700 30px \"Caveat\""].forEach(f=>{
    try{document.fonts.load(f).then(()=>{try{window.reqFull?reqFull():req()}catch(e){}}).catch(()=>{})}catch(e){}
   });
  }
 }catch(e){}

 /* ---------- ١) لوح الفلين ---------- */
 const CORKC=new Map();
 function corkCanvas(w,h,p){
  const key=[Math.round(w),Math.round(h),p.cork,p.wood,p.grain].join("|");
  const hit=CORKC.get(key);if(hit)return hit;
  const k=Math.min(1,900/Math.max(w,h));
  const cw=Math.max(2,Math.round(w*k)),ch=Math.max(2,Math.round(h*k));
  const cv=document.createElement("canvas");cv.width=cw;cv.height=ch;
  const g=cv.getContext("2d");
  const base=p.cork||"#b98a53";
  g.fillStyle=base;g.fillRect(0,0,cw,ch);
  /* حبيبات الفلين: بقع صغيرة بألوان قريبة من الأساس + بقع أغمق */
  const R=prng(17),N=Math.round((cw*ch)/900);
  for(let i=0;i<N;i++){
   const x=R()*cw,y=R()*ch,r=Math.max(.6,(R()*2.6+0.5)*cw/900);
   const t=R();
   g.fillStyle=t<.34?"rgba(90,58,26,"+(.10+R()*.22).toFixed(3)+")":
                t<.68?"rgba(214,178,124,"+(.10+R()*.22).toFixed(3)+")":
                       "rgba(150,106,58,"+(.08+R()*.18).toFixed(3)+")";
   g.beginPath();g.ellipse(x,y,r*(.7+R()*.9),r*(.6+R()*.8),R()*TAU,0,TAU);g.fill();
  }
  /* بقع كبيرة ناعمة تدّي إحساس بالسطح */
  for(let i=0;i<14;i++){
   const x=R()*cw,y=R()*ch,r=Math.min(cw,ch)*(.05+R()*.12);
   const gr=g.createRadialGradient(x,y,0,x,y,r);
   const dark=R()<.5;
   gr.addColorStop(0,dark?"rgba(70,44,20,.16)":"rgba(232,205,160,.14)");
   gr.addColorStop(1,"rgba(0,0,0,0)");
   g.fillStyle=gr;g.beginPath();g.arc(x,y,r,0,TAU);g.fill();
  }
  /* ثقوب دبابيس قديمة */
  for(let i=0;i<26;i++){const x=R()*cw,y=R()*ch,r=Math.max(.7,cw*.0016);
   g.fillStyle="rgba(60,36,14,.34)";g.beginPath();g.arc(x,y,r,0,TAU);g.fill()}
  /* فينييت */
  const vg=g.createRadialGradient(cw/2,ch/2,Math.min(cw,ch)*.2,cw/2,ch/2,Math.max(cw,ch)*.78);
  vg.addColorStop(0,"rgba(0,0,0,0)");vg.addColorStop(1,"rgba(40,22,6,.42)");
  g.fillStyle=vg;g.fillRect(0,0,cw,ch);
  /* إطار خشب بمفاصل مشطوفة */
  const t=Math.max(6,Math.min(cw,ch)*.038);
  const w1=p.wood||"#6b4526";
  const quad=(pts,fill)=>{g.beginPath();pts.forEach((q,i)=>i?g.lineTo(q[0],q[1]):g.moveTo(q[0],q[1]));g.closePath();g.fillStyle=fill;g.fill()};
  const grTop=g.createLinearGradient(0,0,0,t);grTop.addColorStop(0,shade(w1,.3));grTop.addColorStop(1,w1);
  const grBot=g.createLinearGradient(0,ch-t,0,ch);grBot.addColorStop(0,w1);grBot.addColorStop(1,shade(w1,-.34));
  const grL=g.createLinearGradient(0,0,t,0);grL.addColorStop(0,shade(w1,.3));grL.addColorStop(1,w1);
  const grR=g.createLinearGradient(cw-t,0,cw,0);grR.addColorStop(0,w1);grR.addColorStop(1,shade(w1,-.34));
  quad([[0,0],[cw-t,0],[t,t],[0,t]],grTop);
  quad([[cw-t,0],[cw,0],[cw,ch],[cw-t,ch]],grR);
  quad([[0,ch-t],[cw-t,ch-t],[cw,ch],[0,ch]],grBot);
  quad([[0,0],[t,t],[t,ch-t],[0,ch]],grL);
  /* عروق الخشب */
  g.save();g.globalAlpha=.18;g.strokeStyle=shade(w1,-.5);g.lineWidth=Math.max(1,t*.05);
  const RN=prng(91);
  for(let i=0;i<24;i++){const q=RN();
   if(i%2){const yy=q*t;g.beginPath();g.moveTo(0,yy);g.bezierCurveTo(cw*.3,yy+t*.2,cw*.65,yy-t*.15,cw,yy+t*.1);g.stroke()}
   else{const xx=q*t;g.beginPath();g.moveTo(xx,0);g.bezierCurveTo(xx+t*.2,ch*.3,xx-t*.15,ch*.65,xx+t*.1,ch);g.stroke()}}
  g.restore();
  /* خط داخلي غامق يفصل الخشب عن الفلين */
  g.strokeStyle="rgba(24,12,4,.55)";g.lineWidth=Math.max(1.5,t*.09);g.strokeRect(t,t,cw-t*2,ch-t*2);
  g.strokeStyle="rgba(255,225,180,.12)";g.lineWidth=Math.max(1,t*.05);g.strokeRect(t*.55,t*.55,cw-t*1.1,ch-t*1.1);
  const out={cv};
  CORKC.set(key,out);
  if(CORKC.size>8)CORKC.delete(CORKC.keys().next().value);
  return out;
 }
 /* اللوح نفسه: بيتكبر عن الكادر شوية عشان ميل الكاميرا ما يسيّبش فراغ على الحواف */
 /* اللوح بيترسم بمقاس الكادر، والكليب نفسه بياخد sc3 أكبر (1.5×) عشان ميل الكاميرا
    ما يسيّبش فراغ على الحواف — التكبير على مستوى الطبقة، مش على مستوى الرسم. */
 /* مكان الدبوس الحقيقي على الشاشة (إحداثيات نسبية للكادر) بعد الحجم والميل:
    الدبوس فوق نص الورقة، فلما الصورة تتكبّر أو تتلف، الدبوس بيتحرك معاها. */
 function pinPoint(c,w,h){
  const P=(c&&c.p)||{},sc=(+P.sc||1),sx=sc*(+P.stx||1),sy=sc*(+P.sty||1);
  const sm=(+P.bw||.2)*Math.min(w,h);
  const asp=c&&c.gen==="b3d_photo"?1.12:(+P.asp||.62);
  const dy=-(sm*asp*sy)/2, r=(+P.rot||0);
  const dx2=-dy*Math.sin(r), dy2=dy*Math.cos(r);
  return [(+P.x||.5)+dx2/w,(+P.y||.5)+dy2/h];
 }
 const byId=id=>{try{return (S.clips||[]).find(x=>x.id===id)||null}catch(e){return null}};
 /* الخيوط بتتحسب كل فريم من العناصر نفسها — مش من إحداثيات متجمّدة وقت البناء. */
 function liveStrings(P,w,h){
  const L=P&&P.strLinks;
  if(!Array.isArray(L)||!L.length)return null;
  const out=[];
  for(const k of L){
   if(!k)continue;
   const A=k.a!=null?(byId(k.a)||(k.a.p?k.a:null)):null;
   const B=k.b!=null?(byId(k.b)||(k.b.p?k.b:null)):null;
   if(!A||!B)continue;
   out.push([pinPoint(A,w,h),pinPoint(B,w,h)]);
  }
  return out.length?out:null;
 }
 function drawCork(x,w,h,t,P){
  const tex=corkCanvas(w,h,P);
  x.drawImage(tex.cv,0,0,w,h);
  /* الخيوط جزء من الخلفية: بترسم مع أول كليب، فتبقى تحت الورق والصور في 3D وفي
     الوضع المسطح من غير أي اعتماد على ترتيب رسم الطبقات. */
  const live=liveStrings(P,w,h);
  const groups=live||P.strings;
  if(Array.isArray(groups)&&groups.length)paintStrings(x,w,h,groups,P.strSag,P.strCol,P.strLw);
 }

 /* ---------- ٢) البولارويد ---------- */
 /* صورة بديلة (لما المستخدم لسه ما حطّش صورة): لقطة ليلية بسيطة بالكود —
    مش صورة جاهزة ولا أصل خارجي، بس شكل «لقطة مراقبة» يفهم إنها مكان صورة. */
 function stillPhoto(g,x,y,w,h,seed,tint){
  const R=prng(seed||5);
  const T=tint||"night";
  const sky=T==="bw"?["#4a4a4a","#9a9a9a"]:T==="warm"?["#4a3a2a","#c8a878"]:["#232b33","#5d6a6a"];
  const gr=g.createLinearGradient(0,y,0,y+h);
  gr.addColorStop(0,sky[0]);gr.addColorStop(1,sky[1]);
  g.fillStyle=gr;g.fillRect(x,y,w,h);
  /* خط الأفق والأرض */
  const hz=y+h*(.56+R()*.1);
  g.fillStyle=T==="warm"?"#2a2118":"#191d1b";g.fillRect(x,hz,w,y+h-hz);
  /* بنايات بعيدة */
  g.fillStyle="rgba(10,14,16,.55)";
  let bx=x;
  while(bx<x+w){
   const bw=w*(.06+R()*.14),bh=h*(.05+R()*.16);
   g.fillRect(bx,hz-bh,bw,bh);
   bx+=bw+w*.012;
  }
  /* شخص واقف (سيلويت) */
  const fx=x+w*(.22+R()*.52),fh=h*(.38+R()*.16);
  g.fillStyle="rgba(6,8,9,.9)";
  g.beginPath();g.ellipse(fx,hz-fh*.86,w*.032,h*.042,0,0,TAU);g.fill();
  g.beginPath();
  g.moveTo(fx-w*.05,hz);g.lineTo(fx-w*.042,hz-fh*.62);g.quadraticCurveTo(fx,hz-fh*.8,fx+w*.042,hz-fh*.62);
  g.lineTo(fx+w*.05,hz);g.closePath();g.fill();
  /* عمود نور */
  const lx=x+w*.78;
  g.strokeStyle="rgba(20,22,20,.85)";g.lineWidth=Math.max(1,w*.012);
  g.beginPath();g.moveTo(lx,hz);g.lineTo(lx,hz-h*.34);g.stroke();
  const lg=g.createRadialGradient(lx,hz-h*.34,0,lx,hz-h*.34,w*.22);
  lg.addColorStop(0,"rgba(255,232,180,.5)");lg.addColorStop(1,"rgba(255,232,180,0)");
  g.fillStyle=lg;g.beginPath();g.arc(lx,hz-h*.34,w*.22,0,TAU);g.fill();
  /* حبيبات + فينييت */
  for(let i=0;i<Math.round(w*h/260);i++){
   const px=x+R()*w,py=y+R()*h;
   g.fillStyle=R()<.5?"rgba(255,255,255,.05)":"rgba(0,0,0,.07)";
   g.fillRect(px,py,Math.max(1,w*.003),Math.max(1,w*.003));
  }
  const vg=g.createRadialGradient(x+w/2,y+h/2,Math.min(w,h)*.25,x+w/2,y+h/2,Math.max(w,h)*.72);
  vg.addColorStop(0,"rgba(0,0,0,0)");vg.addColorStop(1,"rgba(0,0,0,.45)");
  g.fillStyle=vg;g.fillRect(x,y,w,h);
 }
 /* سطر واحد بخط اليد بيتصغّر لحد ما يدخل في العرض */
 function handLine(g,txt,cx,y,maxW,size,col,weight){
  const t=String(txt||"");if(!t)return;
  let fs=size;
  for(let i=0;i<12;i++){g.font=(weight||"700")+" "+fs+"px "+FONT_HAND;if(g.measureText(t).width<=maxW||fs<size*.45)break;fs*=.92}
  g.fillStyle=col||"#232323";g.textAlign="center";g.textBaseline="middle";
  /* من غير maxWidth: المتصفح بيضغط النص أفقيًا لو أطول من العرض، والضغط ده بيبوّظ
     شكل الحروف العربية. المقاس بيتظبط في اللوب فوق، وده اللي بيمنع الخروج. */
  g.fillText(t,cx,y);
 }
 /* دبوس ضغط أحمر */
 function pushPin(g,cx,cy,r){
  g.save();
  g.fillStyle="rgba(0,0,0,.35)";g.beginPath();g.ellipse(cx+r*.2,cy+r*.5,r*.95,r*.55,0,0,TAU);g.fill();
  const gr=g.createRadialGradient(cx-r*.35,cy-r*.35,r*.1,cx,cy,r);
  gr.addColorStop(0,"#ff8f7a");gr.addColorStop(.55,"#d8402f");gr.addColorStop(1,"#7c1a10");
  g.fillStyle=gr;g.beginPath();g.arc(cx,cy,r,0,TAU);g.fill();
  g.fillStyle="rgba(255,255,255,.55)";g.beginPath();g.arc(cx-r*.32,cy-r*.34,r*.26,0,TAU);g.fill();
  g.restore();
 }
 function tapeStrip(g,cx,cy,w2,h2,ang){
  g.save();g.translate(cx,cy);g.rotate(ang);
  g.fillStyle="rgba(232,220,188,.82)";g.fillRect(-w2/2,-h2/2,w2,h2);
  g.strokeStyle="rgba(190,172,132,.5)";g.lineWidth=Math.max(1,h2*.08);
  g.beginPath();g.moveTo(-w2/2,-h2*.22);g.lineTo(w2/2,-h2*.22);g.moveTo(-w2/2,h2*.22);g.lineTo(w2/2,h2*.22);g.stroke();
  g.restore();
 }
 function drawPhoto(x,w,h,t,P,c){
  const s=Math.max(24,(+P.bw||.26)*Math.min(w,h));
  const side=s*.055, bot=s*.17;
  const pw=s;
  const el=mediaEl(P.img);
  /* نافذة الصورة: لو الوسيط مش مربع (فيديو 16:9 مثلًا) بنخلي النافذة بنسبة الوسيط،
     فالفيديو بيملا النافذة بدل ما يتحشر في مربع ويسيب حواف كبيرة. «تغطية» بتفضل مربعة. */
  const ar0=el?((el.videoWidth||el.naturalWidth||el.width)||0)/((el.videoHeight||el.naturalHeight||el.height)||1):1;
  const fitMode=P.fit||(el&&el.tagName==="VIDEO"?"contain":"cover");
  let ih=pw-side*2;
  if(el&&fitMode==="contain"&&ar0>0)ih=Math.max(ih*.55,Math.min(ih*1.45,ih/ar0));
  const ph=side+ih+bot;
  /* موضع الكليب: كليبات «code» بتترسم في مساحة الكادر، فمركزها = p.x/p.y */
  const cx=(P.x==null?.5:+P.x)*w, cy=(P.y==null?.5:+P.y)*h;
  const left=cx-pw/2, top=cy-ph/2;
  x.save();
  /* ظل الورقة */
  x.shadowColor="rgba(0,0,0,.45)";x.shadowBlur=s*.09;x.shadowOffsetY=s*.035;
  x.fillStyle=P.paper||"#faf8f2";rrect(x,left,top,pw,ph,s*.012);x.fill();
  x.shadowColor="transparent";
  /* ورقة قديمة شوية: تدرّج خفيف وحبيبات */
  const pg=x.createLinearGradient(left,top,left+pw,top+ph);
  pg.addColorStop(0,"rgba(255,255,255,.55)");pg.addColorStop(.6,"rgba(246,238,222,.25)");pg.addColorStop(1,"rgba(214,198,168,.28)");
  x.fillStyle=pg;rrect(x,left,top,pw,ph,s*.012);x.fill();
  /* الصورة */
  const ix=left+side, iy=top+side, iw=pw-side*2;
  x.save();rrect(x,ix,iy,iw,ih,s*.004);x.clip();
  if(el){
   const isVid=el.tagName==="VIDEO";
   if(isVid)vidSync(el,t,P);
   const mode=fitMode;
   if(mode==="contain"){x.fillStyle=P.matte||"#0d1013";x.fillRect(ix,iy,iw,ih)}
   const r=fitRect(el,ix,iy,iw,ih,mode);
   if(r){try{x.drawImage(el,r.x,r.y,r.w,r.h)}catch(e){}}
  }
  else stillPhoto(x,ix,iy,iw,ih,(P.seed||3),P.tint);
  /* ختم وقت في الركن زي لقطات الكاميرات */
  if(P.stamp!==0){
   x.font="700 "+(iw*.055)+"px "+FONT_MONO;x.fillStyle="rgba(255,255,255,.72)";x.textAlign="right";x.textBaseline="bottom";
   x.fillText(String(P.stamp||"23:41"),ix+iw-iw*.04,iy+ih-ih*.03);
  }
  /* ظل داخلي حوالين الصورة */
  const ig=x.createLinearGradient(ix,iy,ix,iy+ih);
  ig.addColorStop(0,"rgba(0,0,0,.18)");ig.addColorStop(.12,"rgba(0,0,0,0)");ig.addColorStop(.88,"rgba(0,0,0,0)");ig.addColorStop(1,"rgba(0,0,0,.12)");
  x.fillStyle=ig;x.fillRect(ix,iy,iw,ih);
  x.restore();
  /* كابشن بخط اليد في الشريط الأبيض */
  if(P.cap){
   handLine(x,P.cap,cx,iy+ih+(bot+side)/2,pw-side*1.6,s*.062,P.ink||"#2a2a2a",String(P.fw||700));
  }
  /* دبوس أو شريط لاصق */
  const pk=P.pin||"pin";
  if(pk==="pin")pushPin(x,cx,top+s*.012,s*.028);
  else if(pk==="tape")tapeStrip(x,cx,top+s*.005,pw*.42,s*.075,(P.tapeRot||-.06));
  x.restore();
 }

 /* ---------- ٣) ورقة تعليق بخط اليد ---------- */
 function wrapText(g,txt,maxW){
  const words=String(txt||"").replace(/\s+/g," ").trim().split(" ").filter(Boolean);
  const out=[];let cur="";
  for(const wd of words){const tt=cur?cur+" "+wd:wd;
   if(g.measureText(tt).width<=maxW||!cur)cur=tt;else{out.push(cur);cur=wd}}
  if(cur)out.push(cur);
  return out;
 }
 function drawNote(x,w,h,t,P,c){
  const s=Math.max(40,(+P.bw||.34)*Math.min(w,h));
  const bw=s;
  let bh=s*Math.max(.4,+P.asp||.62);
  const padX=bw*.11, maxW=bw-padX*2;
  /* القياس بعد اللف: بنلف النص على عرض الورقة الأول، وبعدها ارتفاع الورقة بيزيد
     بعدد السطور الحقيقي بدل ما آخر سطر يطلع من الحد الممزق. لو الورقة كبرت أكتر
     من 1.55× المطلوب، الخط بيصغر لحد ما النص يدخل. */
  let fs=Math.max(10,s*.105), lines=[], lh=fs*1.32;
  for(let i=0;i<16;i++){
   x.font=(P.fw||700)+" "+fs+"px "+FONT_HAND;
   lines=wrapText(x,P.txt||"",maxW);lh=fs*1.32;
   const need=lines.length*lh+bh*.24;
   if(need<=bh)break;
   if(need<=s*Math.max(.4,+P.asp||.62)*1.55){bh=need;break}
   fs*=.92;
  }
  const padY=bh*.12, maxH=bh-padY*2;
  const cx=(P.x==null?.5:+P.x)*w, cy=(P.y==null?.5:+P.y)*h, x0=cx-bw/2, y0=cy-bh/2;
  const R=prng((P.seed||7));
  const paper=P.paper||"#f2e7cf";
  /* ورقة ممزقة الحواف */
  x.save();
  x.shadowColor="rgba(0,0,0,.45)";x.shadowBlur=s*.07;x.shadowOffsetY=s*.025;
  x.beginPath();
  const jit=s*.012, step=Math.max(10,s*.09);
  x.moveTo(x0,y0);
  for(let px=x0;px<x0+bw;px+=step)x.lineTo(Math.min(x0+bw,px+step),y0+(R()-.5)*jit*2);
  for(let py=y0;py<y0+bh;py+=step)x.lineTo(x0+bw+(R()-.5)*jit*2,Math.min(y0+bh,py+step));
  for(let px=x0+bw;px>x0;px-=step)x.lineTo(Math.max(x0,px-step),y0+bh+(R()-.5)*jit*2);
  for(let py=y0+bh;py>y0;py-=step)x.lineTo(x0+(R()-.5)*jit*2,Math.max(y0,py-step));
  x.closePath();x.fillStyle=paper;x.fill();
  x.shadowColor="transparent";
  /* تعتيق خفيف وحبيبات ورق */
  const og=x.createLinearGradient(x0,y0,x0+bw,y0+bh);
  og.addColorStop(0,"rgba(255,255,255,.35)");og.addColorStop(.55,"rgba(255,255,255,0)");og.addColorStop(1,"rgba(140,116,74,.20)");
  x.fillStyle=og;x.fill();
  x.save();x.globalAlpha=.07;x.fillStyle="#5b4a2a";
  for(let i=0;i<Math.round(bw*bh/420);i++)x.fillRect(x0+R()*bw,y0+R()*bh,Math.max(1,s*.004),Math.max(1,s*.004));
  x.restore();
  x.save();
  x.direction="rtl";x.textAlign="right";x.textBaseline="top";
  x.font=(P.fw||700)+" "+fs+"px "+FONT_HAND;x.fillStyle=P.ink||"#1d2a4a";
  const blockH=lines.length*lh;
  let ty=y0+padY+Math.max(0,(maxH-blockH)/2);
  const tx=x0+bw-padX;
  lines.forEach(l=>{x.fillText(l,tx,ty);ty+=lh});
  /* خط تحت الكلمة المهمة أو دايرة حواليها */
  const mk=P.mark||"underline";
  if(mk!=="none"&&lines.length){
   x.strokeStyle=P.markCol||"#c0392b";x.lineWidth=Math.max(1.6,s*.008);x.lineCap="round";
   const firstY=y0+padY+Math.max(0,(maxH-blockH)/2);
   /* الدايرة بتتحسب على عرض النص الحقيقي (أوسع سطر) وارتفاع الكتلة كلها،
      مش على سطر واحد — سطرين في ورقة واحدة كان القلم بيعدّي في نص النص. */
   const fw=Math.min(maxW,x.measureText(lines[0]).width);
   if(mk==="circle"){
    const widest=Math.max.apply(null,lines.map(l=>Math.min(maxW,x.measureText(l).width)));
    if(lines.length===1){
     const ccx=tx-widest/2, ccy=firstY+lh*.52, rx=widest*.56, ry=Math.max(lh*.8,fs*.85);
     x.beginPath();
     x.ellipse(ccx,ccy,rx,ry,0,0,TAU);
     x.stroke();
     x.globalAlpha=.5;x.beginPath();x.ellipse(ccx,ccy,rx*.95,ry*.94,.02,0.2,TAU-.3);x.stroke();x.globalAlpha=1;
    }else{
     /* أكتر من سطر: نفس قلم الحلقة بس ببيضاوي أعرض شوية وبميل بسيط، فبيلف الكتلة
        كلها والسطر القصير مايفضلش بره عند الطرف. */
     const ccx=tx-widest/2, ccy=firstY+blockH/2;
     const rx=widest*.64, ry=Math.max(blockH*.5+fs*.52,fs);
     x.beginPath();x.ellipse(ccx,ccy,rx,ry,0,0,TAU);x.stroke();
     x.globalAlpha=.5;x.beginPath();x.ellipse(ccx,ccy,rx*.96,ry*.92,.03,.18,TAU-.28);x.stroke();x.globalAlpha=1;
    }
   }else{
    x.beginPath();x.moveTo(tx,firstY+lh*.95);
    x.quadraticCurveTo(tx-fw*.5,firstY+lh*.88,tx-fw,firstY+lh*1.02);
    x.stroke();
   }
  }
  x.restore();
  if((P.pin||"pin")==="pin")pushPin(x,cx,y0+s*.004,s*.022);
  x.restore();
 }

 /* ---------- ٤) خيط أحمر بين الدبابيس ---------- */
 /* رسم الخيوط نفسها — بتتنادى من كليب الخيوط القديم ومن كليب الفلين (اللي بقى
    بيرسمها جوه نفسه عشان تبقى تحت الورق والصور من غير أي اعتماد على ترتيب الرسم). */
 function paintStrings(x,w,h,groups,sag,col,lw){
  if(!groups||!groups.length)return;
  sag=+sag||0;
  x.save();
  x.strokeStyle=col||"#b3352f";x.lineWidth=Math.max(1.5,(+lw||1.4)*Math.min(w,h)/1080);
  x.lineCap="round";x.shadowColor="rgba(0,0,0,.45)";x.shadowBlur=Math.min(w,h)*.006;x.shadowOffsetY=Math.min(w,h)*.003;
  for(const pts of groups){
   if(!pts||pts.length<2)continue;
   for(let i=0;i<pts.length-1;i++){
    const a=pts[i],b=pts[i+1];
    const ax=a[0]*w,ay=a[1]*h,bx=b[0]*w,by=b[1]*h;
    const mx=(ax+bx)/2, my=(ay+by)/2+sag*Math.hypot(bx-ax,by-ay);
    x.beginPath();x.moveTo(ax,ay);x.quadraticCurveTo(mx,my,bx,by);x.stroke();
   }
  }
  x.restore();
 }
 function drawString(x,w,h,t,P){
  /* خيوط كتير في كليب واحد: P.lines = [[[u,v],[u,v]], ...]، أو خط واحد في P.pts */
  const groups=(Array.isArray(P.lines)&&P.lines.length)?P.lines:(Array.isArray(P.pts)?[P.pts]:[]);
  paintStrings(x,w,h,groups,P.sag,P.col,P.lw);
 }

 /* ---------- تسجيل العناصر في محرك الرسم ---------- */
 const DEFS={
  b3d_cork:{over:1.35,cork:"#b98a53",wood:"#6b4526"},
  b3d_photo:{bw:.26,pin:"pin",tint:"night",stamp:"23:41",seed:3},
  b3d_note:{bw:.34,asp:.62,txt:"اكتب هنا",mark:"underline",seed:7},
  b3d_string:{pts:[[.2,.3],[.8,.6]],sag:.04,lw:1.4}
 };
 const REG=[
  ["b3d_cork","لوح فلين","لوحة تحقيق",drawCork],
  ["b3d_photo","بولارويد","لوحة تحقيق",drawPhoto],
  ["b3d_note","ورقة تعليق","لوحة تحقيق",drawNote],
  ["b3d_string","خيط أحمر","لوحة تحقيق",drawString]
 ];
 try{
  if(window.DRAW&&DRAW.register){
   if(DRAW.cats)DRAW.cats.board="لوحة تحقيق";
   REG.forEach(([id,n,cat,fn])=>{try{DRAW.register(id,n,"board",fn,DEFS[id])}catch(e){}});
  }
 }catch(e){}

 /* ---------- التخطيط: مقاسات المستخدم التلاتة ---------- */
 /* كل الأرقام نسب من الكادر (x,y مركز العنصر)، bw نسبة من الضلع الأقصر،
    z بالعمق (سالب = ورا، موجب = قدام). الميل بالدرجات. */
 const LAYOUT={
  tall:{
   photos:[[.275,.335,.245,-6.5,-430],[.745,.305,.205,5.5,-300],[.50,.475,.275,-2,-40],[.235,.655,.225,7.5,90],[.745,.655,.205,-5,-180]],
   notes:[[.46,.175,.32,2,-560],[.30,.815,.31,-4.5,150],[.71,.825,.28,5,-220]],
   strings:[[[.50,.098],[.50,.452]],[[.245,.615],[.50,.452]]],
   hero:2
  },
  square:{
   photos:[[.245,.335,.205,-6.5,-430],[.745,.315,.185,5.5,-300],[.495,.535,.225,-2,-40],[.225,.735,.18,7.5,90],[.775,.725,.17,-5,-180]],
   notes:[[.50,.185,.30,2,-560],[.285,.865,.245,-4.5,150],[.755,.875,.225,5,-220]],
   strings:[[[.50,.185],[.495,.535]],[[.225,.735],[.495,.535]]],
   hero:2
  },
  wide:{
   photos:[[.185,.325,.225,-6.5,-430],[.375,.245,.19,5.5,-300],[.545,.44,.235,-2,-40],[.755,.275,.18,7.5,90],[.855,.60,.175,-5,-180]],
   notes:[[.145,.72,.25,-4.5,150],[.44,.80,.23,5,-220],[.66,.73,.215,-3,-560]],
   strings:[[[.145,.72],[.545,.44]],[[.855,.60],[.545,.44]]],
   hero:2
  }
 };
 function aspectKind(w,h){const a=(w||1)/(h||1);if(a<.85)return"tall";if(a<1.25)return"square";return"wide"}
 function layoutFor(w,h){return LAYOUT[aspectKind(w,h)]}

 const CAPS=["الشاهد الثاني","مكان الحادث","سيارة المشتبه","قبل الحادث بساعة","تسجيل الكاميرا","رقم غير معروف","الشارع الجانبي","لقطة من بعيد"];
 const NOTES=["ملف القضية ٤٢","الخيوط كلها بتوصل لنفس المكان","ناقص شاهد واحد","الأرقام مش متطابقة","اسأل عن العربية السودا","التوقيت مش منطقي"];

 /* ---------- بناء اللوحة ---------- */
 let tag=null;
 function boardTrack(name){
  const nm="لوحة · "+name;
  let tr=(S.tracks||[]).find(x=>x.n===nm);
  if(!tr){tr={id:S.tid++,k:"media",n:nm};S.tracks.unshift(tr)}
  return tr;
 }
 function mk(gen,p,start,dur,trName,asp){
  const tr=boardTrack(trName);
  const c=addClip({type:"code",gen,track:tr.id,start:start,dur:dur,p:Object.assign({d3:true},p)},false);
  c._b3d=tag;if(asp)c.asp=asp;
  return c;
 }
 function clearBoard(){
  if(!tag)return 0;
  const n=(S.clips||[]).filter(c=>c._b3d===tag).length;
  S.clips=(S.clips||[]).filter(c=>c._b3d!==tag);
  return n;
 }
 function camKeys(kind,hero,dur,dofV){
  const cfgDof=(dofV==null?.32:+dofV);
  const hx=((hero.p.x!=null?hero.p.x:.5)-.5)*(S.w||1080), hy=-(((hero.p.y!=null?hero.p.y:.5)-.5))*(S.h||1920), hz=+hero.p.z3||0;
  const base={on:true,roll:0,fov:40,dof:+cfgDof,dofAF:1,dofF:hz,proj:1,focal:50,fnum:5.6,tz:hz,tx:hx*.22,ty:hy*.22};
  /* الكيفريم لازم يبقى معاه وقته (t): من غيره at() ما بتلاقيش أي مقطع زمني
     وبترجّع آخر مفتاح، فالكاميرا كانت بتقف على وضع النهاية من أول فريم —
     يعني كل بريسيتات الحركة (زحف/مسح/مدار) كانت ثابتة فعليًا. */
  const K=(t,o)=>Object.assign({},base,o,{t:+t||0});
  if(kind==="still")return{start:K(0,{az:0,el:3,d:1.02}),end:K(dur,{az:0,el:3,d:1.02}),k:[K(0,{az:0,el:3,d:1.02}),K(dur,{az:0,el:3,d:1.02})]};
  if(kind==="pan")return{start:K(0,{az:-9,el:2,d:1.04}),end:K(dur,{az:9,el:4,d:1.04}),
   k:[K(0,{az:-9,el:2,d:1.04}),K(dur,{az:9,el:4,d:1.04})]};
  if(kind==="orbit")return{start:K(0,{az:-14,el:4,d:1.10}),end:K(dur,{az:12,el:7,d:.94}),
   k:[K(0,{az:-14,el:4,d:1.10}),K(dur,{az:12,el:7,d:.94})]};
  /* «الحقائق»: الكاميرا بتمشي من فوق لتحت — الهدف ينزل مع الوقت (ty بيقل)،
     والعناصر نفسها بتطلع لفوق (كيفريمات y بتتحط في build). المحصلة: دفّة بتطلع
     والكادر بينزل، وده ستايل سلسلة الحقائق عند المستخدم. */
  if(kind==="facts"){
   const V=Math.round(Math.min(S.w||1080,S.h||1920)*.075);
   const kf=(u)=>K(u,{az:-4+u*3,el:3+u*1.5,d:1.10-u*.10,ty:base.ty+V*(1-2*u)});
   return{start:kf(0),end:kf(1),k:[K(0,Object.assign({},kf(0),{})),K(dur,Object.assign({},kf(1),{}))]};
  }
  /* زحف (الافتراضي): دخول بطيء جدًا + انجراف خفيف — إحساس كاميرا حقيقية مش جرافيك */
  return{start:K(0,{az:-5,el:2.5,d:1.12}),end:K(dur,{az:4,el:5.5,d:.93}),
   k:[K(0,{az:-5,el:2.5,d:1.12}),K(dur,{az:4,el:5.5,d:.93})]};
 }
 function build(o){
  o=o||{};
  const w=+o.w||S.w||1080, h=+o.h||S.h||1920;
  const dur=Math.max(3,+o.dur||8);
  const nP=cl(Math.round(+o.photos||5),3,6), nN=cl(Math.round(o.notes==null?3:+o.notes),0,4);
  const L=layoutFor(w,h);
  /* البناء لازم يكون ثابت: نفس المشروع بنفس القالب لازم يطلع نفس الفريم بالحرف.
     Math.random كان بيخلّي أعماق الورق والميل يتغيروا كل بناء، فالفريم بيتصوّر
     بشكلين مختلفين (ساعة الورقة حادة وساعة مايعة). بذر ثابت = نتيجة متطابقة. */
  const R=prng(20260101);
  try{snap()}catch(e){}
  clearBoard();
  tag="b3d"+Date.now().toString(36);
  const oldDur=S.dur;S.w=w;S.h=h;S.dur=Math.max(oldDur||0,dur);
  try{if(typeof sizeCanvas==="function")sizeCanvas()}catch(e){}
  /* ١) اللوح في الخلف */
  const corkC=mk("b3d_cork",{x:.5,y:.5,bw:1,sc3:1.5,cork:o.cork||"#b98a53",wood:o.wood||"#6b4526",z3:-700},0,dur+1,"خلفية",0);
  /* ٢) البولارويدات: ميل عشوائي طبيعي، أعماق مختلفة، ظهور متدرّج */
  const photos=[];
  for(let i=0;i<nP;i++){
   const base=L.photos[i%L.photos.length];
   const jx=(R()-.5)*.045, jy=(R()-.5)*.05;
   const rot=base[3]+(R()-.5)*4.5;
   const bw=base[2]*(1+(R()-.5)*.08);
   const p={x:cl(base[0]+jx,.12,.88),y:cl(base[1]+jy,.08,.92),bw:bw,rot:rot*Math.PI/180,
    z3:Math.round(base[4]+(R()-.5)*40),pin:i%3===2?"tape":"pin",tapeRot:(R()-.5)*.5,
    cap:CAPS[i%CAPS.length],seed:3+i*7,tint:i%4===3?"bw":"night",
    stamp:["23:41","22:07","01:12","19:58","03:26","21:33"][i%6]};
   const c=mk("b3d_photo",p,Math.min(1.1,i*.22),dur,"صورة "+(i+1),1.12);
   photos.push(c);
  }
  const hero=photos[cl(L.hero,0,photos.length-1)];
  if(hero){hero.p.focus=1}
  /* ٣) أوراق التعليق بخط اليد، توقيت ظهور متدرّج بعد الصور */
  const notes=[];
  for(let i=0;i<nN;i++){
   const base=L.notes[i%L.notes.length];
   const p={x:cl(base[0]+(R()-.5)*.03,.1,.9),y:cl(base[1]+(R()-.5)*.04,.08,.94),
    bw:base[2]*(1+(R()-.5)*.06),asp:.62,rot:(base[3]+(R()-.5)*4)*Math.PI/180,
    z3:Math.round(base[4]+(R()-.5)*40),txt:NOTES[i%NOTES.length],
    mark:i===0?"circle":(i%2?"underline":"none"),markCol:"#c0392b",ink:i%2?"#1d2a4a":"#2b2b2b",seed:11+i*5};
   const c=mk("b3d_note",p,Math.min(2.6,1.5+i*.55),dur,"ورقة "+(i+1),null);
   notes.push(c);
  }
  /* ٤) الخيوط: كل بولارويد طرفي بيتوصل بالبولارويد المركزي، وكل ورقة بتتوصل
     بأقرب بولارويد ليها — كليب واحد بيرسمهم كلهم (طبقة واحدة مش سبعة). */
  if(o.strings!==false&&photos.length){
   const pinOf=c=>pinPoint(c,w,h);
   const lines=[],links=[];
   const hp=hero?pinOf(hero):null;
   photos.forEach(c=>{if(c!==hero&&hp){lines.push([hp,pinOf(c)]);links.push({a:hero.id,b:c.id})}});
   notes.forEach(n=>{
    const np=pinOf(n);
    let best=null,bd=1e9,bi=null;
    photos.forEach(c=>{const p2=pinOf(c);const d=Math.hypot(p2[0]-np[0],p2[1]-np[1]);if(d<bd){bd=d;best=p2;bi=c.id}});
    if(best){lines.push([np,best]);links.push({a:n.id,b:bi})}
   });
   if(lines.length&&corkC){
    /* الخيوط بتروح لكليب الفلين نفسه بدل كليب مستقل: ترتيبها مضمون تحت كل حاجة.
       وأهم من كده: بنحفظ مين مربوط بمين (strLinks) مش بس إحداثيات وقت البناء —
       كده الخيط بيفضل على الدبوس لو المستخدم سحب الصورة أو كبّرها أو لفّها بعدين.
       strings بتفضل محفوظة كنسخة احتياطية للمشاريع القديمة اللي اتسجلت قبل كده. */
    corkC.p.strings=lines;corkC.p.strLinks=links;corkC.p.strSag=.03;corkC.p.strCol="#b3352f";corkC.p.strLw=1.6;
   }
  }
  /* ٤ب) حركة «الحقائق»: الدفّة بتطلع لفوق — كل بولارويد وورقة تاخد كيفريم y
     بينزل بمقدار بيتدرّج (الأبعد يتحرك أقل = بارالاكس)، بسرعة ثابتة (lin) عشان
     الإحساس يكون انجراف مستمر مش حركة بتبدأ وتقف. */
  if(String(o.cam||"")==="facts"){
   const D=Math.max(1,dur);
   photos.concat(notes).forEach((c,i)=>{
    const P=c.p||{},y0=+P.y||.5;
    const far=Math.abs(+P.z3||0)>300;
    /* الورقة اللي فوق (ورقة العنوان) بتتحرك أقل عشان ما تطلعش من الكادر مع نزول
       الكاميرا — وإلا العنوان بيختفي في آخر اللقطة. */
    const top=(+P.y||.5)<.3;
    const amt=(top?.028:(far?.032:.055))+((i%3)*.008)+(c===hero?.01:0);
    c.kf=Object.assign({},c.kf||{},{y:[[0,y0,"lin"],[D,Math.max(.02,y0-amt),"lin"]]});
   });
  }
  /* ٥) الكاميرا 3D + التركيز التلقائي على الكليب البطل */
  const cam=camKeys(o.cam||"creep",hero||{p:{x:.5,y:.5,z3:0}},dur,o.dof);
  S.camMode="project";
  S.cam3=Object.assign(CAM3.def(),cam.start,{on:true});
  S.camK3=cam.k.map(k=>({t:k.t,v:Object.assign({},k),e:"ease"}));
  S.camK3.forEach(k=>{delete k.v.t});
  try{S.cam3=Object.assign(CAM3.def(),cam.start,{on:true})}catch(e){}
  S.t=0;S.sel=hero?hero.id:null;
  try{buildTL()}catch(e){}try{insp()}catch(e){}try{req()}catch(e){}
  try{toast("لوحة التحقيق جاهزة: "+photos.length+" بولارويد + "+notes.length+" ورقة — كل عنصر كليب عادي تقدر تعدّله")}catch(e){}
  return {tag,photos,notes,hero};
 }

 /* ---------- إضافة عناصر بعد البناء (كل عنصر كليب عادي) ---------- */
 function freeSpot(){
  /* بذر ثابت مشتق من عدد الكليبات: نفس المشروع بنفس الترتيب = نفس النتيجة */
  const R=prng(9100+(S.clips||[]).length*37);
  for(let i=0;i<40;i++){
   const x=.2+R()*.6,y=.18+R()*.64;
   const near=(S.clips||[]).some(c=>c._b3d&&Math.abs((c.p.x||.5)-x)<.16&&Math.abs((c.p.y||.5)-y)<.16);
   if(!near)return{x,y};
  }
  return{x:.5,y:.5};
 }
 function addPhoto(o){
  o=o||{};
  const spot=o.at||freeSpot();
  /* بذر ثابت مشتق من عدد الكليبات: نفس المشروع بنفس الترتيب = نفس النتيجة */
  const R=prng(9100+(S.clips||[]).length*37);
  const p={x:spot.x,y:spot.y,bw:.24,rot:(R()-.5)*12*Math.PI/180,z3:Math.round(-350+R()*450),
   pin:"pin",cap:o.cap||"صورة جديدة",seed:Math.round(R()*900)+3,tint:"night",stamp:"00:0"+Math.round(R()*9)};
  const c=mk("b3d_photo",p,S.t||0,Math.max(4,(S.dur||8)-(S.t||0)),"صورة "+(S.clips.filter(x=>x.gen==="b3d_photo").length+1),1.12);
  try{buildTL();insp();req();toast("بولارويد جديد — اسحبه في المعاينة أو عدّله من لوحة الخصائص")}catch(e){}
  return c;
 }
 function addNote(o){
  o=o||{};
  const spot=o.at||freeSpot();
  const R=prng(7300+(S.clips||[]).length*41);
  const p={x:spot.x,y:spot.y,bw:.32,asp:.62,rot:(R()-.5)*8*Math.PI/180,z3:Math.round(-250+R()*350),
   txt:o.txt||"ملاحظة جديدة",mark:"underline",ink:"#1d2a4a",seed:Math.round(R()*900)+7};
  const c=mk("b3d_note",p,S.t||0,Math.max(4,(S.dur||8)-(S.t||0)),"ورقة "+(S.clips.filter(x=>x.gen==="b3d_note").length+1),null);
  try{buildTL();insp();req();toast("ورقة تعليق جديدة — النص من لوحة الخصائص")}catch(e){}
  return c;
 }
 /* ورقة عنوان بنفس ستايل القالب (أكبر، في النص، وعليها دايرة حمرا) */
 function addTitle(o){
  o=o||{};
  /* العنوان بيقعد في نص الكادر، وبنختار أول مكان فاضي فوق عشان ما يغطّيش ورقة موجودة */
  let ty=.19;
  try{const occ=S.clips.filter(c=>c.gen==="b3d_note").map(c=>+(c.p.y||.5));
   for(const y of [.19,.12,.28,.37,.46]){if(!occ.some(v=>Math.abs(v-y)<.09)){ty=y;break}}}catch(e){}
  const R=prng(4200+(S.clips||[]).length*43);
  const p={x:.5,y:ty,bw:.33,asp:.42,rot:((R()-.5)*3)*Math.PI/180,z3:-40,
   txt:o.txt||"عنوان جديد",mark:"circle",ink:"#2b2b2b",fw:700,seed:Math.round(R()*900)+7};
  const c=mk("b3d_note",p,S.t||0,Math.max(4,(S.dur||8)-(S.t||0)),"عنوان",null);
  try{buildTL();insp();req();toast("ورقة عنوان جديدة — اكتب النص من لوحة الخصائص")}catch(e){}
  return c;
 }
 /* نص الورقة بيتغيّر من لوحة الخصائص، فبنعيد حساب الميل/المقاس زي ما هي */
 function setNoteText(c,txt){if(!c)return;c.p.txt=txt;try{req()}catch(e){}}

 /* ---------- لوحة الخصائص: كارت لكل عنصر ---------- */
 try{
  (window.INSP_AFTER=window.INSP_AFTER||[]).push(function(){
   const c=(typeof sel==="function")?sel():null;
   if(!c||c.type!=="code"||!/^b3d_/.test(String(c.gen||"")))return;
   const el=document.getElementById("insp");
   if(!el||el.querySelector("#b3dCard"))return;
   const P=c.p||{};
   const gen=c.gen;
   const tilt=Math.round(((P.rot||0)*180/Math.PI)*10)/10;
   let body="";
   if(gen==="b3d_photo"){
    const med=(S.media||[]).filter(m=>m.kind==="image"||m.kind==="video");
    const opts=med.map(m=>`<option value="${m.name}" ${P.img===m.name?"selected":""}>${m.kind==="video"?"🎬 ":"🖼 "}${m.name}</option>`).join("");
    body=`<label class="ds-lab">الكابشن (بخط اليد)</label>
     <input class="ds-in" id="b3dcap" value="${String(P.cap||"").replace(/"/g,"&quot;")}">
     <label class="ds-lab">اللي جوه البولارويد (صورة أو فيديو)</label>
     <select class="ds-in" id="b3dimg"><option value="">بدون (صورة رمزية بالكود)</option>${opts}</select>
     <div class="ds-row" style="margin-top:6px">
      <div><label class="ds-lab">ملء الإطار</label><select class="ds-in" id="b3dfit">
       <option value="contain" ${(P.fit||"contain")==="contain"?"selected":""}>احتواء (مفيش قص)</option>
       <option value="cover" ${P.fit==="cover"?"selected":""}>تغطية (قص الزيادة)</option></select></div>
      <div><label class="ds-lab">وزن الخط</label><select class="ds-in" id="b3dfw">
       <option value="400" ${(+P.fw||700)===400?"selected":""}>عادي ٤٠٠</option>
       <option value="700" ${(+P.fw||700)===700?"selected":""}>عريض ٧٠٠</option>
       <option value="900" ${(+P.fw||700)===900?"selected":""}>تقيل ٩٠٠</option></select></div>
     </div>
     ${(function(){const e2=mediaEl(P.img);if(!e2||e2.tagName!=="VIDEO")return "";
      const vd=isFinite(e2.duration)&&e2.duration>0?+e2.duration.toFixed(1):30;
      return `<div class="ds-row" style="margin-top:6px">
      <div><label class="ds-lab">بداية الفيديو (ث) <b id="b3dinv">${(+P.in||0).toFixed(1)}</b></label>
       <input type="range" id="b3din" min="0" max="${vd}" step=".1" value="${Math.min(vd,+P.in||0)}" style="width:100%"></div>
      <div><label class="ds-lab">السرعة <b id="b3dspdv">${(+P.speed||1).toFixed(2)}</b></label>
       <input type="range" id="b3dspd" min=".25" max="2" step=".05" value="${+P.speed||1}" style="width:100%"></div>
     </div>
     <label class="ds-lab"><input type="checkbox" id="b3dsnd" ${P.mute===false?"checked":""}> صوت الفيديو (مقفول افتراضيًا)</label>`})()}
     <label class="ds-lab">الختم (وقت اللقطة)</label>
     <input class="ds-in" id="b3dstamp" value="${String(P.stamp==null?"23:41":P.stamp).replace(/"/g,"&quot;")}">
     <div class="ds-row" style="margin-top:6px">
      <div><label class="ds-lab">التعليق</label><select class="ds-in" id="b3dpin">
       <option value="pin" ${(P.pin||"pin")==="pin"?"selected":""}>دبوس</option>
       <option value="tape" ${P.pin==="tape"?"selected":""}>شريط لاصق</option>
       <option value="none" ${P.pin==="none"?"selected":""}>بدون</option></select></div>
      <div><label class="ds-lab">نوع الصورة</label><select class="ds-in" id="b3dtint">
       <option value="night" ${(P.tint||"night")==="night"?"selected":""}>ليلية</option>
       <option value="bw" ${P.tint==="bw"?"selected":""}>أبيض وأسود</option>
       <option value="warm" ${P.tint==="warm"?"selected":""}>دافية</option></select></div>
     </div>
     <label class="ds-lab">الميل ° <b id="b3drotv">${tilt}</b></label>
     <input type="range" id="b3drot" min="-25" max="25" step=".5" value="${tilt}" style="width:100%">
     <label class="ds-lab">الحجم <b id="b3dbwv">${Math.round((+P.bw||.26)*100)}</b></label>
     <input type="range" id="b3dbw" min="8" max="60" step="1" value="${Math.round((+P.bw||.26)*100)}" style="width:100%">`;
   }else if(gen==="b3d_note"){
    body=`<label class="ds-lab">نص الورقة</label>
     <textarea class="ds-in" id="b3dtxt" rows="3">${String(P.txt||"").replace(/</g,"&lt;")}</textarea>
     <div class="ds-row" style="margin-top:6px">
      <div><label class="ds-lab">العلامة</label><select class="ds-in" id="b3dmark">
       <option value="underline" ${(P.mark||"underline")==="underline"?"selected":""}>خط تحت</option>
       <option value="circle" ${P.mark==="circle"?"selected":""}>دايرة</option>
       <option value="none" ${P.mark==="none"?"selected":""}>بدون</option></select></div>
      <div><label class="ds-lab">لون القلم</label><input type="color" class="ds-in" id="b3dink" value="${P.ink||"#1d2a4a"}" style="height:34px;padding:2px"></div>
      <div><label class="ds-lab">وزن الخط</label><select class="ds-in" id="b3dfw">
       <option value="400" ${(+P.fw||700)===400?"selected":""}>عادي ٤٠٠</option>
       <option value="700" ${(+P.fw||700)===700?"selected":""}>عريض ٧٠٠</option>
       <option value="900" ${(+P.fw||700)===900?"selected":""}>تقيل ٩٠٠</option></select></div>
     </div>
     <label class="ds-lab">الميل ° <b id="b3drotv">${tilt}</b></label>
     <input type="range" id="b3drot" min="-25" max="25" step=".5" value="${tilt}" style="width:100%">
     <label class="ds-lab">الحجم <b id="b3dbwv">${Math.round((+P.bw||.34)*100)}</b></label>
     <input type="range" id="b3dbw" min="12" max="80" step="1" value="${Math.round((+P.bw||.34)*100)}" style="width:100%">`;
   }else if(gen==="b3d_cork"){
    body=`<div class="ds-row"><div><label class="ds-lab">لون الفلين</label><input type="color" class="ds-in" id="b3dcork" value="${P.cork||"#b98a53"}" style="height:34px;padding:2px"></div>
     <div><label class="ds-lab">لون الخشب</label><input type="color" class="ds-in" id="b3dwood" value="${P.wood||"#6b4526"}" style="height:34px;padding:2px"></div></div>
     <label class="ds-lab">تغطية الكادر <b id="b3dovv">${Math.round((+P.over||1.22)*100)}</b></label>
     <input type="range" id="b3dover" min="100" max="160" step="1" value="${Math.round((+P.over||1.22)*100)}" style="width:100%">
     <p class="ds-note">اللوح بيتكبر عن الكادر شوية عشان ميل الكاميرا ما يسيّبش فراغ على الحواف.</p>`;
   }else{
    body=`<p class="ds-note">خيط بين دبابيس. بيتحرك مع اللوحة على نفس العمق.</p>`;
   }
   el.insertAdjacentHTML("beforeend",DS.card({title:"لوحة تحقيق",body}));
   const q=id=>el.querySelector("#"+id);
   const S0=()=>{try{snap()}catch(e){}};
   if(q("b3dcap"))q("b3dcap").oninput=e=>{c.p.cap=e.target.value;req()};
   if(q("b3dimg"))q("b3dimg").onchange=e=>{S0();c.p.img=e.target.value||undefined;if(!e.target.value)delete c.p.img;req()};
   if(q("b3dpin"))q("b3dpin").onchange=e=>{S0();c.p.pin=e.target.value;req()};
   if(q("b3dtint"))q("b3dtint").onchange=e=>{S0();c.p.tint=e.target.value;req()};
   if(q("b3dfit"))q("b3dfit").onchange=e=>{S0();c.p.fit=e.target.value;req()};
   if(q("b3dfw"))q("b3dfw").onchange=e=>{S0();c.p.fw=+e.target.value;req()};
   if(q("b3dstamp"))q("b3dstamp").oninput=e=>{c.p.stamp=e.target.value;req()};
   /* بداية الفيديو وسرعته: موجودين في الرسم من الأول، وبقوا متاحين من غير كود */
   if(q("b3din"))q("b3din").oninput=e=>{c.p.in=+e.target.value;const v=q("b3dinv");if(v)v.textContent=(+e.target.value).toFixed(1);req()};
   if(q("b3dspd"))q("b3dspd").oninput=e=>{c.p.speed=+e.target.value;const v=q("b3dspdv");if(v)v.textContent=(+e.target.value).toFixed(2);req()};
   if(q("b3dsnd"))q("b3dsnd").onchange=e=>{c.p.mute=e.target.checked?false:true;req()};
   if(q("b3dmark"))q("b3dmark").onchange=e=>{S0();c.p.mark=e.target.value;req()};
   if(q("b3dink"))q("b3dink").oninput=e=>{c.p.ink=e.target.value;req()};
   if(q("b3dtxt"))q("b3dtxt").oninput=e=>{c.p.txt=e.target.value;req()};
   if(q("b3dcork"))q("b3dcork").oninput=e=>{c.p.cork=e.target.value;req()};
   if(q("b3dwood"))q("b3dwood").oninput=e=>{c.p.wood=e.target.value;req()};
   if(q("b3drot"))q("b3drot").oninput=e=>{c.p.rot=(+e.target.value)*Math.PI/180;const v=q("b3drotv");if(v)v.textContent=e.target.value;req()};
   if(q("b3dbw"))q("b3dbw").oninput=e=>{c.p.bw=(+e.target.value)/100;const v=q("b3dbwv");if(v)v.textContent=e.target.value;req()};
   if(q("b3dover"))q("b3dover").oninput=e=>{c.p.over=(+e.target.value)/100;const v=q("b3dovv");if(v)v.textContent=e.target.value;req()};
  });
 }catch(e){}

 /* ---------- تحديد/سحب عناصر اللوحة على المعاينة ----------
    كليبات «code» مش داخلة في boxy الأصلي، فمش بتظهر ليها مقابض ولا بتتسحب.
    بنوسّعها للكليبات اللي ليها مقاس (p.bw) بس — كليبات الرسم القديمة زي ما هي. */
 try{
  const _boxy=window.boxy,_gbox=window.gbox;
  if(typeof _boxy==="function"&&typeof _gbox==="function"&&!window.__b3dBox){
   window.__b3dBox=1;
   /* الفلين مش عنصر بيتحدد بالدوسة: هو الخلفية. اختياره كان بيدّي صندوق أخضر حوالين
      الكادر كله، ومكانه ما بيتسحبش بالماوس أصلًا. بيتحدد من التايم لاين زي أي كليب. */
   window.boxy=function(c){try{if(c&&c.type==="code"&&c.p&&(+c.p.bw>0))return c.gen!=="b3d_cork"}catch(e){}return _boxy.apply(this,arguments)};
   window.gbox=function(c){try{
    if(c&&c.type==="code"&&c.p&&(+c.p.bw>0)){
     const P=(typeof curP==="function")?curP(c):c.p,w=S.w,h=S.h;
     /* المقاس الأساسي نسبة من الضلع الأقصر (زي ما الرسم بيعمل بالحرف)، ونسبة الطول
        بتيجي من الكليب: البولارويد 1.12، وورقة التعليق من p.asp (0.62). قبل كده
        ورقة التعليق كانت بتاخد نسبة 1، فالصندوق كان أطول من الورقة بـ58%. */
     const sm=(+P.bw||1)*Math.min(w,h);
     const ar=(c.asp!=null)?+c.asp:((c.gen==="b3d_note")?(+P.asp||.62):1);
     const bw=sm, bh=sm*ar;
     const x=(P.x??.5)*w, y=(P.y??.5)*h, sc=P.sc||1;
     const rot=(P.rot||0)*(c.kf&&c.kf.rot?Math.PI/180:1);
     const b={x,y,w:bw*sc*(P.stx||1),h:bh*sc*(P.sty||1),rot,sc,sw:sc*(P.stx||1),sh:sc*(P.sty||1),bw,bh};
     /* الصندوق في الكادر مش مكان العنصر المرسوم: العنصر بيتسقط بكاميرا 3D (عمق +
        مدار + ثبات مقاس)، فمربع الإحداثيات بيقع بعيد عنه بعشرات البكسلات. بنرجّع
        كمان الزوايا الأربع مسقَطة (q) — app.js بيرسم بيها الصندوق وبيختبر بيها
        الدوسة، فيبقى الصندوق على العنصر بالظبط على أي عمق. */
     try{
      if(P.d3&&window.CAM3&&CAM3.on&&CAM3.on()&&CAM3.projUV){
       const cs=Math.cos(rot),sn=Math.sin(rot),hw=b.w/2,hh=b.h/2;
       const q=[[-hw,-hh],[hw,-hh],[hw,hh],[-hw,hh]].map(([dx,dy])=>CAM3.projUV(c,(x+dx*cs-dy*sn)/w,(y+dx*sn+dy*cs)/h));
       if(q.length===4&&q.every(p2=>p2&&isFinite(p2[0])&&isFinite(p2[1])))b.q=q;
      }
     }catch(e){}
     return b;
    }
   }catch(e){}
   return _gbox.apply(this,arguments)};
  }
 }catch(e){}

 window.BOARD3D={build,addPhoto,addNote,addTitle,layoutFor,aspectKind,clearBoard,defs:DEFS,gens:REG.map(r=>r[0]),panel:null};
})();

/* ==========================================================================
   لوحة «لوحة تحقيق»: المقاس + عدد العناصر + حركة الكاميرا + زرار البناء
   ========================================================================== */
(function(){
 if(!window.BOARD3D||window.__b3dPanel)return;window.__b3dPanel=1;
 const LS="goby.board3d.v1";
 const D={size:"tall",photos:5,notes:3,cam:"creep",dur:8,cork:"#b98a53",wood:"#6b4526"};
 function load(){try{return Object.assign({},D,JSON.parse(localStorage.getItem(LS)||"{}"))}catch(e){return Object.assign({},D)}}
 function save(o){try{localStorage.setItem(LS,JSON.stringify(o))}catch(e){}}
 const SIZES={tall:[1080,1920],square:[1080,1080],wide:[1920,1080]};
 let P=null,cfg=load();
 function paint(){
  if(!P)return;
  try{if(window.DOCK)DOCK(P)}catch(e){}
  const seg=(id,items,cur)=>`<div class="ds-seg" id="${id}" style="display:flex;gap:4px">${items.map(([v,l])=>`<button data-v="${v}" class="${cur===v?"on":""}" style="flex:1;padding:7px 4px;border-radius:8px;border:1px solid ${cur===v?"#4f8cff":"#ffffff22"};background:${cur===v?"#1b2a55":"#0f1420"};color:#dbe4f7;font-size:12px;cursor:pointer">${l}</button>`).join("")}</div>`;
  P.innerHTML=`<div id="b3dHdr" style="display:flex;align-items:center;gap:6px"><b style="font-size:13px;color:#fff">لوحة تحقيق</b><span style="flex:1"></span><button class="ds-btn" id="b3dX" style="min-width:32px;min-height:30px;padding:0 8px">×</button></div>
  <label class="ds-lab">المقاس</label>
  ${seg("b3dSize",[["tall","9:16"],["square","1:1"],["wide","16:9"]],cfg.size)}
  <div class="ds-row" style="margin-top:6px">
   <div><label class="ds-lab">بولارويدات</label><select class="ds-in" id="b3dN">${[3,4,5,6].map(n=>`<option value="${n}" ${cfg.photos===n?"selected":""}>${n}</option>`).join("")}</select></div>
   <div><label class="ds-lab">أوراق تعليق</label><select class="ds-in" id="b3dM">${[0,1,2,3,4].map(n=>`<option value="${n}" ${cfg.notes===n?"selected":""}>${n}</option>`).join("")}</select></div>
  </div>
  <label class="ds-lab">حركة الكاميرا</label>
  ${seg("b3dCam",[["facts","الحقائق"],["creep","زحف"],["pan","مسح"],["orbit","مدار"],["still","ثابتة"]],cfg.cam)}
  <div class="ds-row" style="margin-top:6px">
   <div><label class="ds-lab">المدة</label><select class="ds-in" id="b3dDur">${[6,8,10,12].map(n=>`<option value="${n}" ${cfg.dur===n?"selected":""}>${n} ث</option>`).join("")}</select></div>
   <div><label class="ds-lab">لون الفلين</label><input type="color" class="ds-in" id="b3dCork" value="${cfg.cork}" style="height:32px;padding:2px"></div>
   <div><label class="ds-lab">الخشب</label><input type="color" class="ds-in" id="b3dWood" value="${cfg.wood}" style="height:32px;padding:2px"></div>
  </div>
  <div class="ds-row" style="margin-top:10px"><button class="ds-btn pri" id="b3dGo" style="flex:2">ابنِ اللوحة</button></div>
  <div class="ds-row" style="margin-top:6px"><button class="ds-btn" id="b3dAddP">+ بولارويد</button><button class="ds-btn" id="b3dAddN">+ ورقة</button><button class="ds-btn" id="b3dAddT">+ عنوان</button></div>
  <p class="ds-note">اللوحة بتتبني كطبقات عادية: كل صورة/ورقة كليب على مساره، بعمق Z وميل عشوائي طبيعي، والكاميرا 3D شغالة بالتركيز التلقائي على الصورة الرئيسية. عدّل أي حاجة من لوحة الخصائص أو اسحبها في المعاينة.</p>`;
  const q=id=>P.querySelector("#"+id);
  q("b3dX").onclick=()=>{P.style.display="none"};
  q("b3dSize").onclick=e=>{const b=e.target.closest("button");if(!b)return;cfg.size=b.dataset.v;save(cfg);paint()};
  q("b3dCam").onclick=e=>{const b=e.target.closest("button");if(!b)return;cfg.cam=b.dataset.v;save(cfg);paint()};
  q("b3dN").onchange=e=>{cfg.photos=+e.target.value;save(cfg)};
  q("b3dM").onchange=e=>{cfg.notes=+e.target.value;save(cfg)};
  q("b3dDur").onchange=e=>{cfg.dur=+e.target.value;save(cfg)};
  q("b3dCork").oninput=e=>{cfg.cork=e.target.value;save(cfg)};
  q("b3dWood").oninput=e=>{cfg.wood=e.target.value;save(cfg)};
  q("b3dGo").onclick=()=>{
   const sz=SIZES[cfg.size]||SIZES.tall;
   BOARD3D.build({w:sz[0],h:sz[1],photos:cfg.photos,notes:cfg.notes,cam:cfg.cam,dur:cfg.dur,cork:cfg.cork,wood:cfg.wood});
   try{req()}catch(e){}
  };
  q("b3dAddP").onclick=()=>BOARD3D.addPhoto();
  q("b3dAddN").onclick=()=>BOARD3D.addNote();
  q("b3dAddT").onclick=()=>BOARD3D.addTitle();
 }
 function mount(){
  if(document.getElementById("b3dP"))return;
  P=document.createElement("div");P.id="b3dP";
  P.style.cssText="position:fixed;left:228px;bottom:56px;z-index:44;width:262px;max-height:78vh;overflow:auto;padding:9px;border-radius:14px;background:linear-gradient(160deg,#1d2440,#131828);border:1px solid #ffffff22;box-shadow:0 12px 26px #000a;direction:rtl;display:none";
  document.body.appendChild(P);
  BOARD3D.panel=P;
  const bar=document.getElementById("tlbar");
  let b=document.getElementById("bBoard3D");
  if(!b){
   b=document.createElement("button");b.id="bBoard3D";
   b.innerHTML='<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" style="vertical-align:-2px"><rect x="3" y="4" width="7" height="7" rx="1"/><rect x="14" y="9" width="7" height="7" rx="1"/><rect x="6" y="14" width="7" height="6" rx="1"/></svg> لوحة';
   b.title="لوحة تحقيق جاهزة: بولارويدات على أعماق مختلفة + كاميرا 3D + ورق تعليق";
   b.onclick=()=>{
    const open=P.style.display==="none";
    if(open){try{const c3=document.getElementById("cam3P");if(c3)c3.style.display="none";const cp=document.getElementById("cam3pP");if(cp)cp.style.display="none"}catch(e){}}
    P.style.display=open?"":"none";
    if(open)paint();
   };
   if(bar){const del=document.getElementById("bDel");if(del&&del.parentNode)bar.insertBefore(b,del);else bar.appendChild(b)}
   else document.body.appendChild(b);
  }
 }
 if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",()=>setTimeout(mount,420));
 else setTimeout(mount,420);
 setTimeout(mount,1800);
})();
