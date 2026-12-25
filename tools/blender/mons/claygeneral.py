# 陶俑将军：站着的人形石狮将军，背往后拱、脑袋往前探。大方脸、宽宽的褐色鼻梁、压低的厚眉、咧嘴露尖牙，两块米杏色的胸甲、
# 有棱有角的深色肩甲、越往手腕越粗的方前臂和握紧的石拳；头后五节扇形盔脊（砖红、米杏相间），深褐色小王冠镶金边、正中一颗金黄宝石；
# 脊背正中一排短粗的尖石，尾巴从右边翘起来，胳膊上几道深色虎纹，石板上有细细的裂纹
import math

import numpy as np
from kit import *
from kit.base import rgb, smoothstep
from kit.motion import add_turn
from mons._mon35 import eye_art, own_eyes
from mons._rw1_locks import Locks
from kit.base import mix
from mons._mon35b import nrm_out, swing, tail_tube
from mons._mon68 import arc_slab, arm_bands, armor, warm_under
from mons._mon68b import _pt, add_hard, block8, cracks as crack, crown_band, frame3, poly_plate, seam_edge, shut_eyes, tuck_rim

CLAY, MID, DARK, CREAM, TAN = '#977468', '#82625a', '#59433e', '#f1e4de', '#d9b49c'
TERRA, GOLD, STRIPE, INK, CRACK = '#ab6b4c', '#eab64e', '#64463e', '#2c1b14', '#5a4038'
CLAY_H, CLAY_L, MID_H, MID_L, TAN_H, TAN_L, DARK_H, DARK_L = '#ae8e82', '#715650', '#957268', '#5f4640', '#ecd2be', '#ae8b78', '#745a53', '#432f2b'
TAIL = [(0, .095, .335), (-.100, .215, .255), (-.300, .185, .280), (-.425, .075, .490)]
ARM = [(.206, .010, .630), (.274, .016, .510), (.310, .012, .400), (.326, -.066, .250), (.332, -.104, .120)]
HY = -.165                                                # 脑袋的中线往前探


def build():
    m = Mon('claygeneral', gait='biped', heaviness=1.55, energy=.85, plant=True, arms_wide=True, punch=True,
            attack_style='swipe', habit='look', tail_wag=.45)
    m.bone('body', None, (0, 0, .26), (0, .02, .60))
    m.bone('head', 'body', (0, -.03, .63), (0, HY, .93))
    m.bone('leg.L', None, (.100, 0, .31), (.126, -.025, 0), both=True)
    m.bone('arm.L', 'body', ARM[0], ARM[3], both=True)
    m.bone('tail1', 'body', TAIL[0], (-.165, .225, .262))
    m.bone('tail2', 'tail1', (-.165, .225, .262), TAIL[3])

    def tone(hi, lo, amt=(.55, .60)):
        return facet_tone(hi=hi, lo=lo, up=.55, down=-.10, soft=.10, amt=amt)
    HL = {CLAY: (CLAY_H, CLAY_L), MID: (MID_H, MID_L), TAN: (TAN_H, TAN_L), DARK: (DARK_H, DARK_L)}

    def plate(name, poly, at, out, depth, col, bone='body', up=(0, 0, 1), both=False, cracks=(), edge=True, extra=(), **kw):
        fr = frame3(out, up)
        ls = [[_pt(at, fr, x, y, depth) for x, y in c] for c in cracks]
        L = [tone(*HL[col])] + ([seam_edge(HL[col][1])] if edge else []) + list(extra)
        if ls: L.append(crack(CRACK, ls, dir=fr[2]))
        add_hard(m, poly_plate(name, poly, at, out, up, depth, Skin(col, *L), bone, **kw), both)

    def block(name, P, S, col, bone, both=True, cracks=(), extra=(), follow=None, **kw):
        L = [tone(*HL[col])] + list(extra) + [crack(CRACK, [c], dir=d, depth=.05) for d, c in cracks]
        q = block8(name, P, S, Skin(col, *L), bone, **kw)
        if follow:                                             # 越往下越跟着胳膊走：抬手的时候肩甲不会空空地垂在那儿
            a = smoothstep(.30, .85, q.uv[:, 0]) * .92
            q.w = {bone: 1 - a, follow: a}
        add_hard(m, q, both)

    def lump(name, at, half, col, bone, rot=(0, 0, 0), both=False, e=.5, seg=8, rings=4, extra=(), taper=0., dense=.55):
        m.add(armor(name, at, half, Skin(col, tone(*HL[col]), *extra), bone, rot=rot, e=e, seg=seg, rings=rings, taper=taper, dense=dense), both=both)
    hexa = lambda a, b, k=.5: [(-a, 0), (-a * k, -b), (a * k, -b), (a, 0), (a * k, b), (-a * k, b)]

    # ---------- 里头的深色身子：胯、细腰、宽胸，背往后拱 ----------
    c = Clay(k=.03)
    c.bean([(.250, 0, 0), (.290, .108, .092, .004), (.370, .100, .092, .012), (.450, .122, .115, .024), (.545, .165, .150, .040),
            (.640, .185, .172, .052), (.730, .140, .155, .060), (.798, 0, 0, .06)], bones=['body'], name='torso')
    core = m.add(c.build('body', Skin('#745548'), tris=120, face=False))

    # 胸甲：两块又宽又平的六边石板，各往外转一点
    pec = [(-.078, -.034), (-.034, -.076), (.052, -.068), (.096, -.016), (.086, .044), (.034, .070), (-.052, .058), (-.080, .040)]
    plate('chest.L', pec, (.086, -.146, .538), (.40, -1, .12), .034, TAN, both=True, inset=.84, deep=.085, dense=.8,
          cracks=[[(.080, .020), (.056, .012), (.052, -.006), (.032, -.012)], [(-.026, -.068), (-.020, -.046), (-.030, -.030)]])
    # 脖子两边的斜方：胸甲和肩甲中间那块，不留一片黑
    plate('trap.L', [(-.050, .012), (-.030, -.038), (.028, -.042), (.052, -.004), (.034, .038), (-.026, .042)], (.122, -.066, .652), (.42, -1, .66), .026, MID, both=True,
          inset=.82, deep=.05, dense=.6, cracks=[[(.040, -.022), (.018, -.008), (.020, .010)]])
    # 肚子：胸甲下面一小块深的，再两排腹甲、腰带、六角扣、护裆
    plate('stern', [(-.060, .030), (-.042, -.028), (.042, -.028), (.060, .030)], (0, -.122, .438), (0, -1, -.10), .018, DARK, inset=.86, deep=.06, dense=.4)
    plate('abs1.L', [(-.045, .026), (-.045, -.020), (.030, -.026), (.052, .008), (.046, .026)], (.050, -.110, .392), (.42, -1, -.05), .024, CLAY,
          both=True, inset=.84, deep=.070, cracks=[[(.040, .020), (.022, .008), (.024, -.004)]])
    plate('abs2.L', [(-.042, .021), (-.038, -.021), (.030, -.021), (.044, .021)], (.046, -.104, .347), (.40, -1, 0), .021, MID, both=True, inset=.84, deep=.070)
    plate('flank.L', hexa(.052, .062), (.142, .000, .470), (1, -.25, -.20), .026, CLAY, both=True, inset=.82, deep=.055,
          cracks=[[(-.024, .050), (-.008, .022), (-.014, .004)]])
    block('belt', [(0, .004, .290), (0, .004, .334)], [(.132, .112), (.132, .112)], CLAY, 'body', both=False, cap=(.008, .008), ch=.45, dense=.7)
    plate('buckle', hexa(.044, .034, .55), (0, -.120, .312), (0, -1, 0), .022, TAN, inset=.80, dense=.9)
    plate('groin', [(-.062, .028), (-.030, -.034), (.030, -.034), (.062, .028)], (0, -.090, .258), (0, -1, -.25), .024, MID, inset=.84, dense=.5)
    plate('rump', [(-.075, .030), (-.040, -.040), (.040, -.040), (.075, .030)], (0, .092, .258), (0, 1, -.25), .024, MID, inset=.84, dense=.4)

    # ---------- 背：一片片六边石板拼起来，正中一排五根短粗的尖石 ----------
    back = [(.685, .224, .30), (.565, .208, -.04), (.462, .164, -.28)]
    for i, (z, y, tl) in enumerate(back):
        s = (1., .94, .80)[i]
        plate(f'back{i}.L', [(-.044 * s, .0), (-.034 * s, -.052), (.040 * s, -.052), (.070 * s, -.004), (.044 * s, .050), (-.030 * s, .052)],
              (.082 * s, y - .018, z), (.42, 1, tl), .026, (CLAY, CLAY, MID)[i], both=True, inset=.84, deep=.060, dense=.5,
              cracks=[[(-.020 * s, .046), (-.006 * s, .022), (-.012 * s, .004), (.002, -.008)], [(.058 * s, -.018), (.036 * s, -.022), (.030 * s, -.036)]])
    plate('hump.L', [(-.070, .020), (-.062, -.046), (.034, -.056), (.076, -.012), (.060, .040), (-.030, .052)], (.088, .122, .772), (.42, .52, 1), .026,
          CLAY, up=(0, -1, .5), both=True, inset=.84, deep=.075, dense=.5, cracks=[[(-.026, .044), (-.010, .018), (-.016, .000)], [(.062, -.010), (.040, -.004), (.030, -.020)]])
    # 肩胛两边各再拼两块，后背不留大片光秃秃的
    plate('blade0.L', [(-.050, .040), (-.056, -.030), (-.014, -.056), (.044, -.040), (.050, .026), (.010, .054)], (.158, .132, .640), (1, 1, .12), .026, MID, both=True,
          inset=.84, deep=.07, dense=.5, cracks=[[(-.036, .038), (-.014, .016), (-.020, .000), (.000, -.014)]])
    def spike(name, p, d, h_, rr, bone):
        """一根短粗的方尖石：底埋进石板里，四条棱斜切一刀"""
        p = np.asarray(p, float); d = np.asarray(d, float) / np.linalg.norm(d)
        sm = .85 if h_ < .1 else 1.; dp = .068 if bone == 'body' else .024      # 尾巴细，底不能从另一边戳出来
        m.add(block8(name, [p - d * dp, p + d * h_], [(rr * 1.25 * sm, rr * 1.25 * sm), (.010, .010)], Skin(TAN, facet_tone(hi=TAN_H, lo=TAN_L, up=.40, down=-.10, soft=.10, amt=(.7, .8))), bone,
                     side=(1, 0, .0), ch=.24, cap=(0, .005), dense=.5))
    for i, (p, el, h_, rr) in enumerate([((0, .158, .812), 58, .140, .050), ((0, .242, .768), 46, .175, .056), ((0, .262, .672), 26, .180, .056), ((0, .222, .554), 9, .138, .047),
                                         ((0, .176, .436), -5, .078, .033)]):
        a = math.radians(el)
        spike(f'spike{i}', p, (0, math.cos(a), math.sin(a)), h_, rr, 'body')

    for i, (p, d, h_, rr) in enumerate([((.120, .150, .785), (.50, .55, .75), .150, .046), ((.175, .150, .695), (.85, .60, .40), .155, .046)]):
        for sg in (1, -1):
            spike(f'side{i}{sg}', (p[0] * sg, p[1], p[2]), (d[0] * sg, d[1], d[2]), h_, rr, 'body')

    # ---------- 肩和胳膊 ----------
    def shoulder_rim(ctx, cur):
        """肩甲靠下那道箍：一条深缝，缝下面亮一点"""
        u = ctx.uv[:, 0]
        cur = cur + (rgb('#765a4e') - cur) * (smoothstep(.60, .63, u) * .7)[:, None]
        return cur + (rgb('#33231d') - cur) * (smoothstep(.024, .012, np.minimum(np.abs(u - .60), np.abs(u - .82))) * .95)[:, None]
    # 肩甲：一大块有棱有角的深色石头，从脖子边拱过肩头；下面露出带虎纹的上臂
    block('pauldron.L', [(.126, .012, .662), (.186, .006, .690), (.250, .000, .676), (.296, -.002, .624), (.312, -.004, .562)], [(.080, .038), (.110, .056), (.119, .066), (.117, .062), (.104, .048)], DARK, 'body', follow='arm.L',
          side=(0, 1, 0), ch=.46, cap=(0, .016), dense=.6, extra=(shoulder_rim,), cracks=[((.55, -.5, .8), [(.250, -.10, .712), (.236, -.06, .727), (.242, -.02, .737)])])

    plate('tier.L', hexa(.070, .058), (.318, -.004, .590), (1, -.30, .45), .024, MID, 'arm.L', both=True, inset=.82, deep=.06, dense=.6)

    def bands(ts, side):
        return (arm_bands(STRIPE, ARM, ts, w=.016, side=side, span=.62),)
    lump('delt.L', (.254, .004, .555), (.084, .092, .074), CLAY, 'arm.L', (0, -24, 0), True, e=.60, seg=8, rings=4, extra=bands([.12, .21], (1, -.5, .1)), dense=.8)
    block('upper.L', [(.270, .010, .535), (.296, .014, .480), (.309, .014, .425)], [(.060, .066), (.070, .074), (.064, .068)], CLAY, 'arm.L', ch=.40,
          cap=(0, 0), side=(1, 0, .3))
    # 前臂：肘那头窄，越往手腕越粗，最粗的地方就是护腕
    block('fore.L', [(.306, .014, .446), (.315, .002, .392), (.324, -.048, .300), (.327, -.078, .224)],
          [(.064, .070), (.095, .101), (.109, .110), (.104, .106)], CLAY, 'arm.L', ch=.36, cap=(.016, .014), side=(1, 0, .12), dense=.85,
          extra=bands([.445, .555, .665], (1, -.55, 0)),
          cracks=[((0, -1, 0), [(.372, -.14, .392), (.350, -.14, .365), (.356, -.14, .345), (.342, -.14, .325)]), ((0, -1, 0), [(.268, -.14, .225), (.286, -.14, .245), (.282, -.14, .262)]),
                                                     ((0, 1, 0), [(.280, .05, .375), (.300, .05, .335), (.292, .05, .310), (.310, .05, .285)]), ((0, 1, 0), [(.390, .05, .225), (.366, .05, .245), (.370, .05, .270)])])
    block('cuff.L', [(.328, -.078, .230), (.329, -.092, .178)], [(.082, .084), (.078, .080)], DARK, 'arm.L', ch=.36, dense=.4)
    # 拳头：手背一块，四根手指往里握，大拇指压在前面
    block('fist.L', [(.330, -.092, .188), (.333, -.102, .104), (.333, -.100, .054)], [(.088, .079), (.093, .077), (.078, .061)], CLAY, 'arm.L', ch=.34, cap=(.010, .016),
          dense=.6, cracks=[((1, -.3, 0), [(.42, -.04, .160), (.42, -.065, .135), (.42, -.055, .115), (.42, -.075, .100)])])
    for i, (x, w) in enumerate(((.290, .032), (.352, .032), (.405, .022))):
        lump(f'finger{i}.L', (x, -.170, .082 + .004 * i), (w, .050, .056), (CLAY, CLAY, MID)[i], 'arm.L', (-14, 0, 0), True, e=.45, seg=8, rings=3, dense=.45)
    lump('thumb.L', (.270, -.180, .148), (.046, .032, .027), MID, 'arm.L', (0, 26, 8), True, e=.55, seg=6, rings=3, dense=.45)

    # ---------- 腿：大腿、膝盖板、一整块直直的小腿、脚和三个深色的爪 ----------
    block('thigh.L', [(.098, .000, .312), (.108, -.002, .262), (.114, -.002, .212)], [(.056, .072), (.066, .078), (.056, .066)], CLAY, 'leg.L', ch=.38,
          cap=(.012, .010), cracks=[((0, -1, 0), [(.080, -.08, .310), (.098, -.08, .280), (.090, -.08, .262)])])
    plate('knee.L', hexa(.044, .038, .55), (.120, -.078, .188), (.12, -1, .12), .026, CLAY, 'leg.L', both=True, inset=.78, dense=.7)
    block('shin.L', [(.119, .002, .192), (.122, .002, .130), (.124, .002, .070)], [(.058, .062), (.066, .070), (.070, .074)], CLAY, 'leg.L', ch=.34,
          cap=(.012, .012), dense=.7, cracks=[((0, -1, 0), [(.092, -.07, .070), (.108, -.07, .092), (.102, -.07, .108), (.116, -.07, .125)]), ((.9, -.3, 0), [(.19, -.04, .185), (.19, -.015, .150), (.19, -.022, .130), (.19, .000, .110)]),
                                              ((0, 1, 0), [(.090, .07, .185), (.112, .07, .150), (.104, .07, .130), (.122, .07, .105)])])
    lump('foot.L', (.127, -.026, .036), (.086, .100, .036), CLAY, 'leg.L', both=True, e=.48, taper=-.10, seg=8, rings=4)
    for i, x in enumerate((-.054, .0, .054)):
        lump(f'toe{i}.L', (.127 + x, -.116 + abs(x) * .30, .026), (.0255, .044, .026), DARK, 'leg.L', (6, 0, x * 260), True, e=.7, seg=6, rings=3, dense=.45)

    # ---------- 尾巴：从右边翘起来，背上三根小尖石 ----------
    nrm_out(tail_tube(m, core, TAIL, [.090, .078, .058, .018], ['tail1', 'tail2'],
                      Skin(CLAY, tone(CLAY_H, CLAY_L), arm_bands(STRIPE, TAIL, [.36, .52, .68, .82], w=.014, side=(-.3, 0, 1), span=.8)),
                      segs=6, samples=9, dense=.6))
    for i, (p, d, h_, rr, bone) in enumerate([((-.140, .232, .298), (-.10, .35, 1), .110, .037, 'tail1'), ((-.300, .192, .308), (-.55, .20, 1), .112, .032, 'tail2'),
                                              ((-.380, .122, .410), (-.90, .20, .55), .088, .025, 'tail2')]):
        spike(f'tspike{i}', p, d, h_, rr, bone)

    # ---------- 头：方方的狮子脸 ----------
    h = Clay(k=.022)
    h.ell((0, HY + .004, .782), (.103, .102, .100), bone='head', name='skull')
    h.box((0, HY - .036, .662), (.087, .070, .058), round=.036, bone='head', k=.03, name='jaw')
    h.box((0, HY - .076, .700), (.060, .040, .036), round=.026, bone='head', k=.025, name='muzzle')
    h.tube([(0, HY - .066, .835), (0, HY - .094, .790), (0, HY - .112, .752)], r=[.034, .027, .025], ry=[.024, .021, .018], bone='head', k=.010, name='bridge')
    h.ell((0, HY - .120, .738), (.032, .018, .0150), bone='head', k=.006, name='nose')
    mask = smooth_poly([(0, .570, 1), (.070, .575), (.098, .620), (.104, .700), (.100, .775), (.078, .806), (.036, .800), (0, .796)], sym=True)
    cz = (0, HY, 0)
    hk = Skin(MID, patch(CREAM, shape='front', c=cz, poly=mask, depth=.60, back_cut=.0),
              prim_color([h.prim_id('bridge')], CLAY), prim_color([h.prim_id('nose')], '#7a594d'),       # 宽宽的褐色鼻梁接到扁扁的大鼻头
              strokes('#b99a8b', [[(.050, HY - .12, .752), (.058, HY - .12, .735), (.054, HY - .12, .716)]], w=.0035, depth=.06),
              warm_under(CREAM, '#efd3be', hi=.2))
    head = m.add(h.build('head', hk, tris=440, voxel=.0095, face=False))
    m.parts.remove(head); m.parts.insert(0, head)
    EY, GAP = (0, HY - .10, .778), .056
    face(m, head, style='bead', at=EY, size=(.052, .044), gap=GAP, iris='#7a5142', pupil=INK, rim=INK,
         mouth=None, cheek=None, brow=None, nose=None, skin_col=CREAM)
    own_eyes(m, head, EY, GAP, (.086, .074), n=5, offset=.0046, draw=lambda cv, sd: eye_art(
        cv, sd, .0315, .0255, ink=INK, iris='#7d5241', ir=(.0165, .0200), pupil='#241410', pr=(.0090, .0120), look=(-.005, -.003),
        rim=.0040, lid=(.008, .42), lid_w=.0095, lid_run=(-1.18, 1.18), hl=((-.30, .20, .34, .28),)))
    tuck_rim(m, d=.012)
    shut_eyes(m, head, EY, GAP, (.043, .037), ink=INK, skin_col=CREAM, tex=80, slant=.30, w=.008)
    # 咧嘴：近的一边（左手边）咧得高，露一整排牙和一颗尖牙
    m.add(face_draw(head, (0, HY - .13, .668), [
        ('fill', [(-.060, .008), (-.030, .000), (.004, -.002), (.040, .008), (.080, .034), (.074, .010), (.050, -.018), (.012, -.030), (-.030, -.024)], INK),
        ('fill', [(-.050, .003), (-.028, -.004), (.004, -.006), (.038, .003), (.071, .022), (.064, .006), (.044, -.013), (.010, -.023), (-.026, -.018)], '#fffdf8'),
        ('line', [(-.044, -.006), (0, -.013), (.040, -.006), (.066, .010)], .0028, '#b9a89c'),
        ('fill', dense_poly([(.036, .003), (.052, .011), (.047, -.012)]), '#ffffff'),
        ('line', [(.036, .002), (.047, -.013), (.053, .011)], .0034, INK),
        ('line', [(.079, .032), (.088, .046)], .0058, INK), ('line', [(-.060, .008), (-.068, .016)], .0052, INK),
        ('line', [(0, .046), (0, .000)], .0040, INK)], n=8, offset=.0062))
    tuck_rim(m, names=('mouth',), d=.0075)
    # 厚眉毛（靠鼻子压低）、两边米杏色的方腮板、下巴一块
    plate('brow.L', [(-.044, -.008), (-.040, -.018), (.034, -.004), (.050, .012), (.040, .022), (-.034, .010)], (.056, HY - .096, .812), (.34, -1, .25), .018,
          TAN, 'head', up=(-.22, 0, 1), both=True, inset=.82, deep=.045, dense=.7, edge=False)
    plate('cheekg.L', [(-.026, .050), (-.030, -.034), (-.008, -.058), (.026, -.046), (.030, .040), (.012, .058)], (.098, HY - .044, .706), (1, -.62, .02), .022, TAN,
          'head', both=True, inset=.80, dense=.7, cracks=[[(.004, .034), (-.004, .010)]])
    plate('chin', [(-.062, .022), (-.050, -.012), (-.034, -.026), (.034, -.026), (.050, -.012), (.062, .022)], (0, HY - .106, .616), (0, -1, -.25), .018, TAN, 'head', inset=.82, deep=.050, dense=.7)
    lump('neckg', (0, -.055, .640), (.112, .100, .050), MID, 'body', (14, 0, 0), e=.7, seg=10, rings=4, dense=.4)

    # ---------- 石头鬃毛：从额头往后梳的一股股石条，棱角分明，砖红和米杏相间，尖在后脑勺两边挑出来 ----------
    lump('helm', (0, HY + .040, .800), (.108, .094, .098), MID, 'head', e=.8, seg=6, rings=3)
    L = Locks((0, HY + .020, .780), (.105, .095, .100))
    L.fat = 1.32
    V = lambda x, y, z: (x, HY + y, z)
    strands = [('s0', [V(0, -.100, .868), V(0, -.062, .975), V(0, .050, 1.012), V(0, .140, .962), V(0, .205, .875)], [.038, .052, .050, .036, .004], False, TERRA),
               ('s1', [V(.050, -.096, .866), V(.072, -.060, .955), V(.094, .040, .985), V(.112, .130, .935), V(.132, .200, .860)], [.030, .043, .042, .030, .003], True, TAN),
               ('s2', [V(.090, -.084, .848), V(.128, -.050, .910), V(.152, .040, .912), V(.166, .125, .855), V(.190, .185, .782)], [.028, .040, .040, .030, .003], True, TERRA),
               ('s3', [V(.108, -.030, .780), V(.142, .010, .822), V(.150, .075, .800), V(.146, .135, .735), V(.160, .180, .665)], [.028, .040, .038, .028, .003], True, TAN),
               ('s4', [V(.030, .020, .900), V(.045, .100, .875), V(.052, .150, .805), V(.052, .175, .725), V(.064, .210, .665)], [.030, .045, .042, .028, .003], True, TERRA)]
    for name, P, w, two, col in strands:
        L.lock(name, P, w, both=two, thick=.62, sides=4, rings=6, side=(1, 0, 0) if not two else None, col=col)
    HI = {TERRA: ('#c4835f', '#86503a'), TAN: ('#f0d3b9', '#b48b72')}

    def stone(ctx, cur):
        u, a = ctx.uv[:, 0], (ctx.uv[:, 1] * 2 * np.pi + np.pi) % (2 * np.pi) - np.pi
        nz = np.asarray(ctx.nrm, float)[:, 2]
        out = cur.copy()
        for pid, sp in L.spec.items():
            on = ctx.prim == pid
            if not on.any(): continue
            hi, lo = HI[sp['col']]
            c = np.repeat(rgb(sp['col'])[None], on.sum(), 0)
            c = mix(c, hi, smoothstep(.45, .65, nz[on])[:, None])
            c = mix(c, lo, smoothstep(.05, -.25, nz[on])[:, None])
            c = mix(c, lo, ((1 - smoothstep(.05, .11, np.abs(a[on] - .1))) * smoothstep(.20, .32, u[on]) * (1 - smoothstep(.70, .82, u[on])))[:, None])     # 中间一道刻线
            out[on] = c
        return out
    p = L.k.part('mane', Skin(TAN, stone, L.k.contact('#4a2c20', '#6b4433', w=.0036, far=.014, amt=.35), shade=.15), margin=.03)
    p.n, p.sharp = None, 38
    m.add(p)

    # 王冠：一整圈弯的，五个齿，下沿一道金边，正中一颗菱形宝石；和盔脊、脸都隔着一道空
    ck = Skin('#4f3830', facet_tone(hi='#6d5146', lo='#3b2822', up=.75, down=.10, soft=.2, amt=(.5, .6)),
              lambda ctx, cur: cur + (rgb(GOLD) - cur) * smoothstep(.0015, -.0015, ctx.pos[:, 2] - .8475)[:, None])
    m.add(crown_band('crown', (0, HY), (.108, .124), .834, [.868, .905, .872, .918, .876, .934, .876, .918, .872, .905, .868], 58, .010, ck, 'head', flare=.010))
    for q in flat_part('gem', [np.array([(0, HY - .140, .902), (0, HY - .134, .856), (.017, HY - .134, .879), (-.017, HY - .134, .879), (0, HY - .146, .879), (0, HY - .124, .879)])],
                       GOLD, bone='head', hi='#fff0bb', lo='#b9822f', size=.03):
        m.add(q)

    def arms_out(cw):
        """走路、跑步、站着的时候胳膊再往外张一点：拳头不蹭脚，跑起来身子沉下去时也不插进地里"""
        k = {'run': 20., 'walk': 5., 'idle': 2., 'attack': 5., 'cast': 5., 'faint': 3.}.get(cw.name)
        if not k:
            return
        if cw.name == 'run':
            swing(cw, ['body'], .7)
        for f in sorted(cw._data.get('tail1', {})):                # 走起来尾巴往身后收，不和甩到后面的胳膊打架
            add_turn(cw, 'tail1', f, (0, 0, 1), {'run': -34., 'walk': -16.}.get(cw.name, 0.))
        if cw.name == 'idle':
            swing(cw, ['arm.L', 'arm.R'], .6)
        for b, sg in (('arm.L', -1), ('arm.R', 1)):
            for f in sorted(cw._data.get(b, {})):
                add_turn(cw, b, f, (0, 1, 0), sg * k)
    clip_tweak(m, arms_out)
    tex_dense(m, {'head': 1.3})
    return m
