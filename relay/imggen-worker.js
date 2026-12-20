/* relay/imggen-worker.js — وسيط صغير لتوليد الصور (Cloudflare Worker).

ليه الوسيط: api.cloudflare.com مش بيرجّع CORS headers، فالمتصفح بيمنع البرنامج
من النداء المباشر (اتأكدت بطلب OPTIONS وPOST من أصل الصفحة: مفيش
Access-Control-Allow-Origin). الوسيط بياخد الطلب من البرنامج، يضيف توكن
Cloudflare من secrets الـWorker (مش من الكود)، ويكلّم Workers AI.

النشر (خطوة واحدة، على حساب فتحي):
  npm i -g wrangler
  wrangler login
  wrangler secret put CF_API_TOKEN      # توكن فيه صلاحية Workers AI: Read
  wrangler secret put CF_ACCOUNT_ID     # Account ID بتاع الحساب
  wrangler deploy relay/imggen-worker.js --name goby-img --compatibility-date 2026-01-01
  # بعد كده في البرنامج: إعدادات التوليد → الرابط https://goby-img.<subdomain>.workers.dev

الموديل: @cf/black-forest-labs/flux-1-schnell (سريع ورخيص بالنيورون).
الطلب:  POST {prompt, style, width, height, steps}
الرد:    {image: "<base64 png>"}
*/
const MODEL = "@cf/black-forest-labs/flux-1-schnell";
const STYLE_WORDS = {
  photo: "photorealistic, natural light, sharp focus",
  illustration: "digital illustration, clean lines, rich colors",
  cartoon: "cartoon style, bold outlines, flat colors",
  "3d": "3d render, soft studio lighting, high detail",
  anime: "anime style, cel shading",
  minimal: "minimalist, lots of negative space, simple shapes",
};
const ALLOWED_ORIGINS = [
  "https://fathymad55.github.io",
  "http://localhost:8127",
  "http://127.0.0.1:8127",
];

function cors(origin) {
  const ok = ALLOWED_ORIGINS.indexOf(origin) >= 0;
  return {
    "Access-Control-Allow-Origin": ok ? origin : ALLOWED_ORIGINS[0],
    "Access-Control-Allow-Methods": "POST,OPTIONS",
    "Access-Control-Allow-Headers": "content-type,authorization",
    "Access-Control-Max-Age": "86400",
    Vary: "Origin",
  };
}

export default {
  async fetch(req, env) {
    const origin = req.headers.get("Origin") || "";
    const h = cors(origin);
    if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: h });
    if (req.method !== "POST") return json({ error: "POST only" }, 405, h);

    let body = {};
    try { body = await req.json(); } catch (e) { return json({ error: "bad json" }, 400, h) }
    const prompt = String(body.prompt || "").trim().slice(0, 1200);
    if (!prompt) return json({ error: "no prompt" }, 400, h);

    const width = clampInt(body.width, 256, 1920, 1024);
    const height = clampInt(body.height, 256, 1920, 1024);
    const steps = clampInt(body.steps, 1, 8, 4);
    const styleWord = STYLE_WORDS[body.style] || "";
    const full = styleWord ? prompt + ", " + styleWord : prompt;

    const acct = env.CF_ACCOUNT_ID, token = env.CF_API_TOKEN;
    if (!acct || !token) return json({ error: "relay not configured (CF_ACCOUNT_ID / CF_API_TOKEN)" }, 500, h);

    const url = "https://api.cloudflare.com/client/v4/accounts/" + acct + "/ai/run/" + MODEL;
    let r, data;
    try {
      r = await fetch(url, {
        method: "POST",
        headers: { Authorization: "Bearer " + token, "Content-Type": "application/json" },
        body: JSON.stringify({ prompt: full, width, height, steps }),
      });
      data = await r.json();
    } catch (e) {
      return json({ error: "upstream fetch failed" }, 502, h);
    }
    if (!r.ok || !data || data.success === false) {
      const code = (data && data.errors && data.errors[0] && data.errors[0].code) || r.status;
      const msg = (data && data.errors && data.errors[0] && data.errors[0].message) || "generation failed";
      /* 3040 = neuron/quota exceeded على Workers AI */
      const status = (code === 3040 || r.status === 429) ? 429 : 502;
      return json({ error: msg, code }, status, h);
    }
    const b64 = (data.result && data.result.image) || "";
    if (!b64) return json({ error: "no image in response" }, 502, h);
    return json({ image: b64 }, 200, h);
  },
};

function clampInt(v, lo, hi, dflt) {
  const n = Math.round(Number(v));
  if (!isFinite(n)) return dflt;
  return Math.max(lo, Math.min(hi, n));
}
function json(obj, status, headers) {
  return new Response(JSON.stringify(obj), {
    status,
    headers: Object.assign({ "Content-Type": "application/json" }, headers || {}),
  });
}
