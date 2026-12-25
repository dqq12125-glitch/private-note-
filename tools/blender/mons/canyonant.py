# 峡谷蚁 / 蚁城堡共用：折角触须、四条短腿、带一颗偏牙的笑脸。量原画：头宽 0.44、头高 0.45–0.83，胸宽 0.42，胫宽 0.12，触须尖 1.0
# 四面图：正面总宽 0.70，侧面 0.85，后背 0.48；关节都有一圈深棕的垫圈
from kit import *
from mons.cactuskid import steps
from mons._mon55 import story_eye, wrap_patch, warm, lift, wedges, gasket, plates_tube, on_ell, ringed
from kit.parts import _tube_mesh, _wrap_part

INK, BROWN, PEACH = '#411d1b', '#6a4438', '#fab48a'
HOT = '#ffa874'


def oval(name,c,r,skin,bone,n=10,h=5):
    x,y,z=c
    a,b,d=r
    return lathe_part(name,skin,[(z+d*np.sin(t),a*np.cos(t)) for t in np.linspace(-np.pi/2,np.pi/2,h+1)],
                      c=(x,y),sy=b/a,segs=n,bone=bone)


def rod(name,path,r,skin,bone,n=7,k=6,bins=16):
    return strip_decal(_wrap_part(name,*_tube_mesh(path,r,segs=n,samples=k,round_cap=0),skin,bone=bone),bins=bins)


def antenna(m,big):
    """杆往上、槌往外（只往前偏 15 度），槌上两三道细环，没有浅色的尖"""
    root,top=((.074,-.352,.708),(.118,-.300,.930)) if big else ((.088,-.322,.768),(.130,-.296,.912))
    L=.185 if big else .155
    az=np.radians(15)
    el=np.radians(-34 if big else 17)
    end=np.array(top)+L*np.array((np.cos(el)*np.cos(az),-np.cos(el)*np.sin(az),np.sin(el)))
    m.bone('ear.L','head',root,top,both=True)
    a=np.array(root); b=np.array(top)
    if big:                                              # 杆分两节：下粗上细，中间一个台阶
        k=a+(b-a)*.44
        m.add(rod('feel.L',[a-(b-a)*.10,k],[.017,.024],Skin(BROWN,ring_layer(INK,[(.90,1)])),'ear.L',6,2),both=True)
        m.add(rod('feelb.L',[k-(b-a)*.05,b],[.015,.018],Skin(BROWN),'ear.L',6,2),both=True)
    else:
        m.add(rod('feel.L',[a-(b-a)*.26,(a+b)/2+(.006,0,-.004),b],[.013,.017,.019],Skin(BROWN),'ear.L',6,3),both=True)
    q=end-b
    path=[b-q*.10,b+q*.12,b+q*.45,b+q*.80,b+q*.95,end]
    rings=[(.32,.345),(.53,.555),(.74,.765)] if big else [(.37,.395),(.66,.685)]
    m.add(ringed('tip.L',path,[.012,.021,.026,.029,.022,.006] if big else [.013,.021,.027,.030,.023,.006],'ear.L',
                 BROWN,'#2a0f0e',rings,ends='#76503f'),both=True)


def ant_face(m,big,color,deep):
    y=-.243 if big else -.205
    z=.591 if big else .636
    r=.196 if big else .214
    m.bone('head','body',(0,y+.059,.47),(0,y,z+.16))
    clay=Clay(k=.031)
    clay.ell((0,y,z),(r,.185,.173 if big else .198),name='head',bone='head')
    clay.ell((0,y-.093,.521 if big else .548),(r-(.015 if big else .003),.136,.104),name='jaw',bone='head')
    prims=[clay.prim_id(k) for k in ('head','jaw')]
    if big:                                              # 眉骨是额头上鼓出来的一道，不是另外贴的
        for s in (-1,1):
            clay.tube([(.036*s,-.412,.660),(.068*s,-.402,.688),(.108*s,-.368,.706),(.142*s,-.318,.700)],
                      r=[.010,.015,.014,.010],bone='head',name='brow'+str(s),k=.034)
            prims.append(clay.prim_id('brow'+str(s)))
        U=[(0,.38),(42,.40),(70,.44),(80,.485),(78,.525),(66,.548),(46,.570),(24,.600),(0,.610)]
    else:                                                # 原画的桃色脸：眼睛上面两个圆头、眼睛旁边收一下、腮再鼓出来
        U=[(0,.40),(46,.41),(74,.45),(82,.495),(79,.540),(70,.572),(64,.592),(66,.640),(64,.690),(52,.733),(36,.742),(20,.720),(9,.697),(0,.690)]
    layers=[gradient(deep,axis=(0,0,-1),lo=-.66,hi=-.46,alpha=.8)]
    if big:
        layers+=[wedges(BROWN,[[(0,-.30,.775,.030),(0,-.38,.730,.022),(0,-.43,.662,.001)]]
                        +[[(.066*s,-.28,.768,.016),(.056*s,-.36,.735,.013),(.044*s,-.412,.690,.001)] for s in (-1,1)]
                        +[[(.176*s,-.16,.640,.020),(.186*s,-.235,.600,.013),(.182*s,-.300,.572,.001)] for s in (-1,1)])]
    layers+=[wrap_patch(PEACH,prims,y,U,edge=None if big else INK,edge_w=.0065),
             warm(PEACH,'#dc8f6b',HOT,nz=-.46,soft=.22)]
    if big:                                              # 眉骨下沿的墨线：里头低、带个小钩，往外收尖；眉骨上一道亮
        def on(pts):
            return [(*clay.surface((x,-.30,zz),(0,-1,0))[0],w) for x,zz,w in pts]
        for s in (-1,1):
            layers+=[wedges(INK,[on([(.030*s,.684,.001),(.023*s,.668,.0052),(.030*s,.655,.0066),(.052*s,.666,.0066),(.080*s,.687,.0056),(.114*s,.693,.0008)])],soft=.002),
                     wedges('#d9566a',[on([(.046*s,.682,.003),(.066*s,.699,.0070),(.092*s,.711,.001)])],soft=.003)]
    head=m.add(clay.build('head',Skin(color,*layers),tris=760 if big else 900,face=False))
    face(m,head,style='bead',at=(0,y-.18,.622 if big else .640),gap=.090 if big else .106,
         size=(.086,.108) if big else (.086,.104),iris=BROWN,pupil=INK,rim=INK,
         cheek=None,mouth=None,skin_col=color if big else PEACH)
    # 原画的眼睛是竖着的整个椭圆：黑眼珠占大半，底下一弯棕色，白边在外侧和下面；凶是靠上面那道眉骨，不是把眼睛切掉一半
    eyes_paint(m,story_eye,iris='#4b2a22',hi='#96614b',pupil='#2a1312',rim=INK,r=(.60,.74) if big else (.63,.76),eye=(.82,.90),
               inner=.13,up=.03 if big else .015,big=(.19,.20),rim_w=.075)
    dz=.514 if big else .528
    m.add(face_draw(head,(0,y-.23,dz),[
        ('fill',[(.047,-.007),(.094,.013),(.083,-.044),(.073,-.049)],INK),
        ('fill',[(.056,-.010),(.086,.002),(.077,-.037)],'#8a5a48'),
        ('line',[(-.087,.014),(-.067,-.002),(-.032,-.01),(.02,-.011),(.069,0),(.091,.019)],.0075,INK),
        ('line',[(.078,.021),(.094,.020),(.104,.011)],.007,INK),
        ('line',[(-.097,.008),(-.088,.016)],.006,INK)]))
    lift(m,('eye',),.0030)
    # 眼贴边缘收进头部，斜后方看不到贴片的背面
    for p in m.parts:
        if p.name.startswith('eye.'):
            dist=np.linalg.norm(2*p.img_uv-1,axis=1)
            p.v=p.v-p.n*(.0060*np.clip((dist-.78)/.22,0,1))[:,None]
    antenna(m,big)


def leg_at(j,big):
    return (.170,-.092) if j=='fl' else (.202,.240) if big else (.186,.196)


def limbs(m,big,color,deep):
    R,H=(.065,.086) if big else (.067,.084)
    for j in ('fl','bl'):
        b='leg.'+j
        x,y=leg_at(j,big)
        m.bone(b,None,(x-.012,y,.189),(x,y,0),both=True)
        # 膝甲、趾尖用贴色，腿肚的节线绕过背面
        sk=Skin(color,gradient(deep,axis=(0,0,-1),lo=-.22,hi=-.06,alpha=.8),
                band_layer(INK,(0,0,1),[(.103,.110)]),
                patch(BROWN,c=(x+.012,y-R*1.02,.108),r=(.038,.040,.031),edge_col=INK,edge_w=.005),
                patch(BROWN,c=(x,y-R*1.15,.012),r=(.047,.045,.032),edge_col=INK,edge_w=.005))
        p=lathe_part(b,sk,[(.001,0),(.004,R*.88),(.034,R),(.098,R*1.01),(.137,H*.95),(.197,H),(.252,H*.80),(.296,0)],
                     segs=10,c=(x,y),sy=1.09,bone=b)
        p.v[:,0]-=.040*np.clip((p.v[:,2]-.194)/.105,0,1)
        p.v[:,1]-=.024*np.maximum(0,1-p.v[:,2]/.065)
        m.add(p,both=True)
    b='arm.L'
    e=.036 if big else 0                                 # 蚁城堡的胳膊更粗、更靠外
    m.bone(b,'body',(.18,-.108,.457),(.280+e,-.180,.212),both=True)
    lay=[gradient(deep,axis=(0,0,-1),lo=-.47,hi=-.30,alpha=.75)]
    pad=((.222,-.112,.470),(.054,.062,.048))
    if big:
        tube=_tube_mesh([(.198,-.092,.462),(.242,-.106,.428),(.284,-.124,.372),(.300,-.134,.330)],[.060,.076,.070,.052],segs=10,samples=6,round_cap=0)
        bare=_wrap_part('upper.L',*tube,None,bone=b)
        def band(c0):                                    # 从外侧绕到前面，越来越细
            return [(*surface_at(bare,c0,(np.sin(t),-np.cos(t),.30*np.sin(t)))[0],w) for t,w in [(2.2,.001),(1.6,.015),(1.1,.014),(.6,.008),(.05,.001)]]
        m.add(_wrap_part('upper.L',*tube,Skin(color,*lay,wedges(BROWN,[band((.240,-.105,.430)),band((.275,-.120,.385))])),bone=b),both=True)
    else:
        m.add(oval('pad.L',*pad,Skin(color,gradient(deep,axis=(0,0,-1),lo=-.47,hi=-.42,alpha=.8)),b,9,5),both=True)
        m.add(_wrap_part('upper.L',*_tube_mesh([(.198,-.092,.452),(.238,-.112,.412),(.264,-.128,.366),(.274,-.136,.330)],
              [.044,.055,.053,.042],segs=9,samples=6,round_cap=0),Skin(color,*lay,gasket([pad],BROWN,INK,w=0,line=.006)),bone=b),both=True)
    c=(.283+e,-.160,.281)
    k=(.080,.082,.114) if big else (.069,.074,.112)
    up=unit((-.10,.18,1.))
    def elbow(ctx,col):                                  # 肘上的深棕垫圈：前臂最上面那一截，露在上臂外面一圈
        d=k[2]*.60-(ctx.pos-np.array(c))@up
        col=mix(col,INK,aa_mask(d-.0045,.0025)[:,None])
        return mix(col,BROWN,aa_mask(d,.0025)[:,None])
    stripe=[]
    if big:
        for dz,q in ((.034,.9),(-.022,1.)):
            stripe.append([(c[0]+k[0]*np.sin(a),c[1]-k[1]*np.cos(a),c[2]+dz-.010*np.cos(a*1.5)+.012*np.sin(a),w*q) for a,w in
                           [(2.3,.001),(1.7,.015),(1.05,.014),(.4,.008),(-.15,.001)]])
    fore=oval('fore.L',c,k,Skin(color,gradient(deep,axis=(0,0,-1),lo=-.29,hi=-.19,alpha=.8),*([wedges(BROWN,stripe)] if big else []),elbow),b,11,7)
    fore.v[:,1]+=.30*(fore.v[:,2]-c[2])
    m.add(fore,both=True)
    for j in range(3):                                   # 爪子根部埋进前臂，圆滑地长出来
        xx=c[0]+(-.046,-.004,.036)[j]
        dz=.030 if j==0 else .010*(j-1)
        q=k[1]-.070
        m.add(rod(f'claw{j}.L',[(xx,-.190-q*.5,.226+dz),(xx-.003,-.224-q,.202+dz),(xx-.010,-.242-q,.176+dz),(xx-.022,-.246-q,.156+dz)],
                  [.018,.024,.021,.006],Skin(BROWN,root(INK,end=.30,soft=.01)),b,7,5),both=True)


def colony(mid,big):
    m=Mon(mid,gait='quad',energy=.81 if big else .93,heaviness=1.31 if big else 1.04,
          habit='ear_flick',ear_soft=.46,attack_style='lunge',arms_wide=True,tail_wag=.51)
    m.bone('body',None,(0,.171,.313),(0,-.129,.365))
    color,deep=('#b8303f','#8a2030') if big else ('#cf4021','#a2301a')
    ant_face(m,big,color,deep)
    C=(0,-.040,.347); R=(.250,.260,.246) if big else (.216,.250,.246)
    A=np.radians(56 if big else 54)
    def bib(ctx,col):
        x,y,z=ctx.pos.T
        a=np.arctan2(x,-(y-C[1]))
        edge=(np.abs(a)-A)*.21-.030*np.clip((z-.36)/.08,0,1)*0
        h=.335+.013*np.cos(6*a)-.020*np.clip(np.abs(a)-.62,0,1)
        cream=aa_mask(edge,.003)[:,None]; rim=aa_mask(edge-.0045,.003)[:,None]
        t=aa_mask(abs(z-h)-.0045,.002)[:,None]
        sh=aa_mask(.408+1.5*x*x-z,.004)[:,None]                       # 下巴投在胸口的一道影子
        c=rgb(PEACH)*(1-sh)+rgb('#d98f6d')*sh
        c=c*(1-t)+rgb(INK)*t
        col=col*(1-rim)+rgb(INK)*rim
        return col*(1-cream)+c*cream
    hips=[((s*(leg_at(j,big)[0]-.006),leg_at(j,big)[1],.198),(.080,.088,.092)) for j in ('fl','bl') for s in (-1,1)]
    sho=[((s*(.212 if big else .218),-.100,.455 if big else .466),(.068,.076,.074) if big else (.056,.064,.054)) for s in (-1,1)]
    lay=[gradient(deep,axis=(0,0,-1),lo=-.40,hi=-.15,alpha=.8),bib,warm(PEACH,'#d98f6d',HOT,nz=-.5,soft=.24)]
    if big:                                              # 脖子边和肋下的条纹，尖尖地伸进奶白的胸口
        lay.append(wedges(BROWN,[on_ell(C,R,q) for s in (-1,1) for q in
                          ([(90*s,.545,.030),(73*s,.500,.027),(54*s,.446,.018),(33*s,.398,.001)],
                           [(104*s,.350,.024),(78*s,.318,.021),(56*s,.284,.012),(38*s,.262,.001)])]))
    lay.append(gasket(hips+sho,BROWN,INK))
    m.add(oval('body',C,R,Skin(color,*lay),'body',18,11)).dense=1.3
    limbs(m,big,color,deep)
    def recoil(cw):
        if big and cw.name=='hit':
            for f in range(1,cw.span+2):
                a=np.interp((f-1)/cw.span,[0,.12,.23,.61,1],[0,.09,.21,.09,0])
                cw.set(f,'tail1',rot=[((1,0,0),a)])
    return clip_tweak(clip_tweak(m,recoil),steps),color,deep


def build():
    m,color,deep=colony('canyonant',False)
    # 肚子底下的桃色，从最后一片甲和后腿中间露出来
    m.add(oval('abdomen',(0,.205,.288),(.186,.226,.180),Skin('#f9b58a',warm('#f9b58a','#d98f6d',HOT,nz=-.3,soft=.25)),'body',14,7))
    # 三片背甲：从脖子后面 0.70 高开始往后往下弯，一片压一片，越来越小，收成一个尖
    rings=[(.02,.130,.110),(.09,.186,.158),(.17,.224,.192),(.25,.243,.210),(.33,.250,.215),(.405,.243,.200),(.410,.219,.176),(.465,.239,.196),(.53,.249,.206),(.60,.250,.204),(.665,.243,.193),
           (.715,.226,.174),(.720,.200,.150),(.775,.211,.161),(.835,.205,.153),(.89,.178,.132),(.945,.126,.094),(1,0,0)]
    box=[]
    def paint(ctx,col):
        t=box[0](ctx.pos)
        q=np.zeros(len(t))
        for a,b in ((0,.4075),(.4075,.7175),(.7175,1.)):
            k=(t>=a)&(t<b); q[k]=(t[k]-a)/(b-a)
        lay=lambda c,d,s=.01:mix(col,c,np.clip(.5-d/(2*s),0,1)[:,None])
        col=lay('#e8623c',np.abs(q-.17)-.07,.05)                       # 每片前面一道亮、后沿一道暗
        col=lay(deep,.74-q,.05)
        for a in (.4075,.7175):
            col=lay(INK,np.abs(t-a+.0075)-.0050,.0025)
        return col
    p,par=plates_tube('plates',[(-.09,.522),(.105,.512),(.252,.434),(.346,.326),(.388,.226),(.388,.122)],rings,22,Skin(color,paint),'body')
    box.append(par)
    m.add(p)
    return m
