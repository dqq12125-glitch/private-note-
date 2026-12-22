# 苔藓熊，浅色短吻和小圆耳。苔垫从脊梁分两层搭到腰侧。
from kit import *

FUR, MILK, INK = '#a4c65d', '#f5f5d3', '#384923'
MOSS, SHADE = '#86aa4d', '#58793a'


def bear_ears(m, base, size, fur, inside, stroke):
    e = Puff([(0, -.59), (.82, -.32), (1, .56), (.66, 1.27), (0, 1.56),
              (-.72, 1.26), (-1, .58), (-.79, -.22)],
             at=base, dir=(.52, .07, 1), face=(.36, -1, .06), size=size,
             thick=size*1.1, rim=size*.25, cup=.17)
    m.bone('ear.L', 'head', base, e.at(0, 1.32*size), both=True)
    def oval(r):
        return [(size*r*np.cos(t), size*(.44+1.15*r*np.sin(t))) for t in np.arange(0, 6.28, .6)]
    m.add(e.part('ear.L', Skin(fur, e.fill(stroke, oval(.59), sides='front'),
          e.fill(inside, oval(.49), sides='front')), bone='ear.L', tris=153), both=True)


def nose(ink, col, z, s):
    return [('fill', [(x*s, z+y*s) for x,y in [(-.038,.006),(-.03,.018),(0,.021),(.03,.018),
             (.038,.006),(.023,-.011),(0,-.022),(-.023,-.011)]], ink),
            ('oval', (0,z+.004*s,.029*s,.012*s), col),
            ('oval', (-.009*s,z+.009*s,.012*s,.004*s), '#cccf9b')]


def moss(m):
    c = Clay(k=.023)
    c.ell((0,.117,.629), (.272,.358,.151), bone='body')
    # 两圈起伏错开，远侧同样保留叶丛和斑点
    for i, (a,xr,yr) in enumerate([(a,.259,.336) for a in np.linspace(.17, 2.69, 8)]):
        x, y = xr*np.sin(a), .117+yr*np.cos(a)
        r = .077+.014*np.sin(i*5)
        c.ell((x,y,.571-.061*np.cos(a)+.018*np.sin(i*4)), (r,r*1.19,r*.92),
              both=True, bone='body', name=f'hem{i}.L')
        if i%2:
            c.ell((x*.72,.117+(y-.117)*.68,.711-.033*np.cos(a)), (.092,.099,.074),
                  both=True, bone='body', name=f'cap{i}.L')
    def fringe(ctx, col):
        x,y,z = ctx.pos.T
        a = np.arctan2(x,y-.117)
        h = z+.058*np.cos(a)+.019*np.cos(17*a)
        t = smoothstep(.555,.566,h)[:,None]
        base = col*t+rgb(SHADE)*(1-t)
        rim = aa_mask(abs(h-.553)-.004,.002)[:,None]
        return base*(1-rim)+rgb(INK)*rim
    skin = Skin(MOSS, fringe, gradient('#b6d270', lo=.693, hi=.795),
                spots('#d1dd7d', [(.283,.17,.671,.028),(.211,.385,.601,.024),
                      (.14,.178,.781,.044),(.085,.474,.575,.022)], stretch=(1,1.3,.71)))
    m.add(c.build('moss', skin, tris=1090, face=False))
    for j, (base, aim, length) in enumerate([
            ((.153,.098,.741), (.58,.37,1), .17), ((.203,.333,.601), (.48,1,.33), .148),
            ((.299,.127,.659), (.49,.88,-.46), .133), ((.307,.194,.56), (.57,.28,-1), .144)]):
        m.add(leaf_part(base, aim, (1,-.41,.48), length=length, width=.59*length, thick=.036,
              col='#95b958', dark='#719446', vein=INK, veins=0, vein_w=.006, bend=12,
              bone='body', tris=75, name=f'leaf{j}.L'), both=True)


def build():
    m = Mon('mossbear', gait='quad', energy=.75, heaviness=.83, habit='ear_flick', ear_soft=.75)
    quad_rig(m, hip=(0,.27,.414), chest=(0,-.198,.45), top=(0,-.335,.93),
             legs=(.153,-.203,.294,.354))
    c = Clay(k=.056)
    c.tube([(0,.253,.404),(0,.029,.416),(0,-.193,.439)], r=[.275,.279,.263],
           ry=[.228,.238,.252], bones=['body','spine2'], name='torso')
    c.ell((0,-.315,.725), (.259,.244,.231), bone='head', name='head')
    c.ell((0,-.378,.654), (.248,.192,.159), bone='head', name='chin')
    c.ell((0,-.516,.628), (.152,.081,.115), bone='head', name='snout')
    c.ell((0,.505,.429), (.079,.081,.081), bone='body', name='tail')
    pr = (.089,.109,.064)
    f = leg(c,(.161,-.21,.374),(.153,-.218,0),r=(.119,.076),paw=pr,bone='leg.fl',k=.05)
    b = leg(c,(.156,.276,.376),(.153,.307,0),r=(.119,.078),paw=pr,bone='leg.bl',k=.05)
    skin = Skin(FUR, gradient('#799c49', axis=(0,0,-1), lo=-.35, hi=-.036, alpha=.44),
                patch(MILK, c=(0,-.512,.606), r=(.15,.235,.141)),
                patch(MILK, c=(0,-.115,.229), r=(.212,.54,.242), prim=c.prim_id('torso')),
                spots(MOSS, [(.274,-.107,.495,.038)], ring=SHADE, ring_w=.008),
                strokes(INK,paw_toes(f,pr,h=.75)+paw_toes(b,pr,h=.75),w=.007))
    body = m.add(c.build('body',skin,tris=1910,face=False))
    face(m,body,style='bead',at=(0,-.54,.74),size=(.068,.098),gap=.121,
         iris='#65783a',pupil=INK,rim=INK,mouth=None,cheek=None,skin_col=FUR)
    m.add(face_draw(body,(0,-.62,.629),nose(INK,'#6c8148',.064,1.08)+[
          ('line',[(-.084,.014),(-.068,-.008),(-.035,-.013),(0,.001),
                   (.03,-.014),(.068,-.01),(.084,.013)],.011,INK)], n=8))
    bear_ears(m,(.177,-.352,.856),.092,FUR,MILK,INK)
    moss(m)
    return tex_dense(m,{'moss':.9,'leaf*':.77})
