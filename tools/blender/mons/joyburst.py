# 欢乐焰，炮身高 245，口宽 182，脚长 89、脚踝宽 46，四束金光托着四颗星
from kit import *
from mons.jumprope import ground_contact
from kit.parts import _tube_mesh, _wrap_part

RED, LIGHT, INK = '#ff8069', '#fff3f6', '#6a1c20'
PINK, GOLD, HONEY = '#ff608e', '#ffda5f', '#ef9a32'
Z=(0,0,1)


def burst(m):
    # 从炮口朝四面散开：每一束带着它的星往前或往后斜，侧面看也是一把散开的火花
    # 骨头的根埋在炮口下面：倒下时火花缩成一点，正好藏进炮身，盖面上不留黑点
    m.bone('prop.burst','head',(0,0,.66),(0,0,.966))
    def add(p):
        p.loose=True
        p.glow=.59
        p.line=.49
        m.add(p)
    for i,(x,z,r,tilt,y) in enumerate([(-.2565,.9551,.0517,.3937,.17),(.1012,1.0811,.0495,-.2925,-.045),
                                      (.2666,.9619,.054,.1125,-.2),(.36,.7673,.0506,-.315,.2)]):
        ring=[(r*np.sin(a)*k,r*np.cos(a)*k) for j,a in enumerate(np.arange(10)*np.pi/5+tilt)
              for k in [1 if j%2==0 else .61]]
        puff=Puff(ring,at=(x,y,z),dir=Z,face=(-.5,-1,0),thick=.0371,rim=.0067)
        add(puff.part('star'+str(i),Skin(GOLD,puff.edge(HONEY,.0067)),bone='prop.burst',tris=158))
    for j,(pts,r) in enumerate([
        ([(-.1103,.7751),(-.1339,.8156),(-.1969,.891)], [.0067,.018,.0281]),
        ([(.0045,.7785),(-.0067,.837),(.0067,.9304),(.0517,1.0069)], [.0067,.0191,.0281,.0315]),
        ([(.0754,.7942),(.1192,.8651),(.189,.9169)], [.0067,.0202,.027]),
        ([(.1822,.7594),(.2194,.7762),(.2599,.7886)], [.0067,.0191,.0247]),
        ([(-.0439,.7751),(-.0585,.7976),(-.0563,.8167)],[.0056,.0135,.0158]),
        ([(.0596,.8955),(.072,.9236),(.0877,.927)],[.0056,.0146,.0146]),
        ([(.1552,.8044),(.1777,.828),(.2036,.8325)],[.018,.0202,.0135]),
        ([(.3251,.9034),(.3454,.9292),(.3803,.936)],[.0056,.0169,.0158]),
        ([(.2858,.7425),(.3116,.7223),(.333,.6964)],[.0135,.0158,.0169])]):
        lean=[.55,-.1,-.62,1.9,.95,-.75,-.9,-.5,1.5][j]
        path=[(x,(.02 if lean>0 else -.02)+lean*(z-.755),z) for x,z in pts]
        mesh=_tube_mesh(path,r,segs=8,samples=6 if j<4 else 3,round_cap=.62 if j<4 else 0)
        add(_wrap_part('flash'+str(j),*mesh,Skin(HONEY,tip(GOLD,start=.12,soft=.48)),bone='prop.burst'))
    for j,(x,z,y) in enumerate([(-.108,.8629,.0),(-.0619,.909,.07),(.1462,.9922,.09)]):
        p=lathe_part('dot'+str(j),Skin(GOLD),[(z-.018,0),(z-.0135,.0119),(z,.018),(z+.0135,.0119),(z+.018,0)],
                     c=(x,y),segs=10,bone='prop.burst')
        add(strip_decal(p,bins=5))


def cheer(cw):
    # 收拳、上勾，喷出的星束到最高点后再落回炮口上方
    if cw.name in ('walk','attack'):
        cw._exact_bones.update(cw.info.legs)
    for f in range(1,cw.span+2):
        u=(f-1)/cw.span
        hit=np.sin(np.pi*u)**5
        k={'cast':.24,'attack':.13,'happy':.18}.get(cw.name,0)*hit
        if cw.name!='faint':
            cw.set(f,'prop.burst',rot=[((0,1,0),.067*np.sin(2*np.pi*u))],
                   loc=(0,0,.009*np.sin(4*np.pi*u)+k*.21),scale=1+k+.041*np.sin(4*np.pi*u))
            for s,side in [(1,'L'),(-1,'R')]:
                swing=.55*s*np.sin(2*np.pi*u) if cw.name in ('walk','run') else .09*np.sin(4*np.pi*u)
                # 举拳：先往外张开再往上，拳头不进炮身；出拳：整只手往前送
                lift=hit*{'cast':.38,'happy':.42,'hit':-.56}.get(cw.name,0)
                away=hit*{'cast':.05,'happy':.055}.get(cw.name,0)
                jab=hit if cw.name=='attack' and s==1 else 0
                punch=.92*jab-(.24*hit if cw.name=='attack' and s==-1 else 0)
                cw.set(f,'arm.'+side,rot=[(Z,-s*(swing+punch)),((0,1,0),-s*lift)],loc=(s*(away+.03*jab),-.105*jab,.4*away+.02*jab))
        # 挤眼、晕眼的时候，眼睛下面的笑线缩进身子里
        gone=(cw.name=='hit' and 2<=f<=11) or (cw.name=='faint' and f>=11)
        cw.set(f,'prop.smile',rot=[((0,1,0),0.)],loc=(0,0,0),scale=.02 if gone else 1.)
        # 炮管中段柔弯，不能让筒口折到胸星上
        cw.set(f,'head',rot=[((1,0,0),.045*np.sin(2*np.pi*u))])


def build():
    m=Mon('joyburst',gait='biped',energy=1.04,attack_style='lunge',faint_props='shrink',faint_dir='back')
    m.bone('body',None,(0,0,.1687),(0,0,.4444))
    m.bone('head','body',(0,0,.4444),(0,0,.7144))
    m.bone('prop.smile','head',(0,-.14,.6),(0,-.14,.63))
    m.bone('leg.L',None,(.0844,0,.1811),(.1103,0,0),both=True)
    m.bone('arm.L','body',(.1395,0,.4095),(.2756,-.0394,.5018),both=True)
    sk=Skin(RED,gradient('#d64440',axis=(0,0,-1),lo=-.4612,hi=-.0979,alpha=.72),
            patch(LIGHT,shape='front',c=(0,-.07,.305),r=(.1136,.1535),depth=.0112),
            band_layer('#ffb296',Z,[(.6964,.7087)]))
    prof=[(.1485,0),(.1541,.0585),(.1766,.099),(.2205,.1226),(.2666,.135),(.3499,.1496),(.4219,.162),
          (.4793,.1744),(.5591,.189),(.6323,.2036),(.6705,.2104),(.6953,.2092),(.7121,.1924),(.72,.1507),(.7256,0)]
    body=m.add(lathe_part('body',sk,prof,segs=32,sy=1.))
    w=smoothstep(.3814,.495,body.v[:,2])
    body.w={'body':1-w,'head':w}
    face(m,body,style='bead',at=(0,-.19,.6215),gap=.0776,size=(.0484,.054),
         pupil=INK,rim=INK,iris='#913833',skin_col=RED,cheek=None,mouth=None)
    # 笑眯眯的下眼皮：一条细线托着眼睛，两头伸出去
    pts=[]
    for x,z in [(.05,.5965),(.064,.6015),(.082,.603),(.099,.601),(.112,.598)]:
        q,_=on_surface(body,(0,0,z),(x,-np.sqrt(.19**2-x*x),0))
        pts.append((q[0]*1.012,q[1]*1.012,z))
    m.add(_wrap_part('smile.L',*_tube_mesh(pts,[.0025,.0048,.0052,.0048,.0025],segs=4,samples=6,round_cap=0),
                     Skin(INK),bone='prop.smile',line=0.),both=True)
    m.add(face_draw(body,(0,-.185,.5501),[
        ('fill',[(-.1001,.0202),(0,.0101),(.0956,.0281),(.0788,-.027),(.0169,-.072),(-.0619,-.0563)],INK),
        ('fill',[(-.0866,.0101),(0,0),(.0855,.0169),(.0596,-.0315),(.0067,-.0619),(-.0563,-.0473)],'#913634'),
        ('fill',[(-.0776,.0112),(0,.0045),(.0776,.0191),(.0495,-.0023),(-.0191,-.0146),(-.0653,-.0067)],'#fff4df'),
        ('fill',[(-.036,-.0574),(.0056,-.036),(.0529,-.036),(.0315,-.054),(.0023,-.063)],'#ff8885'),
        ('line',[(.0743,.0338),(.0922,.0292),(.1057,.0124)],.0101,INK)]))
    crest=Puff([(.0698*np.sin(a)*k,.0698*np.cos(a)*k) for j,a in enumerate(np.arange(10)*np.pi/5)
                for k in [1 if j%2==0 else .61]],at=(0,-.1535,.3476),dir=(0,-.13,1),face=(0,-1,-.13),thick=.0473,rim=.0079)
    badge=m.add(crest.part('badge',Skin(PINK,crest.edge('#9e2149',.012)),bone='body',tris=230))
    badge.line=0.
    foot=Clay()
    foot.tube([(.0776,0,.18),(.0945,0,.1103),(.1024,-.0112,.0551)],r=[.0506,.0563,.0585],bone='leg.L')
    foot.ell((.1237,-.0461,.0394),(.0765,.0922,.0394),bone='leg.L',k=.0247)
    m.add(foot.build('boot.L',Skin(RED),face=False,tris=282,voxel=.0079),both=True)
    arm=Clay(k=.0169)
    arm.tube([(.1249,0,.4106),(.207,-.009,.4084),(.2588,-.0247,.4399),(.2835,-.0427,.4973)],
             r=[.0405,.0461,.0517,.0461],bone='arm.L')
    arm.ell((.27,-.0743,.5108),(.0495,.0517,.0506),bone='arm.L')
    m.add(arm.build('arm.L',Skin(RED,strokes('#af3d35',[[(.2351,-.1012,.5096),(.2531,-.1103,.4781),
              (.288,-.0967,.4657),(.3161,-.0821,.477)]],w=.009,depth=.045,both=False)),face=False,tris=290,voxel=.0079),both=True)
    burst(m)
    clip_tweak(m,cheer)
    return clip_tweak(m,ground_contact)
