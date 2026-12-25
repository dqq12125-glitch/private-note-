# 妹妹 P。圆脸齐刘海，两个高扎的长马尾，白衫外面是方领背带裙。
import os
import numpy as np
from kit.cast import Cast
from kit.base import rgb, smoothstep
from kit import facehd
from kit.locks import Hair
from people.scientist import G, clean, armseam
from people.sisB import drape, neckline, tights, hand, bow, strand, skirt, CREAM, SKIN

HAIR, DARK, INK = '#a07257', '#694335', '#37231c'
PINK, SHADOW, SEAM = '#f4a4a8', '#cd8088', '#944e57'
MILK, TAUPE = '#fff9ef', '#ddcfc7'


def pigtail(g,s):
    c = g.c
    colors = HAIR,DARK,INK
    def lock(path,n=22,m=12):
        strand(c,'tail',[(x*s,*p) for x,*p in path],colors,axis=(0,1,0),n=n,m=m,glint=.23)
    root = (82,-25,103,16,14)
    lock([root,(104,-28,98,23,20),(117,-30,114,27,23),(122,-34,152,30,22),
          (121,-39,210,28,20),(122,-47,246,27,20),(139,-58,294,25,18),
          (142,-66,327,18,13),(135,-61,350,11,8),(123,-55,364,.5,.5)],34,18)
    lock([(121,-36,142,9,8),(128,-42,209,20,15),(143,-49,252,17,14),
          (170,-52,298,10,7),(175,-54,328,6,4),(164,-48,347,.5,.5)])
    lock([(120,-34,140,12,9),(108,-21,202,16,10),(102,-22,262,13,7),
          (110,-21,295,8,4),(128,-30,317,.4,.4)])
    lock([(121,-39,152,10,12),(115,-60,226,17,15),(123,-69,272,13,14),
          (132,-67,312,10,9),(123,-58,344,.5,.5)])
    lock([(121,-31,171,13,12),(126,-14,239,17,13),(140,-22,282,14,12),
          (147,-33,318,7,7),(139,-43,347,.5,.5)])
    c.hairtie((c.cx+s*88,-24,101),(s,-.15,-.2),23,c.flat(CREAM),w=7)
    for angle in (-1.26,.83):
        bow(g,(s*87,-3,86),angle,31,s)
    g.T.blob('ribbon_knot',(c.cx+s*87,-1,86),(8,7,7),c.flat(MILK),'head',n=14)
    g.F.strip('ribbon_end',[(c.cx+s*x,d,y) for x,d,y in
              [(88,-4,88),(91,-4,108),(95,-8,128),(102,-9,154)]],
              [10,14,16,15],3,c.flat(CREAM),'head',both=False,n=16,sec=8)


def head(g):
    c = g.c
    c.face_hd(eyes=((794,1033),(1261,1033)),chin=1531,hair=(507,95),gain=.43,dx=35.6,s_eye=1216,s_chin=1882)
    c.egg(crown=47,hw=87,f=90,b=108,mid=133)
    w = [(44,13,5,31),(46,31,18,44),(54,52,43,66),(66,67,61,82),(82,78,74,95),
         (100,86,85,105),(118,91,90,112),(136,92,90,114),(151,90,87,113),
         (164,86,82,108),(176,83,74,103),(185,79,72,97),(199,75,70,87),(211,66,61,73),
         (224,55,56,56),(235,41,47,42),(241,32,42,37)]
    h = Hair(c,w,light=HAIR,dark=DARK,ink=INK)
    c.hair_hd((509,84),fit=False,nape=240,flow=169,seeds={'S':(c.cx-68,119)})
    fringe = [(-62,173),(-49,149),(-39,159,-2),(-22,107),(-9,153,-2),(-6,137),
              (-2,152),(5,152),(12,152),(13,117),(19,156,-3),(21,130),(35,157,-2),
              (37,147),(48,164,-1),(62,174)]
    rear = [(72,182,-2),(82,174),(94,173),(104,181),(117,202),(129,215),(140,224),
            (150,236,0),(157,230),(165,234,0)]
    outline = fringe+rear+[(180,221)]+[(-a,y,*o) for a,y,*o in reversed(rear)]
    E = [('t' if o else 'v','A',a,y,*o) for a,y,*o in outline]
    # 高清图的下巴线比颈部窄，最后三圈收成圆弧。
    for i,w0 in enumerate((3.4,7.2,12.2,19.1,26.5,34)):
        row = c._rows[i]
        c._rows[i] = (row[0],w0,*row[2:])
    c.head()
    # 侧面耳朵被马尾挡住，耳廓和耳窝按正脸图做。
    g.T.blob('ear',(c.cx+71,-3,192),(15,12,20),c.flat(SKIN,shade=.21),'head',both=True,n=20)
    g.T.blob('ear_inner',(c.cx+76,6,191),(6.2,4,11),c.flat('#e9af94'),'head',both=True,n=14,line=.17)
    g.F.strip('ear_ridge',[(g.cx+x,d,y) for x,d,y in [(72,8,181),(78,9,183),
              (80,9,188),(79,10,192),(76,10,194),(74,11,199)]],2.3,1.8,
              c.flat('#f8cfb1'),'head',n=14,sec=6,line=.19)
    h.tuck(199,224)
    h.mass(E,crown=(0,-13),rows=23,low=6)
    for s in (-1,1):
        strand(c,'temple',[(s*x,d,y,u,r) for x,d,y,u,r in [(64,35,123,14,12),(70,32,161,12,9),
               (69,27,188,10,6),(67,23,222,9,5),(63,24,240,5,3),(56,28,253,.5,.5)]],
               (HAIR,DARK,INK),axis=(0,1,0))
        pigtail(g,s)


def pinafore(g,tilt):
    # 胸片上沿前面稍凹，后面平直，两边从袖窿下方绕过去。
    c = g.c
    a = np.arange(72)*np.pi/36
    side = np.abs(np.sin(a))
    y0 = np.where(np.cos(a)>0,322-12*side**2,335+0*side)
    y0 += smoothstep(.82,1,side)*(375-y0)
    def ring(t,off):
        y = y0+(431-y0)*t
        p = g.T.wrap(y,a,off)
        p[:,2] += tilt(p[:,1],y)
        return p
    rr = [ring(.02,-1),ring(0,1),ring(.01,3)]
    rr += [ring(t,3.1) for t in np.linspace(.02,.96,20)]
    rr += [ring(.99,3),ring(1,1.6),ring(.98,-2)]
    mat = g.F.pic(PINK,SHADOW,parts=('bib',),no=(CREAM,SKIN),tol=.12)
    c.add(c.R.loft('bib',rr,mat,line=.51),'coat')
    # 背带沿白衫翻过肩头，内缘靠近圆领。
    from mathutils import Vector
    hull = g.F.bvh(('bodice',))
    # 横截面每个点单独向白衫投射，肩外沿较低，不会被白衫挡掉一截。
    section = [(-13,1.2),(-13,3),(-12,4),(-8,4.3),(-4,4.4),(0,4.5),(4,4.4),
               (8,4.3),(12,4),(13,3),(13,1.2),(12,-1),(6,-1),(0,-1),(-6,-1),(-12,-1)]
    rr = []
    for a0 in np.linspace(0,np.pi,41):
        cd,sy = np.cos(a0),np.sin(a0)
        center = np.array([g.cx+53+1.5*sy,-4,334-8*cd])
        ray = np.array([0,cd,-sy])
        row = []
        for x,h0 in section:
            start = center+ray*142+[x,0,0]
            hit = hull.ray_cast(Vector(g.R.P(start)),Vector((0,cd,-sy)))[0]
            if hit is None:
                hit = hull.find_nearest(Vector(g.R.P(start-ray*83)))[0]
            v = np.array(g.R.art(np.asarray(hit)[None]))[:,0]
            row.append(v+ray*h0)
        rr.append(np.stack(row))
    g.F.add(g.R.loft('shoulder_strap',rr,c.flat(PINK,shade=.2),
                     cap0=True,cap1=True,line=.45,dense=1.5),'chest',both=True)


def shoes(g):
    # 沿用小皮鞋的鞋楦和横带。只借制鞋函数，保留工具箱原有的读图函数。
    load = facehd._load
    try:
        from people.kidF import maryjane
    finally:
        facehd._load = load
    maryjane(g,(g.cx+41,-13),2,-42,86,yb=981,wide=.99)


def build():
    c = Cast('sisP',tex=int(os.environ.get('ECHO_TEX',2048)),side=520,cx=511.5)
    c.skin(SKIN,'#e5ae97')
    c.body(chin=255,eye=180,hw=64,hd=-12,sh=(587,-10,304),el=(626,-7,412),
           wr=(694,8,508),tip=(752,18,570),hip=(552,561),knee=(553,-1,743),
           ankle=(553,-13,910),waist=429,crotch=575,nb=273,rarm=23,rleg=34,gait=.56)
    g = G(c)
    head(g)
    table = [(274,39,31,38,2),(280,62,38,46,2),(287,79,42,55,2.1),(296,85,45,60,2.1),
             (315,82,50,64,2.1),(336,76,54,63,2.13),(360,73,57,61,2.2),(383,72,61,57,2.2),
             (408,72,64,56,2.25),(421,73,64,56,2.25),(428,70,61,56,2.25),(439,73,64,58,2.25)]
    tilt = neckline(g,table,c.flat(MILK),c.flat(CREAM),23,21,5.5)
    pinafore(g,tilt)
    st = [((579,284),(577,327),-9,19),((595,290),(579,345),-11,26),((608,304),(581,364),-12,30),
          ((620,331),(587,381),-11,31),((637,365),(602,406),-10,32),((652,394),(613,429),-8,31),
          ((661,405),(620,443),-6,31),((667,417),(632,462),-3,31),((683,442),(648,485),0,30),
          ((697,468),(663,505),4,29),((714,494),(675,521),8,28),((714,497),(677,522),8,26),
          ((708,498),(681,518),8,22)]
    m = g.F.pic(MILK,TAUPE,parts=('sleeve',),no=(PINK,SKIN),tol=.1,edge=2.6)
    m.layers.append(armseam(g,'#af9791',y1=372))
    g.F.tube('sleeve',g.S(st),m,'sleeve',n=34,rows=36,cap0=True,cap1=True)
    hand(g,(751,16,563),1.06)
    skirt(g,[(424,73,63,58),(434,78,68,64),(468,91,76,78),(503,101,84,90),
             (555,115,93,102),(609,128,101,112),(666,139,108,122)],(PINK,SHADOW,SEAM),31,True)
    tights(g,[(589,40,38,2,43),(634,43,35,1,41),(683,44,31,0,37),(712,42,28,0,33),
              (734,41,27,-1,32),(746,42,27,-3,32),(761,45,27,-9,31),(790,47,28,-15,31),
              (817,46,26,-17,29),(847,45,23,-16,26),(874,43,19,-14,23),(898,42,18,-13,21),
              (918,41,19,-13,21),(933,41,19,-13,21)],723)
    shoes(g)
    drape(c)
    clean(c,'neck','bodice','bib','shoulder_strap','sleeve','skirt','leg','sockfoot')
    return g.done()

