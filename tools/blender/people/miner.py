# 矿工。正面定年龄、发色和工作服，侧图只量起伏。女款共用安全帽、手套和工装裤的做法。
import os
import math
import numpy as np
from kit.cast import Cast
from kit.base import rgb, smoothstep, F32
from kit.fit import smooth3
from people.scientist import G, clean, armseam, revers
from people.fit_champ import limp
from people.grunt import crop

SKIN, TAN, SHADE, SEAM = '#f5c39d', '#ad8566', '#79503c', '#4e352a'
PANTS, BRASS, BELT = '#444b51', '#a6a29a', '#593e2c'
DARK, STEEL = '#2e292a', '#77736d'


def portrait(g):
    c = g.c
    c.face_hd(eyes=((782,1296),(1256,1296)), chin=2035, dx=23.35, s_eye=1256, s_chin=1954)
    c.ear_pts = [(x*900/512,y*900/512) for x,y in [
        (253,331),(245,305),(234,291),(219,285),(207,292),(201,306),(203,325),
        (215,347),(232,367),(245,370),(253,365),(252,349)]]
    # 正面胡根沿下颌长，颊侧留稀。额角补短鬓。
    base = c.head
    def bearded(extra):
        for i in range(16):
            x = 3+i*2.46
            y = np.interp(x,[3,12,23,31,40],[221,219,210,202,183])
            size = 3.1+1.45*math.sin(i*5.3)
            extra.append(g.R.line('F',[(g.cx+x,y),(g.cx+x+1.2,y-size)],'#6a4030',.98,
                                  both=True,alpha=.66,taper=.26,nmin=.18))
        extra.append(g.R.area('S',[(g.cx+d,y) for d,y in [(4,124),(41,120),(32,154),(24,162),(19,145),(2,140)]],
                              '#493127',nmin=-.2))
        def face_only(layer):
            def apply(ctx,cur):
                d = g.R.art(ctx.pos)[1]
                return (cur+(layer(ctx,cur)-cur)*smoothstep(14,29,d)[:,None]).astype(F32)
            return apply
        return base(extra=extra[:1]+[face_only(layer) for layer in extra[1:-1]]+extra[-1:])
    c.head = bearded
    c.egg(crown=64, hw=56, f=61, b=56, mid=127)
    rows = [(80,45,49,50),(99,54,60,60),(117,59,64,64),(134,59,65,64),
            (149,56,63,60),(167,51,59,56),(180,46,52,48),(192,37,46,36),(204,30,41,30)]
    edge = [(48,116),(57,130),(64,159,-1),(72,143),(84,141),(99,147),
            (110,167),(119,180),(129,187,1),(137,182),(145,188,1),(154,184),
            (162,188,1),(170,184),(176,187,1),(180,185)]
    crop(g, rows, [(-38,109),(0,105),(38,109)],edge,'#684437','#362521','#a06644',164)
    c.head = base


def helmet(g, lady=False):
    c, F, R, cx = g.c, g.F, g.R, g.cx
    gold, edge, rubber = '#f5bb47', '#945420', '#454245'
    a = np.linspace(0, 2*np.pi, 60, endpoint=False)
    s, co = np.sin(a), np.cos(a)
    def ring(w,f,b,y,tilt):
        return np.stack([cx+w*s, np.where(co>0,f,b)*co, y-tilt*co],1)
    def enamel(ctx,cur):
        x,d,y = R.art(ctx.pos)
        k = .38*np.exp(-((x-cx+40)/7)**2-((y-72)/13)**2)*smoothstep(6,37,d)
        k += .26*smoothstep(.38,.93,ctx.nrm[:,2])
        return (cur+(rgb('#fffbd5')-cur)*k[:,None]).astype(F32)
    # 帽壳、前长后短的外檐和沿帽顶延伸的加强筋。
    shape = [(60,66,65,132,7),(67,74,72,130,9),(67,74,72,116,9),(65,72,71,100,8),
             (62,69,68,89,7),(57,64,63,79,6),(49,56,55,68,5),(38,44,44,59,4),
             (25,31,31,53,2),(13,17,17,50,1)]
    F.add(R.loft('shell',[ring(*p) for p in shape],c.flat(gold,enamel,shade=.24),
                 cap0=True,cap1=(cx,0,49),line=.56), 'head')
    brim = [(63,69,69,122,10),(68,78,73,121,10),(71,88,78,125,9),
            (74,98,82,130,8),(74,99,82,133,8),(72,96,80,134,8),(60,62,62,131,8)]
    F.add(R.loft('brim',[ring(*p) for p in brim],c.flat('#ffc855',enamel,
                 R.band('u',.68,1,edge,soft=.02)),line=.45), 'head')
    path = [(cx,d,y) for d,y in [(66,105),(62,79),(48,60),(32,50),(14,47.2),(0,47),
                                  (-14,47.2),(-32,50),(-51,64),(-64,84),(-68,110)]]
    ridge = F.strip('crest',path,31,6,c.flat('#ffcb55',enamel),'head',
            out=[(0,d,(y-115)) for _,d,y in path],n=29,both=False,sec=8,line=.47)
    # 顶面做平，远看减面后仍保留帽顶高度。
    x,d,y = R.art(np.asarray(ridge.v))
    ridge.v = R.P(np.stack([x,d,np.maximum(y,46.35)],1))
    F.strip('rib',[(cx+32,d,y) for d,y in [(46,81),(39,70),(25,60),(0,56.5),(-25,61),(-39,72),(-46,84)]],
                3.3,3,c.flat('#e4a031'),'head',out=(.42,0,-1),n=21,line=.33)
    band = [(63,71,70,114,12),(68,76,74,114,12),(68,76,74,112,12),
            (66,74,73,101,12),(65,72,70,100,12),(60,66,65,101,12)]
    F.add(R.loft('light_band',[ring(*p) for p in band],c.flat(rubber,shade=.22),line=.48),'head')
    c.box('clip',cx+43,108,52,7.3,8,9,c.flat(gold),'head',yaw=35,rnd=1.4,both=True)
    # 灯座、金属压圈和凸玻璃分别放样，灯芯用偏暖的象牙白。
    c.box('socket',cx,90,64,26,11,14,c.flat(DARK),'head',rnd=2)
    t = np.linspace(0,2*np.pi,36,endpoint=False)
    def disc(name,rings,col,shader=(),line=.28):
        rr = [np.stack([cx+r*np.sin(t),d+0*t,88-r*np.cos(t)],1) for r,d in rings]
        F.add(R.loft(name,rr,c.flat(col,*shader,shade=.13),cap0=True,cap1=True,
                     line=line,dense=2.1),'head')
    disc('lamp',[(17,62),(21,71),(21,82),(20,84)],'#28262a')
    disc('bezel',[(18,83),(18.6,85),(18,88),(16,89)],STEEL)
    disc('rim',[(15.8,87),(15.7,90),(14.6,91)],DARK)
    def glass(ctx,cur):
        x,d,y = R.art(ctx.pos)
        r = np.hypot(x-cx+1,y-88)
        k = .9*smoothstep(13,5,r)+.65*np.exp(-((x-cx+7)/2.8)**2-((y-81)/3.7)**2)
        return (cur+(1-cur)*k.clip(0,1)[:,None]).astype(F32)
    disc('lens',[(14,89),(14,91),(12,93),(8,94.5),(5,95)],'#ffe290',[glass],.15)
    # 后脑调节带。男款有贴颊带，女款正面只看见帽檐。
    p = np.linspace(1.22,2*np.pi-1.22,37)
    back = [(cx+(63 if lady else 58)*np.sin(u),(73 if lady else 63)*np.cos(u),140-13*np.cos(u)) for u in p]
    F.strip('ratchet',back,13,4,c.flat('#706968'),'head',
            out=[(np.sin(u),np.cos(u),0) for u in p],n=37,both=False)
    c.box('adjust',cx,153,-72 if lady else -62,11,8,6,c.flat('#494345'),'head',back=True,rnd=2)
    c.box('adjust_tab',cx,153,-77 if lady else -67,7,5,2,c.flat(STEEL),'head',back=True,rnd=1)
    if not lady:
        pts = [(cx+x,d,y) for x,d,y in [(55,27,120),(53,26,139),(50,25,158),
               (45,22,180),(39,23,197),(26,27,211),(10,33,222),(0,34,223)]]
        F.strip('chinstrap',pts,5.8,3.6,c.flat('#403639'),'head',out=(1,.35,.4),n=26,line=.33)


def patch(g,name,poly,on,col,t=2.4,ang=0,mode='coat',both=True,puff=.6,ink=SEAM):
    g.F._bvh = {}
    pts = g.q(poly)
    lines = [] if ang else [g.R.line('F',pts+[pts[0]],ink,1.35,both=both,taper=.01,smooth=False)]
    return g.F.patch(name,pts,t,on,g.c.flat(col,*lines,shade=.24),mode,ang=ang,
                     both=both,grid=6,rnd=1.8,bev=1,puff=puff,line=.45)


def shirt(g,vest=None):
    lady = vest is not None
    c,F,X,R = g.c,g.F,g.X,g.R
    col,dk = ('#ddc39b','#ab8b6b') if lady else (TAN,SHADE)
    waist = 459 if lady else 481
    tilt = lambda d,y: -10*smoothstep(245,218,y)*smoothstep(5,-45,d)
    if lady:
        vest(g,tilt)
    else:
        rows = [(221,34,30,44,2),(230,54,39,52,2),(241,80,45,61,2.1),
                (256,110,49,68,2.2),(271,118,54,76,2.25),(292,113,61,80,2.25),
                (325,106,70,81,2.3),(350,101,74,78,2.3),(382,94,76,74,2.35),
                (417,89,77,69,2.35),(449,97,80,75,2.35),(459,94,78,74,2.35),
                (470,84,69,67,2.35),(486,82,65,65,2.35)]
        mask = g.both([(530,215),(610,215),(610,382),(530,382)])+g.both([(550,368),(594,368),(594,475),(550,475)])
        mask += [('F',[(501,260),(524,260),(524,480),(501,480)]),('B',[(400,203),(624,203),(624,328),(400,328)]),
                 ('B',[(460,290),(563,290),(611,423),(611,480),(413,480),(413,423)])]
        cloth = F.pic(col,dk,parts=('shirt',),mask=mask,no=(BELT,SKIN,PANTS),tol=.18)
        cloth.layers.append(R.line('B',g.q([(411,295),(512,286),(612,295)]),SEAM,1.4))
        for view in ['F','B']:
            cloth.layers.extend([
                R.area(view,g.q([(521,422),(546,412),(575,397),(546,422)]),'#704830',alpha=.45,both=True),
                R.line(view,g.q([(527,465),(545,459),(558,450)]),SEAM,1.6,both=True,alpha=.65)])
        F.coat('shirt',rows,cloth,221,481,n=52,rows=32,open=[(221,28),(250,22),(283,1),(305,.4),(481,.4)],
               lining=dk,lip=6,tilt=tilt,mode='coat')
    c.neck(r=23 if lady else 29,chest=42 if lady else 47,up=48,to=296)
    if not lady:
        for i in range(2):
            arm = 1 if i else -1
            pts = [(g.cx+arm*x,d,y) for x,d,y in [(32,30,227),(25,42,246),(28,53,264),(15,56,273),(0,59,287)]]
            F.strip('fold'+str(i),pts,[6,9,10,7,2],3,c.flat('#896449'),'chest',n=16,both=False)
    patch(g,'placket',[(504,294),(519,282),(519,waist),(504,waist)],('shirt',),col,1.6,both=False)
    F._bvh = {}
    for i,y in enumerate([301,337,373,409,442] if lady else [301,347,394,439]):
        g.button('button%d'%i,X(512),y,('placket',),3.45,2.1,'#bda181' if lady else '#957057',SEAM,'coat')
    revers(g,[[(533,43,258),(533,44,255),(538,46,247),(553,45,255),(569,42,262 if lady else 271)],
              [(540,31,246),(541,33,235),(543,34,228),(555,36,237),(564,36,248)],
              [(542,9,236),(545,9,219),(547,9,210),(555,8,223),(561,6,236)],
              [(540,-26,230),(541,-29,217),(543,-32,205),(551,-38,215),(556,-43,228)],
              [(528,-38,228),(528,-43,211),(529,-45,199),(535,-50,210),(538,-54,224)],
              [(511.5,-43,226),(511.5,-46,208),(511.5,-49,197),(511.5,-54,207),(511.5,-58,220)]],
            col,dk,ink=SEAM,lift=2.6,n=43)
    if not lady:
        patch(g,'breast',[(543,316),(599,316),(597,370),(589,377),(551,376),(543,373)],('shirt',),col)
        patch(g,'flap',[(543,312),(599,312),(599,330),(570,340),(543,330)],('breast','shirt'),col,2.5)
        braces(g)
    else:
        patch(g,'underbag',[(534,300),(553,300),(552,359),(536,355)],('shirt',),col,1.6)


def braces(g):
    # 胸前两条带翻过肩膀，在背后汇成一条。扣环随带子贴在胸袋外侧。
    c,F,T,X = g.c,g.F,g.T,g.X
    F._bvh = {}
    names = ('shirt','breast','flap')
    points = [g.seat('s',X(x),y,names,o) for x,y,o in [
        (573,445,3),(574,423,3),(577,390,4),(579,374,4),(581,350,5),(582,326,4),
        (582,312,5),(582,295,4),(582,268,4),(581,251,4)]]
    points += [g.above(('shirt',),X(579),d,3.4) for d in [25,13,0,-14,-26,-37]]
    points += [g.seat('s',X(1023-x),y,('shirt',),3.4,180) for x,y in [(573,248),(560,263),(540,288),(525,309),(519,316)]]
    def strap(name,points,both=True):
        pos,norm = [smooth3(np.array(q),2) for q in zip(*points)]
        F.strip(name,list(map(tuple,pos)),19.5,4.4,c.flat(BELT),'coat',out=list(map(tuple,norm)),n=len(points)*2,sec=8,both=both)
    strap('brace',points)
    strap('stem',[g.seat('t',g.cx,y,'shirt',3.2,180) for y in [308,325,356,382,408,421]],False)
    patch(g,'join',[(491,303),(505,284),(519,284),(533,303),(523,326),(501,326)],('shirt','brace','brace_r','stem'),
          '#815e47',3.5,ang=180,both=False)
    F._bvh = {}
    for i,(x,y,w,h) in enumerate([(582,313,12,8.5),(573,437,10,4)]):
        pt,n = g.seat('slide',X(x),y,'brace',1.8)
        T.frame('slide%d'%i,tuple(pt),(1,-.42,0),(0,0,-1),w,h,1.7,BRASS,'coat',both=True,bar=False)
    pt,n = g.seat('slide',g.cx,414,'stem',1.5,180)
    T.frame('rear_slide',pt,(-1,0,0),(0,0,-1),12,7,1.7,BRASS,'coat',bar=False)
    for s in [-1,1]:
        q = [g.seat('rear',g.cx+s*v,y,'shirt',3.6,180)[0]
             for v,y in [(6,417),(13,434),(19,452),(21,467),(21,479)]]
        F.strip('fork'+str(s),q,7,3,c.flat(BELT),'coat',out=(0,-1,0),n=14,both=False)
        T.blob('fix'+str(s),q[-2],(5,2.6,6),c.flat(BRASS),'coat',n=10)
        pts = [g.seat('link',X(573+s*v),y,'shirt',4)[0] for v,y in [(6,439),(9,460),(5,467),(0,473)]]
        F.strip('link'+str(s),pts,4,3,c.flat('#786353'),'coat',n=10)
    g.button('pin',X(573),468,'shirt',5,4,BRASS,DARK,'coat',both=True)


def padding(g, lady):
    # 手背补强皮贴着手套表面缝，随手骨弯转。
    y = 516 if lady else 536
    F = g.F
    F._bvh = {}
    part = next(p for p in g.c.P.parts if p.name == 'hand')
    x,d,_ = g.R.art(np.asarray(part.v))
    a = np.deg2rad(60)
    u = (x-g.cx)*np.cos(a)-d*np.sin(a)+511.5
    mid = (u.max()+u.min())/2
    patch(g,'padding',[(mid-12,y),(mid+12,y),(mid+10,y+18),(mid-9,y+20)],('hand',),
          '#594f42' if lady else '#976337',1.4,60,'hand',puff=.25)


def sleeves(g,lady=False):
    c,F,X,T = g.c,g.F,g.X,g.T
    col,dk = ('#dfc6a5','#a27f65') if lady else (TAN,SHADE)
    sk = '#ffd0ae' if lady else SKIN
    if lady:
        stations = [(588,237,584,281,-11,20),(608,247,587,310,-12,31),(619,266,589,335,-13,35),
                    (632,299,596,364,-11,37),(643,328,601,380,-9,36),(658,354,607,400,-7,36),
                    (657,371,613,410,-5,33)]
        cuff = [(652,368,614,403,-6,32),(658,370,609,404,-4,37),(665,382,616,414,0,39),
                (665,390,618,417,2,36),(677,403,626,430,5,37),(674,410,631,430,6,33),(667,409,635,422,6,26)]
        arm = [(660,391,626,414,3,21),(668,404,632,425,8,22),(678,432,645,451,18,20),
               (690,470,664,484,30,17),(697,496,671,505,39,14)]
        gaunt = [(695,469,660,486,30,19),(702,467,656,485,30,26),(703,472,658,490,32,26),
                 (704,501,670,512,39,21),(702,507,673,517,41,18),(698,508,676,516,42,14)]
        wrist,tip = (X(687),40,505),(X(694),48,590)
    else:
        stations = [(609,247,601,301,-18,24),(630,258,603,333,-17,35),(642,274,606,364,-17,41),
                    (651,310,610,388,-16,43),(663,332,611,401,-13,41),(680,371,620,412,-8,42),
                    (679,390,626,426,-4,39)]
        cuff = [(674,387,625,418,-6,34),(686,389,621,420,-4,42),(690,404,627,432,0,42),
                (688,410,628,434,3,39),(696,425,631,449,6,40),(693,431,636,452,7,36),(684,425,642,444,7,30)]
        arm = [(680,411,637,433,4,27),(691,429,641,451,10,28),(696,456,651,472,22,25),
               (700,483,665,496,34,21),(704,518,670,526,44,18)]
        gaunt = [(701,481,662,495,34,22),(710,482,654,499,35,32),(710,487,656,504,37,32),
                 (711,521,667,531,44,25),(709,527,666,536,46,23),(703,530,671,535,47,18)]
        wrist,tip = (X(687),45,525),(X(698),52,620)
    def tube(name,st,mat,mode,n,rows):
        F.tube(name,g.S([((x,y),(u,v),d,h) for x,y,u,v,d,h in st]),mat,mode,n=n,rows=rows,cap0=True,cap1=True)
    mat = F.pic(col,dk,parts=('sleeve',),tol=.12,no=(sk,BELT,PANTS),views='F')
    for view in ['F','B']:
        dx,dy = (-18,-19) if lady else (0,0)
        mat.layers.append(g.R.area(view,g.q([(x+dx,y+dy) for x,y in [(619,316),(630,347),(636,377),(619,356)]]),
                                   dk,alpha=.52,both=True))
        mat.layers.append(g.R.area(view,g.q([(x+dx,y+dy) for x,y in [(627,399),(645,383),(666,377),(649,388)]]),
                                   dk,alpha=.65,both=True))
    mat.layers.append(armseam(g,SEAM,y1=343))
    tube('sleeve',stations,mat,'sleeve',26,23)
    fold = c.flat(col,g.R.band('u',.49,.53,dk,soft=.025,alpha=.78),
                  g.R.band('u',.8,.94,dk,soft=.04,alpha=.64),shade=.3)
    for view in ['F','B']:
        fold.layers.append(g.R.area(view,g.q([(x+dx,y+dy) for x,y in [(628,430),(651,410),(680,404),(654,413)]]),
                                    SEAM,both=True,alpha=.55))
    tube('roll',cuff,fold,'arm',24,12)
    tube('forearm',arm,c.flat(sk,g.R.band('u',0,.32,'#dc8966',soft=.035,alpha=.53)),'arm',20,10)
    if lady:
        patch(g,'arm_pocket',[(620,298),(636,295),(647,337),(632,341)],('sleeve',),col,2,mode='sleeve',both=False)
        patch(g,'arm_lid',[(620,298),(636,295),(641,310),(625,314)],('arm_pocket','sleeve'),col,2,mode='sleeve',both=False)
    leather = '#958061' if lady else '#b47b47'
    tube('gauntlet',gaunt,c.flat(leather,g.R.band('u',.14,.18,SEAM,soft=.015)), 'arm',22,10)
    T.hand(wrist,tip,s=.94 if lady else 1.09,thin=1.13,curl=.54,splay=1.25,
           glove=c.flat(leather,shade=.34))
    # 转掌让拇指和分开的四指从正面可见。
    for p in c.P.parts:
        if p.name.startswith(('hand','finger','thumb')):
            x,d,y = g.R.art(np.asarray(p.v))
            sign = np.sign(x-g.cx)
            u,v = np.abs(x-g.cx)-(wrist[0]-g.cx),d-wrist[1]
            a = .51*smoothstep(wrist[2]-10,wrist[2]+25,y)
            cs,sn = np.cos(a),np.sin(a)
            x += sign*((cs-1)*u-sn*v)
            d += sn*u+(cs-1)*v
            p.v = g.R.P(np.stack([x,d,y],1))
            nx,nd,nz = np.asarray(p.n).T
            p.n = np.stack([cs*nx+sign*sn*nd,cs*nd-sign*sn*nx,nz],1).astype(F32)

    padding(g,lady)


def trousers(g,lady=False):
    c,F,T,X,R = g.c,g.F,g.T,g.X,g.R
    col = '#534e47' if lady else PANTS
    waist = 460 if lady else 481
    pelvis = ([(443,71,55,58),(462,76,61,63),(480,86,65,73),(512,98,68,81),(546,102,66,78),(561,102,61,70)]
              if lady else [(463,83,68,67),(480,86,69,68),(502,93,72,73),(530,100,72,80),
                            (552,103,69,79),(578,104,65,72)])
    leg = ([(583,565,51,2,58),(615,570,47,1,56),(659,573,43,1,52),(687,573,40,1,48),
            (708,572,42,0,48),(727,573,39,-3,47),(742,574,40,-7,47),(784,576,43,-12,47),
            (804,578,39,-14,43),(829,579,42,-16,46),(844,580,34,-17,40),(855,581,24,-17,30)]
           if lady else [(600,568,52,1,63),(642,574,50,0,60),(680,579,46,-1,55),
            (702,581,46,-1,53),(721,582,48,-2,55),(743,585,43,-6,49),(782,590,47,-12,51),
            (796,592,48,-15,53),(811,594,43,-17,48),(824,594,36,-18,43),(835,594,26,-19,31)])
    m = F.pic(col,'#302f31',parts=('pelvis','leg'),no=(TAN,BELT,SKIN),tol=.14,edge=2.7,
              mask=(g.both([(539,473),(644,473),(644,560),(539,560)])+
                    g.both([(593,543),(642,543),(642,673),(593,673)])+
                    [('B',g.q([(392,446),(634,446),(634,563),(392,563)]))] if lady else
                    [('F',g.q([(500,499),(522,499),(522,549),(500,549)]))]))
    F.pants(m,[(y,w,f,b,2.35) for y,w,f,b in pelvis],[(y,X(x),w,d,h,h) for y,x,w,d,h in leg],
            571 if lady else 588,end=4)
    T0 = c.T
    c.T = [(y,w+1,f+1,b+1,2.35) for y,w,f,b in pelvis]
    T.girdle('belt',c.flat('#48433c' if lady else BELT),lambda x,d: waist+.035*d,12,t=4,n=52)
    c.T = T0
    for ang in (0,180):
        for i,x in enumerate([551,584] if lady else [563,590]):
            patch(g,'loop%d_%d'%(ang,i),[(x-4,waist-13),(x+4,waist-13),(x+4,waist+14),(x-4,waist+14)],
                  ('belt','pelvis'),col,2.6,ang,'hips')
    if lady:
        T.frame('buckle',(g.cx,70,462),(1,0,0),(0,0,-1),16,13,2,BRASS,'hips',bar=False)
        F.strip('pin',[(X(495),71,462),(X(501),73,462),(X(507),73,462)],3,3,c.flat(BRASS),'hips',both=False,n=6)
    else:
        c.box('plate',g.cx,483,73,20,13,6,c.flat(STEEL),rnd=3)
        c.box('buckle',g.cx,483,78,17.5,10.5,2,c.flat('#a7a4a1',R.line('F',g.q([(498,483),(503,477)]),'#ebe1d4',2.8)),rnd=1)
    y = waist+20
    patch(g,'seat',[(542,y),(598,y),(600,y+50),(573,y+64),(541,y+51)],('pelvis','leg_r'),col,2,180,'pants')
    y = 581 if lady else 612
    patch(g,'cargo',[(484,y),(536,y),(538,y+73),(530,y+79),(485,y+77)],('leg',),col,5,90,'pants',puff=2)
    patch(g,'cargo_lid',[(482,y),(538,y),(539,y+22),(510,y+27),(482,y+22)],('cargo','leg'),col,3,90,'pants')
    if lady:
        pad = patch(g,'kneepad',[(547,678),(605,675),(604,760),(549,765)],('leg',),'#574e42',1.8,mode='pants',ink='#382f26')
        pad.skin.layers.extend([
            g.R.area('F',g.q([(548,693),(576,728),(604,709),(583,745),(557,739)]),'#312d2b',both=True,alpha=.7),
            g.R.line('F',g.q([(555,686),(576,687),(598,684)]),'#302926',1.25,both=True),
            g.R.line('F',g.q([(554,750),(575,754),(598,750)]),'#302926',1.25,both=True)])
    T.workboot((X(582 if lady else 595),-18),turn=19 if lady else 23,shift=11,
               col='#494541',dark='#373334',sole='#282627',lace='#56504a',ink='#1c191a',
               cuff='#393634',cuffs=False,ey=(865,928) if lady else (899,928),w=30,up=833 if lady else 811)


def finish(g,arm_shift=(29,2,-7)):
    # 保持原画的袖笼和手指权重，外移旋转中心，给跑步摆臂留出腰包的厚度。
    body = g.c.P.body
    for side,sign in [('L',1),('R',-1)]:
        for joint,dx in zip(('uarm','farm','hand'),arm_shift):
            key = joint+side
            body.J[key] = np.asarray(body.J[key])+[sign*dx/g.R.S,0,0]
    limp(body)
    clean(g.c,'shirt','sleeve','roll','forearm','neck','placket','collar','pelvis','leg','boot','vest','shell','brim')
    return g.done()


def build():
    c = Cast('miner',tex=int(os.environ.get('ECHO_TEX',2048)),side=505)
    c.skin(SKIN,'#d7916f')
    c.body(chin=223,eye=150,hw=49,hd=-3,sh=(620,-16,284),el=(650,-5,397),
           wr=(687,45,525),tip=(691,52,620),hip=(565,563),knee=(582,-2,718),ankle=(595,-18,910),
           waist=481,crotch=588,nb=241,rarm=32,rleg=47)
    g = G(c)
    portrait(g)
    helmet(g)
    shirt(g)
    sleeves(g)
    trousers(g)
    return finish(g)
