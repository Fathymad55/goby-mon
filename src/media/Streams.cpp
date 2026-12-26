#include "media/Streams.h"

#include <alsa/asoundlib.h>
#include <sys/wait.h>
#include <unistd.h>

#include <chrono>
#include <cmath>
#include <cstdlib>
#include <cstring>

namespace goby {

std::string ffmpegBinary() {
    if (const char* env = std::getenv("GOBY_FFMPEG")) return env;
    if (::access("/opt/instinct/media/bin/ffmpeg", X_OK) == 0) return "/opt/instinct/media/bin/ffmpeg";
    return "ffmpeg";
}

// fork/exec with stdout wired to a pipe. No shell, so a file name can never be
// interpreted as a command.
static bool spawn(const std::vector<std::string>& args, int& outFd, int& outPid) {
    int fds[2];
    if (pipe(fds) != 0) return false;
    pid_t pid = fork();
    if (pid < 0) { close(fds[0]); close(fds[1]); return false; }
    if (pid == 0) {
        dup2(fds[1], STDOUT_FILENO);
        int devnull = open("/dev/null", 1 /*O_WRONLY*/);
        if (devnull >= 0) dup2(devnull, STDERR_FILENO);
        close(fds[0]);
        close(fds[1]);
        std::vector<char*> argv;
        argv.reserve(args.size() + 1);
        for (const auto& a : args) argv.push_back(const_cast<char*>(a.c_str()));
        argv.push_back(nullptr);
        execvp(argv[0], argv.data());
        _exit(127);
    }
    close(fds[1]);
    outFd = fds[0];
    outPid = (int)pid;
    return true;
}

static void reap(int pid) {
    if (pid > 0) waitpid(pid, nullptr, 0);
}

static std::string num(double v) {
    char buf[64];
    snprintf(buf, sizeof buf, "%.6f", v);
    return buf;
}

// ---------------------------------------------------------------- VideoStream

bool VideoStream::start(const std::string& path, double startAt, int width, int height, double fps) {
    stop();
    width_ = width;
    height_ = height;
    fps_ = fps;
    std::vector<std::string> args = {
        ffmpegBinary(), "-nostdin", "-loglevel", "error",
        "-ss", num(startAt), "-i", path,
        "-an",
        "-vf", "scale=" + std::to_string(width) + ":" + std::to_string(height) + ":flags=bilinear",
        "-r", num(fps),
        "-f", "rawvideo", "-pix_fmt", "rgb24", "-",
    };
    if (!spawn(args, fd_, pid_)) return false;
    running_ = true;
    eof_ = false;
    thread_ = std::thread(&VideoStream::readerLoop, this);
    return true;
}

void VideoStream::stop() {
    running_ = false;
    cv_.notify_all();
    if (fd_ >= 0) { close(fd_); fd_ = -1; }
    if (thread_.joinable()) thread_.join();
    reap(pid_);
    pid_ = -1;
    std::lock_guard<std::mutex> lk(mutex_);
    queue_.clear();
}

void VideoStream::readerLoop() {
    const size_t frameBytes = (size_t)width_ * height_ * 3;
    std::vector<uint8_t> raw(frameBytes);
    std::vector<uint32_t> rgba((size_t)width_ * height_);
    long index = 0;
    while (running_) {
        size_t got = 0;
        while (got < frameBytes) {
            ssize_t n = read(fd_, raw.data() + got, frameBytes - got);
            if (n <= 0) { eof_ = true; running_ = false; cv_.notify_all(); return; }
            got += (size_t)n;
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

// --------------------------------------------------------------------- AudioOut

bool AudioOut::open(int sampleRate, int channels) {
    rate_ = sampleRate;
    channels_ = channels;
    snd_pcm_t* pcm = nullptr;
    if (snd_pcm_open(&pcm, "default", SND_PCM_STREAM_PLAYBACK, 0) == 0) {
        if (snd_pcm_set_params(pcm, SND_PCM_FORMAT_S16_LE, SND_PCM_ACCESS_RW_INTERLEAVED,
                               channels, sampleRate, 1, 80000) == 0) {
            pcm_ = pcm;
            realDevice_ = true;
            return true;
        }
        snd_pcm_close(pcm);
    }
    // Headless machine: keep the pipeline honest by pacing at real time.
    pcm_ = nullptr;
    realDevice_ = false;
    return true;
}

void AudioOut::write(const int16_t* samples, int frames) {
    if (realDevice_ && pcm_) {
        auto* pcm = static_cast<snd_pcm_t*>(pcm_);
        int16_t* p = const_cast<int16_t*>(samples);
        int left = frames;
        while (left > 0) {
            snd_pcm_sframes_t n = snd_pcm_writei(pcm, p, left);
            if (n < 0) {
                if (snd_pcm_recover(pcm, (int)n, 1) < 0) { realDevice_ = false; break; }
                continue;
            }
            p += (size_t)n * channels_;
            left -= (int)n;
        }
        return;
    }
    double seconds = (double)frames / (double)rate_;
    std::this_thread::sleep_for(std::chrono::duration<double>(seconds));
}

void AudioOut::close() {
    if (realDevice_ && pcm_) snd_pcm_close(static_cast<snd_pcm_t*>(pcm_));
    pcm_ = nullptr;
    realDevice_ = false;
}

// ------------------------------------------------------------------ AudioStream

bool AudioStream::start(const std::string& path, double startAt, int sampleRate) {
    stop();
    std::vector<std::string> args = {
        ffmpegBinary(), "-nostdin", "-loglevel", "error",
        "-ss", num(startAt), "-i", path,
        "-vn", "-f", "s16le", "-ar", std::to_string(sampleRate), "-ac", "2", "-",
    };
    if (!spawn(args, fd_, pid_)) return false;
    if (!out_.open(sampleRate, 2)) return false;
    running_ = true;
    peak_ = 0.0;
    thread_ = std::thread(&AudioStream::readerLoop, this);
    return true;
}

void AudioStream::stop() {
    running_ = false;
    if (fd_ >= 0) { close(fd_); fd_ = -1; }
    if (thread_.joinable()) thread_.join();
    reap(pid_);
    pid_ = -1;
    out_.close();
    peak_ = 0.0;
}

void AudioStream::readerLoop() {
    const int framesPerChunk = 1024;
    std::vector<int16_t> buf((size_t)framesPerChunk * 2);
    while (running_) {
        size_t want = buf.size() * sizeof(int16_t);
        size_t got = 0;
        while (got < want) {
            ssize_t n = read(fd_, (char*)buf.data() + got, want - got);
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

std::vector<float> decodePeaks(const std::string& path, int buckets) {
    std::vector<float> peaks(buckets, 0.0f);
    if (path.empty() || buckets <= 0) return peaks;
    std::vector<std::string> args = {
        ffmpegBinary(), "-nostdin", "-loglevel", "error", "-i", path,
        "-vn", "-ac", "1", "-ar", "8000", "-t", "60", "-f", "s16le", "-",
    };
    int fd = -1, pid = -1;
    if (!spawn(args, fd, pid)) return peaks;
    std::vector<int16_t> all;
    int16_t chunk[4096];
    ssize_t n;
    while ((n = read(fd, chunk, sizeof chunk)) > 0)
        all.insert(all.end(), chunk, chunk + n / (ssize_t)sizeof(int16_t));
    close(fd);
    reap(pid);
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
