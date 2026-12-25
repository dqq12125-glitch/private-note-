# Whisper。窄颏、浅紫长发、贴腰的四扣外套和高筒靴。
import os
import numpy as np
from kit import facehd
from kit.base import F32, rgb, smoothstep, catmull
from kit.cast import Cast
from kit.locks import Hair
from kit.figure import ell
from people.scientist import G, clean, revers, vshirt, armseam
from people.fit_champ import limp
from people.gale import turn_hands
from people.fit_champ import Tails
from kit.human import BONES

SKIN, TAN = '#ffeadb', '#e0afa2'
PLUM, DARK, INK = '#584153', '#382839', '#271c2c'
LILAC, LOW, HAIR = '#cbaecb', '#786083', '#dbcce8'
SILVER, PANT, BOOT = '#bbb1b2', '#343237', '#383138'


def head(g):
    c,R,F,cx = g.c,g.R,g.F,g.cx
    # 在内存里扣掉眉上碎发，保留侧脸的鼻尖、嘴唇和尖下巴。
    load = facehd._load
    def profile(path):
        if os.path.basename(path) == 'whisper.png':
            a = load(path)
            # 浅肤色的蓝通道超出默认筛选范围，只在量轮廓时压低。
            a[...,1] *= .94
            a[...,2] *= .85
            return a
        if os.path.basename(path) != 'whisper_s.png':
            return load(path)
        a = load(os.path.join(facehd.DIR,'whisper_h_s.png'))
        y,x = np.ogrid[:1160,:2048]
        edge = np.interp(y,[0,565,801,964,1050,1160],[1285,1570,1684,1718,1713,1698])
        a[:1160][x>edge] = 1
        a[:1160][(x<=edge)&(x>edge-90),:3] = rgb(SKIN)
        return a
    facehd._load = profile
    try:
        c.face_hd(eyes=((749,1263),(1297,1263)),chin=1896,dx=26.6,s_eye=1113,s_chin=1722,gain=1)
    finally:
        facehd._load = load
    # 沿原图的脸缘量取，不让浅色的眼白并入背景。
    fh = c.fh
    fh.A[...,1] /= .94
    fh.A[...,2] /= .85
    y,x = np.ogrid[:fh.A.shape[0],:fh.A.shape[1]]
    width = np.interp(y*2,[900,1170,1263,1420,1500,1560,1640,1720,1800,1860,1896],
                      [466,516,506,456,426,402,361,288,182,83,0])/2
    fh.m = (np.abs(x-fh.cu)<width)&(y<fh.vc)&(y>365)
    fh.W = {i:float(w[0]) for i,w in enumerate(width) if i<fh.vc}
    fh.col = np.median(fh.A[fh.m],0)
    c._rows = facehd.rows(c,fh,c._dtip)
    c._face = facehd.paint(c,fh)
    c.ear_pts = [(.9*x,.9*y) for x,y in [(569,518),(545,507),(515,528),(504,563),
                 (506,604),(524,640),(561,669),(571,635),(568,577)]]
    c.egg(crown=54,hw=58,f=65,b=61,mid=120)
    # 按紫色分量分出浅发，取完发色再恢复亮度。
    def purple(path):
        a = load(path)
        if '_h' in os.path.basename(path):
            r,b = a[...,0],a[...,2]
            k = smoothstep(.005,.033,b-r)*smoothstep(.985,.91,a[...,1])
            a[...,:3] *= (1-.42*k)[...,None]
        return a
    facehd._load = purple
    try:
        c.hair_hd((490,87),fit=False,nape=214,flow=201)
    finally:
        facehd._load = load
    for a in c.hh.f.values():
        a[:] = np.clip(a/.58,0,1)*.68+rgb('#bda6d4')*.32
    W = [(44,11,23,6),(46,24,41,22),(54,39,58,40),(66,51,76,53),
         (84,62,85,62),(107,69,89,67),(128,72,88,69),(148,73,79,73),
         (180,79,71,80),(210,86,57,94),(235,95,49,110)]
    h = Hair(c,W,light=HAIR,dark=LOW,ink='#45324f')
    # 刘海三大绺从偏右的分缝往左扫，右边一绺往右：高清正面图上的 (u, v)，尖可以扫到自己凹口的左边。先把 comb 会转的那一点扣掉
    def at(u,v):
        x,y = (u-500)*.2, 24+v*.2
        a = np.degrees(np.arcsin(x/np.interp(y,*zip(*[(q[0],q[1]) for q in W]))))
        k = .56*float(smoothstep(122,58,y)*smoothstep(108,46,abs(a)))
        return float((a-12*k)/(1-k)), y
    front = [(-50,128),(*at(284,552),-1),at(424,398),(*at(404,563),-1),at(524,452),
             (*at(486,567),-1),at(597,338),(*at(727,570),-1),(50,129)]
    side = [(57,141),(66,150),(76,147),(86,146),(95,157),(106,185),
            (118,206),(132,211),(145,216),(162,219),(180,218)]
    E = [('t' if o else 'v','A',a,y,*o) for a,y,*o in front+side+[(-a,y) for a,y in side[-2::-1]]]
    c.head(shadow=h.shadow(E,2,3)); h.brow(50)
    c.ears(cy=155,k=.87,fwd=11)
    # 发绺都从偏右的分缝（12 度）散开，往两边斜着梳下来。
    ring = h.ring
    def comb(y,a,T=None,off=0.):
        u = (a+180)%360-180
        angle = a+(12-u)*.56*smoothstep(122,58,y)*smoothstep(108,46,np.abs(u))
        return ring(y,angle,T,off)
    h.ring = comb
    # 头顶和刘海自己画，不贴原画（h.satin）。线照原画描：从凹口往头顶收，两边各一道大弧
    ln = [(2.1,.85,[(283,548),(288,430),(318,320),(372,240),(440,193),(484,181)]),
          (2.1,.85,[(720,520),(716,410),(692,305),(650,232),(606,197),(572,188)]),
          (1.7,.85,[(597,338),(594,290),(583,248)]),
          (1.6,.8,[(424,398),(431,350),(446,295),(464,258)]),
          (1.6,.8,[(524,452),(543,400),(554,345),(563,285)]),
          (1.6,.55,[(186,440),(208,335),(248,252),(304,205)]),
          (1.6,.55,[(814,440),(792,335),(752,252),(698,205)]),
          (1.1,.5,[(322,508),(362,440),(398,372)]),
          (1.1,.5,[(436,520),(478,452),(500,380)]),
          (1.1,.5,[(690,500),(668,430),(634,350)]),
          (1.3,.6,[(500,160),(526,136),(560,126)])]
    h.mass(E,crown=(0,8),rows=24,low=6,t=5,wall=(125,c.flat('#9683aa')),line=.4,skin=h.satin(HAIR,LOW,ink='#6d5a83',lines=ln),
           clear=(('face',),1.8),lining=(20,c.flat('#8d79a3')))
    # 两边和后脑勺的下沿压在鬓角、长发上，不勾边
    m = h.p
    x,d,y = R.art(np.asarray(m.v))
    m.line = .4*(1-smoothstep(42,56,np.abs(h.ang(x,d,y)))*smoothstep(112,128,y))
    # 每束长发用椭圆截面。前两绺越过翻领，后发沿背部延伸。
    def curl(name, points, mode='head', dark=LOW, light=HAIR, n=19, sec=9, both=True):
        pts = np.array(points, float)
        curve = catmull(pts, n)
        a = np.arange(sec)*2*np.pi/sec
        rings = []
        for i, (x, d, y, w, t) in enumerate(curve):
            v = curve[min(i+1, n-1), :3]-curve[max(i-1, 0), :3]
            u = np.cross([0, 1, 0], v)
            u /= max(np.linalg.norm(u), .001)
            b = np.cross(v, u)
            b /= max(np.linalg.norm(b), .001)
            rings.append([cx+x, d, y]+np.outer(np.sin(a)*w, u)+np.outer(np.cos(a)*t, b))
        def tint(ctx, cur):
            u, v = ctx.uv.T
            x, d, y = R.art(ctx.pos)
            k = .02+.48*smoothstep(85, 420, y)+.24*np.sin(2*np.pi*v+.3)**2
            k += .34*np.exp(-((v-.39)/.022)**2)+.21*np.exp(-((v-.06)/.021)**2)
            k += .17*np.sin(8*np.pi*v+u*3)**6
            k += .15*smoothstep(.58, .92, u)
            glint = .34*np.exp(-((y-93-3*np.cos(v*39))/5)**2)+.042*np.cos(v*24+u*4)
            if name in ('temple','fringe'):
                glint *= .55
            else:
                k *= .7*smoothstep(145,300,y)
                strand = np.sin((x-cx)*.31+v*4)
                glint = glint*smoothstep(174,250,y)
                glint += .105*np.exp(-((y-286-11*strand)/9)**2)*smoothstep(.25,.88,strand)
                glint += .05*np.exp(-((y-267-6*strand)/16)**2)
            return np.clip(cur+(rgb(dark)-cur)*k[:, None]+glint[:, None], 0, 1).astype(F32)
        p = R.loft(name, rings, c.flat(light, tint, shade=.10), cap0=True, cap1=True, line=.41, dense=1.2)
        p.ink = rgb('#563d65')
        p.line = p.line*smoothstep(.08,.35,np.asarray(p.uv)[:,0])
        F.add(p, mode, both=both)

    curl('temple',[(34,24,83,4,4),(45,35,112,9,7),(52,43,133,11,9),(55,46,165,11,10),
         (52,45,201,10,9),(45,56,231,9,8),(39,64,257,6,6),(45,68,281,.3,.5)],'neck',n=28)
    curl('mantle',[(0,-27,105,41,20),(0,-36,165,67,31),(0,-61,211,79,27),
         (0,-91,275,103,34),(0,-102,335,119,38),(0,-104,385,114,33),
         (0,-89,416,73,18),(0,-89,426,34,7),(0,-90,429,1,1)],'neck',n=30,sec=22,both=False)
    curl('middle',[(0,-41,131,34,15),(1,-60,184,43,14),(0,-98,245,58,18),
         (0,-127,307,60,19),(2,-133,353,50,18),(-2,-115,406,31,16),
         (1,-99,442,13,10),(16,-97,458,.5,.5)],'neck',n=27,sec=14,both=False)
    curl('wave',[(35,-44,143,22,14),(48,-54,207,31,20),(63,-100,275,40,28),
         (73,-117,332,40,26),(69,-109,375,35,25),(60,-94,409,16,16),
         (59,-101,444,.6,.6)],'neck',n=32,sec=13)
    curl('outer',[(50,-8,122,7,8),(64,-29,181,15,18),(74,-54,225,17,19),
         (96,-76,272,19,20),(113,-97,321,20,26),(119,-100,366,14,20),
         (104,-85,402,9,13),(84,-76,426,.6,.5)],'neck',n=30)
    curl('strand',[(59,-21,167,4,4),(83,-51,220,7,9),(111,-101,275,7,10),
         (142,-134,330,6,7),(151,-136,375,3,5),(143,-131,402,.4,.5)],'neck',n=26)


def coat(g):
    c,F,R,T,cx,X = g.c,g.F,g.R,g.T,g.cx,g.X
    body = [(211,31,26,37,2),(222,45,33,44,2),(232,67,39,50,2.1),
            (244,89,47,53,2.15),(255,91,53,57,2.2),(277,80,64,59,2.2),
            (308,77,75,60,2.2),(331,78,75,59,2.25),(357,74,65,56,2.25),
            (397,67,54,54,2.3),(413,68,54,55,2.3),(440,78,58,63,2.3),
            (478,92,66,74,2.3),(530,107,77,84,2.25),(610,131,88,97,2.2),
            (690,152,102,108,2.15),(756,165,117,118,2.1)]
    g.top(body)
    rings = [ell(cx,d,y,w,r,28) for y,w,d,r in [(169,18,3,23),(209,19,2,22),
             (226,20,1,25),(239,27,0,31),(254,39,0,39),(279,43,0,49),(309,40,0,52)]]
    F.add(R.loft('neck',rings,c.flat(SKIN,R.band('y',100,225,TAN,soft=6),
          R.line('F',g.q([(516,250),(531,246),(543,246)]),'#c39590',1,both=True)),line=.36),'neck')
    gap = [(210,20),(240,29),(268,31),(360,31),(414,34),(465,44),(522,54),
           (630,73),(712,85),(815,94)]
    def tilt(d,y):
        return smoothstep(560,756,y)*np.interp(d,[-120,-70,0,60,95,117],[-8,-11,1,36,59,63])
    tails = Tails(g,body,gap,[(211,0),(559,0),(605,1),(745,9)],tilt,th=4,n=34)
    masks = g.both([(531,195),(613,215),(615,490),(543,533)])
    masks += [('B',[(365,223),(666,223),(656,431),(369,441)])]
    cloth = F.pic(PLUM,DARK,parts=('coat',),no=(HAIR,PANT,LILAC),tol=.12,mask=masks,edge=2)
    # 沿前襟到下摆的双线，跟着衣角转弯。
    def stitching(ctx,cur):
        x,d,y = R.art(ctx.pos)
        h = 746+tilt(d,756)
        k = smoothstep(1.7,.5,np.abs(y-h))[:,None]
        return cur+(rgb(INK)-cur)*k*.8
    cloth.layers += [stitching,R.line('F',[(cx+x+8,y) for y,x in gap],INK,1.3,both=True,taper=.02),
                     R.line('B',[(cx,305),(cx,588)],INK,1.3),
                     R.line('F',g.q([(574,310),(568,403),(588,484),(621,630),(645,791)]),DARK,1.3,both=True)]
    tails.build('coat',cloth,np.linspace(211,756,53),'#392b42',inner=24)
    # 领口和内衫用两条相同的曲线，窄边沿 V 字形转折。
    inner = F.pic(LILAC,'#987a9b',views='F',no=(PLUM,SKIN),tol=.15,edge=2)
    V = [(0,293),(3,284),(9,266),(17,264),(29,257),(43,249)]
    vshirt(g,[(230,4),(280,8),(337,8),(404,7),(451,10)],V,450,inner,half=44)
    F._bvh = {}
    F.patch('binding',g.q([(512,293),(520,265),(535,260),(547,254),(548,260),(539,264),
            (525,269),(515,294)]),1.6,('shirt',),c.flat('#d5b9d3',R.band('u',.15,.28,'#ab91b2')),'coat',grid=4,rnd=1,line=.27)
    revers(g,[[(541,43,252),(543,45,244),(545,46,241),(559,44,242),(579,33,248)],
             [(544,31,240),(545,31,223),(546,31,218),(557,27,225),(568,22,240)],
             [(545,9,227),(545,10,209),(546,9,206),(555,2,216),(565,-6,233)],
             [(539,-18,221),(541,-21,205),(542,-23,201),(548,-29,213),(555,-37,230)],
             [(528,-29,220),(529,-33,203),(531,-37,197),(535,-45,215),(541,-49,233)],
             [(511.5,-34,220),(511.5,-36,205),(511.5,-40,196),(511.5,-48,213),(511.5,-52,232)]],
             PLUM,DARK,ink=INK,n=40)
    def patch(name,poly,t,col,grid=6):
        F._bvh = {}
        m = c.flat(col,R.line('F',g.q(poly+[poly[0]]),INK,1.75,both=True,smooth=False))
        F.patch(name,g.q(poly),t,('coat',),m,'coat',grid=grid,rnd=1.4,bev=1)
    patch('lapel',[(543,249),(562,255),(580,271),(543,339),(543,306)],3,'#674e62')
    patch('welt',[(581,454),(597,460),(605,480),(585,470)],2,PLUM)
    # 襟边两排菱形皮袢，金属短舌伸出衣边。左列是开口环。
    for j,(y,x) in enumerate([(364,31),(415,34),(466,44),(517,53)]):
        u = cx+x
        F._bvh = {}
        patch('anchor%d'%j,[(u+3,y-5),(u+12,y-8),(u+19,y),(u+12,y+8),(u+3,y+5)],2.6,'#816575',4)
        F._bvh = {}
        p,n = g.seat('clasp',u+9,y,('anchor%d'%j,),1.6)
        T.blob('rivet',p,(3,2,3),c.flat(SILVER),'coat',n=9,both=True)
        F.strip('hook',[(u-5,p[1]+5,y+1),(u+2,p[1]+4,y),(u+10,p[1],y)],
                7.5,4,c.flat(SILVER,R.band('u',.16,.26,'#847881')),'coat',both=False,n=7,line=.29)
        T.frame('loop',(2*cx-u-4,p[1]+3,y), (1,.32,.06),(0,0,-1),9,4.2,1.5,
                SILVER,'coat',bar=False)
    old = c.T
    g.top([(411,65,48,50,2.25),(451,70,52,55,2.3),(475,74,54,57,2.3)])
    T.girdle('belt',c.flat('#312a30'),lambda x,d:x*0+444,12,t=3,mode='coat')
    T.frame('buckle',(cx,57,444),(1,0,0),(0,0,-1),15.5,12,2.1,SILVER,'coat',bar=False)
    F.strip('pin',[(cx-16,58,444),(cx-12,59,444),(cx-6,59,444)],3,2,
            c.flat(SILVER),'coat',n=7,both=False)
    c.T = old


def arms(g):
    c,F,R,X = g.c,g.F,g.R,g.X
    st = [((590,249),(576,280),-7,21),((600,247),(578,306),-8,29),
          ((609,265),(579,326),-9,32),((615,294),(583,350),-10,33),
          ((620,311),(586,359),-10,34),((621,325),(588,367),-10,32),
          ((634,372),(598,396),-10,30),((640,385),(599,406),-9,30),
          ((644,401),(605,422),-7,31),((660,439),(620,459),0,29),
          ((671,466),(633,483),7,26),((679,489),(641,506),12,23)]
    m = F.pic(PLUM,DARK,tol=.15,parts=('sleeve',),no=(SKIN,HAIR))
    m.layers.append(armseam(g,INK,y1=324))
    F.tube('sleeve',g.S(st),m,'sleeve',rows=34,n=30,cap0=True,cap1=True)
    # 翻口沿前臂倾斜，外侧各有一枚小钉。
    cuff = [((669+o+.4*t,451+t-o*.46),(626-o+.4*t,474+t+o*.46),5+t*.24,29+o)
            for t,o in [(0,-3),(0,2),(2,3),(5,3),(6,2),(32,2),(36,2),(37,-5)]]
    F.tube('cuff',g.S(cuff),c.flat('#71556d',R.band('u',.19,.22,INK),
           R.band('u',.24,.98,'#5b455d')),'arm',n=30,cap1=True,line=.43)
    F._bvh = {}
    g.button('rivet',X(673),472,('cuff',),r=3,t=2,col=SILVER,dark=DARK,both=True,mode='arm')
    g.T.hand((X(658),12,494),(X(695),26,572),s=.87,curl=.08,thin=.78,splay=1.84,sk=SKIN,dark=TAN)
    turn_hands(g,658,494,12,.47,.18,.76)


def legs(g):
    c,F,R,X = g.c,g.F,g.R,g.X
    hips = [(435,66,46,47,2.3),(456,70,50,52,2.3),(482,75,53,57,2.3),
            (507,78,52,57,2.3),(532,79,49,54,2.3)]
    leg = [(546,553,38,0,48),(565,553,37,0,46),(607,553,36,0,44),
           (650,553,32,-1,41),(687,551,29,-2,38),(702,551,30,-3,39),
           (714,551,28,-5,36),(726,551,30,-7,38),(743,551,29,-9,37),
           (754,551,28,-10,36),(765,551,29,-11,36),(777,551,26,-12,32),(783,551,23,-12,30)]
    F.pants(F.pic(PANT,'#242228',parts=('pelvis','leg'),tol=.125,no=(PLUM,BOOT)),
            hips,[(y,X(x),w,d,r,r) for y,x,w,d,r in leg],535)
    leather = F.pic(BOOT,'#211d25',parts=('boot',),side=F.boot_side(),sdir=F.boot_dir,tol=.13)
    F.boot(leather,c.flat('#251e26'),(X(548),-18,-18),4,
           [(767,-49),(810,-49),(864,-46),(889,-43),(901,-47),(910,-44),(938,-49),(967,-47)],
           [(19,767),(17,819),(11,871),(8,895),(12,903),(11,911),(19,922),(35,936),
            (59,943),(69,949),(73,958),(74,968)],
           [(-53,0,0),(-49,11,0),(-39,19,0),(-16,20,0),(8,19,0),(32,25,0),
            (52,26,1),(69,18,1),(74,9,0),(75,0,0)],
           [(-54,959,977),(-47,959,979),(-20,960,979),(-17,962,967),(1,964,971),
            (20,966,980),(44,966,981),(62,965,980),(75,964,977)],(22,2.2),
           [966,959,953,947,944,941,937,932,928,920,911,905,900,895,889,881,864,837,810,783,767],n=34)
    # 靴筒从膝下往脚踝收窄。
    for p in c.P.parts:
        if p.name.startswith('boot') and 'sole' not in p.name:
            x,d,y = R.art(np.asarray(p.v))
            s = np.sign(x-g.cx)
            k = smoothstep(892,790,y)
            x += (x-g.cx-s*36.5)*(.36*k-.11+.11*smoothstep(915,946,y))+s*3*k
            p.v = R.P(np.stack([x,d,y],1))
    # 鞋头弧线抬到鞋底上，正面看两角略微向内收。
    for p in c.P.parts:
        if p.name.startswith('boot_sole'):
            x,d,y = R.art(np.asarray(p.v))
            u = x-g.cx-np.sign(x-g.cx)*38
            x -= .07*u
            y += 2.2*(1-(u/26)**2)
            p.v = R.P(np.stack([x,d,y],1))
    a = np.arange(32)*np.pi/16
    def ring(y,w,r):
        return np.stack([X(551)+w*np.sin(a),-13+r*np.cos(a),y+4*np.cos(a)],1)
    F.add(R.loft('boot_turn',[ring(*p) for p in [(760,25,32),(760,31,41),(763,32,42),
          (791,32,42),(798,31,41),(800,29,37),(797,24,32)]],
          c.flat('#453940',R.band('u',.82,1,INK),
                 R.band('u',.11,.17,'#312730'),R.band('u',.72,.79,'#33272e')),line=.46),'foot',both=True)


def build():
    c = Cast('whisper',tex=int(os.environ.get('ECHO_TEX',2048)),side=511)
    c.skin(SKIN,TAN)
    c.body(chin=209,eye=147,hw=46,hd=14,sh=(594,-8,266),el=(620,-9,396),
           wr=(658,12,494),tip=(695,26,572),hip=(551,521),knee=(551,-3,705),
           ankle=(548,-18,902),waist=442,crotch=535,nb=232,rarm=23,rleg=35,gait=.69)
    g = G(c)
    head(g)
    legs(g)
    coat(g)
    arms(g)
    limp(c.P.body)
    # 长发在颈后约一掌的范围内逐渐过渡到胸骨，点头时不会折出棱角。
    B = c.P.body
    weights = B.weights
    for p in c.P.parts:
        if p.name.startswith(('mantle','wave','middle','temple','outer','strand','hair_top')):
            p.wmode = 'longhair'
        if p.name in ('coat','coat_r'):
            # 里衬和外层贴得很近。禁用这两片的外扩描边，保留烘焙的下摆线。
            p.line = 0.
            p.wmode = 'tailL' if p.name=='coat' else 'tailR'
    def follow(v,mode):
        if mode in ('tailL','tailR'):
            # 开衩两侧分别跟随对应的大腿和小腿，避免两腿分开时把后摆扭在一起。
            w = weights(v,'coat')
            x,back,z = np.asarray(v).T
            k = B.L['kneeL'][2]
            t = smoothstep(.001,.072,back)*smoothstep(.45,.366,z)
            shin = smoothstep(k+.077,k-.092,z)*.9
            w *= 1-t[:,None]
            w[:,BONES.index('thigh'+mode[-1])] += t*(1-shin)
            w[:,BONES.index('shin'+mode[-1])] += t*shin
            return w
        if mode != 'longhair':
            return weights(v,mode)
        t = smoothstep(143,283,c.R.art(np.asarray(v))[2])[:,None]
        return (1-t)*weights(v,'head')+t*weights(v,'chest')
    B.weights = follow
    clean(c,'coat','shirt','lapel','collar','leg','pelvis','hair','sleeve','boot','neck',
          'mantle','middle','wave','outer','strand','temple','fringe')
    return g.done()
