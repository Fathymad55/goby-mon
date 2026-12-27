#include "ui/Compositor.h"

#include "media/ImageCache.h"
#include "media/Lut.h"
#include "media/Streams.h"
#include "core/Chart.h"
#include "ui/Blend.h"
#include "ui/Overlay.h"
#include "ui/Painter.h"

#include <algorithm>
#include <cstdio>
#include <cstdlib>
#include <cmath>

namespace goby {
namespace {

inline double easeOut(double p) {
    double q = 1.0 - p;
    return 1.0 - q * q * q;
}

inline bool gradeNeutral(const Grade& g) {
    return g.exposure == 0.0 && g.contrast == 0.0 && g.saturation == 0.0 &&
           g.temperature == 0.0 && g.lift == 0.0 && g.gamma == 1.0 && g.gain == 1.0 &&
           g.keyTolerance <= 0.001 && g.blur <= 0.01 && g.glow <= 0.01 &&
           g.vignette <= 0.01 && g.grain <= 0.01 && g.pixelate <= 0.01 && g.vhs <= 0.01 &&
           g.maskW <= 0.0 && g.lutPath.empty() && g.lumaKey <= 0.001 &&
           g.curveShadows == 0.0 && g.curveMids == 0.0 && g.curveHighlights == 0.0;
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
    // Speed and freeze change which part of the source this frame needs.
    double localT = c.freeze ? 0.0 : goby::clipSourceOffset(c, t - c.start);
    double want = localT;   // seconds into the clip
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

void Compositor::compositeLayer(Painter& p, int w, int h, int a255, int blendMode,
                                int maskType, double maskP) {
    for (int y = 0; y < h; ++y)
        for (int x = 0; x < w; ++x) {
            uint32_t s = layer_[(size_t)y * w + x];
            int cov = (int)(s >> 24);
            if (cov == 0) continue;
            s &= 0x00ffffffu;
            if (maskType == 1 && (double)x / w > maskP) continue;
            if (maskType == 6 && (double)x / w < 1.0 - maskP) continue;
            if (maskType == 2 && (double)y / h > maskP) continue;
            if (maskType == 3) {
                double dx = (double)x / w - 0.5, dy = (double)y / h - 0.5;
                if (dx * dx + dy * dy > maskP * maskP * 0.25) continue;
            }
            int eff = a255 * cov / 255;
            putPixel(p, (size_t)y * w + x, s, eff, blendMode);
        }
}

void Compositor::drawClip(const Clip& c, double t, Painter& p, int w, int h, double fps, double extraAlpha,
                          double extraScale, double offX, double offY, double extraRot, int maskType,
                          double maskP, double blur) {
    double cx = c.posX, cy = c.posY, scale = c.scale;
    double rotDeg = c.rotation, animOpacity = 1.0;
    if (!c.anim.empty()) {
        // Animation keyframes drive the layer transform.
        const AnimKey* a = &c.anim.front();
        const AnimKey* b = &c.anim.back();
        double local = t - c.start;
        if (local <= a->t) b = a;
        else if (local >= b->t) a = b;
        else {
            for (size_t i = 0; i + 1 < c.anim.size(); ++i)
                if (local >= c.anim[i].t && local <= c.anim[i + 1].t) {
                    a = &c.anim[i];
                    b = &c.anim[i + 1];
                    break;
                }
        }
        double span = b->t - a->t;
        double f = span > 1e-6 ? (local - a->t) / span : 0.0;
        f = std::max(0.0, std::min(1.0, f));
        cx = a->posX + (b->posX - a->posX) * f;
        cy = a->posY + (b->posY - a->posY) * f;
        scale = a->scale + (b->scale - a->scale) * f;
        rotDeg = a->rotation + (b->rotation - a->rotation) * f;
        animOpacity = a->opacity + (b->opacity - a->opacity) * f;
    }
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
    double rot = (rotDeg + extraRot) * 3.14159265358979 / 180.0;
    // A fade at the clip's edge dims the picture with the same curve the sound
    // uses, so a clip's fade in and its fade out are one idea, not two.
    double fade = fadeGainAt(c, t - c.start);
    double alpha = std::max(0.0, std::min(1.0, c.opacity * animOpacity * extraAlpha * fade));
    int a255 = (int)std::lround(alpha * 255.0);

    if (c.type == ClipType::Text) {
        // Text goes through the shaper into a scratch layer so opacity and
        // transitions apply to it like any other layer.
        layer_.assign((size_t)w * h, 0x00000000u);
        Painter lp(layer_.data(), w, h);
        shaper_.setFont(p.font());
        lp.setFont(p.font());
        lp.setShaper(&shaper_);
        // The layer keeps every colour the text draws (the card, its pointer,
        // the glyphs), so a dark card with white text stays dark: the old
        // coverage-only path flattened the whole caption to one colour.
        lp.setLayerMode(true);
        double progress = c.duration > 0.001 ? (t - c.start) / c.duration : 1.0;
        drawTextClip(c, progress, lp, 0, 0, w, h);
        compositeLayer(p, w, h, a255, c.blend, maskType, maskP);
        return;
    }

    if (c.type == ClipType::Chart) {
        // The chart is drawn from its own data every frame, through the same
        // renderer the tool panel uses, into a scratch layer so opacity and
        // transitions apply to it like any other layer.
        layer_.assign((size_t)w * h, 0x00000000u);
        Painter lp(layer_.data(), w, h);
        shaper_.setFont(p.font());
        lp.setFont(p.font());
        lp.setShaper(&shaper_);
        lp.setLayerMode(true);
        double bw = std::max(0.06, c.chart.boxW) * (double)w * scale;
        double bh = std::max(0.06, c.chart.boxH) * (double)h * scale;
        int bx = (int)std::lround(cx * w - bw / 2.0);
        int by = (int)std::lround(cy * h - bh / 2.0);
        drawChart(lp, c.chart, bx, by, (int)std::lround(bw), (int)std::lround(bh),
                  t - c.start);
        compositeLayer(p, w, h, a255, c.blend, maskType, maskP);
        return;
    }

    const VideoFrame* src = frameFor(c, t, w, h, fps);
    if (!src || src->w <= 0) return;

    // Fast path: an untransformed layer is just a blit, which keeps playback
    // at full speed.
    if (gradeNeutral(c.grade) && c.camera.empty() && c.anim.empty() && c.scale == 1.0 &&
        c.rotation == 0.0 &&
        c.opacity >= 0.999 &&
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

            // Grade and effects, applied per sample. Cheap enough for the frame
            // sizes we render and identical in the preview and the export.
            const Grade& g = c.grade;
            if (g.pixelate > 0.01) {
                double cell = 1.0 + g.pixelate * 40.0;
                int px2 = (int)(rx / drawW * sw), py2 = (int)(ry / drawH * sh);
                int bx2 = (int)(px2 / cell) * (int)cell, by2 = (int)(py2 / cell) * (int)cell;
                bx2 = std::min(src->w - 1, std::max(0, bx2));
                by2 = std::min(src->h - 1, std::max(0, by2));
                s = src->pixels[(size_t)by2 * src->w + bx2];
            }
            if (g.blur > 0.01) {
                // A cheap separable-ish blur: average with neighbours along x.
                int rad = 1 + (int)(g.blur * 6.0);
                int r = 0, gg = 0, b = 0, n = 0;
                for (int d = -rad; d <= rad; ++d) {
                    int sxx = std::min(src->w - 1, std::max(0, sx + d));
                    uint32_t v = src->pixels[(size_t)sy * src->w + sxx];
                    r += (v >> 16) & 255;
                    gg += (v >> 8) & 255;
                    b += v & 255;
                    ++n;
                }
                s = rgb(r / n, gg / n, b / n);
            }
            if (g.vhs > 0.01) {
                // Horizontal colour split and a scanline darkening.
                int shift = (int)(g.vhs * 12.0);
                int sx2 = std::min(src->w - 1, std::max(0, sx + shift));
                uint32_t s2 = src->pixels[(size_t)sy * src->w + sx2];
                int r = (s >> 16) & 255, gg = (s >> 8) & 255, b = s2 & 255;
                if ((y & 3) == 0) { r = r * 3 / 4; gg = gg * 3 / 4; b = b * 3 / 4; }
                s = rgb(r, gg, b);
            }
            if (blur > 0.0) {
                int bx = std::min(src->w - 1, sx + (int)(blur * 6));
                uint32_t s2 = src->pixels[(size_t)sy * src->w + bx];
                int r = (((s >> 16) & 255) + ((s2 >> 16) & 255)) / 2;
                int g = (((s >> 8) & 255) + ((s2 >> 8) & 255)) / 2;
                int b = ((s & 255) + (s2 & 255)) / 2;
                s = rgb(r, g, b);
            }
            // Chroma key: drop the keyed colour, softly.
            if (g.keyTolerance > 0.001) {
                double dr = ((s >> 16) & 255) / 255.0 - g.keyR;
                double dg = ((s >> 8) & 255) / 255.0 - g.keyG;
                double db = (s & 255) / 255.0 - g.keyB;
                double dist = std::sqrt(dr * dr + dg * dg + db * db);
                if (dist < g.keyTolerance) continue;
                if (dist < g.keyTolerance + g.keySoftness) {
                    double k = (dist - g.keyTolerance) / std::max(1e-4, g.keySoftness);
                    int r2 = (s >> 16) & 255, g2 = (s >> 8) & 255, b2 = s & 255;
                    uint32_t under = p.buffer()[(size_t)y * w + x];
                    int ur = (under >> 16) & 255, ug = (under >> 8) & 255, ub = under & 255;
                    s = rgb((int)(r2 * k + ur * (1 - k)), (int)(g2 * k + ug * (1 - k)),
                            (int)(b2 * k + ub * (1 - k)));
                }
            }

            // Grade: exposure, contrast, saturation, temperature, lift/gamma/gain.
            if (g.exposure != 0.0 || g.contrast != 0.0 || g.saturation != 0.0 ||
                g.temperature != 0.0 || g.lift != 0.0 || g.gamma != 1.0 || g.gain != 1.0) {
                double r = ((s >> 16) & 255) / 255.0;
                double gg = ((s >> 8) & 255) / 255.0;
                double b = (s & 255) / 255.0;
                double expo = std::pow(2.0, g.exposure);
                r *= expo; gg *= expo; b *= expo;
                r = (r - 0.5) * (1.0 + g.contrast) + 0.5;
                gg = (gg - 0.5) * (1.0 + g.contrast) + 0.5;
                b = (b - 0.5) * (1.0 + g.contrast) + 0.5;
                double lum = 0.299 * r + 0.587 * gg + 0.114 * b;
                r = lum + (r - lum) * (1.0 + g.saturation);
                gg = lum + (gg - lum) * (1.0 + g.saturation);
                b = lum + (b - lum) * (1.0 + g.saturation);
                r += g.temperature * 0.10;
                b -= g.temperature * 0.10;
                r = r * g.gain + g.lift;
                gg = gg * g.gain + g.lift;
                b = b * g.gain + g.lift;
                if (g.gamma != 1.0) {
                    double inv = 1.0 / std::max(0.05, g.gamma);
                    r = std::pow(std::max(0.0, r), inv);
                    gg = std::pow(std::max(0.0, gg), inv);
                    b = std::pow(std::max(0.0, b), inv);
                }
                s = rgb((int)std::lround(std::min(255.0, std::max(0.0, r * 255.0))),
                        (int)std::lround(std::min(255.0, std::max(0.0, gg * 255.0))),
                        (int)std::lround(std::min(255.0, std::max(0.0, b * 255.0))));
            }

            // Luma key: drop the dark (or bright) end of the picture.
            if (g.lumaKey > 0.001) {
                int lum = (((s >> 16) & 255) * 299 + ((s >> 8) & 255) * 587 + (s & 255) * 114) / 1000;
                if (lum < (int)(g.lumaKey * 255.0)) continue;
            }

            // Curves: three control points on the luminance ramp.
            if (g.curveShadows != 0.0 || g.curveMids != 0.0 || g.curveHighlights != 0.0) {
                double r = ((s >> 16) & 255) / 255.0, gg = ((s >> 8) & 255) / 255.0,
                       b = (s & 255) / 255.0;
                auto curve = [&](double v) {
                    // Piecewise linear through (0, shadows), (0.5, mids), (1, highlights).
                    double p0 = 0.0 + g.curveShadows * 0.25;
                    double p1 = 0.5 + g.curveMids * 0.25;
                    double p2 = 1.0 + g.curveHighlights * 0.25;
                    double out = v < 0.5 ? p0 + (p1 - p0) * (v / 0.5)
                                         : p1 + (p2 - p1) * ((v - 0.5) / 0.5);
                    return std::min(1.0, std::max(0.0, out));
                };
                s = rgb((int)std::lround(curve(r) * 255.0), (int)std::lround(curve(gg) * 255.0),
                        (int)std::lround(curve(b) * 255.0));
            }

            // 3D LUT, trilinear.
            if (!g.lutPath.empty()) {
                if (const Lut* lut = lutFor(g.lutPath)) {
                    double r = ((s >> 16) & 255) / 255.0, gg = ((s >> 8) & 255) / 255.0,
                           b = (s & 255) / 255.0;
                    int n = lut->size - 1;
                    double fr = std::min(1.0, std::max(0.0, r)) * n;
                    double fg = std::min(1.0, std::max(0.0, gg)) * n;
                    double fb = std::min(1.0, std::max(0.0, b)) * n;
                    int r0 = (int)fr, g0 = (int)fg, b0 = (int)fb;
                    int r1 = std::min(n, r0 + 1), g1 = std::min(n, g0 + 1), b1 = std::min(n, b0 + 1);
                    double dr = fr - r0, dg = fg - g0, db = fb - b0;
                    auto at3 = [&](int ri, int gi, int bi, int ch) {
                        return lut->table[((size_t)(bi * (n + 1) + gi) * (n + 1) + ri) * 3 + ch];
                    };
                    double outC[3] = {0, 0, 0};
                    for (int ch = 0; ch < 3; ++ch) {
                        double c00 = at3(r0, g0, b0, ch) * (1 - dr) + at3(r1, g0, b0, ch) * dr;
                        double c10 = at3(r0, g1, b0, ch) * (1 - dr) + at3(r1, g1, b0, ch) * dr;
                        double c01 = at3(r0, g0, b1, ch) * (1 - dr) + at3(r1, g0, b1, ch) * dr;
                        double c11 = at3(r0, g1, b1, ch) * (1 - dr) + at3(r1, g1, b1, ch) * dr;
                        double c0 = c00 * (1 - dg) + c10 * dg;
                        double c1 = c01 * (1 - dg) + c11 * dg;
                        outC[ch] = c0 * (1 - db) + c1 * db;
                    }
                    s = rgb((int)std::lround(std::min(255.0, std::max(0.0, outC[0] * 255.0))),
                            (int)std::lround(std::min(255.0, std::max(0.0, outC[1] * 255.0))),
                            (int)std::lround(std::min(255.0, std::max(0.0, outC[2] * 255.0))));
                }
            }

            // Glow: bright parts bleed a little.
            if (g.glow > 0.01) {
                int r = (s >> 16) & 255, gg = (s >> 8) & 255, b = s & 255;
                int lum = (r * 299 + gg * 587 + b * 114) / 1000;
                int add = (int)(g.glow * std::max(0, lum - 140) * 0.9);
                s = rgb(std::min(255, r + add), std::min(255, gg + add), std::min(255, b + add));
            }
            // Vignette: darken towards the frame edges.
            if (g.vignette > 0.01) {
                double dx2 = (double)x / w - 0.5, dy2 = (double)y / h - 0.5;
                double d2 = std::sqrt(dx2 * dx2 + dy2 * dy2) * 1.41;
                double k = 1.0 - g.vignette * d2 * d2;
                s = rgb((int)(((s >> 16) & 255) * k), (int)(((s >> 8) & 255) * k), (int)((s & 255) * k));
            }
            // Grain: deterministic noise so the export is repeatable.
            if (g.grain > 0.01) {
                uint32_t h2 = (uint32_t)(x * 73856093u ^ y * 19349663u ^ (uint32_t)(t * 1000.0) * 83492791u);
                int n2 = (int)((h2 % 41) - 20) * (int)(g.grain * 40) / 20;
                int r = std::min(255, std::max(0, (int)((s >> 16) & 255) + n2));
                int gg = std::min(255, std::max(0, (int)((s >> 8) & 255) + n2));
                int b = std::min(255, std::max(0, (int)(s & 255) + n2));
                s = rgb(r, gg, b);
            }

            // Rectangular mask with feather.
            if (g.maskW > 0.0 && g.maskH > 0.0) {
                double nx2 = (double)x / w, ny2 = (double)y / h;
                double insideX = std::min(nx2 - g.maskX, g.maskX + g.maskW - nx2);
                double insideY = std::min(ny2 - g.maskY, g.maskY + g.maskH - ny2);
                double inside = std::min(insideX, insideY);
                if (inside < 0.0) continue;
                if (inside < g.maskFeather && g.maskFeather > 1e-4) {
                    double k = inside / g.maskFeather;
                    uint32_t under = p.buffer()[(size_t)y * w + x];
                    s = rgb((int)(((s >> 16) & 255) * k + ((under >> 16) & 255) * (1 - k)),
                            (int)(((s >> 8) & 255) * k + ((under >> 8) & 255) * (1 - k)),
                            (int)((s & 255) * k + (under & 255) * (1 - k)));
                }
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
            putPixel(p, (size_t)y * w + x, s, a255, c.blend);
        }
    }
}

void Compositor::render(const TimelineModel& model, double t, Painter& p, int w, int h, double fps) {
    // A group with its own mix is drawn once, where its first clip comes up in
    // the stack; its other clips are skipped here because drawGroup took them.
    std::vector<int> mixed;
    auto alreadyDrawn = [&mixed](int g) {
        for (int d : mixed)
            if (d == g) return true;
        return false;
    };
    for (int ti = (int)model.tracks.size() - 1; ti >= 0; --ti) {
        // A hidden track contributes no picture, in the preview and in the file.
        if (model.tracks[ti].hidden) continue;
        const auto& clips = model.tracks[ti].clips;
        for (size_t ci = 0; ci < clips.size(); ++ci) {
            const Clip& c = clips[ci];
            if (c.type == ClipType::Audio) continue;
            if (t < c.start || t >= c.start + c.duration) continue;
            if (c.group != 0 && model.groupHasMix(c.group)) {
                if (alreadyDrawn(c.group)) continue;
                drawGroup(model, c.group, *model.findFx(c.group), t, p, w, h, fps);
                mixed.push_back(c.group);
                continue;
            }
            drawOne(clips, c, t, p, w, h, fps);
        }
    }
}

void Compositor::drawOne(const std::vector<Clip>& clips, const Clip& c, double t, Painter& p,
                         int w, int h, double fps) {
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
            glow(p, w, h, c.glow);
            return;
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
        glow(p, w, h, glowAmount);
}

void Compositor::drawGroup(const TimelineModel& model, int group, const GroupFx& fx, double t,
                           Painter& p, int w, int h, double fps) {
    groupAcc_.assign((size_t)w * h, 0u);
    inGroup_ = true;
    // Same track order as the plain pass, so the group stacks the way its clips
    // would have.
    for (int ti = (int)model.tracks.size() - 1; ti >= 0; --ti) {
        if (model.tracks[ti].hidden) continue;
        const auto& clips = model.tracks[ti].clips;
        for (const auto& c : clips) {
            if (c.group != group || c.type == ClipType::Audio) continue;
            if (t < c.start || t >= c.start + c.duration) continue;
            drawOne(clips, c, t, p, w, h, fps);
        }
    }
    inGroup_ = false;
    int groupAlpha = (int)std::lround(std::max(0.0, std::min(1.0, fx.opacity)) * 255.0);
    for (size_t i = 0; i < groupAcc_.size(); ++i) {
        uint32_t v = groupAcc_[i];
        int a = (int)(v >> 24);
        if (a == 0) continue;
        int r = (int)(((v >> 16) & 255) * 255 / a);
        int g = (int)(((v >> 8) & 255) * 255 / a);
        int b = (int)((v & 255) * 255 / a);
        int eff = a * groupAlpha / 255;
        p.buffer()[i] = blendPixel(p.buffer()[i], rgb(std::min(255, r), std::min(255, g),
                                                      std::min(255, b)), eff, fx.blend);
    }
}

void Compositor::putPixel(Painter& p, size_t idx, uint32_t s, int a255, int blendMode) {
    if (!inGroup_) {
        p.buffer()[idx] = blendPixel(p.buffer()[idx], s, a255, blendMode);
        return;
    }
    if (a255 <= 0) return;
    // Inside a group the destination is the group's own accumulation: the
    // clip's blend mode meets what the group has so far, then the result is
    // laid over it in premultiplied space.
    uint32_t dst = groupAcc_[idx];
    int da = (int)(dst >> 24);
    int dr = 0, dg = 0, db = 0;
    if (da > 0) {
        dr = (int)(((dst >> 16) & 255) * 255 / da);
        dg = (int)(((dst >> 8) & 255) * 255 / da);
        db = (int)((dst & 255) * 255 / da);
    }
    uint32_t mixed = blendPixel(rgb(std::min(255, dr), std::min(255, dg), std::min(255, db)),
                                s, 255, blendMode);
    int sr = (int)((mixed >> 16) & 255), sg = (int)((mixed >> 8) & 255), sb = (int)(mixed & 255);
    int oa = a255 + da * (255 - a255) / 255;
    int keep = 255 - a255;
    int orr = sr * a255 / 255 + (int)(((dst >> 16) & 255) * keep / 255);
    int og = sg * a255 / 255 + (int)(((dst >> 8) & 255) * keep / 255);
    int ob = sb * a255 / 255 + (int)((dst & 255) * keep / 255);
    groupAcc_[idx] = ((uint32_t)std::min(255, oa) << 24) | ((uint32_t)std::min(255, orr) << 16) |
                     ((uint32_t)std::min(255, og) << 8) | (uint32_t)std::min(255, ob);
}

void Compositor::glow(Painter& p, int w, int h, double amount) {
    if (amount <= 0.01) return;
    if (!inGroup_) {
        addGlow(p, w, h, amount);
        return;
    }
    // Inside a group the light lands on the group's own pixels, not on the
    // frame under it.
    double cx = w * 0.5, cy = h * 0.45;
    double maxR = std::sqrt(cx * cx + cy * cy);
    for (int y = 0; y < h; ++y)
        for (int x = 0; x < w; ++x) {
            size_t i = (size_t)y * w + x;
            uint32_t v = groupAcc_[i];
            int a = (int)(v >> 24);
            if (a == 0) continue;
            double dx = x - cx, dy = y - cy;
            double r = std::sqrt(dx * dx + dy * dy) / maxR;
            double f = amount * (1.0 - r) * (1.0 - r) * 90.0;
            if (f <= 0.5) continue;
            int rr = (int)(((v >> 16) & 255) * 255 / a) + (int)f;
            int gg = (int)(((v >> 8) & 255) * 255 / a) + (int)f;
            int bb = (int)((v & 255) * 255 / a) + (int)f;
            rr = std::min(255, rr) * a / 255;
            gg = std::min(255, gg) * a / 255;
            bb = std::min(255, bb) * a / 255;
            groupAcc_[i] = ((uint32_t)a << 24) | ((uint32_t)rr << 16) | ((uint32_t)gg << 8) |
                           (uint32_t)bb;
        }
}


} // namespace goby
