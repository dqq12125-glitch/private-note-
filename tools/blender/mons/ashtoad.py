# 灰烬蟾：窄额头、宽腮帮、往前伸的短嘴筒子；耳朵斜着朝外前方，侧面也看得见里面的粉色。
from kit import *
from mons._mon57 import rim_normals, ground, wrap_patch, toad_eye, lift, tuck, two_flat

RED, PEACH, INK, ASH = '#e84a24', '#ffc49b', '#4d211b', '#4c4646'
DEEP = '#b3301f'


def paws(m, spec, col, line, n=3, tris=200, fan=.50, toe=(.036, .046)):
    """脚掌和脚趾：spec = [(骨头, x, y, 朝外几度, (宽, 长, 高), 趾长)]；趾缝画深一点"""
    for bone, a, y, yaw, (rx, ry, rz), tl, *own in spec:
        nn, ff = own or (n, fan)
        t0 = np.radians(yaw)
        f = Clay(k=.014)
        f.ell((a, y, rz), (rx, ry, rz), rot=(0, 0, yaw), bone=bone)
        for j in range(nn):
            t = t0 + (j - (nn - 1) / 2) * ff
            l = tl * (1 if abs(j - (nn - 1) / 2) < 1 else .93)
            f.ell((a + l * np.sin(t), y - l * np.cos(t), rz * .80), (*toe, rz * .78), rot=(0, 0, np.degrees(t)), bone=bone, k=.010)

        def cleft(ctx, cur, a=a, y=y, t0=t0, tl=tl, ff=ff, nn=nn):
            dx, dy = np.abs(ctx.pos[:, 0]) - a, y - ctx.pos[:, 1]
            ang = np.abs(np.arctan2(dx, dy) - t0)
            mark = smoothstep(tl * .72, tl * .98, np.hypot(dx, dy)) * smoothstep(.075, .02, np.abs(ang - ff / 2) if nn % 2 else np.minimum(ang, np.abs(ang - ff)))
            return mix(cur, line, mark[:, None])
        p = f.build('paw.' + bone[4:], Skin(col, cleft), tris=tris if np.ndim(tris) == 0 else tris['f' not in bone[4:]], face=False, sym=False, voxel=.0075)
        p.v[:, 2] = np.maximum(0, p.v[:, 2])
        m.add(two_flat(p), both=True)


def chin_up(m, up=10.):
    # 视线朝正前；前扑时本来就会低头，避免二次下压。砸到地面前后两帧之间也会转动，给插值中的肩部留一点余量。
    def fn(cw):
        if cw.name == 'faint':
            for f in range(19, 28):
                rec = cw._slot('root', f)
                rec['l'] = tuple(np.array(rec['l']) + np.array(cw.info.local_vec('root', (0, 0, .0024 * np.sin(np.pi * (f - 18) / 10) ** 2))))
            cw._exact_bones.add('root')
            return
        for f in range(1, cw.span + 2):
            k = 1 - np.sin(np.pi * (f - 1) / cw.span) ** 2 if cw.name == 'attack' else 1
            add_turn(cw, 'head', f, (1, 0, 0), k * up)
    clip_tweak(m, fn)


def dots(c, side=(), top=(), front=()):
    """斑点落在真的曲面上：side = (前后, 高, 半径)，top = (左右, 前后, 半径)，front = (左右, 高, 半径)"""
    out = []
    for y, z, r in side:
        out.append((*c.surface((0, y, z), (1, 0, 0))[0], r))
    for x, y, r in top:
        out.append((*c.surface((x, y, 0), (0, 0, 1))[0], r))
    for x, z, r in front:
        out.append((*c.surface((x, 0, z), (0, -1, 0))[0], r))
    return out


def build():
    m = Mon('ashtoad', gait='quad', energy=.99, habit='look', ear_soft=.55, attack_style='lunge', fx=[ground])
    quad_rig(m, hip=(0, .24, .40), chest=(0, -.10, .47), top=(0, -.23, .91), legs=(.198, -.09, .35, .36))
    c = Clay(k=.05)
    c.ell((0, .188, .424), (.312, .385, .290), bone='body', name='rump')
    c.ell((0, -.095, .420), (.272, .205, .272), bone='spine2', name='chest')
    c.ell((0, -.210, .712), (.288, .255, .222), bone='head', k=.045, name='head')
    c.ell((0, -.285, .570), (.330, .215, .152), bone='head', k=.045, name='cheeks')
    c.ell((0, -.432, .592), (.186, .140, .116), bone='head', k=.05, name='muzzle')
    c.tube([(.180, -.08, .41), (.214, -.110, .25), (.196, -.125, .08)], r=[.122, .117, .102], bone='leg.fl', both=True, k=.035, crease=.25, name='leg.fl')
    c.ell((.226, .362, .270), (.137, .175, .182), bone='leg.bl', both=True, k=.042, crease=.34, name='leg.bl')
    c.tube([(.240, .40, .21), (.252, .455, .13), (.244, .445, .06)], r=[.108, .090, .080], bone='leg.bl', both=True, k=.026, name='heel.bl')
    P = c.prim_id
    # 每边四颗：一颗大的压在肩背上，三颗小的围在下面；背面看是一边一组
    body_dots = dots(c, side=[(.085, .550, .036), (.225, .520, .036)], top=[(.172, .175, .074)])
    p, _ = c.surface((.118, 0, .565), (0, 1, 0))
    body_dots.append((*p, .046))
    for deg, z, r in [(33, .455, .030), (52, .500, .021)]:                                    # 屁股上再两颗小的，正背后也看得见一组
        body_dots.append((*c.surface((0, .188, z), (np.sin(np.radians(deg)), np.cos(np.radians(deg)), 0))[0], r))
    fore = dots(c, front=[(-.070, .888, .050), (.090, .892, .029), (.032, .840, .029), (-.050, .812, .017)])
    # 桃色从嘴筒子一直绕到腮帮后面
    face_c = wrap_patch(PEACH, [P('head'), P('cheeks'), P('muzzle')], -.225,
                        [(0, .30), (60, .30), (88, .425), (102, .455), (113, .52), (114, .585), (104, .640), (84, .668), (62, .668), (44, .650), (31, .655), (17, .695), (0, .706)],
                        edge='#c9552f', edge_w=.004, under='#ff9a63')
    bib = patch(PEACH, shape='front', poly=smooth_poly([(0, .14), (.09, .15), (.128, .23), (.160, .31), (.170, .39), (.20, .47), (0, .52)], sym=True), c=(0, 0, 0),
                depth=.04, prim=[P('chest'), P('rump')], edge_col='#c9552f', edge_w=.004)
    tum = patch(PEACH, c=(0, .06, .10), r=(.165, .43, .155), prim=[P('chest'), P('rump')])
    sk = Skin(RED, gradient(DEEP, axis=(0, 0, -1), lo=-.40, hi=0, alpha=.50),
              spots(ASH, body_dots, stretch=(1, 1.18, 1)), spots(ASH, fore, both=False, stretch=(1.18, 1.2, .80)), face_c, bib, tum,
              lambda ctx, cur: mix(cur, '#ff9a63', (np.clip(-ctx.nrm[:, 2] * 1.5 + .10, 0, 1) * .8 * (cur[:, 1] > .6))[:, None]))
    body = m.add(c.build('body', sk, tris=2440, face=(0, -.42, .66, .28), face_w=1.0))
    paws(m, [('leg.fl', .196, -.145, 6, (.100, .108, .056), .096), ('leg.bl', .256, .380, 21, (.098, .108, .054), .096)], '#d8401f', '#8f2417')
    # 眼睛：眼珠几乎占满，外侧露一弯白
    at = (0, -.53, .728)
    face(m, body, style='bead', at=at, gap=.143, size=(.138, .158), pupil=INK, rim=INK, cheek=None, mouth=None, skin_col=RED, blink=False)
    m.add(face_lids(m, body, at, gap=.143, size=(.172, .196), line_col=INK, skin_col=RED, offset=.0135))
    eyes_paint(m, painter=toad_eye)
    lift(m, ('eye.L', 'eye.R'), .0062)
    # 鼻头是一颗真的小扣子；嘴照原画的 W 形
    y0 = c.surface((0, 0, .665), (0, -1, 0))[0][1]
    n = Clay(k=.012)
    n.ell((0, y0 + .004, .670), (.047, .026, .020), bone='head').ell((0, y0 + .002, .656), (.026, .024, .017), bone='head')

    def shine(ctx, cur):
        q = np.hypot((ctx.pos[:, 0] + .008) / .024, (ctx.pos[:, 2] - .679) / .006)
        return mix(cur, '#d9a08a', (1 - smoothstep(.75, 1.15, q))[:, None])
    m.add(two_flat(n.build('nose', Skin('#8d4a39', shine), tris=130, face=False, voxel=.005), axis=(0, -1, .2)))
    mo = face_draw(body, (0, -.55, .602), [(q[0], [(x * 1.12, z * 1.04) for x, z in q[1]], *q[2:]) for q in [
        ('fill', [(-.066, -.026), (-.03, -.012), (0, .010), (.03, -.012), (.066, -.026), (.050, -.066), (.022, -.092), (-.022, -.092), (-.050, -.066)], INK),
        ('fill', [(-.054, -.030), (0, -.004), (.054, -.030), (.040, -.062), (.018, -.082), (-.018, -.082), (-.040, -.062)], '#7a2620'),
        ('fill', [(-.040, -.060), (-.018, -.048), (.018, -.048), (.040, -.060), (.018, -.081), (-.018, -.081)], '#ff9a90'),
        ('line', [(-.138, .024), (-.122, -.008), (-.092, -.028), (-.055, -.030), (-.022, -.012), (0, .014), (.022, -.012), (.055, -.030), (.092, -.028), (.122, -.008), (.138, .024)], .011, INK),
        ('line', [(0, .012), (0, .048)], .009, INK),
        *[('line', [(s * .126, .030), (s * .142, .026), (s * .154, .010)], .009, INK) for s in (-1, 1)]]], n=10, offset=.005)
    mo.glow = .25
    m.add(mo)
    # 耳朵：厚圆片，正面挖一个浅窝，朝外前方
    e = Clay(k=.012)
    ec, th = np.array((.268, -.090, .860)), 24
    d = np.array((np.sin(np.radians(th)), -np.cos(np.radians(th)), .06))
    e.ell(ec, (.098, .050, .108), rot=(0, 10, th), bone='ear.L')
    e.ell(ec - (.012, 0, .075), (.060, .046, .060), rot=(0, 0, th), bone='ear.L', k=.03)
    e.ell(ec + d * .058 - (0, 0, .004), (.066, .040, .081), rot=(0, 10, th), op='sub', k=.012, name='cup')

    def pink(ctx, cur):
        q = ctx.pos - ec
        u, w = q @ np.array((np.cos(np.radians(th)), np.sin(np.radians(th)), 0)), q[:, 2] + .004
        r = np.hypot((u + .006) / .062, w / .077)
        f = smoothstep(0, .012, q @ d)
        cur = mix(cur, INK, (smoothstep(1.13, 1.08, r) * f)[:, None])
        cur = mix(cur, '#f58f84', (smoothstep(1.0, .95, r) * f)[:, None])
        return mix(cur, '#d96c64', (smoothstep(1.0, .95, r) * f * smoothstep(.012, .030, w - u * .8))[:, None])
    m.bone('ear.L', 'head', tuple(ec - (.03, 0, .09)), tuple(ec + (.02, 0, .10)), both=True)
    m.add(two_flat(e.build('ear.L', Skin(RED, pink), tris=250, face=False, sym=False, voxel=.008), axis=d), both=True)
    chin_up(m, 9)
    tuck(m, ('eye.L', 'eye.R'))
    tuck(m, (mo.name,), .007)
    return rim_normals(m)
