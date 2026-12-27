#include "core/Model.h"

#include <algorithm>
#include <cmath>
#include <cstdio>
#include <fstream>

namespace goby {

double panAt(const Clip& c, double local) {
    if (c.panKeys.empty()) return c.pan;
    const PanKey* a = &c.panKeys.front();
    const PanKey* b = &c.panKeys.back();
    if (local <= a->t) return a->pan;
    if (local >= b->t) return b->pan;
    for (size_t i = 0; i + 1 < c.panKeys.size(); ++i)
        if (local >= c.panKeys[i].t && local <= c.panKeys[i + 1].t) {
            a = &c.panKeys[i];
            b = &c.panKeys[i + 1];
            break;
        }
    double span = b->t - a->t;
    double f = span > 1e-9 ? (local - a->t) / span : 0.0;
    f = std::max(0.0, std::min(1.0, f));
    return a->pan + (b->pan - a->pan) * f;
}

double fadeCurveValue(FadeCurve curve, double p) {
    if (p <= 0.0) return 0.0;
    if (p >= 1.0) return 1.0;
    switch (curve) {
        case FadeCurve::EaseIn: return p * p;
        case FadeCurve::EaseOut: return 1.0 - (1.0 - p) * (1.0 - p);
        case FadeCurve::SCurve: return p * p * (3.0 - 2.0 * p);
        case FadeCurve::Linear:
        default: return p;
    }
}

double volumeAt(const Clip& c, double local) {
    if (c.volKeys.empty()) return c.audioGain;
    const VolKey* a = &c.volKeys.front();
    const VolKey* b = &c.volKeys.back();
    if (local <= a->t) return a->gain;
    if (local >= b->t) return b->gain;
    for (size_t i = 0; i + 1 < c.volKeys.size(); ++i)
        if (local >= c.volKeys[i].t && local <= c.volKeys[i + 1].t) {
            a = &c.volKeys[i];
            b = &c.volKeys[i + 1];
            break;
        }
    double span = b->t - a->t;
    double f = span > 1e-9 ? (local - a->t) / span : 0.0;
    f = std::max(0.0, std::min(1.0, f));
    return a->gain + (b->gain - a->gain) * f;
}

double fadeGainAt(const Clip& c, double local) {
    double g = 1.0;
    if (c.fadeIn > 1e-6 && local < c.fadeIn) {
        double p = local / c.fadeIn;
        g *= fadeCurveValue(c.fadeInCurve, std::max(0.0, std::min(1.0, p)));
    }
    if (c.fadeOut > 1e-6) {
        double fromEnd = c.duration - local;
        if (fromEnd < c.fadeOut) {
            double p = fromEnd / c.fadeOut;
            g *= fadeCurveValue(c.fadeOutCurve, std::max(0.0, std::min(1.0, p)));
        }
    }
    return std::max(0.0, std::min(1.0, g));
}

double clipSourceOffset(const Clip& c, double local) {
    if (local <= 0.0) return 0.0;
    if (c.speedKeys.empty()) return local * c.speed;
    // Keys are kept sorted; the rate ramps linearly between them.
    std::vector<SpeedKey> keys = c.speedKeys;
    std::sort(keys.begin(), keys.end(),
              [](const SpeedKey& a, const SpeedKey& b) { return a.t < b.t; });
    if (keys.front().t > 1e-9) keys.insert(keys.begin(), SpeedKey{0.0, keys.front().speed});
    double offset = 0.0;
    double prevT = 0.0;
    double prevSpeed = keys.front().speed;
    for (size_t i = 1; i < keys.size(); ++i) {
        double t1 = std::min(keys[i].t, local);
        if (t1 > prevT) {
            double f = (keys[i].t > prevT) ? (t1 - prevT) / (keys[i].t - prevT) : 1.0;
            double s1 = prevSpeed + (keys[i].speed - prevSpeed) * f;
            offset += (prevSpeed + s1) * 0.5 * (t1 - prevT);
            prevSpeed = s1;
            prevT = t1;
        }
        if (local <= keys[i].t) return offset;
    }
    // Past the last key: the last rate carries on.
    offset += prevSpeed * (local - prevT);
    return offset;
}

std::string TimelineModel::newClipId(const std::string& prefix) const {
    auto taken = [this](const std::string& id) {
        for (const auto& tr : tracks)
            for (const auto& c : tr.clips)
                if (c.id == id) return true;
        return false;
    };
    int n = 1;
    std::string id;
    do {
        id = prefix + "-" + std::to_string(n++);
    } while (taken(id));
    return id;
}

GroupFx& TimelineModel::fxFor(int group) {
    for (auto& g : groupFx)
        if (g.group == group) return g;
    GroupFx g;
    g.group = group;
    groupFx.push_back(g);
    return groupFx.back();
}

const GroupFx* TimelineModel::findFx(int group) const {
    for (const auto& g : groupFx)
        if (g.group == group) return &g;
    return nullptr;
}

// True when the group asks for anything other than "each clip on its own".
bool TimelineModel::groupHasMix(int group) const {
    const GroupFx* g = findFx(group);
    return g && (g->opacity < 0.999 || g->blend != 0);
}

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
    copy.id = newClipId(copy.id + "-copy");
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
    if (kind == TrackKind::Video) {
        // Video stacks upward, like Camtasia and Premiere.
        tracks.insert(tracks.begin(), t);
        return 0;
    }
    // Audio goes under the last video track, never above it.
    int at = (int)tracks.size();
    for (int i = 0; i < (int)tracks.size(); ++i)
        if (tracks[i].kind == TrackKind::Video) at = i + 1;
    tracks.insert(tracks.begin() + at, t);
    return at;
}

namespace {

struct StylePreset {
    const char* name;
    int sizePx;
    uint32_t color;
    uint32_t paper;
    int paperPad;
    bool bold;
    double posY;
    TextAnim anim;
};

const StylePreset kStyles[] = {
    {"كابشن أبيض", 72, 0xffffffffu, 0, 0, true, 0.82, TextAnim::None},
    {"كابشن أصفر", 76, 0xffffd166u, 0, 0, true, 0.82, TextAnim::None},
    {"كارت أسود", 64, 0xffffffffu, 1, 28, true, 0.80, TextAnim::None},
    {"عنوان كبير", 128, 0xffffffffu, 0, 0, true, 0.45, TextAnim::None},
    {"كريديت", 52, 0xffe8eef7u, 0, 0, false, 0.50, TextAnim::Credits},
    {"كاريوكي", 74, 0xffffffffu, 1, 22, true, 0.84, TextAnim::Karaoke},
    {"آلة كاتبة", 70, 0xffffffffu, 0, 0, true, 0.82, TextAnim::Typewriter},
    {"تظليل أخضر", 72, 0xff0d1b16u, 2, 26, true, 0.82, TextAnim::None},
};

} // namespace

void TimelineModel::applyTextStyle(Clip& c, int styleId) {
    int count = (int)(sizeof(kStyles) / sizeof(kStyles[0]));
    if (styleId < 0 || styleId >= count) return;
    const StylePreset& st = kStyles[styleId];
    c.text.styleId = styleId;
    c.text.sizePx = st.sizePx;
    c.text.color = st.color;
    c.text.paper = st.paper;
    c.text.paperPad = st.paperPad;
    c.text.bold = st.bold;
    c.text.posY = st.posY;
    c.text.anim = st.anim;
    c.text.align = 1;
    c.type = ClipType::Text;
    if (c.name.empty() || c.name == "نص") c.name = st.name;
}

int TimelineModel::addTextBlock(int trackIndex, Seconds at, const std::string& text, int charsPerClip,
                                Seconds clipDuration) {
    if (trackIndex < 0 || trackIndex >= (int)tracks.size() || text.empty()) return -1;
    if (charsPerClip < 10) charsPerClip = 10;
    if (clipDuration < 0.5) clipDuration = 0.5;

    // Break the text into chunks at word boundaries, so a pasted paragraph
    // becomes a run of caption clips instead of one unreadable block.
    std::vector<std::string> chunks;
    std::string current;
    size_t i = 0;
    while (i < text.size()) {
        size_t start = i;
        while (i < text.size() && text[i] != ' ' && text[i] != '\n') ++i;
        std::string word = text.substr(start, i - start);
        if (text[i] == '\n' && !current.empty()) {
            chunks.push_back(current);
            current.clear();
            ++i;
            continue;
        }
        if (!current.empty() && (int)(current.size() + word.size() + 1) > charsPerClip) {
            chunks.push_back(current);
            current = word;
        } else {
            if (!current.empty()) current += " ";
            current += word;
        }
        if (i < text.size()) ++i;
    }
    if (!current.empty()) chunks.push_back(current);

    int firstIndex = -1;
    double t = at;
    for (const auto& chunk : chunks) {
        int idx = addTextClip(trackIndex, t, clipDuration);
        if (idx < 0) continue;
        tracks[trackIndex].clips[idx].text.text = chunk;
        tracks[trackIndex].clips[idx].name = chunk;
        if (firstIndex < 0) firstIndex = idx;
        t += clipDuration;
    }
    return firstIndex;
}

int TimelineModel::importSrt(int trackIndex, const std::string& path, std::string* error) {
    std::ifstream f(path, std::ios::binary);
    if (!f) {
        if (error) *error = "cannot open " + path;
        return -1;
    }
    int count = 0;
    std::string line;
    double from = -1.0, to = -1.0;
    std::string body;
    auto flush = [&]() {
        if (from >= 0.0 && to > from && !body.empty()) {
            int idx = addTextClip(trackIndex, from, to - from);
            if (idx >= 0) {
                std::string clean = body;
                while (!clean.empty() && (clean.back() == '\n' || clean.back() == ' ')) clean.pop_back();
                tracks[trackIndex].clips[idx].text.text = clean;
                tracks[trackIndex].clips[idx].name = clean;
                ++count;
            }
        }
        from = to = -1.0;
        body.clear();
    };
    auto parseTime = [](const std::string& s) {
        int h = 0, m = 0, sec = 0, ms = 0;
        if (sscanf(s.c_str(), "%d:%d:%d,%d", &h, &m, &sec, &ms) < 3) return -1.0;
        return h * 3600.0 + m * 60.0 + sec + ms / 1000.0;
    };
    while (std::getline(f, line)) {
        if (!line.empty() && line.back() == '\r') line.pop_back();
        size_t arrow = line.find("-->");
        if (arrow != std::string::npos) {
            from = parseTime(line.substr(0, arrow));
            to = parseTime(line.substr(arrow + 3));
            continue;
        }
        if (line.empty()) {
            flush();
            continue;
        }
        if (from >= 0.0) {
            if (!body.empty()) body += "\n";
            body += line;
        }
    }
    flush();
    if (count == 0 && error) *error = "no cues found";
    return count;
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
    c.id = newClipId("text");
    tracks[trackIndex].clips.push_back(c);
    std::sort(tracks[trackIndex].clips.begin(), tracks[trackIndex].clips.end(),
              [](const Clip& a, const Clip& b) { return a.start < b.start; });
    for (int i = 0; i < (int)tracks[trackIndex].clips.size(); ++i)
        if (tracks[trackIndex].clips[i].id == c.id) return i;
    return -1;
}

int TimelineModel::addChartClip(int trackIndex, Seconds at, Seconds duration, const Chart& chart) {
    if (trackIndex < 0 || trackIndex >= (int)tracks.size()) return -1;
    if (duration <= 0.0) return -1;
    Clip c;
    c.type = ClipType::Chart;
    c.kind = tracks[trackIndex].kind;
    c.chart = chart;
    c.start = std::max(0.0, at);
    c.duration = duration;
    c.name = chart.title;
    c.color = 0xffc9a227;
    c.id = newClipId("chart");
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
    c.id = newClipId("img");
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

// ------------------------------------------------------- selection and ripples

Clip* TimelineModel::findById(const std::string& id, int* trackIndex, int* clipIndex) {
    for (int ti = 0; ti < (int)tracks.size(); ++ti) {
        for (int ci = 0; ci < (int)tracks[ti].clips.size(); ++ci) {
            if (tracks[ti].clips[ci].id != id) continue;
            if (trackIndex) *trackIndex = ti;
            if (clipIndex) *clipIndex = ci;
            return &tracks[ti].clips[ci];
        }
    }
    return nullptr;
}

std::vector<std::string> TimelineModel::clipsInRange(Seconds t0, Seconds t1,
                                                     const std::vector<int>& only) const {
    if (t1 < t0) std::swap(t0, t1);
    std::vector<std::string> out;
    for (int ti = 0; ti < (int)tracks.size(); ++ti) {
        if (!only.empty() && std::find(only.begin(), only.end(), ti) == only.end()) continue;
        for (const auto& c : tracks[ti].clips) {
            double cs = c.start, ce = c.start + c.duration;
            if (ce < t0 || cs > t1) continue;   // no overlap at all
            out.push_back(c.id);
        }
    }
    return out;
}

bool TimelineModel::rippleRemoveClip(int trackIndex, int clipIndex) {
    if (trackIndex < 0 || trackIndex >= (int)tracks.size()) return false;
    auto& clips = tracks[trackIndex].clips;
    if (clipIndex < 0 || clipIndex >= (int)clips.size()) return false;
    const double at = clips[clipIndex].start;
    const double len = clips[clipIndex].duration;
    clips.erase(clips.begin() + clipIndex);
    for (auto& c : clips) {
        if (c.start >= at - 1e-9) c.start = std::max(0.0, c.start - len);
    }
    return true;
}

int TimelineModel::openGap(int trackIndex, Seconds at, Seconds gap) {
    if (gap <= 0.0) return 0;
    if (trackIndex < 0 || trackIndex >= (int)tracks.size()) return 0;
    auto& clips = tracks[trackIndex].clips;
    // A clip the playhead sits inside is cut first, so the gap really opens
    // where the user pointed instead of jumping over the whole clip.
    for (int i = 0; i < (int)clips.size(); ++i) {
        Clip& c = clips[i];
        if (at > c.start + 1e-6 && at < c.start + c.duration - 1e-6) {
            splitClip(trackIndex, i, at);
            break;
        }
    }
    int moved = 0;
    for (auto& c : clips) {
        if (c.start >= at - 1e-6) { c.start += gap; ++moved; }
    }
    std::sort(clips.begin(), clips.end(),
              [](const Clip& a, const Clip& b) { return a.start < b.start; });
    return moved;
}

int TimelineModel::nextGroupId() const {
    int best = 0;
    for (const auto& tr : tracks)
        for (const auto& c : tr.clips) best = std::max(best, c.group);
    return best + 1;
}

int TimelineModel::assignGroup(const std::vector<std::string>& ids) {
    if (ids.size() < 2) return 0;
    int g = nextGroupId();
    for (const auto& id : ids) {
        Clip* c = findById(id);
        if (c) c->group = g;
    }
    return g;
}

bool TimelineModel::moveGroup(int group, Seconds delta) {
    if (group <= 0) return false;
    double first = 1e9;
    for (const auto& tr : tracks)
        for (const auto& c : tr.clips)
            if (c.group == group) first = std::min(first, c.start);
    if (first > 1e8) return false;
    if (first + delta < 0.0) delta = -first;   // never push a group before zero
    bool any = false;
    for (auto& tr : tracks)
        for (auto& c : tr.clips)
            if (c.group == group) { c.start = std::max(0.0, c.start + delta); any = true; }
    return any;
}

bool TimelineModel::locked(int trackIndex) const {
    if (trackIndex < 0 || trackIndex >= (int)tracks.size()) return false;
    return tracks[trackIndex].locked;
}

int TimelineModel::groupSize(int group) const {
    int n = 0;
    if (group <= 0) return 0;
    for (const auto& tr : tracks)
        for (const auto& c : tr.clips)
            if (c.group == group) ++n;
    return n;
}

} // namespace goby
