// One palette drives the whole interface. Adding a theme means adding one
// entry here and nothing else: every colour in the app comes from this struct.
#pragma once

#include "ui/Painter.h"

#include <cstdint>

namespace goby {

struct Theme {
    const char* name;
    uint32_t bg;         // window behind the panels
    uint32_t panel;      // panel body
    uint32_t panelAlt;   // raised row / control
    uint32_t menuBg;     // menus and dialogs
    uint32_t border;     // hairlines
    uint32_t text;
    uint32_t textDim;
    uint32_t textOff;
    uint32_t accent;     // selection and primary buttons
    uint32_t accentText; // text on accent
    uint32_t playhead;
    uint32_t green;
    uint32_t previewBg;  // letterbox around the picture
    // Clip families: video, audio, text, image.
    uint32_t clipVideo, clipAudio, clipText, clipImage;
    // When true clips are drawn as a thin stroke over a translucent fill
    // instead of a solid block.
    bool strokeClips;
};

const Theme& theme();
void setTheme(int index);
int themeCount();

// The colour a section of the window carries, and the colour an item kind
// carries. Both lists live in one place so a colour cannot mean two things.
uint32_t sectionColor(int section);
uint32_t itemColor(int kind);

// A clip's colour, nudged per track so neighbours read apart without shouting.
uint32_t clipColor(const Theme& t, int type, int trackIndex);

} // namespace goby
