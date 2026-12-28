// The editor shell: layout, input, playback state and drawing. It talks to the
// model (core), the decoders (media) and a platform window, and owns no OS code.
#pragma once

#include "core/FadePresets.h"
#include "core/Model.h"
#include "core/Presets.h"
#include "core/Versions.h"
#include "core/Settings.h"
#include "tools/ToolModule.h"
#include "media/Exporter.h"
#include "media/Streams.h"
#include "platform/Window.h"
#include "ui/Compositor.h"
#include "ui/Painter.h"
#include "ui/TextShaper.h"

#include <atomic>
#include <unordered_map>
#include <chrono>
#include <mutex>
#include <map>
#include <cmath>
#include <string>
#include <thread>
#include <atomic>
#include <vector>

namespace goby {

// The name the program shows to people. The repository, the files and the
// targets keep their old names; only what the user reads is GM.
constexpr const char* kAppName = "GM";

// The arithmetic behind the shared value slider: a horizontal drag maps to a
// value, Shift makes it ten times finer, and the result lands on the step and
// inside the range. Kept free so it can be tested without a window.
double sliderValueFromDrag(double startValue, double lo, double hi, double step, int dx,
                           bool fine);

// Everything the user can trigger from a menu, a toolbar button or a panel row.
enum Action {
    ActNone = 0,
    ActQuit,
    ActPlayPause,
    ActGoStart,        // back to the first frame of the content
    ActStepBack,       // one frame back
    ActStepForward,    // one frame forward
    ActSplit,
    ActDuplicate,
    ActDelete,
    ActZoomIn,
    ActZoomOut,
    ActToggleSnap,
    ActAddVideoTrack,
    ActAddAudioTrack,
    ActAddText,
    ActTextEdit,
    ActTextBigger,
    ActTextSmaller,
    ActAbout,
    ActExport,
    ActExportStart,
    ActExportCancel,
    ActExportPreset1,
    ActExportPreset2,
    ActExportPreset3,
    ActExportPreset4,
    ActExportFpsDown,
    ActExportFpsUp,
    ActExportFocusPath,
    ActImportImage,
    ActImportFocusPath,
    ActImportStart,
    ActImportCancel,
    ActUndo,
    ActRedo,
    ActSaveProject,
    ActOpenProject,
    ActPropStartDown, ActPropStartUp,
    ActPropDurDown, ActPropDurUp,
    ActPropInDown, ActPropInUp,
    ActTextAlignNext, ActTextColorNext, ActTextPosUp, ActTextPosDown,
    ActTransitionFirst,   // ActTransitionFirst + n -> TransitionType(n + 1)
    ActTransitionFade = ActTransitionFirst,
    ActTransitionSlideL,
    ActTransitionSlideR,
    ActTransitionZoomIn,
    ActTransitionWipeL,
    ActTransitionIris,
    ActTransitionBlindsH,
    ActTransitionSpin,
    ActTransitionBlur,
    ActTransitionNone,
    ActCamFirst,          // ActCamFirst + n -> camera preset n
    ActCamStill = ActCamFirst,
    ActCamPush,
    ActCamPull,
    ActCamPan,
    ActCamTilt,
    ActCamTravel,
    ActScaleUp, ActScaleDown, ActOpacityUp, ActOpacityDown,
    ActTextStyleFirst,      // ActTextStyleFirst + n applies preset n
    ActTextLong,
    ActSrtImport,
    ActExportAss,
    ActSafeAreas,
    ActSaveTemplate,
    ActLoadTemplate,
    ActSwapMedia,
    ActGainUp, ActGainDown, ActFadeInUp, ActFadeInDown, ActFadeOutUp, ActFadeOutDown,
    ActGateUp, ActGateDown, ActBassUp, ActBassDown, ActTrebleUp, ActTrebleDown,
    ActCompUp, ActCompDown, ActNormalize, ActDetectBeats, ActExportWav,
    ActMasterUp, ActMasterDown,
    ActThemeDark, ActThemeNeutral,
    ActExpUp, ActExpDown, ActContrastUp, ActContrastDown, ActSatUp, ActSatDown,
    ActTempUp, ActTempDown, ActGammaUp, ActGammaDown,
    ActKeyUp, ActKeyDown, ActBlurUp2, ActBlurDown2, ActGlowUp2, ActGlowDown2,
    ActVignetteUp, ActVignetteDown, ActGrainUp, ActGrainDown, ActPixelUp, ActPixelDown,
    ActScopes,
    ActImportLut,
    ActAddKey, ActClearKeys, ActBehaviorIn, ActBehaviorOut, ActBehaviorWhile,
    ActSpeedUp, ActSpeedDown, ActFreeze, ActKeepPitch, ActLumaUp, ActLumaDown,
    ActLightToggle, ActLightReset, ActLightColourFirst, ActLightColourLast = ActLightColourFirst + 5,
    ActPresetsOpen, ActPresetsClose, ActPresetTabFirst, ActPresetTabLast = ActPresetTabFirst + 7,
    // The left tab strip: one action per tab, so the drawn tab and the click
    // that selects it are the same rectangle (they drifted apart before).
    ActTabFirst, ActTabLast = ActTabFirst + 4,
    ActPresetApplyFirst, ActPresetApplyLast = ActPresetApplyFirst + 11,
    ActCurveShadowsUp, ActCurveShadowsDown, ActCurveMidsUp, ActCurveMidsDown,
    ActCurveHighlightsUp, ActCurveHighlightsDown,
    ActExportLut,
    ActRippleDelete, ActOpenGap, ActGroup, ActUngroup, ActSelectAll, ActClearSel,
    ActAnimSavePreset, ActAnimApplyPreset, ActCallout, ActMotionPath,
    ActSettingsOpen, ActSettingsClose, ActSettingsFocusAuto, ActSettingsFocusTemp,
    ActSetCanvasNext, ActSetFpsDown, ActSetFpsUp, ActSetImageDurDown, ActSetImageDurUp,
    ActSetTextDurDown, ActSetTextDurUp, ActSetAutosaveDown, ActSetAutosaveUp,
    ActSetSnapDistDown, ActSetSnapDistUp, ActSetThemeNext, ActSetGpu, ActSetSnapToggle,
    ActExportFormatNext, ActExportQualityNext, ActExportRangeNext, ActExportReveal,
    ActDialogConfirm,
    ActDialogFocus,
    ActDialogCancel,
    ActBlurUp, ActBlurDown, ActGlowUp, ActGlowDown,
    // Kept at the end: the text-style actions are ActTextStyleFirst + n, so
    // inserting earlier would silently shift them onto other actions.
    ActExportGif, ActExportMp3,
    // Per-track switches: ActTrackXFirst + track index.
    ActTrackMuteFirst,     // + 0..31
    ActTrackSoloFirst = ActTrackMuteFirst + 32,
    ActTrackLockFirst = ActTrackSoloFirst + 32,
    ActTrackHideFirst = ActTrackLockFirst + 32,
    ActToolFirst = ActTrackHideFirst + 32,   // + 0..5 timeline tools
    ActZoomFit = ActToolFirst + 8,
    ActCalloutShapeFirst,                    // + 0..5 callout shapes
    ActSpeedKeyAdd = ActCalloutShapeFirst + 8,
    ActSpeedKeyClear,
    ActSetLanguageNext,
    ActStripVolume, ActStripPan, ActStripSpeed,
    ActFadeCurveIn, ActFadeCurveOut,
    ActFadePresetShort, ActFadePresetMedium, ActFadePresetLong, ActFadePresetSoft,
    ActCopyFx, ActPasteFxReplace, ActPasteFxAdd,
    ActBlendFirst,               // ActBlendFirst + n -> blend mode n
    ActClipLock,
    ActToolModuleFirst,          // + index of a registered tool
    ActToolModuleClose = ActToolModuleFirst + 32,
    ActAnimPresetSaveFirst,                  // + 0..2 slots
    ActAnimPresetApplyFirst = ActAnimPresetSaveFirst + 4,
    // A fade from the library, by index, and the button that saves the current
    // pair as a new one. After every fixed action so nothing shifts.
    ActFadeLibFirst = ActAnimPresetApplyFirst + 8,   // + 0..31
    ActGroupBlendFirst = ActFadeLibFirst + 32,       // + blend mode
    ActFadeLibSave = ActGroupBlendFirst + 32,
    // The mask: a shape, a preset, a key at the playhead.
    ActMaskShapeFirst = ActFadeLibSave + 4,     // + 0 none, 1 rect, 2 ellipse, 3 pen
    ActMaskPresetFirst = ActMaskShapeFirst + 8, // + preset
    ActMaskInvert = ActMaskPresetFirst + 8,
    ActMaskKey = ActMaskInvert + 4,
    ActMaskClearKeys = ActMaskKey + 4,
    // What the mask does (keep/remove/dim/restore) and the extra regions that
    // clean up an automatic matte by hand.
    ActMaskActionFirst = ActMaskClearKeys + 4,   // + MaskAction
    ActMaskAddLayer = ActMaskActionFirst + 8,
    ActMaskDropLayer = ActMaskAddLayer + 4,
    ActMaskPickLayerFirst = ActMaskDropLayer + 4, // + region index
    ActKeySpillUp = ActMaskPickLayerFirst + 8,
    ActKeySpillDown = ActKeySpillUp + 1,
    ActPickKeyColour,        // take the key colour from the picture
    ActKeyOnOff,             // the key on, or off
    ActSkinFixOnOff,         // the skin correction on, or off
    ActChromaDefaults,       // put the chroma settings back to the tested preset
    ActColorPresetFirst,     // + 0..15: pick a colour preset
    ActColorReset,           // back to the chosen preset
    // Import, the media bin and the rows that act on a bin item.
    ActImportMedia,          // video or audio from disk
    ActImportTextFile,       // a text file into timed caption clips
    ActBinInsertHere,        // the bin's selection onto the timeline
    ActBinRemove,            // drop it from the bin, not from the timeline
    ActBinFocusSearch,
};

class App {
public:
    bool init(int width, int height, const std::string& mediaA, const std::string& mediaB);
    void handleEvent(const InputEvent& ev);
    bool applyCanvasOption(int id);
    std::string versionsDir() const;
    void update();
    void draw();
    int layoutAudit(std::string* detail);
    void resizeBuffer(int w, int h);
    uint32_t* framebuffer() { return fb_; }
    bool wantsQuit() const { return quit_; }
    // Adds a text layer at a timeline position (used by --text and by the menu).
    void addText(const std::string& text, double at, double duration);
    void addImage(const std::string& path, double at, double duration);
    // Demo used by --demo-m2: a cut with a transition and a camera move.
    void applyDemoM2();
    void applyDemoM3();
    void applyDemoM5();
    void applyDemoM6();
    // M7: the same edit, with a group that has its own mix and a clip that
    // carries a fade from the shelf.
    void applyDemoM7();
    // Shown only when the build is asked for the proposal (--style-sample).
    void showStyleSheet() { styleSheet_ = true; }
    // Test hooks: the bin and the import path, without a window in the way.
    void refreshMediaBinForTest() { refreshMediaBin(); }
    int insertMediaForTest(const std::string& path, int kind, int track, double at) {
        return insertMedia(path, kind, track, at);
    }
    void importPathForTest(const std::string& path) { importPath(path); }
    int visibleBinCount() const;
    void setMediaQuery(const std::string& q) { mediaQuery_ = q; }
    std::string lastStatus() const { return exportStatus_; }
    int clipCountForTest() const {
        int n = 0;
        for (const auto& tr : model_.tracks) n += (int)tr.clips.size();
        return n;
    }
    int textClipCountForTest() const {
        int n = 0;
        for (const auto& tr : model_.tracks)
            for (const auto& c : tr.clips)
                if (c.type == ClipType::Text) ++n;
        return n;
    }
    int modelTracksForTest() const { return (int)model_.tracks.size(); }
    // The tests drive the panel the same way a click does: select the first
    // clip, then run the action the button runs.
    void selectFirstClipForTest() {
        selTrack_ = -1;
        selClip_ = -1;
        for (size_t t = 0; t < model_.tracks.size(); ++t) {
            if (!model_.tracks[t].clips.empty()) {
                selTrack_ = (int)t;
                selClip_ = 0;
                return;
            }
        }
    }
    Clip* selectedClipForTest() { return selectedClip(); }
    void runActionForTest(int action) { runAction(action); }
    int activeTabForTest() const { return activeTab_; }
    int hotsForTest() const { return (int)hots_.size(); }
    // Which control rectangle answers this action, if any: proves a drawn tab
    // has a live hit region rather than only pixels.
    bool hasEnabledActionForTest(int action) const {
        for (const Hot& h : hots_)
            if (h.action == action && h.enabled) return true;
        return false;
    }
    int hotCountForActionForTest(int action) const {
        int n = 0;
        for (const Hot& h : hots_)
            if (h.action == action) ++n;
        return n;
    }
    // Draws once at the given size and reports every text that leaves its panel
    // or lands on another text. The layout check uses this at the smallest and
    // the largest window the program supports.
    int layoutViolationsForTest(int w, int h, std::string* detail) {
        width_ = w;
        height_ = h;
        resizeFramebufferForTest(w, h);
        dirty_ = true;
        draw();
        return layoutAudit(detail);
    }
    void resizeFramebufferForTest(int w, int h) { resizeBuffer(w, h); }
    // Every text the last draw recorded, one per line. The timeline's own names
    // and ruler numbers are in here: if the transport row leaves its clip set,
    // they stop being drawn and this comes back without them.
    std::string drawnTextsForTest(int w, int h) {
        width_ = w;
        height_ = h;
        resizeFramebufferForTest(w, h);
        dirty_ = true;
        draw();
        std::string all;
        for (const auto& b : painter_->textBoxes()) all += b.what + "\n";
        return all;
    }
    // The height the timeline asks for at a given window size, so a check can
    // prove it hugs the tracks instead of eating half the window.
    int timelineHeightForTest(int w, int h) {
        width_ = w;
        height_ = h;
        return layout().timelineH;
    }
    // A real frame for the benchmark: dirty_ has to be set or draw() returns at
    // once and the number measures nothing.
    void drawForBench() {
        dirty_ = true;
        draw();
    }
    int trackHeightForTest() const { return trackH_; }
    double previewZoomForTest() const { return previewZoom_; }
    double previewPanForTest() const { return previewPanX_; }
    // A crop drag on the left edge of the selected layer, driven by the mouse.
    void pinDragForTest(int corner, int dx, int dy) {
        width_ = 1280;
        height_ = 800;
        resizeFramebufferForTest(width_, height_);
        draw();
        Clip* c = selectedClip();
        if (!c) return;
        int xs[4], ys[4];
        pinCorners(*c, xs, ys);
        canvasTool_ = 3;
        InputEvent down;
        down.type = InputEvent::MouseDown;
        down.button = 1;
        down.x = xs[corner];
        down.y = ys[corner];
        handleEvent(down);
        InputEvent move;
        move.type = InputEvent::MouseMove;
        move.x = xs[corner] + dx;
        move.y = ys[corner] + dy;
        handleEvent(move);
        InputEvent up;
        up.type = InputEvent::MouseUp;
        up.button = 1;
        up.x = xs[corner] + dx;
        up.y = ys[corner] + dy;
        handleEvent(up);
        canvasTool_ = 0;
    }

    void cropDragForTest(int dx) {
        width_ = 1280;
        height_ = 800;
        resizeFramebufferForTest(width_, height_);
        draw();
        Clip* c = selectedClip();
        if (!c) return;
        int cx, cy, hw, hh;
        double rot;
        layerBox(*c, &cx, &cy, &hw, &hh, &rot);
        canvasTool_ = 2;
        int ex = cx - hw + 1, ey = cy;
        InputEvent down;
        down.type = InputEvent::MouseDown;
        down.button = 1;
        down.x = ex;
        down.y = ey;
        handleEvent(down);
        InputEvent move;
        move.type = InputEvent::MouseMove;
        move.x = ex + dx;
        move.y = ey;
        handleEvent(move);
        InputEvent up;
        up.type = InputEvent::MouseUp;
        up.button = 1;
        up.x = ex + dx;
        up.y = ey;
        handleEvent(up);
        canvasTool_ = 0;
    }
    void setCanvasToolForTest(int tool) { canvasTool_ = tool; }
    // A transform drag driven the way the mouse drives it: press, move, release.
    void layerDragForTest(int x0, int y0, int x1, int y1) {
        width_ = 1280;
        height_ = 800;
        resizeFramebufferForTest(width_, height_);
        draw();
        InputEvent down;
        down.type = InputEvent::MouseDown;
        down.button = 1;
        down.x = x0;
        down.y = y0;
        handleEvent(down);
        InputEvent move;
        move.type = InputEvent::MouseMove;
        move.x = x1;
        move.y = y1;
        handleEvent(move);
        InputEvent up;
        up.type = InputEvent::MouseUp;
        up.button = 1;
        up.x = x1;
        up.y = y1;
        handleEvent(up);
    }
    int previewCentreForTest(int* cx, int* cy) {
        width_ = 1280;
        height_ = 800;
        resizeFramebufferForTest(width_, height_);
        draw();
        *cx = previewFrame_[0] + previewFrame_[2] / 2;
        *cy = previewFrame_[1] + previewFrame_[3] / 2;
        return previewFrame_[2];
    }
    // Where a handle of the selected layer sits on screen, so a test can press
    // exactly on it instead of guessing at pixels.
    bool layerHandlePointForTest(int handle, int* x, int* y) {
        width_ = 1280;
        height_ = 800;
        resizeFramebufferForTest(width_, height_);
        draw();
        Clip* c = selectedClip();
        if (!c || handle < 0 || handle > 8) return false;
        int cx, cy, hw, hh;
        double rot;
        layerBox(*c, &cx, &cy, &hw, &hh, &rot);
        if (handle < 8) {
            static const double ux[8] = {-1, 0, 1, 1, 1, 0, -1, -1};
            static const double uy[8] = {-1, -1, -1, 0, 1, 1, 1, 0};
            double a = rot * 3.14159265358979 / 180.0;
            double dx = ux[handle] * hw, dy = uy[handle] * hh;
            *x = cx + (int)std::lround(dx * std::cos(a) - dy * std::sin(a));
            *y = cy + (int)std::lround(dx * std::sin(a) + dy * std::cos(a));
        } else {
            double a = rot * 3.14159265358979 / 180.0;
            *x = cx + (int)std::lround(-(hh + 26) * std::sin(a));
            *y = cy + (int)std::lround(-(hh + 26) * std::cos(a));
        }
        return true;
    }
    // What a press at this point starts, as a number: 0 none, 1 move, 2 scale,
    // 3 rotate. The test uses it to say exactly where the press landed.
    int layerPressForTest(int x, int y) {
        width_ = 1280;
        height_ = 800;
        resizeFramebufferForTest(width_, height_);
        draw();
        InputEvent down;
        down.type = InputEvent::MouseDown;
        down.button = 1;
        down.x = x;
        down.y = y;
        handleEvent(down);
        int kind = 0;
        if (drag_ == Drag::LayerMove) kind = 1;
        else if (drag_ == Drag::LayerScale) kind = 2;
        else if (drag_ == Drag::LayerRotate) kind = 3;
        InputEvent up;
        up.type = InputEvent::MouseUp;
        up.button = 1;
        up.x = x;
        up.y = y;
        handleEvent(up);
        return kind;
    }
    int guideXForTest() const { return guideX_; }
    bool thirdsForTest() const { return thirds_; }
    bool gridForTest() const { return grid_; }
    void setCanvasOptionForTest(int which) {
        if (which == 0) thirds_ = !thirds_;
        else if (which == 1) grid_ = !grid_;
        else if (which == 2) model_.canvasBg = (model_.canvasBg + 1) % 3;
    }
    int lastSnapCountForTest() const { return lastSnapCount_; }
    void setCanvasDropForTest(int id) { canvasDrop_ = id; dirty_ = true; }
    // A click on a canvas control, driven the way the mouse drives it: the
    // control's own rect from the last draw, then a press and a release.
    bool clickCanvasButtonForTest(int id) {
        width_ = 1280;
        height_ = 800;
        resizeFramebufferForTest(width_, height_);
        draw();
        for (const auto& b : canvasBtn_) {
            if (b.id != id) continue;
            InputEvent down;
            down.type = InputEvent::MouseDown;
            down.button = 1;
            down.x = b.x + b.w / 2;
            down.y = b.y + b.h / 2;
            handleEvent(down);
            InputEvent up = down;
            up.type = InputEvent::MouseUp;
            handleEvent(up);
            draw();
            return true;
        }
        return false;
    }
    uint32_t pixelAtForTest(int x, int y) const {
        if (x < 0 || y < 0 || x >= width_ || y >= height_) return 0;
        return fb_[(size_t)y * (size_t)width_ + (size_t)x];
    }
    void setCanvasGuideForTest(int which, bool on) {
        if (which == 0) thirds_ = on;
        else grid_ = on;
        dirty_ = true;
    }
    int projectWidthForTest() const { return model_.projectWidth; }
    int canvasBgForTest() const { return model_.canvasBg; }
    // The canvas light: on or off, where it sits, how strong it is.
    // The autosave snapshot path, driven from a check instead of waiting for
    // the timer: write one now, and read the newest one back.
    int writeVersionNowForTest() {
        std::string err;
        return goby::writeVersion(model_, versionsDir(), 20, &err);
    }
    int restoreNewestVersionForTest() {
        pushUndo();
        std::string err;
        int which = goby::loadNewestVersion(versionsDir(), model_, &err);
        dirty_ = true;
        return which;
    }
    void setLightForTest(bool on, double x, double y, double intensity) {
        if (model_.lights.empty()) model_.lights.push_back(goby::LightSource{});
        model_.lights[0].enabled = on;
        model_.lights[0].x = x;
        model_.lights[0].y = y;
        model_.lights[0].intensity = intensity;
        dirty_ = true;
    }
    void setLightLookForTest(double radius, double softness, int blend, unsigned int colour) {
        if (model_.lights.empty()) model_.lights.push_back(goby::LightSource{});
        model_.lights[0].radius = radius;
        model_.lights[0].softness = softness;
        model_.lights[0].blend = blend;
        model_.lights[0].color = colour;
        dirty_ = true;
    }
    double lightXForTest() const { return model_.lights.empty() ? -1.0 : model_.lights[0].x; }
    // The light's own slider rows, driven the way the slider drives them.
    void setLightSliderForTest(int which, double v) {
        int id = which == 0 ? (int)NumParam::LightIntensity
                            : (which == 1 ? (int)NumParam::LightRadius
                                          : (int)NumParam::LightSoftness);
        setParam(id, v);
        dirty_ = true;
    }
    double lightSliderForTest(int which) const {
        int id = which == 0 ? (int)NumParam::LightIntensity
                            : (which == 1 ? (int)NumParam::LightRadius
                                          : (int)NumParam::LightSoftness);
        double v = 0, lo = 0, hi = 0, st = 0;
        getParam(id, &v, &lo, &hi, &st);
        return v;
    }
    unsigned int lightColourForTest() const {
        return model_.lights.empty() ? 0u : model_.lights[0].color;
    }
    bool lightOnForTest() const { return !model_.lights.empty() && model_.lights[0].enabled; }
    bool presetOpenForTest() const { return presetOpen_; }
    // Every control the last draw registered, one per line: x y w h action.
    // This is how the manual round finds a control by name instead of guessing
    // where it is on screen.
    std::string hotsDumpForTest() {
        width_ = 1600;
        height_ = 900;
        resizeFramebufferForTest(width_, height_);
        dirty_ = true;
        draw();
        std::string out;
        for (const auto& h : hots_)
            out += std::to_string(h.x) + " " + std::to_string(h.y) + " " +
                   std::to_string(h.w) + " " + std::to_string(h.h) + " " +
                   std::to_string(h.action) + "\n";
        return out;
    }
    // Typing into the preset panel's search box, the way the keyboard does it.
    void presetKeyForTest(char32_t ch) {
        InputEvent ev;
        ev.type = InputEvent::KeyDown;
        ev.ch = ch;
        handleEvent(ev);
        dirty_ = true;
    }
    void presetClearForTest() {
        presetQuery_.clear();
        dirty_ = true;
    }
    void applyLightPresetForTest(const goby::Preset& p) {
        if (model_.lights.empty()) model_.lights.push_back(goby::LightSource{});
        goby::applyLightPreset(p, model_.lights[0]);
        dirty_ = true;
    }
    // The mean luminance of the whole frame after the last draw.
    int frameLuminanceForTest() const {
        if (previewFrame_[2] <= 0 || previewFrame_[3] <= 0) return 0;
        long sum = 0;
        int n = 0;
        for (int fy = 0; fy < previewFrame_[3]; fy += 4) {
            for (int fx = 0; fx < previewFrame_[2]; fx += 4) {
                int x = previewFrame_[0] + fx, y = previewFrame_[1] + fy;
                if (x < 0 || y < 0 || x >= width_ || y >= height_) continue;
                uint32_t c = fb_[(size_t)y * (size_t)width_ + (size_t)x];
                sum += (((c >> 16) & 255) * 299 + ((c >> 8) & 255) * 587 + (c & 255) * 114) / 1000;
                ++n;
            }
        }
        return n > 0 ? (int)(sum / n) : 0;
    }
    double lightYForTest() const { return model_.lights.empty() ? -1.0 : model_.lights[0].y; }
    // Dragging the light the way the mouse does: press on it, move, release.
    void lightDragForTest(int dx, int dy) {
        width_ = 1280;
        height_ = 800;
        resizeFramebufferForTest(width_, height_);
        draw();
        if (model_.lights.empty()) return;
        int lx = previewFrame_[0] + (int)std::lround(model_.lights[0].x * previewFrame_[2]);
        int ly = previewFrame_[1] + (int)std::lround(model_.lights[0].y * previewFrame_[3]);
        InputEvent down;
        down.type = InputEvent::MouseDown;
        down.button = 1;
        down.x = lx;
        down.y = ly;
        handleEvent(down);
        InputEvent move = down;
        move.type = InputEvent::MouseMove;
        move.x = lx + dx;
        move.y = ly + dy;
        handleEvent(move);
        InputEvent up = move;
        up.type = InputEvent::MouseUp;
        handleEvent(up);
        draw();
    }
    // The colour of the frame at a point, after the last draw.
    uint32_t framePixelAtForTest(int fx, int fy) const {
        if (previewFrame_[2] <= 0) return 0;
        int x = previewFrame_[0] + fx;
        int y = previewFrame_[1] + fy;
        if (x < 0 || y < 0 || x >= width_ || y >= height_) return 0;
        return fb_[(size_t)y * (size_t)width_ + (size_t)x];
    }
    void setPreviewFullForTest(bool on) { previewFull_ = on; dirty_ = true; }
    bool lastDrawPartialForTest() const { return lastDrawPartial_; }
    int inspectorScrollForTest() const { return inspectorScroll_; }
    int inspectorContentHeightForTest() const { return inspectorContentH_; }
    int inspectorViewHeightForTest() const { return inspectorViewH_; }
    // The wheel over the inspector, driven as wheel events at its own column.
    void wheelOverInspectorForTest(int notches) {
        width_ = 1280;
        height_ = 800;
        resizeFramebufferForTest(width_, height_);
        draw();
        Layout L = layout();
        int x = width_ - L.rightW / 2;
        int y = L.contentTop + 120;
        for (int i = 0; i < std::abs(notches); ++i) {
            InputEvent ev;
            ev.type = InputEvent::Wheel;
            ev.x = x;
            ev.y = y;
            ev.wheel = notches > 0 ? 1 : -1;
            handleEvent(ev);
            draw();
        }
    }
    void setPlayheadForTest(double t) {
        model_.playhead = t;
        dirty_ = true;
    }
    // One frame the way playback asks for it: only the moving parts repainted.
    void drawPartialForTest() {
        partialRepaint_ = true;
        dirty_ = true;
        draw();
    }
    // A cheap fingerprint of one band of the window, so a check can prove a
    // band was left exactly as it was.
    uint64_t bandChecksumForTest(int x, int y, int w, int h) const {
        uint64_t sum = 0;
        for (int yy = std::max(0, y); yy < std::min(height_, y + h); ++yy)
            for (int xx = std::max(0, x); xx < std::min(width_, x + w); ++xx)
                sum = sum * 1099511628211ull + fb_[(size_t)yy * (size_t)width_ + (size_t)xx];
        return sum;
    }
    // A double click on the picture, driven as two press/release pairs.
    void doubleClickPreviewForTest() {
        width_ = 1280;
        height_ = 800;
        resizeFramebufferForTest(width_, height_);
        draw();
        int cx = previewFrame_[0] + previewFrame_[2] / 2;
        int cy = previewFrame_[1] + previewFrame_[3] / 2;
        for (int i = 0; i < 2; ++i) {
            InputEvent down;
            down.type = InputEvent::MouseDown;
            down.button = 1;
            down.x = cx;
            down.y = cy;
            handleEvent(down);
            InputEvent up = down;
            up.type = InputEvent::MouseUp;
            handleEvent(up);
            draw();
        }
    }
    bool previewFullForTest() const { return previewFull_; }
    // A key press, driven the way the keyboard drives it.
    void keyForTest(int key, char32_t ch = 0) {
        InputEvent ev;
        ev.type = InputEvent::KeyDown;
        ev.key = key;
        ev.ch = ch;
        handleEvent(ev);
        draw();
    }
    int framebufferPixelsOfColourForTest(uint32_t colour) const {
        int n = 0;
        size_t total = (size_t)width_ * (size_t)height_;
        for (size_t i = 0; i < total; ++i)
            if (fb_[i] == colour) ++n;
        return n;
    }
    int projectHeightForTest() const { return model_.projectHeight; }
    // Pixels of one exact colour inside the picture: how a guide proves it was
    // really drawn, not only switched on in a variable.
    int previewPixelsOfColourForTest(uint32_t colour) {
        int n = 0;
        int fx = previewFrame_[0], fy = previewFrame_[1];
        int fw = previewFrame_[2], fh = previewFrame_[3];
        for (int yy = std::max(0, fy); yy < std::min(height_, fy + fh); ++yy) {
            for (int xx = std::max(0, fx); xx < std::min(width_, fx + fw); ++xx) {
                if (fb_[(size_t)yy * (size_t)width_ + (size_t)xx] == colour) ++n;
            }
        }
        return n;
    }
    // The wheel over the picture zooms the view around the pointer, and never
    // the frame it renders.
    double wheelOverPreviewForTest(int notches) {
        width_ = 1280;
        height_ = 800;
        resizeFramebufferForTest(width_, height_);
        draw();
        int cx = previewFrame_[0] + previewFrame_[2] / 2;
        int cy = previewFrame_[1] + previewFrame_[3] / 2;
        for (int i = 0; i < std::abs(notches); ++i) {
            InputEvent ev;
            ev.type = InputEvent::Wheel;
            ev.x = cx;
            ev.y = cy;
            ev.wheel = notches > 0 ? 1 : -1;
            handleEvent(ev);
            draw();
        }
        return previewZoom_;
    }
    int previewFrameXForTest() const { return previewFrame_[0]; }
    int previewFrameYForTest() const { return previewFrame_[1]; }
    // A pan drag, driven the way the mouse drives it: press inside the picture,
    // move, release. The clip must not move.
    void panDragForTest(int x0, int y0, int dx) {
        width_ = 1280;
        height_ = 800;
        resizeFramebufferForTest(width_, height_);
        draw();
        canvasTool_ = 1;
        InputEvent down;
        down.type = InputEvent::MouseDown;
        down.button = 1;
        down.x = x0;
        down.y = y0;
        handleEvent(down);
        InputEvent move;
        move.type = InputEvent::MouseMove;
        move.x = x0 + dx;
        move.y = y0;
        handleEvent(move);
        InputEvent up;
        up.type = InputEvent::MouseUp;
        up.button = 1;
        up.x = x0 + dx;
        up.y = y0;
        handleEvent(up);
        canvasTool_ = 0;
    }
    int previewFrameWidthForTest() const { return previewFrame_[2]; }
    int previewFrameHeightForTest() const { return previewFrame_[3]; }
    void setPreviewZoomForTest(double z) { previewZoom_ = std::max(0.1, std::min(8.0, z)); }
    int canvasButtonCountForTest() { return (int)canvasBtn_.size(); }
    int inspectorDropdownForTest() { return inspDrop_; }
    int dropdownItemsForTest() { return (int)dropItems_.size(); }
    void setInspectorDropdownForTest(int id) { inspDrop_ = id; }
    size_t previewBufferPixelsForTest() { return previewBuf_.size(); }
    void setProjectSizeForTest(int w, int h) {
        model_.projectWidth = w;
        model_.projectHeight = h;
        dirty_ = true;
    }
    void nudgeTrackHeightForTest(int steps) { nudgeTrackHeight(steps); }
    void setTrackHeightForTest(int px) {
        trackH_ = std::max(40, std::min(200, px));
        dirty_ = true;
    }
    void resetTrackHeightForTest() { resetTrackHeight(); }
    int trackCountForTest() const { return (int)model_.tracks.size(); }
    int rulerHeightForTest() const { return layout().rulerH; }
    void setTrackPanForTest(int i, double v) {
        if (i >= 0 && i < (int)model_.tracks.size()) model_.tracks[i].pan = v;
    }
    double trackPanForTest(int i) const {
        return i >= 0 && i < (int)model_.tracks.size() ? model_.tracks[i].pan : 0.0;
    }
    void setClipPanForTest(double v) {
        if (Clip* c = selectedClip()) c->pan = v;
    }
    double clipPanForTest() {
        Clip* c = selectedClip();
        return c ? c->pan : 0.0;
    }
    void pushUndoForTest() { pushUndo(); }
    void undoForTest() { undoStep(); }
    void redoForTest() { redoStep(); }
    int panChipCountForTest() { return (int)panChip_.size(); }
    int leftPanelWidthForTest(int w) {
        width_ = w;
        return layout().leftW;
    }
    int rightPanelWidthForTest(int w) {
        width_ = w;
        return layout().rightW;
    }
    // How many texts the ruler draws under the zoom cluster at its right end.
    // The cluster reserves that space, so the answer has to stay zero.
    int rulerOverflowForTest(int w, int h) {
        width_ = w;
        height_ = h;
        resizeFramebufferForTest(w, h);
        dirty_ = true;
        draw();
        Layout L = layout();
        int rulerBottom = L.timelineTop + L.rulerH;
        int faults = 0;
        for (const auto& b : painter_->textBoxes()) {
            if (b.y < L.timelineTop || b.y + b.h > rulerBottom) continue;
            // Only a text that starts in the ruler and runs into the cluster
            // counts; the chips themselves live inside that space.
            if (b.x < width_ - 172 && b.x + b.w > width_ - 172) ++faults;
        }
        return faults;
    }
    // The layout check is also run with the longest Arabic and the longest
    // English a real project can carry, so a short demo string cannot hide a
    // fault that only shows with long text.
    void setLongEnglishForTest() {
        exportStatus_ = "Export finished: written to the projects folder with a full backup copy";
        projectTitle_ = "Eftekasat long episode project about fast editing";
    }
    void setLongTextsForTest() {
        exportStatus_ = "تم التصدير بنجاح إلى مجلد المشاريع مع نسخة احتياطية كاملة من المشروع";
        projectTitle_ = "مشروع افتكاسات الحلقة الطويلة جداً عن التحرير السريع";
    }
    int trackKindForTest(int i) const {
        if (i < 0 || i >= (int)model_.tracks.size()) return -1;
        return model_.tracks[i].kind == TrackKind::Audio ? 1 : 0;
    }
    // The old look, for a before/after: no section colours, no kind icons.
    void setOldStyle() { style_ = false; }
    void setNewStyle() { style_ = true; }
    // Opens a menu by index, for a still that has to show the menu.
    void openMenuForCapture(int i) { openMenu_ = i; }
    // Turns the fringe work on or off on the selected clip, so a before/after
    // pair comes out of one process and one frame: nothing else can differ.
    void setFringeFixForTest(bool on);
    bool m7_ = false;
    // M8: the mask stage.
    void applyDemoM8();
    bool m8_ = false;
    // A short demo of the menus, so the icons can be seen opening and closing.
    void applyDemoMenus();
    // The import and bin stage: a real bin, a drag onto the timeline, a drop
    // from the desktop and the row menu.
    void applyDemoBin();
    void applyDemoChroma(int mode = 0);
    void startChromaDemo() { chromaDemo_ = true; }
    void showLogoSample() { logoSample_ = true; }
    void showTypeSample() { typeSample_ = true; }
    void showExportDialogForTest() { exportDialog_ = true; }
    // The eyedropper: a click in the picture takes the colour under it as the
    // key colour, and the key comes back on with a sensible tolerance.
    bool pickKeyColourAt(int x, int y);
    bool pickKeyForTest(int x, int y) { return pickKeyColourAt(x, y); }
    void setPreviewForTest(int w, int h, unsigned int rgb) {
        previewFrame_[0] = 0; previewFrame_[1] = 0; previewFrame_[2] = w; previewFrame_[3] = h;
        previewBuf_.assign((size_t)w * h, rgb);
    }
    bool pickModeForTest() const { return pickKey_; }
    const char* appNameForTest() const { return kAppName; }
    // The three transport steps, exposed so a test can ask whether they are
    // allowed at the current playhead.
    bool stepBackAllowed() const;
    bool stepForwardAllowed() const;
    bool goStartAllowed() const;
    double frameStep() const;
    // Test hooks for the transport: the playhead, playback state, and the model
    // the steps are measured against.
    void seekForTest(double t) { seek(t); }
    double playheadForTest() const { return currentTime(); }
    void playForTest(bool on) { playing_ = on; if (on) { playFrom_ = model_.playhead; wallStart_ = std::chrono::steady_clock::now(); } }
    bool playingForTest() const { return playing_; }
    void updateForTest() { update(); }
    const TimelineModel& modelForTest() const { return model_; }
    int exportFpsForTest() const { return exportFps_; }
    int exportQualityForTest() const { return exportQuality_; }
    int exportPresetForTest() const { return exportPreset_; }
    // The same setter and getter the panel's slider calls, for the tests.
    bool setParamForTest(int p, double v) {
        double cur = 0.0, lo = 0.0, hi = 1.0, step = 0.01;
        if (!getParam(p, &cur, &lo, &hi, &step)) return false;
        setParam(p, v);
        double now = 0.0;
        getParam(p, &now, &lo, &hi, &step);
        return std::fabs(now - cur) > 1e-9 || std::fabs(v - cur) < 1e-9;
    }
    bool getParamForTest(int p, double* v, double* lo, double* hi, double* step) {
        return getParam(p, v, lo, hi, step);
    }
    bool menusDemo_ = false;
    bool binDemo_ = false;
    bool chromaDemo_ = false;
    bool pickKey_ = false;
    bool logoSample_ = false;
    bool typeSample_ = false;
    std::string projectTitle_ = "مشروع افتكاسات ٠١";
    double keyTolBeforePick_ = 0.0;
    // Puts a library fade pair on the selection.
    void applyFadePreset(const FadePreset& fp);
    // Moves the mask's centre, writing a key at the playhead when the mask has
    // motion, so a dragged mask is a keyframed mask.
    void setMaskCentre(Clip& c, double local, double cx, double cy);
    // One file in the media bin: what it is, how long it is, and whether the
    // file is still on disk.
    struct MediaItem {
        std::string path;
        std::string name;
        int kind = 0;          // 0 video, 1 audio, 2 image, 3 text
        double duration = 0.0;
        bool missing = false;
        int uses = 0;          // how many clips in the project use it
    };
    std::vector<MediaItem> mediaBin_;
    int mediaSel_ = -1;
    std::string mediaQuery_;
    bool mediaSearchFocus_ = false;
    bool previewFull_ = false;   // the picture alone, the whole window
    bool presetOpen_ = false;    // the preset library, over the frame
    int presetTab_ = 0;          // which group is showing
    std::string presetQuery_;    // what was typed into the search box
    std::vector<Preset> presets_;
    std::vector<Preset> presetRows_;   // the presets the visible rows stand for
    bool presetsLoaded_ = false;
    bool partialRepaint_ = false;  // only the picture, transport and timeline
    bool lastDrawPartial_ = false; // whether the last frame took the short path
    double previewClickAt_ = 0.0;   // the press before this one, for a double click
    int previewClickX_ = 0, previewClickY_ = 0;
    // Rebuilds the bin from the project, keeping files that were imported but
    // are not on the timeline yet.
    void refreshMediaBin();
    void addToBin(const std::string& path, int kind, double duration);
    // Puts a bin item on a track at a time; returns the new clip index or -1.
    int insertMedia(const std::string& path, int kind, int track, double at);
    // The track a new item of this kind belongs on, or -1.
    int trackForKind(int kind) const;
    void importPath(const std::string& path);
    bool actionHandled(int action) const;
    // Files dropped from the desktop. Over the timeline each one becomes a clip
    // at the drop point; over the bin they are only added.
    void dropPaths(const std::vector<std::string>& paths, int x, int y);
    // Polls the platform for dropped files, once per frame.
    void pollDrops();
    // The bin as the menu and the tests see it.
    const std::vector<MediaItem>& mediaBin() const { return mediaBin_; }
    // Test hook: every menu row has a handler, and the first one that does not
    // is named in `missing`.
    bool everyMenuItemHandled(std::string* missing) const;
    // A mask preset: a shape and a box that suit the shot.
    void applyMaskPreset(Clip& c, int preset);
    // The style proposal: every icon, every section colour and the palette on
    // one card over the real window, so it can be judged before it is applied.
    void drawStyleSheet(Painter& p);
    // A panel's section colour, drawn as a hairline along the edge it opens on
    // and used for its title. One call per panel, so a section cannot end up
    // with two colours.
    void drawSectionEdge(Painter& p, int x, int y, int w, int h, int section, int side);
    bool style_ = true;
    bool styleSheet_ = false;
    // Zooms so the whole project fits the lane width (the ruler's Fit button).
    void fitZoom();
    // A short scripted run of real actions, used to record a stage video: the
    // app does exactly what a person would do, on a real clip.
    void scriptTick(double nowSeconds);

private:
    struct Layout {
        int headerH = 44;      // one strip: mark, project, menus, status
        int menuH = 0;         // menus live inside the header now
        int leftW = 248;       // media panel
        int rightW = 268;      // inspector
        int transportH = 48;   // timeline tools + zoom
        int timelineH = 300;
        int rulerH = 28;
        int toolStripW = 34;   // tool icons down the left edge of the timeline
        int laneX = 230;       // fixed track-header column (after the tool strip)
        int statusH = 26;      // information strip along the bottom
        int trackH = 60;
        int timelineTop = 0;
        int transportTop = 0;
        int contentTop = 0;
        int contentBottom = 0;
        int previewX = 0, previewW = 0, previewY = 0, previewH = 0;
    };

    // A clickable region registered while drawing, so hit-testing and painting
    // can never disagree about where a button is.
    struct Hot {
        int x = 0, y = 0, w = 0, h = 0;
        int action = ActNone;
        bool enabled = true;
    };
    struct MenuItem {
        std::string label;
        int action = ActNone;
        bool enabled = true;
        bool separator = false;
    };
    struct Menu {
        std::string title;
        std::vector<MenuItem> items;
    };

    Layout layout() const;
    void buildMenus();
    void drawHeader(Painter& p, const Layout& L);
    void drawMenuBar(Painter& p, const Layout& L);
    void drawDropdown(Painter& p, const Layout& L);
    void drawToolsPanel(Painter& p, const Layout& L);
    void drawTabStrip(Painter& p, const Layout& L);
    void drawPanelShadow(Painter& p, int x, int y, int w, int h);
    void drawPreview(Painter& p, const Layout& L);
    void drawInspector(Painter& p, const Layout& L);    void drawPresetPanel(Painter& p, const Layout& L);
    void ensurePresets();
    void applyPreset(const Preset& preset);

    void drawTransport(Painter& p, const Layout& L);
    void drawTimeline(Painter& p, const Layout& L);
    void drawMotionPath(Painter& p, const Layout& L);
    void drawToolPanel(Painter& p, const Layout& L);
    // The rect the open tool's panel occupies. Drawing and input both ask for it,
    // so a click can never land somewhere the panel is not drawn.
    bool toolPanelRect(const Layout& L, int* x, int* y, int* w, int* h) const;
    // A small picture of a chart clip, drawn once from its own data and cached,
    // so the clip reads on the timeline like a video clip does.
    const std::vector<uint32_t>& chartThumbFor(const Clip& c);
    // True when the open tool took this pointer event; the editor then leaves it
    // alone, so a tool click is never also a timeline click.
    bool toolTakesMouse(int x, int y, bool down, bool shift);
    void drawAbout(Painter& p, const Layout& L);

    double timeAtX(int x) const;
    int xAtTime(double t) const;
    int trackAtY(int y, const Layout& L) const;
    void selectClip(int track, int index);
    Clip* selectedClip();
    void appendTextCodepoint(char32_t cp);
    void pushUndo();
    void nudgeTrackHeight(int steps);
    void resetTrackHeight();
    void undoStep();
    void redoStep();
    void saveProjectFile();
    void openProjectFile();
    const std::vector<float>& waveFor(const std::string& path);
    void seek(double t);
    void togglePlay();
    void startPlayback(double from);
    void stopPlayback();
    double clockNow() const;
    double currentTime() const;
    void playerLoop();
    void retargetIfNeeded();
    void runAction(int action);
    int hotAt(int x, int y) const;
    void addHot(int x, int y, int w, int h, int action, bool enabled = true);
    // Small stroke icons for the toolbar and the track headers.
    void iconSplit(Painter& p, int x, int y, uint32_t c);
    void iconCopy(Painter& p, int x, int y, uint32_t c);
    void iconTrash(Painter& p, int x, int y, uint32_t c);
    void iconSnap(Painter& p, int x, int y, uint32_t c);
    void iconTrack(Painter& p, int x, int y, int type, uint32_t c);

    TimelineModel model_;
    Painter* painter_ = nullptr;
    Font font_;
    TextShaper shaper_;
    uint32_t* fb_ = nullptr;
    int width_ = 1280, height_ = 800;

    double zoom_ = 52.0;    // pixels per second
    double scroll_ = 0.0;   // seconds at the left edge of the lanes

    int selTrack_ = -1, selClip_ = -1;
    int hoverAction_ = ActNone;   // which control the pointer is over

    double hoverAlpha_ = 0.0;     // 0..1, animated so hover fades in
    int activeTab_ = 1;           // tab strip above the left panel
    double tabAnim_ = 1.0;        // animated position of the tab indicator
    int inspectorScroll_ = 0;     // pixels scrolled inside the inspector
    // The fade shelf: the four built-in pairs, plus whatever the user saved.
    std::vector<FadePreset> fadePresets_;
    int savedPresetCount_ = 0;
    double maskDragGrabX_ = 0.0, maskDragGrabY_ = 0.0;
    int inspectorContentH_ = 0, inspectorViewH_ = 0;   // measured each frame
    double inspDragGrab_ = 0, inspDragTrackH_ = 1, inspDragMax_ = 0;
    void drawStatusBar(Painter& p, const Layout& L);

    // One shared numeric control: every number in the app goes through it.
    public:
    enum class NumParam {
        None = 0, Start, Duration, InPoint, Scale, Opacity, MotionBlur, Glow,
        Rotation, Speed, TextSize, Exposure, Contrast, Saturation, Temperature,
        Gamma, Lift, Gain, AudioGain, FadeIn, FadeOut, Pan, GroupOpacity,
        MaskFeather, MaskOpacity, KeySpill, KeySoftness, MaskDimTo, MaskGrow, KeyGrow,
        KeySpillRange, KeyErode, KeyDespillEdge, KeyDespillWidth, SkinFix,
        Tint, Highlights, Shadows,
        LightIntensity, LightRadius, LightSoftness   // the canvas light's own rows
    };
    private:
    struct SliderHot {
        int x = 0, y = 0, w = 0, h = 0;
        int param = 0;
        int fieldX = 0, fieldW = 0;
    };
    std::vector<SliderHot> sliders_;
    int sliderParam_ = 0;
    double sliderStartVal_ = 0.0, sliderLo_ = 0.0, sliderHi_ = 1.0, sliderStep_ = 0.01;
    int typingParam_ = 0;
    std::string typingBuf_;
    double lastClickAt_ = -1.0;
    int lastClickParam_ = 0;
    bool getParam(int id, double* value, double* lo, double* hi, double* step) const;
    void setParam(int id, double value);
    double originalParam(int id) const;
    // Draws one slider row and registers it for hit-testing.
    void drawSlider(Painter& p, int x, int y, int w, const std::string& label, int id,
                    bool enabled = true);

    enum class Drag {
        None, Clip, Scrub, TrimLeft, TrimRight, Layer, AnimStart, AnimEnd, Slider,
        Rubber,      // marquee over empty lane space: selects every clip it touches
        TrackHeight, // dragging the divider under a track head
        TrackPan,    // dragging a track's pan chip left or right
        Light,       // dragging the canvas light source
        PreviewPan,  // dragging the picture with the pan tool
        LayerMove,   // dragging the selected layer inside the picture
        LayerScale,  // dragging one of its handles
        LayerRotate, // dragging its rotation handle
        LayerCrop,   // dragging one of the crop edges
        LayerPin,    // dragging one corner of a corner-pinned layer
        PathKey,     // dragging one motion-path point in the preview
        InspScroll,  // dragging the inspector's scrollbar
        MaskBox,     // dragging the mask inside the program monitor
        MediaItem    // dragging a file out of the media bin onto a track
    };
    Drag drag_ = Drag::None;
    // The pan chips drawn in the track heads, recorded with their rect so a
    // press lands on the control the user sees.
    struct PanChip { int track, x, y, w, h; };
    std::vector<PanChip> panChip_;
    // The canvas toolbar over the preview, and the view state it drives. The
    // zoom is a view of the frame, never a change to the frame itself.
    // An inspector dropdown: one button that shows the current value and, when
    // open, lists its items in a column below itself. The list is part of the
    // panel flow, so it never covers another control.
    struct DropItem { int id, action, x, y, w, h; };
    std::vector<DropItem> dropItems_;
    int inspDrop_ = -1;   // which dropdown is open: 0 presets, 1 strips, 2 blend
    struct CanvasBtn { int id, x, y, w, h; };
    std::vector<CanvasBtn> canvasBtn_;
    double previewZoom_ = 1.0;
    double previewPanX_ = 0.0, previewPanY_ = 0.0;
    double previewPanGrabX_ = 0.0, previewPanGrabY_ = 0.0;
    // The transform drag: what the layer looked like when the drag started, so
    // every step is computed from the press and nothing drifts.
    int layerHandle_ = -1;          // 0..7 around the box, 8 is the rotation handle
    double dragStartCrop_ = 0.0;
    // Where a corner was when the pin drag started, in frame fractions.
    double dragStartPinX_ = 0.0, dragStartPinY_ = 0.0;
    // Smart guides: where a line is being shown while a layer is dragged, in
    // screen pixels, and which one the layer snapped to. Cleared when the drag
    // ends, so nothing stays on the picture.
    int guideX_ = -1, guideY_ = -1;
    int guideKindX_ = 0, guideKindY_ = 0;   // 0 centre, 1 edge, 2 other layer
    int lastSnapCount_ = 0;
    // Smart guides: where a line is being shown while a layer is dragged, in
    // screen pixels, and which one the layer snapped to. Cleared when the drag
    // ends, so nothing stays on the picture.
    // The four corners of a pinned layer on screen, for drawing and hit-testing.
    void pinCorners(const Clip& c, int xs[4], int ys[4]);

    double dragStartPosX_ = 0.5, dragStartPosY_ = 0.5;
    double dragStartScale_ = 1.0, dragStartRot_ = 0.0;
    double dragStartDist_ = 1.0, dragStartAngle_ = 0.0;
    // The box a layer occupies in the preview, in screen pixels, plus its
    // handles. One function owns the geometry so drawing and hit-testing agree.
    void layerBox(const Clip& c, int* cx, int* cy, int* hw, int* hh, double* rotDeg);
    void snapLayerPosition(double* px, double* py, const Clip* self);
    int hitLayerHandle(const Clip& c, int mx, int my);
    bool pointInLayer(const Clip& c, int mx, int my);
    Clip* clipUnderPreviewPoint(int mx, int my);
    void drawTransformOverlay(Painter& p);
    int canvasTool_ = 0;   // 0 select, 1 pan
    // Canvas view options, all off by default so the picture stays clean.
    bool thirds_ = false;
    bool grid_ = false;
    int canvasDrop_ = -1;  // the canvas options list, -1 when closed
    int canvasDropRect_[4] = {0, 0, 0, 0};  // where that list was drawn
    int inspDropOld_ = -1;
    void zoomPreview(double factor, int aroundX, int aroundY);
    int dragTrack_ = -1, dragClip_ = -1;
    double dragGrab_ = 0.0;
    bool dragMoved_ = false;
    double dragTrimStart_ = 0.0, dragTrimDuration_ = 0.0, dragTrimIn_ = 0.0;
    double dragLayerX_ = 0.0, dragLayerY_ = 0.0, dragPosX_ = 0.5, dragPosY_ = 0.5;
    // Where every clip in the moving selection started, so a multi-drag keeps
    // the offsets exactly.
    std::vector<std::pair<std::string, double>> dragSel_;
    double dragAnchorStart_ = 0.0;
    int previewFrame_[4] = {0, 0, 0, 0};   // x, y, w, h of the picture inside the preview
    bool snapEnabled_ = true;
    double snapPixels_ = 8.0;      // how close counts as a snap, from the settings
    Settings settings_;

    // Multi-selection by clip id, so it survives clips moving between tracks.
    std::vector<std::string> selIds_;
    int trackH_ = 60;              // row height, dragged from the track heads
    int laneScrollY_ = 0;          // vertical scroll of the lanes
    bool snapLine_ = false;        // a snap is in force at snapLineT_
    double snapLineT_ = 0.0;
    int bandX0_ = 0, bandY0_ = 0, bandX1_ = 0, bandY1_ = 0;
    int heightDragTrack_ = -1;
    int pathKey_ = -1;             // which motion-path point is being dragged
    bool showMotionPath_ = true;
    int activeTool_ = 0;   // 0 select, 1 razor, 2 text, 3 hand, 4 zoom
    int openToolModule_ = -1;
    double scriptStart_ = -1.0;
    int scriptStep_ = -1;   // index of the tool module whose panel is open
    int mouseX_ = 0, mouseY_ = 0;   // last pointer position, for the razor cursor
    // Three animation presets the user can save and re-apply.
    std::vector<AnimKey> animPresets_[3];
    int animPresetSlot_ = 0;
    bool settingsOpen_ = false;
    int settingsFocus_ = -1;       // 0 = autosave folder, 1 = temp folder
    // Thumbnails inside video clips, decoded once per source and time.
    struct Thumb {
        int w = 0, h = 0;
        std::vector<uint32_t> px;
    };
    // A strip of real frames per video clip: three seeks spread across the
    // clip's own in-point window, decoded once and cached.
    std::unordered_map<std::string, std::vector<Thumb>> thumbStrips_;
    const std::vector<Thumb>& thumbStripFor(const Clip& c);
    bool textEditing_ = false;   // keystrokes go to the selected text clip
    std::vector<TimelineModel> undo_, redo_;
    bool isSelected(const std::string& id) const;
    void selectOnly(const std::string& id);
    void toggleSelected(const std::string& id);
    void applySettings();
    // A map, not an unordered_map: the waveform reference handed to the drawing
    // code must survive another clip adding its own entry, which is exactly what
    // a rehash used to break.
    std::map<std::string, std::vector<float>> waveCache_;
    // A small picture of each chart clip, drawn once and reused, so a chart clip
    // reads on the timeline like a video clip does.
    std::map<std::string, std::vector<uint32_t>> chartThumbs_;
    // The three envelope strips, each shown or hidden on its own, and the point
    // being dragged. One drag at a time, tagged with its kind, so a pan point and
    // a speed point can never be confused for each other.
    bool showVolStrip_ = true;
    bool showPanStrip_ = true;
    bool showSpeedStrip_ = true;
    enum class EnvDrag { None, Volume, Pan, Speed };
    EnvDrag envDrag_ = EnvDrag::None;
    int envTrack_ = -1, envClip_ = -1, envPoint_ = -1;
    int fadeDrag_ = 0;   // 1 = fade in handle, 2 = fade out handle
    // What "copy effects" took, and whether it holds anything.
    Clip fxClipboard_;
    bool fxCopied_ = false;
    void copyEffects();
    void pasteEffects(bool replace);
    // Draws the envelope strips and the fade curve inside a clip.
    void drawClipEnvelopes(Painter& p, const Clip& c, int x0, int y0, int cw, int ch);
    bool clipEnvelopeHit(const Clip& c, int x0, int y0, int cw, int ch, int mx, int my,
                         EnvDrag* kind, int* point);
    // The context an open tool works through. It lives as long as the app, not as
    // long as the click that opened the tool: a tool that kept a pointer to a
    // stack local called through it later, which crashed the editor.
    ToolContext toolCtx_;
    double lastAutoSave_ = 0.0;

    std::vector<Menu> menus_;
    int openMenu_ = -1;
    // Right-click menu on a bin row: where it opened, and on which row.
    int binMenuRow_ = -1;
    int binMenuX_ = 0, binMenuY_ = 0;
    int dragMedia_ = -1;
    // Bin rows as they were drawn, so a click, a drag and a right-click all
    // resolve to the same item.
    struct BinRow { int x = 0, y = 0, w = 0, h = 0; int index = -1; };
    std::vector<BinRow> binRows_;
    double lastBinClickAt_ = -1.0;
    int lastBinRow_ = -1;
    int hoverMenu_ = -1;
    std::vector<Hot> hots_;
    bool aboutOpen_ = false;

    // Export dialog: size preset, frame rate, format, quality and range.
    bool exportDialog_ = false;
    int exportPreset_ = 1;          // 0 = 1080p, 1 = 720p, 2 = vertical, 3 = square
    int exportFps_ = 30;
    std::string exportPath_;
    bool pathFocused_ = false;
    int exportFormat_ = 0;          // 0 MP4, 1 WAV, 2 MP3, 3 GIF
    int exportQuality_ = 2;         // 0 small, 1 medium, 2 high
    int exportRange_ = 0;           // 0 whole timeline, 1 from the playhead
    bool exportFinished_ = false;   // last run succeeded: offer "open folder"
    ExportOptions exportOptions() const;
    void drawSettingsDialog(Painter& p, const Layout& L);
    void drawExportDialog(Painter& p, const Layout& L);
    void drawImportDialog(Painter& p, const Layout& L);
    // One dialog serves image import, SRT import, a pasted text block and
    // swapping a clip's media: same field, different job.
    enum class DialogMode { None, Image, Srt, TextBlock, SwapMedia, Lut, Media, TextFile };
    DialogMode dialogMode_ = DialogMode::None;
    std::string dialogPath_;
    bool dialogFocused_ = false;
    bool safeAreas_ = false;
    bool scopes_ = false;
    void openDialog(DialogMode mode);
    void confirmDialog();

    bool playing_ = false;
    double playFrom_ = 0.0;
    std::chrono::steady_clock::time_point wallStart_{};

    Compositor comp_;
    std::vector<uint32_t> previewBuf_;
    VideoStream video_;
    AudioStream audio_;
    std::thread playerThread_;
    std::atomic<bool> playerRun_{false};
    std::mutex frameMutex_;
    VideoFrame frame_;
    bool hasFrame_ = false;
    double frameTime_ = 0.0;
    std::string videoClipId_;

    std::vector<float> peaksA_, peaksB_;
    std::string mediaA_, mediaB_;
    std::thread exportThread_;
    std::atomic<bool> exporting_{false};
    std::atomic<float> exportProgress_{0.0f};
    std::atomic<bool> exportCancel_{false};
    double exportStartedAt_ = 0.0;   // wall clock seconds, for the speed and the ETA
    int exportTotalFrames_ = 0;
    std::string exportStatus_;
    bool exportOk_ = false;
    void startExport();
    void applyExportPreset(int i);
    void grabFrameAt(double t);

    bool quit_ = false;
    bool dirty_ = true;
};

} // namespace goby
