# 宝石巨人，保留宝石岩的圆耳、额晶和露齿笑，紫晶沿双肩和肘部向外长
from kit import *

ROCK, LIGHT, DARK, INK = '#71594e', '#a78877', '#493734', '#34211b'
PALE, LILAC, VIOLET, AMBER = '#d4dfe6', '#e16dff', '#6e2899', '#a36836'
MASK=[(0,.616),(.075,.626),(.125,.66),(.146,.716),(.119,.747,1),
      (.113,.8),(.079,.82),(.039,.795),(.025,.756),(0,.75)]
TAIL=[(0,.132,.274),(.197,.286,.224),(.322,.369,.246),(.408,.411,.357),(.444,.422,.477),(.448,.432,.59)]


def stone(p,r,seed,n=17,rot=(0,0,0),flat=False):
    return rock_pts(p,np.array(r)*1.145,rot,n=max(9,round(n*.66)),seed=seed,box=3.1,flat=flat,jit=.068)


def blocks(m,name,items,bone='body',both=True):
    m.add(flat_part(name,items,ROCK,hi=LIGHT,lo=DARK,up=.44,down=-.21,bone=bone,sharp=46,both=both))


def gems(m,name,items,bone,both=True):
    solids=[prism_pts(p,d,h,r,sides=4,tip=.43,taper=.05,roll=i*21,jit=.045,seed=i+5) for i,(p,d,h,r) in enumerate(items)]
    m.add(flat_part(name,solids,'#bc51e3',hi='#ffd1ff',lo=VIOLET,up=.6,down=.03,
                    amt=(.8,.79),glow=.17,bone=bone,both=both,sharp=10))


def limbs(m):
    arm=[stone((.283,.002,.611),(.119,.134,.097),11,20,(0,-19,3)),
         stone((.331,.014,.484),(.076,.089,.11),12),
         stone((.354,-.04,.37),(.109,.125,.143),13,20,(-19,-6,6)),
         stone((.356,-.1,.268),(.097,.1,.085),14,18),
         stone((.292,-.17,.289),(.042,.052,.058),15,12,(-17,18,0))]
    for i in range(3):
        arm.append(stone((.323+.043*i,-.168,.238),(.028,.044,.04),32+i,11))
    blocks(m,'arm.L',arm,'arm.L')
    legs=[stone((.146,.003,.217),(.114,.128,.098),18),
          stone((.174,-.009,.091),(.098,.119,.111),19,20,flat=True),
          stone((.169,-.113,.194),(.073,.048,.056),20,14)]
    for i in range(3):
        legs.append(stone((.119+.058*i,-.132,.032),(.036,.064,.042),37+i,14,flat=True))
    blocks(m,'leg.L',legs,'leg.L')
    gems(m,'quartz.L',[
        ((.305,-.047,.687),(.55,.07,1),.247,.054),((.338,-.035,.658),(.96,.23,.52),.154,.038),
        ((.272,.023,.708),(.16,.12,1),.161,.034),((.301,-.1,.672),(.39,-.26,1),.134,.036),
        ((.34,-.092,.647),(.91,-.44,.7),.091,.028),((.296,.081,.638),(.65,.63,.8),.109,.033),
        ((.424,-.115,.424),(.31,.01,1),.144,.038),((.436,-.103,.397),(.78,-.16,.76),.093,.029),
        ((.401,-.151,.404),(.22,-.14,1),.1,.028),((.417,-.144,.374),(.8,-.17,.67),.066,.023)],'arm.L')


def crown(m):
    def gold(ctx,col):
        x,y,z=ctx.pos.T
        h=z-.922-.041*np.cos(5*np.arctan2(x,-y-.173))
        t=aa_mask(np.minimum(abs(h)-.006,abs(z-.907)-.005),.002)[:,None]
        return col*(1-t)+rgb('#ffd459')*t
    m.add(crown_spikes((0,-.173,.899),r=.064,band=.047,spike=.065,n=5,flare=1.17,low=.76,
                       skin=Skin('#8833bf',gold),th=.01))
    jewels=[prism_pts((0,-.304,.824),(0,-1,.35),.046,(.042,.047),sides=6,tip=.54,table=.54,roll=0,jit=0),
            prism_pts((0,-.235,.946),(0,-1,.12),.022,(.016,.026),sides=4,tip=.6,jit=0)]
    m.add(flat_part('gem',jewels,'#db68f7',hi='#fff2ff',lo=VIOLET,amt=(.9,.83),glow=.21,bone='head',sharp=9))


def build():
    m=Mon('gemgiant',gait='stomp',energy=.81,heaviness=1.56,plant=True,
          attack_style='swipe',punch=True,arms_wide=True,ear_soft=.32,tail_wag=.38)
    m.bone('body',None,(0,.019,.195),(0,-.069,.612))
    m.bone('head','body',(0,-.089,.613),(0,-.148,.892))
    m.bone('leg.L',None,(.153,.006,.252),(.179,-.032,0),both=True)
    m.bone('arm.L','body',(.269,.006,.605),(.354,-.092,.24),both=True)
    m.bone('tail1','body',TAIL[0],TAIL[3])
    c=Clay(k=.04)
    c.ell((0,.034,.453),(.26,.23,.278),bone='body',name='torso')
    c.ell((0,-.089,.377),(.207,.159,.172),bone='body',name='belly')
    c.ell((.082,-.114,.548),(.129,.124,.11),bone='body',both=True,name='chest.L',crease=.39)
    c.ell((0,-.141,.764),(.173,.164,.15),bone='head',name='head')
    c.ell((0,-.194,.704),(.17,.144,.109),bone='head',name='jaw')
    starpath=[]
    for j in range(10):
        a=np.pi*j/5
        r=.104 if j%2==0 else .045
        starpath.append((r*np.sin(a),.488+r*np.cos(a),1))
    def chest(ctx,col):
        x,y,z=ctx.pos.T
        d=np.minimum(np.hypot(x/.198,(z-.364)/.172),np.hypot(x/.213,(z-.551)/.115))
        t=aa_mask(np.maximum(.2*(d-1),y+.119),.004)[:,None]
        return col*(1-t)+rgb(PALE)*t
    sk=Skin(ROCK,chest,patch(PALE,c=(0,-.223,0),shape='front',poly=smooth_poly(MASK,sym=True),depth=.02),
            patch(LILAC,c=(0,-.15,0),shape='front',poly=smooth_poly(starpath),edge_col=VIOLET,edge_w=.007,depth=.03))
    body=m.add(c.build('body',sk,tris=1210,face=False))
    face(m,body,style='bead',at=(0,-.297,.758),gap=.075,tilt=5,size=(.046,.058),iris=AMBER,
         pupil=INK,rim=INK,mouth=None,cheek=None,skin_col=PALE)
    eyes_cut(m,iris=AMBER,pupil=INK,rim=INK,cut=.28,slope=.63,line=.19)
    upper=[(-.085,.009),(-.039,-.002),(0,-.005),(.057,.004),(.092,.026)]
    lower=[upper[-1],(.062,-.028),(.014,-.043),(-.048,-.036),upper[0]]
    m.add(face_draw(body,(0,-.34,.703),[
          ('fill',dense_poly(upper+lower[1:-1],.007),'#fffef5'),
          ('line',upper,.007,INK),('line',lower,.006,INK),
          ('line',[(-.06,-.013),(0,-.021),(.06,-.01)],.003,'#ac9b8e'),
          ('line',[(0,-.002),(0,.029)],.004,INK)],n=8))
    nose=stone((0,-.333,.738),(.029,.019,.016),7,13)
    blocks(m,'nose',[nose],'head',False)
    ear=Puff([(-.044,-.021),(-.072,.046),(-.056,.11),(.006,.133),(.065,.103),(.069,.036),(.039,-.008)],
             at=(.125,-.134,.831),dir=(.47,.02,1),face=(.23,-1,0),thick=.082,rim=.014,cup=.19)
    m.add(ear.part('ear.L',Skin(ROCK,ear.fill('#bad0de',[(-.05,.012),(-.052,.075),(-.012,.107),(.036,.089),
          (.046,.033),(.018,.009)],sides='front'),ear.edge(LIGHT,.009)),bone='head',tris=128),both=True)
    crown(m)
    limbs(m)
    # 背甲左右咬合，肩后各一根短晶，中央留空
    plates=[stone((.171,.063,.657),(.1,.133,.105),41),
            stone((.194,.146,.502),(.084,.101,.126),42),
            stone((.107,.197,.369),(.114,.066,.111),44),
            stone((.104,.195,.524),(.113,.063,.093),45),
            prism_pts((.161,.13,.669),(.41,.41,1),.139,.061,sides=4,tip=.81),
            prism_pts((.208,.168,.499),(.98,.53,.64),.095,.046,sides=5,tip=.8)]
    blocks(m,'back.L',plates)
    for i,p in enumerate(TAIL[1:]):
        blocks(m,'link'+str(i),[stone(p,(.089-.009*i,.093-.009*i,.079),47+i,15)],
               'tail1',False)
    m.add(limb(body,TAIL,r=[.082,.079,.067,.051,.038,.027],bone='tail1',
               skin=Skin(DARK),tris=128,name='tail'))
    blocks(m,'club',[stone((.447,.44,.654),(.096,.09,.14),56,16,(0,-12,0)),
                     stone((.42,.423,.729),(.073,.077,.116),57,12,(0,-18,0))],'tail1',False)
    return tex_dense(m,{'ear*':.81,'tail':.4})

