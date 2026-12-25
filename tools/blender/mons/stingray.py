# 毒刺魟，大胸鳍前缘翘起，背部的水斑分散到翼尖和卷尾
from kit import *
from mons._swim44 import *

VIOLET, DARK, LILAC = '#815bb2', '#573692', '#d6c1ee'
INK, CYAN, EDGE = '#362051', '#32bdd2', '#ad8fd0'
MASK = [(0,.125),(.132,.159),(.249,.244),(.293,.33),(.258,.414),
        (.183,.462),(.114,.471),(.055,.509),(0,.516)]
COIL = [(0,.15,.394),(.058,.342,.392),(.163,.494,.483),(.281,.57,.602),
        (.309,.621,.779),(.233,.555,.92),(.119,.481,.965),
        (.036,.409,.921),(.006,.425,.855),(.029,.443,.809),(.062,.473,.805)]


def spot_fin(f,items):
    return [f.fill(CYAN,[(x+r*np.cos(t),y+r*.73*np.sin(t))
                 for t in np.arange(8)*np.pi/4]) for x,y,r in items]


def moves(m):
    # swim：背放平，两片大胸鳍两节一起上下扇（外半片慢半拍，扇到最高也低过背顶），卷尾左右摆；
    # kneel：落到地上、鳍尖软软地搭下来；tuck：胸鳍贴着身子两边收下去，外半片再往肚子那边折
    def swim(p, u):
        t = 2 * math.pi * u
        p('body', (X, 1.5 * math.sin(t)))
        p('head', (X, -1.5 * math.sin(t)))
        for k, sg in (('L', 1), ('R', -1)):
            p('fin.' + k, (Y, -sg * (4 + 17 * math.sin(t))), (X, 6 * math.cos(t)))
            p('prop.' + k, (Y, -sg * 14 * math.sin(t - .9)))
        for i, b in enumerate(('tail1', 'tail2', 'tail3')):
            p(b, (Z, (7 + 3 * i) * math.sin(t - 1.1 * i)))

    def kneel(p, u):
        q = ss(u / .9)
        for k, sg in (('L', 1), ('R', -1)):
            p('fin.' + k, (Y, -sg * 9 * q))
            p('prop.' + k, (Y, sg * 13 * q))

    def tuck(p, u):
        t = 2 * math.pi * u
        for k, sg in (('L', 1), ('R', -1)):
            p('fin.' + k, (Y, sg * (74 + 2 * math.sin(t))), (Z, sg * -14), loc=(-sg * .055, 0, .045))
            p('prop.' + k, (Y, sg * (34 + 3 * math.sin(t - .9))))
        p('tail1', (Z, 4 * math.sin(t)))
    return clips(m, {'swim': (36, True, 8, swim, lambda u: .08 + .018 * math.sin(2 * math.pi * u - .7)),
                     'kneel': (24, False, 6, kneel, lambda u: .105 * (1 - ss(u / .9))),
                     'tuck': (60, True, 4, tuck, .09)})


def build():
    m = Mon('stingray',gait='swim',hover=.105,energy=.87,tail_wag=.43,attack_style='lunge')
    m.bone('body',None,(0,.05,.18),(0,0,.479))
    m.bone('head','body',(0,0,.479),(0,-.136,.732))
    m.bone('tail1','body',COIL[1],COIL[3])
    m.bone('tail2','tail1',COIL[3],COIL[5])
    m.bone('tail3','tail2',COIL[5],COIL[7])
    c = Clay(k=.072)
    c.ell((0,.038,.415),(.39,.414,.304),bone='body',name='trunk')
    c.ell((0,-.137,.488),(.338,.296,.28),bone='head',name='head')
    c.ell((0,-.218,.358),(.324,.271,.196),bone='head',name='jaw')
    bubbles = []
    for a,z,r in [(8,.728,.022),(23,.689,.021),(13,.655,.014),(37,.741,.029),
                  (51,.698,.014),(64,.646,.023),(79,.593,.036),(91,.505,.016),
                  (102,.647,.027),(124,.58,.02),(144,.64,.031),(156,.544,.024),
                  (118,.461,.023),(145,.419,.016),(168,.691,.018)]:
        t = np.radians(a)
        p,n = c.surface((0,-.09,z),(np.sin(t),-np.cos(t),0))
        bubbles.append((*p,r))
    skin = Skin(VIOLET,gradient(DARK,axis=(0,0,-1),lo=-.52,hi=-.12),
                patch('#bb9cd9',c=(0,.04,.085),r=(.426,.496,.212)),
                patch(LILAC,shape='front',c=(0,0,0),poly=smooth_poly(MASK,sym=True),depth=.02),
                strokes(DARK,[[(.329,-.242,.452),(.35,-.202,.414),(.349,-.228,.384)],
                              [(.358,-.177,.439),(.373,-.148,.405),(.36,-.173,.373)]],
                        dir=(1,0,0),depth=.078,w=.008),
                spots(CYAN,bubbles,stretch=(1.24,1,.91)))
    body = m.add(c.build('body',skin,tris=1470,face=False))
    face(m,body,at=(0,-.407,.536),size=(.148,.159),gap=.15,style='shiny',
         eye='round',iris=DARK,pupil=INK,rim=INK,cheek=None,mouth=None,skin_col=VIOLET)
    sclera_eyes(m,'#725995',pupil=INK,rim=INK,frac=.76,inward=.084,up=.052,fill=(.79,.8))
    m.add(face_draw(body,(0,-.475,.42),[
        ('fill',[(-.043,.007),(0,.015),(.043,.007),(.028,-.032),(0,-.043),(-.031,-.029)],INK),
        ('oval',(.006,-.022,.027,.014),'#ed929d'),
        ('line',[(-.055,.021),(-.045,.01),(-.027,.009),(0,.016),(.032,.006),(.054,.02)],.008,INK)],offset=.0042))
    for sign in (-1,1):
        tag='.L' if sign>0 else '.R'
        m.add(face_draw(body,(sign*.155,-.411,.635),[
              ('line',[(-.029*sign,0),(0,.005),(.025*sign,-.006)],.014,INK)],name='brow'+tag))
        m.add(face_draw(body,(sign*.12,-.45,.413),[
              ('line',[(sign*x,y) for x,y in curve],.007,INK) for curve in [
                  [(-.018,.019),(.006,.011),(.03,-.009)],[(-.021,.001),(-.007,-.014),(.008,-.037)]]],
              name='whiskers'+tag))
    # 翼面向前兜，外缘留一条通长的浅紫软边
    f = Puff([(-.172,-.088),(-.206,.033),(-.182,.195),(-.076,.353),
              (-.009,.395),(.066,.334),(.142,.166),(.236,.06),(.202,-.094)],
             at=(.331,-.044,.364),dir=(1,.18,-.59),face=(.12,-.46,1),
             thick=.089,rim=.015,bend=109,cup=.069,size=1.135)
    # 大胸鳍一边两节：里半片 fin、外半片 prop.L/R（检查只认这几种骨名），在半当中一小段里软软地交过去
    HALF = .2
    m.bone('fin.L','body',f.at(0,0),f.at(0,HALF),both=True)
    m.bone('prop.L','fin.L',f.at(0,HALF),f.at(0,.41),both=True)
    big = f.part('fin.L',Skin(VIOLET,f.edge(DARK,.017),
          *spot_fin(f,[(-.128,.089,.022),(-.105,.162,.014),(-.069,.084,.028),
                       (.006,.147,.026),(.078,.106,.018),(-.036,.229,.013)])),
          bone='fin.L',tris=414)
    k = smoothstep(HALF-.06,HALF+.06,f.local(big.v)[1]).astype(F32)
    big.w = {'fin.L':1-k,'prop.L':k}
    m.add(big,both=True)
    g = Puff([(-.063,-.041),(.044,-.039),(.073,.044),(.06,.133),(.019,.206),
              (-.031,.161),(-.067,.076)],at=(.185,-.129,.197),
             dir=(.63,-.047,-1),thick=.077,rim=.013)
    m.add(g.part('pelvic.L',Skin(VIOLET,g.edge(EDGE,.011),
          *spot_fin(g,[(-.022,.07,.015),(.027,.091,.01),(.012,.139,.011)])),
          bone='body',tris=166),both=True)
    # 尾柄两侧的小鳍跟随第一节，弯钩末端的毒刺跟最后一节转
    t = limb(body,COIL,[.207,.146,.102,.063,.046,.039,.034,.032,.03,.031,.032],
             bones=['body','tail1','tail2','tail3'],skin=Skin(VIOLET,
             spots(CYAN,[(.164,.367,.445,.029),(.243,.42,.485,.027),(.297,.529,.555,.019),(.234,.42,.497,.022),
                         (.247,.511,.533,.018),(.344,.58,.69,.015),(.208,.642,.608,.022),
                         (.179,.552,.556,.023),(.093,.531,.49,.024),
                         (.278,.683,.733,.012)],both=False)),tris=956,voxel=.009,name='tail',until=.18)
    m.add(t)
    for i,d in enumerate([(1,.55,-.14),(-.21,.033,1)]):
        s = Puff([(-.04,-.03),(-.039,.086),(.006,.193),(.044,.085),(.04,-.036)],
                 at=(.209,.514,.506),dir=d,face=(.59,-1,.45),thick=.048,rim=.009)
        m.add(s.part('rudder'+str(i),Skin(VIOLET,s.edge(EDGE,.01),*spot_fin(s,[(0,.082,.014)])),
              bone='tail1',tris=112))
    barb = Puff([(-.018,-.022),(-.014,.061),(-.041,.119,1),(.008,.05),(.014,-.018)],
                at=COIL[-1],dir=(.7,.72,0),face=(.61,-.72,0),thick=.035,rim=.007)
    m.add(barb.part('sting',Skin(CYAN,barb.edge('#83eafa',.006)),bone='tail3',tris=94))
    def wave(cw):
        for b in ('prop.L','prop.R'):      # 外半片在标准动作里跟着里半片走，别当挂件自己晃
            cw._data.pop(b,None)
        # 俯冲时把下巴稍稍抬起来，让笑口和须纹一直朝前
        if cw.name=='attack':
            for i in range(1,cw.span+2):
                add_turn(cw,'head',i,(1,0,0),-12*np.sin(np.pi*(i-1)/cw.span)**4)
        if cw.name in ('walk','run','attack'):
            for i in range(1,cw.span+2):
                t = (i-1)/cw.span
                a = 20*np.sin(np.pi*t)**2 if cw.name=='attack' else 14*np.sin(2*np.pi*t)
                add_turn(cw,'fin.L',i,(0,1,0),-a)
                add_turn(cw,'fin.R',i,(0,1,0),a)
    return moves(clip_tweak(m,wave))
