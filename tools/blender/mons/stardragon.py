# 星辰龙，金色翼膜两面都有深蓝指骨，紫金胸星与肩晶同色
from kit import *
from kit.anim import _ClipWriter
from kit.parts import _tube_mesh, _wrap_part
from mons.scalehorn import plates, drake_face, GOLD, INK, LIGHT

VIOLET, INDIGO, PLUM = '#7071c5', '#424789', '#985aa7'
TAIL = [(0,.209,.355,.129),(-.05,.379,.315,.101),(-.169,.542,.228,.078),
        (-.29,.608,.201,.057),(-.373,.627,.247,.044),(-.382,.63,.341,.035),(-.322,.622,.412,.023)]
UNDER = [(0,(0,0,-1)),(.36,(-.3,.4,-1)),(.69,(-.6,.48,-.8)),(.84,(-1,.37,0)),(1,(-1,.34,.56))]


def wings(m):
    wrist=(.117,.403)
    tips=[(.633,.017),(.429,.045),(.286,.01),(.108,-.052)]
    w=Puff([(-.039,-.041),(.008,.122),(.054,.207),(.074,.343),(.067,.414,1),
            (.173,.392),(.335,.336),(.482,.237),(.585,.119),(*tips[0],1),
            (.538,.085),(.461,.091),(*tips[1],1),(.385,.077),(.331,.074),
            (*tips[2],1),(.222,.056),(.142,.034),(*tips[3],1),(.015,-.092)],
           at=(.134,-.091,.502),dir=(0,0,1),face=(.64,-.768,0),thick=.047,rim=.01,cup=.045,size=1.115)
    m.bone('wing.L','spine2',w.at(0,0),w.at(.13,.449),both=True)
    m.bone('wing.tipL','wing.L',w.at(.13,.449),w.at(.706,.019))
    m.bone('wing.tipR','wing.R',mirror(w.at(.13,.449)),mirror(w.at(.706,.019)))
    layers=[w.along('#b27140',.25,.84),w.edge(INDIGO,.014)]
    for i,tip in enumerate(tips):
        a,b=tip
        pts=[wrist,((a+.117)*.5-.027,.207+.5*b),tip]
        if i==0:
            pts=[wrist,(.326,.325),(.498,.202),tip]
        if i==3:
            pts=[wrist,(.076,.16),tip]
        pts=np.asarray(pts)*1.115
        layers += [w.line(INK,pts,.019,taper=False),w.line(INDIGO,pts,.012,taper=False)]
    layers += [w.line(INDIGO,[(0,-.015),(.066,.16),(.098,.306),(.13,.449)],.031,taper=False),
               w.line('#9594df',[(.018,.043),(.071,.177),(.109,.408)],.009)]
    part=w.part('wing.L',Skin('#ffd879',*layers,shade=0),bone='wing.L',tris=306)
    x,y,_=w.local(part.v)
    f=smoothstep(.14,.28,x+.028*y)
    part.w={'wing.L':1-f,'wing.tipL':f}
    add_lr(m,part)
    # 翼膜两面共享同一组平面坐标，指骨和金边绕过厚边时也保持连续
    for panel in m.parts[-2:]:
        panel._flat=np.column_stack((x,y))
    hook=_tube_mesh([w.at(.112,.425),w.at(.09,.47),w.at(.051,.50)],
                    [.027,.019,.003],segs=5,samples=3,round_cap=0)
    m.add(strip_decal(_wrap_part('hook.L',*hook,Skin(GOLD),bone='wing.L')),both=True)


def flight(cw):
    # 转平翼面后再展开腕关节，拍动时翼尖晚于肩部转向
    if cw.name not in ('fly','glide'):
        # 地面行走时翼腕随肩胛走，避免每一步都扇翅
        for k in ('L','R'):
            for f in range(1,cw.span+2):
                cw.set(f,'wing.tip'+k,rot=[])
                if cw.name not in ('attack','happy','faint'):
                    cw.set(f,'wing.'+k,rot=[])
    # 披甲的躯干保持体积，跑跳的起伏交给四肢和脊柱
    if cw.name in ('run','walk','happy','hit','cast','attack'):
        for f in range(1,cw.span+2):
            cw.set(f,'body',scale=1.)
            if cw.name in ('hit','cast'):
                cw.set(f,'spine2',rot=[])
    if cw.name != 'happy':
        return
    for name,amp,span in [('fly',29,24),('glide',1.4,32)]:
        a=_ClipWriter(cw.info,name,span,loop=True)
        for f in range(1,span+2):
            p=(f-1)*np.pi*2/span
            def turn(b,*rots):
                a.set(f,b,rot=[(v,np.radians(ang)) for v,ang in rots])
            X,Y,Z=(1,0,0),(0,1,0),(0,0,1)
            a.set(f,'root',loc=(0,0,.32+.029*np.cos(p)))
            turn('tail1',(X,13+6*np.sin(p)))

            for s,k in [(1,'L'),(-1,'R')]:
                turn('wing.'+k,(Z,-s*39.8),(X,90),(Z,s*39),(Y,-s*(7+amp*np.sin(p))))
                turn('wing.tip'+k,((.64*s,-.768,0),s*(47+amp*.22*np.cos(p))),
                     ((.768*s,.64,0),s*amp*.53*np.sin(p-.87)))
                turn('leg.f'+k.lower(),(X,46),(Y,-s*13))
                turn('leg.b'+k.lower(),(X,61),(Y,-s*8))
        a.commit()


def regalia(m):
    horn=_tube_mesh([(.073,-.287,.851),(.126,-.241,.897),(.178,-.198,.938),(.209,-.144,1.012)],
                    [.04,.032,.019,.003],segs=6,samples=5,round_cap=0)
    m.add(_wrap_part('horn.L',*horn,Skin(GOLD,band_layer('#ba7639',(0,0,1),
                     [(.884,.892),(.92,.928)])),bone='head'),both=True)
    m.add(crown_spikes((0,-.31,.877),r=.075,band=.035,spike=.092,n=5,flare=1.24,th=.012))
    m.add(point_gem((0,-.39,.916),(0,-1,.24),.02,r=1.03,sides=4,col=PLUM,lo=INDIGO,
                    hi='#ffb7db',bone='head',name='jewel'))
    # 八角金底和四个凸起的紫晶切面
    for name,col,r,y in [('gold',GOLD,.135,-.463),('star',PLUM,.106,-.483)]:
        rays=[]
        for i in range(8 if name=='gold' else 4):
            a=np.pi*i/(4 if name=='gold' else 2)
            n=np.array([np.sin(a),0,np.cos(a)])
            b=np.array([np.cos(a),0,-np.sin(a)])
            p=np.array([0,y,.368])
            size=r*(.72 if i%2 and name=='gold' else 1)
            rays.append([p+n*size,p+b*r*.37,p-b*r*.37,p+(0,-.029,0),p+(0,.058,0)])
        m.add(flat_part(name,rays,col,hi='#fff1a4' if name=='gold' else '#ffd9ef',
                        lo='#ae603e' if name=='gold' else '#583374',bone='spine2',sharp=14))
    # 最大的晶体放肩胛外侧，脊背中段留空
    gems=[prism_pts(at,v,h,r,sides=4,roll=43,tip=.46,bury=.031)
          for at,v,h,r in [((.163,-.215,.469),(.77,-.06,1),.152,.048),
                           ((.165,-.161,.481),(.81,.29,.7),.105,.035),
                           ((.167,-.074,.47),(.67,.87,1),.237,.071),
                           ((.148,.134,.448),(.55,1,.51),.105,.034)]]
    m.add(flat_part('gems.L',gems,PLUM,hi='#ffda87',lo='#6d4586',light=(.29,-.71,.77),bone='spine2',amt=(1,.84)),both=True)


def build():
    m=Mon('stardragon',gait='quad',habit='look',energy=.83,heaviness=1.24,
          wing_speed=.56,tail_wag=.46,attack_style='lunge')
    quad_rig(m,hip=(0,.184,.339),chest=(0,-.207,.423),
             top=(0,-.32,.859),legs=(.176,-.207,.218,.32))
    t=Path(TAIL)
    bones=t.chain(m,'tail',.07,1.,1,parent='body')
    c=Clay(k=.044)
    c.tube([(0,.219,.331),(0,.04,.346),(0,-.185,.354)],r=[.176,.161,.188],
           bones=['body','spine2'],name='trunk')
    c.ell((0,-.212,.372),(.197,.239,.205),bone='spine2',name='chest')
    c.tube([(0,-.241,.437),(0,-.242,.575),(0,-.27,.72)],r=[.158,.118,.096],
           bones=['spine2','head'],name='neck')
    c.ell((0,-.303,.792),(.142,.139,.115),bone='head',name='head')
    c.ell((.071,-.389,.856),(.054,.042,.022),rot=(0,-27,29),bone='head',both=True,k=.012,name='brow.L')
    c.ell((0,-.441,.76),(.103,.105,.055),bone='head',name='snout')
    c.ell((0,-.406,.722),(.102,.128,.045),bone='head',name='jaw')
    c.ell((.169,-.192,.34),(.094,.124,.138),bone='leg.fl',k=.022,both=True,name='arm.L')
    c.ell((.161,.205,.269),(.098,.125,.143),bone='leg.bl',k=.024,both=True,name='hip.L')
    for bone,y,ky in [('leg.fl',-.231,-.165),('leg.bl',.241,.304)]:
        leg(c,(.176,y,.295),(.18,y,0),knee=(.18,ky,.137),r=(.083,.051),
            paw=(.073,.102,.043),bone=bone)
    chest=[c.prim_id(k) for k in ('neck','chest','trunk')]
    skin=Skin(VIOLET,gradient(INDIGO,axis=(0,0,-1),lo=-.379,hi=-.028),
              patch(LIGHT,shape='front',c=(0,0,0),prim=chest,depth=-.155,
                    poly=smooth_poly([(0,.16),(.13,.225),(.152,.358),(.098,.49),
                                      (.074,.583),(.072,.71),(0,.743)],sym=True)),
              patch(LIGHT,c=(0,.02,.084),r=(.137,.38,.127),prim=chest),
              patch(LIGHT,c=(0,-.425,.701),r=(.124,.145,.045)),
              spots(LIGHT,[(.089,-.407,.739,.036)],stretch=(1,1.4,.9)),
              spots(GOLD,[(.235,-.14,.134,.022),(.226,-.126,.181,.021),
                          (.234,.302,.15,.022)],stretch=(1,1,1.52)),
              strokes('#666489',[[(0,-.368,z),(.045,-.355,z+.018),(.085,-.33,z+.049)]
                                  for z in (.479,.549,.618)],w=.005,prim=chest,depth=.13),shade=.1)
    body=m.add(c.build('body',skin,tris=1344,face=False))
    drake_face(m,body,-.303,.792,True)
    ear=_tube_mesh([(.095,-.299,.798),(.154,-.24,.805),(.211,-.196,.846)],
                   [.038,.03,.004],segs=5,samples=3,round_cap=0)
    m.add(strip_decal(_wrap_part('ear.L',*ear,Skin(VIOLET),bone='head')),both=True)
    for bone,y in [('leg.fl',-.333),('leg.bl',.139)]:
        # 金爪是弯曲的小锥，和长角一样用环形截面
        for i in (-1,0,1):
            p=np.array([.18+i*.04,y+.013*abs(i),.031])
            nail=_tube_mesh([p+(0,.019,.004),p+(0,-.014,0),p+(.012*i,-.047,-.02)],
                            [.019,.022,.003],segs=5,samples=3,round_cap=0)
            m.add(strip_decal(_wrap_part('claw'+str(i)+bone,*nail,Skin(GOLD),bone=bone),bins=8),both=True)
    rows=[('head',(0,-.207,.772),(0,.103,.011),.05),
          ('spine2',(0,-.172,.695),(0,.096,.016),.048),
          ('spine2',(0,-.143,.605),(0,.083,.018),.045)]
    for j,f in enumerate((.293,.418,.548,.658,.763,.847)):
        a,n=t.surf(f,-interp_keys(UNDER,f)[0],.68)
        rows.append((bones[0],a,n*(.075-.006*j)+.016*t.tan(f),.043-.004*j))
    plates(m,rows)
    m.add(limb(body,[p[:3] for p in TAIL],r=[p[3] for p in TAIL],bones=bones,name='tail',
               skin=Skin(VIOLET,tube_belly(LIGHT,t,UNDER,width=58,edge=INDIGO,edge_w=.006),
                         tube_bands('#72729b',t,[.269,.402,.523,.635,.743,.838],
                                    [(k,tuple(-np.array(d))) for k,d in UNDER],reach=62,w=.006)),
               tris=289,reach=.047,until=.28))
    fan=[prism_pts(TAIL[-1][:3],(x,.15,z),.115 if i==1 else .088,.023,sides=4,tip=.63,bury=.018)
         for i,(x,z) in enumerate([(-.42,1),(.36,1),(.98,.68),(1,-.18)])]
    m.add(flat_part('fan',fan,GOLD,hi='#ffe48b',lo='#b97035',bone='tail1'))
    regalia(m)
    wings(m)
    tex_dense(m,{'wing*':.51,'tail':.53,'horn*':.49,'body':.96})
    return clip_tweak(m,flight)
