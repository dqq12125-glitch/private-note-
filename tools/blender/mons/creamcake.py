# 奶油糕，两层海绵蛋糕，长短不一的圆头奶油滴，六颗樱桃，一支化了一道蜡的蜡烛
from kit import *
from mons.jumprope import ground_contact, lie_down
from kit.parts import _tube_mesh, _wrap_part

PINK, CREAM, INK = '#ffa1b5', '#ffedbd', '#441e16'
TAN, BERRY, DEEP = '#e5b47e', '#e0657f', '#fc7f94'


def turned(name,skin,rows,segs,c=(0,0),bone='head',low=False,top=True):
    # 每圈的高和半径都能随角度变，角度从正脸往右数。埋在里面的底和顶留空，省面
    a=np.arange(segs)*2*np.pi/segs
    V,U,F,ids=[],[],[],[]
    for i,(z,r) in enumerate(rows):
        z=np.broadcast_to(z(a) if callable(z) else z,segs)
        r=np.broadcast_to(r(a) if callable(r) else r,segs)
        if r.max()<1e-5:
            ids.append([len(V)]*segs)
            V.append((*c,z[0]))
            U.append((i/(len(rows)-1),0))
            continue
        ids.append(range(len(V),len(V)+segs))
        V+=list(zip(c[0]+r*np.sin(a),c[1]-r*np.cos(a),z))
        U+=[(i/(len(rows)-1),t/segs) for t in range(segs)]
    for A,B in zip(ids[:-1],ids[1:]):
        for j in range(segs):
            k=(j+1)%segs
            q=list(dict.fromkeys([A[j],A[k],B[k],B[j]]))
            if len(q)>2: F.append(q)
    for want,ring,z,flip in [(low,ids[0],rows[0][0],True),(top,ids[-1],rows[-1][0],False)]:
        if want and len(set(ring))>1:
            V.append((*c,float(np.mean([V[k][2] for k in ring]))))
            U.append((0 if flip else 1,0))
            for j in range(segs):
                k=(j+1)%segs
                F.append([len(V)-1,ring[k],ring[j]] if flip else [len(V)-1,ring[j],ring[k]])
    return Part(name,np.array(V),F,skin=skin,bone=bone,uv=np.array(U,float))


def around(points,hi,k):
    # 绕一圈的光滑曲线，points 是（角度，高），最后一点接回第一点。k 把滴的长短一起收放
    p=sorted((t%360,hi-(hi-v)*k) for t,v in points)
    # 往下垂的地方一点拆成两点，滴的末端就是圆的
    n=len(p)
    p=[q for i,(t,v) in enumerate(p) for q in
       ([(t-4.6,v),(t+4.6,v)] if v<p[i-1][1] and v<p[(i+1)%n][1] else [(t,v)])]
    ext=[(t-360,v) for t,v in p[-2:]]+p+[(t+360,v) for t,v in p[:3]]
    t,v=np.array(ext,float).T
    knots=catmull(np.stack([t,v],1),len(ext)*12)
    return lambda a:np.interp(np.degrees(a)%360,knots[:,0],knots[:,1])


def turn(ctx,xy=(0,0)):
    x,y,z=ctx.pos.T
    return np.arctan2(x-xy[0],xy[1]-y),z


def tint(col,tone,t):
    return col+(rgb(tone)-col)*t[:,None]


def candle(m,xy,base,top,r,bone,tag,seg=14,drips=((67,1.,42),(-79,.34,40),(180,.5,42)),fire=(.8,2.75),flame_seg=10):
    # 蜡帽比烛身粗，帽沿往下流几道蜡。drips 是（角度，流多长，半宽），长度按烛身半径算
    def run(a):
        out=np.zeros(np.shape(a))
        for t,h,w in drips:
            d=np.abs((np.degrees(a)-t+180)%360-180)/w
            out=np.maximum(out,h*np.sqrt(np.clip(1-d**2,0,1)))
        return out
    lip=lambda a:top-r*(.9+run(a))
    def wax(ctx,col):
        a,z=turn(ctx,xy)
        e=lip(a)
        rad=np.hypot(ctx.pos[:,0]-xy[0],ctx.pos[:,1]-xy[1])
        under=smoothstep(1.11*r,1.06*r,rad)
        col=tint(col,TAN,under*np.maximum(smoothstep(-.38*r,-.3*r,z-e),smoothstep(base+.55*r,base+.42*r,z))*.85)
        col=tint(col,'#6d3a24',under*smoothstep(-.13*r,-.09*r,z-e)*smoothstep(top-.08*r,top-.12*r,z))
        # 帽面中间化出一汪亮蜡，外面一圈深沿
        col=tint(col,'#c98f5c',smoothstep(top-.06*r,top-.03*r,z)*smoothstep(.9*r,.84*r,rad)*smoothstep(.68*r,.74*r,rad))
        return tint(col,'#fffbe6',smoothstep(top-.06*r,top-.03*r,z)*smoothstep(.7*r,.64*r,rad))
    fat=lambda k,s:(lambda a:r*(k+s*np.minimum(run(a),.6)))
    m.add(turned('wax'+tag,Skin('#ffeebf',wax),[(base,r*.97),(lambda a:lip(a)+.05*r,r*.99),
          (lip,fat(1.07,.05)),(lambda a:lip(a)+.17*r,fat(1.17,.13)),(top-.2*r,r*1.18),
          (top-.02*r,r*1.03),(top-.02*r,r*.5)],seg,xy,bone))
    # 灯芯细，火苗先胖后尖，尖头略歪
    m.add(strip_decal(_wrap_part('wick'+tag,*_tube_mesh([(*xy,top-.1*r),(xy[0]+.05*r,xy[1],top+.62*r)],
          [.085*r,.065*r],segs=4,samples=2,round_cap=0),Skin(INK),bone=bone,line=.3),bins=4))
    fat_r,tall=fire
    lo=top+.38*r
    def heat(ctx,col):
        x,y,z=ctx.pos.T
        h=(z-lo)/(tall*r)
        side=np.hypot(x-xy[0]-.02*r,y-xy[1])/(fat_r*r)
        col=tint(col,'#ffb95c',smoothstep(.55,.95,h))
        core=np.abs(x-xy[0])/(fat_r*r)
        col=tint(col,'#ffe08e',smoothstep(.78,.6,core)*smoothstep(.72,.5,h))
        return tint(col,'#fffce0',smoothstep(.52,.4,core+np.maximum(h-.3,0)*.9)*smoothstep(.56,.48,h))
    prof=[(0,.0),(.07,.52),(.24,.97),(.42,.94),(.63,.6),(.82,.25),(1,0)]
    f=turned('light'+tag,Skin('#ffc774',heat),[(lo+h*tall*r,w*fat_r*r) for h,w in prof],flame_seg,xy,bone)
    f.v[:,0]+=.32*np.maximum((f.v[:,2]-lo)/(tall*r)-.45,0)*fat_r*r
    f.glow=.95
    f.line=.5
    m.add(f)


# 奶油下沿的高度。先照原画正面量，背后接着画，滴有长有短
UPPER=around([(-58,.519),(-42,.581),(-29,.563),(-17,.585),(-3,.568),(13,.588),(36,.527),(53,.573),(61,.556),(71,.572),
              (88,.508),(106,.58),(124,.54),(141,.577),(160,.517),(179,.58),(199,.549),(219,.583),(239,.52),(260,.575),(281,.543),(291,.571)],.61,.88)
LOWER=around([(-57,.35),(-41,.369),(-19,.331),(-3,.361),(14,.313),(33,.36),(46,.341),(66,.369),
              (91,.326),(112,.365),(134,.33),(157,.363),(180,.318),(203,.365),(224,.337),(246,.367),(267,.325),(288,.367)],.39,.74)


def frosting(m,name,hi,edge,bone,cherries=(),top=True):
    long=lambda a:smoothstep(hi-.045,hi-.085,edge(a))
    def paint(ctx,col):
        a,z=turn(ctx)
        n=ctx.nrm[:,2]
        rad=np.hypot(ctx.pos[:,0],ctx.pos[:,1])
        side=smoothstep(.25,.05,n)
        e=edge(a)
        # 滴的下半截和右侧转深粉，写在颜色里，背光时也不会发紫
        col=tint(col,'#f78aa2',side*smoothstep(.034,.016,z-e)*.9)
        col=tint(col,DEEP,smoothstep(-.12,-.45,n))
        # 每道长滴鼓起的地方一抹浅色高光
        for t,h,w,s in shine:
            d=((np.degrees(a)-t+180)%360-180)*.0057
            q=np.hypot((d*np.cos(s)+(z-h)*np.sin(s))/w,(-d*np.sin(s)+(z-h)*np.cos(s))/.0062)
            col=tint(col,'#ffd9e2',side*smoothstep(1.15,.85,q))
        if top:
            col=tint(col,'#a83a58',smoothstep(.0042,.0022,np.abs(rad-.29))*smoothstep(.5,.7,n))
            col=tint(col,'#dd6f8b',smoothstep(.066,.058,np.hypot(ctx.pos[:,0]-.01,ctx.pos[:,1]+.006))*smoothstep(.5,.7,n))
            for x,y in cherries:
                q=np.hypot(ctx.pos[:,0]-x-.012,ctx.pos[:,1]-y+.012)
                col=tint(col,'#dd6f8b',smoothstep(.05,.045,q)*smoothstep(.5,.7,n))
        return col
    shine=[(t,edge(np.radians(t))+.028,.024 if j%2 else .032,s) for j,(t,s) in enumerate(
           [(-8,0),(33,.35),(84,0),(156,.2),(236,-.2),(302,0)] if top else [(-23,-.4),(9,-.15),(90,.1),(176,0),(262,.1)])]
    m.add(turned(name,Skin(PINK,paint,shade=.3),[
          (lambda a:edge(a)+.006,.298),
          (edge,lambda a:.313+.004*long(a)),
          (lambda a:edge(a)+.012,lambda a:.325+.009*long(a)),
          (hi+.001,.327),(hi+.018,.313),(hi+.024,.293)],84,bone=bone,top=top))


def sponge(m,name,lo,hi,edge,bone):
    # 高度和角度分别决定烤色与气孔，后半圈也有气孔。奶油底下留一道贴着滴边的影子
    pts=[]
    for j in range(47):
        a=j*2.4
        h=lo+.034+(hi-lo-.081)*((.357*j+.24)%1)
        if name=='layer1' and np.cos(a)>.81: continue
        pts.append((.302*np.sin(a),-.302*np.cos(a),h,.006+.005*np.cos(7*a)**2))
    def shade(ctx,col):
        a,z=turn(ctx)
        return tint(col,TAN,smoothstep(-.017,-.012,z-edge(a))*.85)
    layers=[spots(TAN,pts,both=False)]
    if name=='layer0':
        layers.append(gradient('#df995f',axis=(0,0,-1),lo=-lo-.038,hi=-lo,alpha=.78))
    else:
        layers.append(gradient(TAN,axis=(0,0,-1),lo=-lo-.05,hi=-lo-.035,alpha=.7))
        layers.append(spots('#ffa294',[(.094,-.288,.474,.027)],stretch=(1,1,.52)))
    # 底面多一圈点，腿根挨着它
    return m.add(turned(name,Skin(CREAM,*layers,shade),
          [(lo+.002,.156)]*(name=='layer0')+[(lo,.268),(lo+.009,.294),(lo+.024,.303),(hi-.012,.303)],32,bone=bone,low=name=='layer0',top=False))


def build():
    m=Mon('creamcake',gait='biped',arms_wide=True,energy=.76,habit='look',attack_style='swipe')
    m.bone('body',None,(0,0,.164),(0,0,.371))
    m.bone('head','body',(0,0,.371),(0,0,.645))
    m.bone('leg.L',None,(.104,-.012,.205),(.104,-.04,0),both=True)
    m.bone('arm.L','body',(.287,-.035,.297),(.344,-.082,.156),both=True)
    # 樱桃前两颗靠近，照原画的六个位置
    spot=[(.236*np.sin(np.radians(t)),-.236*np.cos(np.radians(t))) for t in [-14,36,-68,92,-128,151]]
    sponge(m,'layer0',.235,.39,LOWER,'body')
    frosting(m,'icing0',.39,LOWER,'body',top=False)
    high=sponge(m,'layer1',.38,.61,UPPER,'head')
    frosting(m,'icing1',.61,UPPER,'head',spot)
    # 五官贴片的底色取第一个零件的皮，所以有脸的那层排最前
    m.parts.insert(0,m.parts.pop(m.parts.index(high)))
    arm=Clay(k=.012)
    arm.tube([(.279,-.035,.296),(.322,-.066,.236),(.332,-.089,.17)],
          r=[.034,.038,.037],bone='arm.L')
    arm.ell((.305,-.117,.17),(.022,.026,.028),bone='arm.L',k=.009)
    m.add(arm.build("arm.L",Skin(CREAM,strokes('#a5644c',
          [[(.289,-.125,.156),(.315,-.133,.15),(.328,-.121,.177)]],w=.005,depth=.042,both=False)),voxel=.006,tris=180,face=False,sym=False),both=True)
    c=Clay(k=.014)
    c.tube([(.104,-.012,.277),(.1,-.018,.129),(.101,-.022,.041)],r=[.055,.046,.042],bone='leg.L')
    c.ell((.121,-.044,.031),(.057,.058,.032),bone='leg.L')
    m.add(c.build('foot.L',Skin(CREAM),tris=208,face=False,voxel=.007,sym=False),both=True)
    face(m,high,style='bead',at=(0,-.3,.521),size=(.045,.062),gap=.068,
         iris='#59281e',pupil=INK,rim=INK,skin_col=CREAM,cheek=None,mouth=None)
    m.add(face_draw(high,(0,-.3,.474),[
          ('line',[(-.031,.009),(-.017,-.003),(0,-.008),(.019,-.003),(.031,.009)],.008,INK)]))
    for j,(x,y) in enumerate(spot):
        def gloss(ctx,col,x=x,y=y):
            # 果蒂那里凹下去一小弯深色
            q=np.hypot(ctx.pos[:,0]-x,ctx.pos[:,1]-y)
            return tint(col,'#7d1722',smoothstep(.016,.011,q)*smoothstep(.683,.693,ctx.pos[:,2]))
        sk=Skin('#df383b',gradient('#a92033',axis=(0,0,-1),lo=-.663,hi=-.638),
                spots('#ffb9b0',[(x-.018,y-.031,.682,.0105)],both=False),gloss)
        m.add(turned('cherry'+str(j),sk,[(.628,.012),(.637,.030),(.653,.0405),(.671,.0415),
              (.689,.033),(.701,.016),(.696,0)],11,(x,y)))
        s=np.sign(x)
        pts=[(x,y,.694),(x+.006*s,y+.002,.725),(x+.032*s,y+.004,.766)]
        m.add(strip_decal(_wrap_part('stem'+str(j),*_tube_mesh(pts,.0033,segs=4,samples=4,round_cap=0),
                         Skin(INK),bone='head',line=.34),bins=6))
    candle(m,(0,0),.622,.872,.0425,'head','',16)
    # 上下两层夹紧，头部只绕中轴拧动。倒下时整块蛋糕像一个硬柱子，中间不折
    def twist(cw):
        if cw.name in ('walk','run','attack','happy'):
            cw._exact_bones.update(('leg.L','leg.R','root'))
        if cw.name=='faint':
            for f in range(1,cw.span+2):
                cw.set(f,'head',rot=[],loc=(0,0,0),scale=1)
            cw._exact_bones.add('root')
            # 压在下面的手往里收，蛋糕边贴着地
            lie_down(cw,[('arm.L',(0,1,0),32)])
            return
        for f in range(1,cw.span+2):
            a=.055*np.sin(2*np.pi*(f-1)/cw.span)
            cw.set(f,'head',rot=[((0,0,1),a)],loc=(0,0,0),scale=1)
        ground_contact(cw)
        if cw.name=='run':
            # 腾空段跨过循环边界，最后一帧与起跳前的根骨高度一致
            cw._slot('root',cw.span+1)['l']=cw._slot('root',1)['l']
    clip_tweak(m,twist)
    return tex_dense(m,{'cherry*':.86,'foot*':.58,'arm*':.63,'wax*':1.3})
