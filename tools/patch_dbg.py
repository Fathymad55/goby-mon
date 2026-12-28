p = '/workspace/goby-native/src/ui/App.h'
s = open(p).read()
anchor = """    int previewFrameXForTest() const { return previewFrame_[0]; }"""
add = """    // What a press at this point starts, as a number: 0 none, 1 move, 2 scale,
    // 3 rotate. The test uses it to say exactly where the press landed.
    int layerPressForTest(int x, int y) {
        width_ = 1280;
        height_ = 800;
        resizeFramebufferForTest(width_, height_);
        draw();
        InputEvent down;
        down.type = InputEvent::MouseDown;
        down.button = 1;
        down.x = x;
        down.y = y;
        handleEvent(down);
        int kind = 0;
        if (drag_ == Drag::LayerMove) kind = 1;
        else if (drag_ == Drag::LayerScale) kind = 2;
        else if (drag_ == Drag::LayerRotate) kind = 3;
        InputEvent up;
        up.type = InputEvent::MouseUp;
        up.button = 1;
        up.x = x;
        up.y = y;
        handleEvent(up);
        return kind;
    }
    int previewFrameXForTest() const { return previewFrame_[0]; }"""
assert s.count(anchor) == 1
s = s.replace(anchor, add, 1)
open(p, 'w').write(s)
print('ok')
