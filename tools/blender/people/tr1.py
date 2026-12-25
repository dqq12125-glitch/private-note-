# 橘色双马尾训练师。按正面定蓝眼、米白罗纹和散开的手指。
import os
import numpy as np
from kit.cast import Cast
from kit.human import BONES
from kit.locks import Hair
from kit.base import F32, rgb, smoothstep
from kit.fine import pch
from people.scientist import G, clean, armseam
from people.mom import ribs, lock
from people.kidF import bunch

SK, PINK, SHADE = '#ffdbc4', '#f68f98', '#ba606d'
TRIM, RIB, SEAM = '#fce8ca', '#bb987b', '#743942'
HAIR, LOW, INK = '#ee9654', '#b56035', '#73331d'
VIOLET, PLUM = '#80668e', '#503e60'


def tail(c, H, s):
    # 每边五束，共用一个发圈。外侧尖端飞起，主束向下回勾。
    root = (56, -51, 175)
    def path(points):
        return [(c.cx+s*x, d, y) for x,d,y in points]
    curves = [
        ([root, (78,-54,184), (99,-54,196), (113,-55,215)], 21, 21),
        ([root, (77,-58,193), (94,-61,218), (100,-59,239), (94,-54,252)], 38, 40),
        ([root, (71,-48,204), (78,-45,226), (76,-39,241)], 27, 29),
        ([root, (67,-68,202), (86,-85,213), (118,-96,219)], 34, 33),
        ([root, (83,-41,200), (92,-42,220), (87,-37,239)], 26, 23)]
    for j,(pts,w,h) in enumerate(curves):
        # 每束沿自身纹理坐标上色，避开侧面原图中相邻发束的交界线。
        def gloss(ctx, cur):
            t,v = ctx.uv.T
            highlight = np.exp(-((t-.31-.035*np.sin(27*v))/.054)**2)
            shade = .27*smoothstep(.32,.95,t)+.12*smoothstep(.2,.9,-ctx.nrm[:,2])
            return (cur*(1-shade[:,None])+(rgb('#ffe0a0')-cur)*(.68*highlight[:,None])).astype(F32)
        mat = c.flat(HAIR,gloss,shade=.14)
        bunch(c, 'tuft%d_%d'%(s,j), path(pts), w, h, mat, H.ink, n=16, peak=.42)
    o = np.array(path([(60,-53,178)])[0])
    axis = np.array([s*.7,-.4,.66])
    axis /= np.linalg.norm(axis)
    u = np.cross(axis, [0,0,1])
    u /= np.linalg.norm(u)
    a = np.linspace(0,2*np.pi,24,endpoint=False)
    circle = np.outer(np.cos(a),u)+np.outer(np.sin(a),np.cross(axis,u))
    rings = [o+axis*t+circle*r for t,r in [(-6,10),(-4,14),(0,15.5),(4,14),(6,10)]]
    c.add(c.R.loft('tie%d'%s,rings,c.flat('#ed7184'),cap0=True,cap1=True,line=.42),'head')


def portrait(g):
    c, cx, R = g.c, g.cx, g.R
    c.face_hd(eyes=((782,1146),(1271,1146)), chin=1717, dx=29.4, s_eye=1389, s_chin=2034)
    c.ear_pts = [(u*.9,v*.9) for u,v in [(523,654),(498,624),(468,614),(448,621),
                 (433,643),(431,689),(442,731),(469,767),(500,792),(524,789),(541,755)]]
    c.egg(crown=51, hw=66, f=71, b=78, mid=127)
    W = [(44,11,7,22), (47,27,25,39), (54,42,46,55), (65,55,61,71),
         (80,67,74,82), (96,74,83,90), (112,78,87,95), (129,78,86,96),
         (143,76,81,94), (159,71,70,87), (174,66,61,76),
         (186,57,53,68), (196,45,48,57), (203,32,41,43)]
    H = Hair(c,W,light=HAIR,dark=LOW,ink=INK)
    c.red = c.gold = True
    c.hair_hd((514,76), fit=False, nape=202, flow=185,
              seeds={'F':(513,77),'S':(cx-33,90),'B':(cx,109)})
    fringe = [(-49,133),(-41,136,-1),(-20,96),(-4,143,-2),(-1,123),
              (10,145,-1),(13,112),(26,138,0),(28,112),(42,141,-1),(49,129)]
    edge = [(54,154,-1), (60,145), (66,173,-1), (73,149), (82,153),
            (90,148),(100,154),(113,174),(125,184),(141,192),(157,198,1),
            (162,194),(167,200,1),(180,190)]
    E = [('t' if o else 'v','A',a,y,*o) for a,y,*o in
         fringe+edge+[(-a,y,*o) for a,y,*o in edge[-2::-1]]]
    c.head(extra=[R.area('F', H.shadow(E)[0], '#d78264',alpha=.35,soft=1,smooth=False)])
    c.ears(cy=168,k=.9,fwd=6)
    H.tuck(167,193,amt=10)
    H.mass(E,rows=22,low=6)
    for s in (-1,1):
        lock(c,'tendril%d'%s,[(cx+s*x,d,y) for x,d,y in [(57,25,133),(58,19,161),
             (56,17,189),(51,21,205),(44,25,215)]],19,12,c.flat(HAIR),ink=H.ink)
        tail(c,H,s)
    bunch(c,'flyaway',[(cx-43,-17,78),(cx-67,-23,98),(cx-81,-30,108),(cx-96,-40,108)],
          11,10,c.flat(HAIR,shade=.12),H.ink)


def jacket(g):
    F, c, R, X, cx = g.F, g.c, g.R, g.X, g.cx
    T = [(232,43,32,43,2), (243,57,38,48,2.1), (254,79,46,55,2.2),
         (268,91,53,61,2.2), (290,87,60,64,2.25), (315,80,67,65,2.25),
         (346,77,69,64,2.3), (377,78,68,64,2.25), (402,85,68,70,2.25),
         (428,94,74,76,2.3), (453,98,78,79,2.3), (469,94,76,76,2.3),
         (481,91,73,75,2.3), (504,97,79,80,2.3)]
    gap = [(228,28), (252,30), (288,24), (335,26), (412,32), (461,39), (483,43)]
    mask = g.both([(511,218),(580,218),(578,297),(548,310),(565,500),(511,500)])
    mask += g.both([(565,400),(615,400),(615,455),(565,455)])
    mat = F.pic(PINK,SHADE,parts=('jacket',),no=(TRIM,SK,VIOLET),mask=mask,tol=.17)
    tilt = lambda d,y: smoothstep(404,481,y)*(np.maximum(d,0)/75)**2*3
    F.coat('jacket',T,mat,232,481,rows=37,n=70,open=gap,lining='#c05d69',
           tilt=tilt,back=(c.flat(SHADE),490,4))
    c.neck(r=20.5,chest=40,to=300,up=46)
    tee = F.pic('#fffbef','#d6c8bd',no=(SK,TRIM,PINK),tol=.12,parts=('tee',))
    tee.layers.append(R.line('F',g.q([(480,273),(511,280),(543,273)]),'#997d72',1.2))
    F.front('tee',tee,[(271,17,8),(274,12,8),(281,11,8),(294,12,6),(319,12,4),
            (343,12,1),(375,12,0),(401,12,0),(420,10,0),(427,12,0),(439,19,0)],follow=True)
    F.hem('knit',ribs(54,TRIM,RIB),[(477,-4),(478,1),(481,2),(500,2),(503,1),(503,-5)],43,n=76)
    # 门襟包边从领尖延续到下摆。米白领子中间一道粉线。
    pts = []
    for y in np.linspace(266,503,36):
        x = cx+float(pch(gap,min(y,481),1)[0])+1
        pts.append((x,float(c.at(x,y))+1.5,y+float(tilt(72,y))))
    F.strip('piping',pts,4.6,4,c.flat(TRIM), 'torso',n=38,line=.32)
    collar = [((23,62,286),(26,63,293)),((25,51,261),(45,58,272)),
              ((23,30,237),(54,40,248)),((24,0,220),(49,-3,240)),
              ((18,-24,219),(34,-41,237)),((0,-31,214),(0,-58,233))]
    F.roll('varsity', [((cx+x,d,y),(cx+a,b,z)) for (x,d,y),(a,b,z) in collar],
           c.flat(TRIM,R.band('v',.34,.406,PINK,soft=.7)),t=5,fuzz=0)
    pocket = [(570,412),(576,405),(600,437),(597,446)]
    F._bvh = {}
    F.patch('welt',g.q(pocket),2.7,('jacket',),c.flat(TRIM),'torso',grid=3,rnd=1.1,line=.46)


def arms(g):
    c,F,X = g.c,g.F,g.X
    st = [((583,255),(586,301),-8,19),((600,261),(588,315),-9,28),
          ((610,279),(588,330),-10,34),((620,312),(590,358),-11,35),
          ((639,364),(594,389),-9,34),((649,381),(600,406),-7,35),
          ((653,395),(610,435),-4,36),((672,433),(618,461),4,39),
          ((680,451),(623,476),10,38),((677,471),(640,487),13,27),
          ((670,474),(644,484),13,21)]
    cloth = F.pic(PINK,SHADE,parts=('sleeve',),tol=.17,no=(TRIM,SK,VIOLET))
    cloth.layers.append(armseam(g,SEAM))
    F.tube('sleeve',g.S(st),cloth,'sleeve',rows=39,n=32,cap0=True,cap1=True)
    cuff = [((677+o+t*.42,468+t),(640-o+t*.42,486+t),14+t*.22,22+o)
            for t,o in [(-3,-2),(0,1),(2,2),(19,2),(22,1),(22,-3)]]
    F.tube('cuff',g.S(cuff),ribs(14,TRIM,RIB),'arm',n=32,cap0=True,cap1=True)
    g.T.hand((X(665),18,494),(X(700),31,568),s=.92,curl=.12,thin=1.02,splay=1.65,sk=SK,dark='#dd977c')
    # 袖子外侧同色小布章。
    F._bvh = {}
    F.patch('tab',[(g.cx-d,y) for d,y in [(-21,300),(1,300),(1,330),(-21,330)]],
            1.5,('sleeve',),c.flat('#ec858f'),'sleeve',ang=90,both=False,rnd=2,grid=4)


    # 手腕不动，指尖逐渐转向正面。
    for part in c.P.parts:
        if not part.name.startswith(('hand', 'finger', 'thumb')):
            continue
        x, d, y = c.R.art(np.asarray(part.v))
        sign = np.sign(x-c.cx)
        u = np.abs(x-c.cx) - (X(665)-c.cx) - (y-494)*0.43
        v = d-18 - (y-494)*0.175
        a = .74*smoothstep(494, 537, y)
        cs, sn = np.cos(a), np.sin(a)
        x += sign*((cs-1)*u-sn*v)
        d += sn*u+(cs-1)*v
        part.v = c.R.P(np.stack([x,d,y],1))
        nx, nd, nz = np.asarray(part.n).T
        part.n = np.stack([cs*nx+sign*sn*nd, cs*nd-sign*sn*nx, nz],1).astype(F32)

def drape(c):
    # 两条大腿在裙片中线左右约 39 像素内交替接手，避免抬膝时沿中线翻折。
    body = c.P.body
    original = body.weights

    def weights(v, mode):
        if mode == 'pants':
            # 裙内的大腿上端随裙片过渡，露出裙边以前逐渐交还膝盖。
            x, _, y = c.R.art(np.asarray(v))
            base = original(v,mode)
            femur = np.clip((y-493)/231,0,.73)
            k = smoothstep(691,594,y)*(1-femur)
            base *= (1-k[:,None])
            base[:,BONES.index('hips')] += k
            return base
        if mode != 'skirt':
            return original(v, mode)
        x, _, y = c.R.art(np.asarray(v))
        left = smoothstep(-39,39,x-c.cx)
        # 大腿抬高时前片也要有一部分留在胯上，否则膝前的裙边会反折。
        follow = np.clip((y-493)/231,0,.73)
        w = np.zeros((len(x),len(BONES)))
        w[:,BONES.index('hips')] = 1-follow
        w[:,BONES.index('thighL')] = follow*left
        w[:,BONES.index('thighR')] = follow*(1-left)
        return w
    body.weights = weights


def skirt(g):
    c,F,X,R = g.c,g.F,g.X,g.R
    # 宽箱褶，中间一片平整，褶底比正面深。裙边向内折回。
    rows = [(442,71,61,60),(477,83,67,70),(515,94,73,77),(565,108,86,86),
            (607,118,95,97),(656,130,109,108)]
    a = np.linspace(0,2*np.pi,112,endpoint=False)
    f = np.abs(np.sin(a))
    fold = np.exp(-((f-.54)/.045)**2)+.48*np.exp(-((f-.87)/.042)**2)
    def ring(y,off=0):
        w,b,h = pch(rows,y)[0]
        k = smoothstep(442,656,y)
        r = off-(3+7*k)*fold
        co = np.cos(a)
        return np.stack([c.cx+(w+r)*np.sin(a), (np.where(co>0,b,h)+r)*co,
                         y+k*(13-23*f**3-3*fold-6*np.maximum(-co,0)**3)],1)
    rr = [ring(y) for y in np.linspace(442,656,23)]
    outside = len(rr)
    rr.extend([ring(655,-3),ring(640,-4),ring(605,-6),ring(556,-7)])
    mat = F.pic(VIOLET,PLUM,parts=('skirt',),no=(PINK,TRIM,SK),tol=.14)
    def shadow(ctx,cur):
        x,d,y = R.art(ctx.pos)
        w = np.interp(y,[442,515,607,658],[71,94,118,130])
        k = np.exp(-((np.abs(x-c.cx)/w-.5)/.036)**2)*.46
        return np.where((ctx.uv[:,0]>.72)[:,None],rgb(PLUM),cur*(1-k[:,None])).astype(F32)
    mat.layers.append(shadow)
    # 折回的裙里不画轮廓，避免远看时内层描边从褶面冒出来。
    panel = R.loft('skirt',rr,mat,line=.5)
    line = np.full((len(rr), len(panel.v)//len(rr)), panel.line, F32)
    line[outside:] = 0
    panel.line = line.ravel()
    F.add(panel,'skirt')
    c.belt(c.flat('#735882'),429,449,72,63,61,n=54,t=3,name='waist')


def boots(g):
    c,F,T,X = g.c,g.F,g.T,g.X
    mat = F.pic('#4a353b','#31232a',parts=('tights',),tol=.1,no=(PLUM,VIOLET))
    rows = [(589,555,30,-3,31),(615,556,33,-3,33),(640,561,32,-2,34),(671,562,29,1,35),
            (702,564,25,1,31),(721,566,25,0,31),(745,570,27,-6,33),(771,574,28,-11,34),
            (795,576,25,-15,31),(820,578,22,-18,29),(842,578,20,-19,27),(872,578,19,-19,25)]
    a = np.linspace(0,2*np.pi,30,endpoint=False)
    F.add(g.R.loft('tights',[np.stack([X(x)+w*np.sin(a),d+r*np.cos(a),np.full(30,y)],1)
          for y,x,w,d,r in rows],mat,cap0=True,cap1=True,line=.5),'pants',both=True)
    T.workboot((X(578),-19),turn=16,shift=11,col='#f3e6d7',dark='#d2baa3',sole='#81574a',
               cuff='#efdfc9',lace='#976c50',ink='#604032',cuffs=False,ey=(864,930),
               bow=863,up=840,w=25)


def build():
    c = Cast('tr1',tex=int(os.environ.get('ECHO_TEX',2048)),side=516,cx=512)
    c.skin(SK,'#e59982')
    c.body(chin=225,eye=158,hw=54,hd=-1,sh=(594,-10,281),el=(624,-7,391),
           wr=(667,18,498),tip=(697,31,568),hip=(555,551),knee=(566,1,715),
           ankle=(578,-19,905),waist=438,crotch=570,nb=244,rarm=27,rleg=36,gait=.62)
    g = G(c)
    portrait(g)
    jacket(g)
    arms(g)
    skirt(g)
    drape(c)
    boots(g)
    clean(c,'jacket','sleeve','tee','neck','skirt','tights','boot','varsity','tuft','flyaway','tendril')
    return g.done()
