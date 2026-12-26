# 极地卫士：大白狮一样的北极熊。白鬃一绺压一绺，蓝眼罩、熊嘴筒往前伸，额头上贴着三颗冰晶，尾巴是一撮往上翘的雪
from kit import *
from mons._mon34 import thin_decals
from mons._mon35 import eye_art, own_eyes
from mons._mane38 import Mane, snout_soft, zig
from mons._mon38 import facets, flecks, gait, mend, round_nrm, trim_decals, unfold

BLUE, MID, PALE, WHITE, INK = '#b9e1f8', '#67b1d9', '#e4f5fe', '#f7fbff', '#1d4a68'
MASKC, MANE, MANE2, SHADE, ICE = '#128bd0', '#dfeff9', '#a9d0e6', '#8dc1de', '#7cc9e8'
MASK = [(0, .640), (.030, .636), (.062, .612), (.105, .603), (.145, .622), (.170, .648), (.192, .704, 1), (.160, .716), (.120, .731),
        (.080, .722), (.040, .700), (0, .690)]


def build():
    m = Mon('polarguard', gait='quad', energy=.88, heaviness=1.18, plant=True, ear_soft=.42, habit='look', attack_style='lunge')
    quad_rig(m, hip=(0, .235, .36), chest=(0, -.17, .40), top=(0, -.30, .94), legs=(.178, -.175, .235, .32),
             tail=[(0, .268, .43), (0, .355, .47), (.03, .395, .62)])
    # 身子：肩膀和屁股鼓出来，中间收一点；后腿有大腿和往后折的脚踝
    c = Clay(k=.045)
    c.tube([(0, .185, .385), (0, .03, .388), (0, -.16, .395)], r=[.180, .176, .180], ry=[.200, .188, .205], bones=['body', 'spine2'], name='torso')
    c.ell((0, -.225, .37), (.185, .150, .165), bone='spine2', name='chest')
    PR = (.086, .102, .056)
    c.ell((.132, .195, .335), (.118, .128, .150), bone='leg.bl', both=True, k=.030, name='thigh.bl')
    c.tube([(.150, .190, .280), (.176, .288, .200), (.178, .336, .125), (.176, .322, .060)], r=[.102, .080, .072, .070], bone='leg.bl', both=True, k=.022, name='leg.bl')
    pb = (.176, .296, .054); c.ell(pb, PR, bone='leg.bl', both=True, k=.018, name='paw.bl')
    c.ell((.140, -.160, .345), (.112, .118, .150), bone='leg.fl', both=True, k=.030, name='shoulder.fl')
    c.tube([(.160, -.160, .300), (.182, -.188, .200), (.188, -.212, .110), (.188, -.224, .060)], r=[.100, .092, .082, .076], bone='leg.fl', both=True, k=.022, name='leg.fl')
    pf = (.188, -.254, .054); c.ell(pf, PR, bone='leg.fl', both=True, k=.018, name='paw.fl')
    # 前腿后面的两个小毛尖
    c.cone((.190, -.095, .300), (.212, -.050, .262), .034, .003, bone='leg.fl', both=True, k=.012, name='elbow0.fl')
    c.cone((.192, -.105, .248), (.210, -.062, .212), .028, .003, bone='leg.fl', both=True, k=.012, name='elbow1.fl')
    hind = [c.prim_id(n) for n in ('leg.bl', 'leg.br', 'paw.bl', 'paw.br', 'thigh.bl', 'thigh.br')]
    legs = hind + [c.prim_id(n) for n in ('leg.fl', 'leg.fr', 'paw.fl', 'paw.fr', 'elbow0.fl', 'elbow0.fr', 'elbow1.fl', 'elbow1.fr')]

    def coat(ctx, cur):
        x, y, z = ctx.pos.T; x = abs(x)
        # 白肚皮，边上一排毛尖
        a = np.arctan2(y, x * 1.4)
        d = z - (.280 + .022 * abs(np.mod(y * 15.3, 1) - .5) * 2) + .30 * np.maximum(abs(y + .02) - .16, 0)
        d = np.maximum(d, np.where(np.isin(ctx.prim, legs), .02, -1))
        cur = cur + (rgb('#e6eef6') - cur) * aa_mask(d, .003)[:, None]
        # 后腿膝盖往下是深一号的蓝，分界是一道弧线；脚背是浅的
        h = np.isin(ctx.prim, hind)
        d = np.where(h, z - (.225 - 1.9 * np.maximum(y - .19, 0) * 0 + .10 * np.clip((y - .20) / .12, -1, 1)), 1)
        d = np.maximum(d, -(z - .088 + .5 * np.maximum(y - .245, 0)))
        cur = cur + (rgb(MID) - cur) * aa_mask(d, .003)[:, None]
        # 前腿里侧一条影子
        f = np.isin(ctx.prim, legs) & ~h
        d = np.where(f, np.maximum(x - .118 - .10 * np.maximum(.30 - z, 0) * .2, .080 - z), 1)
        return cur + (rgb('#8cc7e6') - cur) * aa_mask(d, .003)[:, None]
    skin = Skin(BLUE, coat, strokes(INK, paw_toes(pf, PR) + paw_toes(pb, PR), w=.0065))
    m.add(c.build('body', skin, tris=1230, face=False))

    # 鬃毛：一大团圆的，边上十来个胖胖的弯毛尖（位置照四面图量的），下沿深一号的蓝，白的压在上面收成几个尖
    F = Mane(k=.060)
    F.ball((0, -.165, .672), (.290, .208, .266), name='core')
    F.ball((.150, -.180, .600), (.165, .160, .150), name='jowl', both=True)
    F.ball((0, -.265, .840), (.232, .206, .154), name='crown')
    F.ball((0, -.325, .505), (.236, .190, .205), name='bib')
    # 胸前到两边：正中最长，一个比一个往后、往上
    lo = dict(tone=1, shade=0.)
    F.leaf([(0, -.44, .43), (0, -.470, .335), (0, -.425, .248)], .088, .040, hug=.35, **lo)
    F.leaf([(.09, -.42, .45), (.122, -.425, .360), (.128, -.365, .284)], .074, .040, both=True, hug=.35, **lo)
    F.leaf([(.17, -.33, .50), (.215, -.310, .430), (.235, -.235, .365)], .072, .042, both=True, hug=.35, **lo)
    F.leaf([(.21, -.21, .58), (.268, -.185, .500), (.292, -.110, .440)], .070, .042, both=True, hug=.35, **lo)
    # 两边：往外撇，尖往上弯一点
    sd = dict(both=True, hug=.34, shade=.34, line=.65)
    F.leaf([(.17, -.24, .68), (.290, -.215, .590), (.330, -.125, .500)], .076, .046, **sd)
    F.leaf([(.17, -.21, .78), (.300, -.180, .705), (.362, -.100, .665)], .076, .046, **sd)
    F.leaf([(.13, -.20, .87), (.262, -.140, .820), (.322, -.040, .815)], .074, .046, **sd)
    # 头顶：最大的一绺从发际线往后翻，尖甩到一边；两边各跟一绺
    F.leaf([(.09, -.40, .87), (.050, -.300, .985), (-.095, -.215, 1.012)], .092, .044, hug=.30, shade=.34, low=(-1, 0, -.6))
    F.leaf([(-.05, -.34, .92), (-.140, -.235, .945), (-.232, -.150, .975)], .080, .046, hug=.35, shade=.40)
    F.leaf([(.09, -.31, .93), (.180, -.215, .920), (.262, -.140, .915)], .074, .044, hug=.35, shade=.40)
    # 后面：从头顶一路往下披，三个往外翘的尖
    F.leaf([(.03, -.16, .92), (.050, -.040, .880), (.060, .030, .858)], .080, .040, hug=.45, shade=.38)
    F.leaf([(-.08, -.10, .84), (-.105, .010, .770), (-.110, .055, .712)], .080, .040, hug=.45, shade=.38)
    F.leaf([(.13, -.08, .80), (.170, .005, .715), (.182, .050, .650)], .078, .040, hug=.45, shade=.38)
    F.leaf([(-.17, -.08, .72), (-.215, -.010, .640), (-.225, .040, .580)], .072, .040, hug=.45, **lo)
    F.leaf([(.04, -.02, .72), (.055, .035, .640), (.060, .075, .585)], .084, .038, hug=.45, **lo)
    F.leaf([(.20, -.10, .64), (.238, -.040, .570), (.245, .000, .505)], .070, .038, hug=.45, **lo)
    F.leaf([(-.08, -.01, .66), (-.095, .035, .590), (-.110, .060, .540)], .070, .034, hug=.45, **lo)
    F.leaf([(.14, -.03, .66), (.155, .025, .590), (.150, .050, .535)], .066, .034, hug=.45, **lo)

    def tones(ctx, cur):
        # 一圈下沿是蓝的，白毛从上面盖下来，边是一排大小不一的毛尖
        x, y, z = ctx.pos.T.astype(float); a = np.degrees(np.arctan2(np.abs(x), -(y + .20)))       # 0 正前面，180 正后面
        base = np.interp(a, [0, 25, 50, 75, 100, 130, 180], [.405, .440, .500, .560, .610, .670, .705])
        e = z - base + zig(a, .055, 1 / 21., .5) - .02
        cur = cur + (rgb(MANE2) - cur) * aa_mask(e, .004)[:, None]
        ch = (.400 + .78 * np.abs(x) - z) + zig(np.abs(x), .022, 11.) + np.maximum(y + .36, 0) * 3             # 下巴底下一片倒三角的影子
        cur = cur + (rgb(MANE2) - cur) * aa_mask(ch, .004)[:, None] * .75
        e2 = z - base + zig(a, .040, 1 / 21., .5) + .050
        return cur + (rgb(SHADE) - cur) * aa_mask(e2, .004)[:, None] * .55
    flk = [((.243, -.315, .640), (.3, .2, 1), .036, .010), ((.232, -.330, .555), (.2, .1, 1), .040, .011), ((.196, -.392, .500), (.1, .1, 1), .034, .009)]
    flk += [(tuple(mirror(a)), tuple(mirror(b)), l, w) for a, b, l, w in flk]
    for q in F.parts('mane', Skin(MANE, tones, flecks('#5fb0dc', flk), shade=.40), 620, [F.tones([MANE, MANE2], SHADE)]): m.add(q)

    # 头：熊的长嘴筒，两腮收进鬃毛里
    h = Clay(k=.034)
    h.ell((0, -.355, .705), (.196, .190, .155), bone='head', name='head')
    h.ell((0, -.375, .592), (.176, .160, .108), bone='head', name='cheek')
    h.ell((0, -.535, .598), (.100, .118, .074), bone='head', k=.030, name='muzzle')
    h.ell((0, -.495, .528), (.104, .116, .052), bone='head', k=.050, name='jaw')
    hk = Skin(PALE, patch(WHITE, shape='front', c=(0, 0, 0), poly=smooth_poly([(0, .40), (.18, .42), (.19, .60), (.10, .60), (.05, .655), (0, .665)], sym=True), depth=.6, back_cut=-1),
              patch(MASKC, shape='front', c=(0, 0, 0), poly=smooth_poly(MASK, sym=True), depth=.6, back_cut=.02, edge_col=INK, edge_w=.0045))
    head = m.add(h.build('head', hk, tris=640, face=False))
    snout_soft(head, -.47, .505, .545)
    m.parts.remove(head); m.parts.insert(0, head)
    face(m, head, style='bead', at=(0, -.52, .664), size=(.074, .070), gap=.092, iris='#7d95a5', pupil=INK, rim=INK, mouth=None, cheek=None,
         brow=None, nose=None, skin_col=MASKC)
    own_eyes(m, head, (0, -.52, .664), .092, (.104, .096), up=.004, offset=.0044, draw=lambda cv, sd: eye_art(
        cv, sd, .034, .031, ink=INK, iris='#8ea6b4', ir=(.0205, .0235), pupil=INK, pr=(.0125, .0145), look=(-.006, .001), low='#c4d6df', rim=.0058,
        lid=(.010, .50), hl=((-.30, .34, .34, .30),),
        lines=[([(-.046, -.012), (-.030, -.001), (0, .013), (.030, .028), (.046, .037)], .0135, .5)]))
    m.add(face_draw(head, (0, -.60, .604), [
        ('fill', [(-.043, .008), (-.030, .018), (0, .020), (.030, .018), (.043, .008), (.026, -.014), (0, -.022), (-.026, -.014)], '#1f3f55'),
        ('fill', [(-.036, .008), (-.024, .014), (0, .015), (.024, .014), (.036, .008), (.016, .001), (-.016, .001)], '#6f8fa3')], n=6, name='nose'))
    m.add(face_draw(head, (0, -.59, .560), [
        ('line', [(0, .024), (0, -.002)], .0055, INK),
        *[q for s in (1, -1) for q in (('fill', [(-.066 * s, -.008), (-.050 * s, -.044), (-.036 * s, -.003)], '#ffffff'), ('line', [(-.066 * s, -.010), (-.050 * s, -.045), (-.036 * s, -.006)], .0050, INK))],
        ('line', [(-.094, .004), (-.082, -.010), (-.055, -.006), (-.025, .003), (0, -.003), (.025, .003), (.055, -.006), (.082, -.010), (.094, .004)], .0080, INK, .3)], n=9, offset=.0044))
    e = Puff([(-.040, -.030), (-.060, .012), (-.052, .062), (-.014, .092), (.030, .082), (.056, .044), (.052, .002), (.034, -.030)],
             at=(.186, -.315, .735), dir=(.42, .02, .9), face=(.42, -1, .06), thick=.060, rim=.018, cup=.25)
    m.bone('ear.L', 'head', e.at(0, 0), e.at(0, .08), both=True)
    m.add(e.part('ear.L', Skin(PALE, e.fill('#0f6fae', [(-.036, .000), (-.036, .046), (-.006, .066), (.030, .052), (.036, .016), (.024, -.012)], sides='front'),
                               e.fill('#2a9bdd', [(-.030, .004), (-.028, .044), (-.004, .056), (.006, .020), (.000, -.012)], sides='front')), bone='ear.L', tris=130), both=True)
    # 三颗冰晶躺在额头上，往后仰：根细、腰宽、尖收一大截
    def ice(x, y, z, lean, h, w, d):
        # 正前面一条棱：左半边亮、右半边暗，根细腰宽
        k = lambda q, f, t: [(0, -d * f, t), (q, -d * .10 * f, t), (q * .5, d * .8 * f, t), (-q * .5, d * .8 * f, t), (-q, -d * .10 * f, t)]
        P = np.array(k(w * .40, .60, -.012) + k(w, 1., h * .42) + [(0, -d * .05, h)], float)
        up = unit([lean, .36, 1.]); e1 = unit(np.cross([0, 1., 0], up)); e2 = np.cross(up, e1)
        return np.array([x, y, z]) + P[:, :1] * e1 + P[:, 1:2] * e2 + P[:, 2:] * up
    J = [ice(0, -.526, .728, 0, .236, .050, .050)] + [ice(s * .096, -.508, .752, s * .24, .156, .036, .036) for s in (1, -1)]
    def frost(ctx, cur):
        # 冰：上面透亮、往下一点点变蓝紫
        t = np.clip((ctx.pos[:, 2] - .735) / .17, 0, 1)[:, None]
        return rgb('#5a98dc') * (1 - t) + rgb('#a9e6f4') * t
    m.add(round_nrm(hard_part('ice', J, Skin('#a8dff0', frost, facets(J, '#e4fbff', '#3f82c4', light=(-.70, -.50, .50), up=.52, down=.12, amt=(.65, .55), soft=.06, ridge=('#2f74a8', .0022, 14)), shade=.2), 'head', sharp=None, glow=.12, line=.9)))
    # 尾巴：一把往上翘的毛刷，只有一个尖，后面一排往上扫的毛齿
    T = Clay(k=.012); big = lambda p: tuple(np.array([0, .28, .42]) + (np.asarray(p, float) - (0, .28, .42)) * 1.14)          # 整把放大一成多，原画的尾巴比这蓬
    T.tube([(0, .262, .420), *map(big, [(0, .340, .422), (.006, .395, .484), (.026, .412, .560), (.052, .398, .646)])], r=[.056, .090, .108, .077, .006], ry=[.060, .106, .128, .088, .008],
           bones=['tail1', 'tail2'], up=(0, -1, 0), name='tuft')
    for j, (a, b, r) in enumerate([((.0, .41, .395), (-.020, .512, .412), .050), ((.0, .44, .452), (-.012, .534, .492), .052), ((.010, .44, .515), (.012, .518, .582), .048),
                                   ((-.050, .405, .440), (-.120, .428, .492), .052), ((-.040, .405, .520), (-.090, .424, .592), .048),
                                   ((.060, .395, .430), (.120, .418, .474), .050)]):
        a, b = np.array(big(a)), np.array(big(b)); r = r * 1.12
        T.tube([tuple(a), tuple((a + b) / 2 + (0, 0, -.012)), tuple(b)], r=[r * .8, r * .62, .007], ry=[r, r * .8, .008], bone='tail2', name=f'curl{j}')
    m.add(T.build('tail', Skin(MANE, gradient(MANE2, axis=(0, 0, -1), lo=-.475, hi=-.425), fold_ao(.8, col=SHADE, lo=.30, hi=.7), shade=.45), tris=420, face=False, voxel=.009))
    tex_dense(m, {'mane': .8, 'mane_tips': .7, 'tail': .6, 'body': .8, 'ice': .8})
    thin_decals(m, ('lid',))
    trim_decals(m, ('eye', 'mouth'), sink=.0017)
    unfold(m, skip=('ice',))                                             # 贴图少剪几刀：每条缝上的点要存两份
    mend(m)
    return gait(m, .32, .10)
