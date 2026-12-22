# 滑冰舞者，沿用雪球球的冰蓝、白脸斑和笑弧。冰晶向后错开，围巾绕颈一周
from kit import *
from kit.face import VectorCanvas

ICE, SNOW, BLUE, INK = '#c4e9fc', '#fcfaff', '#59c3ee', '#18455b'
MASK = [(0, .473), (.106, .5), (.166, .55), (.175, .594), (.152, .62),
        (.145, .68), (.116, .719), (.069, .719), (.04, .692), (.035, .641, 1), (0,.65)]


def gaze(side, size):
    # 眉尾收到眨眼的眼皮以内，保留斜切上沿与圆形下眼缘
    cv = VectorCanvas(size, size, aa=4)
    slope = side*.29
    eye = cv.sub(cv.sd_ellipse(0,-.065,.68,.795), -cv.sd_halfplane(0,.315,-slope,1), k=.029)
    cv.fill(eye,INK)
    cv.push_clip(eye)
    cv.fill(cv.sd_ellipse(0,-.56,.42,.215),'#386d87')
    cv.fill(cv.sd_ellipse(-.141,.087,.201,.143),'#ffffff')
    cv.fill(cv.sd_ellipse(.238,-.16,.088,.064),'#ffffff')
    cv.pop_clip()
    cv.stroke_curve([(-.702,.315-.702*slope),(0,.315),(.702,.315+.702*slope)],
                    INK,w0=.171,w1=.171,taper=.33,samples=16)
    return cv.render()


def scarf(m):
    def stripes(ctx, col):
        x, y, z = ctx.pos.T
        a = np.arctan2(x, -.03-y)
        band = aa_mask(np.sin(13*a), .15)[:, None]
        p = col + band*(rgb('#a6ecfa')-col)
        rim = aa_mask(z-.417-.009*np.sin(3*a), .003)[:, None]
        return p*(1-.48*rim)+rgb('#3177aa')*.48*rim

    m.add(lathe_part('scarf', Skin(BLUE, stripes),
                     [(.415, 0), (.4, .16), (.41, .181), (.428, .185),
                      (.447, .18), (.468, .183), (.489, .168), (.49, 0)],
                     c=(0,-.03), segs=28))
    flap = Puff([(-.029, -.03), (.031,-.027), (.037,.03), (.043,.149),
                 (.03,.161), (-.034,.161), (-.043,.14), (-.037,.024)],
                at=(.107,-.187,.472), dir=(.196,-.24,-1), face=(.43,-1,.06),
                thick=.048, rim=.009, bend=6)
    m.add(flap.part('fringe', Skin(BLUE, band_layer('#a6ecfa', (0,0,1),
                    [(.344,.383),(.417,.452)]), flap.edge('#3789bc', .006)), bone='body', tris=226))


def build():
    m = Mon('iceskater', gait='biped', habit='look', attack_style='swipe', arms_wide=True,
            energy=1.05, tail_wag=1.05, plant=True)
    m.bone('body', None, (0, 0, .154), (0, -.024, .461))
    m.bone('head', 'body', (0, -.024, .461), (0, -.052, .797))
    m.bone('arm.L', 'body', (.134, -.013, .412), (.236, -.072, .252), both=True)
    m.bone('leg.L', None, (.109, .002, .215), (.135, -.025, 0), both=True)
    m.bone('tail1', 'body', (0, .126, .177), (.249, .251, .245))
    c = Clay(k=.04)
    c.ell((0,0,.279), (.216,.198,.204), bone='body', name='belly')
    c.ell((0,-.044,.642), (.208,.186,.183), bone='head', name='head')
    c.ell((0,-.103,.578), (.202,.164,.114), bone='head', name='chin')
    c.tube([(.113,0,.196),(.139,.001,.118),(.132,-.012,.049)],
           r=[.081,.079,.061], bone='leg.L', name='leg.L', both=True, k=.023)
    c.ell((.139,-.046,.032), (.066,.088,.032), bone='leg.L', both=True, name='foot.L', k=.019)
    skin = Skin(ICE,
                patch(SNOW, shape='front', c=(0,0,0), poly=smooth_poly(MASK, sym=True),
                      depth=.01, prim=[c.prim_id('chin'), c.prim_id('head')]),
                patch(SNOW, c=(0,-.186,.297), r=(.153,.153,.169), prim=c.prim_id('belly')),
                star(BLUE, (0,-.192,.276), size=.086, inner=.54, depth=.095))
    body = m.add(c.build('body', skin, tris=2260, face=False))
    face(m, body, at=(0,-.229,.648), size=(.054,.077), gap=.092,
         style='bead', iris='#30637d', pupil=INK, rim=INK, mouth=None, cheek=None, skin_col=SNOW)
    eyes_paint(m,painter=gaze)
    m.add(face_draw(body, (0,-.263,.578), [
        ('line', [(-.086,.008),(-.056,-.009),(-.009,-.016),(.041,-.011),(.081,.011)], .009, INK),
        ('line', [(.073,.016),(.081,.012),(.085,.004)], .008, INK),
        ('line', [(-.028,.043),(-.021,.037)], .008, INK),
        ('line', [(.019,.037),(.027,.043)], .008, INK)]))
    def thumb(c):
        c.ell((.19,-.123,.249), (.028,.031,.025), bone='arm.L', k=.009)
    m.add(limb(body, [(.121,0,.406),(.19,-.023,.352),(.233,-.063,.293),(.24,-.086,.256)],
               r=[.059,.064,.063,.051], more=thumb, skin=Skin(ICE), tris=345), both=True)
    m.add(limb(body, [(0,.139,.178),(.124,.224,.171),(.23,.234,.206),(.282,.256,.257)],
               r=[.07,.06,.043,.012], skin=Skin(ICE), bone='tail1', name='tail', tris=240))
    scarf(m)
    for i,(p,axis,h,r) in enumerate([((-.025,-.164,.745),(.37,.21,1),.284,.212),
                    ((-.119,-.04,.76),(-.12,.1,1),.16,.29),
                    ((.127,-.084,.761),(.5,.13,1),.17,.281),
                    ((0,.092,.768),(.37,.46,1),.129,.357)]):
        m.add(point_gem(p, axis, size=h, r=r, top=.65, sides=5, bury=.21, roll=48+i*14,
                        skin=Skin('#63c3ef',facet_tone(hi='#a5e9ff',lo='#3287b6'),
                                  band_layer('#d3faff',(-.76,.16,1),[(.49,.512),(.548,.557),(.611,.643),(.663,.669)])), bone='head', name=f'ice{i}'))
    # 挺胸滑出，后摆的脚外撇，支撑脚保持正直
    def glide_step(cw):
        if cw.name in ('walk', 'run'):
            for f in range(1,cw.span+2):
                t = 2*np.pi*(f-1)/cw.span
                add_turn(cw,'body',f,(0,0,1),7*np.sin(t))
                for s,k in [(1,'L'),(-1,'R')]:
                    push = max(0, s*np.cos(t))
                    add_turn(cw,'leg.'+k,f,(0,0,1),s*19*push)
                    add_turn(cw,'arm.'+k,f,(0,1,0),-s*23*push)
    return clip_tweak(m,glide_step)
