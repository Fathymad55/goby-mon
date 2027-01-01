/* uilayout.js — تخطيط المحرر: فاصل سحب بين المعاينة والتايم لاين، تكبير التايم لاين باللمس والعجلة،
   مدخلات المشروع في مكان ثابت، سحب ملفات من الجهاز على التطبيق، وألواح المكتبة/الانسبكتور على الموبايل.
   مش بيلغي أي حاجة موجودة: بيضيف فوقها. */
(function(){
 "use strict";
 if(window.UIL)return;window.UIL=1;
 const $=s=>document.querySelector(s),$$=s=>[...document.querySelectorAll(s)];
 const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
 const LS={get(k,d){try{const v=localStorage[k];return v==null?d:JSON.parse(v)}catch(e){return d}},set(k,v){try{localStorage[k]=JSON.stringify(v)}catch(e){}}};
 const isPhone=()=>window.matchMedia("(max-width:820px)").matches;

 /* ---------- ١) فاصل السحب بين المعاينة والتايم لاين ---------- */
 function splitter(){
  const tl=$("#tl");if(!tl||$("#tlsplit"))return;
  const st=document.createElement("style");
  st.textContent="#app{grid-template-rows:44px 1fr var(--tlh,310px)!important}"+
   "#tlsplit{position:fixed;left:0;right:0;height:16px;z-index:27;cursor:row-resize;touch-action:none;background:transparent}"+
   "#tlsplit:after{content:'';position:absolute;left:50%;top:6px;width:46px;height:4px;margin-left:-23px;border-radius:3px;background:#ffffff26}"+
   "#tlsplit:hover:after,#tlsplit.drag:after{background:var(--ac,#6c8cff)}";
  document.head.appendChild(st);
  const app=$("#app");
  const h=document.createElement("div");h.id="tlsplit";h.title="اسحب لتوزيع المساحة بين المعاينة والتايم لاين";
  document.body.appendChild(h);
  const setH=v=>{const max=Math.max(160,innerHeight-200);const hh=clamp(Math.round(v),120,max);app.style.setProperty("--tlh",hh+"px");LS.set("goby.tlh",hh);place()};
  const place=()=>{const r=tl.getBoundingClientRect();h.style.top=Math.max(0,r.top-8)+"px";h.style.width=innerWidth+"px"};
  setH(LS.get("goby.tlh",310));
  let drag=false,y0=0,h0=0;
  const down=e=>{drag=true;h.classList.add("drag");y0=e.clientY;h0=tl.getBoundingClientRect().height;try{h.setPointerCapture(e.pointerId)}catch(_){}e.preventDefault()};
  const move=e=>{if(!drag)return;setH(h0-(e.clientY-y0));e.preventDefault()};
  const up=e=>{if(!drag)return;drag=false;h.classList.remove("drag");try{h.releasePointerCapture(e.pointerId)}catch(_){}};
  h.addEventListener("pointerdown",down);
  h.addEventListener("pointermove",move);
  h.addEventListener("pointerup",up);
  h.addEventListener("pointercancel",up);
  h.addEventListener("dblclick",()=>setH(310));
  addEventListener("resize",place);addEventListener("scroll",place,true);
  setInterval(place,1500);
  window.UIL_SETTL=setH;
 }

 /* ---------- ٢) تكبير التايم لاين: عجلة + إصبعين ---------- */
 function zoomTL(){
  const sc=$("#scroll"),zi=$("#zoom");if(!sc)return;
  const apply=z=>{if(!zi)return;zi.value=clamp(z,1,300);zi.dispatchEvent(new Event("input"))};
  sc.addEventListener("wheel",e=>{
   if(e.ctrlKey)return;                       // التطبيق بيعالج ctrl+wheel بنفسه
   if(!e.shiftKey)return;                      // العجلة العادية بتسكرول زي ما هي
   e.preventDefault();apply((+zi.value||80)*(e.deltaY<0?1.12:.89));
  },{passive:false});
  const pts=new Map();let d0=0,z0=0;
  sc.addEventListener("pointerdown",e=>{
   if(e.pointerType==="mouse")return;
   pts.set(e.pointerId,{x:e.clientX,y:e.clientY});
   if(pts.size===2){const a=[...pts.values()];d0=Math.hypot(a[0].x-a[1].x,a[0].y-a[1].y)||1;z0=+zi.value||80}
  });
  sc.addEventListener("pointermove",e=>{
   if(!pts.has(e.pointerId))return;
   pts.set(e.pointerId,{x:e.clientX,y:e.clientY});
   if(pts.size===2&&d0>0){const a=[...pts.values()];const d=Math.hypot(a[0].x-a[1].x,a[0].y-a[1].y)||1;apply(z0*(d/d0));e.preventDefault()}
  },{passive:false});
  const end=e=>{pts.delete(e.pointerId);if(pts.size<2)d0=0};
  sc.addEventListener("pointerup",end);sc.addEventListener("pointercancel",end);
 }

 /* ---------- ٣) مدخلات المشروع ---------- */
 function projectBar(){
  const top=$("#top");if(!top||$("#projbar"))return;
  const bar=document.createElement("div");bar.id="projbar";
  bar.innerHTML='<input id="pjName" placeholder="اسم المشروع" title="اسم المشروع (بيتسمّى بيه ملف التصدير)">'+
   '<span class="pj-u">ع</span><input id="pjW" type="number" min="16" max="4096" step="2" title="العرض">×'+
   '<span class="pj-u">ط</span><input id="pjH" type="number" min="16" max="4096" step="2" title="الارتفاع">'+
   '<select id="pjFps" title="معدل الفريمات"><option>24</option><option>25</option><option>30</option><option>50</option><option>60</option></select>'+
   '<input id="pjDur" type="number" min="1" max="3600" step="1" title="مدة المشروع بالثواني"><span class="pj-u">ث</span>';
  top.insertBefore(bar,top.firstChild);
  const st=document.createElement("style");
  st.textContent="#projbar{display:flex;align-items:center;gap:4px;margin-inline-end:8px}"+
   "#projbar input,#projbar select{height:26px;font-size:12px;padding:0 6px;border-radius:6px;border:1px solid var(--ln,#2a2b30);background:#17181b;color:var(--tx,#e8eaee)}"+
   "#pjName{width:130px}#pjW,#pjH{width:58px}#pjDur{width:56px}.pj-u{font-size:11px;color:var(--mu,#8b8f98)}"+
   "@media (max-width:820px){#projbar{gap:3px;margin:0}#pjName{width:74px;font-size:11px}#pjW,#pjH{width:44px;font-size:11px}#pjDur{width:40px;font-size:11px}#pjFps{font-size:11px}.pj-u{display:none}}";
  document.head.appendChild(st);
  const name=$("#pjName"),w=$("#pjW"),h=$("#pjH"),fps=$("#pjFps"),dur=$("#pjDur");
  /* وحدات شريط المشروع (ع/ط/ث): محرك الترجمة بيخلط «ع» بزر اللغة فبيطلع AR — بنثبّتها هنا */
  try{
   var gmUnits=function(){var en=!!(window.GM_I18N&&GM_I18N.lang==="en");var L=en?["W","H","s"]:["ع","ط","ث"];var u=document.querySelectorAll("#projbar .pj-u");for(var i=0;i<u.length&&i<L.length;i++){u[i].setAttribute("data-i18n-skip","1");if(u[i].textContent!==L[i])u[i].textContent=L[i]}};
   gmUnits();
   if(window.I18N&&I18N.on)I18N.on(function(){try{gmUnits()}catch(e){}});
  }catch(e){}
  const idle=(el,v)=>{const a=document.activeElement;if(a===el||a===el.nextElementSibling&&a?.classList.contains('nw-dial'))return;el.value=String(v)};
  const sync=()=>{try{
   idle(name,(S&&S.name)||"");idle(w,(S&&S.w)||1080);idle(h,(S&&S.h)||1920);
   idle(fps,typeof FPS==="function"?FPS():30);
   const v=Math.round((S&&S.dur)||20);idle(dur,v);const pd=$('#pd');if(pd)idle(pd,v);
  }catch(e){}};
  sync();
  name.onchange=()=>{try{S.name=name.value}catch(e){}};
  const size=()=>{try{
   const W=clamp(+w.value||1080,16,4096),H=clamp(+h.value||1920,16,4096);
   S.w=W;S.h=H;if(window.buildTL)buildTL();if(window.req)req();
  }catch(e){}};
  w.onchange=size;h.onchange=size;
  fps.onchange=()=>{try{localStorage.montage_fps=+fps.value;if(window.buildTL)buildTL();if(window.req)req()}catch(e){}};
  dur.onchange=()=>{try{S.dur=clamp(+dur.value||20,1,3600);if(typeof buildTL==="function")buildTL();if(typeof seek==="function")seek(Math.min(S.t,S.dur));if(typeof req==="function")req();sync()}catch(e){}};
  setInterval(sync,3000);
 }

 /* ---------- ٤) سحب ملفات من الجهاز على التطبيق كله ---------- */
 function dropAnywhere(){
  const hasFiles=e=>{const dt=e.dataTransfer;if(!dt)return false;try{return [...(dt.types||[])].indexOf("Files")>=0}catch(_){return false}};
  addEventListener("dragover",e=>{if(hasFiles(e)){e.preventDefault();try{e.dataTransfer.dropEffect="copy"}catch(_){}}},true);
  addEventListener("drop",e=>{
   if(!hasFiles(e))return;
   if(e.target.closest&&e.target.closest("#lanes"))return;   // التايم لاين بيعالج اللي عليه بنفسه
   e.preventDefault();e.stopPropagation();
   /* الاستيراد نفسه في app.js (dropToTimeline) — هنا بنمنع المتصفح بس من فتح الملف،
      عشان الملف مايتضافش مرتين في المكتبة */
   e.dataTransfer&&(e.dataTransfer.dropEffect="copy");
  },true);
 }

 /* ---------- ٥) ألواح الموبايل: المكتبة والانسبكتور ---------- */
 function mobilePanels(){
  const top=$("#top");if(!top)return;
  const st=document.createElement("style");
  st.textContent="@media (max-width:820px){"+
   "#lib.mob{position:fixed!important;inset:44px auto 0 0!important;width:min(78vw,300px)!important;z-index:40!important;transform:translateX(-105%);transition:transform .18s ease;background:var(--p1,#17181b)!important;border-inline-end:1px solid var(--ac,#6c8cff)!important}"+
   "#lib.mob.open{transform:none!important;box-shadow:14px 0 40px #000b!important}"+
   "#insp.mob{position:fixed!important;inset:44px 0 0 auto!important;width:min(82vw,320px)!important;max-height:none!important;transform:translateX(105%);transition:transform .18s ease;z-index:40!important}"+
   "#insp.mob.open{transform:none!important}"+
   "#top{overflow-x:auto!important;overflow-y:hidden!important;scrollbar-width:none;gap:4px!important}"+"#tlbar{flex-wrap:nowrap!important;overflow-x:auto!important;overflow-y:hidden!important}"+
   "#top::-webkit-scrollbar{display:none}"+
   "#mobLib,#mobInsp{display:inline-flex!important;flex:0 0 auto!important;white-space:nowrap!important;position:sticky!important;left:0!important;z-index:6!important;align-items:center!important;justify-content:center!important;height:26px!important;padding:0 10px!important;border-radius:7px!important;background:var(--ac,#6c8cff)!important;color:#12121a!important;font-weight:800!important;font-size:12px!important}"+
   "}";
  document.head.appendChild(st);
  const mk=(id,txt,fn)=>{const b=document.createElement("button");b.id=id;b.textContent=txt;b.style.cssText="display:none;height:26px;padding:0 8px;font-size:12px;border-radius:6px";b.onclick=fn;const top2=document.querySelector("#top");if(top2)top2.insertBefore(b,top2.firstChild);else document.body.appendChild(b);return b};
  const lib=$("#lib"),insp=$("#insp");
  if(lib)lib.classList.add("mob");
  if(insp)insp.classList.add("mob");
  mk("mobLib","المكتبة",()=>{if(!lib)return;const on=lib.classList.toggle("open");if(on&&insp)insp.classList.remove("open")});
  mk("mobInsp","خصائص",()=>{if(!insp)return;const on=insp.classList.toggle("open");if(on&&lib)lib.classList.remove("open")});
 }


 /* ---------- ٦) ترتيب الأعمدة: المكتبة على الشمال، المعاينة في النص، الانسبكتور على اليمين ----------
    الصفحة RTL فعمود ١ بيطلع على اليمين؛ بنخلي الشبكة LTR ونرجّع RTL للمحتوى جواها. */
 function columns(){
  const app=$("#app");if(!app||$("#uicols"))return;
  const st=document.createElement("style");st.id="uicols";
  st.textContent="#app{direction:ltr!important;grid-template-columns:210px minmax(0,1fr) 250px!important}"+
   "#app>*{direction:rtl}"+
   "#lib{width:auto!important;min-width:0!important}"+
   "@media (max-width:820px){#app{grid-template-columns:minmax(0,1fr)!important;grid-template-rows:42px 28px 33vh minmax(0,1fr)!important;grid-template-areas:\x22top\x22 \x22tabs\x22 \x22prev\x22 \x22main\x22!important}}";
  document.head.appendChild(st);
 }


 /* ---------- ٧) لوحة مكتبة الوسائط الثابتة على الشمال ---------- */
 /* اتشالت: تاب الميديا في المكتبة بقى هو المكتبة نفسها (mediaView في app.js).
   اللوح ده كان بيحط هيدر «مكتبة الوسائط» وزراير +ملفات/+فولدر وتلميح تاني فوق
   نفس الحاجة اللي في الشبكة، والاتنين كانوا في نفس خلية #lib فبيغطوا بعض.
   بنمسح أي نسخة قديمة لو موجودة، ومفيش إنشاء. */
 function mediaLib(){
  const old=document.getElementById("medialib");if(old)old.remove();
  return;
  /* eslint-disable no-unreachable */
  const lib=$("#lib");if(!lib||$("#medialib"))return;
  const box=document.createElement("div");box.id="medialib";
  box.innerHTML='<div class="ml-hd"><b>مكتبة الوسائط</b><i id="mlN">0</i></div>'+
   '<div class="ml-btns"><button id="mlFile">+ ملفات</button><button id="mlDir">+ فولدر</button></div>'+
   '<div class="ml-grid" id="mlGrid"></div>'+
   '<div class="ml-tip">اسحب أي عنصر على التايم لاين، أو دوس مرتين لإضافته</div>';
  lib.insertBefore(box,lib.firstChild);
  const st=document.createElement("style");
  st.textContent="#medialib{display:flex;flex-direction:column;min-height:104px;max-height:44%;border-bottom:1px solid var(--ln,#2a2b30);padding:4px 5px 2px}"+
   "#medialib .ml-hd{display:flex;justify-content:space-between;align-items:center;font-size:11px;color:var(--mu,#8b8f98);padding:0 2px 3px}"+
   "#medialib .ml-hd b{color:var(--tx,#e8eaee);font-size:11.5px}"+
   "#medialib .ml-btns{display:flex;gap:4px;margin-bottom:4px}"+
   "#medialib .ml-btns button{flex:1;height:24px;font-size:11px;border-radius:6px}"+
   "#medialib .ml-grid{display:grid;grid-template-columns:repeat(2,1fr);gap:4px;overflow:auto;min-height:0;align-content:start}"+
   "#medialib .ml-it{display:flex;flex-direction:column;gap:2px;padding:3px;border:1px solid var(--ln,#2a2b30);border-radius:7px;background:#101216;cursor:grab;overflow:hidden}"+
   "#medialib .ml-it:hover{border-color:var(--ac,#6c8cff)}"+
   "#medialib .ml-it canvas,#medialib .ml-ph{width:100%;aspect-ratio:1;border-radius:5px;background:#1b1e24;object-fit:cover}"+
   "#medialib .ml-ph{display:flex;align-items:center;justify-content:center;font-size:18px;color:#8b8f98}"+
   "#medialib .ml-it span{font-size:9.5px;line-height:1.15;color:#c9ced8;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}"+
   "#medialib .ml-tip{font-size:9px;color:#6f747d;padding:2px 2px 0}"+
   "@media (max-width:820px){#medialib{min-height:112px;max-height:38%}#medialib .ml-grid{grid-template-columns:repeat(3,1fr)}}";
  document.head.appendChild(st);
  $("#mlFile").onclick=()=>{const f=$("#file");if(f)f.click()};
  $("#mlDir").onclick=()=>{const d=$("#dir");if(d)d.click()};
  let sig="";
  const io=("IntersectionObserver" in window)?new IntersectionObserver(es=>{es.forEach(en=>{if(!en.isIntersecting)return;const el=en.target;io.unobserve(el);
    const mm=((window.__S||window.S)&&(window.__S||window.S).media)||[];const it=mm[+el.dataset.i];
    if(!it){el.textContent="";return}
    if(!(it.th&&it.th.tagName==="CANVAS")){el.textContent=it.kind==="audio"?"\u266a":"\u25b6";return}
    const c=document.createElement("canvas");c.width=c.height=96;const g2=c.getContext("2d");
    try{g2.drawImage(it.th,0,0,96,96)}catch(e){g2.fillStyle="#1b1e24";g2.fillRect(0,0,96,96)}
    if(el.parentNode)el.parentNode.replaceChild(c,el);})},{root:null,rootMargin:"140px",threshold:0}):null;
  const paint=()=>{
   const media=((window.__S||window.S)&&(window.__S||window.S).media)||[];
   const ns=media.map(m=>m.name).join("|");
   $("#mlN").textContent=String(media.length);
   if(ns===sig)return;sig=ns;
   const g=$("#mlGrid");g.innerHTML="";
   media.forEach((m,i)=>{
    const d=document.createElement("div");d.className="ml-it";d.draggable=true;d.title=m.name;
    d.ondragstart=e=>{try{e.dataTransfer.setData("text/plain",String(i));e.dataTransfer.effectAllowed="copy"}catch(_){}};
    d.ondblclick=()=>{try{useMedia(m)}catch(e){}};
    d.onclick=()=>{try{binPreview(m)}catch(e){}};
    let el;
    if(m.th&&m.th.tagName==="CANVAS"){const c=document.createElement("canvas");c.width=c.height=96;const g2=c.getContext("2d");
     try{g2.drawImage(m.th,0,0,96,96)}catch(e){g2.fillStyle="#1b1e24";g2.fillRect(0,0,96,96)}el=c}
    else{el=document.createElement("div");el.className="ml-ph";el.textContent=m.kind==="audio"?"♪":"▶"}
    d.appendChild(el);const sp=document.createElement("span");sp.textContent=m.name;d.appendChild(sp);
    g.appendChild(d);
    if(io)io.observe(el);
   });
   if(!media.length){const e=document.createElement("div");e.style.cssText="grid-column:1/-1;font-size:10.5px;line-height:1.6;color:#6f747d;padding:10px 4px";e.textContent="لسه فاضية — استورد صور أو صوت أو فيديو.";g.appendChild(e)}
  };
  paint();
  /* العدّاد لازم يتحدث أول ما حد يستورد ملف، مش بس لما اللوحة تفتح وتقفل */
  try{window.MLPAINT=paint}catch(e){}
  const kick=()=>setTimeout(paint,350);
  document.addEventListener("change",e=>{const t=e.target;if(t&&(t.id==="file"||t.id==="dir"))kick()},true);
  ["drop","dragover"].forEach(ev=>document.addEventListener(ev,()=>kick(),true));
  const l2=$("#lib");if(l2)new MutationObserver(()=>{if(l2.classList.contains("open"))paint()}).observe(l2,{attributes:true,attributeFilter:["class"]});
 }

 /* ---------- ٨) رؤوس التراكات على الشمال زي Resolve ---------- */
 function trackLeft(){
  const w=$("#tlwrap");if(!w||$("#uicolfix"))return;
  const st=document.createElement("style");st.id="uicolfix";
  st.textContent="#tlwrap{direction:ltr!important}#tlwrap>*{direction:rtl}#names{border-inline-end:1px solid var(--ln,#2a2b30)!important;border-inline-start:0!important}";
  document.head.appendChild(st);
 }


 /* ---------- ٩) شريط علوي مخصص للموبايل: زرار قائمة + قائمة منسدلة ---------- */
 function mobileTop(){
  if(!isPhone())return;
  if($("#mobbar")){fillMenu();return;}
  const st=document.createElement("style");
  st.textContent="#mobbar{position:fixed;top:0;left:0;right:0;height:42px;z-index:90;display:flex;align-items:center;gap:6px;padding:0 6px;background:#101114;border-bottom:1px solid #2a2d34}"+
   "#mobbar button{height:28px;min-width:28px;padding:0 9px;font-size:13px;display:inline-flex;align-items:center;justify-content:center;background:#1d1f24;color:#e8eaf0;border:1px solid #34383f;border-radius:8px}"+
   "#mobbar #mobMenuBtn{font-size:16px;width:32px}"+
   "#mobbar .mbsp{flex:1}"+
   "#mobMenu{position:fixed;top:44px;left:6px;right:6px;z-index:89;display:none;flex-direction:column;gap:5px;padding:8px;background:#17181b;border:1px solid #6c8cff;border-radius:10px;max-height:68vh;overflow:auto;box-shadow:0 14px 40px #000c}"+
   "#mobMenu.open{display:flex}#mobMenu>*{width:100%!important;min-width:0!important;justify-content:flex-start!important;text-align:right}"+
   "body.mobtop #top{display:none!important}body.mobtop #app{padding-top:42px!important}"+
   "#mobveil{position:fixed;inset:0;background:#000a;z-index:38;display:none}#mobveil.on{display:block}"+
   "@media (max-width:820px){"+
   "#lib{overflow-y:auto!important;-webkit-overflow-scrolling:touch;overscroll-behavior:contain;width:min(85vw,320px)!important}"+
   "#lib #tabs .tgrp{min-height:38px!important;padding:5px 6px!important;font-size:12px!important}"+
   "#lib #tabs .tgb{gap:3px!important;padding:2px 0 4px!important}#lib #tabs .tgb button{min-height:38px!important;font-size:12px!important}"+
   "body.mobtop #grid{position:fixed!important;left:0!important;right:auto!important;top:44px!important;bottom:0!important;width:min(85vw,320px)!important;max-height:none!important;border-radius:0 12px 12px 0!important;z-index:46!important;padding:8px!important;overflow-y:auto!important;-webkit-overflow-scrolling:touch;overscroll-behavior:contain}"+
   "body.mobtop.gp #tabs{display:none!important}"+
   "#grid .mobback{grid-column:1/-1;position:sticky;top:0;height:36px;border-radius:9px;background:#24262c;color:#e8eaf0;border:1px solid #3a3e46;font-size:13px;font-weight:800;z-index:3}";
  document.head.appendChild(st);
  document.body.classList.add("mobtop");
  const bar=document.createElement("div");bar.id="mobbar";
  const mb=document.createElement("button");mb.id="mobMenuBtn";mb.textContent="\u2630";mb.title="كل الأدوات";
  const lb=document.createElement("button");lb.textContent="\u0627\u0644\u0645\u0643\u062a\u0628\u0629";
  lb.onclick=()=>{const l=$("#lib"),n=$("#insp");if(!l)return;const on=l.classList.toggle("open");if(on&&n)n.classList.remove("open");if(on){try{if(window.gPanel&&document.body.classList.contains("gp"))gPanel(false)}catch(_){}}};
  const ib=document.createElement("button");ib.textContent="\u062e\u0635\u0627\u0626\u0635";
  ib.onclick=()=>{const n=$("#insp"),l=$("#lib");if(!n)return;const on=n.classList.toggle("open");if(on&&l)l.classList.remove("open")};
  const sp=document.createElement("span");sp.className="mbsp";
  const pn=document.createElement("span");pn.id="mobProj";pn.style.cssText="font-size:11px;opacity:.75;padding:0 4px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;max-width:34vw";
  bar.append(mb,lb,ib,sp,pn);document.body.appendChild(bar);
  const menu=document.createElement("div");menu.id="mobMenu";document.body.appendChild(menu);
  mb.onclick=e=>{e.stopPropagation();menu.classList.toggle("open")};
  [["#lib","المكتبة"],["#insp","خصائص"]].forEach(([sel])=>{const el=$(sel);if(!el||el.querySelector(".mobclose"))return;
   const c=document.createElement("button");c.className="mobclose";c.textContent="\u00d7";c.title="\u0642\u0641\u0644";
   c.style.cssText="position:absolute;top:2px;left:4px;z-index:9;width:22px;height:22px;line-height:18px;text-align:center;border-radius:6px;background:#24262c;color:#e8eaf0;border:1px solid #3a3e46;font-size:15px";
   c.onclick=e=>{e.stopPropagation();el.classList.remove("open")};
   el.style.position="fixed";el.insertBefore(c,el.firstChild)});
  const veil=document.createElement("div");veil.id="mobveil";document.body.appendChild(veil);
  const closeAll=()=>{["#lib","#insp"].forEach(q=>{const el=$(q);if(el)el.classList.remove("open")});veil.classList.remove("on")};
  veil.onclick=closeAll;
  const syncVeil=()=>{const o=($("#lib")&&$("#lib").classList.contains("open"))||($("#insp")&&$("#insp").classList.contains("open"));veil.classList.toggle("on",!!o)};
  [["#lib",-1],["#insp",1]].forEach(([sel,dir])=>{const el=$(sel);if(!el)return;
   new MutationObserver(syncVeil).observe(el,{attributes:true,attributeFilter:["class"]});
   if(el.dataset.sw)return;el.dataset.sw="1";let x0=0,y0=0;
   el.addEventListener("touchstart",e=>{const t=e.touches[0];x0=t.clientX;y0=t.clientY},{passive:true});
   el.addEventListener("touchend",e=>{const t=e.changedTouches[0];if(!t)return;const dx=t.clientX-x0,dy=t.clientY-y0;
    if(Math.abs(dx)>55&&Math.abs(dx)>Math.abs(dy)*1.4&&dx*dir>0)closeAll()},{passive:true})});
  const gb=$("#grid");
  const backBtn=()=>{if(!gb||gb.querySelector(".mobback"))return;const bb=document.createElement("button");bb.className="mobback";bb.textContent="\u2039 \u0627\u0644\u0623\u0642\u0633\u0627\u0645";
   bb.onclick=e=>{e.stopPropagation();const on=document.querySelector("#tabs button[data-t].on");if(on)on.click();else try{if(window.gPanel)gPanel(false)}catch(_){}};
   gb.insertBefore(bb,gb.firstChild)};
  backBtn();
  if(gb)new MutationObserver(()=>backBtn()).observe(gb,{childList:true});
  document.addEventListener("click",e=>{if(!menu.contains(e.target)&&e.target!==mb)menu.classList.remove("open")});
  fillMenu();
  function fillMenu(){
   const top=$("#top");if(!top)return;
   const keep=new Set(["mobLib","mobInsp","mobMenuBtn","projbar"]);
   [...top.children].forEach(el=>{if(keep.has(el.id))return;
    if(el.tagName==="BUTTON"||el.tagName==="SELECT"||el.tagName==="INPUT"||el.classList.contains("tbgrp"))menu.appendChild(el)});
   const n=top.querySelector("input,select");const p=$("#mobProj");
   if(p&&n&&n.value)p.textContent=n.value;
  }
 }
 function floatFix(){
  const b=$("#bNew3D");if(!b||b.dataset.fx)return;b.dataset.fx="1";
  const off=()=>{try{return localStorage.getItem("goby_bNew3D_off")==="1"}catch(e){return false}};
  const apply=()=>{b.style.display=off()?"none":"";const rb=$("#bNew3DOn");if(rb)rb.style.display=off()?"":"none"};
  const cs=getComputedStyle(b);if(cs.position==="static")b.style.position="relative";
  const x=document.createElement("span");x.textContent="\u00d7";x.title="\u0642\u0641\u0644 \u0627\u0644\u0632\u0631\u0627\u0631";
  x.style.cssText="position:absolute;top:-7px;left:-7px;width:17px;height:17px;line-height:15px;text-align:center;border-radius:50%;background:#2a2d34;color:#e8eaf0;border:1px solid #4a4f58;font-size:12px;z-index:6;cursor:pointer";
  x.onclick=e=>{e.stopPropagation();e.preventDefault();try{localStorage.setItem("goby_bNew3D_off","1")}catch(_){}apply()};
  b.appendChild(x);
  const pb=$("#projbar");
  if(pb&&!$("#bNew3DOn")){const rb=document.createElement("button");rb.id="bNew3DOn";rb.textContent="\u0645\u0634\u0631\u0648\u0639 3D";rb.title="\u0625\u0638\u0647\u0627\u0631 \u0632\u0631\u0627\u0631 \u0645\u0634\u0631\u0648\u0639 3D \u0645\u0646 \u062c\u062f\u064a\u062f";
   rb.style.cssText="height:24px;font-size:11px;padding:0 8px;border-radius:7px;display:none";
   rb.onclick=()=>{try{localStorage.removeItem("goby_bNew3D_off")}catch(_){}apply()};
   pb.appendChild(rb)}
  apply();
 }

 /* ---------- ١٠) خفّة: عُقد أقل + جودة معاينة على الموبايل ---------- */
 function slimNames(){
  document.querySelectorAll("#names .lrow").forEach(r=>{
   r.querySelectorAll("button").forEach(b=>{
    const sv=b.querySelector("svg");if(!sv)return;
    const t=((b.title||"")+" "+(b.getAttribute("aria-label")||"")).trim();
    let g="\u2022";
    if(/قفل|lock/i.test(t))g="\u{1F512}";else if(/كتم|mute/i.test(t))g="M";else if(/solo|عزل|منفرد/i.test(t))g="S";
    else if(/عين|عرض|إخفاء|اخفاء|hide|eye/i.test(t))g="\u25C9";else if(/لون|color/i.test(t))g="\u25CF";
    sv.remove();if(!b.textContent.trim())b.textContent=g;b.classList.add("txtic");
    b.style.fontSize="11px";b.style.lineHeight="1";
   });
   r.querySelectorAll("svg").forEach(sv=>{const p2=sv.parentNode;sv.remove();
    if(p2&&p2.classList&&p2.classList.contains("lmore")&&!p2.textContent.trim()){p2.textContent="\u22ef";p2.style.fontSize="13px"}});
  });
 }
 function slim(){
  if(!isPhone())return;
  try{slimNames()}catch(e){}
  ["buildTL","buildTabs","buildGrid","insp"].forEach(fn=>{
   if(typeof window[fn]!=="function"||window[fn].__slim)return;
   const o=window[fn];const w2=function(){const r=o.apply(this,arguments);try{slimNames()}catch(e){}return r};w2.__slim=1;window[fn]=w2;
  });
  const g=$("#grid");
  if(g&&typeof buildGrid==="function"&&!g.dataset.lz){
   g.dataset.lz="1";g.innerHTML="";
   new MutationObserver(()=>{if(!document.body.classList.contains("gp"))return;
    if(g.dataset.lz==="1"){g.dataset.lz="0";try{buildGrid()}catch(e){}}}).observe(document.body,{attributes:true,attributeFilter:["class"]});
  }
 }
 function pq(){
  if(!isPhone())return;
  const menu=$("#mobMenu");if(!menu)return;
  const has=$("#pqSel");
  if(has){const v=has.value||"0.35";try{if(window.pqSet)pqSet(+v,true)}catch(e){}return}
  const box=document.createElement("div");box.id="pqBox";box.style.cssText="display:flex;gap:6px;align-items:center;padding:2px 4px";
  const lab=document.createElement("span");lab.textContent="\u062c\u0648\u062f\u0629 \u0627\u0644\u0645\u0639\u0627\u064a\u0646\u0629";lab.style.cssText="font-size:11px;opacity:.8;white-space:nowrap";
  const sel=document.createElement("select");sel.id="pqSel";sel.style.cssText="flex:1;height:28px;font-size:12px;border-radius:8px";
  [["0.35","\u0645\u0646\u062e\u0641\u0636\u0629"],["0.5","\u0645\u062a\u0648\u0633\u0637\u0629"],["0.75","\u0639\u0627\u0644\u064a\u0629"]].forEach(([v,t])=>{const o=document.createElement("option");o.value=v;o.textContent=t;sel.appendChild(o)});
  let cur="0.35";try{cur=localStorage.getItem("goby_pq")||"0.35"}catch(e){}
  sel.value=cur;
  const apply=v=>{try{if(window.pqSet)return pqSet(+v,true)}catch(e){}try{localStorage.setItem("goby_pq",v)}catch(e){}try{S.q=+v;sizeCanvas();try{_rSig="";}catch(_){}req()}catch(e){}};
  sel.onchange=()=>apply(sel.value);
  box.append(lab,sel);menu.appendChild(box);
  apply(cur);
 }

 function boot(){
  try{splitter()}catch(e){}
  try{zoomTL()}catch(e){}
  try{projectBar()}catch(e){}
  try{dropAnywhere()}catch(e){}
  try{mobilePanels()}catch(e){}
  try{columns()}catch(e){}
  try{mediaLib()}catch(e){}
  try{trackLeft()}catch(e){}
  try{mobileTop()}catch(e){}
  try{floatFix()}catch(e){}
  try{slim()}catch(e){}
  try{pq()}catch(e){}
  [1200,2600,4000,6000].forEach(ms=>setTimeout(()=>{try{pq()}catch(e){}},ms));
 }
 if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",boot);else boot();
 setTimeout(boot,1200);
})();

/* mobile: keep the timeline toolbar and the transport row on one scrollable line,
   so the preview keeps a real height instead of collapsing to a sliver */
(function(){
  function apply(){
    var m=(window.innerWidth||0)<=820;
    ["tlbar","ctl"].forEach(function(id){
      var e=document.getElementById(id); if(!e)return;
      if(m){e.style.flexWrap="nowrap";e.style.overflowX="auto";e.style.overflowY="hidden";}
      else{e.style.flexWrap="";e.style.overflowX="";e.style.overflowY="";}
    });
    var st=document.getElementById("stage"); if(st) st.style.minHeight=m?"0":"";
  }
  apply();
  window.addEventListener("resize",apply);
  [300,1200,2600,4000,6000].forEach(function(ms){setTimeout(apply,ms);});
})();
