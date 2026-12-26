# 通气管鱼。独眼是一只真的凸出来的圆镜片，全身最靠前；头顶一片往后歪的刀形冠，金边只在前沿；耳鳍斜张、尾鳍上下两瓣。
from kit import *
from kit.base import Part
from kit.parts import _sweep_rings, _wrap_part
from mons.songlet import moves, X, Y, Z
from mons._ride43 import drop_slivers

TEAL, PALE, INK, BLUE = '#23afca','#e7f8ff','#194960','#2184aa'
GOLD, OCHRE, CYAN = '#ffca48','#a06a28','#77d7ed'
RIB, RING = '#1e6886', '#185f7c'
LENS = (0,-.268,.692)
MASK=[(0,.098),(.133,.134),(.213,.216),(.219,.35),(.168,.457),
      (.19,.544),(.157,.62),(.091,.641),(0,.612)]


def fin_skin(f,curves):
    # 骨线只画在两个平面上，绕过边沿的那一圈不画，侧着看才不会一块深绿。
    ax=f.M[:,2]
    def flat(layer):
        def g(ctx,col):
            k=np.clip((np.abs(ctx.nrm@ax)-.50)/.22,0,1)[:,None]
            return col+(layer(ctx,col)-col)*k
        return g
    return Skin(CYAN,f.edge(TEAL,.024),*[flat(f.line(RIB,line,.0075,taper=False)) for line in curves])


def lens(m,c):
    # 镜片：一圈暗边 + 一只鼓起来的圆顶，瞳孔和高光画在圆顶上。
    n=26
    prof=[(.060,.0955),(.018,.0965)]+[(.004-.062*np.cos(t),.0965*np.sin(t)) for t in np.radians([78,62,46,30,15])]
    a=np.arange(n)*2*np.pi/n
    V=[(r*np.sin(t),LENS[1]+y,LENS[2]+r*np.cos(t)) for y,r in prof for t in a]+[(0,LENS[1]-.058,LENS[2])]
    F=[[i*n+j,(i+1)*n+j,(i+1)*n+(j+1)%n,i*n+(j+1)%n] for i in range(len(prof)-1) for j in range(n)]
    k=(len(prof)-1)*n
    F+=[[k+j,len(V)-1,k+(j+1)%n] for j in range(n)]
    def glass(ctx,col):
        x,y,z=ctx.pos.T
        z=z-LENS[2]
        r=np.hypot(x,z)
        col=mix(col,'#7fcfe6',aa_mask(np.hypot(x+.012,z+.016)-.080,.012)[:,None]*0+np.clip((-.3*x-z-.02)/.10,0,.55)[:,None])
        col=mix(col,INK,aa_mask(np.hypot(x-.001,z-.003)-.0645,.0014)[:,None])
        col=mix(col,'#3f7f99',aa_mask(np.hypot(x-.001,z-.003)-.0605,.0014)[:,None])
        col=mix(col,'#5b9db5',(aa_mask(np.hypot(x-.001,z-.003)-.0605,.0014)*np.clip((-z-.012)/.05,0,.8))[:,None])
        col=mix(col,'#e6fbff',aa_mask(np.hypot((x-.022)/1.,(z-.030)/1.08)-.0215,.0014)[:,None])
        # 朝侧面的镜身比正面深一点，看得出厚度
        col=mix(col,'#62b9d6',np.clip((r-.086)/.010,0,.8)[:,None])
        # 圆顶最外沿一道匀匀的深色边，就是原画里镜片的那圈线。
        col=mix(col,INK,(aa_mask(abs(r-.0920)-.0034,.0012)*np.clip((LENS[1]-.004-y)/.004,0,1))[:,None])
        # 镜身贴着皮肤的那一圈描深，侧着看也认得出是一只镜片。
        return mix(col,INK,(aa_mask(c.eval(ctx.pos)-.013,.002)*(r>.080))[:,None])
    p=Part('eye',np.array(V),F,Skin('#a2e4f1',glass,shade=.15),bone='head',glow=.25,dense=2.4)
    p.line=.8
    return p


def crest(m):
    # 刀形冠：前沿圆、后沿薄，根厚尖薄，一条弧线收到往后歪的尖上。
    front=np.array([(-.236,.792),(-.222,.842),(-.190,.893),(-.140,.940),(-.080,.977),(-.030,1.0)])
    back=np.array([(.146,.758),(.136,.832),(.078,.876),(.042,.913),(.010,.955),(-.022,.997)])
    wide=[.021,.031,.0345,.028,.017,.0035]
    n=7
    f,b=catmull(front,n),catmull(back,n)
    w=np.interp(np.linspace(0,1,n),np.linspace(0,1,6),wide)
    prof=[(0,0),(.05,.62),(.20,1.),(.52,.80),(.86,.40),(1.,.10)]
    loop=prof+[(u,-t) for u,t in prof[:0:-1]]
    rings=[[(t*w[i],*(f[i]*(1-u)+b[i]*u)) for u,t in loop] for i in range(n)]
    V,F,UV=_sweep_rings(np.array(rings))
    fz=catmull(front,60)
    def gild(ctx,col):
        x,y,z=ctx.pos.T
        q=np.stack([y,z],1)
        d=np.min(np.linalg.norm(q[:,None]-fz[None],axis=2),1)
        u=np.clip((z-.800)/(.998-.800),0,1)
        wd=.043*np.sqrt(np.clip(np.sin(np.pi*np.clip(u*.93+.05,0,1)),0,1))
        col=mix(col,BLUE,np.clip((.9-z)/.10,0,.45)[:,None])
        col=mix(col,OCHRE,aa_mask(d-wd-.0055,.0018)[:,None])
        col=mix(col,GOLD,aa_mask(d-wd,.0018)[:,None])
        return mix(col,'#ffe08a',(aa_mask(d-wd*.42,.003)*.7)[:,None])
    m.add(_wrap_part('crest',V,F,UV,Skin(TEAL,gild,shade=.3),bone='head'))


def fins(m,body):
    # 头两边的耳鳍往后外方斜张，正面、侧面都看得到扇面。
    f=Puff([(-.050,-.112),(.120,-.112),(.200,-.076,1),(.156,-.016),
            (.216,.050,1),(.170,.112),(.178,.214,1),(.070,.182),(-.050,.075)],
           at=(.192,-.020,.735),dir=(.07,.06,1),face=(.58,-.81,.06),thick=.054,rim=.010,cup=.035)
    m.bone('ear.L','head',f.at(0,0),f.at(.13,.157),both=True)
    sk=fin_skin(f,[[(.005,.030),(.062,.108),(.166,.200)],
                   [(.012,.012),(.098,.034),(.206,.050)],[(.005,-.012),(.110,-.048),(.190,-.076)]])
    m.add(f.part('ear.L',sk,bone='ear.L',tris=230),both=True)
    crest(m)
    # 尾巴从身子里长出来：起头就是身子的青色，接头借身子的法线和权重，两三道细细的深色环。
    def stem(ctx,col):
        x,y,z=ctx.pos.T
        t=y+.10*(z-.29)
        for h in (.262,.312,.360):
            col=mix(col,RING,aa_mask(abs(t-h)-.0036,.0016)[:,None])
        low=np.clip((.285-z)/.05,0,1)*np.clip((y-.235)/.05,0,1)
        return mix(col,CYAN,(low*.75)[:,None])
    tail=limb(body,[(0,.05,.305),(0,.205,.292),(0,.325,.286),(0,.425,.290)],r=[.105,.122,.083,.044],
              bone='tail1',skin=Skin(TEAL,gradient(BLUE,axis=(0,1,0),lo=.10,hi=.30,alpha=.55),stem),tris=370,name='tail',
              reach=.055,until=.62,voxel=.009)
    k=np.clip((tail.v[:,1]-.165)/.125,0,1)
    k=k*k*(3-2*k)
    tail.w,tail.bone={'body':1-k,'tail1':k},None
    m.add(tail)
    f=Puff([(-.044,-.047),(.037,-.142),(.129,-.184),(.239,-.189,1),
            (.186,-.126),(.17,-.038),(.135,0,1),(.173,.055),(.193,.15),
            (.242,.197,1),(.099,.174),(.017,.116),(-.042,.047)],
           at=(0,.408,.293),dir=(0,0,1),face=(1,0,0),thick=.050,rim=.0095)
    curves=[[(.001,0),(.096,.052*s),(.187,.112*s)] for s in [-1,1]]
    curves+=[[(.014,0),(.081,.095*s),(.205,.182*s)] for s in [-1,1]]
    curves+=[[(.008,0),(.084,.022*s),(.161,.045*s)] for s in [-1,1]]
    m.add(f.part('fan',fin_skin(f,curves),bone='tail2',tris=350))
    for i,s in enumerate([-1,1]):
        tab=Puff([(-.050,-.02),(.040,-.02),(.066,.078,1),(-.016,.058)],
                 at=(0,.335,.288+.066*s),dir=(0,.25,s),face=(s,0,0),thick=.036,rim=.006)
        m.add(tab.part('tab'+str(i),Skin(CYAN,tab.edge(TEAL,.010)),bone='tail1',tris=72))


def swim(turn,u):
    t=2*np.pi*u
    turn('root',loc=(0,0,.182+.017*np.sin(2*t)))
    turn('body',(X,.72+.032*np.sin(2*t)),(Z,.073*np.sin(t)))
    turn('head',(X,-.49-.04*np.sin(2*t-.6)))
    turn('tail1',(X,-.34),(Z,.34*np.sin(t-.57)))
    turn('tail2',(Z,.53*np.sin(t-1.64)))
    for s,k in [(1,'L'),(-1,'R')]:
        turn('arm.'+k,(X,-.57+.41*s*np.sin(t)),(Y,-s*(.63+.17*np.cos(t))))
        turn('leg.'+k,(X,1.04+.23*s*np.sin(2*t)))
        turn('ear.'+k,(Z,s*.21*np.sin(t-.5)))


def build():
    m=Mon('snorkelfish',gait='biped',energy=.87,plant=False,habit='look',
          tail_wag=1.07,ear_soft=.62,arms_wide=True,attack_style='lunge')
    m.bone('body',None,(0,0,.159),(0,0,.47))
    m.bone('head','body',(0,0,.47),(0,-.025,.87))
    m.bone('arm.L','body',(.227,-.092,.437),(.308,-.214,.301),both=True)
    m.bone('leg.L',None,(.141,0,.191),(.141,-.021,0),both=True)
    m.bone('tail1','body',(0,.200,.300),(0,.405,.29))
    m.bone('tail2','tail1',(0,.405,.29),(0,.60,.29))
    c=Clay(k=.041)
    c.bean([(.092,0,0,-.03),(.292,.294,.268,-.022),(.345,.292,.262,-.028),
            (.537,.229,.216,-.030),(.653,.246,.220,-.046),
            (.684,.242,.214,-.047),(.887,0,0,-.035)],bones=['body','head'],name='body')
    c.ell((0,-.093,.582),(.259,.212,.135),bone='head',k=.045,name='chin')
    c.tube([(.139,0,.169),(.137,-.007,.096),(.137,-.016,.052)],r=[.1,.082,.063],
           both=True,bone='leg.L',name='leg.L',k=.022)
    c.ell((.139,-.082,.041),(.077,.096,.042),bone='leg.L',both=True,name='paw.L')
    legs=[c.prim_id(n) for n in ('leg.L','leg.R','paw.L','paw.R')]
    def rings(ctx,col):
        x,y,z=ctx.pos.T
        x=abs(x)
        # 头上两道金线：前面从镜片边上往上分开，翻过头顶，顺着后脑勺收成尖。
        fd=np.maximum(abs(x-.060-.36*(z-.777))-.0165,.755-z)
        u=np.clip((z-.715)/.15,0,1)
        bd=np.maximum(abs(x-.072-.124*(z-.715))-.0185*np.sqrt(u),.715-z)
        d=np.where(y<-.035,fd,bd)
        # 脚踝一道干净的细金箍，外高里低。
        leg=np.isin(ctx.prim,legs)
        an=np.where(leg&(x>.045),abs(z-.092-.10*(x-.14))-.0115,1.)
        d=np.minimum(d,an)
        for w,tone in [(.0048,OCHRE),(0,GOLD)]:
            col=mix(col,tone,aa_mask(d-w,.0016)[:,None])
        return col
    def toecap(ctx,col):
        # 浅色只在前半只脚的脚趾头上，外面一圈深线；脚跟、脚背还是青色。
        x,y,z=ctx.pos.T
        d=(np.sqrt(((abs(x)-.139)/.060)**2+((y+.176)/.074)**2+((z-.020)/.044)**2)-1)*.044
        k=np.isin(ctx.prim,legs)
        col=mix(col,INK,(aa_mask(d-.0050,.0014)*k)[:,None])
        return mix(col,'#8fe0f2',(aa_mask(d,.0014)*k)[:,None])
    skin=Skin(TEAL,gradient(BLUE,axis=(0,1,0),lo=.027,hi=.24,alpha=.65),
              patch(PALE,shape='front',c=(0,-.078,0),poly=smooth_poly(MASK,sym=True),
                    depth=.016,prim=[c.prim_id('body'),c.prim_id('chin')]),
              rings,toecap)
    body=m.add(c.build('body',skin,tris=1680,face=False))
    # 让嘴角和下颌随头转动，避免贴片陷进皮肤。
    w=np.clip((body.v[:,2]-.346)/.119,0,1)
    for bone,weights in body.w.items():
        body.w[bone]=weights*(1-w)+(w if bone=='head' else 0)
    # 眼皮、挨打、晕倒的贴片要盖在凸镜片外面：拿一块带镜片的底子给它们贴。
    g=Clay(k=.02)
    g.ell((0,-.062,.67),(.24,.216,.21),bone='head',name='skull')
    g.ell((0,LENS[1]+.004,LENS[2]),(.108,.066,.108),bone='head',k=.012,name='bulb')
    base=g.build('facebase',Skin(TEAL),tris=1500,voxel=.009,face=False)
    face(m,base,style='single',at=(0,-.32,LENS[2]),size=(.158,.158),
         pupil=BLUE,rim=INK,iris=CYAN,mouth=None,cheek=None,skin_col=TEAL)
    m.parts=[p for p in m.parts if p.name!='eye']
    m.add(lens(m,c))
    m.add(face_draw(body,(0,-.306,.549),[
        ('fill',[(-.04,.026),(0,.027),(.039,.027),(.029,-.021),(0,-.036),(-.028,-.026)],INK),
        ('fill',[(-.031,.019),(0,.018),(.031,.019),(.021,-.016),(0,-.027),(-.024,-.016)],'#853649'),
        ('fill',[(-.029,-.003),(-.014,-.002),(.014,-.014),(.016,-.023),(-.011,-.025)],'#f49394')],offset=.005,n=6))
    arm=limb(body,[(.211,-.112,.444),(.271,-.174,.385),(.265,-.261,.333)],
             r=[.06,.061,.067],skin=Skin(TEAL,gradient(CYAN,axis=(0,-1,-1),lo=-.2,hi=-.06),
             band_layer(OCHRE,(0,-1,-1),[(-.121,-.082)]),
             band_layer(GOLD,(0,-1,-1),[(-.115,-.088)])),bone='arm.L',tris=227)
    m.add(arm,both=True)
    fins(m,body)
    for p in m.parts:
        # 嘴片的透明留边向内收，侧面看不到贴片背面。
        if p.name=='mouth':
            d=np.max(abs(p.img_uv-.5),axis=1)
            edge=np.clip((d-.421)/.079,0,1)
            p.v[:,1]+=.0066*edge
        drop_slivers(p,.00004)
    def wag(cw):
        if cw.name in ('idle','walk','run','happy'):
            for f in range(1,cw.span+2):
                t=2*np.pi*(f-1)/cw.span
                cw.set(f,'tail1',rot=[(Z,.68*np.cos(t)),(X,.078*np.sin(t))])
                cw.set(f,'tail2',rot=[(Z,.42*np.cos(t-.64))])
        if cw.name=='hit':
            for f in range(1,cw.span+2):
                k=np.interp(f,[1,4,10,16],[0,1,.38,0])
                cw.set(f,'tail1',rot=[(X,.34*k)])
                cw.set(f,'tail2',rot=[(Z,.39*k)])
        if cw.name=='attack':
            # 往后收的那一下，两只胳膊再往外张十来度，别陷进腰里。
            for f in range(1,cw.span+2):
                k=np.interp((f-1)/cw.span,[0,.12,.32,.46,1],[0,1,1,0,0])
                add_turn(cw,'arm.L',f,(0,1,0),-15*k)
                add_turn(cw,'arm.R',f,(0,1,0),15*k)
    clip_tweak(m,wag)
    # 落脚键之间留少量余量，避免脚尖划过地面。
    def contact(cw):
        if cw.name in ('faint','swim'):
            return
        from kit.motion import _plant
        _plant(cw)
        h={'attack':.0031,'happy':.0024,'walk':.0024,'run':.0026}.get(cw.name,.00035)
        for f in range(1,cw.span+2):
            a=1 if cw.name in ('walk','run') else min(f-1,cw.span+1-f,1)
            rec=cw._slot('root',f)
            rec['l']=tuple(np.array(rec['l'])+cw.info.local_vec('root',(0,0,h*a)))
        cw._exact_bones.update(['root','leg.L','leg.R'])
    clip_tweak(m,contact)

    return moves(tex_dense(m,{'ear*':.91,'tab*':.65}),{'swim':(24,True,swim)},step=3)
