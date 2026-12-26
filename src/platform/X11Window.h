// Platform layer, X11 backend. Windows gets a Win32 backend with the same
// interface (create / poll / present / destroy); nothing above this file knows
// which OS it is running on.
#pragma once

#include <cstdint>
#include <string>

namespace goby {

struct InputEvent {
    enum Type { NoEvent, MouseDown, MouseUp, MouseMove, KeyDown, WindowClose } type = NoEvent;
    int x = 0, y = 0;
    int button = 0;
    int key = 0;      // X keysym
    bool shift = false;
};

class X11Window {
public:
    bool create(int width, int height, const std::string& title);
    void destroy();
    bool poll(InputEvent& ev);
    void present(const uint32_t* framebuffer);
    int width() const { return width_; }
    int height() const { return height_; }

private:
    void* display_ = nullptr;
    unsigned long window_ = 0;
    void* gc_ = nullptr;
    void* image_ = nullptr;
    int width_ = 0, height_ = 0;
};

} // namespace goby
