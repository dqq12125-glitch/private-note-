# 第 63 批自用（砖墙怪 / 砖石巨人的第三版补丁）：_mon63b 不动，要改的写在这里。下划线开头，all.js 不当怪兽。
#   Lip        下巴的唇沿磨得更圆（原来那道棱太利，面数不够时唇线是锯齿）
#   Ring       石头王冠：峰窄谷宽；石面按斜着的折线分块，不再是一条条竖纹（看着像木桩）
from mons._mon63b import *


class Lip(Jaw):
    def __init__(self, at, size, lip, soft=.034, slope=.16, **k):
        super().__init__(at, size, lip, **k)
        self.soft, self.slope = soft, slope

    def sdf(self, P):
        P = np.asarray(P, float)
        d = np.asarray(Smooth.sdf(self, P), float)
        q = (P[..., :2] - self.c[:2]) / self.r[:2]; e = np.clip(1 - np.hypot(q[..., 0], q[..., 1]), 0, .24)
        return smax(d, (P[..., 2] - self.lip(P[..., 0]) + self.slope * e) * .85, self.soft).astype(F32)


class Ring(Crown):
    def paint(self, P, col):
        g = self.pal; q, a, rr, u = self.loc(P); e = self.edge(a); i = np.round(a).astype(int); f = a - i
        m = self.r[0] * 2 * np.pi / self.n                                                        # 一格多宽（米）
        lit = np.sin(a / self.n * 2 * np.pi) * -.26 + .30 * np.abs(np.cos(a / self.n * np.pi)) + self.tone[(i % self.n) * 2] * .10
        k = .10 + .16 * self.tone[(i % self.n) * 2 + 1]; low = self.band * (.62 + .34 * np.abs(f * 2 - k) - .10)       # 箍上一道折线，下面一块暗
        t = mix(rgb(g['mid'])[None], g['hi'], (smoothstep(.02, .06, lit - .18 + .9 * (k * .4 - f) * (u > low))[:, None]) * .9)
        t = mix(t, g['lo'], (smoothstep(.010, -.010, u - low) * .75)[:, None])
        t = mix(t, g['lo'], (smoothstep(.02, -.04, lit) * .8)[:, None])
        t = mix(t, g['shine'], (line(np.abs(u - e) * self.h - .006, .0040, .0020) * .55 * (rr > .97))[:, None])       # 上沿一道亮
        for c0, u0, u1, s in self.ck[::2]:
            da = (a - c0 + self.n / 2) % self.n - self.n / 2
            z = da * m - np.interp(u, [0, .16, .34], [0, .016 * np.sign(s), -.004 * np.sign(s)])
            t = mix(t, g['crack'], (line(np.abs(z), .0024, .0014) * smoothstep(.36, .32, u) * .8)[:, None])
        inn = rr < 1 + self.flare * (u - .35) - .35 * self.t / self.r[0]
        return mix(t, '#5b443c', (inn * 1.)[:, None])
