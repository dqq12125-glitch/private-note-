# 蛋糕城堡，四角圆塔夹着一圈城墙，中间方塔最高，每座塔上一圈草莓一支蜡烛，城门就是脸
import bpy
from mathutils import Quaternion
from kit import *
from kit.anim import _apply_frame_pose_live as cw_pose
from kit.motion import _wide_arms
from mons.jumprope import ground_contact, lie_down
from mons._mon34 import thin_decals
from mons._mon59 import tint, field, spin, block, swatches, stamp, off

CREAM, INK, TAN = '#ffedbd', '#441e16', '#e5b47e'
ROSE, LIT, DARK, EDGE = '#ee4576', '#ff86a9', '#b42f58', '#5e1c2a'
TOWERS=[(.238,-.2),(-.238,-.2),(.238,.2),(-.238,.2)]


def drips(points,around):
    # 长短不一的糖霜滴。points 是（走到哪，高），高低相间。垂下来的一头又圆又宽，中间的拱窄一些，绕一圈接得上
    points=sorted((t%around,v) for t,v in points)
    n=len(points)
    p=[]
    for i,(t,v) in enumerate(points):
        if v<points[i-1][1] and v<points[(i+1)%n][1]:
            l=(t-points[i-1][0])%around
            r=(points[(i+1)%n][0]-t)%around
            p+=[(t-.2*l,v),(t+.2*r,v)]
        else:
            p.append((t,v))
    ext=[(t-around,v) for t,v in p[-3:]]+p+[(t+around,v) for t,v in p[:3]]
    T=np.array([q[0] for q in ext])
    H=np.array([q[1] for q in ext])
    def edge(t):
        t=np.mod(t,around)
        i=np.clip(np.searchsorted(T,t,side='right')-1,0,len(T)-2)
        k=np.clip((t-T[i])/np.maximum(T[i+1]-T[i],1e-9),0,1)
        return H[i]+(H[i+1]-H[i])*(.5-.5*np.cos(np.pi*k))
    return edge


def icing(col,z,e,lit=None):
    # 上面糖霜，下面海绵。滴边一道深线，线下贴一条影子，线上一条亮边
    col=tint(col,TAN,smoothstep(-.02,-.014,z-e)*.9)
    col=tint(col,EDGE,smoothstep(-.0052,-.0032,z-e))
    col=tint(col,ROSE,smoothstep(.0015,.0035,z-e))
    if lit is not None:
        col=tint(col,LIT,lit*smoothstep(.007,.009,z-e)*smoothstep(.0155,.0135,z-e))
    return col


def pores(col,x,z,pts):
    for u,h,r in pts:
        col=tint(col,TAN,smoothstep(r+.0012,r-.0012,np.hypot(x-u,z-h)))
    return col


def towers(m):
    r=.073
    prof=[(.158,0),(.158,.067,1),(.168,r),(.449,r,1),(.451,.084,1),(.519,.0865,1),(.519,.026)]
    A,T,Z,R=field(prof,384,336)
    deg=np.degrees(A)
    col=np.broadcast_to(rgb(CREAM),A.shape+(3,)).copy()
    edge=drips([(8,.262),(46,.21),(80,.258),(112,.232),(140,.265),(178,.205),(212,.256),(244,.228),(272,.264),(308,.209),(340,.254),(354,.238)],360)
    e=edge(deg)
    col=pores(col,A*r,Z,[(.012,.192,.0065),(.05,.217,.0045),(.081,.19,.005),(.118,.227,.0055),(.151,.193,.006),(.19,.2,.0045),(.222,.224,.006),
                      (.257,.19,.005),(.289,.219,.0045),(.331,.193,.0065),(.365,.222,.005),(.41,.2,.006),(.443,.223,.0045)])
    col=icing(col,Z,e,smoothstep(.3,.8,np.cos(A*3+.6)))
    low=smoothstep(.165,.159,Z)
    col=tint(col,TAN,low)
    side=(Z<.449)
    # 四面各一扇拱窗，深色窗洞里露出奶油色，窗台是一条浅边
    for c in (0,90,180,270):
        x=((deg-c+180)%360-180)*np.pi/180*r
        d=np.hypot(x,np.maximum(Z-.398,0))
        box=np.maximum(d-.022,.336-Z)
        col=tint(col,INK,side*smoothstep(.0012,-.0012,box))
        d2=np.maximum(np.hypot(x-.004,np.maximum(Z-.396,0))-.0135,.347-Z)
        col=tint(col,'#ffdf9f',side*smoothstep(.0012,-.0012,d2))
        col=tint(col,'#fff4d2',side*smoothstep(.0205,.0185,np.abs(x))*smoothstep(.0036,.0018,np.abs(Z-.3415)))
        # 塔身左边一道竖着的反光
        q=np.maximum(np.abs(x+.0365)-.0032,np.abs(Z-.352)-.07)
        col=tint(col,LIT,side*smoothstep(.0012,-.0012,q)*.85)
    # 塔冠底下压一道影子，塔冠上沿一条亮边
    col=tint(col,DARK,side*smoothstep(.424,.44,Z)*.9)
    ledge=(Z>.4495)&(Z<.4515)
    col=tint(col,DARK,ledge*1.)
    ring=(Z>.4515)&(R>.0838)
    col=tint(col,ROSE,ring*1.)
    col=tint(col,LIT,ring*smoothstep(.5,.512,Z)*.75)
    col=tint(col,DARK,ring*smoothstep(.466,.454,Z)*.6)
    col=tint(col,'#9c274a',((Z>.5185)&(R<.0855))*1.)
    col=remap(col)
    tone=swatches(col,[ROSE,LIT,DARK,'#d03a66'],ink=INK)
    body=spin(prof,16,window=(.069,1))
    a=np.radians(np.array([-24,0,24]))
    items=[(body,(x,y,0),1) for x,y in TOWERS]
    for x,y in TOWERS:
        for t in range(4):
            b=a+t*np.pi/2
            items.append((block([(.0865*np.sin(c),-.0865*np.cos(c)) for c in b],[(.069*np.sin(c),-.069*np.cos(c)) for c in b],
                         .518,.549,tone),(x,y,0),1))
    m.add(stamp('towers',items,col,'head',line=.8))


def remap(col):
    # 图底下十六分之一留给纯色条，把主图压到上面去
    h=col.shape[0]
    k=max(4,h//16)
    src=np.clip(((np.arange(h-k)+.5)*h/(h-k)).astype(int),0,h-1)
    out=col.copy()
    out[:h-k]=col[src]
    return out


def walls(m):
    X,Y=.264,.226
    front=drips([(-.24,.262),(-.2,.225),(-.15,.268),(-.125,.24),(-.08,.27),(0,.235),(.09,.268),(.128,.23),(.16,.265),(.205,.238)],.5)
    def paint(ctx,col):
        x,y,z=ctx.pos.T
        n=ctx.nrm
        flank=np.abs(n[:,0])>.6
        s=np.where(flank,y*np.sign(x)+.06,np.where(y>0,-x+.07,x))
        up=n[:,2]>.6
        e=front(s)
        for i,(u,h,r) in enumerate([(-.142,.2,.007),(-.112,.222,.005),(-.066,.196,.006),(-.02,.212,.0045),(.034,.199,.0065),(.071,.225,.005),(.108,.203,.006),(.146,.216,.0045)]):
            col=tint(col,TAN,~up*smoothstep(r+.0012,r-.0012,np.hypot(s-u,z-h)))
        col=icing(col,z,e,smoothstep(.2,.8,np.sin(s*31)))
        # 塔贴着墙的地方一道深线
        col=tint(col,INK,~up*smoothstep(.0052,.0036,np.where(flank,.1375-np.abs(y),.1755-np.abs(x)))*(n[:,2]>-.6))
        col=tint(col,LIT,~up*smoothstep(.0026,.0012,np.abs(z-.458))*.7)
        col=tint(col,'#a92a50',up*1.)
        return tint(col,TAN,(n[:,2]<-.6)*1.)
    # 墙面照着门边、塔边、胳膊根多分几个点，底面绕着两条腿分
    xs=[-X,-.17,-.124,0,.124,.17,X]
    ys=[-Y,-.132,-.072,.026,.132,Y]
    V,F=[],[]
    def put(*q):
        V.append(q)
        return len(V)-1
    def sheet(pts,cols):
        ids=[put(*q) for q in pts]
        for i in range(len(ids)-cols):
            if i%cols<cols-1: F.append([ids[i],ids[i+1],ids[i+cols+1],ids[i+cols]])
    for s in (-1,1):
        sheet([(-s*x,s*Y,z) for z in (.164,.467) for x in xs],7)
        sheet([(s*X,s*y,z) for z in (.164,.3,.467) for y in ys],6)
    loop=[(x,-Y) for x in xs]+[(X,y) for y in ys[1:]]+[(-x,Y) for x in xs[1:]]+[(-X,-y) for y in ys[1:-1]]
    k=[put(*q,.467) for q in loop]
    c=put(0,0,.467)
    F+=[[c,k[i],k[(i+1)%len(k)]] for i in range(len(k))]
    k=[put(*q,.164) for q in loop]
    r,l=put(.212,0,.164),put(-.212,0,.164)
    for i in range(len(k)):
        j=(i+1)%len(k)
        F.append([r if loop[i][0]+loop[j][0]>0 else l,k[j],k[i]])
    f0,b0=k[3],k[14]
    F+=[[l,r,f0],[r,l,b0]]
    m.add(Part('walls',np.array(V),F,skin=Skin(CREAM,paint,shade=.4),bone='head',sharp=30,uv=np.zeros((len(V),2)),line=.8))
    # 城垛一颗颗等宽，前后四颗，两侧三颗
    pic=np.broadcast_to(rgb(ROSE),(40,192,3)).copy()
    tone=swatches(pic,[ROSE,LIT,DARK,'#d03a66'],40,INK)
    items=[]
    for n,half,dist,turn in [(4,.1525,Y,0),(4,.1525,Y,2),(3,.11,X,1),(3,.11,X,3)]:
        for j in range(n):
            u=-half+j*.085
            c,s=np.cos(turn*np.pi/2),np.sin(turn*np.pi/2)
            w=lambda x,y:(c*x-s*y,s*x+c*y)
            items.append((block([w(u,-dist-.002),w(u+.05,-dist-.002)],[w(u,-dist+.034),w(u+.05,-dist+.034)],.465,.503,tone),(0,0,0),1))
    # 中间方塔的垛子：四个转角各包一颗，每边中间一颗
    H=.149
    for t in range(4):
        c,s=np.cos(t*np.pi/2),np.sin(t*np.pi/2)
        w=lambda x,y:(c*x-s*y,s*x+c*y)
        items.append((block([w(-.03,-H),w(.03,-H)],[w(-.03,-H+.03),w(.03,-H+.03)],.633,.671,tone),(0,0,0),1))
        items.append((block([w(H-.057,-H),w(H-.028,-H),w(H-.008,-H+.008),w(H,-H+.028),w(H,-H+.057)],
              [w(H-.057,-H+.03),w(H-.043,-H+.03),w(H-.036,-H+.036),w(H-.03,-H+.043),w(H-.03,-H+.057)],.633,.671,tone),(0,0,0),1))
    m.add(stamp('teeth',items,pic,'head',line=.65,dense=.3))


def keep(m):
    H=.147
    wave=drips([(.02,.556),(.075,.592),(.125,.562),(.165,.596),(.215,.538),(.27,.594),(.33,.55),(.37,.59),(.42,.565),(.47,.595),(.53,.54),(.575,.588),
                (.63,.56),(.68,.594),(.735,.545),(.79,.592),(.84,.566),(.88,.594),(.94,.536),(.99,.59),(1.05,.558),(1.1,.594),(1.14,.578)],4*2*H)
    corner=[(H-.03,-H),(H-.0088,-H+.0088),(H,-H+.03)]
    ring=[]
    for t in range(4):
        c,s=np.cos(t*np.pi/2),np.sin(t*np.pi/2)
        ring+=[(c*x-s*y,s*x+c*y) for x,y in corner]
    n=len(ring)
    def paint(ctx,col):
        x,y,z=ctx.pos.T
        a=np.arctan2(x,-y)
        # 沿方塔四边量走了多远，滴边在转角接着走
        k=np.floor((np.degrees(a)+45)/90)
        c,s=np.cos(k*np.pi/2),np.sin(k*np.pi/2)
        u=k*2*H+(c*x+s*y)
        up=ctx.nrm[:,2]>.6
        for h,b,r in [(-.09,.53,.006),(-.045,.552,.0075),(.02,.522,.006),(.06,.553,.008),(.102,.53,.005)]:
            v=(u-h+H)%(2*H)-H
            col=tint(col,TAN,smoothstep(r+.0012,r-.0012,np.hypot(v,z-b)))
        col=icing(col,z,wave(u),smoothstep(0,.7,np.sin(u*47+1)))
        col=tint(col,LIT,smoothstep(.0028,.0012,np.abs(z-.626))*.7)
        return tint(col,'#9c274a',up*1.)
    V=[(*p,z) for z in (.46,.635) for p in ring]
    m.add(Part('keep',np.array(V),[[i,(i+1)%n,(i+1)%n+n,i+n] for i in range(n)]+[[i+n for i in range(n)]],
               skin=Skin(CREAM,paint,shade=.4),bone='head',sharp=46,uv=np.zeros((2*n,2)),line=.8))


def berries(m):
    # 尖头朝上的草莓，籽画在共用的图上，每颗都看得清
    prof=[(-.006,.027),(.022,.0335),(.05,.0275),(.071,.0125),(.0765,0)]
    A,T,Z,R=field(prof,224,128)
    col=np.broadcast_to(rgb('#e2352f'),A.shape+(3,)).copy()
    col=tint(col,'#b3202c',smoothstep(.02,-.004,Z))
    col=tint(col,'#f4564a',smoothstep(.045,.065,Z)*.7)
    for row,(h,n) in enumerate([(.014,6),(.033,6),(.051,5),(.063,2)]):
        for j in range(n):
            t=(j+.5*(row%2)+.25)*2*np.pi/n
            d=((A-t+np.pi)%(2*np.pi)-np.pi)*np.maximum(R,.012)
            q=np.hypot(d/.0024,(Z-h)/.0042)
            col=tint(col,'#ff9382',smoothstep(1.12,.9,np.hypot(d/.0028,(Z-h+.0018)/.0042)))
            col=tint(col,'#4c0f16',smoothstep(1.12,.9,q))
    one=spin(prof,7)
    items=[]
    for i in range(7):
        a=2*np.pi*i/7+.12
        d=np.array([np.sin(a),-np.cos(a)])
        items.append((one,(*(.082*d),.638),1.08,.16*d))
    for x,y in TOWERS:
        for i in range(5):
            a=2*np.pi*i/5+.05
            d=np.array([np.sin(a),-np.cos(a)])
            items.append((one,(x+.046*d[0],y+.046*d[1],.522),.92,.14*d))
    m.add(stamp('berries',items,col,'head',line=.8))


def lights(m):
    # 蜡烛按半径为一算，蜡帽往下流三道。五支共用一张图
    r=[.95,1.,1.13,1.19,1.12,.0]
    def shape(tall,segs):
        flow=lambda a:.42+np.interp(np.degrees(a)%360,[0,32,50,68,106,126,162,180,216,238,274,306,330,360],[.72,.66,.1,1.3,1.2,.08,.1,.88,.82,.1,.6,.55,.1,.72])
        prof=[(0,r[0]),(tall-.62,r[1]),(tall-.6,r[2],1),(tall-.34,r[3]),(tall-.03,r[4],1),(tall,r[5])]
        return spin(prof,segs,window=(.076,1),shift=lambda a,i:-flow(a) if i in (1,2) else (-.6*flow(a) if i==3 else 0))
    base=[(0,r[0]),(5.5,r[1]),(5.52,r[2]),(5.78,r[3]),(6.1,r[4]),(6.13,r[5])]
    A,T,Z,R=field(base,192,160)
    col=np.broadcast_to(rgb('#ffeec2'),A.shape+(3,)).copy()
    stem=Z<5.5
    col=tint(col,TAN,stem*smoothstep(4.95,5.1,Z)*.9)
    col=tint(col,'#6b3522',stem*smoothstep(5.33,5.4,Z))
    col=tint(col,'#6b3522',(Z>=5.5)*(Z<5.53)*1.)
    col=tint(col,'#fff7dc',(Z>=5.53)*(Z<6.1)*.5)
    top=(Z>=6.09)
    col=tint(col,'#d39a63',top*smoothstep(.93,.87,R)*smoothstep(.66,.72,R))
    col=tint(col,'#fffbe8',top*smoothstep(.7,.64,R))
    col=remap(col)
    tone=swatches(col,[INK])
    def wick(tall):
        v,n,f,u=spin([(tall-.05,.1),(tall+.62,.07)],3)
        return [v,n,f,np.tile(tone[0][:2],(len(v),1))]
    big,small=shape(.262/.0385,16),shape(.232/.029,12)
    items=[(big,(0,0,.622),.0385),(wick(.262/.0385),(0,0,.622),.0385)]
    for x,y in TOWERS:
        items+=[(small,(x,y,.49),.029),(wick(.232/.029),(x,y,.49),.029)]
    m.add(stamp('wax',items,col,'head',line=.75))

    prof=[(0,0),(.2,.55),(.72,.95),(1.25,.86),(1.9,.42),(2.75,0)]
    A,T,Z,R=field(prof,128,128)
    col=np.broadcast_to(rgb('#ffcb7e'),A.shape+(3,)).copy()
    col=tint(col,'#ffb657',smoothstep(1.4,2.5,Z))
    # 焰心在前后都看得到，靠边缩成一条
    w=np.abs(np.sin(A))*R
    col=tint(col,'#ffe59c',smoothstep(.72,.58,w+.3*np.maximum(Z-1.1,0))*smoothstep(2.0,1.7,Z))
    col=tint(col,'#fffde6',smoothstep(.5,.4,w+.45*np.maximum(Z-.8,0))*smoothstep(1.65,1.5,Z))
    def fire(segs):
        f=spin(prof,segs)
        f[0][:,0]+=.3*np.maximum(f[0][:,2]-1.25,0)
        return f
    items=[(fire(8),(0,0,.898),.0385)]+[(fire(6),(x,y,.733),.029) for x,y in TOWERS]
    p=stamp('flames',items,col,'head',line=.5)
    p.glow=np.full(len(p.v),.95)
    m.add(p)


def gate(m):
    # 门扇退在后面，前面一整块带垛子的门楣架在两根粗柱子上
    def leaf(ctx,col):
        x,y,z=ctx.pos.T
        a=np.abs(x)
        col=tint(col,'#f7d79c',smoothstep(.064,.076,np.hypot(a,np.maximum(z-.285,0))))
        col=tint(col,TAN,smoothstep(.0745,.0815,np.hypot(a,np.maximum(z-.285,0)))*.95)
        col=tint(col,TAN,smoothstep(.0055,.003,a)*.9)
        return tint(col,'#7a432c',smoothstep(.0026,.0012,a))
    grid=[(x,z) for z in (.167,.26,.366) for x in (-.09,-.045,0,.045,.09)]
    y=lambda x:-.256-.012*np.cos(x/.09*np.pi/2)
    V=[(x,y(x),z) for x,z in grid]
    F=[[j*5+i,j*5+i+1,j*5+i+6,j*5+i+5] for j in range(2) for i in range(4)]
    door=m.add(Part('door',np.array(V),F,skin=Skin(CREAM,leaf,shade=.3),bone='head',uv=np.zeros((15,2)),line=0.))
    out=[(-.119,.166),(-.114,.332),(-.130,.348),(-.130,.421),(-.076,.421),(-.076,.383),(-.041,.383),(-.041,.421)]
    inn=[(-.084,.166),(-.083,.30),(-.078,.318),(-.068,.335),(-.052,.35),(-.046,.353),(-.030,.360),(-.028,.361)]
    out+=[(-x,z) for x,z in out[::-1]]
    inn+=[(-x,z) for x,z in inn[::-1]]
    n=len(out)
    f0,b0=-.288,-.222
    V=[(x,f0,z) for x,z in out]+[(x,f0,z) for x,z in inn]+[(x,b0,z) for x,z in out]+[(x,-.25,z) for x,z in inn]
    # 正面照着垛子的形状一块块拼，不能让四边形自己打折
    half=[[0,n,n+1,1],[1,n+1,n+2,2],[2,5,4,3],[2,n+2,n+3,5],[5,n+3,n+4],[5,n+4,n+5,6],[6,n+5,n+6],[6,n+6,n+7]]
    flip=lambda k:n-1-k if k<n else 3*n-1-k
    F=half+[[flip(k) for k in f[::-1]] for f in half]+[[6,n+7,n+8,9],[6,9,8,7]]
    for i in range(n-1):
        F.append([2*n+i,i,i+1,2*n+i+1])
        F.append([n+i,3*n+i,3*n+i+1,n+i+1])
    F.append([0,2*n,3*n,n])
    F.append([n-1,2*n-1,4*n-1,3*n-1])
    def stone(ctx,col):
        x,y,z=ctx.pos.T
        a=np.abs(x)
        front=ctx.nrm[:,1]<-.6
        arch=np.hypot(a,np.maximum(z-.285,0))
        # 门洞边上一道凹线，门楣下沿一道影子
        col=tint(col,TAN,front*smoothstep(.0035,.0015,np.abs(arch-.0965))*(z<.375)*.95)
        col=tint(col,TAN,front*smoothstep(.0035,.0015,np.abs(z-.3445))*(a>.098)*.9)
        col=tint(col,'#ffd489',(np.abs(ctx.nrm[:,0])>.6)*.8)
        col=tint(col,INK,front*smoothstep(.0046,.0032,np.minimum(off(x,z,out),off(x,z,inn))))
        return tint(col,'#ffe3a4',(ctx.nrm[:,2]>.6)*.8)
    m.add(Part('frame',np.array(V),F,skin=Skin(CREAM,stone,shade=.4),bone='head',sharp=40,uv=np.zeros((4*n,2)),line=.8))
    return door


def build():
    m=Mon('cakecastle',gait='stomp',heaviness=1.26,energy=.73,attack_style='stomp',habit='look')
    m.bone('body',None,(0,0,.178),(0,0,.317))
    m.bone('head','body',(0,0,.317),(0,0,.684))
    m.bone('arm.L','head',(.276,-.026,.295),(.332,-.054,.117),both=True)
    m.bone('leg.L',None,(.146,0,.19),(.15,-.033,0),both=True)
    door=gate(m)
    face(m,door,style='bead',at=(0,-.27,.297),gap=.047,size=(.035,.05),iris='#6a3226',
         pupil=INK,rim=INK,cheek=None,mouth=None,skin_col=CREAM)
    m.add(face_draw(door,(0,-.27,.236),[
          ('fill',[(-.047,.018),(0,.011),(.047,.018),(.036,-.017),(0,-.031),(-.036,-.017)],INK),
          ('fill',[(-.02,-.021),(.007,-.007),(.033,-.003),(.024,-.0165),(0,-.0262)],'#ff918e')]))
    walls(m)
    keep(m)
    towers(m)
    berries(m)
    lights(m)
    c=Clay(k=.015)
    c.tube([(.146,0,.205),(.144,-.009,.122),(.15,-.024,.064)],r=[.076,.067,.064],bone='leg.L')
    c.ell((.163,-.069,.036),(.073,.082,.035),bone='leg.L')
    m.add(c.build('leg.L',Skin(CREAM),tris=168,face=False,sym=False),both=True)
    c=Clay(k=.015)
    c.tube([(.258,-.024,.295),(.307,-.028,.236),(.326,-.036,.165),(.327,-.05,.12)],
           r=[.052,.061,.062,.067],bone='arm.L')
    for j in range(3):
        c.ell((.288+j*.039,-.08,.078+.007*abs(j-1)),(.027,.041,.037),bone='arm.L',k=.006)
    c.ell((.269,-.098,.123),(.025,.03,.032),bone='arm.L',k=.008)
    arm=m.add(c.build('arm.L',Skin(CREAM,strokes('#a86746',[
          [(.308,-.114,.05),(.308,-.117,.075),(.304,-.118,.089)],
          [(.347,-.112,.049),(.345,-.118,.071),(.341,-.118,.088)],
          [(.27,-.115,.103),(.289,-.119,.105),(.297,-.112,.13)]],
          w=.0055,depth=.042,both=False)),tris=234,voxel=.008,face=False,sym=False),both=True)
    solid=(arm if hasattr(arm,'v') else arm[0]).v
    solid=np.c_[solid,np.ones(len(solid))]

    def outward(cw,f,s,bone):
        # 摆好这一帧，算出把胳膊往外掀的转轴，再量胳膊陷进塔里最深多少
        cw_pose(cw.info,cw,f)
        cw.info.arm.update_tag()
        bpy.context.view_layer.update()
        pb=cw.info.arm.pose.bones
        d=np.array(pb[bone].tail-pb[bone].head)
        axis=np.cross(d/np.linalg.norm(d),(s,0,0))
        H=pb['head'].matrix@pb['head'].bone.matrix_local.inverted()
        M=np.array(H.inverted()@pb[bone].matrix@pb[bone].bone.matrix_local.inverted())
        q=(solid*np.array([s,1,1,1]))@M.T
        # 塔身细、塔冠粗，按高度分开量
        fat=np.where(q[:,2]<.43,.078,.089)
        deep=max(float(np.where(q[:,2]<.56,fat-np.hypot(q[:,0]-x,q[:,1]-y),-1).max()) for x,y in TOWERS)
        return tuple(axis),deep

    def clear(cw):
        # 胳膊抬起来的时候往外让开角上的塔。每一帧量陷进去多深，陷了就再往外转一点，最后前后抹平
        n=cw.span+1
        loop=cw.name in ('idle','walk','run')
        for s,side in [(1,'L'),(-1,'R')]:
            bone='arm.'+side
            need=np.zeros(n)
            for i in range(n):
                was=tuple(cw._slot(bone,i+1)['q'])
                while need[i]<60:
                    axis,deep=outward(cw,i+1,s,bone)
                    if deep<.004 or np.linalg.norm(axis)<.05: break
                    add_turn(cw,bone,i+1,axis,4)
                    need[i]+=4
                cw._slot(bone,i+1)['q']=was
            near=lambda a,k:a[(np.arange(n)+k)%(n-1)] if loop else a[np.clip(np.arange(n)+k,0,n-1)]
            need=np.max([near(need,k) for k in range(-2,3)],0)
            for _ in range(3):
                need=(near(need,-1)+need+near(need,1))/3
            for i in range(n):
                if need[i]>.1: add_turn(cw,bone,i+1,outward(cw,i+1,s,bone)[0],need[i])

    # 低垂的拳头随塔身摆动，限制侧倾，给指节留下离地距离
    def balance(cw):
        if cw.name in ('walk','run','attack','happy'):
            cw._exact_bones.update(('leg.L','leg.R','root'))
        if cw.name=='faint':
            cw._exact_bones.add('root')
            # 最后半帧绕塔角着地，给旋转弧线留出余量
            for frame in (22,23):
                slot=cw._slot('root',frame)
                slot['l']=tuple(np.asarray(slot['l'])+cw.info.local_vec('root',(0,0,.0007)))
        if cw.name in ('cast','happy'): _wide_arms(cw)
        if cw.name in ('idle','walk','run','happy'):
            for f in range(1,cw.span+2):
                slot=cw._slot('head',f)
                slot['q']=tuple(Quaternion().slerp(Quaternion(slot['q']),.38))
                for s,side in [(1,'L'),(-1,'R')]:
                    add_turn(cw,'arm.'+side,f,(0,1,0),-s*(11 if cw.name in ('walk','run') else 1.5 if cw.name=='idle' else 6))
        if cw.name!='faint': clear(cw)
        else:
            # 倒下时两条胳膊收回身侧，不往塔里拧。整座城再歪过去一点，塔冠和拳头一起着地
            for f in range(1,cw.span+2):
                for side in 'LR':
                    slot=cw._slot('arm.'+side,f)
                    slot['q']=tuple(Quaternion().slerp(Quaternion(slot['q']),.25))
            lie_down(cw,[('root',(0,1,0),16)])
    for p in m.parts:
        if p.name.startswith('leg.'):
            strip_decal(p,bins=8)
    thin_decals(m,names=('lid','face_'))
    clip_tweak(m,balance)
    clip_tweak(m,ground_contact)
    return tex_dense(m,{'arm*':.8,'leg*':.65,'door':1.5,'frame':1.5,'walls':1.35,'keep':1.45})
