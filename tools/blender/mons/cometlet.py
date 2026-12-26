# 小彗星，头从 80 到 295，前腿长 125、踝宽 65，尾焰向后分成三绺
from kit import *
from mons.jumprope import ground_contact
from kit.paint import _sd_poly2d

BLUE, ICE, INK = '#5063aa', '#d1e6fb', '#18214e'
GLOW, PALE = '#88e8f7', '#d0ffff'
TAIL=[(0,.221,.314),(-.04,.36,.302),(-.108,.482,.337),
      (-.182,.572,.425),(-.202,.602,.555)]
# 下巴的浅色块：横坐标是绕头一圈的弧长，嘴角绕到脸侧也不会被拉花
CHIN=[(0,.418),(.17,.425),(.3,.468),(.352,.522),(.34,.566),(.285,.584),(.21,.566),(.13,.549),(.065,.535),(0,.516)]
SIDE=(-.27,.27)
# 胸口那条浅色，从喉咙到两条前腿中间
BIB=[(0,.1),(.055,.112),(.1,.17),(.132,.27),(.15,.37),(.143,.47),(.13,.56),(0,.6)]


def jaw(poly):
    Q=smooth_poly(poly,sym=True)
    def layer(ctx,col):
        x,y,z=ctx.pos.T
        arc=np.arctan2(x,-(y-SIDE[0]))*SIDE[1]
        d=_sd_poly2d(arc.astype(np.float32),z.astype(np.float32),Q)
        col=mix(col,ICE,aa_mask(d,.002)[:,None])
        return mix(col,INK,aa_mask(np.abs(d)-.0046,.0026)[:,None])
    return layer


def crystal(name,at,dir,rows,tip,sides,roll,tones,seam,w,extra=(),**kw):
    # 带棱的锥：棱面的明暗和棱线画在贴图上，法线保持连着的，描边才不会在棱上裂开
    at=np.asarray(at,float)
    Z=unit(np.asarray(dir,float))
    X=unit(np.cross((0,1,0),Z))
    Y=np.cross(Z,X)
    n=sides
    a=np.radians(roll)+np.arange(n)*2*np.pi/n
    V=np.vstack([at+Z*z+(np.cos(a)[:,None]*X+np.sin(a)[:,None]*Y)*q for z,q in rows]+[[at+np.asarray(tip,float)],[at+Z*rows[0][0]]])
    k=len(rows)
    F=[]
    for i in range(n):
        j=(i+1)%n
        F+=[[q*n+i,q*n+j,q*n+n+j,q*n+n+i] for q in range(k-1)]+[[(k-1)*n+i,(k-1)*n+j,k*n],[j,i,k*n+1]]
    light=unit(np.array((-.45,-.5,.74)))
    face=[]
    for i in range(n):
        A,B,C=V[(k-1)*n+i],V[(k-1)*n+(i+1)%n],V[k*n]
        face.append(unit(np.cross(B-A,C-A))@light)
    face=np.array(face)
    def layer(ctx,col):
        q=ctx.pos-at
        t=(np.arctan2(q@Y,q@X)-np.radians(roll))/(2*np.pi/n)
        i=np.floor(t).astype(int)%n
        g=face[i]
        col=mix(mix(np.tile(rgb(tones[1]),(len(g),1)),tones[0],smoothstep(.45,.6,g)[:,None]),tones[2],smoothstep(.2,.02,g)[:,None])
        f=np.abs(t-np.round(t))*2*np.pi/n*np.hypot(q@X,q@Y)
        return mix(col,seam,aa_mask(f-w,.0015)[:,None])
    uv=np.r_[np.concatenate([np.c_[np.full(n,q/k),a] for q in range(k)]),[[1,0],[0,0]]]
    return Part(name,V,F,skin=Skin(tones[1],layer,*extra,shade=.3),bone='head',uv=uv,keep=True,**kw)


def spike(name,at,dir,h,r,roll,back=.03):
    # 后脑的尖脊：宽底、四个面，尖头磨钝、往后偏，颜色和身子是同一个蓝
    Z=unit(np.asarray(dir,float))
    return crystal(name,at,dir,[(-.065,r*.82),(-.026,r),(h*.6,r*.5)],Z*h+np.array((0,back,.004)),4,roll,('#7088d4','#5468b4','#3d4c92'),'#303c7e',.0025)


def horn():
    # 冰晶角：六个面，三成高的地方最宽，根收窄
    at,h,w=np.array((0,-.372,.842)),.187,.063
    Z=unit(np.array((0,-.27,1)))
    f=lambda x,z:tuple(at+Z*z+(x,-w*.95*(1-max(z,0)/h),0))
    lines=[[f(0,h*.34),f(-.028,h*.03)],[f(0,h*.34),f(.038,h*.17)],[f(-.004,h*.62),f(0,h*.34)]]
    return crystal('horn',at,Z,[(-.05,w*.56),(h*.29,w)],Z*h,6,20,('#e6ffff','#a4e4fa','#6db2da'),'#7cc0e2',.002,
                   extra=[strokes('#4f92c4',lines,w=.0036,depth=.05,taper=False,both=False)],dense=1.6)


def candle(m,body):
    path=Path([(*p,r) for p,r in zip(TAIL,[.112,.121,.101,.062,.017])])
    sk=Skin(BLUE,tube_belly(ICE,path,[(0,(0,0,-1)),(.55,(-.1,.54,-1)),(1,(-.17,.99,0))],
                            width=66,edge=INK,edge_w=.009))
    m.add(limb(body,TAIL,r=[.112,.121,.101,.062,.017],bones=['tail1','tail2'],
               name='tail',skin=sk,tris=388,voxel=.008))
    flame=Puff([(0,-.046),(-.082,-.02),(-.122,.041),(-.124,.135,1),(-.098,.116,1),
                (-.088,.189),(-.108,.266,1),(-.037,.238),(.011,.166,1),(.043,.211,1),
                (.061,.164),(.105,.095),(.098,.019)],
               at=(-.178,.634,.537),dir=(0,.05,1),face=(-.75,-1,0),thick=.165,rim=.012,puff_w=.125,size=1.2)
    core=[(0,-.031),(-.057,.009),(-.062,.072,1),(-.044,.063,1),(-.032,.148,1),
          (.014,.105,1),(.023,.12,1),(.059,.048),(.044,-.005)]
    p=flame.part('flame',Skin(GLOW,flame.edge('#5cbdd8',.01),flame.fill(PALE,core)),
                 bone='tail2',tris=420)
    p.glow=.8
    m.add(p)
    # 横着再插一片火舌：从焰的侧边看过去也还是尖尖的火，不是一块厚板
    cross=Puff([(0,-.036),(-.07,.012),(-.082,.075),(-.052,.2,1),(-.004,.118),(.044,.172,1),(.078,.07),(.062,.006)],
               at=(-.178,.634,.537),dir=(0,.05,1),face=(1,-.75,0),thick=.1,rim=.01,size=1.2)
    p=cross.part('flame.x',Skin(GLOW,flame.fill(PALE,core),cross.fill(PALE,[(0,-.026),(-.04,.012),(-.042,.07),(-.026,.13,1),(0,.08),(.024,.115,1),(.044,.055),(.034,.004)])),
                 bone='tail2',tris=170)
    p.line=0.
    p.glow=.8
    m.add(p)
    for i,(x,z) in enumerate([(-.16,.25),(-.005,.325)]):
        p=Puff([(0,-.034),(.021,-.012),(.014,.015),(0,.047,1),(-.022,-.005)],
               at=flame.at(x,z),dir=(-.42,.18,1),face=(-.62,-1,0),thick=.031,rim=.006)
        q=p.part('spark'+str(i),Skin(GLOW),bone='tail2',tris=70)
        q.loose=True
        q.glow=.75
        m.add(q)


def build():
    m=Mon('cometlet',gait='quad',energy=.82,habit='tail_wag',tail_wag=.59,attack_style='lunge')
    quad_rig(m,hip=(0,.172,.306),chest=(0,-.142,.362),neck=(0,-.215,.481),top=(0,-.245,.91),
             legs=(.18,-.172,.21,.291),tail=[TAIL[0],TAIL[2],TAIL[-1]])
    c=Clay(k=.052)
    c.ell((0,.079,.323),(.268,.325,.225),bone='body',name='rump')
    c.ell((0,-.108,.342),(.265,.278,.235),bone='spine2',name='chest')
    c.ell((0,-.197,.454),(.19,.194,.19),bone='neck',name='throat')
    c.ell((0,-.215,.684),(.283,.229,.244),bone='head',name='head')
    c.box((0,-.352,.738),(.222,.112,.125),round=.11,bone='head',name='brow',k=.045)
    c.ell((0,-.292,.578),(.268,.216,.152),bone='head',name='chin',k=.055)
    c.ell((0,-.43,.58),(.18,.145,.102),bone='head',name='nose',k=.04)
    for j,y in [('fl',-.185),('bl',.222)]:
        b='leg.'+j
        c.ell((.17,y,.23),(.1,.115,.145),bone=b,both=True,name='hip.'+j,k=.021,crease=.45)
        c.tube([(.172,y,.221),(.18,y+.009,.132),(.186,y-.018,.051)],
               r=[.088,.081,.073],bone=b,both=True,name=b)
        c.ell((.186,y-.036,.047),(.078,.087,.048),bone=b,k=.019,both=True,name='foot.'+j)
        for t in [-1,1]:
            nail=lathe_part('toe'+str(t)+'.'+j,Skin('#a6dafa'),[(.009,0),(.011,.02),(.033,.017),(.044,.006),(.045,0)],
                            c=(.186+t*.028,y-.108),sy=1.23,segs=7,bone=b)
            m.add(strip_decal(nail,bins=6),both=True)
    # 鳞片在左右胁上成菱形，靠脊背的斑更大；额侧那一对顺着脑门的斜面贴
    scales=[]
    for y,z,r,tilt in [(.078,.462,.05,.3),(-.045,.452,.043,-.1),(.125,.383,.043,.1),(.005,.372,.04,-.2),(None,0,.027,.2)]:
        for s in (-1,1):
            q=[(-r,-r*.35),(-r*.55,r*.6),(r*.35,r*.72),(r,r*.2),(r*.5,-r*.62),(-r*.45,-r*.7)]
            at=dict(c=(.12*s,y,z),dir=(s,0,0)) if y is not None else dict(c=(.2*s,-.3,.84),dir=(.66*s,-.36,.66))
            scales.append(patch('#303f86',shape='front',**at,depth=.03 if y is not None else .06,
                          poly=np.array([(s*(u*np.cos(tilt)-v*np.sin(tilt)),u*np.sin(tilt)+v*np.cos(tilt)) for u,v in q]),
                          edge_col=INK,edge_w=.0095))
    sk=Skin(BLUE,gradient('#324278',axis=(0,0,-1),lo=-.39,hi=-.013,alpha=.34),
            patch(ICE,c=(0,-.182,.221),r=(.209,.475,.354),prim=[c.prim_id('rump')],edge_col=INK,edge_w=.007),
            patch(ICE,shape='front',c=(0,-.09,0),depth=.0,poly=smooth_poly(BIB,sym=True),
                  prim=[c.prim_id(j) for j in ('chest','throat','hip.fl','hip.fr')],edge_col=INK,edge_w=.007),
            patch(ICE,c=(0,-.06,.11),r=(.19,.36,.085),prim=[c.prim_id('chest')]),   # 肚子底下接着胸口，盖掉中间的墨线
            jaw(CHIN),*scales)
    body=m.add(c.build('body',sk,tris=2370,face=False,voxel=.01))
    face(m,body,style='bead',at=(0,-.45,.702),gap=.13,size=(.098,.116),
         pupil=INK,rim=INK,iris='#2c3f8c',cheek=None,mouth=None,skin_col=BLUE)
    # 眼睛贴片的透明外沿收进皮里，从斜后方看不到翘起的边
    for p in m.parts:
        if p.name.startswith('eye'):
            q=np.hypot(*(np.asarray(p.img_uv)-.5).T)*2
            p.v=p.v-p.n*(.006*smoothstep(.86,.98,q))[:,None]
    m.add(face_draw(body,(0,-.6,.6),[
        ('line',[(-.048,.002),(-.036,-.011)],.014,INK),
        ('line',[(.048,.002),(.036,-.011)],.014,INK),
        ('line',[(-.059,.032),(-.022,.042),(.025,.042),(.059,.032)],.009,'#6f84c6')]))
    # 冰晶角和后脑的尖脊：正中三片，两侧各两片，正面看两边都伸出头外
    m.add(horn())
    c0=np.array((0,-.225,.684))
    for i,(el,h,rr) in enumerate([(66,.064,.108),(33,.058,.1),(3,.05,.09)]):
        d=np.array((0,np.cos(np.radians(el)),np.sin(np.radians(el))))
        q,_=on_surface(body,c0,d)
        m.add(spike('ridge'+str(i),q,d+(0,.1,0),h,rr,45))
    for i,(d,h,rr) in enumerate([((.76,.12,.58),.07,.1),((.95,.1,.08),.058,.09)]):
        q,_=on_surface(body,c0,d)
        m.add(spike('crest'+str(i)+'.L',q,np.array(d)+(.06,.08,0),h,rr,40,.05),both=True)
    candle(m,body)
    def feet(cw):
        if cw.name in ('walk','run'):
            cw._exact_bones.update(cw.info.legs)
    clip_tweak(m,feet)
    clip_tweak(m,ground_contact)
    return tex_dense(m,{'flame*':.92,'spark*':.55})