# 妈妈 B。圆蓬短发、弧形白翻领、收口长袖和扣带鞋。两条连衣裙共用裁剪和蒙皮。
import os
import numpy as np
from kit.base import F32, rgb, smoothstep
from kit.cast import Cast
from kit.fine import pch, sup
from kit.locks import Hair
from people.scientist import G, clean, armseam
from people.aunt import soften_chin, jaw_back
from kit.human import BONES
from people.granny import jaw, brow
from people.fit_champ import limp
from people.fit_dress import maryjane
from people.mom import lock

RED, SHADE, INK = '#bc5045', '#903831', '#602925'
SK, TAN = '#ffdabd', '#df9e82'
HAIR, DARK = '#564039', '#372723'


def figure(long):
    c = Cast('momR' if long else 'momB', tex=int(os.environ.get('ECHO_TEX', 2048)),
             side=524 if long else 513)
    c.skin(SK, TAN)
    c.body(chin=205.7, eye=140.5 if long else 141, hw=45 if long else 46.5,
           hd=3 if long else 1, sh=(594, -8, 267), el=(630, -5, 388),
           wr=(679, 20, 496), tip=(714, 35, 574), hip=(551, 554),
           knee=(548, 1, 718), ankle=(544, -16, 909), waist=410, crotch=571,
           nb=220, rarm=23, rleg=33, gait=.65)
    return G(c)


def portrait(c, long, W, edge):
    if long:
        c.face_hd(eyes=((772,1200),(1286,1200)), chin=1869, dx=25.65, hair=(490,70), gain=.56, s_eye=1146, s_chin=1738)
        ear = [(452,585),(465,547),(487,519),(512,514),(530,526),(541,567),
               (541,657),(526,680),(501,666),(471,632)]
    else:
        c.face_hd(eyes=((773,1207),(1283,1207)), chin=1867, dx=25.9, hair=(490,70), gain=.55, s_eye=1198, s_chin=1803)
        ear = [(447,597),(460,563),(481,541),(504,540),(521,553),(532,588),
               (530,675),(512,700),(482,684),(459,650)]
    c.ear_pts = [(u*.9,v*.9) for u,v in ear]
    jaw(c, [(0,165),(6,179),(14,190),(30,198),(51,204)])
    soften_chin(c)
    c.egg(crown=49, hw=57, f=64, b=59, mid=106)
    h = Hair(c, W, light=HAIR, dark=DARK, ink='#261918')
    c.hair_hd((490,70), fit=False, nape=216, flow=209)
    e = [('t' if tip else 'v','A',a,y,*tip) for a,y,*tip in edge]
    shade = []
    c.head(extra=shade)
    jaw_back(c)
    brow(c, top=69, extra=shade)
    c.ears(cy=152, k=.91, fwd=10)
    # 侧面图的耳孔旁是深发，直接从邻域估肤色会把耳廓提成白色。
    for p in c.P.parts:
        if p.name.startswith('ear'):
            p.skin=c.flat(SK,c.R.band('u',.76,1.2,'#f0ae90',soft=6),
                          c.R.band('u',.73,.805,'#ab6956',soft=3),shade=.14)
            p.clean=True
        if p.name=='face':
            p.dense=6.1
    h.tuck(151,178,amt=8)
    h.under([(90,53,56,54),(120,56,56,55),(145,55,54,55),(165,52,48,54),
             (185,44,41,48),(200,33,36,40)],
            [('A',a,y) for a,y in [(54,123),(65,145),(77,137),(90,132),(103,141),
                                     (110,163),(113,176),(125,190),(144,196),(166,200)]],top=88)
    return h,e


def bob(g):
    c = g.c
    W = [(44,9,10,15),(46,22,25,29),(51,33,38,41),(59,45,51,52),
         (70,55,62,60),(82,62,69,67),(94,66,73,70),(108,69,75,73),
         (120,71,74,76),(133,74,70,79),(148,79,65,82),(162,81,61,83),
         (174,79,56,82),(186,75,51,75),(195,68,46,66),(203,56,43,50),(210,39,39,33)]
    W = [(y,w,f,b,0,2.,min(w,62),0) for y,w,f,b in W]
    # 额角分缝偏左，三片斜刘海一层压一层，耳朵下面收回颈侧。
    front = [(-88,133),(-74,131),(-60,133),(-49,130),(-43,112),(-34,99),
             (-26,89),(-21,83),(-18,99),(-11,114),(-3,122,-1),
             (0,108),(16,123,0),(19,107),(33,124,-1),(36,116),(46,128),
             (55,133),(70,131),(85,133)]
    back = [(94,136),(99,156),(102,174),(105,192,3),(109,184),(118,201,2),
            (124,192),(136,204,1),(143,194),(154,204,1),(166,194)]
    h,e = portrait(c,False,W,front+back+[(180,202,1)]+[(-a,y,*o) for a,y,*o in back[::-1]])
    h.mass(e,crown=(-2,-4),rows=23,low=7,wall=(132,h.mat(None,.82)),bulge=1.5)
    # 刘海发根向左梳，尖端往右挑，避开僵直的锯齿。
    p=h.p
    x,d,y=g.R.art(np.asarray(p.v))
    t=smoothstep(38,63,d)*smoothstep(79,111,y)
    x+=t*np.interp(y,[85,108,124,138],[-8,-6,4,0])
    p.v=g.R.P(np.stack([x,d,y],1))
    for s in (-1,1):
        lock(c,'temple',[(c.cx+s*x,d,y) for x,d,y in
             [(52,26,99),(55,29,117),(53,32,135),(50,34,146),(46,36,154),(39,38,162)]],
             19,9,h.mat(),nrm=(.8,.6,0),ink=h.ink,line=.36)
        p=c.P.parts[-1]
        x,d,y=g.R.art(np.asarray(p.v))
        k=smoothstep(142,162,y)*.86
        x+=k*(c.cx+s*(39+.64*(162-y))-x)
        d+=k*(38-d)
        p.v=g.R.P(np.stack([x,d,y],1))


def bodice(g, long):
    c,F,R,cx = g.c,g.F,g.R,g.cx
    T = [(218,29,26,32,2),(224,40,33,37,2),(232,58,38,43,2),
         (240,81,44,49,2.1),(252,88,49,53,2.1),(272,84,55,54,2.15),
         (299,76,65,53,2.2),(317,74,70,51,2.25),(334,72,68,49,2.25),
         (351,67,63,47,2.2),(370,63,59,46,2.15),(387,65,59,47,2.2),
         (395,63,58,46,2.2),(402,58,54,44,2.2),(410,58,54,44,2.2),
         (417,60,55,47,2.2),(425,66,58,54,2.2)]
    g.top(T)
    def tilt(d,y):
        return smoothstep(284,218,y)*np.interp(d,[-36,-5,0,26],[-6,0,2,12])
    mask = [('F',g.q([(409,180),(618,180),(618,266),(409,266)])),
            ('B',g.q([(397,177),(623,177),(623,260),(397,260)]))]
    if long:
        mask += g.both([(542,242),(576,242),(565,300),(537,310)])
    mat = F.pic(RED,SHADE,parts=('bodice',),no=(SK,HAIR),tol=.15,views='FB',mask=mask,edge=2)
    F.coat('bodice',T,mat,218,414,rows=36,n=68,under=False,mode='coat',tilt=tilt)
    c.neck(r=20.4,chest=32,up=46,to=270)
    # 从颈根延伸到肩部，圆领在正面比后领低。
    a = np.linspace(0,2*np.pi,72,endpoint=False)
    co,sn = np.cos(a),np.sin(a)
    start = np.stack([cx+20*sn,24*co-6,209+co*3],1)
    # 长发那位的领口两头收在胸前那两绺头发底下（最宽 52）：原来宽到 62，头发外面露出一块三角的肩
    y = (226+26*np.maximum(co,0)**2.2) if long else (221+4*co)
    end = g.T.wrap(y,a,1.1)
    end[:,2] += tilt(end[:,1],y)
    rr = [start+(end-start)*t for t in (0,.34,.63,.85,1)]
    if long:
        # 领口内衣身向里收，锁骨到前领弯成连续弧面，留足减面之后的距离。
        p = next(p for p in c.P.parts if p.name=='bodice')
        x,d,z = R.art(np.asarray(p.v))
        d -= 11*smoothstep(263,240,z)*smoothstep(4,29,d)*smoothstep(54,35,np.abs(x-cx))
        p.v=R.P(np.stack([x,d,z],1))
        for i,t in enumerate((0,.34,.63,.85,1)):
            rr[i][:,1]+=4.3*np.sin(np.pi*t)*np.maximum(co,0)
        rr[-1][:,1]+=1.2*np.maximum(co,0)
        end=rr[-1]
    rr.append(end+np.stack([-sn*5,-co*5,co*0+3],1))
    skin = c.flat(SK,R.band('y',170,217,TAN,soft=2,wave=lambda x,d,y: ((x-cx)/21)**2*7),shade=.16)
    if long:
        skin.layers.append(R.line('F',g.q([(518,247),(525,243),(540,242),(551,240)]),
                                  '#bd846c',1.2,both=True))
    F.add(R.loft('yoke',rr,skin,line=.25),'chest')
    if long:
        # 领边沿弧面包住胸前开口。
        out=np.stack([sn*.8,co*.8,0*sn+1],1)
        end=end+np.stack([sn*.4,co*1.05,0*sn-.25],1)
        F.add(R.loft('neckline',[end+t*out+[0,0,z] for t,z in [(-1,-1),(0,-1.3),(1,-1),(2,0),(1,1)]],
                     c.flat(INK),line=.18),'chest')
    if not long:
        st = [((0,35,239),(2,48,244)),((7,33,236),(16,51,259)),((14,28,231),(23,50,262)),
              ((20,20,224),(33,46,254)),((24,10,217),(43,37,238)),((26,-2,214),(47,13,224)),
              ((24,-17,211),(49,-17,223)),((15,-28,210),(40,-43,231)),((0,-32,210),(0,-52,235))]
        F.roll('collar',[((cx+x,d,y),(cx+u,v,z)) for (x,d,y),(u,v,z) in st],
               c.flat('#fcf1df',shade=.2),n=50,t=3,fuzz=0,line=.48)
    belt(g,long)


def belt(g,long):
    c,F,T,cx = g.c,g.F,g.T,g.cx
    gold = '#deb477' if long else '#d1ad89'
    T.girdle('belt',c.flat('#805339',g.R.band('u',0,.12,'#482d23',soft=2),
                        g.R.band('u',.86,1,'#482d23',soft=2),shade=.25),lambda x,d:407.5+d*.053,8.1,t=4.6,mode='coat')
    T.frame('waist_buckle',(cx-1,61,411),(1,0,0),(0,0,-1),12,9 if long else 7,1.9,gold,'coat',bar=False)
    F.strip('prong',[(cx-14,61,411),(cx-10,62,411),(cx-4,62,411)],3,2.3,c.flat(gold),
            'coat',both=False,n=7)
    if long:
        F._bvh = {}
        F.patch('belt_tip',g.q([(523,403),(548,404),(560,408),(564,415),(559,422),(541,419),(523,419)]),
                2.5,('belt','skirt'),c.flat('#855338'),'coat',both=False,rnd=3,grid=4,line=.48)
        F._bvh = {}
        F.patch('keeper',g.q([(521,401),(528,401),(528,421),(521,421)]),2.4,('belt_tip','belt'),
                c.flat('#69422f'),'coat',both=False,rnd=1.2,grid=3)
        F._bvh = {}
        for x in (cx-26,cx+24):
            p,_ = g.seat('hole',x,411,('belt','belt_tip'),.5)
            T.blob('hole',p,(1.5,1,1.6),c.flat('#301c19'),'coat',n=8)


def sleeves(g,long):
    c,F,X = g.c,g.F,g.X
    st = [((584,239),(579,280),-7,19),((597,244),(580,308),-8,28),
          ((605,254),(581,325),-8,32)]
    if long:
        st += [((618,285),(582,340),-8,34),((636,320),(584,347),-7,34),
               ((637,322),(585,349),-7,34),((633,321),(589,345),-7,29)]
        arm = [((612,296),(579,315),-6,21),((625,326),(590,343),-7,23),
               ((639,366),(604,380),-6,21),((653,391),(613,409),-3,22),
               ((661,411),(622,428),1,22),((672,442),(644,455),9,18),
               ((689,488),(665,498),20,14),((692,498),(669,507),22,13)]
        F.tube('arm',g.S(arm),F.pic(SK,'#edb191',no=(RED,),views='F',parts=('arm',)),
               'arm',n=28,rows=30,cap0=True)
    else:
        st += [((616,289),(588,352),-9,33),((632,340),(600,378),-8,32),
               ((640,360),(606,393),-6,31),((648,370),(610,407),-5,30),
               ((650,379),(617,421),-3,31),((660,397),(627,439),2,30),
               ((673,427),(640,471),9,29),((685,449),(651,477),14,28),
               ((685,465),(658,481),17,24),((682,471),(660,483),18,18)]
        cuff = [((684+.46*t+o,466+t),(655+.46*t-o,480+t),17+.25*t,19+o)
                for t,o in [(0,-3),(0,0),(2,1),(17,1),(19,0),(19,-5)]]
        F.tube('cuff',g.S(cuff),c.flat('#b84840'),'arm',n=28,cap1=True,line=.46)
    cloth=F.pic(RED,SHADE,parts=('sleeve',),no=(SK,HAIR),tol=.15,views='FB',edge=2)
    cloth.layers.append(armseam(g,INK,y1=312))
    F.tube('sleeve',g.S(st),cloth,'sleeve',n=32,rows=20 if long else 38,cap0=True,cap1=True)
    g.T.hand((X(679),20,494),(X(714),35,574),s=.925,curl=.07,thin=.88,splay=1.46,sk=SK,dark=TAN)
    for p in c.P.parts:
        if not p.name.startswith(('arm','hand','finger','thumb')):
            continue
        x,d,y=g.R.art(np.asarray(p.v))
        if long and p.name.startswith(('arm','hand')):
            p.line=p.line*(smoothstep(495,480,y) if p.name.startswith('arm') else smoothstep(499,514,y))
        if p.name.startswith('arm'):
            continue
        sign=np.sign(x-g.cx)
        u=np.abs(x-g.cx)-(X(679)-g.cx)-(y-494)*.438
        v=d-20-(y-494)*.188
        angle=.46*smoothstep(494,538,y)
        co,sn=np.cos(angle),np.sin(angle)
        x+=sign*((co-1)*u-sn*v)
        d+=sn*u+(co-1)*v
        p.v=g.R.P(np.stack([x,d,y],1))
        nx,nd,nz=np.asarray(p.n).T
        p.n=np.stack([co*nx+sign*sn*nd,co*nd-sign*sn*nx,nz],1).astype(F32)


def skirt(g,long):
    c,R,cx = g.c,g.R,g.cx
    T=[(405,57,53,44,2.2),(416,61,55,47,2.2),(439,72,62,58,2.15),
       (471,83,68,71,2.15),(510,93,74,80,2.12),(560,102,80,88,2.1),
       (615,111,87,99,2.06),(677,120,98,109,2)]
    a=np.linspace(0,2*np.pi,96,endpoint=False)
    def ring(y,off=0,dy=0):
        w,f,b,e=pch(T,y)[0]
        co,sn=sup(a,e)
        k=smoothstep(445,677,y)
        # 两道较深的暗褶在正面约三分之一处，裙边随褶子的深浅起伏。
        phi=np.arccos(np.abs(co).clip(0,1))
        flute=np.exp(-((phi-.715)/.072)**2)
        fold=2*np.cos(8*a)-7*flute
        r=off+k*fold+int(long)*2*k
        drop=(17+int(long)*3)*np.abs(co)**3+2*np.cos(8*a)-4*flute+3
        return np.stack([cx+(w+r)*sn,(np.where(co>0,f,b)+r)*co,y+dy+k*k*drop],1)
    mask=[('B',g.q([(464,390),(560,390),(560,542),(464,542)]))] if long else []
    cloth=g.F.pic(RED,SHADE,views='FB',parts=('skirt',),no=(HAIR,SK),tol=.15,edge=2.5,mask=mask)
    rr=[ring(y) for y in np.linspace(405,677,30)]+[ring(677,-2,1),ring(677,-5,-1),ring(675,-7,-7)]
    p=g.F.add(R.loft('skirt',rr,cloth,line=.49),'skirt')
    # 反面描边在急弯时会翻到正面。褶子中部减细，裙边仍留完整轮廓。
    y=R.art(np.asarray(p.v))[2]
    p.line=.49-.36*smoothstep(490,552,y)*smoothstep(680,639,y)
    inside=[ring(y,-12) for y in np.linspace(671,545,15)]
    g.F.add(R.loft('lining',inside,c.flat('#983e36'),line=0,cap1=True,dense=.35),'skirt')


def feet(g,long):
    c,F,R,X=g.c,g.F,g.R,g.X
    a=np.linspace(0,2*np.pi,32,endpoint=False)
    co,sn=sup(a,2.08)
    legs=[(618,549,28,2,32),(670,548,28,0,32),(701,548,26,0,30),
          (719,548,24,0,28),(740,550,24,-6,27),(765,551,26,-10,30),
          (783,551,25.5,-12,30),(813,550,22,-14,26),(845,547,18,-15,23),
          (876,545,15,-16,20),(895,544,14,-16,19),(906,544,15,-16,20),
          (917,544,15,-16,19),(930,544,14,-16,17)]
    sock=c.flat('#f6eae0',R.band('y',570,724,'#c1a8a0',soft=3),shade=.17)
    rr=[np.stack([X(u)+w*sn,d+h*co,y+sn*0],1) for y,u,w,d,h in legs]
    F.add(R.loft('stock',rr,sock,cap0=True,cap1=True,line=.46),'pants',both=True)
    # 沿用碎花裙鞋楦，脚背、鞋帮、鞋底独立。只有短发款带横带。
    start=len(c.P.parts)
    maryjane(g,(X(544),-16),5,-44,78,yb=981)
    new=c.P.parts[start:]
    c.P.parts[start:]=[p for p in new if not p.name.startswith('buckle')
                       and not (long and p.name.startswith('strap'))]
    for p in c.P.parts[start:]:
        if p.name.startswith('sockfoot'):
            p.skin=sock
        else:
            p.skin=c.flat('#533627' if 'sole' in p.name else '#87593e',
                          R.band('y',965,972,'#4a2d23',soft=1.2),shade=.26)
            if p.name.startswith('shoe') and 'sole' not in p.name:
                p.skin.layers.extend([R.band('u',.88,1,'#513327',soft=1.4),
                                      R.line('F',g.q([(549,960),(558,957)]),'#cd9873',
                                             1.9,both=True,alpha=.8)])
        x,d,y=R.art(np.asarray(p.v))
        mid=g.cx+np.sign(x-g.cx)*32.5
        p.v=R.P(np.stack([mid+.865*(x-mid),d,y],1))


def finish(g):
    c=g.c
    clean(c,'neck','yoke','collar','bodice','sleeve','cuff','arm','hand','skirt','belt',
          'lining','stock','sockfoot','hair','temple')
    body=c.P.body
    limp(body)
    base=body.weights
    def weights(V,mode):
        if mode=='skirt':
            x,d,z=np.asarray(V).T
            # 裙边止于膝盖上方，减少小腿的反拉，前后中心的褶子同时跟随两腿。
            front=smoothstep(.045,-.014,d)
            drag=.09-.075*front
            # 从腰下到膝上摊开大腿的转动，避免只在胯下一小段弯折。
            hip=body.z['hip']
            drop=smoothstep(hip+.075,hip-.13,z)*(1-drag)
            half=.026+.018*smoothstep(hip-.13,hip,z)
            side=smoothstep(-1,1,x/half)
            w=np.zeros((len(z),len(BONES)))
            chest=base(V,'coat')[:,BONES.index('chest')]
            w[:,BONES.index('chest')]=chest*(1-drop)
            w[:,BONES.index('hips')]=(1-chest)*(1-drop)
            for s,k in [('L',side),('R',1-side)]:
                w[:,BONES.index('thigh'+s)]+=k*drop
            return w
        if mode=='head':
            z=np.asarray(V)[:,2]
            k=smoothstep(body.z['chin']+.04,body.z['chin']-.06,z)
            return base(V,'head')*(1-k[:,None])+base(V,'chest')*k[:,None]
        return base(V,mode)
    body.weights=weights
    return g.done()


def build():
    g=figure(False)
    bob(g)
    skirt(g,False)
    bodice(g,False)
    sleeves(g,False)
    feet(g,False)
    return finish(g)

