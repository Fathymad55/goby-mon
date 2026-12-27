// Composes one frame: every visual layer at a timeline time, with its
// transform, camera move and incoming transition. The preview and the exporter
// both call this, so the file matches the picture.
#pragma once

#include "core/Model.h"
#include "media/Streams.h"
#include "ui/TextShaper.h"

#include <memory>
#include <string>
#include <unordered_map>
#include <vector>

namespace goby {

class Painter;

class Compositor {
public:
    ~Compositor();
    // Drops every open decoder (call when the timeline jumps).
    void reset();
    // Paints the frame at time t into p, whose buffer is w x h.
    void render(const TimelineModel& model, double t, Painter& p, int w, int h, double fps);

private:
    struct Decoder {
        std::unique_ptr<VideoStream> stream;
        double lastTime = -1.0;
        std::vector<uint32_t> lastFrame;
        int lastW = 0, lastH = 0;
    };
    std::unordered_map<std::string, Decoder> decoders_;
    std::vector<uint32_t> layer_;
    // A group's clips accumulate here (premultiplied, alpha in the top byte)
    // before the group meets the frame in one mix.
    std::vector<uint32_t> groupAcc_;
    bool inGroup_ = false;
    TextShaper shaper_;
    VideoFrame frameScratch_;
    const VideoFrame* frameFor(const Clip& c, double t, int w, int h, double fps);
    // Composites the scratch layer onto the frame with the clip's alpha, its
    // blend mode and the transition mask. Text and charts both go through it,
    // so neither grows its own copy of the masking rules.
    void compositeLayer(Painter& p, int w, int h, int a255, int blendMode, int maskType,
                        double maskP, const Mask* mask = nullptr, double maskLocal = 0.0);
    void drawClip(const Clip& c, double t, Painter& p, int w, int h, double fps, double extraAlpha,
                  double extraScale, double offX, double offY, double extraRot, int maskType,
                  double maskP, double blur);
    // One clip at time t, with its incoming transition: the single path the
    // plain pass and the group pass both take.
    void drawOne(const std::vector<Clip>& clips, const Clip& c, double t, Painter& p, int w, int h,
                 double fps);
    // A whole group as one layer, then that layer mixed into the frame.
    void drawGroup(const TimelineModel& model, int group, const GroupFx& fx, double t, Painter& p,
                   int w, int h, double fps);
    // Every visual pixel goes through here, so a group can hold its clips back
    // until the group is complete.
    void putPixel(Painter& p, size_t idx, uint32_t s, int a255, int blendMode);
    void glow(Painter& p, int w, int h, double amount);
};

} // namespace goby
