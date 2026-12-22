# 翠玉角：弯曲玉角、叶脉、六瓣花和尾端的卷叶
from kit import *
from mons.crystalhorn import build_family, CLUSTER, TAIL

JADE = dict(coat='#51a456', shade='#26724d', pale='#dce7d8', inner='#30794c', ink='#17462d',
            dot='#ffdc8a', toe='#ffe193', iris='#51874c', gem=('#37c77c', '#b1ff82', '#147051'))


def horn(m, p):
    bent_horn(m, [(0, -.334, .81), (0, -.368, .879), (0, -.425, .97), (0, -.446, 1.032)],
              [.059, .055, .028, .004], Skin('#22834f', tip('#aaea8f', start=.34, soft=.57)),
              segs=8, samples=7, name='horn', both=False)


def flower(ctx, col):
    # 以腿轴为圆心展开局部弧长，左右腿各有一组花、叶，外侧看得见全形
    x, y, z = ctx.pos.T
    for cx, cy, scale in [(.158, -.166, 1), (.154, .195, .82)]:
        a = np.arctan2(y-cy, abs(x)-cx)
        u, v = .088*(a+.8)/scale, (z-.114)/scale
        def fill(d, shade):
            t = aa_mask(d, .002) * (abs(y-cy)<.124) * (abs(x)>.113)
            col[:] = col*(1-t[:, None]) + rgb(shade)*t[:, None]
        petals = np.full_like(x, 1.)
        for t in np.arange(6)*np.pi/3+.17:
            q = u*np.cos(t)+v*np.sin(t)
            w = v*np.cos(t)-u*np.sin(t)
            petals = np.minimum(petals, np.hypot((q-.032)*.65, w))
        fill(petals-.015, JADE['ink'])
        fill(petals-.009, '#ff8d87')
        fill(np.hypot(u, v)-.017, JADE['ink'])
        fill(np.hypot(u, v)-.01, JADE['dot'])
        for du, dv in [(.053, .071), (.069, -.036)]:
            l = np.abs(u-du-.46*(v-dv))+.026*((v-dv)/.029)**2
            fill(l-.02, JADE['ink'])
            fill(l-.012, '#a8cf52')
    # 三片肩叶贴着背晶下的曲面铺开，叶脉在叶尖收细
    for cy, cz, dy, dz in [(.047, .435, -.88, -.46), (.092, .427, -.21, -.98),
                            (.132, .414, .61, -.79)]:
        v = (y-cy)*dy+(z-cz)*dz
        u = (y-cy)*dz-(z-cz)*dy
        d = np.abs(u)+.026*((v-.043)/.047)**2
        def tint(dist, hue):
            t = (aa_mask(dist, .002)*(abs(x)>.145))[:, None]
            col[:] = col*(1-t)+rgb(hue)*t
        tint(d-.029, JADE['ink'])
        tint(d-.021, '#addc58')
        vein = np.minimum.reduce([abs(u), abs(v-.019-.69*abs(u)), abs(v-.04-.69*abs(u))])
        tint(np.maximum(d-.018, vein-.0035), '#346c35')
    return col


def foliage(m):
    f = Puff([(-.01, -.017), (-.062, .041), (-.068, .111), (-.026, .18),
              (.006, .235, 1), (.047, .169), (.071, .083), (.052, .023)],
             at=TAIL[-1], dir=(.09, .24, 1), face=(.69, -1, .19), thick=.056, rim=.011,
             bend=9, cup=.12, size=1.02)
    lines = [[(0, -.01), (-.007, .076), (.006, .194)]]
    for h in (.056, .106):
        for s in (-1, 1):
            lines.append([(-.004, h), (.028*s, h+.023), (.046*s, h+.049)])
    sk = Skin('#aedc55', f.edge('#367444', .014),
              *[f.line('#215331', arr, .009 if j else .012) for j, arr in enumerate(lines)])
    m.add(f.part('leaf', sk, bone='tail2', tris=189))


def build():
    return build_family('jadehorn', JADE, horn, CLUSTER[:3], (flower, foliage))
