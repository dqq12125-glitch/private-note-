# 回声岛 · 人的脸：画在头那块皮上（软胶玩具那样，五官是印上去的，不另做小片）
#
# 怎么画：五官先画在一张正方形的矢量画布上（face.py 的 VectorCanvas，x、y 都在 -1..1），
#   再从正前方「印」到头的正面（face_layer：像素的 x、z 落在画布框里、朝前的那面才印），所以从侧面看眼睛自然地变窄。
#   画布框的大小是真实长度（单位和身体一样：身高 = 1），中心在两眼中间往下一点。
#
# 写法 → 做什么
#   F = FaceSpec(b, eye='#5a3a26', lash=False, brow='#3a2a24', mouth='smile', blush=True)   # 一张脸要什么
#   layer = face_layer(F)               # 给 Skin(…) 用的一层（印到头的正面）
#   F.glasses                           # 眼镜：('round', 框色)；镜片的反光画在脸上，框是真的零件（wear.glasses）
#
# 五官的样子（动漫大眼睛，和怪兽的眼睛一个画法：深色外缘、彩色虹膜下半亮、深色瞳孔、两点白高光，主高光都在左上）
#   eye: 虹膜颜色   lash: 外眼角加 2 根睫毛   lid: 上眼线粗细   size: 眼睛多大（1 = 默认）
#   brow: 眉毛颜色（None = 不画）  brow_k: 'soft' 弯眉 / 'flat' 平 / 'up' 往上挑（神气） / 'kind' 往下（和气）
#   mouth: 'smile' 小笑 / 'grin' 张嘴笑 / 'calm' 一条线 / 'o' 小圆口 / None
#   blush: 腮红  nose: 'dot' 小点 / 'line' / None   wrinkle: 老人的眼角细纹
import math
import numpy as np
from .base import F32, rgb, smoothstep
from .face import VectorCanvas

__all__ = ['FaceSpec', 'face_layer', 'paint_face']

_INK = '#3a2622'


def _dk(c, k=.45):
    return tuple(np.clip(rgb(c) * (1 - k), 0, 1))


def _lt(c, k=.45):
    a = rgb(c)
    return tuple(np.clip(a + (1 - a) * k, 0, 1))


class FaceSpec:
    def __init__(self, body, eye='#5a3a26', skin='#ffdcc2', lash=False, lid=1.0, size=1.0, brow=_INK, brow_k='soft',
                 mouth='smile', blush=True, nose='dot', wrinkle=False, gap=1.0, eye_y=0.0, glasses=None, res=640,
                 mouth_w=1.0, lower=True, beard=False):
        h = body.h
        self.body = body
        self.eye, self.skin = eye, skin
        self.lash, self.lid, self.size, self.brow, self.brow_k = lash, lid, size, brow, brow_k
        self.mouth, self.blush, self.nose, self.wrinkle = mouth, blush, nose, wrinkle
        self.glasses, self.res, self.mouth_w, self.lower, self.beard = glasses, res, mouth_w, lower, beard
        # 画布框：中心在眼睛下面一点，宽 = 头宽的 0.92
        hw = body.p['hw'] * h
        self.W = hw * .92
        self.eye_z = body.z['chin'] + h * (.40 + eye_y)        # 眼睛中心的高度（chibi：眼睛在头的偏下一半）
        self.cz = self.eye_z - h * .06
        self.gap = hw * .205 * gap                              # 两眼中心离中线
        self.ex = self.gap
        self.img = None

    # 真实长度 → 画布坐标
    def X(self, x): return x / (self.W / 2)
    def Z(self, z): return (z - self.cz) / (self.W / 2)
    def L(self, l): return l / (self.W / 2)


def _eye(cv, F, side):
    """一只眼睛（side = +1 左眼在 +X，-1 右眼）。画布 x 往右 = 人物自己的左边（+X）。
    和怪兽的眼睛一个画法：虹膜大、顶着上眼线（上面不露眼白），上深下亮，深色大瞳孔，左上一大一小两点高光"""
    h = F.body.h
    s = F.size
    cx, cy = F.X(side * F.ex), F.Z(F.eye_z)
    rx, ry = F.L(h * .092 * s), F.L(h * .122 * s)
    ink = _INK
    # 眼睛的形状：上面平一点的椭圆（外眼角高一点点）
    white = cv.sd_ellipse(cx, cy - ry * .02, rx, ry)
    cv.fill(white, '#fbfaf8')
    irx, iry = rx * .80, ry * .90
    icx, icy = cx + side * rx * .03, cy + ry * .02
    iris = cv.sd_ellipse(icx, icy, irx, iry)
    cv.push_clip(white)
    cv.fill_gradient(iris, _dk(F.eye, .55), _lt(F.eye, .38), p0=(0, icy + iry * .9), p1=(0, icy - iry * .85))
    # 虹膜下半一道亮的月牙
    moon = cv.sub(cv.sd_ellipse(icx, icy - iry * .42, irx * .72, iry * .44), cv.sd_ellipse(icx, icy - iry * .12, irx * .86, iry * .56))
    cv.fill(moon, _lt(F.eye, .62), alpha=.75)
    # 瞳孔
    cv.fill(cv.sd_ellipse(icx, icy + iry * .12, irx * .56, iry * .60), _dk(F.eye, .85))   # 瞳孔大一点（2026-12-19）
    cv.stroke(iris, _dk(F.eye, .70), width=rx * .08)
    # 上眼皮的影子（虹膜上沿压暗一点，看着是眼睛嵌在脸里）
    cv.fill(cv.sd_ellipse(cx, cy + ry * 1.02, rx * 1.2, ry * .34), _dk(F.eye, .6), alpha=.45, soft=ry * .2)
    cv.pop_clip()
    # 上眼线：粗、略弯，外眼角往外甩一点
    lw = rx * .36 * F.lid
    top = [(cx - side * rx * 1.04, cy + ry * .28), (cx - side * rx * .55, cy + ry * .84), (cx + side * rx * .10, cy + ry * .98),
           (cx + side * rx * .78, cy + ry * .80), (cx + side * rx * 1.18, cy + ry * .42)]
    cv.stroke_curve(top, ink, w0=lw * .55, width_fn=lambda t: lw * (0.40 + 0.80 * np.sin(np.clip(t, 0, 1) * math.pi * .92)))
    if F.lash:
        for a, l in ((.0, 1.0), (.45, .8)):
            bx, by = cx + side * rx * (1.04 - a * .5), cy + ry * (.50 + a * .45)
            cv.stroke_curve([(bx, by), (bx + side * rx * .32 * l, by + ry * .18 * l), (bx + side * rx * .52 * l, by + ry * .14 * l)],
                            ink, w0=lw * .55, w1=lw * .12)
    # 眼白外缘（侧面和下面一圈细线）
    cv.stroke(white, _dk(F.skin, .45), width=rx * .06, alpha=.45)
    if F.lower:
        cv.stroke_curve([(cx + side * rx * .30, cy - ry * 1.03), (cx + side * rx * .78, cy - ry * .80)], _dk(F.skin, .55), w0=lw * .32, w1=lw * .10)
    # 高光：大的在左上（两只眼睛同一个方向，不镜像）
    cv.fill(cv.sd_ellipse(icx - irx * .36, icy + iry * .34, irx * .36, iry * .28, rot=-20), '#ffffff')
    cv.fill(cv.sd_circle(icx + irx * .34, icy - iry * .40, irx * .15), '#ffffff', alpha=.95)
    if F.wrinkle:
        for k in (0, 1):
            y0 = cy - ry * (.15 + .3 * k)
            cv.stroke_curve([(cx + side * rx * 1.30, y0 + ry * .1), (cx + side * rx * 1.55, y0)], _dk(F.skin, .32), w0=lw * .22, w1=lw * .08)


def _brow(cv, F, side):
    if not F.brow: return
    h = F.body.h
    cx, cy = F.X(side * F.ex), F.Z(F.eye_z + h * .175 * F.size)
    w = F.L(h * .085)
    k = {'soft': (.0, .05, .02), 'flat': (.0, .0, .0), 'up': (-.05, .02, .07), 'kind': (.05, .05, -.04)}[F.brow_k]
    pts = [(cx - side * w, cy + F.L(h * k[0])), (cx, cy + F.L(h * k[1] * .5) + F.L(h * .012)), (cx + side * w, cy + F.L(h * k[2]))]
    cv.stroke_curve(pts, F.brow, w0=F.L(h * .030), w1=F.L(h * .018), taper=.35)


def _mouth(cv, F):
    if not F.mouth: return
    h = F.body.h
    cx, cy = 0.0, F.Z(F.body.z['chin'] + h * .18)
    w = F.L(h * .060 * F.mouth_w)
    col = '#7a3328'
    if F.mouth == 'smile':
        cv.stroke_curve([(-w, cy + w * .32), (-w * .45, cy - w * .10), (0, cy - w * .18), (w * .45, cy - w * .10), (w, cy + w * .32)],
                        col, w0=F.L(h * .014), taper=.6)
    elif F.mouth == 'grin':
        shape = cv.sd_curved_poly([(-w * 1.05, cy + w * .30), (w * 1.05, cy + w * .30), (w * .55, cy - w * .55), (0, cy - w * .72),
                                   (-w * .55, cy - w * .55)])
        cv.fill(shape, '#8a2f2a')
        cv.push_clip(shape)
        cv.fill(cv.sd_ellipse(0, cy - w * .78, w * .62, w * .42), '#e8707a')
        cv.fill(cv.sd_ellipse(0, cy + w * .42, w * .95, w * .22), '#ffffff', alpha=.9)
        cv.pop_clip()
        cv.stroke(shape, '#5c2420', width=F.L(h * .008))
    elif F.mouth == 'calm':
        cv.stroke_curve([(-w * .8, cy + w * .05), (0, cy - w * .05), (w * .8, cy + w * .05)], col, w0=F.L(h * .013), taper=.6)
    elif F.mouth == 'o':
        cv.fill(cv.sd_ellipse(0, cy, w * .38, w * .45), '#8a2f2a')
    elif F.mouth == 'beard':
        # 胡子盖着嘴：只露一条小弯
        cv.stroke_curve([(-w * .55, cy + w * .12), (0, cy - w * .08), (w * .55, cy + w * .12)], '#6a2a24', w0=F.L(h * .013), taper=.6)


def paint_face(F):
    """画好五官，返回 (H, W, 4) 的 uint8（第 0 行在上）"""
    cv = VectorCanvas(F.res, F.res, aa=4)
    h = F.body.h
    if F.blush:
        for s in (1, -1):
            cv.fill(cv.sd_ellipse(F.X(s * (F.ex + h * .045)), F.Z(F.eye_z - h * .145), F.L(h * .075), F.L(h * .040)),
                    '#ff8f8f', alpha=.38, soft=F.L(h * .02))
    if F.nose == 'dot':
        cv.fill(cv.sd_ellipse(0, F.Z(F.eye_z - h * .115), F.L(h * .016), F.L(h * .011)), _dk(F.skin, .22), alpha=.75)
    elif F.nose == 'line':
        cv.stroke_curve([(F.L(h * .008), F.Z(F.eye_z - h * .07)), (F.L(h * .018), F.Z(F.eye_z - h * .12)), (-F.L(h * .01), F.Z(F.eye_z - h * .13))],
                        _dk(F.skin, .3), w0=F.L(h * .010), taper=.5)
    for s in (1, -1):
        _eye(cv, F, s)
        _brow(cv, F, s)
    _mouth(cv, F)
    if F.glasses:
        # 镜片上的反光（框是真的零件）
        for s in (1, -1):
            cx, cy = F.X(s * F.ex), F.Z(F.eye_z)
            r = F.L(h * .13 * F.size)
            cv.push_clip(cv.sd_circle(cx, cy, r))
            cv.fill(cv.sd_circle(cx, cy, r), '#dff4ff', alpha=.10)
            cv.stroke_curve([(cx - r * .62, cy + r * .05), (cx - r * .15, cy + r * .58)], '#ffffff', w0=r * .16, alpha=.55, taper=.5)
            cv.pop_clip()
    F.img = cv.render()
    return F.img


def face_layer(F, front=-0.05):
    """Skin 的一层：把画好的脸从正前方印上去（只印朝前的那面）"""
    img = F.img if F.img is not None else paint_face(F)
    H, Wd = img.shape[:2]
    c_y = F.body.head_c[1]

    def layer(ctx, col):
        p, n = ctx.pos, ctx.nrm
        u = (p[:, 0] / (F.W / 2) + 1) * .5
        v = 1 - ((p[:, 2] - F.cz) / (F.W / 2) + 1) * .5
        inside = (u > 0) & (u < 1) & (v > 0) & (v < 1) & (n[:, 1] < front) & (p[:, 1] < c_y)
        if not np.any(inside):
            return col
        x = np.clip(u[inside], 0, 1) * (Wd - 1)
        y = np.clip(v[inside], 0, 1) * (H - 1)
        x0 = np.floor(x).astype(int); y0 = np.floor(y).astype(int)
        x1 = np.minimum(x0 + 1, Wd - 1); y1 = np.minimum(y0 + 1, H - 1)
        fx = (x - x0)[:, None]; fy = (y - y0)[:, None]
        f = lambda yy, xx: img[yy, xx].astype(F32) / 255
        c = (f(y0, x0) * (1 - fx) + f(y0, x1) * fx) * (1 - fy) + (f(y1, x0) * (1 - fx) + f(y1, x1) * fx) * fy
        # 朝侧面的地方淡掉一点点（印在侧脸上的边不要硬）
        fade = smoothstep(front, front - .25, n[inside, 1])[:, None]
        a = c[:, 3:4] * fade
        out = col.copy()
        out[inside] = col[inside] * (1 - a) + c[:, :3] * a
        return out
    return layer
