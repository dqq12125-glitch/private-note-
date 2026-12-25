# 老王。前额偏分，鬓角花白，扁方镜框。以正面夹克的开度和袖长为准。
import os
import numpy as np
from kit.cast import Cast
from kit.base import rgb, smoothstep, F32
from kit.locks import Hair
from kit.figure import ell
from people.scientist import G, clean, glasses, armseam, revers, vshirt, derby
from people.fit_champ import limp

BLUE, SHADOW, INK = '#72869a', '#46566a', '#263444'
TEE, SKIN, PANTS = '#d5cfc5', '#f8cfa9', '#3c3b3a'
ZIP = '#b4b2ab'


def head(g):
    c = g.c
    c.mono = True
    c.ear_pts = [(x*.9, y*.9) for x, y in [
        (383, 512), (405, 503), (431, 514), (459, 557), (482, 605), (478, 665),
        (468, 692), (449, 701), (426, 692), (395, 658), (375, 621), (370, 582), (373, 542)]]
    c.face_hd(eyes=((782, 1203), (1281, 1203)), chin=1991, dx=24.8, hair=(490, 68),
              s_eye=1141, s_chin=1869)
    c.egg(crown=52, hw=60, f=64, b=67, mid=110)
    c.hair_hd((493, 68), fit=False, nape=192)
    W = [(48, 7, 9, 11), (50, 19, 22, 25), (55, 33, 39, 40), (62, 44, 52, 53),
         (71, 53, 61, 62), (84, 59, 66, 68), (96, 62, 68, 70), (109, 63, 68, 71),
         (121, 61, 67, 69), (132, 58, 64, 65), (148, 55, 61, 57),
         (161, 49, 59, 50), (172, 44, 57, 45), (187, 34, 53, 39)]
    H = Hair(c, W, light='#464543', dark='#313032', ink='#252326')
    c.head(extra=[H.sideburn([(584, 403), (548, 468), (504, 533), (499, 560),
                              (475, 551), (438, 508), (405, 488), (364, 510), (351, 443)])])
    c.ears(cy=157, k=.92, fwd=6)
    H.tuck(157, 192, amt=14, d0=-11, d1=-25)
    E = [(-67, 110), (-54, 97), (-39, 90), (-22, 83), (-9, 80), (7, 80),
         (16, 82), (24, 81), (36, 85), (46, 92), (58, 105), (70, 116),
         (79, 112), (88, 122, 0), (96, 115), (106, 127, 1), (117, 121),
         (126, 135, 1), (135, 128), (146, 141, 1), (158, 134), (177, 145, 1),
         (194, 135), (208, 141, 1), (221, 128), (232, 135, 1), (241, 120),
         (255, 128, 1), (270, 114), (281, 120, 0), (288, 115)]
    H.mass([('t' if o else 'v', 'A', a, y, *o) for a, y, *o in E], crown=(0, -3))
    U = [(y, w-1, f-3, b-1) for y,w,f,b in W]
    low = H.under(U, [('A', a, y) for a,y in [(56, 97), (58, 126), (65, 145), (76, 138),
            (85, 134), (96, 141), (104, 160), (115, 169), (130, 185), (139, 181),
            (148, 183), (161, 179), (171, 181)]], top=86)
    def temples(ctx,cur):
        x,d,y = c.R.art(ctx.pos)
        t = y+.65*d+.004*(d-12)**2
        a = smoothstep(105,118,t)*smoothstep(148,137,t)*smoothstep(-8,16,d)
        f = .52+.22*np.sin(t*1.14)+.14*np.sin(t*.69+d*.08)
        return (cur+(rgb('#b0aba7')-cur)*(f*a)[:,None]).astype(F32)
    low.skin.layers.append(temples)
    H.flick('fringe', [(19, 47, 74), (9, 61, 71), (-9, 68, 77), (-24, 65, 95)], 19, 10, root=.8)
    H.flick('part', [(25, 21, 61), (19, 23, 53), (11, 22, 46), (3, 21, 42)], 10, 10)
    H.flick('wave', [(-26, 17, 70), (-36, 19, 67), (-44, 19, 67), (-54, 15, 64)],
            16, 12, line=.14, soft=True)
    for s in (-1, 1):
        H.flick('sweep', [(s*45, 1, 78), (s*54, 3, 91), (s*66, 4, 104+4*s)], 20, 18, soft=True, line=.14)
    g.F._bvh = {}
    glasses(c, g.F, 27.5, 143.5, 19.6, 12.7, r=1.08, sq=3.55, col='#50443e',
            hi='#b39c88', hinge=-4.7, back=3, ear=-7, wrap=7, bridge=1.6, clear=.5)


def jacket(g):
    F, R, X, c = g.F, g.R, g.X, g.c
    T = [(218, 40, 32, 49, 2), (225, 51, 37, 54, 2), (237, 77, 43, 62, 2.1),
         (250, 104, 51, 69, 2.15), (263, 113, 55, 74, 2.2), (285, 109, 59, 78, 2.25),
         (317, 102, 65, 80, 2.3), (350, 100, 70, 78, 2.35), (390, 99, 75, 74, 2.35),
         (427, 102, 80, 76, 2.35), (455, 107, 84, 82, 2.35), (477, 109, 87, 84, 2.4),
         (492, 104, 84, 78, 2.4), (497, 102, 82, 76, 2.4), (522, 103, 82, 78, 2.4)]
    op = [(218, 34), (244, 36), (278, 27), (310, 24), (355, 24), (423, 29), (490, 34), (526, 36)]
    tilt = lambda d,y: smoothstep(421,520,y)*np.interp(d,[-77,0,82],[-14,-5,10]) + smoothstep(260,218,y)*np.interp(d,[-57,0,32],[-12,-4,2])
    mask = g.both([(534,215),(607,215),(607,350),(534,350)]) + g.both([(571,395),(618,395),(618,476),(571,476)])
    mask += [('B',g.q([(400,198),(624,198),(624,305),(400,305)]))]
    m = F.pic(BLUE, SHADOW, parts=('jacket',), mask=mask, no=(TEE,PANTS,SKIN), edge=2, tol=.18)
    m.layers.extend([R.line('F',g.q([(546,316),(572,315),(606,316)]),INK,1.3,both=True),
                     R.line('B',g.q([(404,297),(453,289),(512,287),(571,289),(620,297)]),INK,1.45)])
    F.coat('jacket', T, m, 218, 499, rows=35, n=62, open=op, lining=SHADOW, mode='coat',
           tilt=tilt, back=(c.flat(SHADOW), 302, 5))
    # 翻领开得较深，锁骨处用整圈补到内衫下方，避免从侧边看见领座背面。
    c.neck(r=28, chest=38, up=46, to=276)
    rr = [ell(g.cx,d,y,w,r,32) for y,w,d,r in [
        (226,27,-7,31),(232,33,-6,34),(238,41,-4,37),
        (246,46,-3,39),(257,48,-3,41),(269,49,-5,41)]]
    F.add(R.loft('neck_base',rr,c.flat(SKIN,shade=.18),line=0),'neck')
    vshirt(g, [(220,18),(285,8),(425,10),(501,17)], [(0,254),(15,253),(29,249),(36,249),(48,255)],
           495, c.flat(TEE,
                  R.area('F',g.q([(478,407),(491,425),(503,431),(534,395),(511,429),(541,417),
                                  (496,447),(523,449),(540,444),(542,482),(482,481)]),'#afa89e',alpha=.8,smooth=False),
                  R.line('F',g.q([(481,246),(493,254),(511,257),(529,254),(542,246)]),'#867d75',1.6),
                  R.line('F',g.q([(482,254),(504,266),(524,265)]),'#b1aaa1',2.6)), half=48)
    collar, _ = revers(g, [[(540,44,288),(542,46,277),(548,48,267),(560,48,260),(586,36,270)],
                [(546,32,254),(546,34,244),(549,35,233),(565,35,244),(578,33,254)],
                [(547,8,233),(548,8,220),(552,8,211),(561,9,221),(570,6,238)],
                [(544,-25,224),(546,-28,208),(548,-31,199),(555,-38,211),(560,-46,225)],
                [(529,-40,221),(530,-43,202),(531,-47,191),(536,-54,200),(541,-60,218)],
                [(511.5,-43,217),(511.5,-47,197),(511.5,-50,188),(511.5,-58,201),(511.5,-63,215)]],
            '#5c7086',SHADOW,ink=INK, th=2.4)
    # 翻领外缘的明线，收在领面里侧。
    def piping(ctx,cur):
        u = ctx.uv[:,1]
        delta = np.abs(u-.54)
        k = smoothstep(.018,.006,delta)*smoothstep(.2,.65,-ctx.nrm[:,1])
        return (cur+(rgb('#a6b0b3')-cur)*(.58*k[:,None])).astype(F32)
    collar.skin.layers.append(piping)
    hem = c.flat('#60748a', R.line('F',g.q([(576,506),(576,535)]),SHADOW,1.6,both=True))
    F.hem('waistband',hem,[(494,-6),(495,1),(497,2),(501,1),(519,1),(522,0),(521,-6)],35,mode='coat')
    # 门襟两侧拉链带跟着开口走。
    P = []
    for y,x in [(256,34),(278,28),(310,25),(355,25),(423,30),(466,33),(490,35),(501,36),(521,36)]:
        d = float(c.at(X(511.5+x),y))
        P.append((g.cx+x,d+1,y+float(tilt(d,y))))
    F.strip('zip_tape',P,5.2,3.4,c.flat('#454649'),'coat',n=36)
    F.strip('zip_teeth',[(x-1,d+1.8,y) for x,d,y in P],1.7,1.3,c.flat('#aca69c'),'coat',n=36,line=.15)
    x,d,y = P[-1]
    c.box('zip_slider',x,y-5,d,3.8,4,5,c.flat(ZIP),'coat',rnd=1.2)
    c.box('zip_pull',x+1,y+4,d+3,2.4,6.6,2.6,c.flat(ZIP),'coat',rnd=.85)
    F._bvh = {}
    side = [(584,414),(591,410),(614,461),(607,467)]
    F.patch('welt',g.q(side),2.6,('jacket',),c.flat('#748a9f'),'coat',rnd=1.4,grid=4,line=.48)
    chest = [(555,319),(601,318),(601,323),(555,325)]
    F.patch('breast_zip',g.q(chest),2,('jacket',),c.flat('#acaeae'),'chest',both=False,grid=4,bev=.7)
    p,n = g.seat('tab',X(559),325,('jacket',),2.2)
    c.box('tab',p[0],330,p[1],2.4,5.6,2.8,c.flat(ZIP),'chest',rnd=1)
    F.patch('chest_welt',g.q([(553,315),(602,314),(602,319),(553,320)]),2.1,('jacket',),c.flat(SHADOW),'chest',both=False,grid=5,bev=.8)
    g.T.blob('slider',p,(3.5,2.7,3.6),c.flat(ZIP),'chest')


def arms(g):
    F, c, X = g.F, g.c, g.X
    st = [((601,250),(598,295),-12,21), ((620,255),(600,329),-14,34),
          ((632,268),(604,355),-16,39), ((645,303),(607,377),-16,41),
          ((661,347),(615,400),-15,41), ((673,371),(625,419),-11,40),
          ((677,385),(628,428),-8,38), ((687,403),(642,449),-4,37),
          ((701,437),(651,474),4,36), ((711,456),(654,482),10,35),
          ((712,469),(659,491),14,33), ((709,478),(666,496),15,29)]
    m = F.pic(BLUE, SHADOW, parts=('sleeve',), tol=.17, no=(SKIN,TEE,PANTS),edge=2.3)
    m.layers.append(armseam(g, INK, y1=377))
    F.tube('sleeve',g.S(st),m,'sleeve',n=32,rows=35,cap0=True)
    cuff = [((704,474),(665,493),14,24),((710,476),(668,495),16,28),
            ((717,495),(678,513),21,27),((716,498),(680,514),22,25),((710,497),(686,509),22,18)]
    F.tube('cuff',g.S(cuff),c.flat('#5c7085'),'arm',n=30,rows=9,cap1=True)
    g.T.hand((X(697),21,501),(X(734),37,582),s=.99,curl=.18,thin=1,splay=1.68,sk=SKIN,dark='#d49b75')

    # 让掌心略朝前，手腕在袖口内保持原位。
    for p in c.P.parts:
        if not p.name.startswith(('hand', 'finger', 'thumb')):
            continue
        x,d,y = g.R.art(np.asarray(p.v))
        sign = np.sign(x-g.cx)
        u = np.abs(x-g.cx) - (X(697)-g.cx) - (y-501)*.43
        v = d-21-(y-501)*.17
        angle = .76*smoothstep(503,548,y)
        cs,sn = np.cos(angle),np.sin(angle)
        x += sign*((cs-1)*u-sn*v)
        d += sn*u+(cs-1)*v
        p.v = g.R.P(np.stack([x,d,y],1))
        nx,nd,nz = np.asarray(p.n).T
        p.n = np.stack([cs*nx+sign*sn*nd,cs*nd-sign*sn*nx,nz],1).astype(F32)


def legs(g):
    F, c, X = g.F, g.c, g.X
    pants = F.pic(PANTS,'#282728',parts=('pelvis','leg'),mask=g.both([(537,485),(571,485),(571,550),(537,550)]),up=1.15,tol=.125,no=(BLUE,SKIN),side=lambda x,d,y:d)
    hip = [(484,89,65,65,2.3),(508,94,69,70,2.3),(535,96,66,70,2.3),
           (559,98,61,64,2.35),(574,98,56,59,2.35)]
    leg = [(590,562,48,0,55),(619,565,46,0,54),(650,568,43,-2,51),(689,570,40,-4,47),
           (707,571,39,-6,46),(721,571,40,-8,47),(732,572,39,-9,45),(747,573,36,-13,43),
           (772,574,36,-21,44),(804,576,37,-25,44),(836,577,33,-26,41),(854,578,31,-25,39),
           (868,578,35,-24,42),(882,578,33,-23,39),(892,579,35,-23,41),(905,580,32,-22,38),(915,580,31,-22,38)]
    F.pants(pants,hip,[(y,X(x),w,d,r,r) for y,x,w,d,r in leg],576,sag=(858,18))
    c.belt(c.flat('#51443c'),473,494,91,69,66,t=4,mode='coat')
    g.T.frame('clasp',(g.cx,75,484),(1,0,0),(0,0,-1),14,10.5,1.9,ZIP,'coat',bar=False)
    F.strip('pin',[(g.cx-14,76,484),(g.cx-8,77,484),(g.cx-4,77,484)],3,2,c.flat(ZIP),'coat',both=False,n=6)
    derby(g,(X(581),-23),22,-66,83,col='#413e3d',dark='#292627',hi='#726e69',sole='#2c2b2b')


def build():
    c = Cast('wang',tex=int(os.environ.get('ECHO_TEX',2048)),side=511)
    c.skin(SKIN,'#d09976')
    c.body(chin=218,eye=141,hw=48.5,hd=0,sh=(614,-13,280),el=(650,-10,397),
           wr=(698,21,506),tip=(740,37,582),hip=(562,567),knee=(571,-7,722),
           ankle=(580,-22,914),waist=469,crotch=576,nb=233,rarm=31,rleg=45)
    g = G(c)
    head(g)
    jacket(g)
    arms(g)
    legs(g)
    limp(c.P.body)
    clean(c,'neck','jacket','sleeve','zip','shirt','collar','hand','waistband','leg','pelvis')
    return g.done()
