# 花粉团：梨形的黄团子，奶白的两瓣脸和圆肚皮，头侧一朵五瓣粉花，身侧和背上撒着粉斑
from kit import *
from kit.anim import _ClipWriter

YELLOW, AMBER, CREAM, INK = '#ffe36e', '#eebd55', '#fff7df', '#53362b'
PINK, ROSE, BUD = '#f891a6', '#f46291', '#ffe36a'
# 脸：正面一半，从下往上；眼睛上面两个圆包、中间凹下来
MASK = [(0, .545), (.14, .555), (.235, .60), (.252, .665), (.21, .715), (.186, .768), (.130, .808), (.064, .802),
        (.028, .766), (0, .757)]


def air(cw):
    """没有翅膀：靠两只小胳膊扑扇、花当小风车转，整只轻轻浮起来"""
    if cw.name != 'happy':
        return
    for clip, span in (('fly', 24), ('glide', 36)):
        a = _ClipWriter(cw.info, clip, span, loop=True)
        flap = clip == 'fly'
        for f in range(1, span + 2):
            p = 2 * np.pi * (f - 1) / span
            a.set(f, 'root', loc=(0, 0, .30 + (.05 if flap else .022) * np.sin(p)),
                  rot=[((1, 0, 0), np.radians(9 + 3 * np.cos(p)))])
            beat = np.sin(2 * p) if flap else .06 * np.sin(p)
            for s, k in ((1, 'L'), (-1, 'R')):
                a.set(f, 'arm.' + k, rot=[((0, 1, 0), -s * np.radians((58 if flap else 74) + 32 * beat))], scale=1.12)
                a.set(f, 'hand.' + k, rot=[((0, 1, 0), -s * np.radians(24 * np.sin(2 * p - 1.) if flap else 8))])
                a.set(f, 'leg.' + k, rot=[((1, 0, 0), np.radians(22 + 10 * np.sin(p - 1.)))])
            a.set(f, 'tail1', rot=[((0, 0, 1), np.radians(18 * np.sin(p * (2 if flap else 1))))])
            # 花转起来：飞的时候一个循环转一圈，滑的时候只轻轻摆
            turn = p if flap else .2 * np.sin(p)
            a.set(f, 'ear.L', rot=[((.34, -.86, .38), turn)])
        a.commit()


def build():
    m = Mon('pollenpuff', gait='hop', energy=1.05, ear_soft=.55, tail_wag=1.1, habit='look')
    m.bone('body', None, (0, 0, .13), (0, 0, .50))
    m.bone('head', 'body', (0, 0, .50), (0, 0, .90))
    m.bone('leg.L', None, (.17, 0, .19), (.19, -.03, 0), both=True)
    m.bone('arm.L', 'body', (.285, -.062, .508), (.375, -.13, .39), both=True)
    m.bone('hand.L', 'arm.L', (.375, -.13, .39), (.41, -.21, .30), both=True)
    m.bone('tail1', 'body', (0, .27, .23), (.0, .47, .27))

    c = Clay(k=.055)
    c.bean([(.085, 0, 0), (.14, .245, .235), (.27, .352, .325), (.38, .356, .325), (.50, .33, .29),
            (.62, .285, .25), (.74, .252, .22), (.81, .20, .18), (.87, 0, 0)], bones=['body', 'head'], name='puff')
    c.ell((0, -.08, .66), (.262, .19, .135), bone='head', name='cheek', k=.06)
    c.ell((0, -.004, .775), (.236, .207, .175), bone='head', name='dome', k=.05)          # 头顶一个圆顶，不留平台
    c.ell((.19, -.035, .115), (.096, .125, .115), bone='leg.L', both=True, k=.022, crease=.3, name='foot.L')
    front = [c.prim_id('puff'), c.prim_id('cheek'), c.prim_id('dome')]

    def on(x, y, z, d):
        p, _ = c.surface((x, y, z), d)
        return (p[0], p[1], p[2])
    side = [(on(0, y, z, (1, 0, 0)), r) for y, z, r in
            [(-.085, .605, .027), (-.005, .555, .031), (-.04, .455, .050), (.075, .47, .024), (-.09, .37, .019),
             (.02, .36, .030), (.085, .285, .017)]]
    back = [(on(x, 0, z, (0, 1, 0)), r) for x, z, r in
            [(.02, .70, .030), (-.09, .625, .022), (.11, .585, .020), (-.035, .53, .045), (.13, .46, .030),
             (-.16, .45, .026), (.04, .40, .022), (-.085, .345, .030), (.09, .325, .018)]]
    dots = [(*p, r) for p, r in side] + [(*p, r) for p, r in back]
    dots += [(-p[0], p[1], p[2], r * .8) for p, r in side[1::2]]
    skin = Skin(YELLOW,
                gradient(AMBER, axis=(0, 0, -1), lo=-.27, hi=-.12),
                patch(CREAM, shape='front', c=(0, 0, 0), poly=smooth_poly(MASK, sym=True), depth=.02, prim=front),
                patch('#f0d9ad', c=(0, -.30, .309), r=(.232, .14, .204), prim=[c.prim_id('puff')]),
                patch(CREAM, c=(0, -.30, .327), r=(.228, .14, .193), prim=[c.prim_id('puff')]),
                spots(ROSE, dots, stretch=(1, 1, 1.3), both=False),
                # 腮红直接画在身上：不和眼睛贴片抢地方，动起来也不会断
                *[patch('#f8a9a4', c=(s * .196, on(s * .196, 0, .628, (0, -1, 0))[1], .628), r=(.042, .09, .023), prim=front)
                  for s in (1, -1)])
    body = m.add(c.build('body', skin, tris=2470, face=(0, -.02, .93, .17), face_w=.7))
    # 肚子底和两只脚交界的法线抹匀：明暗分界线不再一颗一颗像牙齿
    tri = np.array([q for q in body.f if len(q) == 3] + [h for q in body.f if len(q) == 4 for h in (q[:3], [q[0], q[2], q[3]])])
    low = .7 * (1 - smoothstep(.24, .33, body.v[:, 2]))
    for _ in range(5):
        acc = np.zeros_like(body.n)
        for a, b in ((0, 1), (1, 2), (2, 0)):
            np.add.at(acc, tri[:, a], body.n[tri[:, b]]); np.add.at(acc, tri[:, b], body.n[tri[:, a]])
        body.n = unit(body.n * (1 - low[:, None]) + unit(acc) * low[:, None])
    face(m, body, style='bead', at=(0, -.29, .713), size=(.072, .097), gap=.122, iris='#8a5a48', pupil='#3a221b',
         rim=INK, mouth=None, cheek=None, skin_col=CREAM)
    smile = face_draw(body, (0, -.31, .642), [
        ('line', [(-.052, .012), (-.026, -.008), (0, -.014), (.026, -.008), (.052, .012)], .0095, INK)], n=10, offset=.0055)
    k = int(round(len(smile.v) ** .5)); i, j = np.divmod(np.arange(len(smile.v)), k)
    rim = (i == 0) | (j == 0) | (i == k - 1) | (j == k - 1)
    smile.v = smile.v - np.asarray(smile.n) * (.0095 * rim)[:, None]      # 贴片外圈是透明的，压进皮里，侧面看不到翘起来的边
    smile.w = c.weights_at(smile.v)                       # 嘴跟着底下的皮一起弯，不会陷进脸里
    m.add(smile)

    # 两只小胳膊（两节骨头）
    arm = limb(body, [(.232, -.028, .540), (.350, -.102, .464), (.398, -.16, .375), (.405, -.215, .31)],
               r=[.054, .067, .058, .046], bones=['arm.L', 'hand.L'], reach=.035, until=.45,
               skin=Skin(YELLOW, gradient(AMBER, axis=(0, 0, -1), lo=-.39, hi=-.29)), tris=250, name='arm.L')
    m.add(arm, both=True)
    m.add(limb(body, [(0, .24, .235), (0, .36, .21), (0, .43, .235), (0, .47, .285)], r=[.092, .072, .052, .03],
               bone='tail1', skin=Skin(YELLOW, gradient(AMBER, axis=(0, 0, -1), lo=-.21, hi=-.15),
                                       spots(ROSE, [(0, .39, .285, .026)], both=False)), name='tail', tris=150))

    # 头侧的花：五片圆胖花瓣围着黄花心，花面朝前上方偏外
    n = unit((.34, -.86, .38))
    at = np.array((.200, -.100, .925))
    up = unit(np.array((0, 0, 1.)) - n * n[2])
    right = np.cross(up, n)
    m.bone('ear.L', 'head', tuple(at - n * .02), tuple(at + n * .10))
    for i in range(5):
        a = np.radians(12 + 72 * i)
        d = up * np.cos(a) + right * np.sin(a)
        pf = Puff([(-.012, 0), (-.04, .045), (-.064, .097), (-.056, .14), (-.025, .162), (.025, .162), (.056, .14),
                   (.064, .097), (.04, .045), (.012, 0)], at=tuple(at + d * .012 + n * (.006 * (i % 2))), dir=tuple(d + n * .1),
                  face=tuple(n), thick=.046, rim=.014, cup=.03, size=.95)
        m.add(pf.part(f'petal{i}', Skin(PINK, pf.edge('#c9536f', .011),
                                        pf.line('#e4718f', [(0, .03), (0, .09)], .007, sides='front')),
                      bone='ear.L', tris=96))
        m.parts[-1].glow = .22                            # 花瓣自己亮一点：背光的一面不发紫
    c2 = Clay(k=.01)
    c2.ell(tuple(at + n * .026), (.052, .052, .052), bone='ear.L', name='eye')
    c2.tube([tuple(at - n * .012), (.150, -.050, .872), (.105, -.030, .835)], r=[.030, .026, .026], bone='ear.L', k=.004, name='stem')
    bud = c2.build('budc', Skin(BUD, gradient('#e9aa35', axis=(0, 0, -1), lo=-.92, hi=-.88), prim_color([c2.prim_id('stem')], '#e4718f')), tris=130, face=False, voxel=.006)
    bud.bone, bud.w = 'ear.L', None
    m.add(bud)
    tex_dense(m, {'petal*': .7, 'arm*': .7, 'budc': .6, 'tail': .7})
    return clip_tweak(m, air)
