# 冰窖守卫：冰块拼成、两条腿站着；头顶、肩、背、前臂、拳背、脚背积着软软的雪，两道蓝冰眉毛、白亮的圆眼睛，胸口一片大冰晶
from mons._mon70c_golem import *
from kit.paint import _sd_poly2d
from mons._mon70b_plate import plate
from mons._swim44 import clips, X, Y, Z

INK = '#164562'
STONE = dict(mid='#62bde2', hi='#8ad7f1', lo='#4099cb', shine='#d9f7ff', edge=.80, edge_w=.0030, crack='#1f648f', crack_a=.75, glint=glints(every=.30))
SNOW = dict(mid='#e3f2fa', hi='#f7fcff', lo='#a4cfe6', fleck='#ffffff', ink='#1d5677', low=1.25)


def eye(cv, s):
    """原画：圆圆的白亮眼睛，外面一圈浅蓝，眼窝深蓝"""
    cv.fill(np.maximum(cv.sd_ellipse(0, -.001, .0285, .0220), cv.y - (.0195 + .10 * cv.x)), '#1c5f8b')
    cv.fill(cv.sd_ellipse(-.001, -.0020, .0205, .0172), '#9fe2fb')
    cv.fill(cv.sd_ellipse(-.001, -.0020, .0165, .0136), '#ffffff')


def icebar(q, P, col):
    k = (P[:, 2] - .901 - DZ) / .020
    t = mix(rgb(STONE['mid'])[None], STONE['hi'], smoothstep(.10, .30, k)[:, None])
    t = mix(t, STONE['lo'], smoothstep(-.45, -.65, k)[:, None])
    return mix(t, '#e6faff', (line(np.abs(k - .52), .11, .07) * .8)[:, None])


def brow(skull):
    """两道分开的厚冰眉：顺着额头弯过去，里头低一点"""
    q = [(.026, -.182, .899 + DZ), (.052, -.184, .910 + DZ), (.086, -.164, .908 + DZ), (.114, -.124, .892 + DZ)]
    r = [.0135, .0195, .0190, .0115]
    return [Tube(q, r, icebar), Tube([(-x, y, z) for x, y, z in q], r, icebar)]


FC = (0, -.166, .584)                               # 冰晶的中心


def flake(m):
    """胸口的大冰晶：六根宽宽的菱形冰棱，半边亮半边暗，白边"""
    arm = [(.0125, .0220), (.0140, .0460), (.0290, .0600), (.0262, .0790), (.0150, .0740), (.0205, .0920), (0, .1180)]    # 不超过左右各 26 度，六根才分得开
    pts = []
    for k in range(6):
        a = -k * math.pi / 3
        for x, y in arm + [(-x, y) for x, y in arm[:-1][::-1]]:
            pts.append((x * math.cos(a) + y * math.sin(a), -x * math.sin(a) + y * math.cos(a), 1))
    e = Puff(pts, at=FC, dir=(0, 0, 1), face=(0, -1, .06), thick=.017, rim=.013, puff_w=.016)

    def tone(ctx, cur):
        x, y, z = [np.asarray(v, float) for v in e.local(ctx.pos)]
        a = np.arctan2(x, y); k = np.round(a / (math.pi / 3)); b = a - k * math.pi / 3
        r = np.hypot(x, y); u, v = r * np.cos(b), r * np.sin(b)
        c = mix(rgb('#c4e9fa')[None], '#8cc7e8', smoothstep(-.001, .001, v)[:, None])
        tip = u - .086 - np.abs(v) * .5
        c = mix(c, '#e6f8ff', (smoothstep(-.001, .001, tip) * (v < 0))[:, None])
        c = mix(c, '#ffffff', (line(np.abs(v), .0013, .0011) * smoothstep(.012, .02, r) * .8)[:, None])
        d = np.asarray(_sd_poly2d(x.astype(np.float32), y.astype(np.float32), e.poly), float)
        c = mix(c, '#ffffff', smoothstep(-.0040, -.0024, d)[:, None])
        c = mix(c, '#5fa9cf', (line(np.abs(r - .0205), .0011, .001) * .7)[:, None])
        return mix(c, '#86c4e4', smoothstep(.002, -.002, z)[:, None])
    plate(m, e, 'flake', Skin('#b9e4f7', tone, shade=0.), 'body', tol=.0008, inner=.030, dense=1.9, line_=.35, fill=True,
          extra=[(0, 0)] + [(r * math.sin(k * math.pi / 3 + t), r * math.cos(k * math.pi / 3 + t)) for k in range(6) for r, t in ((.034, 0), (.064, 0), (.090, 0))])


def swim(p, u):
    """游泳：身子往前放平、抬着头，两条大胳膊一前一后抡着划，腿轻轻打水"""
    t = 2 * math.pi * u
    lean = 66.
    p.lean(lean, (0, 0, .46), roll=0.)
    p('head', (X, -52 + 3 * math.sin(2 * t)))
    for k, sg, ph in (('L', 1, 0.), ('R', -1, math.pi)):
        s_, c_ = math.sin(t + ph), math.cos(t + ph)
        p('arm.' + k, (X, -78 - 62 * s_), (Y, -sg * (14 + 16 * max(0., c_))))
        p('leg.' + k, (X, 8 + 20 * math.sin(t * 2 + ph)))


def build():
    m = Mon('icegiant', gait='stomp', heaviness=1.7, energy=.85, attack_style='swipe', punch=True, plant=True, arms_wide=True, habit='look')
    rig(m)
    head, S = golem(m, STONE, SNOW, INK, brow=brow, tris=(800, 172, 386, 386, 585))
    glow_eyes(m, head, [S['skull']], eye, '#3d8cc4', z=.863 + DZ, gap=.054, size=(.068, .053), glow=.85)
    flake(m)
    straight(m)
    return clips(m, {'swim': (36, True, 8, swim, lambda u: .09 + .015 * math.sin(2 * math.pi * u))})
