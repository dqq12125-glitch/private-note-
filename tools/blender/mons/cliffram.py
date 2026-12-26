# 崖角羊：灰褐大公羊，一对又短又粗、贴着脑袋卷一圈的角，奶白的厚鬃毛从角后面一直围到胸前，额发往一边撩，咧嘴露牙笑，身上深色条纹，往上翘的蓬尾巴
from kit import *
from mons._mon34 import thin_decals
from mons._mon35 import card, eye_art, own_eyes
from mons._mon35b import bent_leg, hoof_band, mane_ring, ride, soft_nrm, swept, zig, unfold
from mons._mon35c import both_sides, ring_tips, sharpen

FUR, DARK, PALE, SHADE, HOOF, INK = '#a68276', '#825e57', '#f1e4dc', '#d2bcb3', '#533b35', '#36231c'
STRIPE, MARK, HORN, HORN_D = '#6b4a43', '#7a574f', '#7d5d52', '#4f362f'
TAIL = [(0, .325, .485), (.034, .430, .462), (.068, .502, .515), (.070, .505, .600), (.050, .448, .662)]


def build():
    m = Mon('cliffram', gait='quad', energy=.95, heaviness=1.25, plant=True, ear_soft=.6, tail_wag=.7,
            habit='ear_flick', attack_style='lunge')
    quad_rig(m, hip=(0, .22, .40), chest=(0, -.11, .43), neck=(0, -.19, .55), top=(0, -.24, .90),
             legs=(.160, -.130, .27, .33), tail=[TAIL[0], TAIL[2], TAIL[4]])
    c = Clay(k=.04)
    c.tube([(0, .245, .415), (0, .07, .418), (0, -.09, .435)], r=[.204, .219, .219], ry=[.165, .172, .185],
           bones=['body', 'spine2'], name='torso')
    c.ell((0, -.12, .44), (.210, .165, .20), bone='spine2', name='chest')
    c.ell((0, .03, .340), (.190, .26, .168), bone='body', name='belly')
    c.tube([(0, -.15, .48), (0, -.23, .62)], r=[.15, .14], bone='neck', name='neck')
    c.ell((0, -.278, .724), (.196, .154, .168), bone='head', name='head')
    c.ell((0, -.390, .634), (.122, .100, .090), bone='head', k=.035, name='muzzle')
    paw = (.066, .077, .054)
    pf = leg(c, (.142, -.135, .36), (.186, -.190, 0), r=(.098, .058), paw=paw, bone='leg.fl')
    pb = bent_leg(c, [(.132, .235, .355), (.164, .228, .245), (.178, .322, .160), (.176, .318, .051)], [.112, .094, .054, .055],
                  paw, 'leg.bl', 'leg.bl', k=.035, paw_at=(0, -.026))
    parts = lambda *n: [c.prim_id(x) for x in n]
    body_p = parts('torso', 'chest', 'belly')
    hooves = parts('paw.fl', 'paw.fr', 'paw.bl', 'paw.br')
    legs_p = parts('leg.fl', 'leg.fr', 'leg.bl', 'leg.br')
    head_p = parts('head', 'muzzle')

    def stripe(y, a0, a1, w, side, lean=-.045):              # 从背脊往两边绕下来，越往下越靠前、越细
        P = []
        for t in np.linspace(0, 1, 7):
            a = math.radians(a0 + (a1 - a0) * t)
            p, _ = c.surface((0, y + lean * t, .42), (side * math.sin(a), 0, math.cos(a)))
            P.append((float(p[0]), float(p[1]), float(p[2]), float(w * np.interp(t, [0, .25, .6, 1], [.6, 1, .75, .1]))))
        return P
    marks = [stripe(y, a, e, w, s) for s in (1, -1)
             for y, a, e, w in ((.045, 7, 92, .040), (.130, 7, 78, .038), (.215, 7, 96, .040), (.295, 9, 84, .034), (.350, 66, 104, .030))]
    # 脸是褐的：只有两只眼睛周围一圈、嘴筒和下巴是浅的；额头两道短短的深纹
    muz = smooth_poly([(0, .49), (.082, .510), (.126, .566), (.122, .624), (.090, .655), (.053, .675), (.026, .691), (.010, .678), (0, .673)], sym=True)
    front = dict(shape='front', c=(0, 0, 0), prim=head_p, depth=.62, back_cut=.05)
    rings = [patch(PALE, shape='front', c=(s * .100, 0, .738), r=(.064, .076), prim=head_p, depth=.62, back_cut=.05) for s in (1, -1)]
    fore = [[(s * .040, -.40, .866), (s * .043, -.42, .838), (s * .050, -.43, .800)] for s in (1, -1)]
    fore += [[(s * .082, -.36, .872), (s * .090, -.38, .850), (s * .102, -.39, .826)] for s in (1, -1)]
    toes = [[(s * x, y, .068), (s * x, y + d * .008, .034), (s * x, y, .0)] for x, y, d in
            ((pf[0], pf[1] - .073, -1), (pf[0], pf[1] + .073, 1), (pb[0], pb[1] - .073, -1), (pb[0], pb[1] + .073, 1)) for s in (1, -1)]
    chest = [(0, .175), (.030, .185, 1), (.045, .178), (.070, .205, 1), (.092, .215), (.105, .28), (.110, .36), (0, .42)]
    skin = Skin(FUR,
                patch(PALE, poly=muz, **front), *rings,
                strokes(MARK, fore, w=.0095, both=False, prim=head_p, depth=.09),
                patch(PALE, c=(0, .03, .20), r=(.150, .25, .062), prim=body_p),
                patch(PALE, shape='front', c=(0, 0, 0), poly=smooth_poly(chest, sym=True), prim=body_p, depth=.45, back_cut=.0),
                tiger_stripes(STRIPE, marks, width=.04, both=False),
                gradient(DARK, axis=(0, 0, -1), lo=-.27, hi=-.14, prim=legs_p),
                hoof_band(HOOF, .074, hooves + legs_p), strokes('#241511', toes, w=.009, both=False, prim=hooves, depth=.09))
    body = m.add(c.build('body', skin, tris=1180, face=False))

    # 厚鬃毛：从角后面、耳朵旁边一路围到胸前，几大绺顺着往下躺、尖压着尖，胸前收成一个宽宽的尖
    r_ = Clay(k=.026)
    CR, RR = (0, -.196, .580), (.288, .216, .254)
    r_.ell(CR, RR, bone='neck', name='core')
    r_.ell((0, -.110, .520), (.196, .120, .150), bone='neck', name='nape')       # 后颈底下垫一块，毛边贴着肩膀
    lo_ = [(0, .490, .270, .034, .100), (34, .500, .330, .052, .088), (66, .545, .372, .066, .088), (98, .580, .430, .066, .086),
           (130, .630, .500, .040, .080), (160, .665, .550, .014, .078)]
    up_ = [(52, .665, .505, .074, .074), (84, .710, .562, .092, .078), (116, .750, .630, .080, .074)]
    RU = (RR[0] + .008, RR[1] + .006, RR[2])
    mane_ring(r_, CR, RR, lo_, 'neck', 'lo', k=.010, sharp=.52)
    mane_ring(r_, CR, RU, up_, 'neck', 'up', k=.008, sharp=.50)
    for nm, pts, w, t in (('w.L', [(.114, -.165, .820), (.200, -.130, .850), (.290, -.095, .820), (.338, -.070, .764)], .060, .062),
                          ('x.L', [(.060, -.120, .840), (.130, -.060, .850), (.178, -.010, .800), (.196, .020, .738)], .064, .056),
                          ('y.L', [(.030, -.110, .820), (.058, -.036, .815), (.078, .000, .745), (.090, .018, .662)], .068, .052)):
        swept(r_, pts, w, t, 'neck', nm, k=.012, both=True)

    def almond(a0, z0, a1, z1, w=.019):                      # 鬃毛上一片片杏仁形的深色
        P = []
        for t in np.linspace(0, 1, 6):
            a, z = math.radians(a0 + (a1 - a0) * t), z0 + (z1 - z0) * t
            p, _ = r_.surface((0, -.190, z), (math.sin(a), -math.cos(a), 0))
            P.append(tuple(float(v) for v in p) + (float(w * math.sin(math.pi * (.10 + .80 * t)) ** .8),))
        return P
    leafs = [almond(40, .505, 27, .405, .021), almond(66, .640, 80, .470, .026), almond(94, .660, 104, .520, .024),
             almond(118, .600, 128, .490, .022), almond(148, .730, 152, .610, .020)]
    rk = Skin(PALE, zig('#d9c3ba', (0, -.190), .378, .080, 12, phase=.5, amt=.95, sag=.055), tiger_stripes(MARK, leafs, width=.02, both=True))
    ruff = r_.build('ruff', rk, tris=930, face=False, voxel=.0095)
    sharpen(ruff, ring_tips(CR, RR, lo_) + ring_tips(CR, RU, up_) + both_sides([
        ((.338, -.070, .764), (.290, -.095, .820)), ((.196, .020, .738), (.178, -.010, .800)), ((.090, .018, .662), (.078, .000, .745))]))
    m.add(soft_nrm(ruff, [((0, -.180, .580), (.27, .20, .28))], .36))

    # 额发：一大把从脑门往上、往一边撩的毛，底下几个尖垂到眉毛上面
    t_ = Clay(k=.018)
    t_.ell((.0, -.306, .902), (.082, .060, .050), bone='head', name='base')
    for nm, pts, w, t in (('u1', [(-.046, -.308, .905), (-.070, -.312, .950), (-.070, -.304, .990), (-.038, -.294, 1.030)], .040, .040),
                          ('u2', [(-.004, -.318, .920), (-.006, -.326, .985), (.024, -.312, 1.040), (.082, -.284, 1.080)], .060, .054),
                          ('u3', [(.040, -.322, .920), (.070, -.322, .970), (.108, -.300, 1.000), (.150, -.275, 1.012)], .046, .046),
                          ('u4', [(.008, -.285, .920), (.030, -.232, .970), (.062, -.190, .985), (.100, -.160, .975)], .050, .046),
                          ('p1', [(-.026, -.335, .905), (-.036, -.372, .894), (-.028, -.398, .872), (-.012, -.414, .838)], .042, .028),
                          ('p2', [(.034, -.334, .905), (.040, -.370, .898), (.054, -.388, .878), (.074, -.394, .852)], .038, .028)):
        swept(t_, pts, w, t, 'head', nm, up=(0, -1, .3) if nm[0] == 'u' else (1, 0, 0), k=.012, prof=(.85, 1., .95, .68, .34, .03))
    tone = lambda ctx, cur: cur + (rgb(SHADE) - cur) * (.75 * smoothstep(.02, -.30, ctx.nrm[:, 2]))[:, None]
    m.add(sharpen(t_.build('tuftf', Skin(PALE, tone), tris=270, face=False, voxel=.0075, sym=False), [
        ((-.038, -.294, 1.030), (-.070, -.304, .990)), ((.082, -.284, 1.080), (.024, -.312, 1.040)), ((.150, -.275, 1.012), (.108, -.300, 1.000)),
        ((.100, -.160, .975), (.062, -.190, .985)), ((-.012, -.414, .838), (-.028, -.398, .872)), ((.074, -.394, .852), (.054, -.388, .878))]))
    beard = Clay(k=.016)
    for nm, pts, r in (('q', [(0, -.420, .572), (0, -.450, .508), (.010, -.436, .430)], .046),
                       ('s', [(.040, -.405, .578), (.066, -.425, .523), (.088, -.412, .478)], .032),
                       ('u', [(-.040, -.405, .578), (-.066, -.425, .523), (-.088, -.412, .478)], .032)):
        lock(beard, pts, r, bone='head', k=.014, name=nm, tip=.004)
    m.add(beard.build('beard', Skin(PALE, gradient(SHADE, axis=(0, 0, -1), lo=-.492, hi=-.436)), tris=120, face=False, voxel=.007))

    face(m, body, style='bead', at=(0, -.42, .738), size=(.084, .098), gap=.100, iris='#8c695c', pupil='#2c1a16',
         rim=INK, mouth=None, cheek=None, nose=None, brow=None, skin_col=PALE)
    # 圆圆的和气眼睛：上眼皮一道粗线，褐色大眼珠
    own_eyes(m, body, (0, -.42, .738), .100, (.124, .1235), draw=lambda cv, sd: eye_art(
        cv, sd, .036, .043, ink=INK, iris='#7a5345', ir=(.0285, .0355), pupil='#241410', pr=(.0220, .0280), look=(-.003, -.003), low='#a07c6f',
        rim=.0065, lines=[([(-.041, .008), (-.031, .032), (-.004, .046), (.026, .039), (.046, .014)], .0165, .40)]))
    m.add(face_draw(body, (0, -.485, .614), [
        ('fill', [(-.048, .056), (-.020, .066), (.020, .066), (.048, .056), (.016, .030), (-.016, .030)], '#553830'),
        ('oval', (-.013, .058, .015, .0045), '#a98a80'),
        ('line', [(0, .032), (0, .014)], .006, INK),
        ('fill', [(-.092, .010), (-.046, .006), (0, .012), (.050, .010), (.106, .034), (.080, -.018), (.036, -.044),
                  (-.030, -.044), (-.070, -.026)], INK),
        ('fill', [(-.078, .003), (-.044, -.003), (0, .003), (.050, .001), (.092, .020), (.068, -.017), (.032, -.034),
                  (-.026, -.034), (-.060, -.020)], '#fffaf4'),
        ('line', [(-.066, -.011), (0, -.015), (.074, -.003)], .004, '#b59a92'),
        ('line', [(-.026, .000), (-.026, -.033)], .0035, '#b59a92'),
        ('line', [(.028, .001), (.028, -.033)], .0035, '#b59a92'),
        ('line', [(-.104, .022), (-.090, .009)], .008, INK), ('line', [(.100, .030), (.117, .046)], .008, INK)],
        n=9, offset=.004))

    # 卷角：又短又粗，从头顶两边出来，贴着脑袋卷一圈，尖收在耳朵上面；一道道细细的棱
    horn = [(.086, -.268, .868), (.144, -.256, .938), (.218, -.226, .950), (.270, -.200, .900), (.268, -.208, .834), (.230, -.244, .806)]
    from kit.parts import _tube_mesh, _wrap_part
    mesh = _tube_mesh(horn, [.064, .067, .060, .047, .031, .006], segs=9, samples=12, round_cap=0)

    def ridges(ctx, cur):
        u = ctx.uv[:, 0]
        t = np.zeros(len(u))
        for k in (.13, .25, .37, .49, .61, .73):
            t = np.maximum(t, aa_mask(np.abs(u - k) - .0085, .004))
        return cur + (rgb(HORN_D) - cur) * t[:, None]
    m.add(_wrap_part('horn.L', *mesh, Skin(HORN, top_light(.4, col='#a98a7d'), tip(HORN_D, start=.80, soft=.18), ridges), bone='head'), both=True)
    # 耳朵：一片尖尖的褐色叶子，往两边耷拉
    ear = Puff([(-.024, -.035), (-.044, .035), (-.044, .095), (-.024, .155), (.006, .212, 1), (.030, .160), (.043, .095), (.040, .030),
                (.022, -.035)],
               at=(.184, -.276, .786), dir=(1, .10, -.10), face=(.26, -1, .26), thick=.052, rim=.012, cup=.32, bend=-12)
    m.bone('ear.L', 'head', ear.at(0, 0), ear.at(0, .15), both=True)
    slim = [(.004, -.02), (-.004, .05), (-.002, .115), (.008, .180, 1), (.026, .130), (.031, .080), (.028, .020), (.016, -.02)]
    card(m, ear, 'ear.L', Skin(FUR, ear.fill('#8a665e', slim, sides='front'),
                               ear.line('#5d413a', [(.004, -.02), (-.004, .05), (-.002, .115), (.008, .180)], .0045, sides='front')),
         'ear.L', both=True, two=True, inner=.034)

    # 往上翘的蓬尾巴：里头褐的，外圈一溜奶白的毛尖
    cy, cz = .410, .572

    def tufts(tc):
        # 外圈的毛尖左右错开撇出去：从后面看也是一撮分了叉的毛，不是一颗光蛋
        for i, (a, l_, r, sx) in enumerate(((-58, .070, .042, .20), (-22, .082, .044, -.42), (2, .088, .044, .44), (36, .086, .042, -.34),
                                            (58, .062, .038, .26), (92, .128, .050, -.10))):
            t = math.radians(a)
            o = np.array([.062 + sx * .040, cy + .092 * math.cos(t), cz + .092 * math.sin(t)])
            d = unit(np.array([sx, math.cos(t + .70), math.sin(t + .70)]))
            lock(tc, [o, o + d * l_ * .55 + (0, .012 * math.cos(t), .012 * math.sin(t)), o + d * l_ * 1.25], r, bone='tail2', k=.010,
                 name=f't{i}', tip=.004)

    def fringe(ctx, cur):
        y, z = ctx.pos[:, 1] - cy, ctx.pos[:, 2] - cz
        a = np.arctan2(z, y)
        zig = np.abs(np.mod(a * 5.2 / math.pi + .3, 1.) - .5) * .045
        t = aa_mask(.098 + zig - np.hypot(y, z), .003) * (a > -1.75) * (a < 2.3)
        return cur + (rgb(PALE) - cur) * t[:, None]
    m.add(limb(body, TAIL, r=[.056, .068, .078, .064, .022], bones=['tail1', 'tail2'], tris=290, name='tail',
               voxel=.008, more=tufts, skin=Skin(FUR, fringe)))
    tex_dense(m, {'tail': .65, 'horn*': .7, 'tuftf': .5, 'beard': .45, 'ruff': .75})
    thin_decals(m, ('lid', 'face_'))
    unfold(m, 'body', 'ruff')
    return ride(m, .33, .166, front=80, front_dn=.082)
