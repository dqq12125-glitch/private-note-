# 铁皮甲虫：站着的灰蓝独角仙，眉心长出 Y 字角，浅蓝下巴咧嘴笑，背上一个大圆壳（顶和头一样高、前面看两边都露出来），橙色花纹；
# 上下两对一节一节的硬手（钳子手）+ 两条带脚掌的腿
from kit import *

BLUE, DARK, INK, PALE, ORANGE, BELLY, WHITE = '#8ba3ae', '#698393', '#233a4b', '#d1edf8', '#fdb435', '#7f98a5', '#fdfefe'
SHELL, JOINT = '#8ea6b2', '#4d6170'
SHELL_C, SHELL_R = (0, .16, .53), (.34, .24, .40)

# 浅蓝的下半张脸（一半）：只在前面，到腮边收住
MUZZLE = [(0, .545), (.09, .552), (.145, .578), (.17, .62), (.168, .66), (.14, .682), (.09, .670), (.035, .685), (0, .695)]


def on_shell(y, z, out=0.):
    """壳侧面上一点（给画花纹用）：按 y、z 算出壳表面的 x"""
    q = 1 - ((y - SHELL_C[1]) / SHELL_R[1]) ** 2 - ((z - SHELL_C[2]) / SHELL_R[2]) ** 2
    return (SHELL_R[0] * math.sqrt(max(q, 0.)) + out, y, z)


def on_back(x, z, out=0.):
    """壳背面上一点：按 x、z 算出壳表面的 y"""
    q = 1 - ((x - SHELL_C[0]) / SHELL_R[0]) ** 2 - ((z - SHELL_C[2]) / SHELL_R[2]) ** 2
    return (x, SHELL_C[1] + SHELL_R[1] * math.sqrt(max(q, 0.)) + out, z)


def path_uv(p, pts):
    """零件的 u 改成沿折线走的长度（根 0 → 手 1），好在关节画一圈深色"""
    P = np.asarray(pts, float)
    seg = P[1:] - P[:-1]
    L = np.linalg.norm(seg, axis=1)
    acc = np.concatenate([[0], np.cumsum(L)])
    best_d = np.full(len(p.v), 1e9)
    u = np.zeros(len(p.v))
    for i in range(len(seg)):
        t = np.clip(((p.v - P[i]) @ seg[i]) / (L[i] ** 2), 0, 1)
        d = np.linalg.norm(p.v - (P[i] + t[:, None] * seg[i]), axis=1)
        sel = d < best_d
        best_d[sel], u[sel] = d[sel], (acc[i] + t[sel] * L[i]) / acc[-1]
    p.uv = np.stack([u, np.zeros(len(p.v))], 1)
    return p, acc[1] / acc[-1]


def build():
    m = Mon('tinbeetle', gait='biped', heaviness=1.25, energy=1.0, attack_style='lunge', ear_soft=.2,
            fx=[fx_lag(['arm.ml', 'arm.mr'], frames=3, gain=.6)])                    # 中间那对手慢 3 帧、小一点
    m.bone('body', None, (0, .02, .14), (0, .0, .55))
    m.bone('head', 'body', (0, -.02, .55), (0, -.06, .86))
    m.bone('arm.L', 'body', (.20, -.03, .53), (.34, -.07, .40), both=True)
    m.bone('arm.ml', 'body', (.19, -.07, .34), (.30, -.10, .22), both=True)
    m.bone('leg.L', None, (.12, .0, .19), (.14, -.04, 0), both=True)

    c = Clay(k=.04)
    c.ell((0, .0, .335), (.228, .18, .245), bone='body', name='torso')
    c.ell((0, -.04, .672), (.222, .185, .172), bone='head', k=.06, name='head')
    c.ell((0, -.115, .615), (.165, .10, .08), bone='head', k=.05, name='jaw')
    # 背上的壳：一个大圆顶，顶和头顶一样高，左右比身子宽，前面看两边都露出来；中间一条缝
    c.ell(SHELL_C, SHELL_R, rot=(-8, 0, 0), bones=['body'], k=.03, crease=.25, name='shell')
    # 角：眉心粗粗地长出来，先往前再往上，顶上分两个叉
    c.tube([(0, -.185, .735), (0, -.232, .81), (0, -.235, .89), (0, -.215, .955)], r=[.07, .052, .038, .031], bone='head', k=.03, name='horn')
    c.tube([(0, -.215, .945), (.032, -.21, .985), (.06, -.195, 1.035)], r=[.029, .023, .017], bone='head', k=.015, name='prong.L', both=True)
    # 腿根（腿本身是单独的硬腿）
    c.ell((.12, .0, .16), (.075, .075, .06), bone='body', k=.03, both=True, name='hip.L')

    torso, head, shell = [c.prim_id('torso')], [c.prim_id('head'), c.prim_id('jaw')], [c.prim_id('shell')]
    horn = [c.prim_id('horn'), c.prim_id('prong.L'), c.prim_id('prong.R')]
    head1 = [(.04, .79), (.07, .77), (.11, .76), (.09, .785), (.06, .80)]
    skin = Skin(BLUE,
                patch(PALE, shape='front', c=(0, 0, 0), poly=smooth_poly(MUZZLE, sym=True), depth=.05, prim=head),
                patch(PALE, shape='front', c=(0, 0, 0), depth=.04, prim=torso,
                      poly=smooth_poly([(0, .465, 1), (.035, .51), (.075, .55), (0, .56)], sym=True)),
                patch(BELLY, shape='ell', c=(0, -.16, .30), r=(.17, .10, .22), prim=torso, alpha=.55),
                strokes(ORANGE, [[(.035, -.175, .50), (.07, -.175, .45), (.12, -.16, .41), (.18, -.115, .39)],
                                 [(.045, -.195, .36), (.09, -.185, .31), (.15, -.155, .28), (.20, -.09, .27)],
                                 [(.05, -.175, .215), (.10, -.155, .18), (.15, -.125, .165)]], w=.024, dir=(0, -1, 0), depth=.12,
                        prim=torso),
                patch(ORANGE, shape='front', c=(0, 0, .02), poly=head1, depth=.10, prim=head, back_cut=None),
                patch(ORANGE, shape='front', c=(0, 0, .02), poly=[(-x, z) for x, z in head1], depth=.10, prim=head, back_cut=None),
                prim_color(shell, SHELL),
                # 壳上的橙纹：沿着壳的前边一道，往后分两叉
                strokes(ORANGE, [[on_shell(-.02, .84), on_shell(-.05, .70), on_shell(-.06, .52), on_shell(-.04, .34), on_shell(.0, .2)],
                                 [on_shell(-.05, .70), on_shell(.08, .76), on_shell(.20, .80)],
                                 [on_shell(-.06, .50), on_shell(.10, .52), on_shell(.24, .55)],
                                 [on_shell(-.04, .34), on_shell(.12, .30), on_shell(.24, .30)]], w=.022, dir=(1, 0, 0), depth=.2,
                        prim=shell),
                strokes(DARK, [[(0, .30, .90), (0, .39, .70), (0, .40, .50), (0, .34, .28), (0, .24, .16)]], w=.008, taper=False,
                        dir=(0, 1, 0), depth=.2, both=False, prim=shell),
                # 背面：每片壳沿外边一道橙纹，往中缝分两叉（和侧面的纹接上）
                strokes(ORANGE, [[on_back(.12, .86), on_back(.21, .74), on_back(.25, .56), on_back(.23, .38), on_back(.15, .22)],
                                 [on_back(.22, .70), on_back(.13, .67), on_back(.06, .68)],
                                 [on_back(.245, .48), on_back(.15, .45), on_back(.07, .46)]], w=.02, dir=(0, 1, 0), depth=.2,
                        prim=shell),
                prim_color(horn, BLUE),
                tip('#b7cad3', start=.75, soft=.1, by='axis', axis=(0, 0, 1), lo=.86, hi=1.03, prim=horn),
                patch(DARK, shape='front', c=(0, 0, 0), depth=.06, prim=torso,               # 肚子中间一条缝
                      poly=[(-.006, .12), (.006, .12), (.006, .42), (-.006, .42)]))
    body = m.add(c.build('body', skin, tris=3600, voxel=.0085, face=False, relax=2))

    # 硬手：两节，关节细一圈、深色；手是两根钳子
    def pincer(h, d, bone):
        d = unit(np.asarray(d, float))
        side = unit(np.cross(d, (0, 0, 1)))
        up = np.cross(side, d)
        out = []
        for s in (-1, 1):
            dd = unit(d * math.cos(.33) + up * s * math.sin(.33))        # 两根张开，看得出是钳子
            a = np.asarray(h) + d * .012 + up * s * .012
            out.append((tuple(a), tuple(a + dd * .085)))
        return lambda cc: [cc.cone(a, b, .027, .010, round=.007, bone=bone) for a, b in out] + [cc.ell(h, .032, bone=bone)]

    for nm, pts, r in (('arm.L', [(.20, -.03, .53), (.345, -.06, .41), (.28, -.20, .45)], [.05, .05, .045]),
                       ('arm.ml', [(.19, -.07, .34), (.30, -.11, .225), (.215, -.22, .25)], [.046, .046, .042])):
        P = np.asarray(pts)
        u_el = np.linalg.norm(P[1] - P[0]) / (np.linalg.norm(P[1] - P[0]) + np.linalg.norm(P[2] - P[1]))
        d_hand = P[2] - P[1]
        arm_skin = Skin(BLUE, root(JOINT, end=.10, soft=.04), ring_layer(JOINT, [(u_el - .06, u_el + .06)], soft=.015, alpha=.95))   # 肩、肘一圈深色
        a_p = bug_leg(body, pts, r, bone=nm, skin=arm_skin, tris=300, name=nm, until=.15, reach=.02, joint=.6,
                      more=pincer(tuple(P[2] + unit(d_hand) * .015), d_hand, nm))
        m.add(path_uv(a_p, pts)[0], both=True)

    # 腿：大腿往前、小腿往下，膝盖细一圈；脚掌是扁扁的一块
    lp = [(.12, .0, .19), (.15, -.05, .105), (.14, -.02, .04)]
    u_kn = np.linalg.norm(np.subtract(lp[1], lp[0])) / (np.linalg.norm(np.subtract(lp[1], lp[0])) + np.linalg.norm(np.subtract(lp[2], lp[1])))
    leg_skin = Skin(BLUE, ring_layer(JOINT, [(u_kn - .07, u_kn + .07)], soft=.015, alpha=.9))
    lg = bug_leg(body, lp, [.066, .06, .05], bone='leg.L', skin=leg_skin, tris=250, name='leg.L', until=.12, reach=.03, joint=.62,
                 foot=((.14, -.065, .03), (.065, .10, .034)))
    m.add(path_uv(lg, lp)[0], both=True)

    # 脸：凶凶的眼睛 + 一排白牙的笑
    face(m, body, style='fierce', at=(0, -.24, .71), size=(.108, .095), gap=.106, iris='#6fa5c2', pupil=INK, rim=INK,
         mouth=None, cheek=None, brow=None, skin_col=BLUE)
    grin = [(-.13, .02), (-.075, -.01), (0, -.022), (.075, -.01), (.13, .02), (.09, -.04), (0, -.06), (-.09, -.04)]
    teeth = [(-.118, .013), (-.07, -.012), (0, -.022), (.07, -.012), (.118, .013), (.08, -.03), (0, -.044), (-.08, -.03)]
    m.add(face_draw(body, (0, -.30, .62), [
        ('fill', grin, INK),
        ('fill', teeth, WHITE)] +
        [('line', [(x, -.012 - .01 * (1 - abs(x) / .1)), (x, -.034 - .006 * (1 - abs(x) / .1))], .004, '#9fb6c2') for x in (-.075, -.025, .025, .075)]))
    for sx in (-1, 1):                                                                     # 凶眉，往角那边压下来（左右分开贴，躲开角）
        m.add(face_draw(body, (sx * .112, -.27, .775), [('line', [(sx * .042, .02), (0, .0), (-sx * .038, -.018)], .018, INK, .5)],
                        name='brow_l' if sx < 0 else 'brow_r'))
    return m
