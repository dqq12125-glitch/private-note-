# 雪兔兔和冰原兔共用鼓腮、长脚掌、云团尾和耳根，进化后肩背抬高
from kit import *

FROST, WHITE, INK = '#d6effc', '#fffefd', '#627c97'


def rabbit(ice=False):
    fur, line = ('#8bcef6', '#335477') if ice else (FROST, INK)
    m = Mon('icehare' if ice else 'snowbun', gait='quad', energy=1.08, ear_soft=.67 if ice else .94,
            habit='ear_flick', attack_style='lunge', tail_wag=.48)
    z, h, y = (.622, .344, -.292) if ice else (.596, .311, -.255)
    x = .154 if ice else .132
    quad_rig(m, hip=(0, .17, h), chest=(0, -.149, h+.031), neck=(0, y+.043, z-.139),
             top=(0, y, z+.171), legs=(x, -.18, .211, h),
             tail=[(0, .333, h+.065), (.039, .48, h+.151)])
    c = Clay(k=.049)
    c.tube([(0, .196, h), (0, .039, h), (0, -.15, h+.007)],
           r=[.21, .19, .186] if ice else [.179, .166, .166],
           bones=['body', 'spine2'], name='trunk')
    c.ell((0, -.037, h-.057), (.186 if ice else .158, .289, .152 if ice else .13),
          bones=['body', 'spine2'], name='belly')
    c.tube([(0, -.17, h+.021), (0, y+.037, z-.107)], r=[.174, .142], bone='neck', name='neck')
    c.ell((0, y, z), (.201 if ice else .219, .19, .194), bone='head', name='head')
    c.ell((0, y-.058, z-.055), (.208 if ice else .228, .164, .125), bone='head', name='cheek')
    c.ell((x, .215, h-.034), (.112 if ice else .092, .139, .154),
          bone='leg.bl', both=True, k=.021, crease=.42, name='thigh.L')
    paw = (.078, .104, .056) if ice else (.061, .086, .05)
    pf = leg(c, (x, -.166, h+.012), (x, -.2, 0), knee=(x+.009, -.15, .14),
             r=(.096 if ice else .077, paw[0]*.83), paw=paw, bone='leg.fl')
    pb = leg(c, (x, .217, h-.046), (x, .246, 0), knee=(x, .302, .142),
             r=(.097 if ice else .075, paw[0]*.8), paw=paw, bone='leg.bl')
    chest = [c.prim_id(k) for k in ('belly','trunk','neck')]
    head = [c.prim_id(k) for k in ('head','cheek')]
    paws = [c.prim_id('paw.'+s) for s in ('fl','fr','bl','br')]
    mask = '#63b6e7' if ice else '#a3afe2'
    bib = '#dbf4ff' if ice else WHITE
    layers = [patch(bib, c=(0, -.109, h-.148), r=(.16, .43, .326 if ice else .241), prim=chest),
              patch(bib, shape='front', c=(0, y, z), r=(.153 if ice else .207, .086),
                    poly=smooth_poly([(0,-.146),(.155,-.117),(.17 if ice else .213,-.049),(.142,-.019),
                                      (.067,-.012),(0,.012)],sym=True), prim=head)]
    if ice:
        layers += [patch(mask, shape='front', c=(0,y,z), prim=head, edge_col='#498fbf', edge_w=.007,
                         poly=smooth_poly([(0,.028),(.092,-.022),(.155,.003),(.178,.119,1),
                                           (.114,.117),(.047,.093),(0,.072)],sym=True)),
                   star('#68cef8',(0,-.332,.322),size=.091,edge_col='#498fbe',edge_w=.008,prim=chest)]
    else:
        layers += [spots(mask, [(.108,y-.165,z+.023,.081)],stretch=(1,1.53,.99),prim=head)]
    skin = Skin(fur, *layers, strokes(line, paw_toes(pf,paw)+paw_toes(pb,paw), w=.008, prim=paws))
    body = m.add(c.build('body', skin, tris=2120 if ice else 2470, face=False))
    face(m,body,style='bead',at=(0,y-.172,z+(.024 if ice else .022)),gap=.091 if ice else .102,
         size=(.084,.084) if ice else (.05,.078), iris='#c5edf8',pupil=line,rim=line,
         mouth=None,cheek=None,skin_col=mask)
    if ice:
        eyes_paint(m,iris='#78b6da',pupil=line,rim=line,cut=.39,slope=.48,iris_r=.62,look=(-.08,-.04))
    # 小兔的双弧嘴，到冰原兔变成咧嘴露出一排方牙
    mouth = [('line',[(-.06,-.02),(-.045,-.035),(-.023,-.037),(0,-.026),
                      (.026,-.037),(.047,-.035),(.06,-.02)],.009,line)]
    if ice:
        mouth = [('fill',[(-.096,-.017),(0,-.036),(.096,-.017),(.065,-.069),(0,-.084),(-.065,-.069)],line),
                 ('fill',[(-.082,-.029),(0,-.044),(.082,-.029),(.052,-.065),(0,-.075),(-.052,-.065)],WHITE),
                 ('line',[(0,.01),(0,-.038)],.005,line)]
        for s in (-1,1):
            for u in (.042,.073):
                mouth.append(('line',[(u*s,-.035),(u*s,-.077+u*.27)],.0045,line))
    m.add(face_draw(body,(0,y-.224,z-.038),mouth+[
        ('fill',[(-.029,.022),(0,.026),(.029,.022),(0,-.006)],line),
        ('fill',[(-.022,.019),(0,.021),(.022,.019),(0,.001)],'#92d0f5'),
        ('oval',(-.005,.017,.011,.003),WHITE)], n=9, offset=.003 if ice else .0021))
    # 耳壳有完整的背，内缘只画在向前的耳窝里
    outer = ([(0,-.045),(.086,.05),(.093,.188),(.049,.306),(0,.37,1)] if ice else
             [(0,-.045),(.096,.047),(.115,.24),(.083,.392),(.042,.452),(0,.466)])
    inner = ([(0,.004),(.051,.08),(.053,.201),(0,.309,1)] if ice else
             [(0,.004),(.055,.062),(.063,.212),(.034,.31),(0,.328)])
    e = Puff(outer, sym=True, at=(.119,y+.014,z+.118), dir=(.605 if ice else .305,.09,1),
             face=(.13 if ice else .78,-1,.05),thick=.102,rim=.021,bend=-9,cup=.24)
    m.bone('ear.L','head',e.at(0,0),e.at(0,.302),both=True)
    m.add(e.part('ear.L',Skin(fur,e.fill(line,inner,sym=True,sides='front'),
                 e.fill('#71cdf4' if ice else '#91d1f8',[(u*.84,v*.91+.011) for u,v,*_ in inner],
                        sym=True,sides='front'),
                 e.line('#559aca' if ice else '#75addd',[(-.022,.039),(-.044,.137),(-.035,.226),(0,.286)],
                        .014,sides='front')),bone='ear.L',tris=397),both=True)
    t = Clay(k=.012)
    a = np.array([.036,.433,h+.124])
    t.ell(a,(.076,.073,.071),bone='tail1')
    for i in range(7):
        angle = i*2*np.pi/7
        p = a+(.072*np.sin(angle),.026*(-1)**i,.073*np.cos(angle))
        t.ell(p,(.055,.065,.058),bone='tail1')
    m.add(t.build('tail',Skin(FROST,gradient('#f6ffff',lo=h+.11,hi=h+.24)),sym=False,
                  voxel=.008,face=False,tris=588))
    return m


def build():
    return rabbit()
