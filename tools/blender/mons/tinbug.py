# 小铁虫：六只短脚交替爬，两节胸甲托起大脑袋
from kit import *

BLUE, PALE, DARK, GOLD, INK = '#8fa7b3', '#d2effa', '#698595', '#ffb538', '#263f51'
MASK = [(0, .445), (.113, .459), (.204, .524), (.18, .604), (.166, .632),
        (.157, .686), (.106, .728), (.05, .719), (0, .69)]
# 每片背甲从脊顶到侧面逐渐收窄，胸甲的纹则向下弯
PLATES = [(-.202, .426, .226, .188, .153), (-.148, .286, .231, .2, .15),
          (.017, .257, .222, .194, .197), (.172, .249, .207, .179, .187),
          (.312, .24, .18, .171, .163)]


def enamel(ctx, cur):
    x, y, z = ctx.pos.T
    # 胸甲分缝顺着腋下向后上方扬起，留出金纹的位置
    for z0 in (.34, .468):
        seam = z0 + .057 * smoothstep(-.3, -.069, y)
        w = (smoothstep(.01, .003, abs(z-seam)) * smoothstep(-.081, -.13, y))[:, None]
        cur = cur*(1-w) + rgb('#55758c')*w
    for i, (cy, cz, rx, _, _) in enumerate(PLATES):
        if i < 2:
            # 胸甲的水滴纹在胳膊后面收尖，避开腹节
            u = (y + .146 + .002*i) / .057
            v = z - cz - .024 - .032*u - .013*u**2
            d = np.hypot(u, v / .024)
            sel = (abs(x) > .136)
        else:
            d = np.hypot((y - cy - .014 - .049 * (x/rx)**2) / .029, np.maximum(0, (.129-(z-cz))/.094))
            sel = z > .296
        for color, width in [('#af6c2b', 1.08), (GOLD, .92)]:
            t = (sel * np.clip((width - d) * 11 + .5, 0, 1))[:, None]
            cur = cur * (1 - t) + rgb(color) * t
    # 整圈蓝灰弧线隔开腹节
    for yy in (-.065, .097, .246):
        u = np.abs(y - yy - .048 * (x/.221)**2)
        w = (smoothstep(.011, .003, u) * smoothstep(.171, .225, z) * smoothstep(.468, .427, z))[:, None]
        cur = cur*(1-w) + rgb('#44657d')*w
    return cur


def build():
    m = Mon('tinbug', gait='crawl', habit='ear_flick', energy=.87, ear_soft=1.16, plant=True,
            fx=[fx_lag(['arm.ml', 'arm.mr'], frames=2, gain=.68)])
    m.bone('body', None, (0, .19, .22), (0, -.204, .435))
    m.bone('head', 'body', (0, -.204, .435), (0, -.25, .819))
    c = Clay(k=.02)
    for i, (y, z, rx, ry, rz) in enumerate(PLATES):
        c.ell((0, y, z), (rx, ry, rz), bone='body', name='plate'+str(i), crease=.32)
    c.ell((0, -.252, .632), (.224, .195, .194), bone='head', name='head')
    c.ell((0, -.302, .563), (.221, .167, .128), bone='head', k=.051, name='chin')
    c.ell((0, .05, .182), (.198, .393, .117), bone='body', k=.033, name='belly')
    for i, y in enumerate((-.145, .056, .25)):
        bone = ('leg.fl', 'leg.ml', 'leg.bl')[i]
        x = .15 - .008 * i
        m.bone(bone, None, (x, y, .161), (x, y, 0), both=True)
        c.tube([(x, y, .16), (x+.013, y, .103), (x+.009, y-.008, .043)],
               r=[.065, .059, .043], bone=bone, name=bone, both=True, k=.012, crease=.45)
    feet = [c.prim_id('leg.'+n) for n in ('fl','fr','ml','mr','bl','br')]
    skin = Skin(BLUE, patch(PALE, shape='front', c=(0, 0, 0), poly=smooth_poly(MASK, sym=True),
                            prim=[c.prim_id('head'), c.prim_id('chin')]),
                patch(PALE, c=(0, -.39, .37), r=(.182, .219, .263), prim=[0, 1]),
                gradient(PALE, axis=(0, 0, -1), lo=-.213, hi=-.181, prim=[2, 3, 4, c.prim_id('belly')]),
                prim_color(feet, DARK),
                spots('#91aeba', [(.213, -.146, .093, .023), (.205, .056, .09, .022),
                                  (.198, .25, .094, .02)], prim=feet, stretch=(1, .97, 1.45)),
                enamel, fold_ao(.42, col=INK))
    body = m.add(c.build('body', skin, tris=2520, face=False, voxel=.008))
    for i, (x, y, z) in enumerate([(.152, -.313, .431), (.16, -.26, .301)]):
        bone = ('arm.L', 'arm.ml')[i]
        end = (x-.008, y-.089, z-.08)
        m.bone(bone, 'body', (x, y, z), end, both=True)
        m.add(limb(body, [(x, y, z), (x+.02, y-.049, z-.032), end], r=[.042, .046, .026],
                   bone=bone, skin=Skin(BLUE, gradient(DARK, axis=(0, 0, -1), lo=-z, hi=.08-z)),
                   tris=138, reach=.012), both=True)
    horn = [(.089, -.356, .752), (.113, -.375, .872), (.149, -.403, .929), (.18, -.423, .952)]
    m.bone('ear.L', 'head', horn[0], horn[-1], both=True)
    m.add(limb(body, horn, r=[.018, .022, .038, .045], bone='ear.L', voxel=.005, tris=244,
               skin=Skin(GOLD, gradient('#d37c22', axis=(0, 0, -1), lo=-.952, hi=-.78),
                         spots('#ffe09a', [(.157, -.456, .965, .017)], both=False))), both=True)
    face(m, body, style='bead', at=(0, -.45, .637), size=(.065, .095), gap=.102,
         iris='#6ea8c4', pupil=INK, rim=INK, cheek=None, mouth=None, skin_col=PALE)
    m.add(face_draw(body, (0, -.48, .563), [
        ('line', [(-.045, .01), (-.027, -.007), (0, -.013), (.027, -.007), (.045, .01)], .011, INK)], offset=.0019))
    return m
