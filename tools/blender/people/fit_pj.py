# 睡衣：深蓝小翻领（白滚边）、扣子一排、胸口袋、星星月亮、袖口裤脚白滚边、米色毛拖鞋
import math
import numpy as np
import kit.fine as fine
from kit.cast import *
from kit.fit import Fit, SKIN, smooth3
from kit.fine import K, gauss, pch, sup
from kit import school
from kit.base import F32, Skin, rgb, smoothstep
from people.fit_champ import pline

NV, DN, ST_, CR, SO, FL = '#41516f', '#2f3b5c', '#d6cebc', '#f1ebdd', '#b9a98c', '#ece0c8'
IK = '#222c4a'

# 星星月亮的位置（从高清图上量的）：s 星 / m 月 / k 四角小星 / d 圆点 + x,y,半径[,转几度]
MO = {'F': ('d554.2,236.5,2 k469.5,238,3.8 s435.2,260.2,7.9,57 s589.6,266.4,7.8,15 d566.1,271.7,1.8 k483.3,272,3.3 k536,272.5,3.8 d456.4,276.7,2 d407.8,286.6,2.4 d615.5,289.1,2.3 s567.8,293.6,5.1,12 d544,300.5,2 m453.9,305.1,9.7,53 d405,311.2,1.7 '
          's626.2,330.5,6.6,54 d439.3,334,2.2 s482.2,334.7,5,3 d572.8,340.7,2.1 s393.3,341.8,6.4,12 d527.1,342.2,2.3 k392.5,346.5,3.5 k554,352,4.8 s453,367.3,7.9,60 s607.2,370.7,6.1,60 d417.7,376.7,2.2 d383.3,377,1.9 d642.7,384.4,2.2 d482.5,389.2,1.8 '
          'd584,392.5,2 s540.2,393.2,7.7,6 k642.3,410.8,5.5 d442.4,411.5,2.3 k475,416.2,6 m378.7,417.9,8.3,77 m567.2,429.5,9.6,-55 d400.7,430.8,2 d529,436.4,1.9 k618,440.5,3.8 d366.5,446,2 m651.3,447.3,9.6,-64 s443,454.9,7.8,60 d486.8,457.4,2.5 '
          's395.4,460.9,7.4,12 k549,462.3,5.5 d631.6,462.4,1.7 s361.1,477.2,4.5,9 d666,479.1,1.8 s584.3,482.2,7.6,6 s636.7,486.6,7,48 d395.4,488.9,1.7 s476.4,490.9,6.7,9 d427.5,496,1.5 k672.3,509,4.4 s545.5,509.9,7.9,60 m441.3,514.4,9.7,53 d636.4,519.4,1.7 '
          'd383.8,520,2 d596.5,522,1.8 d420,526.5,0.9 d538.8,536.7,2 s572.1,540.5,4.3,3 d474.5,542,2.4 d430.7,570.3,2.2 d474.8,577.5,2.3 s547.4,578.1,4.9,66 m585.1,589.2,9.7,-57 m446,594.2,9.7,54 d540.5,613,2.4 d598.3,632.3,2.1 d463.8,632.8,2.3 '
          'k572.5,652.3,6 k531.3,655.2,3 s428.3,655.3,7.7,9 s484.5,666.2,6,0 d596.3,681.9,2.2 s549.2,693.6,8,60 d461.2,694.8,1.7 d430,699,2 d465.4,705.6,1.4 m584,731.8,9.6,-54 d476.1,732.3,2.4 d547.5,752,2.4 m443,753.8,9.7,53 d573.9,773.7,2.2 '
          'd422.6,795.8,2 s473.1,798.2,7.7,12 s550.8,806.5,7.6,57 k598.8,809.2,4 k453.5,831.5,5.8 d544.2,841.3,1.7 m586.1,847.1,9.5,-55 s426.8,850.8,7.1,9 d475,862.8,2.1 d561.8,868.8,2.3 d601.5,892.7,2.1 d422.8,894.7,2.2 d548.5,895.8,1.9'),
      'B': ('d530.2,217.4,1.9 s531.7,246.7,6.7,24 k473.7,251,3.8 s580.2,260.3,7.8,12 s426.5,266.3,7.9,54 d449.9,271.7,1.7 d559,276.6,1.9 d607.8,286.7,2.3 d400.6,289.3,2.2 s448.2,293.6,5.1,57 d472.1,300.5,1.9 m561.5,305.1,9.7,-55 d610.7,311.3,1.7 s389.6,330.5,6.5,15 '
          'd435.8,332.5,1.3 d576.2,334.2,2.3 s533.2,334.7,5,69 s621.7,342.2,6.1,63 k622.7,346.5,3.6 k462,352,4.8 s562.6,367.5,7.9,12 s408.6,370.8,6.1,9 d597.3,376.7,2.2 d632,377.2,1.6 d373,384.3,2.3 d533.2,389.2,1.8 d432.2,392.6,2.2 s475.5,393,7.8,63 '
          'k373.3,411,5.8 d572.9,411.4,2.4 k540.5,415.8,6 m637,417.9,8.2,-76 m448.5,429.6,9.7,56 d615,430.9,1.9 d486.8,436.3,1.9 k397.8,440.7,4 d648.9,446,1.9 m364.8,447.3,9.6,67 s571.8,455.1,7.6,9 d528.8,457.4,2.4 s620.6,460.9,7.5,60 d384.3,462.2,1.7 '
          'k467,462.5,5.3 s654.2,477.6,4.4,60 d349.5,479.1,1.9 s431.9,482.2,7.8,63 s379.1,487.1,6.9,21 d620,488.8,1.6 s538.9,491,6.8,60 d588,496,1.5 k343.7,509.2,4.1 s470,510.1,8.1,9 m574,514.4,9.7,-55 d379,519.5,1.5 d631.9,520.1,2 k419.5,522.3,3 '
          'k595.5,526.5,3 d476.8,536.8,2.1 s443.5,540.2,4.5,0 d541.1,541.9,2.4 d584.5,570.5,2.1 d540.7,577.4,2.4 s468.1,578.1,5,6 m430.5,589.2,9.7,57 m569.6,594.1,9.8,-55 d474.9,613.1,2.5 d417,632.5,2 d551.8,632.9,2.5 k443.2,652,6.3 s587.4,655.5,7.9,63 '
          'k484,655.5,3 s531,666.2,6,3 d419.3,681.9,2.1 s466.3,693.6,8,9 d554.2,694.8,1.7 d585.5,699,2 d550.2,705.6,1.3 m431.8,731.9,9.7,56 d539.4,732.3,2.2 d468.3,752.2,2.1 m572.5,753.9,9.8,-53 d441.5,773.8,2.4 d592.9,795.9,2 s542.1,798.4,7.9,60 '
          's464.8,806.8,7.8,12 k416.7,808.8,4 k562,831.5,5.8 d471.4,841.3,1.7 m429.4,847.3,9.6,55 s588.7,850.7,7.1,60 d540.6,862.9,2.1 d453.6,868.9,2.2 d414.2,892.7,2.1 d592.7,894.8,2.1 d467,896.1,1.8'),
      'S': ('d481.5,218.8,1.9 k514.2,239,4.3 s462.3,249.2,4,69 s507,261.5,7.8,48 k545.5,268.8,3.1 d529.8,277.5,1.8 d468.8,287.8,2.3 m537.5,305.8,9.7,48 d471.5,314,1.7 d526.7,334.3,2.1 s560.7,334.7,5,69 s465.6,347.7,6.5,69 s538.7,367.6,7.5,60 d501.5,374.3,2.1 '
          'd463.8,385.5,1.9 d562.7,389.5,1.8 d531.5,411.8,2.1 k558,416,5.8 m471.6,426.9,8.3,57 d496.3,431,2.2 s533.2,455.2,7.5,57 d567.8,457.5,2.2 d468.5,458.5,1.8 s501.4,461.8,7.7,69 k447.5,481.5,3.3 d510.4,487.7,1.8 s473.8,489.6,4.4,63 s561.8,491,6.3,9 '
          'm535.5,514.8,9.7,42 s445.4,522.4,5.7,3 d476.4,525.9,1.6 d561,541.9,2.2 d464.2,570.2,1.7 d558.7,582.5,2.3 m467.5,615.9,9.7,56 d548,637,2.4 s512,658.5,7.8,9 d540.8,699,1.7 d510.5,702.2,2 d543.7,709.9,1.4 s472.3,716.9,7.7,6 k479,740.7,3 '
          'm519,757.5,9.8,57 d495,799.5,2 m467,802.3,9.6,55 k519.3,835,5.8 d538.7,850.8,2.1 s494.8,855.3,7.3,12 d460.4,863.6,2.3 k460,899.7,3')}


class Motifs:
    """把星星月亮贴着衣服面一个个画上去（图上的先擦掉）；会被边、滚边、扣子切到一半的不画"""
    def __init__(self, g): self.g, self.L, self.A = g, {}, {v: [(t[0], *map(float, t[1:].split(','))) for t in s.split()] for v, s in MO.items()}

    def wipe(self):                                                               # 图上原来的星星擦掉，只留布的颜色和褶子
        F = self.g.F
        for v, L in self.A.items():
            for k, x, y, r, *_ in L:
                R_ = r + 2.4; b = r + 13; i0, i1, j0, j1 = (int(max(q, 0) * K) for q in (x - b - fine.X0, x + b - fine.X0, y - b - fine.Y0, y + b - fine.Y0)); A = F.im[v][j0:j1, i0:i1]
                if not A.size: continue
                yy, xx = np.mgrid[0:A.shape[0], 0:A.shape[1]]; m = np.hypot((xx + i0 + .5) / K + fine.X0 - x, (yy + j0 + .5) / K + fine.Y0 - y); w = ((m > R_) & (A.mean(-1) < .55)).astype(F32); s = R_ * .42 * K; f = gauss(A * w[..., None], s) / np.maximum(gauss(w, s), 1e-4)[..., None]; t = smoothstep(R_ + .8, R_ - .6, m)[..., None]; F.im[v][j0:j1, i0:i1] = (A * (1 - t) + f * t).astype(F32)

    def place(self, groups, skip=()):
        """groups {组名: 零件名的开头}；从正面、背面、侧面落到衣服上"""
        from mathutils import Vector
        from mathutils.bvhtree import BVHTree
        g, R, cx = self.g, self.g.R, self.g.cx; V, T, O, b = [], [], [], 0
        for i, p in enumerate(g.c.P.parts):
            if p.name in skip: continue
            V.append(np.asarray(p.v)); f = [[int(a) + b for a in q] for q in p.f]; T += f; O += [i] * len(f); b += len(p.v)
        tree = BVHTree.FromPolygons(np.concatenate(V).tolist(), T); nm = [p.name for p in g.c.P.parts]; grp = lambda i: next((k for k, v in groups.items() if nm[i].rsplit('_r', 1)[0] in v), None); self.L = {k: [] for k in groups}; own = {k: self.g.F.bvh(tuple(n for n in nm if n.rsplit('_r', 1)[0] in v)) for k, v in groups.items()}
        W = lambda q: Vector([float(a) for a in R.P(A0([q], float))[0]]); D = lambda n: Vector((float(n[0]), float(-n[1]), float(-n[2])))

        def hit(t, o, n, far=1e9):
            h = t.ray_cast(W(o), D(n), far / R.S if far < 1e8 else 1e9)
            if h[0] is None: return None
            p = R.art(np.asarray(h[0])[None]); m = np.asarray(h[1]); return A0([p[0][0], p[1][0], p[2][0]]), A0([m[0], -m[1], -m[2]]), h[2]

        def put(k, kd, P, N, r, rot, gap=1.0):
            N = N / np.linalg.norm(N); U = A0([N[1], -N[0], 0]); U /= max(np.linalg.norm(U), 1e-6); d = A0([0, 0, 1.0]); V_ = d - N * (N @ d); V_ /= np.linalg.norm(V_)
            if any(np.linalg.norm(P - q[1]) < (r + q[5]) * .95 + (5 if min(r, q[5]) > 3 else 3) * gap for q in self.L[k]): return
            for a in np.linspace(0, 2 * math.pi, 13):                              # 一圈都得在同一块布上，没被别的东西盖住
                e = 0 if a > 6.2 else r + 1.6; h = hit(tree, P + (U * math.cos(a) + V_ * math.sin(a)) * e + N * 9, -N, 15)
                if h is None or grp(O[h[2]]) != k or abs((h[0] - P) @ N) > 5: return
            self.L[k].append((kd, P, N, U, V_, r, rot))
        for v, s in (('F', 1), ('B', -1)):
            for kd, x, y, r, *q in self.A[v]:
                y = y + 9 if y < 248 and abs(x - 511.5) < 60 else y; x = g.X(x) if s > 0 else 2 * cx - g.X(x); h = hit(tree, (x, 300.0 * s, y), (0, -s, 0))
                if h is None: continue
                k = grp(O[h[2]]); n = h[1] * np.sign(h[1] @ A0([0, s, 0]) or 1)
                if k and not (k == 'legs' and y < 592) and n[1] * s / np.linalg.norm(n) > .42: put(k, kd, h[0], n, r, q[0] if q else 0)
        for kd, x, y, r, *q in self.A['S']:
            arm = y < 480 and x < np.interp(y, [250, 300, 480], [503, 510, 524])
            for s in (1, -1):
                for k in (('sleeve',) if arm else ('cuff', 'jacket', 'legs') if y > 478 else ('collar',) if y < 248 else ('jacket',)):
                    h = hit(own[k], (cx + 300.0 * s, x - cx + (24 if k in ('sleeve', 'cuff') else 0), y), (-s, 0, 0))
                    if h is None: continue
                    n = h[1] * np.sign(h[1] @ A0([s, 0, 0]) or 1)
                    if n[0] * s / np.linalg.norm(n) > (.78 if k in ('jacket', 'legs') else .5): put(k, kd, h[0], n, r, -s * (q[0] if q else 0), 3.4)
        print('MOTIF', {k: len(v) for k, v in self.L.items()})

    def layer(self, key, col=ST_):
        R = self.g.R; W = rgb(col)

        def f(ctx, cur):
            x, d, y = R.art(ctx.pos); p = np.stack([x, d, y], 1); n = A0([1, -1, -1]) * ctx.nrm; o = cur.copy()
            for kd, P, N, U, V, r, rot in self.L[key]:
                k = np.where((np.abs(y - P[2]) < r + 3) & (np.abs(x - P[0]) < r + 4) & (np.abs(d - P[1]) < r + 4))[0]
                if not len(k): continue
                w = p[k] - P; q = (np.abs(w @ N) < 8) & (n[k] @ N > .1); k, w = k[q], w[q]; a, b = w @ U, w @ V
                if not len(k): continue
                if kd == 'd': m = np.hypot(a, b) - r
                elif kd == 'k': m = (np.abs(a * 1.12) ** .62 + np.abs(b) ** .62 + 1e-9) ** (1 / .62) - r
                elif kd == 'm': t = math.radians(rot); m = np.maximum(np.hypot(a, b) - r, r * .78 - np.hypot(a - math.sin(t) * r * .42, b + math.cos(t) * r * .42))
                else: h = np.radians(np.abs((np.degrees(np.arctan2(a, -b)) - rot + 36) % 72 - 36)); rr = np.hypot(a, b); e = A0([.53 * r * math.sin(math.pi / 5), r - .53 * r * math.cos(math.pi / 5)]); m = ((rr * np.cos(h) - r) * e[0] + rr * np.sin(h) * e[1]) / np.linalg.norm(e)
                m = smoothstep(.32, -.32, m)[:, None]; o[k] = (o[k] * (1 - m) + W * m).astype(F32)
            return o
        return f


def near(P, Q):
    """每个点到折线 Q（三维）有多远"""
    b = np.full(len(P), 1e9)
    for u, v in zip(Q[:-1], Q[1:]): e = v - u; t = np.clip((P - u) @ e / max(e @ e, 1e-9), 0, 1); b = np.minimum(b, ((P - u - t[:, None] * e) ** 2).sum(1))
    return np.sqrt(b)


def shirt(g, T, mat, y0, y1, edges, tilt, lining, rows=52, n=78, lip=7.0):
    """前襟开着的上衣：edges [(y, 左边那条边, 右边那条边)…]（离中线多远，往画面右是正）；两条边碰上的地方就是关着的"""
    F, c, cx = g.F, g.c, g.cx; c.T = [tuple(r) for r in np.concatenate([np.linspace(T[0][0], T[-1][0], 90)[:, None], pch(T, np.linspace(T[0][0], T[-1][0], 90))], 1)]; c._fit = True; rr = []; F.tilt = tilt
    for y in np.unique(np.concatenate([np.linspace(y0, 310, 22), np.linspace(310, y1, rows - 21)])):
        w, f, b, q = pch(T, y)[0]; L, R_ = pch(edges, y)[0]; an = lambda o: math.copysign(math.asin(min((abs(o) / w) ** (q / 2), 1)), o); a = np.linspace(an(R_), 2 * math.pi + an(L), 901); cs, sn = sup(a, q); P = resample(np.stack([cx + w * sn, np.where(cs >= 0, f, b) * cs, np.full(len(a), float(y))], 1), n); k = float(np.clip((R_ - L) / 6, 0, 1)); e = lambda p, s: [p + [s * 3.0 * k, -lip * max(k, .3), 0], p + [0, -2.4, 0]]
        rr.append(np.vstack([e(P[0], 1), P, e(P[-1], -1)[::-1]])); rr[-1][:, 2] += tilt(rr[-1][:, 1], rr[-1][:, 2])
    lc = rgb(lining); m_ = 1.5 / (n + 3); mat.layers.append(lambda ctx, cur: np.where(((ctx.uv[:, 1] < .02 + .96 * m_) | (ctx.uv[:, 1] > .98 - .96 * m_))[:, None], lc, cur)); return F.add(g.R.loft('jacket', rr, mat, closed=False, line=.55), 'torso')


def collar(g, ST, paint, n=61):
    """翻下来的领子：ST 从前面的领角到后中线，每站七个点（里下、里沿、折线里、折线外、领面、外沿、领底），一圈 24 段，第 14 段正好是外沿"""
    S = A0(ST, float); full = np.concatenate([S, S[:-1][::-1] * [-1, 1, 1] + [2 * g.cx, 0, 0]]); t = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(full, axis=0), axis=2).mean(1))]); e = np.linspace(0, 1, n); tt = t[-1] * (e + .035 * np.sin(4 * math.pi * e) * -1); L = pch(np.concatenate([t[:, None], full.reshape(len(full), -1)], 1), tt).reshape(n, 7, 3); m = (2, 3, 2, 4, 5, 4, 4); rr = []
    for q in L:
        P = []
        for i in range(7):
            p0, p1, p2, p3 = q[i - 1], q[i], q[(i + 1) % 7], q[(i + 2) % 7]; ch = np.linalg.norm(p2 - p1); tg = lambda a, b, o: (b - a) / max(np.linalg.norm(b - a), 1e-6) * ch * o; m1, m2 = tg(p0, p2, .55), tg(p1, p3, .55)
            for s in np.arange(m[i]) / m[i]: P.append((2 * s ** 3 - 3 * s ** 2 + 1) * p1 + (s ** 3 - 2 * s ** 2 + s) * m1 + (3 * s ** 2 - 2 * s ** 3) * p2 + (s ** 3 - s ** 2) * m2)
        rr.append(A0(P))
    return g.F.add(g.R.loft('collar', rr, paint, cap0=True, cap1=True, line=.5), 'chest'), A0([r[16] for r in rr])


def build():
    g = Fit('Pj'); c, F, T_, R, cx, X, q = g.c, g.F, g.T, g.R, g.cx, g.X, g.q; FB = lambda a: q([(511.5 + o, y) for o, y in a]); M = Motifs(g); M.wipe(); NO = (SKIN, '#e9b292', CR, ST_, '#a9a597')
    PN = lambda *n_, mask=(), edge=2.6, **k: F.pic(NV, DN, '#4b6085', parts=n_, no=NO, tol=.30, edge=edge, mask=list(mask), **k); flat = lambda *L, **k: c.flat(NV, *L, shade=k.get('shade', .24))
    # ---------- 上衣的身子 ----------
    T = [(230, 38, 18, 43, 2.0), (238, 55, 23.5, 46.5, 2.0), (246, 72, 27, 49.5, 2.0), (253, 84, 31, 51.5, 2.05), (260, 89.5, 35, 53, 2.1), (272, 88.5, 41, 56, 2.2), (286, 86, 46, 58, 2.3), (305, 84, 51, 60.5, 2.35), (330, 85.5, 56, 60, 2.35), (390, 86.5, 64, 59, 2.35), (450, 88.5, 67, 58, 2.35), (500, 95, 69, 60, 2.35), (540, 100, 70, 61, 2.35), (566, 101, 70, 61, 2.35)]
    tilt = lambda d, y: pch([(-60, -2), (-25, 0), (0, 3), (16, 7), (32, 10), (50, 11)], d, 1) * smoothstep(290, 246, y)
    g.top(T); c.yoke(312, chest=44); body0 = F.coat('body0', T, flat(), 230, 566, rows=60, n=80, tilt=tilt, under=False); B0 = ('body0',)
    fr = lambda o, y, up: (lambda p, n: p[0] + n[0] * up)(*F.drop(B0, [cx + o], [y])); bk = lambda o, y, up: (lambda p, n: p[0] + n[0] * up)(*F.drop(B0, [cx - o], [y], 180.0)); tp = lambda o, d, up: g.above(B0, cx + max(o, 41), d, up)[0] - A0([max(41 - o, 0), 0, 0]); pt = lambda o, d, y: A0([cx + o, d, y], float)
    MJ = [('F', FB([(-13, 290), (20, 290), (20, 566), (-13, 566)])), ('F', FB([(-70, 215), (70, 215), (66, 262), (48, 286), (14, 306), (-14, 306), (-48, 286), (-66, 262)])), ('F', FB([(20, 306), (80, 306), (80, 378), (20, 378)])), ('F', FB([(-130, 545), (130, 545), (130, 600), (-130, 600)])), ('B', FB([(-130, 545), (130, 545), (130, 600), (-130, 600)])), ('B', FB([(-64, 200), (64, 200), (64, 240), (-64, 240)]))]
    J = PN('jacket', mask=MJ); ln = lambda P, w=1.0, col=IK, **k: R.line('F', FB(P), col, w, **k)
    EG = [(230, -33, 33), (240, -27.5, 27.5), (252, -23, 23), (262, -18, 18), (275, -10.5, 10.5), (291, -3, 3), (297, -5.4, -1.4), (303, -6.9, -6.7), (520, -6.9, -6.7), (532, -8.4, -5.4), (548, -10.6, -1.0), (566, -12.4, 3.2)]
    shirt(g, T, J, 232, 566, EG, tilt, DN); J.layers.append(M.layer('jacket'))
    # 领口里的皮肤
    CH = [(224, 20.6, 17, 31), (232, 22.8, 17.8, 31.5), (238, 28.5, 19.4, 34), (243, 37, 21.6, 38), (250, 50, 24, 43), (262, 62, 28.6, 47), (274, 69, 36, 50), (286, 71, 41.5, 52), (300, 72, 44, 54), (312, 72, 45, 54)]; a = np.linspace(0, 2 * np.pi, 49)[:-1]; cs, sn = sup(a, 2.05); wv = lambda x, d, y: ((x - cx) / 22) ** 2 * 7
    F.add(R.loft('chest', [np.stack([cx + w * sn, np.where(cs >= 0, f, b) * cs, np.full(48, float(y))], 1) for y, (w, f, b) in zip(np.linspace(224, 312, 24), pch(CH, np.linspace(224, 312, 24)))], Skin(rgb(SKIN), R.band('y', 0, 239, '#e0a184', soft=1.0, wave=wv), R.line('F', FB([(27, 249), (14, 251), (7, 255.5)]), '#b97f62', 1.2, both=True, taper=.5), R.area('F', FB([(27, 240), (17, 262), (8, 277), (0, 288), (0, 300), (30, 300), (40, 240)]), '#e6a587', both=True, alpha=.7, soft=.6), shade=.2), line=.45), 'chest'); p = c.P.parts[-1]; p.line = p.line * smoothstep(240, 250, R.art(np.asarray(p.v))[2])
    # ---------- 翻领：两片下领（右边压左边）、一整圈上领 ----------
    LP = [(34.5, 255.5), (36.5, 260.5), (40.6, 267.6), (41.4, 272), (39.2, 277.5), (28, 285.5), (9, 297.2)]; OL = LP + [(0, 303.2), (-4.2, 308), (-5.2, 313)]; OR = [(-a_, b_) for a_, b_ in LP] + [(-2.4, 301)]
    def lap(E):
        E = A0(FB(E), float); CC, DD = rgb(CR), rgb(DN)
        def f(ctx, cur): x, d, y = R.art(ctx.pos); e = pline([tuple(v) for v in E], x, y); m = smoothstep(3.1, 2.6, e)[:, None]; s = (smoothstep(5.0, 3.0, e) * .55)[:, None]; return ((cur * (1 - s) + DD * s) * (1 - m) + CC * m).astype(F32)
        return f
    kw = dict(both=False, rnd=1.2, bev=1.0, grid=4.2, line=.5, flat_=.15, smooth=4)
    F.patch('lapel', FB([(a_, b_) for a_, b_ in OR] + [(1.5, 297), (0.6, 290.5), (-6.9, 275), (-13.9, 262), (-17, 255.5)]), 2.2, B0, flat(M.layer('lapel'), lap(OR)), 'torso', **kw); F._bvh = {}
    F.patch('lapel', FB(OL + [(-9.4, 313), (-9.0, 307), (-5, 298), (-.6, 290.5), (6.9, 275), (13.9, 262), (17, 255.5)]), 3.0, B0, flat(M.layer('lapel'), lap(OL)), 'torso', **kw); F._bvh = {}
    for k in (1, -1):                                                              # 翻领里沿底下垫一条窄边，描边才贴着领子、不漏出一条皮肤色
        S = [F.drop(B0, [cx + k * (o + 1.5)], [y + .9]) for o, y in ((17, 256), (13.9, 262), (10.4, 268.5), (6.9, 275), (3.7, 283), (1.2, 289.5))]; F.strip('lapedge', [tuple(p[0] + n_[0] * .9) for p, n_ in S], 3.4, 2.6, flat(), 'torso', out=[tuple(n_[0]) for _, n_ in S], n=14, both=False, sec=6, line=.5)
    U = 2.4; ST = [[fr(21, 264.5, -1.5), fr(15.2, 264.4, .5), fr(14.2, 262.8, 3.2), fr(16.0, 262.0, 5.0), fr(25, 259.6, 5.0), fr(34.8, 257.0, U + .9), fr(28, 262.5, -1.5)],
                   [fr(30, 256.5, -1.5), fr(18.8, 257.0, .5), fr(17.8, 255.2, 3.6), fr(20.2, 254.0, 5.6), fr(37, 251.6, 5.4), fr(55.0, 251.2, U), fr(42, 254.5, -1.5)],
                   [tp(37, 14, -2), pt(23.6, 18.6, 247), pt(23.2, 19.6, 241.5), pt(25.6, 20.6, 239.5), tp(40, 14, 5.2), tp(57.6, 8, U), tp(45, 10, -2)],
                   [tp(36, 1, -2), pt(27.4, 8, 238), pt(28.0, 8.5, 232.5), pt(30.6, 9, 230.2), tp(42.5, 1, 5.6), tp(56.4, -5, U), tp(46, -2, -2)],
                   [tp(35, -14, -2), pt(28.0, -9, 235), pt(28.6, -9, 227.4), pt(31.4, -9.4, 225.2), tp(42.5, -14, 6.0), tp(54.0, -19, U), tp(45, -16, -2)],
                   [tp(30, -30, -1), pt(24.6, -25.5, 233), pt(25.0, -27, 224.0), pt(27.6, -28.4, 222.0), pt(38.5, -32.5, 230.5), tp(47.5, -36, U), tp(37, -33, -2)],
                   [bk(15, 243, -4), pt(13.6, -35.6, 232), pt(13.8, -38.4, 222.4), pt(15.0, -41.0, 220.4), pt(20.5, -47.2, 230), bk(25, 241.6, U), bk(20, 243.5, -2)],
                   [bk(0, 243, -5), pt(0, -38.2, 232), pt(0, -41.2, 222), pt(0, -44, 220), pt(0, -50.2, 230), bk(0, 241.6, U), bk(0, 243.5, -2)]]
    box = {}; CC, DD = rgb(CR), rgb(DN)
    def cpaint(ctx, cur):
        P = np.stack(R.art(ctx.pos), 1); v = (ctx.uv[:, 1] - .02) / .96 * 24; e = near(P, box['E']); m = (smoothstep(3.2, 2.7, e) * (v > 11))[:, None]; s = (smoothstep(5.4, 3.0, e) * .5 * (v > 9))[:, None]; i = ((v > 1.2) & (v < 6.2))[:, None]; o = cur * (1 - s) + DD * s; o = np.where(i, o * .45 + DD * .55, o); return (o * (1 - m) + CC * m).astype(F32)
    _, E = collar(g, ST, flat(M.layer('collar'), cpaint)); box['E'] = E
    # ---------- 前襟滚边、扣子、胸袋 ----------
    def pipe(name, P, w, up=1.1, on=B0, th=1.5, n=40):
        F._bvh = {}; S = [g.seat('s', cx + a_, b_, on, up) for a_, b_ in P]; F.strip(name, [tuple(p) for p, _ in S], w, th, c.flat(CR, shade=.12), 'torso', out=[tuple(v) for v in smooth3(A0([v for _, v in S]), 2)], n=n, both=False, sec=6, line=.3)
    pipe('pipe', [(-6.2, y) for y in np.linspace(306, 520, 14)] + [(-5.4, 530), (-3.4, 541), (-.2, 553), (4.0, 565.6)], 3.0); pipe('pipeL', [(-8.4, 527), (-9.6, 538), (-11.4, 552), (-13.2, 565.6)], 3.0, n=10)
    F._bvh = {}
    for i, y in enumerate((318.3, 362.3, 405.8, 449.7, 493.6)): g.button(f'btn{i}', X(513.2), y, ('jacket',), r=4.3, t=2.0, col='#e2ddd2', dark='#a9a597')
    F._bvh = {}; F.patch('pocket', FB([(28, 313), (70.5, 313), (70.5, 360), (63, 370), (35.5, 370), (28, 360)]), 1.6, ('jacket',), flat(R.band('y', 326.6, 328.2, DN, soft=.5, alpha=.8), M.layer('pocket')), 'torso', both=False, rnd=2.0, line=.5); pipe('pkpipe', [(o, 325.0) for o in np.linspace(29, 69.6, 8)], 2.6, 1.0, ('pocket',), 1.2, 12)
    # ---------- 袖子、袖口、手 ----------
    sh = lambda v, P, al=.8: R.area(v, [(X(a_), b_) for a_, b_ in P], DN, both=True, alpha=al, soft=.7); li = lambda v, P: R.line(v, [(X(a_), b_) for a_, b_ in P], IK, 1.1, both=True, taper=.75, alpha=.85)
    inn = lambda ctx, cur: cur + (rgb(DN) - cur) * (smoothstep(-.30, -.62, ctx.nrm[:, 0] * np.sign(R.art(ctx.pos)[0] - cx)) * .6)[:, None]
    SV = flat(inn, sh('F', [(604, 338), (611, 360), (616, 384), (611, 402), (607, 380), (603, 358)]), sh('F', [(612, 412), (624, 404), (640, 386), (634, 404), (622, 418), (612, 426)]), li('F', [(608, 306), (613, 332), (621, 352)]), li('F', [(618, 436), (630, 430), (641, 421)]),
              sh('B', [(606, 346), (612, 372), (611, 398), (606, 384), (603, 362)]), sh('B', [(611, 408), (626, 418), (644, 418), (632, 428), (618, 430), (611, 424)]), li('B', [(611, 300), (615, 326), (624, 344)]), M.layer('sleeve'))
    ST_A = [((590, 253), (584, 300), -14, 20), ((607, 256), (586, 314), -16, 26), ((618, 264), (588, 328), -17.5, 31), ((621, 272), (590, 338), -18, 32.5), ((621, 279), (591, 346), -18, 33), ((628, 297), (592.5, 359), -18, 32.5), ((636, 318), (594, 374), -18, 31.5), ((642, 341), (596.5, 389), -18, 31), ((650, 363), (600, 404), -17, 31), ((658, 383), (604, 417), -15.5, 31), ((665, 399), (607.5, 428), -14, 31.5), ((671, 416), (611, 441), -12, 31), ((675, 440), (614, 462), -11, 29), ((677.5, 474), (620, 490), -9.5, 28.4), ((679, 488), (621.5, 503), -9.2, 28.4)]
    F.tube('sleeve', g.S(ST_A), SV, 'sleeve', n=34, rows=40, cap0=True)
    CS = [((676, 478), (620, 492), -9, 29), ((683, 484), (620, 499), -9, 32), ((686, 503), (622, 520), -9, 33.5), ((684, 530), (624, 544), -9, 33), ((675, 541), (628, 550), -9, 30), ((668, 538), (631, 544), -9, 25)]
    F.tube('cuff', g.S(CS), flat(M.layer('cuff')), 'arm', n=34, rows=22); F.tube('cuffpipe', g.S([((684.6, 482.6), (618.8, 497.6), -9, 33.0), ((685.0, 483.6), (618.4, 498.6), -9, 33.4), ((685.0, 485.0), (618.4, 500.0), -9, 33.4), ((684.6, 486.0), (618.8, 501.0), -9, 33.0)]), c.flat(CR, shade=.12), 'arm', n=34)
    g.arm([((662, 440), (619, 455), -7, 22), ((664.5, 462), (621, 472), -5, 21), ((667, 480), (631, 489), -2, 19.5), ((671, 500), (640, 506), 3, 17.5), ((672.3, 515), (648.3, 519), 8.5, 14), ((673, 527), (650, 530), 11.5, 12.2), ((672.5, 535), (653, 537), 12.5, 10)], hand=((662, 12, 526), (676, 18, 604)), s=.98, thin=.94)
    # ---------- 长裤：裤脚一道翻边 ----------
    F._bvh = {}; PT = PN('pelvis', 'leg', mask=[(v, [(cx - 120, 868), (cx + 120, 868), (cx + 120, 920), (cx - 120, 920)]) for v in 'FB'] + [(v, [(cx - 120, 500), (cx + 120, 500), (cx + 120, 588), (cx - 120, 588)]) for v in 'FB']); PT.layers += [R.band('y', 872, 999, NV, soft=3), R.line('S', [(cx - 3, 560), (cx - 6, 640), (cx - 8, 720), (cx - 12, 800), (cx - 12, 872)], IK, 1.0, taper=.1, alpha=.75, when=lambda ctx: ctx.nrm[:, 0] * np.sign(R.art(ctx.pos)[0] - cx) > .3), M.layer('legs')]
    LR = c.leg_rows(590, 866, [590, 610, 640, 670, 700, 730, 760, 790, 820, 846, 862]); r0 = LR[-1]; LR += [(868, r0[1], r0[2] + 1.5, r0[3], r0[4] + 1.5, r0[5] + 1.5), (884, r0[1], r0[2] + 1.5, r0[3], r0[4] + 1.5, r0[5] + 1.5), (903, r0[1], r0[2] + 1.2, r0[3], r0[4] + 1.2, r0[5] + 1.2)]
    F.pants(PT, [(520, 88, 60, 53, 2.35), (540, 93, 61, 56, 2.35), (556, 95, 61, 59, 2.35), (574, 96, 60, 61, 2.35)], LR, 578, end=3, n=31); rp = LR[-3]; an = np.linspace(0, 2 * np.pi, 41)[:-1]; cs, sn = sup(an, 2.2)
    F.add(R.loft('legpipe', [np.stack([rp[1] + (rp[2] + o) * sn, rp[3] + np.where(cs >= 0, rp[4] + o, rp[5] + o) * cs, np.full(40, y)], 1) for y, o in ((878.6, -.6), (879.2, 1.0), (881.6, 1.0), (882.2, -.6))], c.flat(CR, shade=.12), line=.5), 'pants', both=True)
    M.place({'jacket': ('jacket',), 'sleeve': ('sleeve',), 'cuff': ('cuff',), 'legs': ('pelvis', 'leg'), 'pocket': ('pocket',), 'collar': ('collar',), 'lapel': ('lapel', 'lapel1')}, skip=('body0',))
    c.P.parts.remove(body0)
    # 光脚 + 毛拖鞋（底板一整只，上面的毛堆只盖前半截）
    SKD = '#e9b292'
    school.loafer(T_, (X(575), -14), 24, -60, 56, yb=974, col=SKIN, dark=SKD, sole=SKIN, hi='#fff0e0', h=3, vy=33, top=70, seam=False, line='#8a5a44')
    pt = school.loafer(T_, (X(575), -14), 24, -66, 86, yb=981, col=SO, dark=SO, sole=SO, hi=SO, h=9, vy=11, top=11, seam=False, line='#a89874', wide=1.04)
    # 毛堆：盖住脚趾那半截的一个鼓包（一圈圈半椭圆），表面起伏成羊羔毛
    rr = []
    for t in np.linspace(0, 1, 15):
        w = 30.0 * (1 - t ** 2.4) ** (1 / 2.4); h = 44 * np.sin(np.pi * (.12 + .82 * t)) ** .55 * (1 - .25 * t ** 3); u = -6 + t * 94
        a = np.linspace(0, np.pi, 15); rr.append(pt(np.full(15, u), w * np.cos(a), 972 - h * np.sin(a) ** .8))
    p = R.loft('fluff', rr, c.flat(FL, shade=.3), closed=False, cap0=True, line=.5); F.fuzz(p, 1.6, seed=2.0); F.add(p, 'foot', both=True)
    for p in c.P.parts:
        if p.name.startswith(('pipe', 'pkpipe', 'cuffpipe', 'legpipe', 'chest', 'collar', 'lape', 'sleeve')): p.clean = True
    return g.done()
