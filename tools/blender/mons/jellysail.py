# 帆水母，珊瑚紫身子、弯月帆，卷尾的亮边从根部一直绕到梢
from kit import *
from mons.jumprope import ground_contact, lie_down
from kit.parts import _tube_mesh, _wrap_part
from kit.anim import _ClipWriter
from kit.base import catmull
from mons._mon34 import thin_decals
from mons._mon59 import tint, off
from mathutils import Quaternion

PINK, CREAM, BLUE, INK, DEEP = '#ca9ce4','#f3e6ff','#61c6f3','#264365','#378ec5'
MASK=[(0,.385),(.134,.412),(.205,.478),(.209,.532),(.182,.554,1),
      (.167,.641),(.111,.68),(.06,.672),(.026,.615),(.022,.559,1),(0,.565)]


def hem(a):
    # 围巾下沿：前面垂成一个尖角。a 是绕着脖子的转角，正前方为零
    return .405-.1*np.maximum(0,1-np.abs(a)/1.36)


def under(ctx,col):
    # 朝下的面往暖里提一点，场景的影子偏蓝，提了才像原画的紫
    x,y,z=ctx.pos.T
    a=np.arctan2(x,-y)
    e=z-hem(a)
    col=tint(col,col*rgb('#dcc2ea'),smoothstep(-.021,-.017,e)*smoothstep(.01,.0,e)*smoothstep(1.35,1.2,np.abs(a)))
    k=smoothstep(.15,-.5,ctx.nrm[:,2])[:,None]
    return np.clip(col*(1+k*np.array([.055,-.03,-.03])),0,1)


def scarf(m,body):
    # 在颈部逐条射线贴合表面。颈口及其下方同高的皮肤用同一条权重曲线
    # 前面压低，让下巴圆圆地盖在围巾上面
    top=lambda a:.425+.05*smoothstep(.75,2.3,np.abs(a))
    prof=[(0,.001),(.1,.015),(.75,.024),(.95,.016),(1.12,-.008)]
    size=32
    bands=[]
    for k,offset in prof:
        ring=[]
        for a in np.arange(size)*2*np.pi/size:
            ray=np.array([np.sin(a),-np.cos(a),0])
            e=hem((a+np.pi)%(2*np.pi)-np.pi)
            p,n=surface_at(body,(0,0,e+(top((a+np.pi)%(2*np.pi)-np.pi)-e)*k),ray)
            ring.append(p+ray*offset)
        bands.append(ring)
    def folds(ctx,col):
        # 围巾从侧后面的结收过来，几道褶子往前面的尖角散开
        x,y,z=ctx.pos.T
        a=np.arctan2(x,-y)
        e=hem(a)
        k=(z-e)/(top(a)-e)
        col=tint(col,'#3f9fd0',smoothstep(.62,.8,k)*.8)
        for a0,a1,k0,k1,w in [(-2.3,-.12,.62,.5,.075),(-2.2,-.5,.36,.24,.07),(2.2,.55,.6,.42,.075)]:
            t=np.clip((a-a0)/(a1-a0),0,1)
            wide=w*np.sin(np.pi*(t*.9+.05))
            col=tint(col,'#24608f',(t>0)*(t<1)*smoothstep(1,.6,np.abs(k-(k0+(k1-k0)*t**2))/np.maximum(wide,1e-4)))
        return tint(col,'#3a93c4',smoothstep(.13,.05,k)*.8)
    p=lathe_part('scarf',Skin(BLUE,folds),[(.405+.05*k,.2) for k,_ in prof],segs=size)
    p.v[:size*len(prof)]=np.vstack(bands)
    w=smoothstep(.36,.49,p.v[:,2])
    p.w={'body':1-w,'head':w}
    p.line=.7
    m.add(p)
    # 结打在卷尾那一侧、尾巴前面，两片叶子一样的尾巴往外张，走路时尾巴往后荡，碰不着
    a=np.radians(-128)
    ray=np.array([np.sin(a),-np.cos(a),0])
    root,_=surface_at(body,(0,0,.446),ray)
    c=Clay(k=.01)
    c.ell(tuple(root+ray*.018),(.026,.026,.03),bone='body')
    knot=c.build('knot',Skin(BLUE,gradient(DEEP,axis=(0,0,-1),lo=-.45,hi=-.425)),tris=52,face=False,sym=False)
    parts=[knot]
    for i,d in enumerate([(-.9,.2,.52),(-.98,.16,-.1)]):
        f=Puff([(-.011,-.012),(.011,-.012),(.031,.05),(.022,.098),(.003,.146,1),(-.024,.1),(-.03,.052)],
               at=tuple(root+ray*.012+np.array([0,0,.008-.016*i])),dir=d,face=(-.45,-.85,.12),thick=.032,rim=.008)
        parts.append(f.part('tie'+str(i),Skin(BLUE,f.half_tint('#3d9bcb',[(0,0),(.004,.07),(.002,.15)],sign=1 if i else -1),
                     f.line('#1f5682',[(0,.005),(.005,.045),(.003,.1)],.0055)),bone='body',tris=92))
    for p in parts:
        # 结和两片尾巴跟着颈口走，各自不变形
        p.w={'body':np.full(len(p.v),.25),'head':np.full(len(p.v),.75)}
        m.add(p)


# 帆的外沿（后为正，高），带 1 的是尖角。前面收成一个尖落在两眼之间，后面三个尖一个比一个低
EDGE=[(-.224,.69,1),(-.25,.732),(-.26,.776),(-.244,.822),(-.206,.866),(-.147,.908),(-.072,.944),(.005,.968),(.08,.983),(.157,.99,1),
      (.138,.944),(.143,.903),(.185,.87),(.262,.85),(.334,.842,1),(.312,.8),(.314,.76),(.36,.727),(.44,.695,1),(.35,.632),(.24,.582),(.16,.54,1)]
RIBS=[[(.15,.98),(.1,.91),(.074,.85),(.066,.775)],[(.324,.839),(.26,.808),(.19,.76),(.12,.705)],[(.426,.695),(.32,.688),(.18,.655)]]


def sail(m):
    # 帆片正好立在中线上。每一列从头顶里面长到外沿，越靠外越薄，左右两面在外沿合成一道锋
    O=np.array([q[:2] for q in EDGE])
    n=len(O)
    L=np.r_[0,np.cumsum(np.hypot(*np.diff(O,axis=0).T))]
    L/=L[-1]
    # 根部埋进头里，沿着头顶的弧走
    a=np.interp(L,[0,.12,.28,.47,.66,.84,1],[148,122,104,72,38,12,-14])*np.pi/180
    B=np.c_[-.035+.2*np.cos(a),.587+.174*np.sin(a)]
    B[0]=(-.196,.69)
    fat=np.interp(L,[0,.05,.16,.4,.62,.85,1],[.006,.015,.034,.04,.032,.022,.012])
    S=np.array([0,.36,.68,.9,1])
    V,N,F=[],[],[]
    for side in (1,-1):
        for j,k in enumerate(S[:-1]):
            for i in range(n):
                q=B[i]+(O[i]-B[i])*k
                h=fat[i]*(1-k**2.2)**.62
                V.append((side*h,*q))
    for i in range(n): V.append((0,*O[i]))
    V=np.array(V)
    at=lambda s,j,i:(2*(len(S)-1)*n if j==len(S)-1 else (0 if s>0 else (len(S)-1)*n)+j*n)+i
    for s in (1,-1):
        for j in range(len(S)-1):
            for i in range(n-1):
                f=[at(s,j,i),at(s,j,i+1),at(s,j+1,i+1),at(s,j+1,i)]
                f=f if s>0 else f[::-1]
                if len({tuple(np.round(V[k],6)) for k in f})>2: F.append(f)
    # 朝向：先按面积平均，外沿那一圈再朝着帆的外面
    N=np.zeros_like(V)
    for f in F:
        c=np.cross(V[f[2]]-V[f[0]],V[f[3]]-V[f[1]])
        for k in f: N[k]+=c
    if (N[:n*(len(S)-1),0]).mean()<0:
        F=[f[::-1] for f in F]
        N=-N
    N/=np.maximum(np.linalg.norm(N,axis=1),1e-9)[:,None]
    for i in range(n):
        d=O[i]-B[i]
        if 0<i<n-1:
            e=O[i+1]-O[i-1]
            t=np.array([-e[1],e[0]])
            t=t/np.linalg.norm(t)*(1 if t@d>0 else -1)
            d=t if len(EDGE[i])<3 else d/np.linalg.norm(d)
        N[2*n*(len(S)-1)+i]=(0,*(d/np.linalg.norm(d)))
    line=[tuple(q) for q in O]
    def paint(ctx,col):
        x,y,z=ctx.pos.T
        head=(np.hypot((y+.035)/.222,(z-.587)/.195)-1)*.21
        rib=np.min([off(y,z,catmull(np.array(r),18)) for r in RIBS],0)
        # 贴着头顶和筋的地方暗，两边交到一起时圆过去
        dark=np.maximum(0,1-head/.062)**2+np.maximum(0,1-rib/.036)**2*smoothstep(.96,.86,z)
        col=tint(col,'#3f9dd0',smoothstep(.24,.29,dark))
        front=off(y,z,line[1:10])
        col=tint(col,'#b4e8fe',smoothstep(.0165,.0135,front)*smoothstep(.75,.79,z)*smoothstep(.1,.07,y))
        back=off(y,z,line[11:15])
        col=tint(col,'#b4e8fe',smoothstep(.0125,.0095,back)*smoothstep(.15,.17,y)*smoothstep(.3,.27,y))
        for cy,cz,ry,rz in [(-.176,.876,.034,.011),(-.142,.888,.022,.011)]:
            u,v=(y-cy)*.66+(z-cz)*-.75,(y-cy)*.75+(z-cz)*.66
            col=tint(col,'#b4e8fe',smoothstep(1.1,.92,np.hypot(v/ry,u/rz)))
        col=tint(col,'#1c4a72',smoothstep(.0062,.0042,rib)*(head>-.03))
        return col
    m.bone('ear.L','head',(0,-.04,.695),(0,0,.98))
    p=Part('sail',V,F,skin=Skin(BLUE,paint),bone='ear.L',uv=np.zeros((len(V),2)))
    p.n=N
    m.add(p)


def scroll(m):
    # 坐标系的副法线指向卷曲内侧，把外缘亮色存成连续的截面坐标
    path=[(.038,.165,.062),(.205,.163,.066),(.361,.187,.061),(.508,.267,.046),(.569,.366,.037)]
    for i,t in enumerate(np.linspace(0,2.55*np.pi,21)):
        r=.138-.012*t
        path.append((.448+r*np.cos(t),.432+r*np.sin(t),.036-.00084*i))
    points=[(-.75*(d-.025),.163+.661*(d-.025),z) for d,z,r in path]
    m.bone('tail1','body',points[0],points[3])
    m.bone('tail2','tail1',points[3],points[6])
    v,faces,uv=_tube_mesh(points,[p[2] for p in path],segs=10,samples=48,up=(.661,.75,0))
    def glaze(ctx,col):
        # 外缘一条蓝，最外面一道亮边；里圈是粉的。奶油色只在尾巴根的底面
        u,v=ctx.uv.T
        y=np.sin(2*np.pi*v)
        col=tint(col,'#b27cc6',smoothstep(.62,.35,np.abs(y-.02))*smoothstep(.3,.12,u)*.75)
        col=tint(col,CREAM,smoothstep(.2,.4,y-.8*smoothstep(.16,.36,u)))
        blue=smoothstep(-.1,.02,y+1.1*(smoothstep(.15,.34,u)-1))
        col=tint(col,'#5fc3f2',blue)
        return tint(col,'#b9ebff',smoothstep(.8,.88,y)*smoothstep(.33,.45,u))
    p=_wrap_part('scroll',v,faces,uv,Skin(PINK,glaze,
           spots(BLUE,[(*(np.array(points[i])+np.array([-.045,-.05,.012])*k),r) for i,k,r in [(1,1.,.017),(2,.95,.013),(3,.4,.011)]],both=False,stretch=(1.4,1.4,.9))),
           bones=['tail1','tail2'],u_override=smoothstep(.14,.39,uv[:,0]))
    m.add(p)


def swim(cw):
    # 下巴压不进围巾：头低的幅度收掉一半
    if cw.name in ('faint','cast'):
        for f in range(1,cw.span+2):
            slot=cw._slot('head',f)
            slot['q']=tuple(Quaternion().slerp(Quaternion(slot['q']),.5))
    # 倒下后压在下面的那条胳膊往前伸，不把身子垫高
    if cw.name=='faint': lie_down(cw,[('arm.L',(1,0,0),-80),('arm.L',(0,1,0),-30)])
    if cw.name in ('walk','run','attack','happy'):
        cw._exact_bones.update(('leg.L','leg.R','root'))
    # 静止时尾巴在体侧，摆到另一端后回摆，过中线时尾尖落后半拍
    if cw.name in ('idle','walk','run'):
        for f in range(1,cw.span+2):
            t=2*np.pi*(f-1)/cw.span
            yaw=-49*(1-np.cos(t))
            add_turn(cw,'tail1',f,(0,0,1),yaw)
            add_turn(cw,'tail2',f,(0,0,1),7*np.sin(t))
    if cw.name=='hit':
        for f in range(1,cw.span+2):
            u=(f-1)/cw.span
            add_turn(cw,'tail1',f,(1,0,0),36*np.sin(np.pi*u)**.68)
    if cw.name!='happy': return
    a=_ClipWriter(cw.info,'swim',30,loop=True)
    for f in range(1,32,2):
        t=(f-1)*np.pi/15
        s=np.sin(t)
        a.set(f,'root',loc=(0,.205,.335+.027*s),rot=[((1,0,0),.92+.044*s)])
        a.set(f,'head',rot=[((1,0,0),-.55-.041*s)])
        a.set(f,'ear.L',rot=[((0,1,0),.115*np.sin(t-.55))])
        a.set(f,'tail1',rot=[((0,0,1),-.58+.27*s),((1,0,0),-.63)])
        a.set(f,'tail2',rot=[((0,0,1),.27*np.sin(t-1.1))])
        for k,j in [('L',1),('R',-1)]:
            a.set(f,'arm.'+k,rot=[((0,1,0),-j*(.5+.44*s)),((1,0,0),.34*np.cos(t))])
            a.set(f,'leg.'+k,rot=[((1,0,0),.43+j*.23*np.cos(t))])
    a.commit()


def build():
    m=Mon('jellysail',gait='biped',energy=.81,habit='tail_wag',tail_wag=.43,ear_soft=.47,
          arms_wide=True,attack_style='lunge')
    m.bone('body',None,(0,0,.112),(0,-.018,.423))
    m.bone('head','body',(0,-.018,.423),(0,-.04,.762))
    m.bone('leg.L',None,(.126,0,.157),(.128,-.02,0),both=True)
    m.bone('arm.L','body',(.182,-.024,.396),(.258,-.064,.282),both=True)
    c=Clay(k=.037)
    c.ell((0,0,.259),(.252,.23,.207),bone='body',name='belly')
    c.ell((0,-.035,.587),(.239,.222,.195),bone='head',name='head')
    c.ell((0,-.076,.552),(.239,.189,.136),bone='head',name='chin')
    c.ell((.136,-.017,.09),(.069,.087,.091),bone='leg.L',both=True,name='foot.L')
    dots=[]
    for a,h,r in [(62,.708,.025),(54,.661,.012),(78,.631,.014),(81,.58,.012),
                  (76,.745,.016),(116,.672,.024),(133,.722,.014),(102,.32,.019),
                  (115,.277,.013),(98,.231,.023),(137,.204,.019),(119,.193,.012)]:
        t=np.radians(a)
        p,n=c.surface((0,-.02,h),(np.sin(t),-np.cos(t),0))
        dots.append((*p,r))
    skin=Skin(PINK,gradient('#bf7fbb',axis=(0,0,-1),lo=-.3,hi=-.035,alpha=.4),
              patch(CREAM,c=(0,-.181,.264),r=(.202,.191,.19),prim=c.prim_id('belly')),
              patch(CREAM,shape='front',c=(0,0,0),poly=smooth_poly(MASK,sym=True),depth=.02),
              spots(BLUE,dots,stretch=(1,1,1.13)),under)
    body=m.add(c.build('body',skin,tris=1564,face=False))
    w=smoothstep(.36,.49,body.v[:,2])
    neck=body.v[:,2]>.30
    body.w['head'][neck]=w[neck]
    body.w['body'][neck]=1-w[neck]
    arm=limb(body,[(.18,-.034,.392),(.239,-.063,.337),(.277,-.082,.285)],
               r=[.043,.052,.039],skin=Skin(PINK),tris=165,until=.01)
    arm.n=arm._clay.grad(arm.v)
    m.add(arm,both=True)
    face(m,body,style='bead',at=(0,-.241,.59),size=(.062,.093),gap=.108,tilt=-4,iris='#61b3d3',
         pupil=INK,rim=INK,cheek=None,mouth=None,skin_col=CREAM)
    m.add(face_draw(body,(0,-.281,.516),[
        ('oval',(0,0,.026,.032),INK),('oval',(-.003,-.01,.017,.013),'#ffa69d')],offset=.002))
    # 只把眼贴外圈埋回面颊，侧看不露贴片的背面
    for p in m.parts:
        if p.name in ('eye.L','eye.R'):
            edge=np.unique(np.r_[0:9,72:81,0:81:9,8:81:9])
            p.v[edge]-=p.n[edge]*.0055
    scarf(m,body)
    sail(m)
    scroll(m)
    thin_decals(m,names=('lid','face_'))
    clip_tweak(m,swim)
    clip_tweak(m,lambda cw: ground_contact(cw) if cw.name!='swim' else None)
    return tex_dense(m,{'scroll':1.14,'tie*':.9,'scarf':1.2,'sail':1.15})
