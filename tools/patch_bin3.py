p = 'src/ui/App.cpp'
s = open(p, encoding='utf-8').read()

# ---- every item that was dead gets a handler ---------------------------
old = '''    } else if (action >= ActMaskShapeFirst && action < ActMaskShapeFirst + 8) {'''
new = '''    } else if (action == ActImportImage) {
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
    } else if (action >= ActMaskShapeFirst && action < ActMaskShapeFirst + 8) {'''
assert old in s
s = s.replace(old, new, 1)

# ---- the list a test checks the menus against --------------------------
s = s.replace('''void App::applyDemoMenus() {''', '''// True when runAction has a branch for this action. The menus are checked
// against this list, so a menu item that was added without a handler fails a
// test instead of looking like a working button.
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

void App::applyDemoMenus() {''', 1)
open(p, 'w', encoding='utf-8').write(s)
print('ok')
