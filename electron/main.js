const {app,BrowserWindow,Menu,dialog,ipcMain,session,shell}=require("electron");
let autoUpdater=null;try{({autoUpdater}=require("electron-updater"))}catch(e){}
const path=require("path"),fs=require("fs");
let win=null;
const APP_ROOT=path.join(__dirname,"app");
const picked=new Set();                 /* مسارات اختارها المستخدم بنفسه من نوافذ الحوار */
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
  win=new BrowserWindow({width:1440,height:900,minWidth:1024,minHeight:680,backgroundColor:"#0b0e14",title:"Goby mon",frame:false,
    webPreferences:{preload:path.join(__dirname,"preload.js"),contextIsolation:true,nodeIntegration:false,webSecurity:true,spellcheck:false}});
  win.loadFile(path.join(__dirname,"app","index.html"));
  win.webContents.setWindowOpenHandler(({url})=>{try{if(/^https?:/i.test(url))shell.openExternal(url)}catch(e){}return {action:"deny"}});
  win.on("closed",()=>{win=null});
}
app.whenReady().then(()=>{
  session.defaultSession.setPermissionRequestHandler((wc,permission,cb)=>{
    if(["local-fonts","font-access","clipboard-read","media"].includes(permission))return cb(true);
    cb(false);
  });
  Menu.setApplicationMenu(Menu.buildFromTemplate([
    {label:"ملف",submenu:[
      {label:"استيراد...",accelerator:"Ctrl+O",click:()=>win&&win.webContents.send("menu","import")},
      {type:"separator"},
      {label:"تصدير الفيديو",accelerator:"Ctrl+E",click:()=>win&&win.webContents.send("menu","export")},
      {type:"separator"},
      {label:"خروج",role:"quit"}]},
    {label:"تحرير",submenu:[{role:"undo"},{role:"redo"},{type:"separator"},{role:"cut"},{role:"copy"},{role:"paste"},{type:"separator"},{label:"تحديد كل عناصر التايم لاين",accelerator:"Ctrl+A",click:()=>win&&win.webContents.send("menu","selectAll")}]},
    {label:"عرض",submenu:[{role:"reload"},{role:"togglefullscreen"},{role:"zoomIn"},{role:"zoomOut"},{role:"resetZoom"},{role:"toggleDevTools"}]},
    {label:"مساعدة",submenu:[{label:"المصادر والتراخيص",click:()=>win&&win.webContents.executeJavaScript("window.showCredits&&showCredits()")},{label:"نسخة التطبيق",click:()=>dialog.showMessageBox(win,{message:"Goby mon "+app.getVersion()+"\nElectron "+process.versions.electron})}]}
  ]));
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
    autoUpdater.on("error",()=>{});
    setTimeout(()=>{autoUpdater.checkForUpdates().catch(()=>{})},8000);
  }
});
app.on("window-all-closed",()=>{if(process.platform!=="darwin")app.quit()});
app.on("activate",()=>{if(!win)createWin()});
ipcMain.handle("win-min",()=>{try{win&&win.minimize()}catch(e){}return true});
ipcMain.handle("win-max",()=>{try{if(win){win.isMaximized()?win.unmaximize():win.maximize()}}catch(e){}return true});
ipcMain.handle("win-close",()=>{try{win&&win.close()}catch(e){}return true});
ipcMain.handle("upd-check",async()=>{try{if(autoUpdater)await autoUpdater.checkForUpdates()}catch(e){}return true});
ipcMain.handle("upd-restart",async()=>{try{if(autoUpdater)autoUpdater.quitAndInstall()}catch(e){}return true});
ipcMain.handle("save-file",guarded(async(e,{name,data})=>{
  const r=await dialog.showSaveDialog(win,{defaultPath:path.join(app.getPath("videos"),name)});
  if(r.canceled||!r.filePath)return {ok:false};
  fs.writeFileSync(r.filePath,Buffer.from(data));return {ok:true,path:r.filePath};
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
