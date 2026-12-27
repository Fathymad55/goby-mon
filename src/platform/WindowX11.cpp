#include "platform/Window.h"

#include <X11/Xlib.h>
#include <X11/Xutil.h>
#include <X11/keysym.h>

#include <cstdlib>
#include <cstring>

namespace goby {

class WindowX11 : public Window {
public:
    ~WindowX11() override { destroy(); }

    bool create(int width, int height, const std::string& title) override {
        Display* dpy = XOpenDisplay(nullptr);
        if (!dpy) return false;
        dpy_ = dpy;
        w_ = width;
        h_ = height;

        int screen = DefaultScreen(dpy);
        ::Window root = RootWindow(dpy, screen);
        win_ = XCreateSimpleWindow(dpy, root, 0, 0, (unsigned)width, (unsigned)height, 0,
                                   BlackPixel(dpy, screen), BlackPixel(dpy, screen));

        // UTF-8 title, so a project name in Arabic is not mangled.
        XStoreName(dpy, win_, title.c_str());
        Atom utf8 = XInternAtom(dpy, "UTF8_STRING", False);
        Atom netName = XInternAtom(dpy, "_NET_WM_NAME", False);
        XChangeProperty(dpy, win_, netName, utf8, 8, PropModeReplace,
                        (const unsigned char*)title.c_str(), (int)title.size());

        XSelectInput(dpy, win_, ExposureMask | KeyPressMask | ButtonPressMask |
                                    ButtonReleaseMask | PointerMotionMask | StructureNotifyMask);
        Atom wmDelete = XInternAtom(dpy, "WM_DELETE_WINDOW", False);
        XSetWMProtocols(dpy, win_, &wmDelete, 1);
        XMapWindow(dpy, win_);
        XFlush(dpy);

        gc_ = XCreateGC(dpy, win_, 0, nullptr);
        char* data = (char*)calloc((size_t)width * height, 4);
        img_ = XCreateImage(dpy, DefaultVisual(dpy, screen), (unsigned)DefaultDepth(dpy, screen),
                            ZPixmap, 0, data, (unsigned)width, (unsigned)height, 32, 0);
        return true;
    }

    void destroy() override {
        if (!dpy_) return;
        Display* dpy = (Display*)dpy_;
        if (img_) { XDestroyImage((XImage*)img_); img_ = nullptr; }
        if (gc_) { XFreeGC(dpy, (GC)gc_); gc_ = nullptr; }
        if (win_) { XDestroyWindow(dpy, (::Window)win_); win_ = 0; }
        XCloseDisplay(dpy);
        dpy_ = nullptr;
    }

    bool poll(InputEvent& ev) override {
        Display* dpy = (Display*)dpy_;
        if (!dpy) return false;
        while (XPending(dpy)) {
            XEvent e;
            XNextEvent(dpy, &e);
            switch (e.type) {
                case ButtonPress:
                    if (e.xbutton.button == 4 || e.xbutton.button == 5) {
                        ev.type = InputEvent::Wheel;
                        ev.x = e.xbutton.x;
                        ev.y = e.xbutton.y;
                        ev.wheel = e.xbutton.button == 4 ? 1 : -1;
                        return true;
                    }
                    ev.type = InputEvent::MouseDown;
                    ev.x = e.xbutton.x; ev.y = e.xbutton.y; ev.button = e.xbutton.button;
                    return true;
                case ButtonRelease:
                    ev.type = InputEvent::MouseUp;
                    ev.x = e.xbutton.x; ev.y = e.xbutton.y; ev.button = e.xbutton.button;
                    return true;
                case MotionNotify:
                    ev.type = InputEvent::MouseMove;
                    ev.x = e.xmotion.x; ev.y = e.xmotion.y;
                    return true;
                case KeyPress: {
                    char buf[8] = {0};
                    KeySym ks = XLookupKeysym(&e.xkey, 0);
                    int n = XLookupString(&e.xkey, buf, sizeof buf - 1, &ks, nullptr);
                    int key = Key::Unknown;
                    if (ks == XK_space) key = Key::Space;
                    else if (ks == XK_Left) key = Key::Left;
                    else if (ks == XK_Right) key = Key::Right;
                    else if (ks == XK_Home) key = Key::Home;
                    else if (ks == XK_Escape) key = Key::Escape;
                    else if (ks == XK_Return || ks == XK_KP_Enter) key = Key::Return;
                    else if (ks == XK_Delete || ks == XK_BackSpace) key = Key::Delete;
                    else if (ks == XK_Tab) key = Key::Tab;
                    else if (ks == XK_Up) key = Key::Up;
                    else if (ks == XK_Down) key = Key::Down;
                    // printable characters still matter for text fields
                    if (key == Key::Unknown && n <= 0) continue;
                    ev.type = InputEvent::KeyDown;
                    ev.key = key;
                    ev.ch = 0;
                    if (n > 0) {
                        unsigned char c = (unsigned char)buf[0];
                        if (c >= 0x20 && c < 0x7f) ev.ch = (char32_t)c;
                    }
                    ev.shift = (e.xkey.state & ShiftMask) != 0;
                    ev.ctrl = (e.xkey.state & ControlMask) != 0;
                    // Ctrl+letter: XLookupString yields a control code, so take
                    // the letter from the keysym instead.
                    if (ev.ctrl && ks >= XK_a && ks <= XK_z) ev.ch = (char32_t)ks;
                    return true;
                }
                case ClientMessage:
                    if ((Atom)e.xclient.data.l[0] == XInternAtom(dpy, "WM_DELETE_WINDOW", False)) {
                        ev.type = InputEvent::WindowClose;
                        return true;
                    }
                    break;
                default:
                    break;
            }
        }
        return false;
    }

    void present(const uint32_t* framebuffer) override {
        if (!dpy_ || !img_) return;
        XImage* img = (XImage*)img_;
        memcpy(img->data, framebuffer, (size_t)w_ * h_ * 4);
        XPutImage((Display*)dpy_, (::Window)win_, (GC)gc_, img, 0, 0, 0, 0, (unsigned)w_, (unsigned)h_);
        XFlush((Display*)dpy_);
    }

    int width() const override { return w_; }
    int height() const override { return h_; }

private:
    void* dpy_ = nullptr;
    unsigned long win_ = 0;
    void* gc_ = nullptr;
    void* img_ = nullptr;
    int w_ = 0, h_ = 0;
};

std::unique_ptr<Window> createPlatformWindow() { return std::make_unique<WindowX11>(); }

} // namespace goby
