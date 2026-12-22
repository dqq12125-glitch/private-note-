# 夜光乌贼：八腕向外舒卷，节尾两面都有浅蓝星光
from kit import *
from kit.parts import _tube_mesh, _wrap_part
from mons.inkfish import BLUE, INK, mantle

LIGHT = '#98dcff'
TAIL = [(0,.18,.384),(.144,.321,.363),(.316,.391,.402),(.405,.403,.521),
        (.4,.395,.654),(.385,.394,.758),(.414,.415,.834)]
ARMS = [
    [(.109,-.128,.307),(.108,-.183,.168),(.161,-.236,.092),(.243,-.274,.068),(.277,-.305,.022)],
    [(.177,-.062,.337),(.228,-.081,.207),(.317,-.105,.158),(.422,-.113,.169),(.46,-.141,.11)],
    [(.195,.026,.364),(.26,.042,.262),(.373,.056,.272),(.484,.06,.336),(.562,.042,.275)],
    [(.073,.132,.321),(.075,.198,.227),(.057,.25,.155),(.062,.285,.115),(.118,.305,.095)]]


def sparkle(ctx,col):
    # 节缝由横切面界定，星芒从尾轴两侧向外投影
    x,y,z = ctx.pos.T
    def layer(c,d,blur=.003):
        a = aa_mask(d,blur)[:,None]
        col[:] = col*(1-a)+rgb(c)*a
    d = np.minimum(np.maximum(abs(x-.265+.46*(z-.384))-.004,z-.53),
                   np.maximum(abs(z-.586-.24*(x-.4))-.004,.22-x))
    layer(INK,d)
    for j in (2,3,5):
        u,v,w = TAIL[j]
        a = .78*(x-u)+.63*(y-v)
        b = z-w
        r = .047 if j!=5 else .034
        layer('#548bda',np.hypot(a,b)-r*.85,.04)
        layer(LIGHT,np.sqrt(abs(a)/r)+np.sqrt(abs(b)/r)-1.24,.08)
        for dx,dz in [(-.04,.038),(.038,-.028),(-.023,-.049)]:
            layer(LIGHT,np.hypot(a-dx,b-dz)-.007)
    return col


def suckers(ctx,col):
    # 吸盘沿腕腹排布，按表面法线选底面，随弯曲方向转动
    u = ctx.uv[:,0]
    d = np.hypot(.42*(u-.49-.17*np.round((u-.49)/.17)),.042*ctx.nrm[:,1])
    a = aa_mask(d-.012,.003)*(u>.38)*(u<.9)*smoothstep(.37,.82,-ctx.nrm[:,2])
    return mix(col,'#9cc9fb',a[:,None])


def build():
    m = Mon('nightsquid',gait='swim',hover=.12,energy=.81,tail_wag=.38,ear_soft=.64)
    body = mantle(m,True)
    m.bone('tail1','body',TAIL[0],TAIL[3])
    m.bone('tail2','tail1',TAIL[3],TAIL[-1])
    tail = limb(body,TAIL,[.099,.099,.105,.097,.073,.075,.057],bones=['tail1','tail2'],
                skin=Skin(BLUE,sparkle),name='tail',tris=495,until=.19)
    tail.glow = .34
    m.add(tail)
    fin = Puff([(-.059,-.039),(-.075,.052),(-.014,.127),(.099,.173),(.178,.16),
                (.133,.088),(.099,.002),(.035,-.035)],at=TAIL[-1],face=(.63,-.79,0),thick=.079,rim=.014)
    m.add(fin.part('tip',Skin(BLUE,fin.edge('#5a9ce1',.012),
          fin.line(INK,[(-.039,-.012),(-.014,.064),(.046,.118),(.136,.153)],.007),
          fin.fill(LIGHT,[(.014,.058),(.027,.081,1),(.031,.057),(.018,.034,1)])),
          bone='tail2',tris=183))
    for i,path in enumerate(ARMS):
        bone = 'fin.L' if i<2 else 'prop.L'
        if i in (0,2):
            m.bone(bone,'body',path[0],path[1],both=True)
        x,y,z = path[-1]
        skin = Skin(BLUE,gradient('#648edf',axis=(0,0,-1),lo=-.35,hi=-.1),
                    spots(INK,[(x,y-.024,z+.01,.012),(x-.02,y-.018,z+.039,.009),
                               (x,y+.023,z+.012,.013)],both=False),suckers)
        arm = _wrap_part(f'curl{i}.L',*_tube_mesh(path,[.049,.04,.034,.029,.027],segs=6,
                         samples=(12,12,13,8)[i],round_cap=.79),skin,bone=bone)
        m.add(arm,both=True)
    def flutter(cw):
        if cw.name in ('idle','walk','run','attack'):
            for f in range(1,cw.span+2):
                u = (f-1)/cw.span
                a = (6 if cw.name=='idle' else 14)*np.sin(2*np.pi*u)
                for s,b in [(1,'prop.L'),(-1,'prop.R')]:
                    add_turn(cw,b,f,(0,1,0),s*a)
    clip_tweak(m,flutter)
    return tex_dense(m,{'tail':1.3,'curl*':.77})
