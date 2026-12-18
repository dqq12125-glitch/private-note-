# 回声岛 · 怪兽五官系统（矢量贴花绘制 + 曲面贴合 + 立体眼球/眼窝提示 + 眨眼/受击/倒下表情骨）
#
# ==============================================================================
# 原画五官规律总结（基于 100 张 512px 母版原画实测归纳）
# ==============================================================================
# 1. 线色与眼珠层次：
#    - 从不用死黑 #000000：五官描边和嘴线统一为暖深棕/墨褐 #2e1f1c ~ #3a2520，与模型轮廓色呼应。
#    - 经典可爱眼珠（sprouty / bubbly / emberpup / twigling / cakelet / dewdrop）：
#      外圈细深棕边 → 略偏竖椭圆（高宽比约 1.12）的深色瞳孔主体（#2a1c1d）→ 下半部约 35% 柔和
#      彩色月牙反光（同色系提亮）→ 两点纯白高光（大主高光在左上，小次高光在右下）。
#    - 关键光照一致原则：左右眼主高光必须朝同一个世界光方向（默认正面视角左上 (-0.28, +0.28)），
#      绝不直接左右镜像贴图坐标，否则会变成斗鸡眼或两眼光照打架。
# 2. 眼型谱系（11 类主眼型 + 眼周配件）：
#    - round      : 圆润友好眼（深瞳 + 彩色下半反光 + 双高光 + 细暗边）
#    - shiny      : 大而闪亮眼（清晰白眼白外环 + 深瞳 + 亮彩下半弯月 + 大高光 + 星点次高光）
#    - determined : 坚定眼（上眼睑微斜切平 + 白眼白 + 清晰上睑线 + 聚神瞳孔）
#    - fierce     : 凶猛/帅气眼（内低外高 V 形锐角杏仁眼 + 粗上睑线 + 醒目彩虹膜 + 锐高光）
#    - sleepy     : 困倦/温和半闭眼（上眼皮下垂遮住约 45% + 清晰睑折线 + 柔和下眼珠）
#    - happy      : 开心弯弧眼（中段略厚、两头收尖的向上弯月弧）
#    - wink       : 眨眼/俏皮眼（一只睁眼 + 一只弯弧或俏皮尖角弧）
#    - glow       : 无瞳发光眼（石巨人/幽灵/星核：暗边 + 饱和光晕 + 亮白核，配高 glow）
#    - lash       : 睫毛眼（外上角 2–3 根自然弧度收尖睫毛，也可通过 lash=True 叠加到任意眼型）
#    - single     : 单眼大独眼（居中放大，清晰白眼白 + 彩虹膜 + 双高光）
#    - robot      : 机械显示屏眼（深色圆角面罩框 + 发光青/琥珀/绿显示眼 + 斜向玻璃反光）
#    - 眼周配件   : face_mask（浣熊/熊猫/侠盗眼罩）、face_glasses（猫头鹰圆框眼镜）、face_goggles（护目镜）
# 3. 比例与位置关系（可爱的关键）：
#    - 眼位偏低：眼睛中心常落在头高 42%–55% 处，额头饱满显得呆萌；两眼中心半距 gap 约为眼宽 0.65–1.15 倍。
#    - 嘴位贴近：小嘴常 tucked 在两眼下缘之间略偏下（约低于眼中心 0.35–0.65 倍眼高），显得乖巧聚神。
#    - 鼻子居中在眼中心略偏下、嘴正上方；腮红位于外眼角偏外下方，柔边椭圆形最耐看。
# 4. 嘴、鼻、眉、腮与细节：
#    - 嘴 9 类  : smile（微笑）/ cat（w 形猫嘴）/ laugh（大笑张口含舌与上牙）/ fang（带虎牙）/
#                 grin（露齿大笑/咧嘴）/ o（惊讶小圆口）/ worried（委屈波浪/撇嘴）/
#                 beak（鸟喙双瓣线与着色）/ stitched（玩偶缝线嘴）
#    - 鼻 5 类  : dog（圆三角亮斑狗鼻）/ cat（粉嫩小三角猫鼻）/ button（小圆扣鼻）/
#                 nostrils（龙/蛇/蜥蜴双鼻孔）/ snout（浅色口吻底块 + 鼻头）
#    - 腮红 4 类: oval（椭圆腮红）/ glow（径向柔晕）/ stripe（斜纹害羞线）/ tuft（毛茸腮斑）
#    - 眉 5 类  : dot（柴犬豆豆眉）/ arc（柔和弯眉）/ angry（凶斜眉）/ worried（八字忧眉）/ thick（浓粗眉）
#    - 附加细节 : freckles（雀斑）/ whiskers（胡须线或三点胡须斑）/ tears（晶亮泪滴）
# 5. 眨眼 / 受击 / 倒下骨骼约定（与 kit/rig.py、kit/anim.py、kit/export.py 严格对齐）：
#    - 骨头名：lid.L / lid.R（父骨 head），以及可选 prop.hit / prop.faint（父骨 head）。
#    - 绑定姿势默认隐藏（睁眼）精确弹出公式：
#        bone.head = H = target_center - L * nrm_out（藏进头内约 L = 0.030）
#        bone.tail = T = target_center（骨长 = L，局部 +Y 严格沿外法线 nrm_out）
#        静止顶点  v_rest = H + 0.5 * (v_shown - T)
#      播放隐藏时 loc=(0,0,0), scale=(1,1,1) → 0.5 倍缩藏在头内完全不可见；
#      播放显示时 loc=(0, bone.length, 0), scale=(2,2,2) → 严丝合缝弹回 v_shown 盖住睁眼。
#    - 覆盖片必须 line=0.0、skin=Skin(skin_col, shade=0.0) 且底图不透明，避免头内接触 AO 发黑或透出描边。
# ==============================================================================

import math
import numpy as np
from .base import F32, Part, Skin, Ctx, catmull, mirror, mix, rgb, smoothstep, swap, unit

__all__ = [
    'VectorCanvas',
    'paint_eye', 'paint_mouth', 'paint_nose', 'paint_cheek', 'paint_brow',
    'paint_lid', 'paint_hit_eyes', 'paint_faint_eyes',
    'paint_mask', 'paint_glasses', 'paint_goggles',
    'paint_freckles', 'paint_whiskers', 'paint_tears',
    'face_ray_hit', 'project_patch', 'eye_dome', 'eye_socket_hint',
    'face_eye', 'face_eyes', 'face_draw', 'face_mouth', 'face_nose', 'face_cheek', 'face_brow',
    'face_mask', 'face_glasses', 'face_goggles',
    'face_freckles', 'face_whiskers', 'face_whisker_dots', 'face_tears',
    'face_lids', 'face_hit_patch', 'face_faint_patch',
    'face',
]

# 默认暖墨描边与皮肤色常量
_INK = '#2e1f1c'
_PUPIL = '#281a1c'


# ==============================================================================
# 一、numpy 矢量有向距离画布（4× 超采样抗锯齿 + 渐变 + 变宽描边 + 裁切）
# ==============================================================================

def _rgba_tuple(c, alpha=1.0):
    if isinstance(c, str):
        h = c.lstrip('#')
        if len(h) == 8:
            r, g, b, a = [int(h[i:i + 2], 16) / 255.0 for i in (0, 2, 4, 6)]
            return np.array([r, g, b], F32), float(a * alpha)
        return rgb(c).astype(F32), float(alpha)
    arr = np.asarray(c, F32).ravel()
    if len(arr) >= 4:
        return arr[:3].astype(F32), float(arr[3] * alpha)
    return arr[:3].astype(F32), float(alpha)


def _brighten(c, amt=0.35, warm=0.08):
    col = rgb(c).astype(F32)
    target = np.array([1.0, 0.98, 0.92 if warm > 0 else 1.0], F32)
    return np.clip(col * (1.0 - amt) + target * amt, 0.0, 1.0)


def _darken(c, amt=0.35):
    col = rgb(c).astype(F32)
    tint = np.array([0.85, 0.78, 0.88], F32)
    return np.clip(col * (1.0 - amt) + (col * tint) * amt * 0.35, 0.0, 1.0)


class VectorCanvas:
    """2D 矢量有向距离画布：坐标 x∈[-1,1]（左→右）、y∈[-1,1]（下→上），支持 4× 抗锯齿、
    椭圆/曲线多边形/变宽描边/线性与径向渐变/形状裁切，最终输出 (H, W, 4) uint8 sRGB RGBA。"""

    def __init__(self, w=128, h=None, aa=4):
        self.w = int(w)
        self.h = int(h or w)
        # aa=4 -> 2×2 子像素网格（每像素 4 采样）；aa=16 -> 4×4；aa=1 -> 1×1
        self.ss = max(1, int(round(math.sqrt(max(1, int(aa))))))
        self.sw = self.w * self.ss
        self.sh = self.h * self.ss
        self.px = F32(2.0 / max(self.sw, self.sh))
        xs = (np.arange(self.sw, dtype=F32) + F32(0.5)) / F32(self.sw) * F32(2.0) - F32(1.0)
        # 第 0 行在顶部（y=+1），底行在底部（y=-1），严格匹配 Part.img（row 0 = top）
        ys = F32(1.0) - (np.arange(self.sh, dtype=F32) + F32(0.5)) / F32(self.sh) * F32(2.0)
        self.x, self.y = np.meshgrid(xs, ys)
        # 预乘 alpha 缓冲
        self.rgb_pm = np.zeros((self.sh, self.sw, 3), dtype=F32)
        self.a = np.zeros((self.sh, self.sw), dtype=F32)
        self._clips = []

    # ---------- 基础与复合有向距离（内部 < 0，外部 > 0） ----------

    def _rot_xy(self, cx, cy, rot_deg):
        dx = self.x - F32(cx)
        dy = self.y - F32(cy)
        if abs(float(rot_deg)) < 1e-5:
            return dx, dy
        rad = math.radians(float(rot_deg))
        c, s = F32(math.cos(rad)), F32(math.sin(rad))
        return dx * c + dy * s, -dx * s + dy * c

    def sd_circle(self, cx=0.0, cy=0.0, r=0.5):
        return np.sqrt((self.x - F32(cx)) ** 2 + (self.y - F32(cy)) ** 2) - F32(r)

    def sd_ellipse(self, cx=0.0, cy=0.0, rx=0.5, ry=0.5, rot=0.0):
        """梯度归一化精确椭圆 SDF（描边等宽、边缘无挤压）"""
        rx = F32(max(float(rx), 1e-4))
        ry = F32(max(float(ry), 1e-4))
        px, py = self._rot_xy(cx, cy, rot)
        if abs(float(rx - ry)) < 1e-5:
            return np.sqrt(px * px + py * py) - rx
        k0 = np.sqrt((px / rx) ** 2 + (py / ry) ** 2)
        k1 = np.sqrt((px / (rx * rx)) ** 2 + (py / (ry * ry)) ** 2)
        return np.where(k0 > F32(1e-6), k0 * (k0 - F32(1.0)) / np.maximum(k1, F32(1e-9)), -np.minimum(rx, ry))

    def sd_round_box(self, cx=0.0, cy=0.0, hx=0.5, hy=0.4, r=0.1, rot=0.0):
        """圆角矩形 SDF（hx/hy 为半宽高，r 为圆角半径）"""
        px, py = self._rot_xy(cx, cy, rot)
        rr = F32(min(float(r), float(hx) * 0.99, float(hy) * 0.99))
        qx = np.abs(px) - F32(max(float(hx) - float(rr), 0.0))
        qy = np.abs(py) - F32(max(float(hy) - float(rr), 0.0))
        out = np.sqrt(np.maximum(qx, F32(0.0)) ** 2 + np.maximum(qy, F32(0.0)) ** 2)
        inn = np.minimum(np.maximum(qx, qy), F32(0.0))
        return out + inn - rr

    def sd_halfplane(self, px, py, nx, ny):
        """半平面 SDF：法线 (nx, ny) 指向外部（>0 为外，<0 为内）"""
        ln = math.hypot(float(nx), float(ny)) + 1e-12
        return (self.x - F32(px)) * F32(nx / ln) + (self.y - F32(py)) * F32(ny / ln)

    def sd_polygon(self, pts):
        """任意闭合 2D 多边形精确有向距离（绕数判内外）"""
        P = np.asarray(pts, dtype=F32)
        n = len(P)
        if n < 3:
            return np.full((self.sh, self.sw), F32(1e6), dtype=F32)
        px, py = self.x, self.y
        best2 = np.full_like(px, F32(1e12))
        inside = np.zeros_like(px, dtype=bool)
        for i in range(n):
            ax, ay = P[i, 0], P[i, 1]
            bx, by = P[(i + 1) % n, 0], P[(i + 1) % n, 1]
            ex, ey = bx - ax, by - ay
            wx, wy = px - ax, py - ay
            l2 = max(float(ex * ex + ey * ey), 1e-12)
            t = np.clip((wx * ex + wy * ey) / F32(l2), F32(0.0), F32(1.0))
            dx = wx - ex * t
            dy = wy - ey * t
            np.minimum(best2, dx * dx + dy * dy, out=best2)
            # 奇偶交叉测试
            cond1 = (ay > py) != (by > py)
            x_int = ax + (py - ay) * ex / (ey if abs(float(ey)) > 1e-9 else F32(1e-9))
            inside ^= (cond1 & (px < x_int))
        d = np.sqrt(best2)
        return np.where(inside, -d, d)

    def sd_curved_poly(self, pts, samples_per_seg=8):
        """闭合圆滑曲线多边形 SDF（Catmull-Rom 闭合样条采样后求精确多边形距离）"""
        P = np.asarray(pts, dtype=float)
        n = len(P)
        if n < 3:
            return self.sd_polygon(P)
        out = []
        k = max(2, int(samples_per_seg))
        for i in range(n):
            p0 = P[(i - 1) % n]
            p1 = P[i]
            p2 = P[(i + 1) % n]
            p3 = P[(i + 2) % n]
            for s in range(k):
                t = s / float(k)
                t2 = t * t
                t3 = t2 * t
                pt = 0.5 * (
                    2.0 * p1
                    + (p2 - p0) * t
                    + (2.0 * p0 - 5.0 * p1 + 4.0 * p2 - p3) * t2
                    + (3.0 * p1 - p0 - 3.0 * p2 + p3) * t3
                )
                out.append(pt)
        return self.sd_polygon(np.asarray(out, dtype=F32))

    def sd_star(self, cx=0.0, cy=0.0, r_out=0.2, r_in=0.07, n=4, rot=0.0):
        """四角星光 / 五角星 SDF"""
        pts = []
        r0 = math.radians(float(rot))
        for i in range(int(n) * 2):
            ang = r0 + i * math.pi / float(n)
            r = float(r_out) if i % 2 == 0 else float(r_in)
            pts.append((float(cx) + r * math.cos(ang), float(cy) + r * math.sin(ang)))
        return self.sd_polygon(pts)

    def sd_teardrop(self, cx=0.0, cy=0.0, rx=0.22, ry=0.35, rot=0.0):
        """水滴 / 泪滴形 SDF（上尖下圆）"""
        px, py = self._rot_xy(cx, cy, rot)
        # 局部归一化到 [-1, 1]
        u = px / F32(max(rx, 1e-4))
        v = py / F32(max(ry, 1e-4))
        # 上半部向尖端平滑收拢，下半部为饱满圆弧
        taper = F32(1.0) - F32(0.72) * smoothstep(F32(-0.15), F32(0.98), v)
        d = np.sqrt((u / np.maximum(taper, F32(0.18))) ** 2 + (v + F32(0.15)) ** 2) - F32(0.85)
        return d * F32(min(rx, ry))

    def sd_curve(self, pts, closed=False, smooth=True, samples=32):
        """曲线距离场，返回 (dist, t_along ∈ [0,1])，可用于变宽描边"""
        P = np.asarray(pts, dtype=float)
        if len(P) < 2:
            return np.full((self.sh, self.sw), F32(1e6)), np.zeros((self.sh, self.sw), F32)
        if smooth and len(P) >= 3:
            if closed:
                P_ext = np.vstack([P, P[0:1]])
                C = catmull(P_ext, max(int(samples), len(P) * 4))
            else:
                C = catmull(P, max(int(samples), len(P) * 4))
        else:
            C = np.vstack([P, P[0:1]]) if closed else P
        C = C.astype(F32)
        seg_l = np.linalg.norm(np.diff(C, axis=0), axis=1)
        arc = np.concatenate([[0.0], np.cumsum(seg_l)]).astype(F32)
        tot = float(arc[-1]) if arc[-1] > 1e-7 else 1.0
        u_nodes = arc / F32(tot)

        px, py = self.x, self.y
        best2 = np.full_like(px, F32(1e12))
        best_u = np.zeros_like(px, dtype=F32)
        for i in range(len(C) - 1):
            ax, ay = C[i, 0], C[i, 1]
            ex, ey = C[i + 1, 0] - ax, C[i + 1, 1] - ay
            l2 = max(float(ex * ex + ey * ey), 1e-12)
            wx, wy = px - ax, py - ay
            t = np.clip((wx * ex + wy * ey) / F32(l2), F32(0.0), F32(1.0))
            dx = wx - ex * t
            dy = wy - ey * t
            d2 = dx * dx + dy * dy
            m = d2 < best2
            if np.any(m):
                best2 = np.where(m, d2, best2)
                ui = u_nodes[i] + (u_nodes[i + 1] - u_nodes[i]) * t
                best_u = np.where(m, ui, best_u)
        return np.sqrt(best2), best_u

    # ---------- 布尔运算 ----------

    @staticmethod
    def union(d1, d2, k=0.0):
        if k <= 1e-6:
            return np.minimum(d1, d2)
        h = np.clip(F32(0.5) + F32(0.5) * (d2 - d1) / F32(k), F32(0.0), F32(1.0))
        return d2 * (F32(1.0) - h) + d1 * h - F32(k) * h * (F32(1.0) - h)

    @staticmethod
    def sub(d1, d2, k=0.0):
        if k <= 1e-6:
            return np.maximum(d1, -d2)
        h = np.clip(F32(0.5) - F32(0.5) * (d2 + d1) / F32(k), F32(0.0), F32(1.0))
        return d1 * (F32(1.0) - h) + (-d2) * h + F32(k) * h * (F32(1.0) - h)

    @staticmethod
    def intersect(d1, d2, k=0.0):
        if k <= 1e-6:
            return np.maximum(d1, d2)
        h = np.clip(F32(0.5) - F32(0.5) * (d2 - d1) / F32(k), F32(0.0), F32(1.0))
        return d2 * (F32(1.0) - h) + d1 * h + F32(k) * h * (F32(1.0) - h)

    # ---------- 裁切、填充、渐变与变宽描边 ----------

    def _mask(self, sd, soft=None):
        s = F32(self.px * 0.85 if soft is None else max(float(soft), float(self.px) * 0.45))
        m = F32(1.0) - smoothstep(-s, s, np.asarray(sd, F32))
        for cm in self._clips:
            m = m * cm
        return m

    def push_clip(self, sd, soft=None):
        s = F32(self.px * 0.85 if soft is None else max(float(soft), float(self.px) * 0.45))
        cm = F32(1.0) - smoothstep(-s, s, np.asarray(sd, F32))
        self._clips.append(cm)
        return self

    def pop_clip(self):
        if self._clips:
            self._clips.pop()
        return self

    def clear_clip(self):
        self._clips.clear()
        return self

    def _over(self, col_rgb, alpha_map):
        sa = np.clip(np.asarray(alpha_map, F32), F32(0.0), F32(1.0))
        inv = F32(1.0) - sa
        if col_rgb.ndim == 1:
            self.rgb_pm = col_rgb[None, None, :] * sa[..., None] + self.rgb_pm * inv[..., None]
        else:
            self.rgb_pm = col_rgb * sa[..., None] + self.rgb_pm * inv[..., None]
        self.a = sa + self.a * inv

    def fill_all(self, color, alpha=1.0):
        col, al = _rgba_tuple(color, alpha)
        m = np.full((self.sh, self.sw), F32(al), dtype=F32)
        for cm in self._clips:
            m = m * cm
        self._over(col, m)
        return self

    def fill(self, sd, color, alpha=1.0, soft=None):
        col, al = _rgba_tuple(color, alpha)
        self._over(col, self._mask(sd, soft=soft) * F32(al))
        return self

    def fill_gradient(self, sd, col_a, col_b, p0=(0.0, -0.7), p1=(0.0, 0.7),
                      kind='linear', center=(0.0, 0.0), radius=0.7, alpha=1.0, soft=None):
        ca, aa = _rgba_tuple(col_a, alpha)
        cb, ab = _rgba_tuple(col_b, alpha)
        if kind == 'radial':
            r = np.sqrt((self.x - F32(center[0])) ** 2 + (self.y - F32(center[1])) ** 2)
            t = np.clip(r / F32(max(float(radius), 1e-4)), F32(0.0), F32(1.0))
        else:
            dx = F32(p1[0] - p0[0])
            dy = F32(p1[1] - p0[1])
            l2 = max(float(dx * dx + dy * dy), 1e-8)
            t = np.clip(((self.x - F32(p0[0])) * dx + (self.y - F32(p0[1])) * dy) / F32(l2), F32(0.0), F32(1.0))
        col = ca[None, None, :] * (F32(1.0) - t[..., None]) + cb[None, None, :] * t[..., None]
        al = F32(aa) * (F32(1.0) - t) + F32(ab) * t
        self._over(col, self._mask(sd, soft=soft) * al)
        return self

    def stroke(self, sd, color, width=0.06, alpha=1.0, soft=None, align='center'):
        """沿形状轮廓等宽描边（align='center'/'in'/'out'）"""
        w = F32(max(float(width), 1e-4))
        sd = np.asarray(sd, F32)
        if align == 'in':
            d_ring = np.abs(sd + w * F32(0.5)) - w * F32(0.5)
        elif align == 'out':
            d_ring = np.abs(sd - w * F32(0.5)) - w * F32(0.5)
        else:
            d_ring = np.abs(sd) - w * F32(0.5)
        return self.fill(d_ring, color, alpha=alpha, soft=soft)

    def stroke_curve(self, pts, color, w0=0.06, w1=None, width_fn=None, closed=False,
                     smooth=True, samples=32, taper=0.0, alpha=1.0, soft=None):
        """沿曲线变宽描边（支持首尾收尖 taper、线性变宽 w0→w1、或自定义 width_fn(t)）"""
        dist, t = self.sd_curve(pts, closed=closed, smooth=smooth, samples=samples)
        if width_fn is not None:
            w = np.asarray(width_fn(t), F32)
        else:
            w_end = float(w0 if w1 is None else w1)
            w = F32(w0) * (F32(1.0) - t) + F32(w_end) * t
            if taper > 1e-4:
                # 两端按正弦包络自然收尖（0..1 控制收尖幅度）
                env = (F32(1.0) - F32(taper)) + F32(taper) * np.sin(np.clip(t, F32(0.0), F32(1.0)) * F32(math.pi))
                w = w * np.maximum(env, F32(0.15))
        return self.fill(dist - w * F32(0.5), color, alpha=alpha, soft=soft)

    def render(self):
        """4×（或 ss×ss）箱式下采样，还原非预乘 (H, W, 4) uint8 sRGB RGBA"""
        s = self.ss
        if s > 1:
            pm = self.rgb_pm.reshape(self.h, s, self.w, s, 3).mean(axis=(1, 3))
            al = self.a.reshape(self.h, s, self.w, s).mean(axis=(1, 3))
        else:
            pm = self.rgb_pm
            al = self.a
        out_rgb = np.where(al[..., None] > F32(1e-5), pm / np.maximum(al[..., None], F32(1e-5)), F32(0.0))
        rgba = np.empty((self.h, self.w, 4), dtype=np.uint8)
        rgba[..., :3] = np.clip(np.round(out_rgb * F32(255.0)), 0, 255).astype(np.uint8)
        rgba[..., 3] = np.clip(np.round(al * F32(255.0)), 0, 255).astype(np.uint8)
        return rgba


# ==============================================================================
# 二、2D 矢量五官绘制器（输出 (H, W, 4) uint8 sRGB RGBA 贴花）
# ==============================================================================

def _draw_lashes(cv, cx, cy, rx, ry, side, col, count=3, scale=1.0):
    """在眼睛外上缘画 2–3 根醒目自然收尖的弯曲睫毛（100px 下也清晰可读）"""
    s = 1.0 if side >= 0 else -1.0
    angs = (8.0, 24.0, 40.0) if int(count) >= 3 else (12.0, 30.0)
    for i, ang_deg in enumerate(angs[:int(count)]):
        ang = math.radians(ang_deg)
        bx = cx + s * rx * math.cos(ang) * 0.90
        by = cy + ry * math.sin(ang) * 0.90
        ln = (0.31 - i * 0.032) * scale
        ox = bx + s * ln * math.cos(ang + 0.08)
        oy = by + ln * math.sin(ang + 0.30)
        mx = 0.5 * (bx + ox) + s * 0.03 * scale
        my = 0.5 * (by + oy) - 0.035 * scale
        cv.stroke_curve([(bx, by), (mx, my), (ox, oy)], col,
                        w0=0.092 * scale, w1=0.016 * scale, smooth=True, samples=16)


def _draw_highlights(cv, cx, cy, rx, ry, light, hi_col='#ffffff', big_r=0.20, small_r=0.095, star=False):
    """按统一世界光方向 light=(lx, ly) 画主次两点高光（左右眼永不镜像反光）"""
    lx, ly = float(light[0]), float(light[1])
    hx1 = cx + lx * rx * 1.15
    hy1 = cy + ly * ry * 1.15
    # 主高光略带椭圆，质感饱满可爱
    sd_h1 = cv.sd_ellipse(hx1, hy1, big_r * rx, big_r * ry * 1.05, rot=-18.0 if lx < 0 else 18.0)
    cv.fill(sd_h1, hi_col, alpha=0.98)
    # 右下角小次高光
    if small_r > 0:
        hx2 = cx - lx * rx * 0.88
        hy2 = cy - ly * ry * 0.92
        cv.fill(cv.sd_circle(hx2, hy2, small_r * min(rx, ry)), hi_col, alpha=0.90)
    if star:
        sx = cx + lx * rx * 0.35
        sy = cy - ly * ry * 0.78
        cv.fill(cv.sd_star(sx, sy, 0.16 * min(rx, ry), 0.055 * min(rx, ry), n=4), hi_col, alpha=0.88)


def paint_eye(style='round', iris='#5c8f4a', pupil=_PUPIL, rim=_INK, sclera='#ffffff',
              glow_col=None, highlight='#ffffff', lid_col='#d8d2c6',
              look=(0.0, 0.0), light=(-0.28, 0.28), side=1, aspect=1.0,
              lash=False, glyph='pill', size=128, aa=4):
    """画单只眼睛 RGBA 贴花（透明外边距 ≥12%，保证 export.py 发光无方框）。
    - style: 'bead'（原画标准眼，尺寸就是看见的大小）/ 'round' / 'shiny' / 'determined' / 'fierce' / 'sleepy' / 'happy' /
             'wink' / 'glow' / 'lash' / 'single' / 'robot'
    - side : +1 表示 .L（+X，观察者右侧，内眼角在 -x）；-1 表示 .R（-X，观察者左侧）；0 居中
    - look : (lx, ly) 视线偏移（范围约 -1..1）
    - light: (lx, ly) 世界高光方向，左右眼保持一致"""
    cv = VectorCanvas(size, size, aa=aa)
    st = str(style).lower()
    s = 1.0 if side >= 0 else -1.0
    lx = float(np.clip(look[0], -1.0, 1.0))
    ly = float(np.clip(look[1], -1.0, 1.0))
    gcol = _brighten(iris, 0.42) if glow_col is None else rgb(glow_col)
    icol = rgb(iris)
    pcol = rgb(pupil)

    # 统一留在 [-0.78, 0.78] 安全框内，外圈纯透明
    if st == 'happy':
        # 开心弯月闭眼弧（饱满弧度、中段厚、两端柔和收尖）
        pts = [(-0.68, -0.16), (-0.34, 0.24), (0.0, 0.36), (0.34, 0.24), (0.68, -0.16)]
        cv.stroke_curve(pts, rim, w0=0.165, w1=0.165, taper=0.72, samples=36)
        if lash:
            _draw_lashes(cv, 0.0, 0.06, 0.62, 0.34, side, rim, count=2, scale=0.88)
        return cv.render()

    if st == 'wink':
        # 俏皮眨眼弯弧（尖角略圆润，指向鼻梁内侧，更有弹性可爱）
        pts = [
            (s * 0.58, 0.36),
            (s * 0.06, 0.16),
            (-s * 0.44, 0.0),
            (s * 0.06, -0.16),
            (s * 0.58, -0.36),
        ]
        cv.stroke_curve(pts, rim, w0=0.15, w1=0.15, taper=0.56, samples=36)
        if lash:
            _draw_lashes(cv, 0.0, 0.14, 0.52, 0.32, side, rim, count=2, scale=0.85)
        return cv.render()

    if st == 'robot':
        # 机械显示屏眼：深色圆角屏框 + 大而明亮的发光显示眼 + 斜向玻璃反光
        sd_frame = cv.sd_round_box(0.0, 0.0, 0.72, 0.60, r=0.25)
        sd_scr = cv.sd_round_box(0.0, 0.0, 0.62, 0.50, r=0.18)
        cv.fill(sd_frame, '#3a4654')
        cv.stroke(sd_frame, rim, width=0.072)
        cv.fill_gradient(sd_scr, '#121c26', '#223548', p0=(0, -0.50), p1=(0, 0.50))
        cv.push_clip(sd_scr)
        gx, gy = lx * 0.16, ly * 0.12
        g_core = _brighten(gcol, 0.72)
        if glyph == 'arc' or glyph == 'happy':
            pts = [(gx - 0.36, gy - 0.08), (gx, gy + 0.22), (gx + 0.36, gy - 0.08)]
            cv.stroke_curve(pts, icol, w0=0.22, w1=0.22, taper=0.25, alpha=0.48, soft=0.07)
            cv.stroke_curve(pts, g_core, w0=0.12, w1=0.12, taper=0.35)
        elif glyph == 'bar':
            sd_g = cv.sd_round_box(gx, gy, 0.38, 0.12, r=0.09)
            cv.fill(sd_g - 0.08, icol, alpha=0.45, soft=0.07)
            cv.fill(sd_g, gcol)
            cv.fill(cv.sd_round_box(gx, gy + 0.02, 0.28, 0.055, r=0.04), g_core)
        else:
            sd_g = cv.sd_round_box(gx, gy, 0.23, 0.30, r=0.20)
            cv.fill(sd_g - 0.10, icol, alpha=0.48, soft=0.09)
            cv.fill(sd_g, gcol)
            cv.fill(cv.sd_round_box(gx - 0.02, gy + 0.04, 0.14, 0.20, r=0.12), g_core)
        sd_glint = cv.sd_round_box(-0.32, 0.34, 0.50, 0.07, r=0.03, rot=32.0)
        cv.fill(sd_glint, '#ffffff', alpha=0.20)
        cv.pop_clip()
        return cv.render()

    if st == 'glow':
        # 无瞳发光眼（石巨人/幽灵/神兽）：饱满宝石眼形 + 强径向亮核
        rx = 0.68 * aspect
        ry = 0.52
        if side != 0:
            pts = [
                (-s * 0.68, -0.10),
                (-s * 0.22, 0.38),
                (s * 0.48, 0.46),
                (s * 0.70, 0.06),
                (s * 0.30, -0.40),
                (-s * 0.38, -0.40),
            ]
            sd_eye = cv.sd_curved_poly([(x * min(aspect, 1.1), y) for x, y in pts], samples_per_seg=8)
        else:
            sd_eye = cv.sd_ellipse(0.0, 0.0, rx, ry)
        cv.fill(sd_eye, _darken(icol, 0.25))
        cv.push_clip(sd_eye)
        cv.fill_gradient(sd_eye, _brighten(gcol, 0.80), icol,
                         kind='radial', center=(lx * 0.15, ly * 0.12), radius=0.72)
        sd_core = cv.sd_ellipse(lx * 0.16, ly * 0.12, 0.32 * min(aspect, 1.1), 0.25)
        cv.fill(sd_core, '#ffffff', alpha=0.86, soft=0.11)
        cv.pop_clip()
        cv.stroke(sd_eye, rim, width=0.088)
        return cv.render()

    if st == 'fierce':
        # 凶猛 / 帅气眼：内低外高饱满杏仁眼 + 清晰白眼白 + 彩色虹膜 + 粗上睑线
        pts = [
            (-s * 0.70, -0.22),
            (-s * 0.18, 0.18),
            (s * 0.60, 0.52),
            (s * 0.70, 0.04),
            (s * 0.28, -0.48),
            (-s * 0.40, -0.46),
        ]
        sd_eye = cv.sd_curved_poly([(x * min(aspect, 1.12), y) for x, y in pts], samples_per_seg=8)
        cv.fill(sd_eye, sclera)
        cv.push_clip(sd_eye)
        ix = lx * 0.22 - s * 0.04
        iy = ly * 0.18 + 0.04
        ir = 0.44
        sd_iris = cv.sd_ellipse(ix, iy, ir * 0.92, ir * 1.06)
        cv.fill(sd_iris, icol)
        cv.push_clip(sd_iris)
        cv.fill_gradient(sd_iris, _darken(icol, 0.52), icol, p0=(ix, iy + ir), p1=(ix, iy - ir * 0.1))
        sd_lg = cv.sd_ellipse(ix, iy - ir * 0.46, ir * 0.76, ir * 0.44)
        cv.fill(sd_lg, gcol, alpha=0.95, soft=0.06)
        cv.fill(cv.sd_ellipse(ix, iy + 0.02, ir * 0.45, ir * 0.58), pcol)
        cv.pop_clip()
        cv.stroke(sd_iris, rim, width=0.048)
        _draw_highlights(cv, ix, iy, ir * 0.95, ir * 1.02, light, highlight, big_r=0.26, small_r=0.105)
        cv.fill(cv.sd_halfplane(0.0, 0.14, -s * 0.48, -0.88), '#261a24', alpha=0.16, soft=0.08)
        cv.pop_clip()
        cv.stroke(sd_eye, rim, width=0.072)
        lid_pts = [(-s * 0.72, -0.18), (-s * 0.16, 0.22), (s * 0.64, 0.55)]
        cv.stroke_curve(lid_pts, rim, w0=0.105, w1=0.155, taper=0.20, samples=24)
        if lash:
            _draw_lashes(cv, s * 0.08, 0.10, 0.60, 0.45, side, rim, count=2, scale=0.92)
        return cv.render()

    if st == 'determined':
        # 坚定眼：饱满下廓 + 自然微内倾圆角上睑 + 聚神大瞳孔（无僵硬突出线头）
        rx = 0.62 * min(aspect, 1.1)
        ry = 0.66
        sd_base = cv.sd_ellipse(0.0, -0.04, rx, ry)
        sd_cut = cv.sd_halfplane(0.0, 0.30, -s * 0.20, 0.98)
        sd_eye = cv.sub(sd_base, -sd_cut, k=0.05)
        cv.fill(sd_eye, sclera)
        cv.push_clip(sd_eye)
        ix = lx * 0.20 - s * 0.04
        iy = ly * 0.16 - 0.04
        irx, iry = rx * 0.74, ry * 0.78
        sd_iris = cv.sd_ellipse(ix, iy, irx, iry)
        cv.fill(sd_iris, pcol)
        cv.push_clip(sd_iris)
        sd_lg = cv.sd_ellipse(ix, iy - iry * 0.48, irx * 0.80, iry * 0.48)
        cv.fill(sd_lg, gcol, alpha=0.94, soft=0.055)
        cv.fill(cv.sd_ellipse(ix, iy + iry * 0.10, irx * 0.56, iry * 0.54), pcol)
        cv.pop_clip()
        cv.stroke(sd_iris, rim, width=0.042)
        _draw_highlights(cv, ix, iy, irx, iry, light, highlight, big_r=0.27, small_r=0.115)
        cv.pop_clip()
        cv.stroke(sd_eye, rim, width=0.070)
        # 紧贴上切边缘的柔弧加粗上睑线（两头收进眼眶内，不出线头）
        lid_pts = [(-s * rx * 0.92, 0.20), (0.0, 0.32), (s * rx * 0.94, 0.41)]
        cv.stroke_curve(lid_pts, rim, w0=0.088, w1=0.125, taper=0.35, samples=22)
        if lash:
            _draw_lashes(cv, 0.0, 0.06, rx, ry * 0.75, side, rim, count=2, scale=0.9)
        return cv.render()

    if st == 'sleepy':
        # 困倦/温和半闭眼：上眼皮轻柔下垂带弧度，柔和不显烦躁
        rx = 0.64 * min(aspect, 1.1)
        ry = 0.64
        sd_eye = cv.sd_ellipse(0.0, -0.04, rx, ry)
        cv.fill(sd_eye, sclera)
        cv.push_clip(sd_eye)
        ix = lx * 0.16
        iy = ly * 0.12 - 0.12
        irx, iry = rx * 0.72, ry * 0.72
        sd_iris = cv.sd_ellipse(ix, iy, irx, iry)
        cv.fill(sd_iris, pcol)
        cv.push_clip(sd_iris)
        cv.fill(cv.sd_ellipse(ix, iy - iry * 0.44, irx * 0.78, iry * 0.46), gcol, alpha=0.90, soft=0.06)
        cv.fill(cv.sd_ellipse(ix, iy + iry * 0.10, irx * 0.52, iry * 0.50), pcol)
        cv.pop_clip()
        _draw_highlights(cv, ix, iy, irx, iry, light, highlight, big_r=0.22, small_r=0.09)
        # 微弧下垂上眼皮（用大椭圆反裁，边线柔和有笑意）
        lid_y = 0.08
        sd_lid = -cv.sd_circle(0.0, lid_y - 1.55, 1.62)
        cv.fill_gradient(sd_lid, _darken(lid_col, 0.10), rgb(lid_col), p0=(0, lid_y), p1=(0, 0.68))
        cv.pop_clip()
        cv.stroke(sd_eye, rim, width=0.068)
        pts_lid = [(-rx * 0.98, lid_y + 0.06), (0.0, lid_y - 0.05), (rx * 0.98, lid_y + 0.06)]
        cv.stroke_curve(pts_lid, rim, w0=0.10, w1=0.10, taper=0.45, samples=24)
        if lash:
            _draw_lashes(cv, 0.0, lid_y, rx * 0.95, 0.22, side, rim, count=2, scale=0.85)
        return cv.render()

    if st == 'single':
        # 居中大独眼（beakerblob / snorkelfish 风格）：清晰白眼白 + 饱满彩虹膜 + 双高光
        rx = 0.68 * min(aspect, 1.1)
        ry = 0.68
        sd_eye = cv.sd_ellipse(0.0, 0.0, rx, ry)
        cv.fill(sd_eye, sclera)
        cv.push_clip(sd_eye)
        ix, iy = lx * 0.18, ly * 0.18
        ir = 0.48
        sd_iris = cv.sd_circle(ix, iy, ir)
        cv.fill(sd_iris, icol)
        cv.push_clip(sd_iris)
        cv.fill_gradient(sd_iris, _darken(icol, 0.46), icol, p0=(ix, iy + ir), p1=(ix, iy - ir * 0.25))
        cv.fill(cv.sd_ellipse(ix, iy - ir * 0.48, ir * 0.80, ir * 0.46), gcol, alpha=0.95, soft=0.055)
        cv.fill(cv.sd_circle(ix, iy + 0.02, ir * 0.48), pcol)
        cv.pop_clip()
        cv.stroke(sd_iris, rim, width=0.045)
        _draw_highlights(cv, ix, iy, ir, ir, light, highlight, big_r=0.29, small_r=0.12)
        cv.pop_clip()
        cv.stroke(sd_eye, rim, width=0.074)
        return cv.render()

    if st == 'bead':
        # 岛上怪兽的标准眼睛（照原画量的）：深色竖椭圆占满贴片的 0.87，左上一块大白高光，底下一块彩色
        r = 0.87
        sd_eye = cv.sd_ellipse(0.0, 0.0, r, r)
        cv.fill(sd_eye, pcol)
        cv.push_clip(cv.sd_ellipse(0.0, 0.0, r * 0.88, r * 0.91))
        cv.fill(cv.sd_ellipse(lx * 0.1 + 0.02, -0.56 * r, 0.56 * r, 0.33 * r), icol)
        cv.fill(cv.sd_ellipse(lx * 0.1 + 0.02, -0.66 * r, 0.36 * r, 0.16 * r), _brighten(icol, 0.30), alpha=0.75, soft=0.05)
        cv.pop_clip()
        sx = -1.0 if float(light[0]) < 0 else 1.0
        cv.fill(cv.sd_ellipse(sx * 0.27 * r, 0.42 * r, 0.37 * r, 0.325 * r), highlight)
        cv.fill(cv.sd_ellipse(-sx * 0.40 * r, -0.06 * r, 0.13 * r, 0.10 * r), highlight, alpha=0.92)
        if lash:
            _draw_lashes(cv, 0.0, 0.0, r * 0.94, r * 0.94, side, rim, count=2, scale=0.5)
        return cv.render()

    if st in ('shiny', 'lash'):
        # 大而闪亮眼（puffball / dreamlet / moonrabbit / rosequeen）：大瞳孔显童真，白眼白环不过宽
        want_lash = lash or (st == 'lash')
        rx = 0.62 * min(aspect, 1.12)
        ry = 0.68
        sd_eye = cv.sd_ellipse(0.0, 0.0, rx, ry)
        cv.fill(sd_eye, sclera)
        cv.push_clip(sd_eye)
        ix = lx * 0.18 - s * 0.03
        iy = ly * 0.16 - 0.01
        irx, iry = rx * 0.84, ry * 0.86
        sd_iris = cv.sd_ellipse(ix, iy, irx, iry)
        cv.fill(sd_iris, pcol)
        cv.push_clip(sd_iris)
        cv.fill_gradient(sd_iris, pcol, _darken(icol, 0.14), p0=(ix, iy + iry * 0.52), p1=(ix, iy - iry * 0.85))
        # 下半亮彩弧月（外贴虹膜底弧，更有通透宝石感）
        sd_cres = cv.sd_ellipse(ix, iy - iry * 0.52, irx * 0.86, iry * 0.46)
        cv.fill(sd_cres, gcol, alpha=0.96, soft=0.055)
        cv.fill(cv.sd_ellipse(ix, iy + iry * 0.08, irx * 0.50, iry * 0.52), pcol)
        cv.pop_clip()
        cv.stroke(sd_iris, rim, width=0.036)
        _draw_highlights(cv, ix, iy, irx, iry, light, highlight, big_r=0.31, small_r=0.135, star=(st == 'shiny'))
        cv.pop_clip()
        cv.stroke(sd_eye, rim, width=0.072)
        top_pts = [(-rx * 0.86, ry * 0.46), (0.0, ry * 0.99), (rx * 0.86, ry * 0.46)]
        cv.stroke_curve(top_pts, rim, w0=0.082, w1=0.082, taper=0.55, samples=20)
        if want_lash:
            _draw_lashes(cv, 0.0, 0.05, rx, ry, side, rim, count=3, scale=0.98)
        return cv.render()

    # 默认 'round'：回声岛经典圆润友好眼（饱满深椭瞳 + 贴底彩色月牙反光 + 两点高光 + 细暗边）
    rx = 0.60 * min(aspect, 1.12)
    ry = 0.68
    sd_eye = cv.sd_ellipse(0.0, 0.0, rx, ry)
    cv.fill(sd_eye, pcol)
    cv.push_clip(sd_eye)
    ix, iy = lx * 0.16, ly * 0.14
    if abs(lx) > 0.18 or abs(ly) > 0.18:
        cv.fill(sd_eye, sclera)
        sd_ir = cv.sd_ellipse(ix, iy, rx * 0.90, ry * 0.90)
        cv.fill(sd_ir, pcol)
        cv.push_clip(sd_ir)
    else:
        sd_ir = sd_eye
    # 贴合底部弧线的柔亮彩色月牙光晕
    sd_lg = cv.sd_ellipse(ix, iy - ry * 0.54, rx * 0.84, ry * 0.46)
    cv.fill(sd_lg, gcol, alpha=0.90, soft=0.065)
    cv.fill(cv.sd_ellipse(ix, iy + ry * 0.08, rx * 0.56, ry * 0.56), pcol, alpha=0.94, soft=0.04)
    if abs(lx) > 0.18 or abs(ly) > 0.18:
        cv.pop_clip()
    _draw_highlights(cv, ix, iy, rx * 0.92, ry * 0.92, light, highlight, big_r=0.26, small_r=0.11)
    cv.pop_clip()
    cv.stroke(sd_eye, rim, width=0.068)
    if lash:
        _draw_lashes(cv, 0.0, 0.05, rx, ry, side, rim, count=2, scale=0.90)
    return cv.render()


def paint_mouth(style='smile', line_col=_INK, inside='#7a2430', tongue='#f28b9a',
                teeth='#ffffff', beak_col='#f29b38', beak_low='#d97824',
                width=1.0, open_amt=0.5, fangs=2, size=128, aa=4):
    """画嘴巴 RGBA 贴花。
    - style: 'smile' / 'cat' / 'laugh' / 'fang' / 'grin' / 'o' / 'worried' / 'beak' / 'stitched'"""
    cv = VectorCanvas(size, size, aa=aa)
    st = str(style).lower()
    w = float(np.clip(width, 0.4, 1.3))

    if st == 'smile':
        pts = [(-0.56 * w, 0.14), (-0.26 * w, -0.14), (0.0, -0.22), (0.26 * w, -0.14), (0.56 * w, 0.14)]
        cv.stroke_curve(pts, line_col, w0=0.105, w1=0.105, taper=0.52, samples=32)
        return cv.render()

    if st == 'cat':
        # 经典圆润 w 形猫嘴（两瓣饱满圆弧，中间温柔轻翘，不尖锐）
        pts_l = [(-0.66 * w, 0.10), (-0.42 * w, -0.18), (-0.16 * w, -0.16), (0.0, 0.06)]
        pts_r = [(0.0, 0.06), (0.16 * w, -0.16), (0.42 * w, -0.18), (0.66 * w, 0.10)]
        cv.stroke_curve(pts_l, line_col, w0=0.105, w1=0.095, taper=0.30, samples=24)
        cv.stroke_curve(pts_r, line_col, w0=0.095, w1=0.105, taper=0.30, samples=24)
        return cv.render()

    if st == 'laugh':
        # 开心张口大笑：D 形口框 + 深莓红口腔 + 粉嫩小舌头 + 可选白牙边
        oh = 0.46 + 0.18 * float(np.clip(open_amt, 0.0, 1.0))
        pts = [
            (-0.64 * w, 0.24),
            (0.0, 0.30),
            (0.64 * w, 0.24),
            (0.56 * w, -0.18),
            (0.24 * w, -oh),
            (-0.24 * w, -oh),
            (-0.56 * w, -0.18),
        ]
        sd_m = cv.sd_curved_poly(pts, samples_per_seg=8)
        cv.fill(sd_m, inside)
        cv.push_clip(sd_m)
        # 粉红圆润小舌头（带微弱高光）
        sd_tg = cv.sd_ellipse(0.0, -oh - 0.02, 0.40 * w, 0.34)
        cv.fill(sd_tg, tongue)
        cv.fill(cv.sd_ellipse(-0.08 * w, -oh + 0.16, 0.16 * w, 0.07), _brighten(tongue, 0.35), alpha=0.55)
        # 上排洁白小牙条
        if teeth:
            sd_t = cv.sd_round_box(0.0, 0.28, 0.56 * w, 0.11, r=0.06)
            cv.fill(sd_t, teeth)
            cv.stroke(sd_t, line_col, width=0.045)
        cv.pop_clip()
        cv.stroke(sd_m, line_col, width=0.082)
        return cv.render()

    if st == 'fang':
        # 调皮虎牙嘴：尖牙顶部严密藏在嘴弧线下沿，绝不向上穿出嘴线
        pts = [(-0.64 * w, 0.18), (-0.30 * w, -0.12), (0.0, -0.19), (0.30 * w, -0.12), (0.64 * w, 0.18)]
        f_xs = [-0.30 * w, 0.30 * w] if int(fangs) >= 2 else [0.30 * w]
        for fx in f_xs:
            # 按嘴弧高度定位牙根，紧贴嘴线往下长出小尖牙
            y_in = -0.155
            y_out = -0.065
            fpts = [
                (fx - 0.105 * w, y_in if fx > 0 else y_out),
                (fx + 0.105 * w, y_out if fx > 0 else y_in),
                (fx, -0.40),
            ]
            sd_f = cv.sd_polygon(fpts)
            cv.fill(sd_f, teeth)
            cv.stroke(sd_f, line_col, width=0.058)
        cv.stroke_curve(pts, line_col, w0=0.105, w1=0.105, taper=0.45, samples=32)
        return cv.render()

    if st == 'grin':
        # 阳光 / 帅气弯月露齿大笑（嘴角上扬如月牙，仅保留克制的细齿缝，避免像假牙方框）
        pts = [
            (-0.72 * w, 0.24),
            (-0.28 * w, 0.06),
            (0.28 * w, 0.06),
            (0.72 * w, 0.24),
            (0.56 * w, -0.18),
            (0.20 * w, -0.34),
            (-0.20 * w, -0.34),
            (-0.56 * w, -0.18),
        ]
        sd_m = cv.sd_curved_poly(pts, samples_per_seg=8)
        cv.fill(sd_m, teeth)
        cv.push_clip(sd_m)
        cv.fill(cv.sd_halfplane(0.0, -0.22, 0.0, 1.0), '#dce2ec', alpha=0.38, soft=0.08)
        # 轻细中咬合弧 + 少量柔和齿缝
        cv.stroke_curve([(-0.68 * w, 0.04), (0.0, -0.12), (0.68 * w, 0.04)], line_col, w0=0.036, w1=0.036, alpha=0.82)
        for tx in (-0.30 * w, 0.0, 0.30 * w):
            cv.stroke_curve([(tx, 0.14), (tx, -0.36)], line_col, w0=0.028, w1=0.028, alpha=0.68)
        cv.pop_clip()
        cv.stroke(sd_m, line_col, width=0.080)
        return cv.render()

    if st == 'o':
        # 呆萌惊讶小圆口（mistlet / puffball / runelet）
        sd_o = cv.sd_ellipse(0.0, -0.02, 0.24 * w, 0.28)
        cv.fill(sd_o, inside)
        cv.push_clip(sd_o)
        cv.fill(cv.sd_ellipse(0.0, -0.22, 0.20 * w, 0.16), tongue)
        cv.pop_clip()
        cv.stroke(sd_o, line_col, width=0.078)
        return cv.render()

    if st == 'worried':
        # 委屈 / 愁苦波浪撇嘴
        pts = [
            (-0.56 * w, -0.18),
            (-0.26 * w, 0.06),
            (0.0, -0.04),
            (0.26 * w, 0.06),
            (0.56 * w, -0.18),
        ]
        cv.stroke_curve(pts, line_col, w0=0.098, w1=0.098, taper=0.48, samples=32)
        return cv.render()

    if st == 'beak':
        # 卡通鸟喙贴花（饱满圆角菱形上喙 + 暗调下喙 + 分界线）
        up_pts = [(0.0, 0.42), (0.50 * w, -0.02), (0.0, -0.16), (-0.50 * w, -0.02)]
        lo_pts = [(-0.38 * w, -0.04), (0.0, -0.14), (0.38 * w, -0.04), (0.0, -0.42)]
        sd_lo = cv.sd_curved_poly(lo_pts, samples_per_seg=6)
        sd_up = cv.sd_curved_poly(up_pts, samples_per_seg=6)
        cv.fill(sd_lo, beak_low)
        cv.stroke(sd_lo, line_col, width=0.068)
        cv.fill_gradient(sd_up, _brighten(beak_col, 0.28), beak_col, p0=(0, 0.42), p1=(0, -0.16))
        cv.fill(cv.sd_ellipse(-0.10 * w, 0.14, 0.11 * w, 0.055, rot=24), '#ffffff', alpha=0.55)
        cv.stroke(sd_up, line_col, width=0.072)
        return cv.render()

    if st == 'stitched':
        # 玩偶 / 稻草人缝线嘴（strawhat / mudcake 风格）
        pts = [(-0.62 * w, 0.12), (-0.28 * w, -0.14), (0.0, -0.20), (0.28 * w, -0.14), (0.62 * w, 0.12)]
        cv.stroke_curve(pts, line_col, w0=0.072, w1=0.072, taper=0.30, samples=30)
        C = catmull(pts, 25)
        for idx in (4, 8, 12, 16, 20):
            p = C[idx]
            tvec = C[min(idx + 1, 24)] - C[max(idx - 1, 0)]
            tn = np.array([-tvec[1], tvec[0]], float)
            tn /= (np.linalg.norm(tn) + 1e-9)
            a = p - tn * 0.13
            b = p + tn * 0.13
            cv.stroke_curve([(a[0], a[1]), (b[0], b[1])], line_col, w0=0.058, w1=0.058, taper=0.25, samples=8)
        return cv.render()

    # 兜底微笑
    pts = [(-0.54 * w, 0.14), (0.0, -0.20), (0.54 * w, 0.14)]
    cv.stroke_curve(pts, line_col, w0=0.10, w1=0.10, taper=0.5, samples=28)
    return cv.render()


def paint_nose(style='dog', col=_INK, hi='#ffffff', snout_col='#fff3e0', size=96, aa=4):
    """画鼻子 RGBA 贴花：'dog' / 'cat' / 'button' / 'nostrils' / 'snout'"""
    cv = VectorCanvas(size, size, aa=aa)
    st = str(style).lower()

    if st == 'cat':
        pts = [(-0.34, 0.22), (0.34, 0.22), (0.0, -0.26)]
        sd = cv.sd_curved_poly(pts, samples_per_seg=6)
        cv.fill(sd, '#f08698' if col == _INK else col)
        cv.fill(cv.sd_ellipse(-0.08, 0.08, 0.10, 0.055), hi, alpha=0.55)
        cv.stroke(sd, _INK, width=0.068)
        return cv.render()

    if st == 'button':
        sd = cv.sd_ellipse(0.0, 0.0, 0.34, 0.24)
        cv.fill(sd, col)
        cv.fill(cv.sd_ellipse(-0.10, 0.07, 0.11, 0.065, rot=18), hi, alpha=0.65)
        return cv.render()

    if st == 'nostrils':
        # 龙 / 蜥蜴 / 蛇对称双鼻孔
        for sx in (-1.0, 1.0):
            sd = cv.sd_ellipse(sx * 0.38, 0.0, 0.12, 0.22, rot=-sx * 26.0)
            cv.fill(sd, col)
        return cv.render()

    if st == 'snout':
        # 口吻浅底块 + 上方亮鼻头 + 人中竖线
        sd_bg = cv.sd_ellipse(0.0, -0.08, 0.76, 0.56)
        cv.fill(sd_bg, snout_col)
        cv.stroke(sd_bg, _INK, width=0.055, alpha=0.55)
        pts = [(-0.34, 0.34), (0.34, 0.34), (0.0, -0.04)]
        sd_n = cv.sd_curved_poly(pts, samples_per_seg=6)
        cv.fill(sd_n, col)
        cv.fill(cv.sd_ellipse(-0.09, 0.22, 0.12, 0.06, rot=14), hi, alpha=0.62)
        cv.stroke_curve([(0.0, -0.04), (0.0, -0.40)], _INK, w0=0.075, w1=0.065)
        return cv.render()

    # 默认 'dog'：圆润倒三角狗鼻 + 亮斑 + 小竖线
    pts = [(-0.44, 0.28), (0.44, 0.28), (0.0, -0.26)]
    sd = cv.sd_curved_poly(pts, samples_per_seg=7)
    cv.fill(sd, col)
    cv.fill(cv.sd_ellipse(-0.12, 0.14, 0.15, 0.075, rot=16), hi, alpha=0.68)
    cv.stroke_curve([(0.0, -0.24), (0.0, -0.52)], col, w0=0.085, w1=0.065, samples=8)
    return cv.render()


def paint_cheek(style='oval', col='#f48ca0', alpha=0.82, size=96, aa=4):
    """画腮红 RGBA 贴花：'oval' / 'glow' / 'stripe' / 'tuft'"""
    cv = VectorCanvas(size, size, aa=aa)
    st = str(style).lower()
    if st == 'glow':
        sd = cv.sd_ellipse(0.0, 0.0, 0.72, 0.50)
        cv.fill_gradient(sd, (*rgb(col), alpha), (*rgb(col), 0.0), kind='radial', center=(0, 0), radius=0.68)
        return cv.render()
    if st == 'stripe':
        sd = cv.sd_ellipse(0.0, 0.0, 0.68, 0.44)
        cv.fill(sd, col, alpha=alpha * 0.55, soft=0.14)
        lc = _darken(col, 0.35)
        for ox in (-0.28, 0.0, 0.28):
            cv.stroke_curve([(ox - 0.10, -0.22), (ox + 0.10, 0.22)], lc, w0=0.07, w1=0.07, taper=0.45, alpha=0.88)
        return cv.render()
    if st == 'tuft':
        sd = cv.union(cv.sd_ellipse(-0.22, -0.02, 0.42, 0.30), cv.sd_ellipse(0.22, 0.04, 0.38, 0.26), k=0.15)
        cv.fill(sd, col, alpha=alpha, soft=0.06)
        return cv.render()
    # 默认 'oval'：原画标志性柔边椭圆腮红
    sd = cv.sd_ellipse(0.0, 0.0, 0.66, 0.42)
    cv.fill(sd, col, alpha=alpha, soft=0.08)
    return cv.render()


def paint_brow(style='arc', col=_INK, side=1, size=96, aa=4):
    """画单侧眉毛 RGBA 贴花：'dot' / 'arc' / 'angry' / 'worried' / 'thick'"""
    cv = VectorCanvas(size, size, aa=aa)
    st = str(style).lower()
    s = 1.0 if side >= 0 else -1.0
    if st == 'dot':
        # 柴犬 / 小狗可爱圆豆眉（emberpup / duskbat）
        sd = cv.sd_ellipse(0.0, 0.0, 0.46, 0.30, rot=s * 14.0)
        cv.fill(sd, col)
        return cv.render()
    if st == 'angry':
        # 凶斜眉（内粗压低、外挑收尖，略带英气弧度）
        pts = [(-s * 0.66, -0.26), (-s * 0.08, -0.08), (s * 0.66, 0.36)]
        cv.stroke_curve(pts, col, w0=0.25, w1=0.075, taper=0.10, samples=24)
        return cv.render()
    if st == 'worried':
        # 八字忧郁眉（内高外低柔和弯眉）
        pts = [(-s * 0.62, 0.28), (-s * 0.06, 0.14), (s * 0.62, -0.22)]
        cv.stroke_curve(pts, col, w0=0.17, w1=0.085, taper=0.18, samples=24)
        return cv.render()
    if st == 'thick':
        pts = [(-s * 0.66, -0.06), (0.0, 0.16), (s * 0.66, 0.04)]
        cv.stroke_curve(pts, col, w0=0.28, w1=0.24, taper=0.20, samples=22)
        return cv.render()
    # 默认 'arc'：柔和弯眉
    pts = [(-s * 0.62, -0.08), (0.0, 0.18), (s * 0.62, -0.04)]
    cv.stroke_curve(pts, col, w0=0.15, w1=0.12, taper=0.50, samples=24)
    return cv.render()


def paint_mask(style='band', col='#3d3548', trim=None, rim=_INK, size=192, aa=4):
    """画眼周面罩（贴在眼睛后面）：'band'（浣熊侠盗）/ 'panda'（双圆斑）/ 'v_mask'（尖翅面具）"""
    cv = VectorCanvas(size, size, aa=aa)
    st = str(style).lower()
    if st == 'panda':
        d1 = cv.sd_ellipse(-0.42, 0.0, 0.34, 0.44, rot=14)
        d2 = cv.sd_ellipse(0.42, 0.0, 0.34, 0.44, rot=-14)
        sd = cv.union(d1, d2, k=0.0)
    elif st == 'v_mask':
        pts = [
            (-0.84, 0.34), (-0.36, 0.36), (0.0, 0.14), (0.36, 0.36), (0.84, 0.34),
            (0.76, -0.18), (0.34, -0.44), (0.0, -0.14), (-0.34, -0.44), (-0.76, -0.18),
        ]
        sd = cv.sd_curved_poly(pts, samples_per_seg=8)
    else:
        # 经典浣熊/侠盗横带眼罩（nightpaw / shadowpaw / piratekit）
        d1 = cv.sd_ellipse(-0.44, 0.0, 0.36, 0.38, rot=8)
        d2 = cv.sd_ellipse(0.44, 0.0, 0.36, 0.38, rot=-8)
        db = cv.sd_round_box(0.0, 0.02, 0.42, 0.18, r=0.10)
        sd = cv.union(cv.union(d1, d2, k=0.08), db, k=0.08)
    cv.fill(sd, col)
    if trim:
        cv.stroke(sd, trim, width=0.075, align='in')
    cv.stroke(sd, rim, width=0.048)
    return cv.render()


def paint_glasses(style='round', frame='#c9933b', lens='#fff6cc', lens_alpha=0.28,
                  rim=_INK, size=192, aa=4):
    """画眼镜贴花（可放眼后作底框或眼前作半透镜框）：'round' / 'oval' / 'square'"""
    cv = VectorCanvas(size, size, aa=aa)
    st = str(style).lower()
    if st == 'square':
        d1 = cv.sd_round_box(-0.46, 0.0, 0.32, 0.28, r=0.09)
        d2 = cv.sd_round_box(0.46, 0.0, 0.32, 0.28, r=0.09)
    elif st == 'oval':
        d1 = cv.sd_ellipse(-0.46, 0.0, 0.34, 0.27)
        d2 = cv.sd_ellipse(0.46, 0.0, 0.34, 0.27)
    else:
        d1 = cv.sd_circle(-0.45, 0.0, 0.33)
        d2 = cv.sd_circle(0.45, 0.0, 0.33)
    # 浅色镜片 + 斜反光
    if lens_alpha > 1e-3:
        for d in (d1, d2):
            cv.fill(d, lens, alpha=lens_alpha)
            cv.push_clip(d)
            cv.fill(cv.sd_round_box(-0.56 if d is d1 else 0.34, 0.14, 0.38, 0.055, r=0.02, rot=36),
                    '#ffffff', alpha=0.45)
            cv.pop_clip()
    # 鼻梁与两侧镜腿头
    cv.stroke_curve([(-0.15, 0.04), (0.0, 0.09), (0.15, 0.04)], rim, w0=0.11, w1=0.11, samples=10)
    cv.stroke_curve([(-0.15, 0.04), (0.0, 0.09), (0.15, 0.04)], frame, w0=0.06, w1=0.06, samples=10)
    for d in (d1, d2):
        cv.stroke(d, rim, width=0.125)
        cv.stroke(d, frame, width=0.072)
    return cv.render()


def paint_goggles(style='twin', frame='#4b8cb0', trim='#e8be4a', lens='#b8f0ff',
                  lens_alpha=0.35, rim=_INK, size=192, aa=4):
    """画护目镜贴花：'twin'（双镜飞行/探险护目镜）/ 'diver'（大圆面镜）"""
    cv = VectorCanvas(size, size, aa=aa)
    st = str(style).lower()
    if st == 'diver':
        d_out = cv.sd_round_box(0.0, 0.0, 0.78, 0.44, r=0.30)
        d_in = cv.sd_round_box(0.0, 0.0, 0.64, 0.31, r=0.22)
        cv.fill(d_out, frame)
        cv.stroke(d_out, rim, width=0.065)
        if lens_alpha > 1e-3:
            cv.fill(d_in, lens, alpha=lens_alpha)
            cv.push_clip(d_in)
            cv.fill(cv.sd_round_box(-0.26, 0.16, 0.50, 0.07, r=0.03, rot=24), '#ffffff', alpha=0.52)
            cv.pop_clip()
        cv.stroke(d_in, rim, width=0.05)
        return cv.render()
    # 默认 'twin'：厚实双圆护目镜 + 金属铆钉/桥接
    d_strap = cv.sd_round_box(0.0, 0.0, 0.88, 0.14, r=0.06)
    cv.fill(d_strap, _darken(frame, 0.30))
    cv.stroke(d_strap, rim, width=0.045)
    for cx in (-0.42, 0.42):
        do = cv.sd_circle(cx, 0.0, 0.38)
        di = cv.sd_circle(cx, 0.0, 0.27)
        cv.fill(do, frame)
        cv.stroke(do, rim, width=0.055)
        if lens_alpha > 1e-3:
            cv.fill(di, lens, alpha=lens_alpha)
            cv.push_clip(di)
            cv.fill(cv.sd_round_box(cx - 0.10, 0.10, 0.32, 0.06, r=0.03, rot=35), '#ffffff', alpha=0.52)
            cv.pop_clip()
        cv.stroke(di, trim, width=0.042)
        cv.stroke(di, rim, width=0.025)
    # 鼻桥小扣
    db = cv.sd_round_box(0.0, 0.0, 0.10, 0.12, r=0.04)
    cv.fill(db, trim)
    cv.stroke(db, rim, width=0.038)
    return cv.render()


def paint_freckles(col='#8a5236', count=3, alpha=0.82, size=96, aa=4):
    """画雀斑（每侧 3–5 颗小圆暖褐点）"""
    cv = VectorCanvas(size, size, aa=aa)
    spots = [(-0.36, 0.12, 0.12), (0.04, -0.06, 0.13), (0.40, 0.10, 0.11)]
    if int(count) >= 4:
        spots.append((-0.14, 0.34, 0.095))
    if int(count) >= 5:
        spots.append((0.24, -0.32, 0.095))
    for cx, cy, r in spots[:max(1, int(count))]:
        cv.fill(cv.sd_ellipse(cx, cy, r * 1.15, r * 0.9), col, alpha=alpha)
    return cv.render()


def paint_whiskers(style='dots', col=_INK, side=1, size=96, aa=4):
    """画胡须点（'dots'）或 2–3 根收尖胡须线（'lines'）"""
    cv = VectorCanvas(size, size, aa=aa)
    s = 1.0 if side >= 0 else -1.0
    if str(style).lower() == 'lines':
        for dy, ang in ((0.30, 0.18), (0.0, 0.0), (-0.30, -0.18)):
            pts = [(-s * 0.60, dy * 0.65), (0.0, dy * 0.85 + ang * 0.15), (s * 0.66, dy + ang * 0.35)]
            cv.stroke_curve(pts, col, w0=0.095, w1=0.03, samples=16)
        return cv.render()
    # 默认 'dots'：三颗工整小胡须斑点
    for cx, cy, r in ((-0.32, 0.16, 0.11), (0.08, 0.22, 0.10), (-0.10, -0.18, 0.105)):
        cv.fill(cv.sd_circle(s * cx, cy, r), col, alpha=0.88)
    return cv.render()


def paint_tears(col='#7fd4ff', hi='#ffffff', rim='#3a6c94', size=96, aa=4):
    """画晶莹卡通泪滴"""
    cv = VectorCanvas(size, size, aa=aa)
    sd = cv.sd_teardrop(0.0, 0.0, 0.42, 0.62, rot=0.0)
    cv.fill_gradient(sd, _brighten(col, 0.45), col, p0=(0, -0.55), p1=(0, 0.55))
    cv.fill(cv.sd_ellipse(-0.12, -0.12, 0.10, 0.18, rot=-14), hi, alpha=0.88)
    cv.fill(cv.sd_circle(0.10, -0.30, 0.055), hi, alpha=0.80)
    cv.stroke(sd, rim, width=0.068)
    return cv.render()


def paint_lid(skin_col='#f5f2e6', line_col=_INK, style='closed', lash=False, side=1,
              bg_rgb=None, size=128, aa=4):
    """画眨眼闭合眼皮贴图（不透明皮肤底色 + 温柔下弯闭眼睑线，供 lid.L/lid.R 弹出盖住睁眼）"""
    cv = VectorCanvas(size, size, aa=aa)
    if bg_rgb is not None:
        # 使用按曲面上采样的真实多色头皮底图（无缝融入双色/花纹脸）
        # bg_rgb 期望 (size, size, 3) float32 sRGB（row 0 = top）
        arr = np.asarray(bg_rgb, dtype=F32)
        if arr.shape[0] != cv.sh or arr.shape[1] != cv.sw:
            # 最近邻/线性扩到子像素网格
            yi = np.clip(np.linspace(0, arr.shape[0] - 1, cv.sh).astype(np.int32), 0, arr.shape[0] - 1)
            xi = np.clip(np.linspace(0, arr.shape[1] - 1, cv.sw).astype(np.int32), 0, arr.shape[1] - 1)
            cv.rgb_pm[:] = arr[yi[:, None], xi[None, :]]
        else:
            cv.rgb_pm[:] = arr
        cv.a[:] = F32(1.0)
    else:
        cv.fill_all(skin_col, alpha=1.0)

    st = str(style).lower()
    if st == 'happy':
        pts = [(-0.56, -0.10), (-0.26, 0.18), (0.0, 0.25), (0.26, 0.18), (0.56, -0.10)]
    else:
        # 自然温和下弯闭眼线（眨眼最舒展耐看）
        pts = [(-0.60, 0.05), (-0.32, -0.085), (0.0, -0.13), (0.32, -0.085), (0.60, 0.05)]
    cv.stroke_curve([(x * 1.24, y * 1.35) for x, y in pts], line_col, w0=0.21, w1=0.21, taper=0.40, samples=30)
    if lash:
        s = 1.0 if side >= 0 else -1.0
        for dy in (-0.04, -0.14):
            cv.stroke_curve([(s * 0.48, 0.02 + dy), (s * 0.68, -0.06 + dy)],
                            line_col, w0=0.065, w1=0.015, samples=10)
    return cv.render()


def paint_hit_eyes(skin_col='#f5f2e6', line_col=_INK, side=1, bg_rgb=None, size=128, aa=4):
    """画受击紧闭挤眼（> <）贴图（不透明底色，供 prop.hit 弹出）"""
    cv = VectorCanvas(size, size, aa=aa)
    if bg_rgb is not None:
        arr = np.asarray(bg_rgb, dtype=F32)
        yi = np.clip(np.linspace(0, arr.shape[0] - 1, cv.sh).astype(np.int32), 0, arr.shape[0] - 1)
        xi = np.clip(np.linspace(0, arr.shape[1] - 1, cv.sw).astype(np.int32), 0, arr.shape[1] - 1)
        cv.rgb_pm[:] = arr[yi[:, None], xi[None, :]]
        cv.a[:] = F32(1.0)
    else:
        cv.fill_all(skin_col, alpha=1.0)
    s = 1.0 if side >= 0 else -1.0
    # 尖角朝向鼻梁（观察者左眼 >、右眼 <）
    pts = [(s * 0.48, 0.36), (s * 0.02, 0.14), (-s * 0.44, 0.0), (s * 0.02, -0.14), (s * 0.48, -0.36)]
    cv.stroke_curve([(x * 1.3, y * 1.2) for x, y in pts], line_col, w0=0.22, w1=0.22, taper=0.35, samples=32)
    return cv.render()


def paint_faint_eyes(style='swirl', skin_col='#f5f2e6', line_col=_INK, side=1,
                     bg_rgb=None, size=128, aa=4):
    """画倒下晕眼贴图：'swirl'（蚊香圈）/ 'x'（X X 晕倒）/ 'closed'（无力闭眼）"""
    cv = VectorCanvas(size, size, aa=aa)
    if bg_rgb is not None:
        arr = np.asarray(bg_rgb, dtype=F32)
        yi = np.clip(np.linspace(0, arr.shape[0] - 1, cv.sh).astype(np.int32), 0, arr.shape[0] - 1)
        xi = np.clip(np.linspace(0, arr.shape[1] - 1, cv.sw).astype(np.int32), 0, arr.shape[1] - 1)
        cv.rgb_pm[:] = arr[yi[:, None], xi[None, :]]
        cv.a[:] = F32(1.0)
    else:
        cv.fill_all(skin_col, alpha=1.0)

    st = str(style).lower()
    if st == 'x':
        cv.stroke_curve([(-0.44, 0.42), (0.44, -0.42)], line_col, w0=0.145, w1=0.145, taper=0.25, samples=16)
        cv.stroke_curve([(-0.44, -0.42), (0.44, 0.42)], line_col, w0=0.145, w1=0.145, taper=0.25, samples=16)
    elif st == 'closed':
        cv.stroke_curve([(-0.52, -0.02), (0.0, -0.08), (0.52, -0.02)], line_col, w0=0.125, w1=0.125, taper=0.45, samples=22)
    else:
        # 经典清晰蚊香晕眼（2.4 圈紧致阿基米德螺线，收尾顺滑）
        s = 1.0 if side >= 0 else -1.0
        ts = np.linspace(0.0, 1.75 * 2.0 * math.pi, 60)
        rs = 0.05 + 0.67 * (ts / ts[-1])
        pts = [(float(s * r * math.cos(t)), float(r * math.sin(t))) for t, r in zip(ts, rs)]
        cv.stroke_curve(pts, line_col, w0=0.13, w1=0.15, smooth=False, samples=60)
    return cv.render()


# ==============================================================================
# 三、独立曲面求交与贴片投影（零强依赖 kit/clay.py，兼容 Clay / Part / 射线函数）
# ==============================================================================

def _mesh_tris(part):
    f = part.f
    if isinstance(f, np.ndarray) and f.ndim == 2 and f.shape[1] == 3:
        return f.astype(np.int32, copy=False)
    tris = []
    for poly in f:
        k = len(poly)
        if k == 3:
            tris.append((int(poly[0]), int(poly[1]), int(poly[2])))
        elif k == 4:
            tris.append((int(poly[0]), int(poly[1]), int(poly[2])))
            tris.append((int(poly[0]), int(poly[2]), int(poly[3])))
        elif k > 4:
            for i in range(1, k - 1):
                tris.append((int(poly[0]), int(poly[i]), int(poly[i + 1])))
    return np.asarray(tris, dtype=np.int32) if tris else np.zeros((0, 3), dtype=np.int32)


def _ray_part_mt(part, O, D, max_dist=4.0):
    """独立的向量化 Möller-Trumbore 射线-三角形求交（不依赖 kit/clay.py）"""
    V = np.asarray(part.v, dtype=float)
    T = _mesh_tris(part)
    n_rays = len(O)
    P_out = np.full((n_rays, 3), np.nan, dtype=float)
    N_out = np.full((n_rays, 3), np.nan, dtype=float)
    hit = np.zeros(n_rays, dtype=bool)
    if len(T) == 0:
        return P_out, N_out, hit

    v0 = V[T[:, 0]]
    e1 = V[T[:, 1]] - v0
    e2 = V[T[:, 2]] - v0
    fn = unit(np.cross(e1, e2))
    has_vn = part.n is not None
    VN = np.asarray(part.n, dtype=float) if has_vn else None
    EPS = 1e-8

    for i in range(n_rays):
        o = O[i]
        d = D[i]
        h = np.cross(d, e2)
        a = np.einsum('ij,ij->i', e1, h)
        valid = np.abs(a) > EPS
        if not np.any(valid):
            continue
        inv_a = np.zeros_like(a)
        inv_a[valid] = 1.0 / a[valid]
        s = o - v0
        u = inv_a * np.einsum('ij,ij->i', s, h)
        valid &= (u >= -1e-6) & (u <= 1.0 + 1e-6)
        if not np.any(valid):
            continue
        q = np.cross(s, e1)
        v = inv_a * np.einsum('ij,j->i', q, d)
        valid &= (v >= -1e-6) & (u + v <= 1.0 + 1e-6)
        if not np.any(valid):
            continue
        t = inv_a * np.einsum('ij,ij->i', e2, q)
        valid &= (t > 1e-6) & (t <= max_dist)
        if not np.any(valid):
            continue
        idx = np.where(valid)[0]
        bi = idx[np.argmin(t[idx])]
        bt = t[bi]
        P_out[i] = o + d * bt
        if has_vn:
            bu, bv = u[bi], v[bi]
            bw = 1.0 - bu - bv
            tri = T[bi]
            nrm = unit(VN[tri[0]] * bw + VN[tri[1]] * bu + VN[tri[2]] * bv)
        else:
            nrm = fn[bi]
        # 保证法线朝向射线来向（外法线）
        if float(np.dot(nrm, d)) > 0.0:
            nrm = -nrm
        N_out[i] = nrm
        hit[i] = True
    return P_out, N_out, hit


def face_ray_hit(surface, origin, direction, max_dist=4.0):
    """通用表面射线查询：支持 Clay（.ray）、Part 网格（自带 MT 求交）、零件列表或自定义 ray_fn。
    单条返回 (pos, nrm) 或 (None, None)；批量返回 (P(N,3), N(N,3), hit(N,))。"""
    O = np.asarray(origin, dtype=float)
    D = np.asarray(direction, dtype=float)
    single = (O.ndim == 1 and D.ndim == 1)
    if O.ndim == 1:
        O = O[None, :]
    if D.ndim == 1:
        D = D[None, :]
    if len(O) == 1 and len(D) > 1:
        O = np.repeat(O, len(D), axis=0)
    elif len(D) == 1 and len(O) > 1:
        D = np.repeat(D, len(O), axis=0)
    D = unit(D)

    # 1. 多零件列表：取最近命中
    if isinstance(surface, (list, tuple)):
        n = len(O)
        best_t = np.full(n, 1e18, dtype=float)
        P_b = np.full((n, 3), np.nan, dtype=float)
        N_b = np.full((n, 3), np.nan, dtype=float)
        H_b = np.zeros(n, dtype=bool)
        for sub in surface:
            Ps, Ns, Hs = face_ray_hit(sub, O, D, max_dist=max_dist)
            if not np.any(Hs):
                continue
            ds = np.linalg.norm(Ps - O, axis=1)
            better = Hs & (ds < best_t)
            if np.any(better):
                best_t[better] = ds[better]
                P_b[better] = Ps[better]
                N_b[better] = Ns[better]
                H_b[better] = True
        if single:
            return (P_b[0], N_b[0]) if H_b[0] else (None, None)
        return P_b, N_b, H_b

    # 2. 带 .ray 方法的对象（如 Clay）
    if hasattr(surface, 'ray') and callable(surface.ray):
        res = surface.ray(O, D, max_dist=max_dist)
        P, N, hit = res[0], res[1], res[2]
        if single:
            return (P[0], N[0]) if hit[0] else (None, None)
        return P, N, hit

    # 3. 网格对象（如 Part）
    if hasattr(surface, 'v') and hasattr(surface, 'f'):
        P, N, hit = _ray_part_mt(surface, O, D, max_dist=max_dist)
        if single:
            return (P[0], N[0]) if hit[0] else (None, None)
        return P, N, hit

    # 4. 自定义射线函数 ray_fn(origin, direction)
    if callable(surface):
        n = len(O)
        try:
            res = surface(O, D)
            if isinstance(res, tuple) and len(res) == 3:
                P, N, hit = np.asarray(res[0], float), np.asarray(res[1], float), np.asarray(res[2], bool)
                if single:
                    return (P[0], N[0]) if hit[0] else (None, None)
                return P, N, hit
        except Exception:
            pass
        P = np.full((n, 3), np.nan, dtype=float)
        N = np.full((n, 3), np.nan, dtype=float)
        hit = np.zeros(n, dtype=bool)
        for i in range(n):
            r = surface(O[i], D[i])
            if r is not None and r[0] is not None:
                P[i] = np.asarray(r[0], float)
                N[i] = unit(np.asarray(r[1], float)) if r[1] is not None else -D[i]
                hit[i] = True
        if single:
            return (P[0], N[0]) if hit[0] else (None, None)
        return P, N, hit

    raise TypeError(f'face_ray_hit 不支持的表面类型：{type(surface).__name__}')


def _surface_tangent_basis(nrm, up=(0.0, 0.0, 1.0), tilt=0.0):
    """给定外法线 nrm，建切面右手基 (T_u, T_v, nrm)：
    正面 nrm=(0,-1,0) 时 T_u=+X（观察者右）、T_v=+Z（上），T_u × T_v = nrm（外看逆时针）。"""
    n = unit(np.asarray(nrm, float))
    u = np.asarray(up, float)
    if abs(float(np.dot(n, unit(u)))) > 0.94:
        u = np.array([0.0, 1.0, 0.0]) if abs(n[1]) < 0.9 else np.array([1.0, 0.0, 0.0])
    tu = unit(np.cross(u, n))
    tv = unit(np.cross(n, tu))
    if abs(float(tilt)) > 1e-5:
        rad = math.radians(float(tilt))
        c, s = math.cos(rad), math.sin(rad)
        tu2 = tu * c + tv * s
        tv2 = -tu * s + tv * c
        tu, tv = unit(tu2), unit(tv2)
    return tu, tv, n


def _surface_center_anchor(surface, at, direction, reach=2.0):
    """从外面沿 -direction 投向 at 找精确表面锚点 (P0, N0)"""
    a = np.asarray(at, float)
    d = unit(np.asarray(direction, float))
    p, n = face_ray_hit(surface, a + d * float(reach), -d, max_dist=float(reach) * 2.5)
    if p is None:
        # 兜底：若方向擦边，退回从表面重心向外投
        if hasattr(surface, 'bbox') and callable(surface.bbox):
            lo, hi = surface.bbox()
            sc = 0.5 * (np.asarray(lo, float) + np.asarray(hi, float))
        elif hasattr(surface, 'v'):
            sc = np.asarray(surface.v, float).mean(axis=0)
        else:
            sc = a - d * 0.25
        dv = unit(a - sc) if np.linalg.norm(a - sc) > 1e-5 else d
        p, n = face_ray_hit(surface, sc + dv * float(reach), -dv, max_dist=float(reach) * 2.5)
    if p is None:
        return a.copy(), d.copy()
    return np.asarray(p, float), unit(np.asarray(n, float))


def _estimate_surface_center(surface, P0, N0):
    """估计局部曲率中心（供大跨度贴片沿球面弧包裹，不拉伸、不穿透）"""
    if hasattr(surface, 'bbox') and callable(surface.bbox):
        lo, hi = surface.bbox()
        c = 0.5 * (np.asarray(lo, float) + np.asarray(hi, float))
    elif hasattr(surface, 'v'):
        c = np.asarray(surface.v, float).mean(axis=0)
    else:
        c = P0 - N0 * 0.24
    # 取沿 -N0 投影后的合理曲率半径，防止细长身体重心偏太远
    r_est = float(np.dot(P0 - c, N0))
    r_est = float(np.clip(r_est, 0.14, 0.55))
    return P0 - N0 * r_est, r_est


def _surface_prim_at(surface, pts):
    """查询贴片顶点对应的底层黏土/网格 prim 编号，防止 paint.prim_color 误涂到贴花背景上"""
    clay = surface if hasattr(surface, 'prim_at') else getattr(surface, '_clay', None)
    if clay is not None and hasattr(clay, 'prim_at'):
        return np.asarray(clay.prim_at(pts), dtype=np.int32)
    if hasattr(surface, 'prim') and surface.prim is not None and hasattr(surface, 'v'):
        sv = np.asarray(surface.v, dtype=float)
        sp = np.asarray(surface.prim, dtype=np.int32)
        if len(sv) and len(sp) == len(sv):
            # 取最近表面顶点的 prim
            d2 = np.sum((pts[:, None, :] - sv[None, :, :]) ** 2, axis=-1)
            return sp[np.argmin(d2, axis=1)]
    return None


def _sample_img_alpha(img, u, v):
    """从 (H, W, 4) uint8 RGBA 贴图按 UV（v 向上）双线性采样 alpha ∈ [0,1]"""
    H, W = img.shape[0], img.shape[1]
    x = np.clip(np.asarray(u, F32), F32(0.0), F32(1.0)) * F32(W - 1)
    y = np.clip(F32(1.0) - np.asarray(v, F32), F32(0.0), F32(1.0)) * F32(H - 1)
    x0 = np.floor(x).astype(np.int32); x1 = np.minimum(x0 + 1, W - 1)
    y0 = np.floor(y).astype(np.int32); y1 = np.minimum(y0 + 1, H - 1)
    fx = x - x0; fy = y - y0
    a00 = img[y0, x0, 3].astype(F32) / F32(255.0)
    a10 = img[y0, x1, 3].astype(F32) / F32(255.0)
    a01 = img[y1, x0, 3].astype(F32) / F32(255.0)
    a11 = img[y1, x1, 3].astype(F32) / F32(255.0)
    return (a00 * (F32(1.0) - fx) + a10 * fx) * (F32(1.0) - fy) + (a01 * (F32(1.0) - fx) + a11 * fx) * fy


def _vertex_alpha_glow(img, img_uv, glow):
    """仅对贴花严格不透明内核顶点施加发光，彻底杜绝大眼睛外圈出现微弱发光方框"""
    if img is None or img_uv is None or glow is None or np.ndim(glow) > 0:
        return glow
    gv = float(glow)
    if gv <= 1e-4:
        return 0.0
    al = _sample_img_alpha(img, img_uv[:, 0], img_uv[:, 1])
    return (F32(gv) * smoothstep(F32(0.45), F32(0.92), al)).astype(F32)


def _find_surface_clay(surface, mon=None):
    """获取表面关联的 Clay（用于精确像素级 AO 与 prim，避免非黏土接触暗影在贴花外圈留出微弱方框）"""
    if surface is not None:
        if hasattr(surface, 'ao_at') and hasattr(surface, '_grid'):
            return surface
        cl = getattr(surface, '_clay', None)
        if cl is not None:
            return cl
    if mon is not None:
        for p in mon.parts:
            cl = getattr(p, '_clay', None)
            if cl is not None:
                return cl
    return None


def project_patch(surface, at, size=(0.12, 0.12), direction=(0.0, -1.0, 0.0),
                  tilt=0.0, nx=8, ny=8, offset=0.0032, up=(0.0, 0.0, 1.0),
                  wrap=True, disc=False, img=None, name='face_patch', skin=None, bone='head',
                  glow=0.0, line=0.0, dense=2.6, keep=True, clay_ref=None, return_grid=False, level='shape'):
    """把一张 (nx×ny) 细分贴片严密贴合到弯曲表面（无穿模、无拉伸、法线顺滑、边界隐形）。
    - wrap=True 时按局部曲率弧角微收束射线（大宽面罩/圆润脸颊贴合更均匀）。
    - disc=True 时用无极点椭圆盘映射切掉四个尖角（眨眼/受击/晕眼片绝不擦到嘴角或鼻梁）。
    - return_grid=True 时额外返回 (P_grid, N_grid, P0, N0) 供眨眼/采样底色复用。"""
    if np.ndim(size) == 0:
        w = h = float(size)
    else:
        w, h = float(size[0]), float(size[1])

    P0, N0 = _surface_center_anchor(surface, at, direction)
    # 法线与主朝向做轻微稳态融合（防止局部小凹坑歪斜，同时贴合大曲面）
    d_in = unit(np.asarray(direction, float))
    N_ref = unit(N0 * 0.85 + d_in * 0.15) if float(np.dot(N0, d_in)) > 0.2 else N0
    # 从正面看要端正：不然在圆圆的额头上，两只眼睛会往中间歪。转一个角度，让贴片投到正面以后不斜
    tu, tv, n_axis = _surface_tangent_basis(N_ref, up=up)
    if float(np.dot(N_ref, d_in)) > 0.35:
        zu = np.asarray(up, float); xu = unit(np.cross(zu, d_in))
        a = np.radians(np.linspace(-40, 40, 161))[:, None]
        pu, pv = tu * np.cos(a) + tv * np.sin(a), tv * np.cos(a) - tu * np.sin(a)
        skew = w * w * (pu @ xu) * (pu @ zu) + h * h * (pv @ xu) * (pv @ zu)
        if level == 'line':                                        # 画的是横线（闭眼）：横线要平
            flat = np.abs(pu @ zu)
        elif abs(w / h - 1) > .03:
            flat = np.where(np.abs(pv @ xu) < .5, np.abs(skew), 9)
        else:
            flat = np.abs(pv @ xu)
        tilt = float(tilt) + float(np.degrees(a[int(np.argmin(flat)), 0]))
    tu, tv, n_axis = _surface_tangent_basis(N_ref, up=up, tilt=tilt)

    us = np.linspace(0.0, 1.0, int(nx) + 1)
    vs = np.linspace(0.0, 1.0, int(ny) + 1)
    uu, vv = np.meshgrid(us, vs)  # (ny+1, nx+1), v 从 0(底) 到 1(顶)
    if disc:
        # 方形→圆盘椭圆映射：消除四个突出方角，且网格保持均匀光滑无极点挤压
        sx = (uu - 0.5) * 2.0
        sy = (vv - 0.5) * 2.0
        dx = sx * np.sqrt(np.maximum(1.0 - 0.5 * sy * sy, 0.0))
        dy = sy * np.sqrt(np.maximum(1.0 - 0.5 * sx * sx, 0.0))
        uu_m = 0.5 + 0.5 * dx
        vv_m = 0.5 + 0.5 * dy
        su = dx * (w * 0.5)
        sv = dy * (h * 0.5)
    else:
        uu_m, vv_m = uu, vv
        su = (uu - 0.5) * w
        sv = (vv - 0.5) * h

    # 构造投射射线：wrap=True 时按球弧角绕曲率中心轻包绕，保持近等弧长无拉伸
    flat_u = su.ravel()
    flat_v = sv.ravel()
    n_pts = len(flat_u)

    if wrap:
        C_curv, R_curv = _estimate_surface_center(surface, P0, n_axis)
        rad = np.sqrt(flat_u ** 2 + flat_v ** 2)
        ang = np.clip(rad / max(R_curv, 0.12), 0.0, 1.15)
        cos_a = np.cos(ang)[:, None]
        sinc_a = np.where(ang > 1e-6, np.sin(ang) / np.maximum(ang, 1e-6), 1.0)[:, None]
        t_vec = (flat_u[:, None] * tu[None, :] + flat_v[:, None] * tv[None, :]) / max(R_curv, 0.12)
        ray_out = unit(n_axis[None, :] * cos_a + t_vec * sinc_a)
        origins = C_curv[None, :] + ray_out * (R_curv + 1.2)
        dirs = -ray_out
    else:
        pts_plane = P0[None, :] + flat_u[:, None] * tu[None, :] + flat_v[:, None] * tv[None, :]
        origins = pts_plane + n_axis[None, :] * 1.2
        dirs = np.repeat(-n_axis[None, :], n_pts, axis=0)

    P_hit, N_hit, ok = face_ray_hit(surface, origins, dirs, max_dist=3.0)

    # 未命中的极少数边缘点平滑落回局部切球面
    if not np.all(ok):
        fallback_p = P0[None, :] + flat_u[:, None] * tu[None, :] + flat_v[:, None] * tv[None, :]
        P_hit = np.where(ok[:, None], P_hit, fallback_p)
        N_hit = np.where(ok[:, None], N_hit, n_axis[None, :])

    # 抬离表面 offset（远大于细格弦高差，绝不穿进身体，侧面又贴服无悬空）
    V = P_hit + N_hit * float(offset)
    N = unit(N_hit)
    img_uv = np.stack([uu_m.ravel(), vv_m.ravel()], axis=-1).astype(F32)
    prim = _surface_prim_at(surface, P_hit)
    gv = _vertex_alpha_glow(img, img_uv, glow)

    # 构造外看逆时针四边面（u 沿 +T_u，v 沿 +T_v，T_u × T_v = +n_axis）
    stride = int(nx) + 1
    faces = []
    for j in range(int(ny)):
        for i in range(int(nx)):
            a = j * stride + i
            b = a + 1
            c = a + stride + 1
            d = a + stride
            faces.append([a, b, c, d])

    part = Part(
        name=name, v=V, f=faces, skin=skin, bone=bone, n=N, prim=prim,
        img=img, img_uv=img_uv, glow=gv, line=line, dense=dense, keep=keep,
    )
    # 挂接底层 Clay 引用：让 export.py 对贴花透明边走与主头完全一致的场 AO 与 prim（彻底消除微弱暗框！）
    cl = clay_ref if clay_ref is not None else _find_surface_clay(surface)
    if cl is not None and skin is None:
        part._clay = cl
    if return_grid:
        return part, P_hit.reshape(int(ny) + 1, int(nx) + 1, 3), N.reshape(int(ny) + 1, int(nx) + 1, 3), P0, N0
    return part


def _sample_surface_bg(surface, P_grid, N_grid, res=128, skin_override=None):
    """若 surface 带 Skin（或显式传入 head_skin），把贴片位置对应的真实头皮颜色采样成
    (res, res, 3) float32 sRGB（row 0 = top），让眨眼/受击/晕眼片无缝融入多色花纹脸！"""
    skin = skin_override if skin_override is not None else getattr(surface, 'skin', None)
    if skin is None:
        return None
    ny1, nx1 = P_grid.shape[0], P_grid.shape[1]
    # 在贴片 (u, v) 上双线性插值出像素 3D 位置与法线（row 0 = v=1 顶部）
    u = np.linspace(0.0, nx1 - 1.0, res, dtype=F32)
    v = np.linspace(ny1 - 1.0, 0.0, res, dtype=F32)
    ui = np.clip(np.floor(u).astype(np.int32), 0, nx1 - 2)
    vi = np.clip(np.floor(v).astype(np.int32), 0, ny1 - 2)
    fu = (u - ui)[None, :, None]
    fv = (v - vi)[:, None, None]

    def _interp(G):
        g00 = G[vi[:, None], ui[None, :]]
        g10 = G[vi[:, None], ui[None, :] + 1]
        g01 = G[vi[:, None] + 1, ui[None, :]]
        g11 = G[vi[:, None] + 1, ui[None, :] + 1]
        return (g00 * (1 - fu) + g10 * fu) * (1 - fv) + (g01 * (1 - fu) + g11 * fu) * fv

    P_pix = _interp(P_grid).reshape(-1, 3).astype(F32)
    N_pix = unit(_interp(N_grid).reshape(-1, 3)).astype(F32)
    clay = getattr(surface, '_clay', None)
    if clay is not None:
        prim = clay.prim_at(P_pix)
        uv = clay.uv_at(P_pix, prim=prim)
        ao = clay.ao_at(P_pix, N_pix)
    else:
        prim = None
        uv = None
        ao = np.ones(len(P_pix), dtype=F32)
    ctx = Ctx(P_pix, N_pix, uv=uv, ao=ao, prim=prim)
    col = np.asarray(skin.eval(ctx), dtype=F32)
    # 同步叠加与 export.py 一致的内置轻明暗，确保色值完全贴合周边头皮
    s = float(np.clip(skin.shade, 0.0, 2.0))
    if s > 1e-4:
        nz = N_pix[:, 2]
        top_m = smoothstep(F32(0.35), F32(0.88), nz) * F32(0.065 * s)
        col = col + (np.array([1.0, 0.99, 0.95], F32)[None, :] - col) * top_m[:, None]
        bot_m = (F32(1.0) - smoothstep(F32(-0.55), F32(0.05), nz)) * F32(0.14 * s)
        col = col * (F32(1.0) - bot_m[:, None]) + (col * np.array([0.84, 0.82, 0.89], F32)[None, :]) * bot_m[:, None]
        occ = (F32(1.0) - smoothstep(F32(0.22), F32(0.86), ao)) * F32(0.20 * s)
        col = col * (F32(1.0) - occ[:, None]) + (col * np.array([0.78, 0.76, 0.84], F32)[None, :]) * occ[:, None]
    return np.clip(col, F32(0.0), F32(1.0)).reshape(res, res, 3)


# ==============================================================================
# 四、立体微凸眼球（eye_dome）与黏土眼窝提示（eye_socket_hint）
# ==============================================================================

def eye_dome(surface, at, size=(0.12, 0.13), bulge=0.016, direction=(0.0, -1.0, 0.0),
             tilt=0.0, nx=10, ny=10, disc=False, img=None, name='eye.L', bone='head',
             glow=0.72, line=0.0, dense=2.8, keep=True, clay_ref=None, return_meta=False):
    """生成略微鼓出的立体眼球几何（四周零缝收进表面，中间平滑隆起 bulge，直接贴 2D 眼睛贴花）"""
    part, P_grid, N_grid, P0, N0 = project_patch(
        surface, at, size=size, direction=direction, tilt=tilt,
        nx=nx, ny=ny, offset=0.0022, disc=disc, img=img, name=name, skin=None,
        bone=bone, glow=glow, line=line, dense=dense, keep=keep, clay_ref=clay_ref, return_grid=True,
    )
    uv = part.img_uv
    # 按距中心半径平滑鼓起（r∈[0, 0.78] 内平滑隆起，外圈渐收贴平表面，杜绝侧面露缝）
    dx = (uv[:, 0] - 0.5) * 2.0
    dy = (uv[:, 1] - 0.5) * 2.0
    r = np.sqrt(dx * dx + dy * dy)
    dome_h = np.where(r < 0.80, np.maximum(np.cos(np.clip(r / 0.80, 0.0, 1.0) * math.pi * 0.5), 0.0) ** 1.35, 0.0)
    V = part.v + part.n * (dome_h[:, None] * float(bulge))

    # 重算柔和鼓面法线，与外圈头皮法线平滑衔接
    ny1, nx1 = int(ny) + 1, int(nx) + 1
    Vg = V.reshape(ny1, nx1, 3)
    du = np.gradient(Vg, axis=1)
    dv = np.gradient(Vg, axis=0)
    n_geo = unit(np.cross(du, dv)).reshape(-1, 3)
    blend = smoothstep(0.55, 0.85, r)[:, None]
    N_new = unit(n_geo * (1.0 - blend) + part.n * blend)

    part.v = V
    part.n = N_new
    if return_meta:
        return part, P_grid, N_grid, P0, N0
    return part


def eye_socket_hint(at, gap=0.095, size=(0.11, 0.11), depth=0.018, direction=(0.0, -1.0, 0.0),
                    clay=None, k=0.025, mark=False):
    """给 kit/clay.py 的凹陷眼窝提示：
    - 若传入 clay（Clay 实例），直接用 clay.ell(..., op='sub', both=True) 在头上圆滑压出浅眼窝并返回 clay；
    - 否则返回规格字典 {'center_L', 'center_R', 'r', 'k', 'op': 'sub'} 供怪兽文件自由调用。"""
    if np.ndim(size) == 0:
        w = h = float(size)
    else:
        w, h = float(size[0]), float(size[1])
    c = np.asarray(at, float)
    d = unit(np.asarray(direction, float))
    tu, tv, _ = _surface_tangent_basis(d)
    # 若给了 clay，把左右眼窝中心精准落在当前黏土表面上再略外移半个厚度
    pL = c + tu * float(gap)
    if clay is not None and hasattr(clay, 'ray'):
        hp, hn = face_ray_hit(clay, pL + d * 1.5, -d, max_dist=3.0)
        if hp is not None:
            pL = hp + hn * (float(depth) * 0.35)
    r = (w * 0.56, max(float(depth) * 1.35, 0.018), h * 0.56)
    spec = {
        'center_L': tuple(pL.tolist()),
        'center_R': tuple(mirror(pL).tolist()),
        'r': r,
        'k': float(k),
        'op': 'sub',
        'mark': bool(mark),
    }
    if clay is not None:
        clay.ell(spec['center_L'], r, op='sub', k=float(k), both=True, mark=mark, name='eye_socket')
        return clay
    return spec


# ==============================================================================
# 五、五官零件构造器（返回 Part 或 list[Part]）
# ==============================================================================

def _eye_glow_default(style):
    st = str(style).lower()
    if st in ('glow', 'robot'):
        return 0.96
    if st in ('happy', 'wink'):
        return 0.0
    return 0.72


def face_eye(surface, at, style='round', size=(0.11, 0.12), direction=(0.0, -1.0, 0.0),
             tilt=0.0, side=1, name=None, bone='head', offset=0.0032,
             dome=0.0, glow=None, dense=2.8, tex_size=128, aa=4, **paint_kw):
    """构造单只眼睛 Part（支持平贴曲面或 dome>0 微凸立体眼球）"""
    if np.ndim(size) == 0:
        w = h = float(size)
    else:
        w, h = float(size[0]), float(size[1])
    aspect = float(np.clip(w / max(h, 1e-5), 0.65, 1.45))
    img = paint_eye(style=style, side=side, aspect=aspect, size=tex_size, aa=aa, **paint_kw)
    if name is None:
        name = 'eye' if side == 0 else ('eye.L' if side > 0 else 'eye.R')
    gv = _eye_glow_default(style) if glow is None else float(glow)
    # 左右侧轻微倾斜对称（正 tilt 统一表现为外高内低的英气角）
    ang = float(tilt) * (1.0 if side >= 0 else -1.0)
    if float(dome) > 1e-5:
        return eye_dome(surface, at, size=(w, h), bulge=float(dome), direction=direction,
                        tilt=ang, img=img, name=name, bone=bone, glow=gv, line=0.0, dense=dense)
    g_n = 12 if side == 0 else 8
    return project_patch(surface, at, size=(w, h), direction=direction, tilt=ang,
                         nx=g_n, ny=g_n, offset=offset, img=img, name=name, skin=None,
                         bone=bone, glow=gv, line=0.0, dense=dense)


def face_eyes(surface, at, style='round', size=(0.11, 0.12), gap=0.095,
              direction=(0.0, -1.0, 0.0), tilt=0.0, bone='head', offset=0.0032,
              dome=0.0, glow=None, wink_side=-1, tex_size=128, aa=4, **paint_kw):
    """构造完美对称的一对眼睛（或 single 风格的单只独眼），左右高光保持统一世界光方向！"""
    st = str(style).lower()
    c = np.asarray(at, float)
    d = unit(np.asarray(direction, float))
    tu, _, _ = _surface_tangent_basis(d)

    if st == 'single':
        if np.ndim(size) == 0:
            sz = (float(size) * 1.45, float(size) * 1.45)
        else:
            sz = (float(size[0]), float(size[1]))
        return [face_eye(surface, c, style='single', size=sz, direction=d, tilt=0.0,
                         side=0, name='eye', bone=bone, offset=offset, dome=dome,
                         glow=glow, tex_size=tex_size, aa=aa, **paint_kw)]

    # wink：一只睁眼（shiny）+ 一只眨眼（wink）
    if st == 'wink':
        st_l = 'wink' if wink_side >= 0 else 'shiny'
        st_r = 'wink' if wink_side < 0 else 'shiny'
    else:
        st_l = st_r = st

    pL = c + tu * float(gap)
    pR = c - tu * float(gap)
    # 两侧分别向头部轻微偏转朝向，让圆润脸颊两侧眼睛都自然贴服
    eL = face_eye(surface, pL, style=st_l, size=size, direction=d, tilt=tilt,
                  side=1, name='eye.L', bone=bone, offset=offset, dome=dome,
                  glow=glow, tex_size=tex_size, aa=aa, **paint_kw)
    eR = face_eye(surface, pR, style=st_r, size=size, direction=d, tilt=tilt,
                  side=-1, name='eye.R', bone=bone, offset=offset, dome=dome,
                  glow=glow, tex_size=tex_size, aa=aa, **paint_kw)
    return [eL, eR]


def face_mouth(surface, at, style='smile', size=(0.11, 0.08), direction=(0.0, -1.0, 0.0),
               tilt=0.0, name='mouth', bone='head', offset=0.0030, tex_size=128, aa=4, **paint_kw):
    """构造嘴巴贴片 Part"""
    img = paint_mouth(style=style, size=tex_size, aa=aa, **paint_kw)
    return project_patch(surface, at, size=size, direction=direction, tilt=tilt,
                         nx=8, ny=6, offset=offset, img=img, name=name, skin=None,
                         bone=bone, glow=0.0, line=0.0, dense=2.5)


def face_nose(surface, at, style='dog', size=(0.06, 0.05), direction=(0.0, -1.0, 0.0),
              tilt=0.0, name='nose', bone='head', offset=0.0034, tex_size=96, aa=4, **paint_kw):
    """构造鼻子贴片 Part"""
    img = paint_nose(style=style, size=tex_size, aa=aa, **paint_kw)
    return project_patch(surface, at, size=size, direction=direction, tilt=tilt,
                         nx=6, ny=6, offset=offset, img=img, name=name, skin=None,
                         bone=bone, glow=0.0, line=0.0, dense=2.4)


def face_draw(surface, at, shapes, name='mouth', bone='head', direction=(0.0, -1.0, 0.0), tilt=0.0,
              offset=0.0030, n=None, dense=2.6, px=1300):
    """照着原画自己画线（嘴、鼻子、爪缝、皱纹）。尺寸都是身上的真实长度，原点在 at：
    ('line', [(x, z), …], 粗细, 颜色[, 两头收尖 0..1])；('fill', [(x, z), …], 颜色)；('oval', (x, z, rx, rz), 颜色)"""
    xy = np.concatenate([np.asarray(h[1], float).reshape(-1, 2) if h[0] != 'oval' else
                         np.array([[h[1][0] - h[1][2], h[1][1] - h[1][3]], [h[1][0] + h[1][2], h[1][1] + h[1][3]]])
                         for h in shapes])
    pad = max([h[2] for h in shapes if h[0] == 'line'] + [0.004]) + 0.006
    lo, hi = xy.min(0) - pad, xy.max(0) + pad
    hi[0] = max(hi[0], -lo[0]); lo[0] = -hi[0]                    # 左右一样宽，中线落在正中
    w, h_ = hi - lo
    cx, cz = (lo + hi) / 2
    cv, ar, k = _phys_canvas(w, h_, width_px=int(np.clip(w * px, 96, 320)))
    f = lambda q: [((x - cx) * k, (z - cz) * k) for x, z in q]
    for h in shapes:
        if h[0] == 'line':
            cv.stroke_curve(f(h[1]), h[3], w0=h[2] * k, taper=h[4] if len(h) > 4 else 0.35, samples=40)
        elif h[0] == 'fill':
            cv.fill(cv.sd_curved_poly(f(h[1]), samples_per_seg=8), h[2])
        else:
            (x, z), = f([h[1][:2]])
            cv.fill(cv.sd_ellipse(x, z, h[1][2] * k, h[1][3] * k), h[2])
    d = unit(np.asarray(direction, float))
    tu, tv, _ = _surface_tangent_basis(d)
    nx = n or int(np.clip(round(w / 0.022), 4, 10)); ny = n or int(np.clip(round(h_ / 0.022), 2, 8))
    return project_patch(surface, np.asarray(at, float) + tu * cx + tv * cz, size=(w, h_), direction=direction, tilt=tilt,
                         nx=nx, ny=ny, offset=offset, img=cv.render(), name=name, bone=bone, dense=dense)


def face_cheek(surface, at, style='oval', size=(0.08, 0.055), gap=0.145,
               direction=(0.0, -1.0, 0.0), tilt=0.0, bone='head', offset=0.0024,
               tex_size=96, aa=4, **paint_kw):
    """构造对称左右腮红贴片 list[Part]"""
    c = np.asarray(at, float)
    d = unit(np.asarray(direction, float))
    tu, _, _ = _surface_tangent_basis(d)
    img = paint_cheek(style=style, size=tex_size, aa=aa, **paint_kw)
    cL = project_patch(surface, c + tu * float(gap), size=size, direction=d, tilt=tilt,
                       nx=6, ny=6, offset=offset, img=img, name='cheek.L', skin=None,
                       bone=bone, glow=0.0, line=0.0, dense=2.0)
    cR = project_patch(surface, c - tu * float(gap), size=size, direction=d, tilt=-tilt,
                       nx=6, ny=6, offset=offset, img=img, name='cheek.R', skin=None,
                       bone=bone, glow=0.0, line=0.0, dense=2.0)
    return [cL, cR]


def face_brow(surface, at, style='arc', size=(0.095, 0.048), gap=0.095,
              direction=(0.0, -1.0, 0.0), tilt=0.0, bone='head', offset=0.0035,
              tex_size=96, aa=4, **paint_kw):
    """构造对称左右眉毛贴片 list[Part]"""
    c = np.asarray(at, float)
    d = unit(np.asarray(direction, float))
    tu, _, _ = _surface_tangent_basis(d)
    imgL = paint_brow(style=style, side=1, size=tex_size, aa=aa, **paint_kw)
    imgR = paint_brow(style=style, side=-1, size=tex_size, aa=aa, **paint_kw)
    bL = project_patch(surface, c + tu * float(gap), size=size, direction=d, tilt=tilt,
                       nx=6, ny=5, offset=offset, img=imgL, name='brow.L', skin=None,
                       bone=bone, glow=0.0, line=0.0, dense=2.2)
    bR = project_patch(surface, c - tu * float(gap), size=size, direction=d, tilt=-tilt,
                       nx=6, ny=5, offset=offset, img=imgR, name='brow.R', skin=None,
                       bone=bone, glow=0.0, line=0.0, dense=2.2)
    return [bL, bR]


def face_mask(surface, at, style='band', size=(0.34, 0.16), direction=(0.0, -1.0, 0.0),
              tilt=0.0, name='face_mask', bone='head', offset=0.0018, tex_size=192, aa=4, **paint_kw):
    """构造贴在眼睛背后的眼罩 / 浣熊面罩 / 熊猫眼斑 Part"""
    img = paint_mask(style=style, size=tex_size, aa=aa, **paint_kw)
    return project_patch(surface, at, size=size, direction=direction, tilt=tilt,
                         nx=14, ny=8, offset=offset, img=img, name=name, skin=None,
                         bone=bone, glow=0.0, line=0.0, dense=2.2)


def face_glasses(surface, at, style='round', size=(0.33, 0.16), direction=(0.0, -1.0, 0.0),
                 tilt=0.0, name='face_glasses', bone='head', offset=0.0020,
                 front=False, tex_size=192, aa=4, **paint_kw):
    """构造眼镜贴片 Part（front=False 默认放眼后衬框避免遮住眼珠，front=True 放眼前）"""
    img = paint_glasses(style=style, size=tex_size, aa=aa, **paint_kw)
    off = 0.0046 if front else float(offset)
    return project_patch(surface, at, size=size, direction=direction, tilt=tilt,
                         nx=14, ny=8, offset=off, img=img, name=name, skin=None,
                         bone=bone, glow=0.0, line=0.0, dense=2.4)


def face_goggles(surface, at, style='twin', size=(0.35, 0.17), direction=(0.0, -1.0, 0.0),
                 tilt=0.0, name='face_goggles', bone='head', offset=0.0020,
                 front=False, tex_size=192, aa=4, **paint_kw):
    """构造护目镜贴片 Part（front=False 默认放眼后衬托大眼，front=True 放眼前）"""
    img = paint_goggles(style=style, size=tex_size, aa=aa, **paint_kw)
    off = 0.0046 if front else float(offset)
    return project_patch(surface, at, size=size, direction=direction, tilt=tilt,
                         nx=14, ny=8, offset=off, img=img, name=name, skin=None,
                         bone=bone, glow=0.0, line=0.0, dense=2.4)


def face_freckles(surface, at, size=(0.075, 0.045), gap=0.13, direction=(0.0, -1.0, 0.0),
                  bone='head', offset=0.0027, tex_size=96, aa=4, **paint_kw):
    """构造左右对称雀斑贴片 list[Part]"""
    c = np.asarray(at, float)
    d = unit(np.asarray(direction, float))
    tu, _, _ = _surface_tangent_basis(d)
    img = paint_freckles(size=tex_size, aa=aa, **paint_kw)
    fL = project_patch(surface, c + tu * float(gap), size=size, direction=d,
                       nx=5, ny=5, offset=offset, img=img, name='freckles.L', skin=None,
                       bone=bone, glow=0.0, line=0.0, dense=2.0)
    fR = project_patch(surface, c - tu * float(gap), size=size, direction=d,
                       nx=5, ny=5, offset=offset, img=img, name='freckles.R', skin=None,
                       bone=bone, glow=0.0, line=0.0, dense=2.0)
    return [fL, fR]


def face_whiskers(surface, at, style='lines', size=(0.085, 0.065), gap=0.155,
                  direction=(0.0, -1.0, 0.0), bone='head', offset=0.0028,
                  tex_size=96, aa=4, **paint_kw):
    """构造左右对称胡须（style='lines' 胡须线 / 'dots' 胡须斑点）"""
    c = np.asarray(at, float)
    d = unit(np.asarray(direction, float))
    tu, _, _ = _surface_tangent_basis(d)
    imgL = paint_whiskers(style=style, side=1, size=tex_size, aa=aa, **paint_kw)
    imgR = paint_whiskers(style=style, side=-1, size=tex_size, aa=aa, **paint_kw)
    wL = project_patch(surface, c + tu * float(gap), size=size, direction=d,
                       nx=6, ny=5, offset=offset, img=imgL, name='whiskers.L', skin=None,
                       bone=bone, glow=0.0, line=0.0, dense=2.2)
    wR = project_patch(surface, c - tu * float(gap), size=size, direction=d,
                       nx=6, ny=5, offset=offset, img=imgR, name='whiskers.R', skin=None,
                       bone=bone, glow=0.0, line=0.0, dense=2.2)
    return [wL, wR]


def face_whisker_dots(surface, at, size=(0.06, 0.045), gap=0.125, **kw):
    """胡须三点斑便捷入口"""
    return face_whiskers(surface, at, style='dots', size=size, gap=gap, **kw)


def face_tears(surface, at, size=(0.048, 0.065), gap=0.11, direction=(0.0, -1.0, 0.0),
               bone='head', offset=0.0038, tex_size=96, aa=4, **paint_kw):
    """构造眼角左右对称泪滴贴片 list[Part]"""
    c = np.asarray(at, float)
    d = unit(np.asarray(direction, float))
    tu, _, _ = _surface_tangent_basis(d)
    img = paint_tears(size=tex_size, aa=aa, **paint_kw)
    tL = project_patch(surface, c + tu * float(gap), size=size, direction=d, tilt=-10.0,
                       nx=6, ny=6, offset=offset, img=img, name='tear.L', skin=None,
                       bone=bone, glow=0.35, line=0.0, dense=2.2)
    tR = project_patch(surface, c - tu * float(gap), size=size, direction=d, tilt=10.0,
                       nx=6, ny=6, offset=offset, img=img, name='tear.R', skin=None,
                       bone=bone, glow=0.35, line=0.0, dense=2.2)
    return [tL, tR]


# ==============================================================================
# 六、眨眼（lid.L/R）、受击（prop.hit）与倒下（prop.faint）隐藏弹出表情片
# ==============================================================================

def _sample_rgba_np(img, u, v):
    """从 (H, W, 4) uint8 RGBA 贴图双线性采样返回 (..., 4) float32（v 向上，越界透明）"""
    H, W = img.shape[0], img.shape[1]
    u = np.asarray(u, F32)
    v = np.asarray(v, F32)
    inside = (u >= F32(0.0)) & (u <= F32(1.0)) & (v >= F32(0.0)) & (v <= F32(1.0))
    uc = np.clip(u, F32(0.0), F32(1.0)) * F32(W - 1)
    vc = np.clip(F32(1.0) - v, F32(0.0), F32(1.0)) * F32(H - 1)
    x0 = np.floor(uc).astype(np.int32); x1 = np.minimum(x0 + 1, W - 1)
    y0 = np.floor(vc).astype(np.int32); y1 = np.minimum(y0 + 1, H - 1)
    fx = (uc - x0)[..., None]; fy = (vc - y0)[..., None]
    c00 = img[y0, x0].astype(F32) / F32(255.0)
    c10 = img[y0, x1].astype(F32) / F32(255.0)
    c01 = img[y1, x0].astype(F32) / F32(255.0)
    c11 = img[y1, x1].astype(F32) / F32(255.0)
    out = (c00 * (F32(1.0) - fx) + c10 * fx) * (F32(1.0) - fy) + (c01 * (F32(1.0) - fx) + c11 * fx) * fy
    out = np.where(inside[..., None], out, F32(0.0))
    return out


def _phys_canvas(bw, bh, width_px=320, aa=4):
    """按物理宽高 (bw, bh) 建各向同性画布：y∈[-1,1]，x∈[-ar, +ar]（圆不拉扁、描边各向等宽）"""
    ar = float(bw) / max(float(bh), 1e-6)
    W = int(width_px) + (int(width_px) % 2)
    H = max(96, int(round(W / max(ar, 0.25))))
    H += H % 2
    cv = VectorCanvas(W, H, aa=aa)
    cv.x = cv.x * F32(ar)
    cv.px = F32(2.0 / cv.sh)
    return cv, ar, 2.0 / max(float(bh), 1e-6)


def _draw_band_accessory(cv, kind, style, centers_x, eye_r, scale,
                         col, trim, lens, rim, layer='both', lens_alpha=0.16):
    """在各向同性眼带画布上按精确眼心 centers_x 画无畸变面罩 / 眼镜 / 护目镜"""
    st = str(style).lower()
    if kind == 'mask':
        if layer == 'fg':
            return
        if st == 'panda':
            ds = [cv.sd_ellipse(cx, 0.0, eye_r * 1.18, eye_r * 1.32, rot=(14.0 if cx < 0 else -14.0))
                  for cx in centers_x]
            sd = ds[0] if len(ds) == 1 else cv.union(ds[0], ds[1], k=0.0)
        elif st == 'v_mask' and len(centers_x) == 2:
            g = abs(centers_x[1])
            w_o = g + eye_r * 1.38
            h_t = eye_r * 1.20
            pts = [
                (-w_o, h_t * 0.92), (-g * 0.9, h_t * 1.05), (0.0, h_t * 0.42),
                (g * 0.9, h_t * 1.05), (w_o, h_t * 0.92), (w_o * 0.90, -h_t * 0.55),
                (g * 0.85, -h_t * 1.12), (0.0, -h_t * 0.35), (-g * 0.85, -h_t * 1.12), (-w_o * 0.90, -h_t * 0.55),
            ]
            sd = cv.sd_curved_poly(pts, samples_per_seg=8)
        else:
            # 浣熊 / 侠盗横带眼罩：双圆紧贴眼位 + 顺滑鼻梁桥
            ds = [cv.sd_ellipse(cx, 0.0, eye_r * 1.25, eye_r * 1.18, rot=(6.0 if cx < 0 else -6.0))
                  for cx in centers_x]
            sd = ds[0]
            for d2 in ds[1:]:
                sd = cv.union(sd, d2, k=eye_r * 0.28)
            if len(centers_x) == 2:
                db = cv.sd_round_box(0.0, 0.02, abs(centers_x[1]), eye_r * 0.52, r=eye_r * 0.25)
                sd = cv.union(sd, db, k=eye_r * 0.25)
        cv.fill(sd, col)
        if trim:
            cv.stroke(sd, trim, width=eye_r * 0.20, align='in')
        cv.stroke(sd, rim, width=eye_r * 0.13)
        return

    if kind == 'glasses':
        r_g = eye_r * 1.18
        if st == 'square':
            ds = [cv.sd_round_box(cx, 0.0, r_g * 1.02, r_g * 0.90, r=r_g * 0.28) for cx in centers_x]
        elif st == 'oval':
            ds = [cv.sd_ellipse(cx, 0.0, r_g * 1.10, r_g * 0.88) for cx in centers_x]
        else:
            ds = [cv.sd_circle(cx, 0.0, r_g) for cx in centers_x]
        if layer in ('both', 'fg'):
            if lens_alpha > 1e-3:
                for cx, d in zip(centers_x, ds):
                    cv.fill(d, lens, alpha=lens_alpha)
                    cv.push_clip(d)
                    cv.fill(cv.sd_round_box(cx - r_g * 0.24, r_g * 0.30, r_g * 1.1, r_g * 0.14,
                                            r=r_g * 0.06, rot=36.0), '#ffffff', alpha=0.38)
                    cv.pop_clip()
            if len(centers_x) == 2:
                bx = max(0.05, abs(centers_x[1]) - r_g * 0.92)
                bpts = [(-bx, r_g * 0.10), (0.0, r_g * 0.24), (bx, r_g * 0.10)]
                cv.stroke_curve(bpts, rim, w0=r_g * 0.28, w1=r_g * 0.28, samples=10)
                cv.stroke_curve(bpts, col, w0=r_g * 0.15, w1=r_g * 0.15, samples=10)
            for d in ds:
                cv.stroke(d, rim, width=r_g * 0.30)
                cv.stroke(d, col, width=r_g * 0.17)
        return

    if kind == 'goggles':
        if st == 'diver':
            half_x = (abs(centers_x[-1]) + eye_r * 1.35) if len(centers_x) == 2 else (eye_r * 1.32)
            hy = eye_r * 1.12
            d_out = cv.sd_round_box(0.0, 0.0, half_x, hy, r=hy * 0.65)
            d_in = cv.sd_round_box(0.0, 0.0, half_x - eye_r * 0.28, hy - eye_r * 0.24, r=hy * 0.45)
            if layer in ('both', 'bg'):
                cv.fill(d_out, col)
                cv.stroke(d_out, rim, width=eye_r * 0.15)
            if layer in ('both', 'fg'):
                if lens_alpha > 1e-3:
                    cv.fill(d_in, lens, alpha=lens_alpha)
                    cv.push_clip(d_in)
                    cv.fill(cv.sd_round_box(-half_x * 0.28, hy * 0.34, half_x * 0.9, eye_r * 0.16,
                                            r=eye_r * 0.06, rot=24.0), '#ffffff', alpha=0.42)
                    cv.pop_clip()
                cv.stroke(d_out, rim, width=eye_r * 0.14)
                cv.stroke(d_in, trim or '#e8be4a', width=eye_r * 0.14)
                cv.stroke(d_in, rim, width=eye_r * 0.08)
            return
        # 双镜探险护目镜
        r_out = eye_r * 1.32
        r_in = eye_r * 0.98
        half_strap = (abs(centers_x[-1]) + r_out * 1.08) if len(centers_x) == 2 else (r_out * 1.2)
        if layer in ('both', 'bg'):
            d_strap = cv.sd_round_box(0.0, 0.0, half_strap, eye_r * 0.34, r=eye_r * 0.14)
            cv.fill(d_strap, _darken(col, 0.32))
            cv.stroke(d_strap, rim, width=eye_r * 0.11)
        if layer in ('both', 'fg'):
            for cx in centers_x:
                do = cv.sd_circle(cx, 0.0, r_out)
                di = cv.sd_circle(cx, 0.0, r_in)
                # 仅画镜圈环（不盖住中心眼珠），内圆加通透镜片反光
                d_ring = cv.sub(do, di)
                cv.fill(d_ring, col)
                if lens_alpha > 1e-3:
                    cv.fill(di, lens, alpha=lens_alpha)
                    cv.push_clip(di)
                    cv.fill(cv.sd_round_box(cx - r_in * 0.25, r_in * 0.28, r_in * 1.0, r_in * 0.16,
                                            r=r_in * 0.06, rot=35.0), '#ffffff', alpha=0.40)
                    cv.pop_clip()
                cv.stroke(do, rim, width=eye_r * 0.13)
                cv.stroke(di, trim or '#e8be4a', width=eye_r * 0.12)
                cv.stroke(di, rim, width=eye_r * 0.07)
            if len(centers_x) == 2:
                db = cv.sd_round_box(0.0, 0.0, eye_r * 0.28, eye_r * 0.32, r=eye_r * 0.10)
                cv.fill(db, trim or '#e8be4a')
                cv.stroke(db, rim, width=eye_r * 0.10)


def _face_eye_band(surface, at, eye_st, ew, eh, gap, direction, tilt, bone,
                   mask_st, mask_col, mask_trim,
                   glasses_st, glasses_col, glasses_lens,
                   goggles_st, goggles_col, goggles_trim,
                   eye_glow, tex_size, aa, paint_kw):
    """当眼睛配有面罩 / 眼镜 / 护目镜时，把眼周配件与双眼合绘在同一张各向同性高清曲面贴片上，
    并在中线无缝切成 eye.L / eye.R（零方框挖洞、零中缝、镜框与眼珠精准同心、仅眼珠自发光）。
    同时返回 band_meta 供眨眼/受击/倒下片无缝保留面罩和镜框！"""
    is_single = (str(eye_st).lower() == 'single')
    g = 0.0 if is_single else float(gap)
    bw = max(g * 2.0 + ew * 1.68, ew * 2.65) if not is_single else (ew * 1.85)
    bh = eh * (1.58 if goggles_st else 1.52)

    cv, ar, sc = _phys_canvas(bw, bh, width_px=320, aa=aa)
    centers_x = [0.0] if is_single else [-g * sc, g * sc]
    eye_r = max(ew, eh) * 0.36 * sc

    # 1. 背景层（面罩 / 护目镜绑带）
    if mask_st:
        _draw_band_accessory(cv, 'mask', mask_st, centers_x, eye_r, sc,
                             mask_col, mask_trim, None, paint_kw.get('rim', _INK), layer='bg')
    if goggles_st:
        _draw_band_accessory(cv, 'goggles', goggles_st, centers_x, eye_r, sc,
                             goggles_col, goggles_trim, '#b8f0ff', paint_kw.get('rim', _INK), layer='bg')
    bg_only_rgba = cv.render()

    # 2. 合成高清眼睛到精确眼心位置，并记录纯眼珠 alpha 用于精准控制顶点发光
    aspect = float(np.clip(ew / max(eh, 1e-5), 0.65, 1.45))
    eye_alpha_sub = np.zeros((cv.sh, cv.sw), dtype=F32)
    hx = ew * 0.5 * sc
    hy = eh * 0.5 * sc
    eye_specs = [(0, 0.0, 'single')] if is_single else [
        (-1, -g * sc, 'wink' if eye_st == 'wink' else eye_st),
        (1, g * sc, 'shiny' if eye_st == 'wink' else eye_st),
    ]
    for sd, cx, est in eye_specs:
        eimg = paint_eye(style=est, side=sd, aspect=aspect, size=tex_size, aa=aa, **paint_kw)
        u_loc = (cv.x - F32(cx - hx)) / F32(2.0 * hx)
        v_loc = (cv.y - F32(-hy)) / F32(2.0 * hy)
        rgba = _sample_rgba_np(eimg, u_loc, v_loc)
        cv._over(rgba[..., :3], rgba[..., 3])
        eye_alpha_sub = np.maximum(eye_alpha_sub, rgba[..., 3])

    # 3. 前景层（眼镜/护目镜镜框与通透玻璃斜反光），同时单独留一份供眨眼片叠加
    cv_fg, _, _ = _phys_canvas(bw, bh, width_px=320, aa=aa)
    if glasses_st:
        _draw_band_accessory(cv, 'glasses', glasses_st, centers_x, eye_r, sc,
                             glasses_col, None, glasses_lens, paint_kw.get('rim', _INK), layer='fg', lens_alpha=0.14)
        _draw_band_accessory(cv_fg, 'glasses', glasses_st, centers_x, eye_r, sc,
                             glasses_col, None, glasses_lens, paint_kw.get('rim', _INK), layer='fg', lens_alpha=0.14)
    if goggles_st:
        _draw_band_accessory(cv, 'goggles', goggles_st, centers_x, eye_r, sc,
                             goggles_col, goggles_trim, '#b8f0ff', paint_kw.get('rim', _INK), layer='fg', lens_alpha=0.16)
        _draw_band_accessory(cv_fg, 'goggles', goggles_st, centers_x, eye_r, sc,
                             goggles_col, goggles_trim, '#b8f0ff', paint_kw.get('rim', _INK), layer='fg', lens_alpha=0.16)
    fg_only_rgba = cv_fg.render()
    full_rgba = cv.render()

    # 下采样纯眼珠 alpha 到 (H, W) 用于顶点发光
    s = cv.ss
    eye_al_img = eye_alpha_sub.reshape(cv.h, s, cv.w, s).mean(axis=(1, 3)) if s > 1 else eye_alpha_sub
    eye_al_u8 = np.zeros((cv.h, cv.w, 4), dtype=np.uint8)
    eye_al_u8[..., 3] = np.clip(np.round(eye_al_img * 255.0), 0, 255).astype(np.uint8)

    # 4. 投射一整张 (16×8) 光滑曲面网，保证跨中线完全连续
    nx, ny = (12, 10) if is_single else (16, 10)
    full_part, P_grid, N_grid, P0, N0 = project_patch(
        surface, at, size=(bw, bh), direction=direction, tilt=tilt,
        nx=nx, ny=ny, offset=0.0032, img=full_rgba, name='eye', skin=None,
        bone=bone, glow=0.0, line=0.0, dense=2.8, keep=True, return_grid=True,
    )
    gv_val = _eye_glow_default(eye_st) if eye_glow is None else float(eye_glow)
    band_meta = {
        'bw': bw, 'bh': bh, 'g': g, 'bg_rgba': bg_only_rgba, 'fg_rgba': fg_only_rgba,
    }

    if is_single:
        full_part.glow = _vertex_alpha_glow(eye_al_u8, full_part.img_uv, gv_val)
        return [full_part], band_meta

    # 在中线 i = nx // 2 无缝切分为 eye.R（u∈[0,0.5]，-X）与 eye.L（u∈[0.5,1]，+X）
    mid_i = nx // 2
    half_w = cv.w // 2
    ny1, nx1 = ny + 1, nx + 1
    Vg = full_part.v.reshape(ny1, nx1, 3)
    Ng = full_part.n.reshape(ny1, nx1, 3)
    Prg = full_part.prim.reshape(ny1, nx1) if full_part.prim is not None else None

    def _slice_half(i0, i1, img_sub, al_sub, pname):
        Vs = Vg[:, i0:i1 + 1, :].reshape(-1, 3)
        Ns = Ng[:, i0:i1 + 1, :].reshape(-1, 3)
        Prs = Prg[:, i0:i1 + 1].reshape(-1) if Prg is not None else None
        sw_cols = i1 - i0
        us = np.linspace(0.0, 1.0, sw_cols + 1)
        vs = np.linspace(0.0, 1.0, ny + 1)
        uu, vv = np.meshgrid(us, vs)
        iuv = np.stack([uu.ravel(), vv.ravel()], axis=-1).astype(F32)
        faces = []
        st = sw_cols + 1
        for j in range(ny):
            for i in range(sw_cols):
                a = j * st + i
                faces.append([a, a + 1, a + st + 1, a + st])
        gw = _vertex_alpha_glow(al_sub, iuv, gv_val)
        p_h = Part(name=pname, v=Vs, f=faces, skin=None, bone=bone, n=Ns, prim=Prs,
                   img=img_sub.copy(), img_uv=iuv, glow=gw, line=0.0, dense=2.8, keep=True)
        if getattr(full_part, '_clay', None) is not None:
            p_h._clay = full_part._clay
        return p_h

    pR = _slice_half(0, mid_i, full_rgba[:, :half_w], eye_al_u8[:, :half_w], 'eye.R')
    pL = _slice_half(mid_i, nx, full_rgba[:, half_w:], eye_al_u8[:, half_w:], 'eye.L')
    return [pL, pR], band_meta


def _composite_band_onto_lid(bg_rgb, band_meta, cx_phys, lid_w, lid_h, fg_after=False):
    """把眼带背景（面罩）或前景（眼镜/护目镜框）精准贴合到眨眼/受击/倒下贴片坐标上"""
    if band_meta is None:
        return bg_rgb, None
    bw, bh = band_meta['bw'], band_meta['bh']
    res = bg_rgb.shape[0]
    u_lid = np.linspace(-0.5, 0.5, res, dtype=F32)
    v_lid = np.linspace(0.5, -0.5, res, dtype=F32)
    px = F32(cx_phys) + u_lid[None, :] * F32(lid_w)
    py = v_lid[:, None] * F32(lid_h)
    ub = px / F32(bw) + F32(0.5)
    vb = py / F32(bh) + F32(0.5)
    bg_s = _sample_rgba_np(band_meta['bg_rgba'], ub, vb)
    out = bg_rgb * (F32(1.0) - bg_s[..., 3:4]) + bg_s[..., :3] * bg_s[..., 3:4]
    fg_s = _sample_rgba_np(band_meta['fg_rgba'], ub, vb) if fg_after else None
    return np.clip(out, F32(0.0), F32(1.0)), fg_s


def _build_popout_patch(surface, at, size, direction, tilt, offset, dome,
                        paint_fn, name, bone_name, skin_col='#f5f2e6',
                        head_skin=None, tex_size=128, band_meta=None, cx_phys=0.0):
    """构造单块精确弹出覆盖片，返回 (part_shown, P0, N0)：
    支持自动采样真实多色头皮 + 叠加面罩/镜框底图，并在深色面罩上自动提亮闭眼线保证清晰。"""
    if float(dome) > 1e-5:
        part, Pg, Ng, P0, N0 = eye_dome(
            surface, at, size=size, bulge=float(dome) + 0.0022, direction=direction,
            tilt=tilt, nx=8, ny=8, disc=True, img=None, name=name, bone=bone_name,
            glow=0.0, line=0.0, dense=2.4, keep=True, return_meta=True,
        )
        part.v = part.v + part.n * max(float(offset) - 0.0022, 0.0020)
    else:
        part, Pg, Ng, P0, N0 = project_patch(
            surface, at, size=size, direction=direction, tilt=tilt,
            nx=6, ny=6, offset=offset, disc=True, img=None, name=name, skin=None,
            bone=bone_name, glow=0.0, line=0.0, dense=2.4, keep=True, return_grid=True, level='line',
        )
    # 采样底色需在完整矩形贴图空间采样（disc 贴片 img_uv 落在 [0,1]² 内接圆中，仍直接对应相同矩形贴图）
    _, Pg_rect, Ng_rect, _, _ = project_patch(
        surface, at, size=size, direction=direction, tilt=tilt,
        nx=8, ny=8, offset=offset, disc=False, img=None, name='_tmp_bg', skin=None,
        bone=bone_name, glow=0.0, line=0.0, dense=2.0, keep=False, return_grid=True, level='line',
    )

    bg_rgb = _sample_surface_bg(surface, Pg_rect, Ng_rect, res=tex_size, skin_override=head_skin)
    if bg_rgb is None:
        base_c = rgb(skin_col).astype(F32)
        bg_rgb = np.broadcast_to(base_c[None, None, :], (tex_size, tex_size, 3)).copy()

    fg_s = None
    if band_meta is not None:
        bg_rgb, fg_s = _composite_band_onto_lid(bg_rgb, band_meta, cx_phys, size[0], size[1], fg_after=True)

    avg_col = tuple(float(x) for x in bg_rgb.reshape(-1, 3).mean(axis=0))
    # 检查中心亮度：若落在黑色熊猫斑/深色面罩上，自动用浅米白画闭眼线防隐身
    c0, c1 = tex_size // 3, (2 * tex_size) // 3
    ctr = bg_rgb[c0:c1, c0:c1].reshape(-1, 3).mean(axis=0)
    luma = float(0.299 * ctr[0] + 0.587 * ctr[1] + 0.114 * ctr[2])
    auto_light_line = (luma < 0.28)

    img = paint_fn(bg_rgb, avg_col, auto_light_line)
    # 若有前景眼镜/护目镜框，叠加到闭眼片最上层，眨眼时镜框丝毫不消失
    if fg_s is not None and float(fg_s[..., 3].max()) > 1e-3:
        im_f = img.astype(F32) / F32(255.0)
        fa = fg_s[..., 3:4]
        im_f[..., :3] = im_f[..., :3] * (F32(1.0) - fa) + fg_s[..., :3] * fa
        img = np.empty_like(img)
        img[..., :3] = np.clip(np.round(im_f[..., :3] * F32(255.0)), 0, 255).astype(np.uint8)
        img[..., 3] = 255

    # 边上一圈收下去贴住脸：从侧面看不会露出底下的眼睛
    r = 2 * np.hypot(part.img_uv[:, 0] - .5, part.img_uv[:, 1] - .5)
    part.v = part.v - part.n * ((float(offset) - 0.0033) * smoothstep(.84, 1.0, r))[:, None]

    part.img = img
    # 关键：必须显式传 shade=0.0 的 Skin（绝不留 skin=None），避免头内接触 AO 把眼皮压黑
    part.skin = Skin(avg_col, shade=0.0)
    part._clay = None
    part.line = 0.0
    part.glow = 0.0
    return part, P0, N0


def _tuck_into_bone(parts, H, T):
    """按共享协议 v_rest = H + 0.5 * (v_shown - T) 把弹出片折藏进头内，并保留原外法线"""
    H = np.asarray(H, float)
    T = np.asarray(T, float)
    for p in parts:
        p.v = H[None, :] + 0.5 * (p.v - T[None, :])


def _safe_tuck_len(surface, v_shown_list, T, nrm_out, min_len=0.030):
    """自动核验并取一个能让所有 v_rest 彻底缩藏在头皮内侧的骨长 L"""
    T = np.asarray(T, float)
    nrm = unit(np.asarray(nrm_out, float))
    V_all = np.vstack([p.v for p in v_shown_list])
    # 估每个顶点沿 nrm_out 方向相对 T 的最大外突量，加上安全余量
    proj = np.dot(V_all - T[None, :], nrm)
    L = max(float(min_len), float(proj.max()) * 0.6 + 0.028)
    # 若 surface 是 Clay，再直接用 SDF 校验每个 v_rest 都严格在内部（d < -0.008）
    clay = surface if hasattr(surface, 'eval') else getattr(surface, '_clay', None)
    if clay is not None and hasattr(clay, 'eval'):
        for _ in range(4):
            H = T - nrm * L
            vr = H[None, :] + 0.5 * (V_all - T[None, :])
            dmax = float(np.max(clay.eval(vr)))
            if dmax < -0.006:
                break
            L += max(0.012, dmax + 0.010)
    return min(L, 0.14)


def _tight_lid_size(w, h, gap, single, scale=0.96):
    """把眨眼/受击/倒下片尺寸收紧在眼廓外沿，不越过中线、不误压嘴角"""
    lw = w * scale
    lh = h * scale
    if not single and float(gap) > 0:
        lw = min(lw, max(float(gap) * 1.85, w * 0.80))
    return (lw, lh)


def face_lids(m, surface, at, size=(0.11, 0.12), gap=0.095, direction=(0.0, -1.0, 0.0),
              tilt=0.0, parent='head', skin_col='#f5f2e6', head_skin=None, line_col=_INK,
              style='closed', lash=False, single=False, dome=0.0, offset=0.0078,
              tuck=0.032, tex_size=128, aa=4, band_meta=None):
    """给怪兽加可眨眼眼皮（注册骨头 lid.L / lid.R，返回隐藏态 Part 列表并已就绪）。
    绑定态睁眼；动画将 lid.* 设 location=(0, bone.length, 0), scale=(2,2,2) 即严丝合缝闭眼。"""
    if np.ndim(size) == 0:
        w = h = float(size)
    else:
        w, h = float(size[0]), float(size[1])
    # 眼睛画在贴片内 74% 区域，0.94× 眼片即可 100% 严密遮住睁眼且绝不盖到嘴角
    lid_sz = _tight_lid_size(w, h, gap, single, scale=1.02)
    c = np.asarray(at, float)
    d = unit(np.asarray(direction, float))
    tu, _, _ = _surface_tangent_basis(d)

    out = []
    sides = [(0, 'lid.L', c, 0.0, 0.0)] if single else [
        (1, 'lid.L', c + tu * float(gap), float(tilt), float(gap)),
        (-1, 'lid.R', c - tu * float(gap), -float(tilt), -float(gap)),
    ]
    for sd, bname, pos, ang, cxp in sides:
        def _mk(bg, avg, light_ln, s_=sd):
            lc = '#f0ece2' if (light_ln and line_col == _INK) else line_col
            return paint_lid(skin_col=avg, line_col=lc, style=style, lash=lash,
                             side=s_, bg_rgb=bg, size=tex_size, aa=aa)
        part, P0, N0 = _build_popout_patch(
            surface, pos, lid_sz, d, ang, offset, dome, _mk,
            name=bname, bone_name=bname, skin_col=skin_col, head_skin=head_skin,
            tex_size=tex_size, band_meta=band_meta, cx_phys=cxp,
        )
        T = P0
        L = _safe_tuck_len(surface, [part], T, N0, min_len=tuck)
        H = T - N0 * L
        m.bone(bname, parent, H, T)
        _tuck_into_bone([part], H, T)
        out.append(part)
    return out


def face_hit_patch(m, surface, at, size=(0.11, 0.12), gap=0.095, direction=(0.0, -1.0, 0.0),
                   tilt=0.0, parent='head', skin_col='#f5f2e6', head_skin=None, line_col=_INK,
                   single=False, dome=0.0, offset=0.0080, tuck=0.036, tex_size=128, aa=4,
                   band_meta=None):
    """受击挤眼覆盖片（注册单根骨头 prop.hit，零件名 face_hit.L/.R 不含 'eye' 子串）"""
    if np.ndim(size) == 0:
        w = h = float(size)
    else:
        w, h = float(size[0]), float(size[1])
    sz = _tight_lid_size(w, h, gap, single, scale=1.02)
    c = np.asarray(at, float)
    d = unit(np.asarray(direction, float))
    tu, _, _ = _surface_tangent_basis(d)

    bname = 'prop.hit'
    specs = [(0, 'face_hit', c, 0.0, 0.0)] if single else [
        (1, 'face_hit.L', c + tu * float(gap), float(tilt), float(gap)),
        (-1, 'face_hit.R', c - tu * float(gap), -float(tilt), -float(gap)),
    ]
    parts, pts0, nrms0 = [], [], []
    for sd, pname, pos, ang, cxp in specs:
        def _mk(bg, avg, light_ln, s_=sd):
            lc = '#f0ece2' if (light_ln and line_col == _INK) else line_col
            return paint_hit_eyes(skin_col=avg, line_col=lc, side=s_, bg_rgb=bg, size=tex_size, aa=aa)
        p, P0, N0 = _build_popout_patch(
            surface, pos, sz, d, ang, offset, dome, _mk,
            name=pname, bone_name=bname, skin_col=skin_col, head_skin=head_skin,
            tex_size=tex_size, band_meta=band_meta, cx_phys=cxp,
        )
        parts.append(p); pts0.append(P0); nrms0.append(N0)

    T_mid = np.mean(pts0, axis=0)
    N_mid = unit(np.mean(nrms0, axis=0))
    L = _safe_tuck_len(surface, parts, T_mid, N_mid, min_len=tuck)
    H = T_mid - N_mid * L
    m.bone(bname, parent, H, T_mid)
    _tuck_into_bone(parts, H, T_mid)
    return parts


def face_faint_patch(m, surface, at, style='swirl', size=(0.11, 0.12), gap=0.095,
                     direction=(0.0, -1.0, 0.0), tilt=0.0, parent='head',
                     skin_col='#f5f2e6', head_skin=None, line_col=_INK,
                     single=False, dome=0.0, offset=0.0080, tuck=0.036, tex_size=128, aa=4,
                     band_meta=None):
    """倒下晕眼覆盖片（注册单根骨头 prop.faint，零件名 face_faint.L/.R 不含 'eye' 子串）"""
    if np.ndim(size) == 0:
        w = h = float(size)
    else:
        w, h = float(size[0]), float(size[1])
    sz = _tight_lid_size(w, h, gap, single, scale=1.02)
    c = np.asarray(at, float)
    d = unit(np.asarray(direction, float))
    tu, _, _ = _surface_tangent_basis(d)

    bname = 'prop.faint'
    specs = [(0, 'face_faint', c, 0.0, 0.0)] if single else [
        (1, 'face_faint.L', c + tu * float(gap), float(tilt), float(gap)),
        (-1, 'face_faint.R', c - tu * float(gap), -float(tilt), -float(gap)),
    ]
    parts, pts0, nrms0 = [], [], []
    for sd, pname, pos, ang, cxp in specs:
        def _mk(bg, avg, light_ln, s_=sd):
            lc = '#f0ece2' if (light_ln and line_col == _INK) else line_col
            return paint_faint_eyes(style=style, skin_col=avg, line_col=lc,
                                    side=s_, bg_rgb=bg, size=tex_size, aa=aa)
        p, P0, N0 = _build_popout_patch(
            surface, pos, sz, d, ang, offset, dome, _mk,
            name=pname, bone_name=bname, skin_col=skin_col, head_skin=head_skin,
            tex_size=tex_size, band_meta=band_meta, cx_phys=cxp,
        )
        parts.append(p); pts0.append(P0); nrms0.append(N0)

    T_mid = np.mean(pts0, axis=0)
    N_mid = unit(np.mean(nrms0, axis=0))
    L = _safe_tuck_len(surface, parts, T_mid, N_mid, min_len=tuck)
    H = T_mid - N_mid * L
    m.bone(bname, parent, H, T_mid)
    _tuck_into_bone(parts, H, T_mid)
    return parts


# ==============================================================================
# 七、一站式整张脸构建助手 face(...)
# ==============================================================================

# 常用风格预设：让怪兽文件用极少数字就能做出原画质感的可爱/帅气/搞怪脸
_FACE_PRESETS = {
    'cute':       dict(eye='round',      mouth='smile',    cheek='oval',  nose=None,       brow=None),
    'friendly':   dict(eye='round',      mouth='smile',    cheek='oval',  nose=None,       brow=None),
    'shiny':      dict(eye='shiny',      mouth='smile',    cheek='oval',  nose=None,       brow=None),
    'cat':        dict(eye='shiny',      mouth='cat',      cheek='oval',  nose='cat',      brow=None, whiskers='lines'),
    'puppy':      dict(eye='round',      mouth='cat',      cheek=None,    nose='dog',      brow='dot'),
    'determined': dict(eye='determined', mouth='grin',     cheek=None,    nose=None,       brow='arc'),
    'fierce':     dict(eye='fierce',     mouth='fang',     cheek=None,    nose='nostrils', brow='angry'),
    'sleepy':     dict(eye='sleepy',     mouth='o',        cheek='glow',  nose=None,       brow=None),
    'happy':      dict(eye='happy',      mouth='laugh',    cheek='oval',  nose=None,       brow=None),
    'wink':       dict(eye='wink',       mouth='laugh',    cheek='oval',  nose=None,       brow=None),
    'glow':       dict(eye='glow',       mouth='grin',     cheek=None,    nose=None,       brow=None),
    'lash':       dict(eye='lash',       mouth='smile',    cheek='oval',  nose=None,       brow='arc'),
    'bird':       dict(eye='round',      mouth='beak',     cheek='oval',  nose=None,       brow=None),
    'single':     dict(eye='single',     mouth='o',        cheek='oval',  nose=None,       brow=None),
    'robot':      dict(eye='robot',      mouth='grin',     cheek=None,    nose=None,       brow=None),
    'shy':        dict(eye='shiny',      mouth='worried',  cheek='stripe', nose=None,      brow='worried'),
    'plush':      dict(eye='round',      mouth='stitched', cheek='oval',  nose='button',   brow=None),
    'owl':        dict(eye='shiny',      mouth='beak',     cheek=None,    nose=None,       brow='thick', glasses='round'),
    'raccoon':    dict(eye='shiny',      mouth='fang',     cheek=None,    nose='dog',      brow=None,    mask='band'),
    'diver':      dict(eye='single',     mouth='laugh',    cheek='oval',  nose=None,       brow=None,    goggles='diver'),
}


def face(m, surface, style='cute', at=(0.0, -0.20, 0.70), size=0.11, gap=None, tilt=0.0,
         direction=(0.0, -1.0, 0.0), bone='head',
         eye=None, iris='#5c8f4a', pupil=_PUPIL, rim=_INK, sclera='#ffffff', glow_col=None,
         look=(0.0, 0.0), light=(-0.28, 0.28), lash=False, dome=0.0, eye_glow=None, glyph='pill',
         mouth=..., mouth_size=None, mouth_dz=None, mouth_kw=None,
         nose=..., nose_size=None, nose_dz=None, nose_col=_INK,
         cheek=..., cheek_col='#f48ca0', cheek_alpha=0.82, cheek_size=None, cheek_gap=None, cheek_dz=None,
         brow=..., brow_col=None, brow_size=None, brow_dz=None,
         mask=..., mask_col='#3d3548', mask_trim=None,
         glasses=..., glasses_col='#c9933b', glasses_lens='#fff6cc', glasses_front=False,
         goggles=..., goggles_col='#4b8cb0', goggles_trim='#e8be4a', goggles_front=False,
         freckles=False, freckles_col='#8a5236',
         whiskers=..., whiskers_col=_INK,
         tears=False,
         blink=True, hit=True, faint=True, faint_style='swirl',
         skin_col='#f5f2e6', head_skin=None, lid_col=None,
         tex_size=128, aa=4):
    """用少量参数给怪兽 m 生成一整套完美对称的五官零件并自动 m.add(...)，同时可选注册眨眼/受击/倒下骨头。
    - style: 预设名（cute/friendly/shiny/cat/puppy/determined/fierce/sleepy/happy/wink/
             glow/lash/bird/single/robot/shy/plush/owl/raccoon/diver）或直接写眼型名。
    - at   : 眼线中心位置（头中心或前表面均可，自动沿 direction 投射到最外表面）。
    - size : 眼睛大小（单数或 (w, h)）；其余五官尺寸与相对偏移全部按 size 自动推好比例。
    - gap  : 两眼中心到中线的半距（默认约 0.92 * eye_w）。"""
    st_key = str(style).lower()
    preset = _FACE_PRESETS.get(st_key, {})

    eye_st = eye if eye is not None else preset.get('eye', st_key if st_key in (
        'bead', 'round', 'shiny', 'determined', 'fierce', 'sleepy', 'happy', 'wink', 'glow', 'lash', 'single', 'robot'
    ) else 'round')
    mouth_st = preset.get('mouth', 'smile') if mouth is ... else mouth
    nose_st = preset.get('nose', None) if nose is ... else nose
    cheek_st = preset.get('cheek', None) if cheek is ... else cheek
    brow_st = preset.get('brow', None) if brow is ... else brow
    mask_st = preset.get('mask', None) if mask is ... else mask
    glasses_st = preset.get('glasses', None) if glasses is ... else glasses
    goggles_st = preset.get('goggles', None) if goggles is ... else goggles
    whiskers_st = preset.get('whiskers', None) if whiskers is ... else whiskers

    if np.ndim(size) == 0:
        # 眼睛贴图周围留有 ~14% 透明边距，贴片物理尺寸略放 1.15× 让视觉眼径与传入 size 严丝合缝
        ew = float(size) * 1.15
        eh = ew * (1.06 if eye_st in ('round', 'shiny', 'lash') else 1.0)
    else:
        ew, eh = float(size[0]) * 1.15, float(size[1]) * 1.15
    is_single = (str(eye_st).lower() == 'single')
    g = float(gap) if gap is not None else (0.0 if is_single else ew * 0.84)

    c = np.asarray(at, float)
    d = unit(np.asarray(direction, float))
    tu, tv, _ = _surface_tangent_basis(d)

    created = []
    paint_kw = dict(
        iris=iris, pupil=pupil, rim=rim, sclera=sclera, glow_col=glow_col,
        lid_col=lid_col or skin_col, look=look, light=light, lash=lash, glyph=glyph,
    )
    band_meta = None

    # 1–2. 眼睛（若配有面罩/眼镜/护目镜，合绘到同一各向同性眼带贴片，彻底杜绝透明边挖洞）
    if mask_st or glasses_st or goggles_st:
        eye_parts, band_meta = _face_eye_band(
            surface, c, eye_st, ew * (1.28 if is_single else 1.0), eh * (1.28 if is_single else 1.0),
            g, d, tilt, bone,
            mask_st, mask_col, mask_trim,
            glasses_st, glasses_col, glasses_lens,
            goggles_st, goggles_col, goggles_trim,
            eye_glow, tex_size, aa, paint_kw,
        )
        created.extend(eye_parts)
    else:
        eye_parts = face_eyes(
            surface, c, style=eye_st, size=(ew, eh), gap=g, direction=d, tilt=tilt,
            bone=bone, dome=dome, glow=eye_glow, tex_size=tex_size, aa=aa, **paint_kw,
        )
        created.extend(eye_parts)

    # 3. 鼻子（位于眼线略偏下、嘴正上方）
    if nose_st:
        ndz = float(nose_dz) if nose_dz is not None else (-eh * 0.30)
        nsz = nose_size if nose_size is not None else (
            (ew * 0.88, eh * 0.68) if nose_st == 'snout' else
            (ew * 0.52, eh * 0.34) if nose_st == 'nostrils' else (ew * 0.44, eh * 0.36)
        )
        created.append(face_nose(surface, c + tv * ndz, style=nose_st, size=nsz, direction=d,
                                 bone=bone, col=nose_col, offset=0.0036,
                                 tex_size=max(80, tex_size - 32), aa=aa))

    # 4. 嘴巴（可爱黄金位：眼下缘略偏下，紧贴两眼之间且留出眨眼安全距）
    if mouth_st:
        if is_single:
            default_mdz = -eh * 0.94
        elif nose_st:
            default_mdz = -eh * 0.68
        elif mouth_st in ('laugh', 'grin'):
            default_mdz = -eh * 0.64
        else:
            default_mdz = -eh * 0.50
        mdz = float(mouth_dz) if mouth_dz is not None else default_mdz
        msz = mouth_size if mouth_size is not None else (
            (ew * 0.82, eh * 0.74) if mouth_st == 'beak' else
            (ew * 1.06, eh * 0.74) if mouth_st in ('laugh', 'grin') else
            (ew * 0.58, eh * 0.52) if mouth_st == 'o' else (ew * 0.88, eh * 0.64)
        )
        mkw = dict(line_col=rim)
        if mouth_kw:
            mkw.update(mouth_kw)
        created.append(face_mouth(surface, c + tv * mdz, style=mouth_st, size=msz, direction=d,
                                  bone=bone, offset=0.0035, tex_size=tex_size, aa=aa, **mkw))

    # 5. 腮红（外眼角偏外下方）
    if cheek_st:
        cg = float(cheek_gap) if cheek_gap is not None else ((ew * 1.02) if is_single else (g + ew * 0.48))
        cdz = float(cheek_dz) if cheek_dz is not None else (-eh * 0.46)
        csz = cheek_size if cheek_size is not None else (ew * 0.68, eh * 0.44)
        created.extend(face_cheek(surface, c + tv * cdz, style=cheek_st, size=csz, gap=cg,
                                  direction=d, bone=bone, col=cheek_col, alpha=cheek_alpha,
                                  tex_size=max(80, tex_size - 32), aa=aa))

    # 6. 眉毛（眼上缘上方；戴眼镜/护目镜时略再抬高避免遮挡镜框）
    if brow_st and not is_single:
        b_lift = 0.74 if (glasses_st or goggles_st) else 0.62
        bdz = float(brow_dz) if brow_dz is not None else (eh * b_lift)
        bsz = brow_size if brow_size is not None else (
            (ew * 0.50, eh * 0.32) if brow_st == 'dot' else (ew * 0.82, eh * 0.42)
        )
        bcol = brow_col if brow_col is not None else ('#fff0d4' if brow_st == 'dot' else rim)
        created.extend(face_brow(surface, c + tv * bdz, style=brow_st, size=bsz, gap=g,
                                 direction=d, tilt=tilt, bone=bone, col=bcol,
                                 tex_size=max(80, tex_size - 32), aa=aa))

    # 7. 雀斑 / 胡须 / 泪滴
    if freckles:
        fg = (ew * 0.92) if is_single else (g + ew * 0.38)
        created.extend(face_freckles(surface, c + tv * (-eh * 0.44), size=(ew * 0.64, eh * 0.40),
                                     gap=fg, direction=d, bone=bone, col=freckles_col,
                                     tex_size=max(80, tex_size - 32), aa=aa))
    if whiskers_st:
        wg = (ew * 1.10) if is_single else (g + ew * 0.62)
        wsz = (ew * 0.52, eh * 0.38) if whiskers_st == 'dots' else (ew * 0.80, eh * 0.54)
        created.extend(face_whiskers(surface, c + tv * (-eh * 0.46), style=whiskers_st, size=wsz,
                                     gap=wg, direction=d, bone=bone, col=whiskers_col,
                                     tex_size=max(80, tex_size - 32), aa=aa))
    if tears:
        tg = (ew * 0.68) if is_single else (g + ew * 0.30)
        created.extend(face_tears(surface, c + tv * (-eh * 0.46), size=(ew * 0.40, eh * 0.52),
                                  gap=tg, direction=d, bone=bone,
                                  tex_size=max(80, tex_size - 32), aa=aa))

    # 8. 眨眼 / 受击 / 倒下表情覆盖片与骨骼（happy 自身已闭眼时默认不重复盖眨眼皮）
    need_blink = bool(blink) and (eye_st not in ('happy',))
    lsz = (ew * (1.35 if is_single else 1.0), eh * (1.35 if is_single else 1.0))
    if need_blink:
        lids = face_lids(m, surface, c, size=lsz, gap=g, direction=d, tilt=tilt, parent=bone,
                         skin_col=skin_col, head_skin=head_skin, line_col=rim,
                         lash=bool(lash or eye_st == 'lash'), single=is_single, dome=dome,
                         tex_size=tex_size, aa=aa, band_meta=band_meta)
        created.extend(lids)
    if hit:
        hp = face_hit_patch(m, surface, c, size=lsz, gap=g, direction=d, tilt=tilt, parent=bone,
                            skin_col=skin_col, head_skin=head_skin, line_col=rim,
                            single=is_single, dome=dome, tex_size=tex_size, aa=aa, band_meta=band_meta)
        created.extend(hp)
    if faint:
        fp = face_faint_patch(m, surface, c, style=faint_style, size=lsz, gap=g, direction=d, tilt=tilt,
                              parent=bone, skin_col=skin_col, head_skin=head_skin, line_col=rim,
                              single=is_single, dome=dome, tex_size=tex_size, aa=aa, band_meta=band_meta)
        created.extend(fp)

    # 为传入纯 ray_fn（无 _clay 属性）的贴花自动挂接主身体 Clay，彻底杜绝任何微弱接触暗框
    cl_mon = _find_surface_clay(surface, m)
    if cl_mon is not None:
        for p in created:
            if p.skin is None and getattr(p, '_clay', None) is None:
                p._clay = cl_mon

    m.add(created)
    return created
