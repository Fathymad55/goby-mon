// Non-video layers (text today, images next) painted on top of the decoded
// frame. The exporter and the preview both call this, so what the user sees is
// what the file gets.
#pragma once

#include "core/Model.h"

namespace goby {

class Painter;

// Draws every text clip covering t into the rect (rx, ry, rw, rh), which stands
// for the whole frame: 1080-pixel design units are scaled by rh / 1080.
// Draws every image clip covering t into the same frame rect.
void drawImageOverlays(const TimelineModel& model, double t, Painter& p, int rx, int ry, int rw, int rh);

// Paints one text clip into the given frame rect. progress (0..1) drives the
// caption animations (typewriter, karaoke, credits).
void drawTextClip(const Clip& c, double progress, Painter& p, int rx, int ry, int rw, int rh);

void drawTextOverlays(const TimelineModel& model, double t, Painter& p, int rx, int ry, int rw, int rh);

} // namespace goby
