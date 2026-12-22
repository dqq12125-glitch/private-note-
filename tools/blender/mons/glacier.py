# 冰川皇，头带从冠下绕到脑后，背上的晶脊一直排到尾鳍
from kit import *
from mons.chilly import trim, feet, bill, TEAL, MILK, ORANGE, HEM, INK

DOWN, SHADE = '#354957', '#273845'
MASK = [(0,.186),(.13,.214),(.172,.316),(.145,.491),(.119,.604),
        (.147,.636),(.15,.721),(.088,.785),(.042,.774),(0,.703,1)]
TAIL = [(0,.075,.332),(.042,.219,.337),(.108,.353,.398),
        (.157,.465,.474),(.179,.495,.576)]


def regalia(m):
    crown = Puff([(0,-.064),(.118,-.029),(.14,.111,1),(.065,.07,1),(0,.17)],
                 sym=True,at=(0,-.128,.83),thick=.131,rim=.015)
    m.add(crown.part('crest',Skin(DOWN,crown.edge('#526571',.012),
          crown.fill(ORANGE,[(0,-.04),(.061,-.02),(0,.079)],sym=True)),bone='head',tris=186))
    trim(m,.817,.151,.033,-.134,'head',.007)
    for j,s in enumerate((1,-1)):
        t = Puff([(-.017,-.024),(-.035,.058),(-.012,.136),(.024,.199,1),(.041,.126),
                  (.045,.067),(.016,-.013)],at=(.119,-.071,.816),
                 dir=(.72,.84,.32*s),face=(.41,-1,.09),thick=.039,rim=.009,bend=-s*12)
        m.add(t.part('band'+str(j),Skin(ORANGE,t.edge(HEM,.008),
              t.line(HEM,[(0,0),(.002,.056),(.017,.083)],.005)),bone='head',tris=96))


def build():
    m = Mon('glacier',gait='bird',energy=.82,heaviness=1.12,level_feet=True,
            attack_style='wing',habit='look',tail_wag=.39)
    m.bone('body',None,(0,0,.189),(0,-.106,.584))
    m.bone('head','body',(0,-.106,.584),(0,-.14,.835))
    m.bone('tail1','body',TAIL[1],TAIL[3])
    m.bone('tail2','tail1',TAIL[3],TAIL[4])
    c = Clay(k=.043)
    c.bean([(.178,0,0),(.362,.228,.284),(.412,.223,.276,-.018),
            (.545,.167,.187,-.092),(.64,.163,.143,-.122),(.722,.163,.142,-.134),
            (.866,0,0,-.133)],bones=['body','head'],name='torso')
    c.ell((.126,.012,.242),(.091,.118,.101),bone='leg.L',both=True,k=.027,name='hip.L')
    skin = Skin(DOWN,gradient(SHADE,axis=(0,0,-1),lo=-.76,hi=-.211),
                patch('#9bcde0',c=(.12,.25,.134),r=(.285,.199,.164)),
                patch(MILK,shape='front',c=(0,0,0),poly=smooth_poly(MASK,sym=True),depth=.013,
                      prim=c.prim_id('torso')))
    body = m.add(c.build('body',skin,tris=1070,face=False))
    # 把弯向右后的尾柄分开，头身可以镜像，腹线按尾柄高度抬起
    def underside(ctx, col):
        x,y,z = ctx.pos.T
        h = .288+.17*np.maximum(0,y-.17)+1.94*np.maximum(0,y-.26)**2
        k = aa_mask(z-h,.004)[:,None]
        return col*(1-k)+rgb('#a4d3e3')*k
    m.add(limb(body,TAIL,[.154,.142,.115,.08,.042],bones=['body','tail1','tail2'],
               skin=Skin(SHADE,underside),tris=326,name='tail',until=.26))
    face(m,body,at=(0,-.267,.71),gap=.076,size=(.055,.064),style='bead',iris=TEAL,
         pupil=INK,rim=INK,mouth=None,cheek=None,skin_col=MILK)
    eyes_cut(m,iris='#608492',pupil=INK,rim=INK,cut=.54,slope=.39,line=.193)
    bill(m,-.259,.654,True)
    feet(m,.121,.004,.249,True)
    regalia(m)
    # 叠羽外缘有三个分开的短尖，下面的飞羽向尾柄延伸
    w = Puff([(-.065,-.063),(.067,-.045),(.125,.077),(.116,.186),(.079,.148,1),
              (.073,.235),(.043,.273),(.012,.21,1),(-.041,.397),(-.092,.446),
              (-.117,.316),(-.124,.161),(-.099,.006)],
             at=(.184,-.09,.5),dir=(.28,.84,-.79),face=(1,-.35,0),thick=.106,rim=.018,bend=-5)
    m.bone('wing.L','body',w.at(0,0),w.at(0,.335),both=True)
    m.add(w.part('wing.L',Skin(DOWN,w.edge(SHADE,.016),
              *[w.line(INK,[(u-.026,.079),(u,v),(u+.004,v+.044)],.007)
                for u,v in [(.078,.152),(.013,.202),(-.055,.31)]]),bone='wing.L',tris=308),both=True)
    # 四棱冰柱从肩胛长出，沿脊线向后渐短，两侧冰屑换方向
    groups = {}
    for i,(x,y,z,h,d,b) in enumerate([
            (0,.094,.593,.135,(0,.51,1),'body'),(0,.188,.539,.214,(0,.72,1),'body'),
            (0,.304,.499,.146,(0,.81,1),'tail1'),(.115,.396,.496,.088,(.31,.66,1),'tail1'),
            (.166,.471,.528,.077,(.18,.3,1),'tail2'),(.166,.048,.52,.101,(.54,.45,1),'body'),
            (.177,.15,.486,.116,(.86,.67,.6),'body'),(.17,.287,.447,.082,(.88,.71,.67),'tail1'),
            (.185,.406,.457,.061,(1,.65,.4),'tail1'),(.22,.463,.483,.075,(1,.6,.4),'tail2')]):
        crystal = point_gem((x,y,z),d,size=h,r=.32 if h>.12 else .405,roll=17*i,sides=4,
                            name=f'ice{i}.L',bone=b,col='#63d7ff',hi='#ebfeff',lo='#318dca')
        # 每根冰晶保留基部、切面和尖顶，短晶用双锥，同一根骨上的共用色板
        pts = crystal.v[[*range(4),*range(8,13)]] if h>.095 else crystal.v[[4,5,6,7,12,13]]
        groups.setdefault(b,[]).append(pts)
        if i in (5,6):
            groups[b].append(pts*(-1,1,1))
    for bone,solids in groups.items():
        m.add(flat_part('ice_'+bone,solids,col='#73dbff',hi='#f2ffff',lo='#3399d6',
                        bone=bone,glow=.32,sharp=20))
    f = Puff([(0,-.052),(.082,.003),(.139,.105),(.129,.186,1),(.093,.146),
              (.029,.118),(0,.074,1)],sym=True,at=(.175,.492,.564),
             dir=(.12,.24,1),face=(.39,-.91,0),thick=.063,rim=.012)
    m.add(f.part('fork',Skin(TEAL,f.edge('#a5d8e9',.01),
          *[f.line('#345462',[(s*.018,-.012),(s*.058,.053),(s*.119,.157)],.006)
            for s in (-1,1)]),bone='tail2',tris=197))
    def spread(cw):
        if cw.name=='attack':
            for i in range(1,cw.span+2):
                a = np.sin(np.pi*(i-1)/cw.span)**4
                for name,sign in [('wing.L',-1),('wing.R',1)]:
                    add_turn(cw,name,i,(0,1,0),sign*43*a)
                    add_turn(cw,name,i,(0,0,1),sign*58*a)
    clip_tweak(m,spread)
    return tex_dense(m,{'ice*':.65,'band*':.92})
