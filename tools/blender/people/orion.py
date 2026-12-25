# Orion，向后梳的银发、窄颏短须、磨旧的长风衣和两条皮带。
import os
import numpy as np
from kit.cast import Cast
from kit.base import rgb, F32, smoothstep
from kit.fine import pch
from people.scientist import G, clean, revers, vshirt, armseam
from people.fit_champ import Tails, limp
from people.gale import portrait, hair, turn_hands

SKIN, GRAY = '#ebbd9c', '#c4bebb'
CLOTH, DARK, INK = '#645951', '#453b36', '#2d2420'
LINEN, LEATHER, BRASS = '#d9d0c3', '#885e46', '#bf9971'


def head(g):
    profile = [(66,36,49,-31,0),(82,46,64,-45,0),(95,50,76,-46,0),
               (110,50,79,-46,0),(122,48,81,-46,0),(129,47,77,-45,1),
               (135,46,74,-44,3),(142,46,74,-42,6),(150,44,73,-40,11),
               (159,42,72,-34,16),(163,41,72,-31,14),(166,41,72,-28,5),
               (169,40,72,-24,1),(173,39,71,-19,0),(178,38,70,-14,0),
               (182,37,68,-10,0),(188,34,66,-3,0),(193,29,66,9,0),
               (200,21,63,24,0),(206,12,57,36,0)]
    ear = [(470,588),(453,521),(427,484),(399,474),(376,487),(361,519),
           (361,567),(379,608),(402,645),(435,667),(459,654)]
    beard = [(0,0,67,184,0,57,210),(.16,9,66,186,11,54,209),
             (.26,16,62,192,18,49,206),(.4,22,59,181,27,42,199),
             (.57,31,48,174,36,30,191),(.73,40,32,165,41,17,183),
             (.85,45,18,140,42,6,176),(1,43,7,122,37,-4,167)]
    whiskers = [(-1,72,170,3,3),(5,73,171,4,4),(13,71,171,4,4),
                (18,67,173,4,4),(22,62,178,4,4),(24,58,184,2,2)]
    portrait(g,profile,(1026,1137,10.25,1140,1905,1715,3),ear,SKIN,beard,whiskers,GRAY)
    H = hair(g,[(48,10,36,1,19),(56,29,57,17,15),(64,46,80,34,12),
                (76,54,89,44,10),(91,58,87,51,9),(105,59,85,53,7),
                (119,56,81,52,5),(134,52,77,51,3),(148,48,73,48,1),
                (161,45,70,47,0),(174,40,65,42,0),(183,33,63,36,0)],
             [(0,90),(14,88),(28,87),(42,91),(53,111,-2),(63,115),(71,135,-3),
              (78,123),(89,120),(101,125),(110,149),(119,173,.8),(127,165),
              (137,176,1),(146,172),(159,180,.7),(167,176),(180,181,.8)],
             '#c6c0bd','#928680',(0,20))
    # 分缝偏右，额前一长一短。两侧的碎发从耳上向后翻。
    def lock(points,w,h,n=(0,1,0)):
        H.flick('sweep',points,w,h,nrm=n,n=14,root=.78,soft=True)
    lock([(10,66,78),(-7,87,76),(-24,95,88),(-30,92,114)],19,13)
    lock([(10,68,76),(23,81,82),(32,76,94),(33,72,111)],12,9)
    lock([(15,36,72),(6,44,56),(-11,40,51),(-24,22,43)],30,18)
    lock([(10,54,76),(23,58,60),(22,48,51),(12,32,44)],20,13)
    lock([(-7,55,76),(-25,48,64),(-39,32,68),(-56,12,62)],24,18)
    for s in (-1,1):
        for j in range(2):
            lock([(37*s,47,75+j*20),(51*s,24,90+j*18),
                  (56*s,-3,101+j*16),((64-j*6)*s,-32,106+j*19)],20,13)
        lock([(36*s,-15,142),(43*s,-21,162),(48*s,-22,177)],14,10)


def coat(g):
    c,F,R,X = g.c,g.F,g.R,g.X
    T = [(193,40,21,43,2),(204,57,30,53,2),(215,72,39,60,2.1),
         (226,97,46,68,2.15),(236,118,52,73,2.2),(249,124,56,77,2.25),
         (272,116,63,80,2.25),(313,106,76,81,2.3),(342,102,85,80,2.3),
         (381,100,86,77,2.4),(415,99,85,73,2.4),(432,102,85,75,2.4),
         (451,99,82,74,2.4),(473,104,87,77,2.4),(520,115,91,85,2.35),
         (571,127,96,93,2.3),(620,135,101,99,2.25),(691,146,109,105,2.25),
         (751,152,114,110,2.2)]
    op = [(193,33),(220,40),(243,41),(291,37),(355,35),(396,37),
          (450,41),(501,47),(563,54),(646,64),(720,72),(781,78)]
    tilt = lambda d,y:smoothstep(488,751,y)*np.interp(d,[-110,-54,0,60,114],[5,-6,-16,6,29])
    g.top(T)
    c.neck(r=34,chest=51,up=46,to=310)
    ta = Tails(g,T,op,[(190,0),(614,0),(750,11)],tilt,th=4,n=39)
    def rect(l,t,r,b):
        return [(l,t),(r,t),(r,b),(l,b)]
    masks = g.both(rect(539,200,615,381))+g.both(rect(559,432,656,588))
    masks += [('B',rect(432,425,588,477)),('S',rect(460,430,637,593))]
    for x,y in [(564,389),(570,445),(577,501),(585,561)]:
        masks += g.both(rect(x-9,y-9,x+9,y+9))
    m = F.pic(CLOTH,DARK,'#837367',parts=('coat',),tol=.135,no=(LEATHER,LINEN,SKIN),mask=masks)
    def seams(ctx,cur):
        x,d,y = R.art(ctx.pos)
        e = np.abs(x-c.cx)
        t = abs(e-pch(op,y,1)-5)
        k = smoothstep(1.35,.32,t)*(d>0) + smoothstep(1.3,.3,e)*(d<0)
        grain = np.sin(x*.075+y*.074+d*.084+1.8*np.sin(.046*y))
        speck = np.sin(2.2*d+1.7*y+np.sin(x*1.9)) * np.sin(x*.37+y*.24)
        wear = smoothstep(560,770,y)*np.clip(.26+.29*grain+.26*speck,0,1)
        hem = y-750-tilt(d,750)
        k = np.maximum(k,smoothstep(1.8,.4,abs(hem+7)))
        col = cur+(rgb('#a38a70')-cur)*wear[:,None]*.45
        return (col+(rgb(INK)-col)*k[:,None]*.87).astype(F32)
    m.layers.append(seams)
    # 肩胛处一条过肩缝，前襟右边留扣眼。
    m.layers += [R.line('B',g.q([(512,298),(552,299),(589,304),(617,309)]),
                         INK,1.7,both=True,taper=.03),
                 R.line('F',g.q([(581,316),(600,317),(616,317)]),INK,1.6,both=True,taper=.03)]
    for x,y in [(556,389),(562,444),(569,501),(578,562)]:
        m.layers.append(R.line('F',g.q([(x,y+1),(x+11,y-1)]),INK,1.9,taper=.08))
    ta.build('coat',m,np.unique(np.r_[np.linspace(194,270,12),np.linspace(270,750,37)]),'#382f2b',inner=16)
    # 内衬、开领衬衣和门襟。
    shirt = F.pic(LINEN,'#ac9e92',views='F',parts=('shirt',),no=(SKIN,CLOTH),tol=.135,
                  mask=[('F',rect(502,270,522,462))])
    vshirt(g,[(220,7),(260,11),(340,15),(445,19),(475,20)],
           [(0,292),(7,277),(15,253),(27,247),(36,239),(56,217)],466,shirt,half=58)
    F.patch('placket',g.q([(505,298),(520,276),(518,464),(505,464)]),1.4,('shirt',),
            c.flat(LINEN,R.line('F',g.q([(506,300),(506,460)]),'#77675d',1.25,taper=.02)),
            'coat',both=False,grid=7,line=.27)
    for i,y in enumerate([309,365,421]):
        g.button('pearl'+str(i),X(512),y,('placket',),3.2,2,'#f3e4ce','#645043','coat')
    # 领口围着颈根折进去，内领两片盖住衬衣和肩膀之间的空隙。
    a = np.linspace(.50,np.pi,26)
    def neck(w,f,y,h):
        return np.stack([g.cx+w*np.sin(a),f*np.cos(a),y+h*np.cos(a)],1)
    F.add(R.loft('inner_collar',[neck(*q) for q in [(31,38,217,30),(35,42,216,28),
          (40,44,219,28),(47,46,224,30),(53,47,235,27),(46,42,237,27)]],
          c.flat('#e3d6c5'),closed=False,cap0=False,line=.28),'chest',both=True)
    # 后领竖起，前领折向肩，两片驳头在胸前收尖。
    revers(g,[[(552,42,264),(552,43,257),(554,44,249),(574,43,239),(608,36,252)],
              [(552,34,245),(552,35,226),(553,36,216),(572,31,221),(594,21,230)],
              [(550,12,219),(551,10,201),(553,8,187),(566,6,198),(582,-3,218)],
              [(544,-21,203),(545,-22,182),(548,-27,173),(558,-34,188),(570,-39,209)],
              [(530,-38,201),(532,-43,175),(535,-44,164),(541,-50,178),(545,-53,198)],
              [(511.5,-41,202),(511.5,-49,174),(511.5,-51,159),(511.5,-55,177),(511.5,-56,195)]],
            '#6c6056',DARK,INK,n=45)
    lap = [(554,249),(599,277),(589,305),(566,348),(550,393),(547,367),(549,301)]
    line = R.line('F',g.q([(558,259),(591,280),(577,310),(559,349),(550,388)]),INK,1.4,both=True,smooth=False)
    F.patch('lapel',g.q(lap),3.2,('coat',),c.flat('#786c60',line,R.line('F',g.q([(577,280),(586,284)]),INK,1.4,both=True)),'coat',grid=6,rnd=1,bev=1,puff=1.2)
    for i,(x,y) in enumerate([(459,389),(454,444),(448,501),(438,562)]):
        g.button('button'+str(i),X(x),y,('coat_r',),6.1,3.4,'#907057',INK,'coat')
    # 背面的短袢与两粒扣子。
    F.patch('tab',g.q([(445,447),(453,435),(569,435),(578,447),(570,458),(454,458)]),
            4,('coat','coat_r'),c.flat('#67584d',R.line('B',g.q([(452,454),(511,459),(570,454)]),INK,1.6)),'coat',ang=180,both=False)
    g.button('tab_btn',X(460),446,('tab',),5,2.5,'#93735a',INK,'coat',ang=180,both=True)
    P = [g.above(('coat',),X(x),-5,2.8) for x in [576,587,599,610,620]]
    F.strip('epaulette',[p for p,n in P],19,3,c.flat('#6b5d51'),'chest',
                    out=[tuple(n) for p,n in P],n=12)
    g.T.blob('epstud',P[1][0],(5,5,2.8),c.flat('#94755b'),'chest',both=True)


def belts(g):
    c,F,T,X,R = g.c,g.F,g.T,g.X,g.R
    # 两条带子在大衣里面。下方斜带从右胯向左下走。
    old = c.T
    g.top([(430,81,64,59,2.4),(470,86,65,61,2.4),(514,94,70,66,2.4),(540,97,69,69,2.4)])
    for i,(y,s) in enumerate([(460,0),(498,-.28)]):
        name = 'belt'+str(i)
        T.girdle(name,c.flat(LEATHER,R.band('u',.15,.22,DARK),R.band('u',.78,.85,DARK)),
                 lambda x,d:y+s*(x-g.cx),11,t=4,mode='coat')
        x = [-1,-6][i]
        T.frame(name+'_buckle',(X(511.5+x),72+i*5,y+x*s),(1,0,s),(s,0,-1),
                16,12,2,BRASS,'coat',bar=False)
        F.strip(name+'_pin',[(g.cx+x+t,74+i*5,y+(t+x)*s) for t in [-16,-9,-4]],
                3,2,c.flat(BRASS),'coat',both=False,n=6)
        for j,a in enumerate([24,35]):
            F.patch(name+'_keeper'+str(j),[(g.cx+t,y+b+t*s) for t,b in [(a,-11),(a+5,-11),(a+5,11),(a,11)]],
                    2.6,(name,),c.flat('#724e3a'),'coat',grid=4,both=False)
    c.T = old
    # 外带露出一小段，斜裁的末端穿入挂袋的皮袢下。
    a = np.linspace(.91,2.03,19)
    rr = [T.wrap(449+9*np.cos(a)+v,a,r) for v,r in
          [(-12,-2),(-12,4),(-10,5),(10,5),(12,4),(12,-2)]]
    F.add(R.loft('outer_belt',rr,c.flat('#674635'),closed=False,line=.45),'coat',both=True)
    # 侧袋沿大衣表面绕到胯旁，袋底做厚，翻盖另外包边。
    for name,poly,th,on,col in [
            ('loop',[(575,440),(586,438),(594,496),(586,526),(576,512)],4,'coat','#785440'),
            ('pouch',[(588,489),(615,482),(633,562),(630,573),(600,581),(593,574)],14,'coat',LEATHER),
            ('flap',[(594,489),(622,482),(631,515),(627,523),(602,526),(598,522)],5,'pouch','#966a4d')]:
        mat = c.flat(col,R.line('F',g.q(poly+[poly[0]]),INK,1.5,both=True,smooth=False))
        if name=='pouch':
            mat.layers.append(R.line('F',g.q([(600,510),(606,548),(610,578)]),'#553623',1.6,both=True))
        F.patch(name,g.q(poly),th,(on,),mat,'coat',puff=2,grid=5,rnd=3,flat_=.45)
    T.frame('loop_ring',g.seat('loop_ring',X(585),503,('loop',),2)[0],(.96,-.46,.08),(-.13,0,-1),7,10,1.65,BRASS,'coat',both=True,bar=False)
    g.button('catch',X(616),514,('flap',),4,2,BRASS,DARK,'coat',both=True)
    g.button('rivet',X(583),503,('loop',),3,2,BRASS,DARK,'coat',both=True)


def sleeves(g):
    F,c,X = g.F,g.c,g.X
    st = [((623,239),(614,296),-13,23),((636,243),(605,325),-15,34),
          ((644,256),(604,350),-17,42),((653,295),(606,371),-16,43),
          ((666,338),(613,392),-11,41),((675,375),(619,407),-9,42),
          ((683,400),(621,422),-6,43),((681,414),(626,433),-3,39),
          ((688,438),(630,455),6,41),((692,463),(637,478),15,40),
          ((697,489),(642,504),26,38),((702,523),(647,537),39,36),
          ((699,527),(651,538),40,32),((693,524),(656,534),40,25)]
    m = F.pic(CLOTH,DARK,'#877668',parts=('sleeve',),tol=.14,no=(SKIN,),edge=2,
              mask=g.both([(631,475),(710,465),(710,514),(640,525)]))
    m.layers.append(armseam(g,INK))
    F.tube('sleeve',g.S(st),m,'sleeve',n=30,rows=36,cap0=True,cap1=True)
    band = [((697+t*.2+w,482+t),(641+t*.2-w,497+t),26+t*.38,38+w,7)
            for t,w in [(0,-3),(0,3),(3,4),(20,4),(23,3),(23,-4)]]
    F.tube('wristband',g.S(band),c.flat('#706155'),'arm')
    F.patch('strap_tip',g.q([(661,491),(691,484),(697,503),(668,511),(657,504)]),
            2.4,('wristband',),c.flat('#796b5c'),'arm',grid=5)
    g.button('wrist_btn',X(684),496,('strap_tip',),4.3,2.3,'#9a8262',DARK,'arm',both=True)
    g.T.hand((X(675),40,529),(X(676),60,618),s=1,thin=1.06,curl=.36,splay=1.26,sk=SKIN)
    turn_hands(g,675,529,40,.01,.22,.57)


def legs(g):
    X,F,T,c = g.X,g.F,g.T,g.c
    m = F.pic('#403c39','#282729',parts=('leg','pelvis'),tol=.12,no=(CLOTH,LEATHER),views='F')
    pl = [(452,80,62,56,2.35),(485,87,63,60,2.35),(523,94,67,67,2.35),
          (551,96,65,65,2.35),(563,97,61,63,2.35)]
    leg = [(581,562,48,0,57),(611,566,45,1,54),(665,577,41,0,50),
           (706,585,38,-2,47),(725,586,41,-3,47),(744,586,37,-8,45),
           (770,586,35,-13,42),(797,587,41,-16,48),(813,587,37,-17,45),
           (828,588,31,-18,38),(853,588,26,-18,31),(866,588,23,-18,28)]
    F.pants(m,pl,[(y,X(x),w,d,r,r) for y,x,w,d,r in leg],570)
    T.workboot((X(589),-18),turn=30,shift=12,col='#48433f',dark='#292425',
               sole='#251f1e',cuff='#514a44',lace='#28211f',ink='#1d1917',
               cuffs=False,ey=(866,913),w=27,up=840)
    a = np.linspace(0,2*np.pi,36,endpoint=False)
    def ring(y,w):
        return np.stack([X(588)+w*np.sin(a),-18+(w+8)*np.cos(a),y+4*np.cos(a)],1)
    F.add(g.R.loft('boot_fold',[ring(y,w) for y,w in [(821,27),(815,35),(818,36),
            (849,37),(855,36),(855,25)]],c.flat('#514a45'),line=.5),'pants',both=True)
    P = [g.seat('instep',X(x),y,('boot',),2)[0] for x,y in [(570,919),(580,915),(590,912),(600,910),(610,911)]]
    F.strip('instep',P,13,4,c.flat('#594e45'),'foot',n=14)
    T.frame('shoe_buckle',P[-2]+[0,3,0],(1,-.45,-.2),(-.2,0,-1),6,7,1.3,BRASS,'foot',both=True)


def build():
    c = Cast('orion',tex=int(os.environ.get('ECHO_TEX',2048)),side=505,cx=511.5)
    c.skin(SKIN,'#be8066')
    c.body(chin=210,eye=135,hw=46,hd=10,sh=(623,-13,265),el=(652,-6,405),
           wr=(675,40,529),tip=(676,60,618),hip=(561,559),knee=(585,-2,720),
           ankle=(589,-18,910),waist=452,crotch=570,nb=219,rarm=31,rleg=46,gait=.78)
    g = G(c)
    head(g)
    coat(g)
    belts(g)
    sleeves(g)
    legs(g)
    limp(c.P.body)
    clean(c,'face','beard','hair','moustache','neck','coat','lapel','sleeve','pelvis','leg','shirt','boot')
    return g.done()
