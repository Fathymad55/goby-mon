/* VoiceStudio client — يعيش في الـ main process مش في الصفحة.
   السبب: سيرفر VoiceStudio بيعمل CORS-block لأي طلب جاي من origin بتاع المتصفح،
   وبيعدّي الطلبات اللي ملهاش Origin header. طلبات Node من الـ main ملهاش Origin. */
const http=require("http"),https=require("https"),fs=require("fs"),path=require("path"),{spawn}=require("child_process");

const PORT_DEFAULT=3900, CACHE_MS=30000, PROBE_MS=1500, SPEAK_MS=180000, BOOT_POLL_MS=8000;

let cache={at:0,val:null};

function backendJsonPort(){
  try{
    const base=process.env.APPDATA||process.env.XDG_CONFIG_HOME||path.join(require("os").homedir(),".config");
    const f=path.join(base,"VoiceStudio","backend.json");
    if(!fs.existsSync(f))return null;
    const j=JSON.parse(fs.readFileSync(f,"utf8"));
    const p=+(j.port||j.httpPort||j.apiPort||(j.url&&(j.url.match(/:(\d+)/)||[])[1])||0);
    return p>0&&p<65536?p:null;
  }catch(e){return null}
}

function req(port,method,p,body,timeout){
  return new Promise(res=>{
    const data=body==null?null:Buffer.from(JSON.stringify(body));
    const r=http.request({host:"127.0.0.1",port,method,path:p,timeout,
      headers:Object.assign({"Accept":"application/json"},data?{"Content-Type":"application/json","Content-Length":data.length}:{})},s=>{
      const ch=[];s.on("data",d=>ch.push(d));s.on("end",()=>res({status:s.statusCode,headers:s.headers,body:Buffer.concat(ch)}));
    });
    r.on("timeout",()=>{r.destroy(new Error("timeout"))});
    r.on("error",e=>res({error:String(e.message||e)}));
    if(data)r.write(data);
    r.end();
  });
}
const json=r=>{try{return JSON.parse(r.body.toString("utf8"))}catch(e){return null}};

/* الهوية: لازم السيرفر يثبت إنه VoiceStudio، مش أي حاجة ساكنة على البورت */
async function identify(port){
  const w=await req(port,"GET","/.well-known/voicestudio-speech",null,PROBE_MS);
  if(w.error||w.status!==200)return {ok:false,why:w.error||("well-known "+w.status)};
  const hdr=w.headers["x-omnivoice-backend"];
  if(!hdr)return {ok:false,why:"well-known answered without x-omnivoice-backend"};
  const meta=json(w)||{};
  const h=await req(port,"GET","/health",null,PROBE_MS);
  const health=h.error?null:(json(h)||{});
  return {ok:true,backend:String(hdr),version:(meta.version||(health&&health.version)||null),engine:(meta.engine||(health&&health.engine)||null),port};
}

function launch(){
  try{
    const exe=process.platform==="win32"?"voicestudio.exe":"voicestudio";
    const c=spawn(exe,["--voicestudio-background"],{detached:true,stdio:"ignore",windowsHide:true});
    c.on("error",()=>{});c.unref();return true;
  }catch(e){return false}
}

async function probe(fresh){
  if(!fresh&&cache.val&&Date.now()-cache.at<CACHE_MS)return cache.val;
  const tried=[];
  const ports=[];
  const bj=backendJsonPort();if(bj)ports.push(bj);
  if(!ports.includes(PORT_DEFAULT))ports.push(PORT_DEFAULT);
  for(const p of ports){
    const id=await identify(p);
    if(id.ok){const v={state:"ready",port:p,version:id.version,engine:id.engine,backend:id.backend,checked:Date.now()};cache={at:Date.now(),val:v};return v}
    tried.push(p+": "+id.why);
  }
  const launched=launch();
  const until=Date.now()+BOOT_POLL_MS;
  while(Date.now()<until){
    await new Promise(r=>setTimeout(r,600));
    for(const p of ports){
      const id=await identify(p);
      if(id.ok){const v={state:"ready",port:p,version:id.version,engine:id.engine,backend:id.backend,checked:Date.now(),started:true};cache={at:Date.now(),val:v};return v}
    }
  }
  const v={state:launched?"starting":"not-installed",tried,checked:Date.now(),
    detail:launched?"السيرفر اتبعت له تشغيل بس مردّش على /health لسه":"مفيش VoiceStudio سامع على 3900 ومفيش تشغيل"};
  cache={at:Date.now(),val:v};return v;
}

async function voices(){
  const st=await probe(false);
  if(st.state!=="ready")return {ok:false,state:st.state,voices:[]};
  for(const p of ["/v1/audio/voices","/v1/audio/voice"]){
    const r=await req(st.port,"GET",p,null,3000);
    if(r.error||r.status!==200)continue;
    const j=json(r),list=Array.isArray(j)?j:(j&&(j.voices||j.data))||[];
    if(Array.isArray(list)&&list.length)return {ok:true,path:p,voices:list.map(v=>typeof v==="string"?v:(v.id||v.name||v.voice))};
  }
  return {ok:false,state:"ready",voices:[],detail:"مفيش رد من endpoints الأصوات"};
}

async function speak({input,voice,speed,language}){
  const st=await probe(false);
  if(st.state!=="ready")return {ok:false,state:st.state,detail:st.detail};
  const body={input:String(input||""),voice:voice||undefined,language:language||"arz",response_format:"wav"};
  if(speed!=null)body.speed=+speed;
  const r=await req(st.port,"POST","/v1/audio/speech",body,SPEAK_MS);
  if(r.error)return {ok:false,state:"ready",detail:r.error};
  if(r.status!==200)return {ok:false,state:"ready",detail:"HTTP "+r.status+" "+(json(r)?"":r.body.toString("utf8").slice(0,200))};
  const b=r.body;
  if(!(b.length>44&&b.toString("ascii",0,4)==="RIFF"))return {ok:false,state:"ready",detail:"الرد مش WAV ("+b.length+" بايت)"};
  return {ok:true,wav:b,bytes:b.length,seconds:wavSeconds(b),port:st.port};
}

function wavSeconds(b){
  try{
    let o=12;
    while(o+8<=b.length){
      const id=b.toString("ascii",o,o+4),sz=b.readUInt32LE(o+4);
      if(id==="fmt "){const br=b.readUInt32LE(o+8+8);if(br>0)return +(b.length-44)/br}
      if(id==="data")return null;
      o+=8+sz+(sz%2);
    }
  }catch(e){}
  return null;
}

module.exports={probe,voices,speak,identify,backendJsonPort,clearCache:()=>{cache={at:0,val:null}}};
