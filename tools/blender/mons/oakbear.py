# 橡树熊，枝角向两侧展开，背上的幼叶由浅到深排成两列。
from kit import *
from mons.mossbear import bear_ears, nose

FUR, MILK, INK = '#608e47', '#d9decf', '#203d23'
WOOD, LEAF = '#ac8a79', '#a4bd5e'


def antlers(m):
    c = Clay(k=.012)
    c.tube([(.075,-.267,.736),(.126,-.216,.795),(.245,-.192,.83),
            (.292,-.16,.907),(.299,-.137,.976),(.281,-.133,1.032)],
           r=[.027,.026,.025,.022,.016,.008],bone='head')
    for a,b,d,r in [((.14,-.211,.797),(.166,-.22,.833),(.163,-.226,.874),.016),
                    ((.254,-.191,.837),(.247,-.179,.905),(.217,-.169,.953),.019),
                    ((.218,-.197,.826),(.32,-.191,.833),(.349,-.174,.896),.019)]:
        c.tube([a,b,d],r=[r,r*.86, .009],bone='head')
    p = c.build('antler.L', Skin(WOOD,gradient('#795445',axis=(0,0,-1),lo=-.859,hi=-.751)),
                tris=336,voxel=.004,face=False,sym=False)
    m.add(p,both=True)
    for j,(a,d) in enumerate([((.293,-.183,.836),(.85,0,-.56)),((.31,-.14,.936),(-.78,.22,.56))]):
        m.add(leaf_part(a,d,(0,-1,.2),length=.075,width=.042,veins=0,col='#ab9d63',
              vein='#5b4537',thick=.019,bone='head',tris=42,name=f'bud{j}.L'),both=True)


def foliage(m,body):
    for i,(y,z,dy,dz) in enumerate([(.046,.624,.72,1),(.12,.544,.98,.72),(.173,.464,1,.29),(.188,.378,1,-.18)]):
        m.add(leaf_part((.046,y,z),(.67,dy,dz),(.94,-.34,.53),length=.263,width=.151,thick=.046,
              col=LEAF,dark='#819d45',vein=INK,veins=2,vein_w=.007,bend=-11,
              bone='body',name=f'leaf{i}.L',tris=89),both=True)
    m.add(limb(body,[(0,.178,.196),(.055,.298,.188),(.136,.39,.222),(.193,.428,.288)],
          r=[.041,.032,.025,.02],bone='tail1',skin=Skin('#436f39'),name='tail',tris=116))
    p = Puff([(0,0),(-.068,.051),(-.068,.14,1),(-.047,.105,1),(-.04,.166),
              (.006,.235,1),(.046,.159),(.043,.111,1),(.076,.132,1),(.058,.05)],
             at=(.161,.404,.238),dir=(.37,.52,1),face=(.54,-1,.21),thick=.046,rim=.009)
    m.add(p.part('oak', Skin(LEAF,p.edge('#c0d975',.012),p.line(INK,[(0,0),(0,.09),(.01,.196)],.008),
          p.line(INK,[(-.048,.108),(0,.062),(.053,.093)],.007),
          p.line(INK,[(-.025,.156),(0,.131),(.033,.154)],.006)),bone='tail1',tris=158))


def build():
    m = Mon('oakbear',gait='biped',heaviness=1.3,energy=.87,plant=True,arms_wide=True,
            attack_style='swipe',punch=True,ear_soft=.42,tail_wag=.64)
    m.bone('body',None,(0,.035,.14),(0,-.079,.548))
    m.bone('head','body',(0,-.079,.548),(0,-.182,.766))
    m.bone('leg.L',None,(.156,.02,.207),(.177,.019,0),both=True)
    m.bone('arm.L','body',(.169,-.09,.511),(.216,-.287,.247),both=True)
    m.bone('tail1','body',(0,.178,.196),(.166,.413,.26))
    c = Clay(k=.039)
    c.bean([(.109,0,0),(.298,.248,.244),(.382,.24,.236),(.522,.214,.196,-.067),
            (.675,0,0,-.106)],bone='body',name='body')
    c.ell((0,-.178,.617),(.193,.193,.162),bone='head',name='head')
    c.ell((0,-.233,.563),(.178,.139,.103),bone='head',name='jaw')
    c.ell((0,-.329,.552),(.114,.069,.085),bone='head',name='snout')
    c.tube([(.148,.013,.212),(.163,-.012,.136),(.181,.027,.062)],r=[.118,.102,.079],
           bone='leg.L',both=True,name='leg.L',k=.024)
    pc,pr = (.177,-.021,.046),(.089,.119,.048)
    c.ell(pc,pr,bone='leg.L',both=True,name='paw.L')
    chest = [(0,.107),(.122,.133),(.158,.211),(.148,.332),(.114,.509),(0,.544)]
    skin = Skin(FUR,patch(MILK,shape='front',c=(0,0,0),poly=smooth_poly(chest,sym=True),
                prim=c.prim_id('body'),depth=.02),
                patch(MILK,c=(0,-.34,.544),r=(.122,.147,.109)),
                spots(MILK,[(.068,-.334,.705,.02)],stretch=(1.1,1.9,.68)),
                strokes(INK,paw_toes(pc,pr,h=.79),w=.006))
    body = m.add(c.build('body',skin,tris=1440,face=False))
    arm = limb(body,[(.154,-.086,.514),(.239,-.097,.4),(.236,-.192,.308),(.212,-.278,.241)],
               r=[.078,.083,.083,.067],skin=Skin(FUR,strokes(INK,[
               [(.169,-.333,.182),(.181,-.347,.201),(.184,-.347,.229)],
               [(.207,-.337,.173),(.22,-.342,.192),(.223,-.342,.21)]],w=.006)),tris=207)
    m.add(arm,both=True)
    face(m,body,style='bead',at=(0,-.355,.648),gap=.081,size=(.08,.091),iris=INK,
         pupil=INK,rim=INK,mouth=None,cheek=None,skin_col=FUR)
    eyes_paint(m,iris='#37562c',pupil=INK,rim=INK,iris_r=.73,cut=.39,slope=.91,line=.18)
    top = [(-.068,.004),(-.048,-.008),(0,-.01),(.046,-.004),(.079,.019)]
    low = [top[-1],(.057,-.024),(.015,-.045),(-.04,-.036),top[0]]
    m.add(lit(face_draw(body,(0,-.414,.54),nose(INK,'#627447',.041,.91)+[
          ('fill',top+low[1:-1],'#ffffff'),('line',top,.007,INK),('line',low,.007,INK),
          ('line',[(0,.028),(0,-.009)],.006,INK),('line',[(.018,-.023),(.05,-.016),(.077,.016)],.004,INK),
          ('line',[(.069,.023),(.08,.02),(.087,.014)],.006,INK)],n=8),.53))
    bear_ears(m,(.15,-.21,.665),.057,FUR,MILK,INK)
    antlers(m)
    foliage(m,body)
    return tex_dense(m,{'leaf*':.75,'bud*':.55,'antler*':.66})
