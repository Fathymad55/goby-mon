p = 'src/platform/Window.h'
s = open(p, encoding='utf-8').read()
s = s.replace('''#include <memory>
#include <string>''', '''#include <memory>
#include <string>
#include <vector>''', 1)
s = s.replace('''class Window {
public:''', '''// Files dropped on the window from the desktop, and where they landed.
struct DropEvent {
    std::vector<std::string> paths;
    int x = 0, y = 0;      // window coordinates of the drop
};

class Window {
public:''', 1)
s = s.replace('''    // Keeps the process responsive on platforms that need it between frames.
    virtual void pump() {}''', '''    // Keeps the process responsive on platforms that need it between frames.
    virtual void pump() {}
    // Takes one drop that arrived since the last call. False when there is none,
    // or when the platform cannot take file drops at all.
    virtual bool pollDrop(DropEvent& drop) { (void)drop; return false; }''', 1)
open(p, 'w', encoding='utf-8').write(s)
print('ok')
