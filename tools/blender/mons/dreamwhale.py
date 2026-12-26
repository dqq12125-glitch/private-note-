# 梦境鲸，云团从头侧、肩后和腰侧冒起，腹部一颗粉色海星
from kit import *
from mons._swim44 import *

LILAC, DARK, SKY, FROST = '#8896c0', '#626f9c', '#c9e4f5', '#e7edff'
INK, ROSE = '#492c24', '#f39bb2'
MASK = [(0,.124),(.146,.166),(.225,.231),(.243,.372),(.198,.481),
        (.154,.504),(.246,.576),(.252,.656),(.222,.69),(.19,.779),
        (.14,.813),(.081,.782),(.048,.701),(0,.715)]


def cloud(m,at,axis,scale,bone,name,both=False):
    # 云顶用一大两小的圆团叠起，底下留一道偏蓝的软边
    c = Clay(k=.006)
    for x,z,r in [(-.116,-.015,.041),(-.057,.016,.058),(.031,.056,.074),
                  (.111,.004,.046),(.004,-.024,.052)]:
        p = np.array(at)+scale*(np.array(axis)*x+(0,0,z))
        c.ell(p,(r*scale,r*scale,r*scale*.94),bone=bone)
    sk = Skin('#fffaff',gradient('#aebee3',axis=(0,0,-1),lo=-at[2]-.007,hi=-at[2]+.022,alpha=.91))
    part = c.build(name,sk,tris=290 if not both else 218,face=False,voxel=.009)
    part.line=.64
    m.add(part,both=both)


def moves(m):
    # 游 / 驮人 / 蹲下：整只趴平，脸抬回来朝前，尾巴左右摆、胸鳍在身子下面划
    t = upright(m, 68, (0, .03, .42), wag=(12, 24), bend=(30, 20), extra=paddle('fin', 18, hold=22))
    return clips(m, t(.085))


def build():
    m = Mon('dreamwhale',gait='swim',hover=.085,energy=.72,ear_soft=.55,tail_wag=.48,
            attack_style='lunge',habit='look')
    m.bone('body',None,(0,.064,.167),(0,-.038,.532))
    m.bone('head','body',(0,-.038,.532),(0,-.103,.876))
    m.bone('tail1','body',(0,.194,.339),(.122,.396,.336))
    m.bone('tail2','tail1',(.122,.396,.336),(.328,.596,.429))
    c = Clay(k=.073)
    c.ell((0,.045,.4),(.353,.37,.316),bone='body',name='torso')
    c.ell((0,-.057,.633),(.323,.301,.304),bone='head',name='head')
    c.ell((0,-.207,.59),(.266,.177,.145),bone='head',name='chin')
    c.ell((.181,-.069,.143),(.098,.117,.145),bone='body',both=True,k=.032,crease=.25,name='heel.L')
    c.tube([(0,.162,.353),(.107,.31,.335),(.216,.444,.366),(.311,.538,.42)],
           r=[.213,.162,.107,.059],bones=['body','body','tail1','tail2'],name='tail')
    sk = Skin(LILAC,gradient(DARK,axis=(0,0,-1),lo=-.56,hi=-.107,alpha=.45),
              patch(SKY,c=(0,.141,.099),r=(.296,.473,.151),prim=[c.prim_id('torso'),c.prim_id('tail')]),
              patch(FROST,shape='front',c=(0,-.02,0),depth=.015,poly=smooth_poly(MASK,sym=True),
                    prim=[c.prim_id(n) for n in ('torso','head','chin')]),
              star(ROSE,(0,-.293,.325),size=.116,edge_col='#b75c7b',edge_w=.011,depth=.102),
              spots('#c8d7ed', [(-.11,-.224,.864,.034),(-.036,-.209,.892,.012)],stretch=(1.32,1,.79),both=False))
    body = m.add(c.build('body',sk,tris=1590,face=False))
    face(m,body,at=(0,-.335,.707),size=(.113,.133),tilt=-7,gap=.139,style='bead',
         iris='#8996be',pupil=INK,rim=INK,skin_col=FROST,mouth=None,cheek=None,blink=False)
    m.add(face_lids(m,body,(0,-.335,.707),size=(.148,.174),tilt=-7,gap=.139,skin_col=FROST,line_col=INK))
    m.add(face_draw(body,(0,-.386,.627),[
        ('line',[(-.073,.009),(-.041,-.007),(0,-.013),(.042,-.007),(.073,.01)],.012,INK)]))
    # 腮鳍的膜和尾鳍用同样的冰蓝，鳍条在两面都能看到
    e = Puff([(-.025,-.073),(.092,-.117,1),(.092,-.069),(.135,-.012),
              (.131,.073),(.157,.161,1),(.053,.128),(-.025,.056)],
             at=(.264,-.165,.649),face=(.57,-1,0),thick=.057,rim=.01,cup=.11)
    m.bone('ear.L','head',e.at(0,0),e.at(.123,.102),both=True)
    m.add(e.part('ear.L',Skin(SKY,e.edge(DARK,.015),
        *[e.line('#7883a1',[(0,0),(.066,y*.67),(.132,y)],.007) for y in [.139,.046,-.037]]),
        bone='ear.L',tris=216),both=True)
    p = Puff([(-.047,-.056),(-.088,.076),(-.076,.167),(-.016,.227),(.06,.213),(.086,.112),(.052,.004)],
             at=(.279,-.121,.5),dir=(.807,-.26,-1),face=(.47,-1,0),thick=.098,rim=.016)
    m.bone('fin.L','body',p.at(0,0),p.at(0,.194),both=True)
    m.add(p.part('paddle.L',Skin(LILAC,p.edge(DARK,.013),
          *[p.line('#4b506a',[(x,.219),(x-.006,.166),(x-.032,.121)],.006) for x in [-.024,.034]]),
          bone='fin.L',tris=201),both=True)
    f = Puff([(-.05,-.042),(-.156,.049),(-.217,.178,1),(-.124,.154),(0,.095,1),
              (.084,.154),(.197,.213,1),(.149,.058),(.046,-.038)],
             at=(.303,.532,.412),dir=(.73,.68,.063),face=(.65,-.79,0),thick=.082,rim=.013,cup=.12,size=1.1)
    m.add(f.part('fork',Skin(SKY,f.edge(DARK,.021),*[f.line('#747fa2',
          [(0,.002),(x*.43,.071),(x,.156)],.007) for x in [-.18,-.083,.091,.172]]),bone='tail2',tris=315))
    cloud(m,(.19,-.13,.874),(.84,.55,0),1.05,'head','cloud')
    cloud(m,(.335,.122,.527),(.47,.88,0),.92,'body','mist.L',True)
    cloud(m,(.309,.101,.195),(.44,.9,0),1.025,'body','foam.L',True)
    tex_dense(m,{'foam*':.65,'mist*':.66,'cloud':.72})
    return moves(m)
