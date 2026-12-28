p = '/workspace/goby-native/src/main.cpp'
s = open(p).read()
old = '''                        if (gc) {
                            gc->posX = 0.47;
                            gc->posY = 0.30;
                        }'''
new = '''                        if (gc) {
                            gc->posX = 0.498;   // 1.6 px from the centre at this size
                            gc->posY = 0.30;
                        }'''
assert s.count(old) == 1
s = s.replace(old, new, 1)
old2 = '''                                  guidesDuring >= 1 && std::fabs(backX - 0.47) < 0.001,'''
new2 = '''                                  guidesDuring >= 1 && std::fabs(backX - 0.498) < 0.001,'''
assert s.count(old2) == 1
s = s.replace(old2, new2, 1)
open(p, 'w').write(s)
print('ok')
