# 浪涛王：盘在地上的蓝色海蛇王。脖子从前面竖起来，身子在地上绕一圈，里面那一段往上爬、在右后方压过外圈，接着变成往上翘的尾巴，
# 末端是一把大尾鳍；头戴金冠，腮边两扇鳍，脖子前面浅色肚皮镶金边，脖子后面和盘圈脊上一根根细长的金水晶
from kit import *

BLUE, BELLY, DEEP, GOLD, INK = '#1f73bc', '#d9effc', '#18548f', '#fed458', '#122c49'
FINL, TEAL, NAVY = '#93c5e2', '#58bad2', '#1d3f6b'

# 脖子中线：从头里往下，中段往后弯，底端落在地上（上细下粗）
NECK = [(0, -.04, .72, .098), (0, .02, .61, .10), (0, .04, .49, .112), (-.01, -.02, .36, .126), (-.02, -.12, .24, .138),
        (-.02, -.19, .16, .14)]
# 盘圈 + 尾巴：从脖子底下往右绕地上一圈（z .14 左右），回到左前方以后从脖子后面往上爬，在右后方压过外圈，变成尾巴往上翘（S 形，往外斜）
COIL = [(-.03, -.15, .15, .13), (.1, -.22, .15, .155), (.25, -.13, .155, .163), (.31, .05, .16, .168), (.2, .21, .165, .17),
        (.0, .26, .165, .17), (-.2, .2, .165, .165), (-.3, .04, .17, .16), (-.27, -.06, .2, .152), (-.14, -.04, .25, .145),
        (.0, .02, .29, .138), (.12, .08, .32, .13), (.22, .12, .36, .12), (.31, .14, .43, .105), (.37, .15, .55, .09),
        (.36, .16, .66, .074), (.31, .16, .75, .056)]
HP, S = np.array([0, -.06, .70]), 1.1                       # 头整体放大一点（原画里头和冠都大）
hs = lambda *v: tuple(HP + (np.asarray(v, float) - HP) * S)


def build():
    m = Mon('waveking', gait='slither', energy=.75, heaviness=1.2, ear_soft=.7, tail_wag=.9)
    p, q = Path(NECK, n=80), Path(COIL, n=220)
    fz = lambda pt: float(p.near(np.array([pt], F32))[0][0])
    fq = lambda pt: float(q.near(np.array([pt], F32))[0][0])
    f_in = fq((-.3, .04, .17))                                # 外圈走完、开始往里爬
    f_tail = fq((.31, .14, .42))                              # 尾巴根

    m.bone('body', None, (0, -.12, .1), (-.02, -.16, .26))
    m.bone('spine2', 'body', (-.02, -.16, .26), (-.005, .03, .45))
    m.bone('neck', 'spine2', (-.005, .03, .45), (0, .02, .62))
    m.bone('head', 'neck', hs(0, -.03, .64), hs(0, -.10, .86))
    tails = q.chain(m, 'tail', fq((.12, .08, .32)), 1., 3, parent='body')

    c = Clay(k=.05)
    p.tube(c, bones=p.split([(0, 'head'), (fz((0, .02, .61)), 'neck'), (fz((0, .04, .49)), 'spine2'), (fz((-.01, -.02, .36)), 'body')], 40),
           n=20, name='neck')
    # 盘圈分两段：贴地那一圈只跟 body；往上爬到尾巴那段跟尾巴骨（分开免得尾巴压在圈上时把圈顶一起带走）
    f_t0 = fq((.12, .08, .32))
    f_c = f_t0 - .04
    q.tube(c, 0., f_t0 + .02, bone='body', n=50, name='coil', k=.06, w_blur=.02)
    t_marks = [(0, 'body')] + [((f - f_c) / (1 - f_c), t) for f, t in zip(np.linspace(f_t0, 1., 4)[:3], tails)]
    q.tube(c, f_c, 1., bones=q.split(t_marks, 40), n=24, name='coil2', k=.06, w_blur=.02)
    c.ell((.04, .06, .2), (.13, .12, .09), bone='body', k=.04, name='fill')           # 盘圈中间填实（别在里面留个空泡）
    # 头：圆脑壳 + 往前伸的窄一点的吻 + 浅色下巴 + 眉骨
    c.ell(hs(0, -.08, .755), np.multiply((.138, .15, .108), S), bone='head', name='skull')
    c.ell(hs(0, -.245, .69), np.multiply((.068, .135, .06), S), bone='head', k=.05, name='snout')
    c.ell(hs(0, -.205, .645), np.multiply((.08, .11, .038), S), bone='head', k=.04, name='chin')
    c.ell(hs(.07, -.165, .812), np.multiply((.054, .05, .026), S), bone='head', k=.03, name='brow.L', both=True)
    head = [c.prim_id(n) for n in ('skull', 'snout', 'chin', 'brow.L', 'brow.R')]
    neck, coil = c.prim_id('neck'), [c.prim_id('coil'), c.prim_id('coil2'), c.prim_id('fill')]

    n_dir = [(0, (0, -1, -.4)), (fz((0, .04, .55)), (0, -1, .1)), (fz((-.02, -.12, .24)), (0, -1, -.4)), (1, (0, -1, -.6))]
    q_dir = [(0, (0, -1, -.7)), (.05, (0, -1, -.9)), (.1, (.2, -.6, -1)), (fq((.26, -.15, .155)), (.5, -.3, -1)), (fq((.31, .04, .16)), (.6, 0, -1)),
             (fq((.0, .26, .165)), (0, .6, -1)), (f_in, (-.6, 0, -1)), (fq((-.14, -.04, .25)), (0, 0, -1)),
             (f_tail, (-.6, -.4, -.6)), (fq((.37, .15, .55)), (-1, -.5, 0)), (1, (-1, -.4, .2))]
    belly_w = [(0, 72), (.06, 62), (.12, 46), (f_in - .02, 46), (f_in + .05, 30), (f_tail - .05, 30), (f_tail + .05, 36), (1, 40)]
    skin = Skin(BLUE,
                tube_belly(DEEP, q, q_dir, width=100, soft=.03, alpha=.7, prim=coil),                       # 盘圈下半边深一点（软边）
                tube_belly(BELLY, q, q_dir, width=belly_w, edge=GOLD, edge_w=.016, soft=.004, prim=coil),   # 底下浅色镶金边
                tube_belly(BELLY, p, n_dir, width=[(0, 70), (.8, 74), (1, 70)], edge=GOLD, edge_w=.016, prim=neck),
                prim_color(c.prim_id('chin'), BELLY),
                patch(BELLY, shape='front', c=(0, 0, 0), depth=.15, prim=head,               # 嘴下面、下巴浅色
                      poly=smooth_poly([(x * S, HP[2] + (z - HP[2]) * S) + tuple(r) for x, z, *r in
                                        [(0, .615), (.07, .62), (.1, .655), (.112, .69, 1), (.07, .676), (0, .668)]], sym=True)),
                patch(BELLY, shape='ell', c=hs(.088, -.19, .715), r=np.multiply((.034, .07, .026), S), rot=(38, 0, -12),
                      prim=head),                                                            # 嘴角斜着往上到眼睛底下的浅色腮
                patch(BELLY, shape='ell', c=hs(-.088, -.19, .715), r=np.multiply((.034, .07, .026), S), rot=(38, 0, 12),
                      prim=head),
                shade=.35)
    body = m.add(c.build('body', skin, tris=2600, face=False))

    # 腮边的鳍：三个尖，浅蓝的膜，深蓝的骨
    e = Puff([(-.035, 0), (-.09, .07), (-.125, .16, 1), (-.055, .13), (-.005, .205, 1), (.04, .13), (.115, .16, 1),
              (.085, .07), (.035, 0)],
             at=hs(.112, -.05, .75), dir=(.6, .5, .55), face=(.5, -.8, .2), thick=.03, rim=.01, cup=.04, size=1.3 * S)
    ray = lambda *q: e.line(BLUE, q, .009)
    m.bone('ear.L', 'head', e.at(0, 0), e.at(0, .2), both=True)
    m.add(e.part('cheekfin', Skin(FINL, e.edge(BLUE, .02, soft=.006), ray((0, .01), (-.05, .09), (-.095, .16)),
                                  ray((0, .01), (-.003, .1), (-.005, .195)), ray((0, .01), (.05, .09), (.09, .165))),
                 bone='ear.L', tris=300), both=True)

    # 尾鳍：一把大扇子，两片往上分开
    fin = Puff([(0, -.01), (-.05, .03), (-.10, .10), (-.13, .19, 1), (-.06, .15), (-.01, .095, 1), (.04, .15), (.115, .21, 1),
                (.10, .10), (.05, .03)],
               at=(.31, .16, .72), dir=(-.12, .1, 1), face=(1, -.25, 0), thick=.045, rim=.013, size=1.55)
    m.add(fin.part('tailfin', Skin(TEAL, fin.along(BLUE, .25, .02), fin.edge(BLUE, .022, soft=.006),
                                   fin.line(FINL, [(-.04, .07), (-.1, .17)], .016), fin.line(FINL, [(.04, .07), (.09, .18)], .016)),
                   bone=tails[-1], tris=260))

    # 金冠：五个尖，正前面那个最高
    m.add(crown_spikes(hs(0, -.075, .835), dir=(0, .12, 1), r=.096 * S, band=.032 * S, spike=.125 * S, n=5, low=.35, flare=1.2,
                       th=.018))

    # 金水晶：细长的柱子，脖子后面一串，盘圈脊上几根（正面少放）
    gs = []
    for pt, sz in (((0, .04, .62), .1), ((0, .05, .53), .1), ((-.005, .03, .44), .095)):
        pos, n = ridge(p, fz(pt), (.75, .8, .2), sink=.1, clay=c)     # 脖子后面偏右（从原画那个角度看得见）
        gs.append(point_gem(pos, n + (0, 0, .35), sz, r=.5 / 1.8, top=.72, sides=5, name='crystal', bone='spine2' if pos[2] < .5 else 'neck', roll=pt[2] * 300, bury=.22))
    for pt, up, out, sz in (((.22, .12, .36), (0, 0, 1), (.3, .2, 0), .13), ((.3, .02, .16), (0, 0, 1), (.5, 0, 0), .12),
                            ((.2, -.18, .15), (0, 0, 1), (.3, -.4, 0), .1), ((-.1, .24, .165), (0, 0, 1), (0, .5, 0), .11),
                            ((-.27, -.06, .2), (0, 0, 1), (-.6, -.1, 0), .12), ((-.25, .13, .165), (0, 0, 1), (-.4, .3, 0), .1)):
        f = fq(pt)
        pos, d = ridge(q, f, up, out, sink=.05, clay=c)
        gs.append(point_gem(pos, d, sz, r=.5 / 1.8, top=.72, sides=5, name='crystal', bone='body' if f < f_t0 else tails[0], roll=pt[0] * 700, bury=.22))
    for i, g in enumerate(gs):
        g.name = f'gem{i}'
        m.add(g)

    # 脸：白眼白、深蓝眼珠、斜的杏仁眼（下半圈的亮色压暗，别把深色眼珠洗白）
    face(m, body, style='fierce', at=hs(0, -.21, .762), size=(.07 * S, .06 * S), gap=.075 * S, iris=NAVY, pupil=INK,
         rim=INK, glow_col='#2f6aa8', mouth=None, nose=None, cheek=None, brow=None, skin_col=BLUE)
    sc = lambda pts: [(x * S, z * S) for x, z in pts]
    m.add(face_draw(body, hs(0, -.36, .655), [
        ('line', sc([(-.08, .03), (-.056, .006), (0, -.002), (.056, .006), (.08, .03)]), .008, INK),
        ('fill', sc([(.033, .004), (.05, .006), (.041, -.022)]), '#ffffff'),
        ('line', sc([(.033, .004), (.041, -.022), (.05, .006)]), .0045, INK),
        ('oval', (-.02 * S, .058 * S, .0065, .0048), INK), ('oval', (.02 * S, .058 * S, .0065, .0048), INK)]))
    coil_anim(m, pegs=(), side=1, drop=(62., 32., 0.), weights=(.35, .4, .25))
    return m
