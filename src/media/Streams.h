// Decoding. FFmpeg runs as a child process and streams raw frames/PCM to us on
// a pipe; the editor never links libav directly at this stage. That keeps the
// first milestone dependency-free and makes the decode path identical on
// Windows later (ship ffmpeg.exe, same arguments).
#pragma once

#include <atomic>
#include <cstdint>
#include <deque>
#include <mutex>
#include <condition_variable>
#include <string>
#include <thread>
#include <vector>

namespace goby {

std::string ffmpegBinary();

// Decodes a short mono summary of the file and returns normalised peaks for the
// audio lane. Same fork/exec path, so no shell is involved.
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

    int fd_ = -1;
    int pid_ = -1;
    int width_ = 0, height_ = 0;
    double fps_ = 30.0;
    std::thread thread_;
    std::mutex mutex_;
    std::condition_variable cv_;
    std::deque<VideoFrame> queue_;
    std::atomic<bool> running_{false};
    std::atomic<bool> eof_{false};
};

class AudioOut {
public:
    bool open(int sampleRate, int channels);
    void write(const int16_t* samples, int frames);
    void close();
    bool realDevice() const { return realDevice_; }

private:
    void* pcm_ = nullptr;
    int rate_ = 48000;
    int channels_ = 2;
    bool realDevice_ = false;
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
    int fd_ = -1;
    int pid_ = -1;
    std::thread thread_;
    std::atomic<bool> running_{false};
    std::atomic<double> peak_{0.0};
    AudioOut out_;
};

} // namespace goby
