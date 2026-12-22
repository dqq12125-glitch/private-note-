# 宝石团：梨形软身，心形浅脸和冰蓝额晶，玫红斑点从两鬓绕到背上
from kit import *

GREY, PALE, INK, PINK = '#acbbc7', '#e0f2fb', '#40546a', '#ec497e'
MASK = [(0, .123), (.15, .138), (.213, .217), (.193, .35), (.176, .458),
        (.239, .55), (.264, .619), (.239, .693), (.218, .706),
        (.203, .8), (.154, .846), (.09, .846), (0, .799)]


def build():
    m = Mon('gemmy', gait='hop', energy=1.01, habit='look', attack_style='lunge')
    m.bone('body', None, (0, 0, .12), (0, -.018, .527))
    m.bone('head', 'body', (0, -.018, .527), (0, -.054, .986))
    m.bone('leg.L', None, (.157, 0, .164), (.157, -.024, 0), both=True)
    m.bone('arm.L', 'body', (.264, -.107, .451), (.219, -.289, .293), both=True)
    c = Clay(k=.052)
    c.ell((0, .03, .355), (.341, .324, .286), bone='body', name='belly')
    c.ell((0, -.057, .678), (.316, .295, .323), bone='head', k=.126, name='head')
    c.ell((0, -.162, .614), (.276, .196, .165), bone='head', name='chin')
    c.ell((.157, -.013, .121), (.089, .111, .121), bone='leg.L', k=.023,
          both=True, name='foot.L')
    # 斑点中心沿各圈的表面取样，跨过正侧交界时保持圆形
    pts = []
    for a, z, r in [(62, .926, .018), (71, .857, .035), (60, .796, .015),
                    (85, .756, .021), (86, .515, .033), (88, .454, .014),
                    (79, .389, .018), (86, .345, .026), (71, .262, .024),
                    (85, .212, .015), (119, .776, .024), (136, .714, .015),
                    (127, .378, .031), (143, .321, .014), (124, .268, .016)]:
        t = np.radians(a)
        p, _ = c.surface((0, 0, z), (np.sin(t), -np.cos(t), 0))
        pts.append((*p, r))
    skin = Skin(GREY, gradient('#8491a5', axis=(0, 0, -1), lo=-.62, hi=-.08, alpha=.42),
                patch(PALE, shape='front', c=(0, 0, 0), poly=smooth_poly(MASK, sym=True),
                      prim=[c.prim_id(n) for n in ('belly', 'head', 'chin')], depth=.02),
                spots(PINK, pts, stretch=(1, 1, 1.18)),
                patch('#dce5e9', c=(0, -.041, 1.056), r=(.43, .51, .069), alpha=.26))
    body = m.add(c.build('body', skin, tris=2650, face=False))
    arm = limb(body, [(.258, -.119, .454), (.277, -.195, .382), (.252, -.263, .318),
                      (.208, -.282, .303)], [.058, .064, .061, .049], tris=368,
               skin=Skin(GREY, gradient('#8090a5', axis=(0, 0, -1), lo=-.41, hi=-.24)))
    m.add(arm, both=True)
    face(m, body, style='bead', at=(0, -.337, .732), gap=.119, size=(.086, .125),
         pupil=INK, iris='#8fbace', rim=INK, cheek=None, mouth=None, skin_col=PALE)
    mouth = [(-.077, .027), (-.061, .04), (0, .024), (.061, .04), (.078, .027),
             (.068, -.019), (.032, -.051), (-.024, -.054), (-.064, -.026)]
    m.add(face_draw(body, (0, -.368, .614), [
        ('fill', mouth, '#54677a'), ('fill', [(-.042, -.04), (-.012, -.013),
         (.029, -.003), (.066, -.007), (.036, -.043), (0, -.055)], '#f59baa'),
        ('line', mouth + [mouth[0]], .012, INK)]))
    p, n = surface_at(body, (0, -.02, .872), (0, -1, 0))
    for j, (h, w, col, hi, lo) in enumerate([(.025, .062, INK, '#627687', INK),
                                              (.049, .049, '#99b9d1', '#f8ffff', '#547895')]):
        stone = prism_pts(p - .014*n, n, h, (w, 1.12*w), sides=6, tip=.55, table=.58,
                          roll=37, taper=0, jit=0)
        m.add(flat_part(f'jewel{j}', [stone], col, hi=hi, lo=lo, bone='head', glow=.26))
    return m
