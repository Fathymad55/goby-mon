// Decoding. FFmpeg runs as a child process and streams raw frames/PCM to us on
// a pipe; the editor never links libav. Same code path on Linux and Windows
// (ship ffmpeg.exe beside the app), and no shell is involved in the spawn.
#pragma once

#include "platform/Audio.h"

#include <atomic>
#include <condition_variable>
#include <cstdint>
#include <deque>
#include <mutex>
#include <string>
#include <thread>
#include <vector>

namespace goby {

std::string ffmpegBinary();

struct ChildProcess;
bool skipWavHeader(ChildProcess& proc);
std::string num6(double v);

// Normalised peaks for the audio lane, decoded from the real file.
std::vector<float> decodePeaks(const std::string& path, int buckets);

struct VideoFrame {
    int w = 0, h = 0;
    double time = 0.0;             // seconds from the requested start
    std::vector<uint32_t> pixels;  // 0x00RRGGBB, top-down
};

class VideoStream {
public:
    ~VideoStream() { stop(); }
    bool start(const std::string& path, double startAt, int width, int height, double fps);
    void stop();
    // Blocks until a frame is ready. Returns false at end of stream.
    bool pull(VideoFrame& out);
    bool running() const { return running_.load(); }

private:
    void readerLoop();

    void* proc_ = nullptr;
    int width_ = 0, height_ = 0;
    double fps_ = 30.0;
    std::thread thread_;
    std::mutex mutex_;
    std::condition_variable cv_;
    std::deque<VideoFrame> queue_;
    std::atomic<bool> running_{false};
};

class AudioStream {
public:
    ~AudioStream() { stop(); }
    bool start(const std::string& path, double startAt, int sampleRate = 48000);
    void stop();
    double peak() const { return peak_.load(); }
    bool active() const { return running_.load(); }

private:
    void readerLoop();
    void* proc_ = nullptr;
    std::thread thread_;
    std::atomic<bool> running_{false};
    std::atomic<double> peak_{0.0};
    AudioOut out_;
};

} // namespace goby
