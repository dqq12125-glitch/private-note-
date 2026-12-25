# 游客 C。两绺斜刘海、圆角方镜、橙色短袖翻领衫，长裤稍收。
import os
import numpy as np
from kit.cast import Cast
from kit.base import smoothstep
from kit.locks import Hair
from people.scientist import G, clean, armseam, revers, glasses
from people.fit_champ import limp
from people.tourA import hands, trousers, placket

GOLD, DARK, INK = '#efad59', '#bc7639', '#764426'
SKIN, TAN = '#ffcfaa', '#db9975'


def head(g):
    c,R = g.c,g.R
    c.face_hd(eyes=((789,1186),(1265,1188)),chin=1920,dx=23.7,s_eye=1190,s_chin=1851)
    c.ear_pts = [(u*900/420,v*900/420) for u,v in [
        (145,214),(135,219),(125,234),(123,250),(129,267),(141,283),(153,292),
        (163,292),(171,277),(173,253),(166,227),(157,218)]]
    c.egg(crown=65,hw=50,f=60,b=57,mid=124)
    H = Hair(c,[(87,45,63,49),(107,52,71,53),(123,53,71,55),(134,54,70,56),
                (150,51,64,59),(166,47,60,55),(178,43,55,48),(190,36,50,41)],
             light='#46372f',dark='#322522',ink='#241c1a')
    def point(v,x,y):
        a,b = H.xy(v,x,y)
        return c.cx+a,b
    cut = {'F':[(0,486),(262,478),(447,379),(604,395),(760,480),(1000,486)],
           'S':[(0,520),(378,461),(724,374),(1000,333)],
           'B':[(0,490),(500,536),(1000,490)]}
    c.hair_hd((460,125),fit=False,nape=190,
              sub={v:[[point(v,*p) for p in pts+[(1100,-50),(-50,-50)]]] for v,pts in cut.items()},
              seeds={v:point(v,x,y) for v,x,y in [('F',243,515),('S',214,549),('B',509,598)]})
    c.head(extra=[H.sideburn([(529,445),(489,518),(462,614),(436,545),(415,511),(357,518),(318,450)]),
                  R.area('F',g.q([(457,95),(566,95),(561,123),(510,114),(460,123)]),TAN,alpha=.33,soft=1.6)])
    c.ears(cy=153,k=.94,fwd=6)
    H.tuck(141,183,amt=10)
    edge = [(0,93),(30,95),(49,105),(60,120),(69,138,-1),(78,133),(90,134),
            (101,138),(109,157),(117,168,1),(123,165),(132,182,1),(140,176),
            (148,187,1),(156,180),(165,187,1),(171,181),(180,190,1)]
    e = [('t' if o else 'v','A',a,y,*o) for a,y,*o in edge]
    H.mass(e+[(k,v,-a,y,*o) for k,v,a,y,*o in e[-2:0:-1]],crown=(0,0),rows=13,low=4)
    H.flick('fringe',[(-1,62,88),(-6,71,98),(-13,72,106),(-22,68,114)],19,8,root=.85,line=.35)
    H.flick('fringe_tip',[(12,62,87),(10,70,96),(6,72,104),(0,71,111)],11,6,root=.85,line=.32)
    g.F._bvh = {}
    glasses(c,g.F,24.7,142.3,20,13.5,r=1.6,sq=3.65,col='#292527',hi='#514c4c',
            clear=.8,wrap=8,bridge=1.4,hinge=-6.7,back=0,ear=-6,hair=('hair_top',))
    # 镜圈上宽下窄，外上角连镜腿。
    for p in c.P.parts:
        if p.name.startswith('glasses') and 'bridge' not in p.name:
            x,d,y = R.art(np.asarray(p.v))
            x += np.sign(x-c.cx)*(142-y)*.17*smoothstep(11,39,np.abs(x-c.cx))
            p.v = R.P(np.stack([x,d,y],1))
    g.T.cap((5,117),[(0,57,73,70),(12,57,73,70),(28,55,71,64),(44,51,64,61),
                      (56,43,53,53),(65,31,38,38),(70,19,24,24),(72,8,10,10)],
            72.8,th=11,brim=(49,102,119),hair='#44352e',col='#ce554b',dark='#98352e',
            ink='#612423',under='#a33a34',btn='#c94f45',back=(23,29),eyes=False,rowst=(.85,),bh=(1,5))


def polo(g):
    F,R,c,X = g.F,g.R,g.c,g.X
    T = [(223,36,33,43,2),(229,59,37,49,2),(238,83,43,55,2.1),(248,101,47,62,2.2),
         (265,102,51,65,2.2),(289,96,57,69,2.25),(323,88,61,69,2.3),(355,84,62,66,2.3),
         (401,81,64,65,2.3),(418,82,66,65,2.35),(437,85,70,66,2.35),(449,83,66,65,2.35),
         (472,87,71,69,2.4),(508,90,75,74,2.4),(521,91,76,76,2.4)]
    g.top(T)
    def tilt(d,y):
        return smoothstep(270,223,y)*np.interp(d,[-52,0,33],[-11,-4,1])+smoothstep(450,507,y)*np.interp(d,[-74,0,75],[11,-2,12])
    mask = [('F',g.q([(450,195),(572,195),(572,268),(450,268)])),
            ('F',g.q([(493,244),(531,244),(531,316),(493,316)])),
            ('B',g.q([(431,177),(593,177),(593,270),(431,270)]))]
    # 领口在前面开成 V 字，中线从门襟底下一直连到下摆。
    a = np.linspace(0,2*np.pi,72,endpoint=False)
    lo,hi = np.full_like(a,223),np.full_like(a,274)
    for _ in range(12):
        y = (lo+hi)/2
        p = g.T.wrap(y,a,0)
        cut = np.interp(np.abs(p[:,0]-c.cx),[0,8,16,24,29],[274,259,246,234,223])
        below = (p[:,1]>0)&(y<cut)
        lo,hi = np.where(below,y,lo),np.where(below,hi,y)
    def ring(y,off):
        v = g.T.wrap(y,a,off)
        v[:,2] += tilt(v[:,1],v[:,2])
        return v
    rows = [ring(lo+4,-6),ring(lo+1,-2)]
    for y in np.linspace(223,507,44):
        rows.append(ring(y+(lo-223)*smoothstep(337,223,y),0))
    rows += [ring(506,-3),ring(503,-5)]
    m = F.pic(GOLD,DARK,parts=('polo',),mask=mask,no=(SKIN,'#292829'),tol=.155,edge=2)
    m.layers += [R.band('u',0,.02,DARK,soft=.009),
                 R.line('F',g.q([(541,223),(535,236),(524,251),(512,272)]),INK,1.3,both=True)]
    F.add(R.loft('polo',rows,m,line=.5),'coat')
    c.neck(r=26.5,chest=44,up=45,to=288)
    revers(g,[[(525,37,259),(527,39,255),(531,42,248),(536,44,246),(553,40,264)],
               [(535,30,246),(537,32,235),(540,34,227),(548,34,239),(557,31,248)],
               [(539,7,235),(540,7,218),(542,7,207),(552,6,217),(560,6,228)],
               [(535,-23,233),(538,-24,212),(539,-27,202),(546,-33,212),(552,-39,223)],
               [(525,-36,229),(526,-38,206),(527,-41,199),(531,-46,208),(535,-51,220)],
               [(511.5,-40,227),(511.5,-43,205),(511.5,-45,198),(511.5,-51,207),(511.5,-55,217)]],
            GOLD,DARK,ink=INK,w=1.15,lift=3,th=2,n=55)
    rows = [(254,519,520),(261,515,520),(267,511,520),(273,505,520)]
    rows += [(y,504,520) for y in np.linspace(277,310,8)]
    mat = c.flat('#edaa56',R.line('F',g.q([(504,274),(504,309),(520,309),(520,255)]),INK,1.55,smooth=False),
                 R.line('F',g.q([(504,304),(519,304)]),INK,1.15))
    placket(g,rows,mat,'chest')
    g.button('button',X(512),281,('placket',),r=3.8,t=2.5,col='#bc7e41',dark=INK,mode='chest')
    g.button('button_open',X(499),257,('polo',),r=3.5,t=2.5,col='#c68448',dark=INK,mode='chest')


def sleeves(g):
    F,c = g.F,g.c
    st = [((597,240),(591,292),-12,21),((611,245),(591,311),-12,30),
          ((620,254),(593,332),-13,36),((632,281),(596,345),-12,37),
          ((639,302),(598,350),-11,36),((652,327),(601,356),-9,35),
          ((652,334),(604,361),-7,33)]
    m = F.pic(GOLD,DARK,parts=('sleeve',),no=(SKIN,),tol=.15,edge=2)
    m.layers.append(armseam(g,INK,y1=345))
    F.tube('sleeve',g.S(st),m,'sleeve',n=36,rows=24,cap0=True)
    band = [((648,330),(603,353),-9,32),((652,329),(599,356),-8,36),
            ((657,340),(605,368),-6,36),((654,342),(607,368),-6,33),((648,339),(609,365),-6,26)]
    # 袖边双线沿短袖斜切面绕一圈。
    cuff = c.flat('#eda953',g.R.band('u',.20,.255,'#824521',soft=.012),
                  g.R.band('u',.69,.76,'#b56730',soft=.012))
    F.tube('hem',g.S(band),cuff,'sleeve',n=36,rows=10,cap1=True,line=.48)
    arm = [((644,327),(604,351),-8,24),((652,348),(612,368),-6,24),
           ((665,378),(627,400),-3,21),((680,402),(634,420),4,25),
           ((691,429),(644,438),11,24),((701,457),(664,465),21,19),
           ((710,480),(681,490),30,16),((716,495),(689,505),35,16)]
    hands(g,arm,SKIN,TAN,GOLD)


def build():
    c = Cast('tourC',tex=int(os.environ.get('ECHO_TEX',2048)),side=485)
    c.skin(SKIN,TAN)
    c.body(chin=211,eye=139,hw=46.5,hd=4,sh=(609,-11,273),el=(646,-4,383),
           wr=(700,33,494),tip=(725,46,584),hip=(559,570),knee=(567,-3,720),
           ankle=(576,-17,910),waist=449,crotch=573,nb=232,rarm=27,rleg=41)
    g = G(c)
    head(g)
    polo(g)
    sleeves(g)
    hip = [(464,70,55,53,2.2),(493,81,61,61,2.3),(525,87,63,66,2.3),
           (543,89,61,64,2.35),(569,90,55,58,2.35)]
    leg = [(585,560,42,0,52),(609,562,41,0,51),(646,564,40,-1,49),(689,566,34,-2,45),
           (710,567,35,-4,44),(723,567,34,-5,43),(736,568,31,-8,40),(754,569,33,-14,42),
           (780,570,35,-19,43),(814,571,32,-21,40),(848,573,29,-20,37),(875,574,33,-19,39),
           (891,574,30,-18,38),(902,576,32,-17,38),(916,576,31,-17,38)]
    trousers(g,GOLD,'#2d2c2b','#1c1b1a',SKIN,hip,leg,573)
    for p in c.P.parts:
        assert np.isfinite(p.v).all() and np.isfinite(p.n).all(), p.name
    limp(c.P.body)
    clean(c,'neck','polo','placket','collar','sleeve','arm','hem','hand','cap','leg','pelvis','back_pocket','glasses')
    return g.done()
