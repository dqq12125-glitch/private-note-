# 鼓鼓掌：圆耳、双弧笑脸，两只前掌向内扣住
from kit import *

FUR, MILK, INK, PAD = '#9c6d5e', '#ded1cc', '#60341c', '#ff884f'
MASK = [(0, .187), (.109, .21), (.174, .31), (.158, .486), (.115, .56),
        (.194, .619), (.218, .7), (.163, .736, 1), (.155, .819), (.107, .852),
        (.058, .825), (.044, .746, 1), (0, .755)]


def build():
    m = Mon('drumpaw', gait='biped', habit='look', energy=1.06, ear_soft=.69,
            plant=True, arms_wide=True, attack_style='lunge')
    m.bone('body', None, (0, 0, .138), (0, -.025, .559))
    m.bone('head', 'body', (0, -.025, .559), (0, -.057, .954))
    m.bone('leg.L', None, (.137, 0, .208), (.148, -.029, 0), both=True)
    m.bone('arm.L', 'body', (.168, -.042, .521), (.110, -.292, .41), both=True)
    m.bone('tail1', 'body', (.095, .18, .268), (.150, .27, .278))      # 圆尾巴偏在它自己的左胯后面，原画那个角度露出来

    c = Clay(k=.046)
    c.bean([(.11, 0, 0), (.309, .246, .224), (.371, .237, .223),
            (.531, .207, .172), (.671, 0, 0)], bone='body', name='body')
    c.ell((0, -.049, .751), (.257, .226, .229), bone='head', name='head')
    c.ell((0, -.114, .676), (.251, .186, .145), bone='head', name='chin')
    c.ell((0, -.259, .684), (.126, .063, .085), bone='head', name='snout')
    c.tube([(.134, 0, .229), (.151, 0, .15), (.144, -.007, .069)],
           r=[.111, .099, .075], samples=9, bone='leg.L', both=True, name='leg.L', k=.034)
    pr = (.09, .116, .058)
    pc = (.15, -.043, .056)
    c.ell(pc, pr, bone='leg.L', k=.021, both=True, name='paw.L')
    c.ell((.142, .238, .275), (.070, .072, .066), bone='tail1', k=.017, name='tail')
    skin = Skin(FUR, patch(MILK, shape='front', c=(0, 0, 0), depth=.02,
                           poly=smooth_poly(MASK, sym=True)),
                strokes(INK, paw_toes(pc, pr, h=.77, spread=.64), w=.006),
                strokes(INK, [[(.222, -.14, .315), (.205, -.15, .272), (.186, -.16, .238)]], w=.0048, depth=.09))      # 胯边那道短褶
    body = m.add(c.build('body', skin, tris=2220, face=False))
    face(m, body, style='bead', at=(0, -.265, .763), size=(.059, .092), gap=.101,
         iris='#965a31', pupil=INK, rim=INK, mouth=None, cheek=None, skin_col=MILK)
    m.add(face_draw(body, (0, -.334, .657), [
        ('line', [(-.064, .01), (-.053, -.009), (-.025, -.016), (0, -.003),
                  (.033, -.017), (.07, -.011), (.093, .013)], .011, INK),
        ('line', [(.085, .017), (.096, .015), (.104, .006)], .008, INK)]))
    nose = Clay(k=.014)
    nose.ell((0, -.324, .711), (.043, .026, .024), bone='head')
    nose.ell((0, -.324, .699), (.028, .024, .019), bone='head')
    m.add(nose.build('nose', Skin('#784934', patch('#d3a78c', shape='front', c=(-.006, -.35, .72),
                     r=(.02, .004), depth=.05)), tris=134, voxel=.004, face=False))
    m.parts[-1].line = 0
    ear = Puff([(-.059, -.014), (-.075, .043), (-.055, .097), (-.003, .12),
                (.052, .098), (.075, .046), (.06, -.013), (0, -.031)],
               at=(.183, -.039, .882), dir=(.52, .04, 1), face=(.27, -1, .048),
               thick=.093, rim=.017, cup=.13)
    m.bone('ear.L', 'head', ear.at(0, 0), ear.at(0, .107), both=True)
    inside = [(0, -.004), (.038, .03), (.029, .068), (0, .08), (-.034, .062), (-.038, .02)]
    m.add(ear.part('ear.L', Skin(FUR, ear.fill(INK, inside, sides='front'),
          ear.fill(PAD, [(x*.79, y*.78+.006) for x, y in inside], sides='front')),
          bone='ear.L', tris=230), both=True)

    def fingers(hand):
        for i, (x, y, z) in enumerate([(.051, -.289, .406), (.092, -.312, .38), (.136, -.312, .375)]):
            hand.ell((x, y, z), (.033, .03, .03), k=.013, bone='arm.L', name=f'toe{i}')
    arm = Skin(FUR, patch(PAD, c=(.092, -.303, .363), r=(.081, .08, .036)),
               strokes(INK, [[(.071, -.343, .374), (.076, -.345, .406), (.098, -.345, .429)],
                             [(.119, -.345, .356), (.12, -.345, .381), (.144, -.345, .401)],
                             [(.176, -.17, .552), (.166, -.18, .530), (.164, -.19, .508)]],
                       both=False, w=.0066, depth=.08))
    m.add(limb(body, [(.155, -.046, .512), (.205, -.12, .470), (.209, -.204, .408),
                      (.156, -.265, .416), (.096, -.283, .422)], r=[.086, .089, .082, .070, .064],
               skin=arm, more=fingers, voxel=.009, tris=547), both=True)

    # 走和跑：手只轻轻摆，摆下去的时候往外张一点，爪子和橙掌垫一直露在肚皮前面
    def swing(cw):
        if cw.name not in ('walk', 'run'):
            return
        from mathutils import Quaternion
        keep = {'walk': .40, 'run': .30}[cw.name]
        for name, side in (('arm.L', 1), ('arm.R', -1)):
            for f, rec in cw._data.get(name, {}).items():
                rec['q'] = tuple(Quaternion((1, 0, 0, 0)).slerp(Quaternion(rec['q']), keep))
                add_turn(cw, name, f, (0, 0, 1), side * 9)
                add_turn(cw, name, f, (1, 0, 0), -6)
    clip_tweak(m, swing)

    # 放招时头别仰得太狠，脸一直看得见
    def nod(cw):
        if cw.name == 'cast':
            from mathutils import Quaternion
            for f, rec in cw._data.get('head', {}).items():
                rec['q'] = tuple(Quaternion((1, 0, 0, 0)).slerp(Quaternion(rec['q']), .5))
    clip_tweak(m, nod)

    # 两肘先打开，前扑时两掌同时向中间拍，脚不离开原来的落点
    def clap(cw):
        if cw.name != 'attack':
            return
        for f in range(1, cw.span + 2):
            t = (f - 1) / cw.span
            wind = np.sin(np.pi * min(1, t / .54)) ** 2
            beat = np.sin(np.pi * np.clip((t-.35) / .42, 0, 1)) ** 2
            add_turn(cw, 'head', f, (1, 0, 0), -19 * beat)
            for side, name in [(1, 'arm.L'), (-1, 'arm.R')]:
                cw.set(f, name, rot=[((1, 0, 0), np.radians(-7*wind-10*beat)),
                                     ((0, 0, 1), np.radians(side*(41*wind-4*beat)))])
    return clip_tweak(m, clap)
