# 墨墨鱼和夜光乌贼的脸斑、三点斑和扇鳍按同一套比例缩放
from kit import *

BLUE, MILK, INK, FIN = '#3b4d99', '#c3c9e4', '#121e49', '#556fb0'
MASK = [(0,.476),(.131,.494),(.207,.554),(.222,.638),(.197,.717),
        (.145,.761),(.072,.759),(0,.716)]


def mantle(m, night=False):
    s = .79 if night else 1
    h = .177 if night else 0
    def pos(x,y,z):
        return (x*s,y*s,z*s+h)
    m.bone('body',None,pos(0,0,.135),pos(0,0,.53))
    m.bone('head','body',pos(0,0,.53),pos(0,0,.9))
    m.bone('arm.L','body',pos(.314,-.119,.394),pos(.407,-.193,.242),both=True)
    c = Clay(k=.054*s)
    c.bean([(z*s+h,x*s,y*s) for z,x,y in [(.061,0,0),(.294,.37,.337),
            (.361,.371,.34),(.59,.321,.306),(.632,.314,.298),(.91,0,0)]],
            bones=['body','head'],name='body')
    c.ell(pos(0,-.076,.576),(.314*s,.264*s,.123*s),bone='head',name='cheeks')
    if not night:
        m.bone('leg.L',None,(.168,0,.164),(.18,-.029,0),both=True)
        c.ell((.172,-.031,.104),(.11,.132,.104),bone='leg.L',both=True,name='foot.L',k=.037)

    # 每组三粒由表面采样定位，从脸颊往后错落排到背脊两旁
    dots = []
    for a,z in [(49,.556),(88,.505),(134,.56),(162,.474)]:
        for da,dz,r in [(0,.027,.016),(-4,-.019,.018),(5,-.012,.012)]:
            t = np.radians(a+da)
            p,n = c.surface(pos(0,0,z+dz),(np.sin(t),-np.cos(t),0))
            dots.append((*p,s*r))
    halo = [spots('#5fbafa',[(x,y,z,r+.017) for x,y,z,r in dots],soft=.018,alpha=.84)] if night else []
    skin = Skin(BLUE,gradient('#283779',axis=(0,0,-1),lo=-.53,hi=-.03,alpha=.47),
                patch(MILK,shape='front',c=(0,0,h),poly=smooth_poly([(x*s,z*s) for x,z in MASK],sym=True),depth=.02),
                patch(MILK,c=pos(0,-.266,.226),r=(.216*s,.247*s,.178*s)),
                *halo,spots('#15172c',dots,soft=.002))
    body = m.add(c.build('body',skin,tris=1180 if night else 2010,face=False))
    face(m,body,at=pos(0,-.309,.635),size=(.095*s,.111*s),gap=.122*s,style='bead',
         iris='#33488a',pupil=INK,rim=INK,cheek=None,mouth=None,skin_col=MILK)
    if night:
        eyes_cut(m,iris='#283d7f',pupil=INK,rim=INK,cut=.56,slope=1.08,line=.18)
        shapes = [('oval',(0,.019,.018,.009),'#696681'),
                  ('line',[(-.029,-.01),(-.018,-.019),(0,-.022),(.017,-.018),(.03,-.009)],.0075,INK)]
    else:
        shapes = [('fill',[(-.04,.017),(0,.02),(.04,.017),(.029,-.022),(0,-.032),(-.029,-.021)],INK),
                  ('oval',(.004,-.008,.023,.014),'#ee8b83')]
    m.add(face_draw(body,pos(0,-.343,.579),shapes))

    e = Puff([(-.051,-.041),(-.016,.062),(.063,.139),(.135,.157),(.132,.103),
              (.151,.057),(.129,.014),(.122,-.029),(.049,-.052)],
             at=pos(.192,-.055,.795),face=(.38,-1,0),thick=.067,rim=.012,cup=.08,size=s)
    if not night:
        m.bone('ear.L','head',e.at(0,0),e.at(.104,.118),both=True)
    m.add(e.part('ear.L',Skin(FIN,e.edge('#7794d9',.012),
          e.line(INK,[(.003,.004),(.05,.088),(.13,.154)],.008),
          e.line(INK,[(.031,-.006),(.068,.035),(.113,.059)],.006),
          e.line(INK,[(.05,-.026),(.084,-.011),(.113,-.009)],.006)),
          bone='head' if night else 'ear.L',tris=148 if night else 272),both=True)
    d = Puff([(-.143,-.055),(-.1,.053),(-.03,.115),(.048,.134),(.063,.068),(.112,-.045)],
             at=pos(0,-.078,.873),face=(1,-.42,0),thick=.104,rim=.017,size=1.05*s)
    m.add(d.part('crest',Skin(BLUE,d.edge('#7695de',.013),
          d.line(INK,[(-.073,0),(-.023,.072),(.033,.119)],.007,alpha=.9 if night else .28)),
          bone='head',tris=135 if night else 240))
    f = Puff([(-.061,.018),(-.038,-.044),(.03,-.04),(.079,.048),(.068,.142),
              (.015,.176),(-.049,.152),(-.075,.089)],
             at=pos(.315,-.162,.391),dir=(.73,-.49,-1),face=(.28,-1,.05),thick=.089,rim=.016,size=s)
    m.add(f.part('hand.L',Skin(FIN,f.along(BLUE,0,.44),
          f.line(INK,[(-.018,.033),(-.029,.106),(-.021,.169)],.008),
          f.line(INK,[(.015,.035),(.027,.109),(.046,.157)],.008)),
          bone='arm.L',tris=148 if night else 255),both=True)
    return body


def build():
    m = Mon('inkfish',gait='biped',ear_soft=.77,tail_wag=.81,energy=.88,habit='look',plant=True)
    body = mantle(m)
    m.bone('tail1','body',(0,.242,.306),(.25,.48,.35))
    m.add(limb(body,[(0,.246,.308),(.158,.407,.299),(.272,.515,.348)],
               [.137,.087,.046],skin=Skin(BLUE),bone='tail1',name='tail',tris=260))
    f = Puff([(-.058,-.031),(.015,.105),(.108,.177),(.152,.17),(.145,.075),
              (.092,.006,1),(.143,-.053),(.148,-.109),(.068,-.11),(-.01,-.059)],
             at=(.271,.493,.34),face=(.62,-.83,0),thick=.077,rim=.015,cup=.06,size=1.11)
    m.add(f.part('fluke',Skin(BLUE,f.edge('#7999e3',.014),
          f.line(INK,[(.012,-.004),(.047,.026),(.087,.126)],.006,alpha=.46),
          f.line(INK,[(.006,-.02),(.061,-.069),(.12,-.091)],.006,alpha=.46)),
          bone='tail1',tris=410))
    return m
