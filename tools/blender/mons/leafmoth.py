# 叶翅蛾：站着的胖绿蛾子，奶白的脸和毛围兜，脖子一圈往外张的小叶子，背上两对叶子做的翅（棕色的边，下翅尖上垂一条卷尾巴），身后一片叶子
from kit import *
from kit.anim import _ClipWriter
import numpy as np

GREEN, DEEP, CREAM, FUR, INK = '#85b858', '#5f9446', '#edf5dc', '#d6dfba', '#3a1c14'
LEAF, LEAF_D, VEIN, FRAME, SPOT = '#8cc05c', '#64984d', '#45702f', '#5e3b34', '#5a3a2e'

# 脸上的奶白（一半，从下往上）：下巴 → 腮 → 眼睛外侧 → 两眼中间绿色往下一个尖
MASK = [(0, .672), (.10, .684), (.168, .722), (.200, .785), (.198, .845), (.168, .885), (.118, .883), (.07, .862),
        (.032, .838, 1), (0, .826)]
# 胸前的毛围兜（一半）：从脖子到胸口，下边四个圆圆的毛尖
BIB = [(0, .445), (.03, .43, 1), (.06, .47), (.09, .455, 1), (.12, .50), (.15, .50, 1), (.17, .56), (.175, .64), (.14, .70), (0, .71)]


def head_shade(col, lo=.86, hi=1.0, prim=None):
    """头顶整块深一点，往下到眼睛慢慢变回原色"""
    c3 = rgb(col)

    def layer(ctx, cur):
        t = smoothstep(lo, hi, ctx.pos[:, 2].astype(np.float32))
        if prim is not None and ctx.prim is not None:
            t = t * np.isin(ctx.prim, prim)
        return cur * (1 - t[:, None]) + c3[None, :] * t[:, None]
    return layer


def two_joint(m, part, puff, a, b, lo, hi, axis=None):
    """一整片翅膀分成两节：内节骨头不动，外节 wing.tip 从 a 到 b（剪影里的点），权重沿翅长平滑过渡。返回左右两块"""
    r, t = np.array(puff.at(*a)), np.array(puff.at(*b))
    m.bone('wing.tipL', 'wing.L', r, t)
    m.bone('wing.tipR', 'wing.R', r * (-1, 1, 1), t * (-1, 1, 1))
    x, y, _ = puff.local(part.v)
    d = np.array(axis or (0., 1.)); d = d / np.linalg.norm(d)
    f = smoothstep(lo, hi, x * d[0] + y * d[1]).astype(F32)
    part.w = {'wing.L': 1 - f, 'wing.tipL': f}
    other = part.mirrored()
    other.w = {'wing.R': (1 - f).copy(), 'wing.tipR': f.copy()}
    return part, other


def build():
    m = Mon('leafmoth', gait='biped', ear_soft=1.2, wing_speed=1.2, tail_wag=.9,
            fx=[fx_lag(['wing.bl', 'wing.br'], frames=3, gain=.85)])                  # 下翅慢半拍，不是一整块板
    m.bone('body', None, (0, 0, .14), (0, 0, .62))
    m.bone('head', 'body', (0, 0, .62), (0, -.02, 1.0))
    m.bone('arm.L', 'body', (.19, -.06, .58), (.23, -.20, .42), both=True)
    m.bone('leg.L', None, (.12, 0, .18), (.125, -.04, 0), both=True)
    m.bone('tail1', 'body', (.02, .20, .24), (.06, .44, .12))                          # 尾巴上的叶子跟着甩

    c = Clay(k=.05)
    # 胖胖的梨形：最宽在下肚子
    c.bean([(.07, 0, 0), (.14, .225, .205), (.26, .29, .25), (.37, .285, .245), (.48, .235, .205), (.58, .175, .155),
            (.67, .125, .11), (.75, 0, 0)], bones=['body'], name='torso')
    c.ell((0, -.03, .85), (.235, .20, .18), bone='head', k=.06, name='head')
    c.ell((0, -.085, .775), (.17, .13, .095), bone='head', k=.05, name='cheek')
    # 毛围兜：鼓出来一块，下边四个毛尖是真鼓的
    c.ell((0, -.115, .585), (.15, .08, .11), bone='body', k=.04, name='bib')
    for i, (x, z, r) in enumerate(((0, .475, .036), (.062, .49, .034), (.118, .52, .032))):
        c.ell((x, -.175 + abs(x) * .35, z), (r * .9, r * .75, r * 1.25), rot=(0, (12 if x > 0 else 0), 0), bone='body', k=.022,
              both=x > 0, name=f'lobe{i}')
    c.tube([(.12, 0, .19), (.125, -.02, .09), (.125, -.035, .045)], r=[.078, .066, .06], bone='leg.L', k=.03, crease=.2, both=True, name='leg.L')
    c.ell((.125, -.065, .032), (.062, .078, .034), bone='leg.L', k=.02, both=True, name='foot.L')
    head = [c.prim_id('head'), c.prim_id('cheek')]
    torso = [c.prim_id('torso')]
    bib = [c.prim_id('bib')] + [p.idx for p in c.prims if p.name and p.name.startswith('lobe')]
    # 右边身子和屁股上的深色斑（+x，原画同角度看得见）
    sp = []
    for d, r in (((1, -.30, .50), .03), ((1, -.42, .22), .026), ((1, -.15, .30), .028), ((1, -.05, .05), .024),
                 ((1, -.30, -.05), .022), ((.9, -.55, .02), .02), ((1, -.02, .45), .022)):
        p, n = c.surface((0, 0, .33), unit(np.array(d)))
        sp.append((float(p[0]), float(p[1]), float(p[2]), r))
    skin = Skin(GREEN,
                head_shade(DEEP, .86, 1.0, prim=head),                                                   # 头顶深一点，往下渐浅
                patch(CREAM, shape='front', c=(0, 0, 0), poly=smooth_poly(MASK, sym=True), depth=.03, prim=head),
                patch(CREAM, shape='front', c=(0, 0, 0), depth=.06, prim=torso,                           # 肚皮
                      poly=smooth_poly([(0, .10), (.13, .12), (.19, .20), (.21, .32), (.18, .44), (.13, .52), (0, .54)], sym=True)),
                patch(FUR, shape='front', c=(0, 0, 0), poly=smooth_poly(BIB, sym=True), depth=.09, prim=torso + bib),
                patch(CREAM, shape='front', c=(0, 0, .014), poly=smooth_poly(BIB, sym=True), depth=.09, prim=torso + bib,
                      tuft=(.012, 18)),
                spots(SPOT, pts=sp, both=False, prim=torso))
    body = m.add(c.build('body', skin, tris=2100, voxel=.009, face=False, relax=2))

    # 手：短短的绿胳膊搭在肚子前面
    m.add(limb(body, [(.19, -.06, .58), (.265, -.13, .50), (.235, -.205, .425)], r=[.046, .054, .05], bone='arm.L',
               skin=Skin(GREEN, tip('#9bcb6e', start=.8, soft=.06)), tris=116), both=True)

    # 脸：深棕的杏仁眼，外眼角往上翘，有点得意；小鼻子、笑
    face(m, body, style='fierce', at=(0, -.25, .858), size=(.12, .10), gap=.108, iris='#2e1912', pupil='#140805', glow_col='#5b3322',
         rim=INK, mouth=None, cheek=None, brow=None, nose=None, skin_col=CREAM)
    m.add(face_draw(body, (0, -.30, .79), [
        ('fill', [(-.016, .012), (.016, .012), (0, -.010)], '#4a2a22'),
        ('line', [(-.045, -.022), (-.02, -.036), (0, -.038), (.02, -.036), (.045, -.022)], .0085, INK)]))

    # 触角：深棕色，往外弯
    ant = [(.06, -.05, .975), (.09, -.07, 1.08), (.15, -.075, 1.17), (.215, -.06, 1.215)]
    m.bone('ear.L', 'head', ant[0], ant[-1], both=True)
    m.add(limb(body, ant, r=[.024, .021, .016, .012], bone='ear.L', name='antenna', skin=Skin('#5a3424'), tris=58, until=.3), both=True)

    # 脖子一圈小叶子：两排往外张、兜着，像一圈领子；+x 那边多几片（原画那样）
    coll = []
    rows = [(42, .69, .17, .09), (72, .695, .19, .10), (102, .69, .19, .10), (132, .68, .17, .09), (160, .67, .15, .08),
            (55, .625, .21, .11), (88, .62, .22, .11), (120, .61, .20, .10), (150, .60, .17, .09)]
    extra = [(30, .60, .18, .095), (75, .555, .19, .10), (105, .545, .18, .095)]
    for i, (th, z, L, W) in enumerate(rows + extra):
        t = math.radians(th)
        o = np.array([math.sin(t), -math.cos(t), 0])
        p, n = c.surface((0, 0, z), o)
        dirv = unit(o * .95 + np.array([0, 0, -.22 if i < 5 else -.32]))
        lf = leaf_part(tuple(p - n * .012), tuple(dirv), tuple(unit(n + np.array([0, 0, .6]))), length=L, width=W, col=LEAF,
                       vein=VEIN, dark=LEAF_D, veins=2, bend=-30, cup=.05, bone='body', name=f'collar{i}', tris=28, relax=1)
        coll.append(lf)
        if i < len(rows):
            coll.append(lf.mirrored())
    m.add(pair_parts(coll, name='collar'))                                    # 一圈叶子共用一张图

    # 翅膀：上面一对大的往上张（上沿到触角尖那么高），下面一对往外，翅尖上垂一条棕色卷尾巴
    up = [(0, 0, 1), (.09, .05), (.19, .15), (.25, .28), (.26, .41), (.22, .53), (.14, .62), (.05, .67, 1), (-.03, .62), (-.07, .51),
          (-.09, .38), (-.08, .24), (-.055, .12), (-.025, .04)]
    uv = [[(0, .03), (.03, .25), (.03, .45), (.02, .62)]] + \
         [[(.03, y), (.03 + .09 * s, y + .05 * s * s + .04), (.03 + .17 * s, y + .10)] for y, s in
          ((.12, 1), (.25, 1), (.38, 1), (.50, .7))] + \
         [[(.03, y), (-.025, y + .06), (-.06, y + .1)] for y in (.15, .30, .45)]
    wu, pu = bug_wing(up, at=(.10, .13, .64), dir=(.55, .10, .83), face=(.22, -1, 0), veins=uv, col=LEAF, vein=VEIN,
                      edge=FRAME, edge_w=.036, thick=.03, rim=.01, bend=-10, cup=-.02, bone='wing.L', name='wing_u',
                      tris=136, vein_w=.006, size=1.15)
    m.bone('wing.L', 'body', (.10, .13, .64), pu.at(0, .42), both=True)
    m.add(pair_parts(list(two_joint(m, wu, pu, (0, .36), (0, .72), .27, .50))))
    lo = [(0, 0, 1), (-.07, .04), (-.115, .11), (-.13, .19), (-.11, .26), (-.06, .30), (-.02, .33, 1), (.03, .29), (.065, .22),
          (.075, .14), (.06, .07), (.03, .025)]
    lv = [[(0, .03), (-.025, .14), (-.035, .26)], [(-.02, .10), (-.07, .14), (-.10, .18)], [(-.03, .19), (-.08, .23)],
          [(.0, .08), (.035, .12), (.05, .17)], [(-.01, .17), (.03, .21), (.05, .23)]]
    wl, pl = bug_wing(lo, at=(.12, .15, .47), dir=(.70, .12, -.70), face=(.28, -1, 0), veins=lv, col=LEAF, vein=VEIN,
                      edge=FRAME, edge_w=.03, thick=.028, rim=.009, bend=14, bone='wing.bl', name='wing_l', tris=100, vein_w=.0055,
                      size=1.32)
    m.bone('wing.bl', 'body', (.12, .15, .47), pl.at(0, .25), both=True)
    m.add(pair_parts([wl, wl.mirrored()]))
    # 下翅尖接着长出一根棕色细尾巴，往外下方伸，尾巴尖一个小圆头（离地留一点）
    a = np.array(pl.at(0, .32))
    tail = [tuple(a), tuple(a + (.03, -.005, -.05)), tuple(a + (.06, -.01, -.10)), tuple(a + (.078, -.01, -.122))]
    print('WING_TIP', np.round(a, 3))
    tc = Clay(k=.015)
    tc.tube(tail, r=[.026, .022, .02, .02], bone='wing.bl', name='curl')
    tc.ell(tail[-1], .035, bone='wing.bl', k=.012, name='knob')
    tl = tc.build('wing_tail', Skin(FRAME, tip('#7a5246', start=.85, soft=.1)), tris=60, voxel=.007, face=False, sym=False, relax=1)
    tl.bone, tl.w = 'wing.bl', None
    tl.uv = np.stack([np.clip(np.linalg.norm(tl.v - a, axis=1) / .17, 0, 1), tl.uv[:, 1]], 1)        # 长度方向自己算，绕一圈的照旧
    m.add(strip_decal(tl), both=True)
    print('WING_TAIL_LOW', round(float(tl.v[:, 2].min()), 3))

    # 尾巴上一片大叶子
    m.add(leaf_part((.02, .16, .20), (.18, 1, -.35), (-1, 0, .25), length=.28, width=.15, col=LEAF, vein=VEIN, dark=LEAF_D,
                    veins=3, bend=-20, thick=.03, bone='tail1', name='tail_leaf', tris=104, relax=2))
    return clip_tweak(m, flight)


X, Y, Z = (1, 0, 0), (0, 1, 0), (0, 0, 1)


def turn(a, f, bone, *rots, **kw):
    """第 f 帧把 bone 按几个（世界轴, 角度）依次转"""
    a.set(f, bone, rot=[(ax, np.radians(d)) for ax, d in rots], **kw)

def flight(cw):
    # 走路、出招这些动作里外节不许自己转：样子跟原来一整片翅膀完全一样
    if cw.name not in ('fly', 'glide'):
        for f in range(1, cw.span+2):
            for k in ('L', 'R'):
                cw.set(f, 'wing.tip'+k, rot=[])
    if cw.name != 'happy':
        return
    a = _ClipWriter(cw.info, 'fly', 24, loop=True)
    for f in range(1, 26):
        p = (f-1) * np.pi / 12                                       # 一圈 0.8 秒
        a.set(f, 'root', loc=(0, 0, .22 - .03*np.cos(p-.3)))         # 翅膀往下拍，身子跟着托起来
        turn(a, f, 'body', (X, 36 + 3*np.sin(p-.8)))
        turn(a, f, 'head', (X, -28 - 3*np.sin(p-1.1)))
        turn(a, f, 'tail1', (X, 16 + 9*np.sin(p-1.3)))
        for s, k in [(1, 'L'), (-1, 'R')]:
            # 世界 Y 轴：正的角度把翅尖往下压；Z 轴：正的往后掠
            turn(a, f, 'wing.'+k, (Y, s*(20 + 30*np.sin(p))), (Z, s*(8 + 10*np.cos(p))), (X, -18))
            turn(a, f, 'wing.tip'+k, (Y, s*(6 + 26*np.sin(p-1.05))), (Z, s*7*np.cos(p-1.05)))
            turn(a, f, 'wing.b'+k.lower(), (Y, s*(-10 + 22*np.sin(p))), (Z, s*(10 + 8*np.cos(p))))
            turn(a, f, 'leg.'+k, (X, 34 + 5*np.sin(p-1.2)))
            turn(a, f, 'arm.'+k, (X, 14 + 5*np.sin(p-.9)), (Y, -s*6))
            turn(a, f, 'ear.'+k, (X, -18 + 6*np.sin(p-1.4)))
    a.commit()
