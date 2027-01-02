window.BUILD_VERSION="0.99.516";
var DEF_FONT="Cairo Black",LAT_FALLBACK=["Cairo Black","Cairo","Arial","sans-serif"];
const $=s=>document.querySelector(s);

/* ===== أولوية التفاعل: الشغل الخلفي يسيب الطريق لأول دوسة =====
   ~12 لوب خلفي (مصغّرات، معاينات، حرّاس layout) شغالين على الطول، كل واحد 40–160 مللي،
   فدوسة play بتستنى في الطابور. العلامة دي بتتحدد مع أي تفاعل (pointerdown/keydown/play)
   وبتفضل 500 مللي، وكل لوب خلفي بيشوفها ويأجّل نفسه دورة. العلامة بتتشال بالوقت لوحدها
   فمفيش لوب بيفضل واقف. */
window.__GM_URGENT=0;
window.__GM_URG_MARK=function(){try{window.__GM_URGENT=performance.now()+500}catch(e){}};
window.__GM_URG=function(){try{return performance.now()<window.__GM_URGENT}catch(e){return false}};
try{
 ['pointerdown','keydown','wheel','touchstart'].forEach(function(ev){
  window.addEventListener(ev,function(){window.__GM_URG_MARK()},{capture:true,passive:true});
 });
}catch(e){}
try{window.__gobySessionStart=window.__gobySessionStart||Date.now()}catch(e){}
const VERSION=(window.BUILD_VERSION||"0.0.0");
const S={w:1920,h:1080,dur:12,t:0,playing:false,zoom:80,sel:null,msel:[],defDur:5,prop:null,uid:1,q:.5,loop:false,fonts:["Cairo Black","Cairo","Tajawal","Amiri","Noto Naskh Arabic","Almarai","Reem Kufi","Noto Kufi Arabic","Arial"],
 tracks:[{id:1,k:"fx",n:"مؤثرات",op:1,blend:"normal"},{id:2,k:"text",n:"نص"},{id:3,k:"shape",n:"عناصر"},{id:4,k:"media",n:"فيديو 1"},{id:5,k:"bg",n:"خلفية"},{id:6,k:"audio",n:"صوت 1"}],tid:7,clips:[],media:[]};
const cv=$("#cv"),cx=cv.getContext("2d");
let hist=[],redo=[];
try{
 document.addEventListener("pointerdown",e=>{
  const t=e.target;
  if(t.closest("#insp")||t.closest("#audMix")||t.closest("#stPanel")||t.closest("#cm")){
   if(t.tagName==="INPUT"&&t.type!=="range"&&t.type!=="checkbox")return;
   snap();
   /* نفس الشيء للسجل الموحّد: أي تعديل من لوحة الخصائص بياخد لقطة «قبل» الأول،
      عشان Ctrl+Z يرجّعه لآخر قيمة بدل ما يشيل العنصر كله. */
   try{if(window.GMKEYS&&GMKEYS.commit)GMKEYS.commit()}catch(e){}}
 },true);
 document.addEventListener("focusin",e=>{
  const t=e.target;
  if((t.closest("#insp")||t.closest("#audMix"))&&(t.tagName==="INPUT"||t.tagName==="TEXTAREA")&&t.type!=="range")snap();
 },true);
}catch(e){}
function histBytes(){let b=0;for(const x of hist)b+=x.length;return b}
function histUI(){try{const u=$("#bUndo"),r=$("#bRedo");
 if(u){u.disabled=!hist.length;u.dataset.tip="تراجع"+(hist.length?" ("+hist.length+" خطوة)":"");u.title=u.dataset.tip}
 if(r){r.disabled=!redo.length;r.dataset.tip="إعادة"+(redo.length?" ("+redo.length+" خطوة)":"");r.title=r.dataset.tip}}catch(e){}}
function snap(){
 const j=JSON.stringify({c:S.clips,t:S.tracks});
 if(hist.length&&hist[hist.length-1]===j){S.dirty=true;return}
 hist.push(j);
 while(hist.length>60||(hist.length>10&&histBytes()>6e6))hist.shift();
 redo=[];S.dirty=true;histUI()}
/* سجل التراجع الموحّد: Ctrl+Z وزر التراجع بيروحوا لسجل gm-keys (HIST)،
   فلازم كل تعديل على التايم لاين يتسجل فيه — قبل كده القص/التقسيم/المسح
   ما كانوش بيتسجلوا، فأول تراجع كان بيرجّع حالة قديمة (أو مشروع تاني خالص). */
function histCommit(label){
 /* وقت الإفلات بنكتم الالتقاط: العنصر بيتخلق في مكانه الافتراضي وبعدها بياخد مسار
    المستخدم ووقته، فلو سجّلنا في النص بيبقى فيه خطوتين تراجع للإفلات الواحد. */
 if(window.__DROPPING)return;
 try{if(window.GMKEYS&&GMKEYS.commit)GMKEYS.commit(undefined,label)}catch(e){}
 /* كل خطوة المستخدم خلّصها بتتكتب على القرص بعد ٤٠٠ مللي: الانقطاع المفاجئ
    كان بيضيّع آخر ثانيتين (localStorage) لخمسة (ملف القرص). */
 try{saveSoon()}catch(e){}}
function saveSoon(){try{clearTimeout(saveSoon.i);saveSoon.i=setTimeout(function(){
 try{if(window.S&&S.clips.length&&!S.__demo){forceAutosave();if(window.__gmFlushSave)window.__gmFlushSave()}}catch(e){}},400)}catch(e){}}
function redoStep(){if(!redo.length)return;hist.push(JSON.stringify({c:S.clips,t:S.tracks}));
 while(hist.length>60||(hist.length>10&&histBytes()>6e6))hist.shift();
 restore(redo.pop());histUI()}
try{window.redoStep=redoStep;window.snap=snap;window.histUI=histUI}catch(e){}
function toast(m){const t=$("#toast");t.textContent=m;t.style.display="block";clearTimeout(toast.i);toast.i=setTimeout(()=>t.style.display="none",1800)}
function stNote(m,ms){try{const t=$("#toast");if(!t)throw 0;t.textContent=String(m==null?"":m);t.style.display="block";clearTimeout(stNote.i);stNote.i=setTimeout(()=>t.style.display="none",ms||3600)}catch(e){try{console.warn(m)}catch(x){}}}
const KN={media:"فيديو",audio:"صوت",text:"نص",shape:"عناصر",bg:"خلفية",fx:"مؤثرات"};
function newTrack(k,after){const n=S.tracks.filter(t=>t.k===k).length+1;const tr={id:S.tid++,k,n:KN[k]+" "+n};
 let i=S.tracks.map(t=>t.k).lastIndexOf(k);
 if(i>=0){if(k==="media")S.tracks.splice(i,0,tr);else S.tracks.splice(i+1,0,tr);return tr}
 if(k==="audio"){S.tracks.push(tr);return tr}
 const OV=["fx","text","shape"];let lastOv=-1;S.tracks.forEach((t,ix)=>{if(OV.indexOf(t.k)>=0)lastOv=ix});
 S.tracks.splice(lastOv+1,0,tr);
 if(lastOv>=0){try{toast("المسار الجديد اتحط تحت مسارات النص — اسحبه فوق لو عايزه يغطيها")}catch(e){}}
 return tr}
function kindOfTrack(id){const t=S.tracks.find(x=>x.id===id);return t?t.k:null}
function noOverlap(trackId,c){return !S.clips.some(o=>o!==c&&o.track===trackId&&o.start<c.start+c.dur-1e-6&&c.start<o.start+o.dur-1e-6)}
/* أقرب مكان فاضي على نفس المسار من نقطة معيّنة: بنزحف على الكليبات اللي بتتقاطع
   مع بداية العنصر لحد ما نلاقي فراغ يكفي مدته. */
function freeSlotOn(trackId,c,from){
 const du=Math.max(.05,+c.dur||0);
 const others=S.clips.filter(o=>o!==c&&o.track===trackId).sort((a,b)=>a.start-b.start);
 let st=Math.max(0,+from||0);
 for(const o of others){const oe=o.start+(+o.dur||0);if(st<oe-1e-6&&st+du>o.start+1e-6)st=oe}
 return st}
function placeFree(c,prefId){const k=kindOfTrack(prefId)||kindOfTrack(c.track)||"media";
 const cands=S.tracks.filter(t=>t.k===k).map(t=>t.id),order=[prefId,...cands.filter(id=>id!==prefId)].filter(id=>id!=null);
 for(const id of order)if(noOverlap(id,c))return{id,made:false};
 /* مفيش مكان على أي مسار من النوع ده: العنصر بيفضل على المسار اللي اتحط عليه
    وبينزاح لأقرب مكان فاضي بعده. قبل كده كل عنصر زيادة كان بيفتح مسار جديد،
    فالمشروع بيوصل ٧ مسارات من غير ما المستخدم يطلب مسار. */
 const target=(prefId!=null&&kindOfTrack(prefId)===k)?prefId:(cands[0]!=null?cands[0]:null);
 if(target!=null){const st=freeSlotOn(target,c,c.start);c.start=st;return{id:target,made:false,shifted:true}}
 const tr=newTrack(k);return{id:tr.id,made:true}}
/* قفز لأعلى: لو العناصر وقعت على مكان مشغول، تروح لأقرب مسار من نفس النوع فوق فيه مكان فاضي، وإلا يتعمل مسار جديد فوق المسار الأصلي (الكل مع بعض) */
function jumpUp(list,fromId){const k=kindOfTrack(fromId)||kindOfTrack(list[0].track)||"media";const idx=S.tracks.findIndex(t=>t.id===fromId);
 const fits=id=>list.every(c=>S.clips.every(o=>o===c||list.includes(o)||o.track!==id||!(o.start<c.start+c.dur-1e-6&&c.start<o.start+o.dur-1e-6)));
 for(let i=idx-1;i>=0;i--){const t=S.tracks[i];if(t.k!==k||t.lock||t.hid)continue;if(fits(t.id)){list.forEach(c=>c.track=t.id);return{id:t.id,made:false}}}
 /* مفيش مسار فاضي فوق: العناصر بتفضل على نفس المسار وبتنزاح لأقرب مكان فاضي
    بعده، بدل ما السحب يفتح مسار جديد من غير ما المستخدم يطلب. */
 if(kindOfTrack(fromId)){const base=Math.min(...list.map(c=>c.start));
  const st=freeSlotOn(fromId,{dur:Math.max(...list.map(c=>c.start+c.dur))-base},base);
  const d=st-base;list.forEach(c=>{c.track=fromId;c.start=Math.max(0,c.start+d)});
  return{id:fromId,made:false,shifted:true}}
 const n=S.tracks.filter(t=>t.k===k).length+1;const tr={id:S.tid++,k,n:KN[k]+" "+n};S.tracks.splice(Math.max(0,idx),0,tr);list.forEach(c=>c.track=tr.id);return{id:tr.id,made:true}}
function freeTrack(k,st,du,c){const ts=S.tracks.filter(t=>t.k===k);if(k!=="media"&&k!=="audio")return ts[0]||newTrack(k);
 for(const t of ts){if(!S.clips.some(o=>o.track===t.id&&o.start<st+du&&st<o.start+o.dur))return t}
 /* مفيش مسار من النوع ده فيه فراغ في الوقت ده: بنستخدم أول مسار ونزحف بالعنصر
    لأقرب فراغ بعده — بدل ما كل عنصر يفتح مسار جديد. */
 if(ts[0]&&c){const st2=freeSlotOn(ts[0].id,c,st);return{id:ts[0].id,shifted:true,start:st2,k,n:ts[0].n,mute:ts[0].mute,hid:ts[0].hid,lock:ts[0].lock}}
 if(ts[0]){const st2=freeSlotOn(ts[0].id,{dur:du},st);return{id:ts[0].id,shifted:true,start:st2,k,n:ts[0].n,mute:ts[0].mute,hid:ts[0].hid,lock:ts[0].lock}}
 return newTrack(k)}
function addTrack(k){
 snap();newTrack(k);buildTL();
 /* إضافة مسار تعديل هيكلي: لازم تتسجل خطوة في نفس اللحظة. قبل كده كانت مستنية
    نبضة الالتقاط الدورية (~١.٥ ثانية)، فأول Ctrl+Z بعد الإضافة مكانش بيعمل حاجة. */
 try{histCommit("إضافة مسار "+KN[k])}catch(e){}
 toast("تم إضافة مسار "+KN[k])}
function delTrack(id){const tr=S.tracks.find(t=>t.id===id);if(S.tracks.filter(t=>t.k===tr.k).length<2&&(tr.k==="media"||tr.k==="audio"))return toast("لازم يفضل مسار واحد");snap();S.clips=S.clips.filter(c=>c.track!==id);S.tracks=S.tracks.filter(t=>t.id!==id);S.sel=null;buildTL();insp();req()}
function addClip(c,sel=true){
 try{if(arguments[1]!==false)S.__demo=false}catch(e){}
 /* إفلات بلاطة من المكتبة: بعض البلاطات (الفيديو والصورة من الخامات) بتتحمّل بعد
    الإفلات، فالكليب بيتخلق بعد ما المعالج خلص. الهدف اللي المستخدم سابه عليه بيتحفظ
    هنا وبيتطبّق على أول كليب بيتخلق في الثواني اللي بعدها. */
 try{
  const _dt=window.__DROP_TARGET;
  if(_dt&&Date.now()-_dt.t<9000&&!c.start&&c.start!==0){
   if(_dt.track!=null){const _tr=S.tracks.find(t=>t.id===_dt.track);if(_tr&&!_tr.lock&&!_tr.hid)c.track=_dt.track}
   c.start=Math.max(0,+_dt.start||0);
   window.__DROP_TARGET=null;
   /* خطوة تراجع واحدة للإفلات غير المتزامن: بنكتم الالتقاط لحد ما الكليب يستقر،
      وبعدها بنسجّل مرة واحدة. */
   /* بنستنى الحالة تستقر فعلًا (مش مدة ثابتة): بنقارن بصمة الحالة كل ٢٥٠ مللي،
      وأول ما تتطابق مرتين ورا بعض بنسجّل خطوة واحدة ونفكّ الكتم. */
   window.__DROPPING=1;
   (function settle(){
    let last=null,tries=0;
    const tick=function(){
     tries++;
     let k=null;try{k=GMKEYS.currentKey&&GMKEYS.currentKey()}catch(e){}
     if(k&&k===last){window.__DROPPING=0;try{histCommit()}catch(e){}return}
     last=k;
     if(tries>8){window.__DROPPING=0;try{histCommit()}catch(e){}return}
     setTimeout(tick,250);
    };
    setTimeout(tick,250);
   })();
  }
 }catch(e){}
 c.id=S.uid++;c.start??=S.t;c.dur??=(S.defDur||5);
 /* الخلفية بتستبدل اللي قبلها: المستخدم بيختار خلفية عشان يغيّرها، مش عشان القديمة تفضل
    مستخبية تحته وتطلع بعد ما الجديدة تخلص. بنشيل كليبات الخلفية اللي بتتقاطع مع المدى
    الجديد، والجديدة بتاخد نفس المسار. الشيل بيحصل قبل snap() فالتراجع بيرجّع الاتنين
    في خطوة واحدة. */
 let _bgOld=0,_bgTrack=null;
 try{
  if(c.type==="bg"){
   const _s=+c.start||0,_e=_s+(+c.dur||(S.defDur||5));
   const _dead=(S.clips||[]).filter(o=>o&&o!==c&&o.type==="bg"&&(+o.start||0)<_e-1e-6&&(+o.start||0)+(+o.dur||0)>_s+1e-6);
   if(_dead.length){
    _bgOld=_dead.length;_bgTrack=_dead[0].track;
    S.clips=S.clips.filter(o=>_dead.indexOf(o)<0);
    if(_dead.some(o=>String(o.id)===String(S.sel)))S.sel=null;
   }
  }
 }catch(e){}
 if(typeof c.track==="string"){const _ft=(_bgTrack!=null)?{id:_bgTrack}:freeTrack(c.track,c.start,c.dur,c);c.track=_ft.id;if(_ft.shifted&&_ft.start!=null)c.start=_ft.start}
 /* لو المسار اللي وقع عليه العنصر مشغول في نفس اللحظة، بنحطه على أول مسار
    فاضي من نفس النوع (وبنعمل مسار جديد لو كله مشغول) بدل ما يتكدس فوق غيره
    ويختفي. ده placeFree اللي كان مكتوب ومش مستعمل. */
 try{if(!noOverlap(c.track,c)){const _pf=placeFree(c,c.track);if(_pf&&_pf.id!=null)c.track=_pf.id}}catch(e){}
 c.p??={};if(c.type==="text"&&!c.p.font)c.p.font=DEF_FONT;c.trIn??="none";c.trOut??="none";c.trD??=.5;c.filt??="none";snap();S.clips.push(c);
 /* استبدال الخلفية عملية واحدة للمستخدم، فسجل التراجع (HIST في gm-keys) بيسجّل
    خطوة واحدة زي أي إضافة عنصر — دوسة تراجع واحدة بترجّع الخلفية القديمة. */
 try{if(_bgOld)toast("الخلفية القديمة اتشالت")}catch(e){}
 /* النص الجديد افتراضيًا بيتكتب كلمة كلمة ومتزامن مع الصوت اللي تحته */
 /* النص الجديد بيظهر كامل من أول فريم. الكشف كلمة بكلمة بقى اختيار صريح
    من لوحة النص (كشف كلمة بكلمة)، مش افتراضي — قبل كده أي عنوان بيتضاف كان
    بيتحوّل لكابشن كلمة كلمة من غير ما المستخدم يطلب. */
 if(c.start+c.dur>S.dur)S.dur=Math.ceil(c.start+c.dur);if(sel)S.sel=c.id;
 /* الكاميرا 3D شغالة؟ الطبقة الجديدة تدخل المشهد فوراً بدل ما تفضل مسطّحة */
 try{if(window.CAM3&&S.cam3&&S.cam3.on&&CAM3.ensure3D)CAM3.ensure3D(true)}catch(e){}
 /* إضافة عنصر واحد بتبني فورًا زي الأول؛ لكن إضافة كتير في نفس اللحظة (استيراد/لصق) بتتبني مرة واحدة
    في آخر الطابور بدل ما تعيد بناء التايم لاين لكل عنصر */
 if(!_tlB){_tlB=1;tlTouch([c.track]);buildTL();Promise.resolve().then(function(){_tlB=0;if(_tlBq){_tlBq=0;try{buildTL()}catch(e){}}})}else{_tlBq=1;window.__TLPATCH=null}
 req();inspSoon();try{stAudioPrep()}catch(e){}return c}
let _tlB=0,_tlBq=0;
/* لوحة الخصائص بتتبني بعد ما التايم لاين يرسم — بناؤها بيفرض layout على الصفحة كلها
   وكان بيأخّر أول فريم بعد إضافة العنصر. إضافة كتير في نفس اللحظة بتتجمع في مرة واحدة. */
let _inspS=0;
function inspSoon(){if(_inspS)return;_inspS=1;const run=function(){_inspS=0;try{insp()}catch(e){}};if(window.requestIdleCallback)requestIdleCallback(run,{timeout:220});else requestAnimationFrame(run)}
const sel=()=>clipById(S.sel);
function clipById(v){return (S.clips||[]).find(c=>String(c.id)===String(v))}
function isSel(c){return !!c&&(c.id===S.sel||(S.msel||[]).includes(c.id))}
function mselList(){const a=(S.msel||[]).map(id=>clipById(id)).filter(Boolean);const p=sel();if(!a.length)return p?[p]:[];if(p&&!a.some(c=>c.id===p.id))a.unshift(p);return a}
function setSel(ids,primary){S.msel=[...new Set(ids)];S.sel=primary??(S.msel[0]??null);buildTL();insp()}
function selectAllClips(){const ids=S.clips.filter(c=>{const t=S.tracks.find(x=>x.id===c.track);return !(t&&t.hid)}).map(c=>c.id);
 if(!ids.length){toast("مفيش عناصر على التايم لاين");return}
 setSel(ids,ids[0]);toast("اتحدد "+ids.length+" عنصر — Delete يحذفهم، Ctrl+D ينسخهم، والسحب بتحركهم كلهم")}

// ================= RENDER =================
const GCV=[document.createElement("canvas"),document.createElement("canvas")];
function glActive(t){for(const c of S.clips){if(t<c.start||t>=c.start+c.dur)continue;const lt=t-c.start,ti=TRANS[c.trIn],to=TRANS[c.trOut];
  if(ti&&ti.gl!==undefined&&lt<c.trD)return{c,i:ti.gl,p:lt/c.trD,inn:true};const rem=c.dur-lt;if(to&&to.gl!==undefined&&rem<c.trD)return{c,i:to.gl,p:1-rem/c.trD,inn:false}}return null}
let MB=1,MBF=0;
function clipXform(c,t,w,h){const P=c.kf?Object.assign({},c.p,kfP(c,t-c.start)):c.p,o=trState(c,t,w,h);return{x:(P.x??.5)*w+o.tx,y:(P.y??.5)*h+o.ty,s:o.s*(P.sc||1),r:o.rot+(P.rot||0)}}
const MBLAY=document.createElement("canvas");
function drawClipMB(ctx,c,t,w,h){const mb=c.p.mb||0;if(mb<=0||c.type==="bg")return drawClip(ctx,c,t,w,h);
 const sh=.004+mb*.04,a=clipXform(c,t-sh,w,h),b=clipXform(c,t+sh,w,h),m=Math.min(w,h)*.5;
 const d=Math.hypot(b.x-a.x,b.y-a.y)+Math.abs(b.r-a.r)*m+Math.abs(b.s-a.s)*m;
 if(d<1.2)return drawClip(ctx,c,t,w,h);
 const k=Math.min(26,Math.max(3,Math.round(3+mb*4+d/14)));
 /* مسار الحركة بيترسم في طبقة لوحده بالجمع (lighter) وبعدين يتلزق مرة واحدة.
    الرسم المباشر على الكادر كان بيعتّم الصورة: كل لقطة بتترسم بشفافية صغيرة
    فوق الأسود فدقة اللون بتضيع مع كل تراكم (الخلفية 31 كانت بتبقى 1). */
 const cv=ctx.canvas,W=cv.width|0,H=cv.height|0;
 if(!W||!H)return drawClip(ctx,c,t,w,h);
 if(MBLAY.width!==W||MBLAY.height!==H){MBLAY.width=W;MBLAY.height=H}
 const g=MBLAY.getContext("2d");
 g.setTransform(1,0,0,1,0,0);g.globalCompositeOperation="source-over";g.globalAlpha=1;g.filter="none";g.clearRect(0,0,W,H);
 let M=null;try{M=ctx.getTransform()}catch(e){M=null}
 g.setTransform(M||new DOMMatrix([CS||1,0,0,CS||1,0,0]));
 /* متوسط جاري: أول لقطة كاملة، وكل لقطة بعدها بوزن 1/(i+1) — النتيجة متوسط
    اللقطات بالظبط (source-over عادي، مش جمع) فالصورة ما بتفتحش ولا بتعتّم. */
 /* ذيل الحركة الأول (لقطات خفيفة)، وبعده الفريم الحالي كامل في الآخر:
    كده سطوع الفريم مضمون 100% ومفيش تعتيم من التراكم، والذيل بيبان حوالين
    حواف العنصر المتحرك — اللي هو بالظبط اللي المفروض يبان. */
 const oM=MB,oF=MBF;MBF=oF;
 for(let i=0;i<k;i++){MB=oM/(i+1);drawClip(g,c,t,w,h,-sh+2*sh*i/(k-1));}
 MB=oM;MBF=oF;
 ctx.save();ctx.setTransform(1,0,0,1,0,0);ctx.globalAlpha=1;ctx.globalCompositeOperation="source-over";ctx.filter="none";
 ctx.drawImage(MBLAY,0,0);ctx.restore()}
const LAYC=document.createElement("canvas");
const BLMODES={normal:"source-over",add:"lighter",screen:"screen",multiply:"multiply",overlay:"overlay",
 "soft-light":"soft-light","hard-light":"hard-light",difference:"difference",exclusion:"exclusion",
 darken:"darken",lighten:"lighten","color-dodge":"color-dodge","color-burn":"color-burn",hue:"hue",saturation:"saturation",color:"color",luminosity:"luminosity"};
const BLNAMES={normal:"عادي",add:"جمع (إضاءة)",screen:"شاشة",multiply:"ضرب",overlay:"تراكب","soft-light":"ضوء ناعم","hard-light":"ضوء قوي",difference:"فرق",exclusion:"استبعاد",darken:"تغميق",lighten:"تفتيح","color-dodge":"تفتيح لوني","color-burn":"حرق لوني",hue:"تدرج",saturation:"تشبع",color:"لون",luminosity:"سطوع"};
function lIcon(k,sz){const P={eye:'<path d="M1.5 12S5 5.5 12 5.5 22.5 12 22.5 12 19 18.5 12 18.5 1.5 12 1.5 12z"/><circle cx="12" cy="12" r="3.2"/>',
 eyeoff:'<path d="M3 3l18 18"/><path d="M10.6 6.1A9.9 9.9 0 0 1 12 6c7 0 10.5 6 10.5 6a17 17 0 0 1-3.2 3.9M6.4 8.1A17.6 17.6 0 0 0 1.5 12S5 18 12 18a9.7 9.7 0 0 0 3.6-.7"/>',
 lock:'<rect x="4.5" y="10.5" width="15" height="10" rx="2.2"/><path d="M8 10.5V7.8a4 4 0 0 1 8 0v2.7"/>',
 unlock:'<rect x="4.5" y="10.5" width="15" height="10" rx="2.2"/><path d="M8 10.5V7.8a4 4 0 0 1 7.6-1.6"/>',
 more:'<circle cx="6" cy="12" r="1.6"/><circle cx="12" cy="12" r="1.6"/><circle cx="18" cy="12" r="1.6"/>'}[k]||'';
 return `<svg width="${sz||14}" height="${sz||14}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round">${P}</svg>`}
const visTrack3=id=>{const tr=S.tracks.find(t=>t.id===id);return !!(tr&&!tr.hid&&(!S.tracks.some(x=>x.solo)||tr.solo))};
let CS=1;function draw(ctx,t,w,h,scale,opt){CS=scale;
 if(!opt){const g=glActive(t);if(g&&glInit()&&glProg(g.i)){const W=Math.max(2,Math.round(w*scale)),H=Math.max(2,Math.round(h*scale));GCV.forEach(c=>{if(c.width!==W||c.height!==H){c.width=W;c.height=H}});
   draw(GCV[0].getContext("2d"),t,w,h,scale,{skip:g.inn?g.c:null});draw(GCV[1].getContext("2d"),t,w,h,scale,{skip:g.inn?null:g.c});
   const r=glRun(g.i,GCV[0],GCV[1],g.p,W,H);if(r){ctx.setTransform(1,0,0,1,0,0);ctx.drawImage(r,0,0,ctx.canvas.width,ctx.canvas.height);ctx.setTransform(scale,0,0,scale,0,0);return}}}
 ctx.setTransform(scale,0,0,scale,0,0);ctx.clearRect(0,0,w,h);ctx.fillStyle="#000";ctx.fillRect(0,0,w,h);
 const act=S.clips.filter(c=>t>=c.start&&t<c.start+c.dur&&!(opt&&opt.skip===c)&&!(opt&&opt.onlyTrack&&c.track!==opt.onlyTrack));
 /* الطبقة تترسم بالكاميرا 3D لو عليها d3، وكاميرتها الخاصة شغالة أو كاميرا المشروع شغالة.
    القرار لكل كليب لوحده — مش بيتأثر بالكليب المحدد */
 const c3=window.CAM3&&!(opt&&opt.no3d)?act.filter(c=>{
  if(!(c.p&&c.p.d3)||c.type==="audio"||c.type==="fx"||!visTrack3(c.track))return false;
  if(c.cam3&&(c.cam3Own||(S.camMode||"clip")==="clip"))return !!c.cam3.on;
  return !!(S.cam3&&S.cam3.on);
 }):[];
 // camera shake
 const visTrack=id=>{const tr=S.tracks.find(t=>t.id===id);return !!(tr&&!tr.hid&&(!S.tracks.some(x=>x.solo)||tr.solo))};
 let sx=0,sy=0;for(const c of act)if(c.type==="fx"&&c.kind==="shake"&&visTrack(c.track)){const k=(c.p.amt||1)*w*.006;sx+=(rnd(Math.floor(t*30))-.5)*2*k;sy+=(rnd(Math.floor(t*30)+99)-.5)*2*k}
 ctx.save();ctx.translate(sx,sy);if(sx||sy){ctx.translate(w/2,h/2);ctx.scale(1.03,1.03);ctx.translate(-w/2,-h/2)}
 /* الكاميرا بتتقرر لكل كليب لوحده جوّه drawClip (كاميرا الكليب، أو كاميرا المشروع في وضع «المشروع»).
    مش بنعمل تحويل على الكادر كله، عشان ما يتضاعفش على كليب عنده كاميرته. */
 const projCam=(window.CAM&&S.camK&&S.camK.length&&(S.camMode||(((S.camK&&S.camK.length)||(S.camK3&&S.camK3.length))?"project":"clip"))==="project")?CAM.at(t,S.camK):null;
 const anySolo=S.tracks.some(t=>t.solo);
 for(let ti=S.tracks.length-1;ti>=0;ti--){const tr=S.tracks[ti];
  if(opt&&opt.onlyTrack&&tr.id!==opt.onlyTrack)continue;
  if(tr.hid)continue;
  if(anySolo&&!tr.solo)continue;
  const cl=act.filter(c=>c.track===tr.id&&c.type!=="audio"&&c.type!=="fx"&&!c3.includes(c));
  if(!cl.length)continue;
  const op=tr.op===undefined?1:tr.op,bl=tr.blend&&tr.blend!=="normal"?tr.blend:null;
  if(op>=.999&&!bl){for(const c of cl)drawClipMB(ctx,c,t,w,h);continue}
  const cw=ctx.canvas.width,chh=ctx.canvas.height;
  if(LAYC.width!==cw||LAYC.height!==chh){LAYC.width=cw;LAYC.height=chh}
  const lc=LAYC.getContext("2d");lc.setTransform(1,0,0,1,0,0);lc.clearRect(0,0,cw,chh);
  try{lc.setTransform(ctx.getTransform())}catch(e){lc.setTransform(CS,0,0,CS,0,0)}
  for(const c of cl)drawClipMB(lc,c,t,w,h);
  ctx.save();ctx.setTransform(1,0,0,1,0,0);
  ctx.globalAlpha=Math.max(0,Math.min(1,op));ctx.globalCompositeOperation=BLMODES[bl]||"source-over";
  ctx.drawImage(LAYC,0,0);ctx.restore()}
 ctx.restore();
 if(c3.length){
  /* الكليب اللي عليه كاميرا خاصة بيترسم بكاميرته، والباقي بكاميرا المشروع.
     الحالة العادية (مفيش ولا كليب بكاميرا خاصة): مسار واحد زي الأول بالظبط — صفر تكلفة.
     لو فيه كاميرا خاصة، بنقسّم pass لكل مسار بترتيب المسارات، عشان الكليب اللي عنده
     كاميرا ما يترسمش بعد كل الطبقات ويغطّي اللي فوقه في التايم لاين. */
  const isOwn=c=>(c.cam3Own||(S.camMode||"clip")==="clip")&&c.cam3;
  const own=c3.filter(isOwn),glob=c3.filter(c=>!isOwn(c));
  const _ovr=window.__CAM3OVR;
  const pass=(list,cam,ks)=>{if(!list||!list.length)return;
   window.__CAM3OVR={cam:cam,k:ks||[]};
   const ok=CAM3.render(ctx,list,t,w,h);if(!ok)for(const c of list)drawClipMB(ctx,c,t,w,h)};
  try{
   if(!own.length){pass(glob,S.cam3||CAM3.def(),S.camK3)}
   else{
    const ord=S.tracks.map(x=>x.id),byT={};
    for(const c of c3){const i=ord.indexOf(c.track),k=i<0?9999:i;(byT[k]=byT[k]||[]).push(c)}
    for(let ti=S.tracks.length-1;ti>=0;ti--){
     const L=byT[ti];if(!L||!L.length)continue;
     pass(L.filter(c=>!isOwn(c)),S.cam3||CAM3.def(),S.camK3);
     for(const c of L.filter(isOwn))pass([c],c.cam3,c.camK3);
    }
    const R=byT[9999];
    if(R&&R.length){pass(R.filter(c=>!isOwn(c)),S.cam3||CAM3.def(),S.camK3);for(const c of R.filter(isOwn))pass([c],c.cam3,c.camK3)}
   }
  }finally{window.__CAM3OVR=_ovr}
 }
 if(projCam){const kx=w/(S.w||w),ky=h/(S.h||h);ctx.save();ctx.translate(w/2,h/2);ctx.scale(projCam.z,projCam.z);ctx.rotate(-(projCam.rot||0));ctx.translate(-projCam.x*kx,-projCam.y*ky)}
 for(const c of act){if(c.type!=="fx"||c.kind==="shake")continue;if(!visTrack(c.track))continue;
  if(c.kind==="libfx"&&window.STFX){libFx(ctx,c,t);continue}
  const o=OVER[c.kind];if(o)o[1](ctx,w,h,t,PAL[c.pal||0],(t-c.start)/c.dur)}
 if(projCam)ctx.restore();
}

/* كليب مؤثر من المكتبة المشتركة: بياخد الصورة اللي اترسمت لحد دلوقتي ويطبق عليها
   مؤثرات الكليب بالترتيب (نفس مسار أداة الموشن بالظبط). */
function libFx(ctx,c,t){
 try{
  const fx=(c.p&&c.p.fx)||[];if(!fx.length)return;
  const cv=ctx.canvas,W=cv.width,H=cv.height;if(!W||!H)return;
  let src=document.createElement("canvas");src.width=W;src.height=H;
  const g0=src.getContext("2d");g0.setTransform(1,0,0,1,0,0);g0.drawImage(cv,0,0);
  for(const f of fx){
   const d=document.createElement("canvas");d.width=W;d.height=H;
   const dg=d.getContext("2d");
   try{
    if(f&&f.type==="cpp3d"&&(window.CPP3D||window.CPP3D2)){
     const mod=f.family==="optics"?window.CPP3D2:window.CPP3D;
     const def=(mod&&mod.defaults)?mod.defaults(f.id):null;
     if(def&&mod.apply){
      /* إعدادات الكليب بتغلب الافتراضي: القوة والشفافية والدمج */
      for(const k of ["amount","op","blend","scale","ink","accent"]) if(f[k]!=null) def[k]=f[k];
      const amt=(f.amount==null)?1:Math.max(0,Math.min(1,+f.amount));
      if(amt<1){
       /* قوة الستايل: الستايل بيتخلط مع الأصل بنسبة القوة */
       const tmp=document.createElement("canvas");tmp.width=W;tmp.height=H;
       const tg=tmp.getContext("2d");
       mod.apply(tg,def,src,W,H,t||0,false);
       dg.drawImage(src,0,0);dg.globalAlpha=amt;dg.drawImage(tmp,0,0);dg.globalAlpha=1;
      }else mod.apply(dg,def,src,W,H,t||0,false);
     }else dg.drawImage(src,0,0);
    }else STFX.apply(dg,STFX.norm(f),src,W,H,t||0,f&&f.layer==="under")
   }catch(e){continue}
   src=d;
  }
  ctx.save();ctx.setTransform(1,0,0,1,0,0);ctx.globalAlpha=1;ctx.globalCompositeOperation="source-over";
  ctx.clearRect(0,0,W,H);ctx.drawImage(src,0,0);ctx.restore();
 }catch(e){}
}
try{window.addLibFxClip=function(fx,start,dur,track){
 const t=S.tracks.find(t=>t.id===track&&t.k==="fx"&&!t.lock&&!t.hid)||S.tracks.find(t=>t.k==="fx"&&!t.lock&&!t.hid);
 if(!t&&S.tracks.some(t=>t.k==="fx"))return null;
 return addClip({type:"fx",kind:"libfx",track:t?.id??"fx",start:start==null?0:+start,
  dur:dur==null?+S.dur||6:+dur,p:{fx:fx||[{type:"fog",op:.6}]}},false);
 };
}catch(e){}

/* ================= محرك الحركة: دخول / أثناء العرض / خروج =================
   قسم «الحركة» في لوحة خصائص العنصر بيكتب في c.mo، وده اللي بيقيّم الحركة
   في مكان واحد (trState) فبتشتغل على كل أنواع العناصر: نص، شكل، ميديا، خلفية،
   fx، code، studio. الحالة الناتجة بتتدمج مع الانتقالات والفيزياء زي ما هي. */
const MO_FAM={
 in:[["none","بدون"],["fade","تلاشي"],["slide","انزلاق"],["zoom","تكبير"],["rotate","دوران"],["blur","تمويه"],["bounce","ارتداد"],["flip","قلب"],["reveal","كشف"]],
 during:[["none","بدون"],["pan","تحريك"],["zoom","تكبير/تصغير"],["rotate","دوران"],["shake","اهتزاز"],["opacity","شفافية"]],
 out:[["none","بدون"],["fade","تلاشي"],["slide","انزلاق"],["zoom","تصغير"],["rotate","دوران"],["blur","تمويه"],["bounce","ارتداد"],["flip","قلب"],["reveal","كشف"]]
};
const MO_MOVES={
 in:{
  fade:[["fade","تلاشي"],["fadeUp","تلاشي وصعود"],["fadeDown","تلاشي وهبوط"]],
  slide:[["slideSmooth","انزلاق ناعم"],["slideLinear","انزلاق خطي"],["slideBounce","انزلاق مرتد"]],
  zoom:[["zoomIn","تكبير للداخل"],["zoomOutIn","تصغير للداخل"],["zoomBlur","تكبير ضبابي"]],
  rotate:[["rotCW","دوران مع العقارب"],["rotCCW","دوران عكس العقارب"],["spinIn","لفة كاملة"]],
  blur:[["blurFade","ظهور ضبابي"],["blurZoom","تكبير ضبابي"]],
  bounce:[["dropBounce","سقوط مرتد"],["popBounce","ظهور مرتد"]],
  flip:[["flipH","قلب أفقي"],["flipV","قلب رأسي"]],
  reveal:[["wipeR","كشف من اليمين"],["wipeL","كشف من الشمال"],["wipeU","كشف من فوق"],["wipeD","كشف من تحت"]]
 },
 during:{
  pan:[["panR","تحريك لليمين"],["panL","تحريك لليسار"],["panU","تحريك لأعلى"],["panD","تحريك لأسفل"]],
  zoom:[["zoomSlowIn","تكبير بطيء"],["zoomSlowOut","تصغير بطيء"],["zoomPulse","نبض"]],
  rotate:[["rotSlow","دوران بطيء"],["rotTilt","ميل وأرجحة"]],
  shake:[["shake","اهتزاز"],["float","طفو"],["bob","نط"],["wave","موجة"]],
  opacity:[["fadePulse","نبض الشفافية"],["flicker","وميض"]]
 }
};
MO_MOVES.out=MO_MOVES.in;
/* الحركات اللي بتتكرر (لها وقت لفة وعدد لفات) مقابل اللي بتتمرة واحدة على طول الكليب */
const MO_LOOPY={during:{shake:1,opacity:1}};
const MO_DIRTYPES={in:{slide:1,reveal:1},out:{slide:1,reveal:1},during:{pan:1}};
function moNew(){return{on:true,
 in:{type:"none",move:"fade",dir:"r",power:1,dur:.6},
 during:{type:"none",move:"zoomSlowIn",dir:"r",zoom:1.15,rot:3,op:.6,turn:3,delay:0,loops:0,forever:false},
 out:{type:"none",move:"fade",dir:"r",power:1,dur:.6}}}
/* قراءة بس: نفس شكل moDef لكن من غير ما تكتب c.mo على المشروع.
   كارت الحركة في لوحة الخصائص كان بينشئ mo لمجرد إنه اترسم، فالسجل يشوف
   تعديل وهمي بعد أي اختيار لكليب. */
function moRead(c){const m=c.mo||moNew(),d=moNew();const o={};for(const k in d)o[k]=Object.assign({},d[k],m[k]||{});
 o.on=(m.on===undefined)?true:m.on;for(const k2 in m)if(!(k2 in o))o[k2]=m[k2];return o}
function moDef(c){if(!c.mo)c.mo=moNew();const m=c.mo,d=moNew();
 ["in","during","out"].forEach(k=>{m[k]=Object.assign({},d[k],m[k]||{})});if(m.on===undefined)m.on=true;return m}
/* مرحلة واحدة: p=1 يعني العنصر ظاهر طبيعي، p=0 يعني مخفي/بره مكانه.
   الدخول بيمشي p من 0 لـ1، والخروج بيستخدم نفس الدالة بـp = المتبقي/المدة. */
function moStage(fam,mv,dir,k,p){
 const o={},EO=x=>1-Math.pow(1-clamp(x),3),EB=x=>{const c1=1.70158,c3=c1+1,q=clamp(x)-1;return 1+c3*q*q*q+c1*q*q};
 const e=EO(p),dirv=dir==="l"?[-1,0]:dir==="u"?[0,-1]:dir==="d"?[0,1]:[1,0];
 if(fam==="fade"){o.a=e;if(mv==="fadeUp")o.ty=(1-e)*.09*k;else if(mv==="fadeDown")o.ty=-(1-e)*.09*k}
 else if(fam==="slide"){const t=mv==="slideLinear"?p:(mv==="slideBounce"?EB(p):e),r=1-t;
  o.a=clamp(p*2.6);o.tx=dirv[0]*r*.35*k;o.ty=dirv[1]*r*.35*k}
 else if(fam==="zoom"){
  if(mv==="zoomOutIn"){o.a=p;o.s=1.6-.6*e}
  else if(mv==="zoomBlur"){o.a=p;o.s=1.8-.8*e;o.blur=(1-p)*26*k}
  else{o.a=clamp(p*2.2);o.s=.4+.6*e}}
 else if(fam==="rotate"){const tot=mv==="spinIn"?2*Math.PI:(mv==="rotCCW"?-.7:.7);
  o.a=clamp(p*2.2);o.rot=(1-e)*tot*k;o.s=.85+.15*e}
 else if(fam==="blur"){o.a=clamp(p*1.6);o.blur=(1-e)*28*k;if(mv==="blurZoom")o.s=1.6-.6*e}
 else if(fam==="bounce"){
  if(mv==="popBounce"){o.a=clamp(p*4);o.s=Math.max(0,EB(p))}
  else{o.a=clamp(p*4);o.ty=-(1-EB(p))*.35*k}}
 else if(fam==="flip"){
  o.a=clamp(p*3);
  if(mv==="flipV")o.sy=Math.max(.02,Math.abs(Math.cos((1-e)*Math.PI/2)));
  else o.sx=Math.max(.02,Math.abs(Math.cos((1-e)*Math.PI/2)))}
 else if(fam==="reveal"){const w1=e;
  if(mv==="wipeL")o.rects=[[0,0,w1,1]];
  else if(mv==="wipeU")o.rects=[[0,0,1,1-w1]];
  else if(mv==="wipeD")o.rects=[[0,0,1,w1]];
  else o.rects=[[1-w1,0,w1,1]]}
 return o;
}
function moEval(c,lt,w,h){
 const m=c.mo;if(!m||m.on===false)return null;
 const o={a:1,tx:0,ty:0,s:1,sx:1,sy:1,rot:0,blur:0,rects:null};
 const add=r=>{if(!r)return;if(r.a!==undefined)o.a*=r.a;if(r.tx)o.tx+=r.tx*w;if(r.ty)o.ty+=r.ty*h;
  if(r.s)o.s*=r.s;if(r.sx)o.sx*=r.sx;if(r.sy)o.sy*=r.sy;if(r.rot)o.rot+=r.rot;if(r.blur)o.blur+=r.blur;
  if(r.rects)o.rects=(r.rects[0][2]>1||r.rects[0][3]>1)?r.rects.map(q=>[q[0]*w,q[1]*h,q[2]*w,q[3]*h]):null};
 const i=m.in||{};
 if(i.type&&i.type!=="none"){const dd=Math.max(.05,i.dur||.6);if(lt<dd)add(moStage(i.type,i.move,i.dir,i.power??1,clamp(lt/dd)))}
 const ou=m.out||{};
 if(ou.type&&ou.type!=="none"){const dd=Math.max(.05,ou.dur||.6),rem=c.dur-lt;if(rem<dd)add(moStage(ou.type,ou.move,ou.dir,ou.power??1,clamp(rem/dd)))}
 const d=m.during||{};
 if(d.type&&d.type!=="none"){
  const t0=lt-(d.delay||0);
  if(t0>0){
   const turn=Math.max(.2,d.turn||3),loopy=!!MO_LOOPY.during[d.type];
   const span=loopy?(d.forever?Infinity:turn*Math.max(1,d.loops||1)):Math.max(.1,c.dur);
   if(!(loopy&&!d.forever&&d.loops>0&&t0>=span)){
    const ph=(t0%turn)/turn,q=clamp(t0/span),k=1;
    const z=Math.max(.2,d.zoom??1.15),rd=(d.rot??3)*Math.PI/180,op=clamp(d.op??.6);
    const dirv=d.dir==="l"?[-1,0]:d.dir==="u"?[0,-1]:d.dir==="d"?[0,1]:[1,0];
    if(d.type==="pan"){o.s*=z;o.tx+=dirv[0]*(q-.5)*(z-1)*w;o.ty+=dirv[1]*(q-.5)*(z-1)*h}
    else if(d.type==="zoom"){
     if(d.move==="zoomSlowOut")o.s*=1+(z-1)*(1-q);
     else if(d.move==="zoomPulse")o.s*=1+(z-1)*(.5-.5*Math.cos(ph*Math.PI*2));
     else o.s*=1+(z-1)*q}
    else if(d.type==="rotate"){
     if(d.move==="rotTilt")o.rot+=Math.sin(ph*Math.PI*2)*rd;
     else o.rot+=rd*q*Math.PI*2}
    else if(d.type==="shake"){
     if(d.move==="shake"){o.tx+=Math.sin(ph*Math.PI*6)*.012*w;o.ty+=Math.cos(ph*Math.PI*5.4)*.012*h}
     else if(d.move==="float")o.ty+=Math.sin(ph*Math.PI*2)*.014*h;
     else if(d.move==="bob")o.ty+=Math.abs(Math.sin(ph*Math.PI))*.02*h;
     else{o.tx+=Math.sin(ph*Math.PI*2)*.012*w;o.ty+=Math.cos(ph*Math.PI*2)*.008*h}}
    else if(d.type==="opacity"){
     if(d.move==="flicker")o.a*=Math.sin(ph*Math.PI*12)>-.2?1:Math.max(.1,1-op);
     else o.a*=clamp(1-op*(.5-.5*Math.cos(ph*Math.PI*2)))}}
  }}
 return o;
}
function trState(c,t,w,h){const lt=t-c.start;let o={a:1,tx:0,ty:0,s:1,sx:1,sy:1,rot:0,blur:0,clip:null,rects:null,circ:null};
 const merge=r=>{if(r.a!==undefined)o.a*=r.a;if(r.tx)o.tx+=r.tx;if(r.ty)o.ty+=r.ty;if(r.s)o.s*=r.s;if(r.sx)o.sx*=r.sx;if(r.sy)o.sy*=r.sy;if(r.rot)o.rot+=r.rot;if(r.blur)o.blur+=r.blur;if(r.clip)o.clip=r.clip;if(r.rects)o.rects=r.rects;if(r.circ!==undefined)o.circ=r.circ};
 if(c.p&&c.p.a12&&window.A12){const r=A12.eval(c.p.a12,lt);merge({tx:r.tx*w,ty:r.ty*h,sx:r.sx,sy:r.sy,s:r.s,rot:r.rot,a:r.a})}
 /* انتقال بمفتاح مش موجود في TRANS (مشروع قديم، انتقال اتغيّر اسمه، أو مفتاح
    حركة اتكتب في trIn) كان بيرمي «Cannot read properties of undefined (reading 'f')»
    ويوقّع الرسم كله — في المعاينة وفي التصدير. المفتاح المجهول = مفيش انتقال. */
 const _ti=TRANS[c.trIn],_to=TRANS[c.trOut];
 if(c.trIn!=="none"&&lt<c.trD&&_ti&&_ti.f)merge(_ti.f(clamp(lt/c.trD),w,h,t));
 const rem=c.dur-lt;if(c.trOut!=="none"&&rem<c.trD&&_to&&_to.f)merge(_to.f(clamp(rem/c.trD),w,h,t));
 try{const _mo=moEval(c,lt,w,h);if(_mo)merge(_mo)}catch(e){}
 return o}
function drawClip(ctx,c,t,w,h,dt){
 c=(window.KFX&&KFX.apply(c,t))||c;
 const tr=t+(dt||0),lt=tr-c.start,ltr=t-c.start,P=c.kf?Object.assign({},c.p,kfP(c,lt)):c.p,px=(P.x??.5)*w,py=(P.y??.5)*h,o=trState(c,tr,w,h);
 if(c.parent&&window.PARENT){if(PARENT.sync)PARENT.sync(c);const pr=PARENT.xf(c,t);o.tx+=pr.tx*w;o.ty+=pr.ty*h;o.s*=pr.s;o.rot+=pr.rot;o.a*=pr.a;if(PARENT.crop)PARENT.crop(c,P,t)}
 let cxm=c.type==="media"||c.type==="bg"?w/2:px,cym=c.type==="media"||c.type==="bg"?h/2:py;
 ctx.save();
 const f=[FILT[c.filt]?.[1]||"",P.ac?"contrast(1.12) saturate(1.2) brightness(1.04)":"",(window.TM?TM.frag(c):""),o.blur?`blur(${o.blur*w/1080}px)`:""].filter(Boolean).join(" ");if(f)ctx.filter=f;
 ctx.globalAlpha=clamp(o.a)*(P.op??1)*fadeG(c,lt)*(MB||1);
 if(MBF)ctx.filter=(ctx.filter&&ctx.filter!=="none"?ctx.filter+" ":"")+`blur(${MBF*w/1080}px)`;
 if(P.sh){ctx.shadowColor="rgba(0,0,0,.6)";ctx.shadowBlur=P.sh*w/1080;ctx.shadowOffsetY=P.sh*.4*w/1080;ctx.shadowOffsetX=P.sh*.15*w/1080} if(P.bm)ctx.globalCompositeOperation=P.bm;if(P.bl)ctx.filter=(ctx.filter&&ctx.filter!=="none"?ctx.filter+" ":"")+`blur(${P.bl*w/1080}px)`;
 if(o.rects){ctx.beginPath();for(const r of o.rects)ctx.rect(r[0],r[1],r[2],r[3]);ctx.clip()}
 if(o.clip){ctx.beginPath();ctx.rect(...[o.clip[0],o.clip[1],o.clip[2]-o.clip[0],o.clip[3]-o.clip[1]]);ctx.clip()}
 if(c.type==="media"&&(P.cl||P.cr||P.ct||P.cb)){ctx.beginPath();ctx.rect(w*(P.cl||0),h*(P.ct||0),w*(1-(P.cl||0)-(P.cr||0)),h*(1-(P.ct||0)-(P.cb||0)));ctx.clip()}
 if(c.type==="media"&&P.rad){const _rr=Math.max(0,+P.rad)*(w/1080);const _x0=w*(P.cl||0),_y0=h*(P.ct||0),_ww=w*(1-(P.cl||0)-(P.cr||0)),_hh=h*(1-(P.ct||0)-(P.cb||0));ctx.beginPath();if(ctx.roundRect)ctx.roundRect(_x0,_y0,_ww,_hh,_rr);else ctx.rect(_x0,_y0,_ww,_hh);ctx.clip()}
 if(o.circ!==null){ctx.beginPath();ctx.arc(cxm,cym,Math.hypot(w,h)*o.circ,0,7);ctx.clip()}
 if(c.type==="media"||c.type==="bg"){if(P.x!==undefined)o.tx+=(P.x-.5)*w;if(P.y!==undefined)o.ty+=(P.y-.5)*h}
 const crx=Math.cos((P.rx||0)*Math.PI/180),cry=Math.cos((P.ry||0)*Math.PI/180);
 ctx.translate(cxm+o.tx,cym+o.ty);ctx.rotate(o.rot+(P.rot||0)*(c.kf&&c.kf.rot?Math.PI/180:1));ctx.transform(1,Math.sin((P.ry||0)*Math.PI/180)*.18,Math.sin((P.rx||0)*Math.PI/180)*.18,1,0,0);ctx.scale(o.s*o.sx*(P.sc||1)*(P.stx||1)*(Math.abs(cry)<.02?.02:cry),o.s*o.sy*(P.sc||1)*(P.sty||1)*(Math.abs(crx)<.02?.02:crx));ctx.translate(-cxm,-cym);
 if(c.type==="media"&&window.__cropEdit!==c.id&&(P.kx0||P.ky0||P.kx1<1||P.ky1<1)){const x0=(P.kx0||0)*w,y0=(P.ky0||0)*h;ctx.beginPath();ctx.rect(x0,y0,(P.kx1??1)*w-x0,(P.ky1??1)*h-y0);ctx.clip()}
 if(c.type==="bg"){
  /* كاش لكل كليب في المساحة المحلية، والنسخ جوّه نفس تحويل الكليب —
     فالشكل مطابق للمسار العادي في كل الحالات (انتقال/دوران/زوم). */
  const _bt=t-c.start+(P.off||0);
  /* خلفيات بتعلّم دالة الرسم بتاعتها fullFps (زي مشهد الحارة المتحرك) بترسم كل
     فريم بدل كاش نص ثانية، عشان الحركة ما تبانش متقطّعة. */
  if(!window.__noBgCache&&!(BG[c.kind]&&BG[c.kind][1]&&BG[c.kind][1].fullFps)){
   const bw=Math.max(2,Math.round(w)),bh=Math.max(2,Math.round(h));
   const _bk=c.kind+"|"+(c.pal||0)+"|"+bw+"x"+bh+"|"+Math.floor(_bt*2);
   /* كاش الخلفية لازم يكون كانفاس حقيقي: المشاريع القديمة كانت بتحفظ الكاش نفسه
      فبيرجع كائن فاضي، ولازم نبنيه من جديد بدل ما نرمي فریم كامل */
   if(!c._bgc||!c._bgc2||typeof c._bgc2.setTransform!=="function"){c._bgc=document.createElement("canvas");c._bgk="";c._bgc2=c._bgc.getContext("2d")}
   const bc=c._bgc,b2=c._bgc2;
   if(c._bgk!==_bk){
    if(bc.width!==bw||bc.height!==bh){bc.width=bw;bc.height=bh}
    b2.setTransform(1,0,0,1,0,0);b2.clearRect(0,0,bw,bh);
    const _bgp=BG[c.kind];
    if(_bgp)_bgp[1](b2,bw,bh,_bt,PAL[c.pal||0]);
    else{b2.fillStyle=(PAL[c.pal||0]||["#101522"])[0];b2.fillRect(0,0,bw,bh)}
    c._bgk=_bk;
   }
   ctx.drawImage(bc,0,0,w,h);
  }else{
   const _bgp=BG[c.kind];
   if(_bgp)_bgp[1](ctx,w,h,_bt,PAL[c.pal||0]);
   else{ctx.fillStyle=(PAL[c.pal||0]||["#101522"])[0];ctx.fillRect(0,0,w,h)}
  }
 } else if(c.type==="shape"){const bob=P.float?Math.sin(t*2)*h*.01:0;drawShape(ctx,c.kind,px,py+bob,(P.w||.3)*w,(P.h||.3)*w,P.col||COLS[0],P.soft!==false)}
 else if(c.type==="code"){try{if(window.DRAW)DRAW.render(ctx,c,lt,w,h,P)}catch(e){}}
 else if(c.type==="text")drawText(ctx,c,lt,w,h,px,py);
 else if(c.type==="studio"&&window.STCLIP)STCLIP.draw(ctx,c,t,w,h,px,py);
 else if(c.type==="card"&&window.CARDS)CARDS.draw(ctx,c,t,w,h,px,py);
 else if(c.type==="wb")drawWB(ctx,c,lt,w,h,px,py,P);
 else if(c.type==="seq"&&window.NEST){NEST.paint(ctx,c,t,w,h,P,lt)}
 else if(c.type==="media"){const el=(window.IMGCACHE&&IMGCACHE.use(c,w,h))||(window.PXY&&PXY.use(c))||c.el;
   if(c.seq&&c.seq.length&&el&&el.getContext){const _i=Math.max(0,Math.min(c.seq.length-1,Math.floor(Math.max(0,ltr)*(c.fps||30))));const _im=c.seq[_i];if(_im&&_im.complete){const _g=el.getContext("2d");_g.clearRect(0,0,el.width,el.height);try{_g.drawImage(_im,0,0,el.width,el.height)}catch(e){}}}
   if(el&&(el.videoWidth||el.naturalWidth||el.width)){
   if(el.tagName==="VIDEO"){syncVideo(el,c,ltr)}else if(c.lot){const fr=c.lot.totalFrames,fp=c.lot.frameRate||30;try{c.lot.goToAndStop((ltr*fp)%Math.max(1,fr-1),true)}catch(e){}}
   const iw=el.videoWidth||el.naturalWidth||el.width,ih=el.videoHeight||el.naturalHeight||el.height;const k=(P.fit==="width"?w/iw:(P.fit==="contain"?Math.min:Math.max)(w/iw,h/ih))*(1+(P.kb?.1*lt/c.dur:0));
   const GG=window.GRADE&&window.GRADE.has(c.g)?c.g:null;
   if(P.key){const sc=Math.min(1,CS);const tw=Math.max(2,Math.round(w*sc)),th=Math.max(2,Math.round(h*sc));KT.width=tw;KT.height=th;const kx=KT.getContext("2d",{willReadFrequently:true});kx.clearRect(0,0,tw,th);kx.drawImage(el,tw/2-iw*k*sc/2,th/2-ih*k*sc/2,iw*k*sc,ih*k*sc);chroma(kx,tw,th,P.keyCol||"#00ff00",P.keyTol??.35,P.keySoft??.15,P);
    const gk=GG?GRADE.box(KT,tw,th,GG):null;if(gk)ctx.drawImage(gk,0,0,w,h);else ctx.drawImage(KT,0,0,w,h)}
   else{const dw=iw*k,dh=ih*k;const gc=GG?GRADE.box(el,dw*CS,dh*CS,GG):null;const _dy=(P.anc==='bottom'?h-dh:P.anc==='top'?0:h/2-dh/2);ctx.drawImage(gc||el,w/2-dw/2,_dy,dw,dh);
    if(P.refl){try{const _rh=Math.max(6,Math.min(dh*0.45,(+P.reflH||180)*(w/1080)));const _rc=document.createElement('canvas');_rc.width=Math.max(2,Math.round(dw));_rc.height=Math.max(2,Math.round(_rh));const _rg=_rc.getContext('2d');const _sh=(_rh/dh)*ih;
      _rg.save();_rg.translate(0,_rh);_rg.scale(1,-1);_rg.drawImage(gc||el,0,ih-_sh,iw,_sh,0,0,dw,_rh);_rg.restore();
      _rg.globalCompositeOperation='destination-in';const _lg=_rg.createLinearGradient(0,0,0,_rh);_lg.addColorStop(0,'rgba(0,0,0,.65)');_lg.addColorStop(1,'rgba(0,0,0,0)');_rg.fillStyle=_lg;_rg.fillRect(0,0,dw,_rh);
      ctx.save();ctx.globalAlpha*=clamp(+P.refl);ctx.drawImage(_rc,w/2-dw/2,_dy+dh,dw,_rh);ctx.restore();}catch(e){}}}}}
 ctx.restore();
}
const KT=document.createElement("canvas");
function chroma(x,w,h,col,tol,soft){const d=x.getImageData(0,0,w,h),a=d.data,kr=parseInt(col.slice(1,3),16),kg=parseInt(col.slice(3,5),16),kb=parseInt(col.slice(5,7),16);
 const cb=(r,g,b)=>[-.169*r-.331*g+.5*b,.5*r-.419*g-.081*b],[kcb,kcr]=cb(kr,kg,kb),T=tol*180,Sf=soft*180+1;
 for(let i=0;i<a.length;i+=4){const [pb,pr]=cb(a[i],a[i+1],a[i+2]),dd=Math.hypot(pb-kcb,pr-kcr);
  if(dd<T)a[i+3]=0;else if(dd<T+Sf){const f=(dd-T)/Sf;a[i+3]*=f;const sp=1-f;if(a[i+1]>a[i]&&a[i+1]>a[i+2])a[i+1]=Math.max(a[i],a[i+2])*sp+a[i+1]*(1-sp)}}
 x.putImageData(d,0,0)}
/* ===== سحب رأس التشغيل: المعاينة تتنقل مع المؤشر =====
   المشكلة اللي المستخدم شافها: وهو بيسحب المؤشر، الفيديو ما بيتنقلش معاه؛ ولما يسيب
   الماوس المعاينة تفضل على فريم قديم لحد ما يدوس تشغيل. السببين:
   1) syncVideo كان بيحارس بـ !v.seeking، فلما الـseek يتأخر (فيديو 1080p أو أكتر)
      ما كانش بيطلب الزمن الجديد خالص، والكليب يفضل واقف على فريم قديم.
   2) مكانش في مكان تمسك منه رأس التشغيل غير شريط المسطرة الرفيع؛ السحب على
      التايم لاين نفسه كان بيعمل تحديد/بان والمؤشر ما بيتحركش. */
function vFrameHook(v){
 if(v.__vfh||!v.requestVideoFrameCallback)return;v.__vfh=1;
 try{v.requestVideoFrameCallback(function(){v.__vfh=0;try{_rSig="";if(!S.playing)req()}catch(e){}})}catch(e){}
}
function syncVideo(v,c,lt){const sp=c.p.speed||1;v.playbackRate=sp;v.muted=!!c.p.mute;v.volume=clamp((c.kf&&c.kf.vol?kfVal(c,"vol",lt):(c.p.vol??1))*fadeG(c,lt));
 if(c.p.rev){if(!v.paused)v.pause();const wr=(c.p.in||0)+Math.max(0,c.dur-lt)*sp;if(Math.abs(v.currentTime-wr)>.03&&!v.seeking)v.currentTime=wr;return}
 const want=lt*sp+(c.p.in||0);
 if(S.playing){v.__wantT=null;if(v.paused){v.currentTime=want;v.play().catch(()=>{})}}else{if(!v.paused)v.pause();
  /* بنطلب آخر زمن مطلوب مش آخر زمن وصل له الفيديو: لو فيه seek شغّال، طلب زمن جديد
     بيلغي القديم ويروح للأحدث — وده بالظبط اللي محتاجه السحب. الحارس القديم
     (!v.seeking) كان بيخلّي الفيديو يقف مكانه طول ما هو مشغول بالـseek. */
  const prev=v.__wantT;
  const need=(prev==null)?(Math.abs(v.currentTime-want)>.03):(Math.abs(prev-want)>1/120);
  if(need){v.__wantT=want;try{v.currentTime=want}catch(e){}vFrameHook(v)}}}

const RTLRE=/[\u0590-\u08FF\uFB1D-\uFDFF\uFE70-\uFEFF]/,LTRRE=/[A-Za-z\u00C0-\u024F]/;
function capDir(s){if(RTLRE.test(s))return"rtl";if(LTRRE.test(s))return"ltr";return null}
function capWords(text,dur){const ws=String(text||"").replace(/\s+/g," ").trim().split(" ").filter(Boolean);if(!ws.length)return[];
 const tot=ws.reduce((a,w)=>a+Math.max(2,w.length)+1,0),unit=dur/tot;let t=0;
 return ws.map(w=>{const d=Math.max(.14,(Math.max(2,w.length)+1)*unit);const o={s:w,t:+t.toFixed(3),d:+d.toFixed(3)};t+=d;return o})}
/* capFit: النص بيتكتب كلمة كلمة — بنقسّم السطر كلمات ونوزّع توقيتها على مدة الصوت
   اللي تحته (لو في كليب صوت متداخل)، وإلا على مدة الكليب نفسه. */
function capFit(c){
 if(!c||c.type!=="text")return;
 const txt=String(c.text||"").trim();
 if(!txt){c.cap=false;c.words=[];return}
 let st=c.start,dur=c.dur;
 try{
  const aud=(S.clips||[]).filter(a=>a!==c&&(a.type==="audio"||a.kind==="audio"||a.track==="audio"));
  if(aud.length){
   const best=aud.map(a=>({a,o:Math.min(c.start+c.dur,a.start+a.dur)-Math.max(c.start,a.start)})).sort((x,y)=>y.o-x.o)[0];
   if(best&&best.o>0.4){st=Math.max(c.start,best.a.start);dur=Math.max(.4,Math.min(best.o,c.start+c.dur-st))}
  }
 }catch(e){}
 const ws=capWords(txt,dur||c.dur||5);
 if(!ws.length){c.cap=false;c.words=[];return}
 c.words=ws.map(w=>({s:w.s,t:+(w.t+(st-c.start)).toFixed(3),d:w.d}));
 c.cap=true;
 c.p=c.p||{};if(!c.p.cm)c.p.cm="line";
}
/* تشغيل/إطفاء الكشف كلمة بكلمة لكليب نص واحد — نقطة واحدة بتستخدمها
   كل أماكن التوجل (لوحة الخصائص وكرت تعديل النص) عشان الحالة تفضل واحدة. */
function setCapOn(c,on){
 if(!c||c.type!=="text")return false;
 try{snap()}catch(e){}
 if(on){
  c.cap=true;
  try{capFit(c)}catch(e){}
  if(!c.words||!c.words.length)c.cap=false;
 }else{c.cap=false;c.words=[]}
 try{req()}catch(e){};try{insp()}catch(e){}
 return !!c.cap;
}
/* الكلمة اللي بتتقسم عند حد العمود: آخر قطعة ما تبقّاش أقل من ٣ حروف —
   اللينك كان بيسيب «1» لوحده في آخر سطر. لو العمود نفسه أضيق من ٣ حروف،
   القاعدة ما بتتطبّقش (مستحيل) والقطعة بتفضل زي ما هي. */
function tailFix(ctx,parts,size,P,maxW,minCh){
 minCh=minCh||3;
 if(!parts||parts.length<2)return parts;
 try{
  if(P)lsFont(ctx,P,size,false);
  if(ctx.measureText("ممم").width>maxW)return parts;
 }catch(e){return parts}
 const last=parts[parts.length-1],prev=parts[parts.length-2];
 if(!last||last.length>=minCh||!prev)return parts;
 const need=minCh-last.length;
 if(prev.length<=need)return parts;
 parts[parts.length-2]=prev.slice(0,prev.length-need);
 parts[parts.length-1]=prev.slice(prev.length-need)+last;
 return parts;
}
function capDraw(ctx,c,lt,size,px,py,w,h,_d){
 const P=c.p,par=P.dir||(RTLRE.test(c.text||"")?"rtl":"ltr"),mode=P.cm||"line";
 const sp=ctx.measureText(" ").width;
 const maxW=Math.max(40,(P.cw||.86)*w);
 /* الكلمة الأطول من العمود بتتقسم بنفس قاعدة النص العادي (TXTM): قبل كده كانت
    بتفضل سطر لوحدها وتخرج برّه الكادر، لأن اللف في الكابشن كان بيلف كلمات بس. */
 const ws=[];
 (c.words||[]).forEach((x,i)=>{
  const lat=!AR_RE.test(x.s)&&LT_RE.test(x.s),dir=capDir(x.s)||par;
  lsFont(ctx,P,size,lat);const ww=ctx.measureText(x.s).width;
  if(ww<=maxW+.5){ws.push({s:x.s,t:x.t,dir:dir,lat:lat,w:ww,src:i});return}
  let cur2="",parts=[];
  for(const ch of String(x.s)){const tt=cur2+ch;lsFont(ctx,P,size,lat);
   if(cur2&&ctx.measureText(tt).width>maxW){parts.push(cur2);cur2=ch}else cur2=tt}
  if(cur2||!parts.length)parts.push(cur2);
  tailFix(ctx,parts,size,P,maxW);
  for(const pt of parts){lsFont(ctx,P,size,lat);ws.push({s:pt,t:x.t,dir:dir,lat:lat,w:ctx.measureText(pt).width,src:i,part:true})}
 });
 lsFont(ctx,P,size,false);
 const rows=[];let cur=[],cw=0;
 for(const x of ws){const add=(cur.length?sp:0)+x.w;if(cur.length&&cw+add>maxW){rows.push(cur);cur=[x];cw=x.w}else{cur.push(x);cw+=add}}
 if(cur.length)rows.push(cur);
 /* نفس القياس الحقيقي: أكبر صعود ونزول في السطر، فالسطور ما تتراكبش في الكابشن كمان */
 let _A=0,_D=0;
 for(const r of rows){let a=0,d=0;for(const x of r){lsFont(ctx,P,size,x.lat);const mm=ctx.measureText(x.s);a=Math.max(a,mm.actualBoundingBoxAscent||0);d=Math.max(d,mm.actualBoundingBoxDescent||0)}_A=Math.max(_A,a);_D=Math.max(_D,d)}
 ctx.font=txtFont(P,size,false);
 const _nat=_A+_D+Math.max(2,size*.03),lh=Math.max(_nat,size*(P.lh||1.3));
 const _bh=(rows.length-1)*lh+_nat;
 /* كتلة أطول من الكادر: نصغّر الحجم لحد ما تدخل — الكابشن ما يتقصّش */
 if(_bh>h*.94&&size>14&&(_d||0)<4){return capDraw(ctx,c,lt,size*Math.max(.55,Math.min(.94,(h*.94)/_bh)),px,py,w,h,(_d||0)+1)}
 let _top=py-_bh/2;if(_top<0)_top=0;if(_top+_bh>h)_top=Math.max(0,h-_bh);
 const y0=_top+_A,rowW=rows.map(r=>r.reduce((s,x)=>s+x.w,0)+sp*(r.length-1)),bw=Math.max(...rowW);
 let k=-1;for(let i=0;i<ws.length;i++)if(lt>=ws[i].t-.001)k=i;
 if(P.pill){rows.forEach((r,ri)=>{const wi=k>=0?r.indexOf(ws[k]):-1;
   if(mode==="word"&&wi<0)return;
   let off0=0,vw=0;
   if(mode==="word"){off0=r.slice(0,wi).reduce((s,x)=>s+x.w+sp,0);vw=ws[k].w}
   else{const vis=r.filter(x=>ws.indexOf(x)<=k);if(!vis.length)return;vw=vis.reduce((s,x)=>s+x.w,0)+sp*(vis.length-1)}
   const pad=size*.3,pw=Math.max(vw+pad*2,size*1.1);
   const edge=par==="rtl"?px+rowW[ri]/2:px-rowW[ri]/2,ph=lh*.95,pyy=y0+ri*lh;
   ctx.fillStyle=P.pill;ctx.beginPath();ctx.roundRect(par==="rtl"?edge-off0-pw+pad:edge+off0-pad,pyy-ph/2,pw,ph,size*.5);ctx.fill()})}
 /* مواضع الكلمات: كلمات لاتينية ورا بعض بتتعامل كمقطع واحد بيتقرأ من الشمال
    لليمين جوّاه (YouTube videos مش videos YouTube)، والمقطع نفسه بيتحط في مسار
    السطر (RTL أو LTR) — نفس منطق atomsVisual في مسار النص العادي. */
 const pos=new Map();
 rows.forEach((r,ri)=>{
  /* المحاذاة زي مسار النص: c في النص، r يمين العمود، l شمال العمود */
  const _al=P.al||"c";let x0;
  if(_al==="r")x0=par==="rtl"?px:px-rowW[ri];
  else if(_al==="l")x0=par==="rtl"?px+rowW[ri]:px;
  else x0=par==="rtl"?px+rowW[ri]/2:px-rowW[ri]/2;
  let i=0;
  while(i<r.length){
   const q=r[i];
   if(q.lat){
    let j=i;while(j<r.length&&r[j].lat)j++;
    const run=r.slice(i,j);
    const runW=run.reduce((s2,v2)=>s2+v2.w,0)+sp*(run.length-1);
    let xx=par==="rtl"?x0-runW:x0;
    for(const v2 of run){pos.set(v2,xx+v2.w/2);xx+=v2.w+sp}
    x0+=par==="rtl"?-(runW+sp):(runW+sp);i=j;
   }else{pos.set(q,par==="rtl"?x0-q.w/2:x0+q.w/2);x0+=par==="rtl"?-(q.w+sp):(q.w+sp);i++}
  }
 });
 rows.forEach((r,ri)=>{const y=y0+ri*lh;
  for(const x of r){const idx=ws.indexOf(x),vis=lt>=x.t-.001;
   if(vis){const _ad=Math.min(P.animD||.22,.12);const pr=clamp((lt-x.t)/_ad);
    const an=(TANIM[P.anim||"none"]||TANIM.none)[1](pr,h,w);
    const cx=pos.get(x);
    ctx.save();ctx.globalAlpha*=(an.a??1);ctx.direction=x.dir;ctx.textAlign="center";lsFont(ctx,P,size,x.lat);
    if(an.blur)ctx.filter=`blur(${an.blur}px)`;
    const dx=cx+(an.tx||0),dy=y+(an.ty||0);
    if(an.rot||an.sx||an.sy){ctx.translate(dx,dy);if(an.rot)ctx.rotate(an.rot);ctx.scale(an.sx||1,an.sy||1);ctx.translate(-dx,-dy)}
    if(P.ext){ctx.shadowColor="transparent";for(let q=Math.round(size*.09);q>=1;q--){ctx.fillStyle=P.ext;ctx.fillText(x.s,dx+q*.6,dy+q)}}
    if(P.glow){ctx.shadowColor=P.glow;ctx.shadowBlur=size*.5}else{ctx.shadowColor=P.shc||"transparent";ctx.shadowBlur=P.glow?size*.5:0}
    if(P.stroke2){ctx.lineWidth=size*(P.sw||.12)*2.2;ctx.strokeStyle=P.stroke2;ctx.lineJoin="round";ctx.strokeText(x.s,dx,dy)}
    if(P.stroke){ctx.lineWidth=size*(P.sw||.12);ctx.strokeStyle=P.stroke;ctx.lineJoin="round";ctx.strokeText(x.s,dx,dy)}
    if(!P.hollow){const _fk=fauxBoldK(P,size);
     if(_fk>0&&!x.lat){ctx.lineWidth=size*_fk;ctx.strokeStyle=((P.karaoke&&lt>=x.t+((c.words&&c.words[x.src!=null?x.src:idx]&&c.words[x.src!=null?x.src:idx].d)||0)*.999)?(P.kcol||"#ffd166"):(P.col||"#fff"));ctx.strokeText(x.s,dx,dy)}}
    if(P.hsh){ctx.fillStyle=P.hsh;ctx.fillText(x.s,dx+size*.06,dy+size*.06)}
    if(!P.hollow){const _src=(x.src!=null?x.src:idx);const _wd=(c.words&&c.words[_src]&&c.words[_src].d)||0;const _kc=(P.karaoke&&lt>=x.t+_wd*.999)?(P.kcol||"#ffd166"):null;
     let _fl=_kc||P.col||"#fff";
     if(!_kc&&P.grad){const _g=ctx.createLinearGradient(0,y-size*.6,0,y+size*.6);_g.addColorStop(0,P.grad[0]);_g.addColorStop(1,P.grad[1]);_fl=_g}
     ctx.fillStyle=_fl;ctx.fillText(x.s,dx,dy)}
    ctx.restore()}
  }});
 c._bb={w:bw+(P.pill?size*.9:size*.3),h:_bh,lines:rows.length,step:lh,top:_top};
}
function convNums(txt,style){if(!txt)return txt;if(style==="lat")return String(txt).replace(/[\u0660-\u0669]/g,function(d){return String(d.charCodeAt(0)-0x0660)});if(style==="ind")return String(txt).replace(/[0-9]/g,function(d){return String.fromCharCode(0x0660+ +d)});return txt}
function drawText(ctx,c,lt,w,h,px,py){
 const P=c.p,_ad0=c.cap?Math.min(P.animD||.22,.12):(P.animD||.6),an=(TANIM[P.anim||"none"]||TANIM.none)[1](clamp(lt/_ad0),h,w);let size=(P.size||90)*(an.s||1)*(an2s(c,lt,h,w));
 if(P.numStyle){c=Object.assign({},c,{text:convNums(c.text||"",P.numStyle)})}
 ctx.save();ctx.globalAlpha*=an.a??1;if(an.blur)ctx.filter=`blur(${an.blur}px)`;
 let an2={};if(P.animOut&&P.animOut!=="none"){const rem=c.dur-lt,dd=P.animD||.6;if(rem<dd)an2=TANIM[P.animOut][1](clamp(rem/dd),h,w)}
 const mv=P.mv&&P.mv!=="none"?TMOVE[P.mv](lt,h,w):{};
 ctx.globalAlpha*=(an2.a??1);if(an2.blur)ctx.filter=`blur(${an2.blur}px)`;
 const rollY=P.roll?(h+size*1.2)-(clamp(lt/Math.max(.1,c.dur),0,1))*(h+size*2.4):0;
 ctx.translate(px+(an.tx||0)+(an2.tx||0)+(mv.tx||0),py+(an.ty||0)+(an2.ty||0)+(mv.ty||0)+rollY);ctx.rotate((an.rot||0)+(an2.rot||0)+(mv.rot||0));ctx.scale((an.sx||1)*(an2.sx||1)*(mv.s||1),(an.sy||1)*(an2.sy||1)*(mv.s||1));ctx.translate(-px,-py);
 ctx.font=txtFont(P,size,false);ctx.textAlign=P.al==="l"?"left":P.al==="r"?"right":"center";ctx.textBaseline="alphabetic";ctx.direction="rtl";try{ctx.letterSpacing="0px"}catch(e){}
 if(c.cap&&c.words&&c.words.length){capDraw(ctx,c,lt,size,px,py,w,h);ctx.restore();return}
 let txt=c.text||"";if(an.chars!==undefined)txt=txt.slice(0,Math.ceil(txt.length*an.chars));
 /* اللف والمسافة بين السطور من محرك القياس: مسافة السطر = أكبر صعود+نزول
    حقيقي في الخط (مش size*1.3 اللي كان بيخلي السطور تتراكب في العربي)،
    وعرض العمود = P.cw (افتراضي 86% من الكادر). */
 const maxW=Math.max(40,(P.cw||.86)*w);
 let L=TXTM.layout(ctx,txt,size,P,maxW);
 /* كتلة أطول من الكادر: نصغّر الحجم بالتدريج لحد ما تدخل — النص ما يخرجش من الكادر */
 const availH=Math.max(40,h*.94);
 if(L.height>availH){let g=0;
  while(L.height>availH&&g++<14&&size>((P.size||90)*.35)){
   size=Math.max((P.size||90)*.35,size*Math.max(.55,Math.min(.97,availH/L.height)));
   L=TXTM.layout(ctx,txt,size,P,maxW)}
  ctx.font=txtFont(P,size,false)}
 const lines=L.lines,lh=L.lineStep,bw=L.width;
 /* صندوق النص جوه الكادر: ما يتقصّش عند الحدود */
 let top=py-L.height/2;if(top<0)top=0;if(top+L.height>h)top=Math.max(0,h-L.height);
 let bx0=P.al==="l"?px:P.al==="r"?px-bw:px-bw/2;
 if(bw<=w){if(bx0<0)bx0=0;if(bx0+bw>w)bx0=w-bw}
 const ax=P.al==="l"?bx0:P.al==="r"?bx0+bw:bx0+bw/2;
 c._bb={w:bw+(P.pill?size*.9:size*.3),h:L.height,lines:L.count,step:lh,top,left:bx0};
 if(P.pill){const mw=bw+size*.9;ctx.fillStyle=P.pill;ctx.beginPath();ctx.roundRect(bx0-size*.45,top-size*.1,mw,L.height+size*.2,size*.5);ctx.fill()}
 lines.forEach((l,i)=>{const y=top+i*lh+L.ascent;
  if(P.ext){ctx.shadowColor="transparent";for(let k=Math.round(size*.09);k>=1;k--){ctx.fillStyle=P.ext;paintLine(ctx,l,ax,y,size,P,"fill",k*.6,k)}}
  if(P.hsh){ctx.shadowColor="transparent";ctx.fillStyle=P.hsh;paintLine(ctx,l,ax,y,size,P,"fill",size*.06,size*.06)}
  if(P.glow){ctx.shadowColor=P.glow;ctx.shadowBlur=size*.5}else if(P.shc!==undefined||P.shb!==undefined){ctx.shadowColor=P.shc||"#0009";ctx.shadowBlur=(P.shb??.18)*size;ctx.shadowOffsetX=(P.shx||0)*size;ctx.shadowOffsetY=(P.shy??.06)*size}else if(!P.hsh&&!P.ext){ctx.shadowColor="#0009";ctx.shadowBlur=size*.18;ctx.shadowOffsetY=size*.06}else ctx.shadowColor="transparent";
  if(P.stroke2){ctx.lineWidth=size*(P.sw||.12)*2.2;ctx.strokeStyle=P.stroke2;ctx.lineJoin="round";paintLine(ctx,l,ax,y,size,P,"stroke",0,0)}
  if(P.stroke){ctx.lineWidth=size*(P.sw||.12);ctx.strokeStyle=P.stroke;ctx.lineJoin="round";paintLine(ctx,l,ax,y,size,P,"stroke",0,0)}
  if(!P.hollow){if(P.grad){const g=ctx.createLinearGradient(0,y-size*.6,0,y+size*.6);g.addColorStop(0,P.grad[0]);g.addColorStop(1,P.grad[1]);ctx.fillStyle=g}else ctx.fillStyle=P.col||"#fff";if(P.stroke||P.stroke2)ctx.shadowColor="transparent";
   /* التعريض الصناعي بيتحسب فوق الحد الخارجي: الحد بيتـرسم الأول بنفس لونه،
      وبعده تخنين بلون النص، وبعده الملي — فالحد ما بيتلغيش. */
   const _fk=fauxBoldK(P,size);
   if(_fk>0){ctx.lineWidth=size*_fk;ctx.strokeStyle=ctx.fillStyle;paintLine(ctx,l,ax,y,size,P,"bold",0,0);ctx.shadowColor="transparent"}
   paintLine(ctx,l,ax,y,size,P,"fill",0,0)}});
 ctx.restore();
}
// ================= PLAYBACK =================
let raf=0,need=false,t0=0,tStart=0,actx,adest,srcs=[],fpsN=0,fpsT=performance.now();
function req(){if(need)return;need=true;requestAnimationFrame(()=>{need=false;renderNow()})}
/* إعادة رسم قسرية: renderNow بتتخطى الرسم لو البصمة ما اتغيرتش، وده بيسيب الكليب على
   رسالة «بيحمّل…» لما أداة تخلص تحميل مكتبتها أو مجسمها بعد الرسمة الأولى. */
window.reqFull=function(){try{_rSig=""}catch(e){};req()};
function sizeCanvas(){cv.width=Math.round(S.w*S.q);cv.height=Math.round(S.h*S.q);cv.style.aspectRatio=S.w+"/"+S.h}
/* اختيار جودة المعاينة: بيتحفظ في المتصفح (goby_pq) مع علامة إنه اختيار يدوي (goby_pq_manual)،
   فما بيرجعش لوحده، والمحرك التلقائي ما يقدرش يرفعه فوق اللي اختاره المستخدم. */
const PQ_KEY="goby_pq",PQ_MAN="goby_pq_manual";
function pqManual(){try{return localStorage.getItem(PQ_MAN)==="1"}catch(e){return false}}
function pqSet(v,manual){
 v=+v;if(!(v>0))return;
 S.q=v;
 try{window.__pqNow=v;window.S&&(window.S.q=v)}catch(e){}
 if(manual!==false){
  try{localStorage.setItem(PQ_KEY,String(v));localStorage.setItem(PQ_MAN,"1");window.__pqCeil=v}catch(e){}
 }else{try{window.__pqCeil=v}catch(e){}}
 try{if(typeof qLabel==="function")qLabel()}catch(e){}
 sizeCanvas();try{_rSig=""}catch(e){}req();
 try{MODS&&MODS.paint&&MODS.paint()}catch(e){}
 try{if(window.STU&&STU.resize)STU.resize()}catch(e){}
}
window.pqSet=pqSet;window.pqManual=pqManual;
let _rSig="",_tcT=0,_lo=null,_loC=null;
/* رسمة إجبارية بعد الاسترجاع: renderNow بتتخطى الرسم لو البصمة ما اتغيرتش،
   فالمعاينة كانت تفضل سودا لحد ما تدوس تشغيل. */
window.forcePaint=function(){try{_rSig="";renderNow()}catch(e){}};
let _rSigNoT="",_statT=0,_statV=false;
/* هل المشهد الحالي ساكن (مفيش حاجة بتتغير مع الوقت)؟ الفحص محفوظ ٤٠٠ مللي
   عشان مايتكررش ٣٠ مرة في الثانية على مشاريع فيها ٢٠٠٠ عنصر. */
function staticScene(){
 const now=performance.now();
 if(now-_statT<400)return _statV;
 _statT=now; _statV=true;
 try{
  if(window.CAM3&&CAM3.on&&CAM3.on()){_statV=false;return _statV}
  for(const c of S.clips||[]){
   if(c.type==="media"){ if(c.el&&c.el.tagName==="VIDEO"){_statV=false;break} continue }
   if(c.type==="studio"){_statV=false;break}
   if(c.kf&&Object.keys(c.kf).length){_statV=false;break}
   const p=c.p||{};
   if(p.anim||p.motion||p.fx||p.filt||p.kenburns||p.typewriter||p.auto){_statV=false;break}
   if(c.mo&&c.mo.on!==false&&((c.mo.in&&c.mo.in.type!=="none")||(c.mo.out&&c.mo.out.type!=="none")||(c.mo.during&&c.mo.during.type!=="none"))){_statV=false;break}
   if(c.filt&&c.filt!=="none"){_statV=false;break}
  }
 }catch(e){_statV=false}
 return _statV;
}
/* بصمة الفريم: البصمة كانت نص طويل بيتقص عند ٦٠٠٠ حرف، فتعديل كليب في آخر مشروع
   كبير ما كانش بيوصل للشاشة. بقت رقم ٣٢ بيت محسوب على نفس النص — الطول ما بيفرقش. */
function _sigHash(s){let h=2166136261;for(let i=0;i<s.length;i++){h^=s.charCodeAt(i);h=Math.imul(h,16777619)}return(h>>>0).toString(36)}
/* JSON آمن للبصمة: لو الحقل فيه مرجع دايرة (مش المفروض، بس لو حصل) البصمة تتغيّر كل مرة
   بدل ما تفضل ثابتة وتخفي التعديل. */
let _sjN=0;
function _sj(o){try{return o==null?"":JSON.stringify(o)}catch(e){return "!"+(++_sjN)}}
function renderNow(){
 /* مفيش إعادة رسم لو مفيش تغيير فعلي */
 const _sc=sel();
 /* حالة كاميرا 3D جزء من البصمة: قبل كده تعديل أي إعداد كاميرا ما كانش بيلغي إعادة الرسم
    فالمعاينة ما كانتش بتتغير (اتقاس على 8 إعدادات: كلها false). */
 let _camSig="";try{_camSig=(window.CAM3&&CAM3.on&&CAM3.on())?JSON.stringify((CAM3.stateR||CAM3.state)()):""}catch(e){}
 /* بصمة الكليبات الظاهرة وقت المؤشر: تغيير باراميتر (نص، لون، مسافة، مدة…) كان
    ما بيلغيش إعادة الرسم، فمقابض الأدوات بتبان ميتة في الكادر. */
 /* البصمة دي بتتستخدم بس عشان نتخطى الرسم لما مفيش تغيير — وده مش بيحصل أثناء
    التشغيل (التشغيل بيرسم كل فريم مهما كانت البصمة). فحسابها كل فريم كان شغل ضايع:
    لفة على كل الكليبات + ٣ JSON.stringify لكل كليب ظاهر = كلام جاهز للـGC ٣٠ مرة
    في الثانية (كانت ٦.٧٪ من وقت الـmain thread في التشغيل). */
 /* الحقول اللي برّه p وst.params وkf كانت بتغيّر الفريم من غير ما تعيد الرسم: القناع،
    عقد التأثيرات، الفلتر، الانتقالات، بداية/مدة الكليب، لوحة الخلفية، نص الكليب، التلوين،
    والمسار. كل حقل هنا اتقاس بفريم قبل وفريم بعد (tools/gm-sig-probe.mjs) وطلع بيغيّر
    البكسلات فعلًا. الحقول اللي بتغيّر رقم بس ومش بتلمس البكسل (اسم الكليب، سرعة، شفافية
    أعلى الكليب) مش هنا — وجودها كان هيدفع تمن أداء على الفاضي. */
 let _clipSig="";try{if(!S.playing){const _a=[];for(const c of S.clips){if(S.t>=c.start-.001&&S.t<=c.start+c.dur+.001)_a.push(c.id+":"+_sj(c.p)+":"+_sj(c.st&&c.st.params)+":"+_sj(c.kf)
  +":"+c.start+","+c.dur+","+c.track+":"+(c.filt||"")+":"+(c.trIn||"")+":"+(c.trOut||"")+":"+(c.trD||"")
  +":"+(c.pal||0)+":"+(c.text==null?"":c.text)+":"+_sj(c.matte)+":"+_sj(c.fx)+":"+_sj(c.g)+":"+_sj(c.mo)
  +":"+_sj(c.camK3)+":"+(c.cam3Own?1:0))}
  _clipSig=_sigHash(_a.join(";"))}}catch(e){}
 /* حالة المسارات كمان: عين المسار وسولو وشفافيته ودمجه بيغيّروا الفريم من غير ما يغيّروا كليب. */
 let _trSig="";try{if(!S.playing){const _b=[];for(const tr of S.tracks)_b.push(tr.id+":"+(tr.hid?1:0)+(tr.solo?1:0)+":"+(tr.op??1)+":"+(tr.blend||""));
  /* كاميرا 3D: كيفريمات الكاميرا (للكليب وللمشروع) ووضع «كاميرا الكليب/المشروع» بتغيّر الفريم
     من غير ما تغيّر أي إعداد في CAM3.state()، فما كانوش بيعيدوا الرسم. */
  _b.push("c3:"+(S.camMode||"")+":"+_sj(S.camK3));_trSig=_b.join(",")}}catch(e){}
 const sig=S.t.toFixed(3)+"|"+S.w+"x"+S.h+"|"+S.clips.length+"|"+(_sc&&_sc.id)+"|"+S.q+"|"+(S.playing?1:0)+"|"+_camSig+"|"+_trSig+"|"+_clipSig;
 if(sig===_rSig&&!S.playing&&!window.__pvDrag&&!window.__pvHover)return;
 /* مشهد ساكن (صور/نص/خلفيات بدون فيديو أو كي فريمات أو أداة استوديو): الصورة
    اللي على الشاشة هي نفسها كل فريم، فإعادة رسمها ٣٠ مرة في الثانية شغل ضايع
    وبيعطّل التشغيل. بنرسم بس لما يتغير المشهد نفسه (كليب يبدأ/يخلص أو باراميتر).
    كانت المعاينة بتقع لـ ١٩ فريم/ث في مشروع صور+نص ثابت. */
 const sigNoT=S.w+"x"+S.h+"|"+S.clips.length+"|"+(_sc&&_sc.id)+"|"+S.q+"|"+_camSig+"|"+_clipSig;
 if(S.playing&&staticScene()&&sigNoT===_rSigNoT){ return }
 _rSigNoT=sigNoT;
 _rSig=sig;
 if(S.playing){
  /* أثناء التشغيل: رسم على دقة أقل ورفعه للشاشة — الشكل نفسه، شغل أقل */
  const q=Math.max(.25,S.q*.55),wq=Math.max(2,Math.round(S.w*q)),hq=Math.max(2,Math.round(S.h*q));
  /* وأدوات الاستوديو كمان بترسم على دقة أقل وهي شغالة: الكارت بالحجم الكامل كل فريم كان أغلى جزء في المعاينة */
  if(window.STCLIP)STCLIP.pq=Math.max(.35,Math.min(1,q*1.5));
  if(!_lo){_lo=document.createElement("canvas");_loC=_lo.getContext("2d")}
  if(_lo.width!==wq||_lo.height!==hq){_lo.width=wq;_lo.height=hq}
  draw(_loC,S.t,S.w,S.h,q);
  cx.setTransform(1,0,0,1,0,0);cx.imageSmoothingEnabled=true;
  cx.drawImage(_lo,0,0,cv.width,cv.height);
 }else{
  if(window.STCLIP)STCLIP.pq=1;
  draw(cx,S.t,S.w,S.h,S.q);
  if(window.__pvHover||window.__pvDrag)selBox();
 }
 const _n=performance.now();
 if(_n-_tcT>90){_tcT=_n;$("#tc").textContent=fmt(S.t)+" / "+fmt(S.dur);movePH()}
}
function fmt(t){const m=Math.floor(t/60),s=t-m*60;return String(m).padStart(2,"0")+":"+s.toFixed(2).padStart(5,"0")}
/* سياق صوت واحد للبرنامج كله. مش بنعمل resume قبل ما المستخدم يلمس الصفحة:
   كروم بيعتبره محاولة تشغيل من غير إيماءة فيطبع تحذير كل مرة، والفايدة صفر
   لأن المتصفح مش هيشغّل الصوت برضه. أول لمسة بتفتح الصوت مرة واحدة. */
let _acGesture=false;
function _acArm(){if(_acGesture)return;_acGesture=true;
 /* بنعمل الـAudioContext عند أول لمسة للصفحة (قبل دوسة play بشرطة زمن)، مش جوّه play:
    إنشاؤه أول مرة بياكل وقت في اللحظة اللي المستخدم مستني فيها الحركة. */
 const go=()=>{try{ac()}catch(e){}try{if(actx&&actx.state==="suspended")actx.resume()}catch(e){}
  window.removeEventListener("pointerdown",go,true);window.removeEventListener("keydown",go,true)};
 window.addEventListener("pointerdown",go,true);window.addEventListener("keydown",go,true)}
function ac(){if(!actx){actx=new (window.AudioContext||window.webkitAudioContext)()}
 if(actx.state==="suspended"){
  let ua=true;try{ua=!!(navigator.userActivation&&navigator.userActivation.hasBeenActive)}catch(e){}
  if(ua){try{actx.resume()}catch(e){}}else _acArm()}
 return actx}
function revBuf(b){const a=ac(),r=a.createBuffer(b.numberOfChannels,b.length,b.sampleRate);for(let ch=0;ch<b.numberOfChannels;ch++){const d=b.getChannelData(ch).slice().reverse();r.copyToChannel(d,ch)}return r}
function bufferOf(c){if(c.buf){if(c.p.rev){if(!c.rb)c.rb=revBuf(c.buf);return c.rb}return c.buf}const a=ac();if(c.synth){const d=synth(c.synth,a.sampleRate),b=a.createBuffer(1,d.length,a.sampleRate);b.copyToChannel(d,0);return c.buf=b}return null}
function startAudio(dest){stopAudio();const a=ac();for(const c of S.clips){if(c.type!=="audio"&&!(c.type==="studio"&&c._abuf))continue;const b=c.type==="audio"?bufferOf(c):c._abuf;if(!b)continue;
 /* الكتم بيتحفظ على الكليب (p.mute) وبيتطبّق على الفيديو، لكن كليبات الصوت كانت
    بتتشغّل في المعاينة عادي — يعني «كتم» على كليب صوت مكانش بيسكت حاجة. */
 if(c.p&&c.p.mute)continue;const end=c.start+c.dur;if(end<=S.t)continue;
  const s=a.createBufferSource();s.buffer=b;s.playbackRate.value=c.p.speed||1;const g=a.createGain();g.gain.value=((c.p.vol!=null)?c.p.vol:(c.type==="audio"?.5:1))*(c.p.gain??1);if(c.p.fi||c.p.fo||(c.p.autos&&c.p.autos.length)){const t0c=Math.max(0,S.t-c.start),rem=Math.max(.05,c.dur-t0c),N=Math.min(400,Math.max(8,Math.round(rem*40))),cv2=new Float32Array(N);for(let q=0;q<N;q++){const _tt=t0c+rem*q/(N-1);cv2[q]=(c.p.vol??.5)*(c.p.gain??1)*fadeG(c,_tt)*(typeof autoG==="function"?autoG(c,_tt):1)}try{g.gain.setValueCurveAtTime(cv2,a.currentTime+Math.max(0,c.start-S.t),rem)}catch(e){}}s.connect(g);var _o=g;if(c.p.pan){var _pn=a.createStereoPanner();_pn.pan.value=Math.max(-1,Math.min(1,c.p.pan));g.connect(_pn);_o=_pn}_o.connect(dest||(typeof audTrack==="function"?audTrack(c.track).g:a.destination));if(dest)g.connect(a.destination.constructor?dest:dest);
  const when=a.currentTime+Math.max(0,c.start-S.t),off=Math.max(0,S.t-c.start)+(c.p.in||0);s.start(when,off*(c.p.speed||1),Math.max(.01,(c.dur-Math.max(0,S.t-c.start))*(c.p.speed||1)));srcs.push(s)}}
function stopAudio(){srcs.forEach(s=>{try{s.stop()}catch(e){}});srcs=[]}
function play(){try{if(window.__GM_URG_MARK)window.__GM_URG_MARK()}catch(e){}if(S.playing)return;if(S.t>=S.dur-.01)S.t=0;S.playing=true;t0=performance.now();tStart=S.t;startAudio();try{if(window.audStartMeter)audStartMeter()}catch(e){}loop()}
function pause(){S.playing=false;stopAudio();try{if(window.audStopMeter)audStopMeter()}catch(e){}S.clips.forEach(c=>c.el?.pause?.());cancelAnimationFrame(raf);req()}
function FPS(){return +(localStorage.montage_fps||30)}
function loop(){raf=requestAnimationFrame(()=>{if(!S.playing)return;S.t=tStart+(performance.now()-t0)/1000;
 if(S.t>=S.dur){if(S.loop){S.t=0;tStart=0;t0=performance.now();startAudio()}else{S.t=S.dur;pause();return}}
 movePH(); /* الخيط بيتحرك كل فريم، مش مع إعادة الرسم */
 if(performance.now()-(S._lr||0)<1000/FPS()-3){loop();return}S._lr=performance.now();renderNow();followPH();fpsN++;if(performance.now()-fpsT>1000){$("#fps").textContent=fpsN+" fps";fpsN=0;fpsT=performance.now()}loop()})}
let _lthT=0;
function seek(t){S.t=clamp(t,0,S.dur);if(S.playing){tStart=S.t;t0=performance.now();startAudio()}try{movePH()}catch(e){}req();
 clearTimeout(_lthT);_lthT=setTimeout(()=>{try{layerThumbs()}catch(e){}try{prewarmAt(S.t)}catch(e){}},220)}
/* تسخين الفيديو عند رأس التشغيل: من غير كده أول دوسة play بتستنى
   seek + تحميل الفريم (readyState=1) فالمعاينة بتفضل واقفة ~١٠٠-١٥٠ مللي. */
function prewarmAt(t){for(const c of (S.clips||[])){
 if(c.type!=="media")continue;if(!(t>=c.start&&t<c.start+c.dur))continue;
 const el=c.el;if(!el||el.tagName!=="VIDEO")continue;
 if(el.readyState>=3)continue;
 try{el.preload="auto"}catch(e){}
 const want=Math.max(0,(t-c.start)*(c.p&&c.p.speed||1)+((c.p&&c.p.in)||0));
 if(!el.seeking&&Math.abs(el.currentTime-want)>.05)try{el.currentTime=want}catch(e){}
}}
try{setTimeout(()=>{try{prewarmAt(S.t)}catch(e){}},1200)}catch(e){}
$("#play").onclick=()=>S.playing?pause():play();
$("#bStart").onclick=()=>seek(0);$("#bBack").onclick=()=>seek(S.t-1);$("#bFwd").onclick=()=>seek(S.t+1);
$("#bLoop").onclick=()=>{S.loop=!S.loop;chromeSet("bLoop","تكرار: "+(S.loop?"نعم":"لا"))};
$("#bFull").onclick=()=>cv.requestFullscreen?.();
const QL=[[1,"كاملة"],[.5,"نصف"],[.25,"ربع"]];
$("#bQ").onclick=()=>{let i=QL.findIndex(q=>Math.abs(q[0]-S.q)<.01);if(i<0)i=QL.reduce((b,q,k)=>Math.abs(q[0]-S.q)<Math.abs(QL[b][0]-S.q)?k:b,0);pqSet(QL[(i+1)%QL.length][0],true)};
function qLabel(){chromeSet("bQ","جودة المعاينة: "+QL.find(q=>q[0]===S.q)[1])}
$("#bFloat").onclick=()=>{const p=$("#prev");p.classList.toggle("float");if(p.classList.contains("float")&&!p.dataset.pos){p.style.left="40px";p.style.top="70px";p.dataset.pos=1}setTimeout(()=>{buildTL();req()},50)};
{const p=$("#prev"),bar=document.createElement("div");bar.id="fbar";bar.textContent="⠿ اسحب لتحريك المعاينة، واسحب الركن لتغيير الحجم";p.prepend(bar);let d=null;
 bar.addEventListener("pointerdown",e=>{if(!p.classList.contains("float"))return;bar.setPointerCapture(e.pointerId);d=[e.clientX-p.offsetLeft,e.clientY-p.offsetTop]});
 bar.addEventListener("pointermove",e=>{if(d){p.style.left=clamp(e.clientX-d[0],0,innerWidth-80)+"px";p.style.top=clamp(e.clientY-d[1],0,innerHeight-60)+"px"}});bar.addEventListener("pointerup",()=>d=null)}
const ASPS=[["9:16",1080,1920],["16:9",1920,1080],["1:1",1080,1080],["4:5",1080,1350],["4:3",1440,1080]];
function aspLabel(){const a=ASPS.find(x=>x[1]===S.w&&x[2]===S.h);return a?a[0]:S.w+"×"+S.h}
/* مفتاح اللغة: بيقلب الواجهة كلها عربي/إنجليزي وبيتحفظ على الجهاز */
function langLabel(){try{return I18N.lang==="ar"?"EN":"ع"}catch(e){return "EN"}}
function langPaint(){const b=document.querySelector("#bLang");if(b){b.textContent=langLabel();b.title=(I18N.lang==="ar"?"Switch to English":"التبديل للعربية")}}
try{if(window.I18N){langPaint();I18N.autoLocalize();I18N.localize(document.body)}}catch(e){}
const _bLang=document.querySelector("#bLang");
if(_bLang)_bLang.onclick=()=>{try{I18N.setLang(I18N.lang==="ar"?"en":"ar");langPaint();_rSig="";req()}catch(e){}};
$("#bAspect").onclick=()=>{let i=ASPS.findIndex(x=>x[1]===S.w&&x[2]===S.h);const a=ASPS[(i+1)%ASPS.length];S.w=a[1];S.h=a[2];chromeSet("bAspect",a[0],a[0]);sizeCanvas();req();toast("نسبة العرض "+a[0]+" ("+S.w+"×"+S.h+")")};
addEventListener("keydown",e=>{if(/INPUT|SELECT|TEXTAREA/.test(e.target.tagName))return;if(e.ctrlKey||e.metaKey||e.altKey)return;/* الحروف لوحدها بس: أي تركيبة فيها Ctrl/Alt/Meta ملك gm-keys وأدواتها — قبل كده Ctrl+Alt+R كان بيعمل ripple (يحذف العنصر المحدد) وCtrl+Alt+D كان بيكرر */
 if(e.code==="Space"){e.preventDefault();S.playing?pause():play()}
 else if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==="a"){e.preventDefault();selectAllClips()}
 else if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==="d"){e.preventDefault();dup()}
 else if(e.key==="Delete"||e.key==="Backspace")delSel();else if(e.key==="ArrowLeft")seek(S.t-(e.shiftKey?1:1/30));else if(e.key==="ArrowRight")seek(S.t+(e.shiftKey?1:1/30));
 else if(e.key==="s")split();else if(e.key==="+"||e.key==="=")setZ(S.zoom*1.3);else if(e.key==="-")setZ(S.zoom/1.3);else if(e.key==="q")trimTo("l");else if(e.key==="w")trimTo("r");else if(e.key==="r")ripple();else if((e.ctrlKey||e.metaKey)&&e.key==="z"){e.preventDefault();if(e.shiftKey)redoStep();else undo()}
 else if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==="y"){e.preventDefault();redoStep()}});
// ================= TIMELINE =================

function clipKind(c){
 const dur=+c.dur||0;
 if(c.type==="media"){
  const el=c.el;
  const isVid=!!(el&&(el.tagName==="VIDEO"||el.videoWidth));
  if(isVid)return "video";
  if(el&&el.tagName==="IMG")return "image";
  return (c.p&&c.p.vid)?"video":"image";
 }
 if(c.type==="audio")return dur<20?"short":"audio";
 if(["text","shape","bg"].includes(c.type))return c.type;
 if(dur<20)return "short";
 return c.type||"fx";
}
function clipClass(c){
 const k=clipKind(c);
 const m={video:"t-video",image:"t-image",audio:"t-audio",short:"t-short",text:"t-text",shape:"t-shape",bg:"t-bg",fx:"t-fx"};
 return m[k]||"t-fx";
}
function clipSrcKey(c){
 if(c.type==="media")return c.src||(c.el&&(c.el.currentSrc||c.el.src))||c.name||"";
 if(c.type==="audio")return c.src||c.name||"";
 return "";
}

const sc=$("#scroll"),lanes=$("#lanes"),inner=$("#inner");
let _lthSig="";
function layerThumbs(force){
 /* بصمة: نفس المؤشر ونفس العناصر ونفس الطبقات = مفيش داعي نرسم مصغّرات الطبقات تاني.
    قبل كده كل buildTL كان بيرسم كل طبقة من الأول (رسمة كاملة لكل طبقة). */
 const sig=S.t.toFixed(2)+"|"+S.tracks.length+"|"+S.tracks.map(t=>t.id+":"+(t.hid?1:0)).join(",")+"|"+S.clips.map(c=>c.id+":"+c.start.toFixed(2)+":"+c.dur.toFixed(2)+":"+c.track).join(",");
 if(!force&&sig===_lthSig)return;
 _lthSig=sig;
 const run=()=>{const t=S.t;document.querySelectorAll('#names canvas.lth').forEach(cv=>{const id=+cv.dataset.id;const x=cv.getContext("2d");if(!x)return;x.setTransform(1,0,0,1,0,0);x.clearRect(0,0,cv.width,cv.height);x.fillStyle="#000";x.fillRect(0,0,cv.width,cv.height);try{draw(x,t,cv.width,cv.height,1,{onlyTrack:id})}catch(e){}})};
 if(window.__tlDrag){clearTimeout(_lthT);_lthT=setTimeout(run,160);return}
 run();
}
function clipBadges(c){
 const b=[];const add=(t,bg,tip)=>b.push(`<i class="bdg2" style="background:${bg}" title="${tip}">${t}</i>`);
 const P=c.p||{};
 if(c.filt&&c.filt!=="none")add("فلتر","#a5b4fc","فلتر: "+((typeof FILT!=="undefined"&&FILT[c.filt]&&FILT[c.filt][0])||c.filt));
 if(c.fx&&c.fx.length)add("FX"+c.fx.length,"#fcd34d","سلسلة تأثيرات: "+c.fx.length+" عقدة");
 if(c.g&&Object.keys(c.g).length)add("تلوين","#f9a8d4","تلوين سينمائي");
 if(c.lut)add("LUT","#7dd3fc","جدول ألوان LUT");
 const _af=c.p&&c.p.fx;if(_af&&(_af.low||_af.mid||_af.high||(_af.comp>0)||(_af.rev>0)))add("EQ","#fda4af","معالجة صوت: EQ / ضغط / صدى");
 /* الكتم كان بيتحفظ من غير أي علامة على الكليب، فالمستخدم ما يعرفش إنه كاتم غير
    لما الصوت يغيب. الشارة دي بتفضل باينة على الكليب طول ما p.mute متسجل. */
 if(P.mute)add("مكتوم","#f87171","الكليب مكتوم — صوته مش بيتشغل في المعاينة ولا في التصدير");
 if(c.mask||c.maskSrc)add("ماسك","#6ee7b7","ماسك/عزل موضعي");
 const sp=P.speed||1;if(Math.abs(sp-1)>0.01)add("×"+sp,"#fdba74","سرعة "+sp+"×");
 if(c.kf&&Object.keys(c.kf).length)add("◆","#c4b5fd","كي فريمات: "+Object.keys(c.kf).length+" خاصية");
 if(P.fi||P.fo)add("تلاشي","#93c5fd","تلاشي داخلي/خارجي");
 const _tn=k=>String((typeof TRANS!=="undefined"&&TRANS[k]&&TRANS[k].n)||k);
 if(c.trIn&&c.trIn!=="none")add("⇢ "+_tn(c.trIn).slice(0,9),"#67e8f9","انتقال دخول: "+_tn(c.trIn));
 if(c.trOut&&c.trOut!=="none")add(_tn(c.trOut).slice(0,9)+" ⇠","#67e8f9","انتقال خروج: "+_tn(c.trOut));
 if(c.type==="media"&&P.rev)add("عكس","#fca5a5","الفيديو معكوس");
 if(!b.length)return "";
 return `<div class="bdgs">${b.slice(0,4).join("")}${b.length>4?`<i class="bdg2" style="background:#9fb0c8">+${b.length-4}</i>`:""}</div>`;
}
function fitZoomTL(){const w=Math.max(160,(sc.clientWidth||360)-2);return clamp(w/Math.max(.5,+S.dur||5),1,300)}
/* أيقونة مؤثرات الكليب: SVG بـ26 عقدة كانت بتتكرر على كل كليب. دلوقتي بتتحوّل مرة واحدة لصورة ويبقى الكليب عقدة واحدة بدلها (بناء التايم لاين أسرع). */
let _fxIco=null,_fxBg=null;
function fxIcoHTML(){
 if(_fxIco===null){
  try{
   const h=ICON("fx",15),m=/<svg[\s\S]*<\/svg>/.exec(h);
   if(m){let sv=m[0];if(!/xmlns=/.test(sv))sv=sv.replace("<svg",'<svg xmlns="http://www.w3.org/2000/svg"');
    /* الأيقونة بقت خلفية على الزرار نفسه بدل عقدة <i> جوه كل كليب */
    _fxBg='url(\"data:image/svg+xml;charset=utf-8,'+encodeURIComponent(sv)+'\")';_fxIco=''}
   else return h;
  }catch(e){return "FX"}
 }
 return _fxIco;
}
function fillLane(ln,tr){
const _seenSrc={};
S.clips.filter(c=>c.track===tr.id).forEach(c=>{const d=document.createElement("div");
 const _k=clipSrcKey(c);let _rep=false;
 if(_k&&c.type==="media"){if(_seenSrc[_k])_rep=true;_seenSrc[_k]=(_seenSrc[_k]||0)+1}
 d.className="clip "+clipClass(c)+(_rep?" rep":"")+(isSel(c)?" sel":"");d.dataset.id=c.id;
 d.style.left=cL(c)+"px";d.style.width=Math.max(14,c.dur*S.zoom)+"px";d.style.height=(tlH(S.tracks.find(t=>t.id===c.track))-6)+"px";d.innerHTML=`<i class="h l" title="اسحب لقص البداية — في وضع إعادة التوقيت السحب بيغيّر السرعة"></i><span class="cl">${escT(label(c))}</span>${kfMarks(c)}<i class="h r" title="اسحب لقص النهاية — في وضع إعادة التوقيت السحب بيغيّر السرعة"></i>`+(["text","shape","media","bg"].includes(c.type)?`<b class="fxb" data-id="${c.id}" title="مؤثرات الكليب">${fxIcoHTML()}</b>`:"")+clipBadges(c);ln.appendChild(d);
 if(c.type==="audio"&&!c.buf&&c.synth){try{c.buf=bufferOf(c)}catch(e){}}
 if(c.type==="audio"&&!c.buf&&!c.synth&&!c._dec&&(c.file||c.src)){c._dec=1;try{ensureClipAudio().then(()=>{c._dec=0;setTimeout(()=>{document.querySelectorAll("#lanes .clip").forEach(el2=>{const cc=clipById(el2.dataset.id);if(cc&&cc.type==="audio"&&cc.buf){const o2=el2.querySelector("canvas.cv");if(o2)o2.remove();paintClip(el2,cc)}})},80)}).catch(()=>{c._dec=0})}catch(e){c._dec=0}}
 if(_fxBg){const _fb=d.querySelector(".fxb");if(_fb){_fb.style.backgroundImage=_fxBg;_fb.style.backgroundSize="contain";_fb.style.backgroundPosition="center";_fb.style.backgroundRepeat="no-repeat"}}
 paintClip(d,c);
 if(c.type==="media"&&c.el&&c.el.tagName==="IMG"&&!c.el.complete){try{c.el.addEventListener("load",()=>{setTimeout(()=>{const el3=document.querySelector('.clip[data-id="'+c.id+'"]');if(el3){const o3=el3.querySelector("canvas.cv");if(o3)o3.remove();paintClip(el3,c)}},60)},{once:true})}catch(e){}}
});
const _srt=S.clips.filter(x=>x.track===tr.id).sort((a,b)=>a.start-b.start);
/* ===== تراكب: منطقة التداخل + مين فوق مين ===== */
for(let qi=0;qi<_srt.length-1;qi++){const A=_srt[qi],B=_srt[qi+1];const os=B.start,oe=Math.min(A.start+A.dur,B.start+B.dur);
 if(oe-os>0.0005){const nm=(B.trIn&&B.trIn!=="none"&&typeof TRANS!=="undefined"&&TRANS[B.trIn])?TRANS[B.trIn].n:"تراكب";
  /* اللي بيترسم بعد التاني في S.clips هو اللي فوق */
  const ia=S.clips.indexOf(A),ib=S.clips.indexOf(B),top=(ib>ia?B:A),under=(top===A?B:A);
  const ov=document.createElement("div");ov.className="ovl";ov.style.left=(tlRTL()?(tlW()-oe*S.zoom):os*S.zoom)+"px";ov.style.width=Math.max(8,(oe-os)*S.zoom)+"px";
  ov.dataset.ov=(oe-os).toFixed(4);
  ov.innerHTML=`<span>${nm} ${(oe-os).toFixed(2)}ث · فوق: ${escT(String(label(top)).slice(0,12))}</span>`;
  ov.title="منطقة تراكب "+(oe-os).toFixed(2)+" ثانية بين «"+label(under)+"» و«"+label(top)+"» — اللي فوق: «"+label(top)+"» (هو اللي بيظهر في الصورة)"+(nm!=="تراكب"?" • الانتقال: "+nm:"");
  ln.appendChild(ov)}}
/* ===== فراغات: أي مسافة بين كليبين على نفس المسار تبان — حتى فريم واحد ===== */
for(let gi=0;gi<_srt.length-1;gi++){
 const A=_srt[gi],B=_srt[gi+1],gs=A.start+A.dur,ge=B.start,gd=ge-gs;
 if(gd<=0.0005)continue;
 const gp=document.createElement("div");gp.className="gap";
 const gx=tlRTL()?(tlW()-ge*S.zoom):gs*S.zoom;
 gp.style.left=gx+"px";gp.style.width=Math.max(3,gd*S.zoom)+"px";
 gp.dataset.gap=gd.toFixed(4);
 gp.innerHTML=`<span>${gapTxt(gd)}</span>`;
 gp.dataset.narrow=(gd*S.zoom<16)?"1":"0";
 gp.title="فراغ "+gapTxt(gd)+" ("+Math.round(gd*1000)+" مللي ثانية) بين «"+label(A)+"» و«"+label(B)+"»";
 ln.appendChild(gp);
}
}
/* نص الفراغ: فريمات للصغير، ثواني للكبير */
function gapTxt(d){var fps=S.fps||30;var f=Math.round(d*fps);if(d<0.5)return f+"ف";return d.toFixed(2)+"ث"}
/* ===== اقفل الفراغات: يزحلق الكليبات على كل مسار ويلزقهم ورا بعض — الترتيب مايتغيّرش ===== */
function closeGaps(trackId){
 var byT={};(S.clips||[]).forEach(function(c){
  if(trackId!=null&&c.track!==trackId)return;
  /* الطبقة المقفولة بتتحمي زي السحب بالظبط: مايتحرّكش عليها حاجة */
  var tr=(S.tracks||[]).find(function(t){return t.id===c.track});
  if(tr&&tr.lock)return;
  (byT[c.track]=byT[c.track]||[]).push(c)});
 var n=0,saved=0;
 var en=!!(window.GM_I18N&&GM_I18N.lang==="en");
 for(var k in byT){
  var arr=byT[k].slice().sort(function(a,b){return a.start-b.start||(S.clips.indexOf(a)-S.clips.indexOf(b))});
  var t=arr.length?arr[0].start:0;
  for(var i=0;i<arr.length;i++){
   var c=arr[i];
   if(c.start>t+1e-6){saved+=c.start-t;n++;c.start=Math.round(t*1000)/1000}
   t=Math.max(t,c.start+c.dur);
  }
 }
 if(n){try{snap()}catch(e){}try{histCommit(en?("Close gaps ("+n+" clips)"):("اقفل الفراغات ("+n+" عنصر)"))}catch(e){}try{buildTL()}catch(e){}try{req()}catch(e){}try{save()}catch(e){}
  try{toast(en?("Closed "+n+" gaps — saved "+Math.round(saved*1000)+" ms ("+saved.toFixed(2)+"s)"):("اتقفل "+n+" فراغ — اتوفّر "+Math.round(saved*1000)+" مللي ثانية ("+saved.toFixed(2)+"ث)"))}catch(e){}}
 else{try{toast(en?"No gaps on any track":"مفيش فراغات على أي مسار")}catch(e){}}
 try{window.__GAPSTAT={closed:n,savedMs:Math.round(saved*1000)}}catch(e){}
 return {closed:n,savedMs:Math.round(saved*1000)};
}
try{window.closeGaps=closeGaps}catch(e){}
/* ===== أدرج فراغ: يفتح مسافة بمقاس محدد عند المؤشر =====
   بتحرّك العناصر اللي بتبدأ عند المؤشر أو بعده على المسار المطلوب (أو كل المسارات)
   بنفس المقدار. خطوة تراجع واحدة، ومش بيسجّل حاجة لو مفيش عنصر هيتحرّك. */
function insertGap(sec, trackId){
 var d=Math.max(0,+sec||0); if(!(d>1e-6)) return {inserted:0,sec:0};
 var t0=Math.max(0,+S.t||0);
 var list=(S.clips||[]).filter(function(c){
  if(trackId!=null&&c.track!==trackId)return false;
  var tr=(S.tracks||[]).find(function(t){return t.id===c.track});
  if(tr&&tr.lock)return false;
  return c.start>=t0-1e-6;
 });
 /* العلامات وكاميرا المشروع (2D و3D) ليها وقت مطلق على التايم لاين، فلازم تتحرك
    مع الفراغ زي العناصر بالظبط — وإلا الفراغ بيكسر مزامنتها. كيفريمات العنصر
    نفسها محسوبة من بداية العنصر، فبتتحرك لوحدها مع العنصر. */
 var glob=[];
 [S.marks,S.camK,S.camK3].forEach(function(a){
  (a||[]).forEach(function(k){ if(k&&typeof k.t==="number"&&k.t>=t0-1e-6) glob.push(k) });
 });
 if(!list.length&&!glob.length) return {inserted:0,sec:d,shifted:0};
 try{snap()}catch(e){}
 list.forEach(function(c){c.start=Math.round((c.start+d)*1000)/1000});
 glob.forEach(function(k){k.t=Math.round((k.t+d)*1000)/1000});
 if(S.dur<t0+d) S.dur=Math.ceil(Math.max(S.dur,t0+d));
 var en=!!(window.GM_I18N&&GM_I18N.lang==="en");
 try{histCommit(en?("Insert gap "+d+"s ("+list.length+" clips)"):("أدرج فراغ "+d+"ث ("+list.length+" عنصر)"))}catch(e){}
 try{buildTL()}catch(e){}try{req()}catch(e){}try{insp()}catch(e){}
 try{toast((en?"Gap "+d.toFixed(2)+"s — ":"اتفتح فراغ "+d.toFixed(2)+"ث — ")+list.length+(en?" clips moved":" عنصر اتحرّك")+(glob.length?(en?(", "+glob.length+" marks/keys"):(", "+glob.length+" علامة/كيفريم")):""))}catch(e){}
 return {inserted:list.length,sec:d,shifted:glob.length};
}
try{window.insertGap=insertGap}catch(e){}
/* إدخال فراغ بالسؤال — بيتنادى من كليك يمين على العنصر */
function askInsertGap(trackId){
 var v=prompt("مقاس الفراغ بالثواني (مثال: 0.5 أو 1.25)","1");
 if(v===null)return;
 var d=parseFloat(String(v).replace(/[^0-9.]/g,""));
 if(!(d>0))return toast("اكتب رقم أكبر من صفر");
 var r=insertGap(d,trackId);
 if(!r.inserted)toast("مفيش عناصر بعد المؤشر على المسار ده — حرّك المؤشر الأول");
}
try{window.askInsertGap=askInsertGap}catch(e){}
/* زرار «اقفل الفراغات» في شريط التايم لاين */
function mountCloseGaps(){
 try{
  var tb=document.getElementById("tlbar");if(!tb||document.getElementById("bCloseGaps"))return;
  var b=document.createElement("button");b.id="bCloseGaps";
  b.className="tlCoreBtn";b.dataset.tip="يزحلق الكليبات على كل مسار ويلزقهم ورا بعض — ترتيبهم مايتغيّرش";
  var en=!!(window.GM_I18N&&GM_I18N.lang==="en");
  b.innerHTML='<span class="tlb">'+(en?"Close gaps":"اقفل الفراغات")+'</span>';
  b.onclick=function(e){e.preventDefault();e.stopPropagation();closeGaps()};
  var sp=null,ch=tb.children;for(var i=0;i<ch.length;i++){if(ch[i].tagName==="SPAN"&&(ch[i].getAttribute("style")||"").indexOf("flex")>=0){sp=ch[i];break}}
  if(sp)tb.insertBefore(b,sp);else tb.appendChild(b);
 }catch(e){}
}
try{mountCloseGaps();setTimeout(mountCloseGaps,800);setTimeout(mountCloseGaps,2500)}catch(e){}
/* ---- buildTL تزايدي: لو اتغيّر مسار واحد بس بنعيد بناء المسار ده لوحده ---- */
let _tlFullSig="";
function scheduleRefit(){if(window.__REFIT_P)return;window.__REFIT_P=1;
 /* إعادة ضبط الزوم بعد الإضافة: تحريك الموجود بس (بدون إعادة بناء الـDOM) */
 const run=function(){window.__REFIT_P=0;
  if(TLDRAG){TLPEND=1;return}
  try{
   if(S.fitTL!==false)S.zoom=fitZoomTL();
   const zi=document.getElementById("zoom");if(zi)zi.value=S.zoom; try{[].slice.call(document.querySelectorAll("#tlbar input:not([type=range])")).forEach(function(n){if(n!==zi)n.value=Math.round(S.zoom)})}catch(_){}
   const W=S.fitTL!==false?Math.max(160,sc.clientWidth):Math.max(sc.clientWidth,(S.dur+4)*S.zoom);
   inner.style.width=W+"px";
   document.querySelectorAll("#lanes .clip").forEach(function(d){var c=clipById(d.dataset.id);if(!c)return;
    d.style.left=cL(c)+"px";d.style.width=Math.max(14,c.dur*S.zoom)+"px"});
   document.querySelectorAll("#lanes .ovl").forEach(function(o){o.remove()});
   const ru=document.getElementById("ruler");
   if(ru){ru.innerHTML=rulerTicksHTML();ru.style.width=W+"px"}
   _tlFullSig=tlStructSig();movePH();try{zwinRender()}catch(e){}
  }catch(e){try{buildTL()}catch(_){}}
 };
 if(window.requestIdleCallback)requestIdleCallback(run,{timeout:250});else setTimeout(run,120)}
function tlStructSig(){try{return S.zoom+"|"+inner.style.width+"|"+S.tracks.map(t=>t.id+(t.hid?"h":"")+(t.lock?"l":"")+(t.solo?"s":"")).join(",")+"|"+S.tracks.length}catch(e){return "?"}}
function tlTouch(ids){try{window.__TLPATCH=(window.__TLPATCH||[]).concat((ids||[]).filter(x=>x!=null))}catch(e){}}
function tlPatch(ids){
 if(!ids||!ids.length)return false;
 /* وضع «ملء العرض» مش مشكلة طالما الزوم المحسوب هو نفسه — لو اتغيّر مدة المشروع لازم rebuild كامل */
 if(S.fitTL!==false&&!window.__TLPATCH_FORCE){const z=fitZoomTL();if(Math.abs(z-(+S.zoom||0))>0.01)return false}
 if(tlStructSig()!==_tlFullSig)return false;
 const seen={};
 for(const id of ids){
  if(seen[id])continue;seen[id]=1;
  const tr=S.tracks.find(t=>t.id==id);if(!tr)return false;
  const ln=lanes.querySelector('.lane[data-id="'+id+'"]');if(!ln)return false;
  ln.innerHTML="";fillLane(ln,tr);
  const row=$("#names").querySelector('.lrow[data-id="'+id+'"]');
  if(row){const cnt=row.querySelector(".lcnt");if(cnt)cnt.textContent=S.clips.filter(c=>c.track==id).length}
 }
 $("#cnt").textContent=S.clips.length+" عنصر";movePH();try{zwinRender()}catch(e){}
 return true;
}
function buildTL(){
 // Thumbnail refreshes must not replace the element under an active pointer.
 if(TLDRAG){TLPEND=1;return}
 if(window.__TLPATCH){const _p=window.__TLPATCH;window.__TLPATCH=null;
  try{
   const _zFit=(S.fitTL!==false)?fitZoomTL():null;
   if(_zFit!==null&&Math.abs(_zFit-(+S.zoom||0))>0.01){window.__TLPATCH_FORCE=1;try{if(tlPatch(_p)){scheduleRefit();return}}finally{window.__TLPATCH_FORCE=0}}
   else if(tlPatch(_p))return;
  }catch(e){window.__TLPATCH_FORCE=0}}
 if(S.fitTL!==false){S.zoom=fitZoomTL();const zi=document.getElementById("zoom");if(zi)zi.value=S.zoom} try{[].slice.call(document.querySelectorAll("#tlbar input:not([type=range])")).forEach(function(n){if(n!==zi)n.value=Math.round(S.zoom)})}catch(_){}
 const W=S.fitTL!==false?Math.max(160,sc.clientWidth):Math.max(sc.clientWidth,(S.dur+4)*S.zoom);inner.style.width=W+"px";
 const K2L={media:"V",audio:"A",text:"T",shape:"S",fx:"FX",bg:"BG",seq:"N"};
 /* اسم المسار ما ينفعش يطلع "undefined" لو المسار اتخلق بنوع مش معروف */
 S.tracks.forEach(function(t){if(!t.n||t.n==="undefined"){t.n="مسار "+(({media:"V",audio:"A",text:"T",shape:"S",fx:"FX",bg:"BG",seq:"N"})[t.k]||"T")}});
 const TLC={media:"#3d7fd6",audio:"#2e9e6a",text:"#a63a4e",shape:"#4f9e8d",fx:"#5a6072",bg:"#3d7fd6",seq:"#8b5cf6"};
 const num={};
 /* عدّ العناصر لكل مسار مرة واحدة: كان filter جوه map = O(مسارات×عناصر) في كل إعادة بناء */
 const _cnt=new Map(); for(const c of (S.clips||[])) _cnt.set(c.track,(_cnt.get(c.track)||0)+1);
 const _solo=S.tracks.some(x=>x.solo);
 $("#names").innerHTML=S.tracks.map(t=>{const L=K2L[t.k]||"T";num[L]=(num[L]||0)+1;const tag=L+num[L];
  const n=_cnt.get(t.id)||0;
  return `<div class="lrow${t.hid?" hid":""}${t.lock?" lock":""}${t.solo?" solo":""}${(_solo&&!t.solo)?" dim":""}" data-id="${t.id}" style="height:${tlH(t)}px;--tlc:${TLC[t.k]||"#3b4256"}">
  <b class="ltag" title="نوع الطبقة: ${tag}">${L}</b><span class="lnm" data-id="${t.id}" title="${t.n} — دوس مرتين لتغيير الاسم">${t.n}</span>
  <button class="lb leye${t.hid?"":" on"}" data-id="${t.id}" title="${t.hid?"إظهار الطبقة":"إخفاء الطبقة"}">${lIcon(t.hid?"eyeoff":"eye",13)}</button>
  <button class="lb llk${t.lock?" on":""}" data-id="${t.id}" title="${t.lock?"فتح القفل":"قفل الطبقة (مش هتتعدل)"}">${lIcon(t.lock?"lock":"unlock",13)}</button>
  <button class="lb lmut${t.mute?" on":""}" data-id="${t.id}" title="كتم صوت الطبقة">M</button>
  <button class="lb lsol${t.solo?" on":""}" data-id="${t.id}" title="عزل الطبقة: تشوف وتسمع دي بس">S</button>
  <b class="lmore" data-id="${t.id}" title="إعدادات الطبقة">${lIcon("more",13)}</b><span class="lcnt" title="عدد العناصر في الطبقة">${n}</span>
  <b class="rz" data-id="${t.id}" title="اسحب لتغيير ارتفاع المسار"></b>
 </div>`}).join("");
layerThumbs();
$("#names").querySelectorAll(".leye").forEach(b=>b.onclick=e=>{e.stopPropagation();const tr=S.tracks.find(t=>t.id==b.dataset.id);if(!tr)return;snap();
 if(e.altKey){tr.solo=!tr.solo;if(tr.solo)tr.hid=false;buildTL();req();toast(tr.solo?"عزل الطبقة: "+tr.n+" (الباقي اتخبى مؤقتًا)":"إلغاء العزل: "+tr.n);return}
 tr.hid=!tr.hid;buildTL();req();toast(tr.hid?"الطبقة اتخفت: "+tr.n:"الطبقة ظهرت: "+tr.n)});
$("#names").querySelectorAll(".llk").forEach(b=>b.onclick=e=>{e.stopPropagation();const tr=S.tracks.find(t=>t.id==b.dataset.id);if(!tr)return;snap();tr.lock=!tr.lock;buildTL();req();toast(tr.lock?"الطبقة اتقفلت: "+tr.n:"الطبقة اتفتحت: "+tr.n)});
$("#names").querySelectorAll(".lmut").forEach(b=>b.onclick=e=>{e.stopPropagation();const tr=S.tracks.find(t=>t.id==b.dataset.id);if(!tr)return;snap();
 tr.mute=!tr.mute;try{audTrackApply(tr)}catch(e2){}
 S.clips.filter(c=>c.track===tr.id).forEach(c=>{if(c.el&&c.el.tagName==="VIDEO")try{c.el.muted=!!tr.mute}catch(e3){}});
 buildTL();req();toast(tr.mute?"الطبقة اتكتمت: "+tr.n:"صوت الطبقة رجع: "+tr.n)});
$("#names").querySelectorAll(".lsol").forEach(b=>b.onclick=e=>{e.stopPropagation();const tr=S.tracks.find(t=>t.id==b.dataset.id);if(!tr)return;snap();
 tr.solo=!tr.solo;if(tr.solo)tr.hid=false;
 try{S.tracks.forEach(x=>audTrackApply(x))}catch(e2){}
 buildTL();req();toast(tr.solo?"عزل الطبقة: "+tr.n+" — الباقي اتكتم واتخبى":"إلغاء العزل: "+tr.n)});
$("#names").querySelectorAll(".lmore").forEach(b=>b.onclick=e=>{e.stopPropagation();layerPop(+b.dataset.id,b)});
$("#names").querySelectorAll(".lrow").forEach(row=>{
 row.addEventListener("pointerdown",e=>{
  if(e.target.closest(".lb")||e.target.closest(".lmore")||e.target.closest(".rz")||e.target.closest(".xt"))return;
  const id=+row.dataset.id,tr=S.tracks.find(t=>t.id===id);if(!tr)return;
  const rows=[...$("#names").querySelectorAll(".lrow")];let moved=false,target=null;
  row.style.cursor="grabbing";
  const mv=ev=>{moved=true;const over=document.elementsFromPoint(ev.clientX,ev.clientY).find(x=>x.classList&&x.classList.contains("lrow"));
   rows.forEach(r=>r.style.boxShadow="");
   if(over&&over!==row){over.style.boxShadow="inset 0 0 0 1px var(--ac)";target=+over.dataset.id}};
  const up=()=>{row.removeEventListener("pointermove",mv);row.removeEventListener("pointerup",up);row.style.cursor="";
   rows.forEach(r=>r.style.boxShadow="");
   if(moved&&target&&target!==id){const i=S.tracks.findIndex(t=>t.id===id),j=S.tracks.findIndex(t=>t.id===target);
    if(i>=0&&j>=0){snap();const[m]=S.tracks.splice(i,1);S.tracks.splice(j,0,m);buildTL();req();toast("الطبقة اتحركت: "+m.n)}}
   else if(!moved){const ids=S.clips.filter(c=>c.track===id).map(c=>c.id);
    if(ids.length){S.msel=ids;S.sel=ids[ids.length-1];buildTL();insp();toast(ids.length+" عنصر اتحددوا من طبقة «"+tr.n+"»")}
    else toast("طبقة «"+tr.n+"» فاضية")}};
  row.addEventListener("pointermove",mv);row.addEventListener("pointerup",up);
 });
});
$("#names").querySelectorAll(".lnm").forEach(sp=>sp.ondblclick=e=>{e.stopPropagation();const tr=S.tracks.find(t=>t.id==sp.dataset.id);if(!tr)return;
 const v=prompt("اسم الطبقة:",tr.n);if(v===null)return;snap();tr.n=v.trim()||tr.n;buildTL();toast("الاسم اتغيّر: "+tr.n)});
 lanes.innerHTML="";
 S.tracks.forEach(tr=>{const ln=document.createElement("div");ln.className="lane";ln.dataset.k=tr.k;ln.dataset.id=tr.id;ln.style.height=tlH(tr)+"px";lanes.appendChild(ln);fillLane(ln,tr)});
 // ruler
 $("#ruler").innerHTML=rulerTicksHTML();$("#ruler").style.width=W+"px";
 $("#cnt").textContent=S.clips.length+" عنصر";movePH();try{zwinRender()}catch(e){}
try{_tlFullSig=tlStructSig()}catch(e){}
}
$("#names").addEventListener("pointerdown",e=>{const h=e.target.closest(".rz");if(!h)return;e.preventDefault();
 const id=+h.dataset.id,tr=S.tracks.find(t=>t.id===id);if(!tr)return;const y0=e.clientY,h0=tlH(tr);let moved=false;
 const mv=ev=>{moved=true;tr.h=clamp(h0+(ev.clientY-y0),24,140);
  const nd=h.closest("div");if(nd)nd.style.height=tr.h+"px";const ln=lanes.querySelector(`.lane[data-id="${id}"]`);if(ln)ln.style.height=tr.h+"px";
  lanes.querySelectorAll(`.lane[data-id="${id}"] .clip`).forEach(d=>{d.style.height=(tr.h-6)+"px";paintClip(d,clipById(d.dataset.id))})};
 const up=()=>{h.removeEventListener("pointermove",mv);h.removeEventListener("pointerup",up);if(moved){buildTL();req()}};
 h.addEventListener("pointermove",mv);h.addEventListener("pointerup",up)});
let LAYPOP=null;
function layerPop(id,anchorEl){
 const tr=S.tracks.find(t=>t.id===id);if(!tr)return;
 if(LAYPOP){LAYPOP.remove();LAYPOP=null}
 const rect=anchorEl&&anchorEl.getBoundingClientRect?anchorEl.getBoundingClientRect():{right:400,top:300};
 const d=document.createElement("div");d.id="layPop";
 const opPct=Math.round((tr.op===undefined?1:tr.op)*100);
 d.innerHTML=`<div class="ds-card" style="padding:10px;margin:0;box-shadow:0 14px 40px #000c">
  <div class="ds-hd" style="margin-bottom:6px"><b>الطبقة: ${tr.n}</b></div>
  <label class="ds-lab">الاسم</label><input class="ds-in" id="lpName" value="${tr.n}">
  <label class="ds-lab">مزج الطبقة</label><select class="ds-in" id="lpBlend">${Object.keys(BLNAMES).map(k=>`<option value="${k}" ${((tr.blend||"normal")===k)?"selected":""}>${BLNAMES[k]}</option>`).join("")}</select>
  <label class="ds-lab">شفافية الطبقة <b class="ds-slv" id="lpOv">${opPct}%</b></label>
  <input type="range" id="lpOp" min="0" max="100" step="1" value="${opPct}">
  <div class="ds-acts"><button class="ds-btn" id="lpSolo">${tr.solo?"إلغاء العزل":"اعزل الطبقة"}</button></div>
  <div class="ds-acts"><button class="ds-btn" id="lpUp">طلّعها فوق</button><button class="ds-btn" id="lpDown">نزّلها تحت</button><button class="ds-btn" id="lpDel">حذف الطبقة</button><button class="ds-btn" id="lpClose">قفل اللوحة</button></div>
 </div>`;
 document.body.appendChild(d);
 const ph=d.offsetHeight||360;let ptop=Math.max(8,rect.top-60);if(ptop+ph>window.innerHeight-8)ptop=Math.max(8,window.innerHeight-ph-10);
 d.style.cssText=`position:fixed;z-index:60;width:230px;left:${Math.min(window.innerWidth-244,Math.max(8,rect.right+8))}px;top:${ptop}px`;
 LAYPOP=d;
 const close=()=>{if(LAYPOP){LAYPOP.remove();LAYPOP=null}};
 $("#lpName").onchange=e=>{snap();tr.n=e.target.value.trim()||tr.n;buildTL();close();toast("الاسم اتغيّر: "+tr.n)};
 $("#lpBlend").onchange=e=>{snap();tr.blend=e.target.value;req();toast("مزج الطبقة: "+BLNAMES[tr.blend])};
 $("#lpOp").oninput=e=>{tr.op=+e.target.value/100;const b=$("#lpOv");if(b)b.textContent=e.target.value+"%";req()};
 $("#lpOp").onchange=()=>{S.dirty=true};
 $("#lpClose").onclick=close;
 const move=dir=>{const i=S.tracks.indexOf(tr),j=i+dir;if(j<0||j>=S.tracks.length)return toast("مفيش مكان تاني");
  snap();S.tracks.splice(i,1);S.tracks.splice(j,0,tr);buildTL();req();
  layerPop(id,{getBoundingClientRect:()=>rect})};
 $("#lpSolo").onclick=()=>{snap();tr.solo=!tr.solo;if(tr.solo)tr.hid=false;buildTL();req();close();toast(tr.solo?"عزل الطبقة: "+tr.n:"إلغاء العزل: "+tr.n)};
 $("#lpUp").onclick=()=>move(-1);$("#lpDown").onclick=()=>move(1);
 $("#lpDel").onclick=()=>{close();delTrack(id)};
}
function waveDraw(g,w,H,pk){if(!pk||!pk.length)return;const hh=Math.max(6,H-4),y0=2;
 g.save();
 g.fillStyle="rgba(0,0,0,.28)";g.fillRect(0,0,w,H);
 const gr=g.createLinearGradient(0,y0,0,H);gr.addColorStop(0,"#ffffff");gr.addColorStop(.45,"#9fe0ff");gr.addColorStop(1,"#3f7bff");g.fillStyle=gr;
 const bw=Math.max(1.5,w/600);
 for(let x=0;x<w;x+=bw+1){const i=Math.min(pk.length-1,Math.floor(x/w*pk.length)),v=Math.max(.04,Math.min(1,pk[i]*1.25));const h2=v*hh;g.fillRect(x,y0+(hh-h2)/2,bw,h2)}
 g.strokeStyle="rgba(255,255,255,.35)";g.lineWidth=1;g.beginPath();g.moveTo(0,H/2);g.lineTo(w,H/2);g.stroke();
 g.restore()}
const PKC=new WeakMap(),THC=new WeakMap();
function peaks(buf){let p=PKC.get(buf);if(p)return p;const d=buf.getChannelData(0),n=600,b=Math.max(1,Math.floor(d.length/n));p=new Float32Array(n);for(let i=0;i<n;i++){let m=0;for(let j=i*b;j<(i+1)*b&&j<d.length;j+=Math.max(1,b>>5))m=Math.max(m,Math.abs(d[j]));p[i]=m}PKC.set(buf,p);return p}
function thumbs(el){let t=THC.get(el);if(t)return t;
 /* المصغّرات بتولّد عنصر <video> لوحده وتعمل عليه ١٤ seek. أثناء التصدير ده بينافس مفكّك
    الفيديو وبيزحم اللوج بطلبات seek مش من التصدير، فبنأجّلها لما التصدير يخلص وبعدها
    بنولّدها ونعيد رسم التايم لاين. */
 if(window.__EXPORTING){const lazy={a:[],done:false,__later:1};THC.set(el,lazy);
  const retry=()=>{if(window.__EXPORTING){setTimeout(retry,400);return}try{THC.delete(el);thumbs(el);req()}catch(e){}};
  setTimeout(retry,400);return lazy}
 t={a:[],done:false};THC.set(el,t);
 const v=document.createElement("video");v.muted=true;v.preload="auto";v.src=el.src;const N=14;let i=0,refreshId=0;
 const refresh=()=>{refreshId=0;
  if(TLDRAG){refreshId=setTimeout(refresh,120);return}
  const ids=new Set(S.clips.filter(c=>c.type==="media"&&c.el===el).map(c=>c.id));if(!ids.size)return;
  for(const node of lanes.querySelectorAll('.clip.t-video')){
   if(!ids.has(+node.dataset.id))continue;
   const c=clipById(node.dataset.id);if(!c)continue;
   if(c._pc?.parentNode===node)c._pc.remove();c._pcSig="";paintClip(node,c);
  }
 };
 const queue=()=>{if(!refreshId)refreshId=setTimeout(refresh,100)};
 /* مدة المصغّرات: نسخة webm من المسجّل بتوصل مدتها لا نهائية لحد ما تقفز جوّاها
    أول مرة. قبل كده كنا بنستسلم عند أول !isFinite فالتسجيل ينزل على التايم لاين
    من غير فريمات (مستطيل فاضي زي الميديا الضايعة). الحل: ناخد المدة من العنصر
    الأصلي (المصلّحة) ونقفز، وبعد أول قفزة النسخة بتعرف مدتها بنفسها. */
 const durOf=()=>{
  const d=v.duration; if(isFinite(d)&&d>0)return d;
  const e=el.duration; if(isFinite(e)&&e>0)return e;
  const c0=(S.clips||[]).filter(x=>x.el===el)[0];
  return (c0&&isFinite(c0.dur)&&c0.dur>0)?c0.dur:0;
 };
 const step=()=>{
  /* لو التصدير بدأ والمصغّرات لسه بتتولّد: بنوقف هنا ونستأنف أول ما التصدير يخلص */
  if(window.__EXPORTING){if(!t.__wait){t.__wait=1;const go=()=>{if(window.__EXPORTING){setTimeout(go,400);return}t.__wait=0;step()};setTimeout(go,400)}return}
  if(i>=N){t.done=true;queue();return}
  const D=durOf();
  if(!D){t.__tries=(t.__tries||0)+1;if(t.__tries>4){t.done=true;queue();return}setTimeout(step,250);return}
  v.currentTime=Math.min(Math.max(0,D-.05),D*(i+.5)/N)};
 v.onloadedmetadata=step;v.onseeked=()=>{if(window.__EXPORTING)return;const c=document.createElement("canvas");c.width=96;c.height=54;
  try{c.getContext("2d").drawImage(v,0,0,96,54)}catch(e){}t.a.push(c);i++;if(i===1||i%4===0)queue();step()};
 v.onerror=()=>{t.done=true};return t;
}
const IMGTH=new WeakMap();
function imgThumb(el){
 let t=IMGTH.get(el);
 if(!t){const W=el.naturalWidth||el.width||1,Hh=el.naturalHeight||el.height||1;
  const k=Math.min(1,180/Math.max(W,Hh));
  t=document.createElement("canvas");t.width=Math.max(1,Math.round(W*k));t.height=Math.max(1,Math.round(Hh*k));
  try{t.getContext("2d").drawImage(el,0,0,t.width,t.height)}catch(e){}
  IMGTH.set(el,t);}
 return t;
}
/* المصغّر التقيل (فك صورة كبيرة/فيديو) بيتأجل لوقت فاضي: الكليب والمؤشر والسحب
   ميفضلوش مستنيين رسم المصغّر، والكليب بيظهر فوراً وبعدها المصغّر بيتحط مكانه */
const THQ=[];let THQrun=false;
function thPaintNow(){
 THQrun=false;
 /* ميزانية الدورة بتتحسب من بداية الدورة نفسها. قبل كده كانت بتتحسب من job.t0
    (وقت دخول العنصر الطابور)، فأول ما الدفعة تقدم عن 24 مللي كل دورة كانت
    بتخلص عنصر واحد بس — 300 كليب فيديو كانت بتاخد ~31 ثانية. */
 const _t0=performance.now();
 while(THQ.length){
  const job=THQ.shift();
  const cc=clipById(job.id);
  if(cc&&cc._pcQ){cc._pcQ=0;const node=job.d?.isConnected?job.d:lanes.querySelector('.clip[data-id="'+job.id+'"]');
   if(node)try{paintClipNow(node,cc)}catch(e){}}
  if(performance.now()-_t0>24)break;
 }
 if(THQ.length){THQrun=true;setTimeout(thPaintNow,24)}
}
function paintClip(d,c){
 const w=Math.max(14,c.dur*S.zoom|0);
 if(w<30)return;
 const H=Math.max(14,tlH(S.tracks.find(t=>t.id===c.track))-8);
 const _sig=Math.min(w,3000)+"x"+H+"|"+(c.p&&c.p.in||0)+"|"+(c.p&&c.p.speed||1)+"|"+(c.dur.toFixed(2));
 if(c._pc&&c._pc.nodeType===1&&c._pcSig===_sig){if(c.type==="media")d.classList.add("film");d.prepend(c._pc);return}
 const heavy=c.type==="media"&&c.el&&(c.el.tagName==="IMG"||c.el.tagName==="VIDEO");
 if(!heavy){paintClipNow(d,c);return}
 if(c._pcQ)return;
 c._pcQ=1;
 THQ.push({d:d,id:c.id,t0:performance.now()});
 if(c.type==="media")d.classList.add("film");
 if(!THQrun){THQrun=true;setTimeout(thPaintNow,16)}
}
function paintClipNow(d,c){const w=Math.max(14,c.dur*S.zoom|0);if(w<30)return;
 const H=Math.max(14,tlH(S.tracks.find(t=>t.id===c.track))-8);
 /* كاش المصغّر: لو نفس العرض والارتفاع ونفس نقطة الدخول، نعيد استخدام نفس الكانفس بدل ما نرسمه من الأول */
 const _sig=Math.min(w,3000)+"x"+H+"|"+(c.p&&c.p.in||0)+"|"+(c.p&&c.p.speed||1)+"|"+(c.dur.toFixed(2));
 if(c._pc&&c._pc.nodeType===1&&c._pcSig===_sig){if(c.type==="media")d.classList.add("film");d.prepend(c._pc);return}
 const cv=document.createElement("canvas");cv.className="cv";cv.width=Math.min(w,3000);cv.height=H;const g=cv.getContext("2d");
 if(c.type==="audio"&&c.buf){const p=peaks(c.buf),sp=c.p.speed||1,i0=(c.p.in||0),dur=c.buf.duration;g.fillStyle="rgba(255,255,255,.85)";for(let x=0;x<cv.width;x+=2){const tt=i0+(x/S.zoom)*sp;const pk=p[Math.min(p.length-1,Math.floor(tt/dur*p.length))]||0;const h=Math.max(1,pk*H*.9);g.fillRect(x,(H-h)/2,1.4,h)}d.prepend(cv)}
 else if(c.type==="media"&&c.el&&c.el.tagName==="VIDEO"){const t=thumbs(c.el);const pk=vidPeaks(c);if(!t.a.length){if(pk){waveDraw(g,cv.width,H,pk);d.prepend(cv)}else d.classList.add("film");return}const sp=c.p.speed||1,i0=c.p.in||0,dur=c.el.duration||c.dur,tw=Math.round(H*16/9);for(let x=0;x<cv.width;x+=tw){const tt=i0+(x/S.zoom)*sp;const th=t.a[Math.min(t.a.length-1,Math.floor(tt/dur*14))];if(th)g.drawImage(th,x,0,tw,H)}if(pk)waveDraw(g,cv.width,H,pk);d.prepend(cv);d.classList.add("film")}
 else if(c.type==="media"&&c.el&&c.el.tagName==="IMG"){const tw=Math.round(H*16/9);const th=imgThumb(c.el);for(let x=0;x<cv.width;x+=tw)try{g.drawImage(th,x,0,tw,H)}catch(e){}d.prepend(cv);d.classList.add("film")}
 if(cv.parentNode===d){c._pc=cv;c._pcSig=_sig}}
const fmtS=s=>Math.floor(s/60)+":"+String(Math.floor(s%60)).padStart(2,"0")+(s%1?".5":"");
/* المدة المكتوبة: ثواني، أو دقايق:ثواني (1:30 / 1:30.5). الأرقام الهندية بتتحوّل. */
function durMS(d){d=Math.max(0,+d||0);const m=Math.floor(d/60),r=d-m*60;return m+":"+(r<10?"0":"")+String(Math.round(r*10)/10)}
function parseDurMS(v){
 const t=String(v==null?"":v).trim()
  .replace(/[\u0660-\u0669]/g,c=>String(c.charCodeAt(0)-0x0660))
  .replace(/[\u06f0-\u06f9]/g,c=>String(c.charCodeAt(0)-0x06f0))
  .replace(/[،,]/g,".").replace(/\s+/g,"");
 if(!t)return 0;
 if(t.indexOf(":")>=0){const p=t.split(":");const m=parseFloat(p[0])||0,sx=parseFloat(p[1])||0;const x=m*60+sx;return isFinite(x)&&x>0?x:0}
 const x=parseFloat(t);return isFinite(x)&&x>0?x:0;
}
/* خطوات المسطرة: المسافة بين أي علامتين لازم تكفي عرض النص بتاعها.
   الخطوات القديمة (٠٫٥/١/٢/٥) ما كانتش بتاخد عرض النص في الحساب، فعند الزوم الصغير
   (وضع «ملء العرض» في مشروع ٦:٢٧ = ٣٪) العلامات كانت تتراكب فوق بعضها وتطلع كتلة
   حروف مش مقروءة بدل أوقات. دلوقتي بنختار أول خطوة مسافتها على الشاشة تكفي النص. */
const RULER_STEPS=[.5,1,2,3,5,10,15,20,30,60,120,300,600,900,1800,3600];
const RULER_MIN_PX=48;
function rulerStep(){
 const z=+S.zoom||1;
 for(let i=0;i<RULER_STEPS.length;i++)if(RULER_STEPS[i]*z>=RULER_MIN_PX)return RULER_STEPS[i];
 return RULER_STEPS[RULER_STEPS.length-1];
}
function rulerTicksHTML(){
 const step=rulerStep(),rt=tlRTL(),end=(+S.dur||0)+4;
 let h="";
 for(let s=0;s<=end+1e-6;s+=step)h+='<div class="tick'+(rt?" rt":"")+'" style="left:'+tX(s)+'px">'+fmtS(s)+"</div>";
 return h;
}
/* عنوان الكليب على التايم لاين: أداة الاستوديو (كارت/غيرها) بتاخد عنوانها العربي
   من إعدادات الأداة المحفوظة مع الكليب، زي ما كليب النص بياخد نصه. لو العنوان فاضي
   بنقع على الكابشن ثم السطر، وآخر حل اسم الأداة — عشان الكليب ما يبقاش «ميديا» مبهمة. */
function studioLabel(c){
 try{
  const st=c&&c.st;if(!st)return "";
  const p=(st.params)||{};
  const pick=[p.title,p.cap,p.sub].map(v=>String(v==null?"":v).trim()).filter(Boolean);
  if(pick.length)return pick[0].slice(0,24);
  const t=window.STC&&STC.get?STC.get(st.tool):null;
  return (t&&t.name)||"";
 }catch(e){return ""}
}
function label(c){return c.type==="text"?((c.text||(c.p&&c.p.txt)||"").slice(0,24)):c.type==="studio"?(studioLabel(c)||c.name||"استوديو"):c.type==="bg"?"خلفية "+(BG[c.kind]?BG[c.kind][0]:"مخصص"):c.type==="code"?"رسم: "+(c.name||c.gen||""):c.type==="shape"?(SHAPES[c.kind]||c.name||c.kind||"شكل"):c.type==="fx"?(c.kind==="libfx"?(c.name||window.STFX?.LIST.find(([id])=>id===c.p?.fx?.[0]?.type)?.[1]||"مؤثر"):OVER[c.kind]?.[0]||"مؤثر"):c.type==="audio"?"♪ "+(c.name||(SOUNDS&&SOUNDS[c.synth])||"صوت"):c.name||"ميديا"}
/* الخيط: عنصر واحد دايم في الـDOM، بيتحرك بـtransform بس (مفيش reflow)، ولو أي إعادة
   بناء أو تعديل شاله بيرجع يتزرع تاني — عشان ما يختفيش أبداً وهو شغال على صورة. */
let PH_EL=null;
function phEl(){
 if(PH_EL&&PH_EL.isConnected)return PH_EL;
 PH_EL=document.getElementById("ph");
 if(!PH_EL){PH_EL=document.createElement("div");PH_EL.id="ph"}
 const host=document.getElementById("inner");
 if(host&&PH_EL.parentNode!==host)host.appendChild(PH_EL);
 PH_EL.style.zIndex="60";PH_EL.style.display="block";
 return PH_EL;
}
/* ===== اتجاه التايم لاين: في العربي الوقت بيزيد من اليمين للشمال، و0:00 على اليمين ===== */
function tlRTL(){try{return window.__TL_LTR===false?(document.documentElement.getAttribute("dir")||"rtl")==="rtl":false}catch(e){return false}}
function tlW(){try{var w=parseFloat(inner.style.width)||0;return w||(S.dur*S.zoom)}catch(e){return S.dur*S.zoom}}
function tX(t){var z=S.zoom||1;return tlRTL()?Math.round((tlW()-t*z)*100)/100:Math.round(t*z*100)/100}
function cL(c){var z=S.zoom||1;return tlRTL()?Math.round((tlW()-(c.start+c.dur)*z)*100)/100:Math.round(c.start*z*100)/100}
function xT(x){var z=S.zoom||1;return Math.max(0,tlRTL()?(tlW()-x)/z:x/z)}
var TLDRAG=0,TLPEND=0;
function movePH(){
 const e=phEl();if(!e)return;
 const x=tX(S.t);
 e.style.transform="translateX("+x+"px)";
 e.dataset.x=String(x);e.dataset.t=String(Math.round(S.t*1000)/1000);
 /* منطقة مسك الخيط بتتحرك معاه — من غيرها السحب على التايم لاين ما بيوصلش للخيط */
 try{const g=phGrabEl();if(g)g.style.transform="translateX("+x+"px)"}catch(_e){}
}
// scrollLeft is negative in an RTL scroller, but tX/cL are measured from
// the physical left edge of the timeline. Keep UI calculations in that space.
function tlViewLeft(next){
 const max=Math.max(0,sc.scrollWidth-sc.clientWidth),rtl=getComputedStyle(sc).direction==="rtl";
 if(next===undefined)return clamp(sc.scrollLeft+(rtl?max:0),0,max);
 sc.scrollLeft=clamp(next,0,max)-(rtl?max:0);
}
function followPH(){const x=tX(S.t),l=tlViewLeft(),w=sc.clientWidth;
 if(x<l+45)tlViewLeft(x-45);else if(x>l+w-55)tlViewLeft(x-w+55)}
/* بعد إضافة عنصر: ورّيه — التمرير الرأسي على مساره والأفقي على مكانه، عشان الكليب الجديد مييجيش بره الشاشة */
function revealClip(c){
 if(!c)return;
 const run=()=>{try{
  const lane=lanes.querySelector('.lane[data-id="'+c.track+'"]');
  if(lane){
   const lr=lane.getBoundingClientRect(),sr=sc.getBoundingClientRect();
   const dy=(lr.top+lr.height/2)-(sr.top+sr.height/2);
   if(Math.abs(dy)>4)sc.scrollTop=Math.max(0,sc.scrollTop+dy)
  }
  const z=S.zoom||1,x=cL(c),w=Math.max(14,c.dur*z),l=tlViewLeft(),vw=sc.clientWidth;
  if(vw&&(x<l+16||x+w>l+vw-16))tlViewLeft(x-(vw-w)/2);
  movePH();
 }catch(e){}};
 try{requestAnimationFrame(function(){requestAnimationFrame(run)})}catch(e){run()}
}
// scrub on ruler
function scrubFrom(e){const r=inner.getBoundingClientRect();seek(xT(e.clientX-r.left))}
/* ===== رأس التشغيل: سحب من المسطرة ومن الخيط نفسه ===== */
let SCRUB=0;
function scrubOn(){SCRUB=1;window.__SCRUB=1;try{if(typeof TLDRAG!=="undefined")TLDRAG=1}catch(e){}}
function scrubOff(){
 if(!SCRUB)return;SCRUB=0;window.__SCRUB=0;try{if(typeof TLDRAG!=="undefined")TLDRAG=0}catch(e){}
 /* آخر فريم بالظبط عند الإفلات: بنطلب زمن المؤشر في كل فيديو تحت الخيط وبنفرد رسمة،
    فالمعاينة تتحدّث من غير ما المستخدم يدوس تشغيل. */
 try{for(const c of (S.clips||[])){
  if(c.type!=="media")continue;const el=c.el;if(!el||el.tagName!=="VIDEO")continue;
  const lt=S.t-c.start;if(lt<-0.001||lt>c.dur+0.001)continue;
  const want=Math.max(0,lt*((c.p&&c.p.speed)||1)+((c.p&&c.p.in)||0));
  el.__wantT=want;try{el.currentTime=want}catch(e){}
 }}catch(e){}
 try{_rSig=""}catch(e){}
 try{req()}catch(e){}
}
function scrubBind(el){
 if(!el||el.__scrubBound)return;el.__scrubBound=1;
 el.addEventListener("pointerdown",e=>{
  if(e.button!=null&&e.button!==0)return;
  e.preventDefault();e.stopPropagation();
  try{el.setPointerCapture(e.pointerId)}catch(_e){}
  scrubOn();scrubFrom(e);
  const mv=ev=>{ev.preventDefault();scrubFrom(ev)};
  const up=()=>{el.removeEventListener("pointermove",mv);el.removeEventListener("pointerup",up);el.removeEventListener("pointercancel",up);scrubOff()};
  el.addEventListener("pointermove",mv);el.addEventListener("pointerup",up);el.addEventListener("pointercancel",up);
 },{passive:false});
}
scrubBind($("#ruler"));
/* خيط رأس التشغيل: منطقة مسك رفيعة فوق كل التايم لاين (مش المسطرة بس) — قبل كده كان
   pointer-events:none فالسحب تحته كان بيعمل تحديد/بان والمؤشر ما بيتحركش. */
function phGrabEl(){
 let g=document.getElementById("phgrab");
 if(g&&g.isConnected)return g;
 g=document.createElement("div");g.id="phgrab";
 g.style.cssText="position:absolute;top:0;bottom:0;left:0;width:11px;margin-left:-5px;z-index:55;cursor:ew-resize;background:transparent;touch-action:none";
 const host=document.getElementById("inner");
 if(host)host.appendChild(g);
 scrubBind(g);
 return g;
}
try{phGrabEl()}catch(e){}
// clip drag / resize with snapping
lanes.addEventListener("pointerdown",e=>{try{window.__PDn=(window.__PDn||0)+1}catch(_e){}const el0=e.target.closest(".clip");
 if(el0){const c0=clipById(el0.dataset.id);const tr0=c0&&S.tracks.find(t=>t.id===c0.track);
  if(tr0&&tr0.lock){toast("الطبقة «"+tr0.n+"» مقفولة — افتح القفل الأول");return}}
 const el=e.target.closest(".clip");if(!el){if(e.target.classList.contains("lane")){S.sel=null;S.msel=[];buildTL();insp();scrubFrom(e)}return}
 const c=clipById(el.dataset.id);
 if(e.ctrlKey||e.metaKey||e.shiftKey){const cur=S.msel||[];const has=cur.includes(c.id);setSel(has?cur.filter(i=>i!==c.id):[...cur,c.id],has?(cur.find(i=>i!==c.id)??null):c.id);return}
 const keepGrp=(S.msel||[]).length>1&&(S.msel||[]).includes(c.id);if(!keepGrp)S.msel=[c.id];S.sel=c.id;
 document.querySelectorAll(".clip.sel").forEach(x=>x.classList.remove("sel"));document.querySelectorAll(".clip").forEach(x=>{const o=clipById(x.dataset.id);if(o&&isSel(o))x.classList.add("sel")});insp();
 try{window.__PDsel=(window.__PDsel||0)+1}catch(_e){}
 const grpStart=keepGrp?mselList().map(o=>[o,o.start]):null;
 const _rtlD=tlRTL();
 /* المقبض بيتحدد من مكانه على الشاشة مش من اسم الكلاس: في العربي اليمين = بداية الكليب */
 let _hc=e.target.classList.contains("l")?"l":e.target.classList.contains("r")?"r":"m";
 if(_hc!=="m"){try{const _hr=e.target.getBoundingClientRect(),_cr=el.getBoundingClientRect();
  const _right=Math.abs(_hr.left-_cr.left)>Math.abs(_hr.right-_cr.right);
  _hc=_rtlD?(_right?"l":"r"):(_right?"r":"l")}catch(_e){}}
 const mode=_hc,x0=e.clientX,s0=c.start,d0=c.dur;let moved=false;snap();TLDRAG=1;try{el.setPointerCapture(e.pointerId)}catch(_e){}
 try{window.__PDdrag=(window.__PDdrag||0)+1}catch(_e){}
 const pts=[S.t,0,...S.clips.filter(o=>o!==c).flatMap(o=>[o.start,o.start+o.dur])];const sn=v=>{if(S.nosnap)return v;for(const p of pts)if(Math.abs(p-v)*S.zoom<7)return p;return v};
 const mv=ev=>{if(ev.pointerId!==e.pointerId)return;moved=true;const dt=((ev.clientX-x0)/S.zoom)*(_rtlD?-1:1);
  if(mode==="m"&&grpStart&&grpStart.length>1){const d=Math.max(0,sn(s0+dt))-s0;grpStart.forEach(([o,os])=>{o.start=Math.max(0,os+d)});
   document.querySelectorAll(".clip.sel").forEach(el2=>{const o=clipById(el2.dataset.id);if(o)el2.style.left=cL(o)+"px"});req();return}
  if(mode==="m"){c.start=Math.max(0,sn(s0+dt));const e2=sn(c.start+c.dur);if(e2!==c.start+c.dur&&Math.abs(e2-(s0+dt+c.dur))<Math.abs(c.start-(s0+dt)))c.start=Math.max(0,e2-c.dur)}
  else if(mode==="l"){const ns=clamp(sn(s0+dt),0,s0+d0-.1);c.dur=d0-(ns-s0);c.start=ns}
  else c.dur=Math.max(.1,sn(s0+d0+dt)-c.start);
  el.style.left=cL(c)+"px";el.style.width=Math.max(14,c.dur*S.zoom)+"px";if(mode==="m"){const ln=document.elementsFromPoint(ev.clientX,ev.clientY).find(x=>x.classList?.contains("lane"));
  if(ln&&+ln.dataset.id!==c.track){
   const tgt=S.tracks.find(t=>t.id===+ln.dataset.id);
   if(tgt&&tgt.lock){if(!mv._w){mv._w=1;toast("الطبقة «"+tgt.n+"» مقفولة — مش هينفع تنقل عليها")}}
   else if(tgt&&tgt.hid){if(!mv._w){mv._w=1;toast("الطبقة «"+tgt.n+"» مخفية — ظهّرها الأول")}}
   else{c.track=+ln.dataset.id;ln.appendChild(el)}}}req()};
 const up=(ev)=>{if(ev.pointerId!==e.pointerId)return;TLDRAG=0;TLPEND=0;window.removeEventListener("pointermove",mv);window.removeEventListener("pointerup",up);window.removeEventListener("pointercancel",up);
  if(moved&&!noOverlap(c.track,c)){const r=jumpUp([c],c.track);toast(r.made?"المسار مشغول — اتعمل مسار جديد فوقه":(r.shifted?"المسار مشغول — العنصر اتحط في أقرب مكان فاضي بعده":"المسار مشغول — العنصر طلع لأقرب مسار فاضي فوق"))}
  if(!moved&&c.type==="text")setTimeout(openTextEdit,0);if(c.start+c.dur>S.dur){S.dur=Math.ceil(c.start+c.dur)}buildTL();insp();req();histCommit()};
 window.addEventListener("pointermove",mv);window.addEventListener("pointerup",up);window.addEventListener("pointercancel",up)});
$("#zoom").oninput=e=>{const c=S.t;S.fitTL=false;S.zoom=+e.target.value;buildTL();tlViewLeft(tX(c)-sc.clientWidth/2)};
sc.addEventListener("wheel",e=>{if(e.ctrlKey){e.preventDefault();S.fitTL=false;S.zoom=clamp(S.zoom*(e.deltaY<0?1.15:.87),1,300);$("#zoom").value=S.zoom;buildTL()}},{passive:false});
function delSel(){let L=mselList();if(!L.length)return;
 const lk=L.filter(c=>{const t=S.tracks.find(x=>x.id===c.track);return !!(t&&t.lock)});
 if(lk.length){L=L.filter(c=>!lk.includes(c));toast(lk.length+(lk.length===1?" عنصر في طبقة مقفولة — افتح القفل الأول":" عناصر في طبقات مقفولة — افتح القفل الأول"))}
 if(!L.length)return;snap();const _dt=L.map(x=>x.track);S.clips=S.clips.filter(x=>!L.includes(x));S.sel=null;S.msel=[];tlTouch(_dt);buildTL();insp();req();histCommit()}
function split(){const c=sel();if(!c||S.t<=c.start+.05||S.t>=c.start+c.dur-.05)return toast("حط المؤشر داخل العنصر");snap();const n={...c,p:{...c.p},id:S.uid++};
 n.start=S.t;n.dur=c.start+c.dur-S.t;if(c.type==="media")n.p.in=(c.p.in||0)+(S.t-c.start);c.dur=S.t-c.start;n.trIn="none";c.trOut="none";S.clips.push(n);S.sel=n.id;buildTL();insp();req();histCommit()}
function ripple(){const c=sel();if(!c)return;snap();const d=c.dur,e=c.start+c.dur;S.clips=S.clips.filter(x=>x!==c);S.clips.forEach(x=>{if(x.track===c.track&&x.start>=e-.001)x.start-=d});S.sel=null;buildTL();insp();req();histCommit()}
function trimTo(side){const c=sel();if(!c)return;if(S.t<=c.start||S.t>=c.start+c.dur)return toast("حط المؤشر داخل العنصر");snap();
 if(side==="l"){const d=S.t-c.start;c.start=S.t;c.dur-=d;if(c.type==="media"||c.type==="audio")c.p.in=(c.p.in||0)+d*(c.p.speed||1)}else c.dur=S.t-c.start;buildTL();insp();req();histCommit()}
function dup(){const L=mselList();if(!L.length)return;snap();const made=[];
 for(const c of L){const n={...c,p:{...c.p},id:S.uid++,start:c.start+c.dur};S.clips.push(n);made.push(n.id);S.dur=Math.max(S.dur,Math.ceil(n.start+n.dur))}
 S.msel=made;S.sel=made[0];buildTL();req();histCommit();toast(L.length>1?"اتنسخ "+L.length+" عنصر":"نسخة فوق الأصل في نفس المكان")}
function undo(){if(!hist.length)return;redo.push(JSON.stringify({c:S.clips,t:S.tracks}));restore(hist.pop());histUI()}
function restore(js){const old=S.clips,o2=JSON.parse(js);S.tracks=o2.t;S.clips=o2.c.map(c=>{const o=old.find(x=>x.id===c.id);if(o){c.el=o.el;c.buf=o.buf}return c});buildTL();insp();req()}
$("#bUndo").onclick=undo;$("#bRedo").onclick=()=>redoStep();
$("#bAddV").onclick=()=>addTrack("media");$("#bAddA").onclick=()=>addTrack("audio");$("#bRip").onclick=ripple;$("#bTL").onclick=()=>trimTo("l");$("#bTR").onclick=()=>trimTo("r");const setZ=z=>{const c=S.t;S.fitTL=false;S.zoom=clamp(z,1,300);$("#zoom").value=S.zoom;buildTL();tlViewLeft(tX(c)-sc.clientWidth/2)};
$("#bZi").onclick=()=>setZ(S.zoom*1.3);$("#bZo").onclick=()=>setZ(S.zoom/1.3);$("#bFit").onclick=()=>{S.fitTL=true;buildTL();sc.scrollLeft=0;const zi=$("#zoom");if(zi)zi.value=S.zoom};
$("#bSnapT").onclick=()=>{S.nosnap=!S.nosnap;chromeSet("bSnapT","مغناطيس: "+(S.nosnap?"لا":"نعم"))};
$("#bKeys").onclick=()=>{
 /* شاشة اختصارات واحدة بس (gm-keys). الشاشة القديمة دي اتشالت عشان مفيش توثيق مزدوج،
    وزرار «الاختصارات» بيفتح الشاشة الكاملة اللي فيها كل الأوامر قابلة للتعديل. */
 try{if(window.GMKEYS&&GMKEYS.keys&&GMKEYS.keys.open){GMKEYS.keys.open();return}}catch(e){}
 try{if(window.KEYS&&KEYS.open)KEYS.open()}catch(e){}
};
$("#bSplit").onclick=split;$("#bDup").onclick=dup;$("#bDel").onclick=delSel;
/* شريط التايم لاين: أربعة أزرار أساسية ظاهرة (مسار، مسار صوت، قص، مغناطيس، نص) والباقي مطوي ورا «⋯» */
try{
 const _bt=document.getElementById("bText");
 if(_bt)_bt.onclick=()=>{addClip({type:"text",track:"text",text:"اكتب نصك هنا",start:Math.max(0,S.t||0),dur:S.defDur||5,p:{size:90,col:"#ffffff",x:.5,y:.5}});try{histCommit()}catch(e){}};
 const _tm=document.getElementById("tlMore"),_tr=document.getElementById("tlRest");
 if(_tm&&_tr)_tm.onclick=()=>{const h=_tr.classList.toggle("hide");_tm.setAttribute("aria-expanded",h?"false":"true")};
 /* شريط التايم لاين: الأربعة الأساسية الأول وبالاسم، والباقي مطوي ورا «⋯».
   مفيش أي عنصر بيتحرك في الـDOM — الترتيب بـCSS والطي كلاس على الأزرار بس،
   عشان الموديولات اللي بتضيف أزرارها جنب زر موجود تفضل شغالة. */
try{
 const bar=document.getElementById("tlbar");
 if(bar){
  let bt=document.getElementById("bText");
  if(!bt){bt=document.createElement("button");bt.id="bText";bt.textContent="نص";bt.title="إضافة نص عند المؤشر";bar.appendChild(bt)}
  bt.onclick=()=>{addClip({type:"text",track:"text",text:"اكتب نصك هنا",start:Math.max(0,S.t||0),dur:S.defDur||5,p:{size:90,col:"#ffffff",x:.5,y:.5}});try{histCommit()}catch(e){}};
  if(!bt.classList.contains("ib")){bt.classList.add("ib");const sp=document.createElement("span");sp.className="tlb";sp.textContent="نص";bt.textContent="";bt.appendChild(sp)}
  /* شريط التايم لاين زي كمتازيا: قص · مسح · إضافة مسار · زوم — وبس.
    أي أداة تانية مكانها الكليك يمين على التايم لاين (مجموعات وفواصل)،
    ومفيش أمر متكرر في مكانين. */
 const KEEP=["bAddV","bAddA","bSplit","bDel","bZo","bZi","zoom","bFit"];
 /* الموديولات بتضيف أزرارها بعد التحميل، فبنعيد التطبيق على أي تغيير في الشريط */
 const enforce=()=>{
  [...bar.children].forEach(el=>{
   if(el.tagName!=="BUTTON"&&el.tagName!=="INPUT")return;
   if(KEEP.includes(el.id)||el.id==="tlInfo")return;
   el.classList.add("tlGone");
   el.style.setProperty("display","none","important");
  });
  const m=document.getElementById("tlMore");if(m)m.style.setProperty("display","none","important");
  const c=document.getElementById("cnt");if(c)c.style.setProperty("display","none","important");
 };
 enforce();
 try{if(!window.__tlBarObs){window.__tlBarObs=1;new MutationObserver(()=>enforce()).observe(bar,{childList:true,subtree:false})}}catch(e){}
 setTimeout(enforce,600);setTimeout(enforce,1600);setTimeout(enforce,4000);
 KEEP.forEach((id,i)=>{const b=document.getElementById(id);if(b){b.style.order=String(i+1);b.classList.add("tlCoreBtn")}});
 let info=document.getElementById("tlInfo");
 if(!info){info=document.createElement("span");info.id="tlInfo";
  info.style.cssText="order:40;margin-inline-start:auto;display:inline-flex;align-items:center;gap:10px;font:700 11.5px/1 Cairo,system-ui,sans-serif;color:#9aa3b2;white-space:nowrap;padding:0 4px";
  info.innerHTML='<span id="tlInfoT" style="color:#e6e9ef;font-variant-numeric:tabular-nums">00:00.00</span><span id="tlInfoN">0 عنصر</span><span id="tlInfoZ">100%</span>';
  bar.appendChild(info)}
 const upd=()=>{try{
  const t=Math.max(0,+S.t||0),m=Math.floor(t/60),sec=t-m*60;
  const a=document.getElementById("tlInfoT");if(a)a.textContent=String(m).padStart(2,"0")+":"+sec.toFixed(2).padStart(5,"0");
  const n=document.getElementById("tlInfoN");if(n){const k=(S.clips||[]).length;n.textContent=k+(k===1?" عنصر":" عنصر")}
  const z=document.getElementById("tlInfoZ");if(z)z.textContent=Math.round((+S.zoom||0))+"%";
 }catch(e){}};
 upd();setInterval(upd,250);
 try{if(!window.__tlInfoHooked){window.__tlInfoHooked=1;["seek","buildTL","insp","req"].forEach(()=>{});}}catch(e){}
 }
}catch(e){}
const _li=document.getElementById("leImp");
 if(_li)_li.onclick=()=>{const f=document.getElementById("file");if(f)f.click()};
 const _lc=document.getElementById("leCard");
 if(_lc)_lc.onclick=()=>{try{const tl=STC.get("card");STCLIP.addToTimeline({tool:"card",params:tl.defaults(),dur:6})}catch(e){toast("الكارت مش جاهز لسه")}};
}catch(e){}
$("#bInsp").onclick=()=>{const el=$("#insp");if(!el)return;
 const L=mselList();
 if(!L.length){el.classList.add("show");toast("مفيش عنصر محدد — دوس على عنصر في التايم لاين الأول");return}
 try{insp()}catch(e){}
 el.classList.add("show");try{el.scrollIntoView({block:"nearest"})}catch(e){}
 el.classList.remove("flashp");void el.offsetWidth;el.classList.add("flashp");
 const c=sel()||L[0];
 toast(L.length>1?("خصائص "+L.length+" عنصر محدد"):("خصائص: "+(label?label(c):"العنصر")+" — البداية "+c.start.toFixed(2)+"ث · المدة "+c.dur.toFixed(2)+"ث"))};
// ================= INSPECTOR =================
function opt(obj,cur,fn){return Object.entries(obj).map(([k,v])=>`<option value="${k}" ${k===cur?"selected":""}>${fn?fn(v):v}</option>`).join("")}
let _inspQ=false,_inspPend=false,_inspReplay=false;
function insp(){
 if(_inspReplay)return; /* تمريرة الموديولات: الأساس بيقف هنا عشان مايبنيش تاني */
 if(_inspQ){_inspPend=true;return}
 _inspQ=true;
 requestAnimationFrame(()=>{_inspQ=false;try{_inspBuild()}catch(e){}
  /* البناء بقى مؤجّل لـrAF، والموديولات (تصحيح ثانوي/HDR/مبادئ الأنيمشن/عزل الشخص/مسار حركة...)
     بتلفّ insp وبتضيف قسمها بعد ما الأساس يرجع — يعني كانت بتحط القسم على اللوحة القديمة
     والبناء الجديد بيمسحه في نفس الفريم، فمكانش بيظهر للمستخدم. هنا بنعيد تشغيل السلسلة
     بعد البناء والأساس واقف، فأقسام الموديولات تفضل ظاهرة على اللوحة الجديدة. */
  try{_inspReplay=true;window.insp()}catch(e){}finally{_inspReplay=false}
  /* اللوحة بتتزح أفقيًا 8px (سكرول بار رأسي + RTL) فأول حرفين من الصفوف الطويلة بيتقصّوا.
     overflow-x:clip بتلغي الـscroll container الأفقي، فمفيش إزاحة. لازم inline+important
     لأن سكرول بار اللوحة بيحط overflow-y:auto!important على نفس العنصر. */
  try{var _ib=$("#insp");if(_ib)_ib.style.setProperty('overflow-x','clip','important')}catch(e){}
  if(_inspPend){_inspPend=false;insp()}});
}

let _inspBuilt=false;
window.INSP_AFTER=window.INSP_AFTER||[];
/* ===== شريط العنصر: البداية والمدة لأي عنصر على أي مسار، دايمًا ظاهر فوق التايم لاين =====
   لوحة الخصائص بتتبدّل بين موديولات — لوحة النص بتركب فوقها position:fixed وبتغطيها
   بالكامل (z-index 60)، فأي حاجة جوّه اللوحة بتختفي أول ما تختار كليب نص. الشريط ده
   في شريط أدوات التايم لاين نفسه: مفيش حاجة بتغطيه، وبيبان مع أي عنصر على أي مسار،
   والمدة تتكتب ثواني أو دقايق:ثواني. */
(function(){
 if(window.__GMTLBAR)return; window.__GMTLBAR=1;
 const IN='width:56px;background:#0f131c;border:1px solid #2c3a55;border-radius:6px;color:#e8edf7;font:700 11px Cairo,sans-serif;padding:2px 4px';
 const BTN='background:#222c3d;border:1px solid #33415c;border-radius:6px;color:#cfd9ea;font:800 10.5px Cairo,sans-serif;cursor:pointer;padding:2px 6px';
 function build(){
  const bar=document.getElementById('tlbar');if(!bar)return false;
  if(document.getElementById('tlBasicBar'))return true;
  const box=document.createElement('span');box.id='tlBasicBar';
  box.style.cssText='display:none;align-items:center;gap:5px;padding:0 6px;margin-inline-start:6px;border-inline-start:1px solid var(--ln);flex:0 0 auto;white-space:nowrap';
  box.innerHTML='<b id="tlbName" style="font:800 10.5px Cairo,sans-serif;color:#cfd6ff;max-width:120px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap"></b>'+
   '<label style="font:700 10px Cairo,sans-serif;color:var(--mu)">من</label>'+
   '<input id="tlbStart" type="number" step=".1" min="0" title="بداية العنصر بالثواني" style="'+IN+'">'+
   '<label style="font:700 10px Cairo,sans-serif;color:var(--mu)">المدة</label>'+
   '<input id="tlbDur" type="number" step=".1" min=".1" title="المدة بالثواني" style="'+IN+'">'+
   '<input id="tlbMS" type="text" inputmode="decimal" placeholder="1:30" title="المدة بالدقايق والثواني" style="'+IN+';color:#8fe3b0">'+
   '<button id="tlbHalf" type="button" title="نصّف المدة" style="'+BTN+'">÷2</button>'+
   '<button id="tlbDbl" type="button" title="ضاعف المدة" style="'+BTN+'">×2</button>';
  bar.appendChild(box);
  const q=id=>box.querySelector('#'+id);
  const cur=()=>{try{return sel()}catch(e){return null}};
  const setDur=v=>{const c=cur();if(!c||!(v>0))return;try{snap()}catch(e){}
   c.dur=Math.max(.1,Math.round(v*1000)/1000);if(c.start+c.dur>S.dur)S.dur=Math.ceil(c.start+c.dur);
   try{buildTL()}catch(e){}try{insp()}catch(e){}try{req()}catch(e){}try{histCommit()}catch(e){}sync(true)};
  const setStart=v=>{const c=cur();if(!c||!(v>=0))return;try{snap()}catch(e){}
   c.start=Math.max(0,Math.round(v*1000)/1000);if(c.start+c.dur>S.dur)S.dur=Math.ceil(c.start+c.dur);
   try{buildTL()}catch(e){}try{insp()}catch(e){}try{req()}catch(e){}try{histCommit()}catch(e){}sync(true)};
  q('tlbStart').onchange=()=>setStart(+q('tlbStart').value);
  q('tlbDur').onchange=()=>setDur(+q('tlbDur').value);
  q('tlbMS').onchange=()=>{const v=parseDurMS(q('tlbMS').value);if(v>0)setDur(v);else sync(true)};
  q('tlbHalf').onclick=()=>{const c=cur();if(c)setDur(c.dur/2)};
  q('tlbDbl').onclick=()=>{const c=cur();if(c)setDur(c.dur*2)};
  return true;
 }
 let last='';
 function sync(force){
  const box=document.getElementById('tlBasicBar');if(!box)return;
  const c=(function(){try{return sel()}catch(e){return null}})();
  if(!c){if(box.style.display!=='none'){box.style.display='none';last=''}return}
  if(box.style.display==='none')box.style.display='inline-flex';
  const sig=[c.id,(+c.start).toFixed(3),(+c.dur).toFixed(3),c.type,c.track].join('|');
  if(!force&&sig===last)return;
  last=sig;
  const q=id=>box.querySelector('#'+id);
  const nm=q('tlbName'),st=q('tlbStart'),du=q('tlbDur'),ms=q('tlbMS');
  if(nm){nm.textContent=label(c);nm.title=label(c)}
  if(st&&document.activeElement!==st)st.value=(+c.start).toFixed(2);
  if(du&&document.activeElement!==du)du.value=(+c.dur).toFixed(2);
  if(ms&&document.activeElement!==ms)ms.value=durMS(c.dur);
 }
 function boot(){ if(build()){ try{sync(true)}catch(e){} } }
 (window.INSP_AFTER=window.INSP_AFTER||[]).push(function(){try{boot();sync()}catch(e){}});
 try{setInterval(function(){try{if(!document.getElementById('tlBasicBar'))build();sync()}catch(e){}},700)}catch(e){}
 if(document.readyState!=='loading')setTimeout(boot,300);else document.addEventListener('DOMContentLoaded',boot);
})();
function _inspBuild(){_inspBuilt=false;try{_inspBuildCore()}catch(e){}
 /* لوحة الخصائص لازم تبدأ من أول العنصر المختار: قبل كده كانت بتفضل على نفس
   السكرول، فتختار كليب صوت وتنزل، وبعدها تختار نص فتلاقي اللوحة لسه على
   «خصائص أخرى» بتاع الكليب اللي قبله. */
 try{const _ie=$("#insp"),_k=String(S.sel);if(_ie&&window.__inspSelK!==_k){window.__inspSelK=_k;_ie.scrollTop=0}}catch(e){}
 if(!_inspBuilt)return;
 const H=window.INSP_AFTER||[];for(let i=0;i<H.length;i++){try{H[i]()}catch(e){}}
 try{window.__inspGroup&&window.__inspGroup()}catch(e){}}
function _inspBuildCore(){const el=$("#insp"),c=sel();
 /* على الموبايل لوحة الخصائص درج مقفول: بنّاؤها (٨٠ كنترول، ~١٠٠ كيلو HTML) شغل ضايع
    طول ما هي مقفولة، وكان بيأخّر أول فريم بعد إضافة أي عنصر. تتبني أول ما تفتح. */
 if(el&&el.clientWidth===0&&el.clientHeight===0){
  window.__inspDirty=1;
  try{if(!window.__inspObs){window.__inspObs=1;new MutationObserver(()=>{
   const e2=$("#insp");if(window.__inspDirty&&e2&&(e2.clientWidth>0||e2.clientHeight>0)){window.__inspDirty=0;try{insp()}catch(_){}}})
   .observe(el,{attributes:true,attributeFilter:["class","style"]})}}catch(_){}
  return}
 _inspBuilt=true;
 if((S.msel||[]).length>1){const L=mselList();const types=[...new Set(L.map(x=>label(x).slice(0,14)))].slice(0,3).join(" · ");
  el.innerHTML=`<h3>${L.length} عناصر محددة</h3><div style="color:var(--mu);font-size:11px;margin-bottom:6px">${types}</div><label>المدة لكل واحد (ثانية)</label><input type="number" id="mdur" step=".1" min=".1" value="${L[0].dur.toFixed(1)}"><label>إزاحة البداية (+/- ثانية للكل)</label><input type="number" id="moff" step=".1" value="0"><div class="row" style="margin-top:8px"><button id="mcopy" style="padding:6px">نسخ الخصائص</button><button id="mpaste" style="padding:6px" ${S.prop?"":"disabled"}>لصق الخصائص</button></div><button id="mall" style="width:100%;margin-top:6px;padding:6px" ${S.prop?"":"disabled"}>تطبيق الخصائص على كل العناصر</button><p style="color:var(--mu);line-height:1.7;font-size:12px">Ctrl+كليك أو Shift+كليك يضيف/يشيل عنصر من التحديد. الخصائص = الحجم + الموضع + المدة. كليك يمين على أي عنصر في التحديد يفتح كل الأوامر.</p>`;
  $("#mdur").onchange=e=>{const v=Math.max(.1,+e.target.value);snap();L.forEach(k=>k.dur=v);fitDur(L);buildTL();insp();req()};
  $("#moff").onchange=e=>{const v=+e.target.value||0;if(!v)return;snap();L.forEach(k=>k.start=Math.max(0,k.start+v));fitDur(L);buildTL();insp();req()};
  $("#mcopy").onclick=()=>{copyProps();insp()};$("#mpaste")&&($("#mpaste").onclick=()=>pasteProps("all"));$("#mall")&&($("#mall").onclick=()=>pasteProps("all",true));return}
 if(!c){el.innerHTML=`<h3>المشروع</h3><label>المدة (ثانية)</label><input type="number" id="pd" value="${S.dur}" min="1"><label>المدة الافتراضية للعناصر الجديدة (ثانية)</label><input type="number" id="dd" value="${S.defDur||5}" min=".1" step=".1"><p style="color:var(--mu);line-height:1.7">اختار عنصر من التايم لاين عشان تعدل عليه، أو ضيف من المكتبة. اسحب العنصر للتحريك، واسحب حرفه للتقصير. مسافة = تشغيل، S = قص.</p>`;$("#pd")&&($("#pd").onchange=e=>{S.dur=Math.max(1,+e.target.value);buildTL()});$("#dd")&&($("#dd").onchange=e=>{S.defDur=Math.max(.1,+e.target.value);toast("المدة الافتراضية "+S.defDur+" ثانية")});return}
 let h=`<div class="inspSec"><span class="inspSecT">خصائص العنصر</span><span class="inspSecK">${({text:"نص",media:"ميديا",studio:"أداة استوديو",bg:"خلفية",audio:"صوت",shape:"شكل",code:"رسم بالكود",fx:"تأثير"})[c.type]||c.type}</span></div><h3 class="inspName">${label(c)}</h3><div class="row"><div><label>البداية</label><input type="number" step=".1" data-f="start" value="${c.start.toFixed(2)}"></div><div><label>المدة</label><input type="number" step=".1" data-f="dur" value="${c.dur.toFixed(2)}"></div></div>`;
 if(c.type==="text")h+=`<label>النص</label><input data-p="text" value="${c.text}"><div class="row"><div><label>الحجم</label><input type="number" data-p="size" value="${c.p.size||90}"></div><div><label>اللون</label><input type="color" data-p="col" value="${c.p.col||"#ffffff"}"></div></div><label>سُمك الحد الخارجي <b class="ds-slv" id="swv">${Math.round((c.p.sw||0)/0.4*100)}</b></label><div class="row"><input type="range" min="0" max="100" step="1" data-p="sw100" value="${Math.round((c.p.sw||0)/0.4*100)}"><div><label>لون الحد</label><input type="color" data-p="stroke" value="${c.p.stroke||"#000000"}"></div></div><label>الخط <a id="fpick" style="color:var(--ac);cursor:pointer">+ فولدر خطوط</a></label><select data-p="font">${fontOpts(c.p.font||"Cairo")}</select><div id="fpv" style="margin:6px 0 2px;padding:8px 10px;border:1px dashed #ffffff26;border-radius:10px;text-align:center;font-size:19px;line-height:1.5;font-weight:800;font-family:'${c.p.font||"Cairo"}','Cairo','Arial',sans-serif'">الدولية ٢١ — افتكاسات 123</div><label>شكل الأرقام</label><select data-p="numStyle"><option value="" ${!c.p.numStyle?"selected":""}>زي ما هي</option><option value="ind" ${c.p.numStyle==="ind"?"selected":""}>هندية ١٢٣</option><option value="lat" ${c.p.numStyle==="lat"?"selected":""}>عربية 123</option></select><label>حركة النص</label><select data-p="anim">${opt(TANIM,c.p.anim||"none",v=>v[0])}</select>`;
 if(c.type==="text")h+=`<label>الشكل والمحاذاة</label><div class="row"><div><label>الوزن</label><input type="number" min="100" max="900" step="100" data-p="weight" value="${c.p.weight||800}"></div><div><label class="ds-chk"><input type="checkbox" data-p="it" ${c.p.it?"checked":""}><span>مائل</span></label></div></div><label class="ds-chk" style="margin:8px 0 2px"><input type="checkbox" id="tcapOn" ${c.cap?"checked":""}><span>كشف كلمة بكلمة</span></label><label>المحاذاة</label><select data-p="al"><option value="c" ${(c.p.al||"c")==="c"?"selected":""}>في النص</option><option value="l" ${c.p.al==="l"?"selected":""}>شمال</option><option value="r" ${c.p.al==="r"?"selected":""}>يمين</option></select><div class="row"><div><label>ارتفاع السطر <b class="ds-slv" id="lhv">${(c.p.lh||1.3).toFixed(2)}</b></label><input type="range" min="1" max="2.4" step=".02" data-p="lh" value="${c.p.lh||1.3}"></div><div><label>تباعد الحروف <b class="ds-slv" id="lsv">${(c.p.ls||0).toFixed(2)}</b></label><input type="range" min="-0.05" max="0.6" step=".01" data-p="ls" value="${c.p.ls||0}"></div></div><label>ظل النص</label><div class="row"><div><label>اللون</label><input type="color" data-p="shc" value="${c.p.shc||"#000000"}"></div><div><label>البلور <b class="ds-slv" id="shbv">${(c.p.shb??0.18).toFixed(2)}</b></label><input type="range" min="0" max="0.6" step=".01" data-p="shb" value="${c.p.shb??0.18}"></div></div><label>حد تاني ومفرّغ</label><div class="row"><div><label>لون الحد التاني</label><input type="color" data-p="stroke2" value="${c.p.stroke2||"#000000"}"></div><div><label class="ds-chk"><input type="checkbox" data-p="hollow" ${c.p.hollow?"checked":""}><span>نص مفرّغ (حد بس)</span></label></div></div>`;
 if(c.type==="text")h+=`<label>كاريوكي (الكلمة بتتلوّن بعد نطقها)</label><div class="row"><label class="ds-chk"><input type="checkbox" data-p="karaoke" ${c.p.karaoke?"checked":""}><span>تشغيل</span></label><div><label>لون الكلمة</label><input type="color" data-p="kcol" value="${c.p.kcol||"#ffd166"}"></div></div><label class="ds-chk"><input type="checkbox" data-p="roll" ${c.p.roll?"checked":""}><span>كريديت متحرك (النص بيطلع لفوق)</span></label>`;
 if(c.type==="shape")h+=`<div class="row"><div><label>اللون</label><input type="color" data-p="col" value="${c.p.col}"></div><div><label>الحجم</label><input type="range" min=".05" max="1" step=".01" data-p="w" value="${c.p.w}"></div></div>`;
 if(c.type==="code")h+=`<label>ستايل الرسم</label><div class="ds-note" style="margin:0 0 6px">${c.name||c.gen||""}</div><div class="row"><div><label>لون ١</label><input type="color" data-p="c1" value="${c.p.c1||"#6c8cff"}"></div><div><label>لون ٢</label><input type="color" data-p="c2" value="${c.p.c2||"#ff4d8d"}"></div></div><label>السرعة</label><input type="range" min=".1" max="3" step=".05" data-p="sp" value="${c.p.sp??1}"><label>الكثافة</label><input type="range" min="0" max="1" step=".05" data-p="den" value="${c.p.den??.5}">`;
 if(["text","shape"].includes(c.type))h+=`<div class="row"><div><label>أفقي</label><input type="range" min="0" max="1" step=".01" data-p="x" value="${c.p.x??.5}"></div><div><label>رأسي</label><input type="range" min="0" max="1" step=".01" data-p="y" value="${c.p.y??.5}"></div></div><label>دوران</label><input type="range" min="-3.14" max="3.14" step=".05" data-p="rot" value="${c.p.rot||0}">`;
 if(c.type==="bg"||c.type==="fx")h+=`<label>الألوان</label><select data-f="pal">${PALN.map((n,i)=>`<option value="${i}" ${i===(c.pal||0)?"selected":""}>${n}</option>`).join("")}</select>`;
 if(c.type==="audio")h+=`<label>الصوت</label><input type="range" min="0" max="1" step=".05" data-p="vol" value="${c.p.vol??.5}">`;
 if(c.type==="media"||c.type==="audio")h+=`<label>السرعة (${c.p.speed||1}x)</label><input type="range" min=".25" max="4" step=".25" data-p="speed" value="${c.p.speed||1}">`;
 if(c.type==="media")h+=`<label>قص الإطار (يمين / يسار / فوق / تحت)</label><div class="row"><input type="range" min="0" max=".9" step=".01" data-p="cr" value="${c.p.cr||0}"><input type="range" min="0" max=".9" step=".01" data-p="cl" value="${c.p.cl||0}"></div><div class="row"><input type="range" min="0" max=".9" step=".01" data-p="ct" value="${c.p.ct||0}"><input type="range" min="0" max=".9" step=".01" data-p="cb" value="${c.p.cb||0}"></div><label>اتجاه</label><select data-p="fit"><option value="cover" ${c.p.fit!=="contain"?"selected":""}>ملء الشاشة</option><option value="contain" ${c.p.fit==="contain"?"selected":""}>احتواء</option><option value="width" ${c.p.fit==="width"?"selected":""}>عرض كامل</option></select>`;
 if(c.type==="media"){
 const G=c.g||{},gv=(k,d)=>G[k]!==undefined?G[k]:d;
 h+=DS.card({ic:"◐",title:"تلوين سينمائي",badge:"PRO",sub:"حساب لكل بكسل على كرت الشاشة، بيتطبق لايف وبيتحفظ مع الكليب — والأصل ما بيتغيّرش.",body:`
  <label class="ds-lab">تعريض <b class="ds-slv" id="gvEx">${(+gv("ex",0)).toFixed(2)}</b></label><input type="range" data-g="ex" min="-2" max="2" step=".05" value="${gv("ex",0)}">
  <label class="ds-lab">تباين <b class="ds-slv" id="gvCt">${(+gv("ct",1)).toFixed(2)}</b></label><input type="range" data-g="ct" min=".4" max="2" step=".02" value="${gv("ct",1)}">
  <label class="ds-lab">تشبع <b class="ds-slv" id="gvSa">${(+gv("sa",1)).toFixed(2)}</b></label><input type="range" data-g="sa" min="0" max="2.2" step=".02" value="${gv("sa",1)}">
  <label class="ds-lab">جاما <b class="ds-slv" id="gvGm">${(+gv("gm",1)).toFixed(2)}</b></label><input type="range" data-g="gm" min=".4" max="2.2" step=".02" value="${gv("gm",1)}">
  <label class="ds-lab">حرارة <b class="ds-slv" id="gvTp">${(+gv("tp",0)).toFixed(2)}</b></label><input type="range" data-g="tp" min="-1" max="1" step=".02" value="${gv("tp",0)}">
  <label class="ds-lab">صبغة <b class="ds-slv" id="gvTn">${(+gv("tn",0)).toFixed(2)}</b></label><input type="range" data-g="tn" min="-1" max="1" step=".02" value="${gv("tn",0)}">
  <label class="ds-lab">رفع الظلال <b class="ds-slv" id="gvLi">${(+gv("li",0)).toFixed(3)}</b></label><input type="range" data-g="li" min="-.15" max=".15" step=".005" value="${gv("li",0)}">
  <label class="ds-lab">قوة الإضاءة <b class="ds-slv" id="gvGa">${(+gv("ga",1)).toFixed(2)}</b></label><input type="range" data-g="ga" min=".8" max="1.25" step=".01" value="${gv("ga",1)}">
  <label class="ds-lab">فينييت <b class="ds-slv" id="gvVg">${(+gv("vg",0)).toFixed(2)}</b></label><input type="range" data-g="vg" min="0" max="1" step=".02" value="${gv("vg",0)}">
  <div class="ds-acts"><button class="ds-btn" id="gBefore">قبل / بعد</button><button class="ds-btn" id="gReset">تصفير</button></div>
  <label class="ds-lab">لوكات جاهزة</label><div id="gLooks"></div>`})}
if(c.type==="media"&&window.GRADE){
 h+=DS.card({ic:"◎",title:"عجلات الألوان",sub:"اسحب النقطة جوه العجلة: أفقي = أحمر/أزرق، رأسي = أخضر/ماجنتا، وكل عجلة بتأثر في نطاقها بس.",body:`
  <div class="ds-row" style="align-items:flex-start">
   <div style="text-align:center"><canvas class="gw" data-w="wl" width="78" height="78" style="width:100%;max-width:78px"></canvas><label class="ds-lab" style="justify-content:center;margin:4px 0 0">ظلال</label></div>
   <div style="text-align:center"><canvas class="gw" data-w="wm" width="78" height="78" style="width:100%;max-width:78px"></canvas><label class="ds-lab" style="justify-content:center;margin:4px 0 0">نص</label></div>
   <div style="text-align:center"><canvas class="gw" data-w="wh" width="78" height="78" style="width:100%;max-width:78px"></canvas><label class="ds-lab" style="justify-content:center;margin:4px 0 0">إضاءة</label></div>
  </div>
  <div class="ds-acts"><button class="ds-btn" id="gwReset">تصفير العجلات</button></div>`})}
if(c.type==="media"&&window.GRADE){
 h+=DS.card({ic:"∿",title:"المنحنيات",badge:"RGB · LUMA",sub:"اضغط في الفراغ تضيف نقطة، اسحبها تعدّل، ودوس مرتين عليها تشيلها.",body:`
  <div class="ds-seg" id="cvTabs"><button data-ch="m" class="${(window.__cvCh||"m")==="m"?"on":""}">سطوع</button><button data-ch="r" class="${window.__cvCh==="r"?"on":""}">أحمر</button><button data-ch="g" class="${window.__cvCh==="g"?"on":""}">أخضر</button><button data-ch="b" class="${window.__cvCh==="b"?"on":""}">أزرق</button></div>
  <canvas id="cvEd" width="260" height="160" style="width:100%;margin-top:8px;border:1px solid var(--ln);border-radius:8px;touch-action:none;cursor:crosshair;display:block"></canvas>
  <div class="ds-acts"><button class="ds-btn" id="cvReset">تصفير المنحنيات</button></div>`})}
if(c.type==="media"&&window.GRADE){
 const names=Object.keys(GRADE.LUTS||{}),cur=(c.g&&c.g.lut&&c.g.lut.name)||"",amt=(c.g&&c.g.lut&&c.g.lut.amt!==undefined)?c.g.lut.amt:1;
 h+=DS.card({ic:"▦",title:"LUT",badge:names.length+" محفوظ",sub:"جدول ألوان من ملف .CUBE حقيقي: بيتطبّق بثلاثي الأبعاد على كل بكسل، بشدة تتحكم فيها، وبيتحفظ على الجهاز ومع الكليب.",body:`
  <div class="ds-row"><select id="lutSel"><option value="">بدون LUT</option>${names.map(nm=>`<option value="${nm}" ${nm===cur?"selected":""}>${nm}</option>`).join("")}</select></div>
  <label class="ds-lab">شدة الـLUT <b class="ds-slv" id="lutAv">${(+amt).toFixed(2)}</b></label><input type="range" id="lutAmt" min="0" max="1" step=".01" value="${amt}">
  <div class="ds-acts"><button class="ds-btn" id="lutImp">استيراد .CUBE</button>${cur?`<button class="ds-btn" id="lutDel">حذف الـLUT</button>`:""}</div>
  <input type="file" id="lutFile" accept=".cube,.CUBE" style="display:none">`})}
if(c.type==="media"&&window.GRADE){
 const M=Object.assign({type:"none",x:.5,y:.5,w:.6,h:.6,feather:.12,inv:false,amt:1},(c.g&&c.g.mask)||{});
 const isSubjM=M.type==="subject";
 h+=DS.card({ic:"◍",title:"الماسك",badge:"تلوين موضعي",sub:"التلوين والـLUT والمنحنيات بيتطبقوا جوه الشكل بس، بره الشكل الصورة بترجع زي ما هي.",body:`
  <div class="ds-seg" id="mkT" style="flex-wrap:wrap;gap:4px"><button data-t="none" class="${M.type==="none"?"on":""}">بدون</button><button data-t="rect" class="${M.type==="rect"?"on":""}">مستطيل</button><button data-t="ellipse" class="${M.type==="ellipse"?"on":""}">بيضاوي</button><button data-t="subject" class="${isSubjM?"on":""}">شخص (MediaPipe)</button></div>
  ${isSubjM?`<p class="ds-note" style="margin:6px 0 0">${(c.g&&c.g.mask&&c.g.mask._m)?"القناع محسوب من الموديل على صورة الكليب — التلوين بيتطبق على الشخص بس.":"القناع مش محسوب على الجهاز ده لسه — دوس «شخص (MediaPipe)» تاني بعد ما تحمّل الصفحة، أو افتح المشروع واعمل حساب للقناع."}</p>`:""}
  ${isSubjM?"":`<label class="ds-lab">مركز أفقي <b class="ds-slv" id="mX">${(+M.x).toFixed(2)}</b></label><input type="range" data-m="x" min="0" max="1" step=".01" value="${M.x}">
  <label class="ds-lab">مركز رأسي <b class="ds-slv" id="mY">${(+M.y).toFixed(2)}</b></label><input type="range" data-m="y" min="0" max="1" step=".01" value="${M.y}">
  <label class="ds-lab">العرض <b class="ds-slv" id="mW">${(+M.w).toFixed(2)}</b></label><input type="range" data-m="w" min=".02" max="1.6" step=".01" value="${M.w}">
  <label class="ds-lab">الارتفاع <b class="ds-slv" id="mH">${(+M.h).toFixed(2)}</b></label><input type="range" data-m="h" min=".02" max="1.6" step=".01" value="${M.h}">
  <label class="ds-lab">نعومة الحواف <b class="ds-slv" id="mF">${(+M.feather).toFixed(2)}</b></label><input type="range" data-m="feather" min=".01" max=".6" step=".01" value="${M.feather}">`}
  <label class="ds-lab">قوة التأثير <b class="ds-slv" id="mA">${(+M.amt).toFixed(2)}</b></label><input type="range" data-m="amt" min="0" max="1" step=".01" value="${M.amt}">
  <label class="ds-chk"><input type="checkbox" id="mkInv" ${M.inv?"checked":""}> اعكس الماسك</label>`})}
if(c.type==="media"&&window.GRADE){
 const st=c.el?GRADE.stats(c.el):null,R=window.__shotRef||null;
 const pc=v=>Math.round(v*100)+"%";
 h+=DS.card({ic:"⇄",title:"مطابقة اللقطات",sub:"بياخد متوسط أحمر/أخضر/أزرق للقطتين وبيظبط منحنيات الكليب ده عشان يطابق المرجع.",body:`
  <div class="ds-row"><div style="flex:1"><label class="ds-lab">الكليب الحالي</label><div class="ds-note" style="margin:0;direction:ltr;text-align:left">${st?`R ${pc(st.r)} · G ${pc(st.g)} · B ${pc(st.b)}`:"مفيش صورة"}</div></div></div>
  <div class="ds-row"><div style="flex:1"><label class="ds-lab">المرجع</label><div class="ds-note" style="margin:0;direction:ltr;text-align:left">${R?`R ${pc(R.r)} · G ${pc(R.g)} · B ${pc(R.b)}`:"مش متحدد"}</div></div></div>
  <div class="ds-acts"><button class="ds-btn" id="mtRef">خد الكليب ده كمرجع</button><button class="ds-btn" id="mtGo" ${R&&st?"":"disabled"}>طابق مع المرجع</button></div>`})}
if(c.type==="media")h+=`<label><input type="checkbox" id="ck" ${c.p.key?"checked":""} style="width:auto"> إزالة الخلفية الخضراء (Chroma Key)</label>${c.p.key?`<div class="row"><div><label>لون الخلفية</label><input type="color" data-p="keyCol" value="${c.p.keyCol||"#00ff00"}"></div></div><label>الحساسية</label><input type="range" min=".05" max=".9" step=".01" data-p="keyTol" value="${c.p.keyTol??.35}"><label>نعومة الحواف</label><input type="range" min="0" max=".5" step=".01" data-p="keySoft" value="${c.p.keySoft??.15}">`:""}`;
 if(["text","shape","media","bg"].includes(c.type))h+=`<label>دخول</label><select data-f="trIn">${opt(TRANS,c.trIn,v=>v.n)}</select><label>خروج</label><select data-f="trOut">${opt(TRANS,c.trOut,v=>v.n)}</select><label>مدة الانتقال</label><input type="range" min=".1" max="2" step=".05" data-f="trD" value="${c.trD}"><label>فلتر</label><select data-f="filt">${opt(FILT,c.filt,v=>v[0])}</select><label>شفافية</label><input type="range" min="0" max="1" step=".05" data-p="op" value="${c.p.op??1}">`;
 el.innerHTML=h;$("#fpick")&&($("#fpick").onclick=()=>fontMgr());$("#ck")&&($("#ck").onchange=e=>{c.p.key=e.target.checked;if(c.p.key&&!c.p.keyMode&&c.p.keyCol==null&&window.CKEY2)c.p.keyMode="auto";insp();req()});
 const _tc0=$("#tcapOn");if(_tc0)_tc0.onchange=()=>{setCapOn(c,_tc0.checked);try{toast(c.cap?"النص بيظهر كلمة كلمة":"النص بيظهر كامل مرة واحدة")}catch(e){}};
 el.querySelectorAll("[data-f],[data-p]").forEach(i=>{const ev=i.tagName==="SELECT"||i.type==="number"?"onchange":"oninput";i[ev]=()=>{let v=i.type==="checkbox"?i.checked:(i.type==="number"||i.type==="range"?+i.value:i.value);if(i.dataset.f==="pal")v=+v;
  if(i.dataset.f)c[i.dataset.f]=v;
  else if(i.dataset.p==="sw100"){c.p.sw=Math.max(0,Math.min(100,v))/100*0.4;if(v>0&&!c.p.stroke)c.p.stroke="#000000";if(v===0)delete c.p.stroke}
  else if(i.dataset.p==="speed"){
   /* كمتازيا: السرعة بتغيّر طول الكليب على التايم لاين، مش التشغيل بس.
      نفس معادلة spd(): المدة الجديدة = القديمة × (السرعة القديمة ÷ الجديدة). */
   const oldSp=c.p.speed||1,nSp=clamp(v,.25,8);
   if(Math.abs(nSp-oldSp)>1e-6){
    c.p.speed=nSp;
    c.dur=Math.max(.1,Math.round(c.dur*oldSp/nSp*1000)/1000);
    try{histCommit()}catch(e){}
   }
   buildTL();
  }
  else c.p[i.dataset.p]=v;
  if(i.dataset.p==="text")c.text=v;if(i.dataset.p==="font")preloadFont(v);if(i.dataset.f==="start"||i.dataset.f==="dur")buildTL();req()};
  i.addEventListener("change",()=>{try{histCommit()}catch(e){}});});
 if(c.type==="media"&&window.GRADE){
  const glab={ex:"gvEx",ct:"gvCt",sa:"gvSa",gm:"gvGm",tp:"gvTp",tn:"gvTn",li:"gvLi",ga:"gvGa",vg:"gvVg"};
  el.querySelectorAll("[data-g]").forEach(i=>{i.oninput=()=>{c.g=c.g||{};c.g[i.dataset.g]=+i.value;const b=$("#"+glab[i.dataset.g]);if(b)b.textContent=(+i.value).toFixed(i.dataset.g==="li"?3:2);req()};i.onchange=()=>{S.dirty=true;req()}});
  const lk=$("#gLooks");
  if(lk)for(const [nm,v] of GRADE.LOOKS){const b=document.createElement("button");b.className="ds-btn";b.textContent=nm;b.onclick=()=>{snap();c.g=Object.assign({},v);insp();req();toast("لوك: "+nm)};lk.appendChild(b)}
  $("#gBefore")&&($("#gBefore").onclick=()=>{window.__gOff=!window.__gOff;req();toast(window.__gOff?"المعاينة من غير تلوين (قبل)":"التلوين رجع (بعد)")});
  $("#gReset")&&($("#gReset").onclick=()=>{snap();delete c.g;insp();req();toast("التلوين اتصفّر")});
  el.querySelectorAll("canvas.gw").forEach(cv=>{
   const key=cv.dataset.w;
   try{GRADE.drawWheel(cv,c.g&&c.g[key])}catch(e){}
   cv.style.cursor="crosshair";cv.style.touchAction="none";

   const set=e=>{const r=cv.getBoundingClientRect();let x=((e.clientX-r.left)/r.width-.5)*2,y=-((e.clientY-r.top)/r.height-.5)*2;
    const m=Math.hypot(x,y);if(m>1){x/=m;y/=m}
    c.g=c.g||{};c.g[key]=[+x.toFixed(3),+y.toFixed(3)];GRADE.drawWheel(cv,c.g[key]);req()};
   let drag=false;
   cv.addEventListener("pointerdown",e=>{drag=true;snap();try{cv.setPointerCapture(e.pointerId)}catch(_){};set(e)});
   cv.addEventListener("pointermove",e=>{if(drag)set(e)});
   cv.addEventListener("pointerup",()=>{drag=false;S.dirty=true});
   cv.addEventListener("pointercancel",()=>{drag=false});
  });
  $("#gwReset")&&($("#gwReset").onclick=()=>{snap();if(c.g){delete c.g.wl;delete c.g.wm;delete c.g.wh}insp();req();toast("العجلات اتصفّرت")});
  {const ed=$("#cvEd");
   if(ed){
    let ch=window.__cvCh||"m";
    const ptsOf=()=>{c.g=c.g||{};c.g.curves=c.g.curves||{};if(!c.g.curves[ch]||c.g.curves[ch].length<2)c.g.curves[ch]=[[0,0],[1,1]];return c.g.curves[ch]};
    const redraw=()=>{try{GRADE.drawCurve(ed,c.g&&c.g.curves,ch)}catch(e){}};
    redraw();
    el.querySelectorAll("#cvTabs button").forEach(b=>{b.onclick=()=>{ch=window.__cvCh=b.dataset.ch;el.querySelectorAll("#cvTabs button").forEach(x=>x.classList.toggle("on",x===b));redraw()}});
    const toXY=e=>{const r=ed.getBoundingClientRect();const pad=6;
      return [Math.max(0,Math.min(1,((e.clientX-r.left)/r.width*ed.width-pad)/(ed.width-2*pad))),
              Math.max(0,Math.min(1,1-((e.clientY-r.top)/r.height*ed.height-pad)/(ed.height-2*pad)))]};
    let idx=-1,drag=false;
    const hit=(x,y)=>{const P=ptsOf();let best=-1,bd=1e9;
      P.forEach((p,i)=>{const d=Math.hypot(p[0]-x,p[1]-y);if(d<bd){bd=d;best=i}});
      return bd<.06?best:-1};
    ed.addEventListener("pointerdown",e=>{
      const [x,y]=toXY(e);idx=hit(x,y);const P=ptsOf();
      if(idx<0){P.push([x,y]);P.sort((a,b)=>a[0]-b[0]);idx=P.findIndex(p=>p[0]===x&&p[1]===y)}
      drag=true;snap();try{ed.setPointerCapture(e.pointerId)}catch(_){}
      apply(x,y);e.preventDefault();
    });
    const apply=(x,y)=>{const P=ptsOf();if(idx<0||idx>=P.length)return;
      const isEnd=idx===0||idx===P.length-1;
      P[idx]=[isEnd?P[idx][0]:x,y];redraw();req()};
    ed.addEventListener("pointermove",e=>{if(!drag)return;const [x,y]=toXY(e);apply(x,y)});
    ed.addEventListener("pointerup",()=>{drag=false;S.dirty=true});
    ed.addEventListener("pointercancel",()=>{drag=false});
    ed.addEventListener("dblclick",e=>{const [x,y]=toXY(e);const i=hit(x,y);const P=ptsOf();
      if(i>0&&i<P.length-1){snap();P.splice(i,1);redraw();req();toast("النقطة اتشالت")}});
    $("#cvReset")&&($("#cvReset").onclick=()=>{snap();if(c.g)delete c.g.curves;window.__cvCh=ch;insp();req();toast("المنحنيات اتصفّرت")});
   }}
  {const mkT=$("#mkT");
   if(mkT){
    mkT.querySelectorAll("button").forEach(b=>{b.onclick=()=>{snap();c.g=c.g||{};
      const M=c.g.mask||{x:.5,y:.5,w:.6,h:.6,feather:.12,inv:false,amt:1};
      M.type=b.dataset.t;c.g.mask=M;insp();req();
      if(b.dataset.t==="subject"){
       if(!window.SUBJMASK)return toast("MediaPipe مش محمّل");
       toast("بحسب قناع الشخص…");
       SUBJMASK.apply(c,{amt:M.amt===undefined?1:M.amt,inv:M.inv}).then(r=>{insp();req();toast("قناع الشخص اتطبق — غطى "+Math.round(r.cover*100)+"% من الصورة")}).catch(e=>toast("فشل القناع: "+e.message));
       return}
      toast(b.dataset.t==="none"?"الماسك اتشال":"ماسك "+(b.dataset.t==="rect"?"مستطيل":"بيضاوي"))}});
    const lb={x:"mX",y:"mY",w:"mW",h:"mH",feather:"mF",amt:"mA"};
    el.querySelectorAll("[data-m]").forEach(i=>{i.oninput=()=>{c.g=c.g||{};
      const M=c.g.mask||{type:"ellipse",x:.5,y:.5,w:.6,h:.6,feather:.12,inv:false,amt:1};
      M[i.dataset.m]=+i.value;c.g.mask=M;
      const b=$("#"+lb[i.dataset.m]);if(b)b.textContent=(+i.value).toFixed(2);req()};i.onchange=()=>{S.dirty=true}});
    const inv=$("#mkInv");
    if(inv)inv.onchange=()=>{snap();c.g=c.g||{};const M=c.g.mask||{type:"ellipse",x:.5,y:.5,w:.6,h:.6,feather:.12,inv:false,amt:1};M.inv=inv.checked;c.g.mask=M;req()};
   }}
  {const mtR=$("#mtRef");
   if(mtR){
    mtR.onclick=()=>{const st=c.el?GRADE.stats(c.el):null;if(!st)return toast("الكليب مفيهوش صورة");
      window.__shotRef=st;insp();toast("المرجع اتحدد: R"+Math.round(st.r*100)+"% G"+Math.round(st.g*100)+"% B"+Math.round(st.b*100)+"%")};
    const go=$("#mtGo");
    if(go)go.onclick=()=>{const st=c.el?GRADE.stats(c.el):null,R=window.__shotRef;if(!st||!R)return;
      const mc=GRADE.matchCurves(st,R);if(!mc)return;snap();c.g=c.g||{};
      const old=c.g.curves||{};c.g.curves={m:old.m||[[0,0],[1,1]],r:mc.r,g:mc.g,b:mc.b};
      insp();req();toast("اتطابق: "+Math.round(st.l*100)+"% → "+Math.round(R.l*100)+"% سطوع")};
   }}
  {const sel2=$("#lutSel");
   if(sel2){
    sel2.onchange=()=>{snap();c.g=c.g||{};
      if(!sel2.value)delete c.g.lut;else c.g.lut={name:sel2.value,amt:(c.g.lut&&c.g.lut.amt!==undefined)?c.g.lut.amt:1};
      insp();req();toast(sel2.value?"LUT: "+sel2.value:"اتشال الـLUT")};
    const am=$("#lutAmt");
    if(am)am.oninput=()=>{if(!c.g||!c.g.lut)return;c.g.lut.amt=+am.value;const b=$("#lutAv");if(b)b.textContent=(+am.value).toFixed(2);req()};
    $("#lutDel")&&($("#lutDel").onclick=()=>{const nm=c.g&&c.g.lut&&c.g.lut.name;if(!nm)return;
      snap();try{delete GRADE.LUTS[nm];GRADE.lutSave()}catch(e){};delete c.g.lut;insp();req();toast("الـLUT اتحذف")});
    $("#lutImp")&&($("#lutImp").onclick=()=>$("#lutFile").click());
    const lf=$("#lutFile");
    if(lf)lf.onchange=async e=>{const f2=e.target.files&&e.target.files[0];if(!f2)return;
      try{const txt=await f2.text();const key=f2.name.replace(/\.cube$/i,"").slice(0,32);
        const L=GRADE.parseCUBE(txt,f2.name);GRADE.LUTS[key]=L;GRADE.lutSave();
        snap();c.g=c.g||{};c.g.lut={name:key,amt:1};insp();req();
        toast("LUT اتضاف: "+key+" ("+L.n+"³)");
      }catch(err){toast("ملف LUT غير صالح: "+(err&&err.message||""))}};
   }}
 }
}
// ================= LIBRARY =================
const TABS=[["stock","خامات"],["tmpl","قوالب"],["vfx","مؤثرات بصرية"],["bg","خلفيات"],["text","نصوص"],["shape","عناصر 3D"],["trans","انتقالات"],["filt","فلاتر"],["fx","مؤثرات"],["sfx","أصوات"],["flags","أعلام"],["icons","أيقونات"],["tts","تعليق صوتي"],["cap","ترجمة"],["wb","سبورة"],["quran","قرآن"],["media","ميديا"]];
let tab="bg";
/* الشريط الجانبي متجمّع في مجموعات — مجموعة واحدة مفتوحة في المرة */
const TGROUPS=[["مونتاج",["media","bg","trans","an"]],["خامات",["stock"]],["نصوص",["text","cap","tts"]],["عناصر ومؤثرات",["shape","filt","lk","fx","afx","vfx","flags","icons"]],["قوالب",["tmpl"]],["صوت",["sfx","af"]],["أدوات",["quran","wb"]]];
try{window.LIBTABS=TABS;window.LIBGROUPS=TGROUPS;}catch(e){}
let tOpen=null;
function buildTabs(){
 const n=BGcount()+TXT.length+Object.keys(SHAPES).length*COLS.length+Object.keys(TRANS).length*1+Object.keys(FILT).length+Object.keys(OVER).length*3+Object.keys(SOUNDS).length;
 if(!tOpen){for(const [g,ks] of TGROUPS)if(ks.includes(tab)){tOpen=g;break}if(!tOpen)tOpen="مونتاج"}
 const lbl={};TABS.forEach(([k,l])=>lbl[k]=l);
 let h="";
 for(const [g,ks] of TGROUPS){
  const on=g===tOpen;
  /* مجموعة فيها تبويب واحد بتظهر كزرار واحد على طول — مش زرار جوه زرار */
  if(ks.length===1){h+=`<button class="tgrpSolo${ks[0]===tab?" on":""}" data-t="${ks[0]}">${lbl[ks[0]]||ks[0]}</button>`;continue}
  h+=`<button class="tgrp${on?" on":""}" data-g="${g}">${g}</button>`;
  h+=`<div class="tgb"${on?"":' style="display:none"'}>`+ks.map(k=>`<button data-t="${k}" class="${k===tab?"on":""}">${lbl[k]||k}</button>`).join("")+
     (g==="أدوات"?`<button class="tstudio" id="tStudio">استوديو الأدوات</button><button class="tstudio" id="auditBtn">تدقيق</button>`:"")+`</div>`;
 }
 h+=`<div style="width:100%;color:var(--mu);font-size:11px;padding:4px 2px">${n} عنصر جاهز</div>`;
 $("#tabs").innerHTML=h;
 $("#tabs").querySelectorAll(".tgrp").forEach(b=>b.onclick=()=>{tOpen=tOpen===b.dataset.g?null:b.dataset.g;buildTabs()});
 $("#tabs").querySelectorAll("button[data-t]").forEach(b=>b.onclick=()=>{const same=tab===b.dataset.t&&document.body.classList.contains("gp");tab=b.dataset.t;buildTabs();buildGrid();gPanel(!same)});
 const st=$("#tStudio");if(st)st.onclick=()=>{try{STU.open()}catch(e){}};
 const ab=$("#auditBtn");if(ab)ab.onclick=()=>{try{AUDIT.panel()}catch(e){}};
}
const BGcount=()=>Object.keys(BG).length*PAL.length;
const TXT=[];{const styles=[["عنوان كبير",{size:120,col:"#fff"}],["عنوان بوب",{size:110,anim:"pop",col:"#fff",stroke:"#000"}],["نيون",{size:100,col:"#fff",glow:"#6c8cff",anim:"blurIn"}],["كبسولة",{size:70,col:"#fff",pill:"#6c8cffcc",anim:"fadeUp"}],["كتابة",{size:70,anim:"type"}],["سفلي",{size:56,col:"#fff",pill:"#000a",anim:"slideR",y:.85}]];
 const cols=["#ffffff","#ffd166","#ff7ab6","#7dd3fc","#86efac"];styles.forEach(s=>cols.forEach(c=>TXT.push([s[0],{...s[1],col:s[1].pill||s[1].glow?s[1].col:c,glow:s[1].glow&&(c==="#ffffff"?s[1].glow:c)}])))}
/* رسم مصغّرات المكتبة: كان بيحصل كله في نفس اللحظة اللي بتتبني فيها الشبكة،
   وتبويب المؤثرات فيه مئات البلاطات فكان بيجمّد الواجهة ~٢ ثانية. دلوقتي
   الرسم بيتأجل لدفعات صغيرة بعد ما الشبكة تظهر، فالتبويب يفتح فورًا
   والمصغّرات تكمّل في الخلفية. */
let _thumbQ=null,_thumbTimer=0,_thumbTries=0,_thumbIdle=false;
/* رسم المصغّرات: الأولوية للي في الشاشة، والباقي بيتكمّل في وقت الفراغ.
   كده فتح تاب فيه أكتر من ألف بلاطة بيعرض المصغّرات اللي قدام المستخدم فورًا
   وباقي البلاطات بتترسم في الخلفية من غير ما توقف الواجهة. */
function _thumbGridBox(){try{const g=document.getElementById("grid");
 if(!g)return null;const r=g.getBoundingClientRect();
 if(!r.width&&!r.height)return null;return r}catch(e){return null}}
function _thumbKick(){if(!_thumbQ||!_thumbQ.length||_thumbTimer)return;_thumbTimer=setTimeout(_thumbFlush,0)}
function _thumbQueue(cv,fn){if(!_thumbQ)_thumbQ=[];_thumbQ.push([cv,fn]);_thumbKick()}
function _thumbDraw(list,budget){
 const t0=performance.now();let j=0;
 for(;j<list.length;j++){
  if(j&&performance.now()-t0>budget)break;
  /* بلاطة اتشالت من الشاشة (التاب اتغيّر أو الشبكة اتبنت تاني) مش محتاجة مصغّر.
     تاب الانتقالات بيعمل ٧٣١ بلاطة و٧٣١ مهمة رسم، وبعد إعادة البناء يفضل
     ٦٨٣ منهم بيتحسبوا على الفاضي وبيأخّروا التاب اللي المستخدم فاتحه. */
  if(list[j]&&list[j][0]&&list[j][0].isConnected===false)continue;
  try{list[j][1](list[j][0].getContext("2d"),96)}catch(e){}
 }
 return j;
}
function _thumbDrain(){
 _thumbIdle=false;
 if(!_thumbQ||!_thumbQ.length){_thumbQ=null;return}
 const n=_thumbDraw(_thumbQ,10);
 _thumbQ=_thumbQ.slice(n);
 if(_thumbQ.length)_thumbIdleNow();else _thumbQ=null;
}
function _thumbIdleNow(){
 if(_thumbIdle)return;_thumbIdle=true;
 setTimeout(_thumbDrain,16)
}
function _thumbFlush(){_thumbTimer=0;if(!_thumbQ||!_thumbQ.length){_thumbQ=null;return}
 /* مصغّر واحد ممكن ياخد 84 مللي — بنأجّل الدفعة كلها لو المستخدم لسه بيدوس */
 if(window.__GM_URG&&window.__GM_URG()){_thumbTimer=setTimeout(_thumbFlush,150);return}
 const t0=performance.now();
 while(_thumbQ.length&&performance.now()-t0<12){const it=_thumbQ.shift();if(it&&it[0]&&it[0].isConnected===false)continue;try{it[1](it[0].getContext("2d"),96)}catch(e){}}
 if(_thumbQ.length)_thumbTimer=setTimeout(_thumbFlush,0);else _thumbQ=null}
try{if(!window.__thumbHooked){window.__thumbHooked=1;
 document.addEventListener("scroll",function(){_thumbKick()},true);
 window.addEventListener("resize",function(){_thumbKick()})}}catch(e){}
function thumb(drawFn){const k=document.createElement("canvas");k.width=k.height=96;
 /* بنحتفظ بدالة الرسم على الكانفس: lib-ram بيفكّ مصغّرات اللي بره الشاشة
    (عرض/طول = ١ بيحرّر الـbacking store) ويرسمها تاني بـ_gmPaint لما ترجع. */
 try{k._gmPaint=function(){try{drawFn(k.getContext("2d"),96)}catch(e){}}}catch(e){}
 if(_thumbQ){_thumbQueue(k,drawFn);return k}
 try{drawFn(k.getContext("2d"),96)}catch(e){}return k}
/* بلاطة «مؤجّلة»: الكانفس بيتعمل على طول بس الرسم بيستنى لحد ما البلاطة تدخل
   الشبكة فعلًا (شوف window.__drawLazyTile). تاب الانتقالات بيعمل ٧٣١ بلاطة
   و٧٣١ رسمة، واللي بيتعرض منهم ٤٨ بس في أول فتح. */
function thumbLazy(drawFn){const k=document.createElement("canvas");k.width=k.height=96;
 k.dataset.lazy="1";k.__d=drawFn;return k}
try{window.__drawLazyTile=function(el){try{
 const c=el&&el.querySelector?el.querySelector('canvas[data-lazy]'):null;
 if(!c)return;delete c.dataset.lazy;c.__d(c.getContext("2d"),96);
 /* بعد أول رسمة، بنسيب دالة الرسم على الكانفس عشان lib-ram يقدر يفكّه
    ويرجّعه من غير ما يضيع المصغّر. */
 try{c._gmPaint=function(){try{c.__d(c.getContext("2d"),96)}catch(e){}}}catch(e){}
}catch(e){}}}catch(e){}
const LIBFAV=new Set((function(){try{return JSON.parse(localStorage.getItem("goby.libfav")||"[]")}catch(e){return []}})());
let FAVON=false;
const ITB={bg:"V",media:"V",text:"T",shape:"S",sfx:"A",trans:"TR",filt:"FX",fx:"FX",wb:"WB",mg:"MG",quran:"Q"};
/* بلاطة بتتسحب بنفس مسار بلاطات المكتبة (__TILEDRAG) — للتابات اللي بتبني شبكتها
   بنفسها (بريسيتات الحركة، المؤثرات البصرية) عشان السلوك يبقى واحد: سحب للإفلات
   على كليب، والكليك زي ما هو. */
window.gmTileDrag=function(el,label,fn,tabId){
 if(!el)return el;
 el.draggable=true;
 el.ondragstart=function(e){
  window.__TILEDRAG={fn:fn,label:label,tab:tabId||"",tr:null};
  try{e.dataTransfer.effectAllowed="copy";e.dataTransfer.setData("text/plain","goby-tile")}catch(_){}
  try{dropOverlay(true,"اسيب الحركة على الكليب")}catch(_){}
 };
 el.ondragend=function(){window.__TILEDRAG=null;try{dropOverlay(false)}catch(_){}};
 return el;
};
function item(label,th,fn){const d=document.createElement("div");d.className="it";if(th instanceof HTMLElement)d.appendChild(th);else{const p=document.createElement("div");p.className="ph";p.textContent=th;d.appendChild(p)}const s=document.createElement("span");s.textContent=label;d.appendChild(s);
 const key=tab+"|"+label;d.dataset.key=key;if(LIBFAV.has(key))d.dataset.fav="1";
 const bd=document.createElement("i");bd.className="itb";bd.textContent=ITB[tab]||"•";d.appendChild(bd);
 const st=document.createElement("b");st.className="itf"+(LIBFAV.has(key)?" on":"");st.textContent="★";st.title="إضافة للمفضلة";st.onclick=function(e){e.stopPropagation();
  if(LIBFAV.has(key)){LIBFAV.delete(key);st.classList.remove("on");d.dataset.fav="0"}else{LIBFAV.add(key);st.classList.add("on");d.dataset.fav="1"}
  try{localStorage.setItem("goby.libfav",JSON.stringify(Array.from(LIBFAV)))}catch(_){}
  if(window.refreshLib)window.refreshLib();toast(LIBFAV.has(key)?"اتضاف للمفضلة":"اتشال من المفضلة")};
 d.appendChild(st);
 d.onclick=fn;
 /* كل بلاطة في المكتبة بقت تتسحب: بنخزّن نفس اللي الكليك بيعمله ونشغّله وقت الإفلات */
 d.draggable=true;
 d.ondragstart=function(e){window.__TILEDRAG={fn:fn,label:label,tab:tab,tr:d.dataset.tr||null};try{e.dataTransfer.effectAllowed="copy";e.dataTransfer.setData("text/plain","goby-tile")}catch(_){}try{if(!d.dataset.tr)dropOverlay(true,"اسيب العنصر على الكليب")}catch(_){}};
 d.ondragend=function(){window.__TILEDRAG=null;try{dropOverlay(false)}catch(_){}};
 return d}

/* ===== كل بلاطة في المكتبة تتسحب — حتى اللي موديول تاني بيبني شبكتها بنفسه =====
   تاب النصوص (وبعض التابات) بتعمل بلاطاتها بإيدها من غير draggable ولا ondragstart،
   فالسحب منها مكانش بيبدأ أصلًا. القاعدة هنا: السحب = الكليك — بنسجّل البلاطة وقت
   السحب، ووقت الإفلات التايم لاين بيحط التحديد على الكليب اللي تحت المؤشر وبعدين
   بينادي onclick بتاع البلاطة، فالنتيجة نفس نتيجة الدوس عليها بالظبط. */
(function(){
 if(window.__GMTILEDRAG)return; window.__GMTILEDRAG=1;
 function gridEl(){return document.getElementById("grid")}
 function tileOf(t){try{const g=gridEl();if(!g||!t||!t.closest)return null;const d=t.closest(".it");return d&&g.contains(d)?d:null}catch(e){return null}}
 function tileLabel(d){try{const s=d.querySelector("span")||d.querySelector("label");const t=String((s&&s.textContent)||d.textContent||"").replace(/\s+/g," ").trim();return t.slice(0,40)}catch(e){return ""}}
 /* draggable لازم يكون موجود قبل ما تبدأ حركة السحب، فبنحطه وقت الدوس */
 function arm(e){const d=tileOf(e.target);if(d&&!d.draggable)d.draggable=true}
 document.addEventListener("pointerdown",arm,true);
 document.addEventListener("mousedown",arm,true);
 /* bubble مش capture: بلاطة ليها ondragstart بتسجّل نفسها الأول، وإحنا بنكمّل بس */
 document.addEventListener("dragstart",function(e){
  if(window.__TILEDRAG)return;
  const d=tileOf(e.target); if(!d)return;
  const lb=tileLabel(d);
  window.__TILEDRAG={el:d,label:lb,tab:(typeof tab!=="undefined"?tab:""),tr:null,fn:function(){try{d.click()}catch(_){}}};
  try{e.dataTransfer.effectAllowed="copy";e.dataTransfer.setData("text/plain","goby-tile")}catch(_){}
  try{dropOverlay(true,"اسيب «"+lb+"» على التايم لاين")}catch(_){}
 },false);
 document.addEventListener("dragend",function(){
  if(window.__TILEDRAG&&window.__TILEDRAG.el){window.__TILEDRAG=null;try{dropOverlay(false)}catch(_){}}
 },false);
})();

// ===== hub المؤثرات: مجموعات =====
const MBLP=[["بدون",0],["خفيف",.25],["متوسط",.55],["قوي",1]];
const ANIMP=[
 ["تحرك يمين","⟷",c=>({x:[[0,.2,kfEase],[c.dur,.8,kfEase]]})],
 ["تحرك فوق","↑",c=>({y:[[0,.72,kfEase],[c.dur,.28,kfEase]]})],
 ["زوم إن","＋",c=>({sc:[[0,1,kfEase],[c.dur,1.45,kfEase]]})],
 ["زوم أوت","－",c=>({sc:[[0,1.45,kfEase],[c.dur,1,kfEase]]})],
 ["لفة كاملة","↻",c=>({rot:[[0,0,kfEase],[c.dur,360,kfEase]]})],
 ["بندول","〜",c=>({rot:[[0,-9,kfEase],[c.dur/2,9,kfEase],[c.dur,-9,kfEase]]})],
 ["ظهور متدرج","◍",c=>({op:[[0,0,kfEase],[Math.min(c.dur*.35,1.2),1,kfEase]]})],
 ["ميل 3D","◫",c=>({ry:[[0,-28,kfEase],[c.dur/2,28,kfEase],[c.dur,-28,kfEase]]})],
 ["نبض","◎",c=>({sc:[[0,1,kfEase],[c.dur/2,1.16,kfEase],[c.dur,1,kfEase]]})],
 ["طفو","⇅",c=>({y:[[0,.55,kfEase],[c.dur/2,.45,kfEase],[c.dur,.55,kfEase]]})],
 ["اهتزاز سريع","≋",c=>{const k={x:[[0,.5,kfEase]]},n=6;for(let i=1;i<=n;i++)k.x.push([c.dur*i/n,.5+(i%2?.03:-.03),kfEase]);return k}],
 ["اختفاء متدرج","◌",c=>({op:[[0,1,kfEase],[c.dur,0,kfEase]]})],
 ["بوب أب","✦",c=>({sc:[[0,.05,kfEase],[Math.min(.35,c.dur*.4),1.14,kfEase],[Math.min(.55,c.dur*.6),1,kfEase]],op:[[0,0,kfEase],[Math.min(.2,c.dur*.3),1,kfEase]]})],
 ["نبض متكرر","◉",c=>{const k={sc:[[0,1,kfEase]]},n=Math.max(2,Math.round(c.dur/.8));for(let i=1;i<=n*2;i++)k.sc.push([c.dur*i/(n*2),i%2?1.12:1,kfEase]);return k}],
 ["كشف","▤",c=>({op:[[0,0,kfEase],[Math.min(.5,c.dur*.5),1,kfEase]],x:[[0,.3,kfEase],[Math.min(.5,c.dur*.5),.5,kfEase]],sc:[[0,.82,kfEase],[Math.min(.5,c.dur*.5),1,kfEase]]})],
 ["انجراف هادي","≈",c=>({x:[[0,.47,kfEase],[c.dur,.53,kfEase]],y:[[0,.52,kfEase],[c.dur,.48,kfEase]],rot:[[0,-1.5,kfEase],[c.dur,1.5,kfEase]]})],
 ["تكبير تدريجي","⤢",c=>({sc:[[0,.4,kfEase],[Math.min(.6,c.dur*.6),1,kfEase]],op:[[0,0,kfEase],[Math.min(.3,c.dur*.4),1,kfEase]]})],
 ["دوران Y (قلب)","⟲",c=>({ry:[[0,-90,kfEase],[Math.min(.6,c.dur*.6),0,kfEase]],op:[[0,0,kfEase],[Math.min(.2,c.dur*.3),1,kfEase]]})]
];
function fxGroup(g,t,n){const d=document.createElement("div");d.style.cssText="grid-column:1/-1;display:flex;align-items:center;gap:8px;margin:10px 2px 2px;color:#cfd6ff;font-size:12px;font-weight:700";
 d.innerHTML=`<span>${t}</span><span style="flex:1;height:1px;background:#ffffff22"></span><span style="color:var(--mu);font-weight:400">${n}</span>`;g.appendChild(d);return d}
function fxHub(add,g){
 const need=()=>{const c=sel();if(!c||c.type==="audio"||c.type==="fx"||c.type==="bg"||c.type==="cap"){toast("اختار عنصر الأول (نص/شكل/ميديا)");return null}return c};
 fxGroup(g,"تلوين لوني (Color Grading)",Object.keys(FILT).filter(k=>!["none","blurS","blurL","dream"].includes(k)).length+" فلتر");
 for(const k in FILT){if(["none","blurS","blurL","dream"].includes(k))continue;
  add(FILT[k][0],thumb((x,s)=>{const gr=x.createLinearGradient(0,0,s,s);gr.addColorStop(0,"#ff7a59");gr.addColorStop(.5,"#6c8cff");gr.addColorStop(1,"#34d399");x.filter=FILT[k][1];x.fillStyle=gr;x.fillRect(0,0,s,s);x.filter="none";x.fillStyle="#ffffffcc";x.beginPath();x.arc(s*.3,s*.62,s*.16,0,7);x.fill()}),()=>{const c=need();if(!c)return;snap();c.filt=k;insp();req();
 /* التلوين بيتحفظ على الكليب مهما كان مكان المؤشر، لكن المعاينة بترسم اللي تحت
    المؤشر بس. لو المؤشر برّه الكليب مفيش حاجة بتتغير في المعاينة، فالتوست بيقول
    كده بدل ما يبان إن الضغطة ضاعت. */
 const st0=c.start||0,en0=st0+(c.dur||0);
 const inside=S.t>=st0-1e-6&&S.t<=en0+1e-6;
 toast("تلوين: "+FILT[k][0]+(inside?"":" — اتطبق على الكليب، بس المؤشر برّه الكليب"))})}
 fxGroup(g,"بلور","3 خيارات");
 for(const k of ["blurS","blurL","dream"])add(FILT[k][0],thumb((x,s)=>{const gr=x.createLinearGradient(0,0,s,s);gr.addColorStop(0,"#7dd3fc");gr.addColorStop(1,"#6c8cff");x.fillStyle=gr;x.fillRect(0,0,s,s);x.fillStyle="#ffffffaa";x.beginPath();x.arc(s*.35,s*.5,s*.2,0,7);x.fill();x.fillRect(s*.55,s*.3,s*.25,s*.4);x.filter=FILT[k][1];x.fillStyle=gr;x.fillRect(0,0,s,s)}),()=>{const c=need();if(!c)return;snap();c.filt=k;insp();req();toast("بلور: "+FILT[k][0])});
 fxGroup(g,"موشن بلور (اتجاه الحركة)",(MBLP.length-1)+" شدة");
 for(const [n,v] of MBLP)add("موشن "+n,v?(v>=1?"≋≋":"≈"):"—",()=>{const c=need();if(!c)return;snap();c.p.mb=v;insp();req();toast(v?"موشن بلور "+n:"اتشال الموشن بلور")});
 fxGroup(g,"أنيميشن (حركة كي فريم)",ANIMP.length+" حركة");
 for(const [n,ic,fn] of ANIMP)add(n,ic,()=>{const c=need();if(!c)return;snap();c.kf=fn(c);if(!c.kf||!Object.keys(c.kf).length)delete c.kf;buildTL();insp();req();toast("حركة: "+n)});
 fxGroup(g,"دخلات وخروجات",(Object.keys(TRANS).length-1)+" دخول");
 for(const k in TRANS){if(k==="none")continue;
  add(TRANS[k].n,TRANS[k].gl!==undefined?"◆":thumb((x,sz)=>{x.fillStyle="#181a26";x.fillRect(0,0,sz,sz);x.save();let o={};try{o=TRANS[k].f(.5,sz,sz,1)||{}}catch(e){}x.globalAlpha=o.a??1;x.translate(o.tx||0,o.ty||0);const gq=x.createLinearGradient(0,0,sz,sz);gq.addColorStop(0,"#ff7ab6");gq.addColorStop(1,"#7dd3fc");x.fillStyle=gq;x.fillRect(sz*.12,sz*.2,sz*.76,sz*.6);x.restore()}),()=>{const c=need();if(!c)return;snap();c.trIn=k;insp();req();toast("دخول: "+TRANS[k].n+" (الخروج من اللوحة)")})}
 fxGroup(g,"مؤثرات طبقات",Object.keys(OVER).length+" مؤثر");
 for(const k in OVER)for(let i=0;i<(k==="shake"?1:3);i++)add(OVER[k][0]+(i?" "+(i+1):""),thumb((x,sz)=>{const gr=x.createLinearGradient(0,0,sz,sz);gr.addColorStop(0,"#3a4fc9");gr.addColorStop(1,"#c43a73");x.fillStyle=gr;x.fillRect(0,0,sz,sz);x.fillStyle="#ffffffaa";x.beginPath();x.arc(sz*.35,sz*.55,18,0,7);x.fill();x.fillRect(sz*.5,sz*.4,34,34);try{OVER[k][1](x,sz,sz,1.3,PAL[i%PAL.length],.5)}catch(e){}x.globalCompositeOperation="source-over";x.globalAlpha=1}),()=>addClip({type:"fx",track:"fx",kind:k,pal:i,dur:k==="flash"?.4:Math.max(S.defDur||5,S.dur-S.t),p:{amt:1+i}}));
 if(window.STFX&&window.addLibFxClip){
  const libs=STFX.LIST.filter(([k])=>k!=="none");
  fxGroup(g,"مكتبة المؤثرات المشتركة (كليب مؤثر على التايم لاين)",libs.length+" نوع");
  for(const [k,n] of libs)add(n,thumb((x,sz)=>{
    const gr=x.createLinearGradient(0,0,sz,sz);gr.addColorStop(0,"#22305a");gr.addColorStop(1,"#5b2b52");x.fillStyle=gr;x.fillRect(0,0,sz,sz);
    x.fillStyle="#ffffffcc";x.beginPath();x.arc(sz*.5,sz*.5,sz*.22,0,7);x.fill();
    try{const tmp=document.createElement("canvas");tmp.width=sz;tmp.height=sz;const tg=tmp.getContext("2d");tg.drawImage(x.canvas,0,0,sz,sz,0,0,sz,sz);
      const out=document.createElement("canvas");out.width=sz;out.height=sz;const og=out.getContext("2d");
      STFX.apply(og,STFX.norm(Object.assign({type:k},STFX.DEFAULTS[k]||{})),tmp,sz,sz,1,false);
      x.clearRect(0,0,sz,sz);x.drawImage(out,0,0)}catch(e){}
  }),(drop)=>{const fx=[STFX.norm(Object.assign({type:k},STFX.DEFAULTS[k]||{}))];
    const c=addLibFxClip(fx,S.t,Math.max(1,(S.dur||6)-S.t),drop?.track);
    try{toast(c?"مؤثر «"+n+"» اتضاف على التايم لاين":"مفيش مسار متاح")}catch(e){}})
 }
 const note=document.createElement("div");note.style.cssText="grid-column:1/-1;margin:10px 2px;padding:8px 10px;border-radius:10px;background:#ffffff0d;color:var(--mu);font-size:11px;line-height:1.7";
 note.textContent="الأقنعة (Masks) لسه مش موجودة — جاية في ستيدج جاي. المتاح حاليًا: قص الإطار وكرومات كي من لوحة العنصر.";
 g.appendChild(note)}

async function addPlate(p){try{const im=new Image();im.src=p.file;await im.decode();
 const dur=Math.max(S.defDur||5,S.dur-S.t);
 const c=addClip({type:"media",track:"media",el:im,src:p.file,name:p.ar,dur,p:{fit:"cover",kb:true,vol:0}});
 if(c){c.plate=p.id;c.licence=p.licence;c.plateSource=p.source}
 try{toast("البيئة «"+p.ar+"» اتحطت على التايم لاين")}catch(e){}
 return c}catch(e){try{toast("مقدرتش أحمّل البلاطة")}catch(_){}return null}}
async function addSfx(s,at,level){try{const ab=await (await fetch(s.file)).arrayBuffer();const buf=normBuf(await ac().decodeAudioData(ab),0.9);
 const c=addClip({type:"audio",track:"audio",buf,name:s.ar,start:(at==null?S.t:Math.max(0,at)),dur:buf.duration,p:{vol:(level==null?0.55:Math.max(0,Math.min(1,level)))}});
 if(c){c.src=s.file;c.sfx=s.id;c.licence=s.licence;c.author=s.author}
 try{toast("المؤثر «"+s.ar+"» اتحط على التايم لاين — تسجيل حقيقي "+(s.licence||"")+" · "+(s.author||""))}catch(e){}
 return c}catch(e){try{toast("مقدرتش أحمّل المؤثر")}catch(_){}return null}}
/* ===== قوالب: تدرجات + قوالب نص + لوحة ألوان سريعة ===== */
function tmplGrid(add){
 const PALETTES=(typeof PAL!=="undefined")?PAL:[["#7c5cff","#4f8cff","#14172b"]];
 const CHIPS=[["أزرق","#4f8cff"],["برتقالي","#ff9f45"],["أخضر","#3ddc97"],["بنفسجي","#a78bfa"],["أحمر","#ff5e62"],["أصفر","#ffd166"],["فيروزي","#22d3ee"],["أبيض","#ffffff"]];
 const dur=Math.max(S.defDur||5,5);
 const g=document.getElementById("grid");
 const head=t=>{const d=document.createElement("div");d.className="it";d.style.gridColumn="1/-1";d.style.pointerEvents="none";
  d.innerHTML='<div style="padding:6px 4px;color:var(--mu);font:700 11px/1 inherit">'+t+'</div>';g.appendChild(d)};
 const swatch=(stops)=>{const k=document.createElement("canvas");k.width=k.height=96;const x=k.getContext("2d");
  const gr=x.createLinearGradient(0,0,96,96);stops.forEach((c,i)=>gr.addColorStop(i/(stops.length-1),c));
  x.fillStyle=gr;x.fillRect(0,0,96,96);x.strokeStyle="#ffffff33";x.lineWidth=2;x.strokeRect(1,1,94,94);return k};
 head("تدرجات · P = ناعم");
 PALETTES.slice(0,8).forEach((pp,i)=>add("P"+(i+1),swatch([pp[0],pp[1],pp[2]]),()=>addClip({type:"bg",track:"bg",kind:"grad",pal:i%PALETTES.length,dur,p:{}})));
 head("تدرجات · M = معدني");
 PALETTES.slice(0,8).forEach((pp,i)=>add("M"+(i+1),swatch([pp[2],pp[0],"#ffffff",pp[1]]),()=>addClip({type:"bg",track:"bg",kind:"gradm",pal:i%PALETTES.length,dur,p:{}})));
 head("قوالب نص");
 const TS=(typeof TXT!=="undefined")?TXT:[];
 const seen={},picks=[];
 for(const tt of TS){if(seen[tt[0]])continue;seen[tt[0]]=1;picks.push(tt);if(picks.length>=6)break}
 picks.forEach((tt,i)=>add("T"+(i+1)+" · "+tt[0],thumb((x,s)=>{x.fillStyle="#1a1d29";x.fillRect(0,0,s,s);
  x.fillStyle=tt[1].col||"#fff";x.font="800 20px Cairo,sans-serif";x.textAlign="center";x.textBaseline="middle";x.fillText("نص",s/2,s/2)}),
  ()=>addClip({type:"text",track:"text",text:"نص جديد",dur,p:Object.assign({},tt[1])})));
 head("لوحة ألوان سريعة (بتلوّن العنصر المحدد)");
 CHIPS.forEach((ch)=>add(ch[0],thumb((x,s)=>{x.fillStyle=ch[1];x.fillRect(0,0,s,s);x.fillStyle="#0008";x.font="700 16px Cairo,sans-serif";x.textAlign="center";x.textBaseline="middle";x.fillText(ch[0],s/2,s/2)}),
  ()=>{const cc=(typeof sel==="function")?sel():null;
   if(!cc){toast("اختار عنصر الأول عشان اللون يتطبّق عليه");return}
   try{snap()}catch(e){}
   if(cc.type==="text"||cc.type==="shape")cc.p.col=ch[1]; else cc.p.tint=ch[1];
   buildTL();insp();req();toast("اللون اتطبّق: "+ch[0])}));
}
/* ===== مؤثرات VFX: تصنيفات + بلاطات بزر «طبّق» ===== */
var VFXCAT="all";
var VFX_F=[[ 'warm','دافئ','sepia(.35) saturate(1.35)'],['cool','بارد','hue-rotate(190deg) saturate(1.2)'],
 ['bw','أبيض وأسود','grayscale(1)'],['sepia','سيبيا','sepia(.85)'],['vivid','حيوي','saturate(1.9) contrast(1.1)'],
 ['fade','باهت','opacity(.65) saturate(.8)'],['cine','سينمائي','contrast(1.25) saturate(.9) sepia(.15)'],
 ['dark','غامق','brightness(.62)'],['bright','ساطع','brightness(1.4)'],['blurS','ضبابي خفيف','blur(1.5px)'],
 ['blurL','ضبابي قوي','blur(4px)'],['invert','سالب','invert(1)'],['neon','نيون','saturate(2.6) hue-rotate(285deg) contrast(1.2)'],
 ['gold','ذهبي','sepia(.5) saturate(2.2) hue-rotate(-12deg) brightness(1.1)'],['teal','تيل','hue-rotate(150deg) saturate(1.5)'],
 ['rose','وردي','hue-rotate(-30deg) saturate(1.5)'],['dream','حالم','blur(1px) brightness(1.15) saturate(1.3)'],
 ['noir','نوار','grayscale(1) contrast(1.32) brightness(1.12)'],['pastel','باستيل','saturate(.55) brightness(1.2)'],
 ['punch','قوي','contrast(1.5) saturate(1.6)'],['hueA','ألوان 1','hue-rotate(60deg)'],['hueB','ألوان 2','hue-rotate(140deg)'],['hueC','ألوان 3','hue-rotate(250deg)']];
var VFX_GLOW=[['neon','نيون','f'],['gold','ذهبي','f'],['dream','حالم','f'],['cine','سينمائي','f'],['bright','ساطع','f'],['vivid','حيوي','f'],['rose','وردي','f'],['teal','تيل','f'],
 ['lightLeak','تسريب ضوء','t'],['warmGlow','وهج دافئ','t'],['flash','فلاش','t'],['filmBurn','حرق فيلم','t'],['lumaWipe','مسح ضوئي','t'],['radialWipe','مسح دائري','t'],['dipW','تلاشي للأبيض','t'],['gl:burn','GL burn','t'],['gl:fadecolor','GL fadecolor','t'],['gl:undulatingBurnOut','GL undulating','t']];
var VFX_MOTION=[['slideL','انزلاق يسار'],['slideR','انزلاق يمين'],['slideU','انزلاق فوق'],['slideD','انزلاق تحت'],['zoomIn','تكبير'],['zoomOut','تصغير'],
 ['pop','بوب'],['bounce','ارتداد'],['flip','قلب 3D'],['spin','دوران'],['wipeR','مسح يمين'],['wipeL','مسح يسار'],['glideL','انزلاق ضبابي يسار'],
 ['glideR','انزلاق ضبابي يمين'],['glideU','صعود ضبابي'],['tiltIn','ميل دخول'],['spiralIn','حلزون'],['unfoldV','فرد رأسي'],['dropBounce','سقوط مرتد'],
 ['zoomSpin','تكبير لولبي'],['slideBounce','انزلاق مرتد'],['gl:SimpleZoom','GL SimpleZoom'],['gl:CrossZoom','GL CrossZoom'],['gl:rotate_scale_fade','GL rotate+scale'],['gl:windowslice','GL windowslice'],['gl:pinwheel','GL pinwheel']];
var VFX_TRANS=[['fade','تلاشي'],['flip','قلب 3D'],['glitch','جليتش'],['iris','فتحة دائرية'],['mosaic','فسيفساء'],['bars','أشرطة'],['barn','باب مزدوج'],
 ['blindsH','ستائر أفقية'],['blindsV','ستائر رأسية'],['wipeR','مسح يمين'],['wipeD','مسح تحت'],['softCut','قطع ناعم'],['dipB','تلاشي للأسود'],
 ['dipW','تلاشي للأبيض'],['flash','فلاش'],['warmGlow','وهج دافئ'],['rgbSplit','انفصال ألوان'],['filmBurn','حرق فيلم'],['lightLeak','تسريب ضوء'],
 ['radialWipe','مسح دائري'],['lumaWipe','مسح ضوئي'],['motionBlur','بلور حركة'],['gl:CircleCrop','GL CircleCrop'],['gl:Directional','GL Directional'],
 ['gl:Dreamy','GL Dreamy'],['gl:GlitchDisplace','GL GlitchDisplace'],['gl:GlitchMemories','GL GlitchMemories'],['gl:GridFlip','GL GridFlip'],
 ['gl:InvertedPageCurl','GL PageCurl'],['gl:Mosaic','GL Mosaic'],['gl:PolkaDotsCurtain','GL PolkaDots'],['gl:StereoViewer','GL StereoViewer'],
 ['gl:Swirl','GL Swirl'],['gl:WaterDrop','GL WaterDrop'],['gl:kaleidoscope','GL kaleidoscope'],['gl:perlin','GL perlin'],['gl:pixelize','GL pixelize'],
 ['gl:ripple','GL ripple'],['gl:hexagonalize','GL hexagonalize'],['gl:crosshatch','GL crosshatch'],['gl:crosswarp','GL crosswarp'],['gl:cube','GL cube'],
 ['gl:doorway','GL doorway'],['gl:flyeye','GL flyeye'],['gl:heart','GL heart'],['gl:morph','GL morph'],['gl:squareswire','GL squareswire'],
 ['gl:squeeze','GL squeeze'],['gl:swap','GL swap'],['gl:wind','GL wind'],['gl:windowblinds','GL windowblinds'],['gl:angular','GL angular']];
function vfxApply(kind,key){
  var c=(typeof sel==="function")?sel():null;
  if(!c){toast("اختار عنصر على التايم لاين الأول");return}
  try{snap()}catch(e){}
  if(kind==="f"){c.filt=key;toast("الفلتر اتطبّق")}
  else{c.trD=c.trD||.6;c.trIn=key;toast("الانتقال اتطبّق")}
  buildTL();insp();req();
  try{histCommit()}catch(e){}
}
function vfxThumb(cv,css){
  var x=cv.getContext("2d");
  var gr=x.createLinearGradient(0,0,cv.width,cv.height);
  gr.addColorStop(0,"#ff9f45");gr.addColorStop(.5,"#ff5e62");gr.addColorStop(1,"#7c5cff");
  x.fillStyle=gr;x.fillRect(0,0,cv.width,cv.height);
  x.fillStyle="#ffffff33";x.fillRect(0,cv.height/2-1,cv.width,2);
  x.fillStyle="#00000033";x.fillRect(cv.width/2-1,0,2,cv.height);
}
function vfxGrid(add){
  var g=document.getElementById("grid");
  var CATS=[["all","كل المؤثرات"],["glow","إضاءة وتوهج"],["filt","فلاتر"],["trans","انتقالات"],["motion","حركة"]];
  var bar=document.createElement("div");
  bar.className="it";bar.style.gridColumn="1/-1";bar.style.pointerEvents="auto";
  bar.style.position="sticky";bar.style.top="0";bar.style.zIndex="6";bar.style.background="var(--panel,#16181d)";bar.style.borderRadius="10px";
  bar.innerHTML='<div style="display:flex;flex-wrap:wrap;gap:6px;padding:2px 2px 4px">'+
    CATS.map(function(cc){return '<button class="vfxCat'+(VFXCAT===cc[0]?" on":"")+'" data-c="'+cc[0]+'" style="padding:4px 10px;border-radius:999px;font-size:11.5px">'+cc[1]+'</button>'}).join("")+
    '</div>';
  g.appendChild(bar);
  bar.querySelectorAll(".vfxCat").forEach(function(b){b.onclick=function(){VFXCAT=b.dataset.c;buildGrid()}});

  var items=[];
  function pushF(arr){arr.forEach(function(r){items.push({k:"f",key:r[0],n:r[1],css:r[2]||""})})}
  function pushT(arr){arr.forEach(function(r){items.push({k:"t",key:r[0],n:r[1]})})}
  if(VFXCAT==="all"){pushF(VFX_F);pushT(VFX_GLOW.filter(function(r){return r[2]==="t"}).map(function(r){return [r[0],r[1]]}));pushT(VFX_MOTION);pushT(VFX_TRANS.slice(0,26))}
  else if(VFXCAT==="glow"){pushF(VFX_GLOW.filter(function(r){return r[2]==="f"}).map(function(r){return [r[0],r[1],(VFX_F.filter(function(q){return q[0]===r[0]})[0]||[])[2]]}));pushT(VFX_GLOW.filter(function(r){return r[2]==="t"}).map(function(r){return [r[0],r[1]]}))}
  else if(VFXCAT==="filt"){pushF(VFX_F)}
  else if(VFXCAT==="trans"){pushT(VFX_TRANS)}
  else if(VFXCAT==="motion"){pushT(VFX_MOTION)}

  items.forEach(function(it){
    var d=document.createElement("div");
    d.className="it vfxTile";d.style.padding="5px 6px";d.style.display="flex";d.style.flexDirection="row";d.style.alignItems="center";d.style.gap="6px";d.style.minWidth="0";
    var cv=document.createElement("canvas");cv.width=96;cv.height=64;
    cv.style.width="42px";cv.style.height="28px";cv.style.borderRadius="8px";cv.style.display="block";cv.style.flex="0 0 auto";
    if(it.k==="f"&&it.css)cv.style.filter=it.css;
    vfxThumb(cv);
    d.appendChild(cv);
    var nm=document.createElement("div");nm.textContent=it.n;
    nm.style.cssText="font-size:11px;line-height:1.15;color:#dfe3ea;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;flex:1 1 auto;min-width:0";
    d.appendChild(nm);
    var b=document.createElement("button");b.textContent="طبّق";
    b.style.cssText="flex:0 0 auto;padding:3px 8px;border-radius:8px;background:linear-gradient(135deg,#7c5cff,#4f8cff);border:0;color:#fff;font-weight:800;font-size:10.5px;line-height:1.3";
    /* البلاطة كلها تتضغط زي باقي التابات — والزرار جواه بيفضل شغال من غير تنفيذ مزدوج */
    d.onclick=function(){vfxApply(it.k,it.key)};
    d.style.cursor="pointer";
    try{window.gmTileDrag(d,it.n,function(){vfxApply(it.k,it.key)},"vfx")}catch(_){}
    b.onclick=function(e){e.stopPropagation();vfxApply(it.k,it.key)};
    d.appendChild(b);
    g.appendChild(d);
  });
  if(!items.length){var e=document.createElement("div");e.className="it";e.style.gridColumn="1/-1";
    e.innerHTML='<div style="padding:10px;color:var(--mu);font-size:12px">مفيش مؤثرات في التصنيف ده</div>';g.appendChild(e)}
}
/* ===== خامات: مكتبة الستوك. stock.js والكتالوج بيتحمّلوا أول مرة التبويب يفتح =====
   مفيش أي سكربت أو صورة بتتحمّل في بداية التشغيل، فالمكتبة مش بتزوّد وقت الفتح. */
let _stkP=null;
function stockPanel(add,g){
 if(!_stkP)_stkP=new Promise(function(res,rej){
  const sc=document.createElement("script");sc.src="stock.js";
  sc.onload=function(){res(true)};sc.onerror=function(){rej(new Error("stock.js"))};
  document.head.appendChild(sc)});
 const wait=document.createElement("div");wait.className="it";wait.style.gridColumn="1/-1";
 wait.innerHTML='<div style="padding:14px;color:var(--mu);font-size:12px">بيحمّل مكتبة الخامات…</div>';
 g.appendChild(wait);
 _stkP.then(function(){
  try{wait.remove();window.STOCK.render(g,add)}
  catch(e){wait.remove();toast("مكتبة الخامات: "+(e&&e.message||e))}
 }).catch(function(){
  wait.innerHTML='<div style="padding:14px;color:#ff9a9a;font-size:12px">مقدرتش أحمّل stock.js — الملف مش موجود جانب index.html</div>';
 });
}
/* ===== gmLibThumb — مصغّرات حقيقية لبلاطات المكتبة، من ملف العنصر، وبتحميل كسول =====
   القاعدة: البلاطة بتعرض item.thumb لو موجود. أي عنصر مالوش thumb بيتعرض أول فريم
   من ملفه نفسه (فيديو أو صورة). مفيش مربع لون بدل الصورة.
   التحميل كسول: صورة المصغّر مبتتحمّلش غير لما البلاطة تقرب من الشاشة
   (loading=lazy + IntersectionObserver لأول فريم الفيديو)، فتاب فيه مئات البلاطات
   بيفتح من غير ما يحمّل مئات الصور.
   كل المسارات نسبية لـ index.html — يعني file:// محلي، مفيش أي طلب شبكة. */
(function(){
 if(window.GMLIBTH)return;
 var st=document.createElement('style');st.id='gmLibThumbCss';
 st.textContent=[
  '#grid .it>img.libth{display:block;width:100%;height:auto;aspect-ratio:1;object-fit:cover;border-radius:6px;background:#141c2b}',
  '#grid .it>img.libth.contain{object-fit:contain}',
  '#grid .it>canvas.libthv{display:block;width:100%;height:auto;aspect-ratio:1;border-radius:6px;background:#141c2b}',
  '#grid.fxbig .it>img.libth{aspect-ratio:4/5;min-height:120px}',
  '#grid.fxbig .it>canvas.libthv{aspect-ratio:4/5;min-height:120px}'
 ].join('\n');
 try{document.head.appendChild(st)}catch(e){}

 var frameP={};       /* مسار الفيديو → Promise(dataURL لأول فريم) */
 var seen=new Set();
 function isLocal(u){u=String(u||'');return !/^[a-z][a-z0-9+.-]*:\/\//i.test(u)||/^file:/i.test(u)}
 function isVideo(u){return /\.(mp4|webm|mov|m4v|ogv)(\?|#|$)/i.test(String(u||''))}
 function isImage(u){return /\.(png|jpe?g|webp|gif|avif|bmp)(\?|#|$)/i.test(String(u||''))}
 function makeImg(src,contain){
  var im=document.createElement('img');
  im.className='libth'+(contain?' contain':'');
  im.loading='lazy';im.decoding='async';im.alt='';im.draggable=false;
  im.dataset.local=isLocal(src)?'1':'0';
  im.addEventListener('error',function(){im.style.opacity='0'});
  im.src=src;
  return im;
 }
 /* أول فريم من فيديو: بنفك الفيديو مرة واحدة لكل مسار، والفريم بيتحفظ كـ dataURL */
 function firstFrameURL(src){
  if(frameP[src])return frameP[src];
  frameP[src]=new Promise(function(res,rej){
   var v=document.createElement('video');
   v.muted=true;v.playsInline=true;v.preload='auto';v.src=src;
   var done=false;
   function grab(){
    if(done)return;done=true;
    try{
     var w=v.videoWidth||0,h=v.videoHeight||0;
     if(!w||!h){rej(new Error('no frame'));return}
     var s=Math.min(1,192/Math.max(w,h));
     var cv=document.createElement('canvas');
     cv.width=Math.max(1,Math.round(w*s));cv.height=Math.max(1,Math.round(h*s));
     cv.getContext('2d').drawImage(v,0,0,cv.width,cv.height);
     res(cv.toDataURL('image/png'));
    }catch(e){rej(e)}
    try{v.removeAttribute('src');v.load()}catch(e){}
   }
   v.addEventListener('loadeddata',function(){try{v.currentTime=Math.min(.06,(v.duration||1)/3)}catch(e){grab()}});
   v.addEventListener('seeked',grab);
   v.addEventListener('error',function(){rej(new Error('video load'))});
   setTimeout(function(){if(!done)grab()},5000);
  });
  return frameP[src];
 }
 var io=null;
 function observe(el,fn){
  if(!('IntersectionObserver' in window)){fn();return}
  if(!io){
   io=new IntersectionObserver(function(es){
    es.forEach(function(e){ if(e.isIntersecting){ io.unobserve(e.target); try{e.target.__gmOnSeen&&e.target.__gmOnSeen()}catch(_){} } })
   },{root:null,rootMargin:'400px'});
  }
  el.__gmOnSeen=fn;io.observe(el);
 }
 /* بلاطة فيديو مالوش thumb: كانفس فاضي، وأول ما تقرب من الشاشة بنجيب أول فريم */
 function videoTile(src){
  var cv=document.createElement('canvas');cv.width=cv.height=96;cv.className='libthv';
  var x=cv.getContext('2d');
  x.fillStyle='#141c2b';x.fillRect(0,0,96,96);
  observe(cv,function(){
   firstFrameURL(src).then(function(url){
    var im=makeImg(url,true);
    im.dataset.realthumb='1';
    if(cv.parentNode)cv.parentNode.replaceChild(im,cv);
   }).catch(function(){
    x.strokeStyle='#39d0ff44';
    for(var i=0;i<96;i+=8){x.beginPath();x.moveTo(i,0);x.lineTo(i,96);x.stroke()}
   });
  });
  return cv;
 }
 window.GMLIBTH={
  img:makeImg,
  videoTile:videoTile,
  isLocal:isLocal,
  firstFrameURL:firstFrameURL,
  /* بلاطة عنصر ليه ملف: thumb الأول، وبعده أول فريم من الملف، وبعده null */
  tile:function(it){
   if(!it)return null;
   var thumb=it.thumb||it.th||it.poster;
   if(thumb)return makeImg(thumb,!!it.contain);
   var f=it.file||it.src;
   if(!f)return null;
   if(isVideo(f))return videoTile(f);
   if(isImage(f))return makeImg(f,true);
   return null;
  }
 };
})();

function buildGrid(){const g=$("#grid");g.innerHTML="";try{g.classList.toggle("fxbig",tab==="fx")}catch(e){}
 /* تاب الميديا ليه شكل واحد خاص بيه (شوف mediaView) — الكلاس بيقول للستايل يقلب الشبكة عمود */
 try{g.classList.toggle("mediaView",tab==="media")}catch(e){}
 /* المصغّرات بتتجمّع وتترسم بعد البناء بدل ما تجمّد التبويب */
 _thumbQ=[];
 const bar=document.createElement("div");bar.className="libBar";
 bar.innerHTML='<button class="libTab'+(FAVON?"":" on")+'" data-f="0">الكل</button><button class="libTab'+(FAVON?" on":"")+'" data-f="1">\u2605 المفضلة</button><span class="libCnt"></span>';
 setTimeout(function(){
  if(!g.querySelector(".libBar")){const f=g.querySelector(":scope>.it");if(f)g.insertBefore(bar,f);else g.insertBefore(bar,g.firstChild||null)}
  const sIn=g.querySelector('input:not([type=range])');
  if(sIn&&!sIn.dataset.libHooked){sIn.dataset.libHooked="1";sIn.addEventListener("input",function(){setTimeout(function(){if(window.refreshLib)window.refreshLib()},60)})}
  if(window.refreshLib)window.refreshLib()},0);
 try{if(!window.__libObs){window.__libObs=new MutationObserver(function(){clearTimeout(window.__libT);window.__libT=setTimeout(function(){if(window.refreshLib)window.refreshLib()},80)});window.__libObs.observe(g,{childList:true});}}catch(e){}
 window.refreshLib=function(){const G=document.getElementById("grid");if(!G)return;G.querySelectorAll(".it").forEach(function(d){if(FAVON&&d.dataset.fav!=="1"){d.dataset.libhid="1";d.style.display="none"}else if(d.dataset.libhid==="1"){delete d.dataset.libhid;d.style.display=""}});
  /* العدّاد بيعدّ بلاطات مكتبة حقيقية بس. كروت الفورم (استوديو الكابشن، مفتاح
     تعليق صوتي، زراير الاستيراد) بلاطات .it برضه، وكانت بتتحسب «٢ عنصر» و«١ عنصر»
     وده رقم غلط — رقم غلط أسوأ من مفيش رقم. */
  const all=G.querySelectorAll(".it");
  const isLib=function(d){return !!(d.dataset.key||d.querySelector("canvas,img"))};
  const libAll=[].filter.call(all,isLib);
  const n=[].filter.call(libAll,function(d){return d.style.display!=="none"}).length;const c=G.querySelector(".libCnt");if(c)c.textContent=n+" عنصر";
  /* تاب مفيهوش بلاطات مكتبة (فورم زي موشن/قرآن/سبورة/ترجمة/تعليق صوتي) مش لازم يبان فوقه
     شريط «0 عنصر» — بيدّي إحساس إن التاب ناقص. لو فيه بلاطات بس الفلتر مخبّيها بنسيبه ظاهر. */
  const lb=G.querySelector(".libBar");if(lb)lb.style.display=libAll.length?"":"none"};
 bar.querySelectorAll(".libTab").forEach(function(b){b.onclick=function(){FAVON=b.dataset.f==="1";bar.querySelectorAll(".libTab").forEach(function(x){x.classList.toggle("on",x===b)});window.refreshLib()}});
 const add=(...a)=>g.appendChild(item(...a));
 if(tab==="tmpl"){tmplGrid(add)}
 if(tab==="vfx"){vfxGrid(add)}
 if(tab==="bg"){for(const _p of (window.PLATES||[]))add(_p.ar,(window.GMLIBTH&&GMLIBTH.tile(_p))||thumb((x,sz)=>{x.fillStyle="#0d1a2b";x.fillRect(0,0,sz,sz);x.fillStyle="#39d0ff";x.font="700 11px Cairo,sans-serif";x.textAlign="center";x.textBaseline="middle";x.fillText("بيئة",sz/2,sz/2-8);x.font="700 8px Cairo,sans-serif";x.fillStyle="#7fa8c9";x.fillText("بلاطة",sz/2,sz/2+12)}),()=>addPlate(_p));
  for(const k in BG)for(let i=0;i<PAL.length;i++){add(BG[k][0]+" "+PALN[i],thumb((x,s)=>BG[k][1](x,s,s,1.5,PAL[i])),()=>addClip({type:"bg",track:"bg",kind:k,pal:i,dur:Math.max(S.defDur||5,S.dur-S.t)}))}}
 if(tab==="text"){TXT.forEach(([n,p],i)=>add(n,thumb((x,s)=>{x.fillStyle="#222";x.fillRect(0,0,s,s);x.font="800 26px "+(p.font?`"${p.font}"`:"Cairo")+",sans-serif";x.textAlign="center";x.textBaseline="middle";x.fillStyle=p.col||"#fff";if(p.pill){x.fillStyle=p.pill;x.beginPath();x.roundRect(8,34,80,28,14);x.fill();x.fillStyle="#fff"}if(p.glow){x.shadowColor=p.glow;x.shadowBlur=10}x.fillText(p.en?"Aa":"نص",s/2,s/2)}),()=>addClip({type:"text",track:"text",text:p.en?"Your text":"اكتب نصك هنا",p:{...p},dur:S.defDur||5})))}
 if(tab==="shape"){for(const k in SHAPES)COLS.forEach(col=>add(SHAPES[k],thumb((x,s)=>{x.fillStyle="#15161e";x.fillRect(0,0,s,s);drawShape(x,k,s/2,s/2,s*.6,s*.6,col,true)}),()=>addClip({type:"shape",track:"shape",kind:k,p:{col,w:.3,h:.3,soft:true,float:true},dur:S.defDur||5,trIn:"pop"})))}
 if(tab==="trans"){for(const k in TRANS)if(k!=="none")add(TRANS[k].n,TRANS[k].gl!==undefined?glThumb(TRANS[k]):thumb((x,sz)=>{const sc=(x2,p,al)=>{let o={};try{o=TRANS[k].f(p,sz,sz,1)||{}}catch(e){}x2.save();x2.globalAlpha=al*(o.a??1);x2.translate(sz/2+(o.tx||0),sz/2+(o.ty||0));x2.rotate(o.r||0);const q=o.s||1;x2.scale(q*(o.sx||1),q*(o.sy||1));const g=x2.createLinearGradient(-30,-30,30,30);g.addColorStop(0,"#ffb04a");g.addColorStop(1,"#ff5d8f");x2.fillStyle=g;x2.beginPath();x2.roundRect(-30,-30,60,60,12);x2.fill();x2.restore()};x.fillStyle="#15161e";x.fillRect(0,0,sz,sz);sc(x,.12,.3);sc(x,.5,1)}),(o)=>{
  /* الإفلات على التايم لاين: عند نقطة قطع بين كليبين، أو على كليب.
     قبل كده كان بيعتمد على العنصر المحدد بس — فالإفلات على نقطة قطع أو على مكان
     فاضي كان ما بيعملش حاجة، والمستخدم يشوف الانتقال «مش بينزل». */
  const info=o||{};
  const tt=(typeof info.t==="number"&&isFinite(info.t))?info.t:null;
  const okT=c=>!!(c&&["text","shape","media","bg","studio","code"].includes(c.type));
  const setIn=c=>{if(!okT(c))return false;c.trIn=k;if(!(c.trD>0))c.trD=.5;return true};
  const setOut=c=>{if(!okT(c))return false;c.trOut=k;if(!(c.trD>0))c.trD=.5;return true};
  let done=null;
  if(tt!=null){
    const pool=[];
    for(const x of S.clips){if(!okT(x))continue;pool.push({t:x.start,c:x,m:"in"});pool.push({t:x.start+x.dur,c:x,m:"out"})}
    if(pool.length){
      pool.sort((a,b)=>Math.abs(a.t-tt)-Math.abs(b.t-tt));
      const tol=Math.max(.12,18/(S.zoom||1));
      const best=pool[0];
      /* قريب من نقطة قطع = انتقال على القطع (خروج للسابق + دخول لللي بعده) */
      if(Math.abs(best.t-tt)<=tol){
        const at=pool.filter(p=>Math.abs(p.t-best.t)<.03);
        let n=0;for(const p of at){if(p.m==="in"?setIn(p.c):setOut(p.c))n++}
        if(n){done={kind:"cut",t:best.t,n,exact:true};S.t=best.t;try{seek(best.t)}catch(e){}}
      }
    }
  }
  if(!done){
    const c=sel();
    if(okT(c)){
      const local=(tt!=null&&tt>=c.start&&tt<=c.start+c.dur)?tt-c.start:(S.t-c.start);
      if(local>c.dur*.66){setOut(c);done={kind:"out",id:c.id}}
      else{setIn(c);done={kind:"in",id:c.id};S.t=c.start;try{seek(c.start)}catch(e){}}
    }
  }
  /* إفلات في الفراغ (مفيش كليب تحت المؤشر): أقرب نقطة قطع — ينزل ويشتغل مش يسكت */
  if(!done&&tt!=null){
    const pool2=[];
    for(const x of S.clips){if(!okT(x))continue;pool2.push({t:x.start,c:x,m:"in"});pool2.push({t:x.start+x.dur,c:x,m:"out"})}
    if(pool2.length){
      pool2.sort((a,b)=>Math.abs(a.t-tt)-Math.abs(b.t-tt));
      const bt=pool2[0].t,at=pool2.filter(p=>Math.abs(p.t-bt)<.03);
      let n=0;for(const p of at){if(p.m==="in"?setIn(p.c):setOut(p.c))n++}
      if(n){done={kind:"cut",t:bt,n,exact:false};S.t=bt;try{seek(bt)}catch(e){}}
    }
  }
  if(!done)return toast("مفيش كليب في المكان ده — حط الانتقال على كليب أو بين كليبين");
  insp();req();try{histCommit()}catch(e){}
  try{if(!S.playing)play()}catch(e){}
  toast(done.kind==="cut"?(done.exact?"الانتقال اتحط على نقطة القطع":"الانتقال اتحط على أقرب نقطة قطع "+fmt(done.t)):(done.kind==="out"?"انتقال خروج على الكليب":"انتقال دخول على الكليب"));
})}
 if(tab==="filt"){for(const k in FILT){const _nd=add(FILT[k][0],thumb((x,s)=>{const gr=x.createLinearGradient(0,0,s,s);gr.addColorStop(0,"#ff7a59");gr.addColorStop(.5,"#6c8cff");gr.addColorStop(1,"#34d399");x.filter=FILT[k][1].replace(/(\d+)px/,(m,a)=>a/4+"px");x.fillStyle=gr;x.fillRect(0,0,s,s)}),()=>{const c=sel();if(!c||c.type==="audio"||c.type==="fx")return toast("اختار عنصر الأول");const cur=(c.filt&&c.filt!=="none")?c.filt:null;if(k==="none"&&!cur)return toast("مفيش فلتر متطبّق أصلاً — الفلتر الحالي: بدون");c.filt=k;insp();req();try{histCommit()}catch(e){};toast(k==="none"?"اتشال الفلتر":("فلتر: "+FILT[k][0]))});
  /* data-tr بتتكتب لكل بلاطة جوه اللوب. قبل كده كانت بعد اللوب وبرّه نطاق k
     (const في for-in)، فكانت بترمي ReferenceError: k is not defined وبتوقف
     بناء تاب الفلاتر في نصه — وده اللي كان بيوقع مسار السحب. */
  if(_nd)_nd.dataset.tr=k;}
 }
 if(tab==="wb"){wbPanel(add,g)}
 /* خلصنا بناء الشبكة: شغّل رسم المصغّرات المؤجّل */
 try{setTimeout(function(){if(_thumbQ&&_thumbQ.length)_thumbFlush();else _thumbQ=null},0)}catch(e){}
 if(tab==="stock"){stockPanel(add,g)}
 if(tab==="fx"){fxHub(add,g);try{window.fxPackGrid&&fxPackGrid(add,g)}catch(e){}}
 if(tab==="sfx"){sfxPanel(g);
  for(const k in SOUNDS)add(SOUNDS[k]+" · مولّد",thumb((x,sz)=>{x.fillStyle="#1d1733";x.fillRect(0,0,sz,sz);let d;try{d=synth(k,8000)}catch(e){d=[]}const n=d.length||1,b=Math.max(1,Math.floor(n/80));const gr=x.createLinearGradient(0,0,sz,0);gr.addColorStop(0,"#8fa8ff");gr.addColorStop(1,"#4f8cff");x.fillStyle=gr;for(let i=0;i<80;i++){let m=0;for(let j=i*b;j<(i+1)*b&&j<n;j+=Math.max(1,b>>3))m=Math.max(m,Math.abs(d[j]||0));const hh=Math.max(2,m*sz*.8);x.fillRect(8+i*(sz-16)/80,(sz-hh)/2,1,hh)}}),()=>{addClip({type:"audio",track:"audio",synth:k,dur:synth(k,8000).length/8000,p:{vol:.5}});const c=sel(),a=ac(),b=bufferOf(c),s=a.createBufferSource();s.buffer=b;s.connect(a.destination);s.start()})}
 if(tab==="quran"){qBuildUI(g)}
 if(tab==="media")mediaView(g);
}
/* ===== تاب الميديا: سطح واحد. هيدر اللوحة فوقه (من ui16)، وبعده:
   سطر فلتر (الكل/المفضلة + العدّاد) ← سطر استيراد ← معاينة (تظهر لما تختار ملف)
   ← جسم فيه الشبكة أو الحالة الفاضية ← تلميح واحد في الآخر.
   قبل كده كان فيه لوح #medialib تاني بيحط نفس الهيدر والزراير والتلميح فوق ده،
   والاتنين كانوا في نفس خلية الشبكة فبيقعوا فوق بعض. */
function mediaView(g){
 const bar=document.createElement("div");bar.className="libBar";
 bar.innerHTML='<button class="libTab'+(FAVON?"":" on")+'" data-f="0">الكل</button><button class="libTab'+(FAVON?" on":"")+'" data-f="1">\u2605 المفضلة</button><span class="libCnt"></span>';
 bar.querySelectorAll(".libTab").forEach(function(b){b.onclick=function(){FAVON=b.dataset.f==="1";bar.querySelectorAll(".libTab").forEach(function(x){x.classList.toggle("on",x===b)});if(window.refreshLib)window.refreshLib()}});
 g.appendChild(bar);
 const imp=document.createElement("div");imp.className="mlImp";
 imp.innerHTML='<button id="bi" type="button">+ ملفات</button><button id="bd" type="button">+ فولدر (مؤثراتك)</button>';
 g.appendChild(imp);
 $("#bi").onclick=()=>$("#file").click();
 $("#bd").onclick=()=>$("#dir").click();
 const pv=document.createElement("div");pv.className="mlPv";pv.id="binpv";
 g.appendChild(pv);
 const body=document.createElement("div");body.className="mlBody";
 g.appendChild(body);
 if(!S.media.length){
  const e=document.createElement("div");e.className="mlEmpty";
  e.innerHTML='<div class="mlEmptyT">مكتبة الوسائط فاضية</div><div class="mlEmptyS">استورد صور أو فيديو أو صوت من «+ ملفات»، أو اسحبهم هنا.</div>';
  body.appendChild(e);
 }else{
  const tiles=document.createElement("div");tiles.className="mlTiles";
  S.media.forEach((m,i)=>{const it=item(m.name,m.th||(m.kind==="audio"?"♪":"▶"),()=>binPreview(m));it.draggable=true;it.ondragstart=e=>e.dataTransfer.setData("text/plain",String(i));tiles.appendChild(it)});
  body.appendChild(tiles);
  const tip=document.createElement("div");tip.className="mlTip";
  tip.textContent='اسحب أي عنصر على التايم لاين، أو دوس مرتين لإضافته';
  g.appendChild(tip);
 }
}
/* ===== لوحة المؤثرات الصوتية: تسجيلات حقيقية CC0، تسمعها قبل ما تحطها ===== */
/* كل تسجيل بيتظبط على نفس مستوى الذروة عشان المؤثرات تبان بنفس الصوت */
function normBuf(b,target){try{let pk=0;for(let ch=0;ch<b.numberOfChannels;ch++){const d=b.getChannelData(ch);for(let i=0;i<d.length;i++){const a=d[i]<0?-d[i]:d[i];if(a>pk)pk=a}}
 if(pk>1e-4){const g=(target||0.9)/pk;if(g>0.02&&g<50){for(let ch=0;ch<b.numberOfChannels;ch++){const d=b.getChannelData(ch);for(let i=0;i<d.length;i++)d[i]*=g}}}
 return b}catch(e){return b}}
function sfxPreview(s){
 try{const a=ac();try{a.resume()}catch(_){}fetch(s.file).then(r=>r.arrayBuffer()).then(ab=>a.decodeAudioData(ab)).then(buf=>{
  if(window.__sfxPrev){try{window.__sfxPrev.stop()}catch(_){}}
  const src=a.createBufferSource(),gn=a.createGain();src.buffer=normBuf(buf,0.9);gn.gain.value=.9;src.connect(gn);gn.connect(a.destination);src.start();window.__sfxPrev=src;
 }).catch(e=>{window.__sfxErr=String(e&&e.message||e);toast("مقدرتش أشغّل المؤثر")})}catch(e){window.__sfxErr=String(e&&e.message||e);toast("مقدرتش أشغّل المؤثر")}
}
function sfxPanel(g){
 const hdr=t=>{const d=document.createElement("div");d.className="it";d.style.gridColumn="1/-1";d.style.pointerEvents="none";
  d.innerHTML='<div style="padding:6px 4px;color:var(--mu);font:700 11px/1 inherit">'+t+'</div>';g.appendChild(d)};
 hdr("تسجيلات حقيقية · CC0 — دوس ▶ تسمع، أو اسحب على مسار الصوت");
 (window.SFX||[]).forEach(function(s){
  const d=document.createElement("div");d.className="it";d.draggable=true;d.dataset.sfx=s.id;
  d.title=s.ar+"\n"+(s.use||"")+"\n"+(s.licence||"")+" · "+(s.author||"")+"\n"+s.src;
  const k=document.createElement("canvas");k.width=k.height=96;const x=k.getContext("2d");
  x.fillStyle="#101a2e";x.fillRect(0,0,96,96);x.fillStyle="#39d0ff";x.font="700 26px Cairo,sans-serif";x.textAlign="center";x.textBaseline="middle";x.fillText("♪",48,40);
  x.font="700 9px Cairo,sans-serif";x.fillStyle="#8fb6d6";x.fillText((s.dur?s.dur.toFixed(2):"")+"ث · CC0",48,64);
  d.appendChild(k);
  const bd=document.createElement("i");bd.className="itb";bd.textContent=ITB.sfx||"A";d.appendChild(bd);
  const lab=document.createElement("div");lab.textContent=s.ar;
  lab.style.cssText="padding:2px 4px 0;font-size:10.5px;line-height:1.35;white-space:normal;overflow-wrap:anywhere";lab.title=s.ar;
  d.appendChild(lab);
  const pv=document.createElement("button");pv.className="sfxpv";pv.textContent="▶ سمع";pv.title="سمع المؤثر قبل ما تحطه";
  pv.style.cssText="margin:2px 4px 5px;padding:2px 8px;border-radius:6px;border:1px solid #ffffff2b;background:#0b1220;color:#7be0ff;font:700 10.5px/1.5 inherit;cursor:pointer";
  pv.onclick=function(e){e.stopPropagation();e.preventDefault();sfxPreview(s)};d.appendChild(pv);
  d.onclick=function(){addSfx(s)};
  d.ondragstart=function(e){window.__TILEDRAG={fn:function(){addSfx(s)},label:s.ar,tab:"sfx"};try{e.dataTransfer.effectAllowed="copy";e.dataTransfer.setData("text/plain","goby-tile")}catch(_){}try{dropOverlay(true,"اسيب المؤثر على مسار الصوت")}catch(_){}};
  d.ondragend=function(){window.__TILEDRAG=null;try{dropOverlay(false)}catch(_){}};
  g.appendChild(d);
 });
 hdr("مولّد داخلي (مش تسجيل حقيقي)");
}
function binPreview(m){const pv=$("#binpv");if(!pv)return;pv.classList.add("on");pv.innerHTML="";const box=document.createElement("div");box.style.padding="6px";
 if(m.kind==="image"){const i=new Image();i.src=m.el.src;i.style.cssText="width:100%;border-radius:6px";box.appendChild(i)}
 else if(m.kind==="video"){const v=document.createElement("video");v.src=m.el.src;v.controls=true;v.style.cssText="width:100%;border-radius:6px";box.appendChild(v)}
 else{box.innerHTML=`<div>♪ ${escT(m.name)} (${m.dur.toFixed(1)}s)</div>`;const b=document.createElement("button");b.textContent="سماع";b.onclick=()=>{const a=ac(),s=a.createBufferSource();s.buffer=m.buf;s.connect(a.destination);s.start()};box.appendChild(b)}
 const ad=document.createElement("button");ad.className="pri";ad.style.marginTop="6px";ad.textContent="إضافة للتايم لاين";ad.onclick=()=>useMedia(m);box.appendChild(ad);pv.appendChild(box)}

/* ===== سحب وإفلات حقيقي: من الديسكتوب أو من تاب المتصفح على التايم لاين ===== */
let DROPOV=null,DRAGDEPTH=0;
function dropOverlay(on,label){
 if(!DROPOV){DROPOV=document.createElement("div");DROPOV.id="dropOv";
  DROPOV.style.cssText="position:fixed;inset:0;z-index:99999;pointer-events:none;display:none;align-items:center;justify-content:center;background:rgba(10,12,18,.55);box-shadow:inset 0 0 0 3px rgba(255,176,74,.9);font:700 22px/1.7 Cairo,system-ui,sans-serif;color:#ffd9a3;text-align:center;padding:28px;border-radius:10px";
  document.body.appendChild(DROPOV)}
 DROPOV.textContent=label||"اسيب الملف هنا — هيتحط على التايم لاين";
 DROPOV.style.display=on?"flex":"none";
}
function hasFiles(dt){if(!dt)return false;try{if(dt.types)for(const t of dt.types)if(t==="Files")return true}catch(e){}return !!(dt.files&&dt.files.length)}
function dtFiles(dt){
 const out=[];
 try{if(dt.files)for(const f of dt.files)if(f)out.push(f)}catch(e){}
 if(!out.length&&dt.items){try{for(const it of dt.items){if(it&&it.kind==="file"){const f=it.getAsFile();if(f)out.push(f)}}}catch(e){}}
 return out;
}
function dragHasPayload(e){if(window.__TILEDRAG)return true;const dt=e.dataTransfer;if(!dt)return false;if(hasFiles(dt))return true;try{if(dt.types)for(const t of dt.types)if(t==="text/uri-list"||t==="text/html")return true}catch(_){}return false}
async function fileFromDragUrl(dt){
 try{
  let u="";try{u=dt.getData("text/uri-list")||""}catch(e){}
  if(!u){try{const h=dt.getData("text/html")||"";const mm=/<img[^>]+src=["']([^"']+)["']/i.exec(h);if(mm)u=mm[1]}catch(e){}}
  u=String(u||"").split("\n").map(x=>x.trim()).filter(x=>x&&x[0]!=="#")[0];
  if(!u)return null;
  const r=await fetch(u,{mode:"cors"});if(!r.ok)return null;
  const b=await r.blob();if(!b||!b.size)return null;
  let nm=(u.split("?")[0].split("#")[0].split("/").pop()||"ملف").trim()||"ملف";
  if(!/\.[a-z0-9]{2,5}$/i.test(nm)){const t=(b.type||"").split("/")[1];nm=nm+"."+(t&&t!=="octet-stream"?t.replace(/\+.*/,""):"bin")}
  return new File([b],nm,{type:b.type||"application/octet-stream"});
 }catch(e){return null}
}
async function dropToTimeline(files,x,y,atTime){
 const list=Array.from(files||[]);
 if(!list.length)return;
 const before=S.media.length;
 await importFiles(list);
 const added=S.media.slice(before);
 if(!added.length){toast("مفيش ملف اتضاف");return}
 let lane=null;try{const el=document.elementFromPoint(x,y);lane=el&&el.closest?el.closest(".lane"):null}catch(e){}
 const r=inner.getBoundingClientRect();
 const st0=(atTime!=null&&isFinite(atTime))?Math.max(0,+atTime):Math.max(0,(x-r.left)/S.zoom);
 let at=st0,n=0,last=null;
 for(const m of added){
  const isA=m.kind==="audio";
  let tr=lane?S.tracks.find(t=>t.id===+lane.dataset.id):null;
  if(!tr||((tr.k==="audio")!==isA))tr=S.tracks.find(t=>t.k===(isA?"audio":"media"))||S.tracks.find(t=>t.k==="media")||tr;
  if(!tr)continue;
  const dur=isA?m.dur:(m.kind==="video"?m.dur:(S.defDur||5));
  let s=at;
  const busy=S.clips.filter(c=>c.track===tr.id).sort((a,b)=>a.start-b.start);
  let moved=true,guard=0;
  while(moved&&guard++<200){moved=false;
   for(const c of busy){if(s<c.start+c.dur&&s+dur>c.start){s=c.start+c.dur;moved=true}}
  }
  const base=isA?{type:"audio",buf:m.buf,name:m.name,dur:m.dur,p:{vol:.5}}
                 :{type:"media",el:m.el,file:m.file,name:m.name,dur, p:{fit:"cover",kb:m.kind==="image",vol:1}};
  base.start=s;base.track=tr.id;last=addClip(base);n++;
  at=s+dur;
 }
 if(last)revealClip(last);
 if(n)toast(n===1?"الملف اتحط على التايم لاين":(n+" ملفات اتحطت على التايم لاين"));
}

/* ===== سحب الانتقالات على التايم لاين =====
   قبل كده سحب انتقال كان بيرمي على «العنصر المحدد» بس، ولو مفيش تحديد بيقول
   «اختار عنصر الأول» — يعني المستخدم بيسحب ومفيش حاجة بتنزل. دلوقتي السحب
   بيحسب أقرب نقطة قطع تحت الإيد (بداية كليب أو نهايته) ويحط الانتقال عليها،
   وباين علامة وقت السحب. */
function tlTimeAtX(clientX){try{const r=inner.getBoundingClientRect();const px=clientX-r.left;return Math.max(0,(tlRTL()?(r.width-px):px)/S.zoom)}catch(e){return 0}}
function trCutPoints(trackId){
 const out=[];
 for(const c of (S.clips||[])){
  if(trackId!=null&&c.track!==trackId)continue;
  if(!["text","shape","media","bg"].includes(c.type))continue;
  out.push({t:c.start,clip:c,side:"in"});
  out.push({t:c.start+(c.dur||0),clip:c,side:"out"});
 }
 return out;
}
function nearestCut(t,trackId){
 let list=trCutPoints(trackId);
 if(!list.length&&trackId!=null)list=trCutPoints(null);
 if(!list.length)return null;
 let best=null;
 for(const c of list){
  const d=Math.abs(c.t-t);
  if(!best||d<best.d-1e-6||(Math.abs(d-best.d)<=1e-6&&c.side==="in"&&best.side==="out"))best={t:c.t,clip:c.clip,side:c.side,d:d};
 }
 return best;
}
function trMarkEl(){
 let m=document.getElementById("trDropMark");
 if(!m){m=document.createElement("div");m.id="trDropMark";
  m.style.cssText="position:absolute;top:0;bottom:0;width:3px;background:#67e8f9;box-shadow:0 0 0 1px #0b1220,0 0 12px #67e8f9;z-index:60;pointer-events:none;display:none;border-radius:2px";
  const tip=document.createElement("i");tip.id="trDropTip";
  tip.style.cssText="position:absolute;top:-2px;inset-inline-start:6px;white-space:nowrap;background:#0b1220;color:#a5f3fc;border:1px solid #67e8f9;border-radius:6px;padding:2px 6px;font:700 11px Cairo,sans-serif;font-style:normal";
  m.appendChild(tip);(document.getElementById("inner")||document.body).appendChild(m)}
 return m;
}
function trDropShow(t,label){
 const m=trMarkEl();const innerEl=document.getElementById("inner");if(!innerEl)return;
 const r=innerEl.getBoundingClientRect();const x=tlRTL()?(r.width-t*S.zoom):(t*S.zoom);
 m.style.display="block";m.style.left=Math.max(0,Math.min(r.width-3,x))+"px";
 const tip=m.querySelector("#trDropTip");if(tip)tip.textContent=label||"";
}
function trDropClear(){
 const m=document.getElementById("trDropMark");if(m)m.style.display="none";
 document.querySelectorAll(".clip.trTarget").forEach(c=>c.classList.remove("trTarget"));
}
function applyTransitionAt(key,clientX,clientY){
 const t=tlTimeAtX(clientX);
 const laneEl=document.elementFromPoint(clientX,clientY);
 const lane=laneEl&&laneEl.closest?laneEl.closest(".lane"):null;
 const trackId=lane?+lane.dataset.id:null;
 const cut=nearestCut(t,trackId);
 if(!cut||!cut.clip){toast("مفيش كليب على المسار ده — حط كليب الأول وبعدين اسحب الانتقال");return null}
 const c=cut.clip;
 try{snap()}catch(e){}
 if(cut.side==="in")c.trIn=key;else c.trOut=key;
 if(!c.trD)c.trD=.5;
 S.sel=c.id;S.msel=[c.id];
 S.t=cut.t;try{seek(cut.t)}catch(e){}
 try{buildTL()}catch(e){}
 try{insp()}catch(e){}
 try{req()}catch(e){}
 /* تطبيق انتقال من المكتبة لازم يسجّل خطوة تراجع، زي أي تعديل تاني */
 try{histCommit()}catch(e){}
 const nm=(typeof TRANS!=="undefined"&&TRANS[key]&&TRANS[key].n)||key;
 toast("انتقال «"+nm+"» اتحط على "+(cut.side==="in"?"بداية":"نهاية")+" «"+label(c)+"» — المدة "+c.trD+" ثانية");
 return {clip:c.id,side:cut.side,time:cut.t};
}
window.__applyTransitionAt=applyTransitionAt;
window.__trCutPoints=trCutPoints;

lanes.addEventListener("dragover",e=>{if(dragHasPayload(e)){e.preventDefault();try{e.dataTransfer.dropEffect="copy"}catch(_){}
 if(window.__TILEDRAG&&window.__TILEDRAG.tr){/* سحب انتقال: من غير طبقة تغطية — المستخدم لازم يشوف التايم لاين */}
 else {const _lb=window.__TILEDRAG&&window.__TILEDRAG.label;dropOverlay(true,_lb?("اسيب «"+_lb+"» على الكليب"):undefined)}}
 if(window.__TILEDRAG&&window.__TILEDRAG.tr){try{const laneEl=e.target&&e.target.closest?e.target.closest(".lane"):null;const tid=laneEl?+laneEl.dataset.id:null;const cut=nearestCut(tlTimeAtX(e.clientX),tid);if(cut){document.querySelectorAll(".clip.trTarget").forEach(x=>x.classList.remove("trTarget"));const el=document.querySelector('.clip[data-id="'+cut.clip.id+'"]');if(el)el.classList.add("trTarget");trDropShow(cut.t,(cut.side==="in"?"دخول: ":"خروج: ")+label(cut.clip))}else trDropClear()}catch(_e){}}});
window.addEventListener("dragover",e=>{if(dragHasPayload(e)){e.preventDefault();try{e.dataTransfer.dropEffect="copy"}catch(_){}if(!(window.__TILEDRAG&&window.__TILEDRAG.tr)){/* نص التغطية بيقول اللي بيتسحب فعلاً: بلاطة ليها اسم، أو ملف */const _lb=window.__TILEDRAG&&window.__TILEDRAG.label;dropOverlay(true,_lb?("اسيب «"+_lb+"» على الكليب"):undefined)}}},true);
window.addEventListener("dragleave",e=>{if(e.relatedTarget||e.clientX<=0||e.clientY<=0)dropOverlay(false)});
window.addEventListener("dragend",()=>{dropOverlay(false);try{trDropClear()}catch(e){}});
window.addEventListener("drop",async e=>{
 if(window.__TILEDRAG){if(!(e.target&&e.target.closest&&e.target.closest("#lanes,.lane,#tl,.lanes"))){window.__TILEDRAG=null;dropOverlay(false);return}}
 const dt=e.dataTransfer;if(!dragHasPayload(e)){dropOverlay(false);return}
 e.preventDefault();dropOverlay(false);
 if(e.target&&e.target.closest&&e.target.closest("#lanes,.lane,#tl,.lanes"))return; /* التايم لاين بيعالجها بنفسه */
 if(hasFiles(dt)){await dropToTimeline(dtFiles(dt),e.clientX,e.clientY);return}
 const f=await fileFromDragUrl(dt);
 if(f)await dropToTimeline([f],e.clientX,e.clientY);
 else toast("الصورة دي مش مسموح تسحبها من الموقع — نزّلها على الجهاز واسحبها");
},true);
lanes.addEventListener("dragover",e=>e.preventDefault());
lanes.addEventListener("drop",e=>{e.preventDefault();
 if(window.__TILEDRAG&&window.__TILEDRAG.tr){const _tr=window.__TILEDRAG;window.__TILEDRAG=null;try{dropOverlay(false)}catch(_){}try{trDropClear()}catch(_){}e.stopPropagation();applyTransitionAt(_tr.tr,e.clientX,e.clientY);return}
 if(window.__TILEDRAG){const _t=window.__TILEDRAG;window.__TILEDRAG=null;try{dropOverlay(false)}catch(_){}e.stopPropagation();
 const _r=inner.getBoundingClientRect(),_px=e.clientX-_r.left,_st=Math.max(0,(tlRTL()?(_r.width-_px):_px)/S.zoom);
 const _cl=e.target&&e.target.closest?e.target.closest(".clip"):null;const _id=_cl&&_cl.dataset?_cl.dataset.id:null;
 if(_id){const _c=S.clips.find(x=>x.id===+_id);if(_c){S.msel=[_c.id];S.sel=_c.id;/* وقت الإفلات نفسه، مش بداية الكليب */S.t=Math.max(_c.start,Math.min(_st,_c.start+(_c.dur||0)))}}else{S.sel=null;S.msel=[];S.t=Math.min(_st,S.dur||_st)}
 const _lane=e.target?.closest?.(".lane");const _tid=_lane?+_lane.dataset.id:null;
 const _before=new Set(S.clips.map(x=>x.id));
 window.__DROPPING=1;
 try{_t.fn&&_t.fn({track:_tid==null?undefined:_tid})}catch(_er){toast("مقدرتش أطبّق العنصر هنا")}
 window.__DROPPING=0;
 /* العنصر اللي اتخلق بالإفلات بينزل على المسار اللي المستخدم سابه عليه وفي وقت الإفلات
    نفسه — قبل كده كان بينزل على المسار الافتراضي وعند المؤشر. */
 const _made=S.clips.filter(x=>!_before.has(x.id));
 if(_made.length){
  const _tr=_tid==null?null:S.tracks.find(t=>t.id===_tid);
  let _movedUp=0;
  _made.forEach(function(nc){
   if(_tr&&!_tr.lock&&!_tr.hid)nc.track=_tid;
   nc.start=Math.max(0,_st);
   if(nc.start+(nc.dur||0)>S.dur)S.dur=Math.ceil(nc.start+(nc.dur||0));
   /* نفس قاعدة سحب الكليب على التايم لاين: لو المسار مشغول في الوقت ده، العنصر
      بيطلع لأقرب مسار فاضي فوقه بدل ما يتغطى على اللي تحته أو يغطيه. */
   try{ if(!noOverlap(nc.track,nc)){ jumpUp([nc],nc.track); _movedUp++ } }catch(_e){}
  });
  const _last=_made[_made.length-1];S.sel=_last.id;S.msel=[_last.id];
  try{revealClip(_last)}catch(_){}
  /* رسالة واحدة: ليه اتحرك ووصل فين — مش رسالتين بيبدلوا بعض */
  try{
   const _tn=((S.tracks.find(t=>t.id===_last.track)||{}).n)||("مسار "+_last.track);
   toast(_movedUp
    ? ("المسار مشغول في الوقت ده — «"+label(_last)+"» اتحط على «"+_tn+"» عند "+fmtS(_last.start))
    : ("«"+label(_last)+"» اتحط على «"+_tn+"» عند "+fmtS(_last.start)));
  }catch(_){}
 }else if(_tid!=null&&_t.tab&&/^(stock|media|text|bg|shape|sfx|tmpl)$/.test(_t.tab)){
  /* البلاطة لسه بتحمّل — الهدف بيتحفظ ويتطبّق على الكليب أول ما يتخلق */
  window.__DROP_TARGET={track:_tid,start:_st,t:Date.now()};
 }
    /* بلاطات الفلاتر والتأثيرات بتتطبّق على كليب؛ لو الإفلات على مكان فاضي مفيش حاجة هتحصل — نقولها */
    if(!_id&&(_t.tab==="filt"||_t.tab==="afx"))try{toast("«"+(_t.label||"المؤثر")+"» بيتطبّق على كليب — اسحبه على الكليب نفسه")}catch(_){}
 try{buildTL();insp();req()}catch(_e2){}
 /* خطوة تراجع واحدة للإفلات: بنكتم الالتقاط لحد ما الإفلات يستقر (مصغّرات، إعادة
    بناء، أي أثر بيحصل بعد الإفلات)، وبعدها بنسجّل مرة واحدة. */
 if(_made.length){
  window.__DROPPING=1;
  setTimeout(function(){window.__DROPPING=0;try{histCommit()}catch(_e3){}},900);
 }
 return}if(hasFiles(e.dataTransfer)){e.stopPropagation();dropToTimeline(dtFiles(e.dataTransfer),e.clientX,e.clientY);return}const m=S.media[+e.dataTransfer.getData("text/plain")];if(!m)return;const ln=e.target.closest(".lane");const r=inner.getBoundingClientRect();
 const _px=e.clientX-r.left;
 /* في العربي الوقت بيمشي من اليمين للشمال، فنحسب المكان بالعكس عشان الكليب ينزل تحت الإيد */
 const st=Math.max(0,(tlRTL()?(r.width-_px):_px)/S.zoom),tr=ln&&S.tracks.find(t=>t.id===+ln.dataset.id);const ok=!!tr;
 const base=m.kind==="audio"?{type:"audio",buf:m.buf,name:m.name,dur:m.dur,p:{vol:.5}}:{type:"media",el:m.el,file:m.file,name:m.name,dur:m.kind==="video"?m.dur:(S.defDur||5),p:{fit:"cover",kb:m.kind==="image",vol:1}};
 base.start=st;base.track=ok?tr.id:(m.kind==="audio"?"audio":"media");if(ok&&S.clips.some(o=>o.track===tr.id&&o.start<st+base.dur&&st<o.start+o.dur))base.track=m.kind==="audio"?"audio":"media";addClip(base)});
const NTR=()=>(window.montageNative&&window.montageNative.transcode)?window.montageNative.transcode.bind(window.montageNative):(window.FFIMP?window.FFIMP.transcode:null);
/* مدة فيديو الملف مش مكتوبة (webm من MediaRecorder بييجي بـ duration=Infinity):
   بنسأل المشغّل نفسه بالـseek لآخر الملف، وهو بيحسب المدة من الكلاسترز. */
async function vDurProbe(v){
 try{
  if(isFinite(v.duration)&&v.duration>0)return v.duration;
  const keep=v.currentTime||0;
  const got=await new Promise(r=>{
   let done=false;
   const fin=x=>{if(done)return;done=true;v.removeEventListener("durationchange",on);v.removeEventListener("timeupdate",on);r(x)};
   const on=()=>{if(isFinite(v.duration)&&v.duration>0)fin(v.duration)};
   v.addEventListener("durationchange",on);v.addEventListener("timeupdate",on);
   try{v.currentTime=1e6}catch(e){}
   setTimeout(()=>fin(isFinite(v.duration)&&v.duration>0?v.duration:0),4000);
  });
  try{v.currentTime=keep}catch(e){}
  return got||0;
 }catch(e){return 0}
}
async function importFiles(files){let n=0,dups=0;const bad=[];
 for(const f of files){
  /* نفس الملف مرتين (دوسة مزدوجة أو سحب مكرر) مايتضافش تاني */
  try{if(f&&f.name&&(S.media||[]).some(m=>m.name===f.name&&(m.size==null||f.size==null||m.size===f.size)&&m.kind!=="audio")){dups++;continue}}catch(e){}
  const ext=f.name.split(".").pop().toLowerCase(),url=URL.createObjectURL(f);
  try{if(/^(ttf|otf|woff2?)$/.test(ext)){const nm=f.name.replace(/\.\w+$/,"");const ff=new FontFace(nm,await f.arrayBuffer());await ff.load();document.fonts.add(ff);S.fonts.push(nm);n++}
  else if(f.type.startsWith("image/")){const im=new Image();im.src=url;await im.decode();const th=thumb((x,s)=>x.drawImage(im,0,0,s,s));S.media.push({name:f.name,kind:"image",el:im,th,size:f.size});n++}
  else if(f.type.startsWith("video/")){const v=document.createElement("video");v.src=url;v.muted=false;v.playsInline=true;v.preload="auto";const ok=await new Promise(r=>{v.onloadeddata=()=>r(true);v.onerror=()=>r(false);setTimeout(()=>r(false),15000)});
   if(ok&&(v.videoWidth>0||!NTR())){S.media.push({name:f.name,kind:"video",el:v,dur:(isFinite(v.duration)&&v.duration>0)?v.duration:(await vDurProbe(v)||5),file:f,size:f.size});n++}
   else if(window.FFIMP&&FFIMP.extractAlphaFrames&&/\.(mov|mkv|avi)$/i.test(f.name)){
    /* الملف مش بيتفك في المتصفح (زي ProRes) — بنحوّله مع الحفاظ على الشفافية بدل MP4 بيفقدها */
    try{
     toast("استخراج الفريمات بألفا من "+f.name+" ...");
     const seq=await FFIMP.extractAlphaFrames(f,{maxW:1280});
     if(seq&&seq.frames&&seq.frames.length>1){
      const imgs=[];for(const u of seq.frames){const im=new Image();im.src=u;imgs.push(im)}
      await new Promise(r=>{let k=0;const tick=()=>{if(++k>=imgs.length||k>400)r();else setTimeout(tick,10)};tick()});
      const cv=document.createElement("canvas");cv.width=imgs[0].naturalWidth||seq.w||640;cv.height=imgs[0].naturalHeight||seq.h||360;
      const cg=cv.getContext("2d");cg.drawImage(imgs[0],0,0,cv.width,cv.height);
      S.media.push({name:f.name,kind:"video",el:cv,seq:imgs,fps:seq.fps||30,dur:seq.dur||imgs.length/30,alpha:true});n++;
      toast("اتحوّل بألفا: "+imgs.length+" فريم");
     }
     else if(NTR()){const u2=await NTR()(f);if(u2){const v2=document.createElement("video");v2.src=u2;v2.playsInline=true;v2.preload="auto";await new Promise(r=>{v2.onloadeddata=r;v2.onerror=r});S.media.push({name:f.name,kind:"video",el:v2,dur:v2.duration||5});n++}else bad.push(f.name)}
     else bad.push(f.name)
    }catch(e){try{toast("فشل التحويل بألفا: "+String(e&&e.message||e).slice(0,60))}catch(_){}bad.push(f.name)}
   }
   else if(NTR()){toast("تحويل "+f.name+" ...");const u2=await NTR()(f);if(u2){const v2=document.createElement("video");v2.src=u2;v2.playsInline=true;v2.preload="auto";await new Promise(r=>{v2.onloadeddata=r;v2.onerror=r});S.media.push({name:f.name,kind:"video",el:v2,dur:v2.duration||5});n++}else bad.push(f.name)}
   else bad.push(f.name)}
  else if(f.type.startsWith("audio/")||/^(mp3|wav|ogg|m4a)$/.test(ext)){const b=await ac().decodeAudioData(await f.arrayBuffer());S.media.push({name:f.name,kind:"audio",buf:b,dur:b.duration});n++}
  else if(ext==="srt"){importSRT(await f.text());n++}
  else if(NTR()){const u2=await NTR()(f);if(u2){const v2=document.createElement("video");v2.src=u2;v2.preload="auto";await new Promise(r=>{v2.onloadeddata=r;v2.onerror=r});S.media.push({name:f.name,kind:"video",el:v2,dur:v2.duration||5});n++}else bad.push(f.name)}else bad.push(f.name)}catch(e){bad.push(f.name)}}
 if(bad.length)stNote("ملفات مش مدعومة على الجهاز ده ("+bad.length+"):\n"+bad.slice(0,8).join("\n")+"\nحوّلها إلى MP4 (H.264) أو MP3/WAV. نسخة ويندوز بتحول أغلب الصيغ تلقائيا.");
 toast("تم استيراد "+n+" ملف");tab="media";buildTabs();buildGrid();try{if(window.MLPAINT)setTimeout(function(){MLPAINT()},250)}catch(_){}}
function useMedia(m){const c=m.kind==="audio"?addClip({type:"audio",track:"audio",buf:m.buf,name:m.name,dur:m.dur,p:{vol:.5}})
 :addClip({type:"media",track:"media",el:m.el,name:m.name,dur:m.kind==="video"?m.dur:(S.defDur||5),p:{fit:"cover",kb:m.kind==="image"}});
 /* وقت الإفلات، التايم لاين هو اللي بيسجّل الخطوة بعد ما العنصر ياخد مساره ووقته،
    فمفيش خطوة تراجع زيادة على النص. */
 revealClip(c);if(!window.__DROPPING)try{histCommit()}catch(e){};return c}
/* الكابشن المستورد بيتوسّط الكادر (كان .8 فكان بينزل تحت ويتقص)، وحجمه بيتقاس
   على أقصر ضلع في الكادر عشان يبقى مقروء على الرأسي والأفقي. */
const CAPY=.5;
function capSize(v){const f=Math.max(.75,Math.min(1.6,Math.min(S.w||1920,S.h||1080)/1080));return Math.max(28,Math.round((+v||64)*f))}
function importSRT(txt){const re=/(\d+):(\d+):(\d+)[,.](\d+)\s*-->\s*(\d+):(\d+):(\d+)[,.](\d+)\s*\n([\s\S]*?)(?=\n\s*\n|$)/g;let m,n=0;const tm=(a,b,c,d)=>+a*3600+ +b*60+ +c+ +d/1000;
 while((m=re.exec(txt))){addClip({type:"text",track:"text",text:m[9].replace(/[\u200e\u200f\u202a-\u202e\u2066-\u2069\ufeff]/g,"").replace(/\n/g," ").trim(),start:tm(m[1],m[2],m[3],m[4]),dur:tm(m[5],m[6],m[7],m[8])-tm(m[1],m[2],m[3],m[4]),p:{size:capSize(64),pill:"#000a",y:CAPY,anim:"fadeUp",animD:.25}},false);n++}toast("ترجمة: "+n+" سطر")}
$("#file").onchange=e=>{
 const fs=Array.from(e.target.files||[]);const toTL=window.__importToTimeline;window.__importToTimeline=false;
 /* بعد أي استيراد: عدّاد «مكتبة الوسائط» يتحدث من نفس مصدر البلاطات */
 try{setTimeout(function(){if(window.MLPAINT)MLPAINT()},300);setTimeout(function(){if(window.MLPAINT)MLPAINT()},1500)}catch(_){}
 if(!fs.length)return;
 if(toTL){const ln=document.querySelector('#lanes .lane[data-k="media"]')||document.querySelector('#lanes .lane');
  const r=ln?ln.getBoundingClientRect():{left:0,top:0,height:20};
  dropToTimeline(fs,r.left+Math.max(0,S.t)*S.zoom,r.top+(r.height||20)/2,S.t);}
 else importFiles(fs);
};
$("#dir").onchange=e=>importFiles(e.target.files);
/* ===== قائمة سطح المكتب: استيراد / تصدير ===== */
function openImportDialog(){const f=$("#file");if(f){window.__importToTimeline=true;f.value="";f.click();return true}toast("مفيش مدخل ملفات");return false}
/* ===== المشروع كملف على القرص (حفظ / حفظ باسم / فتح / آخر الملفات) =====
   القائمة في main.js بتبعت projSave وprojSaveAs وprojOpen، وأوبجكت
   {what:"projOpenPath",path} لملف من «آخر الملفات». الهاندلر ده مكانش موجود
   خالص، فـCtrl+S و«حفظ المشروع» من القائمة كانوا ولا حاجة في النسخة المثبتة. */
function diskApi(){try{return (window.montageNative&&montageNative.proj)||null}catch(e){return null}}
function diskBase(p){return String(p||"").split(/[\\/]/).pop()||"مشروع.goby"}
/* نص المشروع بنفس شكل الحفظ التلقائي (ser + قناع الفيديو)، عشان الملف يتفتح بنفس المسار */
function diskText(){let t="";try{t=(typeof ser==="function")?String(ser()||""):""}catch(e){t=""}
 try{if(t&&typeof autoMaskJSON==="function"){const mk=autoMaskJSON();if(mk)t=t.slice(0,-1)+',"masks":'+JSON.stringify(mk)+"}"}}catch(e){}
 return t}
function diskProjName(){let n="";try{n=String((window.PS&&PS.cur&&PS.cur.name)||"")}catch(e){}
 n=n.replace(/\s*\(مستورد\)\s*$/,"").replace(/[\\/:*?"<>|]/g,"_").trim();return n||"مشروع"}
/* الحفظ: لو المشروع اتفتح/اتحفظ من ملف قبل كده بيكتب عليه على طول، وإلا بيسأل باسم.
   as=true معناها «حفظ باسم» دايماً. */
async function diskSave(as){
 const api=diskApi();if(!api||!api.saveTo)return toast("الحفظ على ملف متاح في النسخة المثبتة بس");
 if(!window.S||!S.clips||!S.clips.length)return toast("مفيش مشروع مفتوح يحفظ");
 const text=diskText();if(!text)return toast("مش قادر أجهّز المشروع للحفظ");
 try{
  let r=null;const cur=window.__gmDiskPath||"";
  if(!as&&cur)r=await api.saveTo({text:text,path:cur});
  if(!r||!r.ok)r=await api.saveAs({text:text,name:diskProjName()});
  if(!r||r.canceled)return;
  if(!r.ok)return toast("فشل الحفظ: "+String(r.err||"?"));
  window.__gmDiskPath=r.path;try{S.dirty=false}catch(e){}
  toast("اتحفظ «"+diskBase(r.path)+"»");
 }catch(e){toast("فشل الحفظ: "+String((e&&e.message)||e))}
}
/* الفتح: الملف نص JSON بنفس شكل المشروع، فبيدخل من نفس مسار الاستيراد (importFile)
   اللي بيفتح المشروع على طول وبيشغّل شريط «اربط الملفات» للناقص. */
async function diskLoad(text,path){
 const p=(path||""),nm=diskBase(p);
 if(!window.PS||!PS.importFile)throw new Error("مخزن المشاريع مش جاهز");
 const rec=await PS.importFile(new File([String(text||"")],nm,{type:"application/json"}));
 /* اسم الملف على القرص هو اسم المشروع، مش «(مستورد)» */
 try{if(rec&&/\(مستورد\)\s*$/.test(String(rec.name||""))){rec.name=String(rec.name).replace(/\s*\(مستورد\)\s*$/,"");if(PS.put)await PS.put("projects",rec)}}catch(e){}
 window.__gmDiskPath=p;
 toast("اتفتح «"+nm+"»");
}
/* رسالة الفتح: الملف اللي اتمسح أو اتحرك لازم يتقال للمستخدم بالاسم وبصراحة،
   مش «ENOENT» ولا فتح مشروع فاضي ولا سكوت. */
function diskErr(err,nm){
 const e=String(err||"");
 if(/ENOENT|no such file|not found|cannot find/i.test(e))return "الملف «"+nm+"» مش موجود — يمكن اتمسح أو اتحرك من مكانه";
 if(/EACCES|permission denied/i.test(e))return "مش قادر أقرا «"+nm+"» — مفيش صلاحية";
 if(/EISDIR/i.test(e))return "«"+nm+"» مجلد مش ملف مشروع";
 return "مش قادر أقرا «"+nm+"»: "+(e||"?");
}
async function diskOpenFile(path){
 const api=diskApi();if(!api||!api.read)return toast("فتح ملف مشروع متاح في النسخة المثبتة بس");
 const nm=diskBase(path);
 try{
  const r=await api.read({path:path});
  if(!r||!r.ok)return toast(diskErr((r&&r.err)||"",nm));
  if(!String(r.text||"").trim())return toast("الملف «"+nm+"» فاضي — مفيش مشروع جواه");
  await diskLoad(r.text,(r.path||path));
 }catch(e){toast(diskErr((e&&e.message)||e,nm))}
}
async function diskOpenDialog(){
 const api=diskApi();if(!api||!api.open)return toast("فتح ملف مشروع متاح في النسخة المثبتة بس");
 try{const r=await api.open();if(!r||r.canceled)return;
  if(!r.ok)return toast("مش قادر أفتح الملف: "+String(r.err||"?"));
  /* ملف اتقرا خلاص في المين بروسيس: مش محتاجين نقراه تاني */
  if(r.text!=null)await diskLoad(r.text,r.path);
  else await diskOpenFile(r.path);
 }catch(e){toast("مش قادر أفتح المشروع: "+String((e&&e.message)||e))}
}
try{
 if(window.montageNative&&typeof window.montageNative.onMenu==="function"){
  window.montageNative.onMenu(what=>{
   /* آخر الملفات بييجي أوبجكت {what:"projOpenPath",path} */
   if(what&&typeof what==="object"){
    if(what.what==="projOpenPath"&&what.path)diskOpenFile(what.path);
    return;
   }
   if(what==="import")openImportDialog();
   else if(what==="export"){const b=$("#bExp");if(b)b.click()}
   else if(what==="selectAll"){selectAllClips()}
   else if(what==="projSave")diskSave(false);
   else if(what==="projSaveAs")diskSave(true);
   else if(what==="projOpen")diskOpenDialog();
  });
 }
}catch(e){}
addEventListener("keydown",e=>{
 if(/INPUT|SELECT|TEXTAREA/.test((e.target&&e.target.tagName)||""))return;
 if((e.ctrlKey||e.metaKey)&&!e.shiftKey&&!e.altKey&&String(e.key||"").toLowerCase()==="o"){e.preventDefault();openImportDialog()}
});
// ================= EXPORT =================
async function slowExport(){if(!window.MediaRecorder)return toast("المتصفح مش بيدعم التصدير");pause();const a=ac(),dest=a.createMediaStreamDestination();
 const ec=document.createElement("canvas");ec.width=S.w;ec.height=S.h;const ex=ec.getContext("2d");
 const stream=ec.captureStream(FPS());dest.stream.getAudioTracks().forEach(t=>stream.addTrack(t));
 const mime=["video/mp4;codecs=avc1","video/webm;codecs=vp9,opus","video/webm"].find(m=>MediaRecorder.isTypeSupported(m));
 const rec=new MediaRecorder(stream,{mimeType:mime,videoBitsPerSecond:8e6}),ch=[];rec.ondataavailable=e=>ch.push(e.data);
 const done=new Promise(r=>rec.onstop=r);S.t=0;S.playing=false;
 /* قبل ما نسجل: قفل كل فيديو على زمن البداية واستنى الـseek يخلص، عشان أول فريم ما يبقاش فاضي */
 const primeSeek=async()=>{const ps=[];for(const c of S.clips){if(c.type!=="media"||!c.el||c.el.tagName!=="VIDEO")continue;
   const lt=S.t-c.start;if(lt<0||lt>c.dur)continue;const want=(c.p.in||0)+lt*(c.p.speed||1);
   try{c.el.pause()}catch(e){}
   if(Math.abs(c.el.currentTime-want)>0.02){ps.push(new Promise(r=>{const h=()=>{c.el.removeEventListener("seeked",h);r()};c.el.addEventListener("seeked",h);setTimeout(r,900)}));try{c.el.currentTime=want}catch(e){}}}
   return Promise.all(ps)};
 await primeSeek();tStart=0;t0=performance.now();startAudio(dest);
 /* صوت الفيديو نفسه: قبل كده كان بيتسجل من كليبات الصوت المنفصلة بس، فالفيديو بصوته كان يطلع بدون صوته.
    بنشغّل نسخة صوتية من نفس الملف على الـdestination (عنصر الفيديو مقفول على الفريمات فمش بينفع ناخد منه صوت). */
 const expAud=[];
 try{for(const c of S.clips){if(c.type!=="media"||!c.el||c.el.tagName!=="VIDEO"||c.p.mute)continue;
   const src0=c.el.currentSrc||c.el.src;if(!src0)continue;
   try{const au=document.createElement("audio");au.src=src0;au.preload="auto";au.crossOrigin="anonymous";
     const node=a.createMediaElementSource(au);const gg=a.createGain();
     gg.gain.value=clamp((c.p.vol??1)*(c.p.gain??1));node.connect(gg);gg.connect(dest);gg.connect(a.destination);
     c.el.muted=true;c.__wasMuted=false;expAud.push({au,start:Math.max(0,c.start),in:(c.p.in||0),dur:c.dur});}catch(e){}
 }}catch(e){}
 /* صوت الفيديو اللي جوه مشهد/قالب: كان ناقص خالص (بيتصدّر صورة بلا صوت).
    بنحسب مقاطع الصوت بنفس منطق mediaT (سرعة/تكرار) وبنشغّل كل مقطع بإزاحته. */
 const expAudSeg=[];
 try{for(const c of S.clips){
   if(c.type!=="studio"||!c.st)continue;
   const pp=c.st.params||{};if(!pp.img)continue;
   let m=null;try{m=(S.media||[]).find(x=>x.name===pp.img)}catch(e){}
   if(!m||m.kind!=="video"||!m.el)continue;
   if(pp.mute)continue;
   const src0=m.el.currentSrc||m.el.src;if(!src0)continue;
   const speed=Math.max(.1,+(pp.speed||1));
   const durV=(isFinite(m.el.duration)&&m.el.duration>0)?m.el.duration:(+m.dur||0);
   if(!durV)continue;
   const mt=(t)=>{const loop=(pp.mLoop!=0),rep=Math.max(0,+(pp.mRep||0));const x=Math.max(0,t)*speed;
     if(!loop)return Math.max(0,Math.min(x,durV-.001));
     if(rep>0){const mx=durV*rep;return x>=mx?durV-.001:x%durV}
     return x%durV};
   const off0=Math.max(0,Math.min(mt(0),durV-.05));
   const loop=(pp.mLoop!=0),rep=Math.max(0,+(pp.mRep||0));
   const segs=[];
   if(!loop){segs.push({at:0,off:off0,len:Math.max(0,Math.min(c.dur,(durV-off0)/speed))})}
   else{const maxLen=rep>0?Math.min(c.dur,rep*durV/speed):c.dur;let t=0,off=off0;
     while(t<maxLen-.02&&segs.length<300){const len=Math.min((durV-off)/speed,maxLen-t);segs.push({at:t,off:off,len:len});t+=len;off=0}}
   if(!segs.length)continue;
   try{const au=document.createElement("audio");au.src=src0;au.preload="auto";au.crossOrigin="anonymous";
     const node=a.createMediaElementSource(au);const gg=a.createGain();
     gg.gain.value=clamp((pp.vol??1)*(pp.gain??1));node.connect(gg);gg.connect(dest);gg.connect(a.destination);
     try{au.playbackRate=speed}catch(e){}
     expAud.push({au:au});
     segs.forEach(sg=>expAudSeg.push({au:au,at:Math.max(0,c.start)+sg.at,off:sg.off,len:sg.len}));
   }catch(e){}
 }}catch(e){}
 expAudSeg.sort((p,q)=>p.at-q.at);
 expAudSeg.forEach(sg=>{try{const delay=Math.max(0,sg.at)*1000;
   const go=()=>{try{sg.au.currentTime=sg.off;sg.au.play().catch(()=>{})}catch(e){}
     if(isFinite(sg.len)&&sg.len>0)setTimeout(()=>{try{sg.au.pause()}catch(e){}},Math.max(30,sg.len*1000))};
   if(delay)setTimeout(go,delay);else go();
 }catch(e){}});
 expAud.forEach(o=>{if(!isFinite(o.start))return;try{const delay=Math.max(0,o.start)*1000;
   if(delay)setTimeout(()=>{try{o.au.currentTime=o.in;o.au.play().catch(()=>{})}catch(e){}},delay);
   else{o.au.currentTime=o.in;o.au.play().catch(()=>{})}}catch(e){}});
 rec.start(500);
 /* التصدير بيقفل كل فيديو على الزمن الصح بدل ما يسيبه شغال: قبل كده كان الفيديو بيكمل تشغيل لوحده
    فالإطار المصدَّر ما كانش بيطابق لحظة التايم لاين (الاوفرلاي صح والفيديو مزحوط زمنيًا). */
 const _spP=new Map();
function scenePrimeReady(){
 let ready=true;
 try{
  for(const c of (S.clips||[])){
   if(c.type!=="studio"||!c.st)continue;
   const lt=S.t-c.start;if(lt<0||lt>c.dur)continue;
   const pp=c.st.params||{};if(!pp.img)continue;
   let isVid=false;
   try{const m=(S.media||[]).find(x=>x.name===pp.img);isVid=!!(m&&m.kind==="video")}catch(e){}
   if(!isVid)continue;
   const tool=(window.STC&&STC.get)?STC.get(c.st.tool):null;
   if(!tool||typeof tool.primeOne!=="function")continue;
   const key=lt.toFixed(3);
   const rec=_spP.get(c.id);
   if(rec&&rec.key===key){if(!rec.done)ready=false;continue}
   const nr={key:key,done:false};_spP.set(c.id,nr);
   Promise.resolve().then(()=>tool.primeOne(pp,lt)).then(()=>{nr.done=true}).catch(()=>{nr.done=true});
   ready=false;
  }
 }catch(e){}
 return ready;
}
const expSeek=()=>{let ready=scenePrimeReady();for(const c of S.clips){if(c.type!=="media"||!c.el||c.el.tagName!=="VIDEO")continue;
  const lt=S.t-c.start;if(lt<0||lt>c.dur)continue;const want=(c.p.in||0)+lt*(c.p.speed||1);
  if(c.el.paused===false)try{c.el.pause()}catch(e){}
  if(c.el.seeking||Math.abs(c.el.currentTime-want)>0.05){ready=false;if(Math.abs(c.el.currentTime-want)>0.05)try{c.el.currentTime=want}catch(e){}}}
  return ready};
 try{if(window.STCLIP)STCLIP.pq=1}catch(e){}
 const b=$("#bExp");let lf=-1;const step=()=>{const raw=(performance.now()-t0)/1000;if(raw>=S.dur){rec.stop();return}const fr=Math.floor(raw*FPS());if(fr===lf){requestAnimationFrame(step);return}lf=fr;S.t=fr/FPS();
  const ready=expSeek();if(!ready&&performance.now()-(window.__expLastDraw||0)<260){requestAnimationFrame(step);return}
  window.__expLastDraw=performance.now();
  draw(ex,S.t,S.w,S.h,1);b.textContent="تصدير "+Math.round(S.t/S.dur*100)+"%";requestAnimationFrame(step)};step();await done;
 S.playing=false;stopAudio();try{expAud.forEach(o=>{try{o.au.pause()}catch(e){}});for(const c of S.clips){if(c.type==="media"&&c.el&&c.el.tagName==="VIDEO"&&c.__wasMuted===false)c.el.muted=!!c.p.mute}}catch(e){}b.textContent="تصدير فيديو";const blob=new Blob(ch,{type:mime.split(";")[0]}),ext=mime.includes("mp4")?"mp4":"webm";
 if(window.AndroidApp){const nm="montage-"+Date.now()+"."+ext;if(AndroidApp.beginSave(nm,blob.type)){const CH=3*1024*512;for(let o=0;o<blob.size;o+=CH){const b64=await new Promise(r=>{const fr=new FileReader();fr.onload=()=>r(fr.result.split(",")[1]);fr.readAsDataURL(blob.slice(o,o+CH))});AndroidApp.appendChunk(b64)}toast("اتحفظ: "+AndroidApp.finishSave())}}
 else{const u=URL.createObjectURL(blob),l=document.createElement("a");l.href=u;l.download="video."+ext;l.click()}S.t=0;req();toast("تم التصدير")}
// ================= DEMO PROJECT =================
function demo(){
 /* الديمو مشروع عرض مش شغل المستخدم: مايتحفظش تلقائي أبدًا ولا يمسح مشروع محفوظ */
 S.__demo=true; S.pid=S.pid||("p"+Date.now());
 addClip({type:"bg",track:"bg",kind:"clay",pal:0,start:0,dur:12,p:{}},false);
 addClip({type:"fx",track:"fx",kind:"vignette",start:0,dur:12},false);addClip({type:"fx",track:"fx",kind:"grain",start:0,dur:12},false);addClip({type:"fx",track:"fx",kind:"dust",start:0,dur:12},false);
 addClip({type:"shape",track:"shape",kind:"circle",start:.3,dur:5,p:{col:"#ff7ab6",w:.34,h:.34,x:.5,y:.3,soft:true,float:true},trIn:"pop"},false);
 addClip({type:"shape",track:"shape",kind:"star",start:1.2,dur:4.5,p:{col:"#fbbf24",w:.16,h:.16,x:.78,y:.18,soft:true,float:true,rot:.3},trIn:"spin"},false);
 addClip({type:"text",track:"text",text:"افتكاسات",start:.8,dur:4,p:{size:190,col:"#fff",anim:"pop",glow:"#6c8cff",y:.3},trOut:"fade"},false);
 addClip({type:"text",track:"text",text:"مونتاج بسيط وسريع بإمكانيات كبيرة",start:2.2,dur:6,p:{size:80,col:"#ffd166",anim:"fadeUp",y:.55},trOut:"blur"},false);
 addClip({type:"text",track:"text",text:"اسحب، قص، وصدّر",start:5,dur:6,p:{size:64,col:"#fff",pill:"#6c8cffcc",anim:"slideR",y:.72}},false);
 addClip({type:"audio",track:"audio",synth:"whoosh",start:.2,dur:.7,p:{vol:.4}},false);addClip({type:"audio",track:"audio",synth:"pop",start:.45,dur:.18,p:{vol:.5}},false);addClip({type:"audio",track:"audio",synth:"sparkle",start:2.2,dur:.9,p:{vol:.3}},false);
 S.sel=null;hist=[];
}
// ================= UPDATER =================

/* شريط تحديث غير مُقاطِع: مفيش reload ولا ريستارت من عندنا — القرار للمستخدم */
function updateBanner(ver){
  try{
    var id="updBar";var old=document.getElementById(id);if(old)old.remove();
    var b=document.createElement("div");b.id=id;
    b.style.cssText="position:fixed;inset-inline:0;bottom:0;z-index:9999;display:flex;gap:10px;align-items:center;justify-content:center;padding:8px 12px;background:#1b2436;color:#e8eefc;border-top:1px solid #3a4a68;font:600 13px Cairo,sans-serif";
    var t=document.createElement("span");t.textContent=(window.I18N&&I18N.lang==="en")?"Update "+ver+" is ready. Save your work, then restart when you want.":"تحديث "+ver+" جاهز — احفظ شغلك، وشغّل النسخة الجديدة وقت ما تحب";
    var go=document.createElement("button");go.textContent=(window.I18N&&I18N.lang==="en")?"Restart now":"شغّل النسخة الجديدة";
    go.style.cssText="padding:5px 12px;border-radius:8px;border:0;background:#3d7bfd;color:#fff;font:700 13px Cairo,sans-serif;cursor:pointer";
    go.onclick=function(){ if(document.body.dataset.dirty==="1" && !confirm((window.I18N&&I18N.lang==="en")?"Unsaved work may be lost. Continue?":"في شغل مش محفوظ. أكمل؟"))return; location.reload(); };
    var x=document.createElement("button");x.textContent="✕";x.style.cssText="background:none;border:0;color:#9fb0c8;cursor:pointer;font-size:15px";
    x.onclick=function(){b.remove()};
    b.appendChild(t);b.appendChild(go);b.appendChild(x);document.body.appendChild(b);
  }catch(e){}
}


/* حالة التحديث جوه التطبيق (نسخة سطح المكتب): بتعرض النسخة والحالة، والريستارت بقرار المستخدم */
function updateBannerEx(text,btnText,onClick,spinner){
  try{
    var id="updBar";var old=document.getElementById(id);if(old)old.remove();
    if(!text)return;
    var b=document.createElement("div");b.id=id;
    b.style.cssText="position:fixed;inset-inline:0;bottom:0;z-index:9999;display:flex;gap:10px;align-items:center;justify-content:center;padding:8px 12px;background:#1b2436;color:#e8eefc;border-top:1px solid #3a4a68;font:600 13px Cairo,sans-serif";
    var t=document.createElement("span");t.textContent=text;b.appendChild(t);
    if(btnText){var go=document.createElement("button");go.textContent=btnText;
      go.style.cssText="padding:5px 12px;border-radius:8px;border:0;background:#3d7bfd;color:#fff;font:700 13px Cairo,sans-serif;cursor:pointer";
      go.onclick=onClick;b.appendChild(go)}
    if(!spinner){var x=document.createElement("button");x.textContent="✕";x.style.cssText="background:none;border:0;color:#9fb0c8;cursor:pointer;font-size:15px";x.onclick=function(){b.remove()};b.appendChild(x)}
    document.body.appendChild(b);
  }catch(e){}
}
(function nativeUpdateUI(){
  try{
    var n=window.montageNative&&window.montageNative.update;
    if(!n||!n.onState)return;
    var EN=function(){try{return window.I18N&&I18N.lang==="en"}catch(e){return false}};
    n.onState(function(st){
      if(!st)return;
      if(st.state==="checking")updateBannerEx(EN()?"Checking for updates…":"بيتحقق من التحديثات…",null,null,true);
      else if(st.state==="downloading"){
        var mb=function(b){return Math.round((b||0)/104857.6)/10};
        var txt=(EN()?"Downloading update ":"بينزّل التحديث ")+(st.percent||0)+"%";
        if(st.total)txt+=" — "+mb(st.total)+" MB";
        if(st.total&&st.full&&st.total<st.full*0.95)txt+=(EN()?" (delta, full installer "+mb(st.full)+" MB)":" (دلتا — النسخة الكاملة "+mb(st.full)+" م.ب)");
        updateBannerEx(txt,null,null,true);
      }
      else if(st.state==="current"){var b=document.getElementById("updBar");if(b)b.remove()}
      else if(st.state==="ready"){
        var mb2=function(b){return Math.round((b||0)/104857.6)/10};
        var t2=(EN()?"Update "+st.version+" is ready — restart when you like":"تحديث "+st.version+" جاهز — شغّل النسخة الجديدة وقت ما تحب");
        if(st.full)t2+=(EN()?"  ·  installer "+mb2(st.full)+" MB":"  ·  الملف الكامل "+mb2(st.full)+" م.ب");
        updateBannerEx(t2,(EN()?"Restart now":"شغّل النسخة الجديدة"),function(){try{n.restart()}catch(e){}});
      }
      else if(st.state==="error")updateBannerEx(EN()?"Update check failed":"تعذّر التحقق من التحديث",EN()?"Retry":"حاول تاني",function(){try{n.check()}catch(e){}});
    });
  }catch(e){}
})();


/* أزرار النافذة (سطح المكتب بس): إغلاق/تكبير/تصغير مرسومة جوه شريطنا، ومش بتظهر في نسخة الويب */
(function winCtlUI(){
  try{
    var n=window.montageNative&&window.montageNative.winCtl;
    if(!n)return;
    document.documentElement.classList.add('native');
    var top=document.querySelector('#top');if(!top||document.getElementById('winCtl'))return;
    var wrap=document.createElement('div');wrap.id='winCtl';
    wrap.style.cssText='display:flex;gap:6px;align-items:center;margin-inline-start:10px;-webkit-app-region:no-drag';
    function mk(label,title,fn,cls){var b=document.createElement('button');b.type='button';b.textContent=label;b.title=title;b.className='wbtn'+(cls?' '+cls:'');b.onclick=fn;return b}
    wrap.appendChild(mk("—","تصغير",function(){n.min()}));
    wrap.appendChild(mk("▢","تكبير / استعادة",function(){n.max()}));
    wrap.appendChild(mk("✕","إغلاق",function(){n.close()},"wclose"));
    top.appendChild(wrap);
  }catch(e){}
})();

/* رقم النسخة ظاهر جنب اسم المشروع — بيتقرأ من version.json وقت التشغيل،
   فالمستخدم يقدر يعرف النسخة اللي شغالة من غير ما يفتح خصائص الملف. */
/* كاميرا 3D (مدار 360° + كيفريمات): الكود واللوحة كانوا موجودين بس مفيش زرار
   بيفتحهم، فالميزة كانت مستخبية. الزرار ده في الشريط العلوي بيفتح اللوحة. */
window.openCam3=function(){try{
 if(!window.CAM3){try{toast("كاميرا 3D لسه بتحمّل، جرّب تاني")}catch(e){};return}
 /* الفتح بقى من الزرار بس: paint() بيحدّث المحتوى ومش بيفتح اللوحة */
 if(CAM3.open)CAM3.open();else CAM3.paint();
}catch(e){try{toast("كاميرا 3D مش متاحة: "+((e&&e.message)||e))}catch(_){}}};
/* النسخة المعروضة = النسخة اللي الكود اللي شغال اتبني منها (window.BUILD_VERSION بيحطها build.py)،
   مش النسخة اللي على السيرفر. قبل كده كان بيقرا version.json فكان بيقول «آخر نسخة» وهو شغال نسخة قديمة.
   ولو السيرفر أحدث من اللي شغال، بنمسح الكاش والـSW ونعمل تحميل مرة واحدة (بحماية من التكرار). */
function healStale(serverV){try{
 const k="goby_heal_"+serverV;
 if(sessionStorage.getItem(k)==="1")return;
 sessionStorage.setItem(k,"1");
 (async()=>{
  try{const ks=await caches.keys();await Promise.all(ks.map(x=>caches.delete(x)))}catch(_){}
  try{const rs=await navigator.serviceWorker.getRegistrations();await Promise.all(rs.map(r=>r.unregister()))}catch(_){}
  /* كاش HTTP بتاع Pages (max-age=600) بيفضل يخدم نفس الملف حتى بعد مسح caches،
     فبنجبر إعادة تحقق للملفات الأساسية قبل التحميل. */
  try{await Promise.all(["app.js","sw.js","index.html","version.json"].map(u=>fetch(u+"?h="+Date.now(),{cache:"reload"})))}catch(_){}
  location.reload();
 })();
}catch(e){}}
(function verTag(){try{
 const el=document.getElementById("verTag");if(!el)return;
 const build=String(window.BUILD_VERSION||VERSION||"").trim();
 const set=(v,stale)=>{const t=String(v||"").trim();if(/^\d+(\.\d+)+$/.test(t)){
   el.textContent="v"+t+(stale?" ⚠":"");
   el.title=stale?("الكود الشغال نسخة "+t+" والسيرفر عليه نسخة أحدث — بيتحدّث دلوقتي"):("النسخة الشغالة فعلاً: "+t)}};
 set(build,false);
 fetch("version.json?"+Date.now(),{cache:"no-store"}).then(r=>r.json()).then(v=>{
  const sv=String((v&&v.version)||"").trim();
  /* المقارنة بتشتغل بس لما الكود يكون مبني بختم BUILD_VERSION — ملف التطوير في الجذر مالوش ختم،
     ولو قارناه بالنسخة اللي على السيرفر كان هيفضل يعمل reload في حلقة. */
  if(!/^\d+(\.\d+)+$/.test(sv)||!window.BUILD_VERSION)return;
  const cmp=(a,b)=>{const A=a.split('.').map(Number),B=b.split('.').map(Number);for(let i=0;i<Math.max(A.length,B.length);i++){const x=A[i]||0,y=B[i]||0;if(x!==y)return x>y?1:-1}return 0};
  if(cmp(sv,build)>0){set(build,true);healStale(sv)}
 }).catch(()=>{});
}catch(e){}})();
async function checkUpdate(manual){try{const r=await fetch("version.json?"+Date.now(),{cache:"no-store"});const v=await r.json();
  const localV=(window.BUILD_VERSION||VERSION||'0');
  const cmp=(a,b)=>{const A=String(a).split('.').map(Number),B=String(b).split('.').map(Number);for(let i=0;i<Math.max(A.length,B.length);i++){const x=A[i]||0,y=B[i]||0;if(x!==y)return x>y?1:-1}return 0};
  const newer=/^\d+(\.\d+)*$/.test(String(v.version))&&cmp(v.version,localV)>0;
  if(newer&&/^https?:$/.test(location.protocol)){
   try{const reg=await navigator.serviceWorker?.getRegistration();await reg?.update()}catch(e){}
   try{const ks=await caches.keys();await Promise.all(ks.map(x=>caches.delete(x)))}catch(e){}
   updateBanner(v.version)
  }else if(manual)toast("أنت على آخر نسخة "+localV);
  try{const el=document.getElementById("verTag");if(el&&localV)el.textContent="v"+localV}catch(e){}}catch(e){manual&&toast("مفيش نت، شغال بالنسخة المحفوظة")}}
if("serviceWorker"in navigator&&/^https?:$/.test(location.protocol))navigator.serviceWorker.register("sw.js").catch(()=>{});
setInterval(()=>checkUpdate(false),600000);
// ================= INIT =================
S.q=.5;sizeCanvas();
try{if(pqManual()){const v=+(localStorage.getItem(PQ_KEY)||0);if(v>0){S.q=v;window.__pqCeil=v;sizeCanvas();qLabel()}}}catch(e){}
/* أي لمسة من المستخدم معناها إن الشغل بقى شغله، مش الديمو */
["pointerdown","keydown"].forEach(function(ev){addEventListener(ev,function(){try{S.__demo=false}catch(e){}},true)});
/* الإقلاع: لو فيه مشروع محفوظ تلقائيًا من جلسة سابقة، منفتحش الديمو خالص —
   كان الديمو بيتحفظ فوق مشروع المستخدم قبل ما الاسترجاع يشتغل. */
(function bootPick(){
 /* المستخدم: «مش عايز أفتح البرنامج ألاقي مشروع فيه ١٢ عنصر». الإقلاع بقى تايم لاين
    فاضي — والديمو ما بقاش بيتحمّل لوحده (فضّل مكانه زرار «مشروع ستيك مان» في الأدوات).
    المشروع المحفوظ تلقائيًا بيتسترجع زي ما هو. */
 let j=null;try{j=JSON.parse(localStorage.getItem("montage-autosave")||"null")}catch(e){}
 if(j&&j.clips&&j.clips.length&&!j.demo)return;   /* هيترجع في restoreAuto */
 S.__demo=false;
})();buildTabs();buildGrid();buildTL();insp();renderNow();
document.fonts.load('800 40px "Cairo"').then(req);
document.fonts.load('900 40px "Cairo Black"').then(req);
addEventListener("resize",()=>{buildTL()});
window.__S=S;/* S معرّف بـlet فمش على window تلقائيًا. موديولات كتير (st-card، studio، alley_scene) بتقراه من window.S فكانت بتاخد قيم افتراضية بدل قيم المشروع. */try{window.S=S}catch(e){}window.__seek=seek;window.__drawFrame=(ctx,t,w,h)=>draw(ctx,t,w,h,1,{});window.__sel=id=>{S.sel=id;buildTL();insp()};
{const h=new URLSearchParams(location.hash.slice(1));if(h.get("t"))seek(+h.get("t"));if(h.get("sel")){const c=S.clips.filter(x=>x.type===h.get("sel"))[0];c&&(S.sel=c.id,buildTL(),insp())}if(h.get("tab")){tab=h.get("tab");buildTabs();buildGrid()}}

// ================= CONTEXT MENU =================
let clipboard=null;const cm=document.createElement("div");cm.id="cm";document.body.appendChild(cm);
function hideCM(){cm.style.display="none"}
addEventListener("pointerdown",e=>{/* فروع القائمة (الصوت/التأثيرات) بتتعمل في body مش جوه #cm،
  فلما تدوس على زرار في الفرع الشرط ده كان بيقفل القائمة قبل ما الـclick يوصل
  للزرار — يعني كل أوامر الفرع (كتم، مستوى الصوت، فصل الصوت) مكانتش بتتنفذ. */
 if(cm.contains(e.target))return;
 try{if(e.target&&e.target.closest&&e.target.closest(".cmFly"))return}catch(x){}
 hideCM()});
/* ===== نوافذ صغيرة لقائمة الكليك يمين (سطوع/شفافية/تلاشي) ===== */
function miniPanel(title,rows,onApply){
 const el=document.getElementById("cmMini");if(el)el.remove();
 const box=document.createElement("div");box.id="cmMini";
 box.style.cssText="position:fixed;z-index:70;min-width:220px;background:#1e1f23fa;border:1px solid var(--ac);border-radius:12px;padding:10px;box-shadow:0 14px 40px #000c;direction:rtl;font:700 12px Cairo,system-ui,sans-serif;color:#e7e8ea";
 box.innerHTML='<div style="display:flex;align-items:center;gap:6px;margin-bottom:8px"><b style="flex:1">'+title+'</b><button id="cmMiniX" style="min-width:26px;padding:2px 6px">×</button></div>';
 rows.forEach(r=>{
  const row=document.createElement("label");row.style.cssText="display:flex;align-items:center;gap:8px;margin:6px 0;font-weight:600";
  row.innerHTML='<span style="flex:1">'+r.label+'</span><input type="range" min="'+r.min+'" max="'+r.max+'" step="'+r.step+'" value="'+r.value+'" style="flex:1.4"><b style="min-width:34px;text-align:end">'+r.value+'</b>';
  const inp=row.querySelector("input"),out=row.querySelector("b");
  inp.oninput=()=>{out.textContent=(+inp.value).toFixed(r.dec||0);r.set&&r.set(+inp.value)};
  box.appendChild(row);
 });
 const ok=document.createElement("button");ok.textContent="تم";ok.className="pri";
 ok.style.cssText="width:100%;margin-top:8px;padding:6px";
 ok.onclick=()=>{try{onApply&&onApply()}catch(e){};box.remove()};
 box.appendChild(ok);
 document.body.appendChild(box);
 const r=document.getElementById("cm").getBoundingClientRect();
 box.style.left=Math.max(6,Math.min(r.left-box.offsetWidth-6,innerWidth-box.offsetWidth-6))+"px";
 box.style.top=Math.max(8,Math.min(r.top,innerHeight-box.offsetHeight-8))+"px";
 box.querySelector("#cmMiniX").onclick=()=>box.remove();
 return box;
}
function focusInspWord(word){const el=document.getElementById("insp");if(!el)return;
 try{const sec=[...el.querySelectorAll("h3,h4,.inspSecT,label,div")].find(x=>(x.textContent||"").trim().startsWith(word));if(sec)sec.scrollIntoView({block:"center"})}catch(e){}
 el.classList.add("flashp");setTimeout(()=>el.classList.remove("flashp"),900);try{insp()}catch(e){}}

/* الفروع بقت في body (عشان #cm عنده backdrop-filter وoverflow فب يقص أي fixed جواه)،
   فلازم تتقفل مع القائمة: أول ما #cm يتخفي أو Esc يتدوس. */
(function(){let n=0;const hook=()=>{const cm=document.getElementById("cm");if(!cm){if(++n<80)setTimeout(hook,150);return}
 const hide=()=>{try{document.querySelectorAll(".cmFly").forEach(f=>f.style.display="none")}catch(e){}};
 try{new MutationObserver(()=>{try{if(getComputedStyle(cm).display==="none")hide()}catch(e){}}).observe(cm,{attributes:true,attributeFilter:["style","class"]})}catch(e){}
 document.addEventListener("keydown",e=>{if(e.key==="Escape")hide()},true);
};hook()})();
function showCM(x,y,c){try{document.querySelectorAll(".cmFly").forEach(f=>f.remove())}catch(e){};if(!isSel(c)){S.msel=[c.id];S.sel=c.id}else if(!S.sel)S.sel=c.id;buildTL();insp();const it=[];const vid=c.type==="media"&&c.el&&c.el.tagName==="VIDEO",aud=c.type==="audio";
 /* قائمة الكليك يمين زي كمتازيا: أوامر العنصر في المستوى الأول، والإعدادات
    الكتيرة في فرعين بس (التأثيرات والصوت). الحركة مش فرع هنا — مكانها لوحة
    خصائص العنصر. */
 const sep=()=>it.push(["-"]);
 const visual=["text","shape","media","bg","fx","code","studio"].includes(c.type);
 it.push(["split","قص عند المؤشر",split]);
 it.push(["copy","نسخ",()=>{clipboard=JSON.parse(JSON.stringify({...c,el:undefined,buf:undefined}));clipboard._src=c;toast("تم النسخ")}]);
 if(clipboard)it.push(["paste","لصق عند المؤشر",pasteClip]);
 it.push(["dup","تكرار",dup]);
 sep();
 it.push(["del","حذف",delSel]);
 it.push(["rip","حذف وسد الفراغ",ripple]);
 it.push(["gap","أدرج فراغ قبل العنصر…",()=>askInsertGap(c.track)]);
 it.push(["gap","اقفل فراغات المسار",()=>closeGaps(c.track)]);
 it.push(["gap","اقفل الفراغات — كل المسارات",()=>closeGaps()]);
 sep();
 if(visual){
  const g=()=>{c.g=c.g||{};return c.g};
  const fxItems=[
   ["props","تلوين وتصحيح الألوان",()=>{S.sel=c.id;focusInspWord("تلوين")}],
   ["fx","فلاتر جاهزة",()=>fxMenu(x,y,c)],
   ["props","سطوع وتباين",()=>{
     const cur=c.g||{};
     miniPanel("سطوع وتباين",[
      {label:"السطوع",min:-1,max:1,step:.01,value:cur.ex||0,dec:2,set:v=>{g().ex=v;req()}},
      {label:"التباين",min:.4,max:2,step:.01,value:(cur.ct==null?1:cur.ct),dec:2,set:v=>{g().ct=v;req()}}
     ],()=>{buildTL();insp();req();toast("اتظبط السطوع والتباين")})}],
   ["props","شفافية العنصر",()=>{
     const cur=(c.p&&c.p.op!=null)?c.p.op:1;
     miniPanel("شفافية العنصر",[
      {label:"الشفافية",min:0,max:1,step:.01,value:cur,dec:2,set:v=>{c.p=c.p||{};c.p.op=v;req()}}
     ],()=>{buildTL();insp();req();toast("شفافية "+Math.round(((c.p&&c.p.op!=null)?c.p.op:1)*100)+"%")})}],
   ["-"],
   ["rev","إزالة الخلفية (كرومـا)",()=>{snap();c.p=c.p||{};c.p.key=!c.p.key;
     if(c.p.key){if(c.p.keyCol==null)c.p.keyCol="#00ff00";if(c.p.keyTol==null)c.p.keyTol=.35;if(c.p.keySoft==null)c.p.keySoft=.15}
     buildTL();insp();req();toast(c.p.key?"الكرومـا اتفعّلت — عدّل اللون والتسامح من لوحة الخصائص":"الكرومـا اتشالت")}],
   ["rev","تحويل لمقياس رمادي",()=>{snap();c.g=c.g||{};const on=!(c.g.sa===0);c.g.sa=on?0:1;buildTL();insp();req();toast(on?"العنصر بقى أبيض وأسود":"رجعت الألوان")}],
   ["-"],
   ["fx","إضافة تأثير جديد…",()=>fxMenu(x,y,c)]
  ];
  it.push(["sub","التأثيرات",fxItems]);
 }
 if(vid||aud){
  const audItems=[
   ["vol","مستوى الصوت",()=>volMenu(x,y,c)],
   ["rev",(c.p&&c.p.mute?"إلغاء الكتم":"كتم"),()=>{snap();c.p=c.p||{};c.p.mute=!c.p.mute;buildTL();insp();req();toast(c.p.mute?"العنصر مكتوم":"الصوت رجع")}],
   ["time","تلاشي الدخول والخروج",()=>{
     const cur=c.p||{};
     miniPanel("تلاشي الصوت (ثانية)",[
      {label:"تلاشي الدخول",min:0,max:3,step:.05,value:cur.fi||0,dec:2,set:v=>{c.p=c.p||{};c.p.fi=v}},
      {label:"تلاشي الخروج",min:0,max:3,step:.05,value:cur.fo||0,dec:2,set:v=>{c.p=c.p||{};c.p.fo=v}}
     ],()=>{buildTL();insp();req();toast("التلاشي اتظبط")})}],
   ["-"],
   ["detach","فصل الصوت عن الفيديو",()=>detach(c)]
  ];
  it.push(["sub","الصوت",audItems]);
 }
 sep();
 it.push(["props","خصائص العنصر",()=>{const el=document.getElementById("insp");if(el){el.scrollIntoView({block:"nearest"});el.classList.add("flashp");setTimeout(()=>el.classList.remove("flashp"),900)}insp();toast("خصائص «"+label(c)+"» في اللوحة")}]);
 it.push(["group",(c.gid!=null?"فك المجموعة":"اعمل مجموعة من المحدد"),()=>{try{if(c.gid!=null)window.EDIT5.ungroup();else window.EDIT5.group()}catch(e){toast("المجموعات مش جاهزة")}}]);
 cm.innerHTML="";cm.dataset.gmGroups="1";
 const mkBtn=(ic,l,fn)=>{const b=document.createElement("button");b.innerHTML=ICON(ic,24)+"<span>"+l+"</span>";b.onclick=()=>{hideCM();fn()};return b};
 const mkSep=()=>{const d=document.createElement("div");d.className="gmcmsep";
  d.style.cssText="height:1px;background:#ffffff22;margin:7px 6px;border-radius:1px;flex:0 0 auto";return d};
 const fillFly=(box,items)=>{items.forEach(row=>{
   if(row[0]==="-"){box.appendChild(mkSep());return}
   box.appendChild(mkBtn(row[0],row[1],row[2]));
 })};
 const mkSub=(l,items)=>{
  const b=document.createElement("button");b.className="cmHasSub";b.type="button";
  b.innerHTML=ICON(l==="الصوت"?"vol":"fx",24)+"<span>"+l+"</span><i class=\"cmArrow\">‹</i>";
  const fly=document.createElement("div");fly.className="cmFly";fly.dataset.uxc="1"; /* فرع تابع للقائمة: بيتقفل معاها */
  fillFly(fly,items);document.body.appendChild(fly);
  b.addEventListener("mouseenter",()=>{
   document.querySelectorAll(".cmFly").forEach(f=>{if(f!==fly)f.style.display="none"});
   fly.style.display="flex";
   const br=b.getBoundingClientRect(),fr=fly.getBoundingClientRect();
   let left=br.left-fr.width-6; if(left<6)left=Math.min(innerWidth-fr.width-6,br.right+6);
   let top=br.top; if(top+fr.height>innerHeight-8)top=Math.max(8,innerHeight-fr.height-8);
   fly.style.left=Math.max(6,left)+"px";fly.style.top=Math.max(6,top)+"px";
  });
  b.addEventListener("mouseleave",e=>{if(!fly.contains(e.relatedTarget))fly.style.display="none"});
  fly.addEventListener("mouseleave",e=>{if(!b.contains(e.relatedTarget))fly.style.display="none"});
  return b;
 };
 it.forEach(([ic,l,f])=>{if(ic==="-"){cm.appendChild(mkSep());return}
  if(ic==="sub"){cm.appendChild(mkSub(l,f));return}
  cm.appendChild(mkBtn(ic,l,f))});
 cm.style.display="flex";cm.style.left=Math.max(6,Math.min(x,innerWidth-210))+"px";
 /* لو القائمة أطول من الشاشة: بنقسمها عمودين بالعدد، ونقطة القطع بتتزحلق لأقرب فاصل
    مجموعة عشان ما يبقاش عمود بيبدأ بأمر تايه من مجموعة تانية. التوزيع بس — الترتيب
    والمجموعات زي ما هي. بيحصل بعد ما كل الموديولات تضيف أوامرها (مش وقت البناء). */
 requestAnimationFrame(()=>setTimeout(()=>{const m=document.getElementById("cm");if(!m||m.style.display==="none")return;
  const cols=[...m.querySelectorAll(".cmCol")];
  if(cols.length){const f=document.createDocumentFragment();cols.forEach(c=>{while(c.firstChild)f.appendChild(c.firstChild)});m.appendChild(f);cols.forEach(c=>c.remove())}
  m.style.height="";m.style.maxHeight="none";m.style.overflow="visible";m.style.flexFlow="";m.style.alignContent="";m.style.maxWidth="";m.style.width="";m.style.paddingTop="";
  const av=innerHeight-16;
  if(m.scrollHeight>av){
   const xb=[...m.querySelectorAll("button")].find(b=>b.textContent.trim()==="×");
   const kids=[...m.childNodes].filter(n=>n!==xb&&!(n.nodeType===3&&!n.textContent.trim()));
   const isSep=n=>n.nodeType===1&&(n.classList.contains("gmcmsep")||n.tagName==="HR");
   const hOf=n=>n.getBoundingClientRect?n.getBoundingClientRect().height:0;
   const total=kids.reduce((a,n)=>a+hOf(n),0);let acc=0,cut=kids.length;
   for(let k=0;k<kids.length;k++){acc+=hOf(kids[k]);if(acc>=total/2){cut=k+1;break}}
   let best=cut;
   for(let d=0;d<kids.length;d++){
    if(cut+d<=kids.length&&(cut+d===kids.length||isSep(kids[cut+d-1]))){best=cut+d;break}
    if(cut-d>0&&isSep(kids[cut-d-1])){best=cut-d;break}}
   const c1=document.createElement("div"),c2=document.createElement("div");
   c1.className="cmCol";c2.className="cmCol";
   c1.style.cssText=c2.style.cssText="display:flex;flex-direction:column;min-width:200px";
   kids.slice(0,best).forEach(n=>c1.appendChild(n));kids.slice(best).forEach(n=>c2.appendChild(n));
   m.appendChild(c1);m.appendChild(c2);
   m.style.flexFlow="row";m.style.alignItems="flex-start";m.style.maxHeight="none";
   m.style.width=Math.min(m.scrollWidth,innerWidth-12)+"px";
   m.style.height="auto";m.style.maxHeight="none";
   if(xb){m.appendChild(xb);xb.style.left="4px";xb.style.top="4px"}
   const r2=m.getBoundingClientRect();
   m.style.left=Math.max(6,Math.min(parseFloat(m.style.left)||6,innerWidth-r2.width-6))+"px";
  }
  const r3=m.getBoundingClientRect();
  m.style.top=Math.max(6,Math.min(parseFloat(m.style.top)||6,innerHeight-r3.height-6))+"px"},0));
 cm.style.display="flex";cm.style.left=Math.max(6,Math.min(x,innerWidth-210))+"px";
 /* لو القائمة أطول من الشاشة: بنقسمها عمودين بالعدد، ونقطة القطع بتتزحلق لأقرب فاصل
    مجموعة عشان ما يبقاش عمود بيبدأ بأمر تايه من مجموعة تانية. التوزيع بس — الترتيب
    والمجموعات زي ما هي. بيحصل بعد ما كل الموديولات تضيف أوامرها (مش وقت البناء). */
 requestAnimationFrame(()=>setTimeout(()=>{const m=document.getElementById("cm");if(!m||m.style.display==="none")return;
  const cols=[...m.querySelectorAll(".cmCol")];
  if(cols.length){const f=document.createDocumentFragment();cols.forEach(c=>{while(c.firstChild)f.appendChild(c.firstChild)});m.appendChild(f);cols.forEach(c=>c.remove())}
  m.style.height="";m.style.maxHeight="none";m.style.overflow="visible";m.style.flexFlow="";m.style.alignContent="";m.style.maxWidth="";m.style.width="";m.style.paddingTop="";
  const av=innerHeight-16;
  if(m.scrollHeight>av){
   const xb=[...m.querySelectorAll("button")].find(b=>b.textContent.trim()==="×");
   const kids=[...m.childNodes].filter(n=>n!==xb&&!(n.nodeType===3&&!n.textContent.trim()));
   const isSep=n=>n.nodeType===1&&(n.classList.contains("gmcmsep")||n.tagName==="HR");
   const hOf=n=>n.getBoundingClientRect?n.getBoundingClientRect().height:0;
   const total=kids.reduce((a,n)=>a+hOf(n),0);let acc=0,cut=kids.length;
   for(let k=0;k<kids.length;k++){acc+=hOf(kids[k]);if(acc>=total/2){cut=k+1;break}}
   let best=cut;
   for(let d=0;d<kids.length;d++){
    if(cut+d<=kids.length&&(cut+d===kids.length||isSep(kids[cut+d-1]))){best=cut+d;break}
    if(cut-d>0&&isSep(kids[cut-d-1])){best=cut-d;break}}
   const c1=document.createElement("div"),c2=document.createElement("div");
   c1.className="cmCol";c2.className="cmCol";
   c1.style.cssText=c2.style.cssText="display:flex;flex-direction:column;min-width:200px";
   kids.slice(0,best).forEach(n=>c1.appendChild(n));kids.slice(best).forEach(n=>c2.appendChild(n));
   m.appendChild(c1);m.appendChild(c2);
   m.style.flexFlow="row";m.style.alignItems="flex-start";m.style.maxHeight="none";
   m.style.width=Math.min(m.scrollWidth,innerWidth-12)+"px";
   m.style.height="auto";m.style.maxHeight="none";
   if(xb){m.appendChild(xb);xb.style.left="4px";xb.style.top="4px"}
   const r2=m.getBoundingClientRect();
   m.style.left=Math.max(6,Math.min(parseFloat(m.style.left)||6,innerWidth-r2.width-6))+"px";
  }
  const r3=m.getBoundingClientRect();
  m.style.top=Math.max(6,Math.min(parseFloat(m.style.top)||6,innerHeight-r3.height-6))+"px"},0));
 cm.style.top=Math.max(8,Math.min(y,innerHeight-cm.offsetHeight-8))+"px"}
function fitDur(L){const end=Math.max(...L.map(k=>k.start+k.dur));if(isFinite(end)&&end>S.dur)S.dur=Math.ceil(end)}
function durMenu(x,y,L){const cur=(L[0]&&L[0].dur)||S.defDur||5;
 cm.innerHTML=`<div style="padding:10px;width:220px;color:#fff">مدة ${L.length>1?L.length+" عناصر":"العنصر"} (ثانية)<input type="number" id="dv" min=".1" step=".1" value="${cur.toFixed(1)}" style="width:100%;margin:6px 0"><div style="display:flex;gap:4px;flex-wrap:wrap">${[1,2,3,5,8,10].map(v=>`<button data-v="${v}" style="flex:1;padding:4px 0">${v}s</button>`).join("")}</div><button id="dok" style="width:100%;margin-top:8px;padding:6px">تطبيق</button><label style="display:block;margin-top:8px;font-size:11px;color:#bbb"><input type="checkbox" id="ddef" style="width:auto"> خليها الافتراضية للعناصر الجديدة</label></div>`;
 cm.style.display="block";cm.style.left=Math.max(6,Math.min(x,innerWidth-250))+"px";cm.style.top=Math.max(8,Math.min(y,innerHeight-cm.offsetHeight-8,innerHeight-220))+"px";
 cm.querySelectorAll("[data-v]").forEach(b=>b.onclick=()=>{$("#dv").value=b.dataset.v});
 $("#dok").onclick=()=>{const v=Math.max(.1,+$("#dv").value||cur);if($("#ddef").checked){S.defDur=v}snap();L.forEach(k=>k.dur=v);fitDur(L);buildTL();insp();req();hideCM();toast("المدة "+v+" ثانية"+(L.length>1?" لكل "+L.length+" عناصر":""))}}
function copyProps(){const c=sel();if(!c)return;const P=c.p||{};
 const cp=o=>o?JSON.parse(JSON.stringify(o)):null;
 S.prop={size:{sc:P.sc??1,size:P.size??null,w:P.w??null,h:P.h??null},pos:{x:P.x??.5,y:P.y??.5},dur:c.dur,from:label(c),
  cam:cp(c.cam),camK:cp(c.camK),cam3:cp(c.cam3),camK3:cp(c.camK3),hasCam:!!((c.camK&&c.camK.length)||(c.cam3&&c.cam3.on))};
 toast("نسخت الخصائص: الحجم والموضع والمدة"+(S.prop.hasCam?" + كاميرا الكليب":""))}
function pasteProps(what,all){const pr=S.prop;if(!pr)return toast("مفيش خصائص منسوخة");const T=all?S.clips.slice():mselList();if(!T.length)return;snap();
 T.forEach(c=>{c.p=c.p||{};
  if(what==="all"||what==="size"){if(pr.size.sc!=null)c.p.sc=pr.size.sc;if(pr.size.size!=null&&c.type==="text")c.p.size=pr.size.size;if(pr.size.w!=null&&c.type==="shape"){c.p.w=pr.size.w;c.p.h=pr.size.h}}
  if(what==="all"||what==="pos"){if(boxy(c)){c.p.x=pr.pos.x;c.p.y=pr.pos.y}}
  if(what==="all"||what==="dur")c.dur=Math.max(.1,pr.dur);
  /* الكاميرا بتتنسخ نسخة مستقلة: تعديل الكليب الأصلي بعد كده ما بيأثرش على اللي اتنقلت له */
  if(what==="all"&&pr.hasCam){c.camK=(pr.camK||[]).map(k=>Object.assign({},k));
   if(pr.cam)c.cam=Object.assign({},pr.cam);
   if(pr.cam3){c.cam3=Object.assign({},pr.cam3);c.camK3=(pr.camK3||[]).map(k=>({t:k.t,v:Object.assign({},k.v),e:k.e}))}}});
 fitDur(T);buildTL();insp();req();toast((what==="all"?"الحجم والموضع والمدة":what==="size"?"الحجم":what==="pos"?"الموضع":"المدة")+" اتطبقت على "+T.length+" عنصر")}
function spd(c,k){snap();const old=c.p.speed||1,n=clamp(old*k,.25,8);c.p.speed=n;c.dur=Math.max(.1,c.dur*old/n);buildTL();insp();req();toast("السرعة "+n+"x")}
function pasteClip(){if(!clipboard)return;const n=JSON.parse(JSON.stringify({...clipboard,_src:undefined}));const src=clipboard._src;n.el=src.el;n.buf=src.buf;n.start=S.t;n.track=S.tracks.find(t=>t.id===src.track)?src.track:n.track;
 if((n.type==="media"||n.type==="audio")&&S.clips.some(o=>o.track===n.track&&o.start<n.start+n.dur&&n.start<o.start+o.dur))n.track=n.type;addClip(n)}
function volMenu(x,y,c){cm.innerHTML=`<div style="padding:10px;width:190px;color:#fff">مستوى الصوت <b id="vv">${Math.round((c.p.vol??(c.type==="audio"?.5:1))*100)}%</b><input type="range" min="0" max="1" step=".05" value="${c.p.vol??(c.type==="audio"?.5:1)}" id="vr"></div>`;cm.style.display="block";
 $("#vr").oninput=e=>{c.p.vol=+e.target.value;$("#vv").textContent=Math.round(c.p.vol*100)+"%"};$("#vr").onchange=()=>{insp()}}
function fxMenu(x,y,c){cm.innerHTML="";cm.style.display="flex";const g=document.createElement("div");g.style.cssText="display:grid;grid-template-columns:1fr 1fr;gap:4px;padding:6px;max-height:300px;overflow:auto";
 for(const k in FILT){const b=document.createElement("button");b.textContent=FILT[k][0];b.onclick=()=>{snap();c.filt=k;hideCM();insp();req()};g.appendChild(b)}cm.appendChild(g)}
async function detach(c){try{toast("جاري فصل الصوت...");const buf=await decodeSrcAudio(c);if(!buf)return toast("مش قادر أفصل الصوت من الملف ده");snap();
 addClip({type:"audio",track:"audio",buf,name:"صوت "+(c.name||""),start:c.start,dur:c.dur,p:{in:c.p.in||0,speed:c.p.speed||1,rev:c.p.rev,vol:c.p.vol??1}},false);c.p.mute=true;buildTL();insp();req();toast("تم فصل الصوت في مسار صوت جديد")}catch(e){toast("الفيديو ده مفيهوش صوت أو مش قابل للفصل")}}
/* قائمة الكليك يمين: موديولات كتير بتزوّد بنود على نفس القائمة، فبنتأكد إن كل بند ظاهر مرة
   واحدة بس (كان فيه «اعمل مجموعة» و«حذف» متكررين). */
function dedupeCM(){
 try{
  const m=document.getElementById("cm");if(!m)return;
  const seen=new Set();
  [...m.querySelectorAll("button")].forEach(b=>{
   const t=(b.textContent||"").replace(/\s+/g," ").trim();
   if(!t)return;
   if(seen.has(t)){b.remove()}else{seen.add(t)}
  });
 }catch(e){}
}
/* قائمة الكليك يمين على العنصر = أوامر العنصر بس (زي كمتازيا). موديولات تانية
   بتزوّد بنودها على نفس القائمة، فبنشيل أي بند مش من العمليات المسموحة، وبنشيل
   صف الأيقونات اللي بيكرر نفس الأوامر. */
const CM_OK=[/^قص عند المؤشر/,/^نسخ$/,/^لصق عند المؤشر/,/^تكرار/,/^حذف$/,/^حذف وسد الفراغ$/,/^أدرج فراغ/,/^اقفل فراغات المسار$/,/^اقفل الفراغات/,/^خصائص العنصر$/,/^اعمل مجموعة من المحدد$/,/^فك المجموعة$/];
function pruneCM(){
 try{
  const m=document.getElementById("cm");if(!m)return;
  m.querySelectorAll(".cmIcons").forEach(x=>x.remove());
  [...m.children].filter(x=>x.tagName==="BUTTON").forEach(b=>{
   if(b.classList.contains("cmHasSub"))return;
   const t=(b.textContent||"").replace(/\s+/g," ").trim();
   if(!t)return;
   if(t==="×")return;
   const ok=CM_OK.some(re=>re.test(t));
   if(!ok)b.remove();
  });
  /* فواصل زيادة (اتنين ورا بعض أو في الآخر) */
  [...m.querySelectorAll(".gmcmsep")].forEach((d,i,arr)=>{
   const prev=d.previousElementSibling,next=d.nextElementSibling;
   if(!prev||!next||(prev&&prev.classList.contains("gmcmsep")))d.remove();
  });
 }catch(e){}
}
function cmOpen(x,y,c){
 try{showCM(x,y,c)}catch(e){}
 /* القائمة كانت بتفضل مخفية بعد أول فتح في بعض الحالات: أي موديول بيعيد بناء
    #cm أو بيخفيها كان بيسيبها مقفولة. بنضمن إنها متصلة وظاهرة. */
 try{
  if(!cm.isConnected)document.body.appendChild(cm);
  cm.style.display="flex";
  cm.style.left=Math.max(6,Math.min(x,innerWidth-210))+"px";
  cm.style.top=Math.max(8,Math.min(y,innerHeight-Math.max(80,cm.offsetHeight)-8))+"px";
 }catch(e){}
 setTimeout(dedupeCM,0);setTimeout(pruneCM,0);setTimeout(pruneCM,90);setTimeout(pruneCM,300);
 setTimeout(()=>{try{if(!cm.isConnected)document.body.appendChild(cm);if(cm.children.length&&cm.style.display==="none")cm.style.display="flex"}catch(e){}},400)}
/* كليك يمين على كليب في التايم لاين: الليسنر كان متسجّل على عنصر #lanes الملتقط وقت
   التحميل، والتايم لاين بيتعاد بناؤه بعنصر جديد، فالحدث مش بيوصل للليسنر القديم خالص
   (مقيس: fired=0 مع إن الحدث بيوصل للكليب). على document بيمسك أي نسخة من التايم لاين. */
/* الكليب اللي تحت نقطة معيّنة: الأول من شجرة العناصر، وبعدين من هندسة التايم لاين.
   السبب: القياس طلّع نقط جوه مستطيل الكليب راجعة .lane مش .clip (حسب التمرير)،
   فالضغطة كانت بتفتح قائمة الفراغ بدل قائمة الكليب. أي نقطة جوه مستطيل الكليب
   لازم تفتح قائمة الكليب. */
function clipAtPoint(cx,cy){
 try{
  var st=document.elementsFromPoint(cx,cy)||[];
  for(var i=0;i<st.length;i++){
   var el=st[i];
   if(el&&el.closest){var cl=el.closest(".clip");if(cl&&cl.dataset&&cl.dataset.id!=null){var cc=clipById(+cl.dataset.id);if(cc)return cc}}
  }
 }catch(e){}
 try{
  var inn=document.getElementById("inner");if(!inn)return null;
  var r=inn.getBoundingClientRect();
  var lanes=[].slice.call(document.querySelectorAll("#lanes .lane"));
  var lane=null;
  for(var j=0;j<lanes.length;j++){var b=lanes[j].getBoundingClientRect();if(cy>=b.top&&cy<b.bottom){lane=lanes[j];break}}
  if(!lane)return null;
  var tid=+lane.dataset.id;
  var t=xT(cx-r.left),hit=null;
  (S.clips||[]).forEach(function(c){if(c.track!==tid)return;if(t>=c.start-1e-6&&t<=c.start+c.dur+1e-6)hit=c});
  return hit;
 }catch(e){return null}
}
try{window.clipAtPoint=clipAtPoint}catch(e){}
document.addEventListener("contextmenu",e=>{
 const t=e.target;const el=(t.closest&&(t.closest(".clip")||t.closest("#names [data-id]")||t.closest("#names canvas[data-id]")));
 var cc=null;
 if(el){const cid=el.dataset?el.dataset.id:null;cc=cid!=null?clipById(+cid):null}
 if(!cc)cc=clipAtPoint(e.clientX,e.clientY);
 if(!cc)return;
 e.preventDefault();cmOpen(e.clientX,e.clientY,cc);
 /* قائمة واحدة بس: أي قائمة تانية اتفتحت في نفس الحدث بتتشال. */
 setTimeout(()=>{try{const g=document.getElementById("gmCM");if(g)g.remove()}catch(_){}},0)},true);
{let lp;lanes.addEventListener("pointerdown",e=>{if(e.pointerType!=="touch")return;const el=e.target.closest(".clip");if(!el)return;const x=e.clientX,y=e.clientY;lp=setTimeout(()=>{lp=null;showCM(x,y,clipById(el.dataset.id))},550)});
 ["pointerup","pointercancel"].forEach(ev=>lanes.addEventListener(ev,()=>{clearTimeout(lp)}));lanes.addEventListener("pointermove",e=>{if(lp&&e.pointerType==="touch"&&(Math.abs(e.movementX)>3||Math.abs(e.movementY)>3)){clearTimeout(lp);lp=null}})}
addEventListener("keydown",e=>{if(/INPUT|SELECT|TEXTAREA/.test(e.target.tagName))return;if((e.ctrlKey||e.metaKey)&&e.key==="c"){const c=sel();if(c){clipboard=JSON.parse(JSON.stringify({...c,el:undefined,buf:undefined}));clipboard._src=c;toast("تم النسخ")}}if((e.ctrlKey||e.metaKey)&&e.key==="v")pasteClip();if((e.ctrlKey||e.metaKey)&&e.shiftKey&&e.key.toLowerCase()==="d"){e.preventDefault();dup()}if((e.ctrlKey||e.metaKey)&&e.altKey&&e.key.toLowerCase()==="c"){e.preventDefault();copyProps()}if((e.ctrlKey||e.metaKey)&&e.altKey&&e.key.toLowerCase()==="v"){e.preventDefault();pasteProps("all")}});
// ================= 3D ICONS =================
const GL={play:"M8 5v14l11-7z",pause:"M7 5h4v14H7zM13 5h4v14h-4z",undo:"M12 5V2L6 7l6 5V9a6 6 0 1 1-6 6H4a8 8 0 1 0 8-10z",redo:"M12 5V2l6 5-6 5V9a6 6 0 1 0 6 6h2a8 8 0 1 1-8-10z",
 split:"M6 3a3 3 0 1 0 0 6 3 3 0 0 0 0-6zm0 12a3 3 0 1 0 0 6 3 3 0 0 0 0-6zM8 8l12 10-1.5 1.5L8 11zM8 16l4-3.3 1.4 1.4L9.5 17.5z",
 del:"M6 7h12l-1 14H7zM9 3h6l1 2h4v2H4V5h4z",copy:"M8 3h11v14H8zM5 7h2v12h10v2H5z",dup:"M4 4h10v10H4zM10 10h10v10H10z",paste:"M9 2h6v3H9zM5 4h3v2h8V4h3v17H5z",plus:"M11 4h2v7h7v2h-7v7h-2v-7H4v-2h7z",minus:"M4 11h16v2H4z",
 fit:"M3 9V3h6L7 5l3 3-2 2-3-3zM21 9V3h-6l2 2-3 3 2 2 3-3zM3 15v6h6l-2-2 3-3-2-2-3 3zM21 15v6h-6l2-2-3-3 2-2 3 3z",keys:"M3 6h18v12H3zM5 8v2h2V8zm4 0v2h2V8zm4 0v2h2V8zm4 0v2h2V8zM5 12v2h2v-2zm4 0v2h6v-2zm8 0v2h2v-2z",
 exp:"M11 3h2v9l3-3 1.4 1.4L12 16l-5.4-5.6L8 9l3 3zM4 18h16v3H4z",bg:"M3 5h18v14H3zM5 7v10h14V7z",text:"M5 5h14v3h-5.5v11h-3V8H5z",shape:"M12 2l9 5v10l-9 5-9-5V7zM12 5L6 8.4v7.2L12 19l6-3.4V8.4z",
 trans:"M3 7l6 5-6 5zM21 7l-6 5 6 5zM11 5h2v14h-2z",filt:"M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zm0 3v12a6 6 0 0 1 0-12z",img:"M4 6h16v12H4zM6.5 15.5l3.2-3.6 2.3 2.2 2.6-3.1 2.9 3.4M9 10.2v.01",mot:"M3 7h6l2-2h4l2 2h4v11H3zM3 12l4-3 3 3 3-4 6 6",fx:"M12 2l2.4 6.6L21 11l-6.6 2.4L12 20l-2.4-6.6L3 11l6.6-2.4zM19 15l1 2.5 2.5 1-2.5 1-1 2.5-1-2.5-2.5-1 2.5-1z",
 sfx:"M9 18V5l11-2v13a3 3 0 1 1-2-2.8V7L11 8.2V18a3 3 0 1 1-2-2.8z",media:"M3 6h8l2 2h8v11H3zM5 10v7h14v-7z",vid:"M3 6h12v12H3zM17 10l4-3v10l-4-3z",aud:"M9 18V5l11-2v13a3 3 0 1 1-2-2.8V7L11 8.2V18a3 3 0 1 1-2-2.8z",
 rev:"M12 5v3L7 4l5-4v3a9 9 0 1 1-9 9h2a7 7 0 1 0 7-7z",fast:"M3 6l9 6-9 6zM12 6l9 6-9 6z",slow:"M21 6l-9 6 9 6zM12 6l-9 6 9 6z",vol:"M3 9h4l5-4v14l-5-4H3zM15 8a5 5 0 0 1 0 8l-1.2-1.4a3 3 0 0 0 0-5.2zM18 5a9 9 0 0 1 0 14l-1.2-1.4a7 7 0 0 0 0-11.2z",
 detach:"M9 18V5l8-1.5v10M6 20a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM14 8h7v2h-7z",rip:"M4 5h6v14H4zM14 8h6v8h-6z",mag:"M10 3a7 7 0 1 0 4.2 12.6L19 20.4 20.4 19l-4.8-4.8A7 7 0 0 0 10 3z",full:"M4 4h6v2H6v4H4zM14 4h6v6h-2V6h-4zM4 14h2v4h4v2H4zM18 14h2v6h-6v-2h4z",loop:"M7 7h10v3l4-4-4-4v3H5v6h2zM17 17H7v-3l-4 4 4 4v-3h12v-6h-2z",first:"M5 5h2v14H5zM9 12l10-7v14z",
 time:"M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20zm1 5v5l4 2-1 1.7-5-2.7V7z",q:"M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zm-1 13v-2h2v2zm0-4V7h2v5z",aspect:"M4 6h16v12H4zM6 8v8h12V8z",props:"M4 7h10v2H4zM16 7h4v2h-4zM4 15h4v2H4zM10 15h10v2H10zM14 5h2v6h-2zM8 13h2v6H8z",tick:"M5 12l5 5 9-10-2-2-7 8-3-3z",mushaf:"M3 4.9c3.1-.35 6.3.3 8.2 1.75v13.1c-1.9-1.45-5.1-2.1-8.2-1.75zM21 4.9c-3.1-.35-6.3.3-8.2 1.75v13.1c1.9-1.45 5.1-2.1 8.2-1.75z"};
const GC={play:["#a8c4ff","#4f8cff"],pause:["#a8c4ff","#4f8cff"],undo:["#7be0ff","#3b82f6"],redo:["#7be0ff","#3b82f6"],split:["#ff7a7a","#e11d48"],del:["#ff8a8a","#dc2626"],copy:["#a5f3fc","#0ea5e9"],dup:["#a5f3fc","#0ea5e9"],paste:["#a5f3fc","#0ea5e9"],plus:["#86efac","#16a34a"],minus:["#fca5a5","#ef4444"],fit:["#c4b5fd","#7c3aed"],keys:["#fde68a","#f59e0b"],exp:["#fcd34d","#f97316"],bg:["#93c5fd","#4f46e5"],text:["#f9a8d4","#db2777"],shape:["#6ee7b7","#059669"],trans:["#fdba74","#ea580c"],filt:["#d8b4fe","#9333ea"],fx:["#fde047","#eab308"],sfx:["#c4b5fd","#6d28d9"],media:["#fdba74","#ea580c"],vid:["#fdba74","#ea580c"],aud:["#c4b5fd","#6d28d9"],rev:["#67e8f9","#0891b2"],fast:["#fcd34d","#f97316"],slow:["#93c5fd","#2563eb"],vol:["#a78bfa","#7c3aed"],detach:["#f0abfc","#c026d3"],rip:["#fda4af","#e11d48"],mag:["#5eead4","#0d9488"],full:["#a5b4fc","#4f46e5"],loop:["#86efac","#16a34a"],first:["#ff9a5a","#ff3d81"],time:["#7dd3fc","#0284c7"],q:["#fde68a","#d97706"],aspect:["#f9a8d4","#be185d"],props:["#99f6e4","#0f766e"],tick:["#86efac","#16a34a"],img:["#fbcfe8","#db2777"],mot:["#a7f3d0","#0f766e"],mushaf:["#a7f3d0","#0b7a5b"]};
let _ic=0;function ICON(n,sz=22){const g=GL[n]||GL.plus,c=GC[n]||["#a5b4fc","#4f46e5"],id="g"+(_ic++);
 const h="h"+id,e="e"+id;
 return `<svg class="ic" width="${sz}" height="${sz}" viewBox="0 0 32 32"><defs><linearGradient id="${id}" x1="0" y1="0" x2=".28" y2="1"><stop offset="0" stop-color="${c[0]}"/><stop offset=".5" stop-color="${c[0]}"/><stop offset="1" stop-color="${c[1]}"/></linearGradient><radialGradient id="${h}" cx=".33" cy=".2" r=".8"><stop offset="0" stop-color="#fff" stop-opacity=".42"/><stop offset=".5" stop-color="#fff" stop-opacity=".1"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></radialGradient><linearGradient id="${e}" x1="0" y1="0" x2="0" y2="1"><stop offset=".5" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".26"/></linearGradient><filter id="s${id}" x="-35%" y="-35%" width="170%" height="170%"><feDropShadow dx="0" dy="2.4" stdDeviation="2.6" flood-color="#000" flood-opacity=".34"/></filter></defs><g filter="url(#s${id})"><rect x="1.6" y="1.6" width="28.8" height="28.8" rx="10" fill="url(#${id})"/><rect x="1.6" y="1.6" width="28.8" height="28.8" rx="10" fill="url(#${e})"/><rect x="1.6" y="1.6" width="28.8" height="28.8" rx="10" fill="url(#${h})"/></g><g transform="translate(6.5 6.5) scale(.79)"><path d="${g}" fill="#000" opacity=".2" transform="translate(0 .7)"/><path d="${g}" fill="#fff" fill-rule="evenodd"/></g><rect x="2.2" y="2" width="27.6" height="28" rx="9.6" fill="none" stroke="#fff" stroke-opacity=".15" stroke-width=".9"/></svg>`}
const IM={bFl:"full",mvTog:"media",bFloat:"full",bPF:"media",bFonts:"text",bCred:"q",bExp2:"exp",bUndo:"undo",bRedo:"redo",bAspect:"aspect",bQ:"mushaf",bInsp:"props",bExp:"exp",bStart:"first",bBack:"slow",bFwd:"fast",bLoop:"loop",bFull:"full",bAddV:"vid",bAddA:"aud",bTL:"split",bTR:"split",bRip:"rip",bSplit:"split",bDup:"dup",bDel:"del",bSnapT:"mag",bZo:"minus",bZi:"plus",bFit:"fit",bKeys:"keys",bImgGen:"img",bImgMot:"mot"};
function decorate(){for(const id in IM){const b=document.getElementById(id);if(b&&!b.querySelector(".ic")){b.insertAdjacentHTML("afterbegin",ICON(IM[id],id==="bExp"?20:22));b.classList.add("ib")}}
 const p=$("#play");if(p&&!p.dataset.d){p.dataset.d=1;p.innerHTML=ICON("play",30);p.classList.remove("pri")}
 document.querySelectorAll("#tabs button:not(.tgrp)").forEach(b=>{if(!b.querySelector(":scope > svg.ic, :scope > svg.ig")){b.insertAdjacentHTML("afterbegin",(window.IG?IG:ICON)(({bg:"palette",text:"scroll",shape:"cube",trans:"link",filt:"snow",fx:"sparkle",sfx:"speaker",flags:"star",icons:"brush",tts:"mic",cap:"note",wb:"pen",mg:"compass",quran:"note",media:"film"})[b.dataset.t]||"plus",18));b.classList.add("ib")}});
 }
const _bt=buildTabs,_bl=buildTL;buildTabs=function(){_bt();decorate()};buildTL=function(){_bl();decorate()};
const _play=play,_pause=pause;play=function(){_play();$("#play").innerHTML=ICON("pause",30)};pause=function(){_pause();$("#play").innerHTML=ICON("play",30)};
decorate();

// ================= FONT FOLDERS (used in place, not copied) =================
const BUNDLED=["Cairo","Tajawal","Amiri","Noto Naskh Arabic","Almarai","Reem Kufi","Noto Kufi Arabic","Arial"];const FFS=[];
/* الخط الأساسي لكل حاجة بنعملها: VIP Hala Bold. لو الملف مش منزّل على الجهاز،
   المتصفح بينزل للخط اللي بعده في السلسلة (Cairo ثم Arial) فمافيش مربعات فاضية
   للحروف اللاتينية أو العربية. */
window.DEF_FONT=DEF_FONT;
function fontStack(name){const n=name||DEF_FONT;return '"'+n+'",'+LAT_FALLBACK.map(f=>f==="sans-serif"?f:'"'+f+'"').join(",")}
/* الخط اللاتيني المصاحب: VIP Hala بيرسم الأرقام هندية، فالحروف والأرقام اللاتينية بتتكتب بـCairo
   وكل سطر فيه عربي ولاتيني مع بعض بيتقسم مقاطع، كل مقطع بخطه، والترتيب البصري من اليمين للشمال. */
const LAT_STACK='"Cairo Black","Cairo","Arial",sans-serif';
const AR_RE=/[\u0600-\u06FF\u0750-\u077F\u08A0-\u08FF\uFB50-\uFDFF\uFE70-\uFEFF]/;
const ARL_RE=/[\u0620-\u064A\u066E-\u06D3\u06FA-\u06FF\u0750-\u077F\u08A0-\u08FF\uFB50-\uFDFF\uFE70-\uFEFF]/;
const LT_RE=/[A-Za-z0-9\u00C0-\u024F]/;
function txtFont(P,size,lat){const w=P.bold===false?500:(P.weight||900);return (P.it?"italic ":"")+w+" "+size+"px "+(lat?LAT_STACK:fontStack(P.font))}
/* تباعد الحروف بيتطبق على اللاتيني بس: في العربي بيقطع وصل الحروف
   («ورشة» كانت بتطلع «و ر ش ة» عند تباعد 0.2). القياس والرسم بيمشوا على نفس القاعدة
   عشان اللف يفضل مطابق للمرسوم. */
function lsFont(ctx,P,size,lat){ctx.font=txtFont(P,size,lat);try{ctx.letterSpacing=(lat&&P.ls)?(P.ls*size).toFixed(2)+"px":"0px"}catch(e){}}
/* الوزن العريض: الخطوط اللي عندها ملف Bold حقيقي (Almarai، Tajawal، Cairo) بتستخدمه،
   والخطوط اللي بوزن واحد (VIP Hala) كانت ٤٠٠/٧٠٠/٩٠٠ بتطلع منها نفس الرسمة بالظبط،
   يعني «عريض» ما كانش بيعمل حاجة. الخطوط دي بتتعرض صناعيًا بحد أقصى ثابت في الكود
   = ٢.٥٪ من حجم الحرف: عند ٣.٢٪ وصلات «ورشة» بتنزل من ٨ لـ٦ (النقط بتلزق في الجسم)،
   فالحد ده مش متاح للمستخدم من اللوحة عشان ما يقدرش يكسر وصل العربي. */
const FAUXBOLD_MAX=.025;
let _boldHas={};
function fontRealBold(fam){
 const key=fam||DEF_FONT;
 if(_boldHas[key]!==undefined)return _boldHas[key];
 let v=false;
 try{
  const c=document.createElement("canvas").getContext("2d");
  const T="ورشة النجارة 123 Abc";
  c.font="400 100px "+fontStack(key);const w4=c.measureText(T).width;
  c.font="700 100px "+fontStack(key);const w7=c.measureText(T).width;
  v=Math.abs(w7-w4)>Math.max(1.2,w4*.004);
 }catch(e){v=false}
 _boldHas[key]=v;return v;
}
function fauxBoldK(P,size){
 if(!P||!size)return 0;
 if(fontRealBold(P.font))return 0;
 const w=P.bold===false?500:(P.weight||900);
 return FAUXBOLD_MAX*(Math.max(0,Math.min(900,w)-400)/500);
}
function fauxAtom(x,P){return fauxBoldK(P,1)>0&&!x.lat&&!fontRealBold(P.font)}
function scriptRuns(s){const out=[];let cur="",cl=null;const str=String(s==null?"":s);
 for(const ch of str){let lat=null;if(LT_RE.test(ch))lat=true;else if(AR_RE.test(ch))lat=false;
  if(lat===null){cur+=ch;continue}
  if(cl===null){cl=lat;cur+=ch;continue}
  if(lat!==cl){out.push({s:cur,lat:cl});cur=ch;cl=lat}else cur+=ch}
 if(cur)out.push({s:cur,lat:!!cl});return out}
function mWide(ctx,l,size,P){const L=atomsLayout(l);if(L.a.length<2){lsFont(ctx,P,size,L.a[0]?L.a[0].lat:false);return ctx.measureText(l).width}return atomsTotal(ctx,L,size,P)}
/* تقسيم السطر كلمات: كل كلمة بخطها (عربي Hala / لاتيني Cairo)، والمسافات بتتوزّع بين
   الكلمات المتجاورة بصريًا بعد عكس ترتيب المقاطع للاتجاه العربي. */
function lineAtoms(l){const out=[];const toks=String(l==null?"":l).split(/(\s+)/);let gap=false;
 for(const t of toks){if(!t)continue;if(/^\s+$/.test(t)){gap=true;continue}
  out.push({s:t,lat:!ARL_RE.test(t)&&LT_RE.test(t),gap:gap&&out.length>0,idx:out.length});gap=false}
 return out}
function atomsVisual(a){const blocks=[];
 for(let i=0;i<a.length;i++){const x=a[i];
  if(x.lat&&i>0&&a[i-1].lat&&blocks.length&&blocks[blocks.length-1].lat)blocks[blocks.length-1].items.push(x);
  else blocks.push({lat:!!x.lat,items:[x]})}
 const v=[];for(let i=blocks.length-1;i>=0;i--)for(const it of blocks[i].items)v.push(it);return v}
function atomsLayout(l){const a=lineAtoms(l),v=atomsVisual(a),gaps=[];
 for(let i=0;i+1<v.length;i++){const p=v[i],q=v[i+1];
  gaps.push(!(Math.abs(p.idx-q.idx)===1&&!a[Math.max(p.idx,q.idx)].gap))}
 gaps.push(false);
 return {a,v,gaps}}
function atomsTotal(ctx,L,size,P){let t=0;
 for(const x of L.a){lsFont(ctx,P,size,x.lat);t+=ctx.measureText(x.s).width}
 lsFont(ctx,P,size,false);const spW=ctx.measureText(" ").width;let g=0;
 for(const b of L.gaps)if(b)g++;return t+g*spW}
function paintLine(ctx,l,ax,y,size,P,mode,dx,dy){
 const _fk=mode==="bold"?fauxBoldK(P,size):0;
 const L=atomsLayout(l),a=L.a,v=L.v,base=txtFont(P,size,false);
 /* اتجاه السطر من نص السطر نفسه: السطر اللاتيني الكامل كان بيترسم بـrtl (rtl ثابتة
    على الكليب)، فالعلامات في آخره (نقطة/شرطة/قوس) كانت تقفز لأول السطر — ده اللي كان
    بيخلّي اللينك «…/path/» يطلع «/…path». */
 const _ld=AR_RE.test(l)?"rtl":"ltr";
 if(a.length<2){lsFont(ctx,P,size,a[0]?a[0].lat:false);ctx.direction=_ld;
  if(mode==="bold"){if(!a[0]||!a[0].lat){ctx.lineWidth=size*_fk;ctx.strokeStyle=ctx.fillStyle;ctx.strokeText(l,ax+(dx||0),y+(dy||0))}}
  else (mode==="stroke"?ctx.strokeText:ctx.fillText).call(ctx,l,ax+(dx||0),y+(dy||0));
  ctx.font=base;try{ctx.letterSpacing="0px"}catch(e){};return}
 const w={};for(const x of a){lsFont(ctx,P,size,x.lat);w[x.idx]=ctx.measureText(x.s).width}
 ctx.font=base;const spW=ctx.measureText(" ").width;
 const total=atomsTotal(ctx,L,size,P);
 let x=P.al==="l"?ax:P.al==="r"?ax-total:ax-total/2;
 for(let i=0;i<v.length;i++){const p=v[i];lsFont(ctx,P,size,p.lat);ctx.textAlign="center";ctx.direction=p.lat?"ltr":"rtl";
  if(mode==="bold"){if(!p.lat){ctx.lineWidth=size*_fk;ctx.strokeStyle=ctx.fillStyle;ctx.strokeText(p.s,x+w[p.idx]/2+(dx||0),y+(dy||0))}}
  else (mode==="stroke"?ctx.strokeText:ctx.fillText).call(ctx,p.s,x+w[p.idx]/2+(dx||0),y+(dy||0));x+=w[p.idx];
  if(L.gaps[i])x+=spW}
 ctx.textAlign=P.al==="l"?"left":P.al==="r"?"right":"center";ctx.direction="rtl";ctx.font=base}
/* ===== محرك قياس النص =====
   المشكلة اللي بيحلها: ارتفاع السطر كان size*1.3 والحرف العربي بخط البرنامج
   صعوده+نزوله أكبر من كده (134px مقابل 117px عند حجم 90)، فالسطور كانت تتراكب.
   هنا بنقيس الصعود والنزول الحقيقيين بـmeasureText لكل كلمة بخطها (عربي/لاتيني)،
   ومنهم بنبني مسافة السطر وارتفاع الكتلة. وكمان اللف بيحصل عند حدود العمود،
   والكلمة الأطول من العمود بتتقسم بدل ما تخرج برّه الكادر. */
const TXTM=(function(){
 const _cv=document.createElement("canvas"),_cx=_cv.getContext("2d");
 function metrics(ctx,l,size,P){
  const L=atomsLayout(l),a=L.a;let A=0,D=0,W=0;
  if(a.length<2){
   lsFont(ctx,P,size,a.length?a[0].lat:false);
   const m=ctx.measureText(l);
   A=m.actualBoundingBoxAscent||size*.78;D=m.actualBoundingBoxDescent||size*.22;W=m.width;
   return{A,D,W};
  }
  for(const x of a){lsFont(ctx,P,size,x.lat);const m=ctx.measureText(x.s);
   A=Math.max(A,m.actualBoundingBoxAscent||0);D=Math.max(D,m.actualBoundingBoxDescent||0)}
  W=atomsTotal(ctx,L,size,P);
  return{A,D,W};
 }
 function brk(ctx,wd,size,P,maxW){
  const out=[];let cur="";
  for(const ch of String(wd)){const tt=cur+ch;
   if(cur&&mWide(ctx,tt,size,P)>maxW){out.push(cur);cur=ch}else cur=tt}
  if(cur||!out.length)out.push(cur);
  return out;
 }
 function wrap(ctx,txt,size,P,maxW){
  const words=String(txt==null?"":txt).split(" "),lines=[];let cur="";
  for(const wd of words){
   const tt=cur?cur+" "+wd:wd;
   if(mWide(ctx,tt,size,P)<=maxW){cur=tt;continue}
   if(cur){lines.push(cur);cur=""}
   if(mWide(ctx,wd,size,P)<=maxW){cur=wd;continue}
   const ch=tailFix(ctx,brk(ctx,wd,size,P,maxW),size,P,maxW);
   for(let i=0;i<ch.length-1;i++)lines.push(ch[i]);
   cur=ch[ch.length-1]||"";
  }
  lines.push(cur);
  return lines;
 }
 function layout(ctx,txt,size,P,maxW){
  P=P||{};ctx=ctx||_cx;
  maxW=Math.max(8,+maxW||1e9);
  const lines=wrap(ctx,txt,size,P,maxW);
  const rows=lines.map(function(l){return metrics(ctx,l,size,P)});
  let A=0,D=0,W=0;
  for(const r of rows){A=Math.max(A,r.A);D=Math.max(D,r.D);W=Math.max(W,r.W)}
  const nat=A+D+Math.max(2,size*.03);
  const step=Math.max(nat,size*(P.lh||1.3));
  const height=(lines.length-1)*step+nat;
  return{lines,rows,count:lines.length,ascent:A,descent:D,lineBox:nat,lineStep:step,height,width:W,maxW,overflow:W>maxW+.5};
 }
 /* للقوالب/المحاور التانية: ارتفاع النص النهائي بعد اللف لأي نص وستايل ووزن وعرض عمود.
    TXTM.height(text,{size,weight,font,bold,it,ls,lh,w,cw,maxW}) ->
    {count,height,lineStep,width,lines,ascent,descent} */
 function height(txt,opt){
  opt=opt||{};
  const P={font:opt.font,bold:opt.bold,weight:opt.weight,it:opt.it,ls:opt.ls,lh:opt.lh};
  const size=+(opt.size||90);
  const maxW=+(opt.maxW||((opt.cw||.86)*(opt.w||1920)));
  return layout(_cx,txt,size,P,maxW);
 }
 return{layout,height,wrap,metrics};
})();
window.TXTM=TXTM;
/* لو ملف الخط اتحط في assets/fonts بالاسم ده بيتحمّل تلقائيًا من غير أي إعداد. */
try{const _st=document.createElement("style");_st.id="defFontFace";_st.textContent='@font-face{font-family:"Cairo Black";src:url("assets/fonts/Cairo-Variable.ttf") format("truetype");font-weight:200 900;font-display:swap}'
 +'@font-face{font-family:"Cairo";src:url("assets/fonts/Cairo-Variable.ttf") format("truetype");font-weight:200 900;font-display:swap}'
 +'@font-face{font-family:"VIP Hala Bold";src:url("assets/fonts/VIPHala-Bold.otf") format("opentype");font-weight:400 900;font-display:swap}';document.head.appendChild(_st)}catch(e){}
/* الخطوط بتتحمّل بشكل غير متزامن: أول فريم بعد اختيار خط جديد كان بيترسم بالخط
   البديل (عرض مختلف تمامًا: VIP Hala 880px قبل التحميل مقابل 989px بعده) وبيفضل
   كده لحد أي إعادة رسم تانية. loadingdone بيرسم أول ما أي خط يخلص، وpreloadFont
   بتستدعى وقت اختيار الخط نفسه. */
try{document.fonts.addEventListener("loadingdone",function(){try{_boldHas={};_rSig="";req()}catch(e){}})}catch(e){}
function preloadFont(fam){
 if(!fam)return;
 try{document.fonts.load('900 40px "'+fam+'"').then(function(){try{_rSig="";req()}catch(e){}}).catch(function(){})}catch(e){}
}
window.preloadFont=preloadFont;
/* أي خط مستورد اسمه فيه hala بيتسجّل كمان باسم VIP Hala Bold عشان الافتراضي يشتغل */
function halaAlias(buf,fam){try{if(/hala/i.test(fam)&&fam!=="VIP Hala Bold"){document.fonts.add(new FontFace("VIP Hala Bold",buf));if(window.S&&S.fonts&&!S.fonts.includes("VIP Hala Bold"))S.fonts.push("VIP Hala Bold")}}catch(e){}}
const FDB=()=>new Promise((res,rej)=>{const r=indexedDB.open("montage",1);r.onupgradeneeded=()=>r.result.createObjectStore("fd");r.onsuccess=()=>res(r.result);r.onerror=rej});
async function fdPut(k,v){const d=await FDB();return new Promise(r=>{const t=d.transaction("fd","readwrite");t.objectStore("fd").put(v,k);t.oncomplete=r})}
async function fdAll(){const d=await FDB();return new Promise(r=>{const t=d.transaction("fd"),o=t.objectStore("fd"),q=o.getAll(),k=o.getAllKeys();t.oncomplete=()=>r(k.result.map((x,i)=>[x,q.result[i]]))})}
async function loadFontsFromHandle(h){let n=0;for await(const [name,e] of h.entries()){if(e.kind==="file"&&/\.(ttf|otf|woff2?)$/i.test(name)){try{const f=await e.getFile(),fam=name.replace(/\.\w+$/,"");const _buf=await f.arrayBuffer();const ff=new FontFace(fam,_buf);await ff.load();document.fonts.add(ff);if(!S.fonts.includes(fam))S.fonts.push(fam);halaAlias(_buf,fam);n++}catch(e){}}
  else if(e.kind==="directory")n+=await loadFontsFromHandle(e)}return n}
window.__fontFromAndroid=async(name,b64)=>{try{const bin=atob(b64),u=new Uint8Array(bin.length);for(let i=0;i<bin.length;i++)u[i]=bin.charCodeAt(i);const fam=name.replace(/\.\w+$/,"");const ff=new FontFace(fam,u.buffer);await ff.load();document.fonts.add(ff);if(!S.fonts.includes(fam))S.fonts.push(fam);halaAlias(u.buffer,fam)}catch(e){}};
window.__fontsDone=n=>{toast("اتحمل "+n+" خط من الفولدر");insp()};
if(window.AndroidApp)setTimeout(()=>AndroidApp.loadSavedFonts(),1500);
async function pickFontFolder(){
 if(window.AndroidApp){AndroidApp.pickFontFolder();return}
 if(window.montageNative?.pickFontFolder){const r=await window.montageNative.pickFontFolder();for(const f of r.fonts){try{const ff=new FontFace(f.name,f.data);await ff.load();document.fonts.add(ff);S.fonts.push(f.name)}catch(e){}}toast("خطوط من الفولدر: "+r.fonts.length+" (من مكانها)");insp();return}
 if(window.showDirectoryPicker){try{const h=await showDirectoryPicker({mode:"read"});await ffAdd(h)}catch(e){}return}
 $("#fontdir").click()}
$("#fontdir").onchange=async e=>{let n=0;for(const f of e.target.files){if(/\.(ttf|otf|woff2?)$/i.test(f.name)){try{const fam=f.name.replace(/\.\w+$/,"");const ff=new FontFace(fam,await f.arrayBuffer());await ff.load();document.fonts.add(ff);if(!S.fonts.includes(fam))S.fonts.push(fam);n++}catch(e){}}}toast("خطوط للجلسة دي: "+n+" (المتصفح ده مش بيحفظ الفولدر)");insp()};
ffRestore();

// ================= AUTOSAVE (every 30 s) =================
const AK="montage-autosave";
/* sv = رقم إصدار صيغة المشروع (schemaVersion). رقم حقيقي بدل الحزر: أي ترحيل بيتكتب في
   app/pstore.js (MIGRATIONS) وبيتقري من الرقم ده. v:1 فضل زي ما هو للنسخ القديمة. */
const ser=()=>JSON.stringify({v:1,sv:(window.PS&&PS.schema)||2,ts:Date.now(),pid:S.pid||null,demo:!!S.__demo,w:S.w,h:S.h,dur:S.dur,t:S.t,tls:(function(){try{const s=document.getElementById("scroll");return s?Math.round(s.scrollTop||0):0}catch(e){return 0}})(),tid:S.tid,uid:S.uid,cam:S.cam,camK:S.camK,cam3:S.cam3,camK3:S.camK3,camMode:S.camMode,tracks:S.tracks,marks:(S.marks||[]).map(m=>({id:m.id,t:m.t,name:m.name,c:m.c})),seqs:S.seqs||[],seqCur:S.seqCur||null,clips:S.clips.map(c=>{const o={...c,el:undefined,buf:undefined,rb:undefined,abuf:undefined,srcFile:undefined,_nrDone:undefined,_bgc:undefined,_bgc2:undefined,_bgk:undefined,_abuf:undefined,mediaName:c.name};
  /* كاشات الرسم (_pc كانفس المصغّر و_pk القمم...) ما تتحفظش مع المشروع: لما بترجع من
     الحفظ التلقائي بتتحوّل لكائن فاضي، وpaintClip كان بيحسبها كاش صالح ويلزقها في
     الكليب كنص "[object Object]" قبل اسمه. */
  for(const k in o)if(k.charAt(0)==="_")delete o[k];
  return o}),cardTray:S.cardTray||[],cap:S.capStyle||null,
  /* إعدادات التصدير جزء من المشروع: معدل الإطارات والترميز بيفضلوا زي ما اختارهم
     المستخدم للمشروع ده حتى لو فتحه على جهاز تاني. */
  exp:{fps:(typeof FPS==="function"?FPS():30),vc:S.vcodec||"avc"}});
function autoMaskJSON(){try{if(!window.VMASK||!VMASK.dumpAll)return null;const m=VMASK.dumpAll();if(!m)return null;const t=JSON.stringify(m);return t.length>2600000?null:m}catch(e){return null}}
function forceAutosave(){try{if(S.__demo)return false;if(!S.clips.length)return false;const j=ser();const mk=autoMaskJSON();localStorage.setItem(AK,mk?j.slice(0,-1)+',"masks":'+JSON.stringify(mk)+'}':j);S.dirty=false;S.lastSave=Date.now();return true}catch(e){return false}}
function autosave(){if(!S.dirty||!S.clips.length)return;if(!forceAutosave())return;const a=$("#fps");if(a&&!S.playing)a.textContent="حُفظ تلقائيا "+new Date().toLocaleTimeString("ar-EG")}
/* الحفظ التلقائي كان كل ٣٠ ثانية + قبل الإغلاق، والـbeforeunload مش مضمون
   (خصوصًا مع reload أو إغلاق التاب). النتيجة إن آخر نص دقيقة من الشغل بيضيع.
   بقى فيه فحص كل ثانيتين: أي تعديل (S.dirty) بيتحفظ خلال ثانيتين، والـ٣٠ ثانية
   فضلت كشبكة أمان. */
setInterval(autosave,30000);
setInterval(function(){try{if(S.dirty&&S.clips.length)autosave()}catch(e){}},2000);addEventListener("beforeunload",autosave);document.addEventListener("visibilitychange",()=>{if(document.hidden)autosave()});
function askBanner(msg,yes,no){return new Promise(res=>{const d=document.createElement("div");d.style.cssText="position:fixed;bottom:16px;left:50%;transform:translateX(-50%);z-index:9500;background:#1b1d23;color:#eee;border:1px solid #444;border-radius:10px;padding:10px 14px;display:flex;gap:10px;align-items:center;max-width:92vw;direction:rtl;font-size:13px";
 const t=document.createElement("span");t.textContent=msg;const a=document.createElement("button"),b=document.createElement("button");a.textContent=yes||"استرجاع";b.textContent=no||"تجاهل";a.className=b.className="ds-btn";a.style.cssText=b.style.cssText="white-space:nowrap;flex:0 0 auto;min-width:auto";
 const fin=v=>{clearTimeout(tm);d.remove();res(v)};a.onclick=()=>fin(true);b.onclick=()=>fin(false);const tm=setTimeout(()=>fin(false),30000);d.append(t,a,b);document.body.appendChild(d)})}
window.askBanner=askBanner;
function restoreAuto(){try{let rawText=null;try{rawText=localStorage.getItem(AK)}catch(e){}
 if(!rawText)return;
 let raw=null;try{raw=JSON.parse(rawText)}catch(e){toast("الحفظ التلقائي اللي على الجهاز تالف (مش ملف مشروع صالح) — سيبته زي ما هو");return}
 if(!raw||typeof raw!=="object")return;
 if((+raw.ts||0)>=(window.__gobySessionStart||0))return;
 /* الملف اللي على القرص (autosave.gobymon في نسخة ويندوز) بيتحط في نفس المفتاح ده قبل أي سكربت،
    وممكن يكون من نسخة قديمة أو ناقص حقل — بيتطبع بنفس دالة فتح المشاريع قبل ما يتحط على S */
 const j=(window.PS&&PS.normalize)?PS.normalize(raw):raw;
 /* نسخة فاضية أو ناقصة العناصر ما ترجعش فوق الشغل اللي على الشاشة: كانت بتفتح مشروع فاضي وتقول «اترجّع» */
 if(!j.clips||!j.clips.length){toast("الحفظ التلقائي اللي على الجهاز فاضي أو ناقص — مش هسترجع نسخة فاضية");return}
 /* استرجاع تلقائي: قبل كده كان بيسأل في شريط تحت، ولو المستخدم ما خدش باله بيفضل
    على مشروع الديمو ومشروعه القديم يبان كإنه ضاع. دلوقتي بيرجّعه لوحده، ومعاه
    نسخة احتياطية من الحالة اللي كانت مفتوحة قبل الاسترجاع. */
 try{localStorage.setItem("montage-autosave-bak",localStorage.getItem(AK)||"")}catch(e){}
 (function(){
 S.__demo=false;S.pid=j.pid||("p"+Date.now());S.w=j.w;S.h=j.h;S.dur=j.dur;S.tid=j.tid;S.uid=j.uid;S.cam=j.cam;S.camK=j.camK;S.cam3=j.cam3;S.camK3=j.camK3;S.camMode=j.camMode||(((j.camK&&j.camK.length)||(j.camK3&&j.camK3.length))?"project":"clip");S.tracks=j.tracks;S.clips=j.clips;S.clips.forEach(c=>{delete c._bgc;delete c._bgc2;delete c._bgk});S.seqs=j.seqs||[];S.seqCur=j.seqCur||null;S.marks=j.marks||[];S.cardTray=j.cardTray||[];S.capStyle=j.cap||null;try{if(window.PS&&PS.applyExp)PS.applyExp(j.exp)}catch(e){}S.t=Math.max(0,+j.t||0);try{NEST&&NEST.fix()}catch(e){}try{if(j.masks&&window.VMASK&&VMASK.loadAll)VMASK.loadAll(j.masks).then(()=>{buildTL();req()})}catch(e){}sizeCanvas();try{chromeSet("bAspect",aspLabel(),aspLabel())}catch(e){}S.sel=null;hist=[];buildTL();insp();req();try{if(window.NR&&NR.reapplyAll)NR.reapplyAll().then(()=>{buildTL();req()})}catch(e){}
  /* الملفات نفسها: بنجيبها بالاسم من مخزن المشاريع بدل ما نسيب المشهد من غير صور */
  try{const need=[...new Set([].concat((S.clips||[]).filter(c=>c.type==="media"&&!c.el&&c.mediaName).map(c=>c.mediaName),(S.clips||[]).filter(c=>c.type==="audio"&&!c.buf&&c.mediaName).map(c=>c.mediaName),(S.clips||[]).filter(c=>c.type==="studio"&&c.st&&c.st.params&&c.st.params.img).map(c=>c.st.params.img)).filter(Boolean))];
   if(need.length&&window.PS&&PS.mediaByName)PS.mediaByName(need).then(n=>{if(n){toast("اتربطت "+n+" ملفات من مخزن المشاريع");buildTL();req();
    /* بعد الربط لازم نرسم فريم حقيقي: عنصر الفيديو بيرجع بلا فريم متحرك، فالمعاينة
       كانت تفضل سودة واللي بيشوفها يفتكر إن المشروع رجع فاضي. بنرجع المؤشر لمكانه
       المحفوظ وبنعمل seek اللي بيرسم أول فريم، وبنعيد رسم مكتبة الوسائط. */
    try{if(window.MLPAINT)MLPAINT()}catch(e){}
    /* مكتبة الوسائط كانت بتفضل على عناصر المكتبة الجاهزة بعد الاسترجاع، مع إن
       ملفات المستخدم رجعت واتربطت — بنعيد رسم الشاشة اللي مفتوحة. */
    try{if(typeof buildGrid==="function")buildGrid()}catch(e){}
    /* الرسم بعد الربط: العناصر موجودة بس عنصر الفيديو لسه بلا فريم متحرك، فرسمة
       واحدة بتطلب الزمن وبتستنى فريم الفيديو، والتانية بترسم الفريم اللي وصل. */
    try{forcePaint()}catch(e){}
    setTimeout(function(){try{forcePaint()}catch(e){}},300);
    setTimeout(function(){try{seek(S.t>0?S.t:0.05)}catch(e){};try{tlShowLast(j.tls)}catch(e){}},220)}else{try{window.MRELINK&&MRELINK.show()}catch(e){}toast("فيه "+need.length+" ملف لازم تربطهم تاني — شوف شريط «اربط الملفات» تحت")}})}catch(e){}
  try{forcePaint()}catch(e){}setTimeout(function(){try{forcePaint()}catch(e){};try{if(!(need&&need.length))seek(S.t>0?S.t:0.05)}catch(e){};try{tlShowLast(j.tls)}catch(e){}},150);toast("اترجّع آخر مشروع محفوظ (آخر تعديل "+new Date(j.ts).toLocaleTimeString("ar-EG")+")"+((j.__fixes&&j.__fixes.length)?" — كان ناقص ("+j.__fixes.join(" + ")+") واتصلّح":""))})()}catch(e){/* ما نبلعش الخطأ: من غير الرسالة دي المستخدم يشوف شغله رجع ناقص أو مش رجعش ومش عارف ليه */
 try{toast("آخر شغل محفوظ مش قادر يترجع: "+((e&&e.message)||e))}catch(x){}}}
/* بعد الاسترجاع: منطقة التايم لاين أقصر من محتواها بصف أو اتنين، فآخر مسار (الصوت
   عادةً) كان بيتخبى تحت ويفتكر إنه ضاع. بنرجّع مكان السكرول المحفوظ، ولو مفيش
   بننزل لآخر مسار. */
function tlShowLast(tls){
 try{
  const sc=document.getElementById("scroll");if(!sc)return;
  const nm=document.getElementById("names");
  const max=Math.max(0,sc.scrollHeight-sc.clientHeight);
  const want=(+tls>0)?Math.min(+tls,max):max;
  sc.scrollTop=want;
  if(nm)nm.scrollTop=Math.min(want,Math.max(0,nm.scrollHeight-nm.clientHeight));
 }catch(e){}}
function relink(){let wave=false;S.clips.forEach(c=>{if(c.type==="media"&&!c.el&&c.mediaName){const m=S.media.find(x=>x.name===c.mediaName&&x.kind!=="audio");if(m)c.el=m.el}if(c.type==="audio"&&!c.buf&&!c.synth&&c.mediaName){const m=S.media.find(x=>x.name===c.mediaName);if(m&&m.buf){c.buf=m.buf;wave=true;
 /* الموجة بتترسم من البافر لحظة الرسم. الكليب اللي اترسم قبل ما الملف يوصل
    بيفضل بخط مسطح للأبد لأن محدش بيعيد رسمه لما الصوت ييجي. بنكسر توقيع
    الرسم بتاعه عشان الموجة تتحسب من جديد. */
 try{delete c._wv}catch(e){}
 if("_pcSig" in c)c._pcSig=""}}});stAudioPrep();if(wave){try{buildTL()}catch(e){req()}}else req()}
/* أصوات أدوات الاستوديو في المعاينة: بنجيبها مرة واحدة وبنحطها على الكليب
   عشان التشغيل يجدها جاهزة (التصدير بيعمل نفس الحاجة لوحده) */
function stAudioPrep(){for(const c of (S.clips||[])){
 if(c.type!=="studio"||!c.st||!c.st.tool)continue;
 if(c._abuf!==undefined)continue;
 let tl2=null;try{tl2=(window.STC&&STC.get)?STC.get(c.st.tool):null}catch(e){}
 if(!tl2||typeof tl2.audioTrack!=="function"){c._abuf=null;continue}
 c._abuf=null;
 try{Promise.resolve(tl2.audioTrack(c.st.params||{})).then(b=>{c._abuf=b||null}).catch(()=>{})}catch(e){}
}}
const _imp=importFiles;importFiles=async function(f){await _imp(f);relink()};
/* كان بيسترجع حفظ IndexedDB على طول ويسيب حفظ localStorage، فلو التعديل الأخير
   اتحفظ في localStorage بس (أسرع)، الاسترجاع كان بيرجّع نسخة أقدم ويضيّع الشغل.
   بقى بنقارن وقت الاتنين ونسترجع الأحدث. */
/* فتح مشروع من المخزن كمان لازم يرسم فريم فورًا بدل ما المعاينة تفضل سودا */
try{if(window.PS&&PS.openRec){const _or=PS.openRec;PS.openRec=async function(){const r=await _or.apply(this,arguments);try{forcePaint()}catch(e){}setTimeout(function(){try{forcePaint()}catch(e){}},150);return r}}}catch(e){}
setTimeout(async()=>{
 let idbTs=0;try{if(window.PS&&PS.autoTs)idbTs=await PS.autoTs()}catch(e){}
 let lsTs=0;try{const j=JSON.parse(localStorage.getItem(AK)||"null");lsTs=(j&&+j.ts)||0}catch(e){}
 if(idbTs&&idbTs>=lsTs){try{if(await PS.restoreAutoIDB())return}catch(e){}}
 restoreAuto();
},600);
/* لو نسخة القرص (autosave.gobymon) كانت أحدث من اللي في الذاكرة بس تالفة أو ناقصة، الـpreload
   بيسيب نسخة أقدم ويعلم هنا. لازم نقول للمستخدم إن اللي مفتوح مش أحدث شغل — السكوت هنا معناه
   إنه يشتغل على نسخة قديمة وهو فاكرها أحدث حاجة. */
setTimeout(function(){try{
 const k="gm_disk_autosave_err",v=localStorage.getItem(k);if(!v)return;
 localStorage.removeItem(k);
 let o=null;try{o=JSON.parse(v)}catch(e){}
 const when=(o&&o.ts)?new Date(o.ts).toLocaleString("ar-EG"):"";
 toast("فيه نسخة أحدث على الجهاز"+(when?" (آخر تعديل "+when+")":"")+" مش قادرة تتقرا ("+((o&&o.reason)||"ملف تالف")+") — اللي مفتوح دلوقتي مش أحدث شغل، بص في النسخ الاحتياطية في «المشاريع»");
}catch(e){}},4200);
/* تحميل مسبق لمحرك ffmpeg (32 م.ب) في وقت الفراغ: لو المستخدم صدّر قبل كده،
   أو لو الشبكة مش مقنّنة. لو أول مرة وعلى شبكة موبايل، بنستنى لما يفتح التصدير. */
try{setTimeout(function(){try{
 const warm=localStorage.getItem("montage_ffmpeg_warm")==="1";
 const cn=navigator.connection||{};
 const metered=!!cn.saveData||/(^|-)2g|(^|-)3g/.test(String(cn.effectiveType||""));
 if(!warm&&metered)return;
 const go=function(){try{if(window.FFIMP&&FFIMP.load)FFIMP.load().catch(function(){})}catch(e){}};
 if(window.requestIdleCallback)requestIdleCallback(go,{timeout:8000});else setTimeout(go,4000);
}catch(e){}},2500)}catch(e){}

// ===== keyframes =====
const KFP={x:["أفقي",0,1,.01,.5],y:["رأسي",0,1,.01,.5],sc:["الحجم",.05,4,.01,1],rot:["دوران Z °",-720,720,1,0],op:["الشفافية",0,1,.01,1],rx:["دوران X °",-180,180,1,0],ry:["دوران Y °",-180,180,1,0],z3:["عمق Z (3D)",-2000,2000,1,0],
 cl:["قص يسار",0,1,.01,0],cr:["قص يمين",0,1,.01,0],ct:["قص أعلى",0,1,.01,0],cb:["قص أسفل",0,1,.01,0],
 kx0:["قص داخلي x0",0,1,.01,0],ky0:["قص داخلي y0",0,1,.01,0],kx1:["قص داخلي x1",0,1,.01,1],ky1:["قص داخلي y1",0,1,.01,1],
 bl:["بلور",0,40,.5,0],sh:["ظل",0,80,1,0],kb:["كين برنز",0,1,.01,0],vol:["مستوى الصوت",0,2,.01,1]};
const EASE={lin:["خطي",t=>t],ease:["ناعم",t=>t*t*(3-2*t)],in:["بطيء ثم سريع",t=>t*t*t],out:["سريع ثم بطيء",t=>1-Math.pow(1-t,3)],back:["ارتداد",t=>{const c1=1.70158,c3=c1+1;return 1+c3*Math.pow(t-1,3)+c1*Math.pow(t-1,2)}],spring:["سبرينج",t=>{const z=.35,w=9,wd=w*Math.sqrt(1-z*z);return t<=0?0:t>=1?1:1-Math.exp(-z*w*t)*(Math.cos(wd*t)+(z*w/wd)*Math.sin(wd*t))}],overshoot:["ارتداد مطاطي",t=>{const z=.18,w=13,wd=w*Math.sqrt(1-z*z);return t<=0?0:t>=1?1:1-Math.exp(-z*w*t)*(Math.cos(wd*t)+(z*w/wd)*Math.sin(wd*t))}]};
/* سبرينج مخمّد: ζ نسبة التخميد و ω التردد — حل مغلق، فالقيمة دالة في الزمن. */
function springEase(t,z,w){if(!(t>0))return 0;if(t>1)t=1;z=+z>0?+z:.35;w=+w>0?+w:9;
 if(z<1){const wd=w*Math.sqrt(1-z*z);return 1-Math.exp(-z*w*t)*(Math.cos(wd*t)+(z*w/wd)*Math.sin(wd*t))}
 return 1-Math.exp(-w*t)*(1+w*t)}
function kfBase(c,k){const P=c.p||{};if(k.indexOf("st.")===0){const sp=(c.st&&c.st.params)||{};const v=+sp[k.slice(3)];return isFinite(v)?v:0}if(k.indexOf("fx.")===0){const i=+k.slice(3);return (c.fx&&c.fx[i]&&+c.fx[i].amt)||0}if(k.indexOf("g.")===0){const gk=k.slice(2);return (c.g&&+c.g[gk])||0}if(k==="kx1")return P.kx1??1;if(k==="ky1")return P.ky1??1;if(k==="vol")return P.vol??1;if(k==="speed")return P.speed??1;return k==="x"?(P.x??.5):k==="y"?(P.y??.5):k==="sc"?(P.sc??1):k==="op"?(P.op??1):(P[k]||0)}
/* تماس المنحنى عند المفتاح: مشتق مركزي من المفتاحين الحواليه، بصفر عند الطرفين
   وبحد 3× ميل الجزء (Fritsch-Carlson) عشان القيمة ما تتجاوزش المفاتيح.
   النتيجة: الحركة بتعدّي على المفتاح الأوسط بسرعة متصلة بدل ما تقف عنده،
   ومفتاحين بس بيفضلوا زي ما هما (تخفيف ناعم عند الطرفين). */
function kfSlope(a,i){const n=a.length;if(n<3||i<=0||i>=n-1)return 0;
 const dt=a[i+1][0]-a[i-1][0];if(!(dt>1e-6))return 0;
 const d0=(a[i][1]-a[i-1][1])/Math.max(1e-6,a[i][0]-a[i-1][0]);
 const d1=(a[i+1][1]-a[i][1])/Math.max(1e-6,a[i+1][0]-a[i][0]);
 if(d0*d1<=0)return 0;
 let m=(a[i+1][1]-a[i-1][1])/dt;
 const lim=3*Math.min(Math.abs(d0),Math.abs(d1));
 if(Math.abs(m)>lim)m=(m<0?-lim:lim);
 return m}
function kfHermite(a,i,lt){const p=a[i],q=a[i+1],dt=Math.max(1e-6,q[0]-p[0]);
 const u=Math.max(0,Math.min(1,(lt-p[0])/dt)),u2=u*u,u3=u2*u;
 const m0=(i===0)?0:kfSlope(a,i),m1=(i===a.length-2)?0:kfSlope(a,i+1);
 return (2*u3-3*u2+1)*p[1]+(u3-2*u2+u)*dt*m0+(-2*u3+3*u2)*q[1]+(u3-u2)*dt*m1}
function kfVal(c,k,lt){const a=c.kf&&c.kf[k];if(!a||!a.length)return kfBase(c,k);if(lt<=a[0][0])return a[0][1];const L=a[a.length-1];if(lt>=L[0])return L[1];
 for(let i=0;i<a.length-1;i++){const p=a[i],q=a[i+1];if(lt>=p[0]&&lt<=q[0]){const e=p[2]||"ease";if(e==="ease"||e==="smooth")return kfHermite(a,i,lt);
  const u=(lt-p[0])/Math.max(1e-6,q[0]-p[0]);
  /* سبرينج لكل كي فريم: ζ و ω في الخانة الرابعة [t,v,'spring',[z,w]] */
  if(e==="spring"){const pr=(p[3]&&p[3].length===2)?p[3]:[.35,9];return p[1]+(q[1]-p[1])*springEase(u,pr[0],pr[1])}
  const f=(EASE[e]||EASE.ease)[1](u);return p[1]+(q[1]-p[1])*f}}return L[1]}
function kfP(c,lt){const o={};for(const k in c.kf)if(c.kf[k]&&c.kf[k].length)o[k]=kfVal(c,k,lt);return o}
function kfMarks(c){if(!c.kf)return"";const ts=new Set();for(const k in c.kf)(Array.isArray(c.kf[k])?c.kf[k]:[]).forEach(a=>{if(Array.isArray(a)&&a.length>1&&isFinite(+a[0]))ts.add(+a[0].toFixed(2))});return[...ts].map(t=>`<b class="kd" style="left:${t*S.zoom}px"></b>`).join("")}
let kfEase="ease",kfClip=null;
function kfToggle(c,k){const lt=S.t-c.start;if(lt<0||lt>c.dur)return toast("حط المؤشر داخل العنصر");snap();c.kf??={};const a=c.kf[k]??=[];const i=a.findIndex(x=>Math.abs(x[0]-lt)<.04);if(i>=0){a.splice(i,1);if(!a.length)delete c.kf[k]}else{a.push([lt,kfVal(c,k,lt),kfEase]);a.sort((p,q)=>p[0]-q[0])}if(c.kf&&!Object.keys(c.kf).length)delete c.kf;buildTL();insp();req()}
function kfSet(c,k,v){const lt=S.t-c.start;if(k.indexOf("st.")===0&&!(c.kf&&c.kf[k]&&c.kf[k].length)){c.st&&c.st.params&&(c.st.params[k.slice(3)]=v);return}if(c.kf&&c.kf[k]&&c.kf[k].length){snap();const a=c.kf[k];const i=a.findIndex(x=>Math.abs(x[0]-lt)<.04);if(i>=0)a[i][1]=v;else{a.push([Math.max(0,Math.min(c.dur,lt)),v,kfEase]);a.sort((p,q)=>p[0]-q[0])}buildTL()}else{if(k==="rot")c.p.rot=v;else c.p[k]=v}req()}
function kfStartEnd(c){snap();c.kf??={};for(const k of ["sc","op","x","y","rot"]){c.kf[k]=[[0,kfVal(c,k,0),kfEase],[c.dur,kfVal(c,k,c.dur),kfEase]]}buildTL();insp();req();toast("ضفت كي فريم بداية ونهاية، روح للنهاية وعدّل القيم")}
function kfCopy(c){if(!c.kf)return toast("مفيش حركة للنسخ");window.__kfClip=JSON.parse(JSON.stringify(c.kf));toast("اتنسخت الحركة")}
function kfPaste(c,all){if(!window.__kfClip)return toast("انسخ حركة الأول");snap();const tg=all?S.clips.filter(x=>x.type!=="audio"&&x.type!=="fx"):[c];tg.forEach(x=>{const kf=JSON.parse(JSON.stringify(window.__kfClip)),sc=x.dur/(kfPaste.src||x.dur);for(const k in kf)kf[k].forEach(a=>a[0]=Math.min(x.dur,a[0]));x.kf=kf});buildTL();insp();req();toast("اتطبقت على "+tg.length+" عنصر")}
(window.INSP_AFTER=window.INSP_AFTER||[]).push(function(){const c=sel();if(!c||c.type==="audio"||c.type==="fx")return;const el=$("#insp");const lt=Math.max(0,Math.min(c.dur,S.t-c.start));
 let h=`<h3 style="margin-top:14px">◆ كي فريم وأتمتة</h3><div class="row"><button id="kse">بداية/نهاية</button><select id="kez">${Object.entries(EASE).map(([k,v])=>`<option value="${k}" ${k===kfEase?"selected":""}>${v[0]}</option>`).join("")}</select></div>`;
 for(const k in KFP){const f=KFP[k],v=kfVal(c,k,lt),on=c.kf&&c.kf[k]&&c.kf[k].some(a=>Math.abs(a[0]-lt)<.04);h+=`<label>${f[0]}${c.kf&&c.kf[k]?" ("+c.kf[k].length+" كي)":""}</label><div class="row" style="align-items:center"><input type="range" min="${f[1]}" max="${f[2]}" step="${f[3]}" data-kv="${k}" value="${v}" style="flex:4"><button data-kk="${k}" style="flex:1;${on?"background:#ff5d8f":""}">◆</button></div>`}
 const _spr=[];for(const kk in (c.kf||{})){const aa=c.kf[kk];if(!aa)continue;const ii=aa.findIndex(x=>Math.abs(x[0]-lt)<.04);if(ii>=0)_spr.push([kk,ii])}
 if(_spr.length){h+=`<label>سبرينج ζ / ω لكل كي فريم</label>`;_spr.forEach(([kk,ii])=>{const pr=(c.kf[kk][ii][3]&&c.kf[kk][ii][3].length===2)?c.kf[kk][ii][3]:[.35,9];
  h+=`<div class="row" style="align-items:center;gap:6px;margin-bottom:4px"><span style="flex:2;font-size:11px;opacity:.8">${kk}</span><input type="number" step="0.05" min="0.05" max="2" data-sz="${kk}:${ii}" value="${pr[0]}" style="flex:1"><input type="number" step="0.5" min="1" max="60" data-sw="${kk}:${ii}" value="${pr[1]}" style="flex:1"></div>`})}
 h+=`<div id="kfxBox"></div>`;
 h+=`<div class="row" style="margin-top:6px"><button id="kcp">نسخ الحركة</button><button id="kps">لصق</button><button id="kpa">لصق للكل</button></div>`;
 el.insertAdjacentHTML("beforeend",h);$("#kse").onclick=()=>kfStartEnd(c);$("#kez").onchange=e=>kfEase=e.target.value;$("#kcp").onclick=()=>kfCopy(c);$("#kps").onclick=()=>kfPaste(c,false);$("#kpa").onclick=()=>kfPaste(c,true);
 el.querySelectorAll("[data-kk]").forEach(b=>b.onclick=()=>kfToggle(c,b.dataset.kk));el.querySelectorAll("[data-kv]").forEach(i=>i.oninput=()=>kfSet(c,i.dataset.kv,+i.value));
 el.querySelectorAll("[data-sz],[data-sw]").forEach(inp=>inp.oninput=()=>{
  const parts=inp.dataset.sz?inp.dataset.sz.split(":"):inp.dataset.sw.split(":");
  const key=parts[0], idx=+parts[1], a2=c.kf[key];if(!a2||!a2[idx])return;
  const cur=(a2[idx][3]&&a2[idx][3].length===2)?a2[idx][3].slice():[.35,9];
  if(inp.dataset.sz)cur[0]=Math.max(.05,Math.min(2,+inp.value));else cur[1]=Math.max(1,Math.min(60,+inp.value));
  a2[idx][3]=cur;a2[idx][2]="spring";try{req()}catch(e){}try{forcePaint&&forcePaint()}catch(e){}
 })});

function an2s(c,lt,h,w){const P=c.p;if(P.animOut&&P.animOut!=="none"){const rem=c.dur-lt,dd=P.animD||.6;if(rem<dd){const r=TANIM[P.animOut][1](clamp(rem/dd),h,w);return r.s||1}}return 1}
const TMOVE={none:()=>({}),float:t=>({ty:Math.sin(t*2)*12}),shake:t=>({tx:Math.sin(t*60)*5,ty:Math.cos(t*47)*4}),pulse:t=>({s:1+Math.sin(t*4)*.05}),swing:t=>({rot:Math.sin(t*3)*.06}),bob:t=>({ty:Math.abs(Math.sin(t*4))*-16}),wave:t=>({tx:Math.sin(t*2.5)*16,ty:Math.sin(t*5)*6}),drift:t=>({tx:t*10,s:1+t*.01}),heart:t=>({s:1+Math.max(0,Math.sin(t*6))*.08}),jelly:t=>({s:1+Math.sin(t*8)*.04,rot:Math.sin(t*5)*.03})};
const TMOVEN={none:"ثابتة",float:"طفو",shake:"اهتزاز",pulse:"نبض",swing:"أرجحة",bob:"نط",wave:"موجة",drift:"انجراف",heart:"دقّة قلب",jelly:"جيلي"};

// ===== generated text styles (parametric families x palettes x animations) =====
{const PC=[["#ffffff","#6c8cff","#1b1f4a","أبيض"],["#ffd166","#ff7a59","#5a2a00","أصفر"],["#ff6fa5","#ffd1e6","#6b0f3a","وردي"],["#4ade80","#e8ffe9","#064e2b","أخضر"],["#38bdf8","#e0f7ff","#05304d","سماوي"],["#c084fc","#f3e8ff","#3b1067","بنفسجي"],["#fb7185","#fff1f2","#6b0f1a","أحمر"],["#fb923c","#fff7ed","#5a2300","برتقالي"],["#facc15","#111111","#3a3000","كوميك"],["#0f172a","#ffffff","#94a3b8","كحلي"]];
const FAM=[["ظل ناعم",(c)=>({col:c[0]})],["إطار خارجي",(c)=>({col:c[0],stroke:c[2],sw:.14})],["إطار ملون",(c)=>({col:"#fff",stroke:c[0],sw:.16})],["نيون",(c)=>({col:"#fff",glow:c[0]})],["كبسولة",(c)=>({col:c[3]==="كحلي"?"#fff":"#111",pill:c[0]+"ee"})],["تدرج",(c)=>({grad:[c[0],c[1]],stroke:c[2],sw:.08})],["ثلاثي الأبعاد",(c)=>({col:c[0],ext:c[2]})],["إطار مزدوج",(c)=>({col:c[0],stroke:"#fff",stroke2:c[2],sw:.07})],["مفرّغ",(c)=>({hollow:true,stroke:c[0],sw:.06})],["ستيكر",(c)=>({col:c[0],stroke:"#fff",stroke2:"#0008",sw:.1})],["شريط",(c)=>({col:"#fff",pill:c[2]+"dd",y:.85,size:60})],["توهج وإطار",(c)=>({col:"#fff",glow:c[0],stroke:c[2],sw:.07})],["ريترو",(c)=>({col:c[1],ext:c[0],stroke:c[2],sw:.05})],["كوميك",(c)=>({col:c[0],stroke:"#000",sw:.14,hsh:"#000"})],["مظلل حاد",(c)=>({col:c[0],hsh:c[2]})],["زجاج",(c)=>({col:"#fff",pill:"#ffffff30",stroke:"#fff",sw:.03})]];
const AIN=["fadeUp","pop","slideR","blurIn","drop","zoom","spin","rubber","bounceIn","glitch","type","flipX"],AOUT=["none","fadeUp","zoomOut","blurIn","slideL","none"];
const MV=["none","float","pulse","swing","bob","wave","heart","jelly","shake","drift"];let n=0;
for(const lang of ["ar","en"])FAM.forEach((f,fi)=>PC.forEach((c,ci)=>{for(let v=0;v<(lang==="ar"?2:2);v++){const k=n++;const p={size:100,...f[1](c),anim:AIN[(k*7+fi+v)%AIN.length],animOut:AOUT[(k+ci)%AOUT.length],mv:v?MV[(k+fi)%MV.length]:"none"};if(lang==="en"){p.en=1;p.font="Impact"}
 if(lang==="ar"&&v===0&&fi<6&&ci<2)continue;TXT.push([(lang==="en"?"EN ":"")+f[0]+" "+c[3]+(v?" +":""),p])}}));}
const TICOL={bold:["#c4b5fd","#7c3aed"],italic:["#a5f3fc","#0e7490"],up:["#86efac","#15803d"],down:["#fdba74","#c2410c"],l:["#93c5fd","#1d4ed8"],c:["#f9a8d4","#be185d"],r:["#fcd34d","#b45309"]};
function TICON(k,on){const col=TICOL[k]||["#a5b4fc","#4f46e5"],id="ti"+(_ic++);let g="";
 if(k==="l")g=`<rect x="4" y="5" width="16" height="2.6" rx="1.3" fill="#fff"/><rect x="4" y="10.7" width="10" height="2.6" rx="1.3" fill="#fff"/><rect x="4" y="16.4" width="14" height="2.6" rx="1.3" fill="#fff"/>`;
 else if(k==="c")g=`<rect x="4" y="5" width="16" height="2.6" rx="1.3" fill="#fff"/><rect x="7" y="10.7" width="10" height="2.6" rx="1.3" fill="#fff"/><rect x="5" y="16.4" width="14" height="2.6" rx="1.3" fill="#fff"/>`;
 else if(k==="r")g=`<rect x="4" y="5" width="16" height="2.6" rx="1.3" fill="#fff"/><rect x="10" y="10.7" width="10" height="2.6" rx="1.3" fill="#fff"/><rect x="6" y="16.4" width="14" height="2.6" rx="1.3" fill="#fff"/>`;
 else{const tx=k==="bold"?"B":k==="italic"?"I":k==="up"?"A+":"A−";g=`<text x="12" y="17" text-anchor="middle" font-size="${k==="up"||k==="down"?12:14}" font-weight="900" font-style="${k==="italic"?"italic":"normal"}" font-family="system-ui,sans-serif" fill="#fff">${tx}</text>`}
 return `<svg class="ti" width="30" height="30" viewBox="0 0 24 24"><defs><linearGradient id="${id}" x1="0" y1="0" x2=".3" y2="1"><stop offset="0" stop-color="${col[0]}"/><stop offset="1" stop-color="${col[1]}"/></linearGradient></defs><rect x=".6" y=".6" width="22.8" height="22.8" rx="7.6" fill="url(#${id})"/><rect x="1.2" y="1" width="21.6" height="9.5" rx="6" fill="#fff" fill-opacity=".18"/><rect x=".6" y=".6" width="22.8" height="22.8" rx="7.6" fill="none" stroke="#fff" stroke-opacity="${on?".6":".2"}"/><g opacity="${on?"1":".82"}">${g}</g></svg>`}
function slRow(label,attrs,val,fmt){const mn=+attrs.min,mx=+attrs.max,pct=Math.max(0,Math.min(100,Math.round((val-mn)/(mx-mn||1)*100)));
 return `<div class="slrow"><div class="slh"><span>${label}</span><b class="slv">${fmt(val)}</b></div><input type="range" ${Object.entries(attrs).map(([k,v])=>`${k}="${v}"`).join(" ")} value="${val}" style="--fill:${pct}%"></div>`}
document.addEventListener("input",e=>{const i=e.target;if(i&&i.type==="range"){const mn=+i.min||0,mx=+i.max||100;i.style.setProperty("--fill",Math.max(0,Math.min(100,(i.value-mn)/(mx-mn||1)*100))+"%")}},true);

// ================= FONT PICKER (all fonts, live preview of the real text) =================
const ARF=["Cairo","Tajawal","Amiri","Noto Kufi Arabic","Almarai","Changa","Lateef","Scheherazade New","Aref Ruqaa","Reem Kufi","El Messiri","Harmattan","Mada","Rakkas","Lemonada","Baloo Bhaijaan 2","Noto Naskh Arabic","Noto Sans Arabic","IBM Plex Sans Arabic","Alexandria"];
let SYSF=null,SYSErr=null;
async function readSysFonts(){
 if(!window.queryLocalFonts){SYSErr="المتصفح/النظام ده مش بيدعم قراءة خطوط الجهاز";return false}
 try{const fl=await window.queryLocalFonts();SYSF=[...new Set(fl.map(f=>f.family))].sort((a,b)=>a.localeCompare(b));SYSErr=null;return true}
 catch(e){SYSErr=(e&&e.name==="NotAllowedError")?"محتاج إذن قراءة خطوط الجهاز (اضغط الزرار ووافق)":"مش قادر أقرأ خطوط الجهاز ("+(e&&e.name||e)+")";return false}
}
function fontPicker(c){
 let o=document.getElementById("fpOv");
 const cur=()=>c.p.font||"Cairo";
 if(o)o.remove();
 o=document.createElement("div");o.id="fpOv";
 o.style.cssText="position:fixed;inset:0;z-index:9500;background:#000c;display:flex;align-items:center;justify-content:center;padding:10px;direction:rtl";
 o.innerHTML=`<div style="width:min(560px,96vw);max-height:88vh;display:flex;flex-direction:column;background:linear-gradient(160deg,#252c52,#141a2e);border:1px solid #ffffff26;border-radius:20px;box-shadow:0 24px 60px #000c;overflow:hidden">
  <div style="display:flex;align-items:center;gap:8px;padding:12px 12px 8px"><b style="color:#fff;font-size:15px">الخطوط</b><span id="fpCnt" style="font-size:11px;color:#93a3c4"></span><span style="flex:1"></span><button id="fpX" style="background:#0f1420;border:1px solid #ffffff22;color:#cbd6ea;border-radius:10px;padding:4px 10px;cursor:pointer">إغلاق</button></div>
  <div style="padding:0 12px 8px"><input id="fpQ" placeholder="ابحث باسم الخط…" style="width:100%;padding:9px 11px;border-radius:12px;background:#0b1120;border:1px solid #ffffff26;color:#fff;font-size:14px"></div>
  <div id="fpChips" style="display:flex;gap:6px;padding:0 12px 8px;flex-wrap:wrap"></div>
  <div id="fpList" style="flex:1;overflow:auto;padding:0 10px 12px"></div>
  <div style="padding:8px 12px 12px;border-top:1px solid #ffffff14;font-size:11px;color:#8b9bb8;line-height:1.7" id="fpNote"></div>
 </div>`;
 document.body.appendChild(o);
 const note=o.querySelector("#fpNote");
 let filt="all",q="";
 const paint=()=>{
  const list=o.querySelector("#fpList");list.innerHTML="";
  const isAr=!c.p.en;
  const ql=(q||"").toLowerCase().trim();
  const G=window.GMFONTS||[];
  const col=(title,script,dim)=>{
   const wrap=document.createElement("div");
   wrap.style.cssText="flex:1;min-width:0;display:flex;flex-direction:column;opacity:"+(dim?".4":"1")+";transition:opacity .15s";
   const h=document.createElement("div");
   h.style.cssText="font-size:11px;color:#8b9bb8;padding:2px 4px 6px;border-bottom:1px solid #ffffff14;margin-bottom:6px";
   const arr=G.filter(x=>x.s===script&&(!ql||x.n.toLowerCase().includes(ql)||x.f.toLowerCase().includes(ql)));
   const fams=[...new Set(arr.map(x=>x.n))];
   h.textContent=title+" · "+fams.length+" عيلة";
   wrap.appendChild(h);
   const box=document.createElement("div");
   box.style.cssText="overflow:auto;flex:1;display:flex;flex-direction:column;gap:2px;padding-bottom:8px";
   fams.forEach(n=>{
    const on=n===cur();
    const row=document.createElement("button");
    row.style.cssText="display:block;width:100%;text-align:right;padding:6px 8px;border-radius:9px;border:1px solid "+(on?"#4ade8088":"transparent")+";background:"+(on?"#0b2a1c":"transparent")+";color:#e8eefc;cursor:pointer;font-family:'"+n+"',sans-serif;font-size:17px;line-height:1.5;white-space:nowrap;overflow:hidden;text-overflow:ellipsis";
    row.textContent=n;row.title=n;
    row.onmouseenter=()=>{if(!on)row.style.background="#ffffff0f"};
    row.onmouseleave=()=>{if(!on)row.style.background="transparent"};
    row.onclick=()=>{snap();c.p.font=n;preloadFont(n);req();o.remove();insp();toast("الخط: "+n)};
    box.appendChild(row);
   });
   if(!fams.length)box.innerHTML='<div style="color:#8b9bb8;font-size:12px;padding:10px">مفيش خطوط بالبحث ده</div>';
   wrap.appendChild(box);
   return wrap;
  };
  const cols=document.createElement("div");
  cols.style.cssText="display:flex;gap:10px;height:100%;align-items:stretch";
  cols.appendChild(col("عربي","ar",false));
  cols.appendChild(col("إنجليزي","en",isAr));
  list.appendChild(cols);
  o.querySelector("#fpCnt").textContent=(window.GMFONTS||[]).length+" خط مدمج";
  note.innerHTML=isAr?"العمود الإنجليزي باهت لأن النص الحالي عربي — تقدر تختار منه برضه لو عايز. الاسم في كل عمود مكتوب بخطه نفسه.":"النص الحالي إنجليزي، فالعمود العربي باهت.";
 };
 const chips=[["all","الكل"],["bundled","المدمجة"],["sys","خطوط الجهاز"],["fav","★ المفضلة"],["ar","عربي"]];
 const ch=o.querySelector("#fpChips");
 const paintChips=()=>{ch.innerHTML="";chips.forEach(([k,l])=>{const b=document.createElement("button");b.textContent=l;b.style.cssText="padding:5px 10px;border-radius:10px;font-size:11.5px;cursor:pointer;border:1px solid "+(filt===k?"#4ade80":"#ffffff22")+";background:"+(filt===k?"#0b2a1c":"#0f1420")+";color:#dbe4f7";b.onclick=()=>{filt=k;paintChips();paint()};ch.appendChild(b)});
  const sb=document.createElement("button");sb.textContent="اقرأ خطوط الجهاز";sb.style.cssText="padding:5px 10px;border-radius:10px;font-size:11.5px;cursor:pointer;border:1px solid #38bdf888;background:#07222e;color:#bfe9ff";
  sb.onclick=async()=>{sb.textContent="بيقرأ…";const ok=await readSysFonts();sb.textContent=ok?"اقرأ تاني":"حاول تاني";paintChips();paint()};
  ch.appendChild(sb)};
 paintChips();paint();
 o.querySelector("#fpQ").oninput=e=>{q=e.target.value;paint()};
 o.querySelector("#fpX").onclick=()=>o.remove();
 o.onclick=e=>{if(e.target===o)o.remove()};
}
// ===== text editing UX =====
(window.INSP_AFTER=window.INSP_AFTER||[]).push(function(){const c=sel();if(!c||c.type!=="text")return;const P=c.p,el=$("#insp");
 const an=Object.entries(TANIM).map(([k,v])=>[k,v[0]]);const op=(arr,cur)=>arr.map(([k,n])=>`<option value="${k}" ${k===(cur||"none")?"selected":""}>${n}</option>`).join("");
 el.insertAdjacentHTML("afterbegin",`<div class="txcard">
  <div class="txhead"><span class="txico">✎</span><b>تعديل النص</b><span class="txbadge">${(c.text||"").length} حرف</span></div>
  <textarea id="txq" rows="2" class="txq" style="font-family:'${P.font||"Cairo"}',sans-serif">${(c.text||"").replace(/</g,"&lt;")}</textarea>
  <label class="ds-chk" style="margin:6px 0 2px"><input type="checkbox" id="txcap" ${c.cap?"checked":""}><span>كشف كلمة بكلمة</span></label>
  <div class="txfrow"><button id="fsel" class="txfs txfbtn" title="اختار خط من كل الخطوط">${P.font||"Cairo"} <b style="opacity:.6">▾</b></button><button id="ffav" class="txfav" title="مفضلة (أقصى 10)">${FAV().includes(P.font||"Cairo")?IGF("star",14):IG("star",14)}</button></div>
  <div class="txprev" id="txprev" style="font-family:'${P.font||"Cairo"}',sans-serif">أبجد هوّز — ${P.font||"Cairo"}</div>
  <div class="txsect">الألوان</div>
  <div class="txcols">
   <label class="txcol"><span>لون النص</span><input type="color" data-p="col" value="${P.col||"#ffffff"}"></label>
   <label class="txcol"><span>لون الإطار</span><input type="color" data-tp="stroke" value="${P.stroke||"#000000"}"></label>
   <label class="txcol"><span>لون الظل</span><input type="color" data-tp="shc" value="${(P.shc||"#000000").slice(0,7)}"></label>
  </div>
  <div class="txsect">الإطار والظل</div>
  ${slRow("سُمك الإطار",{min:0,max:.4,step:.01,"data-tp":"sw"},P.stroke?(P.sw||.12):0,v=>Math.round(v*100)+"%")}
  ${slRow("تمويه الظل",{min:0,max:1,step:.02,"data-tp":"shb"},P.shb??.18,v=>Math.round(v*100)+"%")}
  ${slRow("بُعد الظل",{min:0,max:.3,step:.01,"data-tp":"shy"},P.shy??.06,v=>Math.round(v*100)+"%")}
  <div class="txsect">الحركة</div>
  <div class="tx2col"><div><label>دخول</label><select data-tp="anim">${op(an,P.anim)}</select></div><div><label>خروج</label><select data-tp="animOut">${op(an,P.animOut)}</select></div></div>
  <label>حركة مستمرة</label><select data-tp="mv">${op(Object.entries(TMOVEN),P.mv)}</select>
 </div>`);
 const tc=$("#txcap");
 if(tc)tc.onchange=()=>{
  setCapOn(c,tc.checked);
  try{toast(c.cap?"النص بيظهر كلمة كلمة":"النص بيظهر كامل مرة واحدة")}catch(e){}
 };
 $("#fsel").onclick=()=>fontPicker(c);
 $("#ffav").onclick=()=>{const f=P.font||"Cairo",a=FAV(),i=a.indexOf(f);if(i>=0)a.splice(i,1);else{if(a.length>=10)return toast("أقصى حد 10 خطوط مفضلة");a.unshift(f)}localStorage.setItem("montage_fav",JSON.stringify(a));insp()};
 const tq=$("#txq");tq.oninput=()=>{c.text=tq.value;P.text=tq.value;if(c.cap)try{capFit(c)}catch(e){};const bd=document.querySelector(".txcard .txbadge");if(bd)bd.textContent=(c.text||"").length+" حرف";try{tlLabelSoon()}catch(e){}req()};
 el.querySelectorAll("[data-tp]").forEach(i=>{i._fmt=(i.type==="range"&&["sw","shb","shy"].includes(i.dataset.tp))?(v=>Math.round(v*100)+"%"):null;const f=()=>{let v=i.type==="range"?+i.value:i.value;if(i._fmt){const lb=i.closest(".slrow"),bb=lb&&lb.querySelector(".slv");if(bb)bb.textContent=i._fmt(v)}const k=i.dataset.tp;if(k==="stroke"&&!P.sw)P.sw=.12;if(k==="sw"){if(v===0){delete P.stroke;return req()}if(!P.stroke)P.stroke="#000000"}P[k]=v;req()};i.oninput=f;i.onchange=f});
 el.querySelectorAll("[data-p=col]").forEach(i=>{i.oninput=()=>{P.col=i.value;delete P.grad;req()}})});
/* اسم الكليب على التايم لاين بيتحدّث وإنت بتكتب: قبل كده الكليب كان بيفضل على
   «اكتب نصك هنا» رغم إن النص اتغيّر فعلاً في المشروع. */
let _tlLabT=null;
function tlLabelSoon(){clearTimeout(_tlLabT);_tlLabT=setTimeout(function(){_tlLabT=null;try{buildTL()}catch(e){}},150)}
try{window.tlLabelSoon=tlLabelSoon}catch(e){}
/* أعلى كليب نص تحت المؤشر في المعاينة — دبل الكليك بيدوّر بنفسه مش بيعتمد
   على إن الكليب متحدد قبلها. */
function pickTextAt(cx,cy){
 try{
  const r=cv.getBoundingClientRect(),x=(cx-r.left)/r.width*S.w,y=(cy-r.top)/r.height*S.h;
  const cand=S.clips.filter(c=>(c.type==="text"||c.type==="shape")&&S.t>=c.start&&S.t<c.start+c.dur);
  for(const c of cand.slice().reverse()){
   const P=c.p||{},px=(P.x??.5)*S.w,py=(P.y??.5)*S.h;
   if(c.type==="text"&&c._bb&&c._bb.top!=null){const bb=c._bb,top=bb.top,ht=bb.h,wd=bb.w;
    if(Math.abs(x-px)<wd/2+10&&y>=top-10&&y<=top+ht+10)return c.id;continue}
   const sz=c.type==="text"?(P.size||90):(P.w||.3)*S.w;
   const wd=c.type==="text"?Math.min(S.w*.86,(c.text||"").length*sz*.55+sz):sz,ht=c.type==="text"?sz*1.4:sz;
   if(Math.abs(x-px)<wd/2&&Math.abs(y-py)<ht/2)return c.id}
 }catch(e){}
 return null}
try{window.__pickTextAt=pickTextAt}catch(e){}
function openTextEdit(){const c=sel();if(!c)return;insp();$("#insp").classList.add("show");const t=$("#txq");if(t&&c.type==="text")setTimeout(()=>t.focus(),50)}
// tap text on preview -> select + open editor
cv.addEventListener("click",e=>{const r=cv.getBoundingClientRect(),x=(e.clientX-r.left)/r.width*S.w,y=(e.clientY-r.top)/r.height*S.h;
 const cand=S.clips.filter(c=>(c.type==="text"||c.type==="shape")&&S.t>=c.start&&S.t<c.start+c.dur);let hit=null;
 for(const c of cand.reverse()){const P=c.p,px=(P.x??.5)*S.w,py=(P.y??.5)*S.h;const sz=c.type==="text"?(P.size||90):(P.w||.3)*S.w;const wd=c.type==="text"?Math.min(S.w*.86,(c.text||"").length*sz*.55+sz):sz,ht=c.type==="text"?sz*1.4*Math.max(1,Math.ceil(((c.text||"").length*sz*.55)/(S.w*.86))):sz;
  if(Math.abs(x-px)<wd/2&&Math.abs(y-py)<ht/2){hit=c;break}}
 if(hit){S.sel=hit.id;buildTL();openTextEdit()}});

// mobile: library / timeline share one area
window.openLibTab=function(t){try{tab=t;buildTabs();buildGrid();gPanel(true);return true}catch(e){return false}};

/* ================= بالتات افتكاسات (تاب «ألوان») ================= */
window.openPalettes=function(){
 var o=document.getElementById("palOv"); if(o)o.remove();
 var D=window.GMPALETTES||{videos:[],series:[]};
 var sel=(S.clips||[]).filter(function(x){return x.id===S.sel})[0];
 var target=(sel&&sel.type==="text")?sel:null;
 o=document.createElement("div");o.id="palOv";
 o.style.cssText="position:fixed;inset:0;z-index:9501;background:#000c;display:flex;align-items:center;justify-content:center;padding:10px;direction:rtl";
 function card(p,kind){
  var w=document.createElement("div");
  w.style.cssText="background:#141a2e;border:1px solid #ffffff1a;border-radius:14px;padding:8px;min-width:250px;flex:0 0 auto";
  var h=document.createElement("div");
  h.style.cssText="font-size:12px;color:#dbe4f7;margin:0 2px 6px;display:flex;gap:6px;align-items:center";
  h.innerHTML='<b style="font-weight:600">'+p.ar+'</b><span style="color:#7c8aa8;font-size:10px">'+p.en+'</span>';
  w.appendChild(h);
  var row=document.createElement("div");row.style.cssText="display:flex;gap:4px";
  (p.roles||[]).forEach(function(r){
   var b=document.createElement("button");
   b.title=(r.n||"")+" — "+r.h+" ("+(r.r||"")+")";
   b.style.cssText="flex:1;height:38px;border-radius:8px;border:1px solid #ffffff26;cursor:pointer;background:"+r.h+";position:relative";b.style.setProperty("background",r.h,"important");b.style.setProperty("border-color",r.h,"important");
   b.onclick=function(){
    try{navigator.clipboard.writeText(r.h)}catch(e){}
    if(target){snap();target.p.col=r.h;req();insp();toast("اللون: "+r.h+" — "+(r.n||""))}
    else{toast("اتنسخ: "+r.h+" — "+(r.n||""))}
   };
   row.appendChild(b);
  });
  w.appendChild(row);
  var lab=document.createElement("div");
  lab.style.cssText="display:flex;gap:4px;margin-top:4px";
  (p.roles||[]).forEach(function(r){
   var t=document.createElement("div");
   t.style.cssText="flex:1;font-size:9px;color:#8b9bb8;text-align:center;overflow:hidden;text-overflow:ellipsis;white-space:nowrap";
   t.textContent=r.n||r.r||"";t.title=r.h;
   lab.appendChild(t);
  });
  w.appendChild(lab);
  return w;
 }
 var body=document.createElement("div");
 body.style.cssText="width:min(980px,97vw);max-height:88vh;display:flex;flex-direction:column;background:linear-gradient(160deg,#252c52,#141a2e);border:1px solid #ffffff26;border-radius:20px;box-shadow:0 24px 60px #000c;overflow:hidden";
 var head=document.createElement("div");
 head.style.cssText="display:flex;align-items:center;gap:8px;padding:12px 12px 8px";
 head.innerHTML='<b style="color:#fff;font-size:15px">ألوان</b><span style="font-size:11px;color:#93a3c4">'+((D.videos||[]).length+(D.series||[]).length)+' بالتة · '+((D.videos||[]).length)+' فيديو + '+((D.series||[]).length)+' سلسلة</span><span style="flex:1"></span><span style="font-size:11px;color:'+(target?"#7fe0a0":"#8b9bb8")+'">'+(target?"الضغط بيطبّق اللون على الكليب المحدد":"مفيش كليب نص محدد — الضغط بينسخ الكود")+'</span><button id="palX" style="background:#0f1420;border:1px solid #ffffff22;color:#cbd6ea;border-radius:10px;padding:4px 10px;cursor:pointer">إغلاق</button>';
 body.appendChild(head);
 var sc=document.createElement("div");sc.style.cssText="overflow:auto;padding:0 12px 14px";
 function section(title,arr){
  var h=document.createElement("div");
  h.style.cssText="font-size:12px;color:#a9b7d4;margin:10px 2px 6px";
  h.textContent=title+" ("+arr.length+")";
  sc.appendChild(h);
  var grid=document.createElement("div");
  grid.style.cssText="display:flex;gap:8px;flex-wrap:wrap";
  arr.forEach(function(p){grid.appendChild(card(p))});
  sc.appendChild(grid);
 }
 section("بالتات الفيديوهات",D.videos||[]);
 section("بالتات السلاسل",D.series||[]);
 body.appendChild(sc);
 o.appendChild(body);
 document.body.appendChild(o);
 o.querySelector("#palX").onclick=function(){o.remove()};
 o.onclick=function(e){if(e.target===o)o.remove()};
 return true;
};
window.openFonts=function(){try{var c=(S.clips||[]).filter(function(x){return x.id===S.sel})[0];if(c&&c.type==="text"){fontPicker(c);return true}}catch(e){}return false};
function gPanel(on){document.body.classList.toggle("gp",!!on);if(!on)return;const g=$("#grid"),r=$("#lib").getBoundingClientRect(),W=innerWidth;g.style.left=g.style.right="auto";const w=Math.min(360,W*.88);if(r.left>W/2)g.style.right=(W-r.left+6)+"px";else g.style.left=(r.right+6)+"px";}
{const mq=()=>matchMedia("(max-width:820px)").matches;
 document.addEventListener("pointerdown",e=>{if(!document.body.classList.contains("gp"))return;if(e.target.closest("#grid,#tabs,#lib,.modal,dialog"))return;gPanel(false)},true);
 $("#grid").addEventListener("click",e=>{if(mq()&&e.target.closest(".it")&&tab!=="media")setTimeout(()=>gPanel(false),150)});
 addEventListener("resize",()=>{if(document.body.classList.contains("gp"))gPanel(true)})}

// ===== project files panel =====
function pfBuild(){const el=$("#pf");if(!el.classList.contains("on"))return;const used={};S.clips.forEach(c=>{const k=c.type==="media"||c.type==="audio"?(c.mediaName||c.name):null;if(k)used[k]=(used[k]||0)+1});
 const fonts=new Set(S.clips.filter(c=>c.type==="text").map(c=>c.p.font||"Cairo"));
 el.innerHTML=`<h4><span class="sp">ملفات المشروع (${S.media.length})</span><button id="pfPin" title="تثبيت">${localStorage.montage_pin==="1"?IGF("pin",14):IG("pin",14)}</button><button id="pfX" title="إخفاء">✕</button></h4>`;el.classList.toggle("pin",localStorage.montage_pin==="1");$("#pfPin").onclick=()=>{localStorage.montage_pin=localStorage.montage_pin==="1"?"0":"1";pfBuild();toast(localStorage.montage_pin==="1"?"الملفات مثبتة وفاضلة مفتوحة":"اتفك التثبيت")};$("#pfX").onclick=()=>{el.classList.remove("on");localStorage.montage_pin="0"};
 if(!S.media.length)el.insertAdjacentHTML("beforeend",`<p style="color:var(--mu);font-size:11px;line-height:1.6">مفيش ملفات لسه. استورد من تبويب ميديا وهتظهر هنا.</p>`);
 S.media.forEach((m,i)=>{const d=document.createElement("div");d.className="pfi";d.draggable=true;d.ondragstart=e=>e.dataTransfer.setData("text/plain",String(i));
  let th;if(m.th instanceof HTMLElement){th=m.th.cloneNode?document.createElement("canvas"):null;th.width=th.height=96;th.getContext("2d").drawImage(m.th,0,0)}
  else if(m.kind==="video"){const t=THC.get(m.el);th=document.createElement("canvas");th.width=th.height=96;if(t&&t.a[0])th.getContext("2d").drawImage(t.a[0],0,0,96,96*9/16*1.0+30);else{thumbs(m.el)}}
  else{th=document.createElement("div");th.className="pi";th.textContent=m.kind==="audio"?"♪":"▶"}
  d.appendChild(th);d.insertAdjacentHTML("beforeend",`<span title="${escT(m.name)}">${escT(m.name)}</span>${used[m.name]?`<b>${escT(String(used[m.name]))}×</b>`:""}`);d.onclick=()=>{useMedia(m);pfBuild();if(localStorage.montage_pin!=="1"&&matchMedia("(max-width:820px)").matches)el.classList.remove("on")};el.appendChild(d)});
 if(fonts.size)el.insertAdjacentHTML("beforeend",`<h4 style="margin-top:8px">الخطوط المستخدمة</h4><div style="font-size:11px;color:var(--mu)">${[...fonts].join("، ")}</div>`)}
/* مشروع جديد فاضي: كان مفيش طريق في الواجهة تبدأ منه مشروع نضيف غير ما تمسح كليب كليب */
$("#bNew").onclick=()=>{
 if(!confirm("مشروع جديد فاضي؟ التايم لاين هيتمسح — المشروع الحالي محفوظ في النسخة التلقائية."))return;
 try{pause()}catch(e){}
 S.clips=[];S.media=[];S.sel=null;S.msel=[];S.t=0;S.dur=12;S.defDur=5;
 /* سجل التراجع بيبدأ من جديد مع المشروع الجديد: قبل كده كان بيفضل شايل لقطة
    المشروع القديم، فأول Ctrl+Z بعد مشروع جديد يرجّع عناصر المشروع القديم
    (أو يمسح الشغل) بدل ما يتراجع عن آخر خطوة. */
 try{hist=[];redo=[];histUI()}catch(e){}
 try{if(window.GMKEYS&&GMKEYS.hist&&GMKEYS.hist.reset)GMKEYS.hist.reset()}catch(e){}
 S.tracks=[{id:1,k:"fx",n:"مؤثرات",op:1,blend:"normal"},{id:2,k:"text",n:"نص"},{id:3,k:"shape",n:"عناصر"},{id:4,k:"media",n:"فيديو 1"},{id:5,k:"bg",n:"خلفية"},{id:6,k:"audio",n:"صوت 1"}];S.tid=7;
 try{buildTL()}catch(e){}try{buildGrid()}catch(e){}try{insp()}catch(e){}try{req()}catch(e){}try{seek(0)}catch(e){}
 try{tlTouch&&tlTouch(["fx","text","shape","media","bg","audio"])}catch(e){}
 try{toast("مشروع جديد فاضي — التايم لاين نضيف")}catch(e){}
};
$("#bPF").onclick=()=>{$("#pf").classList.toggle("on");if(!$("#pf").classList.contains("on"))localStorage.montage_pin="0";pfBuild()};if(localStorage.montage_pin==="1"){$("#pf").classList.add("on");setTimeout(pfBuild,300)}
{const _b=buildTL;buildTL=function(){_b();pfBuild()}}
{const _g=buildGrid;buildGrid=function(){_g();pfBuild()}}

// ===== slider bubbles =====
{const B=$("#sbub");let hideT;const fmtV=r=>{const mn=+r.min||0,mx=+r.max||100,v=+r.value;if(mx<=1&&mn>=0)return Math.round(v*100)+"%";if(mx<=4&&mn>=0)return (+v.toFixed(2))+"×";return String(+v.toFixed(2))};
 /* الكتابة لما القيمة تتغيّر بس: الـMutationObserver تحت بينده init مع كل دفعة
    mutation في الصفحة، فكان بيعيد كتابة --fill على كل سلايدر من غير ما تتغيّر. */
 const upd=r=>{const mn=+r.min||0,mx=+r.max||100,f=(r.value-mn)/(mx-mn||1);const v=(f*100)+"%";if(r.__fillV!==v){r.__fillV=v;r.style.setProperty("--fill",v)}};
 const show=r=>{upd(r);const b=r.getBoundingClientRect(),mn=+r.min||0,mx=+r.max||100,f=(r.value-mn)/(mx-mn||1);B.textContent=fmtV(r);B.style.display="block";B.style.left=(b.left+11+f*(b.width-22))+"px";B.style.top=(b.top-2)+"px";clearTimeout(hideT);hideT=setTimeout(()=>B.style.display="none",900)};
 document.addEventListener("input",e=>{if(e.target.type==="range")show(e.target)},true);
 document.addEventListener("pointerdown",e=>{if(e.target.type==="range")setTimeout(()=>show(e.target),0)},true);
 document.addEventListener("pointerup",()=>{clearTimeout(hideT);hideT=setTimeout(()=>B.style.display="none",500)},true);
 const init=()=>document.querySelectorAll("input[type=range]").forEach(upd);new MutationObserver(init).observe(document.body,{childList:true,subtree:true});init()}

function FAV(){try{return JSON.parse(localStorage.getItem("montage_fav")||"[]")}catch(e){return[]}}
function fontOpts(cur){const fv=FAV(),o=f=>`<option ${f===cur?"selected":""} style="font-family:'${f}'">${f}</option>`;const inF=new Set();let g="";
 for(const f of FFS){if(!f.on)continue;f.faces.forEach(x=>inF.add(x.fam));g+=`<optgroup label="📁 ${f.name} (${f.faces.length})">${f.faces.map(x=>o(x.fam)).join("")}</optgroup>`}
 const bundled=[...new Set(S.fonts)].filter(x=>!inF.has(x)||BUNDLED.includes(x));
 return(fv.length?`<optgroup label="★ المفضلة">${fv.map(o).join("")}</optgroup>`:"")+`<optgroup label="الخطوط المدمجة (${bundled.length})">${bundled.map(o).join("")}</optgroup>`+g}

{const s=$("#fpsSel");s.value=String(FPS());s.onchange=()=>{localStorage.montage_fps=s.value;toast("معدل الإطارات "+s.value+" للمعاينة والتصدير")}}

// ===== v0.6.1: drag/scale/rotate on preview, layer order, text card =====
function curP(c){return c.kf?Object.assign({},c.p,kfP(c,S.t-c.start)):c.p}
function boxy(c){return ["text","shape","media","studio","card","wb","seq"].includes(c.type)}
function gbox(c){const P=curP(c),w=S.w,h=S.h;let bw,bh,x,y;
 if(c.type==="text"){bw=c._bb?c._bb.w:(P.size||90)*4;bh=c._bb?c._bb.h:(P.size||90)*1.4;x=(P.x??.5)*w;y=(P.y??.5)*h}
 else if(c.type==="shape"){bw=(P.w||.3)*w;bh=(P.h||.3)*w;x=(P.x??.5)*w;y=(P.y??.5)*h}
 else if(c.type==="media"){bw=w;bh=h;x=w/2+((P.x??.5)-.5)*w;y=h/2+((P.y??.5)-.5)*h}
 else if(c.type==="studio"){const ar=(c.st&&c.st.w&&c.st.h)?(c.st.h/c.st.w):(h/w);bw=(P.w??1)*w;bh=bw*ar;x=(P.x??.5)*w;y=(P.y??.5)*h}
 else if(c.type==="card"||c.type==="wb"||c.type==="seq"){bw=(P.w??.8)*w;bh=bw*((c.type==="card")?1.35:0.7);x=(P.x??.5)*w;y=(P.y??.5)*h}
 else return null;
 const sc=P.sc||1,sw=sc*(P.stx||1),sh=sc*(P.sty||1),rot=(P.rot||0)*(c.kf&&c.kf.rot?Math.PI/180:1);return{x,y,w:bw*sw,h:bh*sh,rot,sc,sw,sh,bw,bh}}
function toLocal(b,px,py){const dx=px-b.x,dy=py-b.y,c=Math.cos(-b.rot),s=Math.sin(-b.rot);return[dx*c-dy*s,dx*s+dy*c]}
function toWorld(b,lx,ly){const c=Math.cos(b.rot),s=Math.sin(b.rot);return[b.x+lx*c-ly*s,b.y+lx*s+ly*c]}
function kcss(){const r=cv.getBoundingClientRect();return S.w/r.width}
function hdPts(b){
 const c=[[-1,-1],[1,-1],[1,1],[-1,1]].map(([a,b2])=>toWorld(b,a*b.w/2,b2*b.h/2));
 const e=[toWorld(b,b.w/2,0),toWorld(b,-b.w/2,0),toWorld(b,0,b.h/2),toWorld(b,0,-b.h/2)];
 return {c:c,e:e};
}
/* زوايا مسقَطة (من gbox.q) = صندوق على مكان العنصر المرسوم فعليًا.
   اختبار نقطة جوّه مضلع محدّب، ونقاط المقابض (زوايا + منتصف حواف + مقبض تدوير فوق الحافة العلوية). */
function quadIn(q,p){let pos=0,neg=0;for(let i=0;i<4;i++){const A=q[i],B=q[(i+1)%4];const d=(B[0]-A[0])*(p[1]-A[1])-(B[1]-A[1])*(p[0]-A[0]);if(d>1e-9)pos++;else if(d<-1e-9)neg++}return !(pos&&neg)}
function quadHandles(q,k){const mid=(a,b)=>[(a[0]+b[0])/2,(a[1]+b[1])/2];
 const top=mid(q[0],q[1]),cen=mid(q[0],q[2]);
 let nx=top[0]-cen[0],ny=top[1]-cen[1];const L=Math.hypot(nx,ny)||1;nx/=L;ny/=L;
 const off=Math.max(20*(k||1),.06*L);
 return {c:[q[0],q[1],q[2],q[3]],e:[mid(q[1],q[2]),mid(q[3],q[0]),mid(q[2],q[3]),mid(q[0],q[1])],r:[top[0]+nx*off,top[1]+ny*off],top,bot:mid(q[2],q[3])};
}
function selBox(){const c=sel();if(!c||!boxy(c)||S.t<c.start||S.t>=c.start+c.dur)return;const b=gbox(c);if(!b)return;const k=kcss();
 /* إعدادات مقابض التحديد — لازم تتعرف قبل أول استخدام ليها تحت (كانت معرّفة بعد
    أول قراءة لـCF، فـselBox كانت بترمي ReferenceError وتوقف رسم المقابض). */
 const CF=window.__HCFG||{size:1,bw:1,color:'#2fd47a',edge:1,rot:1,dist:1,alpha:1};
 cx.save();cx.setTransform(S.q,0,0,S.q,0,0);
 const pts=b.q?b.q.map(p=>[p[0],p[1]]):[[-1,-1],[1,-1],[1,1],[-1,1]].map(([a,b2])=>toWorld(b,a*b.w/2,b2*b.h/2));
 cx.globalAlpha=(CF.alpha==null?1:CF.alpha);cx.lineWidth=1.2*k*(CF.bw||1);cx.strokeStyle=CF.color||"#2fd47a";cx.setLineDash([]);cx.shadowColor="#0009";cx.shadowBlur=3*k;
 cx.beginPath();pts.forEach((p,i)=>i?cx.lineTo(p[0],p[1]):cx.moveTo(p[0],p[1]));cx.closePath();cx.stroke();
 cx.shadowBlur=0;
 const A=pts[0],B=pts[1],C=pts[2],D=pts[3];
 const arm=9*k*(CF.size||1), off=6.5*k;
 const seg=(p,q)=>{cx.beginPath();cx.moveTo(p[0],p[1]);cx.lineTo(q[0],q[1]);cx.strokeStyle=CF.color||"#2fd47a";cx.lineWidth=2.4*k*(CF.bw||1);cx.stroke()};
 const u=(p,q)=>{const dx=q[0]-p[0],dy=q[1]-p[1],L=Math.hypot(dx,dy)||1;return [dx/L,dy/L]};
 const add=(p,v,s)=>{return [p[0]+v[0]*s,p[1]+v[1]*s]};
 // الزوايا: قوس L بره الحدود
 [[A,B,D],[B,A,C],[C,B,D],[D,A,C]].forEach(([p,n1,n2])=>{
   const v1=u(p,n1),v2=u(p,n2);
   const o1=add(p,v1,-off),o2=add(p,v2,-off);
   const c0=[o1[0]+v2[0]*off, o1[1]+v2[1]*off];
   seg(c0, add(c0,v1,arm)); seg(c0, add(c0,v2,arm));
 });
 // الحواف: بار قصير موازي للحافة
 const bar=(m,v)=>{const h=5.0*k*(CF.edge||1),g=2.2*k*(CF.edge||1);seg([m[0]-v[0]*h,m[1]-v[1]*h],[m[0]-v[0]*g,m[1]-v[1]*g]);seg([m[0]+v[0]*g,m[1]+v[1]*g],[m[0]+v[0]*h,m[1]+v[1]*h])};
 const topM=[(A[0]+B[0])/2,(A[1]+B[1])/2], botM=[(D[0]+C[0])/2,(D[1]+C[1])/2];
 const lftM=[(A[0]+D[0])/2,(A[1]+D[1])/2], rgtM=[(B[0]+C[0])/2,(B[1]+C[1])/2];
 const vt=u(A,B), vb=u(D,C), vl=u(A,D), vr=u(B,C);
 bar(add(topM,vl,-off),vt); bar(add(botM,vl,off),vb);
 bar(add(lftM,vt,-off),vl); bar(add(rgtM,vt,off),vr);
 // أيقونة التدوير
 const rp=b.q?quadHandles(b.q,k).r:toWorld(b,0,rotOff(b,k)),tp=topM;
 if(rp[1]<tp[1]){cx.beginPath();cx.moveTo(tp[0],tp[1]);cx.lineTo(rp[0],rp[1]);cx.strokeStyle="#2fd47a";cx.lineWidth=1.2*k;cx.stroke();}
 const rr=6.5*k*(CF.rot||1);cx.beginPath();cx.arc(rp[0],rp[1],rr,Math.PI*0.25,Math.PI*1.9);cx.strokeStyle=CF.color||"#2fd47a";cx.lineWidth=1.8*k*(CF.bw||1);cx.stroke();
 const ang=Math.PI*0.25;const ax=rp[0]+rr*Math.cos(ang),ay=rp[1]+rr*Math.sin(ang);
 cx.beginPath();cx.moveTo(ax-3.2*k,ay-1.6*k);cx.lineTo(ax+1.2*k,ay-0.4*k);cx.lineTo(ax-1.6*k,ay+3.0*k);cx.closePath();cx.fillStyle="#2fd47a";cx.fill();
 const lx=b.q?(D[0]+C[0])/2:b.x,ly=(b.q?(D[1]+C[1])/2:b.y+b.h/2)+26*k;
 cx.font="600 "+(13*k).toFixed(1)+"px system-ui,sans-serif";cx.textAlign="center";cx.textBaseline="middle";
 const lbl=b.q?(Math.round(Math.hypot(pts[1][0]-pts[0][0],pts[1][1]-pts[0][1]))+"×"+Math.round(Math.hypot(pts[2][0]-pts[1][0],pts[2][1]-pts[1][1]))):(Math.round(b.w)+"×"+Math.round(b.h));
 const tw=cx.measureText(lbl).width+14*k;
 cx.fillStyle="rgba(10,12,18,.72)";cx.beginPath();cx.roundRect?cx.roundRect(lx-tw/2,ly-11*k,tw,22*k,7*k):cx.rect(lx-tw/2,ly-11*k,tw,22*k);cx.fill();
 cx.fillStyle="#e8ecf5";cx.direction="ltr";cx.fillText(lbl,lx,ly);cx.direction="rtl";
 cx.restore()}
// إطار التحديد بيظهر بس وقت ما بتشتغل على البريفيو (ماوس فوقه أو سحب)، مش طبقة دايمة على الصورة
{const pv=document.getElementById("prev")||cv;
 let ht=null;
 const on=()=>{window.__pvHover=true;clearTimeout(ht);ht=setTimeout(()=>{window.__pvHover=false;try{req()}catch(e){}},2500);try{req()}catch(e){}};
 const off=()=>{window.__pvHover=false;try{req()}catch(e){}};
 pv.addEventListener("pointerenter",on);pv.addEventListener("pointermove",on);pv.addEventListener("pointerleave",off);
 cv.addEventListener("pointerdown",()=>{window.__pvDrag=true;window.__pvHover=true});
 addEventListener("pointerup",()=>{if(window.__pvDrag){window.__pvDrag=false;try{req()}catch(e){}}});
 addEventListener("pointercancel",()=>{window.__pvDrag=false;window.__pvHover=false});}
function setProp(c,k,v){const lt=S.t-c.start;if(c.kf&&c.kf[k]&&c.kf[k].length){const a=c.kf[k],i=a.findIndex(x=>Math.abs(x[0]-lt)<.04);if(i>=0)a[i][1]=v;else{a.push([Math.max(0,Math.min(c.dur,lt)),v,kfEase]);a.sort((p,q)=>p[0]-q[0])}}else c.p[k]=v}
/* مقبض التدوير فوق الصندوق بـ42 بكسل — لو العنصر قريب من حد الكادر العلوي
   المقبض كان بيطلع بره المعاينة ومش بيتقبض عليه. بنقصّه لجوه بـ14 بكسل. */
 function rotOff(b,k){const C=window.__HCFG||{dist:1};const above=-b.h/2-20*k*(C.dist||1);return ((b.y+above)>12*k)?above:-(b.h/2-16*k)}
function hitClip(x,y){const order=[];S.tracks.forEach(t=>S.clips.filter(c=>c.track===t.id).forEach(c=>order.push(c)));
 for(const c of order){if(!boxy(c)||S.t<c.start||S.t>=c.start+c.dur)continue;const b=gbox(c);if(!b)continue;if(b.q){if(quadIn(b.q,[x,y]))return c;continue}const[lx,ly]=toLocal(b,x,y);if(Math.abs(lx)<=b.w/2&&Math.abs(ly)<=b.h/2)return c}return null}
cv.style.touchAction="none";
{let drag=null;window.__dragged=false;
 const pt=e=>{const r=cv.getBoundingClientRect();return[(e.clientX-r.left)/r.width*S.w,(e.clientY-r.top)/r.height*S.h]};
 /* اختيار سريع: تغيير الاختيار مش محتاج يعيد بناء التايم لاين كله ولا لوحة الخصائص
    في نفس اللحظة — بنعلّم العنصر المختار بس، ولوحة الخصائص تتحدّث في أول فرصة.
    قبل كده كل دوسة على المعاينة كانت بتعمل buildTL()+insp() فبتاخد ٢٥٠–١٠٠٠ مللي. */
 function selFast(id){
  S.sel=id;
  try{const els=document.querySelectorAll('.clip');for(let i=0;i<els.length;i++){els[i].classList.toggle('sel',+els[i].dataset.id===id)}}catch(e){}
  clearTimeout(selFast._t);
  /* لوحة الخصائص أول بناء ليها ~١٠٠ مللي، فبنأجّلها لبعد الرسمة الجاية:
     الفريم اللي بعد الدوسة بيرسم صندوق التحديد بس، واللوحة تيجي بعده. */
  requestAnimationFrame(function(){selFast._t=setTimeout(function(){try{insp()}catch(e){}},0)});
 }
 cv.addEventListener("pointerdown",e=>{if(S.playing)return;const[x,y]=pt(e),k=kcss();window.__dragged=false;
  let c=sel();let mode=null;
  const _tool=(window.__CTOOL||'scale');
  if(c&&boxy(c)&&S.t>=c.start&&S.t<c.start+c.dur&&_tool!=='sel'){const b=gbox(c);if(b){const sp=toWorld(b,b.w/2,b.h/2),rp=b.q?quadHandles(b.q,k).r:toWorld(b,0,rotOff(b,k));const rm=toWorld(b,b.w/2,0),bm=toWorld(b,0,b.h/2);
   /* عنصر مسقَط (3D): المقابض والاختيار من الزوايا المسقَطة نفسها اللي بتترسم —
      وإلا هتدوس على المقبض اللي شايفه ومايحصلش حاجة، أو تختار عنصر تاني. */
   const hs=b.q?quadHandles(b.q,k):hdPts(b);
   const near=(p)=>Math.hypot(x-p[0],y-p[1])<13*k;
   if(near(rp)&&(_tool==='rot'||_tool==='scale'))mode="r";
   else if(_tool==='rot'){/* في وضع التدوير: المقبض بس */}
   else if(near(hs.c[0])||near(hs.c[1])||near(hs.c[2])||near(hs.c[3]))mode="c";
   else if(near(hs.e[0]))mode="eR"; else if(near(hs.e[1]))mode="eL";
   else if(near(hs.e[2]))mode="eB"; else if(near(hs.e[3]))mode="eT";
   else if(b.q?quadIn(b.q,[x,y]):(Math.abs(x-sp[0])<b.w/2&&Math.abs(y-sp[1])<b.h/2))mode="m"}}
  if(!mode){const h=hitClip(x,y);
   /* دوسة على فراغ = تفضي التحديد. قبل كده كانت بتعمل ولا حاجة، فالمستخدم كان
      عنده صندوق أخضر على الشاشة ومفيش طريقة يفكّه غير ما يختار حاجة تانية. */
   if(!h){if(S.sel!=null||(S.msel||[]).length){S.sel=null;S.msel=[];try{selFast(null)}catch(_){}try{insp()}catch(_){}req()}return}
    if(_tool==='group'){
      const cur=(S.msel||[]).slice();
      const i=cur.indexOf(h.id);
      if(i<0){cur.push(h.id);S.msel=cur;S.sel=h.id}
      else {S.msel=cur;S.sel=h.id}
      try{selFast(h.id)}catch(_){}
      try{buildTL();insp()}catch(_){}
      if(cur.length>1){mode="m"}
      else{return}
    } else {
      if(!c||c.id!==h.id){selFast(h.id);try{var _g=window.gmGroupOf&&gmGroupOf(h.id);if(_g)S.msel=_g.ids.slice()}catch(_){}}c=h;mode="m";
    }
  }
  snap();const b=gbox(c),P=curP(c);let g0=null;
  try{ if(mode==="m"&&(S.msel||[]).length>1){ g0=S.msel.map(function(id){return S.clips.find(function(z){return z.id===id})}).filter(Boolean).map(function(z){return {c:z,x:z.p&&z.p.x!=null?z.p.x:.5,y:z.p&&z.p.y!=null?z.p.y:.5}}) } }catch(_){}
  drag={c,mode,x0:x,y0:y,px:P.x??.5,py:P.y??.5,sc:P.sc||1,sw:P.stx||1,sh:P.sty||1,rot:b.rot,d0:Math.hypot(x-b.x,y-b.y)||1,b,g0,id:e.pointerId};cv.setPointerCapture(e.pointerId);e.preventDefault()});
 cv.addEventListener("pointermove",e=>{if(!drag||e.pointerId!==drag.id)return;const[x,y]=pt(e),d=drag,c=d.c;
  if(Math.hypot(x-d.x0,y-d.y0)>6*kcss())window.__dragged=true;if(!window.__dragged)return;
  if(d.mode==="m"){
    if(d.g0&&d.g0.length>1){const dx=(x-d.x0)/S.w,dy=(y-d.y0)/S.h;d.g0.forEach(function(g){setProp(g.c,"x",g.x+dx);setProp(g.c,"y",g.y+dy)})}
    else{setProp(c,"x",d.px+(x-d.x0)/S.w);setProp(c,"y",d.py+(y-d.y0)/S.h)}}
  else if(d.mode==="c"){setProp(c,"sc",clamp(d.sc*Math.hypot(x-d.b.x,y-d.b.y)/d.d0,.1,8))}
  else if(d.mode==="eR"||d.mode==="eL"){const dx=Math.max(1,Math.abs(d.x0-d.b.x));const ns=clamp(d.sw*Math.abs(x-d.b.x)/dx,.05,8);const oldW=d.b.w*d.sw,newW=d.b.w*ns;
    setProp(c,"stx",ns);const shift=((newW-oldW)/2)/S.w;if(d.mode==="eR")setProp(c,"x",(curP(c).x??.5)+shift);else setProp(c,"x",(curP(c).x??.5)-shift)}
  else if(d.mode==="eB"||d.mode==="eT"){const dy=Math.max(1,Math.abs(d.y0-d.b.y));const ns=clamp(d.sh*Math.abs(y-d.b.y)/dy,.05,8);const oldH=d.b.h*d.sh,newH=d.b.h*ns;
    setProp(c,"sty",ns);const shift=((newH-oldH)/2)/S.h;if(d.mode==="eB")setProp(c,"y",(curP(c).y??.5)+shift);else setProp(c,"y",(curP(c).y??.5)-shift)}
  /* مقابض العرض/الارتفاع بتغيّر التمدد (stx/sty) — مش سُمك الحد.
     قبل كده كانوا بيكتبوا في p.sw/p.sh اللي هما سُمك الحد للنص، فسحب
     المقبض كان بيغيّر الحد الخارجي بدل ما يمدّد العنصر. */

  else{let a=Math.atan2(y-d.b.y,x-d.b.x)+Math.PI/2;setProp(c,"rot",c.kf&&c.kf.rot?a*180/Math.PI:a)}
  req()});
 const end=e=>{if(!drag)return;const d=drag;drag=null;if(window.__dragged){buildTL();insp();setTimeout(()=>window.__dragged=false,50)}};
 cv.addEventListener("pointerup",end);cv.addEventListener("pointercancel",end)}
// layer order
function moveLayer(c,how){snap();const nz=S.tracks;let i=nz.findIndex(t=>t.id===c.track);
 const mk=at=>{const tr={id:S.tid++,k:c.type==="media"?"media":c.type,n:KN[c.type]+" "+(nz.length+1)};nz.splice(at,0,tr);return tr};
 const free=t=>t&&t.k!=="audio"&&!S.clips.some(o=>o!==c&&o.track===t.id&&o.start<c.start+c.dur&&c.start<o.start+o.dur);
 if(how==="front"){const t=nz[0];if(t&&t.id!==c.track&&free(t))c.track=t.id;else if(i!==0)c.track=mk(0).id}
 else if(how==="back"){let j=nz.length-1;while(j>=0&&nz[j].k==="audio")j--;const t=nz[j];if(t&&t.id!==c.track&&free(t))c.track=t.id;else if(i!==j)c.track=mk(j+1).id}
 else if(how==="fwd"){if(i===0)return toast("هو أصلا في المقدمة");const t=nz[i-1];if(free(t))c.track=t.id;else c.track=mk(i).id}
 else{let j=i+1;if(j>=nz.length||nz[j].k==="audio")return toast("هو أصلا في الخلف");const t=nz[j];if(free(t))c.track=t.id;else c.track=mk(j).id}
 S.tracks=S.tracks.filter(t=>t.k==="audio"||S.clips.some(o=>o.track===t.id)||t.id===c.track||S.tracks.length<3);
 buildTL();insp();req();toast("اتغير ترتيب الطبقة")}
function selToAdjLayer(dir){const L=mselList();if(!L.length)return toast("اختار عنصر الأول");
 const ids=[...new Set(L.map(c=>c.track))];
 if(ids.length>1)return toast("العناصر من أكتر من طبقة — استخدم «طبقة جديدة للعناصر»");
 const i=S.tracks.findIndex(t=>t.id===ids[0]),j=i+dir;
 if(i<0)return;
 if(j<0||j>=S.tracks.length)return toast(dir<0?"دي أعلى طبقة":"دي أقل طبقة");
 const tgt=S.tracks[j];
 if(tgt.lock)return toast("الطبقة «"+tgt.n+"» مقفولة — افتح القفل الأول");
 snap();L.forEach(c=>c.track=tgt.id);buildTL();req();toast(L.length+(L.length===1?" عنصر اتنقل":" عناصر اتنقلوا")+" لطبقة «"+tgt.n+"»")}
function selToNewLayer(){const L=mselList();if(!L.length)return toast("اختار عنصر الأول");
 const i=Math.max(0,S.tracks.findIndex(t=>t.id===L[0].track));
 const base=S.tracks[i]||{k:"media"};
 snap();const tr={id:S.tid++,k:base.k,n:"طبقة "+(S.tracks.length+1)};
 S.tracks.splice(i,0,tr);L.forEach(c=>c.track=tr.id);buildTL();req();toast(L.length+(L.length===1?" عنصر في طبقة جديدة: ":" عناصر في طبقة جديدة: ")+tr.n)}
function layerMenu(x,y,c){cm.innerHTML=`<div style="padding:8px;display:flex;flex-direction:column;gap:6px;width:190px">${[["front","⤒ إلى الأمام"],["fwd","↑ خطوة للأمام"],["bwd","↓ خطوة للخلف"],["back","⤓ إلى الخلف"]].map(([k,l])=>`<button data-l="${k}">${l}</button>`).join("")}
 <div style="height:1px;background:var(--ln);margin:2px 0"></div>
 <button data-mv="-1">⬆ انقل للطبقة اللي فوق</button><button data-mv="1">⬇ انقل للطبقة اللي تحت</button><button data-mv="new">✚ طبقة جديدة للعناصر</button></div>`;cm.style.display="flex";cm.querySelectorAll("[data-l]").forEach(b=>b.onclick=()=>{hideCM();moveLayer(c,b.dataset.l)});
 cm.querySelectorAll("[data-mv]").forEach(b=>b.onclick=()=>{hideCM();const v=b.dataset.mv;v==="new"?selToNewLayer():selToAdjLayer(+v)})}
{const _s=showCM;showCM=function(x,y,c){_s(x,y,c);if(["text","shape","media","bg"].includes(c.type)){const b=document.createElement("button");b.innerHTML="<span>ترتيب الطبقات</span>";b.onclick=()=>layerMenu(x,y,c);cm.insertBefore(b,cm.firstChild)}}}
{(window.INSP_AFTER=window.INSP_AFTER||[]).push(function(){const c=sel();if(!c||!["text","shape","media","bg"].includes(c.type))return;const el=$("#insp");
 el.insertAdjacentHTML("beforeend",`<div class="tcard" style="margin-top:10px"><h3>الطبقات والتحريك</h3><div class="tb"><button data-l="front" title="إلى الأمام">⤒</button><button data-l="fwd" title="خطوة للأمام">↑</button><button data-l="bwd" title="خطوة للخلف">↓</button><button data-l="back" title="إلى الخلف">⤓</button></div><p style="color:var(--mu);font-size:11px;margin:6px 0 0;line-height:1.6">اسحب العنصر على المعاينة للتحريك، النقطة الوردية للتكبير، الصفراء للتدوير.</p></div>`);
 el.querySelectorAll("[data-l]").forEach(b=>b.onclick=()=>moveLayer(c,b.dataset.l))})}
// text card toolbar
{(window.INSP_AFTER=window.INSP_AFTER||[]).push(function(){const c=sel();if(!c||c.type!=="text")return;const P=c.p,el=$("#insp");
 const h3=[...el.children].find(x=>x.tagName==="H3");if(!h3||el.querySelector("#ttb"))return;
 const bar=document.createElement("div");bar.id="ttb";bar.className="tb";const on=(v)=>v?" on":"";
 bar.innerHTML=`<button class="icb" data-a="b" title="عريض">${TICON("bold",P.bold!==false)}</button><button class="icb" data-a="i" title="مائل">${TICON("italic",!!P.it)}</button><button class="icb" data-a="m" title="تصغير الخط">${TICON("down",false)}</button><button class="icb" data-a="p" title="تكبير الخط">${TICON("up",false)}</button><button class="icb" data-a="l" title="محاذاة يسار">${TICON("l",P.al==="l")}</button><button class="icb" data-a="c" title="توسيط">${TICON("c",!P.al||P.al==="c")}</button><button class="icb" data-a="r" title="محاذاة يمين">${TICON("r",P.al==="r")}</button>`;
 h3.after(bar);
 bar.querySelectorAll("button").forEach(b=>b.onclick=()=>{const k=b.dataset.a;snap();if(k==="b")P.bold=P.bold===false?true:false;else if(k==="i")P.it=!P.it;else if(k==="m")P.size=Math.max(10,Math.round((P.size||90)*.9));else if(k==="p")P.size=Math.min(600,Math.round((P.size||90)*1.1));else P.al=k==="c"?undefined:k;req();insp()});
 // group the card pieces visually
 const kids=[...el.children],i0=kids.indexOf(h3),wrap=document.createElement("div");wrap.className="tcard";const stop=kids.findIndex((x,j)=>j>i0&&x.tagName==="H3"&&x!==h3);
 [...kids.slice(0,i0),...kids.slice(i0,stop<0?kids.length:stop)].forEach(x=>wrap.appendChild(x));if(c.type==="text")wrap.classList.add("txcard");el.prepend(wrap)})}

// ===== credits / licenses =====
const CREDITS=[["Supertonic-3 (توليد الصوت المحلي) — الأوزان","https://huggingface.co/Supertone/supertonic-3","BigScience OpenRAIL-M (استخدام تجاري مجاني) — خاضع لقيود الاستخدام في Attachment A: ممنوع: مخالفة القانون، إيذاء القُصّر، معلومات كاذبة للإضرار، تشهير أو مضايقة، تقليد صوت شخص من غير موافقته، نصائح طبية، قرارات قانونية آلية، التمييز، ونشر محتوى من غير التنبيه إنه متولّد بالذكاء الاصطناعي (القائمة الكاملة في TERMS.md ونص الترخيص). نص الترخيص كامل في ملف LICENSE-model.txt جوه فولدر tts-service مع البرنامج","موديل Supertone، بيشتغل محليًا على المعالج. الكود (supertonic) MIT"],
["Supertonic (كود الاستدلال) + ONNX Runtime + NumPy","https://github.com/supertone-inc/supertonic","MIT / MIT / BSD","بيشتغل في سايدكار بايثون جنب البرنامج على 127.0.0.1:3901، بلا نت بعد تحميل الموديل أول مرة"],
["Nominatim (بحث الأسماء) + بلاطات OpenStreetMap","https://operations.osmfoundation.org/policies/nominatim/","ODbL / © مساهمو OpenStreetMap","بحث أماكن بحد طلب/ثانية، وبلاطات الخريطة بتتحمل من الإنترنت وقت الاستخدام"],["lottie-web","https://github.com/airbnb/lottie-web","MIT","استيراد أنيميشن Lottie (بيتحمل من الإنترنت أول استخدام)"],["Cairo + Tajawal (خطوط الواجهة)","https://fonts.google.com/specimen/Cairo","OFL-1.1","بتتحمل من Google Fonts لما يكون في نت"],["Gemini TTS (مفتاحك أنت)","https://ai.google.dev/gemini-api/docs/speech-generation","واجهة جوجل بمفتاحك الشخصي","التعليق الصوتي جوه المحرر؛ المفتاح محفوظ على جهازك بس"],["simple-icons","https://github.com/simple-icons/simple-icons","CC0-1.0 (الأيقونات). الشعارات علامات تجارية لأصحابها","أيقونات السوشيال (بتتحمل من الإنترنت)"],["flag-icons","https://github.com/lipis/flag-icons","MIT","أعلام الدول (بتتحمل من الإنترنت لما تختارها)"],["mp4-muxer","https://github.com/Vanilagy/mp4-muxer","MIT","كتابة ملف MP4 في التصدير السريع"],["gl-transitions","https://github.com/gl-transitions/gl-transitions","MIT (واحد BSD-3 وواحد BSD-2)","انتقالات GLSL، كل واحد باسم كاتبه"],["anime.js","https://github.com/juliangarnier/anime","MIT","محرك أنيميشن بالكود (timeline/easing) — بيتدرج بالوقت بتاعنا عشان التصدير يبقى فريم فريم"],["@tweenjs/tween.js","https://github.com/tweenjs/tween.js","MIT","تينر خفيف للحركات البسيطة"],["KUTE.js","https://github.com/thednp/kute.js","MIT","تينر إضافي (خصائص/منحنيات)"],["lottie-web","https://github.com/airbnb/lottie-web","MIT","تشغيل ملفات Lottie (JSON) بالوقت"],["Tabler Icons (أيقونات السبورة)","https://tabler.io/icons","MIT","أصول وضع السبورة: الأيقونات المرسومة تلقائيًا من النص"],["MediaPipe (إزالة الخلفية)","https://ai.google.dev/edge/mediapipe","Apache-2.0","موديل سيلفي سجمنتيشن لفصل الشخص عن الخلفية (بيتحمل عند أول استخدام)"],["OpenCV.js (تثبيت الحركة)","https://opencv.org/","Apache-2.0","تحليل حركة الكاميرا وتثبيت الصورة (بيتحمل عند أول استخدام)"],["Motion Canvas (نموذج المشاهد)","https://github.com/motion-canvas/motion-canvas","MIT","إلهام نموذج المشاهد الوصفية في وضع موشن جرافيكس — التشغيل بمحرك التطبيق"],["webm-muxer","https://github.com/Vanilagy/webm-muxer","MIT","كتابة ملف WebM (VP9 + Opus) في التصدير"],["lamejs","https://github.com/zhuker/lamejs","LGPL-3.0","ترميز MP3 (تحويل LAME لجافاسكريبت) — السورس متاح في الريبو العام"],["GSAP","https://gsap.com/community/standard-license/","ترخيص Standard no-charge من Webflow (مش open-source) — مضمَّن كوحدة معزولة وممكن يتشال بـ GSAP_ON=false","محرك أنيميشن احترافي. ملاحظة: بند Prohibited Uses بيمنع استخدامه في أدوات بتبني أنيميشن بواجهة مرئية منافسة لـWebflow — محتاج قرار المستخدم قبل أي نشر عام"],["Natural Earth (حدود الدول)","https://www.naturalearthdata.com","Public domain","حدود الدول في أداة خريطة التحليل (مدمجة، مبسّطة)"],["ffmpeg.wasm (استيراد الصيغ غير المدعومة)","https://github.com/ffmpegwasm/ffmpeg.wasm","الغلاف MIT. ملف core (@ffmpeg/core 0.12.10) ترخيصه GPL-2.0-or-later","تحويل HEVC/MKV/AVI/MOV وغيرها لـ MP4 جوه المتصفح. بيتحمل من نفس الدومين أول استخدام بس"]];
function showCredits(){let o=document.getElementById("credOv");if(!o){o=document.createElement("div");o.id="credOv";o.style.cssText="position:fixed;inset:0;z-index:300;background:#000b;display:flex;align-items:center;justify-content:center;padding:14px";document.body.appendChild(o);o.onclick=e=>{if(e.target===o)o.remove()}}
 const gl=GLT.filter(t=>t[0]!=="cannabisleaf").map(t=>`<div style="font-size:11px;padding:2px 0;border-bottom:1px solid #ffffff12">${t[0]} — ${String(t[4]).split("\n")[0]} — ${t[5]}</div>`).join("");
 o.innerHTML=`<div class="tcard" style="max-width:560px;width:100%;max-height:86vh;overflow:auto;direction:rtl"><h3>المصادر والتراخيص (مفتوحة المصدر فقط)</h3>${CREDITS.map(c=>`<p style="margin:6px 0"><b>${c[0]}</b> — ${c[2]}<br><span style="color:var(--mu);font-size:11px">${c[3]} · ${c[1]}</span></p>`).join("")}<h3 style="margin-top:10px">انتقالات GL (${GLT.length-1})</h3><div dir="ltr">${gl}</div><button id="credX" style="margin-top:10px;width:100%">إغلاق</button></div>`;$("#credX").onclick=()=>o.remove()}
$("#bCred").onclick=showCredits;

// ===== stacked duplicate (same time, same place, one layer above) =====
function dupStack(c){c=c||sel();if(!c||c.type==="audio"&&false)return;snap();const n={...c,p:JSON.parse(JSON.stringify(c.p)),id:S.uid++};if(c.kf)n.kf=JSON.parse(JSON.stringify(c.kf));
 if(c.type==="audio"){const i=S.tracks.findIndex(t=>t.id===c.track),tr={id:S.tid++,k:"audio",n:KN.audio+" "+(S.tracks.length+1)};S.tracks.splice(i+1,0,tr);n.track=tr.id}
 else{const i=Math.max(0,S.tracks.findIndex(t=>t.id===c.track)),tr={id:S.tid++,k:c.type==="media"?"media":c.type,n:KN[c.type]+" "+(S.tracks.length+1)};S.tracks.splice(i,0,tr);n.track=tr.id}
 S.clips.push(n);S.sel=n.id;buildTL();insp();req();toast("نسخة فوق الأصل في نفس المكان")}
addEventListener("keydown",e=>{if(/INPUT|SELECT|TEXTAREA/.test(e.target.tagName))return;if((e.ctrlKey||e.metaKey)&&!e.shiftKey&&e.key.toLowerCase()==="d"){e.preventDefault();e.stopImmediatePropagation();}});
{const _s=showCM;showCM=function(x,y,c){_s(x,y,c);const b=document.createElement("button");b.innerHTML="<span>نسخة فوقه (Ctrl+D)</span>";b.onclick=()=>{hideCM();dupStack(c)};cm.insertBefore(b,cm.firstChild)}}
{(window.INSP_AFTER=window.INSP_AFTER||[]).push(function(){const c=sel();if(!c)return;const el=$("#insp");if(el.querySelector("#dupS"))return;el.insertAdjacentHTML("beforeend",`<button id="dupS" style="width:100%;margin-top:8px;border-radius:14px">⧉ نسخة فوق الأصل (Ctrl+D)</button>`);$("#dupS").onclick=()=>dupStack(c)})}

// ===== أبعاد العنصر بالبكسل + كتابة العرض/الطول + ملاءمة الكادر =====
{(window.INSP_AFTER=window.INSP_AFTER||[]).push(function(){try{
 const el=$("#insp"),c=sel();if(!el||!c||!boxy(c))return;
 if(el.querySelector("#dimBox"))return;
 const b=gbox(c);if(!b)return;
 el.insertAdjacentHTML("beforeend",`<div id="dimBox" style="margin-top:10px;border-top:1px solid var(--ln);padding-top:8px">
  <div style="font-size:11px;color:var(--mu);margin-bottom:5px">المقاس الحقيقي (بكسل) — عدّل العرض أو الطول لوحده</div>
  <div style="display:flex;gap:6px">
   <label style="flex:1;font-size:11px;color:var(--mu)">العرض<input id="dimW" type="number" min="4" step="1" value="${Math.round(b.w)}" style="width:100%"></label>
   <label style="flex:1;font-size:11px;color:var(--mu)">الطول<input id="dimH" type="number" min="4" step="1" value="${Math.round(b.h)}" style="width:100%"></label>
  </div>
  <button id="dimFit" class="ds-btn gh" style="width:100%;margin-top:7px">ملاءمة الكادر (${S.w}×${S.h})</button>
 </div>`);
 const applyDim=(axis,px)=>{const bb=gbox(c);if(!bb||!px)return;const cur=axis==="w"?bb.w:bb.h;
  if(cur<1)return;snap();const key=axis==="w"?"sw":"sh";
  setProp(c,key,clamp((curP(c)[key]||1)*(px/cur),.02,20));buildTL();req();insp()};
 el.querySelector("#dimW").onchange=e=>applyDim("w",+e.target.value);
 el.querySelector("#dimH").onchange=e=>applyDim("h",+e.target.value);
 el.querySelector("#dimFit").onclick=()=>{const bb=gbox(c);if(!bb||bb.w<1||bb.h<1)return;snap();
  setProp(c,"x",.5);setProp(c,"y",.5);
  setProp(c,"sw",clamp((curP(c).sw||1)*(S.w/bb.w),.02,20));
  setProp(c,"sh",clamp((curP(c).sh||1)*(S.h/bb.h),.02,20));
  buildTL();req();insp();toast("العنصر بقى بمقاس الكادر "+S.w+"×"+S.h)};
}catch(e){}})}

// ===== fade handles with curve (in/out) =====
function fadeG(c,lt){const P=c.p;let g=1;const fi=P.fi||0,fo=P.fo||0;if(fi>0&&lt<fi)g*=Math.pow(Math.max(0,lt/fi),Math.pow(2,2*(P.fic||0)));const rem=c.dur-lt;if(fo>0&&rem<fo)g*=Math.pow(Math.max(0,rem/fo),Math.pow(2,2*(P.foc||0)));return g}
function fadeDecor(){document.querySelectorAll("#lanes .clip").forEach(el=>{const c=clipById(el.dataset.id);if(!c||!["media","audio","text","shape","bg"].includes(c.type))return;if(el.querySelector(".fd"))return;
 const P=c.p;const d=document.createElement("div");d.className="fd";d.style.cssText="position:absolute;inset:0;pointer-events:none;overflow:visible";el.appendChild(d);
 /* ارتفاع الكليب معروف من ارتفاع مساره — نفس اللي fillLane بيحطه بالظبط. قراءة
    el.offsetHeight لكل كليب كانت layout إجباري ×عدد الكليبات في كل بناء (٨٦ مللي عند
    ٣٠٠ كليب)، ورسم المنحنيات بقى كتابة DOM واحدة بدل أربع لكل كليب. */
 const render=()=>{const W=Math.max(14,c.dur*S.zoom);const H=Math.max(14,tlH(S.tracks.find(t=>t.id===c.track))-6)||36;
  const curve=(len,cc,rev)=>{const n=24,pts=[];for(let i=0;i<=n;i++){const x=len*i/n,g=Math.pow(i/n,Math.pow(2,2*cc));pts.push([rev?W-x:x,H*(1-g)])}return pts};
  const poly=(pts,end)=>{const s=pts.map(p=>p[0].toFixed(1)+","+p[1].toFixed(1)).join(" ");return `<polygon points="${s} ${end}" fill="#0007"/><polyline points="${s}" fill="none" stroke="#fff" stroke-width="1.6"/>`};
  const fi=Math.min(W*.9,(P.fi||0)*S.zoom),fo=Math.min(W*.9,(P.fo||0)*S.zoom);let svg="";
  if(fi>1)svg+=poly(curve(fi,P.fic||0,false),`${fi},0 0,0`);if(fo>1)svg+=poly(curve(fo,P.foc||0,true),`${W-fo},0 ${W},0`);
  d.innerHTML=`<svg width="${W}" height="${H}" style="position:absolute;left:0;top:0;pointer-events:none;overflow:visible">${svg}</svg><i class="fh" data-s="in" style="left:${fi-8}px"></i><i class="fh" data-s="out" style="left:${W-fo-8}px"></i>`};
 render();
 el.__fdRender=render;
 if(!document.body.dataset.fdBound){document.body.dataset.fdBound="1";
  document.addEventListener("pointerdown",e=>{
   const hh=e.target&&e.target.closest?e.target.closest(".fh"):null;if(!hh)return;
   const el2=hh.closest(".clip");if(!el2)return;
   const c2=clipById(el2.dataset.id);if(!c2)return;
   e.stopPropagation();e.preventDefault();
   const P2=c2.p,inn=hh.dataset.s==="in",r=el2.getBoundingClientRect(),y0=e.clientY,c0=inn?(P2.fic||0):(P2.foc||0);
   const rd=el2.__fdRender||function(){};
   const mv=ev=>{const x=ev.clientX-r.left,len=inn?x/S.zoom:(r.width-x)/S.zoom,L=clamp(len,0,c2.dur*.9),cc=clamp(c0+(ev.clientY-y0)/60,-1,1);if(inn){P2.fi=L;P2.fic=cc}else{P2.fo=L;P2.foc=cc}rd();req()};
   const up=()=>{window.removeEventListener("pointermove",mv,true);window.removeEventListener("pointerup",up,true);S.dirty=true;try{insp()}catch(_){};try{startAudio()}catch(_){}};
   window.addEventListener("pointermove",mv,true);window.addEventListener("pointerup",up,true);
  },true)}
})}
{const _b=buildTL;buildTL=function(){_b();fadeDecor()}}
fadeDecor();

// ===== auto-cut: silence removal for audio clips (in-house, no library) =====
function silenceMap(c,thrDb,minSil){const b=bufferOf(c)||(c&&c._abuf0)||null;if(!b)return null;const d=b.getChannelData(0),sr=b.sampleRate,win=Math.round(sr*.02),n=Math.floor(d.length/win),thr=Math.pow(10,thrDb/20),loud=new Uint8Array(n);
 for(let i=0;i<n;i++){let s=0;for(let j=0;j<win;j+=4){const v=d[i*win+j];s+=v*v}loud[i]=Math.sqrt(s/(win/4))>thr?1:0}
 const segs=[];let i=0;while(i<n){if(loud[i]){let j=i;let gap=0,last=i;while(j<n){if(loud[j]){last=j;gap=0}else{gap++;if(gap*.02>=minSil)break}j++}segs.push([i*.02,(last+1)*.02]);i=last+1+gap}else i++}
 return segs}
function autoSilenceOne(c,thrDb,minSil,pad){const sp=c.p.speed||1;if(sp!==1)return null;const segs=silenceMap(c,thrDb,minSil);if(!segs)return null;
 const inOff=c.p.in||0,keep=segs.map(([s,e])=>[Math.max(0,s-pad),Math.min(c.dur+inOff,e+pad)]).filter(([s,e])=>e>inOff&&s<inOff+c.dur).map(([s,e])=>[Math.max(s,inOff),Math.min(e,inOff+c.dur)]);
 if(!keep.length)return null;const saved=c.dur-keep.reduce((x,[s,e])=>x+e-s,0);if(saved<.05)return null;
 let cur=c.start;const out=keep.map(([s,e])=>{const n={...c,p:{...c.p,in:s},id:S.uid++,start:cur,dur:e-s};cur+=e-s;return n});
 S.clips=S.clips.filter(x=>x!==c).concat(out);return {cuts:keep.length,saved,first:out[0],kept:cur-out[0].start}}
/* ==== صوت المصدر من غير ما الملف كله يدخل الذاكرة ====
   قبل كده ensureClipAudio وensureMediaAudio كانوا بيعملوا fetch(src).arrayBuffer()
   أو file.arrayBuffer() — يعني الملف كله (١.٢ جيجا في الفيديو الطويل) يدخل الذاكرة،
   وبعدها decodeAudioData على الفيديو كله عشان يطلع منه الصوت.
   قياس على ملف ١.٢ جيجا 1080p: الـmain thread اتقفل ١٠١ ثانية والرندرر مات
   (Target closed) والتصدير ما طلعش ملف خالص.
   دلوقتي مسار الصوت بيتفك لوحده بـmediabunny: بيقرا الملف بالرينج من الـBlob،
   مش بيحمّله كله، والفك على مسار الصوت بس. الملفات لحد ٦٤ ميجا بتفضل على المسار
   القديم بالحرف عشان ناتج التصدير ما يتغيّرش. */
const AUDSMALL=64*1024*1024,AUDCAP=30000;
async function audioBlobOf(c){
 if(!c)return null;
 try{if(c.file&&typeof c.file.arrayBuffer==="function")return c.file}catch(e){}
 const u=(c.el&&(c.el.currentSrc||c.el.src))||c.src||null;
 if(!u)return null;
 /* blob: URL بيرجّع Blob بيشاور على نفس البيانات (مش نسخة) — القياس: ١.٢ جيجا في ٣٦ مللي */
 try{const r=await fetch(u);return await r.blob()}catch(e){return null}
}
async function mbAudioBuffer(blob,capMs){
 try{
  if(!window.MB&&window.MBload){try{await window.MBload()}catch(e){}}
  const MB=window.MB;
  if(!MB||!MB.Input||!MB.BlobSource||!MB.AudioBufferSink)return null;
  const job=(async()=>{
   const input=new MB.Input({source:new MB.BlobSource(blob),formats:MB.ALL_FORMATS});
   const track=await input.getPrimaryAudioTrack();
   if(!track)return null;
   const sink=new MB.AudioBufferSink(track);
   const parts=[];let sr=0,ch=0,end=0;
   for await(const w of sink.buffers()){
    const b=w&&w.buffer;if(!b||!b.length)continue;
    if(!sr)sr=b.sampleRate;
    if(!ch)ch=Math.max(1,Math.min(2,b.numberOfChannels||1));
    const at=Math.max(0,Math.round((+w.timestamp||0)*sr));
    parts.push([at,b]);
    if(at+b.length>end)end=at+b.length;
   }
   if(!parts.length||!sr||!end)return null;
   const out=ac().createBuffer(ch,end,sr);
   for(const pr of parts){const at=pr[0],b=pr[1],n=Math.min(b.length,end-at);
    for(let cc=0;cc<ch;cc++){const src=b.getChannelData(Math.min(cc,b.numberOfChannels-1));out.getChannelData(cc).set(n===src.length?src:src.subarray(0,n),at)}}
   try{if(typeof input.dispose==="function")input.dispose()}catch(e){}
   return out;
  })();
  return await Promise.race([job,new Promise(r=>setTimeout(()=>r(null),capMs||AUDCAP))]);
 }catch(e){return null}
}
async function decodeSrcAudio(c){
 const blob=await audioBlobOf(c);
 if(!blob||!blob.size)return null;
 if(blob.size<=AUDSMALL){const raw=await blob.arrayBuffer();return await ac().decodeAudioData(raw)}
 const b=await mbAudioBuffer(blob);
 if(!b){try{(window.__AUDNOTE=window.__AUDNOTE||[]).push({clip:c&&c.id,mb:+(blob.size/1048576).toFixed(1)})}catch(e){}}
 return b;
}
async function ensureMediaAudio(c){if(!c||c.type!=="media")return null;if(c._abuf0)return c._abuf0;if(c._abuf0===null)return null;
 try{const b=await decodeSrcAudio(c);c._abuf0=b||null;return b}catch(e){c._abuf0=null;return null}}
async function autoSilence(c,thrDb,minSil,padMs,all){const pad=Math.max(0,(padMs==null?80:+padMs)/1000);
 if(!all&&c&&c.type==="media"&&!c._abuf0)await ensureMediaAudio(c);
 if((c.p&&c.p.speed||1)!==1&&!all)return toast("قص الصمت للصوت بسرعة 1x بس حاليا");
 if(!all&&!silenceMap(c,thrDb,minSil))return toast("الصوت لسه بيتحمل");
 snap();
 let targets=all?((S.clips||[]).filter(x=>x.type==="audio"||(x.type==="media"&&(x.abuf||x._abuf0||x.src)))):[c];
 if(all){for(const t of targets.slice()){if(t.type==="media"&&!t._abuf0)await ensureMediaAudio(t)}}
 targets=targets.filter(t=>t.type==="audio"||(t._abuf0||t.abuf));
 let cuts=0,saved=0,first=null,used=0;
 for(const t of targets.slice()){const r=autoSilenceOne(t,thrDb,minSil,pad);if(r){cuts+=r.cuts;saved+=r.saved;used++;first=first||r.first}}
 if(!used)return toast("مفيش صمت أطول من "+minSil+" ثانية");
 if(first)S.sel=first.id;
 buildTL();insp();req();
 toast("اتقص "+(all?(used+" كليب، "):"")+cuts+" مقطع، اتشال "+saved.toFixed(1)+" ثانية صمت")}

// ===== font folders manager (read in place, per-folder on/off, separate from bundled) =====
const FON=()=>{try{return JSON.parse(localStorage.montage_fon||"{}")}catch(e){return{}}};
async function ffScan(h,faces,depth=0){for await(const [name,e] of h.entries()){if(e.kind==="file"&&/\.(ttf|otf|woff2?)$/i.test(name)){try{const f=await e.getFile(),fam=name.replace(/\.\w+$/,"");const ff=new FontFace(fam,await f.arrayBuffer());await ff.load();faces.push({fam,ff})}catch(_){}}else if(e.kind==="directory"&&depth<3)await ffScan(e,faces,depth+1)}}
async function ffOn(f){if(!f.faces.length||!f.loaded){f.faces=[];await ffScan(f.handle,f.faces);f.loaded=true}f.faces.forEach(x=>{try{document.fonts.add(x.ff)}catch(_){}if(!S.fonts.includes(x.fam))S.fonts.push(x.fam)});f.on=true;const o=FON();o[f.key]=true;localStorage.montage_fon=JSON.stringify(o)}
function ffOff(f){f.faces.forEach(x=>{try{document.fonts.delete(x.ff)}catch(_){}if(!BUNDLED.includes(x.fam)&&!FFS.some(g=>g!==f&&g.on&&g.faces.some(y=>y.fam===x.fam)))S.fonts=S.fonts.filter(n=>n!==x.fam)});f.on=false;const o=FON();o[f.key]=false;localStorage.montage_fon=JSON.stringify(o)}
async function ffAdd(h){const key="fonts:"+h.name;let f=FFS.find(x=>x.key===key);if(!f){f={key,name:h.name,handle:h,faces:[],on:false,perm:true};FFS.push(f)}f.handle=h;await fdPut(key,h);await ffOn(f);toast("اتحمل "+f.faces.length+" خط من "+h.name+" (بيتقرأ من مكانه، مفيش نسخ)");insp();fontMgr()}
async function ffRestore(){try{if(!window.indexedDB||!window.showDirectoryPicker)return;const all=await fdAll(),on=FON();for(const [k,h] of all){if(!k.startsWith("fonts:"))continue;const f={key:k,name:h.name,handle:h,faces:[],on:false,perm:false};FFS.push(f);if((await h.queryPermission({mode:"read"}))==="granted"){f.perm=true;if(on[k]!==false)await ffOn(f)}}
  if(FFS.some(f=>!f.perm))toast("فيه فولدرات خطوط محتاجة تصريح: افتح 'مجلدات الخطوط'")}catch(e){}}
async function ffDel(f){const d=await FDB();await new Promise(r=>{const t=d.transaction("fd","readwrite");t.objectStore("fd").delete(f.key);t.oncomplete=r});if(f.on)ffOff(f);FFS.splice(FFS.indexOf(f),1)}
function fontMgr(){let o=document.getElementById("fmOv");if(!o){o=document.createElement("div");o.id="fmOv";o.style.cssText="position:fixed;inset:0;z-index:300;background:#000b;display:flex;align-items:center;justify-content:center;padding:14px";document.body.appendChild(o);o.onclick=e=>{if(e.target===o)o.remove()}}
 const can=!!window.showDirectoryPicker,native=!!window.AndroidApp||!!window.montageNative;
 o.innerHTML=`<div class="tcard" style="max-width:520px;width:100%;max-height:86vh;overflow:auto;direction:rtl"><h3>مجلدات الخطوط</h3>
 <p style="color:var(--mu);font-size:11px;line-height:1.7;margin:0 0 8px">الخطوط بتتقرأ من مكانها على جهازك ومش بتتنسخ جوه التطبيق، ومفصولة عن الخطوط المدمجة (${BUNDLED.length}). فعّل أو أوقف أي فولدر.</p>
 ${FFS.length?FFS.map((f,i)=>`<div class="fmrow" style="display:flex;align-items:center;gap:8px;padding:8px;border-radius:14px;background:#0e1124;margin-bottom:6px;box-shadow:inset 0 2px 6px #000a"><div style="flex:1"><b>📁 ${f.name}</b><div style="font-size:11px;color:var(--mu)">${f.perm?(f.on?f.faces.length+" خط شغّال":"موقوف"):"محتاج تصريح"}</div></div>${f.perm?`<button data-i="${i}" data-a="t" class="${f.on?"pri":""}" style="border-radius:14px;min-width:64px">${f.on?"شغّال":"موقوف"}</button>`:`<button data-i="${i}" data-a="g" style="border-radius:14px">تصريح</button>`}<button data-i="${i}" data-a="d" title="إزالة" style="border-radius:14px">✕</button></div>`).join(""):`<div style="color:var(--mu);font-size:12px;padding:8px">لسه مفيش فولدرات.</div>`}
 <button class="pri" id="fmAdd" style="width:100%;margin-top:6px;border-radius:14px">+ إضافة فولدر خطوط</button>
 <p style="color:var(--mu);font-size:11px;line-height:1.7;margin:8px 0 0">${can?"المتصفح ده بيدعم يفتح الفولدر ويفتكره (Chrome/Edge على الكمبيوتر). ممكن يطلب منك التصريح تاني بعد إعادة التشغيل.":native?"نسخة التطبيق: بتتعامل مع الفولدر عن طريق التطبيق نفسه.":"المتصفح ده (غالبا أندرويد) مش بيسمح يفتك الفولدر: الخطوط بتتحمل للجلسة دي بس. على الأندرويد استخدم تطبيق الـAPK."}</p>
 <button id="fmX" style="margin-top:8px;width:100%;border-radius:14px">إغلاق</button></div>`;
 $("#fmX").onclick=()=>o.remove();$("#fmAdd").onclick=()=>pickFontFolder();
 o.querySelectorAll("[data-a]").forEach(b=>b.onclick=async()=>{const f=FFS[+b.dataset.i],ac=b.dataset.a;if(ac==="t"){f.on?ffOff(f):await ffOn(f)}else if(ac==="g"){try{if((await f.handle.requestPermission({mode:"read"}))==="granted"){f.perm=true;await ffOn(f)}}catch(_){}}else await ffDel(f);insp();fontMgr()})}

$("#bFonts").onclick=fontMgr;
try{$("#bPal").onclick=function(){window.openPalettes&&window.openPalettes()}}catch(e){}

// ===== FAST export (WebCodecs + mp4-muxer MIT), frame by frame, faster than real time =====
const FASTOK=!!(window.VideoEncoder&&window.VideoFrame&&window.AudioEncoder&&window.AudioData&&typeof Mp4Muxer!=="undefined");
function safeFileName(nm,ext){let v=String(nm||"").replace(/[\\/:*?"<>|\u0000-\u001f]/g,"-").replace(/\s+/g," ").trim().replace(/^\.+|\.+$/g,"");
 if(!v)v="goby-mon";if(v.length>90)v=v.slice(0,90);return v+"."+ext}
function autoName(ext){const d=new Date(),p2=v=>String(v).padStart(2,"0");
 let base="goby-mon";try{if(window.S&&S.name)base=String(S.name).replace(/\.[a-z0-9]+$/i,"")}catch(e){}
 return safeFileName(base+"-"+d.getFullYear()+p2(d.getMonth()+1)+p2(d.getDate())+"-"+p2(d.getHours())+p2(d.getMinutes()),ext)}
function expLog(kind,msg){try{const a=JSON.parse(localStorage.getItem("goby.errlog")||"[]");
 a.unshift({t:new Date().toISOString(),kind:String(kind||"export"),msg:String(msg).slice(0,600)});
 localStorage.setItem("goby.errlog",JSON.stringify(a.slice(0,20)))}catch(e){}}
/* ===== سبب التوقف بالبلدي =====
   قبل كده أي توقف في التصدير كان بيسيب قسم «سبب الفشل» فاضي، والسجل بيقول
   «بداية تصدير» وبس. المستخدم ما كانش يعرف ليه وقف. دلوقتي كل توقف بيعدي على
   expStop: سطر بلدي مفهوم في القسم، والتفاصيل التقنية تحته وفي السجل. */
function expWhy(raw){
 const t=String(raw==null?"":raw);
 const has=(re)=>re.test(t);
 if(has(/ENOSPC|no space|quota|disk full|مساحة|القرص ممتلئ|NotEnoughSpace/i))
  return "المساحة على الجهاز خلصت — فضّي شوية مساحة وجرّب تاني";
 if(has(/out of memory|OOM|allocation failed|Array buffer allocation|RangeError|heap|الذاكرة/i))
  return "الذاكرة خلصت والتصدير وقف — جرّب تقصّر المدة أو تقلّل الدقة (720p بدل 1080p)";
 if(has(/الكتابة على القرص|write failed|write-chunk|EBADF|EIO|EACCES|EPERM|EINVAL|path not allowed/i))
  return "التطبيق مقدرش يكتب ملف التصدير على القرص — جرّب تحفظ في مكان تاني (مثلاً سطح المكتب)، أو فضّي مساحة، أو شغّل البرنامج كمسؤول";
 if(has(/cancel|abort|اتلغى|ماتحفظش|لم يتم الحفظ/i))
  return "الحفظ اتلغى فمفيش ملف اتحفظ — لو قفلت مربع الحفظ، اضغط «ابدأ التصدير» تاني واختار مكان";
 /* ترميز مش مدعوم / فحص الترميز علّق: كان بيدخل على فرع «فحص» ويطلع برسالة غلط
    («التصدير اتوقف من الفحص الأولي») — يعني المستخدم يشوف سبب مش بتاعه. */
 if(has(/ترميز|مشفّر|VP9|H\.264|AV1|codec|encoder|WebCodecs|not supported|unsupported|hardware|مدعوم/i))
  return "الترميز اللي اخترته مش مدعوم على الجهاز ده — جرّب MP4 (H.264)، أو «المسار البرمجي»، أو دقة أقل";
 if(has(/not supported|unsupported|no encoder|encoder|codec|WebCodecs|hardware/i))
  return "جهازك مش قادر يشفّر الفيديو بالشكل المطلوب — جرّب «المسار البرمجي» أو دقة أقل";
 if(has(/decode|source|media|ميديا|مصدر|ERR_SRC|NotSupportedError.*video/i))
  return "فيه مقطع ميديا مصدره ناقص أو تالف — استبدله أو احذفه وجرّب تاني";
 if(has(/preflight|الفحص الأولي|فحص قبل التصدير/i))
  return "التصدير اتوقف من الفحص الأولي — صلّح اللي النافذة قال عليه وجرّب تاني";
 return "التصدير وقف قبل ما يخلص — التفاصيل تحت";
}
/* expStop(سبب خام أو نص بلدي جاهز, تفاصيل تقنية) — بيرجّع السطر اللي المستخدم شافه */
function expStop(raw,detail){
 const ar=expWhy(raw);
 const det=["الوقت: "+new Date().toLocaleString("ar-EG"),"السبب: "+(raw==null?"":String(raw)),
  detail?("تفاصيل: "+String(detail)):"",
  "المرحلة: "+(()=>{try{return window.__EXPSTAGE||(window.__stage||"—")}catch(_){return "—"}})(),
  "الدقة: "+(S.w+"×"+S.h),"السرعة: "+(FPS()+" fps"),"المدة: "+((S.dur||0).toFixed(2))+"ث",
  "المقاطع: "+((S.clips||[]).length),"رام: "+((navigator.deviceMemory||"?")+"جيجا")].filter(Boolean).join("\n");
 try{expLog("export",ar+" | "+String(raw==null?"":raw))}catch(_){}
 try{if(window.EXPLOGPUSH)EXPLOGPUSH("توقف التصدير: "+ar+" | "+String(raw==null?"":raw)+(detail?(" | "+String(detail)):""),"err")}catch(_){}
 try{
  if(typeof EXPUI!=="undefined"&&EXPUI&&EXPUI.err){
   if(EXPUI.errTxt)EXPUI.errTxt.textContent=ar+"\n\n"+det;
   EXPUI.err.dataset.det=det;EXPUI.err.classList.remove("hide");EXPUI.err.style.display="block";
   if(EXPUI.st)EXPUI.st.textContent="التصدير وقف ✖ — "+ar;
   try{expBarSet(null)}catch(_){}
   if(EXPUI.el)EXPUI.el.classList.remove("hide");
  }else{try{expLog("export","(مفيش نافذة) "+ar)}catch(_){}}
 }catch(_){}
 try{console.warn("[EXPORT-STOP]",ar,raw)}catch(_){}
 return ar;
}
function expFail(e){
 /* أي فشل في التصدير: الملف المؤقت بيتمسح — مفيش ملف نص-نص يفضل على القرص */
 try{if(typeof EXPSESS!=="undefined"&&EXPSESS&&EXPSESS.dsk&&typeof EXPSESS.dsk.abort==="function")EXPSESS.dsk.abort()}catch(_){}
 const msg=String((e&&e.message)||e||"خطأ غير معروف");
 /* السبب اللي المستخدم بيقراه بلدي؛ الرسالة الخام بتتحفظ في التفاصيل والسجل */
 const arWhy=expWhy(msg);
 const __stg=(()=>{try{return window.__EXPSTAGE||window.__stage||"—"}catch(_){return "—"}})();
 const det=["الوقت: "+new Date().toLocaleString("ar-EG"),"السبب: "+msg,
  "المرحلة: "+__stg,
  "الدقة: "+S.w+"×"+S.h,"السرعة: "+FPS()+" fps","المدة: "+(S.dur||0).toFixed(2)+"ث",
  "الترميز: "+(S.vcodec||"avc"),"التسريع: "+(window.FASTOK?"مدعوم":"غير مدعوم"),
  "المقاطع: "+((S.clips||[]).length),"أنوية: "+(navigator.hardwareConcurrency||"?"),
  "رام: "+(navigator.deviceMemory||"?")+"جيجا"].join("\n");
 expLog("export",msg);
 try{if(typeof EXPUI!=="undefined"&&EXPUI&&EXPUI.err){EXPUI.errTxt.textContent=arWhy+"\n\n"+det;EXPUI.err.dataset.det=det;EXPUI.err.classList.remove("hide");EXPUI.err.style.display="block";
  expBarSet(null);EXPUI.st.textContent="فشل ✖ — "+arWhy;EXPUI.el.classList.remove("hide")}}catch(_){}
 try{console.error("[EXPORT]",msg)}catch(_){}
 return det}
async function deliverBlob(blob,ext){if(window.__testHook)return window.__testHook(blob,ext);
 if(window.__exSaveHandle){const h=window.__exSaveHandle;try{const w=await h.createWritable();await w.write(blob);await w.close();window.__lastFileName=h.name;try{window.__lastBlobURL=URL.createObjectURL(blob)}catch(_){}toast("اتحفظ: "+h.name);return}catch(e){try{console.warn("saveHandle",e)}catch(_){}toast("مقدرتش أكتب في المكان اللي اخترته — الملف هينزل في التنزيلات")}}
 if(window.AndroidApp){const nm="montage-"+Date.now()+"."+ext;if(AndroidApp.beginSave(nm,blob.type)){const CH=3*1024*512;for(let o=0;o<blob.size;o+=CH){const b64=await new Promise(r=>{const fr=new FileReader();fr.onload=()=>r(fr.result.split(",")[1]);fr.readAsDataURL(blob.slice(o,o+CH))});AndroidApp.appendChunk(b64)}toast("اتحفظ: "+AndroidApp.finishSave())}}
 else if(window.montageNative&&window.montageNative.saveBlob){
  const nm=autoName(ext);
  try{const r=await window.montageNative.saveBlob(nm,await blob.arrayBuffer());
   if(r&&r.ok&&(!r.bytes||r.bytes>0)){toast("اتحفظ: "+r.path)}else{window.__saveCancelled=1;toast("اتلغى الحفظ — الملف ماتحفظش");throw new Error("اتلغى الحفظ — الملف ماتحفظش (مفيش ملف اتكتب على الجهاز)")}
  }catch(e){const m=String((e&&e.message)||e);expLog("save",m);
   throw new Error("مش قادر يحفظ الملف على الجهاز ("+m+") — جرّب اسم تاني أو مجلد تاني")}
 }
 else{const u=URL.createObjectURL(blob),l=document.createElement("a");l.href=u;const _nm=(typeof autoName==="function"?autoName(ext):("video."+ext));l.download=_nm;l.click();window.__lastFileName=_nm;window.__lastBlobURL=u}}
async function pickVpCodec(w,h,fps){for(const c of ["vp09.00.10.08","vp09.00.31.08","vp8"]){try{const s=await VideoEncoder.isConfigSupported({codec:c,width:w,height:h,bitrate:8e6,framerate:fps});if(s.supported){VCHW=false;VCHWN="مشفّر برمجي (VP9)";window.__ENCINFO={codec:c,hw:"software",hwName:VCHWN,tries:[c+":ok"]};try{console.log("[enc] VP9",c,VCHWN)}catch(e){};return c}}catch(e){}}return null}
const VC_CODECS={avc:["avc1.640034","avc1.640028","avc1.4d0028","avc1.42001f"],
 hevc:["hvc1.1.6.L123.B0","hvc1.1.6.L120.B0","hvc1.1.6.L93.B0","hev1.1.6.L93.B0"],
 av1:["av01.0.09M.08","av01.0.08M.08","av01.0.05M.08","av01.0.04M.08"]};
const VC_NAMES={avc:"H.264",hevc:"H.265/HEVC",av1:"AV1"};
let VCHW=false,VCHWN="";
/* ترتيب مسار الترميز بيتحدد من تاب «الأداء» في الإعدادات: تلقائي / أقصى عتاد / برمجي فقط */
function hwOrder(){try{if(window.__forceSoftEnc)return["prefer-software","no-preference"]}catch(e){}try{var m=(window.PERF&&window.PERF.gpuMode)?window.PERF.gpuMode():"auto";if(m==="max")return["prefer-hardware"];if(m==="off")return["prefer-software","no-preference"]}catch(e){}return["prefer-hardware","no-preference"]}
/* فحص حقيقي للمشفّر: isConfigSupported ممكن يقول «مدعوم» والهاردوير يفشل وقت الترميز،
 فبنجرّب فريم واحد فعلي قبل ما نعتمد عليه، ولو فشل بننزل على المسار البرمجي. */
async function probeEnc(codec,W,H,fps,bitrate,hw){
 /* مهلة إجبارية: قبل كده الفحص كان `await ve.flush()` من غير أي حد زمني. لو درايفر
    الكارت قبل الإعدادات وعلق (بيحصل على ويندوز مع مشفّرات NVENC/QSV/AMF)، التصدير
    كان يقف للأبد في «فحص دعم الترميز» من غير رسالة. دلوقتي بعد ٤ ثواني بنلغي الفحص،
    بنقفل المشفّر، وبنعتبره مش صالح — فالتصدير ينزل على المشفّر البرمجي ويكمّل. */
 try{
  var ok=0,fail=null,stalled=false;
  var ve=new VideoEncoder({output:function(){ok=1},error:function(e){fail=e}});
  ve.configure({codec:codec,width:W,height:H,bitrate:bitrate||8e6,framerate:fps,hardwareAcceleration:hw});
  var cv=document.createElement("canvas");cv.width=W;cv.height=H;
  var cx=cv.getContext("2d");cx.fillStyle="#000";cx.fillRect(0,0,W,H);
  var vf=new VideoFrame(cv,{timestamp:0});
  ve.encode(vf,{keyFrame:true});vf.close();
  var to=null;
  var guard=new Promise(function(r){to=setTimeout(function(){stalled=true;r("__timeout__")},4000)});
  var done=(async function(){try{await ve.flush()}catch(e){fail=e}return "flushed"})();
  var which=await Promise.race([done,guard]);
  clearTimeout(to);
  if(stalled||which==="__timeout__"){
   window.__ENCPROBE_TO=(window.__ENCPROBE_TO||0)+1;
   try{console.log("[enc] probe timeout",codec,hw)}catch(e){}
   try{Promise.resolve(ve.close()).catch(function(){})}catch(e){}
   return false;
  }
  try{ve.close()}catch(e){}
  return !!ok&&!fail;
 }catch(e){return false}
}
async function pickCodecKind(kind,w,h,fps,bitrate){const L=VC_CODECS[kind]||VC_CODECS.avc;
 var tries=[];
 const tryOrder=async function(order){
  for(const hw of order)for(const c of L){try{
   const s=await VideoEncoder.isConfigSupported({codec:c,width:w,height:h,bitrate:bitrate||8e6,framerate:fps,hardwareAcceleration:hw});
   if(!s.supported){tries.push(c+"/"+hw+":unsupported");continue}
   if(hw==="prefer-hardware"){const pr=await probeEnc(c,w,h,fps,bitrate||8e6,hw);tries.push(c+"/"+hw+(pr?":ok":":probe-failed"));if(!pr)continue}
   else tries.push(c+"/"+hw+":ok");
   VCHW=hw==="prefer-hardware";VCHWN=VCHW?"مشفّر الجهاز (هاردوير)":"مشفّر برمجي";
   window.__ENCINFO={kind:kind,codec:c,hw:hw,hwName:VCHWN,tries:tries};
   try{console.log("[enc]",(VC_NAMES[kind]||kind),c,hw,"=>",VCHWN,"|",tries.join(" , "))}catch(e){}
   return c}catch(e){tries.push(c+"/"+hw+":err")}}
  return null;
 };
 const order=hwOrder();
 let got=await tryOrder(order);
 /* الإعدادات كانت تمنع البرمجي (زي «أقصى عتاد») والهاردوير فشل → التصدير يقف عند
    «مش مدعوم». دلوقتي بنجرب البرمجي قبل ما نستسلم. */
 if(!got&&order.indexOf("no-preference")<0){window.__ENCFALLBACK=1;got=await tryOrder(["prefer-software","no-preference"])}
 if(got)return got;
 VCHW=false;VCHWN="مشفّر برمجي";window.__ENCINFO={kind:kind,codec:null,hw:"none",hwName:VCHWN,tries:tries};
 try{console.log("[enc] no encoder for",kind,"|",tries.join(" , "))}catch(e){}
 return null}
async function pickCodec(w,h,fps){return pickCodecKind("avc",w,h,fps)}
/* كاش لصوت المصدر: قبل كده كل كليب كان بيفك صوت الملف من أول وجديد، فمشروع فيه ٣ مقاطع
   من نفس فيديو 1080p طويل كان بيفك ٣ نسخ من نفس الـAudioBuffer في الذاكرة (مئات الميجا) → كراش التصدير. */
window.__audCache=window.__audCache||new Map();
function _audKey(c){try{if(c.file&&c.file.name)return "f:"+c.file.name+":"+c.file.size;const u=(c.el&&(c.el.currentSrc||c.el.src))||c.src||"";return "u:"+u}catch(e){return "x:"+c.id}}
async function ensureClipAudio(){const pend=S.clips.filter(c=>(c.type==="media"&&!c.abuf&&!c.noAud&&(c.file||c.src||c.el))||(c.type==="audio"&&!c.buf&&!c.synth&&(c.file||c.src)));
 for(const c of pend){try{
   if(window.__EXPCANCEL)break;
   const key=_audKey(c);let _dec=window.__audCache.get(key);
   if(!_dec){_dec=await decodeSrcAudio(c);if(_dec)window.__audCache.set(key,_dec)}
   if(!_dec){c.noAud=true;continue}
   if(c.type==="audio"){c.buf=_dec;if(!c.dur||c.dur>_dec.duration)c.dur=Math.min(_dec.duration,c.dur||_dec.duration)}else c.abuf=_dec
  }catch(e){c.noAud=true}}
 return pend.length}
async function renderAudioOffline(dur,sr,off){off=off||0;try{await ensureClipAudio()}catch(e){}
 const n=Math.max(1,Math.ceil(dur*sr)),oc=new OfflineAudioContext(2,n,sr);let any=false;
 const master=oc.createGain();master.gain.value=(S.master==null?1:Math.max(0,Math.min(2,S.master)));master.connect(oc.destination);
 const anySolo=S.tracks.some(t=>t.solo);
 /* أصوات أدوات الاستوديو (زي «وش بيتكلم»): كل أداة بتقدّم audioTrack(params) بنفسها */
 const stBuf=new Map();
 for(const c of S.clips){
  if(c.type!=="studio"||!c.st||!c.st.tool)continue;
  try{const tl2=(window.STC&&STC.get)?STC.get(c.st.tool):null;
   if(tl2&&typeof tl2.audioTrack==="function"){const b2=await tl2.audioTrack(c.st.params||{});if(b2&&b2.length)stBuf.set(c.id,b2)}
  }catch(e){}
 }
 for(const c of S.clips){if(c.type==="audio"&&c.p&&c.p.mute)continue;/* الكتم في التصدير كمان */const isVid=c.type==="media"&&c.abuf&&!c.p.mute,isStu=c.type==="studio"&&stBuf.has(c.id);if(c.type!=="audio"&&!isVid&&!isStu)continue;
  const _tr=S.tracks.find(t=>t.id===c.track);if(_tr&&(_tr.mute||(anySolo&&!_tr.solo)))continue;const b=c.type==="audio"?bufferOf(c):(isStu?stBuf.get(c.id):c.abuf);if(!b)continue;any=true;const s=oc.createBufferSource();s.buffer=b;s.playbackRate.value=c.p.speed||1;const g=oc.createGain();const vol=(c.p.vol??(c.type==="audio"?.5:1))*(c.p.gain??1)*((c.st&&c.st.params&&c.st.params.gain)||1);g.gain.value=vol;
  const sp0=c.p.speed||1,st=c.start-off,skip=Math.max(0,-st),when=Math.max(0,st);
  if(when>=dur)continue;const len=Math.min(c.dur*sp0-skip,dur-when);if(len<=0)continue;
  if(c.p.fi||c.p.fo||(c.p.autos&&c.p.autos.length)){const N=Math.min(800,Math.max(8,Math.round(c.dur*40))),cv2=new Float32Array(N);for(let q=0;q<N;q++){const _tt=c.dur*q/(N-1);cv2[q]=vol*fadeG(c,_tt)*(typeof autoG==="function"?autoG(c,_tt):1)}try{g.gain.setValueCurveAtTime(cv2,when,Math.max(.05,Math.min(c.dur,dur-when)))}catch(e){}}
  s.connect(g);if(c.p.pan){const _p=oc.createStereoPanner();_p.pan.value=Math.max(-1,Math.min(1,c.p.pan));g.connect(_p);_p.connect(master)}else g.connect(master);s.start(when,(c.p.in||0)*sp0+skip,Math.max(.01,len))}
 if(!any){try{oc.close().catch(function(){})}catch(_){}return null}
 const out=await oc.startRendering();
 if(S.limit!==false){for(let ch=0;ch<out.numberOfChannels;ch++){const d=out.getChannelData(ch);const th=0.97;for(let i=0;i<d.length;i++){const v=d[i],av=v<0?-v:v;if(av>th){const k=th+(1-th)*Math.tanh((av-th)/0.03);d[i]=v<0?-k:k}}}}
 try{oc.close().catch(function(){})}catch(_){}
 return out}
/* الكتابة على القرص بالتدريج: بدل ما الملف كله يتجمع في الرام، mp4-muxer بيكتب
   على ملف مؤقت في تخزين المتصفح (OPFS) وبعدين بنسلّمه كـFile من القرص —
   ده اللي بيمنع الـOOM في المشاريع الطويلة. لو OPFS مش متاح بنرجع للطريقة القديمة. */
/* مهلة على كل خطوة من خطوات تجهيز ملف الحفظ: لو الـOPFS علّق (بيحصل على أجهزة/متصفحات
   معينة) التصدير كان بيقف عند «تجهيز جلسة الحفظ» للأبد من غير أي رسالة. دلوقتي بنكمل بتنزيل عادي. */
function _exT(p,ms,label){
 return Promise.race([p,new Promise((_,rej)=>setTimeout(()=>rej(new Error("timeout:"+(label||"disk"))),ms||3000))]);
}
async function exDiskTarget(ext,signal){
 const aborted=()=>!!(signal&&signal.aborted);
 try{
  if(aborted())return null;
  if(window.__exSaveHandle&&window.__exSaveHandle.createWritable&&window.Mp4Muxer&&Mp4Muxer.FileSystemWritableFileStreamTarget){
   const fws=await _exT(window.__exSaveHandle.createWritable(),3000,'writable2');
   if(aborted()){try{await fws.abort()}catch(_){};return null}
   const cnt={n:0};
   const ts=new TransformStream({transform(ch,ctrl){try{cnt.n+=(ch&&ch.byteLength)||0}catch(_){};ctrl.enqueue(ch)}});
   const pipe=ts.readable.pipeTo(fws);
   return {target:new Mp4Muxer.FileSystemWritableFileStreamTarget(ts.writable),name:window.__exSaveHandle.name,direct:true,
     done:async()=>{try{await ts.writable.close()}catch(_){};try{await pipe}catch(_){};const f=await window.__exSaveHandle.getFile();return f}};
  }
  if(!(navigator.storage&&navigator.storage.getDirectory))return null;
  if(!(window.Mp4Muxer&&Mp4Muxer.FileSystemWritableFileStreamTarget))return null;
  const root=await _exT(navigator.storage.getDirectory(),2500,'opfs');
  try{await _exT((async()=>{for await(const [nm,h] of root.entries()){if(/^goby-exp-/.test(nm)){try{await root.removeEntry(nm)}catch(_){}}}})(),2000,'clean')}catch(_){}
  const nm="goby-exp-"+Date.now()+"."+ext;
  const fh=await _exT(root.getFileHandle(nm,{create:true}),2500,'handle');
  const ws=await _exT(fh.createWritable(),3000,'writable');
  if(aborted()){try{await ws.abort()}catch(_){};try{await root.removeEntry(nm)}catch(_){};return null}
  return {target:new Mp4Muxer.FileSystemWritableFileStreamTarget(ws),name:nm,signal,
    done:async()=>{await ws.close();const f=await fh.getFile();return f},
    abort:async()=>{try{await ws.abort()}catch(_){};try{await ws.close()}catch(_){}}};
 }catch(e){try{console.warn("exDiskTarget",e)}catch(_){}return null}
}
/* ==== التصدير بيكتب على القرص من الأول (نسخة ويندوز) ====
   قبل كده الملف كله كان بيتجمع في الصفحة (Blob) وبعدها يتحوّل bytes ويتبعت للـmain.
   على تصدير ٥٠٠ ميجا ده ~١ جيجا نسخ في رام الصفحة، والصفحة بتموت. دلوقتي المصدّر
   بيبعت شظايا MP4 للـmain أول بأول وهو بيكتبها على ملف مؤقت — الريندرر ما بيلمسش
   الملف كله خالص. لو أي كتابة فشلت، الملف المؤقت بيتمسح ومفيش ملف نص-نص بيفضل. */
async function exStreamTarget(ext){
 const tc=(window.montageNative&&window.montageNative.tc)?window.montageNative.tc:null;
 if(!tc||typeof tc.openTemp!=="function"||typeof tc.writeChunk!=="function")return null;
 if(!(window.Mp4Muxer&&Mp4Muxer.StreamTarget))return null;
 let h=null;
 try{h=await tc.openTemp({ext:ext||"mp4"})}catch(e){return null}
 if(!h||!h.ok||!h.id)return null;
 let bytes=0,queued=0,failed=false,err=null,chain=Promise.resolve();
 /* mp4-muxer بيبعت الشظايا عن طريق onData (مش WritableStream). الكتابة بتتسلسل في
    طابور عشان الترتيب يتحفظ والضغط (backpressure) يتحكم فيه الـmain. */
 const target=new Mp4Muxer.StreamTarget({
  onData:(data,position)=>{
   /* كتابة في موضع محدد: المصدّر بيرجع يعدّل بايتات (حجم صندوق mdat) فمش مسلسل */
   queued=Math.max(queued,position+data.length);
   let copy=null;
   try{copy=new Uint8Array(data.length);copy.set(data)}catch(e){failed=true;err="copy failed";return}
   chain=chain.then(async()=>{
    if(failed)return;
    try{const r=await tc.writeChunk({id:h.id,chunk:copy,position:position});
     if(!r||!r.ok){failed=true;err=String((r&&r.err)||"write failed")}else bytes+=copy.length;
    }catch(e){failed=true;err=String((e&&e.message)||e)}
   });
  }});
 return {target,name:h.path,path:h.path,direct:false,streamed:true,
  /* حلقة التصدير بتقرا ده كل فريم: أول ما الكتابة تفشل بنقف على طول بالسبب
     بدل ما نرمّز المشروع كله وبعدين نقول «الكتابة على القرص فشلت» من غير سبب. */
  get failed(){return failed?String(err||"write failed"):null},
  done:async()=>{
   try{await chain}catch(e){failed=true;err=String((e&&e.message)||e)}
   if(failed){try{await tc.abortTemp({id:h.id})}catch(_){};try{expProg("فشل الكتابة على القرص: "+(err||"?"))}catch(_){};throw new Error("الكتابة على القرص فشلت: "+(err||""))}
   const r=await tc.closeTemp({id:h.id});
   if(!r||!r.ok){try{await tc.abortTemp({id:h.id})}catch(_){};throw new Error("إقفال الملف فشل: "+((r&&r.err)||""))}
   return {path:r.path||h.path,size:(r.bytes!=null?r.bytes:bytes)};
  },
  abort:async()=>{try{await tc.abortTemp({id:h.id})}catch(_){}}};
}
/* مسح ملف التصدير المؤقت من تخزين المتصفح. قبل كده كان بيتشال بس في بداية
   التصدير الجاي، ولو الإلغاء حصل والملف لسه مفتوح ما كانش بيتشال خالص — فكان
   بيفضل على الجهاز من غير ما المستخدم يشوفه (اتقاس 16 ميجا بعد إلغاء تصدير 1080p).
   ملحوظة: ملف المستخدم اللي بختاره بنفسه (__exSaveHandle) ما بنمسحهوش — بنقفل الكاتب بس. */
async function exDiskClean(X){
 try{
  const nm=X&&X.dsk&&X.dsk.name;
  if(!nm||!/^goby-exp-/.test(nm))return;
  if(!(navigator.storage&&navigator.storage.getDirectory))return;
  const root=await _exT(navigator.storage.getDirectory(),2500,'opfs-clean');
  for(const k of [nm,nm+".crswap"]){try{await root.removeEntry(k)}catch(_){}}
 }catch(e){}
}
window.__EXDISKCLEAN=exDiskClean;
/* إلغاء واحد لكل المسارات: يقفل الكاتب، يمسح الملف المؤقت في نفس اللحظة، ويمنع الحفظ. */
async function exCancelRun(X){
 window.__EXPCANCEL=false;window.__EXPPAUSE=false;window.__EXPCANCELLED=true;
 if(X){try{await X.ve.flush()}catch(e){};try{X.ve&&X.ve.close()}catch(e){}
  try{if(X.dsk&&X.dsk.abort)await X.dsk.abort()}catch(e){}}
 await exDiskClean(X);
 /* الفريمات المضغوطة المحفوظة للاستكمال كانت بتفضل بعد الإلغاء، فالتصدير الجاي
    كان بيكمّل من فريم الإلغاء ويحط فريمات قديمة في ملف جديد بعد أي تعديل
    (اتقاس: إلغاء عند فريم 271 → التصدير التاني بدأ من 262). الإيقاف المؤقت (⏸)
    هو اللي بيحفظ الجلسة؛ الإلغاء معناه ارمي الشغل. */
 try{await EXPS.clear()}catch(e){}
 try{expBarSet(null)}catch(e){}
 try{expProg("اتلغى التصدير — مفيش ملف اتحفظ")}catch(e){}
 try{if(typeof EXPUI!=="undefined"&&EXPUI&&EXPUI.st)EXPUI.st.textContent="اتلغى التصدير — مفيش ملف اتحفظ"}catch(e){}
 if(X)X.done=true;
 return "cancelled";
}
window.__EXCANCELRUN=exCancelRun;
/* إلغاء تصدير الصوت لوحده (MP3/M4A/WAV): الدوال دي كانت مابتزبطش __EXPORTING
   ومابتقراش علم الإلغاء، فالزرار كان بيقول «مفيش تصدير شغال دلوقتي» والملف بيتحفظ. */
function exAudioCancel(){
 if(!window.__EXPCANCEL)return false;
 window.__EXPCANCEL=false;window.__EXPCANCELLED=true;
 try{expBarSet(null)}catch(e){}
 try{expProg("اتلغى التصدير — مفيش ملف اتحفظ")}catch(e){}
 try{if(typeof EXPUI!=="undefined"&&EXPUI&&EXPUI.st)EXPUI.st.textContent="اتلغى التصدير — مفيش ملف اتحفظ"}catch(e){}
 return true;
}
window.__EXAUDIOCANCEL=exAudioCancel;
/* طابور تصدير: كان أي طلب تصدير تاني بيبدأ فورًا وبيتخانق مع الأول على المعالج
   (وكان ممكن يطلع ملفين ناقصين). دلوقتي طلب واحد بيشتغل والباقي بيستنى دوره،
   والطلب المتطابق لنفس التصدير بيتجاهل بدل ما يتنفّذ مرتين. */
let EXPQ=[],EXPSIG=null;
function expSig(o){o=o||{};return [o.container||"mp4",o.vc||S.vcodec||"avc",o.mul||100,o.t0||0,(o.t1==null?S.dur:o.t1)].join("|")}
async function fastExport(o){
 /* الخطوط لازم تكون محمّلة قبل أول فريم: القياس بياخد عرض البديل والرسم بيطلع بالخط
    الحقيقي، فالكلمات كانت بتتراكب في التصدير (اتشافت في فريم «افتكاسات» آخر الوثائقي). */
 try{ if(document.fonts&&document.fonts.ready) await document.fonts.ready }catch(e){}
 try{ await document.fonts.load('900 40px "Cairo Black"') }catch(e){}
 const sig=expSig(o);
 if(window.__EXPORTING||EXPQ.length){
  if(sig===EXPSIG){try{toast("نفس التصدير شغال بالفعل — مش هيتكرر")}catch(e){};return false}
  try{toast("فيه تصدير شغال — طلبك اتحط في الطابور")}catch(e){}
  await new Promise(r=>{EXPQ.push(r);const t=setInterval(()=>{if(!window.__EXPORTING&&EXPQ[0]===r){clearInterval(t);EXPQ.shift();r()}},400)});
 }
 window.__EXPORTING=1;EXPSIG=sig;
 /* خرائط: بلاطات OSM بتيجي من النت — من غير ما نستناها أول فريمات الفيديو بتطلع فاضية */
 try{ if(window.__PREWARM_MAPS) await window.__PREWARM_MAPS(6000) }catch(e){}
 try{return await fastExport0(o)}
 finally{window.__EXPORTING=0;EXPSIG=null;req()}
}
let EXPSESS=null,EXPPAUSED=null;
function expHasPaused(){return !!(EXPPAUSED||(EXPSESS&&EXPSESS.paused&&!EXPSESS.done))}
function expSameNorm(a,b){return !!a&&!!b&&a.mul===b.mul&&a.container===b.container&&(a.vc||"avc")===(b.vc||"avc")&&Math.abs(a.t0-b.t0)<1e-6&&Math.abs(a.t1-b.t1)<1e-6}
async function fastExport0(o){
 try{if(window.STCLIP)STCLIP.pq=1}catch(e){}
 o=o||{};
 const norm={mul:o.mul||100,container:o.container||"mp4",vc:o.vc||S.vcodec||"avc",t0:o.t0||0,t1:o.t1==null?S.dur:o.t1};
 /* فيه تصدير متوقف محفوظ بنفس الإعدادات؟ نكمّل من نفس الفريم */
 if(EXPPAUSED&&expSameNorm(EXPPAUSED.norm,norm)){try{if(await EXPS.has()){EXPPAUSED=null;return await expResume()}}catch(e){}}
 /* بعد إعادة تحميل الصفحة مفيش جلسة في الرام: نشوف المحفوظ على الجهاز */
if(!EXPPAUSED){try{const b=document.getElementById("exSt");if(b)b.textContent="تهيئة: قراءة جلسة تصدير محفوظة";window.__EXPSTAGE="EXPS.load";
  const rec=await Promise.race([EXPS.load(),new Promise(r=>setTimeout(()=>r(null),6000))]);
  if(rec&&rec.params&&rec.i>0&&rec.i<rec.params.total){
   const pn={mul:rec.params.mul,container:rec.params.isW?"webm":"mp4",vc:rec.params.vc||"avc",t0:rec.params.t0,t1:rec.params.t1};
   if(expSameNorm(pn,norm))return await expResume()}}catch(e){}}
 if(EXPSESS&&!EXPSESS.done){try{EXPSESS.ve.close()}catch(e){}}
 EXPSESS=null;EXPPAUSED=null;
try{const b=document.getElementById("exSt");if(b)b.textContent="تهيئة: تفريغ جلسة قديمة";window.__EXPSTAGE="EXPS.clear";
  await Promise.race([EXPS.clear(),new Promise(r=>setTimeout(r,6000))])}catch(e){}
 /* حارس: لو التهيئة (expStart) واقفة من غير أي تقدّم، نطلع رسالة واضحة بدل وقفة ساكتة */
 const __st0=performance.now();
 const __wd=setTimeout(()=>{try{
   if(performance.now()-__st0<18000)return;
   const b=document.getElementById("exSt");
   /* لو فيه سؤال مفتوح قبل التصدير (زي «آخر المشروع فاضي») التصدير مستني إجابتك — مش واقف */
   if(window.__EXPGUARD_PENDING||document.getElementById("egB0")){if(b)b.textContent="التصدير مستني إجابتك على سؤال قبل البدء — اختار من النافذة اللي فوق";return}
   if(b)b.textContent="التصدير واقف في التهيئة من أكتر من ١٨ ثانية — مفيش تقدّم. اضغط «إلغاء» وجرب: تصدير أقصر، أو استبدال الفيديو بملف أصغر، أو إعادة تحميل الصفحة.";
   try{toast("التصدير واقف في التهيئة — شوف رسالة نافذة التصدير")}catch(e){}
   window.__EXPSTALL=1;
 }catch(e){}},18000);
 let __ses=null;
/* مهلة التهيئة ٤٥ ثانية — بس مش وهي واقفة مستنية إجابة المستخدم: السؤال اللي قبل
    التصدير («آخر المشروع فاضي») مش تعليق، ورمي «export start timeout» وقتها كان
    بيقول للمستخدم إن التصدير فشل وهو لسه مستني ضغطة منه. طول ما فيه سؤال مفتوح
    المهلة بتستنى معاه، وبعد ما يجاوب (أو يخلص العدّاد) بتكمل عدّها عادي. */
 const __stallP=new Promise(r=>{const __t0=performance.now();const tick=()=>{const left=45000-(performance.now()-__t0);
   if(left>0){setTimeout(tick,Math.min(left,300));return}
   if(window.__EXPGUARD_PENDING){setTimeout(tick,300);return}
   r("__stall")};tick()});
try{__ses=await Promise.race([expStart(norm),__stallP])}finally{clearTimeout(__wd)} console.log('[EXP] after expStart');
 if(__ses==="__stall"){window.__EXPSTALL=1;const b=document.getElementById("exSt");if(b)b.textContent="التصدير واقف في التهيئة من غير تقدّم — مفيش ملف اتحفظ. جرّب مشروع أقصر أو ملف أصغر، أو أعد تحميل الصفحة.";throw new Error("export start stalled")}
 EXPSESS=__ses;if(!EXPSESS)return false;
 try{return await expRun(EXPSESS)}
 catch(e){
  /* مشفّر الجهاز علّق أثناء الترميز نفسه (مش في الفحص): بنعيد التصدير مرة واحدة
     بالمشفّر البرمجي بدل ما نقف ونستنى المستخدم يفهم رسالة خطأ. */
  if(String((e&&e.message)||e)==="__ENCSTALL"&&!window.__forceSoftEnc&&!window.__EXPCANCEL){
   window.__forceSoftEnc=1;
   try{toast("مشفّر الجهاز علّق عند فريم "+(window.__ENCSTALL||"?")+" — التصدير هيكمّل بالمشفّر البرمجي")}catch(_){}
   try{const b2=document.getElementById("exSt");if(b2)b2.textContent="مشفّر الجهاز علّق عند فريم "+(window.__ENCSTALL||"?")+" — إعادة التصدير بالمشفّر البرمجي"}catch(_){}
   /* تنظيف المحاولة المعلّقة قبل إعادة التصدير: مشفّر واقف + مدخلات mediabunny مفتوحة
      + هدف قرص شغال = التصدير التاني بيمشي أبطأ ٣٠ مرة (اتقاس 878 مللي/فريم بدل ٢٧).
      وكل حاجة هنا بسقف زمني عشان ما نعلّقش في التنظيف نفسه. */
   try{
    if(EXPSESS){
     if(EXPSESS.ve){try{await withT(Promise.resolve(EXPSESS.ve.close()),3000,null)}catch(_){}}
     /* مدخلات mediabunny بتاعة المحاولة القديمة بتتقفل: سايبينها مفتوحة كان بيخلي
        التصدير البديل يمشي ٤٣-١٧٥ مللي/فريم بدل ٢٧ (مفكّك شغال على الفاضي على نفس
        الملف). البلوب بقى محفوظ على الكليب فإغلاق المدخل ما بيمنعش mbPrep الجديد. */
     if(EXPSESS.mb){for(const ent of EXPSESS.mb.values()){try{if(ent.input&&typeof ent.input.dispose==="function")ent.input.dispose()}catch(_){}}}
     try{if(EXPSESS.dsk&&typeof EXPSESS.dsk.abort==="function")await withT(EXPSESS.dsk.abort(),3000,null)}catch(_){}
    }
   }catch(_){}
   try{await withT(EXPS.clear(),4000,null)}catch(_){}
   EXPSESS=null;EXPPAUSED=null;
   const s2=await expStart(norm);
   if(!s2)return false;
   EXPSESS=s2;
   return await expRun(s2);
  }
  throw e;
 }
}
/* ===== فحص قبل التصدير (preflight) — ميديا ناقصة/تالفة، خطوط مش مدمجة، كوديك ===== */
window.gmPreflight=async function(){
 const probs=[],fonts=new Set(((window.GMFONTS)||[]).map(f=>f.n)),aud=[];
 (S.clips||[]).forEach(function(c,i){
  if(c.type==="media"){
   const src=c.el&&(c.el.currentSrc||c.el.src);
   if(!c.file&&!src&&!c.seq)probs.push({t:"media-missing",block:true,id:c.id,label:"مقطع "+(i+1)+" («"+(c.mediaName||c.name||"بدون اسم")+"») — الملف مش موجود",fix:"relink"});
   else if(c.el&&c.el.tagName==="VIDEO"&&!c.seq&&!(c.el.duration>0))probs.push({t:"media-broken",block:true,id:c.id,label:"مقطع "+(i+1)+" («"+(c.mediaName||c.name||"بدون اسم")+"») — الملف تالف أو مش بيتقرأ",fix:"relink"});
  }
  /* الصوت: المقطع اللي مالوش مصدر خالص (buf مفكوك / مولّد / ملف) كان بيتصدّر ساكت —
     الصوت بيغيب من الفيديو من غير أي رسالة، والمستخدم يكتشف ده بعد ما يرفع الفيديو. */
  if(c.type==="audio"&&!c.synth&&!c.buf){
   if(c.file)return;
   const u=(c.el&&(c.el.currentSrc||c.el.src))||c.src||null;
   if(!u){probs.push({t:"audio-missing",block:true,id:c.id,label:"مقطع صوت "+(i+1)+" («"+(c.name||"بدون اسم")+"») — الملف مش موجود",fix:"relink"});return}
   aud.push({c:c,i:i,u:u});
  }
  if(c.type==="text"&&c.p&&c.p.font&&!fonts.has(c.p.font))probs.push({t:"font-missing",block:false,id:c.id,label:"خط «"+c.p.font+"» مش مدمج — هيتستبدل بـCairo في التصدير",fix:"none"});
 });
 /* مصدر صوت موجود بالاسم بس مش مقروء (بلوب مات بعد إعادة تحميل الصفحة، أو الملف
    اتمسح): بنجرب نقراه بسرعة بسقف زمني بدل ما نستنى التصدير يطلع من غير صوت. */
 for(const a2 of aud){
  let ok=false;
  try{
   const r=await Promise.race([fetch(a2.u),new Promise(function(_,no){setTimeout(function(){no(new Error("timeout"))},2500)})]);
   if(r&&r.ok){const bl=await r.blob();ok=!!(bl&&bl.size>0)}
  }catch(e){ok=false}
  if(!ok)probs.push({t:"audio-broken",block:true,id:a2.c.id,label:"مقطع صوت "+(a2.i+1)+" («"+(a2.c.name||"بدون اسم")+"») — الملف مش مقروء",fix:"relink"});
 }
 let codecOk=true;
 try{const r=await VideoEncoder.isConfigSupported({codec:"avc1.640028",width:S.w,height:S.h,bitrate:6e6,framerate:FPS()});codecOk=!!r.supported}catch(e){codecOk=false}
 if(!codecOk)probs.push({t:"codec",block:false,label:"ترميز H.264 مش مدعوم على الجهاز — هيتم الترميز بمشفّر بديل",fix:"none"});
 return {problems:probs,codecOk};
};
window.gmRelink=function(id,f){
 const c=(S.clips||[]).filter(function(x){return x.id===id})[0];if(!c||!f)return false;
 try{const url=URL.createObjectURL(f);c.file=f;c.mediaName=f.name;c.mediaMissing=false;
  /* مقطع صوت: مالوش عنصر — بيمشي بـfile/buf. قبل كده كان بيتحط له <video> ويفضل من غير
     صوت في التصدير. */
  if(c.type==="audio"){c.src=url;try{delete c.buf}catch(e){}try{ensureClipAudio()}catch(e){}try{buildTL()}catch(e){}return true}
  if(String(f.type||"").indexOf("image/")===0){const im=new Image();im.src=url;c.el=im}
  else{const v=document.createElement("video");v.src=url;v.muted=true;v.playsInline=true;c.el=v}
  try{buildTL()}catch(e){}try{req()}catch(e){}return true}catch(e){return false}
};
window.gmPreflightDialog=function(pf){
 return new Promise(function(res){
  const o=document.createElement("div");o.id="pfOv";
  o.style.cssText="position:fixed;inset:0;z-index:9502;background:#000c;display:flex;align-items:center;justify-content:center;padding:14px;direction:rtl";
  const rows=pf.problems.map(function(p){
   return '<div style="display:flex;gap:8px;align-items:center;padding:7px 0;border-bottom:1px solid #ffffff14"><span style="flex:1;font-size:12.5px;color:#e8eefc">'+p.label+'</span>'+(p.fix==="relink"?'<button data-rel="'+p.id+'" style="padding:4px 9px;border-radius:8px;background:#0f1420;border:1px solid #ffffff22;color:#cbd6ea;font-size:11px;cursor:pointer">اختار ملف بديل</button>':'')+'</div>';
  }).join("");
  o.innerHTML='<div style="width:min(560px,96vw);max-height:86vh;overflow:auto;background:linear-gradient(160deg,#252c52,#141a2e);border:1px solid #ffffff26;border-radius:18px;padding:14px;box-shadow:0 24px 60px #000c"><div style="display:flex;gap:8px;align-items:center"><b style="color:#fff;font-size:15px">فحص قبل التصدير</b><span style="font-size:11px;color:#93a3c4">'+pf.problems.length+' مشكلة</span></div><div style="margin:8px 0">'+rows+'</div><div style="display:flex;gap:8px;margin-top:10px"><button id="pfGo" style="flex:1;padding:9px;border-radius:10px;background:#2aa866;border:1px solid #2aa866;color:#07230f;font-weight:800;cursor:pointer">كمّل التصدير برضه</button><button id="pfNo" style="flex:0 0 auto;padding:9px 12px;border-radius:10px;background:#0f1420;border:1px solid #ffffff22;color:#cbd6ea;cursor:pointer">رجوع</button></div></div>';
  document.body.appendChild(o);
  o.querySelectorAll("[data-rel]").forEach(function(b){b.onclick=function(){const inp=document.createElement("input");inp.type="file";inp.accept="video/*,audio/*,image/*";inp.onchange=function(){const f=inp.files&&inp.files[0];if(f&&window.gmRelink(b.dataset.rel,f)){b.textContent="اتغيّر ✓";b.disabled=true}};inp.click()}});
  o.querySelector("#pfGo").onclick=function(){o.remove();res(true)};
  o.querySelector("#pfNo").onclick=function(){o.remove();res(false)};
 });
};

async function expStart(norm){
 /* حفظ الفريمات المضغوطة أثناء التصدير: ده أساس الاستكمال بعد القطع.
   العلم ده كان بيتقرأ في الكود وماكانش بيتحط في أي مكان، فالجلسة كانت بتتحفظ
   برقم فريم من غير أي فريمات — يعني استكمال مستحيل. */
 if(window.EXPSAVE==null)window.EXPSAVE=1;
 /* النسبة بتقلّل الأبعاد مش الفريمات: كانت بتضرب الـfps فتصدير 50% يطلع 15 fps بدل 30
    وبنفس المقاس 1080×1920. دلوقتي الأبعاد بتتقلّل والـfps يفضل زي المشروع. */
 const mul=Math.max(10,Math.min(100,+norm.mul||100)),fps=Math.max(1,Math.round(FPS())),
       W=Math.max(2,Math.round(S.w*mul/100)&~1),H=Math.max(2,Math.round(S.h*mul/100)&~1);
 const t0=Math.max(0,Math.min(norm.t0,S.dur)),t1=Math.min(S.dur,Math.max(t0+0.05,norm.t1)),ED=t1-t0;
 const total=Math.max(1,Math.floor(ED*fps));pause();
 /* الإلغاء قبل ما التصدير يبدأ فعليًا: الزرار كان بيتجاهل الضغطة في مرحلة التهيئة
    (اللي بتفك صوت المصادر) والتصدير يكمل ويحفظ الملف. */
 if(window.__EXPCANCEL){await exCancelRun(null);return null}
 const isW=norm.container==="webm";
 const vc=isW?"vp9":(norm.vc||"avc");
 /* مراحل التهيئة بتتكتب في نافذة التصدير: عشان لما يحصل تعليق نعرف المرحلة بالاسم مش بالتخمين */
 /* كل مرحلة تهيئة بتتكتب في سجل التصدير بزمنها من أول التصدير، عشان لما حد يقول
    «التصدير واقف ٣٢ ثانية» نعرف المرحلة بالرقم مش بالتخمين. */
 const __t00=performance.now();
 const __stg=(s)=>{try{const b=document.getElementById("exSt");if(b)b.textContent="تهيئة: "+s;window.__EXPSTAGE=s}catch(e){}
  try{if(window.EXPLOGPUSH)EXPLOGPUSH("تهيئة ["+((performance.now()-__t00)/1000).toFixed(1)+"ث]: "+s,"info")}catch(e){}};
 __stg("اختيار المشفّر");
try{const b=document.getElementById("exSt");if(b)b.textContent="تهيئة: فحص دعم الترميز على الجهاز";window.__EXPSTAGE="فحص دعم الترميز"}catch(e){}
 /* فحص الترميز كان بلا سقف زمني وبيرجع null بهدوء (توست بيختفي) لما الترميز مش مدعوم.
    النتيجة اللي وصلت من الاستخدام: «بداية تصدير» وبعدها سكوت تام — لا فريمات ولا سبب.
    دلوقتي: سقف ١٢ ثانية للفحص، وأي فشل بيتكتب في نافذة الخطأ بسبب صريح واسم الترميز. */
 let __codecHang=false;
 const __cp=(isW?pickVpCodec(W,H,fps):pickCodecKind(vc,W,H,fps,Math.round((S.w*S.h>1.5e6?10e6:6e6)*(window.QBR||1)))).catch(function(){return null});
 const codec=await Promise.race([__cp,new Promise(function(r){setTimeout(function(){__codecHang=true;r(null)},12000)})]);
 if(!codec){
  const nm=isW?"VP9 (WebM)":(VC_NAMES[vc]||vc);
  const why=__codecHang?"فحص الترميز علّق أكتر من ١٢ ثانية من غير رد":"مش مدعوم على الجهاز/المتصفح ده";
  const fix=isW?"صدّر MP4 (H.264) بدل WebM — بيشتغل على كل الأجهزة":"اختار ترميز تاني من قائمة التصدير";
  try{expLog("codec","الترميز "+nm+" "+why)}catch(_){}
  expFail(new Error("الترميز "+nm+" "+why+" — "+fix));
  /* الفشل اتعرض بالسبب الصح؛ اللي برّه ما يغطيهوش برسالة عامة */
  try{window.__EXPFAILED=1}catch(_){}
  return null;
 }
 /* نقول للمستخدم بصراحة إيه اللي بيترمّز بيه، مش بس بعد ما التصدير يخلص */
 try{expProg("الترميز: "+(VCHWN||"—"))}catch(e){}
 /* إعدادات المشفّر بالكامل في السجل: لما مشفّر جهاز يعلّق، السطر ده هو اللي بيقول
    الدرايفر أخد إيه بالظبط (الكوديك، المقاس، معدل البت، معدل الفريمات، وضع العتاد). */
 try{if(window.EXPLOGPUSH)EXPLOGPUSH("المشفّر: "+codec+" • "+W+"×"+H+" • "+fps+" fps • "+Math.round((S.w*S.h>1.5e6?10e6:6e6)*(window.QBR||1)/1000)+" كيلوبت/ث • "+(VCHWN||"—")+" • hw="+(VCHW?"prefer-hardware":"no-preference"),"info")}catch(e){}
 __stg("اختيار ترميز الصوت");const SR=48000;let acodec=null;
 /* نستنى كل أدوات الاستوديو تخلص تجهيزها (تتبع الوش مثلاً) قبل أول فريم، عشان التصدير ميطبعش شاشة انتظار */
 try{const b0=$("#bExp");if(b0)b0.textContent="تجهيز الأدوات…"}catch(e){}
 for(const c0 of S.clips){
  if(c0.type!=="studio"||!c0.st||!c0.st.tool)continue;
  try{const t3=(window.STC&&STC.get)?STC.get(c0.st.tool):null;if(t3&&typeof t3.primeOne==="function")await t3.primeOne(c0.st.params||{},0)}catch(e){}
 }
 /* لازم نفك صوت الفيديو قبل ما نقرر إن فيه صوت: قبل كده الشرط كان بيسأل عن c.abuf
    وهو لسه ما اتفكش، فالنتيجة كانت دايماً «مفيش صوت» والمسار السريع بيطلع من غير صوت. */
 __stg("فك صوت المصادر");try{await ensureClipAudio()}catch(e){}
 if(window.__EXPCANCEL){await exCancelRun(null);return null}
 const hasAudio=S.clips.some(c=>{
  if(c.type==="audio"||(c.type==="media"&&c.abuf&&!c.p.mute))return true;
  if(c.type==="studio"&&c.st&&c.st.tool){try{const t2=(window.STC&&STC.get)?STC.get(c.st.tool):null;return !!(t2&&typeof t2.audioTrack==="function")}catch(e){return false}}
  return false;
 });
 if(hasAudio)for(const [cn,ms] of (isW?[["opus","opus"]]:[["mp4a.40.2","aac"],["opus","opus"]])){try{if((await AudioEncoder.isConfigSupported({codec:cn,sampleRate:SR,numberOfChannels:2,bitrate:128000})).supported){acodec=[cn,ms];break}}catch(e){}}
 const mv=isW?{codec:codec.startsWith("vp09")?"V_VP9":"V_VP8",width:W,height:H,frameRate:fps}:{codec:(vc==="hevc"?"hevc":vc==="av1"?"av1":"avc"),width:W,height:H};
 const audioFallback=!isW&&!!acodec&&acodec[0]==="opus";
 const ma=acodec?{codec:isW?"A_OPUS":acodec[1],numberOfChannels:2,sampleRate:SR}:null;
 /* الهدف على القرص أول: الملف كله في الرام كان بيوقّع التصدير على المشاريع الكبيرة.
    لو مفيش هدف قرص، بنكتب MP4 مجزّأ (fragmented) بدل fastStart في الرام —
    يعني مفيش نسخة تانية للملف كله في الذاكرة، والملف يفضل صالح. */
 const dskT=isW?null:((await exStreamTarget("mp4"))||(await exDiskTarget("mp4")));
 if(window.__EXPCANCEL){await exCancelRun({dsk:dskT});return null}
 const muxer=isW
   ?new WebMMuxer.Muxer({target:new WebMMuxer.ArrayBufferTarget(),video:mv,...(ma?{audio:ma}:{})})
   :new Mp4Muxer.Muxer({target:(dskT?dskT.target:new Mp4Muxer.ArrayBufferTarget()),video:mv,...(ma?{audio:ma}:{}),
     fastStart:(dskT?false:"fragmented")});
 try{ if(window.EXPLOGPUSH) EXPLOGPUSH(dskT?"الكتابة على القرص مباشرة ("+dskT.name+")":"كتابة في الرام بنمط مجزّأ (مفيش هدف قرص)", dskT?"ok":"warn") }catch(e){}
 const bitrate=Math.round((S.w*S.h>1.5e6?10e6:6e6)*(window.QBR||1));
 const X={norm,mul,fps,W,H,t0,t1,ED,total,SR,isW,codec,acodec,audioFallback,muxer,dsk:dskT,i:0,TD:0,err:null,t00:performance.now(),paused:false,done:false,bitrate,mv,ma};
 try{X.mb=await mbPrep();if(X.mb)try{expProg("تسريع: فك مباشر بـmediabunny ("+X.mb.size+" مقطع)")}catch(e){}}catch(e){}
 X.ec=document.createElement("canvas");X.ec.width=W;X.ec.height=H;X.ex=X.ec.getContext("2d");
 X.ve=new VideoEncoder({output:(ch,m)=>{muxer.addVideoChunk(ch,m);if(window.EXPSAVE)try{EXPS.add(ch,m)}catch(e){}},error:e=>X.err=e});
 X.ve.configure({codec,width:W,height:H,bitrate,framerate:fps,hardwareAcceleration:VCHW?"prefer-hardware":"no-preference"});
 __stg("تجهيز جلسة الحفظ");try{await Promise.race([EXPS.begin({mul,fps,W,H,t0,t1,total,SR,isW,codec,acodec,bitrate,mv,ma,vc}),new Promise(r=>setTimeout(r,3000))])}catch(e){}
 S.clips.filter(c=>c.type==="media"&&c.el&&c.el.tagName==="VIDEO").forEach(c=>{try{c.el.pause()}catch(e){}});
 return X;
}
/* ===== فك الفيديو بـmediabunny بدل seek عنصر <video> =====
   القياس: 15.2 مللي/فريم مقابل 208 مللي في مسار seek. لو المكتبة مش موجودة أو فشلت، بنرجع للمسار القديم. */
async function mbPrep(){
 try{
  /* mediabunny 765KB — بنحمّله هنا أول ما نصدّر فعلاً، مش مع إقلاع البرنامج */
  if(!window.MB&&window.MBload){try{await window.MBload()}catch(e){}}
  if(!window.MB||!window.MB.Input||!window.MB.CanvasSink)return null;
  const map=new Map();
  for(const c of S.clips){
   if(c.type!=="media"||!c.el||c.el.tagName!=="VIDEO")continue;
   /* البلوب بيتحفظ على الكليب (خاصية غير قابلة للتسلسل) لأن fetch على blob: URL
      ممكن يفشل بعد أول تصدير، وساعتها إعادة التصدير بتقع على مسار الـseek البطيء. */
   let blob=c.file||c._blob||null;
   if(!blob){const u=c.el.currentSrc||c.el.src;if(!u)continue;
    try{blob=await (await fetch(u)).blob()}catch(e){continue}
    try{Object.defineProperty(c,"_blob",{value:blob,writable:true,configurable:true,enumerable:false})}catch(_){c._blob=blob}}
   const input=new window.MB.Input({source:new window.MB.BlobSource(blob),formats:window.MB.ALL_FORMATS});
   const track=await input.getPrimaryVideoTrack();
   if(!track)continue;
   const sink=new window.MB.CanvasSink(track);
   const from=Math.max(0,(c.p&&c.p.in)||0),to=from+Math.max(.1,c.dur||5);
   map.set(c.id,{input,track,sink,it:sink.canvases(from,to),last:null});
  }
  return map.size?map:null;
 }catch(e){try{console.warn("mbPrep failed",e)}catch(_){}return null}
}
/* سقف زمني لأي await ممكن يعلّق: بيرجّع العلامة بدل ما يفضل مستني للأبد */
function withT(p,ms,mark){let tm=null;return Promise.race([Promise.resolve(p),new Promise(r=>{tm=setTimeout(()=>r(mark),ms)})]).finally(()=>{try{clearTimeout(tm)}catch(e){}}) }
/* ===== حارس التعليق بعد بدء الفريمات =====
   لو مفيش فريم جديد اتكتب لمدة ١٥ ثانية، بنقول للمستخدم هو واقف فين بالظبط
   ونديله اختيارين: يستنى، أو نحوّل للمسار البرمجي. التصدير البطيء مش تعليق:
   الشرط إن رقم الفريم نفسه مااتغيّرش، مش إن الوقت عدّى. */
/* نبضة تقدّم لكل مرحلة في التصدير. الحارس بيقراها كل ثانية: أي مرحلة تعدّي
   ٢٠ ثانية من غير تحديث = وقفة حقيقية، مش تصدير بطيء. */
function expBeat(stage,detail){try{window.__EXPG={stage:String(stage||""),detail:String(detail||""),ts:performance.now()}}catch(e){}}
function expStageAr(n){
 var t=String(n||"");
 if(t.indexOf("video-flush")===0)return "إنهاء ترميز الفيديو";
 if(t.indexOf("audio")===0)return "ترميز الصوت";
 if(t.indexOf("muxer")===0)return "تجميع الملف";
 if(t.indexOf("disk")===0)return "الكتابة على القرص";
 if(t.indexOf("aac")===0)return "تحويل الصوت لـAAC";
 if(t.indexOf("save")===0)return "حفظ الملف";
 if(t.indexOf("clear-session")===0)return "تفريغ الجلسة";
 if(t.indexOf("frame-stall")===0||t.indexOf("frame-skipped")===0)return "الترميز";
 if(t==="done")return "تم";
 return t||"التصدير";
}
function expStallUI(show,frame,total,onWait,onSoft){
 let el=document.getElementById('expStall');
 if(!show){try{if(el)el.remove()}catch(e){};return}
 if(!el){
  el=document.createElement('div');el.id='expStall';
  el.style.cssText='position:fixed;top:16px;left:50%;transform:translateX(-50%);z-index:99999;width:min(520px,92vw);'
   +'background:#1b2130;border:1px solid #6b4a1f;border-radius:12px;padding:12px 14px;'
   +'box-shadow:0 10px 30px #000a;font:700 12.5px/1.6 Cairo,sans-serif;color:#ffe6b3;direction:rtl';
  document.body.appendChild(el);
 }
 el.innerHTML='';
 const t=document.createElement('div');
 var _stg=(window.__EXPG&&window.__EXPG.stage)||'الترميز';
 var _ar=function(n){return String(n).replace(/[0-9]/g,function(d){return '٠١٢٣٤٥٦٧٨٩'[+d]})};
 if(/الترميز/.test(_stg)){
  t.textContent='التصدير واقف عند فريم '+_ar(frame)+' من '+_ar(total)+'، مفيش تقدّم من ٢٠ ثانية.';
 }else{
  t.textContent='التصدير واقف في '+_stg+'، مفيش تقدّم من ٢٠ ثانية.';
 }
 el.appendChild(t);
 const row=document.createElement('div');row.style.cssText='display:flex;gap:8px;margin-top:10px';
 const mk=(label,bg,fg,fn)=>{const b=document.createElement('button');b.type='button';b.textContent=label;
  b.style.cssText='flex:1;padding:8px 10px;border-radius:9px;border:1px solid #3a4152;background:'+bg+';color:'+fg+';font:800 12px Cairo,sans-serif;cursor:pointer';
  b.onclick=fn;return b};
 row.appendChild(mk('استنى شوية','#22242b','#cfd3da',()=>{try{onWait&&onWait()}catch(e){}}));
 row.appendChild(mk('كمّل بترميز أبطأ','#2a3f63','#dce9ff',()=>{try{onSoft&&onSoft()}catch(e){}}));
 el.appendChild(row);
 return el;
}

async function expRun(X){
 const b=$("#bExp"),fps=X.fps,W=X.W,H=X.H,t0=X.t0,total=X.total;
 /* ساعة التقدير بتبدأ من أول فريم، مش من أول التصدير: التهيئة (فحص المشفّر + فك
    الصوت + تجهيز الحفظ) كانت بتتحسب كأنها زمن فريم واحد، فالتقدير عند فريم ١٣ من
    ١١٤٠٠ كان بيقول «فاضل ١٧ ساعة» والحقيقة ٢٣ دقيقة. */
 X.paused=false;window.__EXPPAUSE=false;if(!X.t00)X.t00=performance.now();if(!X.tf0)X.tf0=performance.now();expBarSet(0);
 /* جسر ffmpeg الحقيقي (نسخة ويندوز) — بنستخدمه في الإنهاء والحفظ */
 const __tcN=(window.montageNative&&window.montageNative.tc&&(typeof window.montageNative.tc.run==="function"||typeof window.montageNative.tc.runFile==="function"||typeof window.montageNative.tc.writeTemp==="function"))?window.montageNative.tc:null;
 /* حارس التعليق بيشتغل على مؤقّت مش جوه الحلقة: لو المشفّر علّق جوه await،
    الحلقة نفسها متجمّدة ومش هتوصل لأي فحص جواها. المؤقّت بيشتغل برّه الحلقة
    فبيقدر يقول للمستخدم إنه واقف عند فريم كذا، ويديله اختيارين. */
 X.__lt=performance.now();X.__stallUI=0;
 try{clearInterval(X.__stallTimer)}catch(e){}
 X.__stallTimer=setInterval(function(){
  try{
   if(X.done||!window.__EXPORTING||window.__EXPPAUSE||X.paused){clearInterval(X.__stallTimer);return}
   if(X.__stallUI)return;
   var _st=(window.__EXPG||{});var _last=Math.max(X.__lt||0,_st.ts||0);
   if((performance.now()-(_last||performance.now()))<=20000)return;
   /* قبل أي فريم: السكوت ممنوع. لو مفيش ولا فريم اتطلب في ٤٠ ثانية، السبب بيتكتب في
      نافذة الخطأ مع المرحلة، وفيه زرار «سيبه يكمّل» لو الجهاز بطيء بس مش واقف. */
   if(X.i===0&&!X.__ffFail){
    X.__ffFail=1;
    const st=(()=>{try{return window.__EXPSTAGE||window.__stage||"بداية الترميز"}catch(_){return "بداية الترميز"}})();
    const e=new Error("التصدير ما طلعش ولا فريم في ٤٠ ثانية — واقف عند مرحلة: "+st+(X.isW?" — ترميز VP9 محتاج دعم على الجهاز، جرّب MP4 (H.264)":""));
    X.err=e;try{expFail(e)}catch(_){}
    try{const b=document.createElement("button");b.type="button";b.className="ds-btn gh";b.style.cssText="margin-top:8px";b.textContent="سيبه يكمّل";
     b.onclick=function(){try{EXPUI.err.classList.add("hide");EXPUI.err.style.display="none"}catch(_){}X.err=null;X.__ffFail=2;X.__lt=performance.now();b.remove()};
     (EXPUI.el||document.body).appendChild(b)}catch(_){}
    return;
   }
   X.__stallUI=1;window.__EXPSTALL=1;
   try{expStage("frame-stall "+(X.i+1))}catch(e){}
   try{expLog("stall","frame "+(X.i+1)+" of "+X.total+" — no new frame for 15s")}catch(e){}
   expStallUI(true,X.i+1,X.total,
    function(){X.__stallUI=0;X.__lt=performance.now();try{expStallUI(false)}catch(e){}},
    function(){window.__forceSoftEnc=1;window.__ENCSTALL=X.i+1;X.__softSwitch=1;try{expStallUI(false)}catch(e){}});
  }catch(e){}
 },1000);
 const vids=()=>S.clips.filter(c=>c.type==="media"&&c.el&&c.el.tagName==="VIDEO");
 for(;X.i<total;X.i++){
  const __now=performance.now();
  /* فشل الكتابة على القرص = مفيش ملف هيتحفظ، فمفيش فايدة نكمّل فريمات. قبل كده
     التصدير كان بيكمّل المشروع كله (٣٥ ثانية في مشروع ٤٠ ثانية) وبعدين يفشل برسالة
     عامة من غير السبب الحقيقي. */
  if(X.dsk&&X.dsk.failed)throw new Error("الكتابة على القرص فشلت عند فريم "+(X.i+1)+" من "+total+": "+X.dsk.failed);
  if(X.__li!==X.i){X.__li=X.i;X.__lt=__now}
  else if(__now-(X.__lt||__now)>45000)throw new Error("التصدير واقف من غير تقدّم عند فريم "+(X.i+1)+" من "+total+" — غالبًا الذاكرة أو الترميز على الجهاز ده. جرّب تقليل جودة التصدير أو مدة أقصر");
  if(window.__EXPCANCEL){try{clearInterval(X.__stallTimer);expStallUI(false)}catch(e){};return await exCancelRun(X)}
  if(window.__EXPPAUSE){X.paused=true;window.__EXPPAUSE=false;b.textContent="تصدير فيديو";
   try{await X.ve.flush()}catch(e){}
   try{await EXPS.flush();await EXPS.setI(X.i)}catch(e){}
   try{X.ve.close()}catch(e){}
   X.done=true;EXPPAUSED={norm:X.norm,i:X.i,total:X.total};
   expProg("⏸ وقف عند فريم "+(X.i+1)+" / "+total+" — محفوظ على الجهاز: «ابدأ التصدير» يكمّل من نفس الفريم حتى بعد إعادة تحميل الصفحة");try{clearInterval(X.__stallTimer);expStallUI(false)}catch(e){}return "paused"}
  /* نقطة استرجاع كل ثانية: قبل كده مكان الفريم كان بيتحفظ بس عند الوقف اليدوي،
     فقفل التاب أو انهيار المتصفح كان بيضيّع الجلسة كلها والتصدير يبدأ من الأول.
     دلوقتي بنحفظ رقم الفريم والفريمات المضغوطة كل ثانية، فالاستكمال يشتغل بعد reload. */
  if(!X.__ckBusy&&(!X.__ckT||__now-X.__ckT>1000)){X.__ckT=__now;X.__ckBusy=1;
   (async()=>{try{await EXPS.flush();await EXPS.setI(X.i)}catch(e){}finally{X.__ckBusy=0}})()}
  const i=X.i,t=t0+i/fps;S.t=t;
  let kf=(i%(fps*2)===0);if(X.forceKey){kf=true;X.forceKey=false}
  const __swapped=[];
  for(const c of vids()){if(t<c.start||t>=c.start+c.dur)continue;const v=c.el,sp=c.p.speed||1,want=c.p.rev?(c.p.in||0)+Math.max(0,c.dur-(t-c.start))*sp:(t-c.start)*sp+(c.p.in||0);
   if(X.mb&&X.mb.get(c.id)){
    try{const st=X.mb.get(c.id);
     /* اختيار الفريم: الفريم اللي *بيحتوي* الزمن (آخر فريم بدايته <= want) زي المعاينة
        بالظبط. قبل كده كنا بناخد أول فريم بدايته >= want، فالتصدير كان بيطلع فريم
        متأخر (٤٠ مللي عند 25fps) عند أي زمن مش واقع على حدود فريم. الفريم اللي بيعدّي
        الزمن بنحتفظ بيه للفريم الجاي بدل ما نرميه. */
     if(st.pending&&st.pending.timestamp<=want+0.001){st.last=st.pending;st.pending=null}
     while(!st.last||st.last.timestamp<want-0.001){
      /* سقف على فك الفريم: لو المفكّك علّق (ملف كبير على قرص بطيء أو مقبض اتقفل)
         ما نستناش للأبد — بنشيل الكليب من مسار mediabunny ونكمّل بمسار الـseek. */
      const n=await withT(st.it.next(),20000,"__DECSTALL");
      if(n==="__DECSTALL"){try{X.mb.delete(c.id)}catch(e){};try{console.log("[exp] decode stall clip "+c.id+" -> seek path")}catch(e){};break}
      if(!n||n.done)break;
      if(n.value.timestamp>want+0.001){st.pending=n.value;break}
      st.last=n.value;
     }
     if(st.last&&st.last.canvas){__swapped.push([c,v]);c.el=st.last.canvas;continue}
    }catch(e){}
   }
   /* مصدر تالف أو اتمسح بعد الاستيراد: مسار الـseek كان بيستنى الـtimeout ١٥٠٠ مللي كل
      فريم، فتصدير ٦٠٠ فريم يقعد ١٥ دقيقة من غير أي رسالة، وفي الآخر فيديو أسود مع «تم ✔».
      اتقاس: ١٥٤٥ مللي/فريم مقابل ٣٢ في مشروع سليم. لو العنصر مش قادر يقرا (error أو مفيش
      مدة) بنعديه فورًا، والملخص بيقول إن الميديا دي كانت ناقصة. */
   if(v.error||(!(v.duration>0)&&v.readyState===0&&v.networkState===3)){try{X.miss=X.miss||{};X.miss[c.id]=c.mediaName||c.name||"ميديا"}catch(_){};continue}
   /* أول فريم (i===0): العنصر بيكون عند 0 من غير فريم مفكوك، فالرسم بيطلع أسود. بنستنى
      loadeddata وبعدها بنعمل seek قسري 1 مللي عشان الفريم يتفكّ فعلاً قبل draw. */
   if(i===0&&v.readyState<2){await new Promise(r=>{let d=false;const f=()=>{if(!d){d=true;v.removeEventListener("loadeddata",f);r()}};v.addEventListener("loadeddata",f);setTimeout(f,1500)})}
   /* الهدف لازم يقع جوّه الفريم مش على حدّه بالظبط: الـseek على الـPTS بالملي بيرجع الفريم اللي قبله
      في فريم من كل تلاتة، وبعدها قفزة فريمين — قياس على ٣ ثواني/٣٠fps: ٩٠ فريم خارج = ٦١ فريم
      مصدر بس (تكرار ٢٩ مرة). إزاحة ١ مللي جوه الفريم (نفس اللي كانت بتتعمل للفريم الأول بس)
      بتخلي كل فريم مصدر يتعرض مرة واحدة وبالترتيب. */
   const seekT=want+1e-3;
   if(Math.abs(v.currentTime-seekT)>.0005||(i===0&&v.currentTime<.001)){await new Promise(r=>{let d=false;const f=()=>{if(!d){d=true;v.removeEventListener("seeked",f);r()}};v.addEventListener("seeked",f);v.currentTime=seekT;setTimeout(f,1500)})}}
  if(window.STC_CARD_PRIME){await withT(window.STC_CARD_PRIME(t),20000,null)}
  /* فريم مقاوم للفشل: بنحاول 3 مرات بتأخير متزايد، ولو فشل برضه بنتخطاه ونسجّله
     بدل ما التصدير كله يقع. الفريم المتخطّى بيتسجل في __EXPSKIP وفي ملخص التصدير. */
  let __fok=false,__ferr=null;
  for(let __ft=0;__ft<3&&!__fok;__ft++){
   try{
    if(__ft){await new Promise(r=>setTimeout(r,150*__ft));try{X.err=null}catch(e){}}
    const td0=performance.now();draw(X.ex,t,W,H,1,{});X.TD+=performance.now()-td0;
    for(const pr of __swapped){try{pr[0].el=pr[1]}catch(e){}}
    let fr=null;
    try{fr=new VideoFrame(X.ec,{timestamp:Math.round(i*1e6/fps),duration:Math.round(1e6/fps)});X.ve.encode(fr,{keyFrame:kf||__ft>0})}
    finally{try{if(fr)fr.close()}catch(e){}}
    /* الطابور ما ينفعش يستنى للأبد: مشفّر معلّق (درايفر NVENC/QSV/AMF على ويندوز)
       كان بيخلي الحلقة واقفة عند فريم واحد للأبد من غير أي رسالة، و«إلغاء» ما كانش
       بيشتغل لأنه بيتفحص برّه الحلقة دي. دلوقتي: إلغاء + خطأ المشفّر + سقف ١٥ ثانية
       وبعدها إعادة تصدير تلقائية بالمشفّر البرمجي. */
    let __wq=0;
    while(X.ve.encodeQueueSize>6){
     if(window.__EXPCANCEL)return await exCancelRun(X);
     if(X.err){const _e=X.err;X.err=null;throw _e}
     if(++__wq>7500){window.__ENCSTALL=i+1;throw new Error("__ENCSTALL")}
     await new Promise(r=>setTimeout(r,2))
    }
    if(X.err){const e=X.err;X.err=null;throw e}
    __fok=true;
   }catch(e){/* تعليق المشفّر مش فريم بايظ: ما يتغطاش بإعادة المحاولة، لازم يطلع برّه */if(String((e&&e.message)||e)==="__ENCSTALL")throw e;__ferr=e}
  }
  if(!__fok){
   X.skipped=(X.skipped||0)+1;
   try{(window.__EXPSKIP=window.__EXPSKIP||[]).push({frame:i,err:String((__ferr&&__ferr.message)||__ferr)})}catch(_){}
   expStage("frame-skipped "+i);
   if(X.skipped>Math.max(5,Math.floor(total*.1)))throw new Error("التصدير فشل في "+X.skipped+" فريم من "+total+" — آخر خطأ: "+String((__ferr&&__ferr.message)||__ferr));
  }
  if(i%3===0||i===total-1){const e2=expEta(i+1,total,X.tf0||X.t00);expBarSet((i+1)/total);
   expProg("فريم "+(i+1)+" / "+total+" • "+Math.round((i+1)/total*100)+"% • فاضل ≈ "+expFmtT(e2.left)+" • "+Math.round(e2.per)+" مللي/فريم")}
  /* نفسح مهمة واحدة لكل فريم بدل كل 6 فريمات: الترميز مش محتاج التزامن ده،
     والفريم الواحد تحت 50 مللي، فمفيش مهمة طويلة تجمّد الواجهة */
  /* اختبار التعليق: بيتفعّل بـwindow.__EXPTESTSTALL — بيجمّد الحلقة عند فريم ٣ */
  if(window.__EXPTESTSTALL&&X.i===3&&!X.__tstalled){X.__tstalled=1;await new Promise(r=>setTimeout(r,60000))}
  if(X.__softSwitch)throw new Error("__ENCSTALL");
  try{expBeat('الترميز','فريم '+(X.i+1)+' من '+total)}catch(e){}
  await new Promise(r=>setTimeout(r,0))
 }
 /* ==== خطوات الإنهاء بتتكتب بزمنها في سجل التصدير ====
    التصدير الطويل كان بيقف بعد «تحويل الصوت لـAAC 100%» من غير رسالة، وما كانش
    في اللوج أي سطر يقول هو وقف في أي خطوة. دلوقتي كل خطوة إنهاء بتكتب سطر بزمنها. */
 const __ft0=performance.now();
 const __fin=(s)=>{try{expStage("finalize:"+s);if(window.EXPLOGPUSH)EXPLOGPUSH("إنهاء ["+((performance.now()-__ft0)/1000).toFixed(1)+"ث]: "+s,"info")}catch(e){}};
 __fin("flush-video:start");await X.ve.flush();__fin("flush-video:done");
 b.textContent="تجهيز الصوت…";
 if(X.acodec){const ae=new AudioEncoder({output:(ch,m)=>{try{if(X.muxer)X.muxer.addAudioChunk(ch,m)}catch(_e){}},error:e=>X.err=e});
  ae.configure({codec:X.acodec[0],sampleRate:X.SR,numberOfChannels:2,bitrate:128000});
  /* صوت متدفق: بنرسم ونرمّز نوافذ ٢٠ ثانية ونحررها على طول، بدل ما نبني بافر المشروع كله في الرام */
  const WIN=20,CH=4800;let aDone=0;
  for(let w=0;w<X.ED-0.001;w+=WIN){
   if(window.__EXPCANCEL)return await exCancelRun(X);
   const len=Math.min(WIN,X.ED-w);
   let ab=null;for(let at=0;at<2&&!ab;at++){try{ab=await renderAudioOffline(len,X.SR,t0+w)}catch(e){if(at===1){try{(window.__EXPSKIP=window.__EXPSKIP||[]).push({audioWindow:w,err:String((e&&e.message)||e)})}catch(_){}}}}
   /* نافذة من غير أي صوت (مثلاً كليب أداة استوديو مفيهوش صوت في الجزء ده) كانت
      بترجّع null فالتصدير يقع بـ getChannelData of null. بنكتب صمت بدالها. */
   if(!ab||!ab.length){try{ab=new AudioBuffer({length:Math.max(1,Math.round(len*X.SR)),sampleRate:X.SR,numberOfChannels:2})}catch(e){ab=null}}
   if(!ab){await new Promise(r=>setTimeout(r,0));continue}
   const L=ab.getChannelData(0),R=ab.numberOfChannels>1?ab.getChannelData(1):L;
   for(let o=0;o<ab.length;o+=CH){
    const n=Math.min(CH,ab.length-o),d=new Float32Array(n*2);
    d.set(L.subarray(o,o+n),0);d.set(R.subarray(o,o+n),n);
    const ad=new AudioData({format:"f32-planar",sampleRate:X.SR,numberOfFrames:n,numberOfChannels:2,timestamp:Math.round((w*X.SR+o)/X.SR*1e6),data:d});
    ae.encode(ad);ad.close();
    while(ae.encodeQueueSize>16)await new Promise(r=>setTimeout(r,2));
   }
   aDone+=len;expStage("audio "+Math.round(aDone)+"/"+Math.round(X.ED));expProg("صوت "+Math.round(aDone)+" / "+Math.round(X.ED)+" ث");
   await new Promise(r=>setTimeout(r,0));
  }
  __fin("flush-audio:start");await ae.flush();__fin("flush-audio:done")}
 /* لازم نستنى الـfinalize: مع هدف قرص متدفق الشظايا بتتكتب بشكل غير متزامن،
    فإقفال الملف قبل ما الـpromise تحل كان بيطلع ملف ٠ بايت. */
 __fin("muxer:start");await withT(Promise.resolve(X.muxer.finalize()),120000,null);__fin("muxer:done");
 if(window.__EXPCANCEL)return await exCancelRun(X);
 let blob=null;
 let __diskPath=null,__diskBytes=0;
 if(X.dsk){try{__fin("disk:start");const __out=await X.dsk.done();__fin("disk:done");
   if(__out&&__out.path&&__out.size!=null){__diskPath=__out.path;__diskBytes=__out.size;expProg("اتكتب على القرص: "+(Math.round(__diskBytes/104857.6)/10+" ميجا"))}
   else{blob=__out;expProg("اتكتب على القرص: "+(blob&&blob.size?(Math.round(blob.size/104857.6)/10+" ميجا"):""))}
  }catch(e){__fin("disk:failed");try{if(X.dsk&&X.dsk.abort)await X.dsk.abort()}catch(_){}blob=null;__diskPath=null;
   /* الكتابة على القرص فشلت: الملف المؤقت اتمسح، ومفيش نسخة في الرام نكمّل بيها */
   if(!(X.muxer&&X.muxer.target&&X.muxer.target.buffer))throw new Error("الكتابة على القرص فشلت — التصدير اتلغى ومفيش ملف اتحفظ"+(e&&(e.message||e)?(" ("+String(e.message||e)+")"):""));
   try{console.warn("dsk done",e)}catch(_){}}}
 if(!blob&&!__diskPath)blob=new Blob([X.muxer.target.buffer],{type:X.isW?"video/webm":"video/mp4"});
 const __outSize=()=>__diskPath?(__diskBytes||0):(blob?blob.size:0);
 /* ==== الصوت المتوافق: AAC مطلوب، والتصدير ما يقفش أبدًا ====
    الترتيب: (١) على ويندوز/إلكترون بنستخدم ffmpeg الحقيقي في الـmain process —
    مش wasm، فمفيش تحميل الملف في رام الصفحة. (٢) في المتصفح wasm للملفات الصغيرة
    بس. (٣) لو الاتنين مش متاحين، الملف بيتحفظ زي ما هو بصوت Opus والملخص بيقولها
    صريحة. الحفظ أهم من التحويل. */
 if(!X.isW&&X.audioFallback&&window.EXPCOMPAT!==false&&window.EXPCOMPAT!==0){
  try{
   b.textContent="تحويل الصوت لـ AAC…";
   expProg("الصوت اتسجل Opus — بنحوّله لـAAC عشان يبقى متوافق مع كل البرامج…");
   __fin("aac:start");
   let __aacDone=false;
   const __ramMB=((navigator&&navigator.deviceMemory)||4)*1024;
   const __aacCapMB=Math.max(100,Math.min(300,Math.round(__ramMB*0.075)));
   /* (١) ffmpeg الحقيقي (نسخة ويندوز) — نتأكد إنه موجود فعلًا قبل ما نبني عليه */
   const __tc=__tcN;
   if(__tc){
    try{
     let hasFF=true;
     try{const inf=await withT(__tc.info(),4000,null);hasFF=!!(inf&&inf.has)}catch(e){hasFF=false}
     if(hasFF){
      __fin("aac:native:start");
      const __args=["-y","-i","{in}","-c:v","copy","-c:a","aac","-b:a","192k","-movflags","+faststart","{out}"];
      let r=null;
      if(__diskPath&&typeof __tc.runFile==="function"){
       /* الملف أصلًا على القرص: ffmpeg بيشتغل عليه في مكانه، مفيش بايتات في الصفحة */
       r=await withT(__tc.runFile({inPath:__diskPath,outExt:"mp4",dur:X.ED,args:__args}),600000,"__AACTO");
       if(r&&r!=="__AACTO"&&r.ok&&r.path){X.__aacOutPath=r.path;X.__aacOutBytes=r.bytes||0;try{if(typeof __tc.dropPath==="function")await __tc.dropPath({path:__diskPath})}catch(_){}}
       __fin("aac:native:file "+(X.__aacOutPath?"ok":("failed "+String((r&&r.err)||"no path"))));
      }else if(typeof __tc.writeTemp==="function"&&typeof __tc.runFile==="function"){
       /* بايتات مرة واحدة للقرص، وبعدها ffmpeg بيشتغل على مسار: الناتج ما بيرجعش
          للصفحة أصلًا (قبل كده كان رايح وجاي = ~١ جيجا نسخ لملف ٥٠٠ ميجا). */
       const tmp=await withT(__tc.writeTemp({data:new Uint8Array(await blob.arrayBuffer()),ext:"mp4"}),300000,"__AACTO");
       if(tmp&&tmp!=="__AACTO"&&tmp.ok&&tmp.path){
        r=await withT(__tc.runFile({inPath:tmp.path,outExt:"mp4",dur:X.ED,args:__args}),600000,"__AACTO");
        if(r&&r!=="__AACTO"&&r.ok&&r.path){X.__aacOutPath=r.path;X.__aacOutBytes=r.bytes||0}
       }
       __fin("aac:native:file "+(X.__aacOutPath?"ok":("failed "+String((r&&r.err)||(tmp&&tmp.err)||"no path"))));
      }else{
       const __src=new Uint8Array(await blob.arrayBuffer());
       r=await withT(__tc.run({data:__src,ext:"mp4",outExt:"mp4",keep:false,args:__args}),600000,"__AACTO");
      }
      if(X.__aacOutPath||(r&&r!=="__AACTO"&&r.ok&&r.data&&r.data.length>1024)){
       if(!X.__aacOutPath)blob=new Blob([r.data],{type:"video/mp4"});
       X.acodec=["mp4a.40.2","aac"];X.audioFallback=false;X.aacFixed=true;__aacDone=true;
       __fin("aac:native:done");
      }else if(!X.__aacOutPath) __fin("aac:native:failed "+(r==="__AACTO"?"timeout":String((r&&r.err)||"no data")));
     }else __fin("aac:native:no-ffmpeg");
    }catch(e){__fin("aac:native:error");try{console.warn("aac native",e)}catch(_){}}
   }
   /* (٢) المتصفح: wasm — للملفات اللي تتحمل رام الجهاز بس */
   if(!__aacDone&&blob&&window.REMUX&&window.REMUX.aacFix&&blob.size<=__aacCapMB*1048576){
    const fx=await withT(window.REMUX.aacFix(blob),120000,"__AACTO");
    if(fx==="__AACTO"){__fin("aac:wasm:timeout")}
    else{__fin("aac:wasm:done");if(fx&&fx.size>1024){blob=fx;X.acodec=["mp4a.40.2","aac"];X.audioFallback=false;X.aacFixed=true;__aacDone=true}}
   }else if(!__aacDone){
    __fin("aac:wasm:skip "+(blob?("size "+(Math.round(blob.size/1048576))+"MB"):"no blob (file on disk)"));
   }
   /* (٣) مفيش تحويل: بنكمّل بالملف زي ما هو ونقولها صريحة */
   if(!__aacDone){X.aacSkipped=1;__fin("aac:skipped");try{toast("الملف اتحفظ بصوت Opus — تحويل الصوت لـAAC ما اتمشّ")}catch(_){}}
  }catch(e){__fin("aac:failed");try{console.warn("aacFix",e)}catch(_){}}
  b.textContent="تصدير فيديو";
 }
 if(window.__EXPCANCEL)return await exCancelRun(X);
 __fin("save:start");
 if(X.dsk&&X.dsk.direct){window.__lastFileName=X.dsk.name;expProg("اتحفظ: "+X.dsk.name);try{window.__lastBlobURL=null}catch(_){}}
 else if((X.__aacOutPath||__diskPath)&&__tcN&&typeof __tcN.savePath==="function"){
  /* الحفظ من مسار لمسار: البايتات ما بترجعش للصفحة */
  const __nm=(typeof autoName==="function"?autoName(X.isW?"webm":"mp4"):("goby-"+Date.now()+".mp4"));
  const sv=await withT(__tcN.savePath({srcPath:X.__aacOutPath||__diskPath,name:__nm}),300000,null);
  if(sv&&sv.ok){window.__lastFileName=__nm;if(sv.bytes!=null)__diskBytes=sv.bytes;expProg("اتحفظ: "+(sv.path||""));
   try{if(__diskPath&&typeof __tcN.dropPath==="function")await __tcN.dropPath({path:__diskPath})}catch(_){}}
  else{__fin("save:path-failed");if(!blob)throw new Error("الحفظ اتلغى — مفيش ملف اتحفظ");await deliverBlob(blob,X.isW?"webm":"mp4")}
 }
 else{await deliverBlob(blob,X.isW?"webm":"mp4")}
 __fin("save:done");
 expBarSet(1);S.t=0;req();
 const secs=(performance.now()-X.t00)/1000;
 window.__lastExport={hw:VCHW,hwName:VCHWN,secs,dur:X.ED,frames:total,fps,mul:X.mul,t0,t1:X.t1,bytes:__outSize(),codec:X.codec,audio:X.acodec?X.acodec[1]:"none",drawSecs:X.TD/1000,resumed:!!X.resumed};
 b.textContent="تصدير فيديو";
 {const expF=Math.max(1,Math.floor(X.ED*fps)),okF=total===expF,okA=!!X.acodec,okB=__outSize()>1024;
  let __missN=0;try{__missN=Object.keys(X.miss||{}).length}catch(_){}
  let sc=(__missN?"⚠️ ميديا ناقصة: "+Object.values(X.miss).slice(0,3).join("، ")+(__missN>3?" و"+(__missN-3)+" غيرها":"")+" — الأجزاء دي طلعت سودة • ":"")+(X.skipped?"⚠️ اتخطّى "+X.skipped+" فريم (مسجّلين في __EXPSKIP) • ":"")+(okF?"الفريمات مطابقة ("+total+" = "+expF+") ✅":"الفريمات مختلفة ("+total+" ≠ "+expF+") ⚠️")+" • "+(okA?"الصوت داخل التصدير ✅":"مفيش صوت في المشروع")+" • "+(okB?"الحجم سليم ✅":"الحجم مشكوك ⚠️");
  if(X.aacFixed)sc+=" • الصوت اتحوّل لـ AAC بعد التصدير ✅";
  if(X.aacSkipped)sc+=" • ⚠️ تحويل الصوت لـAAC اتخطّى (الملف أكبر من اللي يتحمله التحويل داخل المتصفح) — الصوت Opus جوه MP4";
  if(X.audioFallback)sc+=" • ⚠️ الصوت اتسجل Opus جوه MP4 لأن المتصفح مش بيدعم AAC — بعض البرامج (بريمير، مشغلات ويندوز القديمة) ممكن متقراش الصوت. لو حصل، صدّر WebM أو جرّب على نسخة الويندوز.";
  try{sc+=" • الترميز: "+(VCHWN||"—")}catch(_){}
  expSummary((X.isW?"فيديو WebM ("+(X.codec.startsWith("vp09")?"VP9":"VP8")+" + Opus)":"فيديو "+(X.isW?"":"MP4/")+((VC_NAMES[(X.norm&&X.norm.vc)||"avc"]||"H.264")+" + AAC"))+(t0>0||X.ED<S.dur-.01?" — جزء "+t0.toFixed(1)+"→"+X.t1.toFixed(1)+" ث":""),{frames:total,fps,W,H,dur:X.ED,secs,bytes:__outSize(),audio:X.acodec?X.acodec[1]:"لا",sc})}
 toast("تم التصدير في "+secs.toFixed(1)+" ث لفيديو "+X.ED+" ث ("+(X.ED/secs).toFixed(1)+"x)");
 X.done=true;EXPSESS=null;EXPPAUSED=null;__fin("clear-session:start");try{await EXPS.clear()}catch(e){};__fin("clear-session:done");__fin("done");return true;
}
/* استكمال تصدير متوقف من الفريمات المحفوظة (نفس الصفحة أو بعد إعادة تحميل) */
async function expResume(){
 let rec=null;try{rec=await EXPS.load()}catch(e){}
 if(!rec||!rec.params)return false;
 const st=rec.params,fps=st.fps,W=st.W,H=st.H,t0=st.t0,t1=st.t1,total=st.total,isW=!!st.isW,codec=st.codec,acodec=st.acodec||null,SR=st.SR||48000;
 if(!(rec.i>0)||rec.i>=total)return false;
 if(!st.mv)return false;
 pause();
 const dsk0=(!isW)?await exDiskTarget("mp4"):null;
 const muxer=isW?new WebMMuxer.Muxer({target:new WebMMuxer.ArrayBufferTarget(),video:st.mv,...(st.ma?{audio:st.ma}:{})}):new Mp4Muxer.Muxer({target:(dsk0?dsk0.target:new Mp4Muxer.ArrayBufferTarget()),video:st.mv,...(st.ma?{audio:st.ma}:{}),fastStart:"in-memory"});
 const X={norm:{mul:st.mul,container:isW?"webm":"mp4",vc:st.vc||"avc",t0,t1},mul:st.mul,fps,W,H,t0,t1,ED:t1-t0,total,SR,isW,codec,acodec,muxer,i:rec.i,TD:0,err:null,t00:performance.now(),paused:false,done:false,resumed:true,bitrate:st.bitrate,mv:st.mv,ma:st.ma,forceKey:true,dsk:dsk0};
 X.ec=document.createElement("canvas");X.ec.width=W;X.ec.height=H;X.ex=X.ec.getContext("2d");
 X.ve=new VideoEncoder({output:(ch,m)=>{muxer.addVideoChunk(ch,m);try{EXPS.add(ch,m)}catch(e){}},error:e=>X.err=e});
 X.ve.configure({codec,width:W,height:H,bitrate:st.bitrate||6e6,framerate:fps,hardwareAcceleration:VCHW?"prefer-hardware":"no-preference"});
 let replayed=0;
 for(const c of rec.chunks){try{const ch=new EncodedVideoChunk({type:c.t,timestamp:c.ts,duration:c.d,data:c.data});muxer.addVideoChunk(ch,c.first?{decoderConfig:c.first}:undefined);replayed++}catch(e){}}
 try{await EXPS.rebegin(rec.i)}catch(e){}
 S.clips.filter(c=>c.type==="media"&&c.el&&c.el.tagName==="VIDEO").forEach(c=>{try{c.el.pause()}catch(e){}});
 window.__EXPORTING=1;
 try{const r=await expRun(X);window.__lastResume={from:rec.i,replayed,total};return r}
 catch(e){expFail(e);return false}
 finally{window.__EXPORTING=0;req()}
}
$("#bExp").onclick=()=>expDialog();
/* زر استوديو الموشن والـ3D */
try{if(!document.getElementById("bStudio")){const top=document.getElementById("top");
 const sb=document.createElement("button");sb.id="bStudio";sb.className="ib";
 sb.innerHTML=ICON("fx",20)+"<span>استوديو</span>";
 sb.dataset.tip="استوديو الموشن جرافيك والـ3D";sb.title=sb.dataset.tip;
 sb.onclick=()=>{try{if(window.STU)STU.open();else toast("الاستوديو لسه بيحمّل")}catch(e){toast("مش قادر أفتح الاستوديو")}};
 const mb=document.createElement("button");mb.id="bMix";mb.className="ib";
 mb.innerHTML=ICON("aud",20)+"<span>ميكسر</span>";mb.dataset.tip="ميكسر الصوت — فيدر وعدّاد لكل مسار";mb.title=mb.dataset.tip;
 mb.onclick=()=>{try{audOpen()}catch(e){toast("الميكسر مش جاهز")}};
 if(top)top.insertBefore(mb,top.firstChild);
 if(top)top.insertBefore(sb,top.firstChild)}}catch(e){}
try{MODS.register("studio",{label:"استوديو",wake:()=>{},sleep:()=>{if(window.STU&&STU.open_)STU.close()}})}catch(e){}
if(FASTOK){const x=$("#bExp2");x.style.display="";x.onclick=()=>slowExport()}
// ================= EXPORT PANEL (frame-stepped) =================
let EXPUI=null;
function expProg(t){if(EXPUI&&EXPUI.st){EXPUI.st.textContent=t}else{const b=$("#bExp");if(b)b.textContent=t}}
function expStage(n){try{localStorage.setItem("goby.expstage",n+" @"+Date.now());window.__stage=n}catch(_){}try{expBeat(expStageAr(n),String(n||""))}catch(_){}}
function expBarSet(p){try{const w=document.getElementById("exPW"),b=document.getElementById("exPB");if(!w||!b)return;if(p==null){w.style.display="none";b.style.width="0%";return}w.style.display="";b.style.width=(Math.max(0,Math.min(1,p))*100).toFixed(1)+"%"}catch(e){}}
function expFmtT(sec){sec=Math.max(0,Math.round(sec));if(sec<60)return sec+" ث";const m=Math.floor(sec/60),r=sec%60;if(m<60)return m+" د"+(r?" "+r+" ث":"");const h=Math.floor(m/60);return h+" س "+(m%60)+" د"}
function expEta(done,total,t00){const el=Math.max(.001,(performance.now()-t00)/1000),rate=el/Math.max(1,done),per=rate*1000;
 /* الرقم من التصدير الحالي بس. قبل كده كان متوسط متحرك مع تصديرات سابقة (٠٫٧ قديم + ٠٫٣ جديد)،
    فتصدير بطيء كان بيورّث رقم سريع من تصدير قديم والواجهة تقول «فاضل ٢٢ ث» وهو محتاج عشر دقايق. */
 window.__EXRATE=per;try{window.__EXRATE_RES=S.w*S.h}catch(e){}
 return {left:rate*(total-done),per:per}}
function expSummary(kind,d){
 const expTxt=(d.dur*d.fps).toFixed(0);
 let s=d.frames?("خلص: "+kind+" • "+d.frames+" فريم • "+d.fps+" fps • "+d.W+"×"+d.H+" • "+d.dur.toFixed(2)+" ث • "+Math.round(d.bytes/1024)+"KB • الوقت "+(d.secs||0).toFixed(1)+" ث\nالمتوقع = "+d.dur.toFixed(2)+" × "+d.fps+" = "+expTxt+" فريم — المحسوب فعليًا: "+d.frames):("خلص: "+kind+" • "+d.dur.toFixed(2)+" ث • "+Math.round(d.bytes/1024)+"KB • 48kHz استيريو 16-bit");
 if(d.sc)s+="\nفحص الناتج: "+d.sc;
 if(EXPUI&&EXPUI.sum){EXPUI.sum.textContent=s;EXPUI.sum.style.display="block";EXPUI.st.textContent="تم ✔"}
 window.__lastExportSummary=s;try{const dn=document.getElementById("exDone");if(dn)dn.style.display="flex"}catch(e){}
}
async function exportWav(opt){
 opt=opt||{};pause();expProg("تجهيز الصوت…");const SR=48000;
 /* المدى المحدد في نافذة التصدير بيتحترم زي MP3 وM4A — قبل كده كان بيصدّر المشروع
    كله والنافذة بتقول «(جزء)». */
 const t0=Math.max(0,Math.min(opt.t0||0,S.dur)),t1=Math.min(S.dur,Math.max(t0+.05,opt.t1==null?S.dur:opt.t1)),ED=t1-t0;
 const ab=await renderAudioOffline(ED,SR,t0);
 if(exAudioCancel())return false;
 /* renderAudioOffline بيرجع null لو مفيش أي كليب فيه صوت. قبل كده الكود كان بيكمل
    على null ويطلع للمستخدم رسالة خام: Cannot read properties of null (reading 'numberOfChannels'). */
 if(!ab){toast("مفيش صوت في المشروع");return false}
 const ch=Math.min(2,ab.numberOfChannels),n=ab.length,bytes=n*ch*2,buf=new ArrayBuffer(44+bytes),dv=new DataView(buf);
 const ws=(o,t)=>{for(let i=0;i<t.length;i++)dv.setUint8(o+i,t.charCodeAt(i))};
 ws(0,"RIFF");dv.setUint32(4,36+bytes,true);ws(8,"WAVE");ws(12,"fmt ");dv.setUint32(16,16,true);dv.setUint16(20,1,true);dv.setUint16(22,ch,true);
 dv.setUint32(24,SR,true);dv.setUint32(28,SR*ch*2,true);dv.setUint16(32,ch*2,true);dv.setUint16(34,16,true);ws(36,"data");dv.setUint32(40,bytes,true);
 const chs=[];for(let c=0;c<ch;c++)chs.push(ab.getChannelData(c));
 let o=44;for(let i=0;i<n;i++){for(let c=0;c<ch;c++){let v=Math.max(-1,Math.min(1,chs[c][i]));dv.setInt16(o,v<0?v*32768:v*32767,true);o+=2}}
 if(exAudioCancel())return false;
 const blob=new Blob([buf],{type:"audio/wav"});await deliverBlob(blob,"wav");
 expSummary("صوت WAV",{frames:0,fps:0,W:0,H:0,dur:ED,secs:0,bytes:blob.size});
 toast("تم تصدير الصوت WAV ("+ED.toFixed(1)+" ث)");
}
async function exportMp3(o){o=o||{};pause();expProg("تجهيز الصوت…");const SR=48000,BR=192;
 const t0=Math.max(0,Math.min(o.t0||0,S.dur)),t1=Math.min(S.dur,Math.max(t0+.05,o.t1==null?S.dur:o.t1)),ED=t1-t0,t00=performance.now();
 const L0=(typeof lamejs==="function"&&lamejs.Mp3Encoder)?lamejs:(lamejs());
 const ab=await renderAudioOffline(ED,SR,t0);if(!ab){toast("مفيش صوت في المشروع");return false}
 const enc=new L0.Mp3Encoder(2,SR,BR),L=ab.getChannelData(0),R=ab.numberOfChannels>1?ab.getChannelData(1):L,out=[],BLK=1152;
 const toI16=a=>{const r=new Int16Array(a.length);for(let i=0;i<a.length;i++){let v=Math.max(-1,Math.min(1,a[i]));r[i]=v<0?v*32768:v*32767}return r};
 for(let i=0;i<L.length;i+=BLK){if(exAudioCancel())return false;const n=Math.min(BLK,L.length-i),lb=toI16(L.subarray(i,i+n)),rb=toI16(R.subarray(i,i+n));const buf=enc.encodeBuffer(lb,rb);if(buf.length)out.push(new Uint8Array(buf));if((i/BLK)%200===0){expProg("MP3 "+Math.round(i/L.length*100)+"%");await new Promise(r=>setTimeout(r,0))}}
 const end=enc.flush();if(end.length)out.push(new Uint8Array(end));
 if(exAudioCancel())return false;
 const blob=new Blob(out,{type:"audio/mpeg"});await deliverBlob(blob,"mp3");
 const secs=(performance.now()-t00)/1000;
 window.__lastExport={secs,dur:ED,frames:0,fps:0,bytes:blob.size,audio:"mp3",t0,t1,kind:"mp3"};
 expSummary("صوت MP3 ("+BR+"kbps)",{frames:0,fps:0,W:0,H:0,dur:ED,secs,bytes:blob.size,sc:(blob.size>1024?"حجم سليم ✅":"حجم مشكوك ⚠️")});
 toast("تم تصدير MP3 ("+ED.toFixed(1)+" ث، "+Math.round(blob.size/1024)+"KB)");return true
}
async function exportM4a(o){o=o||{};pause();expProg("تجهيز الصوت…");const SR=48000;
 const t0=Math.max(0,Math.min(o.t0||0,S.dur)),t1=Math.min(S.dur,Math.max(t0+.05,o.t1==null?S.dur:o.t1)),ED=t1-t0,t00=performance.now();
 let sup=false;try{sup=(await AudioEncoder.isConfigSupported({codec:"mp4a.40.2",sampleRate:SR,numberOfChannels:2,bitrate:192000})).supported}catch(e){}
 if(!sup){
  /* المتصفح مش فيه مشفّر AAC (WebCodecs) — بنبني WAV مؤقت ونحوّله M4A/AAC بمحرك ffmpeg المدمج */
  try{
   expProg("المتصفح مش بيدعم AAC — بنحوّل بمحرك ffmpeg…");
   const ab2=await renderAudioOffline(ED,SR,t0);if(!ab2){toast("مفيش صوت في المشروع");return false}
   const nch=Math.min(2,ab2.numberOfChannels||1),len=ab2.length,total=44+len*nch*2,dv=new DataView(new ArrayBuffer(total));
   const wr=(o,s)=>{for(let i=0;i<s.length;i++)dv.setUint8(o+i,s.charCodeAt(i))};
   wr(0,"RIFF");dv.setUint32(4,total-8,true);wr(8,"WAVEfmt ");dv.setUint32(16,16,true);dv.setUint16(20,1,true);dv.setUint16(22,nch,true);
   dv.setUint32(24,SR,true);dv.setUint32(28,SR*nch*2,true);dv.setUint16(32,nch*2,true);dv.setUint16(34,16,true);wr(36,"data");dv.setUint32(40,len*nch*2,true);
   const chans=[];for(let c=0;c<nch;c++)chans.push(ab2.getChannelData(c));
   let o3=44;for(let i=0;i<len;i++)for(let c=0;c<nch;c++){let s2=chans[c][i];s2=s2>1?1:(s2<-1?-1:s2);dv.setInt16(o3,s2<0?s2*0x8000:s2*0x7fff,true);o3+=2}
   const f=await FFIMP.load(function(mm){try{expProg(mm)}catch(_){}});
   const ts2=Date.now(),inn="m4a_"+ts2+".wav",out2="m4a_"+ts2+".m4a";
   await f.writeFile(inn,new Uint8Array(dv.buffer));
   const rc=await f.exec(["-i",inn,"-c:a","aac","-b:a","192k","-movflags","+faststart","-y",out2]);
   if(rc!==0)throw new Error("ffmpeg exit "+rc);
   const d=await f.readFile(out2);await f.deleteFile(inn).catch(()=>{});await f.deleteFile(out2).catch(()=>{});
   if(exAudioCancel())return false;
   const blob2=new Blob([d.buffer],{type:"audio/mp4"});await deliverBlob(blob2,"m4a");
   const secs2=(performance.now()-t00)/1000;
   window.__lastExport={secs:secs2,dur:ED,frames:0,fps:0,bytes:blob2.size,audio:"aac",t0,t1,kind:"m4a",via:"ffmpeg"};
   expSummary("صوت M4A (AAC) — عن طريق ffmpeg",{frames:0,fps:0,W:0,H:0,dur:ED,secs:secs2,bytes:blob2.size,sc:(blob2.size>1024?"حجم سليم ✅":"حجم مشكوك ⚠️")});
   toast("تم تصدير M4A ("+ED.toFixed(1)+" ث، "+Math.round(blob2.size/1024)+"KB)");return true
  }catch(e){try{expProg("تعذّر تصدير M4A: "+String(e&&e.message||e).slice(0,90))}catch(_){}try{toast("تعذّر تصدير M4A — جرّب MP3 أو WAV")}catch(_){}return false}
 }
 const ab=await renderAudioOffline(ED,SR,t0);if(!ab){toast("مفيش صوت في المشروع");return false}
 const muxer=new Mp4Muxer.Muxer({target:new Mp4Muxer.ArrayBufferTarget(),audio:{codec:"aac",numberOfChannels:2,sampleRate:SR},fastStart:"in-memory"});
 let err=null;const ae=new AudioEncoder({output:(ch,m)=>muxer.addAudioChunk(ch,m),error:e=>err=e});
 ae.configure({codec:"mp4a.40.2",sampleRate:SR,numberOfChannels:2,bitrate:192000});
 const CH=4800,L=ab.getChannelData(0),R=ab.numberOfChannels>1?ab.getChannelData(1):L;
 for(let o2=0;o2<ab.length;o2+=CH){if(exAudioCancel())return false;const n=Math.min(CH,ab.length-o2),d=new Float32Array(n*2);d.set(L.subarray(o2,o2+n),0);d.set(R.subarray(o2,o2+n),n);
  const ad=new AudioData({format:"f32-planar",sampleRate:SR,numberOfFrames:n,numberOfChannels:2,timestamp:Math.round(o2/SR*1e6),data:d});ae.encode(ad);ad.close();if((o2/CH)%50===0)await new Promise(r=>setTimeout(r,0))}
 await ae.flush();if(err)throw err;muxer.finalize();
 if(exAudioCancel())return false;
 const blob=new Blob([muxer.target.buffer],{type:"audio/mp4"});await deliverBlob(blob,"m4a");
 const secs=(performance.now()-t00)/1000;
 window.__lastExport={secs,dur:ED,frames:0,fps:0,bytes:blob.size,audio:"aac",t0,t1,kind:"m4a"};
 expSummary("صوت M4A (AAC)",{frames:0,fps:0,W:0,H:0,dur:ED,secs,bytes:blob.size,sc:(blob.size>1024?"حجم سليم ✅":"حجم مشكوك ⚠️")});
 toast("تم تصدير M4A ("+ED.toFixed(1)+" ث، "+Math.round(blob.size/1024)+"KB)");return true
}
function expDialog(){
 /* محرك ffmpeg (32 م.ب) بيتحمّل في الخلفية أول ما تفتح نافذة التصدير،
    عشان تحويل الصوت لـ AAC ما يدفعش تمن التحميل ده وسط التصدير */
 try{if(window.FFIMP&&FFIMP.load)FFIMP.load().catch(function(){})}catch(e){}
 try{localStorage.setItem("montage_ffmpeg_warm","1")}catch(e){}
 if(EXPUI&&EXPUI.el&&!EXPUI.el.classList.contains("hide")){EXPUI.el.classList.add("hide");return}
 if(!EXPUI){
  const el=document.createElement("div");
  el.id="expDlg";
  if(!document.getElementById("expDlgCSS")){const st=document.createElement("style");st.id="expDlgCSS";st.textContent="#expDlg{position:fixed;inset:0;z-index:320;background:#000a;backdrop-filter:blur(6px);display:flex!important;align-items:center;justify-content:center;padding:14px}#expDlg.hide{display:none!important}";document.head.appendChild(st)}
  const segK=[["mp4","MP4"],["webm","WebM"],["mov","MOV"],["mkv","MKV"],["wav","WAV"],["m4a","M4A"],["mp3","MP3"]];
  const segF=[["100","100%"],["75","75%"],["50","50%"],["25","25%"]];
  const segC=[["avc","H.264"],["hevc","H.265"],["av1","AV1"]];
  const segB=(id,arr)=>`<div class="ds-seg" id="${id}">${arr.map(([v,l],i)=>`<button type="button" data-v="${v}" class="${i?"":"on"}">${l}</button>`).join("")}</div>`;
  el.innerHTML=`<div class="ds-card" style="width:min(430px,94vw);max-height:90vh;overflow:auto;margin:0">
   <div class="ds-hd"><span class="ds-ic">⬇</span><b>تصدير</b><span class="ds-badge" id="exBadge"></span></div>
   <label class="ds-lab">النوع</label>${segB("segKind",segK)}
   <select id="exKind" style="display:none">${segK.map(([v])=>`<option value="${v}">${v}</option>`).join("")}</select>
   <div id="vcWrap"><label class="ds-lab">ترميز الفيديو (Codec)</label>${segB("segVC",segC)}
   <select id="exVC" style="display:none">${segC.map(([v])=>`<option value="${v}">${v}</option>`).join("")}</select>
   <p class="ds-note" id="exVCnote" style="margin:4px 0 0"></p></div>
   <label class="ds-lab">نسبة الفريمات (fps)</label>${segB("segMul",segF)}
   <select id="exMul" style="display:none">${segF.map(([v])=>`<option value="${v}">${v}</option>`).join("")}</select>
   <label class="ds-chk"><input type="checkbox" id="exRange"><span>تصدير جزء فقط (من - إلى بالثواني)</span></label>
   <div class="ds-row"><input id="exT0" class="ds-in" type="number" step="0.1" min="0" value="0" disabled><input id="exT1" class="ds-in" type="number" step="0.1" min="0" disabled></div>
   <div id="exInfo" class="ds-note" style="background:#0006;border:1px solid var(--ds-cardLn);border-radius:var(--ds-r-m);padding:8px;white-space:pre-wrap"></div>
   <p class="ds-note" style="margin:6px 0 0">أول تصدير بيحمّل محرك ffmpeg (حوالي 32 ميجا) مرة واحدة بس — بعد كده بيتحفظ على الجهاز ومش بيتحمّل تاني.</p>
   <div class="ds-row" style="align-items:flex-start"><div id="exDev" class="ds-note" style="margin:0;flex:2"></div><button type="button" id="exDevGo" class="ds-btn gh" style="flex:0 0 auto;padding:6px 9px;font-size:11.5px">طبّق المقترح</button></div>
      <div id="exFile" class="ds-note" style="margin:6px 0 0;background:#0006;border:1px solid var(--ds-cardLn);border-radius:var(--ds-r-m);padding:8px;white-space:pre-wrap;line-height:1.7"></div>
   <div class="ds-row" style="margin-top:6px"><button type="button" id="exPick" class="ds-btn gh" style="flex:0 0 auto;padding:6px 9px;font-size:11.5px">اختار مكان الحفظ</button><div id="exPath" class="ds-note" style="margin:0;flex:2"></div></div>
<div class="ds-row" style="margin-top:10px"><button type="button" id="exGo" class="ds-btn pri">ابدأ التصدير</button><button type="button" id="exPause" class="ds-btn gh" style="flex:0 0 auto;min-width:92px">⏸ إيقاف</button><button type="button" id="exStop" class="ds-btn gh" style="flex:0 0 auto;min-width:92px">⏹ إلغاء</button><button type="button" id="exX" class="ds-btn gh" style="flex:0 0 auto;min-width:92px">إغلاق</button></div>
   <div id="exPW" style="display:none;margin-top:10px;height:10px;border-radius:6px;background:#0008;border:1px solid var(--ds-cardLn);overflow:hidden"><div id="exPB" style="height:100%;width:0%;background:linear-gradient(90deg,#22bbdd,#5fd97a);transition:width .12s linear"></div></div>
   <div id="exSt" style="margin-top:8px;color:var(--ds-ok);font-size:12px;min-height:16px"></div>
   <div id="exDone" style="display:none;margin-top:8px;gap:6px"><button type="button" id="exOpen" class="ds-btn gh" style="flex:1;padding:6px 8px;font-size:11.5px">افتح الملف</button><button type="button" id="exWhere" class="ds-btn gh" style="flex:1;padding:6px 8px;font-size:11.5px">أين الملف؟</button><button type="button" id="exAgain" class="ds-btn pri" style="flex:1;padding:6px 8px;font-size:11.5px">إعادة التصدير</button></div>
   <div id="exSum" style="display:none;margin-top:8px;padding:8px;border-radius:var(--ds-r-m);background:#0b2a1c;color:#b9f5d6;font-size:11.5px;white-space:pre-wrap;line-height:1.6"></div>
   <div id="exErr" class="hide" style="display:none;margin-top:8px;padding:9px;border-radius:var(--ds-r-m);background:#3a1016;border:1px solid #7a2634;color:#ffd9de;font-size:11.5px;line-height:1.65">
     <div style="font-weight:700;margin-bottom:4px">سبب الفشل (التفاصيل كاملة تحت)</div>
     <div id="exErrTxt" style="white-space:pre-wrap;font-family:ui-monospace,monospace;font-size:11px;max-height:150px;overflow:auto"></div>
     <div style="display:flex;gap:6px;margin-top:8px">
       <button type="button" id="exErrCopy" class="ds-btn gh" style="flex:1;padding:6px 8px;font-size:11.5px">انسخ التفاصيل</button>
       <button type="button" id="exErrLog" class="ds-btn gh" style="flex:1;padding:6px 8px;font-size:11.5px">سجل الأخطاء</button>
     </div>
   </div>
   <p class="ds-note">MOV و MKV: بيصدّر MP4 الأول وبعدين يحوّل الحاوية بس (stream copy) بمحرك ffmpeg المدمج — نفس الجودة بالظبط، والتحويل بياخد ثواني، وأول مرة بس بيحمّل المحرك.</p>
   <p class="ds-note">التصدير بيتعمل فريم فريم: كل فريم بيترسم على توقيته بالظبط (مش تسجيل شاشة)، وبنفس كود الرسم اللي في البريفيو. النسبة الافتراضية 100% — قلّلها بس لو التصدير طويل.</p>
  </div>`;
  const segSync=(segId,sel)=>{const seg=el.querySelector(segId),s2=el.querySelector(sel);seg.querySelectorAll("button").forEach(b=>b.onclick=()=>{seg.querySelectorAll("button").forEach(x=>x.classList.toggle("on",x===b));s2.value=b.dataset.v;s2.dispatchEvent(new Event("change"))})};
  segSync("#segKind","#exKind");segSync("#segMul","#exMul");segSync("#segVC","#exVC");
  if(!S.vcodec){let _v=null;try{_v=localStorage.getItem("goby.vc")}catch(e){}S.vcodec=(_v==="hevc"||_v==="av1")?_v:"avc"}
  el.querySelector("#exVC").value=(S.vcodec||"avc");
  el.querySelector("#segVC").querySelectorAll("button").forEach(b=>b.classList.toggle("on",b.dataset.v===(S.vcodec||"avc")));
  el.querySelector("#exVC").addEventListener("change",e=>{S.vcodec=e.target.value;try{localStorage.setItem("goby.vc",e.target.value)}catch(er){}el.querySelector("#segVC").querySelectorAll("button").forEach(b=>b.classList.toggle("on",b.dataset.v===e.target.value));info()});
  const vcCache={};
  const probeVC=async()=>{const k=el.querySelector("#exKind").value,video=(k==="mp4"||k==="mkv");
   el.querySelector("#vcWrap").style.display=video?"":"none";
   if(k==="mov")el.querySelector("#exVCnote").textContent="MOV بيطلع H.264 دايمًا — AV1 و H.265 مش مدعومين جوه حاوية MOV";
   if(!video)return;
   const key=S.w+"x"+S.h;
   if(!vcCache[key]){const r={};for(const [v] of segC){let ok=false;try{ok=!!(await pickCodecKind(v,S.w-S.w%2,S.h-S.h%2,FPS()))}catch(e){}r[v]=ok}vcCache[key]=r}
   const okMap=vcCache[key],bad=[];
   segC.forEach(([v,l])=>{const btn=el.querySelector('#segVC button[data-v="'+v+'"]');const ok=!!okMap[v];
    btn.disabled=!ok;btn.style.opacity=ok?"":"0.4";btn.title=ok?("الجهاز بيدعم "+l):("الجهاز/المتصفح مش بيدعم ترميز "+l);
    if(!ok)bad.push(l)});
   if(!okMap[el.querySelector("#exVC").value]){const fb=(segC.find(([v])=>okMap[v])||["avc"])[0];el.querySelector("#exVC").value=fb;S.vcodec=fb;el.querySelector("#segVC").querySelectorAll("button").forEach(b=>b.classList.toggle("on",b.dataset.v===fb))}
   el.querySelector("#exVCnote").textContent=bad.length?("مش مدعوم على الجهاز ده: "+bad.join(" / ")+" — الخيارات التانية شغالة عادي"):"كل الترميزات مدعومة على الجهاز ده";
  };
  el.__probe=probeVC;
  el.addEventListener("click",e=>{if(e.target===el)el.classList.add("hide")});
  const exEsc=e=>{if(e.key==="Escape"&&!el.classList.contains("hide")){el.classList.add("hide")}};addEventListener("keydown",exEsc);
  document.body.appendChild(el);
  EXPUI={el,st:el.querySelector("#exSt"),sum:el.querySelector("#exSum"),info:el.querySelector("#exInfo"),dev:el.querySelector("#exDev"),probeVC,
  err:el.querySelector("#exErr"),errTxt:el.querySelector("#exErrTxt")};
 el.querySelector("#exErrCopy").onclick=async()=>{const txt=(EXPUI.err&&EXPUI.err.dataset.det)||(EXPUI.errTxt&&EXPUI.errTxt.textContent)||"";
  try{await navigator.clipboard.writeText(txt);toast("اتنسخت التفاصيل — الصقها وأنا أصلّح")}catch(e){
   try{const t=document.createElement("textarea");t.value=txt;document.body.appendChild(t);t.select();document.execCommand("copy");t.remove();toast("اتنسخت التفاصيل")}catch(e2){toast("مش قادر أنسخ — التفاصيل ظاهرة قدامك")}}};
 el.querySelector("#exErrLog").onclick=()=>{let a=[];try{a=JSON.parse(localStorage.getItem("goby.errlog")||"[]")}catch(e){}
  stNote(a.length?("آخر "+a.length+" خطأ:\n\n"+a.map(x=>x.t.slice(11,19)+" — "+x.msg).join("\n")):"مفيش أخطاء مسجلة")};
  el.querySelector("#exX").onclick=()=>{el.classList.add("hide")};
  const exExt=()=>{const k=el.querySelector("#exKind").value;return k==="mp4"?"mp4":k};
  const paintFile=()=>{const f=document.getElementById("exFile");if(!f)return;const ext=exExt();
   const nm=(window.__exSaveHandle&&window.__exSaveHandle.name)||(typeof autoName==="function"?autoName(ext):("goby."+ext));
   f.textContent="الملف: "+nm+"\nمكان الحفظ: "+(window.__exSaveHandle?("المكان اللي اخترته — "+window.__exSaveHandle.name):"مجلد التنزيلات (Downloads)");
   const pth=document.getElementById("exPath");if(pth)pth.textContent=window.__exSaveHandle?"":"تقدر تختار مكان تاني قبل البدء";};
  paintFile();
  el.querySelector("#exPick").onclick=async()=>{const ext=exExt();
   if(!window.showSaveFilePicker){toast("المتصفح ده مش بيدعم اختيار مكان — الملف هينزل في التنزيلات");return}
   try{const h=await window.showSaveFilePicker({suggestedName:(typeof autoName==="function"?autoName(ext):("goby."+ext))});window.__exSaveHandle=h;paintFile();toast("هيتحفظ: "+h.name)}catch(e){}};
  /* الضغطة قبل ما التصدير يبدأ فعليًا (فحص ما قبل التصدير/اختيار المكان/فك صوت المصادر)
     كانت بتتجاهل والتصدير يكمل ويحفظ الملف. __EXPREQ = «فيه طلب تصدير في الطريق». */
  el.querySelector("#exStop").onclick=()=>{if(window.__EXPORTING||window.__EXPREQ){window.__EXPCANCEL=true;EXPUI.st.textContent="بيلغي…"}else toast("مفيش تصدير شغال دلوقتي")};
  el.querySelector("#exOpen").onclick=()=>{const u=window.__lastBlobURL;if(u){window.open(u,"_blank")}else toast("مفيش ملف من تصدير في الجلسة دي")};
  el.querySelector("#exWhere").onclick=()=>{toast(window.__exSaveHandle?("المكان: "+window.__exSaveHandle.name):("المكان: مجلد التنزيلات — الملف: "+(window.__lastFileName||"—")))};
  el.querySelector("#exAgain").onclick=()=>{const dn=document.getElementById("exDone");if(dn)dn.style.display="none";const sm=document.getElementById("exSum");if(sm)sm.style.display="none";el.querySelector("#exGo").click()};
  el.querySelector("#exPause").onclick=()=>{if(window.__EXPORTING){window.__EXPPAUSE=true;EXPUI.st.textContent="بيوقف بعد الفريم الحالي…"}else toast("مفيش تصدير شغال دلوقتي")};
  const rng=()=>{const on=el.querySelector("#exRange").checked;const a=+el.querySelector("#exT0").value||0;const b=+el.querySelector("#exT1").value||S.dur;const t0=Math.max(0,Math.min(a,S.dur)),t1=Math.min(S.dur,Math.max(t0+0.05,b));return {on,t0,t1,ed:t1-t0}};
  const info=()=>{try{if(el.__probe)el.__probe()}catch(e){}const k=el.querySelector("#exKind").value,m=+el.querySelector("#exMul").value;const bd=el.querySelector("#exBadge");if(bd)bd.textContent=k.toUpperCase()+" • "+S.w+"×"+S.h,fps=Math.max(1,Math.round(FPS()*m/100));const r=rng(),D=r.on?r.ed:S.dur,tot=Math.max(1,Math.floor(D*fps));
   const vcTxt=(k==="mp4"||k==="mkv")?(" • ترميز "+(VC_NAMES[S.vcodec||"avc"]||"H.264")):(k==="mov"?" • ترميز H.264":(k==="webm"?" • ترميز VP9":""));
  EXPUI.info.textContent=(k==="mp4"||k==="webm"||k==="mov"||k==="mkv")?("الدقة "+S.w+"×"+S.h+vcTxt+" • المدة "+(r.on?"الجزء "+r.t0.toFixed(2)+"→"+r.t1.toFixed(2)+" ("+r.ed.toFixed(2)+" ث)":"الكلي "+S.dur.toFixed(2)+" ث")+"\nفريمات: "+tot+" ("+fps+" fps من "+FPS()+")"):("مدة الصوت "+(r.on?r.ed.toFixed(2)+" ث (جزء)":S.dur.toFixed(2)+" ث")+" • "+(k==="mp3"?"MP3 192kbps 48kHz استيريو":(k==="m4a"?"M4A AAC 48kHz استيريو":"WAV 16-bit 48kHz استيريو"))+" · صوت فقط (من غير صورة)");try{if(window.SZEST)SZEST.append(k,D)}catch(e){}
   try{const _b=(window.__EXRATE?window.__EXRATE*Math.max(.25,(S.w*S.h)/Math.max(1,window.__EXRATE_RES||S.w*S.h)):(window.MB?65:208));
    EXPUI.info.textContent+="\nالوقت المتوقع ≈ "+expFmtT(_b*tot/1000)+" • ~"+Math.round(_b)+" مللي/فريم (بيتحدّث من المعدل الحقيقي أثناء التصدير)";}catch(e){}
   try{if(typeof paintFile==="function")paintFile()}catch(e){}};
  const exStart=el.querySelector("#exT0"),exEnd=el.querySelector("#exT1");
  const bounds=()=>{const dur=Math.max(0,+S.dur||0);
   exStart.max=String(Math.max(0,Math.min(dur,Number(exEnd.value)||dur)-.1));
   exEnd.min=String(Math.min(dur,Math.max(0,Number(exStart.value)||0)+.1));exEnd.max=String(dur);
   info()};
  const rOn=()=>{const on=el.querySelector("#exRange").checked;exStart.disabled=!on;exEnd.disabled=!on;bounds()};
  el.querySelector("#exRange").onchange=rOn;exStart.oninput=exEnd.oninput=bounds;
  exEnd.value=(S.dur||0).toFixed(2);bounds();
  (()=>{const cores=navigator.hardwareConcurrency||4,mem=navigator.deviceMemory||4,fast=!!(FASTOK&&!window.__noFast);
   let mul=100,why="";
   if(!fast){mul=50;why="من غير تسريع WebCodecs — الأفضل 50%"}
   else if(cores>=8&&mem>=8){mul=100;why="جهاز قوي"}
   else if(cores>=4&&mem>=4){mul=(S.dur>180?75:100);why=S.dur>180?"مدة طويلة على جهاز متوسط — 75%":"جهاز متوسط"}
   else {mul=50;why="موارد محدودة — 50% أوضح من فشل التصدير"};
   EXPUI.devMul=mul;
   EXPUI.dev.textContent="جهازك: "+cores+" نواة • ~"+mem+" جيجا رام • تسريع: "+(fast?"مدعوم":"غير مدعوم")+"\nالمقترح: "+mul+"% من الأبعاد (الفريمات بتفضل زي المشروع) ("+Math.max(1,Math.round(FPS()*mul/100))+" fps) — "+why;})();
  el.querySelector("#exDevGo").onclick=()=>{el.querySelector("#exMul").value=String(EXPUI.devMul);info()};
  el.querySelector("#exKind").onchange=info;el.querySelector("#exMul").onchange=info;info();
  el.querySelector("#exGo").onclick=async()=>{
   window.__EXPREQ=1;window.__EXPCANCEL=false;
   const k=el.querySelector("#exKind").value,m=+el.querySelector("#exMul").value;
   /* تحذير مرة واحدة قبل التصدير: كليب نص لسه على النص الافتراضي أو فاضي */
   if(!window.__exPlaceholderOk){
    const bad=(S.clips||[]).filter(c=>c.type==="text"&&(!String(c.text||"").trim()||String(c.text||"").trim()==="اكتب نصك هنا"));
    if(bad.length){
     const names=bad.slice(0,3).map(c=>"نص #"+((S.clips.indexOf(c))+1)+" عند "+(+c.start||0).toFixed(1)+"ث ("+(String(c.text||"").trim()||"فاضي")+")").join("، ");
     const more=bad.length>3?(" و"+(bad.length-3)+" كمان"):"";
     const ok=await askBanner("فيه "+bad.length+" كليب نص لسه على النص الافتراضي أو فاضي: "+names+more+" — تكمّل التصدير كده؟","كمّل التصدير","رجوع");
     if(!ok){expStop("التصدير اتلغى — فيه كليب نص لسه على النص الافتراضي أو فاضي","كليب نص: "+names+more);window.__EXPREQ=0;return}
     window.__exPlaceholderOk=true;setTimeout(function(){window.__exPlaceholderOk=false},1500);
    }
   }
   /* صيغة صوتية = صوت بس، من غير صورة — وده مفيد ومقصود (بودكاست، صوت على صورة).
      قبل كده كان فيه حارس بيسأل «تكمّل؟» ولو المستخدم ما ردّش كان التصدير بيتلغي برسالة
      بتقول له «اختار MP4 لو عايز الصورة مع الصوت» — يعني بنقول له إنه غلط وهو صح.
      دلوقتي مفيش منع ولا سؤال: سطر واحد تحت الصيغة بيوضّح الناتج. */
   /* فحص قبل التصدير: ميديا ناقصة/تالفة، خطوط مش مدمجة، كوديك — قبل أي شغل */
   try{const pf=await window.gmPreflight();if(pf.problems.some(function(p){return p.block})&&!window.__exPfOk){
     const ok=await window.gmPreflightDialog(pf);
     if(!ok){const _bl=(pf.problems||[]).filter(function(p){return p.block}).slice(0,3).map(function(p){return String(p.text||p.msg||p.why||"")}).filter(Boolean).join("، ");
      expStop("التصدير اتلغى من الفحص الأولي",_bl||"فحص قبل التصدير");window.__EXPREQ=0;return}
     window.__exPfOk=true;setTimeout(function(){window.__exPfOk=false},1500);
   }}catch(e){try{console.warn("preflight",e)}catch(_){}}
   if(!window.__exSaveHandle&&!window.montageNative&&window.showSaveFilePicker&&!window.__noSavePicker&&k!=="wav"&&k!=="m4a"&&k!=="mp3"){
    try{const ext=(k==="mp4"||k==="mov"||k==="mkv")?"mp4":k;window.__exSaveHandle=await window.showSaveFilePicker({suggestedName:(typeof autoName==="function"?autoName(ext):("goby."+ext))});paintFile()}catch(e){/* إلغاء المستخدم لمربع الحفظ مش خطأ — من غير تحذير في الكونسول */if(!(e&&e.name==="AbortError")){try{console.warn("savePicker",e)}catch(_){}}}
   }
   if(window.__EXPCANCEL){await exCancelRun(null);window.__EXPREQ=0;return}
   EXPUI.sum.style.display="none";try{if(EXPUI.err){EXPUI.err.classList.add("hide");EXPUI.err.style.display="none"}}catch(_){}EXPUI.st.textContent="بيبدأ…";
   try{
    const rr=rng();
    const _aud=async(fn)=>{window.__EXPORTING=1;window.__EXPCANCEL=false;try{return await fn()}finally{window.__EXPORTING=0}};
    if(k==="wav"){await _aud(()=>exportWav(rr.on?{t0:rr.t0,t1:rr.t1}:{}))}
    else if(k==="m4a"){await _aud(()=>exportM4a(rr.on?{t0:rr.t0,t1:rr.t1}:{}))}
    else if(k==="mp3"){await _aud(()=>exportMp3(rr.on?{t0:rr.t0,t1:rr.t1}:{}))}
    else if(k==="mov"||k==="mkv"){
     if(!FASTOK||window.__noFast){expStop("جهازك مش بيدعم التصدير السريع اللي MOV/MKV محتاجينه — صدّر MP4 بدلهم","FASTOK=false · __noFast="+!!window.__noFast);return}
     EXPUI.st.textContent="بيصدّر الفيديو وبعدين يحوّل الحاوية (بدون إعادة ترميز)…";
     const r=await REMUX.exportAs(k,{mul:m,vc:(k==="mov"?"avc":(S.vcodec||"avc")),...(rr.on?{t0:rr.t0,t1:rr.t1}:{})});
     await deliverBlob(r.blob,r.ext);
     EXPUI.st.textContent="تم ✔ ("+k.toUpperCase()+" — "+(r.bytes?(r.bytes<1048576?Math.round(r.bytes/1024)+" كيلو":(Math.round(r.bytes/1048576*10)/10+" ميجا")):"")+")";
     return;
    }
    else{
     if(!FASTOK||window.__noFast){try{expLog("export","المسار السريع مش مدعوم على الجهاز — بنجرّب المسار الاحتياطي")}catch(_){}EXPUI.st.textContent="التصدير السريع (WebCodecs) مش مدعوم على الجهاز ده — هجرّب المسار الاحتياطي";el.classList.add("hide");return slowExport()}
     const ok=await fastExport({mul:m,container:(k==="webm"?"webm":"mp4"),vc:(S.vcodec||"avc"),...(rr.on?{t0:rr.t0,t1:rr.t1}:{})});
     if(!ok){
      if(window.__EXPFAILED){window.__EXPFAILED=0;return}
      /* قبل كده: سطر واحد «مش مدعوم — جرب المتصفح على كروم/إيدج حديث» جوه برنامج ويندوز —
         مفيش مرحلة، مفيش سبب، مفيش مخرج. دلوقتي: المرحلة + محاولات المشفّر + زرار مسار برمجي. */
      const ei=(window.__ENCINFO||{}),tr=(ei.tries||[]).slice(0,6).join(" · ");
      const stage=(window.__EXPSTAGE||(window.EXPLOG&&window.EXPLOG.length?window.EXPLOG[window.EXPLOG.length-1].msg:"اختيار المشفّر"));
      expStop("المشفّر ما قدرش يشتغل على الجهاز ده عند المرحلة: "+stage,tr?("محاولات المشفّر: "+tr):"");
      try{if(!document.getElementById("exSoftBtn")){
       const b=document.createElement("button");b.type="button";b.id="exSoftBtn";b.className="ds-btn gh";
       b.style.cssText="margin-top:8px";b.textContent="جرّب المسار البرمجي (أبطأ بس بيشتغل على أي جهاز)";
       b.onclick=function(){window.__forceSoftEnc=true;b.disabled=true;b.textContent="بنجرب المسار البرمجي…";try{el.querySelector("#exGo").click()}catch(_){}};
       (EXPUI.el||el||document.body).appendChild(b);
      }}catch(_){}
      return}
    }
   }catch(e){expFail(e)}finally{window.__EXPREQ=0}
  };
 }
 EXPUI.el.classList.remove("hide");EXPUI.sum.style.display="none";EXPUI.st.textContent=expHasPaused()?"فيه تصدير متوقف عند فريم — «ابدأ التصدير» هيكمّل من نفس المكان":"";
 try{EXPS.load().then(rec=>{if(EXPUI&&EXPUI.st&&rec&&rec.params&&rec.i>0&&rec.i<rec.params.total&&!window.__EXPORTING)EXPUI.st.textContent="فيه تصدير متوقف محفوظ عند فريم "+(rec.i+1)+" من "+rec.params.total+" — «ابدأ التصدير» يكمّل منه (أو «امسح» من الشريط لو عايز تبدأ من الأول)"}).catch(()=>{})}catch(e){}
 const ev=new Event("change");EXPUI.el.querySelector("#exKind").dispatchEvent(ev);
}


// ===== widescreen -> vertical reel (blur-fill / smart pan / split) =====
function reelMake(c,mode){if(c.type!=="media")return;snap();const sx=S.w/S.h;
 const ar=(()=>{const el=c.el;const iw=el?.videoWidth||el?.naturalWidth||el?.width||16,ih=el?.videoHeight||el?.naturalHeight||el?.height||9;return iw/ih})();
 if(ar<=sx*1.05)return toast("الفيديو ده أصلا طولي أو قريب منه، مش محتاج تحويل");
 const i=S.tracks.findIndex(t=>t.id===c.track);
 const below=()=>{const tr={id:S.tid++,k:"media",n:KN.media+" "+(S.tracks.length+1)};S.tracks.splice(i+1,0,tr);return tr.id};
 const copy=()=>{const n={...c,p:JSON.parse(JSON.stringify(c.p)),id:S.uid++};delete n.kf;return n};
 delete c.kf;c.p.x=.5;c.p.y=.5;c.p.sc=1;
 if(mode==="fill"){c.p.fit="contain";const n=copy();n.p.fit="cover";n.p.vol=0;n.p.mute=true;n.filt="blur";n.track=below();n.p.sc=1.1;S.clips.push(n);toast("ملء بخلفية مموهة: المشهد كامل بدون قص")}
 else if(mode==="pan"){c.p.fit="cover";const span=ar/sx-1;const x=span/2*(1)+0;c.kf={x:[[0,span*.5/ar*ar,kfEase],[c.dur,-span*.5,kfEase]]};c.kf.x[0][1]=.5+span/2;c.kf.x[1][1]=.5-span/2;toast("تحريك تلقائي من اليسار لليمين (قص جزء من المشهد)")}
 else if(mode==="split"){c.p.fit="contain";c.p.y=.28;c.p.sc=1;const n=copy();n.p.fit="cover";n.p.vol=0;n.p.mute=true;n.p.y=.76;n.p.sc=1.35;n.track=below();S.clips.push(n);toast("تقسيم: المشهد كامل فوق وتكبير تحت")}
 buildTL();insp();req()}
{(window.INSP_AFTER=window.INSP_AFTER||[]).push(function(){const c=sel();if(!c||c.type!=="media")return;const el=$("#insp");if(el.querySelector("#reelB"))return;
 el.insertAdjacentHTML("beforeend",`<div class="tcard" id="reelB" style="margin-top:10px"><h3>▮ تحويل لريل (9:16)</h3><div class="tb"><button data-r="fill">خلفية مموهة</button><button data-r="pan">بان تلقائي</button><button data-r="split">تقسيم</button></div><p style="color:var(--mu);font-size:11px;line-height:1.6;margin:4px 0 0">الفيديو العريض مستحيل يتحط كله في الشاشة الطولية من غير ما يصغر أو يتقص. خلفية مموهة = كامل بس أصغر. بان = ملء الشاشة بس بيقص الأطراف ويتحرك. تقسيم = الكامل فوق وتكبير تحت.</p></div>`);
 el.querySelectorAll("[data-r]").forEach(b=>b.onclick=()=>reelMake(c,b.dataset.r))})}

// ===== كاميرا المشهد: ٧ بريسِتس على أي عنصر مرئي (كي فريمات جاهزة) =====
const CAMPRESET={
 in:   ["دخلان بطيء",  {sc:[[0,1],[1,1.15]]}],
 turn: ["دوران ٣٦٠",   {rot:[[0,0],[1,360]]}],
 fwd:  ["تقدم للأمام", {sc:[[0,1],[1,1.35]]}],
 back: ["سحب للخلف",   {sc:[[0,1.35],[1,1]]}],
 rise: ["رفع لفوق",    {y:[[0,0.60],[1,0.40]]}],
 orbit:["لفة حوالين",  {x:[[0,0.34],[1,0.66]],sc:[[0,1.12],[1,1.12]]}],
 still:["ثابت",        {}]
};
function camPreset(c,id){const P=CAMPRESET[id];if(!P)return null;
 if(!c||!["media","bg","shape","text","studio"].includes(c.type)){try{toast("اختار عنصر مرئي الأول")}catch(e){}return null}
 snap();const D=Math.max(.2,c.dur||1),E=(typeof kfEase==="function"?kfEase:undefined);
 const kf={};for(const k in P[1])kf[k]=P[1][k].map(a=>[a[0]*D,a[1],E]);
 if(Object.keys(kf).length)c.kf=kf;else delete c.kf;
 try{buildTL()}catch(e){} try{insp()}catch(e){} try{req()}catch(e){}
 try{toast("كاميرا: "+P[0])}catch(e){}
 return {id:id,name:P[0],kf:c.kf||null};
}
{(window.INSP_AFTER=window.INSP_AFTER||[]).push(function(){const c=sel();if(!c||!["media","bg","shape","text","studio"].includes(c.type))return;const el=$("#insp");if(!el||el.querySelector("#camB"))return;
 el.insertAdjacentHTML("beforeend",`<div class="tcard" id="camB" style="margin-top:10px"><h3>⌾ كاميرا المشهد</h3><div class="tb">${Object.keys(CAMPRESET).map(k=>`<button data-cam="${k}">${CAMPRESET[k][0]}</button>`).join("")}</div><p style="color:var(--mu);font-size:11px;line-height:1.6;margin:4px 0 0">البريسِت بيحط كي فريمين (بداية ونهاية العنصر) وبيتظبط على طوله. تقدر تعدّل أي قيمة بعد كده من كي فريمات.</p></div>`);
 el.querySelectorAll("[data-cam]").forEach(b=>b.onclick=()=>camPreset(c,b.dataset.cam));
 /* كارت «كاميرا 3D» اتشال من لوحة خصائص العنصر: المستخدم طلب إن 3D متبقاش
    موجودة في إعدادات العناصر ولا تتفتح لوحدها — هو اللي يفتحها من زرارها. */
})}


// ===== blend modes + blur amount =====
const BMODES=[["","عادي"],["multiply","ضرب (غامق)"],["screen","شاشة (فاتح)"],["overlay","أوفرلاي"],["soft-light","ضوء ناعم"],["hard-light","ضوء حاد"],["color-dodge","تفتيح لوني"],["color-burn","حرق لوني"],["darken","الأغمق"],["lighten","الأفتح"],["difference","فرق"],["exclusion","استبعاد"],["hue","تدرج"],["saturation","تشبع"],["color","لون"],["luminosity","إضاءة"]];
{(window.INSP_AFTER=window.INSP_AFTER||[]).push(function(){const c=sel();if(!c||c.type==="bg"&&0)return;const el=$("#insp");if(!c||el.querySelector("#bmB"))return;
 el.insertAdjacentHTML("beforeend",`<div class="tcard" id="bmB" style="margin-top:10px"><h3>◐ دمج وطمس</h3><label>وضع الدمج مع اللي تحته</label><select id="bmS">${BMODES.map(m=>`<option value="${m[0]}"${(c.p.bm||"")===m[0]?" selected":""}>${m[1]}</option>`).join("")}</select><label>طمس (Blur)</label><input type="range" id="blS" min="0" max="60" value="${c.p.bl||0}"><label>موشن بلور (على الحركة) <b id="mbV">${Math.round((c.p.mb||0)*100)}%</b></label><input type="range" id="mbS" min="0" max="600" step="10" value="${Math.round((c.p.mb||0)*100)}"><div style="color:var(--mu);font-size:11px;line-height:1.6">موشن بلور = تمويه اتجاهي بيتحسب من سرعة العنصر نفسه (حركة/كي فريمز/انتقال). 0 = مقفول.</div></div>`);
 $("#bmS").onchange=e=>{snap();c.p.bm=e.target.value||undefined;req()};$("#blS").oninput=e=>{c.p.bl=+e.target.value||undefined;req()};$("#blS").onchange=()=>snap();$("#mbS").oninput=e=>{c.p.mb=+e.target.value/100||undefined;$("#mbV").textContent=e.target.value+"%";req()};$("#mbS").onchange=()=>snap()})}

// ===== paper-style entrance/exit (procedural, transform-only; approximate: no real tearing/burning textures) =====
Object.assign(TRANS,{
 pp_print:{n:"ورق: طباعة (يتسحب من الطابعة)",f:(p,w,h)=>({a:clamp(p*4),clip:[0,0,w,h*eOut(p)],ty:-(1-eOut(p))*h*.04})},
 pp_drop:{n:"ورق: وقوع مترنح",f:(p,w,h)=>({a:clamp(p*3),ty:-(1-eOut(p))*h*.9,rot:Math.sin(p*9)*(1-p)*.25})},
 pp_flutter:{n:"ورق: رفرفة نازلة",f:(p,w,h)=>({a:clamp(p*3),ty:-(1-p)*h*.7,tx:Math.sin(p*14)*(1-p)*w*.12,rot:Math.cos(p*10)*(1-p)*.3})},
 pp_fold:{n:"ورق: فتح مطوي",f:(p,w)=>({a:clamp(p*3),sx:Math.max(.02,eOut(p)),clip:[w*(1-eOut(p))/2,-1e4,w*(1+eOut(p))/2,1e4]})},
 pp_page:{n:"ورق: قلب صفحة",f:p=>({a:clamp(p*2),sx:Math.max(.02,Math.abs(Math.cos((1-eOut(p))*Math.PI/2))),tx:-(1-p)*0})},
 pp_crumple:{n:"ورق: فرد من مكرمش",f:(p)=>({a:clamp(p*2),s:.35+.65*eBack(p),rot:(1-p)*.6,blur:(1-p)*10})},
 pp_burn:{n:"ورق: حرق (ظهور بوميض)",f:(p,w,h,t)=>({a:clamp(p*1.6)*(1-.25*(1-p)*Math.abs(Math.sin(t*38))),blur:(1-p)*14,s:1+(1-p)*.04})},
 pp_stick:{n:"ورق: لزقة سريعة",f:p=>({a:clamp(p*5),s:1+(1-eOut(p))*.45,rot:(1-eOut(p))*-.08})},
 pp_cornerL:{n:"ورق: يتسحب من ركن يسار",f:(p,w,h)=>({a:clamp(p*3),tx:-(1-eOut(p))*w*.6,ty:(1-eOut(p))*h*.4,rot:-(1-eOut(p))*.4})},
 pp_cornerR:{n:"ورق: يتسحب من ركن يمين",f:(p,w,h)=>({a:clamp(p*3),tx:(1-eOut(p))*w*.6,ty:-(1-eOut(p))*h*.4,rot:(1-eOut(p))*.4})},
 pp_shuffle:{n:"ورق: خلط وفرد",f:(p,w)=>({a:clamp(p*3),tx:Math.sin(p*Math.PI*3)*(1-p)*w*.25,rot:Math.sin(p*Math.PI*3)*(1-p)*.2,s:.8+.2*eOut(p)})},
 pp_roll:{n:"ورق: لفة تتفرد",f:(p,w,h)=>({a:clamp(p*3),clip:[0,0,w*eIO(p),h],sy:1+(1-p)*.08})},
 pp_tear:{n:"ورق: قطع ينزل (تقسيم)",f:(p,w,h)=>({a:clamp(p*3),clip:[0,0,w,h*(.5+.5*eOut(p))],ty:-(1-eOut(p))*h*.5,rot:(1-p)*.05})},
 pp_wobble:{n:"ورق: بندول",f:p=>({a:clamp(p*3),rot:Math.sin(p*12)*(1-p)*.35,s:.6+.4*eBack(p)})}
});

// ===== flags tab (flag-icons, MIT; lazy from jsDelivr CDN, needs internet; not bundled) =====
const FLAGCODES="af,ax,al,dz,as,ad,ao,ai,aq,ag,ar,am,aw,sh-ac,au,at,az,bs,bh,bd,bb,es-pv,by,be,bz,bj,bm,bt,bo,bq,ba,bw,bv,br,io,bn,bg,bf,bi,cv,kh,cm,ca,ic,es-ct,ky,cf,cefta,td,cl,cn,cx,cp,cc,co,km,ck,cr,hr,cu,cw,cy,cz,ci,cd,dk,dg,dj,dm,do,eac,ec,eg,sv,gb-eng,gq,er,ee,sz,et,eu,fk,fo,fm,fj,fi,fr,gf,pf,tf,ga,es-ga,gm,ge,de,gh,gi,gr,gl,gd,gp,gu,gt,gg,gn,gw,gy,ht,hm,va,hn,hk,hu,is,in,id,ir,iq,ie,im,il,it,jm,jp,je,jo,kz,ke,ki,xk,kw,kg,la,lv,arab,lb,ls,lr,ly,li,lt,lu,mo,mg,mw,my,mv,ml,mt,mh,mq,mr,mu,yt,mx,md,mc,mn,me,ms,ma,mz,mm,na,nr,np,nl,nc,nz,ni,ne,ng,nu,nf,kp,mk,gb-nir,mp,no,om,pc,pk,pw,pa,pg,py,pe,ph,pn,pl,pt,pr,qa,cg,ro,ru,rw,re,bl,sh-hl,sh,kn,lc,mf,pm,vc,ws,sm,st,sa,gb-sct,sn,rs,sc,sl,sg,sx,sk,si,sb,so,za,gs,kr,ss,es,lk,ps,sd,sr,sj,se,ch,sy,tw,tj,tz,th,tl,tg,tk,to,tt,sh-ta,tn,tm,tc,tv,tr,ug,ua,ae,gb,un,um,us,xx,uy,uz,vu,ve,vn,vg,vi,gb-wls,wf,eh,ye,zm,zw".split(",");const FLAGV="7.2.3",FLAGU=c=>`./vendor/flags/${c}.svg`;
let flagQ="";const _dn=(()=>{try{return new Intl.DisplayNames(["ar"],{type:"region"})}catch(e){return null}})();
const flagName=c=>{try{return _dn?_dn.of(c.toUpperCase())||c.toUpperCase():c.toUpperCase()}catch(e){return c.toUpperCase()}};
{const _bg=buildGrid;buildGrid=function(){_bg();if(tab!=="flags")return;const g=$("#grid");g.innerHTML="";
 const s=document.createElement("div");s.className="it";s.style.gridColumn="1/-1";s.innerHTML=`<div style="padding:8px"><input id="fq" placeholder="ابحث عن دولة" value="${flagQ}" style="width:100%"><div style="color:var(--mu);font-size:11px;margin-top:4px">${FLAGCODES.length} علم (MIT، flag-icons). بيتحمل من الإنترنت أول ما تختاره.</div></div>`;g.appendChild(s);
 const list=FLAGCODES.filter(c=>!flagQ||flagName(c).includes(flagQ)||c.includes(flagQ.toLowerCase()));
 list.forEach(c=>{const im=document.createElement("img");im.loading="lazy";im.src=FLAGU(c);im.style.cssText="width:100%;height:70px;object-fit:contain";const it=item(flagName(c),im,async()=>{const el=new Image();el.crossOrigin="anonymous";el.src=FLAGU(c);try{await el.decode()}catch(e){return toast("محتاج إنترنت لتحميل العلم")}
  snap();addClip({type:"media",track:"media",kind:"image",name:flagName(c),el,p:{sc:.6}});buildTL();req()});g.appendChild(it)});
 $("#fq").oninput=e=>{flagQ=e.target.value;const p=e.target.selectionStart;buildGrid();const q=$("#fq");q.focus();q.setSelectionRange(p,p)}}}

// ===== social icons tab (simple-icons CC0, lazy from jsDelivr; logos stay trademarks of their owners) =====
const SIC={"appstore": ["App Store", "0D96F6"], "applemusic": ["Apple Music", "FA243C"], "behance": ["Behance", "1769FF"], "bitcoin": ["Bitcoin", "F7931A"], "canva": ["Canva", "00C4CC"], "discord": ["Discord", "5865F2"], "dribbble": ["Dribbble", "EA4C89"], "ethereum": ["Ethereum", "3C3C3D"], "facebook": ["Facebook", "0866FF"], "figma": ["Figma", "F24E1E"], "github": ["GitHub", "181717"], "gmail": ["Gmail", "EA4335"], "google": ["Google", "4285F4"], "googlemaps": ["Google Maps", "4285F4"], "googleplay": ["Google Play", "414141"], "instagram": ["Instagram", "FF0069"], "kick": ["Kick", "53FC19"], "line": ["LINE", "00C300"], "linkedin": ["LinkedIn", "0A66C2"], "medium": ["Medium", "000000"], "messenger": ["Messenger", "00B2FF"], "netflix": ["Netflix", "E50914"], "openai": ["OpenAI", "412991"], "patreon": ["Patreon", "000000"], "paypal": ["PayPal", "003087"], "pinterest": ["Pinterest", "BD081C"], "reddit": ["Reddit", "FF4500"], "signal": ["Signal", "3B45FD"], "snapchat": ["Snapchat", "FFFC00"], "soundcloud": ["SoundCloud", "FF5500"], "spotify": ["Spotify", "1ED760"], "substack": ["Substack", "FF6719"], "telegram": ["Telegram", "26A5E4"], "threads": ["Threads", "000000"], "tiktok": ["TikTok", "000000"], "tumblr": ["Tumblr", "36465D"], "twitch": ["Twitch", "9146FF"], "viber": ["Viber", "7360F2"], "vimeo": ["Vimeo", "1AB7EA"], "wechat": ["WeChat", "07C160"], "whatsapp": ["WhatsApp", "25D366"], "x": ["X", "000000"], "youtube": ["YouTube", "FF0000"]};const SICV="13.21.0";let sicStyle="3d";
async function sicRender(slug,style){const [title,hex]=SIC[slug];const t=await (await fetch(`./vendor/sicons/${slug}.svg`)).text();
 const col=style==="flat"?"#"+hex:"#ffffff";const svg=t.replace("<svg",`<svg fill="${col}"`);const u=URL.createObjectURL(new Blob([svg],{type:"image/svg+xml"}));const im=new Image();im.src=u;await im.decode();
 const N=512,k=document.createElement("canvas");k.width=k.height=N;const g=k.getContext("2d");
 if(style==="3d"){const b="#"+hex;g.save();g.shadowColor="rgba(0,0,0,.45)";g.shadowBlur=36;g.shadowOffsetY=22;const gr=g.createLinearGradient(0,40,0,N-40);gr.addColorStop(0,"#ffffff55");gr.addColorStop(.08,b);gr.addColorStop(1,b);g.fillStyle=b;g.beginPath();g.roundRect(46,36,N-92,N-92,96);g.fill();g.restore();
  const sh=g.createLinearGradient(0,36,0,N);sh.addColorStop(0,"rgba(255,255,255,.45)");sh.addColorStop(.5,"rgba(255,255,255,0)");sh.addColorStop(1,"rgba(0,0,0,.35)");g.fillStyle=sh;g.beginPath();g.roundRect(46,36,N-92,N-92,96);g.fill();
  g.save();g.shadowColor="rgba(0,0,0,.5)";g.shadowBlur=14;g.shadowOffsetY=8;g.drawImage(im,136,126,240,240);g.restore()}
 else g.drawImage(im,64,64,N-128,N-128);
 URL.revokeObjectURL(u);return k}
{const _bg2=buildGrid;buildGrid=function(){_bg2();if(tab!=="icons")return;const g=$("#grid");g.innerHTML="";
 const s=document.createElement("div");s.className="it";s.style.gridColumn="1/-1";s.innerHTML=`<div style="padding:8px"><div class="row"><button id="sc3" class="${sicStyle==="3d"?"on":""}">شكل 3D تقريبي</button><button id="scf" class="${sicStyle==="flat"?"on":""}">مسطح بلون الشعار</button></div><div style="color:var(--mu);font-size:11px;margin-top:4px;line-height:1.6">${Object.keys(SIC).length} أيقونة (simple-icons، CC0). الشعارات علامات تجارية لأصحابها، استخدمها بحذر. شكل 3D هنا تأثير ظل وتدرج مرسوم بالكود، مش مجسم حقيقي.</div></div>`;g.appendChild(s);
 $("#sc3").onclick=()=>{sicStyle="3d";buildGrid()};$("#scf").onclick=()=>{sicStyle="flat";buildGrid()};
 Object.keys(SIC).forEach(slug=>{const ph=document.createElement("div");ph.style.cssText="height:70px;display:flex;align-items:center;justify-content:center";const it=item(SIC[slug][0],ph,async()=>{try{const k=await sicRender(slug,sicStyle);const im=new Image();im.src=k.toDataURL();await im.decode();snap();addClip({type:"media",track:"media",kind:"image",name:SIC[slug][0],el:im,p:{sc:.5}});buildTL();req()}catch(e){toast("محتاج إنترنت لتحميل الأيقونة")}});g.appendChild(it);
  sicRender(slug,sicStyle).then(k=>{k.style.cssText="height:70px;width:70px";ph.appendChild(k)}).catch(()=>{ph.textContent="⚠"})})}}

// ===== simple background removal for still images (corner-colour flood fill; works on plain backgrounds only) =====
async function bgCut(c,tol){const el=c.el;if(!el||!(c.kind==="image"||el.tagName==="IMG"))return toast("متاح للصور بس");const W=el.naturalWidth||el.width,H=el.naturalHeight||el.height,sc=Math.min(1,1600/Math.max(W,H)),w=Math.round(W*sc),h=Math.round(H*sc);
 const k=document.createElement("canvas");k.width=w;k.height=h;const g=k.getContext("2d",{willReadFrequently:true});g.drawImage(el,0,0,w,h);const id=g.getImageData(0,0,w,h),d=id.data;
 const px=(x,y)=>(y*w+x)*4;const cs=[[0,0],[w-1,0],[0,h-1],[w-1,h-1]].map(([x,y])=>d.slice(px(x,y),px(x,y)+3));
 const seen=new Uint8Array(w*h),st=[];const near=(i)=>cs.some(r=>Math.hypot(d[i]-r[0],d[i+1]-r[1],d[i+2]-r[2])<=tol);
 const push=(x,y)=>{const p=y*w+x;if(!seen[p]&&near(p*4)){seen[p]=1;st.push(p)}};
 for(let x=0;x<w;x++){push(x,0);push(x,h-1)}for(let y=0;y<h;y++){push(0,y);push(w-1,y)}
 while(st.length){const p=st.pop(),x=p%w,y=(p/w)|0;if(x>0)push(x-1,y);if(x<w-1)push(x+1,y);if(y>0)push(x,y-1);if(y<h-1)push(x,y+1)}
 let cut=0;for(let p=0;p<w*h;p++)if(seen[p]){d[p*4+3]=0;cut++}
 // soften edge by 1px
 for(let y=1;y<h-1;y++)for(let x=1;x<w-1;x++){const p=y*w+x;if(!seen[p]&&(seen[p-1]||seen[p+1]||seen[p-w]||seen[p+w]))d[p*4+3]=150}
 g.putImageData(id,0,0);const im=new Image();im.src=k.toDataURL("image/png");await im.decode();snap();c.el=im;c.p.cut=1;req();toast(`اتشال ${Math.round(cut*100/(w*h))}% من الصورة كخلفية`);return cut/(w*h)}
function bcBuild(){const c=sel();if(!c||c.type!=="media"||!(c.kind==="image"||(c.el&&c.el.tagName==="IMG")))return;const el=$("#insp");if(el.querySelector("#bcB"))return;
 el.insertAdjacentHTML("beforeend",`<div class="tcard" id="bcB" style="margin-top:10px"><h3>${IG('scissors',14)} شيل الخلفية (بسيط)</h3><label>الحساسية</label><input type="range" id="bcT" min="8" max="120" value="40"><div class="tb"><button id="bcG">شيل الخلفية</button></div><p style="color:var(--mu);font-size:11px;line-height:1.6;margin:4px 0 0">بيشتغل كويس لو الخلفية لون واحد أو قريب منه (حواف الصورة). مش بيفصل شخص من خلفية معقدة، ده محتاج موديل ذكاء اصطناعي وهييجي في مرحلة لاحقة. يمكنك التراجع بـ Ctrl+Z.</p></div>`);
 $("#bcG").onclick=()=>bgCut(c,+$("#bcT").value)}
 const _i3=insp;
 window.insp=function(){_i3();try{bcBuild()}catch(e){}};
 try{const _bh=document.getElementById("insp");if(_bh)new MutationObserver(function(){try{bcBuild()}catch(e){}}).observe(_bh,{childList:true,subtree:true})}catch(e){}

// ===== in-editor voice-over via the user's OWN Gemini key (key stays in this browser's localStorage; never in the repo) =====
const GV=[["Charon","Informative"],["Zephyr","Bright"],["Puck","Upbeat"],["Kore","Firm"],["Fenrir","Excitable"],["Leda","Youthful"],["Orus","Firm"],["Aoede","Breezy"],["Callirrhoe","Easy-going"],["Autonoe","Bright"],["Enceladus","Breathy"],["Iapetus","Clear"],["Umbriel","Easy-going"],["Algieba","Smooth"],["Despina","Smooth"],["Erinome","Clear"],["Algenib","Gravelly"],["Rasalgethi","Informative"],["Laomedeia","Upbeat"],["Achernar","Soft"],["Alnilam","Firm"],["Schedar","Even"],["Gacrux","Mature"],["Pulcherrima","Forward"],["Achird","Friendly"],["Zubenelgenubi","Casual"],["Vindemiatrix","Gentle"],["Sadachbia","Lively"],["Sadaltager","Knowledgeable"],["Sulafat","Warm"]];
const TTSM="gemini-3.8-flash-tts",TTSURL="https://generativelanguage.googleapis.com/v1beta/interactions";
function ttsSplit(t,max=4500){const out=[];let cur="";for(const s of t.split(/(?<=[.!?؟۔\n])/)){if((cur+s).length>max&&cur){out.push(cur);cur=""}cur+=s}if(cur.trim())out.push(cur);return out.map(x=>x.trim()).filter(Boolean)}
async function ttsOne(text,voice,style,key){
 const body={model:TTSM,input:[{type:"user_input",content:[{type:"text",text,annotations:style?[{type:"speech_metadata",style}]:[]}]}],response_format:{type:"audio"},generation_config:{speech_config:[{voice}]}};
 const r=await fetch(TTSURL,{method:"POST",headers:{"x-goog-api-key":key,"Content-Type":"application/json"},body:JSON.stringify(body)});
 const j=await r.json().catch(()=>({}));if(!r.ok)throw new Error(j.error?.message||("HTTP "+r.status));
 let d=null;for(const s of j.steps||[])for(const c of s.content||[])if(c.type==="audio"&&c.data)d=c.data;if(!d)throw new Error("الرد مفيهوش صوت");
 const bin=atob(d),u=new Uint8Array(bin.length);for(let i=0;i<bin.length;i++)u[i]=bin.charCodeAt(i);return await ac().decodeAudioData(u.buffer)}
function ttsConcat(bufs){if(bufs.length===1)return bufs[0];const sr=bufs[0].sampleRate,n=bufs.reduce((s,b)=>s+b.length+Math.round(sr*.25),0),o=ac().createBuffer(1,n,sr),ch=o.getChannelData(0);let p=0;for(const b of bufs){ch.set(b.getChannelData(0),p);p+=b.length+Math.round(sr*.25)}return o}
// ===== v0.10.0: quick controls, 3-axis rotation, preview context menu, non-destructive crop on preview =====
window.__cropEdit=null;
const cropOf=c=>({x0:c.p.kx0||0,y0:c.p.ky0||0,x1:c.p.kx1??1,y1:c.p.ky1??1});
function cropStart(c){if(c.type!=="media")return;window.__cropEdit=c.id;S.sel=c.id;buildTL();insp();qcShow();req();toast("اسحب حواف أو زوايا الإطار على المعاينة. دوس تم لما تخلص")}
function cropEnd(){window.__cropEdit=null;qcShow();insp();req()}
function cropReset(c){snap();delete c.p.kx0;delete c.p.ky0;delete c.p.kx1;delete c.p.ky1;insp();req()}
{const _sb=selBox;selBox=function(){const c=sel();if(window.__cropEdit&&c&&c.id===window.__cropEdit&&c.type==="media"){const b=gbox(c);if(!b)return;const k=kcss(),r=cropOf(c);
  const W=(fx,fy)=>toWorld(b,(fx-.5)*b.w,(fy-.5)*b.h);cx.save();cx.setTransform(S.q,0,0,S.q,0,0);
  cx.beginPath();[[0,0],[1,0],[1,1],[0,1]].forEach(([a,b2],i)=>{const p=W(a,b2);i?cx.lineTo(p[0],p[1]):cx.moveTo(p[0],p[1])});cx.closePath();
  [[r.x0,r.y0],[r.x0,r.y1],[r.x1,r.y1],[r.x1,r.y0]].forEach(([a,b2],i)=>{const p=W(a,b2);i?cx.lineTo(p[0],p[1]):cx.moveTo(p[0],p[1])});cx.closePath();cx.fillStyle="rgba(0,0,0,.6)";cx.fill("evenodd");
  cx.lineWidth=2.5*k;cx.strokeStyle="#ffd166";cx.setLineDash([]);cx.beginPath();[[r.x0,r.y0],[r.x1,r.y0],[r.x1,r.y1],[r.x0,r.y1]].forEach(([a,b2],i)=>{const p=W(a,b2);i?cx.lineTo(p[0],p[1]):cx.moveTo(p[0],p[1])});cx.closePath();cx.stroke();
  for(const[hx,hy]of cropHandles(r)){const p=W(hx,hy);cx.beginPath();cx.rect(p[0]-9*k,p[1]-9*k,18*k,18*k);cx.fillStyle="#ffd166";cx.fill();cx.strokeStyle="#fff";cx.lineWidth=2*k;cx.stroke()}cx.restore();return}
  _sb()}}
const cropHandles=r=>{const mx=(r.x0+r.x1)/2,my=(r.y0+r.y1)/2;return[[r.x0,r.y0],[mx,r.y0],[r.x1,r.y0],[r.x1,my],[r.x1,r.y1],[mx,r.y1],[r.x0,r.y1],[r.x0,my]]};
{let dr=null;const pt=e=>{const r=cv.getBoundingClientRect();return[(e.clientX-r.left)/r.width*S.w,(e.clientY-r.top)/r.height*S.h]};
 cv.addEventListener("pointerdown",e=>{const c=sel();if(!window.__cropEdit||!c||c.id!==window.__cropEdit)return;e.stopImmediatePropagation();e.preventDefault();const b=gbox(c);if(!b)return;const[x,y]=pt(e),k=kcss(),[lx,ly]=toLocal(b,x,y),fx=lx/b.w+.5,fy=ly/b.h+.5,r=cropOf(c);
  let hit=-1;cropHandles(r).forEach(([hx,hy],i)=>{if(Math.hypot((hx-fx)*b.w,(hy-fy)*b.h)<24*k&&hit<0)hit=i});
  let mode=hit>=0?hit:(fx>r.x0&&fx<r.x1&&fy>r.y0&&fy<r.y1?"m":null);if(mode===null)return;snap();dr={c,b,mode,fx0:fx,fy0:fy,r,id:e.pointerId};cv.setPointerCapture(e.pointerId)},true);
 cv.addEventListener("pointermove",e=>{if(!dr||e.pointerId!==dr.id)return;e.stopImmediatePropagation();const{c,b,mode,r}=dr,[x,y]=pt(e),[lx,ly]=toLocal(b,x,y),fx=clamp(lx/b.w+.5),fy=clamp(ly/b.h+.5),m=.04;let n={...r};
  if(mode==="m"){const dx=fx-dr.fx0,dy=fy-dr.fy0,w=r.x1-r.x0,h=r.y1-r.y0;n.x0=clamp(r.x0+dx,0,1-w);n.y0=clamp(r.y0+dy,0,1-h);n.x1=n.x0+w;n.y1=n.y0+h}
  else{const L=[0,1,2,7].includes(mode),R=[2,3,4].includes(mode),T=[0,1,2].includes(mode),B=[4,5,6].includes(mode),Lf=[0,6,7].includes(mode);
   if(Lf)n.x0=Math.min(fx,r.x1-m);if(R)n.x1=Math.max(fx,r.x0+m);if(T)n.y0=Math.min(fy,r.y1-m);if(B)n.y1=Math.max(fy,r.y0+m)}
  c.p.kx0=n.x0;c.p.ky0=n.y0;c.p.kx1=n.x1;c.p.ky1=n.y1;req()},true);
 const up=e=>{if(dr&&e.pointerId===dr.id){dr=null;insp()}};cv.addEventListener("pointerup",up,true);cv.addEventListener("pointercancel",up,true)}
addEventListener("keydown",e=>{if(e.key==="Escape"&&window.__cropEdit)cropEnd()});
// quick controls box
const qc=document.createElement("div");qc.id="qc";
qc.style.cssText="position:fixed;z-index:60;display:none;flex-direction:column;gap:8px;padding:10px 12px;border-radius:18px;background:linear-gradient(160deg,#252a4af2,#161a32f5);backdrop-filter:blur(10px);border:1px solid #ffffff22;color:#fff;font-size:12px;box-shadow:0 14px 30px #000a,inset 0 1px 0 #ffffff26;direction:rtl;touch-action:none;min-width:170px";
document.body.appendChild(qc);
const QCK="goby.qc.v1";
let QCS=(()=>{try{return JSON.parse(localStorage.getItem(QCK)||"{}")}catch(e){return {}}})();
const qcSave=()=>{try{localStorage.setItem(QCK,JSON.stringify(QCS))}catch(e){}};
function qcApply(){
 const sc=QCS.sc||1;
 qc.style.fontSize=(12*sc)+"px";
 qc.querySelectorAll("input[type=range]").forEach(r=>{r.style.width=(118*sc)+"px"});
 qc.querySelectorAll(".qcl,.qcv").forEach(e=>{e.style.fontSize=(11*sc)+"px"});
 if(QCS.x!=null&&QCS.y!=null){qc.style.left=QCS.x+"px";qc.style.top=QCS.y+"px";qc.dataset.pinned="1"}
}
function qcWire(){
 const hd=qc.querySelector("#qcHd"),rs=qc.querySelector("#qcRs");
 if(hd)hd.onpointerdown=e=>{
  if(e.target.closest("button"))return;
  e.preventDefault();const r=qc.getBoundingClientRect(),dx=e.clientX-r.left,dy=e.clientY-r.top;
  try{hd.setPointerCapture(e.pointerId)}catch(_){}
  const mv=ev=>{QCS.x=Math.max(0,Math.min(innerWidth-40,ev.clientX-dx));QCS.y=Math.max(0,Math.min(innerHeight-40,ev.clientY-dy));qc.style.left=QCS.x+"px";qc.style.top=QCS.y+"px"};
  const up=()=>{hd.removeEventListener("pointermove",mv);hd.removeEventListener("pointerup",up);qcSave()};
  hd.addEventListener("pointermove",mv);hd.addEventListener("pointerup",up);
 };
 if(rs)rs.onpointerdown=e=>{
  e.preventDefault();try{rs.setPointerCapture(e.pointerId)}catch(_){}
  const x0=e.clientX,s0=QCS.sc||1;
  const mv=ev=>{QCS.sc=Math.max(.75,Math.min(1.9,s0+(ev.clientX-x0)/140));qcApply()};
  const up=()=>{rs.removeEventListener("pointermove",mv);rs.removeEventListener("pointerup",up);qcSave()};
  rs.addEventListener("pointermove",mv);rs.addEventListener("pointerup",up);
 };
}
function qcShow(){const c=sel();const ok=c&&boxy(c);if(!ok){qc.style.display="none";return}
 const P=curP(c);
 if(window.__cropEdit===c.id){qc.innerHTML=`<div class="qchd" id="qcHd"><span class="qcgrip">⠿</span><b>وضع القص</b></div><div class="ds-acts" style="margin-top:6px"><button class="ds-btn pri" id="qcD">تم</button><button class="ds-btn gh" id="qcR">إعادة ضبط</button></div><i class="qcrs" id="qcRs"></i>`;qc.style.display="flex";qcApply();qcWire();$("#qcD").onclick=cropEnd;$("#qcR").onclick=()=>cropReset(c)}
 else{
  qc.innerHTML=`<div class="qchd" id="qcHd"><span class="qcgrip">⠿</span><b>معاينة سريعة</b><span class="qchint" id="qcHint">اسحب من هنا للنقل · الزاوية للتكبير</span></div>
   <div class="qcrow"><span class="qcl">تكبير</span><b class="qcv" id="qsv">${Math.round((P.sc||1)*100)}%</b><input id="qs" type="range" min="10" max="400" value="${Math.round((P.sc||1)*100)}"></div>
   <div class="qcrow"><span class="qcl">الشفافية</span><b class="qcv" id="qov">${Math.round((P.op??1)*100)}%</b><input id="qo" type="range" min="0" max="100" value="${Math.round((P.op??1)*100)}"></div>
   <i class="qcrs" id="qcRs"></i>`;
  qc.style.display="flex";qcApply();qcWire();
  $("#qs").oninput=e=>{setProp(c,"sc",+e.target.value/100);$("#qsv").textContent=e.target.value+"%";req()};$("#qs").onchange=()=>snap();
  $("#qo").oninput=e=>{setProp(c,"op",+e.target.value/100);$("#qov").textContent=e.target.value+"%";req()};$("#qo").onchange=()=>snap();
 }
 if(QCS.x==null){const r=cv.getBoundingClientRect();qc.style.left=Math.max(4,r.left+r.width/2-qc.offsetWidth/2)+"px";qc.style.top=Math.max(4,r.top+6)+"px"}}

{(window.INSP_AFTER=window.INSP_AFTER||[]).push(function(){qcShow();const c=sel();if(!c||!(c.type==="media"||c.type==="text"||c.type==="shape"))return;const el=$("#insp");if(el.querySelector("#rotB"))return;
 const P=curP(c),dg=a=>Math.round(((a%360)+360)%360),z=dg((P.rot||0)*(c.kf&&c.kf.rot?1:180/Math.PI));
 el.insertAdjacentHTML("beforeend",`<div class="tcard" id="rotB" style="margin-top:10px"><h3>⟳ تدوير 360° (X/Y/Z)</h3><div class="tb"><button data-q="l">↶ 90 يسار</button><button data-q="r">↷ 90 يمين</button><button data-q="h">قلب أفقي</button><button data-q="v">قلب رأسي</button></div>
 <label>Z (في مستوى الشاشة) <b id="rzv">${z}°</b></label><input type="range" id="rz" min="0" max="360" value="${z}"><label>X (ميل رأسي) <b id="rxv">${dg(P.rx||0)}°</b></label><input type="range" id="rx" min="0" max="360" value="${dg(P.rx||0)}"><label>Y (ميل أفقي) <b id="ryv">${dg(P.ry||0)}°</b></label><input type="range" id="ry" min="0" max="360" value="${dg(P.ry||0)}">
 <p style="color:var(--mu);font-size:11px;line-height:1.6;margin:4px 0 0">Z تدوير حقيقي. X وY تقريب ثنائي الأبعاد (تقصير وميل)، مش منظور 3D حقيقي.</p></div>`);
 const setZ=d=>{setProp(c,"rot",d*(c.kf&&c.kf.rot?1:Math.PI/180))};
 $("#rz").oninput=e=>{setZ(+e.target.value);$("#rzv").textContent=e.target.value+"°";req()};$("#rx").oninput=e=>{c.p.rx=+e.target.value;$("#rxv").textContent=e.target.value+"°";req()};$("#ry").oninput=e=>{c.p.ry=+e.target.value;$("#ryv").textContent=e.target.value+"°";req()};
 ["rz","rx","ry"].forEach(i=>$("#"+i).onchange=()=>snap());
 el.querySelectorAll("[data-q]").forEach(b=>b.onclick=()=>{snap();const q=b.dataset.q;if(q==="l")setZ(dg((P.rot||0)*(c.kf&&c.kf.rot?1:180/Math.PI)-90));if(q==="r")setZ(dg((P.rot||0)*(c.kf&&c.kf.rot?1:180/Math.PI)+90));if(q==="h")c.p.ry=((c.p.ry||0)+180)%360;if(q==="v")c.p.rx=((c.p.rx||0)+180)%360;insp();req()});
 if(c.type==="media"){const cr=cropOf(c);el.insertAdjacentHTML("beforeend",`<div class="tcard" id="cropB" style="margin-top:10px"><h3>▣ قص (غير مدمر)</h3><div class="tb"><button id="cpE">${cr.x0||cr.y0||cr.x1<1||cr.y1<1?"عدّل القص":"ابدأ القص"}</button><button id="cpR">إلغاء القص</button></div><p style="color:var(--mu);font-size:11px;line-height:1.6;margin:4px 0 0">القص على العنصر ده بس على التايم لاين. الملف الأصلي ما بيتغيرش، وتقدر ترجع وتعدل في أي وقت.</p></div>`);$("#cpE").onclick=()=>cropStart(c);$("#cpR").onclick=()=>cropReset(c)}})}
addEventListener("resize",()=>qcShow());
// preview context menu + new items
{const _sc=showCM;showCM=function(x,y,c){_sc(x,y,c);if(!["text","shape","media"].includes(c.type))return;const add=(l,f)=>{const b=document.createElement("button");b.innerHTML=ICON("fx",24)+"<span>"+l+"</span>";b.onclick=()=>{hideCM();f()};cm.insertBefore(b,cm.lastElementChild.previousElementSibling||null)};
  add(c.p.sh?"إلغاء الظل":"إضافة ظل",()=>{snap();c.p.sh=c.p.sh?undefined:24;insp();req()});
  add(c.p.ac?"إلغاء اللون التلقائي":"لون تلقائي",()=>{snap();c.p.ac=c.p.ac?undefined:1;insp();req()});
  if(c.type==="media"&&c.kind==="image")add("شيل خلفية الصورة",()=>bgCut(c,40));
  if(c.type==="media")add(c.p.kx0||c.p.ky0||c.p.kx1<1||c.p.ky1<1?"تعديل القص":"قص (على المعاينة)",()=>cropStart(c))}}
cv.addEventListener("contextmenu",e=>{if(S.playing)return;const r=cv.getBoundingClientRect(),x=(e.clientX-r.left)/r.width*S.w,y=(e.clientY-r.top)/r.height*S.h,h=hitClip(x,y);if(!h)return;e.preventDefault();cmOpen(e.clientX,e.clientY,h)});

// ===== floating / pinnable / resizable preview =====
{const prev=$("#prev");prev.style.position="relative";prev.style.overflow="hidden";
 let PV={on:false,x:20,y:40,w:260,lock:false};try{PV={...PV,...JSON.parse(localStorage.montage_pv||"{}")}}catch(e){}
 const bar=document.createElement("div");bar.id="pvBar";bar.style.cssText="position:absolute;z-index:7;display:none;height:26px;align-items:center;gap:6px;padding:0 8px;border-radius:10px 10px 0 0;background:linear-gradient(160deg,#4b5cff,#8a4bff);color:#fff;font-size:10px;white-space:nowrap;overflow:hidden;touch-action:none;cursor:grab;user-select:none;direction:rtl";
 bar.innerHTML=`<span style="flex:1;overflow:hidden">⠿ اسحب</span><button id="pvLk" style="padding:0 6px;background:#0004;border-radius:6px">${IG('pin',14)}</button><button id="pvDk" style="padding:0 6px;background:#0004;border-radius:6px">⤓ تثبيت مكانها</button>`;
 const hd=document.createElement("div");hd.id="pvH";hd.style.cssText="position:absolute;z-index:7;display:none;width:22px;height:22px;border-radius:6px;background:#ffd166;border:2px solid #fff;touch-action:none;cursor:nwse-resize";
 prev.appendChild(bar);prev.appendChild(hd);
 const save=()=>localStorage.montage_pv=JSON.stringify(PV);
 const clampPV=()=>{const R=prev.getBoundingClientRect();PV.w=Math.max(100,Math.min(PV.w,R.width-10,(R.height-34)*S.w/S.h));const h=PV.w*S.h/S.w;PV.x=Math.max(0,Math.min(PV.x,R.width-PV.w));PV.y=Math.max(28,Math.min(PV.y,R.height-h))};
 window.applyPV=function(){const on=PV.on;if(!on){cv.style.position=cv.style.left=cv.style.top=cv.style.width=cv.style.height=cv.style.zIndex="";cv.style.maxWidth=cv.style.maxHeight="";bar.style.display=hd.style.display="none";$("#bFl")&&($("#bFl").classList.remove("on"));return}
  clampPV();Object.assign(cv.style,{position:"absolute",left:PV.x+"px",top:PV.y+"px",width:PV.w+"px",height:"auto",maxWidth:"none",maxHeight:"none",zIndex:5});const h=PV.w*S.h/S.w;
  Object.assign(bar.style,{display:"flex",left:PV.x+"px",top:(PV.y-26)+"px",width:PV.w+"px",cursor:PV.lock?"default":"grab"});Object.assign(hd.style,{display:PV.lock?"none":"block",left:(PV.x+PV.w-14)+"px",top:(PV.y+h-14)+"px"});
  $("#pvLk").innerHTML=(PV.lock?IGF("lock",13):IG("pin",13))+" "+(PV.lock?"مثبت":"تثبيت");$("#bFl")&&$("#bFl").classList.add("on")};
 let dg=null;bar.addEventListener("pointerdown",e=>{if(PV.lock||e.target.tagName==="BUTTON")return;dg={m:"m",x:e.clientX,y:e.clientY,px:PV.x,py:PV.y};bar.setPointerCapture(e.pointerId)});
 bar.addEventListener("pointermove",e=>{if(!dg||dg.m!=="m")return;PV.x=dg.px+e.clientX-dg.x;PV.y=dg.py+e.clientY-dg.y;applyPV()});bar.addEventListener("pointerup",()=>{if(dg){dg=null;save()}});
 hd.addEventListener("pointerdown",e=>{if(PV.lock)return;dg={m:"r",x:e.clientX,w:PV.w};hd.setPointerCapture(e.pointerId)});
 hd.addEventListener("pointermove",e=>{if(!dg||dg.m!=="r")return;PV.w=dg.w+(e.clientX-dg.x);applyPV();req()});hd.addEventListener("pointerup",()=>{if(dg){dg=null;save()}});
 $("#pvLk").onclick=()=>{PV.lock=!PV.lock;save();applyPV()};$("#pvDk").onclick=()=>{PV.on=false;save();applyPV()};
 $("#ctl").insertAdjacentHTML("beforeend",`<button id="bFl" title="معاينة عائمة">⧉ عائمة</button>`);
 $("#bFl").onclick=()=>{if(!PV.on){const R=prev.getBoundingClientRect(),c=cv.getBoundingClientRect();PV.x=c.left-R.left;PV.y=c.top-R.top;PV.w=c.width;PV.on=true}else PV.on=false;save();applyPV();req()};
 const _sz=sizeCanvas;sizeCanvas=function(){_sz();applyPV()};addEventListener("resize",()=>PV.on&&applyPV());
 window.__pv=PV;if(PV.on)setTimeout(applyPV,50)}

// ===== Lottie import (lottie-web MIT, loaded lazily from CDN on first .json import) =====
let _lotP=null;function lotLoad(){return _lotP||(_lotP=new Promise((ok,no)=>{const s=document.createElement("script");s.src="./vendor/lottie.min.js";s.onload=()=>ok(window.lottie);s.onerror=()=>{_lotP=null;no(new Error("مكتبة Lottie مش موجودة في vendor"))};document.head.appendChild(s)}))}
async function lottieAdd(f){const d=JSON.parse(await f.text());if(!(d&&d.v&&Array.isArray(d.layers)))throw new Error("الملف ده مش Lottie صالح");const L=await lotLoad();
 const k=document.createElement("canvas");const sc=Math.min(2,1080/Math.max(d.w||512,d.h||512));k.width=Math.round((d.w||512)*sc);k.height=Math.round((d.h||512)*sc);const g=k.getContext("2d");g.scale(sc,sc);
 const an=L.loadAnimation({renderer:"canvas",loop:false,autoplay:false,animationData:d,rendererSettings:{context:g,clearCanvas:true,scaleMode:"noScale"}});
 await new Promise(r=>{if(an.isLoaded)r();else{an.addEventListener("DOMLoaded",r);setTimeout(r,1500)}});an.goToAndStop(0,true);
 const dur=Math.max(.5,Math.min(60,an.totalFrames/(an.frameRate||30)));snap();addClip({type:"media",track:"media",kind:"image",el:k,lot:an,name:f.name,dur,p:{fit:"contain"}});buildTL();req();toast("اتضاف Lottie: "+dur.toFixed(1)+" ث")}
{const _imp=importFiles;importFiles=async function(files){const rest=[];for(const f of files){if(/\.(json|lottie)$/i.test(f.name)){try{await lottieAdd(f)}catch(e){toast(e.message)}}else rest.push(f)}if(rest.length)return _imp(rest)}}

// ===== captions: script auto-split, SRT import/export, animation presets (all in-house) =====
const CAPP=[["كلاسيك كبسولة",{size:64,col:"#ffffff",pill:"#000b",anim:"fadeUp",animOut:"none",animD:.25}],["يوتيوب أصفر",{size:70,col:"#ffe14d",stroke:"#000",anim:"pop",animD:.2}],["نيون",{size:68,col:"#ffffff",glow:"#6c8cff",anim:"blurIn",animD:.3}],["كتابة حرف حرف",{size:64,col:"#ffffff",pill:"#000a",anim:"type",animD:.6}],["انزلاق يمين",{size:64,col:"#ffffff",pill:"#e63a7acc",anim:"slideR",animD:.3}],["سقوط مرتد",{size:68,col:"#fff",stroke:"#111",anim:"drop",animD:.5}],["زوم",{size:72,col:"#fff",stroke:"#000",anim:"zoom",animD:.3}],["بسيط",{size:58,col:"#ffffff",anim:"fadeUp",animD:.2}]];
let capSel=0;
function capClips(){return S.clips.filter(c=>c.type==="text"&&c.cap).sort((a,b)=>a.start-b.start)}
function capSplit(txt,maxW){const words=txt.replace(/\s+/g," ").trim().split(" ").filter(Boolean),out=[];let cur=[];for(const w of words){cur.push(w);if(cur.length>=maxW||/[.!?؟،,:؛]$/.test(w)){out.push(cur.join(" "));cur=[]}}if(cur.length)out.push(cur.join(" "));return out}
let capMode="line";
function capAdd(lines,start,span){snap();const p=CAPP[capSel][1];
 const flat=[];lines.forEach((l,li)=>l.split(" ").filter(Boolean).forEach(s=>flat.push({s,li})));
 const tot=flat.reduce((a,w)=>a+Math.max(2,w.s.length)+1,0),unit=span?span/tot:.07;let t=start;
 flat.forEach(w=>{w.d=Math.max(.18,(Math.max(2,w.s.length)+1)*unit);w.t=t;t+=w.d});
 let n=0;
 lines.forEach((l,li)=>{const ws=flat.filter(w=>w.li===li);if(!ws.length)return;const st=ws[0].t,last=ws[ws.length-1],en=last.t+last.d;
  addClip({type:"text",track:"text",text:l,start:st,dur:en-st,cap:true,words:ws.map(w=>({s:w.s,t:+(w.t-st).toFixed(3),d:+w.d.toFixed(3)})),p:{...p,size:capSize(p.size),y:CAPY,cm:capMode}},false);n++});
 buildTL();req();toast(n+" سطر ترجمة")}
function capApply(){snap();capClips().forEach(c=>{const y=c.p.y;c.p={...CAPP[capSel][1],y,cm:capMode};if(!c.words||!c.words.length)c.words=capWords(c.text,c.dur)});req();insp();toast("اتطبق الستايل على "+capClips().length+" سطر")}
const fmtT=s=>{s=Math.max(0,s);const h=Math.floor(s/3600),m=Math.floor(s%3600/60),sc=Math.floor(s%60),ms=Math.round((s%1)*1000);return String(h).padStart(2,"0")+":"+String(m).padStart(2,"0")+":"+String(sc).padStart(2,"0")+","+String(ms).padStart(3,"0")};
function srtPrefs(){try{return JSON.parse(localStorage.getItem("goby.srt")||"{}")||{}}catch(e){return{}}}
function srtSavePrefs(p){try{localStorage.setItem("goby.srt",JSON.stringify(p))}catch(e){}}
function capBuildSRT(){
 let cs=capClips(); if(!cs.length)cs=S.clips.filter(c=>c.type==="text");
 const pr=srtPrefs(),wrap=Math.max(10,+pr.wrap||42),off=+pr.offset||0;
 const clean=t=>String(t||"").replace(/<[^>]*>/g," ").replace(/[\u200b\u200e\u200f]/g,"").replace(/\s+/g," ").trim();
 let rows=cs.map(c=>({s:Math.max(0,c.start+off),e:Math.max(0,c.start+c.dur+off),t:clean(c.text)})).filter(r=>r.t&&(r.e-r.s)>0.05).sort((a,b)=>a.s-b.s);
 let fixed=0,dropped=cs.length-rows.length;
 for(let i=0;i<rows.length-1;i++){if(rows[i].e>rows[i+1].s){rows[i].e=Math.max(rows[i].s+0.08,rows[i+1].s-0.01);fixed++}}
 const wrapLine=(t,n)=>{const w=t.split(" ");if(t.length<=n||w.length<2)return t;let a="",b="";for(const x of w){if((a+" "+x).trim().length<=n)a=(a+" "+x).trim();else b=(b+" "+x).trim()}return b?a+"\n"+b:a};
 const body=rows.map((r,i)=>`${i+1}\n${fmtT(r.s)} --> ${fmtT(r.e)}\n${wrapLine(r.t,wrap)}\n`).join("\n");
 return {text:body,count:rows.length,fixed,dropped,wrap,offset:off};
}
function capExport(){
 const r=capBuildSRT();
 if(!r.count)return toast("مفيش نصوص للتصدير");
 const nm=((typeof cur!=="undefined"&&cur&&cur.name)?cur.name:"montage").replace(/[\\/:*?"<>|]+/g,"-").slice(0,60)||"montage";
 const u=URL.createObjectURL(new Blob(["\ufeff"+r.text],{type:"text/plain;charset=utf-8"})),a=document.createElement("a");a.href=u;a.download=nm+".srt";a.click();setTimeout(()=>URL.revokeObjectURL(u),2000);
 toast("اتصدر SRT: "+r.count+" سطر"+(r.fixed?" · "+r.fixed+" تراكب اتصلح":"")+(r.dropped?" · "+r.dropped+" سطر فاضي اتشال":"")+" · "+r.wrap+" حرف/سطر");
 return r;
}
window.SRTX={exportNow:capExport,build:capBuildSRT,prefs:srtPrefs,save:srtSavePrefs};
{const _is=importSRT;importSRT=function(txt){const before=new Set(S.clips.map(c=>c.id));_is(txt);S.clips.forEach(c=>{if(!before.has(c.id)&&c.type==="text"){c.cap=true;c.words=capWords(c.text,c.dur);c.p={...CAPP[capSel][1],size:capSize(CAPP[capSel][1].size),y:CAPY,cm:capMode}}});buildTL();req()}}
{const _bg4=buildGrid;buildGrid=function(){_bg4();if(tab!=="cap")return;const g=$("#grid");g.innerHTML="";const d=document.createElement("div");d.className="it";d.style.gridColumn="1/-1";d.style.cursor="default";
 d.innerHTML=`<div style="padding:10px;font-size:12px;line-height:1.8"><b>1) ستايل الترجمة</b><select id="cpS" style="width:100%">${CAPP.map((x,i)=>`<option value="${i}"${i===capSel?" selected":""}>${x[0]}</option>`).join("")}</select><button id="cpA" style="width:100%">طبّق الستايل على كل الأسطر الحالية</button><label>طريقة العرض</label><select id="cpM" style="width:100%"><option value="line">سطر كامل، الكلمات بتظهر واحدة واحدة</option><option value="word">كلمة واحدة بس في الشاشة</option></select>
 <b>2) وزّع نص على التايم لاين</b><textarea id="cpT" rows="5" style="width:100%" placeholder="الصق النص هنا"></textarea><label>أقصى كلمات في السطر <b id="cpWv">6</b></label><input type="range" id="cpW" min="2" max="14" value="6"><div style="color:var(--mu);font-size:11px">لو اخترت مقطع صوت، النص بيتوزع على مدته. غير كده بيبدأ من المؤشر بسرعة قراءة تقريبية.</div><button id="cpG" style="width:100%">وزّع</button>
 <b>3) SRT</b><div class="row"><button id="cpI">استيراد SRT</button><button id="cpX">تصدير SRT</button></div><div class="row"><label style="flex:1;font-size:11px">أقصى حروف في السطر <input id="cpWr" type="number" min="16" max="80" step="1" style="width:64px"></label><label style="flex:1;font-size:11px">إزاحة التوقيت (ث) <input id="cpOf" type="number" step="0.05" style="width:64px"></label></div>${(window.__ASRDEV&&window.__ASRDEV())?'<div style="color:var(--mu);font-size:11px;margin-top:6px">تحويل الكلام لنص: زرار <b>«🎙 تفريغ الصوت»</b> في الشريط العلوي — بيشتغل بموديل محلي أوفلاين وبيطلع كابشنات على التايم لاين + ملف SRT.</div>':''}</div>`;g.appendChild(d);
 $("#cpS").onchange=e=>{capSel=+e.target.value};$("#cpM").value=capMode;$("#cpM").onchange=e=>{capMode=e.target.value};$("#cpA").onclick=capApply;$("#cpW").oninput=e=>$("#cpWv").textContent=e.target.value;
 $("#cpG").onclick=()=>{const t=$("#cpT").value.trim();if(!t)return toast("اكتب النص");const c=sel(),span=c&&c.type==="audio"?c.dur:0,st=c&&c.type==="audio"?c.start:S.t;capAdd(capSplit(t,+$("#cpW").value),st,span)};
 try{const _p=srtPrefs();$("#cpWr").value=_p.wrap||42;$("#cpOf").value=_p.offset||0;
  $("#cpWr").onchange=e=>{const p=srtPrefs();p.wrap=Math.max(10,Math.min(80,+e.target.value||42));srtSavePrefs(p);toast("أقصى حروف في السطر: "+p.wrap)};
  $("#cpOf").onchange=e=>{const p=srtPrefs();p.offset=+e.target.value||0;srtSavePrefs(p);toast("إزاحة التوقيت: "+p.offset+"ث")}}catch(e){}
 $("#cpX").onclick=capExport;$("#cpI").onclick=()=>{const i=document.createElement("input");i.type="file";i.accept=".srt,text/plain";i.onchange=async()=>{if(i.files[0])importSRT(await i.files[0].text())};i.click()}}}

// ================= BRAND / LOGO (in-house canvas, no libraries) =================
const APPNAME="Goby mon";
function logoFrame(g,S,t){
 g.clearRect(0,0,S,S);g.save();
 const cx=S/2,cy=S/2,bx=S*.34,r=S*.19,d=Math.max(2,S*.05),ph=t*.9;
 const hue=Math.sin(ph)*.5+.5;
 const gr=g.createLinearGradient(cx-bx,cy-bx,cx+bx,cy+bx);
 gr.addColorStop(0,`hsl(${218+hue*18},95%,62%)`);gr.addColorStop(.5,`hsl(${268+hue*14},92%,58%)`);gr.addColorStop(1,`hsl(${330-hue*20},95%,60%)`);
 g.translate(cx,cy);g.rotate(Math.sin(t*.6)*.10);g.scale(1+Math.sin(t*.9)*.03,1-Math.sin(t*.9)*.03);
 for(let i=d;i>0;i--){g.globalAlpha=.85;g.fillStyle=`hsl(${258},55%,${12+i/d*10}%)`;g.beginPath();g.roundRect(-bx+i*.55,-bx+i*.55,bx*2,bx*2,r);g.fill()}
 g.globalAlpha=1;g.fillStyle=gr;g.beginPath();g.roundRect(-bx,-bx,bx*2,bx*2,r);g.fill();
 const sh=g.createLinearGradient(0,-bx,0,bx);sh.addColorStop(0,"rgba(255,255,255,.38)");sh.addColorStop(.45,"rgba(255,255,255,0)");g.fillStyle=sh;g.beginPath();g.roundRect(-bx,-bx,bx*2,bx*2,r);g.fill();
 g.textAlign="center";g.textBaseline="middle";g.direction="ltr";
 g.font=`900 ${Math.round(S*.26)}px "Cairo","Tajawal",sans-serif`;
 g.fillStyle="rgba(0,0,0,.45)";g.fillText("GOBY",1.5,S*.06);
 g.fillStyle="#fff";g.fillText("GOBY",0,S*.04);
 g.font=`800 ${Math.round(S*.115)}px "Cairo","Tajawal",sans-serif`;g.fillStyle="rgba(255,255,255,.82)";g.fillText("MON",0,S*.235);
 const sw=g.createLinearGradient(-bx*1.4,-bx*1.4,bx*1.4,bx*1.4),o=((t*.35)%1)*2.8-1.4;
 sw.addColorStop(Math.max(0,Math.min(1,o)),"rgba(255,255,255,0)");sw.addColorStop(Math.max(0,Math.min(1,o+.12)),"rgba(255,255,255,.5)");sw.addColorStop(Math.max(0,Math.min(1,o+.24)),"rgba(255,255,255,0)");
 g.globalAlpha=.9;g.fillStyle=sw;g.beginPath();g.roundRect(-bx,-bx,bx*2,bx*2,r);g.fill();g.globalAlpha=1;
 g.restore()}
function logoStart(){
 const bt=document.getElementById("brandTxt");if(bt)bt.textContent=APPNAME;
 document.title=APPNAME;
 const cv=document.getElementById("logo3d");
 if(cv){const g=cv.getContext("2d"),t0=performance.now();
  /* الشعار بيرسم كل فريم (45–114 مللي للفريم). أثناء التفاعل بينزل لـ10 فريم/ثانية
     بدل 60 — نفس الحركة، بس مش بيزاحم دوسة المستخدم. */
  let _lLast=-1e9;
  const tick=(now)=>{now=now||performance.now();
   if(!(window.__GM_URG&&window.__GM_URG())||now-_lLast>100){_lLast=now;logoFrame(g,cv.width,(performance.now()-t0)/1000)}
   cv._raf=requestAnimationFrame(tick)};
  if(!matchMedia("(prefers-reduced-motion: reduce)").matches)tick();else logoFrame(g,cv.width,0)}
 try{const ic=document.createElement("canvas");ic.width=ic.height=128;logoFrame(ic.getContext("2d"),128,1.2);
  const l=document.querySelector('link[rel="icon"]')||document.head.appendChild(Object.assign(document.createElement("link"),{rel:"icon"}));l.href=ic.toDataURL("image/png")}catch(e){}
}
logoStart();

// ================= الشعار: حركة + فتح الموقع =================
const APP_SITE="https://fathymad55.github.io/goby-mon/";
function openSite(){
 try{if(window.montageNative&&window.montageNative.openExternal){window.montageNative.openExternal(APP_SITE);return}}catch(e){}
 try{window.open(APP_SITE,"_blank","noopener")}catch(e){location.href=APP_SITE}
}
function brandInit(){
 const b=document.getElementById("brand");if(!b||b._wired)return;b._wired=1;
 b.style.cursor="pointer";b.title="افتح موقع Goby mon";
 b.setAttribute("role","link");b.tabIndex=0;
 b.onclick=()=>openSite();
 b.onkeydown=e=>{if(e.key==="Enter"||e.key===" "){e.preventDefault();openSite()}};
}
brandInit();setTimeout(brandInit,600);setTimeout(brandInit,1800);


// ================= CONNECTION INDICATOR (green/red, live) =================
function connInit(){
 const host=document.getElementById("brand")||document.querySelector("header")||document.body;
 const el=document.createElement("span");el.id="conn";
 el.style.cssText="display:inline-flex;align-items:center;gap:6px;font:600 12px Cairo,Tajawal,sans-serif;padding:4px 10px;border-radius:999px;margin-inline-start:10px;border:1px solid transparent;transition:all .25s;vertical-align:middle";
 el.innerHTML='<i id="connDot" style="width:9px;height:9px;border-radius:50%;display:inline-block;background:#f43;box-shadow:0 0 8px #f43"></i><b id="connTxt" style="font-weight:700">جارٍ الفحص</b>';
 host.appendChild(el);
 const dot=el.querySelector("#connDot"),txt=el.querySelector("#connTxt");
 function paint(ok,checked){
  if(!checked){el.style.background="rgba(255,255,255,.06)";el.style.borderColor="rgba(255,255,255,.12)";el.style.color="#c9c9d6";dot.style.background="#8a8aa0";dot.style.boxShadow="none";txt.textContent="جارٍ الفحص";return}
  if(ok){el.style.background="rgba(34,197,94,.14)";el.style.borderColor="rgba(34,197,94,.45)";el.style.color="#7ef2a8";dot.style.background="#22c55e";dot.style.boxShadow="0 0 10px #22c55e,0 0 3px #22c55e";txt.textContent="متصل"}
  else{el.style.background="rgba(244,63,94,.14)";el.style.borderColor="rgba(244,63,94,.45)";el.style.color="#ff9aa9";dot.style.background="#f43";dot.style.boxShadow="0 0 10px #f43";txt.textContent="غير متصل"}}
 async function probe(){
  if(location.protocol==="file:"){paint(true,true);return}
  if(!navigator.onLine){paint(false,true);return}
  const urls=["version.json"];
  for(const u of urls){try{
   const c=new AbortController(),t=setTimeout(()=>c.abort(),4000);
   const r=await fetch(u+"?ping="+Date.now(),{method:"GET",cache:"no-store",signal:c.signal,mode:u.startsWith("http")&&location.protocol==="file:"?"no-cors":"cors"});
   clearTimeout(t);if(r.ok||r.type==="opaque"){paint(true,true);return}
  }catch(e){}}
  /* فشل الفحص مش معناه «غير متصل»: لو المتصفح شايف نفسه متصل بنعرض حالة محايدة بدل الأحمر */
  if(!navigator.onLine){paint(false,true);return}
  paint(false,false);}
 paint(false,false);probe();
 setTimeout(probe,4000);setTimeout(probe,12000);
 addEventListener("online",()=>{paint(false,false);probe()});
 addEventListener("offline",()=>paint(false,true));
 setInterval(probe,30000);
}
connInit();

// ================= أيقونات بدون نص + tooltips (اسم + اختصار) =================
const TIPS={bFl:["معاينة عائمة داخل المشهد",""],mvTog:["المكتبة ⇄ التايم لاين",""],bUndo:["تراجع","Ctrl+Z"],bRedo:["إعادة",""],bAspect:["نسبة الأبعاد: 9:16 → 16:9 → 1:1 → 4:5 → 4:3",""],bQ:["جودة المعاينة",""],bFloat:["معاينة عائمة",""],bPF:["ملفات المشروع",""],bInsp:["خصائص العنصر",""],bFonts:["مجلدات الخطوط",""],bCred:["المصادر والتراخيص",""],bExp2:["بث مباشر",""],bExp:["تصدير فيديو",""],bStart:["أول المشروع",""],bBack:["رجوع ثانية","←"],bFwd:["تقدّم ثانية","→"],play:["تشغيل / إيقاف","مسافة"],bLoop:["تكرار التشغيل",""],bFull:["شاشة كاملة",""],bAddV:["مسار فيديو جديد",""],bAddA:["مسار صوت جديد",""],bSplit:["قص عند المؤشر","S"],bTL:["قص قبل المؤشر","Q"],bTR:["قص بعد المؤشر","W"],bRip:["حذف وسد الفراغ","R"],bDup:["تكرار العنصر","Ctrl+D"],bDel:["حذف المحدد","Delete"],bSnapT:["مغناطيس الالتصاق",""],bZo:["تصغير الزوم","-"],bZi:["تكبير الزوم","+"],bFit:["ملء العرض",""],bKeys:["اختصارات الكيبورد",""],bImgGen:["توليد صورة بالوصف","Ctrl+G"],bImgMot:["حركة جاهزة للصور","Ctrl+M"]};
const TIPS_TAB={quran:"القرآن الكريم",bg:"خلفيات",text:"نصوص",shape:"عناصر 3D",trans:"انتقالات",filt:"فلاتر",fx:"مؤثرات",sfx:"أصوات",flags:"أعلام",icons:"أيقونات",tts:"تعليق صوتي",cap:"ترجمة",media:"ميديا"};
function escT(s){return String(s).replace(/[&<>"]/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]))}
function ensureTip(){let t=document.getElementById("tip");if(!t){t=document.createElement("div");t.id="tip";document.body.appendChild(t)}return t}
let tipTimer=null,suppressClick=false;
function showTip(el,x,y){if(!el)return;const tip=ensureTip();
 const lbl=el.dataset.tip||"";if(!lbl)return;const sc=el.dataset.sc||"";
 tip.innerHTML=escT(lbl)+(sc?`<kbd>${escT(sc)}</kbd>`:"");tip.style.display="block";
 const r=el.getBoundingClientRect(),tw=tip.offsetWidth,th=tip.offsetHeight;
 let px=(x==null)?(r.left+r.width/2-tw/2):x-tw/2, py=(y==null)?(r.top-th-9):y-th;
 if(py<6)py=r.bottom+9;
 px=Math.max(6,Math.min(innerWidth-tw-6,px));py=Math.max(6,Math.min(innerHeight-th-6,py));
 tip.style.left=px+"px";tip.style.top=py+"px"}
function hideTip(){const t=document.getElementById("tip");if(t)t.style.display="none";clearTimeout(tipTimer);tipTimer=null}
function hideLabels(){
 document.querySelectorAll("#top button,#tlbar button,#ctl button,#tabs button,#mvTog").forEach(b=>{
  const id=b.id;
  if(TIPS[id]){b.dataset.tip=TIPS[id][0];b.dataset.sc=TIPS[id][1]||""}
  else if(b.dataset.t&&TIPS_TAB[b.dataset.t]){b.dataset.tip=TIPS_TAB[b.dataset.t];b.dataset.sc=""}
  else{const lbl=(b.dataset.tip||b.textContent||"").trim();if(lbl){b.dataset.tip=lbl;b.dataset.sc=""}}
  const _tip=(b.dataset.tip||b.title||b.textContent||"").trim();const al=(_tip||"زر")+(b.dataset.sc?" ("+b.dataset.sc+")":"");b.setAttribute("aria-label",al);if(!b.title)b.title=al;
  [...b.childNodes].forEach(n=>{if(n.nodeType===3&&n.textContent.trim()){const sp=document.createElement("span");sp.className="tlb";sp.textContent=n.textContent;n.replaceWith(sp)}});
  if(b.querySelector(".ic"))b.classList.add("ib");else b.classList.remove("ib")})}
function chromeSet(id,text,badge){const b=document.getElementById(id);if(!b)return;
 let st=badge;if(st==null){const p=String(text).split(":");st=p.length>1?p.slice(1).join(":").trim():String(text).trim()}
 let bd=b.querySelector(".bdg");if(!bd){bd=document.createElement("i");bd.className="bdg";b.appendChild(bd)}
 bd.textContent=st;b.dataset.tip=(TIPS[id]?TIPS[id][0]:text);b.setAttribute("aria-label",b.dataset.tip+" — "+st)}
document.addEventListener("mouseover",e=>{const b=e.target.closest&&e.target.closest(".ib");if(b)showTip(b)});
document.addEventListener("mouseout",e=>{const b=e.target.closest&&e.target.closest(".ib");if(b)hideTip()});
document.addEventListener("focusin",e=>{const b=e.target.closest&&e.target.closest(".ib");if(b)showTip(b)});
document.addEventListener("focusout",()=>hideTip());
addEventListener("scroll",()=>hideTip(),true);
document.addEventListener("pointerdown",e=>{if(e.pointerType==="touch"){const b=e.target.closest&&e.target.closest(".ib");if(!b)return;clearTimeout(tipTimer);tipTimer=setTimeout(()=>{showTip(b,e.clientX,e.clientY-30);suppressClick=true},480)}});
["pointerup","pointercancel"].forEach(ev=>document.addEventListener(ev,()=>clearTimeout(tipTimer)));
document.addEventListener("click",e=>{if(suppressClick){suppressClick=false;e.stopPropagation();e.preventDefault()}},true);
{const _bt2=buildTabs,_bl2=buildTL;buildTabs=function(){_bt2();hideLabels()};buildTL=function(){_bl2();hideLabels()}}
setTimeout(()=>{decorate();hideLabels();try{chromeSet("bLoop","تكرار: "+(S.loop?"نعم":"لا"));chromeSet("bSnapT","مغناطيس: "+(S.nosnap?"لا":"نعم"));chromeSet("bAspect",aspLabel(),aspLabel());qLabel()}catch(e){}},0);

// ================= تايم لاين: زووم حر + ارتفاع المسارات + موجات الصوت =================
function tlH(tr){return Math.max(40,Math.min(140,(tr&&tr.h)||44))}
function zwinRender(){const w=document.getElementById("zwin");if(!w)return;
 /* شريط الزوم الأزرق اللي فوق التايم لاين: كان بيتحسب من (مدة المشروع+٤)×الزوم مش من
    عرض المحتوى الحقيقي، فكان بيطلع دايمًا في وضع «ملء العرض» — اللي مفيش فيه أي تمرير
    أفقي أصلاً — بعرض شبه كامل، فيبان كأنه شريط تحميل واقف ويرتعش مع كل إعادة بناء.
    دلوقتي بيطلع بس لما يكون فيه محتوى أوسع من الشاشة فعلاً، وأبعاده من scrollWidth
    وscrollLeft الحقيقيين، فمفيش أي تقدير يتحرك من نفسه. */
 const cw=sc.clientWidth||0,sw=sc.scrollWidth||0;
 const need=cw>0&&sw>cw+6;w.style.display=need?"block":"none";if(!need)return;
 let zw=w.querySelector(".zw");if(!zw){w.innerHTML='<div class="zw"><i class="l"></i><i class="r"></i></div>';zw=w.querySelector(".zw")}
 const view=Math.max(0,Math.min(tlViewLeft(),sw-cw));
 const wd=Math.max(4,Math.min(100,cw/sw*100)),l=Math.max(0,Math.min(100-wd,view/sw*100));
 zw.style.left=l+"%";zw.style.width=wd+"%"}
{const w=document.getElementById("zwin");
 if(w){w.addEventListener("pointerdown",e=>{
  const r=w.getBoundingClientRect(),sw=Math.max(sc.scrollWidth,1),z0=S.zoom,vw=sc.clientWidth;
  const total=Math.max(sw/z0,1),s0=tlViewLeft();
  const mode=e.target.classList.contains("l")?"l":e.target.classList.contains("r")?"r":"m";
  const x0=e.clientX,a0=s0/z0,b0=(s0+vw)/z0;let moved=false;
  try{w.setPointerCapture(e.pointerId)}catch(_e){}
  const mv=ev=>{moved=true;const dt=(ev.clientX-x0)/r.width*total;
   if(mode==="m"){tlViewLeft(Math.max(0,(a0+dt)*S.zoom))}
   else if(mode==="l"){const na=Math.max(0,Math.min(b0-.4,a0+dt));S.fitTL=false;S.zoom=clamp(vw/(b0-na),1,300);buildTL();tlViewLeft(na*S.zoom)}
   else{const nb=Math.max(a0+.4,Math.min(total,b0+dt));S.fitTL=false;S.zoom=clamp(vw/(nb-a0),1,300);buildTL();tlViewLeft(a0*S.zoom)}
   const zi=$("#zoom");if(zi)zi.value=S.zoom;zwinRender()};
  const up=()=>{w.removeEventListener("pointermove",mv);w.removeEventListener("pointerup",up);if(moved){buildTL();req()}};
  w.addEventListener("pointermove",mv);w.addEventListener("pointerup",up)})}
 sc.addEventListener("scroll",()=>{zwinRender()});
 addEventListener("resize",()=>zwinRender());}
/* بصمات صوت الفيديو: كانت بتتفك لكل كليب لوحده (fetch كامل + decodeAudioData) وكل
   واحدة بتنادي buildTL كامل — في مشروع ٣٠٠ كليب ده ١٣٥ تنزيل و١٣٥ إعادة بناء للتايم لاين.
   دلوقتي: مرة واحدة لكل مصدر، والرسم يتحدّث للكليبات اللي عليها نفس المصدر بس. */
const PKV=new Map(),PKD=new Set();
function vidPeaks(c){
 if(c._pk!==undefined)return c._pk;
 const src=(c.el&&(c.el.currentSrc||c.el.src))||c.src||"";if(!src)return null;
 if(PKV.has(src)){c._pk=PKV.get(src);c._aud=!!c._pk;return c._pk}
 if(PKD.has(src))return null;PKD.add(src);
 (async()=>{let v=null;try{const r=await fetch(src);const ab=await r.arrayBuffer();const buf=await ac().decodeAudioData(ab);v=peaks(buf)}catch(e){v=null}
  PKV.set(src,v);PKD.delete(src);
  try{const ids=new Set();
   for(const o of S.clips){if(o.type!=="media")continue;const s2=(o.el&&(o.el.currentSrc||o.el.src))||o.src||"";if(s2!==src)continue;o._pk=v;o._aud=!!v;o._pcSig="";ids.add(o.id)}
   if(ids.size)document.querySelectorAll("#lanes .clip").forEach(el=>{if(!ids.has(+el.dataset.id))return;const cc=clipById(el.dataset.id);if(!cc)return;const o2=el.querySelector("canvas.cv");if(o2)o2.remove();paintClip(el,cc)});
  }catch(e){}
 })();
 return null}

// ================= تبويب القرآن (stage 1) =================
const QREC=[
 {id:7,n:"مشاري راشد العفاسي",st:"مرتل"},{id:3,n:"عبدالرحمن السديس",st:"مرتل"},{id:4,n:"أبو بكر الشاطري",st:"مرتل"},{id:5,n:"هاني الرفاعي",st:"مرتل"},
 {id:10,n:"سعود الشريم",st:"مرتل"},{id:1,n:"عبد الباسط عبد الصمد",st:"مجوّد"},{id:2,n:"عبد الباسط عبد الصمد",st:"مرتل"},
 {id:8,n:"محمد صديق المنشاوي",st:"مجوّد"},{id:9,n:"محمد صديق المنشاوي",st:"مرتل"},
 {id:6,n:"محمود خليل الحصري",st:"مرتل"},{id:12,n:"محمود خليل الحصري",st:"المعلّم"},{id:11,n:"محمد الطبلاوي",st:"مرتل"}];
const QPAL=[["أبيض","#ffffff",null],["ذهبي","#ffe9a8","#c99b2e"],["زمردي","#dcffe9","#2e8b57"],["سماوي","#dff3ff","#2f6fa8"],["وردي هادي","#ffe4ef","#a83a63"],["عاجي","#fff6e6",null]];
const QANI=[["بدون",null],["ظهور متدرج","fadeUp"],["بوب","pop"],["انزلاق","slideR"],["ضباب","blurIn"],["سقوط","drop"],["زوم","zoom"]];
function loadQuranText(){return new Promise((res,rej)=>{if(window.QURAN)return res(window.QURAN);
 const s=document.createElement("script");s.src="quran.js";s.onload=()=>window.QURAN?res(window.QURAN):rej(new Error("ملف النص محمّل بس مش مقروء"));s.onerror=()=>rej(new Error("تعذر تحميل نص القرآن (quran.js)"));document.head.appendChild(s)})}
function qBuildUI(g){
 const box=document.createElement("div");box.className="ds-panel";
 box.innerHTML=DS.card({ic:"📖",title:"القرآن الكريم",badge:"Tanzil · CC BY 3.0",
  sub:"نص القرآن من Tanzil بدون أي تعديل. اختار السورة والآيات.",
  body:`<label class="ds-lab">السورة</label><select id="qSur" class="ds-in"></select>
  <div class="ds-row"><div><label class="ds-lab">من آية</label><input type="number" id="qFrom" class="ds-in" min="1" value="1"></div>
  <div><label class="ds-lab">لآية</label><input type="number" id="qTo" class="ds-in" min="1" value="1"></div></div>
  <label class="ds-lab">القارئ (بيتسجل مع أداة القرآن)</label><select id="qRec" class="ds-in">${QREC.map((r,i)=>`<option value="${i}">${r.n} — ${r.st}</option>`).join("")}</select>
  <label class="ds-lab">لون النص</label><select id="qPal" class="ds-in">${QPAL.map((p,i)=>`<option value="${i}">${p[0]}</option>`).join("")}</select>
  <label class="ds-lab">حركة النص</label><select id="qAni" class="ds-in">${QANI.map((a,i)=>`<option value="${i}">${a[0]}</option>`).join("")}</select>
  <div class="ds-row"><div><label class="ds-lab">حجم الخط</label><input type="number" id="qSize" class="ds-in" value="84" min="20" max="240"></div>
  <div><label class="ds-lab">مدة كل آية (ث)</label><input type="number" id="qDur" class="ds-in" value="${S.defDur||5}" min="1" step=".5"></div></div>
  <label class="ds-chk"><input type="checkbox" id="qCred" checked> كارت المصدر (Tanzil + القارئ) في آخر الفيديو</label>
  <div class="ds-row"><button id="qAdd" class="ds-btn pri">أضف الآيات للتايم لاين</button></div>
  <div id="qMsg" class="ds-note" style="min-height:16px"></div>`});
 g.appendChild(box);
 const sur=box.querySelector("#qSur"),from=box.querySelector("#qFrom"),to=box.querySelector("#qTo"),msg=box.querySelector("#qMsg");
 /* النص بقى بيتحمّل عند الطلب (1.35MB)، فبنقول للمستخدم إنه بيتحمّل بدل قائمة فاضية */
 msg.textContent="بيتحمّل نص القرآن…";
 loadQuranText().then(q=>{
  sur.innerHTML=q.s.map((s,i)=>`<option value="${i}">${i+1}. ${s.n.replace(/^سُورَةُ\s*/,"")} — ${s.e}</option>`).join("");
  const upd=()=>{const n=q.s[+sur.value].a.length;to.max=n;from.max=n;if(+to.value>n)to.value=n;msg.textContent="عدد آيات السورة: "+n};
  sur.onchange=upd;upd();
  box.querySelector("#qAdd").onclick=()=>{
   const i=+sur.value,n=q.s[i].a.length;let a=Math.max(1,Math.min(n,+from.value||1)),b=Math.max(a,Math.min(n,+to.value||a));
   const pal=QPAL[+box.querySelector("#qPal").value],ani=QANI[+box.querySelector("#qAni").value][1];
   const size=Math.max(20,Math.min(240,+box.querySelector("#qSize").value||84)),dur=Math.max(1,+box.querySelector("#qDur").value||5);
   const rec=QREC[+box.querySelector("#qRec").value];
   snap();let t=S.t;const made=[];
   for(let k=a;k<=b;k++){
    const c=addClip({type:"text",track:"text",text:q.s[i].a[k-1],start:t,dur:dur,p:{size:size,col:pal[1],glow:pal[2]||null,anim:ani||"none",y:.5}},false);
    c.trIn="fade";c.trOut="fade";c.trD=.4;made.push(c);t+=dur;
   }
   if(box.querySelector("#qCred").checked){
    /* مفيش صوت تلاوة متحمّل في الأداة دي، فالكارت بيذكر المصدر المستخدم فعلًا بس —
       ممنوع ندّعي قارئ أو مصدر صوت مش موجود. */
    const credit="نص القرآن: Tanzil Project — CC BY 3.0";
    addClip({type:"text",track:"text",text:credit,start:t,dur:Math.max(4,dur),p:{size:34,col:"#ffffff",y:.9,anim:"fadeUp"}},false);
   }
   S.dur=Math.max(S.dur,Math.ceil(t+dur));S.sel=made[0]?made[0].id:null;buildTL();insp();req();
   msg.textContent="اتضاف "+made.length+" آية من سورة "+q.s[i].n.replace(/^سُورَةُ\s*/,"");
  };
 }).catch(e=>{msg.textContent=e.message});
}

// ===== عقد التأثيرات: كارت في لوحة الخصائص =====
{(window.INSP_AFTER=window.INSP_AFTER||[]).push(function(){
 try{
  if(window.FXCHAIN&&S.sel!=null){
   const c=sel();
   if(c&&["media","text","shape","bg"].includes(c.type)){
    const el=$("#insp");
    el.insertAdjacentHTML("beforeend",FXCHAIN.card(c));
    FXCHAIN.wire(el,c,{snap,req,toast,redraw:()=>{insp();req()},dirty:()=>{S.dirty=true;req()}});
   }
  }
 }catch(e){}
})}
// ===== مساعد التلوين (قواعد) في لوحة الخصائص =====
{(window.INSP_AFTER=window.INSP_AFTER||[]).push(function(){
 try{
  if(window.GASSIST&&S.sel!=null){
   const c=sel();
   if(c&&c.type==="media"){
    const el=$("#insp");
    el.insertAdjacentHTML("beforeend",GASSIST.card(c));
    GASSIST.wire(el,c,{snap,toast,redraw:()=>{insp();req()}});
   }
  }
 }catch(e){}
})}

// ===== زر الخصائص العائم على الموبايل (كان زرار ميت) =====
{const t=document.getElementById("mvTog");
 if(t)t.onclick=()=>{const el=$("#insp");if(!el)return;el.classList.toggle("show");
  const on=el.classList.contains("show");t.textContent=on?"اقفل":"الخصائص";t.dataset.tip=on?"اقفل لوحة الخصائص":"خصائص العنصر المحدد"};}

/* ===== شريط استكمال التصدير المتوقف (بعد إعادة تحميل الصفحة) ===== */
(async function expResumeBar(){
 try{
  if(!window.EXPS)return;
  const rec=await EXPS.load();
  if(!rec||!rec.params||!(rec.i>0)||rec.i>=rec.params.total)return;
  if(document.getElementById("expResBar"))return;
  const kb=Math.round((rec.bytes||0)/1048576);
  const changed=Math.abs((S.dur||0)-rec.params.t1)>0.05;
  const bar=document.createElement("div");bar.id="expResBar";
  bar.style.cssText="position:fixed;left:8px;right:8px;bottom:152px;z-index:299;display:flex;gap:8px;align-items:center;padding:8px 10px;border-radius:14px;background:#0f1a2bf5;border:1px solid #2b3a55;color:#dbeafe;font-size:11.5px;box-shadow:0 10px 26px #0009;direction:rtl";
  const txt=document.createElement("span");
  txt.style.cssText="flex:1;line-height:1.6;white-space:pre-wrap";
  txt.textContent="⏸ تصدير متوقف محفوظ: فريم "+(rec.i+1)+" من "+rec.params.total+(kb?(" • "+kb+" ميجا"):"")+" — يكمّل من نفس الفريم."+(changed?"\nالمشروع اتغيّر بعد الإيقاف، فالنتيجة ممكن تختلف.":"");
  const bGo=document.createElement("button"),bDel=document.createElement("button");
  const bs="padding:7px 12px;font-size:11.5px;cursor:pointer;flex:0 0 auto;white-space:nowrap;min-width:78px;text-align:center";
  bGo.className="pri";bGo.style.cssText=bs;
  bGo.textContent="كمّل التصدير";bGo.dataset.tip="يكمّل التصدير من نفس الفريم المحفوظ";
  bDel.style.cssText=bs;
  bDel.textContent="امسح";bDel.dataset.tip="حذف التصدير المتوقف من الجهاز";
  bGo.onclick=async()=>{bar.remove();try{expDialog()}catch(e){}setTimeout(()=>{try{expResume()}catch(e){toast("مش قادر أكمّل التصدير")}},60)};
  bDel.onclick=async()=>{try{await EXPS.clear()}catch(e){}bar.remove();toast("اتمسح التصدير المتوقف")};
  bar.appendChild(txt);bar.appendChild(bGo);bar.appendChild(bDel);
  document.body.appendChild(bar);
 }catch(e){}
})();

// ===== تصدير .tscproj (كاميرتازيا) + مشروع ستيك مان التجريبي =====
const TSCZ=(()=>{const T=new Uint32Array(256);for(let n=0;n<256;n++){let c=n;for(let k=0;k<8;k++)c=c&1?0xEDB88320^(c>>>1):c>>>1;T[n]=c>>>0}
 const crc=u=>{let c=~0;for(let i=0;i<u.length;i++)c=T[(c^u[i])&255]^(c>>>8);return~c>>>0};
 const enc=new TextEncoder();
 return async files=>{const parts=[],cd=[];let off=0;
  for(const f of files){const nm=enc.encode(f.name),u=f.data instanceof Uint8Array?f.data:new Uint8Array(await f.data.arrayBuffer()),cr=crc(u);
   const h=new DataView(new ArrayBuffer(30));h.setUint32(0,0x04034b50,true);h.setUint16(4,20,true);h.setUint16(6,0x0800,true);h.setUint16(8,0,true);h.setUint32(14,cr,true);h.setUint32(18,u.length,true);h.setUint32(22,u.length,true);h.setUint16(26,nm.length,true);
   parts.push(h.buffer,nm,u);
   const c=new DataView(new ArrayBuffer(46));c.setUint32(0,0x02014b50,true);c.setUint16(4,20,true);c.setUint16(6,20,true);c.setUint16(8,0x0800,true);c.setUint32(16,cr,true);c.setUint32(20,u.length,true);c.setUint32(24,u.length,true);c.setUint16(28,nm.length,true);c.setUint32(42,off,true);
   cd.push(c.buffer,nm);off+=30+nm.length+u.length}
  let cs=0;for(const x of cd)cs+=x.byteLength||x.length;
  const e=new DataView(new ArrayBuffer(22));e.setUint32(0,0x06054b50,true);e.setUint16(8,files.length,true);e.setUint16(10,files.length,true);e.setUint32(12,cs,true);e.setUint32(16,off,true);
  return new Blob([...parts,...cd,e.buffer],{type:"application/zip"})}})();
function tscProject(o){ // o:{W,H,fps,dur,name,ext,hasAudio}
 const F=o.fps,fr=Math.max(1,Math.round(o.dur*F)),vn="media/"+o.name+"."+o.ext;
 const meta={WinSubProjectDisplayName:"",clipSpeedAttribute:false,effectApplied:"none"};
 const com=()=>({effects:[],start:0,duration:fr,mediaStart:0,mediaDuration:fr,scalar:1,metadata:{...meta},animationTracks:{}});
 const st=[{range:[0,fr],type:0,editRate:F,trackRect:[0,0,o.W,o.H],sampleRate:F,bitDepth:0,numChannels:0,metaData:o.name+"."+o.ext+";"}];
 if(o.hasAudio)st.push({range:[0,Math.round(o.dur*44100)],type:2,editRate:44100,trackRect:[0,0,0,0],sampleRate:44100,bitDepth:16,numChannels:2,metaData:""});
 const vid={id:5,_type:"VMFile",src:1,trackNumber:0,attributes:{ident:o.name},parameters:{},...com()};
 const clip=o.hasAudio?{id:4,_type:"UnifiedMedia",video:vid,audio:{id:6,_type:"AMFile",src:1,trackNumber:1,attributes:{ident:o.name,gain:1.0,mixToMono:false},channelNumber:"0,1",...com()},...com()}:{...vid,id:4,video:undefined};
 if(!o.hasAudio){delete clip.video}
 return{title:"Goby mon",description:"",author:"",targetLoudness:-18.0,shouldApplyLoudnessNormalization:true,videoFormatFrameRate:F,audioFormatSampleRate:44100,width:o.W,height:o.H,version:"3.0",editRate:F,
  authoringClientName:{name:"Camtasia",platform:"Mac",version:"2019.0.9"},
  sourceBin:[{id:1,src:vn,rect:[0,0,o.W,o.H],lastMod:"20260101T000000",sourceTracks:st}],
  timeline:{id:3,sceneTrack:{scenes:[{duration:fr/F,title:"",type:"",csml:{tracks:[{trackIndex:0,medias:[clip]}]}}]},trackAttributes:[{ident:"Track 1",audioMuted:false,videoHidden:false,magnetic:false,matte:0,metadata:{IsLocked:"False",trackHeight:"48"}}],
   captionAttributes:{enabled:true,fontName:"Arial",fontSize:64,backgroundColor:[0,0,0,191],foregroundColor:[255,255,255,255],lang:"en",alignment:0,defaultFontSize:true,opacity:0.5,backgroundEnabled:true,backgroundOnlyAroundText:true},backgroundColor:[0,0,0,255]},
  metadata:{CanvasZoom:100,Date:"2026-01-01 12:00:00 AM",IsAutoSave:"0",Language:"ENU",ProjectDimensionsChanged:"0"}}}
/* ===== استيراد مشروع كمتازيا (.tscproj) — الجزء المتحقق منه فقط =====
   اللي بنعمله هنا: فتح الـzip، قراءة project.tscproj، وقراءة المسارات والكليبات
   ببدايتها ومدتها وmediaStart وملف الميديا بتاعها. الأنواع اللي مش معروفة عندنا
   بترجع في unknownTypes بدل ما نتخمّن شكلها؛ النصوص والتحويلات والتأثيرات
   مستنية ملف كامتازيا ٢٠٢٦ حقيقي — شوف tscParseProject. */
async function tscReadZip(blob){
 const u=new Uint8Array(await blob.arrayBuffer()),dv=new DataView(u.buffer);
 let e=-1;const lo=Math.max(0,u.length-66000);
 for(let i=u.length-22;i>=lo;i--){if(dv.getUint32(i,true)===0x06054b50){e=i;break}}
 if(e<0)throw new Error("الملف مش zip سليم");
 const n=dv.getUint16(e+10,true),cdOff=dv.getUint32(e+16,true),out={};let p=cdOff;
 for(let k=0;k<n;k++){
  if(p+46>u.length||dv.getUint32(p,true)!==0x02014b50)break;
  const method=dv.getUint16(p+10,true),csize=dv.getUint32(p+20,true);
  const nameLen=dv.getUint16(p+28,true),extraLen=dv.getUint16(p+30,true),commLen=dv.getUint16(p+32,true);
  const lho=dv.getUint32(p+42,true);
  const name=new TextDecoder().decode(u.subarray(p+46,p+46+nameLen));
  const lnameLen=dv.getUint16(lho+26,true),lextraLen=dv.getUint16(lho+28,true);
  const ds=lho+30+lnameLen+lextraLen;
  out[name]={method:method,raw:u.subarray(ds,ds+csize)};
  p+=46+nameLen+extraLen+commLen;
 }
 return out;
}
async function tscEntryBytes(entry){
 if(!entry)return null;
 if(entry.method===0)return entry.raw;
 if(typeof DecompressionStream!=="function")throw new Error("المتصفح مش بيفك ضغط zip");
 const st=new Blob([entry.raw]).stream().pipeThrough(new DecompressionStream("deflate-raw"));
 return new Uint8Array(await new Response(st).arrayBuffer());
}
/* proj → موديل وسيط. أي _type مش متأكد منه بيتحسب في unknownTypes. */
function tscParseProject(proj){
 const F=+proj.editRate||+proj.videoFormatFrameRate||30;
 const srcs={};(proj.sourceBin||[]).forEach(function(s){if(s&&s.id!=null)srcs[s.id]=s.src});
 const scenes=(proj.timeline&&proj.timeline.sceneTrack&&proj.timeline.sceneTrack.scenes)||[];
 const clips=[],unknown={},tracks=[];
 scenes.forEach(function(sc,si){
  const trs=(sc.csml&&sc.csml.tracks)||[];
  trs.forEach(function(tr){
   const ti=+tr.trackIndex||0;
   if(tracks.indexOf(ti)<0)tracks.push(ti);
   (tr.medias||[]).forEach(function(m,mi){
    const t=String(m._type||"");
    /* src ممكن تكون على الكليب نفسه أو جوّه video/audio (زي ما مصدّرنا بيكتبها) */
    const srcId=(m.src!=null)?m.src:((m.video&&m.video.src!=null)?m.video.src:((m.audio&&m.audio.src!=null)?m.audio.src:null));
    const c={track:ti+1,scene:si,idx:mi,start:(+m.start||0)/F,dur:Math.max(0,+m.duration||0)/F,
     mediaStart:(+m.mediaStart||0)/F,src:(srcId!=null&&srcs[srcId]!=null)?srcs[srcId]:null,_type:t};
    if(t==="UnifiedMedia"||t==="VMFile"||t==="IMFile")c.kind="media";
    else if(t==="AMFile")c.kind="audio";
    else{c.kind="unknown";unknown[t||"(بدون _type)"]=(unknown[t||"(بدون _type)"]||0)+1}
    clips.push(c);
   });
  });
 });
 return {title:proj.title||"",width:proj.width,height:proj.height,fps:F,version:proj.version,
  authoringClientName:proj.authoringClientName||null,clips:clips,trackIndexes:tracks,unknownTypes:unknown};
}
/* ملف .tscproj (zip) → {project, media:{name:Uint8Array}} */
async function tscImport(file){
 const z=await tscReadZip(file);
 const names=Object.keys(z);
 const key=names.filter(function(k){return /project\.tscproj$/i.test(k)})[0]||names.filter(function(k){return /\.tscproj$/i.test(k)})[0];
 if(!key)throw new Error("مفيش project.tscproj جوه الـzip");
 const proj=JSON.parse(new TextDecoder().decode(await tscEntryBytes(z[key])));
 const parsed=tscParseProject(proj);
 const media={};
 for(const nm of names){
  if(/^media\//i.test(nm)||/\.(mp4|mov|webm|mp3|wav|m4a|png|jpe?g|gif)$/i.test(nm)){
   try{media[nm]=await tscEntryBytes(z[nm])}catch(e){}
  }
 }
 return {project:parsed,media:media,raw:proj,entry:key};
}
try{window.tscReadZip=tscReadZip;window.tscParseProject=tscParseProject;window.tscImport=tscImport}catch(e){}
/* ===== كتابة رجوع لمشروع كمتازيا =====
   القاعدة: بنشتغل على نسخة من JSON الأصلي وبنغيّر الحقول اللي فهمناها بس
   (start/duration/mediaStart للكليب). أي عنصر أو خاصية مش عارفينها بتفضل زي ما
   هي حرفيًا، فالاستيراد ثم التصدير ما بيضيّعش حاجة. */
function tscClone(o){return JSON.parse(JSON.stringify(o))}
function tscApplyClips(raw,clips){
 const out=tscClone(raw);
 const F=+out.editRate||+out.videoFormatFrameRate||30;
 const scenes=(out.timeline&&out.timeline.sceneTrack&&out.timeline.sceneTrack.scenes)||[];
 (clips||[]).forEach(function(c){
  const sc=scenes[c.scene||0];if(!sc)return;
  const trs=(sc.csml&&sc.csml.tracks)||[];
  const tr=trs.filter(function(t){return (+t.trackIndex||0)===((c.track||1)-1)})[0];
  if(!tr)return;
  const m=(tr.medias||[])[c.idx];if(!m)return;
  if(c.start!=null)m.start=Math.round(c.start*F);
  if(c.dur!=null)m.duration=Math.round(c.dur*F);
  if(c.mediaStart!=null)m.mediaStart=Math.round(c.mediaStart*F);
 });
 return out;
}
/* imported = ناتج tscImport. بيرجّع Blob zip فيه project.tscproj + نفس الميديا. */
async function tscExportImported(imported,opt){
 opt=opt||{};
 const raw=opt.clips?tscApplyClips(imported.raw,opt.clips):tscClone(imported.raw);
 const files=[{name:imported.entry||"project.tscproj",data:new TextEncoder().encode(JSON.stringify(raw,null,2))}];
 const media=imported.media||{};
 for(const nm in media)files.push({name:nm,data:new Blob([media[nm]])});
 return await TSCZ(files);
}
try{window.tscApplyClips=tscApplyClips;window.tscExportImported=tscExportImported}catch(e){}

let TSCBUSY=false;
async function tscPackage(blob,ext,hasAudio){
  const u=URL.createObjectURL(blob),v=document.createElement("video");v.muted=true;v.preload="metadata";v.src=u;
  await new Promise((r,j)=>{v.onloadedmetadata=r;v.onerror=()=>j(new Error("مقدرتش أقرا الفيديو المصدّر"))});
  const W=v.videoWidth||S.w,H=v.videoHeight||S.h,dur=isFinite(v.duration)&&v.duration>0?v.duration:S.dur;URL.revokeObjectURL(u);
  const nm="goby-video",proj=tscProject({W,H,fps:FPS(),dur,name:nm,ext,hasAudio});
  return await TSCZ([{name:"project.tscproj",data:new TextEncoder().encode(JSON.stringify(proj,null,2))},{name:"media/"+nm+"."+ext,data:blob},
   {name:"README.txt",data:new TextEncoder().encode("افتح project.tscproj في Camtasia. لو الميديا ظهرت offline استعمل Relink ووجّه لمجلد media.\n")}]);
}
function tscModeOn(){try{const p=JSON.parse(localStorage.getItem("goby.exprof")||"null");return !!(p&&p.id==="camtasia")}catch(e){return false}}
(function(){const o=deliverBlob;deliverBlob=async function(blob,ext){
  if(!TSCBUSY&&tscModeOn()&&(ext==="mp4"||ext==="webm")){
   try{const hasAudio=S.clips.some(c=>c.type==="audio"||(c.type==="media"&&c.abuf&&!c.p.mute));
    const z=await tscPackage(blob,ext,hasAudio);toast("اتجهّز مشروع كمتازيا (zip فيه project.tscproj + media)");return o(z,"zip")}
   catch(e){toast("تعذّر تجهيز مشروع كمتازيا: "+(e&&e.message||e));return o(blob,ext)}}
  return o(blob,ext)}})();
async function tscExport(){
 if(TSCBUSY)return;TSCBUSY=true;const hook0=window.__testHook;let cap=null;
 const hasAudio=S.clips.some(c=>c.type==="audio"||(c.type==="media"&&c.abuf&&!c.p.mute));
 try{
  toast("هيصدّر الفيديو الأول وبعدها يلفّه كمشروع كاميرتازيا");
  window.__testHook=(b,e)=>{cap={b,e}};
  const dlgOpen=document.getElementById("exGo")&&!document.getElementById("exGo").closest(".hide");
  if(!dlgOpen){expDialog();await new Promise(r=>setTimeout(r,350))}
  const go=document.getElementById("exGo");if(!go)throw new Error("نافذة التصدير ماظهرتش");go.click();
  for(let i=0;i<3000&&!cap;i++){await new Promise(r=>setTimeout(r,300));const t=(document.getElementById("exSt")||{}).textContent||"";if(/فشل|مش مدعوم/.test(t))break}
  window.__testHook=hook0;
  if(!cap)throw new Error("التصدير ماخلصش — شوف رسالة الخطأ في نافذة التصدير");
  const zip=await tscPackage(cap.b,cap.e||"mp4",hasAudio);
  await deliverBlob(zip,"zip");
  if(ext!=="mp4")toast("تنبيه: الفيديو اتصدّر "+ext+" — كاميرتازيا بتفضّل mp4");
 }catch(e){toast("تصدير كاميرتازيا فشل: "+(e&&e.message||e))}
 finally{window.__testHook=hook0;TSCBUSY=false;try{const x=document.getElementById("exX");if(x)x.click()}catch(_){}}
}
function loadStickDemo(){
 try{snap()}catch(_){}
 if(S.clips.length){
  const n=S.clips.length,saved=forceAutosave();
  const msg="هيتم استبدال المشروع الحالي ("+n+" عنصر) بمشروع ستيك مان التجريبي.\n\n"+
   (saved?"✔ المشروع الحالي اتحفظ تلقائيًا دلوقتي، وهيتسألك عن استرجاعه أول ما تفتح التطبيق تاني.\n"
          :"⚠ ماقدرتش أحفظ المشروع الحالي (مساحة التخزين؟) — خد نسخة قبل ما تكمّل.\n")+
   "وكمان تقدر ترجع بـ Ctrl+Z بعد الاستبدال.\n\nكمّل؟";
  if(!confirm(msg))return;
 }
 S.clips=[];S.t=0;S.sel=null;S.w=1920;S.h=1080;try{chromeSet("bAspect","16:9","16:9");sizeCanvas()}catch(_){}
 const fig=(act,expr)=>[{act,expr:expr||"happy",size:1.8,color:"#222222",hat:0,glasses:0,tie:0,dress:0}];
 const shots=[{env:"plain",time:"day",weather:"clear",light:"none",cam:"static",figs:fig("stand","neutral"),caption:"وقفة عادية (Idle)",dur:3},
  {env:"plain",time:"day",weather:"clear",light:"none",cam:"static",figs:fig("walk","happy"),caption:"مشي (Walk)",dur:4},
  {env:"plain",time:"day",weather:"clear",light:"none",cam:"static",figs:fig("wave","happy"),caption:"سلام (Wave)",dur:3}];
 addClip({type:"bg",track:"bg",kind:"clay",pal:0,start:0,dur:10,p:{}},false);
 const c=window.STCLIP&&STCLIP.addToTimeline({tool:"stickman",dur:10,params:Object.assign(JSON.parse(JSON.stringify(window.STC.get("stickman").defaults())),{env:"plain",bg:"#e6ecf7",shots})});
 if(c){c.start=0;c.p.w=1}
 S.dur=10;S.t=0;buildTL();insp();req();toast("مشروع ستيك مان جاهز — دوس تشغيل");
}
(function(){const top=document.getElementById("top");if(!top)return;
 const mk=(id,txt,tip,fn,bg)=>{const b=document.createElement("button");b.id=id;b.textContent=txt;b.title=tip;b.onclick=fn;b.style.cssText="flex:0 0 auto;white-space:nowrap;font-weight:700;padding:4px 10px;border-radius:8px;border:1px solid #fff3;color:#fff;background:"+bg;return b};
 const b1=mk("bTsc","⬇ Camtasia","تصدير المشروع كملف .tscproj يتفتح في Camtasia",tscExport,"linear-gradient(90deg,#6c8cff,#a06cff)");
 const b2=mk("bStkDemo","▶ مشروع ستيك مان","مشروع تجريبي جاهز: وقفة، مشي، سلام",loadStickDemo,"#2a8f6a");
 top.insertBefore(b2,top.firstChild);top.insertBefore(b1,top.firstChild);
 const hook=()=>{const row=document.getElementById("exGo")&&document.getElementById("exGo").parentElement;if(row&&!document.getElementById("exTsc")){const b=document.createElement("button");b.type="button";b.id="exTsc";b.className="ds-btn gh";b.textContent="تصدير Camtasia (.tscproj)";b.style.cssText="flex:0 0 auto";b.onclick=tscExport;row.appendChild(b)}};
 new MutationObserver(hook).observe(document.body,{childList:true,subtree:true});hook()})();
/* هندسة الشكل الجديد — بتتحقن في الآخر عشان تكسب أي قاعدة سابقة */
(function(){
  var st=document.createElement('style');st.id='layoutNew';
  st.textContent=[
    /* الشكل المكتبي بس فوق ٨٢٠px — تحته الموبايل بيحكم بـ ds.js/uilayout.js، وكانت القاعدة دي بتغلبها بـ !important */
    '@media(min-width:821px){html #app{grid-template-rows:44px 30px minmax(160px,1fr) minmax(260px,42vh)!important;grid-template-columns:300px 1fr 260px!important;grid-template-areas:"top top top" "tabs tabs tabs" "insp prev lib" "tl tl tl"!important}html[dir=ltr] #app{grid-template-columns:76px 1fr 250px!important;grid-template-areas:"top top top" "lib prev insp" "tl tl tl"!important}}',
    'html[dir=rtl] #tl #names{order:0!important;border-inline-end:1px solid #2b3a55!important;border-inline-start:0!important}',
    'html[dir=ltr] #tl #names{order:0!important}',
    'html body #lib>#grid{position:static!important;display:grid!important;width:auto!important;max-width:100%!important;height:auto!important;top:auto!important;bottom:auto!important;inset:auto!important;margin:0!important;border:0!important;border-radius:0!important;box-shadow:none!important;z-index:auto!important;grid-template-columns:repeat(2,minmax(0,1fr))!important;grid-auto-rows:min-content!important;gap:6px!important;padding:6px!important;overflow:visible!important;flex:0 0 auto!important;min-height:0!important;align-content:start!important}',
    'html body #lib{display:grid!important;grid-template-columns:86px minmax(0,1fr)!important;grid-template-rows:auto minmax(0,1fr)!important;grid-template-areas:"tabs media" "tabs grid"!important;position:relative!important;overflow:hidden!important;gap:0!important}',
    'html body #lib>#tabs{grid-area:tabs!important;grid-row:1/span 2!important;grid-column:1!important;height:100%!important;max-height:none!important;flex-wrap:nowrap!important;overflow-y:auto!important;align-content:start!important}',
    'html body #lib>#medialib{grid-area:media!important;grid-row:1!important;grid-column:2!important;min-height:0!important;max-height:none!important;overflow:hidden!important}',
    'html body #lib>#grid{grid-area:grid!important;grid-row:2!important;grid-column:2!important;width:auto!important;max-width:100%!important;min-width:0!important;height:auto!important;overflow-y:auto!important;grid-template-columns:repeat(2,minmax(0,1fr))!important;padding:6px!important;gap:6px!important}',
    'html body #lib>#igBtn{position:absolute!important;bottom:6px!important;left:6px!important;z-index:5!important}',
    'html.native #top{-webkit-app-region:drag}',
    'html.native #top button,html.native #top input,html.native #top select{-webkit-app-region:no-drag}',
    '#winCtl .wbtn{width:30px;height:24px;border-radius:6px;border:1px solid #2b3a55;background:#141826;color:#cfe0ff;font:700 12px/1 Cairo,sans-serif;cursor:pointer}',
    '#winCtl .wbtn:hover{background:#1d2a44}',
    '#winCtl .wclose:hover{background:#b3261e;border-color:#b3261e;color:#fff}',
    'html #tl{overflow:hidden!important}',
    'html #tlwrap{min-height:0!important;overflow:hidden!important}',
    'html #scroll{min-height:0!important}',
    '@media(min-width:821px){html #app{padding-bottom:48px!important;box-sizing:border-box!important}}',
    'html[dir=rtl] #ruler .tick.rt{border-left:0!important;border-right:1px solid var(--mu)!important;padding-left:0!important;padding-right:3px!important;transform:translateX(-100%)}',
    'html #lib #tabs{display:flex!important;flex-wrap:wrap!important;gap:4px!important;padding:6px!important;overflow:auto!important;max-height:38%!important}'
  ].join('\n');
  document.head.appendChild(st);
})();

/* ---- شريط علوي بلا فيض: الأدوات قليلة الاستخدام تدخل قائمة «⋯»، وزر التصدير يفضل ظاهر ---- */
(function(){
 function go(){
  var top=document.getElementById("top");if(!top||document.getElementById("bMore"))return;
  var st=document.createElement("style");
  st.textContent=
   "#top{overflow:visible!important;flex-wrap:nowrap;gap:4px;padding:4px 6px}"+
   "#top>button,#top>select{padding:4px 7px;font-size:12px;line-height:1.5;min-width:0;white-space:nowrap}"+
   "#top .sp{flex:1 1 auto;min-width:6px}"+
   "#bMore{font-weight:800;padding:2px 10px!important}"+
   "#top #bExp.pri{background:linear-gradient(180deg,#2ea8ff,#1b7fe0);border-color:#1b7fe0;color:#fff;font-weight:800;padding:5px 16px!important}"+
   "#top{height:44px!important;align-items:center!important}"+
   "#top #brand{display:flex!important;align-items:center!important;gap:6px!important;margin:0!important;height:26px!important;line-height:1!important;flex:0 0 auto}"+
   "#top #logo3d{width:22px!important;height:22px!important;border-radius:7px!important;margin:0!important}"+
   "#top #brandTxt{font-size:12.5px!important;font-weight:800!important;color:#fff!important;white-space:nowrap}"+
   "#top #brand>*{max-height:24px!important}"+
   "#top #bExp .tlb{display:inline!important;font-size:12.5px!important;font-weight:800!important;color:#fff!important}"+
   "#top{position:relative}"+
   "#pvZ{display:flex;align-items:center;gap:1px;background:#26272c;border:1px solid #34363c;border-radius:9px;padding:1px;flex:0 0 auto;margin:0 4px}"+
   "#top #projbar input{max-width:104px!important}"+
   "#pvZ .pzb{width:18px;height:18px;padding:0!important;border:0!important;background:transparent!important;color:#d5d8de!important;font:800 14px/1 ui-monospace,monospace;cursor:pointer;border-radius:6px}"+
   "#pvZ .pzb:hover{background:#ffffff14!important;color:#fff!important}"+
   "#pvZ b{font:700 11px/1 ui-monospace,monospace;color:#e7e8ea;min-width:42px;text-align:center;cursor:pointer}"+
   "#ctl{position:relative;padding-right:196px!important}"+
   "#tp{position:absolute;left:50%;transform:translateX(-50%);display:flex;align-items:center;gap:6px;z-index:2}"+
   "#ctl .tcR{position:absolute;right:12px;top:50%;transform:translateY(-50%);direction:ltr;margin:0}"+
   "#topMenu{position:fixed;z-index:9999;min-width:250px;background:#121821;border:1px solid #26303f;border-radius:14px;padding:6px;box-shadow:0 20px 60px #000c;display:none}"+
   "#topMenu.on{display:block}"+
   "#topMenu .tm-row{display:flex;align-items:center;justify-content:space-between;gap:10px;padding:5px 8px;border-radius:9px;color:#c9d4e2;font-size:12px}"+
   "#topMenu .tm-row:hover{background:#1b2431}"+
   "#topMenu .tm-row>*{font-size:12px;padding:3px 6px}";
  document.head.appendChild(st);
  var more=document.createElement("button");more.id="bMore";more.title="القائمة";more.textContent="⋯";
  var menu=document.createElement("div");menu.id="topMenu";
  var move=["bPF","bInsp","fpsSel","bFonts","bFloat","bNewShell","bCred","bDS","bMG","bWB","chgBtn"];
  move.forEach(function(id){
   var el=document.getElementById(id);if(!el)return;
   var row=document.createElement("div");row.className="tm-row";
   var lb=document.createElement("span");lb.textContent=(el.title||el.textContent||id).replace(/\s*\(.*\)\s*$/,"");
   row.appendChild(lb);row.appendChild(el);menu.appendChild(row);
  });
  var ex=document.getElementById("bExp");
  if(ex){ex.style.setProperty("background","linear-gradient(180deg,#43d685,#2aa866)","important");
   ex.style.setProperty("color","#07230f","important");ex.style.setProperty("border","1px solid #2aa866","important");
   ex.style.setProperty("padding","5px 16px","important");ex.style.setProperty("border-radius","9px","important");
   ex.style.setProperty("box-shadow","0 2px 10px #2aa86655","important");}
  var pz=document.createElement("div");pz.id="pvZ";
  pz.innerHTML='<button class="pzb" id="pvZm" title="تصغير المعاينة">\u2212</button><b id="pvZv" title="زوم المعاينة — دوس للرجوع 100%">100%</b><button class="pzb" id="pvZp" title="تكبير المعاينة">+</button>';
  var PVSTEPS=[0.25,0.33,0.5,0.67,0.75,1,1.25,1.5,2,3],pvi=5;
  function pvApply(){var c=document.getElementById("cv");if(!c)return;var z=PVSTEPS[pvi];
   if(window.PV&&PV.on){c.style.transform="";}else{c.style.transform="scale("+z+")";c.style.transformOrigin="center center";}
   var v=document.getElementById("pvZv");if(v)v.textContent=Math.round(z*100)+"%";}
  pz.querySelector("#pvZm").onclick=function(e){e.stopPropagation();if(pvi>0){pvi--;pvApply();}};
  pz.querySelector("#pvZp").onclick=function(e){e.stopPropagation();if(pvi<PVSTEPS.length-1){pvi++;pvApply();}};
  pz.querySelector("#pvZv").onclick=function(e){e.stopPropagation();pvi=5;pvApply();};
  window.__pvApply=pvApply;
  var pb=document.getElementById("projbar");
  if(pb&&pb.parentNode===top)top.insertBefore(pz,pb);else top.appendChild(pz);
  var ctl=document.getElementById("ctl");
  if(ctl&&!document.getElementById("tp")){
   var tp=document.createElement("div");tp.id="tp";
   ["bStart","bBack","play","bFwd"].forEach(function(id){var e=document.getElementById(id);if(e)tp.appendChild(e)});
   ctl.appendChild(tp);
   var tcs=ctl.querySelector(".tc");if(tcs)tcs.classList.add("tcR");
  }
  var br=document.getElementById("brand"),mix=document.getElementById("bMix");
  if(br&&mix&&br.parentNode===top&&mix.parentNode===top)top.insertBefore(br,mix);
  try{var _rn=renderNow;renderNow=function(){_rn.apply(this,arguments);window.__pvApply();}}catch(e){}
  setTimeout(pvApply,300);
  top.insertBefore(more,top.querySelector(".sp")||null);
  document.body.appendChild(menu);
  more.onclick=function(e){e.stopPropagation();var on=menu.classList.toggle("on");
   var r=more.getBoundingClientRect();menu.style.top=(r.bottom+6)+"px";menu.style.left=Math.max(8,Math.min(r.left,innerWidth-270))+"px";};
  document.addEventListener("pointerdown",function(e){if(!menu.contains(e.target)&&e.target!==more)menu.classList.remove("on")});
 }
 if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",go);else go();
})();
/* ===== تابات الخصائص: صوت / مؤثرات / خصائص ===== */
(function(){
 let INSPTAB="خصائص";
 function headOf(k){try{const h=k.querySelector&&k.querySelector("h3,.ds-hd,.ds-sect-t,.inspSecT,summary");return h?h.textContent:""}catch(_){return ""}}
 function catOf(t){t=t||"";
  if(/صوت|موسيق|مستوى|موجة|كتم|سوم|تطبيع|dB|سرعة|توقيت/.test(t))return "صوت";
  if(/مؤثر|فلتر|لون|تدرج|بلور|ظل|LUT|تشبع|سطوع|تباين|توهج|حدود|شفافية|مزج/.test(t))return "مؤثرات";
  return "خصائص"}
 function apply(){const host=document.getElementById("insp");if(!host)return;
  const bar=host.querySelector("#inspTabs");if(!bar)return;
  /* شريط التابات مخفي بالـCSS في الواجهة الحالية. لو خفيّ، مينفعش نخفي مجموعات:
     كانت بتخفي قسم الصوت والمؤثرات ومفيش طريقة ترجّعها. */
  if(getComputedStyle(bar).display==="none"){host.querySelectorAll(".insG").forEach(g=>g.style.display="");return}
  bar.querySelectorAll("button").forEach(b=>b.classList.toggle("on",b.dataset.c===INSPTAB));
  host.querySelectorAll(".insG").forEach(g=>{g.style.display=(g.dataset.cat==="*"||g.dataset.cat===INSPTAB)?"":"none"})}
 function group(){const host=document.getElementById("insp");if(!host)return;
  if(host.querySelector("#inspTabs"))return;
  const kids=Array.prototype.slice.call(host.children);if(!kids.length)return;
  let head=null;if(kids[0]&&kids[0].tagName==="H3")head=kids.shift();
  const buckets={"صوت":[],"مؤثرات":[],"خصائص":[]};
  let cur="خصائص";
  kids.forEach(function(k){
   const hd=headOf(k);
   const isLab=k.tagName==="LABEL"||k.tagName==="H3"||!!hd||(k.classList&&(k.classList.contains("ds-sect")||k.classList.contains("ds-card")));
   if(isLab)cur=catOf(hd||(k.tagName==="LABEL"?k.textContent:""));
   (buckets[cur]||buckets["خصائص"]).push(k)});
  host.innerHTML="";
  if(head)host.appendChild(head);
  const bar=document.createElement("div");bar.id="inspTabs";
  ["صوت","مؤثرات","خصائص"].forEach(function(c){const b=document.createElement("button");b.textContent=c;b.dataset.c=c;b.onclick=function(){INSPTAB=c;apply()};bar.appendChild(b)});
  host.appendChild(bar);
  Object.keys(buckets).forEach(function(c){const d=document.createElement("div");d.className="insG";d.dataset.cat=c;buckets[c].forEach(function(e){d.appendChild(e)});host.appendChild(d)});
  apply()}
 window.__inspGroup=group;
 setTimeout(function(){try{group()}catch(e){}},1500);
})();

/* ===== عرض المكتبة: سحب من الحرف + حفظ (يشتغل على كل التابات) ===== */
(function(){
 try{
  var KEY="goby.libw";
  var root=document.documentElement;
  var w=parseFloat(localStorage.getItem(KEY)||"")||360;
  var g=document.getElementById("grid"); if(!g)return;
  var want=w;
  function apply(v){
   want=v;
   /* سقف ذكي: سيب على الأقل 300px للمفتش و380px للبريفيو، عشان مفيش قطع على أي مقاس شاشة */
   var cap=Math.max(320,Math.min(640,window.innerWidth-680));
   v=Math.max(320,Math.min(v,cap));
   root.style.setProperty("--libw",v+"px");
   try{g.style.setProperty("width","min("+v+"px,90vw)","important")}catch(_){}
   /* المقبض بيسجّل القيمة وبينده المالك الوحيد لكتابة الأعمدة (ui16.applyCols).
      قبل كده كان بيكتب الأعمدة بنفسه برقم ٣٦٠، وui16 بيكتب ٣٤٤ — فالعمود كان
      بيترجّح بينهم ~٢ مرة/ث. */
   try{ localStorage.setItem(KEY,String(Math.round(v))); }catch(_){}
   try{ if(window.gmApplyCols) window.gmApplyCols(); }catch(_){}
  }
  apply(w);
  var h=document.createElement("div");
  h.id="libGrip";
  h.title="اسحب لتغيير عرض المكتبة";
  h.style.cssText="position:fixed;z-index:31;width:12px;cursor:ew-resize;display:none;border-radius:6px;background:linear-gradient(180deg,#ffffff00,#ffffff22,#ffffff00)";
  document.body.appendChild(h);
  function place(){
   try{
    var r=g.getBoundingClientRect(),rtl=(root.getAttribute("dir")!=="ltr");
    var vis=getComputedStyle(g).display!=="none"&&r.width>0;
    h.style.display=vis?"block":"none";
    if(!vis)return;
    h.style.top=r.top+"px";h.style.height=r.height+"px";
    h.style.left=((rtl?r.left:r.right)-6)+"px";
   }catch(e){}
  }
  setInterval(place,350);
  window.addEventListener("resize",function(){try{apply(want)}catch(_){}});
  var drag=null;
  h.addEventListener("pointerdown",function(e){drag={x:e.clientX,w:g.getBoundingClientRect().width};try{h.setPointerCapture(e.pointerId)}catch(_){}e.preventDefault()});
  h.addEventListener("pointermove",function(e){
   if(!drag)return;
   var rtl=(root.getAttribute("dir")!=="ltr");
   var d=rtl?(drag.x-e.clientX):(e.clientX-drag.x);
   var nw=Math.max(320,Math.min(640,drag.w+d));
   apply(nw);place();
  });
  h.addEventListener("pointerup",function(){
   if(!drag)return;drag=null;
   var nw=parseFloat(root.style.getPropertyValue("--libw"))||360;
   try{localStorage.setItem(KEY,String(Math.round(want)))}catch(_){}
  });
 }catch(e){}
})();

/* ===== شريط التشغيل تحت البريفيو: تخطيط فليكس حقيقي بدل التراكب، والثانوي يختفي لو المساحة ضاقت ===== */
(function(){
 try{
  var st=document.createElement('style');st.id='ctlFit';
  st.textContent=[
   '#ctl{display:flex!important;flex-wrap:nowrap!important;align-items:center!important;gap:6px!important;overflow:hidden!important;position:relative!important;padding:6px 10px!important}',
   '#ctl #tp{position:static!important;left:auto!important;right:auto!important;top:auto!important;transform:none!important;margin:0 2px!important;z-index:auto!important;flex:0 0 auto!important}',
   '#ctl>*{flex:0 0 auto!important;min-width:0!important}',
   '#ctl .tc{min-width:0!important;white-space:nowrap!important;overflow:hidden!important;text-overflow:ellipsis}',
   '#ctl #fps{flex:0 0 auto!important}','#ctl #rqBtn{order:9!important}','#ctl .tc{order:0!important;position:static!important;left:auto!important;right:auto!important;top:auto!important;transform:none!important}'
  ].join("");
  document.head.appendChild(st);
  var c=document.getElementById('ctl');if(!c)return;
  function dbSpan(){for(var i=0;i<c.children.length;i++){var e=c.children[i];if(e.tagName!=='BUTTON'&&e.tagName!=='DIV'||e.id==='tp'){if(e.tagName!=='BUTTON'&&/dB/.test(e.textContent||''))return e}}for(var j=0;j<c.children.length;j++){var d=c.children[j];if(/dB/.test(d.textContent||'')&&!d.querySelector('button'))return d}return null}
  /* بنقيس عرض الشريط الأول: نفس العرض = نفس النتيجة، فمفيش داعي نشيل display
     من كل عنصر ونرجّع نخبّيه تاني كل ٩٠٠ مللي (mutation + layout على الفاضي). */
  var _fitKey='';
  function fit(){
   try{
    var _k=c.clientWidth+'|'+c.children.length;
    if(_k===_fitKey)return;
    var t=[dbSpan(),document.getElementById('fps'),document.getElementById('bScopes'),document.getElementById('bSafe'),document.getElementById('bFl'),document.getElementById('bLoop'),document.getElementById('rqBtn')];
    t.forEach(function(e){if(e)e.style.removeProperty('display')});
    for(var i=0;i<t.length;i++){
     if(c.scrollWidth<=c.clientWidth+1)break;
     var e=t[i];if(e)e.style.setProperty('display','none','important');
    }
    _fitKey=_k;
   }catch(_){}
  }
  try{new ResizeObserver(fit).observe(c)}catch(_){}
  window.addEventListener('resize',fit);
  setInterval(fit,900);fit();
 }catch(e){}
})();

/* معاينة حية لخط النص + شكل الأرقام في إعدادات النص */
(function(){
 try{
  document.addEventListener("change",function(e){
   var t=e.target;if(!t||!t.getAttribute)return;
   var p=t.getAttribute("data-p");
   if(p!=="font"&&p!=="numStyle")return;
   var pv=document.getElementById("fpv");if(!pv)return;
   var sel=document.querySelector('select[data-p="font"]');
   if(sel)pv.style.fontFamily="'"+sel.value+"'";
   var ns=document.querySelector('select[data-p="numStyle"]');
   var sample="الدولية ٢١ — 123";
   if(ns&&ns.value==="ind")sample=sample.replace(/[0-9]/g,function(d){return String.fromCharCode(0x0660+ +d)});
   if(ns&&ns.value==="lat")sample=sample.replace(/[\u0660-\u0669]/g,function(d){return String(d.charCodeAt(0)-0x0660)});
   pv.textContent=sample;
  },true);
 }catch(e){}
})();

/* ===== شريط تشغيل واضح تحت المعاينة: أزرار كبيرة، تشغيل/إيقاف، أول المشروع، إطار للخلف/للأمام، الزمن، تكرار ===== */
(function(){
 try{
  var st=document.createElement('style');st.id='pbarX';
  st.textContent=[
   '#ctl{padding:6px 10px!important;min-height:52px!important;flex-wrap:nowrap!important;gap:8px!important}',
   '#ctl #tp{position:static!important;left:auto!important;right:auto!important;top:auto!important;transform:none!important;display:flex!important;align-items:center!important;gap:6px!important;order:-2!important;flex:0 0 auto!important;z-index:auto!important}',
   '#ctl #pvScrub{flex:1 1 auto!important;width:auto!important;min-width:70px!important;order:2!important}',
   '#ctl #nw-box{order:3!important;flex:0 0 auto!important}',
   '#ctl #tp button{min-width:42px!important;height:38px!important;font-size:15px!important;border-radius:11px!important;padding:0 9px!important;background:#1f2129!important;border:1px solid #33363f!important;color:#e6e8ee!important;display:inline-flex!important;align-items:center!important;justify-content:center!important}',
   '#ctl #tp #play{min-width:50px!important;height:42px!important;font-size:19px!important;background:linear-gradient(180deg,#2ea8ff,#1b7fe0)!important;border-color:#1b7fe0!important;color:#fff!important}',
   '#ctl #tp #bLoop2{min-width:0!important;padding:0 9px!important;font-size:11px!important;font-weight:800!important;white-space:nowrap!important;letter-spacing:0}',
   '#ctl #tp #bLoop2 .tlb{display:inline!important;font-size:inherit!important;font-weight:inherit!important;white-space:nowrap!important}',
   '#ctl .tc{order:-1!important;font-size:12.5px!important;min-width:112px!important;flex:0 0 auto!important}',
   '@media(max-width:560px){#ctl{flex-wrap:wrap!important;row-gap:6px!important}#ctl #tp button{min-width:44px!important;height:44px!important;font-size:16px!important}#ctl #tp #play{min-width:54px!important;height:48px!important;font-size:21px!important}#ctl #tp #bLoop2{min-width:0!important;padding:0 7px!important;font-size:10.5px!important}#ctl .tc{min-width:0!important;font-size:11.5px!important}}'
  ].join("");
  document.head.appendChild(st);
  var tp=document.getElementById('tp');
  if(tp){tp.style.setProperty('position','static','important');tp.style.setProperty('left','auto','important');tp.style.setProperty('transform','none','important');}
  var bs=document.getElementById('bStart');if(bs){bs.title='أول المشروع (Home)';bs.onclick=function(e){e.preventDefault();seek(0)}}
  var bb=document.getElementById('bBack');if(bb){bb.textContent='◀|';bb.title='إطار للخلف (←)';bb.onclick=function(e){e.preventDefault();seek(S.t-1/FPS())}}
  var bf=document.getElementById('bFwd');if(bf){bf.textContent='|▶';bf.title='إطار للأمام (→)';bf.onclick=function(e){e.preventDefault();seek(S.t+1/FPS())}}
  var LOOPKEY='montage_loop';
  function paintLoop(){var b=document.getElementById('bLoop2');if(!b)return;
   b.innerHTML='<span class="tlb" style="display:inline">'+(S.loop?'تكرار: نعم':'تكرار: لا')+'</span>';b.style.setProperty('white-space','nowrap','important');
   b.style.setProperty('background',S.loop?'#1f6f4a':'#1f2129','important');
   b.style.setProperty('border-color',S.loop?'#2f9e6b':'#33363f','important');
   b.style.setProperty('color',S.loop?'#d7ffe9':'#e6e8ee','important');}
  try{var lv=localStorage.getItem(LOOPKEY);S.loop=(lv===null)?true:(lv==='1')}catch(e){S.loop=true}
  if(tp&&!document.getElementById('bLoop2')){
   var lb=document.createElement('button');lb.id='bLoop2';lb.type='button';
   lb.onclick=function(e){e.preventDefault();S.loop=!S.loop;try{localStorage.setItem(LOOPKEY,S.loop?'1':'0')}catch(_){}paintLoop();toast('التكرار: '+(S.loop?'شغال — بيرجع من أول المشروع':'مقفول'))};
   tp.appendChild(lb);
  }
  paintLoop();setTimeout(paintLoop,800);
  addEventListener('keydown',function(e){
   if(/INPUT|SELECT|TEXTAREA/.test(e.target.tagName))return;
   if(e.code==='Home'){e.preventDefault();seek(0)}
   else if(e.code==='End'){e.preventDefault();seek(S.dur)}
  });
  setInterval(function(){
   var b=document.getElementById('play');
   if(b&&window.ICON){var w=S.playing?'pause':'play';if(b.dataset.ic!==w){b.dataset.ic=w;b.innerHTML=ICON(w,24)}}
   var l=document.getElementById('bLoop2');
   if(l&&((l.textContent||'').indexOf('نعم')>0)!==!!S.loop)paintLoop();
  },250);
 }catch(e){try{console.warn('pbar',e)}catch(_){}}
})();

/* ===== حفظ المشروع كملف .gobyproj وفتحه تاني من الواجهة ===== */
(function(){
 try{
  var CAP=80*1024*1024; /* أقصى حجم لملفات الميديا اللي بتتحفظ جوه المشروع */
  function b64(blob){return new Promise(function(res,rej){var fr=new FileReader();fr.onload=function(){res(String(fr.result).split(",")[1]||"")};fr.onerror=rej;fr.readAsDataURL(blob)})}
  async function blobOf(m){
   try{ if(m.file instanceof Blob) return m.file; }catch(e){}
   try{ var u=(m.el&&(m.el.currentSrc||m.el.src))||""; if(!u) return null; var r=await fetch(u); if(!r.ok) return null; return await r.blob(); }catch(e){ return null }
  }
  function cleanClip(c){var o={};for(var k in c){if(k==="el"||k==="file"||k==="buf"||k==="abuf"||k==="rb"||k==="th"||k==="lot"||k==="seq")continue;if(typeof c[k]==="function")continue;o[k]=c[k]}return o}
  async function saveProj(){
   try{
    var files=[],total=0,manifest=[];
    for(var i=0;i<S.media.length;i++){var m=S.media[i];var b=await blobOf(m);
     if(!b){manifest.push({name:m.name,kind:m.kind,dur:m.dur,embedded:false});continue}
     if(total+b.size>CAP){manifest.push({name:m.name,kind:m.kind,dur:m.dur,embedded:false});continue}
     total+=b.size;manifest.push({name:m.name,kind:m.kind,dur:m.dur,embedded:true,mime:b.type||""});
     files.push({name:m.name,data:await b64(b)})}
    /* كل كليب ميديا لازم يطلع من الملف مربوط باسم ميديته. الكليبات اللي بتتعمل
       برمجيًا (سكربتات/قوالب) مبيبقى عندها name، فالربط كان بيضيع والصور
       كانت بتفتح فاضية. هنا بنربط عن طريق عنصر الميديا نفسه قبل الحفظ. */
    var elName=new Map();
    for(var mi=0;mi<S.media.length;mi++){var mm=S.media[mi];if(mm&&mm.el)elName.set(mm.el,mm.name)}
    for(var ci=0;ci<S.clips.length;ci++){var cc=S.clips[ci];
     if((cc.type==="media"||cc.type==="audio")&&!cc.mediaName){
      var nm2=cc.name||elName.get(cc.el);
      if(nm2)cc.mediaName=nm2}}
    var proj={app:"goby-mon",format:"gobyproj",v:2,savedAt:new Date().toISOString(),
      w:S.w,h:S.h,dur:S.dur,fps:FPS(),master:S.master,
      cam3:S.cam3?Object.assign({},S.cam3):null,
      camK3:(S.camK3||[]).map(function(k){return {t:k.t,v:Object.assign({},k.v),e:k.e||"ease",pos:k.pos||null,target:k.target||null}}),
      camMode:S.camMode||null,
      tracks:(S.tracks||[]).map(function(t){var o={};for(var k in t){if(typeof t[k]!=="function")o[k]=t[k]}return o}),
      tid:S.tid,clips:S.clips.map(cleanClip),media:manifest,files:files};
    var blob=new Blob([JSON.stringify(proj)],{type:"application/json"});
    var u=URL.createObjectURL(blob),a=document.createElement("a");
    a.href=u;a.download="project-"+new Date().toISOString().slice(0,16).replace(/[:T]/g,"-")+".gobyproj";a.click();
    setTimeout(function(){try{URL.revokeObjectURL(u)}catch(e){}},4000);
    toast("المشروع اتحفظ كملف ("+Math.round(blob.size/1024)+" كيلوبايت)");
   }catch(e){toast("حفظ المشروع فشل: "+(e&&e.message||e))}
  }
  async function openProj(file){
   try{
    var proj=JSON.parse(await file.text());
    if(proj.format!=="gobyproj")return toast("الملف ده مش مشروع Goby mon");
    pause();
    S.clips=[];S.media=[];S.sel=null;S.msel=[];
    S.w=proj.w||S.w;S.h=proj.h||S.h;S.dur=proj.dur||12;try{if(proj.fps)localStorage.montage_fps=proj.fps}catch(e){}
    try{ S.cam3=proj.cam3?Object.assign({},proj.cam3):null;
      S.camK3=(proj.camK3||[]).map(function(k){return {t:+k.t,v:Object.assign({},k.v||{}),e:k.e||"ease",pos:k.pos||null,target:k.target||null}});
      S.camMode=proj.camMode||null;
      if(window.CAM3&&CAM3.paint)setTimeout(function(){try{CAM3.paint()}catch(e){}},60);
    }catch(e){}
    /* المسارات (الترتيب والظهور والشفافية) كانت مش بتتحفظ خالص، فالمشروع
       يفتح بكليبات على مسارات مش موجودة ومحدش بيرسمها. بنسترجعها، وبنعمل
       أي مسار ناقص بيشاور عليه كليب. */
    try{
     if(proj.tracks&&proj.tracks.length){S.tracks=proj.tracks.map(function(t){var o={};for(var k in t)o[k]=t[k];return o})}
     S.tracks=S.tracks||[];
     var tmax=0;S.tracks.forEach(function(t){if(+t.id>tmax)tmax=+t.id});
     (proj.clips||[]).forEach(function(c){if(+c.track>tmax)tmax=+c.track});
     for(var ti2=1;ti2<=tmax;ti2++){
      if(!S.tracks.some(function(t){return +t.id===ti2}))S.tracks.push({id:ti2,name:"مسار "+ti2})}
     S.tracks.sort(function(a,b){return (+a.id)-(+b.id)});
     S.tid=tmax||S.tid;
    }catch(e){}
    var byName={};
    /* فتح المشروع كان بيمشي على الملفات واحد ورا التاني: كل فيديو/صوت بيستنى
       onloadeddata بتاعه قبل ما اللي بعده يبدأ أصلًا، فمشروع فيه ٢٤ ملف بيضيّع
       ثواني في انتظار متسلسل (المقاس: ~١ ثانية لفتح مشروع ١٠ دقايق).
       هنا بنجهّز كل الملفات مرة واحدة ونستنى الكل مع بعض. الترتيب محفوظ زي ما هو
       لأن Promise.all بيرجّع بنفس ترتيب الإدخال. */
    var pend=[];
    for(var i=0;i<(proj.files||[]).length;i++){
     pend.push((function(f,man){
      var bin=atob(f.data),len=bin.length,u8=new Uint8Array(len);
      for(var j=0;j<len;j++)u8[j]=bin.charCodeAt(j);
      var blob=new Blob([u8],{type:man.mime||"application/octet-stream"});
      var url=URL.createObjectURL(blob),kind=man.kind||"video",el;
      if(kind==="image"){el=new Image();el.src=url;
       return el.decode().catch(function(){}).then(function(){return {man:man,el:el,blob:blob,kind:kind}});}
      el=document.createElement(kind==="audio"?"audio":"video");el.src=url;el.preload="auto";el.playsInline=true;
      return new Promise(function(r){el.onloadeddata=r;el.onerror=r;setTimeout(r,4000)})
       .then(function(){return {man:man,el:el,blob:blob,kind:kind}});
     })(proj.files[i],(proj.media||[])[i]||{}));
    }
    var got=await Promise.all(pend);
    for(var gi=0;gi<got.length;gi++){
     var g1=got[gi],man1=g1.man;
     var rec={name:man1.name,kind:g1.kind,dur:man1.dur,el:g1.el,file:new File([g1.blob],man1.name||"media",{type:g1.blob.type})};
     S.media.push(rec);byName[man1.name]=rec;
    }
    /* احتياطي للملفات القديمة اللي اتخزنت من غير ربط: بنوزّع الميديا
       المستوردة على كليبات الميديا بالترتيب بدل ما تفتح فاضية. */
    var unlinked=[];
    for(var ui=0;ui<S.media.length;ui++)unlinked.push(S.media[ui]);
    for(var k=0;k<proj.clips.length;k++){
     var c=proj.clips[k];
     if(c.type==="media"||c.type==="audio"){
      var nm=c.mediaName||c.name,m2=byName[nm];
      if(!m2){for(var uj=0;uj<unlinked.length;uj++){var cand=unlinked[uj];
        if(!cand._used&&(c.type==="audio")===(cand.kind==="audio")){m2=cand;break}}}
      /* كان بيمسح الاسم من byName بعد أول كليب يستخدمه، فأي ملف ميديا بيتستخدم
         في أكتر من كليب (نفس الفيديو في ٣ مواضع مثلًا) الكليبات التانية بتفتح
         من غير ميديا. المقاس: مشروع ٤٦ كليب، ١٢ كليب كانوا بيفتحوا فاضيين.
         الاسم بيفضل في byName، و_used بيخص الاحتياطي اللي تحت بس. */
      if(m2){c.el=m2.el;c.file=m2.file;c.mediaName=m2.name;m2._used=true}
     }
     c.id=++S.uid;S.clips.push(c);
    }
    try{if(window.CA&&CA.checkProject)CA.checkProject()}catch(e){}
    /* مشروع فيه خلفية الحارة: موديولها بيتحمّل قبل الرندر */
    try{if(window.MODneedForProject)MODneedForProject(S.clips)}catch(e){}
    try{sizeCanvas()}catch(e){}
    buildTL();insp();req();try{layerThumbs()}catch(e){}
    toast("المشروع اتفتح: "+S.clips.length+" عنصر"+(proj.files&&proj.files.length<((proj.media||[]).length)?" — فيه ملفات ميديا محتاجة استيراد يدوي":""));
   }catch(e){toast("فتح المشروع فشل: "+(e&&e.message||e))}
  }
  var top=document.getElementById("top");
  if(top){
   var bs=document.createElement("button");bs.id="bSaveProj";bs.textContent="حفظ المشروع";bs.title="حفظ المشروع كملف .gobyproj يفتح تاني في البرنامج";
   bs.style.cssText="flex:0 0 auto;font-weight:800;padding:4px 10px;border-radius:8px;border:1px solid #fff3;color:#fff;background:#1f6f4a";
   bs.onclick=saveProj;
   var bo=document.createElement("button");bo.id="bOpenProj";bo.textContent="فتح مشروع";bo.title="فتح ملف .gobyproj";
   bo.style.cssText="flex:0 0 auto;font-weight:800;padding:4px 10px;border-radius:8px;border:1px solid #fff3;color:#fff;background:#2a4f8f";
   var inp=document.createElement("input");inp.type="file";inp.accept=".gobyproj,application/json";inp.style.display="none";
   inp.onchange=function(){if(inp.files&&inp.files[0])openProj(inp.files[0]);inp.value=""};
   bo.onclick=function(){inp.click()};
   top.insertBefore(bo,top.firstChild);top.insertBefore(bs,top.firstChild);document.body.appendChild(inp);
  }
 }catch(e){try{console.warn("projfile",e)}catch(_){}}
})();

/* ================= قسم «الحركة» في لوحة خصائص العنصر =================
   زي Camtasia Behavior Properties: مفتاح رئيسي «الحركة كلها» وتحته تلات
   بلوكات — الدخول، أثناء العرض، الخروج — كل واحد فيه نوع وحركة (قائمة كاملة)
   وتوقيته الخاص. الحقول اللي مش ليها معنى في النوع المختار بتختفي لوحدها. */
(function(){
 const OKT=["text","shape","media","bg","fx","code","studio"];
 const SPD=[[.3,"سريع"],[.6,"عادي"],[1,"بطيء"]];
 const SEED={fadeUp:["fade","fadeUp"],fade:["fade","fade"],pop:["bounce","popBounce"],type:["fade","fade"],
  slideR:["slide","slideSmooth","r"],slideL:["slide","slideSmooth","l"],slideU:["slide","slideSmooth","u"],slideD:["slide","slideSmooth","d"],
  blurIn:["blur","blurFade"],blurZoom:["blur","blurZoom"],drop:["bounce","dropBounce"],dropRot:["bounce","dropBounce"],
  zoom:["zoom","zoomIn"],zoomOut:["zoom","zoomOutIn"],spin:["rotate","rotCW"],flipX:["flip","flipH"],flip:["flip","flipV"],
  rubber:["bounce","popBounce"],bounceIn:["bounce","popBounce"],popRot:["bounce","popBounce"],swing:["rotate","rotCW"],
  skew:["slide","slideSmooth"],glitch:["blur","blurFade"],flicker:["fade","fade"],riseBlur:["blur","blurFade"],
  stretch:["zoom","zoomIn"],letters:["fade","fade"],shrinkIn:["zoom","zoomOutIn"],wipe:["reveal","wipeR"]};
 const MOVEN={float:"float",shake:"shake",pulse:"zoomPulse",swing:"rotTilt",bob:"bob",wave:"wave",drift:"panR",heart:"zoomPulse",jelly:"rotTilt"};
 const opt=(rows,cur)=>rows.map(r=>`<option value="${r[0]}"${r[0]===cur?" selected":""}>${r[1]}</option>`).join("");
 const mvOpts=(s,t)=>opt((MO_MOVES[s]&&MO_MOVES[s][t])||[["","—"]],"");
 function legacy(c,m){
  const p=c.p||{};let any=false;
  if(p.anim&&p.anim!=="none"&&m.in.type==="none"){const s=SEED[p.anim];if(s){m.in.type=s[0];m.in.move=s[1];if(s[2])m.in.dir=s[2];m.in._lg=1;any=true}}
  if(p.animOut&&p.animOut!=="none"&&m.out.type==="none"){const s=SEED[p.animOut];if(s){m.out.type=s[0];m.out.move=s[1];if(s[2])m.out.dir=s[2];m.out._lg=1;any=true}}
  if(p.mv&&p.mv!=="none"&&m.during.type==="none"){const k=MOVEN[p.mv];if(k){m.during.move=k;
    m.during.type=k==="zoomPulse"?"zoom":k==="rotTilt"?"rotate":k==="panR"?"pan":"shake";m.during._lg=1;any=true}}
  return any}
 const stageHTML=(s,title)=>{
  const t=`mo-${s}`;
  return `<div class="moblk" data-s="${s}"><div class="moblk-h">${title}</div>`
   +`<div class="moR" data-r="type"><label>النوع</label><div>${`<select id="${t}-type">${opt(MO_FAM[s],"none")}</select>`}</div></div>`
   +`<div class="moR" data-r="move"><label>الحركة</label><div><select id="${t}-move"></select></div></div>`
   +`<div class="moR" data-r="dir"><label>الاتجاه</label><div><select id="${t}-dir">${opt([["r","من اليمين"],["l","من الشمال"],["u","من فوق"],["d","من تحت"]],"r")}</select></div></div>`
   +`<div class="moR" data-r="speed"><label>السرعة / الشد</label><div class="mo2"><select id="${t}-spd">${opt(SPD,.6)}</select><input type="range" id="${t}-pow" min="0.2" max="2" step="0.05" value="1"></div></div>`
   +`</div>`};
 const duringHTML=()=>`<div class="moblk" data-s="during"><div class="moblk-h">أثناء العرض</div>`
  +`<div class="moR" data-r="type"><label>النوع</label><div><select id="mo-during-type">${opt(MO_FAM.during,"none")}</select></div></div>`
  +`<div class="moR" data-r="move"><label>الحركة</label><div><select id="mo-during-move"></select></div></div>`
  +`<div class="moR" data-r="dir"><label>الاتجاه</label><div><select id="mo-during-dir">${opt([["r","لليمين"],["l","لليسار"],["u","لأعلى"],["d","لأسفل"]],"r")}</select></div></div>`
  +`<div class="moR" data-r="zoom"><label>مقدار التكبير <b class="moV" id="mo-during-zoomV">1.15</b></label><input type="range" id="mo-during-zoom" min="0.5" max="2" step="0.01" value="1.15"></div>`
  +`<div class="moR" data-r="rot"><label>مقدار الدوران <b class="moV" id="mo-during-rotV">3°</b></label><input type="range" id="mo-during-rot" min="-30" max="30" step="1" value="3"></div>`
  +`<div class="moR" data-r="op"><label>مقدار الشفافية <b class="moV" id="mo-during-opV">60%</b></label><input type="range" id="mo-during-op" min="0" max="1" step="0.01" value="0.6"></div>`
  +`<div class="moR" data-r="turn"><label>وقت اللفة (ثانية)</label><div><input type="number" id="mo-during-turn" min="0.2" max="20" step="0.1" value="3"></div></div>`
  +`<div class="moR" data-r="delay"><label>التأخير (ثانية)</label><div><input type="number" id="mo-during-delay" min="0" max="60" step="0.1" value="0"></div></div>`
  +`<div class="moR" data-r="loops"><label>عدد اللفات</label><div><input type="number" id="mo-during-loops" min="1" max="99" step="1" value="1"></div></div>`
  +`<div class="moR" data-r="forever"><label>لفّ على طول</label><div><input type="checkbox" id="mo-during-forever"></div></div>`
  +`</div>`;
 (window.INSP_AFTER=window.INSP_AFTER||[]).push(function(){
  const c=sel();if(!c||!OKT.includes(c.type))return;
  const el=$("#insp");if(!el||el.querySelector("#motionS"))return;
  const m=moRead(c);const lg=legacy(c,m);
  const box=document.createElement("div");box.className="tcard";box.id="motionS";
  box.innerHTML=`<div class="moHead"><h3>الحركة</h3><label class="moSw"><input type="checkbox" id="mo-all"${m.on!==false?" checked":""}><span>الحركة كلها</span></label></div>`
   +`<div id="moBody">${stageHTML("in","الدخول")}${duringHTML()}${stageHTML("out","الخروج")}</div>`
   +`<div class="moNote" id="moNote" style="display:none">فيه حركة من إعدادات النص. اختيار حركة هنا بيستبدلها.</div>`;
  el.appendChild(box);
  const q=id=>box.querySelector("#"+id);
  const sync=()=>{
   const show=(blk,r,on)=>{const n=box.querySelector(`.moblk[data-s="${blk}"] .moR[data-r="${r}"]`);if(n)n.style.display=on?"":"none"};
   ["in","out"].forEach(s=>{
    const t=m[s],ty=t.type||"none",mv=box.querySelector(`#mo-${s}-move`);
    mv.innerHTML=mvOpts(s,ty);mv.value=t.move&&((MO_MOVES[s][ty]||[]).some(r=>r[0]===t.move))?t.move:((MO_MOVES[s][ty]||[["",""]])[0][0]);
    box.querySelector(`#mo-${s}-type`).value=ty;
    box.querySelector(`#mo-${s}-dir`).value=t.dir||"r";
    const spd=box.querySelector(`#mo-${s}-spd`);spd.value=String(SPD.reduce((a,r)=>Math.abs(r[0]-(t.dur||.6))<Math.abs(a-(t.dur||.6))?r[0]:a,SPD[0][0]));
    box.querySelector(`#mo-${s}-pow`).value=t.power??1;
    const on=ty!=="none";
    show(s,"move",on);show(s,"speed",on);show(s,"dir",on&&!!MO_DIRTYPES[s][ty])});
   const d=m.during,dy=d.type||"none",dm=box.querySelector("#mo-during-move");
   dm.innerHTML=mvOpts("during",dy);
   dm.value=d.move&&((MO_MOVES.during[dy]||[]).some(r=>r[0]===d.move))?d.move:((MO_MOVES.during[dy]||[["",""]])[0][0]);
   box.querySelector("#mo-during-type").value=dy;
   box.querySelector("#mo-during-dir").value=d.dir||"r";
   box.querySelector("#mo-during-zoom").value=d.zoom??1.15;box.querySelector("#mo-during-zoomV").textContent=(+(d.zoom??1.15)).toFixed(2);
   box.querySelector("#mo-during-rot").value=d.rot??3;box.querySelector("#mo-during-rotV").textContent=(d.rot??3)+"°";
   box.querySelector("#mo-during-op").value=d.op??0.6;box.querySelector("#mo-during-opV").textContent=Math.round((d.op??0.6)*100)+"%";
   box.querySelector("#mo-during-turn").value=d.turn??3;
   box.querySelector("#mo-during-delay").value=d.delay??0;
   box.querySelector("#mo-during-loops").value=d.loops||1;
   box.querySelector("#mo-during-forever").checked=!!d.forever;
   const on2=dy!=="none",loopy=!!MO_LOOPY.during[dy];
   show("during","move",on2);show("during","dir",on2&&!!MO_DIRTYPES.during[dy]);
   show("during","zoom",on2&&(dy==="zoom"||dy==="pan"));
   show("during","rot",on2&&dy==="rotate");
   show("during","op",on2&&dy==="opacity");
   show("during","delay",on2);
   show("during","turn",on2&&loopy);show("during","loops",on2&&loopy&&!d.forever);
   show("during","forever",on2&&loopy);
   q("moBody").style.display=m.on===false?"none":"";
   q("moNote").style.display=lg&&!m._touched?"":"none";
  };
  /* أول تعديل من هنا بياخد ملكية الحركة: بنشيل حركة النص القديمة عشان مايتضاعفش */
  /* أول تعديل من المستخدم بياخد ملكية الحركة: الكائن اللي معروض بقى هو c.mo */
  const own=()=>{if(!c.mo)c.mo=m;m._touched=1;if(c.p){if(c.p.anim&&c.p.anim!=="none")c.p.anim="none";
    if(c.p.animOut&&c.p.animOut!=="none")c.p.animOut="none";if(c.p.mv&&c.p.mv!=="none")c.p.mv="none"}};
  const go=()=>{try{snap()}catch(e){};try{req()}catch(e){};try{render&&render()}catch(e){};sync()};
  box.addEventListener("change",e=>{
   const id=e.target.id;if(!id||id.indexOf("mo-")!==0)return;
   if(id==="mo-all"){if(!c.mo)c.mo=m;m.on=!!e.target.checked;go();return}
   own();
   const p=id.split("-"),s=p[1],f=p.slice(2).join("-");
   if(s==="during"){
    if(f==="type"){m.during.type=e.target.value;m.during.move=((MO_MOVES.during[e.target.value]||[["",""]])[0][0]||"")}
    else if(f==="move")m.during.move=e.target.value;
    else if(f==="dir")m.during.dir=e.target.value;
    else if(f==="turn")m.during.turn=Math.max(.2,+e.target.value||3);
    else if(f==="delay")m.during.delay=Math.max(0,+e.target.value||0);
    else if(f==="loops")m.during.loops=Math.max(1,Math.round(+e.target.value||1));
    else if(f==="forever")m.during.forever=!!e.target.checked;
   }else if(m[s]){
    if(f==="type"){m[s].type=e.target.value;m[s].move=((MO_MOVES[s][e.target.value]||[["",""]])[0][0]||"")}
    else if(f==="move")m[s].move=e.target.value;
    else if(f==="dir")m[s].dir=e.target.value;
    else if(f==="spd")m[s].dur=+e.target.value||.6;
   }
   go()});
  box.addEventListener("input",e=>{
   const id=e.target.id;if(!id||id.indexOf("mo-")!==0||e.target.type!=="range")return;
   own();const p=id.split("-"),s=p[1],f=p.slice(2).join("-");
   if(s==="during"){
    if(f==="zoom")m.during.zoom=+e.target.value;
    else if(f==="rot")m.during.rot=+e.target.value;
    else if(f==="op")m.during.op=+e.target.value;
   }else if(m[s]&&f==="pow")m[s].power=+e.target.value;
   try{req()}catch(_){}sync()});
  sync();
 });
})();
