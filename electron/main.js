const {app,BrowserWindow,Menu,dialog,ipcMain,session,shell}=require("electron");
let autoUpdater=null;try{({autoUpdater}=require("electron-updater"))}catch(e){}
const path=require("path"),fs=require("fs");
let win=null;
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
  if(autoUpdater&&app.isPackaged){
    autoUpdater.autoDownload=true;autoUpdater.autoInstallOnAppQuit=true;
    const sendU=st=>{try{if(win&&!win.isDestroyed())win.webContents.send("upd-state",st)}catch(e){}};
    autoUpdater.on("checking-for-update",()=>sendU({state:"checking"}));
    autoUpdater.on("update-available",i=>sendU({state:"downloading",version:i&&i.version,percent:0}));
    autoUpdater.on("download-progress",pr=>sendU({state:"downloading",percent:Math.round((pr&&pr.percent)||0)}));
    autoUpdater.on("update-not-available",()=>sendU({state:"current",version:app.getVersion()}));
    autoUpdater.on("update-downloaded",i=>sendU({state:"ready",version:i&&i.version}));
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
ipcMain.handle("save-file",async(e,{name,data})=>{
  const r=await dialog.showSaveDialog(win,{defaultPath:path.join(app.getPath("videos"),name)});
  if(r.canceled||!r.filePath)return {ok:false};
  fs.writeFileSync(r.filePath,Buffer.from(data));return {ok:true,path:r.filePath};
});
ipcMain.handle("pick-files",async()=>{
  const r=await dialog.showOpenDialog(win,{properties:["openFile","multiSelections"],filters:[{name:"ميديا",extensions:["mp4","mov","mkv","avi","webm","mp3","wav","m4a","png","jpg","jpeg","gif","webp","srt"]}]});
  return r.canceled?[]:r.filePaths;
});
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
ipcMain.handle("open-external",async(e,u)=>{try{const url=String(u||"");if(!/^https?:\/\//i.test(url))return {ok:false};await shell.openExternal(url);return {ok:true}}catch(err){return {ok:false,err:String(err)}}});
ipcMain.handle("read-file",async(e,p)=>{try{return fs.readFileSync(p)}catch(err){return null}});

/* ===== VoiceStudio: الطلبات بتخرج من هنا مش من الصفحة (سيرفرهم بيعمل CORS-block للمتصفح) ===== */
let vs=null;try{vs=require("./voicestudio")}catch(e){try{console.error("voicestudio: module missing ->",String(e&&e.message||e))}catch(_){}}
const VS_MISSING={ok:false,err:"voicestudio module missing"};
ipcMain.handle("vs-status",async()=>{if(!vs)return Object.assign({status:null},VS_MISSING);try{return {ok:true,status:await vs.probe(false)}}catch(e){return {ok:false,err:String(e&&e.message||e)}}});
ipcMain.handle("vs-voices",async()=>{if(!vs)return Object.assign({voices:[]},VS_MISSING);try{return await vs.voices()}catch(e){return {ok:false,voices:[],detail:String(e&&e.message||e)}}});
ipcMain.handle("vs-speak",async(e,o)=>{if(!vs)return Object.assign({},VS_MISSING);try{return await vs.speak(o||{})}catch(e){return {ok:false,detail:String(e&&e.message||e)}}});
