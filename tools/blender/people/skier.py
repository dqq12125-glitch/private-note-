# 男滑雪者。两件滑雪服共用裁片、袖口和靴底，尺寸均按各自正面量。
import os
import numpy as np
from kit.cast import Cast
from kit.base import rgb, F32, smoothstep
from kit.fine import pch, sup
from kit.figure import arcpath
from people.scientist import G, clean
from people.fit_snow import tube, plank

RED = '#cb554b'
WHITE = '#f6f1e8'
DARK = '#353338'
BROWN = '#775240'


def angles(n):
    return np.arange(n) * (2 * np.pi / n)


def shell(g, name, rings, mat, mode='head', both=False, line=.46, dense=1):
    return g.F.add(g.R.loft(name, rings, mat, cap0=True, cap1=True,
                            dense=dense, line=line), mode, both=both)


def strand(g, name, path, widths, thick, col, both=False, mode='head', n=12, m=10, axis=(0, 1, 0)):
    # 沿弯曲发束的切线做扁椭圆，根部埋进头发里，尖端保留很小的截面。
    path = arcpath(np.array(path, float), m)
    tangent = np.gradient(path, axis=0)
    def unit(v):
        return v / np.linalg.norm(v, axis=1, keepdims=True)
    lateral = unit(np.cross(tangent, axis))
    normal = unit(np.cross(lateral, tangent))
    a = angles(n)
    w = np.interp(np.linspace(0, 1, m), np.linspace(0, 1, len(widths)), widths)
    rings = [p + r * (np.outer(np.cos(a), l) + thick * np.outer(np.sin(a), h))
             for p, l, h, r in zip(path, lateral, normal, w)]
    def glint(ctx, cur):
        u, v = ctx.uv.T
        t = np.exp(-((u-.41)/.19)**2) * (np.exp(-((v-.19)/.038)**2) + .46*np.exp(-((v-.27)/.02)**2))
        return (cur + (1-cur)*t[:, None]*.33).astype(F32)
    shell(g, name, rings, g.c.flat(col, glint, shade=.32), mode, both, .31)


def rib(count, strength=.25):
    def texture(ctx, cur):
        v = ctx.uv[:, 1] * count
        shade = np.exp(-((v-np.round(v))/.072)**2)
        return (cur * (1 - strength * shade[:, None])).astype(F32)
    return texture


def band(g, name, profile, mat, mode='head', offset=0, n=56):
    a = angles(n)
    rings = [np.stack([g.cx + w*np.sin(a), offset + r*np.cos(a), y - slope*np.cos(a)], 1)
             for y, w, r, slope in profile]
    shell(g, name, rings, mat, mode, dense=1.45)


def underhair(g, girl, col):
    # 后脑、鬓角和露出的后颈连成一片，前缘藏入帽口或发带。
    a = angles(64)
    s, f = np.sin(a), np.cos(a)
    edge = np.interp(np.degrees(np.arccos(f)), [0, 44, 70, 82, 95, 115, 145, 180],
                     [105, 116, 148, 161, 149, 185, 201, 205])
    if girl:
        edge += np.interp(f, [-1, 0, 1], [38, 36, 19])
    edge += np.sin(15*a)*3.5*np.clip(.8-f, 0, 1)
    rings = []
    for t in np.linspace(0, 1, 13):
        top = 129 if girl else 86
        y = top + (edge-top)*t
        k = np.interp(y, [86, 116, 143, 167, 204, 240], [.87, 1, 1, .94, .79, .72])
        w = 55 if girl else 57
        rings.append(np.stack([g.cx + w*k*s, -4 + np.where(f>0, 68 if girl else 74, 66)*f*k, y], 1))
    rings.append((rings[-1]-[g.cx, 0, 0])*[.75, .72, 1]+[g.cx, 0, -10])
    shell(g, 'hair_low', rings, g.c.flat(col, rib(26, .095)))


def head(g):
    c, x = g.c, g.cx
    c.face_hd(eyes=((768, 1331), (1298, 1331)), chin=2020, dx=25.8, s_eye=1261, s_chin=1898)
    c.ear_pts = [(u*2.25, v*2.25) for u,v in [(205,226),(191,230),(183,244),(185,264),
                 (199,285),(218,297),(229,289),(227,268),(219,243)]]
    c.egg(crown=62, hw=55, f=64, b=62, mid=122)
    c.head()
    c.ears(cy=166, k=.9, fwd=7)
    underhair(g, False, '#553b30')
    # 红发带，前额上提，后面压住头发。两端留深红包边。
    band(g, 'headband', [(112,57,69,26),(108,64,76,26),(111,66,77,26),
                         (122,67,78,25),(141,65,77,24),(144,66,78,24),
                         (146,64,76,24),(142,53,62,24)],
         c.flat('#c24c43', rib(29), g.R.band('u', .77, 1, '#91312f', soft=.035)), offset=-4)
    band(g, 'hair_top', [(53,14,19,1),(55,31,36,2),(64,49,57,6),(78,61,68,10),
                         (94,66,76,17),(101,66,77,21),(106,60,69,21)],
         c.flat(BROWN,rib(24,.08)), offset=-5)
    def lock(path, widths, color=BROWN, both=False, axis=(0,1,0)):
        strand(g, 'hair_tip', [(x+u,d,y) for u,d,y in path], widths, .57, color, both, axis=axis)
    lock([(-8,55,101),(-6,64,119),(0,66,132),(10,66,144)], [16,12,7,.4], '#604335')
    lock([(6,60,101),(11,66,120),(18,64,135)], [11,7,.4], '#664738')
    lock([(32,39,107),(36,50,121),(41,43,138)], [12,7,.4], '#604436', True)
    lock([(46,22,118),(52,26,141),(46,31,165)], [11,8,.4], '#5f4335', True)
    # 发带上面搭下来的几绺：细细几根尖的，从偏右的发旋往两边散（原来是一大坨）
    lock([(12,36,65),(-5,58,71),(-17,69,86),(-25,74,107)], [9,9,6,.4], '#7d5743')
    lock([(15,38,65),(5,60,71),(-5,70,82),(-12,75,97)], [8.5,8,4.5,.4], '#765140')
    lock([(5,34,65),(-15,53,71),(-31,63,83),(-42,65,99)], [10,10,5.5,.4], '#74503e')
    lock([(18,38,65),(24,58,71),(28,67,81),(25,72,93)], [8.5,8,4.5,.4], '#7a5442')
    lock([(20,36,66),(35,49,75),(47,52,88),(53,50,104)], [10,10,5.5,.4], '#765140')
    lock([(35,18,73),(54,31,83),(66,22,101),(78,12,112)], [21,16,8,.4], BROWN, True)
    lock([(34,-15,75),(57,-21,80),(69,-32,87),(79,-42,85)], [20,13,.4], '#7a5443', True)
    lock([(12,0,72),(-7,3,61),(-28,1,56),(-44,1,43)], [21,13,6,.4])
    lock([(21,3,76),(24,1,54),(9,-4,39)], [11,7,.45])
    lock([(19,-12,72),(34,-9,64),(50,-14,63)], [10,6,.45])
    lock([(-17,3,69),(-43,4,68),(-60,-4,74),(-71,-7,68)], [14,12,6,.35])
    lock([(32,-23,80),(54,-27,89),(70,-32,105),(77,-34,108)], [18,14,7,.35], both=True)
    for d,y in [(-77,76),(-78,108)]:
        lock([(0,-47,y-3),(0,d+9,y+3),(-3,d-12,y+8)], [14,8,.45], axis=(1,0,0))
    for u in (-39,-24,14,29):
        lock([(u,-49,90),(u,-76+abs(u)*.22,108),(u-6,-84+abs(u)*.32,135)], [15,12,.4])


def jacket(g, girl):
    c, F, R, x = g.c, g.F, g.R, g.cx
    main = '#64bfc3' if girl else RED
    knit = '#f1e4d4' if girl else '#403c40'
    # 横向绗缝处收紧，前后鼓量分开。女款腰节更窄，前胸白条只有一格。
    start = 243 if girl else 227
    end = 550 if girl else 546
    seams = [337,390,433,484,533] if girl else [314,376,430,483,531]
    shape = [(start,36,33,44,2), (start+13,64,43,52,2.1), (start+33,99,55,65,2.15),
             (301,99,66,74,2.2), (340,93,76,78,2.28), (376,89,77,75,2.3),
             (426,83 if girl else 91,72,70,2.3), (475,94,80,76,2.32),
             (510,99,84,81,2.32), (end,98,82,80,2.35)]
    g.top(shape)
    c.neck(r=22 if girl else 25, chest=31, up=49, to=start+46)
    def ring(y, puff):
        w,f,b,e = pch(shape,y)[0]
        a = angles(56)
        co,s = sup(a,e)
        z = y - smoothstep(306,540,y)*10*s*s + smoothstep(300,start,y)*np.maximum(co,0)*17
        return np.stack([x+(w+puff)*s, (np.where(co>0,f,b)+puff)*co,z],1)
    rings = [ring(y,0) for y in np.linspace(start,seams[0]-4,12)]
    for i, y in enumerate(seams[:-1]):
        for t, puff in [(0,-1.2),(.09,1.6),(.31,3.2),(.6,3.4),(.86,2.2),(.96,.1)]:
            rings.append(ring(y+(seams[i+1]-y)*t,puff))
    rings += [ring(seams[-1],-2),ring(seams[-1]+5,-3)]
    def quilting(ctx, cur):
        u,d,y = R.art(ctx.pos)
        u = np.abs(u-x)
        z = y + smoothstep(306,540,y)*10*(u/98)**2
        light = (z>seams[0]+(4 if not girl else -4)*(u/95)**2) & (z<seams[1 if girl else 2])
        out = np.where(light[:,None],rgb(WHITE),cur)
        for j,h in enumerate(seams):
            w = z-h
            a = np.arctan2(u,d)
            wrinkle = np.maximum(0,np.cos(19*a+1.8*j+w*.19))**5
            dark = .22*np.exp(-(w/1.05)**2)+.09*np.exp(-((w+3)/4)**2)+.2*wrinkle*np.exp(-((w+6)/6)**2)
            out = out*(1-dark[:,None])
        return out.astype(F32)
    shell(g,'jacket',rings,c.flat(main,quilting,shade=.26),'torso')
    shell(g,'hem',[ring(y,o) for y,o in [(seams[-1]-3,-3),(seams[-1],2),
          (end-4,3),(end,1),(end,-3)]],c.flat(main),'torso')
    # 罗纹内领、厚帽兜、翻出的浅色内衬和两片不对称的挡风襟。
    v = 16 if girl else 0
    band(g,'rollneck',[(210+v,28,29,18),(207+v,35,39,17),(214+v,37,41,18),
         (234+v,39,52,16),(254+v,40,65,17),(272+v,34,73,17)],
         c.flat(knit,rib(24)),'chest')
    a = angles(60)
    s,f = np.sin(a),np.cos(a)
    def hood(w,l,h,tilt,offset):
        z = h+tilt*f+4*np.sin(3*a)**2
        z += np.maximum(f,0)**2 * 42
        return np.stack([x+w*s,offset+l*f-21*np.maximum(f,0)**2,z],1)
    H = [hood(*r) for r in [(41,52,223+v,18,-12),(56,63,205+v,15,-12),(69,67,205+v,15,-12),
         (78,69,207+v,17,-13),(83,75,224+v,11,-15),(90,80,242+v,2,-19),
         (88,84,257+v,-10,-22),(76,83,263+v,-13,-25),
         (61,75,271+v,-16,-27),(39,56,273+v,-17,-40)]]
    def panel(ctx,cur):
        u,d,y = R.art(ctx.pos)
        q = smoothstep(-55,-84,d)*np.exp(-((np.abs(u-x)-35)/1.25)**2)
        return (cur*(1-.28*q[:,None])).astype(F32)
    shell(g,'hood',H,c.flat(main,panel,rib(5,.09),shade=.36),'chest')
    for side in [-1,1]:
        def lapel(name, path, widths, th, col):
            F.strip(name,[(x+side*u,d,y+v) for u,d,y in path],widths,th,c.flat(col),'chest',
                    out=(0,1,-.3),n=22,sec=8,both=False,line=.38)
        lapel('lining',[(67,0,214),(55,33,219),(36,48,230),(22,57,254),(2,66,284)],
              [19,23,18,11,6],10,WHITE)
        lapel('lapel',[(75,2,229),(66,33,238),(50,54,247),(27,65,261),
                       (10,71,277),(-2 if side==1 else 3,70,296)],
              [34,37,33,27,22,17],16,main)
        for j,(u,d,y) in enumerate([(49,63,247),(26,74,264)]):
            g.T.blob('snap',(x+side*u,d,y+v),(3.8,4.5,3.8),c.flat('#b6b3a9'),'chest',n=10)
    def placket(ctx,cur):
        u,d,y = R.art(ctx.pos)
        k = np.exp(-((np.abs(u-x)-10.5)/.78)**2)
        return (cur*(1-.41*k[:,None])).astype(F32)
    on = ('jacket','hem')
    # 门襟从领口到下摆逐行贴合，末端向内包住底边。
    seam = []
    for y in np.linspace(284+v,end-2,32):
        p,_ = g.seat('placket',x,y,on,0)
        depth = p[1] if np.isfinite(p[1]) else pch(shape,y)[0][1]
        seam.append((x,depth+1.5,y))
    F.strip('placket',seam,27,7,c.flat(main,placket),'torso',n=40,both=False,sec=10,line=.48)
    plank(g,'pocket',(577,441 if girl else 428),(598,501 if girl else 496),10,on,
          c.flat(WHITE),'torso',n=14)
    if not girl:
        plank(g,'chest_zip',(539,319),(539,390),7,on,c.flat('#bbb0a4'),'torso',n=12,both=False)
        F._bvh = {}
        p,_ = g.seat('snap',x-5,537,('placket','hem'),1.1)
        g.T.blob('bottom_snap',p,(4,3,4),c.flat('#deb5a4'),'torso',n=12)
        p,_ = g.seat('slider',x+27.5,326,('chest_zip',),2)
        g.T.blob('slider',p,(3.6,2,4),c.flat(DARK),'torso')
        F.strip('pull',[p,p+[0,2,6],p+[0,2,18]],4,2,c.flat(DARK),'torso',n=6,both=False)
    return main

def sleeves(g, girl, main):
    c,F,x = g.c,g.F,g.cx
    if girl:
        st = [(592,269,576,313,-9,24),(610,275,587,333,-9,37),(624,302,590,367,-9,42),
              (629,321,592,361,-8,40),(644,366,598,386,-7,42),(653,383,604,405,-4,41),
              (663,405,615,435,1,39),(679,433,630,459,7,37),(683,451,634,464,13,34),
              (696,477,644,494,18,34),(692,492,650,506,22,29)]
        wrist = (680,23,515)
        tip = (708,37,589)
    else:
        st = [(599,251,584,297,-9,19),(618,265,591,320,-11,36),(634,300,598,345,-12,40),
              (646,321,600,363,-13,41),(655,354,603,380,-11,40),(667,389,610,403,-8,39),
              (670,406,614,422,-3,37),(680,439,622,452,4,38),(682,455,626,465,8,35),
              (693,487,632,491,14,35),(689,500,639,505,16,28)]
        wrist = (670,19,527)
        tip = (678,34,618)
    def blocks(ctx,cur):
        u,d,y = g.R.art(ctx.pos)
        distance = np.abs(u-x) - np.interp(y,[v[1] for v in st],[(v[0]+v[2])/2-511.5 for v in st])
        z = y + distance*(.48 if girl else .28)
        mask = (distance < (-8 if girl else -10)) & (y>319)
        if girl:
            mask |= (z>340)&(z<383)
        base = np.where(mask[:,None],rgb(WHITE),cur)
        fold = np.zeros(len(y))
        for j,h in enumerate((345,390,421,461) if girl else (332,368,412,459)):
            dz = z-h-(j%2-.5)*distance*.29
            fold += np.exp(-(dz/1.15)**2)*.11 + .27*np.exp(-((dz+3+.24*distance)/3.2)**2-(distance/18)**2)
        return (base*(1-fold[:,None])).astype(F32)
    tube(g,'sleeve',[((a,b),(h,k),d,r) for a,b,h,k,d,r in st],c.flat(main,blocks),
         'sleeve',n=28,rows=29,seams=(3,4,6,8),cap0=True,cap1=True)
    # 袖章只缝在人物左臂，沿外侧曲面包住一点前臂。
    F._bvh = {}
    y = 330 if not girl else 343
    F.patch('pass',[(x-d,h) for d,h in [(-15,y-15),(11,y-15),(11,y+15),(-15,y+15)]],
            2,('sleeve',),c.flat('#e6dfd4' if not girl else '#b8b3ac'),'sleeve',
            ang=90,both=False,grid=5,line=.37)
    u,d,y = wrist
    slope = .45 if girl else .19
    def cuff(z,r):
        a = u+z*slope
        return ((a+r,y+z-r*slope),(a-r,y+z+r*slope),d+z*.17,r+2)
    color = '#4eaab1' if girl else '#39383a'
    F.tube('cuff',g.S([cuff(z,r) for z,r in [(-24,18),(-23,25),(-19,26),(-3,23),(2,21),(3,15)]]),
           c.flat(color),'arm',n=24,cap0=True,cap1=True)
    F.tube('strap',g.S([cuff(z,r) for z,r in [(-14,23),(-13,25),(-4,24),(-3,21)]]),
           c.flat('#354051' if girl else '#27272a'),'arm',n=24,line=.28)
    # 魔术贴回折处露出一块织带，手腕的弧度由袖口决定。
    F.strip('tab',[(g.X(u)-6,d+26,y-6),(g.X(u)+6,d+26,y-9),
                   (g.X(u)+16,d+19,y-12),(g.X(u)+22,d+10,y-15)],
            11,3,c.flat('#34435a' if girl else '#222128'),'arm',n=10,line=.34)
    g.T.hand((g.X(u),d,y),(g.X(tip[0]),*tip[1:]),s=.84 if girl else .98,
             curl=.2 if girl else .59,thin=1.17,glove=c.flat('#303040' if girl else '#373538'))
    # 手背朝外，拇指向身体，留出各指的轮廓。
    for p in c.P.parts:
        if not p.name.startswith(('hand','thumb','finger')):
            continue
        a,b,h = g.R.art(np.asarray(p.v))
        sign = np.sign(a-x)
        v = np.abs(a-x) - (g.X(u)-x) - (h-y)*slope
        t = b-d-(h-y)*.16
        angle = .56*smoothstep(y-5,y+47,h)
        cs,sn = np.cos(angle), np.sin(angle)
        a += sign*((cs-1)*v-sn*t)
        b += sn*v+(cs-1)*t
        p.v = g.R.P(np.stack([a,b,h],1))
        nx,nd,nz = np.asarray(p.n).T
        p.n = np.stack([cs*nx+sign*sn*nd,cs*nd-sign*sn*nx,nz],1).astype(F32)


def lower(g,girl):
    c,F,x = g.c,g.F,g.cx
    pants,shade = ('#394966','#25334f') if girl else ('#353438','#242329')
    m = F.pic(pants,shade,parts=('leg','pelvis'),tol=.135,edge=2,side=lambda x,d,y:d,
              mask=g.both([(584,543),(630,543),(630,619),(576,606)]))
    hip = 94 if girl else 97
    pelvis = [(497,83,61,63,2.3),(541,hip-2,66,70,2.3),(569,hip,65,69,2.3),(581,hip,59,62,2.3)]
    legs = [(596,49,46,1,57),(621,51,44,2,54),(650,54,42,1,50),(675,57,40,0,47),
            (696,58,39,-1,46),(713,60,41,-3,47),(724,61,39,-4,44),(736,62,36,-5,41),
            (750,63,38,-8,44),(761,64,37,-9,42),(782,65,41,-12,46),(798,66,39,-15,43),
            (814,68,42,-16,46),(823,69,41,-17,45),(837,70,34,-17,38),(848,71,26,-17,30),
            (858,71,22,-17,24)]
    F.pants(m,pelvis,[(y,x+u-(19 if girl else 0)*smoothstep(581,775,y),
            min(w,35+abs(702-y)*(.105 if y<702 else .048)) if girl else w,d,r,r) for y,u,w,d,r in legs],584,n=23)
    boot = '#f4efe7' if girl else '#39383a'
    sole = '#b2a99f' if girl else '#252428'
    cy = 846 if girl else 834
    front = [(23,cy),(21,860),(19,882),(17,903),(22,914),(37,926),(55,933),
             (71,937),(82,943),(86,952),(87,966)]
    origin = (x+(50 if girl else 72),-17,-17)
    # 靴头的拼皮缝和后跟补强片按鞋的局部坐标绕到两侧。
    def leather(ctx,cur):
        a,d,y = g.R.art(ctx.pos)
        u = (np.abs(a-x)-(origin[0]-x))*fw[0] + (d+17)*fw[1]-17
        toe = u-54+(y-933)*.41
        heel = u+43-(y-918)*.36
        seam = np.maximum(np.exp(-(toe/1.25)**2),np.exp(-(heel/1.5)**2))*smoothstep(910,928,y)
        trim = np.exp(-((y-854)/1.3)**2)
        return (cur*(1-.34*seam-.18*trim-.12*smoothstep(0,-3,heel))[:,None]).astype(F32)
    def tread(ctx,cur):
        a,d,y = g.R.art(ctx.pos)
        v = (np.abs(a-x)-(origin[0]-x))*fw[0]+(d+17)*fw[1]
        grooves = smoothstep(972,981,y)*np.maximum(0,np.cos(v*.64))**4
        return (cur*(1-.53*grooves[:,None])).astype(F32)
    pt = F.boot(c.flat(boot,leather),c.flat(sole,tread,g.R.band('y',953,962,'#918983' if girl else '#19181b')),
        origin,15 if girl else 24,[(cy,-57),(865,-55),(910,-49),(931,-53),(965,-56)],front,
        [(-59,0,0),(-56,14,0),(-47,23,0),(-29,29,0),(-5,28,0),(18,29,0),(43,32,2),
         (64,32,2),(80,24,1),(87,12,1),(90,0,1)],
        [(-59,954,976),(-33,957,978),(-10,959,978),(2,961,973),(25,965,982),
         (57,967,982),(80,963,979),(90,958,974)],(30,2.4),
        [967,963,958,952,947,943,939,936,933,930,926,920,915,909,902,890,878,866,854,cy],
        n=32,rim=c.flat(boot))
    O,fw,side,_ = F.bt
    def point(v,y,up=0):
        depth = np.interp(y,[b for a,b in front],[a for a,b in front])
        return pt(depth+up-.014*v*v,v,y)[0]
    def strap(name,coords,w,t,col,n=10):
        F.strip(name,[point(*q) for q in coords],w,t,c.flat(col),'foot',out=tuple(fw),
                n=n,sec=6,line=.29)
    strap('tongue',[(0,cy-2,1),(0,867,1),(0,905,1),(0,926,1)],32,5,'#fff9ef' if girl else '#504d4c',16)
    if girl:
        a = angles(36)
        shell(g,'boot_fur',[pt(-17+(44+r)*np.cos(a),(35+r)*np.sin(a),y+1.3*np.sin(13*a))
              for y,r in [(840,-4),(842,0),(850,2),(859,1),(864,-3)]],c.flat(WHITE),'foot',True)
        for y in (878,902,926):
            strap('fastener',[(v,y-2*(v/24)**2,5) for v in (-24,-16,0,16,24)],13,4,'#f5eee2')
    else:
        for y in (853,871,889,907):
            for sign in (-1,1):
                g.T.blob('eyelet',point(sign*18,y,2),(3,3,3),c.flat('#958679'),'foot',both=True,n=7)
                strap('lace',[(sign*18,y,4),(0,y+8,5),(-sign*18,y+16,4)],3.2,2.2,'#211f22',7)


def dress(g, girl):
    sleeves(g,girl,jacket(g,girl))
    lower(g,girl)
    for part in g.c.P.parts:
        if not np.isfinite(part.v).all():
            raise ValueError('无效顶点 ' + part.name)
    clean(g.c,'jacket','hem','hood','lapel','placket','sleeve','leg','pelvis','neck','boot','hair_')


def build():
    c = Cast('skier', tex=int(os.environ.get('ECHO_TEX',2048)),side=508)
    c.skin('#ffceaa','#e09e78')
    c.body(chin=221,eye=154,hw=47,hd=-2,sh=(611,-10,279),el=(644,-4,403),
           wr=(670,19,527),tip=(678,34,618),hip=(561,571),knee=(573,-4,724),
           ankle=(584,-17,909),waist=435,crotch=584,nb=238,rarm=33,rleg=44)
    g = G(c)
    head(g)
    dress(g,False)
    return g.done()
