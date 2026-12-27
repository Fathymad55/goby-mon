p = 'src/core/../ui/App.cpp'
s = open(p, encoding='utf-8').read()
s = s.replace('''    if (count == 0 || bodyH < 20) return b;
    int bandH = std::max(9, std::min(16, bodyH / (count + 1)));''',
'''    if (count == 0 || bodyH < 12) return b;
    int bandH = std::max(6, std::min(15, bodyH / (count + 1)));''', 1)
open(p, 'w', encoding='utf-8').write(s)
print('ok')
