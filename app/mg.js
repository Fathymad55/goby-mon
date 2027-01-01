/* ==========================================================
   mg.js — وضع «موشن جرافيكس» (v0.31)
   نموذج وصفي مستوحى من Motion Canvas (MIT): مشهد = طبقات، كل طبقة
   بتدخل/تخرج بحركة، وبتتحول كليبات في التايم لاين الرئيسي عشان
   تتصدّر بنفس محرك التطبيق (فريم-فريم) من غير أي محرك زيادة.
   ========================================================== */
const MG_MOVES=["fade","pop","slide","zoomIn","blurIn","fadeUp","wipe"];
function mgMoves(){return MG_MOVES.filter(k=>TRANS&&TRANS[k])}
function mgPanel(add,g){
 const mv=mgMoves();
 const opts=mv.map(k=>`<option value="${k}">${TRANS[k].n||k}</option>`).join("");
 const box=document.createElement("div");box.className="ds-panel";
 box.innerHTML=DS.card({ic:IG("film",14),title:"موشن جرافيكس",badge:"نموذج مشاهد",
  sub:"اكتب المشهد، واختار الحركة، والتطبيق يحوّله طبقات متحركة في التايم لاين (تتصدّر زي أي كليب).",
  body:`<label class="ds-lab">العنوان</label><input id="mgT" class="ds-in" value="فكرة كبيرة">
  <label class="ds-lab">السطر الثاني (اختياري)</label><input id="mgS" class="ds-in" value="بسطر توضيحي صغير">
  <div class="ds-row"><div><label class="ds-lab">حجم العنوان</label><input id="mgSize" type="number" class="ds-in" value="120" min="30" max="260"></div>
  <div><label class="ds-lab">لون</label><input id="mgCol" type="color" value="#ffffff" style="width:100%;height:34px;border:0;background:none"></div></div>
  <div class="ds-row"><div><label class="ds-lab">حركة الدخول</label><select id="mgIn" class="ds-in">${opts}</select></div>
  <div><label class="ds-lab">حركة الخروج</label><select id="mgOut" class="ds-in"><option value="none">بدون</option>${opts}</select></div></div>
  <div class="ds-row"><div><label class="ds-lab">مدة العنصر (ث)</label><input id="mgDur" type="number" class="ds-in" value="3" min=".5" step=".5"></div>
  <div><label class="ds-lab">فاصل بين الطبقات</label><input id="mgStg" type="number" class="ds-in" value=".35" min="0" step="0.05"></div></div>
  <label class="ds-chk"><input id="mgShape" type="checkbox"> شريط خلف العنوان</label>
  <div class="ds-row" style="margin-top:10px"><button id="mgGo" class="ds-btn pri">أضف المشهد للتايم لاين</button></div>
  <p class="ds-note">النموذج الوصفي مستوحى من Motion Canvas (MIT) — التشغيل والتصدير بمحرك التطبيق نفسه.</p>`});
 g.appendChild(box);
 const el=id=>box.querySelector("#"+id);
 el("mgGo").onclick=()=>{
  const T=(el("mgT").value||"").trim(),SUB=(el("mgS").value||"").trim();
  if(!T&&!SUB)return toast("اكتب عنوان الأول");
  const size=Math.max(30,Math.min(260,+el("mgSize").value||120)),col=el("mgCol").value||"#fff";
  const tin=el("mgIn").value,tout=el("mgOut").value,du=Math.max(.5,+el("mgDur").value||3),stg=Math.max(0,+el("mgStg").value||0);
  snap();let t=S.t;const made=[];
  if(el("mgShape").checked&&T){
   const w=Math.min(.86,Math.max(.25,T.length*size/(S.w*1.6)));
   const c=addClip({type:"shape",track:"shape",kind:"rect",start:t,dur:du,p:{col:"#6c8cff",w:w,h:Math.min(.2,size/S.h*1.5),x:.5,y:.44,rot:0,soft:true,float:false,op:.9}},false);
   c.trIn="zoomIn";c.trOut=tout;c.trD=.4;made.push(c);
  }
  if(T){
   const c=addClip({type:"text",track:"text",text:T,start:t,dur:du,p:{size:size,col:col,x:.5,y:.5}},false);
   c.trIn=tin;c.trOut=tout;c.trD=.5;made.push(c);
  }
  if(SUB){
   const c=addClip({type:"text",track:"text",text:SUB,start:t+stg,dur:Math.max(1,du-stg),p:{size:Math.round(size*.38),col:col,x:.5,y:.62,op:.92}},false);
   c.trIn=tin;c.trOut=tout;c.trD=.45;made.push(c);
  }
  S.dur=Math.max(S.dur,Math.ceil(t+du+1));S.sel=made[0]?made[0].id:null;
  buildTL();insp();req();toast("اتضاف مشهد ("+made.length+" طبقة)");
 };
}
function mgBtn(){const top=document.querySelector("#top");if(!top||document.getElementById("bMG"))return;
 const b=document.createElement("button");b.id="bMG";b.className="ib";b.dataset.tip="موشن جرافيكس: مشهد متحرك من سطر";b.dataset.sc="";
 b.innerHTML='<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="4" width="18" height="14" rx="3"/><path d="M10 9l5 3-5 3z"/><path d="M8 21h8"/></svg>';
 b.onclick=()=>{tab="mg";buildTabs();buildGrid();gPanel(true)};
 const wb=document.getElementById("bWB")||document.getElementById("bExp");
 if(wb&&wb.parentNode)wb.parentNode.insertBefore(b,wb);else top.appendChild(b)}
/* زر «موشن جرافيكس» اتشال من الشريط: اللوحة اتشالت من الواجهة بقرار المستخدم
   («مش عايزها»). الكود باقي هنا ومش بيتنادى من أي حتة. */
