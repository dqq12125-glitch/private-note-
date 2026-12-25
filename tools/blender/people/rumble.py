# Rumble。宽肩、短下巴和胡茬，开襟马甲下露出两道皮带。
import os
import numpy as np
from kit import facehd
from kit.base import rgb, smoothstep
from kit.cast import Cast
from kit.locks import Hair
from kit.figure import ell
from people.scientist import G, clean, revers, vshirt, gap as cloth_gap
from people.fit_champ import limp
from people.gale import turn_hands

SKIN, TAN = '#f4c9a8', '#cc8f73'
BLUE, DARK, INK = '#5b7083', '#35465c', '#24303f'
RUST, SHADE, BRASS = '#ae5b40', '#783922', '#bfa470'
HIDE, PANT, BOOT = '#694835', '#403f41', '#393739'


def head(g):
    c = g.c
    # 侧面图在眉上有碎发，沿额头的弧线取鼻梁和下颌。
    load = facehd._load
    def profile(path):
        if os.path.basename(path) != 'rumble_s.png':
            return load(path)
        a = load(os.path.join(facehd.DIR, 'rumble_h_s.png'))
        y, x = np.ogrid[:1160, :2048]
        edge = np.interp(y, [0, 620, 875, 1060, 1160], [1170, 1510, 1620, 1678, 1650])
        a[:1160][x > edge] = 1
        a[:1160][(x <= edge) & (x > edge-110), :3] = rgb(SKIN)
        return a
    facehd._load = profile
    try:
        c.face_hd(eyes=((820,1227),(1288,1225)), chin=1934, dx=22.7, s_eye=1190, s_chin=1856, gain=1)
    finally:
        facehd._load = load
    # 按高清图量到下巴的半宽。让眉眼和下颌细线都落在取色区里。
    fh = c.fh
    profile_w = [(900,406),(1090,465),(1226,464),(1340,450),(1460,426),
                 (1550,396),(1620,371),(1680,343),(1760,263),(1840,178),(1890,109),(1920,75),(1935,0)]
    y,x = np.ogrid[:fh.A.shape[0],:fh.A.shape[1]]
    width = np.interp(y*2,*np.array(profile_w).T)/2
    fh.m = (np.abs(x-fh.cu)<width+5)&(y<fh.vc+2)&(y>366)
    fh.W = {i:float(w[0]) for i,w in enumerate(width) if i<fh.vc}
    fh.col = np.median(fh.A[fh.m],0)
    c._rows = facehd.rows(c,fh,c._dtip)
    c._face = facehd.paint(c,fh)
    c.ear_pts = [(.9*x,.9*y) for x,y in [(484,564),(452,558),(419,567),(401,592),(400,622),
                 (415,659),(448,695),(481,711),(510,694),(519,646),(502,593)]]
    c.egg(crown=57, hw=53, f=60, b=56, mid=122)
    c.hair_hd((500,78), fit=False, nape=199)
    W = [(49,7,10,11),(54,32,46,38),(67,53,66,55),(83,64,78,62),
         (103,68,77,70),(119,67,74,72),(134,65,69,72),(146,59,65,70),
         (160,54,62,60),(178,48,55,54),(191,43,52,42),(205,33,49,36)]
    h = Hair(c,W,light='#574037',dark='#392724',ink='#241916')
    edges = [(-52,112),(-42,130,-2),(-35,106),(-25,121,-4),(-19,98),(-11,130,-5),
             (-3,100),(4,94),(10,95),(16,97),(23,121,-5),(28,104),(35,129,-4),(44,113)]
    side = [(52,123),(60,150,-3),(66,138),(75,134),(83,131),(94,131),(100,140),
            (107,164,2),(110,157),(117,186,3),(124,175),(131,195,1),(139,181),
            (147,198,1),(157,188),(164,199,2),(172,187),(180,202,1)]
    edges += side + [(-a,y,*o) for a,y,*o in side[-2:0:-1]]
    E = [('t' if o else 'v','A',a,y,*o) for a,y,*o in edges]
    # 侧脸只保留靠前的取色，避免正面的须根沿下颌拉成长线。
    def fade(ctx,cur):
        x,d,y = g.R.art(ctx.pos)
        k = smoothstep(48,29,d)*smoothstep(144,157,y)
        return cur+(c.SK-cur)*k[:,None]
    stubble = [fade]
    for i,(d,y) in enumerate([(10,168),(11,172),(12,176),(14,180),(16,183),
                               (19,186),(22,189),(26,192),(30,194),(34,197),
                               (38,199),(42,201),(46,203)]):
        u = c.R.side+d
        stubble.append(g.R.line('S',[(u,y),(u+5+i%3,y-3-i%2)],'#7f4e38',
                                  1.05,alpha=.76,nmin=-.2))
    c.head(shadow=h.shadow(E,1,3), extra=stubble+[h.sideburn([(584,450),(568,558),(540,679),
           (491,601),(475,550),(397,567),(389,628),(437,704),(392,801),(240,814),(218,446)])])
    c.ears(cy=157, k=.86, fwd=2)
    h.tuck(141,186,amt=8)
    # 让发梢顺着额头往一侧拐，根部仍沿头皮。
    ring = h.ring
    def comb(y,a,T=None,off=0.):
        y,a = np.broadcast_arrays(y,a)
        u = (a+180)%360-180
        bend = np.interp(u,[-90,-48,-23,-8,7,25,55,95],[0,4,7,4,0,-4,-5,0])
        return ring(y,a+bend*smoothstep(127,79,y),T,off)
    h.ring = comb
    h.mass(E,crown=(0,0),rows=15,low=5,wall=(137,c.flat('#3c2a26')))
    def tuft(P,w,t):
        h.flick('tuft',P,w,t,nrm=(0,1,0),n=13,root=.76,soft=True)
    tuft([(9,24,71),(11,27,54),(-15,24,50),(-32,14,41)],31,21)
    tuft([(18,32,75),(25,38,61),(18,44,48),(6,42,40)],23,18)
    tuft([(-23,22,84),(-45,26,72),(-59,22,72),(-67,16,66)],27,18)
    for s in (1,-1):
        for y,w in [(94,82),(125,80),(169,58)]:
            tuft([(s*(w-36),-5,y-10),(s*(w-19),-12,y+5),(s*(w-11),-31,y+14),
                  (s*w,-48,y+10)],26 if y<150 else 19,18)


def vest(g):
    c,F,T,R,X,q = g.c,g.F,g.T,g.R,g.X,g.q
    shape = [(202,43,26,45,2),(211,54,34,53,2),(222,85,46,63,2.1),
             (236,124,53,75,2.2),(244,127,60,78,2.2),(261,122,68,82,2.25),
             (296,114,80,86,2.3),(321,109,85,87,2.3),(354,106,85,84,2.3),
             (403,104,83,78,2.35),(441,110,85,79,2.35),(467,115,88,83,2.35),
             (479,111,86,81,2.4),(495,112,84,82,2.4),(514,114,84,84,2.4)]
    gap = [(202,39),(222,42),(245,42),(270,37),(313,31),(355,32),(408,35),(475,42),(514,47)]
    tilt = lambda d,y: smoothstep(410,514,y)*np.interp(d,[-85,0,85],[-17,-15,1])
    masks = g.both([(550,292),(614,292),(614,370),(550,370)])+g.both([(584,396),(632,396),(632,454),(584,454)])
    masks += g.both([(536,219),(624,219),(597,293),(535,320)])+g.both([(538,294),(559,294),(576,514),(552,514)])
    mat = F.pic(BLUE,DARK,tol=.15,parts=('vest',),no=(RUST,SKIN,PANT),mask=masks,edge=2)
    mat.layers += [R.line('B',q([(400,285),(510,280),(625,285)]),INK,1.6),
                   R.line('F',q([(551,299),(611,299)]),INK,1.5,both=True),
                   R.line('F',q([(590,348),(590,401),(599,488)]),INK,1.25,both=True)]
    F.coat('vest',shape,mat,203,493,rows=36,n=68,open=gap,lining=DARK,tilt=tilt,
           back=(c.flat(DARK),310,5),mode='coat',lip=15)
    F.hem('band',c.flat(BLUE,R.band('u',.1,.17,INK)),[(485,-1),(487,2),(490,2.5),
          (511,2.5),(513,1),(512,-3)],46,mode='coat')
    neck = c.flat(SKIN,R.band('y',100,225,TAN,soft=6),
                  R.line('F',q([(519,253),(537,246),(556,243)]),'#ac7057',1.6,both=True),
                  R.line('F',q([(550,195),(541,218),(523,247)]),TAN,2,both=True))
    rings = [ell(g.cx,d,y,w,r,32) for y,w,d,r in [(170,32,0,34),(208,35,0,34),
             (225,37,0,35),(242,48,0,38),(252,57,0,43),(268,56,0,49),(303,40,0,54)]]
    F.add(R.loft('neck',rings,neck,line=.4),'neck')
    shirt = F.pic(RUST,SHADE,views='F',tol=.15,no=(BLUE,SKIN),edge=2)
    vshirt(g,[(218,6),(255,8),(314,13),(398,14),(477,16)],[(0,292),(4,283),(11,260),
           (22,257),(37,250),(55,242)],477,shirt,half=55)
    F._bvh = {}
    F.patch('binding',q([(511,292),(522,258),(540,254),(556,245),(556,252),(539,261),
            (527,264),(516,294)]),1.4,('shirt',),c.flat('#b16043'),'coat',grid=5,rnd=1,line=.28)
    revers(g,[[(552,46,260),(553,49,253),(555,51,246),(572,51,245),(599,40,256)],
              [(553,31,243),(553,32,224),(555,33,215),(571,30,227),(588,21,240)],
              [(553,10,219),(553,8,207),(555,5,198),(566,3,207),(578,-4,224)],
              [(547,-24,212),(547,-26,198),(548,-29,190),(557,-35,201),(568,-46,221)],
              [(530,-38,210),(530,-43,194),(532,-46,184),(537,-50,196),(542,-56,219)],
              [(511.5,-43,210),(511.5,-46,194),(511.5,-49,182),(511.5,-54,197),(511.5,-60,219)]],
            BLUE,DARK,ink=INK,n=49)
    def patch(name,p,t,on,base=BLUE,grid=6):
        F._bvh = {}
        mat = c.flat(base,R.line('F',q(p+[p[0]]),INK,2.1,both=True,smooth=False,taper=.02))
        if name=='pocket':
            mat.layers.append(R.line('F',q([(590,326),(590,366)]),INK,1.25,both=True))
        F.patch(name,q(p),t,on,mat,'coat',rnd=1.6,grid=grid,bev=.9,line=.41)
    patch('lapel',[(553,240),(574,251),(562,261),(573,273),(542,315),(545,282)],3,('vest',),'#657b90')
    patch('pocket',[(564,305),(611,305),(609,354),(590,366),(567,356)],2.5,('vest',))
    patch('flap',[(562,302),(612,302),(612,318),(590,329),(563,319)],2.1,('pocket','vest'),'#63778b')
    patch('welt',[(587,413),(592,406),(619,446),(616,455)],2,('vest',),grid=4)
    for i,(x,y,on) in enumerate([(590,318,'flap'),(471,329,'vest'),(467,385,'vest'),
                                  (461,441,'vest'),(453,501,'band')]):
        F._bvh = {}
        g.button('stud%d'%i,X(x),y,(on,),r=4.6,t=2.5,col=BRASS,dark=HIDE,mode='coat',both=i==0)
        if i>0:
            P = [g.seat('slot',X(1023-x+t),y,(on,),.4)[0] for t in (-3,0,5)]
            F.strip('slot',P,1.7,1,c.flat(INK),'coat',both=False,n=5,line=.14)


def arms(g):
    c,F,R,T,X = g.c,g.F,g.R,g.T,g.X
    st = [((614,245),(603,291),-16,27),((638,251),(603,307),-17,41),
          ((657,275),(605,333),-17,48),((666,304),(609,349),-17,49),
          ((676,327),(616,361),-16,48),((672,328),(620,357),-16,42)]
    m = F.pic(RUST,SHADE,tol=.15,no=(SKIN,BLUE),parts=('sleeve',))
    # 从袖子和马甲的交线量毛边宽度，让缺口始终贴住袖山。
    def fray(ctx,cur):
        x,d,y = R.art(ctx.pos)
        dist,_ = cloth_gap(c,np.abs(x-g.cx),d,y)
        a = np.arctan2(d+17,292-y)
        edge = 5.8+2.8*(2/np.pi)*np.arcsin(np.sin(21*a))
        mask = smoothstep(1.5,-.1,dist-edge)*smoothstep(335,307,y)
        light = smoothstep(1.7,3.3,edge-dist)*smoothstep(-.5,2,dist)
        col = rgb('#403c40')+light[:,None]*(rgb('#a3978d')-rgb('#403c40'))
        return (cur+(col-cur)*mask[:,None]).astype(np.float32)
    m.layers += [R.band('u',.875,.895,SHADE),fray]
    F.tube('sleeve',g.S(st),m,'sleeve',rows=19,n=34,cap0=True,cap1=True)
    arm = [((663,302),(613,332),-15,36),((671,328),(619,355),-14,42),
           ((681,354),(626,379),-13,41),((688,375),(639,399),-11,34),
           ((704,399),(646,424),-6,36),((711,420),(657,443),1,36),
           ((719,450),(675,467),11,29),((728,477),(688,495),22,25),
           ((727,489),(694,504),27,21)]
    F.tube('arm',g.S(arm),F.pic(SKIN,TAN,tol=.16,no=(RUST,HIDE),parts=('arm',),
           post=lambda x,d,y,n,o: .75*o+.25*c.SK),
           'arm',rows=25,n=30,cap1=True)
    def cuff(y,w,r):
        x = 705+(y-477)*.44
        return ((x+w,y-.43*w),(x-w,y+.43*w),18+(y-477)*.38,r)
    for name,st,col in [('wrist',[(457,19,23),(458,23,31),(461,24,32),(490,22,29),
                       (498,21,28),(499,16,22)],'#78513b'),
                       ('strap',[(465,23,30),(466,25,33),(483,24,32),(484,21,28)],'#543a30')]:
        F.tube(name,[cuff(*p) for p in st],c.flat(col),'arm',n=27,line=.42)
    T.frame('wrist_clasp',(X(714),47,472),(.9,-.4,-.42),(-.4,-.33,-1),8,8,1.4,
            '#b69a7c','arm',both=True,bar=False)
    T.hand((X(711),25,492),(X(736),49,586),s=1.07,curl=.84,thin=1.01,sk=SKIN,dark=TAN)
    turn_hands(g,711,492,25,.27,.25,.45)


def belts(g):
    c,T,F,X,R = g.c,g.T,g.F,g.X,g.R
    old = c.T
    g.top([(440,97,69,67,2.35),(478,99,69,68,2.35),(499,104,71,70,2.35),
           (540,109,73,73,2.35),(580,111,71,71,2.35)])
    for i,(name,yc,h,bx) in enumerate([('belt',lambda x,d:475+0*x,14,511.5),
                             ('sling',lambda x,d:507-(x-g.cx)*.313,11,441)]):
        mat = c.flat(HIDE,R.band('u',0,.14,'#382823'),R.band('u',.86,1,'#392523'))
        T.girdle(name,mat,yc,h,t=5+i*2,n=64,mode='coat')
        p = T.on_girdle(X(bx),8+i*2)
        fx = (1,.5,-.3) if i else (1,0,0)
        up = (-.3,-.14,-1) if i else (0,0,-1)
        T.frame(name+'_frame',p,fx,up,14 if i else 19,h,2.5,BRASS,'coat',bar=False)
        F.strip(name+'_pin',[p+np.array(fx)*k+[0,2,0] for k in (-h,-h*.65,-h*.25)],
                3,2.4,c.flat(BRASS),'coat',n=6,both=False)
        for j in (1,-1):
            t = T.on_girdle(X(bx+j*28),5.4+i*2)
            T.blob(name+'_hole',t,(2,1,2),c.flat('#251b1a'),'coat')
        p = T.on_girdle(X(bx+39),7+i*2)
        F.strip(name+'_loop',[p+np.array(up)*k for k in (-h-2,0,h+2)],10,5,
                c.flat(BRASS if i else '#49342b'),'coat',n=6,both=False)
    c.T = old
    F._bvh = {}
    F.patch('tab',g.q([(566,491),(587,488),(592,574),(582,585),(571,578)]),5,
            ('pelvis','leg'),c.flat(HIDE),'pants',grid=6,both=False)
    F._bvh = {}
    F.patch('tab_end',g.q([(571,566),(581,573),(592,566),(592,578),(582,586),(571,578)]),
            2,('tab',),c.flat(BRASS),'pants',grid=4,both=False)


def legs(g):
    c,F,R,X = g.c,g.F,g.R,g.X
    mask = g.both([(551,678),(632,678),(632,771),(551,771)])+g.both([(515,602),(635,602),(635,651),(515,651)])
    m = F.pic(PANT,'#262629',parts=('pelvis','leg'),no=(HIDE,BLUE),tol=.13,mask=mask)
    hips = [(467,95,65,65,2.25),(497,101,68,68,2.3),(519,105,70,69,2.35),
            (551,108,70,72,2.35),(575,111,66,70,2.3)]
    leg = [(592,569,54,1,62),(614,572,53,1,59),(641,575,51,0,56),
           (679,580,44,-2,51),(707,582,40,-5,48),(723,584,41,-7,48),
           (736,585,39,-9,45),(762,587,45,-12,49),(778,588,47,-14,50),
           (791,588,42,-15,46),(802,589,43,-16,46),(811,589,39,-17,42),
           (819,590,32,-18,36),(826,591,29,-18,33)]
    F.pants(m,hips,[(y,X(x),w,d,r,r) for y,x,w,d,r in leg],578)
    F._bvh = {}
    bag = [(539,501),(597,506),(599,547),(570,562),(539,553)]
    F.patch('rear',g.q(bag),1.8,('pelvis',),c.flat('#3c393a'),'pants',ang=180,grid=8)
    guard = [(570,691),(607,686),(620,722),(609,759),(581,764),(562,735),(560,721)]
    pad = c.flat('#5c5149',R.band('y',739,770,'#473b35',soft=4),
                 R.line('F',g.q(guard+[guard[0]]),'#241d1b',2.3,smooth=False,both=True))
    F.patch('pad',g.q(guard),6,('leg',),pad,'pants',grid=7,rnd=5,puff=4)
    a = np.arange(32)*np.pi/16
    def strap(y,r):
        return np.stack([X(574)+(53+r)*np.sin(a),(58+r)*np.cos(a),y-5*np.sin(a)],1)
    F.add(R.loft('thigh_band',[strap(y,r) for y,r in [(619,-3),(620,2),(622,3),(634,2),
          (636,1),(636,-3)]],c.flat('#503c32'),line=.35),'pants',both=True)
    g.T.frame('thigh_clasp',(X(431),57,627),(1,.32,.1),(0,0,-1),7,7,1.3,BRASS,'pants',bar=False)
    belts(g)
    # 靴筒朝外转，靴口翻边和交叉鞋带都按同一角度做。
    angle = 29
    boot = F.pic(BOOT,'#242327',tol=.125,parts=('boot',),side=F.boot_side(),sdir=F.boot_dir)
    P = F.boot(boot,c.flat('#252326'),(X(594),-20,-20),angle,
          [(809,-62),(860,-56),(886,-54),(897,-58),(909,-55),(939,-60),(968,-61)],
          [(26,809),(16,864),(13,887),(18,898),(17,905),(25,918),(40,926),
           (57,930),(71,935),(78,945),(80,966)],
          [(-63,0,0),(-60,14,0),(-47,26,0),(-22,28,0),(9,27,1),(39,33,2),
           (60,33,3),(74,25,3),(80,12,2),(82,0,0)],
          [(-63,959,976),(-36,961,978),(-20,961,978),(-18,962,970),(0,964,971),
           (19,968,981),(46,969,982),(69,967,980),(82,962,974)],(30,2.15),
          [966,960,953,948,943,939,935,931,928,925,921,916,910,904,897,891,880,860,842,825,809],n=36)
    def rim(y,w,r):
        return P(-18+r*np.cos(a),w*np.sin(a),np.full_like(a,y)-6*np.sin(a))
    F.add(R.loft('boot_rim',[rim(*p) for p in [(816,30,36),(812,37,44),(815,40,47),
          (845,39,46),(850,37,44),(849,29,36)]],c.flat('#443f3e'),line=.5),'foot',both=True)
    F._bvh = {}
    F.patch('boot_flap',g.q([(558,813),(601,819),(599,848),(559,841)]),3,
            ('boot_rim','boot','leg'),c.flat('#534c47',R.line('F',g.q([(559,816),(599,821),(597,845),(562,839),(559,816)]),
            '#201d20',1.6,both=True,smooth=False)),'foot',grid=6,rnd=2)
    b = np.radians(angle)
    u = g.cx+(X(594)-g.cx)*np.cos(b)+20*np.sin(b)
    F._bvh = {}
    for i in range(5):
        for j in range(2):
            pts,_ = F.drop(('boot',),u+np.linspace(-11,11,6)*(-1)**j,np.linspace(891,899,6)+i*8,angle)
            n = (np.sin(b),np.cos(b),-.45)
            F.strip('lace',pts+np.array(n)*(1.4+j),3,2.2,c.flat('#211f22'),'foot',out=n,n=6,line=.2,sec=4)


def build():
    c = Cast('rumble',tex=int(os.environ.get('ECHO_TEX',2048)),side=509)
    c.skin(SKIN,TAN)
    c.body(chin=213,eye=144,hw=44,hd=4,sh=(627,-16,270),el=(663,-11,390),
           wr=(711,25,492),tip=(736,49,586),hip=(567,564),knee=(584,-7,723),
           ankle=(594,-20,902),waist=475,crotch=578,nb=228,rarm=33,rleg=49)
    g = G(c)
    head(g)
    vest(g)
    arms(g)
    legs(g)
    limp(c.P.body)
    clean(c,'neck','vest','band','shirt','flap','pocket','lapel','arm','sleeve','boot','pelvis','leg','pad','tab')
    return g.done()
