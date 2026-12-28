p = '/workspace/goby-native/src/main.cpp'
s = open(p).read()
s = s.replace('''                    char tdet2[260];''', '''                    int pressKind = t.layerPressForTest(hx, hy);
                    char tdet2[300];''', 1)
s = s.replace('''                             "move %.2f->%.2f undo %.2f, scale %.2f->%.2f undo %.2f, rot %.1f->%.1f",
                             px0, px1, pxUndo, sc0, sc1, sc2, rt0, rt1);''',
'''                             "move %.2f->%.2f undo %.2f, scale %.2f->%.2f undo %.2f, rot %.1f->%.1f, press %d",
                             px0, px1, pxUndo, sc0, sc1, sc2, rt0, rt1, pressKind);''', 1)
open(p, 'w').write(s)
print('detail ok')
