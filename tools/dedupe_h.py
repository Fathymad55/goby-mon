p = '/workspace/goby-native/src/ui/App.h'
s = open(p).read()

def dedupe(block):
    global s
    n = s.count(block)
    if n > 1:
        # keep the first, drop the rest
        first = s.find(block)
        rest = s[first + len(block):].replace(block, '')
        s = s[:first + len(block)] + rest
    return n

b1 = """    int guideX_ = -1, guideY_ = -1;
    int guideKindX_ = 0, guideKindY_ = 0;   // 0 centre, 1 edge, 2 other layer
    int lastSnapCount_ = 0;
"""
print('member block copies:', dedupe(b1))

b2 = """    int guideXForTest() const { return guideX_; }
    int lastSnapCountForTest() const { return lastSnapCount_; }
"""
print('hook copies:', dedupe(b2))

b3 = """    bool thirdsForTest() const { return thirds_; }
    bool gridForTest() const { return grid_; }
    void setCanvasOptionForTest(int which) {
        if (which == 0) thirds_ = !thirds_;
        else if (which == 1) grid_ = !grid_;
        else if (which == 2) canvasBg_ = (canvasBg_ + 1) % 3;
    }
"""
print('canvas hook copies:', dedupe(b3))

open(p, 'w').write(s)
print('done')
