p = 'src/platform/WindowWin32.cpp'
s = open(p, encoding='utf-8').read()

# accept dropped files on the window
s = s.replace('''        SetWindowTextW(hwnd_, wtitle.c_str());''',
'''        SetWindowTextW(hwnd_, wtitle.c_str());
        // File drops: Windows hands the window a WM_DROPFILES with the paths and
        // the point the pointer was at.
        DragAcceptFiles(hwnd_, TRUE);''', 1)

s = s.replace('''#include <windows.h>''', '''#include <windows.h>
#include <shellapi.h>''', 1)

# the message itself
s = s.replace('''            case WM_PAINT: {''',
'''            case WM_DROPFILES: {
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
                    std::wstring wpath((size_t)len + 1, L'\\0');
                    if (DragQueryFileW(drop, i, wpath.data(), len + 1) == 0) continue;
                    wpath.resize(len);
                    int n = WideCharToMultiByte(CP_UTF8, 0, wpath.c_str(), -1, nullptr, 0,
                                                nullptr, nullptr);
                    std::string path((size_t)(n > 0 ? n - 1 : 0), '\\0');
                    if (n > 1)
                        WideCharToMultiByte(CP_UTF8, 0, wpath.c_str(), -1, path.data(), n,
                                            nullptr, nullptr);
                    if (!path.empty()) out.paths.push_back(path);
                }
                DragFinish(drop);
                if (!out.paths.empty()) self->drops_.push_back(out);
                return 0;
            }
            case WM_PAINT: {''', 1)

# hand them to the app
s = s.replace('''    int width() const override { return w_; }''',
'''    bool pollDrop(DropEvent& drop) override {
        if (drops_.empty()) return false;
        drop = drops_.front();
        drops_.erase(drops_.begin());
        return true;
    }

    int width() const override { return w_; }''', 1)

s = s.replace('''    InputEvent pending_;
};''', '''    InputEvent pending_;
    std::vector<DropEvent> drops_;
};''', 1)
open(p, 'w', encoding='utf-8').write(s)

# ---- the app loop takes drops every frame ------------------------------
p = 'src/main.cpp'
s = open(p, encoding='utf-8').read()
s = s.replace('''        if (scripted) {''', '''        goby::DropEvent drop;
        while (window.pollDrop(drop)) app.dropPaths(drop.paths, drop.x, drop.y);
        if (scripted) {''', 1)
open(p, 'w', encoding='utf-8').write(s)
print('ok')
