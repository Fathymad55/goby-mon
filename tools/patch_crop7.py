p = '/workspace/goby-native/src/ui/Compositor.cpp'
s = open(p).read()
old = """    if (gradeNeutral(c.grade) && c.camera.empty() && c.anim.empty() && c.scale == 1.0 &&
        c.rotation == 0.0 &&"""
new = """    if (gradeNeutral(c.grade) && c.camera.empty() && c.anim.empty() && c.scale == 1.0 &&
        c.rotation == 0.0 && c.cropL <= 0.0001 && c.cropR <= 0.0001 && c.cropT <= 0.0001 &&
        c.cropB <= 0.0001 &&"""
assert s.count(old) == 1
s = s.replace(old, new, 1)
open(p, 'w').write(s)
print('fast path ok')
