# Gale，白顶帽、圆镜、白色络腮胡和海蓝色罗纹衫。
import os
from types import SimpleNamespace
import numpy as np
from kit.cast import Cast
from kit.base import F32, Skin, rgb, smoothstep
from kit import facehd
from kit.art import bil
from kit.fine import pch
from kit.locks import Hair
from people.scientist import G, clean, glasses, armseam
from people.mom import ribs, rim

WOOL, SHADOW, NAVY = '#415677', '#283a58', '#192239'
SKIN, WHITE, GOLD = '#f3c6a6', '#f6f2e7', '#dbb16e'


def portrait(g, profile, center, ear, tone, beard, whiskers, color):
    """白胡子会截断肤色识别。用双眼和鼻尖对齐高清图，颊宽、下颌和鼻梁按三视图逐行放样。"""
    c, R = g.c, g.R
    load = lambda s: facehd._load(os.path.join(facehd.DIR, c.id + s + '.png'))[..., :3]
    pic, side = load(''), load('_h_s')
    u, v, scale, ey, end, tip, dx = center
    # 保留眼角纹，鬓角与耳下的轮廓线逐渐淡出。
    def paint(ctx, cur):
        x, d, y = R.art(ctx.pos)
        x = x - c.cx
        w = np.interp(y, *np.array(profile).T[:2])
        col = bil(pic, u + x * scale, v + (y - c.eye) * scale)
        mix = smoothstep(.995, .84, abs(x) / w) * smoothstep(5, 32, d)
        mix *= smoothstep(2047, 2010, v + (y - c.eye) * scale)
        return (cur + (col - cur) * mix[:, None]).astype(F32)
    rings, base = [], []
    a = np.deg2rad(np.r_[-180:-80:10, -80:-20:6, -20:20:2, 20:80:6, 80:180:10])
    for y, w, f, b, nose in profile:
        x = w * np.sin(a)
        mid = (f + b) / 2
        d = mid + (f - mid) * np.cos(a)
        q = np.stack([c.cx + x, d, y + 0*x], 1)
        base.append(q.copy())
        q[:, 1] += nose * np.exp(-(x / (6 + nose * .14))**2) * (np.cos(a) > 0)
        rings.append(q)
    g.F.add(R.loft('face', rings, Skin(rgb(tone), paint, shade=.18), nsrc=base,
                   cap0=True, cap1=True, dense=3.9, line=.38), 'head')
    c._rows = [(y, w, f, b, 2, n, 7) for y, w, f, b, n in profile]
    c._dtip = max(f+n for _, _, f, _, n in profile)
    c.fh = SimpleNamespace(B=side, sc=end, se=ey, prof=[tip], stip=0)
    c.ear_pts = [(a*.9, b*.9) for a, b in ear]
    c.ears(cy=c.eye+14, k=.93, fwd=dx)
    # 络腮胡从两鬓连到颏下。上缘贴皮，内面向颈部收回。
    t = np.linspace(-1, 1, 65)
    data = pch(beard, np.abs(t))
    x, d, y, xb, db, yb = data.T
    z = np.sign(t)
    y += (1.1*np.cos(t*95)+.6*np.sin(t*167))*smoothstep(.98,.78,abs(t))
    yb += .9*np.cos(t*93)
    rows = []
    for h, r in [(0,-5), (0,.4), (.12,2), (.36,3), (.68,3.6), (.9,1.8), (1,-1), (.96,-6), (.78,-13), (.2,-10), (0,-5)]:
        xx = x+(xb-x)*h+r*np.sin(1.65*np.abs(t))
        dd = d+(db-d)*h+r*np.cos(1.65*t)
        rows.append(np.stack([c.cx+xx*z, dd, y+(yb-y)*h],1))
    def hairline(ctx, cur):
        x, d, y = R.art(ctx.pos)
        s = x-c.cx
        q = np.sin(1.66*s+.48*d+.12*y*np.sin(.18*s))
        grain = .018*q + .032*np.cos(.73*s+.32*d+.22*y+.8*np.sin(s))
        k = .96 + grain - .18*smoothstep(.63,.82,ctx.uv[:,0]) - .08*smoothstep(50,0,d)
        return np.clip(cur*k[:,None],0,1).astype(F32)
    g.F.add(R.loft('beard', np.stack(rows[:-1],1), c.flat(color,hairline,shade=.15),
                   cap0=True,cap1=True, dense=2.2,line=.35), 'head')
    # 八字髭，口角留白。
    a = np.linspace(0, 2*np.pi, 12, endpoint=False)
    rr = [np.stack([c.cx+x+0*a,d+w*np.cos(a),y+h*np.sin(a)],1)
          for x,d,y,w,h in whiskers]
    g.F.add(R.loft('moustache',rr,c.flat(color,hairline,shade=.17),cap0=True,cap1=True,
                   dense=2.6,line=.32),'head',both=True)


def hair(g, shape, edge, light, dark, crown):
    """正面、侧面和后脑分区采样白发，剔除肤色和白底。"""
    c = g.c
    H = Hair(c, shape, light=light, dark=dark, ink='#483d39')
    images = {v:facehd._load(os.path.join(facehd.DIR,c.id+'_h'+s+'.png'))[...,:3]
              for v,s in zip('FSB',('','_s','_b'))}
    def sample(v, u, y):
        x0, y0, size = H.crop[v]
        sx,k,b = (c.cx,1,c.art.top) if v=='F' else getattr(c.art,'mid_'+v)
        q = bil(images[v], (sx+(u-c.cx)*k-x0)*2048/size,
                (b+(y-c.art.top)*k-y0)*2048/size)
        m = smoothstep(.14,.065,np.ptp(q,axis=1))*smoothstep(.985,.95,q.min(1))*smoothstep(.22,.44,q.max(1))
        return H.light + (q-H.light)*m[:,None]
    c.hh = SimpleNamespace(at=sample)
    e = [('t' if off else 'v','A',a,y,*off) for a,y,*off in edge]
    H.mass(e+[(k,v,-a,y,*r) for k,v,a,y,*r in e[-2:0:-1]],crown=crown,rows=13,low=4)
    return H


def head(g):
    profile = [(91,31,42,-15,0),(104,48,65,-37,0),(119,54,76,-48,0),
               (133,54,77,-49,0),(142,53,74,-49,1),(148,53,73,-48,3),
               (154,54,73,-47,5),(162,54,74,-44,9),(169,52,74,-40,14),
               (174,51,74,-36,12),(178,50,74,-32,4),(183,49,74,-26,1),
               (190,47,74,-21,0),(196,45,74,-14,0),(202,42,72,-7,0),
               (208,38,71,1,0),(216,29,65,12,0),(222,19,60,26,0),(226,9,53,38,0)]
    ear = [(415,620),(400,573),(378,550),(351,543),(329,554),(313,583),
           (311,629),(329,672),(356,716),(387,741),(414,744),(430,711)]
    beard = [(0,0,73,204,0,62,242),(.18,11,72,209,16,59,239),
             (.33,23,66,205,29,52,234),(.48,34,60,190,41,41,226),
             (.66,46,43,182,51,23,213),(.8,51,26,164,53,9,204),
             (.91,51,13,140,48,-2,197),(1,48,2,143,39,-11,191)]
    whiskers = [(-1,76,184,5,5),(5,77,185,7,8),(13,76,185,7,9),
                (22,72,187,7,7),(30,66,190,5,4),(37,59,188,1,1)]
    portrait(g,profile,(1030,1275,10.25,1256,2200,1716,7),ear,SKIN,beard,whiskers,'#f6f1e4')
    H = hair(g,[(96,40,55,36),(109,58,70,47),(123,61,76,54),(133,63,76,54),
                (143,58,70,52),(150,55,68,52),(163,52,64,49),(180,47,55,43),(190,41,51,38)],
             [(0,99),(36,102),(55,114),(67,137,-1),(74,140),(85,143),(96,144),
              (106,163),(115,178,1),(125,174),(141,184,1),(149,182),(160,188,1),(170,185),(180,189,1)],
             '#e6e1da','#b9aeaa',(0,0))
    for s in (-1,1):
        for j in range(2):
            H.flick('tuft', [(51*s,10,110+j*8),(57*s,8,125+j*8),((67-j*2)*s,6,132+j*8)],
                    15,10,root=.8,skin=g.c.flat('#eee9df'))
    glasses(g.c,g.F,25.5,151,17.4,16.3,r=1.14,sq=2,col='#623e2d',hi='#c79867',
            clear=1.3,wrap=9,hinge=-1.5,back=0,ear=-4,hair=('hair_top',))


def cap(g):
    c,F,R,T = g.c,g.F,g.R,g.T
    a = np.linspace(0,2*np.pi,64,endpoint=False)
    s,b = np.sin(a),np.cos(a)
    def ring(w,f,r,y,h):
        return np.stack([g.cx+w*s,np.where(b>0,f,r)*b,y-h*b],1)
    F.add(R.loft('cap_band',[ring(*q) for q in [(55,69,47,120,4),(60,78,57,125,8),
            (61,79,58,122,9),(62,80,58,106,10),(61,81,54,95,12),(57,76,52,91,12)]],
            c.flat('#232939',R.band('u',0,.19,'#11141e')),line=.45),'head')
    F.add(R.loft('cap_crown',[ring(*q) for q in [(58,76,51,100,13),(68,81,62,103,18),
            (75,87,69,100,22),(76,89,70,93,24),(72,87,66,83,25),(59,81,57,74,24),
            (44,70,45,64,18),(30,54,31,54,10),(16,44,8,48,4)]],
            c.flat(WHITE,R.band('u',.02,.24,'#ccc8c5'),shade=.19),cap1=(g.cx,30,43),line=.46),'head')
    # 前檐压低，帽带两端落在耳前的铜扣上。
    a = np.linspace(-1.48,1.48,35)
    s,b = np.sin(a),np.cos(a)
    def bill(t,h):
        return np.stack([g.cx+(58+3*t)*s,(77+29*t)*b,118-9*b+t*(1+9*b)+h],1)
    F.add(R.loft('visor',[bill(t,h) for t,h in [(0,0),(.5,-1),(1,0),(1,2),(.5,3),(0,3),(0,0)]],
                 c.flat('#272c38',R.band('v',.31,.38,'#484f5f',soft=.03)),closed=False,line=.44),'head')
    P = np.stack([g.cx+62*s,81*b,114-18*b],1)
    F.strip('braid',P,5.6,2.5,c.flat(GOLD), 'head',out=list(zip(s,b,0*s)),n=38,both=False)
    T.blob('stud',P[-1],(2.4,4.5,5),c.flat('#b98a54'),'head',both=True,n=12)
    for i,(d,w,col) in enumerate([(88.8,10,NAVY),(90.7,7,GOLD),(92,3,NAVY)]):
        T.blob('roundel'+str(i),(g.cx,d,73),(w,2.6,w*1.13),c.flat(col),'head',n=20)


def jumper(g):
    c,F,X = g.c,g.F,g.X
    T = [(226,45,48,49,2),(231,60,50,50,2),(242,85,55,59,2.1),
         (255,108,59,67,2.2),(268,119,63,75,2.2),(284,117,68,80,2.25),
         (315,109,76,85,2.25),(360,106,85,84,2.3),(405,109,94,78,2.4),
         (448,111,99,74,2.4),(466,109,95,78,2.4),(490,116,102,84,2.35),
         (502,115,100,82,2.3),(515,107,92,75,2.3),(531,106,91,74,2.3),(541,105,89,71,2.3)]
    g.top(T)
    c.neck(r=32,chest=37,up=50,to=280)
    tilt = lambda d,y: smoothstep(305,226,y)*np.interp(d,[-44,0,48],[-23,0,36])+smoothstep(454,536,y)*d*.11
    mat = F.pic(WOOL,SHADOW,parts=('sweater',),no=(SKIN,WHITE),tol=.15,edge=2.3)
    F.coat('sweater',T,mat,226,538,rows=46,n=62,tilt=tilt,mode='coat')
    rim(g,ribs(29,WOOL,NAVY),226,tilt,[(-2,-6),(-3,1),(0,3),(14,4),(18,3),(19,-3)])
    g.band(ribs(46,'#3a4e6c',NAVY),511,tilt,[(0,-3),(0,3),(2,5),(26,5),(30,3),(29,-6)],mode='coat',name='hem')
    # 毛衣下的米白衬衫及折领。
    a = np.linspace(0,2*np.pi,46,endpoint=False)
    def ring(w,f,y,h):
        return np.stack([g.cx+w*np.sin(a),f*np.cos(a),y+h*np.cos(a)],1)
    F.add(g.R.loft('shirt',[ring(*q) for q in [(32,38,207,17),(37,40,208,17),
          (49,47,230,28),(55,53,243,28)]],c.flat('#e6dbc9'),line=.35),'chest')
    F.patch('collar',g.q([(517,258),(524,238),(554,219),(557,233),(536,258),(530,246)]),
                2.2,('shirt',),c.flat(WHITE),'chest',rnd=1.3,grid=5)
    # 后领翻高，从后颈向锁骨两侧渐低，前面露出衬衫尖。
    a = np.linspace(1.06,2*np.pi-1.06,46)
    h = smoothstep(.5,-1,np.cos(a))
    def back(w,f,y,k):
        return np.stack([g.cx+w*np.sin(a),f*np.cos(a),y-k*h],1)
    F.add(g.R.loft('roll',[back(*q) for q in [(42,45,231,39),(47,51,230,48),
            (51,55,230,50),(54,57,232,47),(59,59,236,23),(62,61,241,16),(51,48,246,16)]],
            ribs(21,WOOL,NAVY),closed=False,line=.4),'chest')
    st = [((610,254),(606,305),-10,21),((623,259),(596,331),-15,31),
          ((636,271),(595,354),-16,41),((650,304),(606,376),-14,45),
          ((662,350),(610,390),-12,45),((670,384),(615,413),-10,44),
          ((683,408),(623,427),-6,44),((683,422),(622,438),-2,45),
          ((691,449),(631,470),9,43),((693,470),(633,485),20,42),
          ((699,494),(635,502),30,42),((697,504),(639,515),36,38),((689,511),(646,520),39,32)]
    m = F.pic(WOOL,SHADOW,parts=('sleeve',),no=(SKIN,),tol=.15)
    m.layers.append(armseam(g,NAVY))
    F.tube('sleeve',g.S(st),m,'sleeve',n=30,rows=36,cap0=True,cap1=True)
    cuff = [((669+w,y-4),(669-w,y+4),38+.41*(y-508),w+6,7)
            for y,w in [(505,21),(508,25),(511,26),(534,25),(540,24),(539,18)]]
    F.tube('cuff',g.S(cuff),ribs(18,WOOL,NAVY),'arm',cap1=True)
    g.T.hand((X(669),49,535),(X(665),62,622),s=.99,thin=1.11,curl=.38,splay=1.27,sk=SKIN)
    turn_hands(g,669,535,49,-.05,.15,.54)


def turn_hands(g, wrist, top, depth, slope, forward, twist):
    """沿手掌中轴稍稍外旋，保留手腕在袖口里的位置。"""
    for p in g.c.P.parts:
        if not p.name.startswith(('hand','thumb','finger')):
            continue
        x,d,y = g.R.art(np.asarray(p.v))
        sign = np.sign(x-g.cx)
        u = abs(x-g.cx) - (g.X(wrist)-g.cx) - slope*(y-top)
        v = d-depth-forward*(y-top)
        a = twist*smoothstep(top,top+45,y)
        cs,sn = np.cos(a),np.sin(a)
        x += sign*((cs-1)*u-sn*v)
        d += sn*u+(cs-1)*v
        p.v = g.R.P(np.stack([x,d,y],1))
        nx,nd,nz = np.asarray(p.n).T
        p.n = np.stack([cs*nx+sign*sn*nd,cs*nd-sign*sn*nx,nz],1).astype(F32)


def legs(g):
    X,F = g.X,g.F
    m = F.pic('#334056','#1e283a',parts=('pelvis','leg'),no=(WOOL,'#805944'),tol=.14)
    pl = [(500,95,76,62,2.3),(536,106,80,66,2.35),(565,109,76,67,2.35),
          (586,109,68,63,2.4),(600,110,59,56,2.4)]
    leg = [(617,569,53,0,59),(650,572,50,0,55),(692,575,44,1,51),
           (726,576,46,2,51),(752,577,40,0,45),(791,579,46,-13,51),
           (804,580,45,-16,49),(819,580,38,-17,44),(837,580,42,-17,48),
           (847,580,38,-17,43),(856,580,29,-17,36),(867,580,24,-17,31)]
    F.pants(m,pl,[(y,X(x),w,d,r,r) for y,x,w,d,r in leg],608)
    g.T.workboot((X(581),-17),turn=28,shift=13,col='#8d634c',dark='#5d4032',sole='#503a2e',
                 cuff='#76523f',lace='#593929',ink='#321e16',cuffs=False,ey=(871,929),bow=872,w=28,up=839)


def build():
    c = Cast('gale',tex=int(os.environ.get('ECHO_TEX',2048)),side=500,cx=512)
    c.skin(SKIN,'#cc8c6f')
    c.body(chin=232,eye=148,hw=53,hd=9,sh=(618,-12,280),el=(651,-8,409),
           wr=(669,49,535),tip=(665,62,622),hip=(567,586),knee=(576,1,730),
           ankle=(581,-17,909),waist=483,crotch=608,nb=243,rarm=33,rleg=51)
    g = G(c)
    head(g)
    cap(g)
    jumper(g)
    legs(g)
    clean(c,'face','beard','hair','moustache','neck','sweater','sleeve','leg','boot','cap_')
    return g.done()
