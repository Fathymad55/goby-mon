#include "media/Lut.h"

#include <cmath>
#include <cstdio>
#include <fstream>
#include <sstream>
#include <unordered_map>

namespace goby {
namespace {

std::unordered_map<std::string, Lut> gCache;

bool parseCube(const std::string& path, Lut& out) {
    std::ifstream f(path);
    if (!f) return false;
    std::string line;
    int size = 0;
    std::vector<float> values;
    while (std::getline(f, line)) {
        if (!line.empty() && line.back() == '\r') line.pop_back();
        if (line.empty() || line[0] == '#') continue;
        if (line.rfind("LUT_3D_SIZE", 0) == 0) {
            std::istringstream is(line.substr(11));
            is >> size;
            continue;
        }
        if (line.rfind("TITLE", 0) == 0 || line.rfind("DOMAIN", 0) == 0 ||
            line.rfind("LUT_1D", 0) == 0)
            continue;
        std::istringstream is(line);
        float r, g, b;
        if (is >> r >> g >> b) {
            values.push_back(r);
            values.push_back(g);
            values.push_back(b);
        }
    }
    if (size < 2 || values.size() != (size_t)size * size * size * 3) return false;
    out.size = size;
    out.table = std::move(values);
    return true;
}

} // namespace

const Lut* lutFor(const std::string& path) {
    if (path.empty()) return nullptr;
    auto it = gCache.find(path);
    if (it != gCache.end()) return it->second.valid() ? &it->second : nullptr;
    Lut lut;
    parseCube(path, lut);
    auto res = gCache.emplace(path, std::move(lut));
    return res.first->second.valid() ? &res.first->second : nullptr;
}

bool writeIdentityCube(const std::string& path, int size) {
    std::ofstream f(path);
    if (!f) return false;
    f << "TITLE \"goby identity\"\nLUT_3D_SIZE " << size << "\n";
    for (int b = 0; b < size; ++b)
        for (int g = 0; g < size; ++g)
            for (int r = 0; r < size; ++r)
                f << (float)r / (size - 1) << " " << (float)g / (size - 1) << " "
                  << (float)b / (size - 1) << "\n";
    return true;
}

} // namespace goby
