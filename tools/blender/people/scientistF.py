# 女科学家。按正面量脸和偏髻，白大褂后中线开衩，裤脚露出脚踝。
import os
import math
import numpy as np
from kit.cast import Cast
from kit import school
from kit.locks import Hair, Bit
from kit.base import F32, rgb, smoothstep
from people.fit_champ import Tails, limp
from people.scientist import G, glasses, armseam, clean, revers, vshirt
from people.mom import lock

SKIN, LT, DK = '#ffddc4', '#aa7b59', '#633f30'
WH, WD, INK = '#f6f7fa', '#c4cad6', '#747481'
MINT, SHADOW = '#c8e3d4', '#91afa3'
SLATE, DARK = '#434d59', '#2f3542'


def portrait(g):
    c,F,R,cx = g.c,g.F,g.R,g.cx
    c.face_hd(eyes=((810,1188),(1300,1187)),chin=1830,dx=24.6,s_eye=1110,s_chin=1693)
    # 正脸的下巴尖短而圆，末端几圈向两侧放开一点。
    c._rows = [(y,w*(1+.12*smoothstep(188,201,y)),*other) for y,w,*other in c._rows]
    c.ear_pts = [(x*.9,y*.9) for x,y in [(534,523),(511,499),(483,489),(460,502),(446,528),(444,560),
                 (458,604),(478,638),(510,658),(535,647),(543,612)]]
    c.egg(crown=49,hw=58,f=65,b=61,mid=107)
    W = [(43,5,8,5),(44,13,17,12),(47,22,27,21),(52,32,39,34),(59,42,50,44),
         (68,51,60,52),(79,58,66,58),(90,62,68,62),(103,65,68,64),(117,66,67,64),
         (126,65,65,62),(136,60,63,59),(146,54,58,54),(154,49,51,50),(165,43,48,43),
         (176,34,43,36),(186,26,38,29)]
    H = Hair(c,W,light=LT,dark=DK,ink='#3a211a')
    def uv(v,u,y):
        x,h = H.xy(v,u,y)
        return cx+x,h
    mask = {'B': [(298,798),(336,575),(439,490),(535,487),(661,589),(700,866)],
            'S': [(50,487),(258,471),(323,614),(421,725),(150,806)]}
    c.hair_hd((482,77),fit=False,nape=181,
              sub={v:[[uv(v,*p) for p in pts]] for v,pts in mask.items()},seeds={v:uv(v,x,y) for v,x,y in
              [('F',432,213),('S',429,235),('B',520,261)]})
    H.light = rgb(LT)
    # 分缝在画面偏右，长刘海向左扫，尖端单独贴在额前。
    E = [('v','A',a,y) for a,y in [(-72,135),(-59,128),(-47,122),(-35,116),(-21,110),
         (-15,105),(-12,115),(4,101),(13,90),(19,95),(27,103),(39,112),(51,121),(64,132),
         (73,141),(82,133),(95,130),(106,139),(115,155),(130,166),(150,175),
         (179,179),(210,175),(230,167),(245,155),(254,139),(266,129),(278,133)]]
    E[5] = ('t','A',-14,118,-1.8)
    c.head(extra=[R.area('F',H.shadow(E)[0],'#d6997f',alpha=.36,soft=.8,nmin=-.5,smooth=False),
                  H.sideburn([(627,356),(613,554),(567,564),(529,504),(482,486),(443,526),
                              (464,617),(482,658),(387,744),(266,485)])]); H.brow(50)
    c.ears(cy=149,k=.95,fwd=6)
    H.tuck(134,177,amt=10)
    # 前面自己画、线照原画描。发片贴着额头放，刘海里面补一层：不然从侧前方看进分缝里是一个黑洞
    ln = [(1.8,.9,[(601,335),(600,290),(602,245)]), (1.7,.85,[(290,485),(340,400),(400,300),(460,232)]),
          (1.9,.85,[(245,520),(238,430),(262,330),(340,230),(430,175),(520,163),(585,190)]),
          (1.5,.8,[(345,480),(420,440),(490,380),(545,290),(560,262)]), (1.3,.7,[(455,480),(510,430),(560,350),(598,270)]),
          (1.4,.7,[(200,360),(260,280),(330,215),(370,195)]), (1.8,.85,[(615,205),(680,225),(740,310),(770,420),(770,500)]),
          (1.2,.65,[(735,500),(680,420),(640,340),(620,280)]), (1.4,.7,[(830,420),(810,320),(770,240)]),
          (1.2,.6,[(440,110),(530,112),(590,160)]), (1.1,.6,[(610,190),(650,165),(720,190)])]
    H.mass(E,crown=(7,1),rows=16,bulge=1.6,clear=(('face',),1.8),lining=(20,c.flat(DK)),
           skin=H.satin(LT,DK,hy=85,gloss=.13,front=70,ink='#4f2e20',lines=ln,low=False,grain=.35,keep=True))
    # 分缝一侧隆起，另一侧的额发压低，鬓发尖逐渐变细。
    x,d,y = R.art(H.p.v)
    y += smoothstep(82,44,y)*(3*np.exp(-((x-cx-19)/6)**2)+4*smoothstep(7,40,x-cx))
    H.p.v = R.P(np.stack([x,d,y],1))
    def silk(ctx,cur):
        u,v = ctx.uv.T
        k = .51+.12*np.cos(math.tau*3*v)+.32*np.exp(-((u-.36)/.09)**2)
        return (rgb(DK)+(rgb('#c69368')-rgb(DK))*k[:,None]).astype(F32)
    mat = c.flat(LT,silk,shade=.21)
    def curl(name,P,w,t,normal=(1,0,0)):
        p = lock(c,name,[(cx+x,d,y) for x,d,y in P],w,t,mat,n=19,nrm=normal,line=.38)
        ring = p.v[:18*15].reshape(18,15,3)
        avg = ring.mean(1,keepdims=True)
        ring[:] = avg+(ring-avg)*np.linspace(1,.34,18)[:,None,None]**1.1
    curl('sweep',[(-32,29,78),(-51,32,89),(-65,24,108),(-70,17,125),(-67,13,137)],13,7)
    for sign in (1,-1):
        curl('tendril',[(sign*x,d,y) for x,d,y in [(46,29,107),(49,28,129),(48,28,148),
             (52,27,168),(51,24,186),(47,22,196),(40,21,202)]],15,9)
    bun(g,mat,H)
    F._bvh = {}
    glasses(c,F,25,143,18.1,17.5,r=.72,clear=.8,sq=2.04,col='#524139',hi='#ae9784',wrap=9,
            bridge=2.8,hinge=-3,back=2,ear=-5,hair=('tendril','hair_top'))


def bun(g,mat,H):
    c,F,R,cx = g.c,g.F,g.R,g.cx
    # 髻子轴线斜向后下方。外层盘起的一圈沿斜轴扭转。
    O = np.array([cx+35,-60,174])
    axis = np.array([.49,-.72,.49])
    axis /= np.linalg.norm(axis)
    u = np.cross(axis,[0,0,1])
    u /= np.linalg.norm(u)
    v = np.cross(axis,u)
    a = np.linspace(0,math.tau,36,endpoint=False)
    plane = np.outer(np.sin(a),u)+np.outer(np.cos(a),v)
    ring = [O+axis*t+r*plane for t,r in [(-33,14),(-30,19),(-26,20),(-23,19),(-21,15)]]
    F.add(R.loft('band',ring,c.flat('#a7988b'),cap0=True,cap1=True,line=.35),'head')
    rr = []
    for f in np.linspace(-1.43,1.43,18):
        k = 1+.05*np.cos(5*a+3*f)*math.cos(f)
        rr.append(O+axis*math.sin(f)*29+plane*(k*29*math.cos(f))[:,None])
    # 背图里的发髻在正中，侧图偏上。取色相对髻心，避开灰发圈。
    crop = Bit(c,{'B':[(353,660),(397,592),(492,555),(571,575),(644,643),(638,717),
                         (572,784),(504,797),(411,762)],
                  'S':[(124,584),(199,529),(237,523),(275,610),(343,683),(314,743),
                       (233,774),(147,739),(119,687)]},inset=6)
    bx,by = H.xy('B',502,673)
    sx,sy = H.xy('S',228,651)
    def spiral(ctx,cur):
        x,d,y = R.art(ctx.pos)
        q = np.stack([x,d,y],1)-O
        h = np.clip(q@axis/29,-1,1)
        theta = np.arctan2(q@v,q@u)
        phi = np.arccos(h)
        z = 2*theta+9*phi+.8*np.sin(3*theta+2*phi)
        k = .47+.12*np.sin(z)+.075*np.cos(2*z)-.42*np.exp(-((np.sin(z/2)/.18)**2))
        k += .27*np.exp(-((phi-.85)/.25)**2)*np.maximum(0,-np.sin(theta))
        base = rgb('#4a2f26')+(rgb('#b78863')-rgb('#4a2f26'))*k[:,None]
        rear = crop.at('B',cx+bx-q[:,0]*1.02,by+q[:,2]*.86)
        side = crop.at('S',cx+sx+q[:,1]*.83,sy+q[:,2]*.9)
        mix = smoothstep(.3,.88,np.abs(ctx.nrm[:,0]))[:,None]
        return (.28*base+.72*(rear+(side-rear)*mix)).astype(F32)
    F.add(R.loft('chignon',rr,c.flat(LT,spiral,shade=.16),cap0=True,cap1=True,line=.46,dense=1.8),'head')
    lock(c,'wisp',[(cx+x,d,y) for x,d,y in [(48,-55,155),(60,-51,155),(67,-53,163),(67,-58,181)]],
         8,5,mat,n=12,line=.29)


def coat(g):
    c,F,R,X,q = g.c,g.F,g.R,g.X,g.q
    T = [(207,33,21,40,2),(215,49,27,45,2),(224,66,33,51,2),(233,84,39,56,2),
         (243,96,44,61,2.1),(253,97,49,63,2.15),(270,93,56,65,2.2),(292,88,65,66,2.25),
         (317,85,71,65,2.3),(340,84,70,63,2.3),(367,81,65,61,2.3),(395,80,62,60,2.3),
         (424,84,64,65,2.3),(455,91,67,72,2.3),(484,98,70,78,2.3),(512,103,73,82,2.25),
         (544,108,76,86,2.2),(579,113,79,89,2.15),(625,119,82,91,2.1),(676,123,86,92,2.1)]
    gap = [(207,23),(230,31),(265,35),(308,36),(345,35),(380,35),(405,36),(450,38),
           (487,41),(525,44),(577,48),(635,52),(696,54)]
    def tilt(d,y):
        return smoothstep(511,676,y)*np.interp(d,[-95,-54,0,37,83],[-14,-15,-12,3,15])
    g.top(T)
    c.neck(r=21,to=305,chest=44,up=44)
    def pale(x,d,y,n,o):
        k = smoothstep(.15,-.35,-n[:,1])*.62
        return o+(rgb(WH)-o)*k[:,None]*(o.mean(-1,keepdims=True)>.62)
    mask = g.both([(541,211),(622,211),(618,356),(537,385)]) + g.both([(541,375),(579,375),(579,525),(541,525)])
    mask += g.both([(575,460),(632,460),(630,571),(576,571)]) + [('S',[(460,455),(596,455),(596,592),(460,592)])]
    J = F.pic(WH,WD,parts=('jacket',),tol=.14,no=(MINT,SHADOW,SLATE),mask=mask,post=pale,edge=2.6)
    J.layers.append(R.line('F',q([(548,356),(548,405),(552,492),(561,604),(566,688)]),
                           '#636573',1.65,both=True,taper=.02))
    J.layers.append(R.line('B',q([(512,213),(512,352),(512,437),(512,590)]),'#979ca8',1))
    tails = Tails(g,T,gap,[(200,0),(581,0),(616,4),(670,12)],tilt,th=3.6,n=39)
    levels = np.linspace(208,676,47)
    tails.build('jacket',J,levels, '#a6afbf')
    # 每排包含前后各两个包边点。里衬不描边，避免抬腿时黑线穿出后摆。
    outer = len(levels)*(tails.n+4)
    for piece in c.P.parts:
        if piece.name in ('jacket','jacket_r'):
            piece.line = piece.line * (np.arange(len(piece.v)) < outer).astype(F32)
    # 里面是开了短 V 领的薄荷色衬衫，前襟扣在画面左侧。
    m = F.pic(MINT,SHADOW,views='F',parts=('blouse',),no=(WH,SKIN),tol=.14,
              mask=[('F',q([(502,277),(519,277),(519,448),(502,448)]))])
    m.layers.append(R.line('F',q([(511,282),(515,299),(514,365),(516,436)]),'#53645b',1.1,taper=.01))
    m.layers.append(R.line('F',q([(514,283),(526,258),(528,244),(541,237)]),
                           '#62877c',1.1,both=True,taper=.05))
    vshirt(g,[(217,5),(250,6),(290,9),(335,10),(402,9),(448,8)],
           [(0,283),(6,271),(13,257),(16,243),(24,238),(34,222),(50,218)],448,m,half=50,name='blouse')
    F._bvh = {}
    for i,y in enumerate([295,331,368,407]):
        g.button('pearl%d'%i,X(509),y,('blouse',),r=3,t=1.5,col='#e3f1e8',dark='#6b8078',mode='coat')
    # 窄立领接到领口斜边，两片大驳领沿胸围曲面压住它。
    F.roll('neckband', [((X(528),30,243),(X(528),40,256)),((X(540),17,227),(X(545),24,243)),
           ((X(539),-7,208),(X(548),-8,226)),((X(531),-26,198),(X(538),-33,215)),
           ((X(511.5),-32,193),(X(511.5),-40,210))],c.flat(MINT),t=3,n=34,fuzz=0)
    revers(g, [[(549, 35.5, 264), (549, 37, 260.5), (550, 39.5, 254), (559, 41, 262), (578, 31, 253)],
               [(548, 27, 254), (547.5, 27.5, 244), (549.5, 29, 241.5), (561, 29, 244), (573.5, 22, 245)],
               [(545.5, 8, 240), (544.5, 7.5, 226), (546.5, 6.5, 219.5), (556.5, 3, 224.5), (565.5, -1.5, 231)],
               [(537.5, -21, 232), (537, -23.5, 211), (539.5, -26.5, 202), (549, -34, 210), (556.5, -41, 220.5)],
               [(525, -33, 228), (526, -36.5, 207), (528.5, -40.5, 197), (535, -46, 206.5), (540.5, -47, 217.5)],
               [(511.5, -36, 226), (511.5, -39.5, 205), (511.5, -43, 194.6), (511.5, -47.5, 205), (511.5, -48, 216.5)]], '#fafbfd', WD)

    F._bvh = {}
    lapel = [(547,243),(558,260),(579,276),(573,296),(559,337),(548,379),(546,357),(548,316)]
    F.patch('lapel',q(lapel),2.6,('jacket',),c.flat('#fbfbfd',R.line('F',q(lapel+[lapel[0]]),
            INK,1.1,both=True,smooth=False),shade=.17),'coat',rnd=1,bev=1,grid=5,line=.46)
    details(g)


def details(g):
    c,F,R,X,q = g.c,g.F,g.R,g.X,g.q
    F._bvh = {}
    chest = [(571,312),(591,312),(591,354),(586,363),(565,361),(564,338)]
    F.patch('pocket',q(chest),2,('jacket',),c.flat('#eef1f7',R.line('F',q([(568,322),(591,322)]),INK,1),
            R.line('F',q(chest+[chest[0]]),INK,1.2,smooth=False)),
            'coat',both=False,rnd=2,grid=5,line=.4)
    F._bvh = {}
    for name,x,y0,y1,width,col in [('pen',584,296,314,5,'#5d5b59'),('clip',586,304,324,2.3,'#aba9a2')]:
        pts = [g.seat(name,X(x),y,('pocket','jacket'),2.2) for y in np.linspace(y0,y1,6)]
        F.strip(name,[p for p,n in pts],width,width,c.flat(col),'coat',out=tuple(pts[2][1]),n=10,
                both=False,sec=8,line=.27)
    # 斜着贴到身侧，袋口高出衣面。
    bag = [(526,475),(574,478),(580,551),(570,563),(538,564),(523,552)]
    def stitch(ctx,cur):
        x,d,y = R.art(ctx.pos)
        a = math.radians(39)
        u = np.abs(x-g.cx)*math.cos(a)-d*math.sin(a)+511.5
        dist = np.minimum(np.abs(u-526),np.abs(u-574-.08*(y-478)))
        k = np.maximum(smoothstep(1.6,.5,dist),smoothstep(1.6,.45,np.abs(y-489-.055*(u-526))))
        return (cur+(rgb(INK)-cur)*k[:,None]*.86).astype(F32)
    F.patch('sidebag',q(bag),2.6,('jacket',),c.flat('#f3f4f7',stitch),
            'coat',ang=39,rnd=4,grid=7,puff=1.3,line=.45)
    for i,(x,y) in enumerate([(557,383),(559,441),(564,502)]):
        F._bvh = {}
        g.button('button%d'%i,X(x),y,('jacket',),r=4.7,t=2.7,col='#f2f1f5',dark='#858591',mode='coat')
        pts = [g.seat('hole',X(1023-x-j),y-j*.11,('jacket_r',),.65) for j in (-4,0,4)]
        F.strip('hole%d'%i,[p for p,n in pts],1.55,1,c.flat(INK),'coat',both=False,n=6,line=.13)


def sleeves(g):
    c,F,T,X,R = g.c,g.F,g.T,g.X,g.R
    st = [((592,239),(588,282),-9,19),((606,243),(589,308),-10,27),((613,250),(591,325),-11,31),
          ((620,270),(592,344),-12,34),((629,303),(594,360),-12,35),((640,339),(603,380),-11,35),
          ((646,362),(608,394),-9,33),((654,377),(613,416),-6,34),((656,390),(622,437),-3,32),
          ((666,409),(632,460),2,33),((678,439),(642,486),9,33),((690,468),(650,504),16,32),
          ((699,490),(653,513),21,31),((696,489),(656,510),20,28)]
    sv = F.pic(WH,WD,parts=('sleeve',),views='FB',tol=.15,no=(MINT,SKIN),edge=2.5)
    sv.layers.extend([armseam(g,INK,y1=331),R.band('u',.906,.911,'#a4a6af',soft=.3)])
    F.tube('sleeve',g.S(st),sv,'sleeve',n=34,rows=39,cap0=True)
    F.tube('lining',g.S([((694,485),(655,505),19,28),((695,489),(656,509),20,28),
           ((688,493),(662,506),20,20),((681,493),(669,504),20,13)]),
           c.flat('#b6beca'),'arm',n=24,cap1=True,line=.15)
    T.hand((X(676),20,500),(X(706),36,586),s=.89,curl=.24,thin=.97,splay=1.2,sk=SKIN,dark='#db9978')
    # 绕腕指轴缓缓转开手掌，拇指朝内，正面能看清指缝。
    for p in c.P.parts:
        if p.name.startswith(('hand','finger','thumb')):
            x,d,y = R.art(p.v)
            sign = np.sign(x-g.cx)
            u = np.abs(x-g.cx)-164.5-(y-500)*.35
            v = d-20-(y-500)*.185
            a = .73*smoothstep(500,500+42,y)
            sn,cs = np.sin(a),np.cos(a)
            x += sign*((cs-1)*u-sn*v)
            d += sn*u+(cs-1)*v
            p.v = R.P(np.stack([x,d,y],1))
            nx,nd,nz = p.n.T
            p.n = np.stack([cs*nx+sign*sn*nd,cs*nd-sign*sn*nx,nz],1).astype(F32)



def slacks(g):
    c,F,T,X,R = g.c,g.F,g.T,g.X,g.R
    pl = [(432,71,55,53,2.3),(454,77,57,57,2.3),(487,84,61,62,2.35),
          (518,89,61,66,2.35),(543,91,57,61,2.35)]
    g.top(pl)
    T.girdle('waist',c.flat(DARK,R.band('y',438,451,SLATE)),lambda x,d:444+.017*d,10,t=3,n=54)
    m = F.pic(SLATE,DARK,parts=('leg','pelvis'),views='FB',tol=.15,no=(WH,WD,SKIN),edge=2)
    def mute(ctx,cur):
        y = R.art(ctx.pos)[2]
        k = .7*smoothstep(735,650,y)+.16
        return (cur+(rgb(SLATE)-cur)*k[:,None]).astype(F32)
    m.layers.append(mute)
    m.layers.extend([R.line('F',g.q([(512,455),(512,548)]),'#1f242c',1.1),
                     R.line('F',g.q([(560,657),(560,723),(559,790),(558,895)]),DARK,1,both=True)])
    leg = [(563,559,43,1,53),(602,558,40,1,49),(648,557,36,1,45),(692,556,32,0,42),
           (711,556,30,-2,40),(726,556,31,-4,41),(744,556,29,-8,39),(778,556,30,-13,40),
           (813,555,28,-15,37),(854,554,26,-16,35),(889,554,25,-16,34)]
    F.pants(m,pl,[(y,X(x),w,d,r,r) for y,x,w,d,r in leg],550,end=4,sag=(848,10))
    # 鞋底沿用低跟鞋，鞋面从外沿折回脚背。鞋口前低后高，脚踝与鞋一起转向。
    school.loafer(T,(X(553),-15),17,-47,76,col='#805742',dark='#452f29',sole='#432d28',
                  hi='#ab8060',line='#38231f',h=9,wide=.98,vy=38,seam=False,top=61)
    c.P.parts[:] = [p for p in c.P.parts if p.name not in ('boot','boot_r')]
    turn = math.radians(17)
    def foot(u,w,y):
        return np.stack([X(553)+u*math.sin(turn)+w*math.cos(turn),
                         -15+u*math.cos(turn)-w*math.sin(turn),y+np.zeros_like(u)],1)
    a = np.linspace(0,math.tau,48,endpoint=False)
    sn,co = np.sin(a),np.cos(a)
    rr = [foot(d+r*co,w*sn,y) for y,d,w,r in [(869,0,17,24),(891,0,16,22),(906,0,15,20),
          (918,2,16,21),(929,5,17,24),(943,11,18,30),(955,14,18,33),(964,14,17,33)]]
    F.add(R.loft('ankle',rr,c.flat(SKIN),cap0=True,cap1=True,line=.39),'foot',both=True)
    # 贴合鞋底最外圈，鞋尖和后跟逐渐变圆。
    u = 29+58.6*co
    w = np.interp(u,[-30,-8,9,24,46,62,88],[18,19,18,19,23,25,25])
    w *= np.sqrt(np.clip(1-((np.maximum(0,np.abs(u-29)-34))/24.8)**2,0,1))
    w = w*np.sign(sn)+2.5*smoothstep(15,60,u)
    bottom = foot(u,w,974-3*smoothstep(59,88,u))
    widest = foot(u,w,957+7*smoothstep(57,88,u))
    rim = foot(7+31*co,18*sn,936+13*co+2*sn*sn)
    mid = widest*.68+rim*.32
    mid[:,2] -= 4
    rr = [bottom,widest,mid,mid*.54+rim*.46,rim,foot(7+29*co,16*sn,937+13*co+2*sn*sn),
          foot(7+28*co,15*sn,947+10*co)]
    def gleam(ctx,cur):
        x,d,y = R.art(ctx.pos)
        x = np.abs(x-g.cx)-41.5
        u = x*math.sin(turn)+(d+15)*math.cos(turn)
        w = x*math.cos(turn)-(d+15)*math.sin(turn)
        h = np.exp(-((u-70-.26*w)/3.8)**2-((w-11)/6)**2)*.52
        h += np.exp(-((u-74)/5)**2-((w+10)/9)**2)*.37
        return (cur+(rgb('#c79469')-cur)*h[:,None]).astype(F32)
    leather = c.flat('#805842',gleam,R.band('u',.84,1,'#4f3026',soft=.3),
                     R.band('y',966,980,'#62402d',soft=2),shade=.28)
    F.add(R.loft('pump',rr,leather,line=.46),'foot',both=True)


def build():
    c = Cast('scientistF',tex=int(os.environ.get('ECHO_TEX',2048)),side=511)
    c.skin(SKIN,'#e6a68b')
    c.body(chin=202,eye=138,hw=46,hd=0,sh=(599,-10,263),el=(633,-7,389),wr=(676,20,500),
           tip=(706,36,586),hip=(558,547),knee=(556,-4,717),ankle=(553,-15,910),
           waist=443,crotch=550,nb=220,rarm=25,rleg=40,gait=.82)
    c.opt['contact'].update(cast=9,band=2.2,ink=1.7,cover=8)
    g = G(c)
    portrait(g)
    coat(g)
    sleeves(g)
    slacks(g)
    limp(c.P.body)
    clean(c,'jacket','sleeve','lapel','pocket','neck','collar','leg','pelvis','blouse','sidebag','boot','ankle')
    return g.done()
