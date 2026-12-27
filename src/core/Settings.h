// Preferences: the few numbers and switches that change how the editor behaves.
// Kept in a small tab-separated file next to the project so a build can be
// moved, read and repaired by hand.
#pragma once

#include <string>

namespace goby {

struct Settings {
    // Project defaults used when a new project starts and when exporting.
    int canvasW = 1920;
    int canvasH = 1080;
    double fps = 30.0;
    double defaultImageSeconds = 5.0;
    double defaultTextSeconds = 3.0;
    // Autosave: how often, and where (empty = beside the executable).
    int autosaveSeconds = 120;
    std::string autosaveDir;
    // Timeline behaviour.
    bool snap = true;
    double snapDistance = 8.0;   // pixels
    // Interface.
    int theme = 2;   // the calm palette is the default look
    std::string language = "ar";
    std::string tempDir;
    // Encoding: prefer a hardware encoder when the machine has one.
    bool gpu = false;
};

std::string defaultSettingsPath();
bool loadSettings(const std::string& path, Settings& out);
bool saveSettings(const std::string& path, const Settings& s);

// Snaps a value into the range the dialogs offer, so a hand-edited file can
// never put the editor into a state its own controls cannot reach.
void clampSettings(Settings& s);

} // namespace goby
