/* afxcopy.js — نسخ معالجة الصوت من كليب صوت ولصقها على كليب أو على كل كليبات الصوت.
   اللي بيتنسخ: EQ (منخفض/متوسط/عالي) + ضغط + صدى + مستوى الصوت + الكسب + البان.
   بعد اللصق بيتعمل حساب المعالجة من جديد على كل كليب، فالصوت بيتغيّر فعلًا مش الشكل بس. */
(function(){
 if(window.AFXCOPY)return;
 const pick=c=>{const p=(c&&c.p)||{};return {fx:JSON.parse(JSON.stringify(p.fx||{})),vol:p.vol,gain:p.gain,pan:p.pan}};
 const fxOn=o=>!!(o&&(o.low||o.mid||o.high||(o.comp>0)||(o.rev>0)));
 window.AFXCOPY={
  copy:function(c){
   if(!c||c.type!=="audio")return toast("اختار كليب صوت الأول");
   const src=pick(c);
   if(!fxOn(src.fx)&&src.vol==null&&src.gain==null&&src.pan==null)return toast("الكليب ده مفيهوش معالجة تنسخها");
   window.__afxClip=src;toast("اتنسخت معالجة الصوت ("+(fxOn(src.fx)?"EQ/ضغط/صدى":"مستوى")+")");return true;
  },
  paste:function(c,all){
   const src=window.__afxClip;
   if(!src)return toast("انسخ معالجة صوت الأول");
   const tg=all?S.clips.filter(x=>x.type==="audio"):[c].filter(x=>x&&x.type==="audio");
   if(!tg.length)return toast("مفيش كليبات صوت");
   try{snap()}catch(e){}
   tg.forEach(x=>{x.p=x.p||{};x.p.fx=JSON.parse(JSON.stringify(src.fx||{}));
    if(src.vol!=null)x.p.vol=src.vol;if(src.gain!=null)x.p.gain=src.gain;if(src.pan!=null)x.p.pan=src.pan;
    x._fxbuf=null;x._fxkey=null;
    try{if(typeof fxApply==="function")fxApply(x,true)}catch(e){}});
   try{S.dirty=true}catch(e){}
   buildTL();try{insp()}catch(e){};req();
   toast("معالجة الصوت اتطبقت على "+tg.length+" كليب");return true;
  }
 };
 /* إضافة بنود في قائمة الزر الأيمن على الكليبات */
 const _s=window.showCM;
 if(typeof _s==="function"&&!_s.__afxc){
  window.showCM=function(x,y,c){
   _s(x,y,c);
   try{
    if(!c||(c.type!=="audio"&&c.type!=="media"))return;
    const cm=document.getElementById("cm");if(!cm)return;
    const add=(l,f)=>{const b=document.createElement("button");b.innerHTML="<span>"+l+"</span>";
     b.onclick=()=>{try{hideCM()}catch(e){};f()};cm.insertBefore(b,cm.firstChild)};
    if(c.type==="audio")add("نسخ معالجة الصوت",()=>AFXCOPY.copy(c));
    if(window.__afxClip&&c.type==="audio"){add("لصق المعالجة هنا",()=>AFXCOPY.paste(c,false));add("لصق على كل كليبات الصوت",()=>AFXCOPY.paste(c,true))}
   }catch(e){}
  };
  window.showCM.__afxc=1;
 }
})();
