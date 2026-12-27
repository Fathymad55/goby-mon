// Win32 window backend. Same four calls as the X11 backend: create, poll,
// present, destroy. The framebuffer is 0x00RRGGBB words, which is exactly what
// a 32-bit BI_RGB DIB expects on little-endian Windows.
#include "platform/Window.h"

#include <windows.h>
#include <shellapi.h>

#include <cstring>

namespace goby {

namespace {
const char* kClassName = "GobyNativeWindow";
}

class WindowWin32 : public Window {
public:
    ~WindowWin32() override { destroy(); }

    bool create(int width, int height, const std::string& title) override {
        w_ = width;
        h_ = height;

        HINSTANCE inst = GetModuleHandleW(nullptr);
        WNDCLASSEXA wc{};
        wc.cbSize = sizeof wc;
        wc.style = CS_HREDRAW | CS_VREDRAW;
        wc.lpfnWndProc = &WindowWin32::wndProc;
        wc.hInstance = inst;
        wc.hCursor = LoadCursor(nullptr, IDC_ARROW);
        wc.hbrBackground = (HBRUSH)GetStockObject(BLACK_BRUSH);
        wc.lpszClassName = kClassName;
        if (!RegisterClassExA(&wc) && GetLastError() != ERROR_CLASS_ALREADY_EXISTS) return false;

        // UTF-8 title -> wide, so an Arabic project name shows correctly.
        int wlen = MultiByteToWideChar(CP_UTF8, 0, title.c_str(), -1, nullptr, 0);
        std::wstring wtitle((size_t)wlen, L'\0');
        MultiByteToWideChar(CP_UTF8, 0, title.c_str(), -1, wtitle.data(), wlen);

        RECT rc{0, 0, width, height};
        AdjustWindowRect(&rc, WS_OVERLAPPEDWINDOW, FALSE);
        hwnd_ = CreateWindowExA(0, kClassName, "goby native", WS_OVERLAPPEDWINDOW,
                                CW_USEDEFAULT, CW_USEDEFAULT, rc.right - rc.left,
                                rc.bottom - rc.top, nullptr, nullptr, inst, this);
        if (!hwnd_) return false;
        SetWindowTextW(hwnd_, wtitle.c_str());
        // File drops: Windows hands the window a WM_DROPFILES with the paths and
        // the point the pointer was at.
        DragAcceptFiles(hwnd_, TRUE);

        // Draw into a DIB section and BitBlt it to the window: one conversion
        // path, no per-frame format juggling in the driver.
        HDC screen = GetDC(nullptr);
        memDC_ = CreateCompatibleDC(screen);
        ReleaseDC(nullptr, screen);
        BITMAPINFO bi{};
        bi.bmiHeader.biSize = sizeof(BITMAPINFOHEADER);
        bi.bmiHeader.biWidth = width;
        bi.bmiHeader.biHeight = -height;   // top-down
        bi.bmiHeader.biPlanes = 1;
        bi.bmiHeader.biBitCount = 32;
        bi.bmiHeader.biCompression = BI_RGB;
        void* bits = nullptr;
        dib_ = CreateDIBSection(memDC_, &bi, DIB_RGB_COLORS, &bits, nullptr, 0);
        if (!dib_) return false;
        SelectObject(memDC_, dib_);
        dibBits_ = bits;

        ShowWindow(hwnd_, SW_SHOW);
        UpdateWindow(hwnd_);
        SetFocus(hwnd_);
        return true;
    }

    void destroy() override {
        if (dib_) { DeleteObject(dib_); dib_ = nullptr; }
        if (memDC_) { DeleteDC(memDC_); memDC_ = nullptr; }
        if (hwnd_) { DestroyWindow(hwnd_); hwnd_ = nullptr; }
        if (installed_) { UnregisterClassA(kClassName, GetModuleHandleW(nullptr)); installed_ = false; }
    }

    bool poll(InputEvent& ev) override {
        MSG msg;
        while (PeekMessageA(&msg, nullptr, 0, 0, PM_REMOVE)) {
            if (msg.message == WM_QUIT) { ev.type = InputEvent::WindowClose; return true; }
            TranslateMessage(&msg);
            DispatchMessageA(&msg);
            if (pending_.type != InputEvent::NoEvent) {
                ev = pending_;
                pending_.type = InputEvent::NoEvent;
                return true;
            }
        }
        return false;
    }

    void present(const uint32_t* framebuffer) override {
        if (!hwnd_ || !dibBits_) return;
        memcpy(dibBits_, framebuffer, (size_t)w_ * h_ * 4);
        HDC dc = GetDC(hwnd_);
        BitBlt(dc, 0, 0, w_, h_, memDC_, 0, 0, SRCCOPY);
        ReleaseDC(hwnd_, dc);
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
    static LRESULT CALLBACK wndProc(HWND hwnd, UINT msg, WPARAM wp, LPARAM lp) {
        WindowWin32* self = nullptr;
        if (msg == WM_NCCREATE) {
            auto* cs = (CREATESTRUCTA*)lp;
            self = (WindowWin32*)cs->lpCreateParams;
            SetWindowLongPtrA(hwnd, GWLP_USERDATA, (LONG_PTR)self);
        } else {
            self = (WindowWin32*)GetWindowLongPtrA(hwnd, GWLP_USERDATA);
        }
        if (!self) return DefWindowProcA(hwnd, msg, wp, lp);

        switch (msg) {
            case WM_CLOSE:
                self->pending_.type = InputEvent::WindowClose;
                return 0;
            case WM_DESTROY:
                PostQuitMessage(0);
                return 0;
            case WM_LBUTTONDOWN:
            case WM_MOUSEMOVE:
            case WM_LBUTTONUP: {
                InputEvent e;
                e.type = msg == WM_LBUTTONDOWN ? InputEvent::MouseDown
                       : msg == WM_LBUTTONUP   ? InputEvent::MouseUp
                                                : InputEvent::MouseMove;
                e.x = (int)(short)LOWORD(lp);
                e.y = (int)(short)HIWORD(lp);
                e.button = 1;
                self->pending_ = e;
                return 0;
            }
            case WM_MOUSEWHEEL: {
                InputEvent e;
                e.type = InputEvent::Wheel;
                int delta = GET_WHEEL_DELTA_WPARAM(wp);
                e.wheel = delta > 0 ? 1 : -1;
                POINT pt;
                pt.x = (short)LOWORD(lp);
                pt.y = (short)HIWORD(lp);
                ScreenToClient(hwnd, &pt);
                e.x = pt.x;
                e.y = pt.y;
                self->pending_ = e;
                return 0;
            }
            case WM_KEYDOWN: {
                int key = Key::Unknown;
                switch (wp) {
                    case VK_SPACE: key = Key::Space; break;
                    case VK_LEFT: key = Key::Left; break;
                    case VK_RIGHT: key = Key::Right; break;
                    case VK_HOME: key = Key::Home; break;
                    case VK_ESCAPE: key = Key::Escape; break;
                    case VK_RETURN: key = Key::Return; break;
                    case VK_DELETE: key = Key::Delete; break;
                    case VK_TAB: key = Key::Tab; break;
                    case VK_UP: key = Key::Up; break;
                    case VK_DOWN: key = Key::Down; break;
                    default: break;
                }
                bool ctrl = (GetKeyState(VK_CONTROL) & 0x8000) != 0;
                if (key == Key::Unknown) {
                    // Ctrl+letter shortcuts (Ctrl+Z and friends) have no WM_CHAR,
                    // so pass the letter through as a character event.
                    if (!ctrl) return 0;
                    if (wp < 'A' || wp > 'Z') return 0;
                    InputEvent ce;
                    ce.type = InputEvent::KeyDown;
                    ce.ctrl = true;
                    ce.ch = (char32_t)(wp - 'A' + 'a');
                    self->pending_ = ce;
                    return 0;
                }
                InputEvent e;
                e.type = InputEvent::KeyDown;
                e.key = key;
                e.ctrl = ctrl;
                e.shift = (GetKeyState(VK_SHIFT) & 0x8000) != 0;
                self->pending_ = e;
                return 0;
            }
            case WM_CHAR: {
                InputEvent e;
                e.type = InputEvent::KeyDown;
                e.ch = (char32_t)wp;
                e.ctrl = (GetKeyState(VK_CONTROL) & 0x8000) != 0;
                e.shift = (GetKeyState(VK_SHIFT) & 0x8000) != 0;
                if (wp == 8) e.key = Key::Delete;      // backspace
                if (wp == 13) e.key = Key::Unknown;
                self->pending_ = e;
                return 0;
            }
            case WM_DROPFILES: {
                HDROP drop = (HDROP)wp;
                DropEvent out;
                POINT pt{0, 0};
                DragQueryPoint(drop, &pt);
                out.x = pt.x;
                out.y = pt.y;
                UINT count = DragQueryFileW(drop, 0xFFFFFFFF, nullptr, 0);
                for (UINT i = 0; i < count; ++i) {
                    UINT len = DragQueryFileW(drop, i, nullptr, 0);
                    if (len == 0) continue;
                    std::wstring wpath((size_t)len + 1, L'\0');
                    if (DragQueryFileW(drop, i, wpath.data(), len + 1) == 0) continue;
                    wpath.resize(len);
                    int n = WideCharToMultiByte(CP_UTF8, 0, wpath.c_str(), -1, nullptr, 0,
                                                nullptr, nullptr);
                    std::string path((size_t)(n > 0 ? n - 1 : 0), '\0');
                    if (n > 1)
                        WideCharToMultiByte(CP_UTF8, 0, wpath.c_str(), -1, path.data(), n,
                                            nullptr, nullptr);
                    if (!path.empty()) out.paths.push_back(path);
                }
                DragFinish(drop);
                if (!out.paths.empty()) self->drops_.push_back(out);
                return 0;
            }
            case WM_PAINT: {
                PAINTSTRUCT ps;
                BeginPaint(hwnd, &ps);
                EndPaint(hwnd, &ps);
                return 0;
            }
            default:
                return DefWindowProcA(hwnd, msg, wp, lp);
        }
    }

    HWND hwnd_ = nullptr;
    HDC memDC_ = nullptr;
    HBITMAP dib_ = nullptr;
    void* dibBits_ = nullptr;
    int w_ = 0, h_ = 0;
    bool installed_ = false;
    InputEvent pending_;
    std::vector<DropEvent> drops_;
};

std::unique_ptr<Window> createPlatformWindow() { return std::make_unique<WindowWin32>(); }

} // namespace goby
