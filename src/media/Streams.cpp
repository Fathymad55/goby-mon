#include "media/Streams.h"

#include "platform/Paths.h"
#include "platform/Process.h"

#include <algorithm>
#include <chrono>
#include <cmath>
#include <cstdio>
#include <cstdlib>
#include <cstring>
#include <memory>

#ifndef _WIN32
#include <unistd.h>
#endif

namespace goby {

std::string ffmpegBinary() {
    if (const char* env = std::getenv("GOBY_FFMPEG")) return env;
#ifdef _WIN32
    std::string beside = findAsset("ffmpeg.exe");
    if (!beside.empty()) return beside;
    return "ffmpeg.exe";
#else
    std::string beside = findAsset("ffmpeg");
    if (!beside.empty()) return beside;
    if (::access("/opt/instinct/media/bin/ffmpeg", X_OK) == 0) return "/opt/instinct/media/bin/ffmpeg";
    return "ffmpeg";
#endif
}

// FFmpeg writes a RIFF/WAVE header before the samples. Skip it so the readers
// see raw PCM. Using the wav muxer instead of raw s16le keeps the app working
// with both the full FFmpeg build and the small one we ship for Windows.
bool skipWavHeader(ChildProcess& proc) {
    char hdr[12];
    size_t got = 0;
    while (got < 12) {
        long n = readProcess(proc, hdr + got, 12 - got);
        if (n <= 0) return false;
        got += (size_t)n;
    }
    if (memcmp(hdr, "RIFF", 4) != 0 || memcmp(hdr + 8, "WAVE", 4) != 0) return false;
    std::vector<char> junk(4096);
    for (;;) {
        char ch[8];
        got = 0;
        while (got < 8) {
            long n = readProcess(proc, ch + got, 8 - got);
            if (n <= 0) return false;
            got += (size_t)n;
        }
        uint32_t size = (uint32_t)(unsigned char)ch[4] | ((uint32_t)(unsigned char)ch[5] << 8) |
                        ((uint32_t)(unsigned char)ch[6] << 16) | ((uint32_t)(unsigned char)ch[7] << 24);
        if (memcmp(ch, "data", 4) == 0) return true;
        size_t skip = (size_t)size + (size & 1);
        while (skip > 0) {
            size_t want = skip < junk.size() ? skip : junk.size();
            long n = readProcess(proc, junk.data(), want);
            if (n <= 0) return false;
            skip -= (size_t)n;
        }
    }
}

std::string num6(double v) {
    char buf[64];
    snprintf(buf, sizeof buf, "%.6f", v);
    return buf;
}

// ------------------------------------------------------------------ VideoStream

bool VideoStream::start(const std::string& path, double startAt, int width, int height, double fps) {
    stop();
    width_ = width;
    height_ = height;
    fps_ = fps;
    std::vector<std::string> args = {ffmpegBinary(), "-nostdin", "-loglevel", "error"};
    // A still image is a one-frame file: asking FFmpeg to seek even to 0 makes
    // it jump past the only frame and produce nothing, so no seek at all.
    if (startAt > 0.0) {
        args.push_back("-ss");
        args.push_back(num6(startAt));
    }
    args.insert(args.end(), {"-i", path,
        "-an",
        "-vf", "scale=" + std::to_string(width) + ":" + std::to_string(height) + ":flags=bilinear",
        "-r", num6(fps),
        "-f", "rawvideo", "-pix_fmt", "rgb24", "-"});
    auto* proc = new ChildProcess();
    if (!spawnProcess(args, *proc)) { delete proc; return false; }
    proc_ = proc;
    running_ = true;
    thread_ = std::thread(&VideoStream::readerLoop, this);
    return true;
}

void VideoStream::stop() {
    running_ = false;
    cv_.notify_all();
    if (proc_) {
        closeProcess(*(ChildProcess*)proc_);
        delete (ChildProcess*)proc_;
        proc_ = nullptr;
    }
    if (thread_.joinable()) thread_.join();
    std::lock_guard<std::mutex> lk(mutex_);
    queue_.clear();
}

void VideoStream::readerLoop() {
    ChildProcess* proc = (ChildProcess*)proc_;
    const size_t frameBytes = (size_t)width_ * height_ * 3;
    std::vector<uint8_t> raw(frameBytes);
    std::vector<uint32_t> rgba((size_t)width_ * height_);
    long index = 0;
    // Diagnostics: GOBY_READ_CHUNK limits each read, GOBY_DUMP_FRAMES writes the
    // first frames exactly as they arrived so they can be compared byte for byte.
    size_t readChunk = frameBytes;
    if (const char* c = std::getenv("GOBY_READ_CHUNK")) {
        long v = atol(c);
        if (v > 0) readChunk = (size_t)v;
    }
    const char* dumpPath = std::getenv("GOBY_DUMP_FRAMES");
    while (running_) {
        size_t got = 0;
        while (got < frameBytes) {
            size_t want = frameBytes - got;
            if (want > readChunk) want = readChunk;
            long n = readProcess(*proc, raw.data() + got, want);
            if (n <= 0) { running_ = false; cv_.notify_all(); return; }
            got += (size_t)n;
        }
        if (dumpPath && index < 3) {
            char path[512];
            snprintf(path, sizeof path, "%s-%ld.rgb", dumpPath, index);
            FILE* f = fopen(path, "wb");
            if (f) { fwrite(raw.data(), 1, frameBytes, f); fclose(f); }
        }
        for (size_t i = 0, p = 0; i < rgba.size(); ++i, p += 3)
            rgba[i] = ((uint32_t)raw[p] << 16) | ((uint32_t)raw[p + 1] << 8) | raw[p + 2];

        VideoFrame f;
        f.w = width_;
        f.h = height_;
        f.time = (double)index / fps_;
        f.pixels = rgba;
        ++index;

        std::unique_lock<std::mutex> lk(mutex_);
        cv_.wait(lk, [&] { return !running_ || queue_.size() < 4; });
        if (!running_) return;
        queue_.push_back(std::move(f));
        cv_.notify_all();
    }
}

bool VideoStream::pull(VideoFrame& out) {
    std::unique_lock<std::mutex> lk(mutex_);
    cv_.wait(lk, [&] { return !queue_.empty() || !running_; });
    if (queue_.empty()) return false;
    out = std::move(queue_.front());
    queue_.pop_front();
    cv_.notify_all();
    return true;
}

// ------------------------------------------------------------------ AudioStream

bool AudioStream::start(const std::string& path, double startAt, int sampleRate) {
    stop();
    std::vector<std::string> args = {
        ffmpegBinary(), "-nostdin", "-loglevel", "error",
        "-ss", num6(startAt), "-i", path,
        "-vn", "-f", "wav", "-ar", std::to_string(sampleRate), "-ac", "2", "-",
    };
    auto* proc = new ChildProcess();
    if (!spawnProcess(args, *proc)) { delete proc; return false; }
    if (!skipWavHeader(*proc) || !out_.open(sampleRate, 2)) {
        closeProcess(*proc);
        delete proc;
        return false;
    }
    proc_ = proc;
    running_ = true;
    peak_ = 0.0;
    thread_ = std::thread(&AudioStream::readerLoop, this);
    return true;
}

void AudioStream::stop() {
    running_ = false;
    if (proc_) {
        closeProcess(*(ChildProcess*)proc_);
        delete (ChildProcess*)proc_;
        proc_ = nullptr;
    }
    if (thread_.joinable()) thread_.join();
    out_.close();
    peak_ = 0.0;
}

void AudioStream::readerLoop() {
    ChildProcess* proc = (ChildProcess*)proc_;
    const int framesPerChunk = 1024;
    std::vector<int16_t> buf((size_t)framesPerChunk * 2);
    while (running_) {
        size_t want = buf.size() * sizeof(int16_t);
        size_t got = 0;
        while (got < want) {
            long n = readProcess(*proc, (char*)buf.data() + got, want - got);
            if (n <= 0) { running_ = false; return; }
            got += (size_t)n;
        }
        int frames = (int)(got / (sizeof(int16_t) * 2));
        int peak = 0;
        for (int i = 0; i < frames * 2; ++i) peak = std::max(peak, std::abs((int)buf[i]));
        peak_ = (double)peak / 32768.0;
        out_.write(buf.data(), frames);
    }
}

// ------------------------------------------------------------------ peaks

std::vector<float> decodePeaks(const std::string& path, int buckets) {
    std::vector<float> peaks(buckets, 0.0f);
    if (path.empty() || buckets <= 0) return peaks;
    std::vector<std::string> args = {
        ffmpegBinary(), "-nostdin", "-loglevel", "error", "-i", path,
        "-vn", "-ac", "1", "-ar", "8000", "-t", "60", "-f", "wav", "-",
    };
    ChildProcess proc;
    if (!spawnProcess(args, proc)) return peaks;
    if (!skipWavHeader(proc)) { closeProcess(proc); return peaks; }
    std::vector<int16_t> all;
    int16_t chunk[4096];
    long n;
    while ((n = readProcess(proc, chunk, sizeof chunk)) > 0)
        all.insert(all.end(), chunk, chunk + n / (long)sizeof(int16_t));
    closeProcess(proc);
    if (all.empty()) return peaks;
    size_t per = std::max<size_t>(1, all.size() / (size_t)buckets);
    for (int b = 0; b < buckets; ++b) {
        size_t begin = (size_t)b * per;
        size_t end = std::min(all.size(), begin + per);
        int peak = 0;
        for (size_t i = begin; i < end; ++i) peak = std::max(peak, std::abs((int)all[i]));
        peaks[(size_t)b] = std::min(1.0f, (float)peak / 32768.0f * 1.8f);
    }
    return peaks;
}

} // namespace goby
