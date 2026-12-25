# 神话海蛇：粗长的墨绿大海蛇盘成一大圈，脖子昂起来；头顶一扇金黄的冠瓣、后脑和脊背一路矮矮圆圆的黄鳍、
# 身上一道道黄纹、薄荷色的肚皮和嘴脸、一颗小尖牙、尾巴尖一把大金尾扇。脖子后面那一段背上不长鳍，孩子能坐
import math
import numpy as np
from kit import *
from mons._mon34 import thin_decals, unfold
from mons._re37 import SeaTube, sea_moves, slab, strip_unfold
from mons._sea37 import *

TEAL, DEEP, MINT, INK = '#1d9286', '#126860', '#a4dfcb', '#3a1a17'
MINT2, SUN, GLOW, AMBER = '#c5ecd9', '#ffd34a', '#ffe88a', '#c58a22'
# 一条中线从头走到尾：S 形的脖子 → 胸口往前挺 → 从胸口前面往左边绕出去 → 背后 → 右边 → 从胸口前面绕回来，尖上是尾扇。
# 一整个大圈套在脖子外头，左右两边都看得见中间的洞。脖子和盘圈是同一根管子，身子拉直的时候颈根那里就没有接缝
NECK = [(0, .015, .690, .096), (0, .075, .590, .098), (0, .060, .480, .104), (0, .004, .370, .118), (0, -.054, .270, .131), (.008, -.084, .185, .140)]
# 盘圈照原画的斜侧面排：r = 画面上往右多远，v = 往看画的人这边多远（镜头在它左前方 28 度）
_C, _S = math.cos(math.radians(28)), math.sin(math.radians(28))
LOOP = [(r * _C + v * _S, r * _S - v * _C, z, rad) for r, v, z, rad in (
    (.13, .048, .140, .134), (.27, .030, .130, .130), (.42, -.045, .126, .126), (.490, -.200, .130, .124), (.42, -.345, .134, .124), (.25, -.415, .138, .124),
    (.02, -.425, .138, .124), (-.20, -.385, .132, .122), (-.35, -.270, .124, .118), (-.415, -.090, .112, .110), (-.360, .100, .098, .095),
    (-.205, .255, .078, .075), (.00, .305, .060, .055), (.13, .305, .054, .036), (.225, .290, .066, .020))]
SNAKE = NECK + LOOP
ROLL = 38.                                                   # 尾扇往正面侧过来多少度
ROOT = .600                                                  # 颈根离下巴多远（沿中线，米）
MASK = [(0, .543), (.088, .558), (.162, .590), (.212, .632), (.196, .694), (.180, .752), (.140, .798), (.086, .802), (.050, .748), (.032, .690), (0, .678)]   # 横坐标是绕脑袋走的弧长


def scallop(height, width, tip=0.):
    """一片圆头的鳍瓣（根在原点，往上长）；tip = 顶上收得多尖（冠上的大瓣）"""
    w, h, k = width, height, 1 - tip
    return [(-w * .5 * (1 - tip * .6), -h * .28), (w * .5 * (1 - tip * .6), -h * .28), (w * .52, h * .30), (w * .38 * (1 - tip * .15), h * .74),
            (w * .15 * k, h * .96), (-w * .02, h), (-w * .15 * k, h * .96), (-w * .38 * (1 - tip * .15), h * .74), (-w * .52, h * .30)]


def flame(height, width):
    """冠上的大瓣：两头尖、中间宽，像一片火苗（根也是尖的，往额头上插下去）"""
    w, h = width, height
    return [(0, -h * .10, 1), (w * .30, h * .10), (w * .49, h * .36), (w * .45, h * .62), (w * .24, h * .86), (0, h, 1),
            (-w * .24, h * .86), (-w * .45, h * .62), (-w * .49, h * .36), (-w * .30, h * .10)]


def petal(m, name, at, up, face, h, w, bone, tris=64, thick=.034, bend=0., big=False):
    if not big:
        h, w = h * 1.2, w * 1.16
    f = Puff(flame(h, w) if big else scallop(h, w), at=tuple(at), dir=tuple(up), face=tuple(face), thick=thick, rim=.008, bend=bend)
    m.add(slab(f, name, Skin(SUN, f.edge(AMBER, .0065), f.line(AMBER, [(0, -h * .05), (0, h * .55)], .0052),
                            f.fill(GLOW, [(-w * .26, h * .35), (-w * .05, h * .30), (-w * .10, h * .78), (-w * .24, h * .66)])),
                 bone, rows=9 if big else 8 if tris > 50 else 6, lanes=4 if tris > 50 else 2))
    return m.parts[-1]


def build():
    m = Mon('mythserpent', gait='slither', energy=.74, tail_wag=.32, ear_soft=.5, attack_style='lunge', tex_size=512)
    m.bone('body', None, (0, -.060, .07), (0, -.056, .265))
    m.bone('spine2', 'body', (0, -.056, .265), (0, .035, .420))
    m.bone('neck', 'spine2', (0, .035, .420), (0, .076, .585))
    m.bone('head', 'neck', (0, .076, .585), (0, .020, .830))
    total = Path(SNAKE, n=300).L
    F = lambda s: s / total                                  # 从下巴往后走多少米 → 弧长比例
    dirs = [(0, (0, -1, 0)), (F(.32), (0, -1, -.05)), (F(.46), (-.05, -.95, -.30)), (F(.58), (-.45, -.70, -.55)), (F(.69), (-.15, -.30, -.95)), (F(.82), (0, 0, -1)), (1, (0, 0, -1))]
    tube = SeaTube(m, SNAKE, ROOT, n=10, belly=dirs, c=1.2, roll=((0, 0), (total - ROOT - .75, 0), (total - ROOT - .10, ROLL)))
    p, coil_bones = tube.p, tube.coil
    c = Clay(k=.03)
    p.tube(c, bones=p.split([(0, 'head'), (F(.10), 'neck'), (F(.24), 'spine2'), (F(.40), 'body')], 80), n=96, name='snake')
    c.ell((0, .015, .715), (.178, .170, .146), bone='head', name='head')
    c.ell((0, -.078, .648), (.166, .146, .086), bone='head', name='cheek')
    c.ell((0, -.168, .636), (.112, .086, .062), bone='head', name='snout')
    face_ids = [c.prim_id(n) for n in ('head', 'cheek', 'snout')]
    snake = c.prim_id('snake')
    belly = [(0, 66), (F(.22), 58), (F(.44), 55), (F(.60), 60), (F(.78), 47), (1, 47)]
    sk = Skin(TEAL,
              tube_belly(DEEP, p, dirs, width=[(0, 40), (F(.42), 40), (F(.64), 76), (1, 74)], soft=.008, prim=snake),
              tube_belly(MINT, p, dirs, width=belly, prim=snake),
              tube_belly(MINT, p, dirs, width=belly, edge=DEEP, edge_w=.009, f1=F(.66), fade=.02, prim=snake),
              # 盘圈上一道道黄纹：粗细交替，从背脊绕到两侧，越往下越细
              tube_bands(SUN, p, [(F(.78 + .150 * i), 1.1 if i % 2 else .85, 1. if i % 2 else .82) for i in range(15)] + [(F(2.99), .72, .85), (F(3.11), .65, .9)],
                         dirs, w=.027, reach=106, slant=.028, power=1.3, prim=snake),
              # 脖子上三道：从背后一直绕到肚皮边上，正面斜着看也看得到
              tube_bands(SUN, p, [(F(.19), .85, .92), (F(.30), 1.0, 1.), (F(.395), .95, .78)], dirs, w=.024, reach=122, power=1.3,
                         slant=.030, prim=snake),
              tube_belly(MINT, p, dirs, width=belly, f1=F(.56), prim=snake),
              wrap_mask(MINT, MASK, cy=.010, R=.165, prim=face_ids))
    body = m.add(c.build('body', sk, tris=2160, face=False, voxel=.01))
    tube.weigh(body)

    eye = dict(at=(0, -.165, .724), size=(.098, .124), gap=.090, tilt=9)
    for part in face_eyes(body, **eye, style='bead', iris='#7a3b28', pupil='#2a0f0c', rim='#2a0f0c', offset=.0016):
        m.add(part)
    eyes_paint(m, lens_eye, ball='#3a1712', low='#84432f', rim='#2a0f0c', wide=.74, inward=.16, line=.12, cut=.95)
    big = {**eye, 'size': (.114, .142)}                      # 眼皮比眼睛大一圈：从正前方看，眼睛内下角也盖得住
    for layer in (face_lids, face_hit_patch, face_faint_patch):
        m.add(layer(m, body, **big, skin_col=MINT, line_col=INK))
    k = .87
    sc = lambda rows: [(x * k, y * k) for x, y in rows]
    m.add(face_draw(body, (0, -.25, .626), [
        ('line', sc([(-.088, .022), (-.066, -.002), (-.030, -.014), (.012, -.016), (.052, -.006), (.080, .014), (.096, .036)]), .0080, INK),
        ('line', sc([(.080, .038), (.106, .026)]), .0056, INK),
        ('fill', sc([(-.050, -.008), (-.022, -.014), (-.038, -.042)]), '#fffdf6'),
        ('line', sc([(-.050, -.008), (-.038, -.042), (-.022, -.014)]), .0034, INK),
        ('line', sc([(-.040, .046), (-.030, .037)]), .0080, INK), ('line', sc([(.040, .046), (.030, .037)]), .0080, INK)],
        offset=.0018, n=10))

    # 头顶的冠：正中一瓣最大、从两眼中间的额头上长出来往后仰；两边的一对比一对靠后、一对比一对往外倒，
    # 面朝外侧转过去，从侧面看也是一片一片的花瓣
    petal(m, 'crest0', (0, -.132, .782), (0, .34, .94), (0, -1, .36), .255, .140, 'head', tris=150, thick=.050, bend=-12, big=True)
    for sg in (1, -1):
        petal(m, f'crest{2 - (sg > 0)}', (sg * .070, -.050, .826), (sg * .42, .50, .82), (sg * .72, -.72, .10), .182, .122, 'head', tris=112, thick=.044, bend=-10, big=True)
        petal(m, f'crest{4 - (sg > 0)}', (sg * .118, .030, .782), (sg * .74, .66, .52), (sg * .66, -.72, .10), .165, .112, 'head', tris=112, thick=.042, bend=-10, big=True)
    # 后脑一直到脖子根一排圆圆的鳍，一片挨一片，越往下越小；整排往它自己的左边倒一点（原画斜着看也看得见）
    LEAN = .50
    for i, (y, z, ang, h, w, b) in enumerate(((.118, .820, 38, .128, .110, 'head'), (.172, .738, 66, .120, .104, 'head'),
                                              (.178, .648, 86, .112, .100, 'head'), (.172, .562, 94, .108, .096, 'neck'),
                                              (.160, .474, 100, .104, .092, 'neck'), (.128, .386, 106, .100, .088, 'spine2'), (.082, .306, 106, .090, .080, 'spine2'))):
        petal(m, f'mane{i}', (0, y - .012, z), (LEAN, math.sin(math.radians(ang)), math.cos(math.radians(ang))), (1, -LEAN, 0), h, w, b, tris=56,
              thick=.036 if i < 2 else .032)
    # 盘圈上的黄鳍：圆圆的一片接一片连成花边；脖子后面那一段（骑的人坐的地方）不长
    for i in range(11):
        s, k = 1.22 + .135 * i, 1 - .035 * max(i - 6, 0)
        at, n = p.surf(F(s), (0, 0, 1), .93)
        t = p.tan(F(s))
        part = petal(m, f'fin{i}', at, n + t * .22, np.cross(t, n), .062 * k, .096 * k, 'body', tris=40, thick=.030)
        coil_bones.rigid(part, at)
    # 尾扇：两片薄薄的尖长金瓣，根都收在尾巴尖上，每片三道线；整把扇子朝正面侧过来一点，前面看得见扇面
    end, t = p.at(.985), unit(p.tan(.985) * (1, 1, 0) + (0, 0, .10))
    left = unit(np.cross((0, 0, 1), t)); roll = math.radians(ROLL)
    left = unit(left * math.cos(roll) + np.array((0, 0, math.sin(roll))))
    for i, (turn, L, W) in enumerate(((.40, .310, .168), (-.40, .280, .136))):
        d = unit(t * math.cos(turn) + left * math.sin(turn))
        out = [(-.015, -.050), (.015, -.050), (W * .26, L * .12), (W * .50, L * .36), (W * .46, L * .62), (W * .22, L * .86), (0, L, 1),
               (-W * .24, L * .82), (-W * .45, L * .58), (-W * .46, L * .34), (-W * .24, L * .11)]
        f = Puff(out, at=tuple(end), dir=tuple(d), face=tuple(np.cross(t, left)), thick=.024, rim=.008, bend=-8, cup=.02)
        part = slab(f, f'fluke{i}', Skin(SUN, f.half_tint('#f3b93c', [(0, 0), (0, L)], sign=1 if i else -1, alpha=.55, soft=.01), f.edge(AMBER, .006),
                                        *[f.line(AMBER, [(0, -.01), (x * W * .75, L * .42), (x * W * 1.05, L * .82)], .0052)
                                          for x in (-.26, .02, .28)]), 'body', rows=11)
        m.add(part)
        coil_bones.rigid(part, end)
    thin_decals(m, names=('lid', 'face_'))
    cover_lids(m, tuck=.0010, eye=.0034)
    tex_dense(m, {'fin*': .55, 'mane*': .6, 'crest*': .75, 'fluke*': .9})
    strip_unfold(m, body, p, dirs, snake)
    unfold(m)
    coil_anim(m, pegs=(), side=-1, drop=(92, 44, 4), clips=('idle', 'walk', 'attack', 'cast', 'hit', 'happy'))
    return sea_moves(m, coil_bones, dict(lean=16, H=.27, wave=38, seat=.60, tip=.08, base=.150, uncoil=True), idle=((-1, 9, 0, 2), (-2, 6, .6, 2)))
