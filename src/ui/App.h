// The editor shell: layout, input, playback state and drawing. It talks to the
// model (core), the decoders (media) and a platform window, and owns no OS code.
#pragma once

#include "core/Model.h"
#include "media/Streams.h"
#include "platform/Window.h"
#include "ui/Painter.h"
#include "ui/TextShaper.h"

#include <atomic>
#include <chrono>
#include <mutex>
#include <string>
#include <thread>
#include <vector>

namespace goby {

class App {
public:
    bool init(int width, int height, const std::string& mediaA, const std::string& mediaB);
    void handleEvent(const InputEvent& ev);
    void update();
    void draw();
    uint32_t* framebuffer() { return fb_; }
    bool wantsQuit() const { return quit_; }

private:
    struct Layout {
        int headerH = 44;
        int leftW = 208;
        int rightW = 246;
        int transportH = 48;
        int timelineH = 296;
        int rulerH = 26;
        int laneX = 108;
        int trackH = 62;
        int timelineTop = 0;
        int transportTop = 0;
        int contentTop = 0;
        int contentBottom = 0;
        int previewX = 0, previewW = 0, previewY = 0, previewH = 0;
    };

    Layout layout() const;
    void drawHeader(Painter& p, const Layout& L);
    void drawMediaPanel(Painter& p, const Layout& L);
    void drawPreview(Painter& p, const Layout& L);
    void drawInspector(Painter& p, const Layout& L);
    void drawTransport(Painter& p, const Layout& L);
    void drawTimeline(Painter& p, const Layout& L);

    double timeAtX(int x) const;
    int xAtTime(double t) const;
    int trackAtY(int y, const Layout& L) const;
    void selectClip(int track, int index);
    void seek(double t);
    void togglePlay();
    void startPlayback(double from);
    void stopPlayback();
    double clockNow() const;
    double currentTime() const;
    void playerLoop();
    void retargetIfNeeded();

    TimelineModel model_;
    Painter* painter_ = nullptr;
    Font font_;
    TextShaper shaper_;
    uint32_t* fb_ = nullptr;
    int width_ = 1280, height_ = 800;

    double zoom_ = 52.0;    // pixels per second
    double scroll_ = 0.0;   // seconds at the left edge of the lanes

    int selTrack_ = -1, selClip_ = -1;

    enum class Drag { None, Clip, Scrub };
    Drag drag_ = Drag::None;
    int dragTrack_ = -1, dragClip_ = -1;
    double dragGrab_ = 0.0;
    bool dragMoved_ = false;

    bool playing_ = false;
    double playFrom_ = 0.0;
    std::chrono::steady_clock::time_point wallStart_{};

    VideoStream video_;
    AudioStream audio_;
    std::thread playerThread_;
    std::atomic<bool> playerRun_{false};
    std::mutex frameMutex_;
    VideoFrame frame_;
    bool hasFrame_ = false;
    double frameTime_ = 0.0;
    std::string videoClipId_;

    std::vector<float> peaksA_, peaksB_;
    std::string mediaA_, mediaB_;
    bool quit_ = false;
    bool dirty_ = true;
};

} // namespace goby
