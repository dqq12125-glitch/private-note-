# 雷蜂：毛茸茸的黄团子，奶白的大脸盘，屁股上两道深棕条纹和一颗金色小尾针，头上一对亮球触角、三个铜齿轮、背上两对薄翅
from kit import *
from kit.anim import _ClipWriter
from kit.bird import swap_lr

X, Y, Z = (1, 0, 0), (0, 1, 0), (0, 0, 1)
AIR = ('fly', 'glide', 'swim')


# ---------- 飞行动作的小工具（这一批另外几只也从这里拿） ----------
def split_wing(p, t, outer, wrist=.5, soft=.16):
    """翅膀分两节：t 是每个顶点从根到尖走了几成，过了 wrist 归外节骨头 outer"""
    f = smoothstep(wrist - soft, wrist + soft, t).astype(F32)
    p.w = {'wing.L': (1 - f).astype(F32), outer: f}
    return p


def both_wings(p):
    """+X 那片和镜像那片（权重也换边）"""
    q = p.mirrored()
    q.w = {swap_lr(b): np.asarray(a).copy() for b, a in p.w.items()}
    return [p, q]


def tip_bone(m, name, head, tail):
    """外节骨头（挂在 wing.L 下面）和它的另一边"""
    m.bone(name, 'wing.L', head, tail)
    m.bone(swap_lr(name), 'wing.R', mirror(head), mirror(tail))


def air_hooks(m, clips, new=()):
    """clips = {动作名: (帧数, fn(turn, set, 相位, 第几帧))}。new 是这次新加的骨头：
    老动作里把它们的轨道删掉，让它们跟着父骨头走，原来的八个动作就和以前一模一样"""
    def hook(cw):
        if cw.name not in AIR:
            for b in new:
                cw._data.pop(b, None)
                cw._data.pop(swap_lr(b), None)
        if cw.name != 'happy':
            return
        for name, (span, fn) in clips.items():
            a = _ClipWriter(cw.info, name, span, loop=True)
            for f in range(1, span + 2):
                def turn(bone, *rots, loc=None, scale=None, f=f):
                    a.set(f, bone, rot=[(ax, float(v)) for ax, v in rots], loc=loc, scale=scale)
                fn(turn, 2 * math.pi * (f - 1) / span)
            a.commit()
    return clip_tweak(m, hook)


def follow(hip, pivot, pitch):
    """身子绕 pivot 往前倾 pitch（弧度）时，挂在根上的腿要挪多少才跟得上胯"""
    v = np.asarray(hip, float) - np.asarray(pivot, float)
    c, s = math.cos(pitch), math.sin(pitch)
    r = np.array([v[0], v[1] * c - v[2] * s, v[1] * s + v[2] * c])
    return tuple(float(x) for x in r - v)


def spread(d0, n0, d1, n1):
    """把翅膀从收着的朝向（长轴 d0、羽面法线 n0）转到张开的朝向（d1、n1），返回 (转轴, 角度)"""
    from mathutils import Matrix, Vector
    def basis(d, n):
        d = Vector(d).normalized()
        n = Vector(n)
        n = (n - d * n.dot(d)).normalized()
        return Matrix((d, n, d.cross(n))).transposed()
    axis, ang = (basis(d1, n1) @ basis(d0, n0).transposed()).to_quaternion().to_axis_angle()
    return tuple(axis), float(ang)


def fly_bee(turn, t):
    """雷蜂扇翅：一圈三下，前翅后翅都分两节，翅尖慢半拍；六成力气给前翅"""
    b = 3 * t
    turn('root', loc=(0, 0, .22 + .032 * math.sin(t) + .008 * math.sin(b + 1.9)))
    turn('body', (X, .06 + .035 * math.sin(t - .7)))
    turn('head', (X, -.05 - .03 * math.sin(t - 1.2)))
    turn('tail1', (X, -.10 + .12 * math.sin(t - 1.3)), (Z, .05 * math.sin(t)))
    for side, s in (('L', 1), ('R', -1)):
        axis, ang = spread((s * .55, .55, .66), (s, -.3, .5), (s, .22, .10), (s * .08, -.22, 1))   # 翅面放平、往两边张开
        # 往下扇只到略低于水平，翅根再往外、往后、往上挪一点：不然后翅每次往下都扎进头里、蹭到齿轮
        turn('wing.' + side, (axis, ang), (Z, s * .10 * math.cos(b)), (Y, -s * (.30 + .40 * math.sin(b))),
             loc=(s * .06, .02, .01), scale=(1.22, 1.22, 1.22))
        turn('wing.tip' + side, (Y, -s * .38 * math.sin(b - 1.05)))
        turn('wing.hindtip' + side, (Y, -s * .34 * math.sin(b - 1.6)))
        turn('ear.' + side, (X, -.22 + .09 * math.sin(t * 2 - 1)), (Y, s * .05 * math.sin(t - .8)))
        turn('leg.f' + side.lower(), (X, .80 + .09 * math.sin(t - .9)))
        turn('leg.b' + side.lower(), (X, 1.05 + .11 * math.sin(t - 1.4)))

YEL, FUR_D, FUR_L, CREAM, CHIN = '#f8d256', '#dfa533', '#ffe48a', '#fef1cd', '#e8cfa4'
BROWN, INK, BRASS, GOLD = '#66473b', '#38251a', '#cb9244', '#d9a440'
WING, VEIN, BALL = '#f6f3ea', '#a99278', '#ffe25e'

BALL_C = (0, -.04, .535)         # 前面的大毛球（头和胸）
ABD_C = (0, .30, .44)            # 后面的肚子
FACE_C = (0, -.62, .60)          # 脸盘中心往前（毛往外倒的中心）

# 脸盘（一半，从下往上）：下巴圆 → 两腮 → 头顶中间轻轻一个凹（毛往下垂一点，不是一滴）
FACE = [(0, .355), (.12, .365), (.215, .405), (.268, .49), (.278, .59), (.258, .69), (.205, .775), (.13, .822),
        (.06, .832), (.025, .822), (0, .818)]


def chest_band(col, z0=.305, w=.058):
    """脸下面那一圈深棕：前面是横的一圈，越往后越往上翘，到身侧接上第一道条纹；边像毛一样起伏"""
    c3 = rgb(col)

    def layer(ctx, cur):
        P = ctx.pos.astype(np.float32)
        zc = z0 + 2.2 * np.maximum(P[:, 1] + .10, 0) ** 1.6
        ang = np.arctan2(P[:, 0], P[:, 1])
        d = np.abs(P[:, 2] - zc) - w + .012 * np.abs(np.sin(ang * 11))
        m_ = aa_mask(d.astype(np.float32), .003) * (P[:, 1] < .32)
        return cur * (1 - m_[:, None]) + c3[None, :] * m_[:, None]
    return layer


def build():
    m = Mon('buzzbee', gait='quad', ear_soft=1.3, wing_speed=2.2, energy=1.1, tail_wag=.7,
            fx=[fx_buzz(['wing.L', 'wing.R'], hz=6, deg=14, clips=('idle', 'happy', 'cast'))])   # 站着也嗡嗡振翅
    m.bone('body', None, (0, .30, .42), (0, -.04, .46))
    m.bone('head', 'body', (0, -.04, .46), (0, -.06, .92))
    m.bone('tail1', 'body', (0, .20, .44), (0, .66, .42))                            # 屁股和尾针慢半拍跟着晃
    m.bone('leg.fl', None, (.20, -.16, .24), (.205, -.21, 0), both=True)
    m.bone('leg.bl', None, (.21, .30, .24), (.215, .30, 0), both=True)

    c = Clay(k=.06)
    c.ell(BALL_C, (.41, .37, .39), bones=['body', 'head'], name='ball')
    c.ell(ABD_C, (.31, .34, .31), rot=(-8, 0, 0), bones=['body', 'tail1'], name='abd')
    c.ell((0, .655, .425), .072, bone='tail1', k=.02, name='sting')

    # 毛边：脸盘一圈、从正面看的轮廓一圈、屁股一圈埋小团子（大半在里面），轮廓软软的；里面保持光滑
    def ball_keep(P, N):
        e = (P[:, 0] / .30) ** 2 + ((P[:, 2] - .595) / .265) ** 2
        rim = (P[:, 1] < -.10) & (e > 1.05) & (e < 1.9)                    # 脸盘外一圈
        ring = (np.abs(N[:, 1]) < .42) & (P[:, 1] < .12)                  # 正面看的轮廓
        return (rim | ring) & (P[:, 2] > .16)

    def ball_flow(P, N):
        return unit(unit(P - np.array(FACE_C)) + np.array([0, 0, -.35]))

    fl1, P1 = fluff(c, BALL_C, n=110, r=(.05, .068), sink=.38, keep=ball_keep, flow=ball_flow, k=.013, seed=4, name='fa',
                    stretch=1.55, flat=.72)
    fl2, P2 = fluff(c, ABD_C, n=56, r=(.05, .066), sink=.40, flow=(0, .6, -.8), k=.013, seed=7, name='fb', stretch=1.5, flat=.72,
                    keep=lambda P, N: (np.abs(N[:, 0]) < .55) & (P[:, 1] > .10) & (P[:, 1] < .58) & (P[:, 2] > .15))

    front = [c.prim_id('ball')]
    sting = c.prim_id('sting')
    skin = Skin(YEL,
                band_layer(BROWN, (0, 1, -.22), [(.10, .25), (.37, .50)], origin=(0, 0, .46), wave=(.018, 18)),
                chest_band(BROWN),                                                                       # 脸下面一圈深棕，绕到身侧往后上去接第一道条纹
                patch(BROWN, shape='ell', c=(0, -.05, .08), r=(.43, .41, .20)),                         # 肚子底下一圈深棕
                patch(CHIN, shape='front', c=(0, 0, 0), poly=smooth_poly(FACE, sym=True), depth=.06, prim=front),
                patch(CREAM, shape='front', c=(0, 0, .028), poly=smooth_poly(FACE, sym=True), depth=.06, prim=front),
                prim_color(sting, GOLD),
                spots('#fff1b0', pts=[(-.025, .62, .475, .018)], both=False, prim=sting), shade=.25)
    print('FLUFF', len(fl1), len(fl2))
    body = m.add(c.build('body', skin, tris=2350, voxel=.0085, face=False, relax=2))

    # 四条短腿：前两条在脸下面，后两条在肚子下面
    leg_skin = Skin(YEL, tip('#f1c043', start=.7, soft=.1))
    for nm, pts in (('leg.fl', [(.19, -.15, .25), (.205, -.19, .13), (.205, -.21, .06)]),
                    ('leg.bl', [(.20, .30, .24), (.215, .30, .13), (.215, .28, .06)])):
        lg = limb(body, pts, r=[.078, .076, .072], bone=nm, skin=leg_skin, tris=88, name=nm,
                  more=lambda cc, p=pts, nm=nm: cc.ell((p[-1][0], p[-1][1] - .03, .046), (.078, .098, .048), bone=nm, k=.025))
        m.add(lg, both=True)

    # 脸
    face(m, body, style='bead', at=(0, -.30, .592), size=(.10, .13), gap=.16, iris='#8a6248', pupil=INK, rim=INK,
         mouth=None, cheek=None, skin_col=CREAM)
    m.add(face_draw(body, (0, -.40, .488), [
        ('line', [(-.062, .012), (-.032, -.006), (0, -.012), (.032, -.006), (.062, .012)], .0105, INK),
        ('line', [(.062, .012), (.074, .024)], .009, INK)]))

    # 触角：深棕的杆，上面一截金色，顶上一颗会亮的黄球
    ant = [(.10, -.12, .86), (.14, -.15, .99), (.20, -.17, 1.08), (.26, -.18, 1.135)]
    m.bone('ear.L', 'head', ant[0], ant[-1], both=True)
    m.add(limb(body, ant, r=[.024, .019, .018, .017], bone='ear.L', name='antenna',
               skin=Skin(INK, tip(BRASS, start=.50, soft=.01), tip(GOLD, start=.60, soft=.015)), tris=80, until=.3), both=True)
    m.add(glow_ball((.285, -.185, 1.16), .06, BALL, 'ear.L', name='ant_ball', hi='#fffbe0', tris=72), both=True)

    # 头侧三个铜齿轮（只在 +X 那边，和原画一样）
    for i, (d, sz, tt) in enumerate((((.56, -.52, .58), .19, 8), ((.82, -.30, .52), .12, 7), ((.70, -.42, .26), .14, 7))):
        p, n = c.surface(BALL_C, unit(d))
        m.add(gear_puff(tuple(p + n * .018), n, size=sz, teeth=tt, col=GOLD, name=f'gear{i}', spin=i * 17, tris=64))

    # 翅膀：前翅大、后翅小，薄薄的奶白色，带弯弯的翅脉
    fw = [(0, 0, 1), (.055, .05), (.105, .14), (.125, .25), (.112, .34), (.07, .40), (.012, .418), (-.045, .395),
          (-.075, .33), (-.075, .23), (-.055, .12), (-.025, .04)]
    fv = [[(0, .02), (.012, .14), (.01, .26), (-.01, .36)], [(.012, .14), (.06, .2), (.085, .27), (.065, .31)],
          [(.006, .24), (-.035, .28), (-.05, .33), (-.03, .36)], [(.008, .08), (-.04, .14), (-.055, .2)]]
    wf, pf = bug_wing(fw, at=(.15, .10, .82), dir=(.55, .55, .66), face=(1, -.3, .5), veins=fv, col=WING, vein=VEIN,
                      edge='#e4dccb', thick=.024, rim=.008, cup=.02, bend=-12, bone='wing.L', name='wing_f', tris=96, size=1.3)
    m.bone('wing.L', 'body', (.15, .10, .82), pf.at(0, .30), both=True)
    split_wing(wf, pf.local(wf.v)[1] / pf.len, 'wing.tipL', wrist=.52, soft=.18)
    tip_bone(m, 'wing.tipL', pf.at(0, pf.len * .52), pf.at(0, pf.len * .98))
    m.add(pair_parts(both_wings(wf)))                                              # 左右共用一张图
    hw = [(0, 0, 1), (.05, .04), (.085, .11), (.09, .19), (.065, .26), (.02, .285), (-.03, .26), (-.055, .19),
          (-.05, .11), (-.025, .04)]
    hv = [[(0, .02), (.01, .12), (.0, .22)], [(.01, .12), (.05, .17), (.055, .22)]]
    wh, ph = bug_wing(hw, at=(.16, .18, .76), dir=(.5, .80, .32), face=(1, .1, .6), veins=hv, col=WING, vein=VEIN,
                      edge='#e4dccb', thick=.022, rim=.008, cup=.02, bend=-8, bone='wing.L', name='wing_h', tris=72, size=1.25)
    split_wing(wh, ph.local(wh.v)[1] / ph.len, 'wing.hindtipL', wrist=.55, soft=.2)
    tip_bone(m, 'wing.hindtipL', ph.at(0, ph.len * .55), ph.at(0, ph.len * .98))
    m.add(pair_parts(both_wings(wh)))
    return air_hooks(m, {'fly': (24, fly_bee)}, new=('wing.tipL', 'wing.hindtipL'))
