# 余烬雏。壳边沿一周交替高低，前后壳片都带内壁；落地靠蛋壳弹跳。
#   鸡冠是一道前后走的脊（侧面三个圆瓣、正面一颗水滴加两边小瓣）；翅膀贴着身子往后收，后缘一排圆羽尖；身后翘一撮小尾巴
from kit import *
from mons._mon57 import ground, rim_normals, wrap_patch, bill2, crown, plumage, around, oval2, Blade, loft
from mons._mon57b import limp_wings

INK, GOLD, TANGERINE, CREAM = '#542015', '#ffbc39', '#ff8041', '#ffedcb'


def shell(m):
    n = 32
    a = np.arange(n) * 2 * np.pi / n
    lip = .295 + .023 * np.cos(a * 16) + .013 * np.cos(a * 7) - .013 * np.cos(a * 3)
    rows = []
    for r, z in [(.040, .001), (.105, .011), (.165, .035), (.216, .070), (.258, .114), (.288, .164), (.306, .215), (.318, lip - .014),
                 (.320, lip), (.303, lip - .003), (.294, lip - .028), (.272, .214), (.150, .206)]:
        rows.append(np.stack([r * np.cos(a), r * np.sin(a), z + 0 * a], 1))

    def rim(ctx, col):
        x, y, z = ctx.pos.T
        t = np.arctan2(y, x) * 16 / np.pi
        edge = np.interp(t, np.arange(32), lip, period=32)
        return mix(col, '#a35936', smoothstep(-.014, -.005, z - edge)[:, None])
    m.add(loft('shell', rows, Skin('#ffc592', gradient('#db834f', axis=(0, 0, -1), lo=-.24, hi=0, alpha=.54), rim)))


def build():
    m = Mon('cinderchick', gait='hop', habit='look', energy=.94, fx=[ground], attack_style='lunge')
    m.bone('body', None, (0, 0, .084), (0, 0, .558))
    m.bone('head', 'body', (0, 0, .558), (0, -.034, .857))
    c = Clay(k=.039)
    c.ell((0, -.008, .393), (.268, .270, .235), bone='body', name='body')
    c.ell((0, -.056, .690), (.220, .207, .197), bone='head', name='head')
    c.ell((0, -.066, .640), (.232, .196, .130), bone='head', name='chin')
    c.tube([(0, .08, .42), (0, .17, .405), (0, .235, .415)], r=[.150, .100, .040], bone='body', k=.05, name='rump')
    dark = around(c, [(-24, .465, .016), (-28, .395, .010), (-2, .345, .009), (11, .405, .016), (30, .465, .012), (31, .390, .009), (52, .47, .012), (-49, .44, .013),
                      (148, .470, .015), (139, .405, .009), (-150, .480, .012), (-155, .400, .014)]) \
        + around(c, [(121, .790, .012), (141, .735, .008), (100, .712, .007), (155, .780, .013), (-150, .735, .008), (-143, .665, .008), (-112, .770, .011), (-98, .705, .007)], -.055)
    gold = around(c, [(-12, .435, .0105), (17, .478, .009), (47, .492, .008), (157, .440, .010), (-164, .500, .008)]) \
        + around(c, [(146, .700, .009), (-133, .690, .009), (24, .838, .008), (-26, .832, .007)], -.055)
    sk = Skin(TANGERINE, gradient('#e54b23', axis=(0, 0, -1), lo=-.42, hi=-.24, alpha=.8),
              spots('#ce5625', dark, stretch=(1, 1, 1.45), both=False), spots(GOLD, gold, stretch=(1, 1, 1.5), both=False),
              wrap_patch(CREAM, [c.prim_id(p) for p in ('head', 'chin', 'body')], -.055,
                         [(0, .518), (28, .522), (46, .545), (63, .596), (73, .660), (71, .724), (58, .776), (39, .800), (22, .800), (9, .782), (0, .752)], k=.21, under='#ffcf90'))
    sk.ao = .25                                                          # 下巴和胸口的夹缝不烤成一道灰胡子
    body = m.add(c.build('body', sk, tris=1660, face=False))
    face(m, body, style='bead', eye='happy', at=(0, -.248, .700), gap=.107, size=(.098, .088),
         pupil=INK, rim=INK, mouth=None, cheek=None, skin_col=CREAM)

    def smile(side, size):
        from kit.face import VectorCanvas
        cv = VectorCanvas(size, size, aa=4)
        t = np.radians(24) * side
        q = [(x * np.cos(t) + y * np.sin(t), -x * np.sin(t) + y * np.cos(t)) for x, y in [(-.70, -.26), (-.42, .14), (0, .29), (.42, .14), (.70, -.26)]]
        cv.stroke_curve(q, INK, w0=.32, taper=.12)
        return cv.render()
    eyes_paint(m, painter=smile)
    # 放松时的弯月笑眼，眨眼时短暂合成下弧线。
    m.add(face_lids(m, body, (0, -.248, .700), gap=.107, size=(.137, .116), line_col=INK, skin_col=CREAM, offset=.0095))
    m.add(bill2((0, -.240, .655), dir=(0, -1, -.08), length=.090, w=.051, h=.047, low_h=.043, gape=.0, col=GOLD, low_col='#ed8931', ink=INK))
    crown(m, [(-.140, .922, .062, .066, .040), (-.022, .930, .062, .064, .042, -.014), (.066, .892, .046, .046, .036, -.026), (-.050, .885, .125, .045, .038)],
          [(s * .046, .040, .892, .032, .044, .042) for s in (-1, 1)],
          [(0, -.170, .905, .042), (0, -.203, .874, .036), (0, -.226, .842, .024), (0, -.236, .812, .006)], GOLD, '#e98a27', (-.150, .945, .014, .024, '#fff1a7'), tris=420, k=.015)
    # 小尾巴：单独一撮三瓣圆羽往上翘，正背后看也有清楚的轮廓
    t = Clay(k=.018)
    t.tube([(0, .17, .405), (0, .258, .420), (0, .322, .470)], r=[.060, .046, .016], bone='body')
    for s in (-1, 1):
        t.tube([(s * .020, .17, .392), (s * .038, .255, .398), (s * .054, .312, .432)], r=[.054, .040, .014], bone='body')
    t.tube([(0, .17, .375), (0, .262, .372), (0, .318, .392)], r=[.050, .036, .014], bone='body')
    tuft = t.build('tuft', Skin(TANGERINE, gradient('#e8602c', axis=(0, 1, 0), lo=.20, hi=.32, alpha=.8)), tris=150, face=False, sym=False, voxel=.007)
    tuft.line = .7
    m.add(tuft)
    # 腮边两撮小绒毛：侧面看是一道锯齿，正面把脸的轮廓戳出两个尖
    f = Blade([(-.060, -.030), (.052, -.030), (.060, .012), (.066, .050, 1), (.030, .030, 1), (.012, .066, 1), (-.016, .034, 1), (-.044, .056, 1), (-.056, .014)],
              at=(.212, -.070, .632), dir=(.36, 1, -.30), face=(1, -.33, .10), thick=.034, rim=.010, tol=.002, grid=.03)
    fl = f.part('fluff.L', Skin(TANGERINE, f.edge('#d9571f', .006)), bone='head')
    fl.line = .75
    m.add(fl, both=True)
    shell(m)
    # 翅膀：贴着身子往后收，后缘五个圆羽尖，里面一道羽线
    w = Blade([(-.042, -.030), (.028, -.042), (.068, -.008), (.100, .060), (.104, .125), (.090, .180), (.069, .222), (.050, .214, 1), (.048, .250), (.026, .268),
               (.008, .244, 1), (-.010, .288), (-.036, .300), (-.050, .262, 1), (-.066, .276), (-.086, .250), (-.092, .175), (-.080, .085)],
              at=(.206, -.066, .520), dir=(.505, .620, -.60), face=(.83, -.47, .21), thick=.052, rim=.012, grid=.032)
    skin = Skin(TANGERINE, w.along('#ee6a30', .60, 1.0, alpha=.7),
                w.line('#c9491c', [(.074, .120), (.050, .170), (.026, .186), (.010, .166)], .0055), w.line('#c9491c', [(.004, .186), (-.020, .214), (-.046, .204)], .0055),
                w.fill('#d45222', oval2(-.040, .080, .010, .016)), w.fill('#d45222', oval2(.030, .100, .011, .017)), w.fill('#d45222', oval2(-.052, .150, .009, .014)),
                w.fill(GOLD, oval2(-.002, .135, .009, .014)))
    return rim_normals(limp_wings(plumage(m, w, skin, .2, 18, 1.30), deg=-14))
