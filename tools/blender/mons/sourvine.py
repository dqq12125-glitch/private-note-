# 酸藤怪：头顶一朵层层铺开的大花（绿边花瓣、绿萼、花苞），肩上臂上各一簇叶子，尾巴尖抽出一片分叉叶
import math
from kit import *
from kit.motion import add_turn
from mons._mon63 import footing, blade, leaf_paint, claw, flat, ink, lids_over, trim_brow
MILK, INK, LIME, VEIN = '#fae7fb', '#562a21', '#9cbf50', '#536b33'

GRAPE = '#803a92'
MASK = [(0,.512),(.105,.534),(.172,.582),(.18,.635),(.138,.657,1),
        (.156,.72),(.109,.764),(.044,.75),(.037,.671,1),(0,.681)]
TAIL = [(0,.120,.268),(.078,.208,.202),(.176,.284,.172),(.268,.350,.184),
        (.340,.402,.232),(.380,.434,.306),(.380,.446,.396)]


def flower(m):
    """头顶的大花：外圈七片宽瓣铺在脑袋上、尖往下搭，瓣缝里露一圈绿萼；里圈五片往上翘，正中陷着一个小花苞"""
    m.bone('ear.L','head',(0,-.065,.824),(0,-.061,.978))
    O = np.array([0,-.060,0]); Z = np.array([0,0,1.])
    def petal(U,X,E,S):
        c = flat('#c063b6',len(U)); c = c+(rgb('#a14a9f')-c)*np.clip((.42-U)/.42,0,1)[:,None]*.8       # 靠花心深一点
        c = ink(c,'#7d3583',np.where(U<.66,np.abs(X)*.080*(1-.5*U),1.),.0042)                          # 正中一道深线
        for q in (-1,1):
            c = ink(c,'#8f4090',np.where((U>.08)&(U<.44),np.abs(X-q*(.30+.42*U))*.075,1.),.0026)       # 两边各一道短线
        return ink(c,LIME,E,.0085+.0075*np.clip((U-.35)/.45,0,1),.0012)                                # 一圈一样清楚的绿边，尖上宽一点
    green = leaf_paint('#8fb748',edge='#6b9440',vein='#4d7136',edge_w=.004,vein_w=.0035,w=.04,end=.9)
    dark = leaf_paint('#5b8a3c',edge='#83ad48',vein='#3a5a2c',edge_w=.0055,vein_w=.0030,w=.03,end=.8)
    def ring(n,phase,R,w,th,paint,name,M,K,cup,tilt=0.,c=O,u=None,dense=1.):
        # tilt：整圈往前低头几度（前面的瓣往下搭、后面的瓣立起来，正面看得见花心）
        t = np.radians(tilt); T = np.array([[1,0,0],[0,np.cos(t),-np.sin(t)],[0,np.sin(t),np.cos(t)]])
        for j in range(n):
            a = 2*np.pi*(j+phase)/n; d = np.array([np.sin(a),-np.cos(a),0])
            f = np.cos(a)
            P = np.array([d*r+Z*(z-dr*max(f,0)-bk*max(-f,0)) for r,z,dr,bk in R]); g = np.gradient(P,axis=0)
            fc = np.array([unit(np.cross(np.cross(q,Z+1e-3*d),q)) for q in g]); fc *= np.sign(fc@Z+1e-6)[:,None]
            for q in range(1,len(fc)):                                                               # 花苞往回收的那段别翻面
                fc[q] *= 1 if fc[q]@fc[q-1]>=0 else -1
            m.add(blade(f'{name}{j}',P@T.T+c,fc@T.T,w,th,paint,bone='ear.L',M=M,K=K,cup=cup,u=u,dense=dense))
    # 莲花：外圈七片往外张开、尖上翘；里面两层往上立；正中一个高高的绿花心
    ring(7,.5,[(.035,.884,0,0),(.100,.896,.012,0),(.172,.902,.028,.004),(.248,.934,.040,.008),(.296,.986,.048,.012)],
         [(0,.042),(.2,.082),(.45,.120),(.66,.112),(.83,.070),(.94,.028),(1,0)],[(0,.013),(.5,.014),(.85,.009),(1,.004)],petal,'petal',6,6,.14,
         u=[0,.28,.52,.72,.89,1.],dense=1.25)
    ring(7,0,[(.060,.876,.010,0),(.140,.872,.020,.004),(.226,.864,.030,.014),(.272,.858,.034,.024)],
         [(0,.030),(.45,.058),(.72,.042),(1,0)],[(0,.009),(.6,.009),(1,.004)],green,'sepal',5,4,-.2,dense=.8)
    C = np.array([0,-.062,.900])
    ring(6,0,[(.030,0,0,0),(.096,.036,0,0),(.158,.090,.004,0),(.184,.154,.010,.004)],
         [(0,.034),(.25,.066),(.52,.088),(.74,.066),(.90,.028),(1,0)],[(0,.012),(.5,.012),(.85,.008),(1,.004)],petal,'inner',6,6,.18,
         tilt=17,c=C,u=[0,.24,.46,.66,.86,1.],dense=1.2)
    ring(5,.5,[(.040,.020,0,0),(.076,.076,0,0),(.072,.136,0,0)],[(0,.026),(.4,.040),(.75,.024),(1,0)],[(0,.010),(.6,.009),(1,.004)],dark,'bud',4,4,.0,tilt=17,c=C,dense=.8)
    ring(3,0,[(.014,.050,0,0),(.040,.116,0,0),(.012,.178,0,0)],[(0,.028),(.4,.040),(.75,.024),(1,0)],[(0,.012),(.6,.010),(1,.004)],dark,'bud9',4,4,.0,tilt=17,c=C,dense=.8)


def leaves(m):
    """肩上、上臂外侧各一簇三片薄叶子：同一个根，朝外后方扇开，叶面斜对着前外侧，正面、侧面都看得见整片；肩上的跟着手臂走一半"""
    f = unit(np.array([.66,-.55,.51])); o = unit(np.array([.77,.64,0])); o = unit(o-f*(o@f)); up = np.cross(f,o)   # 叶面朝外转，侧面看得见整片
    paint = leaf_paint(LIME,edge='#6f9a42',vein='#41612f',dark='#7da646',edge_w=.0045,vein_w=.0034,ribs=2,w=.055,len_=.18)
    small = leaf_paint(LIME,edge='#6f9a42',vein='#41612f',dark='#7da646',edge_w=.0035,vein_w=.0030,w=.03,len_=.10)
    for name,root,rows,pt in [('leaf',(.200,-.022,.584),[(56,.196,.056),(14,.226,.062),(-24,.214,.057)],paint),
                              ('sprig',(.338,-.022,.392),[(56,.118,.035),(10,.130,.038),(-36,.114,.034)],small)]:
        root = np.array(root); big = name=='leaf'
        for i,(a,L,w) in enumerate(rows):
            a = np.radians(a); d = o*np.cos(a)+up*np.sin(a)
            pts = [root-d*.03,root+d*L*.35+f*L*.05,root+d*L*.72+f*L*.05,root+d*L-f*L*.05-(0,0,.010)]
            m.add(blade(f'{name}{i}.L',pts,f,[(0,.014),(.22,w*.80),(.45,w),(.70,w*.72),(.88,w*.30),(1,0)] if big else [(0,.010),(.25,w*.82),(.48,w),(.75,w*.62),(1,0)],
                        [(0,.010),(.5,.008),(1,.003)],pt,M=6 if big else 5,K=4,cup=.10,dense=1.,
                        **(dict(wt={'arm.L':.5,'body':.5}) if big else dict(bone='arm.L'))),both=True)


def tail(m,body):
    m.bone('tail1','body',TAIL[0],TAIL[2])
    m.bone('tail2','tail1',TAIL[2],TAIL[-1])
    sk = Skin(GRAPE,gradient('#622777',axis=(0,0,-1),lo=-.30,hi=-.12),spots(LIME,[(.250,.275,.170,.018),(.305,.325,.192,.013),(.200,.225,.180,.011),(.350,.365,.240,.012)],both=False))
    m.add(limb(body,TAIL,r=[.115,.104,.084,.062,.042,.026,.018],bones=['tail1','tail2'],
               skin=sk,name='tail',tris=250,reach=.004,until=.06))
    k = 1.30
    out = [(0,-.032),(-.045,.027),(-.102,.089),(-.114,.186,1),(-.071,.17),
           (-.088,.238),(-.034,.32),(.098,.429,1),(.067,.292),(.078,.256),
           (.049,.175),(.097,.196,1),(.088,.091),(.043,.034)]
    p = Puff([(q[0]*k,)+tuple(q[1:]) for q in out],at=(.380,.446,.366),dir=(-.06,.05,1),face=(.80,-.60,0),thick=.036,rim=.007,cup=.10)
    rib = [(0,-.02),(-.007,.081),(-.021,.19),(.017,.31)]
    sk = Skin(LIME,p.edge('#6f9a42',.012),p.line(VEIN,rib,.017),
              p.line(GRAPE,rib[:3],.011),
              p.line(VEIN,[(-.012*k,.089),(.044*k,.13),(.072*k,.162)],.006),
              p.line(VEIN,[(-.009*k,.071),(-.069*k,.104),(-.09*k,.137)],.006),
              p.line(VEIN,[(-.018,.19),(-.055,.225),(-.080,.245)],.005),
              p.line(VEIN,[(-.012,.215),(.040,.262),(.066,.300)],.005))
    m.add(flat_decal(p.part('tailLeaf',sk,bone='tail2',tris=164),p,112))


def belly_band(ctx,cur):                                       # 肚皮下沿一道浅紫的暗带，照原画
    x,y,z = ctx.pos.T
    inside = (((x/.172)**2+((z-.312)/.186)**2) < 1.) & (y < -.08)
    low = smoothstep(.98,1.06,(x/.19)**2+((z-.362)/.182)**2)
    return mix(cur,'#cbacdb',(inside*low)[:,None]*1.)


def feet(m):
    """粗腿，脚掌前面、外面三根带环纹的长爪"""
    x = .168; b = 'leg.L'
    f = Clay(k=.02)
    f.tube([(x,0,.240),(x+.006,-.004,.140),(x+.009,-.012,.065)],r=[.108,.094,.082],bone=b,name='leg')
    f.ell((x+.010,-.030,.040),(.094,.102,.040),bone=b,name='sole')
    sk = Skin('#7d3990',gradient('#64287a',axis=(0,0,-1),lo=-.13,hi=-.01),
              spots(LIME,[(x+.017,-.083,.178,.017),(x+.052,-.072,.140,.012),(x+.004,-.086,.122,.013),(x+.066,-.045,.175,.010)],stretch=(1,1.6,1.24),both=False))
    m.add(f.build('foot.L',sk,face=False,tris=140,sym=False,voxel=.0065),both=True)
    for i,(dx,dy,z) in enumerate([(-.058,-.190,0),(.056,-.204,0),(.162,-.102,0)]):
        p = np.array([x+.010,-.024,.040]); d = np.array([dx,dy,0.])
        pts = [p+d*.25,p+d*.58+(0,0,.006),p+d*.80-(0,0,.008),p+d*.93-(0,0,.020),p+d*1.08-(0,0,.0255)]
        m.add(claw(f'toe{i}.L',pts,[.035,.034,.028,.025,.010],'#7d3990','#8a4199','#4f1f62',bones=(b,b),rings=(.56,),segs=5,samples=4,ring_w=.032,bins=24,tip_at=.6),both=True)


def root_normals(arm,body):
    """埋在身子里的那一截胳膊根用它自己的法线：借来的身子法线在举手时会翻过去，胳肢窝里亮出一块白"""
    v = np.asarray(arm.v,float); g = np.zeros_like(v)
    for f in arm.f:
        q = v[list(f)]; k = sum(np.cross(q[i]-q[0],q[i+1]-q[0]) for i in range(1,len(q)-1))
        for i in f: g[i] += k
    n = np.asarray(arm.n,float); g = unit(g); g = g*np.where(np.sum(g*unit(n),1).mean()<0,-1,1)
    d = np.asarray(body._clay.eval(v),float); t = np.clip((-.001-d)/.004,0,1)[:,None]
    arm.n = unit(n*(1-t)+g*t).astype(np.float32)


def build():
    m = Mon('sourvine',gait='biped',energy=.96,tail_wag=.92,ear_soft=.45,
            arms_wide=True,habit='tail_wag',attack_style='swipe')
    m.bone('body',None,(0,0,.232),(0,-.012,.548))
    m.bone('head','body',(0,-.012,.548),(0,-.064,.837))
    m.bone('arm.L','body',(.194,0,.516),(.316,-.084,.21),both=True)
    m.bone('leg.L',None,(.162,0,.243),(.178,-.023,0),both=True)
    c = Clay(k=.025)
    c.ell((0,.002,.392),(.276,.232,.244),bone='body',name='belly')
    c.ell((0,-.062,.687),(.222,.191,.206),bone='head',name='head')
    c.ell((0,-.132,.605),(.199,.15,.105),bone='head',name='muzzle',k=.042)
    sk = Skin(GRAPE,gradient('#622777',axis=(0,0,-1),lo=-.41,hi=-.16),
              spots(LIME,[(*c.surface((0,y,z),(1,0,0))[0],r) for y,z,r in [(-.112,.735,.020),(-.104,.676,.015),(-.060,.708,.012),(-.052,.652,.010),(.119,.319,.014),(.152,.352,.011)]],stretch=(1,1,1.22)),
              patch(MILK,shape='front',c=(0,-.06,0),poly=smooth_poly(MASK,sym=True),depth=.02,prim=[c.prim_id('head'),c.prim_id('muzzle')]),
              patch(MILK,c=(0,-.19,.312),r=(.172,.18,.186),prim=c.prim_id('belly')),belly_band)
    body = m.add(c.build('body',sk,tris=824,face=False))
    feet(m)
    def fingers(h):
        for j in [-1,0,1]:
            h.tube([(.320+j*.036,-.082,.240),(.322+j*.046,-.088,.180+.008*abs(j)),
                    (.308+j*.054,-.123,.128+.018*abs(j))],r=[.031,.027,.011],bone='arm.L',k=.008)
        h.ell((.258,-.103,.23),(.023,.031,.045),bone='arm.L',k=.008)
    arm = limb(body,[(.184,0,.509),(.270,-.024,.421),(.322,-.061,.302),(.320,-.081,.250)],
               r=[.066,.077,.084,.066],skin=Skin(GRAPE,spots(LIME,[(.313,-.144,.328,.018),
               (.350,-.138,.296,.014),(.298,-.097,.43,.012)],both=False,stretch=(1,1.8,1.2))),
               more=fingers,tris=280,k=.015,voxel=.006,reach=.020,until=.30)
    root_normals(arm,body)
    m.add(arm,both=True)
    face(m,body,style='bead',at=(0,-.238,.68),size=(.082,.106),gap=.094,
         iris='#bf7544',pupil=INK,rim=INK,mouth=None,cheek=None,skin_col=MILK)
    eyes_paint(m,iris='#b36b41',pupil=INK,rim=INK,iris_r=.8,look=(-.09,-.07),cut=.51,slope=.69,line=.2)
    m.add(face_draw(body,(0,-.291,.583),[
        ('line',[(-.025,.048),(-.014,.041)],.006,INK),('line',[(.025,.048),(.014,.041)],.006,INK),
        ('fill',[(.034,-.004),(.065,.011),(.057,-.021)],INK),
        ('fill',[(.043,-.006),(.06,.004),(.055,-.014)],'#fffef4'),
        ('line',[(-.066,.011),(-.045,.001),(0,-.006),(.046,.001),(.074,.02)],.0065,INK)]))
    flower(m)
    leaves(m)
    tail(m,body)
    def keep_up(cw):                                          # 出招、挨打时花往后仰回来，不扣到额头上
        if cw.name in ('attack','hit','cast'):
            for f in range(1,int(cw.span)+2):
                add_turn(cw,'ear.L',f,(1,0,0),-(30. if cw.name=='attack' else 14.)*math.sin(math.pi*(f-1)/cw.span))
    clip_tweak(m,keep_up)
    trim_brow(m); lids_over(m,1.16,.003)
    return clip_tweak(m,footing(faint=.5,cast=.75))
