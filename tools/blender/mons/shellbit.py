# 小壳蟹：水蓝团子、圆头触须、橘红螺壳
from kit import *

BLUE, DEEP, ICE, RED, INK = '#64c8f3', '#499cd3', '#d2f1fb', '#fe8d75', '#1a3b55'
RUST, NAVY = '#a5413b', '#286492'
MASK = [(0,.109),(.108,.15),(.132,.268),(.103,.446),(.177,.502),(.19,.582),
        (.165,.618),(.142,.685),(.101,.724),(.061,.714),(.024,.635),(0,.634)]


def whorl(center, radii, blue=False):
    # 极角按整圈取余，纬度从左右两面的卷心一直量到背脊
    def layer(ctx,col):
        x,y,z = ((ctx.pos-center)/radii).T
        lat = np.arctan2(np.hypot(y,z),np.sqrt(x*x+.002))
        angle = np.arctan2(z,y)
        phase = angle + 8.3*lat + .8
        d = np.arctan2(np.sin(phase),np.cos(phase)) / 8.3
        def tint(c,dist,soft=.012):
            t = aa_mask(dist,soft)[:,None]
            col[:] = col*(1-t)+rgb(c)*t
        tint('#5097c5' if blue else '#d36758',abs(d+.099)-.072,.102)
        tint('#a4e6fd' if blue else '#ffb59b',abs(d-.074)-.038,.053)
        tint(NAVY if blue else '#8d3830',np.maximum(abs(d)-.031,.055-lat),.012)
        if blue:
            # 星芒分布在两侧及后背，避开卷心
            for yy,zz,r in [(-.33,.59,.12),(-.66,.21,.074),(.13,.48,.087),
                            (.24,-.48,.098),(-.44,-.32,.09),(.89,.32,.068)]:
                tint('#efffff',np.sqrt(abs(y-yy))+np.sqrt(abs(z-zz))-np.sqrt(r),.036)
        return col
    return layer


def speckles(c,marks):
    pts=[]
    for x,z,r in marks:
        p,_ = c.surface((x,0,z),(0,-1,0))
        pts.append((*p,r))
    return spots(RED,pts,both=False,stretch=(1,1.5,1))


def feelers(m,body,pts,rs,fork=None,tris=190,rigid=False):
    bone='head' if rigid else 'ear.L'
    if not rigid:
        m.bone('ear.L','head',pts[0],pts[-1],both=True)
    def side(c):
        if fork:
            c.tube(fork,r=[rs[0],rs[0]*.91,rs[0]*.76],bone=bone,k=.013)
    x,y,z=pts[-1]
    sk=Skin(BLUE,gradient(DEEP,axis=(0,0,-1),lo=-z,hi=-pts[0][2]),
            spots('#acf0ff',[(x,y-rs[-1]*.79,z+rs[-1]*.48,rs[-1]*.38)],both=False))
    m.add(limb(body,pts,r=rs,bone=bone,name='ear.L',skin=sk,more=side,tris=tris,voxel=.006),both=True)


def build():
    m = Mon('shellbit',gait='biped',energy=1.04,ear_soft=1.21,habit='ear_flick',
            tail_wag=.66,attack_style='lunge',plant=True)
    m.bone('body',None,(0,0,.125),(0,-.052,.461))
    m.bone('head','body',(0,-.052,.461),(0,-.117,.801))
    m.bone('arm.L','body',(.122,-.063,.42),(.24,-.139,.258),both=True)
    m.bone('leg.L',None,(.121,-.003,.203),(.14,-.038,0),both=True)
    m.bone('tail1','body',(0,.132,.19),(.185,.469,.213))
    c=Clay(k=.045)
    c.ell((0,.004,.295),(.185,.192,.199),bone='body',name='belly')
    c.ell((0,-.047,.442),(.137,.137,.141),bone='body',name='neck')
    c.ell((0,-.122,.627),(.202,.183,.185),bone='head',name='head')
    c.ell((0,-.161,.56),(.205,.164,.113),bone='head',name='cheeks')
    c.ell((.128,-.025,.106),(.079,.091,.111),rot=(0,-11,0),bone='leg.L',name='leg.L',both=True,k=.024)
    sk=Skin(BLUE,gradient(DEEP,axis=(0,0,-1),lo=-.39,hi=-.024,alpha=.6),
            patch(ICE,shape='front',c=(0,0,0),depth=.019,poly=smooth_poly(MASK,sym=True),
                  prim=[c.prim_id(n) for n in ('belly','neck','head','cheeks')]),
            speckles(c,[(-.046,.78,.014),(-.008,.749,.025),(.049,.77,.015)]),
            spots(RED,[(.146,-.271,.566,.029),(.165,-.103,.123,.02),(.139,-.112,.073,.022),
                       (.194,.012,.097,.015),(.159,.048,.13,.018)],stretch=(1.19,1.28,.9)))
    body=m.add(c.build('body',sk,tris=1770,face=False))
    face(m,body,style='bead',at=(0,-.288,.638),gap=.095,size=(.067,.091),
         iris='#669fb9',pupil=INK,rim=INK,cheek=None,mouth=None,skin_col=ICE)
    m.add(face_draw(body,(0,-.326,.574),[
        ('line',[(-.051,.009),(-.043,-.006),(-.025,-.009),(0,.001),(.024,-.009),
                 (.043,-.006),(.051,.009)],.0075,INK)]))
    feelers(m,body,[(.103,-.095,.761),(.136,-.089,.863),(.131,-.116,.918),(.119,-.146,.941)],
            [.025,.032,.039,.054],tris=206)
    arm=limb(body,[(.121,-.067,.421),(.194,-.093,.343),(.24,-.135,.259)],
             [.047,.063,.053],skin=Skin(BLUE,gradient(DEEP,axis=(0,0,-1),lo=-.32,hi=-.204),
             spots(RED,[(.189,-.146,.359,.027),(.236,-.176,.316,.019),(.196,-.169,.305,.013),
                    (.233,-.062,.331,.021),(.183,-.037,.375,.018)],both=False),
             strokes(INK,[[(.203,-.178,.227),(.218,-.184,.25),(.242,-.19,.244)]],
                     w=.005,both=False)),tris=242)
    m.add(arm,both=True)
    m.add(limb(body,[(0,.102,.19),(.038,.253,.164),(.108,.38,.164),(.207,.493,.213)],
               [.097,.091,.064,.017],bone='tail1',name='tail',tris=260,
               skin=Skin(BLUE,gradient(DEEP,axis=(0,0,-1),lo=-.184,hi=-.12),
               patch(ICE,c=(.12,.37,.035),r=(.135,.23,.097)),
               spots(RED,[(.139,.357,.227,.022),(.163,.42,.218,.019),(.092,.411,.218,.018)],both=False))))
    center,radii=(0,.248,.501),(.226,.251,.278)
    s=Clay(k=.027)
    s.ell(center,radii,bone='body')
    s.ell((0,.252,.318),(.177,.216,.091),bone='body')
    m.add(s.build('shell',Skin(RED,whorl(center,radii),
                    spots('#ffc6b3',[(.114,.263,.738,.028),(.15,.246,.709,.012)])),
                  tris=899,face=False))
    return tex_dense(m,{'shell':1.32,'ear*':.76,'tail':.88})
