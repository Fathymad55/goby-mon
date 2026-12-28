p = '/workspace/goby-native/src/main.cpp'
s = open(p).read()
old = '''                        char pdet2[260];
                        snprintf(pdet2, sizeof pdet2, "corner %06x -> %06x, middle %06x -> %06x",
                                 cornerBefore, cornerAfter, midBefore, midAfter);
                        check(cornerBefore != 0 && cornerAfter == 0 && midBefore == midAfter,
                              "corner pin warps the picture in perspective", pdet2);'''
new = '''                        uint32_t farBefore = at(before3, 312, 172);
                        uint32_t farAfter = at(after3, 312, 172);
                        char pdet2[280];
                        snprintf(pdet2, sizeof pdet2,
                                 "corner %06x -> %06x, middle %06x -> %06x, far corner %06x -> %06x",
                                 cornerBefore, cornerAfter, midBefore, midAfter, farBefore, farAfter);
                        // Pulling one corner in empties the corner it covered, keeps
                        // the picture on screen, and leaves the opposite corner
                        // where it was.
                        check(cornerBefore != 0 && cornerAfter == 0 && midAfter != 0 &&
                                  farBefore == farAfter,
                              "corner pin warps the picture in perspective", pdet2);'''
assert s.count(old) == 1
s = s.replace(old, new, 1)
open(p, 'w').write(s)
print('ok')
