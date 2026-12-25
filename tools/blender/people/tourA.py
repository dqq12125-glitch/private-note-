# 游客 A。灰眉、络腮胡，卷袖蓝衬衫，背包带铺盖卷。
import os
import numpy as np
from kit.cast import Cast
from kit.base import F32, rgb, smoothstep
from people.scientist import G, clean, armseam, revers, derby
from people.fit_champ import limp
from people.gale import portrait, hair
from people.spy import pack

BLUE, DARK, INK = '#90b2cc', '#5d7591', '#33485e'
SKIN, TAN, PANTS = '#f3bf99', '#cb8665', '#53514f'


def head(g):
    # 依照脸部高清正面量颧骨、下巴宽度。侧面鼻尖和胡须分开定深度。
    profile = [(78,33,45,-34,0),(91,46,61,-47,0),(107,50,67,-53,0),
               (120,50,67,-54,0),(130,49,65,-53,1),(136,48,63,-52,3),
               (142,48,64,-51,5),(150,47,65,-48,9),(157,46,66,-44,12),
               (162,45,66,-40,13),(165,45,65,-37,10),(168,44,65,-34,2),
               (172,43,65,-30,0),(179,42,64,-23,0),(184,41,63,-17,0),
               (190,38,62,-10,0),(196,31,61,0,0),(201,25,59,10,0),
               (206,17,55,20,0),(210,9,48,29,0),(212,4,44,34,0)]
    ear = [(540,416),(523,390),(501,383),(483,391),(468,416),(465,448),
           (478,473),(498,501),(519,517),(535,514),(543,497),(545,450)]
    beard = [(0,0,62,190,0,55,214),(.14,7,62,191,9,53,212),
             (.22,10,61,199,17,51,211),(.36,21,57,194,24,45,206),
             (.48,29,53,188,33,36,199),(.62,37,48,177,40,21,192),
             (.76,44,34,166,43,9,184),(.88,47,22,141,44,3,177),(1,46,10,136,41,-5,171)]
    whiskers = [(-1,66,173,4,3),(5,66,173,5,3.6),(12,65,172.5,5,3.5),
                (19,63,174,4,3.6),(24,59,177,3.8,3.5),(28,54,184,3,3),(29,51,189,1,1)]
    portrait(g,profile,(1024,1102,9.84,859,1453,1670,6),ear,SKIN,beard,whiskers,'#928881')
    hair(g,[(83,42,56,48),(101,52,64,58),(115,55,68,62),(125,56,67,63),
            (136,52,65,62),(151,50,62,57),(164,47,60,51),(177,41,52,44),(186,34,49,38)],
         [(0,89),(28,94),(46,106),(57,119),(68,149,-2),(74,135),(88,132),(100,136),
          (109,155),(115,163),(124,177,1),(132,171),(139,181,1),(146,176),
          (153,183,1),(161,178),(170,184,1),(176,180),(180,184,1)],
         '#aaa097','#776a62',(0,0))
    # 两鬓向下收成窄角，耳前的胡茬与短发接起来。
    for p in g.c.P.parts:
        if p.name == 'face':
            # 下颌底面向颈部收起，让胡子贴住下巴。
            x,d,y = g.R.art(np.asarray(p.v))
            y -= 8*smoothstep(178,211,y)*smoothstep(54,28,d)
            p.v = g.R.P(np.stack([x,d,y],1))
            p.skin.layers.append(g.R.area('S',[(g.cx+d,y) for d,y in
                [(3,117),(29,115),(20,133),(15,168),(7,169),(7,134),(-15,136),(-29,129)]],
                '#928781',soft=.8,nmin=-.9,smooth=False))
        if p.name == 'beard':
            x,d,y = g.R.art(np.asarray(p.v))
            d -= smoothstep(186,209,y)*smoothstep(57,35,d)*6
            p.v = g.R.P(np.stack([x,d,y],1))
        if p.name == 'hair_top':
            def silver(ctx,cur):
                x,d,y = g.R.art(ctx.pos)
                k = smoothstep(145,123,y)*smoothstep(47,16,d)
                return cur+(rgb('#aca197')-cur)*k[:,None]
            p.skin.layers.append(silver)
    g.T.cap((4,113),[(0,55,71,68),(12,55,71,68),(29,53,68,65),(44,49,62,60),
                      (54,41,51,51),(63,28,35,33),(66,17,22,22),(68,8,11,11)],
            68.8,th=10,brim=(48,102,116),hair='#a69a90',col='#c45a4e',dark='#92382f',
            ink='#612924',under='#963e36',btn='#bf5046',back=(22,27),eyes=False,rowst=(.86,),bh=(1,5))


def placket(g,rows,mat,mode):
    # 门襟跨过开口。按衬衫前胸的深度放样，避免从缝里投射到背面。
    rings = []
    for y,left,right in rows:
        u = np.linspace(g.X(left),g.X(right),7)
        d = g.c.at(u,y)
        edge = np.array([1.3,2,2.2,2.3,2.2,2,1.3])
        rings.append(np.stack([np.r_[u,u[::-1]],np.r_[d+edge,d[::-1]-1.7],np.full(14,y)],1))
    g.F.add(g.R.loft('placket',rings,mat,cap0=True,cap1=True,line=.32,dense=1.55),mode)
    g.F._bvh = {}


def shirt(g):
    F,c,R,X = g.F,g.c,g.R,g.X
    T = [(217,33,32,41,2),(224,52,37,50,2),(232,73,42,57,2.1),(246,99,48,65,2.2),
         (264,103,52,70,2.2),(290,96,60,73,2.25),(326,89,69,74,2.3),(361,85,71,72,2.35),
         (399,84,75,69,2.35),(425,86,78,70,2.35),(448,87,79,71,2.35),
         (478,92,80,76,2.4),(518,96,81,80,2.4),(540,96,80,80,2.4)]
    g.top(T)
    opening = [(217,27),(235,23),(254,15),(278,1),(286,.3),(470,.3),(485,3),(520,11),(539,15)]
    def tilt(d,y):
        return smoothstep(270,217,y)*np.interp(d,[-52,0,33],[-10,-4,2])+smoothstep(447,517,y)*np.interp(d,[-78,0,78],[9,-13,20])
    mask = g.both([(530,214),(616,214),(615,449),(568,440),(561,318),(530,317)])
    mask += [('B',g.q([(390,200),(630,200),(630,484),(390,484)])),
             ('F',g.q([(433,213),(590,213),(590,317),(433,317)])),
             ('F',g.q([(501,293),(522,293),(524,535),(501,535)]))]
    m = F.pic(BLUE,DARK,parts=('shirt',),mask=mask,no=(SKIN,'#8f7055',PANTS),tol=.15,edge=2)
    m.layers.append(R.line('F',g.q([(519,300),(519,467),(522,493),(533,534)]),INK,1.15))
    F.coat('shirt',T,m,217,516,rows=38,n=58,open=opening,lining=DARK,lip=5,
           tilt=tilt,mode='coat',back=(c.flat(DARK),303,4))
    c.neck(r=27,chest=45,up=42,to=298)
    revers(g,[[(530,38,254),(533,40,249),(535,43,242),(544,44,244),(564,39,264)],
               [(535,30,246),(539,32,231),(543,34,222),(551,34,233),(560,31,249)],
               [(540,8,232),(542,8,214),(544,8,205),(551,7,214),(556,7,230)],
               [(537,-22,228),(540,-24,209),(542,-27,201),(549,-33,211),(555,-39,224)],
               [(525,-35,227),(526,-38,204),(527,-41,198),(531,-46,209),(535,-51,218)],
               [(511.5,-38,226),(511.5,-41,203),(511.5,-43,197),(511.5,-49,208),(511.5,-53,217)]],
            BLUE,DARK,ink=INK,th=2.2,n=49,w=1.2,lift=3.1)
    # 三角驳片压住领口的折边。上端藏进翻领，尖角落在最上面的扣子上方。
    lapel = [(515,277),(526,258),(536,241),(541,246),(537,254),(539,260)]
    F._bvh = {}
    F.patch('lapel',g.q(lapel),2.1,('shirt',),
            c.flat('#83a3bd',R.line('F',g.q(lapel+[lapel[0]]),INK,1.6,both=True,smooth=False)),
            'chest',grid=3,rnd=.9,line=.29,dense=1.6)
    rows = [(269,518,519),(276,513,519),(283,508,519)]
    rows += [(y,504,519) for y in np.linspace(290,473,24)]
    placket(g,rows,c.flat('#89aac5',R.line('F',g.q([(505,289),(505,473)]),INK,1.35,taper=.03)),'coat')
    for i,y in enumerate((291,335,379,424,469)):
        g.button('button%d'%i,X(512),y,('placket',),r=3.9,t=2.6,col='#688699',dark=INK,mode='coat')


def sleeves(g):
    F,c = g.F,g.c
    st = [((596,243),(590,295),-11,20),((613,247),(591,321),-12,30),
          ((625,258),(593,340),-13,37),((636,286),(597,362),-12,39),
          ((646,312),(603,372),-11,38),((656,342),(610,385),-9,39),
          ((670,358),(620,399),-6,36),((671,374),(627,408),-3,35),
          ((675,387),(633,415),1,32)]
    m = F.pic(BLUE,DARK,parts=('sleeve',),no=(SKIN,'#97795b'),edge=2,tol=.16)
    m.layers.append(armseam(g,INK,y1=356))
    F.tube('sleeve',g.S(st),m,'sleeve',n=30,rows=25,cap0=True)
    roll = [((665,375),(623,396),-3,29),((672,375),(622,402),-2,35),
            ((680,381),(628,415),1,37),((684,391),(631,421),5,36),
            ((691,404),(634,431),8,34),((689,410),(638,435),10,29),((683,407),(643,430),10,22)]
    F.tube('roll',g.S(roll),F.pic(BLUE,DARK,parts=('roll',),no=(SKIN,),tol=.15,edge=2),
           'arm',n=30,rows=14,cap1=True)
    arm = [((681,393),(640,417),7,21),((687,408),(643,434),11,24),
           ((696,434),(657,453),18,23),((704,460),(675,475),25,19),
           ((710,479),(683,490),31,16),((716,495),(689,505),35,16)]
    hands(g,arm,SKIN,TAN,BLUE)


def hands(g,arm,skin,tan,cloth):
    # 手腕接缝两边不描边，手掌向前轻转，食指和拇指分开。
    F,c,X,R = g.F,g.c,g.X,g.R
    mat = F.pic(skin,tan,views='FB',parts=('arm',),no=(cloth,),tol=.145,edge=2)
    mat.layers.append(R.band('y',494,526,skin,soft=15))
    stations = arm[:-1]+[((712,490),(688,499),33,15),((714,499),(695,507),35,13)]
    F.tube('arm',g.S(stations),mat,'arm',n=24,rows=21)
    g.T.hand((X(700),33,494),(X(725),46,584),s=.965,curl=.21,thin=1.045,splay=1.9,sk=skin,dark=tan)
    for p in c.P.parts:
        if not p.name.startswith(('arm','hand','finger','thumb')):
            continue
        x,d,y = R.art(np.asarray(p.v))
        if p.name.startswith('arm'):
            p.line *= smoothstep(496,487,y)
            continue
        if p.name.startswith('hand'):
            p.line *= smoothstep(497,508,y)
        sign = np.sign(x-g.cx)
        u = np.abs(x-g.cx) - (X(700)-g.cx) - (y-494)*.28
        v = d-33-(y-494)*.14
        angle = .74*smoothstep(494,539,y)
        if p.name.startswith('thumb'):
            x -= sign*5.5*smoothstep(510,546,y)
        cs,sn = np.cos(angle),np.sin(angle)
        x += sign*((cs-1)*u-sn*v)
        d += sn*u+(cs-1)*v
        p.v = R.P(np.stack([x,d,y],1))
        nx,nd,nz = np.asarray(p.n).T
        p.n = np.stack([cs*nx+sign*sn*nd,cs*nd-sign*sn*nx,nz],1).astype(F32)


def trousers(g,cloth,pants,shade,skin,hip,leg,crotch):
    F,c,X,R = g.F,g.c,g.X,g.R
    m = F.pic(pants,shade,parts=('pelvis','leg'),tol=.14,no=(cloth,skin),
              side=lambda x,d,y:d,edge=2.2,mask=g.both([(532,493),(595,493),(595,576),(532,576)],'B'))
    F.pants(m,hip,[(y,X(x),w,d,r,r) for y,x,w,d,r in leg],crotch,sag=(857,19))
    F._bvh = {}
    pocket = [(541,518),(588,513),(590,551),(567,568),(541,557)]
    mat = c.flat(pants,R.line('B',g.q(pocket+[pocket[0]]),'#201d1c',1.5,both=True,smooth=False))
    F.patch('back_pocket',g.q(pocket),1.9,('pelvis','leg'),mat,'pants',ang=180,grid=7,rnd=1.6,line=.36)
    # 斜插袋的袋口包边和嵌线，跟着骨盆和大腿一起弯。
    u = g.cx+np.array([62,65,69,74,79,83],float)
    y = np.array([507,514,521,527,532,536],float)
    P,N = F.drop(('pelvis',),u,y)
    F.strip('pocket_welt',P+N*1.1,5.1,2.3,c.flat(pants),'pants',out=N,n=14,line=.26)
    F.strip('pocket_stitch',P+N*2.5,1.35,1.1,c.flat('#211d1b'),'pants',out=N,n=14,line=.15)
    derby(g,(X(576),-17),23,-57,93,col='#93694c',dark='#593d30',hi='#c29470',sole='#51392c',lace='#472e22')


def baggage(g):
    # 旅行包与同款背包共用袋身。肩部比原配方高，带子随肩线抬起，胸前另加横袢。
    pack(g)
    R,c,cx,F = g.R,g.c,g.cx,g.F
    for p in c.P.parts:
        if p.name in ('shoulder','shoulder_r'):
            x,d,y = R.art(np.asarray(p.v))
            y -= smoothstep(250,224,y)*np.interp(d,[-75,-50,-20,4,30],[0,6,11,13,8])
            k = smoothstep(220,251,y)*smoothstep(360,337,y)*smoothstep(0,33,d)
            sign = np.sign(x-cx)
            mid = np.interp(y,[230,245,266,305,340],[58,62,67,73,76])
            x += sign*(k*.29*(np.abs(x-cx)-mid)+4*smoothstep(274,229,y))
            d += k*1.4+4*smoothstep(266,241,y)*smoothstep(4,28,d)
            p.v = R.P(np.stack([x,d,y],1))
            p.skin = c.flat('#967358',R.line('F',g.q([(571,225),(581,274),(585,348)]),
                           '#523823',1.65,both=True),shade=.32)
    F._bvh = {}
    u = np.linspace(cx+58,cx+78,12)
    P,N = F.drop(('shoulder',),u,np.full_like(u,273))
    ok = np.isfinite(P[:,0])
    g.T.strap('pad_loop',list((P+N*1.8)[ok]),11,3.6,'#b18c6c','chest',list(N[ok]),n=12,both=True)
    # 加深外袋沿，拉片和皮标略凸出袋面。
    for p in c.P.parts:
        if p.name == 'outer':
            path = [(448,396),(448,434),(454,447),(476,451),(511,452)]
            p.skin.layers.append(R.line('B',g.q(path),'#55382a',1.5,both=True))
        if p.name in ('pull','label'):
            x,d,y = R.art(np.asarray(p.v))
            p.v = R.P(np.stack([x,d-2.5,y],1))
        if p.name == 'bedroll':
            p.skin.layers += [R.area('B',g.q(path),'#815a3b',both=True,smooth=False,alpha=.64)
                              for path in [[(449,219),(486,213),(465,219)],[(455,205),(478,200),(467,205)]]]


def build():
    c = Cast('tourA',tex=int(os.environ.get('ECHO_TEX',2048)),side=533)
    c.skin(SKIN,TAN)
    c.body(chin=215,eye=136,hw=47,hd=2,sh=(609,-11,273),el=(646,-6,381),
           wr=(700,33,494),tip=(725,46,584),hip=(560,575),knee=(570,-3,719),
           ankle=(576,-17,910),waist=449,crotch=578,nb=229,rarm=29,rleg=43)
    g = G(c)
    head(g)
    shirt(g)
    sleeves(g)
    hip = [(466,74,57,55,2.2),(495,84,62,62,2.3),(526,91,64,67,2.3),
           (546,94,63,66,2.35),(575,93,56,59,2.35)]
    leg = [(590,561,45,0,55),(609,562,45,0,54),(647,565,42,-1,51),(682,567,39,-2,47),
           (707,569,37,-3,45),(721,570,38,-4,44),(742,571,34,-8,41),(761,571,36,-12,43),
           (790,572,38,-18,44),(826,573,34,-21,41),(848,574,31,-20,38),(873,576,35,-18,40),
           (887,575,31,-17,37),(903,577,33,-17,39),(916,577,32,-17,39)]
    trousers(g,BLUE,PANTS,'#343131',SKIN,hip,leg,578)
    baggage(g)
    for p in c.P.parts:
        assert np.isfinite(p.v).all() and np.isfinite(p.n).all(), p.name
    limp(c.P.body)
    clean(c,'face','beard','moustache','neck','shirt','placket','lapel','collar','sleeve','arm','roll','hand',
          'cap','leg','pelvis','back_pocket','bedroll','loop','leash','outer','cover','side_bag',
          'buckle','chest_strap','clip','adjuster','label','shoulder')
    return g.done()
