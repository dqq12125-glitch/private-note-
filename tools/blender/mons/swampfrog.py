# 沼泽蛙，紫斑顺着两肋绕过后腰，三指浅色掌心朝前
from kit import *
from kit.anim import _ClipWriter

GREEN, PALE, INK, PURPLE = '#79a650', '#d7e6ca', '#294126', '#9a69af'
MASK = [(0,.126),(.146,.154),(.245,.26),(.261,.463),(.265,.558),
        (.266,.647),(.225,.697),(.167,.653),(.076,.666),(0,.681)]


def gestures(cw):
    # 手掌在绑定姿势已经朝前，前扑时两掌从两边合拢
    if cw.name in ('attack','cast','happy'):
        for f in range(1,cw.span+2):
            u=(f-1)/cw.span
            wave=np.sin(np.pi*u)**2
            if cw.name=='attack':
                gather=np.interp(u,[0,.3,.52,.66,1],[0,1,0,0,0])
                thrust=np.interp(u,[0,.3,.52,.66,1],[0,0,1,.92,0])
                pitch,spread=12*gather-19*thrust,48*gather-9*thrust
                cw.set(f,'head',rot=[((1,0,0),np.radians(-9*thrust))])
            else:
                pitch,spread=-29*wave,53*wave
            for s,k in [(1,'L'),(-1,'R')]:
                cw.set(f,'arm.'+k,rot=[((1,0,0),np.radians(pitch)),((0,0,1),np.radians(spread*s))])
    if cw.name != 'happy':
        return
    a = _ClipWriter(cw.info,'swim',27,loop=True)
    for f in range(1,29):
        u = (f-1)*2*np.pi/27
        kick = (1-np.cos(u))*.5
        def turn(b,x,y=0,z=0):
            a.set(f,b,rot=[((1,0,0),np.radians(x)),((0,1,0),np.radians(y)),((0,0,1),np.radians(z))])
        a.set(f,'root',loc=(0,0,.415+.029*np.cos(u-.4)))
        turn('root',69+4*np.sin(u))
        turn('head',-51-4*np.sin(u))
        turn('tail1',-57+16*np.sin(u-.7),18*np.sin(u-1))
        for s,k in [(1,'L'),(-1,'R')]:
            turn('leg.'+k,21*kick-19,-s*(37-32*kick),s*14*np.sin(u))
            turn('arm.'+k,-42+81*kick,s*(14+33*np.sin(u-.52)),s*15*np.sin(u))
    a.commit()


def build():
    m = Mon('swampfrog',gait='hop',habit='look',energy=.88,heaviness=1.18,
            attack_style='lunge',ear_soft=.46,tail_wag=.63,plant=True)
    m.bone('body',None,(0,.056,.255),(0,-.067,.577))
    m.bone('head','body',(0,-.067,.577),(0,-.166,.915))
    m.bone('leg.L',None,(.212,.075,.283),(.222,-.008,.018),both=True)
    m.bone('arm.L','body',(.218,-.084,.499),(.239,-.393,.478),both=True)
    m.bone('tail1','body',(0,.238,.231),(.124,.452,.314))
    c = Clay(k=.066)
    c.ell((0,.043,.373),(.335,.31,.278),bone='body',name='belly')
    c.ell((0,-.016,.533),(.307,.269,.275),bone='body',name='back')
    c.ell((0,-.161,.722),(.285,.263,.214),bone='head',name='head')
    c.ell((0,-.208,.638),(.28,.236,.156),bone='head',name='muzzle')
    c.ell((.224,.026,.214),(.151,.182,.162),bone='leg.L',both=True,k=.029,crease=.46,name='leg.L')
    c.ell((.228,.037,.107),(.086,.109,.104),bone='leg.L',both=True,k=.025,name='heel.L')
    c.ell((.224,-.026,.046),(.114,.145,.047),bone='leg.L',both=True,k=.022,name='foot.L')
    for j in (-1,0,1):
        c.ell((.23+j*.063,-.138+abs(j)*.02,.036),(.049,.074,.036),both=True,bone='leg.L',
              k=.012,name=f'toe{j}.L')
    # 斑块按皮肤位置画，背、肩、膝盖交错排布
    dots = []
    for z,y0,angles in [(.786,-.157,[61,19]),(.692,-.106,[96,58,32,0]),
                        (.56,0,[81,48,19]),(.436,.039,[90,66,21,0]),(.31,.04,[74,46,14])]:
        for i,angle in enumerate(angles):
            v=np.radians(angle)
            p,n=c.surface((0,y0,z),(np.sin(v),np.cos(v),0))
            dots.append((*p,[.044,.021,.036,.05][i]*(1+.21*np.sin(angle))))
    dots += [(.041,-.326,.861,.043),(.111,-.287,.873,.022),(.032,-.381,.827,.022),
             (.084,-.363,.825,.015),(.249,-.283,.753,.038),(.268,-.206,.689,.019),
             (.329,-.096,.23,.046),(.305,-.125,.186,.022),(.366,.036,.258,.032)]
    head = [c.prim_id(k) for k in ('head','muzzle','belly','back')]
    skin=Skin(GREEN,gradient('#628c42',axis=(0,0,-1),lo=-.52,hi=-.07),
              spots(PURPLE,dots,stretch=(1,1,1.13)),
              patch(PALE,shape='front',c=(0,0,0),poly=smooth_poly(MASK,sym=True),prim=head,depth=.015),
              strokes(INK,paw_toes((.23,-.13,.037),(.112,.072,.043)),w=.007))
    body=m.add(c.build('body',skin,tris=2220,face=False))
    face(m,body,style='bead',at=(0,-.418,.755),gap=.141,size=(.084,.123),iris='#738454',
         pupil=INK,rim=INK,cheek=None,mouth=None,skin_col=GREEN)
    m.add(face_draw(body,(0,-.446,.664),[
        ('line',[(-.063,.001),(-.049,-.014),(0,-.024),(.049,-.014),(.063,.001)],.01,INK),
        ('line',[(-.031,.039),(-.026,.032)],.01,INK),('line',[(.031,.039),(.026,.032)],.01,INK)]))
    e=Puff([(0,-.048),(.082,.014),(.089,.092),(.054,.145),(0,.161)],
           sym=True,at=(.198,-.149,.844),dir=(.41,.13,1),face=(.35,-1,.04),thick=.131,rim=.022,cup=.14)
    m.bone('ear.L','head',e.at(0,0),e.at(0,.117),both=True)
    m.add(e.part('ear.L',Skin(GREEN,e.fill('#738057',[(0,.006),(.057,.041),(.054,.093),(0,.121)],
                  sym=True,sides='front'),e.fill(PALE,[(0,.014),(.044,.038),(.041,.084),(0,.104)],
                  sym=True,sides='front')),bone='ear.L',tris=195),both=True)
    hand=Clay(k=.024)
    hand.tube([(.201,-.078,.481),(.297,-.175,.414),(.282,-.288,.375),(.238,-.364,.435)],
              r=[.092,.092,.083,.075],bone='arm.L')
    hand.ell((.23,-.388,.444),(.092,.059,.078),bone='arm.L')
    for j in (-1,0,1):
        hand.tube([(.23+j*.052,-.385,.443),(.222+j*.064,-.401,.548-.023*abs(j))],
                  r=[.034,.026],bone='arm.L',k=.007)
    m.add(hand.build('arm.L',Skin(GREEN,spots(PURPLE,[(.362,-.215,.443,.035),(.35,-.262,.404,.019)]),
                 patch(PALE,c=(.22,-.415,.486),r=(.13,.104,.129))),tris=577,
                 face=False,sym=False,voxel=.007),both=True)
    m.add(limb(body,[(0,.245,.247),(.048,.365,.22),(.087,.432,.26),(.124,.493,.323)],
               r=[.09,.076,.056,.025],bone='tail1',name='tail',tris=252,
               skin=Skin(GREEN,spots(PURPLE,[(.084,.398,.284,.023),(.134,.441,.28,.014)],both=False))))
    return clip_tweak(m,gestures)
