#include "ui/App.h"
#include <chrono>
#include "core/ColorPresets.h"

#include "media/Exporter.h"
#include "platform/Paths.h"
#include "core/Project.h"
#include "core/Versions.h"

#include <fstream>
#include "core/FadePresets.h"
#include "media/Lut.h"
#include "media/Mixer.h"
#include "ui/Icons.h"
#include "ui/Logo.h"
#include "ui/Type.h"
#include "ui/Strings.h"
#include "ui/Overlay.h"
#include "ui/Theme.h"

#include <algorithm>
#include <cmath>
#include <cstdio>
#include <cstring>

namespace goby {

// The seventeen mixes, named once: the clip's mix row and the group's mix row
// both read this list, so a mode can never mean two things.
static const char* kBlendNames[17] = {"عادى",   "إضافة", "ضرب",   "شاشة",  "أوفرلاى",
                                      "ضوء ناعم", "ضوء قوى", "دودج", "بيرن", "أغمق",
                                      "أفتح",  "فرق",   "استبعاد", "تدرج", "تشبع",
                                      "لون",   "إضاءة"};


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

// The buffer and the painter both follow the window size: a resized window must
// not draw into a stale buffer.
void App::resizeBuffer(int w, int h) {
    if (w <= 0 || h <= 0) return;
    free(fb_);
    fb_ = (uint32_t*)calloc((size_t)w * h, 4);
    delete painter_;
    painter_ = new Painter(fb_, w, h);
    painter_->setFont(&font_);
    painter_->setShaper(&shaper_);
}

bool App::init(int width, int height, const std::string& mediaA, const std::string& mediaB) {
    width_ = width;
    height_ = height;
    fb_ = (uint32_t*)calloc((size_t)width * height, 4);
    painter_ = new Painter(fb_, width, height);

    // One pair, designed to sit together: IBM Plex Sans Arabic and IBM Plex
    // Sans, both OFL 1.1, so they ship with the program and need no licence.
    std::string arReg = findAsset("fonts/IBMPlexSansArabic-Regular.ttf");
    std::string arBold = findAsset("fonts/IBMPlexSansArabic-Bold.ttf");
    if (arReg.empty()) arReg = findAsset("fonts/Plex-Regular.ttf");
    if (arBold.empty()) arBold = findAsset("fonts/Plex-Bold.ttf");
    if (arReg.empty()) arReg = findAsset("fonts/NotoKufiArabic-Regular.ttf");
    if (arBold.empty()) arBold = findAsset("fonts/NotoKufiArabic-Bold.ttf");
    std::string laReg = findAsset("fonts/IBMPlexSans-Regular.ttf");
    std::string laBold = findAsset("fonts/IBMPlexSans-Bold.ttf");
    if (laReg.empty()) laReg = findAsset("fonts/DejaVuSans.ttf");
    if (laBold.empty()) laBold = findAsset("fonts/DejaVuSans-Bold.ttf");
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
    loadSettings(defaultSettingsPath(), settings_);   // a missing file keeps the defaults
    // The fade shelf is per install, not per project, so a saved pair is
    // there for the next video too.
    fadePresets_ = defaultFadePresets();
    loadFadePresets(defaultFadePresetsPath(), fadePresets_);
    applySettings();
    selectClip(1, 0);
    grabFrameAt(0.0);   // the preview shows the first frame, not a placeholder
    return true;
}

void App::buildMenus() {
    menus_.clear();
    menus_.push_back(Menu{T(Str::MenuFile), {
        {T(Str::NewProject), ActNone, false},
        {T(Str::OpenProject), ActOpenProject, true},
        {T(Str::SaveProject), ActSaveProject, true},
        {T(Str::ImportImage), ActImportImage, true},
        {T(Str::SaveTemplate), ActSaveTemplate, true},
        {T(Str::ApplyTemplate), ActLoadTemplate, true},
        {T(Str::SwapMedia), ActSwapMedia, true},
        {T(Str::OpenProject), ActNone, false},
        {T(Str::SaveProject), ActNone, false},
        {"", ActNone, false, true},
        {T(Str::Quit), ActQuit, true},
    }});
    menus_.push_back(Menu{T(Str::MenuEdit), {
        {T(Str::Undo), ActUndo, true},
        {T(Str::Redo), ActRedo, true},
        {"", ActNone, false, true},
        {T(Str::SplitAtPlayhead), ActSplit, true},
        {T(Str::DuplicateClip), ActDuplicate, true},
        {T(Str::DeleteClip), ActDelete, true},
        {"", ActNone, false, true},
        {T(Str::AddVideoTrack), ActAddVideoTrack, true},
        {T(Str::AddAudioTrack), ActAddAudioTrack, true},
        {"", ActNone, false, true},
        {T(Str::SelectAll), ActSelectAll, true},
        {T(Str::GroupSelected), ActGroup, true},
        {T(Str::Ungroup), ActUngroup, true},
        {"", ActNone, false, true},
        {T(Str::RippleDelete), ActRippleDelete, true},
        {T(Str::OpenGap), ActOpenGap, true},
    }});
    menus_.push_back(Menu{T(Str::MenuView), {
        {T(Str::ZoomIn), ActZoomIn, true},
        {T(Str::ZoomOut), ActZoomOut, true},
        {T(Str::SnapAuto), ActToggleSnap, true},
        {T(Str::SafeAreas), ActSafeAreas, true},
        {T(Str::Scopes), ActScopes, true},
        {T(Str::ThemeDark), ActThemeDark, true},
        {T(Str::ThemeNeutral), ActThemeNeutral, true},
    }});
    menus_.push_back(Menu{T(Str::MenuText), {
        {T(Str::AddText), ActAddText, true},
        {T(Str::LongText), ActTextLong, true},
        {T(Str::EditText), ActTextEdit, true},
        {"", ActNone, false, true},
        {T(Str::ImportSrt), ActSrtImport, true},
        {T(Str::ExportAss), ActExportAss, true},
    }});
    menus_.push_back(Menu{T(Str::MenuTools), {
        {T(Str::MotionPath), ActMotionPath, true},
        {T(Str::Callout), ActCallout, true},
        {T(Str::SaveMotionPreset), ActAnimSavePreset, true},
        {T(Str::ApplyMotionPreset), ActAnimApplyPreset, true},
        {"", ActNone, false, true},
        {T(Str::Settings), ActSettingsOpen, true},
        {T(Str::Studio), ActNone, false},
    }});
    menus_.push_back(Menu{T(Str::MenuExport), {
        {T(Str::ExportMp4), ActExport, true},
        {T(Str::ExportWav), ActExportWav, true},
        {T(Str::ExportGif), ActExportGif, true},
        {T(Str::ExportMp3), ActExportMp3, true},
    }});
    menus_.push_back(Menu{T(Str::MenuHelp), {
        {T(Str::About), ActAbout, true},
    }});
}

App::Layout App::layout() const {
    Layout L;
    // The timeline takes a third of the window at most: the preview keeps the
    // room it needs to stay the biggest thing on screen.
    // The timeline is as tall as the tracks it holds, not a fixed slab: a
    // project with four tracks must not leave a third of the window empty under
    // them, and a project with ten must still scroll rather than eat the
    // preview. It never takes more than 62% of the window.
    int tracksH = (int)model_.tracks.size() * trackH_ + L.rulerH + 14;   // + scrollbar strip
    int maxH = (height_ - L.headerH - L.transportH) * 62 / 100;
    L.timelineH = std::max(150, std::min(tracksH, maxH));
    L.timelineTop = height_ - L.statusH - L.timelineH;
    L.transportTop = L.timelineTop - L.transportH;
    L.contentTop = L.headerH + L.menuH;
    L.contentBottom = L.transportTop;
    // The side panels grow a little with the window and give the picture the
    // extra room: a fixed width wastes a wide screen on empty panel, and a
    // narrow window must still leave the picture usable.
    L.leftW = std::max(220, std::min(300, width_ * 19 / 100));
    L.rightW = std::max(250, std::min(340, width_ * 21 / 100));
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
    int idx = (y - lanesTop + laneScrollY_) / trackH_;
    if (idx < 0 || idx >= (int)model_.tracks.size()) return -1;
    return idx;
}

void App::selectClip(int track, int index) {
    selTrack_ = track;
    selClip_ = index;
    selIds_.clear();
    if (track >= 0 && track < (int)model_.tracks.size() && index >= 0 &&
        index < (int)model_.tracks[track].clips.size())
        selIds_.push_back(model_.tracks[track].clips[index].id);
    dirty_ = true;
}

bool App::isSelected(const std::string& id) const {
    return std::find(selIds_.begin(), selIds_.end(), id) != selIds_.end();
}

void App::selectOnly(const std::string& id) {
    selIds_.clear();
    if (!id.empty()) selIds_.push_back(id);
}

void App::toggleSelected(const std::string& id) {
    auto it = std::find(selIds_.begin(), selIds_.end(), id);
    if (it != selIds_.end()) selIds_.erase(it);
    else selIds_.push_back(id);
}

void App::applySettings() {
    clampSettings(settings_);
    // The language table is read by every draw, so this is the whole switch:
    // rebuild the menus and let the next frame paint in the new language.
    setLanguage(settings_.language.c_str());
    buildMenus();
    setTheme(settings_.theme);
    snapEnabled_ = settings_.snap;
    snapPixels_ = settings_.snapDistance;
    // The export dialog opens on the canvas the project is designed for.
    for (int i = 0; i < 4; ++i) {
        static const int sizes[4][2] = {{1920, 1080}, {1280, 720}, {1080, 1920}, {1080, 1080}};
        if (sizes[i][0] == settings_.canvasW && sizes[i][1] == settings_.canvasH) exportPreset_ = i;
    }
    exportFps_ = (int)std::lround(settings_.fps);
    dirty_ = true;
}

ExportOptions App::exportOptions() const {
    static const int sizes[4][2] = {{1920, 1080}, {1280, 720}, {1080, 1920}, {1080, 1080}};
    ExportOptions o;
    int preset = (exportPreset_ < 0 || exportPreset_ > 3) ? 1 : exportPreset_;
    o.width = sizes[preset][0];
    o.height = sizes[preset][1];
    o.fps = (double)exportFps_;
    o.quality = exportQuality_;
    o.gpu = settings_.gpu;
    o.format = (ExportFormat)std::max(0, std::min(3, exportFormat_));
    // The default range is the content itself, not the whole timeline: a project
    // whose last clip ends at 8s exports 8s even if the timeline is longer.
    TimelineModel::Range content = model_.contentRange();
    o.rangeStart = exportRange_ == 1 ? currentTime() : content.start;
    o.rangeEnd = content.end;
    // The audio-only chip names the file this build can really write: MP3 when
    // the FFmpeg has an MP3 encoder, otherwise AAC in .m4a, otherwise WAV.
    std::string ext = o.format == ExportFormat::Wav ? ".wav"
                    : o.format == ExportFormat::Mp3 ? audioOnlyExtension()
                    : o.format == ExportFormat::Gif ? ".gif" : ".mp4";
    std::string base = exportPath_;
    if (base.empty()) base = executableDir() + "goby-export";
    // One path field for every format: swap the extension instead of asking the
    // user to retype the file name when they change format.
    size_t dot = base.find_last_of('.');
    size_t slash = base.find_last_of("/\\");
    if (dot != std::string::npos && (slash == std::string::npos || dot > slash)) base = base.substr(0, dot);
    o.path = base + ext;
    return o;
}

// Three real frames from the clip's own window, cached. Thumbnails are what
// makes a video clip read as video instead of a coloured block, and the decode
// happens once per clip.
const std::vector<App::Thumb>& App::thumbStripFor(const Clip& c) {
    static const std::vector<Thumb> empty;
    if (c.type != ClipType::Video || c.srcPath.empty()) return empty;
    char key[600];
    snprintf(key, sizeof key, "%s@%.2f+%.2f", c.srcPath.c_str(), c.inPoint, c.duration);
    auto it = thumbStrips_.find(key);
    if (it != thumbStrips_.end()) return it->second;
    std::vector<Thumb> strip;
    const int tw = 96, th = 54;
    for (int k = 0; k < 3; ++k) {
        double at = c.inPoint + c.duration * (k / 3.0);
        VideoStream vs;
        Thumb t;
        if (vs.start(c.srcPath, at, tw, th, 30.0)) {
            VideoFrame f;
            if (vs.pull(f) && f.w > 0 && f.h > 0) {
                t.w = f.w;
                t.h = f.h;
                t.px = f.pixels;
            }
            vs.stop();
        }
        if (t.px.empty()) break;
        strip.push_back(std::move(t));
    }
    auto res = thumbStrips_.emplace(key, std::move(strip));
    return res.first->second;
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
                // A push-in over the clip, so the animation bar is visible.
                goby::AnimKey a, b;
                a.t = 0.0; a.posX = c.posX; a.posY = c.posY; a.scale = c.scale; a.opacity = 1.0;
                b.t = c.duration; b.posX = c.posX; b.posY = c.posY; b.scale = c.scale * 1.12;
                b.opacity = 1.0;
                c.anim = {a, b};
                selectClip(ti, ci);
                seek(c.start + 1.0);
                scopes_ = true;
                dirty_ = true;
                return;
            }
}

void App::applyDemoM7() {
    applyDemoM6();
    m7_ = true;
    // The pair the demo already grouped gets a mix of its own, so the group
    // row in the inspector has something real to show.
    int g = 0;
    for (const auto& tr : model_.tracks)
        for (const auto& c : tr.clips)
            if (c.group != 0) { g = c.group; break; }
    if (g != 0) {
        GroupFx& fx = model_.fxFor(g);
        fx.opacity = 0.75;
        fx.blend = 0;
    }
    // Land on the clip on the second video track: it is the one inside a group.
    for (int ti = 0; ti < (int)model_.tracks.size(); ++ti)
        if (!model_.tracks[ti].clips.empty() && model_.tracks[ti].clips[0].group != 0) {
            selectClip(ti, 0);
            break;
        }
}

void App::applyDemoM8() {
    applyDemoM6();
    m8_ = true;
    // The mask goes on the clip the picture actually comes from: the topmost
    // one that covers the playhead, not a lower clip that is covered by it.
    seek(1.4);
    for (int i = 0; i < (int)model_.tracks.size(); ++i) {
        if (model_.tracks[i].kind != TrackKind::Video || model_.tracks[i].hidden) continue;
        bool picked = false;
        for (int j = 0; j < (int)model_.tracks[i].clips.size(); ++j) {
            const Clip& c = model_.tracks[i].clips[j];
            if (c.type == ClipType::Video && 1.4 >= c.start && 1.4 < c.start + c.duration) {
                selectClip(i, j);
                picked = true;
                break;
            }
        }
        if (picked) break;
    }
    // A mask on a layer that is covered by an identical layer below it shows
    // nothing: for the demo, the masked clip is the only picture.
    {
        Clip* sel = selectedClip();
        for (int i = 0; i < (int)model_.tracks.size(); ++i) {
            if (model_.tracks[i].kind != TrackKind::Video) continue;
            bool holds = false;
            for (const auto& c : model_.tracks[i].clips)
                if (sel && c.id == sel->id) holds = true;
            model_.tracks[i].hidden = !holds;
        }
    }
    seek(1.4);
    activeTab_ = 0;
}

namespace {

// The kind of file a path is, from its extension: the bin groups by this, and
// an import decides its track from it.
int kindForPath(const std::string& path) {
    std::string ext;
    size_t dot = path.find_last_of('.');
    if (dot != std::string::npos) ext = path.substr(dot + 1);
    for (char& c : ext) c = (char)std::tolower((unsigned char)c);
    if (ext == "mp3" || ext == "wav" || ext == "m4a" || ext == "wma" || ext == "aac" ||
        ext == "flac" || ext == "ogg")
        return 1;
    if (ext == "jpg" || ext == "jpeg" || ext == "png" || ext == "bmp" || ext == "gif" ||
        ext == "tif" || ext == "tiff" || ext == "webp")
        return 2;
    if (ext == "txt" || ext == "srt" || ext == "ass" || ext == "vtt") return 3;
    return 0;
}

std::string fileStem(const std::string& path) {
    size_t slash = path.find_last_of("/\\");
    return slash == std::string::npos ? path : path.substr(slash + 1);
}

} // namespace

void App::addToBin(const std::string& path, int kind, double duration) {
    if (path.empty()) return;
    for (auto& m : mediaBin_) {
        if (m.path == path) {
            if (duration > 0.0 && m.duration <= 0.0) m.duration = duration;
            return;
        }
    }
    MediaItem item;
    item.path = path;
    item.name = fileStem(path);
    item.kind = kind;
    item.duration = duration;
    std::ifstream probe(path, std::ios::binary);
    item.missing = !probe.good();
    mediaBin_.push_back(item);
}

// The bin is the project's own files. A file that is imported but not placed
// yet stays in it, which is what a bin is for.
void App::refreshMediaBin() {
    for (auto& m : mediaBin_) m.uses = 0;
    for (const auto& tr : model_.tracks) {
        for (const auto& c : tr.clips) {
            if (c.srcPath.empty()) continue;
            int kind = c.type == ClipType::Image ? 2
                     : c.kind == TrackKind::Audio ? 1
                     : c.type == ClipType::Audio ? 1 : 0;
            addToBin(c.srcPath, kind, c.duration);
            for (auto& m : mediaBin_)
                if (m.path == c.srcPath) ++m.uses;
        }
    }
}

int App::trackForKind(int kind) const {
    // Video and images want a picture track, sound wants an audio track; the
    // first unlocked one of that kind wins.
    TrackKind want = kind == 1 ? TrackKind::Audio : TrackKind::Video;
    for (int i = 0; i < (int)model_.tracks.size(); ++i)
        if (model_.tracks[i].kind == want && !model_.tracks[i].locked) return i;
    return -1;
}

int App::insertMedia(const std::string& path, int kind, int track, double at) {
    if (path.empty()) return -1;
    if (track < 0 || track >= (int)model_.tracks.size()) track = trackForKind(kind);
    if (track < 0) return -1;
    if (model_.tracks[track].locked) return -1;
    at = std::max(0.0, at);
    int idx = -1;
    if (kind == 2) {
        idx = model_.addImageClip(track, at, settings_.defaultImageSeconds, path);
    } else if (kind == 1) {
        // Sound goes on as a clip whose track carries the audio.
        Clip c;
        c.id = model_.newClipId("audio");
        c.name = fileStem(path);
        c.srcPath = path;
        c.kind = TrackKind::Audio;
        c.type = ClipType::Video;   // the file is decoded; the track is audio
        c.start = at;
        c.duration = 5.0;
        c.color = 0xff3f9e6b;
        model_.tracks[track].clips.push_back(c);
        idx = (int)model_.tracks[track].clips.size() - 1;
    } else {
        idx = model_.addImageClip(track, at, 5.0, path);   // same insert, picture kind
        if (idx >= 0) {
            model_.tracks[track].clips[idx].type = ClipType::Video;
            model_.tracks[track].clips[idx].name = fileStem(path);
        }
    }
    if (idx >= 0) {
        selectClip(track, idx);
        addToBin(path, kind, model_.tracks[track].clips[idx].duration);
        refreshMediaBin();
        dirty_ = true;
    }
    return idx;
}

void App::importPath(const std::string& path) {
    if (path.empty()) return;
    int kind = kindForPath(path);
    if (kind == 3) {
        // A text or subtitle file becomes timed caption clips.
        std::string err;
        int track = trackForKind(0);
        if (track < 0) return;
        pushUndo();
        int n = 0;
        std::string ext = path.substr(path.find_last_of('.') + 1);
        for (char& ch : ext) ch = (char)std::tolower((unsigned char)ch);
        if (ext == "srt") {
            n = model_.importSrt(track, path, &err);
        } else {
            std::ifstream f(path);
            std::string all, line;
            while (std::getline(f, line)) {
                if (!all.empty()) all += "\n";
                all += line;
            }
            if (!all.empty()) {
                int idx = model_.addTextBlock(track, currentTime(), all, 42, 2.5);
                n = idx >= 0 ? 1 : 0;
            }
        }
        exportOk_ = n > 0;
        exportStatus_ = n > 0 ? ("تم الاستيراد: " + std::to_string(n) + " مقطع")
                              : ("فشل الاستيراد: " + err);
        addToBin(path, 3, 0.0);
        refreshMediaBin();
        dirty_ = true;
        return;
    }
    int track = trackForKind(kind);
    if (track < 0) {
        exportOk_ = false;
        exportStatus_ = "مفيش تراك مناسب للاستيراد";
        return;
    }
    pushUndo();
    int idx = insertMedia(path, kind, track, currentTime());
    exportOk_ = idx >= 0;
    exportStatus_ = idx >= 0 ? ("تم استيراد " + fileStem(path)) : "فشل الاستيراد";
}

// True when runAction has a branch for this action. The menus are checked
// against this list, so a menu item that was added without a handler fails a
// test instead of looking like a working button.
int App::visibleBinCount() const {
    if (mediaQuery_.empty()) return (int)mediaBin_.size();
    int n = 0;
    for (const auto& m : mediaBin_)
        if (m.name.find(mediaQuery_) != std::string::npos) ++n;
    return n;
}

bool App::everyMenuItemHandled(std::string* missing) const {
    for (const auto& m : menus_)
        for (const auto& it : m.items) {
            if (it.separator || it.action == ActNone) continue;
            if (!actionHandled(it.action)) {
                if (missing) *missing = it.label;
                return false;
            }
        }
    return true;
}

bool App::actionHandled(int action) const {
    switch (action) {
        case ActQuit: case ActPlayPause: case ActSplit: case ActDuplicate: case ActDelete:
        case ActZoomIn: case ActZoomOut: case ActToggleSnap: case ActAddVideoTrack:
        case ActAddAudioTrack: case ActAddText: case ActTextEdit: case ActAbout:
        case ActExport: case ActExportStart: case ActExportCancel: case ActUndo: case ActRedo:
        case ActSaveProject: case ActOpenProject: case ActImportImage: case ActImportMedia:
        case ActImportTextFile: case ActSrtImport: case ActTextLong: case ActSwapMedia:
        case ActImportLut: case ActSafeAreas: case ActExportAss: case ActSaveTemplate:
        case ActLoadTemplate: case ActBinInsertHere: case ActBinRemove: case ActBinFocusSearch:
        case ActSettingsOpen: case ActSetThemeNext: case ActThemeDark: case ActThemeNeutral:
        case ActGroup: case ActUngroup: case ActSelectAll: case ActClearSel:
        case ActRippleDelete: case ActOpenGap: case ActMotionPath: case ActCallout:
        case ActAnimSavePreset: case ActAnimApplyPreset: case ActScopes: case ActZoomFit:
        case ActExportWav: case ActExportGif: case ActExportMp3: case ActClipLock:
        case ActDetectBeats: case ActMaskKey: case ActMaskClearKeys: case ActMaskInvert:
        case ActFadeLibSave: case ActNormalize:
            return true;
        default: break;
    }
    if (action >= ActToolModuleFirst && action < ActToolModuleFirst + 32) return true;
    if (action >= ActMaskShapeFirst && action < ActMaskShapeFirst + 8) return true;
    if (action >= ActMaskPresetFirst && action < ActMaskPresetFirst + 8) return true;
    if (action >= ActFadeLibFirst && action < ActFadeLibFirst + 32) return true;
    if (action >= ActGroupBlendFirst && action < ActGroupBlendFirst + 32) return true;
    if (action >= ActBlendFirst && action < ActBlendFirst + 17) return true;
    if (action >= ActTextStyleFirst && action < ActTextStyleFirst + 8) return true;
    if (action >= ActTransitionFirst && action <= ActTransitionNone) return true;
    if (action >= ActCamFirst && action < ActCamFirst + 8) return true;
    if (action >= ActTrackMuteFirst && action < ActTrackMuteFirst + 32) return true;
    if (action >= ActTrackSoloFirst && action < ActTrackSoloFirst + 32) return true;
    if (action >= ActTrackLockFirst && action < ActTrackLockFirst + 32) return true;
    if (action >= ActTrackHideFirst && action < ActTrackHideFirst + 32) return true;
    if (action >= ActToolFirst && action < ActToolFirst + 8) return true;
    return false;
}

void App::dropPaths(const std::vector<std::string>& paths, int x, int y) {
    if (paths.empty()) return;
    Layout L = layout();
    bool overTimeline = y >= L.timelineTop + L.rulerH && x >= L.laneX;
    bool overBin = x < L.leftW && y < L.timelineTop;
    if (!overTimeline) {
        // On the bin (or anywhere else): the files join the library only.
        for (const auto& path : paths) addToBin(path, kindForPath(path), 0.0);
        refreshMediaBin();
        if (overBin)
            exportStatus_ = "تم إضافة " + std::to_string(paths.size()) + " ملف للمكتبة";
        dirty_ = true;
        return;
    }
    // On the timeline: each file becomes a clip where it was dropped, laid one
    // after another so two files never land on top of each other.
    int track = trackAtY(y, L);
    if (track < 0 || track >= (int)model_.tracks.size()) track = -1;
    double at = timeAtX(x);
    pushUndo();
    int placed = 0;
    for (const auto& path : paths) {
        int kind = kindForPath(path);
        if (kind == 3) {
            importPath(path);
            ++placed;
            continue;
        }
        int useTrack = track >= 0 ? track : trackForKind(kind);
        int idx = insertMedia(path, kind, useTrack, at);
        if (idx >= 0) {
            ++placed;
            const Clip& c = model_.tracks[useTrack].clips[idx];
            at = c.start + c.duration;
        }
    }
    exportOk_ = placed > 0;
    exportStatus_ = "تم إضافة " + std::to_string(placed) + " ملف من السحب";
    dirty_ = true;
}

void App::applyDemoMenus() {
    applyDemoM8();
    menusDemo_ = true;
}

void App::applyDemoBin() {
    applyDemoM6();
    binDemo_ = true;
    activeTab_ = 0;   // the media bin
    seek(2.0);
    // Two more files in the library, brought in the same way a desktop drop
    // does, so the video shows the real path and not a staged list.
    std::vector<std::string> extra = {mediaA_, mediaB_};
    dropPaths(extra, 120, 200);
    refreshMediaBin();
}

void App::setFringeFixForTest(bool on) {
    Clip* c = selectedClip();
    if (c == nullptr) return;
    if (on) {
        c->grade.keyErode = 2.0;
        c->grade.keyDespillWidth = 3.0;
        c->grade.keyDespillEdge = 1.0;
        c->grade.skinFix = 1.0;
    } else {
        c->grade.keyErode = 0.0;
        c->grade.keyDespillWidth = 0.0;
        c->grade.keyDespillEdge = 0.0;
        c->grade.skinFix = 0.0;
    }
    dirty_ = true;
}

void App::applyDemoChroma(int mode) {
    // A green-screen take sitting over a different clip, which is the only way
    // the removal is visible: what is behind it is a second layer.
    model_ = TimelineModel();
    int bg = model_.addTrack(TrackKind::Video);
    Clip back;
    back.id = "chroma-bg";
    back.name = "خلفية";
    back.srcPath = mediaB_;
    back.duration = 12.0;
    back.color = 0xff5b7fa8;
    model_.tracks[bg].clips.push_back(back);
    // A real green-screen take of a person when it is there (hair, shadow and
    // spill are the point), otherwise the synthetic fixture.
    std::string take = mediaA_;
    size_t slash = take.find_last_of('/');
    std::string dir = slash != std::string::npos ? take.substr(0, slash + 1) : std::string();
    take = dir + "gs-person.mp4";
    FILE* probe = fopen(take.c_str(), "rb");
    if (probe != nullptr) {
        fclose(probe);
    } else {
        take = dir + "greenscreen.mp4";
    }
    int fg = model_.addTrack(TrackKind::Video);
    Clip front;
    front.id = "chroma-take";
    front.name = "جرين سكرين";
    front.srcPath = take;
    front.duration = 12.0;
    front.color = 0xff3f9e6b;
    model_.tracks[fg].clips.push_back(front);
    selTrack_ = fg;
    selClip_ = 0;
    trackH_ = 54;
    activeTab_ = 2;
    // Scroll the inspector to the colour and mask controls, so the recording
    // shows the settings being changed and not just the picture.
    inspectorScroll_ = std::getenv("GOBY_INSP_SCROLL") ? atoi(std::getenv("GOBY_INSP_SCROLL")) : 1040;
    // The same take with and without the fringe work, so a before/after frame
    // differs in nothing else.
    Clip* fc = selectedClip();
    if (fc != nullptr && mode > 0) {
        fc->grade.keyTolerance = 0.50;
        fc->grade.keyGrow = 0.08;
        fc->grade.keySpill = 0.75;
        if (mode > 1) {
            fc->grade.keyErode = 2.0;
            fc->grade.keyDespillWidth = 3.0;
            fc->grade.keyDespillEdge = 1.0;
            fc->grade.skinFix = 1.0;
        }
    }
    if (getenv("GOBY_TRACE"))
        fprintf(stderr, "demo mode %d grade tol %.2f erode %.2f width %.2f edge %.2f skin %.2f\n",
                mode, fc ? fc->grade.keyTolerance : -1.0, fc ? fc->grade.keyErode : -1.0,
                fc ? fc->grade.keyDespillWidth : -1.0, fc ? fc->grade.keyDespillEdge : -1.0,
                fc ? fc->grade.skinFix : -1.0);
    seek(2.0);
}

bool App::pickKeyColourAt(int x, int y) {
    int ox = previewFrame_[0], oy = previewFrame_[1];
    int ow = previewFrame_[2], oh = previewFrame_[3];
    if (ow <= 0 || oh <= 0) return false;
    if (x < ox || x >= ox + ow || y < oy || y >= oy + oh) return false;
    Clip* c = selectedClip();
    if (c == nullptr) return false;
    uint32_t px = previewBuf_[(size_t)(y - oy) * ow + (x - ox)];
    pushUndo();
    c->grade.keyR = ((px >> 16) & 255) / 255.0;
    c->grade.keyG = ((px >> 8) & 255) / 255.0;
    c->grade.keyB = (px & 255) / 255.0;
    // The picture the user clicked was the take with the key off, so the key
    // comes back on at the tolerance it had before, or a usable one.
    c->grade.keyTolerance = keyTolBeforePick_ > 0.001 ? keyTolBeforePick_ : 0.35;
    exportStatus_ = "لون الكى اتاخد من الصورة";
    pickKey_ = false;
    dirty_ = true;
    return true;
}

void App::scriptTick(double now) {
    // One action every three seconds, in the order a person would work: land on
    // a clip, open the chart tool, change its type, insert it, then play it back
    // so the entrance and the exit are both seen.
    if (scriptStart_ < 0.0) scriptStart_ = now;
    double t = now - scriptStart_;
    // The colour-key demo holds each step longer: a key, a spill pass and a
    // hand-drawn region each need a beat to be read in the recording.
    int step = (int)(t / (chromaDemo_ ? 4.0 : 3.0));
    if (getenv("GOBY_TRACE")) fprintf(stderr, "t %.1f step %d\n", t, step);
    if (chromaDemo_) {
        // The order a person works in: look at the take, switch the key on,
        // take the cast off, then clean one spot by hand and see the matte
        // change while it plays.
        if (step == scriptStep_) return;
        scriptStep_ = step;
        Clip* c = selectedClip();
        if (c == nullptr) return;
        if (step == 1) {
            // The colour comes from the picture, not from a number: the picker
            // goes on, the click lands on the backdrop, the key comes back on.
            seek(2.0);
            runAction(ActPickKeyColour);
            int ox = previewFrame_[0], oy = previewFrame_[1];
            int ow = previewFrame_[2], oh = previewFrame_[3];
            if (ow > 0 && oh > 0) {
                pickKeyColourAt(ox + ow / 8, oy + oh / 5);
            }
        } else if (step == 2) {
            pushUndo();
            seek(3.0);
            c->grade.keySpill = 0.90;
            c->grade.keySpillRange = 0.70;
            exportStatus_ = "قوة إزالة الانعكاس 90%";
        } else if (step == 3) {
            pushUndo();
            seek(2.4);
            Mask region;
            region.shape = MaskShape::Ellipse;
            region.x = 0.30; region.y = 0.55; region.w = 0.26; region.h = 0.30;
            region.feather = 0.03;
            region.action = MaskAction::Remove;
            c->maskLayers.push_back(region);
            exportStatus_ = "منطقة تنضيف يدوية";
        } else if (step == 4) {
            pushUndo();
            seek(4.0);
            c->grade.keyGrow = 0.08;   // the key's edge pushed out
            exportStatus_ = "توسيع حد الكى";
        } else if (step == 5) {
            // No playback here: in a scripted run the transport clock is not the
            // wall clock, and the playhead ran past the clip. The steps above
            // already move the take, so the motion is seen as it is adjusted.
            seek(4.0);
        }
        return;
    }
    if (binDemo_) {
        // The bin, used the way a person uses it: drag a file out onto a track,
        // double-click another, drop two from the desktop, then the row menu.
        if (step == scriptStep_) return;
        scriptStep_ = step;
        Layout L = layout();
        auto click = [this](int x, int y, int button, bool down) {
            InputEvent e;
            e.type = down ? InputEvent::MouseDown : InputEvent::MouseUp;
            e.x = x;
            e.y = y;
            e.button = button;
            handleEvent(e);
        };
        auto move = [this](int x, int y) {
            InputEvent e;
            e.type = InputEvent::MouseMove;
            e.x = x;
            e.y = y;
            handleEvent(e);
        };
        switch (step) {
            case 1:
                if (!binRows_.empty()) {
                    const BinRow& r = binRows_.front();
                    click(r.x + r.w / 2, r.y + r.h / 2, 1, true);
                }
                break;
            case 2:
                // Drag it out and drop it on the second video track.
                move(L.laneX + 260, L.timelineTop + L.rulerH + trackH_ + trackH_ / 2);
                break;
            case 3:
                click(L.laneX + 260, L.timelineTop + L.rulerH + trackH_ + trackH_ / 2, 1, false);
                break;
            case 4:
                // Double-click the next row: it lands at the playhead.
                if (binRows_.size() > 1) {
                    const BinRow& r = binRows_[1];
                    click(r.x + r.w / 2, r.y + r.h / 2, 1, true);
                    click(r.x + r.w / 2, r.y + r.h / 2, 1, false);
                    click(r.x + r.w / 2, r.y + r.h / 2, 1, true);
                    click(r.x + r.w / 2, r.y + r.h / 2, 1, false);
                }
                break;
            case 5: {
                // Two files dropped straight onto the timeline.
                std::vector<std::string> files = {mediaA_, mediaB_};
                dropPaths(files, L.laneX + 620, L.timelineTop + L.rulerH + trackH_ / 2);
                break;
            }
            case 6:
                if (!binRows_.empty()) {
                    const BinRow& r = binRows_.back();
                    click(r.x + r.w / 2, r.y + r.h / 2, 3, true);
                    click(r.x + r.w / 2, r.y + r.h / 2, 3, false);
                }
                break;
            case 7:
                if (!binRows_.empty()) {
                    const BinRow& r = binRows_.front();
                    click(r.x + r.w / 2, r.y + r.h / 2, 1, true);
                    click(r.x + r.w / 2, r.y + r.h / 2, 1, false);
                }
                break;
            default: break;
        }
        dirty_ = true;
        return;
    }
    if (menusDemo_) {
        // Each menu opens, holds long enough to read, then closes.
        if (step == scriptStep_) return;
        scriptStep_ = step;
        switch (step) {
            case 1: openMenu_ = 0; break;    // ملف
            case 2: openMenu_ = -1; break;
            case 3: openMenu_ = 1; break;    // تحرير
            case 4: openMenu_ = -1; break;
            case 5: openMenu_ = 4; break;    // أدوات
            case 6: openMenu_ = -1; break;
            case 7: openMenu_ = 5; break;    // تصدير
            default: break;
        }
        dirty_ = true;
        return;
    }
    if (m8_) {
        // The mask, in the order it is used: pick the shape, take a preset,
        // soften the edge, put a key down, move it later so the mask follows.
        if (step == scriptStep_) return;
        scriptStep_ = step;
        switch (step) {
            case 1: seek(1.4); inspectorScroll_ = 1060; break;
            // The panel is scrolled to the mask row at every step: a redraw
            // that clamps the scroll would otherwise leave it at the top.
            case 2: setNewStyle(); goby::setTheme(2);
                    inspectorScroll_ = 1060; runAction(ActMaskShapeFirst + 2); break;   // بيضاوى
            case 3: inspectorScroll_ = 1060; runAction(ActMaskPresetFirst + 0); break;  // بورتريه
            case 4: inspectorScroll_ = 1060; setParam((int)NumParam::MaskFeather, 0.09); break;
            case 5: inspectorScroll_ = 1060; runAction(ActMaskKey); break;              // مفتاح هنا
            case 6: {
                seek(2.9);
                if (Clip* c = selectedClip())
                    setMaskCentre(*c, std::max(0.0, std::min(c->duration, currentTime() - c->start)),
                                  0.62, 0.42);
                break;
            }
            case 7: seek(1.4); break;                             // back to the first key
            case 8: runAction(ActMaskShapeFirst + 3); break;      // البوليجون
            case 9: inspectorScroll_ = 0; seek(1.4); break;
            default: break;
        }
        dirty_ = true;
        return;
    }
    if (m7_) {
        // The fade shelf and the group mix, in the order a person would use
        // them: pick the clip, put a fade on it, fade the group, mix the group,
        // keep the fade for next time.
        if (step == scriptStep_) return;
        scriptStep_ = step;
        switch (step) {
            case 1: seek(1.2); break;
            case 2:
                // Bottom of the inspector, where the shelf and the group row
                // are: a control changed off-screen is not shown.
                inspectorScroll_ = 5000;
                runAction(ActFadeLibFirst + 0);                   // تلاشي ناعم
                break;
            case 3: runAction(ActFadeLibFirst + 3); break;        // خروج طويل
            case 4: setParam((int)NumParam::GroupOpacity, 0.45); break;
            case 5: runAction(ActGroupBlendFirst + 3); break;     // شاشة
            case 6: runAction(ActFadeLibSave); break;             // save this pair
            case 7:
                // Back to a clean group, and along the timeline so the fade the
                // shelf put on the clip is seen on the picture itself.
                setParam((int)NumParam::GroupOpacity, 1.0);
                runAction(ActGroupBlendFirst + 0);
                seek(2.6);
                break;
            case 8: seek(4.1); break;
            case 9: inspectorScroll_ = 0; seek(1.6); break;
            default: break;
        }
        dirty_ = true;
        return;
    }
    if (step == scriptStep_) return;
    scriptStep_ = step;
    auto toolKey = [this](char32_t ch) {
        ToolModule* tm2 = openToolModule_ >= 0 ? ToolRegistry::instance().get(openToolModule_) : nullptr;
        if (tm2 && tm2->isOpen()) tm2->onKey(0, ch, false);
    };
    const char* capEnv = getenv("GOBY_SCRIPT_MAX");
    if (capEnv && step > atoi(capEnv)) return;
    switch (step) {
        // Every stop is inside a clip, never in the gap between them.
        case 1: seek(1.0); selectClip(1, 0); break;
        case 2: activeTab_ = 4; runAction(ActToolModuleFirst); break;   // the chart tool
        case 3: toolKey(U'2'); break;                                   // horizontal bars
        case 4: toolKey(U'3'); break;                                   // pie
        case 5: toolKey(U'4'); break;                                   // donut
        case 6: toolKey(U'1'); break;                                   // back to columns
        case 7: {
            ToolModule* tm3 = openToolModule_ >= 0 ? ToolRegistry::instance().get(openToolModule_) : nullptr;
            if (tm3 && tm3->isOpen()) tm3->commitToTimeline();
            break;
        }
        case 8:
            runAction(ActToolModuleClose);
            fitZoom();
            seek(0.4);
            if (!playing_) runAction(ActPlayPause);
            break;
        case 9: if (playing_) runAction(ActPlayPause); break;
        default: break;
    }
    dirty_ = true;
}

void App::fitZoom() {
    double dur = std::max(1.0, model_.duration());
    double laneW = (double)(width_ - layout().laneX - 24);
    zoom_ = std::max(4.0, std::min(400.0, laneW / dur));
    scroll_ = 0.0;
    dirty_ = true;
}

void App::applyDemoM6() {
    // The professional shape the user pointed at: a stack of tracks with real
    // heads, clips carrying their own badges, big waveforms and markers.
    applyDemoM5();
    trackH_ = 54;
    scopes_ = false;
    activeTab_ = 3;   // the text tab, where the callout shapes live
    activeTool_ = 0;

    // Two more video tracks above, so the stack reads like an edit, not a demo.
    model_.addTrack(TrackKind::Video);   // becomes the top row
    // A2..A6 with their own audio clips: the vertical scroll and the fixed head
    // column only make sense with a real stack.
    for (int k = 2; k <= 6; ++k) {
        int ti = model_.addTrack(TrackKind::Audio);
        Clip c;
        c.id = "audio-" + std::to_string(k);
        c.name = k % 2 ? "موسيقى" : "صوت";
        c.srcPath = mediaA_;
        c.kind = TrackKind::Audio;
        c.type = ClipType::Video;   // the file is a video; the track is audio
        c.start = 0.6 * k;
        c.duration = 5.0 - 0.3 * k;
        c.color = 0xff3f9e6b;
        model_.tracks[ti].clips.push_back(c);
    }

    // Names follow the real order: video top-down, then audio.
    {
        int vn = 0, an = 0;
        int videos = 0;
        for (const auto& tr : model_.tracks) if (tr.kind == TrackKind::Video) ++videos;
        for (auto& tr : model_.tracks) {
            if (tr.kind == TrackKind::Video) tr.name = "V" + std::to_string(videos - vn++);
            else tr.name = "A" + std::to_string(++an);
        }
    }

    // Motion on the first video clip: three points, and a motion path on screen.
    Clip* first = nullptr;
    for (int ti = 0; ti < (int)model_.tracks.size() && !first; ++ti)
        for (int ci = 0; ci < (int)model_.tracks[ti].clips.size(); ++ci)
            if (model_.tracks[ti].clips[ci].type == ClipType::Video &&
                model_.tracks[ti].kind == TrackKind::Video) {
                first = &model_.tracks[ti].clips[ci];
                break;
            }
    if (first) {
        AnimKey a, b, c3;
        a.t = 0.0; a.posX = 0.36; a.posY = 0.52; a.scale = 1.0; a.opacity = 1.0;
        b.t = first->duration * 0.5; b.posX = 0.56; b.posY = 0.44; b.scale = 1.06; b.opacity = 1.0;
        c3.t = first->duration; c3.posX = 0.5; c3.posY = 0.5; c3.scale = 1.12; c3.opacity = 1.0;
        first->anim = {a, b, c3};
        first->speed = 1.5;   // shows the speed badge on the clip
    }

    // A callout on the upper video track, with its pointer aimed at the picture.
    int vtop = -1;
    for (int i = 0; i < (int)model_.tracks.size(); ++i)
        if (model_.tracks[i].kind == TrackKind::Video) { vtop = i; break; }
    if (vtop >= 0) {
        int idx = model_.addTextClip(vtop, 0.5, 4.0);
        if (idx >= 0) {
            Clip& c = model_.tracks[vtop].clips[idx];
            c.text.text = "افتكاسة جديدة";
            c.text.sizePx = 64;
            c.text.paper = 1;
            c.text.paperColor = 0xff101318;
            c.text.paperPad = 30;
            c.text.posX = 0.5;
            c.text.posY = 0.24;
            c.text.shape = 2;   // speech bubble
            c.text.tip = 1;
            c.text.tipX = 0.46;
            c.text.tipY = 0.46;
            c.name = c.text.text;
        }
    }

    // Markers on the ruler, the way an edit carries its beats.
    model_.markers.clear();
    for (double mt : {2.0, 6.5, 11.0, 14.0}) model_.markers.push_back(Marker{mt, ""});

    // One grouped pair, so the group mark shows on the clips.
    if (model_.tracks.size() >= 3 && !model_.tracks[1].clips.empty() && !model_.tracks[2].clips.empty()) {
        std::vector<std::string> ids{model_.tracks[1].clips[0].id, model_.tracks[2].clips[0].id};
        model_.assignGroup(ids);
    }
    if (first) animPresets_[0] = first->anim;

    seek(3.2);
    if (first) {
        int ti2 = -1, ci2 = -1;
        if (model_.findById(first->id, &ti2, &ci2)) selectClip(ti2, ci2);
    }
    // Optional: open the studio tab and the first registered tool, so the tool
    // module system can be shown (and captured) in the running app.
    if (std::getenv("GOBY_TOOL")) {
        activeTab_ = 4;
        runAction(ActToolModuleFirst);
    }
    showMotionPath_ = true;
    // The cut tool is armed and its cursor parked over a clip, so the capture
    // shows the razor exactly where it would cut.
    activeTool_ = 1;
    Layout dl = layout();
    mouseX_ = xAtTime(6.0);
    mouseY_ = dl.timelineTop + dl.rulerH + 18;
    dirty_ = true;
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

// The presets the dialog offers, in the order it draws them. Each one is the
// full set of settings that platform wants, not a bare resolution.
void App::applyExportPreset(int i) {
    exportPreset_ = i;
    switch (i) {
        case 0: exportFps_ = 30; exportQuality_ = 2; break;   // YouTube 1080p
        case 1: exportFps_ = 30; exportQuality_ = 1; break;   // 720p, lighter file
        case 2: exportFps_ = 30; exportQuality_ = 2; break;   // TikTok / Reels
        default: exportFps_ = 15; exportQuality_ = 1; break;  // square / GIF
    }
}

void App::startExport() {
    if (exporting_) return;
    if (exportThread_.joinable()) exportThread_.join();
    exporting_ = true;
    exportProgress_ = 0.0f;
    exportCancel_.store(false);
    exportOk_ = false;
    exportStatus_ = "جاري التصدير…";
    ExportOptions opts = exportOptions();
    exportStartedAt_ = std::chrono::duration<double>(
                           std::chrono::steady_clock::now().time_since_epoch()).count();
    exportTotalFrames_ = estimateExport(model_, opts).frames;
    TimelineModel snapshot = model_;
    exportFinished_ = false;
    exportThread_ = std::thread([this, snapshot, opts]() {
        ExportResult r = exportProject(snapshot, opts, &exportProgress_, &exportCancel_);
        exportOk_ = r.ok;
        exportFinished_ = r.ok;
        if (r.cancelled) exportStatus_ = "اتلغى التصدير";
        else exportStatus_ = r.ok ? ("تم التصدير: " + r.path) : ("فشل التصدير: " + r.error);
        exporting_ = false;
    });
}

// ------------------------------------------------------------------ actions

void App::runAction(int action) {
    if (action >= ActTabFirst && action <= ActTabLast) {
        activeTab_ = action - ActTabFirst;
        dirty_ = true;
        return;
    }
    switch (action) {
        case ActQuit:
            stopPlayback();
            quit_ = true;
            break;
        case ActGoStart:
            seek(model_.contentRange().start);
            break;
        case ActStepBack:
            seek(currentTime() - frameStep());
            break;
        case ActStepForward:
            seek(currentTime() + frameStep());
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
        case ActAddKey: {
            Clip* c = selectedClip();
            if (!c) break;
            pushUndo();
            AnimKey k;
            k.t = std::max(0.0, std::min(c->duration, currentTime() - c->start));
            k.posX = c->posX;
            k.posY = c->posY;
            k.scale = c->scale;
            k.rotation = c->rotation;
            k.opacity = c->opacity;
            c->anim.push_back(k);
            std::sort(c->anim.begin(), c->anim.end(),
                      [](const AnimKey& a, const AnimKey& b) { return a.t < b.t; });
            break;
        }
        case ActClearKeys: {
            Clip* c = selectedClip();
            if (c) { pushUndo(); c->anim.clear(); }
            break;
        }
        case ActBehaviorIn:
        case ActBehaviorOut:
        case ActBehaviorWhile: {
            Clip* c = selectedClip();
            if (!c) break;
            pushUndo();
            c->anim.clear();
            if (action == ActBehaviorIn) {
                // Fade and rise into place over the first half second.
                AnimKey a;
                a.t = 0.0; a.posX = c->posX; a.posY = c->posY + 0.06; a.scale = c->scale * 0.94;
                a.rotation = c->rotation; a.opacity = 0.0;
                AnimKey b;
                b.t = std::min(0.5, c->duration); b.posX = c->posX; b.posY = c->posY;
                b.scale = c->scale; b.rotation = c->rotation; b.opacity = 1.0;
                c->anim = {a, b};
            } else if (action == ActBehaviorOut) {
                AnimKey a;
                a.t = std::max(0.0, c->duration - 0.5); a.posX = c->posX; a.posY = c->posY;
                a.scale = c->scale; a.rotation = c->rotation; a.opacity = 1.0;
                AnimKey b;
                b.t = c->duration; b.posX = c->posX; b.posY = c->posY - 0.06;
                b.scale = c->scale * 0.94; b.rotation = c->rotation; b.opacity = 0.0;
                c->anim = {a, b};
            } else {
                // A slow push for the whole clip.
                AnimKey a;
                a.t = 0.0; a.posX = c->posX; a.posY = c->posY; a.scale = c->scale;
                a.rotation = c->rotation; a.opacity = 1.0;
                AnimKey b;
                b.t = c->duration; b.posX = c->posX; b.posY = c->posY; b.scale = c->scale * 1.08;
                b.rotation = c->rotation; b.opacity = 1.0;
                c->anim = {a, b};
            }
            break;
        }
        case ActSpeedUp:
        case ActSpeedDown: {
            Clip* c = selectedClip();
            if (!c) break;
            pushUndo();
            double step = action == ActSpeedUp ? 0.25 : -0.25;
            if (!c->speedKeys.empty()) {
                // With a ramp in place the buttons move the rate at the point
                // the playhead sits on, which is what makes the curve editable.
                double local = std::max(0.0, std::min(c->duration, currentTime() - c->start));
                size_t best = 0;
                double bestD = 1e9;
                for (size_t i = 0; i < c->speedKeys.size(); ++i) {
                    double d = std::fabs(c->speedKeys[i].t - local);
                    if (d < bestD) { bestD = d; best = i; }
                }
                c->speedKeys[best].speed =
                    std::max(0.1, std::min(8.0, c->speedKeys[best].speed + step));
            } else {
                c->speed = std::max(0.25, std::min(4.0, c->speed + step));
            }
            break;
        }
        case ActPresetsOpen:
            presetOpen_ = true;
            ensurePresets();
            dirty_ = true;
            break;
        case ActPresetsClose:
            presetOpen_ = false;
            dirty_ = true;
            break;
        case ActPresetTabFirst:
        case ActPresetTabFirst + 1:
        case ActPresetTabFirst + 2:
        case ActPresetTabFirst + 3:
        case ActPresetTabFirst + 4:
        case ActPresetTabFirst + 5:
        case ActPresetTabFirst + 6:
        case ActPresetTabFirst + 7:
            presetTab_ = std::max(0, std::min(7, action - ActPresetTabFirst));
            dirty_ = true;
            break;
        case ActPresetApplyFirst:
        case ActPresetApplyFirst + 1:
        case ActPresetApplyFirst + 2:
        case ActPresetApplyFirst + 3:
        case ActPresetApplyFirst + 4:
        case ActPresetApplyFirst + 5:
        case ActPresetApplyFirst + 6:
        case ActPresetApplyFirst + 7:
        case ActPresetApplyFirst + 8:
        case ActPresetApplyFirst + 9:
        case ActPresetApplyFirst + 10:
        case ActPresetApplyFirst + 11: {
            int which = action - ActPresetApplyFirst;
            if (which >= 0 && which < (int)presetRows_.size()) applyPreset(presetRows_[which]);
            presetOpen_ = false;
            dirty_ = true;
            break;
        }
        case ActLightToggle: {
            if (model_.lights.empty()) model_.lights.push_back(LightSource{});
            pushUndo();
            model_.lights[0].enabled = !model_.lights[0].enabled;
            dirty_ = true;
            break;
        }
        case ActLightReset: {
            pushUndo();
            LightSource L;
            L.enabled = true;
            if (model_.lights.empty()) model_.lights.push_back(L);
            else {
                const double keepX = model_.lights[0].x, keepY = model_.lights[0].y;
                model_.lights[0] = L;
                model_.lights[0].x = keepX;
                model_.lights[0].y = keepY;
            }
            dirty_ = true;
            break;
        }
        case ActLightColourFirst:
        case ActLightColourFirst + 1:
        case ActLightColourFirst + 2:
        case ActLightColourFirst + 3:
        case ActLightColourFirst + 4:
        case ActLightColourFirst + 5: {
            static const unsigned int swatches[6] = {0xffffffffu, 0xffffcc88u, 0xffff9955u,
                                                     0xffff44ccu, 0xff88ccffu, 0xffffe0b0u};
            int which = action - ActLightColourFirst;
            if (which < 0 || which > 5) break;
            if (model_.lights.empty()) model_.lights.push_back(LightSource{});
            pushUndo();
            model_.lights[0].color = swatches[which];
            model_.lights[0].enabled = true;
            dirty_ = true;
            break;
        }
        case ActKeepPitch: {
            Clip* c = selectedClip();
            if (!c) break;
            pushUndo();
            c->preservePitch = !c->preservePitch;
            dirty_ = true;
            break;
        }
        case ActFreeze: {
            Clip* c = selectedClip();
            if (c) { pushUndo(); c->freeze = !c->freeze; }
            break;
        }
        case ActLumaUp:
        case ActLumaDown: {
            Clip* c = selectedClip();
            if (!c) break;
            pushUndo();
            c->grade.lumaKey = std::max(0.0, std::min(0.95, c->grade.lumaKey +
                                    (action == ActLumaUp ? 0.05 : -0.05)));
            break;
        }
        case ActCurveShadowsUp:
        case ActCurveShadowsDown:
        case ActCurveMidsUp:
        case ActCurveMidsDown:
        case ActCurveHighlightsUp:
        case ActCurveHighlightsDown: {
            Clip* c = selectedClip();
            if (!c) break;
            pushUndo();
            auto bump = [&](double& v, double d) { v = std::max(-1.0, std::min(1.0, v + d)); };
            if (action == ActCurveShadowsUp) bump(c->grade.curveShadows, 0.1);
            if (action == ActCurveShadowsDown) bump(c->grade.curveShadows, -0.1);
            if (action == ActCurveMidsUp) bump(c->grade.curveMids, 0.1);
            if (action == ActCurveMidsDown) bump(c->grade.curveMids, -0.1);
            if (action == ActCurveHighlightsUp) bump(c->grade.curveHighlights, 0.1);
            if (action == ActCurveHighlightsDown) bump(c->grade.curveHighlights, -0.1);
            break;
        }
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
            int idx = model_.addTextClip(track, at, settings_.defaultTextSeconds);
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
        case ActExportGif:
        case ActExportMp3:
            exportFormat_ = action == ActExportGif ? 3 : 2;
            exportDialog_ = true;
            if (exportPath_.empty()) exportPath_ = executableDir() + "goby-export.mp4";
            pathFocused_ = false;
            break;
        case ActExportFormatNext:
            exportFormat_ = (exportFormat_ + 1) % 4;
            break;
        case ActExportQualityNext:
            exportQuality_ = (exportQuality_ + 1) % 3;
            break;
        case ActExportRangeNext:
            exportRange_ = (exportRange_ + 1) % 2;
            break;
        case ActExportReveal: {
            ExportOptions o = exportOptions();
            revealInFolder(o.path);
            break;
        }
        case ActSettingsOpen:
            settingsOpen_ = true;
            settingsFocus_ = -1;
            break;
        case ActSettingsClose:
            settingsOpen_ = false;
            settingsFocus_ = -1;
            saveSettings(defaultSettingsPath(), settings_);
            applySettings();
            break;
        case ActSettingsFocusAuto: settingsFocus_ = 0; break;
        case ActSettingsFocusTemp: settingsFocus_ = 1; break;
        case ActSetCanvasNext: {
            static const int sizes[4][2] = {{1920, 1080}, {1280, 720}, {1080, 1920}, {1080, 1080}};
            int cur = 0;
            for (int i = 0; i < 4; ++i)
                if (sizes[i][0] == settings_.canvasW && sizes[i][1] == settings_.canvasH) cur = i;
            int nxt = (cur + 1) % 4;
            settings_.canvasW = sizes[nxt][0];
            settings_.canvasH = sizes[nxt][1];
            applySettings();
            break;
        }
        case ActSetFpsDown: settings_.fps = std::max(10.0, settings_.fps - 5.0); applySettings(); break;
        case ActSetFpsUp: settings_.fps = std::min(60.0, settings_.fps + 5.0); applySettings(); break;
        case ActSetImageDurDown:
            settings_.defaultImageSeconds = std::max(0.5, settings_.defaultImageSeconds - 0.5);
            applySettings();
            break;
        case ActSetImageDurUp:
            settings_.defaultImageSeconds = std::min(60.0, settings_.defaultImageSeconds + 0.5);
            applySettings();
            break;
        case ActSetTextDurDown:
            settings_.defaultTextSeconds = std::max(0.5, settings_.defaultTextSeconds - 0.5);
            applySettings();
            break;
        case ActSetTextDurUp:
            settings_.defaultTextSeconds = std::min(60.0, settings_.defaultTextSeconds + 0.5);
            applySettings();
            break;
        case ActSetAutosaveDown:
            settings_.autosaveSeconds = std::max(10, settings_.autosaveSeconds - 30);
            applySettings();
            break;
        case ActSetAutosaveUp:
            settings_.autosaveSeconds = std::min(3600, settings_.autosaveSeconds + 30);
            applySettings();
            break;
        case ActSetSnapDistDown:
            settings_.snapDistance = std::max(2.0, settings_.snapDistance - 2.0);
            applySettings();
            break;
        case ActSetSnapDistUp:
            settings_.snapDistance = std::min(40.0, settings_.snapDistance + 2.0);
            applySettings();
            break;
        case ActSetLanguageNext:
            settings_.language = settings_.language == "ar" ? "en" : "ar";
            applySettings();
            saveSettings(defaultSettingsPath(), settings_);
            break;
        case ActSetThemeNext:
            settings_.theme = (settings_.theme + 1) % themeCount();
            applySettings();
            break;
        case ActSetGpu:
            settings_.gpu = !settings_.gpu;
            applySettings();
            break;
        case ActSetSnapToggle:
            settings_.snap = !settings_.snap;
            applySettings();
            break;
        case ActMotionPath:
            showMotionPath_ = !showMotionPath_;
            break;
        case ActSelectAll: {
            selIds_.clear();
            for (const auto& tr : model_.tracks)
                for (const auto& c : tr.clips) selIds_.push_back(c.id);
            dirty_ = true;
            break;
        }
        case ActClearSel:
            selIds_.clear();
            selectClip(-1, -1);
            break;
        case ActGroup: {
            pushUndo();
            int g = model_.assignGroup(selIds_);
            if (g) exportStatus_ = "تم تجميع " + std::to_string(model_.groupSize(g)) + " مقطع";
            break;
        }
        case ActUngroup: {
            pushUndo();
            for (const auto& id : selIds_)
                if (Clip* c = model_.findById(id)) c->group = 0;
            break;
        }
        case ActRippleDelete:
            pushUndo();
            if (selTrack_ >= 0 && model_.rippleRemoveClip(selTrack_, selClip_)) selectClip(-1, -1);
            break;
        case ActOpenGap: {
            pushUndo();
            int track = selTrack_ >= 0 ? selTrack_ : 0;
            int moved = model_.openGap(track, currentTime(), 1.0);
            exportStatus_ = "تم فتح فراغ ثانية واحدة (" + std::to_string(moved) + " مقطع اتحرك)";
            break;
        }
        case ActAnimSavePreset:
            if (Clip* c = selectedClip()) {
                if (!c->anim.empty()) {
                    animPresets_[animPresetSlot_] = c->anim;
                    exportStatus_ = "اتحفظت الحركة كقالب رقم " + std::to_string(animPresetSlot_ + 1);
                } else {
                    exportStatus_ = "المقطع مافيهوش كيفريمات تتحفظ";
                }
            }
            break;
        case ActAnimApplyPreset:
            if (Clip* c = selectedClip()) {
                if (animPresets_[animPresetSlot_].empty()) {
                    exportStatus_ = "مفيش قالب حركة محفوظ";
                } else {
                    pushUndo();
                    c->anim = animPresets_[animPresetSlot_];
                    exportStatus_ = "اتطبق قالب الحركة رقم " + std::to_string(animPresetSlot_ + 1);
                }
            }
            break;
        case ActCallout: {
            int track = -1;
            for (int i = 0; i < (int)model_.tracks.size(); ++i)
                if (model_.tracks[i].kind == TrackKind::Video) { track = i; break; }
            if (track < 0) break;
            int idx = model_.addTextClip(track, currentTime(), settings_.defaultTextSeconds + 1.0);
            if (idx >= 0) {
                Clip& c = model_.tracks[track].clips[idx];
                c.text.text = "كول أوت";
                c.text.tip = 1;                      // pointer down at a target
                c.text.paper = 0xff101318;
                c.text.paperColor = 0xff101318;
                c.text.posY = 0.32;
                c.text.tipX = 0.5;
                c.text.tipY = 0.62;
                c.name = c.text.text;
                selectClip(track, idx);
            }
            break;
        }
        case ActExportCancel:
            if (exporting_) {
                // Cancelling a running export stops it where it is and leaves
                // no partial file; the dialog stays until the thread reports.
                exportCancel_.store(true);
                exportStatus_ = "بيتوقف…";
            } else {
                exportDialog_ = false;
            }
            break;
        case ActExportStart:
            exportDialog_ = false;
            startExport();
            break;
        // A preset is a whole setting, not just a size: it carries the frame
        // rate and the quality the platform wants, so one click is enough.
        case ActExportPreset1: applyExportPreset(0); break;
        case ActExportPreset2: applyExportPreset(1); break;
        case ActExportPreset3: applyExportPreset(2); break;
        case ActExportPreset4: applyExportPreset(3); break;
        case ActExportFpsDown: exportFps_ = std::max(10, exportFps_ - 5); break;
        case ActExportFpsUp: exportFps_ = std::min(60, exportFps_ + 5); break;
        case ActExportFocusPath:
            pathFocused_ = true;
            break;
        case ActAnimPresetSaveFirst:
        case ActAnimPresetSaveFirst + 1:
        case ActAnimPresetSaveFirst + 2: {
            int slot = action - ActAnimPresetSaveFirst;
            if (Clip* c = selectedClip()) {
                if (c->anim.empty()) {
                    exportStatus_ = "المقطع مافيهوش كيفريمات تتحفظ";
                } else {
                    animPresets_[slot] = c->anim;
                    animPresetSlot_ = slot;
                    exportStatus_ = "اتحفظ قالب حركة " + std::to_string(slot + 1) + " (" +
                                    std::to_string(c->anim.size()) + " كيفريم)";
                }
            }
            break;
        }
        case ActAnimPresetApplyFirst:
        case ActAnimPresetApplyFirst + 1:
        case ActAnimPresetApplyFirst + 2: {
            int slot = action - ActAnimPresetApplyFirst;
            if (Clip* c = selectedClip()) {
                if (animPresets_[slot].empty()) {
                    exportStatus_ = "قالب الحركة " + std::to_string(slot + 1) + " فاضى";
                } else {
                    pushUndo();
                    c->anim = animPresets_[slot];
                    animPresetSlot_ = slot;
                    exportStatus_ = "اتطبق قالب حركة " + std::to_string(slot + 1) + " على المقطع";
                }
            }
            break;
        }
        case ActSpeedKeyAdd: {
            Clip* c = selectedClip();
            if (!c) break;
            pushUndo();
            double local = std::max(0.0, std::min(c->duration, currentTime() - c->start));
            double rate = c->speedKeys.empty() ? c->speed : c->speedKeys.back().speed;
            c->speedKeys.push_back(SpeedKey{local, rate});
            std::sort(c->speedKeys.begin(), c->speedKeys.end(),
                      [](const SpeedKey& a, const SpeedKey& b) { return a.t < b.t; });
            exportStatus_ = "اتضاف كيفريم سرعة عند " + std::to_string(local).substr(0, 4) + " ث";
            break;
        }
        case ActSpeedKeyClear: {
            Clip* c = selectedClip();
            if (!c) break;
            pushUndo();
            c->speedKeys.clear();
            break;
        }
        case ActZoomFit:
            fitZoom();
            break;
        default:
            break;
    }
    if (action == ActStripVolume) showVolStrip_ = !showVolStrip_;
    else if (action == ActStripPan) showPanStrip_ = !showPanStrip_;
    else if (action == ActStripSpeed) showSpeedStrip_ = !showSpeedStrip_;
    else if (action >= ActBlendFirst && action < ActBlendFirst + 24) {
        if (Clip* c = selectedClip()) {
            pushUndo();
            c->blend = action - ActBlendFirst;
        }
    } else if (action == ActClipLock) {
        if (Clip* c = selectedClip()) {
            pushUndo();
            c->locked = !c->locked;
        }
    } else if (action == ActCopyFx) {
        copyEffects();
    } else if (action == ActPasteFxReplace) {
        pasteEffects(true);
    } else if (action == ActPasteFxAdd) {
        pasteEffects(false);
    } else if (action == ActFadeCurveIn || action == ActFadeCurveOut) {
        if (Clip* c = selectedClip()) {
            pushUndo();
            FadeCurve& f = action == ActFadeCurveIn ? c->fadeInCurve : c->fadeOutCurve;
            f = (FadeCurve)(((int)f + 1) % (int)FadeCurve::Count);
        }
    } else if (action == ActImportImage) {
        openDialog(DialogMode::Image);
    } else if (action == ActImportMedia) {
        openDialog(DialogMode::Media);
    } else if (action == ActImportTextFile) {
        openDialog(DialogMode::TextFile);
    } else if (action == ActSrtImport) {
        openDialog(DialogMode::Srt);
    } else if (action == ActTextLong) {
        openDialog(DialogMode::TextBlock);
    } else if (action == ActSwapMedia) {
        openDialog(DialogMode::SwapMedia);
    } else if (action == ActImportLut) {
        openDialog(DialogMode::Lut);
    } else if (action == ActSafeAreas) {
        safeAreas_ = !safeAreas_;
        exportStatus_ = safeAreas_ ? "مناطق الأمان ظاهرة" : "مناطق الأمان مخفية";
        dirty_ = true;
    } else if (action == ActExportAss) {
        std::string path = executableDir() + "goby-captions.ass";
        bool ok = exportAss(model_, path);
        exportOk_ = ok;
        exportStatus_ = ok ? ("تم تصدير الترجمة: " + path) : "فشل تصدير الترجمة";
    } else if (action == ActSaveTemplate) {
        std::string path = executableDir() + "goby-template.goby";
        std::string err;
        bool ok = saveProject(model_, path, &err);
        exportOk_ = ok;
        exportStatus_ = ok ? ("تم حفظ القالب: " + path) : ("فشل حفظ القالب: " + err);
    } else if (action == ActLoadTemplate) {
        std::string path = executableDir() + "goby-template.goby";
        std::string err;
        TimelineModel loaded;
        if (loadProject(path, loaded, &err)) {
            pushUndo();
            model_ = loaded;
            selTrack_ = selClip_ = -1;
            selIds_.clear();
            exportOk_ = true;
            exportStatus_ = "تم تطبيق القالب";
            refreshMediaBin();
        } else {
            exportOk_ = false;
            exportStatus_ = "مفيش قالب محفوظ: " + err;
        }
        dirty_ = true;
    } else if (action == ActBinInsertHere) {
        if (mediaSel_ >= 0 && mediaSel_ < (int)mediaBin_.size()) {
            const MediaItem& m = mediaBin_[mediaSel_];
            pushUndo();
            int idx = insertMedia(m.path, m.kind, trackForKind(m.kind), currentTime());
            exportOk_ = idx >= 0;
            exportStatus_ = idx >= 0 ? ("تم إضافة " + m.name + " عند المؤشر") : "فشل الإضافة";
        }
    } else if (action == ActBinRemove) {
        if (mediaSel_ >= 0 && mediaSel_ < (int)mediaBin_.size()) {
            std::string name = mediaBin_[mediaSel_].name;
            mediaBin_.erase(mediaBin_.begin() + mediaSel_);
            mediaSel_ = -1;
            exportStatus_ = "تم حذف " + name + " من المكتبة";
            dirty_ = true;
        }
    } else if (action == ActBinFocusSearch) {
        mediaSearchFocus_ = true;
    } else if (action >= ActMaskShapeFirst && action < ActMaskShapeFirst + 8) {
        if (Clip* c = selectedClip()) {
            pushUndo();
            int which = action - ActMaskShapeFirst;
            c->mask.shape = (MaskShape)which;
            if (c->mask.shape == MaskShape::Polygon && c->mask.points.size() < 3) {
                // A pen shape starts as a hexagon the user then drags; an empty
                // polygon would mask nothing and look broken.
                c->mask.points.clear();
                for (int i = 0; i < 6; ++i) {
                    double a = 3.14159265358979 * 2.0 * i / 6.0;
                    MaskPoint pt;
                    pt.x = 0.5 + std::cos(a) * 0.22;
                    pt.y = 0.5 + std::sin(a) * 0.22;
                    c->mask.points.push_back(pt);
                }
            }
            exportStatus_ = "الماسك: " + std::to_string(which);
        }
    } else if (action >= ActMaskPresetFirst && action < ActMaskPresetFirst + 8) {
        if (Clip* c = selectedClip()) {
            pushUndo();
            applyMaskPreset(*c, action - ActMaskPresetFirst);
        }
    } else if (action == ActMaskInvert) {
        if (Clip* c = selectedClip()) {
            pushUndo();
            c->mask.invert = !c->mask.invert;
        }
    } else if (action == ActMaskKey) {
        if (Clip* c = selectedClip()) {
            pushUndo();
            double local = std::max(0.0, std::min(c->duration, currentTime() - c->start));
            MaskKey k = maskAt(c->mask, local);
            k.t = local;
            c->mask.keys.push_back(k);
            std::sort(c->mask.keys.begin(), c->mask.keys.end(),
                      [](const MaskKey& a, const MaskKey& b) { return a.t < b.t; });
            exportStatus_ = "مفتاح ماسك عند " + std::to_string((int)local) + " ث";
        }
    } else if (action >= ActMaskActionFirst && action < ActMaskActionFirst + 8) {
        if (Clip* c = selectedClip()) {
            pushUndo();
            int which = action - ActMaskActionFirst;
            if (which < 0 || which > (int)MaskAction::Restore) which = 0;
            c->mask.action = (MaskAction)which;
            static const char* names[4] = {"نافذة", "امسح جوه", "عتّم", "رجّع"};
            exportStatus_ = std::string("الماسك: ") + names[which];
        }
    } else if (action == ActMaskAddLayer) {
        if (Clip* c = selectedClip()) {
            pushUndo();
            Mask region;
            region.shape = MaskShape::Ellipse;
            region.x = 0.35; region.y = 0.35; region.w = 0.3; region.h = 0.3;
            region.feather = 0.02;
            region.action = MaskAction::Remove;
            c->maskLayers.push_back(region);
            exportStatus_ = "منطقة تنضيف " + std::to_string(c->maskLayers.size());
        }
    } else if (action == ActMaskDropLayer) {
        if (Clip* c = selectedClip()) {
            if (!c->maskLayers.empty()) {
                pushUndo();
                c->maskLayers.pop_back();
                exportStatus_ = "شيلت آخر منطقة تنضيف";
            }
        }
    } else if (action == ActPickKeyColour) {
        if (Clip* c = selectedClip()) {
            if (!pickKey_) {
                keyTolBeforePick_ = c->grade.keyTolerance;
                // The key goes off while picking, so the click lands on the real
                // take and not on whatever shows through the hole it made.
                c->grade.keyTolerance = 0.0;
                pickKey_ = true;
                exportStatus_ = "دوس على الخلفية فى الصورة";
            } else {
                c->grade.keyTolerance = keyTolBeforePick_;
                pickKey_ = false;
                exportStatus_ = "اتلغى اختيار اللون";
            }
            dirty_ = true;
        }
    } else if (action == ActSkinFixOnOff) {
        if (Clip* c = selectedClip()) {
            pushUndo();
            if (c->grade.skinFix > 0.001) {
                c->grade.skinFix = 0.0;
                exportStatus_ = "تصحيح لون البشرة مقفول";
            } else {
                c->grade.skinFix = 0.6;
                exportStatus_ = "تصحيح لون البشرة شغال";
            }
            dirty_ = true;
        }
    } else if (action >= ActColorPresetFirst && action < ActColorPresetFirst + 16) {
        if (Clip* c = selectedClip()) {
            pushUndo();
            int idx = action - ActColorPresetFirst;
            goby::applyColorPreset(*c, idx);
            exportStatus_ = "بريسيت التلوين: " + goby::colorPresets()[(size_t)idx].name;
            dirty_ = true;
        }
    } else if (action == ActColorReset) {
        if (Clip* c = selectedClip()) {
            pushUndo();
            goby::applyColorPreset(*c, std::max(0, std::min(15, c->colorPreset)));
            exportStatus_ = "التلوين رجع للبريسيت";
            dirty_ = true;
        }
    } else if (action == ActChromaDefaults) {
        if (Clip* c = selectedClip()) {
            pushUndo();
            goby::applyChromaDefaults(c->grade);
            exportStatus_ = "إعدادات الكروما رجعت للافتراضى";
            dirty_ = true;
        }
    } else if (action == ActKeyOnOff) {
        if (Clip* c = selectedClip()) {
            pushUndo();
            if (c->grade.keyTolerance > 0.001) {
                c->grade.keyTolerance = 0.0;
                exportStatus_ = "الكى مقفول";
            } else {
                // The tested preset, not an arbitrary number: this is the setting
                // that came out clean on every skin tone and both lights in the
                // matrix, so the first result is usable without any adjusting.
                goby::applyChromaDefaults(c->grade);
                exportStatus_ = "الكى شغال بالإعداد الافتراضى";
            }
        }
    } else if (action == ActKeySpillUp || action == ActKeySpillDown) {
        if (Clip* c = selectedClip()) {
            pushUndo();
            double d = action == ActKeySpillUp ? 0.05 : -0.05;
            c->grade.keySpill = std::max(0.0, std::min(1.0, c->grade.keySpill + d));
        }
    } else if (action == ActMaskClearKeys) {
        if (Clip* c = selectedClip()) {
            pushUndo();
            c->mask.keys.clear();
        }
    } else if (action >= ActFadeLibFirst && action < ActFadeLibFirst + 32) {
        int index = action - ActFadeLibFirst;
        if (index >= 0 && index < (int)fadePresets_.size()) {
            const FadePreset& fp = fadePresets_[index];
            pushUndo();
            applyFadePreset(fp);
            exportStatus_ = "انتقال: " + fp.name;
        }
    } else if (action == ActFadeLibSave) {
        if (Clip* c = selectedClip()) {
            pushUndo();
            FadePreset fp;
            ++savedPresetCount_;
            fp.name = fadePresetSafeName(c->name);
            if (fp.name.empty()) fp.name = "مخصص";
            fp.name += " " + std::to_string(savedPresetCount_);
            fp.audio = c->kind == TrackKind::Audio || c->type == ClipType::Audio;
            fp.in = c->fadeIn;
            fp.out = c->fadeOut;
            fp.curve = c->fadeInCurve;
            fadePresets_.push_back(fp);
            saveFadePresets(defaultFadePresetsPath(), fadePresets_);
            exportStatus_ = "تم حفظ الانتقال في المكتبة: " + fp.name;
        }
    } else if (action >= ActGroupBlendFirst && action < ActGroupBlendFirst + 32) {
        Clip* c = selectedClip();
        if (c && c->group != 0) {
            pushUndo();
            model_.fxFor(c->group).blend = action - ActGroupBlendFirst;
            exportStatus_ = "دمج المجموعة: " + std::to_string(action - ActGroupBlendFirst);
        }
    } else if (action >= ActFadePresetShort && action <= ActFadePresetSoft) {
        if (Clip* c = selectedClip()) {
            pushUndo();
            int which = action - ActFadePresetShort;
            // One tap sets both ends: a length and a shape, audio or picture.
            static const double kLengths[4] = {0.25, 0.6, 1.5, 1.0};
            static const FadeCurve kCurves[4] = {FadeCurve::Linear, FadeCurve::SCurve,
                                                 FadeCurve::EaseOut, FadeCurve::EaseIn};
            c->fadeIn = std::min(kLengths[which], c->duration * 0.5);
            c->fadeOut = c->fadeIn;
            c->fadeInCurve = kCurves[which];
            c->fadeOutCurve = kCurves[which];
        }
    }
    if (action >= ActToolModuleFirst && action < ActToolModuleFirst + 32) {
        int index = action - ActToolModuleFirst;
        // The tool keeps this reference, so it is the app's own context and not a
        // local that dies when this branch returns.
        ToolContext& ctx = toolCtx_;
        ctx.model = &model_;
        ctx.selectedClip = [this]() { return selectedClip(); };
        ctx.playhead = [this]() { return currentTime(); };
        ctx.addTextClip = [this](const std::string& text, double dur) {
            int track = -1;
            for (int i = 0; i < (int)model_.tracks.size(); ++i)
                if (model_.tracks[i].kind == TrackKind::Video) { track = i; break; }
            if (track < 0) return false;
            int idx = model_.addTextClip(track, currentTime(), dur);
            if (idx < 0) return false;
            model_.tracks[track].clips[idx].text.text = text;
            model_.tracks[track].clips[idx].name = text;
            return true;
        };
        ctx.addChartClip = [this](const Chart& chart, double dur) {
            int track = -1;
            for (int i = 0; i < (int)model_.tracks.size(); ++i)
                if (model_.tracks[i].kind == TrackKind::Video && !model_.tracks[i].locked) {
                    track = i;
                    break;
                }
            if (track < 0) return false;
            pushUndo();
            int idx = model_.addChartClip(track, currentTime(), dur, chart);
            if (idx < 0) return false;
            selTrack_ = track;
            selClip_ = idx;
            selIds_.clear();
            return true;
        };
        ctx.report = [this](const std::string& message, bool isError) {
            exportOk_ = !isError;
            exportStatus_ = message;
        };
        std::string err;
        ToolModule* tool = ToolRegistry::instance().open(index, ctx, &err);
        if (tool && tool->isOpen()) {
            openToolModule_ = index;
        } else {
            openToolModule_ = -1;
            exportOk_ = false;
            exportStatus_ = err.empty() ? "الأداة ما فتحتش" : err;
        }
    } else if (action == ActToolModuleClose) {
        if (openToolModule_ >= 0) {
            ToolModule* tool = ToolRegistry::instance().get(openToolModule_);
            if (tool) tool->close();
        }
        openToolModule_ = -1;
    }

    // Per-track switches and the tool strip: contiguous ranges of actions.
    if (action >= ActTrackMuteFirst && action < ActTrackMuteFirst + 32) {
        int i = action - ActTrackMuteFirst;
        if (i < (int)model_.tracks.size()) model_.tracks[i].mute = !model_.tracks[i].mute;
    } else if (action >= ActTrackSoloFirst && action < ActTrackSoloFirst + 32) {
        int i = action - ActTrackSoloFirst;
        if (i < (int)model_.tracks.size()) model_.tracks[i].solo = !model_.tracks[i].solo;
    } else if (action >= ActTrackLockFirst && action < ActTrackLockFirst + 32) {
        int i = action - ActTrackLockFirst;
        if (i < (int)model_.tracks.size()) model_.tracks[i].locked = !model_.tracks[i].locked;
    } else if (action >= ActTrackHideFirst && action < ActTrackHideFirst + 32) {
        int i = action - ActTrackHideFirst;
        if (i < (int)model_.tracks.size()) model_.tracks[i].hidden = !model_.tracks[i].hidden;
    } else if (action >= ActToolFirst && action < ActToolFirst + 8) {
        activeTool_ = action - ActToolFirst;
    } else if (action >= ActCalloutShapeFirst && action < ActCalloutShapeFirst + 6) {
        if (Clip* c = selectedClip()) {
            if (c->type == ClipType::Text) {
                pushUndo();
                c->text.shape = action - ActCalloutShapeFirst;
                if (c->text.shape != 0 && c->text.paper == 0) c->text.paper = 1;
                if (c->text.paperColor == 0) c->text.paperColor = 0xff101318;
            }
        }
    }
    dirty_ = true;
}

// ------------------------------------------------------------------ input

namespace {

// Where the three envelope strips sit inside a clip. One definition, used by the
// drawing and by the hit testing, so a point is always where it looks.
struct EnvBands {
    bool on[3] = {false, false, false};   // volume, pan, speed
    int y[3] = {0, 0, 0};
    int h[3] = {0, 0, 0};
};

EnvBands envBandsFor(int y0, int ch, bool vol, bool pan, bool speed) {
    EnvBands b;
    int count = (vol ? 1 : 0) + (pan ? 1 : 0) + (speed ? 1 : 0);
    int nameH = std::min(13, std::max(10, ch / 3));
    int bodyH = ch - nameH;
    if (count == 0 || bodyH < 12) return b;
    // The strips take the clip's body when they are shown: a point you cannot
    // hit is not a control.
    int bandH = std::max(8, std::min(18, bodyH / count));
    int y = y0 + ch - bandH * count;
    int idx = 0;
    if (vol) { b.on[0] = true; b.y[0] = y + idx * bandH; b.h[0] = bandH; ++idx; }
    if (pan) { b.on[1] = true; b.y[1] = y + idx * bandH; b.h[1] = bandH; ++idx; }
    if (speed) { b.on[2] = true; b.y[2] = y + idx * bandH; b.h[2] = bandH; ++idx; }
    return b;
}

double envValueFromY(int kind, int my, int by, int bh) {
    double f = 1.0 - (double)(my - by) / std::max(1, bh - 1);   // 0 at the bottom, 1 at the top
    f = std::max(0.0, std::min(1.0, f));
    if (kind == 0) return f * 2.0;                       // volume 0..2
    if (kind == 1) return f * 2.0 - 1.0;                 // pan -1..1, top = right
    return 0.1 * std::pow(80.0, f);                      // speed 0.1x..8x, log scale
}

int envYFromValue(int kind, double v, int by, int bh) {
    double f = 0.0;
    if (kind == 0) f = v / 2.0;
    else if (kind == 1) f = (v + 1.0) / 2.0;
    else f = std::log(std::max(0.1, v) / 0.1) / std::log(80.0);
    f = std::max(0.0, std::min(1.0, f));
    return by + (int)std::lround((1.0 - f) * (bh - 1));
}

} // namespace

void App::copyEffects() {
    // The whole stack of an element: its grade, its effects, its blend, its pan
    // and its fades. One object, so pasting cannot pick up half of it.
    Clip* c = selectedClip();
    if (!c) return;
    fxClipboard_ = Clip();
    fxClipboard_.grade = c->grade;
    fxClipboard_.blend = c->blend;
    fxClipboard_.audioGain = c->audioGain;
    fxClipboard_.pan = c->pan;
    fxClipboard_.panKeys = c->panKeys;
    fxClipboard_.volKeys = c->volKeys;
    fxClipboard_.fadeIn = c->fadeIn;
    fxClipboard_.fadeOut = c->fadeOut;
    fxClipboard_.fadeInCurve = c->fadeInCurve;
    fxClipboard_.fadeOutCurve = c->fadeOutCurve;
    fxClipboard_.glow = c->glow;
    fxClipboard_.motionBlur = c->motionBlur;
    fxCopied_ = true;
    exportStatus_ = "تم نسخ التأثيرات";
}

void App::pasteEffects(bool replace) {
    if (!fxCopied_) {
        exportStatus_ = "مفيش تأثيرات منسوخة";
        return;
    }
    // Every selected clip takes it, on any track and of any type: the fields
    // that do not apply to a type are simply never read by that type.
    int pasted = 0;
    auto applyTo = [&](Clip& c) {
        pushUndo();
        if (replace) {
            c.grade = fxClipboard_.grade;
            c.blend = fxClipboard_.blend;
            c.audioGain = fxClipboard_.audioGain;
            c.pan = fxClipboard_.pan;
            c.panKeys = fxClipboard_.panKeys;
            c.volKeys = fxClipboard_.volKeys;
            c.fadeIn = fxClipboard_.fadeIn;
            c.fadeOut = fxClipboard_.fadeOut;
            c.fadeInCurve = fxClipboard_.fadeInCurve;
            c.fadeOutCurve = fxClipboard_.fadeOutCurve;
            c.glow = fxClipboard_.glow;
            c.motionBlur = fxClipboard_.motionBlur;
        } else {
            // Add: the strongest of each effect wins and nothing the target had is
            // lost, so a paste never quietly erases work.
            const Grade& g = fxClipboard_.grade;
            auto pick = [](double a, double b) { return std::fabs(a) >= std::fabs(b) ? a : b; };
            c.grade.exposure = pick(c.grade.exposure, g.exposure);
            c.grade.contrast = pick(c.grade.contrast, g.contrast);
            c.grade.saturation = pick(c.grade.saturation, g.saturation);
            c.grade.temperature = pick(c.grade.temperature, g.temperature);
            c.grade.blur = std::max(c.grade.blur, g.blur);
            c.grade.glow = std::max(c.grade.glow, g.glow);
            c.grade.vignette = std::max(c.grade.vignette, g.vignette);
            c.grade.grain = std::max(c.grade.grain, g.grain);
            c.grade.pixelate = std::max(c.grade.pixelate, g.pixelate);
            if (g.keyTolerance > 0.0) c.grade.keyTolerance = std::max(c.grade.keyTolerance, g.keyTolerance);
            if (!g.lutPath.empty()) c.grade.lutPath = g.lutPath;
            c.pan = c.pan == 0.0 ? fxClipboard_.pan : c.pan;
            if (c.volKeys.empty()) c.volKeys = fxClipboard_.volKeys;
            if (c.panKeys.empty()) c.panKeys = fxClipboard_.panKeys;
            c.fadeIn = std::max(c.fadeIn, fxClipboard_.fadeIn);
            c.fadeOut = std::max(c.fadeOut, fxClipboard_.fadeOut);
            c.glow = std::max(c.glow, fxClipboard_.glow);
            c.motionBlur = std::max(c.motionBlur, fxClipboard_.motionBlur);
        }
        ++pasted;
    };
    if (!selIds_.empty()) {
        for (const auto& id : selIds_) {
            int ti = -1, ci = -1;
            if (Clip* c = model_.findById(id, &ti, &ci)) {
                if (model_.locked(ti)) continue;
                applyTo(*c);
            }
        }
    } else if (Clip* c = selectedClip()) {
        if (!c->locked) applyTo(*c);
    }
    exportStatus_ = replace ? "تم لزق التأثيرات (استبدال)" : "تم لزق التأثيرات (إضافة)";
    dirty_ = true;
    (void)pasted;
}

void App::setMaskCentre(Clip& c, double local, double cx, double cy) {
    goby::moveMaskCentre(c.mask, local, cx, cy);
    dirty_ = true;
}

void App::applyMaskPreset(Clip& c, int preset) {
    goby::applyMaskPreset(c.mask, preset);
    exportStatus_ = "إعداد ماسك " + std::to_string(preset + 1);
    dirty_ = true;
}

// Puts a library pair on every selected clip, so a multi-selection gets the
// same fade at both ends without opening the numbers.
void App::applyFadePreset(const FadePreset& fp) {
    auto applyTo = [&fp](Clip& c) { applyFadeTo(c, fp); };
    int done = 0;
    if (!selIds_.empty()) {
        for (const auto& id : selIds_)
            if (Clip* c = model_.findById(id)) {
                if (c->locked) continue;
                applyTo(*c);
                ++done;
            }
    }
    if (done == 0) {
        if (Clip* c = selectedClip()) {
            if (c->locked) return;
            applyTo(*c);
        }
    }
    dirty_ = true;
}

// The canvas options list's own rows. One owner for what each option does, so
// the list's early claim on a click and the toolbar path can never disagree.
bool App::applyCanvasOption(int id) {
    switch (id) {
        case 20: thirds_ = !thirds_; return true;
        case 21: grid_ = !grid_; return true;
        case 22: safeAreas_ = !safeAreas_; return true;
        case 23: model_.canvasBg = (model_.canvasBg + 1) % 3; return true;
        case 24: {
            // Cycle the project size through the four presets. The current size
            // is the only state: no counter to drift.
            static const int sizes[4][2] = {{1920, 1080}, {1280, 720}, {1080, 1920}, {1080, 1080}};
            int at = 0;
            for (int i = 0; i < 4; ++i)
                if (sizes[i][0] == model_.projectWidth && sizes[i][1] == model_.projectHeight)
                    at = i;
            int next = (at + 1) % 4;
            pushUndo();
            model_.projectWidth = sizes[next][0];
            model_.projectHeight = sizes[next][1];
            return true;
        }
        default: return false;
    }
}

void App::handleEvent(const InputEvent& ev) {
    Layout L = layout();
    switch (ev.type) {
        case InputEvent::MouseDown: {
            if (ev.button != 1 && ev.button != 3) break;
            // The preset panel owns the whole window while it is open: a click
            // lands on its rows and never on the picture behind it.
            if (presetOpen_) {
                int hot = hotAt(ev.x, ev.y);
                if (hot >= 0 && hot < (int)hots_.size()) runAction(hots_[hot].action);
                dirty_ = true;
                return;
            }
            // An open canvas options list owns its area: a row applies and the
            // list closes, and a click on the list's own padding is swallowed
            // instead of reaching the layer behind it.
            if (canvasDrop_ == 0) {
                for (const auto& cb : canvasBtn_) {
                    if (cb.id < 20 || cb.id > 24) continue;
                    if (ev.x < cb.x || ev.x >= cb.x + cb.w || ev.y < cb.y ||
                        ev.y >= cb.y + cb.h)
                        continue;
                    applyCanvasOption(cb.id);
                    canvasDrop_ = -1;
                    dirty_ = true;
                    return;
                }
                if (canvasDropRect_[0] > 0 && ev.x >= canvasDropRect_[0] &&
                    ev.x < canvasDropRect_[0] + canvasDropRect_[2] &&
                    ev.y >= canvasDropRect_[1] &&
                    ev.y < canvasDropRect_[1] + canvasDropRect_[3]) {
                    dirty_ = true;
                    return;
                }
            }
            // The light source: pressing on it moves the light, not the layer.
            if (!model_.lights.empty() && model_.lights[0].enabled && previewFrame_[2] > 0) {
                int lx = previewFrame_[0] +
                         (int)std::lround(model_.lights[0].x * previewFrame_[2]);
                int ly = previewFrame_[1] +
                         (int)std::lround(model_.lights[0].y * previewFrame_[3]);
                if (std::abs(ev.x - lx) <= 16 && std::abs(ev.y - ly) <= 16) {
                    pushUndo();
                    drag_ = Drag::Light;
                    dirty_ = true;
                    return;
                }
            }
            // A double click on the picture is the other way into full screen
            // and back, the way a player does it. The second press of the pair
            // is the one that toggles, and it never starts a drag.
            {
                auto now = std::chrono::duration<double>(
                               std::chrono::steady_clock::now().time_since_epoch())
                               .count();
                bool inPic = previewFrame_[2] > 0 && ev.x >= previewFrame_[0] &&
                             ev.x < previewFrame_[0] + previewFrame_[2] &&
                             ev.y >= previewFrame_[1] &&
                             ev.y < previewFrame_[1] + previewFrame_[3];
                if (inPic && previewClickAt_ > 0.0 && now - previewClickAt_ < 0.45 &&
                    std::abs(ev.x - previewClickX_) < 6 && std::abs(ev.y - previewClickY_) < 6) {
                    previewFull_ = !previewFull_;
                    drag_ = Drag::None;
                    previewClickAt_ = 0.0;
                    dirty_ = true;
                    return;
                }
                previewClickAt_ = inPic ? now : 0.0;
                previewClickX_ = ev.x;
                previewClickY_ = ev.y;
            }
            // The corner pin tool: each corner is its own handle.
            if (canvasTool_ == 3 && previewFrame_[2] > 0) {
                if (Clip* pc2 = selectedClip()) {
                    int xs[4], ys[4];
                    pinCorners(*pc2, xs, ys);
                    for (int i = 0; i < 4; ++i) {
                        if (std::abs(ev.x - xs[i]) <= 12 && std::abs(ev.y - ys[i]) <= 12) {
                            pushUndo();
                            layerHandle_ = i;
                            dragStartPinX_ = pc2->pin[i * 2];
                            dragStartPinY_ = pc2->pin[i * 2 + 1];
                            previewPanGrabX_ = ev.x;
                            previewPanGrabY_ = ev.y;
                            drag_ = Drag::LayerPin;
                            return;
                        }
                    }
                }
            }
            // The crop tool: the four edges of the layer's box are the handles,
            // and a drag moves one of them. The file is never touched.
            if (canvasTool_ == 2 && previewFrame_[2] > 0 &&
                ev.y >= previewFrame_[1] - 14 && ev.y < previewFrame_[1] + previewFrame_[3] + 14 &&
                ev.x >= previewFrame_[0] - 14 && ev.x < previewFrame_[0] + previewFrame_[2] + 14) {
                if (Clip* cc = selectedClip()) {
                    int cx2, cy2, hw2, hh2;
                    double rot2;
                    layerBox(*cc, &cx2, &cy2, &hw2, &hh2, &rot2);
                    int edge = -1;
                    if (std::abs(ev.x - (cx2 - hw2)) <= 14) edge = 0;
                    else if (std::abs(ev.x - (cx2 + hw2)) <= 14) edge = 1;
                    else if (std::abs(ev.y - (cy2 - hh2)) <= 14) edge = 2;
                    else if (std::abs(ev.y - (cy2 + hh2)) <= 14) edge = 3;
                    if (edge >= 0) {
                        pushUndo();
                        layerHandle_ = edge;
                        dragStartCrop_ = edge == 0 ? cc->cropL : edge == 1 ? cc->cropR
                                       : edge == 2 ? cc->cropT : cc->cropB;
                        previewPanGrabX_ = ev.x;
                        previewPanGrabY_ = ev.y;
                        drag_ = Drag::LayerCrop;
                        return;
                    }
                }
            }
            // The select tool works on the layer: a handle resizes or turns it,
            // a press inside moves it, a press elsewhere picks what is under it.
            // The margin lets a handle that sits exactly on the frame's edge be
            // grabbed: a full-frame layer's corner handle is on the border.
            if (canvasTool_ == 0 && previewFrame_[2] > 0 &&
                ev.y >= previewFrame_[1] - 44 &&
                ev.y < previewFrame_[1] + previewFrame_[3] + 14 &&
                ev.x >= previewFrame_[0] - 14 &&
                ev.x < previewFrame_[0] + previewFrame_[2] + 14) {
                Clip* sel = selectedClip();
                int handle = sel ? hitLayerHandle(*sel, ev.x, ev.y) : -1;
                int cx0 = 0, cy0 = 0, hw0 = 0, hh0 = 0;
                double rot0 = 0.0;
                if (sel) layerBox(*sel, &cx0, &cy0, &hw0, &hh0, &rot0);
                if (sel && handle >= 0) {
                    pushUndo();
                    layerHandle_ = handle;
                    dragStartPosX_ = sel->posX;
                    dragStartPosY_ = sel->posY;
                    dragStartScale_ = sel->scale;
                    dragStartRot_ = sel->rotation;
                    dragStartDist_ = std::hypot((double)(ev.x - cx0), (double)(ev.y - cy0));
                    dragStartAngle_ = std::atan2((double)(ev.y - cy0), (double)(ev.x - cx0));
                    drag_ = handle == 8 ? Drag::LayerRotate : Drag::LayerScale;
                    return;
                }
                if (sel && pointInLayer(*sel, ev.x, ev.y)) {
                    pushUndo();
                    dragStartPosX_ = sel->posX;
                    dragStartPosY_ = sel->posY;
                    previewPanGrabX_ = ev.x;
                    previewPanGrabY_ = ev.y;
                    drag_ = Drag::LayerMove;
                    return;
                }
                if (clipUnderPreviewPoint(ev.x, ev.y) != nullptr) {
                    dirty_ = true;
                    return;
                }
            }
            // The pan tool moves the view, never the clip: a drag inside the
            // picture slides what you see and leaves the project untouched.
            if (canvasTool_ == 1 && ev.y >= L.contentTop && ev.y < L.contentBottom &&
                ev.x >= L.previewX && ev.x < L.previewX + L.previewW) {
                drag_ = Drag::PreviewPan;
                previewPanGrabX_ = ev.x;
                previewPanGrabY_ = ev.y;
                return;
            }
            // An open inspector dropdown owns its items: choosing one applies it
            // and closes the list in the same click.
            for (const auto& d : dropItems_) {
                if (ev.x < d.x || ev.x >= d.x + d.w || ev.y < d.y || ev.y >= d.y + d.h) continue;
                if (d.action < 0) {
                    inspDrop_ = inspDrop_ == d.id ? -1 : d.id;
                } else {
                    pushUndo();
                    runAction(d.action);
                    inspDrop_ = -1;
                }
                dirty_ = true;
                return;
            }
            // The canvas toolbar over the preview.
            for (const auto& cb : canvasBtn_) {
                if (ev.x < cb.x || ev.x >= cb.x + cb.w || ev.y < cb.y || ev.y >= cb.y + cb.h)
                    continue;
                switch (cb.id) {
                    case 1: canvasTool_ = 0; break;
                    case 2: canvasTool_ = 1; break;
                    case 8: canvasTool_ = 2; break;
                    case 9: canvasTool_ = 3; break;
                    case 10: canvasDrop_ = canvasDrop_ == 0 ? -1 : 0; break;
                    case 11: {
                        // The light on the picture, on or off. It starts in the
                        // middle of the frame and is dragged from there.
                        if (model_.lights.empty()) model_.lights.push_back(goby::LightSource{});
                        pushUndo();
                        model_.lights[0].enabled = !model_.lights[0].enabled;
                        break;
                    }
                    case 20: case 21: case 22: case 23: case 24:
                        applyCanvasOption(cb.id);
                        break;
                    case 3: zoomPreview(1.0 / 1.25, -1, -1); break;
                    case 5: zoomPreview(1.25, -1, -1); break;
                    case 6:   // fit: the whole frame, centred
                        previewZoom_ = 1.0;
                        previewPanX_ = previewPanY_ = 0.0;
                        break;
                    case 7: {  // actual size: one project pixel per screen pixel
                        double fitW = (double)previewFrame_[2] / std::max(0.01, previewZoom_);
                        if (fitW > 1.0) {
                            previewZoom_ = std::max(0.1, std::min(8.0,
                                (double)std::max(16, model_.projectWidth) / fitW));
                            previewPanX_ = previewPanY_ = 0.0;
                        }
                        break;
                    }
                    default: break;
                }
                dirty_ = true;
                return;
            }
            // A pan chip is a control: pressing it starts a drag of that layer's
            // pan, and the drag is one undo step.
            for (const auto& pc : panChip_) {
                if (ev.x < pc.x || ev.x >= pc.x + pc.w || ev.y < pc.y || ev.y >= pc.y + pc.h) continue;
                if (pc.track < 0 || pc.track >= (int)model_.tracks.size()) break;
                pushUndo();
                drag_ = Drag::TrackPan;
                dragTrack_ = pc.track;
                dragGrab_ = ev.x;
                sliderStartVal_ = model_.tracks[pc.track].pan;
                dirty_ = true;
                return;
            }
            // An open tool owns its panel: a click there is the tool's, and the
            // editor does not also treat it as a click on the timeline.
            if (toolTakesMouse(ev.x, ev.y, true, ev.shift)) break;
            dirty_ = true;
            if (binMenuRow_ >= 0) {
                bool onMenu = false;
                for (const Hot& h : hots_)
                    if (h.action == ActBinInsertHere || h.action == ActBinRemove)
                        if (ev.x >= h.x && ev.x < h.x + h.w && ev.y >= h.y && ev.y < h.y + h.h)
                            onMenu = true;
                if (!onMenu) {
                    binMenuRow_ = -1;
                    dirty_ = true;
                }
            }
            // The eyedropper owns the picture while it is on: one click takes
            // the colour under the pointer and the key comes back on.
            if (pickKey_ && pickKeyColourAt(ev.x, ev.y)) break;
            // A slider owns its rect: drag on the track, click the field to type.
            for (int si = (int)sliders_.size() - 1; si >= 0; --si) {
                const SliderHot& sh = sliders_[si];
                if (ev.x < sh.x || ev.x >= sh.x + sh.w || ev.y < sh.y || ev.y >= sh.y + sh.h) continue;
                double v = 0.0, lo = 0.0, hi = 1.0, step = 0.01;
                if (!getParam(sh.param, &v, &lo, &hi, &step)) break;
                double now = clockNow();
                bool dbl = lastClickParam_ == sh.param && lastClickAt_ >= 0.0 && now - lastClickAt_ < 0.35;
                lastClickParam_ = sh.param;
                lastClickAt_ = now;
                if (ev.x < sh.fieldX + sh.fieldW) {
                    typingParam_ = sh.param;
                    char buf[32];
                    snprintf(buf, sizeof buf, "%.2f", v);
                    typingBuf_ = buf;
                } else if (dbl) {
                    // Double-click returns the value the clip was selected with.
                    pushUndo();
                    setParam(sh.param, originalParam(sh.param));
                } else {
                    pushUndo();
                    drag_ = Drag::Slider;
                    sliderParam_ = sh.param;
                    sliderStartVal_ = v;
                    sliderLo_ = lo;
                    sliderHi_ = hi;
                    sliderStep_ = step;
                    dragGrab_ = ev.x;
                }
                break;
            }
            // The inspector's scrollbar is a control: grab it and it follows.
            if (ev.x >= width_ - 12 && ev.y >= L.contentTop + 30 &&
                inspectorContentH_ > inspectorViewH_) {
                int maxS = std::max(0, inspectorContentH_ - inspectorViewH_);
                int trackY = L.contentTop + 34, trackH = inspectorViewH_ - 8;
                int barH = std::max(30, trackH * inspectorViewH_ / std::max(1, inspectorContentH_));
                int barY = trackY + (trackH - barH) * inspectorScroll_ / maxS;
                if (ev.y >= barY && ev.y < barY + barH) {
                    drag_ = Drag::InspScroll;
                    inspDragGrab_ = ev.y - barY;
                    inspDragTrackH_ = trackH - barH;
                    inspDragMax_ = maxS;
                } else {
                    drag_ = Drag::InspScroll;
                    inspDragGrab_ = barH / 2;
                    inspDragTrackH_ = trackH - barH;
                    inspDragMax_ = maxS;
                    inspectorScroll_ = std::max(0, std::min(maxS,
                        (ev.y - trackY - barH / 2) * maxS / std::max(1, trackH - barH)));
                }
                dirty_ = true;
                break;
            }
            if (drag_ == Drag::Slider || typingParam_ != 0) break;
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
                const char* names2[5] = {T(Str::TabMedia), T(Str::TabTools), T(Str::TabTransitions),
                                         T(Str::TabTexts), T(Str::TabStudio)};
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
                    // A click inside the mask moves the mask; outside it moves
                    // the whole layer, which is how the two stay separate.
                    if (c->mask.active()) {
                        double nx = (ev.x - previewFrame_[0]) / (double)previewFrame_[2];
                        double ny = (ev.y - previewFrame_[1]) / (double)previewFrame_[3];
                        MaskKey k = maskAt(c->mask, currentTime() - c->start);
                        double halfW = c->mask.w * 0.5 * k.scale;
                        double halfH = c->mask.h * 0.5 * k.scale;
                        if (std::fabs(nx - k.x) <= halfW && std::fabs(ny - k.y) <= halfH) {
                            pushUndo();
                            drag_ = Drag::MaskBox;
                            maskDragGrabX_ = nx - k.x;
                            maskDragGrabY_ = ny - k.y;
                            break;
                        }
                    }
                }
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
            // A drag on the divider under a track head resizes that row.
            if (ev.y >= L.timelineTop && ev.x < L.laneX) {
                int lanesTop0 = L.timelineTop + L.rulerH;
                int rel = ev.y - lanesTop0 + laneScrollY_;
                int boundary = ((rel + trackH_) / trackH_) * trackH_;
                if (rel >= 0 && std::abs(rel - boundary) <= 4 && boundary > 0 &&
                    boundary <= (int)model_.tracks.size() * trackH_) {
                    double now = clockNow();
                    bool dbl = lastClickParam_ == -7 && lastClickAt_ >= 0.0 && now - lastClickAt_ < 0.35;
                    lastClickParam_ = -7;
                    lastClickAt_ = now;
                    pushUndo();
                    if (dbl) {
                        resetTrackHeight();
                        break;
                    }
                    drag_ = Drag::TrackHeight;
                    heightDragTrack_ = boundary / trackH_ - 1;
                    break;
                }
            }
            if (ev.y >= L.timelineTop && ev.x < L.laneX) {
                int track = trackAtY(ev.y, L);
                if (track >= 0 && track < (int)model_.tracks.size()) {
                    // The head selects the whole row; the small switches do the rest.
                    selTrack_ = track;
                    if (track < (int)model_.tracks.size() && !model_.tracks[track].clips.empty())
                        selClip_ = 0;
                    selIds_.clear();
                    dirty_ = true;
                    break;
                }
            }
            // The media bin owns clicks on its rows: select, drag out, or the
            // right button for the row's own menu.
            if (activeTab_ == 0 && ev.x < L.leftW && ev.y < L.timelineTop) {
                for (int i = (int)binRows_.size() - 1; i >= 0; --i) {
                    const BinRow& r = binRows_[i];
                    if (ev.x < r.x || ev.x >= r.x + r.w || ev.y < r.y || ev.y >= r.y + r.h)
                        continue;
                    mediaSel_ = r.index;
                    if (ev.button == 3) {
                        binMenuRow_ = r.index;
                        binMenuX_ = ev.x;
                        binMenuY_ = ev.y;
                        dirty_ = true;
                        break;
                    }
                    double now2 = clockNow();
                    bool dbl = lastBinRow_ == r.index && lastBinClickAt_ >= 0.0 &&
                               now2 - lastBinClickAt_ < 0.4;
                    lastBinRow_ = r.index;
                    lastBinClickAt_ = now2;
                    if (dbl) {
                        // A double-click puts it on the timeline at the playhead.
                        runAction(ActBinInsertHere);
                    } else {
                        drag_ = Drag::MediaItem;
                        dragMedia_ = r.index;
                        dragLayerX_ = ev.x;
                        dragLayerY_ = ev.y;
                    }
                    dirty_ = true;
                    break;
                }
                if (drag_ == Drag::MediaItem || binMenuRow_ >= 0) break;
            }

            // A click on a motion-path point starts dragging it.
            if (showMotionPath_ && ev.y < L.timelineTop && previewFrame_[2] > 0) {
                Clip* pc = selectedClip();
                if (pc && !pc->anim.empty()) {
                    for (size_t k = 0; k < pc->anim.size(); ++k) {
                        int kx = previewFrame_[0] + (int)(pc->anim[k].posX * previewFrame_[2]);
                        int ky = previewFrame_[1] + (int)(pc->anim[k].posY * previewFrame_[3]);
                        if (std::abs(ev.x - kx) <= 8 && std::abs(ev.y - ky) <= 8) {
                            pushUndo();
                            drag_ = Drag::PathKey;
                            pathKey_ = (int)k;
                            dirty_ = true;
                            break;
                        }
                    }
                    if (drag_ == Drag::PathKey) break;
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
                if (hit && activeTool_ == 1) {
                    // Razor: cut exactly where the pointer is. The cut honours
                    // the magnet, and the tool returns to the arrow unless the
                    // user holds Shift to keep cutting.
                    auto& clips = model_.tracks[track].clips;
                    int idx = (int)(hit - clips.data());
                    double cutAt = t;
                    if (snapEnabled_) {
                        double snapped = model_.snap(t, snapPixels_ / zoom_, hit);
                        if (std::fabs(snapped - t) > 1e-6) {
                            cutAt = snapped;
                            snapLine_ = true;
                            snapLineT_ = snapped;
                        }
                    }
                    pushUndo();
                    if (model_.splitClip(track, idx, cutAt)) {
                        // The half after the cut keeps its own waveform window and
                        // badges, because split copies the clip and shifts inPoint.
                        selectClip(track, idx + 1);
                    }
                    if (!ev.shift) activeTool_ = 0;
                    dirty_ = true;
                    break;
                }
                if (hit && model_.locked(track)) {
                    // A locked track does not move; it still selects.
                    auto& clips = model_.tracks[track].clips;
                    selectClip(track, (int)(hit - clips.data()));
                    break;
                }
                if (hit) {
                    auto& clips = model_.tracks[track].clips;
                    int idx = (int)(hit - clips.data());
                    if (ev.ctrl) {
                        // Ctrl-click builds a selection instead of replacing it.
                        if (isSelected(hit->id)) {
                            toggleSelected(hit->id);
                            dirty_ = true;
                            break;
                        }
                        if (selTrack_ < 0) { selTrack_ = track; selClip_ = idx; }
                        selIds_.push_back(hit->id);
                        dirty_ = true;
                        break;
                    }
                    selectClip(track, idx);
                    // A grouped clip brings its whole group along.
                    if (hit->group != 0) {
                        for (const auto& tr3 : model_.tracks)
                            for (const auto& c3 : tr3.clips)
                                if (c3.group == hit->group && !isSelected(c3.id)) selIds_.push_back(c3.id);
                    }
                    // Everything that will move, with where it started.
                    dragSel_.clear();
                    for (const auto& id : selIds_)
                        if (Clip* dc = model_.findById(id)) dragSel_.push_back({id, dc->start});
                    dragAnchorStart_ = hit->start;
                    dragTrack_ = track;
                    dragClip_ = idx;
                    dragMoved_ = false;
                    int leftX = xAtTime(hit->start);
                    int rightX = xAtTime(hit->start + hit->duration);
                    dragTrimStart_ = hit->start;
                    dragTrimDuration_ = hit->duration;
                    dragTrimIn_ = hit->inPoint;
                    pushUndo();
                    // The envelope strips and the fade handles own their part of
                    // the clip, so a drag on a pan point never also moves the clip.
                    {
                        int lanesTop2 = L.timelineTop + L.rulerH;
                        int ty2 = lanesTop2 + track * trackH_ - laneScrollY_;
                        int cy2 = ty2 + 4, ch2 = trackH_ - 10;
                        int x0c = xAtTime(hit->start);
                        int cw2 = std::max(6, xAtTime(hit->start + hit->duration) - x0c);
                        if (!hit->locked) {
                            if (ev.y >= cy2 && ev.y < cy2 + 14) {
                                if (std::abs(ev.x - x0c) <= 10) {
                                    pushUndo();
                                    fadeDrag_ = 1;
                                    break;
                                }
                                if (std::abs(ev.x - (x0c + cw2)) <= 10) {
                                    pushUndo();
                                    fadeDrag_ = 2;
                                    break;
                                }
                            }
                            EnvDrag kind = EnvDrag::None;
                            int pt = -1;
                            if (clipEnvelopeHit(*hit, x0c, cy2, cw2, ch2, ev.x, ev.y, &kind, &pt)) {
                                envDrag_ = kind;
                                envTrack_ = track;
                                envClip_ = idx;
                                envPoint_ = pt;
                                if (pt < 0) {
                                    // A click with no point under it puts one there,
                                    // at the height it was clicked.
                                    double local = (ev.x - x0c) / std::max(1.0, zoom_);
                                    local = std::max(0.0, std::min(hit->duration, local));
                                    EnvBands bands = envBandsFor(cy2, ch2, showVolStrip_,
                                                                 showPanStrip_, showSpeedStrip_);
                                    int band = kind == EnvDrag::Volume ? 0
                                               : (kind == EnvDrag::Pan ? 1 : 2);
                                    double v = envValueFromY(band, ev.y, bands.y[band],
                                                             bands.h[band]);
                                    if (kind == EnvDrag::Volume) {
                                        hit->volKeys.push_back({local, v});
                                        std::sort(hit->volKeys.begin(), hit->volKeys.end(),
                                                  [](const VolKey& a, const VolKey& b) {
                                                      return a.t < b.t;
                                                  });
                                        for (size_t k = 0; k < hit->volKeys.size(); ++k)
                                            if (std::fabs(hit->volKeys[k].t - local) < 1e-6)
                                                envPoint_ = (int)k;
                                    } else if (kind == EnvDrag::Pan) {
                                        hit->panKeys.push_back({local, v});
                                        std::sort(hit->panKeys.begin(), hit->panKeys.end(),
                                                  [](const PanKey& a, const PanKey& b) {
                                                      return a.t < b.t;
                                                  });
                                        for (size_t k = 0; k < hit->panKeys.size(); ++k)
                                            if (std::fabs(hit->panKeys[k].t - local) < 1e-6)
                                                envPoint_ = (int)k;
                                    } else {
                                        hit->speedKeys.push_back({local, v});
                                        std::sort(hit->speedKeys.begin(), hit->speedKeys.end(),
                                                  [](const SpeedKey& a, const SpeedKey& b) {
                                                      return a.t < b.t;
                                                  });
                                        for (size_t k = 0; k < hit->speedKeys.size(); ++k)
                                            if (std::fabs(hit->speedKeys[k].t - local) < 1e-6)
                                                envPoint_ = (int)k;
                                    }
                                }
                                break;
                            }
                        }
                    }
                    if (std::abs(ev.x - leftX) <= 6) {
                        drag_ = Drag::TrimLeft;
                    } else if (std::abs(ev.x - rightX) <= 6) {
                        drag_ = Drag::TrimRight;
                    } else {
                        drag_ = Drag::Clip;
                        dragGrab_ = t - hit->start;
                    }
                } else {
                    // Empty lane: a click moves the playhead, a drag selects.
                    drag_ = Drag::Rubber;
                    bandX0_ = bandX1_ = ev.x;
                    bandY0_ = bandY1_ = ev.y;
                    dragMoved_ = false;
                    if (!ev.ctrl && !ev.shift) { selIds_.clear(); selectClip(-1, -1); }
                }
            }
            break;
        }
        case InputEvent::MouseMove: {
            mouseX_ = ev.x;
            mouseY_ = ev.y;
            if (openToolModule_ >= 0) {
                ToolModule* t = ToolRegistry::instance().get(openToolModule_);
                if (t && t->isOpen() && t->onMouseMove(ev.x, ev.y, ev.shift)) {
                    dirty_ = true;
                    break;
                }
            }
            if (drag_ == Drag::None) {
                int hot = hotAt(ev.x, ev.y);
                int act = hot >= 0 ? hots_[hot].action : ActNone;
                if (act != hoverAction_) { hoverAction_ = act; dirty_ = true; }
            }
            if (envDrag_ != EnvDrag::None && envPoint_ >= 0 && envTrack_ >= 0 &&
                envTrack_ < (int)model_.tracks.size()) {
                auto& clips = model_.tracks[envTrack_].clips;
                if (envClip_ >= 0 && envClip_ < (int)clips.size()) {
                    Clip& c2 = clips[envClip_];
                    Layout L2 = layout();
                    int lanesTop3 = L2.timelineTop + L2.rulerH;
                    int ty3 = lanesTop3 + envTrack_ * trackH_ - laneScrollY_;
                    int cy3 = ty3 + 4, ch3 = trackH_ - 10;
                    int x0c = xAtTime(c2.start);
                    int cw3 = std::max(6, xAtTime(c2.start + c2.duration) - x0c);
                    EnvBands bands = envBandsFor(cy3, ch3, showVolStrip_, showPanStrip_,
                                                 showSpeedStrip_);
                    int band = envDrag_ == EnvDrag::Volume ? 0 : (envDrag_ == EnvDrag::Pan ? 1 : 2);
                    double local = (ev.x - x0c) / std::max(1.0, zoom_);
                    local = std::max(0.0, std::min(c2.duration, local));
                    double v = envValueFromY(band, ev.y, bands.y[band], bands.h[band]);
                    if (envDrag_ == EnvDrag::Volume && envPoint_ < (int)c2.volKeys.size()) {
                        c2.volKeys[envPoint_].t = local;
                        c2.volKeys[envPoint_].gain = v;
                    } else if (envDrag_ == EnvDrag::Pan && envPoint_ < (int)c2.panKeys.size()) {
                        c2.panKeys[envPoint_].t = local;
                        c2.panKeys[envPoint_].pan = v;
                    } else if (envDrag_ == EnvDrag::Speed && envPoint_ < (int)c2.speedKeys.size()) {
                        c2.speedKeys[envPoint_].t = local;
                        c2.speedKeys[envPoint_].speed = std::max(0.1, std::min(8.0, v));
                    }
                    dirty_ = true;
                    break;
                }
            }
            if (fadeDrag_ != 0) {
                if (Clip* c2 = selectedClip()) {
                    double t2 = timeAtX(ev.x);
                    if (fadeDrag_ == 1)
                        c2->fadeIn = std::max(0.0, std::min(c2->duration, t2 - c2->start));
                    else
                        c2->fadeOut = std::max(0.0,
                                               std::min(c2->duration, c2->start + c2->duration - t2));
                    dirty_ = true;
                    break;
                }
            }
            // Leaving the panel closes an open list: nothing stays open behind
            // the user's back.
            if (inspDrop_ >= 0 && ev.x < width_ - L.rightW - 4) {
                inspDrop_ = -1;
                dirty_ = true;
            }
            if (drag_ == Drag::InspScroll) {
                int off = ev.y - (int)inspDragGrab_ - (L.contentTop + 34);
                inspectorScroll_ = std::max(0, std::min((int)inspDragMax_,
                    off * (int)inspDragMax_ / std::max(1, (int)inspDragTrackH_)));
                dirty_ = true;
            } else if (drag_ == Drag::LayerPin) {
                if (Clip* pc2 = selectedClip()) {
                    const int ow = std::max(1, previewFrame_[2]);
                    const int oh = std::max(1, previewFrame_[3]);
                    const int i = std::max(0, std::min(3, layerHandle_));
                    double nx = dragStartPinX_ + (double)(ev.x - (int)previewPanGrabX_) / ow;
                    double ny = dragStartPinY_ + (double)(ev.y - (int)previewPanGrabY_) / oh;
                    pc2->pin[i * 2] = std::max(-0.9, std::min(0.9, nx));
                    pc2->pin[i * 2 + 1] = std::max(-0.9, std::min(0.9, ny));
                    dirty_ = true;
                }
            } else if (drag_ == Drag::LayerCrop) {
                if (Clip* cc = selectedClip()) {
                    int cx2, cy2, hw2, hh2;
                    double rot2;
                    layerBox(*cc, &cx2, &cy2, &hw2, &hh2, &rot2);
                    double spanX = std::max(8.0, (double)hw2 * 2.0);
                    double spanY = std::max(8.0, (double)hh2 * 2.0);
                    double v = dragStartCrop_;
                    if (layerHandle_ == 0)
                        v += (ev.x - (int)previewPanGrabX_) / spanX;
                    else if (layerHandle_ == 1)
                        v -= (ev.x - (int)previewPanGrabX_) / spanX;
                    else if (layerHandle_ == 2)
                        v += (ev.y - (int)previewPanGrabY_) / spanY;
                    else
                        v -= (ev.y - (int)previewPanGrabY_) / spanY;
                    v = std::max(0.0, std::min(0.45, v));
                    if (layerHandle_ == 0) cc->cropL = v;
                    else if (layerHandle_ == 1) cc->cropR = v;
                    else if (layerHandle_ == 2) cc->cropT = v;
                    else cc->cropB = v;
                    dirty_ = true;
                }
            } else if (drag_ == Drag::LayerMove) {
                if (Clip* c = selectedClip()) {
                    const int ow2 = std::max(1, previewFrame_[2]);
                    const int oh2 = std::max(1, previewFrame_[3]);
                    c->posX = std::max(-0.5, std::min(1.5,
                        dragStartPosX_ + (double)(ev.x - (int)previewPanGrabX_) / (double)ow2));
                    c->posY = std::max(-0.5, std::min(1.5,
                        dragStartPosY_ + (double)(ev.y - (int)previewPanGrabY_) / (double)oh2));
                    if (!ev.shift) snapLayerPosition(&c->posX, &c->posY, c);
                    dirty_ = true;
                }
            } else if (drag_ == Drag::LayerScale) {
                if (Clip* c = selectedClip()) {
                    int cx2, cy2, hw2, hh2;
                    double rot2;
                    layerBox(*c, &cx2, &cy2, &hw2, &hh2, &rot2);
                    double d = std::hypot((double)(ev.x - cx2), (double)(ev.y - cy2));
                    if (dragStartDist_ > 4.0) {
                        c->scale = std::max(0.05, std::min(8.0,
                            dragStartScale_ * (d / dragStartDist_)));
                        dirty_ = true;
                    }
                }
            } else if (drag_ == Drag::LayerRotate) {
                if (Clip* c = selectedClip()) {
                    int cx2, cy2, hw2, hh2;
                    double rot2;
                    layerBox(*c, &cx2, &cy2, &hw2, &hh2, &rot2);
                    double a = std::atan2((double)(ev.y - cy2), (double)(ev.x - cx2));
                    c->rotation = dragStartRot_ + (a - dragStartAngle_) * 180.0 / 3.14159265358979;
                    dirty_ = true;
                }
            } else if (drag_ == Drag::Light) {
                if (!model_.lights.empty() && previewFrame_[2] > 0 && previewFrame_[3] > 0) {
                    double nx = (double)(ev.x - previewFrame_[0]) / (double)previewFrame_[2];
                    double ny = (double)(ev.y - previewFrame_[1]) / (double)previewFrame_[3];
                    model_.lights[0].x = std::max(0.0, std::min(1.0, nx));
                    model_.lights[0].y = std::max(0.0, std::min(1.0, ny));
                    dirty_ = true;
                }
            } else if (drag_ == Drag::PreviewPan) {
                previewPanX_ += ev.x - previewPanGrabX_;
                previewPanY_ += ev.y - previewPanGrabY_;
                previewPanGrabX_ = ev.x;
                previewPanGrabY_ = ev.y;
                dirty_ = true;
            } else if (drag_ == Drag::TrackPan) {
                if (dragTrack_ >= 0 && dragTrack_ < (int)model_.tracks.size()) {
                    double v = sliderStartVal_ + (double)(ev.x - (int)dragGrab_) / 70.0;
                    v = std::max(-1.0, std::min(1.0, v));
                    if (std::fabs(v) < 0.06) v = 0.0;   // the middle has a detent
                    model_.tracks[dragTrack_].pan = v;
                    dirty_ = true;
                }
            } else if (drag_ == Drag::Slider) {
                int dx = ev.x - (int)dragGrab_;
                double want = sliderValueFromDrag(sliderStartVal_, sliderLo_, sliderHi_,
                                                  sliderStep_, dx, ev.shift);
                setParam(sliderParam_, want);
                dirty_ = true;
            } else if (drag_ == Drag::Rubber) {
                bandX1_ = ev.x;
                bandY1_ = ev.y;
                if (std::abs(bandX1_ - bandX0_) > 3 || std::abs(bandY1_ - bandY0_) > 3) dragMoved_ = true;
                dirty_ = true;
            } else if (drag_ == Drag::TrackHeight) {
                int lanesTop0 = L.timelineTop + L.rulerH;
                int rel = ev.y - lanesTop0 + laneScrollY_;
                int idx = heightDragTrack_ >= 0 ? heightDragTrack_ : 0;
                int want = rel - idx * trackH_;
                trackH_ = std::max(40, std::min(160, want));
                dirty_ = true;
            } else if (drag_ == Drag::PathKey) {
                Clip* pc = selectedClip();
                Clip* mc = selectedClip();
                if (drag_ == Drag::MaskBox && mc && previewFrame_[2] > 0 && previewFrame_[3] > 0) {
                    double nx = (ev.x - previewFrame_[0]) / (double)previewFrame_[2] - maskDragGrabX_;
                    double ny = (ev.y - previewFrame_[1]) / (double)previewFrame_[3] - maskDragGrabY_;
                    setMaskCentre(*mc, std::max(0.0, std::min(mc->duration, currentTime() - mc->start)),
                                  nx, ny);
                    break;
                }
                if (pc && pathKey_ >= 0 && pathKey_ < (int)pc->anim.size() && previewFrame_[2] > 0) {
                    pc->anim[pathKey_].posX =
                        std::max(0.0, std::min(1.0, (ev.x - previewFrame_[0]) / (double)previewFrame_[2]));
                    pc->anim[pathKey_].posY =
                        std::max(0.0, std::min(1.0, (ev.y - previewFrame_[1]) / (double)previewFrame_[3]));
                    dirty_ = true;
                }
            } else if (drag_ == Drag::Clip) {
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
                snapLine_ = false;
                if (snapEnabled_) {
                    double tol = snapPixels_ / zoom_;
                    double snapped = model_.snap(want, tol, &c);
                    if (std::fabs(snapped - want) > 0.001) {
                        want = snapped;
                        snapLine_ = true;
                        snapLineT_ = snapped;
                        // Show the line where the snapped edge really lands.
                        snapLineT_ = snapped + dragGrab_;
                    }
                }
                if (dragSel_.size() > 1) {
                    // Multi-selection (and groups) keep their relative offsets.
                    double delta = want - dragAnchorStart_;
                    for (const auto& entry : dragSel_) {
                        if (Clip* mc = model_.findById(entry.first)) {
                            mc->start = std::max(0.0, entry.second + delta);
                        }
                    }
                    // Keep the anchor's own index valid after the move.
                    for (int ci2 = 0; ci2 < (int)model_.tracks[dragTrack_].clips.size(); ++ci2)
                        if (model_.tracks[dragTrack_].clips[ci2].id == dragSel_.front().first)
                            dragClip_ = ci2;
                } else {
                    model_.moveClip(dragTrack_, dragClip_, want);
                }
                dragMoved_ = true;
                dirty_ = true;
            } else if (drag_ == Drag::TrimLeft || drag_ == Drag::TrimRight) {
                if (dragClip_ < (int)model_.tracks[dragTrack_].clips.size()) {
                    Clip& c = model_.tracks[dragTrack_].clips[dragClip_];
                    double t = timeAtX(ev.x);
                    if (snapEnabled_) t = model_.snap(t, snapPixels_ / zoom_, &c);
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
            if (ev.y < L.timelineTop && ev.x >= L.previewX &&
                ev.x < L.previewX + L.previewW) {
                // The wheel over the picture zooms the view around the pointer.
                zoomPreview(ev.wheel > 0 ? 1.15 : 1.0 / 1.15, ev.x, ev.y);
                break;
            }
            if (ev.x >= width_ - L.rightW) {
                int maxS = std::max(0, inspectorContentH_ - inspectorViewH_);
                inspectorScroll_ = std::max(0, std::min(maxS, inspectorScroll_ - ev.wheel * 40));
            } else if (ev.y >= L.timelineTop) {
                if (ev.ctrl && !ev.shift) {
                    // Ctrl+wheel over the lanes is the vertical zoom: the rows
                    // grow so a clip's ends and its effects can be aimed at.
                    pushUndo();
                    nudgeTrackHeight(ev.wheel);
                } else if (ev.shift) {
                    // Vertical: the lanes scroll when they are taller than the panel.
                    int lanesH = L.timelineH - L.rulerH;
                    int contentH = (int)model_.tracks.size() * trackH_;
                    laneScrollY_ = std::max(0, std::min(std::max(0, contentH - lanesH),
                                                       laneScrollY_ - ev.wheel * 30));
                } else {
                    scroll_ = std::max(0.0, scroll_ - ev.wheel * (40.0 / zoom_));
                }
            }
            dirty_ = true;
            break;
        }
        case InputEvent::MouseUp:
            if (drag_ == Drag::MediaItem) {
                // Dropped on a lane: a clip at that time on that track. Dropped
                // anywhere else, the drag simply ends.
                if (ev.y >= L.timelineTop + L.rulerH && ev.x >= L.laneX &&
                    dragMedia_ >= 0 && dragMedia_ < (int)mediaBin_.size()) {
                    int track = trackAtY(ev.y, L);
                    if (track >= 0 && track < (int)model_.tracks.size()) {
                        const MediaItem m = mediaBin_[dragMedia_];
                        pushUndo();
                        int idx = insertMedia(m.path, m.kind, track, timeAtX(ev.x));
                        exportOk_ = idx >= 0;
                        exportStatus_ = idx >= 0 ? ("تم إضافة " + m.name) : "فشل الإضافة";
                    }
                }
                drag_ = Drag::None;
                dragMedia_ = -1;
                dirty_ = true;
                break;
            }
            envDrag_ = EnvDrag::None;
            envPoint_ = -1;
            fadeDrag_ = 0;
            if (openToolModule_ >= 0) {
                ToolModule* t = ToolRegistry::instance().get(openToolModule_);
                if (t && t->isOpen()) t->onMouse(ev.x, ev.y, ev.button, false, ev.shift);
            }
            if (drag_ == Drag::Slider) {
                int dx = ev.x - (int)dragGrab_;
                double want = sliderValueFromDrag(sliderStartVal_, sliderLo_, sliderHi_,
                                                  sliderStep_, dx, ev.shift);
                setParam(sliderParam_, want);
                dirty_ = true;
            } else if (drag_ == Drag::Rubber) {
                if (!dragMoved_) {
                    // A click, not a drag: it only moves the playhead.
                    seek(timeAtX(ev.x));
                } else {
                    double t0 = timeAtX(std::min(bandX0_, bandX1_));
                    double t1 = timeAtX(std::max(bandX0_, bandX1_));
                    int lanesTop0 = L.timelineTop + L.rulerH;
                    int y0 = std::min(bandY0_, bandY1_), y1 = std::max(bandY0_, bandY1_);
                    std::vector<int> rows;
                    for (int i = 0; i < (int)model_.tracks.size(); ++i) {
                        int ty = lanesTop0 + i * trackH_ - laneScrollY_;
                        if (ty + trackH_ >= y0 && ty <= y1) rows.push_back(i);
                    }
                    std::vector<std::string> picked = model_.clipsInRange(t0, t1, rows);
                    for (const auto& id : picked)
                        if (!isSelected(id)) selIds_.push_back(id);
                    if (!selIds_.empty()) {
                        int ti = -1, ci = -1;
                        if (model_.findById(selIds_.front(), &ti, &ci)) { selTrack_ = ti; selClip_ = ci; }
                    }
                }
                drag_ = Drag::None;
                dirty_ = true;
                break;
            }
            if (drag_ != Drag::None) {
                if (drag_ == Drag::Clip || drag_ == Drag::TrimLeft || drag_ == Drag::TrimRight)
                    snapLine_ = false;
                drag_ = Drag::None;
                dirty_ = true;
            }
            break;
        case InputEvent::KeyDown: {
            // The preset panel owns the keyboard while it is open.
            if (presetOpen_) {
                if (ev.key == Key::Escape) {
                    presetOpen_ = false;
                } else if (ev.key == Key::Delete || ev.key == Key::Unknown && ev.ch == 8) {
                    presetQuery_.clear();
                } else if (ev.ch >= 0x20) {
                    // A code point, written as UTF-8 so Arabic letters survive.
                    char32_t cp = ev.ch;
                    if (cp < 0x80) {
                        presetQuery_ += (char)cp;
                    } else if (cp < 0x800) {
                        presetQuery_ += (char)(0xC0 | (cp >> 6));
                        presetQuery_ += (char)(0x80 | (cp & 0x3F));
                    } else {
                        presetQuery_ += (char)(0xE0 | (cp >> 12));
                        presetQuery_ += (char)(0x80 | ((cp >> 6) & 0x3F));
                        presetQuery_ += (char)(0x80 | (cp & 0x3F));
                    }
                }
                dirty_ = true;
                break;
            }
            // The picture on its own: F takes the whole window, Esc gives it back.
            if (previewFull_ && ev.key == Key::Escape) {
                previewFull_ = false;
                dirty_ = true;
                break;
            }
            if (dialogMode_ == DialogMode::None && !mediaSearchFocus_ && !pathFocused_ &&
                !dialogFocused_ && settingsFocus_ < 0 && !ev.ctrl &&
                (ev.ch == U'p' || ev.ch == U'P')) {
                presetOpen_ = !presetOpen_;
                ensurePresets();
                dirty_ = true;
                break;
            }
            if (dialogMode_ == DialogMode::None && !mediaSearchFocus_ && !pathFocused_ &&
                !dialogFocused_ && settingsFocus_ < 0 && !ev.ctrl &&
                (ev.ch == U'f' || ev.ch == U'F')) {
                previewFull_ = !previewFull_;
                dirty_ = true;
                break;
            }
            if (mediaSearchFocus_ && dialogMode_ == DialogMode::None) {
                if (ev.key == Key::Escape) {
                    mediaQuery_.clear();
                    mediaSearchFocus_ = false;
                } else if (ev.key == Key::Delete) {
                    mediaQuery_.clear();
                } else if (ev.key == Key::Return) {
                    mediaSearchFocus_ = false;
                } else if (ev.ch && ev.ch >= 0x20) {
                    // Arabic and Latin both arrive as code points.
                    mediaQuery_ += (char)ev.ch;
                }
                dirty_ = true;
                break;
            }
            if (openToolModule_ >= 0) {
                ToolModule* t = ToolRegistry::instance().get(openToolModule_);
                if (t && t->isOpen() && t->onKey(ev.key, ev.ch, ev.shift)) {
                    dirty_ = true;
                    break;
                }
            }
            if (ev.ctrl && ev.ch) {
                char c = (char)(ev.ch | 0x20);
                if (c == 'z') { undoStep(); break; }
                if (c == 'y') { redoStep(); break; }
                if (c == 's') { saveProjectFile(); break; }
                if (c == 'o') { openProjectFile(); break; }
            }
            if (typingParam_ != 0) {
                if (ev.key == Key::Escape) {
                    typingParam_ = 0;
                    typingBuf_.clear();
                } else if (ev.key == Key::Return) {
                    if (!typingBuf_.empty()) setParam(typingParam_, atof(typingBuf_.c_str()));
                    typingParam_ = 0;
                    typingBuf_.clear();
                } else if (ev.key == Key::Delete && !typingBuf_.empty()) {
                    typingBuf_.pop_back();
                } else if ((ev.ch >= '0' && ev.ch <= '9') || ev.ch == '.' || ev.ch == '-') {
                    typingBuf_.push_back((char)ev.ch);
                }
                dirty_ = true;
                break;
            }
            if (settingsOpen_ && settingsFocus_ >= 0) {
                std::string* target = settingsFocus_ == 0 ? &settings_.autosaveDir : &settings_.tempDir;
                if (ev.key == Key::Escape) { settingsFocus_ = -1; }
                else if (ev.key == Key::Delete && !target->empty()) {
                    while (!target->empty() && ((unsigned char)target->back() & 0xC0) == 0x80)
                        target->pop_back();
                    if (!target->empty()) target->pop_back();
                } else if (ev.ch >= 0x20) {
                    appendUtf8(*target, ev.ch);
                }
                dirty_ = true;
                break;
            }
            if (settingsOpen_ && ev.key == Key::Escape) {
                settingsOpen_ = false;
                saveSettings(defaultSettingsPath(), settings_);
                applySettings();
                break;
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
            if (!ev.ctrl && (ev.ch == 'c' || ev.ch == 'C')) { activeTool_ = 1; dirty_ = true; break; }
            if (!ev.ctrl && (ev.ch == 'v' || ev.ch == 'V')) { activeTool_ = 0; dirty_ = true; break; }
            if (ev.key == Key::Space) togglePlay();
            else if (ev.key == Key::Home) runAction(ActGoStart);
            else if (ev.key == Key::Left)
                seek(currentTime() - (ev.shift ? 1.0 : frameStep()));
            else if (ev.key == Key::Right)
                seek(currentTime() + (ev.shift ? 1.0 : frameStep()));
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

std::string App::versionsDir() const {
    return settings_.autosaveDir.empty() ? defaultProjectPath() + ".versions"
                                         : settings_.autosaveDir + "versions";
}

void App::update() {
    if (exporting_) dirty_ = true;
    {
        // Playback stops at the end of the content: it does not run on into
        // empty timeline, and the playhead comes back to the first frame so the
        // next press of play starts from the top.
        if (playing_) {
            TimelineModel::Range content = model_.contentRange();
            if (content.end > 0.01 && currentTime() >= content.end - 1e-6) {
                playing_ = false;
                model_.playhead = content.start;
                dirty_ = true;
            }
        }
    }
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
        if (secs - lastAutoSave_ > (double)settings_.autosaveSeconds) {
            lastAutoSave_ = secs;
            std::string err;
            std::string autoPath = settings_.autosaveDir.empty()
                                       ? defaultProjectPath() + ".auto"
                                       : settings_.autosaveDir + "goby-autosave.goby";
            saveProject(model_, autoPath, &err);
            // And a numbered snapshot, so the session can go back to what it
            // had a few minutes ago and not only to the last save.
            writeVersion(model_, versionsDir(), 20, &err);
        }
    }
    if (!playing_) return;
    double t = clockNow();
    if (t >= model_.duration()) { stopPlayback(); return; }
    retargetIfNeeded();
    dirty_ = true;
    partialRepaint_ = true;   // the playhead moved, nothing else
}

// ------------------------------------------------------------------ drawing

// Every text drawn must sit inside the panel it belongs to, and no two texts in
// the same panel may sit on top of each other. Returns the number of faults and
// describes the first few, so a failure names what broke.
int App::layoutAudit(std::string* detail) {
    int faults = 0;
    std::string first;
    Painter& p = *painter_;
    const auto& boxes = p.textBoxes();
    for (size_t i = 0; i < boxes.size(); ++i) {
        const Painter::TextBox& b = boxes[i];
        int rx = p.regionX_[b.region], ry = p.regionY_[b.region];
        int rw = p.regionW_[b.region], rh = p.regionH_[b.region];
        // The painter clips text pixel by pixel to its panel, so what counts is
        // how much of the text is actually visible inside the panel: a row that
        // is half cut off is a fault, a row that is fully inside is not.
        int vx0 = std::max(b.x, rx), vy0 = std::max(b.y, ry);
        int vx1 = std::min(b.x + b.w, rx + rw), vy1 = std::min(b.y + b.h, ry + rh);
        int visible = std::max(0, vx1 - vx0) * std::max(0, vy1 - vy0);
        int whole = std::max(1, b.w * b.h);
        // A scrolling panel is expected to show a row half way out; any other
        // panel that cuts a text is a layout fault.
        bool outside = p.regionScrollable(b.region) ? visible == 0 : visible * 10 < whole * 6;
        if (outside) {
            ++faults;
            if (std::getenv("GOBY_LAYOUT_TRACE"))
                fprintf(stderr, "OUT region %d text %d,%d %dx%d [%s] box %d,%d %dx%d\n", b.region,
                        b.x, b.y, b.w, b.h, b.what.c_str(), rx, ry, rw, rh);
            if (first.empty())
                first = "text leaves its panel at " + std::to_string(b.x) + "," +
                        std::to_string(b.y) + " (" + std::to_string(b.w) + "x" +
                        std::to_string(b.h) + ")";
        }
        for (size_t j = i + 1; j < boxes.size(); ++j) {
            const Painter::TextBox& o = boxes[j];
            if (o.region != b.region) continue;
            int ix = std::max(b.x, o.x), iy = std::max(b.y, o.y);
            int ax = std::min(b.x + b.w, o.x + o.w), ay = std::min(b.y + b.h, o.y + o.h);
            if (ax <= ix || ay <= iy) continue;
            int area = (ax - ix) * (ay - iy);
            int smaller = std::min(b.w * b.h, o.w * o.h);
            if (smaller > 0 && area * 10 > smaller * 4) {   // more than 40% covered
                ++faults;
                if (std::getenv("GOBY_LAYOUT_TRACE"))
                    fprintf(stderr, "OVL region %d %d,%d %dx%d [%s] with %d,%d %dx%d [%s]\n", b.region,
                            b.x, b.y, b.w, b.h, b.what.c_str(), o.x, o.y, o.w, o.h,
                            o.what.c_str());
                if (first.empty())
                    first = "two texts overlap at " + std::to_string(ix) + "," +
                            std::to_string(iy);
            }
        }
    }
    if (detail != nullptr) *detail = first;
    return faults;
}

void App::draw() {
    if (!dirty_) return;
    dirty_ = false;
    // A partial repaint happens when the playhead is the only thing that moved:
    // the picture, the transport and the timeline are painted again, and the
    // header, the tool column and the inspector keep the pixels they have.
    // The inspector's rows show the values at the playhead, so when the selected
    // clip is animated the inspector has to be painted with it. A static clip
    // leaves it alone and the frame is much cheaper.
    bool inspectorMoves = false;
    if (const Clip* sc = selectedClip()) inspectorMoves = !sc->anim.empty();
    const bool partial = partialRepaint_ && !inspectorMoves;
    partialRepaint_ = false;
    lastDrawPartial_ = partial;
    hots_.clear();
    sliders_.clear();
    Layout L = layout();
    Painter& p = *painter_;
    if (!partial) p.clear(kBg);
    if (typeSample_) {
        drawTypeSample(p, width_, height_);
        return;
    }
    if (logoSample_) {
        // The logo candidates on their own, so the shape is judged on a clean
        // background before anything is applied across the interface.
        drawLogoSample(p, font_, shaper_, width_, height_);
        return;
    }
    // Every panel tells the painter where it is, so the layout check can tell a
    // text that fits from one that has left its panel or landed on another.
    p.clearTextBoxes();
    auto region = [&p](int id, int x, int y, int w, int h) {
        p.setRegionRect(id, x, y, w, h);
        p.setTextRegion(id);
    };
    if (!partial) {
        region(1, 0, 0, width_, L.headerH);
        drawHeader(p, L);
        drawMenuBar(p, L);
        region(2, 0, L.contentTop, L.leftW, L.contentBottom - L.contentTop);
        drawToolsPanel(p, L);
        drawTabStrip(p, L);
        p.clearClip();
    }
    if (previewFull_) {
        // The picture alone, filling the window. F turns it on and off, Esc
        // leaves it; nothing else is drawn while it is on.
        Layout F = L;
        F.previewX = 0;
        F.previewY = 0;
        F.previewW = width_;
        F.previewH = height_;
        region(3, 0, 0, width_, height_);
        drawPreview(p, F);
        p.clearClip();
        return;
    }
    region(3, L.previewX, L.previewY, L.previewW, L.previewH);
    drawPreview(p, L);
    drawMotionPath(p, L);
    if (!partial) {
        region(4, width_ - L.rightW, L.contentTop, L.rightW, L.contentBottom - L.contentTop);
        drawToolPanel(p, L);
        drawInspector(p, L);
        p.clearClip();
    }
    region(5, 0, L.transportTop, width_, L.transportH);
    drawTransport(p, L);
    region(6, 0, L.timelineTop, width_, height_ - L.statusH - L.timelineTop);
    drawTimeline(p, L);
    region(7, 0, height_ - L.statusH, width_, L.statusH);
    drawStatusBar(p, L);
    // Menus and dialogs float over the panels: they get their own region, so
    // their text is not measured against the panel underneath.
    p.clearClip();
    region(8, 0, 0, width_, height_);
    if (binMenuRow_ >= 0 && binMenuRow_ < (int)mediaBin_.size()) {
        const MediaItem& m = mediaBin_[binMenuRow_];
        const char* items[2] = {"إضافة عند المؤشر", "حذف من المكتبة"};
        int acts[2] = {ActBinInsertHere, ActBinRemove};
        int iw = 190, ih = 8 + 2 * 28;
        int ix = std::min(binMenuX_, width_ - iw - 8);
        int iy = std::min(binMenuY_, height_ - ih - 8);
        p.fillRect(ix + 2, iy + 3, iw, ih, rgb(0x0b, 0x0d, 0x11));
        p.fillRect(ix, iy, iw, ih, kMenuBg);
        p.strokeRect(ix, iy, iw, ih, kBorder);
        p.textRight(m.name, ix + iw - 12, iy + 4, 10, kTextDim, true);
        for (int i = 0; i < 2; ++i) {
            p.textRight(items[i], ix + iw - 14, iy + 22 + i * 28, 12, kText);
            addHot(ix + 4, iy + 18 + i * 28, iw - 8, 26, acts[i], true);
        }
    }
    if (styleSheet_) drawStyleSheet(p);
    if (openMenu_ >= 0) drawDropdown(p, L);
    if (aboutOpen_) drawAbout(p, L);
    if (exportDialog_) drawExportDialog(p, L);
    if (settingsOpen_) drawSettingsDialog(p, L);
    if (presetOpen_) drawPresetPanel(p, L);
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

    // Mark and project name on the reading side. The mark is the logo itself,
    // the same drawing the About box and the sample use.
    int markSize = 26;
    drawLogoMark(p, font_, shaper_, width_ - 12 - markSize, 8, markSize);
    int nx = width_ - 20 - markSize;
    nx -= 18;
    // The project name is fitted to the room it has: a long name is shortened
    // rather than running under the mark.
    // The menus own the strip from width-300 leftwards, so the name gets what
    // is left between them and the mark.
    int nameRoom = std::max(40, nx - (width_ - 300) - 8);
    p.textRight(p.fitText(projectTitle_, 12, nameRoom, false), nx, 15, 12, kTextDim);

    // Menus in the same strip, grouped on the left of the mark.
    static const Icon menuIcons[7] = {Icon::Folder, Icon::Pen, Icon::Eye, Icon::ItemText,
                                      Icon::SecTools, Icon::SecExport, Icon::Help};
    int cursor = width_ - 300;
    for (int i = 0; i < (int)menus_.size(); ++i) {
        int w = p.textWidth(menus_[i].title, 12) + 40;
        bool open = (openMenu_ == i);
        if (open) p.fillRoundRect(cursor - w, 10, w, 24, 6, kPanelAlt);
        p.textCentered(menus_[i].title, cursor - w + 16 + (w - 16) / 2, 15, 12,
                       open ? kText : kTextDim);
        drawIcon(p, menuIcons[i % 7], cursor - 16, 16, 13, open ? kText : kTextDim);
        addHot(cursor - w, 10, w, 24, ActNone, false);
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

// One icon per action, used by the menus and by any button that runs the same
// action: the same job always shows the same glyph.
static Icon iconForAction(int action) {
    if (action == ActNone) return Icon::Count;
    switch (action) {
        case ActSaveProject: case ActSaveTemplate: return Icon::Save;
        case ActOpenProject: case ActLoadTemplate: return Icon::Folder;
        case ActExport: case ActExportGif: case ActExportMp3: case ActExportWav:
        case ActExportLut: case ActExportAss: return Icon::SecExport;
        case ActSplit: case ActRippleDelete: case ActOpenGap: return Icon::Scissors;
        case ActDuplicate: case ActCopyFx: case ActPasteFxReplace: case ActPasteFxAdd:
            return Icon::Copy;
        case ActDelete: return Icon::Trash;
        case ActGroup: case ActUngroup: return Icon::Chain;
        case ActClipLock: return Icon::Lock;
        case ActAddText: case ActTextEdit: return Icon::ItemText;
        case ActImportImage: case ActImportStart: return Icon::ItemImage;
        case ActAddVideoTrack: return Icon::ItemVideo;
        case ActAddAudioTrack: return Icon::ItemAudio;
        case ActAddKey: return Icon::Keyframe;
        case ActFreeze: return Icon::Freeze;
        case ActSettingsOpen: case ActSetThemeNext: case ActThemeDark: case ActThemeNeutral:
            return Icon::Settings;
        case ActZoomFit: return Icon::Fit;
        case ActZoomIn: return Icon::ZoomIn;
        case ActZoomOut: return Icon::ZoomOut;
        case ActSelectAll: case ActClearSel: return Icon::Select;
        case ActSafeAreas: return Icon::Eye;
        case ActScopes: return Icon::Waveform;
        case ActDetectBeats: return Icon::ItemAudio;
        case ActMaskKey: case ActMaskInvert: case ActMaskClearKeys: return Icon::Mask;
        case ActToolModuleFirst: return Icon::ItemChart;
        case ActPlayPause: return Icon::Play;
        case ActUndo: return Icon::Undo;
        case ActRedo: return Icon::Redo;
        case ActAbout: return Icon::Help;
        case ActToggleSnap: return Icon::Magnet;
        case ActSrtImport: return Icon::ItemText;
        case ActMotionPath: return Icon::Pen;
        case ActCallout: return Icon::ItemText;
        case ActAnimSavePreset: case ActAnimApplyPreset: return Icon::Keyframe;
        case ActSwapMedia: return Icon::ItemVideo;
        case ActTextLong: return Icon::ItemText;
        default: break;
    }
    if (action >= ActMaskShapeFirst && action < ActMaskShapeFirst + 8) return Icon::Mask;
    if (action >= ActMaskPresetFirst && action < ActMaskPresetFirst + 8) return Icon::Mask;
    if (action >= ActFadeLibFirst && action < ActFadeLibFirst + 32) return Icon::ItemVideo;
    if (action >= ActGroupBlendFirst && action < ActGroupBlendFirst + 32) return Icon::Chain;
    if (action >= ActBlendFirst && action < ActBlendFirst + 17) return Icon::ItemImage;
    if (action >= ActTextStyleFirst && action < ActTextStyleFirst + 8) return Icon::ItemText;
    if (action >= ActTransitionFirst && action <= ActTransitionNone) return Icon::ItemVideo;
    if (action >= ActCamFirst && action < ActCamFirst + 8) return Icon::ItemVideo;
    return Icon::Count;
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
        int w = p.textWidth(it.label, 13) + 70;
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
        // The icon sits on the reading side of the row, in the column the
        // panel reserves for it, so every menu lines up the same way.
        Icon gi = iconForAction(it.action);
        if (gi != Icon::Count)
            drawIcon(p, gi, px + panelW - 34, iy + 7, 14,
                     it.enabled ? kTextDim : rgb(0x4a, 0x52, 0x5c));
        p.textRight(it.label, px + panelW - 42, iy + 7, 13, it.enabled ? kText : kTextOff);
        addHot(px + 4, iy, panelW - 8, itemH, it.action, it.enabled);
        iy += itemH;
    }
}

// One card that answers three questions at once: what each icon looks like,
// which colour each section carries, and what the palette is. Drawn over the
// real window with the proposed theme already on, so it is judged as it will
// look, not as a separate picture.
void App::drawSectionEdge(Painter& p, int x, int y, int w, int h, int section, int side) {
    if (!style_) return;
    uint32_t col = goby::sectionColor(section);
    // A three-pixel line where the panel meets the rest of the window, plus a
    // wash of the same colour behind its title: enough to tell the sections
    // apart without colouring the whole panel.
    if (side == 0) p.fillRect(x, y, 3, h, col);            // left edge
    else if (side == 1) p.fillRect(x + w - 3, y, 3, h, col);  // right edge
    else p.fillRect(x, y, w, 3, col);                      // top edge
}

void App::drawStyleSheet(Painter& p) {
    int w = 980, h = 512;
    int x = (width_ - w) / 2, y = (height_ - h) / 2;
    p.fillRectAlpha(0, 0, width_, height_, 0x000000, 90);
    p.fillRoundRect(x, y, w, h, 10, kPanel);
    p.strokeRect(x, y, w, h, kBorder, 1);
    p.fillRoundRect(x, y, w, 42, 10, kPanelAlt);
    p.textRight("مقترح الأيقونات والألوان", x + w - 18, y + 10, 15, kText, true);
    p.text("للموافقة قبل التطبيق على البرنامج", x + 18, y + 13, 11, kTextDim);

    // Sections, each with its own quiet colour.
    struct Sec { const char* name; Icon icon; int index; };
    const Sec secs[6] = {{"الوسائط", Icon::SecMedia, 0},   {"المعاينة", Icon::SecPreview, 1},
                         {"التايم لاين", Icon::SecTimeline, 2}, {"الخصائص", Icon::SecInspector, 3},
                         {"الأدوات", Icon::SecTools, 4},   {"التصدير", Icon::SecExport, 5}};
    int cy = y + 56;
    p.textRight("لون لكل قسم", x + w - 18, cy, 11, kTextDim, true);
    cy += 22;
    int cx = x + w - 18;
    for (int i = 0; i < 6; ++i) {
        int cw = 142, ch = 44;
        if (cx - cw < x + 14) {
            cx = x + w - 18;
            cy += ch + 8;
        }
        uint32_t col = goby::sectionColor(secs[i].index);
        p.fillRoundRect(cx - cw, cy, cw, ch, 6, kPanelAlt);
        p.fillRoundRect(cx - 8, cy + 6, 5, ch - 12, 2, col);
        drawIcon(p, secs[i].icon, cx - cw + 8, cy + 12, 20, col);
        p.text(secs[i].name, cx - cw + 34, cy + 8, 12, kText, true);
        char hex[16];
        snprintf(hex, sizeof hex, "#%02X%02X%02X", (col >> 16) & 255, (col >> 8) & 255, col & 255);
        p.text(hex, cx - cw + 34, cy + 26, 10, kTextDim);
        cx -= cw + 8;
    }
    cy += 56;

    // Item kinds, each with the colour it carries everywhere.
    p.textRight("لون لكل نوع عنصر", x + w - 18, cy, 11, kTextDim, true);
    cy += 22;
    struct Kind { const char* name; Icon icon; int kind; };
    const Kind kinds[5] = {{"فيديو", Icon::ItemVideo, 0}, {"صوت", Icon::ItemAudio, 1},
                           {"نص", Icon::ItemText, 2},   {"صورة", Icon::ItemImage, 3},
                           {"شارت", Icon::ItemChart, 4}};
    int kx = x + w - 18;
    for (int i = 0; i < 5; ++i) {
        int kw = 104, kh = 40;
        uint32_t col = goby::itemColor(kinds[i].kind);
        p.fillRoundRect(kx - kw, cy, kw, kh, 6, kPanelAlt);
        p.fillRoundRect(kx - kw, cy, 4, kh, 2, col);
        drawIcon(p, kinds[i].icon, kx - kw + 10, cy + 10, 18, col);
        p.text(kinds[i].name, kx - kw + 34, cy + 11, 12, kText, true);
        kx -= kw + 8;
    }
    cy += 50;

    // Every tool icon, at the two sizes the window uses.
    p.textRight("أيقونات الأدوات — 16 و 24 بكسل", x + w - 18, cy, 11, kTextDim, true);
    cy += 24;
    struct ToolIcon { const char* name; Icon icon; };
    const ToolIcon tools[24] = {
        {"اختيار", Icon::Select},   {"مقص", Icon::Razor},      {"نص", Icon::ItemText},
        {"يد", Icon::Hand},         {"قفل", Icon::Lock},       {"فتح", Icon::Unlock},
        {"عين", Icon::Eye},         {"مخفى", Icon::EyeOff},    {"سماعة", Icon::Speaker},
        {"كتم", Icon::SpeakerOff},  {"ميكساج", Icon::Headphones}, {"مايك", Icon::Mic},
        {"تأثير", Icon::Fx},        {"مفتاح", Icon::Keyframe}, {"تجميد", Icon::Freeze},
        {"سرعة", Icon::Speed},      {"مجموعة", Icon::Chain},   {"تشغيل", Icon::Play},
        {"إيقاف", Icon::Pause},     {"تقسيم", Icon::Scissors}, {"نسخ", Icon::Copy},
        {"حذف", Icon::Trash},       {"ماسك", Icon::Mask},      {"قلم", Icon::Pen}};
    int gx = x + w - 18;
    int gy = cy;
    for (int i = 0; i < 24; ++i) {
        int cellW = 112, cellH = 56;
        if (gx - cellW < x + 14) {
            gx = x + w - 18;
            gy += cellH;
        }
        p.fillRoundRect(gx - cellW, gy, cellW - 6, cellH - 8, 5, rgb(0x1a, 0x1e, 0x24));
        drawIcon(p, tools[i].icon, gx - cellW + 10, gy + 8, 24, kText);
        drawIcon(p, tools[i].icon, gx - cellW + 40, gy + 12, 16, kTextDim);
        p.text(tools[i].name, gx - cellW + 62, gy + 14, 11, kText);
        gx -= cellW;
    }
    gy += 58;

    // The palette itself, in the order it is used.
    p.textRight("الباليتة", x + w - 18, gy, 11, kTextDim, true);
    gy += 22;
    struct Swatch { const char* name; uint32_t col; };
    const Swatch sw[9] = {{"خلفية", theme().bg},      {"لوحة", theme().panel},
                          {"سطح", theme().panelAlt},  {"حدود", theme().border},
                          {"نص", theme().text},       {"نص باهت", theme().textDim},
                          {"نص خافت", theme().textOff}, {"تحديد", theme().accent},
                          {"مؤشر", theme().playhead}};
    int sx2 = x + w - 18;
    for (int i = 0; i < 9; ++i) {
        int sw2 = 92;
        p.fillRoundRect(sx2 - sw2, gy, sw2 - 6, 34, 5, sw[i].col);
        p.strokeRect(sx2 - sw2, gy, sw2 - 6, 34, kBorder, 1);
        int lum = (int)((sw[i].col >> 16) & 255) + (int)((sw[i].col >> 8) & 255) +
                  (int)(sw[i].col & 255);
        p.textCentered(sw[i].name, sx2 - sw2 / 2 - 3, gy + 12, 10,
                       lum > 380 ? rgb(0x14, 0x17, 0x1c) : kText);
        sx2 -= sw2;
    }
    gy += 44;
    p.textRight("كل الأيقونات مرسومة بالكود على شبكة 16 — مفيش صور ولا فونت أيقونات، "
                "والباليتة واحدة للبرنامج كله",
                x + w - 18, gy, 10, kTextDim);
}

void App::drawStatusBar(Painter& p, const Layout& L) {
    drawSectionEdge(p, 0, L.contentBottom, width_, 0, 5, 2);
    int y = height_ - L.statusH;
    p.fillRect(0, y, width_, L.statusH, kPanelAlt);
    p.hline(0, width_, y, kBorder);
    int clips = 0;
    for (const auto& tr : model_.tracks) clips += (int)tr.clips.size();

    // Right to left: project length, clips, playhead, then the last message.
    std::string right = "المدة " + timecode(model_.duration()) + "   ·   " +
                        std::to_string(clips) + " مقطع   ·   المؤشر " + timecode(currentTime());
    int rightW = p.textWidth(right, 11);
    p.textRight(right, width_ - 14, y + 8, 11, kTextDim);
    // The message on the left gets the space the numbers did not take.
    std::string left = p.fitText(exportStatus_.empty() ? "جاهز" : exportStatus_, 11,
                                 width_ - 28 - rightW - 20);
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
    // The tabs share the panel: they are sized to fit it, and the labels are
    // shortened if the language needs more room, so they never run together.
    int avail = L.leftW - 16;
    int size = 12, pad = 22;
    auto needed = [&](int sz, int pd) {
        int t = 0;
        for (int i = 0; i < 5; ++i) t += p.textWidth(names[i], sz, true) + pd + 4;
        return t;
    };
    if (needed(size, pad) > avail) { size = 11; pad = 12; }
    int share = (avail - 4 * 5) / 5;
    int x = L.leftW - 10;
    for (int i = 0; i < 5; ++i) {
        int w = std::min(share, p.textWidth(names[i], size, true) + pad);
        bool on = (activeTab_ == i);
        double dist = std::fabs(tabAnim_ - (double)i);
        if (dist < 1.0) {
            int fade = (int)std::lround((1.0 - dist) * 255);
            p.fillRect(x - w, y + 4, w, 30, kPanelAlt);
            p.fillRectAlpha(x - w, y + 32, w, 3, kAccent, fade);
        }
        p.textCentered(p.fitText(names[i], size, w - 6, on), x - w / 2, y + 12, size,
                       on ? kText : kTextDim, on);
        // The tab itself is the control: the same rectangle that is drawn is the
        // one that answers the click, so they cannot drift apart again.
        addHot(x - w, y + 4, w, 30, ActTabFirst + i, true);
        x -= w + 4;
    }
}

void App::drawToolsPanel(Painter& p, const Layout& L) {
    // The panel clips its own content: nothing it draws can spill into the
    // preview or the timeline.
    p.setClip(0, L.contentTop, L.leftW, L.contentBottom - L.contentTop);
    // Panel header: icon, title, hairline. Same on both side panels.
    p.fillRect(0, L.contentTop, L.leftW, 30, kPanelAlt);
    p.hline(0, L.leftW, L.contentTop + 29, kBorder);
    p.fillRoundRect(L.leftW - 26, L.contentTop + 9, 12, 12, 3, kAccent);
    drawSectionEdge(p, 0, L.contentTop, L.leftW, L.contentBottom - L.contentTop, 0, 0);
    // The tab strip names the panel, so the header carries the icon only: the
    // title beside it ran into the tabs once the Arabic face got wider.
    int x = 0, y = L.contentTop, w = L.leftW, h = L.contentBottom - L.contentTop;
    p.fillRect(x, y, w, h, kPanel);
    p.vline(w - 1, y, y + h, kBorder);

    int cy = y + 76;   // below the tab strip, which owns the top of the panel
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
        // The bin is the project's own files: what is on the timeline is in the
        // bin, and what is imported but not placed yet stays too.
        refreshMediaBin();
        p.fillRoundRect(12, cy, w - 24, 28, 6, rgb(0x2c, 0x4a, 0x38));
        drawIcon(p, Icon::Plus, 20, cy + 7, 14, rgb(0xa8, 0xe6, 0xc2));
        p.textRight("استيراد فيديو أو صوت", w - 30, cy + 7, 12, rgb(0xa8, 0xe6, 0xc2), true);
        addHot(12, cy, w - 24, 28, ActImportMedia, true);
        cy += 34;

        p.fillRoundRect(12, cy, w - 24, 26, 6,
                        mediaSearchFocus_ ? rgb(0x2e, 0x3a, 0x48) : kPanelAlt);
        p.textRight(mediaQuery_.empty() ? "بحث في المكتبة" : mediaQuery_, w - 22, cy + 6, 11,
                    mediaQuery_.empty() ? kTextOff : kText);
        addHot(12, cy, w - 24, 26, ActBinFocusSearch, true);
        cy += 32;

        binRows_.clear();
        int shown = 0;
        for (int i = 0; i < (int)mediaBin_.size(); ++i) {
            const MediaItem& m = mediaBin_[i];
            if (!mediaQuery_.empty() && m.name.find(mediaQuery_) == std::string::npos) continue;
            int rh = 48;
            if (cy + rh > L.contentBottom) break;
            bool sel = mediaSel_ == i;
            p.fillRoundRect(12, cy, w - 24, rh - 6, 6,
                            sel ? rgb(0x2e, 0x3a, 0x48) : kPanelAlt);
            int tw = 54, th = 30, tx = w - 76, ty = cy + 5;
            p.fillRect(tx, ty, tw, th, rgb(0x12, 0x15, 0x19));
            const std::vector<Thumb>* strip = nullptr;
            for (const auto& tr : model_.tracks) {
                for (const auto& c : tr.clips)
                    if (c.srcPath == m.path && c.type != ClipType::Text) {
                        strip = &thumbStripFor(c);
                        break;
                    }
                if (strip) break;
            }
            if (strip && !strip->empty()) {
                const Thumb& th0 = strip->front();
                p.drawImageFit(th0.px.data(), th0.w, th0.h, tx + 1, ty + 1, tw - 2, th - 2);
            } else {
                Icon ki = m.kind == 1 ? Icon::ItemAudio : m.kind == 2 ? Icon::ItemImage
                        : m.kind == 3 ? Icon::ItemText : Icon::ItemVideo;
                drawIcon(p, ki, tx + tw / 2 - 8, ty + th / 2 - 8, 16, kTextDim);
            }
            p.fillRoundRect(tx + tw - 12, ty + th - 12, 11, 11, 2, goby::itemColor(m.kind));
            p.textRight(m.name, w - 86, cy + 5, 11,
                        m.missing ? rgb(0xe0, 0x9a, 0x9a) : kText, true);
            char hint[64];
            if (m.kind == 3) snprintf(hint, sizeof hint, "نص");
            else if (m.kind == 2) snprintf(hint, sizeof hint, "صورة");
            else snprintf(hint, sizeof hint, "%02d:%05.2f", (int)(m.duration / 60), m.duration - (int)(m.duration / 60) * 60);
            p.textRight(hint, w - 86, cy + 24, 10, kTextDim);
            p.text(std::to_string(m.uses) + "×", 18, cy + 24, 10,
                   m.uses > 0 ? kTextDim : kTextOff);
            if (m.missing) p.fillEllipse(24, cy + 10, 3, 3, rgb(0xe0, 0x9a, 0x9a));
            binRows_.push_back(BinRow{12, cy, w - 24, rh - 6, i});
            cy += rh;
            ++shown;
        }
        if (shown == 0) {
            p.textRight(mediaQuery_.empty() ? "المكتبة فاضية — استورد ملف" : "مفيش نتيجة",
                        w - 22, cy + 6, 11, kTextOff);
            cy += 26;
        }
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
    section(T(Str::SectionMotionPresets));
    for (int i = 0; i < 3; ++i) {
        char lbl[64];
        snprintf(lbl, sizeof lbl, "قالب %d  ·  حفظ (%d كيفريم)", i + 1, (int)animPresets_[i].size());
        row(lbl, "", ActAnimPresetSaveFirst + i, hasSel, kAccent);
    }
    for (int i = 0; i < 3; ++i) {
        char lbl[64];
        snprintf(lbl, sizeof lbl, "تطبيق قالب %d", i + 1);
        row(lbl, "", ActAnimPresetApplyFirst + i, hasSel && !animPresets_[i].empty(),
            animPresets_[i].empty() ? kTextDim : kText);
    }
    section(T(Str::SectionSpeedCurve));
    row("إضافة كيفريم سرعة عند المؤشر", "", ActSpeedKeyAdd, hasSel, kAccent);
    row("مسح منحنى السرعة", "", ActSpeedKeyClear, hasSel, kTextDim);
    section(T(Str::SectionCalloutShape));
    static const char* shapeNames[6] = {"بدون شكل", "كارت", "فقاعة كلام", "سهم", "بيدج", "شريط"};
    for (int i = 0; i < 6; ++i) row(shapeNames[i], "", ActCalloutShapeFirst + i, hasSel, kAccent);
    section(T(Str::SectionTextStyles));
    static const char* styleNames[8] = {"كابشن أبيض", "كابشن أصفر", "كارت أسود", "عنوان كبير",
                                        "كريديت", "كاريوكي", "آلة كاتبة", "تظليل أخضر"};
    for (int i = 0; i < 8; ++i) row(styleNames[i], "", ActTextStyleFirst + i, hasSel, kText);
    }

    if (activeTab_ == 2) {
    section(T(Str::SectionTransitions));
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
        // The studio list is the tool registry: a tool that registers itself
        // appears here with no change to the editor.
        section(T(Str::TabStudio));
        ToolRegistry& reg = ToolRegistry::instance();
        for (int i = 0; i < reg.count() && i < 8; ++i) {
            ToolModule* mod = reg.get(i);
            const char* name = mod ? (std::string(languageCode()) == "en" ? mod->nameEn() : mod->nameAr())
                                   : reg.idAt(i);
            row(name, mod && mod->isOpen() ? "•" : "", ActToolModuleFirst + i, true,
                mod && mod->isOpen() ? kGreen : kText);
        }
        if (openToolModule_ >= 0) {
            row(T(Str::CloseTool), "", ActToolModuleClose, true, kTextDim);
        }
        section("التصدير");
        row(T(Str::ExportWav), "", ActExportWav, true, kGreen);
        row(T(Str::ExportAss), "", ActExportAss, true, kGreen);
    }
}

void App::drawPreview(Painter& p, const Layout& L) {
    int x = L.previewX, y = L.previewY, w = L.previewW, h = L.previewH;
    const bool full = previewFull_;
    p.fillRect(x, y, w, h, kBg);
    if (full) {
        // Full screen: the frame on the canvas surface, nothing around it.
        int vx0 = x, vy0 = y, vw0 = w, vh0 = h;
        p.fillRect(vx0, vy0, vw0, vh0, theme().previewBg);
        if (model_.canvasBg == 1) p.fillRect(vx0, vy0, vw0, vh0, rgb(0x4a, 0x4e, 0x54));
        else if (model_.canvasBg == 2) p.fillRect(vx0, vy0, vw0, vh0, rgb(0xe6, 0xe6, 0xe6));
        double aspect0 = (double)std::max(16, model_.projectWidth) /
                         (double)std::max(16, model_.projectHeight);
        int ow0 = vw0, oh0 = (int)((double)vw0 / aspect0);
        if (oh0 > vh0) { oh0 = vh0; ow0 = (int)((double)vh0 * aspect0); }
        int fitW0 = ow0, fitH0 = oh0;
        ow0 = std::max(8, (int)std::lround(fitW0 * previewZoom_));
        oh0 = std::max(8, (int)std::lround(fitH0 * previewZoom_));
        int ox0 = vx0 + (vw0 - ow0) / 2 + (int)std::lround(previewPanX_);
        int oy0 = vy0 + (vh0 - oh0) / 2 + (int)std::lround(previewPanY_);
        previewFrame_[0] = ox0;
        previewFrame_[1] = oy0;
        previewFrame_[2] = ow0;
        previewFrame_[3] = oh0;
        previewBuf_.assign((size_t)fitW0 * fitH0, 0xff000000u);
        Painter pp(previewBuf_.data(), fitW0, fitH0);
        pp.setFont(p.font());
        pp.setShaper(&shaper_);
        comp_.render(model_, currentTime(), pp, fitW0, fitH0, 30.0);
        p.setClip(vx0, vy0, vw0, vh0);
        p.drawImageFit(previewBuf_.data(), fitW0, fitH0, ox0, oy0, ow0, oh0);
        p.clearClip();
        return;
    }
    p.fillRect(x, y, w, 30, kPanelAlt);
    p.hline(x, x + w, y + 29, kBorder);
    drawSectionEdge(p, x, y, w, h, 1, 2);
    p.textRight("المعاينة", x + w - 14, y + 8, 12,
                style_ ? goby::sectionColor(1) : kText, true);
    // The timecode reads large in the panel's own corner: the one number the
    // eye goes back to while scrubbing, in a single accent colour.
    {
        char tc[32];
        double tNow = currentTime();
        int hh = (int)(tNow / 3600.0);
        int mm = (int)((tNow - hh * 3600.0) / 60.0);
        int ss = (int)(tNow - hh * 3600.0 - mm * 60.0);
        int ff = (int)((tNow - std::floor(tNow)) * 30.0 + 0.5);
        snprintf(tc, sizeof tc, "%02d:%02d:%02d:%02d", hh, mm, ss, ff);
        int tw = p.textWidth(tc, 18, true);
        p.fillRect(x + 10, y + 3, tw + 16, 24, kPanelAlt);
        p.text(tc, x + 18, y + 5, 18, kAccent, true);
    }
    p.fillRoundRect(x + 12, y + 9, 12, 12, 3, kAccent);
    y += 30;
    h -= 30;
    p.vline(x, y - 30, y + h, kBorder);
    p.vline(x + w - 1, y - 30, y + h, kBorder);

    // ---- the canvas toolbar: the tools that act on the picture, in one row
    // above it. Every button here changes real state; nothing is decorative.
    canvasBtn_.clear();
    int barH = 30;
    {
        struct ChipSpec { int id; std::string label; bool on; int minW; int gapBefore; };
        char zl[16];
        snprintf(zl, sizeof zl, "%.0f%%", previewZoom_ * 100.0);
        std::vector<ChipSpec> specs = {
            {1, "تحديد", canvasTool_ == 0, 52, 0},
            {2, "تحريك", canvasTool_ == 1, 52, 0},
            {8, "قص", canvasTool_ == 2, 44, 0},
            {9, "منظور", canvasTool_ == 3, 58, 0},
            {10, "إعدادات المعاينة ▾", canvasDrop_ == 0, 132, 0},
            {11, "إضاءة", !model_.lights.empty() && model_.lights[0].enabled, 52, 0},
            {3, "-", false, 26, 10},
            {4, zl, false, 54, 0},
            {5, "+", false, 26, 0},
            {6, "ملاءمة", false, 58, 0},
            {7, "1:1", false, 44, 0},
        };
        // The row wraps inside the panel instead of running out of it. At a
        // narrow window the zoom buttons drop to a second row and the picture
        // starts below them; nothing is ever drawn outside the panel.
        int availW = w - 28;
        int rows = 1, runW = 0;
        for (const auto& sp : specs) {
            int cw = std::max(sp.minW, p.textWidth(sp.label, 12, true) + 20);
            int add = (runW == 0 ? cw : cw + 6 + sp.gapBefore);
            if (runW > 0 && runW + add > availW) { ++rows; runW = cw; }
            else runW += add;
        }
        barH = rows * 26 + 4;
        p.fillRect(x + 1, y, w - 2, barH, kPanelAlt);
        p.hline(x, x + w, y + barH, kBorder);
        int ty2 = y + 4, tx2 = x + 14;
        auto chip = [&](int id, const std::string& label, bool on, int minW, int gapBefore) {
            int cw = std::max(minW, p.textWidth(label, 12, true) + 20);
            if (tx2 > x + 14 && tx2 + gapBefore + cw > x + w - 14) {
                tx2 = x + 14;
                ty2 += 26;
            } else {
                tx2 += gapBefore;
            }
            bool hover = mouseX_ >= tx2 && mouseX_ < tx2 + cw && mouseY_ >= ty2 &&
                         mouseY_ < ty2 + 22;
            p.fillRoundRect(tx2, ty2, cw, 22, 5,
                            on ? kAccent : (hover ? rgb(0x3a, 0x40, 0x48) : rgb(0x2c, 0x31, 0x37)));
            p.textCentered(label, tx2 + cw / 2, ty2 + 4, 12, on ? rgb(0x0d, 0x10, 0x14) : kText,
                           true);
            canvasBtn_.push_back({id, tx2, ty2, cw, 22});
            tx2 += cw + 6;
        };
        for (const auto& sp : specs) chip(sp.id, sp.label, sp.on, sp.minW, sp.gapBefore);
        // The list hangs under its own chip, inside the panel, and is drawn at
        // the very end of the preview so the picture can never paint over it.
        canvasDropRect_[0] = 0;
        if (canvasDrop_ == 0) {
            for (const auto& b : canvasBtn_) {
                if (b.id != 10) continue;
                int ow2 = std::max(132, b.w);
                int ox2 = b.x + b.w - ow2;
                ox2 = std::max(x + 4, std::min(ox2, x + w - ow2 - 4));
                canvasDropRect_[0] = ox2;
                canvasDropRect_[1] = b.y + b.h + 2;
                canvasDropRect_[2] = ow2;
                canvasDropRect_[3] = 24 * 5 + 6;
                break;
            }
        }
    }
    y += barH;
    h -= barH;

    int pad = 22;
    int vx = x + pad, vy = y + pad, vw = w - 2 * pad, vh = h - 2 * pad;
    // The canvas background is the surface the frame sits on. It belongs to the
    // view, so it is never part of the export: three surfaces to judge an edge
    // against, the theme's own dark, a mid grey, and a light grey.
    if (model_.canvasBg == 1) p.fillRect(vx, vy, vw, vh, rgb(0x4a, 0x4e, 0x54));
    else if (model_.canvasBg == 2) p.fillRect(vx, vy, vw, vh, rgb(0xe6, 0xe6, 0xe6));
    else p.fillRect(vx, vy, vw, vh, theme().previewBg);
    // Everything drawn inside the picture stays inside it, whatever the zoom.
    p.setClip(vx, vy, vw, vh);

    // The preview is the same compositor the exporter runs, so transitions,
    // camera moves and layer transforms look the same in the file.
    {
        double aspect = (double)std::max(16, model_.projectWidth) /
                        (double)std::max(16, model_.projectHeight);
        int ow = vw, oh = (int)((double)vw / aspect);
        if (oh > vh) { oh = vh; ow = (int)((double)vh * aspect); }
        // Fit is the 100% view; the zoom scales the frame on screen around the
        // centre and the pan slides it. Neither changes what is rendered.
        int fitW = ow, fitH = oh;
        ow = std::max(8, (int)std::lround(fitW * previewZoom_));
        oh = std::max(8, (int)std::lround(fitH * previewZoom_));
        int ox = vx + (vw - ow) / 2 + (int)std::lround(previewPanX_);
        int oy = vy + (vh - oh) / 2 + (int)std::lround(previewPanY_);
        if (ow > 0 && oh > 0) {
            previewFrame_[0] = ox; previewFrame_[1] = oy; previewFrame_[2] = ow; previewFrame_[3] = oh;
            // The frame is always composed at the fitted size; the zoom only
            // decides how big it is shown. Zooming the view can never change the
            // resolution of what gets exported.
            previewBuf_.assign((size_t)fitW * fitH, 0xff000000u);
            Painter pp(previewBuf_.data(), fitW, fitH);
            pp.setFont(p.font());
            pp.setShaper(&shaper_);
            comp_.render(model_, currentTime(), pp, fitW, fitH, 30.0);
            p.drawImageFit(previewBuf_.data(), fitW, fitH, ox, oy, ow, oh);
            // The transform overlay: the box, its eight handles and the rotation
            // arm, drawn on the picture it belongs to.
            // Canvas guides: thirds, grid and the safe areas. They belong to the
            // view, so they never reach the export.
            // The canvas light shows itself on the picture: the thing you drag
            // to put the light where you want it.
            if (!model_.lights.empty() && model_.lights[0].enabled) {
                const auto& Lg = model_.lights[0];
                int gx = ox + (int)std::lround(Lg.x * ow);
                int gy = oy + (int)std::lround(Lg.y * oh);
                uint32_t ink = rgb((Lg.color >> 16) & 255, (Lg.color >> 8) & 255, Lg.color & 255);
                p.fillEllipse(gx, gy, 7, 7, ink);
                p.fillEllipse(gx, gy, 3, 3, rgb(0xff, 0xff, 0xff));
                for (int i = 0; i < 8; ++i) {
                    double a = 3.14159265358979 * 2.0 * i / 8.0;
                    for (int r = 10; r < 17; ++r) {
                        int rx = gx + (int)std::lround(std::cos(a) * r);
                        int ry = gy + (int)std::lround(std::sin(a) * r);
                        p.fillRect(rx, ry, 2, 2, ink);
                    }
                }
            }
            if (thirds_) {
                for (int i = 1; i <= 2; ++i) {
                    int gx = ox + ow * i / 3, gy = oy + oh * i / 3;
                    p.vline(gx, oy, oy + oh, rgb(0x70, 0x78, 0x84));
                    p.hline(ox, ox + ow, gy, rgb(0x70, 0x78, 0x84));
                }
            }
            if (grid_) {
                for (int i = 1; i < 8; ++i) {
                    int gx = ox + ow * i / 8, gy = oy + oh * i / 8;
                    p.vline(gx, oy, oy + oh, rgb(0x3c, 0x42, 0x4a));
                    p.hline(ox, ox + ow, gy, rgb(0x3c, 0x42, 0x4a));
                }
            }
            if (canvasTool_ == 0 || canvasTool_ == 2 || canvasTool_ == 3)
                drawTransformOverlay(p);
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
            // The mask's outline, so it can be seen and dragged: the shape it
            // really is, at the moment the playhead is on.
            {
                Clip* sel = selectedClip();
                if (sel && sel->mask.active()) {
                    MaskKey mk = maskAt(sel->mask, currentTime() - sel->start);
                    auto px = [&](double fx, double fy) {
                        double dx = fx - mk.x, dy = fy - mk.y;
                        double ang = mk.rotation * 3.14159265358979 / 180.0;
                        double ca = std::cos(ang), sa = std::sin(ang);
                        double rx = (dx * ca - dy * sa) * mk.scale;
                        double ry2 = (dx * sa + dy * ca) * mk.scale;
                        return std::make_pair(ox + (int)std::lround((mk.x + rx) * ow),
                                              oy + (int)std::lround((mk.y + ry2) * oh));
                    };
                    uint32_t ink = rgb(0xf0, 0xc0, 0x60);
                    if (sel->mask.shape == MaskShape::Rect) {
                        auto p0 = px(sel->mask.x, sel->mask.y);
                        auto p1 = px(sel->mask.x + sel->mask.w, sel->mask.y + sel->mask.h);
                        p.strokeRect(std::min(p0.first, p1.first), std::min(p0.second, p1.second),
                                     std::abs(p1.first - p0.first), std::abs(p1.second - p0.second), ink);
                    } else if (sel->mask.shape == MaskShape::Ellipse) {
                        double cx0 = sel->mask.x + sel->mask.w * 0.5;
                        double cy0 = sel->mask.y + sel->mask.h * 0.5;
                        int steps = 48, prevX = 0, prevY = 0;
                        for (int i = 0; i <= steps; ++i) {
                            double a = 3.14159265358979 * 2.0 * i / steps;
                            auto pt = px(cx0 + std::cos(a) * sel->mask.w * 0.5,
                                         cy0 + std::sin(a) * sel->mask.h * 0.5);
                            if (i > 0) {
                                int dxp = pt.first - prevX, dyp = pt.second - prevY;
                                int n = std::max(1, std::max(std::abs(dxp), std::abs(dyp)));
                                for (int k = 1; k <= n; ++k)
                                    p.fillRect(prevX + dxp * k / n, prevY + dyp * k / n, 1, 1, ink);
                            }
                            prevX = pt.first;
                            prevY = pt.second;
                        }
                    } else if (sel->mask.shape == MaskShape::Polygon && sel->mask.points.size() >= 3) {
                        for (size_t i = 0; i < sel->mask.points.size(); ++i) {
                            auto a2 = px(sel->mask.points[i].x, sel->mask.points[i].y);
                            auto b2 = px(sel->mask.points[(i + 1) % sel->mask.points.size()].x,
                                         sel->mask.points[(i + 1) % sel->mask.points.size()].y);
                            int dxp = b2.first - a2.first, dyp = b2.second - a2.second;
                            int n = std::max(1, std::max(std::abs(dxp), std::abs(dyp)));
                            for (int k = 0; k <= n; ++k)
                                p.fillRect(a2.first + dxp * k / n, a2.second + dyp * k / n, 1, 1, ink);
                        }
                    }
                    // The handle: the centre of the shape.
                    auto cc = px(sel->mask.x + sel->mask.w * 0.5, sel->mask.y + sel->mask.h * 0.5);
                    p.fillEllipse(cc.first, cc.second, 3, 3, ink);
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
    // ---- the canvas options list, over the picture it acts on --------------
    if (canvasDrop_ == 0 && canvasDropRect_[0] > 0) {
        p.clearClip();
        int ox2 = canvasDropRect_[0], oy = canvasDropRect_[1];
        int ow2 = canvasDropRect_[2];
        p.fillRect(ox2, oy, ow2, canvasDropRect_[3], rgb(0x1e, 0x22, 0x27));
        struct Opt { const char* label; int id; bool on; };
        Opt opts[5] = {{"خطوط الأثلاث", 20, thirds_},
                       {"شبكة", 21, grid_},
                       {"مناطق الأمان", 22, safeAreas_},
                       {"خلفية الكانفس", 23, model_.canvasBg != 0},
                       {"مقاس المشروع", 24, false}};
        for (const auto& o : opts) {
            p.fillRect(ox2 + 2, oy + 3, ow2 - 4, 20,
                       o.on ? rgb(0x2c, 0x4a, 0x38) : rgb(0x26, 0x2b, 0x31));
            p.textRight(std::string(o.on ? "✓ " : "") + o.label, ox2 + ow2 - 8, oy + 6, 11,
                        o.on ? rgb(0xa8, 0xe6, 0xc2) : kText);
            canvasBtn_.push_back({o.id, ox2, oy, ow2, 22});
            oy += 24;
        }
        p.strokeRect(ox2, canvasDropRect_[1], ow2, canvasDropRect_[3], kBorder);
    }
}

namespace {
double sliderValueFromDragImpl(double startValue, double lo, double hi, double step, int dx,
                               bool fine) {
    double span = hi - lo;
    double perPixel = span / 140.0;   // the full range over about 140 px of drag
    double want = startValue + (double)dx * perPixel * (fine ? 0.1 : 1.0);
    if (step > 0.0) want = std::round(want / step) * step;
    return std::max(lo, std::min(hi, want));
}
} // namespace

double sliderValueFromDrag(double startValue, double lo, double hi, double step, int dx,
                           bool fine) {
    return sliderValueFromDragImpl(startValue, lo, hi, step, dx, fine);
}

// ---------------------------------------------------- the shared numeric control
// One widget for every number in the app: a track with a fill, drag to scrub,
// Shift for a finer step, click the field to type an exact value, double-click
// to go back to the value the clip had when it was selected.

bool App::getParam(int id, double* value, double* lo, double* hi, double* step) const {
    // The canvas light's rows are the frame's, not a clip's: they answer even
    // when nothing is selected.
    if (id == (int)NumParam::LightIntensity || id == (int)NumParam::LightRadius ||
        id == (int)NumParam::LightSoftness) {
        LightSource L;
        if (!model_.lights.empty()) L = model_.lights[0];
        if (id == (int)NumParam::LightIntensity) {
            *value = L.intensity; *lo = 0.0; *hi = 2.0; *step = 0.02;
        } else if (id == (int)NumParam::LightRadius) {
            *value = L.radius; *lo = 0.05; *hi = 2.0; *step = 0.02;
        } else {
            *value = L.softness; *lo = 0.0; *hi = 1.0; *step = 0.02;
        }
        return true;
    }
    Clip* c = const_cast<App*>(this)->selectedClip();
    if (!c) return false;
    switch (id) {
        case (int)NumParam::Start: *value = c->start; *lo = 0; *hi = std::max(30.0, model_.duration()); *step = 0.05; return true;
        case (int)NumParam::Duration: *value = c->duration; *lo = 0.1; *hi = 600; *step = 0.05; return true;
        case (int)NumParam::InPoint: *value = c->inPoint; *lo = 0; *hi = 600; *step = 0.05; return true;
        case (int)NumParam::Scale: *value = c->scale; *lo = 0.05; *hi = 4.0; *step = 0.01; return true;
        case (int)NumParam::Opacity: *value = c->opacity; *lo = 0.0; *hi = 1.0; *step = 0.01; return true;
        case (int)NumParam::MotionBlur: *value = c->motionBlur; *lo = 0.0; *hi = 1.0; *step = 0.01; return true;
        case (int)NumParam::Glow: *value = c->glow; *lo = 0.0; *hi = 1.0; *step = 0.01; return true;
        case (int)NumParam::Rotation: *value = c->rotation; *lo = -180; *hi = 180; *step = 1.0; return true;
        case (int)NumParam::Speed: *value = c->speed; *lo = 0.25; *hi = 4.0; *step = 0.05; return true;
        case (int)NumParam::TextSize: *value = c->text.sizePx; *lo = 8; *hi = 400; *step = 1.0; return true;
        case (int)NumParam::Exposure: *value = c->grade.exposure; *lo = -2; *hi = 2; *step = 0.01; return true;
        case (int)NumParam::Contrast: *value = c->grade.contrast; *lo = -1; *hi = 1; *step = 0.01; return true;
        case (int)NumParam::Saturation: *value = c->grade.saturation; *lo = -1; *hi = 1; *step = 0.01; return true;
        case (int)NumParam::Temperature: *value = c->grade.temperature; *lo = -1; *hi = 1; *step = 0.01; return true;
        case (int)NumParam::Gamma: *value = c->grade.gamma; *lo = 0.4; *hi = 2.5; *step = 0.01; return true;
        case (int)NumParam::Lift: *value = c->grade.lift; *lo = -1; *hi = 1; *step = 0.01; return true;
        case (int)NumParam::Gain: *value = c->grade.gain; *lo = 0.2; *hi = 2.0; *step = 0.01; return true;
        case (int)NumParam::AudioGain: *value = c->audioGain; *lo = 0; *hi = 2; *step = 0.01; return true;
        case (int)NumParam::Pan: *value = c->pan; *lo = -1; *hi = 1; *step = 0.01; return true;
        case (int)NumParam::FadeIn: *value = c->fadeIn; *lo = 0; *hi = 10; *step = 0.05; return true;
        case (int)NumParam::FadeOut: *value = c->fadeOut; *lo = 0; *hi = 10; *step = 0.05; return true;
        case (int)NumParam::MaskFeather: *value = c->mask.feather; *lo = 0; *hi = 0.3; *step = 0.005; return true;
        case (int)NumParam::MaskOpacity: *value = c->mask.opacity; *lo = 0; *hi = 1; *step = 0.01; return true;
        case (int)NumParam::MaskDimTo: *value = c->mask.dimTo; *lo = 0; *hi = 1; *step = 0.01; return true;
        case (int)NumParam::KeySpill: *value = c->grade.keySpill; *lo = 0; *hi = 1; *step = 0.02; return true;
        case (int)NumParam::KeySoftness: *value = c->grade.keySoftness; *lo = 0.01; *hi = 0.6; *step = 0.01; return true;
        case (int)NumParam::MaskGrow: *value = c->mask.grow; *lo = -0.08; *hi = 0.08; *step = 0.002; return true;
        case (int)NumParam::KeyGrow: *value = c->grade.keyGrow; *lo = -0.4; *hi = 0.4; *step = 0.02; return true;
        case (int)NumParam::KeySpillRange: *value = c->grade.keySpillRange; *lo = 0.1; *hi = 3.1; *step = 0.05; return true;
        case (int)NumParam::KeyErode: *value = c->grade.keyErode; *lo = 0; *hi = 4; *step = 1; return true;
        case (int)NumParam::KeyDespillEdge: *value = c->grade.keyDespillEdge; *lo = 0; *hi = 1; *step = 0.05; return true;
        case (int)NumParam::KeyDespillWidth: *value = c->grade.keyDespillWidth; *lo = 0; *hi = 3; *step = 1; return true;
        case (int)NumParam::SkinFix: *value = c->grade.skinFix; *lo = 0; *hi = 1; *step = 0.05; return true;
        case (int)NumParam::Tint: *value = c->grade.tint; *lo = -1; *hi = 1; *step = 0.02; return true;
        case (int)NumParam::Highlights: *value = c->grade.highlights; *lo = -1; *hi = 1; *step = 0.02; return true;
        case (int)NumParam::Shadows: *value = c->grade.shadows; *lo = -1; *hi = 1; *step = 0.02; return true;
        case (int)NumParam::GroupOpacity: {
            const GroupFx* fx = c->group != 0 ? model_.findFx(c->group) : nullptr;
            *value = fx ? fx->opacity : 1.0;
            *lo = 0; *hi = 1; *step = 0.01;
            return true;
        }
        default: return false;
    }
}

void App::setParam(int id, double v) {
    if (id == (int)NumParam::LightIntensity || id == (int)NumParam::LightRadius ||
        id == (int)NumParam::LightSoftness) {
        if (model_.lights.empty()) model_.lights.push_back(LightSource{});
        if (id == (int)NumParam::LightIntensity)
            model_.lights[0].intensity = std::max(0.0, std::min(2.0, v));
        else if (id == (int)NumParam::LightRadius)
            model_.lights[0].radius = std::max(0.05, std::min(2.0, v));
        else
            model_.lights[0].softness = std::max(0.0, std::min(1.0, v));
        model_.lights[0].enabled = true;
        dirty_ = true;
        return;
    }
    Clip* c = selectedClip();
    if (!c) return;
    switch (id) {
        case (int)NumParam::Start: c->start = std::max(0.0, v); break;
        case (int)NumParam::Duration: c->duration = std::max(0.1, v); break;
        case (int)NumParam::InPoint: c->inPoint = std::max(0.0, v); break;
        case (int)NumParam::Scale: c->scale = std::max(0.05, v); break;
        case (int)NumParam::Opacity: c->opacity = std::max(0.0, std::min(1.0, v)); break;
        case (int)NumParam::MotionBlur: c->motionBlur = std::max(0.0, std::min(1.0, v)); break;
        case (int)NumParam::Glow: c->glow = std::max(0.0, std::min(1.0, v)); break;
        case (int)NumParam::Rotation: c->rotation = std::max(-180.0, std::min(180.0, v)); break;
        case (int)NumParam::Speed: c->speed = std::max(0.25, std::min(4.0, v)); break;
        case (int)NumParam::TextSize: c->text.sizePx = (int)std::lround(std::max(8.0, std::min(400.0, v))); break;
        case (int)NumParam::Exposure: c->grade.exposure = std::max(-2.0, std::min(2.0, v)); break;
        case (int)NumParam::Contrast: c->grade.contrast = std::max(-1.0, std::min(1.0, v)); break;
        case (int)NumParam::Saturation: c->grade.saturation = std::max(-1.0, std::min(1.0, v)); break;
        case (int)NumParam::Temperature: c->grade.temperature = std::max(-1.0, std::min(1.0, v)); break;
        case (int)NumParam::Gamma: c->grade.gamma = std::max(0.4, std::min(2.5, v)); break;
        case (int)NumParam::Lift: c->grade.lift = std::max(-1.0, std::min(1.0, v)); break;
        case (int)NumParam::Gain: c->grade.gain = std::max(0.2, std::min(2.0, v)); break;
        case (int)NumParam::AudioGain: c->audioGain = std::max(0.0, std::min(2.0, v)); break;
        case (int)NumParam::Pan: c->pan = std::max(-1.0, std::min(1.0, v)); break;
        case (int)NumParam::FadeIn: c->fadeIn = std::max(0.0, v); break;
        case (int)NumParam::FadeOut: c->fadeOut = std::max(0.0, v); break;
        case (int)NumParam::GroupOpacity:
            if (c->group != 0) model_.fxFor(c->group).opacity = std::max(0.0, std::min(1.0, v));
            break;
        case (int)NumParam::MaskFeather: c->mask.feather = std::max(0.0, std::min(0.3, v)); break;
        case (int)NumParam::MaskOpacity: c->mask.opacity = std::max(0.0, std::min(1.0, v)); break;
        case (int)NumParam::MaskDimTo: c->mask.dimTo = std::max(0.0, std::min(1.0, v)); break;
        case (int)NumParam::KeySpill: c->grade.keySpill = std::max(0.0, std::min(1.0, v)); break;
        case (int)NumParam::KeySoftness: c->grade.keySoftness = std::max(0.01, std::min(0.6, v)); break;
        case (int)NumParam::MaskGrow: c->mask.grow = std::max(-0.08, std::min(0.08, v)); break;
        case (int)NumParam::KeyGrow: c->grade.keyGrow = std::max(-0.4, std::min(0.4, v)); break;
        case (int)NumParam::KeySpillRange: c->grade.keySpillRange = std::max(0.1, std::min(3.1, v)); break;
        case (int)NumParam::KeyErode: c->grade.keyErode = std::max(0.0, std::min(4.0, v)); break;
        case (int)NumParam::KeyDespillEdge: c->grade.keyDespillEdge = std::max(0.0, std::min(1.0, v)); break;
        case (int)NumParam::KeyDespillWidth: c->grade.keyDespillWidth = std::max(0.0, std::min(3.0, v)); break;
        case (int)NumParam::SkinFix: c->grade.skinFix = std::max(0.0, std::min(1.0, v)); break;
        case (int)NumParam::Tint: c->grade.tint = std::max(-1.0, std::min(1.0, v)); break;
        case (int)NumParam::Highlights: c->grade.highlights = std::max(-1.0, std::min(1.0, v)); break;
        case (int)NumParam::Shadows: c->grade.shadows = std::max(-1.0, std::min(1.0, v)); break;
        default: break;
    }
    dirty_ = true;
}

// The value a clip was selected with: double-clicking a slider returns to it.
double App::originalParam(int id) const {
    if (id == (int)NumParam::LightIntensity) return 1.0;
    if (id == (int)NumParam::LightRadius) return 0.75;
    if (id == (int)NumParam::LightSoftness) return 0.5;
    if (undo_.empty()) return 0.0;
    const TimelineModel& before = undo_.back();
    if (selTrack_ < 0 || selTrack_ >= (int)before.tracks.size()) return 0.0;
    if (selClip_ < 0 || selClip_ >= (int)before.tracks[selTrack_].clips.size()) return 0.0;
    const Clip& c = before.tracks[selTrack_].clips[selClip_];
    switch (id) {
        case (int)NumParam::Start: return c.start;
        case (int)NumParam::Duration: return c.duration;
        case (int)NumParam::InPoint: return c.inPoint;
        case (int)NumParam::Scale: return c.scale;
        case (int)NumParam::Opacity: return c.opacity;
        case (int)NumParam::MotionBlur: return c.motionBlur;
        case (int)NumParam::Glow: return c.glow;
        case (int)NumParam::Rotation: return c.rotation;
        case (int)NumParam::Speed: return c.speed;
        case (int)NumParam::TextSize: return (double)c.text.sizePx;
        case (int)NumParam::Exposure: return c.grade.exposure;
        case (int)NumParam::Contrast: return c.grade.contrast;
        case (int)NumParam::Saturation: return c.grade.saturation;
        case (int)NumParam::Temperature: return c.grade.temperature;
        case (int)NumParam::Gamma: return c.grade.gamma;
        case (int)NumParam::Lift: return c.grade.lift;
        case (int)NumParam::Gain: return c.grade.gain;
        case (int)NumParam::AudioGain: return c.audioGain;
        case (int)NumParam::Pan: return c.pan;
        case (int)NumParam::FadeIn: return c.fadeIn;
        case (int)NumParam::FadeOut: return c.fadeOut;
        default: return 0.0;
    }
}

void App::drawSlider(Painter& p, int x, int y, int w, const std::string& label, int id, bool enabled) {
    double v = 0.0, lo = 0.0, hi = 1.0, step = 0.01;
    bool ok = enabled && getParam(id, &v, &lo, &hi, &step);
    int rowH = 26;
    p.textRight(label, x + w - 12, y + 6, 11, ok ? kTextDim : kTextOff);

    // The value field on the left: click it to type an exact number.
    int fieldW = 52;
    int fx = x + 12;
    bool typing = typingParam_ == id;
    p.fillRoundRect(fx, y + 2, fieldW, rowH - 6, 4, typing ? rgb(0x2f, 0x3a, 0x48) : kPanelAlt);
    if (typing) p.strokeRect(fx, y + 2, fieldW, rowH - 6, kAccent);
    std::string shown = typing ? typingBuf_ : [&] {
        char buf[32];
        if (std::fabs(step - std::round(step)) < 1e-9) snprintf(buf, sizeof buf, "%.0f", v);
        else snprintf(buf, sizeof buf, "%.2f", v);
        return std::string(buf);
    }();
    p.textCentered(shown + (typing ? "|" : ""), fx + fieldW / 2, y + 6, 11, ok ? kText : kTextOff);

    // The track: fill from the left to the value, stopping before the label so
    // the two never share pixels.
    int labelW = p.textWidth(label, 11) + 10;
    int tx = fx + fieldW + 8;
    int tw = x + w - 12 - labelW - tx;
    if (tw < 20) tw = 20;
    int ty = y + rowH / 2 - 2;
    p.fillRect(tx, ty, tw, 4, rgb(0x2b, 0x30, 0x38));
    if (ok && hi > lo) {
        double f = std::max(0.0, std::min(1.0, (v - lo) / (hi - lo)));
        p.fillRect(tx, ty, (int)(tw * f), 4, kAccent);
        p.fillEllipse(tx + (int)(tw * f), ty + 2, 4, 4, rgb(0xe8, 0xef, 0xf7));
    }
    if (ok) {
        SliderHot h;
        h.x = tx;
        h.y = y;
        h.w = tw;
        h.h = rowH;
        h.param = id;
        h.fieldX = fx;
        h.fieldW = fieldW;
        sliders_.push_back(h);
    }
}

// The preset library: one panel, a row of groups, a search box and the presets
// themselves. The presets are read from a data file, so the list can grow
// without a build.
void App::ensurePresets() {
    if (presetsLoaded_) return;
    presetsLoaded_ = true;
    std::string err;
    if (!loadPresets("presets/presets.txt", presets_, &err))
        loadPresets(executableDir() + "presets/presets.txt", presets_, &err);
}

void App::applyPreset(const Preset& preset) {
    pushUndo();
    if (preset.group == "light") {
        if (model_.lights.empty()) model_.lights.push_back(LightSource{});
        applyLightPreset(preset, model_.lights[0]);
    } else if (preset.group == "colour") {
        if (Clip* c = selectedClip()) {
            if (preset.has("brightness")) c->grade.exposure = preset.get("brightness", 0.0) / 50.0;
            if (preset.has("contrast")) c->grade.contrast = preset.get("contrast", 0.0) / 50.0;
            if (preset.has("saturation")) c->grade.saturation = preset.get("saturation", 0.0) / 100.0;
            if (preset.has("temperature")) c->grade.temperature = preset.get("temperature", 0.0) / 100.0;
        }
    } else if (preset.group == "transition" || preset.group == "in" || preset.group == "out") {
        if (Clip* c = selectedClip()) {
            c->transitionDuration = std::max(0.1, preset.get("duration", 0.5));
            c->fadeIn = preset.get("duration", 0.5) * 0.5;
            c->fadeOut = preset.get("duration", 0.5) * 0.5;
        }
    } else if (preset.group == "camera") {
        if (Clip* c = selectedClip()) {
            c->scale = std::max(0.05, preset.get("zoom", 1.0));
        }
    } else if (preset.group == "audio") {
        if (Clip* c = selectedClip()) {
            c->audioGain = std::max(0.0, std::min(2.0, 1.0 + preset.get("gain", 0.0) / 12.0));
            c->gate = std::max(0.0, std::min(1.0, preset.get("gate", 0.0)));
            c->comp = std::max(0.0, std::min(1.0, preset.get("comp", 0.0)));
        }
    } else if (preset.group == "text") {
        if (Clip* c = selectedClip()) {
            c->text.sizePx = (int)std::lround(preset.get("size", c->text.sizePx));
            c->text.bold = preset.get("bold", 0.0) > 0.5;
            c->text.align = (int)std::lround(preset.get("align", 1.0));
        }
    }
    dirty_ = true;
}

void App::drawPresetPanel(Painter& p, const Layout& L) {
    ensurePresets();
    static const char* groups[8] = {"light", "colour", "transition", "in",
                                    "out",   "camera", "audio",      "text"};
    static const char* labels[8] = {"\u0625\u0636\u0627\u0621\u0629", "\u0623\u0644\u0648\u0627\u0646",
                                    "\u0627\u0646\u062a\u0642\u0627\u0644\u0627\u062a", "\u062f\u062e\u0648\u0644",
                                    "\u062e\u0631\u0648\u062c", "\u0643\u0627\u0645\u064a\u0631\u0627",
                                    "\u0635\u0648\u062a", "\u0646\u0635"};
    int pw = std::min(760, width_ - 80);
    int ph = std::min(520, height_ - 120);
    int px = (width_ - pw) / 2, py = (height_ - ph) / 2;
    p.clearClip();
    p.fillRect(0, 0, width_, height_, rgb(0x06, 0x07, 0x09));
    p.fillRect(px, py, pw, ph, kPanel);
    p.strokeRect(px, py, pw, ph, kBorder);
    p.textRight("البريسيتات", px + pw - 16, py + 12, 14,
                kText, true);
    // The search box: what is typed filters the list as it is typed.
    int sy = py + 40;
    p.fillRect(px + 16, sy, pw - 32, 28, kPanelAlt);
    p.textRight(presetQuery_.empty() ? "\u0627\u0643\u062a\u0628 \u0644\u0644\u0628\u062d\u062b"
                                     : presetQuery_,
                px + pw - 26, sy + 6, 12, presetQuery_.empty() ? kTextDim : kText);
    // The groups.
    int ty = sy + 36, tx = px + pw - 16;
    for (int i = 0; i < 8; ++i) {
        int bw = p.textWidth(labels[i], 11, true) + 20;
        if (tx - bw < px + 12) break;
        bool on = presetTab_ == i;
        p.fillRoundRect(tx - bw, ty, bw, 24, 6, on ? kAccent : kPanelAlt);
        p.textCentered(labels[i], tx - bw / 2, ty + 4, 11, on ? rgb(0x0d, 0x10, 0x14) : kText, true);
        addHot(tx - bw, ty, bw, 24, ActPresetTabFirst + i, true);
        tx -= bw + 6;
    }
    // The list.
    std::vector<Preset> rows = presetsInGroup(presets_, groups[presetTab_], presetQuery_);
    int ry = ty + 34;
    int shown = 0;
    for (const auto& preset : rows) {
        if (shown >= 12 || ry + 30 > py + ph - 12) break;
        bool hot = mouseX_ >= px + 16 && mouseX_ < px + pw - 16 && mouseY_ >= ry &&
                   mouseY_ < ry + 28;
        p.fillRect(px + 16, ry, pw - 32, 28, hot ? rgb(0x2c, 0x31, 0x37) : kPanelAlt);
        p.textRight(preset.name, px + pw - 26, ry + 6, 12, kText);
        addHot(px + 16, ry, pw - 32, 28, ActPresetApplyFirst + shown, true);
        ry += 30;
        ++shown;
    }
    if (rows.empty())
        p.textRight("\u0645\u0641\u064a\u0634 \u0628\u0631\u064a\u0633\u062a \u0628\u0627\u0644\u0627\u0633\u0645 \u062f\u0647",
                    px + pw - 26, ry + 6, 12, kTextDim);
    // Remember which preset each visible row is, for the click.
    presetRows_ = rows;
    p.textRight("Esc \u0644\u0644\u0625\u063a\u0644\u0627\u0642", px + pw - 16, py + ph - 22, 11,
                kTextDim);
}

void App::drawInspector(Painter& p, const Layout& L) {
    p.setClip(width_ - L.rightW, L.contentTop, L.rightW, L.contentBottom - L.contentTop);
    dropItems_.clear();
    p.setRegionScrollable(4, true);   // the body scrolls; a cut row at its edge is normal
    int w = L.rightW, x = width_ - w, y0 = L.contentTop, h = L.contentBottom - L.contentTop;
    p.fillRect(x, y0, w, h, kPanel);
    p.vline(x, y0, y0 + h, kBorder);
    // The title bar stays put; only the body below it scrolls.
    p.fillRect(x, y0, w, 30, kPanelAlt);
    p.hline(x, x + w, y0 + 29, kBorder);
    p.fillRoundRect(x + 12, y0 + 9, 12, 12, 3, kGreen);
    drawSectionEdge(p, x, y0, w, h, 3, 0);
    p.textRight("الخصائص", x + w - 14, y0 + 8, 12,
                style_ ? goby::sectionColor(3) : kText, true);
    const int bodyTop = y0 + 30;
    int y = bodyTop - inspectorScroll_;

    Clip* c = nullptr;
    if (selTrack_ >= 0 && selTrack_ < (int)model_.tracks.size()) {
        auto& clips = model_.tracks[selTrack_].clips;
        if (selClip_ >= 0 && selClip_ < (int)clips.size()) c = &clips[selClip_];
    }
    // ---- the canvas light: its own section, above the clip's rows, because it
    // lights the whole frame and not one clip.
    {
        const bool hasLight = !model_.lights.empty();
        const bool on = hasLight && model_.lights[0].enabled;
        p.textRight("إضاءة الكانفس", x + w - 14, y + 8, 11, kTextDim, true);
        int chipY = y + 24;
        int cw2 = 74;
        p.fillRoundRect(x + w - 14 - cw2, chipY, cw2, 22, 5,
                        on ? rgb(0x2c, 0x4a, 0x38) : kPanelAlt);
        p.textCentered(on ? "مفتوحة" : "مقفولة", x + w - 14 - cw2 / 2, chipY + 4, 11,
                       on ? rgb(0xa8, 0xe6, 0xc2) : kText, true);
        addHot(x + w - 14 - cw2, chipY, cw2, 22, ActLightToggle, true);
        int rw3 = 64;
        int rx3 = x + w - 14 - cw2 - 6 - rw3;
        p.fillRoundRect(rx3, chipY, rw3, 22, 5, kPanelAlt);
        p.textCentered("رجوع", rx3 + rw3 / 2, chipY + 4, 11, kText, true);
        addHot(rx3, chipY, rw3, 22, ActLightReset, true);
        y += 54;
        if (on) {
            drawSlider(p, x + 12, y, w - 26, "الشدّة", (int)NumParam::LightIntensity);
            y += 34;
            drawSlider(p, x + 12, y, w - 26, "الانتشار", (int)NumParam::LightRadius);
            y += 34;
            drawSlider(p, x + 12, y, w - 26, "نعومة الحواف", (int)NumParam::LightSoftness);
            y += 36;
            static const unsigned int swatches2[6] = {0xffffffffu, 0xffffcc88u, 0xffff9955u,
                                                      0xffff44ccu, 0xff88ccffu, 0xffffe0b0u};
            for (int i = 0; i < 6; ++i) {
                int sx3 = x + w - 14 - 24 - i * 30;
                p.fillRoundRect(sx3, y, 22, 18, 4, swatches2[i]);
                if (hasLight && (model_.lights[0].color & 0xffffffu) == (swatches2[i] & 0xffffffu))
                    p.strokeRect(sx3 - 1, y - 1, 24, 20, kGreen);
                addHot(sx3, y, 22, 18, ActLightColourFirst + i, true);
            }
            y += 30;
        }
        y += 6;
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
        Btn tb[5] = {{T(Str::EditText), ActTextEdit}, {"حجم +", ActTextBigger}, {"حجم -", ActTextSmaller},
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

    // Start, duration, end and source in-point: the shared slider, not a pair of
    // buttons, so a value can be dragged or typed.
    int ry = y + 88 + textBlockY;
    drawSlider(p, x, ry, w - 24, "البداية (ث)", (int)NumParam::Start);
    ry += 28;
    drawSlider(p, x, ry, w - 24, "المدة (ث)", (int)NumParam::Duration);
    ry += 28;
    p.textRight("النهاية", x + w - 14, ry + 6, 11, kTextDim);
    p.text(timecode(c->start + c->duration), x + 16, ry + 5, 12, kText);
    ry += 26;
    drawSlider(p, x, ry, w - 24, "بداية المصدر (ث)", (int)NumParam::InPoint);
    ry += 30;

    // Layer look: size, opacity, rotation, blur and light, all on the slider.
    drawSlider(p, x, ry, w - 24, "المقاس", (int)NumParam::Scale, true);
    ry += 28;
    drawSlider(p, x, ry, w - 24, "الشفافية", (int)NumParam::Opacity, true);
    ry += 28;
    drawSlider(p, x, ry, w - 24, "الدوران (درجة)", (int)NumParam::Rotation, true);
    ry += 28;
    drawSlider(p, x, ry, w - 24, "موشن بلور", (int)NumParam::MotionBlur, true);
    ry += 28;
    drawSlider(p, x, ry, w - 24, "إضاءة", (int)NumParam::Glow, true);
    ry += 32;

    // Sound: the pan, the two fades and their shape, on one clip.
    {
        p.textRight("الصوت والبان", x + w - 14, ry, 11, kTextDim, true);
        p.hline(x + 14, x + w - 14, ry + 16, rgb(0x25, 0x2b, 0x34));
        ry += 24;
        drawSlider(p, x, ry, w - 24, "بان (شمال - يمين)", (int)NumParam::Pan, true);
        int panPct = (int)std::lround(c->pan * 100.0);
        std::string panLabel = panPct == 0 ? "وسط" : (panPct < 0 ? "شمال " : "يمين ") +
                                                          std::to_string(std::abs(panPct));
        // Under the slider, not beside its value: the two used to land on top of
        // each other once the Arabic face got wider.
        p.textRight(panLabel, x + w - 20, ry + 24, 11, kTextDim);
        ry += 40;
        drawSlider(p, x, ry, w - 24, "تلاشى الدخول (ث)", (int)NumParam::FadeIn, true);
        ry += 26;
        drawSlider(p, x, ry, w - 24, "تلاشى الخروج (ث)", (int)NumParam::FadeOut, true);
        ry += 26;
        // The shape of each fade, and four presets that set both ends at once.
        static const char* kCurveNames[4] = {"خط", "بداية هادية", "نهاية هادية", "S"};
        int bx4 = x + w - 14;
        int bw4 = 76;
        p.fillRoundRect(bx4 - bw4, ry - 2, bw4, 22, 5, kPanelAlt);
        p.textCentered(std::string("دخول: ") + kCurveNames[(int)c->fadeInCurve], bx4 - bw4 / 2, ry + 3,
                       10, kText);
        addHot(bx4 - bw4, ry - 2, bw4, 22, ActFadeCurveIn, true);
        bx4 -= bw4 + 6;
        p.fillRoundRect(bx4 - bw4, ry - 2, bw4, 22, 5, kPanelAlt);
        p.textCentered(std::string("خروج: ") + kCurveNames[(int)c->fadeOutCurve], bx4 - bw4 / 2,
                       ry + 3, 10, kText);
        addHot(bx4 - bw4, ry - 2, bw4, 22, ActFadeCurveOut, true);
        ry += 28;
        // One dropdown instead of four tiles: the value it will apply is in the
        // button, and the list only exists while it is open.
        {
            struct Preset { const char* label; int action; };
            Preset presets[4] = {{"قصير", ActFadePresetShort}, {"متوسط", ActFadePresetMedium},
                                 {"طويل", ActFadePresetLong}, {"ناعم", ActFadePresetSoft}};
            int dw = 120;
            int dx2 = x + w - 14 - dw;
            p.fillRoundRect(dx2, ry - 2, dw, 22, 5,
                            inspDrop_ == 0 ? rgb(0x3d, 0x5f, 0x86) : kPanelAlt);
            p.textCentered("مدة التلاشى ▾", dx2 + dw / 2, ry + 3, 10, kText);
            dropItems_.push_back({0, -1, dx2, ry - 2, dw, 22});
            ry += 26;
            if (inspDrop_ == 0) {
                for (const auto& pr : presets) {
                    p.fillRoundRect(dx2, ry, dw, 21, 4, rgb(0x2a, 0x30, 0x38));
                    p.textCentered(pr.label, dx2 + dw / 2, ry + 4, 10, kText);
                    dropItems_.push_back({0, pr.action, dx2, ry, dw, 21});
                    ry += 23;
                }
                ry += 4;
            }
        }
        // Which strips are shown, each on its own.
        int sx4 = x + w - 14;
        struct Strip { const char* label; int action; bool on; };
        Strip strips[3] = {{"فوليوم", ActStripVolume, showVolStrip_},
                           {"بان", ActStripPan, showPanStrip_},
                           {"سرعة", ActStripSpeed, showSpeedStrip_}};
        {
            int dw = 120;
            int dx2 = x + w - 14 - dw;
            int onCount = (int)showVolStrip_ + (int)showPanStrip_ + (int)showSpeedStrip_;
            p.fillRoundRect(dx2, ry - 2, dw, 22, 5,
                            inspDrop_ == 1 ? rgb(0x3d, 0x5f, 0x86) : kPanelAlt);
            p.textCentered("شرائط: " + std::to_string(onCount) + " ▾", dx2 + dw / 2, ry + 3, 10,
                           kText);
            dropItems_.push_back({1, -1, dx2, ry - 2, dw, 22});
            ry += 26;
            if (inspDrop_ == 1) {
                for (const auto& st : strips) {
                    p.fillRoundRect(dx2, ry, dw, 21, 4,
                                    st.on ? rgb(0x2c, 0x4a, 0x38) : rgb(0x2a, 0x30, 0x38));
                    p.textCentered((st.on ? "✓ " : "") + std::string(st.label), dx2 + dw / 2,
                                   ry + 4, 10, st.on ? rgb(0xa8, 0xe6, 0xc2) : kText);
                    dropItems_.push_back({1, st.action, dx2, ry, dw, 21});
                    ry += 23;
                }
                ry += 4;
            }
        }
        ry += 4;
    }

    // Blend: the full list, one button each, applied the moment it is chosen.
    {
        p.textRight("الدمج", x + w - 14, ry, 11, kTextDim, true);
        p.hline(x + 14, x + w - 14, ry + 16, rgb(0x25, 0x2b, 0x34));
        ry += 22;
        {
            int dw = 150;
            int dx2 = x + w - 14 - dw;
            int cur = std::max(0, std::min(16, c->blend));
            p.fillRoundRect(dx2, ry, dw, 22, 5,
                            inspDrop_ == 2 ? rgb(0x3d, 0x5f, 0x86) : kPanelAlt);
            p.textCentered(std::string("الدمج: ") + kBlendNames[cur] + " ▾", dx2 + dw / 2,
                           ry + 4, 10, kText);
            dropItems_.push_back({2, -1, dx2, ry, dw, 22});
            ry += 26;
            if (inspDrop_ == 2) {
                for (int i = 0; i < 17; ++i) {
                    bool on = c->blend == i;
                    p.fillRoundRect(dx2, ry, dw, 21, 4,
                                    on ? rgb(0x3d, 0x5f, 0x86) : rgb(0x2a, 0x30, 0x38));
                    p.textCentered(kBlendNames[i], dx2 + dw / 2, ry + 4, 10, kText, on);
                    dropItems_.push_back({2, ActBlendFirst + i, dx2, ry, dw, 21});
                    ry += 22;
                }
                ry += 4;
            }
        }
        ry += 6;
    }

    // The group as one element: its opacity and its mix, on top of each clip's
    // own. Three captions grouped then faded to half go to half together.
    if (c->group != 0) {
        const GroupFx* gfx = model_.findFx(c->group);
        double gop = gfx ? gfx->opacity : 1.0;
        int gbl = gfx ? gfx->blend : 0;
        p.textRight("المجموعة " + std::to_string(c->group) + " · " +
                        std::to_string(model_.groupSize(c->group)) + " مقاطع",
                    x + w - 14, ry, 11, kTextDim, true);
        p.hline(x + 14, x + w - 14, ry + 16, rgb(0x25, 0x2b, 0x34));
        ry += 22;
        drawSlider(p, x, ry, w - 24, "شفافية المجموعة", (int)NumParam::GroupOpacity, true);
        ry += 28;
        int gx = x + w - 14;
        int usedG = 0;
        for (int i = 0; i < 17; ++i) {
            int bw = p.textWidth(kBlendNames[i], 10) + 14;
            if (usedG && gx - bw < x + 10) {
                gx = x + w - 14;
                ry += 24;
                usedG = 0;
            }
            bool on = gbl == i;
            p.fillRoundRect(gx - bw, ry, bw, 21, 4, on ? rgb(0x5f, 0x4a, 0x86) : kPanelAlt);
            p.textCentered(kBlendNames[i], gx - bw / 2, ry + 4, 10, kText, on);
            addHot(gx - bw, ry, bw, 21, ActGroupBlendFirst + i, true);
            gx -= bw + 4;
            ++usedG;
        }
        ry += 30;
        (void)gop;
    }

    // Effects between elements: copy the whole stack, paste it over or on top.
    {
        int bx6 = x + w - 14;
        struct FxBtn { const char* label; int action; bool on; };
        FxBtn fxb[3] = {{"نسخ التأثيرات", ActCopyFx, fxCopied_},
                        {"لزق واستبدل", ActPasteFxReplace, false},
                        {"لزق وأضف", ActPasteFxAdd, false}};
        for (const auto& b : fxb) {
            int bw6 = p.textWidth(b.label, 10) + 16;
            p.fillRoundRect(bx6 - bw6, ry, bw6, 22, 5, b.on ? rgb(0x2c, 0x4a, 0x38) : kPanelAlt);
            p.textCentered(b.label, bx6 - bw6 / 2, ry + 4, 10, kText);
            addHot(bx6 - bw6, ry, bw6, 22, b.action, true);
            bx6 -= bw6 + 5;
        }
        int lw6 = p.textWidth("قفل المقطع", 10) + 16;
        p.fillRoundRect(x + w - 14 - lw6, ry + 26, lw6, 22, 5,
                        c->locked ? rgb(0x5a, 0x3d, 0x3d) : kPanelAlt);
        p.textCentered("قفل المقطع", x + w - 14 - lw6 / 2, ry + 30, 10, kText);
        addHot(x + w - 14 - lw6, ry + 26, lw6, 22, ActClipLock, true);
        ry += 56;
    }

    // Animation: keyframes, behaviours, speed and freeze.
    if (c->type != ClipType::Text) {
        int ax2 = x + w - 14;
        struct AB { std::string label; int action; bool on; };
        AB ab[5] = {{"كيفريم", ActAddKey, false}, {"دخول", ActBehaviorIn, false},
                    {"أثناء", ActBehaviorWhile, false}, {T(Str::Quit), ActBehaviorOut, false},
                    {"مسح", ActClearKeys, false}};
        for (const auto& b : ab) {
            int bw = p.textWidth(b.label, 11, true) + 18;
            if (ax2 - bw < x + 8) { ax2 = x + w - 14; ry += 30; }
            p.fillRoundRect(ax2 - bw, ry, bw, 24, 6, kPanelAlt);
            p.textCentered(b.label, ax2 - bw / 2, ry + 4, 11, kText, true);
            addHot(ax2 - bw, ry, bw, 24, b.action, true);
            ax2 -= bw + 6;
        }
        ry += 30;
        p.textRight("سرعة " + std::to_string((int)std::lround(c->speed * 100)) + "%", x + w - 14, ry, 11,
                    kTextDim);
        int bx3 = x + 16 + 76;
        p.fillRoundRect(bx3, ry - 4, 22, 20, 4, kPanelAlt);
        p.textCentered("-", bx3 + 11, ry - 1, 12, kText, true);
        addHot(bx3, ry - 4, 22, 20, ActSpeedDown, true);
        p.fillRoundRect(bx3 + 26, ry - 4, 22, 20, 4, kPanelAlt);
        p.textCentered("+", bx3 + 37, ry - 1, 12, kText, true);
        addHot(bx3 + 26, ry - 4, 22, 20, ActSpeedUp, true);
        p.fillRoundRect(bx3 + 56, ry - 4, 58, 20, 4, c->freeze ? rgb(0x2c, 0x4a, 0x38) : kPanelAlt);
        p.textCentered("تجميد", bx3 + 85, ry - 1, 11, c->freeze ? rgb(0xa8, 0xe6, 0xc2) : kText, true);
        addHot(bx3 + 56, ry - 4, 58, 20, ActFreeze, true);
        ry += 30;
        // The pitch choice sits on its own row under the speed, because that is
        // what it changes: the length moves, the tone stays.
        {
            int kpw = 104;
            int kpx = x + w - 14 - kpw;
            p.fillRoundRect(kpx, ry - 4, kpw, 20, 4,
                            c->preservePitch ? rgb(0x2c, 0x4a, 0x38) : kPanelAlt);
            p.textCentered("نفس الطبقة", kpx + kpw / 2, ry - 1, 11,
                           c->preservePitch ? rgb(0xa8, 0xe6, 0xc2) : kText, true);
            addHot(kpx, ry - 4, kpw, 20, ActKeepPitch, true);
            p.textRight("الصوت مع السرعة", x + w - 14 - kpw - 8, ry, 11, kTextDim);
            ry += 30;
        }
    }

    // Colour and effects.
    if (c->type != ClipType::Text) {
        // The colour section opens with presets: one click sets a camera or a
        // look, and every slider below is then a tweak away from it.
        p.textRight("تلوين", x + w - 14, ry, 11, kTextDim, true);
        ry += 18;
        {
            int bx = x + w - 14;
            const auto& presets = goby::colorPresets();
            for (int i = 0; i < (int)presets.size(); ++i) {
                int pw = p.textWidth(presets[(size_t)i].name, 10, true) + 14;
                if (bx - pw < x + 8) { bx = x + w - 14; ry += 26; }
                bool on = c->colorPreset == i;
                p.fillRoundRect(bx - pw, ry, pw, 21, 4, on ? rgb(0x3d, 0x5f, 0x86) : kPanelAlt);
                p.bevel(bx - pw, ry, pw, 21, 4);
                p.textCentered(presets[(size_t)i].name, bx - pw / 2, ry + 4, 10, kText, on);
                addHot(bx - pw, ry, pw, 21, ActColorPresetFirst + i, true);
                bx -= pw + 4;
            }
            ry += 26;
            int rbw = p.textWidth("رجوع للبريسيت", 10, true) + 16;
            p.fillRoundRect(x + w - 14 - rbw, ry, rbw, 21, 4, kPanelAlt);
            p.bevel(x + w - 14 - rbw, ry, rbw, 21, 4);
            p.textCentered("رجوع للبريسيت", x + w - 14 - rbw / 2, ry + 4, 10, kText);
            addHot(x + w - 14 - rbw, ry, rbw, 21, ActColorReset, true);
            ry += 28;
        }
        drawSlider(p, x, ry, w - 24, "التعريض", (int)NumParam::Exposure, true);
        ry += 28;
        drawSlider(p, x, ry, w - 24, "حرارة اللون", (int)NumParam::Temperature, true);
        ry += 28;
        drawSlider(p, x, ry, w - 24, "تنت (أخضر/ماجنتا)", (int)NumParam::Tint, true);
        ry += 28;
        drawSlider(p, x, ry, w - 24, "الإبراز", (int)NumParam::Highlights, true);
        ry += 28;
        drawSlider(p, x, ry, w - 24, "الظلال", (int)NumParam::Shadows, true);
        ry += 28;
        struct CRow { std::string label; std::string value; int down, up; };
        CRow crows[6] = {
            {"التعريض", std::to_string((int)std::lround(c->grade.exposure * 100)) + "%", ActExpDown, ActExpUp},
            {"التباين", std::to_string((int)std::lround(c->grade.contrast * 100)) + "%", ActContrastDown, ActContrastUp},
            {"التشبع", std::to_string((int)std::lround(c->grade.saturation * 100)) + "%", ActSatDown, ActSatUp},
            {"الحرارة", std::to_string((int)std::lround(c->grade.temperature * 100)) + "%", ActTempDown, ActTempUp},
            {"جاما", std::to_string((int)std::lround(c->grade.gamma * 100)) + "%", ActGammaDown, ActGammaUp},
            {"تسامح اللون", std::to_string((int)std::lround(c->grade.keyTolerance * 100)) + "%", ActKeyDown, ActKeyUp},
        };
        for (auto& r : crows) {
            p.textRight(r.label, x + w - 14, ry, 11, kTextDim);
            p.text(r.value, x + 16, ry - 1, 12, kText);
            int nw = 22, nx = x + 16 + 76;
            p.fillRoundRect(nx, ry - 4, nw, 20, 4, kPanelAlt);
            p.bevel(nx, ry - 4, nw, 20, 4);
            p.textCentered("-", nx + nw / 2, ry - 1, 12, kText, true);
            addHot(nx, ry - 4, nw, 20, r.down, true);
            p.fillRoundRect(nx + nw + 4, ry - 4, nw, 20, 4, kPanelAlt);
            p.bevel(nx + nw + 4, ry - 4, nw, 20, 4);
            p.textCentered("+", nx + nw + 4 + nw / 2, ry - 1, 12, kText, true);
            addHot(nx + nw + 4, ry - 4, nw, 20, r.up, true);
            p.insetSeparator(x + 16, x + w - 16, ry + 20);
            ry += 28;
        }
        {
            // The key's own controls, in the order a person uses them: pick the
            // colour, set how far from it counts, soften the edge, then clean
            // the cast off what is left.
            int bw = p.textWidth("اختار اللون من الصورة", 10, true) + 16;
            bool on = pickKey_;
            p.fillRoundRect(x + w - 14 - bw, ry, bw, 21, 4, on ? rgb(0x3d, 0x5f, 0x86) : kPanelAlt);
            p.textCentered("اختار اللون من الصورة", x + w - 14 - bw / 2, ry + 4, 10, kText, on);
            addHot(x + w - 14 - bw, ry, bw, 21, ActPickKeyColour, true);
            int bw2 = p.textWidth("الكى شغال", 10, true) + 16;
            bool keyOn = c->grade.keyTolerance > 0.001;
            p.fillRoundRect(x + w - 22 - bw - bw2, ry, bw2, 21, 4,
                            keyOn ? rgb(0x3d, 0x5f, 0x86) : kPanelAlt);
            p.textCentered(keyOn ? "الكى شغال" : "الكى مقفول", x + w - 22 - bw - bw2 / 2, ry + 4,
                           10, kText, keyOn);
            addHot(x + w - 22 - bw - bw2, ry, bw2, 21, ActKeyOnOff, true);
            ry += 26;
        }
        if (c->grade.keyTolerance > 0.001) {
            drawSlider(p, x, ry, w - 24, "نعومة حافة الكى", (int)NumParam::KeySoftness, true);
            ry += 28;
            drawSlider(p, x, ry, w - 24, "قوة إزالة الانعكاس", (int)NumParam::KeySpill, true);
            ry += 28;
            drawSlider(p, x, ry, w - 24, "نطاق إزالة الانعكاس", (int)NumParam::KeySpillRange, true);
            ry += 28;
            drawSlider(p, x, ry, w - 24, "توسيع حد الكى", (int)NumParam::KeyGrow, true);
            ry += 28;
            drawSlider(p, x, ry, w - 24, "تصغير الماسك (بكسل)", (int)NumParam::KeyErode, true);
            ry += 28;
            drawSlider(p, x, ry, w - 24, "عرض شريط الانعكاس (بكسل)",
                       (int)NumParam::KeyDespillWidth, true);
            ry += 28;
            drawSlider(p, x, ry, w - 24, "قوة الانعكاس على الحرف",
                       (int)NumParam::KeyDespillEdge, true);
            ry += 28;
            {
                // The skin correction is its own switch: off by default, and it
                // only ever touches skin, never the whole frame.
                bool skinOn = c->grade.skinFix > 0.001;
                int sbw = p.textWidth("تصحيح لون البشرة", 11, true) + 18;
                p.fillRoundRect(x + w - 14 - sbw, ry, sbw, 21, 4,
                                skinOn ? rgb(0x3d, 0x5f, 0x86) : kPanelAlt);
                p.textCentered(skinOn ? "تصحيح البشرة شغال" : "تصحيح البشرة مقفول",
                               x + w - 14 - sbw / 2, ry + 4, 10, kText, skinOn);
                addHot(x + w - 14 - sbw, ry, sbw, 21, ActSkinFixOnOff, true);
                int rbw = p.textWidth("رجوع للافتراضى", 10, true) + 16;
                p.fillRoundRect(x + w - 22 - sbw - rbw, ry, rbw, 21, 4, kPanelAlt);
                p.textCentered("رجوع للافتراضى", x + w - 22 - sbw - rbw / 2, ry + 4, 10, kText);
                addHot(x + w - 22 - sbw - rbw, ry, rbw, 21, ActChromaDefaults, true);
                ry += 26;
            }
            if (c->grade.skinFix > 0.001) {
                drawSlider(p, x, ry, w - 24, "شدة تصحيح البشرة", (int)NumParam::SkinFix, true);
                ry += 28;
            }
            ry += 28;
        }
        struct LRow { std::string label; std::string value; int down, up; };
        LRow lrows[4] = {
            {"luma key", std::to_string((int)std::lround(c->grade.lumaKey * 100)) + "%", ActLumaDown, ActLumaUp},
            {"منحنى: ظلال", std::to_string((int)std::lround(c->grade.curveShadows * 100)) + "%", ActCurveShadowsDown, ActCurveShadowsUp},
            {"منحنى: وسط", std::to_string((int)std::lround(c->grade.curveMids * 100)) + "%", ActCurveMidsDown, ActCurveMidsUp},
            {"منحنى: إضاءة", std::to_string((int)std::lround(c->grade.curveHighlights * 100)) + "%", ActCurveHighlightsDown, ActCurveHighlightsUp},
        };
        for (auto& r : lrows) {
            p.textRight(r.label, x + w - 14, ry, 11, kTextDim);
            p.text(r.value, x + 16, ry - 1, 12, kText);
            int nw = 22, nx = x + 16 + 76;
            p.fillRoundRect(nx, ry - 4, nw, 20, 4, kPanelAlt);
            p.textCentered("-", nx + nw / 2, ry - 1, 12, kText, true);
            addHot(nx, ry - 4, nw, 20, r.down, true);
            p.fillRoundRect(nx + nw + 4, ry - 4, nw, 20, 4, kPanelAlt);
            p.textCentered("+", nx + nw + 4 + nw / 2, ry - 1, 12, kText, true);
            addHot(nx + nw + 4, ry - 4, nw, 20, r.up, true);
            p.insetSeparator(x + 16, x + w - 16, ry + 20);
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

    // The mask: a shape, its feather, its presets, and the key that starts its
    // motion. One mask per clip, drawn by the same function the preview uses.
    {
        p.textRight("الماسك", x + w - 14, ry, 11, kTextDim, true);
        p.hline(x + 14, x + w - 14, ry + 16, rgb(0x25, 0x2b, 0x34));
        ry += 22;
        static const char* kShapes[4] = {"بدون", "مستطيل", "بيضاوى", "بوليجون"};
        int sx = x + w - 14;
        for (int i = 0; i < 4; ++i) {
            int bw = p.textWidth(kShapes[i], 10, true) + 14;
            if (sx - bw < x + 10) {
                sx = x + w - 14;
                ry += 24;
            }
            bool on = (int)c->mask.shape == i;
            p.fillRoundRect(sx - bw, ry, bw, 21, 4, on ? rgb(0x3d, 0x5f, 0x86) : kPanelAlt);
            p.textCentered(kShapes[i], sx - bw / 2, ry + 4, 10, kText, on);
            addHot(sx - bw, ry, bw, 21, ActMaskShapeFirst + i, true);
            sx -= bw + 4;
        }
        ry += 26;
        if (c->mask.active()) {
            drawSlider(p, x, ry, w - 24, "نعومة الحافة", (int)NumParam::MaskFeather, true);
            ry += 28;
            drawSlider(p, x, ry, w - 24, "توسيع حد المنطقة", (int)NumParam::MaskGrow, true);
            ry += 28;
            drawSlider(p, x, ry, w - 24, "شفافية الماسك", (int)NumParam::MaskOpacity, true);
            ry += 28;
            // What this mask does to the picture, then the regions that clean
            // up an automatic matte by hand.
            static const char* kActs[4] = {"نافذة", "امسح جوه", "عتّم", "رجّع"};
            int ax = x + w - 14;
            for (int i = 0; i < 4; ++i) {
                int bw = p.textWidth(kActs[i], 10, true) + 14;
                if (ax - bw < x + 10) {
                    ax = x + w - 14;
                    ry += 24;
                }
                bool on = (int)c->mask.action == i;
                p.fillRoundRect(ax - bw, ry, bw, 21, 4, on ? rgb(0x3d, 0x5f, 0x86) : kPanelAlt);
                p.textCentered(kActs[i], ax - bw / 2, ry + 4, 10, kText, on);
                addHot(ax - bw, ry, bw, 21, ActMaskActionFirst + i, true);
                ax -= bw + 4;
            }
            ry += 26;
            if (c->mask.action == MaskAction::Dim) {
                drawSlider(p, x, ry, w - 24, "شفافية المنطقة المعتّمة", (int)NumParam::MaskDimTo, true);
                ry += 28;
            }
            {
                int bw = p.textWidth("+ منطقة تنضيف", 10, true) + 16;
                p.fillRoundRect(x + w - 14 - bw, ry, bw, 21, 4, kPanelAlt);
                p.textCentered("+ منطقة تنضيف", x + w - 14 - bw / 2, ry + 4, 10, kText, true);
                addHot(x + w - 14 - bw, ry, bw, 21, ActMaskAddLayer, true);
                if (!c->maskLayers.empty()) {
                    int bw2 = p.textWidth("شيل الأخيرة", 10, true) + 16;
                    p.fillRoundRect(x + w - 22 - bw - bw2, ry, bw2, 21, 4, kPanelAlt);
                    p.textCentered("شيل الأخيرة", x + w - 22 - bw - bw2 / 2, ry + 4, 10, kText, true);
                    addHot(x + w - 22 - bw - bw2, ry, bw2, 21, ActMaskDropLayer, true);
                    p.text(std::to_string(c->maskLayers.size()) + " منطقة تنضيف",
                           x + 16, ry + 4, 10, kTextDim);
                }
                ry += 26;
            }
            static const char* kMaskPre[4] = {"بورتريه", "سينمائى", "دائرة", "شريط"};
            int px3 = x + w - 14;
            for (int i = 0; i < 4; ++i) {
                int bw = p.textWidth(kMaskPre[i], 10, true) + 14;
                if (px3 - bw < x + 10) {
                    px3 = x + w - 14;
                    ry += 24;
                }
                p.fillRoundRect(px3 - bw, ry, bw, 21, 4, kPanelAlt);
                p.textCentered(kMaskPre[i], px3 - bw / 2, ry + 4, 10, kText, true);
                addHot(px3 - bw, ry, bw, 21, ActMaskPresetFirst + i, true);
                px3 -= bw + 4;
            }
            ry += 26;
            struct MBtn {
                const char* label;
                int action;
                bool on;
            };
            MBtn mb[3] = {{"عكس", ActMaskInvert, c->mask.invert},
                          {"مفتاح هنا", ActMaskKey, false},
                          {"مسح الحركة", ActMaskClearKeys, false}};
            int bx7 = x + w - 14;
            for (auto& b : mb) {
                int bw = p.textWidth(b.label, 10, true) + 14;
                if (bx7 - bw < x + 10) {
                    bx7 = x + w - 14;
                    ry += 24;
                }
                p.fillRoundRect(bx7 - bw, ry, bw, 21, 4, b.on ? rgb(0x2c, 0x4a, 0x38) : kPanelAlt);
                p.textCentered(b.label, bx7 - bw / 2, ry + 4, 10, kText, b.on);
                addHot(bx7 - bw, ry, bw, 21, b.action, true);
                bx7 -= bw + 4;
            }
            ry += 26;
            if (!c->mask.keys.empty()) {
                p.textRight(std::to_string((int)c->mask.keys.size()) + " مفتاح حركة", x + w - 14,
                            ry, 10, kTextDim, true);
                ry += 20;
            }
        }
        ry += 8;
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
            p.insetSeparator(x + 16, x + w - 16, ry + 20);
            ry += 30;
        }
        // The fade shelf: the presets filed under this clip's kind, then the
        // chip that saves the current pair for next time.
        {
            bool audioShelf = c->kind == TrackKind::Audio || c->type == ClipType::Audio;
            p.textRight(audioShelf ? "انتقالات الصوت" : "انتقالات الصورة", x + w - 14, ry, 11,
                        kTextDim, true);
            ry += 22;
            int chipX = x + w - 14;
            int shown = 0;
            for (int i = 0; i < (int)fadePresets_.size() && shown < 10; ++i) {
                const FadePreset& fp = fadePresets_[i];
                if (fp.audio != audioShelf) continue;
                int cw = p.textWidth(fp.name, 10, true) + 18;
                if (chipX - cw < x + 10) {
                    chipX = x + w - 14;
                    ry += 26;
                }
                bool on = std::fabs(c->fadeIn - fp.in) < 0.001 &&
                          std::fabs(c->fadeOut - fp.out) < 0.001 && c->fadeInCurve == fp.curve;
                p.fillRoundRect(chipX - cw, ry, cw, 22, 5, on ? rgb(0x3d, 0x5f, 0x86) : kPanelAlt);
                p.textCentered(fp.name, chipX - cw / 2, ry + 4, 10, kText, on);
                addHot(chipX - cw, ry, cw, 22, ActFadeLibFirst + i, true);
                chipX -= cw + 5;
                ++shown;
            }
            if (chipX - 88 < x + 10) {
                chipX = x + w - 14;
                ry += 26;
            }
            p.fillRoundRect(chipX - 88, ry, 88, 22, 5, rgb(0x2c, 0x4a, 0x38));
            p.textCentered("حفظ بالمكتبة", chipX - 44, ry + 4, 10, rgb(0xa8, 0xe6, 0xc2), true);
            addHot(chipX - 88, ry, 88, 22, ActFadeLibSave, true);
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

    // How far the body runs, so the wheel stops at the end and the thumb is
    // the right size. The body is clipped: nothing spills over the title bar.
    inspectorContentH_ = ry + 30 + inspectorScroll_ - bodyTop;
    inspectorViewH_ = h - 30;
    int maxS = std::max(0, inspectorContentH_ - inspectorViewH_);
    if (inspectorScroll_ > maxS) inspectorScroll_ = maxS;
    if (maxS > 0) {
        int trackY = bodyTop + 4, trackH = inspectorViewH_ - 8;
        int barH = std::max(30, trackH * inspectorViewH_ / std::max(1, inspectorContentH_));
        int barY = trackY + (trackH - barH) * inspectorScroll_ / maxS;
        p.fillRoundRect(x + w - 8, trackY, 5, trackH, 2, rgb(0x1b, 0x20, 0x27));
        p.fillRoundRect(x + w - 8, barY, 5, barH, 2, rgb(0x4a, 0x54, 0x62));
    }
}

double App::frameStep() const {
    int fps = exportFps_ > 0 ? exportFps_ : 30;
    return 1.0 / (double)fps;
}

bool App::stepBackAllowed() const {
    return currentTime() > model_.contentRange().start + 1e-6;
}

bool App::stepForwardAllowed() const {
    return currentTime() < model_.contentRange().end - 1e-6;
}

bool App::goStartAllowed() const {
    return currentTime() > model_.contentRange().start + 1e-6;
}

void App::drawTransport(Painter& p, const Layout& L) {
    int y = L.transportTop;
    p.setClip(0, y, width_, L.transportH);
    p.fillRect(0, y, width_, L.transportH, kPanelAlt);
    p.hline(0, width_, y, kBorder);
    p.hline(0, width_, y + L.transportH - 1, kBorder);

    // The three steps sit beside play, in the order they are used: back to the
    // first frame, one frame back, play, one frame forward. Each one dims when
    // it cannot do anything, so the state is visible before it is clicked.
    int bx = L.leftW + 18, by = y + 9;
    struct Step { int action; Icon icon; bool allowed; };
    Step steps[3] = {
        {ActGoStart, Icon::SkipStart, goStartAllowed()},
        {ActStepBack, Icon::StepBack, stepBackAllowed()},
        {ActNone, Icon::Play, true},          // placeholder: the play button is drawn below
    };
    for (int i = 0; i < 2; ++i) {
        int sx2 = bx + i * 28;
        bool hover = steps[i].allowed && hoverAction_ == steps[i].action && hoverAlpha_ > 0.5;
        p.fillRoundRect(sx2, by + 3, 26, 28, 6, hover ? kPanel : kPanelAlt);
        drawIcon(p, steps[i].icon, sx2 + 5, by + 9, 16,
                 steps[i].allowed ? kText : kTextOff);
        if (steps[i].allowed) addHot(sx2, by + 3, 26, 28, steps[i].action, true);
    }
    bx += 56;
    p.fillRoundRect(bx, by, 34, 34, 8, playing_ ? rgb(0x2f, 0x4c, 0x74) : kAccent);
    addHot(bx, by, 34, 34, ActPlayPause, true);
    if (playing_) {
        drawIcon(p, Icon::Pause, bx + 9, by + 9, 16, kText);
    } else {
        drawIcon(p, Icon::Play, bx + 9, by + 9, 16, kText);
    }
    {
        int sx2 = bx + 40;
        bool fwd = stepForwardAllowed();
        bool hover = fwd && hoverAction_ == ActStepForward && hoverAlpha_ > 0.5;
        p.fillRoundRect(sx2, by + 3, 26, 28, 6, hover ? kPanel : kPanelAlt);
        drawIcon(p, Icon::StepForward, sx2 + 5, by + 9, 16, fwd ? kText : kTextOff);
        if (fwd) addHot(sx2, by + 3, 26, 28, ActStepForward, true);
    }

    int tcx = bx + 78;
    p.text(timecode(currentTime()), tcx, by + 8, 14, kText, true);
    std::string total = "/ " + timecode(model_.duration());
    p.text(total, tcx + p.textWidth(timecode(currentTime()), 14, true) + 8, by + 12, 12,
           kTextDim);

    // Editing toolbar.
    struct Btn { std::string label; int action; bool on; bool enabled; int icon; };
    Btn buttons[4] = {
        {"تقسيم", ActSplit, false, selTrack_ >= 0, 0},
        {"نسخ", ActDuplicate, false, selTrack_ >= 0, 1},
        {"حذف", ActDelete, false, selTrack_ >= 0, 2},
        {"محاذاة", ActToggleSnap, snapEnabled_, true, 3},
    };
    // The buttons start after the timecode, measured: the digits are a different
    // width on each platform, and a fixed offset ran them together on Windows.
    int tx = tcx + p.textWidth(timecode(currentTime()), 14, true) + p.textWidth(total, 12) + 26;
    // The editing buttons need room of their own: on a narrow window they drop
    // out (the menus and the tools panel carry the same actions) instead of
    // running into the zoom cluster.
    int buttonsWidth = 0;
    for (const auto& b : buttons) buttonsWidth += p.textWidth(b.label, 12, true) + 42 + 8;
    bool showButtons = tx + buttonsWidth < width_ - L.rightW - 8;
    for (const auto& b : buttons) {
        if (!showButtons) break;
        int bw = p.textWidth(b.label, 12, true) + 42;
        bool hover = b.enabled && hoverAction_ == b.action && hoverAlpha_ > 0.5;
        uint32_t bg = !b.enabled ? kPanel
                    : b.on        ? (hover ? rgb(0x35, 0x57, 0x41) : rgb(0x2c, 0x4a, 0x38))
                    : hover       ? kPanelAlt
                                  : kPanel;
        p.fillRoundRect(tx, by + 5, bw, 26, 7, bg);
        uint32_t fg = b.enabled ? (b.on ? rgb(0xa8, 0xe6, 0xc2) : kText) : kTextOff;
        switch (b.icon) {
            case 0: drawIcon(p, Icon::Scissors, tx + 6, by + 8, 16, fg); break;
            case 1: drawIcon(p, Icon::Copy, tx + 6, by + 8, 16, fg); break;
            case 2: drawIcon(p, Icon::Trash, tx + 6, by + 8, 16, fg); break;
            default: drawIcon(p, Icon::Magnet, tx + 6, by + 8, 16, fg); break;
        }
        p.text(b.label, tx + 28, by + 12, 12, fg, true);
        if (b.enabled) addHot(tx, by + 5, bw, 26, b.action, true);
        tx += bw + 8;
    }

    // The chain stops before the zoom cluster on the right. On a narrow window
    // the meter and the master fader drop out instead of running off the edge.
    const int chainLimit = width_ - L.rightW - 8;
    double peak = audio_.peak();
    int mx = tx + 16, my = by + 12;
    if (mx + 200 > chainLimit) mx = chainLimit;   // nothing more is drawn
    bool meterRoom = mx + 170 < chainLimit;
    if (meterRoom) p.text("الصوت", mx, my - 4, 10, kTextDim);
    if (meterRoom) p.fillRect(mx + 52, my, 110, 10, rgb(0x10, 0x13, 0x18));
    int fill = (int)(std::min(1.0, peak * 1.4) * 110);
    uint32_t c = peak > 0.8 ? rgb(0xe0, 0x7a, 0x4a) : kGreen;
    if (meterRoom) p.fillRect(mx + 52, my, fill, 10, c);

    // Master fader.
    if (mx + 176 + 100 < chainLimit) {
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

namespace {

// Small 12x12 stroke glyphs for the track heads and the tool strip. Drawn with
// hairlines so they stay legible at any row height.
void glyphPadlock(goby::Painter& p, int x, int y, uint32_t c, bool closed) {
    p.strokeRect(x + 2, y + 5, 8, 6, c);
    if (closed) {
        p.fillRect(x + 4, y + 2, 1, 3, c);
        p.fillRect(x + 7, y + 2, 1, 3, c);
        p.fillRect(x + 4, y + 2, 4, 1, c);
    } else {
        p.fillRect(x + 7, y + 2, 1, 3, c);
        p.fillRect(x + 7, y + 2, 3, 1, c);
    }
}

void glyphEye(goby::Painter& p, int x, int y, uint32_t c, bool open) {
    for (int dx = 0; dx < 10; ++dx) {
        int dy = (int)(2.0 - 2.0 * (1.0 - std::abs(dx - 5) / 5.0));
        p.fillRect(x + dx, y + 3 + dy, 1, 1, c);
        p.fillRect(x + dx, y + 7 - dy, 1, 1, c);
    }
    if (open) p.fillRect(x + 4, y + 4, 3, 3, c);
    else p.fillRect(x + 2, y + 7, 8, 1, c);
}

void glyphMic(goby::Painter& p, int x, int y, uint32_t c) {
    p.fillRect(x + 4, y + 2, 3, 6, c);
    p.fillRect(x + 2, y + 7, 1, 2, c);
    p.fillRect(x + 8, y + 7, 1, 2, c);
    p.fillRect(x + 2, y + 9, 7, 1, c);
}

void glyphMagnet(goby::Painter& p, int x, int y, uint32_t c) {
    p.fillRect(x + 1, y + 2, 2, 7, c);
    p.fillRect(x + 7, y + 2, 2, 7, c);
    p.fillRect(x + 1, y + 8, 8, 2, c);
    p.fillRect(x + 3, y + 1, 4, 2, c);
}

} // namespace

void App::drawClipEnvelopes(Painter& p, const Clip& c, int x0, int y0, int cw, int ch) {
    EnvBands b = envBandsFor(y0, ch, showVolStrip_, showPanStrip_, showSpeedStrip_);
    const uint32_t kVolCol = rgb(0x7d, 0xe6, 0xa8);
    const uint32_t kPanCol = rgb(0xf0, 0xc2, 0x6a);
    const uint32_t kSpdCol = rgb(0xb8, 0xa8, 0xf0);
    for (int kind = 0; kind < 3; ++kind) {
        if (!b.on[kind]) continue;
        uint32_t col = kind == 0 ? kVolCol : (kind == 1 ? kPanCol : kSpdCol);
        p.fillRect(x0 + 1, b.y[kind], cw - 2, b.h[kind], withAlpha(0x000000u, 120));
        int mid = envYFromValue(kind, kind == 0 ? 1.0 : (kind == 1 ? 0.0 : 1.0), b.y[kind], b.h[kind]);
        p.hline(x0 + 1, x0 + cw - 1, mid, withAlpha(col, 60));
        auto valueAt = [&](double local) {
            if (kind == 0) return volumeAt(c, local);
            if (kind == 1) return panAt(c, local);
            double v = c.speed;
            if (!c.speedKeys.empty()) {
                v = c.speedKeys.front().speed;
                for (const auto& k : c.speedKeys)
                    if (local >= k.t) v = k.speed;
            }
            return v;
        };
        int steps = std::max(2, std::min(80, cw / 3));
        int prevX = x0 + 1;
        int prevY = envYFromValue(kind, valueAt(0.0), b.y[kind], b.h[kind]);
        for (int i = 1; i <= steps; ++i) {
            double local = c.duration * i / steps;
            int px2 = x0 + 1 + (cw - 2) * i / steps;
            int py2 = envYFromValue(kind, valueAt(local), b.y[kind], b.h[kind]);
            p.hline(std::min(prevX, px2), std::max(prevX, px2) + 1, py2, col);
            int lo = std::min(prevY, py2), hi = std::max(prevY, py2);
            for (int yy = lo; yy <= hi; ++yy) p.fillRect(prevX, yy, 1, 1, col);
            prevX = px2;
            prevY = py2;
        }
        auto drawPoints = [&](const std::vector<double>& times, const std::vector<double>& values) {
            for (size_t i = 0; i < times.size() && i < values.size(); ++i) {
                int px2 = x0 + 1 + (int)std::lround(cw * times[i] / std::max(1e-6, c.duration));
                int py2 = envYFromValue(kind, values[i], b.y[kind], b.h[kind]);
                p.fillRect(px2 - 2, py2 - 2, 5, 5, col);
            }
        };
        std::vector<double> ts, vs;
        if (kind == 0) {
            for (const auto& k : c.volKeys) { ts.push_back(k.t); vs.push_back(k.gain); }
        } else if (kind == 1) {
            for (const auto& k : c.panKeys) { ts.push_back(k.t); vs.push_back(k.pan); }
        } else {
            for (const auto& k : c.speedKeys) { ts.push_back(k.t); vs.push_back(k.speed); }
        }
        drawPoints(ts, vs);
    }
    // The fade curve, drawn over the strips so its length is visible at a glance.
    int top = y0 + 1;
    int fadeInPx = (int)std::lround(c.fadeIn * zoom_);
    int fadeOutPx = (int)std::lround(c.fadeOut * zoom_);
    if (fadeInPx > 1) {
        for (int i = 0; i < fadeInPx; ++i) {
            double t = (double)i / std::max(1, fadeInPx);
            double g = fadeCurveValue(c.fadeInCurve, t);
            int yy = top + (int)std::lround((1.0 - g) * (ch - 2));
            p.fillRect(x0 + i, yy, 1, 2, rgb(0xff, 0xff, 0xff));
        }
        p.fillRect(x0, top, 2, 10, rgb(0xff, 0xd0, 0x60));
    }
    if (fadeOutPx > 1) {
        for (int i = 0; i < fadeOutPx; ++i) {
            double t = (double)i / std::max(1, fadeOutPx);
            double g = fadeCurveValue(c.fadeOutCurve, t);
            int yy = top + (int)std::lround((1.0 - g) * (ch - 2));
            p.fillRect(x0 + cw - 1 - i, yy, 1, 2, rgb(0xff, 0xff, 0xff));
        }
        p.fillRect(x0 + cw - 2, top, 2, 10, rgb(0xff, 0xd0, 0x60));
    }
}

bool App::clipEnvelopeHit(const Clip& c, int x0, int y0, int cw, int ch, int mx, int my,
                          EnvDrag* kind, int* point) {
    EnvBands b = envBandsFor(y0, ch, showVolStrip_, showPanStrip_, showSpeedStrip_);
    for (int k = 0; k < 3; ++k) {
        if (!b.on[k]) continue;
        if (my < b.y[k] || my >= b.y[k] + b.h[k]) continue;
        std::vector<double> times;
        if (k == 0) {
            for (const auto& key : c.volKeys) times.push_back(key.t);
        } else if (k == 1) {
            for (const auto& key : c.panKeys) times.push_back(key.t);
        } else {
            for (const auto& key : c.speedKeys) times.push_back(key.t);
        }
        *kind = k == 0 ? EnvDrag::Volume : (k == 1 ? EnvDrag::Pan : EnvDrag::Speed);
        *point = -1;
        for (size_t i = 0; i < times.size(); ++i) {
            int px2 = x0 + 1 + (int)std::lround(cw * times[i] / std::max(1e-6, c.duration));
            if (std::abs(px2 - mx) <= 5) {
                *point = (int)i;
                return true;
            }
        }
        return true;   // a click in the band with no point adds one where it landed
    }
    return false;
}

// The row height every lane is drawn at. One place owns the range, so the drag,
// the wheel and the reset can never disagree.

// ---- the layer's box in the picture -----------------------------------------
// The compositor places a layer with its centre at (posX, posY), its size scaled
// by `scale` and turned by `rotation`. The overlay uses the same numbers, so the
// box always sits exactly on the picture it describes.
void App::layerBox(const Clip& c, int* cx, int* cy, int* hw, int* hh, double* rotDeg) {
    const int ox = previewFrame_[0], oy = previewFrame_[1];
    const int ow = previewFrame_[2], oh = previewFrame_[3];
    double px = c.posX, py = c.posY, sc = c.scale, rot = c.rotation;
    if (!c.anim.empty()) {
        double local = currentTime() - c.start;
        const AnimKey* a = &c.anim.front();
        const AnimKey* b = &c.anim.back();
        if (local <= a->t) b = a;
        else if (local >= b->t) a = b;
        else
            for (size_t i = 0; i + 1 < c.anim.size(); ++i)
                if (local >= c.anim[i].t && local <= c.anim[i + 1].t) {
                    a = &c.anim[i];
                    b = &c.anim[i + 1];
                    break;
                }
        double span = b->t - a->t;
        double f = span > 1e-6 ? std::max(0.0, std::min(1.0, (local - a->t) / span)) : 0.0;
        px = a->posX + (b->posX - a->posX) * f;
        py = a->posY + (b->posY - a->posY) * f;
        sc = a->scale + (b->scale - a->scale) * f;
        rot = a->rotation + (b->rotation - a->rotation) * f;
    }
    *cx = ox + (int)std::lround(px * ow);
    *cy = oy + (int)std::lround(py * oh);
    *hw = std::max(4, (int)std::lround(ow * sc * 0.5));
    *hh = std::max(4, (int)std::lround(oh * sc * 0.5));
    *rotDeg = rot;
}

namespace {
// The eight handle positions around a box, in the box's own turned frame.
void boxHandlePoint(int cx, int cy, int hw, int hh, double rotDeg, int i, int* x, int* y) {
    static const double ux[8] = {-1, 0, 1, 1, 1, 0, -1, -1};
    static const double uy[8] = {-1, -1, -1, 0, 1, 1, 1, 0};
    double a = rotDeg * 3.14159265358979 / 180.0;
    double dx = ux[i] * hw, dy = uy[i] * hh;
    *x = cx + (int)std::lround(dx * std::cos(a) - dy * std::sin(a));
    *y = cy + (int)std::lround(dx * std::sin(a) + dy * std::cos(a));
}
}  // namespace

int App::hitLayerHandle(const Clip& c, int mx, int my) {
    int cx, cy, hw, hh;
    double rot;
    layerBox(c, &cx, &cy, &hw, &hh, &rot);
    const int r = 9;
    for (int i = 0; i < 8; ++i) {
        int hx, hy;
        boxHandlePoint(cx, cy, hw, hh, rot, i, &hx, &hy);
        if (std::abs(mx - hx) <= r && std::abs(my - hy) <= r) return i;
    }
    double a = rot * 3.14159265358979 / 180.0;
    int rx = cx + (int)std::lround(-(hh + 26) * std::sin(a));
    int ry = cy + (int)std::lround(-(hh + 26) * std::cos(a));
    if (std::abs(mx - rx) <= 10 && std::abs(my - ry) <= 10) return 8;
    return -1;
}

bool App::pointInLayer(const Clip& c, int mx, int my) {
    int cx, cy, hw, hh;
    double rot;
    layerBox(c, &cx, &cy, &hw, &hh, &rot);
    double a = -rot * 3.14159265358979 / 180.0;
    double dx = mx - cx, dy = my - cy;
    double lx = dx * std::cos(a) - dy * std::sin(a);
    double ly = dx * std::sin(a) + dy * std::cos(a);
    return std::abs(lx) <= hw && std::abs(ly) <= hh;
}

Clip* App::clipUnderPreviewPoint(int mx, int my) {
    for (int t = (int)model_.tracks.size() - 1; t >= 0; --t) {
        auto& clips = model_.tracks[t].clips;
        for (int i = (int)clips.size() - 1; i >= 0; --i) {
            Clip& c = clips[i];
            if (c.type == ClipType::Audio) continue;
            if (currentTime() < c.start || currentTime() > c.start + c.duration) continue;
            if (pointInLayer(c, mx, my)) {
                selTrack_ = t;
                selClip_ = i;
                return &c;
            }
        }
    }
    return nullptr;
}

void App::pinCorners(const Clip& c, int xs[4], int ys[4]) {
    int cx, cy, hw, hh;
    double rot;
    layerBox(c, &cx, &cy, &hw, &hh, &rot);
    const int ow = std::max(1, previewFrame_[2]);
    const int oh = std::max(1, previewFrame_[3]);
    const int lx = cx - hw, ty2 = cy - hh, rx = cx + hw, by = cy + hh;
    xs[0] = lx + (int)std::lround(c.pin[0] * ow);
    ys[0] = ty2 + (int)std::lround(c.pin[1] * oh);
    xs[1] = rx + (int)std::lround(c.pin[2] * ow);
    ys[1] = ty2 + (int)std::lround(c.pin[3] * oh);
    xs[2] = rx + (int)std::lround(c.pin[4] * ow);
    ys[2] = by + (int)std::lround(c.pin[5] * oh);
    xs[3] = lx + (int)std::lround(c.pin[6] * ow);
    ys[3] = by + (int)std::lround(c.pin[7] * oh);
}

// Snaps a layer's centre to the canvas centre, its edges, and the centres of
// the other layers. Returns the position to use and leaves the guide lines for
// the overlay to draw.
void App::snapLayerPosition(double* px, double* py, const Clip* self) {
    const int ow = std::max(1, previewFrame_[2]);
    const int oh = std::max(1, previewFrame_[3]);
    const double tol = 8.0;
    guideX_ = guideY_ = -1;
    lastSnapCount_ = 0;
    auto tryX = [&](double cand, int kind) {
        if (std::fabs(*px - cand) * ow <= tol) {
            *px = cand;
            guideX_ = previewFrame_[0] + (int)std::lround(cand * ow);
            guideKindX_ = kind;
            ++lastSnapCount_;
            return true;
        }
        return false;
    };
    auto tryY = [&](double cand, int kind) {
        if (std::fabs(*py - cand) * oh <= tol) {
            *py = cand;
            guideY_ = previewFrame_[1] + (int)std::lround(cand * oh);
            guideKindY_ = kind;
            ++lastSnapCount_;
            return true;
        }
        return false;
    };
    // Canvas centre first, then the safe edges, then other layers.
    if (!tryX(0.5, 0)) { tryX(0.05, 1); }
    if (!tryY(0.5, 0)) { tryY(0.05, 1); }
    for (const auto& tr : model_.tracks) {
        for (const auto& other : tr.clips) {
            if (&other == self || other.type == ClipType::Audio) continue;
            if (!tryX(other.posX, 2)) tryX(other.posX, 2);
            if (!tryY(other.posY, 2)) tryY(other.posY, 2);
        }
    }
}

void App::drawTransformOverlay(Painter& p) {
    Clip* c = selectedClip();
    if (!c || c->type == ClipType::Audio) return;
    if (canvasTool_ == 3) {
        // The pin tool shows the quad it will warp the picture into, with a
        // square on each corner.
        int xs[4], ys[4];
        pinCorners(*c, xs, ys);
        const uint32_t pinLine = rgb(0xf0, 0xc8, 0x8a);
        for (int i = 0; i < 4; ++i) {
            int j = (i + 1) % 4;
            p.line(xs[i], ys[i], xs[j], ys[j], pinLine);
        }
        for (int i = 0; i < 4; ++i) {
            p.fillRect(xs[i] - 5, ys[i] - 5, 10, 10, rgb(0xf2, 0xf6, 0xfa));
            p.fillRect(xs[i] - 5, ys[i] - 5, 10, 1, pinLine);
            p.fillRect(xs[i] - 5, ys[i] + 4, 10, 1, pinLine);
        }
        return;
    }
    if (canvasTool_ == 2) {
        // The crop tool marks the four edges it can pull in, and shows how much
        // is already taken off each side.
        int bx, by, bhw, bhh;
        double brot;
        layerBox(*c, &bx, &by, &bhw, &bhh, &brot);
        const uint32_t cropLine = rgb(0xf0, 0xc8, 0x8a);
        p.fillRect(bx - bhw - 2, by - bhh, 4, bhh * 2, cropLine);
        p.fillRect(bx + bhw - 2, by - bhh, 4, bhh * 2, cropLine);
        p.fillRect(bx - bhw, by - bhh - 2, bhw * 2, 4, cropLine);
        p.fillRect(bx - bhw, by + bhh - 2, bhw * 2, 4, cropLine);
        char cl[64];
        snprintf(cl, sizeof cl, "قص %.0f/%.0f/%.0f/%.0f", c->cropL * 100, c->cropR * 100,
                 c->cropT * 100, c->cropB * 100);
        p.textRight(cl, bx + bhw, by - bhh - 20, 11, cropLine, true);
        return;
    }
    int cx, cy, hw, hh;
    double rot;
    layerBox(*c, &cx, &cy, &hw, &hh, &rot);
    int px[8], py[8];
    for (int i = 0; i < 8; ++i) boxHandlePoint(cx, cy, hw, hh, rot, i, &px[i], &py[i]);
    // The guides only exist while a drag is running: they never stay on the
    // picture once the pointer is up.
    if (drag_ == Drag::LayerMove && (guideX_ >= 0 || guideY_ >= 0)) {
        const uint32_t gcol = rgb(0xf0, 0x9a, 0xd8);
        if (guideX_ >= 0) p.vline(guideX_, previewFrame_[1], previewFrame_[1] + previewFrame_[3], gcol);
        if (guideY_ >= 0) p.hline(previewFrame_[0], previewFrame_[0] + previewFrame_[2], guideY_, gcol);
    }
    const uint32_t line = rgb(0x6f, 0xb2, 0xe0);
    for (int i = 0; i < 4; ++i) {
        int a = i * 2, b = ((i + 1) * 2) % 8;
        p.line(px[a], py[a], px[b], py[b], line);
    }
    for (int i = 0; i < 8; ++i) {
        p.fillRect(px[i] - 4, py[i] - 4, 8, 8, rgb(0xf2, 0xf6, 0xfa));
        p.fillRect(px[i] - 4, py[i] - 4, 8, 1, line);
        p.fillRect(px[i] - 4, py[i] + 3, 8, 1, line);
    }
    double a = rot * 3.14159265358979 / 180.0;
    int rx = cx + (int)std::lround(-(hh + 26) * std::sin(a));
    int ry = cy + (int)std::lround(-(hh + 26) * std::cos(a));
    int tx = cx + (int)std::lround(-hh * std::sin(a));
    int ty2 = cy + (int)std::lround(-hh * std::cos(a));
    p.line(tx, ty2, rx, ry, line);
    p.fillRoundRect(rx - 5, ry - 5, 10, 10, 5, rgb(0xf2, 0xf6, 0xfa));
}

void App::zoomPreview(double factor, int aroundX, int aroundY) {
    const double before = previewZoom_;
    const double after = std::max(0.1, std::min(8.0, before * factor));
    if (std::fabs(after - before) < 1e-6) return;
    if (aroundX >= 0 && aroundY >= 0) {
        // Zoom around the cursor: the pixel under the pointer stays where it is.
        const double cx = previewFrame_[0] + previewFrame_[2] * 0.5;
        const double cy = previewFrame_[1] + previewFrame_[3] * 0.5;
        const double k = after / before;
        previewPanX_ = (previewPanX_ + (cx - aroundX)) * k - (cx - aroundX);
        previewPanY_ = (previewPanY_ + (cy - aroundY)) * k - (cy - aroundY);
    }
    previewZoom_ = after;
    dirty_ = true;
}

void App::nudgeTrackHeight(int steps) {
    trackH_ = std::max(40, std::min(200, trackH_ + steps * 6));
    dirty_ = true;
}

void App::resetTrackHeight() {
    trackH_ = 54;
    laneScrollY_ = 0;
    dirty_ = true;
}

void App::drawTimeline(Painter& p, const Layout& L) {
    // The transport row above ends with its own clip still set; clearing it here
    // is what lets the ruler numbers, the track names and the clip labels draw.
    p.clearClip();
    panChip_.clear();
    int top = L.timelineTop;
    int lanesTop = top + L.rulerH;
    // A strip along the bottom of the timeline belongs to the horizontal
    // scrollbar, so the last track is never half-hidden under it.
    const int scrollH = 12;
    // The zoom cluster owns the right end of the ruler; numbers stop before it
    // instead of being painted under the chips.
    const int zoomZone = 178;
    int lanesBottom = top + L.timelineH - scrollH;
    int lanesH = lanesBottom - lanesTop;

    // A neutral grey body with hairline separators: the chrome stays quiet so
    // the clips carry the colour.
    p.fillRect(0, top, width_, L.timelineH, theme().panel);
    p.hline(0, width_, top, theme().border);
    drawSectionEdge(p, 0, top, width_, 0, 2, 2);

    // ---- ruler, in two reserved bands: marker flags above, timecode labels
    // below. A flag and a label can never share a pixel because they never share
    // a row.
    p.fillRect(0, top, width_, L.rulerH, rgb(0x44, 0x41, 0x47));
    int markerBand = top + 1, markerBandH = 11;
    int labelBand = top + markerBandH + 1;
    int labelBandH = L.rulerH - markerBandH - 2;
    double pxPerSec = zoom_;
    // Numbers at every second when they fit, and small ticks between them at
    // every second whatever the zoom: the ruler reads as a ruler, not a row of
    // scattered labels.
    static const double ladder[] = {1.0, 2.0, 5.0, 10.0, 15.0, 30.0, 60.0, 120.0, 300.0};
    double step = ladder[0];
    for (double cand : ladder) {
        step = cand;
        if (cand * pxPerSec >= 40.0) break;
    }
    double first = std::floor(scroll_ / step) * step;
    // Minor ticks: one per second while a second is at least four pixels wide.
    double minorStep = pxPerSec >= 4.0 ? 1.0 : (pxPerSec >= 2.0 ? 2.0 : 5.0);
    for (double t = std::floor(scroll_ / minorStep) * minorStep;
         t < scroll_ + (width_ - L.laneX) / pxPerSec + minorStep; t += minorStep) {
        int x = xAtTime(t);
        if (x < L.laneX || x > width_ - zoomZone) continue;
        p.vline(x, labelBand + labelBandH - 4, labelBand + labelBandH, rgb(0x62, 0x5e, 0x66));
    }
    // The playhead badge reserves its rect first, and labels that would run into
    // it are dropped instead of being painted over.
    int pxNow = xAtTime(currentTime());
    std::string phText = timecode(currentTime());
    int phW = p.textWidth(phText, 10, true) + 10;
    int phX = pxNow >= L.laneX ? std::min(width_ - phW - 2, std::max(L.laneX, pxNow - phW / 2)) : -9999;
    for (double t = first; t < scroll_ + (width_ - L.laneX) / pxPerSec + step; t += step) {
        int x = xAtTime(t);
        if (x < L.laneX || x > width_ - zoomZone) continue;
        p.vline(x, labelBand, labelBand + labelBandH, rgb(0x8b, 0x86, 0x90));
        std::string tc = timecode(t);
        std::string label = step >= 1.0 ? tc.substr(3, 5) : tc.substr(3);
        int lw = p.textWidth(label, 12, true);
        if (x + 4 + lw > phX - 2 && x + 4 < phX + phW + 2) continue;   // badge owns this space
        if (x + 4 + lw > width_ - zoomZone) continue;
        p.text(label, x + 4, labelBand + 1, 12, rgb(0xea, 0xef, 0xf5), true);
    }
    // Marker flags in their own band above the numbers.
    for (const auto& mk : model_.markers) {
        int mx = xAtTime(mk.t);
        if (mx < L.laneX || mx > width_ - 4) continue;
        // The flag stays inside the marker band; its line down the lanes is
        // drawn with the lanes, so it never crosses the timecode labels.
        p.fillTriangle(mx - 4, markerBand, mx + 4, markerBand, mx, markerBand + 7,
                       rgb(0xd6, 0x8c, 0x5a));
    }
    // The playhead's own readout lives in the ruler, never over a clip.
    if (pxNow >= L.laneX) {
        p.fillTriangle(pxNow - 5, top + L.rulerH - 8, pxNow + 5, top + L.rulerH - 8, pxNow,
                       top + L.rulerH, rgb(0xd8, 0x6a, 0x4a));
        p.fillRoundRect(phX, labelBand, phW, labelBandH, 3, rgb(0xd8, 0x6a, 0x4a));
        p.textCentered(phText, phX + phW / 2, labelBand + 2, 10, rgb(0x14, 0x10, 0x0e), true);
    }

    // Zoom control at the ruler's right end, with a Fit button.
    {
        p.fillRect(width_ - zoomZone, top + 1, zoomZone, L.rulerH - 2, rgb(0x3a, 0x3d, 0x42));
        int bx = width_ - 8;
        auto chip = [&](const char* label, int action, int w) {
            bx -= w;
            p.fillRoundRect(bx, top + 4, w, L.rulerH - 8, 4, rgb(0x2f, 0x33, 0x38));
            p.textCentered(label, bx + w / 2, top + 7, 11, rgb(0xd2, 0xd7, 0xdd), true);
            addHot(bx, top + 4, w, L.rulerH - 8, action, true);
            bx -= 4;
        };
        char zl[16];
        snprintf(zl, sizeof zl, "%.0f%%", zoom_ / 52.0 * 100.0);
        chip("+", ActZoomIn, 24);
        chip(zl, ActNone, 46);
        chip("-", ActZoomOut, 24);
        chip("ملاءمة", ActZoomFit, 52);
        bx -= 6;
        p.fillRect(bx, top + 6, 1, L.rulerH - 12, rgb(0x3c, 0x40, 0x46));
    }

    int contentH = (int)model_.tracks.size() * trackH_;
    int maxScroll = std::max(0, contentH - lanesH);
    laneScrollY_ = std::max(0, std::min(laneScrollY_, maxScroll));
    p.fillRect(0, lanesBottom, width_, height_ - lanesBottom, theme().bg);
    // ---- the horizontal scrollbar, always visible: a project wider than the
    // lane shows where the view sits instead of scrolling invisibly.
    {
        int sy = lanesBottom;
        p.fillRect(0, sy, width_, scrollH, theme().panelAlt);
        p.hline(0, width_, sy, rgb(0x2c, 0x30, 0x35));
        double totalW = std::max(model_.duration(), 1.0) * zoom_ + 40.0;
        int viewW = width_ - L.laneX;
        if (viewW > 20) {
            if (totalW > viewW) {
                double frac = (double)viewW / totalW;
                int barW = std::max(40, (int)(viewW * frac));
                double maxScroll = totalW - viewW;
                double f = maxScroll > 0.0 ? scroll_ / maxScroll : 0.0;
                f = std::max(0.0, std::min(1.0, f));
                int bx = L.laneX + (int)((viewW - barW) * f);
                p.fillRoundRect(bx, sy + 3, barW, scrollH - 6, 3, rgb(0x5a, 0x60, 0x68));
            } else {
                p.fillRoundRect(L.laneX, sy + 3, viewW - 4, scrollH - 6, 3,
                                rgb(0x33, 0x36, 0x3c));
            }
        }
    }

    // ---- tool strip down the left edge
    p.fillRect(0, top, L.toolStripW, L.timelineH, theme().panelAlt);
    p.vline(L.toolStripW - 1, top, lanesBottom, rgb(0x33, 0x36, 0x3a));
    {
        static const char* names[4] = {"سهم", "مشرط", "نص", "يد"};
        int ty = lanesTop + 6;
        for (int i = 0; i < 4; ++i) {
            bool on = activeTool_ == i;
            p.fillRoundRect(4, ty, L.toolStripW - 8, 26, 4, on ? rgb(0x3d, 0x5a, 0x78) : theme().border);
            uint32_t ic = on ? rgb(0xea, 0xf1, 0xf8) : rgb(0xa8, 0xb0, 0xba);
            static const Icon toolIcons[4] = {Icon::Select, Icon::Razor, Icon::Text, Icon::Hand};
            drawIcon(p, toolIcons[i], L.toolStripW / 2 - 8, ty + 5, 16, ic);
            addHot(4, ty, L.toolStripW - 8, 26, ActToolFirst + i, true);
            (void)names;
            ty += 30;
        }
    }

    // ---- tracks
    for (int i = 0; i < (int)model_.tracks.size(); ++i) {
        int ty = lanesTop + i * trackH_ - laneScrollY_;
        if (ty + trackH_ < lanesTop || ty > lanesBottom) continue;
        Track& tr = model_.tracks[i];
        int clipTop = std::max(ty, lanesTop);
        int clipBot = std::min(ty + trackH_, lanesBottom);
        if (clipBot <= clipTop) continue;

        bool selRow = (selTrack_ == i);
        // Neutral dark floor, header and lanes a shade apart: the colour in the
        // timeline belongs to the clips, not to the ground they sit on.
        p.fillRect(L.toolStripW, clipTop, L.laneX - L.toolStripW, clipBot - clipTop,
                   selRow ? rgb(0x24, 0x21, 0x26) : rgb(0x1e, 0x1b, 0x21));
        p.fillRect(L.laneX, clipTop, width_ - L.laneX, clipBot - clipTop,
                   selRow ? rgb(0x20, 0x1d, 0x23) : rgb(0x1a, 0x17, 0x1b));
        p.hline(0, width_, ty + trackH_ - 1, rgb(0x2c, 0x30, 0x35));
        if (selRow) p.fillRect(L.toolStripW, ty, 3, trackH_ - 1, kAccent);

        // Track head: label, then the switches Premiere puts there.
        if (ty >= lanesTop) {
            uint32_t kindColor = tr.kind == TrackKind::Audio ? rgb(0x5f, 0xa8, 0x7a) : rgb(0x54, 0x8e, 0xb4);
            // Fixed columns, each with its own reserved width, so a label and a
            // switch can never overlap.
            const int labelX = L.toolStripW + 4, labelW = 78;
            const int pitch = 22;
            int colX = labelX + labelW + 6;
            p.fillRoundRect(labelX, ty + 4, labelW, 18, 4, kindColor);
            // The name people read: "Video 1", "Audio 2", not a two-letter code.
            char fullName[24];
            // Numbered within its own kind: the third row can be "Audio 1" when
            // the two rows above it are video, which is how an editor reads it.
            int sameKind = 0;
            for (int k = 0; k <= i && k < (int)model_.tracks.size(); ++k)
                if (model_.tracks[k].kind == tr.kind) ++sameKind;
            snprintf(fullName, sizeof fullName, "%s %d",
                     tr.kind == TrackKind::Audio ? "Audio" : "Video", sameKind);
            std::string tn = p.fitText(fullName, 12, labelW - 8, true);
            p.textCentered(tn, labelX + labelW / 2, ty + 5, 12, rgb(0x0b, 0x0e, 0x12), true);
            // The kind of thing the row holds, drawn from the same item icon the
            // clip badge uses, so the row and its clips agree.
            if (style_) {
                Icon kicon = tr.kind == TrackKind::Audio ? Icon::ItemAudio : Icon::ItemVideo;
                drawIcon(p, kicon, labelX + labelW + 2, ty + 7, 12,
                         tr.kind == TrackKind::Audio ? goby::itemColor(1) : goby::itemColor(0));
            }
            // The targeted track is marked in the accent, so it is obvious where
            // a paste or a drop will land.
            if (selTrack_ == i) {
                // The target row carries a blue badge at its head, so it is clear
                // which track a paste, an insert or a drop lands on.
                // The targeted row is marked with an accent bar across its head.
                // The name pill already says "Video 2", so no second code badge
                // is drawn beside it: one label per row.
                p.fillRect(L.toolStripW, ty, L.laneX - L.toolStripW, 2, kAccent);
                p.fillRect(L.toolStripW, ty, 2, trackH_ - 1, kAccent);
            }
            auto swatch = [&](bool on) {
                if (on) p.fillRoundRect(colX - 2, ty + 4, 18, 18, 3, rgb(0x46, 0x51, 0x5e));
            };
            drawIcon(p, tr.locked ? Icon::Lock : Icon::Unlock, colX, ty + 5, 14,
                     tr.locked ? rgb(0xf0, 0xc8, 0x8a) : rgb(0x8b, 0x93, 0x9d));
            swatch(tr.locked);
            addHot(colX - 2, ty + 4, 18, 18, ActTrackLockFirst + i, true);
            colX += pitch;
            drawIcon(p, tr.hidden ? Icon::EyeOff : Icon::Eye, colX, ty + 5, 14,
                     tr.hidden ? rgb(0x7c, 0x84, 0x8e) : rgb(0xc6, 0xcd, 0xd6));
            swatch(tr.hidden);
            addHot(colX - 2, ty + 4, 18, 18, ActTrackHideFirst + i, true);
            colX += pitch;
            drawIcon(p, tr.mute ? Icon::SpeakerOff : Icon::Speaker, colX, ty + 5, 14,
                     tr.mute ? rgb(0xf0, 0xb0, 0xb0) : rgb(0x8b, 0x93, 0x9d));
            swatch(tr.mute);
            addHot(colX - 2, ty + 4, 18, 18, ActTrackMuteFirst + i, true);
            colX += pitch;
            drawIcon(p, Icon::Headphones, colX, ty + 5, 14,
                     tr.solo ? rgb(0xf0, 0xe0, 0xa0) : rgb(0x8b, 0x93, 0x9d));
            swatch(tr.solo);
            addHot(colX - 2, ty + 4, 18, 18, ActTrackSoloFirst + i, true);
            colX += pitch;
            if (tr.kind == TrackKind::Audio)
                drawIcon(p, Icon::Mic, colX, ty + 5, 14, rgb(0xa8, 0xb0, 0xba));
            colX += 16;
            // Pan for the whole layer: C in the middle, L## / R## when it sits
            // to a side. Dragging it moves the row across the field; the value
            // lives in the project and the mixer obeys it.
            if (trackH_ >= 44) {
                // Right-aligned in the head, so it always has room however many
                // switches a row carries.
                int pw = 54;
                int px2 = L.laneX - 8 - pw, py2 = ty + trackH_ - 21;
                bool centred = std::fabs(tr.pan) < 0.02;
                char pl[12];
                if (centred) snprintf(pl, sizeof pl, "C");
                else snprintf(pl, sizeof pl, "%s%02d", tr.pan < 0 ? "L" : "R",
                              (int)std::lround(std::fabs(tr.pan) * 100));
                p.fillRoundRect(px2, py2, pw, 16, 4,
                                centred ? rgb(0x33, 0x37, 0x3d) : rgb(0x2c, 0x4a, 0x38));
                p.textCentered(pl, px2 + pw / 2, py2 + 2, 10,
                               centred ? rgb(0xa8, 0xb0, 0xba) : rgb(0xa8, 0xe6, 0xc2), true);
                panChip_.push_back({i, px2, py2, pw, 16});
            }
            if (trackH_ >= 46 && colX < L.laneX - 30) {
                char info[32];
                snprintf(info, sizeof info, "%d مقطع", (int)tr.clips.size());
                p.text(info, colX, ty + trackH_ - 19, 10, rgb(0x76, 0x7e, 0x88));
            }
        }

        if (tr.hidden) continue;   // a hidden track shows its head, not its clips

        for (int ci = 0; ci < (int)tr.clips.size(); ++ci) {
            const Clip& c = tr.clips[ci];
            int x0 = xAtTime(c.start);
            int x1 = xAtTime(c.start + c.duration);
            int cw = std::max(6, x1 - x0);
            int cy = ty + 4, ch = trackH_ - 10;
            if (cy + ch < lanesTop || cy > lanesBottom) continue;
            bool sel = isSelected(c.id) || (selTrack_ == i && selClip_ == ci);
            // The colour says what the clip is: video, title, compound or audio.
            // Flat, one pixel of a lighter edge, no rounding and no shadow.
            uint32_t base;
            if (c.group != 0) base = rgb(0x33, 0x38, 0x0e);
            else if (c.kind == TrackKind::Audio) base = rgb(0x2a, 0x5c, 0x42);
            else if (c.type == ClipType::Text) base = rgb(0x52, 0x05, 0x62);
            else if (c.type == ClipType::Image) base = rgb(0x3e, 0x3a, 0x22);
            else base = rgb(0x3e, 0x14, 0x9d);
            p.fillRect(x0, cy, cw, ch, base);
            p.strokeRect(x0, cy, cw, ch, withAlpha(0xffffff, 44), 1);
            if (sel) p.strokeRect(x0, cy, cw, ch, rgb(0xc9, 0xb4, 0xff), 2);

            // Reserved bands inside the clip: a name strip on top, the picture
            // and the waveform below it. Nothing is painted on top of anything
            // else, at any zoom.
            int nameH = std::min(13, std::max(10, ch / 3));
            int bodyY = cy + nameH;
            int bodyH = ch - nameH;
            // A light wash behind the name, not a black bar: the clip's own colour
            // has to stay readable under it.
            p.fillRect(x0 + 1, cy + 1, cw - 2, nameH - 1, withAlpha(0x000000, 28));

            // Badges live at the right end of the name strip and are placed
            // before the name, so the name gets exactly the space that is left.
            int badgesW = 0;
            {
                // The text is owned: a badge used to point at a local buffer that
                // had already gone out of scope by the time it was drawn.
                struct Badge { std::string text; uint32_t bg; Icon icon; };
                std::vector<Badge> list;
                if (style_) {
                    // The kind first, so it is the leftmost badge and reads like
                    // a label on the clip rather than another status.
                    int kindIdx = c.type == ClipType::Text ? 2
                                : c.type == ClipType::Image ? 3
                                : c.type == ClipType::Chart ? 4
                                : c.kind == TrackKind::Audio ? 1 : 0;
                    Icon kicon = c.type == ClipType::Text ? Icon::ItemText
                               : c.type == ClipType::Image ? Icon::ItemImage
                               : c.type == ClipType::Chart ? Icon::ItemChart
                               : c.kind == TrackKind::Audio ? Icon::ItemAudio : Icon::ItemVideo;
                    list.push_back({"", goby::itemColor(kindIdx), kicon});
                }
                if (cw > 70) {
                    bool graded = std::fabs(c.grade.exposure) > 0.001 ||
                                  std::fabs(c.grade.saturation) > 0.001 ||
                                  std::fabs(c.grade.contrast) > 0.001 || c.grade.lumaKey > 0.0 ||
                                  c.grade.blur > 0.0 || c.grade.vignette > 0.0 ||
                                  !c.grade.lutPath.empty();
                    if (graded) list.push_back({"", rgb(0xb8, 0xd0, 0x8a), Icon::Fx});
                    if (!c.anim.empty() || !c.camera.empty())
                        list.push_back({"", rgb(0xff, 0xc8, 0x5a), Icon::Keyframe});
                    if (c.freeze) list.push_back({"", rgb(0xa8, 0xd8, 0xf0), Icon::Freeze});
                    else if (c.speed > 1.01 || c.speed < 0.99 || !c.speedKeys.empty()) {
                        char sp[16];
                        snprintf(sp, sizeof sp, "%.2fx", c.speed);
                        list.push_back({sp, rgb(0xc8, 0xc0, 0xff), Icon::Speed});
                    }
                    if (c.group != 0) list.push_back({"", rgb(0xd0, 0xd6, 0xdd), Icon::Chain});
                }
                int bx3 = x0 + cw - 4;
                for (auto it = list.rbegin(); it != list.rend(); ++it) {
                    int textW = it->text[0] ? p.textWidth(it->text, 9, true) + 2 : 0;
                    int iconW = nameH - 6;
                    int w = iconW + textW + 5;
                    if (bx3 - w < x0 + 4) break;
                    bx3 -= w;
                    p.fillRoundRect(bx3, cy + 1, w, nameH - 2, 3, it->bg);
                    drawIcon(p, it->icon, bx3 + 3, cy + 2, iconW, rgb(0x0e, 0x11, 0x14));
                    if (it->text[0])
                        p.text(it->text, bx3 + 4 + iconW, cy + 2, 9, rgb(0x0e, 0x11, 0x14), true);
                    bx3 -= 2;
                    badgesW += w + 2;
                }
            }

            // Filmstrip inside video clips, in the body band only.
            if (c.type == ClipType::Video && c.kind == TrackKind::Video && cw > 40 && bodyH > 12) {
                const std::vector<Thumb>& strip = thumbStripFor(c);
                if (!strip.empty()) {
                    const Thumb& t0 = strip.front();
                    int tw = std::max(18, bodyH * t0.w / std::max(1, t0.h));
                    int slots = std::max(1, (cw - 2) / (tw + 1));
                    for (int k = 0; k < slots; ++k) {
                        int tx2 = x0 + 1 + k * (tw + 1);
                        if (tx2 + tw > x0 + cw - 1) break;
                        const Thumb& t = strip[(size_t)k % strip.size()];
                        p.drawImageFit(t.px.data(), t.w, t.h, tx2, bodyY, tw, bodyH);
                    }
                }
            }

            // A chart clip shows its own picture in the body band, the way a
            // video clip shows its frames.
            if (c.type == ClipType::Chart && cw > 40 && bodyH > 12) {
                const std::vector<uint32_t>& th = chartThumbFor(c);
                if (!th.empty()) {
                    int tw2 = std::max(40, bodyH * 16 / 9);
                    int slots = std::max(1, (cw - 2) / (tw2 + 1));
                    for (int k = 0; k < slots && k < 3; ++k) {
                        int tx2 = x0 + 1 + k * (tw2 + 1);
                        if (tx2 + tw2 > x0 + cw - 1) break;
                        p.drawImageFit(th.data(), 192, 108, tx2, bodyY, tw2, bodyH);
                    }
                }
            }

            // The three envelope strips and the fade curve, drawn last so they
            // sit on top of the picture band and never under the name strip.
            drawClipEnvelopes(p, c, x0, cy, cw, ch);

            // Waveform in the body band, never under the name strip.
            const std::vector<float>& clipPeaks = waveFor(c.srcPath);
            bool hasSound = false;
            float peakMax = 0.0f;
            for (float v : clipPeaks) {
                if (v > 0.002f) hasSound = true;
                if (v > peakMax) peakMax = v;
            }
            if (peakMax > 0.0f) peakMax = 1.0f / peakMax;
            if (hasSound && cw > 12 && bodyH > 6) {
                bool audioRow = c.kind == TrackKind::Audio;
                int laneH = audioRow ? bodyH - 1 : std::max(8, bodyH * 2 / 3);
                int baseY = cy + ch - 1;
                if (!audioRow) p.fillRect(x0 + 1, baseY - laneH, cw - 2, laneH, withAlpha(0x000000, 130));
                double fileDur = c.inPoint + c.duration;
                for (const auto& tr2 : model_.tracks)
                    for (const auto& c2 : tr2.clips)
                        if (c2.srcPath == c.srcPath) fileDur = std::max(fileDur, c2.inPoint + c2.duration);
                int bars = std::max(1, cw - 4);
                for (int b = 0; b < bars; ++b) {
                    double srcT = c.inPoint + (double)b / bars * c.duration;
                    size_t pi = clipPeaks.empty() || fileDur <= 0.0
                                    ? 0
                                    : (size_t)(srcT / fileDur * clipPeaks.size());
                    float v = clipPeaks.empty() ? 0.2f : clipPeaks[std::min(clipPeaks.size() - 1, pi)];
                    int bh = std::max(1, (int)(std::min(1.0f, v * peakMax) * (laneH - 1)));
                    p.fillRect(x0 + 2 + b, baseY - bh, 1, bh,
                               audioRow ? rgb(0xa6, 0xf5, 0xc4) : rgb(0xd6, 0xf4, 0xff));
                }
            }

            // The name gets the space the badges left, and stops at the edge of
            // the lane: a clip that runs past the right of the window never puts
            // its label outside the panel.
            int visRight = std::min(x0 + cw, width_ - 4);
            if (cw > 24 && visRight - (x0 + 6) > 16) {
                int nameW = std::min(cw - 8 - badgesW, visRight - (x0 + 6) - 4);
                std::string label = p.fitText(c.name, 11, nameW);
                if (!label.empty()) p.text(label, x0 + 6, cy + 1, 11, rgb(0xf2, 0xf6, 0xfa));
            }
            // A clip that carries a look says so, at its end: fx.
            {
                bool hasFx = c.grade.keyTolerance > 0.001 || c.grade.blur > 0.01 ||
                             c.grade.glow > 0.01 || c.grade.vignette > 0.01 ||
                             c.grade.grain > 0.01 || c.grade.pixelate > 0.01 ||
                             c.grade.vhs > 0.01 || !c.grade.lutPath.empty() ||
                             c.grade.skinFix > 0.001 || c.grade.exposure != 0.0 ||
                             c.grade.contrast != 0.0 || c.grade.saturation != 0.0;
                if (hasFx && cw > 44) {
                    int fxw = p.textWidth("fx", 9, true) + 8;
                    // The badge sits at the clip's end, but never past the edge of
                    // the lane: a clip that runs off the window keeps it visible.
                    int fxX = std::min(x0 + cw, width_ - 4) - fxw - 1;
                    if (fxX > x0 + 2) {
                        p.fillRect(fxX, cy + 1, fxw, nameH - 1, withAlpha(0x000000, 70));
                        p.textCentered("fx", fxX + fxw / 2, cy + 1, 9, rgb(0xd8, 0xd2, 0xf5), true);
                    }
                }
            }
            // Duration only when there is a body band with room for it.
            if (cw > 110 && bodyH > 16 && !hasSound && x0 + 6 < width_ - 40) {
                char dur[24];
                snprintf(dur, sizeof dur, "%.1fث", c.duration);
                p.text(dur, x0 + 6, cy + ch - 13, 10, rgb(0xd6, 0xdd, 0xe6));
            }
        }

        // The divider between rows is the resize handle, and it says so: a
        // three-dot grip in the head, lit while the pointer is near it.
        {
            int dy0 = ty + trackH_ - 1;
            bool near = std::abs(mouseY_ - dy0) <= 4 && mouseX_ < L.laneX && mouseY_ >= lanesTop;
            if (near) p.fillRect(L.toolStripW, dy0 - 1, L.laneX - L.toolStripW, 3, rgb(0x5a, 0x8f, 0xb8));
            for (int g = 0; g < 3; ++g)
                p.fillRect(L.toolStripW + 10 + g * 5, dy0 - 1, 3, 2,
                           near ? rgb(0xdf, 0xea, 0xf4) : rgb(0x6a, 0x71, 0x7a));
        }
        int dy = ty + trackH_ - 1;
        if (dy > lanesTop && dy < lanesBottom)
            p.hline(L.toolStripW, L.laneX, dy, rgb(0x33, 0x37, 0x3c));
    }

    // Marker lines run down the lanes only, never through the ruler labels.
    for (const auto& mk : model_.markers) {
        int mx = xAtTime(mk.t);
        if (mx < L.laneX) continue;
        p.vline(mx, lanesTop, lanesBottom, withAlpha(rgb(0x8c, 0x6a, 0x4e), 150));
    }

    // The strip under the last lane is a button, not dead space.
    {
        int ay = lanesTop + contentH - laneScrollY_;
        if (ay + 26 < lanesBottom) {
            p.fillRect(L.toolStripW, ay, L.laneX - L.toolStripW, 26, theme().panelAlt);
            p.textRight("+ مسار جديد", L.laneX - 12, ay + 6, 11, rgb(0x9c, 0xa4, 0xae));
            p.fillRect(L.laneX, ay, width_ - L.laneX, 26, rgb(0x1d, 0x20, 0x23));
            addHot(L.toolStripW, ay, L.laneX - L.toolStripW, 26, ActAddVideoTrack, true);
        }
    }

    if (snapLine_) {
        int sx = xAtTime(snapLineT_);
        if (sx >= L.laneX) {
            p.vline(sx, lanesTop, lanesBottom, rgb(0xff, 0xd0, 0x6a));
            p.fillRoundRect(sx - 4, lanesTop + 2, 8, 8, 2, rgb(0xff, 0xd0, 0x6a));
        }
    }

    if (drag_ == Drag::Rubber) {
        int bx0 = std::min(bandX0_, bandX1_), bx1 = std::max(bandX0_, bandX1_);
        int by0 = std::max(lanesTop, std::min(bandY0_, bandY1_));
        int by1 = std::min(lanesBottom, std::max(bandY0_, bandY1_));
        p.fillRectAlpha(bx0, by0, std::max(1, bx1 - bx0), std::max(1, by1 - by0), 0x6aa0ff, 40);
        p.strokeRect(bx0, by0, std::max(1, bx1 - bx0), std::max(1, by1 - by0), rgb(0x6a, 0xa0, 0xff));
    }

    // Razor cursor: a blade line exactly where the cut will land, snapped the
    // same way the cut itself snaps.
    if (activeTool_ == 1 && mouseX_ >= L.laneX && mouseY_ >= lanesTop && mouseY_ <= lanesBottom) {
        double t = timeAtX(mouseX_);
        if (snapEnabled_) t = model_.snap(t, snapPixels_ / zoom_, nullptr);
        int rx2 = xAtTime(t);
        p.vline(rx2, lanesTop, lanesBottom, rgb(0xff, 0xe0, 0x8a));
        p.fillRect(rx2 - 1, mouseY_ - 9, 2, 8, rgb(0xff, 0xe0, 0x8a));
        p.fillRect(rx2 - 5, mouseY_ - 1, 10, 2, rgb(0xff, 0xe0, 0x8a));
    }

    int px = xAtTime(currentTime());
    if (px >= L.laneX) {
        p.vline(px, top + 2, lanesBottom, rgb(0xd8, 0x6a, 0x4a));
        p.fillTriangle(px - 5, top + 1, px + 5, top + 1, px, top + 9, rgb(0xd8, 0x6a, 0x4a));
    }
}

const std::vector<uint32_t>& App::chartThumbFor(const Clip& c) {
    static const std::vector<uint32_t> empty;
    if (c.type != ClipType::Chart) return empty;
    auto it = chartThumbs_.find(c.id);
    if (it != chartThumbs_.end()) return it->second;
    const int tw = 192, th = 108;
    std::vector<uint32_t> px((size_t)tw * th, 0xff101418u);
    Painter tp(px.data(), tw, th);
    tp.setFont(&font_);
    tp.setShaper(&shaper_);
    Chart shown = c.chart;
    shown.boxW = 0.92;
    shown.boxH = 0.92;
    drawChart(tp, shown, 0, 0, tw, th, shown.enterSeconds + shown.holdSeconds * 0.5);
    auto res = chartThumbs_.emplace(c.id, std::move(px));
    return res.first->second;
}

bool App::toolPanelRect(const Layout& L, int* x, int* y, int* w, int* h) const {
    if (openToolModule_ < 0) return false;
    ToolModule* tool = ToolRegistry::instance().get(openToolModule_);
    if (!tool || !tool->isOpen()) return false;
    if (tool->wantsFullPreview()) {
        // The tool asked for the whole preview: it gets the frame's own area.
        *x = L.previewX;
        *y = L.previewY;
        *w = L.previewW;
        *h = L.previewH;
        return true;
    }
    int hh = std::min(320, (int)(L.previewH * 0.62));
    if (hh < 120) hh = std::min(L.previewH, 120);
    *x = L.previewX;
    *y = L.previewY + L.previewH - hh;
    *w = L.previewW;
    *h = hh;
    return true;
}

bool App::toolTakesMouse(int x, int y, bool down, bool shift) {
    Layout L = layout();
    int px, py, pw, ph;
    if (!toolPanelRect(L, &px, &py, &pw, &ph)) return false;
    if (x < px || x >= px + pw || y < py || y >= py + ph) return false;
    ToolModule* tool = ToolRegistry::instance().get(openToolModule_);
    if (!tool) return false;
    dirty_ = true;
    tool->onMouse(x, y, 1, down, shift);
    return true;
}

void App::drawToolPanel(Painter& p, const Layout& L) {
    int x = 0, y = 0, w = 0, h = 0;
    if (!toolPanelRect(L, &x, &y, &w, &h)) return;
    ToolModule* tool = ToolRegistry::instance().get(openToolModule_);
    if (!tool) return;
    // The panel sits along the bottom of the preview, inside the app, so the
    // tool works where the user is looking.
    p.fillRect(x, y, w, h, rgb(0x1d, 0x21, 0x26));
    p.hline(x, x + w, y, rgb(0x33, 0x37, 0x3c));
    tool->drawPanel(&p, x, y, w, h);
}

void App::drawMotionPath(Painter& p, const Layout& L) {
    // The path of the selected clip's transform keyframes, drawn over the
    // picture: the move is visible and its points can be dragged.
    Clip* c = selectedClip();
    if (!c || !showMotionPath_ || c->anim.empty() || previewFrame_[2] <= 0) return;
    int rx = previewFrame_[0], ry = previewFrame_[1];
    int rw = previewFrame_[2], rh = previewFrame_[3];
    auto toX = [&](double fx) { return rx + (int)(fx * rw); };
    auto toY = [&](double fy) { return ry + (int)(fy * rh); };
    for (size_t i = 0; i + 1 < c->anim.size(); ++i) {
        int x0 = toX(c->anim[i].posX), y0 = toY(c->anim[i].posY);
        int x1 = toX(c->anim[i + 1].posX), y1 = toY(c->anim[i + 1].posY);
        // Dotted line, drawn as short segments: reads as a path, not a shape.
        int steps = std::max(2, (int)(std::hypot(x1 - x0, y1 - y0) / 8));
        for (int k = 0; k < steps; k += 2) {
            int ax = x0 + (x1 - x0) * k / steps, ay = y0 + (y1 - y0) * k / steps;
            int bx = x0 + (x1 - x0) * (k + 1) / steps, by = y0 + (y1 - y0) * (k + 1) / steps;
            p.fillRect(std::min(ax, bx), std::min(ay, by), std::max(1, std::abs(bx - ax)),
                       std::max(1, std::abs(by - ay)), rgb(0xff, 0xc8, 0x5a));
        }
    }
    for (size_t i = 0; i < c->anim.size(); ++i) {
        int x = toX(c->anim[i].posX), y = toY(c->anim[i].posY);
        p.fillRoundRect(x - 5, y - 5, 10, 10, 5, rgb(0x10, 0x14, 0x18));
        p.fillRoundRect(x - 4, y - 4, 8, 8, 4, rgb(0xff, 0xc8, 0x5a));
    }
}

void App::drawExportDialog(Painter& p, const Layout& L) {
    (void)L;
    int w = 600, h = 500;
    int x = (width_ - w) / 2, y = (height_ - h) / 2;
    p.fillRectAlpha(0, 0, width_, height_, 0x000000, 150);
    p.fillRect(x, y, w, h, kMenuBg);
    p.strokeRect(x, y, w, h, kBorder);
    p.textRight("تصدير", x + w - 20, y + 16, 14, kText, true);
    p.hline(x + 16, x + w - 16, y + 46, kBorder);

    // Format first: it decides what the rest of the dialog means.
    p.textRight("الصيغة", x + w - 20, y + 58, 12, kTextDim, true);
    // The audio chip says what will really be written: MP3 when this build can,
    // otherwise AAC in an .m4a file, so the button is never a dead end.
    std::string mp3Label = audioOnlyLabel();
    const char* formats[4] = {"MP4 فيديو", "WAV صوت", mp3Label.c_str(), "GIF متحرك"};
    int bx = x + w - 20;
    for (int i = 0; i < 4; ++i) {
        int bw = p.textWidth(formats[i], 12, true) + 24;
        bool on = exportFormat_ == i;
        p.fillRoundRect(bx - bw, y + 78, bw, 30, 6, on ? rgb(0x2c, 0x4a, 0x38) : kPanel);
        p.textCentered(formats[i], bx - bw / 2, y + 85, 12, on ? rgb(0xa8, 0xe6, 0xc2) : kText, true);
        addHot(bx - bw, y + 78, bw, 30, ActExportFormatNext, true);
        bx -= bw + 8;
    }

    bool visual = exportFormat_ != 1 && exportFormat_ != 2;

    // Size presets (publish-ready shapes included).
    if (visual) {
        p.textRight("المقاس", x + w - 20, y + 120, 12, kTextDim, true);
        // Left-to-right marks hold each size together inside the Arabic label.
        static const char* names[4] = {"\u200e1920×1080\u200e يوتيوب", "\u200e1280×720\u200e",
                                       "\u200e1080×1920\u200e تيك توك", "\u200e1080×1080\u200e"};
        int sx = x + w - 20;
        for (int i = 0; i < 4; ++i) {
            int bw = p.textWidth(names[i], 12, true) + 20;
            bool on = (exportPreset_ == i);
            p.fillRoundRect(sx - bw, y + 140, bw, 30, 6, on ? rgb(0x2c, 0x4a, 0x38) : kPanel);
            p.textCentered(names[i], sx - bw / 2, y + 147, 12, on ? rgb(0xa8, 0xe6, 0xc2) : kText, true);
            addHot(sx - bw, y + 140, bw, 30, ActExportPreset1 + i, true);
            sx -= bw + 8;
        }
        // Quality and frame rate on one row.
        p.textRight("الجودة", x + w - 20, y + 182, 12, kTextDim, true);
        static const char* q[3] = {"عالية", "متوسطة", "صغيرة"};
        int qx = x + w - 20;
        for (int i = 0; i < 3; ++i) {
            int bw = p.textWidth(q[i], 12, true) + 22;
            bool on = exportQuality_ == i;
            p.fillRoundRect(qx - bw, y + 200, bw, 28, 6, on ? rgb(0x2c, 0x4a, 0x38) : kPanel);
            p.textCentered(q[i], qx - bw / 2, y + 206, 12, on ? rgb(0xa8, 0xe6, 0xc2) : kText, true);
            addHot(qx - bw, y + 200, bw, 28, ActExportQualityNext, true);
            qx -= bw + 8;
        }
        p.textRight("الإطارات", x + 300, y + 182, 12, kTextDim, true);
        p.fillRoundRect(x + 254, y + 200, 30, 28, 6, kPanel);
        p.textCentered("+", x + 269, y + 206, 14, kText, true);
        addHot(x + 254, y + 200, 30, 28, ActExportFpsUp, true);
        p.fillRoundRect(x + 196, y + 200, 54, 28, 6, kPanelAlt);
        p.textCentered(std::to_string(exportFps_), x + 223, y + 206, 12, kText, true);
        p.fillRoundRect(x + 162, y + 200, 30, 28, 6, kPanel);
        p.textCentered("-", x + 177, y + 206, 14, kText, true);
        addHot(x + 162, y + 200, 30, 28, ActExportFpsDown, true);
    }

    int rowY = visual ? y + 240 : y + 120;
    // Range.
    p.textRight("المدى", x + w - 20, rowY, 12, kTextDim, true);
    const char* rangeText = exportRange_ == 0 ? "المشروع كله" : "من المؤشر لآخر الفيديو";
    int rw2 = p.textWidth(rangeText, 12, true) + 26;
    p.fillRoundRect(x + w - 20 - rw2, rowY + 18, rw2, 30, 6, kPanel);
    p.textCentered(rangeText, x + w - 20 - rw2 / 2, rowY + 25, 12, kText, true);
    addHot(x + w - 20 - rw2, rowY + 18, rw2, 30, ActExportRangeNext, true);

    // Output path.
    int pathY = rowY + 66;
    p.textRight("مكان الحفظ", x + w - 20, pathY, 12, kTextDim, true);
    int px = x + 16, pw = w - 36;
    p.fillRect(px, pathY + 20, pw, 30, pathFocused_ ? rgb(0x2a, 0x33, 0x40) : kPanelAlt);
    if (pathFocused_) p.strokeRect(px, pathY + 20, pw, 30, kAccent);
    ExportOptions opts = exportOptions();
    std::string shown = opts.path;
    while (p.textWidth(shown, 12) > pw - 16 && shown.size() > 4) shown.erase(0, 1);
    p.text(shown, px + 8, pathY + 27, 12, kText);
    addHot(px, pathY + 20, pw, 30, ActExportFocusPath, true);
    p.textRight(pathFocused_ ? "اكتب المسار، Backspace بيمسح" : "دوس على المسار عشان تغيّره",
                x + w - 20, pathY + 56, 10, kTextDim);

    // The estimate the user reads before committing: length, frames, size.
    ExportEstimate est = estimateExport(model_, opts);
    p.fillRoundRect(x + 16, pathY + 76, w - 36, 44, 6, kPanel);
    p.textRight(est.summary(), x + w - 28, pathY + 84, 12, kText, true);
    // When the range is narrower than the project, both numbers are shown: what
    // the project is, and what this export will be.
    double actualLen = model_.duration();
    if (std::fabs(est.duration - actualLen) > 0.05) {
        char lenLine[160];
        snprintf(lenLine, sizeof lenLine, "المشروع %.1f ث · اللى هيتصدّر %.1f ث", actualLen,
                 est.duration);
        p.textRight(lenLine, x + w - 28, pathY + 112, 11, kTextDim);
    }
    std::string codecLine = "الكوديك: " + est.codec;
    if (est.gpuUsed) codecLine += " (كرت الشاشة)";
    if (exportFormat_ == 0) codecLine += settings_.gpu ? " · GPU مفعّل" : " · CPU";
    p.textRight(codecLine, x + w - 28, pathY + 102, 10, kTextDim);

    // Buttons.
    int by = y + h - 52;
    int bw2 = 116;
    p.fillRoundRect(x + w - 20 - bw2, by, bw2, 34, 7, kAccent);
    p.textCentered(exporting_ ? "جاري…" : "ابدأ التصدير", x + w - 20 - bw2 / 2, by + 8, 13,
                   rgb(0x0d, 0x12, 0x18), true);
    addHot(x + w - 20 - bw2, by, bw2, 34, ActExportStart, !exporting_);
    p.fillRoundRect(x + w - 32 - bw2 * 2, by, bw2, 34, 7, kPanel);
    p.textCentered("إلغاء", x + w - 32 - bw2 - bw2 / 2, by + 8, 13, kText);
    addHot(x + w - 32 - bw2 * 2, by, bw2, 34, ActExportCancel, true);
    if (exportFinished_) {
        p.fillRoundRect(x + w - 44 - bw2 * 3, by, bw2, 34, 7, kPanel);
        p.textCentered("افتح المجلد", x + w - 44 - bw2 * 3 + bw2 / 2, by + 8, 12, kText, true);
        addHot(x + w - 44 - bw2 * 3, by, bw2, 34, ActExportReveal, true);
    }
    if (exporting_) {
        int barW = w - 36;
        p.fillRect(x + 16, by + 40, barW, 6, kPanelAlt);
        p.fillRect(x + 16, by + 40, (int)(barW * exportProgress_.load()), 6, kAccent);
        // The speed and the time left, from what has actually been encoded so
        // far: no guess before the first frames are through.
        double now = std::chrono::duration<double>(
                         std::chrono::steady_clock::now().time_since_epoch()).count();
        ExportPace pace = exportPace(exportProgress_.load(), now - exportStartedAt_,
                                     exportTotalFrames_);
        if (pace.known) {
            char line[128];
            snprintf(line, sizeof line, "%.1f إطار/ث · باقى %.0f ث", pace.fps, pace.remaining);
            p.textRight(line, x + w - 20, by + 52, 11, kTextDim);
        } else {
            p.textRight("بحسب السرعة…", x + w - 20, by + 52, 11, kTextDim);
        }
    } else if (!exportStatus_.empty()) {
        p.textRight(exportStatus_, x + w - 20, by + 6, 10, exportOk_ ? kGreen : rgb(0xe0, 0x9a, 0x9a));
    }
}

void App::drawSettingsDialog(Painter& p, const Layout& L) {
    (void)L;
    int w = 560, h = 520;
    int x = (width_ - w) / 2, y = (height_ - h) / 2;
    p.fillRectAlpha(0, 0, width_, height_, 0x000000, 150);
    p.fillRect(x, y, w, h, kMenuBg);
    p.strokeRect(x, y, w, h, kBorder);
    p.textRight("الإعدادات", x + w - 20, y + 16, 14, kText, true);
    p.hline(x + 16, x + w - 16, y + 46, kBorder);

    int row = 0;
    auto rowY = [&](int i) { return y + 60 + i * 34; };
    auto label = [&](const char* t) { p.textRight(t, x + w - 20, rowY(row) + 6, 12, kTextDim, true); };
    // A stepper: minus on the left of the value, plus on the right.
    auto stepper = [&](const std::string& value, int downAction, int upAction) {
        int vy = rowY(row);
        int vx = x + w - 20;
        int vw = 150;
        p.fillRoundRect(vx - vw, vy, vw, 28, 6, kPanelAlt);
        p.textCentered(value, vx - vw / 2, vy + 6, 12, kText, true);
        p.fillRoundRect(vx - vw - 32, vy, 28, 28, 6, kPanel);
        p.textCentered("-", vx - vw - 18, vy + 5, 14, kText, true);
        addHot(vx - vw - 32, vy, 28, 28, downAction, true);
        p.fillRoundRect(vx - vw - 68, vy, 28, 28, 6, kPanel);
        p.textCentered("+", vx - vw - 54, vy + 5, 14, kText, true);
        addHot(vx - vw - 68, vy, 28, 28, upAction, true);
        ++row;
    };
    auto toggle = [&](const std::string& value, int action, bool on) {
        int vy = rowY(row);
        int vx = x + w - 20;
        int vw = 150;
        p.fillRoundRect(vx - vw, vy, vw, 28, 6, on ? rgb(0x2c, 0x4a, 0x38) : kPanel);
        p.textCentered(value, vx - vw / 2, vy + 6, 12, on ? rgb(0xa8, 0xe6, 0xc2) : kText, true);
        addHot(vx - vw, vy, vw, 28, action, true);
        ++row;
    };
    auto pathRow = [&](const std::string& value, int action, int focusIndex) {
        int vy = rowY(row);
        int vx = x + w - 20;
        int vw = 300;
        bool focused = settingsFocus_ == focusIndex;
        p.fillRoundRect(vx - vw, vy, vw, 28, 6, focused ? rgb(0x2a, 0x33, 0x40) : kPanelAlt);
        if (focused) p.strokeRect(vx - vw, vy, vw, 28, kAccent);
        std::string shown = value.empty() ? "جانب البرنامج" : value;
        while (p.textWidth(shown, 11) > vw - 16 && shown.size() > 3) shown.erase(0, 1);
        p.textRight(shown, vx - 8, vy + 7, 11, kText);
        addHot(vx - vw, vy, vw, 28, action, true);
        ++row;
    };

    label("مقاس الكانفس");
    {
        char buf[32];
        snprintf(buf, sizeof buf, "%d×%d", settings_.canvasW, settings_.canvasH);
        stepper(buf, ActSetCanvasNext, ActSetCanvasNext);
    }
    label("الإطارات فى الثانية");
    {
        char buf[16];
        snprintf(buf, sizeof buf, "%d", (int)std::lround(settings_.fps));
        stepper(buf, ActSetFpsDown, ActSetFpsUp);
    }
    label("مدة الصورة الافتراضية");
    {
        char buf[24];
        snprintf(buf, sizeof buf, "%.1f ث", settings_.defaultImageSeconds);
        stepper(buf, ActSetImageDurDown, ActSetImageDurUp);
    }
    label("مدة النص الافتراضية");
    {
        char buf[24];
        snprintf(buf, sizeof buf, "%.1f ث", settings_.defaultTextSeconds);
        stepper(buf, ActSetTextDurDown, ActSetTextDurUp);
    }
    label("الحفظ التلقائى كل");
    {
        char buf[24];
        snprintf(buf, sizeof buf, "%d ث", settings_.autosaveSeconds);
        stepper(buf, ActSetAutosaveDown, ActSetAutosaveUp);
    }
    label("مكان الحفظ التلقائى");
    pathRow(settings_.autosaveDir, ActSettingsFocusAuto, 0);
    label("المحاذاة");
    toggle(settings_.snap ? "مفعّلة" : "مقفولة", ActSetSnapToggle, settings_.snap);
    label("مسافة المحاذاة");
    {
        char buf[24];
        snprintf(buf, sizeof buf, "%.0f بكسل", settings_.snapDistance);
        stepper(buf, ActSetSnapDistDown, ActSetSnapDistUp);
    }
    label(T(Str::Language));
    toggle(settings_.language == "ar" ? T(Str::Arabic) : T(Str::English), ActSetLanguageNext, true);
    label("البالِت");
    toggle(theme().name, ActSetThemeNext, true);
    label("مجلد الملفات المؤقتة");
    pathRow(settings_.tempDir, ActSettingsFocusTemp, 1);
    label("التصدير");
    toggle(settings_.gpu ? "كرت الشاشة (GPU)" : "المعالج (CPU)", ActSetGpu, settings_.gpu);

    int by = y + h - 52;
    int bw = 130;
    p.fillRoundRect(x + w - 20 - bw, by, bw, 34, 7, kAccent);
    p.textCentered("تم", x + w - 20 - bw / 2, by + 8, 13, rgb(0x0d, 0x12, 0x18), true);
    addHot(x + w - 20 - bw, by, bw, 34, ActSettingsClose, true);
    p.textRight("الإعدادات بتتحفظ لوحدها لما تدوس تم", x + w - 36 - bw, by + 10, 10, kTextDim);
}

void App::openDialog(DialogMode mode) {
    dialogMode_ = mode;
    dialogFocused_ = true;
    dialogPath_.clear();
    if (mode == DialogMode::Image || mode == DialogMode::Srt || mode == DialogMode::Media ||
        mode == DialogMode::TextFile) {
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

    if ((mode == DialogMode::Media || mode == DialogMode::TextFile) && !value.empty()) {
        importPath(value);
    } else if (mode == DialogMode::Image && track >= 0 && !value.empty()) {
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
    } else if (dialogMode_ == DialogMode::Media) {
        title = "استيراد فيديو أو صوت";
        hint = "مسار الملف — بيتحط عند المؤشر وبيدخل المكتبة";
    } else if (dialogMode_ == DialogMode::TextFile) {
        title = "استيراد نص من ملف";
        hint = "ملف .txt — بيتقسم لمقاطع نصية";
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
    drawLogoMark(p, font_, shaper_, x + w / 2 - 34, y + 12, 68);
    p.textCentered(kAppName, x + w / 2, y + 88, 20, kText, true);
    p.textCentered("0.3.0  ·  محرر فيديو مكتوب بـ++C", x + w / 2, y + 58, 12, kTextDim);
    p.textCentered("نافذة ومحرك رسم خاص بالبرنامج، بدون متصفح", x + w / 2, y + 82, 12, kTextDim);
    p.textCentered("HarfBuzz + FriBidi للنص العربي", x + w / 2, y + 104, 12, kTextDim);
    int bw = 96;
    p.fillRoundRect(x + w / 2 - bw / 2, y + h - 52, bw, 30, 6, kPanelAlt);
    p.textCentered("إغلاق", x + w / 2, y + h - 45, 12, kText, true);
    addHot(x + w / 2 - bw / 2, y + h - 52, bw, 30, ActAbout, true);
}

} // namespace goby
