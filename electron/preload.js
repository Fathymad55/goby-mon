const {contextBridge,ipcRenderer}=require("electron");
contextBridge.exposeInMainWorld("montageNative",{
  platform:process.platform,
  versions:{electron:process.versions.electron,chrome:process.versions.chrome},
  saveBlob:(name,buf)=>ipcRenderer.invoke("save-file",{name,data:Buffer.from(buf)}),
  pickFiles:()=>ipcRenderer.invoke("pick-files"),
  readFile:(p)=>ipcRenderer.invoke("read-file",p),
  pickFontFolder:()=>ipcRenderer.invoke("pick-font-folder"),
  transcode:null,
  openExternal:(u)=>ipcRenderer.invoke("open-external",u),
  voiceStudio:{
    status:()=>ipcRenderer.invoke("vs-status"),
    voices:()=>ipcRenderer.invoke("vs-voices"),
    speak:(o)=>ipcRenderer.invoke("vs-speak",o)
  },
  onMenu:(cb)=>{try{ipcRenderer.on("menu",(e,what)=>cb(what))}catch(e){}}
});
