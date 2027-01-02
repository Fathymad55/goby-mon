const {app,BrowserWindow,Menu,dialog,ipcMain,session,shell,screen}=require("electron");
let autoUpdater=null;try{({autoUpdater}=require("electron-updater"))}catch(e){}
const path=require("path"),fs=require("fs");
const {spawn,execFile}=require("child_process");
let win=null;
const APP_ROOT=path.join(__dirname,"app");
const picked=new Set();                 /* مسارات اختارها المستخدم بنفسه من نوافذ الحوار */
/* ===== أثر مبكر للسيلف-تست =====
   قبل app.whenReady وقبل أي مسار ممكن يفشل: لو --selftest موجود بنكتب سطر في temp.
   الهدف إن "مفيش أثر خالص" يبقى مستحيل، حتى لو Documents مش قابل للكتابة. */
/* محور التسجيل: قائمة مصادر الشاشة/النوافذ + هاندلر getDisplayMedia + حفظ الملفات.
   الملف كله في rec-main.js — السطر ده بس اللي هنا. */
try{require("./rec-main.js")}catch(e){try{console.log("[rec] rec-main: "+((e&&e.message)||e))}catch(_){}}
const SELFTEST=process.argv.indexOf("--selftest")>=0;
/* اختبار تصدير حقيقي على ويندوز: بيصدّر من واجهة البرنامج نفسها (WebCodecs +
   الكتابة على القرص) مش من ffmpeg في الـmain. ده اللي كان بيوقع الباج اللي عدّى
   السيلف-تست القديم: السيلف-تست بيدّي البايتات لـffmpeg مباشرة، فمسار الصفحة
   (tc-open-temp / tc-write-chunk) ما كانش بيتلمس خالص. */
const EXPORTSMOKE=process.argv.indexOf("--exportsmoke")>=0;
/* اختبار التصدير بيشتغل على بروفايل نضيف كل مرة: الحفظ التلقائي اللي فاضل من تشغيل
   سابق كان ممكن يفتح مشروع قديم فوق مشروع الاختبار في نص التشغيل. */
if(EXPORTSMOKE){try{const _p=path.join(require("os").tmpdir(),"goby-exportsmoke-profile");fs.rmSync(_p,{recursive:true,force:true});app.setPath("userData",_p)}catch(_){}}
const ST_EARLY=path.join(require("os").tmpdir(),"goby-selftest-start.log");
function stEarly(m){
 const line=new Date().toISOString()+" "+m+"\n";
 try{fs.appendFileSync(ST_EARLY,line)}catch(_){}
 try{process.stdout.write("[selftest] "+line)}catch(_){}
}
if(SELFTEST){
 let pk="?";try{pk=app.isPackaged}catch(_){}
 stEarly("boot pid="+process.pid+" packaged="+pk+" argv="+JSON.stringify(process.argv.slice(1)));
 try{fs.appendFileSync(path.join(require("os").tmpdir(),"goby-selftest-argv.txt"),JSON.stringify(process.argv)+"\n")}catch(_){}
}
/* دايمًا: آخر argv اتحفظ في temp — لو الـCI مش بيوصّل --selftest هيبان من هنا */
try{fs.writeFileSync(path.join(require("os").tmpdir(),"goby-last-argv.txt"),new Date().toISOString()+" "+JSON.stringify(process.argv)+"\n")}catch(_){}
/* ===== مراقبة الـrenderer والـmain: قبل كده أي انهيار كان بيسيب نافذة ميتة بلا أثر ===== */
function logLine(tag,obj){try{const f=path.join(app.getPath("userData"),"crash.log");fs.appendFileSync(f,new Date().toISOString()+" "+tag+" "+JSON.stringify(obj||{})+"\n")}catch(e){}}
function monitor(){
 app.on("render-process-gone",(e,wc,det)=>{logLine("render-process-gone",{reason:det&&det.reason,exitCode:det&&det.exitCode});
  try{if(win&&!win.isDestroyed()){win.webContents.reload()}}catch(err){}});
 app.on("child-process-gone",(e,det)=>{logLine("child-process-gone",{type:det&&det.type,reason:det&&det.reason,exitCode:det&&det.exitCode})});
 if(!win)return;
 win.on("unresponsive",()=>{logLine("unresponsive",{t:Date.now()})});
 win.webContents.on("did-fail-load",(e,code,desc,url)=>{logLine("did-fail-load",{code,desc,url:String(url||"")})});
 win.webContents.on("crashed",()=>{logLine("crashed",{})});
}
/* كل معالج IPC لازم ييجي من صفحتنا المحلية، مش من أي محتوى خارجي */
function fromApp(e){try{const u=(e&&e.senderFrame&&e.senderFrame.url)||"";return u.startsWith("file://")}catch(_){return false}}
function guarded(fn){return (e,...a)=>fromApp(e)?fn(e,...a):({ok:false,err:"blocked"})}
function createWin(){
  /* مقاس النافذة: ١٤٤٠×٩٠٠ على شاشة كبيرة، و٩٠٪ من مساحة العمل على شاشة أصغر
     (لابتوب ١٣٦٦×٧٦٨ كان بياخد نافذة أكبر من شاشته)، ومتمركزة دايمًا.
     الحد الأدنى بيفضل ١٠٢٤×٦٨٠ — ده أصغر مقاس اتقاس والواجهة عنده كاملة. */
  let WW=1440,WH=900,MW=1024,MH=680;
  try{
    const wa=screen.getPrimaryDisplay().workAreaSize;
    WW=Math.min(1440,Math.max(900,Math.round(wa.width*0.9)));
    WH=Math.min(900,Math.max(620,Math.round(wa.height*0.9)));
    MW=Math.min(1024,wa.width); MH=Math.min(680,wa.height);
  }catch(e){}
  win=new BrowserWindow({width:WW,height:WH,minWidth:MW,minHeight:MH,center:true,backgroundColor:"#0b0e14",title:"Goby mon",frame:false,
    webPreferences:{preload:path.join(__dirname,"preload.js"),contextIsolation:true,nodeIntegration:false,webSecurity:true,spellcheck:false}});
  /* مقياس الأداء: --perfbench بيفتح البرنامج على وضع القياس (?perfbench=1). من غيره مفيش أي تغيير. */
  win.loadFile(path.join(__dirname,"app","index.html"), process.argv.indexOf("--perfbench")>=0?{query:{perfbench:"1"}}:undefined);
  if(SELFTEST){
    let stStarted=false;
    const stGo=(why)=>{if(stStarted)return;stStarted=true;
      stEarly("trigger "+String(why||"?")+" -> starting harness");
      setTimeout(()=>{runSelfTest().catch(e=>{
        stEarly("runSelfTest rejected: "+String(e&&e.message||e));
        try{fs.appendFileSync(path.join(selftestDir(),"selftest.log"),new Date().toISOString()+" fatal "+String(e&&e.message||e)+"\n")}catch(_){}
        try{app.exit(5)}catch(_){}
      })},400)};
    win.webContents.on("console-message",(e,level,msg,line,src)=>{
      try{if(stConsole.length<40)stConsole.push({level,msg:String(msg||"").slice(0,300),at:String(src||"").split("/").pop()+":"+line})}catch(_){}
    });
    win.webContents.once("did-finish-load",()=>stGo("did-finish-load"));
    win.webContents.once("dom-ready",()=>stGo("dom-ready"));
    /* شبكة أمان: لو الصفحة ما خلصتش تحميل، الهارنس بيبدأ برضه ويكتب اللي وصله */
    setTimeout(()=>stGo("fallback-15s"),15000);
  }
  if(EXPORTSMOKE){
    let esStarted=false;
    const esGo=()=>{if(esStarted)return;esStarted=true;
      setTimeout(()=>{runExportSmoke().catch(e=>{
        try{esSave({ok:false,err:"crash: "+String(e&&e.message||e)})}catch(_){}
        try{app.exit(6)}catch(_){}
      })},1200)};
    win.webContents.once("did-finish-load",esGo);
    setTimeout(esGo,20000);
  }
  win.webContents.setWindowOpenHandler(({url})=>{try{if(/^https?:/i.test(url))shell.openExternal(url)}catch(e){}return {action:"deny"}});
  /* قبل الإغلاق: بناخد المشروع من الصفحة ونكتبه على القرص، بمهلة قصيرة
     عشان نافذة معلّقة ما تمنعش الإغلاق. */
  let closing=false;
  win.on("close",(e)=>{
    if(closing)return;
    closing=true;
    e.preventDefault();
    const done=()=>{try{win.destroy()}catch(_){}};
    /* بناخد النسخة من الحارس اللي في الصفحة (__gmSnapshot) مش من ser() مباشرة:
       ser() بيسلسل المشروع التجريبي كمان، وده كان بيكتب الديمو على القرص
       ويخلي الفتحة الجاية تقول «اترجّع آخر مشروع» وهو مشروع المستخدم. */
    const grab=win.webContents.executeJavaScript(
      "(window.__gmSnapshot&&window.__gmSnapshot())||null",true);
    Promise.race([grab.then(t=>{const r=t?autoWrite(t):null;if(r&&!r.ok)logLine("autosave-close-failed",{bytes:String(t).length,err:r.err})}).catch(()=>{}),new Promise(r=>setTimeout(r,1500))])
      .then(done,done);
  });
  win.on("closed",()=>{win=null});
}
/* ملفات التصدير المؤقتة (goby-tc/exp_*) كانت بتفضل بعد أي إغلاق أو انهيار في نص
   التصدير، وكل مرة بتتراكم على القرص. الإقلاع هو الوقت الآمن الوحيد لتنضيفها:
   مفيش تصدير شغال وقتها، وأي ملف هناك من جلسة قديمة. */
function cleanTcTemp(){
 try{
  const dir=path.join(app.getPath("temp"),"goby-tc");
  let n=0,bytes=0;
  for(const f of fs.readdirSync(dir)){
   if(!/^(exp_|in_|out_)/.test(f))continue;
   const p2=path.join(dir,f);
   try{const st=fs.statSync(p2);bytes+=st.size;fs.unlinkSync(p2);tcTemp.delete(p2);n++}catch(_){}
  }
  if(n)logLine("tc-temp-cleanup",{files:n,bytes:bytes});
 }catch(_){}
}
app.whenReady().then(()=>{
  cleanTcTemp();
  session.defaultSession.setPermissionRequestHandler((wc,permission,cb)=>{
    /* display-capture وأخواتها: الهاندلر بتاع التسجيل (rec-main.js) بيسمح بيها،
       بس هو بيتركّب بعد ده بـtick — فلو الترتيب اتغيّر لأي سبب، الصلاحية دي
       لازم تكون مسموحة هنا كمان عشان تسجيل الشاشة ما يقعش بحجة الإذن. */
    if(["local-fonts","font-access","clipboard-read","media","display-capture","audioCapture","videoCapture"].includes(permission))return cb(true);
    cb(false);
  });
  buildMenu();
  createWin();
  monitor();
  if(autoUpdater&&app.isPackaged){
    autoUpdater.autoDownload=true;autoUpdater.autoInstallOnAppQuit=true;
    let updFull=0;
    const sendU=st=>{try{if(win&&!win.isDestroyed())win.webContents.send("upd-state",st)}catch(e){}};
    autoUpdater.on("checking-for-update",()=>sendU({state:"checking"}));
    autoUpdater.on("update-available",i=>{try{updFull=((i&&i.files&&i.files[0]&&i.files[0].size)||0)}catch(e){updFull=0}sendU({state:"downloading",version:i&&i.version,percent:0,full:updFull})});
    autoUpdater.on("download-progress",pr=>sendU({state:"downloading",percent:Math.round((pr&&pr.percent)||0),transferred:Math.round((pr&&pr.transferred)||0),total:Math.round((pr&&pr.total)||0),full:updFull}));
    autoUpdater.on("update-not-available",()=>sendU({state:"current",version:app.getVersion()}));
    autoUpdater.on("update-downloaded",i=>sendU({state:"ready",version:i&&i.version,full:updFull}));
    autoUpdater.on("error",e=>sendU({state:"error",message:String((e&&e.message)||e)}));
    setTimeout(()=>{autoUpdater.checkForUpdates().catch(e=>sendU({state:"error",message:String((e&&e.message)||e)}))},8000);
  }
  /* عرض تجريبي لحالة التحديث: --upd-demo بيمرر نفس الحالات اللي electron-updater
     بيبعتها، عشان نتأكد إن الشريط في الواجهة بيظهر من غير ما نستنى ريليز حقيقي. */
  if(process.argv.indexOf("--upd-demo")>=0){
    const demoU=st=>{try{if(win&&!win.isDestroyed())win.webContents.send("upd-state",st)}catch(e){}};
    setTimeout(()=>demoU({state:"checking"}),1200);
    setTimeout(()=>demoU({state:"downloading",version:"0.99.473",percent:42,transferred:18e6,total:42e6,full:410e6}),2600);
    setTimeout(()=>demoU({state:"ready",version:"0.99.473",full:410e6}),5200);
  }
});
app.on("window-all-closed",()=>{if(process.platform!=="darwin")app.quit()});
app.on("activate",()=>{if(!win)createWin()});
ipcMain.handle("win-min",()=>{try{win&&win.minimize()}catch(e){}return true});
ipcMain.handle("win-max",()=>{try{if(win){win.isMaximized()?win.unmaximize():win.maximize()}}catch(e){}return true});
ipcMain.handle("win-close",()=>{try{win&&win.close()}catch(e){}return true});
ipcMain.handle("upd-check",async()=>{try{if(!autoUpdater)return {ok:false,err:"updater missing"};await autoUpdater.checkForUpdates();return {ok:true}}catch(e){const m=String((e&&e.message)||e);try{win&&win.webContents.send("upd-state",{state:"error",message:m})}catch(_){}return {ok:false,err:m}}});
ipcMain.handle("upd-restart",async()=>{try{if(!autoUpdater)return {ok:false,err:"updater missing"};autoUpdater.quitAndInstall();return {ok:true}}catch(e){return {ok:false,err:String((e&&e.message)||e)}}});
/* ===== ترميز/تحويل محلي بـ ffmpeg الحقيقي =====
   ffmpeg.exe بيتشحن مع البرنامج (resources/ffmpeg/ffmpeg.exe)، والتقدم بيتقرا من
   -progress pipe:1، والإلغاء بيقتل شجرة العملية كلها (مش الأب بس). الصفحة بتفضل
   مسار احتياطي لو الملف مش موجود. */
function ffmpegPath(){
 const tries=[
  path.join(process.resourcesPath||"","ffmpeg","ffmpeg.exe"),
  path.join(process.resourcesPath||"","ffmpeg","ffmpeg"),
  path.join(__dirname,"app","vendor","ffmpeg","ffmpeg.exe"),
  path.join(__dirname,"ffmpeg","ffmpeg.exe")
 ];
 for(const t of tries){try{if(t&&fs.existsSync(t))return t}catch(e){}}
 return null;
}
let tcProc=null;
function killTree(pid){
 if(!pid)return;
 try{
  if(process.platform==="win32")execFile("taskkill",["/pid",String(pid),"/T","/F"],()=>{});
  else try{process.kill(-pid,"SIGKILL")}catch(e){try{process.kill(pid,"SIGKILL")}catch(_){}}
 }catch(e){}
}
/* تشغيل ffmpeg واحد: التقدم من -progress pipe:1، والإلغاء بيقتل الشجرة كلها */
function runFF(args,dur,onPct){
 return new Promise(res=>{
  const bin=ffmpegPath();
  if(!bin)return res({ok:false,err:"ffmpeg missing"});
  if(tcProc)return res({ok:false,err:"busy"});
  let proc;
  try{proc=spawn(bin,args.concat(["-progress","pipe:1","-nostats"]),{windowsHide:true,detached:process.platform!=="win32"})}
  catch(err){return res({ok:false,err:String(err&&err.message||err)})}
  tcProc=proc;
  const send=p=>{try{if(typeof onPct==="function")onPct(p);else win&&win.webContents.send("tc-progress",{pct:p})}catch(_){}}
  let buf="";
  proc.stdout.on("data",d=>{
   buf+=String(d);
   const lines=buf.split(/\r?\n/);buf=lines.pop()||"";
   for(const ln of lines){
    const m=/^out_time_ms=(\d+)$/.exec(ln);
    if(m&&dur>0){const s2=+m[1]/1e6;send(Math.max(0,Math.min(99.5,s2/dur*100)))}
   }
  });
  proc.stderr.on("data",()=>{});
  proc.on("error",err=>{tcProc=null;res({ok:false,err:String(err&&err.message||err)})});
  proc.on("close",code=>{tcProc=null;res(code===0?{ok:true}:{ok:false,code,canceled:proc.__canceled===true})});
 });
}
ipcMain.handle("tc-info",guarded(async()=>({ok:true,path:ffmpegPath(),has:!!ffmpegPath()})));
ipcMain.handle("tc-start",guarded(async(e,opt)=>{
 const o=opt||{};
 const r=await runFF(o.args||[],+((o.dur)||0));
 if(r.ok){try{win&&win.webContents.send("tc-progress",{pct:100})}catch(_){}}
 return r;
}));
/* ملف جوّه الصفحة → ffmpeg الحقيقي → ملف راجع للصفحة. بيستخدمه تصدير MOV/MKV
   و aacFix بدل محرك الـwasm لما البرنامج المثبّت موجود. */
ipcMain.handle("tc-run",guarded(async(e,opt)=>{
 const o=opt||{};
 if(!ffmpegPath())return {ok:false,err:"ffmpeg missing"};
 if(tcProc)return {ok:false,err:"busy"};
 const dir=path.join(app.getPath("temp"),"goby-tc");try{fs.mkdirSync(dir,{recursive:true})}catch(_){}
 const ts=Date.now();
 const inP=path.join(dir,"in_"+ts+"."+(o.ext||"mp4"));
 const outP=path.join(dir,"out_"+ts+"."+(o.outExt||"mp4"));
 let data=null;
 try{
  fs.writeFileSync(inP,o.data?Buffer.from(o.data):Buffer.alloc(0));
  const args=(o.args||["-y","-i","{in}","-c","copy","{out}"]).map(a=>String(a).replace(/\{in\}/g,inP).replace(/\{out\}/g,outP));
  const r=await runFF(args,+((o.dur)||0));
  if(!r.ok)return r;
  if(!fs.existsSync(outP))return {ok:false,err:"no output file"};
  data=fs.readFileSync(outP);
  return {ok:true,data,bytes:data.length,path:o.keep?outP:null};
 }catch(err){return {ok:false,err:String(err&&err.message||err)}}
 finally{
  setTimeout(()=>{for(const f of [inP,o.keep?null:outP])try{f&&fs.unlinkSync(f)}catch(_){}},60000);
 }
}));
/* ===== ملفات كبيرة من غير بايتات على الـIPC =====
   تصدير طويل بيطلع ملف ٥٠٠ ميجا. تمريره للـmain كـbytes وترجيع الناتج كـbytes
   تاني = ~١ جيجا نسخ في الرام. دلوقتي الصفحة بتكتب الملف مرة واحدة في مجلد مؤقت،
   وffmpeg بيشتغل عليه من القرص، والحفظ بينسخ من مسار لمسار — مفيش بايتات راجعة. */
const tcTemp=new Set();
ipcMain.handle("tc-write-temp",guarded(async(e,opt)=>{
 const o=opt||{};
 const dir=path.join(app.getPath("temp"),"goby-tc");try{fs.mkdirSync(dir,{recursive:true})}catch(_){}
 const p2=path.join(dir,"in_"+Date.now()+"_"+Math.random().toString(36).slice(2,8)+"."+(o.ext||"mp4"));
 try{
  const buf=Buffer.from(o.data instanceof Uint8Array?o.data:new Uint8Array(o.data||[]));
  fs.writeFileSync(p2,buf);tcTemp.add(p2);
  let sz=0;try{sz=fs.statSync(p2).size}catch(_){}
  return {ok:true,path:p2,bytes:sz};
 }catch(err){return {ok:false,err:String(err&&err.message||err)}}
}));
ipcMain.handle("tc-run-file",guarded(async(e,opt)=>{
 const o=opt||{};
 if(!ffmpegPath())return {ok:false,err:"ffmpeg missing"};
 const inP=String(o.inPath||"");
 if(!tcTemp.has(inP)&&!picked.has(inP))return {ok:false,err:"path not allowed"};
 const dir=path.join(app.getPath("temp"),"goby-tc");try{fs.mkdirSync(dir,{recursive:true})}catch(_){}
 const outP=path.join(dir,"out_"+Date.now()+"_"+Math.random().toString(36).slice(2,8)+"."+(o.outExt||"mp4"));
 const args=(o.args||["-y","-i","{in}","-c","copy","{out}"]).map(a=>String(a).replace(/\{in\}/g,inP).replace(/\{out\}/g,outP));
 const r=await runFF(args,+((o.dur)||0));
 if(!r.ok)return r;
 if(!fs.existsSync(outP))return {ok:false,err:"no output file"};
 let sz=0;try{sz=fs.statSync(outP).size}catch(_){}
 tcTemp.add(outP);
 return {ok:true,path:outP,bytes:sz};
}));
/* ===== كتابة مباشرة على القرص أثناء التصدير =====
   المصدّر بيبعت شظايا MP4 للـmain وهو بيرميها على ملف مؤقت: الريندرر ما بيلمسش
   الملف كله خالص. لو أي كتابة فشلت، الملف المؤقت بيتمسح — مفيش ملف نص-نص بيفضل. */
const tcStreams=new Map();
let tcSid=0;
ipcMain.handle("tc-open-temp",guarded(async(e,opt)=>{
 const o=opt||{};
 const dir=path.join(app.getPath("temp"),"goby-tc");try{fs.mkdirSync(dir,{recursive:true})}catch(_){}
 const p2=path.join(dir,"exp_"+Date.now()+"_"+Math.random().toString(36).slice(2,8)+"."+(o.ext||"mp4"));
 try{
  /* الكتابة هنا بالـfd مش بـWriteStream: mp4-muxer بيبعت كل شظية بموضعها
     (position) وبيقدر يرجع يكتب الهيدر في الأول بعد ما يخلص، فالكتابة المتسلسلة
     بتكسر الملف. tc-write-chunk بيكتب بـpwrite على نفس الـfd. */
  const fd=fs.openSync(p2,"w");
  const id="s"+(++tcSid);
  tcStreams.set(id,{path:p2,fd,bytes:0,dead:false});
  tcTemp.add(p2);
  return {ok:true,id,path:p2};
 }catch(err){return {ok:false,err:String(err&&err.message||err)}}
}));
ipcMain.handle("tc-write-chunk",guarded(async(e,opt)=>{
 const o=opt||{};
 const st=tcStreams.get(String(o.id||""));
 if(!st||st.dead)return {ok:false,err:"stream closed"};
 const buf=Buffer.from(o.chunk instanceof Uint8Array?o.chunk:new Uint8Array(o.chunk||[]));
 /* الموضع اللي الشظية بتتكتب عنده. الـmuxer بيبعت position لكل شظية، وكتابة الشظايا
    بالترتيب من غير موضعها بتطلع ملف تالف (الـStreamTarget نفسه بيحذّر من كده).
    لو مفيش position بنكتب في آخر الملف. */
 const pos=(typeof o.position==="number"&&o.position>=0)?Math.floor(o.position):st.bytes;
 try{
  let off=0;
  while(off<buf.length)off+=fs.writeSync(st.fd,buf,off,buf.length-off,pos+off);
  st.bytes=Math.max(st.bytes,pos+buf.length);
  return {ok:true,bytes:st.bytes};
 }catch(err){st.dead=true;return {ok:false,err:String(err&&err.message||err)}}
}));
ipcMain.handle("tc-close-temp",guarded(async(e,opt)=>{
 const id=String((opt&&opt.id)||"");
 const st=tcStreams.get(id);
 if(!st)return {ok:false,err:"no stream"};
 try{
  try{fs.fsyncSync(st.fd)}catch(_){}
  try{fs.closeSync(st.fd)}catch(_){}
  tcStreams.delete(id);
  let sz=0;try{sz=fs.statSync(st.path).size}catch(_){}
  if(!sz){try{fs.unlinkSync(st.path)}catch(_){};tcTemp.delete(st.path);return {ok:false,err:"empty file"}}
  return {ok:true,path:st.path,bytes:sz};
 }catch(err){try{fs.unlinkSync(st.path)}catch(_){};tcTemp.delete(st.path);tcStreams.delete(id);return {ok:false,err:String(err&&err.message||err)}}
}));
ipcMain.handle("tc-drop-path",guarded(async(e,opt)=>{
 const p2=String((opt&&opt.path)||"");
 if(tcTemp.has(p2)){try{fs.unlinkSync(p2)}catch(_){};tcTemp.delete(p2)}
 return {ok:true};
}));
ipcMain.handle("tc-abort-temp",guarded(async(e,opt)=>{
 const id=String((opt&&opt.id)||"");
 const st=tcStreams.get(id);
 if(st){try{fs.closeSync(st.fd)}catch(_){};try{fs.unlinkSync(st.path)}catch(_){};tcTemp.delete(st.path);tcStreams.delete(id)}
 return {ok:true};
}));
ipcMain.handle("tc-save-path",guarded(async(e,opt)=>{
 const o=opt||{};
 const src=String(o.srcPath||"");
 if(!tcTemp.has(src))return {ok:false,err:"path not allowed"};
 const r=await dialog.showSaveDialog(win,{defaultPath:path.join(app.getPath("videos"),o.name||path.basename(src))});
 if(r.canceled||!r.filePath)return {ok:false};
 try{fs.copyFileSync(src,r.filePath)}catch(err){return {ok:false,err:String(err&&err.message||err)}}
 let sz=0;try{sz=fs.statSync(r.filePath).size}catch(_){}
 setTimeout(()=>{try{fs.unlinkSync(src);tcTemp.delete(src)}catch(_){}},60000);
 return {ok:true,path:r.filePath,bytes:sz};
}));
ipcMain.handle("tc-cancel",guarded(async()=>{
 const p=tcProc;
 if(!p)return {ok:true,already:true};
 try{p.__canceled=true;killTree(p.pid)}catch(e){}
 return {ok:true};
}));

/* ===== سيلف-تست للبرنامج المثبّت (--selftest) =====
   بيتشغل في الـCI على نسخة ويندوز المثبّتة: يحفظ مشروع كملف في Documents،
   يفتحه تاني، يصدّر MP4 بـ ffmpeg اللي بيتشحن، ويصوّر النافذة عند كل خطوة.
   مفيش نقر على واجهة، بس ده البرنامج نفسه بيشتغل مش المتصفح. */
/* ===== اختبار تصدير حقيقي (--exportsmoke) =====
   بيشغّل البرنامج المتغلّف وبيصدّر مشروع اختبار حقيقي من واجهة التصدير نفسها
   (زرار «ابدأ التصدير»)، وبعدين بيتأكد من الملف الناتج على القرص.

   المصدر (بالترتيب):
   ١) مشروع الاختبار الكبير: GOBY_SMOKE_PROJECT = مسار export-fixture.gobymon اللي
      بيبنيه tests/fixtures/export-project/make-fixture.mjs (٤+ مسارات، فيديو ١٠٨٠p،
      صور، نص عربي وإنجليزي، انتقالات، مؤثر، صوت، ٤٠ ثانية+). ده اللي بيمسك باجات
      التصدير اللي بتظهر في مشروع مونتاج حقيقي بس.
   ٢) من غير المتغير: مقطع واحد مولّد بـffmpeg (السلوك القديم، للتوافق).

   اللي بيتأكد منه في الناتج: الحجم، وجود صورة وصوت (ffmpeg -i)، المدة، المقاس،
   إن الفريمات مش سودا (signalstats)، وإن الصوت مش ساكت (volumedetect). */
function esDir(){
 try{return path.join(app.getPath("temp"),"goby-exportsmoke")}
 catch(e){return path.join(require("os").tmpdir(),"goby-exportsmoke")}
}
function esSave(obj){
 try{const d=esDir();fs.mkdirSync(d,{recursive:true});
  fs.writeFileSync(path.join(d,"exportsmoke.json"),JSON.stringify(obj,null,2));
  fs.writeFileSync(path.join(d,"exportsmoke.log"),String(obj.log||""),"utf8")}catch(_){}
}
function esShot(name){
 try{
  return win.capturePage().then(img=>{
   const f=path.join(esDir(),name+".png");fs.writeFileSync(f,img.toPNG());return {ok:true,file:f,bytes:fs.statSync(f).size};
  }).catch(e=>({ok:false,err:String(e&&e.message||e)}));
 }catch(e){return Promise.resolve({ok:false,err:String(e&&e.message||e)})}
}
async function runExportSmoke(){
 const dir=esDir();try{fs.mkdirSync(dir,{recursive:true})}catch(_){}
 const log=[];const L=m=>{log.push(new Date().toISOString()+" "+m);try{process.stdout.write("[exportsmoke] "+m+"\n")}catch(_){}};
 const out={startedAt:new Date().toISOString(),app:app.getVersion(),packaged:app.isPackaged,ffmpeg:ffmpegPath(),steps:[],ok:false};
 const done=(code,err)=>{try{clearInterval(ramTimer)}catch(_){}out.ok=code===0;if(err)out.err=err;out.finishedAt=new Date().toISOString();out.log=log.join("\n");esSave(out);L("exit "+code+(err?(" — "+err):""));try{app.exit(code)}catch(_){try{process.exit(code)}catch(__){}}};
 const TIMEOUT_MIN=Math.max(2,+(process.env.GOBY_SMOKE_TIMEOUT_MIN||20));
 const MAXRAM=Math.max(200,+(process.env.GOBY_SMOKE_MAX_RAM_MB||3000));
 const watchdog=setTimeout(()=>{done(4,"hard timeout ("+TIMEOUT_MIN+" min)")},TIMEOUT_MIN*60*1000);
 /* الرام بتتسجّل كل ٣٠ ثانية من عدّاد العمليات نفسه (main + renderer + GPU)،
    وده اللي بيجاوب على سؤال «هل الرام بتتراكم على تصدير طويل». */
 out.ram={samples:[],maxMB:0,limitMB:MAXRAM};
 const ramT0=Date.now();
 const ramTimer=setInterval(()=>{
  try{
   const a=app.getAppMetrics()||[];
   let kb=0;for(const m of a){kb+=((m.memory&&m.memory.workingSetSize)||0)}
   const mb=Math.round(kb/1024);
   out.ram.samples.push({t:Math.round((Date.now()-ramT0)/1000),mb});
   if(mb>out.ram.maxMB)out.ram.maxMB=mb;
  }catch(_){}
 },30000);
 /* انهيار الصفحة أثناء التصدير = فشل فوري، مش استنى الـtimeout */
 let crashed=null;
 try{win.webContents.on("render-process-gone",(e,det)=>{crashed=det||{reason:"gone"};L("!! render-process-gone "+JSON.stringify(crashed))})}catch(_){}
 const MINMB=Math.max(0.01,+(process.env.GOBY_SMOKE_MIN_MB||20));
 const MUL=Math.max(25,Math.min(100,Math.round(+(process.env.GOBY_SMOKE_MUL||100))));
 const dst=path.join(dir,"smoke-out.mp4");
 try{fs.unlinkSync(dst)}catch(_){}
 const ff=ffmpegPath();

 /* ---- ١) المصدر: مشروع الاختبار الكبير، أو المقطع القديم ---- */
 const FIX=String(process.env.GOBY_SMOKE_PROJECT||"").trim();
 let fixBytes=0;try{fixBytes=FIX?fs.statSync(FIX).size:0}catch(_){}
 const useFix=!!FIX&&fixBytes>1048576;
 let expect=null;
 if(useFix){
  try{expect=JSON.parse(fs.readFileSync(path.join(path.dirname(FIX),"fixture-manifest.json"),"utf8")).expect}catch(_){}
  out.fixture={file:FIX,bytes:fixBytes,expect:expect};
  L("مشروع الاختبار: "+FIX+" ("+(fixBytes/1048576).toFixed(1)+" ميجا)"+(expect?(" · متوقع "+expect.w+"×"+expect.h+" · "+expect.dur+"ث · "+expect.clips+" كليب على "+expect.tracks+" مسار"):""));
  if(!expect){done(2,"fixture-manifest.json مش موجود جانب المشروع — مش عارف أتحقق من إيه");clearTimeout(watchdog);return}
 }else{
  const SECS=Math.max(2,+(process.env.GOBY_SMOKE_SECS||25));
  const SW=Math.max(320,+(process.env.GOBY_SMOKE_W||1920));
  const SH=Math.max(240,+(process.env.GOBY_SMOKE_H||1080));
  const src=path.join(dir,"smoke-src.webm");
  if(!fs.existsSync(src)||fs.statSync(src).size<1e6){
   if(!ff){done(2,"مفيش ffmpeg.exe في الحزمة");clearTimeout(watchdog);return}
   L("بيولّد مقطع المصدر…");
   const r=await runFF(["-y","-f","lavfi","-i","testsrc2=size="+SW+"x"+SH+":rate=30","-f","lavfi","-i","sine=frequency=440",
     "-t",String(SECS),"-c:v","libvpx","-b:v","6M","-deadline","realtime","-cpu-used","8","-pix_fmt","yuv420p","-c:a","libopus","-b:a","128k",src],0);
   const sz=(()=>{try{return fs.statSync(src).size}catch(_){return 0}})();
   out.src={bytes:sz,ok:!!(r&&r.ok&&sz>1e6)};
   out.steps.push({step:"source",ok:out.src.ok,bytes:sz});
   L("المصدر: "+sz+" بايت (ok="+out.src.ok+")");
   if(!out.src.ok){done(3,"فشل توليد مقطع المصدر");clearTimeout(watchdog);return}
  }
  expect={w:SW,h:SH,dur:SECS};
  out.fixture={file:src,bytes:fs.statSync(src).size,legacy:true,expect:expect};
 }

 /* ---- ٢) سيرفر محلي صغير عشان الصفحة تقرا الملف (مش file://) ---- */
 const srv=require("http").createServer((req,res)=>{
  try{
   const wantFix=useFix&&String(req.url||"").indexOf("/fixture.gobymon")===0;
   const file=wantFix?FIX:path.join(dir,"smoke-src.webm");
   const st=fs.statSync(file);
   res.writeHead(200,{"Content-Type":wantFix?"application/octet-stream":"video/webm","Content-Length":st.size,"Access-Control-Allow-Origin":"*"});
   fs.createReadStream(file).pipe(res);
  }catch(e){try{res.writeHead(404);res.end()}catch(_){}}
 });
 await new Promise(r=>srv.listen(0,"127.0.0.1",r));
 const port=srv.address().port;
 L("سيرفر المصدر على "+port);

 /* ---- ٣) مربع الحفظ: بنرجّع مسار معروف بدل ما نستنى المستخدم ---- */
 try{
  dialog.showSaveDialog=async()=>({canceled:false,filePath:dst});
  L("مربع الحفظ اتحوّل لـ"+dst);
 }catch(e){L("مش قادر أستبدل مربع الحفظ: "+String(e&&e.message||e))}

 /* ---- ٤) استيراد/فتح المشروع + فتح نافذة التصدير + «ابدأ التصدير» ---- */
 const fixCode=`(async()=>{
   try{
    const r=await fetch('http://127.0.0.1:${port}/fixture.gobymon');
    if(!r.ok)return {ok:false,err:'fetch '+r.status};
    const b=await r.blob();
    const f=new File([b],'export-fixture.gobymon',{type:'application/octet-stream'});
    if(!window.PS||typeof PS.importFile!=='function'||typeof PS.openRec!=='function')return {ok:false,err:'مفيش PS.importFile/openRec'};
    const rec=await PS.importFile(f);
    await PS.openRec(rec);
    const vids=(S.clips||[]).filter(c=>c.type==='media'&&c.el&&c.el.tagName==='VIDEO');
    const t0=Date.now();
    while(vids.some(v=>!(v.el.duration>0))&&Date.now()-t0<30000)await new Promise(z=>setTimeout(z,200));
    try{relink()}catch(e){}try{buildTL()}catch(e){}try{insp()}catch(e){}try{req()}catch(e){}
    /* فريم من نص المشروع قبل اللقطة: أول فريم عند ٠ بيبقى أسود بسبب انتقال الدخول */
    try{S.t=Math.min(20,Math.max(0,(S.dur||0)*0.45));seek(S.t);await new Promise(z=>setTimeout(z,600))}catch(e){}
    const trackIds=[...new Set((S.clips||[]).map(c=>c.track))];
    const missing=(S.clips||[]).filter(c=>(c.type==='media'&&!c.el)||(c.type==='audio'&&!c.buf)).map(c=>c.mediaName||c.name||c.id);
    return {ok:true,clips:(S.clips||[]).length,tracks:trackIds.length,trackIds:trackIds,dur:S.dur,w:S.w,h:S.h,missing:missing,videos:vids.length};
   }catch(e){return {ok:false,err:String(e&&e.message||e)}}
  })()`;
 /* بدء التصدير من الواجهة: نافذة التصدير بتتحط على المقاس المقترح للجهاز أول ما تتبني،
    فبنضغط زرار النسبة نفسه (نفس فعل المستخدم) بعد ما النافذة تفتح، ونتأكد إنها اتظبطت. */
 const startCode=`(async()=>{
   try{
    const be=document.getElementById('bExp');if(!be)return {ok:false,err:'مفيش زرار التصدير'};
    be.click();
    await new Promise(z=>setTimeout(z,1500));
    const go=document.getElementById('exGo');if(!go)return {ok:false,err:'نافذة التصدير مش فتحت'};
    const seg=document.querySelector('#segMul button[data-v="${MUL}"]');
    if(seg)seg.click();
    const mulNow=(document.getElementById('exMul')||{}).value||null;
    if(String(mulNow)!==String(${MUL}))return {ok:false,err:'نسبة التصدير اتظبطت على '+mulNow+' مش ${MUL}'};
    go.click();
    return {ok:true,mul:mulNow};
   }catch(e){return {ok:false,err:String(e&&e.message||e)}}
  })()`;
 const oldCode=`(async()=>{
   const r=await fetch('http://127.0.0.1:${port}/smoke-src.webm');
   const b=await r.blob();
   const f=new File([b],'smoke-src.webm',{type:'video/webm'});
   await importFiles([f]);
   const m=S.media[S.media.length-1];const c=useMedia(m);
   S.dur=Math.min(${expect.dur},c.dur||${expect.dur});S.t=0;S.w=${expect.w};S.h=${expect.h};
   try{buildTL()}catch(e){}try{req()}catch(e){}
   return {clips:S.clips.length,dur:S.dur,w:S.w,h:S.h,ok:true};
  })()`;
 const imp=await win.webContents.executeJavaScript(useFix?fixCode:oldCode,true);
 out.steps.push({step:"import",ok:!!(imp&&imp.ok),info:imp});
 L("استيراد: "+JSON.stringify(imp));
 if(!imp||!imp.ok){done(5,"فشل فتح المشروع/بدء التصدير");clearTimeout(watchdog);return}
 if(useFix){
  if(imp.missing&&imp.missing.length){done(5,"وسائط المشروع مالمربوطةش: "+imp.missing.slice(0,4).join("، "));clearTimeout(watchdog);return}
  if(imp.tracks<4){done(5,"المشروع فتح بـ"+imp.tracks+" مسار بس (المطلوب ٤+)");clearTimeout(watchdog);return}
 }
 const shot1=await esShot("exportsmoke-1-project");
 out.shots=[shot1];
 L("لقطة المشروع: "+JSON.stringify(shot1));
 {
  const st=await win.webContents.executeJavaScript(startCode,true);
  out.steps.push({step:"start",ok:!!(st&&st.ok),info:st});
  L("بدء التصدير: "+JSON.stringify(st));
  if(!st||!st.ok){done(5,"مش قادر أبدأ التصدير: "+String(st&&st.err||"?"));clearTimeout(watchdog);return}
 }

 /* ---- ٥) نستنى التصدير يخلص ---- */
 const t0=Date.now();let last=null;
 for(;;){
  await new Promise(r=>setTimeout(r,2000));
  const s=await win.webContents.executeJavaScript(`(()=>({exporting:!!window.__EXPORTING,last:window.__lastExport||null,
     st:(document.getElementById('exSt')||{}).textContent||'',
     err:(()=>{const d=document.getElementById('exErr');return d&&getComputedStyle(d).display!=='none'?(d.textContent||'').slice(0,400):null})()}))()`,true).catch(()=>null);
  if(s)last=s;
  const el=Math.round((Date.now()-t0)/1000);
  if(el%20<2)L("T+"+el+"s exporting="+(s&&s.exporting)+" st="+String(s&&s.st||"").slice(0,80));
  if(s&&!s.exporting&&(s.last||s.err))break;
  if(crashed){out.steps.push({step:"export",ok:false,err:"crash"});done(14,"الصفحة انهارت أثناء التصدير: "+JSON.stringify(crashed));clearTimeout(watchdog);return}
  if(Date.now()-t0>TIMEOUT_MIN*60*1000){out.steps.push({step:"export",ok:false,err:"timeout"});done(7,"التصدير ما خلصش في "+TIMEOUT_MIN+" دقيقة");clearTimeout(watchdog);return}
 }
 const bytes=(()=>{try{return fs.statSync(dst).size}catch(_){return 0}})();
 out.export={bytes,ok:bytes>MINMB*1024*1024,last:last&&last.last,status:last&&last.st,errBox:last&&last.err};
 out.steps.push({step:"export",ok:out.export.ok,bytes});
 /* المشفّر: عتادي ولا برمجي — ده أهم رقم في المشاريع التقيلة */
 try{
  const ex=(last&&last.last)||{};
  out.encoder={hw:!!ex.hw,name:ex.hwName||null,codec:ex.codec||null,frames:ex.frames||null,secs:ex.secs||null,
   fps:ex.secs&&ex.frames?Math.round(ex.frames/ex.secs*10)/10:null};
 }catch(_){}
 L("التصدير: "+bytes+" بايت · الحالة: "+String(last&&last.st||"").slice(0,120));
 L("المشفّر: "+JSON.stringify(out.encoder||{}));
 L("الرام: أقصى "+out.ram.maxMB+" ميجا من حد "+MAXRAM+" (" +out.ram.samples.length+" قراية)");
 /* اللقطة التانية على نتيجة التصدير نفسها: نافذة التصدير طويلة، فبننزّل لسطر الحالة */
 try{await win.webContents.executeJavaScript("(()=>{const d=document.getElementById('exSt');if(d&&d.scrollIntoView)d.scrollIntoView({block:'center'});})()",true)}catch(_){}
 await new Promise(r=>setTimeout(r,500));
 const shot2=await esShot("exportsmoke-2-done");
 out.shots=(out.shots||[]).concat([shot2]);
 if(!out.export.ok){done(8,"الملف مش موجود أو أصغر من "+MINMB+" ميجا ("+bytes+" بايت)");clearTimeout(watchdog);return}
 if(out.ram.maxMB>MAXRAM){done(15,"الرام عدّت الحد: "+out.ram.maxMB+" ميجا (الحد "+MAXRAM+")");clearTimeout(watchdog);return}

 /* ---- ٦) فحص الناتج بـffmpeg: صورة + صوت + مدة + مقاس + فريمات مش سودا + صوت مش ساكت ---- */
 const ffRun=argv=>new Promise(res=>{
  if(!ff)return res({err:"ffmpeg missing"});
  let e="";let pr=null;
  try{pr=spawn(ff,["-hide_banner"].concat(argv),{windowsHide:true})}catch(err){return res({err:String(err&&err.message||err)})}
  pr.stderr.on("data",d=>{e+=String(d)});
  pr.on("close",()=>res({err:e}));
  pr.on("error",err=>res({err:String(err&&err.message||err)}));
 });
 const probe=await ffRun(["-i",dst]);
 const errTxt=String((probe&&probe.err)||"");
 const vLine=errTxt.split("\n").find(l=>/Stream #0:\d+.*Video:/.test(l))||"";
 const aLine=errTxt.split("\n").find(l=>/Stream #0:\d+.*Audio:/.test(l))||"";
 const hasVideo=!!vLine,hasAudio=!!aLine;
 const dM=errTxt.match(/Duration:\s*(\d+):(\d+):(\d+(?:\.\d+)?)/);
 const durSec=dM?(+dM[1])*3600+(+dM[2])*60+(+dM[3]):0;
 const rM=vLine.match(/(\d{2,5})x(\d{2,5})/);
 const vw=rM?+rM[1]:0,vh=rM?+rM[2]:0;
 out.probe={video:hasVideo,audio:hasAudio,duration:+durSec.toFixed(2),width:vw,height:vh,
   head:errTxt.split("\n").filter(l=>/Stream #0|Duration/.test(l)).slice(0,4)};
 out.steps.push({step:"probe",ok:hasVideo&&hasAudio,duration:out.probe.duration,size:vw+"x"+vh});
 L("ffmpeg -i: video="+hasVideo+" audio="+hasAudio+" duration="+out.probe.duration+"s "+vw+"x"+vh);
 if(!(hasVideo&&hasAudio)){done(9,"الملف مش مقروء كفيديو بصوت");clearTimeout(watchdog);return}

 /* المدة: لازم تساوي مدة المشروع (± ١.٥ ثانية، والزيادة لحد ٣ ثواني) */
 const wantDur=+expect.dur;
 const durOk=durSec>=wantDur-1.5&&durSec<=wantDur+3;
 out.steps.push({step:"duration",ok:durOk,want:wantDur,got:+durSec.toFixed(2)});
 if(!durOk){done(10,"مدة الملف "+durSec.toFixed(2)+"ث مش مطابقة لمدة المشروع "+wantDur+"ث");clearTimeout(watchdog);return}

 /* المقاس: الناتج = مقاس المشروع × نسبة التصدير */
 const wantW=Math.round(expect.w*MUL/100),wantH=Math.round(expect.h*MUL/100);
 const sizeOk=Math.abs(vw-wantW)<=2&&Math.abs(vh-wantH)<=2;
 out.steps.push({step:"size",ok:sizeOk,want:wantW+"x"+wantH,got:vw+"x"+vh,mul:MUL});
 if(!sizeOk){done(11,"مقاس الناتج "+vw+"×"+vh+" مش "+wantW+"×"+wantH+" (نسبة التصدير "+MUL+"%)");clearTimeout(watchdog);return}

 /* فريمات مش سودا: ٣ لقطات على طول المشروع، ومتوسط السطوع (YAVG) لازم يبقى فوق الأسود (١٦) */
 const dark=[];const bright=[];
 for(const at of [3,Math.round(wantDur*0.45),Math.max(1,Math.round(wantDur-3))]){
  const r=await ffRun(["-ss",String(at),"-i",dst,"-frames:v","1","-vf","signalstats,metadata=print:key=lavfi.signalstats.YAVG","-f","null","-"]);
  const m=String(r&&r.err||"").match(/lavfi\.signalstats\.YAVG=([0-9.]+)/);
  const y=m?+m[1]:null;
  bright.push({at,y});
  if(y===null||y<24)dark.push(at);
 }
 out.frames=bright;
 out.steps.push({step:"frames",ok:!dark.length,samples:bright});
 if(dark.length){done(12,"فريمات سودا/فاضية عند "+dark.join("، ")+" ثانية — التصدير طلع صورة مش محتوى");clearTimeout(watchdog);return}

 /* الصوت مش ساكت */
 const av=await ffRun(["-ss","5","-t","3","-i",dst,"-vn","-af","volumedetect","-f","null","-"]);
 const vm=String(av&&av.err||"").match(/mean_volume:\s*(-?[0-9.]+) dB/);
 const meanVol=vm?+vm[1]:null;
 const audioOk=meanVol!==null&&meanVol>-45;
 out.audio={meanVolumeDb:meanVol,ok:audioOk};
 out.steps.push({step:"audio",ok:audioOk,meanVolumeDb:meanVol});
 L("صوت: mean_volume="+meanVol+" dB");
 if(!audioOk){done(13,"الصوت ساكت أو مش موجود (mean_volume="+meanVol+" dB)");clearTimeout(watchdog);return}

 try{srv.close()}catch(_){}
 clearTimeout(watchdog);
 done(0,null);
}

function selftestDir(){
 try{return path.join(app.getPath("documents"),"Goby mon","selftest")}
 catch(e){const f=path.join(require("os").tmpdir(),"goby-selftest");stEarly("documents path failed, using "+f+" ("+String(e&&e.message||e)+")");return f}
}
const stConsole=[];
/* كل خطوة ليها مهلة. مفيش await ممكن يعلّق العملية من غير أثر. */
function stTimeout(p,ms,label){
 return Promise.race([
  Promise.resolve(p).then(v=>({v})),
  new Promise(res=>setTimeout(()=>res({to:label||"timeout"}),ms))
 ]);
}
async function runSelfTest(){
 stEarly("runSelfTest entered");
 const dir=selftestDir();try{fs.mkdirSync(dir,{recursive:true})}catch(_){}
 stEarly("selftest dir="+dir+" exists="+(function(){try{return fs.existsSync(dir)}catch(_){return "?"}})());
 const crypto=require("crypto");
 const out={startedAt:new Date().toISOString(),app:app.getVersion(),packaged:app.isPackaged,ffmpeg:ffmpegPath(),steps:[],ok:false};
 const logFile=path.join(dir,"selftest.log"),jsonFile=path.join(dir,"selftest.json");
 const log=m=>{try{fs.appendFileSync(logFile,new Date().toISOString()+" "+m+"\n")}catch(_){}};
 const save=()=>{try{out.console=stConsole.slice(0,40);fs.writeFileSync(jsonFile,JSON.stringify(out,null,1))}catch(_){}};
 const size=f=>{try{return fs.statSync(f).size}catch(_){return 0}};
 const sha=f=>{try{return crypto.createHash("sha1").update(fs.readFileSync(f)).digest("hex").slice(0,12)}catch(_){return ""}};
 const js=(code)=>{try{return win.webContents.executeJavaScript(code,true)}catch(e){return Promise.reject(e)}};
 /* كل خطوة بتتكتب على القرص قبل وبعد ما تشتغل */
 const step=async(name,ms,fn)=>{
  const t0=Date.now();log("start "+name);
  let r={ok:false,err:"not run"};
  try{
   const got=await stTimeout(Promise.resolve().then(fn),ms,name);
   if(got&&got.to!==undefined)r={ok:false,err:"timeout after "+ms+"ms"};
   else r=got.v===undefined?{ok:true}:got.v;
   if(!r||typeof r!=="object")r={ok:!!r};
  }catch(e){r={ok:false,err:String(e&&e.message||e)}}
  out.steps.push(Object.assign({step:name,ms:Date.now()-t0},r));
  save();log("end "+name+" "+JSON.stringify(r).slice(0,240));
  return r;
 };
 const shot=n=>step("shot:"+n,10000,async()=>{
  let img=null;
  try{win.webContents.invalidate()}catch(_){}
  await new Promise(r=>setTimeout(r,400));
  img=await win.capturePage();
  if(!img||(typeof img.isEmpty==="function"&&img.isEmpty()))return {ok:false,err:"empty capture"};
  const f=path.join(dir,n+".png");fs.writeFileSync(f,img.toPNG());
  return {ok:true,file:n+".png",bytes:size(f),sha1:sha(f)};
 });
 /* صمام أمان: لو أي حاجة علّقت، بنكتب اللي وصلنا ونخرج بكود غير صفر */
 const watchdog=setTimeout(()=>{out.err="hard timeout (200s)";out.ok=false;save();log("WATCHDOG exit");try{app.exit(4)}catch(_){try{process.exit(4)}catch(__){}}},200000);
 save();log("selftest start app="+app.getVersion()+" packaged="+app.isPackaged+" ffmpeg="+String(ffmpegPath()));
 try{
  const ready=await step("ready",60000,async()=>{
   for(let i=0;i<60;i++){
    await new Promise(r=>setTimeout(r,1000));
    const got=await stTimeout(js("!!(window.__gobySelfTest&&window.S&&window.PS)"),5000,"poll");
    if(got&&got.to===undefined&&got.v===true)return {ok:true,seconds:i+1};
   }
   return {ok:false,err:"app never became ready in 60s"};
  });
  if(!ready.ok){
   await step("diag",8000,async()=>{
    const got=await stTimeout(js("({rs:document.readyState,s:typeof window.S,ps:typeof window.PS,hook:typeof window.__gobySelfTest,scripts:document.scripts.length,last:[...document.scripts].slice(-4).map(x=>String(x.src).split('/').pop())})"),8000,"diag");
    return got&&got.to===undefined?{ok:true,info:got.v}:{ok:false,err:"diag timeout"};
   });
  }
  await shot("1-boot");
  /* البوت الفاضي سلوك مقصود (المستخدم مايفتحش على مشروع مش بتاعه).
     البوابة بتتأكد منه الأول، وبعدين بتبني مشروعها بنفسها من مسار الاستيراد الحقيقي. */
  await step("cold-boot-empty",8000,async()=>{
   const got=await stTimeout(js("({clips:(window.S&&S.clips)?S.clips.length:-1})"),8000,"cold");
   if(got&&got.to!==undefined)return {ok:false,err:"cold boot probe timeout"};
   const n=got.v&&got.v.clips;
   if(n===0)return {ok:true,clips:0};
   return {ok:false,err:"التطبيق فتح بمشروع موجود مش من صنع المستخدم: "+n+" كليب"};
  });
  const seedPng=path.join(dir,"selftest.png");
  try{fs.unlinkSync(seedPng)}catch(_){}
  await step("seed-media",10000,async()=>{
   /* PNG صغير جوه الكود: الاستيراد مش محتاج ffmpeg، والبوابة تفضل مستقلة عنه */
   try{fs.writeFileSync(seedPng,Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAUAAAAC0CAIAAABqhmJGAAABk0lEQVR42u3TAQkAAAzDsCm5kEu86usYBKKg0MweUCoSgIEBAwMGBgMDBgYMDBgYDAwYGDAwGBgwMGBgwMBgYMDAgIEBA4OBAQMDBgYDAwYGDAwYGAwMGBgwMGBgMDBgYMDAYGDAwICBAQODgQEDAwYGA6sABgYMDBgYDAwYGDAwYGAwMGBgwMBgYMDAgIEBA4OBAQMDBgYMDAYGDAwYGAwMGBgwMGBgMDBgYMDAgIHBwICBAQODgQEDAwYGDAwGBgwMGBgMDBgYMDBgYDAwYGDAwICBwcCAgQEDg4EBAwMGBgwMBgYMDBgYMDAYGDAwYGAwMGBgwMCAgcHAgIEBAwMGBgMDBgYMDAYGDAwYGDAwGBgwMGBgMDBgYMDAgIHBwICBAQMDBgYDAwYGDAwGBgwMGBgwMBgYMDBgYMDAYGDAwICBwcCAgQEDAwYGAwMGBgwMBlYBDAwYGDAwGBgwMGBgwMBgYMDAgIHBwICBAQMDBgYDAwYGDAwYGAwMGBgwMBgYMDBgYMDAYGDAwICBAQNDtweuzK2bHISgbQAAAABJRU5ErkJggg==","base64"))}catch(e){return {ok:false,err:String(e&&e.message||e)}}
   const b=size(seedPng);
   return {ok:b>200,file:"selftest.png",bytes:b};
  });
  await step("project-seed",40000,async()=>{
   if(!fs.existsSync(seedPng))return {ok:false,err:"ملف الميديا الاختباري ماتولّدش"};
   const b64=fs.readFileSync(seedPng).toString("base64");
   const code="(async()=>{try{const bin=atob("+JSON.stringify(b64)+");const u=new Uint8Array(bin.length);for(let i=0;i<bin.length;i++)u[i]=bin.charCodeAt(i);const f=new File([u],'selftest.png',{type:'image/png'});await importFiles([f]);const m=S.media[S.media.length-1];if(!m)return {ok:false,err:'الاستيراد ماضافش ميديا'};for(let n=0;n<4;n++)useMedia(m);return {ok:S.clips.length>=4,clips:S.clips.length,media:S.media.length}}catch(e){return {ok:false,err:String(e&&e.message||e)}}})()";
   const got=await stTimeout(js(code),40000,"seed");
   if(got&&got.to!==undefined)return {ok:false,err:"seed timeout"};
   return got.v||{ok:false,err:"no result"};
  });
  const projPath=path.join(dir,"selftest.gobymon");
  try{fs.unlinkSync(projPath)}catch(_){}
  const proj=await step("project",30000,async()=>{
   const got=await stTimeout(js("window.__gobySelfTest?"+"window.__gobySelfTest("+JSON.stringify(projPath)+"):{ok:false,err:'no hook'}"),40000,"project");
   if(got&&got.to!==undefined)return {ok:false,err:"hook did not settle"};
   const r=got.v||{ok:false,err:"no result"};
   return Object.assign({},r,{bytes:size(projPath)});
  });
  out.project=proj;
  await shot("2-project-saved");
  /* تصدير فعلي بـffmpeg اللي بيتشحن. mpeg4 مش libx264: بناء LGPL مفيهوش x264. */
  const mp4=path.join(dir,"export.mp4");
  try{fs.unlinkSync(mp4)}catch(_){}
  out.export=await step("export",30000,async()=>{
   const r=await runFF(["-y","-f","lavfi","-i","color=c=black:s=320x180:d=2","-c:v","mpeg4","-q:v","5","-movflags","+faststart",mp4],2);
   return Object.assign({},r,{file:"export.mp4",bytes:size(mp4)});
  });
  /* لو ffmpeg علّق، اقتل شجرته عشان العملية متفضلش ماسكة */
  if(!out.export||!out.export.ok){try{if(tcProc)killTree(tcProc.pid)}catch(_){}}
  /* نفس اللي تصدير MOV/MKV بيعمله: نسخ الفيديو في حاوية تانية */
  const mkv=path.join(dir,"export.mkv");
  try{fs.unlinkSync(mkv)}catch(_){}
  out.remux=await step("remux",30000,async()=>{
   if(!out.export||!out.export.ok)return {ok:false,err:"encode step failed"};
   const r=await runFF(["-y","-i",mp4,"-c:v","copy","-f","matroska",mkv],2);
   return Object.assign({},r,{file:"export.mkv",bytes:size(mkv)});
  });
  if(!out.remux||!out.remux.ok){try{if(tcProc)killTree(tcProc.pid)}catch(_){}}
  await shot("3-export-done");
 }catch(e){out.err=String(e&&e.message||e);log("fatal "+out.err)}
 clearTimeout(watchdog);
 const shas=out.steps.map(x=>x.sha1).filter(Boolean);
 out.framesDistinct=new Set(shas).size>1;
 out.ok=!!(out.project&&out.project.ok&&out.project.bytes>1000
           &&out.export&&out.export.ok&&out.export.bytes>1000
           &&out.remux&&out.remux.ok&&out.remux.bytes>1000);
 save();log("done ok="+out.ok);
 try{const bad=out.steps.filter(x=>!x.ok).map(x=>x.step+(x.err?("("+String(x.err).slice(0,60)+")"):""));log("FAILED: "+(bad.length?bad.join(" | "):"none"))}catch(_){}
 setTimeout(()=>{try{app.exit(out.ok?0:3)}catch(_){try{process.exit(out.ok?0:3)}catch(__){}}},600);
}
/* قائمة ملف: حفظ/فتح/آخر الملفات — بتتبني تاني كل ما الملفات الحديثة تتغير */
function buildMenu(){
const recent=loadRecent();
const recentItems=recent.length?recent.map(p=>({label:path.basename(p),sublabel:p,click:()=>win&&win.webContents.send("menu",{what:"projOpenPath",path:p})}))
  :[{label:"مفيش ملفات لسه",enabled:false}];
Menu.setApplicationMenu(Menu.buildFromTemplate([
  {label:"ملف",submenu:[
    {label:"فتح ملف مشروع...",accelerator:"Ctrl+Shift+O",click:()=>win&&win.webContents.send("menu","projOpen")},
    {label:"حفظ المشروع",accelerator:"Ctrl+S",click:()=>win&&win.webContents.send("menu","projSave")},
    {label:"حفظ باسم...",accelerator:"Ctrl+Shift+S",click:()=>win&&win.webContents.send("menu","projSaveAs")},
    {label:"آخر الملفات",submenu:recentItems},
    {label:"إظهار ملف المشروع في المجلد",click:()=>{try{shell.showItemInFolder(recentPath||"")}catch(e){}}},
    {type:"separator"},
    {label:"استيراد...",accelerator:"Ctrl+O",click:()=>win&&win.webContents.send("menu","import")},
    {type:"separator"},
    {label:"تصدير الفيديو",accelerator:"Ctrl+E",click:()=>win&&win.webContents.send("menu","export")},
    {type:"separator"},
    {label:"خروج",role:"quit"}]},
  {label:"تحرير",submenu:[{role:"undo"},{role:"redo"},{type:"separator"},{role:"cut"},{role:"copy"},{role:"paste"},{type:"separator"},{label:"تحديد كل عناصر التايم لاين",accelerator:"Ctrl+A",click:()=>win&&win.webContents.send("menu","selectAll")}]},
  {label:"عرض",submenu:[{role:"reload"},{role:"togglefullscreen"},{role:"zoomIn"},{role:"zoomOut"},{role:"resetZoom"},{role:"toggleDevTools"}]},
  {label:"مساعدة",submenu:[{label:"المصادر والتراخيص",click:()=>win&&win.webContents.executeJavaScript("window.showCredits&&showCredits()")},{label:"نسخة التطبيق",click:()=>dialog.showMessageBox(win,{message:"Goby mon "+app.getVersion()+"\nElectron "+process.versions.electron})}]}
]));}

/* ===== المشروع كملف على القرص =====
   البرنامج المثبّت بيحفظ المشروع كملف حقيقي المستخدم شايفه: Save / Save As / Open
   بنوافذ النظام، وآخر الملفات في القائمة. الحفظ هنا بيكتب نص المشروع زي ما هو،
   فصيغة الملف نفسها بتتقرر فوق في التطبيق (مشروع + مجلد ميديا، أو ملف واحد). */
let recentPath=null;
const recent=[];
function rememberRecent(p){
 recentPath=p;
 const i=recent.indexOf(p);if(i>=0)recent.splice(i,1);
 recent.unshift(p);if(recent.length>10)recent.length=10;
 try{fs.writeFileSync(path.join(app.getPath("userData"),"recent.json"),JSON.stringify(recent))}catch(e){}
 try{win&&win.webContents.send("proj-recent",recent)}catch(e){}
 try{buildMenu()}catch(e){}
}
function loadRecent(){
 try{const a=JSON.parse(fs.readFileSync(path.join(app.getPath("userData"),"recent.json"),"utf8"));if(Array.isArray(a))a.filter(x=>typeof x==="string").slice(0,10).forEach(x=>recent.push(x))}catch(e){}
 return recent;
}
ipcMain.handle("proj-save-as",guarded(async(e,{text,data,name})=>{
 try{
  const r=await dialog.showSaveDialog(win,{title:"حفظ المشروع",defaultPath:path.join(app.getPath("documents"),String(name||"مشروع")+".goby"),
   filters:[{name:"مشروع Goby",extensions:["goby"]},{name:"كل الملفات",extensions:["*"]}]});
  if(r.canceled||!r.filePath)return {ok:false,canceled:true};
  fs.writeFileSync(r.filePath,data?Buffer.from(data):String(text));
  rememberRecent(r.filePath);
  try{win&&win.setTitle("Goby mon — "+r.filePath)}catch(e){}
  return {ok:true,path:r.filePath};
 }catch(err){return {ok:false,err:String(err&&err.message||err)}}
}));
/* ===== الحفظ التلقائي على القرص =====
   localStorage بيفضل في الذاكرة لحد ما كروميوم يفضّيها، فإغلاق مفاجئ (انهيار،
   End Task، انقطاع كهربا) بيضيّع الشغل. هنا بنكتب نفس المشروع في ملف حقيقي
   جوّه userData، بكتابة ذرّية (tmp ثم rename) عشان الملف ميتبقاش نصه مكتوب. */
function autoFile(){return path.join(app.getPath("userData"),"autosave.gobymon")}
/* بترجّع {ok} بدل boolean: «مفيش حاجة تتكتب» (نص قصير أو مشروع تجريبي) مش
   فشل، ومينفعش يظهر للمستخدم شارة حمرا عليها. الفشل الحقيقي بس هو ok:false. */
function autoWrite(text){
 try{
  if(!text||text.length<64)return {ok:true,skipped:true,why:"short"};
  /* شبكة أمان تانية على مستوى البيانات: لو النسخة نفسها معلّمة demo، مش
     بنكتبها. القاعدة الأصلية في __gmSnapshot، ودي بتمنع أي مستدعي جديد. */
  try{const j=JSON.parse(text);if(j&&j.demo)return {ok:true,skipped:true,why:"demo"}}catch(e){}
  const f=autoFile(),tmp=f+".tmp";
  fs.writeFileSync(tmp,text);
  fs.renameSync(tmp,f);
  return {ok:true};
 }catch(e){return {ok:false,err:String(e&&e.message||e)}}
}
/* قراءة متزامنة للـpreload قبل أي سكربت في الصفحة */
ipcMain.on("gm-autosave-read",(e)=>{
 let text=null,ts=0;
 try{const f=autoFile();if(fs.existsSync(f)){text=fs.readFileSync(f,"utf8");ts=fs.statSync(f).mtimeMs}}catch(err){}
 try{e.returnValue={path:autoFile(),text,ts}}catch(err){}
});
ipcMain.handle("gm-autosave-write",(e,{text}={})=>({...autoWrite(text),path:autoFile()}));

ipcMain.handle("proj-save-to",guarded(async(e,{text,data,path:p})=>{
 try{
  if(!p)return {ok:false,err:"no path"};
  fs.writeFileSync(p,data?Buffer.from(data):String(text));
  rememberRecent(p);
  try{win&&win.setTitle("Goby mon — "+p)}catch(e){}
  return {ok:true,path:p};
 }catch(err){return {ok:false,err:String(err&&err.message||err)}}
}));
ipcMain.handle("proj-open",guarded(async()=>{
 try{
  const r=await dialog.showOpenDialog(win,{title:"فتح مشروع",properties:["openFile"],
   filters:[{name:"مشروع Goby",extensions:["goby","json"]},{name:"كل الملفات",extensions:["*"]}]});
  if(r.canceled||!r.filePaths[0])return {ok:false,canceled:true};
  const p=r.filePaths[0];
  rememberRecent(p);
  return {ok:true,path:p,text:fs.readFileSync(p,"utf8")};
 }catch(err){return {ok:false,err:String(err&&err.message||err)}}
}));
ipcMain.handle("proj-read",guarded(async(e,{path:p})=>{
 try{const buf=fs.readFileSync(p);return {ok:true,path:p,text:buf.toString("utf8"),data:buf}}catch(err){return {ok:false,err:String(err&&err.message||err)}}
}));
ipcMain.handle("proj-recent",guarded(async()=>{
 const list=loadRecent();
 return {ok:true,items:list.map(p=>({path:p,name:path.basename(p),exists:fs.existsSync(p)})),current:recentPath};
}));
ipcMain.handle("proj-reveal",guarded(async(e,{path:p})=>{
 try{const t=p||recentPath;if(!t)return {ok:false,err:"no file"};shell.showItemInFolder(t);return {ok:true}}catch(err){return {ok:false,err:String(err)}}
}));
/* مجلد الميديا اللي بيعيش جنب ملف المشروع */
ipcMain.handle("proj-media-dir",guarded(async(e,{path:p})=>{
 try{
  const dir=p.replace(/\.[^.\\/]+$/,"")+".media";
  fs.mkdirSync(dir,{recursive:true});
  return {ok:true,dir};
 }catch(err){return {ok:false,err:String(err&&err.message||err)}}
}));
ipcMain.handle("proj-export-dir",guarded(async()=>{
 try{
  const d=path.join(app.getPath("documents"),"Goby mon","projects");
  fs.mkdirSync(d,{recursive:true});
  return {ok:true,dir:d};
 }catch(err){return {ok:false,err:String(err&&err.message||err)}}
}));
ipcMain.handle("proj-media-write",guarded(async(e,{dir,name,data})=>{
 try{
  fs.mkdirSync(dir,{recursive:true});
  const f=path.join(dir,String(name).replace(/[^\w.-]+/g,"_"));
  fs.writeFileSync(f,Buffer.from(data));
  return {ok:true,path:f};
 }catch(err){return {ok:false,err:String(err&&err.message||err)}}
}));
ipcMain.handle("proj-media-read",guarded(async(e,{path:p})=>{
 try{return {ok:true,data:fs.readFileSync(p)}}catch(err){return {ok:false,err:String(err&&err.message||err)}}
}));

ipcMain.handle("save-file",guarded(async(e,{name,data})=>{
  const r=await dialog.showSaveDialog(win,{defaultPath:path.join(app.getPath("videos"),name)});
  if(r.canceled||!r.filePath)return {ok:false};
  const _buf=Buffer.from(data instanceof Uint8Array?data:new Uint8Array(data));fs.writeFileSync(r.filePath,_buf);let _sz=0;try{_sz=fs.statSync(r.filePath).size}catch(_){}return {ok:true,path:r.filePath,bytes:_sz};
}));
ipcMain.handle("pick-files",guarded(async()=>{
  const r=await dialog.showOpenDialog(win,{properties:["openFile","multiSelections"],filters:[{name:"ميديا",extensions:["mp4","mov","mkv","avi","webm","mp3","wav","m4a","png","jpg","jpeg","gif","webp","srt"]}]});
  if(!r.canceled)(r.filePaths||[]).forEach(p=>picked.add(p));
  return r.canceled?[]:r.filePaths;
}));
ipcMain.handle("pick-font-folder",async()=>{
  const r=await dialog.showOpenDialog(win,{properties:["openDirectory"]});
  if(r.canceled||!r.filePaths[0])return {fonts:[]};
  const dir=r.filePaths[0],out=[];
  const walk=(d,depth)=>{if(depth>2)return;for(const f of fs.readdirSync(d)){const p=path.join(d,f);let st;try{st=fs.statSync(p)}catch(e){continue}
    if(st.isDirectory())walk(p,depth+1);
    else if(/\.(ttf|otf|woff2?)$/i.test(f)){try{out.push({name:path.basename(f).replace(/\.[^.]+$/,""),data:fs.readFileSync(p)})}catch(e){}}}};
  walk(dir,0);
  return {fonts:out};
});
/* ===== قياسات حقيقية للأداء (كرت الشاشة / الذاكرة / قرص العمل) ===== */
/* ===== إعدادات الأداء على القرص =====
   حد الرام والمساحة المحجوزة كانوا بيتعرضوا في الإعدادات ومش بيتحفظوا خالص
   (الشاشة كانت بترجع للافتراضي ١٠٢٤ كل مرة). الملف ده هو المصدر الوحيد:
   بنكتبه ذريًا (tmp + rename) وبنحتفظ بنسخة .bak من اللي قبله. */
function perfSetFile(){ return path.join(app.getPath("userData"),"perf-settings.json") }
function perfSetRead(){ try{ const j=JSON.parse(fs.readFileSync(perfSetFile(),"utf8")); return (j&&typeof j==="object")?j:{} }catch(e){ return {} } }
ipcMain.on("perf-settings-read",(e)=>{ try{ e.returnValue=perfSetRead() }catch(_){ e.returnValue={} } });
ipcMain.handle("perf-settings-path",async()=>perfSetFile());
ipcMain.handle("perf-settings-write",async(e,o)=>{
  try{
    if(!fromApp(e))return {ok:false,err:"blocked"};
    const f=perfSetFile(); const tmp=f+".tmp";
    fs.mkdirSync(path.dirname(f),{recursive:true});
    fs.writeFileSync(tmp,JSON.stringify(o||{},null,1),"utf8");
    try{ fs.copyFileSync(f,f+".bak") }catch(_){}
    fs.renameSync(tmp,f);
    return {ok:true,path:f};
  }catch(err){ return {ok:false,err:String(err&&err.message||err)} }
});
ipcMain.handle("perf-gpu",async()=>{
 const out={feature:null,devices:[]};
 try{out.feature=app.getGPUFeatureStatus()}catch(e){}
 try{const i=await app.getGPUInfo("basic");out.devices=((i&&i.gpuDevice)||[]).map(d=>({vendorId:d.vendorId||"",deviceString:d.deviceString||"",driverVersion:d.driverVersion||""}))}catch(e){}
 return out;
});
ipcMain.handle("perf-mem",async()=>{try{const m=process.getSystemMemoryInfo();return {total:m.total,free:m.free,swapTotal:m.swapTotal,swapFree:m.swapFree}}catch(e){return {total:0,free:0}}});
ipcMain.handle("scratch-pick",async()=>{try{const r=await dialog.showOpenDialog(win,{properties:["openDirectory","createDirectory"]});if(r.canceled||!r.filePaths[0])return {ok:false};return {ok:true,dir:r.filePaths[0]}}catch(e){return {ok:false,err:String(e&&e.message||e)}}});
const SCR_PRE="goby-autosave-";
function scrList(dir){try{return fs.readdirSync(dir).filter(f=>f.indexOf(SCR_PRE)===0).map(f=>{let sz=0;try{sz=fs.statSync(path.join(dir,f)).size}catch(e){}return {f,sz}})}catch(e){return []}}
ipcMain.handle("scratch-info",async(e,dir)=>{
 try{
  const st=fs.statSync(dir);if(!st.isDirectory())return {ok:false,err:"مش مجلد"};
  let free=0,total=0;
  try{const s=fs.statfsSync?fs.statfsSync(dir):null;if(s){free=s.bavail*s.bsize;total=s.blocks*s.bsize}}catch(e){}
  const L=scrList(dir);let bytes=0;L.forEach(x=>{bytes+=x.sz});
  return {ok:true,files:L.length,bytes:bytes,free:free,total:total};
 }catch(e){return {ok:false,err:String(e&&e.message||e)}}
});
ipcMain.handle("scratch-write",async(e,o)=>{
 try{
  o=o||{};const dir=String(o.dir||"");if(!dir)return {ok:false,err:"مفيش مجلد"};
  const name=String(o.name||"").replace(/[^A-Za-z0-9._-]/g,"");if(name.indexOf(SCR_PRE)!==0)return {ok:false,err:"اسم غير مسموح"};
  const reserve=Math.max(0,+o.reserve||0);
  const L=scrList(dir);let bytes=0;L.forEach(x=>{bytes+=x.sz});
  L.sort((a,b)=>(a.f<b.f?-1:1));
  while(reserve&&bytes>reserve&&L.length){const x=L.shift();try{fs.unlinkSync(path.join(dir,x.f));bytes-=x.sz}catch(e){break}}
  fs.writeFileSync(path.join(dir,name),String(o.text||""),"utf8");
  return {ok:true,path:path.join(dir,name),size:fs.statSync(path.join(dir,name)).size};
 }catch(e){return {ok:false,err:String(e&&e.message||e)}}
});
ipcMain.handle("scratch-purge",async(e,dir)=>{
 let n=0;try{for(const x of scrList(dir)){try{fs.unlinkSync(path.join(dir,x.f));n++}catch(e){}}}catch(e){}
 return {ok:true,removed:n};
});
ipcMain.handle("open-external",guarded(async(e,u)=>{try{const url=String(u||"");if(!/^https?:\/\//i.test(url))return {ok:false};await shell.openExternal(url);return {ok:true}}catch(err){return {ok:false,err:String(err)}}}));
ipcMain.handle("read-file",guarded(async(e,p)=>{
 try{
  const fp=path.resolve(String(p||""));
  const okInside=fp.startsWith(APP_ROOT+path.sep)||fp===APP_ROOT;
  /* الملفات اللي جوه مجلد البرنامج بس، أو اللي المستخدم اختارها بنفسه من نافذة الحوار */
  if(!okInside&&!picked.has(fp)){logLine("read-file-blocked",{p:fp});return null}
  return fs.readFileSync(fp);
 }catch(err){return null}
}));

/* ===== VoiceStudio: الطلبات بتخرج من هنا مش من الصفحة (سيرفرهم بيعمل CORS-block للمتصفح) ===== */
/* الموديولات دي بتشغّل خدمة بايثون؛ بنحمّلها أول استخدام بدل الإقلاع */
let ttsSvc=null,ttsTried=false;
function ttsGet(){if(ttsTried)return ttsSvc;ttsTried=true;try{ttsSvc=require("./tts")}catch(e){try{console.error("tts: module missing ->",String(e&&e.message||e))}catch(_){}}return ttsSvc}
ipcMain.handle("tts-start",async()=>{const t=ttsGet();return t?t.start():{ok:false,state:"failed",detail:"tts module missing"}});
ipcMain.handle("tts-status",async()=>{const t=ttsGet();return t?t.status():{state:"failed",detail:"tts module missing"}});
ipcMain.handle("tts-stop",async()=>{try{const t=ttsGet();t&&t.stop()}catch(e){}return true});
app.on("will-quit",()=>{try{ttsSvc&&ttsSvc.stop()}catch(e){}});
let vs=null,vsTried=false;
function vsGet(){if(vsTried)return vs;vsTried=true;try{vs=require("./voicestudio")}catch(e){try{console.error("voicestudio: module missing ->",String(e&&e.message||e))}catch(_){}}return vs}
const VS_MISSING={ok:false,err:"voicestudio module missing"};
ipcMain.handle("vs-status",async()=>{const vs=vsGet();if(!vs)return Object.assign({status:null},VS_MISSING);try{return {ok:true,status:await vs.probe(false)}}catch(e){return {ok:false,err:String(e&&e.message||e)}}});
ipcMain.handle("vs-voices",async()=>{const vs=vsGet();if(!vs)return Object.assign({voices:[]},VS_MISSING);try{return await vs.voices()}catch(e){return {ok:false,voices:[],detail:String(e&&e.message||e)}}});
ipcMain.handle("vs-speak",async(e,o)=>{const vs=vsGet();if(!vs)return Object.assign({},VS_MISSING);try{return await vs.speak(o||{})}catch(e){return {ok:false,detail:String(e&&e.message||e)}}});

/* ===== التعليق الصوتي: توليد صوت مجاني بدون مفتاح (مترجم جوجل) =====
   الطلب بيخرج من الـmain لأن الخدمة مش بتبعت CORS، فالصفحة مش تقدر تقرا الرد. */
try{require("./narration-main").wire(ipcMain,guarded,logLine)}catch(e){try{console.error("narration-main:",String(e&&e.message||e))}catch(_){}}
