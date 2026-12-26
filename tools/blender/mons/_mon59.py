# 这一批自己的小工具：一样的零件（草莓、塔、蜡烛）共用一张小图；薄片和绕圈的布自己摊平成一整块，接缝少
from kit import *


def tint(col,tone,t):
    t=np.asarray(t,F32)
    return col+(rgb(tone)-col)*t[...,None]


def field(prof,wide,high):
    # 小图上每个像素对应的角度、走了多远（0 到 1）、高、半径
    prof=np.array([p[:2] for p in prof],float)
    s=np.r_[0,np.cumsum(np.hypot(*np.diff(prof,axis=0).T))]
    s/=s[-1]
    a=(np.arange(wide)+.5)/wide*2*np.pi
    t=1-(np.arange(high)+.5)/high
    A,T=np.meshgrid(a,t)
    return A,T,np.interp(T,s,prof[:,0]),np.interp(T,s,prof[:,1])


def image(col):
    h,w=col.shape[:2]
    out=np.full((h,w,4),255,np.uint8)
    out[...,:3]=np.clip(np.round(col*255),0,255)
    return out


def spin(prof,segs,window=(0,1),shift=None,flip=False):
    # 转出来的一件。prof 每项是（高，半径[，1 表示这里是棱]），shift(a，第几圈) 让这一圈随角度上下
    # 返回顶点、法线、面、图上的位置。最后一列单独留一份，图绕一圈不断
    p=np.array([q[:2] for q in prof],float)
    s=np.r_[0,np.cumsum(np.hypot(*np.diff(p,axis=0).T))]
    s/=s[-1]
    a=np.arange(segs+1)*2*np.pi/segs
    G=np.zeros((len(p),segs+1,3))
    for i,(z,r) in enumerate(p):
        dz=shift(a,i) if shift else 0
        G[i]=np.stack([r*np.sin(a),-r*np.cos(a),z+dz*np.ones(segs+1)],1)
    # 每一格的面法线，再按棱分开平均
    e1=G[:-1,1:]-G[:-1,:-1]+G[1:,1:]-G[1:,:-1]
    e2=G[1:,:-1]-G[:-1,:-1]+G[1:,1:]-G[:-1,1:]
    q=np.cross(e1,e2)
    q=q+np.roll(q,1,1)
    N=np.concatenate([q,q[:,:1]],1)
    V,NN,U,F,row=[],[],[],[],[]
    def ring(i,n):
        row.append(len(V)*(segs+1))
        V.append(G[i])
        NN.append(n)
        U.append(np.stack([a/(2*np.pi),np.full(segs+1,window[0]+(window[1]-window[0])*s[i])],1))
        return row[-1]
    last=None
    for b in range(len(p)-1):
        lo=last if last is not None else ring(b,N[b])
        edge=b+1<len(p)-1 and len(prof[b+1])>2
        hi=ring(b+1,N[b] if edge or b+1==len(p)-1 else N[b]+N[b+1])
        for j in range(segs):
            f=[lo+j,lo+j+1,hi+j+1,hi+j]
            if p[b,1]<1e-5: f=[lo+j,hi+j+1,hi+j]
            if p[b+1,1]<1e-5: f=[lo+j,lo+j+1,hi+j]
            F.append(f)
        last=ring(b+1,N[b+1]) if edge else hi
    return [np.vstack(V),unit(np.vstack(NN)),F,np.vstack(U)]


def block(outer,inner,z0,z1,spots):
    # 沿一条折线立起来的城垛：外面、顶面、里面、两头。底下埋着，不要。spots 是（外，顶，里，侧）四格小图，整面铺满一格
    P,I=np.array(outer,float),np.array(inner,float)
    n=len(P)
    V,N,F,U=[],[],[],[]
    def quad(a,b,c,d,s,u0,u1):
        k=len(V)
        nn=np.cross(np.subtract(c,a),np.subtract(d,b))
        nn=nn/max(np.linalg.norm(nn),1e-9)
        V.extend([a,b,c,d])
        N.extend([nn]*4)
        x,y,hx,hy=s
        l,r=x-hx+2*hx*u0,x-hx+2*hx*u1
        U.extend([(l,y-hy),(r,y-hy),(r,y+hy),(l,y+hy)])
        F.append([k,k+1,k+2,k+3])
    at=lambda q,z:np.array([q[0],q[1],z])
    L=np.r_[0,np.cumsum(np.hypot(*np.diff(P,axis=0).T))]
    L/=L[-1]
    for i in range(n-1):
        u,v=L[i],L[i+1]
        quad(at(P[i],z0),at(P[i+1],z0),at(P[i+1],z1),at(P[i],z1),spots[0],u,v)
        quad(at(P[i],z1),at(P[i+1],z1),at(I[i+1],z1),at(I[i],z1),spots[1],u,v)
        quad(at(I[i+1],z0),at(I[i],z0),at(I[i],z1),at(I[i+1],z1),spots[2],v,u)
    quad(at(I[0],z0),at(P[0],z0),at(P[0],z1),at(I[0],z1),spots[3],0,1)
    quad(at(P[-1],z0),at(I[-1],z0),at(I[-1],z1),at(P[-1],z1),spots[3],0,1)
    return [np.array(V),np.array(N),F,np.array(U)]


def swatches(col,tones,k=None,ink=None):
    # 图最下面一条留给纯色小格，返回每格的中心和半边长。ink 给了就在格子左右和上边描一道深线，像原画的勾边
    h,w=col.shape[:2]
    k=k or max(4,h//16)
    step=w//len(tones)
    out=[]
    for i,t in enumerate(tones):
        box=col[h-k:,i*step:(i+1)*step]
        box[:]=rgb(t)
        if ink is not None:
            e=max(1,round(step*.055))
            box[:,:e+1]=box[:,-e-1:]=rgb(ink)
            box[:max(2,round(k*.1))]=rgb(ink)
        out.append(((i+.5)*step/w,k*.5/h,step*.5/w-.5/w,k*.5/h-.5/h))
    return out


def off(x,y,pts):
    # 到一条折线的距离
    best=np.full(np.shape(x),9.)
    for (ax,ay),(bx,by) in zip(pts[:-1],pts[1:]):
        ex,ey=bx-ax,by-ay
        t=np.clip(((x-ax)*ex+(y-ay)*ey)/max(ex*ex+ey*ey,1e-12),0,1)
        best=np.minimum(best,np.hypot(x-ax-ex*t,y-ay-ey*t))
    return best


def stamp(name,items,img,bone,sharp=None,**kw):
    # items 是（形状，放哪，几倍大[，顶部往外倒多少]）。所有拷贝用同一块图
    V,N,F,U=[],[],[],[]
    k=0
    for it in items:
        v,n,f,u=it[0]
        v=v*it[2]
        if len(it)>3:
            v=v.copy()
            v[:,:2]+=np.outer(np.maximum(v[:,2],0),it[3])
        V.append(v+np.asarray(it[1],float))
        N.append(n)
        U.append(u)
        F+=[[i+k for i in q] for q in f]
        k+=len(v)
    return Part(name,np.vstack(V),F,skin=None,bone=bone,n=np.vstack(N),img=image(img),img_uv=np.vstack(U),**kw)


def press(m,name,f):
    # 剪影薄片照正面压平成一整块贴图，前后两面共用，边上不再碎成小条。左右两只一起处理
    for p in m.parts:
        if p.name==name or swap(p.name)==name:
            v=p.v if p.name==name else mirror(p.v)
            x,y,_=f.local(v)
            p._flat=np.stack([x,y],1)


def sheet(name,G,skin,**kw):
    # 一张网格布，G 是（行，列，3），贴图也是一整块。首尾两列重合就当绕了一圈，法线接得上
    G=np.asarray(G,float)
    r,c=G.shape[:2]
    F=[[j*c+i,j*c+i+1,(j+1)*c+i+1,(j+1)*c+i] for j in range(r-1) for i in range(c-1)]
    V=G.reshape(-1,3)
    N=np.zeros_like(V)
    for q in F:
        k=np.cross(V[q[2]]-V[q[0]],V[q[3]]-V[q[1]])
        for i in q: N[i]+=k
    N=N.reshape(r,c,3)
    if np.abs(G[:,0]-G[:,-1]).max()<1e-6: N[:,0]=N[:,-1]=N[:,0]+N[:,-1]
    U=np.r_[0,np.cumsum(np.linalg.norm(np.diff(G,axis=1),axis=2).mean(0))]
    H=np.r_[0,np.cumsum(np.linalg.norm(np.diff(G,axis=0),axis=2).mean(1))]
    p=Part(name,V,F,skin=skin,n=unit(N.reshape(-1,3)),**kw)
    p._flat=np.stack(np.meshgrid(U,H),2).reshape(-1,2)
    return p
