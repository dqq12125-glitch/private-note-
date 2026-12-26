# 雪原虎：银灰的大老虎，鬃毛像狮子一样一绺压一绺，头顶一撮往一边甩的长毛；白脸颊、白爪子，长尾巴往旁边甩成一个大弯
from kit import *
from mons._mon34 import thin_decals
from mons._mon35 import eye_art, own_eyes
from mons._mon35b import tail_tube
from mons._mane38 import Mane, snout_soft, zig
from mons._mon38 import LENS, gait, slashes, mend, trim_decals, unfold

INK, COAT, SNOW, BELLY, BAND = '#19333f', '#c9cfda', '#eefcff', '#b9dae4', '#3b4c58'
MANE, MANE2, SHADE = '#d2d6dd', '#a3b0ba', '#93a2ad'
TAIL = [(0, .285, .440), (.060, .375, .368), (.140, .460, .350), (.205, .535, .400), (.225, .565, .490), (.212, .535, .600), (.200, .490, .710), (.208, .475, .795), (.232, .505, .860)]


def build():
    m = Mon('snowtiger', gait='quad', plant=True, energy=.92, habit='ear_flick', ear_soft=.48, attack_style='lunge')
    quad_rig(m, hip=(0, .235, .36), chest=(0, -.18, .39), top=(0, -.30, .94), legs=(.172, -.195, .250, .32), tail=[TAIL[0], TAIL[3], TAIL[-1]])
    c = Clay(k=.045)
    c.tube([(0, .200, .378), (0, .03, .378), (0, -.17, .385)], r=[.165, .160, .170], ry=[.186, .170, .190], bones=['body', 'spine2'], name='torso')
    c.ell((0, -.235, .37), (.165, .140, .155), bone='spine2', name='chest')
    PR = (.092, .112, .057)
    c.ell((.120, .215, .330), (.108, .118, .148), bone='leg.bl', both=True, k=.030, name='thigh.bl')
    c.tube([(.138, .205, .280), (.166, .290, .200), (.170, .318, .125), (.170, .305, .060)], r=[.096, .072, .066, .068], bone='leg.bl', both=True, k=.022, name='leg.bl')
    pb = (.172, .275, .054); c.ell(pb, PR, bone='leg.bl', both=True, k=.018, name='paw.bl')
    c.ell((.132, -.175, .345), (.104, .112, .150), bone='leg.fl', both=True, k=.030, name='shoulder.fl')
    c.tube([(.152, -.170, .300), (.174, -.190, .200), (.177, -.210, .110), (.177, -.220, .060)], r=[.094, .088, .078, .074], bone='leg.fl', both=True, k=.022, name='leg.fl')
    pf = (.178, -.248, .054); c.ell(pf, PR, bone='leg.fl', both=True, k=.018, name='paw.fl')
    legs = [c.prim_id(n + s) for n in ('leg', 'paw') for s in ('.fl', '.fr', '.bl', '.br')] + [c.prim_id(n) for n in ('thigh.bl', 'thigh.br', 'shoulder.fl', 'shoulder.fr')]
    S = 1.
    marks = [  # 背上六道：背脊上最宽，往下收成尖，稍稍往后弯
        ([(0, .000, .56), (.10, .000, .54), (.18, .006, .46), (.20, .018, .385)], .024), ([(0, .078, .56), (.10, .078, .54), (.18, .086, .46), (.20, .100, .375)], .025),
        ([(0, .150, .56), (.10, .151, .54), (.18, .160, .47), (.20, .176, .400)], .024), ([(0, .215, .55), (.10, .220, .53), (.17, .230, .46), (.20, .245, .385)], .023),
        ([(.02, .270, .52), (.10, .275, .48), (.18, .270, .40), (.235, .215, .315)], .024),
        ([(.12, .335, .37), (.19, .315, .31), (.235, .260, .255)], .019), ([(.10, .370, .235), (.17, .355, .205), (.235, .310, .185)], .014),
        # 肩上一道，前腿外侧两三道，都从外边往里收尖
        ([(.18, -.090, .430), (.235, -.140, .370), (.25, -.200, .315)], .022), ([(.20, -.090, .265), (.25, -.140, .232), (.262, -.195, .205)], .020),
        ([(.20, -.110, .180), (.25, -.155, .160), (.262, -.215, .148)], .017), ([(.262, -.215, .285), (.235, -.265, .252), (.190, -.29, .228)], .018),
        ([(.262, -.220, .195), (.235, -.275, .172), (.195, -.30, .160)], .015)]

    def coat(ctx, cur):
        x, y, z = ctx.pos.T; x = abs(x); leg = np.isin(ctx.prim, legs)
        d = np.maximum(z - .272 + .35 * np.maximum(abs(y + .02) - .17, 0), np.where(leg, .02, -1))
        cur = cur + (rgb(BELLY) - cur) * aa_mask(d, .003)[:, None]
        d = np.maximum(np.maximum(x - .155, .085 - z), np.where(leg & (z < .30) & (y < .05), -1, .02))                              # 腿里侧的影子
        cur = cur + (rgb('#a5b1bc') - cur) * aa_mask(d, .004)[:, None] * .8
        d = np.maximum(np.maximum(np.hypot(x / .100, (z - .270) / .095) - 1, 0) * .1 - .001, np.where((y < -.18) & ~leg, -1, .02))      # 鬃毛尖底下露出来的浅胸口
        cur = cur + (rgb('#e2f6fb') - cur) * aa_mask(d, .003)[:, None]
        return cur
    socks = lambda ctx, cur: cur + (rgb(SNOW) - cur) * aa_mask(ctx.pos[:, 2] - .092 - .012 * np.cos(ctx.pos[:, 0] * 60), .003)[:, None]
    skin = Skin(COAT, coat, slashes(c, BAND, marks), socks, strokes(INK, paw_toes(pf, PR) + paw_toes(pb, PR), w=.0065))
    m.add(c.build('body', skin, tris=1130, face=False))

    # 鬃毛：一大团圆的，边上十来个胖胖的弯毛尖（位置照四面图量的），下沿深一号的灰，浅的压在上面收成几个尖
    F = Mane(k=.060)
    F.ball((0, -.190, .670), (.264, .185, .232), name='core')
    F.ball((.012, -.285, .858), (.158, .186, .118), name='crown')
    F.ball((.125, -.180, .752), (.145, .150, .150), name='puff', both=True)
    F.ball((.135, -.200, .610), (.155, .160, .140), name='jowl', both=True)
    F.ball((0, -.320, .520), (.222, .172, .190), name='bib')
    lo = dict(tone=1, shade=0.)
    F.leaf([(0, -.42, .46), (0, -.442, .370), (0, -.392, .282)], .082, .038, hug=.35, **lo)
    F.leaf([(.085, -.41, .48), (.106, -.402, .395), (.098, -.350, .326)], .070, .038, both=True, hug=.35, **lo)
    F.leaf([(.155, -.34, .53), (.192, -.300, .460), (.200, -.230, .396)], .068, .040, both=True, hug=.35, **lo)
    F.leaf([(.19, -.23, .60), (.240, -.190, .525), (.252, -.115, .455)], .066, .040, both=True, hug=.35, **lo)
    sd = dict(both=True, hug=.34, shade=.34, line=.65)
    F.leaf([(.16, -.22, .70), (.292, -.205, .605), (.340, -.135, .505)], .074, .044, **sd)
    F.leaf([(.15, -.20, .82), (.290, -.180, .752), (.374, -.115, .700)], .074, .044, **sd)
    F.leaf([(.11, -.18, .89), (.238, -.130, .850), (.318, -.050, .815)], .070, .042, **sd)
    # 头顶一撮：从两只耳朵中间翻上去，三个尖都往一边甩；正中一个小尖落在额头上
    F.leaf([(-.10, -.40, .870), (-.128, -.350, .960), (-.066, -.285, 1.016)], .072, .042, hug=.22, shade=.30, low=(-1, 0, -.6))
    F.leaf([(-.03, -.40, .885), (.004, -.330, 1.000), (.108, -.255, 1.030)], .090, .046, hug=.22, shade=.30, low=(-.6, 0, -1))
    F.leaf([(.06, -.38, .885), (.130, -.300, .962), (.224, -.225, .975)], .078, .044, hug=.28, shade=.34)
    F.leaf([(-.06, -.28, .925), (-.128, -.170, .925), (-.178, -.085, .930)], .070, .042, hug=.35, shade=.36)
    F.leaf([(.03, -.20, .935), (.050, -.090, .905), (.066, -.015, .895)], .080, .040, hug=.45, shade=.36)
    F.leaf([(0, -.40, .905), (0, -.485, .880), (0, -.520, .808)], .048, .026, hug=.25, shade=0.)
    # 后面：一路往下披，尖往外翘
    F.leaf([(-.09, -.11, .86), (-.115, -.010, .800), (-.120, .035, .742)], .080, .040, hug=.45, shade=.36)
    F.leaf([(.10, -.09, .80), (.130, -.010, .725), (.135, .030, .660)], .080, .040, hug=.45, shade=.36)
    F.leaf([(-.17, -.09, .72), (-.212, -.030, .640), (-.222, .010, .580)], .070, .038, hug=.45, **lo)
    F.leaf([(.0, -.04, .73), (.0, .012, .650), (.0, .045, .580)], .084, .038, hug=.45, **lo)
    F.leaf([(.18, -.10, .68), (.220, -.050, .590), (.226, -.010, .520)], .070, .038, hug=.45, **lo)
    F.leaf([(-.10, -.04, .66), (-.115, .000, .595), (-.120, .025, .540)], .068, .034, hug=.45, **lo)
    F.leaf([(.10, -.04, .66), (.112, .005, .595), (.112, .030, .535)], .066, .034, hug=.45, **lo)

    def tones(ctx, cur):
        # 一圈下沿深一号，浅毛从上面盖下来，边是一排大小不一的毛尖；下巴底下一片倒三角的影子
        x, y, z = ctx.pos.T.astype(float); a = np.degrees(np.arctan2(np.abs(x), -(y + .20)))
        base = np.interp(a, [0, 25, 50, 75, 100, 130, 180], [.405, .440, .490, .545, .595, .655, .690])
        e = z - base + zig(a, .055, 1 / 21., .5) - .02
        ch = (.425 + .78 * np.abs(x) - z) + zig(np.abs(x), .022, 11.) + np.maximum(y + .34, 0) * 3
        cur = cur + (rgb(MANE2) - cur) * np.maximum(aa_mask(e, .004), aa_mask(ch, .004) * .8)[:, None]
        e2 = z - base + zig(a, .040, 1 / 21., .5) + .050
        return cur + (rgb(SHADE) - cur) * aa_mask(e2, .004)[:, None] * .6
    for q in F.parts('mane', Skin(MANE, tones, shade=.40), 620, [F.tones([MANE, MANE2], SHADE)]): m.add(q)

    # 头：宽脸颊，嘴筒往前顶一截
    h = Clay(k=.034)
    h.ell((0, -.370, .735), (.200, .165, .135), bone='head', name='head')
    h.ell((0, -.395, .625), (.188, .150, .098), bone='head', name='cheek')
    h.ell((0, -.548, .614), (.108, .092, .070), bone='head', k=.030, name='muzzle')
    h.ell((0, -.514, .558), (.100, .086, .046), bone='head', k=.050, name='jaw')
    for i, (z, zt, o) in enumerate(((.690, .668, .236), (.640, .608, .232), (.590, .548, .206))):
        lock(h, [(.150, -.380, z), (.196, -.350, (z + zt) / 2 + .006), (o, -.315, zt)], .040, bone='head', name=f'fur{i}.L', both=True, tip=.004)
    white = [(0, .40), (.26, .42), (.27, .685), (.196, .700), (.166, .655), (.130, .640), (.078, .652), (.040, .636), (0, .640)]
    face_marks = [([(0, -.40, .870), (0, -.50, .825), (0, -.53, .772)], .019), ([(.066, -.42, .866), (.054, -.50, .826), (.047, -.51, .796)], .016),
                  ([(.146, -.47, .728), (.163, -.45, .700), (.158, -.47, .668)], .0105, LENS), ([(.196, -.42, .705), (.196, -.42, .668), (.158, -.47, .636)], .013, LENS)]
    hk = Skin(COAT, patch(SNOW, shape='front', c=(0, 0, 0), poly=smooth_poly(white, sym=True), depth=.6, back_cut=-1),
              patch(SNOW, shape='front', c=(.094, 0, .722), r=(.044, .1, .050), depth=.6, back_cut=0.), patch(SNOW, shape='front', c=(-.094, 0, .722), r=(.044, .1, .050), depth=.6, back_cut=0.),
              slashes(h, BAND, face_marks))
    head = m.add(h.build('head', hk, tris=760, face=False))
    snout_soft(head, -.47, .535, .575)
    m.parts.remove(head); m.parts.insert(0, head)
    face(m, head, style='bead', at=(0, -.52, .714), size=(.060, .080), gap=.090, iris=INK, pupil=INK, rim=INK, mouth=None, cheek=None, brow=None, nose=None, skin_col=SNOW)
    # 眼睛：竖着的小黑眼珠，两边露白，上面一条斜下去的粗眼线
    own_eyes(m, head, (0, -.52, .714), .090, (.108, .112), up=.004, tilt=-16.5, draw=lambda cv, sd: eye_art(
        cv, sd, .034, .044, sclera=SNOW, ink=INK, iris=INK, ir=(.0225, .0375), pupil=INK, pr=(.018, .031), look=(-.002, -.004), low='#4d6b7a', rim=0,
        lid=(.032, .10), hl=((-.10, .42, .36, .27),), lines=[([(-.038, .0305), (-.020, .037), (.004, .040), (.028, .037), (.045, .029)], .0105, .45)]))
    m.add(face_draw(head, (0, -.60, .658), [
        ('fill', [(-.046, .006), (-.034, .014), (0, .014), (.034, .014), (.046, .006), (.026, -.018), (0, -.026), (-.026, -.018)], INK),
        ('fill', [(-.040, .005), (-.028, .010), (0, .009), (.028, .010), (.040, .005), (.022, -.012), (0, -.019), (-.022, -.012)], '#54646e'),
        ('line', [(0, -.022), (0, -.052)], .0065, INK)], n=6, name='nose', offset=.0050))
    m.add(face_draw(head, (0, -.60, .600), [
        ('fill', [(.040, -.012), (.054, -.042), (.068, -.008)], '#ffffff'), ('line', [(.041, -.012), (.054, -.042), (.068, -.008)], .0050, INK),
        ('line', [(-.090, .024), (-.078, .004), (-.048, -.012), (-.018, -.006), (0, .008), (.018, -.006), (.048, -.012), (.078, .004), (.090, .024)], .0085, INK, .3)], n=9, offset=.0062))
    e = Puff([(-.052, -.050), (-.062, .010), (-.052, .062), (-.024, .108), (.004, .128), (.036, .108), (.060, .052), (.062, -.050)],
             at=(.158, -.335, .806), dir=(.42, .06, 1), face=(.30, -1, .06), thick=.056, rim=.016, cup=.28)
    m.bone('ear.L', 'head', e.at(0, 0), e.at(0, .10), both=True)
    m.add(e.part('ear.L', Skin(COAT, e.fill('#86a0ac', [(-.036, -.020), (-.038, .024), (-.026, .072), (.002, .110), (.026, .078), (.036, .034), (.034, -.020)], sides='front'),
                               e.fill(COAT, [(-.044, -.030), (-.038, .004), (-.022, .016), (-.026, .034), (-.006, .020), (.000, .030), (.010, -.030)], sides='front')),
                 bone='ear.L', tris=130), both=True)
    body = next(p for p in m.parts if p.name == 'body')
    tail_tube(m, body, TAIL, [.044, .036, .034, .034, .035, .037, .041, .045, .046], ['tail1', 'tail2'],
              Skin(COAT, stripes(BAND, count=5, width=.42, u0=.10, u1=.80), tip(BAND, start=.86, soft=.008)), segs=9, samples=24, cap=.9)
    tex_dense(m, {'mane': .8, 'mane_tips': .7, 'tail': .7, 'body': .9, 'head': 1.2})
    thin_decals(m, ('lid',))
    trim_decals(m)
    unfold(m)                                             # 贴图少剪几刀：每条缝上的点要存两份
    mend(m)
    return gait(m, .32, .10, wag=.12)


def ride(m, hip, drop, wag=0):
    # 奖杯虎（trophytiger.py）还在用这一份，原样留着；雪原虎自己改用 _mon38.gait
    # 腿骨和身子同属根骨。下蹲时沿腿长收短，前后脚稍稍错开，脚底保持原高。
    from kit.anim import _ClipWriter

    def pose(cw):
        if cw.name in ('walk','run'):
            # 每条腿按脚掌的高度平移，落地段不滚动，抬脚时收腿。
            for f in range(1,cw.span+2):
                t = 2*np.pi*(f-1)/cw.span
                run = cw.name == 'run'
                for side,phase in enumerate((0,.11,.48,.59) if run else (.25,.75,0,.5)):
                    b='leg.'+('fl','fr','bl','br')[side]
                    u=((f-1)/cw.span+phase)%1
                    duty=.48 if run else .63
                    q=np.clip((u-duty)/(1-duty),0,1)
                    lift=(.072 if run else .051)*np.sin(q*np.pi)**2
                    reach=(.093 if run else .068)*(2*min(u/duty,1)-1-2*q*q*(3-2*q))
                    cw.set(f,b,loc=(0,reach*.84,lift*.32+.0021),
                           rot=[((1,0,0),.16*reach/hip)],scale=(1,1-lift*.68/hip,1))
                    cw._exact_bones.add(b)
                cw.set(f,'body',loc=(.007*np.sin(t),0,.013*np.sin(t if run else 2*t)),
                       rot=[((1,0,0),(.081 if run else .032)*np.sin(t)),
                            ((0,1,0),.036*np.sin(t))],scale=1)
                cw.set(f,'spine2',rot=[((1,0,0),-.055*np.sin(t-.35)),((0,0,1),.03*np.cos(t))])
        if cw.name in ('attack','happy'):
            for b in cw.info.legs:
                cw._exact_bones.add(b)
        if wag and cw.name in ('idle','walk','run','happy'):
            for f in range(1,cw.span+2):
                t = 2*np.pi*(f-1)/cw.span
                for i in (1,2):
                    cw.set(f,'tail'+str(i),rot=[((0,0,1),wag*np.sin(t-.96-.68*(i-1))),
                           ((1,0,0),.075*np.sin(t*2-i*.57))])
        if cw.name != 'happy':
            return
        a = _ClipWriter(cw.info,'kneel',24,loop=False)
        for f in range(1,26):
            s = .5-.5*np.cos(np.pi*min((f-1)/22,1))
            d = s*drop
            a.set(f,'body',loc=(0,0,-d))
            a.set(f,'head',rot=[((1,0,0),.135*s)])
            for j in ('fl','fr','bl','br'):
                a.set(f,'leg.'+j,loc=(0,(-.031 if j[0]=='f' else .026)*s,-d+.002*s),
                      scale=(1,1-d/hip,1))
        a.commit(tol_loc=.00018,tol_rot=.001,tol_scl=.0005)
    return clip_tweak(m,pose)
