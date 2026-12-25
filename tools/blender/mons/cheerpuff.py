# 加油球。耳尖到下巴占身高约五成，红领巾在右肩打结，尾尖有一圈白毛。
from kit import *
from mons._swim44 import P, X, Y, Z, _settle
from mons._mon54 import Plume, tri_wave
from mons.lampshell import calm

FUR, WHITE, RED, INK = '#ffe6c6', '#fffefe', '#eb4840', '#501d1b'
PEACH, CRIMSON = '#e6ab98', '#ac3030'
# 尾巴中线：离身体中轴多远、多高、多粗。先贴地往后，再往上鼓成一团，尖往后卷
TAIL = [(.13,.19,.05),(.225,.168,.075),(.325,.185,.122),(.415,.245,.16),(.468,.33,.176),(.495,.425,.165),
        (.525,.512,.12),(.575,.583,.066),(.675,.632,.004)]


def plume():
    # 整条偏向打结的那一侧，停着的时候就偏出二十七度；从背后看背、领巾和头都露着
    pts = []
    for q,z,w in TAIL:
        u = (q-.13)/.545
        az = np.radians(27*smoothstep(0,.4,u)+9*smoothstep(.7,1,u))
        pts.append(((q-.13)*np.sin(az),.13+(q-.13)*np.cos(az),z,w))
    return Plume(pts,oval=.93,segs=16,ts=[0,.08,.16,.25,.34,.43,.52,.61,.69,.76,.82,.88,.93,.97],
                 locks=[(.27,.393,.72,.066,.1),(.36,-.393,.72,.07,.1),(.45,.393,.66,.062,.09),(.52,-.785,.6,.05,.08)],
                 bumps=[(.61,0,.9,.03)])


def brush(tail):
    def paint(ctx,col):
        t,a = tail.coords(ctx.pos)
        # 外沿从底下一直到半腰是深色，越往上越窄，边上带尖齿
        c = np.interp(t,[0,.12,.30,.42,.52,.59],[-.5,-.25,.05,.36,.76,1.12])
        edge = c-np.cos(a)+.22*tri_wave(t*8.2+.4+.35*abs(a))+.26*tri_wave(a/(2*np.pi)*11+.5)*smoothstep(.3,.46,t)-.16
        col = mix(col,PEACH,aa_mask(edge,.02)[:,None])
        # 白尖绕一圈都有，齿往根部伸
        cut = .635+.062*tri_wave(a/(2*np.pi)*7+.2)-.03*np.cos(a)
        return mix(col,'#fffaf0',aa_mask(cut-t,.006)[:,None])
    return paint


def scarf(m):
    # 下摆中央垂成三角，沿整圈下摆留一道白边。
    def cloth(ctx,col):
        x,y,z = ctx.pos.T
        h = ctx.uv[:,0]
        d = h-.238
        col = mix(col,CRIMSON,aa_mask(abs(h-.68+.08*x)-.046,.028)[:,None]*.58)
        col = mix(col,WHITE,aa_mask(abs(d)-.082,.024)[:,None])
        return mix(col,'#eadfe4',aa_mask(h-.11,.03)[:,None])
    band=lathe_part('scarf',Skin(RED,cloth),[(0,0),(.08,.168),(.17,.211),
                    (.42,.218),(.7,.225),(.92,.207),(1,0)],sy=.954,segs=32)
    x,y,h=band.v.T
    tip=np.maximum(0,-y/.201)*np.maximum(0,1-abs(x)/.22)
    band.v[:,2]=.426+.085*h-.077*tip*(1-h)
    band.v[:,1]-=.022+.016*tip*(1-h)
    m.add(band)
    m.add(lathe_part('knot',Skin(CRIMSON,band_layer(RED,Z,[(.458,.489)])),
          [(.431,0),(.448,.031),(.472,.039),(.496,.032),(.513,0)],c=(.207,.01),segs=10))
    for i,(dx,dz) in enumerate([(1,.8),(1,-.17)]):
        flap=Puff([(-.026,-.023),(-.04,.078),(-.02,.154),(.022,.194,1),
                   (.031,.131),(.043,.061),(.021,-.017)],at=(.214,.012,.48),size=1.12,
                  dir=(dx,.23,dz),face=(.24,-1,0),thick=.044,rim=.009)
        m.add(flap.part('ribbon'+str(i),Skin(RED,flap.edge(CRIMSON,.009),
             flap.fill(WHITE,[(-.06,.105),(-.02,.135),(.022,.19),(.033,.208),(-.036,.197)]),
             flap.line(CRIMSON,[(.005,.0),(-.008,.062),(.002,.103)],.007)),bone='body',tris=118))


def dance(cw):
    if cw.name=='faint':
        _settle(cw,range(1,cw.span+2),lambda u:.004 if u<.82 else .0015)
        cw._exact_bones.add('root')
        return
    for f in range(1,cw.span+2):
        p=P(cw,f)
        t=2*np.pi*(f-1)/cw.span
        s=np.sin(t)
        h=np.sin(t/2)**2
        # 尾根在正后方，左右摆幅相同。蹦跳和前冲时把大尾巴往上挑。
        p('tail1',(Z,(45 if cw.name=='idle' else 34)*s),(X,s+(21 if cw.name=='hit' else 2)*h))
        if cw.name=='idle':
            p('head',(X,3*np.sin(2*t)),(Z,4*s))
        if cw.name in ('attack','happy','cast'):
            k=np.interp(t/(2*np.pi),[0,.26,.55,.69,1],[0,-.16,1,.83,0]) if cw.name=='attack' else h
            p('body',(X,(12 if cw.name=='attack' else -7)*k),scale=1,loc=(0,0,0))
            p('head',(X,-7*k),(Z,8*s))
            for side,sg in [('L',1),('R',-1)]:
                arc=67 if cw.name=='happy' else 54 if cw.name=='cast' else 23
                p('arm.'+side,(Y,-sg*arc*k),(X,(-62 if cw.name=='attack' else -22)*k),loc=(sg*.032*k,-.028*k,-.012*k))
            p('root',loc=(0,-.167*k if cw.name=='attack' else 0,0))
    def floor(u):
        return (.0048 if cw.name in ('walk','run','hit') else .002)+(.185*max(0,1-((u-.53)/.31)**2) if cw.name=='happy' else 0)
    _settle(cw,range(1,cw.span+2),floor)
    cw._exact_bones.add('root')


def build():
    m=Mon('cheerpuff',gait='biped',energy=1.06,ear_soft=.74,plant=True,attack_style='swipe',habit='ear_flick')
    m.bone('body',None,(0,0,.142),(0,-.021,.492))
    m.bone('head','body',(0,-.021,.492),(0,-.032,.847))
    m.bone('arm.L','body',(.18,-.017,.408),(.281,-.062,.29),both=True)
    m.bone('leg.L',None,(.135,0,.15),(.139,-.024,0),both=True)
    m.bone('tail1','body',(0,.142,.186),(.165,.46,.42))
    c=Clay(k=.044)
    c.bean([(.072,0,0),(.156,.225,.197),(.258,.269,.227),(.369,.229,.204),
            (.446,.183,.176),(.494,.173,.165),(.562,0,0)],bone='body',name='belly')
    c.ell((0,-.03,.661),(.238,.205,.194),bone='head',name='head')
    c.ell((0,-.074,.577),(.251,.197,.131),bone='head',k=.036,name='chin')
    c.ell((.135,-.013,.103),(.066,.079,.105),bone='leg.L',k=.026,both=True,name='leg.L')
    mask=[(0,.421),(.147,.46),(.211,.514),(.199,.607),(.172,.615,1),
          (.172,.673),(.145,.731),(.091,.736),(.053,.691),(.038,.624,1),(0,.635)]
    skin=Skin(FUR,gradient(PEACH,axis=(0,0,-1),lo=-.18,hi=-.045),
              patch(FUR,c=(.139,-.069,.024),r=(.064,.06,.04)),
              patch(FUR,c=(-.139,-.069,.024),r=(.064,.06,.04)),
              patch(WHITE,c=(0,-.187,.265),r=(.19,.184,.213)),
              patch(WHITE,shape='front',c=(0,-.03,0),poly=smooth_poly(mask,sym=True),depth=.021,
                    prim=[c.prim_id('head'),c.prim_id('chin')]),
              star(RED,(0,-.23,.245),size=.091,inner=.568),
              spots('#fff8e8',[(-.047,-.144,.814,.016),(-.015,-.154,.813,.007)],stretch=(1.3,2,1),both=False))
    skin.ao = .4                 # 肚皮下面的夹缝影子压浅，不然一圈锯齿
    body=m.add(c.build('body',skin,tris=1770,face=False))
    calm(body,(0,0,.27),(.265,.23,.235),(.085,.12,.36,.42))
    face(m,body,style='bead',at=(0,-.23,.651),gap=.099,size=(.063,.082),tilt=7,
         iris='#97524d',rim=INK,pupil=INK,cheek=None,mouth=None,skin_col=WHITE)
    m.add(face_draw(body,(0,-.268,.583),[
        ('fill',[(-.047,.013),(0,.01),(.048,.014),(.033,-.031),(0,-.051),(-.031,-.034)],INK),
        ('fill',[(-.041,.008),(0,.009),(.042,.009),(.027,-.028),(0,-.044),(-.028,-.028)],'#a73e3d'),
        ('fill',[(-.027,-.03),(-.006,-.015),(.031,-.012),(.02,-.034),(0,-.043)],'#ff9380'),
        ('line',[(-.055,.02),(-.039,.008),(-.021,.008),(0,.016),(.021,.008),(.041,.008),(.055,.02)],.007,INK),
        ('fill',[(-.016,.047),(0,.05),(.016,.047),(0,.034)],INK),('oval',(-.004,.045,.004,.002),'#c77a62')]))
    m.add(limb(body,[(.168,-.025,.398),(.25,-.059,.34),(.288,-.088,.291)],
               [.054,.054,.043],skin=Skin(FUR),tris=211),both=True)
    ear=Puff([(-.044,-.043),(.024,-.045),(.096,.021),(.101,.126),(.051,.208),
              (0,.223),(-.077,.17),(-.105,.069)],at=(.144,-.017,.796),dir=(.437,.02,1),
             face=(.23,-1,0),thick=.103,rim=.018,cup=.18)
    m.bone('ear.L','head',ear.at(0,0),ear.at(0,.183),both=True)
    def wedge(pts):
        q=smooth_poly(pts)
        def paint(ctx,col):
            x,y,z=ear.local(ctx.pos)
            from kit.paint import _sd_poly2d
            d=_sd_poly2d(x.astype(np.float32),y.astype(np.float32),q)
            return mix(col,RED,(aa_mask(d,.002)*(z>.022))[:,None])
        return paint
    hollow=[(-.063,.011),(-.05,.091),(-.019,.131),(.018,.146),(.045,.119),(.046,.049),(.009,.003)]
    tuft=[(-.065,.009),(-.064,.062),(-.042,.083),(-.021,.064),(-.018,.046,1),
          (.001,.062),(.021,.052),(.011,.02),(-.032,.003)]
    m.add(ear.part('ear.L',Skin(FUR,ear.fill(RED,hollow,sides='front'),
          wedge([(-.12,.118),(-.105,.195),(-.064,.194),(-.047,.158),(-.05,.124,1),(-.083,.128)]),
          wedge([(.124,.072),(.092,.061),(.066,.036),(.062,.018,1),(.085,.002),(.12,-.006)]),
          ear.line(INK,hollow[:4],.006,sides='front'),ear.fill(FUR,tuft,sides='front'),
          ear.line(INK,[p[:2] for p in tuft],.004,sides='front')),bone='ear.L',tris=304),both=True)
    scarf(m)
    tail=plume()
    m.add(tail.part('tail',Skin(FUR,brush(tail)),'tail1'))
    # 颈部皮肤和领巾用同一段高度在身骨、头骨间过渡。
    for part in m.parts:
        if part.name in ('scarf','body','knot') or part.name.startswith('ribbon'):
            h=smoothstep(.461,.549,part.v[:,2])
            keep=part.v[:,2]>.345
            if part is body:
                for b in part.w:
                    part.w[b][keep]=0
                part.w['head'][keep]=h[keep]
                part.w['body'][keep]=1-h[keep]
            else:
                part.w={'head':h,'body':1-h}
                part.bone=None
    return tex_dense(clip_tweak(m,dance),{'arm*':.66,'scarf':.88,'tail':.8,'ribbon*':.86})

