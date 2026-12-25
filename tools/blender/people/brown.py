# Brown 先生。贴头的短卷发、宽鼻翼、白翻领的短袖衫和帆布鞋。
import os
import numpy as np
from kit import facehd
from kit.base import rgb, F32, smoothstep
from kit.cast import Cast
from kit.locks import Hair
from people.scientist import G, armseam, clean

SK, SH = '#b77e5f', '#8c503c'
BLUE, NAVY, INK = '#5576a2', '#38527a', '#202c42'
WHITE, JEAN, DENIM = '#faf8f4', '#485465', '#2e3948'


def head(g):
    c, R = g.c, g.R
    load = facehd._load
    # 工具箱的肤色阈值取不到这张脸。用正脸实测的轮廓给它量宽，
    # 五官、眼窝和嘴角仍取原图原色，鼻尖高度取自侧面。
    def portrait(path):
        if path.endswith('brown_s.png'):
            return load(os.path.join(facehd.DIR, 'brown_h_s.png'))
        a = load(path)
        if not path.endswith('brown.png'):
            return a
        nonlocal original
        original = facehd.down(a[..., :3], 2)
        y, x = np.ogrid[:2048, :2048]
        w = np.interp(y / 4.096, [0,110,155,211,263,294,337,368,393,414,430,450,465,471],
                      [0,88,110,116,122,120,116,111,103,91,75,51,30,0])
        a[:] = 1
        a[np.abs(x-1023) < 4.096*w, :3] = rgb('#ffdab7')
        return a

    original = None
    facehd._load = portrait
    try:
        c.face_hd(eyes=((770,1161),(1281,1160)), chin=1930, dx=25.2, s_eye=1128, s_chin=1820)
    finally:
        facehd._load = load
    c.fh.A = original
    c.fh.col = np.median(original[625:677,636:693], (0,1))
    # 两颊转侧时正脸的耳轮会拉成长纹，沿脸缘向内晕开。
    y,x = np.ogrid[:1024,:1024]
    edge = np.interp(y,[450,555,635,734,808,860,919,962],[233,245,240,229,208,166,102,40])
    fade = smoothstep(68,19,edge-abs(x-512))*smoothstep(535,635,y)
    c.fh.A = original+(c.fh.col-original)*fade[...,None]
    c._face = facehd.paint(c,c.fh)
    c._rows = [(y,w,f-3*smoothstep(164,212,y),b,sq+.06,bump,sg*1.79) for y,w,f,b,sq,bump,sg in c._rows]
    c.ear_pts = [(u*.9,v*.9) for u,v in [(425,486),(391,496),(366,531),(356,571),
                 (367,613),(404,661),(439,690),(471,685),(486,652),(491,591),(467,527)]]
    c.egg(crown=48, hw=57, f=64, b=66, mid=107)
    c.head()
    c.ears(cy=151,k=.94,fwd=2)
    # 发际线两角略方，后脑向下渐收。发根的暗部在耳后绕到颈窝。
    W = [(45,9,10,16),(48,24,28,36),(55,38,42,49),(65,49,55,60),
         (78,56,64,66),(96,60,68,69),(110,61,68,69),(123,60,67,67),
         (135,58,65,62),(147,53,61,55),(158,46,54,46),(169,42,47,41),(179,37,39,36)]
    H = Hair(c,W,light='#493831',dark='#332623',ink='#211919')
    H.tuck(133,176,amt=10)
    # 后颈用略收窄的椭圆连接下颌和发根。
    a = np.linspace(0,2*np.pi,36,endpoint=False)
    rr = [np.stack([c.cx+w*np.sin(a),d+r*np.cos(a),0*a+y],1) for y,w,d,r in
          [(127,47,-4,50),(145,46,-3,45),(158,42,-3,40),(175,36,-2,34),(189,30,-4,31),(204,29,-6,30)]]
    g.F.add(R.loft('nape',rr,c.flat(SK,R.band('y',141,185,SH,soft=10)),line=.25),'head')
    # 耳后两侧到脖子的折角留在头发里面。
    edge = [(0,79),(8,78),(16,77),(23,78),(31,78),(38,79),(44,82),(48,87),
            (49,97),(50,107),(57,112),(63,122),(69,139),(73,134),(82,125),
            (92,124),(103,129),(111,143),(120,159),(132,169),(144,177),(154,173),
            (166,172),(180,172)]
    E = [('v','A',a,y) for a,y in edge]
    def curls(lip):
        def tint(ctx,cur):
            x,d,y = R.art(ctx.pos)
            x = x - c.cx
            a = np.arctan2(x,d)
            v = np.cos(a*34+y*.55)+np.sin(a*51-y*.4)+np.cos(x*1.28+d*.17)
            k = smoothstep(121,126,y-5*np.cos(a)+v*1.4)
            hi = smoothstep(69,51,y+.18*x+v)*.32
            out = cur+(rgb('#302322')-cur)*k[:,None]+.002*v[:,None]
            return (out+(rgb('#917366')-out)*hi[:,None]).astype(F32)
        return c.flat('#48362e',tint,shade=.16)
    H.mass(E+[(t,v,-a,y) for t,v,a,y in E[-2:0:-1]],crown=(0,-3),
           rows=19,low=3,bulge=.8,t=5,skin=curls)
    x,d,y = R.art(np.asarray(H.p.v))
    r = np.sin(x*.63+y*.31)*np.cos(d*.7-y*.17)*.85
    H.p.v = R.P(np.stack([x+(x-c.cx)*r/60,d+d*r/68,y-r],1))


def polo(g):
    c,F,R = g.c,g.F,g.R
    T = [(219,39,38,46,2),(226,58,43,53,2),(238,89,48,62,2.1),
         (250,108,52,68,2.2),(268,111,56,72,2.25),(291,103,60,75,2.28),
         (324,96,65,73,2.3),(353,90,66,69,2.28),(391,85,67,61,2.25),
         (418,84,68,60,2.3),(440,89,71,67,2.3),(449,90,72,68,2.32),
         (459,85,69,64,2.34),(465,78,60,60,2.35),(477,78,58,60,2.4),(488,81,59,62,2.4)]
    g.top(T)
    c.neck(r=30,up=44,chest=42,to=280)
    mask = [('F',g.q([(439,200),(580,200),(580,267),(532,269),(531,322),(486,322),(485,271),(439,271)])),
            ('B',g.q([(435,184),(585,184),(586,237),(435,237)]))]
    m = F.pic(BLUE,NAVY,parts=('polo',),views='FB',mask=mask,no=(SK,WHITE,JEAN),tol=.15,edge=2.4)
    tilt = lambda d,y: smoothstep(300,219,y)*(.48*d+7+12*smoothstep(26,38,d))+smoothstep(433,467,y)*d*.078
    F.coat('polo',T,m,219,464,n=70,rows=48,tilt=tilt)
    # 沿颈后一整圈翻到前胸，领座与两片尖领共用同一条折线。
    top = [(16,33,241),(20,31,235),(25,27,228),(30,19,219),(33,10,213),
           (34,0,208),(33,-12,204),(31,-22,201),(25,-33,197),(16,-40,195),(0,-43,194)]
    low = [(23,42,243),(29,42,248),(37,43,257),(45,43,263),(47,36,249),
           (49,22,233),(51,5,226),(51,-12,222),(44,-34,219),(29,-47,215),(0,-53,213)]
    def around(P):
        q = np.array(P+[(-x,d,y) for x,d,y in P[-2::-1]],float)
        q[:,0] += c.cx
        return q
    u,v = around(top),around(low)
    normal = np.stack([u[:,0]-c.cx,u[:,1]+7,0*u[:,2]],1)
    normal /= np.linalg.norm(normal,axis=1,keepdims=True)
    rr = []
    for t,o in [(0,-8),(0,-2),(0,0),(.12,.8),(.4,1.3),(.7,1.2),(.95,.6),(1,0),
                (1,-2),(.96,-4),(.73,-5),(.35,-6),(0,-8)]:
        rr.append(u+(v-u)*t+normal*o)
    collar = c.flat(WHITE,R.line('F',g.q([(535,243),(541,248),(557,264)]),
                                '#79787c',.8,both=True,smooth=False),shade=.22)
    F.add(R.loft('collar',rr,collar,closed=False,line=.52,dense=2),'chest')
    pl = [(486,236),(495,236),(512,256),(528,236),(537,236),
          (519,276),(519,311),(504,311),(504,276)]
    def depth(x,y):
        return np.interp(y,[236,242,251,260,270,280,292,311],[33,35,37,41,47,53,62.5,65])
    mat = c.flat('#f5f4f4',R.line('F',g.q(pl+pl[:1]),'#56545b',1.25,smooth=False))
    c.pillow('placket',g.q(pl),depth,2.1,mat,rnd=2,grid=3.6,mode='chest',line=.46,dense=2)
    F._bvh = {}
    for j,(x,y) in enumerate([(499.5,254),(512,279),(512,298)]):
        g.button('pearl'+str(j),g.X(x),y,('placket','polo'),r=3.45,t=2.3,col=WHITE,dark='#686878')
    belt(g)


def belt(g):
    c,F,R,T = g.c,g.F,g.R,g.T
    m = c.flat('#76513e',R.band('y',0,468,'#422e27',soft=.9),R.band('y',485,499,'#422e27',soft=1))
    T.girdle('belt',m,lambda x,d:474+.085*d,9.6,t=4.4,n=64)
    T.frame('buckle',(c.cx,65,480),(1,0,0),(0,0,-1),15.6,10,1.9,'#c4b8ac','hips',bar=False)
    F.strip('tongue',[(c.cx-17,65,480),(c.cx-8,66,480),(c.cx-5,65,480)],2.5,2.6,
            c.flat('#d1c4b7'),'hips',n=6,both=False)
    for j,(ang,x) in enumerate([(0,50),(180,0),(180,73)]):
        F._bvh = {}
        y = 474 + (4 if not ang else -4)
        F.patch('keeper'+str(j),g.q([(508+x,y-12),(515+x,y-12),(515+x,y+13),(508+x,y+13)]),
                2.5,('belt','polo','pelvis'),c.flat(JEAN),'hips',ang=ang,both=x!=0,grid=4)
    F._bvh = {}
    F.patch('loop',g.q([(528,468),(534,468),(534,489),(528,489)]),
            2.2,('belt','polo','pelvis'),c.flat('#644333'),'hips',both=False,rnd=1.1,grid=4)
    for j,x in enumerate([-27,32]):
        p,n = g.seat('hole',g.cx+x,479,('belt',),.4)
        T.blob('eye'+str(j),p,(1.5,1.1,1.6),c.flat('#34231c'),'hips',n=8)


def arms(g):
    c,F,R = g.c,g.F,g.R
    st = [((605,245),(603,298),-9,21),((620,250),(604,319),-11,33),
          ((629,263),(605,333),-12,39),((638,288),(607,348),-13,40),
          ((649,311),(609,358),-14,39),((659,333),(612,367),-14,37),((660,340),(614,368),-13,35)]
    m = F.pic(BLUE,NAVY,parts=('sleeve',),tol=.15,no=(SK,WHITE),views='FB')
    m.layers.append(armseam(g,INK,y1=337))
    F.tube('sleeve',g.S(st),m,'sleeve',n=35,rows=27,cap0=True,cap1=True)
    cuff = [((657+t*.42+o,330+t),(605+t*.42-o,356+t),-14,37+o)
            for t,o in [(-1,-3),(0,1),(1,1.6),(12,1.6),(14,1),(14,-5)]]
    F.tube('hem',g.S(cuff),c.flat('#4d6e9a',R.band('u',.14,.26,INK,soft=.015)),'arm',n=34,cap1=True)
    st = [((652,332),(605,355),-14,29),((659,350),(615,371),-13,29),
          ((667,372),(626,389),-11,27),((679,391),(635,410),-8,28),
          ((688,407),(642,429),-4,28),((698,432),(656,449),2,25),
          ((708,459),(676,476),9,21),((720,484),(692,498),16,17),
          ((726,496),(695,509),19,15),((728,506),(699,514),20,13)]
    m = c.flat(SK,R.band('y',0,367,SH,soft=5),
               R.area('F',g.q([(658,384),(662,391),(661,401),(656,396)]),SH,both=True),
               R.area('B',g.q([(666,381),(659,399),(665,395)]),SH,both=True))
    F.tube('arm',g.S(st),m,'arm',n=30,rows=32,cap0=True)
    g.T.hand((g.X(709),18,497),(g.X(744),27,572),s=.99,curl=.21,splay=2.1,thin=.98,
             sk=SK,dark=SH,nail='#ca9179')
    for part in c.P.parts:
        if part.name.startswith(('arm','hand')):
            y = R.art(np.asarray(part.v))[2]
            part.line *= smoothstep(497,480,y) if part.name.startswith('arm') else smoothstep(500,512,y)
        if not part.name.startswith(('hand','finger','thumb')):
            continue
        x,d,y = R.art(np.asarray(part.v))
        sign = np.sign(x-c.cx)
        u,v = abs(x-c.cx)-197.5-(y-497)*.47,d-18-(y-497)*.12
        a = .6*smoothstep(497,544,y)
        cs,sn = np.cos(a),np.sin(a)
        x += sign*((cs-1)*u-sn*v)
        d += sn*u+(cs-1)*v
        part.v = R.P(np.stack([x,d,y],1))
        nx,nd,nz = np.asarray(part.n).T
        part.n = np.stack([cs*nx+sign*sn*nd,cs*nd-sign*sn*nx,nz],1).astype(F32)


def jeans(g):
    c,F,R,X = g.c,g.F,g.R,g.X
    pelvis = [(461,77,56,57,2.35),(480,81,58,61,2.4),(506,88,60,68,2.4),
              (530,93,61,70,2.4),(554,95,58,69,2.4),(565,96,56,64,2.4)]
    leg = [(582,562,47,0,58),(609,566,45,0,56),(644,570,41,1,53),
           (688,575,36,1,46),(712,577,37,0,46),(727,578,36,-2,44),
           (742,579,33,-4,43),(767,582,35,-8,44),(794,583,35,-11,44),
           (830,586,32,-15,40),(851,588,31,-17,39),(866,589,34,-17,41),
           (881,590,31,-17,39),(894,591,33,-17,39),(909,592,31,-17,37),(917,593,30,-17,36)]
    bag = [(538,506),(591,502),(593,550),(570,567),(542,553)]
    m = F.pic(JEAN,DENIM,parts=('pelvis','leg'),tol=.13,no=(SK,BLUE,WHITE),views='FB',
              mask=g.both([(533,498),(599,494),(599,570),(534,575)],v='B'))
    m.layers += [R.line('F',g.q([(576,586),(583,668),(589,712)]),DENIM,1.2,both=True),
                 R.line('F',g.q([(575,482),(586,507),(603,521)]),INK,1.45,both=True),
                 R.line('B',g.q([(513,494),(559,485),(595,482)]),INK,1.3,both=True)]
    F.pants(m,pelvis,[(y,X(x),w,d,r,r) for y,x,w,d,r in leg],570,end=6,sag=(885,9))
    F._bvh = {}
    seam = R.line('B',g.q([(542,512),(565,510),(589,509)]),INK,1.55,both=True,taper=.06)
    F.patch('pocket',g.q(bag),3.3,('pelvis','leg','leg_r'),c.flat(JEAN,seam,R.line('B',g.q(bag+bag[:1]),INK,1.7,both=True,smooth=False)),'pants',ang=180,grid=6,rnd=2)
    g.T.sneaker((X(593),-17),20,-56,90,yb=981,col='#eee9e1',white='#f6f1e9',
                dark='#b8b2ac',lace='#fffdf6',line='#5a4d48',sole=14,wide=1.03)


def build():
    c = Cast('brown',tex=int(os.environ.get('ECHO_TEX',2048)),side=505)
    c.skin(SK,SH)
    c.body(chin=211,eye=137,hw=48,hd=0,sh=(610,-10,270),el=(655,-9,391),
           wr=(709,18,497),tip=(744,27,572),hip=(562,550),knee=(578,-2,725),
           ankle=(593,-17,912),waist=475,crotch=570,nb=226,rarm=26,rleg=43)
    g = G(c)
    head(g)
    jeans(g)
    polo(g)
    arms(g)
    clean(c,'polo','collar','neck','placket','arm','hem','sleeve','leg','pelvis','belt','boot')
    return g.done()
