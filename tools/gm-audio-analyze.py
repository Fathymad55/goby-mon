#!/usr/bin/env python3
"""tools/gm-audio-analyze.py — يقيس ملف صوت مصدَّر (m4a/mp4/wav) بالأرقام.
   الاستخدام: python3 tools/gm-audio-analyze.py file1 file2 ...
   بيطبع JSON لكل ملف: RMS كلي، ذروة، RMS لكل قناة، سلسلة نوافذ 0.1 ث،
   التردد الغالب، وطاقة النطاقات (منخفض/متوسط/عالي)."""
import json, subprocess, sys
import numpy as np

FFMPEG = None
for cand in ("/opt/instinct/media/bin/ffmpeg", "ffmpeg"):
    try:
        subprocess.run([cand, "-version"], capture_output=True, check=True)
        FFMPEG = cand
        break
    except Exception:
        pass

SR = 48000


def load(path):
    p = subprocess.run([FFMPEG, "-v", "error", "-i", path, "-ac", "2", "-ar", str(SR),
                        "-f", "f32le", "-"], capture_output=True, check=True)
    d = np.frombuffer(p.stdout, dtype=np.float32)
    if d.size < 4:
        return np.zeros((0, 2))
    return d.reshape(-1, 2).astype(np.float64)


def db(x):
    return float(20 * np.log10(max(float(x), 1e-12)))


def analyze(path):
    x = load(path)
    if not len(x):
        return {"file": path, "error": "empty"}
    n = len(x)
    mono = x.mean(axis=1)
    rms = float(np.sqrt(np.mean(mono ** 2)))
    peak = float(np.max(np.abs(x)))
    rms_l = float(np.sqrt(np.mean(x[:, 0] ** 2)))
    rms_r = float(np.sqrt(np.mean(x[:, 1] ** 2)))
    win = int(SR * 0.1)
    wins = [db(np.sqrt(np.mean(mono[i:i + win] ** 2))) for i in range(0, n - win + 1, win)]
    # التردد الغالب عبر FFT للملف كله
    spec = np.abs(np.fft.rfft(mono[: min(n, SR * 6)] * np.hanning(min(n, SR * 6))))
    freqs = np.fft.rfftfreq(min(n, SR * 6), 1 / SR)
    dom = float(freqs[int(np.argmax(spec[1:]) + 1)]) if len(spec) > 2 else 0.0
    # طاقة النطاقات
    def band(lo, hi):
        m = (freqs >= lo) & (freqs < hi)
        return float(np.sqrt(np.mean(spec[m] ** 2))) if m.any() else 0.0
    low, mid, high = band(20, 200), band(200, 2000), band(4000, 20000)
    ref = max(low, mid, high, 1e-12)
    return {
        "file": path, "secs": round(n / SR, 3),
        "rmsDb": round(db(rms), 2), "peakDb": round(db(peak), 2),
        "rmsL": round(db(rms_l), 2), "rmsR": round(db(rms_r), 2),
        "domHz": round(dom, 1),
        "bandLowDb": round(db(low / ref), 1), "bandMidDb": round(db(mid / ref), 1), "bandHighDb": round(db(high / ref), 1),
        "win": [round(w, 1) for w in wins],
    }


if __name__ == "__main__":
    out = [analyze(p) for p in sys.argv[1:]]
    print(json.dumps(out, ensure_ascii=False))
