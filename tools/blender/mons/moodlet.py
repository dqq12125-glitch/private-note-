# 心情团，头高约 215 像素，脸宽 270，腰在 244，脚从 414 到 490
from kit import *
from mons.jumprope import ground_contact, lie_down

ROSE, BIB, INK = '#ddcccf', '#fff4fa', '#621b20'
PINK, RED = '#fa608e', '#941936'
MASK = [(0,.171),(.105,.183),(.176,.234),(.206,.32),(.174,.453),(.128,.51),
        (.192,.556),(.214,.614),(.188,.673),(.1,.661),(.055,.668),(.029,.7),(0,.709)]


def build():
    m = Mon('moodlet', gait='biped', energy=.87, habit='ear_flick', ear_soft=.72,
            tail_wag=.65,  arms_wide=True, attack_style='lunge')
    m.bone('body',None,(0,0,.158),(0,0,.502))
    m.bone('head','body',(0,0,.502),(0,-.018,.94))
    m.bone('leg.L',None,(.127,0,.147),(.127,-.009,0),both=True)
    m.bone('arm.L','body',(.205,0,.476),(.312,-.05,.31),both=True)
    m.bone('ear.L','head',(.177,-.02,.844),(.231,-.041,.966),both=True)
    m.bone('tail1','body',(-.08,.19,.18),(-.265,.41,.23))
    c=Clay(k=.043)
    c.ell((0,0,.324),(.28,.249,.251),bone='body',name='belly')
    c.ell((0,-.012,.712),(.273,.24,.234),bone='head',name='head')
    c.ell((0,-.036,.632),(.284,.247,.162),bone='head',name='cheek')
    c.ell((0,-.005,.495),(.222,.19,.1),bone='body',name='neck')
    c.ell((0,-.243,.64),(.135,.098,.071),bone='head',name='snout',k=.038)
    c.ell((.128,-.005,.115),(.087,.092,.115),bone='leg.L',both=True,name='foot.L',k=.021)
    sk=Skin(ROSE,gradient('#bc939f',axis=(0,0,-1),lo=-.39,hi=-.045,alpha=.56),
            patch(BIB,shape='front',c=(0,0,0),poly=smooth_poly(MASK,sym=True),depth=.01))
    body=m.add(c.build('body',sk,tris=2260,face=False))
    face(m,body,style='bead',at=(0,-.25,.727),gap=.104,size=(.061,.083),
         iris='#923032',rim=INK,pupil=INK,mouth=None,cheek=None,skin_col=ROSE)
    m.add(face_draw(body,(0,-.36,.637),[
        ('line',[(-.053,.007),(-.047,-.012),(-.025,-.02),(0,-.006),
                 (.024,-.02),(.046,-.013),(.052,.007)],.01,INK),
        ('line',[(0,-.006),(0,.02)],.007,INK)]))
    # 粉鼻头是立体的，侧面看得见
    nose=Clay(k=.01)
    nose.ell((0,-.331,.678),(.024,.017,.0145),bone='head')
    m.add(nose.build('nose',Skin('#d73463',tip(INK,by='axis',axis=(0,0,-1),start=-.6675,soft=.003,lo=0,hi=1),
                     spots('#ffadbc',[(-.006,-.348,.683,.007)],stretch=(1.6,1,.5),both=False)),tris=80,face=False,voxel=.005)).line=.7
    m.add(limb(body,[(.196,-.006,.48),(.268,-.03,.396),(.312,-.05,.302)],
               r=[.049,.058,.05],skin=Skin(ROSE),tris=293),both=True)
    # 耳窝只在朝前的半球上，弧线的下面有一层暗红色
    ear=Clay()
    ear.ell((.202,-.077,.879),(.093,.064,.096),rot=(0,0,22),bone='ear.L')
    # 耳朵背面是身子的灰，只有朝前那一面是粉的
    def rear(ctx,col):
        return mix(col,ROSE,smoothstep(.033,.039,ctx.pos[:,1]+.077)[:,None])
    sk=Skin(PINK,gradient('#ca3866',axis=(0,0,-1),lo=-.9,hi=-.781),
            patch('#d23869',c=(.211,-.118,.879),r=(.046,.04,.047)),
            rear,
            strokes(RED,[[(.174,-.125,.877),(.193,-.132,.905),(.227,-.135,.909),
                          (.25,-.126,.889),(.254,-.126,.861)]],w=.012,both=False,depth=.06))
    m.add(ear.build('ear.L',sk,tris=266,face=False,voxel=.006),both=True)
    # 尾巴的卷儿立在「左后方」那个面里：正面、侧面、背面都看得到一圈，圈里留着空
    out,cen=np.array((-.64,.768,0)),np.array((-.265,.41,.225))
    curl=[(-.28,-.035,.068),(-.18,-.078,.057),(-.085,-.104,.048),(.004,-.106,.046),(.084,-.063,.047),(.109,.024,.047),
          (.068,.098,.045),(-.018,.107,.041),(-.075,.064,.037),(-.076,.008,.033),(-.034,-.016,.029),(.004,.002,.025)]
    pts=[tuple(cen+out*h*.9+(0,0,v*.9)) for h,v,_ in curl]
    tail=limb(body,pts,r=[r*.93 for *_,r in curl],name='tail',bone='tail1',
               skin=Skin(PINK,gradient('#c63567',axis=(0,0,-1),lo=-.26,hi=-.12)),tris=640,voxel=.006,k=.004,until=.2)
    tail.n=tail._clay.grad(tail.v)
    m.add(tail)
    def tuck(cw):
        if cw.name=='walk':
            cw._exact_bones.update(cw.info.legs)
        if cw.name=='hit':
            for f in range(1,cw.span+2):
                k=max(0,np.sin(np.pi*(f-1)/cw.span))**.5
                add_turn(cw,'tail1',f,(1,0,0),48*k)
        if cw.name=='faint':
            # 压在身下的手先收到胸前，身子和头才能一起躺到地上
            lie_down(cw,[('arm.L',(0,1,0),34),('arm.L',(1,0,0),-62),('head',(0,1,0),6)])
    clip_tweak(m,tuck)
    clip_tweak(m,ground_contact)
    return tex_dense(m,{'tail':.81,'arm*':.68})