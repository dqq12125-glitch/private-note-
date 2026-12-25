# 夜斗篷：白白的小幽灵披着紫色带兜帽的斗篷，帽尖往一边耷拉，领口一颗黄星星扣子，下摆一圈浅紫的波浪边
from kit import *
from kit.anim import _ClipWriter
import numpy as np

GHOST, LAV, PURPLE, PURPLE_D, LILAC, LINE_IN = '#e8e5fd', '#a5a7d3', '#82419e', '#5c297d', '#d4a4e4', '#b77fcf'
STAR, STAR_D, INK = '#fee643', '#f0a028', '#331317'

# 斗篷（高, 半径）：肩窄，往下像钟一样撇开
CAPE = [(.66, .15), (.60, .172), (.55, .188), (.50, .203), (.45, .222), (.40, .243), (.35, .265), (.30, .289), (.26, .313), (.22, .34), (.18, .36)]
HEM = dict(z0=.205, amp=.024, n=10)                                # 下摆：一圈 10 个弧
HEM['phase'] = sym_phase(10, 'notch')                              # 左右对称，正前方（开口处）是缺口
SY = .95                                                           # 斗篷前后略扁
HOLE_C, HOLE_R = (0, -.25, .735), (.17, .21, .19)                 # 兜帽前面挖的脸洞


def ell_d(P, c, r):
    """椭球的距离（够准）"""
    c = np.asarray(c, F32); r = np.asarray(r, F32)
    q = (P - c) / r
    k0 = np.sqrt((q * q).sum(-1)); k1 = np.sqrt(((P - c) ** 2 / r ** 4).sum(-1))
    return (k0 * (k0 - 1) / np.maximum(k1, 1e-9)).astype(F32)


def opening(z):
    """前面开口的半宽：星星下面从一条缝慢慢张开"""
    return .004 + .34 * np.clip(.50 - z, 0, None)


def cape_grid(nv=11, nu=44):
    """斗篷外层的点：行从肩到下摆（跟着下摆的波浪走），列从左前边绕过背后到右前边"""
    zs, rs = np.array([p[0] for p in CAPE]), np.array([p[1] for p in CAPE])
    z_top = zs[0]
    t = np.linspace(0, 1, nv) ** 1.15                               # 下面密一点（下摆弯得多）
    G = np.zeros((nv, nu, 3))
    for i, ti in enumerate(t):
        zn = z_top + ti * (HEM['z0'] - z_top)
        r_n = np.interp(-zn, -zs, rs)
        dl = np.arcsin(np.clip(opening(zn) / r_n, 0, .95))
        th = -np.pi / 2 + dl + np.linspace(0, 1, nu) * (2 * np.pi - 2 * dl)
        zh = HEM['z0'] + HEM['amp'] * np.cos(HEM['n'] * th + HEM['phase'])
        z = z_top + ti * (zh - z_top)
        r = np.interp(-z, -zs, rs)
        G[i, :, 0] = r * np.cos(th); G[i, :, 1] = SY * r * np.sin(th); G[i, :, 2] = z
    return G


def cape_d(P):
    """斗篷大概的距离场（只拿来给小幽灵算夹缝的影子）"""
    zs, rs = np.array([p[0] for p in CAPE]), np.array([p[1] for p in CAPE])
    z = P[..., 2]
    r = np.interp(-z, -zs, rs).astype(F32)
    rho = np.sqrt(P[..., 0] ** 2 + (P[..., 1] / SY) ** 2)
    d = np.abs(rho - r + .012) - .012
    return np.maximum(d, np.maximum(z - .66, .17 - z)).astype(F32)


def build():
    m = Mon('nightcloak', gait='float', ear_soft=1.3, hover=.12, habit='look')
    m.bone('body', None, (0, 0, .06), (0, 0, .56))
    m.bone('head', 'body', (0, 0, .56), (0, 0, .95))
    m.bone('ear.L', 'head', (-.05, .10, .95), (-.30, .045, .87))
    m.bone('ear.capeL', 'body', (.12, .0, .56), (.31, .02, .20))           # 斗篷两边各一根，慢半拍跟着甩
    m.bone('ear.capeR', 'body', (-.12, .0, .56), (-.31, .02, .20))

    # 兜帽 + 帽尖：实心一团包住头，正面挖出脸的洞
    k = Clay(k=.03)
    k.bean([(.545, .165, .155, .02), (.58, .212, .202, .02), (.65, .238, .228, .025), (.75, .236, .226, .025), (.85, .2, .195, .03),
            (.93, .125, .12, .035), (.972, 0, 0, .035)], bone='head', k=.01, name='hood')
    k.tube([(0, .10, .93), (-.07, .12, .985), (-.17, .10, .985), (-.26, .07, .935), (-.30, .05, .875)], r=[.10, .082, .058, .036, .017],
           bone='ear.L', k=.03, name='tip')
    hole = lambda P: ell_d(P, HOLE_C, HOLE_R)
    lip = []                                                        # 脸洞一圈厚厚的圆边：沿着帽子的前面绕一圈
    for a in np.linspace(0, 2 * np.pi, 37)[:-1]:
        x, z = (HOLE_R[0] + .004) * np.cos(a), HOLE_C[2] + (HOLE_R[2] + .004) * np.sin(a)
        p, _ = k.surface((x * .7, 0, z), (x * .3, -1, (z - HOLE_C[2]) * .2))
        lip.append((x, p[1] + .006, z))
    k.sub(hole, k=.016, bbox=((-.2, -.47, .54), (.2, -.03, .94)), name='facehole')
    k.tube(lip + lip[:3], r=.024, bone='head', k=.02, name='lip')
    hood_d = k.prims[k.prim_id('hood')].eval_fn

    def rim(ctx, cur):
        """脸洞的边：外面一圈浅紫，洞壁里面深紫"""
        P = ctx.pos.astype(F32)
        hd, fd = hood_d(P), hole(P)
        wall = aa_mask(hd + F32(.006), .003) * aa_mask(fd + F32(.012), .003)   # 在帽子里面又在边后面 = 洞壁
        band = aa_mask(fd - F32(.011), .004) * (1 - wall)                     # 边朝里的一半浅紫
        c1 = np.array([int(LILAC[i:i + 2], 16) / 255 for i in (1, 3, 5)], F32)
        c2 = np.array([int(PURPLE_D[i:i + 2], 16) / 255 for i in (1, 3, 5)], F32)
        out = cur * (1 - wall[:, None]) + c2 * wall[:, None]
        return out * (1 - band[:, None]) + c1 * band[:, None]
    hsk = Skin(PURPLE, top_light(.55, col='#a868c8', thresh=.55, soft=.2), rim, fold_ao(.3, col=PURPLE_D, lo=.3, hi=.9))
    hood = k.build('hood', hsk, tris=920, voxel=.0065, face=(0, -1, .1), sym=False)
    drop_crumbs(hood, 30)

    # 小幽灵：头是自己的一团（跟 head），下面的身子跟 body；底下一圈对称的圆波浪
    c = Clay(k=.035)
    c.ell((0, -.04, .74), (.18, .19, .175), bone='head', name='ghead')
    c.bean([(-.04, .20, .19), (.02, .236, .225), (.10, .25, .238), (.20, .235, .222), (.30, .20, .19), (.40, .16, .152), (.50, .125, .12),
            (.58, .105, .10), (.63, 0, 0)], bone='body', name='gbody')
    c.sdf(above_wave(z0=.036, amp=.036, n=5, phase=sym_phase(5, 'lobe'), hub=.16), ((-.3, -.3, -.1), (.3, .3, .12)), op='int', k=.03, name='hemcut')
    near = lambda P: np.minimum(k.eval(P), cape_d(P))
    gsk = Skin(GHOST,
               gradient(LAV, axis=(0, 0, -1), lo=-.16, hi=-.02, alpha=.75),
               near_shade(LAV, near, reach=.035, alpha=.95),
               fold_ao(.5, col=LAV, lo=.25, hi=.95))
    body = m.add(c.build('body', gsk, tris=820, face=(0, -1, .2), voxel=.0075))
    pin_bone(body, 'head', lambda V: smoothstep(.55, .62, V[:, 2]))   # 脖子以上全跟头走：转身时脸和眼睛一起动
    m.add(hood)

    # 斗篷：一片有厚度的布，面光、边圆；外紫里深，开口两边露出浅紫的里子，下摆一圈浅紫
    def lining(ctx, cur):
        uv = ctx.uv; N = ctx.nrm.astype(F32); P = ctx.pos.astype(F32)
        rad = np.stack([P[:, 0], P[:, 1] / SY, 0 * P[:, 0]], -1)
        inside = smoothstep(.15, -.15, (N * rad).sum(1) / (np.linalg.norm(rad, axis=1) + 1e-6))
        s = uv[:, 1]
        edge = smoothstep(.06, .035, np.minimum(s, 1 - s))           # 开口两边
        hem = smoothstep(.86, .9, uv[:, 0])
        cin = np.array([int(PURPLE_D[i:i + 2], 16) / 255 for i in (1, 3, 5)], F32)
        cl = np.array([int(LILAC[i:i + 2], 16) / 255 for i in (1, 3, 5)], F32)
        cl2 = np.array([int(LINE_IN[i:i + 2], 16) / 255 for i in (1, 3, 5)], F32)
        out = cur * (1 - inside[:, None]) + cin * inside[:, None]
        m_l = np.clip(inside * edge, 0, 1)
        out = out * (1 - m_l[:, None]) + cl2 * m_l[:, None]
        m_h = np.clip(hem, 0, 1)
        out = out * (1 - m_h[:, None]) + cl * m_h[:, None]
        ln = aa_mask(np.abs(uv[:, 0] - F32(.88)) * F32(.46) - F32(.0018), .0012) * (1 - inside)   # 花边上沿一道墨线
        return out * (1 - ln[:, None]) + rgb(INK)[None, :] * ln[:, None]

    def cape_w(V):
        z, x = V[:, 2], V[:, 0]
        lag = .8 * smoothstep(.56, .2, z)
        fl = smoothstep(-.09, .09, x)
        return {'body': 1 - lag, 'ear.capeL': lag * fl, 'ear.capeR': lag * (1 - fl)}
    csk = Skin(PURPLE, top_light(.45, col='#a868c8', thresh=.55, soft=.25), lining)
    m.add(cloth_sheet('cape', csk, cape_grid(), th=.026, w=cape_w))

    # 脸
    face(m, body, style='bead', at=(0, -.2, .775), size=(.056, .078), gap=.074, iris='#6b3a2e', pupil='#2a1214', rim=INK,
         mouth=None, cheek=None, skin_col=GHOST)
    m.add(face_draw(body, (0, -.21, .695), [('line', [(-.042, .014), (-.021, -.004), (0, -.009), (.021, -.004), (.042, .014)], .0095, INK)]))

    # 星星扣子
    st = Puff(star_poly(.074, .035, 5, rot=90), at=(0, -.2, .532), dir=(0, 0, 1), face=(0, -1, .15), thick=.034, rim=.012)
    m.add(st.part('star', Skin(STAR, st.edge(STAR_D, .012, alpha=.85), st.fill('#fff6b0', star_poly(.022, .012, 5, rot=90, cx=-.012, cy=.012), alpha=.8)),
                  bone='body', tris=200))
    return clip_tweak(m, flight)


X, Y, Z = (1, 0, 0), (0, 1, 0), (0, 0, 1)


def turn(a, f, bone, *rots, **kw):
    """第 f 帧把 bone 按几个（世界轴, 角度）依次转"""
    a.set(f, bone, rot=[(ax, np.radians(d)) for ax, d in rots], **kw)


def flight(cw):
    if cw.name != 'happy':
        return
    a = _ClipWriter(cw.info, 'fly', 30, loop=True)
    for f in range(1, 32):
        p = (f-1) * np.pi / 15
        a.set(f, 'root', loc=(0, 0, .2 + .045*np.sin(p)))
        turn(a, f, 'body', (X, 35 + 4*np.sin(p-.9)))
        turn(a, f, 'head', (X, -28 - 4*np.sin(p-1.3)))
        turn(a, f, 'ear.L', (Y, -14 + 14*np.sin(p-1.7)), (X, 8*np.sin(p-1.4)))     # 帽尖跟着甩
        # 斗篷两边像翅膀一样张开、收回（向外是 Y 轴的反方向），后摆往后飘。
        # 张得再大，背后正中那一段会被两根骨头扯成一条直边、花边没了、白身子整个露出来，所以只开到这里；
        # 再各自往后扫一点（绕 Z 轴）：背后的布往中间让，花边不被拉直，前面反而开得更大。
        # 后摆只飘一点点：身子已经往前倾了，再往上掀就成了一圈平的帽檐
        for s, k in [(1, 'L'), (-1, 'R')]:
            turn(a, f, 'ear.cape'+k, (Y, -s*(12 + 9*np.sin(p-.6))), (X, -2 + 6*np.sin(p-1.4)), (Z, s*(8 + 7*np.sin(p-.6))))
    a.commit()
