# 小石团，浑圆的石壳连着鼓起的奶白下巴，四条小短腿交替落地
from kit import *

GREY, MILK, INK, ORE = '#9e9e9d', '#dedad9', '#362420', '#735246'
MASK = [(0,.117),(.211,.156),(.317,.25),(.355,.374),(.329,.498),
        (.25,.576),(.177,.598),(.079,.577),(0,.561)]


def build():
    m = Mon('stonebud', gait='quad', energy=.82, heaviness=1.36, plant=True,
            habit='look', tail_wag=.63, attack_style='lunge')
    quad_rig(m, hip=(0,.236,.312), chest=(0,-.196,.364), top=(0,-.142,.911),
             legs=(.215,-.205,.222,.27), tail=[(0,.431,.291),(0,.584,.334)])
    c = Clay(k=.058)
    c.bean([(.086,0,0),(.382,.489,.519),(.438,.488,.516),(.581,.445,.481,-.02),
            (.609,.441,.47,-.03),(.992,0,0,-.054)], bones=['body','spine2','head','head','head','head'], name='shell', w_blur=.017)
    c.ell((0,-.303,.438),(.401,.266,.284), k=.09, bone='head', name='chin')
    for bone,y in [('leg.fl',-.205),('leg.bl',.222)]:
        c.ell((.215,y,.162),(.11,.117,.163),both=True,bone=bone,name=bone,k=.037,crease=.26)
    c.ell((0,.473,.295),(.106,.108,.093),bone='tail1',name='tail',k=.038,crease=.24)
    # 按射线找石壳，斑点跨过顶、后腰和两侧，不在贴图切口截断
    marks = [(-.205,-.925,1,.09),(.2,-1.24,1,.041),(-.31,-1,.71,.029),(.515,-.504,1,.053),
             (.92,-.63,.64,.108),(1,-.62,.147,.041),(1,.04,.37,.084),(1,-.24,-.09,.07),
             (.88,-.52,-.39,.028),(.56,.85,.74,.055),(.8,.77,.45,.038),(.49,1,.11,.088),
             (.16,1,.24,.031),(-.16,1,.9,.093),(-.52,1,.68,.054),(-.7,1,-.12,.068),
             (-1,.35,.31,.1),(-1,.08,.08,.034),(-1,-.23,.76,.057),(-1,-.45,-.16,.062),
             (-.04,.24,1,.04),(-.83,-.38,.39,.031)]
    pts = [(*c.surface((0,0,.49),(x,y,z))[0],r) for x,y,z,r in marks]
    sk = Skin(GREY,spots(ORE,pts[::2],both=False,stretch=(1.1,1,.89)),
              spots(ORE,pts[1::2],both=False,stretch=(.88,1,1.16)),
              patch(MILK,shape='front',c=(0,0,0),depth=.03,poly=smooth_poly(MASK,sym=True),
                    prim=[c.prim_id('shell'),c.prim_id('chin')]),
              gradient('#816d67',axis=(0,0,-1),lo=-.235,hi=-.015,alpha=.45))
    body = m.add(c.build('body',sk,tris=3510,face=False))
    face(m,body,at=(0,-.5,.611),size=(.111,.154),gap=.177,style='bead',
         iris='#977367',pupil=INK,rim=INK,skin_col=GREY,mouth=None,cheek=None,blink=False)
    m.add(face_lids(m,body,(0,-.5,.611),size=(.139,.202),gap=.177,skin_col=GREY,line_col=INK))
    m.add(face_draw(body,(0,-.59,.497),[
        ('line',[(-.082,.012),(-.045,-.013),(-.006,-.017),(.034,-.006),(.078,.019)],.014,INK),
        ('line',[(.067,.033),(.078,.017),(.098,.009)],.014,INK)]))
    return m
