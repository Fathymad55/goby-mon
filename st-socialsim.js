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
 const DEF={kind:"post",platform:"fb",dir:"rtl",dur:6,
  name:"جوبي مون",handle:"@goby.mon",time:"منذ ساعتين",verified:1,
  text:"أول فيديو اتعمل بالكامل في جوبي مون! اتفرجوا للآخر وقولولي رأيكم",
  media:"",mediaTone:0,likes:12840,comments:967,shares:412,reactT0:.9,reactDur:1.6,reactAnim:1,bg:"",
  query:"أحسن طريقة لعمل فيديو بسرعة",cps:9,t0:.7,engine:"بحث",dark:0,
  sugg:["أحسن طريقة لعمل فيديو بسرعة للمبتدئين","أحسن طريقة لعمل فيديو بسرعة بالموبايل","أحسن طريقة لعمل فيديو بسرعة مجانا"],
  results:[{title:"إزاي تعمل فيديو احترافي في ٥ دقايق",url:"example.com › فيديو › بداية",desc:"دليل بسيط خطوة بخطوة لتحرير الفيديو من غير خبرة، مع نصائح للصوت والإضاءة."},
   {title:"أفضل برامج المونتاج المجانية",url:"example.org › مونتاج",desc:"مقارنة سريعة بين أدوات المونتاج على الكمبيوتر والموبايل ومميزات كل واحدة."},
   {title:"أخطاء شائعة في المونتاج وإزاي تتجنبها",url:"example.net › نصائح",desc:"أهم ٧ أخطاء بتخلي الفيديو يبان هواة، وحلول عملية لكل واحد."}],
  resCount:"حوالي 4,380,000 نتيجة"};
 const clamp=(v,a=0,b=1)=>Math.max(a,Math.min(b,v)),sm=t=>{t=clamp(t,0,1);return t*t*(3-2*t)};
 const outB=t=>{t=clamp(t,0,1);const c1=1.7,c3=c1+1;return 1+c3*Math.pow(t-1,3)+c1*Math.pow(t-1,2)};
 const IMGS=new Map();
 function img(src){if(!src)return null;let e=IMGS.get(src);if(!e){const im=new Image();e={im,ok:false};im.onload=()=>{e.ok=true;try{window.req&&window.req()}catch(_){}};im.src=src;IMGS.set(src,e)}return e.ok?e.im:null}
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

 function renderPost(x,p,t,W,H){
  const C=PLAT[p.platform]||PLAT.fb,rtl=p.dir!=="ltr";
  x.fillStyle=p.bg||C.bg;x.fillRect(0,0,W,H);
  const a=clamp(t/.55),pop=outB(a);
  const cw=W-120,cx0=60,pad=36;
  x.direction=rtl?"rtl":"ltr";
  const al=rtl?"right":"left",ax=rtl?cx0+cw-pad:cx0+pad,inner=cw-pad*2;
  // measure
  let hHead=118,txtLines=[],hText=0,hMedia=0,hStats=0,hBar=0;
  x.font="600 38px "+FONT;txtLines=wrap(x,p.text,inner);hText=txtLines.length*56+24;
  const mediaH=Math.round(inner*(p.platform==="ig"?.78:.62));
  hMedia=mediaH+20;hStats=(C.order.includes("stats"))?64:0;hBar=96;
  const used={head:hHead,text:hText,media:hMedia,stats:hStats,bar:hBar};
  let total=pad+C.order.reduce((s,k)=>s+used[k],0)+pad*.4;
  const cy0=Math.max(40,(H-total)/2);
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
    const mx=cx0+pad,my=y+4;x.save();rr(x,mx,my,inner,mediaH,p.platform==="ig"?0:22);x.clip();
    const im=img(p.media);
    if(im){const s=Math.max(inner/im.width,mediaH/im.height),dw=im.width*s,dh=im.height*s;x.drawImage(im,mx+(inner-dw)/2,my+(mediaH-dh)/2,dw,dh)}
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
  x.restore();x.direction="ltr";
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
 function sizeOf(p){return p.kind==="search"?{w:1280,h:720}:{w:1080,h:1350}}
 function render(cv,p,t){
  const S=sizeOf(p);if(cv.width!==S.w||cv.height!==S.h){cv.width=S.w;cv.height=S.h}
  const x=cv.getContext("2d");x.setTransform(1,0,0,1,0,0);x.clearRect(0,0,S.w,S.h);x.globalAlpha=1;x.shadowColor="transparent";
  if(p.kind==="search")renderSearch(x,p,t,S.w,S.h);else renderPost(x,p,t,S.w,S.h);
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
  h.innerHTML=`<label class="ds-lab">النوع</label>${seg("ssK",[["post","كارت منشور"],["search","بحث بيتكتب"]],p.kind)}
   <div class="ds-acts" style="margin-top:6px"><button class="ds-btn" id="ssDir">الاتجاه: ${p.dir==="ltr"?"يسار لليمين":"يمين لليسار"}</button></div>
   ${p.kind==="search"?search:post}
   <p class="ds-note">الرسم بالكود بالكامل، من غير شعارات المنصات. العدّاد والكتابة بيتحكموا بالوقت فالمعاينة والتصدير متطابقين.</p>`;
  const sg=(id,key)=>{const s=h.querySelector(id);if(s)s.onclick=e=>{const b=e.target.closest("button");if(!b)return;ctx.set({[key]:b.dataset.v},true)}};
  sg("#ssK","kind");sg("#ssP","platform");
  h.querySelector("#ssDir").onclick=()=>ctx.set({dir:p.dir==="ltr"?"rtl":"ltr"},true);
  h.querySelectorAll("[data-t]").forEach(i=>i.oninput=()=>ctx.set({[i.dataset.t]:i.value}));
  h.querySelectorAll("[data-n]").forEach(i=>i.oninput=()=>ctx.set({[i.dataset.n]:+i.value}));
  const f=(id,fn)=>{const e=h.querySelector(id);if(e)e.onclick=fn};
  f("#ssA",()=>ctx.set({reactAnim:p.reactAnim?0:1},true));f("#ssV",()=>ctx.set({verified:p.verified?0:1},true));f("#ssD",()=>ctx.set({dark:p.dark?0:1},true));
  f("#ssMx",()=>ctx.set({media:""},true));
  const sgE=h.querySelector("#ssSg");if(sgE)sgE.oninput=()=>ctx.set({sugg:sgE.value.split("\n").map(s=>s.trim()).filter(Boolean)});
  const rsE=h.querySelector("#ssRs");if(rsE)rsE.oninput=()=>ctx.set({results:rsE.value.split("\n").map(l=>l.split("|").map(s=>s.trim())).filter(a=>a[0]).map(a=>({title:a[0],url:a[1]||"",desc:a[2]||""}))});
  const mf=h.querySelector("#ssM");if(mf)mf.onchange=()=>{const fl=mf.files&&mf.files[0];if(!fl)return;const fr=new FileReader();
   fr.onload=()=>{const im=new Image();im.onload=()=>{const s=Math.min(1,1400/Math.max(im.width,im.height)),c=document.createElement("canvas");c.width=Math.round(im.width*s);c.height=Math.round(im.height*s);
    c.getContext("2d").drawImage(im,0,0,c.width,c.height);ctx.set({media:c.toDataURL("image/jpeg",.85)},true)};im.src=fr.result};fr.readAsDataURL(fl)};
 }
 STC.reg({id:ID,name:"محاكي سوشيال",cat:"سوشيال",icon:IG("phone",16),
  desc:"كارت منشور (5 منصات بتصميمنا) مع عدّاد تفاعلات متحرك، وبحث بيتكتب حرف حرف مع اقتراحات ونتايج",
  help:"اختار كارت منشور أو بحث. عدّل الأسماء والنصوص والأرقام وضيف صورة. كل حاجة بتتحكم بالوقت ومتصدّرة زي المعاينة.",
  defaults:()=>JSON.parse(JSON.stringify(DEF)),
  size:p=>sizeOf(p),
  render,ui,destroy(){}
 });
 try{window.SOCIALSIM={render,DEF,PLAT}}catch(e){}
})();
