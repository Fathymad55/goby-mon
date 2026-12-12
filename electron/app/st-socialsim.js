/* ==========================================================
   st-socialsim.js — محاكي سوشيال: كارت منشور (5 منصات بتصميمنا) + بحث بيتكتب حرف حرف
   كل الرسم بالكود، من غير شعارات أو أيقونات المنصات. كل النصوص والأرقام والميديا قابلة للتعديل.
   الوقت المحلي t بيتحكم في كل حاجة (دخول الكارت، عدّاد التفاعلات، كتابة البحث) فالمعاينة = التصدير.
   ========================================================== */
(function(){
 const ID="socialsim";
 const PLAT={
  fb:{n:"فيسبوك-ستايل",bg:"#e9edf3",card:"#ffffff",fg:"#1c1e21",sub:"#65676b",acc:"#2f6fe4",order:["head","text","media","stats","bar"],ring:0,
   act:[["like","إعجاب"],["comment","تعليق"],["share","مشاركة"]]},
  ig:{n:"انستجرام-ستايل",bg:"#f4eef7",card:"#ffffff",fg:"#1a1a1a",sub:"#6b6b6b",acc:"#d6336c",order:["head","media","bar","stats","text"],ring:1,
   act:[["heart",""],["comment",""],["share",""],["bookmark",""]]},
  tt:{n:"تيك توك-ستايل",bg:"#0d0d12",card:"#16161d",fg:"#ffffff",sub:"#a8a8b3",acc:"#25d7c8",order:["head","text","media","bar"],ring:0,
   act:[["heart",""],["comment",""],["bookmark",""],["share",""]]},
  x:{n:"X-ستايل",bg:"#15181c",card:"#000000",fg:"#e7e9ea",sub:"#71767b",acc:"#1d9bf0",order:["head","text","media","bar"],ring:0,
   act:[["comment",""],["repost",""],["heart",""],["eye",""]]},
  li:{n:"لينكدإن-ستايل",bg:"#edf0f3",card:"#ffffff",fg:"#191919",sub:"#666666",acc:"#2b6cb0",order:["head","text","media","stats","bar"],ring:0,
   act:[["like","أعجبني"],["comment","تعليق"],["repost","إعادة نشر"],["share","إرسال"]]}
 };
 const ICON={
  heart:"M12 21s-7-4.6-9.3-9.2C1 8 3.2 4.5 6.7 4.5c2 0 3.7 1.1 4.6 2.8h.4c.9-1.7 2.6-2.8 4.6-2.8 3.5 0 5.7 3.5 4 7.3C19 16.4 12 21 12 21z",
  comment:"M4 4h16a1 1 0 0 1 1 1v11a1 1 0 0 1-1 1H10l-5 4v-4H4a1 1 0 0 1-1-1V5a1 1 0 0 1 1-1z",
  share:"M3 11.5L21 3l-6.5 18-3.2-7.3z",
  like:"M2 10h4v11H2zM8 21V10l4-7c2 0 3 1 3 3l-1 4h6c1 0 2 1 1.7 2.3l-1.6 7c-.2.9-1 1.7-2 1.7z",
  repost:"M4 8h12V5l5 4-5 4v-3H6v5H4zM20 16H8v3l-5-4 5-4v3h10v-5h2z",
  bookmark:"M6 3h12v18l-6-4-6 4z",
  eye:"M12 5C6 5 2 12 2 12s4 7 10 7 10-7 10-7-4-7-10-7zm0 3a4 4 0 1 1 0 8 4 4 0 0 1 0-8z"
 };
 const P2={};const path=k=>P2[k]||(P2[k]=new Path2D(ICON[k]));
 const DEF={kind:"post",platform:"fb",dir:"rtl",dur:6,frame:"auto",
  name:"جوبي مون",handle:"@goby.mon",time:"منذ ساعتين",verified:1,
  text:"أول فيديو اتعمل بالكامل في جوبي مون! اتفرجوا للآخر وقولولي رأيكم",
  media:"",mediaTone:0,likes:12840,comments:967,shares:412,reactT0:.9,reactDur:1.6,reactAnim:1,bg:"",
  query:"أحسن طريقة لعمل فيديو بسرعة",cps:9,t0:.7,engine:"بحث",dark:0,
  sugg:["أحسن طريقة لعمل فيديو بسرعة للمبتدئين","أحسن طريقة لعمل فيديو بسرعة بالموبايل","أحسن طريقة لعمل فيديو بسرعة مجانا"],
  results:[{title:"إزاي تعمل فيديو احترافي في ٥ دقايق",url:"example.com › فيديو › بداية",desc:"دليل بسيط خطوة بخطوة لتحرير الفيديو من غير خبرة، مع نصائح للصوت والإضاءة."},
   {title:"أفضل برامج المونتاج المجانية",url:"example.org › مونتاج",desc:"مقارنة سريعة بين أدوات المونتاج على الكمبيوتر والموبايل ومميزات كل واحدة."},
   {title:"أخطاء شائعة في المونتاج وإزاي تتجنبها",url:"example.net › نصائح",desc:"أهم ٧ أخطاء بتخلي الفيديو يبان هواة، وحلول عملية لكل واحد."}],
  resCount:"حوالي 4,380,000 نتيجة",
  scroll:0,feed:[{name:"جوبي مون",text:"أول فيديو اتعمل بالكامل في جوبي مون! اتفرجوا للآخر.",likes:12840,comments:967,shares:412},{name:"منى سمير",text:"النهارده جربت مونتاج الموبايل وطلع أحلى من المتوقع.",likes:3210,comments:148,shares:22,time:"منذ 5 ساعات"},{name:"كريم علي",text:"نصيحة سريعة: ابدأ بالصوت قبل الصورة دايمًا.",likes:870,comments:41,shares:9,time:"منذ يوم"}],
  cTitle:"التعليقات",cGap:1,cLikeDur:1,comments_list:[{name:"منى سمير",text:"فكرة جامدة جدًا، تسلم إيدك!",likes:248,time:"منذ دقيقتين"},{name:"كريم علي",text:"ممكن تعمل فيديو يشرح الخطوات؟",likes:57,time:"منذ دقيقة"},{name:"جوبي مون",text:"أكيد، الفيديو الجاي بإذن الله.",likes:19,time:"الآن",reply:1},{name:"ياسمين",text:"بجد أحلى فيديو شفته النهارده",likes:96,time:"الآن"}],
  callName:"أحمد محمود",callNumber:"+20 100 123 4567",callLabel:"مكالمة واردة",acceptAt:0};
 const clamp=(v,a=0,b=1)=>Math.max(a,Math.min(b,v)),sm=t=>{t=clamp(t,0,1);return t*t*(3-2*t)};
 const outB=t=>{t=clamp(t,0,1);const c1=1.7,c3=c1+1;return 1+c3*Math.pow(t-1,3)+c1*Math.pow(t-1,2)};
 const IMGS=new Map();
 function img(src){if(!src)return null;
 if(window.ANIMIMG&&!ANIMIMG.has(src))ANIMIMG.fromURL(src,src).then(()=>{try{window.req&&window.req()}catch(_){}});
 let e=IMGS.get(src);if(!e){const im=new Image();e={im,ok:false};im.onload=()=>{e.ok=true;try{window.req&&window.req()}catch(_){}};im.src=src;IMGS.set(src,e)}return e.ok?e.im:null}
/* صورة المنشور عند الوقت t: فريم الصورة المتحركة لو متحركة، وإلا الصورة نفسها */
function imgAt(src,t){if(!src)return null;
 if(window.ANIMIMG){const cv=ANIMIMG.pick(src,t);if(cv)return cv}
 return img(src)}
 function rr(x,a,b,w,h,r){r=Math.max(0,Math.min(r,Math.min(w,h)/2));x.beginPath();x.moveTo(a+r,b);x.arcTo(a+w,b,a+w,b+h,r);x.arcTo(a+w,b+h,a,b+h,r);x.arcTo(a,b+h,a,b,r);x.arcTo(a,b,a+w,b,r);x.closePath()}
 function ic(x,k,cx,cy,s,col,fill){const p=path(k);x.save();x.translate(cx-s/2,cy-s/2);x.scale(s/24,s/24);x.lineJoin="round";
  if(fill){x.fillStyle=col;x.fill(p)}else{x.strokeStyle=col;x.lineWidth=2;x.stroke(p)}x.restore()}
 function wrap(x,text,maxW){const out=[];String(text||"").split("\n").forEach(par=>{let line="";for(const w of par.split(/\s+/)){const t=line?line+" "+w:w;if(x.measureText(t).width>maxW&&line){out.push(line);line=w}else line=t}out.push(line)});return out}
 function fmt(n){n=Math.round(n);if(n>=1e6)return (n/1e6).toFixed(1).replace(/\.0$/,"")+"M";if(n>=1e4)return (n/1e3).toFixed(1).replace(/\.0$/,"")+"K";return String(n).replace(/\B(?=(\d{3})+(?!\d))/g,",")}
 const FONT='Cairo,Tajawal,system-ui,sans-serif';
 function avatar(x,cx,cy,r,p,C){
  if(C.ring){const g=x.createLinearGradient(cx-r,cy+r,cx+r,cy-r);g.addColorStop(0,"#ffb347");g.addColorStop(.5,"#ff4f8b");g.addColorStop(1,"#8a5cff");x.fillStyle=g;x.beginPath();x.arc(cx,cy,r+5,0,7);x.fill();x.fillStyle=C.card;x.beginPath();x.arc(cx,cy,r+2,0,7);x.fill()}
  const g2=x.createLinearGradient(cx-r,cy-r,cx+r,cy+r);g2.addColorStop(0,"#6c8cff");g2.addColorStop(1,"#ff7ab6");x.fillStyle=g2;x.beginPath();x.arc(cx,cy,r,0,7);x.fill();
  x.fillStyle="#fff";x.font="800 "+Math.round(r*1.0)+"px "+FONT;x.textAlign="center";x.textBaseline="middle";x.fillText((p.name||"?").trim().charAt(0),cx,cy+r*.06)}
 function placeholder(x,a,b,w,h,tone){const hues=[[215,330],[160,260],[25,330],[280,190]][tone%4];
  const g=x.createLinearGradient(a,b,a+w,b+h);g.addColorStop(0,`hsl(${hues[0]},70%,58%)`);g.addColorStop(1,`hsl(${hues[1]},70%,62%)`);x.fillStyle=g;x.fillRect(a,b,w,h);
  x.fillStyle="#ffffff30";x.beginPath();x.arc(a+w*.28,b+h*.35,h*.22,0,7);x.fill();x.beginPath();x.arc(a+w*.72,b+h*.7,h*.3,0,7);x.fill()}

 function renderPost(x,p,t,W,H,opt){opt=opt||{};
  const C=PLAT[p.platform]||PLAT.fb,rtl=p.dir!=="ltr";
  if(!opt.nobg){x.fillStyle=p.bg||C.bg;x.fillRect(0,0,W,H)}
  const a=opt.nobg?1:clamp(t/.55),pop=opt.nobg?1:outB(a);
  const cw=opt.cw||(W-120),cx0=opt.cx0!=null?opt.cx0:(opt.cw?Math.round((W-cw)/2):60),pad=36;
  x.direction=rtl?"rtl":"ltr";
  const al=rtl?"right":"left",ax=rtl?cx0+cw-pad:cx0+pad,inner=cw-pad*2;
  // measure
  let hHead=118,txtLines=[],hText=0,hMedia=0,hStats=0,hBar=0;
  x.font="600 38px "+FONT;txtLines=wrap(x,p.text,inner);hText=txtLines.length*56+24;
  const mediaH=Math.round(inner*(p.platform==="ig"?.78:.62));
  hMedia=opt.noMedia?0:mediaH+20;hStats=(C.order.includes("stats"))?64:0;hBar=96;
  const used={head:hHead,text:hText,media:hMedia,stats:hStats,bar:hBar};
  let total=pad+C.order.reduce((s,k)=>s+used[k],0)+pad*.4;
  const cy0=opt.y!=null?opt.y:Math.max(40,(H-total)/2);
  x.save();x.translate(W/2,H/2);x.scale(.86+.14*pop,.86+.14*pop);x.globalAlpha=sm(a*1.6);x.translate(-W/2,-H/2);
  x.shadowColor="#0000003a";x.shadowBlur=40;x.shadowOffsetY=12;rr(x,cx0,cy0,cw,total,34);x.fillStyle=C.card;x.fill();x.shadowColor="transparent";
  let y=cy0+pad*.6;
  const rt=clamp((t-p.reactT0)/Math.max(.2,p.reactDur)),k=p.reactAnim?sm(rt):1;
  for(const part of C.order){
   if(part==="head"){
    const r=40,cxA=rtl?cx0+cw-pad-r:cx0+pad+r,cyA=y+hHead/2;avatar(x,cxA,cyA,r,p,C);
    const tx=rtl?cxA-r-20:cxA+r+20;x.textAlign=al;x.textBaseline="alphabetic";
    x.fillStyle=C.fg;x.font="800 36px "+FONT;x.fillText(p.name,tx,cyA-4);
    const nw=x.measureText(p.name).width;
    if(p.verified){const vx=rtl?tx-nw-24:tx+nw+24;x.fillStyle=C.acc;x.beginPath();x.arc(vx,cyA-14,13,0,7);x.fill();x.strokeStyle="#fff";x.lineWidth=3;x.beginPath();x.moveTo(vx-6,cyA-14);x.lineTo(vx-1,cyA-8);x.lineTo(vx+7,cyA-20);x.stroke()}
    x.fillStyle=C.sub;x.font="600 27px "+FONT;x.fillText((p.platform==="x"||p.platform==="tt"?p.handle+" · ":"")+p.time,tx,cyA+34);
    for(let i=0;i<3;i++){x.fillStyle=C.sub;x.beginPath();x.arc(rtl?cx0+pad+10+i*16:cx0+cw-pad-10-i*16,cyA,4,0,7);x.fill()}
   }else if(part==="text"){
    x.textAlign=al;x.textBaseline="alphabetic";x.fillStyle=C.fg;x.font="600 38px "+FONT;
    // الكتابة بتظهر كلها؛ بس بنقص الشفافية مع الدخول
    txtLines.forEach((l,i)=>x.fillText(l,ax,y+12+(i+1)*56-14));
   }else if(part==="media"){
    if(opt.noMedia){continue}
    const mx=cx0+pad,my=y+4;x.save();rr(x,mx,my,inner,mediaH,p.platform==="ig"?0:22);x.clip();
    const im=imgAt(p.media,t);
    if(im){
     if(window.TMEDIA){if(!TMEDIA.draw(x,im,mx,my,inner,mediaH,p))placeholder(x,mx,my,inner,mediaH,p.mediaTone|0)}
     else{const s=Math.max(inner/im.width,mediaH/im.height),dw=im.width*s,dh=im.height*s;x.drawImage(im,mx+(inner-dw)/2,my+(mediaH-dh)/2,dw,dh)}
    }
    else placeholder(x,mx,my,inner,mediaH,p.mediaTone|0);
    x.restore();
   }else if(part==="stats"){
    x.textAlign=al;x.textBaseline="middle";x.font="600 28px "+FONT;x.fillStyle=C.sub;
    const L=p.platform==="ig"?fmt(p.likes*k)+" إعجاب":fmt(p.likes*k)+"  ·  "+fmt(p.comments*k)+" تعليق  ·  "+fmt(p.shares*k)+" مشاركة";
    x.fillText(L,ax,y+hStats/2);
   }else if(part==="bar"){
    const n=C.act.length,bw=inner/n;x.strokeStyle=C.sub+"55";x.lineWidth=2;
    if(p.platform!=="ig"&&p.platform!=="tt"){x.beginPath();x.moveTo(cx0+pad,y+4);x.lineTo(cx0+cw-pad,y+4);x.stroke()}
    C.act.forEach((a2,i)=>{const bx=cx0+pad+bw*(rtl?n-1-i:i)+bw/2,by=y+hBar/2+4;
     const hot=(a2[0]==="heart"||a2[0]==="like")&&k>0&&k<1?outB(rt*1.3)+.2:1;
     const active=(a2[0]==="heart"||a2[0]==="like")&&k>=1;
     const col=active?(a2[0]==="heart"?"#ee3a5b":C.acc):C.sub;
     const withNum=p.platform==="x"||p.platform==="tt";
     const val=a2[0]==="heart"||a2[0]==="like"?p.likes:a2[0]==="comment"?p.comments:a2[0]==="eye"?p.likes*7:p.shares;
     const lab=a2[1]||(withNum?fmt(val*k):"");
     const s=46*(active&&k<1?1.2:1);ic(x,a2[0],lab?(rtl?bx+30:bx-30):bx,by,s*hot*(a2[0]==="heart"&&active?1.08:1),col,active);
     if(lab){x.textAlign="center";x.textBaseline="middle";x.fillStyle=col;x.font="700 26px "+FONT;x.fillText(lab,rtl?bx-34:bx+34,by+1)}});
   }
   y+=used[part];
  }
  x.restore();x.direction="ltr";return total;
 }

 /* ===== مشهد المنشور في إطار عريض: صفحة تصفح حقيقية (شريط فوق + عمود تنقّل + الكارت + ترندات + بوست تالي) ===== */
 function wideGeo(W,H){
  const navH=Math.round(H*.078),gap=Math.round(W*.016),sideW=Math.round(W*.2),cardW=Math.round(W*.335);
  const cardX=Math.round(sideW+gap+((W-sideW-gap*2)-cardW)/2);
  return {navH,gap,sideW,cardW,cardX,cardY:navH+gap};
 }
 function drawChrome(x,p,t,W,H,C,rtl){
  const G=wideGeo(W,H),D=p.dark;
  x.save();
  x.fillStyle=D?"#0f1115":"#ffffff";x.fillRect(0,0,W,G.navH);
  x.fillStyle=(C.sub||"#888")+"33";x.fillRect(0,G.navH-2,W,2);
  x.textBaseline="middle";x.direction=rtl?"rtl":"ltr";
  /* اسم المنصة */
  x.textAlign=rtl?"right":"left";x.fillStyle=C.acc;x.font="800 "+Math.round(G.navH*.34)+"px "+FONT;
  const nx=rtl?W-G.gap:G.gap;x.fillText(C.n||"",nx,G.navH/2);
  /* شريط بحث */
  const bw=Math.round(W*.26),bh=Math.round(G.navH*.56),bx=rtl?G.gap+Math.round(W*.05):W-G.gap-Math.round(W*.05)-bw,by=(G.navH-bh)/2;
  x.fillStyle=D?"#1b1e24":"#eff1f4";rr(x,bx,by,bw,bh,bh/2);x.fill();
  x.strokeStyle=(C.sub||"#888")+"55";x.lineWidth=2;rr(x,bx,by,bw,bh,bh/2);x.stroke();
  x.fillStyle=C.sub;x.font="500 "+Math.round(bh*.42)+"px "+FONT;x.textAlign=rtl?"right":"left";
  x.fillText(p.query&&p.kind==="search"?p.query:(rtl?"ابحث…":"Search…"),rtl?bx+bw-bh*.6:bx+bh*.6,by+bh/2);
  /* أفاتار + قائمة */
  const ar=Math.round(G.navH*.3),ax=rtl?W-G.gap-bw-Math.round(W*.09):G.gap+bw+Math.round(W*.09);
  avatar(x,ax,G.navH/2,ar,p,C);
  for(let i=0;i<3;i++){x.fillStyle=C.sub;x.beginPath();x.arc(rtl?ax-ar-34-i*16:ax+ar+34+i*16,G.navH/2,4,0,7);x.fill()}
  x.restore();
 }
 function drawSidebar(x,p,t,W,H,C,rtl){
  const G=wideGeo(W,H),D=p.dark,rows=[["الأكثر تداولًا","#فيديو_قصير","12.4 ألف منشور"],["مقترح لك","أدوات مونتاج مجانية","8.1 ألف منشور"],["ترند في مصر","جوبي مون","3.2 ألف منشور"]];
  const x0=rtl?W-G.sideW-G.gap:G.gap,y0=G.navH+G.gap,rh=Math.round(H*.16);
  x.save();x.direction=rtl?"rtl":"ltr";x.textBaseline="middle";
  x.fillStyle=D?"#15181e":"#ffffff";rr(x,x0,y0,G.sideW,rh*3+G.gap*2,26);x.fill();
  rows.forEach((r,i)=>{
   const ry=y0+i*(rh+G.gap)+Math.round(rh*.22);
   x.textAlign=rtl?"right":"left";const tx=rtl?x0+G.sideW-28:x0+28;
   x.fillStyle=C.sub;x.font="600 "+Math.round(H*.019)+"px "+FONT;x.fillText(r[0],tx,ry);
   x.fillStyle=C.fg;x.font="800 "+Math.round(H*.026)+"px "+FONT;x.fillText(r[1],tx,ry+Math.round(H*.036));
   x.fillStyle=C.sub;x.font="500 "+Math.round(H*.018)+"px "+FONT;x.fillText(r[2],tx,ry+Math.round(H*.068));
   if(i<rows.length-1){x.fillStyle=(C.sub||"#888")+"2e";x.fillRect(x0+24,ry+Math.round(H*.086),G.sideW-48,1)}
  });
  x.restore();
 }
 /* عمود تنقّل شمال الصفحة عشان الفيد العريض يبقى هيئة ديسكتوب كاملة مش كارت في الفراغ */
 function drawLeftNav(x,p,t,W,H,C,rtl){
  const G=wideGeo(W,H),D=p.dark,rows=["الرئيسية","الأصدقاء","مقاطع فيديو","مجموعات","سوق"];
  const x0=rtl?G.gap:W-G.sideW-G.gap,y0=G.navH+G.gap,rh=Math.round(H*.075);
  x.save();x.direction=rtl?"rtl":"ltr";x.textBaseline="middle";
  x.fillStyle=D?"#15181e":"#ffffff";rr(x,x0,y0,G.sideW,rh*(rows.length+1)+G.gap*2,26);x.fill();
  const pad=Math.round(G.sideW*.09),r=Math.round(H*.028);
  const ax=rtl?x0+G.sideW-pad-r:x0+pad+r,ay=y0+pad+r;
  avatar(x,ax,ay,r,p,C);
  x.textAlign=rtl?"right":"left";
  const tx=rtl?ax-r-14:ax+r+14;
  x.fillStyle=C.fg;x.font="800 "+Math.round(H*.023)+"px "+FONT;x.fillText(p.name||"جوبي مون",tx,ay-Math.round(H*.012));
  x.fillStyle=C.sub;x.font="500 "+Math.round(H*.017)+"px "+FONT;x.fillText("الحساب الشخصي",tx,ay+Math.round(H*.021));
  rows.forEach((nm,i)=>{
   const ry=y0+pad*2+r*2+i*rh+Math.round(rh*.5);
   if(i===0){x.fillStyle=(C.acc||"#888")+"1f";rr(x,x0+pad*.6,ry-rh*.4,G.sideW-pad*1.2,rh*.8,14);x.fill()}
   x.textAlign=rtl?"right":"left";
   x.fillStyle=i===0?C.acc:C.fg;x.font=(i===0?"800 ":"600 ")+Math.round(H*.021)+"px "+FONT;
   x.fillText(nm,rtl?x0+G.sideW-pad:x0+pad,ry);
  });
  x.restore();
 }
 function drawTeaser(x,p,t,W,H,C,rtl,y){
  const G=wideGeo(W,H),D=p.dark,it=(p.feed&&p.feed[1])||{name:"منى سمير",text:"النهارده جربت مونتاج الموبايل وطلع أحلى من المتوقع.",time:"منذ 5 ساعات"};
  x.save();x.direction=rtl?"rtl":"ltr";x.textBaseline="alphabetic";
  const h=Math.round(H*.30);
  x.shadowColor="#00000030";x.shadowBlur=30;x.shadowOffsetY=8;rr(x,G.cardX,y,G.cardW,h,30);x.fillStyle=D?"#15181e":C.card;x.fill();x.shadowColor="transparent";
  const pad=Math.round(G.cardW*.055),r=Math.round(G.cardW*.062),cxA=rtl?G.cardX+G.cardW-pad-r:G.cardX+pad+r,cyA=y+pad+r;
  avatar(x,cxA,cyA,r,{name:it.name},C);
  const tx=rtl?cxA-r-18:cxA+r+18;x.textAlign=rtl?"right":"left";
  x.fillStyle=C.fg;x.font="800 "+Math.round(G.cardW*.055)+"px "+FONT;x.fillText(it.name||"",tx,cyA+2);
  x.fillStyle=C.sub;x.font="500 "+Math.round(G.cardW*.042)+"px "+FONT;x.fillText(it.time||"منذ 5 ساعات",tx,cyA+Math.round(G.cardW*.062));
  const lines=wrap(x,it.text||"",G.cardW-pad*2-10);
  x.fillStyle=C.fg;x.font="600 "+Math.round(G.cardW*.052)+"px "+FONT;
  lines.slice(0,3).forEach((l,i)=>x.fillText(l,rtl?G.cardX+G.cardW-pad:G.cardX+pad,cyA+r+Math.round(G.cardW*.075)+i*Math.round(G.cardW*.068)));
  x.restore();
 }
 function renderWidePost(x,p,t,W,H){
  const C=PLAT[p.platform]||PLAT.fb,rtl=p.dir!=="ltr",G=wideGeo(W,H);
  x.fillStyle=p.bg||C.bg;x.fillRect(0,0,W,H);
  drawSidebar(x,p,t,W,H,C,rtl);
  drawLeftNav(x,p,t,W,H,C,rtl);
  const h1=renderPost(x,Object.assign({},p),t,W,H,{nobg:true,y:G.cardY,cw:G.cardW,cx0:G.cardX});
  drawTeaser(x,p,t,W,H,C,rtl,G.cardY+h1+G.gap);
  drawChrome(x,p,t,W,H,C,rtl);
 }
 function renderSearch(x,p,t,W,H){
  const D=p.dark,bg=D?"#16181d":"#ffffff",fg=D?"#eceff4":"#202124",sub=D?"#9aa0a6":"#5f6368",ln=D?"#3c4043":"#dfe1e5",rtl=p.dir!=="ltr";
  x.fillStyle=bg;x.fillRect(0,0,W,H);x.textBaseline="middle";x.direction=rtl?"rtl":"ltr";
  const q=String(p.query||""),n=q.length,cps=Math.max(1,p.cps||9),tt=Math.max(0,t-p.t0);
  const typed=Math.min(n,Math.floor(tt*cps)),tEnd=p.t0+n/cps,tGo=tEnd+.6,ph=sm((t-tGo)/.55);
  const barW=Math.min(W*.62,900),barH=64,bx=(W-barW)/2;
  const by=H*.44+(H*.08-H*.44)*ph;
  // وردمارك (نص بألوان، قابل للتعديل)
  const wm=[...String(p.engine||"بحث")],cols=["#4c8bf5","#ea4b4b","#f5b400","#4c8bf5","#2fb34a","#ea4b4b"];
  const wsz=Math.round(110-70*ph),wy=H*.22+(H*.08-H*.22)*ph;const wx=ph<.5?W/2:W/2+(bx+0)*0;
  x.font="800 "+wsz+"px "+FONT;const wtxt=String(p.engine||"بحث"),ww=x.measureText(wtxt).width;
  const wmX=ph<.5?W/2-ww/2:(W/2-ww/2)+((rtl?W-80-ww:80)-(W/2-ww/2))*sm((ph-.5)*2);
  const wg=x.createLinearGradient(wmX,0,wmX+ww,0);cols.forEach((c,i)=>wg.addColorStop(i/(cols.length-1),c));
  x.textAlign="left";x.fillStyle=wg;x.fillText(wtxt,wmX,wy);
  // الشريط
  const bxA=bx+(ph>.5?(rtl?-W*.06:W*.04):0)*sm((ph-.5)*2);
  x.save();x.shadowColor=D?"#0008":"#0000002a";x.shadowBlur=18;x.shadowOffsetY=4;rr(x,bxA,by-barH/2,barW,barH,barH/2);x.fillStyle=D?"#2a2d33":"#fff";x.fill();x.restore();
  x.strokeStyle=ln;x.lineWidth=2;rr(x,bxA,by-barH/2,barW,barH,barH/2);x.stroke();
  // أيقونة بحث
  const mx=rtl?bxA+barW-44:bxA+44;x.strokeStyle=sub;x.lineWidth=4;x.beginPath();x.arc(mx,by-3,11,0,7);x.stroke();x.beginPath();x.moveTo(mx+8,by+5);x.lineTo(mx+17,by+14);x.stroke();
  // النص المكتوب
  x.font="600 30px "+FONT;x.fillStyle=fg;x.textAlign=rtl?"right":"left";
  const tx=rtl?bxA+barW-86:bxA+86,shown=[...q].slice(0,typed).join("");x.fillText(shown,tx,by+2);
  const tw=x.measureText(shown).width;
  if(ph<1&&(Math.floor(t*2.2)%2===0||typed<n&&t>p.t0)){x.fillStyle=fg;x.fillRect(rtl?tx-tw-4:tx+tw+3,by-18,3,36)}
  // اقتراحات
  if(t>p.t0&&typed>0&&t<tGo){const S=(p.sugg||[]).slice(0,4),sh=S.length*58+14,top=by+barH/2+4;
   x.save();x.globalAlpha=sm((t-p.t0)/.25)*(1-sm((t-(tGo-.15))/.15));x.shadowColor=D?"#0008":"#0000002a";x.shadowBlur=18;rr(x,bxA,top,barW,sh,26);x.fillStyle=D?"#2a2d33":"#fff";x.fill();x.shadowColor="transparent";
   x.font="500 27px "+FONT;S.forEach((s,i)=>{const sy=top+14+i*58+29,ss=String(s);const pre=ss.startsWith(shown)?shown:"";
    x.textAlign=rtl?"right":"left";x.fillStyle=sub;const sx=rtl?bxA+barW-86:bxA+86;x.fillText(ss,sx,sy);
    x.fillStyle=sub;x.beginPath();x.arc(rtl?bxA+barW-50:bxA+50,sy-2,7,0,7);x.stroke()});x.restore()}
  // زر بحث بيومض
  if(t>tEnd+.2&&t<tGo+.2){x.fillStyle=ln;x.globalAlpha=.55*(1-Math.abs((t-(tEnd+.45))/.4));if(x.globalAlpha>0){rr(x,bxA,by-barH/2,barW,barH,barH/2);x.fill()}x.globalAlpha=1}
  // النتايج
  if(ph>.6){const a=sm((ph-.6)/.4);x.save();x.globalAlpha=a;const rx=bxA,rw=barW,y0=H*.08+barH/2+40;
   x.font="500 24px "+FONT;x.fillStyle=sub;x.textAlign=rtl?"right":"left";const ex=rtl?rx+rw:rx;x.fillText(p.resCount,ex,y0+10);
   let yy=y0+60;(p.results||[]).slice(0,4).forEach((r,i)=>{const ya=yy+(1-a)*30;
    x.font="500 22px "+FONT;x.fillStyle=sub;x.fillText(r.url,ex,ya);
    x.font="600 36px "+FONT;x.fillStyle=D?"#8ab4f8":"#1a0dab";x.fillText(r.title,ex,ya+44);
    x.font="500 25px "+FONT;x.fillStyle=fg;const ds=wrap(x,r.desc,rw);ds.slice(0,2).forEach((l,j)=>x.fillText(l,ex,ya+86+j*34));yy+=170});x.restore()}
  x.direction="ltr";
 }
 function renderFeed(x,p,t,W,H){
  const C=PLAT[p.platform]||PLAT.fb;x.fillStyle=p.bg||C.bg;x.fillRect(0,0,W,H);
  const items=(p.feed&&p.feed.length?p.feed:[{}]);let y=40-(+p.scroll||0);
  items.forEach((it,i)=>{const q=Object.assign({},p,it,{media:it.media!==undefined?it.media:(i===0?p.media:""),mediaTone:(p.mediaTone|0)+i});
   if(!it.media&&i>0)q.media="";
   const hh=renderPost(x,Object.assign({},q,{text:it.text||p.text}),t,W,H,{y:y,nobg:true,noMedia:!!(it.nomedia)});y+=hh+36});
 }
 function renderComments(x,p,t,W,H){
  const D=p.dark,bg=D?"#14161b":"#ffffff",fg=D?"#eceff4":"#1c1e21",sub=D?"#9aa0a6":"#65676b",rtl=p.dir!=="ltr";
  x.fillStyle=bg;x.fillRect(0,0,W,H);x.direction=rtl?"rtl":"ltr";x.textBaseline="alphabetic";
  const al=rtl?"right":"left",ax=rtl?W-50:50;
  const list=(p.comments_list||[]),gap=Math.max(.2,p.cGap||1);
  x.textAlign=al;x.fillStyle=fg;x.font="800 42px "+FONT;
  const shown=list.filter((c,i)=>t>=p.t0+i*gap).length;
  x.fillText((p.cTitle||"التعليقات")+"  ·  "+fmt((+p.comments||0)+shown),ax,80);
  x.strokeStyle=sub+"44";x.lineWidth=2;x.beginPath();x.moveTo(50,110);x.lineTo(W-50,110);x.stroke();
  let y=150;const C=PLAT[p.platform]||PLAT.fb;
  list.forEach((c,i)=>{const ti=p.t0+i*gap,a=clamp((t-ti)/.4);if(a<=0)return;
   const ind=c.reply?90:0,r=c.reply?30:38,cx=rtl?W-50-ind-r:50+ind+r;
   x.save();x.globalAlpha=sm(a);x.translate(0,(1-sm(a))*26);
   avatar(x,cx,y+r+4,r,{name:c.name},C);
   const tx=rtl?cx-r-20:cx+r+20,maxW=W-100-ind-r*2-30;
   x.font="600 36px "+FONT;const lines=wrap(x,c.text,maxW-40);const bh=lines.length*50+84;
   rr(x,rtl?tx-maxW:tx,y,maxW,bh,28);x.fillStyle=D?"#242830":"#f0f2f5";x.fill();
   x.textAlign=al;const px=rtl?tx-24:tx+24;
   x.fillStyle=fg;x.font="800 30px "+FONT;x.fillText(c.name,px,y+44);
   x.font="600 34px "+FONT;lines.forEach((l,j)=>x.fillText(l,px,y+44+j*50+48));
   const my=y+bh+34;x.fillStyle=sub;x.font="600 25px "+FONT;
   const lk=(+c.likes||0)*sm(clamp((t-ti-.3)/Math.max(.3,p.cLikeDur||1)));
   x.fillText((c.time||"الآن")+"   ·   رد   ·   "+fmt(lk)+" إعجاب",px,my);
   x.restore();y+=bh+66});
  x.direction="ltr";
 }

 /* ===== هيئة الديسكتوب العريضة ===== */
 function wideContent(W,H){const G=wideGeo(W,H);return {G,x:G.cardX,w:G.cardW,y:G.cardY,h:H-G.cardY-G.gap}}
 function drawWideShell(x,p,t,W,H,C,rtl){x.fillStyle=p.bg||C.bg;x.fillRect(0,0,W,H);drawSidebar(x,p,t,W,H,C,rtl);drawLeftNav(x,p,t,W,H,C,rtl);drawChrome(x,p,t,W,H,C,rtl)}

 /* ---- فيد عريض: عمود منشورات في نفس هيئة البوست العريض ---- */
 function renderWideFeed(x,p,t,W,H){
  const C=PLAT[p.platform]||PLAT.fb,rtl=p.dir!=="ltr",Q=wideContent(W,H);
  drawWideShell(x,p,t,W,H,C,rtl);
  const items=(p.feed&&p.feed.length?p.feed:[{}]);let y=Q.y-Math.round(+p.scroll||0);
  items.forEach((it,i)=>{
   const q=Object.assign({},p,it,{media:it.media!==undefined?it.media:(i===0?p.media:""),mediaTone:(p.mediaTone|0)+i});
   if(!it.media&&i>0)q.media="";
   const hh=renderPost(x,Object.assign({},q,{text:it.text||p.text}),t,W,H,{y:y,nobg:true,noMedia:!!it.nomedia,cw:Q.w,cx0:Q.x});
   y+=hh+Math.round(H*.03);
  });
 }

 /* ---- بحث عريض ---- */
 function searchWideGeo(W,H){
  const Q=wideContent(W,H),barH=Math.round(H*.062),barY=Q.y+Math.round(H*.015);
  return {Q,barH,barY,listY:barY+barH+Math.round(H*.055),
   fs:{q:Math.round(H*.026),sugg:Math.round(H*.021),count:Math.round(H*.019),url:Math.round(H*.017),title:Math.round(H*.028),desc:Math.round(H*.020)}};
 }
 function searchWideModel(p,t,W,H,wf){
  const S=searchWideGeo(W,H),Q=S.Q,D=p.dark,rtl=p.dir!=="ltr",al=rtl?"right":"left";
  const fg=D?"#eceff4":"#202124",sub=D?"#9aa0a6":"#5f6368";
  const q=String(p.query||""),n=q.length,cps=Math.max(1,+p.cps||9),t0=+p.t0||0;
  const typed=Math.min(n,Math.floor(Math.max(0,t-t0)*cps)),tEnd=t0+n/cps,tGo=tEnd+.6,ph=sm((t-tGo)/.55);
  const shown=[...q].slice(0,typed).join("");
  const suggOn=t>t0&&typed>0&&t<tGo,resA=ph>.6?sm((ph-.6)/.4):0;
  const ax=rtl?Q.x+Q.w:Q.x,pad=Math.round(Q.w*.045)+Math.round(H*.026),lh=Math.round(S.fs.desc*1.36);
  const texts=[];
  texts.push({k:"query",s:shown,ax:rtl?Q.x+Q.w-pad:Q.x+pad,base:S.barY+S.barH*.64,size:S.fs.q,color:fg,w:"600",al:al});
  if(suggOn)(p.sugg||[]).slice(0,3).forEach((s2,i)=>texts.push({k:"sugg"+(i+1),s:String(s2),ax,base:S.barY+S.barH+Math.round(H*.048)+i*Math.round(H*.040),size:S.fs.sugg,color:sub,w:"500",al:al}));
  if(resA>0){
   texts.push({k:"resCount",s:p.resCount||"",ax,base:S.listY,size:S.fs.count,color:sub,w:"500",al:al});
   let yy=S.listY+Math.round(H*.055);
   (p.results||[]).slice(0,4).forEach((r,i)=>{
    texts.push({k:"url"+(i+1),s:r.url||"",ax,base:yy,size:S.fs.url,color:sub,w:"500",al:al});
    texts.push({k:"title"+(i+1),s:r.title||"",ax,base:yy+Math.round(H*.042),size:S.fs.title,color:D?"#8ab4f8":"#1a0dab",w:"600",al:al});
    const dl=wf(S.fs.desc,"500",r.desc||"",Q.w).slice(0,2);
    dl.forEach((l,j)=>texts.push({k:"desc"+(i+1)+"_"+(j+1),s:l,ax,base:yy+Math.round(H*.042)+Math.round(H*.040)+j*lh,size:S.fs.desc,color:fg,w:"500",al:al}));
    yy+=Math.round(H*.042)+Math.round(H*.040)+dl.length*lh+Math.round(H*.034);
   });
   /* بحث ذو صلة: بيملا أسفل العمود بدل الفراغ */
   const relY=yy+Math.round(H*.02);
   if(relY<Q.y+Q.h-Math.round(H*.05)){
    texts.push({k:"relHeader",s:"بحث ذو صلة",ax,base:relY,size:S.fs.sugg,color:sub,w:"700",al:al});
    (p.sugg||[]).slice(0,3).forEach((s2,i)=>texts.push({k:"rel"+(i+1),s:String(s2),ax:rtl?Q.x+Q.w-Math.round(H*.020):Q.x+Math.round(H*.020),
     base:relY+Math.round(H*.038)*(i+1),size:S.fs.sugg,color:D?"#8ab4f8":"#1a0dab",w:"500",al:al}));
   }
  }
  return {S,Q,D,rtl,al,fg,sub,ax,texts,resA,ph,suggOn,shown,tGo,tEnd,typed,n};
 }
 function drawSearchWideBox(x,p,t,M){
  const S=M.S,Q=M.Q,D=M.D,ln=D?"#3c4043":"#dfe1e5",sub=M.sub;
  x.save();x.shadowColor=D?"#0008":"#0000002a";x.shadowBlur=18;x.shadowOffsetY=4;
  rr(x,Q.x,S.barY,S.Q.w,S.barH,S.barH/2);x.fillStyle=D?"#2a2d33":"#fff";x.fill();x.restore();
  x.strokeStyle=ln;x.lineWidth=2;rr(x,Q.x,S.barY,Q.w,S.barH,S.barH/2);x.stroke();
  const mx=M.rtl?Q.x+Q.w-Math.round(Q.w*.045):Q.x+Math.round(Q.w*.045);
  x.strokeStyle=sub;x.lineWidth=4;x.beginPath();x.arc(mx,S.barY+S.barH/2-3,11,0,7);x.stroke();x.beginPath();x.moveTo(mx+8,S.barY+S.barH/2+5);x.lineTo(mx+17,S.barY+S.barH/2+14);x.stroke();
  if(M.suggOn){const S2=(p.sugg||[]).slice(0,3),sh=S2.length*Math.round(S.Q.h*.04)+16,top=S.barY+S.barH+Math.round(S.Q.h*.008);
   x.save();x.globalAlpha=sm((t-(+p.t0||0))/.25);x.shadowColor=D?"#0008":"#0000002a";x.shadowBlur=18;
   rr(x,Q.x,top,Q.w,sh,20);x.fillStyle=D?"#2a2d33":"#fff";x.fill();x.restore()}
 }
 function renderWideSearch(x,p,t,W,H){
  const C=PLAT[p.platform]||PLAT.fb,rtl=p.dir!=="ltr",bgc=p.dark?"#16181d":"#ffffff";
  const wf=(size,weight,str,maxW)=>{x.font=weight+" "+size+"px "+FONT;return wrap(x,str,maxW)};
  const M=searchWideModel(p,t,W,H,wf);
  drawWideShell(x,Object.assign({},p,{query:"",bg:bgc}),t,W,H,C,rtl);
  drawSearchWideBox(x,p,t,M);
  x.direction=rtl?"rtl":"ltr";x.textBaseline="alphabetic";
  x.save();x.globalAlpha=M.resA>0?1:1;
  M.texts.forEach(T=>{
   x.textAlign=T.al==="center"?"center":(T.al==="right"?"right":"left");x.fillStyle=T.color;x.font=T.w+" "+T.size+"px "+FONT;
   const a=T.k.indexOf("desc")===0?M.resA:(T.k.indexOf("sugg")===0?1:(T.k==="query"?1:M.resA));
   x.globalAlpha=a;x.fillText(T.s,T.ax,T.base);
  });
  x.restore();x.globalAlpha=1;x.direction="ltr";
 }

 /* ---- تعليقات عريضة ---- */
 function commentsWideGeo(W,H){
  const Q=wideContent(W,H);
  return {Q,headY:Q.y+Math.round(H*.045),listY:Q.y+Math.round(H*.105),
   fs:{head:Math.round(H*.030),name:Math.round(H*.021),text:Math.round(H*.022),meta:Math.round(H*.017)},
   av:Math.round(H*.026)};
 }
 function commentsWideModel(p,t,W,H,wf){
  const S=commentsWideGeo(W,H),Q=S.Q,D=p.dark,rtl=p.dir!=="ltr",al=rtl?"right":"left";
  const fg=D?"#eceff4":"#1c1e21",sub=D?"#9aa0a6":"#65676b";
  const list=(p.comments_list||[]),gap=Math.max(.2,+p.cGap||1),t0=+p.t0||0,lh=Math.round(S.fs.text*1.42);
  const texts=[],bubbles=[],avatars=[];
  texts.push({k:"header",s:(p.cTitle||"التعليقات")+"  ·  "+fmt((+p.comments||0)+list.length),ax:rtl?Q.x+Q.w:Q.x,base:S.headY,size:S.fs.head,color:fg,w:"800",al:al,a:1});
  let y=S.listY;
  list.forEach((cm,i)=>{
   const ti=t0+i*gap,a=clamp((t-ti)/.35);if(a<=0)return;
   const ind=cm.reply?Math.round(H*.03):0,r=cm.reply?Math.round(S.av*.78):S.av;
   const avX=rtl?Q.x+Q.w-ind-r:Q.x+ind+r;
   const tx=rtl?avX-r-Math.round(H*.018):avX+r+Math.round(H*.018);
   const maxW=Q.w-ind-r*2-Math.round(H*.05);
   const lines=wf(S.fs.text,"600",cm.text||"",maxW-24);
   const bh=lines.length*lh+Math.round(H*.050);
   bubbles.push({x:rtl?tx-maxW:tx,y:y-6,w:maxW,h:bh,r:Math.round(H*.020),a:sm(a),D});
   avatars.push({x:avX,y:y+r,r,a:sm(a),name:cm.name});
   texts.push({k:"cname"+(i+1),s:cm.name||"",ax:rtl?tx-12:tx+12,base:y+Math.round(S.fs.name*1.05),size:S.fs.name,color:fg,w:"800",al:al,a});
   lines.forEach((l,j)=>texts.push({k:"ctext"+(i+1)+"_"+(j+1),s:l,ax:rtl?tx-12:tx+12,base:y+Math.round(S.fs.name*1.05)+Math.round(S.fs.text*1.25)+j*lh,size:S.fs.text,color:fg,w:"600",al:al,a}));
   texts.push({k:"cmeta"+(i+1),s:(cm.time||"الآن")+"   ·   رد   ·   "+fmt(+cm.likes||0)+" إعجاب",ax:rtl?tx-12:tx+12,base:y+bh+Math.round(S.fs.meta*1.1),size:S.fs.meta,color:sub,w:"600",al:al,a});
   y+=bh+Math.round(H*.028);
  });
  const compH=Math.round(H*.078),compY=Q.y+Q.h-compH,comp={y:compY,h:compH,r:Math.round(compH/2),on:y<compY-Math.round(H*.03)};
  if(comp.on){
   const g1=Math.round(H*.016),avR=Math.round(S.av*.86),btnW=Math.round(Q.w*.15);
   const avX=rtl?Q.x+Q.w-avR:Q.x+avR;
   const btnX=rtl?Q.x:Q.x+Q.w-btnW;
   const inX=rtl?Q.x+btnW+g1:Q.x+avR*2+g1;
   const inW=Q.w-btnW-avR*2-g1*2;
   comp.avX=avX;comp.avY=compY+compH/2;comp.avR=avR;comp.inX=inX;comp.inW=inW;comp.btnX=btnX;comp.btnW=btnW;
   texts.push({k:"composerHint",s:"اكتب تعليقاً…",ax:rtl?inX+inW-g1:inX+g1,base:compY+compH*.60,size:Math.round(H*.021),color:sub,w:"500",al:al,a:1});
   texts.push({k:"composerBtn",s:"نشر",ax:btnX+btnW/2,base:compY+compH*.60,size:Math.round(H*.020),color:"#ffffff",w:"700",al:"center",a:1});
  }
  return {S,Q,D,rtl,al,fg,sub,texts,bubbles,avatars,comp,C2:PLAT[p.platform]||PLAT.fb,p};
 }
 function drawCommentsWide(x,p,t,M){
  const C=PLAT[p.platform]||PLAT.fb;
  if(M.comp&&M.comp.on){const c2=M.comp,D=M.D;
   avatar(x,c2.avX,c2.avY,c2.avR,{name:p.name},C);
   rr(x,c2.inX,c2.y,c2.inW,c2.h,c2.r);x.fillStyle=D?"#242830":"#f0f2f5";x.fill();
   rr(x,c2.btnX,c2.y,c2.btnW,c2.h,c2.r);x.fillStyle=(C.acc||"#2f6fe4");x.fill();}
  M.bubbles.forEach(b=>{x.save();x.globalAlpha=b.a;rr(x,b.x,b.y,b.w,b.h,b.r);x.fillStyle=b.D?"#242830":"#f0f2f5";x.fill();x.restore()});
  M.avatars.forEach(a=>{x.save();x.globalAlpha=a.a;avatar(x,a.x,a.y,a.r,{name:a.name},C);x.restore()});
  M.texts.forEach(T=>{x.save();x.globalAlpha=T.a==null?1:T.a;x.textAlign=T.al==="center"?"center":(T.al==="right"?"right":"left");
   x.fillStyle=T.color;x.font=T.w+" "+T.size+"px "+FONT;x.textBaseline="alphabetic";x.fillText(T.s,T.ax,T.base);x.restore()});
 }
 function renderWideComments(x,p,t,W,H){
  const C=PLAT[p.platform]||PLAT.fb,rtl=p.dir!=="ltr",D=p.dark;
  const wf=(size,weight,str,maxW)=>{x.font=weight+" "+size+"px "+FONT;return wrap(x,str,maxW)};
  const M=commentsWideModel(p,t,W,H,wf);
  drawWideShell(x,Object.assign({},p,{bg:D?"#14161b":"#ffffff"}),t,W,H,C,rtl);
  x.direction=rtl?"rtl":"ltr";
  const Q=M.Q;x.strokeStyle=(D?"#3a3f46":"#d8dbe0");x.lineWidth=2;x.beginPath();x.moveTo(Q.x,M.S.headY+Math.round(H*.022));x.lineTo(Q.x+Q.w,M.S.headY+Math.round(H*.022));x.stroke();
  drawCommentsWide(x,p,t,M);
  x.direction="ltr";
 }

 /* ---- مكالمة عريضة: نافذة عمودية بنسبة ٩:١٦ جوّه هيئة الديسكتوب ---- */
 function callWideGeo(W,H){
  const Q=wideContent(W,H);
  let ph=Math.round(Q.h*.99),pw=Math.round(ph*9/16);
  if(pw>Q.w){pw=Q.w;ph=Math.round(pw*16/9)}
  return {Q,pw,ph,px:Q.x+Math.round((Q.w-pw)/2),py:Q.y+Math.round((Q.h-ph)/2),s:pw/1080};
 }
 function callWideTexts(p,t,G){
  const {px,py,pw,ph,s}=G,acc=+p.acceptAt>0&&t>=+p.acceptAt,tt=acc?t-+p.acceptAt:0;
  const X=v=>px+v*s,Y=v=>py+v*s,out=[];
  out.push({k:"label",s:acc?"جاري المكالمة":(p.callLabel||"مكالمة واردة"),ax:X(540),base:Y(1920*.16+38*.36),size:Math.round(38*s),color:"#ffffff",w:"600",al:"center",a:1});
  out.push({k:"callName",s:p.callName||"",ax:X(540),base:Y(1920*.56+74*.36),size:Math.round(74*s),color:"#ffffff",w:"800",al:"center",a:1});
  out.push({k:"callNumber",s:p.callNumber||"",ax:X(540),base:Y(1920*.61+54*.36),size:Math.round(54*s),color:"#ffffff",w:"600",al:"center",a:1});
  if(acc){const sec=Math.floor(tt),mm=String(Math.floor(sec/60)).padStart(2,"0"),ss=String(sec%60).padStart(2,"0");
   out.push({k:"timer",s:mm+":"+ss,ax:X(540),base:Y(1920*.67+56*.36),size:Math.round(56*s),color:"#7dffb0",w:"700",al:"center",a:1})}
  if(!acc){
   out.push({k:"lbl_decline",s:"رفض",ax:X(1080*.28),base:Y(1920*.84+96+46+30*.36),size:Math.round(30*s),color:"#ffffff",w:"600",al:"center",a:1});
   out.push({k:"lbl_answer",s:"رد",ax:X(1080*.72),base:Y(1920*.84+96+46+30*.36),size:Math.round(30*s),color:"#ffffff",w:"600",al:"center",a:1});
  }
  return out;
 }
 function drawCallWidePanel(x,p,t,G){
  const {px,py,pw,ph,s}=G,acc=+p.acceptAt>0&&t>=+p.acceptAt,rad=Math.round(pw*.055);
  x.save();rr(x,px,py,pw,ph,rad);x.clip();
  const g=x.createLinearGradient(0,py,0,py+ph);g.addColorStop(0,"#1c2340");g.addColorStop(1,"#0a0d1a");x.fillStyle=g;x.fillRect(px,py,pw,ph);
  const cx=px+pw/2,cy=py+ph*.36,r=170*s;
  if(!acc)for(let i=0;i<3;i++){const q=((t*.9+i/3)%1);x.strokeStyle="#6c8cff";x.globalAlpha=(1-q)*.55;x.lineWidth=Math.max(2,6*s);x.beginPath();x.arc(cx,cy,r+20*s+q*190*s,0,7);x.stroke()}
  x.globalAlpha=1;
  const ag=x.createLinearGradient(cx-r,cy-r,cx+r,cy+r);ag.addColorStop(0,"#6c8cff");ag.addColorStop(1,"#ff7ab6");x.fillStyle=ag;x.beginPath();x.arc(cx,cy,r,0,7);x.fill();
  x.fillStyle="#fff";x.font="800 "+Math.round(170*s)+"px "+FONT;x.textAlign="center";x.textBaseline="middle";x.fillText((p.callName||"?").trim().charAt(0),cx,cy+10*s);
  const by=py+ph*.84,br=96*s,wig=acc?0:Math.sin(t*10)*7*s*(Math.sin(t*2)>0?1:0);
  const bt=(bx,col,decline)=>{x.fillStyle=col;x.beginPath();x.arc(bx,by,br,0,7);x.fill();x.save();x.translate(bx,by);x.rotate(decline?2.36:0);x.fillStyle="#fff";
   const P2b=new Path2D("M-30 -34 Q-40 -34 -38 -20 Q-26 24 20 36 Q34 38 34 28 L34 14 Q34 8 28 6 L12 2 Q6 0 2 6 L-2 10 Q-16 4 -22 -10 L-18 -14 Q-14 -18 -16 -24 L-20 -36 Q-22 -38 -30 -34Z");x.scale(1.15*s,1.15*s);x.fill(P2b);x.restore()};
  if(acc)bt(cx,"#ee3a5b",true);else{bt(px+pw*.28,"#ee3a5b",true);bt(px+pw*.72+wig,"#2fbf6b",false)}
  x.restore();
  x.strokeStyle="#ffffff26";x.lineWidth=2;rr(x,px,py,pw,ph,rad);x.stroke();
 }
 function renderWideCall(x,p,t,W,H){
  const C=PLAT[p.platform]||PLAT.fb,rtl=p.dir!=="ltr",G=callWideGeo(W,H);
  drawWideShell(x,p,t,W,H,C,rtl);
  drawCallWidePanel(x,p,t,G);
  x.textAlign="center";x.textBaseline="alphabetic";
  callWideTexts(p,t,G).forEach(T=>{x.fillStyle=T.color;x.font=T.w+" "+T.size+"px "+FONT;x.textAlign=T.al==="center"?"center":(T.al==="right"?"right":"left");x.fillText(T.s,T.ax,T.base)});
  x.direction="ltr";
 }

 function renderCall(x,p,t,W,H){
  const rtl=p.dir!=="ltr";x.direction=rtl?"rtl":"ltr";
  const g=x.createLinearGradient(0,0,0,H);g.addColorStop(0,"#1c2340");g.addColorStop(1,"#0a0d1a");x.fillStyle=g;x.fillRect(0,0,W,H);
  const acc=p.acceptAt>0&&t>=p.acceptAt,tt=acc?t-p.acceptAt:0;
  x.textAlign="center";x.textBaseline="middle";
  x.fillStyle="#ffffffaa";x.font="600 38px "+FONT;x.fillText(acc?"جاري المكالمة":(p.callLabel||"مكالمة واردة"),W/2,H*.16);
  const cx=W/2,cy=H*.36,r=170;
  if(!acc)for(let i=0;i<3;i++){const ph=((t*.9+i/3)%1);x.strokeStyle="#6c8cff";x.globalAlpha=(1-ph)*.55;x.lineWidth=6;x.beginPath();x.arc(cx,cy,r+20+ph*190,0,7);x.stroke()}
  x.globalAlpha=1;
  const ag=x.createLinearGradient(cx-r,cy-r,cx+r,cy+r);ag.addColorStop(0,"#6c8cff");ag.addColorStop(1,"#ff7ab6");x.fillStyle=ag;x.beginPath();x.arc(cx,cy,r,0,7);x.fill();
  x.fillStyle="#fff";x.font="800 170px "+FONT;x.fillText((p.callName||"?").trim().charAt(0),cx,cy+10);
  x.font="800 74px "+FONT;x.fillText(p.callName||"",W/2,H*.56);
  x.fillStyle="#ffffffcc";x.direction="ltr";x.font="600 54px system-ui,sans-serif";x.fillText(p.callNumber||"",W/2,H*.61);x.direction=rtl?"rtl":"ltr";
  if(acc){const sec=Math.floor(tt),mm=String(Math.floor(sec/60)).padStart(2,"0"),ss=String(sec%60).padStart(2,"0");
   x.fillStyle="#7dffb0";x.font="700 56px system-ui,sans-serif";x.fillText(mm+":"+ss,W/2,H*.67)}
  const by=H*.84,br=96,wig=acc?0:Math.sin(t*10)*7*(Math.sin(t*2)>0?1:0);
  const bt=(bx,col,decline)=>{x.fillStyle=col;x.beginPath();x.arc(bx,by,br,0,7);x.fill();x.save();x.translate(bx,by);x.rotate(decline?2.36:0);x.fillStyle="#fff";
   const p2=new Path2D("M-30 -34 Q-40 -34 -38 -20 Q-26 24 20 36 Q34 38 34 28 L34 14 Q34 8 28 6 L12 2 Q6 0 2 6 L-2 10 Q-16 4 -22 -10 L-18 -14 Q-14 -18 -16 -24 L-20 -36 Q-22 -38 -30 -34Z");x.scale(1.15,1.15);x.fill(p2);x.restore()};
  if(acc)bt(W/2,"#ee3a5b",true);else{bt(W*.28,"#ee3a5b",true);bt(W*.72+wig,"#2fbf6b",false);
   x.fillStyle="#ffffff99";x.font="600 30px "+FONT;x.fillText("رفض",W*.28,by+br+46);x.fillText("رد",W*.72,by+br+46)}
  x.direction="ltr";
 }

 /* ===== خطة الطبقات (لمشروع كامتازيا بطبقات): كل عنصر باين = طبقة =====
    بيرجّع قايمة عناصر بإحداثيات كانفس الأداة: {type:'paint'|'text', ...}
    paint = صورة متلفّقة (شكل/أيقونة/أفاتار)، text = كليب نص قابل للتعديل في كمتازيا. */
 const MCTX=(()=>{const c=document.createElement("canvas");c.width=c.height=16;return c.getContext("2d")})();
 const mtw=(str,size,weight)=>{MCTX.font=(weight||"600")+" "+size+"px "+FONT;return MCTX.measureText(String(str==null?"":str)).width};
 const mwrap=(str,size,weight,maxW)=>{MCTX.font=(weight||"600")+" "+size+"px "+FONT;return wrap(MCTX,str,maxW)};

 function layersRaw(p,t,W,H){
  const out=[];
  const P=(name,x,y,w,h,fn,t0,t1)=>out.push({type:"paint",name,x,y,w,h,paint:fn,t0:t0||0,t1:t1==null?null:t1});
  const TX=(name,str,ax_,base,size,color,weight,align,t0,t1)=>{
   const w=Math.ceil(mtw(str,size,weight))+8,h=Math.ceil(size*1.42);
   const cx=align==="center"?ax_:(align==="right"?ax_-w/2:ax_+w/2);
   out.push({type:"text",name,text:String(str==null?"":str),cx,cy:base-size*.36,ax:ax_,base:base,w,h,size,color,weight:weight||"600",align:align||"left",t0:t0||0,t1:t1==null?null:t1});
  };

  const post=(q,opt,toff)=>{
   opt=opt||{};toff=toff||0;
   const C2=PLAT[q.platform]||PLAT.fb,rtl2=q.dir!=="ltr";
   const cw=opt.cw||(W-120),cx0=opt.cx0!=null?opt.cx0:(opt.cw?Math.round((W-cw)/2):60),pad=36,al=rtl2?"right":"left",axx=rtl2?cx0+cw-pad:cx0+pad,inner=cw-pad*2;
   const lines=mwrap(q.text,38,"600",inner);
   const hHead=118,hText=lines.length*56+24;
   const mediaH=Math.round(inner*(q.platform==="ig"?.78:.62));
   const hMedia=opt.noMedia?0:mediaH+20,hStats=C2.order.includes("stats")?64:0,hBar=96;
   const used={head:hHead,text:hText,media:hMedia,stats:hStats,bar:hBar};
   const total=pad+C2.order.reduce((s,k)=>s+used[k],0)+pad*.4;
   const cy0=opt.y!=null?opt.y:Math.max(40,(H-total)/2);
   if(!opt.nobg)P("bg",0,0,W,H,c=>{c.fillStyle=q.bg||C2.bg;c.fillRect(0,0,W,H)},toff);
   const MG=64;
   P("card",cx0-MG,cy0-MG,cw+MG*2,total+MG*2,c=>{c.save();c.shadowColor="#0000003a";c.shadowBlur=40;c.shadowOffsetY=12;rr(c,cx0,cy0,cw,total,34);c.fillStyle=C2.card;c.fill();c.restore()},toff);
   let y=cy0+pad*.6;
   for(const part of C2.order){
    const Y=y;
    if(part==="head"){
     const r=40,cxA=rtl2?cx0+cw-pad-r:cx0+pad+r,cyA=y+hHead/2;
     P("avatar",cx0-14,y-16,cw+28,hHead+32,c=>{
      avatar(c,cxA,cyA,r,q,C2);
      if(q.verified){const nw=mtw(q.name,36,"800"),tx0=rtl2?cxA-r-20:cxA+r+20,vx=rtl2?tx0-nw-24:tx0+nw+24;
       c.fillStyle=C2.acc;c.beginPath();c.arc(vx,cyA-14,13,0,7);c.fill();c.strokeStyle="#fff";c.lineWidth=3;c.beginPath();c.moveTo(vx-6,cyA-14);c.lineTo(vx-1,cyA-8);c.lineTo(vx+7,cyA-20);c.stroke()}
      for(let i=0;i<3;i++){c.fillStyle=C2.sub;c.beginPath();c.arc(rtl2?cx0+pad+10+i*16:cx0+cw-pad-10-i*16,cyA,4,0,7);c.fill()}
     },toff);
     const tx=rtl2?cxA-r-20:cxA+r+20;
     TX("name",q.name,tx,cyA-4,36,C2.fg,"800",al,toff);
     TX("sub",(q.platform==="x"||q.platform==="tt"?q.handle+" · ":"")+q.time,tx,cyA+34,27,C2.sub,"600",al,toff);
    }else if(part==="text"){
     lines.forEach((l,i)=>TX("text"+(i+1),l,axx,y+12+(i+1)*56-14,38,C2.fg,"600",al,toff));
    }else if(part==="media"){
     if(!opt.noMedia){
      const mx=cx0+pad,my=y+4,im=img(q.media),tone=q.mediaTone|0;
      P("media",mx,my,inner,mediaH,c=>{c.save();rr(c,mx,my,inner,mediaH,q.platform==="ig"?0:22);c.clip();
       if(im){const s=Math.max(inner/im.width,mediaH/im.height),dw=im.width*s,dh=im.height*s;c.drawImage(im,mx+(inner-dw)/2,my+(mediaH-dh)/2,dw,dh)}
       else placeholder(c,mx,my,inner,mediaH,tone);
       c.restore()},toff);
     }
    }else if(part==="stats"){
     const L=q.platform==="ig"?fmt(q.likes)+" إعجاب":fmt(q.likes)+"  ·  "+fmt(q.comments)+" تعليق  ·  "+fmt(q.shares)+" مشاركة";
     TX("stats",L,axx,y+hStats/2+28*.36,28,C2.sub,"600",al,toff);
    }else if(part==="bar"){
     const n=C2.act.length,bw=inner/n;
     P("baricons",cx0+pad-80,y-8,inner+160,hBar+16,c=>{
      c.strokeStyle=C2.sub+"55";c.lineWidth=2;
      if(q.platform!=="ig"&&q.platform!=="tt"){c.beginPath();c.moveTo(cx0+pad,Y+4);c.lineTo(cx0+cw-pad,Y+4);c.stroke()}
      C2.act.forEach((a2,i)=>{const bx=cx0+pad+bw*(rtl2?n-1-i:i)+bw/2,by=Y+hBar/2+4;
       const active=(a2[0]==="heart"||a2[0]==="like");
       const col=active?(a2[0]==="heart"?"#ee3a5b":C2.acc):C2.sub;
       const withNum=q.platform==="x"||q.platform==="tt";
       const val=a2[0]==="heart"||a2[0]==="like"?q.likes:a2[0]==="comment"?q.comments:a2[0]==="eye"?q.likes*7:q.shares;
       const lab=a2[1]||(withNum?fmt(val):"");
       ic(c,a2[0],lab?(rtl2?bx+30:bx-30):bx,by,46*(a2[0]==="heart"?1.08:1),col,active)})},toff);
     C2.act.forEach((a2,i)=>{const bx=cx0+pad+bw*(rtl2?n-1-i:i)+bw/2,by=y+hBar/2+4;
      const withNum=q.platform==="x"||q.platform==="tt";
      const val=a2[0]==="heart"||a2[0]==="like"?q.likes:a2[0]==="comment"?q.comments:a2[0]==="eye"?q.likes*7:q.shares;
      const lab=a2[1]||(withNum?fmt(val):"");
      if(lab){const active=(a2[0]==="heart"||a2[0]==="like"),col=active?(a2[0]==="heart"?"#ee3a5b":C2.acc):C2.sub;
       TX("act"+(i+1),lab,rtl2?bx-34:bx+34,by+1+26*.36,26,col,"700","center",toff)}});
    }
    y+=used[part];
   }
   return total;
  };

  if(W/H<1.4&&p.kind==="feed"){
   P("bg",0,0,W,H,c=>{c.fillStyle=p.bg||(PLAT[p.platform]||PLAT.fb).bg;c.fillRect(0,0,W,H)},0);
   const items=(p.feed&&p.feed.length?p.feed:[{}]);let y=40-(+p.scroll||0);
   items.forEach((it,i)=>{
    const q=Object.assign({},p,it,{media:it.media!==undefined?it.media:(i===0?p.media:""),mediaTone:(p.mediaTone|0)+i});
    if(!it.media&&i>0)q.media="";
    y+=post(q,{y:y,nobg:true,noMedia:!!it.nomedia},0)+36;
   });
  }else if(W/H<1.4&&p.kind==="comments"){
   const D=p.dark,bg=D?"#14161b":"#ffffff",fg=D?"#eceff4":"#1c1e21",sub=D?"#9aa0a6":"#65676b",rtlC=p.dir!=="ltr";
   const al=rtlC?"right":"left",axx=rtlC?W-50:50,C2=PLAT[p.platform]||PLAT.fb;
   const list=(p.comments_list||[]),gap=Math.max(.2,p.cGap||1);
   P("bg",0,0,W,H,c=>{c.fillStyle=bg;c.fillRect(0,0,W,H)},0);
   TX("header",(p.cTitle||"التعليقات")+"  ·  "+fmt((+p.comments||0)+list.length),axx,80,42,fg,"800",al,0);
   P("divider",40,102,W-80,14,c=>{c.strokeStyle=sub+"44";c.lineWidth=2;c.beginPath();c.moveTo(50,110);c.lineTo(W-50,110);c.stroke()},0);
   let y=150;
   list.forEach((cm,i)=>{
    const Y=y;
    const ti=Math.max(0,(+p.t0||0)+i*gap),ind=cm.reply?90:0,r=cm.reply?30:38;
    const cx=rtlC?W-50-ind-r:50+ind+r,tx=rtlC?cx-r-20:cx+r+20,maxW=W-100-ind-r*2-30;
    const lines=mwrap(cm.text,34,"600",maxW-40),bh=lines.length*50+84;
    P("bubble"+(i+1),rtlC?tx-maxW-6:tx-6,Y-6,maxW+12,bh+12,c=>{rr(c,rtlC?tx-maxW:tx,Y,maxW,bh,28);c.fillStyle=D?"#242830":"#f0f2f5";c.fill()},ti);
    P("av"+(i+1),cx-r-10,Y+r-6,r*2+20,r*2+20,c=>{avatar(c,cx,Y+r+4,r,{name:cm.name},C2)},ti);
    const px=rtlC?tx-24:tx+24;
    TX("cname"+(i+1),cm.name,px,y+44,30,fg,"800",al,ti);
    lines.forEach((l,j)=>TX("ctxt"+(i+1)+"_"+(j+1),l,px,y+44+j*50+48,34,fg,"600",al,ti));
    TX("cmeta"+(i+1),(cm.time||"الآن")+"   ·   رد   ·   "+fmt(+cm.likes||0)+" إعجاب",px,y+bh+34,25,sub,"600",al,ti);
    y+=bh+66;
   });
  }else if(W/H<1.4&&p.kind==="call"){
   const rtlK=p.dir!=="ltr",acc=(+p.acceptAt>0?+p.acceptAt:null);
   P("bg",0,0,W,H,c=>{const g=c.createLinearGradient(0,0,0,H);g.addColorStop(0,"#1c2340");g.addColorStop(1,"#0a0d1a");c.fillStyle=g;c.fillRect(0,0,W,H)},0);
   TX("label_ring",(p.callLabel||"مكالمة واردة"),W/2,H*.16+38*.36,38,"#ffffff","600","center",0,acc);
   if(acc!=null)TX("label_call","جاري المكالمة",W/2,H*.16+38*.36,38,"#ffffff","600","center",acc);
   const cx=W/2,cy=H*.36,r=170;
   if(acc==null){
    P("rings",cx-r-220,cy-r-220,(r+220)*2,(r+220)*2,c=>{
     for(let i=0;i<3;i++){const ph=((t*.9+i/3)%1);c.strokeStyle="#6c8cff";c.globalAlpha=(1-ph)*.55;c.lineWidth=6;c.beginPath();c.arc(cx,cy,r+20+ph*190,0,7);c.stroke()}
     c.globalAlpha=1},0);
   }
   P("avatar",cx-r-10,cy-r-10,r*2+20,r*2+20,c=>{
    const ag=c.createLinearGradient(cx-r,cy-r,cx+r,cy+r);ag.addColorStop(0,"#6c8cff");ag.addColorStop(1,"#ff7ab6");c.fillStyle=ag;c.beginPath();c.arc(cx,cy,r,0,7);c.fill();
    c.fillStyle="#fff";c.textAlign="center";c.textBaseline="middle";c.font="800 170px "+FONT;c.fillText((p.callName||"?").trim().charAt(0),cx,cy+10)},0);
   TX("callName",p.callName||"",W/2,H*.56+74*.36,74,"#ffffff","800","center",0);
   TX("callNumber",p.callNumber||"",W/2,H*.61+54*.36,54,"#ffffffcc","600","center",0);
   if(acc!=null){
    const sec=Math.max(0,Math.floor((t||0)-acc)),mm=String(Math.floor(sec/60)).padStart(2,"0"),ss=String(sec%60).padStart(2,"0");
    TX("timer",mm+":"+ss,W/2,H*.67+56*.36,56,"#7dffb0","700","center",acc);
   }
   const by=H*.84,br=96;
   P("buttons",0,by-br-30,W,2*br+90,c=>{
    const bt=(bx,col,decline)=>{c.fillStyle=col;c.beginPath();c.arc(bx,by,br,0,7);c.fill();c.save();c.translate(bx,by);c.rotate(decline?2.36:0);c.fillStyle="#fff";
     const p2=new Path2D("M-30 -34 Q-40 -34 -38 -20 Q-26 24 20 36 Q34 38 34 28 L34 14 Q34 8 28 6 L12 2 Q6 0 2 6 L-2 10 Q-16 4 -22 -10 L-18 -14 Q-14 -18 -16 -24 L-20 -36 Q-22 -38 -30 -34Z");c.scale(1.15,1.15);c.fill(p2);c.restore()};
    if(acc!=null)bt(W/2,"#ee3a5b",true);else{bt(W*.28,"#ee3a5b",true);bt(W*.72,"#2fbf6b",false)}},acc==null?0:acc);
   if(acc==null){
    TX("lbl_decline","رفض",W*.28,by+br+46+30*.36,30,"#ffffff","600","center",0);
    TX("lbl_answer","رد",W*.72,by+br+46+30*.36,30,"#ffffff","600","center",0);
   }
  }else if(W/H<1.4&&p.kind==="search"){
   const D=p.dark,bg=D?"#16181d":"#ffffff",fg=D?"#eceff4":"#202124",sub=D?"#9aa0a6":"#5f6368",ln=D?"#3c4043":"#dfe1e5",rtlS=p.dir!=="ltr";
   const barW=Math.min(W*.62,900),barH=64,bx=(W-barW)/2,bxA=bx+(rtlS?-W*.06:W*.04),by=H*.08;
   const q=String(p.query||"");
   P("bg",0,0,W,H,c=>{c.fillStyle=bg;c.fillRect(0,0,W,H)},0);
   const wsz=40,ww=mtw(p.engine||"بحث",wsz,"800"),wmX=rtlS?W-80-ww:80;
   TX("engine",p.engine||"بحث",rtlS?wmX+ww:wmX,H*.08+wsz*.36,wsz,"#4c8bf5","800",rtlS?"right":"left",0);
   P("bar",bxA-40,by-barH/2-10,barW+80,barH+20,c=>{c.save();c.shadowColor=D?"#0008":"#0000002a";c.shadowBlur=18;c.shadowOffsetY=4;rr(c,bxA,by-barH/2,barW,barH,barH/2);c.fillStyle=D?"#2a2d33":"#fff";c.fill();c.restore();
    c.strokeStyle=ln;c.lineWidth=2;rr(c,bxA,by-barH/2,barW,barH,barH/2);c.stroke();
    c.strokeStyle=sub;c.lineWidth=3;c.beginPath();c.arc(rtlS?bxA+barW-56:bxA+56,by-4,13,0,7);c.stroke();c.beginPath();c.moveTo(rtlS?bxA+barW-47:bxA+65,by+6);c.lineTo(rtlS?bxA+barW-38:bxA+74,by+16);c.stroke()},0);
   TX("query",q,rtlS?bxA+barW-86:bxA+86,by+2+30*.36,30,fg,"600",rtlS?"right":"left",0);
   const rx=bxA,rw=barW,y0=by+barH/2+40,ex=rtlS?rx+rw:rx;
   TX("resCount",p.resCount||"",ex,y0+10+24*.36,24,sub,"500",rtlS?"right":"left",0);
   let yy=y0+60;
   (p.results||[]).slice(0,4).forEach((r,i)=>{
    TX("url"+(i+1),r.url||"",ex,yy+22*.36,22,sub,"500",rtlS?"right":"left",0);
    TX("title"+(i+1),r.title||"",ex,yy+44+36*.36,36,D?"#8ab4f8":"#1a0dab","600",rtlS?"right":"left",0);
    const ds=mwrap(r.desc,25,"500",rw);
    ds.slice(0,2).forEach((l,j)=>TX("desc"+(i+1)+"_"+(j+1),l,ex,yy+86+j*34+25*.36,25,fg,"500",rtlS?"right":"left",0));
    yy+=170;
   });
  }else if(W/H>=1.4&&p.kind==="post"){
   const C2=PLAT[p.platform]||PLAT.fb,rtl2=p.dir!=="ltr",G=wideGeo(W,H);
   P("bg",0,0,W,H,c=>{c.fillStyle=p.bg||C2.bg;c.fillRect(0,0,W,H)},0);
   P("sidebar",0,0,W,H,c=>{c.fillStyle=p.bg||C2.bg;c.fillRect(0,0,W,H);drawSidebar(c,p,t,W,H,C2,rtl2)},0);
   P("leftnav",0,0,W,H,c=>{c.fillStyle=p.bg||C2.bg;c.fillRect(0,0,W,H);drawSidebar(c,p,t,W,H,C2,rtl2);drawLeftNav(c,p,t,W,H,C2,rtl2)},0);
   post(p,{nobg:true,y:G.cardY,cw:G.cardW,cx0:G.cardX},0);
   let meas=Math.round(H*.79);try{const mc=document.createElement("canvas");mc.width=64;mc.height=64;const mh=renderPost(mc.getContext("2d"),Object.assign({},p),t,W,H,{nobg:true,y:G.cardY,cw:G.cardW,cx0:G.cardX});if(mh>0)meas=G.cardY+mh+G.gap}catch(e){}
   P("nextpost",0,0,W,H,c=>drawTeaser(c,p,t,W,H,C2,rtl2,meas),0);
   P("chrome",0,0,W,H,c=>drawChrome(c,p,t,W,H,C2,rtl2),0);
  }else if(W/H>=1.4&&p.kind==="feed"){
   const C2=PLAT[p.platform]||PLAT.fb,rtl2=p.dir!=="ltr",Q=wideContent(W,H);
   P("bg",0,0,W,H,c=>{c.fillStyle=p.bg||C2.bg;c.fillRect(0,0,W,H)},0);
   P("sidebar",0,0,W,H,c=>{c.fillStyle=p.bg||C2.bg;c.fillRect(0,0,W,H);drawSidebar(c,p,t,W,H,C2,rtl2)},0);
   P("leftnav",0,0,W,H,c=>{c.fillStyle=p.bg||C2.bg;c.fillRect(0,0,W,H);drawSidebar(c,p,t,W,H,C2,rtl2);drawLeftNav(c,p,t,W,H,C2,rtl2)},0);
   const items=(p.feed&&p.feed.length?p.feed:[{}]);let y=Q.y-Math.round(+p.scroll||0);
   items.forEach((it,i)=>{const q=Object.assign({},p,it,{media:it.media!==undefined?it.media:(i===0?p.media:""),mediaTone:(p.mediaTone|0)+i});
    if(!it.media&&i>0)q.media="";
    y+=post(q,{y:y,nobg:true,noMedia:!!it.nomedia,cw:Q.w,cx0:Q.x},0)+Math.round(H*.03)});
   P("chrome",0,0,W,H,c=>drawChrome(c,p,t,W,H,C2,rtl2),0);
  }else if(W/H>=1.4&&p.kind==="search"){
   const C2=PLAT[p.platform]||PLAT.fb,rtl2=p.dir!=="ltr",bgc=p.dark?"#16181d":"#ffffff";
   const M=searchWideModel(p,t,W,H,(sz,wg,st,mw)=>mwrap(st,sz,wg,mw));
   const pn=Object.assign({},p,{bg:bgc,query:""});
   P("bg",0,0,W,H,c=>{c.fillStyle=bgc;c.fillRect(0,0,W,H)},0);
   P("sidebar",0,0,W,H,c=>{c.fillStyle=bgc;c.fillRect(0,0,W,H);drawSidebar(c,pn,t,W,H,C2,rtl2)},0);
   P("leftnav",0,0,W,H,c=>{c.fillStyle=bgc;c.fillRect(0,0,W,H);drawSidebar(c,pn,t,W,H,C2,rtl2);drawLeftNav(c,pn,t,W,H,C2,rtl2)},0);
   P("searchbox",0,0,W,H,c=>drawSearchWideBox(c,p,t,M),0);
   M.texts.forEach(T=>TX(T.k,T.s,T.ax,T.base,T.size,T.color,T.w,T.al,0,null));
   P("chrome",0,0,W,H,c=>drawChrome(c,pn,t,W,H,C2,rtl2),0);
  }else if(W/H>=1.4&&p.kind==="comments"){
   const C2=PLAT[p.platform]||PLAT.fb,rtl2=p.dir!=="ltr",bgc=p.dark?"#14161b":"#ffffff";
   const M=commentsWideModel(p,t,W,H,(sz,wg,st,mw)=>mwrap(st,sz,wg,mw)),Q=M.Q;
   const pn=Object.assign({},p,{bg:bgc});
   P("bg",0,0,W,H,c=>{c.fillStyle=bgc;c.fillRect(0,0,W,H)},0);
   P("sidebar",0,0,W,H,c=>{c.fillStyle=bgc;c.fillRect(0,0,W,H);drawSidebar(c,pn,t,W,H,C2,rtl2)},0);
   P("leftnav",0,0,W,H,c=>{c.fillStyle=bgc;c.fillRect(0,0,W,H);drawSidebar(c,pn,t,W,H,C2,rtl2);drawLeftNav(c,pn,t,W,H,C2,rtl2)},0);
   P("bubbles",0,0,W,H,c=>{drawCommentsWide(c,p,t,{bubbles:M.bubbles,avatars:M.avatars,texts:[],comp:M.comp,D:M.D});
    c.strokeStyle=(p.dark?"#3a3f46":"#d8dbe0");c.lineWidth=2;c.beginPath();c.moveTo(Q.x,M.S.headY+Math.round(H*.022));c.lineTo(Q.x+Q.w,M.S.headY+Math.round(H*.022));c.stroke()},0);
   M.texts.forEach(T=>TX(T.k,T.s,T.ax,T.base,T.size,T.color,T.w,T.al,0,null));
   P("chrome",0,0,W,H,c=>drawChrome(c,pn,t,W,H,C2,rtl2),0);
  }else if(W/H>=1.4&&p.kind==="call"){
   const C2=PLAT[p.platform]||PLAT.fb,rtl2=p.dir!=="ltr",G=callWideGeo(W,H);
   P("bg",0,0,W,H,c=>{c.fillStyle=p.bg||C2.bg;c.fillRect(0,0,W,H)},0);
   P("sidebar",0,0,W,H,c=>{c.fillStyle=p.bg||C2.bg;c.fillRect(0,0,W,H);drawSidebar(c,p,t,W,H,C2,rtl2)},0);
   P("leftnav",0,0,W,H,c=>{c.fillStyle=p.bg||C2.bg;c.fillRect(0,0,W,H);drawSidebar(c,p,t,W,H,C2,rtl2);drawLeftNav(c,p,t,W,H,C2,rtl2)},0);
   P("callpanel",G.px,G.py,G.pw,G.ph,c=>drawCallWidePanel(c,p,t,G),0);
   callWideTexts(p,t,G).forEach(T=>TX(T.k,T.s,T.ax,T.base,T.size,T.color,T.w,T.al,0,null));
   P("chrome",0,0,W,H,c=>drawChrome(c,p,t,W,H,C2,rtl2),0);
  }else{
   post(p,{},0);
  }
  return out;
 }

 /* ===== مقاسات التصدير: المشهد بيتصمّم بمقاسه الطبيعي، وبيتركّب جوه مقاس التصدير
    بتحويل مقياس (تكبير متجهات مش تكبير صورة) — من غير قص ومن غير تمديد ===== */
 /* المدة الافتراضية: مشهد البحث لازم يغطي الكتابة والاقتراحات وظهور النتايج */
 function defDur(p){
  if(p.kind==="search"){const n=String(p.query||"").length,cps=Math.max(1,+p.cps||9),t0=+p.t0||0;
   return Math.ceil(t0+n/cps+.6+.55+2.4)}
  return 6;
 }
 const FRAMES={auto:null,reels:{w:1080,h:1920},wide:{w:1920,h:1080},reels4k:{w:2160,h:3840},wide4k:{w:3840,h:2160}};
 const FRAME_LIST=[["auto","تلقائي"],["reels","ريلز 9:16"],["wide","عريض 16:9"],["reels4k","4K عمودي"],["wide4k","4K عريض"]];
 function designOf(p){
  const f=FRAMES[p.frame];
  if(!f)return p.kind==="search"?{w:1280,h:720}:p.kind==="call"?{w:1080,h:1920}:{w:1080,h:1350};
  /* كارت المنشور بيتصمّم كارت (بمقاسه) وبيتوسّط الإطار — صفحات (بحث/فيد/تعليقات/مكالمة) بتتعاد تخطيطها على نفس نسبة الإطار */
  const ar=f.w/f.h;
  if(p.kind==="post")return ar>=1.4?{w:1920,h:Math.round(1920/ar)}:{w:1080,h:1350};
  if(ar<1)return p.kind==="search"?{w:1080,h:1350}:{w:1080,h:Math.round(1080/ar)};
  return {w:1920,h:Math.round(1920/ar)};
 }
 function fitOf(p,W,H){const D=designOf(p);const k=Math.min(W/D.w,H/D.h);return {D,k,ox:(W-D.w*k)/2,oy:(H-D.h*k)/2}}
 function sizeOf(p){const f=FRAMES[p.frame];return f?{w:f.w,h:f.h}:designOf(p)}
 function drawScene(x,p,t,W,H){
  if(W/H>=1.4){
   if(p.kind==="feed")return renderWideFeed(x,p,t,W,H);
   if(p.kind==="search")return renderWideSearch(x,p,t,W,H);
   if(p.kind==="comments")return renderWideComments(x,p,t,W,H);
   if(p.kind==="call")return renderWideCall(x,p,t,W,H);
   return renderWidePost(x,p,t,W,H);
  }
  if(p.kind==="search")renderSearch(x,p,t,W,H);else if(p.kind==="feed")renderFeed(x,p,t,W,H);else if(p.kind==="comments")renderComments(x,p,t,W,H);else if(p.kind==="call")renderCall(x,p,t,W,H);else renderPost(x,p,t,W,H);
 }
 function render(cv,p,t){
  const T=sizeOf(p);if(cv.width!==T.w||cv.height!==T.h){cv.width=T.w;cv.height=T.h}
  const x=cv.getContext("2d");x.setTransform(1,0,0,1,0,0);x.clearRect(0,0,T.w,T.h);x.globalAlpha=1;x.shadowColor="transparent";
  const F=fitOf(p,T.w,T.h),scaled=(F.k!==1||F.ox!==0||F.oy!==0);
  if(scaled){const C=PLAT[p.platform]||PLAT.fb;x.fillStyle=(p.kind==="search"?(p.dark?"#16181d":"#ffffff"):(p.bg||C.bg));x.fillRect(0,0,T.w,T.h);x.save();x.translate(F.ox,F.oy);x.scale(F.k,F.k)}
  drawScene(x,p,t,F.D.w,F.D.h);
  if(scaled)x.restore();
 }
 /* نفس التحويل على طبقات مشروع كمتازيا، عشان التصدير بطبقات يطابق المعاينة */
 function layersOf(p,t,W,H){
  const T=sizeOf(p);W=W||T.w;H=H||T.h;
  const F=fitOf(p,W,H),base=layersRaw(p,t,F.D.w,F.D.h);
  if(F.k===1&&F.ox===0&&F.oy===0)return base;
  const C=PLAT[p.platform]||PLAT.fb,bg=(p.kind==="search"?(p.dark?"#16181d":"#ffffff"):(p.bg||C.bg));
  const out=[{type:"paint",name:"ssbg",x:0,y:0,w:W,h:H,t0:0,t1:null,paint:c=>{c.fillStyle=bg;c.fillRect(0,0,W,H)}}];
  for(const L of base){
   if(L.type==="text"){out.push(Object.assign({},L,{cx:L.cx*F.k+F.ox,cy:L.cy*F.k+F.oy,ax:(L.ax==null?L.cx:L.ax)*F.k+F.ox,base:(L.base==null?L.cy:L.base)*F.k+F.oy,w:L.w*F.k,h:L.h*F.k,size:L.size*F.k}));continue}
   out.push(Object.assign({},L,{x:L.x*F.k+F.ox,y:L.y*F.k+F.oy,w:L.w*F.k,h:L.h*F.k,
    paint:c=>{c.save();c.translate(F.ox,F.oy);c.scale(F.k,F.k);try{L.paint(c)}finally{c.restore()}}}));
  }
  return out;
 }
 /* ===== تصدير المشهد من جوه الأداة، بالمقاس المختار، فريم فريم ===== */
 function ssToast(m){try{toast(m)}catch(e){}}
 async function ssExportScene(p,frame,onProg){
  const p2=(frame&&FRAMES[frame])?Object.assign({},p,{frame}):p;
  const T=sizeOf(p2);
  const W=T.w-T.w%2,H=T.h-T.h%2,fps=30,dur=Math.min(120,Math.max(.5,Math.max(+p2.dur||0,defDur(p2))));
  if(!(window.VideoEncoder&&window.VideoFrame&&typeof Mp4Muxer!=="undefined")){ssToast("التصدير السريع مش مدعوم في المتصفح ده");return null}
  const bitrate=Math.round(Math.min(80e6,Math.max(6e6,W*H*fps*.18)));
  let codec=null;try{codec=await pickCodecKind("avc",W,H,fps,bitrate)}catch(e){}
  if(!codec){ssToast("المتصفح مش قادر يشفّر H.264 بمقاس "+W+"×"+H);return null}
  const muxer=new Mp4Muxer.Muxer({target:new Mp4Muxer.ArrayBufferTarget(),video:{codec:"avc",width:W,height:H,frameRate:fps},fastStart:"in-memory"});
  let err=null;const ve=new VideoEncoder({output:(ch,m)=>{try{muxer.addVideoChunk(ch,m)}catch(e){err=err||e}},error:e=>{err=err||e}});
  ve.configure({codec,width:W,height:H,bitrate,framerate:fps});
  const cv=document.createElement("canvas");cv.width=W;cv.height=H;
  const total=Math.max(1,Math.round(dur*fps));
  let kfC=null;try{const sel=(S.clips||[]).find(x=>x.id===S.sel);
   if(sel&&sel.st&&sel.st.tool==="socialsim"&&sel.kf&&sel.kf["st.scroll"]&&sel.kf["st.scroll"].length)kfC=sel;
   else kfC=(S.clips||[]).find(x=>x.st&&x.st.tool==="socialsim"&&x.kf&&x.kf["st.scroll"]&&x.kf["st.scroll"].length)}catch(e){}
  for(let i=0;i<total;i++){
   let pp=p2;
   if(kfC){pp=Object.assign({},p2);try{pp.scroll=kfVal(kfC,"st.scroll",Math.max(0,i/fps-(kfC.start||0)))}catch(e){}}
   render(cv,pp,i/fps);
   const vf=new VideoFrame(cv,{timestamp:Math.round(i*1e6/fps),duration:Math.round(1e6/fps)});
   ve.encode(vf,{keyFrame:i%(fps*2)===0});vf.close();
   if(onProg)onProg((i+1)/total);
   while(ve.encodeQueueSize>8)await new Promise(r=>setTimeout(r,16));
   if(err)break;
  }
  if(err){try{ve.close()}catch(e){}ssToast("فشل التشفير: "+String((err&&err.message)||err).slice(0,120));return null}
  try{await ve.flush()}catch(e){try{ve.close()}catch(e2){}ssToast("فشل التشفير: "+String((e&&e.message)||e).slice(0,120));return null}
  try{ve.close()}catch(e){}
  muxer.finalize();
  const blob=new Blob([muxer.target.buffer],{type:"video/mp4"});
  await deliverBlob(blob,"mp4");
  return {W,H,bytes:blob.size,frames:total,codec};
 }
 async function ssExportPng(p,frame){
  const p2=(frame&&FRAMES[frame])?Object.assign({},p,{frame}):p;
  const T=sizeOf(p2);
  const cv=document.createElement("canvas");cv.width=T.w;cv.height=T.h;
  render(cv,p2,Math.min(2.2,+p2.dur||6));
  const blob=await new Promise(r=>cv.toBlob(r,"image/png"));
  if(!blob){ssToast("مش قادر أطلع الصورة");return null}
  await deliverBlob(blob,"png");return {W:T.w,H:T.h,bytes:blob.size};
 }
 const esc=s=>String(s==null?"":s).replace(/&/g,"&amp;").replace(/"/g,"&quot;").replace(/</g,"&lt;");
 function ui(h,ctx){
  const p=ctx.get();
  const seg=(id,arr,cur)=>`<div class="ds-seg" id="${id}">${arr.map(([v,l])=>`<button data-v="${v}" class="${String(cur)===String(v)?"on":""}">${l}</button>`).join("")}</div>`;
  const num=(k,l,mn,mx,st)=>`<div><label class="ds-lab">${l}</label><input class="ds-in" type="number" data-n="${k}" min="${mn}" max="${mx}" step="${st}" value="${p[k]}"></div>`;
  const post=`
   <label class="ds-lab">المنصة (تصميم أصلي مش شعارات)</label>${seg("ssP",Object.keys(PLAT).map(k=>[k,PLAT[k].n]),p.platform)}
   <label class="ds-lab">الاسم</label><input class="ds-in" data-t="name" value="${esc(p.name)}">
   <div class="ds-row"><div><label class="ds-lab">الحساب</label><input class="ds-in" data-t="handle" value="${esc(p.handle)}"></div><div><label class="ds-lab">الوقت</label><input class="ds-in" data-t="time" value="${esc(p.time)}"></div></div>
   <label class="ds-lab">نص المنشور</label><textarea class="ds-in" data-t="text" rows="3">${esc(p.text)}</textarea>
   <label class="ds-lab">صورة المنشور</label><div class="ds-row"><input type="file" id="ssM" accept="image/*"><button class="ds-btn" id="ssMx">بدون صورة</button></div>
   <div class="ds-row">${num("likes","إعجابات",0,1e8,1)}${num("comments","تعليقات",0,1e8,1)}${num("shares","مشاركات",0,1e8,1)}</div>
   <div class="ds-row">${num("reactT0","بداية العدّاد (ث)",0,30,.1)}${num("reactDur","مدة العدّاد (ث)",.2,10,.1)}</div>
   <div class="ds-acts"><button class="ds-btn" id="ssA">عدّاد متحرك: ${p.reactAnim?"شغال":"واقف"}</button><button class="ds-btn" id="ssV">علامة توثيق: ${p.verified?"شغالة":"مقفولة"}</button></div>`;
  const search=`
   <label class="ds-lab">كلمة البحث</label><input class="ds-in" data-t="query" value="${esc(p.query)}">
   <div class="ds-row">${num("cps","حروف في الثانية",1,30,1)}${num("t0","بداية الكتابة (ث)",0,30,.1)}</div>
   <label class="ds-lab">اسم محرك البحث (نص عادي)</label><input class="ds-in" data-t="engine" value="${esc(p.engine)}">
   <label class="ds-lab">الاقتراحات (سطر لكل اقتراح)</label><textarea class="ds-in" id="ssSg" rows="3">${esc((p.sugg||[]).join("\n"))}</textarea>
   <label class="ds-lab">النتايج (عنوان | رابط | وصف، سطر لكل نتيجة)</label><textarea class="ds-in" id="ssRs" rows="4">${esc((p.results||[]).map(r=>[r.title,r.url,r.desc].join(" | ")).join("\n"))}</textarea>
   <label class="ds-lab">عدد النتايج</label><input class="ds-in" data-t="resCount" value="${esc(p.resCount)}">
   <div class="ds-acts"><button class="ds-btn" id="ssD">الوضع: ${p.dark?"داكن":"فاتح"}</button></div>`;
  const feedUi=`
   <label class="ds-lab">المنصة</label>${seg("ssP",Object.keys(PLAT).map(k=>[k,PLAT[k].n]),p.platform)}
   <label class="ds-lab">المنشورات (اسم | نص | إعجابات | تعليقات | مشاركات، سطر لكل منشور)</label><textarea class="ds-in" id="ssFd" rows="5">${esc((p.feed||[]).map(f=>[f.name,f.text,f.likes,f.comments,f.shares].join(" | ")).join("\n"))}</textarea>
   <div class="ds-row">${num("scroll","موضع السكرول (بكسل)",0,6000,10)}<button class="ds-btn" id="ssKs" style="align-self:flex-end">◆ مفتاح للسكرول</button></div>
   <p class="ds-note">اختار العنصر على التايم لاين، حط المؤشر على وقت، غيّر السكرول، واضغط ◆ لتثبيت مفتاح. اعمل مفتاح تاني في وقت تاني والسكرول هيتحرك بينهم.</p>
   <div class="ds-row">${num("reactT0","بداية العدّاد (ث)",0,30,.1)}${num("reactDur","مدة العدّاد (ث)",.2,10,.1)}</div>`;
  const comUi=`
   <label class="ds-lab">عنوان</label><input class="ds-in" data-t="cTitle" value="${esc(p.cTitle)}">
   <label class="ds-lab">التعليقات (اسم | نص | إعجابات | رد؟ 1 أو 0 | وقت، سطر لكل تعليق)</label><textarea class="ds-in" id="ssCm" rows="6">${esc((p.comments_list||[]).map(c=>[c.name,c.text,c.likes,c.reply?1:0,c.time].join(" | ")).join("\n"))}</textarea>
   <div class="ds-row">${num("t0","أول تعليق عند (ث)",0,30,.1)}${num("cGap","الفاصل بين التعليقات (ث)",.2,10,.1)}${num("comments","عدد التعليقات الأساسي",0,1e7,1)}</div>
   <div class="ds-acts"><button class="ds-btn" id="ssD">الوضع: ${p.dark?"داكن":"فاتح"}</button></div>`;
  const callUi=`
   <label class="ds-lab">الاسم</label><input class="ds-in" data-t="callName" value="${esc(p.callName)}">
   <label class="ds-lab">الرقم</label><input class="ds-in" data-t="callNumber" value="${esc(p.callNumber)}">
   <label class="ds-lab">عنوان الشاشة</label><input class="ds-in" data-t="callLabel" value="${esc(p.callLabel)}">
   <div class="ds-row">${num("acceptAt","وقت الرد بالثواني (0 = بيفضل يرن)",0,60,.1)}</div>`;
  h.innerHTML=`<label class="ds-lab">النوع</label>${seg("ssK",[["post","كارت منشور"],["feed","فيد سكرول"],["comments","تعليقات"],["call","مكالمة واردة"],["search","بحث بيتكتب"]],p.kind)}
   <div class="ds-acts" style="margin-top:6px"><button class="ds-btn" id="ssDir">الاتجاه: ${p.dir==="ltr"?"يسار لليمين":"يمين لليسار"}</button></div>
   <label class="ds-lab">مقاس التصدير (المشهد بيتصمّم للمقاس ده، مش قص ولا تمديد)</label>${seg("ssFr",FRAME_LIST,p.frame||"auto")}
   <div class="ds-acts"><button class="ds-btn pri" id="ssEx">تصدير المشهد MP4</button><button class="ds-btn" id="ssPng">صورة PNG</button></div>
   <div class="ds-note" id="ssExSt">مقاس المشهد الحالي: ${sizeOf(p).w}×${sizeOf(p).h}</div>
   ${p.kind==="search"?search:p.kind==="feed"?feedUi:p.kind==="comments"?comUi:p.kind==="call"?callUi:post}
   <p class="ds-note">الرسم بالكود بالكامل، من غير شعارات المنصات. العدّاد والكتابة بيتحكموا بالوقت فالمعاينة والتصدير متطابقين.</p>`;
  /* أي زرار بيغيّر حالة (نوع/منصة/مقاس/اتجاه/عدّاد/توثيق/وضع) لازم يعيد بناء اللوحة،
     وإلا اللي بيتغير في المعاينة بس واللوحة تفضل على حقول النوع القديم وأسماء الأزرار القديمة. */
  const sg=(id,key)=>{const s=h.querySelector(id);if(s)s.onclick=e=>{const b=e.target.closest("button");if(!b)return;
   if(String(ctx.get()[key])===String(b.dataset.v))return;
   ctx.set({[key]:b.dataset.v},true);ui(h,ctx)}};
  sg("#ssK","kind");sg("#ssP","platform");sg("#ssFr","frame");
  {const kEl=h.querySelector("#ssK");if(kEl){const base=kEl.onclick;kEl.onclick=e=>{if(base)base(e);const b=e.target.closest("button");
   if(b&&b.dataset.v==="search"){const d=Math.max(6,defDur({kind:"search",query:p.query,cps:p.cps,t0:p.t0}));
    ctx.set({dur:d},true);const de=document.querySelector("#stDur");if(de)de.value=String(d);if(window.STU)STU.dur=d}}}}
  h.querySelector("#ssDir").onclick=()=>{ctx.set({dir:p.dir==="ltr"?"rtl":"ltr"},true);ui(h,ctx)};
  h.querySelectorAll("[data-t]").forEach(i=>i.oninput=()=>ctx.set({[i.dataset.t]:i.value}));
  h.querySelectorAll("[data-n]").forEach(i=>i.oninput=()=>{const k=i.dataset.n,v=+i.value;const c=(S.clips||[]).find(x=>x.id===S.sel);if(k==="scroll"&&c&&c.st&&c.st.tool==="socialsim"&&c.kf&&c.kf["st.scroll"]&&c.kf["st.scroll"].length){try{kfSet(c,"st.scroll",v);req()}catch(e){}}else ctx.set({[k]:v})});
  const stE=h.querySelector("#ssExSt"),exE=h.querySelector("#ssEx"),pgE=h.querySelector("#ssPng");
  const busy=(on,txt)=>{if(stE)stE.textContent=txt;if(exE)exE.disabled=!!on;if(pgE)pgE.disabled=!!on};
  if(exE)exE.onclick=async()=>{
   const fr=p.frame||"auto",T=sizeOf(p);
   busy(true,"بيصدّر "+T.w+"×"+T.h+"… 0%");
   try{const r=await ssExportScene(p,fr,(q)=>{if(stE)stE.textContent="بيصدّر "+T.w+"×"+T.h+"… "+Math.round(q*100)+"%"});
    busy(false,r?("تم التصدير "+r.W+"×"+r.H+" — "+Math.round(r.bytes/1048576*10)/10+" ميجا، "+r.frames+" فريم"):"التصدير ماكملش — شوف الرسالة فوق");
   }catch(e){busy(false,"فشل التصدير: "+String(e&&e.message||e).slice(0,120))}};
  if(pgE)pgE.onclick=async()=>{
   const fr=p.frame||"auto",T=sizeOf(p);
   busy(true,"بيطلع صورة "+T.w+"×"+T.h+"…");
   try{const r=await ssExportPng(p,fr);busy(false,r?("تمت الصورة "+r.W+"×"+r.H):"الصورة ماطلعتش")}catch(e){busy(false,"فشل: "+String(e&&e.message||e).slice(0,120))}};
  const f=(id,fn)=>{const e=h.querySelector(id);if(e)e.onclick=fn};
  f("#ssA",()=>{ctx.set({reactAnim:p.reactAnim?0:1},true);ui(h,ctx)});f("#ssV",()=>{ctx.set({verified:p.verified?0:1},true);ui(h,ctx)});f("#ssD",()=>{ctx.set({dark:p.dark?0:1},true);ui(h,ctx)});
  f("#ssMx",()=>{ctx.set({media:""},true);ui(h,ctx)});
  const sgE=h.querySelector("#ssSg");if(sgE)sgE.oninput=()=>ctx.set({sugg:sgE.value.split("\n").map(s=>s.trim()).filter(Boolean)});
  const rsE=h.querySelector("#ssRs");if(rsE)rsE.oninput=()=>ctx.set({results:rsE.value.split("\n").map(l=>l.split("|").map(s=>s.trim())).filter(a=>a[0]).map(a=>({title:a[0],url:a[1]||"",desc:a[2]||""}))});
  const fdE=h.querySelector("#ssFd");if(fdE)fdE.oninput=()=>ctx.set({feed:fdE.value.split("\n").map(l=>l.split("|").map(q=>q.trim())).filter(a=>a[0]).map(a=>({name:a[0],text:a[1]||"",likes:+a[2]||0,comments:+a[3]||0,shares:+a[4]||0}))});
  const cmE=h.querySelector("#ssCm");if(cmE)cmE.oninput=()=>ctx.set({comments_list:cmE.value.split("\n").map(l=>l.split("|").map(q=>q.trim())).filter(a=>a[0]).map(a=>({name:a[0],text:a[1]||"",likes:+a[2]||0,reply:a[3]==="1",time:a[4]||"الآن"}))});
  const ks=h.querySelector("#ssKs");if(ks)ks.onclick=()=>{const c=(S.clips||[]).find(x=>x.id===S.sel);if(!c||!c.st||c.st.tool!=="socialsim"){try{toast("اختار العنصر على التايم لاين الأول")}catch(e){}return}try{kfToggle(c,"st.scroll")}catch(e){try{toast("مش قادر أحط المفتاح")}catch(_){}}};
  if(window.TMEDIA&&window.__TMUI!==0)try{
   const mEl=()=>{const m=ctx.get().media;return m?(imgAt(m,STU.t)||img(m)):null};
   TMEDIA.ui(h,ctx,{title:"صورة المنشور",media:mEl,box:()=>{const b=TMEDIA.last;return b&&b.box}});
   TMEDIA.wire(document.querySelector("#stPv"),ctx,{input:"#ssM",media:mEl,
    box:()=>{const b=TMEDIA.last;return b&&b.box},
    sync:()=>{const c=h.querySelector("[data-tm]");if(c&&c.__sync)c.__sync()}});
  }catch(e){}
  const mf=h.querySelector("#ssM");if(mf)mf.onchange=()=>{const fl=mf.files&&mf.files[0];if(!fl)return;const fr=new FileReader();
   fr.onload=()=>{const im=new Image();im.onload=async()=>{
    /* صورة متحركة: بنسيب الملف زي ما هو عشان فريماته تتفك، مش بنحوّله JPEG ثابت */
    if(/gif|webp|apng/i.test(fl.type||"")&&window.ANIMIMG){
     const an=await ANIMIMG.fromFile(fl,fr.result);
     if(an){ctx.set({media:fr.result},true);return}
    }
    const s=Math.min(1,1400/Math.max(im.width,im.height)),c=document.createElement("canvas");c.width=Math.round(im.width*s);c.height=Math.round(im.height*s);
    c.getContext("2d").drawImage(im,0,0,c.width,c.height);ctx.set({media:c.toDataURL("image/jpeg",.85)},true)};im.src=fr.result};fr.readAsDataURL(fl)};
 }
 STC.reg({id:ID,name:"محاكي سوشيال",cat:"سوشيال",icon:IG("phone",16),
  desc:"كارت منشور (5 منصات بتصميمنا) مع عدّاد تفاعلات متحرك، وبحث بيتكتب حرف حرف مع اقتراحات ونتايج",
  help:"اختار كارت منشور أو بحث. عدّل الأسماء والنصوص والأرقام وضيف صورة. كل حاجة بتتحكم بالوقت ومتصدّرة زي المعاينة.",
  defaults:()=>JSON.parse(JSON.stringify(DEF)),
  size:p=>sizeOf(p),
  render,ui,destroy(){}
 });
 try{window.SOCIALSIM={render,DEF,PLAT,layers:layersOf,fmt,FONT,sm,sizeOf,frames:FRAMES,designOf,exportScene:ssExportScene,exportPng:ssExportPng}}catch(e){}
})();
