# 灯塔蟹。头压低让出壳顶的灯塔，盖沿是一圈圆管，六簇火从铁圈里冒出来，灯室是空的、里面真有一颗灯球。
from kit import *
from mons.lampshell import carapace, cheeks, coat, paddle, posts, ORANGE, CREAM, INK
from mons._mon54 import Fire, rings_part, taper, tri_wave, unroll

IRON, LIGHT, STEEL, GOLD = '#5f595a', '#c2a98c', '#8b8688', '#ffcf4d'
C,R = np.array([0,.083,.434]),np.array([.358,.405,.309])
BELLY,BR = np.array([0,.012,.288]),np.array([.302,.415,.25])


def trim(ctx,col):
    # 盖沿：深铁色圆管，上面一道亮边；脖子两边和身子两侧各一块带铆钉的黄卡扣，正后方没有
    s = ctx.uv[:,0]                                   # 沿盖沿离正前方多远
    col = mix(col,'#8e8988',smoothstep(.45,.85,ctx.nrm[:,2])[:,None]*.75)
    for mid in (.365,.665):
        d = abs(s-mid)-.034
        col = mix(col,INK,aa_mask(d-.008,.003)[:,None])
        col = mix(col,mix('#d0973b','#ffd84f',smoothstep(-.2,.5,ctx.nrm[:,2])[:,None]),aa_mask(d,.003)[:,None])
        rho = np.hypot(s-mid,(ctx.nrm[:,2]-.3)*.032)
        col = mix(col,INK,(aa_mask(rho-.0105,.003)*(ctx.nrm[:,2]>-.3))[:,None])
    return col


def armor(ctx,col):
    # 浅色肚子一直铺到黄箍，后半截是铁皮；肚子上三道折线
    x,y,z = ctx.pos.T
    def layer(color,dist):
        col[:] = mix(col,color,aa_mask(dist,.004)[:,None])
    layer(CREAM,np.maximum(y-.05,z-.36+.18*np.clip(y+.25,0,1)))
    for h in (.115,.175,.235):
        layer('#c08d6b',np.maximum(np.maximum(y-.03,abs(z-h-x*x*.9)-.0035),-y-.36))
    layer(IRON,.05-y)
    for q in (.21,.33):
        layer('#3f3331',np.maximum(abs(y-q)-.003,z-.34))
    layer(INK,abs(y-.076)-.043)
    layer('#ffc83f',abs(y-.076)-.036)
    layer('#d99a35',np.maximum(abs(y-.106)-.006,z-.5))
    return col


def spine(pts):
    D = catmull(np.array(pts,float),61)
    T = np.gradient(D[:,:3],axis=0)
    return D,T/np.linalg.norm(T,axis=1)[:,None]


def ringrow(c,t,r,segs):
    a = 2*np.pi*np.arange(segs)/segs
    s = unit(np.cross(t,(0,1.,0)))
    d = np.cross(s,t)
    return c+r*(np.cos(a)[:,None]*s+np.sin(a)[:,None]*d)


def cuff(m,pts,bone):
    # 护腕：比腿粗一圈的铁筒，上下边立起来，中间一道黄，四角铆钉
    D,T = spine(pts)
    z = D[:,2]
    ks = [int(np.argmin(abs(z-h))) for h in (.176,.176,.118,.06,.06)]
    rows = [ringrow(D[k,:3],T[k],w,10) for k,w in zip(ks,(.066,.0845,.0845,.081,.062))]
    A,B = D[ks[0],:3],D[ks[-1],:3]
    ax = unit(A-B)
    side = unit(np.cross(ax,(0,1.,0)))
    fwd = np.cross(side,ax)
    L = np.linalg.norm(A-B)
    def paint(ctx,col):
        q = ctx.pos-B
        h = (q@ax)/L
        g = np.arctan2(q@side,q@fwd)
        col = mix(col,'#a88a6c',(aa_mask(abs(np.cos(g*1.5+.5))-.30,.05)*.8)[:,None])
        for e in (.03,.97):
            col = mix(col,'#4a4445',aa_mask(abs(h-e)-.055,.01)[:,None])
        col = mix(col,INK,aa_mask(abs(h-.5)-.105,.012)[:,None])
        col = mix(col,GOLD,aa_mask(abs(h-.5)-.072,.012)[:,None])
        for e in (.2,.8):
            d = np.hypot(((g*6/np.pi)%1-.5)*np.pi/6*.08,(h-e)*L)
            col = mix(col,INK,aa_mask(d-.0095,.002)[:,None])
            col = mix(col,LIGHT,aa_mask(d-.0055,.002)[:,None])
        return col
    p = rings_part('cuff.L',rows,Skin(IRON,paint),bone=bone)      # 上下边倒圆：留硬棱的话描边会在四角断成小黑刺
    m.add(p,both=True)


def guard(m,at,r,bone):
    # 肩甲：扣在腿根上的半球，下沿卷一道边，前上方一点高光
    at,r = np.array(at),np.array(r)
    a = 2*np.pi*np.arange(12)/12
    tip = unit((.42,-.12,1.))                # 往外斜着扣
    s = unit(np.cross((0,1.,0),tip))
    d = np.cross(tip,s)
    rows = [at+(np.sin(g)*k*(np.cos(a)[:,None]*s+np.sin(a)[:,None]*d)+np.cos(g)*k*tip)*r
            for g,k in ((.6,1),(1.12,1),(1.5,1),(1.64,1.07),(1.9,1.03))]
    def paint(ctx,col):
        q = unit((ctx.pos-at)/r)
        h = q@tip
        col = mix(col,'#3f3738',aa_mask(abs(h+.03)-.03,.02)[:,None])
        return mix(col,'#dcae7f',aa_mask(np.linalg.norm(q-unit((.38,-.72,.75)),axis=1)-.2,.02)[:,None])
    m.add(rings_part('guard.L',rows,Skin(IRON,paint),lo=at+tip*r,ends='l',bone=bone),both=True)


def kerchief(m):
    # 颈巾：贴着胸口的一条厚布带，上半橙下半灰，有褶；两头收进盖沿底下
    g = np.linspace(-1.32,1.32,12)
    Zz = .272+.2*abs(g/1.32)**1.5
    k = np.sqrt(1-((Zz-BELLY[2])/BR[2])**2)
    P = np.stack([BR[0]*k*np.sin(g),BELLY[1]-BR[1]*k*np.cos(g),Zz],1)
    N = unit((P-BELLY)/BR**2)
    T = np.gradient(P,axis=0)
    W = unit(np.cross(N,T))
    W *= np.sign(W[:,2:3])
    b = np.radians([0,45,90,135,180,270])
    fold = 1+.1*np.cos(np.arange(12)*np.pi)
    rows = [p+w*(.038*g*np.cos(b))[:,None]+n*(.021*np.sin(b)*g+.004)[:,None] for p,w,n,g in zip(P,W,N,fold)]
    v = np.r_[np.tile(np.cos(b),len(g)),0,0]
    u = np.r_[np.repeat(g,len(b)),g[0],g[-1]]
    def paint(ctx,col):
        x,w = ctx.uv.T
        # 结两边一段是灰铁皮，再往外是橙布，布的上沿镶一条灰；两道顺着走的褶
        q = w+.12*np.sin(x*7)
        near = abs(x)-.27-.07*tri_wave(w*1.5)
        col = mix(col,'#8d868b',np.maximum(aa_mask(near,.02),aa_mask(.74-q,.05))[:,None])
        col = mix(col,'#5d4a48',aa_mask(np.maximum(abs(near)-.018,q-.5),.012)[:,None])
        dark = np.where(near[:,None]<0,rgb('#625c64'),rgb('#b9552a'))
        for h in (-.42,.12):
            col = mix(col,dark,aa_mask(abs(q-h)-.075,.05)[:,None]*.85)
        return mix(col,'#64302a',aa_mask(abs(q-.74)-.04,.04)[:,None])
    m.add(rings_part('kerchief',rows,Skin('#e8803c',paint),uv=np.stack([u,v],1)))
    for sg in (1,-1):
        flap=Puff([(-.016,-.023),(.024,-.018),(.04,.063),(.009,.145,1),(-.025,.085)],
                  at=(sg*.018,-.414,.256),dir=(sg*.29,.03,-1),thick=.034,rim=.007)
        m.add(flap.part('flap'+str(sg),Skin('#e57a39',flap.line('#853e27',[(0,0),(.008,.077)],.008)),
                        bone='body',tris=60))
    m.add(lathe_part('buckle',Skin('#a9abb0',band_layer('#7d7a80',(0,0,1),[(.258,.276)])),
                     [(.232,0),(.236,.036),(.266,.044),(.297,.039),(.301,0)],c=(0,-.424),segs=8))


def tower(m,at,lean):
    # 灯塔：铆钉灯座、四根立柱、空灯室里一颗发光的灯球、铁圈、橙色圆顶
    c,s = np.cos(lean),np.sin(lean)
    rot = np.array([(1,0,0),(0,c,s),(0,-s,c)])
    at = np.array(at,float)
    def add(part):
        part.v = part.v@rot.T+at
        m.add(part)
    def local(ctx):
        return ((ctx.pos-at)@rot).T
    def plinth(ctx,col):
        x,y,h = local(ctx)
        g = np.arctan2(y,x)
        col = mix('#6d686a','#9a9698',smoothstep(.02,.08,h)[:,None])
        col = mix(col,'#4a4244',aa_mask(abs(h-.074)-.003,.002)[:,None])
        d = np.hypot(((g*4/np.pi)%1-.5)*np.pi/4*.1,h-.034)
        col = mix(col,INK,aa_mask(d-.0125,.002)[:,None])
        return mix(col,'#c9c4c4',aa_mask(d-.007,.002)[:,None])
    def roof(ctx,col):
        x,y,h = local(ctx)
        col = mix('#c9511f','#ff9a45',smoothstep(.215,.27,h)[:,None])
        col = mix(col,'#ffc27a',aa_mask(np.hypot(x+.035,(h-.247)*1.3)-.016,.008)[:,None])
        col = mix(col,'#7f7a7c',aa_mask(h-.2185,.002)[:,None])
        col = mix(col,'#b9b4b4',aa_mask(abs(h-.208)-.0045,.002)[:,None])
        return mix(col,'#8b8688',aa_mask(.271-h,.002)[:,None])
    add(lathe_part('plinth',Skin(STEEL,plinth),[(-.035,0),(-.033,.117),(.0,.114),(.068,.1),(.080,.097),(.081,0)],segs=11,sharp=50))
    posts(add,.086,.07,.2,.0085,Skin('#5c5a5c'),.785+.4)
    seat = lathe_part('seat',Skin('#5c5a5c'),[(.075,0),(.078,.045),(.094,.034),(.095,0)],segs=8)
    add(seat)
    g = np.linspace(0,np.pi,7)
    ball = lathe_part('ball',Skin('#ffd98a',lambda ctx,col:mix(col,'#fffdf2',
                      smoothstep(.75,.25,abs(local(ctx)[2]-.146)/.046)[:,None]),shade=0),
                      [(.14-.049*np.cos(q),.049*np.sin(q)) for q in g],segs=8)
    ball.glow = 1.
    add(ball)
    add(lathe_part('roof',Skin('#db6528',roof),[(.19,0),(.192,.09),(.2,.1),(.216,.1),(.222,.086),(.246,.071),(.266,.04),
                   (.272,.016),(.283,.021),(.295,.017),(.301,0)],segs=11))


def build():
    m=Mon('lighthouse',gait='quad',heaviness=1.22,energy=.7,plant=True,attack_style='lunge')
    m.bone('body',None,(0,.04,.258),(0,-.221,.36))
    m.bone('head','body',(0,-.221,.375),(0,-.366,.632))
    m.bone('tail1','body',(0,.318,.21),(0,.635,.283))
    m.bone('crest','head',(0,-.405,.62),(0,-.405,.80))
    c=Clay(k=.047)
    c.ell(BELLY,BR,bone='body',name='belly')
    c.ell((0,-.366,.494),(.17,.168,.16),bone='head',name='head')
    c.ell((0,-.416,.426),(.17,.152,.1),bone='head',name='chin',k=.027)
    mask=[(0,.27),(48,.295),(80,.35),(89,.41),(76,.45),(40,.451),(19,.478),(0,.492)]
    skin=Skin(ORANGE,lambda ctx,col:np.where((ctx.prim==c.prim_id('belly'))[:,None],
              armor(ctx,col.copy()),col),
              cheeks(mask,-.386,1.05,.168,[c.prim_id('head'),c.prim_id('chin')]))
    body=m.add(c.build('body',skin,tris=760,face=False))
    face(m,body,style='bead',at=(0,-.531,.507),gap=.092,size=(.054,.072),tilt=15,iris='#aa512b',
         pupil=INK,rim=INK,mouth=None,cheek=None,skin_col=ORANGE)
    for part in m.parts:                              # 眼睛贴紧一点，侧面看贴片的边不会翘出脸外
        if part.name.startswith('eye.'):
            part.v -= .0012*part.n
    eyes_cut(m,iris='#b26434',pupil=INK,rim=INK,cut=.61,slope=.29,line=.25)
    lip = face_draw(body,(0,-.572,.432),[
        ('line',[(-.052,.008),(-.041,-.004),(-.023,-.003),(0,.006),(.03,-.005),(.047,-.003),(.053,.008)],.008,INK),
        ('line',[(-.024,.039),(-.019,.034)],.007,INK),('line',[(.024,.039),(.019,.034)],.007,INK)],offset=.0024)
    edge = abs(lip.v[:,0])                            # 贴片最外一列收进脸里，侧面看不翘边
    lip.v -= lip.n*(.0042*(edge>edge.max()-.004))[:,None]
    m.add(lip)
    fore=[(.204,-.20,.292,.082),(.224,-.226,.205,.079),(.223,-.26,.122,.072),(.22,-.276,.055,.069),(.219,-.28,.018,.056)]
    m.bone('leg.fl',None,fore[0][:3],fore[-1][:3],both=True)
    m.add(taper('leg.fl',[p[:3] for p in fore],[p[3] for p in fore],Skin(ORANGE,seam),body,'leg.fl',segs=9,rows=6,tipk=.2),both=True)
    cuff(m,fore,'leg.fl')
    guard(m,(.213,-.207,.266),(.108,.108,.09),'leg.fl')
    hind=[(.176,.232,.226,.083),(.205,.242,.15,.081),(.212,.254,.055,.072),(.212,.254,.018,.058)]
    m.bone('leg.bl',None,hind[0][:3],hind[-1][:3],both=True)
    m.add(taper('leg.bl',[p[:3] for p in hind],[p[3] for p in hind],Skin(ORANGE,strap),body,'leg.bl',segs=9,rows=5,tipk=.2),both=True)
    m.add(taper('tail',[(0,.28,.205),(0,.44,.183),(0,.55,.217),(0,.635,.292)],[.09,.068,.044,.012],
                Skin(ORANGE,tail_belly),body,'tail1',segs=8,rows=6))
    kerchief(m)
    carapace(m,C,R,lambda u:2.036-1.19*smoothstep(.17,.993,u),coat(C,R,True),Skin(IRON,trim),.032,steps=28,rows=6,segs=6,out=.1,under=Skin('#4d2419',shade=0))
    tower(m,(0,.136,.716),.13)
    fl=Fire((0,-.405,.622),[(0,0,.036,.034),(-.004,.03,.054,.045),(0,.065,.05,.04),(.014,.103,.032,.026),(.008,.14,.014,.012),(-.008,.175,0,0)],
            [([(.018,.035,-.004),(.05,.075,-.014),(.05,.115,-.012)],.026)],face=(.3,-1,0))
    m.add(fl.part('flame','crest',segs=8,rows=7,lsegs=5,lrows=3,outer='#ff7a35',core='#ffdc6a',top=.64,wide=.66))
    for i,(a,h,size,up) in enumerate([(-.42,.53,.96,(.12,.02,1)),(.36,.50,.96,(.12,.12,1)),(.84,.1,.84,(.55,.45,.8))]):
        q=np.array([np.sqrt(1-h*h)*np.cos(a),np.sqrt(1-h*h)*np.sin(a),h])
        p=C+R*q
        n=unit(q/R)
        socket(m,p,n,i)
        jet=Fire(p+n*.004,[(0,-.01,.026,.026),(-.003,.026,.047,.044),(.002,.062,.041,.036),(.016,.098,.024,.021),(.004,.13,.011,.01),(-.012,.165,0,0)],
                 [([(.014,.03,-.004),(.044,.066,-.012),(.043,.105,-.01)],.021)],up=up,face=(.76,-1,.06),size=size)
        m.add(jet.part('jet'+str(i)+'.L','body',segs=6,rows=5,lsegs=4,lrows=3,outer='#f0853a',mid='#ffb347',core='#ffec9c',
                       top=.56,wide=.6),both=True)
    for part in m.parts:
        if part.name.startswith(('leg.','tail')):
            face_normals_fix(part,.4)
    unroll(m)
    return tex_dense(paddle(m,True),{'tail':.63,'flap*':.67,'leg*':.75,'rim':.8,'guard*':.6,'cuff*':1.,'post*':.4,'seat':.4,
                                     'socket*':.45,'ball':.5,'jet*':.85,'flame':.95,'under':.12,'roof':.7,'plinth':.7,'kerchief':.8})


def seam(ctx,col):
    # 前腿外侧一道接缝，两边各两颗铆钉
    x,y,z = ctx.pos.T
    col = mix(col,'#8f3a22',aa_mask(np.maximum(abs(y+.225-(.2-z)*.25)-.0035,-(x-.2)),.002)[:,None])
    for h in (.205,.232):
        d = np.hypot(y+.20-(.2-z)*.25,z-h)
        col = mix(col,'#6e2c1c',(aa_mask(d-.008,.002)*(x>.2))[:,None])
    return col


def strap(ctx,col):
    # 后腿一圈铁箍，外侧一块带两颗铆钉的铁片
    x,y,z = ctx.pos.T
    h = z-.108-.18*(y-.244)
    col = mix(col,INK,aa_mask(abs(h)-.037,.003)[:,None])
    col = mix(col,IRON,aa_mask(abs(h)-.029,.003)[:,None])
    pad = np.maximum(abs(y-.244)-.042,-(x-.2))
    col = mix(col,'#b5a89c',aa_mask(np.maximum(pad,abs(h)-.029),.003)[:,None])
    for q in (-.013,.013):
        d = np.hypot(y-.244,h-q)
        col = mix(col,INK,(aa_mask(d-.0065,.002)*(x>.2))[:,None])
    return col


def tail_belly(ctx,col):
    x,y,z = ctx.pos.T
    mid = np.interp(y,[.28,.44,.55,.635],[.205,.183,.217,.292])
    return mix(col,CREAM,aa_mask(z-mid+.012+.2*np.clip(y-.55,0,1),.004)[:,None])


def socket(m,p,n,i):
    # 火苗底下的铁圈：一个矮矮的圆台，口里是黑的
    s = unit(np.cross((0,1.,.2),n))
    d = np.cross(n,s)
    a = 2*np.pi*np.arange(8)/8
    o = np.cos(a)[:,None]*s+np.sin(a)[:,None]*d
    rows = [p-n*.02+o*.05,p+n*.012+o*.0455,p+n*.013+o*.03]
    def paint(ctx,col):
        q = ctx.pos-p
        rad = np.linalg.norm(q-(q@n)[:,None]*n,axis=1)
        return mix(col,'#5a2c1c',(aa_mask(rad-.031,.003)*((q@n)>.0))[:,None])
    m.add(rings_part('socket'+str(i)+'.L',rows,Skin('#9a9597',paint),hi=p+n*.004,ends='h',sharp=60),both=True)
