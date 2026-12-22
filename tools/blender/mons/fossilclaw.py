# 化石巨钳，幼体的两道绿镯扩展成肩纹、螯纹和尾刺
from kit import *
from mons.fossilet import BROWN, TAN, JADE, PALE, INK, EDGE, shell, belly, tail_skin, rod, feet, dye

TAIL=[(0,.17,.248,.143),(.14,.36,.203,.127),(.301,.501,.235,.099),
      (.414,.584,.328,.081),(.46,.604,.477,.06),(.448,.603,.622,.045)]
CLAW=[(-.067,-.038),(-.087,.04),(-.063,.114),(-.01,.164,1),(-.022,.116,1),
      (-.01,.098,1),(-.023,.084,1),(-.008,.068,1),(-.014,.044),(.014,.039),
      (.044,.079),(.046,.115,1),(.072,.072),(.079,.004),(.043,-.046)]


def arms(m,body):
    arm=[(.162,-.075,.536),(.241,-.144,.472),(.28,-.255,.415),(.267,-.364,.379)]
    skin=Skin(BROWN,band_layer(JADE,(.17,-.87,-.44),[(-.04,-.005),(.077,.109),(.163,.199)]))
    m.add(limb(body,arm,[.069,.08,.101,.098],skin=skin,tris=154),both=True)
    p=Puff(CLAW,at=(.267,-.426,.329),dir=(-.36,-.84,-.8),face=(.19,-1,.8),
           thick=.098,rim=.01,bend=8,size=1.19)
    m.add(p.part('claw.L',Skin(BROWN,p.along(JADE,.17,.68),p.edge(EDGE,.006,alpha=.65)),
                 bone='arm.L',tris=222),both=True)


def club(m,body):
    path=Path(TAIL)
    m.add(limb(body,[p[:3] for p in TAIL],r=[p[3] for p in TAIL],bones=['tail1','tail2','tail3'],
               skin=tail_skin(path,8),name='tail',tris=340))
    for j,f in enumerate([.315,.449,.58,.705,.823]):
        p=path.at(f)
        v=unit(np.cross((1,-.55,0),path.tan(f)))
        p=p+v*(path.rad(f)-.012)
        rod(m,'barb'+str(j),[p,p+v*.079],[.036,.003],'tail'+str(1 if j==0 else 2 if j<3 else 3),
            JADE,both=False,samples=2,segs=5)
    center=np.array([.441,.6,.696])
    ball=lathe_part('mace',Skin(BROWN),[(.696+.113*np.sin(a),.113*np.cos(a))
          for a in np.linspace(-np.pi/2,np.pi/2,8)],segs=10,c=center[:2],bone='tail3')
    m.add(ball)
    for j in range(10):
        z=1-2*(j+.5)/10
        r=np.sqrt(1-z*z)
        v=np.array([r*np.cos(j*2.4),r*np.sin(j*2.4),z])
        rod(m,'thorn'+str(j),[center+v*.092,center+v*.169],[.038,.004],'tail3',JADE,
            both=False,samples=2,segs=5)


def build():
    m=Mon('fossilclaw',gait='biped',energy=.79,heaviness=1.32,plant=True,arms_wide=True,
          punch=True,attack_style='swipe',tail_wag=.46)
    m.bone('body',None,(0,.03,.211),(0,-.146,.579))
    m.bone('head','body',(0,-.146,.579),(0,-.222,.855))
    m.bone('arm.L','body',(.164,-.085,.536),(.264,-.412,.341),both=True)
    m.bone('leg.L',None,(.16,0,.277),(.198,-.052,0),both=True)
    for i,(a,b) in enumerate([(0,2),(2,3),(3,5)]):
        m.bone('tail'+str(i+1),'tail'+str(i) if i else 'body',TAIL[a][:3],TAIL[b][:3])
    c=Clay(k=.048)
    c.ell((0,.017,.34),(.239,.243,.231),bone='body',name='belly')
    c.ell((0,-.086,.505),(.194,.191,.173),bone='body',name='chest')
    c.ell((0,-.203,.691),(.198,.185,.18),bone='head',name='head')
    c.ell((0,-.258,.625),(.197,.169,.119),bone='head',name='jaw')
    c.ell((.19,-.032,.218),(.116,.135,.133),bone='leg.L',both=True,crease=.42,name='leg.L')
    c.ell((.212,-.119,.166),(.068,.114,.07),bone='leg.L',both=True,name='knee.L',crease=.58,k=.017)
    c.ell((.199,-.038,.061),(.1,.126,.068),bone='leg.L',both=True,name='foot.L')
    def markings(ctx,col):
        x,y,z=ctx.pos.T
        u=abs(x)
        t=aa_mask(np.maximum(.19*(np.hypot(x/.201,(z-.352)/.252)-1),y+.04),.002)[:,None]
        col=col*(1-t)+belly(ctx,col)*t
        col=dye(col,JADE,np.maximum(abs(z-.49-.75*u*u-.39*(y+.27))-.018,.068-u))
        col=dye(col,JADE,np.maximum(abs(z-.254+.23*y)-.019,.19-u))
        for h in [.649,.687]:
            col=dye(col,JADE,np.maximum(abs(z-h-.49*(y+.305))-.011,.156+.17*(y+.28)-u))
        d=np.hypot((u-.21)*.98,z-.169)
        col=dye(col,EDGE,np.maximum(abs(d-.058)-.004,y+.145))
        return dye(col,TAN,np.maximum(d-.052,y+.144))
    mask=[(0,.539),(.105,.55),(.166,.617),(.144,.663),(.141,.736),(.093,.758),(0,.713,1)]
    body=m.add(c.build('body',Skin(BROWN,markings,patch(PALE,shape='front',c=(0,-.283,0),depth=.03,
               poly=smooth_poly(mask,sym=True))),tris=1148,face=False))
    face(m,body,style='bead',at=(0,-.37,.683),size=(.054,.078),gap=.075,iris='#76463a',
         pupil=INK,rim=INK,mouth=None,cheek=None,skin_col=PALE)
    eyes_cut(m,iris='#744d41',pupil=INK,rim=INK,cut=.48,slope=.48,line=.137)
    m.add(face_draw(body,(0,-.42,.62),[
        ('fill',[(.03,-.009),(.062,.006),(.055,-.023)],'#fffdf4'),
        ('line',[(.03,-.009),(.055,-.023),(.062,.006)],.004,INK),
        ('line',[(-.062,.004),(-.04,-.006),(0,-.011),(.042,-.005),(.069,.014)],.007,INK)],n=5))
    for j in range(3):
        p=np.array([.081,-.298,.793])+np.array([.004,-.021,.054])*j
        rod(m,f'horn{j}.L',[p,p+(.004,-.021,.068)],[.04-.008*j,.021 if j!=2 else .002],
            'head',JADE,samples=2,segs=6)
    arms(m,body)
    feet(m,.199,-.132,JADE,True)
    shell(m,True)
    # 晶簇分列两侧，留出中央甲片
    gems=[]
    for i,(x,y,z,h,r,v) in enumerate([(.178,.116,.73,.148,.046,(.4,.19,1)),
             (.162,.219,.711,.223,.07,(.5,.57,1)),(.222,.21,.646,.109,.044,(.76,.45,1)),
             (.182,.285,.605,.132,.05,(.74,1,.64)),(.144,.34,.524,.116,.042,(.52,1,.48))]):
        gems.append(prism_pts((x,y,z),v,h,r,sides=4,tip=.48,seed=i))
    m.add(flat_part('quartz.L',gems,'#8e685a',hi='#dfbbab',lo='#573d35',both=True))
    club(m,body)
    return tex_dense(m,{'rim':.57,'carapace':.65,'mace':.5,'tail':.76,'claw*':.98,'arm*':.76,'body':1.15})

