# 珍珠钳：一钳举珍珠、一钳前伸；带星芒的蓝螺壳嵌橘蓝晶簇
from kit import *
from mons.shellbit import BLUE, DEEP, ICE, RED, INK, RUST, whorl, feelers, speckles

MASK = [(0,.167),(.128,.213),(.142,.317),(.111,.495),(.098,.552),(.143,.604),
        (.133,.676),(.101,.701),(.06,.699),(0,.701)]
# 局部坐标第一维朝向小钳指，第二维从掌根指向开口
CLAW = [(-.05,-.065),(-.103,.023),(-.114,.108),(-.081,.21),(-.015,.267),
        (-.035,.187),(-.029,.169),(-.036,.152),(-.021,.134),(-.018,.112),
        (.013,.093,1),(.044,.112),(.068,.142),(.06,.22),
        (.112,.164),(.123,.094),(.093,.012),(.034,-.056)]


def pincer(m,at,axis,normal,bone,size=1,tris=378,both=False):
    p=Puff(CLAW,at=at,dir=axis,face=normal,thick=.142*size,rim=.012,size=size)
    def enamel(ctx,col):
        x,y,z=p.local(ctx.pos)
        x,y,z=x/size,y/size,z/size
        def paint(c,d,w=.004):
            t=aa_mask(d,w)[:,None]
            col[:]=col*(1-t)+rgb(c)*t
        paint(RED,.03-y,.065)
        paint('#d66454',np.hypot(x-.044,y-.101)-.045,.022)
        paint(RED,np.hypot(x-.091,y-.15)-.052,.014)
        for u,v,r,c in [(.059,-.009,.018,RED),(.007,-.024,.024,RED),(-.044,.018,.016,DEEP),
                        (.018,.035,.012,DEEP),(-.083,.04,.017,RED)]:
            paint(c,np.hypot(x-u,y-v)-r)
        paint('#ffc2a1',np.hypot((x+.078)*1.6,y-.131)-.018,.009)
        return col
    m.add(p.part('claw.'+bone[-1],Skin(BLUE,enamel,
          p.line(RUST,[(a*size,b*size) for a,b in [(.06,.045),(.023,.072),(.011,.104)]],.005)),
          bone=bone,tris=tris),both=both)
    return p


def grin(m,body,y,z,gap,scale=1):
    face(m,body,style='bead',at=(0,y,z),gap=gap,size=(.061*scale,.077*scale),
         iris=DEEP,pupil=INK,rim=INK,cheek=None,mouth=None,skin_col=ICE)
    eyes_paint(m,iris='#5298bc',pupil=INK,rim=INK,iris_r=.7,cut=.405,slope=.72,look=(-.12,-.035))
    def path(points):
        return [(a*scale,b*scale) for a,b in points]
    curve=[(-.078,.004),(-.038,-.003),(.032,.005),(.084,.029),
           (.06,-.008),(.016,-.027),(-.04,-.021)]
    m.add(face_draw(body,(0,y-.03,z-.071*scale),[
        ('fill',path(curve),'#ffffff'),
        ('line',path([(-.09,.015)]+curve+[curve[0]]),.006*scale,INK),
        ('line',path([(.073,.031),(.084,.032),(.094,.026)]),.006*scale,INK),
        ('line',path([(-.058,-.008),(-.02,-.012),(.017,-.007)]),.0025*scale,DEEP)]))


def crystal(m,p,d,h,i,red=False,both=False,bone='body'):
    # 晶体同用一张三色小色板，小晶体只留一圈腰棱
    gem=point_gem(p,d,size=h,r=.41,roll=i*39,top=.59,sides=4)
    v=gem.v if h>.08 else gem.v[4:]
    m.add(flat_part(f'crystal{i}.L',[v],RED if red else '#57cafa',
                    hi='#fff0db' if red else '#d8faff',lo=RUST if red else '#315caa',
                    size=.039,both=both,bone=bone))


def build():
    m=Mon('pearlclaw',gait='biped',energy=.86,heaviness=1.18,attack_style='swipe',
          punch=True,arms_wide=True,plant=True,ear_soft=.63,tail_wag=.52)
    m.bone('body',None,(0,0,.175),(0,-.075,.531))
    m.bone('head','body',(0,-.075,.531),(0,-.148,.83))
    m.bone('leg.L',None,(.122,.014,.251),(.213,-.046,0),both=True)
    m.bone('arm.L','body',(.131,-.093,.511),(.298,-.292,.337))
    m.bone('arm.R','body',(-.131,-.093,.511),(-.316,-.283,.476))
    m.bone('tail1','body',(0,.138,.203),(.168,.453,.235))
    c=Clay(k=.041)
    c.ell((0,.026,.331),(.201,.203,.189),bone='body',name='belly')
    c.ell((0,-.059,.484),(.154,.153,.186),bone='body',name='chest')
    c.ell((0,-.125,.68),(.152,.144,.149),bone='head',name='head')
    c.ell((0,-.178,.633),(.16,.134,.098),bone='head',name='cheek')
    c.tube([(.129,.008,.218),(.188,-.034,.154),(.203,-.004,.06)],
           r=[.093,.079,.059],bone='leg.L',both=True,name='leg.L')
    c.ell((.216,-.062,.038),(.083,.115,.04),bone='leg.L',both=True,name='foot.L')
    body=m.add(c.build('body',Skin(BLUE,gradient(DEEP,axis=(0,0,-1),lo=-.26,hi=-.033),
                     patch(ICE,shape='front',c=(0,0,0),depth=.02,poly=smooth_poly(MASK,sym=True),
                           prim=[c.prim_id(n) for n in ('belly','chest','head','cheek')]),
                     speckles(c,[(-.017,.769,.02),(-.052,.786,.011),(.019,.788,.012)]),
                     spots(RED,[(.213,-.104,.184,.023),(.183,-.116,.154,.012),(.241,-.08,.138,.016),
                                (.241,.022,.167,.018)])),tris=1300,face=False))
    grin(m,body,-.272,.714,.075)
    feelers(m,body,[(.077,-.099,.785),(.123,-.098,.875),(.122,-.11,.933),(.104,-.139,.97)],
            [.026,.025,.028,.029],fork=[(.09,-.112,.799),(.071,-.149,.851),(.064,-.16,.891)],tris=175)
    for side,pts in [('L',[(.122,-.096,.491),(.247,-.148,.443),(.297,-.298,.349)]),
                     ('R',[(-.13,-.096,.489),(-.235,-.136,.418),(-.32,-.281,.478)])]:
        m.add(limb(body,pts,[.052,.068,.066],bone='arm.'+side,skin=Skin(BLUE),tris=125))
    pincer(m,(.294,-.307,.341),(-.84,-.51,-.195),(.53,-1,0),'arm.L')
    p=pincer(m,(-.322,-.289,.479),(0,-.15,1),(.34,-1,0),'arm.R',size=.94)
    x,y,z=p.at(.015,.166,.01)
    pearl=lathe_part('pearl',Skin('#e6eaff',gradient('#b4cded',axis=(0,0,-1),lo=-z,hi=.052-z),
                    spots('#ffffff',[(x-.017,y-.042,z+.023,.021),(x+.018,y-.048,z+.011,.01)],both=False)),
                    [(z+.054*np.sin(a),.054*np.cos(a)) for a in np.linspace(-np.pi/2,np.pi/2,9)],
                    c=(x,y),segs=12,bone='arm.R')
    pearl.glow=.46
    m.add(pearl)
    m.add(limb(body,[(0,.106,.214),(.047,.278,.181),(.12,.391,.211),(.161,.46,.245)],
               [.089,.087,.061,.014],bone='tail1',skin=Skin(BLUE,spots(RED,[(.127,.332,.255,.022),
               (.161,.391,.249,.015)],both=False)),name='tail',tris=171))
    center,radii=(0,.216,.511),(.251,.261,.242)
    s=Clay()
    s.ell(center,radii,bone='body')
    def lip(ctx,col):
        x,y,z=ctx.pos.T
        edge=.401+.199*np.exp(-((y+.01)/.125)**2)+.043*np.cos(13*y)
        t=aa_mask(z-edge,.006)[:,None]
        return col*(1-t)+rgb(RED)*t
    m.add(s.build('shell',Skin(BLUE,whorl(center,radii,True),lip),tris=621,face=False))
    for i,(d,h) in enumerate([((.37,.27,1),.101),((.61,.51,1),.069),((1,-.1,.54),.079),
                              ((1,.05,.47),.056),((.45,1,.21),.056),((.24,1,.28),.042),
                              ((1,.07,.04),.031),((1,.23,-.01),.022)]):
        q,n=s.surface(center,d)
        crystal(m,q,n+np.array([.05,0,.38]),h,i,red=i%2==1,both=True)
    return tex_dense(m,{'shell':1.24,'ear*':.73,'tail':.78,'crystal*':.55,'claw*':1.07})
