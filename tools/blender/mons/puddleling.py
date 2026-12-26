# 水洼仔：四条小短腿的獭宝宝。大圆头、黄心圆耳、浅蓝脸和胸口、黄斑黄肚皮、翘起来的鲸尾
from kit import *
from mons._swim44 import X, Y, Z, clips
from kit.paint import _sd_poly2d
from mons._mon34 import thin_decals
from mons._mon66 import clean_uv, no_dig, seat_face, snap_w, wag, tail_skin
from mons.springdeer import feet

BLUE, DEEP, ICE = '#43ace6', '#2f8ac8', '#d6f1fd'
YELLOW, INK, NOSE = '#ffe878', '#3a1a14', '#2c4666'


def move(m):
    def fix(cw):
        if cw.name == 'idle':
            wag(cw)
        if cw.name in ('walk', 'run', 'hit', 'attack'):
            no_dig(cw, .0004)
        feet(cw)

    def swim(p, u):
        t = 2 * math.pi * u
        p('body', (X, -5 + 2 * math.sin(2 * t)), (Z, 3 * math.sin(t)))
        p('head', (X, 5 - 2 * math.sin(2 * t - .5)), (Z, -3 * math.sin(t)))
        p('tail1', (X, 12 * math.sin(t)), (Z, 8 * math.sin(t - .5)))
        p('tail2', (X, 18 * math.sin(t - 1.1)))
        for l, ph, s in (('fl', 0, 1), ('fr', math.pi, -1), ('bl', math.pi, 1), ('br', 0, -1)):
            p('leg.' + l, (X, 36 * math.sin(2 * t + ph) - 6))
        for k, s in (('L', 1), ('R', -1)):
            p('ear.' + k, (Y, s * 5 * math.sin(t - 1)))
    return clips(m, {'swim': (36, True, 12, swim, lambda u: .02 + .014 * math.sin(2 * math.pi * u))}, fix=fix)


def build():
    m = Mon('puddleling', gait='quad', energy=1.02, habit='look', tail_wag=.9, ear_soft=.45, stride_scale=.8,
            attack_style='lunge')
    quad_rig(m, hip=(0, .25, .31), chest=(0, -.13, .32), neck=(0, -.17, .46), top=(0, -.21, .92),
             legs=(.138, -.17, .265, .25), tail=[(0, .36, .31), (0, .59, .318), (0, .77, .420)])
    m.bone('ear.L', 'head', (.245, -.18, .87), (.315, -.17, .99), both=True)

    c = Clay(k=.04)
    c.tube([(0, .270, .315), (0, .07, .308), (0, -.13, .318)], r=[.202, .200, .212], ry=[.190, .191, .200],
           bones=['body', 'spine2'], name='torso')
    c.tube([(0, -.140, .34), (0, -.165, .48)], r=[.214, .208], ry=[.190, .186], bone='neck', name='neck')
    c.ell((0, -.206, .725), (.340, .290, .262), bone='head', name='head')
    c.ell((0, -.232, .634), (.340, .276, .180), bone='head', name='cheek', k=.05)
    c.ell((.276, -.17, .906), (.128, .054, .121), rot=(0, 0, 20), bone='ear.L', name='ear.L', both=True, k=.018,
          crease=.2)
    c.ell((0, -.452, .652), (.115, .072, .070), bone='head', name='muzzle', k=.05)
    # 尾巴：从屁股上翘出去，和身子捏成一块，没有接缝
    c.tube([(0, .29, .315), (0, .45, .302), (0, .60, .322), (0, .72, .374), (0, .782, .425)],
           r=[.158, .140, .110, .075, .053], bone='tail1', name='tail', k=.05)
    toes = []
    for j, y, r, pr in (('fl', -.17, (.100, .073), (.080, .097, .049)), ('bl', .265, (.116, .080), (.084, .101, .049))):
        pc = leg(c, (.132, y, .27), (.146, y - .005, 0), r=r, paw=pr, bone='leg.' + j, crease=.35)
        toes += paw_toes(pc, pr, n=2, h=.75)
    # 浅蓝脸（两片眼窝鼓上去、腮帮子最宽）、胸口、胸口的黄斑：照正面图量的半边（离中线多远, 多高）
    # 脸按绕着头转多少度量（1 度 = .0055），腮帮子后面收成圆的，侧面不会被拉成锯齿
    mask = smooth_poly([(a * .0055, z) for a, z in (
        (0, .436), (22, .446), (44, .462), (61, .494), (71, .540), (74.5, .596), (70, .652), (60, .698), (54, .762), (47, .824),
        (34, .858), (21, .834), (13, .766), (8, .706), (0, .690))], sym=True)
    bib = smooth_poly([(0, .06), (.11, .07), (.112, .18), (.138, .28), (.154, .38), (.158, .47), (.10, .53), (0, .54)], sym=True)
    spot = smooth_poly([(0, .04), (.135, .05), (.128, .150), (.104, .225), (.094, .290), (.060, .342), (0, .362)], sym=True)
    ears = [c.prim_id('ear.L'), c.prim_id('ear.R')]
    head = [c.prim_id(k) for k in ('head', 'cheek', 'muzzle')]
    trunk = [c.prim_id(k) for k in ('torso', 'neck')]

    def shape(ctx, poly, y0, prim):
        x, y, z = ctx.pos.T
        d = _sd_poly2d(x.astype(np.float32), z.astype(np.float32), poly)
        return smoothstep(.0035, -.0035, d) * smoothstep(y0 + .03, y0, y) * np.isin(ctx.prim, prim)

    def saddle(ctx, cur):
        # 肩后一条黄斑：横跨背脊，两边垂下来收成圆头
        x, y, z = ctx.pos.T
        half = .066 * np.clip((z - .372) / .085, 0, 1) ** .5
        k = smoothstep(.005, -.005, np.abs(y - .125 - .10 * (z - .50)) - half) * (z > .372) * np.isin(ctx.prim, trunk)
        return mix(cur, YELLOW, k[:, None])

    def chest(ctx, cur):
        x, y, z = ctx.pos.T
        cur = mix(cur, ICE, shape(ctx, bib, -.21, trunk)[:, None])
        low = smoothstep(.005, -.005, z - (.188 - .5 * x * x)) * (y < .40) * np.isin(ctx.prim, trunk)
        return mix(cur, YELLOW, np.maximum(low, shape(ctx, spot, -.21, trunk))[:, None])

    tail_id = c.prim_id('tail')

    def under(ctx, cur):
        # 尾巴底下一弯黄，连着屁股
        x, y, z = ctx.pos.T
        line = np.interp(y, [.30, .41, .57, .71], [.205, .226, .266, .338])
        k = smoothstep(.005, -.005, z - line) * smoothstep(.735, .68, y) * (y > .27) * np.isin(ctx.prim, trunk + [tail_id])
        return mix(cur, YELLOW, k[:, None])

    def light_face(ctx, cur):
        x, y, z = ctx.pos.T
        a = np.degrees(np.arctan2(x / .340, -(y + .214) / .284)) * .0055
        d = _sd_poly2d(a.astype(np.float32), z.astype(np.float32), mask)
        return mix(cur, ICE, (smoothstep(.0035, -.0035, d) * np.isin(ctx.prim, head))[:, None])

    def shine(ctx, cur):
        # 脑门上两点亮光
        out = 0
        for q, r in (((.095, -.345, .940), (.040, .07, .017)), ((.152, -.340, .910), (.017, .06, .013))):
            out = np.maximum(out, smoothstep(1.12, .9, np.linalg.norm((ctx.pos - np.array(q)) / np.array(r), axis=1)))
        return mix(cur, '#9bdcf8', out[:, None])
    skin = Skin(BLUE, chest, under, saddle, light_face, shine,
                patch(YELLOW, shape='front', c=(.280, 0, .900), r=(.060, .064, .064), prim=ears[:1], back_cut=.0, depth=.02),
                patch(YELLOW, shape='front', c=(-.280, 0, .900), r=(.060, .064, .064), prim=ears[1:], back_cut=.0, depth=.02),
                strokes(INK, toes, w=.0065, prim=[c.prim_id('paw.' + j) for j in ('fl', 'fr', 'bl', 'br')]))
    body = m.add(c.build('body', skin, tris=2760, voxel=.0105, face=False))
    snap_w(tail_skin(body, 'tail1', 'tail2', (.24, .46), (.52, .67), z=(8, 9), x=(.11, .17),
                     skip=[c.prim_id(k + q) for k in ('leg.', 'paw.') for q in ('fl', 'fr', 'bl', 'br')]))

    # 尾鳍两叶：上面一叶长、下面一叶短，从正后面和原画那个角度都看得见两叶
    fin = Puff([(-.030, -.055), (-.086, -.020), (-.155, .008), (-.238, .066, 1), (-.170, .118), (-.085, .142),
                (-.004, .088, 1), (.038, .146), (.088, .206), (.142, .292, 1), (.182, .172), (.128, .034), (.032, -.055)],
               at=(0, .768, .413), dir=(-.36, .54, .76), face=(-.45, -.80, .35), thick=.060, rim=.014, cup=.20, size=1.02)
    m.add(fin.part('fluke', Skin(BLUE, fin.edge('#7ccbf2', .013)), bone='tail2', tris=340, voxel=.0075))

    face(m, body, style='bead', at=(0, -.47, .722), size=(.100, .130), gap=.160, iris='#5a2a1c', pupil=INK, rim=INK,
         mouth=None, cheek=None, skin_col=ICE)
    m.add(face_draw(body, (0, -.52, .662), [
        ('oval', (0, .012, .047, .029), INK), ('oval', (0, .015, .037, .020), NOSE),
        ('oval', (-.008, .025, .018, .006), '#9cc4e6'),
        ('oval', (0, -.057, .022, .027), INK), ('oval', (0, -.058, .0125, .017), '#ee7f86'),
        ('line', [(-.034, -.098), (-.016, -.108), (0, -.111), (.016, -.108), (.034, -.098)], .0075, INK)]))
    thin_decals(m)
    seat_face(m, body, mouth=(.0014, .0021))
    clean_uv(body)
    tex_dense(m, {'fluke': .6})
    return move(m)
