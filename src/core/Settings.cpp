#include "core/Settings.h"

#include "platform/Paths.h"

#include <algorithm>
#include <cmath>
#include <cstdlib>
#include <fstream>
#include <sstream>

namespace goby {

std::string defaultSettingsPath() { return executableDir() + "goby-settings.txt"; }

void clampSettings(Settings& s) {
    static const int sizes[4][2] = {{1920, 1080}, {1280, 720}, {1080, 1920}, {1080, 1080}};
    bool known = false;
    for (auto& sz : sizes)
        if (s.canvasW == sz[0] && s.canvasH == sz[1]) known = true;
    if (!known) { s.canvasW = 1920; s.canvasH = 1080; }
    if (s.fps < 10) s.fps = 10;
    if (s.fps > 60) s.fps = 60;
    if (s.defaultImageSeconds < 0.5) s.defaultImageSeconds = 0.5;
    if (s.defaultImageSeconds > 60) s.defaultImageSeconds = 60;
    if (s.defaultTextSeconds < 0.5) s.defaultTextSeconds = 0.5;
    if (s.defaultTextSeconds > 60) s.defaultTextSeconds = 60;
    if (s.autosaveSeconds < 10) s.autosaveSeconds = 10;
    if (s.autosaveSeconds > 3600) s.autosaveSeconds = 3600;
    if (s.snapDistance < 2) s.snapDistance = 2;
    if (s.snapDistance > 40) s.snapDistance = 40;
    if (s.theme < 0) s.theme = 0;
    if (s.theme > 2) s.theme = 2;
    if (s.language != "ar" && s.language != "en") s.language = "ar";
}

bool saveSettings(const std::string& path, const Settings& in) {
    Settings s = in;
    clampSettings(s);
    std::ofstream f(path, std::ios::binary | std::ios::trunc);
    if (!f) return false;
    f << "goby-settings\t1\n";
    f << "canvas\t" << s.canvasW << "\t" << s.canvasH << "\n";
    f << "fps\t" << s.fps << "\n";
    f << "imageSeconds\t" << s.defaultImageSeconds << "\n";
    f << "textSeconds\t" << s.defaultTextSeconds << "\n";
    f << "autosaveSeconds\t" << s.autosaveSeconds << "\n";
    f << "autosaveDir\t" << s.autosaveDir << "\n";
    f << "snap\t" << (s.snap ? 1 : 0) << "\n";
    f << "snapDistance\t" << s.snapDistance << "\n";
    f << "theme\t" << s.theme << "\n";
    f << "language\t" << s.language << "\n";
    f << "tempDir\t" << s.tempDir << "\n";
    f << "gpu\t" << (s.gpu ? 1 : 0) << "\n";
    f.close();
    return (bool)f;
}

bool loadSettings(const std::string& path, Settings& out) {
    std::ifstream f(path, std::ios::binary);
    if (!f) return false;
    Settings s;
    bool header = false;
    std::string line;
    while (std::getline(f, line)) {
        if (!line.empty() && line.back() == '\r') line.pop_back();
        std::vector<std::string> parts;
        std::string cur;
        for (char c : line) {
            if (c == '\t') { parts.push_back(cur); cur.clear(); }
            else cur += c;
        }
        parts.push_back(cur);
        if (parts.empty()) continue;
        const std::string& k = parts[0];
        auto v = [&](size_t i) { return i < parts.size() ? parts[i] : std::string(); };
        if (k == "goby-settings") header = true;
        else if (k == "canvas") { s.canvasW = atoi(v(1).c_str()); s.canvasH = atoi(v(2).c_str()); }
        else if (k == "fps") s.fps = atof(v(1).c_str());
        else if (k == "imageSeconds") s.defaultImageSeconds = atof(v(1).c_str());
        else if (k == "textSeconds") s.defaultTextSeconds = atof(v(1).c_str());
        else if (k == "autosaveSeconds") s.autosaveSeconds = atoi(v(1).c_str());
        else if (k == "autosaveDir") s.autosaveDir = v(1);
        else if (k == "snap") s.snap = v(1) == "1";
        else if (k == "snapDistance") s.snapDistance = atof(v(1).c_str());
        else if (k == "theme") s.theme = atoi(v(1).c_str());
        else if (k == "language") s.language = v(1);
        else if (k == "tempDir") s.tempDir = v(1);
        else if (k == "gpu") s.gpu = v(1) == "1";
    }
    if (!header) return false;
    clampSettings(s);
    out = s;
    return true;
}

} // namespace goby
