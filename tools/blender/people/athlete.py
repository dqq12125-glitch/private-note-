# 男运动员。两人的运动衫、长裤共用放样方法，各自按正面量轮廓。
import os
import numpy as np
from kit.base import F32, rgb, smoothstep
from kit.cast import Cast
from kit.fine import pch
from kit.locks import Hair
from people.scientist import G, clean

RED = '#ce5147'
TAN = '#e5a977'


def build():
    c = Cast('athlete', tex=int(os.environ.get('ECHO_TEX', 2048)), side=512)
    c.skin(TAN, '#af6b50')
    c.body(chin=215, eye=148, hw=46, hd=6, sh=(602, -8, 275), el=(643, -4, 395),
           wr=(691, 14, 504), tip=(715, 23, 584), hip=(558, 567), knee=(575, 5, 719),
           ankle=(589, -18, 911), waist=433, crotch=576, nb=229, rarm=24, rleg=42)
    g = G(c)
    head(g)
    shirt(g, False)
    arms(g, False)
    pants(g, False)
    clean(c, 'arm', 'hand', 'shirt', 'neck', 'sleeve', 'leg', 'pelvis', 'boot', 'band', 'hair')
    return g.done()


def head(g):
    c = g.c
    c.mono = True
    c.face_hd(eyes=((809, 1275), (1318, 1276)), chin=1972, dx=25.2, s_eye=1198, s_chin=1851)
    c.ear_pts = [(x*.9, y*.9) for x, y in [(559, 584), (543, 548), (520, 523), (500, 519), (475, 529), (452, 553),
                 (438, 587), (440, 621), (453, 655), (478, 686), (502, 702), (528, 709), (554, 707), (568, 665)]]
    c.egg(crown=58, hw=55, f=65, b=58, mid=114)
    w = [(51, 10, 15, 13), (54, 27, 35, 30), (64, 42, 57, 48),
         (79, 56, 72, 58), (96, 63, 77, 63), (110, 63, 77, 63), (130, 57, 69, 58),
         (146, 55, 64, 56), (162, 50, 61, 48), (179, 42, 56, 36), (196, 28, 48, 26)]
    h = Hair(c, w, light='#45403e', dark='#2c2728', ink='#1e1717')
    c.hair_hd((493, 76), fit=False, nape=196)
    band(g, h, False)
    # 额前的几束从右向左挑，发梢盖住头带上沿。
    fringe = [(-91, 92), (-76, 122, 5), (-62, 93), (-49, 116, 1), (-26, 91),
              (-25, 108, 1), (-5, 90), (-4, 102, 1), (12, 92), (29, 91),
              (40, 110, 2), (43, 95), (54, 116, 2), (58, 95), (76, 113, 4), (92, 93)]
    back = [(107, 123, 3), (118, 104), (126, 129, 1), (136, 110), (147, 127, 2),
            (155, 114), (173, 119), (178, 132, 2), (180, 119), (185, 132, 2),
            (204, 113), (213, 128, 2), (225, 110), (235, 125, 2), (243, 100), (256, 121, 4)]
    h.mass([('t' if o else 'v','A', a, y, *o) for a, y, *o in fringe+back],
           rows=14, low=5, bulge=1.7, t=5)
    for i, (path, width) in enumerate([
        ([(27, 14, 77), (25, 13, 57), (20, 12, 48), (12, 11, 41)], 18),
        ([(-13, 2, 63), (-25, 2, 58), (-36, 1, 55), (-43, 0, 50)], 15),
        ([(26, -5, 77), (34, -6, 67), (45, -9, 64), (53, -11, 66)], 16),
        ([(-37, -2, 88), (-52, 1, 82), (-65, 3, 81), (-73, 2, 76)], 19),
        ([(-43, 0, 84), (-56, 0, 93), (-65, 0, 103), (-74, 1, 112)], 23),
        ([(42, 0, 84), (55, 2, 92), (61, 2, 101), (69, 3, 115)], 21)]):
        h.flick('tuft%d'%i, path, width, width+5, root=.9)
    for i, path in enumerate([
            [(0,-38,89),(-2,-54,87),(-4,-65,93),(-8,-73,97)],
            [(1,-42,96),(2,-57,107),(5,-64,116),(8,-70,122)]]):
        h.flick('side_tuft%d'%i, path, 18, 25, nrm=(1,0,0), root=.85)
    # 后脑打结，两条布尾一长一短。
    g.T.blob('knot', (g.cx, -60, 137), (12, 9, 10), c.flat('#ac3933'), 'head', n=16)
    for i, path in enumerate([[(0,-60,136), (-8,-73,141), (-14,-81,151), (-27,-98,157)],
                              [(0,-61,136), (9,-68,149), (13,-69,163), (19,-80,181)]]):
        g.F.strip('tie%d'%i, [(g.cx+x,d,y) for x,d,y in path], [7, 17, 16, 1], 5,
                  c.flat(RED, c.R.band('u', 0, .25, '#9b3733')), 'head',
                  out=(1,0,-.55 if i else .7), both=False, n=15, sec=8)


def band(g, h, girl):
    c, R, F = g.c, g.R, g.F
    color, shade = ('#fcfbf7', '#c7c6d3') if girl else ('#df5347', '#a73331')
    cy = 161 if girl else 159
    c.head(extra=[R.area('F', [(g.cx+x, y) for x, y in
                               [(-55, 84), (55, 84), (55, 135), (30, 125), (0, 121), (-30, 125), (-55, 135)]],
                         '#b5664b', alpha=.23, soft=1.3)])
    c.ears(cy=cy, k=.85 if girl else .9, fwd=10)
    # 发带绕到耳后向下倾。下面是贴住耳后和后颈的短发。
    a = np.arange(64)*360/64
    co = np.cos(np.radians(a))
    dy = 132-11*co if girl else 129-13*co
    def ring(t, off):
        y = dy-(24 if girl else 27)*(1-t)
        return np.stack([g.cx+((56 if girl else 58)+off+1.6*np.sin(np.pi*t))*np.sin(np.radians(a)),
                         ((62 if girl else 66)+off+np.maximum(0,co)*(0 if girl else 5))*co+(0 if girl else 3), y], 1)
    def cloth(ctx, cur):
        x, d, y = R.art(ctx.pos)
        q = smoothstep(35, -50, d)*.69 + .28*smoothstep(.82,.95,ctx.uv[:,0])
        return cur + (rgb(shade)-cur)*q[:, None]
    F.add(R.loft('band', [ring(t, o) for t, o in [(0,-9), (0,0), (.07,1.3), (.44,1.6),
                (.92,1.1), (1,.3), (1,-1), (.93,-10)]], c.flat(color, cloth), line=.42), 'head')
    # 下面一层从整圈头带往下收，额头处收在头带里面。
    h.tuck(cy-11, cy+19, amt=10)
    ends = [(0,105),(51,114),(58,125),(68,152),(74,142),(87,139),
            (104,146),(119,174),(133,185),(148,190),(170,193),(180,191)]
    end = np.interp(np.minimum(a,360-a), *zip(*ends))
    end += np.where((co<-.63) & (np.arange(64)%2==0), 4, 0)
    rings = [h.ring(98+(end-98)*t, a, off=off-8*smoothstep(.24,.72,co)+
                    (0 if girl else 7)*smoothstep(-.65,-1,co)*smoothstep(.56,1,t)) for t, off in
             [(0,-10), (.32,-8), (.58,-5), (.76,-3), (.91,-1), (1,-1.2), (.95,-7)]]
    F.add(R.loft('hair_low', rings, c.flat('#54382d' if girl else '#383233', R.band('y',161,300,'#402b26' if girl else '#211f25',alpha=.68,soft=5,wave=lambda x,d,y: 4*np.cos(.35*x))), line=.4), 'head')


def shirt(g, girl):
    c, R, F = g.c, g.R, g.F
    if girl:
        col, sh, trim = '#f59b56', '#d46d40', '#fffaf5'
        profile = [(239,32,36,37), (245,53,42,45), (254,79,48,52), (266,83,55,55),
                   (293,76,69,56), (317,72,77,54), (340,71,74,51), (368,66,63,48),
                   (397,61,60,45), (413,65,62,47), (424,64,61,50), (454,76,68,60), (487,86,73,70)]
        seam = [(244,25),(266,41),(301,70),(331,73),(374,55),(417,52),(454,58),(505,68)]
    else:
        col, sh, trim = '#f9d45e', '#cf963a', RED
        profile = [(229,36,37,39),(237,61,42,44),(248,89,47,56),(258,98,51,59),
                   (272,98,55,62),(307,87,61,63),(341,81,62,60),(382,76,63,56),
                   (416,73,64,56),(434,77,67,59),(446,76,65,58),(478,83,69,65),(495,86,72,71)]
        seam = [(240,25),(265,50),(309,82),(326,81),(365,64),(435,57),(464,60),(508,65)]
    y0, y1 = profile[0][0], profile[-1][0]
    T = [(*q,2.18) for q in profile]
    def tilt(d, y):
        if girl:
            # 前领的下弧在胸围最厚处之前收平，后摆则向腰心略提。
            dip = .29*d+.009*np.maximum(d,0)**2
            return smoothstep(y0+62,y0,y)*np.minimum(dip,29)+smoothstep(432,y1,y)*(d/72)**2*np.where(d>0,18,-9)
        return smoothstep(y0+45,y0,y)*(.29*d+.009*np.maximum(d,0)**2)+smoothstep(432,y1,y)*(d/72)**2*13
    mat = F.pic(col, sh, parts=('shirt',), tol=.13, no=(trim, '#ffd4b3', '#394861'), edge=2.5)
    def piping(ctx, cur):
        x,d,y = R.art(ctx.pos)
        e = abs(x-g.cx)
        if girl:
            clear = smoothstep(450,478,y)*(d<0)
            cur = cur+(rgb(col)-cur)*clear[:,None]*.88
        if not girl:
            # 领座已单独放样，去掉原画里重复的一道领线。
            clear = smoothstep(280,263,y)*smoothstep(54,32,e)*(d>0)
            cur = cur+(rgb(col)-cur)*clear[:,None]
        v = abs(e-pch(seam, np.clip(y,seam[0][0],seam[-1][0]),1))
        v = np.where(d>4, v, 50.)
        w = (3 if girl else 4.9) * (1-.3*smoothstep(360,280,y))
        line = smoothstep(1.2,.3,v-w)*.73
        face = smoothstep(.3,-.7,v-w)
        hem = smoothstep(1.15,.2,abs(y-y1+7-tilt(d,y)))*.42
        o = cur+(rgb('#994629' if girl else '#8d4b25')-cur)*np.maximum(line,hem)[:,None]
        return (o+(rgb(trim)-o)*face[:,None]).astype(F32)
    mat.layers.append(piping)
    F.coat('shirt', T, mat, y0, y1, tilt=tilt, rows=44, n=68)
    # 领窝、肩线和圆领共用边界，领条向内翻边。
    a = np.arange(56)*np.pi/28
    y = np.full(56,float(y0))
    edge = g.T.wrap(y,a,0)
    edge[:,2] += tilt(edge[:,1],y)
    r = 21 if girl else 26
    neck = []
    for yy, k, d in [(174,1,-3),(204,1,-3),(y0-7,1.02,-3),(y0+1,1.16,-2)]:
        neck.append(np.stack([g.cx+r*k*np.sin(a), d+r*k*1.24*np.cos(a), np.full(56,yy)],1))
    neck.append(edge + [0,0,1 if girl else 2])
    F.add(R.loft('neck', neck, c.flat('#ffcfad' if girl else TAN, R.band('y',0,c.chin+11,
          '#de9779' if girl else '#ae6a4b', soft=4)), line=.41), 'neck')
    def rim(dy, off):
        z = y + dy
        p = g.T.wrap(z, a, off)
        p[:,2] += tilt(p[:,1],z)
        if girl:
            p[:,2] -= np.interp(dy,[0,2,3.9],[1.6,1.4,0])
        return p
    F.add(R.loft('neckband', [rim(t,s) for t,s in [(0,-4),(0,0),(.45,2),(1.9,2.5),(3.3,2),(3.8,0),(3.9,-3)]],
                 c.flat(trim if girl else '#ffdf69', R.band('u',.07,.24,'#af7960' if girl else '#a76d2a'), R.band('u',.7,.79,'#ad704b' if girl else '#a76d2a')), line=.34, dense=1.4), 'chest')


def arms(g, girl):
    F, R, c = g.F, g.R, g.c
    if girl:
        col, sh, sk, dark = '#f59b56', '#d46d40', '#ffd4b5', '#de987b'
        sleeve = [(579,249,574,298,22),(593,254,574,317,27),(602,264,577,327,31),
                  (611,286,580,339,33),(623,307,584,344,32),(631,322,585,348,32)]
        arm = [(614,303,579,322,22),(621,332,585,350,22),(636,367,598,382,20),
               (645,387,608,399,20),(655,406,615,422,22),(663,429,626,443,21),
               (672,461,646,474,17),(686,498,666,506,13),(687,504,671,509,11)]
        wrist, tip = (677,14,505),(701,23,585)
    else:
        col, sh, sk, dark = '#f9d45e', '#cd963e', TAN, '#ae684b'
        sleeve = [(592,246,585,303,20),(608,251,585,328,31),(619,264,588,343,35),
                  (629,291,592,354,36),(643,318,596,363,36),(651,338,598,367,36)]
        arm = [(634,318,590,340,24),(642,343,603,365,25),(653,378,614,391,23),
               (664,395,624,409,23),(675,414,630,431,25),(683,439,642,456,23),
               (693,469,662,482,18),(702,497,680,506,14),(703,504,684,511,12)]
        wrist, tip = (691,14,505),(714,24,585)
    st = [((a,b),(u,v),-8,r) for a,b,u,v,r in sleeve]
    m = c.flat(col,R.band('v',.6,.8,sh,alpha=.52,soft=4))
    m.layers.append(R.line('F', g.q([(595,267),(589,299),(585,327),(585,341)] if girl else
                              [(609,264),(602,297),(597,329),(597,355)]),
                           '#9a562e',1.6,both=True,alpha=.68))
    if girl:
        m.layers.append(R.line('F',g.q([(587,252),(596,267),(610,296),(626,325)]),'#fff9f4',6,both=True))
    F.tube('sleeve', g.S(st), m, 'sleeve', n=32, rows=19, cap0=True, cap1=True)
    a,b,u,v,r = sleeve[-1]
    edge = [((a+.43*t+k,b+t-.45*k),(u+.32*t-k,v+t+.4*k),-8,r+k)
            for t,k in [(-10,-3),(-9,1),(-8,1.6),(0,1.6),(1,.5),(-1,-7)]]
    cuff = c.flat(col, R.band('u',.24,.33, '#955127',alpha=.8))
    if girl:
        cuff.layers.append(R.line('F',g.q([(619,314),(626,325),(633,333)]),'#fff9f4',6,both=True))
    F.tube('sleeve_edge',g.S(edge),cuff, 'sleeve', n=32, line=.32)
    tube = [((a,b),(u,v),float(np.interp(b,[334,395,505],[-8,-4,14])),r) for a,b,u,v,r in arm]
    forearm = c.flat(sk, R.area('F',g.q([(632,388),(637,403),(641,397)] if girl else
                 [(635,390),(645,400),(650,390),(647,408)]), dark, both=True, alpha=.78, soft=1.4),
                 R.band('y', 0, 347 if girl else 363, dark, wave=lambda x,d,y: (abs(x-g.cx)-(95 if girl else 113))*.5,soft=3),shade=.21)
    F.tube('arm',g.S(tube),forearm, 'arm',rows=27,n=28,cap1=True)
    g.T.hand((g.X(wrist[0]),*wrist[1:]),(g.X(tip[0]),*tip[1:]),sk=sk,dark=dark,
             s=.88 if girl else .91, curl=.19, thin=1.12, splay=1.32)
    # 手背略转向外侧，掌根处渐渐回正。
    for p in c.P.parts:
        if p.name.startswith(('hand','finger','thumb')):
            x,d,y = R.art(np.asarray(p.v))
            side = np.sign(x-g.cx)
            u = abs(x-g.cx)-(wrist[0]-511.5)-(y-505)*.26
            v = d-14-(y-505)*.12
            angle = .69*smoothstep(505,552,y)
            cs,sn = np.cos(angle),np.sin(angle)
            x += side*((cs-1)*u-sn*v)
            d += sn*u+(cs-1)*v
            p.v = R.P(np.stack([x,d,y],1))
            nx,nd,nz = np.asarray(p.n).T
            p.n = np.stack([cs*nx+side*sn*nd,cs*nd-side*sn*nx,nz],1).astype(F32)
        if p.name.startswith(('arm','hand')):
            y = R.art(np.asarray(p.v))[2]
            p.line = p.line*(smoothstep(506,491,y) if p.name.startswith('arm') else smoothstep(511,525,y))


def pants(g, girl):
    F, R, c = g.F, g.R, g.c
    if girl:
        col, sh, stripe, ink = '#394966','#22314c','#acb8ce','#1d263e'
        hip = [(457,69,55,54),(484,82,59,60),(521,91,57,65),(545,94,57,62),(563,94,55,59)]
        leg = [(585,561,45,2,53),(620,562,42,0,49),(667,563,37,-1,45),(698,565,33,-2,41),
               (718,566,35,-4,42),(737,568,32,-8,40),(779,571,34,-16,43),(805,572,32,-20,40),
               (844,573,28,-23,37),(874,574,33,-24,41),(890,574,29,-25,36),(902,574,30,-25,37),
               (917,574,29,-25,38)]
    else:
        col, sh, stripe, ink = '#cd524b','#952f30','#f8d9ce','#752828'
        hip = [(460,70,57,53),(490,80,62,58),(527,89,63,65),(553,93,61,64),(573,95,57,58)]
        leg = [(595,562,46,3,54),(628,565,44,4,51),(661,569,40,4,47),(693,572,37,4,44),
               (717,575,38,3,45),(738,577,35,-3,44),(776,580,37,-12,44),(805,583,34,-16,42),
               (837,586,28,-18,36),(861,587,33,-20,39),(875,588,27,-19,34),(882,589,22,-18,28),
               (899,589,22,-18,28),(905,589,20,-18,26)]
    m = F.pic(col, sh, parts=('leg','pelvis'), tol=.126, no=(stripe,'#f9ca61'),edge=2.1)
    def piping(ctx,cur):
        x,d,y = R.art(ctx.pos)
        u = abs(x-g.cx)
        depth = np.interp(y, *zip(*[(v[0],v[3]) for v in leg]))
        edge = smoothstep(6,3,abs(d-depth-13))*(u>70)*smoothstep(535,550,y)
        if not girl:
            edge *= smoothstep(883,876,y)
        return (cur+(rgb(stripe)-cur)*edge[:,None]).astype(F32)
    m.layers.append(piping)
    F.pants(m, [(*q,2.26) for q in hip], [(y,g.X(x),w,d,r,r) for y,x,w,d,r in leg], c.crotch, sag=(877,11) if girl else None)
    # 袋口斜切，一条窄贴边压在裤片上。
    y = np.linspace(488,536,15)
    x = g.cx+np.interp(y,[488,510,525,536],[64,69,77,85])
    p,n = F.drop(('pelvis',),x,y)
    F.strip('pocket',p+n*1.05,6,2.2,c.flat(col,R.band('v',.28,.46,ink,alpha=.85)), 'pants',
            out=[tuple(t) for t in n],n=16,line=.33)
    ax, d = (574,-25) if girl else (589,-18)
    if not girl:
        F.tube('cuff',g.S([((ax+w,y),(ax-w,y),d,w+5) for y,w in
               [(877,19),(880,24),(884,24),(899,23.8),(902,22.8),(903,17)]]),c.flat('#af3b36'),'pants')
    F.tube('sock',g.S([((ax+w,y),(ax-w,y),d,w+3) for y,w in [(895,18),(919,18),(938,17)]]),
           c.flat('#fff6eb' if girl else TAN),'foot',cap1=True)
    accent = '#62769a' if girl else '#c77971'
    g.T.sneaker((g.X(ax),d), 17 if girl else 23, d-40, d+102, yb=981, col='#faf7f1',
                white='#f2efeb', dark='#b7b6bd' if girl else '#c85f56', tongue='#fffaf5',
                sole=15, high=-2, wide=1.04, line='#544747', rim='#ede8e6', under=accent)
    # 鞋舌向上翻，后领向脚踝收拢，鞋尖外底包到鞋面上。
    angle = np.radians(17 if girl else 23)
    for p in c.P.parts:
        if p.name.startswith(('boot','lace','bow')):
            x,z,y = R.art(np.asarray(p.v))
            u = (abs(x-g.cx)-ax+511.5)*np.sin(angle)+(z-d)*np.cos(angle)
            lift = smoothstep(-16,35,u)*smoothstep(961,918,y)
            y -= lift*6
            if not girl and p.name.startswith('boot'):
                # 男款鞋口后低前高，外踝处留出弧形缺口。
                heel = smoothstep(30,-15,u)*smoothstep(955,915,y)
                y += 11*heel
                x -= (x-g.cx-np.sign(x-g.cx)*(ax-511.5))*.09*heel
                z += 5*heel
            p.v = R.P(np.stack([x,z,y],1))
    a = np.arange(18)*np.pi/9
    def tongue(y,u,w):
        v = w*np.sin(a)
        h = u+3*np.cos(a)-v**2*.014
        return np.stack([g.X(ax)+h*np.sin(angle)+v*np.cos(angle),
                         d+h*np.cos(angle)-v*np.sin(angle), y+v**2*.021],1)
    rings = [tongue(y,u,w) for y,u,w in [(930,34,14),(919,32,14),(911,29,13),(907,28,11),(905,28,7)]]
    F.add(R.loft('tongue',rings,c.flat('#fff8ed'),cap0=True,cap1=True,line=.35), 'foot', both=True)

    def panel(ctx, cur):
        x,d,y = R.art(ctx.pos)
        o,f,l,v = F.bt
        u = (abs(x-g.cx)+g.cx-o[0])*f[0]+(d-o[1])*f[1]+40
        k = smoothstep(9,6,abs(u-66-abs(y-946)*.6))*(y>932)
        k = np.maximum(k,smoothstep(131,136,u)*smoothstep(955,961,y))
        if not girl:
            k = np.maximum(k,smoothstep(37,21,u)*smoothstep(936,946,y)*.75)
        return (cur+(rgb(accent)-cur)*k[:,None]).astype(F32)
    for p in c.P.parts:
        if p.name in ('boot','boot_r') and panel not in p.skin.layers:
            p.skin.layers.append(panel)

