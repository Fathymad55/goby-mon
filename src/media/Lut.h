// 3D LUTs in the .cube format, the one DaVinci, Premiere and Camtasia all
// exchange. Imported once and cached; applied per pixel in the compositor.
#pragma once

#include <string>
#include <vector>

namespace goby {

struct Lut {
    int size = 0;                 // edge length (17, 33, ...)
    std::vector<float> table;     // size^3 * 3, red fastest
    bool valid() const { return size > 1 && table.size() == (size_t)size * size * size * 3; }
};

const Lut* lutFor(const std::string& path);   // nullptr when it cannot be read

// Writes an identity LUT, so the format round-trips.
bool writeIdentityCube(const std::string& path, int size = 17);

} // namespace goby
