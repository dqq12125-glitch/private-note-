# 渡船龟：青绿大龟，蘑菇耳朵、浅色脸和肚皮，背一只又圆又滑、两侧盘着螺纹的杏色大壳；壳顶是一块平地，能驮人渡水
from kit import *
from kit.anim import _ClipWriter
from mons.barnhoot import slim

TEAL, DEEP, ICE, INK = '#38a797', '#268579', '#d8f0ee', '#4b241a'
SHELL, LIP, RIDGE, LIGHT, PEACH = '#fdc383', '#f2a266', '#e8905c', '#ffdcab', '#ffcf8c'
TAIL = [(0, .30, .30, .13), (0, .46, .262, .108), (0, .60, .305, .080), (0, .69, .415, .052)]
# 脸：两团绕眼睛的浅色，往下连成宽嘴套
MASK = [(0, .465), (.15, .472), (.25, .515), (.265, .58), (.222, .63), (.222, .71), (.188, .765), (.11, .785), (.052, .73),
        (.022, .678), (0, .668, 1)]
SC, SR = np.array((0., .11, .545)), np.array((.368, .405, .462))      # 壳的中心和半径
TOP = .955                                                          # 壳顶削平的高度


def rim_z(c):
    """壳口高低：c 是绕壳一圈的余弦（-1 正前方、1 正后方）；两侧最低，往前翘起让开肩膀，后面也稍稍抬起让开尾巴"""
    return .418 + .098 * np.clip(-c, 0, 1) ** 1.5 + .045 * np.clip(c, 0, 1) ** 2


def shell_sdf(P):
    """大壳：椭球，顶上削出一块平的座位，上沿磨圆，底下顺着壳口收平"""
    x, y, z = P[..., 0] - SC[0], P[..., 1] - SC[1], P[..., 2] - SC[2]
    k0 = np.sqrt((x / SR[0]) ** 2 + (y / SR[1]) ** 2 + (z / SR[2]) ** 2)
    k1 = np.sqrt((x / SR[0] ** 2) ** 2 + (y / SR[1] ** 2) ** 2 + (z / SR[2] ** 2) ** 2)
    d = k0 * (k0 - 1) / np.maximum(k1, 1e-6)
    low = rim_z(y / np.maximum(np.hypot(x, y), 1e-4)) - .035
    for cut, k in ((P[..., 2] - TOP, .13), (low - P[..., 2], .04)):
        h = np.clip(.5 - .5 * (cut - d) / k, 0, 1)
        d = cut * (1 - h) + d * h + k * h * (1 - h)
    return d.astype(F32)


def swirl(col, w, turns=1.62, r1=.170, c=(.075, .715), tail=((.055, .538), (-.02, .541), (-.09, .566), (-.16, .604), (-.235, .642)), end=.55):
    """两侧壳面上的螺纹：从中心一圈圈放开，最后一圈从底下顺着往前，一笔滑到壳口前沿（画在左右两面，按 y-z 平面量）"""
    cy, cz = c
    th = np.linspace(0, turns * 2 * np.pi, 90)
    rr = .012 + (r1 - .012) * (th / th[-1]) ** 1.05
    pts = np.stack([cy - rr * np.cos(th + .5), cz + rr * np.sin(th + .5)], 1)
    if tail:
        pts = np.vstack([pts[:-1], catmull(np.vstack([pts[-1:], np.asarray(tail, float)]), 24)])

    def layer(ctx, col0):
        x, y, z = ctx.pos.T
        q = np.stack([y, z], 1)
        best = np.full(len(q), 1e9, F32)
        n = len(pts) - 1
        for i in range(n):
            a, e = pts[i], pts[i + 1] - pts[i]
            t = np.clip(((q - a) @ e) / max(e @ e, 1e-12), 0, 1)
            d = np.linalg.norm(q - a - t[:, None] * e, axis=1)
            u = i / n
            half = w * (.35 + .65 * min(u / .5, 1)) * (1 - (1 - end) * max(0, (u - .72) / .28))
            best = np.minimum(best, d - half)
        m = aa_mask(best, .002) * smoothstep(.07, .15, np.abs(x))
        return mix(col0, col, m[:, None])
    return layer


def lip_ring(n=34, k=8, r=(.052, .056)):
    """壳口一圈往外卷的厚边：首尾同一圈点接上，后面正中不留缝；前面往前送一点，盖住肩膀"""
    V, UV = [], []
    for i in range(n):
        a = 2 * np.pi * i / n
        c = np.cos(a)
        z = float(rim_z(c))
        kk = np.sqrt(1 - ((z - SC[2]) / SR[2]) ** 2) * 1.012
        o = np.array([SC[0] + SR[0] * kk * np.sin(a), SC[1] + SR[1] * kk * c, z])
        # 肩膀前面多往前送一点；正中脖子那一段收进去，低头、跑的时候不会横在胸口上
        front = -.030 * float(smoothstep(.1, .55, -c)) + .125 * float(smoothstep(.80, .97, -c))
        o[1] += front
        e = unit(np.array([np.sin(a) / SR[0], c / SR[1], 0]))
        for j in range(k):
            b = 2 * np.pi * (j + .5) / k
            V.append(o + e * r[0] * np.cos(b) * (1 if np.cos(b) > 0 else 1.7) + np.array([0, 0, r[1] * np.sin(b)]))   # 里面半圈埋深一点
            UV.append((i / n, j / k))
    F = []
    for i in range(n):
        for j in range(k):
            p, q = i * k + j, i * k + (j + 1) % k
            s_, t_ = ((i + 1) % n) * k + (j + 1) % k, ((i + 1) % n) * k + j
            F.append([p, q, s_, t_])
    return np.array(V), F, np.array(UV)


def water(cw):
    """swim：身子放平浮着，四条腿轮流划，尾巴左右摆；壳顶保持水平"""
    if cw.name != 'happy':
        return
    span = 48
    a = _ClipWriter(cw.info, 'swim', span, loop=True)
    for f in range(1, span + 2):
        p = 2 * np.pi * (f - 1) / span
        a.set(f, 'root', loc=(0, 0, .10 + .016 * np.sin(2 * p)))
        a.set(f, 'body', rot=[((0, 1, 0), np.radians(1.4 * np.sin(p)))])
        a.set(f, 'head', rot=[((1, 0, 0), np.radians(-3 + 3 * np.sin(2 * p - .8))), ((0, 0, 1), np.radians(4 * np.sin(p - .5)))])
        # 腿往两边撇开当桨：前腿小幅前后拨，后腿往后伸着蹬
        for k, off, s, back, amp, side in (('fl', 0, 1, 14, 15, 40), ('fr', np.pi, -1, 14, 15, 40),
                                           ('br', .55, -1, 52, 12, 34), ('bl', np.pi + .55, 1, 52, 12, 34)):
            a.set(f, 'leg.' + k, rot=[((1, 0, 0), np.radians(back + amp * np.sin(p + off))),
                                      ((0, 1, 0), -s * np.radians(side + 7 * np.cos(p + off)))])
        for i, b in enumerate(('tail1', 'tail2', 'tail3')):
            a.set(f, b, rot=[((0, 0, 1), np.radians(13 * np.sin(p - i * .8))), ((1, 0, 0), np.radians(4 if i == 0 else 0))])
        for s, k in ((1, 'L'), (-1, 'R')):
            a.set(f, 'ear.' + k, rot=[((1, 0, 0), np.radians(-10 - 5 * np.sin(2 * p - 1.2)))])
    a.commit()


def build():
    m = Mon('ferryshell', gait='quad', habit='look', energy=.74, heaviness=1.4, ear_soft=.7, tail_wag=.62,
            attack_style='lunge', plant=True, idle_sec=2.8)
    quad_rig(m, hip=(0, .24, .31), chest=(0, -.14, .35), neck=(0, -.23, .47), top=(0, -.29, .81),
             legs=(.205, -.20, .29, .30), tail=[TAIL[0][:3], TAIL[1][:3], TAIL[2][:3], TAIL[3][:3]])
    c = Clay(k=.05)
    c.ell((0, .09, .345), (.268, .36, .178), bone='body', name='trunk')
    c.ell((0, -.17, .36), (.225, .20, .19), bone='spine2', name='chest')
    c.tube([(0, -.20, .37), (0, -.27, .47), (0, -.30, .57)], r=[.175, .15, .155], bones=['neck', 'head'], name='neck')
    c.ell((0, -.335, .645), (.262, .192, .185), bone='head', k=.04, name='head')
    c.ell((0, -.44, .565), (.195, .135, .11), bone='head', k=.045, name='muzzle')
    PR = (.102, .116, .06)
    pf = leg(c, (.18, -.20, .31), (.215, -.235, 0), knee=(.212, -.205, .155), r=(.122, .098), paw=PR, bone='leg.fl', name='leg.fl')
    pb = leg(c, (.19, .27, .31), (.225, .29, 0), knee=(.225, .29, .155), r=(.122, .098), paw=PR, bone='leg.bl', name='leg.bl')
    front = [c.prim_id(n) for n in ('head', 'muzzle', 'neck', 'chest', 'trunk')]
    belly = [(0, .165), (.12, .20), (.165, .29), (.158, .40), (.13, .47), (.11, .52), (0, .54)]
    lower = [c.prim_id(n) for n in ('trunk', 'chest')]
    hind = []
    for y, z, r in ((.33, .27, .030), (.255, .315, .020), (.355, .205, .016)):
        p, _ = c.surface((0, y, z), (1, 0, 0))
        hind.append((p[0], p[1], p[2], r))
    skin = Skin(TEAL,
                gradient(DEEP, axis=(0, 0, -1), lo=-.22, hi=-.04),
                patch(ICE, c=(0, .05, .135), r=(.20, .42, .14), prim=lower),
                patch(ICE, shape='front', c=(0, 0, 0), poly=smooth_poly(belly, sym=True), depth=-.16, prim=front),
                patch(ICE, shape='front', c=(0, 0, 0), poly=smooth_poly(MASK, sym=True), depth=-.21,
                      prim=[c.prim_id(n) for n in ('head', 'muzzle', 'neck')]),
                spots(PEACH, hind, stretch=(1, 1.3, 1)))
    body = m.add(c.build('body', skin, tris=1700, face=False, voxel=.009))
    # 肩膀和大腿根的上半截跟着身子走：迈步时不会顶穿壳口
    up = smoothstep(.22, .38, body.v[:, 2])
    body.w['body'] = body.w.get('body', 0) + sum(body.w[b] * up for b in ('leg.fl', 'leg.fr', 'leg.bl', 'leg.br'))
    for b in ('leg.fl', 'leg.fr', 'leg.bl', 'leg.br'):
        body.w[b] = body.w[b] * (1 - up)

    face(m, body, style='bead', at=(0, -.54, .662), size=(.074, .096), gap=.112, iris='#8a4a34', pupil='#32150f',
         rim=INK, mouth=None, cheek=None, skin_col=ICE)
    m.add(face_draw(body, (0, -.58, .552), [
        ('fill', [(-.062, .006), (-.03, -.004), (0, .004), (.03, -.004), (.062, .006), (.040, -.042), (0, -.058), (-.040, -.042)], '#7b2e26'),
        ('oval', (0, -.038, .032, .015), '#f58d80'),
        ('line', [(-.080, .022), (-.062, .004), (-.032, -.004), (0, .010), (.032, -.004), (.062, .004), (.080, .022)], .0095, INK),
        ('line', [(-.060, .002), (-.040, -.042), (0, -.058), (.040, -.042), (.060, .002)], .0075, INK),
        ('oval', (-.026, .048, .0095, .007), INK), ('oval', (.026, .048, .0095, .007), INK)], n=10))

    # 蘑菇耳朵：往两边上方翘的圆头尖叶
    e = Puff([(-.038, -.04), (-.062, .045), (-.072, .12), (-.048, .175), (-.008, .192), (.045, .165), (.068, .10),
              (.055, .035), (.038, -.03)], at=(.19, -.30, .765), dir=(.55, .08, .83), face=(.32, -1, .02),
             thick=.066, rim=.016, cup=.06, size=1.08)
    m.bone('ear.L', 'head', e.at(0, 0), e.at(0, .15), both=True)
    m.add(e.part('ear.L', Skin(TEAL, e.fill(DEEP, [(-.025, .005), (-.042, .085), (-.022, .143), (.018, .14),
                                                  (.04, .09), (.025, .02)], sides='front'),
                               e.line('#175d55', [(-.015, .02), (-.022, .08), (-.008, .128)], .006, sides='front')),
                 bone='ear.L', tris=120), both=True)

    # 大壳：杏色圆壳，两侧盘螺纹，背后几道同心弧，顶上平
    s = Clay(k=0)
    s.sdf(shell_sdf, (SC - SR - .04, SC + SR + .04), bone='body', k=0, name='shell')
    rings = []
    for z, hw in ((.52, .20), (.635, .235), (.755, .195)):
        arc = []
        for x in np.linspace(-hw, hw, 9):
            zz = z + .06 * (1 - (x / hw) ** 2)
            v = 1 - (x / SR[0]) ** 2 - ((zz - SC[2]) / SR[2]) ** 2
            arc.append((x, SC[1] + SR[1] * np.sqrt(max(v, 0)), zz))
        rings.append(arc)
    shell = s.build('shell', Skin(SHELL,
                    gradient(LIP, axis=(0, 0, -1), lo=-.56, hi=-.42),
                    gradient(LIGHT, axis=(0, 0, 1), lo=.80, hi=.90),
                    swirl(RIDGE, .0145), swirl(LIGHT, .010, r1=.138, c=(.086, .725), turns=1.12, tail=None),
                    strokes(RIDGE, rings, w=.011, dir=(0, 1, 0), depth=.12, both=False), shade=.22),
                    tris=760, face=False, voxel=.009, sym=False)
    shell.bone, shell.w = 'body', None
    m.add(shell)
    m.add(Part('lip', *lip_ring()[:2], uv=lip_ring()[2], bone='body', skin=Skin(
        LIP, gradient(SHELL, axis=(0, 0, 1), lo=.40, hi=.47))))

    # 尾巴：粗的、圆头，往后翘起；上面两道杏色的鞍形鼓斑
    path = [p[:3] for p in TAIL]
    C = catmull(np.array(TAIL), 81)
    T = unit(np.gradient(C[:, :3], axis=0))

    def wedges(ctx, col):
        """两道横在尾巴背上的杏色楔形斑：中间宽、往两侧下来收尖"""
        P = ctx.pos
        k = np.argmin(np.linalg.norm(P[:, None, :] - C[None, :, :3], axis=2), 1)
        up = np.stack([np.zeros(len(C)), -T[:, 2], T[:, 1]], 1)[k]
        q = P - C[k, :3]
        ang = np.abs(np.arctan2(P[:, 0], np.sum(q * up, 1)))
        for u0, w, reach in ((.565, .062, 2.0), (.775, .055, 1.9)):
            d = np.abs(k / 80. + (q * T[k]).sum(1) / .6 - u0) - w * np.sqrt(np.clip(1 - (ang / reach) ** 2, 0, 1))
            m = aa_mask((d * .55).astype(F32), .002) * (ang < reach)
            col = mix(col, PEACH, m[:, None])
        return col
    tail = limb(body, path, r=[p[3] for p in TAIL], bones=['tail1', 'tail2', 'tail3'], tris=250, name='tail', voxel=.009,
                skin=Skin(TEAL, patch(ICE, c=(0, .55, .185), r=(.13, .30, .085)), wedges))
    m.add(tail)
    # 趾甲
    for t, pc in (('fl', pf), ('bl', pb)):
        nails = []
        for j in (-1, 0, 1):
            x = pc[0] + j * PR[0] * .58
            y = pc[1] - PR[1] * np.sqrt(1 - (j * .58) ** 2)
            nail = lathe_part(f'nail{t}{j}', Skin(PEACH), [(.004, 0), (.006, .024), (.034, .024), (.058, .012), (.064, 0)],
                              c=(x, y + .006), segs=6, sy=.8, bone='leg.' + t)
            m.add(strip_decal(nail, bins=5), both=True)
    tex_dense(m, {'nail*': .5, 'lip': .5, 'ear*': .75, 'tail': .7, 'shell': .8})
    clip_tweak(m, slim({'tail3': ('idle', 'walk', 'happy')}))
    return clip_tweak(m, water)
