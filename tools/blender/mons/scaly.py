# 小鳞龙，圆额头、向前倾的金角和一条弯成两道弧的长尾巴
from kit import *

JADE, MILK, INK = '#4fb4aa', '#d1eff1', '#203d44'
GOLD, OCHRE = '#ffcf62', '#ac7630'
TAIL = [(0, .136, .302, .132), (.082, .311, .296, .107), (.18, .45, .366, .087),
        (.26, .501, .477, .066), (.249, .497, .582, .055), (.192, .454, .664, .045),
        (.15, .407, .74, .037), (.17, .422, .813, .028), (.26, .503, .863, .017)]
UNDER = [(0, (0, .12, -1)), (.32, (.53, .83, -.58)), (.51, (.64, .79, .32)),
         (.73, (.7, .8, .82)), (.86, (.7, .8, 0)), (1, (0, .1, -1))]


def build():
    m = Mon('scaly', gait='quad', energy=.94, tail_wag=.66, attack_style='lunge', habit='tail_wag')
    quad_rig(m, hip=(0, .157, .314), chest=(0, -.136, .36), neck=(0, -.202, .571),
             top=(0, -.237, .909), legs=(.117, -.151, .176, .302),
             tail=[TAIL[i][:3] for i in (0, 2, 4, 6, 8)])
    c = Clay(k=.046)
    c.ell((0, .076, .302), (.185, .266, .177), bone='body', name='rump')
    c.ell((0, -.119, .334), (.177, .192, .208), bone='spine2', name='chest')
    c.tube([(0, -.153, .395), (0, -.179, .522), (0, -.21, .643)],
           r=[.148, .115, .124], bone='neck', k=.065, name='neck')
    c.ell((0, -.228, .739), (.217, .195, .201), bone='head', name='head')
    c.ell((0, -.322, .652), (.192, .173, .113), bone='head', k=.056, name='muzzle')
    c.ell((.12, .174, .246), (.089, .111, .135), both=True, bone='leg.bl', name='haunch.L')
    pr = (.067, .086, .053)
    a = leg(c, (.119, -.144, .334), (.119, -.17, 0), r=(.08, .062), paw=pr, bone='leg.fl')
    b = leg(c, (.121, .179, .261), (.12, .173, 0), r=(.081, .057), paw=pr, bone='leg.bl')
    feet = [c.prim_id('paw.' + i) for i in ('fl', 'fr', 'bl', 'br')]
    torso = [c.prim_id(i) for i in ('rump', 'chest', 'neck')]
    # 喉咙沿着胸前向下，接到两腿中间的浅色腹面
    throat = Path([(0, -.205, .629, .14), (0, -.176, .49, .128), (0, -.132, .35, .18),
                   (0, -.08, .302, .186), (0, .093, .302, .183), (0, .32, .3, .14)])
    skin = Skin(JADE, tube_belly(MILK, throat, [(0, (0, -1, 0)), (.36, (0, -1, -.45)),
                                          (.64, (0, 0, -1)), (1, (0, 0, -1))],
                                 width=[(0, 56), (.4, 46), (.67, 58), (.87, 56), (1, 37)], prim=torso),
                patch(MILK, c=(0, -.4, .633), r=(.201, .194, .093)),
                spots(MILK, [(.126, -.43, .661, .063)], stretch=(1, 1.32, .94)),
                spots('#f6ffff', [(0, -.476, .713, .025)], both=False, stretch=(1.25, 1.32, .48)),
                strokes(INK, paw_toes(a, pr) + paw_toes(b, pr), w=.0068, depth=.074, prim=feet))
    body = m.add(c.build('body', skin, tris=2670, face=False))
    t = Path(TAIL)
    m.add(limb(body, [p[:3] for p in TAIL], r=[p[3] for p in TAIL], bones=['tail1', 'tail2', 'tail3', 'tail4'],
               skin=Skin(JADE, tube_belly(MILK, t, UNDER, width=[(0, 68), (.33, 62), (.56, 0), (1, 0)])),
               tris=781, name='tail', reach=.065, until=.26))
    horn = Clay(k=.01)
    axis = unit(np.array((0, -.47, 1)))
    base = np.array([0, -.348, .859])
    horn.tube([base, base + axis * .049, base + axis * .12, base + axis * .17],
              r=[.049, .047, .028, .006], bone='head', name='horn')
    m.add(horn.build('horn', Skin(GOLD, band_layer(OCHRE, axis, [(.051, .062), (.105, .116)], origin=base),
                                 gradient('#ffe39b', r0=.13, r1=.17, center=base)),
                     tris=218, voxel=.005, face=False))
    face(m, body, style='bead', at=(0, -.409, .754), size=(.074, .108), gap=.092,
         pupil=INK, iris='#3d6367', rim=INK, mouth=None, cheek=None, skin_col=JADE)
    m.add(face_draw(body, (0, -.495, .631), [
        ('line', [(-.099, .015), (-.087, -.006), (-.061, .002), (-.026, -.018),
                  (.012, .001), (.053, -.002), (.091, .023)], .011, INK),
        ('line', [(.078, .026), (.092, .026), (.106, .018)], .009, INK),
        ('line', [(-.038, .066), (-.032, .063), (-.026, .052)], .01, INK),
        ('line', [(.027, .052), (.032, .061), (.041, .064)], .01, INK)]))
    return m
