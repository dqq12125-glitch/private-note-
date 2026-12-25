# 阿姨。头顶向后盘起，镜架外留两绺弯发，衬衣和针织开衫各有一排扣。
import os
import numpy as np
from kit import school
from kit.base import rgb, smoothstep
from kit.human import BONES
from kit.cast import Cast
from kit.fine import pch, sup
from kit.locks import Bit, Hair
from people.scientist import G, glasses, armseam, clean
from people.granny import brow, jaw
from people.mom import lock, ribs
from people.prof import axst
from people.fit_champ import limp


def hair_map(c, h, at, seeds, nape):
    def point(v, u, y):
        x, t = h.xy(v, u, y)
        return c.cx + x, t
    c.hair_hd(at, fit=False, nape=nape, seeds={v: point(v, *p) for v, p in zip('FSB', seeds)})


def soften_chin(c):
    # 下巴最末一圈不再朝后折回，侧面从下唇顺到颏底。
    rows = list(c._rows)
    y,w,f,b,*rest=rows[0]
    front=rows[1][2]-2.2
    rows[0]=(y,w,front,min(front-2.5,rows[1][3]+1),*rest)
    c._rows=rows


def jaw_back(c):
    """沿下颌两侧的最后一列补到颈部，斜后方看不见脸的内侧。"""
    face = next(p for p in c.P.parts if p.name == 'face')
    points = np.stack(c.R.art(np.asarray(face.v)),1).reshape(len(c._rows),-1,3)
    s = np.linspace(-1,1,15)
    rings = []
    for row in points:
        left,right = row[0],row[-1]
        y = left[2]
        if y < 161:
            break
        q = left+(right-left)*((s+1)*.5)[:,None]
        # 颈后收进头发，颏底弧面与前颈相交。下巴尖只补两像素厚。
        back = np.interp(y, [160,177,186,196,205,213,c.chin], [-38,-31,-17,-10,0,17,53])
        q[:,1] -= (1-s*s)*np.clip(left[1]-back,1,32)
        q[:,2] += (1-s*s)*1.2*smoothstep(185,206,y)
        rings.append(q)
    p = c.R.loft('jaw_back',rings,c.flat('#edb193',shade=.22),closed=False,out=(0,-1,1),line=.16)
    p.clean = True
    c.add(p,'head')


def portrait(g):
    c, x = g.c, g.cx
    c.face_hd(eyes=((784, 1354), (1283, 1354)), chin=2036, dx=24.6, s_eye=1348, s_chin=2026)
    c.ear_pts = [(u*.9, v*.9) for u, v in [(481, 649), (492, 621), (520, 612), (550, 625),
                 (568, 657), (574, 708), (574, 773), (553, 793), (522, 771), (493, 732), (476, 691)]]
    jaw(c, [(12, 181), (20, 192), (26, 201), (46, 211), (61, 218), (73, 222)])
    soften_chin(c)
    c.egg(crown=64, hw=62, f=68, b=65, mid=125)
    W = [(63, 12, 23, 1), (68, 31, 44, 24), (80, 49, 66, 45), (96, 59, 79, 56),
         (116, 65, 84, 62), (134, 70, 81, 65), (144, 68, 78, 65), (153, 62, 73, 64),
         (164, 55, 68, 60), (178, 50, 59, 51), (191, 41, 50, 34), (205, 29, 40, 25)]
    h = Hair(c, W, light='#895f4b', dark='#53372e', ink='#301d19')
    hair_map(c, h, (475, 107), [(280, 395), (436, 402), (500, 600)], 201)
    # 分缝在画面偏右处，刘海在眉弓上方往两鬓卷。
    edge = [(-165, 202), (-154, 195), (-146, 197), (-137, 191), (-121, 181), (-111, 160),
            (-103, 146), (-90, 143), (-78, 145), (-65, 151), (-55, 147), (-44, 138),
            (-35, 124), (-24, 112), (-16, 105), (-6, 104), (4, 104), (11, 107),
            (18, 105), (26, 109), (33, 116), (42, 134), (51, 145), (63, 151),
            (78, 147), (90, 143), (103, 146), (111, 160), (121, 181), (137, 191),
            (146, 197), (154, 195), (165, 202), (180, 195)]
    E = [('v', 'A', a, y) for a, y in edge]
    shade = [g.R.area('F', h.shadow(E)[0], '#c37e62', alpha=.16, soft=1.7, smooth=False)]
    c.head(extra=shade)
    jaw_back(c)
    brow(c, top=83, extra=shade)
    c.ears(cy=168, k=.93, fwd=4)
    h.under([(100, 55, 68, 55), (132, 58, 70, 61), (153, 54, 66, 58),
             (181, 46, 54, 43), (202, 27, 36, 26)],
            [('A', a, y) for a, y in [(58, 146), (70, 170), (81, 147), (97, 144),
                                        (108, 151), (120, 178), (145, 192), (165, 198)]])
    h.mass(E, crown=(1, 10), rows=18, t=5)
    # 发髻轴向后上方倾斜。盘绕的发束从背面向中心收紧。
    def oval(u, v, w, b):
        return [(u+w*np.cos(a), v+b*np.sin(a)) for a in np.linspace(0, np.pi*2, 20, endpoint=False)]
    mat = Bit(c, {'B': oval(496, 269, 169, 162), 'S': oval(246, 274, 148, 151),
                  'F': oval(520, 173, 148, 57)}, inset=6, y0=35, y1=130).skin('#885f4a', '#54372d')
    a = np.linspace(0, np.pi*2, 48, endpoint=False)
    rr = []
    for f in np.linspace(-1.47, 1.47, 21):
        k = np.cos(f)*(1+.05*np.cos(8*a+f*2.2)*np.cos(f))
        l, z = 36*k*np.sin(a), 34*np.sin(f)
        rr.append(np.stack([x+39*k*np.cos(a), -51-.8*z+.6*l, 77-.6*z-.8*l], 1))
    g.F.add(g.R.loft('bun', rr, mat, cap0=True, cap1=True, line=.44, dense=1.6), 'head')
    for s in (1, -1):
        lock(c, 'curl', [(x+s*u, d, y) for u,d,y in [(50, 40, 136), (51, 31, 154),
             (55, 28, 174), (56, 27, 188), (53, 31, 199), (44, 36, 208)]],
             7, 4.7, c.flat('#724532', shade=.25), ink=h.ink, nrm=(.8, .65, 0), line=.33)
    g.F._bvh = {}
    glasses(c, g.F, 26.7, 158.6, 18.8, 19.1, r=1.28, sq=2, col='#503326',
            hi='#bb8a64', clear=1.4, wrap=6.5, hinge=-1, back=5)


def build():
    c = Cast('aunt', tex=int(os.environ.get('ECHO_TEX', 2048)), side=532)
    c.skin('#ffd3b5', '#dd987a')
    c.body(chin=223, eye=156.4, hw=46, hd=11, sh=(604, -7, 277), el=(637, -5, 394),
           wr=(682, 25, 501), tip=(721, 41, 577), hip=(556, 564), knee=(556, 1, 739),
           ankle=(552, -20, 910), waist=442, crotch=579, nb=238, rarm=28, rleg=38, gait=.61)
    g = G(c)
    portrait(g)
    T = [(231, 42, 36, 39, 2), (241, 61, 43, 47, 2), (254, 87, 50, 53, 2),
         (271, 97, 55, 59, 2.1), (295, 94, 65, 65, 2.2), (328, 88, 83, 66, 2.3),
         (352, 88, 91, 64, 2.3), (378, 85, 89, 61, 2.3), (407, 87, 83, 59, 2.25),
         (430, 94, 84, 64, 2.25), (452, 101, 86, 70, 2.25), (475, 107, 89, 76, 2.3),
         (490, 104, 87, 76, 2.3), (510, 106, 87, 77, 2.3), (526, 107, 88, 78, 2.3)]
    cardigan(g, T, [(231, 32), (260, 42), (300, 39), (354, 32), (401, 33), (452, 38), (526, 48)],
             ('#e39862', '#ba6943', '#713824', '#f9e8c8', '#aa5c3d', '#723421'), False)
    return finish(g)


def cardigan(g, T, gap, colors, grey):
    """同款开衫共用裁剪方法。领口、下摆、袖围按各自正面放样。"""
    c, F, R, X, cx = g.c, g.F, g.R, g.X, g.cx
    wool, dark, ink, cream, skirt, shadow = colors
    g.top(T)
    c.neck(r=24, up=51, chest=33, to=276)
    y0, end = T[0][0], T[-1][0]
    tilt = lambda d,y: smoothstep(284, y0, y)*np.interp(d, [-42, -10, 10, 40], [-6,-2,3,12])
    mask = g.both([(533, 216), (577, 216), (566, 402), (587, 550), (532, 550)])
    if not grey:
        mask += g.both([(573, 429), (620, 423), (620, 470), (573, 471)])
    mask += [('B',g.q([(384,end-52),(640,end-52),(640,end),(384,end)]))]
    mask += [('S', [(515, 410), (618, 410), (618, 555), (515, 555)])]
    J = F.pic(wool, dark, parts=('knit',), mask=mask, tol=.15, no=(cream, skirt), edge=2.3)
    F.coat('knit', T, J, y0, end-19, rows=38, n=66, open=gap, lip=13, mode='coat',
           lining=dark, tilt=tilt, back=(c.flat(dark), 295, 5))
    J.layers.append(R.line('B',g.q([(418,end-34),(460,end-26),(486,end-25)]),dark,
                           1.6,alpha=.82,both=True))
    F.hem('hem', ribs(55, wool, lo=ink, w=.08), [(end+dy, off) for dy,off in
          [(-24,-3),(-23,1),(-21,2),(-4,2),(-1,1),(0,-1),(-2,-11)]], gap[-1][1], n=74, mode='coat')
    # 前襟两条针织边连着下摆，左边是扣眼，右边单独缝五颗扣。
    ys = np.linspace(y0+1, end, 42)
    w, f, _, q = pch(T, ys).T
    edge = pch(gap, ys, 1)
    rr = []
    for u, z in [(-.5,-10),(-1,1),(0,3),(3,3.5),(13,3.5),(15,2),(16,-3)]:
        a = np.minimum(edge+u, w*.98)
        d = f*(1-(a/w)**q)**(1/q)
        rr.append(np.stack([cx+a, d+z, ys+tilt(d,ys)], 1))
    btn = [352, 396, 438, 481, 524] if grey else [344, 386, 427, 469, 510]
    def holes(ctx, cur):
        x, d, y = R.art(ctx.pos)
        dx = np.abs(x-cx)-np.interp(y, ys, edge)-7
        dy = np.min(np.abs(y[:, None]-btn), axis=1)
        k = (smoothstep(1.95,.6,np.hypot(dx,np.maximum(dy-4,0)))*(x<cx))[:,None]
        return (cur+(rgb(ink)-cur)*k).astype(np.float32)
    knit = c.flat(wool) if grey else ribs(42, wool, lo='#995234', w=.055)
    knit.layers.append(holes)
    F.add(R.loft('placket', rr, knit, closed=False, out=(0,1,0), line=.34, dense=1.5), 'coat', both=True)
    F._bvh = {}
    for i,y in enumerate(btn):
        g.button('button%d'%i, cx+np.interp(y,ys,edge)+7, y, ('placket',), r=4.9, t=2.7,
                 col='#94adc0' if grey else '#945233', dark=ink, mode='coat')
    if not grey:
        body = [(581,445),(605,438),(611,470),(607,480),(586,486)]
        F.patch('pocket', g.q(body), 1.9, ('knit',), c.flat(wool, R.line('F', g.q(body[1:]), dark,
                .95, both=True)), 'coat', grid=5, rnd=3, puff=1.4)
        F._bvh = {}
        F.patch('welt', g.q([(580,444),(606,437),(609,449),(582,456)]), 2.5, ('knit','pocket'),
                c.flat(wool, *[R.line('F',g.q([(u,445-.24*(u-582)),(u+2,454-.24*(u-582))]),
                    ink,.86,both=True,alpha=.85) for u in range(583,606,5)]), 'coat', grid=3)
    # 衬衫向里收，让外套的翻边压住两侧。圆领片从后领翻到胸前。
    cloth = F.pic(cream, '#ddc7aa' if not grey else '#d9d1c6', views='F', parts=('blouse',),
                  no=(wool,skirt), mask=[('F',g.q([(500,246),(524,246),(524,440),(500,440)]))])
    F.front('blouse', cloth, [(y, 7, dip) for y,dip in [(251,4),(259,3),(275,1),(297,0),
            (320,0),(340,0),(352,0),(378,0),(408,0),(431,0),(444,0)]], arc=61, n=33, mode='coat', follow=True)
    F._bvh = {}
    F.patch('fold',g.q([(505,254),(518,254),(518,439),(505,439)]),1.3, ('blouse',),
            c.flat(cream, *[R.line('F', [(cx+a,255),(cx+a,437)], '#89755e',
                    .85,alpha=.78) for a in (-5.8,5.8)]), 'coat', grid=6, both=False, line=.24)
    if not grey:
        F._bvh = {}
        for i,y in enumerate([266,302,338,377,415]):
            g.button('pearl%d'%i,cx,y,('fold',),r=3.5,t=1.9,col='#ecd6ae',dark='#775338',mode='coat')
    st = [((2,44,251),(5,48,258)),((10,40,247),(19,52,272)),((18,35,239),(29,50,274)),
          ((25,26,227),(39,37,259)),((29,10,220),(40,17,244)),((28,-8,217),(39,-9,236)),
          ((20,-23,216),(29,-32,231)),((0,-29,213),(0,-45,229))]
    F.roll('collar', [((cx+a,d,y),(cx+b,e,z)) for (a,d,y),(b,e,z) in st], c.flat(cream),
           n=55,t=3.3,fuzz=0,line=.42)
    # 将肩部的衬衫边缘收回针织衫内，保留翻领的厚度。
    for p in c.P.parts:
        if p.name == 'blouse':
            x,d,y = R.art(np.asarray(p.v))
            d -= 6*smoothstep(28,51,np.abs(x-cx))*smoothstep(289,247,y)
            p.v = R.P(np.stack([x,d,y],1))
    sleeves(g, colors, grey)
    dress(g, colors, grey)


def sleeves(g, colors, grey):
    c, F, R, X = g.c, g.F, g.R, g.X
    wool, dark, ink, cream, skirt, _ = colors
    shift = 6 if grey else 0
    st = [((597,258),(594,303),-9,23),((610,265),(594,326),-8,30),((620,281),(594,346),-8,34),
          ((631,312),(596,363),-8,37),((648,362),(599,390),-6,38),((659,378),(602,403),-6,36),
          ((663,391),(606,422),-4,36),((673,405),(615,436),0,36),((683,427),(630,454),6,36),
          ((697,452),(640,478),13,36),((698,468),(650,487),17,33),((694,476),(659,495),20,25)]
    sleeve = F.pic(wool,dark,parts=('sleeve',),tol=.14,no=(cream,skirt),edge=2.5)
    sleeve.layers.append(armseam(g,ink,y1=348))
    F.tube('sleeve',g.S([((a+shift,b),(u+shift,v),d,h) for (a,b),(u,v),d,h in st]),
           sleeve,'sleeve',n=32,rows=38,cap0=True,cap1=True)
    wrist = X(682+shift)
    cuff = axst([(682+shift+.46*t,501+t) for t in [-26,-24,-22,-4,0,1]],
                [17,22,22,21,21,16],[19,25,25,24,23,18],[17,18,19,24,25,26])
    F.tube('cuff',g.S(cuff),ribs(16,wool,lo=ink,w=.09),'arm',n=32,cap1=True)
    g.T.hand((wrist,25,500),(wrist+39,41,578),s=.91,curl=.14,thin=1.03,splay=1.32,
             sk='#ffdbbf' if grey else '#ffd3b5',dark='#dc9e80')

    # 掌心在袖口外逐渐向前转，手指在正面要能分开。
    for p in c.P.parts:
        if not p.name.startswith(('hand','finger','thumb')):
            continue
        x,d,y=R.art(np.asarray(p.v))
        side=np.sign(x-g.cx)
        u=np.abs(x-g.cx)-(wrist-g.cx)-(y-500)*.5
        v=d-25-(y-500)*.205
        t=.59*smoothstep(501,548,y)
        co,sn=np.cos(t),np.sin(t)
        x+=side*((co-1)*u-sn*v)
        d+=sn*u+(co-1)*v
        p.v=R.P(np.stack([x,d,y],1))
        nx,nd,nz=np.asarray(p.n).T
        p.n=np.stack([co*nx+side*sn*nd,co*nd-side*sn*nx,nz],1).astype(np.float32)


def dress(g, colors, grey):
    c,F,R,X,cx = g.c,g.F,g.R,g.X,g.cx
    wool,dark,ink,cream,skirt,shadow = colors
    # 腰上压一圈腰头，下摆比腰口多出八道放量，前面垂得更低。
    waist = 434 if grey else 431
    T = ([(432,86,78,60,2.2),(453,93,78,69,2.3),(495,100,81,72,2.3),
          (539,108,81,76,2.3),(600,116,85,79,2.2),(706,124,94,89,2.12),(822,130,104,101,2.1)]
         if grey else [(429,82,76,58,2.2),(451,90,77,62,2.3),(493,98,78,69,2.3),
          (528,105,79,77,2.3),(600,119,85,95,2.2),(710,132,94,110,2.12),(819,142,104,132,2.1)])
    a=np.linspace(0,2*np.pi,80,endpoint=False)
    def ring(y,off=0,dy=0):
        w,f,b,e=pch(T,y)[0]
        co,sn=sup(a,e)
        k=float(smoothstep(495,820,y))
        folds=(.5+.5*np.cos(8*a+.35))**2
        r=off+k*folds*(5 if grey else 8)
        drop=(30 if grey else 39)*np.abs(co)**1.1+3*folds-6*smoothstep(.54,.68,np.abs(sn))
        return np.stack([cx+(w+r)*sn,(np.where(co>0,f,b)+r)*co,y+dy+k*k*drop],1)
    F.add(R.loft('waist',[ring(waist+v,o) for v,o in [(2,-9),(0,2),(2,4),(16,4),(19,2),(18,-5)]],
                 c.flat(skirt),line=.4),'coat')
    mat=F.pic(skirt,shadow,parts=('skirt',),tol=.15,views='FB',no=(wool,dark,cream),edge=2)
    y1=T[-1][0]
    rr=[ring(y) for y in np.linspace(waist+8,y1,29)]+[ring(y1,-1,1),ring(y1,-4,-1),ring(y1,-6,-10)]
    F.add(R.loft('skirt',rr,mat,line=.5),'skirt')
    co,sn=sup(a[::3],2)
    org=X(551 if grey else 552)
    legs=[(772,27,31,-8),(814,25,30,-13),(851,22,27,-17),(879,19,25,-19),
          (900,17,24,-20),(917,17.5,24,-20),(934,16,22,-20),(944,15,20,-20)]
    leg=c.flat('#e7c0a4',R.band('y',700,873,'#be917d',soft=9),shade=.22)
    F.add(R.loft('stock',[np.stack([org+w*sn,d+h*co,y+0*sn],1) for y,w,h,d in legs],
                 leg,cap0=True,cap1=True,line=.48),'pants',both=True)
    school.loafer(g.T,(org,-20),17 if grey else 18,-55,78,yb=981,col='#805b46',dark='#563a2d',
                  sole='#483229',hi='#b88a6d',h=10,top=61,wide=1.04,vy=51,seam=not grey,dip=10,line='#38261d')


def finish(g):
    c=g.c
    limp(c.P.body)
    clean(c,'knit','hem','placket','blouse','fold','collar','sleeve','cuff','skirt','waist','stock','pocket')
    # 长裙中心的布同时受两侧腿牵引，避开裤腿权重在中线的突变。
    body = c.P.body
    base = body.weights
    def weights(V, mode):
        if mode != 'skirt':
            return base(V,mode)
        x,_,z=np.asarray(V).T
        return skirt_weights(x,z,body.z['hip'],body.L['kneeL'][2])
    body.weights=weights
    return g.done()


def skirt_weights(x, z, hip, knee):
    # 从腰头到脚踝由胯、大腿、小腿依次带动。两侧褶子在膝盖处过渡更缓。
    w = np.zeros((len(x), len(BONES)))
    side = smoothstep(-1, 1, x/(.024+.021*smoothstep(knee,hip,z)))
    drop = smoothstep(hip+.01, hip-.082, z)
    outer = smoothstep(.072,.132,np.abs(x))
    shin = smoothstep(-1,1,(knee-z)/(.057+.045*outer))*(.98-.32*outer)
    w[:, BONES.index('hips')] = 1-drop
    for s, f in [('L',side),('R',1-side)]:
        w[:, BONES.index('thigh'+s)] = f*drop*(1-shin)
        w[:, BONES.index('shin'+s)] = f*drop*shin
    return w
