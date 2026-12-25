# 月饼宝，额心嵌紫玉，脸颊和肚皮连成一块奶黄色
from kit import *
from mons.jumprope import ground_contact

GOLD, CREAM, INK = '#dfa563', '#fff2d1', '#49221c'
MASK = [(0,.101),(.173,.111),(.265,.209),(.282,.338),(.246,.451),
        (.218,.504,1),(.29,.578),(.302,.694),(.256,.793),(.181,.837),
        (.104,.824),(.054,.774),(.039,.695,1),(0,.706)]


def build():
    m = Mon('mooncake', gait='biped',  arms_wide=True, tail_wag=.76,
            energy=.83, heaviness=1.1, habit='look', attack_style='lunge')
    m.bone('body', None, (0,0,.105), (0,0,.484))
    m.bone('head', 'body', (0,0,.484), (0,-.035,.933))
    m.bone('arm.L', 'body', (.326,-.08,.49), (.402,-.17,.342), both=True)
    m.bone('leg.L', None, (.201,-.002,.156), (.203,-.018,0), both=True)
    m.bone('tail1','body',(0,.264,.193),(0,.433,.277))

    c = Clay(k=.066)
    c.bean([(.057,0,0),(.315,.417,.358),(.427,.41,.35),(.564,.381,.32),(.754,0,0)], bone='body',name='bun')
    c.ell((0,-.025,.639),(.374,.323,.361),bone='head',name='top')
    c.ell((0,-.065,.633),(.401,.309,.178),bone='head',k=.042,name='cheek2')
    c.ell((0,-.104,.643),(.356,.262,.216),bone='head',k=.053,name='cheek')
    c.ell((.204,-.022,.121),(.102,.12,.122),both=True,bone='leg.L',name='foot.L',k=.039)
    skin = Skin(GOLD,gradient('#b66d45',axis=(0,0,-1),lo=-.436,hi=-.06,alpha=.62),
                patch(CREAM,shape='front',c=(0,0,0),poly=smooth_poly(MASK,sym=True),depth=.02),
                patch('#edce9f',shape='front',c=(0,0,0),depth=.02,
                      poly=smooth_poly([(0,.468),(.108,.488),(.174,.529,1),(0,.507)],sym=True)),
                patch('#b44ba2',shape='front',c=(0,0,.321),poly=smooth_poly(star_poly(.113,.063)),depth=.02))
    body=m.add(c.build('body',skin,tris=2670,face=False))
    # 嘴和鼻子随整张脸旋转，混合区留在下颌以下
    h=smoothstep(.421,.565,body.v[:,2])
    neck=body.v[:,2]>.413
    body.w['head'][neck]=h[neck]
    body.w['body'][neck]=1-h[neck]
    arm=limb(body,[(.32,-.082,.482),(.385,-.14,.415),(.405,-.195,.332)],
               r=[.062,.068,.06],skin=Skin(GOLD),tris=328)
    arm.n=arm._clay.grad(arm.v)
    m.add(arm,both=True)
    tail=limb(body,[(0,.258,.199),(0,.355,.215),(0,.412,.261)],r=[.081,.075,.049],
               skin=Skin('#d39459'),bone='tail1',tris=214)
    tail.n=tail._clay.grad(tail.v)
    m.add(tail)
    face(m,body,style='bead',at=(0,-.346,.705),gap=.162,tilt=-13,size=(.096,.119),
         pupil=INK,iris='#805044',rim=INK,skin_col=CREAM,cheek=None,mouth=None)
    m.add(face_draw(body,(0,-.371,.616),[
        ('line',[(-.075,.013),(-.064,-.003),(-.035,-.007),(0,.006),
                 (.03,-.008),(.06,-.004),(.075,.012)],.012,INK),
        ('fill',[(-.032,.062),(0,.072),(.032,.062),(.022,.042),(0,.035),(-.022,.042)],INK),
        ('fill',[(-.025,.06),(0,.065),(.025,.06),(0,.042)],'#d39b5f'),
        ('oval',(-.005,.058,.014,.004),'#ffe4b4')],offset=.0036))
    p,n=surface_at(body,(0,0,.845),(0,-1,0))
    gem=Clay()
    gem.ell(p,(.054,.032,.059),bone='head',name='pearl')
    m.add(gem.build('pearl',Skin('#692649',patch('#af46b4',shape='front',c=p,r=(.046,.05),depth=.06),
          spots('#ffd3ee',[tuple(p+(-.017,-.025,.023))+(.015,)],both=False)),tris=295,voxel=.004,face=False))
    # 只把眼贴外圈埋回面颊，侧看不露贴片的背面
    for p in m.parts:
        if p.name in ('eye.L','eye.R'):
            edge=np.unique(np.r_[0:9,72:81,0:81:9,8:81:9])
            p.v[edge]-=p.n[edge]*.006
        if p.name=='mouth':
            edge=np.min(np.minimum(p.img_uv,1-p.img_uv),axis=1)<.01
            p.v[edge]-=.0055*p.n[edge]
    def stride(cw):
        if cw.name in ('walk','run','attack','happy'):
            cw._exact_bones.update(('leg.L','leg.R','root'))
        if cw.name=='hit':
            for f in range(1,cw.span+2):
                u=(f-1)/cw.span
                add_turn(cw,'tail1',f,(1,0,0),36*np.sin(np.pi*u)**.68)
        if cw.name=='run':
            for f in range(1,cw.span+2):
                add_turn(cw,'body',f,(1,0,0),-4)
    clip_tweak(m,stride)
    return clip_tweak(m,ground_contact)
