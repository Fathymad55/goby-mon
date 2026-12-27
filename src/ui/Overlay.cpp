#include "ui/Overlay.h"

#include "media/ImageCache.h"
#include "ui/Painter.h"

#include <algorithm>
#include <cmath>

namespace goby {

void drawImageOverlays(const TimelineModel& model, double t, Painter& p, int rx, int ry, int rw, int rh) {
    for (int ti = (int)model.tracks.size() - 1; ti >= 0; --ti) {
        for (const auto& c : model.tracks[ti].clips) {
            if (c.type != ClipType::Image) continue;
            if (t < c.start || t >= c.start + c.duration) continue;
            const VideoFrame* img = ImageCache::instance().load(c.srcPath);
            if (!img || img->w <= 0) continue;
            // Letterbox inside the frame, like a still dropped on the canvas.
            double scale = std::min((double)rw / img->w, (double)rh / img->h);
            int dw = (int)std::lround(img->w * scale), dh = (int)std::lround(img->h * scale);
            int dx = rx + (rw - dw) / 2, dy = ry + (rh - dh) / 2;
            p.drawImageFit(img->pixels.data(), img->w, img->h, dx, dy, dw, dh);
        }
    }
}

void drawTextClip(const Clip& c, Painter& p, int rx, int ry, int rw, int rh) {
    const TextStyle& st = c.text;
    if (st.text.empty() || !p.font() || rh <= 0) return;
    int px = (int)std::lround((double)st.sizePx * (double)rh / 1080.0);
    px = std::max(8, px);
    int lineH = p.font()->lineHeight(px, st.bold ? Font::ArabicBold : Font::ArabicRegular);
    int cx = rx + (int)std::lround(st.posX * rw);
    int cy = ry + (int)std::lround(st.posY * rh) - lineH / 2;
    int shadow = (int)std::max(2.0, px * 0.05);
    uint32_t shadowColor = 0xff000000;
    if (st.align == 0) {
        p.text(st.text, cx + shadow, cy + shadow, px, shadowColor, st.bold);
        p.text(st.text, cx, cy, px, st.color, st.bold);
    } else if (st.align == 2) {
        p.textRight(st.text, cx + shadow, cy + shadow, px, shadowColor, st.bold);
        p.textRight(st.text, cx, cy, px, st.color, st.bold);
    } else {
        p.textCentered(st.text, cx + shadow, cy + shadow, px, shadowColor, st.bold);
        p.textCentered(st.text, cx, cy, px, st.color, st.bold);
    }
}

void drawTextOverlays(const TimelineModel& model, double t, Painter& p, int rx, int ry, int rw, int rh) {
    if (!p.font() || rh <= 0) return;
    // Tracks are stored top-first, so drawing in order paints the upper layers last.
    for (int ti = (int)model.tracks.size() - 1; ti >= 0; --ti) {
        for (const auto& c : model.tracks[ti].clips) {
            if (c.type != ClipType::Text) continue;
            if (t < c.start || t >= c.start + c.duration) continue;
            const TextStyle& st = c.text;
            if (st.text.empty()) continue;

            int px = (int)std::lround((double)st.sizePx * (double)rh / 1080.0);
            px = std::max(8, px);
            int lineH = p.font()->lineHeight(px, st.bold ? Font::ArabicBold : Font::ArabicRegular);
            int cx = rx + (int)std::lround(st.posX * rw);
            int cy = ry + (int)std::lround(st.posY * rh) - lineH / 2;

            // A soft shadow keeps white text readable over bright footage.
            int shadow = (int)std::max(2.0, px * 0.05);
            uint32_t shadowColor = 0xff000000;
            if (st.align == 0) {
                p.text(st.text, cx + shadow, cy + shadow, px, shadowColor, st.bold);
                p.text(st.text, cx, cy, px, st.color, st.bold);
            } else if (st.align == 2) {
                p.textRight(st.text, cx + shadow, cy + shadow, px, shadowColor, st.bold);
                p.textRight(st.text, cx, cy, px, st.color, st.bold);
            } else {
                p.textCentered(st.text, cx + shadow, cy + shadow, px, shadowColor, st.bold);
                p.textCentered(st.text, cx, cy, px, st.color, st.bold);
            }
        }
    }
}

} // namespace goby
