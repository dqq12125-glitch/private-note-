# 海藻漂流客：绿色的大海蛇盘在水里——头顶一片大叶子、脖子背后两排海藻叶、盘圈上一簇簇青蓝水纹、
# 浅灰绿的下巴和肚皮、尾巴翘起来顶着一丛大叶子。叶子后面那一段身子是光的，孩子能坐
import math
import numpy as np
from kit import *
from mons._mon34 import navy_eye
from mons._mon34 import thin_decals, unfold
from mons._re37 import SeaTube, sea_moves, slab, strip_unfold
from mons._sea37 import *

GREEN, DEEP, BELLY, GREY, INK = '#47a452', '#317f49', '#d3e0d0', '#93a9a0', '#173a24'
CYAN, CYAN2 = '#2fbccb', '#1e8fa6'
LEAF, LEAFD, LEAFL, VEIN = '#54ab50', '#378646', '#7cc862', '#24592b'
# 一条中线从头走到尾：S 形的脖子 → 胸口往前挺 → 从胸口前面往左边绕出一个圈（圈中间看得见洞）→ 从脖子背后抬高一点穿过去
# → 右边再绕一个圈 → 最后面 → 尾巴细细地弯上来。脖子和盘圈是同一根管子，身子拉直的时候颈根那里就没有接缝
NECK = [(0, -.022, .690, .078), (0, .030, .590, .084), (0, .024, .480, .088), (0, -.038, .370, .097), (0, -.092, .270, .109), (.010, -.118, .180, .117)]
# 盘圈照原画的斜侧面排：r = 画面上往右多远，v = 往看画的人这边多远（镜头在它左前方 30 度）
_C, _S = math.cos(math.radians(30)), math.sin(math.radians(30))
_g = lambda rows: [(r * _C + v * _S, r * _S - v * _C, z, rad) for r, v, z, rad in rows]
LOOP = _g([(.10, .080, .125, .115), (.22, .050, .108, .106), (.335, -.020, .104, .100), (.385, -.125, .115, .098), (.33, -.225, .155, .098),
           (.20, -.270, .180, .098), (.03, -.275, .168, .098), (-.13, -.245, .117, .098), (-.260, -.260, .098, .096), (-.315, -.350, .106, .093),
           (-.250, -.440, .125, .089), (-.08, -.490, .108, .087), (.14, -.490, .090, .084), (.34, -.470, .086, .080)])
TAIL = _g([(.470, -.440, .128, .070), (.495, -.430, .225, .056), (.440, -.430, .335, .042), (.395, -.430, .425, .031), (.405, -.430, .500, .021)])
SNAKE = NECK + LOOP + TAIL
ROLL = 90.
ROOT = .600                                                  # 颈根离下巴多远（沿中线，米）
MASK = [(0, .540), (.075, .556), (.142, .592), (.200, .640), (.198, .690), (.150, .692), (.100, .689), (.068, .698), (.040, .724), (0, .733)]   # 横坐标是绕脑袋走的弧长


def kelp_leaf(m, name, at, axis, face, length, width, bone, stalk=.03, sw=.009, col=LEAF, dark=LEAFD, edge=LEAFL, vein=VEIN,
              rows=10, bend=-9., cup=.05, thick=.028, lean=.16, notch=False, vein_w=.0055, tint=1):
    """原画的叶子：细柄、圆圆的叶根、肚子在下面三分之一、往上顺顺地收成一个尖，尖往一边弯。notch = 两边各豁一个小口（尾巴尖那片）"""
    L, w, s = float(length), float(width) / 2, float(stalk)
    q = lambda x, y, *k: (x * w + lean * L * max(y, 0) ** 2.2, s + y * L, *k)
    rt = [(.26, .012), (.60, .075), (.88, .19), (.99, .33), (.90, .50), (.66, .69), (.36, .86), (.14, .97)]
    lf = [(-.14, .97), (-.38, .85), (-.70, .67), (-.93, .47), (-.99, .31), (-.86, .17), (-.58, .065), (-.26, .012)]
    if notch:
        rt = [(.26, .012), (.62, .08), (.90, .20), (1.16, .335, 1), (.95, .37), (.88, .52), (.66, .70), (.36, .87), (.14, .98)]
        lf = [(-.16, .98), (-.46, .87), (-.80, .69), (-1.14, .545, 1), (-.96, .44), (-1.0, .30), (-.86, .17), (-.58, .065), (-.26, .012)]
    out = [(-sw, -.012, 1), (sw, -.012, 1), (sw, s * .75)] + [q(*p) for p in rt] + [q(0, 1.10, 1)] + [q(*p) for p in lf] + [(-sw, s * .75)]
    f = Puff(out, at=tuple(at), dir=tuple(axis), face=tuple(face), thick=thick, rim=min(.0085, thick * .32), puff_w=w * .55, bend=bend, cup=cup)
    mid = [q(0, y)[:2] for y in (.0, .3, .6, .92)]
    lays = [f.half_tint(dark, [(0, -.02), (0, s)] + mid[1:], sign=tint, alpha=.75), f.edge(edge, .0075, alpha=.85),
            f.line(vein, [(0, -.01), (0, s * .6)] + mid, vein_w, taper=False)]
    return m.add(slab(f, name, Skin(col, *lays), bone, rows=rows, lanes=4))


def build():
    m = Mon('kelpdrifter', gait='slither', energy=.74, tail_wag=.32, ear_soft=.6, attack_style='lunge', tex_size=512)
    m.bone('body', None, (0, -.095, .07), (0, -.095, .265))
    m.bone('spine2', 'body', (0, -.095, .265), (0, -.005, .420))
    m.bone('neck', 'spine2', (0, -.005, .420), (0, .030, .585))
    m.bone('head', 'neck', (0, .030, .585), (0, -.030, .830))
    total = Path(SNAKE, n=300).L
    F = lambda s: s / total                                  # 从下巴往后走多少米 → 弧长比例
    out = (_C, _S, 0)                                        # 尾巴翘起来以后肚皮朝画面右边
    dirs = [(0, (0, -1, 0)), (F(.32), (0, -1, -.05)), (F(.46), (-.05, -.95, -.30)), (F(.58), (-.45, -.70, -.55)), (F(.69), (-.15, -.30, -.95)), (F(.82), (0, 0, -1)), (F(2.62), (0, 0, -1)),
            (F(2.80), (out[0], out[1], -.75)), (F(2.92), out), (1, out)]
    # 拉直以后身子往后匀着扭四分之一圈，尾巴尖的大叶子平平摊开（每节最多十来度）
    tube = SeaTube(m, SNAKE, ROOT, n=13, belly=dirs, c=1.1, roll=((0, 0), (.95, 0), (total - ROOT - .12, ROLL)))
    p, coil_bones = tube.p, tube.coil
    c = Clay(k=.03)
    p.tube(c, bones=p.split([(0, 'head'), (F(.10), 'neck'), (F(.24), 'spine2'), (F(.40), 'body')], 80), n=96, name='snake')
    c.ell((0, -.040, .716), (.148, .142, .128), bone='head', name='head')
    c.ell((0, -.108, .662), (.133, .122, .074), bone='head', name='cheek')
    c.ell((0, -.182, .650), (.094, .080, .053), bone='head', name='snout')
    c.ell((.066, -.112, .782), (.052, .060, .042), bone='head', both=True, name='brow.L')          # 眼睛上面微微鼓起的眉骨
    face_ids = [c.prim_id(n) for n in ('head', 'cheek', 'snout', 'brow.L', 'brow.R')]
    snake = c.prim_id('snake')
    # 水纹：绕着两个圈的洞往外散开，中间长两边短，外侧再点两个小点；角度从背脊正中量（度），外侧为正
    splash = [(F(s), *sorted((sg * a, sg * b)), w) for sg, rows in ((-1, ((.66, 30, 100, .95), (.79, -14, 84, 1.15), (.92, -14, 72, 1.15), (1.00, 76, 98, .75), (1.07, -22, 64, 1.10),
                                                                         (1.20, -30, 50, 1.10), (1.29, 24, 46, .60), (1.36, -46, 20, .95))),
                                                                    (1, ((1.74, -10, 70, 1.05), (1.82, 72, 94, .75), (1.89, -14, 76, 1.10), (2.02, -16, 62, 1.05), (2.15, -20, 50, 1.0), (2.28, -30, 34, .9))))
              for s, a, b, w in rows]
    splash += [(F(s), a, b, w) for s, a, b, w in ((2.56, -60, 40, .85), (2.70, -84, 10, .95), (2.82, -84, 16, .90), (2.93, -80, 20, .75), (3.02, -66, 40, .55))]
    sk = Skin(GREEN,
              tube_belly(DEEP, p, dirs, width=[(0, 40), (F(.45), 40), (F(.64), 84), (1, 80)], soft=.012, prim=snake),
              tube_belly(GREY, p, dirs, width=[(0, 40), (F(.42), 44), (F(.64), 62), (F(2.6), 62), (1, 52)], prim=snake),
              tube_crescents(CYAN, p, splash, dirs, w=.048, power=.6, var=.08, seed=4, prim=snake),
              # 脖子两边各五道，斜着从背后往肚皮边上走
              *[tube_crescents(CYAN, p, [(F(s), *sorted((sg * 36, sg * b)), w) for s, b, w in
                                         ((.075, 98, .85), (.165, 106, 1.), (.255, 112, 1.05), (.345, 114, 1.), (.430, 108, .85))],
                               dirs, w=.034, power=.62, slant=sg * .030, var=.06, seed=2, prim=snake) for sg in (1, -1)],
              tube_belly(BELLY, p, dirs, width=[(0, 66), (F(.22), 60), (F(.44), 56), (F(.58), 58), (F(.70), 30), (F(.80), 0), (1, 0)], edge=DEEP,
                         edge_w=.008, f1=F(.80), prim=snake),
              wrap_mask(BELLY, MASK, cy=-.045, R=.145, prim=face_ids),
              # 额头到头顶的三道青纹
              strokes(CYAN, [[(0, -.175, .795), (0, -.140, .830), (0, -.070, .848)]], w=.030, prim=face_ids),
              strokes(CYAN, [[(s * .056, -.165, .795), (s * .084, -.110, .822), (s * .098, -.050, .826)] for s in (1, -1)],
                      w=.018, prim=face_ids))
    body = m.add(c.build('body', sk, tris=2300, face=False, voxel=.01))
    tube.weigh(body)

    eye = dict(at=(0, -.185, .738), size=(.090, .104), gap=.080, tilt=3)
    for part in face_eyes(body, **eye, style='bead', iris='#3c8a3e', pupil=INK, rim=INK, offset=.0016):
        m.add(part)
    eyes_paint(m, navy_eye, ball='#1f5b2b', low='#7cc657', rim=INK, edge='#fbfff6', cut=.80, slope=.10, line=.15,
               fill=(.72, .92), dot=(-.14, .20, .19))
    big = {**eye, 'size': (.104, .118)}                      # 眼皮比眼睛大一圈：眉线的外头那一小截也要盖住
    for layer in (face_lids, face_hit_patch, face_faint_patch):
        m.add(layer(m, body, **big, skin_col=GREEN, line_col=INK))
    k = .80
    m.add(face_draw(body, (0, -.26, .640), [
        ('line', [(x * k, y * k) for x, y in ((-.112, .034), (-.084, .004), (-.040, -.014), (.012, -.018), (.066, -.006), (.106, .020), (.128, .050))], .0078, INK),
        ('line', [(.106 * k, .054 * k), (.138 * k, .040 * k)], .0056, INK),
        ('line', [(-.036, .038), (-.026, .031)], .0088, INK), ('line', [(.036, .038), (.026, .031)], .0088, INK)],
        offset=.0030, n=10))

    # 头顶一片大叶子：细柄弯一下，往它自己的左边躺，正中一道叶脉
    m.bone('ear.L', 'head', (0, -.045, .825), (.09, -.04, .900))
    leaf = dict(col=LEAF, dark=LEAFD, edge=LEAFL, vein=VEIN)
    kelp_leaf(m, 'crown', (-.022, -.048, .826), (.88, .20, .80), (.52, -.80, .30), .215, .150, 'ear.L', stalk=.078, sw=.0105,
               rows=13, bend=6, cup=.05, thick=.030, vein_w=.0065, lean=.22, **leaf)
    # 脖子两边的海藻叶：细柄、一片一片隔开、往后掠、朝前面侧过来，正面、侧面、斜后面看都是叶子，不是一根棍
    for i, (s, sg, length) in enumerate(((.050, 1, .120), (.140, 1, .160), (.235, 1, .160), (.335, 1, .135), (.185, -1, .140), (.290, -1, .125))):
        at, n = p.surf(F(s), (sg * .80, .75, 0), .90)
        kelp_leaf(m, f'kelp{i}', at, (.80, .45, .52) if sg > 0 else (-.86, .02, .56), (sg * .55, -.80, .12), length, length * .58,
                   'head' if s < .07 else 'neck' if s < .24 else 'spine2', stalk=.030, sw=.0085, rows=10, bend=-10, thick=.026,
                   vein_w=.0050, tint=sg, **leaf)
    # 盘圈背上还有两片小的，在能坐的那一段后面
    for i, (s, length, ax) in enumerate(((1.27, .110, (.55, .10, .80)), (1.40, .085, (.10, .25, .95)))):
        at, n = p.surf(F(s), (0, 0, 1), .90)
        part = kelp_leaf(m, f'sprig{i}', at, ax, (.45, -.86, .20), length, length * .60, 'body', stalk=.014, sw=.0085, rows=8, bend=-8,
                          thick=.024, vein_w=.0046, **leaf)
        coil_bones.rigid(part, p.at(F(s)))
    # 尾巴尖：一整片大叶子，两边各一个缺口
    end = p.at(.985)
    part = kelp_leaf(m, 'tip', end + (-.002, 0, -.012), (.52, .04, .85), (.42, -.90, .12), .262, .172, 'body', stalk=.022, sw=.016,
                      rows=15, bend=-10, thick=.030, notch=True, vein_w=.0065, lean=.12, **leaf)
    coil_bones.rigid(part, end)
    cover_lids(m, tuck=.0010, eye=.0026)
    tex_dense(m, {'kelp*': .7, 'sprig*': .6, 'tip*': .8, 'crown': .9})
    strip_unfold(m, body, p, dirs, snake)
    unfold(m)
    coil_anim(m, pegs=(), side=-1, drop=(92, 44, 4), clips=('idle', 'walk', 'attack', 'cast', 'hit', 'happy'))
    # 它只在水里：不要飞和滑翔两条动作；站着的时候尾巴上的大叶子也轻轻晃
    sea_moves(m, coil_bones, dict(lean=15, H=.2, wave=36, seat=.60, tip=.09, base=.135, uncoil=True), skip=('fly', 'glide'),
              idle=((-2, 5, .5, 2), (-1, 8, 0, 2)), axis=(-_S, _C, 0))

    def over(cw):
        # 趴下时尾巴甩过去那一下，大叶子会扫到地面以下 1 厘米：整条身子跟着轻轻抬一点，再落回去
        if cw.name == 'kneel':
            for f in sorted({f for d in cw._data.values() for f in d}):
                a = .016 * math.exp(-(((f - 1) / cw.span - .55) / .17) ** 2)
                rec, lv = cw._slot('root', f), cw.info.local_vec('root', (0, 0, a))
                rec['l'] = (rec['l'][0] + lv.x, rec['l'][1] + lv.y, rec['l'][2] + lv.z)
    return clip_tweak(m, over)
