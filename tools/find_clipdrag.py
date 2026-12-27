s = open('src/ui/App.cpp', encoding='utf-8').read().split('\n')
for i, l in enumerate(s, 1):
    if 'Drag::Clip' in l or 'Drag::TrimLeft' in l or 'Drag::TrimRight' in l:
        print(i, l.strip())
