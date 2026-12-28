#include "media/Diag.h"

#include "media/Streams.h"
#include "platform/Process.h"

#include <chrono>
#include <cstdio>
#include <cstring>
#include <vector>

#ifdef _WIN32
#include <windows.h>
#else
#include <unistd.h>
#endif

namespace goby {

namespace {

unsigned long long fnv1a(const uint32_t* px, size_t n) {
    unsigned long long h = 1469598103934665603ULL;
    const unsigned char* b = (const unsigned char*)px;
    for (size_t i = 0; i < n * 4; ++i) {
        h ^= b[i];
        h *= 1099511628211ULL;
    }
    return h;
}

} // namespace

DecodeStats decodeStats(const std::string& path, int w, int h, int maxFrames) {
    DecodeStats s;
    s.path = path;
    if (maxFrames <= 0) maxFrames = 1;
    // The preview always decodes at a known size (the canvas), so a check
    // without --decode-size uses the editor's default canvas: comparing two
    // machines only means something at the same size.
    if (w <= 0 || h <= 0) { w = 1280; h = 720; }
    VideoStream stream;
    // A generous fps: we only want frames, not a clock.
    if (!stream.start(path, 0.0, w, h, 30.0)) {
        s.error = "ffmpeg would not start for this file";
        return s;
    }
    auto t0 = std::chrono::steady_clock::now();
    VideoFrame f;
    long long sumR = 0, sumG = 0, sumB = 0;
    size_t counted = 0;
    while (s.frames < maxFrames && stream.pull(f)) {
        if (f.w <= 0 || f.h <= 0 || f.pixels.empty()) break;
        if (s.frames == 0) {
            s.w = f.w;
            s.h = f.h;
            s.hashFirst = fnv1a(f.pixels.data(), f.pixels.size());
        }
        s.hashLast = fnv1a(f.pixels.data(), f.pixels.size());
        // Mean over a subsample: every 97th pixel is enough to characterise the
        // frame and keeps a 1080p frame cheap to summarise.
        for (size_t i = 0; i < f.pixels.size(); i += 97) {
            uint32_t p = f.pixels[i];
            sumR += (p >> 16) & 0xff;
            sumG += (p >> 8) & 0xff;
            sumB += p & 0xff;
            ++counted;
        }
        if (s.frames == 0) {
            int row = f.h / 2;
            for (int k = 0; k < 5; ++k) {
                int x = (f.w - 1) * k / 4;
                s.sampleX[k] = x;
                uint32_t p = f.pixels[(size_t)row * f.w + x];
                s.sampleRGB[k][0] = (p >> 16) & 0xff;
                s.sampleRGB[k][1] = (p >> 8) & 0xff;
                s.sampleRGB[k][2] = p & 0xff;
            }
        }
        ++s.frames;
    }
    stream.stop();
    auto t1 = std::chrono::steady_clock::now();
    if (s.frames == 0) {
        s.error = "no frames decoded";
        return s;
    }
    if (counted) {
        s.meanR = (int)(sumR / (long long)counted);
        s.meanG = (int)(sumG / (long long)counted);
        s.meanB = (int)(sumB / (long long)counted);
    }
    s.msPerFrame = std::chrono::duration<double, std::milli>(t1 - t0).count() / s.frames;
    s.ok = true;
    return s;
}

std::string rendererInfo() {
    std::string out = "renderer=unknown";
#ifdef _WIN32
    out = "renderer=win32-gdi-dib-bitblt";
    HDC dc = GetDC(nullptr);
    if (dc) {
        char buf[128];
        int bits = GetDeviceCaps(dc, BITSPIXEL);
        int planes = GetDeviceCaps(dc, PLANES);
        snprintf(buf, sizeof buf, " bits=%d planes=%d", bits, planes);
        out += buf;
        ReleaseDC(nullptr, dc);
    }
    DISPLAY_DEVICEW dd;
    dd.cb = sizeof dd;
    if (EnumDisplayDevicesW(nullptr, 0, &dd, 0)) {
        char name[256];
        WideCharToMultiByte(CP_UTF8, 0, dd.DeviceString, -1, name, sizeof name, nullptr, nullptr);
        out += " gpu=";
        out += name;
    }
    // DPI tells us whether Windows will stretch our pixels: 96 means 1:1.
    HDC dpiDc = GetDC(nullptr);
    if (dpiDc) {
        char buf[64];
        snprintf(buf, sizeof buf, " dpi=%d", GetDeviceCaps(dpiDc, LOGPIXELSX));
        out += buf;
        ReleaseDC(nullptr, dpiDc);
    }
#else
    out = "renderer=x11-shm-image";
    const char* d = getenv("DISPLAY");
    out += " display=";
    out += d ? d : "(none)";
    out += " screen_depth=24";
#endif
    return out;
}

std::string ffmpegVersionLine() {
    std::vector<std::string> args = {ffmpegBinary(), "-version"};
    ChildProcess proc;
    if (!spawnProcess(args, proc)) return "ffmpeg=(could not start)";
    char buf[512];
    std::string line;
    long n = readProcess(proc, buf, sizeof buf - 1);
    if (n > 0) {
        buf[n] = 0;
        const char* nl = strchr(buf, '\n');
        size_t len = nl ? (size_t)(nl - buf) : (size_t)n;
        line.assign(buf, len);
    }
    closeProcess(proc);
    if (line.empty()) line = "(no output)";
    return line;
}

std::string decodeStatsText(const DecodeStats& s) {
    char buf[512];
    if (!s.ok) {
        snprintf(buf, sizeof buf, "decode-check path=%s result=FAIL reason=%s",
                 s.path.c_str(), s.error.c_str());
        return buf;
    }
    std::string out;
    snprintf(buf, sizeof buf, "decode-check path=%s result=ok w=%d h=%d frames=%d",
             s.path.c_str(), s.w, s.h, s.frames);
    out += buf;
    snprintf(buf, sizeof buf, " hash_first=%016llx hash_last=%016llx",
             s.hashFirst, s.hashLast);
    out += buf;
    snprintf(buf, sizeof buf, " mean=%d,%d,%d", s.meanR, s.meanG, s.meanB);
    out += buf;
    snprintf(buf, sizeof buf, " ms_per_frame=%.1f", s.msPerFrame);
    out += buf;
    out += " samples=";
    for (int k = 0; k < 5; ++k) {
        snprintf(buf, sizeof buf, "%s%d:%d,%d,%d", k ? ";" : "", s.sampleX[k],
                 s.sampleRGB[k][0], s.sampleRGB[k][1], s.sampleRGB[k][2]);
        out += buf;
    }
    return out;
}

} // namespace goby
