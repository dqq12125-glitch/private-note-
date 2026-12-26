# 仙人掌仔，头从花下的 0.85 到下巴 0.43，腿高 0.22、踝宽 0.12
from kit import *
from kit.parts import _tube_mesh, _wrap_part
from mons._mon55 import story_eye, blade_part, petal_img, wrap_patch, warm

GREEN, DARK, CREAM = '#a5c852', '#608938', '#eff2d6'
PINK, INK = '#f05c83', '#40271d'
BEIGE, HOT = '#d3c993', '#fbe39c'                       # 米色的暗面：亮处的、和被冷光压暗以后才对的


def freckles(points):
    return (spots('#834338', points, both=False, stretch=(1, 1, 1.18)),
            spots(PINK, [(x,y,z,r*.73) for x,y,z,r in points], both=False, stretch=(1, 1, 1.18)))


def blossom(m):
    # 六片宽圆的花瓣摊开，中间一个收紧的小花苞；从里到外同一种粉
    o = np.array((.115, -.099, .828))
    n = unit((.39, -.79, .63))
    u = unit(np.cross((0,0,1), n))
    v = np.cross(n, u)
    m.bone('ear.L', 'head', o-n*.042, o+n*.069)
    img = petal_img('#f4678e', '#d8507a', '#fb9bb6', '#6d1f36', edge=.13, tip_ink=.045)
    for j in range(6):
        a = 2*np.pi*(j+.27)/6
        d = u*np.cos(a)+v*np.sin(a)
        h = -.006*(j%2)                                      # 一片压一片，错开一点点
        T = np.array([0,.2,.42,.62,.79,.92,1.])
        path = [o+d*(.030+.140*t)+n*(h-.010+.056*np.sin(t*2.0)-.010*t) for t in T]
        nr = [unit(n*(1-.35*(1-t))-d*(.55*(1-t)-.12*t)) for t in T]
        m.add(blade_part(f'petal{j}', path, nr, [.022,.043,.0595,.0605,.047,.024,0], [.007,.010,.011,.010,.008,.005,0], img,
                         'ear.L', cup=.20, crease=.12, nv=4))
    # 花苞：外圈六瓣往里收，里圈三瓣再收一层，当中一颗芯把口堵住
    bud = petal_img('#f2668d', '#d64c77', '#fda9bf', '#7d2140', size=56, crease=(0,0), edge=.16, tip_ink=.12)
    for row, (cnt, rr, hh, wid) in enumerate([(6,(.034,.051,.050,.041),.046,.033),(3,(.014,.028,.026,.017),.062,.034)]):
        for j in range(cnt):
            a = 2*np.pi*(j+.5*row+.1)/cnt
            d = u*np.cos(a)+v*np.sin(a)
            path = [o+d*r+n*(.006+hh*t) for r,t in zip(rr,(0,.45,.82,1.))]
            m.add(blade_part(f'bud{row}_{j}', path, [-d, -d, -d+n*.2, -d+n*.4], np.array([.8,1.,.88,.36])*wid, [.005,.007,.006,.004],
                             bud, 'ear.L', cup=.42, nv=2, line=.26))
    m.add(strip_decal(_wrap_part('core',*_tube_mesh([o+n*.004,o+n*.044],[.036,.024],segs=7,samples=2,round_cap=.6),
                                 Skin('#d24a73'),bone='ear.L',line=0.)))


def steps(cw):
    # 踩地校正后给相邻帧的插值留余量，倒下沿用整身接地
    from kit.motion import _plant
    if cw.name=='faint':
        return
    if cw.name=='idle':
        # 闭合时多包住一点眼眶，避免两帧之间露出白边
        for name in ('lid.L','lid.R'):
            for slot in cw._data.get(name,{}).values():
                if slot['s'][0]>1.5:
                    slot['s']=(2.18,2.,2.18)
                    slot['l']=(0,slot['l'][1]+.001,0)
    _plant(cw)
    h={'walk':.005,'run':.004,'happy':.0033,'attack':.0038}.get(cw.name,0)
    if not h:
        return
    for f in range(1,cw.span+2):
        k=1 if cw.name in ('walk','run') else min(1,(f-1)/3,(cw.span+1-f)/3)
        rec=cw._slot('root',f)
        rec['l']=tuple(np.array(rec['l'])+cw.info.local_vec('root',(0,0,k*h)))


def build():
    m = Mon('cactuskid', gait='biped', habit='look', ear_soft=.43, tail_wag=.76,
            energy=.9, arms_wide=True, attack_style='swipe')
    m.bone('body', None, (0,0,.156), (0,0,.45))
    m.bone('head','body',(0,0,.45),(0,-.018,.84))
    m.bone('arm.L','body',(.122,0,.416),(.258,-.021,.235),both=True)
    m.bone('leg.L',None,(.123,0,.184),(.128,-.01,0),both=True)
    m.bone('tail1','body',(0,.107,.186),(0,.215,.172))
    c = Clay(k=.032)
    c.bean([(.107,0,0),(.222,.171,.154),(.28,.168,.151),(.407,.132,.119),(.531,0,0)],
           bone='body',name='body')
    c.ell((0,-.013,.636),(.225,.207,.215),bone='head',name='head')
    c.ell((0,-.092,.532),(.213,.152,.112),bone='head',name='jaw',k=.05)
    c.tube([(.111,.008,.184),(.129,0,.124),(.13,-.009,.047)],r=[.079,.071,.061],
           bone='leg.L',both=True,name='leg.L')
    c.ell((.13,-.043,.036),(.085,.095,.036),bone='leg.L',both=True,k=.013,name='paw.L')
    for j in [-1,0,1]:
        c.cone((.13+.044*j,-.082,.026),(.13+.072*j,-.158+.030*abs(j),.017),.031,.012,round=.008,
               bone='leg.L',both=True,k=.008,name=f'toe{j}.L')
    mask=[(0,.122),(.100,.158),(.138,.277),(.112,.390),(.106,.470),(0,.50)]
    lip=[(0,.40),(34,.40),(58,.42),(68,.47),(67,.530),(54,.566),(39,.573),(24,.566),(12,.580),(0,.573)]
    face_prims=[c.prim_id('head'),c.prim_id('jaw')]
    pts=[]
    for a,z,r in [(-.48,.765,.023),(-.27,.722,.012),(-.69,.741,.009),
                  (1.26,.668,.021),(1.08,.603,.014),(1.36,.538,.018),
                  (2.24,.696,.014),(2.45,.761,.021),(-2.12,.57,.017),(-1.82,.742,.016)]:
        p,_=c.surface((0,-.013,z),(np.sin(a),-np.cos(a),0))
        pts.append((*p,r))
    for s in [-1,1]:
        for x,z,r in [(.168,.164,.019),(.144,.122,.014)]:
            p,_=c.surface((s*x,0,z),(0,-1,0))
            pts.append((*p,r))
    def ribs(ctx,col):
        x,y,z=ctx.pos.T
        d=np.abs(np.sin(3*np.arctan2(x,.013+y)+1.48))
        t=aa_mask(np.maximum((d-.085)*.06,.69-z),.003)[:,None]
        return col*(1-t)+rgb(DARK)*t
    skin=Skin(GREEN,gradient(DARK,axis=(0,0,-1),lo=-.47,hi=-.02,alpha=.32),ribs,
              patch(CREAM,shape='front',c=(0,0,0),poly=smooth_poly(mask,sym=True),depth=.015,prim=c.prim_id('body')),
              wrap_patch(CREAM,face_prims,-.013,lip),
              warm(CREAM,BEIGE,HOT,zones=[lambda P:np.maximum(P[:,2]-.47,.414+.10*np.abs(P[:,0])-P[:,2]),
                                          lambda P:P[:,2]-.150+.8*P[:,0]**2/.14]),
              *freckles(pts),strokes(INK,[[(x,-.148,.008),(x,-.136,.04),(x,-.098,.061)]
                                          for x in [.104,.156]],w=.005,depth=.042))
    body=m.add(c.build('body',skin,tris=2180,voxel=.008,face=False))
    face(m,body,style='bead',at=(0,-.214,.628),gap=.1,size=(.082,.103),iris=DARK,pupil=INK,
         rim=INK,cheek=None,mouth=None,skin_col=GREEN)
    eyes_paint(m,story_eye,iris='#7b5532',hi='#a07a49',pupil='#38231a',rim=INK)
    m.add(face_draw(body,(0,-.246,.547),[
        ('line',[(-.05,.007),(-.032,-.006),(0,-.012),(.031,-.005),(.051,.012)],.009,INK),
        ('line',[(.044,.015),(.052,.013),(.061,.006)],.008,INK)]))
    def digits(a):
        # 三根收尖的手指，朝下微微张开
        for q,e in [((.228,-.042,.254),(.212,-.056,.212)),((.248,-.026,.240),(.250,-.034,.194)),((.264,-.004,.254),(.280,-.004,.214))]:
            a.cone(q,e,.026,.009,round=.006,k=.007,bone='arm.L')
    arm=limb(body,[(.118,.003,.404),(.192,0,.350),(.238,-.012,.285),(.250,-.022,.240)],
             r=[.043,.060,.056,.037],bone='arm.L',more=digits,until=.001,voxel=.0055,tris=330,
             skin=Skin(GREEN,*freckles([(.182,-.055,.379,.016),(.214,-.066,.312,.017)]),
                       strokes(DARK,[[(.205,-.055,.378),(.241,-.060,.330),(.262,-.050,.262)],[(.165,-.055,.352),(.190,-.066,.300),(.212,-.060,.252)]],
                               w=.006,depth=.036)))
    arm.n=arm._clay.grad(arm.v)
    m.add(arm,both=True)
    for j,(x,z) in enumerate([(.205,.389),(.258,.339)]):
        p,_=surface_at(arm,(x,0,z),(.32,1,.24))
        mesh=_tube_mesh([p-(.013,.013,.012),p+(.015,.016,.015)],[.023,.004],segs=7,samples=3,round_cap=0)
        m.add(strip_decal(_wrap_part(f'bud{j}.L',*mesh,Skin(PINK),bone='arm.L')),both=True)
    tail=m.add(limb(body,[(0,.108,.182),(0,.150,.165),(0,.186,.160),(0,.217,.176)],
               r=[.050,.036,.018,.002],bone='tail1',name='tail',until=.001,voxel=.006,skin=Skin(GREEN),tris=150,
               more=lambda a:a.cone((0,.100,.165),(0,.117,.100),.043,.004,round=.004,k=.014,bone='tail1')))
    tail.n=tail._clay.grad(tail.v)
    blossom(m)
    def nod(cw):
        if cw.name=='attack':
            # 侧身亮刺，随后用近侧手臂向前戳
            for f in range(1,cw.span+2):
                t=(f-1)/cw.span
                push=np.sin(np.pi*np.clip((t-.27)/.55,0,1))**2
                add_turn(cw,'head',f,(1,0,0),-29*push)
                cw.set(f,'arm.L',rot=[((1,0,0),-2.01*push),((0,0,1),-.26*push)])
                cw.set(f,'arm.R',rot=[((1,0,0),.71*push)])
    return clip_tweak(clip_tweak(m,nod),steps)
