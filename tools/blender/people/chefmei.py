# 第十岛的大厨 Mei。偏分短发，软帽，翻袖白褂，杏色围裙。
import os
import numpy as np
from kit import facehd, school
from kit.cast import Cast
from kit.locks import Hair
from kit.base import rgb, smoothstep, F32
from people.scientist import G, clean, armseam
from people.mom import panel, neckstrap
from people.granny import aline

SK, SH = '#ffdcc1', '#dc9f85'
CREAM, GREY, LINE = '#fcfaf5', '#c5c1c6', '#655455'
AP, FOLD, EDGE = '#fac18e', '#d78d65', '#945433'


def head(g):
    c,R = g.c,g.R
    load = facehd._load

    def portrait(path):
        if path.endswith('chefmei_s.png'):
            a = load(os.path.join(facehd.DIR,'chefmei_h_s.png'))
            # 用眉上到鼻梁之间的弧度补出被刘海遮住的额头。
            y,x = np.ogrid[:1305,:2048]
            edge = np.interp(y,[0,560,800,940,1100,1220,1305],[800,1550,1710,1748,1775,1775,1756])
            a[:1305][x>edge] = 1
            a[:1305][(x<=edge)&(x>edge-195),:3] = rgb(SK)
            return a
        a = load(path)
        if not path.endswith('chefmei.png'):
            return a
        b = np.ones((2110,2048,4),a.dtype)
        b[:2015] = a[:2015]
        y,x = np.ogrid[2015:2110,:2048]
        w = np.interp(y,[2015,2038,2050,2057,2060],[103,65,38,18,0])
        b[2015:][abs(x-1026)<w,:3] = rgb(SK)
        return b

    facehd._load = portrait
    try:
        c.face_hd(eyes=((754,1383),(1304,1381)),chin=2060,dx=26.8,s_eye=1350,s_chin=1983)
    finally:
        facehd._load = load
    c.ear_pts = [(u*.9,v*.9) for u,v in [(528,615),(498,618),(475,644),(466,684),
                 (476,723),(499,759),(531,791),(566,795),(584,773),(578,706),(558,650)]]
    c.egg(crown=75,hw=61,f=67,b=64,mid=132)
    W = [(79,45,51,54),(98,58,66,61),(116,65,76,65),(137,68,76,69),
         (150,70,72,71),(166,74,66,74),(180,79,62,79),(192,80,60,79),
         (203,77,57,76),(214,69,54,70),(220,60,51,64),(226,49,49,58)]
    W = [(y,w,f,b,-5,2.16,min(w,np.interp(y,[140,170,192,226],[65,61,58,46])),5) for y,w,f,b in W]
    H = Hair(c,W,light='#67483d',dark='#48302c',ink='#301f1e')
    def seed(v,u,y):
        x,t = H.xy(v,u,y)
        return c.cx+x,t
    c.hair_hd((454,139),fit=False,nape=225,
              seeds={v:seed(v,u,y) for v,u,y in [('F',206,523),('S',307,688),('B',510,798)]})
    # 刘海单独做一片，耳后逐渐放宽，内层把垂到后颈的发片封住。
    side = [(49,147),(63,172,-6),(70,149),(81,146),(94,150),(102,170),
            (108,213,5),(114,193),(124,222,1),(129,208),(136,224,2),(142,209),
            (151,222,1),(158,212),(166,225,1),(173,213)]
    edge = [(-180,222)]+[(-a,y,*o) for a,y,*o in reversed(side)]
    edge += [(-43,146),(-33,134),(-25,121),(-18,104),(-14,104),(-5,103),
             (15,122),(26,131),(44,144)]+side
    E = [('t' if o else 'v','A',a,y,*o) for a,y,*o in edge]
    c.head(extra=[H.sideburn([(672,433),(633,511),(610,571),(612,696),(566,621),
                 (525,608),(492,612),(459,662),(457,739),(480,752),(378,783),(345,540)]),
                 R.area('F',g.q([(462,104),(562,104),(562,151),(527,129),(511,118),(498,107),(461,154)]),
                        SH,alpha=.41,soft=1.4)])
    c.ears(cy=172,k=.9,fwd=6)
    H.tuck(153,193,amt=11)
    H.mass(E,crown=(0,1),rows=16,low=6,wall=(141,c.flat('#49302b')),t=5)
    # 耳前收薄，后面的短发向两颊包回来。
    x,d,y = R.art(np.asarray(H.p.v))
    v = smoothstep(141,174,y)*smoothstep(14,38,d)
    x -= np.sign(x-c.cx)*7*v
    d -= 9*v
    H.p.v = R.P(np.stack([x,d,y],1))
    for s in (-1,1):
        H.flick('tip'+str(s),[(64*s,-14,158),(78*s,-16,183),(80*s,-14,200),(73*s,-11,214)],
                11,8,nrm=(0,1,0),root=.82)
    # 左侧分缝往右扫的一束，外梢在眉间。
    pts = [(-20,56,90),(-18,63,101),(-15,70,112),(-9,73,122),(-2,75,130),(8,73,137)]
    g.F.strip('fringe',[(c.cx+x,d,y) for x,d,y in pts],[18,17,15,12,7,.65],5,
              c.flat('#5e4136',R.line('F',g.q([(493,102),(502,119),(516,134)]),'#936a56',1.8)),
              'head',out=(0,1,0),n=20,sec=10,line=.42,both=False)


def hat(g):
    c,F,R = g.c,g.F,g.R
    a = np.linspace(0,2*np.pi,88,endpoint=False)
    s,h = np.sin(a),np.cos(a)
    def ring(w,l,y,d=-4):
        return np.stack([c.cx+w*s,d+l*h,y+0*a],1)
    def band(t,o):
        return ring(69-3*t+o,86-3*t+o,127-26*h-(26-3*h)*t,-3)
    rr = [band(t,o) for t,o in [(.1,-13),(.01,-5),(0,0),(.06,1),(.5,1),(1,1),(1.1,-6)]]
    F.add(R.loft('band',rr,c.flat(CREAM,
        R.line('F',g.q([(446,132),(455,104),(475,87),(511,77),(548,87),(568,104),(578,132)]),
               '#75666a',1.4,alpha=.85),shade=.23),line=.44),'head')
    # 帽顶在脑后下垂，前缘压进帽圈。收褶从圈边开始，顶部保持圆润。
    p = (.5-.5*np.cos(8*a+.36*np.sin(3*a)))**2.3
    rows = []
    for w,l,y,k in [(48,51,117,0),(64,76,120,2),(75,82,123,4),
                    (84,85,118,5),(87,86,110,6),(84,84,102,7),(79,80,94,7),
                    (76,77,85,6),(72,73,77,5),(66,67,71,3),(57,60,66,2),
                    (49,54,60,1),(40,45,54,1),(29,34,48,.5),(18,23,45,0),(9,13,44,0)]:
        rows.append(ring(w-.63*k*p,l-.68*k*p,y-27*h*(w/84)**2-1.27*k*p+1.5*np.sin(3*a),-9))
    def pleats(ctx,cur):
        x,d,y = R.art(ctx.pos)
        t = np.arctan2(x-g.cx,d+9)
        v = (.5-.5*np.cos(8*t+.36*np.sin(3*t)))**6
        u = y+.26*d
        k = smoothstep(98,120,u)*.62+v*smoothstep(78,104,u)*.57
        crease = smoothstep(.71,.99,v)*smoothstep(76,91,u)*smoothstep(106,93,u)
        return (cur+(rgb('#b4aeb6')-cur)*k[:,None]-.19*crease[:,None]).astype(F32)
    F.add(R.loft('puff',rows,c.flat(CREAM,pleats,shade=.22),cap0=True,
                 cap1=(g.cx,-9,43.8),line=.53,dense=1.4),'head')


def jacket(g):
    c,F,R = g.c,g.F,g.R
    T = [(233,32,32,41,2),(241,47,39,45,2),(250,73,44,51,2.1),
         (262,92,47,56,2.1),(275,95,52,60,2.15),(292,89,60,62,2.1),
         (308,83,68,62,2.1),(333,78,78,59,2.16),(352,76,80,57,2.17),
         (378,73,72,52,2.2),(403,69,65,49,2.2),(419,72,68,54,2.2),
         (430,67,64,50,2.2),(444,68,66,51,2.24),(458,74,70,58,2.25)]
    g.top(T)
    c.neck(r=22,chest=32,up=45,to=270)
    m = F.pic(CREAM,GREY,parts=('jacket',),views='FB',no=(SK,AP),tol=.135,
              mask=[('B',g.q([(448,207),(580,207),(580,252),(448,252)])),
                    ('F',g.q([(442,202),(580,202),(580,423),(442,423)]))])
    tilt = lambda d,y: smoothstep(287,233,y)*(.46*d+9)
    F.coat('jacket',T,m,233,439,rows=35,n=62,tilt=tilt,mode='coat')
    a = np.linspace(.14,2*np.pi-.14,48)
    h,s = np.cos(a),np.sin(a)
    lower = g.T.wrap(np.full_like(a,239),a,2)
    lower[:,2] += tilt(lower[:,1],239)
    def rim(t,o):
        u = np.stack([g.cx+32*s,-4+37*h,225+11*h+10*smoothstep(.86,1,h)],1)
        return u+(lower-u)*t+np.stack([o*s,o*h,0*s],1)
    F.add(R.loft('stand',[rim(t,o) for t,o in [(0,-10),(0,-3),(0,0),(.22,1),(.7,1),(1,1),(1.09,-4)]],
                 c.flat(CREAM,R.band('u',.28,.32,LINE,soft=.012)),closed=False,line=.4),'chest')
    lap = [(469,322),(474,269),(512,261),(550,269),(554,322)]
    F.patch('lap',g.q(lap),2.5,('jacket',),c.flat(CREAM,R.line('F',g.q(lap),LINE,1.6,smooth=False)),
            'chest',both=False,rnd=1.3,grid=5)
    F._bvh = {}
    g.button('pearl',g.X(541),278,('lap',),r=4.9,t=3.6,col='#fffdf9',dark=LINE,both=True)
    neckstrap(g,[(55,52,316,(.5,1,-.3)),(54,49,297,(.4,1,-.4)),(51,41,277,(.5,1,-.5)),
                 (47,33,262,(.4,.9,-.7)),(43,24,251,(.5,.9,-.9)),(40,12,245,(.5,.6,-1)),
                 (42,-3,242,(.8,0,-1)),(37,-22,236,(.7,-.6,-1)),(25,-38,232,(.5,-1,-.7)),
                 (12,-45,231,(.25,-1,-.7)),(0,-47,230,(0,-1,-.55))],
              13,3.2,c.flat(AP,R.line('F',g.q([(570,308),(564,276),(557,254),(551,242)]),EDGE,1.35,both=True)),('jacket',),glue=11,lift=2.6,n=51)


def apron(g):
    c,F,R = g.c,g.F,g.R
    # 腰下的深色裙摆比围裙稍短；两层布共用权重。
    skirt = [(432,68,61,52,2.2),(460,73,62,60,2.25),(500,84,64,71,2.26),
             (545,92,65,74,2.3),(600,99,67,79,2.35),(673,106,69,87,2.4)]
    m = c.flat('#403e47',R.area('B',g.q([(529,561),(482,615),(503,606),(489,648)]),'#2d2c36'),
               R.area('B',g.q([(576,575),(561,697),(596,679)]),'#302e35',both=True))
    aline(g,skirt,m,433,673,n=60,nf=7,amp=3.1,drop=13)
    for p in c.P.parts:
        if p.name=='skirt':
            p.line = .38
            p.wmode = 'coat'
    A = [(306,87,73,66,2.12),(330,81,82,63,2.16),(353,80,85,61,2.17),
         (380,77,78,57,2.2),(403,74,71,54,2.2),(419,76,74,59,2.2),
         (430,71,70,54,2.2),(444,73,72,55,2.24),(458,80,76,62,2.25),
         (491,91,79,73,2.3),(530,100,83,79,2.35),(575,106,85,84,2.4),
         (635,111,86,91,2.47),(672,115,88,96,2.52)]
    edge = [(306,51),(334,44),(355,33),(380,18),(403,0),(425,-16),
            (444,-15),(480,-10),(530,-8),(672,-7)]
    tilt = lambda d,y: smoothstep(534,672,y)*(22-23*(1-np.clip(d/88,0,1))**1.75)
    m = c.flat(AP,R.area('F',g.q([(441,348),(473,361),(505,356),(541,362),(585,349),
                 (578,404),(571,390),(538,407),(511,396),(479,403),(450,389)]),FOLD,alpha=.76,soft=1.2),
               R.line('F',g.q([(501,361),(517,384),(534,400)]),'#bc7954',1.25),
               R.area('F',g.q([(479,550),(507,590),(524,651),(503,622)]),FOLD,alpha=.53),
               R.area('F',g.q([(589,418),(558,445),(551,487),(574,453)]),FOLD,both=True),
               R.line('F',g.q([(560,416),(538,431),(520,438)]),EDGE,1.6,both=True),
               shade=.21)
    def hem(ctx,cur):
        x,d,y = R.art(ctx.pos)
        dist = np.minimum(694-23*(1-np.clip(d/88,0,1))**1.75-y,d-np.interp(y,*np.array(edge).T))
        k = smoothstep(2.6,.7,dist)*.85+smoothstep(1.35,.28,abs(dist-8))*.52
        k = np.maximum(k,smoothstep(309,306,y))
        return (cur+(rgb(EDGE)-cur)*k[:,None]).astype(F32)
    m.layers.append(hem)
    p = panel(g,'apron',A,edge,np.linspace(306,672,38),
              m,'#e9aa78',tilt=tilt,th=4,n=55,inner=38)
    p.line = 0
    F._bvh = {}
    # 右上角的同色小圆章。
    g.button('badge',g.cx+54,319,('apron',),r=6.6,t=1.8,col='#efae75',dark=EDGE,mode='coat')
    bag = [(562,501),(602,495),(612,571),(606,577),(580,582),(570,578)]
    seam = R.line('F',g.q([(564,511),(584,509),(604,505)]),EDGE,1.3,both=True,taper=.02)
    F.patch('pocket',g.q(bag),3.3,('apron',),c.flat('#fac291',seam,
            R.line('F',g.q(bag+bag[:1]),EDGE,1.6,both=True,smooth=False,taper=.02)),
            'coat',rnd=3,grid=6,puff=1.5)
    g.top(A)
    g.T.girdle('sash',c.flat('#efae7c',R.band('u',.76,.82,EDGE,soft=.02)),lambda x,d:436+.055*d,7.5,t=3.8,n=60,mode='coat')
    for s,y0 in [(1,445),(-1,438)]:
        def path(pts):
            out = []
            for x,y,z in pts:
                radius = np.interp(y+y0,[435,459,492,542],[74,78,81,84] if s>0 else [56,64,73,80])
                out.append((g.cx+x,s*(radius+z),y0+y))
            return out
        F.strip('loop'+str(s),path([(2,0,3),(16,6,4),(28,22,4),(34,35,5),(28,37,8),
                 (20,26,11),(12,12,10),(4,3,8)]),14.5,4.5,c.flat(AP),'coat',out=(0,s,0),n=20,line=.45)
        F.strip('tie'+str(s),path([(4,0,3),(10,20,2),(16,49,2),(19,77,4),(21,95,5)]),
                [11,13,14,16,17],4.6,c.flat(AP),'coat',out=(0,s,0),n=15,line=.47)
        g.T.blob('knot'+str(s),path([(0,0,6)])[0],(8.7,9,9.5),c.flat('#eca979'),'coat',n=15,line=.47)


def sleeves(g):
    c,F,R = g.c,g.F,g.R
    st = [((590,260),(586,301),-7,23),((603,265),(588,325),-9,33),
          ((612,279),(589,344),-10,37),((620,314),(590,367),-11,38),
          ((629,336),(588,388),-10,39),((637,369),(594,407),-8,37),
          ((643,390),(595,420),-6,37),((650,405),(599,435),-3,36),((656,432),(605,455),3,33)]
    m = F.pic(CREAM,GREY,parts=('sleeve',),no=(SK,AP),tol=.13,views='FB',edge=2.4)
    m.layers.append(armseam(g,LINE,y1=367))
    F.tube('sleeve',g.S(st),m,'sleeve',n=32,rows=34,cap0=True,cap1=True)
    st = [((654+t*.34+o,428+t),(604+t*.34-o,450+t),3+t*.275,32+o)
          for t,o in [(-2,-5),(0,2),(2,4),(14,4),(27,4),(31,5),(34,3),(34,-4),(29,-10)]]
    F.tube('cuff',g.S(st),c.flat(CREAM,R.band('u',.68,.95,GREY,soft=.04)),
           'arm',n=30,rows=12,cap1=True)
    st = [((656,450),(619,466),10,22),((660,464),(625,478),13,21),
          ((666,486),(636,497),17,18),((674,509),(648,519),21,15),
          ((677,521),(653,530),23,13),((676,531),(659,536),24,10)]
    F.tube('bare',g.S(st),c.flat(SK,R.band('y',445,472,SH,soft=5)),'arm',n=26,rows=14)
    g.T.hand((g.X(665),22,521),(g.X(686),31,596),s=.85,curl=.21,splay=1.6,thin=.93,sk=SK,dark=SH)
    for p in c.P.parts:
        if p.name.startswith(('hand','finger','thumb')):
            x,d,y = R.art(np.asarray(p.v))
            s = np.sign(x-g.cx)
            u,v = abs(x-g.cx)-153.5-(y-521)*.28,d-22-(y-521)*.12
            a = .47*smoothstep(521,567,y)
            cs,sn = np.cos(a),np.sin(a)
            x += s*((cs-1)*u-sn*v)
            d += sn*u+(cs-1)*v
            p.v = R.P(np.stack([x,d,y],1))
            nx,nd,nz = np.asarray(p.n).T
            p.n = np.stack([cs*nx+s*sn*nd,cs*nd-s*sn*nx,nz],1).astype(F32)
        if p.name.startswith(('bare','hand')):
            y = R.art(np.asarray(p.v))[2]
            p.line = p.line*(smoothstep(522,509,y) if p.name.startswith('bare') else smoothstep(524,537,y))


def legs(g):
    c,F,X = g.c,g.F,g.X
    m = c.flat('#56565b',g.R.band('y',638,707,'#413d42',soft=8),
               g.R.area('F',g.q([(528,741),(555,769),(579,740),(559,776),(550,777)]),'#413f47',both=True),
               g.R.line('F',g.q([(562,692),(558,743),(559,836),(565,875)]),'#37353c',1.05,both=True),
               g.R.area('F',g.q([(531,869),(560,887),(578,884),(553,897)]),'#3e3e44',both=True),
               g.R.line('F',g.q([(574,900),(552,895),(537,886)]),'#343237',1.3,both=True))
    pelvis = [(476,69,48,46,2.25),(509,75,50,49,2.26),(540,79,49,52,2.26),(568,80,48,49,2.26)]
    leg = [(588,555,32,0,42),(606,556,28,1,38),(630,556,27,1,38),(672,556,27,2,38),
           (702,556,35,2,44),(722,556,34,1,42),(735,556,35,-1,42),
           (753,556,32,-4,39),(786,556,34,-9,42),(813,556,32,-11,40),
           (852,554,28,-14,35),(866,553,29,-14,35),(884,552,32,-14,37),
           (896,551,29,-14,34),(916,551,27,-14,33)]
    F.pants(m,pelvis,[(y,X(x),w,d,r,r) for y,x,w,d,r in leg],576,end=6,sag=(880,4))
    school.loafer(g.T,(X(551),-14),20,-49,84,yb=981,col='#42413f',dark='#2b2a2c',sole='#2c292a',
                  hi='#77736b',h=13,top=72,vy=48,seam=False,dip=8,line='#242023')


def build():
    c = Cast('chefmei',tex=int(os.environ.get('ECHO_TEX',2048)),side=503)
    c.skin(SK,SH)
    c.body(chin=225,eye=159,hw=48,hd=2,sh=(596,-9,283),el=(618,-8,392),
           wr=(665,22,521),tip=(690,31,596),hip=(554,555),knee=(556,0,728),
           ankle=(551,-14,911),waist=436,crotch=576,nb=242,rarm=26,rleg=38,gait=.68)
    g = G(c)
    head(g)
    hat(g)
    jacket(g)
    apron(g)
    sleeves(g)
    legs(g)
    # 深色内裙的前片藏在围裙下，缩短这一段，抬膝时两条底边互不相撞。
    # 鼻梁中间关掉背面描边，防止减面后的窄三角形印到正脸上。
    for p in c.P.parts:
        if p.name not in ('skirt','face'):
            continue
        x,d,y = g.R.art(np.asarray(p.v))
        if p.name=='face':
            p.line = .4*smoothstep(17,28,abs(x-c.cx))
        else:
            k = smoothstep(-3,44,d)*smoothstep(464,673,y)
            p.v = g.R.P(np.stack([x,d-22*k,y-104*k],1))
    # 裙摆、围裙和口袋一起随胯转动。两腿之间渐变，抬膝时中缝不会撕开。
    old = c.P.body.weights

    def weights(v,mode):
        if mode!='coat':
            return old(v,mode)
        x,_,y = g.R.art(np.asarray(v))
        leg = smoothstep(495,629,y)
        left = smoothstep(-31,31,x-c.cx)
        w = np.zeros((len(v),15))
        w[:,1] = smoothstep(476,396,y)*(1-leg)
        w[:,0] = 1-leg-w[:,1]
        w[:,9],w[:,12] = leg*left,leg*(1-left)
        return w
    c.P.body.weights = weights
    clean(c,'jacket','lap','stand','neck','puff','band','sleeve','cuff','bare','leg','pelvis','apron','skirt','boot')
    return g.done()
