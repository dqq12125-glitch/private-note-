# 女矿工。短卷发向外翻，白内衫、尖领衬衣和分片皮马甲叠穿，双腰包不对称。
import os
import numpy as np
from kit.cast import Cast
from kit.base import rgb, smoothstep, F32
from people.scientist import G, vshirt
from people.grunt import crop, tuft
from people.miner import helmet, shirt, sleeves, trousers, finish, patch, SEAM, BRASS

RUST, LEATHER, SAND = '#a36b48','#603924','#dec29f'


def portrait(g):
    c = g.c
    c.face_hd(eyes=((764,1196),(1271,1196)),chin=1887,dx=23.9,s_eye=1229,s_chin=1810)
    c.ear_pts = [(x*900/512,y*900/512) for x,y in [
        (239,356),(227,348),(211,333),(199,316),(198,298),(205,284),
        (216,279),(229,285),(239,300),(242,322)]]
    c.egg(crown=63,hw=55,f=60,b=55,mid=123)
    rows = [(80,46,55,52),(104,55,63,62),(118,60,67,65),(137,63,67,67),
            (152,64,62,71),(168,69,56,77),(179,67,51,74),(192,60,48,65),
            (204,49,41,55),(211,40,40,48)]
    edge = [(36,116),(46,121),(55,135,1),(67,131),(81,129),(93,135),
            (99,147,1),(106,151),(113,183,1),(120,179),(128,204,2),(133,192),
            (144,209,2),(152,198),(162,208,1),(169,200),(175,208,1),(180,204)]
    light,dark,shine = '#b3533e','#702f29','#f38a61'
    ears = c.ears
    c.ears = lambda **kw: ears(cy=158, k=.91, fwd=23)
    crop(g,rows,[(-30,114),(-16,110),(-3,109),(8,128,1),(9,112),(20,125,1),(28,107)],
         edge,light,dark,shine,156)
    c.ears = ears
    # 耳廓从鬓角后露出，耳后的发片向后梳，后颈分出长短不齐的几束。
    for part in c.P.parts:
        if part.name.startswith('ear'):
            x,d,y = c.R.art(np.asarray(part.v))
            part.v = c.R.P(np.stack([x+np.sign(x-g.cx)*2.5,d,y],1))
        elif part.name.startswith('hair'):
            x,d,y = c.R.art(np.asarray(part.v))
            d -= 23*smoothstep(134,158,y)*smoothstep(33,48,abs(x-g.cx))*smoothstep(-34,0,d)*smoothstep(31,12,d)
            part.v = c.R.P(np.stack([x,d,y],1))
    for i in range(3):
        x = 8+15*i
        b = -71+10*(i/3)**2
        tuft(g,'nape%d'%i,[(x,b+11,143,12,8),(x+4,b,167,14,6),(x,b+3,185,12,6),
             (x-7,b+11,211-12*(i%2),.35,.35)],'#7d3229','#b34b37','#ef8e6d',True,n=12)
    locks = [
        [(39,44,109,8,5),(46,43,126,10,7),(57,38,137,7,5),(71,33,139,.25,.3)],
        [(45,29,116,8,6),(50,34,134,10,6),(48,35,151,7,4),(39,40,166,.25,.3)],
        [(51,-20,124,9,7),(62,-24,150,9,7),(74,-26,163,5,5),(87,-27,159,.2,.2)],
        [(55,-26,141,12,8),(69,-31,164,9,9),(75,-36,180,4,5),(70,-39,194,.2,.2)],
        [(51,-34,155,13,10),(61,-25,177,11,9),(60,-25,194,7,7),(69,-29,201,.2,.2)],
        [(41,-36,151,16,12),(54,-44,176,12,10),(49,-38,197,7,6),(40,-32,210,.2,.2)]]
    for j,points in enumerate(locks):
        tuft(g,'wave%d'%j,points,light,dark,shine,True,n=13)
    tuft(g,'bang',[(-13,55,93,12,6),(-10,66,113,10,5),(-4,66,125,5,3),(5,65,133,.3,.3)],
         light,dark,shine)


def vest(g,tilt):
    c,F,X,R = g.c,g.F,g.X,g.R
    rows = [(218,35,32,42,2),(227,59,40,49,2),(235,78,46,55,2.1),
            (247,86,50,61,2.1),(268,84,56,67,2.2),(286,84,65,70,2.25),
            (309,89,77,72,2.3),(335,91,83,71,2.3),(352,90,80,70,2.3),
            (377,86,71,66,2.35),(396,85,67,65,2.35),(427,91,70,68,2.35),
            (443,96,73,70,2.35),(454,94,72,71,2.35)]
    gap = [(218,31),(239,36),(269,40),(302,44),(320,40),(367,41),(414,44),(454,47)]
    def seams(ctx,cur):
        x,d,y = R.art(ctx.pos)
        u = np.abs(x-g.cx)
        front = u-np.interp(y,*np.array(gap).T)
        hem = 454+.13*d-y
        lines = np.minimum(abs(hem-13),np.where(d>0,np.minimum(abs(front-5),abs(y-271-.19*(u-49))),
                            np.minimum(abs(y-275-.0009*u*u),abs(u-51-.00025*(y-355)**2))))
        return (cur+(rgb(LEATHER)-cur)*(.85*smoothstep(1.7,.4,lines))[:,None]).astype(F32)
    vestmat = c.flat(RUST,seams,
        R.area('F',g.q([(559,389),(566,372),(587,350),(568,380)]),LEATHER,both=True,alpha=.42),
        R.area('B',g.q([(522,354),(551,306),(545,331)]),LEATHER,both=True,alpha=.45))
    F.coat('vest',rows,vestmat,218,454,rows=32,n=52,open=gap,lining=LEATHER,mode='coat',
           lip=12,tilt=lambda d,y: tilt(d,y)+.13*d*smoothstep(421,454,y),back=(c.flat(LEATHER),278,6))
    mat = c.flat(SAND,R.area('F',g.q([(517,390),(536,388),(554,376),(542,389)]),
                '#936c51',alpha=.55,both=True),R.line('F',g.q([(513,434),(538,430),(550,424)]),
                '#684634',1.6,both=True))
    vshirt(g,[(218,4),(266,5),(305,8),(400,9),(465,10)],
           [(0,286),(18,256),(30,221),(42,229),(56,246)],462,mat,half=56,m=30)
    vshirt(g,[(221,10),(272,9),(310,13)],[(0,259),(15,256),(21,253),(28,249)],
           309,c.flat('#fff4d9'),half=28,name='tee')
    bag = [(559,306),(594,309),(596,345),(591,356),(569,358),(562,353)]
    lid = [(559,303),(594,305),(597,318),(582,328),(559,321)]
    patch(g,'breast',bag,('vest',),RUST,4,puff=2)
    patch(g,'flap',lid,('breast','vest'),'#a26a44',3)
    F._bvh = {}
    g.button('snap',X(581),317,'flap',3.2,2,'#bf9966',SEAM,'coat',both=True)
    patch(g,'welt',[(576,388),(596,410),(596,421),(573,398)],('vest',),'#895135',2)
    patch(g,'half_belt',[(454,385),(512,382),(570,385),(571,402),(511,398),(453,402)],
          ('vest',),'#995e3a',3,180,both=False)
    F._bvh = {}
    g.button('stud',X(562),393,'half_belt',3.4,2,'#b58861',SEAM,'coat',ang=180,both=True)


def tools(g):
    c,T,F = g.c,g.T,g.F
    rows = c.T
    c.T = [(441,77,60,62,2.3),(463,82,65,69,2.35),(487,93,70,78,2.4),
           (513,104,72,82,2.4),(545,104,69,77,2.4)]
    T.girdle('sling',c.flat('#896044'),lambda x,d:490-.235*(x-g.cx),10,t=5,n=60,smooth=False)
    c.T = rows
    # 后背的吊扣直接压在工具带上。
    F._bvh = {}
    mount = g.seat('key',g.cx-49,479,('sling',),1,180)[0]
    T.frame('keyring',mount,(-1,.4,0),(0,0,-1),8,8,1.6,BRASS,'hips',bar=False)
    F.strip('key',[mount+[0,-2,5],mount+[2,-4,18],mount+[4,-6,33]],8,4,
            c.flat('#87847b'),'hips',out=(0,-1,0),n=10,both=False)
    for i,x in enumerate([439,471,592]):
        y = 490-.235*(x-512)
        patch(g,'keeper%d'%i,[(x-6,y-13),(x+2,y-15),(x+7,y+12),(x-1,y+14)],('sling','pelvis'),
              '#81604b',3,mode='hips',both=False)
    # 两只包都做封底，翻盖和工具袋分别套在外面。
    def case(name,x,d,y,w,h,t,color,theta):
        a = np.deg2rad(theta)
        n = np.array([np.sin(a),np.cos(a),0])
        u = np.array([np.cos(a),-np.sin(a),0])
        v = np.array([0,0,1])
        b = np.arange(20)*np.pi/10
        co,si = [np.sign(k)*abs(k)**.35 for k in (np.cos(b),np.sin(b))]
        def ring(dist,edge):
            return [g.cx+x,d,y]+dist*n+np.outer((w-edge)*si,u)-np.outer((h-edge)*co,v)
        rr = [ring(0,3),ring(2,0),ring(t-3,0),ring(t,2)]
        F.add(g.R.loft(name,rr,c.flat(color),cap0=True,cap1=True,line=.53),'hips')
        return np.array([g.cx+x,d,y])+t*n
    case('satchel',74,32,507,23,36,31,'#79553b',32)
    p = case('cover',85,52,488,23,18,14,'#976b48',32)
    T.blob('snap_bag',p+[0,0,6],(3.6,2.3,3.6),c.flat(BRASS),'hips',n=12)
    case('pouch',-73,36,529,25,33,28,'#795439',-30)
    case('pouch_front',-85,56,535,22,21,11,'#997455',-30)
    case('rim',-85,56,514,23,4,13,'#543928',-30)
    # 皮包上沿压一道缝，外袋的窄皮条固定工具柄。
    F.strip('binding',[(g.cx-109,53,516),(g.cx-103,59,518),(g.cx-94,67,519),
                      (g.cx-81,72,519),(g.cx-73,76,517)],3,2,c.flat('#bc875d'),'hips',
            out=(-.5,1,0),both=False,n=12)
    for i,(x,h) in enumerate([(-93,470),(-80,484)]):
        F.strip('handle%d'%i,[(g.cx+x,57,h),(g.cx+x-2,57,489),(g.cx+x-4,57,520)],
                11,9,c.flat('#77716a' if i==0 else '#b79972'),'hips',n=9,both=False)
    F.strip('haft',[(g.cx-98,39,520),(g.cx-107,36,566),(g.cx-114,34,616)],
            12,11,c.flat('#79563e'),'hips',n=12,both=False)


def build():
    c = Cast('minerF',tex=int(os.environ.get('ECHO_TEX',2048)),side=508)
    c.skin('#ffd0ae','#eb9977')
    c.body(chin=211,eye=147,hw=45,hd=0,sh=(605,-12,268),el=(636,-6,378),
           wr=(687,40,505),tip=(694,48,590),hip=(565,545),knee=(572,0,708),ankle=(582,-18,910),
           waist=460,crotch=571,nb=229,rarm=27,rleg=43)
    g = G(c)
    portrait(g)
    helmet(g,True)
    shirt(g,vest)
    sleeves(g,True)
    trousers(g,True)
    tools(g)
    return finish(g,arm_shift=(37,2,-14))
