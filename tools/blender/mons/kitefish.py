# 风筝鱼与暴风筝鱼共用的水滴身、鳍和红色鞍纹
from kit import *
from mons.buzzbee import X, Y, Z, air_hooks, follow

BLUE, ICE, DEEP, RAY, INK = '#3ab4e6', '#d7f2fd', '#2e86ba', '#235777', '#421c15'
MASK = [(0, .133), (.094, .165), (.148, .263), (.129, .434), (.11, .482),
        (.177, .527), (.209, .593), (.181, .628), (.16, .713), (.108, .757),
        (.065, .749), (.036, .704), (0, .609, 1)]
TAIL = [(0, .067, .301), (.018, .197, .265), (.071, .325, .248),
        (.135, .42, .287), (.193, .508, .365), (.253, .572, .449)]


def bands(ctx, col):
    # 鞍纹越过脊线，两侧随尾柄上扬；浅色腹线一直绕到尾鳍根部
    x, y, z = ctx.pos.T
    h = z - .262 - 1.95 * np.maximum(y - .294,0)**2
    def paint(c, d):
        a = aa_mask(d, .003)[:, None]
        col[:] = col * (1-a) + rgb(c)*a
    h += 1.8 * np.maximum(.203-y,0)
    paint(DEEP, h+.034)
    paint('#a8d6eb', h+.069)
    for cy, cz, w, slope in [(.19,.458,.032,.62), (.266,.366,.029,.36),
                              (.354,.318,.024,-.06), (.43,.352,.018,-.43)]:
        t = y - cy - slope * (z-cz)
        paint('#f35956', np.hypot(t, np.maximum(cz-z, 0)*.52) - w)
    return col


def fins(m, storm):
    # 耳鳍的膜和三道放射纹在两侧都画
    e = Puff([(-.04,-.058), (.008,.062), (.086,.144), (.18,.182,1), (.141,.092),
              (.139,.042), (.155,.004,1), (.125,-.039), (.124,-.103,1), (.05,-.09)],
             at=(.177,-.135,.678), face=(.41,-1,0), thick=.057, rim=.011, cup=.075)
    if not storm:
        m.bone('ear.L','head',e.at(0,0),e.at(.124,.06),both=True)
    m.add(e.part('ear.L', Skin(BLUE, e.fill('#83cbe6', [(0,-.01),(.063,.072),(.182,.184,1),
                  (.175,-.05),(.14,-.12),(.047,-.064)]),
                  e.line(INK,[(.01,.006),(.075,.12),(.181,.18)],.0055),
                  e.line(INK,[(.021,-.009),(.092,.011),(.153,.003)],.005),
                  e.line(INK,[(.013,-.038),(.067,-.08),(.126,-.095)],.005),
                  e.edge(DEEP,.009)), bone='head' if storm else 'ear.L', tris=168 if storm else 250),both=True)
    d = Puff([(-.114,-.04),(-.086,.062),(-.023,.135),(.066,.169,1),(.056,.109),
              (.084,.05),(.092,-.053)], at=(0,-.15,.832),face=(1,-.16,0),thick=.061,rim=.011)
    m.add(d.part('crest', Skin(BLUE,d.edge(DEEP,.011),d.line(INK,[(-.055,0),(-.021,.095),(.037,.154)],.006),
                    d.line(RAY,[(.003,-.022),(.021,.038),(.05,.065)],.006)),bone='head',tris=133 if storm else 202))
    if not storm:
        back = Puff([(-.062,-.062),(-.049,.081),(.018,.126),(.057,.104),(.074,.009),(.081,-.094)],
                    at=(0,.188,.424),dir=(0,.33,1),face=(1,0,0),thick=.044,rim=.009)
        m.add(back.part('dorsal', Skin(BLUE,back.edge(DEEP,.011),
                      back.line(RAY,[(-.052,.073),(.002,.066),(.05,.041)],.005)),bone='body',tris=152))
    shape = [(-.076,-.008),(-.014,.158),(.109,.287),(.188,.317,1),(.148,.193),(.12,.065),
             (.081,.013,1),(.125,-.028),(.159,-.141,1),(.057,-.116),(-.074,-.045)] if storm else [
             (-.073,-.014),(-.011,.156),(.092,.283),(.188,.321,1),(.122,.186),
             (.092,.065),(.104,-.001),(.154,-.036,1),(.072,-.074),(-.064,-.05)]
    f = Puff(shape,at=(.37,.574,.342) if storm else (.225,.55,.434),face=(.86,-.63,0),thick=.074,rim=.012,cup=.055)
    rays = [f.line(RAY,[(-.01,.091),(.077,.151),(.155,.182)],.005),
            f.line(RAY,[(.015,.062),(.09,.102),(.118,.113)],.005),
            f.line(RAY,[(.05,-.061),(.103,-.093),(.155,-.12)],.005)] if storm else []
    m.add(f.part('fluke',Skin(BLUE,gradient(DEEP,axis=(0,0,-1),lo=-.55,hi=-.33),f.edge('#8ddaf7',.009),*rays),
                 bone='tail2',tris=218 if storm else 328))


def fish(storm=False):
    m = Mon('stormkite' if storm else 'kitefish', gait='swim', hover=.088, energy=.88,
            attack_style='wing' if storm else 'lunge', tail_wag=.46, ear_soft=.72, wing_speed=.86)
    m.bone('body',None,(0,0,.151),(0,-.078,.493))
    m.bone('head','body',(0,-.078,.493),(0,-.157,.828))
    m.bone('arm.L','body',(.13,-.098,.472),(.155,-.228,.327),both=True)
    # 暴风筝鱼靠翼和前鳍推进，后脚并在身下随身体起伏
    if not storm:
        m.bone('leg.L','body',(.122,.012,.269),(.128,-.045,.053),both=True)
    # 分叉尾向外舒展，避开翼尖
    tail=TAIL if not storm else TAIL[:3]+[(.17,.42,.276),(.272,.514,.317),(.391,.602,.366)]
    m.bone('tail1','body',tail[1],tail[3])
    m.bone('tail2','tail1',tail[3],tail[-1])
    c = Clay(k=.052)
    c.ell((0,.006,.352),(.181,.207,.222),bone='body',name='belly')
    c.ell((0,-.064,.486),(.157,.145,.173),bone='body',name='neck')
    c.ell((0,-.154,.659),(.212,.193,.195),bone='head',name='head')
    c.ell((0,-.22,.573),(.214,.161,.119),bone='head',k=.036,name='cheek')
    c.ell((.129,.022,.224),(.096,.126,.111),bone='body' if storm else 'leg.L',both=True,name='hip.L')
    c.ell((.119,-.046,.066),(.056,.073,.067),bone='body' if storm else 'leg.L',both=True,name='foot.L')
    skin = Skin(BLUE,bands,patch(ICE,shape='front',c=(0,0,0),poly=smooth_poly(MASK,sym=True),
                prim=[c.prim_id(n) for n in ('belly','neck','head','cheek')],depth=.02),
                spots('#aae9ff',[(-.035,-.29,.792,.017),(.19,-.052,.259,.012)],both=False),
                strokes(INK,[[(x,-.102,.004),(x,-.115,.039),(x,-.118,.064)] for x in (.102,.14)],w=.0055))
    body = m.add(c.build('body',skin,tris=1270 if storm else 1830,face=False))
    face(m,body,style='bead',at=(0,-.33,.672),gap=.099,size=(.083,.104),
         pupil=INK,rim=INK,iris='#54becb',cheek=None,mouth=None,skin_col=ICE)
    m.add(face_draw(body,(0,-.385,.594),[
        ('oval',(0,0,.042,.044),INK),('oval',(0,0,.035,.037),BLUE),
        ('oval',(0,-.002,.016,.02),INK),('oval',(.001,-.004,.009,.012),'#f95e56'),
        ('oval',(-.019,.02,.009,.005),'#a9e9fb')]))
    if storm:
        for s in (-1,1):
            m.add(face_draw(body,(s*.054,-.343,.719),[
                ('line',[(-s*.007,-.009),(0,.003),(s*.012,.013)],.006,INK)],name='brow.L' if s>0 else 'brow.R'))
    arm = limb(body,[(.125,-.098,.469),(.174,-.166,.393),(.158,-.23,.327)],
               [.043,.052,.044],skin=Skin(BLUE,gradient(DEEP,axis=(0,0,-1),lo=-.37,hi=-.278),
               strokes(INK,[[(x,-.268,.289),(x,-.274,.319),(x+.012,-.253,.344)]
                       for x in (.135,.168)],w=.005,both=False)),tris=123 if storm else 182)
    m.add(arm,both=True)
    m.add(limb(body,tail,[.152,.136,.106,.078,.057,.022],bones=['body','tail1','tail2'],
               name='tail',skin=Skin(BLUE,bands),tris=316 if storm else 472,until=.21))
    fins(m,storm)
    return tex_dense(m,{'ear*':1.05,'tail':1.18,'crest':.84,'fluke':.93})


def airborne(turn, t, kind):
    """风筝鱼没有翅膀：身子放平往前飘，身子和尾巴一节节起伏，两只大耳鳍当翅膀扑（滑翔时张着不动）"""
    flap, swim = kind == 'fly', kind == 'swim'
    pitch = (1.02 if swim else .88) + (.085 if flap else .02) * math.sin(t)
    base = .14 if swim else .28
    turn('root', loc=(0, .20, base + (.045 if flap else .015) * math.sin(t - 1.2)))
    turn('body', (X, pitch))
    turn('head', (X, -pitch * .86 - (.05 * math.sin(t) if flap else 0)),
         (Z, .08 * math.sin(t + .8) if swim else 0))
    wave = .30 if flap else (.05 if not swim else 0)
    yaw = .42 if swim else (.10 if flap else .03)
    turn('tail1', (X, -.62 + wave * math.sin(t - 1.3)), (Z, yaw * math.sin(t - 1.1)))
    turn('tail2', (X, -.20 + wave * 1.25 * math.sin(t - 2.4)), (Z, yaw * 1.25 * math.sin(t - 2.2)))
    off = follow((.122, .012, .269), (0, 0, .151), pitch)
    for side, s in (('L', 1), ('R', -1)):
        if flap:
            ear = ((X, .55), (Y, -s * (.16 + .50 * math.sin(t))), (Z, s * (.06 + .12 * math.cos(t))))
        elif swim:
            ear = ((Z, s * (.50 + .14 * math.sin(t - .6))),)
        else:
            ear = ((X, .55), (Y, -s * (.20 + .03 * math.sin(t))), (Z, s * .06))
        turn('ear.' + side, *ear, scale=None if swim else (1.3, 1.3, 1.3))
        turn('arm.' + side, (X, .55 + (.30 * s * math.sin(t) if swim else .08 * math.sin(t - 1))))
        turn('leg.' + side, (X, pitch + .30 + (.16 if swim else .08) * s * math.sin(t - 1.4) * (1 if swim else s)), loc=off)


def build():
    m = fish()
    return air_hooks(m, {'fly': (30, lambda turn, t: airborne(turn, t, 'fly')),
                         'glide': (36, lambda turn, t: airborne(turn, t, 'glide')),
                         'swim': (30, lambda turn, t: airborne(turn, t, 'swim'))})
