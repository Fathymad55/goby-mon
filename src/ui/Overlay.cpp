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

namespace {

// Byte offset of the n-th UTF-8 code point (clamped to the end).
size_t utf8Prefix(const std::string& s, size_t codePoints) {
    size_t i = 0, seen = 0;
    while (i < s.size() && seen < codePoints) {
        unsigned char c = (unsigned char)s[i];
        size_t len = c < 0x80 ? 1 : (c >> 5) == 0x6 ? 2 : (c >> 4) == 0xE ? 3 : 4;
        i += len;
        ++seen;
    }
    return i > s.size() ? s.size() : i;
}

size_t utf8Length(const std::string& s) {
    size_t n = 0;
    for (size_t i = 0; i < s.size();) {
        unsigned char c = (unsigned char)s[i];
        size_t len = c < 0x80 ? 1 : (c >> 5) == 0x6 ? 2 : (c >> 4) == 0xE ? 3 : 4;
        i += len;
        ++n;
    }
    return n;
}

// Words revealed so far, for the karaoke caption.
std::string revealWords(const std::string& s, double progress) {
    size_t words = 0;
    for (size_t i = 0; i < s.size(); ++i)
        if (s[i] == ' ') ++words;
    size_t total = words + 1;
    size_t show = (size_t)std::ceil(progress * (double)total);
    if (show >= total) return s;
    size_t seen = 0, i = 0;
    while (i < s.size() && seen < show) {
        if (s[i] == ' ') ++seen;
        ++i;
    }
    return s.substr(0, i);
}

} // namespace

void drawTextClip(const Clip& c, double progress, Painter& p, int rx, int ry, int rw, int rh) {
    const TextStyle& st = c.text;
    if (st.text.empty() || !p.font() || rh <= 0) return;
    int px = (int)std::lround((double)st.sizePx * (double)rh / 1080.0);
    px = std::max(8, px);
    int lineH = p.font()->lineHeight(px, st.bold ? Font::ArabicBold : Font::ArabicRegular);

    std::string shown = st.text;
    double posY = st.posY;
    if (st.anim == TextAnim::Typewriter) {
        size_t total = utf8Length(st.text);
        shown = st.text.substr(0, utf8Prefix(st.text, (size_t)std::ceil(progress * (double)total)));
    } else if (st.anim == TextAnim::Karaoke) {
        shown = revealWords(st.text, progress);
    } else if (st.anim == TextAnim::Credits) {
        posY = 1.05 - progress * 1.15;   // scrolls from below the frame to above it
    }
    if (shown.empty()) return;

    int cx = rx + (int)std::lround(st.posX * rw);
    int cy = ry + (int)std::lround(posY * rh) - lineH / 2;

    // The shape behind the caption: a card, a speech bubble, an arrow, a badge
    // or a band. shape 0 with paper set keeps the old card behaviour.
    int tw = p.textWidth(shown, px, st.bold);
    int pad = (int)std::lround(st.paperPad * (double)rh / 1080.0);
    int bx = cx - tw / 2 - pad, bw = tw + pad * 2;
    int by = cy - pad / 2, bh = lineH + pad;
    uint32_t colour = st.paper == 2 ? 0xff1f7a4du : st.paperColor;
    int shape = st.shape;
    if (shape == 0 && st.paper) shape = 1;
    int radius = std::max(4, pad / 2);
    switch (shape) {
        case 1:   // card
            p.fillRoundRect(bx, by, bw, bh, radius, colour);
            break;
        case 2: { // speech bubble: card plus a tail under it
            p.fillRoundRect(bx, by, bw, bh, radius, colour);
            int tx2 = rx + (int)std::lround(st.tipX * rw);
            int ax = std::max(bx + pad, std::min(bx + bw - pad, tx2));
            int halfW = std::max(6, pad);
            p.fillTriangle(ax - halfW, by + bh - 1, ax + halfW, by + bh - 1, ax, by + bh + halfW * 2,
                           colour);
            break;
        }
        case 3: { // arrow: card plus a shaft and head pointing at the target
            p.fillRoundRect(bx, by, bw, bh, radius, colour);
            int tx2 = rx + (int)std::lround(st.tipX * rw);
            int ty2 = ry + (int)std::lround(st.tipY * rh);
            int startX = tx2 < cx ? bx : bx + bw;
            int startY = cy + lineH / 2;
            int thickness = std::max(3, pad / 2);
            int dx = tx2 - startX, dy = ty2 - startY;
            int steps = std::max(1, std::abs(dx));
            for (int k = 0; k <= steps; ++k) {
                int xx = startX + dx * k / steps;
                int yy = startY + dy * k / steps;
                p.fillRect(xx, yy - thickness / 2, 2, thickness, colour);
            }
            int head = std::max(7, pad);
            int dirX = tx2 >= startX ? 1 : -1;
            p.fillTriangle(tx2, ty2, tx2 - dirX * head, ty2 - head, tx2 - dirX * head, ty2 + head,
                           colour);
            break;
        }
        case 4:   // badge: an ellipse behind the text
            p.fillEllipse(cx, cy + lineH / 2, bw / 2 + pad / 2, bh / 2 + pad / 2, colour);
            break;
        case 5:   // band: a flat bar behind the text only
            p.fillRect(bx, by + bh / 4, bw, bh / 2 + pad / 4, colour);
            break;
        default:
            break;
    }
    int shadow = (int)std::max(2.0, px * 0.05);
    uint32_t shadowColor = 0xff000000;
    if (st.align == 0) {
        p.text(shown, cx + shadow, cy + shadow, px, shadowColor, st.bold);
        p.text(shown, cx, cy, px, st.color, st.bold);
    } else if (st.align == 2) {
        p.textRight(shown, cx + shadow, cy + shadow, px, shadowColor, st.bold);
        p.textRight(shown, cx, cy, px, st.color, st.bold);
    } else {
        p.textCentered(shown, cx + shadow, cy + shadow, px, shadowColor, st.bold);
        p.textCentered(shown, cx, cy, px, st.color, st.bold);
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
            double progress = c.duration > 0.001 ? (t - c.start) / c.duration : 1.0;
            drawTextClip(c, progress, p, rx, ry, rw, rh);
            continue;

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
