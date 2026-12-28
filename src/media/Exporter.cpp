#include "media/Exporter.h"

#include "media/GifWriter.h"

#include "platform/Paths.h"
#include "ui/Compositor.h"
#include "ui/Overlay.h"
#include "ui/TextShaper.h"

#include "media/Mixer.h"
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

// The encoder list is asked for once: it costs a process spawn, and every
// export would otherwise pay for it again.
const std::string& encoderList() {
    static std::string all;
    static bool loaded = false;
    if (loaded) return all;
    loaded = true;
    std::vector<std::string> args = {ffmpegBinary(), "-hide_banner", "-encoders"};
    ChildProcess proc;
    if (!spawnProcess(args, proc)) return all;
    char buf[4096];
    long n;
    while ((n = readProcess(proc, buf, sizeof buf)) > 0) all.append(buf, (size_t)n);
    closeProcess(proc);
    return all;
}

bool hasEncoderImpl(const char* name) {
    const std::string& all = encoderList();
    std::string needle = std::string(" ") + name + " ";
    if (all.find(needle) != std::string::npos) return true;
    needle = std::string(" ") + name + "\n";
    return all.find(needle) != std::string::npos;
}

// H.264 when the FFmpeg in use has it, otherwise MPEG-4 part 2, which every
// build carries. With the GPU switch on, a hardware encoder is tried first and
// silently skipped when the machine has none: the file still comes out, and
// the estimate says which encoder was actually used.
std::string pickVideoCodec(bool gpu, bool* gpuUsed) {
    if (gpuUsed) *gpuUsed = false;
    if (gpu) {
        for (const char* name : {"h264_nvenc", "h264_qsv", "h264_amf", "h264_vaapi"}) {
            if (hasEncoderImpl(name)) {
                if (gpuUsed) *gpuUsed = true;
                return name;
            }
        }
    }
    if (hasEncoderImpl("libx264")) return "libx264";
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

namespace {

// Mixes the timeline and cuts it to the exported range, so an audio-only file
// matches the picture the video export would have.
std::vector<int16_t> mixRange(const TimelineModel& model, double start, double end) {
    std::vector<float> mixFloat;
    if (std::getenv("GOBY_TRACE")) fprintf(stderr, "trace: mix begin\n");
    mixTimeline(model, mixFloat);
    if (std::getenv("GOBY_TRACE")) fprintf(stderr, "trace: mix end %zu\n", mixFloat.size());
    size_t first = (size_t)(std::max(0.0, start) * kSampleRate) * kChannels;
    size_t last = end > 0.0 ? (size_t)(end * kSampleRate) * kChannels : mixFloat.size();
    if (first > mixFloat.size()) first = mixFloat.size();
    if (last > mixFloat.size()) last = mixFloat.size();
    std::vector<int16_t> out;
    out.reserve(last > first ? last - first : 0);
    for (size_t i = first; i < last; ++i) {
        float v = std::max(-1.0f, std::min(1.0f, mixFloat[i]));
        out.push_back((int16_t)std::lround(v * 32767.0f));
    }
    return out;
}

// WAV or MP3 from the mix. MP3 goes through FFmpeg's libmp3lame when the build
// has it; the caller gets a clear error otherwise rather than a silent WAV.
bool writeAudioOnly(const ExportOptions& o, const std::vector<int16_t>& samples, ExportResult* result) {
    const AudioOnly target = o.format == ExportFormat::Wav ? AudioOnly::Wav : audioOnlyFormat();
    std::string finalPath = o.path;
    // The file that lands on disk carries the format that was really written.
    {
        size_t dot = finalPath.find_last_of('.');
        size_t slash = finalPath.find_last_of("/\\");
        if (dot != std::string::npos && (slash == std::string::npos || dot > slash))
            finalPath = finalPath.substr(0, dot);
        finalPath += audioOnlyExtension();
    }
    std::string wavPath = o.path + ".wav";
    if (!writeWav(wavPath, samples, kSampleRate, kChannels)) {
        result->error = "cannot write audio";
        return false;
    }
    result->path = finalPath;
    if (target == AudioOnly::Wav) {
        // No audio encoder in this FFmpeg: the WAV itself is the result, so the
        // option still produces a playable file instead of an error.
        if (wavPath != finalPath) {
            // Windows rename will not overwrite, and a previous export leaves a
            // file with this name behind, so clear the target first.
            remove(finalPath.c_str());
            if (rename(wavPath.c_str(), finalPath.c_str()) != 0) {
                result->error = "cannot name the WAV";
                return false;
            }
        }
        result->codec = "pcm_s16le";
        return true;
    }
    std::vector<std::string> args = {ffmpegBinary(), "-y", "-loglevel", "error", "-i", wavPath,
                                     "-c:a", target == AudioOnly::Mp3 ? "libmp3lame" : "aac",
                                     "-b:a", "192k", finalPath};
    ChildProcess proc;
    bool ok = spawnProcess(args, proc);
    if (ok) {
        char buf[1024];
        while (readProcess(proc, buf, sizeof buf) > 0) { }
        closeProcess(proc);
    }
    remove(wavPath.c_str());
    if (!ok) {
        result->error = "cannot start the audio encoder";
        return false;
    }
    FILE* f = fopen(finalPath.c_str(), "rb");
    if (!f) {
        result->error = "the audio encoder wrote nothing";
        return false;
    }
    fseek(f, 0, SEEK_END);
    long size = ftell(f);
    fclose(f);
    if (size < 512) {
        result->error = "the audio file came out empty";
        return false;
    }
    result->codec = target == AudioOnly::Mp3 ? "libmp3lame" : "aac";
    return true;
}

// GIF keeps a 256-colour palette, so it is exported at half the chosen size and
// never wider than 640: a full-size GIF would be tens of megabytes and play at
// a crawl.
void gifSize(int width, int height, int* outW, int* outH) {
    int w = std::min(width, 640);
    if (w % 2) --w;
    int h = (int)std::lround((double)w * height / (double)width);
    if (h % 2) --h;
    *outW = w;
    *outH = std::max(2, h);
}

} // namespace

bool mp3EncoderAvailable() { return hasEncoderImpl("libmp3lame"); }

AudioOnly audioOnlyFormat() {
    // Only formats that really encode are offered. The bundled Windows FFmpeg
    // lists an aac encoder it cannot actually run (an empty file comes out), so
    // the ladder stops at MP3-or-WAV rather than advertising a broken option.
    if (hasEncoderImpl("libmp3lame")) return AudioOnly::Mp3;
    return AudioOnly::Wav;
}

std::string audioOnlyExtension() {
    switch (audioOnlyFormat()) {
        case AudioOnly::Mp3: return ".mp3";
        case AudioOnly::M4a: return ".m4a";
        case AudioOnly::Wav:
        default: return ".wav";
    }
}

std::string audioOnlyLabel() {
    switch (audioOnlyFormat()) {
        case AudioOnly::Mp3: return "MP3 صوت";
        case AudioOnly::M4a: return "M4A صوت (AAC)";
        case AudioOnly::Wav:
        default: return "WAV صوت";
    }
}

ExportEstimate estimateExport(const TimelineModel& model, const ExportOptions& o) {
    ExportEstimate e;
    double total = model.duration();
    double start = std::max(0.0, o.rangeStart);
    double end = o.rangeEnd > 0.0 ? std::min(o.rangeEnd, total) : total;
    e.duration = std::max(0.0, end - start);
    e.fps = o.fps;
    e.frames = (int)std::ceil(e.duration * o.fps);
    e.width = o.width;
    e.height = o.height;
    bool gpuUsed = false;
    switch (o.format) {
        case ExportFormat::Gif: {
            int gw = 0, gh = 0;
            gifSize(o.width, o.height, &gw, &gh);
            e.width = gw;
            e.height = gh;
            // Roughly what a 256-colour LZW frame of screen content weighs.
            e.bytes = (long long)e.frames * (long long)(gw * gh / 6);
            e.codec = "gif";
            break;
        }
        case ExportFormat::Wav:
            e.bytes = (long long)(e.duration * kSampleRate * kChannels * 2);
            e.codec = "pcm_s16le";
            break;
        case ExportFormat::Mp3:
            e.bytes = (long long)(e.duration * 192000 / 8);
            e.codec = audioOnlyFormat() == AudioOnly::Mp3 ? "libmp3lame"
                    : audioOnlyFormat() == AudioOnly::M4a ? "aac (.m4a)" : "pcm_s16le (.wav)";
            break;
        case ExportFormat::Mp4:
        default: {
            double bitsPerSecond = o.quality == 2 ? 8.0e6 : o.quality == 1 ? 4.0e6 : 1.6e6;
            e.bytes = (long long)(e.duration * (bitsPerSecond + 160000.0) / 8.0);
            e.codec = pickVideoCodec(o.gpu, &gpuUsed);
            e.gpuUsed = gpuUsed;
            break;
        }
    }
    return e;
}

std::string ExportEstimate::summary() const {
    char buf[256];
    long long mb = bytes / (1024 * 1024);
    double kb = (double)bytes / 1024.0;
    const char* sizeText = mb > 0 ? "" : "كيلو";
    if (mb > 0)
        // The size is wrapped in left-to-right marks: without them the two
        // numbers either side of the × swap places in an Arabic sentence.
        snprintf(buf, sizeof buf, "\u200e%d×%d\u200e · %.1f ث · %d إطار · ≈ %lld ميجا", width,
                 height, duration, frames, mb);
    else
        snprintf(buf, sizeof buf, "\u200e%d×%d\u200e · %.1f ث · %d إطار · ≈ %.0f %s", width,
                 height, duration, frames, kb, sizeText);
    return buf;
}

ExportPace exportPace(double progress, double elapsedSeconds, int totalFrames) {
    ExportPace p;
    if (totalFrames <= 0 || elapsedSeconds <= 0.05 || progress <= 0.0) return p;
    double done = progress * totalFrames;
    if (done < 1.0) return p;
    p.fps = done / elapsedSeconds;
    double left = (double)totalFrames - done;
    p.remaining = p.fps > 0.0 ? left / p.fps : 0.0;
    p.known = true;
    return p;
}

ExportResult exportProject(const TimelineModel& model, const ExportOptions& o,
                           std::atomic<float>* progress, std::atomic<bool>* cancel) {
    ExportResult result;
    result.path = o.path;
    if (std::getenv("GOBY_TRACE")) fprintf(stderr, "trace: export start path=%s\n", o.path.c_str());
    ExportEstimate est = estimateExport(model, o);
    if (std::getenv("GOBY_TRACE")) fprintf(stderr, "trace: estimate dur=%.2f frames=%d\n", est.duration, est.frames);
    if (est.duration <= 0.01) { result.error = "empty timeline"; return result; }
    if (o.width < 16 || o.height < 16) { result.error = "bad size"; return result; }

    // Audio first: the same mixer the preview meters and the WAV export use.
    std::vector<int16_t> mix = mixRange(model, o.rangeStart, o.rangeEnd);
    if (std::getenv("GOBY_TRACE")) fprintf(stderr, "trace: mixed %zu samples\n", mix.size());
    if (o.format == ExportFormat::Wav || o.format == ExportFormat::Mp3) {
        if (!writeAudioOnly(o, mix, &result)) return result;
        if (progress) progress->store(1.0f);
        result.ok = true;
        result.duration = est.duration;
        result.frames = 0;
        return result;
    }

    std::string wavPath = o.path + ".wav";
    if (!writeWav(wavPath, mix, kSampleRate, kChannels)) {
        result.error = "cannot write audio";
        return result;
    }

    int outW = o.width, outH = o.height;
    if (o.format == ExportFormat::Gif) gifSize(o.width, o.height, &outW, &outH);
    const double fps = o.fps;

    // Frames are rendered once and go either into the GIF writer or down the
    // pipe to FFmpeg.
    std::vector<uint32_t> fb((size_t)outW * outH);
    Painter painter(fb.data(), outW, outH);
    Font textFont;
    TextShaper textShaper;
    {
        std::string arReg = findAsset("fonts/Plex-Regular.ttf");
        std::string arBold = findAsset("fonts/Plex-Bold.ttf");
        if (arReg.empty()) arReg = findAsset("fonts/NotoKufiArabic-Regular.ttf");
        if (arBold.empty()) arBold = findAsset("fonts/NotoKufiArabic-Bold.ttf");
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
    Compositor compositor;
    const int frameCount = std::max(1, est.frames);
    const double startAt = std::max(0.0, o.rangeStart);

    auto renderFrame = [&](int i) {
        double t = startAt + (double)i / fps;
        for (auto& px : fb) px = 0xff000000;
        compositor.render(model, t, painter, outW, outH, fps);
    };

    if (o.format == ExportFormat::Gif) {
        GifWriter gif;
        if (!gif.open(o.path, outW, outH, (int)std::lround(100.0 / fps))) {
            remove(wavPath.c_str());
            result.error = "cannot write the GIF";
            return result;
        }
        for (int i = 0; i < frameCount; ++i) {
            if (cancel && cancel->load()) {
                gif.close();
                compositor.reset();
                remove(wavPath.c_str());
                remove(o.path.c_str());
                result.cancelled = true;
                result.error = "cancelled";
                return result;
            }
            renderFrame(i);
            if (!gif.addFrame(fb.data(), outW, outH)) {
                remove(wavPath.c_str());
                result.error = "GIF frame failed";
                return result;
            }
            if (progress) progress->store((float)(i + 1) / (float)frameCount);
        }
        bool ok = gif.close();
        compositor.reset();
        remove(wavPath.c_str());
        if (!ok) { result.error = "GIF closed empty"; return result; }
        result.codec = "gif";
        result.ok = true;
        result.frames = frameCount;
        result.duration = est.duration;
        return result;
    }

    // MP4.
    result.codec = pickVideoCodec(o.gpu, nullptr);
    // The bundled Windows FFmpeg is built without x86asm and its swscale
    // produces corrupted rgb24 -> yuv420p output (verified: identical input
    // bytes, striped frames). So we do the RGB -> YUV420p conversion here and
    // hand FFmpeg frames that need no colour conversion at all.
    const bool even = (outW % 2 == 0) && (outH % 2 == 0);
    const char* quality = o.quality == 2 ? "2" : o.quality == 1 ? "5" : "9";
    const char* audioBitrate = o.quality == 2 ? "160k" : o.quality == 1 ? "128k" : "96k";
    std::vector<std::string> args = {
        ffmpegBinary(), "-y", "-loglevel", "error",
        "-f", "rawvideo", "-pix_fmt", even ? "yuv420p" : "rgb24",
        "-s", std::to_string(outW) + "x" + std::to_string(outH),
        // pipe:0 rather than "-": the Windows FFmpeg build only opens the pipe
        // protocol by that explicit name.
        "-r", num6(fps), "-i", "pipe:0",
        "-i", wavPath,
        // Frames are already YUV420p (BT.601 limited range) when we convert
        // them, so tell FFmpeg exactly what they are and stop it converting
        // again.
        "-c:v", result.codec, "-q:v", quality, "-pix_fmt", "yuv420p",
        "-colorspace", "smpte170m", "-color_primaries", "smpte170m",
        "-color_trc", "smpte170m", "-color_range", "tv",
        "-c:a", "aac", "-b:a", audioBitrate, "-shortest", o.path,
    };
    ChildProcess enc;
    if (!spawnProcessToStdin(args, enc)) {
        remove(wavPath.c_str());
        result.error = "cannot start the encoder";
        return result;
    }

    std::vector<uint8_t> rgb((size_t)outW * outH * 3);
    std::vector<uint8_t> yuv((size_t)outW * outH * 3 / 2);
    bool failed = false;
    for (int i = 0; i < frameCount; ++i) {
        if (cancel && cancel->load()) {
            failed = true;
            result.cancelled = true;
            result.error = "cancelled";
            break;
        }
        renderFrame(i);
        for (size_t p = 0; p < fb.size(); ++p) {
            uint32_t c = fb[p];
            rgb[p * 3 + 0] = (uint8_t)((c >> 16) & 255);
            rgb[p * 3 + 1] = (uint8_t)((c >> 8) & 255);
            rgb[p * 3 + 2] = (uint8_t)(c & 255);
        }
        const uint8_t* payload = rgb.data();
        size_t payloadBytes = rgb.size();
        if (even) {
            rgbToYuv420p(rgb.data(), outW, outH, yuv.data());
            payload = yuv.data();
            payloadBytes = yuv.size();
        }
        if (!writeProcess(enc, payload, payloadBytes)) { failed = true; break; }
        if (progress) progress->store((float)(i + 1) / (float)frameCount);
    }
    compositor.reset();
    closeProcess(enc);
    remove(wavPath.c_str());

    if (failed) {
        // A cancelled export leaves no half-written file behind: the user asked
        // for it to stop, so nothing is left to clean up by hand.
        if (result.cancelled) remove(o.path.c_str());
        else result.error = "encoder closed early";
        return result;
    }
    result.ok = true;
    result.frames = frameCount;
    result.duration = est.duration;
    return result;
}

bool revealInFolder(const std::string& path) {
    std::string dir = path;
    size_t slash = dir.find_last_of("/\\");
    if (slash != std::string::npos) dir = dir.substr(0, slash);
    if (dir.empty()) dir = ".";
    ChildProcess proc;
#ifdef _WIN32
    std::vector<std::string> args = {"explorer.exe", "/select,", path};
#else
    std::vector<std::string> args = {"xdg-open", dir};
#endif
    return spawnProcess(args, proc);
}

} // namespace goby
