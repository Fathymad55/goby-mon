#include "core/FadePresets.h"

#include "platform/Paths.h"

#include <algorithm>
#include <cmath>
#include <cstdlib>
#include <fstream>
#include <sstream>

namespace goby {

std::vector<FadePreset> defaultFadePresets() {
    return {
        {"تلاشي ناعم", true, 0.6, 0.6, FadeCurve::SCurve},
        {"قطع سريع", true, 0.15, 0.15, FadeCurve::Linear},
        {"دخول طويل", true, 2.0, 0.8, FadeCurve::EaseIn},
        {"خروج طويل", true, 0.8, 2.0, FadeCurve::EaseOut},
        {"ظهور ناعم", false, 0.5, 0.5, FadeCurve::SCurve},
        {"تحول سريع", false, 0.2, 0.2, FadeCurve::Linear},
        {"فتح بطيء", false, 1.5, 0.6, FadeCurve::EaseIn},
        {"غلق بطيء", false, 0.6, 1.5, FadeCurve::EaseOut},
    };
}

std::string defaultFadePresetsPath() { return executableDir() + "goby-fade-presets.txt"; }

void applyFadeTo(Clip& c, const FadePreset& fp) {
    double half = std::max(0.05, c.duration * 0.5);
    c.fadeIn = std::min(std::max(0.0, fp.in), half);
    c.fadeOut = std::min(std::max(0.0, fp.out), half);
    c.fadeInCurve = fp.curve;
    c.fadeOutCurve = fp.curve;
}

std::string fadePresetSafeName(const std::string& name) {
    std::string out;
    for (char c : name) {
        if (c == '\t' || c == '\n' || c == '\r') out += ' ';
        else out += c;
    }
    while (!out.empty() && out.front() == ' ') out.erase(out.begin());
    while (!out.empty() && out.back() == ' ') out.pop_back();
    return out;
}

bool loadFadePresets(const std::string& path, std::vector<FadePreset>& out) {
    std::ifstream f(path);
    if (!f) return false;
    std::vector<FadePreset> read;
    std::string line;
    bool first = true;
    while (std::getline(f, line)) {
        if (first) {
            first = false;
            if (line.rfind("goby-fade-presets", 0) == 0) continue;
        }
        if (line.empty()) continue;
        std::vector<std::string> parts;
        std::string cur;
        for (char c : line) {
            if (c == '\t') { parts.push_back(cur); cur.clear(); }
            else cur += c;
        }
        parts.push_back(cur);
        if (parts.size() < 5) continue;
        FadePreset p;
        p.name = fadePresetSafeName(parts[0]);
        if (p.name.empty()) continue;
        p.audio = atoi(parts[1].c_str()) != 0;
        p.in = atof(parts[2].c_str());
        p.out = atof(parts[3].c_str());
        int curve = atoi(parts[4].c_str());
        if (curve < 0 || curve >= (int)FadeCurve::Count) curve = 0;
        p.curve = (FadeCurve)curve;
        read.push_back(p);
    }
    if (read.empty()) return false;
    out = read;
    return true;
}

bool saveFadePresets(const std::string& path, const std::vector<FadePreset>& list) {
    std::ofstream f(path, std::ios::binary | std::ios::trunc);
    if (!f) return false;
    f << "goby-fade-presets\t1\n";
    for (const auto& p : list) {
        std::string name = fadePresetSafeName(p.name);
        if (name.empty()) name = "بدون اسم";
        f << name << "\t" << (p.audio ? 1 : 0) << "\t" << p.in << "\t" << p.out << "\t"
          << (int)p.curve << "\n";
    }
    return true;
}

} // namespace goby
