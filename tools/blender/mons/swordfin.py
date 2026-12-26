# 剑鳍鱼：圆头、往后收成细尾柄的纺锤身子，剑吻指向前方；背帆后沿和尾柄之间留一段平背。
from kit import *
from kit.parts import _tube_mesh, _wrap_part
from mons._mon34 import thin_decals, unfold, limit
from mons._swim44 import clips, X, Y, Z, ss
from mons._ride43 import tidy
from mons.cloudchick import Blade

STEEL, DEEP, INK, WHITE = '#7c929d', '#66808c', '#21323d', '#dfeef6'
CYAN, PALE, ICE = '#3db6e5', '#b2dbe4', '#c3e5f5'

MID = .447                                             # 侧线的高度


def seam(z):
    """甲片的缝：侧线那里最靠后，往背上和肚子底下都往前弯"""
    return .62*(z-MID)**2


def plates(ctx,col):
    x,y,z = ctx.pos.T
    d = y+seam(z)
    up = z > MID
    band = lambda a,b,s=.0028: smoothstep(a-s,a+s,d)*smoothstep(b+s,b-s,d)
    # 背上两道宽蓝带，前沿各镶一条浅色；肚子两侧钢灰和浅蓝一格隔一格
    for a,b in [(-.118,.022),(.158,.246)]:
        col = mix(col,CYAN,(band(a,b)*up)[:,None])
        col = mix(col,ICE,(band(a,a+.020)*up)[:,None])
    for a,b in [(.022,.086),(.158,.215)]:
        col = mix(col,PALE,(band(a,b)*~up)[:,None])
    col = mix(col,DEEP,(band(-.118,.022)*~up*smoothstep(.40,.30,z))[:,None])
    for s in [-.118,.022,.086,.158,.246,.325]:
        lit = (s != .086) | ~up
        col = mix(col,INK,(smoothstep(.0085,.0045,abs(d-s))*lit)[:,None])
    # 侧线：一串往后指、前后相叠的甲片，上半亮下半暗，越往尾柄越小
    h = z-MID
    ends = [-.150,.060,.168,.262,.338]
    for i in range(len(ends)-1,0,-1):
        a,b = ends[i-1],ends[i]
        w = .050-.014*i/4
        tip = .030

        half = np.where(y > b-tip, w*np.clip((b-y)/tip,0,1)**.8, w)
        s = np.minimum(half-np.abs(h), y-(a-.02))
        inside = smoothstep(-.001,.002,s)
        tint = np.where((h > .004)[:,None], rgb('#7fa6b8'), rgb('#507d93'))
        tint = mix(tint, rgb('#a9c9d7'), (smoothstep(.0,.004,h)*smoothstep(.62*w,.9*w,h)*.8)[:,None])
        col = np.where(inside[:,None] > 0, col*(1-inside[:,None])+tint*inside[:,None], col)
        edge = smoothstep(.0075,.004,np.abs(s))
        col = mix(col,INK,edge[:,None])
    return col


def blade(ctx,col):
    x,y,z = ctx.pos.T
    r = np.maximum(.008,.076+.135*(y+.57))
    h = (z-.391-.372*(y+.57))/r
    for v,tint in [(-.70,'#b9c9d0'),(-.10,CYAN),(.20,STEEL),(.72,'#93a8b2')]:
        col = mix(col,tint,smoothstep(v-.05,v+.05,h)[:,None])
    col = mix(col,INK,(smoothstep(.13,.07,abs(h+.12)))[:,None])
    for t in [-.66,-.76,-.85,-.93]:            # 横纹：一圈一圈斜着勒过去
        col = mix(col,'#e2f1f8',(smoothstep(.0080,.0045,abs(y-t-.012+.030*h))*.8)[:,None])
        col = mix(col,INK,(smoothstep(.0100,.0060,abs(y-t+.030*h)))[:,None])
    return mix(col,'#9fd6ec',smoothstep(-.965,-.985,y+.02*h)[:,None])


def rings(m):
    """尾巴上三圈装甲：前口收进前一节里，后沿翘起一道棱，从轮廓上就看得出一节一节"""
    rows = [(.030,.150,(.244,.262),(.236,.250),'tail1'),(.138,.245,(.184,.196),(.190,.200),'tail1'),(.232,.322,(.124,.132),(.134,.138),'tail2')]
    for i,(y0,y1,(x0,z0),(x1,z1),bone) in enumerate(rows):
        ys = [y0,(y0+y1)/2,y1-.022,y1]
        rx = [x0*.96,(x0+x1)/2*.985,x1*.99,x1*1.035]
        rz = [z0*.96,(z0+z1)/2*.985,z1*.99,z1*1.035]
        V,F,UV = _tube_mesh([(0,y,.448+.035*y) for y in ys],rz,rx,segs=18,samples=4,up=(0,0,1),cap0=False,round_cap=.12)
        def lip(ctx,col,y1=y1):
            y = ctx.pos[:,1]
            col = mix(col,ICE,smoothstep(y1-.030,y1-.024,y)[:,None])
            col = mix(col,INK,smoothstep(y1-.012,y1-.007,y)[:,None])
            back = smoothstep(.55,.80,ctx.nrm[:,1])[:,None]          # 朝后的封口用浅钢色，背面不出深色圆斑
            return mix(col,'#9db4c0',back)
        m.add(_wrap_part('ring%d'%i,V,F,UV,Skin(STEEL,gradient('#647c88',axis=(0,0,-1),lo=-.28,hi=-.15,alpha=.75),plates,lip),bone=bone))


def fins(m):
    # 背帆：灰色硬前沿，后面蓝白相间五道宽带，每道之间一条墨线；后沿缓缓弯下来
    sail = Blade([(-.200,-.050),(-.188,.012),(-.150,.108),(-.082,.190),(.010,.248),(.052,.262,1),(.064,.205),(.092,.146),
                 (.144,.094),(.176,.038),(.186,-.050)],
                at=(0,-.168,.722),dir=(0,.10,1),face=(1,0,0),thick=.046,rim=.011,puff_w=.05,grid=.062)
    # 每道带子的后沿：从帆根往帆尖弯过去
    cut = [[(-.128,-.06),(-.104,.060),(-.040,.170),(.052,.262)],
           [(-.052,-.06),(-.034,.050),(.012,.150),(.066,.235)],
           [(.016,-.06),(.030,.044),(.062,.120),(.098,.180)],
           [(.076,-.06),(.090,.030),(.118,.085),(.150,.120)],
           [(.130,-.06),(.142,.014),(.160,.050),(.184,.078)]]
    lay = []
    for c0,tint in zip(cut,[CYAN,'#eef3f6',CYAN,'#eef3f6',CYAN]):
        lay.append(sail.fill(tint,[p+(1,) if i in (0,3) else p for i,p in enumerate(c0)]+[(.5,.30,1),(.5,-.08,1)]))
    lay.append(sail.along('#2b8fbf',.16,-.06,alpha=.35))
    lay += [sail.line(INK,c0,.0062,taper=False) for c0 in cut]
    m.add(sail.part('sail',Skin(STEEL,*lay,sail.edge('#4f7f98',.011),sail.fill(STEEL,[(-.30,-.06,1),(-.30,.30,1),(.060,.30,1),(.040,.262),(-.052,.205),(-.128,.105),(-.170,.0),(-.178,-.06,1)])),bone='body'))
    # 尾扇：上下两片灰色硬边，里面根上蓝、外沿浅蓝，散开一把蓝色细纹
    f = Blade([(-.050,-.060),(-.112,.030),(-.222,.112),(-.336,.212),(-.424,.350,1),
               (-.360,.356),(-.284,.352),(-.206,.328),(-.140,.290),(-.070,.258),(0,.240),(.070,.258),(.144,.294),(.214,.334),(.294,.366),(.374,.378),(.442,.386,1),
               (.366,.216),(.236,.108),(.116,.026),(.050,-.060)],at=(0,.352,.462),dir=(0,1,.02),face=(1,0,0),
              thick=.080,rim=.014,puff_w=.08,cup=.030,grid=.085)
    lay = [f.along('#a9daee',.32,.66)]
    for s in (-1,1):
        for a,b in [(.362,.362),(.304,.356),(.238,.336),(.170,.306),(.104,.274),(.035,.244)]:
            lay.append(f.line(CYAN,[(s*a*.30,.03+.05*abs(a)),(s*a*.62,.62*b),(s*a,b+.004)],.0125,taper=True))
    lay.append(f.edge('#58bfe6',.013))                         # 后沿一圈净色：从正后方看是一条干净的蓝边，不再是碎条纹
    for s in (-1,1):
        lay.append(f.fill(STEEL,[(s*.055,-.06,1),(s*.076,.030),(s*.180,.130),(s*.285,.226),(s*.440,.392,1),(s*.64,.38,1),(s*.36,-.06,1)]))
        lay.append(f.line(INK,[(s*.044,-.03),(s*.076,.032),(s*.180,.132),(s*.285,.228),(s*.430,.382)],.0068,taper=False))
        for a,b in [(.262,.342),(.132,.284)]:                    # 两道灰色的骨刺，从根上收到边
            root,end = np.array((s*a*.22,.0)),np.array((s*a*.86,b*.84))
            lay.append(f.line(STEEL,[tuple(root),tuple((root+end)/2+(0,-.006)),tuple(end)],.0110))
            lay.append(f.line(INK,[tuple(root),tuple((root+end)/2+(0,.008)),tuple(end)],.0050))
    m.add(f.part('fan',Skin(CYAN,*lay),bone='tail2'))
    # 侧鳍：细根圆扇，外沿三瓣波浪；里半蓝、外半白，只有前上沿是灰的
    w = Blade([(-.030,-.035),(-.052,.020),(-.098,.066),(-.142,.122),(-.160,.186),(-.140,.226),(-.112,.226),(-.088,.234),(-.058,.262),(-.020,.268),
              (.012,.254),(.040,.262),(.078,.266),(.116,.236),(.140,.190),(.138,.130),(.108,.074),(.060,.026),(.032,-.035)],
             at=(.268,-.285,.462),dir=(.82,.52,.24),face=(.56,-.82,-.12),thick=.042,rim=.011,puff_w=.05,cup=.030,bend=-10,size=.98)
    S = .98
    m.bone('fin.L','body',w.at(0,0),w.at(0,.221),both=True)
    big = lambda P: [(q[0]*S,q[1]*S)+tuple(q[2:]) for q in P]
    m.add(w.part('fin.L',Skin('#f2f6f9',
          w.fill(CYAN,big([(-.10,-.05,1),(-.118,.078),(-.096,.132),(-.040,.150),(.020,.146),(.074,.138),(.112,.080),(.10,-.05,1)])),
          w.fill(STEEL,big([(.026,-.05,1),(.052,.030),(.094,.082),(.120,.134),(.122,.188),(.104,.236),(.112,.30,1),(.30,.30,1),(.30,-.05,1)])),
          w.line(INK,big([(.026,-.03),(.052,.030),(.094,.082),(.120,.134),(.122,.188),(.104,.240)]),.0048,taper=False),
          w.line(INK,big([(-.018,.080),(-.044,.142),(-.078,.200)]),.0058),
          w.line(INK,big([(.004,.084),(.002,.150),(-.008,.216)]),.0058),
          w.line(INK,big([(.026,.082),(.046,.136),(.062,.200)]),.0058)),bone='fin.L'),both=True)
    # 腹鳍：圆头桨片，三道细纹
    v = Blade([(-.046,-.050),(-.072,.040),(-.098,.120),(-.096,.196),(-.056,.242),(0,.254),(.052,.238),(.086,.190),(.088,.110),(.066,.030),(.042,-.050)],
             at=(.160,-.190,.210),dir=(.59,.34,-.73),face=(.72,-.68,.16),thick=.046,rim=.012,puff_w=.05,bend=8,size=.93)
    for k,s in [('L',1),('R',-1)]:
        side = np.array([s,1,1])
        m.bone('prop.vent'+k,'body',np.asarray(v.at(0,0))*side,np.asarray(v.at(0,.20))*side)
    flipper = v.part('vent.L',Skin(CYAN,v.along('#2f98c4',.30,.0),v.edge('#2b86ad',.007),
          v.line(INK,[(-.026,.100),(-.040,.150),(-.046,.206)],.0054),
          v.line(INK,[(.002,.092),(.000,.156),(-.002,.222)],.0054),
          v.line(INK,[(.028,.096),(.038,.146),(.042,.200)],.0054)),bone='prop.ventL')
    m.add(flipper)
    m.add(flipper.mirrored(bone='prop.ventR'))
    # 尾柄上下各一片小圆鳍
    for i,s,y,z,k in [(0,-1,.165,.285,1.55),(1,1,.282,.556,.95)]:
        p = Blade([(-.052,-.050),(-.048,.020),(-.018,.074),(.036,.104),(.078,.098),(.082,.060),(.070,.020),(.062,-.050)],
                 at=(0,y,z),dir=(0,.62,s),face=(-s,0,0),thick=.036,rim=.010,size=k,grid=.05)
        m.add(p.part('keel'+str(i),Skin(CYAN,p.edge('#2b86ad',.006),p.line(INK,[(-.010*k,.010),(.012*k,.05*k),(.036*k,.078*k)],.0048)),bone='tail1'))


def build():
    m = Mon('swordfin',gait='swim',energy=.85,hover=.052,tail_wag=.83,attack_style='lunge')
    m.bone('body',None,(0,.09,.27),(0,.02,.53))
    m.bone('head','body',(0,-.150,.431),(0,-.400,.519))
    m.bone('tail1','body',(0,.150,.446),(0,.300,.456))
    m.bone('tail2','tail1',(0,.300,.456),(0,.560,.462))
    c = Clay(k=.060)
    c.ell((0,-.268,.436),(.294,.306,.306),bone='head',name='cheek')
    c.ell((0,-.150,.440),(.296,.334,.318),bone='body',name='body')
    c.tube([(0,-.080,.444),(0,.030,.446),(0,.140,.450),(0,.250,.455),(0,.345,.460),(0,.395,.462)],
           r=[.268,.246,.198,.138,.086,.066],ry=[.285,.262,.212,.146,.082,.060],bones=['body','body','tail1','tail2'],name='tail')
    # 白脸一直铺到脸的两边（原画正面看几乎顶到轮廓），侧鳍就长在白脸后沿
    mask = [(0,.148),(.120,.160),(.212,.216),(.264,.318),(.275,.430),(.262,.524),(.226,.594),
            (.182,.614),(.130,.590),(.086,.522),(.052,.462),(0,.440)]
    low = [(0,.10),(.150,.13),(.250,.24),(.262,.330),(.236,.318),(.176,.252),(.096,.216),(0,.206)]
    skin = Skin(STEEL,gradient('#647c88',axis=(0,0,-1),lo=-.28,hi=-.15,alpha=.75),plates,
                patch(WHITE,shape='front',poly=smooth_poly(mask,sym=True),c=(0,-.300,0),depth=.005,edge_col='#33464f',edge_w=.006),
                patch('#c4e6ee',shape='front',poly=smooth_poly([(0,.144),(.118,.156),(.210,.212),(.260,.306),(.226,.290),(.150,.236),(.080,.212),(0,.206)],sym=True),c=(0,-.300,0),depth=.005),
                spots('#b4c3cb',[(.066,-.430,.660,.023),(.024,-.455,.640,.011)],both=False,stretch=(.9,1.7,1.12)))
    body = m.add(c.build('body',skin,tris=1790,face=False))
    face(m,body,at=(0,-.506,.468),size=(.070,.106),gap=.146,style='bead',pupil='#2f4350',iris='#7ea6bc',
         rim='#22333d',mouth=None,cheek=None,skin_col=WHITE)
    # 嘴一条线，獠牙只有一颗，长在鱼自己的左边
    m.add(face_draw(body,(.112,-.505,.345),[
        ('fill',[(.002,-.002),(.058,.006),(.040,-.066),(.030,-.066)],INK),
        ('fill',[(.012,-.006),(.048,.000),(.035,-.055)],'#fffef6'),
        ('line',[(-.100,.004),(-.052,.012),(.006,-.005),(.040,.004),(.060,.024)],.0095,INK)],name='smile1'))
    m.add(face_draw(body,(-.112,-.505,.345),[
        ('line',[(.100,.004),(.052,.012),(-.006,-.005),(-.040,.004),(-.060,.024)],.0095,INK)],name='smile0'))
    pts = [(0,-.46,.426),(0,-.55,.398),(0,-.71,.343),(0,-.90,.268),(0,-1.04,.214)]
    m.add(_wrap_part('sword',*_tube_mesh(pts,[.076,.078,.060,.035,.005],segs=14,samples=10,round_cap=0),
                    Skin(STEEL,blade),bone='head'))
    fins(m)
    rings(m)
    thin_decals(m)
    unfold(m,skip=[p.name for p in m.parts if p.name!="body"])
    def swim(p,u):
        t = 2*np.pi*u
        p('body',(X,1.4*np.sin(t)))
        p('head',(Z,3*np.sin(t+.87)))
        p('tail1',(Z,14*np.sin(t)))
        p('tail2',(Z,23*np.sin(t-1.18)))
        for s,k in [(1,'L'),(-1,'R')]:
            p('fin.'+k,(Y,s*(13*np.sin(t-.6)+4)),(X,-16*np.cos(t)))
            p('prop.vent'+k,(Y,-s*(16+11*np.cos(t))))
    def kneel(p,u):
        q = ss(u/.94)
        for s,k in [(1,'L'),(-1,'R')]:
            p('prop.vent'+k,(Y,-s*62*q))
            p('fin.'+k,(Y,s*8*q))
        p('head',(X,4*q))
    def fix(cw):
        if cw.name == 'attack':
            limit(cw,'body',pitch=(-8,9))
            limit(cw,'head',pitch=(-9,6))
        if cw.name in ('cast','hit','walk','run','attack','happy','idle'):
            if cw.name in ('cast','hit','walk','run'):
                limit(cw,'body',pitch=(-6,8))
                limit(cw,'head',pitch=(-10,9))
            # 吻和尾端离躯干中轴远，保留原来的起伏，只补足接近地面时的高度
            from mons._swim44 import _settle
            from mathutils import Vector
            fs = range(1,cw.span+2)
            orig = [Vector(cw._slot('root',f)['l']) for f in fs]
            _settle(cw,fs,lambda u:.021)
            for f,v in zip(fs,orig):
                rec = cw._slot('root',f)
                if (Vector(rec['l'])-v).dot(cw.info._inv3['root'] @ Vector((0,0,1))) < 0:
                    rec['l'] = tuple(v)
        if cw.name=='faint':
            for f,rec in cw._data['root'].items():
                k = .009*np.sin(np.pi*(f-1)/cw.span)**2
                rec['l'] = tuple(np.asarray(rec['l'])+np.asarray(cw.info.local_vec('root',(0,0,k))))
        tidy(cw,tol=(.0015,.003,.006))
    return clips(m,{'swim':(36,True,12,swim,lambda u:.03+.011*np.sin(2*np.pi*u)),
                    'kneel':(24,False,8,kneel,lambda u:.052*(1-ss(u/.94))+.001)},fix=fix)
