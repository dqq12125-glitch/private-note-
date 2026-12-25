# 万语龙专用放样和纹理。尺寸沿用四面图像素，纵深向后，高度从脚底起。
import math
import numpy as np
if __name__ != '__main__':
    from kit import Part, Skin

A = lambda p: np.asarray(p, dtype=float)
U = lambda p: A(p) / max(1e-10, np.linalg.norm(p))
X, Y, Z = np.eye(3)
D = 260.
def pt(p):
    return (A(p) - (0,450,0)) / D

def mixw(a,b,t):
    t = float(np.clip(t,0,1))
    return {a:1-t,b:t}

def palette(w,h,kind):
    v,u = np.mgrid[1:0:h*1j,0:1:w*1j]
    def rgb(s):
        return A(list(bytes.fromhex(s)))
    def ramp(p,colors):
        x,c = zip(*colors)
        return np.stack([np.interp(p,x,t) for t in zip(*map(rgb,c))],2)
    def wash(c,t):
        f = np.clip(t,0,1)[:,:,None]
        img[:] = img*(1-f)+rgb(c)*f
    def g(x):
        return np.exp(-x*x)
    def stars(count,seed,focus=1,asp=1.):
        rng=np.random.default_rng(seed)
        for y,x,r in rng.random((count,3)):
            i,j=int(y*h),int(x*w)
            if isinstance(focus,np.ndarray) and rng.random()>focus[i,j]: continue
            s=float(np.interp(x,*asp)) if isinstance(asp,tuple) else asp
            d=7 if r>.977 else 3
            e=int(d*s)
            sl=np.s_[max(i-e,0):i+e+1,max(j-d,0):j+d+1]
            a,b=(u[sl]-x)*w,(v[sl]-1+y)*h/s
            k=g(a/(.38+r))*g(b/(.38+r))
            if d==7: k+=.7*(g(a/4)*g(b/.53)+g(b/5)*g(a/.53))
            img[sl]+=k[:,:,None]*(.2+.8*r)*A([191,188,160])
    if kind=='sky':
        # 横坐标沿脊线从颈后走到彗核，纵坐标从腹中线到背中线，左右翻用同一岛。
        # 颈前是一条顺着喉线正中流下来的星河，到胸甲前再分向两侧
        ridge=np.interp(u,[0,.09,.17,.235,.28,.35,.409,.47,.53,.61,.69,.8,.94,1],
                          [.26,.12,.02,.03,.17,.44,.54,.50,.62,.40,.61,.38,.50,.5])
        ridge += .018*np.sin(49*u)+.007*np.sin(89*u)
        d=(v-ridge)*np.interp(u,[0,.21,.34,.52,.70,.86,1],[.85,.95,1.14,.84,1.1,1.1,.8])
        d=np.minimum(abs(d),(v+ridge)*.81)
        mist=.52+.20*np.sin(74*u+13*v+1.9*np.sin(27*v))+.12*np.sin(120*v-55*u)+.11*np.cos(347*u+179*v)
        img=ramp(v,[(0,'121931'),(.25,'222947'),(.59,'303e64'),(.82,'1c2343'),(1,'10142b')])
        wash('7974b8',.36*g(d/.145)*mist)
        wash('92bdff',(.49+.39*mist)*g(d/.083))
        lit=np.interp(u,[0,.04,.10,.17,.24,.30,.50,.58,.66,.74,.82,.90,1],[.20,.40,.72,.58,.74,1,1,.55,.9,.45,.8,.6,.6])
        wash('e9f6ff',lit*(.38+.55*mist)*g(d/(.026+.018*mist)))
        wash('ffffff',lit**2*.80*g(d/.010))
        stars(3400,712,.16+.82*g(d/.125),([0,.09,.28,.45,.65,.8,1],[3.1,3.1,1.5,1.5,3.2,4.6,5.5]))
        wash('bcddff',np.clip((u-.851)*14,0,1)**1.6)
        wash('fffce6',np.clip((u-.88)*16,0,1)**2)
    elif kind=='aura':
        # 每两根翼指之间一扇。光束顺着翼指弯，外缘露出玫瑰色霞带。
        a=u+.045*np.sin(4*v+3*u)+.025*np.sin(11*v-4*u)
        img=ramp(a,[(0,'f8ffd6'),(.18,'b2fccd'),(.36,'82ecd4'),(.57,'84c2d4'),(.77,'a5a8d2'),(1,'de94b5')])
        p=v+.043*np.sin(4*u+3*v)+.045*u*u
        for c,width,b in [(.25,.074,.59),(.32,.027,.33),(.62,.18,.32),(.71,.04,.55),(.81,.017,.31)]:
            wash('fff8c5',g((p-c)/width)*b*(.72+.28*np.cos(10*u+4*c))*np.clip(1.5-u,0,1))
        # 每道光带从膜面中段起、越往外越浓，长短不齐
        for c,width,b,s,col in [(.20,.060,.68,.60,'fc98ac'),(.42,.085,.76,.52,'fd96a6'),(.66,.060,.70,.58,'fb9aac'),(.87,.050,.62,.64,'f194b6'),
                                (.305,.034,.60,.44,'ffeea6'),(.545,.046,.70,.40,'ffeca0'),(.765,.030,.54,.50,'fff0ae')]:
            k=np.clip((a-s)/(.95-s),0,1)
            wash(col,b*g((p-c-.03)/width)*k*k*(3-2*k))
        wash('3b5187',.29*g((v-.025)/.14)+.25*g((v-.99)/.12))
        wash('42375c',.77*g((u-1)/.012))
        # 膜面靠翼腕窄、靠外缘宽，星点按所在位置拉长，铺上去才是圆的
        stars(80,18,1,([0,.25,.5,1],[3.2,2.5,1.5,.9]))
    elif kind in ('trim','scale','ring','cuirass'):
        # 迎光处偏冷的铂白，折面和背光处留棕金。反光束沿铠面斜穿。
        val=v+.068*np.cos(u*4.6+v*1.3)
        img=ramp(val,[(0,'4d4138'),(.12,'857158'),(.27,'ab9470'),(.38,'d2bd95'),
                      (.53,'f1deba'),(.70,'f7f5e9'),(.80,'fffefa'),(.94,'dbc499'),(1,'fef9df')])
        wash('b1d4ff',.28*g((v-.73-.12*u)/.14))
        wash('fffef8',.76*g((v-.59+.34*u)/.039)+.59*g((u-.21-.32*v)/.06))
        wash('704c31',.28*g((v-.21-.08*u)/.028))
        def groove(q,depth=.94):
            wash('ffffee',g((q-.017)/.013)*.95)
            wash('96794f',g(q/.018)*.62)
            wash('432632',g((q+.002)/.009)*depth)
        def scroll(x,y,r,start,slope,sy=1.):
            xx,yy=u-x,(v-y)*sy
            rad=np.hypot(xx,yy)
            phase=(np.arctan2(yy,xx)-start)%(2*math.pi)
            diff=np.ones_like(u)
            for step in [0,2*math.pi]:
                a=phase+step
                diff=np.where(a<7.8,np.minimum(abs(diff),abs(rad-r*(1-a*slope))),diff)
            groove(diff)
        if kind=='cuirass':
            # 纵向光脊和侧缘切面。每块护胸都从中线向外取纹，卷纹左右相对。
            wash('78634a',.34*np.clip((u-.64)*4,0,1)+.24*g((u-.24)/.056))
            wash('fffffd',.85*g((u-.283)/.017))
            for x,y,r,theta in [(.476,.60,.184,-1.8),(.71,.341,.145,1.52)]:
                scroll(x,y,r,theta,.113,.88)
            groove((v-.22-.49*u-.038*np.sin(7*u))/.9,.84)
            groove((v-.095-.29*u),.72)
            edge=np.minimum(1-u,np.minimum(v,1-v))
            wash('603f2d',.97*g((edge-.067)/.018))
            wash('ffffee',.98*g((edge-.039)/.018))
            wash('4a2b2a',np.clip((.028-edge)*40,0,1))
        if kind=='scale':
            wash('a98f62',.42*g((u-.68)/.022))
            wash('5c4a38',.90*g((u-.775)/.016))
            wash('fffef0',g((u-.814)/.019))
            wash('fffbe1',.76*g((u-.86)/.038))
            wash('917a52',.93*g((u-.91)/.029))
            wash('362338',np.clip((u-.92)/.047,0,1))
        if kind=='ring':
            img=ramp(v,[(0,'6e5536'),(.08,'a98c62'),(.15,'f8ecce'),(.22,'a98c60'),(.27,'f3e6c6'),(.66,'ead6aa'),(.75,'fdf6e4'),(.8,'b09366'),(.91,'f7ebcc'),(1,'7d6443')])
            wash('fffdf0',.76*g((u-.39+.31*v)/.12))
    elif kind=='ice':
        img=ramp(v,[(0,'425680'),(.21,'99b0d9'),(.48,'f5fbff'),(.53,'b6cef5'),(.79,'f8fcff'),(1,'809cc9')])
        wash('ffffff',.83*g((v-.56-.19*np.sin(6*u))/.049)+.52*g((u-.17-.23*v)/.15))
        wash('5384bd',.55*g((v-.12-u*.46)/.027))
    elif kind=='fire':
        # 焰心白、焰身淡金、焰尖金橙；根部接尾尖的蓝白
        a=np.clip(abs(2*v-1)*.55+np.clip((u-.22)/.78,0,1)**1.25*.72,0,1)
        img=ramp(a,[(0,'fffef8'),(.21,'fff5d6'),(.43,'ffe5a8'),(.70,'f9c973'),(1,'eea64c')])
        wash('fffbe8',.55*g((abs(2*v-1)-.22-.2*np.sin(u*9))/.10)*(1-u))
        wash('d3e9ff',.80*g(u/.17))
    elif kind=='iris':
        img=ramp(u,[(0,'ffffff'),(.45,'ffffff'),(.64,'dbffff'),(.82,'70d9ff'),(.94,'2464b3'),(1,'254369')])
    elif kind=='orbit':
        img=ramp(u,[(0,'234887'),(.48,'3373b7'),(.68,'254784'),(.87,'161e42'),(.98,'091024')])
    elif kind=='legsky':
        # 腓肠肌后方用一对不等宽的轮廓光勾边。星点集中在外缘和膝弯。
        img=ramp(v,[(0,'394d76'),(.12,'819bd1'),(.23,'3e5786'),(.43,'1e284b'),(.58,'263354'),(.75,'435784'),(.92,'678abe'),(1,'213153')])
        wash('a9caff',.45*g((v-.28-u*.22)/.13)*g((u-.61)/.16)+.47*g((v-.85+.15*u)/.04))
        wash('121935',.75*g((u-.44-.21*v)/.074))
        wash('18203f',.80*np.clip((u-.56)*4.5,0,1))
        stars(120,38,1,2.)
    elif kind=='muzzle':
        img=ramp(v,[(0,'0c1028'),(.13,'1d2745'),(.26,'465582'),(.57,'35446d'),(.8,'5a78a8'),(1,'9dc9eb')])
        wash('1c2849',.72*g((u-.4)/.16)*g((v-.68)/.23)+.63*g((u-.1)/.07))
        wash('8ebee5',.6*g((v-.3-u*.76)/.046)*g((u-.17)/.19))
        wash('0c1229',.54*np.clip((u-.51)*4,0,1))
        stars(25,4)
    elif kind=='chin':
        img=ramp(v,[(0,'161730'),(.24,'29345a'),(.42,'6585b3'),(.52,'546891'),(.73,'364570'),(.89,'202a4b'),(1,'0c1028')])
        wash('0e112e',.69*g((v-.57-.42*u)/.052)+.56*g((u-.89)/.32))
    elif kind=='tongue':
        img=ramp(v,[(0,'7d3557'),(.45,'c4627f'),(1,'ee9da6')])
        wash('8a3c5c',.55*g((v-.98)/.05))
    elif kind=='mouth':
        img=ramp(abs(2*v-1),[(0,'150e22'),(.30,'2c1531'),(.62,'6d3357'),(1,'a35a78')])
        wash('2a1230',.55*g((v-.5)/.05))
        wash('10101f',np.clip((.24-u)*8,0,1))
        wash('ffd9c4',.34*g((u-.92)/.16))
    else:
        img=ramp(v,[(0,'0d112a'),(.36,'1c2443'),(.62,'2a3558'),(.85,'425277'),(1,'273252')] if kind!='hide' else
                   [(0,'141a3a'),(.36,'252f58'),(.62,'34426f'),(.85,'4e6190'),(1,'2f3c66')])
        wash('798ab4',.46*g((v-.81)/.046)*g((u-.53)/.4))
        wash('101831',.49*(g(u/.12)+g((1-u)/.1)))
        if kind=='hide': stars(90,901,1.*(abs(v-.47)<.33),3.)
    return np.concatenate([np.clip(img,0,255).astype(np.uint8), np.full((h,w,1),255,np.uint8)],axis=2)

# 一种图案的零件共用纹理岛，长条有独立的横纵密度。小爪和翼指也留明暗。
SIZE={'sky':(955,255),'aura':(410,252),'cuirass':(206,152),'scale':(133,130),'hide':(186,127),
      'ice':(184,159),'trim':(92,76),'fire':(193,121),'iris':(72,38),'ring':(123,62),'mouth':(48,44),'tongue':(36,28)}
class Loom:
    def __init__(self,mon):
        self.m=mon
        self.bags={}
        self.place=None
        self.s=1

    def bone(self,b,parent,a,c):
        self.m.bone(b,parent,pt(a),pt(c))

    def put(self,kind,verts,faces,uv,weights,glow=.16,line=.5,name=None):
        # 先按外向绕序建左边，再整体镜像右边。法线在同一壳内平滑。
        name=name or kind
        v=(self.place(A(verts)) if self.place else A(verts))*[self.s,1,1]
        f=np.array(faces,int).reshape(-1,3)
        if self.s<0: f=f[:,::-1]
        a,b,c=v[f].transpose(1,0,2)
        n=np.cross(b-a,c-a)
        area=np.linalg.norm(n,axis=1)
        assert min(area)>1e-6,(kind,name,min(area))
        norm=np.zeros_like(v)
        for i in range(3): np.add.at(norm,f[:,i],n/area[:,None]**.66)
        norm/=np.maximum(np.linalg.norm(norm,axis=1)[:,None],1e-9)
        # 薄翼的边缘和双面线条共顶点。逐次投影到每张面的外半球，防止封口法线倒向背面。
        outward=n/area[:,None]
        for _ in range(22):
            dot=np.einsum('ij,ij->i',norm[f].sum(1),outward)
            bad=dot<.24
            if not bad.any(): break
            for i in range(3):
                np.add.at(norm,f[bad,i],outward[bad]*(.13-dot[bad,None]/3))
            norm/=np.maximum(np.linalg.norm(norm,axis=1)[:,None],1e-9)
        if isinstance(weights,(str,dict)): weights=[weights]*len(v)
        w=[{e:1.} if isinstance(e,str) else e for e in weights]
        bag=self.bags.setdefault((name,kind),[[],[],[],[],[],[],[]])
        bag[1].extend(f+len(bag[0]))
        for seq,val in zip((bag[0],*bag[2:]),(pt(v),uv,w,norm,np.broadcast_to(glow,len(v)),np.broadcast_to(line,len(v)))):
            seq.extend(val)

    def finish(self):
        from functools import lru_cache
        image=lru_cache(None)(palette)
        for (name,k),(v,f,uv,w,n,gl,ln) in self.bags.items():
            V,F,T=A(v),np.array(f),A(uv)
            def area(p):
                e,j,l=p[F].transpose(1,0,2)
                return np.linalg.norm(np.cross(j-e,l-e),axis=1).sum()
            W,H=SIZE.get(k,(94,67))
            # 用实际三角形面积换算工具箱的贴花密度。
            t=T*[W,H]
            dens=np.sqrt(area(np.column_stack((t,np.zeros(len(t)))))/area(V))/56
            weights={b:np.array([q.get(b,0) for q in w],np.float32) for b in sorted(set().union(*w))}
            p=Part(name,V,F,Skin('#1a213e',shade=0),w=weights,n=A(n),img=image(W,H,k),img_uv=T,
                   glow=A(gl),line=A(ln),dense=dens,loose=name.startswith('ring_'))
            self.m.add(p)
        return self.m

def join(f,a,b):
    for i in range(len(a)):
        j=(i+1)%len(a)
        f.extend([(a[i],a[j],b[i]),(a[j],b[j],b[i])])

def tube(o,kind,path,r,bone,n=7,glow=.18,line=.56,flat=1.,up=None,uvfn=None,name=None,cap=(1,1)):
    # 截面沿路径平行移动。半径为零的尖端收成单个顶点。cap 是两头封不封口：埋在别的零件里的那头不封，面省给看得见的地方。
    path=A(path)
    v,f,uv,w=[],[],[],[]
    tang=np.gradient(path,axis=0)
    e=A(up if up is not None else (X if abs(U(tang[0])[0])<.81 else Y))
    for i,p in enumerate(path):
        d=U(tang[i])
        b=U(np.cross(d,e))
        e=U(np.cross(b,d))
        ring=[]
        s=i/(len(path)-1)
        rx,ry=r[i] if isinstance(r[i],tuple) else (r[i],r[i]*flat)
        for j in range(n if rx>0 else 1):
            a=j*2*math.pi/n
            q=p+e*math.cos(a)*rx+b*math.sin(a)*ry
            ring.append(len(v))
            v.append(q)
            w.append(bone(i,q) if callable(bone) else bone)
            uv.append(uvfn(i,a,q) if uvfn else (s,.5+.5*math.sin(a)))
        if not i:
            if cap[0]: f.extend([(0,j+1,j) for j in range(1,n-1)])
        elif rx>0: join(f,last,ring)
        else: f.extend([(last[j],last[(j+1)%n],ring[0]) for j in range(n)])
        last=ring
    if len(last)>1 and cap[1]: f.extend([(last[0],last[j],last[j+1]) for j in range(1,n-1)])
    o.put(kind,v,f,uv,w,glow,line,name)

def plate(o,poly,axis,bone,depth=2.,rise=2.,kind='gold',glow=.28,center=None,line=.48,name=None,back=True):
    # 外缘压低，第二圈切出高光斜边。内外盖都封住，弯曲时可逐顶点取权重。
    p=A(poly)
    d=U(axis)
    c=A(center) if center is not None else p.mean(axis=0)
    if np.sum(np.cross(p-c,np.roll(p,-1,axis=0)-c)@d)<0: p=p[::-1]
    n=len(p)
    rings=[(.91,-depth,1),(1,0,.962),(.861,depth*.47,.85)] if kind not in ('iris','ice','mouth') else [(.94,-depth,1),(1,0,.91)]
    v,f,uv=[],[],[]
    z=(p-c)@Z
    z=z/max(1,max(abs(z)))
    for i,(r,h,t) in enumerate(rings):
        seq=list(range(len(v),len(v)+n))
        v.extend(c+(p-c)*r+h*d)
        uv.extend([(t,.5+.49*r*a) for a in z])
        if i: join(f,last,seq)
        last=seq
    for j,(h,t) in enumerate([(-depth-.35,.5 if kind=='scale' else 1.),(rise+depth*.47,0.)]):
        if not (j or back): continue   # 底面嵌在镶座里
        b=len(v)
        v.append(c+d*h)
        uv.append((t,.5))
        for a in range(n):
            k=(a+1)%n
            f.append((b,last[a],last[k]) if j else (b,k,a))
    # 髋甲的卷纹沿侧面铺满，避开中心向边缘发散的拉伸。
    if kind=='cuirass':
        uv=[(.11+.78*np.clip((q[1]-493)/43,0,1),.11+.78*np.clip((q[2]-64)/58,0,1)) for q in v]
    o.put(kind,v,f,uv,[bone(q) for q in v] if callable(bone) else bone,glow,line,name)


# 导出后处理。只读写本只的母版。保留一套材质，用八个有名的独立索引组拆出环段。
def finalize(target='art/mon4/firstword.glb'):
    from pathlib import Path
    import struct,json,copy
    path=Path(target)
    src=path.read_bytes()
    n=struct.unpack_from('<I',src,12)[0]
    g=json.loads(src[20:20+n])
    data=src[28+n:]
    acc=g['accessors']
    views=g['bufferViews']
    prim=g['meshes'][0]['primitives']
    if len(prim)>1:
        print('已分段')
        return
    types={5121:'u1',5123:'<u2',5125:'<u4',5126:'<f4'}
    def get(i):
        a=acc[i]
        v=views[a['bufferView']]
        dt=np.dtype(types[a['componentType']])
        c={'SCALAR':1,'VEC2':2,'VEC3':3,'VEC4':4,'MAT4':16}[a['type']]
        return np.ndarray((a['count'],c),dt,data,offset=v.get('byteOffset',0)+a.get('byteOffset',0),
                          strides=(v.get('byteStride',dt.itemsize*c),dt.itemsize)).copy()
    binary=bytearray()
    g['accessors']=[]
    g['bufferViews']=[]
    cache={}
    def view(payload):
        b=bytes(payload)
        binary.extend(bytes((-len(binary))%4))
        idx=len(g['bufferViews'])
        g['bufferViews'].append(dict(buffer=0,byteOffset=len(binary),byteLength=len(b)))
        binary.extend(b)
        return idx
    def put(i,a):
        ac=copy.copy(acc[i])
        key=(ac['componentType'],ac['type'],ac.get('normalized',False),a.tobytes())
        if key in cache: return cache[key]
        ac.pop('byteOffset',None)
        ac.update(bufferView=view(a.tobytes()),count=len(a))
        if 'max' in ac: ac.update(min=a.min(0).tolist(),max=a.max(0).tolist())
        ix=len(g['accessors'])
        g['accessors'].append(ac)
        cache[key]=ix
        return ix
    for img in g['images']:
        v=views[img['bufferView']]
        i=v.get('byteOffset',0)
        img['bufferView']=view(data[i:i+v['byteLength']])
    skin=g['skins'][0]
    i=skin['inverseBindMatrices']
    skin['inverseBindMatrices']=put(i,get(i))
    p=prim.pop()
    mesh={k:get(a) for k,a in p['attributes'].items()}
    idx=get(p['indices']).reshape(-1,3)
    halo=next(i for i,j in enumerate(skin['joints']) if g['nodes'][j]['name']=='halo')
    group=np.zeros(len(idx),int)
    mask=((mesh['JOINTS_0']==halo)&(mesh['WEIGHTS_0']>0)).any(1)[idx].all(1)
    xyz=mesh['POSITION'][idx[mask]].mean(1)
    center=mesh['POSITION'][np.unique(idx[mask])].mean(axis=0)
    group[mask]=1+np.floor(np.arctan2(xyz[:,1]-center[1],xyz[:,0]-center[0])%(2*math.pi)*4/math.pi).astype(int)
    assert len(set(np.bincount(group)[1:]))==1,np.bincount(group)
    for j in range(9):
        used,inv=np.unique(idx[group==j].ravel(),return_inverse=True)
        assert len(used)>0
        label='ring_'+str(j) if j else 'firstword'
        attrs={k:put(a,mesh[k][used]) for k,a in p['attributes'].items()}
        prim.append(dict(attributes=attrs,material=p['material'],indices=put(p['indices'],inv.astype(idx.dtype).reshape(-1,1)),extras={'name':label}))
    # 通用飞行步态会自带一段 glide，任务单里没有，游戏里也没用到，省下字节给站姿的呼吸。
    g['animations']=[c for c in g['animations'] if c['name']!='glide']
    # 归零采样时间，裁掉恒等骨道。共享帧列，转动用四元数插值，保留真实首、尾。
    for clip in g['animations']:
        sam,chan=[],[]
        start=min(get(s['input'])[0,0] for s in clip['samplers'])
        pending=[]
        for ch in clip['channels']:
            s=clip['samplers'][ch['sampler']]
            i,j=s['input'],s['output']
            times=np.round(get(i)-start,6)
            q=get(j)
            node=g['nodes'][ch['target']['node']]
            mode=ch['target']['path']
            rot=mode=='rotation'
            rest=A(node.get(mode,{'rotation':[0,0,0,1],'scale':[1]*3,'translation':[0]*3}[mode]))
            if rot: q[np.sum(q*rest,axis=1)<0]*=-1
            if np.max(abs(q-rest))<.00012: continue
            if rot:
                for k in range(1,len(q)):
                    if q[k]@q[k-1]<0: q[k]*=-1
            keep={0,len(times)-1}
            def thin(a,b):
                if b-a<2: return
                x=(times[a+1:b]-times[a])/(times[b]-times[a])
                v=q[a]*(1-x)+q[b]*x
                if rot: v/=np.maximum(1e-8,np.linalg.norm(v,axis=1)[:,None])
                delta=np.linalg.norm(q[a+1:b]-v,axis=1)
                pos=int(delta.argmax())
                if delta[pos]>(.006 if rot else .0014):
                    k=a+pos+1
                    keep.add(k)
                    thin(a,k)
                    thin(k,b)
            thin(0,len(times)-1)
            pending.append((ch,i,j,times,q,keep))
        # 相近的曲线共享采样时刻，只取原始帧。脚底和下颌保留更细的变化。
        for ch,i,j,times,q,keep in pending:
            if len(keep)>2 and len(times)>4:
                total=len(times)-1
                # 相邻曲线用同一条时间轴。重建误差大的部位继续保留自己的关键帧。
                count=min(total,{'idle':12,'descend':14,'walk':15,'run':18,'faint':13,'hit':9,
                                 'stand':6,'listen':6,'talk':8,'fly':10,'swim':6}.get(clip['name'],10))
                ids=np.unique(np.linspace(0,total,count+1).round().astype(int))
                pred=np.stack([np.interp(times[:,0],times[ids,0],col[ids]) for col in q.T],1)
                if ch['target']['path']=='rotation': pred/=np.maximum(np.linalg.norm(pred,axis=1)[:,None],1e-9)
                if abs(pred-q).max()<(.0018 if ch['target']['path']=='translation' else .014):
                    keep=ids
            keep=sorted(keep)
            ch['sampler']=len(sam)
            sam.append(dict(input=put(i,times[keep]),output=put(j,q[keep])))
            chan.append(ch)
        clip.update(samplers=sam,channels=chan)
        assert chan,clip['name']
    g['buffers']=[{'byteLength':len(binary)}]
    binary.extend(bytes(-len(binary)%4))
    js=json.dumps(g,ensure_ascii=False,separators=(',',':')).encode()
    js+=b' '*(-len(js)%4)
    raw=struct.pack('<4sIII4s',b'glTF',2,28+len(js)+len(binary),len(js),b'JSON')+js+struct.pack('<I4s',len(binary),b'BIN\0')+binary
    path.write_bytes(raw)
    meta=json.loads(path.with_suffix('.json').read_text(encoding='utf8'))
    meta['clips']={a['name']:round(max(g['accessors'][s['input']]['max'][0] for s in a['samplers']),4) for a in g['animations']}
    meta['file_bytes']=len(raw)
    path.with_suffix('.json').write_text(json.dumps(meta,indent=2,ensure_ascii=False),encoding='utf8')
    print(len(raw),np.bincount(group),meta['clips'])

if __name__=='__main__':
    import sys
    finalize(*sys.argv[1:2])


def shell(o,rows,axis,bone,kind='scale',depth=2,glow=.32,line=.43,uv=None,core=None):
    # 外表沿曲面分行采样。内表只接首尾两行，在两侧和上下沿封边。
    n=len(rows[0])
    m=len(rows)
    d=U(axis)
    v=A(rows).reshape(-1,3).tolist()
    f=[]
    tex=[]
    for j in range(m):
        for i in range(n):
            tex.append(uv(i,j) if uv else ([.969,.22,.85,.979][j],.1+.82*(1-j/(m-1))))
    def strip(a,b):
        for i in range(len(a)-1):
            f.extend([(a[i],b[i],b[i+1]),(a[i],b[i+1],a[i+1])])
    top=np.arange(m*n).reshape(m,n)
    for j in range(m-1): strip(top[j],top[j+1])
    back=np.arange(m*n,(m+2)*n).reshape(2,n)
    for j in [0,-1]:
        for i,p in enumerate(rows[j]):
            # 护甲的衬里向中心收，压入皮肤。
            v.append(p-U(p-core(p))*depth if core else A(p)*.89+A(rows[j][n//2])*.11-d*depth)
            tex.append((.997,.65 if j==0 else .25))
    strip(back[1],back[0])
    strip(back[0],top[0])
    strip(top[-1],back[1])
    for k in [0,n-1]:
        loop=[*top[:,k],back[1,k],back[0,k]]
        for i in range(m):
            a,b=loop[i],loop[i+1]
            anchor=loop[-1]
            f.append((b,a,anchor) if k==0 else (a,b,anchor))
    v=A(v)
    # 整体绕序由外表的法向确定。
    e,g,h=v[A(f[:2*(m-1)*(n-1)]).astype(int)].transpose(1,0,2)
    if np.cross(g-e,h-e).sum(0)@d<0: f=[(a,c,b) for a,b,c in f]
    o.put(kind,v,f,tex,[bone(p) for p in v] if callable(bone) else bone,glow,line)


