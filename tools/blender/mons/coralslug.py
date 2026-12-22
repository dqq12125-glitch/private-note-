# 珊瑚虫：卷身上的橙色斑点沿脊背向两侧错开，腹带兜到尾尖
from kit import *
from kit.parts import _tube_mesh, _wrap_part

VIOLET, CREAM, RED, INK = '#bd59bf', '#f7e6fc', '#ff8473', '#57204d'
BABY = [(0,-.127,.178,.163),(.16,-.097,.166,.158),(.228,.058,.183,.176),
        (.193,.228,.221,.198),(0,.316,.21,.168),(-.187,.257,.176,.151),
        (-.258,.101,.149,.135),(-.215,-.032,.119,.108),(-.134,-.058,.131,.069)]


def mottles(q,prim):
    # 由弧长和背线夹角定位置，斑点跨过纹理接缝时仍然连续
    points = []
    for i,f in enumerate(np.linspace(.15,.965,17)):
        t = q.tan(f)
        out = unit(np.cross(t,(0,0,1)))
        up = unit(np.cross(out,t))
        for j,angle in enumerate([78,33,-16,-66]):
            a = np.radians(angle+9*np.sin(i*3+j))
            r = q.rad(f)
            p = q.at(f)+r*(np.sin(a)*out+np.cos(a)*up)+t*.018*np.sin(j*2)
            points.append((*p,r*(.16+.076*np.sin(i*2.24+j*4))))
    return spots(RED,points,prim=prim,both=False,stretch=(1.13,1.03,.97))


def feet(m,body,queen):
    x = .192 if queen else .134
    foot = [(x,-.172,.161),(x+.015,-.201,.091),(x,-.263,.055)]
    m.bone('leg.L','body',foot[0],foot[-1],both=True)
    m.add(limb(body,foot,[.079,.071,.055],ry=[.065,.063,.055],bone='leg.L',
          skin=Skin(VIOLET,spots(RED,[(x+.078,-.188,.138,.018),(x+.067,-.213,.115,.011)],both=False)),
          tris=143 if queen else 236),both=True)
    talons(m,(x,-.303,.045),.019,'leg.L','toe')


def talons(m,base,r,bone,name,down=False):
    for j in range(-1,2):
        x,y,z = base
        p = np.array([x+j*r*1.62,y+.006*abs(j),z])
        d = np.array([.12*j,-.44,-.91] if down else [.15*j,-1,-.49])
        raw = _tube_mesh([p-d*.012,p+d*.006,p+d*.033],[r*.7,r,r*.24],segs=5,samples=3,round_cap=0)
        m.add(strip_decal(_wrap_part(f'{name}{j}.L',*raw,Skin(RED),bone=bone),bins=8),both=True)


def coral(m,coil,queen=False):
    m.bone('body',None,(0,-.09,.068),(0,-.155,.239))
    m.bone('spine2','body',(0,-.155,.239),(0,-.144,.416))
    m.bone('neck','spine2',(0,-.144,.416),(0,-.133,.602))
    m.bone('head','neck',(0,-.133,.602),(0,-.162,.82))
    q = Path(coil,n=100)
    tails,fs = q.pegs(m,'tail',.19,1.,3 if queen else 4,parent='body',h=.115)
    c = Clay(k=.044)
    q.tube(c,bones=q.split([(0,'body')]+list(zip(fs,tails)),48),n=26,name='coil')
    c.bean([(.014,0,0,-.15),(.189,.17,.158,-.174),(.274,.153,.142,-.177),
            (.47,.117,.119,-.121),(.609,.127,.116,-.159),(.7,0,0,-.145)],
            bones=['body','spine2','neck'],name='chest')
    s = .82 if queen else 1
    c.ell((0,-.186,.707),(.185*s,.166*s,.16*s),bone='head',name='head')
    c.ell((0,-.238,.648),(.173*s,.145*s,.094*s),bone='head',name='muzzle')
    if not queen:
        # 颈根两侧短圆的鳍芽贴着盘圈，根部融进前胸
        c.ell((.139,-.139,.316),(.061,.061,.037),bone='spine2',name='bud.L',both=True,k=.019)
    co,neck = c.prim_id('coil'),c.prim_id('chest')
    head = [c.prim_id('muzzle'),c.prim_id('head')]
    cheeks = [(0,.523),(.126,.582),(.17,.66),(.145,.717),(.087,.702),(.05,.718),(0,.703)]
    skin = Skin(VIOLET,tube_belly('#9e419f',q,[(0,(0,0,-1)),(1,(0,0,-1))],width=68,prim=co),
                tube_belly('#deb9e6',q,[(0,(0,0,-1)),(1,(0,0,-1))],width=58,prim=co),
                mottles(q,co),patch(CREAM,c=(0,-.294,.343),r=(.113,.24,.312),prim=[neck,co]),
                patch(CREAM,shape='front',c=(0,-.152,0),depth=.018,back_cut=-.26,prim=head,
                      poly=smooth_poly([(x*s,.707+(z-.707)*s) for x,z in cheeks],sym=True)),
                spots(RED,[(.119,-.12,.509,.026),(.128,-.172,.396,.033),(.114,-.089,.565,.011),
                           (.078,-.024,.451,.018),(.061,-.012,.524,.012)],prim=neck))
    if not queen:
        skin.layers.append(prim_color([c.prim_id('bud.L'),c.prim_id('bud.R')],'#a547a7'))
    body = m.add(c.build('body',skin,tris=1510 if queen else 2690,face=False,voxel=.012))
    face(m,body,at=(0,-.31,.726),style='bead',size=(.068*s,.105*s),gap=.089*s,iris='#963e82',
         pupil=INK,rim=INK,mouth=None,cheek=None,skin_col=VIOLET)
    eyes_paint(m,iris='#732761',pupil=INK,rim=INK,iris_r=.83,look=(-.2,-.135),
               cut=.74 if queen else None,slope=.4)
    shapes = [('line',[(j*.03,.017),(j*.021,.01)],.006,INK) for j in (1,-1)]
    if queen:
        shapes += [('line',[(-.05,-.009),(-.036,-.017),(0,-.009),(.036,-.017),(.05,-.009)],.006,INK)]
    else:
        shapes += [('oval',(0,-.035,.027,.03),INK),('oval',(0,-.036,.02,.023),'#ae4854'),
                   ('oval',(.004,-.044,.015,.012),RED)]
    m.add(face_draw(body,(0,-.36,.677),shapes))
    feet(m,body,queen)
    coil_anim(m,pegs=tails,side=1,drop=(78.,8.,0.),weights=(.35,.42,.23),ripple=.023)
    return body,tails[-1]


def build():
    m = Mon('coralslug',gait='slither',energy=.76,ear_soft=1.17,habit='ear_flick')
    body,_ = coral(m,BABY)
    ant = [(.071,-.222,.825),(.093,-.226,.911),(.106,-.268,.956),(.105,-.303,.966)]
    m.bone('ear.L','head',ant[0],ant[-1],both=True)
    m.add(limb(body,ant,[.023,.018,.028,.036],bone='ear.L',name='feel.L',skin=Skin(VIOLET,
               gradient('#d16ad1',lo=.91,hi=.987)),tris=253,voxel=.006),both=True)
    return m
