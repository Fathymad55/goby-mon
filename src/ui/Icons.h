// One icon family, drawn as vector paths on a 16-unit grid. Nothing here loads
// an image: the icons stay crisp at any size, look the same on both platforms
// and keep the build offline. Stroke weight is one unit so every icon reads the
// same at 16 px, which is the size most of them are used at.
#pragma once

#include <cstdint>

namespace goby {

class Painter;

enum class Icon {
    Select = 0, Razor, Text, Hand,
    Lock, Unlock, Eye, EyeOff, Speaker, SpeakerOff, Headphones, Mic,
    Fx, Keyframe, Freeze, Speed, Chain,
    Play, Pause, Scissors, Copy, Trash, Magnet, ZoomIn, ZoomOut, Fit,
    SkipStart, StepBack, StepForward,
    Plus, Minus, ChevronDown, Settings, Folder, Image, Waveform,
    // Item kinds and sections: one glyph per thing the user can put on the
    // timeline or open in the window.
    ItemVideo, ItemAudio, ItemText, ItemImage, ItemChart,
    SecMedia, SecPreview, SecTimeline, SecInspector, SecTools, SecExport,
    Mask, Pen, Help, Undo, Redo, Save, RedoArrow,
    Count
};

// size is the box the icon is drawn in; x, y is its top-left corner.
void drawIcon(Painter& p, Icon id, int x, int y, int size, uint32_t color);

} // namespace goby
