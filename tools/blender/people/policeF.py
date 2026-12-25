# 女警察。正面短夹克开襟，腰带在下摆之外，马尾从后脑偏向画面右边。
import os
import math
import numpy as np
from kit.cast import Cast, ell
from kit.base import F32, rgb, smoothstep
from kit import school
from kit.locks import Hair, Bit
from people.scientist import G, clean, derby, vshirt, revers, armseam
from people.police import peakcap
from people.mom import lock
from people.fit_champ import limp

NV, NVD, NVK = '#374661', '#232e46', '#131c2d'
SB, SD, SKIN = '#aecae6', '#819cb9', '#ffd3b1'
TR, GOLD = '#323d57', '#cbb894'


class Officer(Cast):
    """腰包和挂套伸出腰带，背板要封口。"""
    def box(self, name, x, y, d, w, h, t, mat, mode='hips', back=False, sq=5, n=12, line=.45, rnd=3.0, yaw=0.0, both=False):
        """贴着身子的小盒子（腰包、扣子、皮带扣）：中间 (x, y)，从 d 往外 t 那么厚；yaw 朝外侧转几度"""
        s = -1 if back else 1; a = math.radians(yaw); e = ell(0, 0, 0, 1, 1, n, sq)
        def q(k, o): u = e[:, 0] * (w - k); v = e[:, 1] * (h - k); return np.stack([x + u * math.cos(a) + o * math.sin(a), d + s * (o * math.cos(a) - u * math.sin(a)), y - v], 1)
        return self.add(self.R.loft(name, [q(0, 0), q(0, t - rnd * .5), q(rnd, t)], mat, cap1=True, cap0=True, line=line), mode, both=both)



def portrait(g):
    c, F, R, cx = g.c, g.F, g.R, g.cx
    c.face_hd(eyes=((785, 1363), (1283, 1364)), chin=2015, dx=24.5, s_eye=1190, s_chin=1771)
    c.ear_pts = [(a*.9, b*.9) for a, b in [(506, 553), (481, 538), (455, 541), (436, 562),
                 (427, 597), (436, 632), (455, 669), (483, 694), (510, 699), (526, 653), (525, 599)]]
    c.egg(crown=77, hw=55, f=56, b=54, mid=125)
    W = [(92, 53, 53, 53), (112, 57, 57, 56), (131, 58, 59, 58), (144, 57, 58, 59),
         (158, 53, 53, 57), (166, 49, 50, 53), (177, 44, 47, 44), (187, 36, 43, 37),
         (195, 27, 38, 30)]
    H = Hair(c, W, light='#594038', dark='#382523', ink='#211411')
    def uv(v, u, y):
        x, y = H.xy(v, u, y)
        return cx + x, y
    mask = {'F': [(0, 555), (500, 564), (1000, 555)], 'S': [(0, 554), (543, 455), (1000, 469)],
            'B': [(0, 481), (500, 540), (1000, 481)]}
    c.hair_hd((457, 138), fit=False, nape=190,
              sub={v: [[uv(v, *p) for p in pts+[(1100, -100), (-100, -100)]]] for v, pts in mask.items()},
              seeds={v: uv(v, x, y) for v,x,y in [('F', 230, 576), ('S', 335, 518), ('B', 380, 590)]})
    H.light = rgb('#60463e')
    c.head(extra=[H.sideburn([(615, 419), (575, 517), (553, 635), (520, 564), (460, 537),
                              (430, 600), (446, 642), (476, 684), (381, 761), (271, 622), (320, 431)]),
                  R.area('F', [(cx+x,y) for x,y in [(-54,110),(54,110),(50,141),(0,146),(-50,141)]],
                         '#c27a5d', alpha=.37, soft=1)])
    c.ears(cy=166, k=1, fwd=7)
    H.tuck(149, 185, amt=9)
    E = [('v','A',a,y) for a,y in [(0,111),(24,114),(40,122),(51,135),(60,147),(72,150),
         (86,146),(101,151),(110,165),(118,175),(125,181),(145,187),(165,190),(180,190)]]
    H.mass(E + [(k,v,-a,y) for k,v,a,y in E[-2:0:-1]], crown=(0,0), rows=11, low=4)
    # 发圈与两束向后弯的发尾。主束沿弧线收尖，亮纹随发丝走向扭转。
    g.T.blob('tie', (cx+6,-56,152), (16,9,17), c.flat('#241f21'), 'head', n=18)
    def strands(ctx, cur):
        u,v = ctx.uv.T
        a = (v+.055*np.sin(u*6))*math.tau
        l = .45+.14*np.cos(7*a)+.07*np.sin(17*a)+.22*np.exp(-((u-.38)/.1)**2)
        return (rgb('#342323')+(rgb('#815e50')-rgb('#342323'))*l[:,None]).astype(F32)
    hair = c.flat('#563c33', strands)
    P = [(6,-52,150,10,12),(12,-65,154,16,14),(22,-77,167,21,19),(33,-86,187,24,21),
         (39,-88,208,21,20),(36,-91,235,20,17),(32,-97,263,15,15),(28,-100,285,10,11),(21,-94,301,6,7),(15,-89,310,2,3)]
    a = np.linspace(0, math.tau, 22, endpoint=False)
    rr = [np.stack([cx+x+w*np.sin(a), d+r*np.cos(a), y+np.zeros_like(a)],1) for x,d,y,w,r in P]
    F.add(R.loft('pony',rr,hair,cap0=True,cap1=(cx+11,-83,316),line=.48),'head')
    lock(c,'tuft',[(cx+x,d,y) for x,d,y in [(12,-62,154),(40,-80,185),(54,-88,210),
         (49,-103,247),(41,-114,273),(36,-126,285)]],19,14,hair,n=22)
    peakcap(c,F,g.T,D0=1,BW=60,BL=65)
    # 把通用帽徽换成正面的浅金弧边盾，帽檐再向下弯。
    c.P.parts[:] = [p for p in c.P.parts if p.name != 'cap_badge']
    def visor_glint(ctx,cur):
        x,d,y = R.art(ctx.pos)
        u = x-cx+.65*(y-115)
        h = np.exp(-((u+19)/4)**2)*.25 + np.exp(-((u+28)/1.3)**2)*.18
        return (cur+(rgb('#c8c5be')-cur)*h[:,None]).astype(F32)
    for p in c.P.parts:
        if p.name == 'cap_visor':
            p.skin.layers.append(visor_glint)
            x,d,y = R.art(np.asarray(p.v))
            y += 5-3*smoothstep(64,94,d)-2*smoothstep(37,59,np.abs(x-cx))
            p.v = R.P(np.stack([x,d,y],1))
        if p.name == 'cap_crown':
            x,d,y = R.art(p.v)
            y += (6*smoothstep(0,32,np.abs(x-cx))-4*smoothstep(46,60,np.abs(x-cx)))*smoothstep(87,49,y)
            x += np.sign(x-cx)*2.2*smoothstep(55,79,np.abs(x-cx))*smoothstep(64,92,y)
            p.v = R.P(np.stack([x,d,y],1))
        if p.name == 'cap_strap':
            x,d,y = R.art(p.v)
            y -= 2*smoothstep(4,65,d)
            d += .7
            p.v = R.P(np.stack([x,d,y],1))
        if p.name == 'cap_band':
            x,d,y = R.art(p.v)
            y -= smoothstep(106,130,y)*np.interp(d,[-65,0,65],[7,11,14])
            p.v = R.P(np.stack([x,d,y],1))
        if p.name in ('cap_band','cap_crown'):
            p.skin.layers.append(lambda ctx, cur: (cur*[.84,.77,.78]).astype(F32))
    F._bvh = {}
    badge = [(500,157),(521,172),(555,166),(580,193),(569,229),(580,289),
             (565,320),(500,358),(435,320),(420,289),(431,229),(420,193),(445,166),(479,172)]
    mat = Bit(c,{'F': badge},inset=5).skin(GOLD,views='F')
    F.patch('shield', [uv('F',*p) for p in badge], 2.7, ('cap_crown','cap_band'), mat, 'head',
            both=False,rnd=1,bev=.9,grid=2.7,line=.38,dense=2)


def jacket(g):
    c,F,T_,R,X,q = g.c,g.F,g.T,g.R,g.X,g.q
    T = [(224,31,24,41,2),(233,49,32,48,2),(242,70,39,55,2.1),(252,88,45,61,2.1),
         (262,96,50,65,2.1),(278,93,56,67,2.2),(303,88,68,67,2.25),(322,86,75,66,2.3),
         (343,84,73,64,2.3),(370,82,66,60,2.3),(389,84,64,59,2.3),(405,87,66,61,2.3),
         (416,81,64,58,2.35),(435,82,66,61,2.3),(462,85,68,64,2.3)]
    OP = [(224,24),(248,33),(274,36),(305,38),(351,41),(399,41),(437,45),(462,46)]
    tilt = lambda d,y: smoothstep(390,437,y)*np.interp(d,[-62,0,68],[12,0,2])
    mask = g.both([(550,300),(604,300),(604,358),(550,358)]) + g.both([(565,366),(602,366),(602,412),(565,412)])
    mask += [('B',q([(464,218),(562,218),(562,332),(464,332)]))]
    J = F.pic(NV,NVD,parts=('jacket',),no=(SB,SD,SKIN,GOLD),tol=.16,views='FB',mask=mask)
    J.layers += [R.line('B',q([(512,237),(512,401)]),NVK,1), R.line('B',q([(512,273),(557,272),(597,278)]),NVK,1,both=True)]
    F.coat('jacket',T,J,225,418,rows=32,n=68,open=OP,lining=NVK,tilt=tilt,back=(c.flat(NVD),305,4))
    F.hem('band', c.flat('#2e3a52'), [(411,-2),(414,1),(418,2),(431,2),(436,1),(437,-2)],44)
    # 衬衫在短夹克下方露出一整圈，内外两件分别收腰。
    c.neck(r=21,to=288,chest=42,up=42)
    old = c.T
    F.coat('tuck',[(404,72,47,50,2.2),(430,78,53,56,2.2),(445,80,55,58,2.3),(462,80,55,58,2.3)],
           c.flat('#34425d',R.band('d',21,82,SD,soft=6)),405,460,rows=9,n=42,mode='coat')
    c.T = old
    SM = F.pic(SB,SD,'#c3d6e8',parts=('shirt',),tol=.14,views='F',no=(NV,SKIN),
               mask=[('F',q([(501,256),(522,256),(522,455),(501,455)]))])
    vshirt(g,[(231,5),(254,7),(295,9),(335,10),(410,10),(460,9)],
           [(0,270),(8,249),(16,238),(27,232),(54,232)],461,SM,half=54)
    F._bvh = {}
    F.patch('placket',q([(505,276),(512,269),(518,254),(518,456),(505,456)]),1.3,('shirt',),
            c.flat(SB,R.line('F',q([(517,269),(517,454)]),'#60758f',1)), 'coat',both=False,grid=7)
    for i,y in enumerate((284,321,359,398,434)):
        F._bvh = {}
        g.button('stud%d'%i,X(511.5),y,('placket',),r=3,t=1.6,col='#d2e0eb',dark='#647a97',mode='coat')
    school.collar(T_, [[(533, 37, 257), (528, 37.5, 251), (527, 38, 245.5), (531, 41, 246.5), (539, 45, 259), (545, 47, 272), (539, 42, 263)],
                       [(535, 29, 257), (533.5, 29, 242), (535.5, 29, 233), (539.5, 31, 233.5), (547, 35, 247), (551.5, 35.5, 260), (543, 33, 255)],
                       [(541, 13, 249), (539.5, 12, 232), (541, 11, 222), (544, 11, 221.5), (549, 11, 234), (551.5, 11, 244), (546, 12, 246)],
                       [(539.5, -13, 245), (538, -15, 223), (539.5, -17, 209), (543, -19, 208.5), (547, -22, 219), (548.5, -23, 228), (544, -18, 239)],
                       [(527.5, -28, 241), (526.5, -30, 226), (528, -32.5, 213), (531, -35, 212.5), (534.5, -37.5, 218), (535.5, -39, 226), (531, -34, 234)],
                       [(511.5, -32, 239), (511.5, -34, 224), (511.5, -36, 212), (511.5, -38.5, 211.5), (511.5, -40.5, 217), (511.5, -41.5, 224), (511.5, -37, 232)]], SB, SD, 511.5, name='shirt_collar')
    # ---------- 夹克的领子、驳头 ----------
    revers(g, [[(553, 37.5, 270), (553, 39, 266.5), (555, 41.5, 265.2), (558, 42, 269), (581, 33, 277)],
               [(551, 28, 258), (550.5, 28.5, 248), (552.5, 30, 245.5), (563, 29, 248), (576, 22, 251)],
               [(548, 8, 244), (547, 7.5, 230), (549, 6.5, 223.5), (559, 3, 228.5), (568, -1.5, 235)],
               [(540, -21, 236), (539.5, -24, 213), (542, -27.5, 202), (551.5, -36, 213), (560, -44, 232)],
               [(527, -33, 232), (528, -37, 208), (530.5, -41.5, 196), (537.5, -48, 213), (543, -49, 232)],
               [(511.5, -36, 230), (511.5, -40, 206), (511.5, -44, 193), (511.5, -49.5, 211), (511.5, -50, 232)]], NV, NVD, ink=NVK)

    F._bvh = {}
    F.patch('lapel',q([(552,262),(562,267),(576,275),(557,272),(549,293)]),2.5,('jacket',),
            c.flat('#394760'),'coat',grid=4,line=.48)
    for name,poly,mat,on in [
        ('pocket',[(558,313),(586,313),(589,353),(563,354),(559,350)],NV,('jacket',)),
        ('lid',[(557,310),(586,310),(590,325),(577,331),(558,325)],'#42516a',('pocket','jacket')),
        ('welt',[(572,375),(576,369),(592,395),(589,401)],NV,('jacket',)),
        ('inside',[(534,312),(551,312),(551,365),(538,363),(535,359)],SB,('shirt',)),
        ('fold',[(533,310),(551,310),(551,330),(534,326)],SB,('inside','shirt'))]:
        F._bvh = {}
        F.patch(name,q(poly),1.6,on,c.flat(mat,R.line('F',q(poly+[poly[0]]),NVK,.94,alpha=.75,
                smooth=False,both=True)), 'coat',rnd=1.3,bev=.7,grid=5,line=.38)
    F._bvh = {}
    g.button('snap',X(577),322,('lid',),r=3.1,t=1.8,col='#bbbabb',dark='#686873',both=True,mode='coat')
    F.patch('pin', q([(540,287),(553,283),(552,307),(545,308),(540,302)]),2,('shirt',),
            c.flat(GOLD),'coat',both=False,grid=3,line=.35)
    P = [g.seat('zip',X(x),y,('jacket','band'),1.6) for x,y in
         [(550,280),(551,299),(553,321),(554,350),(555,383),(555,403),(558,417),(559,434)]]
    F.strip('zip',[p for p,n in P],2.8,1.9,c.flat('#b0aba2'),'coat',n=32,line=.29)
    F.strip('zip_pull',[P[-1][0]+np.array([dx,3,dy]) for dx,dy in [(0,0),(-1,-4),(-2,-10)]],
            4.5,2.4,c.flat('#c6bdae'),'coat',n=7,both=False,line=.35)


def sleeves(g):
    F,R,T,X,c = g.F,g.R,g.T,g.X,g.c
    st = [((594,251),(589,305),-9,20),((607,262),(591,330),-11,29),
          ((616,274),(594,349),-12,33),((627,306),(597,365),-13,34),
          ((641,345),(606,391),-12,33),((651,373),(615,408),-9,32),
          ((658,381),(618,421),-7,32),((660,393),(627,438),-5,31),
          ((668,406),(639,461),0,32),((680,435),(650,483),8,31),
          ((695,461),(662,492),14,29),((695,475),(667,496),16,26),
          ((690,479),(670,491),16,19)]
    sv = F.pic(NV,NVD,parts=('sleeve',),tol=.16,views='FB',no=(SKIN,GOLD),
               mask=g.both([(603,280),(650,280),(650,350),(603,350)]))
    sv.layers.append(armseam(g,NVK,y1=340))
    F.tube('sleeve',g.S(st),sv,'sleeve',n=32,rows=36,cap0=True,cap1=True)
    F.tube('cuff',g.S([((691,475),(665,488),16,22),((695,477),(662,490),16,25),
           ((702,498),(670,512),20,25),((702,500),(671,513),21,24),
           ((697,499),(675,509),21,18)]),c.flat(NV),'arm',n=26,cap1=True)
    F._bvh = {}
    for i,y in enumerate((489,496)):
        p,n = g.seat('cuff',X(685+(y-489)*.4),y,('cuff',),.8,ang=0)
        T.blob('cuff_stud%d'%i,p,(2.2,1.4,2.2),c.flat('#535c71'),'arm',both=True,n=10)
    T.hand((X(685),20,504),(X(724),31,582),s=.86,thin=1,curl=.17,splay=1.25,sk=SKIN,dark='#d89576')
    # 绕腕指轴缓缓转开手掌，拇指朝内，正面能看清指缝。
    for p in c.P.parts:
        if p.name.startswith(('hand','finger','thumb')):
            x,d,y = R.art(p.v)
            sign = np.sign(x-g.cx)
            u = np.abs(x-g.cx)-173.5-(y-504)*.5
            v = d-20-(y-504)*.14
            a = .73*smoothstep(504,504+42,y)
            sn,cs = np.sin(a),np.cos(a)
            x += sign*((cs-1)*u-sn*v)
            d += sn*u+(cs-1)*v
            p.v = R.P(np.stack([x,d,y],1))
            nx,nd,nz = p.n.T
            p.n = np.stack([cs*nx+sign*sn*nd,cs*nd-sign*sn*nx,nz],1).astype(F32)
    F._bvh = {}
    ep = [g.above(('jacket','sleeve'),X(x),0,1.5) for x in (605,598,590,582,575,570,566)]
    F.strip('epaulette',[p for p,n in ep],[14,14,14,14,13,11,6],3,
            c.flat(NV,R.band('u',.08,.19,GOLD,soft=.3)),'sleeve',out=[tuple(n) for p,n in ep],n=20,sec=8)
    F._bvh = {}
    p,n = g.above(('epaulette',),X(574),0,1.3)
    T.blob('stud_ep',p,(4,4,2),c.flat(GOLD),'sleeve',both=True,n=12)
    shield = [(-33,292),(-12,286),(9,292),(7,315),(-12,333),(-31,316)]
    F.patch('badge', [(g.cx-d,y) for d,y in shield],1.8,('sleeve',),
            c.flat(GOLD,R.area('S',[(g.cx-12+(d+12)*.82,308+(y-308)*.82) for d,y in shield],'#535c71'),
                   R.area('S',[(g.cx-12+8*math.cos(a),310+9*math.sin(a)) for a in np.arange(0,6.28,.4)],GOLD)),
            'sleeve',ang=90,rnd=1.3,grid=4,line=.4)


def uniform(g):
    c,F,T,R,X = g.c,g.F,g.T,g.R,g.X
    m = F.pic(TR,'#20273b',parts=('pelvis','leg'),views='FB',tol=.14,no=(SKIN,'#211f20'),edge=2)
    m.layers.append(R.line('F',g.q([(568,523),(569,603),(560,708),(562,837),(561,920)]),NVK,.86,both=True))
    pl = [(450,78,59,60,2.3),(465,80,61,61,2.3),(492,86,62,65,2.35),
          (517,92,63,69,2.35),(539,94,62,67,2.3),(553,94,58,64,2.3)]
    lr = [(571,560,45,0,56),(607,560,43,0,52),(650,559,40,1,47),(689,557,35,0,43),
          (707,557,33,-2,42),(724,557,34,-4,42),(744,557,31,-8,40),(777,558,32,-14,40),
          (806,558,31,-17,39),(854,557,27,-18,36),(871,557,27,-18,36),(892,556,30,-16,39),
          (906,556,28,-16,39),(918,556,27,-16,40)]
    F.pants(m,pl,[(y,X(x),w,d,r,r) for y,x,w,d,r in lr],559,end=4,sag=(870,6))
    derby(g,(X(556),-16),22,-53,81,col='#38373a',dark='#222225',hi='#736f6a',sole='#242428')
    # 鞋跟与前掌着地点等高，远看减面也能保留地平线。
    for p in c.P.parts:
        if p.name.startswith('boot_sole'):
            x,d,y = R.art(p.v)
            y = np.minimum(y+3*smoothstep(974,978,y),980.5)
            p.v = R.P(np.stack([x,d,y],1))
    g.top(pl)
    T.girdle('belt',c.flat('#302e30',R.band('y',0,453,NVK),R.band('y',476,999,NVK)),
             lambda x,d: 464+d*.03,13.5,t=4,n=64)
    T.frame('buckle',(g.cx,68,466),(1,0,0),(0,0,-1),15,13,2,'#b2ada5','hips',bar=False)
    for y in (462,470):
        F.strip('pin_belt',[(X(x),70,y) for x in (496,500,505)],2,2,c.flat('#b2ada5'),'hips',both=False,n=5)
    for s in (-1,1):
        c.box('loop',g.cx+39*s,465,55,4,15,6,c.flat(TR),yaw=21*s,rnd=1)
        c.pouch(g.cx+57*s,470,39,18,26,19,'#282628',flap='#383537',yaw=s*36,knob='#9a9691')
        c.pouch(g.cx+50*s,468,-45,16,23,17,'#252425',flap='#373434',yaw=s*30,back=True,knob='#98928a')
        c.pouch(g.cx+78*s,466 if s==1 else 483,1,18,28 if s==1 else 45,21,
                '#262425',flap='#312e2f',yaw=s*80,knob='#57504d')
    c.box('radio',g.cx+81,450,-12,9,16,16,c.flat('#272628'),yaw=91)
    c.box('aerial',g.cx+91,418,-15,2.7,27,5.4,c.flat('#202023'),yaw=90,sq=2,rnd=1)


def build():
    c = Officer('policeF',tex=int(os.environ.get('ECHO_TEX',2048)),side=506)
    c.skin(SKIN,'#df9f81')
    c.body(chin=220,eye=156,hw=46,hd=1,sh=(598,-10,276),el=(638,-8,396),wr=(685,20,504),
           tip=(724,31,582),hip=(559,551),knee=(557,-4,723),ankle=(556,-16,913),
           waist=458,crotch=559,nb=233,rarm=25,rleg=41)
    g = G(c)
    portrait(g)
    jacket(g)
    sleeves(g)
    uniform(g)
    limp(c.P.body)
    clean(c,'jacket','sleeve','cap_','collar','shirt','band','placket','leg','pelvis','boot','neck','epaulette','inside','fold','lid','pocket','zip','pin','badge')
    return g.done()
