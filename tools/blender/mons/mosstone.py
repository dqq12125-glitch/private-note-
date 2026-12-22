# 青苔石：上下连成一块的圆石，露出浅绿脸和圆肚皮，头顶一对嫩叶
from kit import *

MOSS, STONE, CREAM, INK = '#7ca451', '#acaaad', '#d8e7c9', '#283e24'
MASK = [(0, .433), (.119, .453), (.197, .514), (.207, .613), (.168, .691),
        (.106, .725), (.049, .718), (0, .701)]


def build():
    m = Mon('mosstone', gait='biped', plant=True, energy=.91, heaviness=1.21,
            habit='look', ear_soft=.77, attack_style='stomp')
    m.bone('body', None, (0, 0, .12), (0, 0, .482))
    m.bone('head', 'body', (0, 0, .482), (0, 0, .841))
    m.bone('arm.L', 'body', (.232, -.063, .454), (.182, -.28, .312), both=True)
    m.bone('leg.L', None, (.145, 0, .168), (.143, -.012, 0), both=True)
    c = Clay(k=.055)
    c.bean([(.049, 0, 0), (.266, .342, .305), (.323, .343, .307), (.485, .302, .269),
            (.566, .281, .257), (.584, .281, .257), (.844, 0, 0)],
           bones=['body', 'head'], w_blur=.015, name='torso')
    c.ell((.145, -.008, .101), (.095, .113, .102), bone='leg.L', name='leg.L',
          both=True, k=.029, crease=.31)
    # 裸石斑沿着头顶、两侧、后腰散落，胸口和脸斑留空
    dots = spot_groups(c, [((.09, -.52, 1), 5, 17, (.013, .045)), ((1, -.23, .46), 4, 18, (.013, .04)),
                           ((1, -.24, -.26), 6, 22, (.015, .037)), ((-.97, -.17, .26), 4, 22, (.014, .03)),
                           ((-.93, .28, -.34), 5, 23, (.014, .04)), ((-.4, 1, .58), 6, 22, (.014, .045)),
                           ((.49, 1, .02), 4, 22, (.013, .033)), ((0, 1, -.56), 3, 17, (.012, .031))],
                       center=(0, 0, .433), seed=19, keep=off_patch(smooth_poly(MASK, sym=True), .017), gap=.014)
    skin = Skin(MOSS, gradient('#54753c', axis=(0, 0, -1), lo=-.45, hi=-.065, alpha=.35),
                spots(STONE, dots[::2], both=False, stretch=(1.04, 1, .89)),
                spots(STONE, dots[1::2], both=False, stretch=(.9, .9, 1.15)),
                patch(CREAM, shape='front', c=(0, 0, 0), poly=smooth_poly(MASK, sym=True), depth=.02),
                patch(CREAM, shape='front', c=(0, 0, .241), r=(.17, .149), depth=.02))
    body = m.add(c.build('body', skin, tris=2740, face=False))
    arm = limb(body, [(.213, -.083, .447), (.249, -.164, .394), (.228, -.245, .349),
                      (.182, -.28, .312)], r=[.067, .078, .072, .063], bone='arm.L',
               skin=Skin(MOSS, gradient('#527535', axis=(0, 0, -1), lo=-.346, hi=-.257, alpha=.68),
                         spots(STONE, [(.287, -.22, .419, .024), (.298, -.213, .381, .013)])),
               tris=332, reach=.05, until=.41)
    m.add(arm, both=True)
    face(m, body, style='bead', at=(0, -.253, .617), size=(.066, .089), gap=.118,
         iris='#728858', pupil=INK, rim=INK, cheek=None, mouth=None, skin_col=CREAM)
    m.add(face_draw(body, (0, -.263, .562), [
        ('line', [(-.046, .007), (-.025, -.007), (0, -.011), (.025, -.007), (.046, .007)], .01, INK)]))

    m.bone('ear.L', 'head', (0, 0, .818), (.019, .007, .957))
    m.add(limb(body, [(0, 0, .814), (.002, 0, .865), (.015, .004, .907)],
               r=[.018, .016, .015], bone='ear.L', skin=Skin('#5b853f'), name='stem', tris=106))
    for i, (axis, length, width) in enumerate([((1, .18, .64), .222, .118), ((-.91, -.05, .93), .175, .104)]):
        m.add(leaf_part((.012, .004, .886), axis, (.14, -1, .23), length=length, width=width,
                        col='#81b44d', dark='#6f9d47', vein='#38562c', vein_w=.0074, veins=0, edge='#accf6b',
                        thick=.043, cup=.14, bend=-18, bone='ear.L', name=f'leaf{i}', tris=262))
    return m
