# 荷鳍鱼，头顶三层水莲，肩部和尾柄散落粉色斑点
# 鳍、脸斑、斑点的位置都照四面图的侧面量：(前后 y, 高 z)
from kit import *
from mons._swim44 import clips, X, Y, Z
from mons._mon52 import bowl, cells, firm, fish_eye, ground, hold, ovals, sail, seen, sideline, stick, wrap

SEA, PALE, SKY, DEEP, INK = '#3fbbec', '#d4f4fd', '#a9e7f7', '#2a97d0', '#402129'
PINK, ROSE, RAY = '#f99cb8', '#c9708c', '#36424f'
# 脸斑：(从正前方绕过去几度, 高)；鼻头鼓一下，眼睛底下压平
PLATE = [(0,.03),(32,.04),(56,.15),(71,.24),(78,.32),(73,.386),(60,.418),(42,.424),(24,.415),(12,.436),(0,.444)]
CENTER = (0,-.085,0)


def shade(a, b, t):
    t = np.asarray(t,float)[:,None]
    return rgb(a)[None]*(1-t)+rgb(b)[None]*t


def outer(t, x, ins):
    # 花瓣背面：中间亮、底下一弯浅色，两边和尖上深；里面整个深一号
    c = shade('#f794b0','#fbb3c6',smoothstep(.75,.15,np.abs(x))*smoothstep(.95,.45,t))
    c = c+(rgb('#fdcfda')[None]-c)*(.75*smoothstep(.50,.42,t+.10*x*x))[:,None]
    c = c+(rgb('#e27f9f')[None]-c)*np.maximum(.75*smoothstep(.70,1.,np.abs(x)),.55*smoothstep(.72,1.,t))[:,None]
    d = shade('#df7f9e','#f08dab',smoothstep(.3,.9,t)*smoothstep(1.,.3,np.abs(x)))
    c = np.where(ins[:,None],d,c)
    e = np.maximum(smoothstep(.86,.97,np.abs(x))*smoothstep(.12,.3,t),smoothstep(.93,.99,t))
    return c+(rgb('#b9527a')[None]-c)*(.8*e)[:,None]


def leaf(t, x, ins):
    c = shade('#6fa448','#8dbd5e',smoothstep(.2,.75,t)*smoothstep(1.,.35,np.abs(x)))
    c = c+(rgb('#4f8240')[None]-c)*(aa_mask(np.abs(x)-.045,.03)*smoothstep(.93,.80,t))[:,None]
    return c


def outline(knots):
    ts,ws = zip(*knots)
    return lambda t: float(np.interp(t,ts,ws))


def lotus(m):
    # 四层都绕同一根轴：萼片搭在头上，外圈六瓣、中圈六瓣、里圈五瓣一圈比一圈立
    egg = outline([(0,.36),(.15,.62),(.32,.90),(.5,1.),(.66,.96),(.80,.76),(.90,.50),(1,0)])
    m.add(bowl('sepal',6,0,[(.03,.700),(.13,.712),(.225,.688),(.286,.612)],lambda t: .086*egg(t),.016,leaf,CENTER,'head',cup=-.16,rows=5,dense=.8,lift=.35))
    m.add(bowl('petal1',6,30,[(.05,.712),(.140,.722),(.226,.752),(.281,.818),(.300,.900)],lambda t: .108*egg(t),.024,outer,CENTER,'head',cup=.42,rows=6,lift=.45))
    m.add(bowl('petal2',6,0,[(.05,.700),(.120,.722),(.178,.790),(.204,.872),(.200,.955)],lambda t: .098*egg(t),.022,outer,CENTER,'head',cup=.42,rows=6,dense=.9,lift=.3))
    m.add(bowl('petal3',5,0,[(.03,.710),(.070,.758),(.104,.840),(.116,.918),(.104,.995)],lambda t: .080*egg(t),.020,outer,CENTER,'head',cup=.42,rows=5,dense=.8,lift=.2))
    # 萼片底下垫一圈绿的，仰头时从下面看不见花瓣根
    m.add(lathe_part('calyx',Skin('#6b9c45'),[(.672,.10),(.698,.158),(.711,.150),(.716,.06)],c=(0,CENTER[1]),segs=9,bone='head'))
    # 花心一块小圆垫，五根花蕊立在上面
    m.add(lathe_part('heart',Skin('#c8cc5a',gradient('#a6b84c',axis=(0,0,1),lo=.745,hi=.70)),[(.700,.074),(.745,.070),(.757,.045),(.760,0)],
                     c=(0,CENTER[1]),segs=8,bone='head'))
    for j in range(5):
        a = 2*np.pi*(j+.5)/5
        m.add(lathe_part(f'gold{j}',Skin('#ffd07c',gradient('#f0b45e',axis=(0,0,-1),lo=-.90,hi=-.78)),[(.745,.010),(.88,.010),(.925,.015),(.952,0)],
                         c=(.046*np.sin(a),CENTER[1]-.046*np.cos(a)),segs=5,bone='head'))


def fin(m, body, name, at, dir, face, edge, blue, rays, n, bone, base=SKY, ray=RAY, w=.0042, thick=.046, rim=.010, tone=SEA, more=(), **kw):
    """一片鳍：剪影、蓝边、筋都写成侧面图上的 (y, z)"""
    s = lambda q: seen(at,dir,face,q)
    f = Puff(s(edge),at=at,dir=dir,face=face,thick=thick,rim=rim)
    p = sail(f,name,Skin(base,*cells(f,[(c,s(q)) for c,q in blue]),*more,*[f.line(ray,s(l),w) for l in rays]),bone,n=n,**kw)
    return p


def fins(m, body):
    up, out = (0,0,1), (1,0,0)
    big = lambda q: [(.44+(v[0]-.44)*1.05,.41+(v[1]-.41)*1.07)+tuple(v[2:]) for v in q]
    m.add(fin(m,body,'tailfin',(0,.44,.41),(0,1,0),out,
        big([(.392,.440),(.420,.478),(.454,.552),(.512,.640),(.606,.722),(.686,.742),(.752,.742),(.762,.722),(.712,.664),(.698,.600),(.686,.504),
         (.640,.440),(.580,.408,1),(.652,.338),(.670,.248),(.688,.192),(.730,.152),(.716,.128),(.636,.128),(.534,.190),(.462,.286),(.420,.345),(.392,.380)]),
        [(SEA,big([(.38,.44),(.41,.52),(.47,.63),(.59,.75),(.78,.78),(.740,.733),(.622,.682),(.532,.584),(.462,.474),(.43,.42)])),
         (DEEP,big([(.38,.38),(.41,.32),(.47,.22),(.60,.10),(.75,.10),(.712,.143),(.626,.160),(.512,.242),(.456,.344),(.43,.40)]))],
        [big(l) for l in [[(.440,.452),(.470,.486),(.532,.584),(.622,.682),(.732,.732)],[(.466,.440),(.566,.546),(.690,.634)],[(.478,.424),(.574,.484),(.676,.510)],
         [(.478,.394),(.566,.342),(.650,.318)],[(.466,.378),(.550,.284),(.666,.206)],[(.440,.366),(.456,.344),(.512,.242),(.626,.160),(.704,.141)]]],
        32,'tail2'))
    d = fin(m,body,'dorsal',(0,.26,.56),up,out,
        [(.150,.600),(.196,.700),(.240,.728),(.302,.744),(.366,.736),(.340,.686),(.340,.640),(.370,.578),(.368,.548),(.338,.518),(.30,.470),(.17,.500)],
        [(SEA,[(.13,.60),(.17,.72),(.30,.77),(.39,.755),(.352,.728),(.256,.708),(.200,.660),(.18,.58)])],
        [[(.196,.652),(.256,.708),(.350,.728)],[(.230,.612),(.272,.654),(.330,.672)],[(.268,.580),(.304,.608),(.336,.614)]],
        20,None)
    m.add(stick(d,body,(0,.26,.57)))
    # 胸鳍：粉扇子，往后掠
    at, dr, fc = (.262,-.040,.362), (0,.05,1), (.80,-.66,0)
    m.bone('fin.L','body',at,(.36,.10,.37),both=True)
    less = lambda q: [(at[1]+(v[0]-at[1])*.84,at[2]+(v[1]-at[2])*.92) for v in q]
    m.add(fin(m,body,'gill.L',at,dr,fc,
        less([(-.075,.375),(-.030,.392),(.022,.424),(.094,.440),(.150,.436),(.158,.418),(.122,.370),(.110,.318),(.074,.288),(.026,.296),(-.030,.326),(-.075,.340)]),
        [(SEA,less([(-.09,.42),(-.045,.42),(-.012,.36),(-.045,.30),(-.09,.31)])),(ROSE,less([(-.036,.402),(-.004,.392),(.004,.350),(-.024,.318),(-.036,.33),(-.012,.36)]))],
        [less(l) for l in [[(-.010,.374),(.050,.404),(.134,.424)],[(-.008,.356),(.050,.354),(.112,.348)],[(-.010,.344),(.030,.326),(.074,.306)]]],
        20,'fin.L',base=PINK,ray='#8d3f58'),both=True)
    # 两对腹鳍：斜着往外往后垂，前后两面、侧面都看得见扇面
    for name,bone,on,at,dr,fc,size,n,edge,lead,rays in [
        ('pelvic0.L','fin.ml','body',(.184,-.100,.206),(.66,.44,-.66),(.50,-.86,.0),1.02,18,
         [(.052,-.055),(.082,.055),(.078,.150),(.046,.245),(-.002,.290),(-.044,.272),(-.054,.205),(-.076,.150),(-.074,.070),(-.050,-.045)],
         [(.10,-.09),(.12,.05),(.115,.17),(.07,.28),(.01,.33),(.004,.280),(.030,.228),(.050,.140),(.046,.05),(.0,-.02),(-.06,-.02),(-.07,-.09)],
         [[(.028,.035),(.034,.135),(.006,.245)],[(.004,.035),(-.002,.125),(-.024,.215)],[(-.022,.035),(-.034,.095),(-.050,.150)]]),
        ('pelvic1.L','fin.bl','body',(.108,.140,.190),(.30,.36,-.86),(.40,-.90,-.05),1.02,15,
         [(.046,-.055),(.070,.050),(.066,.135),(.036,.215),(-.008,.238),(-.044,.200),(-.054,.140),(-.062,.065),(-.046,-.045)],
         [(.09,-.09),(.11,.05),(.105,.15),(.06,.25),(.002,.27),(-.002,.225),(.022,.198),(.040,.125),(.038,.045),(.0,-.02),(-.06,-.02),(-.07,-.09)],
         [[(.020,.035),(.022,.115),(-.004,.198)],[(-.004,.035),(-.012,.100),(-.034,.165)]])]:
        f = Puff(edge,at=at,dir=dr,face=fc,thick=.046,rim=.010,size=size)
        m.bone(bone,on,f.at(0,0),f.at(0,.2*size),both=True)
        z = lambda q: [(u*size,v*size) for u,v in q]
        m.add(sail(f,name,Skin(SKY,f.fill(SEA,z(lead),soft=.0018),*[f.line(RAY,z(l),.0042) for l in rays]),bone,n=n),both=True)

def swim(p,u):
    # 两节尾鳍相差约八分之一拍，胸鳍另划一圈水
    t = 2*np.pi*u
    p('root',loc=(.025*np.sin(t),0,.132+.022*np.sin(2*t)))
    p('body',(Z,8*np.sin(t)),(Y,4*np.cos(t)))
    p('head',(Z,-5*np.sin(t-.3)))
    p('tail1',(Z,21*np.sin(t-.64)))
    p('tail2',(Z,31*np.sin(t-1.44)))
    for side,s in [('L',1),('R',-1)]:
        p('fin.'+side,(Z,s*(2+20*np.sin(t+.52))),(Y,s*13*np.cos(t+.52)))
        p('fin.m'+side.lower(),(Z,s*(4+13*np.sin(t+1.1))),(X,8*np.cos(t+1.1)))
        p('fin.b'+side.lower(),(Z,s*(4+11*np.sin(t+.4))),(X,7*np.cos(t+.4)))


FOLD = {'fin.L':(48,0),'fin.R':(-30,-8),'fin.ml':(26,26),'fin.mr':(-10,-8),'fin.bl':(16,18),'fin.br':(-8,-6)}


def low(f):
    # 离地多高：从飘着的高度越落越快，第 23 帧碰地，弹一小下
    if f<=10:
        return .095
    if f<=23:
        return .003+.092*(1-((f-10)/13)**2.15)
    if f<=29:
        return .003+.028*np.sin((f-23)/6*np.pi)
    return .003


def motion(cw):
    # 后仰时让尾柄逆向抬起，尾扇跟上，避免尾尖插进地面
    if cw.name=='hit':
        for f in range(1,cw.span+2):
            k = np.interp(f,[1,2,4,6,10,13,16],[0,.72,1,.84,.38,.19,0])
            add_turn(cw,'tail1',f,X,29*k)
            add_turn(cw,'tail2',f,X,17*k)
    if cw.name=='faint':
        # 倒下的一侧把三片鳍都收拢贴住身子，整条鱼侧着躺到地上
        for f in range(9,cw.span+2):
            k = float(smoothstep(9,20,f))
            for bone,(back,down) in FOLD.items():
                cw._slot(bone,f)['q'] = (1.,0.,0.,0.)
                cw.set(f,bone,rot=[(Z,np.radians(back*k)),(Y,np.radians(down*k))])
        ground(cw,range(9,cw.span+2),low)
    if cw.name=='idle':
        for f in range(1,cw.span+2):
            t = (f-1)*4*np.pi/cw.span
            cw.set(f,'tail1',rot=[(Z,-.68*np.cos(t))])
            cw.set(f,'tail2',rot=[(Z,-.54*np.cos(t-.64))])
    if cw.name=='cast':
        # 仰头放水的那几帧少仰一点，荷花不压到背鳍上
        for f in range(11,cw.span+2):
            hold(cw,'head',f,13.5*np.sin(np.pi*np.interp(f,[10.5,16,28],[0,.5,1])))
    if cw.name=='attack':
        for f in range(1,cw.span+2):
            add_turn(cw,'head',f,X,-17*np.sin(np.pi*(f-1)/cw.span)**4)


def build():
    m = Mon('lotusfin',gait='swim',energy=.78,hover=.11,tail_wag=.8,attack_style='lunge')
    m.bone('body',None,(0,0,.24),(0,-.058,.454))
    m.bone('head','body',(0,-.058,.454),(0,-.130,.700))
    m.bone('tail1','body',(0,.086,.42),(0,.440,.410))
    m.bone('tail2','tail1',(0,.440,.410),(0,.750,.410))
    c = Clay(k=.062)
    c.ell((0,.008,.402),(.300,.337,.276),bone='body',name='belly')
    c.ell((0,-.120,.288),(.255,.266,.156),bone='body',name='chin')
    c.ell((0,-.108,.440),(.251,.252,.262),bone='head',name='face')
    c.ell((0,-.245,.322),(.261,.202,.180),bone='head',name='snout')
    c.ell((0,-.408,.398),(.086,.056,.044),bone='head',name='nose')
    c.tube([(0,.070,.424),(0,.200,.430),(0,.354,.418),(0,.470,.408)],
           r=[.236,.190,.112,.058],bones=['body','body','tail1','tail2'],name='tail')
    dots = []
    for y,z,r in [(.116,.562,.034),(.033,.576,.013),(.084,.504,.015),(.172,.494,.019),(.224,.538,.013),(.254,.490,.017),(.300,.462,.013),(.356,.442,.011),(.232,.450,.009)]:
        p,_ = c.surface((0,y,z),(1,0,0))
        dots.append((*p,r))
    skin = Skin(SEA,gradient(DEEP,axis=(0,0,-1),lo=-.33,hi=-.27),
                patch('#b2eaec',c=(0,.06,-.052),r=(.42,.72,.300)),
                wrap(PALE,PLATE,-.02,.32,low=('#b4ecee',.190,.75)),
                sideline('#2c6d94',[(-.095,.560),(-.052,.500),(-.034,.425),(-.040,.350)],.0062),
                spots(PINK,dots,stretch=(1.,.78,1.)),
                ovals(PINK,[(.088,.620,.015,.012,120),(.052,.584,.018,.013,60),(0,.548,.012,.013,0)]),
                ovals('#aeeafa',[(.122,.576,.033,.0165,42)]))
    body = m.add(c.build('body',skin,tris=1400,face=False))
    firm(body,'head',lambda x,y,z: smoothstep(-.10,-.24,y)*smoothstep(.24,.34,z))
    face(m,body,style='bead',at=(0,-.361,.486),gap=.158,size=(.131,.133),
         iris=DEEP,pupil=INK,rim=INK,mouth=None,cheek=None,skin_col=SEA)
    eyes_paint(m,painter=fish_eye,iris='#5aaed3',rim=INK,r=.74,look=(-.06,.03),flat=-.66)
    # 眼贴中心留出弧度，最外圈贴回脸上，避免斜后方露出贴片背边
    for eye in m.parts:
        if eye.name in ('eye.L','eye.R'):
            radius = np.linalg.norm(eye.img_uv-.5,axis=1)
            eye.v -= eye.n*(.0027*smoothstep(.36,.5,radius))[:,None]
    marks = [('line',[(-.132,.022),(-.108,-.004),(-.058,-.024),(0,-.031),(.058,-.024),(.108,-.004),(.132,.022)],.0085,INK),
             ('line',[(-.040,-.062),(0,-.071),(.040,-.062)],.009,'#8acada')]
    for s in [-1,1]:
        marks.extend([('fill',[(s*.076,-.017),(s*.113,.001),(s*.099,-.040)],INK),
                      ('fill',[(s*.084,-.015),(s*.107,-.004),(s*.099,-.031)],'#fffdf7'),
                      ('line',[(s*.118,.028),(s*.131,.025),(s*.142,.014)],.0075,INK),
                      ('line',[(s*.033,.041),(s*.040,.045),(s*.046,.037)],.0085,INK)])
    m.add(face_draw(body,(0,-.439,.358),marks,n=8,offset=.0042))
    fins(m,body)
    lotus(m)
    return clips(m,{'swim':(26,True,8,swim,None)},fix=motion)
