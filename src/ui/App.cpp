#include "ui/App.h"

#include "platform/Paths.h"

#include <algorithm>
#include <cmath>
#include <cstdio>
#include <cstring>

namespace goby {

namespace {

const uint32_t kBg = rgb(0x12, 0x15, 0x1a);
const uint32_t kPanel = rgb(0x1a, 0x1e, 0x25);
const uint32_t kPanelAlt = rgb(0x21, 0x26, 0x2f);
const uint32_t kBorder = rgb(0x2c, 0x33, 0x3e);
const uint32_t kText = rgb(0xe8, 0xec, 0xf2);
const uint32_t kTextDim = rgb(0x8a, 0x94, 0xa4);
const uint32_t kAccent = rgb(0x4a, 0x8f, 0xd4);
const uint32_t kPlayhead = rgb(0xe8, 0x5d, 0x5d);
const uint32_t kGreen = rgb(0x3f, 0x9e, 0x6b);

std::string timecode(double t) {
    if (t < 0) t = 0;
    int total = (int)t;
    int hh = total / 3600, mm = (total % 3600) / 60, ss = total % 60;
    int cs = (int)std::round((t - total) * 100.0);
    if (cs == 100) { cs = 0; ss += 1; }
    char buf[32];
    snprintf(buf, sizeof buf, "%02d:%02d:%02d.%02d", hh, mm, ss, cs);
    return buf;
}

} // namespace

bool App::init(int width, int height, const std::string& mediaA, const std::string& mediaB) {
    width_ = width;
    height_ = height;
    fb_ = (uint32_t*)calloc((size_t)width * height, 4);
    painter_ = new Painter(fb_, width, height);
    std::string arReg = findAsset("fonts/NotoKufiArabic-Regular.ttf");
    std::string arBold = findAsset("fonts/NotoKufiArabic-Bold.ttf");
    std::string laReg = findAsset("fonts/DejaVuSans.ttf");
    std::string laBold = findAsset("fonts/DejaVuSans-Bold.ttf");
    if (arReg.empty()) arReg = "/usr/share/fonts/truetype/noto/NotoKufiArabic-Regular.ttf";
    if (arBold.empty()) arBold = "/usr/share/fonts/truetype/noto/NotoKufiArabic-Bold.ttf";
    if (laReg.empty()) laReg = "/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf";
    if (laBold.empty()) laBold = "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf";
    if (!font_.load(arReg, arBold, laReg, laBold)) return false;
    shaper_.setFont(&font_);
    painter_->setFont(&font_);
    painter_->setShaper(&shaper_);

    mediaA_ = mediaA;
    mediaB_ = mediaB;
    model_ = TimelineModel::demoProject(mediaA, mediaB);
    peaksA_ = decodePeaks(mediaA, 220);
    peaksB_ = decodePeaks(mediaB, 220);
    selectClip(1, 0);
    return true;
}

App::Layout App::layout() const {
    Layout L;
    L.timelineTop = height_ - L.timelineH;
    L.transportTop = L.timelineTop - L.transportH;
    L.contentTop = L.headerH;
    L.contentBottom = L.transportTop;
    L.previewX = L.leftW;
    L.previewW = width_ - L.leftW - L.rightW;
    L.previewY = L.contentTop;
    L.previewH = L.contentBottom - L.contentTop;
    return L;
}

double App::clockNow() const {
    if (!playing_) return model_.playhead;
    auto d = std::chrono::steady_clock::now() - wallStart_;
    return playFrom_ + std::chrono::duration<double>(d).count();
}

double App::currentTime() const { return playing_ ? clockNow() : model_.playhead; }

double App::timeAtX(int x) const {
    Layout L = layout();
    return scroll_ + (double)(x - L.laneX) / zoom_;
}

int App::xAtTime(double t) const {
    Layout L = layout();
    return L.laneX + (int)std::round((t - scroll_) * zoom_);
}

int App::trackAtY(int y, const Layout& L) const {
    int lanesTop = L.timelineTop + L.rulerH;
    if (y < lanesTop) return -1;
    int idx = (y - lanesTop) / L.trackH;
    if (idx < 0 || idx >= (int)model_.tracks.size()) return -1;
    return idx;
}

void App::selectClip(int track, int index) {
    selTrack_ = track;
    selClip_ = index;
    dirty_ = true;
}

// --------------------------------------------------------------- playback

void App::togglePlay() {
    if (playing_) stopPlayback();
    else startPlayback(model_.playhead);
}

void App::startPlayback(double from) {
    if (from >= model_.duration()) from = 0;
    playFrom_ = from;
    model_.playhead = from;
    wallStart_ = std::chrono::steady_clock::now();
    playing_ = true;
    videoClipId_.clear();
    retargetIfNeeded();
    if (!playerRun_) {
        playerRun_ = true;
        playerThread_ = std::thread(&App::playerLoop, this);
    }
    dirty_ = true;
}

void App::stopPlayback() {
    if (!playing_) return;
    model_.playhead = clockNow();
    playing_ = false;
    playerRun_ = false;
    video_.stop();
    audio_.stop();
    if (playerThread_.joinable()) playerThread_.join();
    dirty_ = true;
}

void App::retargetIfNeeded() {
    if (!playing_) return;
    double t = clockNow();
    // Topmost video clip that covers the playhead.
    for (int ti = 0; ti < (int)model_.tracks.size(); ++ti) {
        if (model_.tracks[ti].kind != TrackKind::Video) continue;
        for (auto& c : model_.tracks[ti].clips) {
            if (t >= c.start && t < c.start + c.duration) {
                if (c.id == videoClipId_) return;
                videoClipId_ = c.id;
                double offset = c.inPoint + (t - c.start);
                video_.stop();
                audio_.stop();
                video_.start(c.srcPath, offset, 640, 360, 30.0);
                audio_.start(c.srcPath, offset, 48000);
                {
                    std::lock_guard<std::mutex> lk(frameMutex_);
                    hasFrame_ = false;
                }
                return;
            }
        }
    }
    if (!videoClipId_.empty()) {
        videoClipId_.clear();
        video_.stop();
        audio_.stop();
    }
}

void App::playerLoop() {
    while (playerRun_) {
        VideoFrame f;
        if (!video_.pull(f)) break;
        double target = playFrom_ + f.time;
        while (playerRun_) {
            if (!playing_) break;
            if (clockNow() >= target - 0.004) break;
            std::this_thread::sleep_for(std::chrono::milliseconds(2));
        }
        if (!playerRun_) break;
        std::lock_guard<std::mutex> lk(frameMutex_);
        frame_ = std::move(f);
        hasFrame_ = true;
        frameTime_ = target;
    }
}

void App::seek(double t) {
    t = std::max(0.0, std::min(t, std::max(0.0, model_.duration())));
    bool wasPlaying = playing_;
    if (wasPlaying) stopPlayback();
    model_.playhead = t;
    if (wasPlaying) startPlayback(t);
    dirty_ = true;
}

// ------------------------------------------------------------------ input

void App::handleEvent(const InputEvent& ev) {
    Layout L = layout();
    switch (ev.type) {
        case InputEvent::MouseDown: {
            if (ev.button != 1) break;
            dirty_ = true;
            // Transport play button
            int btnX = L.leftW + 18, btnY = L.transportTop + 10;
            if (ev.x >= btnX && ev.x <= btnX + 34 && ev.y >= btnY && ev.y <= btnY + 34) {
                togglePlay();
                break;
            }
            // Zoom buttons on the right of the transport bar
            int zx = width_ - L.rightW + 20, zy = L.transportTop + 12;
            if (ev.y >= zy && ev.y <= zy + 24) {
                if (ev.x >= zx && ev.x < zx + 26) { zoom_ = std::max(8.0, zoom_ / 1.25); dirty_ = true; break; }
                if (ev.x >= zx + 30 && ev.x < zx + 56) { zoom_ = std::min(400.0, zoom_ * 1.25); dirty_ = true; break; }
            }
            if (ev.y < L.timelineTop) break;
            int track = trackAtY(ev.y, L);
            if (track < 0) {
                // Ruler: scrub.
                if (ev.x >= L.laneX) { drag_ = Drag::Scrub; seek(timeAtX(ev.x)); }
                break;
            }
            double t = timeAtX(ev.x);
            Clip* hit = model_.clipAt(track, t);
            if (hit) {
                auto& clips = model_.tracks[track].clips;
                int idx = (int)(hit - clips.data());
                selectClip(track, idx);
                drag_ = Drag::Clip;
                dragTrack_ = track;
                dragClip_ = idx;
                dragGrab_ = t - hit->start;
                dragMoved_ = false;
            } else {
                drag_ = Drag::Scrub;
                seek(t);
            }
            break;
        }
        case InputEvent::MouseMove: {
            if (drag_ == Drag::Clip) {
                double t = timeAtX(ev.x);
                Clip& c = model_.tracks[dragTrack_].clips[dragClip_];
                double want = std::max(0.0, t - dragGrab_);
                double snapped = model_.snap(want, 8.0 / zoom_, &c);
                if (std::fabs(snapped - want) > 0.001) want = snapped;
                model_.moveClip(dragTrack_, dragClip_, want);
                dragMoved_ = true;
                dirty_ = true;
            } else if (drag_ == Drag::Scrub) {
                seek(timeAtX(ev.x));
            }
            break;
        }
        case InputEvent::MouseUp: {
            if (drag_ != Drag::None) { drag_ = Drag::None; dirty_ = true; }
            break;
        }
        case InputEvent::KeyDown: {
            if (ev.key == Key::Space) togglePlay();
            else if (ev.key == Key::Left) seek(currentTime() - (ev.shift ? 1.0 : 0.1));
            else if (ev.key == Key::Right) seek(currentTime() + (ev.shift ? 1.0 : 0.1));
            else if (ev.key == Key::Home) seek(0);
            else if (ev.key == Key::Escape) { stopPlayback(); quit_ = true; }
            else if (ev.key == Key::Delete && selTrack_ >= 0) {
                auto& clips = model_.tracks[selTrack_].clips;
                if (selClip_ >= 0 && selClip_ < (int)clips.size()) {
                    clips.erase(clips.begin() + selClip_);
                    selectClip(-1, -1);
                }
            }
            dirty_ = true;
            break;
        }
        case InputEvent::WindowClose:
            stopPlayback();
            quit_ = true;
            break;
        default:
            break;
    }
}

void App::update() {
    if (!playing_) return;
    double t = clockNow();
    if (t >= model_.duration()) { stopPlayback(); return; }
    retargetIfNeeded();
    dirty_ = true;
}

// ------------------------------------------------------------------ drawing

void App::draw() {
    if (!dirty_) return;
    dirty_ = false;
    Layout L = layout();
    Painter& p = *painter_;
    p.clear(kBg);
    drawHeader(p, L);
    drawMediaPanel(p, L);
    drawPreview(p, L);
    drawInspector(p, L);
    drawTransport(p, L);
    drawTimeline(p, L);
}

void App::drawHeader(Painter& p, const Layout& L) {
    p.fillRect(0, 0, width_, L.headerH, kPanel);
    p.hline(0, width_, L.headerH - 1, kBorder);
    p.fillRoundRect(14, 12, 20, 20, 5, kAccent);
    p.text("goby", 44, 12, 15, kText, true);
    p.text("native", 44 + p.textWidth("goby", 15, true) + 5, 12, 15, kAccent, true);
    p.text("eftekasat-cut-01.goby", 150, 14, 13, kTextDim);
    std::string right = "0.2.0  ·  نواة C++  ·  " + std::to_string((int)std::round(zoom_)) + " بكسل/ث";
    p.text(right, width_ - p.textWidth(right, 12) - 16, 15, 12, kTextDim);
}

void App::drawMediaPanel(Painter& p, const Layout& L) {
    int x = 0, y = L.contentTop, w = L.leftW, h = L.contentBottom - L.contentTop;
    p.fillRect(x, y, w, h, kPanel);
    p.vline(w - 1, y, y + h, kBorder);
    p.text("الوسائط", 16, y + 14, 11, kTextDim, true);

    struct Item { std::string name; double dur; uint32_t color; };
    Item items[2] = {{"opening.mp4", 8.0, rgb(0x2b, 0x4a, 0x74)},
                     {"second.mp4", 6.5, rgb(0x6d, 0x3f, 0x2b)}};
    int iy = y + 38;
    for (int i = 0; i < 2; ++i) {
        p.fillRoundRect(14, iy, w - 28, 56, 6, kPanelAlt);
        p.fillRoundRect(22, iy + 8, 40, 40, 4, items[i].color);
        p.fillRect(30, iy + 24, 4, 8, kText);
        p.fillRect(38, iy + 20, 4, 12, kText);
        p.text(items[i].name, 70, iy + 12, 12, kText);
        p.text(timecode(items[i].dur), 70, iy + 30, 11, kTextDim);
        iy += 64;
    }

    int by = y + h - 46;
    p.fillRoundRect(14, by, w - 28, 30, 6, kPanelAlt);
    p.text("+  إضافة وسائط", 26, by + 8, 12, kTextDim);
}

void App::drawPreview(Painter& p, const Layout& L) {
    int x = L.previewX, y = L.previewY, w = L.previewW, h = L.previewH;
    p.fillRect(x, y, w, h, rgb(0x0c, 0x0e, 0x12));

    int pad = 22;
    int vx = x + pad, vy = y + pad, vw = w - 2 * pad, vh = h - 2 * pad;
    p.fillRect(vx, vy, vw, vh, rgb(0x05, 0x06, 0x08));

    bool drew = false;
    {
        std::lock_guard<std::mutex> lk(frameMutex_);
        if (hasFrame_ && frame_.w > 0) {
            p.drawImageFit(frame_.pixels.data(), frame_.w, frame_.h, vx, vy, vw, vh);
            drew = true;
        }
    }
    if (!drew) {
        p.textCentered("لا يوجد إطار عند المؤشر", vx + vw / 2, vy + vh / 2 - 8, 13,
                       rgb(0x3a, 0x42, 0x4e));
    }

    // Overlay: timecode and state pill.
    p.fillRoundRect(vx + 10, vy + 10, 108, 24, 5, rgb(0x0a, 0x0c, 0x10));
    p.text(timecode(currentTime()), vx + 20, vy + 15, 13, kText);
    if (playing_) {
        p.fillRoundRect(vx + 126, vy + 10, 74, 24, 5, rgb(0x1d, 0x3a, 0x2a));
        p.fillRect(vx + 136, vy + 17, 3, 10, kGreen);
        p.fillRect(vx + 142, vy + 17, 3, 10, kGreen);
        p.text("تشغيل", vx + 152, vy + 15, 12, rgb(0x9d, 0xe0, 0xb8));
    }
}

void App::drawInspector(Painter& p, const Layout& L) {
    int w = L.rightW, x = width_ - w, y = L.contentTop, h = L.contentBottom - L.contentTop;
    p.fillRect(x, y, w, h, kPanel);
    p.vline(x, y, y + h, kBorder);
    p.text("الخصائص", x + 16, y + 14, 11, kTextDim, true);

    Clip* c = nullptr;
    if (selTrack_ >= 0 && selTrack_ < (int)model_.tracks.size()) {
        auto& clips = model_.tracks[selTrack_].clips;
        if (selClip_ >= 0 && selClip_ < (int)clips.size()) c = &clips[selClip_];
    }
    if (!c) {
        p.text("لا يوجد مقطع محدد", x + 16, y + 40, 12, kTextDim);
        return;
    }
    p.text(c->name, x + 16, y + 40, 15, kText, true);
    char trackName[8];
    snprintf(trackName, sizeof trackName, "%s", model_.tracks[selTrack_].name.c_str());
    p.text(std::string("المسار ") + trackName + (c->kind == TrackKind::Audio ? "  ·  صوت" : "  ·  فيديو"),
           x + 16, y + 62, 11, kTextDim);

    struct Row { std::string label, value; };
    Row rows[4] = {
        {"البداية", timecode(c->start)},
        {"المدة", timecode(c->duration)},
        {"النهاية", timecode(c->start + c->duration)},
        {"بداية المصدر", timecode(c->inPoint)},
    };
    int ry = y + 92;
    for (auto& r : rows) {
        p.text(r.label, x + 16, ry, 11, kTextDim);
        p.text(r.value, x + 110, ry - 1, 12, kText);
        p.hline(x + 16, x + w - 16, ry + 20, rgb(0x25, 0x2b, 0x34));
        ry += 34;
    }
    p.text("المصدر", x + 16, ry + 4, 11, kTextDim, true);
    std::string src = c->srcPath;
    size_t slash = src.find_last_of('/');
    if (slash != std::string::npos) src = src.substr(slash + 1);
    p.text(src, x + 16, ry + 24, 12, kText);
}

void App::drawTransport(Painter& p, const Layout& L) {
    int y = L.transportTop;
    p.fillRect(0, y, width_, L.transportH, kPanelAlt);
    p.hline(0, width_, y, kBorder);
    p.hline(0, width_, y + L.transportH - 1, kBorder);

    int bx = L.leftW + 18, by = y + 10;
    p.fillRoundRect(bx, by, 34, 34, 8, playing_ ? rgb(0x2f, 0x4c, 0x74) : kAccent);
    if (playing_) {
        p.fillRect(bx + 12, by + 11, 4, 12, kText);
        p.fillRect(bx + 19, by + 11, 4, 12, kText);
    } else {
        // triangle
        for (int i = 0; i < 12; ++i)
            p.vline(bx + 13 + i, by + 11 + i / 2, by + 23 - i / 2, kText);
    }

    p.text(timecode(currentTime()), bx + 50, by + 8, 17, kText, true);
    std::string total = "/ " + timecode(model_.duration());
    p.text(total, bx + 52 + p.textWidth(timecode(currentTime()), 17, true) + 8, by + 12, 12, kTextDim);

    // audio meter
    double peak = audio_.peak();
    int mx = bx + 330, my = by + 12;
    p.text("الصوت", mx, my - 4, 10, kTextDim);
    p.fillRect(mx + 52, my, 120, 10, rgb(0x10, 0x13, 0x18));
    int fill = (int)(std::min(1.0, peak * 1.4) * 120);
    uint32_t c = peak > 0.8 ? rgb(0xe0, 0x7a, 0x4a) : kGreen;
    p.fillRect(mx + 52, my, fill, 10, c);

    int zx = width_ - L.rightW + 20, zy = y + 12;
    p.fillRoundRect(zx, zy, 26, 24, 5, kPanel);
    p.text("-", zx + 9, zy + 3, 14, kText, true);
    p.fillRoundRect(zx + 30, zy, 26, 24, 5, kPanel);
    p.text("+", zx + 39, zy + 3, 14, kText, true);
    p.text("تكبير", zx + 64, zy + 6, 11, kTextDim);
}

void App::drawTimeline(Painter& p, const Layout& L) {
    int top = L.timelineTop;
    p.fillRect(0, top, width_, L.timelineH, rgb(0x16, 0x1a, 0x20));
    p.hline(0, width_, top, kBorder);

    // Ruler
    p.fillRect(0, top, width_, L.rulerH, rgb(0x1c, 0x21, 0x29));
    double pxPerSec = zoom_;
    double step = 1.0;
    while (step * pxPerSec < 56) step *= 2.0;
    double first = std::floor(scroll_ / step) * step;
    for (double t = first; t < scroll_ + (width_ - L.laneX) / pxPerSec + step; t += step) {
        int x = xAtTime(t);
        if (x < L.laneX) continue;
        p.vline(x, top + 6, top + L.rulerH, rgb(0x39, 0x41, 0x4d));
        p.text(timecode(t).substr(3, 5), x + 4, top + 5, 10, rgb(0x9a, 0xa5, 0xb6));
    }

    // Tracks
    int lanesTop = top + L.rulerH;
    for (int i = 0; i < (int)model_.tracks.size(); ++i) {
        int ty = lanesTop + i * L.trackH;
        p.fillRect(0, ty, L.laneX, L.trackH, kPanel);
        p.fillRect(L.laneX, ty, width_ - L.laneX, L.trackH,
                   i % 2 == 0 ? rgb(0x18, 0x1d, 0x24) : rgb(0x15, 0x19, 0x1f));
        p.hline(0, width_, ty + L.trackH - 1, rgb(0x22, 0x28, 0x31));

        const Track& tr = model_.tracks[i];
        p.text(tr.name, 16, ty + 12, 13, kText, true);
        p.text(tr.kind == TrackKind::Audio ? "صوت" : "فيديو", 16, ty + 32, 10, kTextDim);
        p.fillRect(16, ty + 50, 10, 4, tr.kind == TrackKind::Audio ? kGreen : kAccent);

        for (int ci = 0; ci < (int)tr.clips.size(); ++ci) {
            const Clip& c = tr.clips[ci];
            int x0 = xAtTime(c.start);
            int x1 = xAtTime(c.start + c.duration);
            int cw = std::max(6, x1 - x0);
            int cy = ty + 6, ch = L.trackH - 16;
            bool sel = (selTrack_ == i && selClip_ == ci);
            uint32_t base = c.color;
            p.fillRoundRect(x0, cy, cw, ch, 5, sel ? rgb(0x2e, 0x5b, 0x96) : base);
            p.fillRect(x0, cy, 3, ch, sel ? rgb(0x9d, 0xc4, 0xff) : rgb(0xff, 0xff, 0xff));
            if (sel) p.strokeRect(x0, cy, cw, ch, rgb(0xb8, 0xd4, 0xff), 2);
            if (cw > 46) {
                p.textRight(c.name, x0 + cw - 9, cy + 5, 11, rgb(0xf2, 0xf5, 0xfa));
            }
            if (c.kind == TrackKind::Audio) {
                const std::vector<float>& peaks = (c.srcPath == mediaB_) ? peaksB_ : peaksA_;
                int bars = std::max(1, (cw - 8) / 3);
                for (int b = 0; b < bars; ++b) {
                    size_t pi = peaks.empty() ? 0 : (size_t)((double)b / bars * peaks.size());
                    float v = peaks.empty() ? 0.2f : peaks[std::min(peaks.size() - 1, pi)];
                    int bh = (int)(v * (ch - 8));
                    bh = std::max(2, bh);
                    p.fillRect(x0 + 4 + b * 3, cy + ch - 5 - bh, 2, bh, rgb(0x9d, 0xe0, 0xb8));
                }
            }
        }
    }

    // Playhead
    int px = xAtTime(currentTime());
    if (px >= L.laneX) {
        p.vline(px, top + 4, top + L.timelineH, kPlayhead);
        p.fillRoundRect(px - 6, top + 2, 12, 12, 3, kPlayhead);
    }
}

} // namespace goby
