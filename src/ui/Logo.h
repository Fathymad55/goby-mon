// The program's mark: the two letters GM on their own, with real depth. No
// plate, no ring, no outline: the relief is built from a light direction, a
// bevel and a contact shadow, and the background stays transparent.
#pragma once

#include <cstdint>

namespace goby {

class Painter;
class Font;
class TextShaper;

// Draws GM with its depth at the given size. The letters are rendered once into
// a scratch mask, so the extrusion, the bevel and the shadow all come from the
// same shape and stay sharp at any size.
void drawLogoMark(Painter& p, const Font& font, TextShaper& shaper, int x, int y, int size);

// The mark large and at header size, on a transparent-looking backdrop, so it
// can be judged at both sizes before it is applied.
void drawLogoSample(Painter& p, const Font& font, TextShaper& shaper, int w, int h);

}  // namespace goby
