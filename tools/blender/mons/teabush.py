# 茶丛兽，由钢角犀的四足配方改成高腿、短吻、立耳；肩后到第一棵背茶苗之间留座。
from kit import *
from kit.parts import _tube_mesh, _wrap_part
from mons._mon34 import thin_decals, unfold
from mons.springdeer import bow
from mons._ride43 import sink_rim
from mons._re39 import lid_eye, hind, fore
from mons._re39b import lift_decal, aim_eyes
from mons.cloudchick import Blade

FUR, INK, MILK = '#55a161', '#39251c', '#ecf2c8'
PAW, TAN, BROWN = '#8f6c60', '#9a7e69', '#a5785f'


def leaf(m, name, a, b, side, w, bone):
    # 薄叶片：沿中脉微微对折，叶尖往下弯，浅色的叶脉两面都有
    d = np.array(b)-a
    l = np.linalg.norm(d)
    p = Blade([(-.12*w,-.04*l),(.62*w,.16*l),(w,.44*l),(.66*w,.73*l),(0,l,1),
              (-.66*w,.73*l),(-w,.44*l),(-.62*w,.16*l)],
             at=a,dir=d,face=side,thick=w*.42,rim=w*.13,bend=14,cup=.20,grid=l*.24,tol=l*.012,ink=(.9,.7))
    veins = [p.line('#b3cc76',[(0,l*.02),(0,l*.6),(0,l*.93)],.0042)]
    for s in (-1,1):
        for v in (.24,.50):
            veins.append(p.line('#a9c56c',[(0,l*v),(s*w*.40,l*(v+.12)),(s*w*.74,l*(v+.17))],.0030))
    m.add(p.part(name,Skin('#7fa653',p.along('#648f49',.30,-.05),p.along('#92b75c',.55,1.),*veins,p.edge('#557f42',.004)),bone=bone))


def shoot(m, name, base, height, b, angle=0., lift=0., leaves=4, w=(.176,.172,.140,.116)):
    root = np.array(base)
    def pt(x,y,z):
        return root + height*np.array([x*np.cos(angle)-y*np.sin(angle),x*np.sin(angle)+y*np.cos(angle),z])
    stem = [pt(0,0,-.09),pt(0,0,.18),pt(.063,0,.36),pt(.091,.032,.62)]
    skin = Skin('#7b6344',gradient('#6f9447',axis=(0,0,1),lo=root[2]+height*.1,hi=root[2]+height*.5))
    m.add(strip_decal(_wrap_part(name,*_tube_mesh(stem,height*np.array([.065,.052,.041,.025]),
          segs=6,samples=6,round_cap=0),skin,bone=b),bins=10))
    for j,(k,x,y,z,wd) in enumerate([(1,-.50,-.10,.66+lift,w[0]),(2,.68,.08,.50+lift,w[1]),
                                    (3,.36,.18,1.,w[2]),(3,-.15,-.18,.96,w[3])][:leaves]):
        leaf(m,name+str(j),stem[k],pt(x,y,z),(.55*x+np.sin(angle),-np.cos(angle),.44),wd*height,b)


SLIM = (.130,.128,.112,.096)                            # 背上小苗的叶子窄一点，叶和叶之间看得见缝
K = .98                                                # 尾叶大小


def fan(m):
    """尾巴：一整片掌状叶，中间一瓣最大，两边各两瓣错落着压在同一片上；叶面朝左前方、微微兜起，斜前方和侧面看最宽，正后方也不是一条线"""
    half = [(.024,-.020),(.058,-.006),(.104,.012),(.156,.066,1),(.112,.070),(.062,.070,1),(.108,.112),(.144,.190,1),(.098,.172),(.050,.142,1),
            (.071,.196),(.052,.262)]
    f = Blade([(0,-.05)]+half+[(0,.330,1)]+[(-q[0],)+q[1:] for q in half[::-1]],
              at=(0,.396,.456),dir=(.0,.66,1),face=(.60,-.80,0),thick=.036,rim=.011,puff_w=.035,cup=.14,bend=-10,size=K,grid=.045)
    lay = []
    k = lambda P: [(x*K,y*K) for x,y in P]
    for s in (-1,1):
        # 每一瓣各有一条中脉；瓣和瓣相接的地方压一道深色，看着是一片压着一片
        lay += [f.line('#3b693d',k([(s*.010,-.004),(s*.030,.062),(s*.051,.140)]),.0058,taper=False),
                f.line('#3b693d',k([(s*.016,-.010),(s*.040,.028),(s*.062,.070)]),.0050,taper=False),
                f.line('#a5c46d',k([(s*.022,.022),(s*.080,.100),(s*.134,.176)]),.0042),
                f.line('#a5c46d',k([(s*.024,-.010),(s*.084,.022),(s*.140,.058)]),.0036)]
        for v,x,y in [(.120,.030,.156),(.165,.046,.206),(.212,.038,.252)]:
            lay.append(f.line('#a5c46d',k([(0,v),(s*x*.55,(v+y)*.5+.004),(s*x,y)]),.0036))
    m.add(f.part('leaf.tail',Skin('#729d4e',f.along('#4a7a48',.34,-.05),f.along('#8db459',.5,1.),*lay,
                 f.line('#b3cc76',k([(0,-.01),(0,.15),(0,.312)]),.0055),f.edge('#456f3f',.005)),bone='tail1'))


def build():
    m = Mon('teabush',gait='quad',energy=.85,ear_soft=.55,habit='ear_flick',tail_wag=.72)
    quad_rig(m,hip=(0,.230,.392),chest=(0,-.158,.40),neck=(0,-.245,.555),
             top=(0,-.290,.818),legs=(.104,-.170,.272,.31),tail=[(0,.345,.455),(0,.520,.660)])
    c = Clay(k=.042)
    c.tube([(0,.224,.388),(0,.110,.388),(0,-.026,.390),(0,-.140,.392)],r=[.152,.146,.148,.156],
           ry=[.142,.146,.152,.160],bones=['body','spine2'],name='back')
    c.ell((0,-.196,.402),(.164,.156,.170),bone='spine2',name='chest')
    c.tube([(0,-.200,.440),(0,-.236,.555),(0,-.262,.625)],r=[.140,.126,.122],bone='neck',name='neck')
    c.ell((0,-.283,.692),(.137,.138,.130),bone='head',name='head')
    c.ell((0,-.322,.630),(.144,.124,.080),bone='head',name='chin')
    c.ell((0,-.350,.698),(.131,.082,.092),bone='head',name='brow',k=.030)      # 眉眼这一片往前推平：眼睛从正面、斜前方看都是正的
    c.tube([(0,-.370,.668),(0,-.462,.633)],r=[.086,.062],ry=[.070,.051],bone='head',name='nose')
    c.ell((.090,-.176,.36),(.076,.096,.128),bone='leg.fl',name='hip.fl',both=True,k=.034)
    pr = (.047,.062,.038)
    a = fore(c,x=.101,top=(-.172,.31),elbow=(-.172,.17),foot=-.172,r=(.066,.054,.049),paw=pr,k=.030,splay=.012)
    b = hind(c,x=.100,hip=(.244,.345),thigh=(.074,.106,.134),knee=(.260,.250),hock=(.334,.182),foot=.328,
             r=(.060,.050,.046),paw=pr,k=.028,splay=.018)
    mask = [(0,.548),(.070,.560),(.118,.592),(.142,.632),(.140,.672),(.112,.690),(.078,.700),(.050,.683),(.026,.660),(0,.654,1)]
    bib = [(0,.232),(.052,.244),(.092,.282),(.112,.340),(.116,.395),(.103,.440),(.118,.478,1),(.092,.466,1),(.094,.520),(.100,.580),(0,.60)]
    on = lambda pts: [tuple(q)+(w[3],) for q,w in zip(on_skin(c,[p[:3] for p in pts]),pts)]
    # 颊上两道往后弯的、前腿外侧一道往上挑的、背上三道绕过脊背的褐纹
    cheek = [on([(.150,-.362,.668,.003),(.155,-.320,.664,.013),(.155,-.280,.645,.013),(.150,-.252,.613,.003)]),
             on([(.150,-.347,.630,.003),(.155,-.318,.621,.0095),(.150,-.294,.600,.003)])]
    shin = [on([(.070,-.250,.166,.005),(.104,-.250,.184,.013),(.150,-.205,.212,.013),(.160,-.160,.236,.004)])]
    back = [on([(.034,y0,.58,.004),(.076,y0+.3*dy,.56,.012),(.118,y0+.75*dy,.50,.013),(.146,y0+dy,.455,.003)]) for y0,dy in [(-.045,.075),(.118,-.052),(.186,-.036)]]
    def coat(ctx,col):
        x,y,z = ctx.pos.T
        # 斜袜口一直绕到内侧，外面高里面低
        h = z-.42*(abs(x)-.10)-.012*np.sin(y*14)
        return mix(col,PAW,smoothstep(.1375,.1325,h)[:,None])
    sk = Skin(FUR,gradient('#3d7f52',axis=(0,0,-1),lo=-.34,hi=-.11,alpha=.62),
              gradient('#7dba69',axis=(0,0,1),lo=.755,hi=.84,alpha=.65),coat,
              patch(MILK,shape='front',poly=smooth_poly(mask,sym=True),c=(0,-.250,0),depth=.004),
              patch(MILK,shape='front',poly=smooth_poly(bib,sym=True),c=(0,-.235,0),depth=.001),
              patch('#c9d1a0',c=(0,-.40,.505),r=(.115,.08,.036),prim=[c.prim_id('neck'),c.prim_id('chest')],soft=.02,alpha=.75),
              patch(MILK,c=(0,.030,.248),r=(.128,.180,.050),prim=c.prim_id('back')),
              patch('#82bb68',shape='front',poly=smooth_poly([(0,.662),(.026,.672),(.036,.700),(.024,.730),(0,.738)],sym=True),c=(0,-.36,0),depth=.05),
              tiger_stripes('#a5826a',cheek,taper=False,samples=20),
              tiger_stripes(TAN,shin,taper=False,samples=20),
              tiger_stripes('#8f7560',back,taper=False,samples=20),
              strokes(INK,paw_toes(a,pr,n=1)+paw_toes(b,pr,n=1)+
                      [on_skin(c,[(p[0]+sx*pr[0],p[1]-pr[1]*fy,p[2]+pr[2]*fz) for sx,fy,fz in [(-1.0,.05,.0),(-.72,.52,.52),(0,.72,.76),(.72,.52,.52),(1.0,.05,.0)]]) for p in (a,b)],w=.0040))
    body = m.add(c.build('body',sk,tris=2080,voxel=.008,face=False))
    face(m,body,at=(0,-.412,.7075),gap=.0735,size=(.070,.066),tilt=0,style='bead',pupil=INK,
         iris='#4a2c20',rim=INK,mouth=None,cheek=None,skin_col=MILK)
    aim_eyes(m,lid_eye,(.066,.064),out=.34,cut=.60,slope=-.04,line=.17)
    for s in (-1,1):
        m.add(face_draw(body,(s*.050,-.400,.757),[
            ('fill',[(-.0205*s,-.008),(-.0165*s,.004),(.001*s,.0155),(.0175*s,.0165),(.0225*s,.006),(.010*s,-.007),(-.010*s,-.0145)],'#aa866d')],name='brow'+str(s)))
    m.add(face_draw(body,(0,-.516,.622),[
        ('line',[(-.074,.018),(-.066,.004),(-.044,-.007),(-.022,-.006),(0,.003),(.022,-.006),(.044,-.007),(.066,.004),(.076,.020)],.0065,INK),
        ('line',[(.070,.020),(.077,.021),(.082,.017)],.005,INK),
        ('line',[(0,.003),(0,.022)],.0045,INK),
        ('fill',[(-.031,.037),(-.018,.045),(.018,.045),(.031,.037),(.022,.022),(0,.014),(-.022,.022)],INK),
        ('fill',[(-.026,.036),(-.016,.041),(.016,.041),(.026,.036),(.018,.024),(0,.018),(-.018,.024)],'#8a5f50'),('oval',(-.005,.036,.012,.003),'#b98e7b')],n=10))
    e = Blade([(-.046,-.030),(.046,-.026),(.060,.024),(.050,.076),(.026,.122),(.004,.138),
               (-.022,.122),(-.050,.070),(-.058,.014)],at=(.104,-.238,.742),dir=(.52,.02,1),
              face=(.82,-1,.12),thick=.062,rim=.013,cup=.20,size=1.08,grid=.042)
    m.bone('ear.L','head',e.at(0,0),e.at(0,.130),both=True)
    m.add(e.part('ear.L',Skin(FUR,e.along('#6bb068',.4,1.),e.fill('#a7806d',[(-.034,.010),(-.018,.002),(-.004,.016),(.010,.000),(.034,.010),(.042,.050),(.026,.096),
           (.006,.120),(-.018,.100),(-.040,.050)],sides='front'),e.line('#c39a86',[(-.004,.040),(.008,.070),(.006,.098)],.014,sides='front')),
           bone='ear.L'),both=True)
    shoot(m,'sapling',(0,-.292,.812),.247,'head',.52)
    # 背上三棵：小、大、小排成一溜，叶子都朝斜前方摊开，一棵不挡一棵
    shoot(m,'bud',(-.050,.160,.516),.120,'body',.62,.05,3,w=SLIM)
    shoot(m,'sprig',(-.004,.228,.520),.164,'body',.77,.10,w=SLIM)
    shoot(m,'sprout',(.040,.290,.498),.098,'body',.92,.08,3,w=SLIM)
    fan(m)
    thin_decals(m)
    sink_rim([p for p in m.parts if p.name.startswith(('eye.', 'brow', 'mouth'))], .005)
    unfold(m)
    for p in m.parts:
        if p.name.startswith(('mouth','brow')): lift_decal(p,body)
    return bow(m,.158)
