#include "ui/App.h"

#include "media/Exporter.h"
#include "platform/Paths.h"
#include "core/Project.h"
#include "media/Lut.h"
#include "media/Mixer.h"
#include "ui/Overlay.h"
#include "ui/Theme.h"

#include <algorithm>
#include <cmath>
#include <cstdio>
#include <cstring>

namespace goby {

namespace {
void appendUtf8(std::string& out, char32_t cp) {
    if (cp < 0x80) out.push_back((char)cp);
    else if (cp < 0x800) {
        out.push_back((char)(0xC0 | (cp >> 6)));
        out.push_back((char)(0x80 | (cp & 0x3F)));
    } else if (cp < 0x10000) {
        out.push_back((char)(0xE0 | (cp >> 12)));
        out.push_back((char)(0x80 | ((cp >> 6) & 0x3F)));
        out.push_back((char)(0x80 | (cp & 0x3F)));
    } else {
        out.push_back((char)(0xF0 | (cp >> 18)));
        out.push_back((char)(0x80 | ((cp >> 12) & 0x3F)));
        out.push_back((char)(0x80 | ((cp >> 6) & 0x3F)));
        out.push_back((char)(0x80 | (cp & 0x3F)));
    }
}
} // namespace

namespace {

// Every colour comes from the active theme, so switching palettes is one call.
#define kBg (goby::theme().bg)
#define kPanel (goby::theme().panel)
#define kPanelAlt (goby::theme().panelAlt)
#define kMenuBg (goby::theme().menuBg)
#define kBorder (goby::theme().border)
#define kText (goby::theme().text)
#define kTextDim (goby::theme().textDim)
#define kTextOff (goby::theme().textOff)
#define kAccent (goby::theme().accent)
#define kPlayhead (goby::theme().playhead)
#define kGreen (goby::theme().green)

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

    std::string arReg = findAsset("fonts/Plex-Regular.ttf");
    std::string arBold = findAsset("fonts/Plex-Bold.ttf");
    if (arReg.empty()) arReg = findAsset("fonts/NotoKufiArabic-Regular.ttf");
    if (arBold.empty()) arBold = findAsset("fonts/NotoKufiArabic-Bold.ttf");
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
    buildMenus();
    selectClip(1, 0);
    grabFrameAt(0.0);   // the preview shows the first frame, not a placeholder
    return true;
}

void App::buildMenus() {
    menus_.clear();
    menus_.push_back(Menu{"ملف", {
        {"مشروع جديد", ActNone, false},
        {"فتح مشروع", ActOpenProject, true},
        {"حفظ المشروع", ActSaveProject, true},
        {"استيراد صورة", ActImportImage, true},
        {"حفظ كقالب", ActSaveTemplate, true},
        {"تطبيق قالب", ActLoadTemplate, true},
        {"تبديل الميديا مع الحركة", ActSwapMedia, true},
        {"فتح مشروع", ActNone, false},
        {"حفظ المشروع", ActNone, false},
        {"", ActNone, false, true},
        {"خروج", ActQuit, true},
    }});
    menus_.push_back(Menu{"تحرير", {
        {"تراجع", ActUndo, true},
        {"إعادة", ActRedo, true},
        {"", ActNone, false, true},
        {"تقسيم عند المؤشر", ActSplit, true},
        {"نسخ المقطع", ActDuplicate, true},
        {"حذف المقطع", ActDelete, true},
        {"", ActNone, false, true},
        {"إضافة مسار فيديو", ActAddVideoTrack, true},
        {"إضافة مسار صوت", ActAddAudioTrack, true},
    }});
    menus_.push_back(Menu{"عرض", {
        {"تكبير التايم لاين", ActZoomIn, true},
        {"تصغير التايم لاين", ActZoomOut, true},
        {"المحاذاة التلقائية", ActToggleSnap, true},
        {"مساحات آمنة", ActSafeAreas, true},
        {"سكوبس الألوان", ActScopes, true},
        {"بالِت دارك هادي", ActThemeDark, true},
        {"بالِت رمادى محايد", ActThemeNeutral, true},
    }});
    menus_.push_back(Menu{"نصوص", {
        {"إضافة نص", ActAddText, true},
        {"نص طويل يتقسم", ActTextLong, true},
        {"تحرير النص", ActTextEdit, true},
        {"", ActNone, false, true},
        {"استيراد SRT", ActSrtImport, true},
        {"تصدير ASS", ActExportAss, true},
    }});
    menus_.push_back(Menu{"أدوات", {
        {"استوديو", ActNone, false},
    }});
    menus_.push_back(Menu{"تصدير", {
        {"تصدير فيديو MP4", ActExport, true},
        {"تصدير الصوت WAV", ActExportWav, true},
    }});
    menus_.push_back(Menu{"مساعدة", {
        {"عن البرنامج", ActAbout, true},
    }});
}

App::Layout App::layout() const {
    Layout L;
    // The timeline takes a third of the window at most: the preview keeps the
    // room it needs to stay the biggest thing on screen.
    L.timelineH = std::max(180, std::min(320, (height_ - L.headerH - L.transportH) * 34 / 100));
    L.timelineTop = height_ - L.statusH - L.timelineH;
    L.transportTop = L.timelineTop - L.transportH;
    L.contentTop = L.headerH + L.menuH;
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

void App::pushUndo() {
    undo_.push_back(model_);
    if (undo_.size() > 100) undo_.erase(undo_.begin());
    redo_.clear();
}

void App::undoStep() {
    if (undo_.empty()) return;
    redo_.push_back(model_);
    model_ = undo_.back();
    undo_.pop_back();
    selTrack_ = selClip_ = -1;
    textEditing_ = false;
    dirty_ = true;
}

void App::redoStep() {
    if (redo_.empty()) return;
    undo_.push_back(model_);
    model_ = redo_.back();
    redo_.pop_back();
    selTrack_ = selClip_ = -1;
    dirty_ = true;
}

void App::saveProjectFile() {
    std::string err;
    std::string path = defaultProjectPath();
    if (saveProject(model_, path, &err)) {
        exportOk_ = true;
        exportStatus_ = "تم حفظ المشروع: " + path;
    } else {
        exportOk_ = false;
        exportStatus_ = "فشل الحفظ: " + err;
    }
    dirty_ = true;
}

void App::openProjectFile() {
    std::string err;
    std::string path = defaultProjectPath();
    TimelineModel loaded;
    if (loadProject(path, loaded, &err)) {
        pushUndo();
        model_ = loaded;
        selTrack_ = selClip_ = -1;
        exportOk_ = true;
        exportStatus_ = "تم فتح المشروع: " + path;
        grabFrameAt(currentTime());
    } else {
        exportOk_ = false;
        exportStatus_ = "فشل الفتح: " + err;
    }
    dirty_ = true;
}

// Peaks for the waveform lane: 2000 buckets for the whole file, decoded once.
const std::vector<float>& App::waveFor(const std::string& path) {
    auto it = waveCache_.find(path);
    if (it != waveCache_.end()) return it->second;
    std::vector<float> peaks = decodePeaks(path, 2000);
    auto res = waveCache_.emplace(path, std::move(peaks));
    return res.first->second;
}

void App::addImage(const std::string& path, double at, double duration) {
    int track = -1;
    for (int i = 0; i < (int)model_.tracks.size(); ++i)
        if (model_.tracks[i].kind == TrackKind::Video) { track = i; break; }
    if (track < 0) return;
    pushUndo();
    int idx = model_.addImageClip(track, at, duration, path);
    if (idx >= 0) selectClip(track, idx);
    dirty_ = true;
}

void App::applyDemoM2() {
    // Put the second clip on the first clip's track, butt them together and cut
    // with a fade; give the first clip a camera push.
    int moved = model_.moveClipToTrack(0, 0, 1);
    if (moved >= 0) {
        Clip& c = model_.tracks[1].clips[moved];
        c.start = model_.tracks[1].clips[0].start + model_.tracks[1].clips[0].duration;
        c.transition = TransitionType::Fade;
        c.transitionDuration = 1.2;
    }
    for (auto& c : model_.tracks[1].clips)
        if (c.type == ClipType::Video) { model_.applyCameraPreset(c, 1); break; }
    seek(model_.tracks[1].clips.empty() ? 0.0 : model_.tracks[1].clips.back().start + 0.4);
    dirty_ = true;
}

void App::applyDemoM3() {
    int track = 0;
    int a = model_.addTextClip(track, 1.0, 4.0);
    if (a >= 0) {
        model_.tracks[track].clips[a].text.text = "كارت أسود بكابشن عربي";
        model_.applyTextStyle(model_.tracks[track].clips[a], 2);
        model_.tracks[track].clips[a].name = "كارت أسود بكابشن عربي";
    }
    int b = model_.addTextClip(track, 6.0, 4.0);
    if (b >= 0) {
        model_.tracks[track].clips[b].text.text = "كابشن أصفر هايلايت";
        model_.applyTextStyle(model_.tracks[track].clips[b], 1);
        model_.tracks[track].clips[b].name = "كابشن أصفر هايلايت";
    }
    safeAreas_ = true;
    if (b >= 0) selectClip(track, b);
    seek(7.0);
    dirty_ = true;
}

void App::applyDemoM5() {
    // A graded frame with the scopes on, so the colour tools are visible.
    for (int ti = 0; ti < (int)model_.tracks.size(); ++ti)
        for (int ci = 0; ci < (int)model_.tracks[ti].clips.size(); ++ci)
            if (model_.tracks[ti].clips[ci].type == ClipType::Video) {
                Clip& c = model_.tracks[ti].clips[ci];
                c.grade.exposure = 0.25;
                c.grade.saturation = 0.25;
                c.grade.temperature = 0.2;
                c.grade.vignette = 0.45;
                selectClip(ti, ci);
                seek(c.start + 1.0);
                scopes_ = true;
                dirty_ = true;
                return;
            }
}

void App::addText(const std::string& text, double at, double duration) {
    int track = -1;
    for (int i = 0; i < (int)model_.tracks.size(); ++i)
        if (model_.tracks[i].kind == TrackKind::Video) { track = i; break; }
    if (track < 0) return;
    pushUndo();
    int idx = model_.addTextClip(track, at, duration);
    if (idx < 0) return;
    model_.tracks[track].clips[idx].text.text = text;
    model_.tracks[track].clips[idx].name = text.empty() ? "نص" : text;
    selectClip(track, idx);
    dirty_ = true;
}

Clip* App::selectedClip() {
    if (selTrack_ < 0 || selTrack_ >= (int)model_.tracks.size()) return nullptr;
    auto& clips = model_.tracks[selTrack_].clips;
    if (selClip_ < 0 || selClip_ >= (int)clips.size()) return nullptr;
    return &clips[selClip_];
}

// Appends one UTF-8 encoded code point to the selected text clip and keeps the
// clip's label in step with what it says.
void App::appendTextCodepoint(char32_t cp) {
    Clip* c = selectedClip();
    if (!c || c->type != ClipType::Text) return;
    std::string& t = c->text.text;
    if (cp < 0x80) {
        t.push_back((char)cp);
    } else if (cp < 0x800) {
        t.push_back((char)(0xC0 | (cp >> 6)));
        t.push_back((char)(0x80 | (cp & 0x3F)));
    } else if (cp < 0x10000) {
        t.push_back((char)(0xE0 | (cp >> 12)));
        t.push_back((char)(0x80 | ((cp >> 6) & 0x3F)));
        t.push_back((char)(0x80 | (cp & 0x3F)));
    } else {
        t.push_back((char)(0xF0 | (cp >> 18)));
        t.push_back((char)(0x80 | ((cp >> 12) & 0x3F)));
        t.push_back((char)(0x80 | ((cp >> 6) & 0x3F)));
        t.push_back((char)(0x80 | (cp & 0x3F)));
    }
    c->name = t.empty() ? "نص" : t;
    dirty_ = true;
}

// --- icons: 12x12, drawn with hairlines so they read at any theme ------------
void App::iconSplit(Painter& p, int x, int y, uint32_t c) {
    p.fillRect(x, y + 1, 3, 10, c);
    p.fillRect(x + 5, y, 1, 12, c);
    p.fillRect(x + 9, y + 1, 3, 10, c);
}
void App::iconCopy(Painter& p, int x, int y, uint32_t c) {
    p.strokeRect(x, y, 7, 8, c);
    p.strokeRect(x + 4, y + 3, 7, 8, c);
}
void App::iconTrash(Painter& p, int x, int y, uint32_t c) {
    p.fillRect(x + 1, y + 2, 10, 1, c);
    p.fillRect(x + 3, y + 1, 6, 1, c);
    p.strokeRect(x + 2, y + 4, 8, 7, c);
    p.fillRect(x + 4, y + 6, 1, 3, c);
    p.fillRect(x + 7, y + 6, 1, 3, c);
}
void App::iconSnap(Painter& p, int x, int y, uint32_t c) {
    p.fillRect(x, y + 2, 4, 6, c);
    p.fillRect(x + 8, y + 2, 4, 6, c);
    p.fillRect(x + 4, y + 4, 4, 2, c);
}
void App::iconTrack(Painter& p, int x, int y, int type, uint32_t c) {
    if (type == 1) {                     // audio: a small wave
        for (int i = 0; i < 5; ++i) {
            int h = 2 + (i % 2) * 4 + (i == 2 ? 3 : 0);
            p.fillRect(x + i * 2, y + 6 - h / 2, 1, h, c);
        }
    } else if (type == 2) {              // text: a T
        p.fillRect(x, y + 1, 10, 2, c);
        p.fillRect(x + 4, y + 1, 2, 9, c);
    } else if (type == 3) {              // image: a frame with a hill
        p.strokeRect(x, y + 1, 10, 8, c);
        p.fillRect(x + 2, y + 6, 2, 2, c);
        p.fillRect(x + 5, y + 4, 3, 4, c);
    } else {                             // video: a film frame
        p.strokeRect(x, y + 1, 10, 8, c);
        p.fillRect(x + 3, y + 3, 2, 2, c);
        p.fillRect(x + 6, y + 3, 2, 2, c);
    }
}

void App::addHot(int x, int y, int w, int h, int action, bool enabled) {
    Hot hot;
    hot.x = x; hot.y = y; hot.w = w; hot.h = h;
    hot.action = action;
    hot.enabled = enabled;
    hots_.push_back(hot);
}

int App::hotAt(int x, int y) const {
    for (int i = (int)hots_.size() - 1; i >= 0; --i) {
        const Hot& h = hots_[i];
        if (x >= h.x && x < h.x + h.w && y >= h.y && y < h.y + h.h) return i;
    }
    return -1;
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
    for (int ti = 0; ti < (int)model_.tracks.size(); ++ti) {
        if (model_.tracks[ti].kind != TrackKind::Video) continue;
        for (auto& c : model_.tracks[ti].clips) {
            if (t >= c.start && t < c.start + c.duration) {
                if (c.id == videoClipId_) return;
                videoClipId_ = c.id;
                double offset = c.inPoint + (t - c.start);
                video_.stop();
                audio_.stop();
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
        if (!video_.pull(f)) {
            // A clip switch stops the stream from retargetIfNeeded(), which
            // makes pull() return false. That is not the end of playback: keep
            // the thread alive so the next clip's frames are still consumed.
            if (!playerRun_) break;
            std::this_thread::sleep_for(std::chrono::milliseconds(2));
            continue;
        }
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
    else grabFrameAt(t);
    dirty_ = true;
}

// Paused, the preview shows the frame under the playhead - the same frame the
// exporter writes at that time.
void App::grabFrameAt(double t) {
    const Clip* clip = nullptr;
    for (const auto& track : model_.tracks) {
        if (track.kind != TrackKind::Video) continue;
        for (const auto& c : track.clips)
            if (t >= c.start && t < c.start + c.duration) { clip = &c; break; }
        if (clip) break;
    }
    if (!clip) {
        std::lock_guard<std::mutex> lk(frameMutex_);
        hasFrame_ = false;
        return;
    }
    VideoStream oneShot;
    oneShot.start(clip->srcPath, clip->inPoint + (t - clip->start), 640, 360, 30.0);
    VideoFrame f;
    if (oneShot.pull(f)) {
        std::lock_guard<std::mutex> lk(frameMutex_);
        frame_ = std::move(f);
        hasFrame_ = true;
    }
    oneShot.stop();
}

void App::startExport() {
    if (exporting_) return;
    if (exportThread_.joinable()) exportThread_.join();
    exporting_ = true;
    exportProgress_ = 0.0f;
    exportOk_ = false;
    exportStatus_ = "جاري التصدير…";
    static const int kSizes[4][2] = {{1920, 1080}, {1280, 720}, {1080, 1920}, {1080, 1080}};
    int preset = (exportPreset_ < 0 || exportPreset_ > 3) ? 1 : exportPreset_;
    int outW = kSizes[preset][0], outH = kSizes[preset][1];
    double outFps = (double)exportFps_;
    std::string out = exportPath_.empty() ? (executableDir() + "goby-export.mp4") : exportPath_;
    TimelineModel snapshot = model_;
    exportThread_ = std::thread([this, snapshot, out, outW, outH, outFps]() {
        ExportResult r = exportProject(snapshot, out, outW, outH, outFps, &exportProgress_);
        exportOk_ = r.ok;
        exportStatus_ = r.ok ? ("تم التصدير: " + r.path) : ("فشل التصدير: " + r.error);
        exporting_ = false;
    });
}

// ------------------------------------------------------------------ actions

void App::runAction(int action) {
    switch (action) {
        case ActQuit:
            stopPlayback();
            quit_ = true;
            break;
        case ActPlayPause:
            togglePlay();
            break;
        case ActSplit:
            pushUndo();
            if (selTrack_ >= 0 && model_.splitClip(selTrack_, selClip_, currentTime())) {
                selectClip(selTrack_, selClip_ + 1);
            }
            break;
        case ActPropStartDown:
        case ActPropStartUp: {
            Clip* c = selectedClip();
            if (c) {
                pushUndo();
                c->start = std::max(0.0, c->start + (action == ActPropStartUp ? 0.1 : -0.1));
            }
            break;
        }
        case ActPropDurDown:
        case ActPropDurUp: {
            Clip* c = selectedClip();
            if (c) {
                pushUndo();
                c->duration = std::max(0.1, c->duration + (action == ActPropDurUp ? 0.1 : -0.1));
            }
            break;
        }
        case ActPropInDown:
        case ActPropInUp: {
            Clip* c = selectedClip();
            if (c) {
                pushUndo();
                c->inPoint = std::max(0.0, c->inPoint + (action == ActPropInUp ? 0.1 : -0.1));
            }
            break;
        }
        case ActTextAlignNext: {
            Clip* c = selectedClip();
            if (c && c->type == ClipType::Text) { pushUndo(); c->text.align = (c->text.align + 1) % 3; }
            break;
        }
        case ActTextColorNext: {
            Clip* c = selectedClip();
            if (c && c->type == ClipType::Text) {
                static const uint32_t palette[5] = {0xffffffffu, 0xffffd166u, 0xff4ecdc4u, 0xffff6b6bu, 0xff101318u};
                pushUndo();
                int idx = 0;
                for (int i = 0; i < 5; ++i)
                    if (palette[i] == c->text.color) { idx = i; break; }
                c->text.color = palette[(idx + 1) % 5];
            }
            break;
        }
        case ActTextPosUp:
        case ActTextPosDown: {
            Clip* c = selectedClip();
            if (c && c->type == ClipType::Text) {
                pushUndo();
                c->text.posY += (action == ActTextPosUp ? -0.05 : 0.05);
                c->text.posY = std::max(0.05, std::min(0.95, c->text.posY));
            }
            break;
        }
        case ActTransitionFade:
        case ActTransitionSlideL:
        case ActTransitionSlideR:
        case ActTransitionZoomIn:
        case ActTransitionWipeL:
        case ActTransitionIris:
        case ActTransitionBlindsH:
        case ActTransitionSpin:
        case ActTransitionBlur:
        case ActTransitionNone: {
            Clip* c = selectedClip();
            if (!c) break;
            pushUndo();
            c->transition = action == ActTransitionNone
                                ? TransitionType::None
                                : (TransitionType)(action - ActTransitionFirst + 1);
            if (c->transitionDuration <= 0.0) c->transitionDuration = 0.6;
            break;
        }
        case ActCamStill:
        case ActCamPush:
        case ActCamPull:
        case ActCamPan:
        case ActCamTilt:
        case ActCamTravel: {
            Clip* c = selectedClip();
            if (!c) break;
            pushUndo();
            model_.applyCameraPreset(*c, action - ActCamFirst);
            break;
        }
        case ActTextStyleFirst:
        case ActTextStyleFirst + 1:
        case ActTextStyleFirst + 2:
        case ActTextStyleFirst + 3:
        case ActTextStyleFirst + 4:
        case ActTextStyleFirst + 5:
        case ActTextStyleFirst + 6:
        case ActTextStyleFirst + 7: {
            Clip* c = selectedClip();
            if (c && c->type == ClipType::Text) {
                pushUndo();
                model_.applyTextStyle(*c, action - ActTextStyleFirst);
            }
            break;
        }
        case ActGainUp:
        case ActGainDown:
        case ActFadeInUp:
        case ActFadeInDown:
        case ActFadeOutUp:
        case ActFadeOutDown:
        case ActGateUp:
        case ActGateDown:
        case ActBassUp:
        case ActBassDown:
        case ActTrebleUp:
        case ActTrebleDown:
        case ActCompUp:
        case ActCompDown:
        case ActNormalize: {
            Clip* c = selectedClip();
            if (!c) break;
            pushUndo();
            auto step = [&](double& v, double d, double lo, double hi) {
                v = std::max(lo, std::min(hi, v + d));
            };
            if (action == ActGainUp) step(c->audioGain, 0.1, 0.0, 2.0);
            if (action == ActGainDown) step(c->audioGain, -0.1, 0.0, 2.0);
            if (action == ActFadeInUp) step(c->fadeIn, 0.1, 0.0, 5.0);
            if (action == ActFadeInDown) step(c->fadeIn, -0.1, 0.0, 5.0);
            if (action == ActFadeOutUp) step(c->fadeOut, 0.1, 0.0, 5.0);
            if (action == ActFadeOutDown) step(c->fadeOut, -0.1, 0.0, 5.0);
            if (action == ActGateUp) step(c->gate, 0.1, 0.0, 1.0);
            if (action == ActGateDown) step(c->gate, -0.1, 0.0, 1.0);
            if (action == ActBassUp) step(c->bass, 1.0, -12.0, 12.0);
            if (action == ActBassDown) step(c->bass, -1.0, -12.0, 12.0);
            if (action == ActTrebleUp) step(c->treble, 1.0, -12.0, 12.0);
            if (action == ActTrebleDown) step(c->treble, -1.0, -12.0, 12.0);
            if (action == ActCompUp) step(c->comp, 0.1, 0.0, 1.0);
            if (action == ActCompDown) step(c->comp, -0.1, 0.0, 1.0);
            if (action == ActNormalize) c->normalize = !c->normalize;
            break;
        }
        case ActDetectBeats: {
            Clip* c = selectedClip();
            if (!c) break;
            pushUndo();
            int n = addBeatMarkers(model_, *c);
            exportOk_ = n > 0;
            exportStatus_ = "تم إضافة " + std::to_string(n) + " علامة نبض";
            break;
        }
        case ActScopes: scopes_ = !scopes_; break;
        case ActExpUp:
        case ActExpDown:
        case ActContrastUp:
        case ActContrastDown:
        case ActSatUp:
        case ActSatDown:
        case ActTempUp:
        case ActTempDown:
        case ActGammaUp:
        case ActGammaDown:
        case ActKeyUp:
        case ActKeyDown:
        case ActBlurUp2:
        case ActBlurDown2:
        case ActGlowUp2:
        case ActGlowDown2:
        case ActVignetteUp:
        case ActVignetteDown:
        case ActGrainUp:
        case ActGrainDown:
        case ActPixelUp:
        case ActPixelDown: {
            Clip* c = selectedClip();
            if (!c) break;
            pushUndo();
            Grade& g = c->grade;
            auto bump = [&](double& v, double d, double lo, double hi) { v = std::max(lo, std::min(hi, v + d)); };
            switch (action) {
                case ActExpUp: bump(g.exposure, 0.1, -2.0, 2.0); break;
                case ActExpDown: bump(g.exposure, -0.1, -2.0, 2.0); break;
                case ActContrastUp: bump(g.contrast, 0.05, -1.0, 1.0); break;
                case ActContrastDown: bump(g.contrast, -0.05, -1.0, 1.0); break;
                case ActSatUp: bump(g.saturation, 0.05, -1.0, 1.0); break;
                case ActSatDown: bump(g.saturation, -0.05, -1.0, 1.0); break;
                case ActTempUp: bump(g.temperature, 0.05, -1.0, 1.0); break;
                case ActTempDown: bump(g.temperature, -0.05, -1.0, 1.0); break;
                case ActGammaUp: bump(g.gamma, 0.05, 0.4, 2.5); break;
                case ActGammaDown: bump(g.gamma, -0.05, 0.4, 2.5); break;
                case ActKeyUp: bump(g.keyTolerance, 0.05, 0.0, 1.0); break;
                case ActKeyDown: bump(g.keyTolerance, -0.05, 0.0, 1.0); break;
                case ActBlurUp2: bump(g.blur, 0.1, 0.0, 1.0); break;
                case ActBlurDown2: bump(g.blur, -0.1, 0.0, 1.0); break;
                case ActGlowUp2: bump(g.glow, 0.1, 0.0, 1.0); break;
                case ActGlowDown2: bump(g.glow, -0.1, 0.0, 1.0); break;
                case ActVignetteUp: bump(g.vignette, 0.1, 0.0, 1.0); break;
                case ActVignetteDown: bump(g.vignette, -0.1, 0.0, 1.0); break;
                case ActGrainUp: bump(g.grain, 0.1, 0.0, 1.0); break;
                case ActGrainDown: bump(g.grain, -0.1, 0.0, 1.0); break;
                case ActPixelUp: bump(g.pixelate, 0.1, 0.0, 1.0); break;
                case ActPixelDown: bump(g.pixelate, -0.1, 0.0, 1.0); break;
                default: break;
            }
            break;
        }
        case ActThemeDark: setTheme(0); dirty_ = true; break;
        case ActThemeNeutral: setTheme(1); dirty_ = true; break;
        case ActMasterUp:
        case ActMasterDown:
            model_.masterVolume = std::max(0.0, std::min(2.0, model_.masterVolume +
                                             (action == ActMasterUp ? 0.1 : -0.1)));
            break;
        case ActExportWav: {
            std::vector<float> mix;
            mixTimeline(model_, mix);
            std::string path = defaultProjectPath() + ".wav";
            bool ok = writeWav16(path, mix, kMixRate, kMixChannels);
            exportOk_ = ok;
            exportStatus_ = ok ? ("تم تصدير الصوت: " + path) : "فشل تصدير الصوت";
            break;
        }
        case ActScaleUp:
        case ActScaleDown:
        case ActOpacityUp:
        case ActOpacityDown:
        case ActBlurUp:
        case ActBlurDown:
        case ActGlowUp:
        case ActGlowDown: {
            Clip* c = selectedClip();
            if (!c) break;
            pushUndo();
            if (action == ActScaleUp) c->scale = std::min(3.0, c->scale + 0.05);
            if (action == ActScaleDown) c->scale = std::max(0.1, c->scale - 0.05);
            if (action == ActOpacityUp) c->opacity = std::min(1.0, c->opacity + 0.1);
            if (action == ActOpacityDown) c->opacity = std::max(0.0, c->opacity - 0.1);
            if (action == ActBlurUp) c->motionBlur = std::min(1.0, c->motionBlur + 0.1);
            if (action == ActBlurDown) c->motionBlur = std::max(0.0, c->motionBlur - 0.1);
            if (action == ActGlowUp) c->glow = std::min(1.0, c->glow + 0.1);
            if (action == ActGlowDown) c->glow = std::max(0.0, c->glow - 0.1);
            break;
        }
        case ActUndo: undoStep(); break;
        case ActRedo: redoStep(); break;
        case ActSaveProject: saveProjectFile(); break;
        case ActOpenProject: openProjectFile(); break;
        case ActAddText: {
            int track = -1;
            for (int i = 0; i < (int)model_.tracks.size(); ++i)
                if (model_.tracks[i].kind == TrackKind::Video) { track = i; break; }
            if (track < 0) break;
            double at = currentTime();
            int idx = model_.addTextClip(track, at, 4.0);
            if (idx >= 0) {
                selectClip(track, idx);
                textEditing_ = true;
            }
            break;
        }
        case ActTextEdit: {
            Clip* c = selectedClip();
            if (c && c->type == ClipType::Text) textEditing_ = !textEditing_;
            break;
        }
        case ActTextBigger:
        case ActTextSmaller: {
            Clip* c = selectedClip();
            if (c && c->type == ClipType::Text) {
                c->text.sizePx += (action == ActTextBigger ? 8 : -8);
                c->text.sizePx = std::max(16, std::min(400, c->text.sizePx));
            }
            break;
        }
        case ActDuplicate: {
            if (selTrack_ < 0) break;
            pushUndo();
            int idx = model_.duplicateClip(selTrack_, selClip_);
            if (idx >= 0) selectClip(selTrack_, idx);
            break;
        }
        case ActDelete:
            pushUndo();
            if (selTrack_ >= 0 && model_.removeClip(selTrack_, selClip_)) selectClip(-1, -1);
            break;
        case ActZoomIn:
            zoom_ = std::min(400.0, zoom_ * 1.25);
            break;
        case ActZoomOut:
            zoom_ = std::max(8.0, zoom_ / 1.25);
            break;
        case ActToggleSnap:
            snapEnabled_ = !snapEnabled_;
            break;
        case ActAddVideoTrack:
            model_.addTrack(TrackKind::Video);
            break;
        case ActAddAudioTrack:
            model_.addTrack(TrackKind::Audio);
            break;
        case ActAbout:
            aboutOpen_ = !aboutOpen_;
            break;
        case ActExport:
            exportDialog_ = true;
            if (exportPath_.empty()) exportPath_ = executableDir() + "goby-export.mp4";
            pathFocused_ = false;
            break;
        case ActExportCancel:
            exportDialog_ = false;
            break;
        case ActExportStart:
            exportDialog_ = false;
            startExport();
            break;
        case ActExportPreset1: exportPreset_ = 0; break;
        case ActExportPreset2: exportPreset_ = 1; break;
        case ActExportPreset3: exportPreset_ = 2; break;
        case ActExportPreset4: exportPreset_ = 3; break;
        case ActExportFpsDown: exportFps_ = std::max(10, exportFps_ - 5); break;
        case ActExportFpsUp: exportFps_ = std::min(60, exportFps_ + 5); break;
        case ActExportFocusPath:
            pathFocused_ = true;
            break;
        default:
            break;
    }
    dirty_ = true;
}

// ------------------------------------------------------------------ input

void App::handleEvent(const InputEvent& ev) {
    Layout L = layout();
    switch (ev.type) {
        case InputEvent::MouseDown: {
            if (ev.button != 1) break;
            dirty_ = true;
            int hot = hotAt(ev.x, ev.y);
            if (hot >= 0) {
                const Hot& h = hots_[hot];
                if (openMenu_ >= 0) openMenu_ = -1;   // a menu item closes its menu
                if (h.enabled && h.action != ActNone) runAction(h.action);
                break;
            }
            // Clicking anywhere else closes an open menu.
            if (openMenu_ >= 0) { openMenu_ = -1; break; }

            if (ev.y < L.headerH) break;
            if (ev.y >= L.contentTop && ev.y < L.contentTop + 38 && ev.x < L.leftW) {
                static const char* names2[5] = {"الوسائط", "الأدوات", "الانتقالات", "النصوص", "الاستوديو"};
                int tx2 = L.leftW - 10;
                for (int i = 0; i < 5; ++i) {
                    int tw2 = painter_->textWidth(names2[i], 12, true) + 22;
                    if (ev.x >= tx2 - tw2 && ev.x < tx2) { activeTab_ = i; dirty_ = true; break; }
                    tx2 -= tw2 + 4;
                }
                break;
            }
            if (ev.y < L.headerH) {
                // Menus live in the header strip.
                int cursor = width_ - 300;
                for (int i = 0; i < (int)menus_.size(); ++i) {
                    int w = painter_->textWidth(menus_[i].title, 12) + 22;
                    if (ev.x >= cursor - w && ev.x < cursor) {
                        openMenu_ = (openMenu_ == i) ? -1 : i;
                        break;
                    }
                    cursor -= w;
                }
                break;
            }
            if (ev.y < L.timelineTop && ev.x >= previewFrame_[0] &&
                ev.x < previewFrame_[0] + previewFrame_[2] && ev.y >= previewFrame_[1] &&
                ev.y < previewFrame_[1] + previewFrame_[3]) {
                Clip* c = selectedClip();
                if (c && c->type != ClipType::Audio) {
                    pushUndo();
                    drag_ = Drag::Layer;
                    dragLayerX_ = ev.x;
                    dragLayerY_ = ev.y;
                    dragPosX_ = c->posX;
                    dragPosY_ = c->posY;
                    break;
                }
            }
            if (ev.y >= L.timelineTop && ev.x < L.laneX) {
                int track = trackAtY(ev.y, L);
                if (track >= 0 && track < (int)model_.tracks.size()) {
                    if (ev.shift) model_.tracks[track].solo = !model_.tracks[track].solo;
                    else model_.tracks[track].mute = !model_.tracks[track].mute;
                    dirty_ = true;
                    break;
                }
            }
            if (ev.y >= L.timelineTop) {
                int track = trackAtY(ev.y, L);
                if (track < 0) {
                    if (ev.x >= L.laneX) { drag_ = Drag::Scrub; seek(timeAtX(ev.x)); }
                    break;
                }
                double t = timeAtX(ev.x);
                Clip* hit = model_.clipAt(track, t);
                if (hit) {
                    auto& clips = model_.tracks[track].clips;
                    int idx = (int)(hit - clips.data());
                    selectClip(track, idx);
                    dragTrack_ = track;
                    dragClip_ = idx;
                    dragMoved_ = false;
                    int leftX = xAtTime(hit->start);
                    int rightX = xAtTime(hit->start + hit->duration);
                    dragTrimStart_ = hit->start;
                    dragTrimDuration_ = hit->duration;
                    dragTrimIn_ = hit->inPoint;
                    pushUndo();
                    if (std::abs(ev.x - leftX) <= 6) {
                        drag_ = Drag::TrimLeft;
                    } else if (std::abs(ev.x - rightX) <= 6) {
                        drag_ = Drag::TrimRight;
                    } else {
                        drag_ = Drag::Clip;
                        dragGrab_ = t - hit->start;
                    }
                } else {
                    drag_ = Drag::Scrub;
                    seek(t);
                }
            }
            break;
        }
        case InputEvent::MouseMove: {
            if (drag_ == Drag::None) {
                int hot = hotAt(ev.x, ev.y);
                int act = hot >= 0 ? hots_[hot].action : ActNone;
                if (act != hoverAction_) { hoverAction_ = act; dirty_ = true; }
            }
            if (drag_ == Drag::Clip) {
                double t = timeAtX(ev.x);
                // A layer can live on any track: dragging it vertically moves it
                // to whatever track is under the pointer.
                int overTrack = trackAtY(ev.y, L);
                if (overTrack >= 0 && overTrack != dragTrack_ &&
                    dragClip_ < (int)model_.tracks[dragTrack_].clips.size()) {
                    int moved = model_.moveClipToTrack(dragTrack_, dragClip_, overTrack);
                    if (moved >= 0) {
                        dragTrack_ = overTrack;
                        dragClip_ = moved;
                        selectClip(dragTrack_, dragClip_);
                    }
                }
                Clip& c = model_.tracks[dragTrack_].clips[dragClip_];
                double want = std::max(0.0, t - dragGrab_);
                if (snapEnabled_) {
                    double snapped = model_.snap(want, 8.0 / zoom_, &c);
                    if (std::fabs(snapped - want) > 0.001) want = snapped;
                }
                model_.moveClip(dragTrack_, dragClip_, want);
                dragMoved_ = true;
                dirty_ = true;
            } else if (drag_ == Drag::TrimLeft || drag_ == Drag::TrimRight) {
                if (dragClip_ < (int)model_.tracks[dragTrack_].clips.size()) {
                    Clip& c = model_.tracks[dragTrack_].clips[dragClip_];
                    double t = timeAtX(ev.x);
                    if (snapEnabled_) t = model_.snap(t, 8.0 / zoom_, &c);
                    double end = dragTrimStart_ + dragTrimDuration_;
                    if (drag_ == Drag::TrimLeft) {
                        double newStart = std::min(std::max(0.0, t), end - 0.1);
                        double delta = newStart - dragTrimStart_;
                        c.start = newStart;
                        c.duration = dragTrimDuration_ - delta;
                        c.inPoint = std::max(0.0, dragTrimIn_ + delta);
                    } else {
                        double newEnd = std::max(t, dragTrimStart_ + 0.1);
                        c.duration = newEnd - dragTrimStart_;
                    }
                    dragMoved_ = true;
                    dirty_ = true;
                }
            } else if (drag_ == Drag::Layer) {
                Clip* c = selectedClip();
                if (c && previewFrame_[2] > 0 && previewFrame_[3] > 0) {
                    c->posX = dragPosX_ + (ev.x - dragLayerX_) / (double)previewFrame_[2];
                    c->posY = dragPosY_ + (ev.y - dragLayerY_) / (double)previewFrame_[3];
                    dirty_ = true;
                }
            } else if (drag_ == Drag::Scrub) {
                seek(timeAtX(ev.x));
            }
            break;
        }
        case InputEvent::Wheel: {
            if (ev.x >= width_ - L.rightW) {
                inspectorScroll_ = std::max(0, inspectorScroll_ - ev.wheel * 40);
            } else if (ev.y >= L.timelineTop) {
                scroll_ = std::max(0.0, scroll_ - ev.wheel * (40.0 / zoom_));
            }
            dirty_ = true;
            break;
        }
        case InputEvent::MouseUp:
            if (drag_ != Drag::None) { drag_ = Drag::None; dirty_ = true; }
            break;
        case InputEvent::KeyDown: {
            if (ev.ctrl && ev.ch) {
                char c = (char)(ev.ch | 0x20);
                if (c == 'z') { undoStep(); break; }
                if (c == 'y') { redoStep(); break; }
                if (c == 's') { saveProjectFile(); break; }
                if (c == 'o') { openProjectFile(); break; }
            }
            if (textEditing_) {
                Clip* tc = selectedClip();
                if (!tc || tc->type != ClipType::Text) {
                    textEditing_ = false;
                } else if (ev.key == Key::Escape) {
                    textEditing_ = false;
                    dirty_ = true;
                    break;
                } else if (ev.ch >= 0x20) {
                    appendTextCodepoint(ev.ch);
                    break;
                } else if (ev.key == Key::Delete) {
                    std::string& t = tc->text.text;
                    while (!t.empty() && ((unsigned char)t.back() & 0xC0) == 0x80) t.pop_back();
                    if (!t.empty()) t.pop_back();
                    tc->name = t.empty() ? "نص" : t;
                    dirty_ = true;
                    break;
                } else {
                    break;   // typing swallows the shortcuts
                }
            }
            if (dialogMode_ != DialogMode::None && dialogFocused_) {
                if (ev.key == Key::Escape) { dialogMode_ = DialogMode::None; dialogFocused_ = false; }
                else if (ev.key == Key::Delete && !dialogPath_.empty()) {
                    while (!dialogPath_.empty() && ((unsigned char)dialogPath_.back() & 0xC0) == 0x80)
                        dialogPath_.pop_back();
                    if (!dialogPath_.empty()) dialogPath_.pop_back();
                } else if (ev.ch >= 0x20) {
                    appendUtf8(dialogPath_, ev.ch);
                }
                dirty_ = true;
                break;
            }
            if (exportDialog_) {
                if (ev.key == Key::Escape) { exportDialog_ = false; dirty_ = true; break; }
                if (pathFocused_) {
                    if (ev.key == Key::Delete && !exportPath_.empty()) exportPath_.pop_back();
                    else if (ev.ch >= 0x20 && ev.ch < 0x7f) exportPath_.push_back((char)ev.ch);
                    dirty_ = true;
                    break;
                }
            }
            if (ev.key == Key::Space) togglePlay();
            else if (ev.key == Key::Left) seek(currentTime() - (ev.shift ? 1.0 : 0.1));
            else if (ev.key == Key::Right) seek(currentTime() + (ev.shift ? 1.0 : 0.1));
            else if (ev.key == Key::Home) seek(0);
            else if (ev.key == Key::Escape) {
                if (openMenu_ >= 0) openMenu_ = -1;
                else if (aboutOpen_) aboutOpen_ = false;
                else { stopPlayback(); quit_ = true; }
            } else if (ev.key == Key::Delete) {
                runAction(ActDelete);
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
    if (exporting_) dirty_ = true;
    {
        // The tab indicator slides to the active tab instead of jumping.
        if (std::fabs(tabAnim_ - (double)activeTab_) > 0.01) {
            double d = (double)activeTab_ - tabAnim_;
            tabAnim_ += d * 0.35;
            dirty_ = true;
        }
    }
    {
        // Hover fades in over ~130 ms instead of snapping.
        double target = hoverAction_ != ActNone ? 1.0 : 0.0;
        if (std::fabs(hoverAlpha_ - target) > 0.01) {
            double step = 1.0 / 8.0;   // ~8 frames at 60 Hz
            hoverAlpha_ += (target > hoverAlpha_) ? step : -step;
            hoverAlpha_ = std::max(0.0, std::min(1.0, hoverAlpha_));
            dirty_ = true;
        } else if (hoverAlpha_ != target) {
            hoverAlpha_ = target;
            dirty_ = true;
        }
    }
    {
        // Autosave: a crash or a closed window never loses the timeline.
        auto now = std::chrono::steady_clock::now();
        double secs = std::chrono::duration<double>(now - wallStart_).count();
        if (secs - lastAutoSave_ > 20.0) {
            lastAutoSave_ = secs;
            std::string err;
            saveProject(model_, defaultProjectPath() + ".auto", &err);
        }
    }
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
    hots_.clear();
    Layout L = layout();
    Painter& p = *painter_;
    p.clear(kBg);
    drawHeader(p, L);
    drawMenuBar(p, L);
    drawToolsPanel(p, L);
    drawTabStrip(p, L);
    drawPreview(p, L);
    drawInspector(p, L);
    drawTransport(p, L);
    drawTimeline(p, L);
    drawStatusBar(p, L);
    if (openMenu_ >= 0) drawDropdown(p, L);
    if (aboutOpen_) drawAbout(p, L);
    if (exportDialog_) drawExportDialog(p, L);
    if (dialogMode_ != DialogMode::None) drawImportDialog(p, L);
    if (exporting_) {
        int w = 420, h = 96, x = (width_ - w) / 2, y = height_ - 150;
        p.fillRect(x, y, w, h, kMenuBg);
        p.strokeRect(x, y, w, h, kBorder);
        p.textCentered("جاري تصدير الفيديو…", x + w / 2, y + 16, 14, kText, true);
        p.fillRect(x + 30, y + 52, w - 60, 12, rgb(0x10, 0x13, 0x18));
        p.fillRect(x + 30, y + 52, (int)((w - 60) * exportProgress_.load()), 12, kAccent);
        p.textCentered(std::to_string((int)(exportProgress_.load() * 100)) + "%", x + w / 2, y + 68,
                       11, kTextDim);
    } else if (!exportStatus_.empty()) {
        p.fillRect(0, height_ - 26, width_, 26, rgb(0x1b, 0x22, 0x2b));
        p.textRight(exportStatus_, width_ - 14, height_ - 21, 11,
                    exportOk_ ? rgb(0xa8, 0xe6, 0xc2) : rgb(0xf0, 0xb0, 0xb0));
    }
}

void App::drawHeader(Painter& p, const Layout& L) {
    p.fillRect(0, 0, width_, L.headerH, kPanel);
    p.hline(0, width_, L.headerH - 1, kBorder);
    drawPanelShadow(p, 0, 0, width_, L.headerH - 1);

    // Mark and project name on the reading side.
    p.fillRoundRect(width_ - 34, 12, 20, 20, 6, kAccent);
    p.fillRect(width_ - 27, 18, 6, 8, rgb(0x14, 0x18, 0x1d));
    int nx = width_ - 44;
    p.textRight("native", nx, 13, 14, kAccent, true);
    nx -= p.textWidth("native", 14, true) + 5;
    p.textRight("goby", nx, 13, 14, kText, true);
    nx -= p.textWidth("goby", 14, true) + 18;
    p.textRight("مشروع افتكاسات ٠١", nx, 15, 12, kTextDim);

    // Menus in the same strip, grouped on the left of the mark.
    int cursor = width_ - 300;
    for (int i = 0; i < (int)menus_.size(); ++i) {
        int w = p.textWidth(menus_[i].title, 12) + 22;
        bool open = (openMenu_ == i);
        if (open) p.fillRoundRect(cursor - w, 10, w, 24, 6, kPanelAlt);
        p.textCentered(menus_[i].title, cursor - w / 2, 15, 12, open ? kText : kTextDim);
        cursor -= w + 2;
    }

    // Status on the far left.
    std::string status = std::to_string((int)std::lround(zoom_)) + "px/ث";
    p.text(status, 16, 15, 11, kTextOff);
}

void App::drawMenuBar(Painter& p, const Layout& L) {
    (void)p;
    (void)L;   // the menus are drawn inside the header strip
}

void App::drawDropdown(Painter& p, const Layout& L) {
    if (openMenu_ < 0 || openMenu_ >= (int)menus_.size()) return;
    const Menu& m = menus_[openMenu_];
    // Right edge of the title, computed the same way the header lays out.
    int cursor = width_ - 300;
    for (int i = 0; i < openMenu_; ++i) cursor -= p.textWidth(menus_[i].title, 12) + 22;
    int rightEdge = cursor;

    int itemH = 30;
    int sepH = 9;
    int panelW = 210;
    for (const auto& it : m.items) {
        int w = p.textWidth(it.label, 13) + 44;
        panelW = std::max(panelW, w);
    }
    int panelH = 8;
    for (const auto& it : m.items) panelH += it.separator ? sepH : itemH;
    panelH += 8;

    int px = rightEdge - panelW;
    int py = L.headerH + L.menuH - 1;
    p.fillRect(px + 2, py + 3, panelW, panelH, rgb(0x0b, 0x0d, 0x11));
    p.fillRect(px, py, panelW, panelH, kMenuBg);
    p.strokeRect(px, py, panelW, panelH, kBorder);

    int iy = py + 8;
    for (const auto& it : m.items) {
        if (it.separator) {
            p.hline(px + 12, px + panelW - 12, iy + 4, rgb(0x36, 0x3f, 0x4d));
            iy += sepH;
            continue;
        }
        bool hovered = false;
        int hx = 0;
        // Reuse the mouse position indirectly: the hot list is rebuilt every
        // frame, so hover is resolved by the caller passing coordinates.
        (void)hovered;
        (void)hx;
        p.textRight(it.label, px + panelW - 14, iy + 7, 13, it.enabled ? kText : kTextOff);
        addHot(px + 4, iy, panelW - 8, itemH, it.action, it.enabled);
        iy += itemH;
    }
}

void App::drawStatusBar(Painter& p, const Layout& L) {
    int y = height_ - L.statusH;
    p.fillRect(0, y, width_, L.statusH, kPanelAlt);
    p.hline(0, width_, y, kBorder);
    int clips = 0;
    for (const auto& tr : model_.tracks) clips += (int)tr.clips.size();

    // Right to left: project length, clips, playhead, then the last message.
    std::string right = "المدة " + timecode(model_.duration()) + "   ·   " +
                        std::to_string(clips) + " مقطع   ·   المؤشر " + timecode(currentTime());
    p.textRight(right, width_ - 14, y + 8, 11, kTextDim);
    std::string left = exportStatus_.empty() ? "جاهز" : exportStatus_;
    p.text(left, 14, y + 8, 11, exportStatus_.empty() ? kTextOff
                                                     : (exportOk_ ? kGreen : kPlayhead));
}

void App::drawPanelShadow(Painter& p, int x, int y, int w, int h) {
    // Two soft lines under a panel edge: enough to lift it off the background
    // without drawing a heavy border.
    p.hline(x, x + w, y + h, withAlpha(0x000000u, 70));
    p.hline(x, x + w, y + h + 1, withAlpha(0x000000u, 35));
}

void App::drawTabStrip(Painter& p, const Layout& L) {
    static const char* names[5] = {"الوسائط", "الأدوات", "الانتقالات", "النصوص", "الاستوديو"};
    int y = L.contentTop + 30;
    p.fillRect(0, y, L.leftW, 38, kPanelAlt);
    p.hline(0, L.leftW, y + 37, kBorder);
    int x = L.leftW - 10;
    for (int i = 0; i < 5; ++i) {
        int w = p.textWidth(names[i], 12, true) + 22;
        bool on = (activeTab_ == i);
        double dist = std::fabs(tabAnim_ - (double)i);
        if (dist < 1.0) {
            int fade = (int)std::lround((1.0 - dist) * 255);
            p.fillRect(x - w, y + 4, w, 30, kPanelAlt);
            p.fillRectAlpha(x - w, y + 32, w, 3, kAccent, fade);
        }
        p.textCentered(names[i], x - w / 2, y + 12, 12, on ? kText : kTextDim, on);
        int hot = ActNone;
        (void)hot;
        // Tab hits are handled in the mouse code by index; register a marker.
        addHot(x - w, y + 4, w, 30, ActNone, false);
        x -= w + 4;
    }
}

void App::drawToolsPanel(Painter& p, const Layout& L) {
    // Panel header: icon, title, hairline. Same on both side panels.
    p.fillRect(0, L.contentTop, L.leftW, 30, kPanelAlt);
    p.hline(0, L.leftW, L.contentTop + 29, kBorder);
    p.fillRoundRect(L.leftW - 26, L.contentTop + 9, 12, 12, 3, kAccent);
    p.textRight("الوسائط والأدوات", L.leftW - 34, L.contentTop + 8, 12, kText, true);
    int x = 0, y = L.contentTop, w = L.leftW, h = L.contentBottom - L.contentTop;
    p.fillRect(x, y, w, h, kPanel);
    p.vline(w - 1, y, y + h, kBorder);

    int cy = y + 10;
    auto section = [&](const std::string& title) {
        p.textRight(title, w - 14, cy, 11, kTextDim, true);
        p.hline(14, w - 14, cy + 18, rgb(0x25, 0x2b, 0x34));
        cy += 26;
    };
    auto row = [&](const std::string& label, const std::string& hint, int action, bool enabled,
                   uint32_t dotColor) {
        int rh = 40;
        if (enabled) p.fillRoundRect(12, cy, w - 24, rh - 6, 6, kPanelAlt);
        p.fillRoundRect(w - 26, cy + 12, 6, 6, 3, enabled ? dotColor : kTextOff);
        p.textRight(label, w - 38, cy + 8, 12, enabled ? kText : kTextOff);
        if (!hint.empty()) p.textRight(hint, w - 38, cy + 24, 10, kTextOff);
        if (enabled && action != ActNone) addHot(12, cy, w - 24, rh - 6, action, true);
        cy += rh;
    };

    section("الوسائط");
    if (activeTab_ == 0) {
        row("opening.mp4", "00:08.00", ActNone, false, kAccent);
        row("second.mp4", "00:06.50", ActNone, false, kAccent);
        row("test-image.jpg", "صورة", ActNone, false, kAccent);
    }

    if (activeTab_ == 1) {
        section("أدوات المقطع");
        row("تقسيم عند المؤشر", "", ActSplit, selTrack_ >= 0, kGreen);
        row("نسخ المقطع", "", ActDuplicate, selTrack_ >= 0, kGreen);
        row("حذف المقطع", "", ActDelete, selTrack_ >= 0, kPlayhead);
        row("استيراد صورة", "", ActImportImage, true, kGreen);
        row("استيراد SRT", "", ActSrtImport, true, kGreen);
        row("نص طويل يتقسم", "", ActTextLong, true, kGreen);
    }

    bool hasSel = selTrack_ >= 0 && selectedClip() != nullptr;
    if (activeTab_ == 3) {
    section("ستايلات النص");
    static const char* styleNames[8] = {"كابشن أبيض", "كابشن أصفر", "كارت أسود", "عنوان كبير",
                                        "كريديت", "كاريوكي", "آلة كاتبة", "تظليل أخضر"};
    for (int i = 0; i < 8; ++i) row(styleNames[i], "", ActTextStyleFirst + i, hasSel, kText);
    }

    if (activeTab_ == 2) {
    section("الانتقالات");
    row("تلاشي", "", ActTransitionFade, hasSel, kAccent);
    row("انزلاق يسار", "", ActTransitionSlideL, hasSel, kAccent);
    row("انزلاق يمين", "", ActTransitionSlideR, hasSel, kAccent);
    row("تكبير", "", ActTransitionZoomIn, hasSel, kAccent);
    row("مسح", "", ActTransitionWipeL, hasSel, kAccent);
    row("فتحة دائرية", "", ActTransitionIris, hasSel, kAccent);
    row("ستائر", "", ActTransitionBlindsH, hasSel, kAccent);
    row("دوران", "", ActTransitionSpin, hasSel, kAccent);
    row("ضبابي", "", ActTransitionBlur, hasSel, kAccent);
    row("بدون انتقال", "", ActTransitionNone, hasSel, kAccent);

    section("حركة الكاميرا");
    row("ثابتة", "", ActCamStill, hasSel, kGreen);
    row("دفع داخل", "", ActCamPush, hasSel, kGreen);
    row("سحب خارج", "", ActCamPull, hasSel, kGreen);
    row("بان", "", ActCamPan, hasSel, kGreen);
    row("ميل", "", ActCamTilt, hasSel, kGreen);
    row("نزول اللوح", "", ActCamTravel, hasSel, kGreen);
    }

    if (activeTab_ == 4) {
        section("الاستوديو");
        row("كروت وإنفوجرافيك", "", ActNone, false, kTextDim);
        row("خرائط وسوشيال", "", ActNone, false, kTextDim);
        row("سبورة وكتابة يدوية", "", ActNone, false, kTextDim);
        section("التصدير");
        row("تصدير الصوت WAV", "", ActExportWav, true, kGreen);
        row("تصدير ترجمة ASS", "", ActExportAss, true, kGreen);
    }
}

void App::drawPreview(Painter& p, const Layout& L) {
    int x = L.previewX, y = L.previewY, w = L.previewW, h = L.previewH;
    p.fillRect(x, y, w, h, kBg);
    p.fillRect(x, y, w, 30, kPanelAlt);
    p.hline(x, x + w, y + 29, kBorder);
    p.textRight("المعاينة", x + w - 14, y + 8, 12, kText, true);
    p.fillRoundRect(x + 12, y + 9, 12, 12, 3, kAccent);
    y += 30;
    h -= 30;
    p.vline(x, y - 30, y + h, kBorder);
    p.vline(x + w - 1, y - 30, y + h, kBorder);

    int pad = 22;
    int vx = x + pad, vy = y + pad, vw = w - 2 * pad, vh = h - 2 * pad;
    p.fillRect(vx, vy, vw, vh, theme().previewBg);

    // The preview is the same compositor the exporter runs, so transitions,
    // camera moves and layer transforms look the same in the file.
    {
        int ow = vw, oh = (int)((double)vw * 9.0 / 16.0);
        if (oh > vh) { oh = vh; ow = (int)((double)vh * 16.0 / 9.0); }
        int ox = vx + (vw - ow) / 2, oy = vy + (vh - oh) / 2;
        if (ow > 0 && oh > 0) {
            previewFrame_[0] = ox; previewFrame_[1] = oy; previewFrame_[2] = ow; previewFrame_[3] = oh;
            previewBuf_.assign((size_t)ow * oh, 0xff000000u);
            Painter pp(previewBuf_.data(), ow, oh);
            pp.setFont(p.font());
            pp.setShaper(&shaper_);
            comp_.render(model_, currentTime(), pp, ow, oh, 30.0);
            p.drawImageFit(previewBuf_.data(), ow, oh, ox, oy, ow, oh);
            if (scopes_) {
                // A small histogram in the corner: what the picture actually holds.
                int hist[32] = {0};
                for (uint32_t v : previewBuf_) {
                    int lum = (int)((((v >> 16) & 255) * 299 + ((v >> 8) & 255) * 587 +
                                     (v & 255) * 114) / 1000);
                    ++hist[std::min(31, lum * 32 / 256)];
                }
                int maxH = 1;
                for (int h2 : hist) maxH = std::max(maxH, h2);
                int bx2 = ox + 10, by2 = oy + oh - 70;
                p.fillRectAlpha(bx2, by2, 132, 60, 0x000000, 140);
                for (int i = 0; i < 32; ++i) {
                    int hh = hist[i] * 52 / maxH;
                    p.fillRect(bx2 + 4 + i * 4, by2 + 56 - hh, 3, hh, rgb(0x9d, 0xc4, 0xff));
                }
            }
            if (safeAreas_) {
                int ax = ox + (int)(ow * 0.05), ay = oy + (int)(oh * 0.05);
                p.strokeRect(ax, ay, (int)(ow * 0.90), (int)(oh * 0.90), rgb(0x60, 0xc8, 0x90));
                int tx = ox + (int)(ow * 0.10), ty = oy + (int)(oh * 0.10);
                p.strokeRect(tx, ty, (int)(ow * 0.80), (int)(oh * 0.80), rgb(0xc8, 0xb0, 0x60));
            }
        }
    }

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
    p.fillRect(x, y, w, 30, kPanelAlt);
    y -= inspectorScroll_;
    p.hline(x, x + w, y + 29, kBorder);
    p.fillRoundRect(x + 12, y + 9, 12, 12, 3, kGreen);
    p.textRight("الخصائص", x + w - 14, y + 8, 12, kText, true);
    if (inspectorScroll_ > 0) {
        // A hairline scroll indicator: the panel scrolls with the wheel.
        p.fillRect(x + w - 3, y + 40, 2, 60, kAccent);
    }

    Clip* c = nullptr;
    if (selTrack_ >= 0 && selTrack_ < (int)model_.tracks.size()) {
        auto& clips = model_.tracks[selTrack_].clips;
        if (selClip_ >= 0 && selClip_ < (int)clips.size()) c = &clips[selClip_];
    }
    if (!c) {
        p.textRight("لا يوجد مقطع محدد", x + w - 14, y + 40, 12, kTextDim);
        return;
    }
    p.textRight(c->name, x + w - 14, y + 38, 14, kText, true);
    p.textRight(std::string("المسار ") + model_.tracks[selTrack_].name +
                    (c->kind == TrackKind::Audio ? "  ·  صوت" : "  ·  فيديو"),
                x + w - 14, y + 60, 11, kTextDim);

    int textBlockY = 0;
    if (c->type == ClipType::Text) {
        int ty = y + 84;
        p.textRight("النص", x + w - 14, ty, 11, kTextDim, true);
        std::string shown = c->text.text.empty() ? "—" : c->text.text;
        if (shown.size() > 40) shown = shown.substr(0, 40) + "…";
        p.textRight(shown, x + w - 14, ty + 18, 13, kText);
        if (textEditing_) {
            p.textRight("اكتب… (Esc للخروج)", x + w - 14, ty + 40, 10, kAccent);
        }
        ty += 58;
        struct Btn { std::string label; int action; };
        Btn tb[5] = {{"تحرير النص", ActTextEdit}, {"حجم +", ActTextBigger}, {"حجم -", ActTextSmaller},
                     {"محاذاة", ActTextAlignNext}, {"لون", ActTextColorNext}};
        int bx2 = x + w - 14;
        int rowY = ty;
        int used = 0;
        for (const auto& b : tb) {
            int bw = p.textWidth(b.label, 12, true) + 20;
            if (used && bx2 - bw < x + 8) { bx2 = x + w - 14; rowY += 32; used = 0; }
            p.fillRoundRect(bx2 - bw, rowY, bw, 26, 6, b.action == ActTextEdit && textEditing_
                                                            ? rgb(0x2c, 0x4a, 0x38) : kPanelAlt);
            p.textCentered(b.label, bx2 - bw / 2, rowY + 5, 12,
                           b.action == ActTextEdit && textEditing_ ? rgb(0xa8, 0xe6, 0xc2) : kText, true);
            addHot(bx2 - bw, rowY, bw, 26, b.action, true);
            bx2 -= bw + 6;
            ++used;
        }
        // Move the caption up or down in the frame.
        int bwA = 30;
        if (bx2 - bwA < x + 8) { bx2 = x + w - 14; rowY += 32; }
        p.fillRoundRect(bx2 - bwA, rowY, bwA, 26, 6, kPanelAlt);
        p.textCentered("▲", bx2 - bwA / 2, rowY + 5, 12, kText, true);
        addHot(bx2 - bwA, rowY, bwA, 26, ActTextPosUp, true);
        p.fillRoundRect(bx2 - bwA * 2 - 6, rowY, bwA, 26, 6, kPanelAlt);
        p.textCentered("▼", bx2 - bwA * 2 - 6 + bwA / 2, rowY + 5, 12, kText, true);
        addHot(bx2 - bwA * 2 - 6, rowY, bwA, 26, ActTextPosDown, true);
        textBlockY = 76 + (rowY - ty) + 30;
    }

    struct Row { std::string label, value; int down, up; };
    Row rows[4] = {
        {"البداية", timecode(c->start), ActPropStartDown, ActPropStartUp},
        {"المدة", timecode(c->duration), ActPropDurDown, ActPropDurUp},
        {"النهاية", timecode(c->start + c->duration), ActNone, ActNone},
        {"بداية المصدر", timecode(c->inPoint), ActPropInDown, ActPropInUp},
    };
    int ry = y + 88 + textBlockY;
    for (auto& r : rows) {
        p.textRight(r.label, x + w - 14, ry, 11, kTextDim);
        p.text(r.value, x + 16, ry - 1, 12, kText);
        if (r.up != ActNone) {
            int nw = 22;
            int nx = x + 16 + 76;
            p.fillRoundRect(nx, ry - 4, nw, 20, 4, kPanelAlt);
            p.textCentered("-", nx + nw / 2, ry - 1, 12, kText, true);
            addHot(nx, ry - 4, nw, 20, r.down, true);
            p.fillRoundRect(nx + nw + 4, ry - 4, nw, 20, 4, kPanelAlt);
            p.textCentered("+", nx + nw + 4 + nw / 2, ry - 1, 12, kText, true);
            addHot(nx + nw + 4, ry - 4, nw, 20, r.up, true);
        }
        p.hline(x + 16, x + w - 16, ry + 20, rgb(0x25, 0x2b, 0x34));
        ry += 34;
    }

    // Layer look: size, opacity, motion blur and light.
    struct Look { std::string label; std::string value; int down, up; };
    Look looks[4] = {
        {"المقاس", std::to_string((int)std::lround(c->scale * 100)) + "%", ActScaleDown, ActScaleUp},
        {"الشفافية", std::to_string((int)std::lround(c->opacity * 100)) + "%", ActOpacityDown, ActOpacityUp},
        {"موشن بلور", std::to_string((int)std::lround(c->motionBlur * 100)) + "%", ActBlurDown, ActBlurUp},
        {"إضاءة", std::to_string((int)std::lround(c->glow * 100)) + "%", ActGlowDown, ActGlowUp},
    };
    for (auto& r : looks) {
        p.textRight(r.label, x + w - 14, ry, 11, kTextDim);
        p.text(r.value, x + 16, ry - 1, 12, kText);
        int nw = 22;
        int nx = x + 16 + 76;
        p.fillRoundRect(nx, ry - 4, nw, 20, 4, kPanelAlt);
        p.textCentered("-", nx + nw / 2, ry - 1, 12, kText, true);
        addHot(nx, ry - 4, nw, 20, r.down, true);
        p.fillRoundRect(nx + nw + 4, ry - 4, nw, 20, 4, kPanelAlt);
        p.textCentered("+", nx + nw + 4 + nw / 2, ry - 1, 12, kText, true);
        addHot(nx + nw + 4, ry - 4, nw, 20, r.up, true);
        p.hline(x + 16, x + w - 16, ry + 20, rgb(0x25, 0x2b, 0x34));
        ry += 30;
    }

    // Colour and effects.
    if (c->type != ClipType::Text) {
        struct CRow { std::string label; std::string value; int down, up; };
        CRow crows[6] = {
            {"التعريض", std::to_string((int)std::lround(c->grade.exposure * 100)) + "%", ActExpDown, ActExpUp},
            {"التباين", std::to_string((int)std::lround(c->grade.contrast * 100)) + "%", ActContrastDown, ActContrastUp},
            {"التشبع", std::to_string((int)std::lround(c->grade.saturation * 100)) + "%", ActSatDown, ActSatUp},
            {"الحرارة", std::to_string((int)std::lround(c->grade.temperature * 100)) + "%", ActTempDown, ActTempUp},
            {"جاما", std::to_string((int)std::lround(c->grade.gamma * 100)) + "%", ActGammaDown, ActGammaUp},
            {"كروما كي", std::to_string((int)std::lround(c->grade.keyTolerance * 100)) + "%", ActKeyDown, ActKeyUp},
        };
        for (auto& r : crows) {
            p.textRight(r.label, x + w - 14, ry, 11, kTextDim);
            p.text(r.value, x + 16, ry - 1, 12, kText);
            int nw = 22, nx = x + 16 + 76;
            p.fillRoundRect(nx, ry - 4, nw, 20, 4, kPanelAlt);
            p.textCentered("-", nx + nw / 2, ry - 1, 12, kText, true);
            addHot(nx, ry - 4, nw, 20, r.down, true);
            p.fillRoundRect(nx + nw + 4, ry - 4, nw, 20, 4, kPanelAlt);
            p.textCentered("+", nx + nw + 4 + nw / 2, ry - 1, 12, kText, true);
            addHot(nx + nw + 4, ry - 4, nw, 20, r.up, true);
            p.hline(x + 16, x + w - 16, ry + 20, rgb(0x25, 0x2b, 0x34));
            ry += 28;
        }
        struct FRow { std::string label; double value; int down, up; };
        FRow frows[5] = {
            {"بلور", c->grade.blur, ActBlurDown2, ActBlurUp2},
            {"توهج", c->grade.glow, ActGlowDown2, ActGlowUp2},
            {"فينييت", c->grade.vignette, ActVignetteDown, ActVignetteUp},
            {"حبيبات", c->grade.grain, ActGrainDown, ActGrainUp},
            {"بكسل", c->grade.pixelate, ActPixelDown, ActPixelUp},
        };
        int fx2 = x + w - 14;
        for (auto& r : frows) {
            int bw = 54;
            if (fx2 - bw < x + 8) { fx2 = x + w - 14; ry += 30; }
            bool on = r.value > 0.01;
            p.fillRoundRect(fx2 - bw, ry, bw, 24, 6, on ? rgb(0x2c, 0x4a, 0x38) : kPanelAlt);
            p.textCentered(r.label, fx2 - bw / 2, ry + 4, 11, on ? rgb(0xa8, 0xe6, 0xc2) : kText, true);
            addHot(fx2 - bw, ry, bw, 24, r.up, true);
            fx2 -= bw + 6;
        }
        ry += 32;
    }

    // Audio controls for this clip.
    if (c->type != ClipType::Text) {
        struct ARow { std::string label; std::string value; int down, up; };
        ARow arows[7] = {
            {"مستوى الصوت", std::to_string((int)std::lround(c->audioGain * 100)) + "%", ActGainDown, ActGainUp},
            {"فيد داخل", std::to_string((int)std::lround(c->fadeIn * 10)) + "‰", ActFadeInDown, ActFadeInUp},
            {"فيد خارج", std::to_string((int)std::lround(c->fadeOut * 10)) + "‰", ActFadeOutDown, ActFadeOutUp},
            {"بوابة ضوضاء", std::to_string((int)std::lround(c->gate * 100)) + "%", ActGateDown, ActGateUp},
            {"باس", std::to_string((int)c->bass) + "dB", ActBassDown, ActBassUp},
            {"تريبل", std::to_string((int)c->treble) + "dB", ActTrebleDown, ActTrebleUp},
            {"ضغط", std::to_string((int)std::lround(c->comp * 100)) + "%", ActCompDown, ActCompUp},
        };
        for (auto& r : arows) {
            p.textRight(r.label, x + w - 14, ry, 11, kTextDim);
            p.text(r.value, x + 16, ry - 1, 12, kText);
            int nw = 22, nx = x + 16 + 76;
            p.fillRoundRect(nx, ry - 4, nw, 20, 4, kPanelAlt);
            p.textCentered("-", nx + nw / 2, ry - 1, 12, kText, true);
            addHot(nx, ry - 4, nw, 20, r.down, true);
            p.fillRoundRect(nx + nw + 4, ry - 4, nw, 20, 4, kPanelAlt);
            p.textCentered("+", nx + nw + 4 + nw / 2, ry - 1, 12, kText, true);
            addHot(nx + nw + 4, ry - 4, nw, 20, r.up, true);
            p.hline(x + 16, x + w - 16, ry + 20, rgb(0x25, 0x2b, 0x34));
            ry += 30;
        }
        int bw3 = 78;
        p.fillRoundRect(x + w - 14 - bw3, ry, bw3, 26, 6, c->normalize ? rgb(0x2c, 0x4a, 0x38) : kPanelAlt);
        p.textCentered("تطبيع", x + w - 14 - bw3 / 2, ry + 5, 12,
                       c->normalize ? rgb(0xa8, 0xe6, 0xc2) : kText, true);
        addHot(x + w - 14 - bw3, ry, bw3, 26, ActNormalize, true);
        p.fillRoundRect(x + w - 22 - bw3 * 2, ry, bw3, 26, 6, kPanelAlt);
        p.textCentered("كشف النبض", x + w - 22 - bw3 * 2 + bw3 / 2, ry + 5, 11, kText, true);
        addHot(x + w - 22 - bw3 * 2, ry, bw3, 26, ActDetectBeats, true);
        ry += 34;
    }

    // Clip actions, the same operations as the menus and the tools panel.
    ry += 6;
    p.textRight("أدوات المقطع", x + w - 14, ry, 11, kTextDim, true);
    ry += 24;
    struct Btn { std::string label; int action; };
    Btn buttons[3] = {{"تقسيم", ActSplit}, {"نسخ", ActDuplicate}, {"حذف", ActDelete}};
    int bx = x + w - 14;
    for (const auto& b : buttons) {
        int bw = p.textWidth(b.label, 12, true) + 26;
        p.fillRoundRect(bx - bw, ry, bw, 28, 6, b.action == ActDelete ? rgb(0x4a, 0x24, 0x26)
                                                                     : kPanelAlt);
        p.textCentered(b.label, bx - bw / 2, ry + 6, 12,
                       b.action == ActDelete ? rgb(0xf0, 0xb0, 0xb0) : kText, true);
        addHot(bx - bw, ry, bw, 28, b.action, true);
        bx -= bw + 8;
    }

    ry += 44;
    p.textRight("المصدر", x + w - 14, ry, 11, kTextDim, true);
    std::string src = c->type == ClipType::Text ? std::string("نص على التايم لاين") : c->srcPath;
    size_t slash = src.find_last_of("/\\");
    if (slash != std::string::npos) src = src.substr(slash + 1);
    p.textRight(src, x + w - 14, ry + 20, 12, kText);
}

void App::drawTransport(Painter& p, const Layout& L) {
    int y = L.transportTop;
    p.fillRect(0, y, width_, L.transportH, kPanelAlt);
    p.hline(0, width_, y, kBorder);
    p.hline(0, width_, y + L.transportH - 1, kBorder);

    int bx = L.leftW + 18, by = y + 9;
    p.fillRoundRect(bx, by, 34, 34, 8, playing_ ? rgb(0x2f, 0x4c, 0x74) : kAccent);
    addHot(bx, by, 34, 34, ActPlayPause, true);
    if (playing_) {
        p.fillRect(bx + 12, by + 11, 4, 12, kText);
        p.fillRect(bx + 19, by + 11, 4, 12, kText);
    } else {
        for (int i = 0; i < 12; ++i)
            p.vline(bx + 13 + i, by + 11 + i / 2, by + 23 - i / 2, kText);
    }

    p.text(timecode(currentTime()), bx + 50, by + 8, 14, kText, true);
    std::string total = "/ " + timecode(model_.duration());
    p.text(total, bx + 52 + p.textWidth(timecode(currentTime()), 17, true) + 8, by + 12, 12, kTextDim);

    // Editing toolbar.
    struct Btn { std::string label; int action; bool on; bool enabled; int icon; };
    Btn buttons[4] = {
        {"تقسيم", ActSplit, false, selTrack_ >= 0, 0},
        {"نسخ", ActDuplicate, false, selTrack_ >= 0, 1},
        {"حذف", ActDelete, false, selTrack_ >= 0, 2},
        {"محاذاة", ActToggleSnap, snapEnabled_, true, 3},
    };
    int tx = bx + 330;
    for (const auto& b : buttons) {
        int bw = p.textWidth(b.label, 12, true) + 42;
        bool hover = b.enabled && hoverAction_ == b.action && hoverAlpha_ > 0.5;
        uint32_t bg = !b.enabled ? kPanel
                    : b.on        ? (hover ? rgb(0x35, 0x57, 0x41) : rgb(0x2c, 0x4a, 0x38))
                    : hover       ? kPanelAlt
                                  : kPanel;
        p.fillRoundRect(tx, by + 5, bw, 26, 7, bg);
        uint32_t fg = b.enabled ? (b.on ? rgb(0xa8, 0xe6, 0xc2) : kText) : kTextOff;
        switch (b.icon) {
            case 0: iconSplit(p, tx + 10, by + 12, fg); break;
            case 1: iconCopy(p, tx + 10, by + 12, fg); break;
            case 2: iconTrash(p, tx + 10, by + 12, fg); break;
            default: iconSnap(p, tx + 10, by + 12, fg); break;
        }
        p.text(b.label, tx + 28, by + 12, 12, fg, true);
        if (b.enabled) addHot(tx, by + 5, bw, 26, b.action, true);
        tx += bw + 8;
    }

    double peak = audio_.peak();
    int mx = tx + 16, my = by + 12;
    p.text("الصوت", mx, my - 4, 10, kTextDim);
    p.fillRect(mx + 52, my, 110, 10, rgb(0x10, 0x13, 0x18));
    int fill = (int)(std::min(1.0, peak * 1.4) * 110);
    uint32_t c = peak > 0.8 ? rgb(0xe0, 0x7a, 0x4a) : kGreen;
    p.fillRect(mx + 52, my, fill, 10, c);

    // Master fader.
    {
        int mx2 = mx + 176, my2 = by + 8;
        p.fillRoundRect(mx2, my2, 24, 22, 5, kPanel);
        p.textCentered("-", mx2 + 12, my2 + 4, 13, kText, true);
        addHot(mx2, my2, 24, 22, ActMasterDown, true);
        p.fillRoundRect(mx2 + 28, my2, 40, 22, 5, kPanelAlt);
        p.textCentered(std::to_string((int)std::lround(model_.masterVolume * 100)) + "%",
                       mx2 + 48, my2 + 5, 11, kText, true);
        p.fillRoundRect(mx2 + 72, my2, 24, 22, 5, kPanel);
        p.textCentered("+", mx2 + 84, my2 + 4, 13, kText, true);
        addHot(mx2 + 72, my2, 24, 22, ActMasterUp, true);
    }

    int zx = width_ - L.rightW + 20, zy = y + 12;
    p.fillRoundRect(zx, zy, 26, 24, 5, kPanel);
    p.text("-", zx + 9, zy + 3, 14, kText, true);
    addHot(zx, zy, 26, 24, ActZoomOut, true);
    p.fillRoundRect(zx + 30, zy, 26, 24, 5, kPanel);
    p.text("+", zx + 39, zy + 3, 14, kText, true);
    addHot(zx + 30, zy, 26, 24, ActZoomIn, true);
    p.text("تكبير", zx + 64, zy + 6, 11, kTextDim);
}

void App::drawTimeline(Painter& p, const Layout& L) {
    // (track badges are drawn with the lanes below)
    int top = L.timelineTop;
    p.fillRect(0, top, width_, L.timelineH, rgb(0x16, 0x1a, 0x20));
    p.hline(0, width_, top, kBorder);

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

    int lanesTop = top + L.rulerH;
    // No dead black under the lanes: the timeline panel runs to the window edge.
    p.fillRect(0, top + L.timelineH, width_, height_ - (top + L.timelineH), rgb(0x14, 0x16, 0x1a));
    for (int i = 0; i < (int)model_.tracks.size(); ++i) {
        int ty = lanesTop + i * L.trackH;
        if (ty > top + L.timelineH) break;
        p.fillRect(0, ty, L.laneX, L.trackH, kPanel);
        p.fillRect(L.laneX, ty, width_ - L.laneX, L.trackH,
                   i % 2 == 0 ? rgb(0x18, 0x1d, 0x24) : rgb(0x15, 0x19, 0x1f));
        p.hline(0, width_, ty + L.trackH - 1, rgb(0x22, 0x28, 0x31));

        const Track& tr = model_.tracks[i];
        int headType = tr.kind == TrackKind::Audio ? 1 : 0;
        for (const auto& hc : tr.clips) {
            if (hc.type == ClipType::Text) { headType = 2; break; }
            if (hc.type == ClipType::Image) { headType = 3; break; }
        }
        iconTrack(p, 14, ty + 8, headType, kTextDim);
        p.text(tr.name, 30, ty + 10, 13, kText, true);
        p.text(tr.kind == TrackKind::Audio ? "صوت" : "فيديو", 16, ty + 30, 10, kTextDim);
        p.fillRect(16, ty + 46, 10, 4, tr.kind == TrackKind::Audio ? kGreen : kAccent);
        // Mute and solo badges: click the header to mute, shift-click to solo.
        {
            int bx = L.laneX - 46;
            p.fillRoundRect(bx, ty + 8, 18, 16, 4, tr.mute ? rgb(0x6a, 0x2f, 0x33) : kPanelAlt);
            p.textCentered("M", bx + 9, ty + 10, 10, tr.mute ? rgb(0xf0, 0xb0, 0xb0) : kTextDim, true);
            p.fillRoundRect(bx + 22, ty + 8, 18, 16, 4, tr.solo ? rgb(0x5c, 0x54, 0x22) : kPanelAlt);
            p.textCentered("S", bx + 31, ty + 10, 10, tr.solo ? rgb(0xf0, 0xe0, 0xa0) : kTextDim, true);
        }

        for (int ci = 0; ci < (int)tr.clips.size(); ++ci) {
            const Clip& c = tr.clips[ci];
            int x0 = xAtTime(c.start);
            int x1 = xAtTime(c.start + c.duration);
            int cw = std::max(6, x1 - x0);
            int cy = ty + 6, ch = L.trackH - 16;
            bool sel = (selTrack_ == i && selClip_ == ci);
            uint32_t base = clipColor(theme(),
                                      c.type == ClipType::Audio || c.kind == TrackKind::Audio ? 1
                                      : c.type == ClipType::Text ? 2
                                      : c.type == ClipType::Image ? 3 : 0, i);
            const Theme& th = theme();
            if (th.strokeClips) {
                // Neutral palette: a thin stroke over a translucent fill, so the
                // lanes stay quiet and only the selection lights up.
                p.fillRoundRect(x0, cy, cw, ch, 6, base);
                p.strokeRect(x0, cy, cw, ch, sel ? th.accent : th.border);
                if (sel) p.strokeRect(x0 + 1, cy + 1, cw - 2, ch - 2, th.accent);
            } else {
                p.fillRoundRect(x0, cy, cw, ch, 6, sel ? rgb(0x35, 0x53, 0x77) : base);
                p.fillRoundRect(x0, cy, 3, ch, 3, sel ? th.accent : rgb(0xd8, 0xe2, 0xee));
                if (sel) p.strokeRect(x0, cy, cw, ch, th.accent, 2);
            }
            if (cw > 46) p.textRight(c.name, x0 + cw - 9, cy + 5, 11, rgb(0xf2, 0xf5, 0xfa));
            if (cw > 96) {
                char dur[24];
                snprintf(dur, sizeof dur, "%.1fث", c.duration);
                p.text(dur, x0 + 8, cy + ch - 15, 10, withAlpha(0x00ffffffu, 150) & 0x00ffffffu);
            }
            if (c.kind == TrackKind::Audio) {
                // Real peaks for the part of the file this clip actually uses:
                // trimming a clip shows the trimmed waveform, not the whole file.
                const std::vector<float>& peaks = waveFor(c.srcPath);
                double fileDur = c.inPoint + c.duration;
                for (const auto& tr2 : model_.tracks)
                    for (const auto& c2 : tr2.clips)
                        if (c2.srcPath == c.srcPath) fileDur = std::max(fileDur, c2.inPoint + c2.duration);
                int bars = std::max(1, (cw - 8) / 3);
                for (int b = 0; b < bars; ++b) {
                    double srcT = c.inPoint + (double)b / bars * c.duration;
                    size_t pi = peaks.empty() || fileDur <= 0.0
                                    ? 0
                                    : (size_t)(srcT / fileDur * peaks.size());
                    float v = peaks.empty() ? 0.2f : peaks[std::min(peaks.size() - 1, pi)];
                    int bh = std::max(2, (int)(v * (ch - 8)));
                    p.fillRect(x0 + 4 + b * 3, cy + ch - 5 - bh, 2, bh, rgb(0x9d, 0xe0, 0xb8));
                }
            }
        }
    }

    // The strip under the last lane is a button, not dead space.
    {
        int usedH = (int)model_.tracks.size() * L.trackH;
        int ay = lanesTop + usedH;
        if (ay + 28 < top + L.timelineH) {
            p.fillRect(0, ay, L.laneX, 28, kPanel);
            p.textRight("+ مسار جديد", L.laneX - 14, ay + 7, 11, kTextDim);
            p.fillRect(L.laneX, ay, width_ - L.laneX, 28, rgb(0x16, 0x19, 0x1e));
            addHot(0, ay, L.laneX, 28, ActAddVideoTrack, true);
        }
    }

    // Beat and manual markers.
    for (const auto& mk : model_.markers) {
        int mx2 = xAtTime(mk.t);
        if (mx2 < L.laneX) continue;
        p.vline(mx2, top + L.rulerH, top + L.timelineH, rgb(0x6a, 0x8f, 0xc8));
        p.fillRoundRect(mx2 - 3, top + L.rulerH - 6, 6, 6, 2, rgb(0x6a, 0x8f, 0xc8));
    }

    int px = xAtTime(currentTime());
    if (px >= L.laneX) {
        p.vline(px, top + 4, top + L.timelineH, kPlayhead);
        p.fillRoundRect(px - 6, top + 2, 12, 12, 3, kPlayhead);
    }
}

void App::drawExportDialog(Painter& p, const Layout& L) {
    int w = 560, h = 320;
    int x = (width_ - w) / 2, y = (height_ - h) / 2;
    p.fillRectAlpha(0, 0, width_, height_, 0x000000, 150);
    p.fillRect(x, y, w, h, kMenuBg);
    p.strokeRect(x, y, w, h, kBorder);
    p.textRight("تصدير الفيديو", x + w - 20, y + 16, 14, kText, true);
    p.hline(x + 16, x + w - 16, y + 46, kBorder);

    // Size presets.
    p.textRight("المقاس", x + w - 20, y + 58, 12, kTextDim, true);
    static const char* names[4] = {"1920×1080", "1280×720", "1080×1920", "1080×1080"};
    int bx = x + w - 20;
    for (int i = 0; i < 4; ++i) {
        int bw = p.textWidth(names[i], 12, true) + 24;
        bool on = (exportPreset_ == i);
        p.fillRoundRect(bx - bw, y + 78, bw, 30, 6, on ? rgb(0x2c, 0x4a, 0x38) : kPanel);
        p.textCentered(names[i], bx - bw / 2, y + 85, 12, on ? rgb(0xa8, 0xe6, 0xc2) : kText, true);
        addHot(bx - bw, y + 78, bw, 30, ActExportPreset1 + i, true);
        bx -= bw + 8;
    }

    // Frame rate.
    p.textRight("الإطارات فى الثانية", x + w - 20, y + 124, 12, kTextDim, true);
    int fx = x + w - 20;
    p.fillRoundRect(fx - 30, y + 144, 30, 30, 6, kPanel);
    p.textCentered("+", fx - 15, y + 151, 14, kText, true);
    addHot(fx - 30, y + 144, 30, 30, ActExportFpsUp, true);
    p.fillRoundRect(fx - 100, y + 144, 62, 30, 6, kPanelAlt);
    p.textCentered(std::to_string(exportFps_), fx - 69, y + 151, 13, kText, true);
    p.fillRoundRect(fx - 138, y + 144, 30, 30, 6, kPanel);
    p.textCentered("-", fx - 123, y + 151, 14, kText, true);
    addHot(fx - 138, y + 144, 30, 30, ActExportFpsDown, true);

    // Output path.
    p.textRight("مكان الحفظ", x + w - 20, y + 190, 12, kTextDim, true);
    int px = x + 16, pw = w - 36;
    p.fillRect(px, y + 210, pw, 30, pathFocused_ ? rgb(0x2a, 0x33, 0x40) : kPanelAlt);
    if (pathFocused_) p.strokeRect(px, y + 210, pw, 30, kAccent);
    std::string shown = exportPath_;
    while (p.textWidth(shown, 12) > pw - 16 && shown.size() > 4) shown.erase(0, 1);
    p.text(shown, px + 8, y + 217, 12, kText);
    addHot(px, y + 210, pw, 30, ActExportFocusPath, true);
    p.textRight(pathFocused_ ? "اكتب المسار، Backspace بيمسح" : "دوس على المسار عشان تغيّره",
                x + w - 20, y + 246, 10, kTextDim);

    // Buttons.
    int by = y + h - 52;
    int bw2 = 120;
    p.fillRoundRect(x + w - 20 - bw2, by, bw2, 34, 7, kAccent);
    p.textCentered("ابدأ التصدير", x + w - 20 - bw2 / 2, by + 8, 13, rgb(0x0d, 0x12, 0x18), true);
    addHot(x + w - 20 - bw2, by, bw2, 34, ActExportStart, true);
    p.fillRoundRect(x + w - 32 - bw2 * 2, by, bw2, 34, 7, kPanel);
    p.textCentered("إلغاء", x + w - 32 - bw2 - bw2 / 2, by + 8, 13, kText);
    addHot(x + w - 32 - bw2 * 2, by, bw2, 34, ActExportCancel, true);
}

void App::openDialog(DialogMode mode) {
    dialogMode_ = mode;
    dialogFocused_ = true;
    dialogPath_.clear();
    if (mode == DialogMode::Image || mode == DialogMode::Srt) {
        size_t slash = mediaA_.find_last_of("/\\");
        if (slash != std::string::npos) dialogPath_ = mediaA_.substr(0, slash + 1);
    }
    dirty_ = true;
}

void App::confirmDialog() {
    DialogMode mode = dialogMode_;
    std::string value = dialogPath_;
    dialogMode_ = DialogMode::None;
    dialogFocused_ = false;
    int track = -1;
    for (int i = 0; i < (int)model_.tracks.size(); ++i)
        if (model_.tracks[i].kind == TrackKind::Video) { track = i; break; }

    if (mode == DialogMode::Image && track >= 0 && !value.empty()) {
        pushUndo();
        int idx = model_.addImageClip(track, currentTime(), 5.0, value);
        if (idx >= 0) selectClip(track, idx);
        exportOk_ = true;
        exportStatus_ = "تم استيراد الصورة";
    } else if (mode == DialogMode::Srt && track >= 0 && !value.empty()) {
        pushUndo();
        std::string err;
        int n = model_.importSrt(track, value, &err);
        exportOk_ = n > 0;
        exportStatus_ = n > 0 ? ("تم استيراد " + std::to_string(n) + " سطر ترجمة") : ("فشل الاستيراد: " + err);
    } else if (mode == DialogMode::TextBlock && track >= 0 && !value.empty()) {
        pushUndo();
        int idx = model_.addTextBlock(track, currentTime(), value, 42, 2.5);
        if (idx >= 0) selectClip(track, idx);
        exportOk_ = idx >= 0;
        exportStatus_ = idx >= 0 ? "تم تقسيم النص إلى مقاطع" : "فشل إضافة النص";
    } else if (mode == DialogMode::Lut && !value.empty()) {
        Clip* c = selectedClip();
        if (c) {
            pushUndo();
            c->grade.lutPath = value;
            exportOk_ = true;
            exportStatus_ = "تم تطبيق LUT";
        }
    } else if (mode == DialogMode::SwapMedia && !value.empty()) {
        Clip* c = selectedClip();
        if (c && c->type != ClipType::Text) {
            pushUndo();
            c->srcPath = value;
            size_t slash = value.find_last_of("/\\");
            c->name = slash == std::string::npos ? value : value.substr(slash + 1);
            c->type = ClipType::Video;
            exportOk_ = true;
            exportStatus_ = "تم تبديل الميديا مع الحفاظ على الحركة";
            grabFrameAt(currentTime());
        }
    }
    dirty_ = true;
}

void App::drawImportDialog(Painter& p, const Layout& L) {
    if (dialogMode_ == DialogMode::None) return;
    const char* title = "استيراد صورة";
    const char* hint = "PNG / JPG / WebP — بيتحط عند المؤشر";
    if (dialogMode_ == DialogMode::Srt) {
        title = "استيراد ترجمة SRT";
        hint = "ملف .srt — كل سطر بيبقى مقطع نصي في وقته";
    } else if (dialogMode_ == DialogMode::TextBlock) {
        title = "نص طويل يتقسم لوحده";
        hint = "اكتب أو الصق النص — بيتقسم لمقاطع ٢.٥ ثانية";
    } else if (dialogMode_ == DialogMode::Lut) {
        title = "استيراد LUT";
        hint = "ملف .cube — بيتطبق على المقطع المحدد";
    } else if (dialogMode_ == DialogMode::SwapMedia) {
        title = "تبديل الميديا مع الحفاظ على الحركة";
        hint = "مسار الملف الجديد — الحركة والقص بيفضلوا زي ما هما";
    }

    int w = 560, h = 200;
    int x = (width_ - w) / 2, y = (height_ - h) / 2;
    p.fillRectAlpha(0, 0, width_, height_, 0x000000, 150);
    p.fillRect(x, y, w, h, kMenuBg);
    p.strokeRect(x, y, w, h, kBorder);
    p.textRight(title, x + w - 20, y + 16, 16, kText, true);
    p.hline(x + 16, x + w - 16, y + 46, kBorder);

    p.textRight("المسار / النص", x + w - 20, y + 60, 12, kTextDim, true);
    int px = x + 16, pw = w - 36;
    p.fillRect(px, y + 80, pw, 30, dialogFocused_ ? rgb(0x2a, 0x33, 0x40) : kPanelAlt);
    if (dialogFocused_) p.strokeRect(px, y + 80, pw, 30, kAccent);
    std::string shown = dialogPath_;
    while (p.textWidth(shown, 12) > pw - 16 && shown.size() > 4) shown.erase(0, 1);
    p.text(shown, px + 8, y + 87, 12, kText);
    addHot(px, y + 80, pw, 30, ActDialogFocus, true);
    p.textRight(hint, x + w - 20, y + 116, 10, kTextDim);

    int by = y + h - 52;
    int bw2 = 120;
    p.fillRoundRect(x + w - 20 - bw2, by, bw2, 34, 7, kAccent);
    p.textCentered("تم", x + w - 20 - bw2 / 2, by + 8, 13, rgb(0x0d, 0x12, 0x18), true);
    addHot(x + w - 20 - bw2, by, bw2, 34, ActDialogConfirm, true);
    p.fillRoundRect(x + w - 32 - bw2 * 2, by, bw2, 34, 7, kPanel);
    p.textCentered("إلغاء", x + w - 32 - bw2 - bw2 / 2, by + 8, 13, kText);
    addHot(x + w - 32 - bw2 * 2, by, bw2, 34, ActDialogCancel, true);
}

void App::drawAbout(Painter& p, const Layout& L) {
    int w = 420, h = 190;
    int x = (width_ - w) / 2, y = (height_ - h) / 2;
    p.fillRect(0, 0, width_, height_, rgb(0, 0, 0));
    p.fillRect(x, y, w, h, kMenuBg);
    p.strokeRect(x, y, w, h, kBorder);
    p.textCentered("goby native", x + w / 2, y + 26, 18, kText, true);
    p.textCentered("0.3.0  ·  محرر فيديو مكتوب بـ++C", x + w / 2, y + 58, 12, kTextDim);
    p.textCentered("نافذة ومحرك رسم خاص بالبرنامج، بدون متصفح", x + w / 2, y + 82, 12, kTextDim);
    p.textCentered("HarfBuzz + FriBidi للنص العربي", x + w / 2, y + 104, 12, kTextDim);
    int bw = 96;
    p.fillRoundRect(x + w / 2 - bw / 2, y + h - 52, bw, 30, 6, kPanelAlt);
    p.textCentered("إغلاق", x + w / 2, y + h - 45, 12, kText, true);
    addHot(x + w / 2 - bw / 2, y + h - 52, bw, 30, ActAbout, true);
}

} // namespace goby
