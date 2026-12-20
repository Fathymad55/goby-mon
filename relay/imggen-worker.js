/* relay/imggen-worker.js - image generation relay (Cloudflare Worker).
   POST {prompt, style, width, height, steps, model} -> {image, w, h, model}
   square 1024: flux-1-schnell. otherwise SDXL models that accept width/height.
   returns the REAL pixel size read from the PNG/JPEG header. no API token:
   uses the Workers AI binding ([ai] binding = "AI"). */

const M_SQUARE = "@cf/black-forest-labs/flux-1-schnell";
const M_ANY = ["@cf/leonardo/phoenix-1.0", "@cf/leonardo/lucid-origin"];
const STYLES = { photo: "photorealistic, natural light, sharp focus", illustration: "digital illustration, clean lines, rich colors", cartoon: "cartoon style, bold outlines, flat colors", "3d": "3d render, soft studio lighting, high detail", anime: "anime style, cel shading", minimal: "minimalist, lots of negative space, simple shapes" };
const ORIGINS = ["https://fathymad55.github.io", "http://localhost:8127", "http://127.0.0.1:8127"];

function cors(o) {
  const ok = ORIGINS.indexOf(o) >= 0;
  return { "Access-Control-Allow-Origin": ok ? o : ORIGINS[0], "Access-Control-Allow-Methods": "POST,OPTIONS", "Access-Control-Allow-Headers": "content-type,authorization", "Access-Control-Max-Age": "86400", Vary: "Origin" };
}
function json(o, s, h) { return new Response(JSON.stringify(o), { status: s, headers: Object.assign({ "Content-Type": "application/json" }, h || {}) }); }
function num(v, lo, hi, d) { const n = Math.round(Number(v)); return isFinite(n) ? Math.max(lo, Math.min(hi, n)) : d; }

function b64(buf) {
  const u = new Uint8Array(buf); let s = "", C = 0x8000;
  for (let i = 0; i < u.length; i += C) s += String.fromCharCode.apply(null, u.subarray(i, i + C));
  return btoa(s);
}
function dims(bin) {
  if (bin.charCodeAt(0) === 0x89 && bin.charCodeAt(1) === 0x50) {
    const w = (bin.charCodeAt(16) << 24) | (bin.charCodeAt(17) << 16) | (bin.charCodeAt(18) << 8) | bin.charCodeAt(19);
    const h = (bin.charCodeAt(20) << 24) | (bin.charCodeAt(21) << 16) | (bin.charCodeAt(22) << 8) | bin.charCodeAt(23);
    return { w: w, h: h };
  }
  const n = bin.length;
  for (let i = 2; i < n - 9;) {
    if (bin.charCodeAt(i) !== 0xFF) { i++; continue; }
    const m = bin.charCodeAt(i + 1);
    if (m >= 0xC0 && m <= 0xCF && m !== 0xC4 && m !== 0xC8 && m !== 0xCC)
      return { w: (bin.charCodeAt(i + 7) << 8) | bin.charCodeAt(i + 8), h: (bin.charCodeAt(i + 5) << 8) | bin.charCodeAt(i + 6) };
    i += 2 + ((bin.charCodeAt(i + 2) << 8) | bin.charCodeAt(i + 3));
  }
  return null;
}

async function run(env, model, input) {
  const out = await env.AI.run(model, input);
  if (out && typeof out.image === "string") return out.image;
  if (out instanceof ReadableStream) return b64(await new Response(out).arrayBuffer());
  if (out instanceof ArrayBuffer) return b64(out);
  if (out && out.buffer instanceof ArrayBuffer) return b64(out.buffer);
  throw new Error("unexpected model response");
}

export default {
  async fetch(req, env) {
    const h = cors(req.headers.get("Origin") || "");
    if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: h });
    if (req.method !== "POST") return json({ error: "POST only" }, 405, h);
    let b = {};
    try { b = await req.json(); } catch (e) { return json({ error: "bad json" }, 400, h); }
    const prompt = String(b.prompt || "").trim().slice(0, 1200);
    if (!prompt) return json({ error: "no prompt" }, 400, h);
    const w = num(b.width, 256, 2048, 1024), ht = num(b.height, 256, 2048, 1024), steps = num(b.steps, 1, 8, 4);
    const sw = STYLES[b.style] || "";
    const full = sw ? prompt + ", " + sw : prompt;
    if (!env.AI) return json({ error: "AI binding missing" }, 500, h);
    const square = w === ht;
    const list = b.model ? [String(b.model)] : (square ? [M_SQUARE] : M_ANY);
    const tried = [];
    for (const m of list) {
      const input = m === M_SQUARE ? { prompt: full, steps: steps } : { prompt: full, width: w, height: ht, num_steps: Math.max(steps, 4) };
      try {
        const img = await run(env, m, input);
        if (!img) { tried.push({ model: m, error: "no image" }); continue; }
        const d = dims(atob(img)) || { w: w, h: ht };
        return json({ image: img, w: d.w, h: d.h, model: m }, 200, h);
      } catch (e) {
        tried.push({ model: m, error: String((e && e.message) || e).slice(0, 160) });
      }
    }
    const quota = tried.some(t => /3040|quota|neuron|rate/i.test(t.error));
    return json({ error: "all models failed", tried: tried }, quota ? 429 : 502, h);
  },
};
