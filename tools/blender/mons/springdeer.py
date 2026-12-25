# 春芽鹿，和夏阳鹿共用一副身架。由秋月鹿的长耳、短尾和四脚骨架调整。
from kit import *
from kit.parts import _tube_mesh, _wrap_part
from mons._mon34 import thin_decals, limit
from mons._swim44 import clips, X, Z, ss
from mons._ride43 import tidy
from mons._re39 import dot_eye, fore, hind, tufts_on
from mons._re39b import aim_eyes, lift_decal
from mons.cloudchick import Blade, FlatPart, smooth_normals

INK = '#33252a'
CREAM = '#f3f7db'
EAR_TIP = [(-.15,.262),(-.066,.236),(-.030,.262),(.004,.268),(.040,.250),(.085,.256),(.15,.262),(.15,.6),(-.15,.6)]    # 夏阳鹿耳朵上半截黄的，下沿一道波浪


def feet(cw):
    # 工具默认容许两毫米误差，先逐脚贴地，再给关键帧间的脚尖转动留一点余量
    if cw.name not in ('walk','run','attack','happy'):
        return
    from kit.motion import _plant
    _plant(cw)
    rise = np.asarray(cw.info.local_vec('root',(0,0,.0027)))
    for f in range(1,cw.span+2):
        rec = cw._slot('root',f)
        rec['l'] = tuple(np.asarray(rec['l']) + rise)
    cw._exact_bones.add('root')


def bow(m, drop):
    # 前腿向前跪，后腿折到肚子两侧，落地高度取自实际脚底
    def kneel(p, u):
        q = ss(u/.94)
        p('body', (X, 3*q), loc=(0, 0, -drop*q))
        p('head', (X, 9*q))
        p('tail1', (X, 16*q))
        for k, s in [('l', 1), ('r', -1)]:
            p('leg.f'+k, (X, -69*q), (Z, s*6*q), loc=(0, -.01*q, -drop*q))
            p('leg.b'+k, (X, 16*q), loc=(s*.012*q, 0, -drop*q),
              scale=(1+.08*q, 1-.49*q, 1+.08*q))

    def fix(cw):
        # 待机中段转头打量，脚和脊背仍沿着前进方向
        if cw.name == 'idle':
            sign = 1 if m.id == 'teabush' else -1
            for f in range(1,cw.span+2):
                q = np.sin(np.pi*(f-1)/cw.span)**6
                add_turn(cw,'head',f,Z,sign*15*q)
                add_turn(cw,'neck',f,Z,sign*5*q)
        if cw.name in ('run', 'walk', 'happy', 'cast', 'idle'):
            for k in 'LR':
                limit(cw, 'ear.'+k, total=4 if m.id == 'summerdeer' else 7)
            for b in ('neck', 'head'):
                limit(cw, b, pitch=(-4, 28))
        tidy(cw, tol=(.002, .005, .005))
        feet(cw)
    return clips(m, {'kneel': (24, False, 12, kneel, .0019)}, fix=fix)


def family(name, fur, pale, inner, toe, tuft, shade):
    """两只鹿共用的身架：细长腿、大腿鼓包和往后突的飞节、毛茸茸的胸口、上窄下宽的头"""
    summer = name == 'summerdeer'
    m = Mon(name, gait='quad', energy=.85, ear_soft=.48, habit='ear_flick',
            tail_wag=1.18, attack_style='lunge')
    quad_rig(m, hip=(0, .15, .33), chest=(0, -.172, .345), neck=(0, -.238, .505),
             top=(0, -.261, .768), legs=(.09, -.176, .165, .285),
             tail=[(0, .236, .368), (0, .32, .40)])
    c = Clay(k=.036)
    c.tube([(0, .130, .322), (0, .045, .325), (0, -.07, .328), (0, -.165, .335)],
           r=[.118, .117, .120, .128], ry=[.124, .124, .122, .124], bones=['body','spine2'], name='back')
    c.ell((0, -.196, .35), (.136, .136, .132), bone='spine2', name='chest')
    c.tube([(0, -.193, .395), (0, -.236, .48), (0, -.25, .55)],
           r=[.112, .096, .094], bone='neck', name='neck')
    c.ell((0, -.253, .652), (.126, .137, .135), bone='head', name='head')
    c.ell((0, -.283, .584), (.152, .135, .092), bone='head', name='chin')
    c.ell((0, -.318, .640), (.129, .078, .098), bone='head', name='brow', k=.030)     # 眉眼这一片往前推平：眼睛朝前看，不再斜着朝天
    c.ell((0, -.378, .568), (.088, .062, .062), bone='head', name='muzzle', k=.024)
    tufts_on(c, 'ruff', [[(.118,-.232,.612),(.166,-.212,.588)], [(.120,-.235,.582),(.162,-.216,.556)],
                         [(.108,-.238,.553),(.148,-.222,.526)]], 'head', .027, k=.011)
    if not summer:
        lock(c, [(.040, -.262, .752), (.012, -.272, .779), (-.018, -.268, .806)],
             .030, bone='head', name='curl', tip=.005)
        lock(c, [(-.020, -.268, .755), (-.034, -.276, .775), (-.052, -.274, .788)],
             .020, bone='head', name='curl2', tip=.005)
    # 胸口的毛：两侧各三绺往下撇出轮廓，正中一个尖垂到前腿之间
    fringe = tufts_on(c, 'bibtuft', [[(.068,-.262,.466),(.103,-.286,.432)], [(.078,-.292,.404),(.110,-.314,.364)],
                                     [(.062,-.306,.334),(.083,-.322,.290)]], 'spine2', .029, k=.020)
    lock(c, [(0,-.280,.30), (0,-.292,.258), (0,-.284,.212)], .044, bone='spine2', name='bibpoint', tip=.006, k=.016)
    fringe.append('bibpoint')
    pf = fore(c, x=.076, top=(-.182,.315), elbow=(-.190,.175), foot=-.203, r=(.053,.042,.034), paw=(.043,.055,.035))
    pb = hind(c, x=.102, hip=(.132,.270), thigh=(.064,.096,.112), knee=(.138,.225), hock=(.211,.160), foot=.184,
              r=(.052,.042,.034), paw=(.043,.055,.035), splay=.010)
    pr = (.043,.055,.035)
    bib = [(0,.176,1),(.020,.222),(.044,.240),(.046,.262),(.070,.262,1),(.064,.300),(.092,.316,1),(.080,.350),(.108,.374,1),
           (.090,.408),(.112,.436,1),(.092,.462),(.098,.492),(.080,.512),(0,.522)]
    mask = [(0,.473),(.071,.499),(.090,.546),(.078,.591),(.042,.613),(0,.618)]
    paws = [c.prim_id('paw.'+k) for k in ['fl','fr','bl','br']]
    sk = Skin(fur, gradient(shade, axis=(0,0,-1), lo=-.24, hi=-.046, alpha=.35),
              patch(pale, shape='front', poly=smooth_poly(mask,sym=True), c=(0,-.298,0), depth=.004),
              patch(pale, shape='front', poly=smooth_poly(bib,sym=True), c=(0,-.196,0), depth=.004),
              prim_color([c.prim_id(n) for n in fringe], pale),
              patch(pale, c=(0,.01,.19),r=(.095,.135,.062),prim=c.prim_id('back')),
              prim_color(paws,toe), strokes(INK,paw_toes(pf,pr)+paw_toes(pb,pr),w=.0052,prim=paws))
    body = m.add(c.build('body', sk, tris=2210 if summer else 2300, voxel=.0075, face=False))
    # 尾巴：一团圆鼓包，从哪边看都是扇贝边
    t = Clay(k=.010)
    q = np.array([0, .270, .392])
    t.ell(tuple(q), (.047,.048,.052), bone='tail1')
    for x,y,z,r in [(0,.012,.052,.027),(0,.046,.026,.027),(0,.046,-.016,.026),(0,.016,-.044,.026),
                    (.036,.010,.030,.027),(.040,.012,-.016,.027),(.022,.040,.004,.024),(.024,-.022,.030,.022)]:
        t.ell(tuple(q+(x,y,z)),(r,r,r),bone='tail1',both=x>0)
    m.add(t.build('tail',Skin(tuft,gradient(fur,axis=(0,0,-1),lo=-.375,hi=-.335,alpha=.5)),tris=250,voxel=.0065,face=False))
    KE = 1.08 if summer else 1.05
    e = Blade([(-.042,-.026),(.038,-.019),(.067,.114),(.065,.235),(.041,.316),
              (.009,.375),(-.028,.345),(-.056,.243),(-.061,.117)],
             at=(.092,-.234,.744) if summer else (.077,-.196,.718), dir=(.165,.12,1) if summer else (.215,.27,1),
             face=(.15,-1,.11) if summer else (.18,-1,.26),thick=.066,rim=.015,cup=.105,size=KE,grid=.062)
    m.bone('ear.L','head',e.at(0,0),e.at(.006,.314*KE),both=True)
    m.add(e.part('ear.L',Skin(fur,*([] if summer else [e.along('#a4cd84',.11,.79)]), *([e.fill(tuft, EAR_TIP)] if summer else []),
              e.fill(inner,[(x*KE,y*KE) for x,y in [(-.022,.03),(.032,.067),(.044,.18),(.021,.287),(.003,.331),(-.022,.267),(-.038,.15)]],sides='front')),bone='ear.L'),both=True)
    face(m,body,at=(0,-.397,.630),size=(.052,.066),gap=.0795,tilt=0,style='bead',
         iris=INK,pupil=INK,rim=INK,cheek=None,mouth=None,skin_col=fur)
    aim_eyes(m, dot_eye, (.0485,.0665), out=.30, ink=INK)
    m.add(face_draw(body,(0,-.454,.565),[
        ('line',[(-.04,.003),(-.031,-.007),(-.014,-.006),(0,.004),(.014,-.006),(.03,-.007),(.04,.003)],.008,INK),
        ('line',[(0,0),(0,.024)],.005,INK),
        ('fill',[(-.022,.036),(0,.04),(.022,.036),(.012,.021),(0,.016),(-.012,.021)],INK),
        ('oval',(0,.03,.014,.0055),'#ed9984')],n=8))
    thin_decals(m)
    lift_decal(m.parts[-1],body)
    return m


def blossom(m, j, at, r, tilt):
    # 两面共用五瓣轮廓和星芒花心，花瓣外缘比中间略翘
    n = unit(np.array([tilt,-1.,.16]))
    x = unit(np.cross([0,0,1],n))
    y = np.cross(n,x)
    a_ = np.arange(20)*np.pi/10 + j*.38
    ray = np.outer(np.cos(a_),x)+np.outer(np.sin(a_),y)
    rim = np.tile([.55,.91,1.,.91],5)
    rings = [at+r*(ray*rim[:,None]*s+n*d) for s,d in [(.96,-.17),(1.,.18)]]
    def heart(ctx,col):
        v = (ctx.pos-at)/r
        u,w = v@x,v@y
        k = np.hypot(u,w)
        b = np.cos(5*(np.arctan2(w,u)-j*.38))
        col = mix(col,'#d14f73',smoothstep(.05,-.05,k-.31+.21*b)[:,None])
        return mix(col,'#ffdb88',smoothstep(.19,.09,k)[:,None])
    # 正面连着花瓣边摊成一片，背面另一片：接缝少，点数省一半
    front,back = rings[1],rings[0]
    c1,c0 = front.mean(0),back.mean(0)
    V = np.vstack([[c1],front,back,back,[c0]])
    F = []
    for a in range(20):
        b = (a+1)%20
        F += [(0,1+a,1+b),(1+a,21+a,21+b),(1+a,21+b,1+b),(61,41+b,41+a)]
    F = np.array(F)
    if np.dot(np.cross(V[F[0][1]]-V[0],V[F[0][2]]-V[0]),n) < 0:
        F = F[:,::-1]
    key = np.r_[0:41,21:41,41]
    ring = np.stack([np.cos(a_),np.sin(a_)],1)*rim[:,None]*r
    p = FlatPart('flower%d.L'%j,V,F,skin=Skin('#ffa6b4',heart),bone='head',n=smooth_normals(V,F,key),line=.7,dense=1.45)
    p._flat = np.vstack([[(0,0)],ring,ring*1.42,ring*(-1,1)+(10,0),[(10,0)]])
    m.add(p,both=True)


def build():
    m = family('springdeer','#85bb83',CREAM,'#f2a69b','#927562','#d5e9a8','#4d875c')
    def back(x, y, z):
        # 花枝越往上、越往外越往后扫，侧面看是散开的一丛
        x = x*.79 + .012
        return x, y + .36*max(0., z-.79) + .25*max(0., x-.12), z
    stems = [
        [(.066,-.318,.712,.024),(.111,-.312,.795,.021),(.212,-.300,.847,.018),
         (.273,-.285,.928,.015),(.285,-.278,1.064,.011)],
        [(.17,-.309,.828,.015),(.246,-.316,.804,.012),(.318,-.318,.807,.009)],
        [(.261,-.288,.906,.014),(.337,-.285,.936,.011),(.374,-.288,.987,.008)],
        [(.283,-.284,.959,.012),(.232,-.300,1.003,.007)]]
    stems = [[back(*v[:3])+(v[3],) for v in p] for p in stems]
    for j,path in enumerate(stems):
        mesh = _tube_mesh([v[:3] for v in path],[v[3] for v in path],samples=len(path)*2,segs=6,round_cap=0)
        m.add(strip_decal(_wrap_part('twig%d.L'%j,*mesh,
              Skin('#826049',gradient('#ba9069',axis=(0,0,1),lo=.79,hi=1.11)),bone='head'),bins=12),both=True)
    for j,(x,y,z,r,tilt) in enumerate([(.286,-.292,1.073,.046,.13),(.373,-.302,.977,.042,.45),
             (.32,-.333,.808,.043,.69),(.211,-.320,.853,.039,.37),(.115,-.334,.8,.036,-.33)]):
        blossom(m,j,np.array(back(x,y,z)),r,tilt)
    for j,p in enumerate([(.23,-.302,1.),(.384,-.29,1.016),(.349,-.32,.826)]):
        p = back(*p)
        mesh = _tube_mesh([np.array(p)-(0,0,.019),p,np.array(p)+(.008,0,.017)],
                          [.006,.014,.004],segs=5,samples=4,round_cap=0)
        m.add(strip_decal(_wrap_part('bud%d.L'%j,*mesh,Skin('#f590a6'),bone='head'),bins=6),both=True)
    tex_dense(m,{'flower*':1.8,'ear*':1.08})
    return bow(m,.119)
