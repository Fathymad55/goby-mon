// The editor shell: layout, input, playback state and drawing. It talks to the
// model (core), the decoders (media) and a platform window, and owns no OS code.
#pragma once

#include "core/Model.h"
#include "media/Streams.h"
#include "platform/Window.h"
#include "ui/Compositor.h"
#include "ui/Painter.h"
#include "ui/TextShaper.h"

#include <atomic>
#include <unordered_map>
#include <chrono>
#include <mutex>
#include <string>
#include <thread>
#include <atomic>
#include <vector>

namespace goby {

// Everything the user can trigger from a menu, a toolbar button or a panel row.
enum Action {
    ActNone = 0,
    ActQuit,
    ActPlayPause,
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
    ActExportLut,
    ActDialogConfirm,
    ActDialogFocus,
    ActDialogCancel,
    ActBlurUp, ActBlurDown, ActGlowUp, ActGlowDown,
};

class App {
public:
    bool init(int width, int height, const std::string& mediaA, const std::string& mediaB);
    void handleEvent(const InputEvent& ev);
    void update();
    void draw();
    uint32_t* framebuffer() { return fb_; }
    bool wantsQuit() const { return quit_; }
    // Adds a text layer at a timeline position (used by --text and by the menu).
    void addText(const std::string& text, double at, double duration);
    void addImage(const std::string& path, double at, double duration);
    // Demo used by --demo-m2: a cut with a transition and a camera move.
    void applyDemoM2();
    void applyDemoM3();
    void applyDemoM5();

private:
    struct Layout {
        int headerH = 44;      // one strip: mark, project, menus, status
        int menuH = 0;         // menus live inside the header now
        int leftW = 248;       // media panel
        int rightW = 268;      // inspector
        int transportH = 48;   // timeline tools + zoom
        int timelineH = 300;
        int rulerH = 28;
        int laneX = 124;       // fixed track-header column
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
    void drawInspector(Painter& p, const Layout& L);
    void drawTransport(Painter& p, const Layout& L);
    void drawTimeline(Painter& p, const Layout& L);
    void drawAbout(Painter& p, const Layout& L);

    double timeAtX(int x) const;
    int xAtTime(double t) const;
    int trackAtY(int y, const Layout& L) const;
    void selectClip(int track, int index);
    Clip* selectedClip();
    void appendTextCodepoint(char32_t cp);
    void pushUndo();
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
    void drawStatusBar(Painter& p, const Layout& L);

    enum class Drag { None, Clip, Scrub, TrimLeft, TrimRight, Layer };
    Drag drag_ = Drag::None;
    int dragTrack_ = -1, dragClip_ = -1;
    double dragGrab_ = 0.0;
    bool dragMoved_ = false;
    double dragTrimStart_ = 0.0, dragTrimDuration_ = 0.0, dragTrimIn_ = 0.0;
    double dragLayerX_ = 0.0, dragLayerY_ = 0.0, dragPosX_ = 0.5, dragPosY_ = 0.5;
    int previewFrame_[4] = {0, 0, 0, 0};   // x, y, w, h of the picture inside the preview
    bool snapEnabled_ = true;
    bool textEditing_ = false;   // keystrokes go to the selected text clip
    std::vector<TimelineModel> undo_, redo_;
    std::unordered_map<std::string, std::vector<float>> waveCache_;
    double lastAutoSave_ = 0.0;

    std::vector<Menu> menus_;
    int openMenu_ = -1;
    int hoverMenu_ = -1;
    std::vector<Hot> hots_;
    bool aboutOpen_ = false;

    // Export dialog: size preset, frame rate and output path.
    bool exportDialog_ = false;
    int exportPreset_ = 1;          // 0 = 1080p, 1 = 720p, 2 = vertical, 3 = square
    int exportFps_ = 30;
    std::string exportPath_;
    bool pathFocused_ = false;
    void drawExportDialog(Painter& p, const Layout& L);
    void drawImportDialog(Painter& p, const Layout& L);
    // One dialog serves image import, SRT import, a pasted text block and
    // swapping a clip's media: same field, different job.
    enum class DialogMode { None, Image, Srt, TextBlock, SwapMedia, Lut };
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
    std::string exportStatus_;
    bool exportOk_ = false;
    void startExport();
    void grabFrameAt(double t);

    bool quit_ = false;
    bool dirty_ = true;
};

} // namespace goby
