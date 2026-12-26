# 夏阳鹿，身架和春芽鹿同一副；长耳上半截金黄，火苗形的枝角从草帽前沿伸出，帽顶三个金尖
from kit import *
from kit.parts import _tube_mesh, _wrap_part
from mons.springdeer import family, bow

GOLD, BAND = '#fdcd64', '#e6613d'
CY = -.256                                              # 帽子中心
TILT, DROOP = .125, .10                                 # 帽檐前高后低、两边往下的软弧


def flat(x, y):
    return -TILT*(y-CY) - DROOP*np.maximum(np.abs(x)-.09, 0)**2/.10


def build():
    m = family('summerdeer','#ff8c6d','#ffe9cb','#eaa39c','#ffe2c3',GOLD,'#d9553f')
    # 帽子是一条转一圈的截面：薄帽檐、圆拱帽冠；红带只在帽冠根上一圈
    prof = [(.716,0),(.720,.125),(.713,.190),(.718,.199),(.726,.190),(.735,.136),
            (.771,.133),(.803,.123),(.832,.100),(.852,.064),(.862,0)]
    def paint(ctx, col):
        x, y, z = ctx.pos.T
        z = z - flat(x, y)
        r = np.hypot(x, (y-CY)/.94)
        col = mix(col, '#ffc36e', (smoothstep(.724,.719,z)*smoothstep(.199,.192,r))[:,None])        # 帽檐底下暗一层
        on = smoothstep(.1395,.1375,r)
        col = mix(col, '#b8492f', (on*smoothstep(.7345,.7365,z)*smoothstep(.7735,.7715,z))[:,None])
        return mix(col, BAND, (on*smoothstep(.7385,.7405,z)*smoothstep(.7695,.7675,z))[:,None])
    hat = lathe_part('hat', Skin(GOLD, paint, gradient('#ffdd86',axis=(0,0,1),lo=.80,hi=.87,alpha=.6)),
                     prof, c=(0,CY), sy=.94, segs=24, bone='head')
    hat.v[:,2] += flat(hat.v[:,0], hat.v[:,1])
    m.add(hat)
    # 帽顶三个尖：中间高，两边矮一点往外撇
    for j,(x,z,h,lean) in enumerate([(0,.844,.080,0.),(.047,.836,.062,.14)]):
        a = np.array([x,CY-.006,z]); d = unit(np.array([lean,-.02,1.]))
        mesh = _tube_mesh([a,a+d*h*.5,a+d*h],[.024,.014,.002],segs=6,samples=3,round_cap=0)
        m.add(strip_decal(_wrap_part('spike%d%s'%(j,'.L' if x else ''),*mesh,Skin('#ffd36a'),bone='head',line=.8),bins=4),both=x>0)
    # 枝角：橙黄到亮黄，每根小枝都带卷，越往外越往后扫
    def back(x, y, z):
        return x*.84+.006, y+.04*max(0.,z-.80)+.62*max(0.,x-.185), z
    paths = [
        [(.080,-.352,.742,.026),(.125,-.352,.838,.023),(.203,-.335,.89,.021),
         (.211,-.323,.975,.018),(.253,-.311,1.032,.016),(.239,-.300,1.092,.004)],
        [(.181,-.336,.869,.02),(.252,-.340,.841,.015),(.306,-.332,.861,.013),(.350,-.330,.851,.003)],
        [(.207,-.326,.928,.017),(.267,-.304,.925,.016),(.315,-.295,.964,.012),(.363,-.290,.979,.003)],
        [(.128,-.35,.837,.016),(.106,-.378,.887,.014),(.116,-.388,.936,.004)]]
    for j,path in enumerate(paths):
        path = [back(*v[:3])+(v[3],) for v in path]
        mesh = _tube_mesh([v[:3] for v in path],[v[3] for v in path],segs=6,samples=2*len(path)+2,round_cap=0)
        sk = Skin('#f7b049',tip('#ffd45c',start=.12,soft=.51),glow=.16)
        m.add(strip_decal(_wrap_part('flame%d.L'%j,*mesh,sk,bone='head'),bins=18),both=True)
    tex_dense(m,{'hat':1.3,'ear*':1.06})
    return bow(m,.119)
