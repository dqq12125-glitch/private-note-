# 钢角犀，分节弯角、圆耳朵和尾巴上沉甸甸的钢球
from kit import *
from kit.parts import _tube_mesh, _wrap_part

COAT, PALE, INK, DEEP = '#8b9fa8', '#dae5eb', '#2b3942', '#526671'
EYE, IRIS = '#3e2748', '#835a89'
MASK = [(0,.393), (.132,.415), (.204,.47), (.201,.523), (.169,.609),
        (.137,.671), (.083,.668), (.053,.628), (.04,.545), (0,.568)]
TAIL = [(0,.298,.307),(-.056,.421,.283),(-.135,.512,.295),(-.222,.567,.359),(-.25,.577,.466)]


def horn(m):
    # 光亮的纵向反射在环缝处中断，角背也保留一道反光
    def sheen(ctx,col):
        x,y,z=ctx.pos.T
        a=np.arctan2(x,y-np.interp(z,[.695,.796,.897,1.],[-.383,-.424,-.428,-.393]))
        h=z-.19*(y+.421)
        def layer(c,d,w):
            t=aa_mask(d,w)[:,None]
            col[:]=col*(1-t)+rgb(c)*t
        layer('#788698',np.cos(3*a+.29)+.06,.59)
        layer('#f8fbff',abs(np.sin(a-.55))-.179,.043)
        layer('#5d6c79',z-.716,.004)
        for v in [.775,.858,.929]:
            layer('#f6f9fd',abs(h-v-.007)-.005,.002)
            layer('#536270',abs(h-v)-.004,.002)
        return col
    pts=[(0,-.361,.665),(0,-.402,.73),(0,-.426,.82),(0,-.425,.908),(0,-.398,.984),(0,-.387,1)]
    mesh=_tube_mesh(pts,[.055,.061,.051,.037,.016,.005],segs=12,samples=12,round_cap=0)
    m.add(_wrap_part('horn',*mesh,Skin('#bbc5d1',sheen),bone='head'))


def build():
    m=Mon('steelhorn',gait='quad',energy=.87,heaviness=1.22,plant=True,habit='tail_wag',
          attack_style='lunge',ear_soft=.73,tail_wag=.58)
    quad_rig(m,hip=(0,.203,.3),chest=(0,-.169,.368),neck=(0,-.246,.456),
             top=(0,-.265,.776),legs=(.154,-.17,.204,.281),tail=[TAIL[0],TAIL[2],TAIL[4]])
    c=Clay(k=.057)
    c.ell((0,.09,.316),(.237,.316,.206),bone='body',name='rump')
    c.ell((0,-.128,.333),(.222,.238,.218),bone='spine2',name='chest')
    c.ell((0,-.218,.451),(.184,.173,.174),bone='neck',name='neck')
    c.ell((0,-.272,.596),(.219,.199,.194),bone='head',name='head')
    c.ell((0,-.372,.502),(.213,.15,.119),bone='head',name='muzzle',k=.044)
    for j,y in [('fl',-.17),('bl',.204)]:
        b='leg.'+j
        c.ell((.152,y,.221),(.105,.119,.153),bone=b,both=True,name='hip.'+j,crease=.54,k=.029)
        c.tube([(.152,y,.23),(.16,y+.016,.124),(.157,y-.003,.056)],
               r=[.089,.069,.067],bone=b,both=True,name=b)
        c.ell((.157,y-.019,.048),(.071,.084,.049),bone=b,k=.026,both=True,name='foot.'+j)
        for t in [-1,0,1]:
            nail=lathe_part('toe'+str(t)+'.'+j,Skin(PALE),[(.003,0),(.004,.019),(.025,.016),(.041,0)],
                            c=(.157+t*.037,y-.093+.014*abs(t)),sy=1.34,segs=6,bone=b)
            m.add(strip_decal(nail,bins=6),both=True)
    spots3=[]
    for y,z,r in [(.054,.458,.026),(.134,.477,.014),(.118,.42,.021),(.178,.449,.016),
                  (.206,.411,.015),(.265,.398,.012),(-.231,.14,.017),(-.238,.096,.012),
                  (-.199,.117,.011),(.297,.305,.014),(.317,.337,.011)]:
        p,_=c.surface((0,y,z),(1,0,0))
        spots3.append((*p,r))
    skin=Skin(COAT,gradient('#617782',axis=(0,0,-1),lo=-.4,hi=-.018,alpha=.43),
              patch(PALE,c=(0,-.132,.201),r=(.186,.475,.266),prim=[c.prim_id(j) for j in ('rump','chest','neck')]),
              patch(PALE,shape='front',c=(0,-.315,0),poly=smooth_poly(MASK,sym=True),depth=.02),
              spots(DEEP,spots3,stretch=(1,1.29,.87)))
    body=m.add(c.build('body',skin,tris=2120,face=False))
    face(m,body,style='bead',at=(0,-.43,.584),gap=.1,size=(.077,.103),tilt=4,iris=IRIS,
         pupil=EYE,rim=EYE,cheek=None,mouth=None,skin_col=PALE)
    marks=[('line',[(-.084,.006),(-.05,-.016),(0,-.024),(.05,-.016),(.084,.006)],.01,INK),
           ('oval',(0,.061,.024,.007),'#fcffff')]
    for s in [-1,1]:
        marks.extend([('line',[(s*.075,.012),(s*.084,.008),(s*.091,0)],.009,INK),
                      ('line',[(s*.029,.032),(s*.036,.041)],.012,'#718492')])
    m.add(face_draw(body,(0,-.513,.483),marks))
    horn(m)
    e=Puff([(-.034,-.018),(-.054,.047),(-.035,.097),(.012,.112),(.051,.08),(.05,.029),(.021,-.008)],
           at=(.139,-.258,.714),dir=(.69,0,1),face=(.33,-1,0),thick=.061,rim=.014,cup=.21)
    m.bone('ear.L','head',e.at(0,0),e.at(0,.09),both=True)
    m.add(e.part('ear.L',Skin(COAT,e.fill('#697e8b',[(-.028,.006),(-.04,.054),(-.014,.092),(.028,.078),(.033,.029)],
                 sides='front'),e.line(INK,[(-.025,.013),(-.03,.059),(-.009,.087)],.006,sides='front')),
                 bone='ear.L',tris=149),both=True)
    # 脊甲在肩部结束，后半排从臀部重新开始，背中央留给骑手
    for i,(y,h,b) in enumerate([(-.2,.085,'head'),(-.127,.077,'head'),(-.056,.066,'spine2'),
                                (.196,.058,'body'),(.26,.054,'body'),(.319,.043,'body')]):
        p,_=c.surface((0,y,0),(0,0,1))
        mesh=_tube_mesh([p-(0,0,.029),p+(0,.007,.014),p+(0,.025,h)], [.04,.036,.006],segs=7,samples=4,round_cap=0)
        m.add(strip_decal(_wrap_part(f'plate{i}',*mesh,Skin(DEEP,tip('#869ca6',start=.56,soft=.38)),bone=b),bins=10))
    path=Path(TAIL)
    sk=Skin(COAT,tube_belly(PALE,path,[(0,(0,0,-1)),(1,(0,1,-.1))],width=50),
            spots(DEEP,[(-.12,.489,.347,.016),(-.165,.531,.362,.012)],both=False))
    m.add(limb(body,TAIL,r=[.08,.066,.052,.033,.017],bones=['tail1','tail2'],skin=sk,tris=264,name='tail'))
    for i in range(2):
        p=path.at(.37+i*.19)
        mesh=_tube_mesh([p+(0,0,.035),p+(0,.011,.066),p+(0,.026,.092)], [.021,.019,.004],segs=6,samples=4,round_cap=0)
        m.add(strip_decal(_wrap_part(f'spur{i}',*mesh,Skin(DEEP),bone='tail'+str(i+1)),bins=6))
    ball=lathe_part('club',Skin(DEEP,spots('#afbfca',[(-.289,.533,.565,.029),(-.308,.528,.536,.009),(-.209,.526,.555,.019)],both=False)),
          [(.516+.077*np.sin(a),.077*np.cos(a)) for a in np.linspace(-np.pi/2,np.pi/2,9)],
          c=(-.25,.577),segs=13,bone='tail2')
    m.add(ball)
    return tex_dense(m,{'plate*':.57,'ear*':.8,'tail':.8,'club':.75})
