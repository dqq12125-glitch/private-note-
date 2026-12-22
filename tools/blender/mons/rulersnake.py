# 尺子蛇，前胸下接两层盘圈，尾梢绕到最前方摊直
from kit import *

TAN, CREAM, BROWN, INK = '#ffba7b', '#fff2cb', '#754a3b', '#562b1b'
NECK = [(0, -.14, .695, .119), (0, -.129, .584, .118), (-.025, -.145, .51, .129),
        (-.055, -.203, .372, .14), (-.048, -.253, .24, .141),
        (.019, -.264, .155, .134), (.108, -.248, .139, .137)]
COIL = [(.067, -.262, .141, .124), (.175, -.232, .138, .138), (.307, -.14, .145, .145),
        (.337, .036, .147, .147), (.243, .213, .131, .131), (.055, .286, .128, .128),
        (-.166, .255, .126, .126), (-.289, .127, .127, .125), (-.319, -.039, .133, .133),
        (-.254, -.142, .207, .127), (-.161, -.13, .286, .113), (.009, -.093, .31, .109),
        (.183, -.123, .323, .114), (.28, -.032, .321, .114), (.262, .102, .31, .11),
        (.108, .187, .301, .106), (-.078, .192, .295, .102), (-.225, .173, .28, .095),
        (-.35, .147, .222, .082), (-.426, .072, .116, .072), (-.471, -.061, .066, .065),
        (-.484, -.236, .061, .06), (-.434, -.397, .058, .057), (-.307, -.484, .056, .055),
        (-.1, -.499, .054, .053), (.189, -.499, .052, .051), (.495, -.499, .049, .048)]
FACE = [(0, .579), (.091, .594), (.169, .643), (.156, .7), (.087, .707), (0, .73)]


def ruler_marks(path, prim, start):
    # 每道刻度用垂直中线的截面定位，越过弯道时两侧仍是同一笔
    marks = []
    for f in np.arange(.025, start-.019, .103/path.L):
        marks.append((f, .012, -.035, .014))
    for i, f in enumerate(np.arange(start, .997, .05/path.L)):
        marks.append((f, .009 if i % 2 == 0 else .006, .077 if i % 2 == 0 else .43, .002))

    def layer(ctx, cur):
        f, _, _, _ = path.near(ctx.pos)
        dist = np.ones(len(f), F32)
        for at, r, stop, curve in marks:
            near = (np.abs(f-at)*path.L < .05) & (ctx.prim == prim)
            # 胸前转弯处紧贴颈根，避开被脖子挡住的半截刻度
            if at < start:
                x, y, z = ctx.pos.T
                near &= ~((abs(x) < .128) & (y < -.1) & (z < .52))
            if not np.any(near):
                continue
            t = path.tan(at)
            up = unit(np.array([0., 0., 1.]) - t*t[2])
            q = ctx.pos[near] - path.at(at)
            height = q @ up
            depth = np.maximum(stop*path.rad(at) - height, 0.)
            side = q @ t - curve*(1. - height/path.rad(at))
            dist[near] = np.minimum(dist[near], np.hypot(side, depth)-r)
        return mix(cur, BROWN, smoothstep(.003, -.003, dist)[:, None]).astype(F32)

    return layer


def build():
    m = Mon('rulersnake', gait='slither', energy=.85, tail_wag=.12)
    p, q = Path(NECK, n=48), Path(COIL, n=188)
    m.bone('body', None, (-.04, -.235, .143), (-.055, -.203, .372))
    m.bone('spine2', 'body', (-.055, -.203, .372), (-.025, -.145, .51))
    m.bone('neck', 'spine2', (-.025, -.145, .51), (0, -.129, .584))
    m.bone('head', 'neck', (0, -.129, .584), (0, -.14, .854))
    tails, ts = q.pegs(m, 'tail', .054, 1., 4, h=.066)
    c = Clay(k=.03)
    p.tube(c, bones=p.split([(0, 'head'), (.16, 'neck'), (.34, 'spine2'), (.57, 'body')]),
           n=15, samples=16, name='neck')
    q.tube(c, bones=q.split([(0, 'body')] + list(zip(ts, tails)), 100), n=55, samples=54, k=.042, name='coil')
    c.ell((0, -.157, .73), (.176, .157, .151), bone='head', k=.036, name='skull')
    c.ell((0, -.228, .66), (.171, .127, .084), bone='head', k=.032, name='snout')
    # 尾巴靠近末端有两枚翘起的小圆鳞
    for j, s in enumerate((-1, 1)):
        c.ell((.25 + s*.026, -.5+s*.014, .104), (.028, .029, .044),
              rot=(0, s*24, 0), bone=tails[-1], k=.009, name=f'scale{j}')
    nd = [(0, (0, -1, 0)), (.48, (0, -1, -.3)), (.76, (0, -.5, -1)), (1, (0, 0, -1))]
    down = [(0, (0, 0, -1)), (1, (0, 0, -1))]
    neck, coil = c.prim_id('neck'), c.prim_id('coil')
    # 全部按弧长落笔，长短刻度在尾背两侧等距相接
    start = float(q.near(np.array([COIL[19][:3]]))[0][0])
    skin = Skin(TAN, tube_belly(CREAM, p, nd, width=65, prim=neck),
                tube_belly(CREAM, q, down, width=[(0, 62), (.12, 37), (1, 31)], prim=coil),
                tube_crescents(BROWN, p, [.206, .352, .488], nd, w=.025, span=(-113, 113),
                               power=.34, bend=.007, var=0, prim=neck),
                ruler_marks(q, coil, start),
                prim_color(c.prim_id('snout'), CREAM),
                patch(CREAM, shape='front', c=(0, -.135, 0), poly=smooth_poly(FACE, sym=True),
                      prim=c.prim_id('skull'), depth=None))
    body = m.add(c.build('body', skin, tris=3740, face=False, voxel=.0125))
    face(m, body, style='bead', at=(0, -.284, .735), size=(.064, .079), gap=.088,
         iris=BROWN, pupil=INK, rim=INK, skin_col=TAN, mouth=None, cheek=None)
    eyes_paint(m, iris=BROWN, pupil=INK, rim=BROWN, iris_r=.886, look=(-.122, -.055))
    m.add(face_draw(body, (0, -.35, .662), [
        ('line', [(-.044, .006), (-.02, -.01), (.007, -.014), (.03, -.009), (.047, .006)], .008, INK),
        ('line', [(.044, .01), (.055, .005)], .007, INK),
        ('line', [(-.03, .038), (-.023, .031)], .008, BROWN),
        ('line', [(.03, .038), (.023, .031)], .008, BROWN)]))
    return coil_anim(m, pegs=tails, side=1, drop=(91., 12., 0.), weights=(.36, .4, .24), ripple=.017, twist=.29)
