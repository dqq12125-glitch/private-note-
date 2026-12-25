# 泡泡糖怪，花斑在三维表面落点，胶泡从嘟起的嘴唇吹出来
from kit import *
from kit.eyes import eyes_paint
from kit.face import VectorCanvas
from mons._mon58 import calm, upright

PINK, BLUSH, INK, VIOLET = '#fa6495','#ffe4dd','#451633','#b74a9e'
MASK = [(0,.075),(.126,.104),(.206,.202),(.196,.314),(.148,.401,1),(.2,.473),
        (.198,.543),(.148,.579),(.073,.569),(.046,.594),(0,.601)]


def blow(cw):
    if cw.name=='attack':
        for f in range(1,cw.span+2):
            add_turn(cw,'head',f,(1,0,0),-23*np.sin(np.pi*(f-1)/cw.span)**4)
    # 泡泡的根固定在嘴边，攻击先收缩再吹大
    for f in range(1,cw.span+2):
        u = (f-1)/cw.span
        if cw.name == 'attack':
            s = np.interp(u,[0,.25,.52,.64,1],[1,.63,1.35,1.22,1])
        elif cw.name == 'cast':
            s = 1+.37*np.sin(np.pi*u)**2
        elif cw.name in ('hit','faint'):
            s = 1-.76*min(1,u*4)*(1 if cw.name=='faint' else min(1,(1-u)*3))
        else:
            s = 1+.065*np.sin(2*np.pi*u)
        cw.set(f,'jaw',scale=(s,s,s))



def footing(cw):
    # 先让各脚独立踩地，再给关键帧之间的旋转插值留出很小的离地余量
    from kit.motion import _plant
    if cw.name in ('swim','faint'):
        return
    _plant(cw)
    gap = {'walk':.0037,'run':.0029,'attack':.003,'happy':.0026}.get(cw.name,.0012)
    for f in range(1,cw.span+2):
        rec = cw._slot('root',f)
        delta = cw.info.local_vec('root',(0,0,gap))
        rec['l'] = tuple(np.asarray(rec['l'])+delta)


def dot_eye(side=1,size=128):
    # 原画的眼睛：一颗深紫的椭圆，只有一点白光
    cv = VectorCanvas(size,size,aa=4)
    cv.fill(cv.sd_ellipse(0,0,.87,.87),INK)
    cv.fill(cv.sd_ellipse(.02,-.36,.6,.4),'#541a3e',soft=.12)
    cv.fill(cv.sd_ellipse(-.14,.34,.25,.24),'#ffffff')
    return cv.render()


def build():
    m = Mon('bubblegum',gait='biped',habit='look',energy=.77,arms_wide=True,
            attack_style='lunge',ear_soft=.78)
    m.bone('body',None,(0,0,.15),(0,0,.451))
    m.bone('head','body',(0,0,.451),(0,-.02,.8))
    m.bone('leg.L',None,(.139,0,.18),(.139,-.024,0),both=True)
    m.bone('arm.L','body',(.226,-.022,.438),(.306,-.055,.285),both=True)
    m.bone('jaw','head',(0,-.312,.521),(0,-.508,.527))
    m.bone('ear.L','head',(0,0,.766),(.037,0,.96))
    c = Clay(k=.048)
    c.ell((0,.012,.286),(.299,.275,.224),bone='body',name='belly')
    c.ell((0,-.012,.558),(.267,.251,.272),bone='head',name='head')
    c.ell((0,-.05,.489),(.267,.221,.144),bone='head',name='cheek')
    c.ell((0,-.246,.524),(.103,.077,.073),bone='head',name='lip',k=.028)
    c.ell((.144,-.013,.102),(.09,.098,.101),bone='leg.L',name='leg.L',k=.024,both=True)
    dots=[]
    for ang,z,r in [(48,.716,.045),(65,.65,.022),(48,.61,.022),(106,.723,.043),(127,.65,.022),
                    (141,.718,.014),(56,.219,.031),(76,.153,.042),(98,.26,.018),(116,.301,.037),
                    (140,.253,.019),(129,.185,.043),(103,.381,.019)]:
        a=np.radians(ang)
        p,_=c.surface((0,0,z),(np.sin(a),-np.cos(a),0))
        dots.append((*p,r))
    def belly(ctx,col):
        # 肚皮下半截的暗面是暖的，不发灰紫
        cream = np.clip(1-np.abs(col-rgb(BLUSH)).max(1)/.09,0,1)
        low = np.maximum(smoothstep(.0,1.,(.3-ctx.pos[:,2])/.15),.8*smoothstep(.05,.6,-ctx.nrm[:,2]))
        return mix(col,'#ffb5a3',(cream*low)[:,None])

    skin=Skin(PINK,gradient('#d83f7b',axis=(0,0,-1),lo=-.4,hi=0,alpha=.52),
              spots(VIOLET,dots,stretch=(1,1,1.13)),
              patch(BLUSH,shape='front',c=(0,0,0),poly=smooth_poly(MASK,sym=True),back_cut=.014),belly,shade=.55)
    body=m.add(c.build('body',skin,tris=2188,face=False,voxel=.01))
    arm=[(.2,-.015,.468),(.256,-.03,.41),(.3,-.047,.334),(.313,-.052,.27)]
    m.add(upright(limb(body,arm,r=[.046,.057,.064,.053],bone='arm.L',tris=240,until=.08,reach=.016,
               skin=Skin(PINK,spots(VIOLET,[(.3,-.085,.402,.034),(.318,-.107,.338,.014),
                   (.348,-.072,.352,.014),(.34,.004,.312,.024)],both=False)))),both=True)
    face(m,body,style='bead',at=(0,-.242,.623),gap=.109,size=(.076,.099),
         pupil=INK,rim=INK,iris='#541a3e',skin_col=PINK,cheek=None,mouth=None,blink=False)
    eyes_paint(m,dot_eye)
    m.add(face_lids(m,body,(0,-.242,.623),size=(.097,.128),offset=.013,gap=.109,line_col=INK,skin_col=PINK))
    m.add(face_draw(body,(0,-.323,.525),[
        ('line',[(-.025,.049),(-.017,.042)],.011,INK),('line',[(.016,.042),(.025,.05)],.011,INK),
        ('line',[(.041,.031),(.023,.012),(.021,-.016),(.041,-.042)],.009,INK),
        ('line',[(-.041,.031),(-.023,.012),(-.021,-.016),(-.041,-.042)],.009,INK)]))
    # 泡颈和圆泡融成一块，左上角一大一小两点亮光
    g=Clay(k=.022)
    g.ell((-.046,-.458,.502),(.107,.109,.107),bone='jaw')
    g.tube([(0,-.307,.521),(-.011,-.353,.52),(-.029,-.402,.51)],r=[.022,.027,.071],bone='jaw')
    bubble=g.build('bubble',Skin('#fa4789',gradient('#d63076',axis=(0,0,-1),lo=-.505,hi=-.405),
                   spots('#ffbcd4',[(-.063,-.544,.577,.029),(-.094,-.553,.544,.012),
                         (-.12,-.414,.573,.021)],both=False)),face=False,tris=475,voxel=.006)
    bubble.glow=.36
    m.add(bubble)
    crest=Clay(k=.019)
    for p,q,r in [((0,0,.789),(.06,0,.928),.07),((-.01,0,.803),(-.073,.008,.888),.047),
                  ((.027,0,.814),(.15,.018,.851),.041)]:
        crest.tube([p,q],r=[.049,r],bone='ear.L')
    gloss=spots('#ffd1da',[(.041,-.055,.958,.019),(.025,-.055,.929,.008),
                           (-.074,-.03,.893,.014),(.146,-.022,.865,.012)],both=False)
    m.add(crest.build('crest',Skin(PINK,gloss),tris=495,face=False,voxel=.006))
    clip_tweak(m,blow)
    clip_tweak(m,footing)
    calm(m,faint=11,cast=16)
    return m
