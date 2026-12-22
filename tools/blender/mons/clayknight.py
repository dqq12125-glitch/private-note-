# 陶土骑士：三节盔顶，杏色泥纹从肩头绕到拳背，颈巾在胸前打结
from kit import *
from mons.mudpie import LIGHT, INK, APRICOT

TERRA, DARK, LIT = '#946d62', '#745046', '#a78073'
OCHRE, FOLD = '#c08d5c', '#76482c'


def shell(m, name, at, half, bone, skin, segs=10, angle=0, power=.79, style='plate', both=True):
    # 沿高度排几圈圆角截面，甲片底缘内收，关节留出一道深色缝
    profiles = {
        'plate': [(-1, 0), (-.94, .8), (-.54, 1), (.35, .96), (.79, .76), (1, 0)],
        'boot': [(-1, 0), (-1, .83), (-.78, 1), (.23, .93), (.91, .71), (1, 0)],
        'bead': [(-1, 0), (-.6, .86), (.48, .98), (1, 0)],
        'crest': [(-1, 0), (-.86, .46), (.58, 1), (.87, .81), (1, 0)],
    }
    p = lathe_part(name, skin, profiles[style], segs=segs, bone=bone)
    v = p.v
    v[:, :2] = np.sign(v[:, :2])*np.abs(v[:, :2])**power
    v *= np.asarray(half)
    a = np.radians(angle)
    v[:, [0, 2]] = v[:, [0, 2]] @ np.array([[np.cos(a), np.sin(a)], [-np.sin(a), np.cos(a)]])
    v += np.array(at)
    m.add(p, both=both)


def folds(ctx, col):
    # 围巾的皱褶沿两侧向颈后收，绕一圈重合
    x, y, z = ctx.pos.T
    h = z - .355*y - .56
    wave = .013*np.cos(18*x)
    crease = np.minimum(np.abs(h-wave-.02), np.abs(h+wave+.023))
    return mix(col, FOLD, (.79*smoothstep(.008, .002, crease))[:, None])


def stripe(offset, slope, width):
    # 同一条曲线贯穿前后两面，经过肩顶时弯向颈巾
    def enamel(ctx, col):
        x, y, z = ctx.pos.T
        dx = x - offset - slope*z + .92*np.maximum(z-.562, 0)
        a = smoothstep(-.003, .003, width-np.abs(dx))
        return mix(col, APRICOT, (a*smoothstep(.012, .024, z))[:, None])
    return enamel


def rim(col=TERRA, *layers):
    return Skin(col, root('#5e4037', end=.131, soft=.024), tip(LIT, start=.88, soft=.074, alpha=.45), *layers)


def scarf(m):
    # 后颈比前襟高，结下两条短带向两边垂落
    band = lathe_part('scarf', Skin(OCHRE, root(FOLD, end=.21, soft=.07),
                          tip('#e3ae73', start=.72, soft=.12),
                          folds),
                      [(.481, 0), (.505, .194), (.541, .24), (.584, .234), (.617, .19), (.63, 0)],
                      segs=18, c=(0, -.02), sy=.93, bone='body')
    band.v[:, 2] += .355*band.v[:, 1]
    m.add(band)
    for i, s in enumerate((-1, 1)):
        f = Puff([(-.029, -.02), (.024, -.012), (.035, .056), (.028, .142, 1),
                  (-.002, .115, 1), (-.033, .135, 1), (-.037, .05)],
                 at=(0, -.229, .476), dir=(s*.46, .085, -1), face=(0, -1, 0),
                 thick=.038, rim=.007, bend=15, size=1.16 if s==1 else 1.04)
        m.add(f.part(f'tie{i}', Skin(OCHRE, f.edge(FOLD, .007),
                     f.line(FOLD, [(0, 0), (.012*s, .05), (0, .096)], .005)), tris=105, bone='body'))
    shell(m, 'knot', (0, -.251, .48), (.049, .046, .054), 'body',
          Skin(OCHRE, band_layer(FOLD, (1, 0, -.38), [(-.187, -.174)])), 9, -15, both=False)


def build():
    m = Mon('clayknight', gait='biped', heaviness=1.48, energy=.94, plant=True,
            arms_wide=True, punch=True, attack_style='swipe', habit='look')
    m.bone('body', None, (0, 0, .216), (0, 0, .555))
    m.bone('head', 'body', (0, 0, .555), (0, -.036, .874))
    m.bone('leg.L', None, (.14, 0, .272), (.174, -.023, 0), both=True)
    m.bone('arm.L', 'body', (.228, -.01, .574), (.371, -.105, .245), both=True)

    c = Clay(k=.028)
    c.ell((0, -.03, .704), (.212, .194, .177), bone='head', name='helm')
    c.ell((0, -.089, .64), (.201, .17, .112), bone='head', name='jaw')
    mask = [(0, .542), (.106, .558), (.132, .602, 1), (.136, .637, 1), (.166, .66, 1),
            (.147, .732), (.072, .747), (0, .726)]
    skin = Skin(TERRA, seams(c, ['helm', 'jaw'], DARK, .005),
                patch(LIGHT, shape='front', c=(0, 0, 0), poly=smooth_poly(mask, sym=True),
                              depth=.02, edge_col='#56382e', edge_w=.007))
    head = m.add(c.build('body', skin, tris=748, face=False))
    face(m, head, style='bead', at=(0, -.213, .702), gap=.09, size=(.099, .09),
         iris=DARK, pupil=INK, rim=INK, mouth=None, cheek=None, skin_col=LIGHT)
    eyes_paint(m, iris='#775143', pupil=INK, rim=INK, cut=.38, slope=.35,
               look=(-.12, -.078), iris_r=.682, sclera='#fff4e5')
    m.add(face_draw(head, (0, -.255, .623), [
        ('fill', [(-.091, .02), (-.04, .012), (.039, .015), (.093, .029), (.052, -.019),
                  (0, -.027), (-.057, -.019)], INK),
        ('fill', [(-.079, .01), (0, .005), (.08, .018), (.043, -.012), (0, -.02), (-.046, -.012)], '#fffdf8'),
        ('line', [(.084, .03), (.1, .025)], .007, INK)]))
    shell(m, 'brow.L', (.098, -.207, .75), (.07, .041, .028), 'head', rim(LIT), 10, 21, .58)
    for i, (y, z, h) in enumerate([(-.126, .881, .124), (.018, .89, .105), (.134, .85, .093)]):
        shell(m, f'crest{i}', (0, y, z), (.074, .084, h), 'head', rim(LIT if i==0 else TERRA),
              12, power=.54, style='crest', both=False)

    # 胸甲、腰甲和下腹甲彼此搭住，背面也分层
    shell(m, 'chest', (0, 0, .484), (.261, .178, .132), 'body', rim(), 18, both=False)
    shell(m, 'waist', (0, 0, .361), (.243, .179, .114), 'body', rim(DARK), 16, both=False)
    shell(m, 'apron', (0, -.14, .355), (.153, .065, .088), 'body', rim(LIGHT), 14, both=False)
    shell(m, 'hips', (0, .002, .273), (.209, .157, .104), 'body', rim(), 14, both=False)
    scarf(m)

    shin = rim(TERRA, stripe(.192, -.157, .018))
    shell(m, 'thigh.L', (.149, 0, .202), (.094, .112, .114), 'leg.L', shin, 12, 14, .91)
    shell(m, 'boot.L', (.176, -.033, .079), (.102, .138, .079), 'leg.L', shin, 12, style='boot')
    shell(m, 'knee.L', (.17, -.125, .154), (.055, .051, .05), 'leg.L', rim(LIT), 10, power=.61)
    shell(m, 'toe.L', (.184, -.153, .032), (.085, .069, .032), 'leg.L', rim(DARK), 10, style='boot')
    arm = rim(TERRA, stripe(.43, -.136, .0235))
    shell(m, 'sleeve.L', (.307, -.027, .472), (.093, .106, .165), 'arm.L', arm, 10, 21)
    shell(m, 'shoulder.L', (.302, -.022, .596), (.127, .15, .125), 'arm.L', arm, 14, 21, .915)
    shell(m, 'cuff.L', (.379, -.081, .374), (.116, .137, .123), 'arm.L', arm, 12, 14, .91)
    shell(m, 'fist.L', (.379, -.138, .231), (.108, .115, .091), 'arm.L', arm, 10, 12)
    shell(m, 'thumb.L', (.302, -.212, .242), (.044, .054, .064), 'arm.L', rim(), 8, -22)
    for i in range(3):
        shell(m, f'finger{i}.L', (.33+.052*i, -.184, .163+.01*i), (.035, .058, .046),
              'arm.L', rim('#79564b'), 8, -22, style='bead')
    return tex_dense(m, {'finger*': .52, 'thumb*': .68, 'knee*': .72, 'toe*': .65, 'sleeve*': .69})
