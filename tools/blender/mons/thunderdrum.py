# 雷鼓兽。量四面图：正面总宽 0.71、侧面 0.62；脸宽 0.36、下巴 0.51、鬃毛外沿半宽 0.30、背后垂到 0.42；鼓皮直径 0.24
# 鬃毛：里面一只小一圈的芯子，外面一层一层尖叶子一样的毛绺；鼓和肚皮跟同一根躯干骨
from kit import *
from kit.face import VectorCanvas
from kit.parts import _sweep_rings, _tube_mesh, _wrap_part
from mons.canyonant import oval, rod
from mons.cactuskid import steps
from mons._mon55 import blade_part, petal_img, share, warm, wedges, ringed, smooth_n, fix_n

GOLD, CREAM, INK, RED, DEEP = '#f5bd37', '#fdf3d8', '#683817', '#c33535', '#9a282e'
WIRE, DIM, METAL = '#635b53', '#3a3431', '#c1c0b9'
CORD=[(-.010,.050,.200),(-.034,.138,.200),(-.078,.190,.188),(-.146,.208,.168),(-.242,.206,.144),(-.362,.178,.183),
      (-.406,.132,.278),(-.369,.102,.36),(-.29,.1,.361),(-.255,.108,.301),
      (-.319,.111,.246),(-.408,.083,.231),(-.49,.032,.317),(-.444,-.001,.455)]

# ---------- 鬃毛 ----------
MC, MR = np.array((0,-.012,.708)), np.array((.232,.196,.242))      # 芯子的圆心和半径
RING=petal_img('#b42b2f','#a4282d',None,'#701a23',size=56,crease=(0,0),edge=0,tip_ink=0,mid=.045)      # 朝着光的那一圈，底色压深一点才不发粉
LOCK=petal_img(RED,'#b52f32',None,'#7a1d26',size=56,crease=(0,0),edge=0,tip_ink=0,mid=.045)
LOW=petal_img(DEEP,'#8a242b',None,'#5e151d',size=48,crease=(0,0),edge=0,tip_ink=0,mid=.045)
NAPE=petal_img('#b93033','#b93033',None,'#7a1d26',size=32,crease=(0,0),edge=0,tip_ink=0)      # 和芯子一个颜色，根部才看不出接缝
FRONT=lambda V:unit(unit((V-MC)/MR**2)*.45+np.array((0,-1.,0)))      # 外圈的毛朝前受光：朝外的话整圈边光发粉
MASS=(lambda V:unit((V-MC)/MR**2),.55)


def tuft(name,th,ph,L,half,lift,img,drop=0.,swirl=0.,nv=2,bone='head',out=.55,line=.55,k=.45,bend=(0,0,0),cup=-.05,fwd=None):
    """从芯子里长出来的一绺：th 绕着脸转（0 在头顶，正的往怪兽左边），ph 往前（正）往后（负）多少度；
    根部埋在芯子里、贴着往后走，尖再翘出来 lift；drop 尖往下坠，swirl 尖往旋转方向带一点"""
    t,p=np.radians(th),np.radians(ph)
    n=np.array((np.sin(t)*np.cos(p),-np.sin(p),np.cos(t)*np.cos(p)))
    o=MC+MR*n
    n=unit(n/MR)
    side=np.array((np.cos(t),0,-np.sin(t)))
    back=np.array((0,1.,0)); back=unit(back-n*(back@n))
    r=unit(np.array((np.sin(t),0,np.cos(t))))
    f=unit(back*.75+r*out+side*swirl+np.array((0,0,-1.))*drop)
    f=unit(f-n*min(0,f@n))
    path=[o-n*.034-f*L*.20,o-n*.006+f*L*.22,o+f*L*.62+n*lift*.60,
          o+f*L*.62+n*lift*.60+unit(f+np.asarray(bend,float))*L*.45]
    return blade_part(name,path,n,np.array((.95,.96,.56,0))*half,[.009,.011,.008,0],img,bone,cup=cup,crease=0,nv=nv,mass=(fwd or MASS[0],k),line=line)


def mane(m):
    seg=18
    ang=np.arange(seg)*2*np.pi/seg
    rows=[]
    for p in (34,18,-4,-28,-56):
        c,s=np.cos(np.radians(p)),np.sin(np.radians(p))
        fw=.105*max(0,min(1,(p+10)/40))                    # 头顶那一段往前盖到发际线，额发后面不露金色的头皮
        rows.append([MC+MR*(np.sin(a)*c,-s,np.cos(a)*c)+np.array((0,-fw*max(0,np.cos(a))**2,.006*max(0,np.cos(a)))) for a in ang])
    # 芯子两侧画上往后甩的毛缝，脸和外圈毛绺之间不是一整片光溜溜的红
    hair=[]
    for s in (1,-1):
        for th,dth,w in [(30,9,.007),(47,13,.009),(64,14,.008),(82,13,.010),(100,12,.008),(118,10,.009),(134,8,.007)]:
            q=[]
            for ph,g,k in [(33,0,.15),(20,.25,.8),(6,.6,1.),(-8,1.,.05)]:
                t,p=np.radians(s*(th+dth*g)),np.radians(ph)
                q.append((*(MC+MR*np.array((np.sin(t)*np.cos(p),-np.sin(p),np.cos(t)*np.cos(p)))),max(.0006,w*k)))
            hair.append(q)
    m.add(_wrap_part('mane',*_sweep_rings(rows),Skin('#b93033',gradient('#97272d',axis=(0,0,-1),lo=-.62,hi=-.44),wedges('#8c232a',hair)),bone='head'))
    # 外面一圈 14 绺（头顶两绺让给额发），贴着脸往外炸开、尖往后往下弯
    ring=[]
    for s in (1,-1):
        for th,L,out,bx,bz in [(25,.140,.28,.55,-.15),(48,.146,.46,.33,-.42),(70,.124,.56,.08,-.56),(92,.146,.57,0,-.60),(114,.124,.54,.12,-.45),(136,.138,.44,.22,-.30)]:
            ring.append(tuft('ring',th*s,10,L,.070,.030,RING,out=out,k=.52 if th<130 else .25,fwd=FRONT if th<130 else None,bend=(bx*s,0,bz)))
    m.add(share(ring,'ring'))
    # 第二层 9 绺：头顶和后脑，颜色深一层，错开半格
    m.add(share([tuft('mid',th,-14,.150,.074,.024,LOW,out=o,k=.40,bend=(0,0,-.7)) for th,o in
                 [(0,.18),(36,.30),(-36,.30),(59,.45),(-59,.45),(82,.48),(-82,.48),(106,.45),(-106,.45)]],'mid'))
    # 后脑是一整片顺滑的红（四面图就是这样），脖子上面两排错开的尖毛：上排和芯子同色，下排深一层，正中垂到 0.42
    def hang(items,y0,img,name):
        out=[]
        for x,z in items:
            y=y0-1.7*x*x
            out.append(blade_part(name,[(x*.80,y-.050,z+.170),(x*.92,y+.004,z+.108),(x,y+.016,z+.052),(x*1.03,y+.010,z)],
                                  (x*2.2,1,.05),np.array((.85,1.,.70,0))*.060,[.012,.014,.010,0],img,'head',cup=-.16,crease=0,nv=2,mass=(MASS[0],.75),line=.8))
        m.add(share(out,name))
    hang([(0,.420),(.080,.450),(-.080,.450),(.156,.492),(-.156,.492),(.216,.545),(-.216,.545)],.158,LOW,'hang')
    hang([(.042,.496),(-.042,.496),(.122,.524),(-.122,.524),(.190,.572),(-.190,.572)],.176,NAPE,'hangtop')


def forelock(m):
    """两角中间搭下来的额发：正中一个 V 尖到 0.79，往上甩成三个大卷：1.0、0.97、0.93"""
    M=(lambda V:unit((V-np.array((0,-.08,.80)))*(1,.9,1)),.88)
    def lock(p,q,w,h,cup=-.25,nv=2):
        return blade_part('fringe',p,q,np.array(w),h,LOCK,'head',cup=cup,crease=0,nv=nv,mass=M,line=.8)
    v=[lock([(.016,-.200,.935),(.016,-.262,.890),(.020,-.288,.838),(.026,-.292,.785)],(0,-1,.45),(.072,.082,.056,0),[.018,.020,.015,0],-.28,4),
       lock([(-.045,-.200,.915),(-.062,-.254,.875),(-.060,-.275,.842),(-.046,-.283,.806)],(-.3,-1,.40),(.036,.042,.028,0),[.014,.016,.012,0]),
       lock([(.066,-.200,.915),(.080,-.250,.872),(.080,-.268,.842),(.070,-.276,.812)],(.3,-1,.40),(.030,.034,.022,0),[.014,.016,.012,0]),
       # 三个卷：从额前往上往后甩
       lock([(.034,-.262,.868),(.020,-.258,.930),(-.024,-.222,.976),(-.100,-.176,1.)],(.10,-1,.40),(.072,.082,.048,0),[.018,.024,.014,0],-.18,4),
       lock([(.080,-.236,.868),(.104,-.224,.916),(.114,-.194,.950),(.098,-.150,.976)],(.35,-1,.35),(.050,.058,.034,0),[.016,.020,.012,0],-.15),
       lock([(-.062,-.222,.862),(-.124,-.202,.898),(-.186,-.164,.920),(-.250,-.112,.916)],(-.25,-.9,.70),(.052,.062,.036,0),[.016,.020,.012,0],-.15)]
    m.add(share(v,'fringe'))


def bib(m):
    """下巴底下的围兜：上下两整圈毛边，下沿剪成一个个尖，正中那个尖垂到 0.385，盖住鼓的上沿。
    墨线只走下沿的锯齿，里面是一整团红，和原画一样"""
    def w(V):
        k=np.clip((V[:,2]-.395)/.14,.15,1)
        return {'head':k,'body':1-k}
    def row(tips,deep,col,dy,name):
        half=[]                                              # 正中往一边数：尖、往上收的边、缝……
        a0,z0=tips[0]
        if a0>0: half=[(0,z0+deep),(a0*.34,z0+deep*.52)]      # 正中是缝的那一层
        for (a0,z0),(a1,z1) in zip(tips[:-1],tips[1:]):
            g=a1-a0; v=max(z0,z1)+deep
            half+=[(a0,z0),(a0+g*.33,z0+(v-z0)*.52),(a0+g*.5,v),(a0+g*.67,z1+(v-z1)*.52)]
        half.append(tips[-1])
        edge=[(-a,z) for a,z in half[:0:-1]]+half
        rows=[]
        for k in range(4):
            r=[]
            for a,z in edge:
                g=np.radians(a); R=.128+.030*np.abs(np.sin(g))
                d,zz=((-.022,.580),(.022,.580-(.580-z)*.40),(.020,z),(-.012,.570))[k]
                r.append((np.sin(g)*(R+d),-.095+dy-np.cos(g)*(R+d),zz))
            rows.append(r)
        R=np.array(rows); K=len(edge)
        V=R.reshape(-1,3); F=[]
        for i in range(3):
            for j in range(K-1):
                p,q,u,v=i*K+j,i*K+j+1,(i+1)*K+j+1,(i+1)*K+j
                F+=[(p,q,u),(p,u,v)]
        e=K-1                                                # 两头封上，从斜后方看不到里面
        F+=[(0,K,2*K),(0,2*K,3*K),(3*K+e,2*K+e,K+e),(3*K+e,K+e,e)]
        F=np.array(F)
        c=V[F[:4*(K-1)]].mean(1)-(0,-.095,0); nn=np.cross(V[F[:,1]]-V[F[:,0]],V[F[:,2]]-V[F[:,0]])[:4*(K-1)]
        if np.sum(nn[:,:2]*c[:,:2])<0: F=F[:,::-1]
        U=np.stack([np.repeat([0,.4,.8,1],K),np.tile(np.linspace(0,1,K),4)],1)
        p=_wrap_part(name,V,F,U,Skin(col,gradient('#86222a',axis=(0,0,-1),lo=-.50,hi=-.40,alpha=.55)),bone='head',line=.8)
        p.w=w(p.v)
        p.n=fix_n(V,F,unit(smooth_n(V,F)*.25+unit(V*(1,1,0)+(0,.095,0))*.75))
        m.add(p)
    row([(0,.385),(35,.414),(70,.448),(104,.485)],.060,DEEP,-.018,'bib')
    row([(17.5,.446),(52,.468),(86,.500)],.050,'#bb2f33',-.032,'bibtop')


# ---------- 头 ----------
def ear_img():
    cv=VectorCanvas(64,64,aa=4)
    x,u=cv.x,(cv.y+1)/2
    cv.fill(x*0-1,GOLD)
    cv.fill(np.minimum(x-.22+.30*(u-.45)**2,.90-u),'#cc8f33',soft=.03)      # 往下折的半边在暗处
    cv.stroke_curve([(.20,-.86),(.24,-.1),(.16,.70)],INK,w0=.05,taper=.8,samples=20)
    return cv.render()


def face_and_horns(m):
    c=Clay(k=.034)
    c.ell((0,-.126,.731),(.176,.154,.18),bone='head')
    c.ell((0,-.193,.644),(.173,.137,.123),bone='head')
    c.ell((0,-.284,.677),(.079,.064,.043),bone='head',k=.026)
    mask=[(0,.45),(.124,.50),(.178,.60),(.158,.676),(.136,.690),(.122,.758),
          (.088,.791),(.050,.770),(.031,.705),(0,.695)]
    p=m.add(c.build('head',Skin(GOLD,gradient('#dd9f33',axis=(0,0,-1),lo=-.70,hi=-.54,alpha=.7),
                patch(CREAM,shape='front',c=(0,-.16,0),poly=smooth_poly(mask,sym=True),depth=.01,back_cut=None),
                warm(CREAM,'#e3cfa4','#ffdf9c',nz=-.36,soft=.26)),tris=544,face=False))
    face(m,p,at=(0,-.28,.724),gap=.086,size=(.054,.068),skin_col=CREAM,
         style='bead',rim=INK,pupil=INK,iris='#74430f',cheek=None,mouth=None)
    m.add(face_draw(p,(0,-.328,.626),[
        ('fill',[(-.091,.018),(-.043,.002),(.019,.012),(.064,.005),(.094,.023),
                 (.058,-.038),(0,-.056),(-.057,-.037)],INK),
        ('fill',[(-.072,.005),(-.035,-.005),(.015,.005),(.077,.005),(.041,-.032),(-.028,-.034)],'#99413a'),
        ('fill',[(-.048,-.029),(-.007,-.019),(.046,-.033),(.01,-.048),(-.023,-.046)],'#f88976'),
        ('line',[(-.101,.01),(-.091,.02),(-.08,.015)],.008,INK),
        ('line',[(.08,.016),(.094,.024),(.103,.014)],.008,INK),
        ('line',[(-.043,.058),(-.032,.055),(-.026,.047)],.009,INK),
        ('line',[(.043,.058),(.032,.055),(.026,.047)],.009,INK)]))
    m.add(ringed('horn.L',[(.092,-.205,.800),(.114,-.231,.846),(.129,-.218,.918)],[.030,.030,.005],'head',
                 '#c8923a',INK,ends='#edbd55',segs=7,samples=4),both=True)
    m.bone('ear.L','head',(.140,-.168,.785),(.250,-.170,.785),both=True)
    m.add(blade_part('ear.L',[(.126,-.158,.786),(.164,-.172,.800),(.204,-.180,.800),(.234,-.182,.786),(.260,-.180,.764),(.283,-.174,.732)],(.12,-1,.10),
                     (.020,.036,.043,.036,.020,0),[.012,.013,.013,.012,.009,0],ear_img(),'ear.L',cup=.10,crease=.10,nv=4),both=True)


# ---------- 鼓 ----------
DZ, DR = .297, .124


def drum(m):
    def hide(ctx,col):
        x,y,z=ctx.pos.T
        a=np.arctan2(x,z-DZ)
        r=np.hypot(x,z-DZ)
        def put(c,d,w=.002):
            t=aa_mask(d,w)[:,None]
            col[:]=col*(1-t)+rgb(c)*t
        k=(-y-.118)/.092                                                # 鼓身上从后（0）到前（1）
        saw=np.abs((a*9/np.pi)%2-1)                                     # 红、米黄一个个三角，顺着绳子的折线分开
        put('#f0cf95',(saw-k)*.03)
        put(INK,np.abs(saw-k)*.030-.0032)
        put('#d9a24a',np.abs(k-.02)-.10)
        put(INK,np.abs(k-.13)*.092-.0030)
        put('#fdeacb',.212+y)                                           # 皮一直包到边上，只留一道细墨线
        put('#e2cba4',np.maximum(np.abs(y+.226)-.010,.112-r))
        put(INK,np.abs(y+.212)-.0032)
        d=np.degrees(np.abs(a)); s=np.full(len(a),1.)
        for q,r0,r1 in [(14,.052,.092),(142,.050,.092),(156,.056,.086),(98,.074,.094)]:
            s=np.minimum(s,np.maximum(np.abs(np.radians(d-q))*r-.0034,np.maximum(r0-r,r-r1)))
        put(INK,np.maximum(s,y+.244),.0015)
        return col
    drum=lathe_part('drum',Skin('#b9383a',hide),
             [(.095,0),(.105,.112),(.200,.118),(.214,DR),(.240,DR),(.250,DR-.010),(.252,0)],segs=20)
    x,y,z=drum.v.T.copy()
    drum.v=np.column_stack((x,-z,y+DZ))
    drum.dense=1.35
    m.add(drum)


def plug(m):
    # 一圈电线前后错开，根部粗一点、深深埋进胯里，插片的根部埋进插座
    m.bone('tail1','body',CORD[0],CORD[3])
    m.bone('tail2','tail1',CORD[3],CORD[5])
    m.add(strip_decal(_wrap_part('cord',*_tube_mesh(CORD,[.027,.026,.023]+[.021]*11,segs=7,samples=26,round_cap=0),Skin(WIRE),
                 bones=['tail1','tail2']),bins=8))
    m.add(oval('root',(-.050,.160,.198),(.031,.026,.031),Skin(WIRE),'tail1',8,4))       # 根上一个圆头，不露平的切口
    o=np.array(CORD[-1])
    v=unit((.44,-.22,1))
    u=unit((1,0,-.36))
    m.add(ringed('socket',[o+v*h for h in [-.02,.014,.030,.046,.074,.085,.096]],[.026,.034,.032,.046,.060,.068,.052],'tail2',
                 '#544d47',DIM,[(.18,.24),(.40,.45),(.50,.54),(.70,.74)],ends='#6f675f',segs=9,samples=7))
    for j in [-1,1]:
        a=o+u*j*.03
        m.add(rod('prong'+str(j),[a+v*h for h in [.083,.144,.163]],
              [.012,.012,.007],Skin(METAL,root('#827e76',end=.24)),'tail2',6,2))


def beat(cw):
    from kit.motion import add_turn
    if cw.name=='faint':
        # 倒下时下巴会压进鼓里：头多往后仰一点
        for f in range(1,cw.span+2):
            t=np.clip((f-1)/cw.span/.35,0,1)
            add_turn(cw,'head',f,(1,0,0),-12.*t*t*(3-2*t))
        return
    for f in range(1,cw.span+2):
        t=(f-1)/cw.span
        for b,s in [('arm.L',1),('arm.R',-1)]:
            w=(1-np.cos(2*np.pi*t*(3 if cw.name in ('attack','cast','run') else 2)+s*1.57))*.5
            a=.19*w
            lift=0
            if cw.name in ('walk','run'):
                a=.28*w
            if cw.name in ('attack','cast','happy','hit'):
                power=np.sin(np.pi*t)**2
                a+=(.84*w if cw.name in ('attack','cast') else 1.44)*power
                lift=.17*w*power
            cw.set(f,b,rot=[((0,0,1),s*a),((1,0,0),-lift)])


def ring_pt(deg,z,rx,ry,cy=0.):
    g=np.radians(deg)
    return (rx*np.sin(g),cy-ry*np.cos(g),z)


def build():
    m=Mon('thunderdrum',gait='biped',energy=.86,tail_wag=.32,
          ear_soft=.54,attack_style='lunge',habit='tail_wag')
    m.bone('body',None,(0,0,.16),(0,0,.501))
    m.bone('head','body',(0,-.031,.501),(0,-.096,.91))
    m.bone('leg.L',None,(.124,0,.19),(.126,0,0),both=True)
    m.bone('arm.L','body',(.150,-.020,.430),(.090,-.255,.350),both=True)
    face_and_horns(m)
    mane(m)
    forelock(m)
    bib(m)
    c=Clay(k=.043)
    c.bean([(.109,0,0),(.223,.177,.163),(.297,.174,.165),(.409,.160,.145),(.569,0,0)],
            bone='body',name='torso')
    c.tube([(.117,.01,.216),(.127,.001,.143),(.124,0,.06)],r=[.080,.069,.052],bone='leg.L',both=True)
    c.ell((.124,-.044,.038),(.065,.092,.038),bone='leg.L',both=True)
    # 胯边两道尖条纹：侧面最粗，往前收成尖
    flank=[[(*ring_pt(s*a,z+dz,rx,ry),w) for a,dz,w in [(54,-.006,.001),(70,.002,.012),(90,.008,.019),(114,.003,.011),(136,-.005,.001)]]
           for s in (-1,1) for z,rx,ry in ((.340,.172,.158),(.240,.186,.172))]      # 上面那道贴着胸口细一圈的地方
    m.add(c.build('body',Skin(GOLD,gradient('#dd9f33',axis=(0,0,-1),lo=-.26,hi=-.06,alpha=.75),
          patch(CREAM,shape='front',c=(0,0,.298),r=(.141,.187),depth=.001,prim=c.prim_id('torso'),edge_col='#d99a35',edge_w=.004),
          warm(CREAM,'#e3cfa4','#ffdf9c',nz=-.36,soft=.26),
          wedges(RED,flank),
          strokes(INK,paw_toes((.124,-.044,.038),(.065,.092,.038)),w=.005)),tris=640,face=False))
    drum(m)
    # 胳膊：肘往外撑，圆圆的爪子搭在鼓皮左右上沿，三根指头分得开
    arm=Clay(k=.02)
    path=[(.146,-.018,.435),(.205,-.090,.352),(.165,-.200,.336),(.100,-.252,.350)]
    arm.tube(path,r=[.052,.062,.054,.045],bone='arm.L',name='arm')
    arm.ell((.092,-.262,.350),(.043,.038,.043),bone='arm.L',k=.012,name='paw')
    for x,y,z in [(.062,-.278,.376),(.052,-.284,.350),(.060,-.280,.323)]:
        arm.ell((x,y,z),(.022,.021,.0165),bone='arm.L',k=.006)
    claws=[]
    for a in (.42,.66):                                   # 前臂外侧两道短爪痕
        q=catmull(np.array(path),60); i=int(a*59)
        d=unit(q[i+1]-q[i]); o=unit(np.cross(d,(0,0,1))); o=o if o[0]>0 or o[1]<0 else -o
        r=.058
        claws.append([(*(q[i]+(o*np.cos(t)+np.array((0,0,1))*np.sin(t))*r+d*.026*np.cos(t+.5)),w) for t,w in [(1.75,.004),(1.25,.019),(.70,.021),(.10,.014),(-.45,.006),(-.80,.001)]])
    sk=Skin(GOLD,gradient('#dd9f33',axis=(0,0,-1),lo=-.36,hi=-.28,alpha=.7),wedges(RED,claws),
            strokes(INK,[[(.074,-.31,.364),(.056,-.31,.364),(.040,-.30,.366)],[(.074,-.31,.337),(.056,-.31,.337),(.040,-.30,.335)]],w=.005,depth=.05))
    m.add(arm.build('arm.L',sk,tris=214,face=False,voxel=.0065),both=True)
    plug(m)
    return clip_tweak(clip_tweak(m,beat),steps)
