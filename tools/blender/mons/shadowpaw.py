# 影爪兽：紫面罩、圆头、收着的腰；尾巴从屁股上直直竖起来，面罩和眼睛绕到脸侧面
from kit import *
from mons._mon62 import *

COAT, SHADE, MINK = '#4c4b50', '#333237', '#94796d'
INK, PLUM, IRIS = '#321719', '#ac46a7', '#68393f'
CY = -.222                                            # 头的竖轴
# 横坐标是绕头转的度数：0 正前方，90 正侧面
MASK = [(0, .614), (10, .605), (21, .574), (36, .557), (56, .558), (76, .604), (87, .690), (87, .760, 1), (64, .730), (42, .724), (22, .736), (15, .704), (8, .673), (0, .663)]
MUZZLE = [(0, .400), (32, .418), (56, .440), (72, .478), (80, .530), (74, .580), (45, .610), (0, .640)]
BLAZE = [(0, .630), (10, .645), (15, .690), (13, .738), (7, .777), (0, .790)]
TAIL = [(0, .205, .395), (0, .292, .450), (0, .330, .545), (0, .332, .645), (0, .368, .722), (0, .424, .748)]


def chest(trunk, limbs):
  # 胸口一整块竖着的椭圆，从下巴底下一直连到肚皮；背上、耳朵后面都不沾。腿根盖住的那点也画上，边才完整
  def layer(ctx, cur):
    x, y, z = ctx.pos.T
    n = ctx.nrm
    trunk_, limb_ = np.isin(ctx.prim, trunk), np.isin(ctx.prim, limbs)
    a = np.sqrt((x/.121)**2+((z-.315)/.165)**2)
    front = np.where(((y < -.165) & (n[:, 1] < .2) & trunk_) | ((y < -.12) & (n[:, 1] < .5) & limb_), (a-1)*.115, 9)
    belly = np.where((n[:, 2] < -.35) & (y > -.30) & trunk_, np.maximum(np.abs(x)-.105, y-.135), 9)
    sd = np.minimum(front, belly).astype(F32)
    e = (aa_mask(sd-.0026, .0026)-aa_mask(sd+.0018, .0026))[:, None]
    cur = cur*(1-e)+rgb(INK)*e
    k = aa_mask(sd, .0026)[:, None]
    return cur*(1-k)+rgb(MINK)*k
  return layer


def poses(cw):
    n = cw.span
    # 前腿踩在地上，身子仰得太多腿就被拉长：只留一小半
    keep = dict(hit=.28, cast=.30, happy=.55, attack=.7).get(cw.name)
    if keep:
        damp(cw, {'body': keep, 'spine2': keep, 'neck': .6 if cw.name == 'cast' else 1})
    if cw.name == 'idle':
        for f in range(1, n+2):
            u = 2*np.pi*(f-1)/n
            add_turn(cw, 'head', f, (0, 0, 1), -25*np.sin(u))
            add_turn(cw, 'tail1', f, (0, 0, 1), 20*np.sin(u))
            add_turn(cw, 'tail1', f, (0, 1, 0), -24*np.sin(u))
            add_turn(cw, 'tail2', f, (0, 1, 0), -8*np.sin(u))
    ground(cw, .003)


def build():
    m = Mon('shadowpaw', gait='quad', energy=.93, ear_soft=.68, tail_wag=1.1,
            habit='tail_wag', plant=True, attack_style='lunge')
    quad_rig(m, hip=(0, .195, .345), chest=(0, -.160, .36), neck=(0, -.205, .468),
             top=(0, -.235, .883), legs=(.124, -.178, .222, .305), tail=[TAIL[1], TAIL[2], TAIL[3], TAIL[5]])
    c = Clay(k=.036)
    # 身子：背线一条微微鼓起来的弧，肚子下面不收得太细
    c.tube([(0, .152, .338), (0, .050, .326), (0, -.070, .318), (0, -.180, .325)],
           r=[.180, .176, .168, .167], ry=[.139, .158, .168, .166], bones=['body', 'spine2'], name='body')
    c.ell((0, -.196, .350), (.160, .146, .190), bone='spine2', name='chest')
    c.ell((0, -.205, .468), (.142, .138, .120), bone='neck', name='neck')
    # 头：后脑勺圆、鼻梁往前挺、下巴往后收
    c.ell((0, -.214, .662), (.262, .203, .221), bone='head', name='skull')
    c.ell((0, -.262, .566), (.262, .184, .134), bone='head', name='jaw')
    c.ell((0, -.352, .668), (.090, .096, .120), bone='head', name='bridge', k=.05)
    c.ell((0, -.390, .553), (.146, .130, .106), bone='head', name='muzzle', k=.040)
    c.ell((0, -.500, .588), (.038, .028, .024), bone='head', name='nub', k=.034)      # 鼻头：侧面看得到一个小尖
    # 脸颊两撮毛：根在脸后半边，顺着脸往后往下长；侧面看是两根朝后的尖，正面看从脸边探出来
    for j, (z, x, y) in enumerate([(.596, .324, -.098), (.532, .298, -.104)]):
        lock(c, [(.190, -.272, z+.040), (.250, -.196, z+.024), (x, y, z-.006)], .080, bone='head', both=True, tip=.010, k=.018, name=f'tuft{j}.L')
    c.ell((.106, .162, .285), (.090, .142, .146), bone='leg.bl', both=True, k=.070, name='haunch.L')
    pr = (.066, .082, .049)
    pf = leg(c, (.128, -.172, .330), (.126, -.180, 0), r=(.078, .061), paw=pr, knee=(.127, -.166, .169), bone='leg.fl')
    pb = leg(c, (.122, .200, .278), (.126, .226, 0), r=(.076, .057), paw=pr, knee=(.124, .236, .145), bone='leg.bl')
    head = [c.prim_id(n) for n in ('skull', 'jaw', 'bridge', 'muzzle', 'nub', 'tuft0.L', 'tuft0.R', 'tuft1.L', 'tuft1.R')]
    trunk = [c.prim_id(n) for n in ('body', 'chest', 'neck')]
    skin = Skin(COAT, gradient(SHADE, axis=(0, 0, -1), lo=-.47, hi=.03, alpha=.53),
                chest(trunk, [c.prim_id('leg.fl'), c.prim_id('leg.fr')]),
                wrap(MINK, MUZZLE, CY, ring=INK, prim=head), wrap(MINK, BLAZE, CY, ring=INK, prim=head),
                wrap(PLUM, MASK, CY, ring=INK, ring_w=.012, prim=head),
                strokes('#24171b', paw_toes(pf, pr)+paw_toes(pb, pr), w=.008,
                        prim=[c.prim_id('paw.'+j) for j in ('fl', 'fr', 'bl', 'br')]))
    body = m.add(c.build('body', skin, tris=2700, face=(0, -.40, .62, .20), voxel=.008))
    face(m, body, style='bead', at=(0, -.46, .640), gap=.123, tilt=17, size=(.090, .112),
         iris=IRIS, pupil=INK, rim=INK, cheek=None, mouth=None, skin_col=PLUM, blink=False, hit=False)
    lids(m, body, (0, -.46, .640), (.090, .112), .123, tilt=17, skin_col=PLUM, line_col=INK)
    tuck(m)
    m.add(face_draw(body, (0, -.52, .582), [('fill', [(-.031, .010), (0, .019), (.031, .010), (0, -.016)], INK)], name='nose', n=4))
    m.add(face_draw(body, (0, -.52, .535), [
        ('fill', [(.037, -.008), (.070, .001), (.056, -.037)], INK),
        ('fill', [(.044, -.010), (.063, -.005), (.055, -.028)], '#fff9e8'),
        ('line', [(-.066, .005), (-.047, -.014), (-.021, -.009), (0, .003), (.027, -.010), (.054, -.012), (.076, .009)], .009, INK)]))
    # 耳朵朝斜外侧开口：正面和侧面都看得见耳窝，越往尖上越薄
    e = Puff([(-.120, -.045), (-.112, .035), (-.066, .118), (-.018, .188), (.018, .206), (.052, .184), (.096, .105), (.108, .040), (.080, -.045)],
             at=(.172, -.186, .800), dir=(.20, .03, 1), face=(.62, -.78, .04), thick=.165, rim=.014, cup=.10)
    m.bone('ear.L', 'head', e.at(0, 0), e.at(.02, .190), both=True)
    ear = e.part('ear.L', Skin(COAT, e.fill(SHADE, [(-.070, .030), (.006, .168), (.066, .085), (.082, .010)], sides='front'),
                               e.line('#24161b', [(.004, .170), (-.036, .100), (-.070, .030)], .009, sides='front')), bone='ear.L', tris=300)
    m.add(thin(ear, e, .24), both=True)
    m.add(limb(body, TAIL, r=[.058, .050, .044, .043, .046, .044], bones=['tail1', 'tail2', 'tail3'],
               skin=Skin(COAT, gradient(SHADE, axis=(0, 0, -1), lo=-.6, hi=-.40)), tris=440, voxel=.006, reach=.034, name='tail'))
    clip_tweak(m, poses)
    return tex_dense(m, {'tail': .64, 'ear*': .8})
