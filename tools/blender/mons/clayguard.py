# 陶俑卫士：两条腿站着的小陶俑，头顶三节盔脊（中间米杏色一块、下端收成尖压在脑门上，两边各一块砖红的往外歪），
# 横着耷拉、往后斜的叶子耳，米色脸中间一道褐色鼻梁、盔脊下面两道深色短纹，脖子上一条深褐色软围巾、胸前兜成尖角，
# 米色圆肚皮往前鼓，胳膊和腿上有深色虎纹，背后一撮米色尖的胖尾巴，深色的小蹄爪
import math

import numpy as np
from kit import *
from kit.base import rgb, smoothstep
from kit.motion import add_turn
from mons._mon35 import eye_art, own_eyes
from mons._mon35b import hoof_band, nrm_out, swing
from mons._mon68 import arc_slab, arm_bands, blob, tube_part, warm_under
from mons._mon68b import cloth_ring, lens_flap, shut_eyes, tuck_rim

CLAY, CLAY_D, STRIPE, CREAM = '#9c7b71', '#806057', '#624842', '#f1e4de'
HOOF, INK = '#684b43', '#2c1b14'
SC, SC_D, SC_L = '#664a40', '#46312b', '#7d5c50'
HC = (0, -.045, .730)


def build():
    m = Mon('clayguard', gait='biped', heaviness=1.15, energy=1.0, plant=True, attack_style='swipe', ear_soft=.8, habit='look', arms_wide=True)
    m.bone('body', None, (0, 0, .22), (0, 0, .56))
    m.bone('head', 'body', (0, -.01, .56), (0, -.03, .90))
    m.bone('leg.L', None, (.100, 0, .27), (.122, -.010, 0), both=True)
    m.bone('arm.L', 'body', (.108, 0, .50), (.235, -.050, .31), both=True)
    m.bone('tail1', 'body', (-.03, .08, .27), (-.27, .09, .33))

    c = Clay(k=.04)
    c.bean([(.155, 0, 0, -.02), (.205, .115, .114, -.036), (.285, .149, .146, -.048), (.360, .143, .144, -.048), (.450, .126, .120, -.032),
            (.530, .112, .102, -.016), (.590, 0, 0, -.012)], bones=['body'], name='torso')
    belly = smooth_poly([(0, .206), (.060, .216), (.104, .262), (.126, .335), (.112, .425), (.082, .520), (0, .55)], sym=True)
    flank = [on_skin(c, [(.30, y0, z), (.25, y0 - .06, z - .012), (.17, y0 - .16, z - .03)], steps=8) for y0, z in ((.06, .42), (.07, .35))]
    skin = Skin(CLAY,
                patch(CREAM, shape='front', c=(0, -.10, 0), poly=belly, depth=.13, back_cut=.05),
                tiger_stripes(STRIPE, flank, width=.018),
                warm_under(CREAM, '#efd3be', hi=.2))
    m.add(c.build('body', skin, tris=540, face=False))

    # 腿：鼓鼓的大腿收到细脚踝，脚往前
    leg_pts = [(.098, .004, .272), (.128, .000, .190), (.112, .022, .100), (.118, .006, .045)]
    g = Clay(k=.028)
    g.tube(leg_pts, r=[.076, .069, .042, .042], bone='leg.L', name='leg')
    g.ell((.120, -.030, .034), (.056, .080, .036), bone='leg.L', k=.02, name='foot')
    lsk = Skin(CLAY, arm_bands(STRIPE, leg_pts, [.10, .27, .44], w=.013, side=(1, -.4, 0), span=.55),
               hoof_band(HOOF, .056, [g.prim_id('foot'), g.prim_id('leg')], dip=.012),
               strokes(INK, [[(.120, -.125, .056), (.120, -.120, .008)]], w=.0065, depth=.08, both=False))
    lg = g.build('leg.L', lsk, tris=240, face=False, sym=False, voxel=.008)
    m.add(lg, both=True)

    # 胳膊：肩膀往外下垂，手贴着大腿外侧；手上三根分开的深色圆指甲
    def arm(sd, pts, hand, claws, name):
        b = Clay(k=.022)
        b.tube(pts, r=[.052, .053, .047, .039], bone=name, name='arm')
        b.ell(hand, (.044, .040, .034), bone=name, name='hand')
        sk = Skin(CLAY, arm_bands(STRIPE, pts, [.22, .42, .62, .82], w=.012, side=(sd, -.3, .3), span=.6))
        m.add(b.build(name, sk, tris=230, face=False, sym=False, voxel=.007))
        for i, (p, q) in enumerate(claws):
            p, q = np.asarray(p, float), np.asarray(q, float)
            m.add(tube_part(f'{name}.claw{i}', [tuple(p), tuple(p * .45 + q * .55), tuple(q)], [.0205, .0200, .0105], Skin(HOOF), name, seg=6, n=3))
    lp = [(.100, .002, .508), (.166, -.002, .432), (.208, -.024, .364), (.220, -.050, .322)]
    H = np.array([.222, -.060, .306])
    arm(1, lp, tuple(H), [(H + (dx, -.016 - .008 * (i == 1), -.014), H + (dx * .92, -.034 - .008 * (i == 1), -.050))
                          for i, dx in enumerate((-.0345, .001, .0365))], 'arm.L')
    # 右胳膊和原画一样：肘往外，小臂往前收，爪子搭在大腿上面，离肚皮留一道空
    rp = [(-.104, .002, .508), (-.180, -.010, .438), (-.200, -.070, .380), (-.164, -.142, .346)]
    H = np.array([-.148, -.170, .336])
    arm(-1, rp, tuple(H), [(H + (dx, -.020, dz), H + (dx * .95 + .012, -.056, dz - .032))
                           for dx, dz in ((-.0350, -.012), (-.001, -.018), (.0335, -.010))], 'arm.R')

    # 头：脑门往前鼓，嘴筒往前伸
    h = Clay(k=.038)
    h.ell(HC, (.158, .146, .152), bone='head', name='skull')
    h.ell((0, -.098, .800), (.116, .094, .080), bone='head', k=.05, name='brow')
    h.ell((0, -.062, .862), (.112, .124, .076), bone='head', k=.03, name='crown')
    h.ell((.064, -.092, .678), (.104, .096, .080), bone='head', both=True, k=.04, name='cheek.L')
    h.ell((0, -.176, .668), (.080, .082, .058), bone='head', k=.03, name='muzzle')
    h.ell((0, -.246, .6955), (.026, .014, .0135), bone='head', k=.006, name='nose')             # 鼻头真的鼓出来，侧面也看得见
    mask = smooth_poly([(0, .560), (.085, .570), (.150, .615), (.176, .680), (.146, .738), (.134, .778), (.112, .808), (.086, .814),
                        (.060, .798), (.043, .762), (.030, .715), (0, .702)], sym=True)
    brow = [on_skin(h, [(.082, -.3, .880), (.060, -.3, .838), (.029, -.3, .796)], steps=8)]
    hk = Skin(CLAY,
              patch(CREAM, shape='front', c=(0, 0, 0), poly=mask, depth=.60, back_cut=.05),
              blob(CREAM, [(.118, -.142, .660, .078), (-.118, -.142, .660, .078)]),          # 腮帮子侧面收成一道弧
              tiger_stripes(STRIPE, brow, width=.0135),
              prim_color([h.prim_id('nose')], '#6d4d41'),
              warm_under(CREAM, '#efd3be', hi=.2))
    head = m.add(h.build('head', hk, tris=720, face=False))
    m.parts.remove(head); m.parts.insert(0, head)

    EY, GAP = (0, -.18, .750), .084
    face(m, head, style='bead', at=EY, size=(.064, .078), gap=GAP, iris='#7a5142', pupil=INK, rim=INK,
         mouth=None, cheek=None, brow=None, nose=None, skin_col=CREAM)
    own_eyes(m, head, EY, GAP, (.090, .110), offset=.0050, draw=lambda cv, sd: eye_art(
        cv, sd, .0290, .0380, ink=INK, iris='#64443a', ir=(.0232, .0325), pupil='#241410', pr=(.0155, .0220), look=(-.003, -.001),
        low='#96705f', rim=.0058, hl=((-.28, .40, .33, .28), (.42, -.38, .14, .12))))
    tuck_rim(m)
    shut_eyes(m, head, EY, GAP, (.044, .053), ink=INK, skin_col=CREAM)
    m.add(face_draw(head, (0, -.27, .672), [
        ('fill', [(-.031, .034), (-.014, .042), (.014, .042), (.031, .034), (.016, .014), (0, .007), (-.016, .014)], '#6d4d41'),
        ('line', [(-.031, .034), (-.014, .043), (.014, .043), (.031, .034), (.015, .013), (0, .007), (-.015, .013), (-.031, .034)], .0042, INK),
        ('line', [(0, .006), (0, -.015)], .0050, INK),
        ('line', [(-.058, -.002), (-.043, -.018), (-.019, -.026), (0, -.015), (.019, -.026), (.043, -.018), (.058, -.002)], .0066, INK, .3)],
        n=9, offset=.0033))

    # 耳朵：盔脊下面横着伸出去、往下耷、往后斜的一片厚叶子
    ear = [(.106, -.050, .802), (.162, -.026, .802), (.212, .010, .783), (.250, .046, .750)]
    m.bone('ear.L', 'head', ear[0], ear[3], both=True)
    ek = Skin(CLAY, patch(CLAY_D, shape='front', c=(.19, 0, .790), poly=smooth_poly(
        [(-.045, -.022), (-.010, -.036), (.050, -.040), (.020, -.014), (-.020, -.004)]), depth=.5, back_cut=.1))
    m.add(lens_flap('ear.L', ear, [.032, .042, .037, .010], [.020, .020, .016, .009],
                    [(.35, -.93, .20), (.40, -.90, .25), (.45, -.85, .30), (.45, -.85, .30)], ek, 'ear.L', seg=8, n=8), both=True)

    # 盔脊：中间一块从脑门翻到后脑勺，前面收成一个尖压在脑门上；两边两块短的往外歪，像扇子
    lite = lambda hi, z0: gradient(hi, axis=(0, 0, 1), lo=z0, hi=z0 + .035)
    pts = [(0, -.186, .850), (0, -.190, .890), (0, -.166, .938), (0, -.105, .969), (0, -.030, .964), (0, .036, .922), (0, .068, .866)]
    m.add(nrm_out(arc_slab('crest0', pts, [.003, .034, .062, .063, .060, .055, .040], [.007, .022, .028, .031, .031, .029, .022],
                           Skin('#d3a98d', lite('#e8c6ab', .945), gradient('#b98f77', axis=(0, 0, -1), lo=-.89, hi=-.85)),
                           'head', n=11, seg=10, power=.55)))
    pts = [(.080, -.166, .866), (.084, -.142, .904), (.085, -.106, .917), (.084, -.070, .907), (.081, -.046, .882)]
    m.add(nrm_out(arc_slab('crest.L', pts, [.034, .040, .041, .040, .034], [.022, .028, .030, .028, .022],
                           Skin('#ab6b4c', lite('#c4835f', .925), gradient('#86503a', axis=(0, 0, -1), lo=-.885, hi=-.855)),
                           'head', up=(.89, 0, -.46), n=6, seg=10, power=.5)), both=True)

    # 围巾：一整块软布，后面高，两边搭在肩上，前面从两边斜着落成一个尖角，几道斜褶子
    ang = lambda a: abs((a + math.pi) % (2 * math.pi) - math.pi)
    BD = ([0, 14, 40, 70, 110, 180], [.466, .478, .516, .542, .544, .536])
    top = lambda a: .616 - .018 * math.cos(a)
    bot = lambda a: float(np.interp(math.degrees(ang(a)), *BD))
    rad = lambda a, s: (.137 + .020 * s, .128 + .014 * s - .012 * s * s * (math.degrees(ang(a)) < 20))
    fold = lambda a, s: .0085 * math.cos(2 * math.pi * (s * 1.15 + .30 * ang(a)))
    cy = -.036
    at = lambda a, s: (rad(a, s)[0] * math.sin(a), cy - rad(a, s)[1] * math.cos(a), top(a) + (bot(a) - top(a)) * s)
    ln = [[at(1.15, .28), at(.70, .40), at(.22, .66)], [at(1.35, .62), at(.90, .70), at(.42, .88)], [at(-1.25, .22), at(-.75, .30), at(-.25, .40)],
          [at(-1.10, .60), at(-.65, .68), at(-.16, .84)]]
    bk = [[at(math.pi - .9, .35), at(math.pi - .2, .50), at(math.pi + .7, .42)], [at(math.pi - .5, .76), at(math.pi + .3, .70), at(math.pi + 1., .74)]]

    def edge(ctx, cur):                                        # 上沿亮一点、下沿深一点
        a = np.arctan2(ctx.pos[:, 0], -(ctx.pos[:, 1] - cy)); d = np.degrees(np.abs(a))
        t = .616 - .018 * np.cos(a); b = np.interp(d, *BD)
        s = (t - ctx.pos[:, 2]) / (t - b)
        k, q = smoothstep(.80, .94, s)[:, None] * .7, smoothstep(.16, .04, s)[:, None] * .6
        cur = cur + (rgb(SC_D) - cur) * k
        return cur + (rgb(SC_L) - cur) * q
    m.add(cloth_ring('scarf', (0, cy), top, bot, rad, Skin(SC, edge, strokes(SC_D, ln, w=.0060, both=False, depth=.05),
                                                           strokes(SC_D, bk, w=.0060, dir=(0, 1, 0), both=False, depth=.05)),
                     lambda z: {'body': 1.}, nA=26, rows=6, thick=.024, fold=fold))

    # 尾巴：右后边一撮胖胖的毛，往上翘，三个尖，尖是米色的
    zig = lambda ctx, cur: cur + (rgb(CREAM) - cur) * smoothstep(-.003, .003, ctx.pos[:, 2] - .298 - .022 * np.abs(
        np.mod(ctx.pos[:, 0] * 17 + ctx.pos[:, 1] * 9, 1.) - .5) * 2)[:, None]
    tk = Clay(k=.012)
    tk.tube([(-.050, .084, .282), (-.124, .130, .262), (-.222, .122, .276), (-.296, .088, .318), (-.336, .058, .380)],
            r=[.046, .060, .062, .038, .004], bone='tail1', name='t0')
    lock(tk, [(-.224, .122, .276), (-.298, .102, .272), (-.362, .078, .296)], .044, bone='tail1', tip=.004, k=.010, name='t1')
    lock(tk, [(-.194, .132, .292), (-.226, .136, .334), (-.244, .130, .376)], .042, bone='tail1', tip=.004, k=.010, name='t2')
    m.add(tk.build('tail', Skin(CLAY, zig), tris=280, voxel=.0075, face=False, sym=False))

    def calm(cw):
        """打的时候身子别像木板一样往前倒：前倾收到一半，往前迈一步"""
        k = {'walk': 15., 'run': 15., 'attack': 19., 'hit': 6., 'faint': 6.}.get(cw.name)      # 右手搭在肚子前面：甩起来的时候往外张，爪子不陷进肚皮
        for f in sorted(cw._data.get('arm.R', {})) if k else ():
            add_turn(cw, 'arm.R', f, (0, 1, 0), k * (1 if cw.name in ('walk', 'run') else min(1., f / cw.span * 5)))
        if cw.name != 'attack':
            return
        swing(cw, ['body'], .55)
        n = cw.span
        for f in sorted(cw._data.get('body', {})):
            u = f / n
            k = float(smoothstep(.30, .46, np.float64(u)) * smoothstep(.92, .70, np.float64(u)))
            add_turn(cw, 'leg.L', f, (1, 0, 0), -20 * k)
            add_turn(cw, 'leg.R', f, (1, 0, 0), 12 * k)
    clip_tweak(m, calm)
    tex_dense(m, {'head': 1.2})
    return m
