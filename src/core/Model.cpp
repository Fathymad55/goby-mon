#include "core/Model.h"

#include <algorithm>
#include <cmath>

namespace goby {

Seconds TimelineModel::duration() const {
    Seconds end = 0.0;
    for (const auto& tr : tracks)
        for (const auto& c : tr.clips)
            end = std::max(end, c.start + c.duration);
    return end;
}

Clip* TimelineModel::clipAt(int trackIndex, Seconds t) {
    if (trackIndex < 0 || trackIndex >= (int)tracks.size()) return nullptr;
    auto& clips = tracks[trackIndex].clips;
    for (size_t i = 0; i < clips.size(); ++i) {
        Clip& c = clips[i];
        if (t >= c.start && t < c.start + c.duration) return &c;
    }
    return nullptr;
}

Seconds TimelineModel::snap(Seconds t, double tol, const Clip* ignore) const {
    double best = t;
    double bestDist = tol;
    auto consider = [&](double candidate) {
        double d = std::fabs(candidate - t);
        if (d < bestDist) { bestDist = d; best = candidate; }
    };
    consider(0.0);
    consider(playhead);
    for (const auto& tr : tracks) {
        for (const auto& c : tr.clips) {
            if (&c == ignore) continue;
            consider(c.start);
            consider(c.start + c.duration);
        }
    }
    return best;
}

Seconds TimelineModel::moveClip(int trackIndex, int clipIndex, Seconds newStart) {
    if (trackIndex < 0 || trackIndex >= (int)tracks.size()) return 0.0;
    auto& clips = tracks[trackIndex].clips;
    if (clipIndex < 0 || clipIndex >= (int)clips.size()) return 0.0;
    clips[clipIndex].start = std::max(0.0, newStart);
    return clips[clipIndex].start;
}

TimelineModel TimelineModel::demoProject(const std::string& a, const std::string& b) {
    TimelineModel m;
    m.tracks.push_back(Track{"V2", TrackKind::Video, {}});
    m.tracks.push_back(Track{"V1", TrackKind::Video, {}});
    m.tracks.push_back(Track{"A1", TrackKind::Audio, {}});

    Clip c1;
    c1.id = "clip-1";
    c1.name = "اللقطة الأولى";
    c1.srcPath = a;
    c1.start = 0.0;
    c1.duration = 8.0;
    c1.color = 0xff4a7fd4;

    Clip c2;
    c2.id = "clip-2";
    c2.name = "اللقطة التانية";
    c2.srcPath = b;
    c2.start = 9.5;
    c2.duration = 6.5;
    c2.color = 0xffd4794a;

    Clip c3;
    c3.id = "clip-3";
    c3.name = "الموسيقى";
    c3.srcPath = a;
    c3.start = 0.5;
    c3.duration = 15.0;
    c3.kind = TrackKind::Audio;
    c3.color = 0xff3f9e6b;

    m.tracks[1].clips.push_back(c1);
    m.tracks[0].clips.push_back(c2);
    m.tracks[2].clips.push_back(c3);
    return m;
}

} // namespace goby
