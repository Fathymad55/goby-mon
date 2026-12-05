/* Goby mon — أداة الكروت: لوح معلّق وسهم ليبل.
   المحرك في cards.js + physx.js. هنا الواجهة بس: نفس دالة الرسم في المعاينة والتصدير. */
(function(){
 if(window.STC&&STC.get&&STC.get("card"))return;
 const esc=s=>String(s==null?"":s).replace(/[&<>"]/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]));
 const ASPECTS=[["16:9","عريض 16:9"],["9:16","طولي 9:16"],["1:1","مربع 1:1"]];
 const HANGS=[["chain","جنزير"],["chain2","جنزيرين"],["string","خيط"],["clip","مشبك"],["tape","لزق"],["nail","مسمار"]];
 const ALIGNS=[["top","فوق"],["center","نص"],["bottom","تحت"]];

 function imgByName(nm){
  try{const m=(S.media||[]).find(x=>x.kind==="image"&&x.name===nm);return m&&m.el||null}catch(e){return null}
 }
 function clipFromParams(p,t){
  const im=imgByName(p.img);
  const card={title:p.title||"",sub:p.sub||"",cap:p.cap||"",align:p.align||"top",
   lay:p.lay||"auto",scale:Math.max(.3,Math.min(1.6,+p.scale||1)),split:+p.split||.62,scrim:+p.scrim||.46,
   hang:p.hang||"chain",len:+p.len||.42,angle0:+p.angle0||0,damp:+p.damp||.11,
   idle:p.lock?0:(+p.idle||0),lock:p.lock?1:0,shadow:p.shadow?1:0,
   panel:p.panel||"#f4f1ea",ink:p.ink||"#151515"};
  return {start:0,dur:+p.dur||6,el:im,card:card,p:{x:.5,posx:+p.posx||.5,posy:+p.posy||.5}};
 }

 const TOOL={
  id:"card",name:"كارت",cat:"كروت",icon:"▣",
  desc:"لوح معلّق أو سهم ليبل: صورة أو نص عربي، وحركة فيزيائية محسوبة بالوقت.",
  help:"الكارت بيترسم بنفس الكود في المعاينة والتصدير. الصورة بتتقصّ من غير تشويه، والنص العربي بيتصغّر ويلفّ لوحده جوه مساحته. الحركة كلها من الوقت مباشرة، فالتصدير بيطلع نفس الفريم اللي شفته.",
  defaults(){return {tpl:"board",aspect:"16:9",title:"",sub:"",cap:"",align:"top",lay:"auto",scale:1,split:.62,scrim:.46,
   hang:"chain",len:.42,angle0:24,damp:.11,idle:.35,lock:0,shadow:1,
   img:"",posx:.5,posy:.5,panel:"#f4f1ea",ink:"#151515",dur:6}},
  size(p){
   const a=(p&&p.aspect)||"16:9";
   if(a==="9:16")return {w:720,h:1280};
   if(a==="1:1")return {w:900,h:900};
   return {w:1280,h:720};
  },
  render(cv,p,t,o){
   const g=cv.getContext("2d");
   g.setTransform(1,0,0,1,0,0);g.clearRect(0,0,cv.width,cv.height);
   const w=cv.width,h=cv.height;
   if(!window.CARDS)return;
   const c=clipFromParams(p,t);
   c.dur=(o&&o.dur)||p.dur||6;
   try{CARDS.draw(g,c,Math.max(0,t||0),w,h,w*.5,h*.5)}catch(e){try{console.error("card render",e)}catch(_){}}
  },
  ui(host,ctx){
   const p=ctx.get();
   const imgs=(()=>{try{return (S.media||[]).filter(m=>m.kind==="image")}catch(e){return []}})();
   host.innerHTML=`
    <label class="ds-lab">الشكل</label>
    <div class="ds-seg" id="cdAsp">${ASPECTS.map(([v,l])=>`<button type="button" data-v="${v}" class="${(p.aspect||"16:9")===v?"on":""}">${l}</button>`).join("")}</div>
    <label class="ds-lab" style="margin-top:8px">نوع الكارت</label>
    <div class="ds-seg" id="cdTpl">
     <button type="button" data-v="board" class="${(p.tpl||"board")==="board"?"on":""}">لوح معلّق</button>
     <button type="button" data-v="arrow" class="${p.tpl==="arrow"?"on":""}">سهم ليبل</button>
    </div>
    <label class="ds-lab" style="margin-top:8px">الصورة</label>
    <div class="ds-row" style="gap:6px;align-items:center">
     <select class="ds-in" id="cdImg" style="flex:1;min-width:0">
      <option value="">بدون صورة (خانة فاضية)</option>
      ${imgs.map(m=>`<option value="${esc(m.name)}" ${p.img===m.name?"selected":""}>${esc(m.name)}</option>`).join("")}
     </select>
     <button class="ds-btn" id="cdUp" style="flex:none">ارفع صورة</button>
    </div>
    <input type="file" id="cdFile" accept="image/*" style="display:none">
    <label class="ds-lab" style="margin-top:8px">النص</label>
    <input class="ds-in" id="cdT" placeholder="العنوان" value="${esc(p.title)}">
    <input class="ds-in" id="cdS" placeholder="سطر تحت" value="${esc(p.sub)}" style="margin-top:6px">
    <input class="ds-in" id="cdC" placeholder="كابشن تحت الكارت" value="${esc(p.cap)}" style="margin-top:6px">
    <label class="ds-lab" style="margin-top:8px">محاذاة النص جوه اللوح</label>
    <div class="ds-seg" id="cdAl">${ALIGNS.map(([v,l])=>`<button type="button" data-v="${v}" class="${(p.align||"top")===v?"on":""}">${l}</button>`).join("")}</div>
    <label class="ds-lab" style="margin-top:8px">شكل الكارت (صورة + نص)</label>
    <div class="ds-seg" id="cdLay">
     <button type="button" data-v="auto" class="${(p.lay||"auto")==="auto"?"on":""}">تلقائي</button>
     <button type="button" data-v="over" class="${p.lay==="over"?"on":""}">عنوان فوق الصورة</button>
     <button type="button" data-v="under" class="${p.lay==="under"?"on":""}">صورة فوق وعنوان تحتها</button>
    </div>
    <div class="ds-row" style="gap:6px;align-items:center;margin-top:6px">
     <label class="ds-lab" style="margin:0;flex:1">حجم الكارت في الكادر<input class="ds-in" type="number" min="0.3" max="1.6" step="0.05" id="cdScale" value="${(+p.scale||1).toFixed(2)}"></label>
     <label class="ds-lab" style="margin:0;flex:1">نسبة الصورة<input class="ds-in" type="number" min="0.42" max="0.78" step="0.02" id="cdSplit" value="${(+p.split||.62).toFixed(2)}"></label>
    </div>
    <label class="ds-lab" style="margin-top:8px">الحركة</label>
    <div class="ds-row" style="gap:6px;align-items:center">
     <select class="ds-in" id="cdHang" style="flex:1;min-width:0">${HANGS.map(([v,l])=>`<option value="${v}" ${(p.hang||"chain")===v?"selected":""}>${l}</option>`).join("")}</select>
     <label class="ds-chk" style="margin:0;flex:none"><input type="checkbox" id="cdLock" ${p.lock?"checked":""}><span>ثابت</span></label>
    </div>
    <div class="ds-row" style="gap:6px;align-items:center;margin-top:6px">
     <label class="ds-lab" style="margin:0;flex:1">طول التعليق<input class="ds-in" type="number" min="0.05" max="0.9" step="0.02" id="cdLen" value="${(+p.len||.42).toFixed(2)}"></label>
     <label class="ds-lab" style="margin:0;flex:1">زاوية البداية<input class="ds-in" type="number" min="-80" max="80" step="1" id="cdAng" value="${+p.angle0||0}"></label>
    </div>
    <div class="ds-row" style="gap:6px;align-items:center;margin-top:6px">
     <label class="ds-lab" style="margin:0;flex:1">التخميد<input class="ds-in" type="number" min="0.02" max="1" step="0.01" id="cdDamp" value="${(+p.damp||.11).toFixed(2)}"></label>
     <label class="ds-lab" style="margin:0;flex:1">تمايل هادي<input class="ds-in" type="number" min="0" max="1" step="0.05" id="cdIdle" value="${(+p.idle||0).toFixed(2)}"></label>
    </div>
    <label class="ds-chk" style="margin-top:6px"><input type="checkbox" id="cdSh" ${p.shadow?"checked":""}><span>ظل تحت الكارت</span></label>
    <label class="ds-lab" style="margin-top:8px">ألوان</label>
    <div class="ds-row" style="gap:6px;align-items:center">
     <label class="ds-lab" style="margin:0;flex:1">ورق الكارت<input class="ds-in" type="color" id="cdPan" value="${p.panel||"#f4f1ea"}"></label>
     <label class="ds-lab" style="margin:0;flex:1">لون النص<input class="ds-in" type="color" id="cdInk" value="${p.ink||"#151515"}"></label>
    </div>
    <p class="ds-note">الصورة بتتقصّ cover من غير تشويه. النص العربي بيتصغّر ويلفّ جوه مساحته لوحده. الحركة من الوقت مباشرة، فالمعاينة والتصدير نفس الحاجة.</p>`;

   const seg=(id,k)=>{const el=host.querySelector(id);if(!el)return;
    el.onclick=e=>{const b=e.target.closest("button");if(!b)return;
     el.querySelectorAll("button").forEach(x=>x.classList.toggle("on",x===b));
     ctx.set({[k]:b.dataset.v},true)}};
   seg("#cdAsp","aspect");seg("#cdTpl","tpl");seg("#cdAl","align");seg("#cdLay","lay");
   const sel=host.querySelector("#cdImg");if(sel)sel.onchange=()=>ctx.set({img:sel.value});
   const up=host.querySelector("#cdUp"),file=host.querySelector("#cdFile");
   if(up&&file){up.onclick=()=>file.click();
    file.onchange=async()=>{const f=file.files&&file.files[0];if(!f)return;
     try{const u=URL.createObjectURL(f);const im=new Image();im.src=u;await im.decode();
      S.media.push({name:f.name,kind:"image",el:im});ctx.set({img:f.name},true);
      try{toast("اتضافت الصورة: "+f.name)}catch(e){}}catch(e){try{toast("مش قادر أقرا الصورة")}catch(_){}}}};
   const bind=(id,k,num)=>{const el=host.querySelector(id);if(!el)return;
    el.oninput=el.onchange=()=>{const v=el.type==="checkbox"?(el.checked?1:0):(num?(+el.value||0):el.value);ctx.set({[k]:v})}};
   bind("#cdT","title");bind("#cdS","sub");bind("#cdC","cap");
   bind("#cdHang","hang");bind("#cdLock","lock");bind("#cdLen","len",1);bind("#cdAng","angle0",1);
   bind("#cdScale","scale",1);bind("#cdSplit","split",1);bind("#cdDamp","damp",1);bind("#cdIdle","idle",1);bind("#cdSh","shadow");bind("#cdPan","panel");bind("#cdInk","ink");
  }
 };
 try{STC.reg(TOOL)}catch(e){}
 window.CARDTOOL=TOOL;
})();
