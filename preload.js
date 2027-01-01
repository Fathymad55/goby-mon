const {contextBridge,ipcRenderer}=require("electron");
/* ===== استرجاع نسخة القرص قبل أي سكربت في الصفحة =====
   main.js بيكتب المشروع في autosave.gobymon عند الإغلاق وكل ٥ ثواني.
   هنا بنقراه متزامن، ولو أحدث من نسخة localStorage بنحطها مكانها،
   فمسار الاسترجاع الموجود في التطبيق بيلاقيها من غير أي تعديل فيه. */
(function diskAutosave(){
  try{
    const KEY="montage-autosave",ERR="gm_disk_autosave_err";
    const r=ipcRenderer.sendSync("gm-autosave-read")||{};
    if(!r.text)return;
    let j=null,bad=null;
    try{j=JSON.parse(r.text)}catch(e){bad="الملف مش JSON صالح"}
    if(!bad&&(!j||typeof j!=="object"||!Array.isArray(j.clips)||!j.clips.length))bad="الملف من غير عناصر";
    let cur=null;try{cur=JSON.parse(localStorage.getItem(KEY)||"null")}catch(e){}
    const diskTs=(j&&+j.ts)||(+r.ts)||0,memTs=(cur&&+cur.ts)||0;
    if(bad){
      /* نسخة القرص هي أحدث شغل عادةً (بتتكتب كل ٥ ثواني). لو تالفة، اللي في الذاكرة أقدم —
         بنعلم الرندرر عشان يقول للمستخدم إن اللي مفتوح مش أحدث شغل، بدل ما يسيبه في صمت */
      if(!cur||diskTs>=memTs)try{localStorage.setItem(ERR,JSON.stringify({reason:bad,ts:diskTs,path:r.path||""}))}catch(e){}
      return;
    }
    if(!cur||diskTs>memTs){localStorage.setItem(KEY,r.text);try{localStorage.removeItem(ERR)}catch(e){}}
  }catch(e){}
})();
contextBridge.exposeInMainWorld("montageNative",{
  platform:process.platform,
  versions:{electron:process.versions.electron,chrome:process.versions.chrome},
  saveBlob:(name,buf)=>ipcRenderer.invoke("save-file",{name,data:buf instanceof ArrayBuffer?new Uint8Array(buf):(buf&&buf.buffer?new Uint8Array(buf.buffer,buf.byteOffset||0,buf.byteLength):buf)}),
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
      /* ملفات كبيرة: بايتات مرة واحدة للقرص، وبعدها مسارات بس */
      writeTemp:(o)=>ipcRenderer.invoke("tc-write-temp",o),
      /* كتابة مباشرة على القرص أثناء التصدير */
      openTemp:(o)=>ipcRenderer.invoke("tc-open-temp",o),
      writeChunk:(o)=>ipcRenderer.invoke("tc-write-chunk",o),
      closeTemp:(o)=>ipcRenderer.invoke("tc-close-temp",o),
      abortTemp:(o)=>ipcRenderer.invoke("tc-abort-temp",o),
      dropPath:(o)=>ipcRenderer.invoke("tc-drop-path",o),
      runFile:(o)=>ipcRenderer.invoke("tc-run-file",o),
      savePath:(o)=>ipcRenderer.invoke("tc-save-path",o),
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
    scratchPurge:(dir)=>ipcRenderer.invoke("scratch-purge",dir),
    /* إعدادات الأداء: قراءة متزامنة قبل أي سكربت (عشان الحد يتحمّل قبل أول رسم)
       وكتابة على القرص في userData/perf-settings.json */
    settings:()=>{try{return ipcRenderer.sendSync("perf-settings-read")||{}}catch(e){return {}}},
    settingsSave:(o)=>ipcRenderer.invoke("perf-settings-write",o),
    settingsPath:()=>ipcRenderer.invoke("perf-settings-path")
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
  autosave:{write:(text)=>ipcRenderer.invoke("gm-autosave-write",{text})},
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
    deny:()=>ipcRenderer.invoke("rec-deny"),
    open:(o)=>ipcRenderer.invoke("rec-open",o||{}),
    append:(o)=>ipcRenderer.invoke("rec-append",o||{}),
    close:(o)=>ipcRenderer.invoke("rec-close",o||{}),
    save:(o)=>ipcRenderer.invoke("rec-save",o),
    reveal:(p)=>ipcRenderer.invoke("rec-reveal",p),
    dir:()=>ipcRenderer.invoke("rec-dir"),
    setdir:()=>ipcRenderer.invoke("rec-setdir"),
    fix:(p)=>ipcRenderer.invoke("rec-fix",p)
  },
  onMenu:(cb)=>{try{ipcRenderer.on("menu",(e,what)=>cb(what))}catch(e){}}
});
