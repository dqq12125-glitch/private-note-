# 气鼓云：紫灰色的一大团云（一个大顶泡、两边一层层鼓出去、背面也是一颗颗云泡），两只里浅外深的小紫角，
# 眼皮压平的圆黑眼、厚厚的眉肉、歪着嘴赌气、鼓鼓的脸颊，胸前小胳膊打成一个结；下面五根细丝挂着黄雨滴，后面垂两条短腿
import math
from kit import *
from kit.parts import _tube_mesh, _wrap_part
from mons.crowlet import extra, deg, X, Y, Z
from mons.festivalwing import use_slim, neck_split

BODY, DARK, DEEP, LITE, INK = '#7f7da4', '#67658c', '#524f78', '#a6a4cc', '#37314f'
YEL, AMB, GLINT = '#ffd84f', '#b8701f', '#fff6cf'
HORN, HEDGE, HPINK = '#7d5a95', '#574173', '#c48fce'
# 云泡：x, y, z, 三个半径, 跟哪根骨头, 亮点朝哪边（x 不是 0 的左右各一颗）
PUFFS = [
    ('core', (0, .02, .60), (.30, .26, .25), 'head', None),
    ('face', (0, -.085, .665), (.285, .24, .215), 'head', None),
    ('top', (0, -.015, .845), (.165, .165, .155), 'head', (-.15, -.55, .85)),
    ('sho.L', (.185, -.045, .845), (.092, .10, .092), 'head', (.25, -.55, .8)),
    ('up.L', (.275, -.035, .725), (.130, .15, .128), 'head', (.45, -.6, .65)),
    ('big.L', (.332, .02, .52), (.166, .185, .162), 'body', (.45, -.72, .5)),
    ('low.L', (.205, -.03, .40), (.125, .15, .125), 'body', (.35, -.8, .35)),
    ('belly', (0, -.10, .415), (.205, .215, .185), 'body', None),
    ('bktop', (0, .165, .80), (.155, .150, .140), 'head', (0, .75, .65)),
    ('bkup.L', (.205, .185, .665), (.135, .145, .135), 'head', (.2, .8, .55)),
    ('bkmid', (0, .235, .565), (.165, .165, .155), 'body', (.1, .85, .5)),
    ('bklow.L', (.165, .175, .415), (.140, .150, .125), 'body', (.2, .85, .4)),
]
STRANDS = [(.302, -.03, .40, .265, .042), (.152, -.10, .32, .200, .042), (0, -.115, .29, .122, .048)]


def tube(name, pts, radii, skin, bone, segs=7, samples=9, cap=1, ry=None):
    return _wrap_part(name, *_tube_mesh(pts, radii, ry, segs=segs, samples=samples, round_cap=cap), skin, bone=bone)


def puff_light(ids):
    """每颗云泡各自一块软软的亮斑（照原画：亮在泡泡的上半边，边缘化开）；泡和泡之间的沟再压暗一点"""
    table = [(ids[n], np.array(c), np.array(r), unit(np.array(d, float))) for n, c, r, _, d in PUFFS if d]
    table += [(ids[n[:-1] + 'R'], mirror(np.array(c)), np.array(r), unit(mirror(np.array(d, float))))
              for n, c, r, _, d in PUFFS if d and n.endswith('.L')]

    def f(ctx, col):
        t = np.zeros(len(ctx.pos))
        for i, c, r, d in table:
            q = unit((ctx.pos - c) / r)
            t = np.maximum(t, np.where(ctx.prim == i, smoothstep(.70, .93, q @ d), 0))
        return mix(col, LITE, (t * .62)[:, None])
    return f


def eye_img(side=1, size=128, **kw):
    """圆黑眼睛，上面被眉肉压平；奶白的光点落在露出来的黑里"""
    from kit.face import VectorCanvas
    cv = VectorCanvas(size, size, aa=4)
    s = 1. if side >= 0 else -1.
    ball = cv.sd_ellipse(0., .02, .86, .84)
    eye = cv.sub(ball, -cv.sd_halfplane(0., .46, -s * .16, 1.), k=.03)
    cv.fill(eye, '#2b2440')
    cv.push_clip(eye)
    cv.fill(cv.sd_ellipse(0., -.72, .60, .26), '#5a4f7d', alpha=.8, soft=.06)
    cv.fill(cv.sd_ellipse(.20, -.02, .27, .27), '#fff8d8')
    cv.pop_clip()
    return cv.render()


def on(body, x, z, out=0.):
    """正面（x, z）处的表面点，再往外 out"""
    p, _ = on_surface(body, (x, 0, z), (0, -1, 0))
    return np.array(p, float) + (0, -out, 0)


def build():
    m = Mon('grumpcloud', gait='float', hover=.08, habit='shake', energy=.8, heaviness=1.1, attack_style='slam')
    m.bone('body', None, (0, 0, .28), (0, 0, .50))
    m.bone('head', 'body', (0, 0, .50), (0, 0, .96))
    for s, k in ((1, 'L'), (-1, 'R')):
        m.bone('arm.' + k, 'body', (s * .20, -.24, .50), (s * .02, -.34, .43))
    c = Clay(k=.011)
    for n, p, r, b, _ in sorted(PUFFS, key=lambda q: q[0] in ('face', 'belly')):      # 脸和肚子最后融，边上化开不起圈
        c.ell(p, r, bone=b, both=p[0] > .01, name=n, k={'face': .075, 'belly': .05}.get(n, .011))
    c.ell((.165, -.255, .632), (.078, .075, .072), bone='head', both=True, k=.04, name='cheek.L')
    ids = {}
    for n in [p[0] for p in PUFFS] + ['cheek.L']:
        ids[n] = c.prim_id(n)
        if n.endswith('.L'):
            ids[n[:-1] + 'R'] = c.prim_id(n[:-1] + 'R')
    skin = Skin(BODY,
                gradient(DEEP, axis=(0, 0, -1), lo=-.50, hi=-.24, alpha=.62),
                gradient(LITE, axis=(0, 0, 1), lo=.80, hi=1.0, alpha=.30),
                puff_light(ids),
                patch(LITE, c=(.172, -.33, .645), r=(.052, .05, .048), alpha=.55, soft=.02),
                patch(LITE, c=(-.172, -.33, .645), r=(.052, .05, .048), alpha=.55, soft=.02),
                patch(LITE, c=(0, -.33, .335), r=(.13, .10, .035), alpha=.40, soft=.02),
                shade=.10)
    body = m.add(c.build('body', skin, tris=1830, face=False, voxel=.0095))
    neck_split(body, .47, .545)

    face(m, body, style='bead', at=(0, -.33, .690), size=(.090, .086), gap=.098, iris='#3a2c55', pupil='#2b2440',
         rim=INK, skin_col=BODY, mouth=None, cheek=None)
    eyes_paint(m, painter=eye_img)
    # 眉肉：两条厚厚的小肉卷压在眼睛上面，往鼻子那边低下去；上面亮、贴着眼睛那边一道黑线
    for s, k in ((1, 'L'), (-1, 'R')):
        pts = [on(body, s * .165, .748, -.006), on(body, s * .115, .741, .003), on(body, s * .062, .729, .004),
               on(body, s * .036, .720, -.006)]
        roll = tube('brow.' + k, pts, [.012, .027, .025, .013], Skin(
            '#8f8db6', gradient(LITE, axis=(0, -.25, 1), lo=.823, hi=.841, alpha=.5)), 'head', segs=7, samples=6)
        mid = np.array([(p[0], p[2]) for p in pts])

        def under(ctx, col, mid=mid, s=s):
            o = np.argsort(mid[:, 0])
            line = np.interp(ctx.pos[:, 0], mid[o, 0], mid[o, 1])
            return mix(col, INK, smoothstep(.006, .010, line - ctx.pos[:, 2])[:, None])
        roll.skin.layers.append(under)
        roll.line = .2
        m.add(roll)
    # 歪着赌气的嘴 + 一边脸颊的褶子
    m.add(face_draw(body, (0, -.33, .598), [
        ('line', [(-.082, -.022), (-.052, .008), (-.006, .024), (.040, .016), (.082, -.004)], .0125, INK),
        ('line', [(-.030, -.020), (.0, -.010), (.032, -.022)], .0085, DEEP),
        ('line', [(.108, .036), (.086, .006), (.100, -.036)], .0095, INK)], n=9, offset=.0045))
    # 两只小角：外缘深紫、里面浅粉紫
    for s, k in ((1, 'L'), (-1, 'R')):
        pts = [(s * .218, -.03, .845), (s * .262, -.045, .905), (s * .272, -.05, .965), (s * .240, -.05, 1.035)]
        curve = catmull(np.array(pts), 24)

        def inner(ctx, col, curve=curve, s=s):
            d = np.linalg.norm(ctx.pos[:, None] - curve[None], axis=2)
            i = d.argmin(1)
            q = ctx.pos - curve[i]
            side = -s * q[:, 0] / np.maximum(d[np.arange(len(q)), i], 1e-6)      # 朝脑袋里面的那一侧
            c1 = mix(col, HPINK, (smoothstep(-.30, .05, side) * .95)[:, None])
            return mix(c1, '#e2b6e4', (smoothstep(.45, .8, side) * smoothstep(1.0, .93, ctx.pos[:, 2]) * .6)[:, None])
        h = tube(f'horn.{k}', pts, [.056, .047, .030, .005], Skin(HEDGE, inner), 'head', segs=7, samples=7, cap=0)
        m.add(h)
    # 抱着打成一个结的小胳膊：左边那只搭在上面，圆圆的手落在另一只小臂上
    for s, k, lift in ((1, 'L', .030), (-1, 'R', .0)):
        a = [on(body, s * .205, .485, -.018), on(body, s * .165, .425, .012), on(body, s * .085, .405, .020 + lift),
             on(body, -s * .005, .428, .020 + lift), on(body, -s * .085, .462, .018 + lift),
             on(body, -s * .128, .468, .014 + lift)]
        sk = Skin('#8886ae', gradient(DARK, axis=(0, .3, -1), lo=-.50, hi=-.44, alpha=.8),
                  gradient(LITE, axis=(0, -.35, 1), lo=.575, hi=.615, alpha=.75))
        m.add(tube(f'arm.{k}', a, [.030, .044, .046, .044, .046, .040], sk, f'arm.{k}', segs=8, samples=11))
    # 五根细丝挂着黄雨滴：丝和雨滴一起跟着一根骨头晃
    n = 0
    for x, y, top, tip, r in STRANDS:
        for s in ((1, -1) if x else (1,)):
            b = f'prop.d{n}'
            m.bone(b, 'body', (s * x, y, top), (s * x, y, tip))
            m.add(strip_decal(tube(f'silk{n}', [(s * x * .97, y + .01, top + .015), (s * x, y, top - .045),
                                                (s * x, y, tip - .01)],
                                   [.050, .017, .013], Skin(DARK, gradient('#7a789f', axis=(0, 0, 1), lo=top - .06, hi=top)),
                                   b, segs=5, samples=6, cap=0)))
            h = r * 2.55
            z0 = tip + .010
            d = lathe_part(f'drop{n}', Skin(YEL), [(z0 - h * k, r * q) for k, q in
                           [(1, 0), (.95, .50), (.84, .88), (.69, 1.0), (.51, .74), (.29, .36), (0, .05)]], segs=8,
                           c=(s * x, y), sy=.78, bone=b)
            o = np.array([s * x, y, z0 - h * .66])

            def drip(ctx, col, o=o, r=r):
                q = ctx.pos - o
                c1 = mix(col, '#f2b23a', smoothstep(-.10 * r, -.70 * r, q[:, 2])[:, None])
                c1 = mix(c1, AMB, (smoothstep(.62, .50, np.abs(ctx.nrm[:, 1])) * .9)[:, None])      # 正、背面看是一圈琥珀边
                g = np.hypot((q[:, 0] + .32 * r) / (.24 * r), (q[:, 2] - .10 * r) / (.42 * r))
                return mix(c1, GLINT, smoothstep(1.1, .9, g)[:, None])
            d.skin.layers.append(drip)
            m.add(d)
            n += 1
    # 后面垂着的两条短腿
    for s, k in ((1, 'L'), (-1, 'R')):
        m.bone(f'prop.t{k}', 'body', (s * .10, .0, .30), (s * .115, .0, .07))
        m.add(tube(f'foot.{k}', [(s * .095, .0, .33), (s * .102, -.005, .22), (s * .118, -.01, .115)],
                   [.052, .046, .052], Skin('#757399', gradient(DEEP, axis=(0, 0, 1), lo=.17, hi=.26, alpha=.55),
                                            patch('#8f8db4', c=(s * .105, -.05, .11), r=(.022, .03, .035), soft=.01)),
                   f'prop.t{k}', segs=7, samples=4))
    tex_dense(m, {'body': 1.0, 'arm*': .9, 'drop*': 1.5, 'foot*': .5, 'horn*': .8, 'brow*': 1.0})
    m.opt['tex_size'] = 448
    moves(m)
    return m


def moves(m):
    """飘：一鼓一鼓地喘粗气，雨滴一颗颗晃。胳膊一直抱着：两只绕同一条横轴一起动，站着、走着只有几度，放招也只抬一点"""
    def fix(cw):
        n = cw.span
        for f in range(1, n + 2):
            u = (f - 1) / n
            if cw.name in ('idle', 'walk', 'run'):
                a = 4 * math.sin(2 * math.pi * u * (1 if cw.name != 'idle' else 2))
            elif cw.name in ('attack', 'cast', 'happy'):
                a = -13 * math.sin(math.pi * min(1, max(0, (u - .12) / .8))) ** 2
            else:
                a = 0
            for k in 'LR':
                cw.set(f, 'arm.' + k, rot=[deg(X, a)], loc=(0, 0, 0), scale=1.)
            if cw.name in ('attack', 'cast', 'happy', 'hit', 'faint'):
                cw.set(f, 'body', scale=1.)
            if cw.name in ('cast', 'happy', 'attack', 'faint'):     # 一团云没有脖子：头只跟着点一点，脸和胳膊才不会撞上
                r = cw._data.get('head', {}).get(f)
                if r is not None:
                    w, *v = r['q']
                    q = np.array([1 + (w - 1) * .4] + [.4 * a for a in v])
                    r['q'] = tuple(q / np.linalg.norm(q))
            if cw.name == 'faint' and f > n * .55:                  # 头不折了，最低点差一点点，整只抬回地面
                r = cw._data.get('root', {}).get(f)
                if r is not None:
                    v = cw.info.local_vec('root', (0, 0, .006))
                    r['l'] = tuple(a + b for a, b in zip(r['l'], (v.x, v.y, v.z)))
            # 细丝和腿只摆不挪，挪了会从云肚子里掉出来
            for b in [f'prop.d{i}' for i in range(5)] + ['prop.tL', 'prop.tR']:
                r = cw._data.get(b, {}).get(f)
                if r is not None:
                    r['l'] = (0., 0., 0.)

    def fly(turn, u):
        t = 2 * math.pi * u
        turn('root', loc=(0, 0, .22 + .05 * math.cos(t)))
        q = 1 + .055 * math.sin(t + .6)
        turn('body', deg(X, 9 + 3 * math.sin(t)), scale=(2 - q, q, 2 - q))
        turn('head', deg(X, -6 + 2 * math.sin(t - .8)))
        for k in 'LR':
            turn('arm.' + k, deg(X, 4 * math.sin(t - .5)))
            turn('prop.t' + k, deg(X, 24 + 9 * math.sin(t - 1.4)))
        for i in range(5):
            turn(f'prop.d{i}', deg(X, 27 + 10 * math.sin(t - i * .9)))

    use_slim(m, {'idle': 4, 'walk': 3, 'run': 2, 'fly': 3, 'attack': 3, 'cast': 3, 'happy': 3, 'hit': 3, 'faint': 3})
    return extra(m, {'fly': (36, True, fly)}, fix=fix)
