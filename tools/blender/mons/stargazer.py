# 观星者，紫罗兰小角、金边领巾，胸口是圆角的五芒星
from kit import *

COAT, SHADE, ICE, INK = '#724fb6', '#5f40a5', '#e0f2ff', '#231844'
SILK, GOLD = '#9357a8', '#ffe988'
MASK = [(0,.51),(.125,.526),(.193,.575),(.191,.636),(.172,.65,1),
        (.172,.706),(.147,.77),(.098,.794),(.046,.78),(0,.755)]


def scarf(m,body):
    # 颈部皮肤、巾身及巾结共用同一条高度权重曲线
    def fit(p):
        z = p.v[:,2]
        t = smoothstep(.446,.568,z)
        if p is body:
            keep = z>.42
            for b in p.w:
                p.w[b][keep] = 0
            p.w['head'][keep] = t[keep]
            p.w['body'][keep] = 1-t[keep]
        else:
            p.w = {'head':t,'body':1-t}
        return p
    fit(body)
    def border(ctx,col):
        x,y,z = ctx.pos.T
        h = z+.023*np.cos(2*np.arctan2(x,y+.014))
        a = aa_mask(abs(h-.48)-.009,.002)[:,None]
        return col*(1-a)+rgb(GOLD)*a
    ring = [(.15*np.sin(a),-.014-.145*np.cos(a),.495-.023*np.cos(2*a)) for a in np.linspace(0,2*np.pi,25)]
    c = Clay(k=.011)
    c.tube(ring,r=.028,bone='body')
    m.add(fit(c.build('scarf',Skin(SILK,border),tris=445,voxel=.006,face=False)))
    knot = Clay()
    knot.ell((0,-.189,.473),(.031,.028,.031),bone='body')
    m.add(fit(knot.build('knot',Skin(SILK,gradient('#713a85',axis=(0,0,-1),lo=-.48,hi=-.442)),
                         tris=106,voxel=.004,face=False)))
    p = Puff([(-.016,-.012),(-.025,.04),(.001,.106,1),(.026,.047),(.014,-.008)],
             at=(.011,-.19,.467),dir=(.83,-.22,-1),face=(0,-1,.19),thick=.023,rim=.006)
    m.add(fit(p.part('tie.L',Skin(SILK,p.edge(GOLD,.01),p.edge(INK,.004),
                  p.line(INK,[(0,0),(.003,.024),(.001,.056)],.005)),bone='body',tris=129)),both=True)


def balance(cw):
    if cw.name=='attack':
        from kit.motion import _punch
        _punch(cw)
        for f in range(1,cw.span+2):
            k = np.sin(np.pi*(f-1)/cw.span)**4
            add_turn(cw,'arm.L',f,(0,0,1),-42*k)
    # 先逐脚解算支撑高度，再给关键帧之间的转动留少量余量
    if cw.name!='faint':
        from kit.motion import _plant
        _plant(cw)
        if cw.name in ('walk','run','attack'):
            cw._exact_bones.update(('leg.L','leg.R','root'))
        margin = .0036 if cw.name in ('walk','run','attack') else .0019
        delta = cw.info.local_vec('root',(0,0,margin))
        for f in range(1,cw.span+2):
            rec = cw._slot('root',f)
            rec['l'] = tuple(np.asarray(rec['l'])+delta)


def build():
    m = Mon('stargazer',gait='biped',habit='look',energy=.91,
            arms_wide=True,tail_wag=.74,attack_style='swipe',ear_soft=.42)
    m.bone('body',None,(0,0,.172),(0,-.018,.502))
    m.bone('head','body',(0,-.018,.502),(0,-.05,.91))
    m.bone('arm.L','body',(.141,-.017,.461),(.271,-.054,.266),both=True)
    m.bone('leg.L',None,(.127,0,.236),(.137,-.027,0),both=True)
    m.bone('tail1','body',(0,.14,.227),(0,.262,.253))
    m.bone('ear.L','head',(.16,-.03,.822),(.215,-.017,.975),both=True)
    c = Clay(k=.042)
    c.ell((0,0,.303),(.193,.17,.18),bone='body',name='belly')
    c.ell((0,-.012,.42),(.158,.141,.142),bone='body',name='chest')
    c.ell((0,-.045,.717),(.232,.197,.21),bone='head',name='head')
    c.ell((0,-.096,.618),(.221,.187,.12),bone='head',name='chin')
    c.ell((.135,.004,.164),(.089,.097,.132),k=.018,crease=.66,both=True,bone='leg.L',name='leg.L')
    c.ell((.138,-.003,.083),(.075,.081,.086),both=True,bone='leg.L',name='ankle.L')
    c.ell((.14,-.041,.038),(.075,.096,.038),k=.022,both=True,bone='leg.L',name='foot.L')
    sk = Skin(COAT,gradient(SHADE,axis=(0,0,-1),lo=-.472,hi=-.075,alpha=.45),
              patch(ICE,c=(0,-.165,.306),r=(.153,.141,.215),prim=[c.prim_id('belly'),c.prim_id('chest')]),
              patch(ICE,shape='front',c=(0,-.127,0),depth=.054,poly=smooth_poly(MASK,sym=True),
                    edge_col=INK,edge_w=.004),
              star(GOLD,(0,-.17,.322),size=.075,edge_col=INK,edge_w=.008,depth=.066))
    body = m.add(c.build('body',sk,tris=1960,face=False))
    scarf(m,body)
    face(m,body,style='bead',at=(0,-.243,.69),gap=.102,size=(.105,.122),iris='#8156bc',
         pupil=INK,rim=INK,mouth=None,cheek=None,skin_col=ICE)
    eyes_paint(m,iris='#59408d',pupil=INK,rim=INK,iris_r=.78,look=(-.12,-.073))
    # 眼贴中心留出弧度，最外圈贴回脸上，避免斜后方露出贴片背边
    for eye in m.parts:
        if eye.name in ('eye.L','eye.R'):
            radius = np.linalg.norm(eye.img_uv-.5,axis=1)
            eye.v -= eye.n*(.0032*smoothstep(.35,.5,radius))[:,None]
    mouth = face_draw(body,(0,-.278,.602),[
        ('oval',(0,-.013,.023,.024),INK),('oval',(.003,-.02,.014,.011),'#ff9380'),
        ('fill',[(-.018,.045),(-.01,.054),(.012,.054),(.018,.045),(0,.034)],INK),
        ('oval',(-.003,.048,.011,.004),'#966bd6')],offset=.0036,n=6)
    rim = np.max(abs(mouth.img_uv-.5),axis=1)
    mouth.v -= mouth.n*(.0031*smoothstep(.34,.5,rim))[:,None]
    m.add(mouth)
    horn = [(.164,-.049,.817),(.196,-.042,.852),(.211,-.016,.904),(.222,-.01,.944),(.218,-.014,.974)]
    ear = limb(body,horn,[.076,.078,.066,.046,.025],bone='ear.L',tris=263,
               skin=Skin(COAT,gradient('#9671d7',axis=(0,0,1),lo=.954,hi=1)))
    ear.n = unit(ear.n+.43*ear._clay.grad(ear.v))
    m.add(ear,both=True)
    arm = [(.145,-.017,.443),(.209,-.025,.391),(.26,-.038,.313),(.285,-.058,.264)]
    def thumb(c):
        c.ell((.232,-.088,.27),(.027,.035,.034),k=.006,bone='arm.L')
    hand = limb(body,arm,[.047,.059,.063,.047],skin=Skin(COAT,gradient(SHADE,axis=(0,0,-1),
               lo=-.304,hi=-.218,alpha=.62)),more=thumb,tris=262)
    hand.n = unit(hand.n+.42*hand._clay.grad(hand.v))
    m.add(hand,both=True)
    tail = limb(body,[(0,.131,.228),(0,.205,.218),(0,.247,.251)],r=[.043,.06,.051],
               bone='tail1',skin=Skin(COAT),tris=188)
    tail.n = unit(tail.n+.38*tail._clay.grad(tail.v))
    m.add(tail)
    clip_tweak(m,balance)
    return tex_dense(m,{'arm*':.7,'ear*':.76,'tail1':.65,'tie*':1.3})

