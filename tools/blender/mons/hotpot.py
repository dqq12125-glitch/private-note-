# 火锅怪：正冒热气的小红锅。锅身、米色厚锅沿、拱盖、金钮、两只环耳，短手短脚是奶油色的小肉垫
from kit import *
from kit.parts import _tube_mesh, _wrap_part
from mons._swim44 import X, Y, Z, clips
from mons._mon66 import seat_face, steer
from mons.springdeer import feet

RED, DEEP, PINK = '#d8473a', '#b0302a', '#ef8d7a'
CREAM, CREAMD, LIGHT = '#fbc98d', '#e2a068', '#ffe6c2'
GOLD, GOLDD, INK = '#fbbd37', '#c98a22', '#5c1e16'
STEAM, STEAMD = '#fbeede', '#e3c2ac'


def tube(name, pts, r, skin, bone, segs=9, samples=18, cap=.8, line=1.):
    V, F, UV = _tube_mesh(np.asarray(pts, float), np.asarray(r, float), segs=segs, samples=samples, round_cap=cap)
    return _wrap_part(name, V, F, UV, skin, bone=bone, line=line)


def gloss(cx, cz, rx, rz, col, front=True, ylim=0.):
    """正面的一道反光：在 (x, z) 上画椭圆，只画前半边"""
    def layer(ctx, cur):
        x, y, z = ctx.pos.T
        d = np.hypot((x - cx) / rx, (z - cz) / rz) - 1
        k = smoothstep(.12, -.12, d) * (y < ylim)
        return mix(cur, col, k[:, None])
    return layer


def move(m):
    def lid(cw):
        # 盖子烫得坐不住：一下一下往上顶
        hop = {'idle': (.014, 3), 'walk': (.016, 2), 'run': (.024, 2), 'cast': (.042, 4), 'happy': (.05, 2), 'attack': (.03, 1)}
        limit(cw, 'head', total=9)
        if cw.name in hop:
            a, n = hop[cw.name]
            for f in range(1, cw.span + 2):
                h = a * abs(np.sin(np.pi * n * (f - 1) / cw.span)) ** 3
                rec = cw._slot('head', f)
                rec['l'] = tuple(np.add(rec['l'], cw.info.local_vec('head', (0, 0, h))))
            for f in range(1, cw.span + 2):
                t = (f - 1) / cw.span
                add_turn(cw, 'prop.steam', f, Y, 7 * np.sin(2 * np.pi * (2 if cw.name != 'cast' else 4) * t))
        # 手只在环耳前面、下面活动：往前伸着使劲，不往上举（举高了会穿进环耳和锅壁）
        for k, s in (('L', 1), ('R', -1)):
            b = 'arm.' + k
            if cw.name == 'cast':
                steer(cw, b, [(0, (0, 0, 0)), (.33, (20, s * 9, 0)), (.52, (-54, -s * 4, 0)), (.62, (-40, -s * 9, 0)),
                              (.72, (-52, -s * 4, 0)), (1, (0, 0, 0))])
            elif cw.name == 'happy':
                a, c = (-50, -14) if s > 0 else (-14, -50)
                steer(cw, b, [(0, (0, 0, 0)), (.16, (14, 0, 0)), (.36, (a, -s * 8, 0)), (.56, (c, -s * 8, 0)),
                              (.76, (a, -s * 6, 0)), (1, (0, 0, 0))])
            else:
                limit(cw, b, total=40)
        feet(cw)

    def swim(p, u):
        t = 2 * math.pi * u
        p('root', (Y, 6 * math.sin(t)), (X, 4 + 2.5 * math.sin(2 * t)))
        p('head', (Y, -5 * math.sin(t - .7)), loc=(0, 0, .02 * abs(math.sin(2 * t)) ** 2))
        p('prop.steam', (Y, 10 * math.sin(t - 1.2)))
        for k, s in (('L', 1), ('R', -1)):
            p('leg.' + k, (X, 42 * s * math.sin(2 * t)))
            p('arm.' + k, (X, 34 * s * math.sin(t)), (Y, -s * (26 + 16 * math.cos(t))))
    return clips(m, {'swim': (36, True, 12, swim, lambda u: .025 + .016 * math.sin(2 * math.pi * u))}, fix=lid)


from mons._mon34 import limit, thin_decals


def build():
    m = Mon('hotpot', gait='biped', energy=.95, heaviness=1.05, habit='look', attack_style='lunge')
    m.bone('body', None, (0, 0, .13), (0, 0, .6))
    m.bone('head', 'body', (0, 0, .64), (0, 0, .97))
    m.bone('arm.L', 'body', (.405, -.02, .37), (.505, -.06, .2), both=True)
    m.bone('leg.L', None, (.165, -.02, .15), (.17, -.05, 0), both=True)
    m.bone('prop.steam', 'head', (.235, -.13, .80), (.30, -.13, 1.1))

    # 锅身
    skin = Skin(RED,
                gradient(DEEP, axis=(0, 0, -1), lo=-.22, hi=-.10, alpha=.8),
                band_layer(DEEP, (0, 0, 1), [(.538, .572)]),
                gloss(-.362, .32, .012, .12, PINK))
    body = m.add(lathe_part('body', skin, [(.082, 0), (.085, .15), (.11, .26), (.165, .35), (.255, .408), (.36, .43),
                                           (.46, .430), (.58, .422), (.61, .40)], segs=28, bone='body', n_rows=14))
    # 米色锅沿：厚度照原画，占整只的一成一
    def grain(ctx, cur):
        x, y, z = ctx.pos.T
        n = np.sin(x * 171 + z * 53) * np.sin(y * 149 - z * 87) * np.sin((x + y) * 113 + z * 191)
        return mix(cur, CREAMD, (smoothstep(.62, .8, n) * .55)[:, None])
    m.add(lathe_part('rim', Skin(CREAM, grain, gradient(CREAMD, axis=(0, 0, -1), lo=-.612, hi=-.568),
                                 band_layer(LIGHT, (0, 0, 1), [(.672, .698)])),
                     [(.565, .39), (.567, .44), (.581, .465), (.610, .474), (.662, .470), (.692, .456), (.708, .43),
                      (.700, .398), (.66, .386), (.62, .382)], segs=28, bone='body'))
    # 盖子（跟 head 走，好一下一下跳）
    hole = spots(INK, [(.235, -.13, .815, .046)], both=False)
    lid = m.add(lathe_part('lid', Skin(RED, gradient(DEEP, axis=(0, 0, -1), lo=-.71, hi=-.665, alpha=.9),
                                       gloss(-.17, .825, .085, .024, PINK), gloss(-.272, .772, .022, .014, PINK), hole),
                           [(.625, .375), (.70, .372), (.755, .35), (.81, .30), (.853, .225), (.882, .13), (.893, 0)],
                           segs=28, bone='head', n_rows=10))
    # 金钮
    m.add(lathe_part('knob', Skin(GOLD, band_layer(GOLDD, (0, 0, 1), [(.930, .955)]),
                                  gloss(-.035, 1.014, .05, .011, '#fff0b0', ylim=.02)),
                     [(.868, .082), (.900, .066), (.940, .068), (.960, .098), (.982, .115), (1.012, .112), (1.034, .082),
                      (1.046, 0)], segs=20, bone='head'))
    # 两只环耳：横着的圆环，弯在锅身两侧
    h = tube('handle.L', [(.388, -.138, .502), (.470, -.128, .497), (.518, -.045, .493), (.518, .055, .493),
                          (.468, .133, .497), (.386, .138, .502)], [.040, .049, .054, .054, .049, .040],
             Skin(RED, gradient(DEEP, axis=(0, 0, -1), lo=-.482, hi=-.445), gloss(.50, .532, .055, .011, PINK)), 'body',
             segs=9, samples=18, cap=.5)
    m.add(h, both=True)
    # 手
    c = Clay(k=.02)
    c.tube([(.385, -.035, .375), (.452, -.06, .305), (.478, -.072, .235)], r=[.042, .06, .056], bone='arm.L', name='arm')
    m.add(c.build('arm.L', Skin(CREAM, gradient(CREAMD, axis=(0, 0, -1), lo=-.25, hi=-.20)), tris=220, voxel=.008,
                  face=False, sym=False), both=True)
    # 脚
    c = Clay(k=.02)
    c.tube([(.162, -.02, .15), (.17, -.045, .068)], r=[.07, .074], bone='leg.L', name='shin')
    c.ell((.172, -.062, .055), (.083, .098, .055), bone='leg.L', name='foot')
    m.add(c.build('leg.L', Skin(CREAM, gradient(CREAMD, axis=(0, 0, -1), lo=-.07, hi=-.03)), tris=240, voxel=.008,
                  face=False, sym=False), both=True)
    # 热气：一大一小两个卷
    y = -.13
    big = [(.236, .80), (.245, .885), (.29, .945), (.35, .985), (.39, 1.045), (.38, 1.11), (.33, 1.145), (.27, 1.13),
           (.243, 1.085), (.256, 1.035), (.30, 1.02), (.327, 1.047), (.32, 1.077), (.295, 1.082)]
    small = [(.282, .850), (.314, .884), (.352, .902), (.400, .894), (.440, .912), (.450, .950), (.424, .976),
             (.392, .962), (.396, .934)]
    big, small = ([(x, .80 + (z - .80) * 1.09) for x, z in q] for q in (big, small))    # 热气照原画再往上冒一点
    sk = Skin(STEAM, gradient(STEAMD, axis=(0, 0, -1), lo=-.93, hi=-.80, alpha=.7), shade=.25)
    s1 = tube('steam', [(x, y - (x - .236) * .7, z) for x, z in big], [.009, .019, .028, .035, .040, .044, .046, .043, .037, .031, .025,
                                                     .020, .017, .013], sk, 'prop.steam', segs=7, samples=30, line=.75)
    s2 = tube('steam2', [(x, y + .004 - (x - .236) * .7, z) for x, z in small], [.007, .014, .021, .026, .027, .025, .021, .016, .011],
              sk, 'prop.steam', segs=7, samples=18, line=.75)
    s1.loose = s2.loose = True
    m.add([s1, s2])

    face(m, body, style='bead', at=(0, -.43, .416), size=(.090, .096), gap=.135, iris='#7c2b20', pupil='#5a1a14',
         rim=INK, mouth=None, cheek=None, skin_col=RED, bone='body')
    # 缝线嘴
    arc = [(-.088, .010), (-.06, -.008), (-.03, -.018), (0, -.021), (.03, -.018), (.06, -.008), (.088, .010)]
    st = [('line', arc, .0105, INK)]
    for x, z in [(-.047, -.012), (-.006, -.021), (.04, -.015)]:
        st.append(('line', [(x - .003, z + .019), (x + .003, z - .019)], .0055, INK))
    st += [('line', [(-.094, -.002), (-.080, .021)], .006, INK), ('line', [(.080, .021), (.094, -.002)], .006, INK)]
    m.add(face_draw(body, (0, -.45, .342), st, bone='body'))
    thin_decals(m)
    seat_face(m, body)
    tex_dense(m, {'arm*': .7, 'leg*': .7, 'steam*': .6, 'rim': .9})
    return move(m)
