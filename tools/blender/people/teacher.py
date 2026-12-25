# 美术老师。镜架和耳后短发分开做，开衫前襟从领口沿胸前收拢。
import os
import numpy as np
from kit.cast import Cast
from kit import facehd
from kit.base import F32, rgb, smoothstep
from kit.fine import pch
from kit.locks import Hair
from people.scientist import G, clean, armseam, glasses, vshirt, revers, derby
from people.mom import ribs
from people.fit_champ import limp

SK, GREEN, DARK, INK = '#ffdbba', '#85975f', '#596941', '#394026'
SHIRT, PANTS = '#f7f4e7', '#505960'


def head(g):
    c = g.c
    load = facehd._load

    def portrait(path):
        if os.path.basename(path) != 'teacher_s.png':
            return load(path)
        # 侧影只用鼻梁以下的轮廓。镜框后方的额头从发际延伸至鼻根。
        a = load(os.path.join(facehd.DIR, 'teacher_h_s.png'))
        y, x = np.ogrid[:1320, :2048]
        edge = np.interp(y, [0, 525, 770, 969, 1085, 1200, 1320],
                         [720, 1480, 1604, 1660, 1662, 1645, 1640])
        a[:1320][x > edge] = 1
        a[:1320][(x <= edge) & (x > edge-155), :3] = rgb(SK)
        return a

    facehd._load = portrait
    try:
        c.face_hd(eyes=((778, 1255), (1307, 1256)), chin=2021, dx=25.3, hair=(481, 81),
                  s_eye=1246, s_chin=1906)
    finally:
        facehd._load = load
    c.ear_pts = [(u*.9, v*.9) for u, v in [(460, 554), (428, 540), (401, 546), (381, 571),
                 (376, 608), (388, 645), (418, 698), (455, 723), (477, 720), (490, 682), (485, 610)]]
    c.egg(crown=47, hw=62, f=71, b=62, mid=109)
    W = [(43, 3, 6, 6), (48, 26, 33, 30), (57, 43, 52, 44), (74, 57, 69, 56),
         (90, 65, 75, 65), (105, 68, 75, 69), (122, 66, 72, 69), (138, 61, 69, 64),
         (148, 57, 64, 60), (160, 51, 59, 54), (174, 43, 51, 44), (191, 32, 40, 36)]
    H = Hair(c, W, light='#745642', dark='#513a30', ink='#35221d')
    def seed(v, u, y):
        x, t = H.xy(v, u, y)
        return c.cx + x, t
    c.hair_hd((481, 81), fit=False, nape=192,
              seeds={v: seed(v, 465, 243) for v in 'FSB'})
    c.head(extra=[H.sideburn([(585, 431), (545, 550), (518, 647), (482, 571),
                              (449, 534), (410, 544), (381, 592), (349, 542), (301, 423)])])
    c.ears(cy=160, k=.96, fwd=9)
    H.tuck(153, 185, amt=9)
    # 耳前的头发贴住太阳穴，后颈留一排渐短的碎尖。
    lower = [(56, 110), (62, 139), (69, 146), (73, 134), (85, 127), (98, 137),
             (106, 165), (113, 175), (121, 180), (129, 185), (138, 181),
             (145, 187), (152, 181), (158, 185), (167, 180), (175, 182)]
    H.under([(81, 53, 61, 53), (100, 62, 70, 63), (122, 61, 66, 65), (136, 59, 61, 62),
             (153, 53, 58, 57), (164, 50, 53, 51), (176, 44, 44, 47), (190, 34, 40, 37)],
            [('A', a, y) for a, y in lower], top=83, edge=6)
    edge = [(0, 84), (9, 88), (17, 86), (28, 89), (40, 101), (52, 111, -2),
            (63, 107), (73, 119, 1), (84, 102), (95, 124, -1), (106, 111),
            (119, 129, -1), (129, 120), (140, 137, -1), (152, 128), (166, 142, -.5),
            (176, 133), (185, 146, -1), (200, 126), (214, 137, -1), (229, 119),
            (242, 133, -.5), (253, 113), (265, 126, 0), (276, 104), (287, 117, 1),
            (302, 106), (313, 110, -3), (325, 106), (343, 94), (350, 86)]
    H.mass([('t' if o else 'v', 'A', a, y, *o) for a, y, *o in edge],
           crown=(7, 3), rows=15, bulge=1.4)
    # 偏分的长刘海从右向左扫，内侧收回额头，两绺错开。
    H.flick('fringe', ((21, 56, 71), (1, 68, 79), (-15, 73, 95),
                       (-31, 67, 104), (-52, 48, 110)), 23, 9, (0, 1, 0), n=21, root=.7)
    H.flick('wisp', ((8, 63, 80), (-7, 75, 89), (-28, 70, 112)), 12, 6, n=16, root=.65)
    H.flick('temple_l', ((-54, 9, 83), (-62, 8, 98), (-72, 6, 115)), 15, 8, (0, 1, 0), root=.7)
    H.flick('temple_r', ((54, 7, 88), (63, 4, 103), (71, 1, 116)), 14, 7, (0, 1, 0), root=.7)
    H.flick('tuft', ((-23, 9, 61), (-46, 8, 69), (-65, 8, 64)), 29, 13, (0, 0, 1), root=.72)
    g.F._bvh = {}
    glasses(c, g.F, 27, 146.9, 18.8, 17.7, r=.93, sq=2.08, back=7, clear=1.2, wrap=8.5, col='#514039', hi='#ae9986')


def knit(g):
    c, F, X, R = g.c, g.F, g.X, g.R
    T = [(211, 36, 25, 42, 2), (220, 44, 32, 47, 2), (233, 56, 42, 55, 2),
         (244, 80, 45, 60, 2), (255, 101, 48, 66, 2.1), (270, 110, 52, 72, 2.1),
         (292, 106, 57, 76, 2.15), (317, 99, 64, 76, 2.2), (347, 95, 70, 73, 2.23),
         (389, 91, 71, 68, 2.26), (421, 91, 74, 68, 2.3), (458, 98, 78, 76, 2.3),
         (483, 102, 78, 79, 2.3), (496, 100, 76, 77, 2.3), (504, 94, 72, 73, 2.3),
         (529, 94, 71, 71, 2.3), (540, 94, 70, 69, 2.3)]
    g.top(T)
    c.neck(r=26, chest=38, to=287, up=49)
    opening = [(219, 40), (233, 41), (250, 39), (275, 32), (305, 20),
               (330, 7), (345, .4), (491, .4), (509, 3), (539, 8)]
    mask = g.both([(550, 438), (609, 433), (609, 466), (550, 472)])
    mask += [('F', [(490, 330), (533, 330), (533, 550), (490, 550)])]
    M = F.pic(GREEN, DARK, parts=('knit',), no=(SK, SHIRT, PANTS), mask=mask, tol=.15, edge=2)
    tilt = lambda d,y: smoothstep(440, 530, y)*(d*.07)
    F.coat('knit', T, M, 219, 513, open=opening, n=64, rows=44, tilt=tilt, mode='coat', lip=6)
    vshirt(g, [(219, 3), (265, 6), (340, 7)], [(0, 275), (6, 258), (13, 244),
           (24, 232), (36, 223), (44, 221)], 363, c.flat(SHIRT), half=43)
    # 前领角压住衬衫，后领座向上翻出开衫。
    revers(g, [[(525, 39, 253), (525, 39, 247), (526, 41, 243), (533, 43, 254), (542, 46, 272)],
               [(533, 30, 252), (534, 32, 239), (536, 33, 232), (542, 34, 240), (549, 35, 253)],
               [(541, 9, 233), (541, 12, 221), (542, 12, 213), (547, 12, 220), (554, 13, 236)],
               [(539, -17, 229), (540, -17, 212), (542, -18, 203), (546, -21, 214), (552, -26, 230)],
               [(528, -32, 222), (529, -33, 205), (530, -34, 198), (532, -39, 211), (535, -43, 224)],
               [(511.5, -35, 224), (511.5, -36, 205), (511.5, -37, 200), (511.5, -42, 211), (511.5, -48, 224)]],
            SHIRT, '#d4c9b1', ink='#695e50', n=45)
    F._bvh = {}
    F.patch('shirt_seam', g.q([(506, 275), (517, 275), (517, 342), (506, 342)]), 1.1,
            ('shirt',), c.flat('#eeeada'), 'coat', both=False, rnd=1, grid=5, line=.25)
    for i,y in enumerate([285, 321]):
        F._bvh = {}
        g.button('shell%d'%i, X(512), y, ('shirt_seam',), 3, 1.7, SHIRT, '#a99987', 'coat')
    # 罗纹下摆和两条前襟沿衣身曲面走。
    F.hem('rib_bottom', ribs(55, GREEN, INK), [(506,-3),(507,1),(510,2),(527,2),
          (533,2),(535,1),(534,-6)], 7, n=68, mode='coat')
    # 后领沿后颈半圈向肩膀张开，压住白色领座。
    a = np.linspace(1.05, 2*np.pi-1.05, 52)
    rr = []
    for y, off in [(224,-4),(222,1),(222,4),(226,4),(232,3),(235,1),(236,-3)]:
        p = g.T.wrap(np.full(len(a), float(y)), a, off)
        p[:, 2] += 4*np.cos(a)
        rr.append(p)
    F.add(R.loft('rib_collar',rr,ribs(29,GREEN,DARK),closed=False,line=.45), 'chest')
    ys = np.linspace(225, 350, 26)
    xs = pch(opening, ys, 1)
    for s in (-1,1):
        points = [(g.cx+s*(u+4), float(c.at(g.cx+u+4, y))+2, y) for y,u in zip(ys,xs)]
        # 让前襟从肩上后领内部穿出，衔接处稍稍抬高。
        points[:2] = [(g.cx+s*47, 10, 228), (g.cx+s*47, 18, 230)]
        F.strip('rib_neck'+str(s), points, 14, 4.4, c.flat('#7b8d56'), 'coat',
                n=36, both=False, line=.39)
    F._bvh = {}
    # 用同一条门襟延伸到下摆，下端左右分开。
    for s in (-1,1):
        def bandpt(u,y):
            x=g.cx+s*u
            return (x,float(c.at(x,y))+3.1+smoothstep(503,510,y)*2,y)
        points = [bandpt(u,y) for u,y in [(4,346),(4,370),(4,417),(4,463),(4,489),
                                          (5,504),(9,521),(13,539)]]
        F.strip('buttonband'+str(s),points,[10,10,10,10,10,10,10,11],3.6,
                c.flat('#7b8d56'), 'coat', both=False,n=40,line=.38)
    for i,y in enumerate([364, 406, 448, 488, 526]):
        F._bvh = {}
        g.button('nut%d'%i, X(514 if i<4 else 500), y, ('buttonband-1','buttonband1','knit','rib_bottom'), 5.5, 3,
                 '#706344', '#322816', 'coat')
    F._bvh = {}
    for name, pts, up in [('pocket', [(558,450),(599,444),(598,477),(594,482),(562,485),(558,482)],1.6),
                          ('welt', [(556,450),(599,444),(599,456),(556,462)],3.7)]:
        F.patch(name, g.q(pts), up, ('knit',), c.flat(GREEN if name=='pocket' else '#899960',
                R.line('F',g.q(pts+pts[:1]), DARK, 1.1, both=True, smooth=False)), 'coat', grid=5, rnd=1.4, line=.36)


def sleeves(g):
    c, F = g.c, g.F
    st = [((599,252),(596,304),-13,20), ((614,257),(597,326),-14,30),
          ((627,268),(598,347),-14,36), ((639,298),(600,363),-15,38),
          ((653,337),(603,382),-15,38), ((665,368),(614,404),-12,37),
          ((675,383),(619,423),-9,38), ((680,397),(626,437),-5,37),
          ((694,430),(644,465),3,35), ((706,453),(653,483),10,36),
          ((707,465),(661,490),14,33), ((703,474),(670,490),16,22)]
    M = F.pic(GREEN, DARK, parts=('sleeve',), no=(SK, PANTS), tol=.15)
    M.layers.append(armseam(g, INK, y1=360))
    F.tube('sleeve', g.S(st), M, 'sleeve', n=32, rows=38, cap0=True, cap1=True)
    cuff = [((700+.46*t+o,471+t), (666+.46*t-o,488+t), 15+.22*t, 21+o)
            for t,o in [(-4,-3),(-1,1),(2,2),(23,2),(27,1),(28,-3),(25,-9)]]
    F.tube('cuff', g.S(cuff), ribs(14,GREEN,INK,v1=.7), 'arm', n=30, rows=11)
    g.T.hand((g.X(694),20,501), (g.X(735),33,578), s=.90, thin=1.02, curl=.16,
             splay=1.65, sk=SK, dark='#d39974')


def palms(g):
    # 掌心稍转向前，五指在正视图里分开。
    for p in g.c.P.parts:
        if not p.name.startswith(('hand','finger','thumb')):
            continue
        x,d,y = g.R.art(np.asarray(p.v))
        sign = np.sign(x-g.cx)
        u = np.abs(x-g.cx)-182.5-(y-501)*.47
        v = d-20-(y-501)*.17
        angle = .68*smoothstep(501,550,y)
        cs,sn = np.cos(angle),np.sin(angle)
        x += sign*((cs-1)*u-sn*v)
        d += sn*u+(cs-1)*v
        p.v = g.R.P(np.stack([x,d,y],1))
        nx,nd,nz = np.asarray(p.n).T
        p.n = np.stack([cs*nx+sign*sn*nd,cs*nd-sign*sn*nx,nz],1).astype(F32)


def legs(g):
    F, X, R = g.F, g.X, g.R
    M = F.pic(PANTS,'#343e47',parts=('leg','pelvis'), no=(GREEN,SK), tol=.15,
              mask=g.both([(531,516),(600,516),(600,572),(531,572)],'B'))
    M.layers.append(R.line('F', g.q([(574,566),(577,705),(583,839),(581,898)]),'#303942',.82,both=True))
    pelvis = [(484,83,58,58,2.3),(514,87,60,61,2.35),(539,93,62,64,2.4),
              (557,95,61,63,2.4),(578,96,58,59,2.4)]
    leg = [(601,561,47,0,55),(631,563,45,0,53),(676,566,41,-2,50),
           (714,569,38,-4,46),(737,570,36,-6,44),(750,570,34,-8,42),
           (777,572,36,-15,42),(804,573,35,-19,41),(852,574,31,-21,37),
           (870,575,32,-22,37),(885,575,34,-21,38),(899,576,30,-22,39),(913,577,31,-22,38),(921,578,30,-22,37)]
    F.pants(M,pelvis,[(y,X(x),w,d,r,r) for y,x,w,d,r in leg],586,end=5,sag=(874,8))
    # 裤脚向外稍低，鞋背上方有一处折回。
    for part in g.c.P.parts:
        if part.name.startswith('leg'):
            x,d,y = R.art(np.asarray(part.v))
            u = np.abs(x-g.cx)-66
            y += (u*.105-2)*smoothstep(883,912,y)
            part.v = R.P(np.stack([x,d,y],1))
    F._bvh = {}
    F.patch('rear_pocket',g.q([(539,532),(588,530),(588,554),(565,565),(540,557)]),1.6,
            ('pelvis',),g.c.flat(PANTS), 'pants', ang=180, grid=6, rnd=2, line=.38)
    derby(g,(X(578),-22),30,-59,90,col='#885d46',dark='#583729',ink='#39241f',
          hi='#d3a484',sole='#4f342c',lace='#472e25')


def build():
    c = Cast('teacher',tex=int(os.environ.get('ECHO_TEX',2048)),side=507)
    c.skin(SK,'#dd9f82')
    c.body(chin=220, eye=146, hw=49, hd=2, sh=(609,-13,281), el=(649,-10,398),
           wr=(694,20,501), tip=(730,33,578), hip=(560,572), knee=(570,-6,735),
           ankle=(578,-22,909), waist=449, crotch=586, nb=241, rarm=28,rleg=43)
    g = G(c)
    head(g)
    knit(g)
    sleeves(g)
    palms(g)
    legs(g)
    limp(c.P.body)
    clean(c,'knit','sleeve','neck','collar','leg','pelvis','rib','shirt','boot','buttonband')
    return g.done()

