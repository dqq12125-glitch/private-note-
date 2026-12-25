# 护士。齐下巴短发、耳麦、金边收腰马甲和九分裤。按正面搭，背面保留调节带。
import os
import numpy as np
from kit import facehd, school
from kit.base import F32, rgb, smoothstep
from kit.cast import Cast
from kit.fine import sup, pch
from kit.locks import Hair
from people.scientist import G, clean, vshirt, revers
from people.fit_champ import limp


SKIN, WHITE, GREY = '#ffdbc1', '#fcfaf6', '#c4c1c8'
TEAL, DARK, INK = '#4b888f', '#315865', '#213c48'
GOLD, BRONZE = '#f2d494', '#967145'
PANT = '#414e61'


def build():
    c = Cast('nurse', tex=int(os.environ.get('ECHO_TEX', 2048)), side=516)
    c.skin(SKIN, '#dfa285')
    c.body(chin=222, eye=156, hw=51, hd=-3, sh=(594,-10,284), el=(618,-7,398),
           wr=(666,18,505), tip=(703,30,576), hip=(558,551), knee=(552,2,706),
           ankle=(546,-12,914), waist=411, crotch=555, nb=237, rarm=23, rleg=39)
    c.opt['contact'].update(cast=9, band=2.2, ink=1.7, cover=8)
    g = G(c)
    portrait(g)
    headset(g)
    vest(g)
    sleeves(g)
    trousers(g)
    for p in c.P.parts:
        assert np.isfinite(p.v).all(), p.name
    limp(c.P.body)
    clean(c, 'vest', 'blouse', 'collar', 'neck', 'placket', 'sleeve', 'cuff',
          'leg', 'pelvis', 'pocket', 'backstrap', 'arm', 'trim')
    return g.done()


def portrait(g):
    c, R = g.c, g.R
    # 从侧头图取下半脸，额头以上去掉挡在鼻梁前的碎发。
    load = facehd._load
    def profile(path):
        if os.path.basename(path) != 'nurse_s.png':
            return load(path)
        a = load(os.path.join(facehd.DIR, 'nurse_h_s.png'))
        y, x = np.ogrid[:1230, :2048]
        u = np.interp(y,[0,620,800,970,1100,1170,1230],[640,1540,1690,1746,1758,1748,1735])
        a[:1230][x > u] = 1
        a[:1230][(x <= u) & (x > u-140), :3] = rgb(SKIN)
        return a
    facehd._load = profile
    try:
        c.face_hd(eyes=((725,1360),(1311,1362)), chin=2034, dx=28.8, s_eye=1242, s_chin=1847)
    finally:
        facehd._load = load
    c.egg(crown=50, hw=63, f=68, b=64, mid=120)
    # 脸颊内扣，后发到耳下向两侧鼓起，下面一圈再收回。
    W = [(42,6,9,7),(44,19,22,18),(48,32,36,30),(56,46,51,45),(68,58,65,56),
         (83,67,74,66),(100,73,74,73),(117,77,73,76),(135,81,70,82),
         (155,85,70,89),(177,90,70,93),(190,91,65,89),(205,86,56,80),
         (217,76,49,66),(226,63,43,50),(232,52,38,43)]
    H = Hair(c,[(*r,0,2,min(70,r[1]),0) for r in W],
             light='#604554',dark='#382839',ink='#211723')
    c.hair_hd((499,88),fit=False,nape=229,flow=220,
              seeds={'F':(499,88),'S':(481,102),'B':(512,98)})
    # 去掉高清正面头发上已经画好的耳麦，耳机单独建模。
    for a in (c.hh.f['F'],c.hh.ink['F']):
        m = (a[...,1] > a[...,0]*1.03)
        a[m] = rgb('#483440')
    for view in ('F','S','B'):
        a = c.hh.f[view]
        a[(a[...,0] > .65) | (a[...,1] > .48)] = rgb('#544050')
    H.light = rgb('#57404e')
    side = [(53,140),(58,189,-4),(62,166),(69,221,-5),(74,207),(82,227,-5),
            (88,205),(96,216,-2),(102,199),(114,221,-3),(120,208),(130,224,-3),
            (137,211),(147,223,-3),(155,215),(166,224,-3),(172,217)]
    front = [(-45,149),(-31,118),(-23,98),(-11,135,-2),(-9,121),(-5,134),(10,134),
             (12,114),(17,135,-4),(20,107),(35,136,-4),(37,123),(46,144)]
    E = [('t' if t else 'v','A',a,y,*t) for a,y,*t in
         front+side+[(180,226,-2)]+[(-a,y,*t) for a,y,*t in side[::-1]]]
    c.head(extra=[R.area('F',[(c.cx+x,y) for x,y in [(-49,90),(47,92),(48,145),
                      (28,132),(15,133),(13,138),(-7,138),(-18,130),(-28,112),(-49,155)]],
                      '#c38266',alpha=.34,soft=1.2,smooth=False)])
    H.tuck(178,210,amt=9)
    H.mass(E,crown=(0,0),rows=20,low=6,wall=(136,H.mat(None,.77)),bulge=1.35)


def headset(g):
    c,F,T,cx = g.c,g.F,g.T,g.cx
    # 头梁斜跨发顶，前沿露出窄窄的蓝绿色高光。
    a = np.linspace(-1.63,1.63,57)
    pts = np.stack([cx+73*np.sin(a),31+6*np.cos(a),133-84*np.cos(a)],1)
    for name,dy,w,t,col in [('band',0,9,7,'#27333e'),('band_glint',3.5,5.5,2.8,'#71b4b4')]:
        F.strip(name,pts+[0,dy,0],w,t,c.flat(col), 'head',out=(0,1,0),both=False,
                n=62,sec=10,line=.25)
    for name,x,d,y,s,col in [('pad',69,29,161,(10,18,24),'#233944'),
                             ('cup',73,31,161,(10.5,18,22.5),'#559396'),
                             ('shell',78,32,160,(5,13,18),'#6cafae'),
                             ('pivot',78,45,172,(4,4,5),'#32454e')]:
        T.blob(name,(cx+x,d,y),s,c.flat(col,shade=.32),'head',both=True,n=23,line=.33)
    arm = [(cx+x,d,y) for x,d,y in [(78,44,171),(72,53,182),(62,61,194),(47,64,202),
                                      (34,67,205),(24,68,206)]]
    F.strip('boom',arm,4.3,4.3,c.flat('#34525a'),'head',out=(0,1,0),both=False,n=28,sec=8,line=.25)
    T.blob('mic',(cx+21,68,206),(9,5,5),c.flat('#35444d',shade=.32),'head',n=18,line=.35)

def vest(g):
    c,F,R,T,X,cx = g.c,g.F,g.R,g.T,g.X,g.cx
    shape = [(228,31,27,37,2),(237,44,35,44,2),(248,69,43,49,2),
             (258,72,47,53,2),(279,72,58,55,2),(300,73,74,54,2),
             (323,76,83,51,2),(343,75,82,49,2),(367,70,76,46,2.1),
             (401,64,72,43,2.18),(417,68,74,48,2.25),(441,78,77,55,2.3),
             (462,87,79,63,2.3)]
    g.top(shape)
    c.neck(r=20.8,chest=39,to=296,up=48)
    # 马甲前襟相接，前后各一个倒 V，折回内侧的一层封住底边。
    ang = np.linspace(0,np.pi,47)
    def ring(y,offset=0):
        edge = np.interp(y,[228,247,268,288,307,322,334],[28,36,35,29,19,9,0])
        a = np.linspace(np.arcsin(edge/pch(shape,y)[0,0]),np.pi,len(ang))
        p = T.wrap(y,a,offset)
        p[:,2] += smoothstep(408,462,y)*np.interp(ang*180/np.pi,
                       [0,6,13,17,21,35,55,75,90,125,150,166,170,180],
                       [-9,5,22,32,31,26,15,5,0,-5,-1,1,0,-23])
        return p
    ys = np.unique(np.r_[np.linspace(228,334,19),np.linspace(334,462,20)])
    edges = [ring(y) for y in ys]
    lining = [ring(y,-3.3) for y in ys[::-1]]
    def box(x,y,w,h):
        return [(x,y),(x+w,y),(x+w,y+h),(x,y+h)]
    mask = g.both(box(542,405,60,40))+[('F',box(494,223,35,240)),('F',box(532,297,54,30)),
        ('B',box(463,365,90,40)),('S',box(535,378,77,60))]
    m = F.pic(TEAL,DARK,parts=('vest',),no=(GOLD,PANT,WHITE),tol=.14,mask=mask,edge=2)
    m.layers += [R.line('B',g.q([(511,233),(511,445)]),INK,1.1,alpha=.8),
                 R.line('F',g.q([(563,345),(556,400),(558,432),(573,473)]),DARK,1,both=True)]
    p = R.loft('vest',edges+lining+[edges[0]],m,closed=False,line=.43)
    if np.asarray(p.n)[12*47+1,1]>0:
        p.f = np.asarray(p.f)[:,::-1]
        p.n = -np.asarray(p.n)
    F.add(p,'coat',both=True)
    vshirt(g,[(226,5),(280,6),(361,7)],[(0,282),(4,274),(20,244),(26,228),(48,226)],
           360,c.flat(WHITE,R.line('F',g.q([(512,279),(515,294),(515,345)]),GREY,1.6)),name='blouse')
    revers(g,[[(529,42,266),(527,43,261),(533,46,254),(541,49,261),(557,49,277)],
              [(534,32,252),(531,32,245),(535,34,234),(543,35,238),(554,34,257)],
              [(535,10,238),(533,10,230),(535,9,222),(541,9,227),(550,8,245)],
              [(534,-11,237),(531,-12,221),(534,-14,219),(540,-17,224),(546,-21,242)],
              [(525,-24,233),(523,-26,217),(526,-28,211),(532,-32,222),(537,-36,238)],
              [(511.5,-26,232),(511.5,-29,216),(511.5,-32,215),(511.5,-37,221),(511.5,-44,239)]],
            WHITE,GREY,lift=2.3,w=.96)
    # 金色滚边按衣片的轮廓放样，底边连续绕到背后。
    gold = c.flat(GOLD,shade=.24)
    piping = c.flat('#423833',shade=.19)
    P = ring(460,1.2)
    F.strip('trim_base',ring(460,.3),8,1.6,piping,'coat',out=[(np.sin(t),np.cos(t),0) for t in ang],n=60,line=.2)
    F.strip('trim_hem',P,6,2.4,gold,'coat',out=[(np.sin(t),np.cos(t),0) for t in ang],n=60,line=.28)
    F._bvh = {}
    def braid(name,pts):
        u,y = np.array(g.q(pts)).T
        w,f,b,q = pch(shape,y).T
        dx = (u-cx)/w
        z = (1-np.abs(dx)**q)**(1/q)
        P = np.stack([u,f*z,y],1)
        N = np.stack([np.sign(dx)*np.abs(dx)**(q-1)/w,z**(q-1)/f,np.zeros_like(dx)],1)
        N /= np.linalg.norm(N,axis=1,keepdims=True)
        F.strip(name+'_edge',P+N*.36,8,1.95,piping,'coat',both=False,n=33,line=.18)
        F.strip(name,P+N*1.55,5.5,2.5,gold,'coat',both=False,n=33,line=.28)
    braid('trim_main',[(472,265),(478,284),(489,306),(501,324),(518,340),
                        (518,370),(518,422),(517,444),(512.5,451)])
    braid('trim_other',[(551,265),(545,284),(534,306),(524,319),(516,331)])
    for i,y in enumerate([347,390,433]):
        g.button('stud_rim%d'%i,X(507),y,('vest_r',),r=5.8,t=1.4,col=INK,dark=INK,mode='coat')
        g.button('stud%d'%i,X(507),y,('vest_r',),r=5,t=2.7,col=GOLD,dark=BRONZE,mode='coat')
    F.patch('badge_border',g.q(box(539,304,34,14)),1.1,('vest',),c.flat(INK),'coat',both=False,grid=4,bev=.85,line=.35)
    F.patch('badge',g.q(box(540,305,32,12)),2.8,('vest',),
            c.flat(GOLD,R.area('F',g.q([(541,306),(565,306),(546,314),(541,314)]),'#fff1c5')),
            'coat',both=False,grid=4,bev=.95,line=.42)
    F.patch('pocket',g.q([(548,424),(573,416),(578,426),(550,435)]),2.6,('vest',),
            c.flat('#4c818b',R.line('F',g.q([(548,424),(573,416),(578,426),(550,435),(548,424)]),INK,1.75,both=True,smooth=False,taper=.01)),
            'coat',grid=4,rnd=1.2,line=.56)
    F.patch('backstrap',g.q(box(478,375,67,14)),2.8,('vest','vest_r'),c.flat('#3b737c',R.line('B',g.q([(478,377),(511,376),(544,377)]),INK,1.2)),
            'coat',ang=180,both=False,rnd=4,grid=5)
    F._bvh = {}
    g.button('rivet',X(537),382,('backstrap',),r=3.7,t=1.6,col='#233e4b',dark=DARK,ang=180,both=True)


def sleeves(g):
    c,F,R = g.c,g.F,g.R
    st = [((569,247),(568,292),-9,19),((587,252),(570,317),-10,28),
          ((600,259),(575,334),-10,32),((609,281),(579,347),-10,34),
          ((617,312),(584,360),-10,33),((623,322),(586,371),-10,33),
          ((625,339),(588,383),-9,34),((637,360),(590,394),-7,35),
          ((635,370),(594,402),-6,31),((632,379),(597,402),-5,24)]
    F.tube('sleeve',g.S(st),F.pic(WHITE,GREY,parts=('sleeve',),no=(TEAL,SKIN),tol=.14),
           'sleeve',n=34,rows=31,cap0=True,cap1=True)
    roll = [((634,366),(592,388),-6,27),((640,367),(587,389),-5,33),
            ((641,373),(589,394),-4,34),((641,384),(595,405),-2,33),
            ((646,396),(598,413),0,32),((643,400),(600,414),1,30),
            ((636,398),(605,411),1,21),((631,392),(609,406),0,19)]
    F.tube('cuff',g.S(roll),c.flat(WHITE,R.band('u',.04,.17,'#ada9b0',soft=.025),shade=.25),
           'arm',n=34,rows=16,cap1=True)
    g.arm([((635,389),(598,402),0,20),((643,410),(605,419),3,21),
           ((652,433),(617,445),8,20),((663,461),(632,472),13,18),
           ((673,490),(648,499),16,15),((681,508),(656,514),19,13),
           ((681,515),(661,520),20,11)],hand=((666,18,505),(704,31,577)),s=.84,
          thin=.98,splay=1.65,curl=.11,side=lambda x,d,y:d-18)
    # 袖下皮肤不用原图的袖边，掌心向前转，露出拇指和指缝。
    for p in c.P.parts:
        if p.name in ('arm','arm_r'):
            p.skin = c.flat(SKIN,R.band('y',0,418,'#e5a893',soft=3),shade=.26)
        if not p.name.startswith(('hand','finger','thumb')):
            continue
        x,d,y = R.art(np.asarray(p.v))
        sign = np.sign(x-c.cx)
        u = np.abs(x-c.cx)-154.5-(y-505)*.53
        v = d-18-(y-505)*.18
        a = .52*smoothstep(505,548,y)
        x += sign*((np.cos(a)-1)*u-np.sin(a)*v-3*smoothstep(525,568,y))
        d += np.sin(a)*u+(np.cos(a)-1)*v
        p.v = R.P(np.stack([x,d,y],1))
        nx,nd,nz = np.asarray(p.n).T
        p.n = np.stack([np.cos(a)*nx+sign*np.sin(a)*nd,np.cos(a)*nd-sign*np.sin(a)*nx,nz],1).astype(F32)


def trousers(g):
    c,F,X,R = g.c,g.F,g.X,g.R
    m = F.pic(PANT,'#263042',parts=('pelvis','leg'),no=(SKIN,TEAL),tol=.14,
              side=lambda x,d,y:d,edge=2.4)
    pelvis = [(434,69,58,43,2.25),(455,78,62,54,2.25),(480,86,64,60,2.3),
              (505,93,65,63,2.3),(527,95,63,61,2.3),(548,96,60,55,2.25)]
    leg = [(565,560,45,4,54),(596,559,43,5,50),(630,557,40,6,47),
           (666,554,36,5,43),(694,552,31,2,40),(711,552,32,0,41),
           (727,552,30,-4,39),(763,552,32,-10,38),(800,552,30,-13,36),
           (836,551,27,-13,36),(878,549,25,-12,35)]
    F.pants(m,pelvis,[(y,X(x),w,d,r,r) for y,x,w,d,r in leg],555,end=4,sag=(839,8))
    F._bvh = {}
    F.patch('rear_welt',g.q([(539,482),(584,480),(585,486),(539,488)]),1.7,('pelvis',),
            c.flat('#28364c'), 'pants',ang=180,grid=4,rnd=1.2,bev=.6,line=.36)
    cs,sn = sup(np.linspace(0,2*np.pi,30,endpoint=False),2.05)
    shin = [(858,549,18,-12,23),(881,547,16,-12,21),(900,546,15,-12,19),
            (919,546,16,-11,20),(938,546,17,-8,21),(953,546,15,-7,20)]
    F.add(R.loft('shin',[np.stack([X(x)+w*sn,d+r*cs,np.full(30,y)],1) for y,x,w,d,r in shin],
                 c.flat(SKIN,R.band('y',0,891,'#da9c88',soft=1.5)),cap0=True,cap1=True,line=.4),
          'pants',both=True)
    school.loafer(g.T,(X(546),-12),2,-38,83,yb=981,col='#f6e8cc',dark='#c2aa92',
                  sole='#b89980',hi='#fff4d9',h=10,top=54,vy=42,seam=False,dip=16,line='#685346')
