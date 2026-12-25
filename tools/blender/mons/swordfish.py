# 剑鱼，银灰长剑吻、覆瓦形背甲和绕过下巴的蓝色鳃线
from kit import *
from kit.parts import _tube_mesh, _wrap_part
from mons._swim44 import *

BLUE, INK, MILK, SKY = '#526673', '#243540', '#c6d2da', '#72cafa'
FIN, EDGE = '#526877', '#334651'


def scales(ctx,col):
    x,y,z = ctx.pos.T
    # 鱼腹的上缘在尾柄处上挑，五条亮线从背脊连续绕到左右两面
    h = z-.355-.24*y
    def wash(color,d):
        a = aa_mask(d,.003)[:,None]
        return col*(1-a)+rgb(color)*a
    col = wash(MILK,h)
    for i in range(5):
        v = h-.052-.008*i
        d = y-.003-.096*i+.33*(z-.467)**2+.036*i*(z-.45)
        col = wash(SKY,np.hypot(d,np.minimum(v,0))-.009-.026*np.clip(v,0,.36))
    return col


def gill(ctx,col):
    x,y,z = ctx.pos.T
    def wash(color,d):
        a = aa_mask(d,.003)[:,None]
        return col*(1-a)+rgb(color)*a
    g = y+.199+1.41*(z-.492)**2
    col = wash(EDGE,np.maximum(abs(g)-.029,z-.59))
    col = wash(SKY,np.maximum(abs(g+.004)-.021,z-.588))
    return col


def hardware(m,c):
    # 剑的上半部有亮脊，两侧映出深浅两段钢色
    def steel(ctx,col):
        x,y,z = ctx.pos.T
        h = (z-.427-.155*(y+.515))/np.maximum(.006,.067+.117*(y+.515))
        for cut,tint in [(-.3,'#495a69'),( .13,'#8495a8'),( .54,'#d7dfe6'),( .86,'#acbccb')]:
            a = aa_mask(cut-h,.06)[:,None]
            col = col*(1-a)+rgb(tint)*a
        return col
    pts = [(0,-.44,.439),(0,-.517,.427),(0,-.712,.396),(0,-.94,.361),(0,-1.054,.344)]
    m.add(_wrap_part('blade',*_tube_mesh(pts,[.059,.066,.046,.019,.004],segs=12,samples=7),
                     Skin(EDGE,steel),bone='head'))
    for j,y in enumerate([.043,.162,.276]):
        z = c.surface((0,y,.48),(0,0,1))[0][2]
        p = Puff([(-.161,-.051,1),(-.096,-.068),(0,-.055),(.096,-.068),(.161,-.051,1),
                  (.129,.068,1),(0,.084),(-.129,.068,1)],
                 at=(0,y,z-.011),dir=(0,1,-.2-j*.195),face=(0,0,1),cup=-.25,thick=.055,rim=.011,
                 size=1-j*.09)
        sk = Skin('#a1adbd',p.edge(EDGE,.013),p.line('#e9f4ff',[(-.125,.036),(0,.066),(.125,.036)],.009))
        m.add(p.part('plate'+str(j),sk,bone='body',tris=110))


def moves(m):
    # swim：身子和背甲纹丝不歪，只有尾巴两节和胸鳍摆；kneel：沉到地上
    def swim(p, u):
        t = 2 * math.pi * u
        p('body', (X, 1.0 * math.sin(t)))
        p('head', (Z, -3 * math.sin(t + .5)))
        p('tail1', (Z, 12 * math.sin(t - .6)))
        p('tail2', (Z, 24 * math.sin(t - 1.8)))
        for k, sg in (('L', 1), ('R', -1)):
            p('fin.' + k, (Y, -sg * 10 * math.sin(t + 1)), (X, 14 * math.sin(t)))

    def kneel(p, u):
        q = ss(u / .9)
        for k, sg in (('L', 1), ('R', -1)):
            p('fin.' + k, (Y, -sg * 42 * q))
        p('tail2', (Z, 8 * q))
    return clips(m, {'swim': (36, True, 8, swim, lambda u: .08 + .016 * math.sin(2 * math.pi * u)),
                     'kneel': (24, False, 6, kneel, lambda u: .096 * (1 - ss(u / .9)))})


def build():
    m = Mon('swordfish',gait='swim',hover=.096,energy=.97,tail_wag=.81,attack_style='lunge')
    m.bone('body',None,(0,.12,.24),(0,.03,.571))
    m.bone('head','body',(0,-.137,.45),(0,-.35,.62))
    m.bone('tail1','body',(0,.237,.464),(0,.458,.486))
    m.bone('tail2','tail1',(0,.458,.486),(0,.714,.496))
    c = Clay(k=.083)
    c.ell((0,-.021,.457),(.329,.459,.346),bone='body',name='body')
    c.ell((0,-.222,.467),(.301,.301,.314),bone='head',name='face')
    c.tube([(0,.153,.466),(0,.319,.472),(0,.466,.489),(0,.601,.497)],
           r=[.281,.209,.131,.066],bones=['body','body','tail1','tail2'],name='tail')
    mask = [(0,.145),(.183,.18),(.282,.306),(.285,.451),(.251,.55),(.179,.615),
            (.103,.594),(.06,.52),(0,.465)]
    sk = Skin(BLUE,scales,patch(MILK,shape='front',c=(0,-.235,0),depth=-.023,poly=smooth_poly(mask,sym=True)),gill,
              spots('#7d919d',[(.073,-.391,.714,.033)],stretch=(1,1.48,.81),both=False))
    body = m.add(c.build('body',sk,tris=1670,face=False))
    face(m,body,at=(0,-.48,.507),size=(.101,.12),gap=.139,style='bead',
         iris='#849ba5',pupil=INK,rim=INK,skin_col=MILK,mouth=None,cheek=None,blink=False)
    m.add(face_lids(m,body,(0,-.48,.507),size=(.131,.157),gap=.139,line_col=INK,skin_col=MILK))
    m.add(face_draw(body,(0,-.52,.337),[
        ('fill',[(-.059,.014),(0,.025),(.059,.014),(.041,-.028),(0,-.049),(-.041,-.028)],INK),
        ('oval',(.004,-.024,.032,.017),'#df8b82'),
        ('line',[(-.08,.026),(-.063,.013),(0,.024),(.063,.013),(.08,.026)],.011,INK)]))
    for side in (-1,1):
        m.add(face_draw(body,(side*.158,-.465,.39),[
            ('line',[(side*-.045,.023),(0,-.002),(side*.041,-.014)],.028,EDGE),
            ('line',[(side*-.044,.027),(0,.004),(side*.039,-.011)],.014,'#8c9fac')],
            name='gill'+str(side)))
    hardware(m,c)
    d = Puff([(-.164,-.034),(-.108,.07),(-.01,.174),(.12,.226),(.106,.128),(.148,-.036)],
             at=(0,-.054,.779),dir=(0,.23,1),face=(1,0,0),thick=.071,rim=.014)
    m.add(d.part('sail',Skin(FIN,d.edge(EDGE,.012),
          d.line('#8a9ba3',[(-.15,.002),(-.065,.122),(.017,.18),(.1,.196)],.011)),bone='body',tris=255))
    p = Puff([(-.044,-.037),(-.087,.086),(-.052,.203),(.014,.291),(.076,.207),(.094,.11),(.059,-.018)],
             at=(.232,-.132,.28),dir=(.54,.38,-1),face=(.56,-1,.11),thick=.081,rim=.016)
    m.bone('fin.L','body',p.at(0,0),p.at(0,.244),both=True)
    m.add(p.part('fin.L',Skin(FIN,p.edge(EDGE,.012),p.along('#41515d',.67,.96)),bone='fin.L',tris=197),both=True)
    for j,(z,dz) in enumerate([(.262,-1),(.63,1)]):
        f = Puff([(-.063,-.044),(-.068,.05),(.002,.166),(.063,.093),(.064,-.036)],
                 at=(0,.341,z),dir=(0,.79,dz),face=(1,0,0),thick=.062,rim=.015,size=1 if j==0 else .71)
        m.add(f.part('keel'+str(j),Skin(FIN,f.edge(EDGE,.012)),bone='tail1',tris=114))
    f = Puff([(-.054,-.049),(-.146,.026),(-.221,.131),(-.254,.268,1),(-.118,.215),
              (0,.148,1),(.118,.215),(.254,.268,1),(.221,.131),(.146,.026),(.054,-.049)],
             at=(0,.583,.497),dir=(0,1,0),face=(1,0,0),thick=.074,rim=.014,bend=9)
    m.add(f.part('fork',Skin(FIN,f.edge(EDGE,.014),*[f.line('#283d4c',[(0,.015),(s*w*.75,.09),
        (s*w,.206)],.009) for s in [-1,1] for w in [.084,.174]]),bone='tail2',tris=372))
    # 突刺时先压低背鳍所在的身体，长吻抬回水平方向
    def thrust(cw):
        if cw.name=='attack':
            for f in range(1,cw.span+2):
                u=(f-1)/cw.span
                add_turn(cw,'body',f,(1,0,0),-26*np.sin(np.pi*u)**4)
    return moves(clip_tweak(m,thrust))
