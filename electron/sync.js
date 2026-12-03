const fs=require("fs"),path=require("path");
const src=path.join(__dirname,"..","dist"),dst=path.join(__dirname,"app");
if(!fs.existsSync(src)){console.log("no ../dist - using existing app/ folder");process.exit(0)}
fs.rmSync(dst,{recursive:true,force:true});fs.mkdirSync(dst,{recursive:true});
let n=0;
function copyTree(from,to){
  const st=fs.statSync(from);
  if(st.isDirectory()){
    fs.mkdirSync(to,{recursive:true});
    for(const f of fs.readdirSync(from))copyTree(path.join(from,f),path.join(to,f));
  }else{
    fs.mkdirSync(path.dirname(to),{recursive:true});
    fs.copyFileSync(from,to);n++;
  }
}
const keep=new Set(["index.html","sw.js","version.json","manifest.json","_headers","icon-192.png","icon-512.png"]);
for(const f of fs.readdirSync(src)){
  if(!keep.has(f))continue;
  const s=path.join(src,f);if(!fs.statSync(s).isFile())continue;
  fs.copyFileSync(s,path.join(dst,f));n++;
}
const sub=path.join(src,"vendor");
if(fs.existsSync(sub))copyTree(sub,path.join(dst,"vendor"));
console.log("copied",n,"files to electron/app");
