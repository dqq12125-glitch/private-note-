# 冰雹龙：头上一圈浅蓝冰晶、脖子和尾巴上的深蓝晶石、放大一半的蝠翼，背中间留给人坐
# 本文件里的 extra_clips / Pose 这几个小工具同批另外四只也用（飞、滑翔这些多出来的动作）
from kit import *
from kit import anim as _anim
from kit.anim import _ClipWriter
from kit.motion import add_turn
from kit.parts import _tube_mesh, _wrap_part
from mathutils import Matrix, Quaternion, Vector
from mons._re28 import plate, lift_eyes, turns, low_lift

BODY, SHADE, LIGHT, INK = '#7dd1f2', '#4f9fd0', '#d8f3fd', '#3c2218'
ICE, NAVY, MEMB = '#a9e6f7', '#3d4a9c', '#9bd3ee'
TAIL = [(0, .150, .31, .112), (.020, .270, .255, .086), (.088, .362, .228, .069), (.185, .425, .252, .054),
        (.270, .440, .322, .043), (.316, .425, .405, .032), (.320, .408, .480, .018)]


# ---------- 多出来的动作（同批共用） ----------

def extra_clips(m, fn):
    """做完 happy 以后接着写别的动作：fn(info) 里自己建 Pose 写帧"""
    def hook(cw):
        if cw.name == 'happy':
            fn(cw.info)
    return clip_tweak(m, hook)


def Q(axis, deg):
    return Quaternion(Vector(axis), np.radians(deg))


def mx(v, s):
    return Vector((v[0] * s, v[1], v[2]))


def _basis(a, c):
    a = Vector(a).normalized()
    c = Vector(c)
    c = (c - a * c.dot(a)).normalized()
    return Matrix((a, c, a.cross(c))).transposed()


def aim(rest_a, rest_c, a, c):
    """把绑定姿势里的（伸展方向 a、后缘方向 c）转到目标方向的世界转动"""
    return (_basis(a, c) @ _basis(rest_a, rest_c).transposed()).to_quaternion()


# ---------- 压发布体积 ----------

def slim(cw):
    """动作多的几只超了发布体积：各根骨头的关键帧统一落在同一组帧上（时间轴能共用一份，JSON 小一大截），
    几乎不动的通道归零（发布时就整条删掉）。要排在踩地、振翅这些补丁后面，所以挂在补丁表的最后"""
    step = getattr(cw.info.mon, 'slim', None)
    if not step:
        return
    n = step.get(cw.name, 3)
    last = cw.span + 1
    grid = sorted(set(range(1, last + 1, n)) | {last})
    for bone, d in cw._data.items():
        if bone.startswith('lid.') or bone in ('prop.hit', 'prop.faint') or not d:
            continue
        have = np.array(sorted(d))
        out = {}
        for f in grid:
            out[f] = dict(d[int(have[np.argmin(np.abs(have - f))])])
        q = np.array([r['q'] for r in out.values()])
        l = np.array([r['l'] for r in out.values()])
        sc = np.array([r['s'] for r in out.values()])
        for r in out.values():
            if np.abs(q[:, 1:]).max() < .012:
                r['q'] = (1., 0., 0., 0.)
            if np.abs(l).max() < .009:
                r['l'] = (0., 0., 0.)
            if np.abs(sc - 1).max() < .055:
                r['s'] = (1., 1., 1.)
        cw._data[bone] = out
        cw._exact_bones.add(bone)             # 这组帧原样写进去、不再各自抽稀：一个动作共用一条时间轴，JSON 又小几 KB
    for bone in list(cw._data):
        d = cw._data[bone]
        # 冰雹龙动作太多：整条砍掉几类看不大出来的通道（尾巴隔一节动、胸不单独动、地面动作里翼梢不单独动）
        if getattr(cw.info.mon, 'lean', False):
            if bone in ('tail2', 'tail4', 'spine2') or (bone == 'head' and cw.name == 'run') or (cw.name in ('attack', 'cast', 'happy', 'hit', 'faint') and bone.startswith('wing.tip')):
                del cw._data[bone]
                continue
            for f, r in d.items():
                if not bone.startswith('lid.'):
                    r['s'] = (1., 1., 1.)
                if bone in ('tail1', 'tail3') and r['q'] != (1., 0., 0., 0.):
                    q = Quaternion(r['q'])
                    r['q'] = tuple(Quaternion((1, 0, 0, 0)).slerp(q, 1.) @ Quaternion((1, 0, 0, 0)).slerp(q, .7))


if not any(f.__name__ == 'slim' for f in _anim.PRE_COMMIT):
    _anim.PRE_COMMIT.append(slim)


class Pose:
    def __init__(self, info, name, span, loop=True):
        self.info, self.span = info, span
        self.a = _ClipWriter(info, name, span, loop=loop)

    def turn(self, f, bone, *qs):
        q = Quaternion((1, 0, 0, 0))
        for k in qs:
            q = k @ q
        if q.w < 0:
            q.negate()
        axis, ang = q.to_axis_angle()
        self.a.set(f, bone, rot=[(tuple(axis), ang)])
        return q

    def move(self, f, bone, v):
        self.a.set(f, bone, loc=tuple(v))

    def root(self, f, pitch, lift, pivot):
        """整只绕 pivot 点往前趴 pitch 度，再抬高 lift；返回 root 的世界转动（翅膀要扣掉它）"""
        q = self.turn(f, 'root', Q((1, 0, 0), pitch))
        p = Vector(pivot)
        self.move(f, 'root', p - q @ p + Vector((0, 0, lift)))
        return q

    def wing(self, f, spec, parent_q, inner, outer):
        """spec = (翼根伸展, 翼根后缘, 翼梢伸展, 翼梢后缘)（+X 那一边的绑定方向）；
        inner / outer = (伸展方向, 后缘方向)，按整个世界说（写 +X 那一边）"""
        for s, k in ((1, 'L'), (-1, 'R')):
            qi = aim(mx(spec[0], s), mx(spec[1], s), mx(inner[0], s), mx(inner[1], s))
            qo = aim(mx(spec[2], s), mx(spec[3], s), mx(outer[0], s), mx(outer[1], s))
            self.turn(f, 'wing.' + k, parent_q.inverted() @ qi)
            self.turn(f, 'wing.tip' + k, qi.inverted() @ qo)

    def done(self):
        self.a.commit()


def span_dir(up, sweep=0.):
    """翅膀平伸：上扬 up 度、后掠 sweep 度"""
    u, s = np.radians(up), np.radians(sweep)
    return (float(np.cos(u) * np.cos(s)), float(np.cos(u) * np.sin(s)), float(np.sin(u)))


# ---------- 翅膀 ----------

WRIST, TIP = (.165, .275), (.63, .175)


def wings(m):
    outline = [(-.045, -.02), (.012, .092), (.080, .190), (*WRIST, 1), (.235, .305), (.32, .320), (.415, .311), (.51, .275), (.58, .228),
               (*TIP, 1), (.560, .160), (.520, .115), (.49, .045, 1), (.435, .112), (.355, .092), (.29, -.04, 1),
               (.240, .045), (.170, .040), (.10, -.085, 1), (.055, -.035), (-.02, -.075)]
    w = Puff(outline, at=(.095, -.07, .448), dir=(.06, .08, 1), face=(.42, -.91, 0), thick=.042, rim=.011,
             cup=.05, size=.82)
    k = .82
    wr, tp = (WRIST[0] * k, WRIST[1] * k), (TIP[0] * k, TIP[1] * k)
    m.bone('wing.L', 'spine2', w.at(0, 0), w.at(*wr), both=True)
    m.bone('wing.tipL', 'wing.L', w.at(*wr), w.at(*tp))
    m.bone('wing.tipR', 'wing.R', mirror(w.at(*wr)), mirror(w.at(*tp)))

    def pts(a):
        return [(x * k, y * k) for x, y in a]
    layers = [w.along(ICE, .7, 1.), w.line('#79bbe2', pts([(.16, .25), (.30, .17), (.47, .05)]), .016),
              w.line('#79bbe2', pts([(.16, .25), (.23, .12), (.29, -.035)]), .016),
              w.line('#79bbe2', pts([(.15, .22), (.11, .08), (.10, -.075)]), .013),
              w.edge(SHADE, .013),
              # 胳膊和长指头：浅蓝的一条一直铺到边，上沿的深线就是描边那一道，里面那条细线分开骨头和膜
              w.line('#3f87b8', pts([(-.01, .01), (.055, .125), (.150, .255), (.235, .290), (.32, .304), (.415, .295), (.51, .259), (.60, .195)]), .034, taper=False),
              w.line(BODY, pts([(-.01, .01), (.055, .125), (.150, .255), (.235, .290), (.32, .304), (.415, .295), (.51, .259), (.60, .195)]), .029, taper=False)]
    part = plate(w, 'wing.L', Skin(MEMB, *layers), bone='wing.L', eps=.0022, grid=.10, maxseg=.07, inset=.014)
    x, y, _ = w.local(part.v)
    f = smoothstep(wr[0] - .075, wr[0] + .085, x + .12 * (y - wr[1]))
    part.w = {'wing.L': 1 - f, 'wing.tipL': f}
    add_lr(m, part)
    claw = prism_pts(w.at(wr[0], wr[1] + .006), np.asarray(w.at(wr[0] - .015, wr[1] + .1)) - np.asarray(w.at(wr[0], wr[1])),
                     .075, .026, sides=4, tip=.6, bury=.02)
    for p in flat_part('wclaw.L', [claw], ICE, hi='#e9fbff', lo='#5fa9d6', bone='wing.L', both=True):
        if p.name.endswith('.R'):
            p.bone = 'wing.R'
        m.add(p)
    a = Vector(w.at(*wr)) - Vector(w.at(0, 0))
    b = Vector(w.at(*tp)) - Vector(w.at(*wr))
    # 翼根后缘 = 剪影里的 +x（膜在臂骨外侧），翼梢后缘 = 剪影里的 -y（膜在指骨下面）
    c1 = Vector(w.at(.3, 0)) - Vector(w.at(0, 0))
    c2 = Vector(w.at(wr[0], 0)) - Vector(w.at(wr[0], .3))
    return (tuple(a), tuple(c1), tuple(b), tuple(c2))


# ---------- 动作 ----------

def legs(P, f, front, back, spread=0.):
    for s, k in ((1, 'l'), (-1, 'r')):
        P.turn(f, 'leg.f' + k, Q((1, 0, 0), front(s)), Q((0, 1, 0), -s * spread))
        P.turn(f, 'leg.b' + k, Q((1, 0, 0), back(s)), Q((0, 1, 0), -s * spread))


def tail_wave(P, f, t, amp, lift=0., n=4, axis=(0, 0, 1)):
    for i in range(n):
        P.turn(f, 'tail%d' % (i + 1), Q(axis, amp * np.sin(t - i * .9)), Q((1, 0, 0), lift if i == 0 else 0))


def clips(spec):
    def make(info):
        pivot = (0, .03, .34)
        fwd = (0, 1, 0)
        # 扇翅
        P = Pose(info, 'fly', 30)
        for f in range(1, 32):
            t = (f - 1) / 30 * 2 * np.pi
            q = P.root(f, 0, .28 + .035 * np.cos(t), pivot)
            P.wing(f, spec, q, (span_dir(12 + 34 * np.sin(t), 8), fwd), (span_dir(6 + 50 * np.sin(t - .9), 14), fwd))
            legs(P, f, lambda s: 48 + 6 * np.sin(t - .5), lambda s: 58 + 7 * np.sin(t - 1.), spread=8)
            P.turn(f, 'neck', Q((1, 0, 0), 9 + 3 * np.sin(t)))
            P.turn(f, 'head', Q((1, 0, 0), -7 - 3 * np.sin(t - .4)))
            tail_wave(P, f, t, 3, lift=-4, axis=(1, 0, 0))
        P.done()
        # 滑翔
        P = Pose(info, 'glide', 66)
        for f in range(1, 68):
            t = (f - 1) / 66 * 2 * np.pi
            q = P.root(f, 3, .30 + .022 * np.sin(t), pivot)
            P.wing(f, spec, q, (span_dir(11 + 2 * np.sin(t), 8), fwd), (span_dir(5 + 3 * np.sin(t - 1), 16), fwd))
            legs(P, f, lambda s: 58, lambda s: 66, spread=6)
            P.turn(f, 'neck', Q((1, 0, 0), 8))
            P.turn(f, 'head', Q((1, 0, 0), -9))
            tail_wave(P, f, t, 4)
        P.done()
        # 游：翅膀收在背侧，四脚划水，尾巴左右摆
        P = Pose(info, 'swim', 36)
        for f in range(1, 38):
            t = (f - 1) / 36 * 2 * np.pi
            q = P.root(f, 2 + 2 * np.sin(t), .03 + .018 * np.sin(t * 2), pivot)
            P.wing(f, spec, q, (FOLD_IN[0], FOLD_IN[1]), (FOLD_OUT[0], FOLD_OUT[1]))
            legs(P, f, lambda s: 14 + 34 * np.sin(t + (0 if s > 0 else np.pi)),
                 lambda s: 20 + 34 * np.sin(t + (np.pi if s > 0 else 0)), spread=7)
            P.turn(f, 'neck', Q((1, 0, 0), 6))
            P.turn(f, 'head', Q((1, 0, 0), -6), Q((0, 0, 1), 4 * np.sin(t)))
            tail_wave(P, f, t, 10)
        P.done()
        # 蹲下让人上来：停在最低处
        P = Pose(info, 'kneel', 24, loop=False)
        for f in range(1, 26):
            k = smoothstep(0, 1, (f - 1) / 21.)
            k = float(k)
            P.move(f, 'root', (0, 0, -.134 * k))
            for s, n in ((1, 'l'), (-1, 'r')):
                # 前腿往前伸、后腿往前蜷，脚掌抬回地面高度
                P.turn(f, 'leg.f' + n, Q((1, 0, 0), -64 * k), Q((0, 1, 0), -s * 12 * k))
                P.turn(f, 'leg.b' + n, Q((1, 0, 0), -26 * k), Q((0, 1, 0), -s * 30 * k))
                P.move(f, 'leg.f' + n, (0, 0, -.004 * k))
                P.move(f, 'leg.b' + n, (s * .012 * k, .01 * k, .068 * k))
            # 翅膀往后收一点、仍旧抬着，不挡人上背
            P.wing(f, spec, Quaternion((1, 0, 0, 0)),
                   (Vector(spec[0]).normalized().lerp(Vector((.55, .50, .67)), k),
                    Vector(spec[1]).normalized().lerp(Vector((.2, .8, -.57)), k)),
                   (Vector(spec[2]).normalized().lerp(Vector((.45, .89, -.05)), k),
                    Vector(spec[3]).normalized().lerp(Vector((.1, -.05, -.99)), k)))
            P.turn(f, 'neck', Q((1, 0, 0), 8 * k))
            P.turn(f, 'head', Q((1, 0, 0), -4 * k))
            tail_wave(P, f, 0, 0, lift=5 * k, n=1, axis=(1, 0, 0))
        P.done()
        # 收翅：走窄处用
        P = Pose(info, 'tuck', 60)
        for f in range(1, 62):
            t = (f - 1) / 60 * 2 * np.pi
            P.wing(f, spec, Quaternion((1, 0, 0, 0)), (FOLD_IN[0], FOLD_IN[1]),
                   ((FOLD_OUT[0][0] + .02 * np.sin(t), FOLD_OUT[0][1], FOLD_OUT[0][2]), FOLD_OUT[1]))
            P.turn(f, 'head', Q((1, 0, 0), 2 * np.sin(t)))
            tail_wave(P, f, t, 3)
        P.done()
    return make


# 收翅：胳膊往后上方，长指头在腕子那里折回来贴着身侧往后下方（翅尖停在尾巴晶石前面）
FOLD_IN = ((.34, .56, .76), (.15, .66, -.74))
FOLD_OUT = ((.15, .60, -.78), (0, -.77, -.62))


def firm_head(body, z0, z1, back=0.):
    """脸上（z1 以上）的皮百分之百跟头走，嘴和眼睛贴片就不会陷进去；过渡留在脖子那一圈，背后可以高一点（back）"""
    v = np.asarray(body.v)
    h = smoothstep(z0, z1, v[:, 2] - back * smoothstep(-.02, .10, v[:, 1]))
    w = {b: np.asarray(a, float).copy() for b, a in body.w.items()}
    rest = sum(a for b, a in w.items() if b != 'head')
    for b in w:
        if b != 'head':
            w[b] = np.where(rest > 1e-4, w[b] / np.maximum(rest, 1e-4), 1. if b == 'body' else 0.) * (1 - h)
    w['head'] = h
    body.w = w


def hind_wing(m, part, root, end):
    """后翅自己一根骨头（接在前翅骨头上：平时跟着前翅走，飞的时候单独摆），左右各一片"""
    m.bone('wing.hindL', 'wing.L', tuple(root), tuple(end))
    m.bone('wing.hindR', 'wing.R', mirror(root), mirror(end))
    part.w, part.bone = None, 'wing.hindL'


def flap_pair(P, f, sweep, up, up_hind, tip, lean=0.):
    """两对翅的一帧：前翅往后掠 sweep 度、抬 up 度，后翅抬 up_hind 度（都是相对站着的样子），翅梢再多抬 tip 度；
    lean = 两片翅面都再往前趴几度（正：下缘往后；负：下缘往前），前后翅错开就不会互相穿"""
    for s, k in ((1, 'L'), (-1, 'R')):
        qz = Q((0, 0, 1), s * sweep)
        qx = Q((1, 0, 0), lean)
        a, b = qx @ Q((0, 1, 0), -s * up) @ qz, qx @ Q((0, 1, 0), -s * up_hind) @ qz
        P.turn(f, 'wing.' + k, a)
        P.turn(f, 'wing.hind' + k, a.inverted() @ b)
        P.turn(f, 'wing.tip' + k, Q((0, 1, 0), -s * tip))


def rest_hind(cw):
    # 后翅只有飞和滑翔时单独动，别的动作里整条不写（省字节）
    if cw.name not in ('fly', 'glide'):
        cw._data.pop('wing.hindL', None)
        cw._data.pop('wing.hindR', None)


def cast_open(cw, out, back, tips=0.):
    """放招：默认那套是翅膀往中间合，会穿过头、互相穿。换成蓄力时微微收、放出去时往外往后张开：
    out = 往外放低几度，back = 往后掠几度，tips = 翅梢再多张几度"""
    if cw.name != 'cast':
        return
    for f in range(1, cw.span + 2):
        s = float(np.interp(f, [1, 10, 13, 16, 21, cw.span + 1], [0, -.18, .8, 1, .8, 0]))
        for bone in cw.info.wings_inner + cw.info.wings_outer:
            sd = cw.info.side(bone)
            if bone in cw.info.wings_inner:
                cw.set(f, bone, rot=[((0, 1, 0), sd * np.radians(out * s)), ((0, 0, 1), sd * np.radians(back * s))])
            else:
                cw.set(f, bone, rot=[((0, 1, 0), sd * np.radians(tips * s))])


def short_steps(cw):
    """跑和游：后腿往前迈、前腿往后甩都收一截，前后脚掌不会碰到一起"""
    cut = {'run': (.55, .72), 'swim': (.50, .70), 'walk': (.85, .90)}.get(cw.name)
    if cut is None:
        return
    if cw.name == 'run':                                     # 整只抬高一点：关键帧隔两帧才记一次，中间插出来的脚也不会穿地
        for f in range(1, cw.span + 2):
            rec = cw._slot('root', f)
            rec['l'] = tuple(a + b for a, b in zip(rec['l'], cw.info.local_vec('root', (0, 0, .016))))
    for k, amt, sign in (('leg.bl', cut[0], -1), ('leg.br', cut[0], -1), ('leg.fl', cut[1], 1), ('leg.fr', cut[1], 1)):
        if k not in cw._data:
            continue
        R = cw.info.bone_map[k].matrix_local.to_quaternion()
        for f in cw._data[k]:
            q = R @ Quaternion(cw._data[k][f]['q']) @ R.inverted()
            a = np.degrees(2 * np.arctan2(q.x, q.w))
            a = (a + 180) % 360 - 180
            if a * sign > 0:
                add_turn(cw, k, f, (1, 0, 0), a * (amt - 1))


def ground_wings(cw):
    cast_open(cw, 0, 24)
    # 地面动作里翼梢不单独乱甩
    if cw.name in ('idle', 'walk', 'run'):
        for k in ('L', 'R'):
            for f in range(1, cw.span + 2):
                cw.set(f, 'wing.tip' + k, rot=[])
                cw.set(f, 'wing.' + k, rot=[((0, 1, 0), (-1 if k == 'L' else 1) *
                                            np.radians((3 if cw.name == 'idle' else 7) * np.sin(2 * np.pi * (f - 1) / cw.span)))])


# ---------- 身子 ----------

def crystal(name, rows, col, hi, lo, bone):
    return flat_part(name, [prism_pts(at, v, h, r, sides=4, tip=.55, bury=.025, roll=roll, jit=.06)
                            for at, v, h, r, roll in rows], col, hi=hi, lo=lo, bone=bone, sharp=22)


def proud_eye(side=1, size=128, aa=4):
    """又凶又得意的眼睛：上眼皮往鼻子那边压下去，皮上面贴着一块浅色的短眉包"""
    from kit.face import VectorCanvas
    cv = VectorCanvas(size, size, aa=aa)
    s = 1. if side >= 0 else -1.
    r, cut, slope = .87, .30, .62
    y = lambda x: cut + slope * x                       # x 按这只眼睛自己的内外：负的朝鼻子
    base = cv.sd_ellipse(0., -.03, r * .92, r)
    eye = cv.sub(base, -cv.sd_halfplane(0., cut, -s * slope, 1.), k=.05)
    cv.fill(eye, '#ffffff')
    cv.push_clip(eye)
    ix, iy, ir = -s * .08, -.11, .70
    cv.fill(cv.sd_ellipse(ix, iy, ir * .90, ir), '#5b9ac6')
    cv.fill(cv.sd_ellipse(ix, iy - ir * .48, ir * .66, ir * .40), '#a5d3ec', alpha=.9, soft=.05)
    cv.fill(cv.sd_ellipse(ix, iy + ir * .08, ir * .50, ir * .60), '#122840')
    cv.fill(cv.sd_ellipse(ix - .19, iy + .24, .19, .17), '#ffffff')
    cv.fill(cv.sd_ellipse(ix + .22, iy - .22, .075, .065), '#ffffff', alpha=.9)
    cv.pop_clip()
    cv.stroke(eye, INK, width=.085)
    # 眼皮粗线：过了内眼角再往鼻子拐下去一点，像皱着眉
    cv.stroke_curve([(s * x, z) for x, z in [(-.93, y(-.93) - .06), (-.55, y(-.55) + .0), (0., y(0.) + .03), (.50, y(.50) + .0), (.88, y(.80) - .12)]],
                    INK, w0=.17, w1=.17, taper=.3, samples=24)
    # 眉包：短、粗、浅色
    cv.fill(cv.sd_ellipse(-s * .42, y(-.42) + .34, .33, .155, rot=s * 32.), '#d3f1fc')
    return cv.render()


def build():
    m = Mon('hailwing', gait='quad', habit='look', energy=.86, heaviness=1.12, wing_speed=.6, tail_wag=.5,
            attack_style='lunge', idle_sec=2.8, plant=True)
    quad_rig(m, hip=(0, .135, .31), chest=(0, -.11, .34), neck=(0, -.19, .50), top=(0, -.30, .90),
             legs=(.14, -.13, .15, .28))
    t = Path(TAIL)
    bones = t.chain(m, 'tail', .06, 1., 4, parent='body')
    c = Clay(k=.043)
    c.tube([(0, .145, .310), (0, .02, .312), (0, -.11, .325)], r=[.138, .150, .156], bones=['body', 'spine2'], name='trunk')
    c.ell((0, .010, .392), (.128, .15, .066), bone='body', k=.05, name='saddle')
    c.ell((0, -.15, .352), (.150, .145, .165), bone='spine2', name='chest')
    c.tube([(0, -.165, .39), (0, -.205, .50), (0, -.255, .60)], r=[.122, .102, .098], bones=['neck', 'head'], name='neck')
    c.ell((0, -.269, .695), (.214, .188, .178), bone='head', name='head')
    c.ell((.082, -.290, .604), (.140, .130, .094), bone='head', both=True, k=.045, name='cheek')
    c.ell((0, -.438, .562), (.114, .122, .080), bone='head', k=.028, name='snout')
    c.ell((0, -.366, .524), (.118, .120, .050), bone='head', k=.05, name='jaw')
    pf = leg(c, (.130, -.125, .27), (.170, -.168, 0), r=(.096, .072), paw=(.088, .104, .056), bone='leg.fl', name='leg.fl')
    pb = leg(c, (.132, .132, .28), (.172, .128, 0), knee=(.178, .184, .13), r=(.092, .066), paw=(.086, .102, .054),
             bone='leg.bl', name='leg.bl')
    c.ell((.122, .137, .268), (.074, .096, .104), bone='leg.bl', both=True, k=.03, name='thigh')
    front = [c.prim_id(k) for k in ('neck', 'chest', 'trunk')]
    skin = Skin(BODY,
                gradient(SHADE, axis=(0, 0, -1), lo=-.16, hi=-.02),
                # 肚皮分两块涂：下半截能一直涂到肚子底下，上半截只涂前胸（不然会从背上透出一块白）
                patch(LIGHT, shape='front', c=(0, 0, 0), depth=.02,
                      poly=smooth_poly([(0, .14), (.062, .17), (.092, .26), (.099, .345), (.095, .385, 1), (0, .385, 1)], sym=True)),
                patch(LIGHT, shape='front', c=(0, 0, 0), depth=-.14,
                      poly=smooth_poly([(0, .355, 1), (.0985, .355, 1), (.088, .41), (.075, .46), (.066, .495), (0, .508)], sym=True)),
                patch(LIGHT, shape='front', c=(0, 0, 0), depth=-.275,
                      poly=smooth_poly([(0, .445), (.102, .460), (.178, .520), (.200, .585), (.178, .615), (.135, .600), (.100, .556),
                                        (.055, .524), (0, .517)], sym=True)),
                patch(LIGHT, c=(0, -.385, .478), r=(.148, .155, .040)),
                shade=.12)
    body = m.add(c.build('body', skin, tris=1040, face=False))

    # 脸
    face(m, body, style='bead', at=(0, -.42, .667), size=(.136, .138), gap=.114, tilt=0,      # 宽高几乎一样：贴片才是正的，压下来的眼皮不会被转平
         iris='#4a86b4', pupil='#13293f', rim=INK, mouth=None, cheek=None, skin_col=BODY)
    eyes_paint(m, painter=proud_eye)
    lift_eyes(m, .003)
    m.add(face_draw(body, (0, -.52, .541), [
        ('fill', [(.034, -.016), (.070, -.012), (.055, -.056)], '#ffffff'),
        ('line', [(.034, -.016), (.055, -.056), (.070, -.012)], .005, INK),
        ('line', [(-.086, .010), (-.048, -.012), (.008, -.018), (.060, -.010), (.086, .006), (.100, .024)], .0085, INK)],
        n=10, offset=.0045))
    m.add(face_draw(body, (0, -.54, .583), [
        ('oval', (-.043, 0, .0105, .0075), INK), ('oval', (.043, 0, .0105, .0075), INK)], name='nose', n=6, offset=.0065))

    # 头上的浅蓝冰晶（长角往后上方，小晶石在额头和腮边）
    rows = [((.095, -.210, .785), (.74, .40, .80), .335, .058, 20),            # 最长的一对：往两边后上方
            ((.050, -.245, .822), (.34, -.04, 1), .120, .034, 10),             # 中间高角旁边的矮晶
            ((.122, -.318, .772), (.66, -.20, .90), .066, .024, 30),           # 两边太阳穴前面的小晶石
            ((.155, -.185, .722), (1, .46, .34), .200, .044, 40),
            ((.163, -.225, .648), (1, .24, -.04), .082, .027, 10),
            ((.150, -.222, .588), (1, .25, -.40), .110, .030, 30)]
    both = rows + [((-x, y, z), (-vx, vy, vz), h, r, -roll) for (x, y, z), (vx, vy, vz), h, r, roll in rows]
    both += [((0, -.255, .822), (0, .16, 1), .225, .056, 36), ((0, -.392, .742), (0, -.42, 1), .088, .028, 0)]   # 正中一颗高的、眉心上方一颗小角
    # 跟着头一起放大（绕脖子根）；后脑勺那颗短一点、朝上，不戳到骑的人
    both = [((x * 1.17, -.235 + (y + .235) * 1.15, .60 + (z - .60) * 1.165), v, h * 1.07, r * 1.12, roll)
            for (x, y, z), v, h, r, roll in both]
    both.append(((0, -.105, .742), (0, .75, .75), .095, .038, 36))
    m.add(crystal('horns', both, '#92d9f1', '#cbf1fc', '#529fd0', 'head'))

    # 脖子后面的深蓝晶石（原来翅膀后到屁股那一排搬到这里和尾巴上）
    m.add(crystal('nape', [((0, -.106, .612), (0, 1, .55), .078, .034, 45), ((0, -.095, .53), (0, 1, .7), .095, .040, 45),
                           ((.045, -.085, .50), (.6, .9, .75), .062, .026, 0), ((-.045, -.085, .50), (-.6, .9, .75), .062, .026, 0)],
                  NAVY, '#8fa0e8', '#27306c', 'neck'))
    for i, f in enumerate((.17, .28, .39, .50, .61, .71)):
        k = int(np.searchsorted([.06 + (.94 / 4) * j for j in range(1, 4)], f))
        p, n = t.surf(f, (0, 0, 1) if f < .7 else (0, 1, .5), .7)
        p, n = np.asarray(p), np.asarray(n)
        h = .105 - .007 * i
        m.add(crystal('tspike%d' % i, [(p, n + (0, .25, .1), h, .038 - .002 * i, 45),
                                       (p + (.022, .02, -.008), n + (.6, .5, 0), h * .6, .022, 0)],
                      NAVY, '#8fa0e8', '#27306c', bones[k]))
    end = np.array(TAIL[-2][:3])
    fan = [(end + (0, .005, .005), v, h, r, i * 30) for i, (v, h, r) in enumerate([
        ((-.05, -.15, 1), .20, .042), ((.55, .15, .85), .16, .036), ((-.6, .15, .8), .15, .034),
        ((.2, .8, .7), .165, .036), ((-.15, 1, .1), .12, .030), ((.85, .4, .25), .11, .028),
        ((-.3, -.65, .75), .11, .028)])]
    m.add(crystal('fan', fan, NAVY, '#8fa0e8', '#27306c', bones[-1]))

    m.add(limb(body, [p[:3] for p in TAIL], r=[p[3] for p in TAIL], bones=bones, name='tail',
               skin=Skin(BODY, tube_belly(LIGHT, t, [(0, (0, 0, -1)), (.5, (.25, 0, -1)), (1, (1, -.15, -.5))], width=62,
                                          edge=SHADE, edge_w=.006),
                         gradient(BODY, axis=(0, 0, 1), lo=.345, hi=.400)),       # 尾巴尖是蓝的（原画），不从晶石里露白
               tris=200, reach=.05, until=.28))

    # 冰白的圆爪
    for bone, p in (('leg.fl', pf), ('leg.bl', pb)):
        for s, n in ((1, bone), (-1, bone[:-1] + 'r')):
            nails = []
            for i in (-1, 0, 1):
                at = np.array([s * (p[0] + i * .042), p[1] - .078 + .017 * abs(i), .030])
                nails.append(prism_pts(at, (s * .22 * i, -1, -.34), .052, (.023, .022), sides=4, tip=.8, bury=.022, jit=.02))
            m.add(flat_part('nail' + n, nails, '#e6f8ff', hi='#ffffff', lo='#8cc6e4', bone=n, sharp=64))

    m.lean = True
    m.slim = {'idle': 6, 'walk': 2, 'run': 2, 'fly': 3, 'glide': 6, 'swim': 3, 'tuck': 8, 'kneel': 3, 'faint': 2,
              'attack': 2, 'cast': 2, 'hit': 2, 'happy': 2}
    spec = wings(m)
    tex_dense(m, {'wing*': .9, 'tail': .6, 'body': .8, 'horns': .6})
    clip_tweak(m, short_steps)
    clip_tweak(m, ground_wings)
    return extra_clips(m, clips(spec))
