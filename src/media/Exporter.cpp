#include "media/Exporter.h"

#include "platform/Paths.h"
#include "ui/Overlay.h"
#include "ui/TextShaper.h"

#include "media/Streams.h"
#include "platform/Process.h"
#include "ui/Painter.h"

#include <algorithm>
#include <cmath>
#include <cstdio>
#include <cstdlib>
#include <cstring>
#include <vector>

namespace goby {

namespace {

const int kSampleRate = 48000;
const int kChannels = 2;

// Which video clip is on screen at time t (topmost track wins).
const Clip* activeVideo(const TimelineModel& model, double t, int* trackIndex) {
    for (int ti = 0; ti < (int)model.tracks.size(); ++ti) {
        if (model.tracks[ti].kind != TrackKind::Video) continue;
        for (const auto& c : model.tracks[ti].clips) {
            if (c.type != ClipType::Video) continue;
            if (t >= c.start && t < c.start + c.duration) {
                if (trackIndex) *trackIndex = ti;
                return &c;
            }
        }
    }
    return nullptr;
}

// Decodes one clip's audio and adds it into the mix at its timeline position.
void mixClipAudio(const Clip& c, std::vector<int16_t>& mix, double totalSeconds) {
    std::vector<std::string> args = {
        ffmpegBinary(), "-nostdin", "-loglevel", "error",
        "-ss", num6(c.inPoint), "-t", num6(c.duration), "-i", c.srcPath,
        "-vn", "-ac", std::to_string(kChannels), "-ar", std::to_string(kSampleRate),
        "-f", "wav", "-",
    };
    ChildProcess proc;
    if (!spawnProcess(args, proc)) return;
    if (!skipWavHeader(proc)) { closeProcess(proc); return; }

    size_t startFrame = (size_t)std::max(0.0, c.start * kSampleRate);
    size_t mixFrames = mix.size() / kChannels;
    std::vector<int16_t> chunk(4096 * kChannels);
    size_t written = 0;
    for (;;) {
        long n = readProcess(proc, chunk.data(), chunk.size() * sizeof(int16_t));
        if (n <= 0) break;
        size_t samples = (size_t)n / sizeof(int16_t);
        for (size_t i = 0; i < samples; ++i) {
            size_t frame = startFrame + written + i / kChannels;
            if (frame >= mixFrames) break;
            int mixed = (int)mix[frame * kChannels + (i % kChannels)] + (int)chunk[i];
            mix[frame * kChannels + (i % kChannels)] = (int16_t)std::max(-32768, std::min(32767, mixed));
        }
        written += samples / kChannels;
        if (startFrame + written >= mixFrames) break;
    }
    closeProcess(proc);
}

bool writeWav(const std::string& path, const std::vector<int16_t>& samples, int rate, int channels) {
    FILE* f = fopen(path.c_str(), "wb");
    if (!f) return false;
    uint32_t dataBytes = (uint32_t)(samples.size() * sizeof(int16_t));
    uint32_t byteRate = (uint32_t)(rate * channels * 2);
    uint16_t blockAlign = (uint16_t)(channels * 2);
    auto u32 = [&](uint32_t v) { fwrite(&v, 4, 1, f); };
    auto u16 = [&](uint16_t v) { fwrite(&v, 2, 1, f); };
    fwrite("RIFF", 1, 4, f);
    u32(36 + dataBytes);
    fwrite("WAVEfmt ", 1, 8, f);
    u32(16);
    u16(1);
    u16((uint16_t)channels);
    u32((uint32_t)rate);
    u32(byteRate);
    u16(blockAlign);
    u16(16);
    fwrite("data", 1, 4, f);
    u32(dataBytes);
    fwrite(samples.data(), 1, samples.size() * sizeof(int16_t), f);
    fclose(f);
    return true;
}

// Uses H.264 when the FFmpeg in use has it, otherwise MPEG-4 part 2, which every
// build carries. Both are real encoded MP4s; H.264 is what we want to ship.
std::string pickVideoCodec() {
    std::vector<std::string> args = {ffmpegBinary(), "-hide_banner", "-encoders"};
    ChildProcess proc;
    if (!spawnProcess(args, proc)) return "mpeg4";
    std::string all;
    char buf[4096];
    long n;
    while ((n = readProcess(proc, buf, sizeof buf)) > 0) all.append(buf, (size_t)n);
    closeProcess(proc);
    if (all.find(" libx264 ") != std::string::npos || all.find(" libx264\n") != std::string::npos)
        return "libx264";
    return "mpeg4";
}

namespace {

// BT.601 limited-range RGB -> YUV420p, the same matrix FFmpeg's swscale uses
// for SD/HD content, so colours match what the old pipeline produced.
void rgbToYuv420p(const uint8_t* rgb, int w, int h, uint8_t* out) {
    const int ySize = w * h;
    uint8_t* yp = out;
    uint8_t* up = out + ySize;
    uint8_t* vp = up + ySize / 4;
    for (int y = 0; y < h; ++y) {
        for (int x = 0; x < w; ++x) {
            const uint8_t* p = rgb + ((size_t)y * w + x) * 3;
            int r = p[0], g = p[1], b = p[2];
            int Y = ((66 * r + 129 * g + 25 * b + 128) >> 8) + 16;
            yp[(size_t)y * w + x] = (uint8_t)(Y < 0 ? 0 : (Y > 255 ? 255 : Y));
        }
    }
    for (int y = 0; y < h; y += 2) {
        for (int x = 0; x < w; x += 2) {
            int rs = 0, gs = 0, bs = 0;
            for (int dy = 0; dy < 2; ++dy) {
                for (int dx = 0; dx < 2; ++dx) {
                    const uint8_t* p = rgb + ((size_t)(y + dy) * w + (x + dx)) * 3;
                    rs += p[0]; gs += p[1]; bs += p[2];
                }
            }
            int r = rs / 4, g = gs / 4, b = bs / 4;
            int U = ((-38 * r - 74 * g + 112 * b + 128) >> 8) + 128;
            int V = ((112 * r - 94 * g - 18 * b + 128) >> 8) + 128;
            size_t i = (size_t)(y / 2) * (w / 2) + (x / 2);
            up[i] = (uint8_t)(U < 0 ? 0 : (U > 255 ? 255 : U));
            vp[i] = (uint8_t)(V < 0 ? 0 : (V > 255 ? 255 : V));
        }
    }
}

} // namespace

} // namespace

ExportResult exportProject(const TimelineModel& model, const std::string& outPath, int width,
                           int height, double fps, std::atomic<float>* progress) {
    ExportResult result;
    result.path = outPath;
    double duration = model.duration();
    if (duration <= 0.01) { result.error = "empty timeline"; return result; }
    if (width < 16 || height < 16) { result.error = "bad size"; return result; }

    // 1. Audio: every clip contributes at its own position.
    size_t totalFrames = (size_t)std::ceil(duration * kSampleRate);
    std::vector<int16_t> mix(totalFrames * kChannels, 0);
    for (const auto& track : model.tracks)
        for (const auto& c : track.clips) mixClipAudio(c, mix, duration);

    std::string wavPath = outPath + ".wav";
    if (!writeWav(wavPath, mix, kSampleRate, kChannels)) {
        result.error = "cannot write audio";
        return result;
    }

    // 2. Encoder.
    result.codec = pickVideoCodec();
    // The bundled Windows FFmpeg is built without x86asm and its swscale
    // produces corrupted rgb24 -> yuv420p output (verified: identical input
    // bytes, striped frames). So we do the RGB -> YUV420p conversion here and
    // hand FFmpeg frames that need no colour conversion at all.
    const bool even = (width % 2 == 0) && (height % 2 == 0);
    std::vector<std::string> args = {
        ffmpegBinary(), "-y", "-loglevel", "error",
        "-f", "rawvideo", "-pix_fmt", even ? "yuv420p" : "rgb24",
        "-s", std::to_string(width) + "x" + std::to_string(height),
        // pipe:0 rather than "-": the Windows FFmpeg build only opens the pipe
        // protocol by that explicit name.
        "-r", num6(fps), "-i", "pipe:0",
        "-i", wavPath,
        // Frames are already YUV420p (BT.601 limited range) when we convert
        // them, so tell FFmpeg exactly what they are and stop it converting
        // again.
        "-c:v", result.codec, "-q:v", "3", "-pix_fmt", "yuv420p",
        "-colorspace", "smpte170m", "-color_primaries", "smpte170m",
        "-color_trc", "smpte170m", "-color_range", "tv",
        "-c:a", "aac", "-b:a", "160k", "-shortest", outPath,
    };
    ChildProcess enc;
    if (!spawnProcessToStdin(args, enc)) {
        result.error = "cannot start the encoder";
        return result;
    }

    // 3. Frames.
    std::vector<uint32_t> fb((size_t)width * height);
    Painter painter(fb.data(), width, height);

    // Text layers are drawn with the same shaper the preview uses, so the file
    // matches what the user saw. Loaded once per export.
    Font textFont;
    TextShaper textShaper;
    {
        std::string arReg = findAsset("fonts/NotoKufiArabic-Regular.ttf");
        std::string arBold = findAsset("fonts/NotoKufiArabic-Bold.ttf");
        std::string laReg = findAsset("fonts/DejaVuSans.ttf");
        std::string laBold = findAsset("fonts/DejaVuSans-Bold.ttf");
        if (arReg.empty()) arReg = "/usr/share/fonts/truetype/noto/NotoKufiArabic-Regular.ttf";
        if (arBold.empty()) arBold = "/usr/share/fonts/truetype/noto/NotoKufiArabic-Bold.ttf";
        if (laReg.empty()) laReg = "/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf";
        if (laBold.empty()) laBold = "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf";
        if (textFont.load(arReg, arBold, laReg, laBold)) {
            textShaper.setFont(&textFont);
            painter.setFont(&textFont);
            painter.setShaper(&textShaper);
        }
    }
    std::vector<uint8_t> rgb((size_t)width * height * 3);
    std::vector<uint8_t> yuv((size_t)width * height * 3 / 2);

    int frameCount = (int)std::ceil(duration * fps);
    VideoStream stream;
    std::string openClipId;
    bool failed = false;

    for (int i = 0; i < frameCount; ++i) {
        double t = (double)i / fps;
        for (auto& px : fb) px = 0x00000000;

        const Clip* clip = activeVideo(model, t, nullptr);
        if (clip && clip->id != openClipId) {
            stream.stop();
            stream.start(clip->srcPath, clip->inPoint + (t - clip->start), width, height, fps);
            openClipId = clip->id;
        } else if (!clip && !openClipId.empty()) {
            stream.stop();
            openClipId.clear();
        }

        if (clip) {
            VideoFrame f;
            if (stream.pull(f) && f.w > 0) painter.drawImageFit(f.pixels.data(), f.w, f.h, 0, 0, width, height);
        }

        // Text and image layers go on top of the decoded frame, before the
        // buffer is turned into encoder input.
        drawImageOverlays(model, t, painter, 0, 0, width, height);
        drawTextOverlays(model, t, painter, 0, 0, width, height);

        for (size_t p = 0; p < fb.size(); ++p) {
            uint32_t c = fb[p];
            rgb[p * 3 + 0] = (uint8_t)((c >> 16) & 255);
            rgb[p * 3 + 1] = (uint8_t)((c >> 8) & 255);
            rgb[p * 3 + 2] = (uint8_t)(c & 255);
        }
        const uint8_t* payload = rgb.data();
        size_t payloadBytes = rgb.size();
        if (even) {
            rgbToYuv420p(rgb.data(), width, height, yuv.data());
            payload = yuv.data();
            payloadBytes = yuv.size();
        }
        if (const char* dy = std::getenv("GOBY_DUMP_YUV")) {
            if (i < 2 && even) {
                char path[512];
                snprintf(path, sizeof path, "%s-%d.yuv", dy, i);
                if (FILE* df = fopen(path, "wb")) {
                    fwrite(yuv.data(), 1, yuv.size(), df);
                    fclose(df);
                }
            }
        }
        if (const char* dw = std::getenv("GOBY_DUMP_WRITE")) {
            if (i < 2) {
                char path[512];
                snprintf(path, sizeof path, "%s-%d.rgb", dw, i);
                if (FILE* df = fopen(path, "wb")) {
                    fwrite(rgb.data(), 1, rgb.size(), df);
                    fclose(df);
                }
            }
        }
        if (!writeProcess(enc, payload, payloadBytes)) { failed = true; break; }
        if (progress) progress->store((float)(i + 1) / (float)frameCount);
    }

    stream.stop();
    closeProcess(enc);
    remove(wavPath.c_str());

    if (failed) { result.error = "encoder closed early"; return result; }
    result.ok = true;
    result.frames = frameCount;
    result.duration = duration;
    return result;
}

} // namespace goby
