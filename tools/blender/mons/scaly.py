# 小鳞龙，圆额头、向前倾的金角和一条弯成两道弧的长尾巴
from kit import *

JADE, MILK, INK = '#4fb4aa', '#d1eff1', '#203d44'
LINE = '#2b7479'                                        # 肩、大腿边上的那道深色弯线
GOLD, OCHRE = '#ffcf62', '#ac7630'
TAIL = [(0, .175, .285, .138), (.082, .335, .272, .113), (.178, .468, .343, .091),
        (.258, .519, .465, .069), (.252, .512, .580, .056), (.198, .467, .672, .045),
        (.150, .416, .762, .037), (.166, .426, .830, .030), (.210, .464, .874, .023), (.256, .503, .897, .014), (.280, .523, .904, .005)]
UNDER = [(0, (0, .12, -1)), (.30, (.53, .83, -.58)), (.48, (.64, .79, .32)),
         (.70, (.7, .8, .82)), (.86, (.7, .8, 0)), (1, (0, .1, -1))]
# 胸口的白围兜：从正面看是一条上窄下圆的长圆形，下端收在两条前腿中间
BIB = [(0, .150), (.060, .176), (.094, .250), (.104, .340), (.099, .430), (.090, .530), (.096, .66), (0, .70)]


def legs_apart(cw):
    """跑起来前腿往后收、后腿往前伸的那一段少摆一点，同一边的两只脚中间留得下空"""
    from mathutils import Quaternion, Vector
    if cw.name not in ('run', 'walk'): return
    k = .62 if cw.name == 'run' else .82
    for n in ('leg.fl', 'leg.fr', 'leg.bl', 'leg.br'):
        b = cw.info.bone_map[n]; R = b.matrix_local.to_3x3(); d = Vector((0, 1, 0)); front = n[4] == 'f'
        for f, r in cw._data.get(n, {}).items():
            q = Quaternion(r['q']); y = (R @ (q @ d)).y - (R @ d).y      # 脚往后（+）还是往前（-）
            if (y > 0) == front: r['q'] = tuple(Quaternion((1, 0, 0, 0)).slerp(q, k))


def build():
    m = Mon('scaly', gait='quad', energy=.94, tail_wag=.66, attack_style='lunge', habit='tail_wag', plant=True)
    quad_rig(m, hip=(0, .200, .305), chest=(0, -.136, .36), neck=(0, -.202, .571),
             top=(0, -.237, .909), legs=(.123, -.151, .226, .302),
             tail=[TAIL[i][:3] for i in (0, 2, 4, 6, 10)])
    clip_tweak(m, legs_apart)
    c = Clay(k=.046)
    c.ell((0, .110, .300), (.172, .280, .168), bone='body', name='rump')
    c.ell((0, -.122, .338), (.160, .186, .200), bone='spine2', name='chest')
    c.tube([(0, -.153, .395), (0, -.179, .522), (0, -.21, .643)],
           r=[.142, .112, .122], bone='neck', k=.065, name='neck')
    c.ell((0, -.228, .739), (.217, .195, .201), bone='head', name='head')
    c.ell((0, -.322, .652), (.192, .173, .113), bone='head', k=.056, name='muzzle')
    # 肩和大腿各鼓出一块，和肚子之间留一道浅折
    c.ell((.108, -.142, .310), (.078, .090, .110), both=True, bone='leg.fl', k=.030, crease=.20, name='shoulder.L')
    c.ell((.121, .214, .243), (.094, .122, .136), both=True, bone='leg.bl', k=.026, crease=.30, name='haunch.L')
    pr = (.067, .086, .053)
    a = leg(c, (.123, -.144, .320), (.125, -.17, 0), r=(.076, .061), paw=pr, bone='leg.fl')
    b = leg(c, (.124, .232, .250), (.125, .236, 0), r=(.080, .057), paw=pr, bone='leg.bl')
    feet = [c.prim_id('paw.' + i) for i in ('fl', 'fr', 'bl', 'br')]
    torso = [c.prim_id(i) for i in ('rump', 'chest', 'neck')]
    bib = smooth_poly(BIB, sym=True)

    def under(ctx, col):
        """肚子底下的浅色：正中一条，前面接着围兜、后面在尾巴根收成圆头"""
        P = ctx.pos; y = P[:, 1]
        half = .082 * np.sqrt(np.clip(1 - np.clip((y - .20) / .150, 0, 1) ** 2, 0, 1))
        on = (half - np.abs(P[:, 0])) * (y > -.24) - 9. * (y <= -.24)
        on = np.where((ctx.nrm[:, 2] < -.05) & (P[:, 2] < .40) & np.isin(ctx.prim, torso), on, -9.)
        return mix(col, MILK, aa_mask(-on, .003)[:, None])
    skin = Skin(JADE, under,
                patch(MILK, shape='front', c=(0, 0, 0), poly=bib, back_cut=.06, depth=.60, prim=torso + [c.prim_id('shoulder.L'), c.prim_id('shoulder.R')]),
                patch(MILK, c=(0, -.4, .633), r=(.201, .194, .093)),
                spots(MILK, [(.126, -.43, .661, .063)], stretch=(1, 1.32, .94)),
                spots('#f6ffff', [(0, -.476, .713, .025)], both=False, stretch=(1.25, 1.32, .48)),
                strokes(INK, paw_toes(a, pr) + paw_toes(b, pr), w=.0068, depth=.074, prim=feet),
                strokes(LINE, [[(.2, -.052, .285), (.2, -.046, .22), (.2, -.056, .155)], [(.21, .128, .315), (.21, .098, .245), (.21, .112, .175)], [(.2, .138, .135), (.2, .178, .122), (.2, .215, .134)]],
                        w=.0062, dir=(1, 0, 0), depth=.12))
    body = m.add(c.build('body', skin, tris=2750, face=False))
    t = Path(TAIL)
    m.add(limb(body, [p[:3] for p in TAIL], r=[p[3] for p in TAIL], bones=['tail1', 'tail2', 'tail3', 'tail4'],
               skin=Skin(JADE, tube_belly(MILK, t, UNDER, width=[(0, 0), (.09, 0), (.17, 44), (.30, 62), (.56, 0), (1, 0)])),
               tris=800, name='tail', reach=.065, until=.26))
    horn = Clay(k=.01)
    axis = unit(np.array((0, -.47, 1)))
    base = np.array([0, -.348, .859])
    horn.tube([base, base + axis * .049, base + axis * .12, base + axis * .17],
              r=[.049, .047, .028, .006], bone='head', name='horn')
    m.add(horn.build('horn', Skin(GOLD, band_layer(OCHRE, axis, [(.051, .062), (.105, .116)], origin=base),
                                 gradient('#ffe39b', r0=.13, r1=.17, center=base)),
                     tris=218, voxel=.005, face=False))
    face(m, body, style='bead', at=(0, -.409, .754), size=(.074, .108), gap=.092,
         pupil=INK, iris='#3d6367', rim=INK, mouth=None, cheek=None, skin_col=JADE)
    eyes_paint(m, dot_eye)
    m.add(face_draw(body, (0, -.495, .631), [
        ('line', [(-.099, .015), (-.087, -.006), (-.061, .002), (-.026, -.018),
                  (.012, .001), (.053, -.002), (.091, .023)], .011, INK),
        ('line', [(.078, .026), (.092, .026), (.106, .018)], .009, INK),
        ('line', [(-.038, .066), (-.032, .063), (-.026, .052)], .01, INK),
        ('line', [(.027, .052), (.032, .061), (.041, .064)], .01, INK)]))
    return m


def dot_eye(side=1, size=128):
    """原画的眼睛：一颗深色的竖椭圆，上面一点白高光，下面只有一点点反光"""
    from kit.face import VectorCanvas
    cv = VectorCanvas(size, size, aa=4); r = .87
    eye = cv.sd_ellipse(0, 0, r, r); cv.fill(eye, INK); cv.push_clip(eye)
    cv.fill(cv.sd_ellipse(.02, -.66 * r, .46 * r, .20 * r), '#36595e', alpha=.55, soft=.12)
    cv.fill(cv.sd_ellipse(-.20 * r, .32 * r, .27 * r, .26 * r), '#ffffff'); cv.pop_clip()
    return cv.render()
