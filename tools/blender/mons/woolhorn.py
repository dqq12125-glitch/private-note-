# 卷角羊：奶白的大绵羊，脖子胸前围着三层云朵一样的卷毛，头顶一大朵，两只棕色的大卷角绕着耳朵盘一整圈，尾巴也是一大团卷毛，咧嘴坏笑
# 能骑着跑：卷毛领后面一段平背，座位在 body / spine2 交界的背脊上（0, .12, .612）
from kit import *
from kit.parts import _tube_mesh, _wrap_part
from mons._mon35 import eye_art, own_eyes
from mons._mon38 import gait
from mons._mon40 import Cape, field, head_first, look_around, wrap_up
from mons._mon65 import horn_part, ring_axes, ring_horn, u_lines
from mons._re36 import Lobes
from mons._ride43 import sink_rim

INK, LINE = '#46201b', '#8d6a60'
WOOL, WOOL2, SKIN, SHADE, DEEP = '#fbf6ea', '#d6c4ba', '#f8f2ec', '#d8c8c2', '#b89f97'
FACE, HOOF, HOOF2 = '#fffdfc', '#8e6153', '#6c443b'
HORN, HORN2, HORN3 = '#8f6557', '#73493f', '#b9897a'
PAL = {0: (WOOL, WOOL2, '#ffffff', LINE), 1: ('#f1e8dc', '#c9b5ab', '#ffffff', LINE)}


class Puffs(Lobes):
    """云团，每两朵相挨的地方画一道棕色细沟；被上面那朵压着的，沟底下再带一弯影子（原画就是这么勾的）"""
    def crease(self, line, shade, lw=.0034, dep=.026):
        items = self.items

        def f(ctx, cur):
            P = ctx.pos.astype(float); D = np.full(len(P), 9.); S = np.zeros(len(P))
            for i, it in enumerate(items):         # 面是一块块平的，比真的圆面低一点：先推回圆面上再量，不然沟会糊成一大片
                on = np.where(np.asarray(ctx.prim) == i)[0]; m = np.array([it['s'], 1, 1.])
                if len(on): P[on] = (it['c'] * m + unit(((P[on] * m - it['c'] * m) @ it['M']) / it['r']) * it['r'] @ it['M'].T) * m
            for i, it in enumerate(items):
                m = np.array([it['s'], 1, 1.]); q = ((P * m - it['c'] * m) @ it['M']) / it['r']; k = np.linalg.norm(q, axis=1) + 1e-9; g = q / it['r']; L = np.linalg.norm(g, axis=1)
                turn = np.sqrt(np.clip(1 - np.einsum('ij,ij->i', (g / L[:, None]) @ it['M'].T * m, ctx.nrm) ** 2, .02, 1))   # 两朵挨得越平，离得越近也不算沟：除以夹角，沟就一样细
                d = np.where((np.asarray(ctx.prim) == i) | (turn < .30), 9., k * (k - 1) / L / turn); D = np.minimum(D, d)      # 两朵几乎贴成一张面的地方没有沟
                S = np.maximum(S, smoothstep(dep, .002, d) * (it['c'][2] > P[:, 2] + .012))
            cur = mix(cur, shade, (S * .75)[:, None])
            return mix(cur, line, aa_mask(np.maximum(D - lw, -.012 - D), .0022)[:, None])
        return f


class Wool(Cape):
    """下沿圆一点的卷毛（正圆弧，不是方角的瓦片）"""
    def at(self, a):
        t, _ = super().at(a); a = (np.asarray(a, float) - self.L[0][0]) % 360 + self.L[0][0]; d = np.zeros_like(a)
        for p, q, k in self.L: d = np.where((a >= p - 1e-6) & (a < q - 1e-6), k, d)
        return t, -d + (self.depth + d) * (1 - np.sqrt(np.maximum(1 - np.abs(t) ** 2., 0)))

    def paint(self, shade, line, band=.020, lw=.0036, lh=.074):
        """下沿一弯影子（后颈那边面是斜的，影子收窄），两朵中间一道细沟往上带"""
        def f(ctx, cur):
            x, y, z = ctx.pos.T.astype(float); a = np.degrees(np.arctan2((x - self.c[0]) / self.rx, -(y - self.c[1]) / self.ry)); t, up = self.at(a)
            d = z - (self.zb + self.tilt * (y - self.c[1]) + up); b = (band + .010 * (1 - t * t)) * (1 - .75 * smoothstep(95, 135, np.abs(a)))
            cur = mix(cur, shade, aa_mask(d - b, .003)[:, None])
            wid = np.array([q - p for p, q, _ in self.L]).min(); s = (1 - np.abs(t)) * np.radians(wid) * .25 * (self.rx + self.ry)
            return mix(cur, line, aa_mask(np.maximum(s - lw * np.clip(1 - (d - lh * .3) / lh, .2, 1), d - lh), .0022)[:, None])
        return f


def collar(m):
    """脖子上三层卷毛，前面低后面高，上一层盖住下一层；下沿是一个接一个的圆弧，一朵差不多一样宽一样高"""
    P3 = ((.12, 1.), (.86, .60), (1., .24), (.985, .02), (.80, .10))
    C = [Wool((0, -.240), .238, .222, .520, .74, .200, [(-30, 30, .022), (30, 70, .010), (70, 114, .003), (114, 180, 0)], per=5, depth=.050, bulge=.030, prof=P3),
         Wool((0, -.218), .270, .240, .455, .70, .150, [(0, 38, .010), (38, 80, .006), (80, 124, 0), (124, 180, 0)], per=5, depth=.048, bulge=.030, prof=((.78, 1.), (.98, .64), (1.04, .30), (.96, .03), (.78, .10))),
         Wool((0, -.196), .252, .198, .352, .74, .150, [(-27, 27, .012), (27, 66, .006), (66, 110, 0), (110, 180, 0)], per=5, depth=.044, bulge=.026, prof=((.92, 1.), (1.12, .66), (1.14, .34), (.97, .03), (.74, .08)))]

    def under(up):                             # 上一层的影子落在这一层上
        def f(ctx, cur):
            x, y, z = ctx.pos.T.astype(float); a = np.degrees(np.arctan2((x - up.c[0]) / up.rx, -(y - up.c[1]) / up.ry))
            return mix(cur, WOOL2, (smoothstep(.028, .004, up.edge(a) - z) * .6)[:, None])
        return f
    for i, c in enumerate(C):
        ex = [under(C[i - 1])] if i else []
        m.add(c.part(f'wool{i}', Skin(WOOL if i < 2 else '#f6eee3', *ex, c.paint(WOOL2, LINE), shade=.2), 'spine2'))


def cap(m):
    """头上的卷毛：额前一排五朵压着脸，正中那朵最大；上面再垒三朵、头顶一朵，两鬓一圈小朵，后脑勺一整片"""
    L = Puffs(); L.solid += [((0, -.290, .700), (.142, .120, .150)), ((0, -.225, .80), (.125, .105, .12))]
    lo = dict(low=(0, -1, .15), cres=1.25)
    L.add((0, -.388, .846), (.084, .086, .084), (0, -1, .25), both=False, nu=11, nv=6, **lo)
    L.add((.096, -.360, .824), (.060, .070, .060), (.45, -1, .2), nu=9, nv=5, **lo)
    L.add((.152, -.300, .806), (.052, .062, .058), (.8, -.7, .1), nu=8, nv=5, **lo)
    L.add((.078, -.310, .900), (.078, .086, .072), (.5, -.6, .7), nu=9, nv=5, **lo)
    L.add((0, -.265, .930), (.098, .100, .072), (0, -.4, 1), both=False, nu=9, nv=5, **lo)
    L.add((.108, -.225, .880), (.074, .090, .070), (.7, 0, .7), nu=8, nv=5, **lo)
    L.add((.162, -.268, .728), (.048, .062, .052), (.6, -.8, .1), nu=8, nv=5, **lo)
    L.add((.160, -.262, .660), (.050, .068, .050), (.7, -.7, 0), nu=8, nv=5, **lo)
    L.add((.138, -.285, .592), (.062, .066, .056), (.6, -.8, -.1), nu=8, nv=5, **lo)
    L.add((0, -.200, .790), (.168, .128, .165), (0, 1, .1), both=False, nu=12, nv=6, **lo)
    m.add(L.part('cap', Skin(WOOL, L.paint(PAL), L.crease(LINE, WOOL2), shade=.2), 'head'))


def tail(m):
    L = Puffs(); C = np.array([0, .402, .556]); L.solid += [((0, .17, .41), (.21, .195, .19))]
    for d, r, b in [((0, .20, .98), .088, False), ((.80, .20, .55), .076, True), ((.85, .25, -.45), .074, True), ((0, 1, .30), .088, False), ((0, .38, -.93), .080, False), ((.58, .70, -.42), .070, True)]:
        d = unit(np.array(d, float)); L.add(C + d * .074, (r * 1.22, r * 1.16, r * 1.22), d, both=b, nu=8, nv=5, low=(0, -1, .15), cres=1.4)
    m.add(L.part('tail', Skin(WOOL, L.paint(PAL), L.crease(LINE, WOOL2, lw=.0026, dep=.020), shade=.25), 'tail1'))


def cuffs(m):
    C = Cape((.126, -.168), .070, .074, .152, 0, .165, [(-30, 30, .004), (30, 90, 0), (90, 150, 0), (150, 210, 0), (210, 270, 0), (270, 330, 0)], mirror=False, per=3, depth=.030, bulge=.014,
             prof=((.80, 1.), (1.12, .56), (1.02, .20), (.84, .02), (.55, .10)))
    m.add(C.part('cuff.fl', Skin(WOOL, C.paint(WOOL2, LINE, band=.018, lw=.0022, lh=.032), shade=.2), 'leg.fl'), both=True)


def horns(m):
    C, turn = (.232, -.146, .778), 54
    coil = [(118, .100, -.012, .064), (60, .108, .000, .068), (-20, .112, .006, .062), (-90, .110, .014, .050), (-140, .106, .026, .038), (-172, .108, .044, .024), (-196, .118, .062, .004)]
    P, r = ring_horn(C, turn, coil, [(.105, -.250, .845, .060)]); s, n = ring_axes(turn); C = np.array(C)

    def tone(ctx, cur):
        q = ctx.pos.astype(float) - C; R = np.hypot(q @ s, q[:, 2]); u = ctx.uv[:, 0].astype(float)
        rm = np.interp(u, [0, .5, .75, 1], [.106, .112, .108, .114])
        cur = mix(cur, HORN2, (aa_mask(R - rm + .012, .004) * aa_mask(u - .93, .03) * .85)[:, None])                        # 里圈暗
        return mix(cur, HORN3, (aa_mask(rm + .050 - R, .004) * smoothstep(.15, .5, ctx.nrm[:, 2].astype(float)) * aa_mask(u - .6, .05) * .8)[:, None])   # 外圈上沿一弯亮
    m.add(horn_part('horn.L', P, r, Skin(HORN, tone, u_lines('#4f2a24', [.17, .28, .39, .50, .60, .69, .775, .85, .915], w=.0052, soft=.003), shade=.25), segs=8, samples=18, round_cap=0), both=True)


def build():
    m = Mon('woolhorn', gait='quad', energy=.8, plant=True, ear_soft=.4, habit='ear_flick', attack_style='lunge')
    quad_rig(m, hip=(0, .170, .41), chest=(0, -.160, .42), top=(0, -.27, .93), legs=(.126, -.165, .245, .33), tail=[(0, .345, .535), (0, .455, .560)])
    c = Clay(k=.045)
    c.tube([(0, .160, .415), (0, .02, .418), (0, -.15, .415)], r=[.240, .222, .205], ry=[.198, .193, .190], bones=['body', 'spine2'], name='torso')
    c.tube([(0, -.150, .470), (0, -.215, .580), (0, -.245, .680)], r=[.165, .125, .110], bones=['spine2', 'spine2', 'head'], name='neck')
    c.ell((0, -.232, .352), (.216, .182, .142), bone='spine2', name='chest')
    c.ell((.140, .185, .335), (.114, .142, .158), bone='leg.bl', both=True, k=.040, name='thigh.bl')
    c.tube([(.126, -.160, .320), (.126, -.165, .200), (.125, -.168, .120), (.125, -.172, .040)], r=[.070, .052, .043, .044], bone='leg.fl', both=True, k=.020, name='leg.fl')
    c.tube([(.132, .215, .270), (.134, .252, .200), (.130, .264, .135), (.129, .256, .040)], r=[.090, .060, .044, .045], bone='leg.bl', both=True, k=.020, name='leg.bl')
    ids = [c.prim_id(n + s) for n in ('leg',) for s in ('.fl', '.fr', '.bl', '.br')]; trunk = [c.prim_id('torso'), c.prim_id('thigh.bl'), c.prim_id('thigh.br')]
    skin = Skin(SKIN, field(SHADE, lambda x, y, z, n: z - .285 - .020 * np.cos(y * 26 + 1.) - .05 * np.clip((y - .1) * 4, 0, 1), soft=.030, prim=trunk[:1], alpha=.7),
                field(SHADE, lambda x, y, z, n: np.maximum(z - .285 - .018 * np.cos(y * 30), .02 - y), soft=.030, prim=trunk[1:], alpha=.55),
                field(DEEP, lambda x, y, z, n: np.maximum(np.abs(x) - .100, z - .30), soft=.018, prim=ids, alpha=.55),
                field(SHADE, lambda x, y, z, n: z - .178 - .006 * np.cos(x * 80), soft=.004, prim=ids, alpha=.45),
                shade=.20)
    body = m.add(c.build('body', skin, tris=560, voxel=.010, face=False))
    # 蹄子：两瓣，前面一道缝
    for nm, y in (('hoof.fl', -.180), ('hoof.bl', .250)):
        V, F, UV = _tube_mesh([(.127, y + .010, .064), (.127, y + .004, .046), (.128, y - .002, .016), (.128, y - .002, 0)], [.0445, .0475, .0520, .0490], [.0465, .0520, .0600, .0570], segs=8, samples=3, round_cap=0, up=(1, 0, 0))
        V = np.asarray(V, float)
        m.add(_wrap_part(nm, V, F, UV, Skin(HOOF, gradient(HOOF2, axis=(0, 0, -1), lo=-.030, hi=-.004), field('#a87a6b', lambda x, q, z, n: np.abs(z - .050 - .003 * np.cos(x * 200)) - .006, soft=.002),
              field(INK, lambda x, q, z, n, y=y: np.maximum(np.abs(np.abs(x) - .128) - .0028, q - y + .02), soft=.0016)), bone='leg' + nm[4:]), both=True)
    collar(m); cuffs(m); tail(m)

    # 脸：长长的白脸，嘴筒往前伸
    h = Clay(k=.035)
    h.ell((0, -.300, .705), (.146, .125, .125), bone='head', name='skull')
    h.ell((0, -.345, .640), (.136, .125, .095), bone='head', name='cheek')
    h.ell((0, -.458, .618), (.096, .092, .073), bone='head', k=.045, name='muzzle')
    head = m.add(h.build('head', Skin(FACE, field('#e4d9dc', lambda x, y, z, n: z - .560 - .3 * np.maximum(np.abs(x) - .05, 0), soft=.005)), tris=400, voxel=.009, face=False)); head_first(m, head)
    cap(m); horns(m)
    e = Puff([(-.020, -.030), (-.034, .030), (-.032, .074), (-.012, .118), (.004, .128, 1), (.016, .108), (.028, .064), (.028, .020), (.018, -.030)],
             at=(.176, -.250, .786), dir=(.80, .52, -.16), face=(.75, -.66, -.25), thick=.030, rim=.009, cup=.22)
    m.bone('ear.L', 'head', e.at(0, 0), e.at(0, .10), both=True)
    m.add(e.part('ear.L', Skin(FACE, e.fill('#c79f98', [(.020, -.010), (-.002, .030), (-.004, .074), (.002, .112), (.012, .100), (.022, .062), (.026, .020)], sides='front')), bone='ear.L', tris=96), both=True)

    face(m, head, style='bead', at=(0, -.42, .705), size=(.048, .072), gap=.083, iris=INK, pupil=INK, rim=INK, mouth=None, cheek=None, brow=None, nose=None, skin_col=FACE)
    own_eyes(m, head, (0, -.42, .704), .083, (.104, .120), n=7, tilt=18, up=.006, offset=.0045, draw=lambda cv, sd: eye_art(
        cv, sd, .0220, .0350, sclera='#a5622f', ink=INK, iris='#8a4a24', ir=(.0220, .0350), pupil='#431d15', pr=(.0115, .0190), low='#cf8f4c', rim=.0048, lid=(.0270, .40),
        hl=((-.36, .40, .36, .27),), lines=[([(-.046, .017), (-.034, .010), (-.018, .026), (.004, .042), (.034, .047)], .0092, .5), ([(.028, .040), (.0355, .020), (.033, -.006)], .0046, .5)]))
    m.add(face_draw(head, (0, -.50, .640), [
        ('fill', [(-.034, .045), (-.018, .040), (0, .033), (.018, .040), (.034, .045), (.020, .020), (0, .012), (-.020, .020)], '#b98f87'),
        ('line', [(-.036, .044), (-.020, .026), (0, .012), (.020, .026), (.036, .044)], .0058, INK, .3),
        ('line', [(0, .013), (0, -.010)], .0054, INK),
        ('fill', [(-.046, -.022), (-.022, -.020), (0, -.011), (.026, -.018), (.056, -.004), (.050, -.040), (.028, -.064), (-.004, -.068), (-.032, -.050)], '#6b241f'),
        ('fill', [(-.024, -.050), (.004, -.040), (.034, -.040), (.030, -.058), (.006, -.0655), (-.012, -.0630)], '#e98379'),
        ('fill', [(-.040, -.021), (-.031, -.043), (-.021, -.019)], '#ffffff'), ('fill', [(.024, -.016), (.034, -.040), (.044, -.010)], '#ffffff'),
        ('line', [(-.046, -.022), (-.032, -.050), (-.004, -.068), (.028, -.064), (.050, -.040), (.056, -.004)], .0056, INK, .8),
        ('line', [(-.066, .006), (-.056, -.016), (-.030, -.022), (0, -.010), (.030, -.018), (.056, -.004), (.066, .008), (.076, .008)], .0066, INK, .35)], n=9, offset=.0040))
    wrap_up(m, {'body': .8, 'head': 1.2, 'wool*': .8, 'cap': .9, 'tail': .7, 'cuff*': .7, 'ear*': .7, 'horn*': 1.1, 'hoof*': .5}, flat=True)
    sink_rim([p for p in m.parts if p.name == 'mouth'], .0030)              # 嘴那张贴片最外一圈按进肉里，从侧后方看不到反面

    def extra(cw):
        look_around(cw, 36, 3)
    return clip_tweak(gait(m, .33, .115, wag=.16, tails=('tail1',), stride=.9), extra)
