# 游泳的女孩。以正头为准对齐去发脸，凉鞋按正面原画。
import os
import numpy as np
from kit.cast import Cast
from kit.locks import Hair
from kit.fine import pch
from kit.base import F32, rgb, smoothstep
from people.scientist import G, clean
from people.swimmer import hairline, suit


def head(g):
    c = g.c
    c.red = True
    # 正头像素的眼线约在 1500，去发脸在 1380。下巴用正头连到正面全身图量。
    c.face_hd(eyes=((592, 1385), (1080, 1385)), chin=1962, dx=26.4, s_eye=1370, s_chin=1882)
    c.ear_pts = [(x*.9, y*.9) for x, y in [(608, 666), (586, 630), (563, 617),
                 (540, 621), (521, 646), (517, 680), (527, 710), (550, 741),
                 (584, 767), (609, 766)]]
    c.egg(crown=84, hw=57, f=62, b=59, mid=143)
    W = [(79, 12, 10, 12), (82, 23, 24, 27), (89, 37, 42, 46),
         (101, 50, 62, 61), (119, 62, 75, 69), (137, 69, 81, 72),
         (155, 71, 82, 72), (170, 68, 79, 68), (184, 63, 72, 61),
         (200, 54, 65, 51), (212, 45, 61, 40), (225, 29, 44, 29), (230, 23, 41, 25)]
    h = Hair(c, W, light='#ed985f', dark='#ad533a', ink='#632d25')
    # 橙色高光比皮肤还亮，需要同时看黄、红两种色差。
    c.gold = True
    c.hair_hd((497, 107), fit=False, nape=231, flow=201, seeds={'S': (518, 138), 'B': (511, 120)})
    for view in 'FSB':
        assert np.isfinite(c.hh.f[view]).all() and c.hh.m[view].sum() > 1000, view
    edge = [(-80, 171), (-56, 203, -5), (-22, 131), (-5, 167, -5),
            (-3, 141), (11, 172, -6), (13, 136), (30, 163, -4),
            (32, 144), (46, 170, -2), (48, 147), (56, 203, -5), (78, 175)]
    side = [(88, 174), (100, 185), (114, 203), (133, 216), (142, 225, 0),
            (149, 219), (154, 227, 0), (162, 221), (167, 228, 0), (174, 223)]
    edge += side + [(180, 228, 0)] + [(360-a, y, *o) for a, y, *o in reversed(side)]
    hairline(c, h, edge, 190, .8, '#d18262')
    h.flick('loose', [(-41, 28, 119), (-65, 23, 143), (-77, 20, 167),
                      (-75, 19, 186)], 17, 20, root=.9)
    for s in (-1, 1):
        h.flick('lock', [(s*53, 17, 152), (s*53, 15, 188), (s*53, 17, 228),
                         (s*49, 20, 246), (s*42, 27, 258)], 24, 24, n=20, root=.95)
        h.flick('lock_tip', [(s*53, 13, 170), (s*57, 10, 210),
                             (s*61, 11, 235), (s*58, 14, 247)], 14, 16)
    h.flick('temple_back', [(0,-24,190),(-3,-24,202),(-6,-36,217),(-8,-50,228)],
            16, 13, nrm=(1,0,0), skin=c.flat('#b25335'))
    pony(g, h)


def pony(g, h):
    # 马尾的扎点略向右。主束顺弧线向外鼓，两侧各分出上翘和垂下的发尖。
    c, R, F = g.c, g.R, g.F
    a = np.arange(32)*np.pi/16
    def loop(t, r):
        return np.stack([g.cx+12+t*.3+r*np.sin(a), -46-t*.77+r*.62*np.cos(a),
                         89-t*.59-r*.80*np.cos(a)], 1)
    F.add(R.loft('tie', [loop(t, r) for t, r in [(-8, 22), (-5, 26), (0, 27),
                 (5, 26), (8, 22)]], c.flat('#cf5463'), cap0=True, cap1=True, line=.4), 'head')

    def bundle(path, color):
        # 截面沿发束切向旋转，亮面顺着头发的走向。
        q = np.array(path, float)
        q[:, 0] += g.cx
        q[:, 1] += 4
        # 将截面宽轴向下一站平移，在转弯处保持同一面朝外。
        lengths = np.r_[0, np.cumsum(np.linalg.norm(np.diff(q[:, :3], axis=0), axis=1))]
        q = pch(np.column_stack([lengths, q]), np.linspace(0, lengths[-1], 3*len(q)))
        t = np.gradient(q[:, :3], axis=0)
        t /= np.linalg.norm(t, axis=1)[:, None]
        l = np.empty_like(t)
        axis = np.array([1., .2, 0.])
        for j, tangent in enumerate(t):
            axis = axis-tangent*(axis@tangent)
            axis /= np.linalg.norm(axis)
            l[j] = axis
        n = np.cross(t, l)
        a = np.arange(20)*np.pi/10
        rings = [p[:3] + np.outer(w, np.cos(a)*p[3]).T + np.outer(v, np.sin(a)*p[4]).T
                 for p, w, v in zip(q, l, n)]
        def shine(ctx, cur):
            u, v = ctx.uv.T
            wave = v*2*np.pi + .24*np.sin(u*5)
            glint = np.exp(-((u-.38-.035*np.sin(5*wave))/.047)**2)*smoothstep(.28, .96, np.cos(wave*11))
            cur = cur + (rgb('#ffd499')-cur)*np.exp(-((u-.32)/.21)**2)[:, None]*.15
            shade = smoothstep(.32, .86, u)*.53 + .37*np.cos(wave*3+u*2)**18+.12*np.cos(wave*6+u)**10
            return (cur+(rgb('#9f4531')-cur)*shade[:, None]+(1-cur)*glint[:, None]*.49).astype(F32)
        F.add(R.loft('pony', rings, c.flat(color, shine, shade=.27),
                     cap0=True, cap1=True, line=.32), 'head')

    bundle([(11,-45,89,15,14), (18,-61,75,17,14), (27,-75,67,19,15),
            (38,-88,68,22,16), (50,-100,80,25,20), (60,-110,101,30,26),
            (65,-114,131,34,31), (65,-111,158,33,31), (65,-108,181,26,26),
            (71,-109,204,18,18), (81,-117,221,9,10), (99,-128,232,.6,.6)], '#ed935a')
    bundle([(57,-119,112,18,18), (71,-133,130,20,21), (89,-140,153,15,17),
            (101,-147,173,10,12), (106,-146,190,6,6), (101,-136,208,.6,.6)], '#eb9157')
    bundle([(49,-97,139,22,22), (54,-91,169,23,23), (64,-94,198,16,17),
            (69,-99,219,10,10), (67,-107,232,6,6), (61,-116,243,.6,.6)], '#d87749')
    bundle([(54,-104,96,17,16), (68,-117,116,16,15), (86,-132,136,11,11),
            (102,-148,146,5,6), (119,-160,144,.5,.5)], '#ea8d54')
    h.flick('sprout', [(4,-54,77),(1,-52,60),(8,-47,50),(25,-44,43)],
            12, 13, skin=c.flat('#f4a870'))


def skirt(g):
    c, F, R = g.c, g.F, g.R
    # 两道箱褶位于裙幅两侧，中央保留宽的整片。下缘绕回里层。
    a = np.arange(104)*np.pi/52
    t = np.arccos(np.abs(np.cos(a)))
    crease = np.exp(-((t-.70)/.064)**2) + .7*np.exp(-((t-1.14)/.08)**2)
    def ring(y, w, f, b, offset=0):
        k = smoothstep(517, 616, float(y))
        pleat = k*(2*np.sin(t*10)-9*crease)+offset
        return np.stack([g.cx+(w+pleat)*np.sin(a), (np.where(np.cos(a)>0, f, b)+pleat)*np.cos(a),
                         y+k*(12*np.cos(a)**2-9*np.sin(a)**4-3*crease)], 1)
    rr = [ring(*r) for r in [(480, 70, 56, 43), (500, 79, 60, 51), (522, 90, 68, 68),
          (546, 96, 72, 75), (567, 101, 76, 77), (585, 105, 79, 79), (605, 110, 82, 81),
          (615, 112, 84, 82), (616, 112, 84, 82, -2), (612, 112, 84, 82, -4),
          (581, 105, 79, 79, -4), (540, 95, 71, 72, -4), (491, 77, 61, 56, -4)]]
    mat = c.flat('#394963', R.area('F', g.q([(481, 539), (508, 572), (526, 600), (510, 592)]),
                 '#253650', alpha=.64, soft=1), shade=.25)
    def lining(ctx, cur):
        x, d, y = R.art(ctx.pos)
        a = np.arctan2((x-g.cx)*.755, d)
        t = np.arccos(abs(np.cos(a)))
        k = np.exp(-((t-.70)/.06)**2)*.74+.44*np.exp(-((t-1.14)/.11)**2)
        k *= smoothstep(526, 585, y)
        return (cur+(rgb('#192842')-cur)*np.maximum(k, smoothstep(.54, .59, ctx.uv[:, 0]))[:, None]).astype(F32)
    mat.layers.append(lining)
    F.add(R.loft('skirt', rr, mat, line=.42), 'skirt')
    # 腰部留在骨盆上。前摆随抬膝，后摆留松量，正中一幅把左右动作平滑接起来。
    body = c.P.body
    old = body.weights
    def weights(V, mode):
        if mode != 'skirt':
            return old(V, mode)
        u, d, y = R.art(np.asarray(V))
        left = smoothstep(-36, 36, u-g.cx)
        front = smoothstep(-50, 50, d)
        leg = smoothstep(523, 615, y)*(.49+.34*front)
        w = np.zeros((len(V), 15))
        w[:, 0] = 1-leg
        w[:, 9] = leg*left
        w[:, 12] = leg*(1-left)
        return w
    body.weights = weights


def leggings(g):
    F, c = g.F, g.c
    m = F.pic('#305b6c', '#1d3f51', parts=('leg', 'pelvis'), tol=.12, no=('#384762',))
    pelvis = [(502, 69, 52, 50, 2), (537, 79, 55, 58, 2), (564, 79, 44, 47, 2)]
    rows = [(581, 48, 33, 1, 37), (612, 52, 35, 1, 42), (646, 54, 33, 1, 40),
            (679, 56, 28, 2, 34), (706, 58, 25, 3, 30), (725, 60, 25, 2, 30),
            (741, 63, 24, -4, 29), (763, 66, 25, -10, 30), (786, 69, 26, -14, 31),
            (804, 71, 24, -14, 30), (842, 74, 18, -14, 23), (871, 75, 15, -14, 21),
            (886, 75, 15, -14, 20)]
    F.pants(m, pelvis, [(y, g.cx+x, w, d, r, r) for y, x, w, d, r in rows], 571, end=3)
    sandals(g)


def sandals(g):
    c, F, R = g.c, g.F, g.R
    # 原画正面裤口中心距中线 75，脚尖再向外约 25。u 沿脚掌向前，v 向小趾侧。
    turn = np.radians(16)
    sn, co = np.sin(turn), np.cos(turn)

    def pt(u, v, y):
        return np.stack(np.broadcast_arrays(g.cx+75+sn*u+co*v, -14+co*u-sn*v, y), -1)

    def part(name, rings, mat, line):
        F.add(R.loft(name, rings, mat, cap0=True, cap1=True, line=line), 'foot', both=True)

    # 鞋底在足弓处内收，前掌放宽，沿口压一圈深青色，鞋头稍微翘起。
    a = np.arange(48)*np.pi/24
    u = 34+68*np.cos(a)
    v = np.sin(a)*np.interp(u, [-34, -15, 18, 49, 78, 102], [42, 31, 23, 27, 39, 56])
    sole = c.flat('#51818a', R.band('u', .23, .35, '#274b56', soft=.04))
    part('sole', [pt(34+(u-34)*k, v*k, y-3.5*smoothstep(73, 102, u)) for k, y in
                  [(.94, 966), (.99, 967), (1, 970), (1, 977), (.96, 980)]], sole, .44)

    # 脚踝上缘藏入原来的裤口，向下连续过渡到脚背和脚跟。
    skin = c.flat('#ffdfc6', shade=.28)
    b = np.arange(32)*np.pi/16
    rows = [(874, -16, 16, 13), (886, -18, 18, 14), (900, -20, 20, 15),
            (911, -23, 25, 17), (923, -25, 38, 18), (935, -27, 57, 20),
            (945, -28, 75, 23), (955, -28, 80, 24), (963, -26, 78, 23),
            (967, -21, 70, 20)]
    part('ankle', [pt((l+h)/2+(h-l)*np.cos(b)/2, w*np.sin(b), y)
                   for y, l, h, w in rows], skin, .4)

    # 趾侧留一层暖色暗部，压缩后仍能分清相邻脚趾。
    def toe_shadow(ctx, cur):
        side = smoothstep(.56, .97, np.abs(ctx.nrm[:, 0]))
        return (cur+(rgb('#cf8e73')-cur)*(.60*side[:, None])).astype(F32)

    toes = c.flat('#ffdfc6', toe_shadow, shade=.28)
    b = np.arange(14)*np.pi/7
    for j, (x, r, end) in enumerate([(-14.5, 6.8, 95), (-4.2, 5, 94), (4.3, 4.6, 91),
                                     (12.2, 4.1, 87), (19, 3.6, 82)]):
        part('toe%d'%j, [pt(53+t*(end-53), x*(.7+.3*t)+r*k*np.sin(b),
                             964-r+1.4*t+(r+1)*k*np.cos(b)) for t, k in
                         [(0, .85), (.45, 1), (.81, 1), (.94, .78), (.99, .44), (1, .15)]], toes, .29)

    # 两条宽带沿脚背向两侧落下，靠踝的一条与后跟带相接。
    strap = c.flat('#599398', R.band('v', .20, .31, '#386770', soft=.035))
    a = np.linspace(-np.pi/2, np.pi/2, 23)
    bands = [(35, 22, 943, 28, 24, .62), (68, 25, 968, 30, 16, .43)]
    for i, (d, w, y, h, sweep, slope) in enumerate(bands):
        path = pt(d-sweep*np.sin(a)**2, w*np.sin(a), y-h*np.cos(a))
        normals = pt(slope*np.cos(a), np.sin(a), -np.cos(a))-pt(0, 0, 0)
        if i == 0:
            # 同一条带子从鞋底上来，经脚背绕到另一侧，侧边不留断头。
            side = [(5, 20, 969), (7, 24, 958), (9, 23, 950)]
            path = np.vstack([[pt(u, -v, z) for u, v, z in side], path,
                              [pt(u, v, z) for u, v, z in reversed(side)]])
            normals = np.vstack([[(-co, sn, 0)]*3, normals, [(co, -sn, 0)]*3])
        F.strip('strap%d'%i, path.tolist(), 20, 5, strap, 'foot',
                out=normals.tolist(), n=30 if i == 0 else 24, sec=8, line=.36)
    a = np.linspace(-2.12, 2.12, 25)
    F.strip('heel_strap', pt(-26*np.cos(a), 20*np.sin(a), 921+8*np.sin(a)**2).tolist(),
            16, 5, c.flat('#437881'), 'foot',
            out=[(np.sin(t-turn), -np.cos(t-turn), 0) for t in a], n=26, sec=8, line=.32)


def build():
    c = Cast('swimmerF', tex=int(os.environ.get('ECHO_TEX', 2048)), side=534, cx=511)
    c.skin('#ffdfc6', '#e1a58c')
    c.body(chin=249, eye=185, hw=46, hd=1, sh=(597, -8, 304), el=(635, -8, 405),
           wr=(693, 27, 501), tip=(725, 45, 570), hip=(557, 562), knee=(571, 2, 724),
           ankle=(586, -14, 911), waist=430, crotch=571, nb=264, rarm=24, rleg=32, gait=.88)
    g = G(c)
    head(g)
    suit(g, True)
    leggings(g)
    skirt(g)
    clean(c, 'suit', 'sleeve', 'wrist', 'binding', 'stand_collar', 'leg', 'pelvis', 'skirt', 'ankle', 'toe')
    return g.done()

