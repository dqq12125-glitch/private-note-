# 回声岛 · 怪兽建模工具箱：大家共用的数据格式（别的文件都照这里来；规矩写在 tools/blender/MONSTERS.md）
#
# 坐标：Blender 的，Z 朝上、脸朝 -Y、+X 那边叫 .L（和怪兽自己的左右无关）。脚底 z=0，从脚底到头顶大约 1（不算角、耳朵、叶子、翅膀）。
# 颜色：一律写 sRGB 的 '#rrggbb'，内部是 0..1 的 sRGB 小数组（贴图也是 sRGB，所以混色就在 sRGB 里混）。
import copy
import math
import numpy as np

F32 = np.float32


def rgb(c):
    """'#rrggbb' 或 (r,g,b) → 长度 3 的小数组（sRGB 0..1）"""
    if isinstance(c, str):
        h = c.lstrip('#')
        return np.array([int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)], F32)
    return np.asarray(c, F32)


def mix(a, b, t):
    return rgb(a) * (1 - t) + rgb(b) * t


def smoothstep(a, b, x):
    t = np.clip((x - a) / (b - a if b != a else 1e-9), 0, 1)
    return t * t * (3 - 2 * t)


def unit(v):
    v = np.asarray(v, float)
    return v / (np.linalg.norm(v, axis=-1, keepdims=True) + 1e-12)


def mirror(p):
    """点或向量左右翻过去（+X ↔ -X）"""
    p = np.array(p, float)
    p[..., 0] *= -1
    return p


class Ctx:
    """上色的时候，每个像素（或顶点）知道的事"""
    def __init__(self, pos, nrm, uv=None, ao=None, prim=None):
        self.pos, self.nrm = pos, nrm          # (N,3) 位置、法线（怪兽自己的坐标，绑骨骼时的姿势）
        self.uv = uv                           # (N,2) 零件自己的走向：u 顺着长度 0..1（根 → 尖），v 绕一圈 0..1；没有就是 None
        self.ao = ao                           # (N,) 1 = 敞亮，0 = 夹缝
        self.prim = prim                       # (N,) 黏土里离得最近的是第几块（整数）；不是黏土就是 None


class Skin:
    """一块皮怎么上色：底色 + 一层一层往上盖。每一层是 fn(ctx, col) -> col，col 是 (N,3) 的 sRGB。
    现成的层在 kit/paint.py（belly / stripes / spots / tip / gradient / noise …），也可以在怪兽文件里现写一个。"""
    def __init__(self, base, *layers, glow=0.0, shade=1.0):
        self.base = base if callable(base) else rgb(base)
        self.layers = list(layers)
        self.glow = glow                       # 0 照常受光，1 完全不受光（火、灯泡、眼睛）
        self.shade = shade                     # 烤进去的明暗（下面暗一点、夹缝暗一点）要几成

    flip = False                               # 翻到另一边的零件：按原来那一边的位置上色，花纹跟着翻过去

    def eval(self, ctx):
        if self.flip:
            ctx = Ctx(mirror(ctx.pos), None if ctx.nrm is None else mirror(ctx.nrm), ctx.uv, ctx.ao, ctx.prim)
        n = len(ctx.pos)
        col = self.base(ctx) if callable(self.base) else np.repeat(self.base[None, :], n, 0)
        for f in self.layers:
            col = f(ctx, col)
        return np.clip(col, 0, 1)


class Part:
    """一块零件。谁生成的都是这个样子（numpy，不是 bpy），最后 kit/export.py 一起打包。"""
    def __init__(self, name, v, f, skin=None, bone=None, w=None, n=None, uv=None, prim=None,
                 img=None, img_uv=None, glow=None, line=1.0, dense=1.0, sharp=None, loose=False, keep=False):
        self.name = name
        self.v = np.asarray(v, float)          # (n,3)
        self.f = f                             # [[a,b,c] 或 [a,b,c,d], …] 或 (m,3)/(m,4) 的数组；从外面看逆时针
        self.skin = skin                       # Skin；贴花（img）可以没有
        self.bone = bone                       # 整块跟着哪根骨头（名字）；w 有的时候看 w
        self.w = w                             # {骨头名: (n,) 的权重}；加起来不必等于 1，打包时会归一、每个点最多留 4 根
        self.n = n                             # (n,3) 法线；没有就打包时算。黏土用 SDF 的梯度给，减面以后也是圆的
        self.uv = uv                           # (n,2) 零件自己的走向（给 Ctx.uv），不是贴图坐标
        self.prim = prim                       # (n,) 黏土的第几块（给 Ctx.prim）
        self.img = img                         # 贴花：(h,w,4) 的 uint8 sRGB + 透明（0 或 255 都行，边缘可以半透明，会和下面的皮混好再烤）
        self.img_uv = img_uv                   # 贴花：(n,2) 图里的位置，0..1，v 向上
        self.glow = glow                       # 覆盖 skin.glow
        self.line = line                       # 描边粗细的倍数（0 = 不描）
        self.dense = dense                     # 贴图密度的倍数（脸上 2–3）
        self.sharp = sharp                     # 大于这个角度的棱保持锐利（度）；石头、水晶用 25–35；None = 全圆滑
        self.loose = loose                     # 本来就不挨着身体的（飘着的石块、星星、光环），检查的时候不算「掉了的零件」
        self.keep = keep                       # 减面的时候不许动（小零件、眼睛）

    def mirrored(self, name=None, bone=None):
        """左右翻一份：骨头名里的 .L ↔ .R（fl ↔ fr、bl ↔ br）自动换"""
        f = [list(q)[::-1] for q in self.f]
        w = {swap(b): a.copy() for b, a in self.w.items()} if self.w else None
        uv = self.uv.copy() if self.uv is not None else None
        n = mirror(self.n) if self.n is not None else None
        skin = copy.copy(self.skin)
        if skin is not None: skin.flip = not skin.flip
        return Part(name or swap(self.name), mirror(self.v), f, skin, bone or swap(self.bone), w, n, uv,
                    None if self.prim is None else self.prim.copy(), self.img, self.img_uv, self.glow, self.line, self.dense, self.sharp, self.loose, self.keep)


def swap(s):
    """骨头 / 零件名换到另一边"""
    if not s: return s
    for a, b in (('.L', '.R'), ('.fl', '.fr'), ('.bl', '.br'), ('.ml', '.mr')):
        if s.endswith(a): return s[:-len(a)] + b
        if s.endswith(b): return s[:-len(b)] + a
    return s


class Mon:
    """一只怪兽：骨头 + 零件 + 动作怎么走。tools/blender/mons/<id>.py 里的 build() 返回它。"""
    def __init__(self, id_, gait='biped', **opt):
        self.id = id_
        self.gait = gait                       # 走路的样子：biped 两脚 / quad 四脚 / hop 蹦 / slither 蛇 / fly 飞 / float 飘 / swim 游 / crawl 虫 / stomp 重 / bird 鸟步 / roll 滚
        self.opt = opt                         # 给动作的小参数（kit/anim.py 写清楚有哪些）
        self.bones = {}                        # 名字 → (父骨头或 None, 起点, 终点)，顺序就是建的顺序
        self.parts = []

    def bone(self, name, parent, a, b, both=False):
        """加一根骨头；both=True 连另一边一起加（名字带 .L / fl / bl，写 +X 那一边）"""
        self.bones[name] = (parent, tuple(map(float, a)), tuple(map(float, b)))
        if both:
            p2 = swap(parent) if parent and swap(parent) in self.bones else parent
            self.bones[swap(name)] = (p2, tuple(mirror(a)), tuple(mirror(b)))
        return name

    def add(self, part, both=False):
        """加零件（一块，或一串）；both=True 左右各一块（写 +X 那一边）"""
        for p in (part if isinstance(part, (list, tuple)) else [part]):
            self.parts.append(p)
            if both: self.parts.append(p.mirrored())
        return part


def catmull(pts, n):
    """经过每个点的圆滑曲线，取 n 个点 → (n, 维数)。pts 可以是任意维（位置后面带上粗细也行）"""
    P = np.asarray(pts, float)
    if len(P) == 2:
        t = np.linspace(0, 1, n)[:, None]
        return P[0] * (1 - t) + P[1] * t
    Q = np.vstack([2 * P[0] - P[1], P, 2 * P[-1] - P[-2]])
    out = []
    for s in np.linspace(0, len(P) - 1, n):
        i = min(int(s), len(P) - 2); t = s - i
        a, b, c, d = Q[i], Q[i + 1], Q[i + 2], Q[i + 3]
        out.append(.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t ** 3))
    return np.array(out)


def frames(C, up=(0, 0, 1)):
    """曲线每一点上的三个方向（切线、法线、副法线），不打转"""
    C = np.asarray(C, float)
    T = unit(np.gradient(C, axis=0))
    u = np.asarray(up, float)
    if abs(T[0] @ unit(u)) > .95: u = np.array([0., 1., 0.]) if abs(T[0][1]) < .9 else np.array([1., 0., 0.])
    N = [unit(u - T[0] * (T[0] @ u))]
    for i in range(1, len(C)):
        v = N[-1] - T[i] * (T[i] @ N[-1])
        N.append(unit(v))
    N = np.array(N)
    return T, N, np.cross(T, N)
