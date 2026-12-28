#include "core/Presets.h"

#include <algorithm>
#include <cmath>
#include <cstdlib>
#include <fstream>
#include <sstream>

namespace goby {

bool Preset::has(const std::string& key) const {
    for (const auto& kv : values)
        if (kv.first == key) return true;
    return false;
}

double Preset::get(const std::string& key, double fallback) const {
    for (const auto& kv : values)
        if (kv.first == key) return kv.second;
    return fallback;
}

bool loadPresets(const std::string& path, std::vector<Preset>& out, std::string* error) {
    out.clear();
    std::ifstream f(path);
    if (!f) {
        if (error) *error = "cannot read " + path;
        return false;
    }
    std::string line;
    while (std::getline(f, line)) {
        if (line.empty() || line[0] == '#') continue;
        std::istringstream ss(line);
        std::string group, name, rest;
        if (!std::getline(ss, group, '\t')) continue;
        if (!std::getline(ss, name, '\t')) continue;
        if (!std::getline(ss, rest)) rest.clear();
        Preset p;
        p.group = group;
        p.name = name;
        // key=value pairs, separated by semicolons.
        size_t at = 0;
        while (at <= rest.size()) {
            size_t semi = rest.find(';', at);
            std::string pair = rest.substr(at, semi == std::string::npos ? std::string::npos
                                                                        : semi - at);
            size_t eq = pair.find('=');
            if (eq != std::string::npos && eq > 0) {
                std::string key = pair.substr(0, eq);
                std::string val = pair.substr(eq + 1);
                p.values.push_back({key, atof(val.c_str())});
            }
            if (semi == std::string::npos) break;
            at = semi + 1;
        }
        out.push_back(p);
    }
    return true;
}

std::vector<Preset> presetsInGroup(const std::vector<Preset>& all, const std::string& group,
                                   const std::string& query) {
    std::vector<Preset> out;
    for (const auto& p : all) {
        if (!group.empty() && p.group != group) continue;
        if (!query.empty() && p.name.find(query) == std::string::npos) continue;
        out.push_back(p);
    }
    return out;
}

void applyLightPreset(const Preset& p, LightSource& L) {
    if (p.has("intensity")) L.intensity = std::max(0.0, std::min(2.0, p.get("intensity", 1.0)));
    if (p.has("radius")) L.radius = std::max(0.05, std::min(2.0, p.get("radius", 0.75)));
    if (p.has("softness")) L.softness = std::max(0.0, std::min(1.0, p.get("softness", 0.5)));
    if (p.has("blend")) L.blend = (int)std::lround(p.get("blend", 0.0));
    if (p.has("colour")) {
        // The colour is written as 0xRRGGBB in decimal in the file (a plain
        // number keeps the format readable by any tool).
        unsigned int v = (unsigned int)std::lround(p.get("colour", 16777215.0));
        L.color = 0xff000000u | (v & 0xffffffu);
    }
    if (p.has("x")) L.x = std::max(0.0, std::min(1.0, p.get("x", L.x)));
    if (p.has("y")) L.y = std::max(0.0, std::min(1.0, p.get("y", L.y)));
    L.enabled = true;
}

} // namespace goby
