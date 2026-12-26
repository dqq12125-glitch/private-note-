# 辣椒爆：六瓣果肩各自鼓起，中间陷下去一个坑，绿萼和叶柄从坑里长出来；脚是红色的粗根，只有趾尖一点绿，边上带几根细须。
from kit import *
from kit.paint import _sd_poly2d
from mons._mon34 import thin_decals
from kit.parts import _sweep_rings, _tube_mesh, _wrap_part
from mons._ride43 import drop_slivers
from mons.snowpaw import bead

RED, SHADE, MILK, INK = '#e44434','#ab2424','#ffdfbc','#4e191b'
GREEN, STEM, DARK = '#7cb643','#48893b','#20472b'
MASK=[(0,.118),(.092,.142),(.150,.215),(.176,.330),(.188,.372,1),(.213,.405),(.212,.450),
      (.182,.484,1),(.176,.540),(.142,.592),(.090,.606),(.042,.590),(0,.548)]


def leaves(m,body):
    # 叶柄从果肩中间的坑里起来，根上粗、往上细，托着一片大叶子。
    stem=[(0,-.010,.565),(-.006,-.014,.660),(.002,-.018,.735),(.030,-.014,.800),(.062,-.006,.838)]
    m.bone('ear.L','head',stem[1],(.200,.030,.930))
    m.add(_wrap_part('stem',*_tube_mesh(stem,[.062,.037,.0265,.0225,.017],segs=9,samples=10),
          Skin(STEM,tip(GREEN,start=.30,soft=.40)),bones=['head','ear.L']))
    # 绿萼从叶柄根上摊开，五个小尖顺着果肩的弧搭下去：前低后高，不悬空，前面看不到它的底。
    n=25
    a=np.arange(n)*2*np.pi/n
    k=np.abs(np.cos(2.5*a))
    clay=body._clay
    def top(x,y):
        z=np.full(len(x),.80)
        for _ in range(60):
            z=z-np.clip(clay.eval(np.stack([x,y,z],1)),0,.02)
        return np.maximum(z,.655+.26*(y+.012)-.006)
    rings=[]
    for t,up in [(0.,.052),(.34,.018),(.72,.010),(1.,.002),(.94,-.012)]:
        rad=.014+.020*min(t/.34,1)+t*(.030+.058*k**1.5)          # 最里一圈藏在叶柄里，不露边
        x,y=rad*np.sin(a),-.012-rad*np.cos(a)
        rings.append(np.stack([x,y,top(x,y)+up],1))
    rings.append(np.stack([.022*np.sin(a),-.012-.022*np.cos(a),.600+0*a],1))          # 底收进果肉里，不会从上面戳出来
    V,F,UV=_sweep_rings(np.array(rings),closed_u=True)
    c=np.array([0,-.012])
    def vein(ctx,col):
        q=ctx.pos[:,:2]-c
        r=np.hypot(*q.T)
        th=np.arctan2(q[:,0],-q[:,1])
        return mix(col,'#6fae46',(np.clip(np.cos(5*th)*.9,0,1)*np.clip((.115-r)/.06,0,1)*.55)[:,None])
    p=_wrap_part('calyx',V,F,UV,Skin(STEM,vein),bone='head')
    p.line=.55*np.clip((np.hypot(p.v[:,0],p.v[:,1]+.012)-.055)/.03,0,1)          # 描边只留在外沿，贴着叶柄的地方不描
    m.add(p)
    f=Puff([(-.012,-.020),(-.078,.030),(-.106,.104),(-.093,.198),(-.034,.284),
            (.004,.386,1),(.068,.302),(.110,.212),(.127,.110),(.080,.024)],
           at=(.034,-.012,.812),dir=(.94,.20,.40),face=(.18,-1,.10),
           thick=.052,rim=.009,cup=.075,bend=-14)
    layers=[f.edge('#4c8a37',.019),f.half_tint('#5f9f3a',[(0,-.03),(.018,.10),(.016,.25),(.004,.39)],alpha=.55),
            f.line(DARK,[(0,-.02),(.016,.067),(.02,.150),(.014,.262),(0,.350)],.008)]
    for pts in [[(.013,.064),(-.014,.102),(-.062,.146)],[(.016,.126),(.064,.144),(.096,.180)],
                [(.02,.172),(-.016,.206),(-.044,.250)],[(.017,.224),(.038,.252),(.054,.274)]]:
        layers.append(f.line('#305e2d',pts,.0055))
    m.add(f.part('leaf',Skin(GREEN,*layers),bone='ear.L',tris=250))


def build():
    m=Mon('pepperpop',gait='biped',energy=1.04,plant=False,habit='look',ear_soft=.77,
          arms_wide=True,attack_style='lunge')
    m.bone('body',None,(0,0,.162),(0,0,.329))
    m.bone('head','body',(0,0,.329),(0,0,.640))
    m.bone('arm.L','body',(.222,-.045,.385),(.285,-.068,.225),both=True)
    m.bone('leg.L',None,(.142,0,.213),(.163,0,0),both=True)
    c=Clay(k=.036)
    c.bean([(.128,0,0),(.27,.196,.182),(.38,.226,.206),(.48,.214,.194),
            (.560,0,0)],bones=['body','head'],name='core')
    # 六瓣：正面一瓣最矮，两侧高一点，后面三瓣最高，瓣与瓣之间是真的沟。
    for i in range(4):
        a=i*np.pi/3
        v=np.array([np.sin(a),-np.cos(a),0])
        top=[.520,.545,.588,.580][i]
        low=.112 if i>1 else .085
        c.tube([v*low+(0,0,.268),v*.132+(0,0,.410),v*.150+(0,0,top)],
               r=[.132 if i>1 else .122,.152,.118],bones=['body','head'],k=.012,crease=.45,
               both=i in (1,2),name=f'lobe{i}'+('.L' if i in (1,2) else ''))
    c.ell((0,-.126,.400),(.242,.172,.222),bone='head',k=.041,name='face')
    # 大腿前后厚，脚往前伸。
    c.tube([(.132,.004,.205),(.143,-.008,.125),(.156,-.026,.060)],r=[.082,.069,.060],
               both=True,bone='leg.L',name='leg.L',k=.032)
    c.ell((.138,-.006,.165),(.070,.100,.080),both=True,bone='leg.L',name='thigh.L',k=.03)
    c.ell((.160,-.050,.046),(.076,.106,.040),both=True,bone='leg.L',name='foot.L')
    PM=smooth_poly(MASK,sym=True).astype(np.float32)
    PINK=smooth_poly([(0,.02),(.30,.02),(.30,.40,1),(.172,.345,1),(.140,.262),(.080,.212),(0,.196)],sym=True).astype(np.float32)
    def grooves(ctx,col):
        x,y,z=ctx.pos.T
        a=np.arctan2(x,-y)
        v=np.clip((z-.36)/.26,0,1)
        d=np.maximum(.36-z,abs(np.cos(3*a))-.150*v)
        col=mix(col,'#9f2821',aa_mask(d,.024)[:,None])
        # 果肩上的反光：正面两瓣、背后左上两瓣各一长一短。
        for a0,h,r,e in [(-.27,.596,.021,1.5),(-.98,.586,.025,1.6),(-1.14,.540,.010,1.),
                         (2.86,.520,.040,.55),(2.92,.445,.014,.8),(2.26,.572,.030,.75),(2.32,.505,.011,1.)]:
            t=z-h
            d=np.hypot((.21*(a-a0)-(.46 if e>1.2 else -.25)*t)/e,t)-r
            col=mix(col,'#ff9076',aa_mask(d,.004)[:,None])
        return col
    def bib(ctx,col):
        # 浅色脸和它下沿那一弯粉红，两块用同一条外边，不会露出缝。
        x,y,z=ctx.pos.T
        q=x.astype(np.float32),z.astype(np.float32)
        d=_sd_poly2d(*q,PM)
        on=np.clip((-.045-y)/.04,0,1)*np.clip((.35-ctx.nrm[:,1])/.2,0,1)
        col=mix(col,'#7a1f1c',(aa_mask(d-.0066,.0022)*on)[:,None])
        col=mix(col,MILK,(aa_mask(d,.0022)*on)[:,None])
        p=np.maximum(d,_sd_poly2d(*q,PINK))
        return mix(col,'#ff9d8b',(aa_mask(p,.0045)*on)[:,None])
    skin=Skin(RED,grooves,gradient(SHADE,axis=(0,0,-1),lo=-.44,hi=-.09,alpha=.50),bib,
              patch('#f0907f',shape='front',c=(0,-.13,0),depth=.01,
                    poly=smooth_poly([(0,.257),(.041,.282,1),(0,.273)],sym=True)))
    body=m.add(c.build('body',skin,tris=2050,face=False))
    # 让嘴角和下颌随头转动，避免贴片陷进皮肤。
    w=np.clip((body.v[:,2]-.211)/.081,0,1)
    for bone,weights in body.w.items():
        body.w[bone]=weights*(1-w)+(w if bone=='head' else 0)
    # 脸朝下的那一段自己亮一点，不然天光把奶白照成灰紫。
    def warm(v):
        x,y,z=abs(v[:,0]),v[:,1],v[:,2]
        a=np.clip((.42-z)/.20,0,1)*np.clip((-.13-y)/.05,0,1)*np.clip((.21-x)/.05,0,1)*.70
        return np.maximum(a,np.clip((.235-z)/.06,0,1)*np.clip((-.07-y)/.06,0,1)*np.clip((.165-x)/.04,0,1)*.85)
    body.glow=warm(body.v)
    face(m,body,at=(0,-.27,.482),size=(.049,.072),gap=.108,style='bead',pupil=INK,
         iris=INK,rim=INK,mouth=None,cheek=None,skin_col=MILK)
    bead(m,'#451518',hl=(.02,.34,.28,.24))
    m.add(face_draw(body,(0,-.302,.396),[
        ('fill',[(-.099,.014),(-.044,.004),(0,.001),(.058,.004),(.099,.014),
                 (.076,-.049),(.042,-.081),(0,-.093),(-.057,-.073)],INK),
        ('fill',[(-.087,.003),(0,-.007),(.083,.003),(.047,-.063),(0,-.079),(-.05,-.056)],'#802c2a'),
        ('fill',[(-.047,-.067),(-.015,-.047),(.026,-.044),(.059,-.058),(.028,-.077),(-.012,-.084)],'#f38276'),
        ('line',[(-.11,.002),(-.1,.016),(-.089,.022)],.007,INK),
        ('line',[(.11,.002),(.1,.016),(.089,.022)],.007,INK)],n=10,offset=.0045))
    arm=_tube_mesh([(.205,-.040,.392),(.252,-.062,.325),(.290,-.074,.232)],
                   [.048,.055,.041],segs=10,samples=7,round_cap=.86)
    m.add(_wrap_part('arm.L',*arm,Skin(RED),bone='arm.L'),both=True)
    # 脚趾是红色的粗根，头是钝的，只有最前面一小截绿指甲；旁边几根细须。
    o=np.array([.160,-.050,0])
    for i,(dx,dy) in enumerate([(-.080,-.112),(.018,-.150),(.106,-.108)]):
        e=np.array([dx,dy,0])
        path=[o+.18*e+(0,0,.050),o+.62*e+(0,0,.043),o+.88*e+(0,0,.030),o+e*1.04+(0,0,.0155)]
        mesh=_tube_mesh(path,[.038,.032,.0225,.011],segs=8,samples=7,round_cap=.65)
        m.add(strip_decal(_wrap_part(f'root{i}.L',*mesh,Skin(RED,tip('#2e6a34',start=.735,soft=.006),tip(STEM,start=.765,soft=.01)),
              bone='leg.L'),bins=24),both=True)
    for i,(p,q,e) in enumerate([((.226,-.078,.030),(.272,-.100,.030),(.296,-.092,.010)),
                                ((.214,-.004,.030),(.262,.022,.026),(.290,.014,.008)),
                                ((.216,-.142,.026),(.236,-.186,.022),(.258,-.194,.007))]):
        mesh=_tube_mesh([p,q,e],[.0085,.0065,.0045],segs=5,samples=4,round_cap=0)
        m.add(strip_decal(_wrap_part(f'hair{i}.L',*mesh,Skin('#c23a2c'),bone='leg.L',line=.5),bins=5),both=True)
    thin_decals(m)
    for p in m.parts:
        if p.name.startswith('mouth'):
            p.glow=warm(p.v)                      # 嘴片底色跟脸一样亮，边上才看不出方框
    leaves(m,body)
    for p in m.parts:
        drop_slivers(p,.00004)
    # 落脚键之间留少量余量，避免脚尖划过地面。
    def contact(cw):
        if cw.name=='faint':
            # 倒下时上胳膊张开一点，别压进身子里。
            for f in range(1,cw.span+2):
                k=np.interp((f-1)/cw.span,[0,.35,.62,1],[0,.4,1,1])
                add_turn(cw,'arm.L',f,(0,1,0),-16*k)
                add_turn(cw,'arm.R',f,(0,1,0),38*k)
            return
        from kit.motion import _plant
        _plant(cw)
        h={'attack':.006,'happy':.0024,'walk':.0038,'run':.0031}.get(cw.name,.00035)
        for f in range(1,cw.span+2):
            a=1 if cw.name in ('walk','run') else min(f-1,cw.span+1-f,1)
            rec=cw._slot('root',f)
            rec['l']=tuple(np.array(rec['l'])+cw.info.local_vec('root',(0,0,h*a)))
        cw._exact_bones.update(['root','leg.L','leg.R'])
    clip_tweak(m,contact)
    return tex_dense(m,{'calyx':.65,'leaf':1.17,'arm*':.64,'hair*':.4,'root*':1.1})
