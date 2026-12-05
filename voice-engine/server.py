#!/usr/bin/env python3
"""Goby mon voice engine — thin HTTP server in front of a TTS / voice-cloning backend.

API (the editor's voice module speaks only this):
  GET  /health   -> {"ok":true,"name":...,"backend":...,"clone":bool,"languages":[...]}
  GET  /voices   -> [{"id":...,"name":...,"cloned":bool}, ...]
  POST /clone    {"name":..., "audio":<base64 wav>, "ref_text":optional} -> {"id":...}
  POST /tts      {"text":..., "voice":..., "style":optional} -> audio/wav bytes

Backends:
  --backend mock       placeholder tones (plumbing test only, NOT speech)
  --backend habibi     Habibi-TTS CLI (MIT code, Apache-2.0 dialect weights; GPU)
  --backend chatterbox Chatterbox Multilingual python package (MIT; GPU or slow CPU)

Nothing here contains model weights; each backend uses the library you install.
Stdlib only: python3 server.py --backend mock --port 8765
"""
import argparse, base64, json, math, os, shutil, struct, subprocess, sys, tempfile, threading, uuid
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer

STATE = {"voices": {}}          # id -> {"name","wav_path","ref_text"}
LOCK = threading.Lock()


def wav_bytes(samples, sr=24000):
    data = b"".join(struct.pack("<h", max(-32768, min(32767, int(s * 32767)))) for s in samples)
    hdr = b"RIFF" + struct.pack("<I", 36 + len(data)) + b"WAVEfmt " + struct.pack("<IHHIIHH", 16, 1, 1, sr, sr * 2, 2, 16) + b"data" + struct.pack("<I", len(data))
    return hdr + data


# ---------------- backends ----------------
def mock_tts(text, voice, style, ref_path=None, ref_text=""):
    """Placeholder: a soft two-tone pattern with a length based on the text. NOT speech."""
    secs = max(0.8, min(12.0, len(text) / 14.0))
    sr = 24000
    n = int(secs * sr)
    f = 220.0 + (abs(hash(voice or "")) % 60)
    out = []
    for i in range(n):
        t = i / sr
        env = min(1.0, t * 8) * min(1.0, (secs - t) * 8)
        out.append(0.18 * env * math.sin(2 * math.pi * f * t) + 0.08 * env * math.sin(2 * math.pi * f * 2.5 * t))
    return wav_bytes(out)


def habibi_tts(text, voice, style, ref_path=None, ref_text=""):
    """Runs the Habibi-TTS CLI. Requires: pip install habibi-tts (and a GPU for sane speed)."""
    exe = shutil.which("habibi-tts_infer-cli") or shutil.which("habibi_tts_infer_cli")
    if not exe:
        raise RuntimeError("habibi-tts CLI not found: pip install habibi-tts")
    with tempfile.TemporaryDirectory() as td:
        out = os.path.join(td, "out")
        args = [exe, "--gen_text", text, "--output_dir", out, "--dialect", os.environ.get("HABIBI_DIALECT", "EGY")]
        if ref_path:
            args += ["--ref_audio", ref_path]
            if ref_text:
                args += ["--ref_text", ref_text]
        r = subprocess.run(args, capture_output=True, text=True)
        if r.returncode != 0:
            raise RuntimeError((r.stderr or r.stdout or "habibi failed")[-400:])
        for root, _, files in os.walk(out):
            for f in files:
                if f.lower().endswith((".wav", ".flac")):
                    with open(os.path.join(root, f), "rb") as fh:
                        return fh.read()
    raise RuntimeError("habibi produced no audio")


_CB = {}
def chatterbox_tts(text, voice, style, ref_path=None, ref_text=""):
    """Chatterbox Multilingual (MIT). First call loads the model (slow)."""
    if "m" not in _CB:
        from chatterbox.mtl_tts import ChatterboxMultilingualTTS  # pip install chatterbox-tts
        import torch
        dev = "cuda" if torch.cuda.is_available() else "cpu"
        _CB["m"] = ChatterboxMultilingualTTS.from_pretrained(device=dev)
    m = _CB["m"]
    wav = m.generate(text, language_id=os.environ.get("CB_LANG", "ar"), audio_prompt_path=ref_path) if ref_path else m.generate(text, language_id=os.environ.get("CB_LANG", "ar"))
    import torchaudio
    with tempfile.NamedTemporaryFile(suffix=".wav", delete=False) as f:
        torchaudio.save(f.name, wav.cpu() if hasattr(wav, "cpu") else wav, m.sr)
        p = f.name
    with open(p, "rb") as fh:
        return fh.read()


BACKENDS = {
    "mock": {"tts": mock_tts, "clone": True, "languages": ["ar-EG", "ar", "en"], "name": "goby mock engine (tones, not speech)"},
    "habibi": {"tts": habibi_tts, "clone": True, "languages": ["ar-EG", "ar"], "name": "Habibi-TTS (EGY, Apache-2.0 weights)"},
    "chatterbox": {"tts": chatterbox_tts, "clone": True, "languages": ["ar", "en", "+21"], "name": "Chatterbox Multilingual (MIT)"},
}
BACKEND = "mock"


class H(BaseHTTPRequestHandler):
    protocol_version = "HTTP/1.1"

    def _send(self, code, body, ctype="application/json"):
        if isinstance(body, (dict, list)):
            body = json.dumps(body, ensure_ascii=False).encode()
        self.send_response(code)
        self.send_header("Content-Type", ctype)
        self.send_header("Content-Length", str(len(body)))
        self.send_header("Access-Control-Allow-Origin", "*")
        self.send_header("Access-Control-Allow-Headers", "Content-Type, Authorization")
        self.end_headers()
        self.wfile.write(body)

    def do_OPTIONS(self):
        self._send(204, b"", "text/plain")

    def do_GET(self):
        b = BACKENDS[BACKEND]
        if self.path.startswith("/health"):
            return self._send(200, {"ok": True, "name": b["name"], "backend": BACKEND, "clone": b["clone"], "languages": b["languages"]})
        if self.path.startswith("/voices"):
            with LOCK:
                out = [{"id": k, "name": v["name"], "cloned": True} for k, v in STATE["voices"].items()]
            out.append({"id": "default", "name": "الصوت الافتراضي للمحرك", "cloned": False})
            return self._send(200, out)
        self._send(404, {"error": "not found"})

    def do_POST(self):
        n = int(self.headers.get("Content-Length") or 0)
        raw = self.rfile.read(n) if n else b"{}"
        try:
            body = json.loads(raw.decode() or "{}")
        except Exception:
            return self._send(400, {"error": "bad json"})
        b = BACKENDS[BACKEND]
        if self.path.startswith("/clone"):
            try:
                audio = base64.b64decode(body.get("audio") or "")
            except Exception:
                return self._send(400, {"error": "audio must be base64 wav"})
            if len(audio) < 44:
                return self._send(400, {"error": "audio too short"})
            vid = "v" + uuid.uuid4().hex[:8]
            td = os.path.join(tempfile.gettempdir(), "goby-voice")
            os.makedirs(td, exist_ok=True)
            p = os.path.join(td, vid + ".wav")
            with open(p, "wb") as f:
                f.write(audio)
            with LOCK:
                STATE["voices"][vid] = {"name": body.get("name") or vid, "wav_path": p, "ref_text": body.get("ref_text") or ""}
            return self._send(200, {"id": vid, "name": STATE["voices"][vid]["name"]})
        if self.path.startswith("/tts"):
            text = (body.get("text") or "").strip()
            if not text:
                return self._send(400, {"error": "empty text"})
            with LOCK:
                v = STATE["voices"].get(body.get("voice") or "")
            ref = v["wav_path"] if v else None
            reft = v["ref_text"] if v else ""
            try:
                wav = b["tts"](text, body.get("voice") or "", body.get("style") or "", ref, reft)
            except Exception as e:
                return self._send(500, {"error": str(e)})
            return self._send(200, wav, "audio/wav")
        self._send(404, {"error": "not found"})

    def log_message(self, *a):
        pass


if __name__ == "__main__":
    ap = argparse.ArgumentParser()
    ap.add_argument("--backend", default="mock", choices=list(BACKENDS))
    ap.add_argument("--port", type=int, default=8765)
    ap.add_argument("--host", default="127.0.0.1")
    a = ap.parse_args()
    BACKEND = a.backend
    print("goby voice engine:", BACKENDS[BACKEND]["name"], "on http://%s:%d" % (a.host, a.port), flush=True)
    ThreadingHTTPServer((a.host, a.port), H).serve_forever()
