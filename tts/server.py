#!/usr/bin/env python3
"""Goby mon local TTS service — Supertonic-3 on ONNX Runtime (CPU only).

POST /tts  {"text": "...", "voice": "M1", "lang": "ar", "speed": 1.0}
        -> audio/wav (44.1 kHz mono 16-bit) + X-Audio-Seconds / X-Gen-Seconds headers
GET  /health  -> {"ok": true, ...}
GET  /voices  -> {"voices": ["M1", ...]}

No cloud, no GPU, no API key. Model is downloaded once on first start (~395 MB).
"""
from __future__ import annotations

import argparse
import io
import json
import threading
import time
import wave
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer

import numpy as np

STATE: dict = {}
LOCK = threading.Lock()


def wav_bytes(wav: np.ndarray, sample_rate: int) -> bytes:
    pcm = np.clip(np.asarray(wav).squeeze(), -1.0, 1.0)
    pcm = (pcm * 32767.0).astype("<i2")
    buf = io.BytesIO()
    with wave.open(buf, "wb") as w:
        w.setnchannels(1)
        w.setsampwidth(2)
        w.setframerate(sample_rate)
        w.writeframes(pcm.tobytes())
    return buf.getvalue()


class Handler(BaseHTTPRequestHandler):
    protocol_version = "HTTP/1.1"

    def log_message(self, fmt, *args):  # keep stdout clean
        pass

    def _send(self, code: int, body: bytes, ctype: str, extra: dict | None = None):
        self.send_response(code)
        self.send_header("Content-Type", ctype)
        self.send_header("Content-Length", str(len(body)))
        self.send_header("Access-Control-Allow-Origin", "*")
        self.send_header("Access-Control-Allow-Headers", "Content-Type")
        self.send_header("Access-Control-Expose-Headers", "X-Audio-Seconds, X-Gen-Seconds, X-RTF, X-Voice")
        for k, v in (extra or {}).items():
            self.send_header(k, v)
        self.end_headers()
        self.wfile.write(body)

    def _json(self, code: int, obj: dict):
        self._send(code, json.dumps(obj, ensure_ascii=False).encode(), "application/json")

    def do_OPTIONS(self):
        self._send(204, b"", "text/plain")

    def do_GET(self):
        if self.path.startswith("/health"):
            self._json(200, {
                "ok": True,
                "model": STATE["model_name"],
                "voices": STATE["voices"],
                "sample_rate": STATE["sample_rate"],
                "load_seconds": round(STATE["load_s"], 2),
            })
        elif self.path.startswith("/voices"):
            self._json(200, {"voices": STATE["voices"], "default": STATE["default_voice"]})
        else:
            self._json(404, {"error": "not found"})

    def do_POST(self):
        if not self.path.startswith("/tts"):
            self._json(404, {"error": "not found"})
            return
        try:
            n = int(self.headers.get("Content-Length") or 0)
            req = json.loads(self.rfile.read(n) or b"{}")
        except Exception as e:
            self._json(400, {"error": f"bad json: {e}"})
            return

        text = (req.get("text") or "").strip()
        if not text:
            self._json(400, {"error": "text is required"})
            return

        tts = STATE["tts"]
        voice = req.get("voice") or STATE["default_voice"]
        lang = req.get("lang") or STATE.get("default_lang") or None
        speed = float(req.get("speed") or 1.0)
        steps = int(req.get("steps") or STATE["steps"])

        try:
            with LOCK:
                style = STATE["styles"].get(voice) or tts.get_voice_style(voice)
                t0 = time.time()
                wav, dur = tts.synthesize(text, voice_style=style, lang=lang,
                                         speed=speed, total_steps=steps)
                gen = time.time() - t0
            audio_s = float(dur[0]) if hasattr(dur, "__len__") else float(dur)
            body = wav_bytes(wav, STATE["sample_rate"])
        except Exception as e:
            self._json(500, {"error": f"{type(e).__name__}: {e}"})
            return

        self._send(200, body, "audio/wav", {
            "X-Audio-Seconds": f"{audio_s:.2f}",
            "X-Gen-Seconds": f"{gen:.2f}",
            "X-RTF": f"{audio_s / gen:.2f}",
            "X-Voice": voice,
        })


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--host", default="127.0.0.1")
    ap.add_argument("--port", type=int, default=3901)
    ap.add_argument("--model", default="supertonic-3")
    ap.add_argument("--voice", default="M1")
    ap.add_argument("--lang", default="ar")
    ap.add_argument("--steps", type=int, default=8)
    ap.add_argument("--model-dir", default=None, help="offline model folder (contains onnx/)")
    args = ap.parse_args()

    from supertonic import TTS

    t0 = time.time()
    if args.model_dir:
        tts = TTS(model_dir=args.model_dir, auto_download=False)
    else:
        tts = TTS(model=args.model, auto_download=True)
    STATE["load_s"] = time.time() - t0
    STATE["tts"] = tts
    STATE["model_name"] = args.model
    STATE["sample_rate"] = tts.sample_rate
    STATE["steps"] = args.steps
    STATE["default_voice"] = args.voice
    STATE["default_lang"] = args.lang
    STATE["voices"] = [f"M{i}" for i in range(1, 6)] + [f"F{i}" for i in range(1, 6)]
    STATE["styles"] = {}
    for v in STATE["voices"]:
        try:
            STATE["styles"][v] = tts.get_voice_style(v)
        except Exception:
            pass
    with LOCK:  # warm up so the first real request is fast
        tts.synthesize("تجهيز.", voice_style=STATE["styles"].get(args.voice), lang="ar")

    print(f"supertonic-3 ready on http://{args.host}:{args.port} "
          f"(load {STATE['load_s']:.1f}s, {tts.sample_rate} Hz)", flush=True)
    ThreadingHTTPServer((args.host, args.port), Handler).serve_forever()


if __name__ == "__main__":
    main()
