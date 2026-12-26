# 潮汐鳍，蓝宝石金冠、三道下弯的金纹和水蓝双叉尾
from kit import *
from mons._swim44 import *

BLUE, DEEP, MILK = '#2f99df', '#186ab0', '#bfe5fb'
SKY, SEA, INK, GOLD = '#64c1d7', '#328aab', '#102f47', '#ffda59'
MASK = [(0,.199),(.147,.219),(.204,.327),(.175,.465),(.177,.51),(.209,.566),
        (.207,.635),(.158,.674),(.093,.662),(0,.635)]


def waves(ctx,col):
    # 三道金纹沿脊线绕过背后，末端顺着水流方向收尖
    x,y,z = ctx.pos.T
    for y0,h in [(.025,.468),(.15,.371),(.269,.316)]:
        v = z-h
        d = y-y0-.32*v-.18*v*v
        a = aa_mask(np.hypot(d,np.minimum(v,0))-.004-.036*np.sqrt(np.clip(v*4,0,1)),.003)[:,None]
        col = col*(1-a)+rgb(GOLD)*a
    return col


def membranes(m):
    e = Puff([(-.036,-.072),(.098,-.104,1),(.096,-.056),(.141,.004,1),
              (.122,.083),(.169,.166,1),(.076,.137),(-.02,.063)],
              at=(.198,-.103,.701),face=(.63,-1,.08),thick=.054,rim=.011,cup=.12)
    m.bone('ear.L','head',e.at(0,0),e.at(.12,.117),both=True)
    m.add(e.part('frill.L',Skin('#95dcf3',e.edge(DEEP,.018),
          *[e.line(INK,[(-.014,v*.25),(.056,v*.66),(x,v)],.007) for x,v in
            [(.16,.158),(.138,.002),(.094,-.097)]]),bone='ear.L',tris=254),both=True)
    for j,(y,z,d,sz) in enumerate([(.092,.761,(0,.67,1),1.09),(.232,.477,(0,.75,.91),.95),
                                  (.294,.262,(0,.82,-1),.73)]):
        f = Puff([(-.129,-.052),(-.126,.046),(-.166,.139,1),(-.027,.124),
                  (.091,.053),(.127,-.038)],at=(0,y,z),dir=d,face=(1,0,0),
                  thick=.064,rim=.012,size=sz)
        if j==1:
            m.bone('prop.back','body',(0,y,z),(0,y+d[1]*.12,z+d[2]*.12))
        m.add(f.part('crest'+str(j),Skin(SKY,f.edge(DEEP,.017),f.line(INK,
              [(-.122,.092),(-.041,.066),(.035,-.008)],.007)),bone=('head','prop.back','body')[j],tris=162))
    for j,(at,axis) in enumerate([((.206,-.098,.452),(.65,.52,-1)),((.097,-.033,.201),(.44,.69,-1))]):
        p = Puff([(-.042,-.043),(-.081,.061),(-.069,.174),(-.021,.263,1),
                  (.048,.204),(.074,.106),(.049,-.017)],at=at,dir=axis,face=(.71,-1,-.07),
                  thick=.064,rim=.013,cup=.092,size=.99 if j else 1.11)
        b = 'fin.L' if j==0 else 'body'
        if j==0:
            m.bone(b,'body',p.at(0,0),p.at(0,.21),both=True)
        m.add(p.part('fin'+str(j)+'.L',Skin(SKY,p.edge(SEA,.018),
              *[p.line(INK,[(x*.55,.006),(x,.117),(-.019+x*.42,.231)],.0065)
                for x in (-.043,.031)]),bone=b,tris=212 if j==0 else 165),both=True)
    t = Puff([(-.052,-.039),(-.143,.012),(-.218,.107),(-.251,.217,1),
              (-.152,.175),(-.064,.159),(0,.113,1),(.092,.163),(.234,.206,1),
              (.191,.083),(.101,.015),(.045,-.031)],
             at=(-.256,.491,.333),dir=(-.71,.72,.045),face=(-.72,-.71,.03),thick=.083,rim=.013,bend=6,size=1.15)
    sk = Skin('#49accb',t.edge(DEEP,.031),t.edge(INK,.01),
              *[t.line(INK,[(0,.005),(.6*x,.075),(x,.169)],.007) for x in (-.208,-.091,.091,.192)])
    m.add(t.part('tailfin',sk,bone='tail2',tris=374))


def moves(m):
    # 游 / 驮人 / 蹲下：整只趴平；背中间那片鳍往尾巴那边翻进身子里收起来，让出坐的地方
    fins = paddle('fin', 18, hold=20)
    def extra(p, q, ph):
        fins(p, q, ph)
        p('prop.back', (X, -190 * q), loc=(0, -.03 * q, -.026 * q))
    t = upright(m, 56, (0, 0, .42), wag=(12, 24), bend=(-27, -18), extra=extra)
    def fix(cw):
        cw._data.pop('prop.back', None)                  # 原来的八个动作里这片鳍照旧不单独动
    return clips(m, t(.09), fix=fix)


def build():
    m = Mon('tidalfin',gait='swim',energy=.94,tail_wag=.52,hover=.09,ear_soft=.6,attack_style='lunge')
    m.bone('body',None,(0,.023,.182),(0,-.054,.561))
    m.bone('head','body',(0,-.054,.561),(0,-.077,.829))
    m.bone('tail1','body',(0,.128,.34),(-.099,.322,.321))
    m.bone('tail2','tail1',(-.099,.322,.321),(-.26,.503,.344))
    c = Clay(k=.063)
    c.ell((0,.017,.399),(.241,.257,.271),bone='body',name='chest')
    c.ell((0,-.084,.654),(.234,.235,.214),bone='head',name='head')
    c.ell((0,-.17,.583),(.217,.173,.116),bone='head',name='chin')
    c.ell((0,-.262,.614),(.117,.094,.06),bone='head',name='snout')
    c.tube([(0,.106,.366),(-.043,.223,.335),(-.148,.389,.319),(-.269,.507,.333)],
           r=[.213,.181,.099,.049],bones=['body','body','tail1','tail2'],name='tail')
    sk = Skin(BLUE,gradient(DEEP,axis=(0,0,-1),lo=-.53,hi=-.129,alpha=.8),waves,
              patch('#92c4e2',c=(0,.194,.098),r=(.234,.425,.151)),
              patch(MILK,shape='front',c=(0,-.012,0),depth=.009,poly=smooth_poly(MASK,sym=True)),
              spots('#82d3f2',[(.072,-.211,.813,.026),(.113,-.221,.782,.013)],both=False))
    body = m.add(c.build('body',sk,tris=1520,face=False))
    face(m,body,at=(0,-.299,.704),size=(.093,.115),gap=.105,tilt=-5,style='bead',
         iris=SEA,pupil=INK,rim=INK,mouth=None,cheek=None,skin_col=BLUE)
    eyes_paint(m,iris='#56b7d2',pupil=INK,rim=INK,iris_r=.81,look=(-.19,-.11),light=(-.28,.28))
    m.add(face_draw(body,(0,-.357,.612),[
        ('line',[(-.085,.01),(-.049,-.011),(0,-.017),(.048,-.01),(.085,.011)],.009,INK),
        ('line',[(-.093,.004),(-.086,.013),(-.077,.015)],.007,INK),
        ('line',[(.093,.004),(.086,.013),(.077,.015)],.007,INK),
        ('line',[(-.036,.049),(-.024,.04)],.009,INK),('line',[(.036,.049),(.024,.04)],.009,INK)]))
    membranes(m)
    m.add(crown_spikes((0,-.094,.85),r=.072,band=.064,spike=.091,n=5,low=.51,
                       flare=1.32,th=.016,col=GOLD,lo='#cd8523'))
    jewel = Clay()
    jewel.ell((0,-.178,.902),(.021,.016,.03),bone='head')
    m.add(jewel.build('gem',Skin('#157cc0',spots('#79e7ff', [(-.006,-.191,.912,.008)],both=False)),
                      tris=94,voxel=.004,face=False))
    def charge(cw):
        if cw.name=='attack':
            for f in range(1,cw.span+2):
                add_turn(cw,'head',f,(1,0,0),-14*np.sin(np.pi*(f-1)/cw.span)**4)
    return moves(clip_tweak(m,charge))
