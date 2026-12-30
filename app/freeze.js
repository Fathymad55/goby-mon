// ===== فريز فريم (Freeze frame) =====
// بياخد الفريم اللي المؤشر واقف عليه من كليب الفيديو، يحوّله صورة، ويحطه كليب
// بمدة تختارها في نفس المكان — والتايم لاين بيتزحلق بعده عشان المزامنة تفضل مظبوطة.
// كود أصلي، مفيش مكتبات.
(function(){
 if(window.FREEZE)return;

 async function grab(c){
  const el=c.el;
  if(!el||el.tagName!=="VIDEO")return null;
  const lt=S.t-c.start;
  const sp=c.p.speed||1;
  const want=c.p.rev?(c.p.in||0)+Math.max(0,c.dur-lt)*sp:(lt*sp)+(c.p.in||0);
  if(Math.abs(el.currentTime-want)>.05){
   await new Promise(r=>{let done=false;const f=()=>{if(!done){done=true;el.removeEventListener("seeked",f);r()}};
    el.addEventListener("seeked",f);el.currentTime=want;setTimeout(f,900)});
  }
  // الفيديو ممكن يكون لسه ما فكّش الفريم بعد السيك: نستنى بيانات حقيقية ونتأكد إن الصورة مش سودة
  if(el.readyState<2){await new Promise(function(r){var d=false;var f=function(){if(!d){d=true;r()}};el.addEventListener("loadeddata",f,{once:true});setTimeout(f,2000)})}
  const w=el.videoWidth||S.w,h=el.videoHeight||S.h;
  if(!w||!h)return null;
  const cv2=document.createElement("canvas");cv2.width=w;cv2.height=h;
  const g2=cv2.getContext("2d");
  for(let k=0;k<5;k++){
   g2.drawImage(el,0,0,w,h);
   // فريم سودا معناها إن الفيديو لسه ما جابش الصورة — نستنى شوية ونجرب تاني
   let bright=0;try{const d2=g2.getImageData(0,0,Math.min(w,80),Math.min(h,80)).data;for(let i2=0;i2<d2.length;i2+=4)bright+=d2[i2]+d2[i2+1]+d2[i2+2]}catch(e){bright=999}
   if(bright>300){const im=new Image();im.src=cv2.toDataURL("image/png");try{await im.decode()}catch(e){}return im}
   await new Promise(function(r){setTimeout(r,180)});
  }
  return null;
 }

 async function freeze(c,dur){
  c=c||(typeof sel==="function"?sel():null);
  if(!c||c.type!=="media")return {err:"اختار كليب فيديو الأول"};
  if(!c.el||c.el.tagName!=="VIDEO")return {err:"الفريز بيشتغل على كليب فيديو"};
  const lt=S.t-c.start;
  if(lt<0.01||lt>c.dur-0.01)return {err:"حط المؤشر جوه الكليب (مش على أوله أو آخره)"};
  const d=Math.max(0.1,Math.min(30,dur||2));
  const im=await grab(c);
  if(!im)return {err:"مش قادر آخد الفريم من الفيديو"};
  const at=S.t;
  snap();
  const name="فريز "+new Date().toLocaleTimeString("ar-EG");
  S.media.push({name,kind:"image",el:im,th:thumb((x,s)=>x.drawImage(im,0,0,s,s))});
  // نقسم الكليب عند المؤشر (الدالة split الموجودة في المحرر)
  const before=S.clips.length;
  if(typeof split==="function")split();
  // بعد القسمة: الكليب الأصلي بقى الجزء الشمال، والجزء اليمين كليب جديد
  for(const x of S.clips)if(x.start>=at-0.001)x.start+=d;
  addClip({type:"media",track:c.track,kind:"image",name,el:im,start:at,dur:d,p:{fit:c.p&&c.p.fit?c.p.fit:"cover",kb:false,vol:0,mute:true}});
  S.dur=Math.max(S.dur,at+d);
  S.sel=c.id;   // نرجّع التحديد لكليب الفيديو عشان كارت الفريز يفضل ظاهر
  buildTL();insp();req();
  return {ok:1,dur:d,at,name,clips:S.clips.length};
 }

 window.FREEZE={freeze};

 const _insp0=window.insp;
 window.insp=function(){
  _insp0();
  const el=document.getElementById("insp");if(!el||el.querySelector("#fzBox"))return;
  const c=(typeof sel==="function")?sel():null;
  if(!c||c.type!=="media"||!c.el||c.el.tagName!=="VIDEO")return;
  el.insertAdjacentHTML("beforeend",'<div id="fzBox"><h3 style="margin-top:14px">'+IG('snow',14)+' فريز فريم</h3><div class="ds-note">بياخد الفريم اللي المؤشر واقف عليه ويحطه كليب ثابت بالمدة اللي تحددها، والتايم لاين بيتزحلق بعده.</div><label>مدة الفريز (ثواني)</label><input class="ds-in" id="fzDur" type="number" min="0.1" max="30" step="0.1" value="2"><div class="row" style="margin-top:6px"><button id="fzGo">اعمل فريز فريم</button></div><div id="fzOut" class="ds-note" style="margin-top:6px"></div></div>');
  const go=document.getElementById("fzGo");
  if(go)go.onclick=async()=>{
   const out=document.getElementById("fzOut");go.disabled=true;out.textContent="بياخد الفريم…";
   try{
    const dv=+document.getElementById("fzDur").value;
    const r=await freeze(c,dv);
    // الفريز بيعيد بناء المفتش، فالرسالة بتتحط في الكارت الجديد
    try{if(typeof insp==="function")insp()}catch(e){}
    const o2=document.getElementById("fzOut")||out;
    o2.textContent=r.err?r.err:("اتعمل فريز "+r.dur+" ث عند "+r.at.toFixed(2)+" ث — بقى عندك "+r.clips+" كليب");
    const g2=document.getElementById("fzGo");
    if(g2){g2.disabled=false;g2.onclick=()=>{document.getElementById("fzDur").value=dv;document.getElementById("fzGo").click()}}
    const b2=document.getElementById("fzBox");if(b2)b2.scrollIntoView({block:"center"});
   }catch(e){out.textContent="فشل: "+e.message}
   go.disabled=false;
  };
 };
})();
