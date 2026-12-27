// Every user-visible string lives here, once, with an Arabic and an English
// entry. Switching the language re-reads this table, so the whole interface
// changes in place without a restart and without touching the project.
//
// The layout never mirrors: the correction from the user is that both languages
// keep exactly the same geometry, and only the words change. Text inside a field
// still aligns by its own language, and every width is measured per language.
#pragma once

namespace goby {

enum class Str {
    // Menus
    MenuFile = 0, MenuEdit, MenuView, MenuText, MenuTools, MenuExport, MenuHelp,
    // File menu
    NewProject, OpenProject, SaveProject, ImportImage, SaveTemplate, ApplyTemplate,
    SwapMedia, Quit,
    // Edit menu
    Undo, Redo, SplitAtPlayhead, DuplicateClip, DeleteClip, AddVideoTrack, AddAudioTrack,
    SelectAll, GroupSelected, Ungroup, RippleDelete, OpenGap,
    // View menu
    ZoomIn, ZoomOut, SnapAuto, SafeAreas, Scopes, ThemeDark, ThemeNeutral,
    // Text menu
    AddText, LongText, EditText, ImportSrt, ExportAss,
    // Tools menu
    MotionPath, Callout, SaveMotionPreset, ApplyMotionPreset, Settings, Studio,
    // Export menu
    ExportMp4, ExportWav, ExportGif, ExportMp3,
    // Help
    About,
    // Tabs and panels
    TabMedia, TabTools, TabTransitions, TabTexts, TabStudio,
    PanelMedia, PanelPreview, PanelProperties,
    // Transport and timeline
    Play, Pause, Split, Copy, Delete, Snap, Fit, NewTrack,
    // Common dialog words
    Cancel, Start, Ok, Save, Open, Close, Export, SettingsTitle, Language, Arabic, English,
    // Studio and panels added after the first table
    CloseTool, StudioCharts, StudioExport, SectionTextStyles, SectionCalloutShape,
    SectionSpeedCurve, SectionMotionPresets, SectionTransitions, SectionCamera,
    SectionAudio, SectionColour, SectionEffects, SectionText,
    // Status
    Ready, Exported, ExportFailed, Saved, LoadFailed,
    // The chart tool's panel
    ChartInsert, ChartAddRow, ChartDelRow, ChartSortRows, ChartTransparent, ChartFilled,
    ChartRtl, ChartGrid, ChartEnter, ChartHold, ChartExit, ChartSeconds, ChartData,
    Count
};

// The language in force: "ar" (default) or "en".
void setLanguage(const char* code);
const char* languageCode();
// The string for this key in the current language. Never null.
const char* T(Str key);

} // namespace goby
