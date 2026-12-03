const fs=require("fs"),path=require("path");
const src=path.join(__dirname,"..","dist"),dst=path.join(__dirname,"app");
if(!fs.existsSync(src)){console.log("no ../dist - using existing app/ folder");process.exit(0)}
fs.rmSync(dst,{recursive:true,force:true});fs.mkdirSync(dst,{recursive:true});
let n=0;
const keep=new Set(["index.html","sw.js","version.json","manifest.json","_headers","icon-192.png","icon-512.png"]);
for(const f of fs.readdirSync(src)){
  if(!keep.has(f))continue;
  const s=path.join(src,f);if(!fs.statSync(s).isFile())continue;
  fs.copyFileSync(s,path.join(dst,f));n++;
}
const sub=path.join(src,"vendor");
if(fs.existsSync(sub)){fs.mkdirSync(path.join(dst,"vendor"),{recursive:true});for(const f of fs.readdirSync(sub)){fs.copyFileSync(path.join(sub,f),path.join(dst,"vendor",f));n++}}
console.log("copied",n,"files to electron/app");
