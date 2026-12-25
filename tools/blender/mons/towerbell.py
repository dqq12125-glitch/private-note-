# 钟楼铃，钟楼的四个垛口围着铃铛。胸板和护腕分块，关节露出黄铜套
# 甲片一层层叠出来，法线全圆滑（外轮廓的墨线才连得上），折面的明暗和棱线画在贴图里
from kit import *

STEEL, SHINE, DARK, LINE = '#a3b5c1','#e2f0f7','#6a8091','#243544'
BLUE, BRASS, RUST = '#d5f0fc','#ffb746','#b9702c'
Z=(0,0,1)
LIGHT=unit(np.array([-.38,-.6,.7]))


def stack(rows,n=8,turn=.5):
    # rows=[(x,y,z,rx,ry),…]：一层层的多边形叠成一块
    a=(np.arange(n)+turn)*2*np.pi/n
    return np.array([np.stack([x+rx*np.sin(a),y-ry*np.cos(a),np.full(n,z)],1) for x,y,z,rx,ry in rows])


def drum(a,b,ra,rb,n=12):
    # 两头粗细不同的短圆柱，轴朝哪边都行
    return cone_pts(a,b,ra,rb,n).reshape(2,n,3)


def slab(c,d,poly,deep,rise,shrink=.74,up=Z):
    # 贴在身上的一块板：poly 是正面看的轮廓，外面那层缩一圈成斜边
    c,d=np.array(c,float),unit(np.array(d,float))
    e=unit(np.cross(up,d))
    f=np.cross(d,e)
    q=np.array(poly,float)
    mid=q.mean(0)
    return np.array([c+t*d+((q-mid)*k+mid)@np.array([e,f]) for t,k in [(-deep,1),(rise*.45,1),(rise,shrink)]])


def armor(m,name,solids,bone,col=STEEL,both=True,extra=(),ink=.0038,ends=(False,False),drumlike=False):
    """solids=[(层,点,3),…]；ends = 头尾两层要不要封口，埋在别的甲片里的那头不封，省面也省贴图；
    drumlike = 圆筒子，明暗跟着圆面走，不分折面"""
    V,F,planes=[],[],[]
    for P in solids:
        k=P.shape[1]
        G=[[i*k+j,i*k+(j+1)%k,(i+1)*k+(j+1)%k,(i+1)*k+j] for i in range(len(P)-1) for j in range(k)]
        if ends[0]:
            G.append(list(range(k))[::-1])
        if ends[1]:
            G.append([(len(P)-1)*k+j for j in range(k)])
        v=P.reshape(-1,3)
        mid=v.mean(0)
        N=np.array([np.cross(v[g[2]]-v[g[0]],v[g[3]]-v[g[1]]) for g in G])
        if sum((v[g].mean(0)-mid)@q for g,q in zip(G,N))<0:
            G=[g[::-1] for g in G]
            N=-N
        N=unit(N)
        # 只在真正相邻的两个折面之间画棱线
        near=np.array([[len(set(g)&set(h))>1 for h in G] for g in G])
        planes.append((N,np.array([q@v[g].mean(0) for g,q in zip(G,N)]),near))
        F+=[[i+len(V) for i in g] for g in G]
        V+=list(v)
    gold=col==BRASS
    hi,lo=('#ffe08a',RUST) if gold else (SHINE,DARK)
    if col==LINE:
        hi,lo='#3a5061','#182631'

    def facets(ctx,cur):
        # 贴图上的每一点先认出自己在哪块、哪个折面上，再按折面朝向整块上色；只有折得陡的棱才压墨线
        P=ctx.pos.astype(float)
        best=np.full(len(P),9.)
        out=np.array(cur,float)
        for N,D,near in planes:
            S=P@N.T-D
            i=S.argmax(1)
            off=abs(S[np.arange(len(P)),i])
            on=off<best
            if not on.any():
                continue
            best=np.minimum(best,off)
            cosine=N@N.T
            bend=np.sqrt(np.clip(1-cosine**2,.04,1))
            sharp=np.where((cosine[i]<.6)&near[i],-S/bend[i],9.).min(1)
            t=ctx.nrm.astype(float)@LIGHT if drumlike else (N@LIGHT)[i]
            tone=mix(np.asarray(cur,float),hi,(smoothstep(.45,.95,t)*.62)[:,None])
            tone=mix(tone,lo,(smoothstep(.08,-.62,t)*.8)[:,None])
            tone=mix(tone,LINE if not gold else '#7a4417',(smoothstep(ink*1.25,ink*.7,sharp)*.85)[:,None])
            out=np.where(on[:,None],tone,out)
        return out.astype('f4')
    p=Part(name,np.array(V),F,skin=Skin(col,facets,*extra),bone=bone,keep=True)
    p.uv=np.zeros((len(V),2))
    m.add(p,both=both)
    return p


def cracks(*curves,w=.0044,d=(0,-1,0),depth=.05,both=False):
    return strokes(LINE,curves,w=w,dir=d,depth=depth,both=both)


def screw(m,name,c,d,r,bone,both=True):
    # 螺钉槽也随外壳的朝向转
    c=np.array(c)
    d=unit(np.array(d,float))
    v=cone_pts(c-d*.012,c+d*.009,r,r*.86,sides=9)
    f=[[i,(i+1)%9,9+(i+1)%9,9+i] for i in range(9)]+[list(range(9,18))]
    axis=unit(np.cross(Z,d)+np.array(Z)*.76)
    if np.cross(v[f[0][1]]-v[f[0][0]],v[f[0][3]]-v[f[0][0]])@(v[0]-c)<0:
        f=[g[::-1] for g in f]
    q=Part(name,v,f,skin=Skin(BRASS,band_layer('#5a3413',axis,[(-.0034,.0034)],origin=c),metal_sheen(hi='#fff0b0',lo=RUST,amt=.5)),
           bone=bone,keep=True)
    q.uv=np.zeros((len(v),2))
    m.add(q,both=both)


def tower(m):
    def grooves(ctx,cur):
        x,y,z=ctx.pos.T
        a=np.arctan2(x,-y)
        near=np.minimum(abs(np.sin(2*(a-np.pi/4)))/2,abs(np.sin(2*(a-.42)))/2)*.18
        far=np.hypot(x,y)
        seam=(near<.0036)&(z>.812)&(far>.158)
        return np.where(seam[:,None],rgb('#3b5061'),cur)
    def floor(ctx,cur):
        # 冠里面是一圈暗铜
        x,y,z=ctx.pos.T
        return np.where(((np.hypot(x,y)<.152)&(z>.79))[:,None],rgb('#c27a2a'),cur)
    crown=Skin(STEEL,grooves,band_layer(BRASS,Z,[(.768,.806)]),
               band_layer(LINE,Z,[(.762,.769),(.8045,.8115)]),metal_sheen(lo=DARK),floor)
    m.add(lathe_part('tower',crown,[(.752,0),(.76,.168),(.77,.174),(.868,.181),(.876,.174),(.872,.15),(.82,.14),(.815,0)],
                     segs=20,bone='head'))
    # 垛口上小下大，上半截包黄铜
    walls,caps=[],[]
    for i,a in enumerate(np.arange(4)*np.pi/2):
        high=1. if i==0 else .972
        def tier(z,r,w):
            return [(u*np.cos(a)+v*np.sin(a),u*np.sin(a)-v*np.cos(a),z) for u,v in [(-w,r),(w,r),(w,r-.036),(-w,r-.036)]]
        walls.append(np.array([tier(.842,.168,.071),tier(.926,.188,.051)]))
        caps.append(np.array([tier(.923,.1895,.053),tier(high,.191,.037)]))
    armor(m,'merlon',walls,'head',both=False,extra=[band_layer(LINE,Z,[(.918,.93)])])
    armor(m,'cap',caps,'head',BRASS,both=False,ends=(False,True))
    # 铃窗：拱形的暗格子，四周一圈铁框，铃铛靠里挂着
    arch=[(-.041,-.052),(.041,-.052),(.044,.008),(.034,.036),(.014,.052),(-.014,.052),(-.034,.036),(-.044,.008)]
    q=np.array(arch)
    niche=np.array([np.c_[q[:,0],np.full(8,y),q[:,1]+.842] for y in (-.16,-.186)])
    armor(m,'niche',[niche],'head',LINE,both=False,ends=(False,True))
    loop=catmull(np.array([(x,-.187,z+.842) for x,z in arch[1:]+arch[:1]]),11)
    t=unit(np.gradient(loop,axis=0))
    side=unit(np.cross(t,(0,-1,0)))
    rim=[]
    for c,e in zip(loop,side):
        rim.append(np.array([c+e*u*.0075+np.array([0,v,0]) for u,v in [(-1,.012),(-1,-.012),(1,-.012),(1,.012)]]))
    v=np.vstack(rim)
    f=[[i*4+j,i*4+(j+1)%4,(i+1)*4+(j+1)%4,(i+1)*4+j] for i in range(len(rim)-1) for j in range(4)]
    f+=[[3,2,1,0],[len(v)-4+j for j in range(4)]]
    o=v-v.mean(0)
    if sum(np.dot(o[g[0]],np.cross(o[g[1]],o[g[2]])+np.cross(o[g[2]],o[g[3]])) for g in f)<0:
        f=[g[::-1] for g in f]
    p=Part('frame',v,f,skin=Skin('#8ea5b4',metal_sheen(lo=DARK)),bone='head',keep=True)
    p.uv=np.zeros((len(v),2))
    m.add(p)
    m.add(lathe_part('bell',Skin(BRASS,band_layer(RUST,Z,[(.814,.82)]),metal_sheen(lo=RUST)),
          [(.795,0),(.797,.009),(.804,.011),(.807,.033),(.815,.034),(.829,.027),(.852,.023),
           (.865,.014),(.868,.006),(.878,.007),(.882,0)],segs=11,c=(0,-.19),bone='head'))


def arms(m):
    bone='arm.L'
    # 黄铜圈和里面的暗窝是身体的一部分，胳膊只带走中间的球
    armor(m,'collar.L',[np.vstack([drum((.143,.002,.605),(.19,.002,.605),.131,.131,16),drum((.197,.002,.605),(.1975,.002,.605),.125,.1,16)])],'head',BRASS,drumlike=True)
    armor(m,'socket.L',[drum((.17,.002,.605),(.214,.002,.605),.111,.104,12)],'head',LINE,ends=(False,True),ink=.001)
    joint=Clay(k=0)
    joint.ell((.247,.012,.602),(.066,.08,.082),bone=bone)
    m.add(joint.build('joint.L',Skin('#3c5162'),tris=64,voxel=.012,sym=False,face=False),both=True)
    armor(m,'pad.L',[stack([(.27,.018,.747,.042,.066),(.283,.018,.72,.076,.103),(.294,.016,.65,.092,.122),
                            (.29,.016,.572,.088,.114),(.28,.016,.532,.066,.09)])],bone,ends=(True,True),
          extra=[cracks([(.335,-.09,.705),(.327,-.11,.675),(.34,-.11,.65)],[(.23,-.10,.602),(.31,-.105,.593),(.37,-.07,.606)]),
                 cracks([(.23,.12,.61),(.31,.13,.6),(.37,.1,.612)],d=(0,1,0),depth=.06)])
    armor(m,'upper.L',[stack([(.289,.018,.57,.062,.064),(.299,.018,.5,.066,.068),(.308,.02,.425,.06,.062)],10)],bone,
          extra=[cracks([(.24,-.04,.49),(.3,-.05,.484),(.36,-.03,.492)])],drumlike=True)
    armor(m,'elbow.L',[stack([(.305,.019,.4595,.056,.058),(.305,.019,.458,.0715,.0735),(.322,.02,.408,.0715,.0735)],10)],bone,BRASS,drumlike=True)
    armor(m,'fore.L',[stack([(.32,.02,.436,.062,.064),(.34,.02,.412,.102,.102),(.364,.018,.33,.113,.112),(.37,.015,.258,.117,.116)],10)],bone,
          extra=[cracks([(.372,-.1,.40),(.384,-.1,.365),(.371,-.1,.345),(.382,-.1,.30)],[(.289,-.06,.33),(.301,-.08,.31),(.298,-.08,.285)]),
                 cracks([(.366,.12,.43),(.36,.13,.38),(.372,.13,.335),(.366,.13,.28)],d=(0,1,0),depth=.06)],drumlike=True)
    armor(m,'cuff.L',[stack([(.37,.015,.27,.113,.113),(.371,.014,.257,.128,.126),(.371,.014,.222,.128,.126),(.37,.014,.208,.112,.111)],10)],bone,
          ends=(False,True),extra=[band_layer(LINE,Z,[(.261,.272)])],drumlike=True)
    six=[(-.03,-.056),(.03,-.056),(.044,-.012),(.03,.058),(-.03,.058),(-.044,-.012)]
    d=np.array([.66,-.75,.12])
    c=np.array([.35,.02,.437])+d*.09
    armor(m,'guard.L',[slab(c,d,six,.045,.023)],bone,ends=(True,True))
    screw(m,'key.L',c+unit(d)*.021,d,.0225,bone)
    screw(m,'lock.L',(.264,-.091,.572),(-.2,-1,-.12),.0165,bone)
    # 拳头：一整块手掌，四根手指并排卷在前面，拇指横压在上
    armor(m,'fist.L',[stack([(.36,.008,.25,.072,.07),(.362,0,.205,.091,.082),(.362,-.003,.132,.087,.082),(.362,-.001,.094,.062,.062)])],bone,ends=(False,True))
    curl=[(-.035,.196),(-.078,.194),(-.107,.17),(-.108,.13),(-.086,.1),(-.035,.09)]
    digits=[]
    for i in range(4):
        x=.307+.0368*i
        lift=(.004,-.004,-.004,.006)[i]
        digits.append(np.array([[(x+u*.0172*(1,1.,.95,.86,.7,.7)[j],y,z+lift) for j,(y,z) in enumerate(curl)] for u in (-1,1)]))
    armor(m,'digits.L',digits,bone,ends=(True,True),ink=.0026)
    armor(m,'thumb.L',[drum((.268,-.02,.222),(.277,-.076,.206),.029,.031,8),
                       drum((.273,-.07,.213),(.318,-.106,.178),.0305,.022,8)],bone,ends=(True,True),ink=.0022)


def legs(m):
    bone='leg.L'
    armor(m,'thigh.L',[stack([(.112,.006,.31,.056,.066),(.13,.006,.26,.08,.086),(.155,.006,.2,.078,.082),(.163,.006,.172,.058,.062)],10)],bone,
          extra=[cracks([(.09,-.08,.275),(.125,-.09,.262),(.2,-.06,.27)])])
    armor(m,'knee.L',[stack([(.16,.006,.1865,.055,.058),(.16,.006,.185,.0745,.0775),(.17,.006,.14,.0745,.0765)],10)],bone,BRASS,drumlike=True)
    armor(m,'boot.L',[stack([(.176,.004,0,.1,.1),(.176,.004,.03,.103,.104),(.174,.006,.14,.086,.088),(.173,.006,.157,.064,.066)],10)],bone,
          ends=(True,False),extra=[cracks([(.1,-.08,.112),(.17,-.09,.106),(.25,-.04,.114)]),
                 cracks([(.174,.1,.15),(.17,.11,.09),(.176,.11,.04)],[(.09,.06,.112),(.17,.1,.104),(.25,.06,.112)],d=(0,1,0),depth=.06)],drumlike=True)
    armor(m,'toe.L',[stack([(.18,-.075,0,.089,.092),(.18,-.076,.036,.096,.098),(.18,-.067,.073,.076,.08),(.18,-.053,.093,.042,.05)],10)],bone,
          ends=(True,True),extra=[cracks([(.212,-.19,.03),(.205,-.13,.075),(.195,-.05,.1)],[(.09,-.1,.026),(.14,-.18,.024),(.18,-.19,.024),(.22,-.18,.024),(.27,-.1,.026)],w=.0042,depth=.12)],drumlike=True)
    six=[(-.026,-.045),(.026,-.045),(.041,-.012),(.036,.034),(.02,.046),(-.02,.046),(-.036,.034),(-.041,-.012)]
    armor(m,'plate.L',[slab((.152,-.072,.187),(.08,-1,.06),six,.03,.022,.78)],bone,ends=(False,True),ink=.005)
    screw(m,'hub.L',(.263,-.03,.07),(1,-.35,0),.0215,bone)


def march(cw):
    # 抬手的幅度收三成，肩甲不会把肩窝整个翻出来
    if cw.name!='idle':
        # 铁身子不压扁拉长，也省下动作通道
        for k in ('body','leg.L','leg.R'):
            for rec in cw._data.get(k,{}).values():
                rec['s']=(1.,1.,1.)
    if cw.name in ('cast','happy'):
        for k in ('arm.L','arm.R'):
            for rec in cw._data.get(k,{}).values():
                w,x,y,z=rec['q']
                half=np.arccos(np.clip(abs(w),0,1))
                if half>1e-4:
                    g=np.sin(half*.7)/np.sin(half)*(1 if w>=0 else -1)
                    rec['q']=(np.cos(half*.7),x*g,y*g,z*g)
    # 先逐脚踩实，再用蒙皮后的最低点消除动作抽帧留下的接地误差
    if cw.name in ('walk','run','attack','happy','idle','hit','cast'):
        import bpy
        from kit.motion import _plant
        from kit.anim import _apply_frame_pose_live, _eval_mesh_min_z
        _plant(cw)
        dg=bpy.context.evaluated_depsgraph_get()
        cw._exact_bones.add('root')
        for f in range(1,cw.span+2):
            _apply_frame_pose_live(cw.info,cw,f)
            dz=.00045-_eval_mesh_min_z(cw.info,dg)
            if dz>0:
                root=cw._slot('root',f)
                root['l']=tuple(np.asarray(root['l'])+cw.info.local_vec('root',(0,0,dz)))
        if cw.name in ('walk','run','idle'):
            start=cw._slot('root',1)
            end=cw._slot('root',cw.span+1)
            end['l']=start['l']
    if cw.name in ('walk','run','attack','happy'):
        cw._exact_bones.update(('leg.L','leg.R','root'))


def build():
    m=Mon('towerbell',gait='stomp',plant=False,arms_wide=True,attack_style='swipe',punch=True,
          heaviness=1.41,energy=.78,habit='look',faint_dir='back')
    m.bone('body',None,(0,0,.258),(0,0,.422))
    m.bone('head','body',(0,-.105,.446),(0,-.164,.939))
    m.bone('arm.L','head',(.237,0,.606),(.333,-.04,.213),both=True)
    m.bone('leg.L',None,(.12,0,.264),(.173,-.021,.012),both=True)
    c=Clay(k=.015)
    c.bean([(.403,0,0),(.428,.178,.161),(.495,.222,.197),(.638,.224,.197),
            (.747,.186,.152),(.792,0,0)],bone='head')
    mask=[(0,.522),(.093,.527),(.146,.562),(.148,.65),(.122,.694),(.064,.708),(0,.71)]
    dots=np.array([(.118,.70),(.105,.545)])
    def rivets(ctx,cur):
        # 背板四颗铆钉
        x,y,z=ctx.pos.T
        d=np.min([np.hypot(abs(x)-a,z-b) for a,b in dots],axis=0)
        d=np.where(y>.02,d,9)
        return np.where((d<.0125)[:,None],np.where((d<.0085)[:,None],rgb('#8197a6'),rgb(LINE)),cur)
    plates=[cracks([(0,-.2,.513),(.08,-.2,.513),(.118,-.19,.505),(.108,-.19,.47),(.1,-.17,.437)],[(.118,-.19,.505),(.16,-.16,.525),(.2,-.1,.53)],
                   [(.128,-.16,.71),(.15,-.13,.735),(.16,-.1,.752)],[(.1,-.17,.437),(.14,-.16,.462),(.18,-.12,.468)],w=.0046,depth=.09,both=True),
            cracks([(.17,.09,.73),(.158,.14,.66),(.1,.18,.612),(.118,.17,.52),(.112,.15,.43)],[(0,.13,.722),(.08,.13,.728),(.15,.08,.752)],
                   [(0,.19,.60),(.06,.19,.603),(.1,.18,.612)],w=.0046,d=(0,1,0),depth=.09,both=True)]
    sk=Skin(STEEL,metal_sheen(lo=DARK,rim=SHINE),*plates,rivets,
        patch(BLUE,shape='front',c=(0,0,0),poly=smooth_poly(mask,sym=True),
              edge_col=LINE,edge_w=.009,depth=-.06))
    head=m.add(c.build('head',sk,tris=520,face=False))
    face(m,head,style='bead',size=(.046,.066),at=(0,-.193,.625),gap=.079,iris='#7899ad',
        pupil='#405e70',rim='#365064',mouth=None,cheek=None,skin_col=BLUE,blink=False)
    for p in face_lids(m,head,(0,-.193,.625),size=(.062,.088),gap=.079,skin_col=BLUE,line_col=LINE):
        m.add(p)
    m.add(face_draw(head,(0,-.199,.574),[('oval',(0,0,.026,.026),LINE),
        ('oval',(0,0,.021,.021),'#963e3d'),('oval',(.002,-.006,.016,.012),'#fa8573')]))
    # 眉板上宽下窄，贴着头接到钟楼底下
    brow=[(-.05,.687),(.05,.687),(.069,.712),(.08,.766),(-.08,.766),(-.069,.712)]
    armor(m,'brow',[np.array([[(x*k,-.186+.62*(z-.687)*(1 if z>.7 else .4)-o,z if k==1 else (z-.728)*.8+.728)
                     for x,z in brow] for k,o in [(1,-.03),(1,.004),(.82,.019)]])],'head',both=False,ends=(True,True))
    screw(m,'stud.L',(.15,-.128,.462),(.62,-.78,-.1),.021,'head')
    tower(m)
    # 腰：一截黄铜，正面圆角的蓝屏画在上面；上沿收进躯干里，接口是一条干净的圈
    def back_plate(ctx,cur):
        # 腰后面是一块铁板，两侧才露黄铜
        x,y,z=ctx.pos.T
        d=abs(x)-.098-.35*(.44-z)
        cur=np.where(((y>.02)&(d<.004))[:,None],rgb(LINE),cur)
        return np.where(((y>.02)&(d<-.004))[:,None],rgb('#93a7b5'),cur)
    screen=[(0,.332),(.085,.334),(.116,.352),(.124,.386),(.112,.418),(.075,.432),(0,.434)]
    m.add(lathe_part('waist',Skin(BRASS,metal_sheen(hi='#ffe08a',lo=RUST),
          patch(BLUE,shape='front',c=(0,0,0),poly=smooth_poly(screen,sym=True),edge_col=LINE,edge_w=.009,depth=-.03),
          back_plate,
          strokes('#f4fcff',[[(-.085,-.16,.408),(-.05,-.17,.418),(-.005,-.17,.42)]],w=.006,both=False)),
          [(.32,.15),(.345,.172),(.425,.175),(.442,.15)],segs=18,sy=.93,bone='body'))
    armor(m,'hips',[stack([(0,.002,.207,.066,.068),(0,.002,.24,.122,.114),(0,.002,.295,.16,.142),(0,.002,.33,.164,.15),(0,.002,.341,.15,.136)],10,0)],'body',both=False,
          extra=[cracks([(.066,-.15,.338),(.062,-.15,.28),(.045,-.12,.215)],w=.0046,depth=.1,both=True)],ends=(True,False),drumlike=True)
    arms(m)
    legs(m)
    # 五官贴片边缘埋进皮下，侧后方不会看见贴片的背面
    for part in m.parts:
        if part.name in ('eye.L','eye.R','mouth'):
            edge=np.max(abs(part.img_uv-.5),axis=1)>.49
            part.v[edge]-=.005*part.n[edge]
    return tex_dense(clip_tweak(m,march),{'tower':.8,'bell':.72,'joint*':.4,'socket*':.4})
