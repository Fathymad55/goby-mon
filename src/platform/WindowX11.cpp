#include "platform/Window.h"

#include <X11/Xlib.h>
#include <X11/Xatom.h>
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
                                    ButtonReleaseMask | PointerMotionMask | StructureNotifyMask |
                                    PropertyChangeMask);

        // File drops: the XDND protocol. The window says it is a drop target and
        // answers a drop with the text/uri-list the file manager offers.
        Atom xdndAware = XInternAtom(dpy, "XdndAware", False);
        long version = 5;
        XChangeProperty(dpy, win_, xdndAware, XA_ATOM, 32, PropModeReplace,
                        (unsigned char*)&version, 1);
        xdndEnter_ = XInternAtom(dpy, "XdndEnter", False);
        xdndPosition_ = XInternAtom(dpy, "XdndPosition", False);
        xdndDrop_ = XInternAtom(dpy, "XdndDrop", False);
        xdndLeave_ = XInternAtom(dpy, "XdndLeave", False);
        xdndStatus_ = XInternAtom(dpy, "XdndStatus", False);
        xdndFinished_ = XInternAtom(dpy, "XdndFinished", False);
        xdndSelection_ = XInternAtom(dpy, "XdndSelection", False);
        uriList_ = XInternAtom(dpy, "text/uri-list", False);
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
                    if (e.xclient.message_type == xdndEnter_) {
                        dropSource_ = (::Window)e.xclient.data.l[0];
                        dropPending_ = true;
                        break;
                    }
                    if (e.xclient.message_type == xdndPosition_) {
                        // The position is in root coordinates; the app wants the
                        // window's own, so the drop lands where it looks.
                        int rootX = (int)(e.xclient.data.l[2] >> 16);
                        int rootY = (int)(e.xclient.data.l[2] & 0xffff);
                        ::Window child = 0;
                        int wx = rootX, wy = rootY;
                        XTranslateCoordinates(dpy, RootWindow(dpy, DefaultScreen(dpy)), win_,
                                              rootX, rootY, &wx, &wy, &child);
                        dropX_ = wx;
                        dropY_ = wy;
                        // Accept: the file manager only sends the drop if the
                        // target says yes.
                        XEvent reply{};
                        reply.xclient.type = ClientMessage;
                        reply.xclient.display = dpy;
                        reply.xclient.window = dropSource_;
                        reply.xclient.message_type = xdndStatus_;
                        reply.xclient.format = 32;
                        reply.xclient.data.l[0] = (long)win_;
                        reply.xclient.data.l[1] = 1;   // accept
                        reply.xclient.data.l[2] = 0;
                        reply.xclient.data.l[3] = 0;
                        reply.xclient.data.l[4] = None;
                        XSendEvent(dpy, dropSource_, False, NoEventMask, &reply);
                        break;
                    }
                    if (e.xclient.message_type == xdndDrop_) {
                        dropSource_ = (::Window)e.xclient.data.l[0];
                        XConvertSelection(dpy, xdndSelection_, uriList_,
                                          XInternAtom(dpy, "GOBY_DROP", False), win_,
                                          CurrentTime);
                        break;
                    }
                    if (e.xclient.message_type == xdndLeave_) {
                        dropPending_ = false;
                        dropSource_ = 0;
                        break;
                    }
                    break;
                case SelectionNotify: {
                    if (e.xselection.property == None) break;
                    Atom type = 0;
                    int format = 0;
                    unsigned long count = 0, after = 0;
                    unsigned char* data = nullptr;
                    if (XGetWindowProperty(dpy, win_, e.xselection.property, 0, 65536, True,
                                           AnyPropertyType, &type, &format, &count, &after,
                                           &data) != Success || !data)
                        break;
                    // text/uri-list: one file:// URI per line.
                    std::string text((char*)data, count);
                    XFree(data);
                    DropEvent drop;
                    drop.x = dropX_;
                    drop.y = dropY_;
                    size_t pos = 0;
                    while (pos < text.size()) {
                        size_t end = text.find('\n', pos);
                        std::string line = text.substr(pos, end == std::string::npos
                                                               ? std::string::npos : end - pos);
                        pos = end == std::string::npos ? text.size() : end + 1;
                        if (!line.empty() && line.back() == '\r') line.pop_back();
                        if (line.rfind("file://", 0) != 0) continue;
                        std::string path = line.substr(7);
                        // Percent escapes are the file manager's, not the path's.
                        std::string decoded;
                        for (size_t i = 0; i < path.size(); ++i) {
                            if (path[i] == '%' && i + 2 < path.size()) {
                                char hex[3] = {path[i + 1], path[i + 2], 0};
                                decoded += (char)strtol(hex, nullptr, 16);
                                i += 2;
                            } else {
                                decoded += path[i];
                            }
                        }
                        if (!decoded.empty()) drop.paths.push_back(decoded);
                    }
                    if (!drop.paths.empty()) {
                        drops_.push_back(drop);
                        dropPending_ = false;
                        dropSource_ = 0;
                    }
                    break;
                }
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

    bool pollDrop(DropEvent& drop) override {
        if (drops_.empty()) return false;
        drop = drops_.front();
        drops_.erase(drops_.begin());
        return true;
    }

    int width() const override { return w_; }
    int height() const override { return h_; }

private:
    void* dpy_ = nullptr;
    unsigned long win_ = 0;
    void* gc_ = nullptr;
    void* img_ = nullptr;
    int w_ = 0, h_ = 0;
    // XDND state: who is dragging, where the pointer is, and the drops read
    // since the last poll.
    Atom xdndEnter_ = 0, xdndPosition_ = 0, xdndDrop_ = 0, xdndLeave_ = 0, xdndStatus_ = 0,
         xdndFinished_ = 0, xdndSelection_ = 0, uriList_ = 0;
    unsigned long dropSource_ = 0;
    int dropX_ = 0, dropY_ = 0;
    bool dropPending_ = false;
    std::vector<DropEvent> drops_;
};

std::unique_ptr<Window> createPlatformWindow() { return std::make_unique<WindowX11>(); }

} // namespace goby
