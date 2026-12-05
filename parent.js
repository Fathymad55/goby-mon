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

 function setParent(c,pid){
  if(!c)return;
  if(pid===c.id)return toast("مش ممكن الكليب يكون أب لنفسه");
  // منع الدايرة: لو pid من نسل c
  let cur=S.clips.find(x=>x.id===pid),g=0;
  while(cur&&cur.parent&&g++<50){if(cur.parent===c.id)return toast("ده بيعمل دايرة (الكليب ده أصلاً أب للأب)");cur=S.clips.find(x=>x.id===cur.parent)}
  snap();
  if(pid)c.parent=pid;else delete c.parent;
  S.dirty=true;buildTL();insp();req();
  toast(pid?"اتربط بالأب — حركته بقت تورّث":"اتفك الربط");
 }

 const kids=id=>S.clips.filter(c=>c.parent===id);

 function init(){
  const _insp=insp;insp=function(){
   _insp();const c=sel();if(!c)return;const el=document.getElementById("insp");if(!el)return;
   const par=c.parent?S.clips.find(x=>x.id===c.parent):null;
   const opts=S.clips.filter(x=>x.id!==c.id).map(x=>{
    const nm=(x.name||x.text||x.kind||x.type||"كليب")+"";
    return "<option value='"+x.id+"'"+(c.parent===x.id?" selected":"")+">"+(nm.length>22?nm.slice(0,22)+"…":nm)+"</option>";
   }).join("");
   const n=kids(c.id).length;
   el.insertAdjacentHTML("beforeend","<h3 style='margin-top:14px'>🔗 أب / ابن</h3>"+
    (par?"<div class='row'><b style='flex:1;font-size:12px'>الأب: "+((par.name||par.text||par.kind||par.type)+"").slice(0,20)+"</b></div>":"")+
    "<div class='row'><select id='parSel' style='flex:1'><option value=''>— مفيش أب —</option>"+opts+"</select></div>"+
    "<div class='row'><button id='parSet'>اربط بالأب</button><button id='parClr'>افك الربط</button></div>"+
    (n?"<div class='row'><small style='font-size:11px;opacity:.8'>تحته "+n+" كليب ابن — حركته بتورّث لهم</small></div>":""));
   const s=document.getElementById("parSel");
   if(s&&c.parent)s.value=String(c.parent);
   const b1=document.getElementById("parSet"),b2=document.getElementById("parClr");
   if(b1)b1.onclick=()=>{const v=s?s.value:"";if(!v)return toast("اختار كليب الأب الأول");setParent(c,+v)};
   if(b2)b2.onclick=()=>setParent(c,null);
  };
 }
 if(document.readyState==="loading")addEventListener("DOMContentLoaded",()=>setTimeout(init,250));else setTimeout(init,250);
 setTimeout(init,1500);
 window.PARENT={xf,setParent,kids};
})();
