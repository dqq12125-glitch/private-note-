# 星尘虫。头顶到下巴约三成九，每条短足只露出一成半。
from kit import *
from mons._swim44 import X, Y, Z, P, _settle, _key_at_bones, ss
from mons.lampshell import cheeks

VIOLET, BLUE, DARK, INK = '#9864c4', '#cdecfc', '#694592', '#362051'
GOLD = '#ffe36a'


def feelers(m, start, pod=False):
    # 触角根埋在额头顶部，前弯再向外张开，第二阶段换成金色
    x,y,z = start
    path = [start,(x+.004,y-.015,z+.079),(x+.024,y-.032,z+.13),
            (x+.058,y-.065,z+.154),(x+.08,y-.091,z+.166)]
    m.bone('ear.L','head',start,path[-1],both=True)
    skin = Skin(GOLD if pod else '#7954a7',
                gradient('#ffefa5' if pod else '#ae7cdb',axis=Z,lo=z+.115,hi=z+.19))
    bent_horn(m,path,[.019,.021,.027,.038,.024],skin,bone='ear.L',segs=8,samples=10,name='ear.L')


def crawl(m, pod=False):
    # 腹足依次前收，背部的波向后走。茧壳沉重，只能用短步绕圈挪动。
    def pose(cw):
        name = cw.name
        frames = list(range(1,cw.span+2))
        n = {'idle':12,'walk':12,'run':10,'faint':24,'happy':13}.get(name,9)
        keys = sorted({1+round(i*cw.span/n) for i in range(n+1)})
        cw._data = {b:d for b,d in cw._data.items() if b.startswith(('lid.','prop.'))}
        def height(u):
            if name == 'happy':
                return .002+(.092 if pod else .135)*max(0,1-((u-.53)/.29)**2)
            return .0025 if name in ('faint','run') else .001
        for f in frames:
            p = P(cw,f)
            u = (f-1)/cw.span
            t = 2*np.pi*u
            h = np.sin(t/2)**2
            s = np.sin(t)
            tip = turn = nod = reach = front = lift = 0.
            moving = name in ('walk','run')
            if moving:
                k = 1 if name=='walk' else 1.4
                if pod:
                    p('root',(Z,(11 if name=='walk' else 18)*s),loc=(.033*s,.027*(1-np.cos(t)),0))
                    turn = -4*s
                else:
                    p('spine2',(X,4*k*s),loc=(0,.038*k*s,.032*k*(1-np.cos(t))/2))
                    p('tail1',(Z,6*k*np.sin(t-.6)),loc=(0,-.031*k*s,.011*(1+np.sin(t-.8))))
                for i,leg in enumerate(('f','b') if pod else ('f','m','b')):
                    for side,sg in [('l',1),('r',-1)]:
                        a = t+i*(np.pi if pod else 2.1)+ (np.pi if sg<0 else 0)
                        p('leg.'+leg+side,(X,15*k*np.sin(a)),
                          loc=(sg*.014*np.cos(a) if pod else 0,.015*k*np.sin(a),.036*max(0,np.cos(a))*k))
                tip,nod,lift = 2*s,-4*s,.012*np.sin(t)**2
            elif name=='idle':
                nod,turn,lift = 3*np.sin(t*2),(12 if pod else 20)*s,.011*h
                if not pod:
                    p('spine2',(Z,17*s),loc=(-.026*s,0,0))
            elif name=='attack':
                a = np.interp(u,[0,.29,.55,.67,1],[0,-.28,1,.78,0])
                tip,nod,front,reach = 11*a,-9*a,-.204*a,49*a
                if not pod:
                    p('spine2',(X,10*a),loc=(0,-.038*a,.024*a))
            elif name=='cast':
                tip,nod,turn,reach = -9*h,-6*h,10*s,52*h
            elif name=='hit':
                tip,turn,nod,front = -14*h,11*s,12*h,.073*h
            elif name=='faint':
                a = ss((u-.12)/.52)
                p('root',(Y,92*a-5*np.sin(np.pi*ss((u-.64)/.23))),loc=(-.27*a,0,0))
                nod,reach = 14*a,14*a
            elif name=='happy':
                tip,turn,nod,reach = -6*h,12*s,8*s,72*h
            p('body',(X,tip),loc=(0,front,lift))
            p('head',(Z,turn),(X,nod))
            for side,sg in [('L',1),('R',-1)]:
                p('ear.'+side,(Y,sg*(7*s+reach*.13)),(X,-nod*.6))
                p('arm.'+side,(Y,-sg*reach*.61),(X,-reach*.53+sg*8*s))
                if not pod:
                    p('arm.b'+side.lower(),(X,sg*13*s-reach*.4))
            if not moving:
                for b in cw.info.legs:
                    p(b,loc=(0,front,0))
        _settle(cw,keys,height)
        _key_at_bones(cw,keys)
    return clip_tweak(m,pose)


def build():
    m = Mon('starworm',gait='stomp',energy=.62,heaviness=1.6,stride_scale=.65)
    m.bone('body',None,(0,.075,.215),(0,-.115,.328))
    m.bone('spine2','body',(0,-.115,.328),(0,-.275,.47))
    m.bone('head','spine2',(0,-.275,.47),(0,-.342,.838))
    m.bone('tail1','body',(0,.11,.303),(0,.50,.26))
    c = Clay(k=.034)
    segments = [(-.169,.331,.231,.241,.267,'spine2'),(.036,.318,.225,.226,.261,'body'),
                (.281,.301,.213,.228,.251,'tail1'),(.474,.254,.181,.21,.197,'tail1')]
    for i,(y,z,w,d,h,b) in enumerate(segments):
        c.ell((0,y,z),(w,d,h),bone=b,name='ring'+str(i),k=.012,crease=.44)
    c.ell((0,-.266,.411),(.195,.201,.24),bone='spine2',name='bib',k=.061)
    c.ell((0,-.342,.646),(.235,.203,.206),bone='head',name='head')
    c.ell((0,-.399,.566),(.226,.195,.125),bone='head',name='chin')
    # 用相邻两节椭球的等距面画环线，腹部颜色和背上的弧形分界一起走
    def rings(ctx,col):
        x,y,z = ctx.pos.T
        ds = np.array([np.sqrt((x/w)**2+((y-v)/d)**2+((z-h)/r)**2)
                       for v,h,w,d,r,_ in segments])
        v = np.argmin(ds,axis=0)
        a,b = np.partition(ds,1,axis=0)[:2]
        belly = .235+.039*((y-np.array([q[0] for q in segments])[v])/.11)**2
        # 尾节的分界线在接缝处和前一节对齐，过了中间一路往下收，从背后看蓝色只剩底下一弯
        belly = np.where(v==3,np.where(y<.474,.222+.039*((y-.474)/.09)**2,
                                       .222-.104*(np.clip(y-.474,0,.21)/.21)**1.25),belly)
        belt = aa_mask(z-belly,.004)
        # 原画里第二、三节最深，头一节和尾节浅；每节的紫色贴着分界线有一道深影
        tone = np.array([rgb(c) for c in (VIOLET,'#7f57b4','#7a54b0','#9763bd')])[v]
        shade = np.array([rgb(c) for c in ('#8457b1','#6f4aa6','#6c48a2','#8453ab')])[v]
        col = np.where((v==0)[:,None],col,tone)
        col = mix(col,shade,(aa_mask(z-belly-.046,.004)*np.where(v==0,0,1))[:,None])
        col = mix(col,BLUE,belt[:,None])
        d = (b-a)*.215
        line = mix('#533579','#78a7cc',belt[:,None])
        return mix(col,line,aa_mask(d-.005,.004)[:,None]*.87)
    ringids = [c.prim_id('ring'+str(i)) for i in range(4)]
    # 脸罩按「转过多少度、多高」围着头画，侧面的边是一条干净的弧线
    mask = [(0,.40),(46,.427),(70,.495),(76,.572),(60,.615,1),
            (58,.70),(42,.771),(17,.755),(0,.7,1)]
    stars = []
    for y,z,r in [(-.119,.487,.042),(-.103,.405,.017),(.046,.396,.045),
                  (.116,.449,.012),(.24,.366,.027),(.315,.413,.012),(.482,.33,.016)]:
        pt,normal = c.surface((0,y,z),X)
        stars.append(star(GOLD,pt,dir=normal,size=r,inner=.56,both=True,depth=.056))
    for x,y,r in [(.115,.04,.072),(.107,.312,.056)]:
        pt,normal = c.surface((x,y,0),Z)
        stars.append(star(GOLD,pt,dir=normal,up=(0,-1,0),size=r,inner=.54,both=True,depth=.077))
    # 尾节朝后上方：左边一颗星、右边一个小点
    for x,r,h in [(.066,.038,.6),(-.077,.013,.45)]:
        pt,normal = c.surface((x,.474,.217),(0,1-h,h))
        stars.append(star(GOLD,pt,dir=normal,size=r,inner=.54,both=False,depth=.05))
    skin = Skin(VIOLET,gradient('#805ab3',axis=Y,lo=-.154,hi=.38),
                lambda ctx,col: np.where(np.isin(ctx.prim,ringids)[:,None],rings(ctx,col),col),
                patch(BLUE,c=(0,-.33,.317),r=(.174,.35,.244)),
                cheeks(mask,-.36,1.15,.23,[c.prim_id('head'),c.prim_id('chin')],color=BLUE),
                star(GOLD,(0,-.466,.369),size=.067,inner=.57,edge_col='#b87c36',edge_w=.008),*stars)
    body = m.add(c.build('body',skin,tris=2170,face=False,voxel=.009))
    face(m,body,style='bead',at=(0,-.533,.657),size=(.073,.098),gap=.109,tilt=6,
         iris=DARK,pupil=INK,rim=INK,cheek=None,mouth=None,skin_col=BLUE)
    m.add(face_draw(body,(0,-.591,.58),[
        ('line',[(-.059,.005),(-.033,-.013),(0,-.02),(.034,-.012),(.057,.009)],.011,INK),
        ('line',[(-.068,0),(-.056,.011)],.009,INK),('line',[(.05,.014),(.064,.005)],.009,INK)]))
    feelers(m,(.092,-.403,.794))
    for part in m.parts:
        if part.name.startswith('ear.'):
            part.glow = .22          # 触角头往下弯，影子别压得太黑
    skin = Skin(VIOLET,tip('#8850a5',start=.56,soft=.4))
    for b,pts in [('arm.L',[(.155,-.308,.412),(.195,-.391,.355),(.163,-.445,.313)]),
                  ('arm.bl',[(.17,-.23,.289),(.207,-.289,.237),(.192,-.345,.194)])]:
        m.bone(b,'spine2',pts[0],pts[-1],both=True)
        m.add(limb(body,pts,[.047,.047,.029],bone=b,skin=skin,tris=145,name=b),both=True)
    for k,y,x,dy in [('f',-.159,.153,-.05),('m',.054,.152,.012),('b',.309,.143,.065)]:
        b = 'leg.'+k+'l'
        pts = [(x,y,.157),(x+.026,y+dy*.5,.095),(x+.034,y+dy,.041)]
        m.bone(b,None,pts[0],pts[-1],both=True)
        m.add(limb(body,pts,[.044,.052,.041],bone=b,skin=skin,tris=124,name=b),both=True)
    for part in m.parts:
        if part.name.startswith(('leg.','arm.')):
            face_normals_fix(part,.69)
    return tex_dense(crawl(m),{'ear*':.76,'leg*':.62,'arm*':.65})

