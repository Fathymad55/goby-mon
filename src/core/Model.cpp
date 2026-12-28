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

namespace {

double clamp01(double v) { return v < 0.0 ? 0.0 : (v > 1.0 ? 1.0 : v); }

// Distance from a point to a segment, in frame fractions.
double distToSegment(double px, double py, double ax, double ay, double bx, double by) {
    double vx = bx - ax, vy = by - ay;
    double wx = px - ax, wy = py - ay;
    double len2 = vx * vx + vy * vy;
    double t = len2 > 1e-12 ? (wx * vx + wy * vy) / len2 : 0.0;
    t = clamp01(t);
    double cx = ax + vx * t, cy = ay + vy * t;
    return std::sqrt((px - cx) * (px - cx) + (py - cy) * (py - cy));
}

} // namespace

MaskKey maskAt(const Mask& m, double local) {
    MaskKey k;
    k.x = m.x + m.w * 0.5;
    k.y = m.y + m.h * 0.5;
    k.scale = 1.0;
    k.rotation = 0.0;
    if (m.keys.empty()) return k;
    const MaskKey* a = &m.keys.front();
    const MaskKey* b = &m.keys.back();
    if (local <= a->t) {
        b = a;
    } else if (local >= b->t) {
        a = b;
    } else {
        for (size_t i = 0; i + 1 < m.keys.size(); ++i)
            if (local >= m.keys[i].t && local <= m.keys[i + 1].t) {
                a = &m.keys[i];
                b = &m.keys[i + 1];
                break;
            }
    }
    double span = b->t - a->t;
    double f = span > 1e-6 ? (local - a->t) / span : 0.0;
    f = clamp01(f);
    k.t = local;
    k.x = a->x + (b->x - a->x) * f;
    k.y = a->y + (b->y - a->y) * f;
    k.scale = a->scale + (b->scale - a->scale) * f;
    k.rotation = a->rotation + (b->rotation - a->rotation) * f;
    if (k.scale < 0.01) k.scale = 0.01;
    return k;
}

double maskCoverage(const Mask& m, double x, double y, double local) {
    if (!m.active()) return 1.0;
    MaskKey k = maskAt(m, local);
    double cx0 = m.x + m.w * 0.5, cy0 = m.y + m.h * 0.5;
    // The key says where the shape's centre is; the shape itself is written in
    // its own coordinates, so the sample point is turned back into them.
    double dx = x - k.x, dy = y - k.y;
    double ang = -k.rotation * 3.14159265358979 / 180.0;
    double ca = std::cos(ang), sa = std::sin(ang);
    double rx = dx * ca - dy * sa;
    double ry = dx * sa + dy * ca;
    double px = cx0 + rx / k.scale;
    double py = cy0 + ry / k.scale;

    double cov = 0.0;
    if (m.shape == MaskShape::Rect) {
        double d = std::min(std::min(px - m.x, m.x + m.w - px),
                            std::min(py - m.y, m.y + m.h - py));
        d += m.grow;
        cov = m.feather > 1e-6 ? clamp01(d / m.feather) : (d >= 0.0 ? 1.0 : 0.0);
    } else if (m.shape == MaskShape::Ellipse) {
        double rx2 = std::max(1e-6, m.w * 0.5), ry2 = std::max(1e-6, m.h * 0.5);
        double u = (px - cx0) / rx2, v = (py - cy0) / ry2;
        double r = std::sqrt(u * u + v * v);
        double edge = (1.0 - r) * std::min(rx2, ry2);
        edge += m.grow;
        cov = m.feather > 1e-6 ? clamp01(edge / m.feather) : (edge >= 0.0 ? 1.0 : 0.0);
    } else if (m.shape == MaskShape::Polygon) {
        size_t n = m.points.size();
        if (n >= 3) {
            bool inside = false;
            double best = 1e9;
            for (size_t i = 0, j = n - 1; i < n; j = i++) {
                double xi = m.points[i].x, yi = m.points[i].y;
                double xj = m.points[j].x, yj = m.points[j].y;
                if (((yi > py) != (yj > py)) &&
                    (px < (xj - xi) * (py - yi) / (yj - yi + 1e-12) + xi))
                    inside = !inside;
                best = std::min(best, distToSegment(px, py, xi, yi, xj, yj));
            }
            double edge = (inside ? best : -best) + m.grow;
            cov = m.feather > 1e-6 ? clamp01(edge / m.feather) : (edge >= 0.0 ? 1.0 : 0.0);
        }
    }
    if (m.invert) cov = 1.0 - cov;
    return clamp01(cov * clamp01(m.opacity));
}

// --- colour key and the matte stack -------------------------------------

namespace {
// The two colour components of a pixel, with the brightness thrown away so a
// shadow on the backdrop lands on the same point as the backdrop itself.
void chromaComponents(double r, double g, double b, double& cb, double& cr) {
    double y = 0.299 * r + 0.587 * g + 0.114 * b;
    cb = b - y;
    cr = r - y;
    // Dividing by the brightness keeps the hue of a shadow: a dark green is the
    // same colour as a bright green, so it keys out with it.
    double n = std::max(0.08, y);
    cb /= n;
    cr /= n;
}
}  // namespace

double chromaAlpha(const Grade& gr, double r, double g, double b) {
    if (gr.keyTolerance <= 0.001) return 1.0;
    double cb = 0.0, cr = 0.0, kb = 0.0, kr = 0.0;
    chromaComponents(r, g, b, cb, cr);
    chromaComponents(gr.keyR, gr.keyG, gr.keyB, kb, kr);
    if (gr.keyMode == 1) {
        // Hue-angle key. The angle round the chroma plane does not change when
        // a pixel darkens (dividing both components by the same brightness
        // leaves the angle alone), so a shadowed backdrop keeps its hue and
        // keys with the lit part, and a dark olive backdrop is 45 degrees from
        // green while skin is 90 degrees away: one threshold separates them.
        const double kPi = 3.14159265358979;
        double kmag = std::sqrt(kb * kb + kr * kr);
        if (kmag < 1e-4) return 1.0;
        // A near-grey pixel has no reliable hue: white shirts and grey walls
        // must never be keyed, whatever angle they round to.
        double mag = std::sqrt(cb * cb + cr * cr);
        if (mag < 0.12) return 1.0;
        double d = std::atan2(cr, cb) - std::atan2(kr, kb);
        if (d > kPi) d = 2.0 * kPi - d;
        if (d < -kPi) d = -2.0 * kPi - d;
        // Normalised so the slider means the same as it did: 1.0 is a quarter
        // turn (90 degrees) away from the key's hue.
        double dh = std::fabs(d) / (kPi / 2.0);
        double tol = std::max(0.0, gr.keyTolerance - gr.keyGrow);
        double soft = std::max(1e-4, gr.keySoftness);
        if (dh <= tol) return 0.0;
        if (dh >= tol + soft) return 1.0;
        double t = (dh - tol) / soft;
        return t * t * (3.0 - 2.0 * t);
    }
    double d = std::sqrt((cb - kb) * (cb - kb) + (cr - kr) * (cr - kr)) / 2.0;
    // Positive grow keeps more of the picture (the kept area's edge moves out,
    // the same sign the mask uses); negative takes more of it out. It moves the
    // threshold, not the softness.
    double tol = std::max(0.0, gr.keyTolerance - gr.keyGrow);
    double soft = std::max(1e-4, gr.keySoftness);
    if (d <= tol) return 0.0;
    if (d >= tol + soft) return 1.0;
    double t = (d - tol) / soft;
    return t * t * (3.0 - 2.0 * t);
}

void chromaDespill(const Grade& gr, double& r, double& g, double& b, double keep, double extra) {
    if (gr.keySpill <= 0.0 || keep <= 0.0) return;
    // Hue of the key and hue of the pixel, in the same chroma plane the key
    // uses. Only pixels near the key's hue are touched, so a cast comes off a
    // green edge while a red shirt keeps its colour.
    double kb = 0.0, kr = 0.0, pb = 0.0, pr = 0.0;
    chromaComponents(gr.keyR, gr.keyG, gr.keyB, kb, kr);
    chromaComponents(r, g, b, pb, pr);
    double hk = std::atan2(kr, kb);
    double hp = std::atan2(pr, pb);
    double dh = std::fabs(hk - hp);
    if (dh > 3.14159265358979) dh = 2.0 * 3.14159265358979 - dh;
    double range = std::max(0.05, gr.keySpillRange);
    if (dh > range) return;
    // Full strength at the key's own hue, fading to nothing at the edge of the
    // range, so the transition is not a visible step.
    double weight = 1.0 - dh / range;
    double amount = clamp01(gr.keySpill) * weight * (1.0 + std::max(0.0, extra));
    // What is taken off is the key colour's own excess, not the whole colour:
    // the key's strongest channel is pulled back to the level of the other two,
    // so a green cast loses its green and keeps the light and shade on the edge.
    if (gr.keyG >= gr.keyR && gr.keyG >= gr.keyB) {
        double lim = std::max(r, b);
        if (g > lim) g += (lim - g) * amount;
    } else if (gr.keyB >= gr.keyR) {
        double lim = std::max(r, g);
        if (b > lim) b += (lim - b) * amount;
    } else {
        double lim = std::max(g, b);
        if (r > lim) r += (lim - r) * amount;
    }
}

void applyChromaDefaults(Grade& g) {
    // Measured, not guessed: this is the setting that came out clean on every
    // skin tone and both lights in the tone matrix, so the first result is
    // usable without anyone touching a slider. The key colour is left alone:
    // it is the eyedropper's own control, and a reset must not throw away the
    // colour someone picked off their backdrop.
    g.keyTolerance = 0.55;
    g.keySoftness = 0.08;
    g.keySpill = 0.60;
    g.keySpillRange = 0.55;
    g.keyGrow = 0.0;
    g.keyErode = 2.0;
    g.keyDespillWidth = 3.0;
    g.keyDespillEdge = 1.0;
    g.skinFix = 1.0;
}

double matteAlpha(const Clip& c, double x, double y, double local,
                  double r, double g, double b) {
    // The key is the base. The manual regions then refine it, so Restore puts
    // back what a manual cut took, never what the key removed.
    double manual = 1.0;
    auto apply = [&](const Mask& m) {
        if (!m.active()) return;
        double cov = maskCoverage(m, x, y, local);
        switch (m.action) {
            case MaskAction::Keep: manual *= cov; break;
            case MaskAction::Remove: manual *= (1.0 - cov); break;
            case MaskAction::Dim: manual *= (1.0 - cov * (1.0 - clamp01(m.dimTo))); break;
            case MaskAction::Restore: manual = std::max(manual, cov); break;
        }
    };
    apply(c.mask);
    for (const auto& m : c.maskLayers) apply(m);
    return clamp01(chromaAlpha(c.grade, r, g, b) * manual);
}

void applyMaskPreset(Mask& m, int preset) {
    switch (preset) {
        case 0:   // portrait: a tall oval round the face
            m.shape = MaskShape::Ellipse;
            m.x = 0.22; m.y = 0.04; m.w = 0.56; m.h = 0.92;
            m.feather = 0.04;
            break;
        case 1:   // cinema: the letterbox
            m.shape = MaskShape::Rect;
            m.x = 0.0; m.y = 0.06; m.w = 1.0; m.h = 0.88;
            m.feather = 0.03;
            break;
        case 2:   // a circle in the middle
            m.shape = MaskShape::Ellipse;
            m.x = 0.25; m.y = 0.15; m.w = 0.5; m.h = 0.7;
            m.feather = 0.02;
            break;
        default:  // a strip, for a title band
            m.shape = MaskShape::Rect;
            m.x = 0.0; m.y = 0.38; m.w = 1.0; m.h = 0.24;
            m.feather = 0.01;
            break;
    }
    m.invert = false;
    m.opacity = 1.0;
    m.points.clear();
    m.keys.clear();
}

void moveMaskCentre(Mask& m, double local, double cx, double cy) {
    cx = clamp01(cx);
    cy = clamp01(cy);
    if (m.keys.empty()) {
        m.x = cx - m.w * 0.5;
        m.y = cy - m.h * 0.5;
        return;
    }
    // With motion the drag writes the key at the playhead: the nearest key in
    // time follows the pointer, and a new one appears when there is none near.
    int best = -1;
    double bestD = 1e9;
    for (int i = 0; i < (int)m.keys.size(); ++i) {
        double d = std::fabs(m.keys[i].t - local);
        if (d < bestD) {
            bestD = d;
            best = i;
        }
    }
    if (best >= 0 && bestD < 0.12) {
        m.keys[best].x = cx;
        m.keys[best].y = cy;
    } else {
        MaskKey k;
        k.t = local;
        k.x = cx;
        k.y = cy;
        k.scale = 1.0;
        k.rotation = 0.0;
        m.keys.push_back(k);
        std::sort(m.keys.begin(), m.keys.end(),
                  [](const MaskKey& a, const MaskKey& b) { return a.t < b.t; });
    }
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

TimelineModel::Range TimelineModel::contentRange() const {
    Range r;
    bool any = false;
    for (const auto& tr : tracks)
        for (const auto& c : tr.clips) {
            if (!any) { r.start = c.start; r.end = c.start + c.duration; any = true; }
            else {
                r.start = std::min(r.start, c.start);
                r.end = std::max(r.end, c.start + c.duration);
            }
        }
    if (!any) { r.start = 0.0; r.end = 0.0; }
    return r;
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

namespace goby {
double chromaErodeAlpha(const Grade& gr, const uint32_t* px, int w, int h, int x, int y) {
    auto alphaAt = [&](int xx, int yy) {
        if (xx < 0) xx = 0;
        if (yy < 0) yy = 0;
        if (xx >= w) xx = w - 1;
        if (yy >= h) yy = h - 1;
        uint32_t s = px[(size_t)yy * (size_t)w + (size_t)xx];
        return chromaAlpha(gr, ((s >> 16) & 255) / 255.0, ((s >> 8) & 255) / 255.0,
                           (s & 255) / 255.0);
    };
    int e = (int)std::lround(gr.keyErode);
    if (e <= 0) return alphaAt(x, y);
    double m = alphaAt(x, y);
    m = std::min(m, alphaAt(x - e, y));
    m = std::min(m, alphaAt(x + e, y));
    m = std::min(m, alphaAt(x, y - e));
    m = std::min(m, alphaAt(x, y + e));
    m = std::min(m, alphaAt(x - e, y - e));
    m = std::min(m, alphaAt(x + e, y - e));
    m = std::min(m, alphaAt(x - e, y + e));
    m = std::min(m, alphaAt(x + e, y + e));
    return m;
}

void chromaSkinFix(double amount, double& r, double& g, double& b) {
    if (amount <= 0.0) return;
    double a = clamp01(amount);
    // The cast, plainly: the green sits above both the red and the blue, which
    // is what a lit green backdrop does to a face, an arm or a hair edge. Pull
    // it down to the level of the other two and add a touch of magenta, so the
    // colour comes back instead of going grey.
    double lim = std::max(r, b);
    if (g <= lim) return;
    double y = 0.299 * r + 0.587 * g + 0.114 * b;
    if (y < 0.05) return;   // a black pixel is not a lit face
    g += (lim - g) * a * 0.90;
    auto cl = [](double v) { return v < 0.0 ? 0.0 : (v > 1.0 ? 1.0 : v); };
    r = cl(r + a * 0.02 * (1.0 - r));
    b = cl(b + a * 0.02 * (1.0 - b));
}

}  // namespace goby
