# 蚁城堡：量原画和四面图（正面总宽 0.85、侧面 1.00、壳宽 0.64、胫宽 0.13）。背上一只敞口的壳，厚边就是最低的一圈，
# 从头两侧 0.76 高一路斜到后背 0.37；壳底下是红身子带棕条纹；壳顶四座带拱门的小方屋
from kit import *
from mons.canyonant import colony, INK, BROWN
from mons._mon55 import spikes, wedges
from kit.face import VectorCanvas
from kit.parts import _tube_mesh, _wrap_part

RUST, TILE, LIP = '#bd5c38', '#d2683f', '#d97c51'
UP = .060                                                 # 整只壳抬多高
CY, SY, SLOPE = .150, 1.06, .38


def sag(a):
    """壳沿一圈轻轻的起伏"""
    return .012*np.cos(4*a)


def drape(y,h,a=None):
    """平放时高 h 的一圈，摆到身上要挪多少：壳沿从头两侧很快落到肩膀、再慢慢平到后背；壳顶只是整个往后斜"""
    edge=np.interp(y,[-.20,-.13,-.05,.04,.14,.26,.38,.50],[.224,.138,.030,-.058,-.122,-.164,-.184,-.196])
    w=np.clip((.640-h)/.165,0,1); w=w*w*(3-2*w)
    return UP+edge*w-SLOPE*(y-CY)*(1-w)+(0 if a is None else sag(a)*w)


def shell(m):
    # 先是平放的碗（高, 半径），再整个往后斜；边是一条真的厚唇
    rows=[(.470,.215),(.446,.268),(.440,.294),(.448,.318),(.470,.324),(.488,.310),(.496,.297),(.550,.284),(.608,.250),(.655,.200),(.692,.136),(.708,.062),(.711,0)]
    def lay(ctx,col):
        x,y,z=ctx.pos.T
        a=np.arctan2(x,-(y-CY)/SY); r=np.hypot(x,(y-CY)/SY)
        lo,hi=np.full(len(z),.36),np.full(len(z),.80)
        for _ in range(22):                                                     # 倒推摆平以后的高
            h=(lo+hi)/2; up=h+drape(y,h,a)<z
            lo,hi=np.where(up,h,lo),np.where(up,hi,h)
        def put(c,d,w=.003):
            t=aa_mask(d,w)[:,None]; col[:]=col*(1-t)+rgb(c)*t
        put('#d1734a',np.maximum(np.abs(np.abs(a)-.62)*r-.04,h-.68),.025)          # 每片甲中间亮一条
        put('#d1734a',np.maximum(np.abs(np.abs(a)-1.95)*r-.05,h-.68),.03)
        put('#9c4529',h-.530,.012)                                              # 贴着厚边的那一圈暗
        seam=np.minimum(np.abs(np.abs(a)-1.28),np.minimum(np.abs(np.abs(a)-2.62),np.abs(a)))*np.maximum(r,.02)
        put(INK,np.maximum(seam-.0042,h-.69))
        put(LIP,h-.494)
        put('#f0986a',np.maximum(np.abs(h-.476)-.006,.29-r),.004)
        put('#b45a38',h-.452,.006)
        put(INK,np.abs(h-.496)-.0045)
        j=np.minimum(np.abs(np.abs(a)-.95),np.minimum(np.abs(np.abs(a)-1.62),np.abs(np.abs(a)-2.45)))*r   # 厚边上的接缝
        put(INK,np.maximum(j-.0038,h-.496))
        return col
    p=lathe_part('shell',Skin(RUST,lay),rows,c=(0,CY),sy=SY,segs=24)
    x,y,z=p.v.T
    a=np.arctan2(x,-(y-CY)/SY); r=np.hypot(x,(y-CY)/SY)
    p.v[:,2]=z+drape(y,z,a)
    p.dense=.95
    m.add(p)
    return p


# ---------- 小方屋 ----------
def wall_img():
    """一张图四样东西：左上是门墙、右上是窗墙、左下是斜屋檐、右下是屋顶"""
    n=128
    im=np.zeros((n,n,4),np.uint8); im[...,3]=255
    def tile(base,edge,draw):
        cv=VectorCanvas(n//2,n//2,aa=4); cv.fill(cv.x*0-1,base)
        draw(cv)
        cv.fill(.90-np.maximum(np.abs(cv.x),np.abs(cv.y)),edge,soft=.02)
        return cv.render()[...,:3]
    def arch(w,h0,h1):
        def f(cv):
            top=h1-w
            d=np.where(cv.y>top,np.hypot(cv.x,cv.y-top)-w,np.maximum(np.abs(cv.x)-w,h0-cv.y))
            cv.fill(np.where(cv.y>top,np.hypot(cv.x,cv.y-top)-w-.10,np.maximum(np.abs(cv.x)-w-.10,h0-cv.y)),'#a8492c')
            cv.fill(d,'#1d0d0c',soft=.01)
        return f
    h=n//2
    im[:h,:h,:3]=tile('#d4693f',INK,arch(.32,-.84,.50))
    im[:h,h:,:3]=tile('#b14f30',INK,arch(.19,-.22,.44))
    im[h:,:h,:3]=tile('#e28657',INK,lambda cv:None)
    im[h:,h:,:3]=tile('#e9925f',INK,lambda cv:None)
    return im


def town(m,sh):
    parts=[]
    im=wall_img()
    V,T,N,F=[],[],[],[]
    def quad(P,cell,c,up=0.):
        k=len(V)
        u0,v0=cell
        for p,(u,v) in zip(P,[(0,0),(1,0),(1,1),(0,1)]):
            V.append(p); T.append((u0+.5*(.03+.94*u),v0+.5*(.03+.94*v))); N.append(unit(np.asarray(p)-c))
        F.append([k,k+1,k+2]); F.append([k,k+2,k+3])
    # (x, y, 转角, 半宽, 高出壳面多少, 门朝哪几面)
    for x,y,rot,w,ht in [(0,.098,0,.054,.118),(.104,.140,24,.052,.094),(-.104,.140,-24,.052,.094),(0,.206,0,.054,.082)]:
        q,_=surface_at(sh,(x,y,1.2),(0,0,1))
        z0=q[2]-.02; z1=q[2]+ht*.72; z2=q[2]+ht
        c,s=np.cos(np.radians(rot)),np.sin(np.radians(rot))
        R=lambda a,b,z,x=x,y=y,c=c,s=s:np.array((x+a*c-b*s,y+a*s+b*c,z))
        ring=lambda k,z:[R(a*k*w,b*k*w,z) for a,b in ((-1,-1),(1,-1),(1,1),(-1,1))]
        A,B,C=ring(1.04,z0),ring(.96,z1),ring(.60,z2)
        for t in A:                                      # 墙脚贴着斜的壳面，门才不会埋进去
            t[2]=surface_at(sh,(t[0],t[1],1.2),(0,0,1))[0][2]-.010
        o=R(0,0,(z0+z2)/2)
        for j in range(4):
            i=(j+1)%4
            quad([A[j],A[i],B[i],B[j]],(0,.5) if j==0 or (j==1 and x>0) or (j==3 and x<0) else (.5,.5),o)
            quad([B[j],B[i],C[i],C[j]],(0,0),o)
        quad(C,(.5,0),o)
    V=np.array(V); T=np.array(T,float)
    m.add(Part('town',V,F,skin=None,bone='body',uv=T.astype(F32),img=im,img_uv=T,n=np.array(N),dense=1.6))


def rump(color,deep):
    """壳底下的后半截身子：一只红碗，碗口正好顶住壳沿（斜着），碗底是平的；两肋几道棕条"""
    rows=[(.135,0),(.142,.120),(.185,.205),(.260,.258),(.350,.280),(.450,.288),(.485,.250),(.490,0)]
    def tilt(p,h):
        return h+drape(p[1],.45)*np.clip((h-.150)/.30,0,1)
    ribs=[]
    for s in (-1,1):
        for a,h in ((88,.0),(114,.0),(140,-.01)):
            q=[]
            for da,k,w in ((-7,.475,.020),(-2,.400,.021),(3,.315,.015),(3,.225,.001)):
                r=np.interp(k,[t[0] for t in rows],[t[1] for t in rows]); g=np.radians(a+da)
                p=np.array((s*r*np.sin(g),CY-SY*r*np.cos(g),0)); p[2]=tilt(p,k+h); q.append((*p,w))
            ribs.append(q)
    p=lathe_part('rump',Skin(color,gradient(deep,axis=(0,0,-1),lo=-.36,hi=-.14,alpha=.8),wedges(BROWN,ribs)),rows,c=(0,CY),sy=SY,segs=18)
    p.v[:,2]=[tilt(v,v[2]) for v in p.v]
    return p


def build():
    m,color,deep=colony('antfortress',True)
    m.add(rump(color,deep))
    sh=shell(m)
    town(m,sh)
    items=[]
    for x,y,d,L in [(.148,-.085,(.25,-.35,1),.100),(.248,.055,(.85,-.05,.95),.098),(.225,.205,(.75,.25,.95),.092),
                    (.265,.300,(.95,.45,.62),.088),(.130,.395,(.45,.75,.70),.082)]:
        for s in (1,-1):
            q,_=surface_at(sh,(x*s,y,1.2),(0,0,1))
            v=unit((d[0]*s,d[1],d[2]))
            items.append((q,v*L,.037))
    q,_=surface_at(sh,(0,.360,1.2),(0,0,1))
    items.append((q,unit((0,.8,.75))*.080,.032))
    m.add(spikes('thorn',items,'body',('#5c382c','#5c382c',None),segs=7,side=('#6f4838','#3f231b')))
    path=[(0,.250,.270),(.040,.370,.232),(.120,.470,.236),(.248,.545,.306)]
    m.bone('tail1','body',path[0],path[-1])
    m.add(_wrap_part('abdomen',*_tube_mesh(path,[.125,.122,.094,.006],segs=11,samples=9,round_cap=0),
                     Skin(color,gradient(deep,axis=(0,0,-1),lo=-.24,hi=-.14,alpha=.8),ring_layer(BROWN,[(.30,.40),(.52,.62),(.73,.81)])),bone='tail1'))
    return m
