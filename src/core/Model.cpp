#include "core/Model.h"

#include <algorithm>
#include <cmath>
#include <cstdio>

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

bool TimelineModel::splitClip(int trackIndex, int clipIndex, Seconds at) {
    if (trackIndex < 0 || trackIndex >= (int)tracks.size()) return false;
    auto& clips = tracks[trackIndex].clips;
    if (clipIndex < 0 || clipIndex >= (int)clips.size()) return false;
    Clip& c = clips[clipIndex];
    if (at <= c.start + 0.01 || at >= c.start + c.duration - 0.01) return false;

    Clip right = c;
    right.id = c.id + "-b";
    right.start = at;
    right.duration = c.start + c.duration - at;
    right.inPoint = c.inPoint + (at - c.start);
    c.duration = at - c.start;
    clips.insert(clips.begin() + clipIndex + 1, right);
    return true;
}

int TimelineModel::duplicateClip(int trackIndex, int clipIndex) {
    if (trackIndex < 0 || trackIndex >= (int)tracks.size()) return -1;
    auto& clips = tracks[trackIndex].clips;
    if (clipIndex < 0 || clipIndex >= (int)clips.size()) return -1;
    Clip copy = clips[clipIndex];
    copy.id = copy.id + "-copy";
    copy.start = clips[clipIndex].start + clips[clipIndex].duration;
    clips.insert(clips.begin() + clipIndex + 1, copy);
    return clipIndex + 1;
}

bool TimelineModel::removeClip(int trackIndex, int clipIndex) {
    if (trackIndex < 0 || trackIndex >= (int)tracks.size()) return false;
    auto& clips = tracks[trackIndex].clips;
    if (clipIndex < 0 || clipIndex >= (int)clips.size()) return false;
    clips.erase(clips.begin() + clipIndex);
    return true;
}

int TimelineModel::addTrack(TrackKind kind) {
    Track t;
    t.kind = kind;
    char name[8];
    int videoCount = 0, audioCount = 0;
    for (const auto& tr : tracks) {
        if (tr.kind == TrackKind::Video) ++videoCount; else ++audioCount;
    }
    if (kind == TrackKind::Video) snprintf(name, sizeof name, "V%d", videoCount + 1);
    else snprintf(name, sizeof name, "A%d", audioCount + 1);
    t.name = name;
    tracks.insert(tracks.begin(), t);   // video tracks stack upward, like Camtasia
    return 0;
}

void TimelineModel::applyCameraPreset(Clip& c, int preset) {
    c.camera.clear();
    double d = c.duration;
    auto key = [&](double t, double x, double y, double s) {
        CameraKey k;
        k.t = t; k.posX = x; k.posY = y; k.scale = s;
        c.camera.push_back(k);
    };
    switch (preset) {
        case 0:  // still
            break;
        case 1:  // push in
            key(0.0, 0.5, 0.5, 1.0);
            key(d, 0.5, 0.5, 1.18);
            break;
        case 2:  // pull out
            key(0.0, 0.5, 0.5, 1.18);
            key(d, 0.5, 0.5, 1.0);
            break;
        case 3:  // pan left to right
            key(0.0, 0.42, 0.5, 1.1);
            key(d, 0.58, 0.5, 1.1);
            break;
        case 4:  // tilt up
            key(0.0, 0.5, 0.56, 1.12);
            key(d, 0.5, 0.44, 1.12);
            break;
        case 5:  // travel down a tall board
            key(0.0, 0.5, 0.32, 1.15);
            key(d, 0.5, 0.68, 1.15);
            break;
        default:
            break;
    }
}

void TimelineModel::cameraAt(const Clip& c, double t, double* posX, double* posY, double* scale) const {
    *posX = c.posX;
    *posY = c.posY;
    *scale = c.scale;
    if (c.camera.empty()) return;
    double local = t - c.start;
    const CameraKey* a = &c.camera.front();
    const CameraKey* b = &c.camera.back();
    if (local <= a->t) { b = a; }
    else if (local >= b->t) { a = b; }
    else {
        for (size_t i = 0; i + 1 < c.camera.size(); ++i) {
            if (local >= c.camera[i].t && local <= c.camera[i + 1].t) {
                a = &c.camera[i];
                b = &c.camera[i + 1];
                break;
            }
        }
    }
    double span = b->t - a->t;
    double f = span > 1e-6 ? (local - a->t) / span : 0.0;
    f = f < 0.0 ? 0.0 : (f > 1.0 ? 1.0 : f);
    *posX = a->posX + (b->posX - a->posX) * f;
    *posY = a->posY + (b->posY - a->posY) * f;
    *scale = a->scale + (b->scale - a->scale) * f;
}

int TimelineModel::moveClipToTrack(int fromTrack, int clipIndex, int toTrack) {
    if (fromTrack < 0 || fromTrack >= (int)tracks.size()) return -1;
    if (toTrack < 0 || toTrack >= (int)tracks.size()) return -1;
    if (fromTrack == toTrack) return clipIndex;
    auto& from = tracks[fromTrack].clips;
    if (clipIndex < 0 || clipIndex >= (int)from.size()) return -1;
    Clip moved = from[clipIndex];
    from.erase(from.begin() + clipIndex);
    moved.kind = tracks[toTrack].kind;
    auto& to = tracks[toTrack].clips;
    to.push_back(moved);
    std::sort(to.begin(), to.end(), [](const Clip& a, const Clip& b) { return a.start < b.start; });
    for (int i = 0; i < (int)to.size(); ++i)
        if (to[i].id == moved.id) return i;
    return -1;
}

int TimelineModel::addTextClip(int trackIndex, Seconds at, Seconds duration) {
    if (trackIndex < 0 || trackIndex >= (int)tracks.size()) return -1;
    if (duration <= 0.0) return -1;
    Clip c;
    c.type = ClipType::Text;
    c.kind = tracks[trackIndex].kind;
    c.start = std::max(0.0, at);
    c.duration = duration;
    c.name = "نص";
    c.color = 0xffb07ad4;
    c.id = "text-" + std::to_string((long)(c.start * 1000)) + "-" +
           std::to_string(tracks[trackIndex].clips.size());
    tracks[trackIndex].clips.push_back(c);
    std::sort(tracks[trackIndex].clips.begin(), tracks[trackIndex].clips.end(),
              [](const Clip& a, const Clip& b) { return a.start < b.start; });
    for (int i = 0; i < (int)tracks[trackIndex].clips.size(); ++i)
        if (tracks[trackIndex].clips[i].id == c.id) return i;
    return -1;
}

int TimelineModel::addImageClip(int trackIndex, Seconds at, Seconds duration, const std::string& path) {
    if (trackIndex < 0 || trackIndex >= (int)tracks.size()) return -1;
    if (duration <= 0.0 || path.empty()) return -1;
    Clip c;
    c.type = ClipType::Image;
    c.kind = tracks[trackIndex].kind;
    c.srcPath = path;
    c.start = std::max(0.0, at);
    c.duration = duration;
    size_t slash = path.find_last_of("/\\");
    c.name = slash == std::string::npos ? path : path.substr(slash + 1);
    c.color = 0xff4a9e7f;
    c.id = "img-" + std::to_string((long)(c.start * 1000)) + "-" +
           std::to_string(tracks[trackIndex].clips.size());
    tracks[trackIndex].clips.push_back(c);
    std::sort(tracks[trackIndex].clips.begin(), tracks[trackIndex].clips.end(),
              [](const Clip& a, const Clip& b) { return a.start < b.start; });
    for (int i = 0; i < (int)tracks[trackIndex].clips.size(); ++i)
        if (tracks[trackIndex].clips[i].id == c.id) return i;
    return -1;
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
