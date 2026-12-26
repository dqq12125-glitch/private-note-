# 露珠仔，水蓝色短绒、心形脸斑，游水时两掌向外分水
from kit import *
from kit.anim import _ClipWriter
from kit.eyes import eyes_paint
from kit.face import VectorCanvas
from mons._mon58 import calm

BLUE, PALE, INK = '#7ad3f0','#e1faff','#17485c'
MASK = [(0,.055),(.181,.1),(.278,.212),(.277,.348),(.218,.492,1),(.301,.591),
        (.291,.73),(.24,.805),(.162,.828),(.079,.785),(.042,.682,1),(0,.694)]


def paddle(cw):
    if cw.name=='hit':
        for f in range(1,cw.span+2):
            add_turn(cw,'tail1',f,(1,0,0),23*np.sin(np.pi*(f-1)/cw.span))
    if cw.name != 'happy':
        return
    swim = _ClipWriter(cw.info,'swim',30,loop=True)
    for f in range(1,32,2):
        t = (f-1)*np.pi/15
        pitch = 1.10+.05*np.sin(t)
        swim.set(f,'root',rot=[((1,0,0),pitch)],
                 loc=(0,.49*np.sin(pitch),.58-.49*np.cos(pitch)+.026*np.cos(t)))
        swim.set(f,'head',rot=[((1,0,0),-.59+.056*np.cos(t-.4))])
        for s,k in [(1,'L'),(-1,'R')]:
            swim.set(f,'arm.'+k,rot=[((0,1,0),-s*(1.02+.68*np.cos(t))),
                                      ((1,0,0),-.35+.87*np.sin(t))])
            swim.set(f,'leg.'+k,rot=[((1,0,0),.12+s*.52*np.cos(2*t-.3))])
        swim.set(f,'tail1',rot=[((1,0,0),.21*np.sin(2*t-.8))])
    swim.commit()



def footing(cw):
    # 先让各脚独立踩地，再给关键帧之间的旋转插值留出很小的离地余量
    from kit.motion import _plant
    if cw.name in ('swim','faint'):
        return
    _plant(cw)
    gap = {'walk':.0037,'run':.0058,'attack':.006,'happy':.0026}.get(cw.name,.0012)
    for f in range(1,cw.span+2):
        rec = cw._slot('root',f)
        delta = cw.info.local_vec('root',(0,0,gap))
        rec['l'] = tuple(np.asarray(rec['l'])+delta)


def dew_eye(side=1,size=128):
    # 原画的眼睛：一颗深蓝的椭圆，上面一点大白光，底下一小点水蓝
    cv = VectorCanvas(size,size,aa=4)
    cv.fill(cv.sd_ellipse(0,0,.87,.87),INK)
    cv.fill(cv.sd_ellipse(.06,-.42,.52,.33),'#286a82',soft=.1)
    cv.fill(cv.sd_ellipse(.33,-.42,.17,.15),'#6db3cc')
    cv.fill(cv.sd_ellipse(-.12,.36,.28,.27),'#ffffff')
    return cv.render()


def build():
    m = Mon('dewdrop',gait='biped',energy=.81,habit='look',attack_style='swipe',
            arms_wide=True,punch=True,ear_soft=.56,tail_wag=.74)
    m.bone('body',None,(0,0,.175),(0,-.045,.52))
    m.bone('head','body',(0,-.045,.52),(0,-.065,.951))
    m.bone('arm.L','body',(.316,-.075,.482),(.361,-.107,.335),both=True)
    m.bone('leg.L',None,(.19,0,.193),(.196,-.03,0),both=True)
    m.bone('tail1','body',(0,.25,.19),(0,.36,.226))
    c = Clay(k=.058)
    c.bean([(.073,0,0),(.104,.218,.204),(.198,.354,.306),(.3,.386,.364),(.4,.382,.374),(.513,.352,.364),
            (.67,.346,.333,-.03),(.77,.315,.306,-.042),(.86,.21,.2,-.048),(.92,0,0,-.05)],
           bones=['body','head'],name='body')
    # 头顶单独一个扁圆顶，两只耳朵中间是一条平缓的弧
    c.ell((0,-.05,.795),(.292,.277,.193),bone='head',name='crown')
    c.ell((0,-.168,.613),(.343,.205,.158),bone='head',k=.055,name='cheeks')
    c.ell((.196,-.023,.112),(.103,.117,.112),bone='leg.L',both=True,k=.036,name='leg.L')
    white = patch(PALE,shape='front',c=(0,0,0),poly=smooth_poly(MASK,sym=True),back_cut=-2,depth=9)

    def bib(ctx,col):
        # 白肚皮按位置收边，不按朝向，底下不会缺口；下半截是画上去的一弯淡水蓝
        x,y,z = ctx.pos.T
        cream = mix(rgb(PALE)*np.ones_like(col),'#d3f7f7',aa_mask(z-.18-.9*x*x,.006)[:,None])
        inside = np.abs(white(ctx,np.zeros_like(col))/rgb(PALE)).mean(1)*aa_mask(y-.01,.005)
        return mix(col,cream,inside[:,None])

    shade=[(0,.453),(.105,.468),(.169,.515,1),(.08,.492),(0,.487)]
    skin = Skin(BLUE,gradient('#50a9d7',axis=(0,0,-1),lo=-.47,hi=.03,alpha=.64),
                bib,
                patch('#a8d9e7',shape='front',c=(0,-.22,0),poly=smooth_poly(shade,sym=True),depth=.03),shade=.5)
    body = m.add(c.build('body',skin,tris=2800,face=False,voxel=.01))
    # 脸部跟随头骨，过渡留在肩膀以下，抬头划水时眼片不会陷入脸颊
    t = smoothstep(.24,.55,body.v[:,2])
    body.w['head'] += t*body.w['body']
    body.w['body'] *= 1-t
    # 法线取远一点的坡度：腮帮和肚皮上的明暗交界是顺的，不起毛边
    body.n = body._clay.grad(body.v,eps=.035)
    # 肩膀细、越往下越粗，顺着身子垂下来
    arm = limb(body,[(.296,-.06,.532),(.336,-.078,.462),(.363,-.092,.375),(.366,-.097,.318)],
               r=[.036,.05,.064,.054],bone='arm.L',skin=Skin(BLUE),tris=291,reach=.012,until=.08)
    arm.n = arm._clay.grad(arm.v)
    m.add(arm,both=True)
    tail = limb(body,[(0,.255,.19),(0,.318,.212),(0,.355,.225)],r=[.058,.066,.055],
               skin=Skin(BLUE),bone='tail1',name='tail',tris=130,reach=.014,until=.07)
    tail.n = tail._clay.grad(tail.v)
    m.add(tail)
    face(m,body,style='bead',at=(0,-.372,.71),size=(.095,.109),gap=.151,iris='#438aaa',
         pupil=INK,rim=INK,mouth=None,cheek=None,skin_col=PALE,blink=False)
    eyes_paint(m,dew_eye)
    m.add(face_lids(m,body,(0,-.372,.71),size=(.135,.154),offset=.013,gap=.151,line_col=INK,skin_col=PALE))
    m.add(face_draw(body,(0,-.397,.607),[
        ('line',[(-.072,.009),(-.06,-.009),(-.032,-.012),(0,0),(.034,-.013),(.059,-.01),(.072,.007)],.012,INK),
        ('oval',(0,.047,.031,.018),INK),('oval',(0,.049,.024,.011),BLUE),
        ('oval',(-.005,.053,.012,.004),'#fbffff')]))
    # 眼片、嘴片的透明边缘收进脸里，侧面看不到反面
    for part in m.parts:
        if part.name in ('mouth','eye.L','eye.R'):
            edge = np.max(abs(part.img_uv-.5),axis=1)>.499
            part.v[edge] -= part.n[edge]*.0045
    e = Puff([(-.053,-.032),(-.085,.02),(-.068,.088),(-.02,.122),(.046,.112),(.083,.057),(.069,-.01)],
             at=(.243,-.096,.893),dir=(.57,.04,.86),face=(.35,-1,0),thick=.11,rim=.022,cup=.17)
    m.bone('ear.L','head',e.at(0,0),e.at(0,.11),both=True)
    m.add(e.part('ear.L',Skin(BLUE,e.fill('#3d819d',[(-.044,.038),(-.021,.074),(.019,.074),
             (.043,.036),(.024,.001),(-.019,.001)],sides='front'),
             e.fill('#67afcf',[(-.034,.032),(-.019,.063),(.012,.063),(.034,.03),(.019,0),(-.019,0)],sides='front')),
             bone='ear.L',tris=211),both=True)
    clip_tweak(m,paddle)
    clip_tweak(m,footing)
    calm(m,faint=11,cast=16)
    return m
