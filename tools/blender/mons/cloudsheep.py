# 云朵羊，角纹绕卷角一整圈，胁边两团云毛从根到稍分两节舒展
from kit import *
from kit.parts import _tube_mesh, _wrap_part
from kit.anim import _ClipWriter

FLEECE, WHITE, ICE, LINE = '#e4f1fa', '#fffdfb', '#add8f6', '#739dc4'
INK, PINK = '#405e7a', '#f59da5'


def flight(cw):
    if cw.name != 'happy':
        return
    a = _ClipWriter(cw.info, 'fly', 24, loop=True)
    for f in range(1,26):
        t = (f-1)*np.pi/12
        def turn(b, x=0, y=0, z=0):
            a.set(f, b, rot=[((1,0,0),np.radians(x)), ((0,1,0),np.radians(y)), ((0,0,1),np.radians(z))])
        a.set(f, 'root', loc=(0,0,.19+.029*np.cos(t)))
        turn('body', 3*np.sin(t))
        turn('head', -4*np.sin(t-.32))
        turn('tail1', 9*np.sin(t-.74))
        for s,k in [(1,'L'),(-1,'R')]:
            turn('wing.'+k, 33*np.cos(t), 0, -s*77)
            turn('wing.tip'+k, 23*np.cos(t-.67), 0, -s*8)
            turn('leg.f'+k.lower(), -29+6*np.sin(t))
            turn('leg.b'+k.lower(), 34+7*np.sin(t-.64))
    a.commit()


def clouds(m):
    # 收着时顺着身体两侧向后，底边三道圆弧，云顶凸起
    w = Puff([(-.037,-.036),(.008,-.05),(.042,-.011),(.042,.026,1),(.08,.051),
              (.076,.099,1),(.097,.144),(.072,.188),(.045,.19,1),(.043,.236),
              (.008,.252),(-.018,.235,1),(-.033,.28),(-.051,.276),(-.067,.203),
              (-.05,.162,1),(-.082,.104),(-.056,.039,1),(-.061,-.009)],
             at=(.222,-.078,.428), dir=(.28,1,-.032), face=(1,-.19,.36), thick=.101, rim=.014, size=1.13)
    bird_wing(m,w,Skin(WHITE,w.edge('#c3e6fa',.018)),wrist=.48,tris=249)


def build():
    m = Mon('cloudsheep', gait='quad', habit='look', tail_wag=.56, energy=.84, idle_sec=2.4)
    m.bone('body',None,(0,.185,.376),(0,-.157,.4))
    m.bone('head','body',(0,-.157,.4),(0,-.236,.932))
    m.bone('tail1','body',(0,.31,.41),(.095,.548,.586))
    for l,y in [('fl',-.153),('bl',.202)]:
        m.bone('leg.'+l,None,(.152,y,.268),(.152,y,0),both=True)
    c = Clay(k=.041)
    c.tube([(0,.159,.392),(0,.044,.39),(0,-.131,.4)], r=[.232,.24,.227],
           ry=[.221,.223,.22], bone='body', name='wool')
    c.ell((0,-.242,.746),(.25,.213,.216),bone='head',name='head')
    c.ell((0,-.33,.661),(.232,.177,.142),bone='head',name='chin')
    pr = (.057,.071,.036)
    for l,y in [('fl',-.153),('bl',.202)]:
        b='leg.'+l
        leg(c,(.15,y,.29),(.152,y,0),r=(.084,.045),paw=pr,bone=b)
        for dx,dy,dz,s in [(.049,0,.098,.046),(-.037,-.012,.094,.04),(.006,-.05,.103,.05),(0,.038,.102,.042)]:
            c.ell((.152+dx,y+dy,dz),(s,s,s*.88),bone=b,name='cuff.'+l,k=.011,both=True)
    # 前额一朵大卷，胸口的云团与侧面两朵相呼应
    for x,y,z,s in [(0,-.449,.867,.08),(.078,-.399,.914,.068),(.127,-.378,.873,.052),
                    (0,-.298,.938,.058),(.122,-.321,.499,.063),(.076,-.367,.436,.063),
                    (0,-.377,.401,.074),(.129,-.333,.376,.039)]:
        c.ell((x,y,z),(s,s*.88,s*.94),bone='head' if z>.7 else 'body',k=.014,both=x>0,name='curl')
    tail=Clay(k=.017)
    for x,y,z,s in [(0,.447,.516,.111),(.122,.544,.574,.119),(.043,.572,.659,.094),
                    (.177,.608,.694,.093),(.232,.553,.604,.093),(.113,.629,.522,.087),(.192,.524,.509,.071)]:
        tail.ell((x,y,z),(s,s,s),bone='tail1',k=.013,name='tail')
    hooves=[c.prim_id('paw.'+l) for l in ('fl','fr','bl','br')]
    skin=Skin(FLEECE,patch(WHITE,c=(0,-.433,.701),r=(.214,.214,.185)),
              patch(WHITE,c=(0,-.275,.375),r=(.165,.25,.207)),
              prim_color(hooves,'#9fcbea'),
              spiral(LINE,(0,-.48,.866),size=.052,turns=1.13,thick=.073,depth=.09))
    body=m.add(c.build('body',skin,tris=2040,face=False,voxel=.01))
    m.add(tail.build('tail',Skin(WHITE,gradient('#bce0f9',axis=(0,0,-1),lo=-.645,hi=-.455),
                      spiral(LINE,(.259,.513,.594),size=.049,turns=1.07,thick=.069,dir=(1,0,0),depth=.095),
                      spiral(LINE,(.104,.636,.552),size=.044,turns=1.03,thick=.069,dir=(0,1,0),depth=.079)),tris=349,face=False))
    face(m,body,style='bead',at=(0,-.455,.724),size=(.074,.097),gap=.101,
         pupil=INK,iris='#a6d9f3',rim=INK,mouth=None,cheek=None,skin_col=WHITE)
    eyes_paint(m,iris='#638cac',pupil=INK,rim=INK,iris_r=.81,look=(-.11,.01))
    m.add(face_draw(body,(0,-.505,.641),[
        ('fill',[(-.038,-.004),(0,-.017),(.051,0),(.026,-.041),(0,-.045)],INK),
        ('oval',(.006,-.032,.02,.009),'#e98984'),
        ('line',[(-.061,.01),(-.044,-.006),(-.02,-.012),(0,0),(.027,-.012),(.061,.009)],.007,INK),
        ('line',[(0,0),(0,.033)],.007,INK),
        ('fill',[(-.031,.046),(0,.043),(.031,.046),(0,.018)],'#b46173'),
        ('fill',[(-.025,.042),(0,.039),(.025,.042),(0,.024)],PINK)]))
    horn=[(.144,-.299,.841),(.218,-.308,.908),(.299,-.276,.912),(.354,-.236,.853),
          (.369,-.225,.764),(.348,-.257,.692),(.313,-.335,.648),(.278,-.409,.728)]
    mesh=_tube_mesh(horn,[.06,.077,.072,.063,.051,.039,.025,.004],segs=9,samples=16,round_cap=0)
    m.add(_wrap_part('horn.L',*mesh,Skin(ICE,stripes(LINE,count=6,width=.079,u0=.05,u1=.95),
          top_light(.45,col='#e3f8ff')),bone='head'),both=True)
    ear=Puff([(-.033,-.023),(.031,-.018),(.042,.059),(.016,.128),(-.008,.139),(-.031,.097),(-.045,.036)],
             at=(.186,-.345,.768),dir=(1,-.17,-.17),thick=.057,rim=.01)
    m.add(ear.part('ear.L',Skin(FLEECE,ear.line(LINE,[(-.008,.01),(-.015,.059),(.005,.114)],.007,
                     sides='front')),bone='head',tris=98),both=True)
    clouds(m)
    tex_dense(m,{'horn*':.71,'ear*':.64,'tail':.71,'wing*':.68})
    return clip_tweak(m,flight)
