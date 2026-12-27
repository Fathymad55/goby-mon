// The one interface the app knows about. X11 and Win32 both implement it, so
// nothing above this file knows which OS it is running on.
#pragma once

#include <memory>
#include <string>
#include <vector>

namespace goby {

// Logical keys, mapped from each platform's own codes by its backend.
namespace Key {
enum { Unknown = 0, Space = 1, Left = 2, Right = 3, Home = 4, Escape = 5, Delete = 6,
       Return = 7, Tab = 8, Up = 9, Down = 10 };
}

struct InputEvent {
    enum Type { NoEvent, MouseDown, MouseUp, MouseMove, KeyDown, Wheel, WindowClose } type = NoEvent;
    int x = 0, y = 0;
    int button = 0;
    int key = Key::Unknown;
    char32_t ch = 0;        // printable character for text fields, 0 if none
    bool shift = false;
    bool ctrl = false;
    int wheel = 0;          // +1 up, -1 down
};

// Files dropped on the window from the desktop, and where they landed.
struct DropEvent {
    std::vector<std::string> paths;
    int x = 0, y = 0;      // window coordinates of the drop
};

class Window {
public:
    virtual ~Window() = default;
    virtual bool create(int width, int height, const std::string& title) = 0;
    virtual void destroy() = 0;
    // Pulls one pending event. Returns false when the queue is empty.
    virtual bool poll(InputEvent& ev) = 0;
    virtual void present(const uint32_t* framebuffer) = 0;
    virtual int width() const = 0;
    virtual int height() const = 0;
    // Keeps the process responsive on platforms that need it between frames.
    virtual void pump() {}
    // Takes one drop that arrived since the last call. False when there is none,
    // or when the platform cannot take file drops at all.
    virtual bool pollDrop(DropEvent& drop) { (void)drop; return false; }
};

std::unique_ptr<Window> createPlatformWindow();

} // namespace goby
