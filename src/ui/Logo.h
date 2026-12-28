// The program's mark, drawn the same way the icons are: vector shapes, no image
// file, crisp at any size. The depth is built from a light direction and a
// contact shadow only - no glow, no bloom, no haze around the edges.
#pragma once

#include <cstdint>

namespace goby {

class Painter;

// 0: a bevelled tile with the monogram in relief.
// 1: a round badge with a bevel ring and the monogram cut in.
// 2: the flat tile the program used before, for the before/after comparison.
void drawLogoMark(Painter& p, int x, int y, int size, int variant);

// The three candidates side by side, with the old mark first, for the sample
// the user approves before anything is applied across the interface.
void drawLogoSample(Painter& p, int w, int h);

}  // namespace goby
