# 盯着下载文件夹：出图页面每下载一张设定图，就按 art/people/next.txt 第一行的名字转存成 art/people/sheets/<名字>.png
import os, time, sys
from PIL import Image
DL = os.path.expanduser('~/Downloads'); ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..', 'art', 'people')).replace('\\', '/'); NEXT = ROOT + '/next.txt'
seen = set(os.listdir(DL)); end = time.time() + float(sys.argv[1]) * 60
print('start', flush=True)
while time.time() < end:
    time.sleep(1)
    for f in sorted(set(os.listdir(DL)) - seen):
        if not f.lower().endswith(('.png', '.jpg', '.jpeg', '.webp')): continue
        p = os.path.join(DL, f)
        try:
            a = os.path.getsize(p); time.sleep(1)
            if os.path.getsize(p) != a: continue
            L = [x.strip() for x in open(NEXT).read().splitlines() if x.strip()]
            if not L: print('no target', f, flush=True); seen.add(f); continue
            t = ROOT + '/sheets/' + L[0] + '.png'; n = 1
            while os.path.exists(t): n += 1; t = ROOT + '/sheets/' + L[0] + '-' + str(n) + '.png'
            im = Image.open(p); im.load(); im.convert('RGB').save(t); im.close(); os.remove(p)
            open(NEXT, 'w').write(''.join(x + '\n' for x in L[1:])); print('saved', t, im.size, flush=True); seen.add(f)
        except Exception as e: print('retry', f, e, flush=True)
