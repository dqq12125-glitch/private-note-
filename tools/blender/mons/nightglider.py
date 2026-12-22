# 夜翔蝠，内层垂羽，外层为可在腕处屈伸的蝠翼
from kit import *
from kit.anim import _ClipWriter
from kit.face import face_lids
from kit.parts import _tube_mesh, _wrap_part

FUR, DARK, SKY, ORANGE, INK = '#37454b', '#253039', '#b9c7d1', '#ff7747', '#142129'
MASK=[(0,.7),(.075,.688),(.127,.706),(.14,.814,1),(.083,.804),(.052,.793),(0,.756)]
BIB=[(0,.249),(.088,.279),(.146,.374),(.117,.514),(.087,.598),
     (.139,.668),(.095,.714),(0,.707)]
TAIL=[(0,.116,.268),(.049,.259,.183),(.15,.407,.145),(.287,.494,.151),(.415,.568,.246)]


def wings(m):
    wrist=(-.286,.172)
    tips=[(.277,.342),(.214,.269),(.171,.169),(.117,.061)]
    w=Puff([(-.032,-.035),(-.071,.064),(-.144,.132),(-.221,.158),(*wrist,1),
            (-.211,.271),(-.083,.342),(.066,.39),(.184,.377),(*tips[0],1),
            (.193,.321),(.163,.29),(*tips[1],1),(.122,.241),(.109,.201),(*tips[2],1),
            (.07,.135),(.046,.1),(*tips[3],1),(.035,-.033)],
           at=(.134,.032,.571),dir=(1,.11,0),face=(.11,-1,0),thick=.044,rim=.009,cup=.072,bend=-11)
    m.bone('wing.L','body',w.at(0,0),w.at(*wrist),both=True)
    m.bone('wing.tipL','wing.L',w.at(*wrist),w.at(*tips[0]))
    m.bone('wing.tipR','wing.R',mirror(w.at(*wrist)),mirror(w.at(*tips[0])))
    layers=[w.edge('#536268',.014)]
    for i,(a,b) in enumerate(tips):
        path=[wrist,(-.157,.165+(.282-b)*-.44),(-.03,.71*b+.075),(a,b)]
        layers.extend([w.line('#414f55',path,.01),w.line(INK,path,.006)])
    part=w.part('wing.L',Skin('#2c373e',*layers),bone='wing.L',tris=403)
    x,y,_=w.local(part.v)
    # 弯腕时整片翼膜连续受力，下缘随指骨一起展开
    t=smoothstep(.09,.246,y+.13*x)
    part.w={'wing.L':1-t,'wing.tipL':t}
    add_lr(m,part)
    spike=_tube_mesh([w.at(-.258,.17),w.at(-.287,.162),w.at(-.309,.134)],
                     [.019,.017,.003],segs=6,samples=3,round_cap=0)
    m.add(strip_decal(_wrap_part('hook.L',*spike,Skin('#82919c'),bone='wing.L')),both=True)
    # 肩侧的短覆羽平贴肋侧，主翼在它们后方独立开合
    feather=Puff([(-.067,-.031),(-.1,.04),(-.093,.192),(-.033,.321),(.005,.385,1),
                  (.084,.254),(.098,.085),(.038,-.037)],at=(.173,-.071,.56),
                 dir=(.48,.66,-.86),face=(1,-.34,0),thick=.096,rim=.014,bend=-6)
    m.add(feather.part('arm.L',Skin(FUR,feather.edge(DARK,.019),
          feather.line(INK,[(-.063,.115),(-.043,.24),(.005,.371)],.008),
          feather.line('#596870',[(.041,.138),(.04,.24),(.005,.371)],.008)),bone='body',tris=139),both=True)
    cover=Puff([(-.051,-.017),(-.094,.082),(-.064,.185),(-.029,.22),(-.014,.166,1),
                (.022,.197),(.039,.137,1),(.077,.154),(.089,.046),(.043,-.028)],
               at=(.188,-.099,.57),dir=(.4,.51,-.96),face=(1,-.42,0),thick=.1,rim=.013)
    m.add(cover.part('cover.L',Skin(FUR,cover.edge(DARK,.012)),bone='body',tris=155),both=True)


def flight(cw):
    # 在这只的动作回调中用相同的写帧器创建两条循环，肩先动，翼尖迟半拍
    if cw.name=='happy':
        for name,amp,span in [('fly',32,24),('glide',0,30)]:
            a=_ClipWriter(cw.info,name,span,loop=True)
            for f in range(1,span+2):
                phase=2*np.pi*(f-1)/span
                flap=amp*np.sin(phase)
                def turn(b,x=0,y=0,z=0):
                    a.set(f,b,rot=[((1,0,0),np.radians(x)),((0,1,0),np.radians(y)),((0,0,1),np.radians(z))])
                a.set(f,'root',loc=(0,.223,.455+.034*np.cos(phase)))
                turn('root',77+amp*.08*np.cos(phase))
                turn('head',-78)
                turn('tail1',-80+5*np.sin(phase-.8))
                for s,k in [(1,'L'),(-1,'R')]:
                    turn('wing.'+k,0,s*29,s*(-5+flap))
                    turn('wing.tip'+k,0,-64*s,s*amp*.55*np.sin(phase-.9))
                    turn('leg.'+k,11)
            a.commit()
    if cw.name=='attack':
        for f in range(1,cw.span+2):
            q=np.sin(np.pi*(f-1)/cw.span)**3
            for s,k in [(1,'L'),(-1,'R')]:
                add_turn(cw,'wing.tip'+k,f,(0,1,0),-s*65*q)


def build():
    m=Mon('nightglider',gait='bird',attack_style='wing',energy=.82,idle_sec=2.4,
          habit='look',tail_wag=.53,plant=True)
    m.bone('body',None,(0,0,.229),(0,-.045,.626))
    m.bone('head','body',(0,-.045,.626),(0,-.091,.89))
    m.bone('leg.L',None,(.117,0,.258),(.147,-.034,0),both=True)
    m.bone('tail1','body',TAIL[0],TAIL[3])
    c=Clay(k=.038)
    c.ell((0,.006,.391),(.191,.198,.21),bone='body',name='belly')
    c.ell((0,-.023,.546),(.157,.153,.16),bone='body',name='chest')
    c.ell((0,-.078,.755),(.177,.155,.144),bone='head',name='head')
    c.ell((0,-.111,.698),(.167,.14,.099),bone='head',name='chin')
    c.ell((.115,.006,.256),(.079,.096,.11),bone='leg.L',both=True,name='leg.L',crease=.34)
    skin=Skin(FUR,gradient(DARK,axis=(0,0,-1),lo=-.59,hi=-.2),
              patch(SKY,shape='front',c=(0,-.075,0),poly=smooth_poly(BIB,sym=True),depth=.02),
              patch(ORANGE,shape='front',c=(0,-.122,0),poly=smooth_poly(MASK,sym=True),depth=.02),
              strokes('#647388',[[(0,-.178,.433),(.081,-.161,.484),(.124,-.126,.524)]],w=.009,depth=.09))
    body=m.add(c.build('body',skin,tris=1064,face=False))
    face(m,body,style='bead',at=(0,-.229,.747),tilt=8,size=(.076,.081),gap=.073,
         iris='#50616a',pupil=INK,rim=INK,mouth=None,cheek=None,skin_col=ORANGE,blink=False)
    # 白眼边缘比豆豆眼宽一圈，闭眼贴片也相应放大，包住下眼缘
    m.add(face_lids(m,body,(0,-.229,.747),size=(.087,.096),gap=.073,tilt=8,
                    skin_col=ORANGE,line_col=INK,offset=.009))
    eyes_paint(m,iris='#5b7378',pupil=INK,rim=INK,cut=.33,slope=.63,iris_r=.73,sclera='#fff0dd')
    m.add(face_draw(body,(0,-.251,.678),[
        ('fill',[(-.052,.01),(0,-.003),(.063,.016),(.032,-.025),(-.016,-.029)],INK),
        ('oval',(.011,-.016,.026,.009),'#9898b1'),
        ('fill',[(.023,.002),(.051,.008),(.039,-.016)],'#ffffff'),
        ('line',[(-.049,.013),(0,.001),(.062,.016)],.007,INK)],n=6))
    beak=_tube_mesh([(0,-.231,.704),(0,-.263,.707),(0,-.282,.693),(0,-.296,.666)],
                    [.044,.038,.024,.004],segs=8,samples=6,round_cap=0)
    m.add(_wrap_part('bill',*beak,Skin('#a0b1bc',spots(INK,[(.024,-.28,.709,.006)])),bone='head'))
    e=Puff([(-.057,-.023),(-.059,.046),(-.028,.11),(.016,.178,1),(.061,.098),(.055,.025),(.028,-.024)],
           at=(.106,-.052,.831),dir=(.266,0,1),face=(.46,-1,0),thick=.075,rim=.012,cup=.14)
    m.add(e.part('ear.L',Skin(FUR,e.edge(DARK,.01),e.fill('#9da7b9',[(-.038,.055),(.014,.143,1),(.041,.059),
          (.015,.017),(.01,.046,1),(-.009,.03,1),(-.01,.061,1)],sides='front')),bone='head',tris=127),both=True)
    wings(m)
    m.add(bird_foot((.147,-.027,0),size=.133,r=.022,leg_r=.026,knee=(.12,.009,.201),
          toes=3,spread=36,yaw=14,back=True,col='#8c9daa',bone='leg.L',tris=177,island=True,name='foot.L'),both=True)
    m.add(limb(body,TAIL,r=[.071,.061,.045,.032,.012],bone='tail1',skin=Skin(FUR),
               name='tail',tris=161))
    for i,dx in enumerate([-.068,0,.068]):
        mesh=_tube_mesh([(.331,.516,.175),(.386+dx,.544,.238),(.439+dx,.559,.292-.02*abs(i-1))],
                        [.012,.031,.004],[.011,.015,.004],segs=5,samples=4,round_cap=0)
        m.add(strip_decal(_wrap_part('fan'+str(i),*mesh,Skin(FUR),bone='tail1')))
    tex_dense(m,{'wing*':.84,'tail':.52,'arm*':.68,'cover*':.68})
    return clip_tweak(m,flight)
