# 火焰舞者，蜡烛腰身配开衩金裙。喇叭长袖从肩后打开，袖口一整圈金边，下面垂一条单独会甩的飘带
from kit import *
from kit.anim import _ClipWriter
from kit.face import VectorCanvas

RED, INK, GOLD, WAX = '#e84b47','#4a1418','#ffca46','#ffebcf'
X,Y,Z=(1,0,0),(0,1,0),(0,0,1)


def dance(cw):
    if cw.name in ('walk','run','attack'):
        cw._exact_bones.update(('leg.L','leg.R','root'))
    if cw.name not in ('fly','glide','faint'):
        def lift(u):
            v,a=np.sin(2*np.pi*u),np.sin(np.pi*u)**2
            pitch,sweep=.05*v,.06*v
            if cw.name in ('walk','run'):
                pitch,sweep=.12*v,.33*v
            if cw.name in ('attack','happy','cast'):
                pitch=(.36 if cw.name=='attack' else .75)*a
                sweep=-.64*a if cw.name=='attack' else -.36*a
            return pitch,sweep,0 if cw.name=='hit' else .17*v+.3*pitch
        for f in range(1,cw.span+2):
            u=(f-1)/cw.span
            pitch,sweep,tip=lift(u)
            # 飘带慢半拍，再把胳膊抬起来的角度退回八成，一直往下垂
            late=lift(u-.13 if cw.name in ('idle','walk','run') else u**1.3)
            for s,k in [(1,'L'),(-1,'R')]:
                cw.set(f,'wing.'+k,rot=[(Y,-s*pitch),(Z,s*sweep)])
                cw.set(f,'wing.tip'+k,rot=[(Y,-s*tip)])
                cw.set(f,'fin.'+k,rot=[(Y,s*.82*(late[0]+late[2])),(X,-.35*late[1])])
            cw.set(f,'ear.L',rot=[(Y,.086*np.sin(4*np.pi*u)),(X,.081*np.sin(2*np.pi*u))])
    if cw.name in ('walk','run'):
        # 腿不跟着压扁拉长，省下四条动作通道；落地由下面重新踩实
        for k in ('leg.L','leg.R','body'):
            for rec in cw._data.get(k,{}).values():
                rec['s']=(1.,1.,1.)
    if cw.name in ('hit','cast','faint'):
        for rec in cw._data.get('body',{}).values():
            rec['s']=(1.,1.,1.)
    # 先逐脚踩实，再用蒙皮后的最低点消除动作抽帧留下的接地误差
    if cw.name in ('walk','run','attack','happy','hit','cast'):
        import bpy
        from kit.motion import _plant
        from kit.anim import _apply_frame_pose_live, _eval_mesh_min_z
        _plant(cw)
        dg=bpy.context.evaluated_depsgraph_get()
        cw._exact_bones.add('root')
        for f in range(1,cw.span+2):
            _apply_frame_pose_live(cw.info,cw,f)
            dz=(.0035 if cw.name=='happy' else .00045)-_eval_mesh_min_z(cw.info,dg)
            if dz>0:
                root=cw._slot('root',f)
                root['l']=tuple(np.asarray(root['l'])+cw.info.local_vec('root',(0,0,dz)))
        if cw.name in ('walk','run'):
            start=cw._slot('root',1)
            end=cw._slot('root',cw.span+1)
            end['l']=start['l']
    if cw.name!='happy':
        return
    for name,n in [('fly',24),('glide',36)]:
        a=_ClipWriter(cw.info,name,n,loop=True)
        big=1. if name=='fly' else .07
        for f in range(1,n+2,2):
            t=2*np.pi*(f-1)/n
            a.set(f,'root',loc=(0,0,.26-.052*np.cos(t)),rot=[(X,.76+.06*np.sin(t))])
            a.set(f,'head',rot=[(X,-.57)])
            a.set(f,'ear.L',rot=[(X,.21+.13*np.sin(t))])
            up=.38+.62*big*np.sin(t)
            tip=.1+.24*np.sin(t-.75) if name=='fly' else 0
            late=.38+.62*big*np.sin(t-.8)+(.1+.24*np.sin(t-1.5) if name=='fly' else 0)
            for s,k in [(1,'L'),(-1,'R')]:
                a.set(f,'wing.'+k,rot=[(Y,-s*up),(Z,s*.18)])
                if name=='fly':
                    a.set(f,'wing.tip'+k,rot=[(Y,-s*tip),(Z,-s*.1)])
                a.set(f,'fin.'+k,rot=[(Y,s*.8*late),(X,-.42+.1*np.sin(t-1.2))])
                a.set(f,'leg.'+k,rot=[(X,.43+s*.15*np.sin(t))])
        a.commit()


def shell_mesh(name,rows,skin,bone,close=(True,True),**kw):
    # 一圈一圈的点直接连成皮：rows=[(k,3),…]，两头要不要封口；朝外的绕向自己校正
    k=len(rows[0])
    v=np.vstack(rows)
    f=[[i*k+j,i*k+(j+1)%k,(i+1)*k+(j+1)%k,(i+1)*k+j] for i in range(len(rows)-1) for j in range(k)]
    uv=np.stack([np.repeat(np.linspace(0,1,len(rows)),k),np.tile(np.arange(k)/k,len(rows))],1)
    for end,on in enumerate(close):
        if on:
            row=(len(rows)-1)*k*end
            c=len(v)
            v=np.vstack([v,v[row:row+k].mean(0)])
            uv=np.vstack([uv,[end,0]])
            f+=[[c,row+j,row+(j+1)%k] if end else [c,row+(j+1)%k,row+j] for j in range(k)]
    vol=sum(np.dot(v[q[0]],np.cross(v[q[i]],v[q[i+1]])) for q in f for i in range(1,len(q)-1))
    if vol<0:
        f=[q[::-1] for q in f]
    return Part(name,v,f,skin=skin,bone=bone,uv=uv,keep=True,**kw)


def wax_drips(name,items,bone,k=7,col=WAX):
    # 鼓在外面的蜡滴：每条是一串小圈连成的水滴，上细下圆，四周自然有墨线
    out=[]
    for i,(pts,rad,face_out) in enumerate(items):
        pts,o=np.array(pts,float),unit(np.array(face_out,float))
        t=np.linspace(0,1,len(pts))
        q=np.array([0,.45,.8,1.])
        P=np.stack([np.interp(q,t,pts[:,j]) for j in range(3)],1)
        R=np.interp(q,t,rad)
        d=unit(P[-1]-P[-2])
        # 末端多收两圈，滴头是圆的，不是一刀切
        P=np.vstack([P[0]-d*R[0]*.8,P,P[-1]+d*R[-1]*.6,P[-1]+d*R[-1]*.95])
        R=np.r_[R[0]*.5,R,R[-1]*.8,R[-1]*.34]
        side=unit(np.cross(o,d))
        ang=np.arange(k)*2*np.pi/k
        rows=[c+rr*(np.cos(ang)[:,None]*side+.86*np.sin(ang)[:,None]*o) for c,rr in zip(P,R)]
        out.append(shell_mesh(name+str(i),rows,Skin(col),bone))
    v=np.vstack([p.v for p in out])
    n=np.cumsum([0]+[len(p.v) for p in out])
    f=[[j+n[i] for j in g] for i,p in enumerate(out) for g in p.f]
    return strip_decal(Part(name,v,f,skin=Skin(col),bone=bone,uv=np.vstack([p.uv for p in out]),keep=True))


def sleeve_wax(items):
    # 袖子上的蜡滴画在布上：奶白水滴带一圈墨线，袖子怎么弯都不破
    def paint(ctx,cur):
        x,z=ctx.pos[:,0],ctx.pos[:,2]
        front=smoothstep(.0,.012,.012-ctx.pos[:,1])
        for (x0,z0),(x1,z1),r0,r1 in items:
            t=np.clip(((x-x0)*(x1-x0)+(z-z0)*(z1-z0))/((x1-x0)**2+(z1-z0)**2),0,1)
            d=np.hypot(x-x0-t*(x1-x0),z-z0-t*(z1-z0))-(r0+(r1-r0)*t**1.5)
            cur=mix(cur,INK,(smoothstep(.0055,.0035,d)*front)[:,None])
            cur=mix(cur,WAX,(smoothstep(.0012,-.0008,d)*front)[:,None])
        return cur
    return paint


def dancer_eye(side=1,size=128):
    # 一颗墨黑的竖椭圆，一点奶白高光
    cv=VectorCanvas(size,size,aa=4)
    cv.fill(cv.sd_ellipse(0,0,.8,.87),INK)
    cv.fill(cv.sd_ellipse(.14,.34,.27,.3),'#fff6e2')
    return cv.render()


class Tongue(Puff):
    # 火舌厚薄随位置变：f(x,y) 给半厚，尖上薄成一线
    def __init__(self,outline,f,**kw):
        super().__init__(outline,thick=.1,**kw)
        self.half_at=f

    def sdf(self,P):
        from kit.paint import _sd_poly2d
        x,y,z=self.local(P)
        d=_sd_poly2d(x.astype('f4'),y.astype('f4'),self.poly)
        t=np.clip(-d/self.puff_w,0,1)
        h=self.half_at(x,y)*(.2+.8*np.sqrt(1-(1-t)**2))
        rim=np.minimum(self.rim,h)
        a,b=d+rim,abs(z)-h+rim
        return ((np.minimum(np.maximum(a,b),0)+np.hypot(np.maximum(a,0),np.maximum(b,0))-rim)*.8).astype('f4')


def blaze(m):
    # 顺风的长火是正面那片，侧面再交叉一片竖的，前后左右都看得到火尖
    at=(0,0,.762)
    front=Tongue([(-.013,.002),(-.064,.042),(-.083,.092),(-.067,.137),(-.035,.163),(-.003,.19,1),(-.004,.164,1),
                  (.034,.184),(.087,.192),(.129,.18),(.161,.158,1),(.133,.153,1),(.163,.12),(.2,.131),(.238,.168),
                  (.285,.195),(.357,.178,1),(.306,.163),(.283,.134),(.281,.112),(.3,.098,1),(.262,.074),(.212,.062),(.162,.073),
                  (.112,.058),(.07,.024),(.028,.002)],
                 lambda x,y: .006+.046*np.clip(1-np.hypot((x+.005)/.33,(y-.075)/.15)**1.5,0,1),at=at,dir=Z,face=(0,-1,0),rim=.008,puff_w=.045)
    side=Tongue([(0,-.004),(.043,.01),(.063,.058),(.046,.1),(.06,.136,1),(.03,.118),(.014,.142),(.004,.18,1),
                 (-.02,.14),(-.028,.104),(-.052,.126,1),(-.06,.058),(-.043,.01)],
                lambda x,y: .006+.04*np.clip(1-abs((y-.05)/.13)**1.6,0,1),at=(-.004,0,.762),dir=Z,face=X,rim=.008,puff_w=.045)
    core=[(-.012,.006),(-.05,.04),(-.057,.085),(-.03,.112),(.02,.135),(.098,.128),(.135,.104,1),(.075,.1),(.045,.07),(.042,.03),(.02,.008)]
    stripe=[(.158,.1),(.21,.089),(.247,.104),(.272,.136,1),(.238,.12),(.2,.106)]
    heart=[(-.01,.006),(-.036,.036),(-.036,.066),(-.004,.092,1),(-.002,.062),(.026,.056,1),(.02,.012)]
    core2=[(0,.004),(-.04,.022),(-.044,.066),(-.024,.098,1),(-.014,.07),(.002,.124,1),(.018,.074),(.032,.1,1),(.046,.055),(.036,.018)]
    heart2=[(0,.004),(-.024,.03),(-.01,.05),(.002,.084,1),(.024,.036)]
    first=[front.fill('#ffd757',core),front.fill('#ffcf47',stripe),front.fill('#fff2b2',heart)]
    second=[side.fill('#ffd757',core2),side.fill('#fff2b2',heart2)]

    def paint(ctx,cur):
        x,y,z=ctx.pos.T
        cur=mix(cur,'#f0632c',np.maximum(smoothstep(.88,.955,z-.12*np.clip(x,0,.2)),smoothstep(.2,.36,x))[:,None]*.8)
        a,b=cur,cur
        for f in first:
            a=f(ctx,a)
        for f in second:
            b=f(ctx,b)
        t=(smoothstep(-.12,.12,abs(ctx.nrm[:,0])-abs(ctx.nrm[:,1]))*smoothstep(.09,.06,x))[:,None]
        return a*(1-t)+b*t
    c=Clay(k=.012)
    c.sdf(front.sdf,front.bbox(),bone='ear.L',k=0)
    c.sdf(side.sdf,side.bbox(),bone='ear.L',k=.014)
    p=c.build('fire',Skin('#ff8e3b',paint),tris=510,voxel=.0045,face=False,sym=False,curv_w=.9)
    p.bone,p.w='ear.L',None
    p.glow=.87
    # 侧面那片朝前凸出的火舌正面看压在火肚子上，那几处墨线收细，免得像裂缝
    p.line=1-.8*smoothstep(.024,.042,abs(p.v[:,1]))*smoothstep(.055,.035,abs(p.v[:,0]+.004))
    # 甩出去的火尾巴从侧面看一圈套一圈，墨线也收细
    p.line*=1-.5*smoothstep(.08,.16,p.v[:,0])
    m.add(p)
    # 两点火星一前一后错开，侧面看不会叠成一串
    for i,(x,y,z,s,turn) in enumerate([(.262,.036,.98,1.,.35),(.17,-.04,.783,1.3,.12)]):
        fleck=Puff([(-.034,-.006,1),(0,.012),(.036,.01,1),(.006,-.012)],at=(x,y,z),dir=(-turn,0,1),face=(.3,-1,0),thick=.016,rim=.005,size=s)
        spark=fleck.part('ember'+str(i),Skin('#ff9c39'),bone='ear.L',tris=36,voxel=.003)
        spark.loose=True
        spark.glow=.84
        m.add(spark)


def torch(m):
    # 绕蜡烛一圈的蜡沿，垂下的蜡滴前后错开
    cap=Clay(k=.012)
    cap.disc((0,0,.737),.115,.021,axis=(0,0,1),bone='head',name='pool')
    for angle,h,r in [(-78,.652,.017),(-24,.675,.017),(20,.682,.014),
                      (76,.612,.016),(152,.638,.016),(226,.69,.02)]:
        t=np.radians(angle)
        x,y=.116*np.sin(t),-.116*np.cos(t)
        cap.tube([(x*.95,y*.95,.743),(x,y,h+.018),(x,y,h)],r=[r*1.2,r*.86,r],bone='head')
    m.add(cap.build('wax',Skin(WAX,patch('#ab5740',c=(0,0,.784),r=(.111,.111,.032))),
                    tris=470,voxel=.004,face=False,sym=False))
    # 灯芯立在火的前面
    m.add(wax_drips('wick',[([(0,-.01,.735),(-.003,-.05,.772),(0,-.066,.803),(.011,-.066,.834)],[.0105,.0095,.0085,.0075],(0,-1,.2))],
                    'head',k=6,col='#60222b'))
    blaze(m)


def sleeves(m):
    # 喇叭袖：一圈圈竖着的椭圆从肩放大到袖口，袖口翻进去看得见里子
    rows=[]
    for top,low,deep in [((.06,.563),(.06,.44),.042),((.132,.52),(.122,.398),.047),((.19,.476),(.184,.332),.049),
                         ((.228,.457),(.238,.279),.05),((.234,.46),(.245,.268),.056),((.262,.454),(.284,.238),.057),
                         ((.271,.45),(.294,.247),.05),((.246,.44),(.264,.268),.04),((.2,.44),(.21,.35),.024)]:
        c,h=(np.array(top)+low)/2,(np.array(top)-low)/2
        q=np.arange(12)*np.pi/6
        rows.append(np.stack([c[0]+h[0]*np.cos(q),.012+deep*np.sin(q),c[1]+h[1]*np.cos(q)],1))
    def trim(ctx,cur):
        # 金边整整绕袖口一圈，前后都接得上；上沿一道墨线
        u=ctx.uv[:,0]*8
        cur=np.where((u>3.55)[:,None],rgb(GOLD),cur)
        cur=np.where(((u>3.42)&(u<3.62))[:,None],rgb('#8a2a22'),cur)
        cur=np.where(((u>4.9)&(u<=6.))[:,None],rgb('#dc9a2c'),cur)
        return np.where((u>6.)[:,None],rgb('#8f2832'),cur)
    p=shell_mesh('sleeve.L',rows,Skin(RED,gradient('#c03038',axis=(0,0,-1),lo=-.36,hi=-.27,alpha=.6),
        sleeve_wax([((.163,.468),(.155,.405),.0038,.0105),((.206,.422),(.201,.372),.0035,.0092)]),trim),'wing.L',close=(False,True))
    t=smoothstep(.168,.25,p.v[:,0])
    p.w={'wing.L':1-t,'wing.tipL':t}
    add_lr(m,p)
    # 飘带：袖口下沿接出来的一条布，上宽下分叉，跟自己那根骨头甩
    path=[(.268,-.004,.335,.028,.03),(.284,-.012,.285,.028,.029),(.302,-.02,.24,.02,.029),(.301,-.026,.2,.012,.03),(.288,-.03,.166,.01,.032),(.28,-.032,.13,.01,.035)]
    rows=[]
    for i,(x,y,z,deep,half) in enumerate(path):
        # 横截面八个点的扁带子：正面三个、背面三个、两边各一个；末排中间往上收成燕尾
        up=0 if i<len(path)-1 else .036
        ring=[(-half,0,0),(-half*.6,-.007,0),(0,-.008,up),(half*.6,-.007,0),(half,0,0),(half*.6,.007,0),(0,.008,up),(-half*.6,.007,0)]
        rows.append(np.array([(x+a,y+b,z+c+.12*a) for a,b,c in ring]))
    tail=shell_mesh('ribbon.L',rows,Skin(GOLD,lambda ctx,cur: mix(cur,'#d8932b',(smoothstep(.1,.75,ctx.uv[:,0])*.8)[:,None])),'fin.L',dense=.7)
    add_lr(m,tail)
    glove=Clay(k=.01)
    glove.tube([(.232,.004,.414),(.295,-.004,.411),(.345,-.012,.408)],r=[.027,.03,.035],bone='wing.tipL')
    glove.ell((.356,-.014,.408),(.042,.034,.032),bone='wing.tipL')
    glove.ell((.328,-.032,.378),(.023,.02,.026),bone='wing.tipL',k=.005)
    add_lr(m,glove.build('glove.L',Skin(RED),tris=120,sym=False,voxel=.005,face=False))


def skirt(m):
    # 六片裙，前三后三：四条边干净，根部厚、末端薄，往外翻一个卷；共用一条色带，正反两色
    V,F,UV=[],[],[]
    for deg,lean,drop in [(-4,.052,.006),(52,.01,-.02),(131,-.006,.016),(181,-.006,.004),(230,.004,.016),(308,-.01,-.02)]:
        a=np.radians(deg)
        out,wide=np.array([np.sin(a),-np.cos(a),0]),np.array([np.cos(a),np.sin(a),0])
        path=[(.098,.336,.049,.022),(.121,.31,.053,.023),(.143,.28,.057,.021),(.166,.252,.061,.018),(.188,.229,.064,.016),(.207,.212,.066,.013)]
        P=np.array([(r-drop*1.2*(j/5)**1.5,z-drop*(j/5)*1.5) for j,(r,z,_,_) in enumerate(path)])
        T=unit(np.gradient(P,axis=0))
        base=len(V)
        for j,(_,_,half,th) in enumerate(path):
            n=np.array([-T[j][1],T[j][0]])                       # 朝外朝上的法线（r,z）
            for x,o in [(-1,0),(0,.007/th),(1,0),(1,-1),(0,-1),(-1,-1)]:
                r,z=P[j]+n*th*o-n*.004*x*x*(j/5)
                V.append(out*r+wide*(half*x+lean*(j/5))+np.array([0,0,z]))
                UV.append((.04+.92*j/5,.26+.2*(x*.5) if o>=0 else .76+.2*(x*.5)))
        k=6
        for j in range(5):
            F+=[[base+j*k+q,base+j*k+(q+1)%k,base+(j+1)*k+(q+1)%k,base+(j+1)*k+q] for q in range(k)]
        F+=[[base+q for q in (5,4,1,0)],[base+q for q in (4,3,2,1)]]
        e=base+5*k
        F+=[[e+q for q in (0,1,4,5)],[e+q for q in (1,2,3,4)]]
    V=np.array(V)
    q=np.array([V[g[0]]@np.cross(V[g[1]],V[g[2]])+V[g[0]]@np.cross(V[g[2]],V[g[3]]) for g in F]).sum()
    if q<0:
        F=[g[::-1] for g in F]
    s=np.linspace(0,1,32)[None,:,None]
    lit=mix(rgb('#ffd04c'),rgb('#eda937'),smoothstep(.15,1,s))
    dim=mix(rgb('#d08a2a'),rgb('#c67f26'),s)
    img=np.zeros((16,32,4),np.uint8)
    # 贴花的 v 朝上：下半截是正面，上半截是背面
    img[8:,:,:3]=np.round(np.repeat(lit,8,0)*255)
    img[:8,:,:3]=np.round(np.repeat(dim,8,0)*255)
    img[...,3]=255
    p=Part('skirt',V,F,skin=Skin(GOLD),bone='body',img=img,img_uv=np.array(UV),keep=True)
    p.uv=np.zeros((len(V),2))
    m.add(p)
    m.add(strip_decal(lathe_part('belt',Skin(GOLD,lambda ctx,cur: mix(cur,'#d8932b',(smoothstep(.334,.32,ctx.pos[:,2])*.7)[:,None])),
          [(.312,.1),(.315,.12),(.325,.127),(.363,.126),(.374,.12),(.38,.1)],segs=16,bone='body')))


def build():
    m=Mon('firedancer',gait='biped',habit='look',plant=False,attack_style='wing',energy=.83,faint_dir='back')
    m.bone('body',None,(0,0,.28),(0,0,.49))
    m.bone('head','body',(0,0,.49),(0,0,.755))
    m.bone('ear.L','head',(0,0,.775),(.237,0,.88))
    m.bone('wing.L','body',(.082,.02,.502),(.213,.012,.424),both=True)
    for s,k in [(1,'L'),(-1,'R')]:
        m.bone('wing.tip'+k,'wing.'+k,(s*.213,.012,.424),(s*.351,-.01,.419))
        m.bone('fin.'+k,'wing.tip'+k,(s*.27,-.004,.32),(s*.285,-.02,.2))
    m.bone('leg.L',None,(.06,0,.287),(.088,0,.029),both=True)
    c=Clay(k=.008)
    c.bean([(.267,0,0),(.304,.104,.1),(.39,.107,.1),(.56,.108,.104),
            (.705,.111,.107),(.746,.107,.102),(.75,0,0)],bones=['body','body','head','head'])
    body=m.add(c.build('body',Skin(RED),tris=380,sym=False,face=False,voxel=.006))
    # 腰带覆盖的区域完全跟腰走，嘴到烛沿整段随头转，弯曲留在胸腹之间
    turn=lambda z: smoothstep(.38,.525,z)
    body.w={'body':1-turn(body.v[:,2]),'head':turn(body.v[:,2])}
    face(m,body,at=(0,-.091,.612),gap=.048,size=(.037,.05),style='bead',iris=INK,
         pupil=INK,rim=INK,skin_col=RED,mouth=None,cheek=None,blink=False)
    for lid in face_lids(m,body,(0,-.091,.612),size=(.054,.066),gap=.048,skin_col=RED,line_col=INK):
        m.add(lid)
    eyes_paint(m,dancer_eye)
    for s,k in [(1,'L'),(-1,'R')]:
        m.add(face_draw(body,(s*.05,-.095,.647),[('line',[(-s*.03,-.012),(-s*.012,-.004),(s*.012,.003),(s*.03,.004)],.0115,INK,.3)],
                        name='brow.'+k,n=3,offset=.0045))
    m.add(face_draw(body,(0,-.1,.556),[
        ('fill',[(-.043,.004),(0,.001),(.044,.015),(.02,-.016),(-.019,-.019)],'#fff7e5'),
        ('line',[(-.044,.005),(-.019,-.019),(.02,-.016),(.044,.015)],.0065,INK),
        ('line',[(-.047,.007),(0,.002),(.046,.016)],.0065,INK),
        ('line',[(.04,.022),(.05,.012)],.006,INK)],dense=3.,n=5,offset=.0038))
    # 身上的蜡滴：左前一长一短，右前一道，背后一道，右肩上厚厚搭着一块
    runs=[]
    for a,top,low,r in [(-68,.53,.436,.0165),(-32,.478,.404,.0155),(31,.452,.37,.0175),(36,.472,.425,.0125),(163,.49,.42,.0155)]:
        t=np.radians(a)
        o=np.array([np.sin(t),-np.cos(t),0])
        c=o*(.1125,.1085,0)
        runs.append(([c*.985+(0,0,top),c*1.01+(0,0,(top+low)/2),c*1.03+(0,0,low)],[.0065,r*.6,r],o))
    drips=m.add(wax_drips('drip',runs,'body'))
    w=turn(drips.v[:,2])
    drips.bone,drips.w=None,{'body':1-w,'head':w}
    m.add(wax_drips('dollop',[([(.092,-.012,.57),(.112,-.022,.547),(.13,-.032,.516)],[.014,.0195,.0135],(.45,-.6,.65)),
                              ([(.112,-.012,.556),(.139,-.016,.536),(.162,-.02,.507)],[.0155,.0165,.0145],(.45,-.6,.65))],None,k=8))
    p=m.parts[-1]
    t=smoothstep(.085,.17,p.v[:,0])
    p.w={'body':.75-.6*t,'wing.L':.25+.6*t}
    torch(m)
    sleeves(m)
    skirt(m)
    leg=Clay(k=.023)
    leg.tube([(.057,0,.275),(.078,0,.152),(.09,0,.058)],r=[.047,.042,.047],bone='leg.L')
    leg.ell((.1,-.033,.036),(.063,.09,.037),bone='leg.L')
    leg.ell((.127,-.066,.031),(.046,.056,.031),bone='leg.L')
    m.add(leg.build('leg.L',Skin(RED,strokes(INK,[[(.106,-.128,.019),(.105,-.118,.042),
               (.101,-.103,.057)]],w=.006,both=False)),tris=224,voxel=.006,sym=False,face=False),both=True)
    # 五官贴片边缘埋进皮下，侧后方不会看见贴片的背面
    for part in m.parts:
        if part.name in ('eye.L','eye.R','mouth','brow.L','brow.R'):
            edge=np.max(abs(part.img_uv-.5),axis=1)>.49
            part.v[edge]-=.0036*part.n[edge]
    return tex_dense(clip_tweak(m,dance),{'leg*':.73,'fire':.8,'wax':.74,'glove*':.64,'sleeve*':.9,'drip':.4,'dollop':.4,'wick':.4})
