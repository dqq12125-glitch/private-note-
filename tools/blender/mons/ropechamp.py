# 跳绳王，头高 126，肩宽约 200，腰带在离脚约 157 处，腿高约 145、踝宽 55
from kit import *
from kit.parts import _tube_mesh, _wrap_part
from mons.jumprope import ground_contact, lie_down, kit_ears, CORD, CREAM, INK, WOOD, X, Z

RED, GOLD = '#ea4929', '#ffbf3a'
TAIL=[(0,.10,.205),(.03,.225,.138),(.105,.345,.092),(.178,.457,.098),(.25,.556,.158)]
TAIL_R=[.112,.096,.069,.045,.012]
FIST={1:(.176,-.128,.508),-1:(-.165,-.132,.54)}
# 绳圈：中心、圈面里的横方向（前头朝里、后头朝外）、朝外的法线、半宽半高
RING_C=np.array((.2,.03,.508))
RING_E,RING_N=np.array((.342,.94,0)),np.array((.94,-.342,0))


def cord(name,pts,r,samples,segs=5,**kw):
    return strip_decal(_wrap_part(name,*_tube_mesh(pts,r,segs=segs,samples=samples,round_cap=0),Skin(CORD),bone='body',**kw),bins=8)


def ropes(m,body,arms):
    # 一整捆四五股的绳圈：从拳头下面绕过腰侧、背后、肩头，回到拳头上面。股与股的缝画在圈面上
    c=body._clay
    path=[]
    for a in np.linspace(-2.62,2.62,27):
        q=RING_C+RING_E*.124*np.cos(a)+(0,0,.139*np.sin(a))
        grip=smoothstep(2.2,2.62,np.array([abs(a)]))[0]
        w=.004
        for _ in range(24):                       # 贴着身子外面走，不陷进腰里
            d=float(c.eval([q+RING_N*w])[0])
            if d<.021:
                w+=.6*(.021-d)
        path.append((q+RING_N*w)*(1-grip)+(np.array(FIST[1])+(-.012,.022,.044*np.sign(a)))*grip)
    path=np.array(path)
    path[1:-1]=(path[:-2]+2*path[1:-1]+path[2:])/4
    V,F,UV=_tube_mesh(path,.0265,.0295,segs=8,samples=25,round_cap=0,up=RING_N)
    coil=_wrap_part('coil',V,F,UV,Skin(CORD),bone='body',line=.8)
    t=np.linspace(0,1,64)
    gap=np.min([np.abs(t-k) for k in (.0,.25,.5,.75,1.)],axis=0)
    dark=1-smoothstep(.02,.05,gap)
    lite=smoothstep(.07,.115,gap)*.5
    img=np.full((64,4,4),255,np.uint8)
    img[...,:3]=(255*mix(mix(np.tile(rgb(CORD),(64,1)),'#7a83cb',lite[:,None]),'#2c3069',dark[:,None])).astype(np.uint8)[:,None]
    coil.img=img
    coil.img_uv=np.stack([.25+.5*UV[:,0],np.abs(2*(UV[:,1]%1.)-1)],1)
    m.add(coil)
    # 甩到圈外的一股挂着后面的握柄，拳头下面垂着前面的握柄
    top=RING_C+RING_E*.05+RING_N*.022+(0,0,.142)
    m.add(cord('hang',[top,(.262,.128,.615),(.288,.158,.53),(.281,.152,.432)],.0125,7))
    fx,fy,fz=FIST[1]
    m.add(cord('drop',[(fx+.012,fy-.006,fz-.035),(fx+.017,fy-.022,.43),(fx+.017,fy-.024,.396)],.0125,4))
    # 从右拳上肩，横过后背搭到绳圈顶上：每一点都量着肩背的表面放
    x,y,z=FIST[-1]
    back=[(x+.004,y+.012,z+.03),(x+.01,y+.06,z+.064)]
    for x0 in (-.125,-.075,0,.075,.12):
        d=unit(np.array((x0*2.2,.75,.62)))
        q,_=on_surface(c,(x0,-.005,.545),d)
        back.append(tuple(np.array(q)+d*.011))
    back.append(tuple(top-RING_N*.012+(-.01,.012,.004)))
    back=catmull(back,15)
    for i in range(2,14):                          # 搭在肩膀和后背上，不陷进去
        for clay in [c]+[a._clay for a in arms]:
            for _ in range(12):
                d=float(clay.eval([back[i]])[0])
                if d<.0115:
                    g=clay.grad([back[i]])[0]
                    back[i]+=unit(g+(0,.2,.45))*.8*(.0115-d)
    back[2:-1]=(back[1:-2]+4*back[2:-1]+back[3:])/6
    q=cord('loop',back,.0125,15)
    t=1-smoothstep(.02,.32,q.uv[:,0])
    q.w={'arm.R':t,'body':1-t}
    m.add(q)
    for i,(x,y,z,b) in enumerate([(fx+.017,fy-.024,.405,'body'),(.281,.152,.44,'body'),(x+.012,y-.012,z-.002,'arm.R')]):
        h=lathe_part('grip'+str(i),Skin(WOOD,band_layer('#a36139',Z,[(z-.021,z-.01)])),
                     [(z-.118,0),(z-.112,.021),(z-.023,.0175),(z-.019,.023),(z,.02),(z,0)],
                     c=(x,y),bone=b,segs=7)
        if i==2:
            h.v[:,1]+=.55*(h.v[:,2]-z)
        m.add(h)


def belt(m,body):
    # 腰带是一圈有厚度的带子，权重照抄它底下的皮；上下两道墨线，金扣后面垫一块藏青圆牌
    c=body._clay
    N=27
    V=[]
    lo,hi=.294,.387
    for z,out in [(lo,-.006),(lo,.012),(hi,.012),(hi,-.006)]:
        th=2*np.pi*np.arange(N)/N
        d=np.stack([np.sin(th),-np.cos(th),0*th],1)
        r=np.array([np.linalg.norm((on_surface(c,(0,-.004,z),k)[0]-np.array((0,-.004,z)))[:2]) for k in d])
        r=(np.roll(r,1)+2*r+np.roll(r,-1))/4
        V.append((0,-.004,z)+d*(r+out)[:,None])
    V=np.concatenate(V)
    F=[[i*N+j,i*N+(j+1)%N,(i+1)%4*N+(j+1)%N,(i+1)%4*N+j] for i in range(4) for j in range(N)]
    uv=np.stack([np.repeat([0,.1,.9,1],N),np.tile(np.arange(N)/N,4)],1)
    p=Part('belt',V,F,skin=Skin('#4c55a0',band_layer('#262c5e',Z,[(0,lo+.0065),(hi-.0065,1)])),bone='body',uv=uv,line=.55)
    p.w=c.weights_at(V)
    m.add(p)
    y=-.198
    for name,sk,prof,segs in [
        ('plate',Skin('#333a7b'),[(-.03,0),(-.012,.065),(.006,.065),(.007,0)],16),
        ('medal',Skin('#ffcd51',patch('#9b511f',c=(0,y-.026,.34),r=(.041,.03,.041)),patch('#f2a831',c=(0,y-.03,.34),r=(.035,.03,.035))),
         [(-.002,0),(.004,.054),(.017,.054),(.023,.043),(.028,.039),(.031,0)],12)]:
        q=lathe_part(name,sk,prof,bone='body',segs=segs)
        q.v=q.v[:,[0,2,1]]*(1,-1,1)+(0,y,.34)
        m.add(q)


def guard(cw):
    # 左手扶住肩绳，右拳从肘前打出，绳的前段跟着拳头展开
    if cw.name in ('walk','attack','run'):
        cw._exact_bones.update(cw.info.legs)
    if cw.name=='faint':
        return lie_down(cw,[('head',(0,1,0),56),('ear.L',(0,1,0),-58),('root',(0,1,0),10),('leg.R',(0,1,0),14)])
    for f in range(1,cw.span+2):
        u=(f-1)/cw.span
        if cw.name=='hit':
            # 向后仰时长尾向上收，避开地面
            lift=np.interp(u,[0,.075,.2,.6,1],[0,.29,.41,.19,0])
            cw.set(f,'tail1',rot=[(X,lift)])
            cw.set(f,'tail2',rot=[(X,lift*.26)])
        pulse=np.sin(np.pi*u)**4
        punch=pulse if cw.name=='attack' else 0
        lift={'happy':-.95,'cast':-.8,'hit':-.28}.get(cw.name,0)*pulse
        rock=.18*np.sin(2*np.pi*u) if cw.name in ('walk','run') else .03*np.sin(4*np.pi*u)
        cw.set(f,'arm.L',rot=[])
        cw.set(f,'arm.R',rot=[(X,lift+rock-.23*punch)],loc=(0,-.148*punch,.018*punch))
        if cw.name=='attack':
            cw.set(f,'body',rot=[(Z,.24*punch),(X,.14*punch-.1*np.sin(2*np.pi*u))])


def build():
    m=Mon('ropechamp',gait='biped',energy=.82,ear_soft=.54,tail_wag=.4,
          attack_style='swipe',habit='look',faint_dir='side')
    m.bone('body',None,(0,0,.227),(0,-.043,.619))
    m.bone('head','body',(0,-.043,.619),(0,-.09,.873))
    m.bone('leg.L',None,(.132,0,.25),(.148,-.013,0),both=True)
    m.bone('arm.L','body',(.151,0,.546),(.176,-.128,.508),both=True)
    m.bone('tail1','body',TAIL[0],TAIL[2])
    m.bone('tail2','tail1',TAIL[2],TAIL[4])
    c=Clay(k=.036)
    c.ell((0,0,.346),(.188,.176,.196),bone='body',name='hip')
    c.ell((0,-.004,.468),(.168,.148,.168),bone='body',name='chest')
    c.ell((0,.006,.577),(.135,.085,.055),bone='body',name='trap')
    c.ell((0,-.04,.645),(.081,.092,.112),bone='head',name='neck',k=.024)
    c.ell((0,-.093,.768),(.12,.118,.134),bone='head',name='head',k=.024)
    c.box((0,-.133,.788),(.097,.08,.05),round=.046,bone='head',name='brow',k=.024)
    c.ell((0,-.172,.7),(.116,.102,.07),bone='head',name='muzzle')
    c.ell((0,-.226,.71),(.076,.078,.04),bone='head',name='nose',k=.021)
    c.ell((.15,-.017,.215),(.103,.119,.112),bone='leg.L',both=True,k=.017,crease=.52,name='thigh.L')
    c.tube([(.143,0,.205),(.146,.012,.123),(.148,.008,.049)],r=[.074,.056,.058],bone='leg.L',both=True,name='leg.L')
    c.ell((.169,-.079,.04),(.079,.163,.041),rot=(0,0,19),bone='leg.L',both=True,k=.017,name='foot.L')
    sk=Skin(RED,patch(CREAM,shape='front',c=(0,-.079,0),depth=.018,
             poly=smooth_poly([(0,.181),(.082,.211),(.131,.339),(.093,.512),(0,.592)],sym=True)),
             patch(CREAM,c=(0,-.243,.672),r=(.21,.142,.071),rot=(-9,0,0),prim=[c.prim_id(j) for j in ('head','muzzle','nose','brow')]),
             strokes(INK,[[(x,-.157,.072),(x+.008,-.205,.052),(x+.009,-.226,.017)]
                     for x in (.171,.217)],w=.007,depth=.067))
    body=m.add(c.build('body',sk,tris=1395,face=False,voxel=.008))
    face(m,body,style='bead',at=(0,-.209,.783),gap=.054,size=(.029,.048),
         iris='#5a2c1e',pupil=INK,rim=INK,skin_col=RED,cheek=None,mouth=None,
         brow=None)
    # 眉毛是贴着皮的细条，压在眼睛上沿，不盖住高光
    pts=[]
    for x,z in [(.022,.794),(.036,.803),(.055,.8105),(.074,.813)]:
        q,_=on_surface(body,(x*.6,-.09,z),(x*.4,-.1,0))
        pts.append((q[0],q[1]-.003,z))
    m.add(_wrap_part('brow.L',*_tube_mesh(pts,[.003,.0052,.0052,.002],segs=4,samples=5,round_cap=0),Skin(INK),bone='head',line=0.),both=True)
    m.add(face_draw(body,(0,-.3,.69),[
        ('fill',[(-.083,.022),(-.045,-.003),(0,-.01),(.045,.0),(.083,.026),(.066,-.034),(0,-.061),(-.057,-.039)],INK),
        ('fill',[(-.076,.014),(-.043,-.008),(0,-.016),(.043,-.006),(.076,.018),(.056,-.032),(0,-.054),(-.054,-.035)],'#fffdf5'),
        ('line',[(-.07,.002),(-.034,-.024),(0,-.031),(.044,-.021),(.07,.006)],.004,INK),
        ('line',[(.05,-.008),(.046,-.031)],.004,INK),
        ('line',[(-.05,-.008),(-.046,-.031)],.004,INK),
        ('line',[(0,-.012),(0,.022)],.006,INK)],n=8,offset=.0025))
    nose=lathe_part('nose',Skin(INK,gradient('#925536',lo=.713,hi=.735),
                    spots('#efb27e',[(-.009,-.329,.734,.01)],stretch=(1.5,1,.36),both=False)),
                    [(.703,0),(.707,.014),(.72,.034),(.732,.037),(.74,.025),(.742,0)],
                    bone='head',segs=12,c=(0,-.302),sy=.71)
    m.add(nose)
    # 口鼻转角很急，透明外沿收到吻部以内，斜后方不露贴片底边
    mouth=next(p for p in m.parts if p.name=='mouth')
    border=np.min(np.minimum(mouth.img_uv,1-mouth.img_uv),axis=1)<.001
    mouth.v[border]-=mouth.n[border]*.005
    kit_ears(m,True)
    belt(m,body)
    arms=[]
    for s,b in [(1,'arm.L'),(-1,'arm.R')]:
        fx,fy,fz=FIST[s]
        def thumb(clay):
            clay.ell((fx-s*.03,fy-.03,fz+.03),(.029,.03,.027),bone=b,k=.007)
        pts=[(s*.12,.01,.572),(s*.204,.014,.528),(s*.236,-.004,.468),(s*.217,-.066,.47+.4*(fz-.508)),(fx,fy,fz)]
        arm=limb(body,pts,r=[.058,.066,.061,.049,.054],bone=b,more=thumb,voxel=.007,tris=230,k=.014,
                 skin=Skin(RED,strokes('#912e20',[[(fx-s*.03,fy-.05,fz+z),(fx+s*.01,fy-.058,fz+z+.002),(fx+s*.045,fy-.035,fz+z-.004)]
                           for z in (-.02,.004)],w=.006,depth=.04,both=False)))
        arm.n=arm._clay.grad(arm.v)
        if b=='arm.R':
            # 肩根随躯干，前臂随拳头伸出
            t=smoothstep(.12,.229,-arm.v[:,0]-.76*arm.v[:,1])
            arm.w={'body':1-t,b:t}
        arms.append(m.add(arm))
    ropes(m,body,arms)
    tail=limb(body,TAIL,r=TAIL_R,bones=['tail1','tail2'],tris=302,
               name='tail',skin=Skin(RED,tube_belly(CREAM,Path([(*p,r) for p,r in zip(TAIL,TAIL_R)]),[(0,(0,0,-1)),(1,(0,1,-1))],width=63,
                                       edge=INK,edge_w=.006)))
    tail.n=tail._clay.grad(tail.v)
    m.add(tail)
    tex_dense(m,{'grip*':.73,'arm*':.84,'ear*':.83,'crest':.6})
    clip_tweak(m,guard)
    return clip_tweak(m,ground_contact)