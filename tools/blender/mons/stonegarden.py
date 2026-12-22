# 石头花园：青苔石长成的花园，灰石从苔层间露出来，背上有开花的长茎
from kit import *
from kit.base import unit

MOSS, GREY, PALE, INK = '#7ca451', '#aaa8a7', '#d8e7c9', '#283e24'
DARK, LIME = '#54783c', '#a4c76b'


def block(name, at, r, skin, bone, tilt=0, n=8, power=.69, rows=4):
    """沿水平截面凿出圆角方石，压平上下两头，轮廓保留切角。"""
    a = np.deg2rad(tilt)
    rot = np.array([[np.cos(a), 0, np.sin(a)], [0, 1, 0], [-np.sin(a), 0, np.cos(a)]])
    v, f, normals = [], [], []
    for j in range(rows):
        lat = np.pi*((j+.5)/rows-.5)
        for i in range(n):
            t = (i+.5)*2*np.pi/n
            u = np.array([np.cos(lat)*np.cos(t), np.cos(lat)*np.sin(t), np.sin(lat)])
            v.append(at + rot @ (np.sign(u)*abs(u)**power*r))
            normals.append(unit(rot @ (np.sign(u)*abs(u)**(2-power)/r)))
            k = j*n+i
            h = j*n+(i+1)%n
            if j:
                f.append([k-n, h-n, h, k])
    f += [list(reversed(range(n))), list(range((rows-1)*n, rows*n))]
    part = Part(name, v, f, skin=skin, n=normals, bone=bone)
    return part


def foliage(m, name, at, aim, width, bone, petal=False):
    # 叶片是双面鼓起的菱形截面，叶脉贯穿正反，花瓣的顶端更宽圆
    d = np.asarray(aim)
    l = np.linalg.norm(d)
    y = unit(d)
    x = unit(np.cross(y, (.18, -1, .38)))
    z = np.cross(x, y)
    v, f = [np.asarray(at)], []
    rings = [( .23, .71), (.59, 1.), (.88, .81)] if petal else [(.19, .69), (.43, 1.), (.72, .72)]
    for j, (h, w) in enumerate(rings):
        p = at + d*h + z*(.14*l*np.sin(h*np.pi))
        for i, (u, a) in enumerate([(1, 0), (0, -1), (-1, 0), (0, 1)]):
            v.append(p + width*w*(u*x + .38*a*z))
            k = 1+j*4+i
            b = 1+j*4+(i+1)%4
            f.append([0,b,k] if not j else [k-4,b-4,b,k])
            if j == 2:
                f.append([k,b,13])
    v.append(at+d)
    sk = Skin('#88af54', gradient(LIME, axis=y, lo=np.dot(at,y), hi=np.dot(at,y)+l, alpha=.55),
              band_layer('#3e5f2c', x, [(-.003,.003)], origin=at))
    # 叶片正反共用一张平面图，侧边的颜色也由同一套局部坐标决定
    leaf = Part(name, v, f, skin=sk, bone=bone, dense=.79)
    plane = Puff([(-width, 0, 1), (width, 0, 1), (width, l, 1), (-width, l, 1)], at=at, dir=y, face=z)
    m.add(flat_decal(leaf, plane, res=48))


def build():
    m = Mon('stonegarden', gait='biped', energy=.91, heaviness=1.48, plant=True, punch=True,
            arms_wide=True, attack_style='swipe', ear_soft=.54, faint_props='shrink')
    m.bone('body', None, (0, 0, .265), (0, 0, .576))
    m.bone('head', 'body', (0, -.136, .544), (0, -.173, .783))
    m.bone('leg.L', None, (.129, 0, .232), (.164, -.02, 0), both=True)
    m.bone('arm.L', 'body', (.25, .005, .59), (.385, -.091, .181), both=True)
    m.bone('ear.L', 'body', (0, .118, .722), (.013, .122, .925))
    c = Clay(k=.032)
    c.ell((0, -.179, .663), (.158, .147, .144), bone='head', name='head')
    c.ell((0, -.23, .609), (.144, .117, .086), bone='head', name='jaw')
    mask = [(0, .544), (.087, .56), (.118, .604), (.12, .687), (.101, .734), (.059, .732), (.032, .708), (0, .706)]
    sk = Skin(MOSS, spots(GREY, [(0, -.26, .775, .027), (.061, -.254, .77, .013), (.12, -.206, .737, .014)]),
              patch(GREY, c=(0, -.194, .547), r=(.195, .225, .099)),
              patch(PALE, shape='front', c=(0, -.17, 0), poly=smooth_poly(mask, sym=True), depth=.02))
    head = m.add(c.build('head', sk, tris=640, face=False))
    face(m, head, style='bead', at=(0, -.315, .676), size=(.04, .053), gap=.07,
         iris='#728858', pupil=INK, rim=INK, cheek=None, mouth=None, skin_col=PALE)
    m.add(face_draw(head, (0, -.354, .622), [('line', [(-.119, .02), (-.098, .001), (-.057, .006),
           (-.036, -.009), (0, -.012), (.036, -.009), (.057, .006), (.098, .001), (.119, .02)], .0064, INK)]))

    # 胸甲、肩甲、拳头和背甲的青苔都绕到背面，石缝仍露灰色
    def slab(name, pos, radii, angle=0, b='body', col=MOSS, count=7, size=.024, n=8, power=.69, rows=4):
        other = GREY if col == MOSS else MOSS
        sk = Skin(col, gradient(DARK if col == MOSS else '#716e73', axis=(0,0,-1),
                  lo=-pos[2], hi=-pos[2]+radii[2], alpha=.51),
                  dots(other, n=count, r=(size*.45, size), seed=9+len(m.parts), gap=.01))
        # 胸前和肩头各有一大两小的裸石，背甲也分几簇，避开相邻甲块遮住的地方
        if name in ('chest.L', 'shoulder.L', 'hand.L', 'belly', 'shell', 'foot.L'):
            x, y, z = pos
            rx, ry, rz = radii
            side = 1 if name == 'shell' else -1
            groups = [(.19, -.13, .96), (-.38, .26, .54), (-.44, -.27, .44)]
            if name == 'shell':
                groups = [(-.52, .42, 1.3), (-.35, .26, .66), (-.28, .49, .8),
                          (.62, .1, 1.18), (.46, -.12, .75), (.33, .04, .5)]
            flecks = [(x+rx*a, y+side*.9*ry, z+rz*h, size*w) for a,h,w in groups]
            sk = Skin(col, gradient(DARK if col == MOSS else '#716e73', axis=(0,0,-1),
                      lo=-z, hi=-z+rz, alpha=.51),
                      spots(other, flecks, stretch=(1, 2.9, 1.12), both=False),
                      dots(other, n=3, r=(.009, .017), seed=9+len(m.parts), toward=(1, .4, .3)))
        p = block(name, pos, radii, sk, b, angle, n, power, rows)
        if not count:
            # 纯色关节按高度采样，只占一条色带
            p.uv = np.stack([.5 + .46*(p.v[:, 2]-pos[2])/radii[2],
                             .25 + .2*(p.v[:, 0]-pos[0])/radii[0]], 1)
            strip_decal(p, bins=8)
        m.add(p, both=name.endswith('.L'))

    slab('trunk', (0, .022, .496), (.247, .183, .25), col=GREY, count=16, n=10, rows=5)
    slab('shell', (0, .097, .564), (.266, .145, .214), count=21, n=10, rows=5)
    slab('hip', (0, 0, .269), (.18, .151, .099), count=4, n=10)
    slab('belly', (0, -.122, .373), (.129, .094, .103), col=GREY, size=.02, count=10)
    slab('rib.L', (.157, -.07, .414), (.083, .101, .105), 28)
    slab('chest.L', (.113, -.16, .487), (.114, .096, .099), 16, n=10, power=.53)
    slab('collar.L', (.17, -.049, .629), (.107, .119, .128), 24, n=10)
    arm, leg = 'arm.L', 'leg.L'
    slab('shoulder.L', (.292, 0, .588), (.122, .127, .135), -19, arm, count=11, n=10, power=.84, rows=4)
    slab('elbow.L', (.337, -.004, .467), (.063, .065, .107), -19, arm, GREY, 0)
    slab('brace.L', (.383, -.035, .333), (.111, .108, .129), -17, arm, GREY, 0)
    slab('guard.L', (.407, -.114, .337), (.092, .069, .121), -21, arm, count=6)
    slab('hand.L', (.385, -.103, .208), (.108, .113, .094), -8, arm, n=10)
    for i in range(3):
        slab(f'finger{i}.L', (.316+.058*i, -.14, .134+.013*i), (.037, .072, .052), 12, arm, GREY, 0, n=6, rows=3)
    slab('thumb.L', (.308, -.187, .198), (.04, .048, .057), 15, arm, GREY, 0, n=6, rows=3)
    slab('thigh.L', (.141, .004, .18), (.08, .094, .114), -23, leg, count=5, size=.018)
    slab('knee.L', (.17, -.063, .137), (.067, .062, .056), 4, leg, GREY, 0, power=.48)
    slab('foot.L', (.164, -.015, .064), (.088, .103, .068), 0, leg, count=6, size=.016, power=.47)
    slab('toe.L', (.164, -.106, .033), (.071, .067, .035), 0, leg, count=0)
    for i, (at, r, b) in enumerate([((.17, -.123, .139), .046, leg), ((.452, -.166, .365), .032, arm),
                                    ((.181, -.117, .73), .043, 'body')]):
        m.add(hard_part(f'chip{i}.L', [rock_pts(at, (r, .023, r*.88), n=13, seed=22+i)],
                        Skin(GREY), bone=b), both=True)

    for s in (-1, 1):
        for i, (x,y,h) in enumerate([(.117, .02, .106), (.038, -.04, .149), (.135, -.055, .039), (-.04, .07, .107)]):
            foliage(m, f'sprig{s}_{i}', (.33*s, -.044, .665), (x*s,y,h), .039, arm if s>0 else 'arm.R')
        for i, (x,y,h) in enumerate([(.087, .042, .132), (.016, -.066, .142), (-.045, -.039, .082)]):
            foliage(m, f'wrist{s}_{i}', (.421*s, -.155, .364), (x*s,y,h), .034, arm if s>0 else 'arm.R')
        for i, (x,y,h) in enumerate([(.102, .02, .108), (.038, .047, .122), (.072, .115, .044)]):
            foliage(m, f'back{s}_{i}', (.143*s, .092, .708), (x*s,y,h), .044, 'body')
    m.add(block('stem', (0, .124, .823), (.016, .016, .128), Skin(DARK), 'ear.L', -5, 7, .42))
    for s in (-1,1):
        foliage(m, f'bud{s}', (0, .124, .786), (.114*s, -.02, .056), .032, 'ear.L')
    for i in range(6):
        a = np.pi*(i+.5)/3
        foliage(m, f'petal{i}', (.01, .124, .925),
                (.158*np.sin(a), .064*np.cos(a), .105*np.cos(a)-.007), .059, 'ear.L', True)
    m.add(block('heart', (.01, .095, .943), (.048, .043, .032), Skin(PALE), 'ear.L', n=10, power=1))
    # 两只随花盘上下盘旋的小蜂
    for i, (s, x, h) in enumerate([(1, -.278, .86), (-1, .493, .529)]):
        b = f'prop.bee{i}'
        m.bone(b, 'body', (x, -.085, h), (x, -.085, h+.043))
        sk = Skin('#ffca4d', band_layer('#473e25', (1, 0, 0), [(-.013,-.005), (.006,.012)], origin=(x,0,0)))
        for j, (at,r,col) in enumerate([((x,-.085,h), (.028,.016,.017), sk),
                                      ((x+.021*s,-.086,h), (.012,.017,.015), Skin(INK)),
                                      ((x-.009*s,-.093,h+.022), (.011,.006,.018), Skin('#edf8ec')),
                                      ((x+.005*s,-.079,h+.022), (.009,.006,.017), Skin('#d4ecda'))]):
            part = block(f'bee{i}_{j}', at, r, col, b, -34*s if j>=2 else 0, 6, .91, 3)
            if j:
                part.uv = np.stack([.5 + .44*(part.v[:, 2]-at[2])/r[2],
                                    .25 + .2*(part.v[:, 0]-at[0])/r[0]], 1)
                strip_decal(part, bins=4)
            part.loose = True
            m.add(part)
    return m
