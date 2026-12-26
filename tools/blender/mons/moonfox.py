# 月光狐：一圈厚鬃毛围着整张淡蓝的脸，额头垂下一撮尖刘海；格子围巾是一块叠过的布，大毛尾巴往旁边甩成 S 形
import math
from kit import *
from mons._mane38 import Mane
from mons._rw1_locks import Locks, streaks, flame
from mons._mon35 import eye_art, own_eyes
from mons._mon38 import mend, trim_decals, unfold

FUR, DEEP, SHADE, TOP = '#bba3dd', '#9079b9', '#977fc2', '#c9b0e6'
ICE, MILK, INK = '#a3c1e8', '#d0e4f7', '#3e2a35'
GOLD, SAND, PLUM, STAR = '#ffd863', '#d9a94f', '#8356b0', '#8b5fb8'
TAIL = [(.010, .330, .372), (.080, .440, .385), (.160, .510, .455), (.178, .525, .570), (.116, .510, .690),
        (.068, .495, .790), (.070, .500, .860), (.110, .522, .920), (.165, .545, .955)]


def mane(m):
    """套在脸外面的一圈厚毛领：前沿和脸颊齐平、下巴下面压着围巾；外缘一圈大毛尖往后往下顺；后脑勺平顺，几缕大的往后披"""
    CZ, RX, RZ = .660, .186, .150
    c = Clay(k=.022)
    at = lambda deg: np.array((math.sin(math.radians(deg)), 0., math.cos(math.radians(deg))))

    def loop(deg):                                                     # 毛领中线上的一点和粗细：脸颊处薄、下巴下面厚
        y = np.interp(deg, [0, 45, 90, 130, 180], [-.222, -.228, -.250, -.312, -.384])
        r = np.interp(deg, [0, 45, 90, 130, 180], [.046, .042, .042, .046, .040])
        d = at(deg)
        return np.array((d[0] * RX, y, CZ + d[2] * RZ * (1 - .10 * max(-d[2], 0)))), float(r)
    degs = (0, 30, 60, 90, 120, 150, 180)
    pts, rr = zip(*[loop(g) for g in degs])
    c.tube([tuple(p) for p in pts], r=list(rr), bone='head', both=True, k=.022, crease=.0, name='collar', samples=22)
    back = [(.0, -.232, .815), (.120, -.240, .772), (.158, -.244, .668), (.122, -.264, .576), (.0, -.300, .545)]
    c.tube(back, r=[.058, .064, .068, .064, .055], bone='head', both=True, k=.030, crease=.0, name='thick')
    c.ell((0, -.195, .668), (.190, .120, .166), bone='head', k=.045, name='nape')
    tips = []

    def tuft(name, pts, r, both=True, k=.014):
        c.tube(pts, r=r, bone='head', both=both, k=k, crease=.0, name=name)
        for sd in ((1, -1) if both else (1,)):
            tips.append((tuple(np.array(pts[-1]) * (sd, 1, 1)), tuple(np.array(pts[-2]) * (sd, 1, 1))))
    # 外缘的大毛尖：根宽、尖微弯，顺着往后往下；长短错开
    for i, (deg, ln, wd) in enumerate(((40, .074, .040), (58, .098, .046), (74, .078, .042), (98, .102, .046), (121, .080, .042), (143, .096, .044))):
        o, r = loop(deg); d = at(deg)
        p0 = o + d * r * .10
        p1 = o + d * (r + ln * .42) + (0, .016, -.006)
        p2 = o + d * (r + ln * .80) + (0, .048, -.036)
        tuft('a%d' % i, [tuple(p0), tuple(p1), tuple(p2)], [wd, wd * .66, .003])
    # 下巴下面压在围巾上的那一层
    tuft('c0', [(0, -.385, .545), (0, -.420, .515), (0, -.432, .468)], [.040, .030, .003], False)
    tuft('c1', [(.058, -.376, .545), (.092, -.408, .520), (.108, -.418, .478)], [.040, .030, .003])
    tuft('c2', [(.116, -.335, .548), (.166, -.350, .528), (.204, -.338, .482)], [.042, .030, .003])
    # 后面：几缕大的往后披
    tuft('b0', [(0, -.200, .775), (0, -.105, .800), (0, -.030, .755)], [.084, .056, .003], False, .024)
    tuft('b1', [(.095, -.200, .715), (.150, -.105, .700), (.166, -.028, .642)], [.078, .052, .003], True, .024)
    tuft('b2', [(.085, -.205, .605), (.125, -.120, .562), (.130, -.050, .494)], [.074, .050, .003], True, .024)
    tuft('b3', [(0, -.180, .640), (0, -.085, .610), (0, -.030, .530)], [.084, .056, .003], False, .024)
    # 头顶那一撮往前搭
    tuft('k0', [(.000, -.272, .822), (-.012, -.372, .878), (-.044, -.448, .852), (-.070, -.468, .778)], [.044, .032, .016, .002], False, .022)
    tuft('k1', [(.030, -.268, .830), (.066, -.350, .882), (.078, -.414, .874), (.064, -.446, .828)], [.034, .028, .016, .002], False, .018)
    lk = [q for q in c.prims if q.name[0] in 'abck' and len(q.name) <= 4]
    deep = rgb(DEEP)

    def tones(ctx, cur):
        P = np.asarray(ctx.pos, np.float32)
        x, y, z = P.T.astype(float)
        D = np.stack([q.eval_fn(P) for q in lk]); o = np.sort(D, 0); d0, d1 = o[0], o[1]
        cur = cur + (rgb('#8f6fba') - cur) * .24                                                             # 鬃毛比身上紫一点
        cur = cur + (rgb(TOP) - cur) * (smoothstep(.77, .87, z) * .6)[:, None]
        ang = np.arctan2(x, z - CZ) / (2 * np.pi)
        q = np.hypot(x / RX, (z - CZ) / RZ)
        front = 1 - smoothstep(-.250, -.215, y)
        e = 1.14 + .15 * flame(ang * 9 + .3)                                                                # 环面上一道深一档的尖齿弧，分出里外两层
        band = aa_mask((e - q) * .17, .0025) * (1 - smoothstep(.10, .22, q - e)) * front
        cur = cur + (rgb('#7655a8') - cur) * (band * .65)[:, None]
        for y0, n, ph in ((-.170, 7, .5), (-.085, 5, 0.)):                                                  # 后脑勺两道
            e = y0 + .050 * flame(ang * n + ph)
            band = aa_mask(e - y, .003) * (1 - smoothstep(.008, .040, y - e))
            cur = cur + (rgb('#7655a8') - cur) * (band * .5)[:, None]
        cur = cur + (deep - cur) * (smoothstep(.56, .50, z) * .45)[:, None]
        t = np.min(np.stack([np.linalg.norm(P - np.array(t_, np.float32), axis=1) for t_, _ in tips]), 0)
        cur = cur + (rgb(TOP) - cur) * (1 - smoothstep(.022, .065, t))[:, None] * .6
        line = (1 - smoothstep(.004, .010, d1 - d0)) * (1 - smoothstep(.006, .016, d0)) * (1 - smoothstep(.070, .130, t))
        return (cur + (rgb('#6d519c') - cur) * (line * .55)[:, None]).astype(np.float32)
    q = c.build('mane', Skin(FUR, tones, shade=.24), tris=1460, voxel=.008, face=False)
    v = np.array(q.v, float)
    for t_, b_ in tips:                                              # 减面以后尖是钝的：最末一小截拉尖
        t_, b_ = np.array(t_), np.array(b_)
        d = unit(t_ - b_); e = v - t_; h = e @ d; lat = e - h[:, None] * d
        near = (h > -.055) & (h < .02) & (np.linalg.norm(lat, axis=1) < .030)
        k = np.clip((h + .055) / .045, 0, 1) * near
        v += -lat * (k * .7)[:, None] + d * (k ** 2 * .012)[:, None]
    q.v = v
    q.line = .85
    m.add(q)


def tail_tufts(m, paint):
    """尾巴边上窜出来的几个火苗尖，顶上一个弯过去的大尖"""
    L = Locks((.075, .50, .66), (.09, .09, .22), bone='tail1')
    V = lambda *p: p
    L.lock('u0', V((.130, .500, .470), (.240, .535, .500), (.288, .552, .588)), [.130, .096, .002], thick=.50, sides=5, rings=5)
    L.lock('u1', V((.125, .510, .590), (.230, .540, .645), (.266, .560, .762)), [.130, .094, .002], thick=.50, sides=5, rings=5)
    L.lock('v0', V((.055, .515, .430), (.052, .625, .450), (.070, .672, .525)), [.064, .046, .002], thick=.55, sides=5, rings=5)
    L.bone = 'tail2'
    L.lock('u2', V((.030, .480, .720), (-.075, .475, .795), (-.066, .478, .905)), [.116, .084, .002], thick=.50, sides=5, rings=5)
    L.lock('tip', V((.062, .500, .810), (.095, .520, .935), (.190, .555, .995), (.300, .595, .975), (.345, .615, .905)), [.104, .112, .090, .056, .002], thick=.62, sides=6, rings=8)
    p = L.k.part('tailtip', Skin(FUR, paint, L.k.contact('#8a70b4', SHADE, w=.0024, far=.015, amt=.25), shade=.30), margin=.02)
    m.add(p)


def scarf(m, body):
    """一条叠过的格子布，贴着脖子前面，正中垂成一个尖；后半圈藏在鬃毛里"""
    A = np.radians(np.linspace(-104, 104, 19)); d = np.abs(np.degrees(A))
    top = np.interp(d, [0, 25, 55, 80, 104], [.468, .492, .520, .540, .550])
    bot = np.interp(d, [0, 25, 55, 80, 104], [.384, .428, .466, .490, .505])
    G = []
    for v in np.linspace(0, 1, 4):
        z = top + (bot - top) * v
        P = np.stack([.30 * np.sin(A), -.235 - .34 * np.cos(A), z], 1)
        S, N = body.project(P, steps=12); S = np.asarray(S, float); N = unit(np.asarray(N, float))
        S[:, 2] = z
        G.append(S + N * ((.020 + .010 * np.sin(v * np.pi)) - .045 * smoothstep(62, 104, d))[:, None])
    from kit.soft import cloth_sheet

    def check(ctx, cur):
        v, u = ctx.uv[:, 0], ctx.uv[:, 1]
        t = aa_mask(np.sin(v * 2 * np.pi + .001) * np.sin(u * 11 * np.pi), .10)[:, None]
        return rgb(PLUM) * (1 - t) + rgb(GOLD) * t
    m.add(cloth_sheet('scarf', Skin(PLUM, check), np.array(G), th=.020, bone='spine2', out=(0, -.235)))
    e = Puff([(-.044, -.030), (.046, -.030), (.052, .130, 1), (-.044, .152, 1)], at=(.108, -.402, .448), dir=(.13, -.05, -1),
             face=(.42, -1, .06), thick=.024, rim=.008, bend=6, size=.86)

    def sq(ctx, cur):
        x, y, _ = e.local(ctx.pos)
        t = aa_mask(np.sin((x - .002) * 66) * np.sin((y - .010) * 66), .10)[:, None]
        return rgb(PLUM) * (1 - t) + rgb(GOLD) * t
    m.add(e.part('end', Skin(PLUM, sq), bone='spine2', tris=90))


def build():
    m = Mon('moonfox', gait='quad', plant=True, habit='tail_wag', energy=.92, ear_soft=.66, tail_wag=.60)
    quad_rig(m, hip=(0, .235, .330), chest=(0, -.18, .360), top=(0, -.27, .900), legs=(.170, -.225, .275, .285),
             tail=[TAIL[0], TAIL[3], TAIL[-1]])
    c = Clay(k=.040)
    c.tube([(0, .245, .312), (0, .055, .356), (0, -.170, .342)], r=[.140, .098, .150], ry=[.140, .092, .150], bones=['body', 'spine2'], name='torso')
    c.ell((0, -.262, .352), (.142, .160, .156), bone='spine2', name='chest')
    c.tube([(0, -.225, .400), (0, -.275, .560)], r=[.130, .120], bone='spine2', name='neck')
    PF, PB = (.077, .098, .059), (.074, .094, .056)
    # 大腿和肩膀是单独鼓出来的一块，往下收成细腿
    c.ell((.132, .252, .292), (.094, .128, .150), bone='leg.bl', both=True, k=.022, name='thigh.bl', crease=.010)
    c.tube([(.136, .240, .235), (.160, .328, .185), (.166, .354, .130), (.166, .334, .055)], r=[.090, .068, .059, .060],
           bone='leg.bl', both=True, k=.018, name='leg.bl')
    pb = (.167, .302, .050); c.ell(pb, PB, bone='leg.bl', both=True, k=.014, name='paw.bl')
    c.ell((.120, -.215, .345), (.074, .102, .142), bone='leg.fl', both=True, k=.026, name='shoulder.fl')
    c.tube([(.132, -.205, .300), (.158, -.220, .200), (.166, -.235, .110), (.168, -.240, .055)], r=[.086, .070, .062, .063],
           bone='leg.fl', both=True, k=.018, name='leg.fl')
    pf = (.170, -.274, .053); c.ell(pf, PF, bone='leg.fl', both=True, k=.014, name='paw.fl')
    lock(c, [(.0, -.335, .290), (.006, -.352, .240), (.004, -.330, .205)], .055, bone='spine2', tip=.006, k=.016, name='bibtip')
    lock(c, [(.060, -.325, .290), (.082, -.338, .250), (.090, -.312, .222)], .042, bone='spine2', both=True, tip=.006, k=.014, name='bib1.L')
    legs = [c.prim_id(n + s) for n in ('leg', 'paw') for s in ('.fl', '.fr', '.bl', '.br')]
    trunk = [c.prim_id(n) for n in ('torso', 'chest')]
    front = [c.prim_id(n) for n in ('chest', 'neck', 'torso', 'bibtip', 'bib1.L', 'bib1.R')]

    def coat(ctx, cur):
        x, y, z = ctx.pos.T.astype(float); ax = np.abs(x); leg = np.isin(ctx.prim, legs)
        q = np.mod(ax * 15. + .5, 1); saw = .022 * np.where(q < .7, q / .7, (1 - q) / .3)
        d = np.maximum(np.maximum(z - .218, y - .16), np.where(leg, .02, -1))                               # 肚子底下的影子
        cur = cur + (rgb(SHADE) - cur) * aa_mask(d, .004)[:, None] * .8
        for o, r in (((.132, .252, .292), (.094, .128, .150)), ((.120, -.215, .345), (.074, .102, .142))):           # 大腿、肩膀后沿一道深一点的弧线，两块肌肉才分得开
            e = (np.linalg.norm((np.stack([ax, y, z], 1) - o) / r, axis=1) - 1) * min(r)
            on = np.isin(ctx.prim, trunk + [c.prim_id('thigh.bl'), c.prim_id('thigh.br')]) * (y > -.24) * smoothstep(o[2] - .06, o[2] + .02, z)
            cur = cur + (rgb(DEEP) - cur) * (smoothstep(.0165, .0110, e) * on * .85)[:, None]
        w = .128 - .55 * np.maximum(.30 - z, 0) + saw                                                       # 胸口一大片淡蓝，边上是毛尖
        d = np.maximum(np.maximum(ax - w, y + .255), np.where(np.isin(ctx.prim, front), -1, .02))
        cur = cur + (rgb(MILK) - cur) * aa_mask(d, .003)[:, None]
        d2 = np.maximum(d, z - .238 - saw)
        return cur + (rgb('#a9c0e0') - cur) * aa_mask(d2, .003)[:, None] * .8
    skin = Skin(FUR, coat, star(STAR, (0, -.415, .330), size=.058, inner=.52),  strokes(INK, paw_toes(pf, PF) + paw_toes(pb, PB), w=.0058))
    body = m.add(c.build('body', skin, tris=880, voxel=.0095, face=False))

    # 头：比鬃毛圈小一圈，脸颊两边各两个毛尖，嘴筒只往前顶一点
    h = Clay(k=.030)
    h.ell((0, -.335, .682), (.160, .118, .110), bone='head', name='head')
    h.ell((0, -.352, .618), (.150, .112, .088), bone='head', name='cheek')
    h.ell((0, -.435, .605), (.080, .072, .062), bone='head', k=.036, name='muzzle')
    h.ell((0, -.402, .556), (.078, .068, .036), bone='head', k=.036, name='jaw')
    for i, (z, zt, o, r) in enumerate(((.678, .664, .206, .040), (.632, .604, .198, .038), (.590, .556, .160, .034))):
        lock(h, [(.118, -.372, z), (.162, -.366, (z + zt) / 2 + .004), (o, -.350, zt)], r, bone='head', both=True, tip=.004, k=.014, name=f'fur{i}.L')

    def cheeks(ctx, cur):
        x, y, z = ctx.pos.T.astype(float); ax = np.abs(x)
        eye = np.hypot((ax - .090) / .062, (z - .700) / .064) - 1                       # 眼睛外面一圈更淡
        low = z - .642 - .20 * np.maximum(ax - .05, 0) + .012 * np.cos(ax * 60)             # 下半张脸
        cur = cur + (rgb(MILK) - cur) * np.maximum(aa_mask(eye * .06, .004), aa_mask(low, .004))[:, None]
        d = np.maximum(z - .548 + .10 * ax, -(y + .47))                                    # 下巴底下的影子
        return cur + (rgb('#a9bfe0') - cur) * aa_mask(d, .004)[:, None] * .7
    head = m.add(h.build('head', Skin(ICE, cheeks), tris=440, voxel=.009, face=False))
    m.parts.remove(head); m.parts.insert(0, head)
    face(m, head, style='bead', at=(0, -.45, .684), size=(.076, .060), gap=.074, iris='#745354', pupil=INK, rim=INK,
         mouth=None, cheek=None, brow=None, nose=None, skin_col=MILK)
    # 眼睛：眼皮压着一半，往鼻子斜；上面一道粗眼线从内眼角一直拉到外面
    own_eyes(m, head, (0, -.45, .684), .074, (.108, .086), up=.003, tilt=0, draw=lambda cv, sd: eye_art(
        cv, sd, .038, .032, sclera='#ffffff', ink=INK, iris='#5b4442', ir=(.0235, .0275), pupil='#2c1a1c', pr=(.014, .017), look=(-.004, -.001),
        low='#a0776a', rim=.0052, lid=(.012, .30), hl=((-.14, .30, .34, .27),),
        lines=[([(-.040, .000), (-.022, .0075), (.004, .0145), (.030, .0215), (.047, .0235)], .0100, .40), ([(-.018, .032), (-.008, .036), (.004, .036)], .0034, .4)]))
    m.add(face_draw(head, (0, -.52, .628), [
        ('fill', [(-.027, .012), (0, .020), (.027, .012), (.014, -.010), (0, -.014), (-.014, -.010)], INK),
        ('oval', (-.002, .010, .016, .005), '#9873a6'),
        ('line', [(-.066, .006), (-.062, -.026), (-.040, -.042), (-.014, -.038), (.018, -.046), (.056, -.038), (.086, -.012)], .0070, INK),
        ('line', [(.076, -.009), (.088, -.011), (.098, -.017)], .0055, INK)], n=8, offset=.0052))
    mane(m)
    ear = Puff([(-.060, -.040), (-.056, .040), (-.026, .112), (.012, .166, 1), (.044, .108), (.060, .036), (.056, -.045)],
               at=(.126, -.318, .716), dir=(.20, .02, 1), size=1.05, face=(.30, -1, .05), thick=.060, rim=.014, cup=.24)
    m.bone('ear.L', 'head', ear.at(0, 0), ear.at(.010, .140), both=True)
    m.add(ear.part('ear.L', Skin(FUR, ear.fill(GOLD, [(-.034, -.010), (-.030, .044), (.008, .128, 1), (.030, .080), (.036, .010), (.020, -.020)], sides='front'),
                                 ear.fill(SAND, [(-.034, -.010), (-.030, .044), (.008, .128, 1), (-.012, .060), (-.016, .010)], sides='front')),
                   bone='ear.L', tris=104), both=True)
    scarf(m, c)

    # 肩膀后面、大腿后面几绺往后翘的毛尖，跟着身子走
    B = Mane(k=.03)
    B.ball((0, -.170, .345), (.152, .165, .150), name='b0'); B.ball((0, .235, .300), (.176, .130, .140), name='b1'); B.ball((0, .03, .318), (.134, .24, .132), name='b2')
    for P, w in (([(.120, -.130, .432), (.140, -.050, .468), (.150, .030, .486)], .040), ([(.140, -.130, .392), (.158, -.045, .400), (.170, .035, .392)], .040),
                 ([(.146, -.120, .345), (.158, -.050, .332), (.166, .010, .302)], .034)):
        B.leaf(P, w, .024, both=True, hug=.35, n=5, shade=.34, low=(0, 0, -1))
    tuft = B.parts('tuft', Skin(FUR), 60, [B.tones([None, DEEP], SHADE)], bone='spine2')[1]; m.add(tuft)

    # 尾巴：根细、中段最粗，S 形往上，尖往一边卷
    t = Clay(k=.030)
    t.tube(TAIL, r=[.038, .076, .122, .146, .140, .112, .074, .040, .004], samples=20, bones=['tail1', 'tail2'], name='tail')
    def brush(ctx, cur):
        x, y, z = ctx.pos.T.astype(float); a = np.arctan2(y - .500, x - .09)
        ph = a / (2 * np.pi)
        f1 = flame(ph * 6 + .15 + .9 * z); f2 = flame(ph * 4 + .6 - 1.3 * z)
        cur = cur + (rgb('#cda5c8') - cur) * (smoothstep(.50, .70, z) * .85)[:, None]                       # 往上慢慢变暖
        cur = cur + (rgb(DEEP) - cur) * (1 - smoothstep(.40, .50, z))[:, None] * .7
        edge = .700 - .165 * f1 - .035 * f2                                                                  # 黄往下窜成一条条火苗
        m1 = aa_mask(edge - z, .004)[:, None]
        cur = cur * (1 - m1) + rgb(GOLD) * m1
        s = np.maximum(edge + .10 + .06 * f2 - z, -(x - .125 - .38 * np.maximum(.90 - z, 0)))                # 卷进去那一边的影子，也是火苗边
        return cur + (rgb(SAND) - cur) * aa_mask(s, .004)[:, None] * .7
    m.add(t.build('tail', Skin(FUR, brush), tris=350, voxel=.010, face=False))
    tail_tufts(m, brush)
    tex_dense(m, {'ear*': .8, 'tail': .62, 'mane': .7, 'scarf': 1.0, 'end': .9, 'head': 1.15, 'body': .9})
    trim_decals(m)
    unfold(m)
    mend(m)

    def glance(cw):
        # 画里脸比身子多转过去一点：待机开头往那边看一眼
        if cw.name != 'idle': return
        for f in range(1, cw.span + 2):
            k = float(smoothstep(4, 13, f) * (1 - smoothstep(34, 46, f)))
            if k > 0: add_turn(cw, 'head', f, (0, 0, 1), -10 * k)
    return clip_tweak(m, glance)
