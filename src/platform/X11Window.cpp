#include "platform/X11Window.h"

#include <X11/Xlib.h>
#include <X11/Xutil.h>
#include <X11/keysym.h>

#include <cstdlib>
#include <cstring>

namespace goby {

bool X11Window::create(int width, int height, const std::string& title) {
    Display* dpy = XOpenDisplay(nullptr);
    if (!dpy) return false;
    display_ = dpy;
    width_ = width;
    height_ = height;

    int screen = DefaultScreen(dpy);
    Window root = RootWindow(dpy, screen);
    Window win = XCreateSimpleWindow(dpy, root, 0, 0, (unsigned)width, (unsigned)height, 0,
                                     BlackPixel(dpy, screen), BlackPixel(dpy, screen));
    XStoreName(dpy, win, title.c_str());
    XSelectInput(dpy, win, ExposureMask | KeyPressMask | ButtonPressMask | ButtonReleaseMask |
                               PointerMotionMask | StructureNotifyMask);
    XSizeHints hints;
    memset(&hints, 0, sizeof hints);
    hints.flags = PMinSize;
    hints.min_width = 900;
    hints.min_height = 600;
    XSetWMNormalHints(dpy, win, &hints);
    XMapWindow(dpy, win);
    XFlush(dpy);

    gc_ = XCreateGC(dpy, win, 0, nullptr);

    // Our framebuffer is 0x00RRGGBB words; on a little-endian box X sees B,G,R,X.
    char* data = (char*)calloc((size_t)width * height, 4);
    XImage* img = XCreateImage(dpy, DefaultVisual(dpy, screen), (unsigned)DefaultDepth(dpy, screen),
                               ZPixmap, 0, data, (unsigned)width, (unsigned)height, 32, 0);
    image_ = img;
    window_ = win;
    return true;
}

void X11Window::destroy() {
    if (!display_) return;
    Display* dpy = (Display*)display_;
    if (image_) {
        XImage* img = (XImage*)image_;
        // XDestroyImage frees the data pointer we allocated.
        XDestroyImage(img);
        image_ = nullptr;
    }
    if (gc_) { XFreeGC(dpy, (GC)gc_); gc_ = nullptr; }
    if (window_) { XDestroyWindow(dpy, (Window)window_); window_ = 0; }
    XCloseDisplay(dpy);
    display_ = nullptr;
}

bool X11Window::poll(InputEvent& ev) {
    Display* dpy = (Display*)display_;
    if (!dpy) return false;
    while (XPending(dpy)) {
        XEvent e;
        XNextEvent(dpy, &e);
        switch (e.type) {
            case ButtonPress:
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
                ev.type = InputEvent::KeyDown;
                ev.key = (int)XLookupKeysym(&e.xkey, 0);
                ev.shift = (e.xkey.state & ShiftMask) != 0;
                return true;
            }
            case ClientMessage:
                if ((Atom)e.xclient.data.l[0] == XInternAtom(dpy, "WM_DELETE_WINDOW", True)) {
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

void X11Window::present(const uint32_t* framebuffer) {
    if (!display_ || !image_) return;
    Display* dpy = (Display*)display_;
    XImage* img = (XImage*)image_;
    memcpy(img->data, framebuffer, (size_t)width_ * height_ * 4);
    XPutImage(dpy, (Window)window_, (GC)gc_, img, 0, 0, 0, 0, (unsigned)width_, (unsigned)height_);
    XFlush(dpy);
}

} // namespace goby
