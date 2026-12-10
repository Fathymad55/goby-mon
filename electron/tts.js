/* tts.js — سايدكار خدمة الصوت (Supertonic-3، ONNX على المعالج) جنب الـmain process.
   الخدمة بتشتغل على 127.0.0.1:3901 وبتتقفل مع البرنامج. بايثون: النسخة المرفقة resources/tts-python لو موجودة، وإلا python/py من النظام. */
const {spawn}=require("child_process"),path=require("path"),fs=require("fs"),http=require("http");
const PORT=3901;
let proc=null,st={state:"idle",detail:"",log:""};
function resBase(){try{const {app}=require("electron");if(app.isPackaged)return process.resourcesPath}catch(e){}return path.join(__dirname)}
function paths(){
  const base=resBase();
  const svc=fs.existsSync(path.join(base,"tts-service"))?path.join(base,"tts-service"):path.join(__dirname,"tts-service");
  const bundled=path.join(base,"tts-python","python.exe");
  return {svc,py:fs.existsSync(bundled)?bundled:null};
}
function ping(ms){return new Promise(res=>{const r=http.get({host:"127.0.0.1",port:PORT,path:"/health",timeout:ms||1200},s=>{s.resume();res(s.statusCode===200)});r.on("timeout",()=>{r.destroy();res(false)});r.on("error",()=>res(false))})}
function pushLog(b){const t=String(b).replace(/\r/g,"\n").split("\n").map(x=>x.trim()).filter(Boolean).pop();if(t)st.log=t.slice(0,160)}
async function start(){
  if(await ping())return {ok:true,state:"ready"};
  if(proc)return {ok:true,state:st.state};
  const {svc,py}=paths();
  if(!fs.existsSync(path.join(svc,"server.py"))){st={state:"failed",detail:"ملفات الخدمة ناقصة",log:""};return {ok:false,state:"failed",detail:st.detail}}
  const cmds=py?[[py,[]]]:[["python",[]],["py",["-3"]]];
  for(const [c,pre] of cmds){
    const ok=await new Promise(res=>{
      let p;try{p=spawn(c,pre.concat(["server.py","--host","127.0.0.1","--port",String(PORT)]),{cwd:svc,windowsHide:true,env:Object.assign({},process.env,{PYTHONUNBUFFERED:"1",PYTHONUTF8:"1"})})}catch(e){return res(false)}
      let settled=false;const done=v=>{if(!settled){settled=true;res(v)}};
      p.on("error",()=>done(false));
      p.stdout.on("data",pushLog);p.stderr.on("data",pushLog);
      p.on("exit",code=>{if(proc===p){proc=null;if(st.state!=="ready")st={state:"failed",detail:"الخدمة وقفت (كود "+code+") "+st.log,log:st.log}}done(false)});
      setTimeout(()=>{if(!p.killed&&p.exitCode===null){proc=p;st={state:"starting",detail:"",log:st.log};done(true)}},1500);
    });
    if(ok)return {ok:true,state:"starting"};
  }
  st={state:"failed",detail:py?"بايثون المرفق مش شغال":"مفيش Python على الجهاز",log:""};
  return {ok:false,state:"failed",detail:st.detail};
}
async function status(){const up=await ping();if(up)st.state="ready";return Object.assign({port:PORT},st)}
function stop(){try{if(proc){proc.kill();proc=null}}catch(e){}st={state:"idle",detail:"",log:""}}
module.exports={start,status,stop,PORT};
