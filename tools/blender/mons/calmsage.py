# 静心贤者：静静球长大了。淡紫色、站得细高的小熊，紫领巾打个结，肚皮上一颗紫色六角星，身后一条长长的 S 形尾巴
import math
import numpy as np
from kit import *
from kit.anim import _ClipWriter
from mons._mon69b import weld, paint_eyes, spike, sharp_face, band, leaf
from mons._mon69c import toe_lines, shade_under

LAV, DEEP, CREAM, SHADE, EAR, INK = '#a0a8d8', '#757aba', '#e1ecfd', '#a8c6e6', '#7f70bd', '#242456'
SCARF, SCARF_LO, STARC = '#7763b8', '#4d4290', '#7f6cc0'
# 脸：两腮圆、眼睛上方两个弯（右半边，从下往上）
MASK = [(0, .636), (.078, .644), (.142, .682), (.176, .738), (.162, .790), (.156, .842), (.118, .874), (.074, .864),
        (.044, .824), (.026, .785), (0, .774, 1)]
BELLY = [(0, .060), (.095, .080), (.136, .196), (.148, .295), (.134, .395), (.108, .485), (.092, .580), (0, .60)]
# 尾巴一条柔和的 S：根粗尖细，尖是圆的
TAIL = [(0, .055, .232, .096), (.052, .160, .222, .094), (.152, .262, .254, .082), (.236, .306, .344, .070), (.268, .306, .452, .061),
        (.244, .274, .566, .053), (.218, .246, .664, .045), (.226, .250, .736, .037), (.258, .272, .782, .031), (.292, .294, .796, .027),
        (.312, .306, .797, .019)]
ARM = [(.118, -.030, .562), (.184, -.042, .490), (.236, -.060, .410), (.254, -.076, .368)]
ARM_R = [.058, .050, .041, .040]


def swim(cw):
    # 游：身子放平往前伸，两手划水，两脚轮流打水，长尾巴左右摆
    if cw.name != 'happy':
        return
    X, Y, Z = (1, 0, 0), (0, 1, 0), (0, 0, 1)
    a = _ClipWriter(cw.info, 'swim', 36, loop=True)
    for f in range(1, 38):
        t = 2 * math.pi * (f - 1) / 36

        def turn(b, *rots):
            a.set(f, b, rot=[(ax, math.radians(v)) for ax, v in rots])
        a.set(f, 'root', loc=(0, .28, .30 + .03 * math.sin(t)), rot=[(X, math.radians(58))])
        a.set(f, 'body', rot=[(Y, math.radians(5 * math.sin(t))), (X, math.radians(-8))])      # 抬头分给身子一点，领巾后面不折进脖子里
        turn('head', (X, -26 + 3 * math.sin(t - .6)))
        for i in range(1, 4):
            turn('tail%d' % i, (Z, (15 + i * 3) * math.sin(t - i * 1.1)), (X, -10 if i < 3 else 0))
        for s, k in ((1, 'L'), (-1, 'R')):
            ph = t + (0 if s > 0 else math.pi)
            turn('arm.' + k, (X, -70 + 55 * math.sin(ph)), (Y, -s * (22 + 16 * math.cos(ph))))
            turn('leg.' + k, (X, 8 + 26 * math.sin(ph + math.pi)))
            turn('ear.' + k, (X, 6 * math.sin(t - 1.2)))
    a.commit()


def calm(cw):
    from mathutils import Quaternion
    k = dict(faint=.55, attack=.75, cast=.8, happy=.85).get(cw.name)
    if k is None:
        return
    for b in ('head', 'arm.L', 'arm.R'):
        for rec in cw._data.get(b, {}).values():
            q = Quaternion().slerp(Quaternion(rec['q']), k)
            rec['q'] = (float(q.w), float(q.x), float(q.y), float(q.z))


def build():
    m = Mon('calmsage', gait='biped', energy=.85, habit='look', ear_soft=.7, tail_wag=1.0, idle_sec=3.4,
            attack_style='lunge', plant=True)
    m.bone('body', None, (0, -.02, .24), (0, -.03, .58))
    m.bone('head', 'body', (0, -.03, .62), (0, -.05, .96))
    m.bone('leg.L', None, (.140, .000, .24), (.180, -.030, 0), both=True)
    m.bone('arm.L', 'body', ARM[0], ARM[-1], both=True)
    m.bone('ear.L', 'head', (.140, .002, .885), (.195, .002, .98), both=True)
    t = Path(TAIL)
    bones = t.chain(m, 'tail', .05, 1., 3, parent='body')

    c = Clay(k=.040)
    c.bean([(.122, 0, 0, -.040), (.160, .122, .112, -.045), (.225, .176, .153, -.058), (.320, .184, .156, -.065), (.420, .164, .140, -.067),
            (.510, .142, .126, -.060), (.590, .114, .104, -.046), (.660, .096, .094, -.040), (.720, 0, 0, -.040)],
           bones=['body'], name='torso')
    c.ell((0, -.072, .812), (.186, .172, .150), bone='head', k=.034, name='head')
    c.ell((0, -.106, .732), (.191, .152, .098), bone='head', k=.044, name='cheek')
    c.ell((0, -.212, .738), (.088, .080, .054), bone='head', k=.034, name='snout')          # 往前鼓一点的小嘴套
    # 大腿鼓鼓的，往下收成细脚脖子，再是一只前面分三趾的脚
    c.ell((.142, -.006, .214), (.104, .118, .126), bone='leg.L', both=True, k=.022, crease=.25, name='thigh.L')
    c.tube([(.154, .008, .150), (.170, .004, .060)], r=[.067, .051], bone='leg.L', both=True, k=.020, name='shin.L')
    c.ell((.180, -.030, .047), (.079, .098, .050), bone='leg.L', both=True, k=.014, name='foot.L')
    for dx in (-.045, .000, .045):
        c.ell((.181 + dx, -.104 + abs(dx) * .40, .036), (.028, .034, .032), bone='leg.L', both=True, k=.012, name='toe%d.L' % (dx * 1000))
    toes = [c.prim_id('foot.' + s) for s in 'LR'] + [c.prim_id('toe%d.%s' % (dx, s)) for dx in (-45, 0, 45) for s in 'LR']
    front = [c.prim_id(n) for n in ('torso', 'cheek', 'head', 'snout')]
    torso = [c.prim_id('torso')]
    skin = Skin(LAV,
                gradient(DEEP, axis=(0, 0, -1), lo=-.17, hi=-.04, alpha=.28),
                patch(CREAM, shape='front', c=(0, 0, 0), poly=smooth_poly(MASK, sym=True), depth=-.03, prim=front,
                      edge_col=SHADE, edge_w=.005),
                patch(SHADE, shape='front', c=(0, 0, 0), depth=-.06, prim=front,
                      poly=smooth_poly([(0, .630), (.078, .638), (.146, .682), (.168, .716, 1), (.110, .676), (0, .662)], sym=True)),       # 下巴的影子
                patch(CREAM, shape='front', c=(0, 0, 0), poly=smooth_poly(BELLY, sym=True), depth=-.05, prim=torso),
                patch(SHADE, shape='front', c=(0, 0, 0), depth=-.05, prim=torso,
                      poly=smooth_poly([(0, .060), (.095, .080), (.137, .194), (.146, .262, 1), (.090, .196), (0, .176)], sym=True)),
                patch(SHADE, shape='front', c=(0, 0, 0), depth=-.05, prim=torso,
                      poly=smooth_poly([(0, .500), (.100, .474), (.112, .540, 1), (.09, .62, 1), (0, .62)], sym=True)),                     # 领巾投下来的影子
                strokes(INK, toe_lines(c, [.181 - .0225, .181 + .0225], [.022, .040, .058, .072]), w=.0042, depth=.03, prim=toes),                # 每只脚两道脚趾缝
                )
    body = m.add(c.build('body', skin, tris=1700, face=False, voxel=.008))
    f = np.asarray(smoothstep(.600, .690, body.v[:, 2]), float)
    rest = sum(np.asarray(a, float) for b, a in body.w.items() if b != 'head')
    body.w = {b: (f if b == 'head' else np.asarray(a, float) / np.maximum(rest, 1e-6) * (1 - f)) for b, a in body.w.items()}

    face(m, body, style='bead', at=(0, -.24, .797), size=(.076, .084), gap=.099, iris='#ffffff', pupil=INK, rim=INK,
         mouth=None, cheek=None, nose=None, brow=None, skin_col=CREAM)
    paint_eyes(m, rim=INK, pupil='#241f55', iris=('#5f4da3', '#8d79d2'), ip=(.78, .74, .10), p=(.17, -.03), pr=(.60, .93), hi=(-.04, .32, .19), hi2=None, line=.085, top=.17,
               lash=.13, rx=.80, ry=.82)
    # 一道平平的弯嘴，中间只浅浅一凹；上面两道斜斜的鼻孔缝
    m.add(face_draw(body, (0, -.32, .712), [
        ('line', [(-.068, .014), (-.060, .002), (-.044, -.008), (-.024, -.010), (-.008, -.005), (0, -.002), (.008, -.005), (.024, -.010),
                  (.044, -.008), (.060, .002), (.068, .014)], .0076, INK),
        ('line', [(-.011, .036), (-.017, .029), (-.026, .028)], .0082, INK), ('line', [(.011, .036), (.017, .029), (.026, .028)], .0082, INK)],
        offset=.0045))
    # 肚皮上的六角星：上下两个角长，边稍微往里凹
    half = [(0, .108), (.030, .044), (.094, .040), (.053, -.004), (.074, -.062), (.029, -.052), (0, -.112)]
    m.add(weld(face_draw(body, (0, -.32, .368), [('fill', spike(half + [(-x, z) for x, z in half[-2:0:-1]]), STARC)], name='star', bone='body', dense=1.8), body))

    # 手臂贴着身子垂下来，手掌三个分开的小指头
    def fingers(cl):
        for dx, dy, dz in ((-.026, -.014, -.026), (.002, -.020, -.040), (.030, -.012, -.028)):
            cl.ell((ARM[-1][0] + dx, ARM[-1][1] + dy, ARM[-1][2] + dz), (.0165, .019, .024), bone='arm.L', k=.004)
    m.add(limb(body, ARM, r=ARM_R, skin=Skin(LAV, gradient(DEEP, axis=(0, 0, -1), lo=-.42, hi=-.34, alpha=.5)),
               bone='arm.L', tris=250, voxel=.0062, more=fingers), both=True)
    # 长尾巴：只有下半截外侧有一道浅蓝，往上收没了
    under = [(0, (0, 0, -1)), (.3, (.25, .35, -1)), (.5, (.4, 1, -.3)), (.7, (.4, 1, .1)), (1, (.2, 1, .2))]
    m.add(limb(body, [p[:3] for p in TAIL], r=[p[3] for p in TAIL], bones=bones, name='tail',
               skin=Skin(LAV, tube_belly(SHADE, t, under, width=[(0, 50), (.3, 46), (.48, 26), (.60, 0), (1, 0)], edge=DEEP, edge_w=.004, f1=.62)),
               tris=440, reach=.05, until=.2, voxel=.006))
    # 圆耳朵：里面一块深紫
    e = Clay(k=.012)
    e.ell((.156, .004, .916), (.074, .043, .074), rot=(0, 0, 0), bone='ear.L')
    ear = e.build('ear.L', Skin(LAV, patch(EAR, c=(.151, -.046, .906), r=(.043, .030, .048), edge_col='#4d4490', edge_w=.007)),
                  tris=170, voxel=.0045, face=False, sym=False)
    ear.bone, ear.w = 'ear.L', None
    m.add(ear, both=True)

    # 领巾：一条折过的布带（中间一道折痕）躺在肩膀上，后面高前面低；胸前一个小结、两片叶子形的垂角
    CY, RX, RY = -.046, .133, .116
    zc = lambda a: .608 - .034 * math.cos(a)                    # 前面往结那儿垂，后面高
    folds = []
    for sx in (1, -1):
        for a0, a1, d0, d1 in ((.12, 1.30, -.012, .020), (.16, 1.05, -.030, -.026), (1.55, 2.75, .026, .008), (1.35, 2.35, -.012, -.030)):
            folds.append([(sx * (RX + .030) * math.sin(a), CY - (RY + .030) * math.cos(a), zc(a) + d0 + (d1 - d0) * u)
                          for u in (0, .25, .5, .75, 1) for a in (a0 + (a1 - a0) * u,)])
    SEC = [(-.014, -.040), (.012, -.053), (.029, -.036), (.026, -.006), (.031, .018), (.016, .041), (-.012, .040)]      # 上下两边收圆，贴着肩膀，不是一圈硬领
    scarf = band('scarf', CY, RX, RY, zc, SEC, Skin(SCARF, strokes(SCARF_LO, folds, w=.0070, both=False), gradient(SCARF_LO, axis=(0, 0, -1), lo=-.585, hi=-.535, alpha=.5),
                                                  top_light(.25, col='#8d80cc')), n=24, wave=lambda a: .003 * math.sin(5 * a + 1))
    y = scarf.v[:, 1]
    h = .42 * np.asarray(smoothstep(-.12, .03, y), float) * np.asarray(smoothstep(.55, .62, scarf.v[:, 2]), float)      # 后面有四成跟着头：抬头时布带不陷进脖子
    scarf.w = {'body': (1 - h).astype(np.float32), 'head': h.astype(np.float32)}
    m.add(scarf)
    PROF = [(0, .012, .012), (.12, .024, .022), (.28, .038, .036), (.46, .046, .044), (.62, .045, .041), (.76, .036, .030), (.88, .021, .016), (.96, .008, .006), (1, .001, .001)]
    for sx, nm in ((-1, 'tie.R'), (1, 'tie.L')):
        root = np.array([sx * .012, -.200, .566])
        p, _ = surface_at(body, (sx * .080, 0, .455), (0, -1, 0))
        tip = np.array([sx * .098, p[1] - .020, .442])
        d = unit(tip - root); L = np.linalg.norm(tip - root)
        s_ = unit(np.cross(d, (0, -1, 0)))
        at = lambda u, w: tuple(root + d * L * u + s_ * w + np.array([0, -.02, 0]))
        m.add(leaf(nm, root, tip, (sx * .30, -1, .10), [(u, b, a) if sx > 0 else (u, a, b) for u, a, b in PROF], .030,
                   Skin(SCARF, strokes(SCARF_LO, [[at(0, 0), at(.3, .004), at(.6, .002), at(.88, 0)], [at(.08, sx * .010), at(.35, sx * .024), at(.62, sx * .022)]],
                                       w=.0066, both=False), top_light(.2, col='#8d80cc')), 'body', bow=.012))
    k = Clay(k=.01)
    k.ell((0, -.204, .572), (.035, .027, .036), bone='body')
    kn = k.build('knot', Skin(SCARF, strokes(SCARF_LO, [[(-.012, -.24, .596), (-.003, -.245, .574), (-.010, -.24, .552)]], w=.0058, both=False),
                              top_light(.3, col='#978ad0')), tris=130, voxel=.004, face=False)
    kn.w, kn.bone = None, 'body'
    m.add(kn)
    tex_dense(m, {'tail': .6, 'scarf': 1.3, 'tie*': 1.3, 'knot': 1.1, 'ear*': .9, 'arm*': .8})
    shade_under(body, .15, .23, .14)
    sharp_face(m, body, lambda q: (q[:, 2] > .62) & (q[:, 1] < -.10), 1.3)
    clip_tweak(m, calm)
    return clip_tweak(m, swim)
