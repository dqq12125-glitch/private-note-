# 回声岛 · 换眼睛：face() 做好的豆豆眼（style='bead'）换成别的样子
#
#   eyes_cut(m, cut=, slope=)              眼皮压低的凶眼（石头、龙、狼）：bead_cut_img 画一只
#   eyes_paint(m, iris=, look=, …)         白眼珠 + 有颜色的圆眼珠（也能压低内眼角）：white_eye_img 画一只
#   sclera_eyes(m, iris, frac=)            白眼白 + 大黑眼珠、眼睛贴片抬高（鱼、水里的）；眼珠占多少用 frac 调
# 三个都在 face(...) 之后调；只换图，眨眼、挨打、晕倒的眼皮照旧
import math
import numpy as np
from .base import F32, Part, Skin, catmull, mix, rgb, smoothstep, unit
from .paint import aa_mask

__all__ = ['bead_cut_img', 'eyes_cut', 'white_eye_img', 'eyes_paint', 'sclera_eyes']


def bead_cut_img(side=1, iris='#3aa3b3', pupil='#1d3442', rim='#173a48', cut=.36, slope=.42, line=.15,
                 light=(-.28, .28), size=128, aa=4):
    """标准豆豆眼（和 face 的 'bead' 一样画法），上面靠鼻子那一角斜着切掉一块、切口描一道粗墨线：
    看起来是压低的眼皮（生气 / 不服气）。cut 是切口在眼睛中线上的高度（眼睛半径 0.87），slope 斜多少"""
    from .face import VectorCanvas, _brighten
    cv = VectorCanvas(size, size, aa=aa)
    s = 1.0 if side >= 0 else -1.0
    r = .87
    pc, ic = rgb(pupil), rgb(iris)
    base = cv.sd_ellipse(0.0, 0.0, r, r)
    lid = cv.sd_halfplane(0.0, cut, -s * slope, 1.0)                    # 内眼角（-s 那边）低、外眼角高
    eye = cv.sub(base, -lid, k=.03)
    cv.fill(eye, pc)
    cv.push_clip(eye)
    cv.push_clip(cv.sd_ellipse(0.0, 0.0, r * .88, r * .91))
    cv.fill(cv.sd_ellipse(.02, -.56 * r, .56 * r, .33 * r), ic)
    cv.fill(cv.sd_ellipse(.02, -.66 * r, .36 * r, .16 * r), _brighten(ic, .30), alpha=.75, soft=.05)
    cv.pop_clip()
    sx = -1.0 if float(light[0]) < 0 else 1.0
    cv.fill(cv.sd_ellipse(sx * .27 * r, .18 * r, .30 * r, .24 * r), '#ffffff')
    cv.fill(cv.sd_ellipse(-sx * .40 * r, -.10 * r, .12 * r, .09 * r), '#ffffff', alpha=.92)
    cv.pop_clip()
    y = lambda x: cut + s * slope * x
    cv.stroke_curve([(-.90, y(-.90)), (0.0, y(0.0)), (.90, y(.90))], rim, w0=line, w1=line, taper=.25, samples=16)
    return cv.render()


def eyes_cut(m, **kw):
    """把 face(...) 已经加好的两只眼睛（eye.L / eye.R）换成 bead_cut_img 画的凶眼；眨眼、受击的眼皮不受影响"""
    n = 0
    for p in m.parts:
        if p.name in ('eye.L', 'eye.R') and getattr(p, 'img', None) is not None:
            p.img = bead_cut_img(side=1 if p.name == 'eye.L' else -1, size=p.img.shape[1], **kw)
            n += 1
    return n


def white_eye_img(side=1, iris='#80594a', pupil='#2f1f1b', rim='#33241f', sclera='#ffffff', iris_r=.56, look=(-.10, -.12),
                  cut=None, slope=.4, line=.13, light=(-.28, .28), size=128, aa=4):
    """白眼珠大圆眼：白底占满贴片的 0.87（和 'bead' 一样大），褐 / 彩色眼仁、黑瞳孔、白高光，外圈墨线。
    look 是眼仁往哪边偏（x 按这只眼睛自己的内外：负的往鼻子那边）；cut 给了就像 bead_cut_img 一样压低内眼角"""
    from .face import VectorCanvas, _brighten
    cv = VectorCanvas(size, size, aa=aa)
    s = 1.0 if side >= 0 else -1.0
    r = .87
    base = cv.sd_ellipse(0.0, 0.0, r * .92, r)
    eye = base if cut is None else cv.sub(base, -cv.sd_halfplane(0.0, cut, -s * slope, 1.0), k=.03)
    cv.fill(eye, sclera)
    cv.push_clip(eye)
    ix, iy = s * float(look[0]) * r, float(look[1]) * r
    ir = iris_r * r
    ic = rgb(iris)
    cv.fill(cv.sd_ellipse(ix, iy, ir * .92, ir), ic)
    cv.fill(cv.sd_ellipse(ix, iy - ir * .45, ir * .70, ir * .42), _brighten(ic, .28), alpha=.85, soft=.05)
    cv.fill(cv.sd_ellipse(ix, iy + ir * .06, ir * .52, ir * .58), pupil)
    sx = -1.0 if float(light[0]) < 0 else 1.0
    cv.fill(cv.sd_ellipse(ix + sx * ir * .38, iy + ir * .42, ir * .34, ir * .30), '#ffffff')
    cv.fill(cv.sd_ellipse(ix - sx * ir * .40, iy - ir * .30, ir * .13, ir * .11), '#ffffff', alpha=.9)
    cv.pop_clip()
    cv.stroke(eye, rim, width=.085)
    if cut is not None:
        y = lambda x: cut + s * slope * x
        cv.stroke_curve([(-.90, y(-.90)), (0.0, y(0.0)), (.90, y(.90))], rim, w0=line, w1=line, taper=.25, samples=16)
    return cv.render()


def eyes_paint(m, painter=None, **kw):
    """把 face(...) 加好的 eye.L / eye.R 的贴图换成 painter(side=…, size=…, **kw) 画的（默认 white_eye_img）"""
    painter = painter or white_eye_img
    n = 0
    for p in m.parts:
        if p.name in ('eye.L', 'eye.R') and getattr(p, 'img', None) is not None:
            p.img = painter(side=1 if p.name == 'eye.L' else -1, size=p.img.shape[1], **kw)
            n += 1
    return n


def sclera_eyes(m, iris, pupil='#123247', rim='#1c5776', sclera='#ffffff', frac=.66, inward=.12, up=0., fill=(.66, .7),
                light=(-.28, .28), glow=None, lift=.0022):
    """face() 做好以后把 eye.L / eye.R 重画：白眼白 + 大圆黑眼珠（frac = 眼珠占眼宽多少，inward = 往内眼角挪多少）；
    fill = 眼白占贴片多大（贴片 ±1）；lift = 眼睛贴片再往外抬一点，压住嘴巴贴片的透明角（眼皮贴片更外面，不受影响）；
    眨眼、受击、晕倒的眼皮不动"""
    from .face import VectorCanvas, _draw_highlights, _brighten, _darken
    icol, pcol = rgb(iris), rgb(pupil)
    gcol = _brighten(iris, .42) if glow is None else rgb(glow)
    for p in m.parts:
        if p.name not in ('eye.L', 'eye.R') or p.img is None:
            continue
        s = 1. if p.name == 'eye.L' else -1.
        h, w = p.img.shape[:2]
        cv = VectorCanvas(w, h, aa=4)
        rx, ry = fill
        ix, iy = -s * inward * rx, up * ry
        irx, iry = rx * frac, min(ry * frac * 1.08, ry * .96)
        sd_eye = cv.sd_ellipse(0., 0., rx, ry)
        cv.fill(sd_eye, sclera)
        cv.push_clip(sd_eye)
        sd_ir = cv.sd_ellipse(ix, iy, irx, iry)
        cv.fill(sd_ir, pcol)
        cv.push_clip(sd_ir)
        cv.fill_gradient(sd_ir, pcol, _darken(icol, .14), p0=(ix, iy + iry * .52), p1=(ix, iy - iry * .85))
        cv.fill(cv.sd_ellipse(ix, iy - iry * .52, irx * .86, iry * .46), gcol, alpha=.9, soft=.055)   # 眼珠底下一弯亮色
        cv.fill(cv.sd_ellipse(ix, iy + iry * .06, irx * .52, iry * .54), pcol)
        cv.pop_clip()
        cv.stroke(sd_ir, rim, width=.03)
        _draw_highlights(cv, ix, iy, irx, iry, light, '#ffffff', big_r=.3, small_r=.13)
        cv.pop_clip()
        cv.stroke(sd_eye, rim, width=.07)
        p.img = cv.render()
        if lift:
            n = p.n if p.n is not None else np.tile((0., -1., 0.), (len(p.v), 1))
            p.v = p.v + unit(np.asarray(n, float)) * lift
    return m
