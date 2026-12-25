# 第一岛的船长。坐标按正面原画量，深度取侧面，发束向脑后倾斜。
import os
import sys

# 在仓库根目录执行 Blender 的 --python tools/blender/people/polly.py。
if __name__ == '__main__':
    sys.dont_write_bytecode = True
    sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

import numpy as np
from kit.cast import Cast
from kit import facehd
from kit.art import bil
from kit.base import F32, rgb, smoothstep
from kit.human import BONES
from kit.figure import arcpath
from people.scientist import G, clean, armseam, vshirt
from people.fit_champ import Tails, limp

SK, TAN = '#e59960', '#ac5941'
PINE, DEEP, INK = '#20594e', '#163f37', '#122f2d'
SCARLET, WINE, SUN, SEA = '#da4731', '#953328', '#ffc24b', '#31a497'
BROWN, VEST, PANT, SHOE = '#704430', '#a34d37', '#383749', '#704932'


def build():
    c = Cast('polly', tex=int(os.environ.get('ECHO_TEX', 2048)), side=526)
    c.skin(SK, TAN)
    c.body(chin=241.5, eye=178, hw=44, hd=13, sh=(594, -7, 301), el=(631, -4, 414),
           wr=(676, 16, 504), tip=(713, 34, 611), hip=(555, 548), knee=(565, 0, 719),
           ankle=(574, -11, 913), waist=453, crotch=561, nb=255, rarm=24, rleg=40, gait=.73)
    g = G(c)
    portrait(g)
    coiffure(g)
    clothes(g)
    sleeves(g)
    mantle(g)
    legs(g)
    rig(g)
    for p in c.P.parts:
        if not np.isfinite(p.v).all() or not np.isfinite(p.n).all():
            raise ValueError('无效顶点 ' + p.name)
    clean(c, 'coat', 'lining', 'plume', 'neck', 'sleeve', 'leg', 'pelvis', 'boot', 'shirt',
          'vest', 'curl', 'hair', 'band', 'collar', 'gilt', 'brooch', 'bag', 'cuff')
    return g.done()


def portrait(g):
    c, R = g.c, g.R
    load = facehd._load

    original = load(os.path.join(facehd.DIR, 'polly.png'))
    def profile(path):
        if os.path.basename(path) != 'polly_s.png':
            # 仅在找轮廓时提亮，贴图用原来的颜色。
            a = original.copy()
            a[..., :3] = np.minimum(1., a[..., :3]*[1.15, 1.24, 1.45])
            return a
        a = load(os.path.join(facehd.DIR, 'polly_h_s.png'))
        y, x = np.ogrid[:968, :2048]
        edge = np.interp(y, [0, 620, 740, 847, 968], [1290, 1430, 1520, 1630, 1722])
        a[:968][x > edge] = 1
        a[:968][(x <= edge) & (x > edge-172), :3] = rgb(SK)
        return a

    facehd._load = profile
    try:
        c.face_hd(eyes=((836, 1334), (1219, 1334)), chin=1894, dx=22.5, s_eye=1328, s_chin=1886)
    finally:
        facehd._load = load
    # 暖棕色超出默认肤色阈值，眼睫、耳缘和下巴按净脸手量。
    jaw = [(125, 46), (145, 51), (165, 50), (179, 47.5), (200, 43), (209, 39),
           (216, 35), (223, 29), (231, 19), (238, 10), (241.5, 2)]
    c._rows = [(y, np.interp(y, *np.array(jaw).T), f, max(b, -12+smoothstep(212, 240, y)*35),
                sq, bump, sg) for y, w, f, b, sq, bump, sg in c._rows]
    fh = c.fh
    fh.A = facehd.down(original[..., :3], 2)
    v, u = np.ogrid[:1024, :1024]
    w = np.interp(v, [370, 490, 586, 661, 764, 824, 878, 929, 946],
                  [144, 208, 219, 207, 176, 145, 99, 44, 0])
    fh.m = (abs(u-fh.cu) < w) & (v > 370)
    fh.col = np.median(fh.A[fh.m], axis=0)
    c._face = facehd.paint(c, fh)
    c.ear_pts = [(x*900/650, y*900/650) for x, y in [
        (375, 415), (360, 418), (350, 430), (349, 450), (356, 472), (372, 493),
        (391, 505), (409, 507), (421, 498), (427, 479), (411, 450), (398, 425)]]
    c.egg(crown=104, hw=49, f=56, b=49, mid=153)
    c.head()
    p = c.P.parts[-1]
    x, d, y = R.art(np.asarray(p.v))
    p.line = .38*smoothstep(11, 24, abs(x-g.cx))
    p.clean = True
    p.dense = 5.6
    expressions(c, p)
    c.ears(cy=192, k=.87, fwd=4)

def coiffure(g):
    c, R, F, cx = g.c, g.R, g.F, g.cx

    def silk(ctx, cur):
        x, d, y = R.art(ctx.pos)
        t = np.sin(y*1.8+d*.38+3*np.sin(.23*x))
        return cur*(1+.055*t[:, None])

    dark = c.flat('#38221c', silk, shade=.16)
    # 耳后和后颈的头发朝发结收拢。
    a = np.linspace(0, 2*np.pi, 48, endpoint=False)
    s, co = np.sin(a), np.cos(a)
    def ring(w, d, r, y):
        return np.stack([cx+w*s, d+r*co, y+0*s], 1)
    base = [ring(37, 6, 41, 111), ring(51, 5, 46, 139-18*co),
            ring(54, 10, 59, 165-31*co), ring(51, 12, 52, 174-40*co),
            ring(42, 11, 44, 179-43*co), ring(30, 11, 39, 182-41*co)]
    for r in base[3:]:
        r[:,2] += 5*co**2*(co<0)
    for r in base[2:]:
        r[:, 1] -= 22*np.maximum(co, 0)**2
    F.add(R.loft('hair_nape', base, dark, cap0=True, cap1=True, line=.26), 'head')

    # 大块深色发芯撑住轮廓，表层的弯月发束各有一条脊，两端消入暗部。
    core = [ring(w, -28, r, y) for y,w,r in [
        (53,15,20),(57,31,34),(67,44,45),(86,59,56),(112,67,63),(137,65,64),(157,52,56),(176,29,38)]]
    F.add(R.loft('hair_core',core,dark,cap0=True,cap1=True,line=.15),'head')

    def lustre(ctx, cur):
        u, v = ctx.uv.T
        # 顺发丝方向的缎光，弧顶亮，内弧及卷尖压暗。
        crest = np.exp(-((u-.40)/.28)**2)
        gleam = np.exp(-((v-.17)/.115)**2)
        grain = .025*np.sin(88*v+4*u)+.018*np.sin(48*v-2*u)
        return cur*(.51+.42*crest+.54*gleam*crest+grain+.17*np.cos(v*6.283))[:,None]

    def crescent(i, center, normal, radius, slope=0, fly=False):
        axis = np.array(normal,float)
        axis /= np.linalg.norm(axis)
        horizontal = np.cross([0,0,-1],axis)
        horizontal /= np.linalg.norm(horizontal)
        up = np.cross(horizontal,axis)*-1
        center = np.array(center,float)+[cx,0,0]
        if not fly:
            t = np.arange(14)*np.pi/7
            rr = [center+radius*(z*axis+w*(np.outer(np.cos(t),horizontal)+np.outer(np.sin(t),up)))
                  for w,z in [(.63,-1.16),(.90,-.61),(.974,-.21),(.94,.035),(.81,.20),(.58,.31),(.25,.385)]]
            F.add(R.loft('hair_pad'+str(i),rr,dark,cap0=True,cap1=True,line=.13,dense=.55),'head')
        u = np.linspace(0,1,25 if fly else 23)
        ang = (u-.5)*(3.68 if fly else 4.98)+slope
        rr = []
        t = np.arange(8)*np.pi/4
        for f,b in zip(u,ang):
            radial = np.cos(b)*up+np.sin(b)*horizontal
            vol = .007+np.sin(f*np.pi)**.78
            r = (.848 if fly else .665)+.075*(f-.5)
            w = (.21 if fly else .36)*vol
            depth = .34-.46*(2*f-1)**4
            if fly:
                # 翘发的两端向内钻回发团，转到侧面也贴着发根。
                depth = .13-.94*(2*f-1)**2
            # 薄片沿垫发的外弧折回，避免转到侧面时竖成一排薄边。
            x = r+w*np.cos(t)
            if not fly:
                depth = depth-.34*(x*x-.40)
            rr.append(center+radius*(np.outer(x,radial)+np.outer(depth+w*np.sin(t)/3,axis)))
        skin = c.flat(['#573729','#5a392b','#523125','#60402f'][i%4],lustre,shade=.12)
        p = R.loft(('curl_loose' if fly else 'curl')+str(i),rr,skin,
                   cap0=True,cap1=True,line=.165,dense=1.22)
        # 让亮弧沿着发片逐渐转暗，不在薄边上留下生硬的折线。
        n = p.n.reshape(-1,3)
        n += np.array([axis[0],-axis[1],-axis[2]])*.48
        n /= np.linalg.norm(n,axis=1)[:,None]
        p.uv[:len(u)*9] = np.stack([np.repeat(u,9),np.tile(np.linspace(0,1,9),len(u))],1)
        F.add(p,'head')

    # 从前排到后排，将相邻的发缝错开。大束托起前额，小束收拢在耳后。
    front = [(-15,3,72,23,-.45),(7,10,76,24,.28),
             (-43,1,92,21,-.72),(41,4,91,20,.52),
             (-56,5,115,18,-.75),(55,6,114,19,.85),
             (-19,31,99,22,-.34),(5,32,94,21,.23),(32,27,101,20,.46),
             (-38,23,107,19,-.48)]
    back = [(0,-50,72,22,.25),(-30,-51,81,23,-.22),(31,-51,83,23,.42),
            (0,-72,88,25,-.24),(-47,-57,106,20,-.35),(45,-61,108,21,.65),
            (-28,-78,115,22,-.52),(28,-79,116,22,.28),(0,-91,113,25,-.12),
            (-41,-69,137,19,-.64),(42,-68,135,19,.52),(-23,-79,145,20,-.5),
            (23,-79,146,19,.41),(0,-90,147,24,.09),(0,-71,166,19,.36)]
    for i,(x,d,y,r,b) in enumerate(front+back):
        crescent(i,(x,d,y),(x/75,1 if i<len(front) else -1,(y-120)/100),r,b)
    for j,sg in enumerate([-1,1]):
        for k,(x,d,y,r) in enumerate([(44,-25,84,22),(63,-24,109,22),(65,-32,134,20),
                                        (48,-37,153,19),(55,-47,119,22),(59,-7,131,21)]):
            crescent(25+6*j+k,(x*sg,d,y),(sg,(d+28)/46,(y-116)/69),r,.35*np.sin(k))
        # 填平侧后方露出的发芯，侧面的弧顶朝耳后斜排。
        for k,(x,d,y,r,b) in enumerate([(35,-37,72,20,-.5),(50,-49,92,21,.25),
                                        (53,-55,133,21,-.45),(38,-55,155,20,.36)]):
            crescent(37+4*j+k,(sg*x,d,y),(sg,-.36,(y-118)/64),r,b*sg)
    for j,(x,d,y,r,b) in enumerate([(14,4,61,19,.8),(-43,6,87,22,-.73),
            (43,9,87,22,.74),(-63,-7,113,22,-.93),(63,-7,111,22,.9),
            (-64,-11,138,18,-1.87),(64,-12,137,18,1.84)]):
        crescent(j,(x,d,y),(.58*x/70,1,-.32),r,b,True)

    # 鬓卷独立加密，在颊边缓转，尾梢留出一道细钩。
    p = arcpath(np.array([(37,20,141),(43,33,161),(44,35,178),(43,36,190),
                          (45,36,197),(51,33,205),(52,30,212),(48,29,218),(44,31,222),
                          (44,34,228),(49,37,231),(54,38,228)])+[cx,0,0], 42)
    for _ in range(5):
        p[1:-1] = (p[2:]+2*p[1:-1]+p[:-2])*.25
    tangent = np.gradient(p,axis=0)
    tangent /= np.linalg.norm(tangent,axis=1)[:,None]
    h = np.cross(tangent,[.25,1,0])
    h /= np.linalg.norm(h,axis=1)[:,None]
    k = np.cross(h,tangent)
    t = np.arange(10)*np.pi/5
    widths = np.interp(np.linspace(0,1,len(p)),[0,.3,.63,.86,1],[6,4.55,4.6,2.8,.16])
    rr = [v+r*(np.outer(np.cos(t),a)+np.outer(np.sin(t)*.85,b))
          for v,r,a,b in zip(p,widths,h,k)]
    F.add(R.loft('curl_temple',rr,c.flat('#502f21',silk,shade=.22),cap0=True,
                 cap1=True,line=.29,dense=1.9),'head',both=True)

    # 布面连续绕一圈，颜色沿斜裁线分开，避免窄条在额前挤成尖角。
    a = np.arange(76)*np.pi/38
    s,co = np.sin(a),np.cos(a)
    def cloth(t, off):
        w = 58-2*t+13*t*(1-t)+off
        return np.stack([cx+w*s,8-13*t+(62-5*t+11*t*(1-t)+off)*co,
                         176-39*co-t*(35+4*co)-2*s*co],1)
    ts = [-.04,0,.04,.13,.24,.38,.53,.68,.82,.94,1,1.04,1.10]
    rr = [cloth(max(0,min(1,t)),o) for t,o in zip(ts,[-9,0,.95,1.55,1.45,1.9,2.1,1.68,1.54,1.25,0,-7,-19])]
    def dye(ctx,cur):
        t,v = ctx.uv.T
        t = t*1.14-.04
        sn,cs = np.sin(v*2*np.pi),np.cos(v*2*np.pi)
        f = smoothstep(-.64,.53,cs)
        low = f*(.105+.86*sn-.43*sn*sn)+(1-f)*(.41+.03*sn)
        high = f*(.665+.95*sn-.46*sn*sn)+(1-f)*(.78+.03*sn)
        # 斜裁的起点压到红布下方，转过耳后才露出另一端。
        low += .29*np.exp(-((cs+.04)/.37)**2)*np.maximum(-sn,0)
        high += .19*np.exp(-((cs+.07)/.37)**2)*np.maximum(-sn,0)
        seam = low-.232
        yellow = (t>low)&(t<high)
        green = (t<low)&(t>seam)
        tone = np.where(yellow[:,None],rgb('#ffca47'),np.where(green[:,None],rgb(SEA),rgb('#e24a31')))
        fold = .42+.29*sn*cs
        dist = np.minimum(abs(t-low),abs(t-seam))
        dist = np.minimum(dist,abs(t-high))
        dist = np.minimum(dist,np.where(yellow|green,1,np.minimum(abs(t-fold),abs(t-.76-.13*sn))))
        glow = .05*np.sin(11*t+3*sn)
        lum = .99+glow-.39*np.exp(-(dist/.026)**2)+.065*np.exp(-((dist-.047)/.03)**2)
        return tone*lum[:,None]
    p = R.loft('band_base',rr,c.flat(SCARLET,dye,shade=.10),line=.18,dense=4.7)
    p.uv[:,0] = np.repeat((np.array(ts)+.04)/1.14,len(a)+1)
    p.uv[:,1] = np.tile(np.linspace(0,1,len(a)+1),len(ts))
    F.add(p,'head')
    # 脑后短结和两片布尾。
    for i in [-1, 0, 1]:
        g.T.blob('knot'+str(i), (cx+7*i, -67, 200), (8, 11, 15-abs(i)),
                 c.flat(SCARLET), 'head', n=12, line=.24)
    F.strip('band_end', [(cx+5, -66, 205), (cx+12, -66, 214), (cx+20, -66, 224)],
            [8, 13, 1], 5, c.flat('#ce422d'), 'head', out=(0,-1,0), n=9, sec=8)

def clothes(g):
    c, F, R, X, cx, T = g.c, g.F, g.R, g.X, g.cx, g.T
    rows = [(250, 28, 31, 29, 2), (257, 43, 36, 41, 2), (266, 65, 46, 51, 2.1),
            (285, 85, 53, 57, 2.1), (304, 86, 61, 60, 2.14), (334, 80, 75, 58, 2.18),
            (355, 79, 78, 55, 2.2), (384, 73, 72, 52, 2.2), (417, 68, 65, 49, 2.25),
            (430, 71, 65, 51, 2.28), (454, 79, 66, 57, 2.3), (490, 97, 70, 69, 2.35),
            (535, 110, 76, 79, 2.4), (568, 119, 79, 83, 2.38), (613, 131, 84, 88, 2.35),
            (670, 146, 90, 96, 2.32), (704, 154, 96, 101, 2.3)]
    op = [(240, 26), (282, 20), (319, 27), (356, 38), (410, 40), (452, 45),
          (509, 53), (575, 64), (655, 82), (730, 91)]
    def tilt(d, y):
        return smoothstep(550, 704, y)*np.interp(d, [-101,-60,0,40,90], [9,6,4,8,16])
    g.top(rows)
    def chin_shadow(ctx, cur):
        x,d,y = R.art(ctx.pos)
        curve = 244-8*((x-cx)/24)**2
        m = smoothstep(6,-4,y-curve)*smoothstep(-9,23,d)
        return cur*(1-m[:,None]*np.array([.18,.24,.24]))
    c.neck(r=23.5, chest=34, up=54, to=288, mat=c.flat(SK,chin_shadow,shade=.085))
    tails = Tails(g, rows, op, [(240,0), (590,0), (701,15), (740,16)], tilt, th=3, n=23)
    levels = [250,254,258,267,280,295,308,320,333,345,356,370,384,402,417,426,431,
              446,455,467,480,493,508,526,544,561,576,590,609,630,650,670,685,696,702,704]
    # 前襟、后衩与下缘沿着同一张布走，反面按同样的剖分做一层红里。
    rings = []
    for y in levels:
        pts, norm = tails.ring(y)
        # 两道宽浅的顺纹与一道窄褶，越靠近下缘越明显。
        z = pts[:,1]/(np.max(abs(pts[:,1]))+1)
        pleat = (3.15*np.cos(10*z+.004*y)+1.55*np.sin(17*z-.006*y))*np.exp(-2*z*z)
        pts += norm*(pleat*smoothstep(512,702,y))[:,None]
        rings.append(np.vstack([pts[0]-norm[0]*4, pts]))
    def facing(ctx, cur):
        x, d, y = R.art(ctx.pos)
        # 侧光下三道布褶的浅暗边，和衣摆上的波峰同步。
        z = d/np.interp(y,[535,613,704],[78,86,99])
        fade = np.exp(-3*z*z)*smoothstep(519,685,y)
        tone = .073*np.sin(10*z+.004*y)+.031*np.cos(17*z-.006*y)
        cur = cur*(1+fade*tone)[:,None]
        u = abs(x-cx)
        e = np.where(d>0, u-np.interp(y,*np.array(op).T), np.where(y>592,u-(y-590)*.12,90))
        e = np.minimum(e,704+tilt(d,704)-y)
        e = np.where(y<279,99,e)
        m = np.where((e<5.7)[:,None], rgb(SUN), cur)
        return np.where(((e>5.7)&(e<7.4))[:,None], rgb(INK), m)
    mask = g.both([(550,304),(598,304),(598,358),(550,358)])+g.both([(579,505),(660,505),(660,621),(579,621)])
    mat = F.pic(PINE, DEEP, parts=('coat',), views='FB', tol=.12, mask=mask, no=(VEST, SUN, SK))
    mat.layers += [R.line('B', [(cx,274),(cx,593)], INK, 1.6), facing]
    p = R.loft('coat', rings, mat, closed=False, line=.43, dense=1.3)
    if np.mean(np.sum(p.v[:,:2]*p.n[:,:2], axis=1))<0:
        p.f = np.asarray(p.f)[:,::-1]
        p.n = -p.n
    n = tails.n+1
    p.n[n-1:levels.index(590)*n:n] = [0,1,0]
    F.add(p, 'coat', both=True)
    start = levels.index(544)
    inner = []
    for y in levels[start:]:
        pts, normal = tails.ring(y)
        inside = pts-normal*13
        inside[:, 2] -= smoothstep(685,704,y)*5
        inside[0,0] -= 4
        inner.append(np.vstack([inside[0]-normal[0]*1.2, inside]))
    q = R.loft('lining', inner, c.flat('#bf4532'), closed=False, line=0, dense=.52)
    idx = np.asarray(p.f)
    q.f = idx[idx.min(axis=1)>=start*n,::-1]-start*n
    q.n = -np.asarray(p.n)[start*n:].copy()
    F.add(q, 'coat', both=True)
    # 后腰开衩下接一片红色内挡，遮住透光处。
    flap = []
    for y in (562,582,602,632,669,694,700):
        pts,_ = tails.ring(y)
        d = pts[-1,1]+18
        flap.append([[cx+x,d+abs(x)*.04,y] for x in [-29,-14,0,14,29]])
    F.add(R.loft('slit',flap,c.flat('#bf452d'),closed=False,out=(0,-1,0),line=.12),'coat')
    F.add(R.loft('slit_inner',flap,c.flat('#bf452d'),closed=False,out=(0,1,0),line=0),'coat')
    # 白衬衣和叠襟马甲，底边分成两个角。
    ivory = '#ffebc8'
    vshirt(g, [(239,3),(266,5),(337,11)], [(0,261),(12,255),(26,244),(36,249)], 340,
           c.flat(ivory, R.line('F', g.q([(518,260),(518,337)]), '#b88b64', 1.1, both=True)), half=37, n=21)
    vest = c.flat(VEST, R.line('F',g.q([(526,305),(505,332),(505,500)]),'#60312b',1.7), shade=.23)
    p = vshirt(g, [(260,4),(303,6),(360,6),(467,7),(505,5)],
               [(0,317),(9,307),(17,294),(25,275),(32,268),(50,280),(65,315)], 506, vest, half=65,
               name='vest', n=35, m=21)
    x, d, y = R.art(p.v)
    y += np.interp(abs(x-cx), [0,14,48,65], [-14,3,-7,-13])*smoothstep(475,506,y)
    p.v = R.P(np.stack([x,d,y],1))
    # 衬领后片贴颈，前面两片领角略微翘起。
    a = np.arange(36)*np.pi/18
    rr = [np.stack([cx+w*np.sin(a), 6+(w+2)*np.cos(a), y+9*np.cos(a)],1)
          for w,y in [(21,244),(28,242),(32,245),(34,265),(28,268)]]
    F.add(R.loft('collar', rr, c.flat(ivory), line=.3), 'chest')
    rr = []
    for top, bottom in [((1,47,257),(4,55,264)), ((8,49,255),(14,66,281)),
                        ((18,45,249),(19,66,285)), ((25,34,242),(32,58,264)), ((29,11,238),(34,25,251))]:
        v = np.array(top, float)+[cx,0,0]
        h = np.subtract(bottom,top)
        rr.append([v+k*h+[0,o,0] for k,o in [(0,-3),(0,0),(.52,2),(1,1),(1,-3)]])
    F.add(R.loft('collar_tip',rr,c.flat('#fff1d5',R.band('u',.91,1.01,'#c59062')),cap0=True,cap1=True,line=.48), 'chest', both=True)
    F._bvh = {}
    for i, y in enumerate([342,373,401,426]):
        g.button('vest_button'+str(i), cx+3, y, ('vest',), 6.45, 3.2, '#edaf49','#b66f31','coat')
    for i, y in enumerate([271,290,309]):
        g.button('shirt_button'+str(i), cx, y, ('shirt','collar'), 2.5, 1.4, ivory,'#ceae80','chest')
    # 大贴袋沿衣摆的弧长铺开，避免侧缝处投影被拉长。
    for name, top, bot, a0, a1, lift in [('bag',526,609,23,92,4),('bag_flap',522,544,21,94,8)]:
        grid = []
        for t, o in [(0,-6),(0,0),(.06,.9),(.28,1),(.56,1),(.8,1),(.96,.8),(1,0),(1,-6)]:
            line = []
            for u in np.linspace(0,1,13):
                y = top+(bot-top)*t-9*u
                y += 3*(1-2*t)*abs(2*u-1)**8
                point, normal = tails.along(y,a0+(a1-a0)*u)
                gap = lift+o+np.sin(np.pi*u)*1.4-7*abs(2*u-1)**12
                line.append(point+normal*gap)
            grid.append(line)
        def stitch(ctx,cur):
            u,v = ctx.uv.T
            edge = np.minimum(v-.04,.96-v)
            return np.where((edge<.035)[:,None],rgb('#183c34'),cur)
        mat = c.flat('#296253' if name=='bag' else '#306c5e',stitch,shade=.23)
        F.add(R.loft(name,grid,mat,closed=False,out=(1,1,0),line=.4,dense=1.4),'coat',both=True)
    brooch(g)
    g.top([(407,62,54,42,2.2),(440,63,56,53,2.3),(455,68,57,55,2.3),(484,79,61,65,2.3)])
    T.girdle('belt', c.flat(BROWN, R.band('y',0,443,'#45281c'),R.band('y',464,999,'#45281c')),
             lambda x,d: 453+d*.018, 12.7,t=5.6,n=52,mode='coat')
    # 后腰带服帖地压在外套上，前腰带从门襟里穿过。
    p = c.P.parts[-1]
    x, d, y = R.art(np.asarray(p.v))
    u = smoothstep(0,-36,d)
    # 以后腰外套截面作基准，沿法线贴合，厚度只留一道皮革边。
    u = smoothstep(4,-25,d)
    rad = np.interp(y,[430,454,490],[71,79,97])
    dep = np.interp(y,[430,454,490],[51,57,69])
    r = (abs((x-cx)/rad)**2.3+abs(d/dep)**2.3)**(1/2.3)
    if len(x)==6*53:
        offset = np.repeat([-1.8,1.8,2.9,2.9,1.8,-1.8],53)
    else:
        offset = 1.9
    m = 1+u*((1+offset/dep)/np.maximum(r,.1)-1)
    p.v = R.P(np.stack([cx+(x-cx)*m,d*m,y],1))
    o = T.on_girdle(cx+2, 6.2)
    T.frame('buckle', o, (1,0,0), (0,0,-1), 16,14,2.25,'#e8b461','coat',bar=False)
    F.strip('prong',[o+[-17,2,0],o+[-12,3,0],o+[-7,3,0]],3.2,2.6,c.flat(SUN),'coat',n=6,both=False)
    for x in [-28,7,29]:
        T.blob('belt_hole',T.on_girdle(cx+x,5.9),(1.8,1,1.9),c.flat('#321f17'),'coat',n=8)
    a = T.on_girdle(cx+37,6.4)
    F.strip('keeper',[a+[0,0,-13],a+[0,1,0],a+[0,0,13]],6,3,c.flat('#754837'),'coat',n=7,both=False)


def brooch(g):
    # 小鹦鹉的弯喙、眼圈、折翅与金尾各自有厚度。
    c, F, X = g.c, g.F, g.X
    on = ['coat']
    for name, color, outline in [
        ('tail',SUN,[(576,333),(581,334),(584,347),(578,342)]),
        ('body',SCARLET,[(565,330),(564,323),(568,318),(573,319),(576,326),(581,331),(583,342),(575,343),(568,339)]),
        ('cheek','#ffdfa1',[(565,327),(565,322),(568,319),(572,320),(574,325),(569,329)]),
        ('bill',SUN,[(565,322),(566,327),(562,328),(561,332),(559,326),(561,323)]),
        ('wing','#ed7039',[(571,330),(577,330),(581,333),(583,340),(575,337)])]:
        F._bvh = {}
        F.patch('brooch_'+name, g.q(outline), 1.9, tuple(on), c.flat(color),'chest',
                both=False,rnd=1,bev=.55,grid=2,line=.19,dense=3,puff=.55)
        on.append('brooch_'+name)
    F._bvh = {}
    p,_ = g.seat('eye',X(569),323.5,tuple(on),.4)
    g.T.blob('brooch_eye',p,(1.38,1.35,1.48),c.flat('#241716'),'chest',n=8,line=.08)



def sleeves(g):
    c, F, X, R = g.c, g.F, g.X, g.R
    sections = [((588,279),(583,336),-6,19), ((603,284),(578,348),-6,26),
                ((614,296),(578,359),-7,30), ((621,315),(581,372),-7,31),
                ((626,336),(588,389),-7,31), ((636,361),(596,401),-7,30),
                ((644,391),(603,423),-5,29), ((654,400),(605,431),-4,31),
                ((655,410),(609,440),-1,31), ((665,426),(619,454),3,32),
                ((674,447),(630,474),9,31), ((681,467),(638,491),13,29),
                ((687,482),(646,503),15,27)]
    mat = F.pic(PINE, DEEP, parts=('sleeve',), views='FB', tol=.13, no=(SK,SCARLET))
    mat.layers.append(armseam(g, INK, y1=358))
    F.tube('sleeve',g.S(sections),mat,'sleeve',cap0=True,cap1=True,n=26,rows=30)
    # 翻袖口下端可以看到红布的暗面。
    def edge(t, w):
        return ((682+w+.41*t,455+t-.48*w),(631-w+.41*t,481+t+.48*w),10+t*.23,31+w)
    E = [edge(t,w) for t,w in [(2,-4),(0,1),(1,3),(4,4),(28,3),(32,2),(34,0),(33,-4),(26,-14)]]
    F.tube('cuff',g.S(E),c.flat('#c74532',R.band('u',.67,1.1,WINE),R.band('u',.09,.15,'#e65b3c')), 'arm',n=28,cap1=True,line=.37)
    E = [edge(t,w) for t,w in [(24,-19),(30,-17),(51,-18),(60,-19)]]
    F.tube('wrist',g.S(E),c.flat(SK),'arm',n=18,cap0=True,cap1=True,line=.32)
    g.T.hand((X(678),20,515),(X(710),34,613),s=1.14,curl=.05,thin=1,splay=5.6,sk=SK,dark=TAN,nail='#ebac7a')
    c.P.parts[:] = [p for p in c.P.parts if not p.name.startswith('thumb')]
    for p in c.P.parts:
        if not p.name.startswith(('hand','finger')):
            continue
        x,d,y = R.art(np.asarray(p.v))
        s = np.sign(x-g.cx)
        u,v = abs(x-g.cx)-166.5-.33*(y-515),d-20-.14*(y-515)
        a = -1.40*smoothstep(515,546,y)
        x += s*((np.cos(a)-1)*u-np.sin(a)*v)
        if p.name.startswith('finger'):
            x += s*(int(p.name[6])-1.5)*6*smoothstep(563,602,y)
        d += np.sin(a)*u+(np.cos(a)-1)*v
        p.v = R.P(np.stack([x,d,y],1))
        nx,nd,nz = np.asarray(p.n).T
        p.n = np.stack([nx*np.cos(a)+s*nd*np.sin(a),nd*np.cos(a)-s*nx*np.sin(a),nz],1)


    # 张开的拇指从掌根向外，末端略上翘。
    F.finger('thumb', [(X(x),d,y) for x,d,y in [(694,26,532),(705,29,538),(714,30,540),
              (725,31,540),(738,32,535)]], [11,10,8,6.8,5.6], c.flat(SK), flat=.95)


def mantle(g):
    # 从前领根向肩外、后背展开，逐片拱起，羽尖留出前一层的厚度。
    c, F, R, cx = g.c, g.F, g.R, g.cx
    for layer, (w, r, height, color) in enumerate([(107,80,315,SUN),(106,79,309,'#43a793'),(92,73,291,'#205b55')]):
        for j in range(9):
            a = np.deg2rad(27+18.0*j)
            t0 = np.deg2rad(10.7)
            rr = []
            for t,width in [(0,.61),(.41,.9),(.8,1),(.92,.89),(.98,.63),(1,.27)]:
                ring = []
                for h, lift in [(-1,0),(-.71,1.7),(0,2.6),(.71,1.7),(1,0),(.68,-2),(0,-2.6),(-.68,-2)]:
                    b = a+width*t0*h
                    co, sn = np.cos(b), np.sin(b)
                    x = (34+(w-34)*t)*sn+3*(1-t)
                    d = (43+(r-43)*t)*co-5*sn**2
                    y = 263+co*5-layer*6+(height-263-co*5+layer*6)*t
                    y -= (10+2*layer)*sn**2*t+7*np.sin(np.pi*t)+2.7*t*np.sin(j*4+layer*.4)
                    y -= lift+2*h*h*t**3
                    ring.append([cx+x+sn*lift*.6,d+co*lift,y])
                rr.append(ring)
            F.add(R.loft('plume%d_%d'%(layer,j),rr,c.flat(color, R.band('u',.95,1.1,['#c58433','#307766','#163c35'][layer]),shade=.22),cap0=True,cap1=True,
                         line=.34,dense=1.22),'chest',both=True)


def legs(g):
    c, F, T, X, R = g.c, g.F, g.T, g.X, g.R
    pelvis = [(452,62,52,46,2.3),(486,76,55,51,2.35),(520,84,57,57,2.35),
              (542,86,56,59,2.3),(558,86,51,55,2.3)]
    leg = [(575,557,43,1,50),(614,560,41,0,48),(658,564,39,0,47),(697,567,37,-1,45),
           (717,566,37,-2,44),(739,567,35,-6,42),(765,570,38,-9,43),(788,572,42,-11,45),
           (796,572,40,-12,43),(807,573,33,-12,37),(817,573,27,-12,32)]
    m = F.pic(PANT,'#262336',parts=('pelvis','leg'),views='FB',no=(VEST,PINE,SHOE),tol=.13)
    F.pants(m,pelvis,[(y,X(x),w,d,r,r) for y,x,w,d,r in leg],561,n=23,end=5)
    leather = F.pic(SHOE,'#492b24',parts=('boot',),tol=.13,no=(PANT,),views='FB')
    F.boot(leather,c.flat('#4c3025',R.band('y',964,967,'#311e1a')), (X(574),-11,-11), 20,
           [(805,-49),(840,-47),(887,-41),(899,-44),(912,-41),(923,-45),(948,-50),(968,-50)],
           [(29,805),(25,839),(18,888),(21,897),(18,909),(26,921),(36,932),(53,942),
            (72,948),(81,955),(82,968)],
           [(-52,0,0),(-50,12,0),(-42,24,0),(-27,28,0),(3,26,1),(27,29,1),
            (52,33,3),(69,30,3),(81,20,1),(84,0,0)],
           [(-52,961,980),(-17,961,981),(-13,962,974),(1,964,975),
            (19,967,982),(46,971,985),(66,969,984),(84,965,980)], (26,2.2),
           [968,964,958,952,948,945,941,937,934,930,925,919,915,909,903,898,892,886,862,842,824,804], n=32)
    for p in c.P.parts:
        if p.name.startswith('boot') and 'sole' not in p.name:
            x,d,y = R.art(np.asarray(p.v))
            x += (x-g.cx-np.sign(x-g.cx)*62.5)*.31*smoothstep(894,810,y)
            p.v = R.P(np.stack([x,d,y],1))
    a = np.arange(30)*np.pi/15
    rr = [np.stack([X(573)+w*np.sin(a),-11+(w+5)*np.cos(a),y+3*np.cos(a)],1)
          for w,y in [(29,807),(38,801),(40,804),(39,811),(36,814),(31,815)]]
    F.add(R.loft('boot_rim',rr,c.flat('#71472f'),line=.4),'foot',both=True)


def rig(g):
    B = g.c.P.body
    limp(B)
    old = B.weights
    # 肩外几片随袖山，领根跟着胸骨。后衩以上两侧保持同权。
    for p in g.c.P.parts:
        if p.name.startswith('plume'):
            p.wmode = 'plume'
    def weights(v, mode):
        if mode == 'coat':
            # 口袋和衣摆在同一高度用连续的混合区。
            x,d,y = g.R.art(np.asarray(v))
            right = smoothstep(-41,41,x-g.cx)
            thigh = smoothstep(512,622,y)*(.95-.30*smoothstep(5,-80,d))
            W = old(v,'coat')
            mask = y>525
            W[mask] = 0
            W[mask, BONES.index('hips')] = 1-thigh[mask]
            for side,ratio in [('L',right),('R',1-right)]:
                W[mask,BONES.index('thigh'+side)] = (thigh*ratio)[mask]
            return W
        if mode != 'plume':
            return old(v,mode)
        x,d,y = g.R.art(np.asarray(v))
        t = .64*smoothstep(60,108,abs(x-g.cx))*smoothstep(67,17,abs(d))
        return old(v,'chest')*(1-t[:,None])+old(v,'arm')*t[:,None]
    B.weights = weights

# 照教学里的局部印图，按眼线、唇线对齐原画，沿着脸本身的网格弯曲。
# 默认是全身图的笑容。只开启一个表情，置零回到默认。
STATES = ('calm', 'talk', 'laugh', 'surprise', 'sorry')


def expressions(c, face):
    folder = os.path.join(os.path.dirname(__file__), '../../../art/polly')
    sheet = facehd._load(os.path.join(folder, 'faces.png'))
    smile = facehd._load(os.path.join(facehd.DIR, 'polly_h.png'))
    R = c.R
    def paint(i):
        def layer(ctx, cur):
            x, d, y = R.art(ctx.pos)
            x = x-c.cx
            # 只取五官的局部明暗，共用净脸的肤色。鼻翼与额头用同一缓变底色。
            skin = rgb(SK)
            rad = (x/27)**2+((y-215)/15.5)**2
            lip = smoothstep(1.05,.58,rad)*smoothstep(203.3,206.1,y)
            if i in (3,4):
                lip *= smoothstep(206.8,210,y)
            if i < 0:
                col = bil(smile, (325+x*2.78)*2048/650, (427+(y-178)*2.75)*2048/650)[:,:3]
            else:
                u = i*640+[322,320,324,322,321][i]+x*2.91
                v = np.interp(y, [139,178,201,210,228,241], [356,486,568,599,656,698])
                col = bil(sheet,u,v)[:,:3]
            # 唇周和眉尾的底色与原脸统一，不用矩形蒙版的边作为过渡线。
            alpha = lip
            if i >= 2:
                eyes = smoothstep(143,149,y)*smoothstep(196,189,y)*smoothstep(43,39,abs(x))
                # 原画角落包含鬓发，逐渐收窄眉梢以上的取样范围。
                span = np.clip(33+.73*(y-146),30,43)
                eyes *= smoothstep(1,-1,abs(x)-span)
                if i == 2:
                    # 大笑的原画在眉弓上方混入了两段斜线。蒙版贴着眉峰走，保留眉尾。
                    eyes *= smoothstep(150.8,153,y-.54*np.maximum(x-31,0))
                    # 淡掉眉尾下面两点残影，避开睫毛和眼睑。
                    spots = ((abs(x)-37)/2.6)**2+((y-173)/1.7)**2
                    eyes *= smoothstep(.14,1,spots)
                if i == 4:
                    # 抱歉表情的眉心擦掉淡弧，右眉上方只保留原肤色。
                    eyes *= 1-smoothstep(7.6,5.5,abs(x))*smoothstep(164,162,y)
                    eyes *= 1-smoothstep(21,26,x)*smoothstep(159,155,y)
                alpha = np.maximum(alpha, eyes)
            base = cur.copy()
            brow = smoothstep(152,146,y)*smoothstep(48,37,abs(x))
            if i >= 2:
                # 去掉原眉外梢，避免八字眉外侧残留第二条轮廓。
                old_tail = smoothstep(46,41,abs(x))*smoothstep(170,165,y)
                brow = np.maximum(brow,old_tail)
            base += (skin-base)*brow[:,None]
            skinmix = smoothstep(.19,.06,np.linalg.norm(col-skin,axis=1))
            bare = smoothstep(201,206,y-.9*smoothstep(12,0,abs(x)))*smoothstep(234,226,y)*smoothstep(32,21,abs(x))
            base += (skin-base)*bare[:,None]
            col = col+(skin-col)*skinmix[:,None]
            return (base+(col-base)*alpha[:,None]).astype(F32)
        return layer

    from kit.base import Skin
    base = face.skin
    for i, name in enumerate(STATES):
        # 平静、说话只换下半脸。额头和下颌边留在原来的位置。
        ix = np.arange(len(face.v)).reshape(-1,len(facehd.HANG))
        cut = ix[3:28 if i>=2 else 16,2:-2]
        if i<2:
            cut = cut[:,2:-2]
        verts = face.v[cut].reshape(-1,3)
        points = np.stack(R.art(verts),1).reshape(*cut.shape,3)
        p = R.loft('face_'+name, points, Skin(c.SK, *base.layers, paint(i), shade=.25),
                   closed=False, line=0, dense=5.0, out=(0,1,0))
        p.n = np.asarray(face.n)[cut.ravel()].copy()
        p.v[:,1] += 5.5/R.S
        p.ink = np.array([13+i,8,7],F32)/255
        p.clean = True
        c.add(p,'head')
    face.skin.layers.append(paint(-1))


def chin_mesh(grid, edge, cols, steps, sample, width):
    # 原脸的前半圈沿曲线补点。曲线从耳下到下巴中心，最后的切线水平。
    u = np.linspace(0, 1, steps+1)
    t = 1-u
    x = 42.6*t**3+3*37.2*t*t*u+3*14.4*t*u*u
    y = 200.4*t**3+3*223*t*t*u+3*241.5*t*u*u+241.5*u**3
    x[-1] = .025
    # 最下方两侧在中线合拢。深度和纹理按原有剖面插值，嘴和眼的位置不变。
    path = np.stack([x,y],1)
    tangent = np.gradient(path,axis=0)
    inner = path-width*np.stack([tangent[:,1],-tangent[:,0]],1)/np.linalg.norm(tangent,axis=1)[:,None]
    inner[-1,0] = .025
    inner[0] = path[0]
    p = grid.copy()
    p[:,8] *= np.clip((199-p[:,1])/6,0,1)
    out = list(p)
    tris = []
    def join(bottom, top):
        i = j = 0
        while i+1<len(bottom) or j+1<len(top):
            if j+1==len(top) or (i+1<len(bottom) and bottom[i+1][0]+bottom[i][0] <= top[j+1][0]+top[j][0]):
                tris.append([bottom[i][1],bottom[i+1][1],top[j][1]])
                i += 1
            else:
                tris.append([bottom[i][1],top[j+1][1],top[j][1]])
                j += 1
    def at(row,c):
        return np.array([np.interp(row,p[:644,1].reshape(-1,23)[::-1,0],r[::-1]) for r in p[:644].reshape(-1,23,p.shape[1])[:,c].T])
    prev = sorted((k%23,k) for k in edge)
    border = np.array([(c,p[k,1]) for c,k in prev])
    # 在面颊两侧留一道同宽的深棕滚边，衔接颈部前方的下巴。
    line = [[],[]]
    for j in range(steps+1):
        cur = []
        for c in cols:
            wn,yn = inner[j]
            if 2<c<20 and len(edge)<23:
                # 简化网格在眼下的边界不整齐，沿原边界接合，不能挪动映射眼睛的三角形。
                first = np.max(border[abs(border[:,0]-c)<=2,1])
                yn += max(0,first+1.5-inner[0,1])*(1-u[j])**3
                wn = np.interp(yn,inner[:,1],inner[:,0])
            v = at(yn,c)
            ratio = v[0]/at(yn,20)[0]
            v[0] = ratio*wn
            v[1] = yn
            v[8] = 0
            # 轮廓边的法线不参与额外外扩，避免反面描边与前脸相交。
            if c in (0,1,2,20,21,22):
                back = min(c,22-c)
                v[2] = (12+51*u[j]**1.65)-(2-back)*np.interp(yn,[200,210,240],[5,1,.25])
            if c in (2,20):
                side = int(c>11)
                sign = 2*side-1
                for which in (0,1):
                    w = v.copy()
                    if which:
                        w[0],w[1] = sign*x[j],y[j]
                        w[2] -= 1.2
                    w[3:6] = [0,0,1]
                    w[6:8] = sample
                    line[side].append(len(out))
                    out.append(w)
            if c in (0,22):
                v[0] = np.sign(v[0])*wn*.80
            cur.append((c,len(out)))
            out.append(v)
        join(cur,prev)
        prev=cur
    for side,ids in enumerate(line):
        for i in range(0,len(ids)-2,2):
            a,b,c,d=ids[i:i+4]
            pair=[[a,c,b],[c,d,b]]
            tris.extend(pair if side==1 else [q[::-1] for q in pair])
    a,b=line[0][-2:]
    c,d=line[1][-2:]
    tris.extend([[a,b,c],[b,d,c]])
    return np.array(out),np.array(tris,int)


def refine_jaw(path, stats):
    # 展开贴图以后补下颌，保持已经验收的图集、眼睛和上半张脸不变。
    import json
    import struct
    data = path.read_bytes()
    end = 20+struct.unpack_from('<I',data,12)[0]
    doc = json.loads(data[20:end])
    views = doc['bufferViews']
    acc = doc['accessors']
    def read(v):
        pos = end+8+v.get('byteOffset',0)
        return data[pos:pos+v['byteLength']]
    pieces = list(map(read,views))
    fmt = [('f',3),('f',3),('f',2),('B',4),('B',4),('B',4),('H',3)]
    pos,n,uv,bones,weights,col,idx = [np.frombuffer(p,dtype=t).reshape(-1,k)
             for (t,k),p in zip(fmt,pieces)]
    face = stats['parts'][0]
    assert face['name']=='face' and face['tris']==1188
    s = 743.5/pos[:644,1].min()
    art = pos[:644]*s
    art[:,1] = 985-art[:,1]
    grid = np.column_stack([art,n[:644],uv[:644],col[:644,1]]).astype(float)
    cut = 16*23
    # 深棕色取自同一张脸的眉色，所有新边共用一个采样点。
    laugh = sum(p['tris'] for p in stats['parts'][:3])
    first = int(idx[laugh: laugh+stats['parts'][3]['tris']].min())
    a = first+21*19+3
    ink = .36*uv[a]+.64*uv[a+1]
    q,r = chin_mesh(grid,range(cut,cut+23),range(23),30,ink,.93)
    v = q[cut:]
    count = len(v)
    shift = count-644
    t = idx[:1188]
    top = t[(t//23).max(axis=1)>16].astype(int)
    tris = np.vstack([top-cut,r-cut,idx[1188:].astype(int)+shift])
    assert 0<=tris.min() and tris.max()<len(pos)+shift<=65535
    xyz = v[:,:3].copy()
    xyz[:,1] = 985-xyz[:,1]
    xyz = np.vstack([xyz/s,pos[644:]])
    # 收回下半脸印图外缘的空白部分，露出连续的下颌线。
    patch = xyz[count:count+2*195+3*475]
    x,y = abs(patch[:,0])*s,985-patch[:,1]*s
    # 让表情边缘和下颌取样对齐，避免下巴附近留下斜向色差。
    profile = q[644::27]
    width = np.interp(y,profile[:,1],abs(profile[:,0])/.8)
    old = art[20:644:23][::-1]
    factor = np.clip(width/np.interp(y,old[:,1],old[:,0]),.89,1.25)
    ratio = np.clip((y-199)/5,0,1)*np.maximum(np.clip((x-18)/8,0,1),np.clip((y-223)/8,0,1))
    patch[:,0] *= 1+ratio*(factor-1)
    outer = np.clip((y-198)/5,0,1)*np.clip((x/np.interp(y,old[:,1],old[:,0])-.86)/.14,0,1)
    patch[:,0] *= 1-.08*outer
    patch[:,2] -= np.clip((147-y)/12,0,1)*1.5/s
    color = np.repeat(col[:1],count,axis=0)
    color[:,1] = np.rint(v[:,8])
    norms = v[:,3:6]
    norms = norms/np.maximum(np.linalg.norm(norms,axis=1,keepdims=True),1e-8)
    arrays = [xyz,np.vstack([norms,n[644:]]),np.vstack([v[:,6:8],uv[644:]]),
              np.vstack([np.repeat(bones[:1],count,axis=0),bones[644:]]),
              np.vstack([np.repeat(weights[:1],count,axis=0),weights[644:]]),
              np.vstack([color,col[644:]]),tris]
    for i,(array,(dtype,_)) in enumerate(zip(arrays,fmt)):
        pieces[i] = array.astype(dtype).tobytes()
        acc[i]['count'] = array.size if i==6 else len(array)
    buf = bytearray()
    for view,piece in zip(views,pieces):
        buf.extend(bytes(-len(buf)%4))
        view.update(byteOffset=len(buf),byteLength=len(piece))
        buf.extend(piece)
    buf.extend(bytes(-len(buf)%4))
    doc['buffers'][0]['byteLength'] = len(buf)
    raw = json.dumps(doc,separators=(',',':')).encode()
    raw += b' '*(-len(raw)%4)
    path.write_bytes(struct.pack('<4sIIII',b'glTF',2,28+len(raw)+len(buf),len(raw),0x4e4f534a)+raw+
                     struct.pack('<II',len(buf),0x004e4942)+buf)
    extra = len(tris)-len(idx)
    face['tris'] += extra
    stats['tri_by_slot']['face'] += extra
    stats.update(verts=len(xyz),tris=len(tris))


def bind_expressions(path):
    # 工具箱只导出骨骼。给五块印图补标准 glTF 稀疏形态键，不增加骨骼和材质。
    import struct
    import json
    from pathlib import Path
    f = Path(path)
    data = f.read_bytes()
    end = 20+struct.unpack_from('<I', data, 12)[0]
    doc = json.loads(data[20:end])
    buf = bytearray(data[end+8:])
    mesh = doc['meshes'][0]
    p = mesh['primitives'][0]
    if 'targets' in p:
        return
    views = doc['bufferViews']
    acc = doc['accessors']
    color = acc[p['attributes']['COLOR_0']]
    offset = views[color['bufferView']].get('byteOffset',0)+color.get('byteOffset',0)
    rgba = np.frombuffer(buf,dtype=np.uint8,offset=offset,count=color['count']*4).reshape(-1,4).copy()
    def put(a):
        buf.extend(bytes(-len(buf)%4))
        views.append(dict(buffer=0,byteOffset=len(buf),byteLength=a.nbytes))
        buf.extend(a.tobytes())
        return len(views)-1
    p['targets'] = []
    mesh['weights'] = [0.0]*len(STATES)
    mesh.setdefault('extras',{})['targetNames'] = list(STATES)
    for i,name in enumerate(STATES):
        idx = np.flatnonzero((rgba==[13+i,0,8,7]).all(1)).astype('<u2')
        if not len(idx):
            raise ValueError('表情未找到 '+name)
        move = np.zeros((len(idx),3),'<f4')
        move[:,2] = .0081
        sparse = dict(count=len(idx), indices=dict(bufferView=put(idx),componentType=5123),
                      values=dict(bufferView=put(move)))
        p['targets'].append(dict(POSITION=len(acc)))
        acc.append(dict(type='VEC3',componentType=5126,count=color['count'],sparse=sparse,
                        min=[0,0,0],max=[0,0,float(move[0,2])]))
    buf.extend(bytes(-len(buf)%4))
    doc['buffers'][0]['byteLength'] = len(buf)
    raw = json.dumps(doc,separators=(',',':')).encode()
    raw += b' '*(-len(raw)%4)
    f.write_bytes(struct.pack('<4sIIII',b'glTF',2,28+len(raw)+len(buf),len(raw),0x4e4f534a)+raw+
                  struct.pack('<II',len(buf),0x004e4942)+buf)

def export():
    # 单独运行本配方才写形态键，通用入口仍可导出静态站姿和蒙皮。
    import json
    from pathlib import Path
    from kit.pexport import export_person
    folder = Path(__file__).resolve().parents[3]/'art'/'people4'
    stats = export_person(build(), out_dir=str(folder))
    model = folder/'polly.glb'
    refine_jaw(model, stats)
    bind_expressions(model)
    stats.update(bytes=model.stat().st_size, expressions=STATES)
    (folder/'polly.json').write_text(json.dumps(stats,ensure_ascii=False,indent=1),encoding='utf-8')
    print('OK polly', stats['tris'], stats['tex'], stats['seconds'], flush=True)


if __name__ == '__main__':
    export()
