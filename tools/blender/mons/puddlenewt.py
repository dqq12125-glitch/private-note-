# 水洼螈，珊瑚斑、双叶扇鳃和半透明色调的阔尾鳍；吻部往前伸，额头斜着往后收，尾巴翘着
from kit import *
from kit.anim import _ClipWriter
from mons._mon62 import *

TILT = -14
BLUE, BELLY, INK, DEEP = '#61c7eb','#daf6fb','#123650','#247499'
CORAL, EDGE = '#ff9374','#b4574d'
# 尾巴：根埋在屁股里，和屁股一样粗；尖翘到 0.54
TAIL = [(0,.115,.313),(0,.24,.320),(0,.348,.360),(0,.42,.442),(0,.448,.532)]
TAIL_R = [.166,.138,.101,.063,.021]


def gills(m, at, scale, tris):
    # 两叶鳃膜共用一根中肋，背面保留整圈蓝色鳍缘；半侧着长，正面侧面都看得到珊瑚色的膜
    def shape(points):
        return [(x*scale*1.2,z*scale*.94,*r) for x,z,*r in points]
    fin = Puff(shape([(-.067,-.077),(.057,-.117),(.174,-.134,1),(.154,-.055),
                      (.178,.001),(.222,.036,1),(.174,.106),(.166,.177),
                      (.203,.254,1),(.129,.238),(.052,.177),(-.018,.079),(-.072,.035)]),
               at=at,face=(.80,-.60,.04),dir=(0,0,1),thick=.064*scale,rim=.011*scale,cup=.09)
    m.bone('ear.L','head',fin.at(0,0),fin.at(.141*scale,.098*scale),both=True)
    upper = shape([(.036,.039),(.071,.136),(.172,.236,1),(.15,.128),
                   (.193,.048,1),(.111,.043)])
    lower = shape([(.052,-.023),(.098,.011),(.19,.027,1),(.141,-.043),(.154,-.117,1),(.09,-.084)])
    sk = Skin(BLUE,fin.fill(CORAL,upper),fin.fill(CORAL,lower),
              fin.line(DEEP,[(x,z) for x,z,*r in upper[:3]],.006*scale),fin.line(DEEP,[(x,z) for x,z,*r in lower[:3]],.006*scale),
              fin.line(DEEP,[(x,z) for x,z,*r in upper[3:]]+upper[:1],.004*scale))
    m.add(fin.part('gill.L',sk,bone='ear.L',tris=tris),both=True)


def motions(cw):
    if cw.name=='swim':
        return
    if cw.name=='idle':
        # 从正中开始，左看看右看看，尾巴摆三下
        for f in range(1,cw.span+2):
            a = 2*np.pi*(f-1)/cw.span
            add_turn(cw,'head',f,(0,0,1),36*np.sin(a))
            add_turn(cw,'tail1',f,(0,0,1),26*np.sin(3*a))
    if cw.name in ('cast','happy'):
        damp(cw,{'body':.75,'spine2':.55,'neck':.45,'head':.6})
    if cw.name == 'hit':
        damp(cw,{'body':.42,'spine2':.5,'neck':.7})       # 仰得太多前腿会被拉长
    if cw.name != 'faint':
        # 给两帧间的脚掌旋转留出余量
        dz = .004 if cw.name in ('walk','run','attack') else .002
        v = cw.info.local_vec('root',(0,0,dz))
        for f in range(1,cw.span+2):
            r = cw._slot('root',f)
            r['l'] = tuple(np.asarray(r['l'])+v)
        keep_up(cw,floor=.015)
    beat(cw,{'idle':6,'cast':3})
    if cw.name == 'happy':
        # 两对脚斜向划水，尾根到扇尾依次摆动
        a = _ClipWriter(cw.info,'swim',24,loop=True)
        for f in range(1,26,3):
            u = 2*np.pi*(f-1)/24
            a.set(f,'root',loc=(0,0,.102+.023*np.cos(2*u)))
            a.set(f,'body',rot=[((0,0,1),.102*np.sin(u))])
            a.set(f,'head',rot=[((0,0,1),-.137*np.sin(u-.49)),((1,0,0),.13)])
            for i,b in enumerate(cw.info.tails):
                a.set(f,b,rot=[((0,0,1),(.35+.074*i)*np.sin(u-.8*(i+1)))])
            for b,s in [('l',1),('r',-1)]:
                for j,v in [('f',1),('b',-1)]:
                    a.set(f,'leg.'+j+b,rot=[((1,0,0),.56+s*v*.46*np.cos(u)),
                                            ((0,1,0),-s*(.44+v*.19*np.sin(u)))])
        a._exact_bones.update(a._data)
        a.commit()


def paddle(m):
    # 尾鳍竖着一片，从尾梢两边包过来：上叶高、下叶短
    blade = Puff([(-.105,.0),(-.088,.055),(-.055,.145),(.015,.245),(.095,.296),(.165,.297),
                  (.19,.262),(.152,.158),(.133,.052),(.158,-.05),(.2,-.128),
                  (.178,-.168),(.09,-.182),(-.02,-.166),(-.075,-.12),(-.1,-.06)],at=(0,.440,.477),face=(1,0,0),
                 dir=(0,0,1),thick=.071,rim=.012)
    rays = [[(-.05,.055),(-.005,.16),(.075,.285)],[(-.02,.06),(.055,.17),(.17,.27)],
            [(0,.03),(.075,.075),(.145,.105)],[(0,-.03),(.07,-.035),(.147,-.03)],[(-.02,-.09),(.07,-.115),(.18,-.15)]]
    sk = Skin('#93e0ee',gradient('#5fb2d2',axis=(0,0,-1),lo=-.62,hi=-.27),
              *(blade.line(DEEP,ray,.0052,taper=False) for ray in rays),
              # 肉尾巴的边在鳍上描一道，看得出尾巴尖停在哪
              blade.line(DEEP,[(.012,-.172),(.052,-.06),(.046,.03),(.02,.085),(-.022,.066),(-.068,.008),(-.1,-.02)],.0055,taper=False))
    m.add(blade.part('fan',sk,bone='tail2',tris=324))


def build():
    m = Mon('puddlenewt',gait='quad',energy=.9,ear_soft=.48,tail_wag=.82,
            habit='ear_flick',plant=True,attack_style='lunge')
    FY, BY = -.165, .205
    quad_rig(m,hip=(0,.165,.318),chest=(0,-.17,.37),neck=(0,-.28,.529),
             top=(0,-.37,.90),legs=(.152,FY,BY,.285),tail=[TAIL[0],TAIL[2],TAIL[4]])
    c = Clay(k=.043)
    c.tube([(0,.19,.312),(0,.075,.312),(0,-.06,.322),(0,-.175,.364)],
           r=[.162,.168,.176,.172],bones=['body','spine2'],name='torso')
    c.ell((0,-.195,.335),(.172,.19,.190),bone='spine2',name='chest')
    c.tube([(0,-.20,.378),(0,-.265,.471),(0,-.335,.569)],r=[.165,.145,.148],
           bone='neck',name='neck')
    # 尾巴和屁股是一整块皮，摆起来没有缝
    c.tube(TAIL,r=TAIL_R,bones=['tail1','tail2'],k=.05,name='tail')
    # 头：圆颅 + 往前伸的吻，额头从鼻子斜着往后收；眼睛落在朝外的坡上
    c.ell((0,-.352,.70),(.232,.205,.200),bone='head',name='head')
    c.ell((0,-.478,.640),(.176,.192,.112),bone='head',name='snout',k=.055)
    c.ell((0,-.462,.708),(.096,.150,.094),bone='head',name='bridge',k=.06)      # 鼻梁垫起来，侧面不凹成鸭嘴
    c.ell((0,-.395,.605),(.236,.190,.112),bone='head',name='jaw')
    c.ell((.140,.20,.215),(.084,.112,.116),bone='leg.bl',both=True,k=.06,name='hip.L')
    lines = []
    for j,x,y,tx,tz,tr in [('fl',.158,FY,.146,.292,.082),('bl',.186,BY,.140,.245,.080)]:
        b = 'leg.'+j
        c.tube([(tx,y,tz),(x-.004,y+.022,.150),(x+.004,y,.06)],
               r=[tr,.071,.062],bone=b,both=True,k=.028,name=b)
        c.ell((x+.005,y-.020,.044),(.079,.095,.043),bone=b,both=True,k=.023)
        for d in [-1,0,1]:
            c.ell((x+.005+d*.052,y-.083+.014*abs(d),.029),(.030,.058,.028),
                  rot=(0,0,22*d),bone=b,k=.009,both=True)
        lines += paw_toes((x+.005,y-.034,.037),(.088,.102,.034),spread=.68)
    # 头顶五颗：正中一颗大的；身上每边七颗，腰上那颗最大
    dots = []
    for x,y,a,r,t in [(0,-.455,.034,.050,0),(.108,-.455,.025,.034,20),(.050,-.535,.022,.026,0)]:
        v,n = c.surface((x,y,0),(0,0,1)); dots.append((v,n,a,r,t))
    side = []
    for y,z,a,r,t in [(-.135,.485,.034,.024,-12),(-.018,.468,.052,.034,-12),(-.080,.408,.034,.022,-8),
                      (.036,.395,.023,.017,-8),(.090,.432,.030,.020,-14),(.188,.408,.036,.022,0),(.285,.438,.024,.016,12)]:
        side.append((y,z,a,r,t))
    for y,z,a,r,t in side:
        v,n = c.surface((0,y,z),(1,0,0)); dots.append((v,n,a,r,t))
    core = [c.prim_id(n) for n in ('torso','chest','neck')]
    skin = Skin(BLUE,gradient('#388fbe',axis=(0,0,-1),lo=-.36,hi=-.06,alpha=.39),
                bib(BELLY,.132,prim=core),
                bib(BELLY,lambda y,z: np.interp(y,[.1,.24,.36,.44],[.132,.125,.085,.02]),prim=c.prim_id('tail'),dirn=(0,.5,-.87),cut=.02),
                patch(BELLY,shape='front',c=(0,-.36,0),depth=.035,prim=[c.prim_id(n) for n in ('head','snout','bridge','jaw','neck')],
                      poly=smooth_poly([(0,.40),(.128,.41),(.21,.51),(.225,.585),(.196,.645),(.168,.652),
                                        (.150,.622),(.126,.601),(.074,.594),(0,.607)],sym=True)),
                ovals(CORAL,dots,ring=EDGE),
                strokes(INK,lines,w=.007))
    body = m.add(c.build('body',skin,tris=2330,voxel=.008,face=False))
    face(m,body,at=(0,-.52,.722),style='bead',size=(.106,.128),gap=.153,tilt=TILT,
         pupil=INK,rim=INK,iris=DEEP,faint=False,cheek=None,mouth=None,skin_col=BLUE,
         blink=False,hit=False)
    lids(m,body,(0,-.52,.722),(.106,.128),.153,tilt=TILT,skin_col=BLUE,line_col=INK)
    eyes_paint(m,iris='#174768',pupil=INK,rim=INK,iris_r=.81,look=(-.151,-.029))
    m.add(face_draw(body,(0,-.66,.604),[
        ('line',[(-.155,.022),(-.13,-.002),(-.076,-.01),(0,.003),
                 (.076,-.01),(.13,-.002),(.155,.022)],.012,INK)],offset=.0044,n=8))
    # 鼻孔单独一小片，不然贴片的角会压住眼睛下沿
    m.add(face_draw(body,(0,-.66,.654),[('line',[(-.037,.006),(-.024,-.004)],.01,INK),
                                        ('line',[(.037,.006),(.024,-.004)],.01,INK)],name='nose',offset=.0044,n=4))
    gills(m,(.192,-.268,.717),1.05,279)
    paddle(m)
    clip_tweak(m,motions)
    return tex_dense(m,{'gill*':1.05,'fan':.85})
