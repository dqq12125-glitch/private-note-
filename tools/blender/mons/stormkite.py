# 暴风筝鱼：风筝鱼的分叉尾、层叠羽翼和绕在身侧的云
import math

from kit import *
from mons.songlet import moves, lean, ss, Wings, X, Y, Z
from mons.kitefish import fish, BLUE, DEEP, ICE, RAY, INK


# 张开后翅膀在世界里的朝向（+X 那边的长轴、面法线）
OUT, UP = (1, .28, .12), (0, -.14, 1)
# 身子放平时前倾多少：背脊（肩后到尾根）正好朝上
LEVEL = 1.0
WING = None


def flat(turn, z, pitch, t1=-.62, t2=-.20, yaw1=0., yaw2=0.):
    """身子放平的共同部分：整只前倾、头抬回来、尾巴顺到身后。前爪不单开轨道，跟着身子"""
    lean(turn, pitch, z)
    turn('head', (X, -pitch * .86))
    turn('tail1', (X, t1), (Z, yaw1))
    if t2 is not None:
        turn('tail2', (X, t2), (Z, yaw2))


def fly(turn, u):
    # 一圈扑一下：下扑快、翅尖慢半拍，身子和尾巴跟着起伏
    t = 2 * math.pi * u
    pitch = LEVEL + .05 * math.sin(t)
    flat(turn, .10 - .030 * math.sin(t - .5), pitch,
         t1=-.62 + .20 * math.sin(t - 1.3), t2=-.20 + .28 * math.sin(t - 2.4),
         yaw1=.07 * math.sin(t - 1.1))
    WING.pose(turn, OUT, UP, flap=.10 + .58 * math.sin(t), tip=.40 * math.sin(t - 1.1),
              pitch=pitch)


def glide(turn, u):
    t = 2 * math.pi * u
    flat(turn, .10 + .014 * math.sin(t - 1.2), LEVEL, yaw1=.05 * math.sin(t - 1.1),
         yaw2=.08 * math.sin(t - 2.2))
    WING.pose(turn, OUT, UP, flap=.20 + .045 * math.sin(t - .6), tip=None, pitch=LEVEL)


def swim(turn, u):
    # 贴着水面滑：背稳稳的，翅膀半张着扬起来像两片帆，尾巴左右摆
    t = 2 * math.pi * u
    flat(turn, -.127 + .008 * math.sin(2 * t), LEVEL, t1=-.82, t2=-.26,
         yaw1=.36 * math.sin(t), yaw2=.46 * math.sin(t - 1.1))
    WING.pose(turn, (.80, .46, .38), (-.30, -.10, .95), flap=.05 * math.sin(2 * t - .8),
              tip=None, pitch=LEVEL)


# 蹲下让人上来时翅膀摊开、尖往下垂一点，让出背
LOW_OUT, LOW_UP = (1, .42, -.06), (.05, -.12, 1)
KNEEL_Z = -.130


def kneel(turn, u):
    # 0.8 秒：从站姿俯下去，肚皮贴地停住（不回弹）
    q = ss(u / .92)
    pitch = LEVEL * q
    flat(turn, .088 + (KNEEL_Z - .088) * q, pitch, t1=-.62 * q, t2=None)
    WING.pose(turn, LOW_OUT, LOW_UP, tip=None, open_=q, pitch=pitch)


def carry(turn, u):
    # 背着人停在半空：背放平，只有呼吸似的浮沉，翅膀慢慢扇
    t = 2 * math.pi * u
    flat(turn, -.03 + .012 * math.sin(t), LEVEL, t2=None)
    WING.pose(turn, OUT, UP, flap=.02 + .14 * math.sin(t), tip=None, pitch=LEVEL)


def tuck(turn, u):
    # 收翅：翅膀往后收平，叠在尾巴上方，让开身侧两朵云；走路和过窄处用
    t = 2 * math.pi * u
    turn('root', loc=(0, 0, .088 + .012 * math.sin(t)))
    turn('tail1', (Z, .10 * math.sin(t)))
    WING.pose(turn, (.24, .80, .10), (1, -.35, .20), flap=.03 * math.sin(t), tip=None)


def build():
    m = fish(True)
    # 只给暴风筝鱼换一对前收的耳鳍。耳根埋进脸颊，三道筋随新轮廓缩短。
    m.parts = [p for p in m.parts if p.name not in ('ear.L','ear.R')]
    e = Puff([(-.036,-.049),(.012,.066),(.084,.138),(.126,.169),
              (.101,.098),(.102,.039),(.113,.003),(.093,-.035),(.088,-.078),(.032,-.079)],
             at=(.172,-.192,.684),face=(-.16,-1,0),thick=.052,rim=.013,cup=.075)
    m.add(e.part('ear.L',Skin(BLUE,e.fill('#83cbe6',[(0,-.016),(.078,.089),(.15,.167,1),
          (.16,-.045),(.105,-.105),(.044,-.056)]),
          e.line(INK,[(.01,.006),(.063,.102),(.126,.17)],.0055),
          e.line(INK,[(.021,-.009),(.078,.012),(.123,.003)],.005),
          e.line(INK,[(.013,-.038),(.06,-.067),(.096,-.078)],.005),
          e.edge(DEEP,.009)),bone='head',tris=248,voxel=.007,line=.80),both=True)

    # 翼根向外展开后再抬起。羽尖各给一小段弧，羽间留出圆底的凹口。
    w = Puff([(-.056,-.04),(.067,.019),(.178,.098),(.234,.226),
              (.327,.318),(.418,.397),(.45,.413),(.44,.348),(.393,.278),(.35,.221),
              (.457,.277),(.478,.263),(.449,.209),(.38,.151),(.313,.124),
              (.431,.128),(.399,.074),(.316,.04),(.25,.024),
              (.335,.003),(.294,-.034),(.19,-.039),(.223,-.065),
              (.132,-.083),(.046,-.063)],
             at=(.15,.066,.581),face=(.31,-1,0),thick=.059,rim=.012,cup=-.065)
    m.bone('wing.L','body',w.at(0,-.02),w.at(.298,.085),both=True)
    # 蓝色覆羽贴着前缘弯上去，后沿的短羽按白色长羽间的凹口错开。
    cover = [(-.074,-.04),(.079,.236),(.375,.357,1),(.334,.26),(.292,.211,1),
             (.348,.218),(.314,.168),(.253,.122,1),(.305,.123),(.283,.087),(.216,.057,1),
             (.26,.046),(.222,.009),(.167,.005,1),(.199,-.022),(.135,-.031,1),
             (.161,-.048),(.062,-.036)]
    sk = Skin(ICE,w.edge('#97cde8',.013),
              *[w.line(RAY,[(.103,-.013),(x*.73,y*.7),(x,y)],.004)
                for x,y in [(.35,.221),(.313,.124),(.25,.024),(.19,-.039)]],
              w.fill(BLUE,cover),w.line(RAY,[p[:2] for p in cover[2:]],.0055),
              w.line(DEEP,[(0,-.015),(.147,.033),(.206,.105),(.264,.215),(.352,.331)],.008))
    # 翅膀分两节：腕子在翅长三成五处，外节带着长飞羽。站姿和老动作看不出差别
    r0,tp = np.array(w.at(0,0)),np.array(w.at(.45,.413))
    wrist = np.array(w.at(.165,.15))
    m.bone('wing.tipL','wing.L',wrist,tp)
    m.bone('wing.tipR','wing.R',wrist*(-1,1,1),tp*(-1,1,1))
    part = w.part('wing.L',sk,bone='wing.L',tris=534,voxel=.007,line=.86)
    t = (part.v-r0) @ (tp-r0) / float((tp-r0) @ (tp-r0))
    f = smoothstep(.24,.52,t).astype(np.float32)
    part.w = {'wing.L':1-f,'wing.tipL':f}
    add_lr(m,part)
    for i,(x,y,z,s) in enumerate([(.215,.088,.373,1.18),(.244,.12,.223,.92),(-.253,-.003,.227,1.02)]):
        c = Clay(k=.009)
        for dx,dz,r in [(-.061,-.011,.025),(-.035,.009,.029),(.004,.027,.041),(.052,.008,.027)]:
            c.ell((x+dx*s*.76,y+dx*s*.64,z+dz*s),r*s,bone='body')
        c.ell((x,y,z-.012),(.103*s,.029*s,.022*s),rot=(0,0,40),bone='body')
        m.add(one_island(c.build(f'cloud{i}',Skin('#f4fdff',gradient('#a2d0e2',axis=(0,0,-1),lo=-z-.01,hi=-z+.03)),
                      tris=115,voxel=.006,face=False),ang=53))
    global WING
    WING = Wings(tp-r0,(.31,-1,0))
    tex_dense(m,{'cloud*':.58,'wing*':1.07})
    return moves(m,{'fly':(28,True,fly),'glide':(40,True,glide),'swim':(32,True,swim),
                    'kneel':(24,False,kneel),'carry':(60,True,carry),'tuck':(30,True,tuck)},
                 new=('wing.tipL','wing.tipR'),
                 step={'fly':4,'glide':5,'swim':4,'kneel':4,'carry':5,'tuck':6})
