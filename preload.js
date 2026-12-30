const {contextBridge,ipcRenderer}=require("electron");
contextBridge.exposeInMainWorld("montageNative",{
  platform:process.platform,
  versions:{electron:process.versions.electron,chrome:process.versions.chrome},
  saveBlob:(name,buf)=>ipcRenderer.invoke("save-file",{name,data:Buffer.from(buf)}),
  pickFiles:()=>ipcRenderer.invoke("pick-files"),
  readFile:(p)=>ipcRenderer.invoke("read-file",p),
  pickFontFolder:()=>ipcRenderer.invoke("pick-font-folder"),
  /* تحويل ملف مش بيتفك في المتصفح (mov/mkv/avi) بـffmpeg اللي بيتشحن.
     بيرجّع file:// URL أو null لو ffmpeg مش موجود/فشل — والصفحة بترجع للـwasm. */
  transcode:async(file)=>{
    try{
      const info=await ipcRenderer.invoke("tc-info");
      if(!info||!info.has)return null;
      const name=String((file&&file.name)||"clip.mp4");
      const ext=(name.split(".").pop()||"mp4").toLowerCase();
      const data=new Uint8Array(await file.arrayBuffer());
      const url=p=>"file:///"+encodeURI(String(p).replace(/\\/g,"/"));
      /* الأول: نسخ الفيديو زي ما هو (سريع، وبيحافظ على الجودة) */
      let r=await ipcRenderer.invoke("tc-run",{data,ext,outExt:"mp4",keep:true,
        args:["-y","-i","{in}","-c:v","copy","-c:a","aac","-b:a","192k","-movflags","+faststart","{out}"]});
      if(r&&r.ok&&r.path)return url(r.path);
      /* لو النسخ فشل (ProRes مثلاً): ترميز VP8/Opus في WebM — كله متاح في بناء LGPL */
      r=await ipcRenderer.invoke("tc-run",{data,ext,outExt:"webm",keep:true,
        args:["-y","-i","{in}","-c:v","libvpx","-b:v","2M","-deadline","realtime","-c:a","libopus","{out}"]});
      if(r&&r.ok&&r.path)return url(r.path);
      return null;
    }catch(e){return null}
  },
  /* ترميز محلي بـ ffmpeg (الصفحة بتستخدمه لو موجود، وإلا مسار الصفحة) */
  tc:{info:()=>ipcRenderer.invoke("tc-info"),start:(o)=>ipcRenderer.invoke("tc-start",o),
      run:(o)=>ipcRenderer.invoke("tc-run",o),
      cancel:()=>ipcRenderer.invoke("tc-cancel"),
      onProgress:(cb)=>{try{ipcRenderer.on("tc-progress",(e,p)=>cb(p))}catch(e){}}},

  openExternal:(u)=>ipcRenderer.invoke("open-external",u),
  tts:{start:()=>ipcRenderer.invoke("tts-start"),status:()=>ipcRenderer.invoke("tts-status"),stop:()=>ipcRenderer.invoke("tts-stop")},
  /* التعليق الصوتي: توليد مجاني بدون مفتاح — الطلب بيخرج من الـmain (الخدمة مش بتبعت CORS) */
  narrSay:(o)=>ipcRenderer.invoke("narr-say",o),
  narrSot:(o)=>ipcRenderer.invoke("narr-sot",o),
  narrPing:()=>ipcRenderer.invoke("narr-ping"),
  voiceStudio:{
    status:()=>ipcRenderer.invoke("vs-status"),
    voices:()=>ipcRenderer.invoke("vs-voices"),
    speak:(o)=>ipcRenderer.invoke("vs-speak",o)
  },
  perf:{
    gpu:()=>ipcRenderer.invoke("perf-gpu"),
    mem:()=>ipcRenderer.invoke("perf-mem"),
    scratchPick:()=>ipcRenderer.invoke("scratch-pick"),
    scratchInfo:(dir)=>ipcRenderer.invoke("scratch-info",dir),
    scratchWrite:(o)=>ipcRenderer.invoke("scratch-write",o),
    scratchPurge:(dir)=>ipcRenderer.invoke("scratch-purge",dir)
  },
  winCtl:{
    min:()=>ipcRenderer.invoke("win-min"),
    max:()=>ipcRenderer.invoke("win-max"),
    close:()=>ipcRenderer.invoke("win-close")
  },
  update:{
    onState:(cb)=>{try{ipcRenderer.on("upd-state",(e,st)=>cb(st))}catch(e){}},
    check:()=>ipcRenderer.invoke("upd-check"),
    restart:()=>ipcRenderer.invoke("upd-restart")
  },
  /* المشروع كملف على القرص */
  proj:{
    saveAs:(o)=>ipcRenderer.invoke("proj-save-as",o),
    saveTo:(o)=>ipcRenderer.invoke("proj-save-to",o),
    open:()=>ipcRenderer.invoke("proj-open"),
    read:(o)=>ipcRenderer.invoke("proj-read",o),
    recent:()=>ipcRenderer.invoke("proj-recent"),
    reveal:(o)=>ipcRenderer.invoke("proj-reveal",o),
    exportDir:()=>ipcRenderer.invoke("proj-export-dir"),
    mediaDir:(o)=>ipcRenderer.invoke("proj-media-dir",o),
    mediaWrite:(o)=>ipcRenderer.invoke("proj-media-write",o),
    mediaRead:(o)=>ipcRenderer.invoke("proj-media-read",o),
    onRecent:(cb)=>{try{ipcRenderer.on("proj-recent",(e,list)=>cb(list))}catch(e){}}
  },
  /* التسجيل: قائمة الشاشات/النوافذ، اختيار المصدر، حفظ الملف على القرص */
  rec:{
    sources:(o)=>ipcRenderer.invoke("rec-sources",o||{}),
    pick:(id)=>ipcRenderer.invoke("rec-pick",id),
    picked:()=>ipcRenderer.invoke("rec-picked"),
    save:(o)=>ipcRenderer.invoke("rec-save",o),
    reveal:(p)=>ipcRenderer.invoke("rec-reveal",p),
    dir:()=>ipcRenderer.invoke("rec-dir"),
    fix:(p)=>ipcRenderer.invoke("rec-fix",p)
  },
  onMenu:(cb)=>{try{ipcRenderer.on("menu",(e,what)=>cb(what))}catch(e){}}
});

/* ===== شارة التحديث التلقائي =====
   main.js بيبعت "upd-state" من electron-updater، ومفيش واجهة في app/ بتقرا الحالة دي.
   الشارة بتتبني هنا في الـpreload (بتشوف نفس الـDOM) عشان ما نلمسش ملفات المحاور.
   الحالات: checking (مش بتظهر) · downloading (شريط تقدم) · ready (زرار إعادة تشغيل). */
(function(){
  try{
    var TXT={
      ar:{dl:"بينزّل تحديث",ready:"التحديث جاهز",hint:"هيتركّب لوحده لما تقفل البرنامج",go:"إعادة التشغيل الآن",later:"بعدين",failed:"التحديث فشل"},
      en:{dl:"Downloading update",ready:"Update ready",hint:"It installs automatically when you quit",go:"Restart now",later:"Later",failed:"Update failed"}
    };
    function lang(){
      try{var l=localStorage.getItem("goby.lang");if(l==="en"||l==="ar")return l}catch(e){}
      try{if((document.documentElement.lang||"").indexOf("en")===0)return "en"}catch(e){}
      return "ar";
    }
    var box=null,txtEl=null,barEl=null,goEl=null,laterEl=null;
    function build(){
      if(box||!document.body)return box;
      var L=TXT[lang()];
      box=document.createElement("div");box.id="gm-upd-badge";
      box.setAttribute("dir",lang()==="en"?"ltr":"rtl");
      box.style.cssText="position:fixed;left:50%;transform:translateX(-50%);bottom:22px;z-index:2147483000;"+
        "display:none;align-items:center;gap:10px;padding:9px 14px;border-radius:12px;"+
        "background:#11161f;border:1px solid #2b3646;box-shadow:0 8px 24px rgba(0,0,0,.45);"+
        "font:13px/1.5 system-ui,'Segoe UI',Tahoma,sans-serif;color:#e8eef7";
      var col=document.createElement("div");
      col.style.cssText="display:flex;flex-direction:column;gap:6px;min-width:200px";
      txtEl=document.createElement("div");txtEl.style.cssText="white-space:nowrap";
      barEl=document.createElement("div");
      barEl.style.cssText="height:3px;border-radius:2px;background:#22303f;overflow:hidden;display:none";
      var inner=document.createElement("div");
      inner.style.cssText="height:100%;width:0;background:#4c9ffe;transition:width .3s";
      barEl.appendChild(inner);barEl._inner=inner;
      col.appendChild(txtEl);col.appendChild(barEl);box.appendChild(col);
      goEl=document.createElement("button");goEl.textContent=L.go;
      goEl.style.cssText="display:none;padding:6px 10px;border-radius:8px;border:1px solid #3a6ea8;background:#1b2a3c;color:#e8eef7;font:inherit;cursor:pointer";
      goEl.onclick=function(){try{goEl.disabled=true;goEl.textContent="…";ipcRenderer.invoke("upd-restart")}catch(e){}};
      laterEl=document.createElement("button");laterEl.textContent=L.later;
      laterEl.style.cssText="padding:6px 8px;border-radius:8px;border:1px solid #2b3646;background:transparent;color:#9fb0c6;font:inherit;cursor:pointer";
      laterEl.onclick=function(){box.style.display="none"};
      box.appendChild(goEl);box.appendChild(laterEl);
      document.body.appendChild(box);
      return box;
    }
    function show(st){
      if(!st||!st.state)return;
      var b=build();if(!b)return;
      var L=TXT[lang()];
      if(st.state==="downloading"){
        b.style.display="flex";barEl.style.display="block";
        goEl.style.display="none";laterEl.style.display="none";
        var p=Math.max(0,Math.min(100,st.percent||0));
        txtEl.textContent=L.dl+(st.version?" "+st.version:"")+" — "+p+"%";
        barEl._inner.style.width=p+"%";
      }else if(st.state==="ready"){
        b.style.display="flex";barEl.style.display="none";
        goEl.style.display="inline-block";laterEl.style.display="inline-block";
        txtEl.textContent=L.ready+(st.version?" "+st.version:"")+" — "+L.hint;
      }else if(st.state==="error"){
        b.style.display="flex";barEl.style.display="none";
        goEl.style.display="none";laterEl.style.display="inline-block";
        txtEl.textContent=L.failed;
      }else{
        b.style.display="none";
      }
    }
    if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",function(){build()});
    ipcRenderer.on("upd-state",function(e,st){try{show(st)}catch(_){}});
    /* للاختبار اليدوي من الـdevtools: gmUpdDemo("downloading",42) */
    try{window.__gmUpdShow=show}catch(_){}
  }catch(e){}
})();
