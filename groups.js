// ===== تجميع الكليبات (Clip groups) =====
// بتعلّم مجموعة كليبات بمعرّف واحد: أي كليب في المجموعة بيتحدد معاها كلها،
// والسحب بيحرّكهم كلهم بنفس الحركة. التجميع بيتحفظ مع المشروع لأنه بيانات على الكليب.
(function(){
 if(window.GROUP)return;
 const list=()=>(typeof mselList==="function")?mselList():[];
 function make(){
  const L=list();
  if(L.length<2)return {err:"اختار كليبين على الأقل (Ctrl/Shift + كليك)"};
  snap();
  const id="g"+(S.uid++);
  for(const c of L)c.grp=id;
  buildTL();insp();
  return {ok:1,id,n:L.length};
 }
 function unmake(){
  const L=list().filter(c=>c.grp);
  if(!L.length)return {err:"مفيش كليبات مجمّعة في التحديد"};
  snap();
  const ids=new Set(L.map(c=>c.grp));
  for(const c of S.clips)if(c.grp&&ids.has(c.grp))delete c.grp;
  buildTL();insp();
  return {ok:1,n:L.length};
 }
 window.GROUP={make,unmake,list};

 const _insp0=window.insp;
 window.insp=function(){
  _insp0();
  const el=document.getElementById("insp");if(!el||el.querySelector("#grpBox"))return;
  const L=list();
  const selGrp=L.filter(c=>c.grp);
  if(L.length<2&&!selGrp.length)return;
  const n=selGrp.length?S.clips.filter(c=>c.grp&&c.grp===selGrp[0].grp).length:0;
  el.insertAdjacentHTML("beforeend",'<div id="grpBox"><h3 style="margin-top:14px">'+IG('link',14)+' تجميع الكليبات</h3><div class="ds-note">'+
   (n?("في المجموعة "+n+" كليب — أي سحب بيحرّكهم كلهم مع بعض."):("محدد "+L.length+" كليب — لو جمّعتهم، أي سحب بيحرّكهم مع بعض."))+
   '</div><div class="row" style="margin-top:6px"><button id="grpGo">اجمع الكليبات</button><button id="grpOff" class="ds-btn">فك التجميع</button></div><div id="grpOut" class="ds-note" style="margin-top:6px"></div></div>');
  const out=document.getElementById("grpOut");
  const go=document.getElementById("grpGo");
  if(go)go.onclick=()=>{
   const r=make();
   try{insp()}catch(e){}
   const o2=document.getElementById("grpOut")||out;
   o2.textContent=r.err?r.err:("اتجمّع "+r.n+" كليب — اسحب أي واحد فيهم وهما يتحركوا مع بعض");
  };
  const off=document.getElementById("grpOff");
  if(off)off.onclick=()=>{
   const r=unmake();
   try{insp()}catch(e){}
   const o2=document.getElementById("grpOut")||out;
   o2.textContent=r.err?r.err:("اتفك تجميع "+r.n+" كليب");
  };
 };
})();
