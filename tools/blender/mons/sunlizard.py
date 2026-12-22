# 太阳蜥，五片琥珀色冠鳞，宽嘴笑。尾巴按弧长排金纹，浅色腹线从下颌延续到尾梢
from kit import *
from kit.parts import _tube_mesh, _wrap_part

RED, CREAM, GOLD, INK = '#fa7844', '#ffda9c', '#ffcb40', '#53241a'
FACE = [(0,.419),(.164,.464),(.227,.545),(.22,.611),(.188,.635),
        (.174,.704),(.149,.743),(.102,.749),(.066,.712),(.047,.646),(0,.656)]
TAIL = [(0,.19,.279),(-.073,.353,.231),(-.278,.428,.191),(-.497,.437,.155),
        (-.607,.349,.12),(-.624,.19,.099),(-.572,.037,.087),(-.465,-.094,.075),
        (-.389,-.215,.056),(-.359,-.323,.023)]
R = [.134,.111,.087,.073,.063,.054,.047,.032,.021,.006]


def crest(m):
    for i,(y,z,dy,h) in enumerate([(-.429,.777,.34,.122),(-.35,.828,.54,.15),
                                   (-.249,.829,.71,.13),(-.155,.797,.93,.115),(-.096,.739,1.27,.103)]):
        scale=Puff([(-.39,-.17),(-.39,.41),(-.23,.81),(.06,1),(.31,.74),(.44,.15),(.31,-.19)],
                   at=(0,y,z),dir=(0,dy,1),face=(1,-.18,0),size=h,thick=h*.63,rim=h*.086)
        m.add(scale.part(f'crest{i}',Skin('#f9bd39',scale.edge('#bf7124',.093*h),
                   scale.along('#ffe17a',.59,.94)),bone='head',tris=78))


def build():
    m=Mon('sunlizard',gait='quad',idle_sec=2.18,habit='tail_wag',tail_wag=.35,energy=.9,attack_style='swipe')
    m.bone('body',None,(0,.154,.293),(0,-.174,.405))
    m.bone('head','body',(0,-.174,.405),(0,-.256,.831))
    for b,y in [('fl',-.156),('bl',.155)]:
        m.bone('leg.'+b,None,(.17,y,.243),(.188,y,0),both=True)
    m.bone('tail1','body',TAIL[0],TAIL[3])
    m.bone('tail2','tail1',TAIL[3],TAIL[5])
    m.bone('tail3','tail2',TAIL[5],TAIL[8])
    m.bone('arm.L','body',(.173,-.218,.425),(.24,-.347,.28),both=True)
    c=Clay(k=.056)
    c.ell((0,.083,.299),(.247,.327,.214),bone='body',name='rump')
    c.ell((0,-.15,.332),(.252,.239,.252),bone='body',name='chest')
    c.ell((0,-.254,.653),(.249,.232,.211),bone='head',name='head')
    c.ell((0,-.313,.574),(.255,.195,.147),bone='head',name='jaw')
    c.ell((0,-.417,.598),(.167,.098,.071),bone='head',name='snout')
    c.ell((.191,.156,.182),(.105,.122,.13),bone='leg.bl',both=True,k=.027,name='hip.L')
    pr=(.083,.103,.04)
    for y,l in [(-.156,'fl'),(.155,'bl')]:
        leg(c,(.165,y,.242),(.188,y,0),r=(.082,.058),paw=pr,bone='leg.'+l)
        for j in (-1,0,1):
            mesh=_tube_mesh([(.188+.043*j,y-.092,.042),(.188+.049*j,y-.13,.034),
                             (.188+.056*j,y-.164+.012*abs(j),.009)],[.022,.02,.002],
                             segs=5,samples=3,round_cap=0)
            m.add(strip_decal(_wrap_part(f'claw{j}.'+l,*mesh,Skin(CREAM),bone='leg.'+l)),both=True)
    head=[c.prim_id(n) for n in ('head','jaw','snout')]
    back=[c.prim_id(n) for n in ('rump','chest')]
    skin=Skin(RED,gradient('#c6442a',axis=(0,0,-1),lo=-.38,hi=0,alpha=.68),
              patch(CREAM,shape='front',c=(0,0,0),poly=smooth_poly(FACE,sym=True),depth=.02,prim=head),
              patch(CREAM,c=(0,-.202,.235),r=(.205,.299,.387),prim=back),
              patch(CREAM,c=(0,.053,.059),r=(.181,.354,.125),prim=back),
              spots(GOLD,[(.033,-.472,.719,.017),(.086,-.399,.791,.024),(.157,-.345,.766,.021),
                          (.205,-.41,.658,.02)],stretch=(1,2,.86),prim=head),
              spots(GOLD,[(.29,.133,.214,.026),(.273,.222,.169,.022),(.292,.136,.153,.011),
                          (.242,-.168,.166,.022),(.235,-.204,.129,.014)],stretch=(1.47,1,1.25)),
              tube_bands(GOLD,Path([(0,-.175,.328,.25),(0,.091,.302,.22),(0,.335,.269,.127)]),
                         [.36,.535,.72,.891],[(0,(0,0,-1)),(1,(0,0,-1))],reach=78,w=.029,prim=back))
    body=m.add(c.build('body',skin,tris=1710,face=False))
    face(m,body,at=(0,-.461,.685),gap=.128,size=(.109,.129),style='bead',
         iris='#f88935',pupil=INK,rim=INK,skin_col=CREAM,mouth=None,cheek=None)
    eyes_paint(m,iris='#c35625',pupil=INK,rim=INK,iris_r=.83,look=(-.075,.022))
    m.add(face_draw(body,(0,-.539,.588),[
        ('fill',[(-.133,.014),(-.069,-.004),(.04,.006),(.129,.012),
                 (.072,-.065),(.019,-.087),(-.048,-.069)],INK),
        ('fill',[(-.109,.001),(-.06,-.014),(.026,-.004),(.113,.002),
                 (.058,-.061),(.013,-.076),(-.044,-.061)],'#813536'),
        ('fill',[(-.062,-.04),(-.023,-.026),(.024,-.031),(.061,-.055),
                 (.019,-.075),(-.027,-.066)],'#ff8775'),
        ('line',[(-.149,.003),(-.139,.015),(-.122,.019)],.009,INK),
        ('line',[(.12,.022),(.133,.015),(.141,.003)],.009,INK),
        ('line',[(-.04,.045),(-.032,.042),(-.026,.034)],.008,INK),
        ('line',[(.026,.034),(.032,.042),(.04,.045)],.008,INK)],offset=.0058))
    for j in (-1,1):
        whisk=_tube_mesh([(.191,-.419,.601+j*.013),(.239,-.452,.6+j*.019),(.274,-.467,.598+j*.025)],
                         [.005,.004,.001],segs=5,samples=3,round_cap=0)
        m.add(strip_decal(_wrap_part(f'whisker{j}.L',*whisk,Skin(INK),bone='head',line=.14)),both=True)
    def fingers(c):
        for j in (-1,0,1):
            c.tube([(.241+.025*j,-.347,.311),(.237+.035*j,-.391,.249+.013*abs(j))],
                   r=[.025,.013],bone='arm.L',k=.005)
    arm=Skin(RED,band_layer(GOLD,(.46,.38,1),[(.287,.307),(.343,.367)]))
    m.add(limb(body,[(.163,-.193,.431),(.238,-.27,.368),(.237,-.356,.3)],
          r=[.069,.073,.046],skin=arm,more=fingers,tris=213),both=True)
    tail=Path([(*p,r) for p,r in zip(TAIL,R)])
    down=[(0,(0,0,-1)),(1,(0,0,-1))]
    sk=Skin(RED,tube_belly(CREAM,tail,down,width=54),
            tube_bands(GOLD,tail,[.19,.326,.461,.592,.708,.826],down,reach=96,w=.023))
    mesh=_tube_mesh(TAIL,R,segs=9,samples=25,round_cap=0)
    m.add(_wrap_part('tail',*mesh,sk,bones=['tail1','tail2','tail3'],dense=.82))
    crest(m)
    tex_dense(m,{'crest*':.69,'arm*':.82})
    return m
