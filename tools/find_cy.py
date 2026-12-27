s = open('src/ui/App.cpp', encoding='utf-8').read().split('\n')
for i, l in enumerate(s, 1):
    if 'int cy =' in l or 'laneY(' in l or 'trackAtY' in l:
        print(i, l.strip())
