// ===== ربط الأب والابن (parent / child animation) =====
// بتخلي كليب «أب» يورّث حركته لأي كليب «ابن»: أي حركة أو كي فريم أو تكبير أو دوران
// على الأب بيتنقل للابن تلقائيًا، وتقدر تفك الربط في أي وقت. كود أصلي، مفيش مكتبات.
(function(){
 if(window.PARENT)return;

 function xf(c,t){
  let tx=0,ty=0,s=1,rot=0,a=1,cur=c;
  const seen={};
  while(cur&&cur.parent&&!seen[cur.parent]){
   seen[cur.parent]=1;
   const p=S.clips.find(x=>x.id===cur.parent);if(!p)break;
   const lt=t-p.start;
   const P=p.kf?Object.assign({},p.p||{},kfP(p,lt)):(p.p||{});
   tx+=((P.x??.5)-.5);ty+=((P.y??.5)-.5);s*=(P.sc??1);rot+=((P.rot||0)*Math.PI/180);a*=(P.op??1);
   cur=p;
  }
  return {tx,ty,s,rot,a};
 }

 const CROPK=["cl","cr","ct","cb","kx0","ky0","kx1","ky1"];
 function crop(c,P,t){
  // الابن بيورّث القص من الأب لو هو مش حاطط قص بنفسه
  let cur=c,g=0;
  while(cur&&cur.parent&&g++<20){
   const p=S.clips.find(x=>x.id===cur.parent);if(!p)break;
   const lt=t-p.start,PP=p.kf?Object.assign({},p.p||{},kfP(p,lt)):(p.p||{});
   for(const k of CROPK)if(P[k]===undefined&&PP[k]!==undefined)P[k]=PP[k];
   cur=p;
  }
  return P;
 }
 // كليب الأب اللي بيتسلف منه قناع عزل الشخص (لو الابن ملوش قناع)
 function maskSrc(c){
  if(!c||!window.VMASK)return null;
  const VM=VMASK.VM||{};
  if(VM[c.id])return c;
  if(!c.parent)return null;
  let cur=c,g=0;
  while(cur&&cur.parent&&g++<20){
   const p=S.clips.find(x=>x.id===cur.parent);if(!p)break;
   if(VM[p.id]&&p.vm)return p;
   cur=p;
  }
  return null;
 }
 function shareMask(c){
  try{
   if(!window.VMASK||!c||!c.parent)return;
   const VM=VMASK.VM,p=S.clips.find(x=>x.id===c.parent);
   if(p&&VM[p.id]&&p.vm){VM[c.id]=VM[p.id];c.vm=Object.assign({on:true,lo:0,hi:1,feather:.2,inv:false,step:.1},p.vm);c.vmFrom=p.id}
  }catch(e){}
 }
 function unshare(c){
  try{if(window.VMASK&&c&&c.vmFrom){const VM=VMASK.VM;if(VM[c.id]&&VM[c.id]===VM[c.vmFrom])delete VM[c.id];delete c.vmFrom}}catch(e){}
 }
 function sync(c){
  try{
   if(!window.VMASK||!c||!c.parent||!c.vmFrom)return;
   const VM=VMASK.VM,p=S.clips.find(x=>x.id===c.parent);
   if(!p||!VM[p.id])return;
   if(VM[c.id]!==VM[p.id])VM[c.id]=VM[p.id];
   if(c.vm&&p.vm)c.vm.on=p.vm.on;
  }catch(e){}
 }
 function setParent(c,pid){
  if(!c)return;
  if(pid===c.id)return toast("مش ممكن الكليب يكون أب لنفسه");
  // منع الدايرة: لو pid من نسل c
  let cur=S.clips.find(x=>x.id===pid),g=0;
  while(cur&&cur.parent&&g++<50){if(cur.parent===c.id)return toast("ده بيعمل دايرة (الكليب ده أصلاً أب للأب)");cur=S.clips.find(x=>x.id===cur.parent)}
  snap();
  if(pid){c.parent=pid;shareMask(c)}else{unshare(c);delete c.parent}
  S.dirty=true;buildTL();try{insp()}catch(e){}req();
  toast(pid?"اتربط بالأب — حركته بقت تورّث":"اتفك الربط");
 }

 const kids=id=>S.clips.filter(c=>c.parent===id);

 function injectPC(){
  const el=document.getElementById("insp");if(!el)return;
  if(el.querySelector("#parSel"))return;   /* متحقنش مرتين */
  const c=sel();if(!c)return;
   const par=c.parent?S.clips.find(x=>x.id===c.parent):null;
   const opts=S.clips.filter(x=>x.id!==c.id).map(x=>{
    const nm=(x.name||x.text||x.kind||x.type||"كليب")+"";
    return "<option value='"+x.id+"'"+(c.parent===x.id?" selected":"")+">"+(nm.length>22?nm.slice(0,22)+"…":nm)+"</option>";
   }).join("");
   const n=kids(c.id).length;
   el.insertAdjacentHTML("beforeend","<h3 style='margin-top:14px'>"+IG("link",14)+" أب / ابن</h3>"+
    (par?"<div class='row'><b style='flex:1;font-size:12px'>الأب: "+((par.name||par.text||par.kind||par.type)+"").slice(0,20)+"</b></div>":"")+
    "<div class='row'><select id='parSel' style='flex:1'><option value=''>— مفيش أب —</option>"+opts+"</select></div>"+
    "<div class='row'><button id='parSet'>اربط بالأب</button><button id='parClr'>افك الربط</button></div>"+
    (n?"<div class='row'><small style='font-size:11px;opacity:.8'>تحته "+n+" كليب ابن — حركته بتورّث لهم</small></div>":""));
   const s=document.getElementById("parSel");
   if(s&&c.parent)s.value=String(c.parent);
   const b1=document.getElementById("parSet"),b2=document.getElementById("parClr");
   if(b1)b1.onclick=()=>{const v=s?s.value:"";if(!v)return toast("اختار كليب الأب الأول");setParent(c,+v)};
   if(b2)b2.onclick=()=>setParent(c,null);
 }
 function init(){
  if(window.__parInit)return;window.__parInit=1;
  /* الحقن بعد آخر repaint: مراقب على #insp بيعيد الحقن كل ما البانل يتمسح ويتعاد بناؤه،
     بدل ما نلفّ insp() — اللف بيفقد الحقن لو أي موديول تاني أعاد تعريف insp بعده. */
  const hook=()=>{
   const el=document.getElementById("insp");if(!el)return false;
   if(!window.__parObs){window.__parObs=new MutationObserver(()=>{try{injectPC()}catch(e){}});window.__parObs.observe(el,{childList:true});}
   try{injectPC()}catch(e){}
   return true};
  if(!hook()){setTimeout(hook,800);setTimeout(hook,2000);setTimeout(hook,4000);}
 }
 if(document.readyState==="loading")addEventListener("DOMContentLoaded",()=>setTimeout(init,250));else setTimeout(init,250);
 setTimeout(init,1500);
 window.PARENT={xf,setParent,kids,crop,maskSrc,shareMask,unshare,sync};
})();
