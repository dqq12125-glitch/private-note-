# 小铁狗与铁卫犬共用圆铆甲、折耳和短嘴筒
from kit import *

STEEL, PALE, BLUE, INK = '#859aa6', '#deeff7', '#36afe5', '#432722'
DARK, GLINT = '#526777', '#def7ff'
MASK = [(0, .46), (.126, .474), (.21, .54), (.224, .621), (.202, .666),
        (.202, .745), (.179, .804), (.13, .836), (.063, .808), (.034, .688), (0, .69)]
TAIL = [(0, .314, .418), (.076, .451, .452), (.16, .55, .531), (.245, .571, .624),
        (.222, .54, .702), (.16, .49, .729), (.111, .467, .697), (.104, .465, .662)]


def gleam():
    return metal_sheen(hi=GLINT, lo=DARK, spec=(.85, .978), amt=.54, dark=.42)


def ears(m, root, scale, lining):
    # 上缘从头顶拱出，内折边一直延伸到耳尖，背面留一条窄滚边
    ear = Puff([(-.053, .014), (-.071, .127), (-.068, .222), (-.024, .301),
                (.036, .314), (.084, .241), (.089, .123), (.049, .011), (.004, -.041)],
               at=root, dir=(.57, -.22, -1), face=(.68, -1, .11), size=scale,
               thick=.102, bend=-6, cup=.14, rim=.02)
    m.bone('ear.L', 'head', root, ear.at(0, .282), both=True)
    m.add(ear.part('ear.L', Skin(STEEL, gleam(), ear.edge(lining, .018),
                  ear.line(lining, [(-.052, .074), (-.048, .034), (-.009, -.012), (.008, .008)], .01),
                  ear.line(lining, [(.012, .005), (.041, .052), (.053, .173), (.052, .254), (.02, .301)], .024),
                  ear.line(INK, [(.018, .016), (.026, .074), (.037, .19), (.027, .25), (.012, .293)], .007)),
                   bone='ear.L', tris=194), both=True)


def chassis(m, guard, mask, visor=None):
    # 长大后肩更高，头和脚的比例略小，腰背加长
    y = -.31 if guard else -.245
    hip = .274 if guard else .194
    front = y + .094
    x = .17 if guard else .156
    z = .422 if guard else .383
    c = Clay(k=.038)
    c.tube([(0, hip, z), (0, .05, z-.012), (0, front, z+.016)],
           r=[.18, .188, .21], bones=['body', 'spine2'], name='shell')
    c.ell((0, front-.024, z+.014), (.21, .199, .229), bone='spine2', name='bib')
    c.tube([(0, front, .45), (0, y, .601)], r=[.18, .174], bone='spine2', name='neck')
    c.ell((0, y, .726), (.258, .224, .239) if guard else (.274, .243, .255),
          bone='head', name='head')
    muzzle = y - (.167 if guard else .18)
    c.ell((0, muzzle, .607), (.19 if guard else .22, .126, .128),
          bone='head', name='chin', k=.054)
    c.ell((x, hip, .317), (.101, .132, .153), bone='leg.bl', both=True, name='hip.L')
    pr = (.082, .104, .062)
    pf = leg(c, (x, front, .351), (x, front-.02, 0), r=(.091, .058), paw=pr, bone='leg.fl')
    pb = leg(c, (x, hip, .272), (x, hip+.046, 0), r=(.083, .056), paw=pr, bone='leg.bl',
             knee=(x, hip+.062, .148))
    parts = lambda *ns: [c.prim_id(n) for n in ns]
    fp = parts('head', 'chin')
    shell = parts('shell', 'bib', 'neck')
    paws = parts('paw.fl', 'paw.fr', 'paw.bl', 'paw.br')
    # 圆甲边界沿躯干整周切出，腹板从前胸连到底面
    def borders(p):
        # 整块肩甲作为一组，合并处不产生碎线
        def dist(ids):
            return np.minimum.reduce([c.prims[i].eval_fn(p) for i in ids])
        leg_parts = parts('hip.L', 'hip.R', 'leg.fl', 'leg.fr', 'leg.bl', 'leg.br')
        return dist(leg_parts + paws) - dist(shell + fp)

    skin = Skin(STEEL, gleam(),
                patch(PALE, c=(0, front-.098, .281), r=(.149, .417, .236),
                      edge_col=INK, edge_w=.0055, prim=shell),
                contour_lines(INK, lambda p: p[:, 1] + .21 * (p[:, 2] - .4) ** 2,
                              [.008, .188] if guard else [.024], w=.0045, prim=shell),
                contour_lines(INK, lambda p: p[:, 2] - .3 * (p[:, 1]-front),
                              [.485], w=.005, prim=shell),
                contour_lines(INK, borders, [0], w=.006),
                contour_lines(INK, lambda p: p[:, 2] + .065*p[:, 1], [.139], w=.005,
                              prim=parts('leg.bl', 'leg.br', 'hip.L', 'hip.R')),
                prim_color(paws, STEEL if guard else PALE),
                strokes(INK, paw_toes(pf, pr) + paw_toes(pb, pr), w=.006, prim=paws),
                patch(PALE, shape='front', c=(0, 0, 0), poly=smooth_poly(mask, sym=True),
                      edge_col=INK, edge_w=.006, prim=fp, back_cut=None, depth=muzzle+.035),
                spots(GLINT, [(-.083, y-.14, .919, .024), (-.039, y-.15, .921, .012)],
                      stretch=(1, 2.5, .62), both=False, prim=fp))
    if guard:
        skin.layers.extend([
            patch(BLUE, shape='front', c=(0, 0, 0), poly=smooth_poly(visor, sym=True),
                  edge_col=INK, edge_w=.007, prim=fp, back_cut=.09),
            contour_lines(INK, lambda p: p[:, 2] - .19 * p[:, 1], [.205], w=.005,
                          prim=parts('leg.fl', 'leg.fr')),
            spots(GLINT, [(.231, front-.04, .341, .016), (.245, hip-.04, .36, .016)],
                  stretch=(2, 1, 1.6))])
    else:
        skin.layers.append(band_layer(BLUE, (0, 0, 1), [(0, .045)], prim=paws))
    body = m.add(c.build('body', skin, tris=1730 if guard else 2090, face=False))
    return body, muzzle-.126


def smile(m, body, y, guard=False):
    nose = [(-.048, .036), (-.028, .052), (.028, .052), (.048, .036), (0, -.001)]
    shapes = [('line', [(0, .009), (0, -.034)], .008, INK),
              ('line', [(-.091, -.012), (-.083, -.034), (-.05, -.05), (0, -.034),
                        (.049, -.051), (.098, -.031), (.117, -.006)], .01, INK),
              ('line', [(.106, -.003), (.127, -.01)], .008, INK),
              ('fill', nose, '#52585e'), ('line', nose + [nose[0]], .007, INK),
              ('oval', (-.008, .038, .02, .006), '#d3d8d9')]
    if guard:
        tooth = [(.053, -.049), (.079, -.071), (.092, -.036)]
        shapes += [('fill', tooth, '#fffef8'), ('line', tooth, .006, INK)]
    m.add(face_draw(body, (0, y, .625), shapes, n=8, offset=.004 if guard else .0027))


def alert(m):
    # 抬眼时额头稍向前压，耳朵跟着头一起动
    def look(cw):
        if cw.name in ('idle', 'walk'):
            for i in range(cw.span + 1):
                add_turn(cw, 'head', i + 1, (1, 0, 0), (5 if cw.name == 'idle' else 2) * np.sin(np.pi * i / cw.span)**2)
    return clip_tweak(m, look)


def build():
    m = Mon('ironpup', gait='quad', habit='tail_wag', tail_wag=1.05, ear_soft=.89, energy=1.06)
    quad_rig(m, hip=(0, .194, .382), chest=(0, -.151, .41),
             top=(0, -.245, .94), legs=(.156, -.151, .194, .31), tail=[TAIL[0], TAIL[2], TAIL[4]])
    body, y = chassis(m, False, MASK)
    face(m, body, style='bead', at=(0, -.475, .726), gap=.12, size=(.102, .125),
         iris='#82b9cf', pupil=INK, rim=INK, mouth=None, cheek=None, skin_col=PALE)
    smile(m, body, y)
    ears(m, (.182, -.269, .953), 1.031, '#238dc3')
    m.add(limb(body, TAIL, r=[.042, .052, .056, .051, .042, .031, .021, .009],
               bones=['tail1', 'tail2'], skin=Skin(STEEL, gleam()), name='tail', tris=335, voxel=.008))
    return tex_dense(alert(m), {'ear*': .74, 'tail': .66})