# 高歌鹰：冠羽翻向后脑，金红围巾从颈后一圈绕到喙下
from kit import *
from mons._fly43 import *

GOLD, HONEY, CREAM, INK = '#ffd147', '#de8b31', '#fff1bc', '#693516'
RED, FIRE, FOOT = '#ef6c42', '#ff9a49', '#da995a'
MASK = [(0, .197), (.093, .227), (.176, .318), (.17, .462), (.135, .558),
        (.157, .62), (.145, .689), (.065, .697), (0, .685)]


def collar(m):
    cloth = Clay(k=.012)
    for z in (.558, .595):
        cloth.torus((0, -.104, z), .174, .038, axis=(0, -.27, 1), bone='head')
    cloth.ell((0, -.313, .526), (.054, .05, .055), bone='head', name='knot')
    # 用圆环自身的倾角量色带，围巾的折痕绕到背后
    sk = Skin(RED, band_layer(FIRE, (0, -.27, 1), [(-.045, -.023), (.007, .031)],
                              origin=(0, -.104, .578)),
              band_layer('#b94e2c', (0, -.27, 1), [(-.007, .005)], origin=(0, -.104, .578)),
              prim_color(cloth.prim_id('knot'), GOLD))
    m.add(cloth.build('collar', sk, tris=356, voxel=.007, face=False))
    tab = Puff([(-.023, -.023), (.026, -.01), (.046, .122), (.042, .158),
                (-.036, .16), (-.044, .142)], at=(.026, -.318, .512),
               dir=(.31, -.33, -1), face=(.25, -1, .19), thick=.044, rim=.009)
    m.add(tab.part('tab.L', Skin(RED, tab.fill(GOLD, [(-.07, .048), (0, .073, 1), (.07, .047),
                  (.07, .104), (0, .132, 1), (-.07, .104)]), tab.edge('#cb542e', .006)),
                   bone='head', tris=106), both=True)


def build():
    m = Mon('songhawk', gait='bird', habit='look', level_feet=True, energy=1.02,
            attack_style='lunge', ear_soft=.68, tail_wag=.66)
    m.bone('body', None, (0, 0, .18), (0, -.088, .56))
    m.bone('head', 'body', (0, -.088, .56), (0, -.154, .852))
    m.bone('leg.L', None, (.109, 0, .214), (.109, -.023, 0), both=True)
    m.bone('toe.L', 'leg.L', (.109, -.023, 0), (.109, -.15, 0), both=True)
    m.bone('tail1', 'body', (0, .21, .327), (.214, .524, .538))
    c = Clay(k=.036)
    c.bean([(.148, 0, 0, .048), (.347, .242, .265), (.403, .236, .25, -.014),
            (.54, .182, .198, -.073), (.627, .151, .146, -.119), (.795, 0, 0, -.136)],
           bones=['body', 'head'], name='torso')
    c.ell((0, -.146, .71), (.171, .166, .166), bone='head', name='head')
    c.ell((0, -.174, .635), (.173, .153, .095), bone='head', name='chin')
    c.ell((.115, .001, .207), (.08, .094, .098), bone='leg.L', both=True, k=.025, name='thigh.L')
    skin = Skin(GOLD, gradient(HONEY, axis=(0, 0, -1), lo=-.5, hi=-.12, alpha=.6),
                prim_color([c.prim_id('thigh.'+s) for s in 'LR'], GOLD),
                patch(CREAM, shape='front', c=(0, -.04, 0), poly=smooth_poly(MASK, sym=True),
                      prim=[c.prim_id(n) for n in ('torso', 'head', 'chin')]))
    body = m.add(c.build('body', skin, tris=1120, face=False))
    face(m, body, style='bead', at=(0, -.304, .718), size=(.069, .079), gap=.083,
         pupil=INK, iris=INK, rim=INK, cheek=None, mouth=None, skin_col=GOLD)
    eyes_paint(m, iris='#884621', pupil=INK, rim=INK, iris_r=.81, look=(-.18, -.016), cut=.35, slope=.54, line=.183)
    m.add(one_island(beak((0, -.312, .664), dir=(0, -1, -.15), length=.077, w=.055,
                          h=.042, hook=.29, lower=.82, gape=.135, col=FOOT, lower_col='#834623', tris=160), ang=50))
    collar(m)
    crown = Puff([(-.077, -.014), (-.11, .062), (-.065, .192, 1), (-.055, .089, 1),
                  (.021, .18), (.078, .253, 1), (.082, .156), (.05, .113, 1),
                  (.187, .151, 1), (.168, .071), (.123, .049, 1), (.178, .059, 1),
                  (.12, -.003), (.037, -.029)],
                 at=(0, -.16, .835), dir=(0, .57, 1), face=(.62, -1, .55), thick=.078, rim=.011)
    m.bone('ear.L', 'head', crown.at(0, 0), crown.at(.087, .167))
    m.add(crown.part('crest', Skin(GOLD, crown.edge(CREAM, .015),
                  *[crown.line(HONEY, pts, .009) for pts in [
                      [(-.042, .132), (-.057, .087), (-.064, .031)],
                      [(-.055, .016), (.014, .071), (.12, .127)],
                      [(-.039, .009), (.061, .034), (.143, .056)]]]), bone='ear.L', tris=316))
    w = Puff([(-.062, -.042), (.04, -.042), (.098, .034), (.116, .169),
              (.09, .337), (.054, .445, 1), (.023, .391, 1), (-.006, .472, 1),
              (-.06, .409), (-.087, .328, 1), (-.109, .362, 1), (-.133, .223), (-.118, .08)],
             at=(.207, -.112, .521), dir=(.19, 1, -.73), face=(1, -.14, .26),
             thick=.102, rim=.015, bend=-14, cup=-.045)
    bird_wing(m, w, Skin(GOLD, w.edge(HONEY, .014),
              *[w.line(RED, [(x, .018), (x-.016, .083), (x-.08, .145)], .015) for x in (.026, .1)],
              *[w.line('#aa552a', pts, .007) for pts in [
                  [(-.113, .176), (-.055, .266), (-.018, .272), (-.029, .202)],
                  [(-.023, .239), (.048, .273), (.052, .199)],
                  [(.041, .252), (.019, .341), (.022, .409)],
                  [(-.044, .255), (-.073, .307), (-.08, .34)]]]), tris=356)
    m.add(feather_fan((0, .199, .33), n=3, spread=36, length=.552, width=.069,
                      aim=(1.22, 1, 1.01), face=(1, -.61, .22), stagger=.013, shrink=.23,
                      thick=.047, rim=.01, name='tail', tris=90,
                      skin=lambda i, f, length: Skin(GOLD, f.edge(HONEY, .01),
                          f.along(CREAM, .6, .89), f.line('#b57027', [(0, .02), (0, .73*length)], .005))))
    m.add(bird_foot((.109, -.023, 0), size=.126, r=.018, leg_r=.023, knee=(.109, 0, .172),
                    toes=3, spread=34, yaw=12, back=True, col=FOOT, island=True,
                    bone='leg.L', toe_bone='toe.L', tris=160, name='foot.L'), both=True)

    def sweep(cw):
        if cw.name == 'attack':
            for f in range(1, cw.span+2):
                k = np.sin(np.pi*(f-1)/cw.span)**4
                add_turn(cw, 'wing.L', f, (0, 0, 1), -119*k)
                add_turn(cw, 'wing.R', f, (0, 0, 1), 119*k)
                add_turn(cw, 'head', f, (1, 0, 0), -21*k)

    tex_dense(m, {'foot*': .6, 'collar': .8, 'tail*': .66, 'crest': .76, 'tab*': .74, 'beak': .64})
    clip_tweak(m, sweep)
    # 飞和滑翔：翅膀从身侧转平张开，外节扇的时候慢半拍
    W = Wing(w.at(0, 0), w.at(0, w.len), np.asarray(w.at(-.1, .2)) - w.at(0, .2))
    B = np.array([0, 0, .18])

    def air(flap):
        fn = bird_air(W, flap=flap, hip=.214, height=.48, pitch=50, hover=.22, tail=-66, head=.66, tail_loc=(0, -.07, -.04))
        return lambda P, u: fn(P, u, B)
    return clips(m, {'fly': (22, True, air(True)), 'glide': (36, True, air(False))})
