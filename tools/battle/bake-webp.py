# 回声岛 · 把烘好的原始像素（RGBA，从下往上）压成 webp；给了预览地址就按游戏里的上色办法放大涂一张 jpg 给人看
# 用法：bake-webp.py <raw> <边长> <输出.webp> <颜色质量> <透明度质量> [预览.jpg] [存成多大]
# 存成多大：比边长小就按整数倍取平均缩下去（每个通道各缩各的，和游戏里解码时缩一半一样不预乘透明度）
import sys
import numpy as np
from PIL import Image
raw, n, out, q, aq = sys.argv[1], int(sys.argv[2]), sys.argv[3], int(sys.argv[4]), int(sys.argv[5])
prev = sys.argv[6] if len(sys.argv) > 6 else ''
a = np.fromfile(raw, np.uint8).reshape(n, n, 4)[::-1].copy()
m = int(sys.argv[7]) if len(sys.argv) > 7 and sys.argv[7] else n
if m < n:
    k = n // m
    a = np.clip(np.round(a.reshape(m, k, m, k, 4).astype(np.float32).mean(axis=(1, 3))), 0, 255).astype(np.uint8)
# 完全空的地方明暗填成附近的平均值：webp 有损压缩不会把边缘拉黑
im = Image.fromarray(a, 'RGBA')
im.save(out, 'WEBP', quality=q, alpha_quality=aq, method=6, exact=True)
if prev:
    b = Image.open(out).convert('RGBA'); S = 1800
    x = np.asarray(b.resize((S, S), Image.BICUBIC)).astype(np.float32) / 255
    L, A = x[..., 0], x[..., 3]
    w = .03
    m = np.clip((A - .5) / w + .5, 0, 1)
    def step(e): return np.clip((L - e) / .02 + .5, 0, 1)[..., None]
    def mix(p, r, t): return p * (1 - t) + np.array(r) * t
    if 'atlas' in out:
        m = A; c = np.ones((S, S, 3)) * np.array([.05, .16, .5]); t = np.clip(L * 2, 0, 1)[..., None]; c = c * (1 - t) + np.array([.2, .6, 1.]) * t
        t = np.clip((L - .5) * 4, 0, 1)[..., None]; c = c * (1 - t) + np.array([.68, .92, 1.]) * t; t = np.clip((L - .78) * 5, 0, 1)[..., None]; c = c * (1 - t) + t
    elif 'boom' in out:
        c = np.array([.17, .13, .17]) * np.ones((S, S, 1)); c = mix(c, [.33, .26, .3], step(.17)); c = mix(c, [.75, .16, .06], step(.34)); c = mix(c, [1, .45, .1], step(.52)); c = mix(c, [1, .83, .3], step(.72)); c = mix(c, [1, 1, .93], step(.9))
    elif any(k in out for k in ('smoke', 'dust')):
        c = np.array([.48, .42, .44]) * np.ones((S, S, 1)); c = mix(c, [.72, .66, .64], step(.36)); c = mix(c, [.93, .89, .85], step(.62))
    else:
        c = np.array([.1, .36, .8]) * np.ones((S, S, 1)); c = mix(c, [.25, .66, 1], step(.36)); c = mix(c, [.7, .92, 1], step(.6)); c = mix(c, [1, 1, 1], step(.82))
    bg = np.ones((S, S, 3)) * np.array([.72, .82, .52]); bg[:, S // 2:] = [.16, .16, .24]
    r = bg * (1 - m[..., None]) + c * m[..., None]
    Image.fromarray((r * 255).astype(np.uint8)).save(prev, quality=90)
print('ok')
