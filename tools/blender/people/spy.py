# 探子。红帽下的斜刘海、圆镜、卷袖和带铺盖卷的旅行包。
import os
import numpy as np
from kit.cast import Cast
from kit.base import F32, rgb, smoothstep
from kit.locks import Hair
from kit.fine import sup
from people.scientist import G, glasses, clean, armseam, revers, derby
from people.fit_champ import limp

GREEN, OLIVE, INK = '#bdc89f', '#84916e', '#49533c'
SKIN, PANTS = '#ffdab9', '#555559'
TAN, LEA, BAG, METAL = '#bc9b79', '#795540', '#986e50', '#8e8377'


def head(g):
    c = g.c
    c.ear_pts = [(x*.9,y*.9) for x,y in [
        (439,435),(454,423),(478,426),(501,441),(521,472),(524,523),(510,551),
        (489,553),(464,541),(443,514),(432,487),(431,455)]]
    c.face_hd(eyes=((782,1292),(1294,1292)),chin=1967,dx=25.2,s_eye=946,s_chin=1403)
    c.egg(crown=64,hw=55,f=64,b=64,mid=124)
    W = [(83,44,59,51),(102,56,76,64),(118,58,77,66),(131,59,76,67),
         (145,60,73,65),(157,57,62,64),(170,53,58,57),(180,49,56,51),
         (192,42,50,43),(204,33,45,36)]
    H = Hair(c,W,light='#705d70',dark='#443443',ink='#291e2b')
    # 去掉帽檐和镜腿，头发和帽子分别取色。
    def pt(v,x,y):
        a,b = H.xy(v,x,y)
        return c.cx+a,b
    edge = {'F':[(0,474),(237,498),(475,391),(746,463),(822,500),(1000,468)],
            'S':[(0,473),(367,360),(686,291),(1000,321)],'B':[(0,448),(520,509),(1000,448)]}
    c.hair_hd((455,137),fit=False,nape=207,
              sub={v:[[pt(v,*p) for p in points+[(1100,-50),(-50,-50)]]] for v,points in edge.items()},
              seeds={v:pt(v,x,y) for v,x,y in [('F',219,542),('S',336,453),('B',532,571)]})
    c.head(extra=[H.sideburn([(579,364),(547,431),(528,502),(495,439),(452,419),(399,498),(380,389)]),
                  c.R.area('F',[(c.cx+x,y) for x,y in [(-55,95),(55,95),(52,132),(0,119),(-54,133)]],
                           '#a76354',alpha=.26,soft=2)])
    c.ears(cy=161,k=.92,fwd=6)
    H.tuck(147,190,amt=10)
    E = [(-68,126),(-49,140,1),(-38,120),(-27,109),(-21,105),
         (-4,128,0),(0,114),(10,132,0),(14,109),(23,124,0),(26,113),(47,135,0),
         (54,131),(63,154,0),(69,141),(80,142),(91,150),(105,153),(113,173),
         (123,191,1),(130,185),(136,201,2),(144,194),(150,204,1),(158,196),(165,201,1),
         (178,197),(190,201,1),(203,195),(210,203,1),(218,192),(227,199,1),(235,184),
         (241,191,1),(249,163),(258,151),(270,146),(282,142),(288,145)]
    H.mass([('t' if o else 'v','A',a,y,*o) for a,y,*o in E],rows=12,low=4,crown=(0,0))
    # 帽檐下刘海整体向画面右侧扫。发根收进帽圈，末端错开眉尾。
    H.flick('bang_middle',[(-18,65,99),(-11,74,111),(-1,77,125),(13,74,135)],24,8,root=.9,line=.38)
    H.flick('bang_left',[(-25,60,100),(-20,71,113),(-13,74,125),(-3,75,134)],14,7,root=.8)
    H.flick('bang_right',[(6,68,99),(10,75,111),(16,74,120),(22,71,129)],13,8,root=.85)
    for s in (-1,1):
        H.flick('tuft',[(s*48,6,120),(s*56,7,128),(s*63,6,135),(s*73,5,141)],20,15,root=.7)
        H.flick('nape',[(s*34,-24,164),(s*41,-25,178),(s*42,-24,192),(s*46,-24,198)],16,15,low=True)
    g.F._bvh = {}
    glasses(c,g.F,26,153,18.8,18.9,r=1.18,sq=2.02,col='#39292a',hi='#806057',
            clear=1,wrap=6,bridge=2.5,hinge=-3,back=3,ear=-6,hair=('hair_top',))
    g.T.cap((0,121),[(-2,63,78,74),(9,63,78,75),(22,61,72,74),(38,57,68,70),
                      (51,50,60,62),(64,38,45,45),(71,24,30,30),(74,13,16,17)],
            76,th=14,brim=(46,99,121),hair='#503e4a',col='#ce5b50',dark='#98372f',
            ink='#642729',under='#963b39',btn='#ca5246',back=(23,29),eyes=False,rowst=(.85,),bh=(2,8))


def shirt(g):
    F,c,R,X = g.F,g.c,g.R,g.X
    T = [(222,32,29,47,2),(229,47,34,54,2),(239,72,40,62,2.1),(252,96,45,66,2.2),
         (267,97,48,69,2.2),(290,90,55,70,2.25),(325,82,61,69,2.3),(359,80,62,66,2.35),
         (390,78,62,63,2.35),(418,81,65,65,2.3),(442,78,64,63,2.3),(463,83,69,68,2.35),
         (484,86,71,73,2.4),(517,90,75,75,2.4),(539,91,76,76,2.4)]
    opening = [(222,25),(239,22),(254,15),(278,1),(286,.3),(470,.3),(485,3),(520,10),(539,14)]
    def tilt(d,y):
        return smoothstep(270,222,y)*np.interp(d,[-52,0,33],[-10,-4,2])+smoothstep(447,517,y)*np.interp(d,[-76,0,75],[6,-13,18])
    mask = g.both([(530,222),(611,222),(611,435),(532,358)]) + [('B',g.q([(390,205),(630,205),(630,480),(390,480)])),
            ('F',g.q([(477,215),(546,215),(546,313),(477,313)])), ('F',g.q([(502,290),(521,290),(521,535),(502,535)]))]
    m = F.pic(GREEN,OLIVE,parts=('shirt',),mask=mask,no=(SKIN,LEA,BAG,PANTS),tol=.14,edge=2)
    m.layers.append(R.band('y',190,278,GREEN,soft=6))
    F.coat('shirt',T,m,222,516,rows=40,n=60,open=opening,lining=OLIVE,lip=5,
           tilt=tilt,mode='coat',back=(c.flat(OLIVE),303,4))
    c.neck(r=21.5,chest=42,up=44,to=296)
    revers(g,[[(527,39,257),(529,41,253),(531,43,249),(538,44,246),(556,39,267)],
               [(535,30,247),(536,32,236),(540,34,227),(549,34,240),(555,31,251)],
               [(539,7,235),(540,7,219),(542,7,212),(549,6,222),(553,6,234)],
               [(535,-23,233),(538,-24,215),(539,-27,207),(546,-33,216),(552,-39,226)],
               [(525,-36,229),(526,-38,211),(527,-41,204),(531,-46,213),(535,-51,222)],
               [(511.5,-40,227),(511.5,-43,209),(511.5,-45,203),(511.5,-51,211),(511.5,-55,219)]],
            GREEN,OLIVE,ink=INK,th=1.9)
    seam = [(504,293),(504,466),(506,482),(496,531)]
    mat = c.flat(GREEN,R.line('F',g.q(seam),INK,1.4,taper=.01,both=True))
    F.patch('placket',g.q([(505,286),(511,278),(518,268),(519,285),(519,469),(505,469)]),
            2.15,('shirt',),mat,'coat',both=False,rnd=1,grid=7,line=.36)
    F._bvh = {}
    F.strip('stitch',[(x,float(c.at(x,y))+2.8,y) for x,y in
            [(X(504),294),(X(504),339),(X(504),392),(X(504),437),(X(504),467),(X(499),493),(X(489),530)]],
            1.15,1.2,c.flat(INK),'coat',both=False,n=30,line=.18)
    for i,y in enumerate((289,333,376,421,465)):
        g.button('button%d'%i,X(512),y,('placket',),r=3.55,t=2.4,col='#ddd8ac',dark=INK,mode='coat')
    pocket = [(537,313),(578,312),(576,356),(561,363),(538,357)]
    lid = [(536,310),(579,310),(578,323),(561,331),(536,324)]
    for name,poly in [('pocket',pocket),('flap',lid)]:
        F._bvh = {}
        mat = c.flat(GREEN,R.line('F',g.q(poly+[poly[0]]),INK,1.35,taper=.01,both=True,smooth=False),shade=.23)
        F.patch(name,g.q(poly),2,('shirt','pocket') if name=='flap' else ('shirt',),mat,
                'chest',rnd=1.6,grid=6,line=.35,puff=.8)
    F._bvh = {}
    g.button('stud',X(560),321,('flap',),r=2.9,t=1.5,col='#dcd9ae',dark=INK,both=True,mode='chest')


def sleeves(g):
    F,c,X = g.F,g.c,g.X
    st = [((596,250),(591,295),-10,20),((610,253),(591,321),-12,29),
          ((621,269),(592,343),-13,34),((631,299),(594,357),-12,36),
          ((642,318),(599,369),-11,36),((649,340),(606,381),-9,35),
          ((661,357),(616,396),-6,34),((662,371),(620,404),-3,32),
          ((669,386),(624,413),1,31)]
    m = F.pic(GREEN,OLIVE,parts=('sleeve',),no=(SKIN,LEA,BAG,TAN),edge=2,tol=.16)
    m.layers.append(armseam(g,INK,y1=356))
    F.tube('sleeve',g.S(st),m,'sleeve',n=32,rows=28,cap0=True)
    roll = [((660,376),(619,396),-3,26),((666,373),(617,399),-2,32),
            ((673,379),(622,414),1,35),((675,387),(627,418),5,34),
            ((680,399),(630,425),8,33),((679,404),(636,429),10,27),((674,403),(640,423),10,22)]
    F.tube('roll',g.S(roll),F.pic(GREEN,OLIVE,parts=('roll',),no=(SKIN,BAG,LEA),tol=.15,edge=2),
           'arm',n=32,rows=16,cap1=True)
    arm = [((671,394),(637,414),7,20),((679,410),(643,431),11,22),
           ((688,433),(655,450),17,21),((699,457),(671,474),24,18),
           ((708,477),(682,491),30,16),((715,494),(689,504),35,16)]
    F.tube('arm',g.S(arm),c.flat(SKIN,g.R.band('y',380,424,'#e9aa8c',soft=4)), 'arm',n=24,rows=13)
    g.T.hand((X(700),33,493),(X(725),46,573),s=.91,curl=.14,thin=1.05,splay=1.58,sk=SKIN,dark='#dd9f7f')
    for p in c.P.parts:
        if p.name.startswith(('arm','hand')):
            y = g.R.art(np.asarray(p.v))[2]
            p.line *= smoothstep(495,488,y) if p.name.startswith('arm') else smoothstep(495,504,y)

    # 让掌心略朝前，手腕在袖口内保持原位。
    for p in c.P.parts:
        if not p.name.startswith(('hand', 'finger', 'thumb')):
            continue
        x,d,y = g.R.art(np.asarray(p.v))
        sign = np.sign(x-g.cx)
        u = np.abs(x-g.cx) - (X(700)-g.cx) - (y-493)*.30
        v = d-33-(y-493)*.16
        angle = .76*smoothstep(493,539,y)
        cs,sn = np.cos(angle),np.sin(angle)
        x += sign*((cs-1)*u-sn*v)
        d += sn*u+(cs-1)*v
        p.v = g.R.P(np.stack([x,d,y],1))
        nx,nd,nz = np.asarray(p.n).T
        p.n = np.stack([cs*nx+sign*sn*nd,cs*nd-sign*sn*nx,nz],1).astype(F32)


def legs(g):
    F,c,X = g.F,g.c,g.X
    m = F.pic(PANTS,'#38383e',parts=('pelvis','leg'),tol=.14,no=(GREEN,LEA,SKIN),
              side=lambda x,d,y:d,edge=2.2)
    hip = [(464,69,54,52,2.2),(493,79,60,60,2.3),(525,85,61,65,2.3),(543,87,59,63,2.35),(563,87,53,56,2.35)]
    leg = [(579,557,42,0,52),(605,559,40,0,51),(646,561,37,-1,47),(689,563,33,-2,44),
           (710,564,34,-4,43),(723,564,33,-5,42),(735,565,30,-8,39),(754,566,31,-14,41),
           (780,567,33,-19,42),(814,568,30,-21,39),(848,569,27,-20,36),(869,570,31,-19,38),
           (882,570,30,-18,37),(893,571,27,-17,36),(902,571,30,-17,36),(915,572,29,-17,36)]
    F.pants(m,hip,[(y,X(x),w,d,r,r) for y,x,w,d,r in leg],565,sag=(857,20))
    derby(g,(X(572),-17),22,-58,87,col='#464441',dark='#2c2b2c',hi='#74716d',sole='#34312f')


def pack(g):
    F,T,R,c,cx = g.F,g.T,g.R,g.c,g.cx
    # 主袋紧贴背弧。袋底比肩部宽，后面另叠一只扁袋。
    def sack(name,table,mat,both=False,n=36):
        a = np.linspace(0,2*np.pi,n,endpoint=False)
        rows = []
        for y,x,w,d,r in table:
            co,sn = sup(a,3.8)
            rows.append(np.stack([cx+x+w*sn,d+r*co,y+0*a],1))
        F.add(R.loft(name,rows,mat,cap0=True,cap1=True,line=.54),'chest',both=both)
    sack('pack',[(234,0,57,-95,22),(240,0,71,-98,36),(256,0,77,-105,45),
                 (298,0,82,-111,47),(354,0,86,-112,51),(421,0,88,-111,52),
                 (455,0,83,-110,50),(471,0,73,-109,44),(476,0,56,-110,33)],
         c.flat('#886047',R.band('y',448,481,'#644533',soft=9)))
    sack('outer',[(357,0,56,-168,12),(364,0,68,-172,20),(395,0,70,-174,22),
                  (428,0,69,-174,22),(442,0,67,-174,21),(451,0,63,-173,19),
                  (458,0,53,-172,15),(460,0,36,-171,11)],
         c.flat(BAG,R.band('y',447,476,LEA,soft=3)),n=28)
    T.lid('outer_lid',(cx,-165,357),(1,0,0),(0,-1,0),[(0,4),(17,1),(30,5),(35,16),(35,36)],
          lambda s:65+5*np.sin(s*2),lambda u:-6*u**8,BAG,'chest',m=17,rows=7)
    for x in (46,-46):
        c.box('pull',cx+x,407,-194,4.6,13,6,c.flat(LEA),mode='chest',back=True,rnd=1.4)
    T.lid('cover',(cx,-95,227),(1,0,0),(0,-1,0),[(0,6),(31,8),(56,24),(66,52),(69,79)],
          lambda s:72+5*s,lambda u:-16*u**4,'#a57c5d','chest',m=21,rows=11)
    c.box('label',cx,283,-164,16,8,4,c.flat('#684730',R.band('y',276,278,'#493226',soft=.6)),mode='chest',back=True,rnd=1.6)
    sack('side_bag',[(347,83,10,-112,23),(355,87,15,-113,32),(377,89,17,-114,34),
                     (432,88,18,-114,33),(451,85,16,-114,29),(458,82,11,-114,22)],
         c.flat('#92674b',R.band('y',439,465,LEA,soft=5)),True,n=22)
    T.lid('side_lid',(cx+85,-114,345),(0,1,0),(1,0,0),[(0,10),(14,3),(21,8),(24,20),(24,34)],
          lambda s:30+2*s,lambda u:-5*u**4,BAG,'chest',both=True,m=11,rows=7)
    c.box('side_tab',cx+105,386,-114,5,13,5,c.flat(LEA),mode='chest',yaw=90,both=True,rnd=1)
    T.blob('side_snap',(cx+110,-114,371),(2,3.7,3.7),c.flat(TAN),'chest',both=True)
    # 铺盖卷横向放样，两端露出盘起来的布边，两道皮带勒住中段。
    a = np.linspace(0,2*np.pi,34,endpoint=False)
    def ring(x,r):
        return np.stack([cx+x+0*a,-101+np.sin(a)*r*1.12,220+np.cos(a)*r+x*x*.00042],1)
    rows = [(-101,28),(-99,32),(-93,35),(-76,35),(-58,31),(-50,29),(-42,31),
            (-26,33),(0,34),(26,33),(42,31),(50,29),(58,31),(76,35),(93,35),(99,32),(101,28)]
    F.add(R.loft('bedroll',[ring(x,r) for x,r in rows],c.flat(TAN,R.band('y',234,266,'#927154',soft=1.6),
                 R.area('B',g.q([(446,214),(452,220),(480,224),(469,221)]),'#896747',both=True,smooth=False)),
                 cap0=True,cap1=True,line=.55),'chest')
    t = np.linspace(0,5*np.pi,65)
    r = 3+1.6*t
    F.strip('spiral',list(zip(cx+101+0*t,-101+1.1*r*np.cos(t),224+r*np.sin(t))),
            2.8,2.8,c.flat('#694c38'),'chest',out=(1,0,0),n=74,both=True,line=.22)
    F.add(R.loft('loop',[ring(x,r) for x,r in [(42,30),(43,33),(45,34),(56,34),(58,33),(58,30)]],
                 c.flat(LEA,R.line('B',g.q([(468,184),(468,255)]),'#533e31',1.4,both=True)),line=.36),'chest',both=True)
    T.strap('leash',[(cx+50,d,y) for d,y in [(-132,232),(-146,247),(-161,268),(-168,290),
            (-167,308),(-164,323),(-164,340),(-165,350)]],13.5,4,LEA,'chest',(0,-1,0),both=True,tip=2)
    T.frame('buckle',(cx+50,-167,318),(1,0,0),(0,0,1),8.6,8.5,1.9,METAL,'chest',both=True)
    T.pads([(cx+x,d,y) for x,d,y in [(52,-80,241),(50,-60,230),(51,-42,226),(54,-17,227),
            (56,4,230),(58,23,236)]],[(cx+x,y) for x,y in [(61,246),(65,262),(69,285),(72,309),
            (73,333),(74,348),(75,357)]],[21,23,24,24,24,23,23,23,22,22,21,19,14],
            [(351,61,5),(366,65,5),(382,78,5),(402,94,5),(421,114,5),(431,133,6),(445,157,11)],
            [12]*7,jacket='shirt',col=LEA,tcol=LEA,off=4.2)
    # 肩带和束带的两条深色压线随皮带转向。
    def stitch(ctx,cur):
        v = np.abs(ctx.uv[:,1]-.5)
        k = smoothstep(.037,.01,np.abs(v-.125))
        return (cur*(1-.30*k[:,None])).astype(F32)
    seen = set()
    for part in c.P.parts:
        if part.name.startswith(('shoulder','leash')) and id(part.skin) not in seen:
            seen.add(id(part.skin))
            part.skin.layers.append(stitch)
    F._bvh = {}
    P,N = F.drop(('shirt',),cx+np.array([71,71,72,73,74,76]),[355,368,386,401,417,431])
    assert np.isfinite(P).all() and (np.linalg.norm(N,axis=1) > .9).all()
    T.strap('adjuster',list(P+N*7),11,3.4,LEA,'chest',list(N),both=True,tip=2)
    T.frame('adjuster_clip',P[1]+N[1]*11,(.67,-.75,0),(0,0,-1),7,8.6,1.8,'#726354','chest',both=True)
    # 横带的两端埋进肩垫，卡扣偏在画面右边。
    P = [(cx+x,float(c.at(cx+x,298))+6.5,298) for x in np.linspace(-68,68,19)]
    T.strap('chest_strap',P,12,3.8,LEA,'chest',(0,1,0),n=27)
    d = float(c.at(cx+23,298))+7
    c.box('clip',cx+24,298,d,12,8,5,c.flat('#5b5248'),'chest',rnd=1.4)
    c.box('catch',cx+27,298,d+4,7,5,2,c.flat(METAL),'chest',rnd=1)
    T.strap('strap_end',[(cx+14,d+4,298),(cx+6,d+7,299),(cx-4,d+9,307)],
            10,3,LEA,'chest',(0,1,0),n=8)


def build():
    c = Cast('spy',tex=int(os.environ.get('ECHO_TEX',2048)),side=528)
    c.skin(SKIN,'#db9e80')
    c.body(chin=215,eye=150,hw=45,hd=6,sh=(604,-11,276),el=(641,-6,380),
           wr=(701,34,495),tip=(725,46,573),hip=(557,563),knee=(564,-3,718),
           ankle=(572,-17,910),waist=449,crotch=565,nb=234,rarm=27,rleg=39)
    g = G(c)
    head(g)
    shirt(g)
    sleeves(g)
    legs(g)
    pack(g)
    for part in c.P.parts:
        assert np.isfinite(part.v).all() and np.isfinite(part.n).all(), part.name
    limp(c.P.body)
    clean(c,'neck','shirt','placket','collar','sleeve','arm','roll','hand','cap','leg','pelvis',
          'bedroll','loop','leash','outer','cover','side_bag','buckle','chest_strap','clip',
          'adjuster','label','shoulder')
    return g.done()
