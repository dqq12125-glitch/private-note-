# 列车甲虫：灰褐色的大甲虫，圆拱背分三节、下沿一圈橙边，前面另扣一片前壳，浅蓝的脸咧嘴坏笑，额头一只带倒刺的大弯角，六条腿
# 能骑：座位在第一节背壳顶上那块平的地方 body（0, -.04, .765）；背刺都在座位后面和两边
from kit import *
from kit.parts import _wrap_part, _tube_mesh, _sweep_rings
from mons._fly43 import R, X, ss
from mons._mon35 import eye_art, own_eyes
from mons._mon35b import swing
from mons._mon40 import field, head_first, look_around, wrap_up
from mons._mon65 import u_lines
from mons._ride43 import ride_clips, sink_rim

IRON, DARK, WARM, LIGHT, EDGE = '#857b71', '#66625b', '#93765e', '#c4b6a7', '#a0948a'
BLUE, BLUE2, GOLD, GOLD2, INK, SEAM = '#d9e9f0', '#aac2cb', '#ff9a1c', '#c9701a', '#3c211a', '#51463f'

# 背壳：(前后 y, 半宽, 顶多高, 下沿多高)，三节，每节后沿压着下一节
SHELL = [(-.200, .286, .735, .500), (-.176, .312, .776, .498), (-.130, .322, .792, .480), (-.050, .326, .797, .440), (.030, .322, .788, .402), (.078, .314, .770, .378),
         (.084, .300, .750, .376), (.140, .294, .728, .346), (.200, .283, .690, .318), (.250, .266, .642, .300),
         (.257, .252, .622, .298), (.305, .238, .562, .287), (.348, .216, .492, .278), (.382, .182, .420, .272), (.404, .134, .356, .268), (.418, .070, .310, .268)]
SHELL = [(y * (1.10 if y > 0 else 1.), w * (1.05 if y < 0 else 1.0), h + .034 * float(smoothstep(.05, .30, y)) + .026 * float(smoothstep(0, .06, y) * smoothstep(.36, .20, y)), b) for y, w, h, b in SHELL]
SY, SW, SH, SB = (np.array([p[i] for p in SHELL]) for i in range(4))
EDGES = (.0891, .2789)
# 三对腿：根、膝、脚腕（写 +X 那边）
LEGS = {'f': [(.226, -.168, .355), (.312, -.092, .262), (.308, -.250, .086)],
        'm': [(.195, -.005, .240), (.280, .066, .200), (.264, .072, .064)],
        'b': [(.192, .185, .240), (.284, .272, .200), (.272, .318, .064)]}


def tube(m, name, p, r, b, sk, segs=7, n=4, both=True, flat=True):
    """细管子（别的怪兽也借去用，别改）"""
    part = _wrap_part(name, *_tube_mesh(p, r, segs=segs, samples=n, round_cap=0), sk, bone=b)
    m.add(strip_decal(part, bins=14) if flat else part, both=both)


def lean(y, f):
    """每一节的后沿不是一刀切：腰上往后鼓，尾巴那节的下沿往前收"""
    return .024 * np.sin(2 * np.abs(f)) * smoothstep(-.17, -.08, y) * smoothstep(.40, .30, y) - .045 * smoothstep(.06, .26, y) * smoothstep(.41, .36, y) * (1 - np.cos(f)) + .070 * smoothstep(-.09, -.19, y) * (1 - np.cos(f))


def seat_flat(z, y):
    lim = .752 + .046 * smoothstep(.010, .070, y); return np.where(z > lim, lim + (z - lim) * .30, z)      # 背顶压平一块坐人；座位后面照原画拱起来


def shell_uv(x, y, z):
    """皮肤上一点 → (不歪的前后位置, 0 下沿 .. 1 背顶)"""
    v = y.copy()
    for _ in range(4):
        h, b, w = np.interp(v, SY, SH), np.interp(v, SY, SB), np.interp(v, SY, SW)
        f = np.arctan2(np.abs(x) / w, np.maximum(z - b, 0) / np.maximum(h - b, .02)); v = y - lean(v, f)
    return v, np.cos(f)


def shell(m):
    a = np.radians(np.linspace(-90, 90, 15)); rings = []
    for y, w, h, b in SHELL:
        x, z = w * np.sin(a), seat_flat(b + (h - b) * np.cos(a), y); yy = y + lean(np.full(len(a), y), a)
        r = np.stack([x, yy, z], 1); lo = np.array([[w * .84, yy[-1], b - .016], [-w * .84, yy[0], b - .016]])
        rings.append(np.concatenate([r, lo]))

    def panels(ctx, cur):
        x, y, z = ctx.pos.T.astype(float); v, t = shell_uv(x, y, z); top = ctx.nrm[:, 2] > -.3
        for i, (y0, y1) in enumerate([(-.19, EDGES[0]), (EDGES[0], EDGES[1]), (EDGES[1], .46)]):
            u = (v - y0) / (y1 - y0); on = (u > 0) & (u <= 1); n = (v - y1) * (-1)      # n：离后沿多远
            cur = mix(cur, DARK, (aa_mask(np.minimum(t - .30 - .05 * np.sin(u * 3), n - .030 + .012 * t), .010) * on)[:, None])
            # 腰上一块暖褐色，圆角的
            e = np.maximum(np.abs(u - .52) - .30, np.abs(t - .42) - .115); cur = mix(cur, WARM, (smoothstep(.06, -.06, e) * on * (n > .02))[:, None])
            # 一道长长的浅高光，跟着壳的弧度
            k = .74 - .10 * u if i < 2 else .72 - .22 * u
            e = np.abs(t - k) - .044 * np.sqrt(np.clip(1 - ((u - .46) / .40) ** 2, 0, 1)); cur = mix(cur, LIGHT, (aa_mask(np.where(np.abs(u - .46) < .40, e, .1), .006) * on)[:, None])
            cur = mix(cur, EDGE, (aa_mask(np.abs(n - .0145) - .0045, .002) * on * (t > .34))[:, None])                # 后沿里面一圈浅边
        for y1 in EDGES:                                                                                    # 横缝：深缝后面跟一道浅的亮边，正后面也数得出两道
            cur = mix(cur, EDGE, (aa_mask(np.abs(v - y1 - .016) - .0075, .002) * top)[:, None])
        cur = mix(cur, INK, aa_mask(np.minimum(np.abs(v - EDGES[0]), np.abs(v - EDGES[1])) - .0050, .0020)[:, None])
        cur = mix(cur, INK, aa_mask(np.maximum(np.abs(x) - .0038, EDGES[1] - v), .0018)[:, None])                       # 尾巴那节正中一条缝
        return mix(cur, SEAM, (~top * 1.)[:, None])
    m.add(_wrap_part('shell', *_sweep_rings(rings), Skin(IRON, panels, shade=.25), bone='body'))
    # 橙边：贴着下沿一圈，到尾巴正中往上收成一个小缺口
    P = [(.240, -.185, .505), (.300, -.160, .498)] + [(np.interp(y, SY, SW) + .002, y + float(lean(np.array(y), np.array(np.pi / 2))), np.interp(y, SY, SB) - .004) for y in (-.115, -.07, -.01, .07, .17, .270, .35)]
    P += [(.198, .392, .268), (.136, .436, .256), (.062, .458, .242), (.016, .458, .248), (-.004, .446, .278)]
    m.add(_wrap_part('rim.L', *_tube_mesh(P, [.014, .019, .022, .024, .025, .025, .024, .023, .022, .022, .022, .022, .019, .010], segs=5, samples=9, round_cap=0),
                     Skin(GOLD, field(GOLD2, lambda x, y, z, n: n[:, 2] + .25, soft=.25), u_lines(INK, [.420, .650], w=.0050, soft=.0025), shade=.2), bone='body'), both=True)
    # 背刺：第一节后沿六根、第二节四根、尾巴两根，都是粗锥子
    def cone_skin():
        return Skin('#a3978c', field('#716b63', lambda x, y, z, n: -(n[:, 1] * .8 + np.abs(n[:, 0]) * .2 - n[:, 2] * .3) + .15, soft=.12), u_lines(INK, [.17], w=.028, soft=.02), shade=.2)
    # 前沿两边一排刺（正中是座位，不长）
    for i, (y, t, r, h, d) in enumerate([(-.128, 40, .036, .076, (.34, -.30, .90)), (-.140, 64, .033, .066, (.80, -.30, .52))]):
        f = math.radians(t); w, hh, b = (float(np.interp(y, SY, q)) for q in (SW, SH, SB))
        p = np.array([w * math.sin(f), y + float(lean(np.array(y), np.array(f))), float(seat_flat(np.array(b + (hh - b) * math.cos(f)), y))]); d = unit(np.array(d))
        m.add(_wrap_part(f'spikef{i}.L', *_tube_mesh([p - d * .016, p + d * h * .45, p + d * h], [r, r * .56, .003], segs=4, samples=2, round_cap=0), cone_skin(), bone='body'), both=True)
    for i, (y, t, r, h, d) in enumerate([(.022, 25, .054, .136, (.16, .16, .97)), (.000, 47, .052, .116, (.58, .12, .80)), (-.030, 70, .044, .086, (.90, .04, .42)),
                                         (.172, 23, .050, .118, (.16, .42, .90)), (.158, 54, .045, .094, (.70, .32, .62)), (.345, 32, .043, .084, (.26, .82, .50))]):
        f = math.radians(t); w, hh, b = (float(np.interp(y, SY, q)) for q in (SW, SH, SB))
        p = np.array([w * math.sin(f), y + float(lean(np.array(y), np.array(f))), float(seat_flat(np.array(b + (hh - b) * math.cos(f)), y))]); d = unit(np.array(d))
        m.add(_wrap_part(f'spike{i}.L', *_tube_mesh([p - d * .020, p + d * h * .42, p + d * h], [r, r * .56, .003], segs=6, samples=3, round_cap=0), cone_skin(), bone='body'), both=True)


def front_clay():
    """前壳：另外一片，扣在头后面，比头宽一圈，两边圆圆地垂下来"""
    c = Clay(k=.02)
    c.ell((0, -.222, .522), (.280, .168, .232), bone='body', name='pro')
    c.sdf(lambda P: .428 + .10 * np.clip(.20 - np.abs(P[..., 0]), 0, 1) - P[..., 2], ((-.35, -.45, .15), (.35, .05, .85)), op='int', k=.050, name='cut')
    return c


def front_shell(m, c):
    def paint(ctx, cur):
        x, y, z = ctx.pos.T.astype(float); u = np.abs(x)
        cur = mix(cur, DARK, aa_mask(z - .500 - .30 * (y + .22), .012)[:, None])
        e = np.hypot((y + .225) / .075, (z - .590) / .085) - 1; cur = mix(cur, '#978b80', (smoothstep(.35, -.35, e) * (u > .1) * .9)[:, None])
        zc = np.interp(y, [-.36, -.32, -.28, -.23, -.17, -.11, -.05], [.560, .600, .637, .669, .690, .700, .702])
        cur = mix(cur, GOLD, aa_mask(np.maximum(np.abs(z - zc) - .0175, .10 - u), .0025)[:, None])
        return mix(cur, LIGHT, (aa_mask(np.abs(z - .722 + .9 * np.maximum(-.27 - y, 0)) - .0065, .003) * (u < .165) * (y < -.16))[:, None])
    m.add(c.build('front', Skin(IRON, paint, shade=.25), tris=300, voxel=.009, face=False))


def horn(m):
    P = [(0, -.470, .480), (0, -.505, .555), (0, -.522, .650), (0, -.546, .740), (0, -.550, .794), (0, -.545, .839), (0, -.531, .884), (0, -.509, .929), (0, -.490, .965)]
    side, deep = [.050, .063, .046, .038, .034, .029, .022, .012, .002], [.050, .066, .066, .049, .040, .032, .022, .012, .002]

    def tone(ctx, cur):
        x, y, z = ctx.pos.T.astype(float); n = ctx.nrm
        cur = mix(cur, DARK, aa_mask(-(n[:, 1] - .30), .15)[:, None])                                # 后面那半暗
        return mix(cur, LIGHT, (aa_mask(np.abs(np.abs(x) - np.interp(z, [.6, .8, .95], [.026, .020, .007])) - .0060, .003) * (n[:, 1] < -.35) * smoothstep(.60, .66, z) * smoothstep(.97, .93, z))[:, None])
    V, F, UV = _tube_mesh(P, side, deep, segs=8, samples=10, round_cap=0, up=(1, 0, 0))
    m.add(_wrap_part('horn', V, F, UV, Skin(IRON, tone, shade=.2), bone='head'))
    m.add(_wrap_part('barb', *_tube_mesh([(0, -.535, .782), (0, -.498, .803), (0, -.468, .858)], [.027, .024, .002], segs=6, samples=5, round_cap=0), Skin(IRON, field(DARK, lambda x, y, z, n: .3 - n[:, 1], soft=.15), shade=.2), bone='head'))


def brow_line(u):
    return np.interp(u, [0, .02, .045, .080, .120, .155, .185, .215], [.432, .441, .463, .489, .511, .530, .556, .580])


def head(m, front):
    h = Clay(k=.030)
    h.ell((0, -.335, .418), (.207, .155, .134), bone='head', name='chin')
    h.ell((0, -.425, .412), (.140, .108, .112), bone='head', k=.050, name='muzzle')
    h.ell((0, -.350, .545), (.182, .138, .108), bone='head', name='skull')
    h.ell((.114, -.396, .551), (.068, .080, .062), rot=(0, -18, 0), bone='head', both=True, k=.014, name='brow')
    h.tube([(0, -.520, .452), (0, -.515, .500), (0, -.490, .560)], r=[.020, .046, .074], bone='head', k=.020, name='root')

    def paint(ctx, cur):
        x, y, z = ctx.pos.T.astype(float); u = np.abs(x); d = z - brow_line(u)
        cur = mix(cur, IRON, aa_mask(-d, .0022)[:, None])
        cur = mix(cur, DARK, aa_mask(np.maximum(-d, d - .020), .004)[:, None])
        cur = mix(cur, INK, aa_mask(np.abs(d) - .0050, .0018)[:, None])
        a = np.degrees(np.arctan2(z - .536, u - .112)); q = np.hypot(u - .112, z - .536)                # 眉骨上一弯橙色，两头收尖
        wd = .0105 * np.sqrt(np.clip(1 - ((a - 80) / 80) ** 2, 0, 1)); cur = mix(cur, GOLD, (aa_mask(np.abs(q - .055) - wd, .0020) * (np.abs(a - 80) < 80) * (y < -.36))[:, None])
        # 角根往眉心收的两道皱
        for x0, z0, x1, z1 in ((.052, .560, .066, .600), (.030, .470, .052, .492)):
            t = np.clip(((u - x0) * (x1 - x0) + (z - z0) * (z1 - z0)) / ((x1 - x0) ** 2 + (z1 - z0) ** 2), 0, 1)
            cur = mix(cur, INK, (aa_mask(np.hypot(u - x0 - t * (x1 - x0), z - z0 - t * (z1 - z0)) - .0042 * np.sin(np.pi * np.clip(t * .8 + .1, 0, 1)), .0018) * (y < -.4))[:, None])
        cur = mix(cur, INK, aa_mask(np.abs(np.asarray(front.eval(ctx.pos), float) - .0020) - .0062, .0022)[:, None])            # 挨着前壳的地方一道深线
        return mix(cur, BLUE2, aa_mask(z - .338 - .10 * np.maximum(u - .08, 0) - .15 * np.maximum(y + .40, 0), .004)[:, None])
    hd = m.add(h.build('head', Skin(BLUE, paint, shade=.2), tris=530, voxel=.0085, face=False)); head_first(m, hd)
    at = (0, -.50, .497)
    face(m, hd, style='bead', at=at, size=(.080, .070), gap=.116, iris=INK, pupil=INK, rim=INK, mouth=None, cheek=None, brow=None, nose=None, skin_col=BLUE)
    own_eyes(m, hd, at, .116, (.112, .100), n=8, offset=.0050, draw=lambda cv, sd: eye_art(
        cv, sd, .0370, .0330, sclera='#fff8ea', ink=INK, iris='#6b4233', ir=(.0190, .0215), pupil='#2c1611', pr=(.0120, .0140), look=(-.006, .000), rim=.0060, lid=(.0110, .47),
        hl=((.34, .34, .34, .30),), lines=[([(-.042, -.011), (-.030, -.004), (0, .0125), (.028, .0260), (.040, .030)], .0110, .3)]))
    m.add(face_draw(hd, (0, -.50, .394), [
        ('fill', [(-.140, .026), (-.095, .006), (-.045, -.004), (0, -.007), (.045, -.004), (.095, .006), (.140, .026), (.118, -.012), (.085, -.034), (.042, -.049), (0, -.053), (-.042, -.049), (-.085, -.034), (-.118, -.012)], '#fff6de'),
        ('fill', [(-.140, .026), (-.095, .006), (-.045, -.004), (0, -.007), (.045, -.004), (.095, .006), (.140, .026), (.092, -.004), (.045, -.014), (0, -.017), (-.045, -.014), (-.092, -.004)], '#d9c9b0'),
        ('line', [(.040, -.030), (.062, -.036), (.076, -.020), (.092, -.030), (.120, -.004)], .0050, INK, .4),
        ('line', [(-.116, -.006), (-.098, -.020), (-.086, -.014)], .0044, INK, .4),
        ('line', [(-.140, .026), (-.095, .006), (-.045, -.004), (0, -.007), (.045, -.004), (.095, .006), (.140, .026)], .0080, INK, .8),
        ('line', [(-.140, .026), (-.118, -.012), (-.085, -.034), (-.042, -.049), (0, -.053), (.042, -.049), (.085, -.034), (.118, -.012), (.140, .026)], .0080, INK, .8),
        ('line', [(-.134, .020), (-.148, .029), (-.156, .042)], .0076, INK, .3), ('line', [(.134, .020), (.148, .029), (.156, .042)], .0076, INK, .3)], n=10, offset=.0040))


def belly(m):
    c = Clay(k=.03)
    c.ell((0, .010, .300), (.242, .400, .188), bone='body', name='belly')

    def bands(ctx, cur):                       # 一节一节横着绕过去（按前后分）；胸前斜着往下兜
        x, y, z = ctx.pos.T.astype(float); v = y - (z - .20) * .75 * smoothstep(.02, -.20, y); t = np.zeros(len(v)); s = np.zeros(len(v))
        for q in (-.300, -.215, -.130, -.040, .055, .150, .245):
            t = np.maximum(t, aa_mask(np.abs(v - q) - .0068, .0016)); s = np.maximum(s, aa_mask(np.abs(v - q - .022) - .016, .002))
        cur = mix(cur, BLUE2, np.maximum(s * .9, aa_mask(.10 - y - .3 * (z - .3), .02) * .75)[:, None])
        return mix(cur, INK, t[:, None])
    m.add(c.build('belly', Skin(BLUE, bands, shade=.2), tris=240, voxel=.011, face=False))


def legs(m):
    for k, P in LEGS.items():
        a, kn, ft = (np.asarray(v, float) for v in P); big = k == 'f'; b = f'leg.{k}l'; m.bone(b, None, P[0], (P[2][0], P[2][1], 0), both=True)
        d = unit(np.array([ft[0] - a[0], ft[1] - a[1], 0]) * ((.55, 1, 0) if big else (1, .9, 0)) + ((0, 0, 0) if big else (0, -.10, 0))); s = np.array([-d[1], d[0], 0])
        lc = Clay(k=.006); u, v = kn - a, ft - kn
        if big:
            lc.ell(tuple(a), (.066, .074, .074), bone=b, name='ball')
            lc.tube([a + u * .10, a + u * .55, kn], r=[.054, .062, .052], bone=b, k=.008, name='arm')
            lc.tube([kn - v * .20 + (.012, .012, .012), kn + v * .06 + (.006, .004, 0), kn + v * .40, kn + v * .78, ft], r=[.012, .076, .090, .080, .062], bone=b, name='fore')
            fr, cl, w0 = .058, .040, .056
        else:
            lc.tube([a, a + u * .55, kn], r=[.054, .061, .049], bone=b, name='arm')
            lc.tube([kn - v * .16, kn + v * .12, kn + v * .45, ft], r=[.018, .061, .066, .051], bone=b, name='fore')
            fr, cl, w0 = .050, .034, .050
        o = np.array([ft[0], ft[1], 0]) + d * .012
        lc.ell(tuple(o + (0, 0, fr * .92)), (fr * 1.12, fr * 1.05, fr * .92), bone=b, name='foot')
        for i in (-1, 0, 1):                                  # 爪子单独做：三只圆头的弯爪，一只一只分得开
            w = unit(d + s * i * .62); q = o + s * i * w0 * .98 + w * fr * .62
            pts_ = [q + (0, 0, cl * .95), q + w * cl * .80 + (0, 0, cl * .92), q + w * cl * 1.30 + (0, 0, cl * .34)]
            m.add(_wrap_part(f'claw{i + 1}.{k}l', *_tube_mesh(pts_, [cl * .74, cl * .66, cl * .22], segs=5, samples=2, round_cap=0),
                             Skin('#a49585', field('#6d6158', lambda x, y, z, n: .15 + n[:, 2], soft=.2), shade=.2), bone=b), both=True)
        ids = {n: lc.prim_id(n) for n in ('arm', 'fore', 'foot')}

        def paint(ctx, cur, kn=kn, ft=ft, d=d, s=s, big=big, v=v, ids=ids, a=a):
            q = ctx.pos.astype(float); n = ctx.nrm; pr = ctx.prim; t = (q - kn) @ v / (v @ v); fore = pr == ids['fore']
            cur = mix(cur, DARK, ((pr == ids['arm']) * .55)[:, None])
            cur = mix(cur, DARK, (fore * smoothstep(.25, -.15, n @ d) * .8)[:, None])
            cur = mix(cur, WARM, (fore * smoothstep(.30, .12, np.abs(t - .55)) * (n @ d > .1) * .9)[:, None])
            e = (q - kn - np.outer(t, v)) @ s
            cur = mix(cur, LIGHT, (fore * aa_mask(np.abs(e + (.044 if big else .026) * np.sin(np.pi * np.clip(t * .8 + .2, 0, 1))) - .0052, .003) * (n @ d > .05) * (t > .02) * (t < .88))[:, None])
            if big:                            # 小臂上一道橙色的细缝
                g = np.abs(e - .020 - .016 * (t - .45)) - .0085 * np.sqrt(np.clip(1 - ((t - .47) / .36) ** 2, 0, 1))
                cur = mix(cur, GOLD, (fore * aa_mask(np.where(np.abs(t - .47) < .36, g, .1), .002) * (n @ d > .1))[:, None])

            # 关节：膝盖、脚腕各一道深线
            k1 = np.abs(t - (.90 if big else .88)) * np.linalg.norm(v) - .0048; cur = mix(cur, INK, ((aa_mask(k1, .0018) * (fore | (pr == ids['foot'])))[:, None]))
            return cur
        lg = lc.build(b, skin=Skin(IRON, paint, shade=.25), tris=272 if big else 150, voxel=.0070 if big else .0060, face=False, sym=False); lg.bone, lg.w = b, None
        m.add(lg, both=True)
        if big:                                # 小臂外后侧两根刺，正面、侧面都看得见
            for i, (t, L) in enumerate(((.20, .104), (.62, .098))):
                p = kn + v * t + np.array([.056, .026, 0]); e = unit(np.array([.90, .42, .26 - .12 * i]))
                m.add(_wrap_part(f'spur{i}.fl', *_tube_mesh([p - e * .012, p + e * L * .45, p + e * L], [.032, .021, .003], segs=5, samples=3, round_cap=0),
                                 Skin('#a3978c', field('#716b63', lambda x, y, z, n: .2 + n[:, 2], soft=.2), shade=.2), bone=b), both=True)


def build():
    m = Mon('trainbeetle', gait='crawl', heaviness=1.42, energy=.75, plant=True, habit='look', attack_style='lunge', stride_scale=.55)
    m.bone('body', None, (0, .28, .36), (0, -.16, .42))
    m.bone('head', 'body', (0, -.25, .47), (0, -.40, .58))
    fc = front_clay(); head(m, fc); horn(m); front_shell(m, fc); shell(m); belly(m); legs(m)
    wrap_up(m, {'head': 1.25, 'shell': 1.05, 'front': .9, 'belly': 1.15, 'leg*': .75, 'spike*': .5, 'spur*': .5, 'rim*': .8, 'horn': .9, 'barb': .5}, flat=True)

    sink_rim([p for p in m.parts if p.name.startswith('eye.')], .0038); sink_rim([p for p in m.parts if p.name == 'mouth'], .0012)    # 贴片最外一圈按进肉里，从侧后方看不到反面

    def kneel(P, u):                           # 六条腿往外撑开，整个身子沉下去让人上来，停在最低
        q = ss(u / .92); dn = .078 * q
        for k, pts in LEGS.items():
            a, ft = np.asarray(pts[0], float), np.asarray(pts[2], float); out, up = math.hypot(*(ft[:2] - a[:2])), a[2] - ft[2] + .03; L = math.hypot(out, up)
            turn = math.degrees(math.acos((up - dn) / L) - math.acos(up / L)); ax = unit(np.cross((0, 0, -1), (ft[0] - a[0], ft[1] - a[1], 0)))
            for s_, side in ((1, 'l'), (-1, 'r')):
                P(f'leg.{k}{side}', R((float(ax[0]), float(ax[1] * s_), 0.), turn), loc=(0, 0, -dn))
        P('body', loc=(0, 0, -dn)); P('head', R(X, -5 * q))

    def calm(cw):
        look_around(cw, 12, 2)
        if cw.name in ('walk', 'run'): swing(cw, [f'leg.{k}{s_}' for k in 'fmb' for s_ in 'lr'], .6)
    return ride_clips(m, {'kneel': (24, False, [1, 5, 9, 13, 17, 20, 23, 25], kneel)}, fix=calm)
