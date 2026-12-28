p = '/workspace/goby-native/src/ui/App.h'
s = open(p).read()
anchor = """    struct CanvasBtn { int id, x, y, w, h; };"""
add = """    // An inspector dropdown: one button that shows the current value and, when
    // open, lists its items in a column below itself. The list is part of the
    // panel flow, so it never covers another control.
    struct DropItem { int id, action, x, y, w, h; };
    std::vector<DropItem> dropItems_;
    int inspDrop_ = -1;   // which dropdown is open: 0 presets, 1 strips, 2 blend
    struct CanvasBtn { int id, x, y, w, h; };"""
assert s.count(anchor) == 1
s = s.replace(anchor, add, 1)
s = s.replace("""    int canvasButtonCountForTest() { return (int)canvasBtn_.size(); }""",
"""    int canvasButtonCountForTest() { return (int)canvasBtn_.size(); }
    int inspectorDropdownForTest() { return inspDrop_; }
    int dropdownItemsForTest() { return (int)dropItems_.size(); }
    void setInspectorDropdownForTest(int id) { inspDrop_ = id; }""", 1)
open(p, 'w').write(s)
print('h ok')
