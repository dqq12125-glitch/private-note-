# 铁卫犬：同族的折耳和胸甲，蓝色眼罩接眉峰，背鳍延伸到反卷的尾尖
from kit import *
from mons.ironpup import STEEL, PALE, BLUE, INK, DARK, gleam, chassis, ears, smile, alert

MASK = [(0, .472), (.115, .482), (.17, .52), (.188, .591), (.158, .664),
        (.101, .682), (.05, .704), (0, .709)]
VISOR = [(0, .709), (.068, .686), (.119, .665), (.184, .686), (.208, .746),
         (.187, .812), (.126, .829), (.071, .801), (0, .763)]
TAIL = [(0, .354, .431), (.044, .491, .461), (.113, .589, .495), (.177, .661, .578),
        (.209, .69, .671), (.194, .666, .754), (.14, .618, .79), (.084, .56, .785), (.052, .538, .753)]


def watchful(side, size, **kw):
    # 眼线在斜眼角收住，闭眼时整条线都被眼皮盖住
    img = white_eye_img(side=side, size=size, **kw)
    y, x = np.indices(img.shape[:2])
    d = ((x+.5)/size-.5)**2 + ((y+.5)/size-.5)**2
    img[d > .455**2, 3] = 0
    return img


def build():
    m = Mon('ironguard', gait='quad', energy=.89, heaviness=.77, attack_style='lunge',
            habit='ear_flick', ear_soft=.67, tail_wag=.54)
    quad_rig(m, hip=(0, .274, .42), chest=(0, -.216, .442),
             top=(0, -.31, .931), legs=(.17, -.216, .274, .345), tail=[TAIL[0], TAIL[2], TAIL[4]])
    body, y = chassis(m, True, MASK, VISOR)
    face(m, body, style='bead', at=(0, -.522, .741), gap=.11, size=(.113, .114),
         iris=DARK, pupil=INK, rim=INK, mouth=None, cheek=None, skin_col=BLUE)
    eyes_paint(m, painter=watchful, iris='#668fa1', pupil=INK, rim=INK, cut=.41, slope=.45,
               iris_r=.79, look=(-.09, -.06), line=.16)
    smile(m, body, y, True)
    ears(m, (.169, -.321, .943), .99, DARK)

    # 各段沿弧长环绕，脊刺根部埋在两片尾甲之间
    m.add(limb(body, TAIL, r=[.081, .079, .082, .076, .069, .05, .04, .024, .009],
               bones=['tail1', 'tail2'], skin=Skin(STEEL, gleam(),
               stripes(INK, by='u', count=5, width=.083, u0=.055, u1=.844, soft=.003)),
               name='tail', tris=337, voxel=.009))
    fins = [((0, -.063, .569), (0, .59, 1), .181, 'spine2'),
            ((0, .086, .565), (0, .67, 1), .148, 'body'),
            ((0, .217, .558), (0, .78, 1), .117, 'body'),
            ((.023, .405, .491), (.13, .38, 1), .098, 'tail1'),
            ((.062, .525, .51), (-.17, -.22, 1), .093, 'tail1'),
            ((.114, .606, .573), (-.53, -.54, .77), .099, 'tail2'),
            ((.17, .65, .65), (-.68, -.7, .37), .09, 'tail2')]
    for j, (base, aim, h, bone) in enumerate(fins):
        f = Puff([(-.45, -.16), (.4, -.12), (.32, .47), (-.22, 1, 1), (-.41, .49)],
                 at=base, face=(1, -.37, .03), dir=aim, thick=.37*h, rim=.083*h, size=h)
        m.add(f.part(f'fin{j}', Skin(BLUE, f.edge('#1a6487', .012),
                     f.line('#a8edfc', [(.18*h, .16*h), (.15*h, .45*h), (-.14*h, .83*h)], .008)),
                     bone=bone, tris=64 if j < 3 else 38))
    return tex_dense(alert(m), {'ear*': .69, 'fin*': .57, 'tail': .86})