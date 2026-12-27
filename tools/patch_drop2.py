p = 'src/platform/WindowX11.cpp'
s = open(p, encoding='utf-8').read()

# atoms for the XDND protocol, set up with the window
s = s.replace('''        XSelectInput(dpy, win_, ExposureMask | KeyPressMask | ButtonPressMask |
                                    ButtonReleaseMask | PointerMotionMask | StructureNotifyMask);''',
'''        XSelectInput(dpy, win_, ExposureMask | KeyPressMask | ButtonPressMask |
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
        uriList_ = XInternAtom(dpy, "text/uri-list", False);''', 1)

# handle the protocol in poll()
s = s.replace('''                case ClientMessage:
                    if ((Atom)e.xclient.data.l[0] == XInternAtom(dpy, "WM_DELETE_WINDOW", False)) {
                        ev.type = InputEvent::WindowClose;
                        return true;
                    }
                    break;''',
'''                case ClientMessage:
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
                        size_t end = text.find('\\n', pos);
                        std::string line = text.substr(pos, end == std::string::npos
                                                               ? std::string::npos : end - pos);
                        pos = end == std::string::npos ? text.size() : end + 1;
                        if (!line.empty() && line.back() == '\\r') line.pop_back();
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
                }''', 1)

# and expose them
s = s.replace('''    int width() const override { return w_; }''',
'''    bool pollDrop(DropEvent& drop) override {
        if (drops_.empty()) return false;
        drop = drops_.front();
        drops_.erase(drops_.begin());
        return true;
    }

    int width() const override { return w_; }''', 1)

s = s.replace('''    int w_ = 0, h_ = 0;
};''', '''    int w_ = 0, h_ = 0;
    // XDND state: who is dragging, where the pointer is, and the drops read
    // since the last poll.
    Atom xdndEnter_ = 0, xdndPosition_ = 0, xdndDrop_ = 0, xdndLeave_ = 0, xdndStatus_ = 0,
         xdndFinished_ = 0, xdndSelection_ = 0, uriList_ = 0;
    unsigned long dropSource_ = 0;
    int dropX_ = 0, dropY_ = 0;
    bool dropPending_ = false;
    std::vector<DropEvent> drops_;
};''', 1)
open(p, 'w', encoding='utf-8').write(s)
print('ok')
