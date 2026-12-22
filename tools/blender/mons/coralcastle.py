# 珊瑚城堡：拱窗塔群和晶石扎在起伏的橘色壳缘里
from kit import *
from mons.shellbit import BLUE, DEEP, ICE, RED, INK, feelers
from mons.pearlclaw import pincer, grin, crystal

STONE, SKY = '#c29288', '#a3dff1'
MASK = [(0,.203),(.127,.253),(.158,.354),(.105,.502),(.096,.561),
        (.128,.62),(.121,.724),(.071,.734),(.042,.706),(0,.679,1)]


def tower(m,i,x,y,z,r):
    # 同一个圆柱周向重复四座拱窗，窗洞内留一层暗边，砖缝错半格
    def brick(ctx,col):
        u,v,h=ctx.pos.T
        a=np.arctan2(v-y,u-x)
        t=(z-h)/r
        def tint(c,d,w=.042):
            f=aa_mask(d,w)[:,None]
            col[:]=col*(1-f)+rgb(c)*f
        b=t+.28
        mortar=np.minimum(abs(b-np.round(b)),abs(np.sin(a*4+np.floor(b)*np.pi/2))*.4)
        tint('#7abbd8',mortar-.019)
        arch=np.maximum(np.hypot(np.sin(a*2)*.52,np.maximum(1.46-t,0))-.254,t-1.86)
        tint('#285776',arch)
        tint('#4986ac',arch+.069)
        tint('#ca5e4b',t-.8)
        tint(RED,t-.69)
        return col
    # 每隔一面把塔沿抬高成垛口，垛口与塔身共用下边
    base=.683 if i==0 else .542
    vs,fs=[],[]
    for h,rr in [(base,.97),(z-.82*r,.96),(z-.42*r,1.13),(z,1.13)]:
        for j in range(8):
            a=(j+.5)*np.pi/4+.26
            vs.append((x+r*rr*np.cos(a),y+r*rr*np.sin(a),h))
    vs.extend([(x,y,base),(x,y,z-.42*r)])
    for j in range(8):
        k=(j+1)%8
        fs.extend([[32,k,j],[j,k,k+8,j+8],[j+8,k+8,k+16,j+16]])
        if j%2:
            fs.append([33,j+16,k+16])
        else:
            a=(j+1)*np.pi/4+.26
            v=len(vs)
            vs.append((x+.45*r*np.cos(a),y+.45*r*np.sin(a),z))
            fs.extend([[j+16,k+16,k+24,j+24],[j+24,k+24,v],[33,j+24,v],[33,j+16,j+24],
                       [33,v,k+24],[33,k+24,k+16]])
    m.add(Part(f'tower{i}',vs,fs,bone='body',skin=Skin(SKY,brick),sharp=84))


def thorn(m,p,d,h,bone,name):
    # 棱锥的宽腰埋入甲壳，减少外露的接面
    shape=point_gem(p,d,size=h,r=.54,sides=4,top=.24,bury=.28)
    m.add(flat_part(name,[shape.v[[0,1,2,3,12]]],STONE,hi='#ffdbbf',lo='#785663',
                    bone=bone,size=.035),both=True)


def castle(m):
    center=(0,.135,.491)
    s=Clay()
    s.ell(center,(.326,.338,.215),bone='body')
    def wall(ctx,col):
        x,y,z=ctx.pos.T
        a=np.arctan2(y-.135,x)
        d=z-.464-.059*np.cos(4*a+.3)-.025*np.sin(8*a)
        for color,v in [('#b4514e',.038),(RED,.026),('#ffb79a',-.022),('#91cbe4',-.037)]:
            t=aa_mask(d-v,.005)[:,None]
            col=col*(1-t)+rgb(color)*t
        return col
    m.add(s.build('shell',Skin(SKY,wall),tris=310,face=False))
    for i,(x,y,z,r) in enumerate([(0,.144,1,.093),(.179,.012,.814,.074),(-.175,.022,.839,.075),
                                   (.158,.322,.741,.085),(-.147,.307,.852,.077)]):
        tower(m,i,x,y,z,r)
    for i,(d,h) in enumerate([((1,.45,.36),.117),((1,.29,.41),.067),((.95,.68,.31),.078),
                              ((.17,.97,.42),.071)]):
        q,n=s.surface(center,d)
        crystal(m,q,n+np.array([0,0,.82]),h,i,red=i in (1,3),both=True)
    for i,d in enumerate([(1,-.37,.51),(1,-.63,.35),(1,-.09,.18)]):
        q,n=s.surface(center,d)
        thorn(m,q-.006*n,n+(0,0,.65),.117-i*.021,'body',f'spike{i}.L')


def build():
    m=Mon('coralcastle',gait='quad',energy=.73,heaviness=1.55,attack_style='swipe',
          punch=True,arms_wide=True,plant=True)
    m.bone('body',None,(0,.135,.191),(0,.034,.422))
    m.bone('head','body',(0,-.126,.473),(0,-.257,.754))
    m.bone('arm.L','body',(.174,-.123,.464),(.308,-.295,.267),both=True)
    m.bone('leg.fl',None,(.155,-.082,.238),(.204,-.106,0),both=True)
    m.bone('leg.bl',None,(.16,.231,.234),(.199,.245,0),both=True)
    # 短尾托住后壳，和壳一起随步子摇摆
    c=Clay(k=.043)
    c.ell((0,.091,.33),(.256,.311,.219),bone='body',name='belly')
    c.ell((0,-.126,.392),(.199,.176,.21),bone='body',name='chest')
    c.ell((0,-.198,.53),(.132,.128,.16),bone='head',name='neck')
    c.ell((0,-.254,.662),(.14,.139,.121),bone='head',name='head')
    c.ell((0,-.307,.613),(.138,.109,.083),bone='head',name='muzzle')
    for y,n in [(-.091,'fl'),(.238,'bl')]:
        c.tube([(.152,y,.245),(.211,y-.023,.148),(.202,y,.053)],
               r=[.085,.076,.052],bone='leg.'+n,both=True,name='leg.'+n)
        c.ell((.211,y-.039,.036),(.072,.096,.037),bone='leg.'+n,both=True,name='foot.'+n)
    sk=Skin(BLUE,gradient(DEEP,axis=(0,0,-1),lo=-.29,hi=-.059),
            patch(ICE,shape='front',c=(0,0,0),depth=.02,poly=smooth_poly(MASK,sym=True),
                  prim=[c.prim_id(n) for n in ('belly','chest','neck','head','muzzle')]),
            spots(RED,[(.125,-.301,.676,.015),(.127,-.208,.568,.018),(.119,-.224,.608,.012)]),
            strokes('#75b0d2',[[(.103,-.29,.493),(.067,-.305,.448),(0,-.301,.41),(0,-.288,.248)]],
                    w=.004,depth=.085),
            strokes(INK,[[(x,y,.006),(x,y,.035),(x,y+.026,.06)]
                     for x in (.191,.229) for y in (-.222,.105)],w=.006,depth=.052))
    body=m.add(c.build('body',sk,tris=1060,face=False))
    grin(m,body,-.394,.666,.066,.91)
    feelers(m,body,[(.081,-.22,.742),(.143,-.209,.808),(.16,-.209,.865),(.148,-.229,.891)],
            [.021,.021,.021,.024],fork=[(.112,-.221,.781),(.147,-.225,.799),(.166,-.23,.824)],tris=107,rigid=True)
    crown=Puff([(0,-.048),(.093,-.016),(.111,.092,1),(.054,.048,1),(.029,.112),(0,.15,1)],
               sym=True,at=(0,-.317,.772),face=(0,-1,.29),thick=.073,rim=.009,cup=-.23)
    m.add(crown.part('crown',Skin(RED,crown.edge('#ca614e',.013)),bone='head',tris=167))
    crystal(m,(0,-.354,.782),(0,-1,.16),.071,11,bone='head')
    arm=[(.158,-.121,.458),(.262,-.182,.38),(.301,-.278,.27)]
    m.add(limb(body,arm,[.064,.068,.072],skin=Skin(BLUE,spots(RED,[(.222,-.228,.423,.022),
          (.252,-.244,.39,.013),(.302,-.2,.422,.018)],both=False)),tris=107),both=True)
    # 局部横向朝内，垂钳的齿缘留一道透光缝
    pincer(m,(.303,-.286,.276),(-.17,-.21,-1),(.065,-1,.12),'arm.L',size=.99,tris=252,both=True)
    for i,(p,h) in enumerate([((.349,-.25,.329),.088),((.385,-.271,.265),.068),((.383,-.297,.207),.044)]):
        thorn(m,p,(.66,.04,1),h*1.18,'arm.L',f'thorn{i}.L')
    m.add(limb(body,[(0,.273,.26),(.032,.409,.229),(.134,.545,.243),(.181,.61,.292)],
               [.092,.086,.056,.014],bone='body',name='tail',tris=112,
               skin=Skin(BLUE,patch(ICE,c=(.082,.476,.12),r=(.14,.192,.079)),
                         spots(RED,[(.156,.527,.291,.019)],both=False))))
    castle(m)
    return tex_dense(m,{'shell':.93,'tower*':.88,'ear*':.7,'tail':.74,'crystal*':.63})
