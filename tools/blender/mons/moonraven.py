# 月夜鸦：蓬松的白冠，栗色面罩，两层雪羽在腕骨外展开
from kit import *

COAL, CHESTNUT, INK = '#303c43', '#886959', '#492119'
SNOW, GREY, EDGE = '#e2e2e4', '#aeb4c0', '#626877'
AIM, NORMAL = (.34, .92, -.61), (1, -.16, .22)
MASK = [(0, .491), (.119, .509), (.193, .567), (.206, .66),
        (.167, .757), (.104, .786), (.053, .763), (0, .743)]

# 按翅膀在绑定姿势里的长轴和羽面法线，求出展平的转动
def flight(cw):
    from kit.anim import _ClipWriter
    if cw.name == 'attack':
        for i in range(1, cw.span+2):
            beat = np.sin(np.pi*(i-1)/cw.span)**4
            for side, k in [('L', 1), ('R', -1)]:
                add_turn(cw, 'wing.'+side, i, (0, 0, 1), -95*k*beat)
        return
    if cw.name != 'happy':
        return
    # 本地动作随最后一个标准动作一起生成，使用工具箱原有的循环采样器
    for clip in ('fly', 'glide'):
        pose = _ClipWriter(cw.info, clip, 24 if clip == 'fly' else 30, loop=True)
        airborne(pose)
        pose.commit()


def airborne(fly):
    from mathutils import Matrix, Vector
    flap = fly.name == 'fly'
    x, y, z = (1, 0, 0), (0, 1, 0), (0, 0, 1)
    for side, k in [('L', 1), ('R', -1)]:
        d = Vector((k*AIM[0], *AIM[1:])).normalized()
        n = Vector((k*NORMAL[0], *NORMAL[1:]))
        cross = n.cross(d).normalized()
        matrix = Matrix((k*d, k*cross, d.cross(cross)))
        axis, angle = matrix.to_quaternion().to_axis_angle()
        for i in range(fly.span+1):
            phase = 2*np.pi*i/fly.span
            up = np.sin(phase) if flap else .036
            f = i+1
            pitch = np.radians(58 + (3 if flap else 1.2)*np.sin(phase-.55))
            fly.set(f, 'root', loc=(0, .19, .33 - (.035 if flap else .016)*np.cos(phase)))
            fly.set(f, 'body', rot=[(x, pitch)])
            fly.set(f, 'head', rot=[(x, -pitch*.94)])
            fly.set(f, 'tail1', rot=[(x, -1.32 + (.11 if flap else .032)*np.sin(phase-.92))])
            fly.set(f, 'leg.'+side, rot=[(x, .87)], loc=(0, .056, .039))
            fly.set(f, 'wing.'+side, rot=[(axis, angle), (z, k*(.085+.11*np.cos(phase) if flap else .13)),
                                         (y, -k*(.12+.83*up)), (x, -pitch)])
            fly.set(f, 'wing.tip'+side, rot=[(cross, -.39*np.sin(phase-.94) if flap else .043)])



def build():
    m = Mon('moonraven', gait='bird', habit='look', level_feet=True, energy=.89,
            attack_style='lunge', tail_wag=.57)
    m.bone('body', None, (0, 0, .185), (0, -.086, .517))
    m.bone('head', 'body', (0, -.086, .517), (0, -.14, .891))
    m.bone('leg.L', None, (.131, 0, .177), (.131, -.019, 0), both=True)
    m.bone('toe.L', 'leg.L', (.131, -.019, 0), (.131, -.159, 0), both=True)
    m.bone('tail1', 'body', (0, .228, .317), (.116, .542, .497))
    c = Clay(k=.05)
    c.bean([(.113, 0, 0), (.315, .296, .324), (.383, .295, .324),
            (.52, .259, .282, -.046), (.675, .218, .219, -.097), (.802, 0, 0, -.117)],
           bones=['body', 'head'], name='body')
    c.ell((0, -.136, .659), (.263, .253, .243), bone='head', name='head')
    c.ell((0, -.189, .592), (.26, .239, .157), bone='head', name='jowl')
    c.ell((.132, -.006, .175), (.088, .101, .08), bone='leg.L', k=.019, both=True, name='thigh.L')
    body = m.add(c.build('body', Skin(COAL,
                 gradient('#192931', axis=(0, 0, -1), lo=-.44, hi=-.12, alpha=.54),
                 patch(CHESTNUT, shape='front', c=(0, -.12, 0), poly=smooth_poly(MASK, sym=True)),
                 patch(CHESTNUT, shape='front', c=(0, -.1, .284), r=(.155, .139), prim=c.prim_id('body'))),
                 tris=1330, face=False))
    face(m, body, style='bead', at=(0, -.399, .666), size=(.084, .109), gap=.114,
         iris='#a9795e', pupil=INK, rim=INK, mouth=None, cheek=None, skin_col=CHESTNUT)
    m.add(one_island(beak((0, -.407, .604), dir=(0, -1, -.17), length=.087, w=.074, h=.053,
                          hook=.14, gape=.15, lower=.78, col='#a07a63', lower_col='#663927', tris=215)))
    crest = Puff([(-.182, -.02), (-.197, .066), (-.167, .085), (-.134, .057, 1),
                  (-.106, .125), (-.038, .141), (-.034, .108, 1), (.05, .147),
                  (.128, .125), (.112, .09, 1), (.182, .08), (.201, .034),
                  (.171, .018, 1), (.227, -.039), (.222, -.083), (.171, -.031),
                  (.099, -.045), (.064, -.017, 1), (-.022, -.054), (-.049, -.029, 1), (-.133, -.062)],
                 at=(0, -.246, .854), dir=(0, .65, 1), face=(.46, -1, .48),
                 thick=.135, rim=.019, cup=-.17)
    m.add(crest.part('crest', Skin(SNOW, crest.edge(GREY, .022), crest.line(EDGE, [(-.061, -.048), (-.043, -.004), (-.039, .018)], .007),
                  crest.line(EDGE, [(.066, -.021), (.069, .005), (.069, .017)], .007), crest.along('#fffdf8', .65, 1)),
                     bone='head', tris=447))
    w = Puff([(-.074, -.058), (.036, -.062), (.112, -.002), (.139, .121),
              (.129, .276), (.097, .32), (.064, .293, 1), (.042, .381), (.004, .403),
              (-.043, .327, 1), (-.082, .361), (-.128, .296), (-.152, .141)],
             at=(.256, -.128, .474), dir=AIM, face=NORMAL, thick=.104, rim=.016, bend=-11, size=1.068)
    lines = [[(.048, .182), (.074, .247), (.063, .301)], [(-.031, .18), (-.054, .279), (-.043, .338)]]
    bird_wing(m, w, Skin(GREY, w.edge(EDGE, .009), w.along(SNOW, .35, .81),
              *[w.line(EDGE, l, .008) for l in lines]), tris=380, wrist=.46)
    cap = Puff([(-.09, -.03), (-.013, -.069), (.089, -.052), (.133, .036), (.107, .171),
                (.06, .21), (.033, .164, 1), (.013, .24), (-.046, .229), (-.06, .189, 1),
                (-.095, .236), (-.137, .146)],
               at=(.293, -.14, .479), dir=AIM, face=NORMAL, thick=.087, rim=.014)
    m.add(cap.part('cover.L', Skin(SNOW, cap.edge(GREY, .014), cap.along('#fbfbfc', .69, 1)),
                   bone='wing.L', tris=230), both=True)
    m.add(feather_fan((0, .226, .329), n=3, spread=52, length=.413, width=.078,
                      aim=(.78, 1, .69), face=(.87, -.8, .28), stagger=.016, shrink=.24,
                      thick=.082, rim=.015, name='tail', tris=137,
                      skin=lambda i, f, length: Skin(GREY, f.along(SNOW, .25, .49), f.edge(GREY, .014))))
    m.add(bird_foot((.131, -.019, 0), size=.138, r=.021, leg_r=.024, knee=(.131, 0, .137),
                    toes=3, spread=31, yaw=10, back=True, col='#94939c', bone='leg.L', toe_bone='toe.L',
                    tris=185, island=True, name='foot.L'), both=True)
    tex_dense(m, {'foot*': .55, 'tail*': .63, 'crest': .79, 'cover*': .74})
    return clip_tweak(m, flight)