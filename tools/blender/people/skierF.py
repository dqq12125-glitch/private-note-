# 女滑雪者。奶白麻花毛线帽，金发在领口扎成两束，前胸与后背各一道白条。
import os
import numpy as np
from kit import facehd
from kit.cast import Cast
from kit.base import F32
from people.scientist import G
from people.skier import angles, band, dress, rib, shell, strand, underhair


def portrait(c):
    load = facehd._load

    def padded(path):
        # 高清正面在嘴下结束。照正面小图补下颌，不修改源图。
        a = load(path)
        if os.path.basename(path) == 'skierF_s.png':
            b = np.ones((2112,2048,4),a.dtype)
            b[:1996] = a[:1996]
            y,x = np.ogrid[1996:2112,:2048]
            edge = np.interp(y,[1996,2025,2052,2070,2076],[1651,1642,1627,1604,1579])
            b[1996:][(x<edge)&(x>1400),:3] = [.99,.86,.77]
            return b
        if os.path.basename(path) != 'skierF.png':
            return a
        b = np.ones((2256,2048,4),a.dtype)
        b[:2000] = a[:2000]
        y,x = np.ogrid[2000:2256,:2048]
        w = np.interp(y,[2000,2080,2130,2170,2194,2206],[309,221,153,85,44,0])
        b[2000:][np.abs(x-1015)<w,:3] = np.median(a[1960:1980,948:1082,:3],(0,1))
        return b

    facehd._load = padded
    try:
        c.face_hd(eyes=((768,1583),(1266,1583)),chin=2206,dx=24.3,s_eye=1494,s_chin=2076)
    finally:
        facehd._load = load
    c.ear_pts = [(u*2.25,v*2.25) for u,v in [(209,283),(198,291),(197,311),(204,328),
                 (218,340),(224,330),(220,305)]]
    c.egg(crown=80,hw=53,f=59,b=60,mid=145)
    # 脸颊在眼睛以下逐渐收拢，下巴照全身正面保留圆弧。
    c._rows = [(y, min(w, np.interp(y, [178,194,206,218,228,236,239],
                                    [48,45,41,35,25,10,1.8])), *row)
               for y,w,*row in c._rows]
    c.head()
    c.ears(cy=190,k=.8,fwd=7)


def hat(g):
    # 斜戴毛线帽，翻边的竖罗纹与帽身的麻花分开。
    def cable(ctx,cur):
        u,v = ctx.uv.T
        q = (v*10+.5)%1-.5
        stitch = (u*6.6+np.abs(q)*1.36)%1
        edge = np.exp(-((np.abs(q)-.34)/.026)**2)
        shade = np.exp(-((stitch-.5)/.085)**2)*(np.abs(q)<.31)
        return (cur*(1-.24*edge-.25*shade)[:,None]).astype(F32)
    band(g,'cap',[(72,12,13,1),(75,26,28,4),(85,43,49,10),(99,56,61,16),
                  (112,62,70,19),(131,65,74,22),(153,64,74,25)],
         g.c.flat('#faefdf',cable,shade=.22),offset=-7)
    band(g,'cap_rim',[(128,60,72,27),(126,65,78,26),(129,68,80,26),
                      (139,69,81,26),(151,68,81,26),(157,69,81,26),(160,66,79,26),(156,54,64,26)],
         g.c.flat('#f6ebdc',rib(23,.31),shade=.22),offset=-5)
    a = angles(36)
    rings = []
    for i,t in enumerate(np.linspace(-1.42,1.42,17)):
        k = 1+.05*np.sin(11*a+i*2.3)+.034*np.sin(17*a-i*1.5)
        rings.append(np.stack([g.cx+27*np.cos(t)*k*np.sin(a),-39+28*np.cos(t)*k*np.cos(a),
                               69+26*np.sin(t)*k],1))
    shell(g,'pompom',rings,g.c.flat('#fff5e8',shade=.28))


def hair(g):
    x = g.cx
    underhair(g,True,'#ba854e')
    def lock(coords,w,col='#e8bc7b',both=True,mode='head',th=.54):
        strand(g,'hair_lock',[(x+u,d,y) for u,d,y in coords],w,th,col,both,mode,m=15)
    # 三绺刘海偏向同一侧，眉峰和睫毛上方留空。
    lock([(-17,53,116),(-14,64,132),(-6,65,151),(4,66,163)],[13,10,5,.35],both=False)
    lock([(-8,56,116),(1,65,137),(12,65,149),(27,59,161)],[16,13,7,.35],both=False)
    lock([(16,47,118),(24,55,138),(32,55,151),(43,46,164)],[11,12,7,.35],both=False)
    lock([(-26,52,122),(-32,57,143),(-42,44,162)],[13,10,.35],both=False)
    lock([(45,25,139),(48,35,165),(48,38,196),(46,49,228),(41,67,252),(31,76,271)],
         [9,7,5,4,3,.4],'#edc489')
    lock([(45,1,158),(54,-6,186),(65,-4,211),(62,17,225),(53,35,235)],
         [14,10,6,4,3],'#dcab6e')
    lock([(25,-32,180),(42,-28,207),(49,1,225),(54,37,235)],
         [21,19,17,9],'#c99860',th=.94)
    # 外侧细缕从耳后拐进发圈，前侧细缕压住发束的宽面。
    lock([(46,-23,166),(57,-13,186),(67,1,210),(60,17,224),(54,37,234)],
         [9,6,3,2,2],'#efc88c')
    lock([(52,40,235),(55,73,266),(61,87,289),(53,96,315),(52,87,338),(46,80,357)],
         [3,6,5,4,2,.35],'#f2c985',mode='chest')
    g.T.blob('tie',(x+53,42,234),(11,15,5),g.c.flat('#394461'),'chest',both=True,n=14)
    # 发圈以下随上身，不随头部刚性摆动。
    lock([(53,35,233),(58,60,252),(62,78,277),(54,88,312),(55,79,346),(44,76,366)],
         [7,14,15,12,7,.45],'#e4b372',mode='chest',th=.74)
    lock([(51,44,235),(46,77,272),(39,83,295),(34,83,320),(43,81,342)],
         [5,10,9,6,.45],'#efc888',mode='chest')
    lock([(57,38,236),(68,62,257),(77,74,281),(72,82,305),(66,83,326),(76,76,342)],
         [4,8,6,5,7,.4],'#e8ba7d',mode='chest')


def build():
    c = Cast('skierF',tex=int(os.environ.get('ECHO_TEX',2048)),side=511)
    c.skin('#ffddc6','#e5ac93')
    c.body(chin=239,eye=178,hw=43,hd=-2,sh=(604,-9,289),el=(635,-4,407),
           wr=(680,23,515),tip=(708,37,589),hip=(559,573),knee=(556,-4,724),
           ankle=(563,-17,909),waist=435,crotch=584,nb=250,rarm=31,rleg=39)
    g = G(c)
    portrait(c)
    hat(g)
    hair(g)
    dress(g,True)
    return g.done()
