# 嘘声团男成员。帽子、夹克、腰带也供女款使用。
import os
import numpy as np
from kit.cast import Cast
from kit.base import F32, Skin, rgb, smoothstep, catmull
from kit.locks import Hair
from kit.fine import pch
from people.scientist import G, clean, vshirt

INK = '#292730'
SKIN = '#ffdbbc'


def tuft(g, name, points, col, dark, shine, both=False, axis=(0, 1, 0), n=15):
    # 沿每绺头发的中心线放椭圆截面，起点埋在发层里。两条窄反光跟随发流。
    a = np.linspace(0, 2*np.pi, 12, endpoint=False)
    path = catmull(np.asarray(points, float), n)
    rings = []
    for (x, d, y, w, h), tangent in zip(path, np.gradient(path[:, :3], axis=0)):
        side = np.cross(axis, tangent)
        side /= max(np.linalg.norm(side), .001)
        front = np.cross(tangent, side)
        front /= max(np.linalg.norm(front), .001)
        rings.append([g.cx+x, d, y] + np.outer(w*np.sin(a), side) + np.outer(h*np.cos(a), front))
    def streak(ctx, cur):
        u, v = ctx.uv.T
        light = .5 + .36*np.cos(2*np.pi*v) - .16*u
        base = rgb(dark)+(rgb(col)-rgb(dark))*light[:, None]
        k = np.exp(-((u-.37)/.12)**2) * (.5+.5*np.cos(31*v+2*u))**3
        return (base + (rgb(shine)-base)*k[:, None]*.62).astype(F32)
    g.F.add(g.R.loft(name, rings, Skin(rgb(col), streak, shade=.14),
                     cap0=True, cap1=True, line=.43, dense=1.6), 'head', both=both)


def crop(g, rows, fringe, edge, light, dark, gloss, cy):
    # 额前和后颈的尖分开排，后脑和两鬓从同一组色阶取色。
    c = g.c
    h = Hair(c, rows, light=light, dark=dark, ink=INK)
    # 帽檐在额上留下浅影，眉眼留清。
    def shade(ctx,cur):
        x,d,y=g.R.art(ctx.pos)
        shadow=.13*smoothstep(c.eye-12,c.eye-29,y)*smoothstep(0,28,d)
        return (cur*(1-shadow[:,None])).astype(F32)
    c.head(extra=[shade])
    c.ears(cy=cy, k=.99, fwd=11)
    h.tuck(cy-17, cy+19, amt=9)
    # 耳后到颈窝用深色内发层衔接，避免斜侧面透到背景。
    angles = np.linspace(69,291,53)
    bottom = np.interp(np.minimum(angles,360-angles),[72,83,98,115,142,180],
                       [cy-9,cy+5,cy+12,cy+22,cy+29,cy+33])
    inside = [h.ring((cy-42)*(1-t)+bottom*t, angles, off=-5-4*t**3) for t in np.linspace(0,1,10)]
    inside += [inside[-1]*[s,s,1]+[(1-s)*g.cx,0,-dy] for s,dy in [(.83,1),(.55,1),(.28,5)]]
    g.F.add(g.R.loft('hair_under',inside,c.flat(.63*rgb(dark)+.37*rgb(light)),closed=False,line=.26),'head')
    border = [(-a,y,*o) for a,y,*o in edge[::-1]] + fringe + edge[:-1]
    def paint(lip):
        def streak(ctx, cur):
            u,v = ctx.uv.T
            x,d,y = g.R.art(ctx.pos)
            fl = np.cos(2*np.pi*(v*12 + u*.56))
            k = np.clip(.78 + .08*fl - .56*smoothstep(cy-14, cy+30, y)
                        - .35*smoothstep(lip-.03, lip+.02, u), 0, 1)
            base = rgb(dark)+(rgb(light)-rgb(dark))*k[:,None]
            gl = np.exp(-((y-cy+25+3*fl)/5)**2)*(.15+.13*fl)
            return (base+(rgb(gloss)-base)*gl[:,None]).astype(F32)
        return Skin(rgb(light), streak, shade=.19)
    h.mass([('t' if o else 'v','A',a,y,*o) for a,y,*o in border],
           rows=11, low=5, skin=paint, bulge=1.4, t=5)


def hat(g, girl=False):
    # 前高后低的六片帽，帽舌两角压低。后开口另有调节带和扣。
    g.T.cap((6, 141 if girl else 125),
            [(0,67,75,77),(9,66,75,77),(32,63,72,74),(43,59,68,70),
             (54,49,57,59),(64,34,41,42),(71,15,19,20)], 75,
            th=10, brim=(48,124 if girl else 109,143 if girl else 128),
            col='#69686a' if girl else '#63615f', dark='#434147', ink='#262428',
            back=(24,31), hair='#64495d' if girl else '#777572', eyes=False,
            a=73, bw=.98, puff=.85, bh=(0,5), rowst=(.83,))


def head(g):
    c = g.c
    c.face_hd(eyes=((760,1348),(1301,1348)), chin=2022, dx=26.9, s_eye=1233, s_chin=1842)
    c.ear_pts = [(u*.9,v*.9) for u,v in [(354,579),(340,554),(318,543),(297,552),(283,577),
        (283,612),(297,645),(324,680),(344,699),(377,702),(363,647)]]
    c.egg(crown=62, hw=58, f=64, b=62, mid=123)
    rows = [(85,48,61,51),(103,60,72,65),(119,64,73,68),(137,65,72,68),
            (156,62,71,65),(175,55,65,57),(188,50,60,45),(208,32,46,27)]
    edge = [(50,123),(57,169,0),(73,139),(86,136),(100,140),(111,156),
            (119,183,2),(128,176),(137,199,2),(145,191),(154,205,1),(164,197),(174,207,1),(180,200)]
    crop(g, rows, [(-42,115),(-32,135,1),(-26,118),(-18,107),(-4,112),
          (8,112),(16,115),(17,136,1),(23,115),(38,136,1)],
         edge, '#a6a39b','#575553','#dad6cb',164)
    tuft(g,'fringe',[(-8,63,101,15,7),(-6,71,116,15,5),(-1,73,134,9,4),
         (5,74,146,4,2),(10,73,153,.3,.3)],'#aba8a0','#736f69','#d4d2c9')
    tuft(g,'fringe_small',[(-21,63,108,7,5),(-18,72,121,5,4),(-13,75,134,3,3),
         (-5,77,146,.3,.3)],'#a6a39b','#6c6964','#dedbd3')
    for i, pts in enumerate([
        [(50,3,119,7,5),(61,3,128,7,7),(69,3,137,4,5),(79,2,142,.3,.3)],
        [(48,-7,128,9,6),(59,-6,141,10,8),(65,-6,152,4,5),(73,-8,160,.3,.4)]]):
        tuft(g,'flick%d'%i,pts,'#a29f97','#605e5b','#dad6cc',True)
    tuft(g,'nape',[(37,-31,165,8,7),(41,-31,181,6,7),(46,-24,198,.35,.35)],
         '#939089','#5b5754','#aca9a4',True)
    tuft(g,'temple',[(52,21,121,8,7),(57,31,139,9,6),(52,34,155,6,5),(45,39,170,.35,.5)],
         '#aaa79e','#75716e','#d9d5ce',True)
    hat(g)


def jacket(g, body, op, girl=False):
    c, F, R, X, cx = g.c, g.F, g.R, g.X, g.cx
    col, dim = ('#68666a','#46444d') if girl else ('#605e5e','#413f46')
    z = 19 if girl else 0
    start, end = body[0][0], body[-1][0]
    gate = op[-1][1]
    def ribs(ctx, cur):
        v = ctx.uv[:,1]
        return (cur*(1-.15*np.maximum(np.cos(v[:,None]*2*np.pi*87),0)**3)).astype(F32)
    def tone(ctx, cur):
        # 背面也按正面的炭灰布取色，仅沿用背面衣褶明暗。
        val = np.mean(cur,axis=1)
        return (rgb(dim)+(rgb(col)-rgb(dim))*np.clip((val-.23)*7,.02,1.12)[:,None]).astype(F32)
    def mask(x,y,w,h):
        return g.both([(x,y),(x+w,y),(x+w,y+h),(x,y+h)])
    masks = mask(537,300+z,62,45)+mask(563,400,46,68)+mask(511,215,38,303)+mask(542,239,72,69)
    masks += [('B',g.q([(430,180),(595,180),(595,291),(430,291)]))]
    cloth = F.pic(col,dim,parts=('jacket',),no=('#d6cec6',),mask=masks,tol=.145)
    cloth.layers.extend([tone, R.line('F',g.q([(557,256+z),(582,284+z),(596,306+z)]),INK,1.4,both=True)])
    if girl:
        cloth.layers.append(R.line('B',g.q([(512,252),(512,478)]),INK,1.1))
    F.coat('jacket', body, cloth, start, end-22, rows=32, n=64, open=op, lining='#393740',
           back=(c.flat('#36343d'),336,4), mode='coat',lip=12)
    F.hem('waistband',c.flat(col,ribs),[(end-26,-3),(end-23,1),(end-20,1.5),
          (end-10,1.6),(end-2,1),(end,0),(end-1,-7)],gate,mode='coat')
    # 脖子到锁骨整圈收口，衬衫领沿贴在外套的内层。
    a = np.linspace(0,2*np.pi,38,endpoint=False)
    neck = [(182,21,16,30),(212,20,19,30),(230,20,20,29),(236,21,22,30),
            (244,28,25,34),(251,44,29,37),(269,51,35,38),(289,48,41,38),(305,44,39,40)]
    rr = [np.stack([cx+w*np.sin(a), np.where(np.cos(a)>0,f,b)*np.cos(a),0*a+y+z],1) for y,w,f,b in neck]
    skin = Skin(c.SK,R.band('y',0,235+z,tuple(c.SKD),soft=3),
                R.line('F',g.q([(518,262+z),(526,258+z),(544,255+z)]),'#b27664',1.25,both=True),shade=.19)
    F.add(R.loft('neck',rr,skin,cap1=True,line=.4),'neck')
    V = ([(0,289),(12,288),(26,284),(38,278),(48,276)] if girl else
         [(0,295),(7,273),(23,269),(37,264),(48,263)])
    belt_y = 451 if girl else 473
    tee = F.pic('#dfd7ce','#b9aaa5',views='F',parts=('shirt',),tol=.21)
    vshirt(g,[(250,9),(380,11),(440,15),(485,13)],V,belt_y+3,tee,half=48)
    F._bvh = {}
    up = [(X(511.5+x),float(c.at(X(511.5+x),y))-8,y+2) for x,y in V]
    F.strip('binding',up,4.5,2.5,c.flat('#d2c9bf'),'chest',n=22,line=.31)
    # 后领高，前端和拉链相接，领里压暗。
    def sym(p):
        return np.vstack([p,p[-2::-1]*[-1,1,1]])
    top = sym(np.array([(25,54,298),(33,49,275),(51,41,252),(62,24,236),(55,-16,218),
                        (37,-42,208),(0,-52,204)],float))
    base = sym(np.array([(24,54,304),(32,42,276),(40,32,254),(46,16,244),(43,-19,240),
                         (30,-42,242),(0,-56,243)],float))
    # 领尖的深度沿各自的胸口曲面走，女款胸围较深。
    for section in (top,base):
        for i in [0,1,2,-1,-2,-3]:
            x,d,y=section[i]
            section[i,1]=max(d,float(c.at(cx+x,y+z))+1.8)
    rings=[]
    for v, offset in [(0,-6),(.05,-1),(.4,0),(.91,0),(1,-.7),(.96,-4),(.6,-5),(.25,-6),(0,-6)]:
        r = catmull(base+(top-base)*v,49)
        r[:,:2] *= (1+offset/52)
        rings.append(r+[cx,0,z])
    mat = c.flat(col,R.band('u',.52,1,'#47454a',soft=.04),shade=.29)
    F.add(R.loft('stand',rings,mat,closed=False,line=.48),'chest')
    # 领外缘的包边向下延伸到拉链。
    F.strip('piping',rings[4][:25],3.4,2.5,c.flat('#96908b'),'chest',n=31,line=.32)
    # 两条斜胸嵌线和插袋。
    for name, pts in [('welt',[(544,329+z),(591-6*girl,311+z),(591-6*girl,316+z),(544,334+z)]),
                      ('pocket',[(573-5*girl,413),(579-5*girl,409),(599-5*girl,451),(593-5*girl,456)])]:
        F.patch(name,g.q(pts),2,('jacket',),c.flat(col,R.line('F',g.q(pts+[pts[0]]),INK,1.4,
                both=True,smooth=False,taper=.01)), 'coat',rnd=.9,grid=4,bev=.8,line=.44)
    # 拉链齿与拉头。下摆和上身接缝处沿一条曲线。
    yy = np.linspace(290+z,end-1,29)
    xx = cx+pch(op,yy,1)+1
    zipline = [(x,float(c.at(x,y))+1.2,y) for x,y in zip(xx,yy)]
    def teeth(ctx, cur):
        y = R.art(ctx.pos)[2]
        return (cur * (1-.48*((y*.37)%1 < .38))[:,None]).astype(F32)
    F.strip('zip',zipline,4,3,c.flat('#aba299',teeth),'coat',n=37,line=.3)
    x,d,y = zipline[-1]
    for key,dy,w,h in [('slider',-5,3.7,4),('pull',5,2.6,7)]:
        c.box(key,x,y+dy,d+3,w,h,2,c.flat('#afa69a'),mode='coat',rnd=1.4,line=.33)
    # 内腰带独立成圈，带扣和两颗铆钉分开。
    d = float(c.at(cx,belt_y))-10
    c.belt(c.flat('#453d38'),belt_y-11,belt_y+11,74,d,55,t=3,n=42,mode='coat',name='belt')
    c.box('plate',cx,belt_y,d+3,15,10,2.5,c.flat('#938e86'),mode='coat',rnd=2,line=.44)
    g.T.frame('buckle',(cx,d+5,belt_y),(1,0,0),(0,0,-1),15,10,1.25,'#4a423f','coat',bar=False)
    for i,dy in enumerate([-3,3]):
        g.T.blob('rivet%d'%i,(cx-10,d+6,belt_y+dy),(1.4,1,1.4),c.flat('#d1c6b7'),'coat',n=8)


def arms(g, girl=False):
    c, F, R, X = g.c,g.F,g.R,g.X
    col, dim = ('#68666a','#46444d') if girl else ('#605e5e','#413f46')
    st = [((604,256),(593,300),-11,20),((613,259),(593,331),-12,30),
          ((621,273),(593,352),-12,34),((637,319),(597,377),-13,36),
          ((650,360),(610,404),-12,35),((662,378),(620,423),-10,34),
          ((671,401),(632,451),-5,34),((688,436),(641,468),6,36),
          ((697,455),(648,480),13,35),((696,470),(662,489),18,27),
          ((692,475),(665,489),19,21)]
    def fit(p):
        x,y = p
        return (X(x- (16+5*np.clip((y-270)/150,0,1))*girl),y+girl*(15-10*np.clip((y-265)/190,0,1)))
    def stations(st):
        return [(fit(a),fit(b),d,r-2*girl) for a,b,d,r in st]
    sleeve=F.pic(col,dim,parts=('sleeve',),tol=.15,mask=g.both([(604,303),(664,303),(664,360),(604,360)]))
    F.tube('sleeve',stations(st),sleeve,'sleeve',n=30,rows=35,cap0=True,cap1=True)
    cuff = [((696+t*.45+o,469+t-o*.45),(660+t*.45-o,489+t+o*.45),17+t*.26,22+o)
            for t,o in [(-2,-3),(1,2),(4,2),(21,1),(23,0),(22,-7)]]
    def rib(ctx,cur):
        return (cur*(1-.25*np.maximum(np.cos(ctx.uv[:,1]*138),0)**4)[:,None]).astype(F32)
    F.tube('cuff',stations(cuff),c.flat(col,rib),'arm',n=30,rows=9,cap1=True)
    F._bvh={}
    badge=[(g.cx-d,y+girl*11) for d,y in [(-9,308),(17,308),(17,338),(-9,338)]]
    F.patch('badge',badge,1.8,('sleeve',),c.flat('#706e72',R.band('y',310+girl*11,336+girl*11,col,soft=.55)),'sleeve',ang=90,both=girl,grid=5,line=.45)
    wx = X(689-21*girl)
    g.T.hand((wx,23,498+5*girl),(X(729-10*girl),37,577-4*girl),s=.89-.07*girl,
             sk=tuple(c.SK),dark=tuple(c.SKD),thin=.9,curl=.22,splay=1.62)
    # 袖口以内保持原位，掌背向外转，让四指在正面也能分开。
    for p in c.P.parts:
        if not p.name.startswith(('hand','finger','thumb')):
            continue
        x,d,y=R.art(np.asarray(p.v))
        sign=np.sign(x-g.cx)
        dt=y-(498+5*girl)
        u=np.abs(x-g.cx)-(wx-g.cx)-dt*(.5+.22*girl)
        v=d-23-dt*.18
        angle=.60*smoothstep(0,44,dt)
        sn,cs=np.sin(angle),np.cos(angle)
        x+=sign*((cs-1)*u-sn*v)
        d+=sn*u+(cs-1)*v
        p.v=R.P(np.stack([x,d,y],1))
        nx,nd,nz=np.asarray(p.n).T
        p.n=np.stack([cs*nx+sign*sn*nd,cs*nd-sign*sn*nx,nz],1).astype(F32)


def trousers(g):
    c,F,X,R = g.c,g.F,g.X,g.R
    denim = F.pic('#39383e','#232329',parts=('pelvis','leg'),tol=.12,edge=2)
    pl = [(477,75,54,49,2.2),(488,82,58,54,2.25),(517,84,59,59,2.3),
          (543,88,58,62,2.3),(563,90,55,59,2.3)]
    leg = [(583,560,43,0,51),(608,562,41,1,48),(644,566,38,1,45),(672,569,35,0,42),
           (698,572,35,-2,40),(711,573,32,-6,39),(729,575,32,-10,39),(748,577,31,-14,38),
           (766,578,35,-18,39),(783,579,34,-21,37),(804,581,30,-24,34),(824,582,28,-26,32),
           (838,583,32,-27,34),(847,584,29,-27,33),(855,585,23,-28,27),(865,586,20,-28,24)]
    F.pants(denim,pl,[(y,X(x),w,d,r,r) for y,x,w,d,r in leg],566)
    F._bvh={}
    F.patch('seat_pocket',g.q([(535,511),(582,508),(582,548),(558,561),(535,551)]),1.4,
            ('pelvis',),c.flat('#38373d'),'pants',ang=180,grid=6,line=.36)
    leather = F.pic('#474440','#302e30',parts=('boot',),views='F',tol=.115)
    F.boot(leather,c.flat('#272628'),(X(586),-28,-28),23,
           [(851,-60),(880,-58),(906,-56),(920,-58),(966,-61)],
           [(5,851),(2,888),(1,906),(9,921),(20,931),(40,937),(60,942),(73,951),(75,965)],
           [(-63,0,0),(-58,15,0),(-43,23,0),(-18,23,0),(9,25,1),(32,28,2),
            (53,27,2),(68,21,1),(75,10,1),(77,0,0)],
           [(-63,956,972),(-33,958,976),(-20,962,970),(3,965,975),(38,969,981),(76,962,976)],
           (25,2.3),[967,963,957,952,948,945,942,940,938,936,933,929,924,918,912,906,897,883,870,858,851],n=36)
    F._bvh={}
    F.strip('boot_seam',[(X(594),4,855),(X(594),2,885),(X(595),2,905),(X(600),15,924),
            (X(606),26,932)],3,2,c.flat('#27262a'),'foot',n=15,line=.2)


def build():
    c = Cast('grunt',tex=int(os.environ.get('ECHO_TEX',2048)),side=486)
    c.skin(SKIN,'#df9e80')
    # 轴心朝袖山移，手腕内收，跑步时手指留在夹克外。
    c.body(chin=221,eye=156,hw=46,hd=10,sh=(614,-11,276),el=(645,-10,398),
           wr=(686,23,498),tip=(730,37,576),hip=(560,560),knee=(574,-7,715),
           ankle=(586,-28,908),waist=469,crotch=566,nb=236,rarm=28,rleg=42)
    g=G(c)
    head(g)
    body=[(232,45,33,48,2),(244,64,40,54,2.1),(258,98,46,62,2.2),(272,102,49,66,2.25),
          (300,97,54,70,2.3),(330,90,61,70,2.3),(368,86,68,69,2.3),(397,83,71,65,2.3),
          (421,86,75,69,2.3),(461,94,83,76,2.4),(475,91,81,74,2.4),(488,87,78,70,2.4),
          (513,90,80,71,2.4)]
    jacket(g,body,[(232,41),(259,34),(292,25),(328,23),(420,29),(489,36),(513,37)])
    arms(g)
    trousers(g)
    clean(c,'neck','jacket','shirt','stand','sleeve','leg','pelvis','boot','cap','hair')
    return g.done()

