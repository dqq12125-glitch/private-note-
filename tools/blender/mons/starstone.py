# 星星石：杏色梨形身，奶白双瓣脸，额晶和两列绕向背后的彩晶
from kit import *

PEACH, MILK, INK = '#ffbf80', '#fff2cd', '#462219'
BIB = [(0, .105), (.184, .155), (.257, .282), (.252, .431), (.22, .507),
       (.299, .576), (.304, .662), (.266, .69), (.238, .795), (.17, .839),
       (.095, .819), (.039, .731), (0, .694)]
FACETS = [('#f99e76', '#fff7bb', '#a94f49'), ('#83cfb5', '#fffabf', '#47477d'),
          ('#ffbc87', '#fff9c2', '#9d4574'), ('#9886d6', '#fff8be', '#554984')]


def crystals(m, body):
    # 左右各两道，靠脊背的晶石比鬓边大一圈，脊线中央留空
    for j, (az, z, r, tone) in enumerate([
            (0, .864, .065, 0), (75, .788, .022, 1), (81, .675, .047, 1),
            (86, .564, .033, 2), (92, .483, .018, 1), (93, .363, .023, 3),
            (128, .895, .042, 2), (119, .798, .068, 1), (128, .696, .039, 3),
            (119, .592, .074, 2), (134, .476, .036, 0), (119, .383, .061, 1),
            (128, .285, .047, 3), (144, .228, .029, 2)]):
        a = np.radians(az)
        p, n = surface_at(body, (0, -.04, z), (np.sin(a), -np.cos(a), 0))
        col, hi, lo = FACETS[tone]
        bone = 'head' if z > .545 else 'body'
        for k, (h, w, colors) in enumerate([(.428, 1.14, (INK, '#935545', INK)), (.94, .94, (col, hi, lo))]):
            shape = prism_pts(p - r*.23*n, n, r*h, (w*r*.87, w*r*1.15), sides=6 if r > .044 else 4,
                              tip=.64, table=.54, taper=0, roll=-20+37*j, jit=.03)
            m.add(flat_part(f'gem{j}_{k}.L', [shape], colors[0], hi=colors[1], lo=colors[2],
                            bone=bone, glow=.42, line=.93, size=.045), both=bool(az))


def build():
    m = Mon('starstone', gait='hop', energy=.83, heaviness=1.12, habit='look', tail_wag=.7)
    m.bone('body', None, (0, 0, .14), (0, 0, .5))
    m.bone('head', 'body', (0, 0, .5), (0, -.044, .962))
    m.bone('leg.L', None, (.173, -.023, .17), (.181, -.043, 0), both=True)
    m.bone('arm.L', 'body', (.298, -.11, .452), (.354, -.177, .314), both=True)
    m.bone('tail1', 'body', (0, .27, .216), (.103, .529, .306))
    c = Clay(k=.052)
    c.ell((0, .026, .405), (.392, .366, .326), bone='body', name='belly')
    c.ell((0, -.041, .653), (.366, .35, .346), bone='head', k=.146, name='head')
    c.ell((0, -.226, .588), (.316, .183, .138), bone='head', k=.031, name='chin')
    c.ell((.182, -.026, .135), (.104, .118, .136), bone='leg.L', k=.027, name='foot.L', both=True)
    skin = Skin(PEACH, gradient('#ee8962', axis=(0, 0, -1), lo=-.54, hi=-.04),
                patch(MILK, shape='front', c=(0, 0, 0), poly=smooth_poly(BIB, sym=True),
                      prim=[c.prim_id(n) for n in ('belly', 'head', 'chin')], depth=.02),
                spots(PEACH, [(.181, -.136, .063, .068)], stretch=(.83, 1, 1.13)),
                patch('#616cbb', shape='front', c=(0, -.32, .335), depth=.12,
                      poly=smooth_poly([(0, .103), (.04, .052), (.098, .033), (.065, -.016),
                                        (.06, -.085), (0, -.065)], sym=True)),
                spots('#ffe3ba', [(.183, -.231, .893, .018), (.207, -.235, .869, .009)]))
    body = m.add(c.build('body', skin, tris=2020, face=False))
    m.add(limb(body, [(.29, -.12, .464), (.352, -.162, .397), (.37, -.189, .314)],
               [.069, .081, .076], skin=Skin(PEACH, gradient('#ed946e', axis=(0, 0, -1), lo=-.39, hi=-.24),
               patch('#ffe6c5', c=(.388, -.26, .381), r=(.014, .032, .035))), tris=235), both=True)
    m.add(limb(body, [(0, .25, .225), (.04, .377, .229), (.237, .54, .321)],
               [.115, .094, .053], bone='tail1', skin=Skin('#ed9069', tip(PEACH, start=.53, soft=.09)),
               name='tail', tris=224))
    face(m, body, style='bead', at=(0, -.369, .702), gap=.145, size=(.138, .169),
         pupil=INK, rim=INK, iris='#d0906a', cheek=None, mouth=None, skin_col=MILK)
    sclera_eyes(m, '#d49671', pupil=INK, rim=INK, frac=.88, fill=(.82, .86), inward=.08, up=.05)
    m.add(face_draw(body, (0, -.39, .627), [
        ('oval', (0, .045, .02, .011), INK), ('oval', (0, -.018, .028, .026), INK),
        ('oval', (0, -.018, .018, .016), '#f29f7e')]))
    crystals(m, body)
    return m
