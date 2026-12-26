# 烟花狐，笑时露一排白牙，颊毛在两边挑起，尾巴的红毛直接变成金焰
from kit import *
from mathutils import Quaternion
from mons.jumprope import ground_contact, lie_down
from mons._mon34 import thin_decals
from mons._mon59 import tint, press, sheet

RED, DARK, INK, CREAM, TAN = '#bd3034','#8d1c2a','#571b18','#ffedc7','#e6c79a'
GOLD, ORANGE, SCARF = '#ffce48','#f87b29','#c14a37'


def blaze(m):
    # 尾部在斜面上卷起，外焰和尾毛共用一张双面的轮廓
    shape=[(-.065,.102),(-.021,-.038),(.124,-.109),(.264,-.087),
           (.365,-.019),(.435,.103,1),(.392,.09,1),(.438,.201),(.422,.312),
           (.453,.387,1),(.391,.352),(.365,.296,1),(.352,.391),(.426,.483),
           (.421,.548),(.361,.583,1),(.377,.516),(.256,.459),(.222,.376),
           (.228,.293,1),(.183,.344),(.187,.409,1),(.142,.37),(.106,.268),
           (.079,.308,1),(.066,.211),(.027,.15)]
    f=Puff(shape,at=(.034,.155,.212),dir=(0,0,1),face=(.64,-.75,0),thick=.183,rim=.018,size=1.12)
    m.bone('tail1','body',(.034,.155,.212),f.at(.194,.116))
    m.bone('tail2','tail1',f.at(.194,.116),f.at(.319,.502))
    sk=Skin(ORANGE,f.edge('#ec5825',.011),
          f.fill(GOLD,[(.007,-.025),(.222,-.053),(.332,-.002),(.384,.08,1),
                 (.339,.069,1),(.408,.219),(.38,.321,1),(.36,.221,1),
                 (.31,.337),(.315,.406),(.352,.468,1),(.273,.411),(.256,.328),
                 (.25,.263,1),(.167,.333,1),(.148,.212),(.109,.23,1)]),
          f.fill(RED,[(-.1,.2),(.091,.306,1),(.135,.232),(.143,.137,1),
                 (.2,.199),(.216,.275,1),(.244,.205),(.24,.112),(.177,.077,1),
                 (.275,.109),(.293,.175,1),(.311,.103),(.28,.044,1),
                 (.35,.052,1),(.231,-.012),(.107,-.038,1),(.223,-.057),(.35,-.013,1),
                 (.253,-.122),(.028,-.143),(-.103,-.044)]),
          f.line('#fff7a1',[(.377,.439),(.405,.487),(.4,.52)],.013))
    tail=f.part('tail',sk,bone='tail1',tris=700)
    w=smoothstep(.234,.519,tail.v[:,2])
    tail.w={'tail1':1-w,'tail2':w}
    # 尾尖很薄，折角大的边分开计算前后两面法线
    tail.n=None
    tail.sharp=116
    tail.glow=.36
    m.add(tail)
    press(m,'tail',f)
    for j,(x,z) in enumerate([(.264,.558),(.356,.666)]):
        spark=Puff([(-.014,-.032),(0,.04,1),(.007,.015),(.022,-.014),(.004,-.045,1)],
                   at=f.at(x,z),dir=(0,0,1),face=(.64,-.75,0),thick=.028,rim=.005)
        p=spark.part('spark'+str(j),Skin(ORANGE,spark.edge(GOLD,.006)),bone='tail2',tris=46)
        p.loose=True
        p.glow=.72
        m.add(p)
        press(m,p.name,spark)


def hem(a):
    # 围巾下沿，前面垂成一个尖角。a 是绕着脖子的转角，正前方为零
    return .597-.088*np.maximum(0,1-np.abs(a)/1.62)


def collar(m,body):
    # 贴着胸口取一圈曲面，中央下垂成三角巾
    prof=[(0,.002),(.12,.014),(.62,.025),(.86,.02),(1.05,-.008)]
    top=.655
    size=24
    bands=[]
    for k,offset in prof:
        ring=[]
        for a in (np.arange(size)+.5*size)%size*2*np.pi/size:
            ray=np.array([np.sin(a),-np.cos(a),0])
            e=hem((a+np.pi)%(2*np.pi)-np.pi)
            z=e+(top-e)*k
            p,n=surface_at(body,(0,0,z),ray)
            radius=np.linalg.norm(p[:2])
            # 最上面一圈收进脖子里，不留缝
            if offset>0: radius=np.clip(radius,.14,.183)
            ring.append(np.array([0,0,z])+ray*(radius+offset))
        bands.append(ring+ring[:1])
    def folds(ctx,col):
        # 褶子跟着尖角走，靠胡子的上沿压一道影子
        x,y,z=ctx.pos.T
        a=np.arctan2(x,-y)
        k=(z-hem(a))/(top-hem(a))
        col=tint(col,'#a3352a',smoothstep(.72,.9,k)*.85)
        col=tint(col,'#d25c41',smoothstep(.2,.1,np.abs(k-.3))*smoothstep(1.5,.9,np.abs(a))*.7)
        for a0,a1,k0,k1,w in [(-1.5,1.15,.42,.5,.05),(-.95,1.75,.72,.6,.06),(.45,2.2,.26,.36,.06),(-2.3,-.75,.4,.62,.045)]:
            t=(a-a0)/(a1-a0)
            wide=w*np.sin(np.pi*np.clip(t,.02,.98))
            col=tint(col,'#84231f',(t>0)*(t<1)*smoothstep(1,.6,np.abs(k-(k0+(k1-k0)*t))/np.maximum(wide,1e-4)))
        return tint(col,'#a3352a',smoothstep(.12,.05,k)*.8)
    cloth=sheet('scarf',bands,Skin(SCARF,folds),bone='body')
    w=smoothstep(.536,.713,cloth.v[:,2])
    cloth.w={'head':w,'body':1-w}
    cloth.line=.8
    m.add(cloth)
    # 结打在火尾那一侧的后颈，两片叶子一样的尾巴往上往外张开
    a=np.radians(136)
    ray=np.array([np.sin(a),-np.cos(a),0])
    root=np.array([0,0,.652])+ray*.168
    c=Clay(k=.01)
    c.ell(tuple(root),(.03,.03,.034),bone='body')
    parts=[c.build('knot',Skin(SCARF,gradient('#8f2a22',axis=(0,0,-1),lo=-.655,hi=-.625)),tris=56,face=False,sym=False)]
    for i,d in enumerate([(.5,.22,.86),(.86,.36,.36)]):
        f=Puff([(-.013,-.012),(.013,-.012),(.034,.06),(.029,.112),(.006 if i else -.012,.176,1),(-.025,.12),(-.033,.062)],
               at=tuple(root+np.array([.008,.004,.012-.02*i])),dir=d,face=(.42,-.9,.1),thick=.03,rim=.008,size=1.1)
        parts.append(f.part('tie'+str(i),Skin('#cf4c37',f.edge('#eeb030',.0125),
                     f.fill('#cf4c37',[(-.05,-.03),(.05,-.03),(.05,.03),(.012,.05),(-.012,.05),(-.05,.03)]),
                     f.line('#84231f',[(0,.0),(.004,.045),(0,.1)],.006)),bone='body',tris=96))
        parts[-1].leaf=f
    for p in parts:
        m.add(p)
        if p.name!='knot': press(m,p.name,p.leaf)
        p.w={'body':np.full(len(p.v),.3),'head':np.full(len(p.v),.7)}


# 脸毛外沿：从胡子尖到耳根（侧，前，高，是什么）。每一簇是凹口、鼓出来的下沿、尖：下沿圆鼓，上沿直，和原画一样
FRINGE=[(0,-.21,.6,'尖'),(.034,-.212,.622,'鼓'),(.06,-.2,.654,'凹'),
        (.088,-.196,.634,'鼓'),(.114,-.176,.638,'尖'),(.114,-.16,.674,'凹'),
        (.146,-.146,.66,'鼓'),(.168,-.118,.674,'尖'),(.156,-.106,.706,'凹'),
        (.186,-.088,.7,'鼓'),(.206,-.052,.72,'尖'),(.186,-.05,.748,'凹'),
        (.212,-.026,.75,'鼓'),(.226,.014,.778,'尖'),(.194,-.002,.796,'凹'),
        (.206,.018,.806,'鼓'),(.207,.05,.846,'尖'),(.146,-.002,.829,'凹')]
# 脸毛贴着脸长出来的地方：（绕头转多少度，高）
ROOTS=[(0,.7),(8,.7),(16,.7),(24,.703),(33,.71),(42,.72),(52,.733),(60,.746),(68,.762),(76,.78),(84,.79),(91,.801),(98,.815),(103,.827)]


def ruff(m,body):
    # 一整圈脸毛做成一张干净的面：从嘴边长出来，往下往后张，外沿是一个个尖。背面再收回脖子里
    half=[]
    kind=[q[3] for q in FRINGE]
    # 根按外沿走了多远来分，一簇里的几列挨着长出来
    walk=np.r_[0,np.cumsum([1. if kind[i] in ('鼓','凹') else .7 for i in range(1,len(FRINGE))])]
    walk=walk/walk[-1]*(len(ROOTS)-1)
    roots=[[np.interp(t,range(len(ROOTS)),[q[j] for q in ROOTS]) for j in (0,1)] for t in walk]
    for (e,(deg,h)) in zip([q[:3] for q in FRINGE],roots):
        a=np.radians(deg)
        ray=np.array([np.sin(a),-np.cos(a),0])
        p,face_n=surface_at(body,(0,-.045,h),ray)
        half.append((p,np.array(e),ray,face_n))
    n=len(half)
    cols=[tuple(q*[-1,1,1] for q in h) for h in half[:0:-1]]+half
    w=len(cols)
    kind=np.array(kind[:0:-1]+kind)
    lift={'尖':.02,'鼓':.02,'凹':.012}
    notch=np.array([i for i in range(n) if FRINGE[i][3]=='凹'][:-1])
    S=[0,.34,.7,1]
    V,N,U=[],[],[]
    for k in S:
        for i,(p,e,r,face_n) in enumerate(cols):
            out=np.array([r[0],r[1],-.35])
            out/=np.linalg.norm(out)
            puff=0 if i in (0,w-1) else lift[kind[i]]
            q=p+(e-p)*k+out*(puff*4*k*(1-k)-(.007 if k==0 else 0))
            V.append(q)
            d=(e-p)/np.linalg.norm(e-p)
            up=r-d*(r@d)
            up/=np.linalg.norm(up)
            # 根上接着脸的法线，看不出接缝
            N.append(face_n if k==0 else up*(1-.67*k**6)+d*k**6*.75)
            U.append((i,k))
    # 背面：从毛尖收回头里，两头和正面的根合在一起，从后面看也是实的
    for i,(p,e,r,_) in enumerate(cols):
        c=min(1,min(i,w-1-i)/2)
        V.append(p-r*.012+np.array([0,.03,.004]) if c else V[i])
        N.append(np.array([-r[0]*.2,.75,-.65]))
        U.append((i,1.4))
    F=[[j*w+i,(j+1)*w+i,(j+1)*w+i+1,j*w+i+1] for j in range(len(S)) for i in range(w-1)]
    V,N=np.array(V),np.array(N)
    N/=np.linalg.norm(N,axis=1)[:,None]
    f=F[w//2]
    if np.cross(V[f[1]]-V[f[0]],V[f[2]]-V[f[0]])[1]>0: F=[q[::-1] for q in F]
    def fur(ctx,col):
        # 凹口往上带一笔浅褐，尖和尖之间就分得开了
        # 竖着那一列是按圆周插值的，只用四分之一圈
        t,k=ctx.uv.T*[[1],[4]]
        g=np.abs(t-n+1)
        d=np.min(np.abs(g[:,None]-notch[None]),axis=1)
        col=tint(col,'#dcab6c',smoothstep(1,.45,d/np.maximum(.8*(k-.52),1e-3))*(k>.52)*(k<=1.01)*.7)
        # 背面只有尖上是奶油色，往里就是头后面的红，从后面看是红头两边露出毛尖
        col=tint(col,'#e3bd86',smoothstep(1.0,1.03,k))
        return tint(col,'#a52a30',smoothstep(1.13,1.17,k))
    p=Part('ruff',V,F,skin=Skin(CREAM,fur),bone='head',uv=np.array(U)*[1,.25],n=N)
    p.glow=np.where(np.array(U)[:,1]>1.1,.45,.55)
    p.line=np.where(np.array(U)[:,1]<.5,0.,.85)
    p._flat=np.array(U)*[.034,.13]
    m.add(p)


def sly(side,size):
    # 细长的斜眼：眼白是一条往外挑的楔子，深褐眼珠靠里，上眼皮一道粗墨线，没有白圈
    from kit.face import VectorCanvas
    cv=VectorCanvas(size,size,aa=4)
    pts=lambda q:[(x*side,y) for x,y in q]
    top=[(-.93,-.72),(-.62,.02),(-.16,.5),(.36,.6),(.93,.1)]
    eye=cv.sd_curved_poly(pts(top+[(.45,-.22),(-.25,-.5)]),samples_per_seg=8)
    cv.fill(eye,'#fffdf6')
    cv.push_clip(eye)
    cv.fill(cv.sd_ellipse(-.1*side,.02,.4,.66),'#3d1512')
    cv.fill(cv.sd_ellipse(-.1*side,-.3,.24,.2),'#6b2a20',alpha=.9,soft=.08)
    cv.fill(cv.sd_ellipse(-.24*side,.22,.105,.15),'#ffffff')
    cv.pop_clip()
    cv.stroke_curve(pts([(.93,.1),(.45,-.22),(-.25,-.5),(-.93,-.72)]),'#571b18',w0=.045,taper=.3,samples=20)
    cv.stroke_curve(pts([(-.97,-.8)]+top[1:4]+[(.99,.14)]),'#3d1512',w0=.21,taper=.35,samples=28)
    return cv.render()


def twist(cw,bone,f,deg):
    # 手臂抬过肩以后，绕自己转 deg 度，抬得越高转得越足
    from mathutils import Quaternion, Vector
    rec=cw._slot(bone,f)
    q=Quaternion(rec['q'])
    up=(cw.info._inv3[bone].inverted()@(q@Vector((0,1,0)))).normalized().z
    k=float(smoothstep(-.2,.45,np.array([up]))[0])
    rec['q']=tuple(q@Quaternion((0,1,0),np.radians(deg*k)))


def build():
    m=Mon('fireworkfox',gait='biped',energy=.93,
          tail_wag=.54,ear_soft=.56,habit='ear_flick',attack_style='swipe')
    m.bone('body',None,(0,0,.246),(0,-.032,.615))
    m.bone('head','body',(0,-.032,.615),(0,-.079,.901))
    m.bone('arm.L','body',(.153,-.01,.565),(.308,-.076,.348),both=True)
    m.bone('leg.L',None,(.135,0,.323),(.172,-.015,0),both=True)
    c=Clay(k=.036)
    c.bean([(.174,0,0),(.308,.202,.19),(.472,.176,.172),(.565,.178,.15,-.009),
            (.643,.146,.128,-.02),(.69,0,0,-.039)],bone='body',name='chest')
    c.ell((0,-.045,.802),(.144,.142,.143),bone='head',name='skull')
    c.ell((0,-.07,.752),(.148,.122,.078),bone='head',name='cheek',k=.03)
    c.ell((0,-.188,.75),(.085,.086,.056),bone='head',name='snout',k=.028)
    c.ell((0,-.176,.779),(.04,.08,.033),bone='head',name='bridge',k=.024)
    c.tube([(.134,.0,.336),(.15,-.008,.231),(.146,.026,.117),(.174,-.001,.05)],
           r=[.075,.09,.057,.05],k=.021,crease=.31,bone='leg.L',name='leg.L',both=True)
    c.ell((.186,-.045,.039),(.068,.1,.04),bone='leg.L',name='paw.L',both=True,k=.022)
    c.ell((.145,-.023,.24),(.09,.12,.121),bone='leg.L',name='thigh.L',both=True,k=.03)
    chest=c.prim_id('chest')
    face_poly=[(0,.64),(.1,.65),(.17,.7),(.19,.77),(.18,.842),(.113,.824),(.04,.801),(.024,.786),(0,.775)]
    skin=Skin(RED,gradient(DARK,axis=(0,0,-1),lo=-.4,hi=-.08,alpha=.5),
              patch(CREAM,shape='front',c=(0,0,0),depth=.01,prim=chest,
                    poly=smooth_poly([(0,.189),(.105,.233),(.152,.354),(.115,.543),(0,.615)],sym=True)),
              patch(CREAM,shape='front',c=(0,0,0),depth=.064,back_cut=-1,poly=smooth_poly(face_poly,sym=True)),
              strokes('#6d1720',[[(x,-.067,.079),(x,-.121,.065),(x,-.142,.021)]
                           for x in [.169,.209]],w=.005,depth=.065))
    def fur(ctx,col):
        x,y,z=ctx.pos.T
        # 头后面是红的，脸毛底下就换色
        turn=np.degrees(np.arctan2(np.abs(x),-(y+.045)))
        root=np.interp(turn,[q[0] for q in ROOTS],[q[1] for q in ROOTS])
        col=tint(col,'#a52a30',(z>.6)*np.maximum(smoothstep(100,104,turn),z<root-.015))
        # 脚背朝天的那一面压暗，免得反出一块白
        col=tint(col,'#8a1f2a',smoothstep(.35,.8,ctx.nrm[:,2])*smoothstep(.17,.13,z)*.7)
        cream=smoothstep(.1,.03,np.abs(col-rgb(CREAM)).max(1))
        a=np.arctan2(x,-y)
        e=z-hem(a)
        col=tint(col,TAN,cream*smoothstep(.3,.19,z)*.95)
        return tint(col,TAN,cream*(z<.6)*smoothstep(-.02,-.016,e)*.9)
    skin.layers.append(fur)
    skin.layers.append(patch(GOLD,shape='front',c=(0,0,.411),depth=.01,prim=chest,
                    poly=smooth_poly(star_poly(.078,.043)),edge_col='#d8822d',edge_w=.004))
    body=m.add(c.build('body',skin,tris=1640,face=False,voxel=.008))
    w=smoothstep(.536,.713,body.v[:,2])
    neck=body.v[:,2]>.47
    body.w['head'][neck]=w[neck]
    body.w['body'][neck]=1-w[neck]
    # 脚背的法线往前往外倒一点，斜着看过去边光不会在脚背上白一块
    top=(body.v[:,2]<.125)&(body.n[:,2]>.25)
    lean=np.stack([np.sign(body.v[:,0])*(np.abs(body.v[:,0])-.17)*4,(body.v[:,1]-.02)*7,np.zeros(len(body.v))],1)
    body.n=np.where(top[:,None],unit(body.n+lean),body.n)
    # 奶油色的地方少吃一点场景的蓝影子，不然发灰
    x,y,z=body.v.T
    body.glow=.55*np.maximum(smoothstep(.2,.16,np.abs(x))*smoothstep(.62,.66,z)*smoothstep(.85,.81,z)*smoothstep(-.02,-.05,y),
                            smoothstep(.15,.1,np.abs(x))*smoothstep(.17,.23,z)*smoothstep(.6,.55,z)*smoothstep(-.05,-.1,y))
    def sleeve(ctx,col):
        return tint(col,'#9a2430',smoothstep(.5,.33,ctx.pos[:,2])*.75)
    arm=limb(body,[(.14,-.015,.571),(.22,-.043,.496),(.29,-.075,.401),(.303,-.098,.35)],
              r=[.06,.059,.05,.053],skin=Skin(RED,sleeve,strokes('#6d1720',
                   [[(x,-.152,.352),(x+.002,-.143,.32),(x+.002,-.118,.302)] for x in (.296,.321)],w=.005,depth=.04,both=False)),
              more=lambda c:c.ell((.275,-.132,.357),(.024,.027,.034),bone='arm.L',k=.01),tris=200,until=.01)
    arm.n=arm._clay.grad(arm.v)
    m.add(arm,both=True)
    # 前臂外侧贴着的小火：黄边红芯，薄薄一片
    flame=Puff([(.02,-.113,1),(-.012,-.05),(-.035,.008),(-.028,.06),(-.026,.118,1),(.002,.078),(.012,.03),(.015,-.018),
                (.036,.034,1),(.047,-.022),(.036,-.08)],at=(.287,-.103,.512),
                dir=(-.34,.13,1),face=(.6,-.78,.3),thick=.03,rim=.008,size=1.08)
    p=flame.part('fire.L',Skin('#efb637',flame.fill('#d8382a',[(.006,-.055),(-.02,.012),(-.016,.05),(-.018,.082,1),(.0,.045),(.006,-.012),(.019,-.032),
              (.034,.004,1),(.034,-.036),(.02,-.068,1),(.008,-.025)])),bone='arm.L',tris=132)
    p.glow=.57
    p.line=.7
    m.add(p,both=True)
    press(m,'fire.L',flame)
    e=Puff([(-.052,-.029),(.051,-.028),(.06,.041),(.027,.133,1),(-.042,.074)],
           at=(.101,-.043,.872),dir=(.21,0,1),face=(.35,-1,0),thick=.066,rim=.011)
    m.bone('ear.L','head',e.at(0,0),e.at(0,.105),both=True)
    ear=e.part('ear.L',Skin(RED,e.fill(INK,[(-.032,.03),(-.007,.077),(.022,.112,1),(.041,.006)],sides='front'),
          e.fill('#f2867a',[(-.026,.031),(.019,.097,1),(.035,.012)],sides='front')),bone='ear.L',tris=140)
    # 耳朵根厚、尖薄，从侧面看也是三角，不是一根柱子
    f=np.array([.35,-1,0])/np.hypot(.35,1)
    q=(ear.v-np.array(e.at(0,0)))
    up=np.clip((q@np.array(e.M[:,1]))/.133,0,1)
    ear.v=ear.v+f*((q@f)*(.45-1.12*up))[:,None]
    m.add(ear,both=True)
    face(m,body,style='bead',at=(0,-.208,.825),size=(.07,.046),gap=.071,iris=RED,
         pupil=INK,rim=INK,cheek=None,mouth=None,skin_col=RED)
    for p in m.parts:
        if p.name in ('eye.L','eye.R'): p.img=sly(1 if p.name=='eye.L' else -1,p.img.shape[1])
    for j in [-1,1]:
        m.add(face_draw(body,(j*.064,-.18,.871),[('fill',[(-j*.034,-.009),(-j*.022,.007),(j*.006,.013),(j*.036,.006),(j*.012,-.008)],CREAM)],
                        name='brow'+str(j),tilt=j*16))
    grin=m.add(face_draw(body,(0,-.3,.748),[
        ('fill',[(-.066,.016),(0,.004),(.079,.024),(.04,-.021),(0,-.028),(-.04,-.02)],INK),
        ('fill',[(-.057,.01),(0,-.001),(.067,.015),(.035,-.016),(0,-.022),(-.035,-.015)],'#fffef8'),
        ('line',[(-.045,-.006),(0,-.011),(.02,-.009)],.002,'#c9b3a6'),
        ('line',[(-.027,.004),(-.024,-.014)],.0016,'#c9b3a6'),
        ('line',[(.02,-.009),(.028,-.014),(.034,-.004),(.05,-.001)],.0032,INK),
        ('line',[(-.074,.024),(-.048,.009),(0,.008),(.05,.012),(.084,.03)],.006,INK),
        ('line',[(0,.008),(0,.026)],.004,INK)]))
    # 牙那块贴片的受光照着底下的脸来，不留方块印子
    near=np.array([np.argmin(((body.v-q)**2).sum(1)) for q in grin.v])
    grin.glow=body.glow[near]
    grin.n=body.n[near]
    # 眼睛贴片最外一圈压到脸上，从侧后方看不见它翘起来的背面
    for p in m.parts:
        if p.name in ('eye.L','eye.R'):
            edge=np.where((np.abs(np.asarray(p.img_uv)-.5)>.49).any(1))[0]
            for i in edge:
                o=np.array([0,-.045,p.v[i,2]])
                ray=unit(p.v[i]-o)
                p.v[i]=surface_at(body,tuple(o),ray)[0]-ray*.0004
    nose=Clay(k=.008)
    nose.ell((0,-.266,.784),(.0225,.014,.012),bone='head')
    nose.ell((0,-.268,.777),(.012,.012,.011),bone='head')
    m.add(nose.build('nose',Skin('#4d1b20',spots('#a8565a',[(-.004,-.278,.791,.009)],both=False,stretch=(1.3,1,.55))),
                     tris=48,voxel=.0045,face=False,sym=False)).line=.55
    ruff(m,body)
    collar(m,body)
    blaze(m)
    thin_decals(m,names=('lid','face_'))
    def step(cw):
        if cw.name in ('walk','run','attack','happy'):
            cw._exact_bones.update(('leg.L','leg.R','root'))
        # 静止时尾巴在体侧，摆到另一端后回摆，过中线时尾尖落后半拍
        if cw.name in ('idle','walk','run'):
            for f in range(1,cw.span+2):
                t=2*np.pi*(f-1)/cw.span
                yaw=48*(1-np.cos(t))
                add_turn(cw,'tail1',f,(0,0,1),yaw)
                add_turn(cw,'tail2',f,(0,0,1),-7*np.sin(t))
        if cw.name=='cast':
            # 念咒时头仰一半就够，脸一直看得见
            for f in range(1,cw.span+2):
                slot=cw._slot('head',f)
                slot['q']=tuple(Quaternion().slerp(Quaternion(slot['q']),.45))
        if cw.name=='attack':
            # 先完成出拳的重心转移，再求脚掌的接触点
            from kit.motion import _punch
            _punch(cw)
        if cw.name in ('cast','happy'):
            from kit.motion import _wide_arms
            _wide_arms(cw)
        if cw.name in ('attack','cast','happy'):
            # 身子后仰的时候尾巴往后让一让，不碰围巾的两片尾巴。手举高时小臂自己转一转，火朝外，不插进颊毛
            for f in range(1,cw.span+2):
                k=np.sin(np.pi*(f-1)/cw.span)**.6 if 1<f<cw.span+1 else 0
                add_turn(cw,'tail1',f,(0,0,1),(16 if cw.name=='attack' else 26)*k)
                if cw.name!='attack':
                    for j,b in [(1,'arm.L'),(-1,'arm.R')]: twist(cw,b,f,j*72)
        ground_contact(cw)
        if cw.name=='faint':
            # 侧躺：尾巴先甩到身后再落下，别垫在身子底下
            lie_down(cw,[('tail1',(0,0,1),24),('arm.L',(1,0,0),-80),('arm.L',(0,1,0),-30)])
        if cw.name=='run':
            # 腾空段跨过循环边界，最后一帧与起跳前的根骨高度一致
            cw._slot('root',cw.span+1)['l']=cw._slot('root',1)['l']
    clip_tweak(m,step)
    return tex_dense(m,{'tail':.78,'scarf':.85,'tie*':.75,'ear*':.85,'fire*':.95,'arm*':.55,'ruff':.9})
