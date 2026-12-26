# 鸣歌虫：圆脑袋的绿色小虫，奶白的脸和肚皮，身后拖着带棕色环纹的大肚子，四只小手、两条小腿，两对叶子一样的翅膀
from kit import *
from mons._mon33 import *

GREEN, LIGHTG, DARKG = '#a6c568', '#b9d67c', '#7f9b55'
CREAM, TAN, BROWN, INK = '#f1f4da', '#dbc4ab', '#69483d', '#45271c'

# 脸上奶白的一块（半边，从下巴往上）：眼睛外面鼓两瓣，中间绿色的尖垂下来
MASK = [(0, .49), (.11, .505), (.19, .555), (.218, .62), (.205, .71), (.165, .77), (.105, .788), (.06, .755),
        (.042, .70), (.032, .655), (0, .645)]
# 下巴影子：只比奶白的脸往下多出细细一弯，两头收没
CHIN = [(0, .462), (.10, .478), (.165, .515), (.192, .557), (.14, .56), (0, .52)]
BELLY = [(0, .14), (.10, .158), (.165, .225), (.185, .33), (.155, .43), (.09, .485), (0, .50)]
# 肚皮底下一弯影子 + 脖子底下一道
BELLY_LOW = [(0, .11), (.08, .122), (.130, .152), (.160, .196), (.105, .185), (0, .176)]
NECK_LOW = [(0, .47), (.06, .474), (.115, .49), (.12, .53), (0, .535)]

WROOT, WROOT2 = (.11, .13, .475), (.11, .14, .40)
D1, D2 = unit((.70, .52, .50)), unit((.78, .60, .04))
FACE1, FACE2 = unit((.34, -.93, .16)), unit((.30, -.95, .0))


def front(lay, y=-.05):
    """这一层只画在身子前半边（侧面、背面不沾）"""
    def f(ctx, cur):
        m_ = aa_mask((ctx.pos[:, 1] - y).astype(np.float32), .004)[:, None]
        return cur * (1 - m_) + lay(ctx, cur) * m_
    return f


def stripes(prim):
    """大肚子上两道深棕环纹（沿着肚子的长轴分段，上下左右一圈都有）"""
    o, a = np.array((0, .03, .34)), unit((0, 1, -.18))
    c3 = rgb(BROWN)

    def layer(ctx, cur):
        t = (ctx.pos - o) @ a
        m_ = np.zeros(len(t), np.float32)
        for t0, t1 in [(.19, .27), (.36, .44)]:
            m_ = np.maximum(m_, aa_mask((np.abs(t - (t0 + t1) / 2) - (t1 - t0) / 2).astype(np.float32), .003))
        m_ = m_ * np.isin(ctx.prim, prim)
        return cur * (1 - m_[:, None]) + c3[None, :] * m_[:, None]
    return layer


def leaf_wing(m, name, outline, root, d, face, veins, outer):
    """薄薄的虫翅：圆头、边滑，一根主脉加几根直直的侧脉"""
    w = Puff(outline, at=root, dir=tuple(d), face=tuple(face), thick=.022, rim=.004, cup=.015)
    layers = [w.edge('#8fae5a', .010)]
    for pts, wd in veins:
        layers.append(w.line('#55603a', pts, wd))
    part = plate(w, name, Skin('#abc870', w.along(LIGHTG, .3, 1.0), *layers, shade=.2), bone='wing.L', eps=.0011, grid=.07)
    t = smoothstep(.36, .66, w.local(part.v)[1] / w.len).astype(np.float32)
    part.w = {'wing.L': 1 - t, outer: t}
    add_lr(m, part)
    return w


def build():
    m = Mon('songbug', gait='biped', ear_soft=1.2, energy=1.05, habit='look', tail_wag=.5, plant=True, tex_size=416)
    m.bone('body', None, (0, .02, .16), (0, .02, .48))
    m.bone('head', 'body', (0, .0, .48), (0, -.01, .86))
    m.bone('tail1', 'body', (0, .11, .33), (0, .52, .235))
    m.bone('leg.L', None, (.095, .0, .19), (.115, -.02, 0), both=True)
    m.bone('arm.L', 'body', (.17, -.04, .43), (.28, -.17, .27), both=True)
    m.bone('ear.L', 'head', (.075, -.02, .82), (.18, -.07, 1.0), both=True)

    c = Clay(k=.04)
    c.bean([(.115, 0, 0), (.15, .13, .12), (.25, .19, .17), (.35, .195, .175), (.45, .15, .14), (.53, .10, .10, ),
            (.57, 0, 0)], bones=['body', 'head'], name='torso')
    c.ell((0, -.005, .645), (.235, .195, .20), bone='head', k=.022, name='head')
    c.ell((0, -.05, .575), (.22, .16, .10), bone='head', k=.05, name='jowl')
    c.ell((0, .275, .28), (.225, .30, .20), rot=(-10, 0, 0), bone='tail1', k=.018, name='abd')
    torso = [c.prim_id('torso')]
    head = [c.prim_id('head'), c.prim_id('jowl')]
    skin = Skin(GREEN,
                gradient(DARKG, axis=(0, 0, -1), lo=-.22, hi=-.10),
                stripes([c.prim_id('abd')]),
                front(patch(CREAM, shape='front', c=(0, 0, 0), poly=smooth_poly(BELLY, sym=True), depth=.02, prim=torso), .0),
                front(patch(TAN, shape='front', c=(0, 0, 0), poly=smooth_poly(BELLY_LOW, sym=True), depth=.02, prim=torso)),
                front(patch(TAN, shape='front', c=(0, 0, 0), poly=smooth_poly(NECK_LOW, sym=True), depth=.02, prim=torso + [c.prim_id('jowl')])),
                front(patch(TAN, shape='front', c=(0, 0, 0), poly=smooth_poly(CHIN, sym=True), depth=.04, prim=head)),
                patch(CREAM, shape='front', c=(0, 0, 0), poly=smooth_poly(MASK, sym=True), depth=.04, prim=head),
                spots(LIGHTG, [(.12, -.09, .815, .035)], stretch=(1.6, 1.2, .7), both=True),
                shade=.35)
    body = m.add(c.build('body', skin, tris=1770, face=False, voxel=.008))
    body.half33 = True

    leg_skin = Skin(GREEN, tip(DARKG, start=.82, soft=.1), shade=.35)
    m.add(limb(body, [(.09, 0, .19), (.10, .012, .115), (.11, -.005, .052)], r=[.052, .043, .038], bone='leg.L',
               skin=leg_skin, tris=170, name='leg.L',
               more=lambda cc: cc.ell((.118, -.04, .033), (.047, .082, .034), rot=(0, 0, 14), bone='leg.L', k=.022)),
          both=True)
    # 两对小手：每只都是两节，中间收一下
    for nm, bone, pts in [('arm.L', 'arm.L', [(.155, -.04, .435), (.245, -.085, .385), (.277, -.14, .315), (.262, -.195, .275)]),
                          ('hand.L', 'arm.L', [(.155, .02, .315), (.25, -.005, .29), (.278, -.04, .215), (.265, -.072, .175)])]:
        m.add(limb(body, pts, r=[.042, .030, .044, .034], bone=bone, name=nm, tris=190,
                   skin=Skin(GREEN, tube_tip(pts), shade=.35)), both=True)

    face(m, body, style='bead', at=(0, -.21, .665), size=(.082, .108), gap=.105, iris='#8a8250', pupil=INK, rim=INK,
         mouth=None, cheek=None, skin_col=CREAM)
    m.add(face_draw(body, (0, -.22, .558), [('line', [(-.072, .014), (-.036, -.009), (0, -.016), (.036, -.009), (.072, .014)], .0095, INK),
                                            ('line', [(-.084, .009), (-.068, .022)], .007, INK),
                                            ('line', [(.084, .009), (.068, .022)], .007, INK)]))
    ant = [(.07, -.015, .815), (.095, -.02, .915), (.135, -.035, .975), (.18, -.06, .995)]
    add_lr(m, rod('antenna.L', ant, [.020, .017, .0155, .015], Skin('#9fbf5f', gradient(GREEN, axis=(0, 0, 1), lo=.84, hi=.95), shade=.2),
                  'ear.L', segs=6, samples=11, line=.8, round_cap=0))
    m.add(glow_ball((.193, -.066, .997), .040, GREEN, 'ear.L', name='ant_ball.L', hi='#e4f3b2', glow=.15, tris=130), both=True)

    big = [(0, -.012), (.022, .035), (.058, .14), (.092, .25), (.106, .345), (.088, .435), (.042, .485), (-.012, .49),
           (-.062, .455), (-.092, .38), (-.095, .30), (-.075, .19), (-.044, .09), (-.020, .025)]
    small = [(0, -.012), (.022, .03), (.050, .11), (.064, .20), (.052, .275), (.016, .312), (-.024, .306), (-.054, .262),
             (-.062, .18), (-.046, .09), (-.020, .025)]
    bv = [([(0, .0), (.004, .20), (.002, .425)], .0072), ([(.002, .10), (.045, .185), (.072, .27)], .0048),
          ([(.004, .22), (.04, .30), (.062, .385)], .0048), ([(.002, .16), (-.036, .24), (-.062, .33)], .0048),
          ([(.004, .29), (-.026, .36), (-.042, .425)], .0048)]
    sv = [([(0, .0), (.002, .13), (.0, .27)], .0062), ([(.002, .08), (.026, .145), (.040, .21)], .0042),
          ([(.002, .12), (-.024, .185), (-.038, .25)], .0042)]
    m.bone('wing.L', 'body', WROOT, tuple(np.array(WROOT) + D1 * .24), both=True)
    m.bone('wing.tipL', 'wing.L', tuple(np.array(WROOT) + D1 * .24), tuple(np.array(WROOT) + D1 * .49))
    m.bone('wing.tipR', 'wing.R', mx(np.array(WROOT) + D1 * .24), mx(np.array(WROOT) + D1 * .49))
    leaf_wing(m, 'wing.L', big, WROOT, D1, FACE1, bv, 'wing.tipL')
    leaf_wing(m, 'wing2.L', small, WROOT2, D2, FACE2, sv, 'wing.tipL')
    tex_dense(m, {'wing*': .8, 'leg*': .6, 'arm*': .6, 'hand*': .6, 'antenna*': .5})
    return moves(m)


def tube_tip(pts):
    """手指尖和关节处深一点"""
    def f(ctx, cur):
        d = np.linalg.norm(ctx.pos - np.array(pts[1]), axis=1)
        m_ = aa_mask((d - .034).astype(np.float32), .006)[:, None]
        return cur * (1 - m_ * .8) + rgb(DARKG)[None, :] * m_ * .8
    return f


WINGS = ['wing.L', 'wing.R', 'wing.tipL', 'wing.tipR']


def moves(m):
    def spread_pose(p, lean, lift, lag, size=1.15):
        ax_y = level(Y, lean)                                 # 扇翅绕的是世界里的前后轴（身子已经往前趴了）
        for k, s in (('L', 1), ('R', -1)):
            d0, n0 = (D1, FACE1) if s > 0 else (mx(D1), mx(FACE1))
            ax, an = aim(d0, n0, level((s, .26, .02), lean), level((0, -.50, .87), lean))
            p.rad('wing.' + k, (ax, an), (ax_y, -s * math.radians(lift)), scale=(size, size, size))
            p('wing.tip' + k, (ax_y, -s * lag))

    def flyer(lean, amp, beats, size):
        def fn(p, u):
            t = 2 * math.pi * u
            b = beats * t
            ln = lean + 3 * math.sin(t)
            p.lean(ln, (0, 0, .4))
            spread_pose(p, ln, 10 + amp * math.sin(b), amp * .5 * math.sin(b - 1.2), size=size)
            p('head', (X, -lean * .82 - 3 * math.sin(t - .8)))
            p('tail1', (X, 8 + 7 * math.sin(t - 1.1)), (Z, 5 * math.sin(t)))
            for k, s in (('L', 1), ('R', -1)):
                p('leg.' + k, (X, 32 + 9 * math.sin(t - 1.0 + s * .5)))
                p('arm.' + k, (X, -6 + 9 * math.sin(t - .5)), (Y, -s * 10))
                p('ear.' + k, (X, -lean * .25 - 8 + 7 * math.sin(2 * t - s)))
        return fn

    def fix(cw):
        # 地上走、挨打的时候翅膀只轻轻抖
        still(cw, WINGS, keep=('faint',))
        if cw.name in ('idle', 'walk', 'run', 'happy', 'cast', 'attack'):
            hz = {'idle': 2, 'walk': 2, 'run': 3, 'happy': 4, 'cast': 4, 'attack': 3}[cw.name]
            amp = 22 if cw.name in ('happy', 'cast', 'attack') else 9
            for f in range(1, cw.span + 2):
                w = math.sin(2 * math.pi * hz * (f - 1) / cw.span)
                p = P(cw, f)
                for k, s in (('L', 1), ('R', -1)):
                    p('wing.' + k, (Z, s * amp * .5 * w), (Y, -s * amp * w * .6))
                    p('wing.tip' + k, (Y, -s * amp * .5 * math.sin(2 * math.pi * hz * (f - 1) / cw.span - 1)))

    return clips(m, {
        'fly': (24, True, 12, flyer(44, 31, 3, 1.22), lambda u: .16 + .03 * math.sin(2 * math.pi * u)),
    }, fix=fix)
