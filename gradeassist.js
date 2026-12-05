/* ============================================================
   Goby mon — مساعد التلوين بالقواعد (gradeassist.js)
   مفيش موديل ولا AI: بيقيس الإطار فعليًا (سطوع/تباين/تشبع/ميل لوني)
   وبيقترح قيم تلوين على نفس محرك GRADE، وبيشرح سبب كل اقتراح.
   ============================================================ */
(function(){
function stats(canvas){
 const w=canvas.width,h=canvas.height;if(!w||!h)return null;
 const x=canvas.getContext("2d",{willReadFrequently:true});
 let d;try{d=x.getImageData(0,0,w,h).data}catch(e){return null}
 const step=Math.max(4,Math.floor((w*h)/40000))*4;
 let n=0,sum=0,sum2=0,rs=0,gs=0,bs=0,sat=0,dark=0,bright=0;
 for(let i=0;i<d.length;i+=step){const r=d[i],g=d[i+1],b=d[i+2];
  const l=(.2126*r+.7152*g+.0722*b)/255;
  sum+=l;sum2+=l*l;rs+=r;gs+=g;bs+=b;
  const mx=Math.max(r,g,b),mn=Math.min(r,g,b);sat+=mx?(mx-mn)/mx:0;
  if(l<.02)dark++;if(l>.98)bright++;n++}
 if(!n)return null;
 const avg=sum/n,std=Math.sqrt(Math.max(0,sum2/n-avg*avg));
 return {avg,std,sat:sat/n,r:rs/n,g:gs/n,b:bs/n,dark:dark/n,bright:bright/n,n};
}
function suggest(s){
 if(!s)return {grade:{},notes:[],why:"مفيش صورة أقيسها"};
 const g={},notes=[];
 const ev=v=>Math.round(v*100)/100;
 // exposure
 if(s.avg<.30){g.ex=ev(Math.min(.9,(.34-s.avg)*2.2));notes.push({k:"ex",t:"الصورة غامقة (سطوع "+Math.round(s.avg*100)+"%) — رفع التعريض",v:"+"+g.ex.toFixed(2)+" stop"})}
 else if(s.avg>.68){g.ex=ev(-Math.min(.9,(s.avg-.62)*2.2));notes.push({k:"ex",t:"الصورة فاتحة أوي (سطوع "+Math.round(s.avg*100)+"%) — تقليل التعريض",v:g.ex.toFixed(2)+" stop"})}
 else notes.push({k:"ex",t:"التعريض في المدى الطبيعي ("+Math.round(s.avg*100)+"%)",v:"سيبه زي ما هو"});
 // contrast from std dev
 if(s.std<.16){g.ct=ev(1+Math.min(.45,(.19-s.std)*2.6));notes.push({k:"ct",t:"تباين واطي (انحراف "+s.std.toFixed(3)+") — زيادة التباين",v:"×"+g.ct.toFixed(2)})}
 else if(s.std>.30){g.ct=ev(1-Math.min(.2,(s.std-.28)*1.4));notes.push({k:"ct",t:"تباين عالي جدًا — تنعيم بسيط",v:"×"+g.ct.toFixed(2)})}
 else notes.push({k:"ct",t:"التباين متوازن ("+s.std.toFixed(3)+")",v:"سيبه"});
 // colour cast: compare r vs b, g vs (r+b)/2
 const rb=(s.r-s.b)/255, gmag=(s.g-(s.r+s.b)/2)/255;
 if(rb>.05){g.tp=ev(-Math.min(.5,rb*2.2));notes.push({k:"tp",t:"الصورة مايلة للبرتقالي/الدافي — تصحيح ناحية البرد",v:g.tp.toFixed(2)})}
 else if(rb<-.05){g.tp=ev(Math.min(.5,-rb*2.2));notes.push({k:"tp",t:"الصورة مايلة للأزرق — تصحيح ناحية الدفء",v:"+"+g.tp.toFixed(2)})}
 else notes.push({k:"tp",t:"توازن الألوان طبيعي",v:"سيبه"});
 if(Math.abs(gmag)>.035){g.tn=ev(-Math.max(-.4,Math.min(.4,gmag*2)));notes.push({k:"tn",t:(gmag>0?"أخضر زايد — تعديل الماجنتا":"ماجنتا زايد — تعديل الأخضر"),v:g.tn.toFixed(2)})}
 // saturation
 if(s.sat<.22){g.sa=ev(1+Math.min(.5,(.26-s.sat)*2));notes.push({k:"sa",t:"تشبع واطي ("+Math.round(s.sat*100)+"%) — زيادة التشبع",v:"×"+g.sa.toFixed(2)})}
 else if(s.sat>.55){g.sa=ev(1-Math.min(.25,(s.sat-.5)*1.2));notes.push({k:"sa",t:"تشبع عالي — تنعيم",v:"×"+g.sa.toFixed(2)})}
 // clipping
 if(s.dark>.25)notes.push({k:"clip",t:"فيه "+Math.round(s.dark*100)+"% ظلال محروقة (أسود صافي)",v:"محتاج رفع ظلال (Lift)"});
 if(s.bright>.12)notes.push({k:"clip",t:"فيه "+Math.round(s.bright*100)+"% إضاءات محروقة (أبيض صافي)",v:"محتاج تنزيل Gain"});
 return {grade:g,notes};
}
function card(c){
 return DS.card({ic:IG("sparkle",14),title:"مساعد التلوين",badge:"قواعد",sub:"بيقيس الإطار اللي في المعاينة (سطوع، تباين، تشبع، ميل لوني) وبيقترح تلوين — مفيش AI، قواعد على أرقام حقيقية.",body:`
  <div id="gaStats" class="ds-note">لسه مفيش قياس — دوس «اقيس الإطار».</div>
  <div id="gaList" style="margin:6px 0"></div>
  <div class="ds-acts"><button class="ds-btn" id="gaRun">اقيس الإطار</button><button class="ds-btn" id="gaApply" disabled>طبّق الاقتراح</button></div>`});
}
function wire(el,c,api){
 let last=null;
 const statsEl=el.querySelector("#gaStats"),listEl=el.querySelector("#gaList"),ap=el.querySelector("#gaApply"),run=el.querySelector("#gaRun");
 if(!run)return;
 run.onclick=()=>{
  const cv=document.getElementById("cv");
  const s=stats(cv);
  if(!s){statsEl.textContent="مش قادر أقرا بكسلات المعاينة";return}
  last=suggest(s);
  statsEl.innerHTML=`سطوع ${Math.round(s.avg*100)}% · تباين ${s.std.toFixed(3)} · تشبع ${Math.round(s.sat*100)}% · ميل (R−B) ${Math.round(s.r-s.b)}`;
  listEl.innerHTML=last.notes.map(n=>`<div style="font-size:11px;padding:3px 0;border-bottom:1px solid var(--ln);display:flex;gap:6px"><span style="flex:1">${n.t}</span><b class="ds-slv" style="min-width:64px;text-align:left">${n.v}</b></div>`).join("");
  const has=Object.keys(last.grade).length>0;
  ap.disabled=!has;ap.textContent=has?"طبّق الاقتراح ("+Object.keys(last.grade).length+" إعداد)":"مفيش تغيير مطلوب";
 };
 ap.onclick=()=>{if(!last||!Object.keys(last.grade).length)return;
  api.snap();c.g=Object.assign({},c.g||{},last.grade);api.redraw();
  api.toast("التلوين اتطبق من المساعد: "+Object.keys(last.grade).length+" إعداد")};
}
window.GASSIST={stats,suggest,card,wire};
try{if(window.MODS)MODS.register("gradeassist",{label:"مساعد التلوين",wake:()=>{}})}catch(e){}
})();
