# 钢角王，前倾的犀角、分节拳甲和两层展开的翅。四足承重，前钳独立挥击。
from kit import *
from kit.bird import add_lr
from kit.parts import _tube_mesh, _wrap_part
from mons.tinbeetle import BLUE, DARK, INK, PALE, ORANGE, WHITE, JOINT

from mons.buzzbee import X, Y, Z, air_hooks, spread, split_wing, both_wings, tip_bone

WING = {}
EDGE, GILT = '#ac6823', '#ffb737'
MASK = [(0,.43),(.099,.46),(.144,.505),(.141,.573),(.104,.596),(.056,.578),(0,.56)]


def paint(col, mask, color):
    t = mask[:,None]
    return col*(1-t)+rgb(color)*t


def shell(ctx,col):
    # 壳缝循着椭球经线，金线跨过肩背折向中缝，两边在同一坐标系里收口
    x,y,z = ctx.pos.T
    a = np.arctan2(abs(x)/.296,(y-.125)/.318)
    v = np.arcsin(np.clip((z-.484)/.346,-1,1))
    d = np.minimum(abs(x),.25*abs(a-1.44-.12*np.sin(v*2)))
    col = paint(col,aa_mask(d-.008,.003),JOINT)
    h = .217*(a-1.025-.18*np.sin(v*3))
    d = np.maximum(abs(h),np.maximum(-v-.66,v-1.33))
    for j,b in enumerate([-.45,.23,.92]):
        d = np.minimum(d,np.maximum(abs(.263*(v-b)+.36*h),np.maximum(h,-.097-h)))
    col = paint(col,aa_mask(d-.016,.002),EDGE)
    return paint(col,aa_mask(d-.011,.002),GILT)


def breast(ctx,col):
    x,y,z = ctx.pos.T
    u = abs(x)
    h = z-.43*u-.072*smoothstep(-.299,-.09,y)
    d = np.minimum(abs(h-.295),abs(h-.206))
    col = paint(col,aa_mask(np.minimum(d,u)-.007,.002),JOINT)
    for f in (.262,.374):
        line = abs(h-f+.07*np.minimum(u,.16)+.027*np.clip((u-.113)/.035,0,1))
        d = np.maximum(line,.039-u)
        col = paint(col,aa_mask(d-.015,.002),EDGE)
        col = paint(col,aa_mask(d-.011,.002),GILT)
    return col


def wings(m):
    root = (.162,-.046,.535)
    m.bone('wing.L','spine2',root,(.486,.044,.737),both=True)
    blade = [(-.023,-.028),(-.078,.092),(-.082,.231),(-.082,.384),
             (.009,.518),(.067,.356),(.089,.148),(.066,.052)]
    ribs = [[(.038,0),(.024,.129),(-.003,.167),(.017,.273),(-.021,.423)],
            [(-.063,.19),(-.045,.247),(-.071,.299)]]
    p,_ = bug_wing(blade,(.136,-.084,.533),(.82,.38,.94),(.65,-1,.04),veins=ribs,
            col=BLUE,vein=GILT,vein_w=.014,edge=DARK,edge_w=.012,thick=.083,
            rim=.014,bend=-17,cup=-.18,bone='spine2',name='blade.L',tris=158)
    # 鞘翅单给一根骨头（名字末尾是 tipL，左右才会自动换边），飞的时候往前掀开（收着的样子不变）
    m.bone('prop.case_tipL','spine2',(.136,-.084,.533),(.40,.04,.83))
    m.bone('prop.case_tipR','spine2',(-.136,-.084,.533),(-.40,.04,.83))
    p.bone = 'prop.case_tipL'
    add_lr(m,p)
    veins = [[(0,0),(-.016,.128),(.016,.272),(.006,.425)],
             [(-.01,.075),(-.06,.177),(-.086,.303)],
             [(-.047,.156),(.032,.19),(.088,.211)],
             [(.012,.27),(-.055,.317),(-.063,.368)],
             [(.003,.247),(.052,.306),(.073,.32)],
             [(0,.073),(.061,.125),(.097,.132)]]
    w,q = bug_wing([(-.022,-.019),(-.069,.121),(-.076,.286),(-.026,.408),
                    (.003,.431),(.033,.365),(.087,.225),(.089,.123),(.048,.051)],
            root,(1,.46,.47),(.68,-1,.51),veins=veins,col=PALE,vein=ORANGE,
            vein_w=.008,edge='#6192a3',edge_w=.006,thick=.032,rim=.007,
            bend=12,cup=.09,bone='wing.L',name='wing.L',tris=164)
    WING['d'], WING['n'] = tuple(q.M[:,1]), tuple(q.M[:,2])
    split_wing(w, q.local(w.v)[1]/q.len, 'wing.tipL', wrist=.5, soft=.18)
    tip_bone(m, 'wing.tipL', q.at(0,q.len*.5), q.at(0,q.len*.96))
    for part in both_wings(w):
        m.add(part)


def fly_horn(turn, t):
    """鞘翅掀起来，底下两片薄翅放平扇三下；六肢收在肚子下面，背和角稳稳的"""
    b = 3*t
    turn('root', loc=(0,0,.30+.028*math.sin(t)+.008*math.sin(b+2)))
    turn('body', (X,.05+.022*math.sin(t-.7)))
    turn('head', (X,-.05-.018*math.sin(t-1)))
    for side,s in (('L',1),('R',-1)):
        d0,n0 = WING['d'],WING['n']
        axis,ang = spread((s*d0[0],d0[1],d0[2]),(s*n0[0],n0[1],n0[2]),(s,.34,.22),(0,-.30,1))
        up = .36*math.sin(b)                                            # 往上只扇到翅鞘下面，不穿过去
        turn('wing.'+side, (axis,ang), (Y,-s*up), scale=(1.66,1.66,1.66))
        from mathutils import Vector
        d = Vector((s*d0[0],d0[1],d0[2])).normalized()
        cross = tuple(Vector((s*n0[0],n0[1],n0[2])).cross(d).normalized())
        turn('wing.tip'+side, (cross,-.36*math.sin(b-1.05)))
        # 后两下再把翅鞘抬高、往前掀一点，给薄翅让出地方
        turn('prop.case_tip'+side, (Y,s*(.16+.04*math.sin(b-.6))), (Z,-s*.55), (X,-.20), (Y,-s*.40), (Z,-s*.20))
        turn('arm.'+side, (X,.40+.05*math.sin(t-.9)))
        turn('leg.f'+side.lower(), (X,.55+.06*math.sin(t-1)))
        turn('leg.b'+side.lower(), (X,.80+.07*math.sin(t-1.4)))


def spike(m,name,pts,r,bone,pair=True,n=3,segs=6):
    geo = _tube_mesh(pts,r,segs=segs,samples=n,round_cap=0)
    part = _wrap_part(name,*geo,Skin(BLUE,root(JOINT,end=.22,soft=.12),
                      tip('#bdd6de',start=.78,soft=.2)),bone=bone)
    m.add(strip_decal(part,bins=12),both=pair)


def gauntlet(m):
    def chevron(ctx,col):
        x,y,z = ctx.pos.T
        a = np.arctan2(y+.31,abs(x)-.314)
        h = z-.235-.053*np.cos(2*a+2)-.017*np.sin(4*a)
        col = paint(col,aa_mask(abs(h)-.018,.002),EDGE)
        col = paint(col,aa_mask(abs(h)-.013,.002),GILT)
        return paint(col,aa_mask(z-.128,.002),JOINT)
    c = Clay(k=.01)
    c.tube([(.201,-.181,.49),(.284,-.242,.35),(.314,-.319,.174)],
           r=[.062,.063,.071],bone='arm.L')
    c.ell((.225,-.187,.484),(.108,.113,.094),bone='arm.L',name='pad')
    c.ell((.316,-.309,.226),(.095,.105,.147),rot=(-16,0,0),bone='arm.L',name='glove')
    skin = Skin(BLUE,chevron,band_layer(JOINT,(0,0,1),[(.397,.419),(.339,.352)]),
                patch(GILT,c=(.224,-.177,.567),r=(.12,.129,.065),edge_col=EDGE,edge_w=.004),
                patch(BLUE,c=(.224,-.177,.58),r=(.101,.108,.048)))
    m.add(c.build('arm.L',skin,tris=313,face=False,sym=False),both=True)
    for i,x in enumerate([.291,.356]):
        spike(m,f'talon{i}.L',[(x,-.353,.148),(x,-.387,.09),(x-.025,-.44,.053)],
              [.037,.028,.004],'arm.L',n=4)
    spike(m,'thumb.L',[(.249,-.315,.166),(.22,-.355,.137),(.234,-.391,.093)],
          [.029,.022,.004],'arm.L')
    for j,z in enumerate([.177,.269]):
        spike(m,f'barb{j}.L',[(.38,-.313,z),(.419,-.308,z+.025),(.442,-.303,z+.081)],
              [.036,.027,.003],'arm.L')


def build():
    m = Mon('ironhorn',gait='quad',energy=.77,heaviness=1.29,plant=True,attack_style='lunge',
            fx=[fx_buzz(['wing.L','wing.R'],hz=3,deg=7,clips=('idle','walk','attack'))])
    # 后肢跨在壳的两侧，比前足宽，分开布置腿骨
    m.bone('body',None,(0,.196,.367),(0,.0145,.392))
    m.bone('spine2','body',(0,.0145,.392),(0,-.167,.417))
    m.bone('head','spine2',(0,-.167,.417),(0,-.259,.78))
    legs = [('fl',.144,-.092),('bl',.227,.218)]
    for legid,x,y in legs:
        m.bone('leg.'+legid,None,(x,y,.254),(x,y-.014,0),both=True)
    m.bone('arm.L','spine2',(.197,-.168,.48),(.313,-.327,.156),both=True)
    c = Clay(k=.023)
    c.ell((0,.125,.484),(.296,.318,.346),bone='body',name='shell')
    c.ell((0,-.113,.364),(.237,.225,.236),bone='spine2',name='chest')
    c.ell((0,-.25,.616),(.204,.184,.186),bone='head',name='head')
    c.ell((0,-.346,.535),(.161,.126,.1),bone='head',name='jaw')
    for i,(legid,x,y) in enumerate(legs):
        leg(c,(x,y,.254),(x,y,0),r=(.075,.055),paw=(.078,.101,.044),
            knee=(x+.023,y-.041,.135),bone='leg.'+legid,k=.015)
        for j in (-1,1):
            spike(m,f'toe{i}{j}.'+legid,[(x+j*.031,y-.103,.041),(x+j*.046,y-.173,.014)],
                  [.034,.006],'leg.'+legid,n=2)
    def plates(ctx,col):
        for name,fn in [('shell',shell),('chest',breast)]:
            col = np.where((ctx.prim==c.prim_id(name))[:,None],fn(ctx,col),col)
        return col
    sk = Skin(BLUE,plates,patch(PALE,shape='front',c=(0,-.35,0),poly=smooth_poly(MASK,sym=True),
              depth=.05,edge_col=DARK,edge_w=.009),
              strokes(GILT,[[(.089,-.428,.694),(.121,-.358,.739),(.146,-.304,.749)]],
                      w=.014,depth=.146,prim=c.prim_id('head')),
              band_layer(JOINT,(0,0,1),[(.081,.092),(.158,.169)]))
    body = m.add(c.build('body',sk,tris=1540,face=False))
    face(m,body,style='bead',at=(0,-.416,.612),tilt=12,size=(.098,.103),gap=.104,
         iris=DARK,pupil=INK,rim=INK,mouth=None,cheek=None,skin_col=BLUE)
    eyes_paint(m,iris='#416581',pupil=INK,rim=INK,iris_r=.67,cut=.33,slope=.79,line=.205)
    a = [(-.103,.012),(-.061,-.003),(0,-.006),(.068,.002),(.107,.025)]
    b = [a[-1],(.076,-.026),(.024,-.048),(-.064,-.039),a[0]]
    m.add(lit(face_draw(body,(0,-.47,.532),[
          ('fill',a+b[1:-1],WHITE),('line',a,.008,INK),('line',b,.008,INK),
          ('line',[(.008,-.027),(.063,-.015),(.104,.018)],.004,INK),
          ('line',[(.095,.029),(.108,.026),(.116,.017)],.007,INK)],n=8),.76))
    spike(m,'horn',[(0,-.402,.618),(0,-.5,.713),(0,-.556,.863),(0,-.541,1.025)],
          [.067,.054,.03,.003],'head',False,10,10)
    spike(m,'hook',[(0,-.539,.81),(0,-.492,.829),(0,-.459,.89)],
          [.029,.023,.004],'head',False)
    for i,(y,z) in enumerate([(-.32,.744),(-.169,.753),(-.021,.766),(.123,.807),(.265,.753)]):
        spike(m,f'ridge{i}',[(0,y,z),(0,y+.009,z+.055),(0,y+.044,z+.12)],
              [.046,.033,.004],'head' if i<2 else 'body',False)
    gauntlet(m)
    wings(m)
    tex_dense(m,{'arm*':.85,'blade*':.76})
    return air_hooks(m, {'fly':(24,fly_horn)}, new=('wing.tipL','prop.case_tipL'))
