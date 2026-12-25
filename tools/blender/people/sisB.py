# 妹妹 B。高马尾偏向画面右边，粉色连衣裙的前片从领口连续落到下摆。
import os
import numpy as np
from kit.cast import Cast
from kit import facehd
from kit.base import F32, Skin, rgb, smoothstep
from kit.fine import pch, sup
from kit.locks import Hair
from people.scientist import G, clean, armseam
from people.mom import rim
from kit.human import BONES

ROSE, SHADE, EDGE = '#f8bebb', '#db999c', '#aa656a'
CREAM, SKIN = '#faf4ed', '#ffdfc4'
HAIR, DARK, INK = '#88614f', '#54372e', '#301e19'


def strand(c, name, path, colors, axis=(1, 0, 0), n=22, m=12, line=.42, glint=.37):
    # 每个控制点给发束中心、两条半轴。根部埋入发圈，弯折处截面随切线转。
    a, b, ink = map(rgb, colors)
    v = np.asarray(path, float)
    t = np.r_[0, np.cumsum(np.linalg.norm(np.diff(v[:, :3], axis=0), axis=1))]
    q = pch(np.column_stack((t, v)), np.linspace(0, t[-1], n))
    # 发梢最后一段逐渐收尖，避免描边挤在钝头上。
    q[:,3:] *= (1-.7*smoothstep(.73,1,np.linspace(0,1,n)))[:,None]
    centers = q[:, :3].copy()
    centers[:, 0] += c.cx
    tangent = np.gradient(centers, axis=0)
    tangent /= np.linalg.norm(tangent, axis=1, keepdims=True)
    u = np.cross(tangent, axis)
    u /= np.maximum(np.linalg.norm(u, axis=1, keepdims=True), 1e-6)
    h = np.cross(u, tangent)
    ang = np.arange(m) * (2*np.pi/m)
    rr = [p + np.outer(np.cos(ang)*w, e) + np.outer(np.sin(ang)*r, f)
          for p, e, f, (w, r) in zip(centers, h, u, q[:, 3:])]

    def tint(ctx, cur):
        s, v = ctx.uv.T
        ridge = np.sin(6*np.pi*v + 1.8*s)
        k = np.clip(.3 + .26*ridge + .26*smoothstep(.48, .92, s) - .2*ctx.nrm[:, 2], 0, 1)
        o = a + (b-a)*k[:, None]
        hl = np.exp(-((s-glint-.012*np.sin(81*v))/.033)**2)*np.maximum(0, -ridge)
        return (o + (.92-o)*hl[:, None]*.22).astype(F32)
    part = c.R.loft(name, rr, Skin(a, tint, shade=.17), cap0=True, cap1=True, line=line, dense=1.35)
    part.ink = ink
    c.add(part, 'head')


def bow(g, base, slope, length, sign):
    # 两片白绸从结心向外展开，束口收紧，边缘反折。
    c = g.c
    x, d, y = base
    org = np.array([c.cx+x, d, y])
    e = np.array([sign*np.cos(slope), .04, np.sin(slope)])
    z = np.array([-sign*np.sin(slope), 0, np.cos(slope)])
    a = np.arange(16)*np.pi/8
    rr = []
    for s, w, r in [(-.09,.1,.08),(.15,.17,.12),(.52,.27,.16),(.87,.32,.19),
                    (.98,.31,.18),(1,.27,.15),(.94,.23,.11),(.75,.19,.08)]:
        lift = np.outer(np.sin(a)*r+.035*np.cos(3*a), [0,1,0])
        rr.append(org + length*(s*e + np.outer(np.cos(a)*w,z) + lift))
    mat = c.flat('#fff6ef', c.R.band('u', .75, 1, '#d8c8c4', soft=.04), shade=.24)
    c.add(c.R.loft('bow_loop', rr, mat, cap0=True, cap1=True, line=.43, dense=1.8), 'head')


def head(g):
    c = g.c
    # 正脸的下巴被裁掉，依据原画最后十行的弧度补到颏尖。
    load = facehd._load
    def portrait(path):
        a = load(path)
        if os.path.basename(path) != 'sisB.png':
            return a
        b = np.ones((2200, 2048, 4), a.dtype)
        b[:2040] = a[:2040]
        y, x = np.ogrid[2040:2200, :2048]
        w = np.interp(y, [2040,2075,2110,2132,2145,2150], [208,154,97,55,24,0])
        b[2040:][np.abs(x-875)<w,:3] = np.median(a[2010:2040,820:930,:3],(0,1))
        return b
    facehd._load = portrait
    try:
        c.face_hd(eyes=((602,1492),(1148,1492)), chin=2150, dx=26.7, hair=(514,92), gain=.39, s_eye=1118, s_chin=1600)
    finally:
        facehd._load = load
    c.ear_pts = [(x*.9,y*.9) for x,y in [(595,504),(579,489),(563,490),(550,504),(545,530),
        (551,565),(567,594),(590,622),(610,635),(628,631),(625,577),(611,527)]]
    c.egg(crown=68, hw=66, f=78, b=79, mid=136)
    w = [(65,8,5,16),(68,23,25,32),(75,39,43,45),(84,50,56,57),(100,60,72,68),
         (118,66,79,75),(135,68,80,78),(146,68,78,77),(156,66,73,74),(165,64,69,69),
         (176,62,65,62),(182,60,62,57),(195,52,56,46),(203,44,51,35),(211,32,46,29)]
    h = Hair(c,w,light=HAIR,dark=DARK,ink=INK)
    c.hair_hd((506,85),fit=False,nape=209,flow=162)
    # 斜分的三束刘海从左向右扫过眉心。
    fringe = [(-62,171),(-41,146),(-22,113),(-7,154,-4),(-5,124),(13,156,-2),
              (14,124),(31,149,-3),(32,135),(47,158,-2),(62,171)]
    rear = [(70,172,-2),(78,159),(89,154),(101,156),(111,168),(116,183),
            (128,191),(139,198,-1),(146,196),(155,205,0),(163,201),(173,207,0)]
    outline = fringe + rear + [(180,203)] + [(-a,y,*o) for a,y,*o in reversed(rear)]
    E = [('t' if o else 'v','A',a,y,*o) for a,y,*o in outline]
    c.head()
    c.ears(cy=178,k=.86,fwd=3)
    h.tuck(185,202)
    h.mass(E,crown=(0,-5),rows=21,low=6)
    colors = HAIR,DARK,INK
    for s in (1,-1):
        def lock(name, path):
            strand(c,name,[(s*x,*p) for x,*p in path],colors,axis=(0,1,0),n=19)
        lock('temple',[(45,29,100,10,9),(55,26,137,13,9),(53,26,173,10,6),
                       (51,23,211,9,5),(45,21,235,5,3),(37,18,245,.45,.4)])
        lock('tuft',[(49,32,132,12,9),(53,34,164,9,6),(49,39,179,6,4),(44,44,188,.4,.4)])
    strand(c,'wisp',[(-53,27,105,6,6),(-65,23,129,4,5),(-75,20,152,2,3),(-72,18,169,.4,.4)],colors)
    root = (3,-61,84,18,19)
    strand(c,'pony',[root,(9,-84,64,26,21),(19,-105,71,29,22),(29,-117,114,30,23),
        (46,-125,163,29,22),(60,-125,205,21,19),(57,-120,242,14,12),(40,-113,266,.6,.5)],colors,n=32,m=18)
    for path in [
        [(27,-110,92,15,12),(45,-125,137,24,17),(70,-130,185,16,15),(91,-129,224,6,7),(83,-118,248,.5,.5)],
        [(29,-116,113,17,13),(54,-133,148,16,10),(78,-144,179,7,6),(104,-136,188,.4,.4)],
        [(10,-102,76,13,13),(19,-110,140,20,17),(31,-101,199,15,14),(28,-89,237,.4,.4)],
        [(38,-130,144,14,14),(46,-148,187,12,12),(48,-150,212,7,7),(66,-138,240,.5,.5)],
        [(26,-114,145,18,17),(36,-142,207,15,14),(34,-135,238,8,8),(14,-124,259,.4,.4)]]:
        strand(c,'pony_tip',path,colors,n=18)
    c.hairtie((c.cx+3,-64,80),(0,-.77,-.64),28,c.flat(CREAM),w=12)
    for s in (-1,1):
        bow(g,(2,-55,67),-.07,42,s)
    g.T.blob('bow_center',(c.cx+2,-54,68),(8,8,7),c.flat(CREAM),'head',n=16)


def neckline(g, table, mat, edge, drop, radius, width):
    # 领口前低后高。颈根到锁骨整圈封闭，滚边沿肩部曲面走。
    c = g.c
    g.top(table)
    y0 = table[0][0]
    def tilt(d,y):
        return np.interp(d,[-36,-12,0,16,30],[-6,-2,1,drop*.42,drop])*smoothstep(y0+66,y0,y)
    g.F.coat('bodice',table,mat,y0,table[-1][0],rows=35,n=64,tilt=tilt,under=False,mode='coat')
    rim(g,edge,y0,tilt,[(width,.1),(width,1.7),(width-2,2.4),(2,2.4),(0,1.8),(-1,0),(1,-3)])
    a = np.arange(52)*np.pi/26
    ring = g.T.wrap(y0,a,0)
    ring[:,2] += tilt(ring[:,1],y0)
    def neck(y):
        return np.stack([c.cx+radius*np.sin(a),-6+radius*1.17*np.cos(a),0*a+y],1)
    start = neck(y0-10)
    rr = [neck(c.chin-42),neck(c.chin-10),start]
    for t in (.19,.42,.72,.93,1,1.10):
        p = start+(ring-start)*t
        p[:,2] += np.sin(t*np.pi)*3+max(t-1,0)*28
        rr.append(p)
    skin = c.flat(SKIN,c.R.band('y',0,c.chin+12,'#e8ad95',soft=2,
        wave=lambda x,d,y: ((x-c.cx)/20)**2*6),
        c.R.line('F',[(c.cx+x,y0+y) for x,y in [(6,16),(14,13),(31,11)]],
                 '#b17760',1.1,both=True,alpha=.7),shade=.17)
    c.add(c.R.loft('neck',rr,skin,cap1=True,line=.3),'neck')
    return tilt


def skirt(g, profile, colors, drop, pleats=False):
    # 斜裁裙摆有软褶，腰褶向下消失，底边翻回深色内衬。
    c = g.c
    a = np.arange(96)*np.pi/48
    co,sn = sup(a,2.05)
    y0,y1 = profile[0][0],profile[-1][0]
    def ring(y,off=0,dy=0):
        w,f,b = pch(profile,y)[0]
        t = (y-y0)/(y1-y0)
        wave = np.cos(10*a+.35)
        fold = (2.0*wave-3.8*np.exp(-((np.abs(sn)-.65)/.065)**2))*t**1.6
        if pleats:
            fold += 2.5*(1-t)**4*np.cos(a*16)
        k = off+fold
        return np.stack([g.cx+(w+k)*sn, (np.where(co>0,f,b)+k)*co,
            y+dy+t**2*(drop*(.55+.45*np.abs(co)**1.4)+1.8*wave)],1)
    rr = [ring(y0,-4)]+[ring(y) for y in np.linspace(y0,y1,27)]
    rr += [ring(y1,-1,1)]+[ring(y,-4.5) for y in np.linspace(y0,y1,27)[:-13:-1]]
    mat = g.F.pic(*colors,parts=('skirt',),tol=.135,no=(SKIN,CREAM),edge=2.5)
    mat.layers.append(lambda ctx,cur:np.where((ctx.uv[:,0]>lip)[:,None],rgb(colors[1])*.87,cur).astype(F32))
    p = c.R.loft('skirt',rr,mat,line=.49)
    lip = float(np.asarray(p.uv)[28*97,0])
    i = slice(97*16,97*17)
    v = np.asarray(p.v)[i,:2]
    if np.sum((v-v.mean(0))*np.asarray(p.n)[i,:2])<0:
        p.f,p.n = np.asarray(p.f)[:,::-1],-np.asarray(p.n)
    # 内衬只保留布色，远看减面后避免内层描边翻到外面。
    p.line = np.where(np.asarray(p.uv)[:,0] < lip,.49,0.)
    c.add(p,'coat')


def skirt_weights(x,y):
    # 左右腿之间保留平滑过渡。膝盖抬高前，让腰下的布料逐渐跟着大腿。
    mix = smoothstep(-34,34,x)
    share = .85*smoothstep(499,625,y)
    return share*mix,share*(1-mix)


def drape(c):
    # 骨骼朝下收臂时给裙摆留出手掌宽度。袖子和手的静止轮廓仍按原画。
    for side,s in [('L',1),('R',-1)]:
        for name,delta in [('uarm',7),('farm',-9),('hand',-30)]:
            key = name+side
            c.B.J[key] = c.B.J[key]+[s*delta/c.R.S,0,0]
    old = c.B.weights
    left,right,hips = [BONES.index(k) for k in ('thighL','thighR','hips')]
    def weights(v,mode):
        w = old(v,mode)
        if mode == 'coat':
            x,d,y = c.R.art(np.asarray(v))
            a,b = skirt_weights(x-c.cx,y)
            w[:,hips] += w[:,left]+w[:,right]-a-b
            w[:,left],w[:,right] = a,b
        return w
    c.B.weights = weights


def tights(g, rows, y):
    mat = g.c.flat('#fbf6ee',g.R.band('y',0,y,'#d8c9c7',soft=2,
        wave=lambda x,d,v: -((np.abs(x-g.cx)-20)/50)**2*6),shade=.19)
    # 膝窝与膝盖的窄折影，边缘收细。
    knee = g.c.J['knee'][2]
    mat.layers.append(g.R.area('F',[(g.cx+x,knee+k) for x,k in
        [(23,-5),(32,3),(44,5),(53,-4),(48,10),(40,15),(30,12)]],
        '#dacac1',soft=2,alpha=.53,both=True))
    for x in (31,49):
        mat.layers.append(g.R.line('B',[(g.cx+x,knee-6),(g.cx+x+2,knee),(g.cx+x,knee+8)],
                                   '#baa39c',1.6,alpha=.62,both=True))
    g.F.pants(mat,[(490,63,48,47,2.2),(525,70,53,55,2.25),(555,73,53,56,2.3),
                   (571,73,47,50,2.3)],[(h,g.cx+x,w,d,r,r) for h,x,w,d,r in rows],575,end=4)


def hand(g, end, turn):
    c = g.c
    wrist = c.J['wrist']
    g.T.hand(wrist,end,s=.83,curl=.09,thin=1.04,splay=2.25,sk=SKIN,dark='#d89576')
    # 从袖口到掌心逐渐翻腕，在正面也能看出拇指与其余四指的间距。
    for p in c.P.parts:
        if not p.name.startswith(('hand','finger','thumb')):
            continue
        x,d,y = g.R.art(np.asarray(p.v))
        sign = np.sign(x-g.cx)
        dx,dd,dy = np.subtract(end,wrist)
        t = ((np.abs(x-g.cx)-wrist[0]+g.cx)*dx+(y-wrist[2])*dy)/(dx*dx+dy*dy)
        u,v = np.abs(x-g.cx)-(wrist[0]-g.cx)-dx*t,d-wrist[1]-dd*t
        a = turn*smoothstep(.02,.62,t)
        cs,sn = np.cos(a),np.sin(a)
        x += sign*((cs-1)*u-sn*v)
        d += sn*u+(cs-1)*v
        p.v = g.R.P(np.stack([x,d,y],1))
        nx,nd,nz = np.asarray(p.n).T
        p.n = np.stack([cs*nx+sign*sn*nd,cs*nd-sign*sn*nx,nz],1).astype(F32)


def build():
    c = Cast('sisB',tex=int(os.environ.get('ECHO_TEX',2048)),side=546,cx=511.5)
    c.skin(SKIN,'#e6ab91')
    c.body(chin=233,eye=170,hw=47,hd=1,sh=(582,-8,284),el=(614,-5,398),
           wr=(674,6,507),tip=(715,16,577),hip=(548,553),knee=(550,0,723),
           ankle=(548,-14,911),waist=424,crotch=575,nb=249,rarm=21,rleg=32,gait=.56)
    g = G(c)
    head(g)
    table = [(253,39,30,34,2),(260,65,38,44,2.1),(269,81,42,50,2.1),(285,82,47,52,2.15),
             (309,72,58,52,2.2),(337,69,68,50,2.25),(350,68,67,48,2.25),(378,65,62,44,2.2),
             (397,63,60,44,2.2),(411,66,61,46,2.2),(421,64,57,45,2.2),(431,66,59,46,2.2)]
    pic = lambda name:g.F.pic(ROSE,SHADE,EDGE,parts=(name,),tol=.14,no=(SKIN,CREAM,HAIR),edge=3.5)
    body = pic('bodice')
    def shoulders(ctx,cur):
        x,d,y = g.R.art(ctx.pos)
        k = (smoothstep(290,268,y)*smoothstep(5,-12,d)*smoothstep(26,39,np.abs(x-g.cx)))[:,None]
        return (cur+(rgb(ROSE)-cur)*k).astype(F32)
    body.layers.append(shoulders)
    trim = c.flat(ROSE,g.R.band('u',.04,.16,'#c48183',soft=.025),shade=.23)
    neckline(g,table,body,trim,24,19.5,10)
    st = [((573,264),(571,308),-9,19),((586,266),(570,327),-9,26),((597,277),(573,340),-9,29),
          ((607,302),(578,357),-8,30),((620,340),(586,381),-7,30),((636,380),(598,407),-6,29),
          ((644,391),(601,423),-5,30),((646,403),(606,432),-4,28),((662,432),(620,457),0,28),
          ((681,465),(633,488),4,30),((682,481),(639,495),5,26),((680,488),(651,502),6,19)]
    sleeve = pic('sleeve')
    sleeve.layers.append(armseam(g,EDGE,y1=358))
    g.F.tube('sleeve',g.S(st),sleeve,'sleeve',n=32,rows=34,cap0=True,cap1=True)
    cuff = [((678,481),(648,497),5,16),((682,484),(648,500),5,20),((690,501),(658,517),6,19),
            ((689,503),(659,518),6,18),((685,505),(663,515),6,13)]
    g.F.tube('cuff',g.S(cuff),c.flat(ROSE), 'arm',n=28,cap1=True)
    hand(g,(712,16,577),.7)
    skirt(g,[(420,64,56,44),(440,72,62,48),(480,84,69,63),(520,94,76,72),
             (578,106,84,86),(636,116,92,94)],(ROSE,SHADE,EDGE),25)
    tights(g,[(588,37,36,0,42),(620,38,33,2,40),(660,39,29,4,35),(689,38,26,2,32),
              (711,37,25,1,30),(722,38,25,0,30),(740,41,24,-5,29),(763,42,25,-10,29),
              (784,42,25,-14,29),(813,41,23,-16,27),(850,39,19,-16,23),(884,37,16,-15,20),
              (905,37,16,-14,20),(930,37,16,-14,20)],682)
    g.T.sneaker((548,-14),3,-46,84,yb=981,col='#f3f2f1',white='#fafafa',dark='#c7c5ca',
                inkl=.22,lace='#fffdfa',sole=13,wide=.93,high=5,dip=14,rim='#faf8f4',line='#595257',toe=.74)
    drape(c)
    clean(c,'neck','bodice','sleeve','skirt','leg','cuff','boot','lace','bow','knot')
    return g.done()

