p = '/workspace/goby-native/src/ui/App.h'
s = open(p).read()
old = """    int lastSnapCountForTest() const { return lastSnapCount_; }
    int guideXForTest() const { return guideX_; }
    int lastSnapCountForTest() const { return lastSnapCount_; }
"""
new = """    int lastSnapCountForTest() const { return lastSnapCount_; }
"""
assert s.count(old) == 1
s = s.replace(old, new, 1)
open(p, 'w').write(s)
print('deduped')
