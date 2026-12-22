# 竖琴鱼，肩下和尾鳍各有一扇竖琴，金弦、音符在膜两面都看得见
from kit import *

BLUE, DEEP, LINE = '#62cadd', '#418eaf', '#285c75'
MILK, WHITE, GOLD, INK = '#dff7fa', '#fffdf3', '#ffd15b', '#204e63'
MASK = [(0,.137),(.146,.177),(.196,.301),(.183,.43),(.144,.516),(.2,.569),
        (.206,.64),(.159,.676),(.138,.76),(.074,.771),(.03,.704),(0,.706)]


def harp(f, field, strings, note, s):
    # 用同一组局部坐标画亮弦和符头，弦头留在蓝色外框里面
    x,y = note
    # 尾琴的竖向是局部纵轴，胸琴的竖向是反过来的横轴
    def local(a,b):
        return (x+s*a,y+s*b) if s>1 else (x-s*b,y+s*a)
    return [f.fill(WHITE if s>1 else '#66b6c9',field),
            *[f.line(GOLD,[a,b],.005,taper=False) for a,b in strings],
            f.fill(GOLD,[local(.014*np.cos(t),.011*np.sin(t)) for t in np.arange(8)*np.pi/4]),
            f.line(GOLD,[local(.009,0),local(.01,.022),local(.012,.043),
                         local(.027,.033)],.0055,taper=False)]


def fork(m):
    f = Puff([(-.084,-.078),(-.08,.106),(-.025,.228),(.143,.286),(.26,.378),(.343,.408,1),
              (.297,.332),(.277,.246),(.212,.155),(.197,.138,1),(.259,.089),(.29,-.013),
              (.344,-.123,1),(.261,-.093),(.204,-.04),(.148,.06),(.093,-.013),(.017,-.083)],
             at=(.176,.343,.332),face=(.69,-.78,0),thick=.087,rim=.014)
    field = [(-.052,.072),(-.045,.215),(.036,.245),(.128,.253),(.218,.323,1),
             (.171,.24),(.12,.138),(.082,.113),(.021,.099)]
    strings = [((x,.093+.36*x),(x+.055,.229+.38*x)) for x in (-.017,.023,.064,.104,.14)]
    sk = Skin(BLUE,*harp(f,field,strings,(.071,.168),1.08),
              f.line(LINE,[(-.033,.214),(.122,.251),(.23,.325),(.309,.392)],.008),
              f.line(LINE,[(.093,.112),(.137,.154),(.206,.293),(.299,.384)],.008),
              f.line(LINE,[(.149,.058),(.199,.139),(.245,.186)],.008),
              f.line(DEEP,[(.167,.098),(.23,.06),(.275,-.028),(.324,-.082)],.008),
              f.edge(DEEP,.012))
    m.add(f.part('lyre',sk,bone='tail2',tris=476))


def bands(ctx,col):
    # 侧纹随身体往背后抬起，两侧共用高度曲线
    x,y,z = ctx.pos.T
    h = z-.467-.82*y
    for level,width in [(-.01,.016),(-.145,.013)]:
        a = aa_mask(np.maximum(abs(h-level)-width,-.172-y),.003)[:,None]
        col = col*(1-a)+rgb(GOLD)*a
    return col


def build():
    m = Mon('harpfin',gait='swim',energy=.8,hover=.071,ear_soft=.56,
            attack_style='lunge',tail_wag=.43)
    m.bone('body',None,(0,.041,.154),(0,-.043,.505))
    m.bone('head','body',(0,-.043,.505),(0,-.104,.864))
    m.bone('tail1','body',(0,.157,.299),(.087,.277,.272))
    m.bone('tail2','tail1',(.087,.277,.272),(.246,.473,.475))
    c = Clay(k=.043)
    c.ell((0,.034,.375),(.269,.286,.254),bone='body',name='body')
    c.ell((0,-.083,.664),(.256,.231,.229),bone='head',name='head')
    c.ell((0,-.149,.597),(.24,.187,.125),bone='head',name='cheeks')
    c.ell((.142,-.018,.151),(.075,.083,.09),bone='body',both=True,name='hip.L')
    c.ell((.153,-.07,.061),(.064,.071,.061),bone='body',both=True,name='foot.L')
    sk = Skin(BLUE,bands,patch(MILK,shape='front',c=(0,0,0),poly=smooth_poly(MASK,sym=True),depth=.011),
              spots(GOLD,[(.195,-.094,.18,.028)],stretch=(1.05,1,2)),
              strokes(LINE,[[(x,-.148,.047),(x,-.144,.023),(x,-.089,.003)] for x in (.14,.172)],w=.0055))
    body = m.add(c.build('body',sk,tris=1520,face=False))
    face(m,body,at=(0,-.31,.685),size=(.051,.081),gap=.105,style='bead',
         iris='#28576e',pupil=INK,rim=INK,mouth=None,cheek=None,skin_col=MILK)
    m.add(face_draw(body,(0,-.336,.622),[
        ('fill',[(-.039,.011),(0,.017),(.037,.011),(.032,-.015),(0,-.031),(-.03,-.018)],INK),
        ('oval',(.005,-.012,.023,.01),'#fa9585')],offset=.00155,n=6))
    e = Puff([(-.051,-.028),(-.055,.066),(-.004,.15),(.049,.166),
              (.057,.108),(.077,.044),(.057,.004),(.007,-.028)],
             at=(.173,-.071,.82),dir=(.38,.21,1),face=(.66,-1,.07),thick=.084,rim=.013,cup=.164)
    m.bone('ear.L','head',e.at(0,0),e.at(0,.146),both=True)
    m.add(e.part('ear.L',Skin(BLUE,e.edge('#9de8f6',.012),
          e.line(LINE,[(-.035,-.005),(-.03,.067),(.023,.15)],.007)),bone='ear.L',tris=194),both=True)
    # 胸鳍沿着脸侧向下绕，琴尖向后上方收
    a = Puff([(-.071,-.029),(-.062,.104),(-.023,.195),(.067,.28),(.203,.32),
              (.246,.34,1),(.213,.264),(.182,.17),(.142,.135),(.072,.062),(.061,-.043)],
             at=(.243,-.236,.372),dir=(.61,.88,.245),face=(.80,-.66,.12),thick=.07,rim=.013)
    field = [(-.04,.053),(.039,.062),(.135,.143),(.177,.202),(.212,.304,1),
             (.089,.269),(.011,.205),(-.04,.129)]
    strings = [((-.04,.074),(.013,.202)),((-.012,.061),(.05,.237)),
               ((.042,.073),(.11,.276)),((.105,.118),(.168,.293))]
    sk = Skin(BLUE,*harp(a,field,strings,(.116,.235),.93),
              a.line(LINE,[(-.044,.066),(-.031,.16),(.064,.252),(.207,.309)],.0075),
              a.line(LINE,[(.034,.061),(.145,.15),(.181,.221),(.211,.302)],.007),
              a.edge(DEEP,.012))
    m.add(a.part('harp.L',sk,bone='fin.L',tris=269),both=True)
    w = Puff([(-.063,-.064),(.046,-.048),(.078,.086),(.053,.228),(.013,.278),
              (.002,.248,1),(-.03,.264),(-.056,.219),(-.069,.135)],
             at=(.22,-.099,.589),dir=(.09,-.99,-1),face=(1,-.34,.04),thick=.087,rim=.015,size=1.13)
    m.bone('arm.L','body',w.at(0,0),w.at(0,.227),both=True)
    # 胸鳍随手臂收放，避免划水时从手腕处脱开
    m.bone('fin.L','arm.L',a.at(0,0),a.at(.15,.222),both=True)
    m.add(w.part('arm.L',Skin(BLUE,w.edge(DEEP,.01),*[w.line(GOLD,[(x,-.019),(x+.015,.121),
          (x-.015,.263)],.012,taper=False) for x in (-.032,.029)]),bone='arm.L',tris=259),both=True)
    m.add(limb(body,[(0,.128,.297),(.084,.263,.297),(.147,.342,.352),(.223,.437,.428)],
               [.157,.136,.107,.044],skin=Skin(BLUE,bands,patch('#a9d7e5',c=(.108,.29,.086),r=(.24,.35,.138))),
               name='tail',bones=['body','tail1','tail2'],tris=336))
    fork(m)
    return tex_dense(m,{'lyre':1.6,'harp*':1.57})
