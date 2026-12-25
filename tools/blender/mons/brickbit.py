# 砖块仔：圆墩墩一只，额顶一块灰斑带两道细纹，身子后侧各两道往上挑的短纹
from kit import *
from mons._mon63 import footing, lids_over, oval_eye

RUST, PEACH, INK, GREY = '#bb6647', '#ffcfaf', '#4b231d', '#9d9086'
MASK = [(0,.050),(.090,.056),(.178,.092),(.252,.165),(.292,.255),(.305,.34),(.270,.444),(.216,.516,1),
        (.276,.587),(.292,.682),(.256,.775),(.188,.838),(.100,.830),(.070,.760),
        (.052,.700),(.028,.672),(0,.668)]


def stripes_on_clay(ctx, col):
    x,y,z = ctx.pos.astype(float).T
    x = abs(x)
    def mark(d):
        t = aa_mask(d,.003)[:,None]
        col[:] = col*(1-t) + rgb(GREY)*t
    # 顶上：中间一大块，前后各收成一个钝尖；两边各一道短细纹
    a = np.arctan2(y+.032,z-.63)
    mark((x/.108+np.abs((a-.10)/1.16)**1.7-1)*.075)
    mark((np.hypot((x-.150-.02*a)/.021,(a-.16)/.66)-1)*.021)
    # 身侧：从手臂后面起头，一路往背上挑，两头都尖
    b = np.arctan2(y,x)
    for b0,zc,h,w in [(.22,.655,.56,.036),(.22,.560,.50,.033)]:
        u = (b-b0)/h
        mark((np.abs((z-zc-.75*(y-.36*np.sin(b0)))/w)+np.abs(u)**1.8-1)*.026)
    return col


def shade(ctx, col):
    # 肚皮最底下一弯深一点的影子；贴地的一圈收回皮色
    x,y,z = ctx.pos.astype(float).T
    k = aa_mask(z-.175-.42*x*x,.003)*(abs(col-rgb(PEACH)).sum(1)<.05)
    col = col+(rgb('#dc9d7e')-col)*k[:,None]
    u = aa_mask(z-.088,.003)
    return col+(rgb('#984c35')-col)*u[:,None]


def build():
    m = Mon('brickbit', gait='biped', habit='look',  energy=.86,
            attack_style='lunge', tail_wag=.75, arms_wide=True)
    m.bone('body',None,(0,0,.15),(0,0,.50))
    m.bone('head','body',(0,0,.50),(0,-.036,.967))
    m.bone('arm.L','body',(.342,-.075,.525),(.415,-.150,.29),both=True)
    m.bone('leg.L',None,(.196,0,.174),(.2,-.03,0),both=True)
    m.bone('tail1','body',(0,.32,.205),(0,.452,.285))
    c = Clay(k=.048)
    c.bean([(.050,0,0),(.096,.268,.252),(.205,.383,.345),(.39,.412,.366),
            (.575,.376,.328),(.722,.340,.301,-.019),(.89,0,0,-.035)],
           bones=['body','head'],name='core')
    c.ell((0,-.026,.676),(.354,.31,.324),bone='head',name='dome')
    c.ell((0,-.142,.614),(.372,.216,.160),bone='head',name='cheeks')
    c.ell((.145,-.200,.695),(.170,.128,.165),bone='head',both=True,k=.07,name='brow')      # 眼睛这一片放平，侧一点看远的那只不会挤成一条缝
    c.ell((.196,-.012,.110),(.116,.128,.112),bone='leg.L',both=True,k=.024,crease=.41,name='leg.L')
    ids = [i for i,q in enumerate(c.prims) if not str(q.name).startswith('leg')]
    body = m.add(c.build('body', Skin(RUST,gradient('#984c35',axis=(0,0,-1),lo=-.40,hi=-.04),
        stripes_on_clay,patch(PEACH,shape='front',c=(0,0,0),depth=.02,
                             poly=smooth_poly(MASK,sym=True),prim=ids),
        patch('#dd9676',shape='front',c=(0,0,0),depth=.02,prim=ids,
              poly=smooth_poly([(0,.466),(.085,.477),(.151,.518,1),(.082,.501),(0,.497)],sym=True)),shade),
        tris=2900,face=False))
    # 弯腰的地方压到下巴底下：低头时鼻子、嘴那片不变形
    P = np.asarray(body.v,float); bk = np.clip((P[:,1]+.12)/.24,0,1)
    h = np.clip((P[:,2]-.34-.02*bk)/(.15+.10*bk),0,1); h = h*h*(3-2*h); t = body.w['body']+body.w['head']
    body.w = {**body.w,'body':(t*(1-h)).astype(np.float32),'head':(t*h).astype(np.float32)}
    # 手臂单独一块，贴在身子外侧；尾巴也单独一小团，往上翘
    arm = Clay(k=.02)
    arm.tube([(.338,-.070,.524),(.402,-.112,.415),(.413,-.146,.305)],r=[.044,.070,.065],bone='arm.L')
    m.add(arm.build('arm.L',Skin(RUST,gradient('#a4563b',axis=(0,0,-1),lo=-.36,hi=-.24)),tris=330,voxel=.009,face=False,sym=False),both=True)
    tail = Clay(k=.02)
    tail.tube([(0,.300,.195),(0,.372,.222),(0,.425,.262)],r=[.070,.082,.066],bone='tail1')
    m.add(tail.build('tail',Skin(RUST,gradient('#a4563b',axis=(0,0,-1),lo=-.21,hi=-.15)),tris=200,voxel=.009,face=False,sym=True))
    face(m,body,style='bead',at=(0,-.33,.696),size=(.097,.114),gap=.150,
         iris='#99543c',pupil='#53271e',rim=INK,mouth=None,cheek=None,skin_col=PEACH)
    eyes_paint(m,oval_eye,ink='#4b231d',glow=('#6d3a2c',.55),dot=(.10,.30,.17,.21))
    m.add(face_draw(body,(0,-.355,.584),[
        ('oval',(0,.078,.028,.017),INK),('oval',(0,.079,.020,.010),'#aa8879'),
        ('oval',(0,.083,.011,.0035),'#ebc9ac'),
        ('oval',(0,.001,.037,.040),INK),('oval',(0,.001,.027,.030),'#b9523f'),
        ('oval',(0,-.008,.021,.018),'#f08b73')],offset=.002))
    # 边缘透明区域贴回脸颊，侧看时不露贴片背面
    for part in m.parts:
        if part.name.startswith('eye.'):
            edge = np.max(abs(part.img_uv-.5),axis=1)>.49
            part.v[edge] -= .0045*np.asarray(part.n)[edge]
    lids_over(m,1.06,.002)
    return clip_tweak(m,footing(faint=.45,cast=.75,arms={'walk':.6,'run':.5,'attack':.6},out={'walk':5,'run':7,'attack':8}))
