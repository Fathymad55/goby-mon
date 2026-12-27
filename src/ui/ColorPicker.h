// One colour control for the whole app: a hue strip beside a saturation and
// value square, drawn and hit-tested here so no panel brings its own version.
#pragma once

#include <cstdint>

namespace goby {

class Painter;

struct Hsv {
    double h = 0.0;   // 0..1, red at 0
    double s = 0.0;   // 0..1
    double v = 0.0;   // 0..1
};

Hsv rgbToHsv(uint32_t rgb);
uint32_t hsvToRgb(Hsv hsv);

// Where the two parts of the picker ended up, so a click can be mapped back to a
// colour without guessing the geometry twice.
struct ColorPickerRects {
    int hueX = 0, hueY = 0, hueW = 0, hueH = 0;
    int svX = 0, svY = 0, svW = 0, svH = 0;
    bool inside(int x, int y) const;
};

// Draws the picker inside the given box, showing `color`, and returns its rects.
ColorPickerRects drawColorPicker(Painter& p, int x, int y, int w, int h, uint32_t color);

// The colour a click at (x, y) picks. `color` is the colour on screen now, so a
// click on the hue strip keeps the saturation and value, and a click on the
// square keeps the hue.
uint32_t colorPickedAt(const ColorPickerRects& r, uint32_t color, int x, int y);

} // namespace goby
