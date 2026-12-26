# 酸莓球：圆莓果底下长一圈带环纹的根爪，头顶四片尖叶子翻开，中间抽一根嫩芽
from kit import *
from kit.paint import aa_mask
from kit.parts import _tube_mesh, _wrap_part
from mons._mon63 import footing, blade, leaf_paint, claw, lids_over

PLUM, MILK, INK = '#b350a9', '#fae7fb', '#562a21'
LIME, LEAF, VEIN = '#9cbf50', '#80a644', '#536b33'
# 脸和肚皮的浅色块（右半边）；最底下一直画到肚子底下，边缘才不会在贴地处断成碎点
MASK = [(0,.02),(.128,.05),(.190,.17),(.194,.286),(.131,.39,1),
        (.194,.444),(.197,.537),(.164,.611),(.109,.65),(.051,.642),(0,.596,1)]


def freckles(c, rows):
    # rows = (绕身子转多少度：0 正前、90 侧面、180 正后，高, 半径)；从外面射到表面上量中心
    pts = []
    for a,z,r in rows:
        a = np.radians(a)
        p,_ = c.surface((0,0,z),(np.sin(a),-np.cos(a),0))
        pts.append((*p,r))
    return spots(LIME,pts,stretch=(1,1,1.22))


# 每边四根根爪：从莓果下沿的边底下伸出来，细、有节，往外一撇就踩地（横着不超出莓果最宽的地方），正前那根分叉
CLAWS = [[(.052,-.112,.088),(.088,-.188,.082),(.104,-.224,.056),(.109,-.250,.031),(.105,-.274,.023),(.095,-.298,.015)],
         [(.124,-.056,.088),(.200,-.092,.084),(.234,-.108,.058),(.254,-.116,.032),(.270,-.121,.023),(.289,-.126,.015)],
         [(.118,.062,.088),(.190,.100,.084),(.223,.119,.058),(.241,.132,.032),(.255,.143,.023),(.271,.157,.015)],
         [(.042,.112,.088),(.076,.190,.082),(.090,.224,.056),(.098,.246,.031),(.106,.263,.023),(.115,.284,.015)]]
FORK = [(.108,-.236,.046),(.124,-.258,.028),(.138,-.270,.022),(.156,-.286,.014)]


def claws(m):
    for i,pts in enumerate(CLAWS+[FORK]):
        f = i==4
        m.add(claw(f'claw{i}.L',pts,[.024,.023,.022,.012] if f else [.034,.034,.029,.0255,.0255,.012],'#a349a0','#b153ab','#6a2b73',
                   split=(-.2,-.1),rings=(.52,) if f else (.40,.60,.79),segs=6,samples=4 if f else 7,ring_w=.045 if f else .022,bins=20 if f else 40,tip_at=.6),both=True)


def belly_shade(ctx, col):
    # 肚皮最底下一弯淡紫的影子
    x,y,z = ctx.pos.astype(float).T
    k = aa_mask(z-.142-.55*x*x,.003)*(abs(col-rgb(MILK)).sum(1)<.05)
    col = col+(rgb('#dcc0e6')-col)*k[:,None]
    u = np.clip((-.62-ctx.nrm[:,2].astype(float))/.10,0,1)*(z<.12)                 # 贴地的底面收回皮色
    return col+(rgb('#8f3b91')-col)*u[:,None]


def build():
    m = Mon('sourberry',gait='biped',energy=1.02,habit='ear_flick',ear_soft=.78,
            arms_wide=True,attack_style='lunge')
    m.bone('body',None,(0,0,.122),(0,0,.424))
    m.bone('head','body',(0,0,.424),(0,-.012,.732))
    m.bone('arm.L','body',(.206,-.051,.39),(.258,-.165,.25),both=True)
    m.bone('leg.L',None,(.13,0,.136),(.15,-.01,0),both=True)
    c = Clay(k=.035)
    c.bean([(.040,0,0),(.060,.170,.152),(.096,.238,.214),(.150,.270,.242),(.222,.283,.253),(.3,.281,.254),
            (.43,.236,.224),(.536,.234,.212,-.012),(.635,0,0)],bones=['body','head'],name='core')
    c.ell((0,-.011,.515),(.233,.217,.22),bone='head',name='dome')
    c.ell((0,-.076,.481),(.241,.176,.13),bone='head',name='chin')
    for i,pts in enumerate(CLAWS):
        c.tube(pts[:3],r=[.040,.040,.031],bone='body',both=True,k=.020,name=f'root{i}.L')
    P0 = [c.prims[c.prim_id(n)] for n in ('core','dome','chin')]; P1 = [q for q in c.prims if str(q.name).startswith('root')]

    def skirt(ctx, col):
        # 根爪鼓的包盖在肚皮的浅色上面，边照两块形状的交线走
        p = ctx.pos.astype(np.float32); k = np.zeros(len(p)); on = np.where(p[:,2]<.17)[0]
        if len(on):
            near = np.min([np.asarray(q.eval_fn(p[on]),float) for q in P0],0); far = np.min([np.asarray(q.eval_fn(p[on]),float) for q in P1],0)
            k[on] = aa_mask(far-near,.0025)
        base = rgb('#a349a0')
        return col+(base-col)*(k*(abs(col[:,1]-rgb(PLUM)[1])>.25))[:,None]
    skin = Skin(PLUM,gradient('#923c93',axis=(0,0,-1),lo=-.37,hi=-.08),
                freckles(c,[(62,.665,.020),(84,.640,.012),(74,.590,.011),
                             (104,.392,.022),(97,.338,.013),(118,.326,.014),
                             (146,.300,.011),(152,.256,.019),(141,.216,.012),
                             (140,.668,.021),(158,.640,.010),(133,.598,.013)]),
                patch(MILK,shape='front',c=(0,0,0),poly=smooth_poly(MASK,sym=True),depth=.045),belly_shade,skirt)
    body = m.add(c.build('body',skin,tris=1760,face=False))
    # 腰上头和身子匀着弯，后背不会折出一道深沟
    z = np.asarray(body.v,float)[:,2]; y = np.asarray(body.v,float)[:,1]
    bk = np.clip((y+.12)/.18,0,1); h = np.clip((z-.295-.035*bk)/(.150+.09*bk),0,1); h = h*h*(3-2*h)     # 前面弯在下巴缝里，嘴不变形；后面摊宽
    P = np.asarray(body.v,float); S = lambda t: np.clip(t,0,1)**2*(3-2*np.clip(t,0,1))
    f = .7*S((.112-P[:,2])/.06)*S((np.hypot(P[:,0],P[:,1])-.185)/.05); side = np.clip(P[:,0]/.05*.5+.5,0,1)   # 根上鼓的包跟着爪子动一半
    body.w = {k:v.astype(np.float32) for k,v in {'body':(1-h)*(1-f),'head':h*(1-f),'leg.L':f*side,'leg.R':f*(1-side)}.items()}; body.bone = None
    claws(m)
    m.add(limb(body,[(.202,-.044,.402),(.243,-.098,.348),(.263,-.146,.292),(.258,-.172,.244)],
               r=[.040,.045,.041,.021],bone='arm.L',skin=Skin(PLUM),tris=176,voxel=.0065),both=True)
    face(m,body,style='bead',at=(0,-.23,.544),size=(.098,.111),gap=.097,iris='#c77244',
         pupil=INK,rim=INK,mouth=None,cheek=None,skin_col=MILK)
    eyes_paint(m,iris='#b86a40',pupil=INK,rim=INK,iris_r=.8,look=(-.07,-.06))
    m.add(face_draw(body,(0,-.25,.480),[
        ('oval',(0,0,.021,.024),INK),('oval',(0,0,.014,.017),'#ab513f'),
        ('oval',(.002,-.006,.012,.009),'#f7a37b')]))
    # 果蒂：前后两片贴着额头挂下来，左右两片往外伸、尖往上翘
    for j,(a,L,drop,lift,w) in enumerate([(0,.146,.094,0,.066),(90,.150,.050,.040,.070),(180,.146,.088,0,.066),(270,.150,.050,.040,.070)]):
        a = np.radians(a); d = np.array([np.sin(a),-np.cos(a),0]); o = np.array([0,-.014,0])
        pts = [o+d*r+(0,0,z) for r,z in ((.004,.752),(L*.36,.757),(L*.70,.757-drop*.52),(L*.98,.757-drop+lift*.5))]
        pts.append(pts[-1]+d*(.012 if not lift else .034)+(0,0,-.034 if not lift else .026))
        face_ = [np.array([0,0,1.]),d*.25+(0,0,1),d*.75+(0,0,.8),d*(1.1 if not lift else .3)+(0,0,.5 if not lift else 1),d*(1.2 if not lift else -.3)+(0,0,.25 if not lift else 1)]
        m.add(blade(f'cap{j}',pts,face_,[(0,.030),(.22,w*.92),(.42,w),(.66,w*.74),(.86,w*.32),(1,0)],[(0,.013),(.5,.0125),(.85,.008),(1,.004)],
                    leaf_paint(LIME,edge='#6f9140',vein=VEIN,dark=LEAF,edge_w=.0035,vein_w=.0030,w=w,end=.72,side=1 if j%2 else -1),
                    bone='head',M=8,K=8,cup=-.42 if lift else -.2,dense=1.2))
    m.bone('ear.L','head',(0,-.014,.722),(.119,-.003,.922))
    stalk = [(0,-.015,.730),(.015,-.015,.797),(.05,-.013,.85),(.09,-.006,.897)]
    m.add(strip_decal(_wrap_part('stalk',*_tube_mesh(stalk,[.022,.016,.013,.012],segs=6,samples=7),
                                 Skin('#84a542'),bone='ear.L'),bins=10))
    p = Puff([(.038,.089),(.039,.162),(.086,.22),(.173,.251),(.301,.241,1),
              (.261,.191),(.211,.124),(.133,.091)],at=(0,-.012,.733),dir=(0,0,1),
             face=(.26,-1,0),thick=.046,rim=.010,cup=.08)
    m.add(p.part('sprout',Skin(LIME,p.edge('#73943c',.013),
                 p.line(VEIN,[(.042,.104),(.109,.165),(.197,.207)],.009)),bone='ear.L',tris=350))
    lids_over(m,1.06,.002)
    return clip_tweak(m,footing(faint=.45,cast=.7,legs={'walk':.18,'run':.22,'happy':.5,'attack':.4,'cast':.5}))
