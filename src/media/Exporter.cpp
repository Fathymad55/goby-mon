#include "media/Exporter.h"

#include "media/Streams.h"
#include "platform/Process.h"
#include "ui/Painter.h"

#include <algorithm>
#include <cmath>
#include <cstdio>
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
        for (const auto& c : model.tracks[ti].clips)
            if (t >= c.start && t < c.start + c.duration) {
                if (trackIndex) *trackIndex = ti;
                return &c;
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
    std::vector<std::string> args = {
        ffmpegBinary(), "-y", "-loglevel", "error",
        "-f", "rawvideo", "-pix_fmt", "rgb24",
        "-s", std::to_string(width) + "x" + std::to_string(height),
        "-r", num6(fps), "-i", "-",
        "-i", wavPath,
        "-c:v", result.codec, "-q:v", "3", "-pix_fmt", "yuv420p",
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
    std::vector<uint8_t> rgb((size_t)width * height * 3);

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

        for (size_t p = 0; p < fb.size(); ++p) {
            uint32_t c = fb[p];
            rgb[p * 3 + 0] = (uint8_t)((c >> 16) & 255);
            rgb[p * 3 + 1] = (uint8_t)((c >> 8) & 255);
            rgb[p * 3 + 2] = (uint8_t)(c & 255);
        }
        if (!writeProcess(enc, rgb.data(), rgb.size())) { failed = true; break; }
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
