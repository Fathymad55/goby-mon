#include "ui/Compositor.h"

#include "media/ImageCache.h"
#include "media/Streams.h"
#include "ui/Overlay.h"
#include "ui/Painter.h"

#include <algorithm>
#include <cmath>

namespace goby {
namespace {

inline double easeOut(double p) {
    double q = 1.0 - p;
    return 1.0 - q * q * q;
}

inline uint32_t blendPixel(uint32_t dst, uint32_t src, int a, int mode) {
    if (a <= 0) return dst;
    int sr = (src >> 16) & 255, sg = (src >> 8) & 255, sb = src & 255;
    int dr = (dst >> 16) & 255, dg = (dst >> 8) & 255, db = dst & 255;
    int r = sr, g = sg, b = sb;
    switch (mode) {
        case 1: r = std::min(255, dr + sr); g = std::min(255, dg + sg); b = std::min(255, db + sb); break;
        case 2: r = dr * sr / 255; g = dg * sg / 255; b = db * sb / 255; break;
        case 3: r = 255 - (255 - dr) * (255 - sr) / 255;
                g = 255 - (255 - dg) * (255 - sg) / 255;
                b = 255 - (255 - db) * (255 - sb) / 255; break;
        default: break;
    }
    if (a >= 255) return rgb(r, g, b);
    return rgb((r * a + dr * (255 - a)) / 255, (g * a + dg * (255 - a)) / 255,
               (b * a + db * (255 - a)) / 255);
}

// Light falling on the frame: a soft radial brightening from the centre out.
void addGlow(Painter& p, int w, int h, double amount) {
    if (amount <= 0.01) return;
    double cx = w * 0.5, cy = h * 0.45;
    double maxR = std::sqrt(cx * cx + cy * cy);
    uint32_t* buf = p.buffer();
    for (int y = 0; y < h; ++y) {
        for (int x = 0; x < w; ++x) {
            double dx = x - cx, dy = y - cy;
            double r = std::sqrt(dx * dx + dy * dy) / maxR;
            double f = amount * (1.0 - r) * (1.0 - r) * 90.0;
            if (f <= 0.5) continue;
            uint32_t c = buf[(size_t)y * w + x];
            int rr = (int)((c >> 16) & 255) + (int)f;
            int gg = (int)((c >> 8) & 255) + (int)f;
            int bb = (int)(c & 255) + (int)f;
            buf[(size_t)y * w + x] = rgb(std::min(255, rr), std::min(255, gg), std::min(255, bb));
        }
    }
}

} // namespace

Compositor::~Compositor() { reset(); }

void Compositor::reset() { decoders_.clear(); }

const VideoFrame* Compositor::frameFor(const Clip& c, double t, int w, int h, double fps) {
    if (c.type == ClipType::Image) return ImageCache::instance().load(c.srcPath);
    auto& d = decoders_[c.id];
    if (!d.stream) {
        d.stream = std::make_unique<VideoStream>();
        if (!d.stream->start(c.srcPath, c.inPoint, w, h, fps)) {
            d.stream.reset();
            return nullptr;
        }
        d.lastTime = -1.0;
    }
    double want = t - c.start;   // seconds into the clip
    VideoFrame f;
    // Walk the decoder forward to the frame this output frame needs.
    while (d.lastTime < want - 0.5 / fps) {
        if (!d.stream->pull(f)) return nullptr;
        d.lastTime = f.time;
        if (!d.lastFrame.empty()) d.lastFrame.clear();
        d.lastFrame = std::move(f.pixels);
        d.lastW = f.w;
        d.lastH = f.h;
    }
    if (d.lastW <= 0) return nullptr;
    frameScratch_.w = d.lastW;
    frameScratch_.h = d.lastH;
    frameScratch_.pixels = d.lastFrame;
    return &frameScratch_;
}

void Compositor::drawClip(const Clip& c, double t, Painter& p, int w, int h, double fps, double extraAlpha,
                          double extraScale, double offX, double offY, double extraRot, int maskType,
                          double maskP, double blur) {
    double cx = c.posX, cy = c.posY, scale = c.scale;
    if (!c.camera.empty()) {
        // Camera keyframes override the static transform.
        double kx = c.posX, ky = c.posY, ks = c.scale;
        // Interpolate here rather than through the model to keep this file
        // independent of the timeline class.
        const CameraKey* a = &c.camera.front();
        const CameraKey* b = &c.camera.back();
        double local = t - c.start;
        if (local <= a->t) b = a;
        else if (local >= b->t) a = b;
        else {
            for (size_t i = 0; i + 1 < c.camera.size(); ++i)
                if (local >= c.camera[i].t && local <= c.camera[i + 1].t) {
                    a = &c.camera[i];
                    b = &c.camera[i + 1];
                    break;
                }
        }
        double span = b->t - a->t;
        double f = span > 1e-6 ? (local - a->t) / span : 0.0;
        f = std::max(0.0, std::min(1.0, f));
        kx = a->posX + (b->posX - a->posX) * f;
        ky = a->posY + (b->posY - a->posY) * f;
        ks = a->scale + (b->scale - a->scale) * f;
        cx = kx; cy = ky; scale = ks;
    }
    cx += offX;
    cy += offY;
    scale *= extraScale;
    double rot = (c.rotation + extraRot) * 3.14159265358979 / 180.0;
    double alpha = std::max(0.0, std::min(1.0, c.opacity * extraAlpha));
    int a255 = (int)std::lround(alpha * 255.0);

    if (c.type == ClipType::Text) {
        // Text goes through the shaper into a scratch layer so opacity and
        // transitions apply to it like any other layer.
        layer_.assign((size_t)w * h, 0x00000000u);
        Painter lp(layer_.data(), w, h);
        shaper_.setFont(p.font());
        lp.setFont(p.font());
        lp.setShaper(&shaper_);
        lp.setMaskMode(true);   // coverage only: the picture below stays visible
        double progress = c.duration > 0.001 ? (t - c.start) / c.duration : 1.0;
        drawTextClip(c, progress, lp, 0, 0, w, h);
        for (int y = 0; y < h; ++y)
            for (int x = 0; x < w; ++x) {
                uint32_t s = layer_[(size_t)y * w + x];
                int cov = (int)(s >> 24);
                if (cov == 0) continue;
                s = c.text.color;
                if (maskType == 1 && (double)x / w > maskP) continue;
                if (maskType == 6 && (double)x / w < 1.0 - maskP) continue;
                if (maskType == 2 && (double)y / h > maskP) continue;
                if (maskType == 3) {
                    double dx = (double)x / w - 0.5, dy = (double)y / h - 0.5;
                    if (dx * dx + dy * dy > maskP * maskP * 0.25) continue;
                }
                int eff = a255 * cov / 255;
                p.buffer()[(size_t)y * w + x] =
                    blendPixel(p.buffer()[(size_t)y * w + x], s, eff, c.blend);
            }
        return;
    }

    const VideoFrame* src = frameFor(c, t, w, h, fps);
    if (!src || src->w <= 0) return;

    // Fast path: an untransformed layer is just a blit, which keeps playback
    // at full speed.
    if (c.camera.empty() && c.scale == 1.0 && c.rotation == 0.0 && c.opacity >= 0.999 &&
        offX == 0.0 && offY == 0.0 && extraScale == 1.0 && extraRot == 0.0 && maskType == 0 &&
        blur == 0.0 && c.blend == 0 && alpha >= 0.999) {
        p.drawImageFit(src->pixels.data(), src->w, src->h, 0, 0, w, h);
        return;
    }

    double sw = src->w, sh = src->h;
    double fit = std::min((double)w / sw, (double)h / sh);
    double drawW = sw * fit * scale, drawH = sh * fit * scale;
    double left = cx * w - drawW / 2.0, top = cy * h - drawH / 2.0;
    double cosR = std::cos(-rot), sinR = std::sin(-rot);

    int x0 = std::max(0, (int)std::floor(left)), x1 = std::min(w, (int)std::ceil(left + drawW));
    int y0 = std::max(0, (int)std::floor(top)), y1 = std::min(h, (int)std::ceil(top + drawH));
    for (int y = y0; y < y1; ++y) {
        for (int x = x0; x < x1; ++x) {
            double dx = x + 0.5 - (left + drawW / 2.0);
            double dy = y + 0.5 - (top + drawH / 2.0);
            double rx = dx * cosR - dy * sinR + drawW / 2.0;
            double ry = dx * sinR + dy * cosR + drawH / 2.0;
            if (rx < 0 || ry < 0 || rx >= drawW || ry >= drawH) continue;
            int sx = (int)(rx / drawW * sw);
            int sy = (int)(ry / drawH * sh);
            sx = std::min(src->w - 1, std::max(0, sx));
            sy = std::min(src->h - 1, std::max(0, sy));
            uint32_t s = src->pixels[(size_t)sy * src->w + sx];
            if (blur > 0.0) {
                int bx = std::min(src->w - 1, sx + (int)(blur * 6));
                uint32_t s2 = src->pixels[(size_t)sy * src->w + bx];
                int r = (((s >> 16) & 255) + ((s2 >> 16) & 255)) / 2;
                int g = (((s >> 8) & 255) + ((s2 >> 8) & 255)) / 2;
                int b = ((s & 255) + (s2 & 255)) / 2;
                s = rgb(r, g, b);
            }
            if (maskType == 1 && (double)x / w > maskP) continue;
            if (maskType == 6 && (double)x / w < 1.0 - maskP) continue;
            if (maskType == 2 && (double)y / h > maskP) continue;
            if (maskType == 3) {
                double mx = (double)x / w - 0.5, my = (double)y / h - 0.5;
                if (mx * mx + my * my > maskP * maskP * 0.25) continue;
            }
            if (maskType == 4 || maskType == 5) {
                int bands = maskType == 4 ? 8 : 10;
                double cell = maskType == 4 ? (double)y / h * bands : (double)x / w * bands;
                if (cell - std::floor(cell) > maskP) continue;
            }
            p.buffer()[(size_t)y * w + x] =
                blendPixel(p.buffer()[(size_t)y * w + x], s, a255, c.blend);
        }
    }
}

void Compositor::render(const TimelineModel& model, double t, Painter& p, int w, int h, double fps) {
    for (int ti = (int)model.tracks.size() - 1; ti >= 0; --ti) {
        const auto& clips = model.tracks[ti].clips;
        for (size_t ci = 0; ci < clips.size(); ++ci) {
            const Clip& c = clips[ci];
            if (c.type == ClipType::Audio) continue;
            if (t < c.start || t >= c.start + c.duration) continue;

            double local = t - c.start;
            // The clip that ends where this one starts plays under the move.
            // Found by timing, not by position in the vector, so an unsorted
            // track still gets the right partner.
            const Clip* prev = nullptr;
            for (const auto& cand : clips)
                if (&cand != &c && cand.start < c.start &&
                    (!prev || cand.start > prev->start))
                    prev = &cand;
            bool inTransition = c.transition != TransitionType::None &&
                                local < c.transitionDuration && prev != nullptr;
            if (!inTransition) {
                if (c.motionBlur > 0.01 && !c.camera.empty()) {
                    // Sample the move either side of this frame and average it:
                    // the smear a real shutter would leave.
                    double dt = c.motionBlur * 0.5 / fps * 4.0;
                    drawClip(c, t - dt, p, w, h, fps, 0.34, 1.0, 0.0, 0.0, 0.0, 0, 0.0, 0.0);
                    drawClip(c, t, p, w, h, fps, 0.33, 1.0, 0.0, 0.0, 0.0, 0, 0.0, 0.0);
                    drawClip(c, t + dt, p, w, h, fps, 0.33, 1.0, 0.0, 0.0, 0.0, 0, 0.0, 0.0);
                } else {
                    drawClip(c, t, p, w, h, fps, 1.0, 1.0, 0.0, 0.0, 0.0, 0, 0.0, 0.0);
                }
                addGlow(p, w, h, c.glow);
                continue;
            }

            double prevT = prev->start + (t - c.start) + (prev->duration - c.transitionDuration);
            if (prev->type != ClipType::Audio && prevT < prev->start + prev->duration)
                drawClip(*prev, std::max(prev->start, prevT), p, w, h, fps, 1.0, 1.0, 0.0, 0.0, 0.0, 0, 0.0, 0.0);

            double pr = std::max(0.0, std::min(1.0, local / std::max(0.01, c.transitionDuration)));
            double e = easeOut(pr);
            const double glowAmount = c.glow;
            switch (c.transition) {
                case TransitionType::Fade:
                    drawClip(c, t, p, w, h, fps, pr, 1.0, 0, 0, 0, 0, 0, 0);
                    break;
                case TransitionType::SlideL:
                    drawClip(c, t, p, w, h, fps, 1.0, 1.0, -(1 - e), 0, 0, 0, 0, 0);
                    break;
                case TransitionType::SlideR:
                    drawClip(c, t, p, w, h, fps, 1.0, 1.0, (1 - e), 0, 0, 0, 0, 0);
                    break;
                case TransitionType::SlideU:
                    drawClip(c, t, p, w, h, fps, 1.0, 1.0, 0, -(1 - e), 0, 0, 0, 0);
                    break;
                case TransitionType::SlideD:
                    drawClip(c, t, p, w, h, fps, 1.0, 1.0, 0, (1 - e), 0, 0, 0, 0);
                    break;
                case TransitionType::ZoomIn:
                    drawClip(c, t, p, w, h, fps, pr, 0.55 + 0.45 * e, 0, 0, 0, 0, 0, 0);
                    break;
                case TransitionType::ZoomOut:
                    drawClip(c, t, p, w, h, fps, pr, 1.6 - 0.6 * e, 0, 0, 0, 0, 0, 0);
                    break;
                case TransitionType::WipeL:
                    drawClip(c, t, p, w, h, fps, 1.0, 1.0, 0, 0, 0, 1, e, 0);
                    break;
                case TransitionType::WipeR:
                    drawClip(c, t, p, w, h, fps, 1.0, 1.0, 0, 0, 0, 6, e, 0);
                    break;
                case TransitionType::WipeD:
                    drawClip(c, t, p, w, h, fps, 1.0, 1.0, 0, 0, 0, 2, e, 0);
                    break;
                case TransitionType::Iris:
                    drawClip(c, t, p, w, h, fps, 1.0, 1.0, 0, 0, 0, 3, e, 0);
                    break;
                case TransitionType::BlindsH:
                    drawClip(c, t, p, w, h, fps, 1.0, 1.0, 0, 0, 0, 4, e, 0);
                    break;
                case TransitionType::BlindsV:
                    drawClip(c, t, p, w, h, fps, 1.0, 1.0, 0, 0, 0, 5, e, 0);
                    break;
                case TransitionType::Spin:
                    drawClip(c, t, p, w, h, fps, pr, 0.4 + 0.6 * e, 0, 0, -(1 - e) * 90, 0, 0, 0);
                    break;
                case TransitionType::Blur:
                    drawClip(c, t, p, w, h, fps, 1.0, 1.0, 0, 0, 0, 0, 0, (1 - pr) * 1.5);
                    break;
                default:
                    drawClip(c, t, p, w, h, fps, 1.0, 1.0, 0, 0, 0, 0, 0, 0);
                    break;
            }
            addGlow(p, w, h, glowAmount);
        }
    }
}

} // namespace goby
