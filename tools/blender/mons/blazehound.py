# 烈焰犬：火苗狗长成四足，保留桃色脸、两层火芯和一颗露出的小牙
from kit import *

RED, DARK, PEACH, MANE = '#e34b2f', '#a62e23', '#ffbf81', '#ffb277'
GOLD, INK, NOSE = '#ffca45', '#401c16', '#762e23'
MASK = [(0, .59), (.117, .611), (.218, .696, 1), (.152, .709, 1), (.179, .732),
        (.123, .744), (.119, .817), (.084, .846), (.041, .826), (0, .748, 1)]


def boots(ctx, cur):
    x, y, z = ctx.pos.T
    # 短靴背面低，外侧拱起。前足金黄，后腿深棕
    a = np.arctan2(abs(x)-.129, -.223-y)
    t = aa_mask(z-.125-.031*np.cos(2*a)-.025*np.cos(a), .004) * (y < 0)
    color = cur*(1-t[:, None])+rgb(GOLD)*t[:, None]
    t = smoothstep(.35, .206, z)*(y > .05)
    return color*(1-t[:, None])+rgb(DARK)*t[:, None]


def build():
    m = Mon('blazehound', gait='quad', energy=1.02, ear_soft=.52, tail_wag=.8, habit='tail_wag')
    tail = [(0, .289, .405), (-.057, .447, .421), (-.133, .543, .526), (-.155, .545, .648)]
    quad_rig(m, hip=(0, .194, .398), chest=(0, -.174, .433),
             top=(0, -.311, .912), legs=(.127, -.19, .207, .336), tail=[tail[0], tail[2]])
    c = Clay(k=.037)
    c.tube([(0, .248, .391), (0, .043, .397), (0, -.155, .424)],
           r=[.137, .135, .157], bones=['body', 'spine2'], name='torso')
    c.ell((0, -.186, .426), (.154, .165, .181), bone='spine2', name='chest')
    c.ell((.099, .206, .339), (.086, .118, .129), bone='leg.bl', name='hip.L', both=True)
    paw = (.064, .087, .054)
    pf = leg(c, (.119, -.181, .36), (.13, -.225, 0), r=(.079, .05), paw=paw, bone='leg.fl')
    pb = leg(c, (.114, .191, .31), (.126, .263, 0), r=(.074, .048), knee=(.132, .274, .177),
             paw=paw, bone='leg.bl')
    # 鬃毛只绕前胸与后颈，背中间给骑手留出
    c.ell((0, -.205, .56), (.203, .176, .185), bone='spine2', name='ruff')
    mane = ['ruff']
    for j, (x, y, z, dx, dy, dz, r) in enumerate([
            (.142, -.178, .601, .094, .088, .024, .066),
            (.141, -.192, .558, .085, .064, -.05, .062),
            (.114, -.238, .497, .07, .013, -.098, .062),
            (.062, -.295, .49, .043, -.012, -.12, .055),
            (0, -.299, .502, 0, -.067, -.165, .08)]):
        v, d = np.array([x, y, z]), np.array([dx, dy, dz])
        name = f'ruff{j}.L'
        lock(c, [v, v+d*.58+(0, -.013, 0), v+d], r, tip=.009, name=name, both=x>0, bone='spine2')
        mane.extend([name]+([name[:-1]+'R'] if x else []))
    c.ell((0, -.314, .754), (.187, .159, .165), bone='head', name='head')
    c.ell((0, -.367, .698), (.18, .127, .096), bone='head', name='cheeks')
    c.ell((0, -.466, .688), (.101, .078, .074), bone='head', name='muzzle')
    head = ['head', 'cheeks', 'muzzle']
    for j, z in enumerate([.685, .723]):
        lock(c, [(.124, -.364, z), (.166, -.354, z), (.221, -.344, z+.015)], .045, tip=.005,
             bone='head', name=f'tuft{j}.L', both=True)
        head.extend([f'tuft{j}.L', f'tuft{j}.R'])
    skin = Skin(RED, gradient(DARK, axis=(0, 0, -1), lo=-.384, hi=-.135),
                patch(GOLD, c=(0, 0, .195), r=(.225, .323, .204), prim=c.prim_id('torso')),
                patch('#e4a370', c=(0, 0, .17), r=(.219, .313, .185), prim=c.prim_id('torso')),
                prim_color([c.prim_id(n) for n in mane], MANE),
                gradient('#ca583d', axis=(0, 0, -1), lo=-.503, hi=-.365, prim=[c.prim_id(n) for n in mane]),
                patch(PEACH, shape='front', c=(0, -.26, 0), depth=.014, poly=smooth_poly(MASK, sym=True),
                      prim=[c.prim_id(n) for n in head]),
                boots, strokes(INK, paw_toes(pf, paw)+paw_toes(pb, paw), w=.006))
    body = m.add(c.build('body', skin, tris=2050, voxel=.009, face=False))
    face(m, body, style='bead', at=(0, -.478, .779), size=(.084, .084), gap=.077, pupil=INK,
         rim=INK, iris='#af5422', mouth=None, cheek=None, skin_col=PEACH)
    eyes_paint(m, pupil=INK, iris='#b75c1f', rim=INK, iris_r=.741, cut=.485, slope=.43, line=.166)
    m.add(face_draw(body, (0, -.557, .687), [
        ('fill', [(-.078, .003), (-.06, -.036), (-.041, -.01)], '#fff9ed'),
        ('line', [(-.078, .003), (-.06, -.036), (-.043, -.008)], .006, INK),
        ('line', [(-.09, .019), (-.075, .001), (-.047, -.009), (0, .005),
                  (.029, -.008), (.058, -.006), (.074, .019)], .009, INK),
        ('line', [(0, .005), (0, .025)], .007, INK),
        ('fill', [(-.036, .046), (0, .05), (.036, .046), (.029, .025), (0, .015), (-.03, .026)], INK),
        ('oval', (0, .036, .028, .01), NOSE), ('oval', (-.013, .04, .012, .004), '#ba6551')], n=6, offset=.003))
    ear = Puff([(-.057, -.043), (-.075, .018), (-.042, .115), (.006, .208, 1),
                (.065, .096), (.065, .023), (.038, -.041)],
               at=(.122, -.292, .811), dir=(.351, .068, 1), face=(.37, -1, .054), thick=.085, rim=.013, cup=.2)
    m.bone('ear.L', 'head', ear.at(0, 0), ear.at(0, .184), both=True)
    sk = Skin(RED, ear.fill('#8e2d22', [(-.047, .029), (.007, .174, 1), (.041, .07), (.038, .021)],
                            sides='front'),
              ear.fill('#ff9d74', [(-.037, .037), (.009, .15, 1), (.034, .058), (.016, .025)], sides='front'))
    m.add(ear.part('ear.L', sk, bone='ear.L', tris=155), both=True)
    m.add(limb(body, tail, [.069, .056, .04, .023], bone='tail1', name='tail',
               skin=Skin(RED, gradient(DARK, axis=(0, 0, -1), lo=-.59, hi=-.4)), tris=222))
    fire(m, tail[-1], face=(-.845, -1, 0), size=.254, width=1.15, kind='tall', bone='tail1', tris=285, cross=.6)
    fire(m, (0, -.389, .876), dir=(0, .325, 1), size=.163, width=1.54, kind='small',
         name='forelock', bone='head', tris=212, cross=.46)
    fire(m, (0, -.074, .62), dir=(0, .5, 1), face=(1, 0, 0), size=.172, name='ruffFire',
         bone='spine2', tris=165, cross=0)
    for j, (x, y, z) in enumerate([(-.21, .518, .823), (-.114, .595, .844)]):
        fire(m, (x, y, z), dir=(.15, .03, 1), face=(-.68, -1, 0), kind='wisp',
             size=.069, cross=0, tris=46, bone='tail1', loose=True, name=f'spark{j}')
    tex_dense(m, {'ear*': .77, 'tail': .69, 'mouth': 1.9})
    def glance(cw):
        if cw.name in ('idle', 'walk'):
            for f in range(1, cw.span+2):
                add_turn(cw, 'head', f, (0, 0, 1), -4)
    return clip_tweak(m, glance)
