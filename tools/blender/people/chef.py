# 厨师。高帽用一整圈带褶的软顶，围裙包住两侧，背后露出白上衣的下摆。
import os
import numpy as np
from kit.cast import Cast
from kit import facehd
from kit.base import F32, rgb, smoothstep
from kit.locks import Hair
from people.scientist import G, clean, armseam, derby
from people.fit_champ import limp
from people.mom import panel

SK, ROSE = '#ffceac', '#e19c7c'
LINEN, GREY, SEAM = '#f8f7f1', '#c5c2c6', '#655d5a'
HAIR, BROWN, BLACK = '#644a3d', '#473229', '#373636'


def face(g):
    c, F = g.c, g.F
    load = facehd._load

    def portrait(path):
        name = os.path.basename(path)
        if name == 'chef_s.png':
            # 上身图补侧面下颌；唇上胡须不参与鼻尖深度计算。
            a = load(os.path.join(facehd.DIR, 'chef_h_s.png'))
            b = np.ones((2480, 2048, 4), a.dtype)
            b[:2048] = a
            y, x = np.ogrid[:2480, :2048]
            edge = np.interp(y, [0, 1000, 1300, 1450, 1580, 1650, 1740, 1810, 1855, 1900,
                                1940, 1990, 2030, 2070, 2120, 2180, 2260, 2320, 2360, 2380],
                             [760,1650,1770,1798,1775,1787,1850,1892,1903,1890,1848,
                              1780,1750,1750,1760,1726,1728,1710,1672,1612])
            b[x > edge] = 1
            b[(x <= edge) & (x > edge-220), :3] = rgb(SK)
            return b
        a = load(path)
        if name != 'chef.png':
            return a
        # 高清脸在鼻下截断。上身图两眼相距一百像素，补上嘴角、下唇和下巴。
        b = np.ones((2580,2048,4), a.dtype)
        b[:2048] = a
        upper = load(os.path.join(facehd.DIR, 'chef_u_f.png'))
        y, x = np.ogrid[1930:2580, :2048]
        q = upper[np.rint((y-1723)/5.14+25).astype(int), np.rint((x-1032)/5.14+492).astype(int)]
        mix = smoothstep(1930,2010,y)[...,None]
        b[1930:] = b[1930:]*(1-mix) + q*mix
        # 除掉原图上的胡须，保留笑线和圆鼻。
        m = (y > 2012) & (y < 2124) & (np.abs(x-1032)<350)
        b[1930:][m,:3] = rgb(SK)
        b[1930:][(y>2120)&(y<2154)&(np.abs(x-1032)>190)&(np.abs(x-1032)<335),:3] = rgb(SK)
        return b

    facehd._load = portrait
    try:
        c.face_hd(eyes=((778,1724),(1287,1722)), chin=2479, dx=25, s_eye=1640, s_chin=2375)
    finally:
        facehd._load = load
    # 鼻翼比老师宽，嘴角下方的脸颊仍饱满。
    def cheeks(y,w,f,b,sq,bump,sg):
        jaw=np.interp(y,[208,228,239,246,252,258,262,265,267],
                        [0,54,53,50,45,36,27,17,4])
        return y,max(w,jaw),f,b,sq,bump,sg*1.95
    c._rows = [cheeks(*q) for q in c._rows]
    c.ear_pts = [(u*.9,v*.9) for u,v in [(517,759),(485,745),(452,756),(431,786),
                 (425,828),(436,873),(458,910),(490,937),(520,940),(543,917),(547,847),(537,795)]]
    c.egg(crown=97,hw=56,f=62,b=60,mid=162)
    W = [(112,46,51,50),(141,57,62,63),(161,60,62,66),(179,62,61,67),
         (193,59,59,66),(206,55,58,61),(219,51,52,55),(232,46,48,49),(245,40,43,43)]
    H = Hair(c,W,light=HAIR,dark=BROWN,ink='#2d201d')
    def seed(v,u,y):
        x,t=H.xy(v,u,y)
        return c.cx+x,t
    c.hair_hd((456,175), fit=False, nape=244,
              seeds={v:seed(v,u,y) for v,u,y in [('F',215,785),('S',322,781),('B',490,886)]})
    # 帽圈之下收窄前额和鬓发，避免超出白色帽边。
    c._rows = [(y,w,f-8*smoothstep(166,143,y),b,sq,bump,sg)
               for y,w,f,b,sq,bump,sg in c._rows]
    c.head(extra=[H.sideburn([(671,594),(642,678),(603,728),(590,823),(560,824),
                               (530,759),(463,734),(399,773),(310,788),(347,639)])])
    c.ears(cy=206,k=1.04,fwd=6)
    H.tuck(198,238,amt=10)
    edge = [(0,131),(35,139),(51,149),(58,170),(67,180,-1),(75,176),(82,179),
            (93,179),(102,191),(112,211),(123,227),(132,239,1),(141,235),
            (150,243,1),(158,239),(166,244,1),(174,241),(180,243,1)]
    E = [('t' if o else 'v','A',a,y,*o) for a,y,*o in edge]
    H.mass(E+[(k,v,-a,y,*o) for k,v,a,y,*o in E[-2:0:-1]],rows=11,low=4)
    x,d,y = g.R.art(np.asarray(H.p.v))
    k = smoothstep(183,153,y)
    x -= (x-g.cx)*.14*k
    d -= d*.09*k
    H.p.v = g.R.P(np.stack([x,d,y],1))
    for s in (-1,1):
        H.flick('curl'+str(s),[(49*s,5,161),(58*s,7,170),(68*s,10,173)],18,9,root=.7)
    F._bvh={}
    # 胡子根部压在鼻翼下面，外梢回勾。沿脸弧分别量两端深度。
    x=np.array([-.6,2,5,9,14,19,24,28,31,32.5])
    y=np.array([226,226,226,225,225,226,228,229,227,222])
    P,_=F.drop(('face',),c.cx+x,y)
    a=np.linspace(0,2*np.pi,15,endpoint=False)
    rr=[]
    for p,r,t in zip(P,[2,3.6,4.7,6,6.4,5.7,4.1,3.1,1.6,.3],[2,4,6,6.5,6.5,6,5.5,5,3,1]):
        rr.append(p+np.stack([0*a,t*.59+t*np.cos(a),r*np.sin(a)],1))
    M=c.flat('#574237',g.R.line('F',[(c.cx+3,224),(c.cx+13,221),(c.cx+23,225)],
             '#93705b',1.35,both=True,alpha=.62),shade=.26)
    F.add(g.R.loft('whisker',rr,M,cap0=True,cap1=True,line=.32,dense=2.4),'head',both=True)


def hat(g):
    c,F,R=g.c,g.F,g.R
    a=np.linspace(0,2*np.pi,96,endpoint=False)
    s,h=np.sin(a),np.cos(a)
    def ring(w,l,y):
        return np.stack([g.cx+w*s,-1+l*h,y+0*h],1)
    def rim(t,r):
        return ring(60-t+r,76-t*2+r,164-20*h-43*t+5*t*h)
    F.add(R.loft('hat_rim',[rim(t,r) for t,r in [(.1,-13),(.02,-6),(0,0),(.04,1),
             (.34,1),(.7,1),(1,1),(1.1,-1),(1.14,-4)]],
             c.flat(LINEN,R.band('u',.14,.19,'#756462',soft=.015),R.band('u',.74,1,'#c9c7cc',soft=.05),shade=.26),line=.51),'head')
    # 从帽圈向外翻出八瓣，最上面收成一块隆起的软垫。
    pleat=(1-np.cos(8*a+.24*np.sin(3*a)))*.5
    rows=[]
    for w,l,y,k,z in [(40,52,117,0,0),(56,69,128,1,9),(69,81,131,3,12),
                      (78,89,126,5,11),(84,94,115,6,10),(87,96,105,7,7),
                      (83,92,93,9,6),(78,87,84,10,4),(74,83,75,11,3),
                      (69,78,68,12,2),(62,70,62,10,0),(54,61,59,8,-1),
                      (46,53,55,5,-2),(40,46,51,3,-1),(32,37,47,2,0),
                      (22,27,45,1,0),(12,15,43,0,0)]:
        rows.append(ring(w-k*pleat,l-k*pleat,y-z*pleat-6*h*(w/85)+2*np.sin(3*a)*w/80))
    def folds(ctx,cur):
        x,d,y=R.art(ctx.pos)
        t=np.arctan2((x-g.cx)/86,(d+1)/96)
        v=(.5-.5*np.cos(8*t+.24*np.sin(3*t)))**10
        m=smoothstep(93,126,y)*.56+smoothstep(72,102,y)*v*.82
        # 帽底的收褶沿八道凹口向上变细。
        crease=smoothstep(.66,.96,v)*smoothstep(77,99,y)*smoothstep(127,114,y)
        o=cur+(rgb('#b6b3ba')-cur)*m[:,None]
        return (o+(rgb('#605659')-o)*(.66*crease[:,None])).astype(F32)
    F.add(R.loft('hat_puff',rows,c.flat('#fffef8',folds,shade=.22),cap0=(g.cx,0,112),
                 cap1=(g.cx,0,42),line=.55,dense=1.3),'head')


def jacket(g):
    c,F,R,X = g.c,g.F,g.R,g.X
    T=[(254,43,39,51,2),(264,50,42,55,2),(276,80,47,61,2.12),
       (291,107,54,69,2.2),(305,117,61,78,2.26),(325,119,70,86,2.29),
       (347,113,80,92,2.3),(378,107,91,93,2.3),(406,108,100,91,2.3),
       (439,113,111,90,2.35),(464,118,118,95,2.35),(480,118,120,96,2.36),
       (495,112,117,90,2.36),(508,107,111,85,2.36),(524,112,108,92,2.35),
       (548,119,103,101,2.32),(575,124,97,106,2.3),(599,126,92,109,2.33),
       (625,127,90,112,2.33)]
    g.top(T)
    c.neck(r=32,chest=42,up=54,to=298)
    mask=[('F',[(430,263),(588,263),(588,505),(430,505)]),
          ('B',[(439,486),(588,486),(588,627),(439,627)])]
    mask += g.both([(575,279),(663,279),(659,407),(579,399)])
    mask.append(('B',[(417,212),(607,212),(607,282),(417,282)]))
    M=F.pic(LINEN,GREY,parts=('jacket',),tol=.125,no=(SK,BLACK),mask=mask,views='FB',edge=2.4)
    def tilt(d,y):
        return smoothstep(302,254,y)*(.39*d+9)+smoothstep(526,625,y)*(d*.11-4)
    F.coat('jacket',T,M,254,625,n=64,rows=44,tilt=tilt,mode='coat')
    # 立领前端错开，头部下方露出一小段脖子。
    a=np.linspace(.22,2*np.pi-.22,54)
    rr=[]
    for t,o in [(.2,-10),(.03,-4),(0,0),(.12,1),(.4,1),(.8,1),(1,1),(1.08,-5)]:
        x=(46+13*t+o)*np.sin(a)
        d=(46+12*t+o)*np.cos(a)-3
        y=251+18*np.cos(a)+t*(23+6*np.cos(a))+smoothstep(.89,1,np.cos(a))*10*(1-t)
        rr.append(np.stack([g.cx+x,d,y],1))
    F.add(R.loft('stand',rr,c.flat('#eeeae9',R.band('u',.24,.29,SEAM,soft=.02),shade=.24),
                 closed=False,line=.4),'chest')
    # 领根内收一圈衬布，从斜上方看不到领内空隙。
    r=np.linspace(.21,2*np.pi-.21,45)
    def facing(t):
        return np.stack([g.cx+(30+t*17)*np.sin(r),-3+(33+14*t)*np.cos(r),
                         255+17*np.cos(r)+9*smoothstep(.87,1,np.cos(r))+4*(1-t)],1)
    F.add(R.loft('facing',[facing(t) for t in [0,.5,1]],c.flat('#b7abaa'),
                 closed=False,out=(0,0,-1),line=.12),'chest')
    # 双排扣大襟，左外缘随肚子的弧度向外放宽。
    front=[(457,305),(518,294),(566,274),(582,298),(590,445),(585,492),
           (573,505),(447,505),(438,481),(441,435)]
    M=c.flat(LINEN,R.line('F',g.q([(473,393),(509,387),(547,395)]),'#c2bcb9',2.4),
             R.line('F',g.q([(484,397),(517,393),(533,396)]),'#c8c6c5',1.2),
             R.area('F',g.q([(448,466),(461,489),(478,502),(451,499)]),'#d7d4d2',both=True))
    M.layers.append(R.line('F',g.q([(447,501),(439,477),(441,435),(450,360),(457,305),(518,294),(566,274)]),
                     SEAM,1.55,taper=.04,smooth=False))
    F._bvh={}
    F.patch('lap',g.q(front),2.8,('jacket',),M,'coat',both=False,rnd=3.2,grid=8,bev=1,line=.38)
    for j,(x,y) in enumerate([(43,317),(49,371),(53,428),(53,485)]):
        for s in (-1,1):
            F._bvh={}
            # 扣边比白衣深一圈，缩小时八颗扣子也认得出。
            p,n=g.seat('rim',g.cx+s*x,y,('lap','jacket'),1)
            a=np.linspace(0,2*np.pi,16,endpoint=False)
            u=np.cross(n,[0,0,1])
            u/=np.linalg.norm(u)
            v=np.cross(n,u)
            circle=np.outer(np.sin(a),u)+np.outer(np.cos(a),v)
            F.add(R.loft('socket%d_%d'%(j,s),[p+circle*r+n*z for r,z in
                    [(7.5,-2),(7.5,1.8),(5.6,2.2),(5.6,-1)]],c.flat('#615752'),line=.24),'coat')
            g.button('pearl%d_%d'%(j,s),g.cx+s*x,y,('lap','jacket'),r=6,t=4.6,
                     col='#fffef9',dark='#888086',mode='coat')
    belt=c.flat('#f6f3ed',R.band('u',.09,.15,'#908485',soft=.025),
                R.band('u',.74,.81,'#9b9190',soft=.025),shade=.21)
    g.band(belt,505,
           lambda d,y:.12*d, [(-7,-6),(-6,4),(-4,7),(4,6),(12,6),(17,5),(18,-5)],
           n=64,name='sash',mode='coat')


def apron(g):
    c,F,R=g.c,g.F,g.R
    A=[(508,110,114,94,2.36),(524,116,113,97,2.35),(548,124,109,104,2.36),
       (575,128,106,111,2.4),(605,131,104,113,2.44),(631,132,103,116,2.5),
       (676,134,102,117,2.55),(727,137,102,119,2.6),(791,138,103,120,2.65)]
    edge=[(508,-37),(550,-32),(606,-30),(680,-27),(791,-28)]
    # 原图的黑裤和手臂紧挨围裙边，按三视图重画长褶，里层留浅灰。
    def fold(points,alpha=.8,both=False):
        return R.area('F',g.q(points),'#c7c2c2',both=both,alpha=alpha,soft=1.1)
    M=c.flat('#faf8f2',
        fold([(403,536),(416,563),(447,596),(426,568)]),
        fold([(432,592),(457,632),(491,657),(459,624)]),
        fold([(584,584),(553,646),(504,712),(553,662)],.98),
        fold([(609,537),(593,580),(571,607),(596,581)],.66),
        fold([(578,792),(600,694),(607,755),(611,784)],.82),
        fold([(396,769),(403,688),(420,782)],.74),
        R.line('F',g.q([(407,523),(450,541),(493,546)]),'#a69994',1.4,both=True),
        R.line('F',g.q([(407,528),(441,554),(493,572)]),'#baaea9',1.1,both=True),
        R.band('y',785,812,'#e5dfd8',soft=3),shade=.19)
    # 里外两层减面后剖分不同。反面描边在屈膝时会从正面露出，改把折边线烘在布上。
    def folded_edge(ctx,cur):
        x,d,y=R.art(ctx.pos)
        side=d-np.interp(y,[508,550,606,680,791],[-37,-32,-30,-27,-28])
        hem=775+.21*d-y
        distance=np.minimum(side,hem)
        ink=smoothstep(3.1,.8,distance)*.88
        seam=smoothstep(1.1,.15,np.abs(distance-7))*.27
        return (cur+(rgb(SEAM)-cur)*(ink+seam)[:,None]).astype(F32)
    M.layers.append(folded_edge)
    cloth=panel(g,'apron',A,edge,np.linspace(511,791,31),M,'#d6d3d6',
          tilt=lambda d,y: smoothstep(558,791,y)*(.21*d-16)+smoothstep(550,511,y)*(.12*d),
          th=3,n=62,inner=21)
    cloth.line=0
    # 正背面原画各有一道蝴蝶结，背结稍高。两根带尾离开围裙少许。
    for s,base,depth in [(1,532,117),(-1,508,94)]:
        o=(0,s,0)
        def path(pts):
            return [(g.cx+x,s*(depth+z+(min(.34*y,19) if s<0 else -.08*y)),base+y) for x,z,y in pts]
        m=c.flat('#f8f5ed',shade=.22)
        F.strip('loop'+str(s),path([(3,0,0),(17,3,4),(31,4,17),(36,5,29),(31,8,35),
                (25,11,31),(16,10,16),(6,6,3)]),12.5,4.4,m,'coat',out=o,n=21,line=.42)
        F.strip('tie'+str(s),path([(3,0,2),(10,1,17),(18,0,39),(23,2,64),(25,6,82)]),
                [11,13,14,15,17],4.2,c.flat(LINEN),'coat',out=o,n=15,sec=8,line=.45)
        g.T.blob('knot'+str(s),(g.cx,s*(depth+3),base),(10,13,11),c.flat('#eeeae4'),'coat',n=15,line=.45)


def arms(g):
    c,F=g.c,g.F
    st=[((607,291),(604,346),-11,23),((624,298),(609,368),-13,34),
        ((639,312),(612,388),-13,40),((652,340),(615,405),-12,44),
        ((667,371),(622,426),-10,45),((676,392),(627,438),-8,44),
        ((687,408),(631,453),-4,45),((689,420),(633,465),0,44),
        ((699,431),(639,476),4,42),((700,453),(645,485),9,38)]
    M=c.flat(LINEN,
             g.R.area('F',g.q([(644,372),(635,406),(636,439),(644,412)]),GREY,both=True),
             g.R.area('F',g.q([(668,411),(649,424),(640,444),(654,431)]),GREY,both=True),
             g.R.line('F',g.q([(670,416),(656,424),(643,442)]),'#968a85',1.05,both=True),
             g.R.area('B',g.q([(633,381),(642,437),(668,464),(643,455)]),GREY,both=True),
             g.R.line('S',[(g.cx-36,365),(g.cx-7,409),(g.cx+21,430)],'#a19898',1.3),
             shade=.24)
    M.layers.append(armseam(g,SEAM,y1=384))
    F.tube('sleeve',g.S(st),M,'sleeve',n=32,rows=31,cap0=True,cap1=True)
    roll=[((698+o+t*.42,447+t),(638-o+t*.42,475+t),7+t*.35,39+o)
          for t,o in [(-2,-6),(0,1),(3,4),(17,4),(29,4),(33,5),(37,3),(38,-3),(31,-11)]]
    F.tube('roll',g.S(roll),c.flat('#faf9f3',g.R.band('u',.66,.92,GREY,soft=.04)),
           'arm',n=34,rows=13,cap1=True)
    fore=[((697,472),(650,496),16,29),((700,491),(658,512),21,26),
          ((710,515),(673,537),30,22),((714,529),(677,546),34,20),
          ((716,544),(681,553),37,17),((714,550),(687,556),39,14)]
    F.tube('bare',g.S(fore),c.flat(SK,g.R.band('y',461,503,ROSE,soft=6)), 'arm',n=25,rows=14)
    g.T.hand((g.X(697),36,540),(g.X(721),50,612),s=.94,curl=.38,thin=1.1,splay=1.25,sk=SK,dark=ROSE)


    for p in c.P.parts:
        if p.name.startswith(('bare','hand')):
            y=g.R.art(np.asarray(p.v))[2]
            p.line=p.line*(smoothstep(538,520,y) if p.name.startswith('bare') else smoothstep(544,556,y))
        if not p.name.startswith(('hand','finger','thumb')):
            continue
        x,d,y=g.R.art(np.asarray(p.v))
        sign=np.sign(x-g.cx)
        u=np.abs(x-g.cx)-185.5-(y-540)/3
        v=d-36-(y-540)*.19
        angle=.48*smoothstep(540,580,y)
        cs,sn=np.cos(angle),np.sin(angle)
        x+=sign*((cs-1)*u-sn*v)
        d+=sn*u+(cs-1)*v
        p.v=g.R.P(np.stack([x,d,y],1))
        nx,nd,nz=np.asarray(p.n).T
        p.n=np.stack([cs*nx+sign*sn*nd,cs*nd-sign*sn*nx,nz],1).astype(F32)


def legs(g):
    F,X=g.F,g.X
    M=F.pic(BLACK,'#262529',parts=('pelvis','leg'),views='B',no=(LINEN,GREY,SK),tol=.13,
            post=lambda x,d,y,n,q: np.minimum(q,.265))
    M.layers += [g.R.line('F',g.q([(573,785),(577,841),(577,872)]),'#1c1919',.95,both=True),
                 g.R.area('F',g.q([(545,887),(570,879),(605,860),(585,879)]),'#242226',both=True),
                 g.R.line('F',g.q([(597,892),(571,887),(557,884)]),'#1f1d1c',1.7,both=True)]
    pelvis=[(507,91,70,74,2.4),(540,102,74,82,2.4),(580,110,76,87,2.4),
            (616,113,73,83,2.4),(649,112,66,74,2.4)]
    leg=[(680,571,54,-3,66),(709,573,52,-4,61),(750,574,49,-7,56),
         (780,575,46,-9,53),(815,576,43,-12,50),(845,577,39,-14,47),
         (868,577,39,-16,45),(885,578,42,-17,48),(899,578,38,-17,47),(919,578,37,-17,44)]
    F.pants(M,pelvis,[(y,X(x),w,d,r,r) for y,x,w,d,r in leg],658,end=6,sag=(877,4))
    derby(g,(X(578),-17),27,-58,96,col='#454442',dark='#2d2a2a',ink='#211f1d',
          hi='#817e76',sole='#272626',lace='#2d2927')


def build():
    c=Cast('chef',tex=int(os.environ.get('ECHO_TEX',2048)),side=501)
    c.skin(SK,ROSE)
    c.body(chin=267,eye=192,hw=54,hd=10,sh=(622,-12,324),el=(658,-6,424),
           wr=(697,36,540),tip=(721,50,612),hip=(570,620),knee=(575,-8,774),
           ankle=(578,-17,912),waist=510,crotch=658,nb=277,rarm=33,rleg=52,gait=.67)
    c.opt['contact'].update(cast=9,band=2.2,ink=1.7,cover=8)
    g=G(c)
    face(g)
    hat(g)
    jacket(g)
    apron(g)
    arms(g)
    legs(g)
    limp(c.P.body)
    # 膝盖处让围裙与里面的裤腿共用弯曲区间，中线留出布料剪切的过渡。
    body=c.P.body
    old=body.weights
    def weights(V,mode):
        w=old(V,mode)
        if mode!='coat':
            return w
        x,d,y=g.R.art(np.asarray(V))
        f=smoothstep(607,687,y)
        q=np.stack([x,np.clip(d,-25,53),y],1)
        cloth=old(g.R.P(q),'pants')
        left=smoothstep(-31,31,x-g.cx)
        for j in range(9,12):
            both=cloth[:,j]+cloth[:,j+3]
            cloth[:,j]=both*left
            cloth[:,j+3]=both*(1-left)
        return w+(cloth-w)*f[:,None]
    body.weights=weights
    clean(c,'whisker','facing','jacket','stand','lap','sleeve','roll','bare','neck','hat','leg','pelvis','apron','boot','sash')
    return g.done()

