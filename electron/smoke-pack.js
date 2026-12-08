/* فحص حزمة الـasar المنشورة: كل موديول نسبي بيطلبه main.js أو preload.js لازم يكون جوه الحزمة.
   الاستخدام: node smoke-pack.js <path-to-app.asar>
   بيرجع 1 لو فيه موديول ناقص (زي كراش voicestudio في 0.99.109). */
const fs = require("fs");

function readAsar(p) {
  const size = fs.statSync(p).size;
  const fd = fs.openSync(p, "r");
  const head = Buffer.alloc(Math.min(size, 1 << 21));
  fs.readSync(fd, head, 0, head.length, 0);
  const start = head.indexOf('{"files":');
  if (start < 0) throw new Error("asar header not found");
  let depth = 0, end = -1, inStr = false, esc = false;
  for (let i = start; i < head.length; i++) {
    const c = head[i];
    if (inStr) {
      if (esc) esc = false;
      else if (c === 92) esc = true;
      else if (c === 34) inStr = false;
      continue;
    }
    if (c === 34) inStr = true;
    else if (c === 123) depth++;
    else if (c === 125) { depth--; if (depth === 0) { end = i; break; } }
  }
  if (end < 0) throw new Error("asar header truncated");
  const header = JSON.parse(head.slice(start, end + 1).toString("utf8"));
  const base = 8 + head.readUInt32LE(4);
  const files = new Map();
  (function walk(node, path) {
    for (const k of Object.keys(node)) {
      const v = node[k], pp = path ? path + "/" + k : k;
      if (v.files) walk(v.files, pp);
      else files.set(pp, { size: v.size || 0, offset: Number(v.offset || 0) });
    }
  })(header.files, "");
  return { fd, base, files };
}

function readFileFrom(a, key) {
  const e = a.files.get(key);
  if (!e) return null;
  const buf = Buffer.alloc(e.size);
  fs.readSync(a.fd, buf, 0, e.size, a.base + e.offset);
  return buf;
}

function resolveRel(fromDir, rel) {
  const parts = (fromDir ? fromDir.split("/") : []).concat(rel.split("/"));
  const out = [];
  for (const p of parts) {
    if (!p || p === ".") continue;
    if (p === "..") out.pop();
    else out.push(p);
  }
  return out.join("/");
}

const asarPath = process.argv[2];
if (!asarPath) { console.error("usage: node smoke-pack.js <app.asar>"); process.exit(2); }
const a = readAsar(asarPath);
console.log("asar:", asarPath, "| entries:", a.files.size);

const entries = ["main.js", "preload.js"].filter((k) => a.files.has(k));
if (!entries.length) { console.error("FAIL: main.js is not inside the asar"); process.exit(1); }

const missing = [];
for (const entry of entries) {
  const src = readFileFrom(a, entry).toString("utf8");
  const dir = entry.includes("/") ? entry.slice(0, entry.lastIndexOf("/")) : "";
  const re = /require\(\s*["'](\.[^"']+)["']\s*\)/g;
  let m;
  while ((m = re.exec(src))) {
    const target = resolveRel(dir, m[1]);
    const ok = a.files.has(target) || a.files.has(target + ".js") || a.files.has(target + ".json") || a.files.has(target + "/index.js");
    if (!ok) missing.push(entry + " -> " + m[1] + " (" + target + ")");
  }
  console.log(entry, "scanned,", a.files.has("voicestudio.js") ? "voicestudio.js present" : "voicestudio.js absent");
}

if (missing.length) {
  for (const x of missing) console.error("MISSING module:", x);
  console.error("FAIL: packaged app is missing required modules");
  process.exit(1);
}
console.log("OK: every relative require in main.js/preload.js resolves inside the asar");
