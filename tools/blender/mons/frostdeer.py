# 霜雪鹿：分枝冰角、紫色小额角、雪星胸斑，后腰水晶往两侧和尾根让开
from kit import *

ICE, SKY, PALE, INK, LILAC = '#aadeff', '#79b8e0', '#e0f6ff', '#427293', '#b99ad9'
MASK = [(0, .388), (.134, .403), (.184, .465), (.17, .526), (.156, .611),
        (.12, .657), (.068, .652), (.044, .574), (.039, .545), (0, .556)]
CRYSTAL = dict(col='#a3dbfa', hi='#fafcff', lo='#649ccb', sides=4)


def antlers(m):
    frost = Skin(LILAC, gradient(ICE, axis=(0, 0, 1), lo=.745, hi=.897),
                 top_light(.52, col='#edfcff', thresh=.28))
    # 两支主角共用一块黏土，枝杈在根部圆滑相接
    a = Clay(k=.012)
    for branch in [
            [(.071, -.243, .732, .022), (.099, -.237, .805, .019), (.151, -.216, .85, .018),
             (.17, -.199, .939, .016), (.149, -.183, .991, .008)],
            [(.097, -.236, .801, .017), (.088, -.249, .853, .009)],
            [(.113, -.226, .823, .016), (.185, -.226, .852, .013), (.219, -.23, .878, .007)],
            [(.168, -.203, .897, .014), (.119, -.224, .943, .008)]]:
        a.tube(branch, bone='head')
    m.add(a.build('branch.L', frost, tris=345, voxel=.004, sym=False, face=False), both=True)
    for i, (at, axis, h) in enumerate([((.165, -.2, .897), (.75, .04, 1), .065),
                                      ((.145, -.213, .852), (-.17, .18, 1), .05)]):
        m.add(point_gem(at, axis, size=h, r=.31, bone='head', name=f'ice{i}.L', **CRYSTAL), both=True)
    bent_horn(m, [(.071, -.359, .706), (.077, -.364, .75), (.082, -.352, .795)],
              [.027, .033, .006], Skin('#b58ace', tip('#eed6f6', start=.35, soft=.57)),
              segs=7, samples=5, name='bud.L')


def build():
    m = Mon('frostdeer', gait='quad', energy=.88, habit='ear_flick', tail_wag=.83, ear_soft=.64)
    quad_rig(m, hip=(0, .188, .321), chest=(0, -.156, .333), neck=(0, -.224, .443),
             top=(0, -.254, .747), legs=(.137, -.172, .191, .26),
             tail=[(0, .316, .316), (-.1, .495, .449)])
    c = Clay(k=.043)
    c.tube([(0, .187, .324), (0, -.157, .333)], r=[.185, .182], bones=['body', 'spine2'], name='back')
    c.ell((0, -.152, .337), (.187, .19, .195), bone='spine2', name='chest')
    c.ell((0, -.257, .584), (.221, .204, .196), bone='head', name='head')
    c.ell((0, -.313, .509), (.225, .189, .135), bone='head', name='cheeks')
    c.ell((0, -.43, .503), (.121, .075, .07), bone='head', name='muzzle')
    c.ell((.139, .193, .261), (.092, .115, .145), bone='leg.bl', k=.024, both=True, name='hip.L')
    pr = (.068, .083, .049)
    pf = leg(c, (.135, -.181, .308), (.138, -.198, 0), r=(.077, .049), paw=pr, bone='leg.fl')
    pb = leg(c, (.144, .192, .204), (.143, .201, 0), knee=(.153, .252, .112),
             r=(.078, .048), paw=pr, bone='leg.bl')
    flecks = []
    for y, z, r in [(.053, .41, .014), (.113, .398, .009), (.179, .414, .011),
                    (.218, .391, .014), (.266, .378, .01), (.298, .404, .012)]:
        p, _ = c.surface((0, y, z), (1, 0, 0))
        flecks.append((*p, r))
    for x, z, r in [(.158, .143, .014), (.153, .109, .009), (.122, .129, .008)]:
        p, _ = c.surface((x, 0, z), (0, -1, 0))
        flecks.append((*p, r))
    toes = [(*tuple(np.array(p) + [dx, -.068 + abs(dx)*.31, -.014]), .019)
            for p in [pf, pb] for dx in (-.035, 0, .035)]
    sk = Skin(ICE, gradient(SKY, axis=(0, 0, -1), lo=-.33, hi=-.028, alpha=.63),
              patch(PALE, c=(0, -.29, .334), r=(.135, .205, .15), prim=c.prim_id('chest')),
              star(LILAC, (0, -.339, .295), size=.058, prim=c.prim_id('chest')),
              patch(PALE, shape='front', c=(0, -.21, 0), poly=smooth_poly(MASK, sym=True),
                    prim=[c.prim_id(n) for n in ('head', 'cheeks', 'muzzle')]),
              spots('#b5a2df', flecks), spots(PALE, toes, stretch=(.9, 1.9, 1.34), ring=INK, ring_w=.004))
    body = m.add(c.build('body', sk, tris=2020, face=False))
    face(m, body, style='bead', at=(0, -.46, .576), gap=.099, size=(.068, .08),
         iris='#89c4e0', pupil=INK, rim=INK, cheek=None, mouth=None, skin_col=PALE)
    marks = [('line', [(-.086, 0), (-.055, -.019), (0, -.029), (.055, -.019), (.086, 0)], .009, INK)]
    for s in [-1, 1]:
        marks += [('line', [(s*.074, .006), (s*.084, .006), (s*.093, -.003)], .008, INK),
                  ('line', [(s*.028, .031), (s*.04, .042)], .011, '#81b4d2')]
    m.add(face_draw(body, (0, -.502, .486), marks))
    e = Puff([(0, -.027), (.053, .012), (.055, .076), (.024, .12), (-.025, .11), (-.055, .047)],
             at=(.155, -.242, .688), dir=(.94, .09, 1), face=(.48, -1, .05), thick=.067, cup=.19, rim=.012)
    m.bone('ear.L', 'head', e.at(0, 0), e.at(0, .11), both=True)
    m.add(e.part('ear.L', Skin(ICE, e.fill(SKY, [(-.032, .01), (.032, .015), (.042, .072),
               (.014, .099), (-.028, .084)], sides='front')), bone='ear.L', tris=139), both=True)
    antlers(m)
    for j, (x, y, h) in enumerate([(.107, .134, .071), (.148, .176, .054), (.119, .243, .082), (.141, .271, .049)]):
        pt, _ = surface_at(body, (x, y, 0), (0, 0, 1))
        m.add(point_gem(pt, (.34, .43, 1), size=h, r=.37, name=f'shard{j}.L', **CRYSTAL), both=True)
    m.add(point_gem((-.035, .22, .467), (-.22, .4, 1), size=.174, r=.28, name='spire', **CRYSTAL))
    # 朝上翻卷的尾巴在两面都有弧形浅紫毛纹
    t = Puff([(-.047, -.051), (.057, -.018), (.117, .077), (.113, .181),
              (.079, .154, 1), (.068, .242), (.008, .312), (-.079, .324),
              (-.064, .29, 1), (-.116, .236), (-.105, .153), (-.142, .166, 1), (-.111, .072)],
             at=(0, .302, .329), dir=(-.93, 1, .88), face=(-.96, -.94, -.04),
             thick=.158, rim=.02, bend=-6, size=1.17)
    m.add(t.part('tail', Skin(PALE, t.edge('#91bbe1', .022),
                 t.fill('#c0b3ed', [(-.117, .105), (-.005, .065), (.076, .112),
                  (.009, .097, 1), (.053, .169, 1), (-.015, .135), (-.077, .207, 1)]),
                 t.line('#6997bf', [(-.084, .296), (-.038, .259), (-.035, .207), (-.071, .191)], .008)),
                 bone='tail1', tris=387))
    return m