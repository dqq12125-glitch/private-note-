# 雷鼓王，头顶的三道斑往前收尖，肋、臂和尾巴的虎纹沿各自的曲面画
from kit import *
from kit.face import VectorCanvas

GOLD, MILK, INK, BROWN = '#ffc638','#fff6d7','#47211b','#77433a'
SCARF = '#76463d'


def bars(kind):
    def layer(ctx,cur):
        x,y,z = ctx.pos.T
        x = abs(x)
        if kind == 'head':
            t = np.arctan2(x,-y-.075)
            # 三道楔形从耳后往后脑勺收尖，正中间留一条金色，和背上的虎纹错开
            ink = np.full_like(x,1)
            for h,end,wide,stop in [(.697,1.09,.026,2.83),(.617,1.23,.024,2.7),(.772,1.42,.022,2.62)]:
                w = wide*np.clip((t-end)/.4,0,1)*np.clip((stop-t)/.75,0,1)**.7-.004*(t>stop)
                ink = np.minimum(ink,abs(z-h-.022*np.cos(2*t))-w)
            for off,h,w in [(0,.716,.033),(.068,.742,.024)]:
                ink = np.minimum(ink,np.maximum(abs(x-off)-w*np.clip((z-h)/.085,0,1)**.7,y+.1))
        elif kind == 'arm':
            ink = np.full_like(x,1)
            for h in (.331,.38,.431):
                ink = np.minimum(ink,abs(z-h-.014*np.cos((x-.255)*32))-.016*np.clip((x-.204)/.065,0,1))
        elif kind == 'tail':
            # 肚皮那一面奶油色；上面四道楔形，越往下越细，尾尖四分之一不画
            u,down = ctx.uv[:,0],-ctx.nrm[:,2]
            cur = mix(cur,MILK,(smoothstep(.40,.47,down)*smoothstep(.98,.9,u))[:,None])
            ink = np.full_like(x,1)
            for at,wide in [(.27,.044),(.40,.04),(.53,.036),(.65,.03)]:
                ink = np.minimum(ink,.45*(abs(u-at)-wide*np.clip((.36-down)/1.1,0,1)**.6))
        else:
            ink = np.full_like(x,1)
            for h in (.257,.347,.428):
                ink = np.minimum(ink,np.maximum(abs(z-h+.98*x*x)-.022*np.clip(1-(x/.159)**2,0,1),.1-y))
            for h in (.113,.174):
                ink = np.minimum(ink,abs(z-h-.014*np.sin(35*x))-.023*np.clip((x-.144)/.093,0,1))
        f = smoothstep(0,-.003,ink)[:,None]
        return cur*(1-f)+rgb(BROWN)*f
    return layer


def king_eye(side=1,size=128):
    # 白眼珠，几乎全黑的大眼仁，底下一小弯红褐，一点大高光；内眼角压低
    cv = VectorCanvas(size,size,aa=4)
    s = 1. if side>=0 else -1.
    eye = cv.sub(cv.sd_ellipse(0,0,.84,.87),-cv.sd_halfplane(0,.62,-s*.62,1.),k=.03)
    cv.fill(eye,'#fffdf8')
    cv.push_clip(eye)
    ix,iy = -s*.12,-.02
    ball = cv.sd_ellipse(ix,iy,.42,.62)
    cv.fill(ball,'#371510')
    cv.push_clip(ball)
    cv.fill(cv.sd_ellipse(ix,iy-.55,.33,.25),'#93473b')
    cv.pop_clip()
    cv.fill(cv.sd_ellipse(ix-.08,iy+.26,.17,.21),'#ffffff')
    cv.pop_clip()
    cv.stroke(eye,INK,width=.085)
    y = lambda x: .62+s*.62*x
    cv.stroke_curve([(-.9,y(-.9)),(0,y(0)),(.9,y(.9))],INK,w0=.15,w1=.15,taper=.25,samples=16)
    return cv.render()


def folds(ctx,cur):
    # 围巾的褶从结那里往后散开，越往后越浅
    x,y,z = ctx.pos.T
    a = abs(np.arctan2(x,-(y+.005)))
    t = (z-(.5-.031*np.cos(a)))/(.036+.026*(.5-.5*np.cos(a))**1.5)
    ink = np.full_like(x,1)
    for end,bow,far in [(.45,.14,2.2),(-.4,-.16,3.1)]:
        k = np.clip(a/far,0,1)
        ink = np.minimum(ink,abs(t-end*k**.7-bow*np.sin(np.pi*k))*.036-.0046*np.sqrt(np.clip(np.sin(np.pi*np.clip(k*.93+.05,0,1)),0,1)))
    return mix(cur,'#4b241f',smoothstep(.001,-.001,ink)[:,None])


def band_ring(n,k):
    # 围巾的斜圈：顺着圈直接排网格，下沿干净，花纹也不碎；前面细，后颈宽，上沿往脖子收、下沿搭在肩上，像一块布
    v,nn,uv=[],[],[]
    for a in np.arange(n)*2*np.pi/n:
        back=.5-.5*np.cos(a)
        h=.036+.026*back**1.5
        out=np.array([np.sin(a),-np.cos(a),0])
        for q in (np.arange(k)+.5)*2*np.pi/k:
            c,t=np.cos(q),np.sin(q)
            wide=.03*c-.022*t*(.4+.6*back)-.012*back
            v.append((.197*np.sin(a)+out[0]*wide,-.003-.2*np.cos(a)+out[1]*wide,.5-.031*np.cos(a)+h*t))
            nn.append(unit(out*(c/.03)+np.array([0,0,t/h+.3*c/.03*.6])))
            uv.append((a/2/np.pi,q/2/np.pi))
    f=[[i*k+j,((i+1)%n)*k+j,((i+1)%n)*k+(j+1)%k,i*k+(j+1)%k] for i in range(n) for j in range(k)]
    p=Part('scarf',v,f,skin=Skin(SCARF,folds),bone='body',n=np.array(nn),uv=np.array(uv),dense=.62,keep=True)
    return p


def crown(at,r=.119,n=5,phase=15.,band=.085,spike=.094,th=.022):
    # 五个大尖，里外两层墙加圆边；法线接着算，描边不会裂开
    k = 4*n
    a = np.radians(phase)+np.arange(k)*2*np.pi/k
    front = np.cos(a)*.5+.5
    step = np.array([1,.46,0,.46])[np.arange(k)%4]
    top = band*.93+step*spike*(.8+.3*front**2)
    ring = lambda rad,z: np.stack([rad*np.sin(a),-rad*np.cos(a),np.broadcast_to(z,(k,))],1)
    peak = (step>.9)*1.
    out = r*(1.13+.09*peak)
    rows = [ring(r,-.04),ring(r*1.075,band*.55),ring(out,top-.004),ring(out-th*.5,top+.007*peak),ring(out-th,top-.004),ring(r*1.05-th,band*.4),ring(r-th,-.04)]
    f = [[i*k+j,i*k+(j+1)%k,(i+1)*k+(j+1)%k,(i+1)*k+j] for i in range(len(rows)-1) for j in range(k)]
    v = np.vstack(rows)

    def tone(ctx,cur):
        x,y,z = ctx.pos.T
        inner = (x-at[0])*ctx.nrm[:,0]+(y-at[1])*ctx.nrm[:,1]<-.02
        side = smoothstep(.25,.6,ctx.nrm[:,0])*.55
        cur = mix(cur,'#e59e2c',side[:,None])
        return np.where(inner[:,None],rgb('#c07a24'),cur)
    p = Part('crown',v+np.array(at),f,skin=Skin('#ffcf3f',tone,shade=.4),bone='head',keep=True)
    p.uv = np.stack([np.repeat(np.linspace(0,1,len(rows)),k),np.tile(np.arange(k)/k,len(rows))],1)
    return p


def sway(cw):
    if cw.name in ('attack','cast'):
        for f in range(1,cw.span+2):
            burst=np.interp((f-1)/cw.span,[0,.425,.51,.605,.68,.746,.8,1],[0,0,1,.93,0,.87,0,0])
            cw.set(f,'crest',loc=(0,-.262*burst,.004*burst))
    if cw.name in ('walk','run','attack','happy'):
        cw._exact_bones.update(('leg.L','leg.R','root'))

    if cw.name == 'faint':
        return
    for f in range(1,cw.span+2):
        u = (f-1)/cw.span
        v = np.sin(2*np.pi*u)
        # 尾巴站着时歪向 +X；走、跑先转回正中，再往两边一样大地摆
        going = cw.name in ('walk','run')
        middle = .6 if going else (0 if cw.name=='idle' else .4*np.sin(np.pi*u)**2)
        swing = .36 if going else .19
        cw.set(f,'tail1',rot=[((0,0,1),middle+swing*v),((1,0,0),.05*np.sin(4*np.pi*u))])
        if cw.name == 'attack':
            a = np.interp(u,[0,.31,.53,.64,1],[0,-.25,1,.93,0])
            cw.set(f,'arm.L',rot=[((1,0,0),-.98*a),((0,1,0),-.21*a)])
            cw.set(f,'arm.R',rot=[((0,1,0),.6*a)])
        if cw.name in ('cast','happy'):
            a = np.sin(np.pi*u)**2
            for s,k in [(1,'L'),(-1,'R')]:
                cw.set(f,'arm.'+k,rot=[((0,1,0),-s*.93*a),((1,0,0),-.72*a)])
    if cw.name in ('walk','run'):
        # 腿不跟着压扁拉长，省下四条动作通道；落地由下面重新踩实
        for k in ('leg.L','leg.R'):
            for rec in cw._data.get(k,{}).values():
                rec['s']=(1.,1.,1.)
    # 先逐脚踩实，再用蒙皮后的最低点消除动作抽帧留下的接地误差
    if cw.name in ('walk','run','attack','happy','idle','hit','cast'):
        import bpy
        from kit.motion import _plant
        from kit.anim import _apply_frame_pose_live, _eval_mesh_min_z
        _plant(cw)
        dg=bpy.context.evaluated_depsgraph_get()
        cw._exact_bones.add('root')
        for f in range(1,cw.span+2):
            _apply_frame_pose_live(cw.info,cw,f)
            dz=.00045-_eval_mesh_min_z(cw.info,dg)
            if dz>0:
                root=cw._slot('root',f)
                root['l']=tuple(np.asarray(root['l'])+cw.info.local_vec('root',(0,0,dz)))
        if cw.name in ('walk','run','idle'):
            start=cw._slot('root',1)
            end=cw._slot('root',cw.span+1)
            end['l']=start['l']


def build():
    m = Mon('drumking',gait='biped',energy=.87,heaviness=1.22,attack_style='swipe',
            plant=False,punch=False,habit='look',faint_dir='side')
    m.bone('body',None,(0,.013,.183),(0,-.03,.49))
    m.bone('head','body',(0,-.03,.49),(0,-.08,.829))
    m.bone('leg.L',None,(.157,.008,.209),(.168,-.03,.016),both=True)
    m.bone('arm.L','body',(.186,-.034,.437),(.262,-.135,.262),both=True)
    m.bone('tail1','body',(.01,.15,.18),(.2,.43,.17))
    h = Clay(k=.04)
    h.ell((0,-.03,.665),(.222,.196,.174),bone='head')
    h.ell((.13,-.133,.741),(.084,.1,.106),bone='head',both=True)
    h.ell((0,-.186,.619),(.229,.224,.119),bone='head')
    head=m.add(h.build('head',Skin(GOLD,bars('head'),patch(MILK,c=(0,-.215,.583),r=(.247,.215,.11))),tris=780,face=False))
    # 下巴底下的法线扳平一些，免得半张脸都是灰影子
    z=head.v[:,2]
    head.n=head.n.copy()
    head.n[:,2]*=1-.55*smoothstep(.485,.52,z)*np.clip(-head.n[:,2]*4,0,1)
    head.n=unit(head.n)
    face(m,head,style='bead',at=(0,-.25,.741),gap=.125,size=(.104,.108),
         iris=BROWN,pupil=INK,rim=INK,mouth=None,cheek=None,skin_col=GOLD,blink=False)
    for lid in face_lids(m,head,(0,-.25,.741),size=(.151,.154),gap=.125,skin_col=GOLD,line_col=INK,offset=.012):
        m.add(lid)
    eyes_paint(m,king_eye)
    grin=[(-.158,.035),(-.083,.004),(0,0),(.083,.004),(.158,.035),(.087,-.042),(0,-.061),(-.087,-.042)]
    marks=[('fill',grin,'#fffefe'),('line',grin[:5],.011,INK,0),('line',grin[4:]+grin[:1],.009,INK,0)]
    for s in (-1,1):
        marks += [('line',[(s*.019,.054),(s*.026,.063),(s*.034,.064)],.01,INK),
                  ('line',[(s*.146,.049),(s*.161,.042),(s*.17,.027)],.009,INK)]
    m.add(face_draw(head,(0,-.38,.61),marks,n=9,dense=2))
    m.add(crown((0,-.035,.824)))
    c = Clay(k=.036)
    c.ell((0,0,.302),(.24,.238,.238),bone='body')
    c.ell((.162,.01,.177),(.113,.118,.134),bone='leg.L',both=True,k=.024,crease=.25)
    c.ell((.163,.003,.09),(.068,.076,.086),bone='leg.L',both=True)
    c.ell((.17,-.05,.036),(.08,.103,.037),bone='leg.L',both=True)
    for j in (-1,0,1):
        c.ell((.166+j*.042,-.118+.01*abs(j),.023),(.029,.049,.023),bone='leg.L',k=.008,both=True)
    body=m.add(c.build('body',Skin(GOLD,bars('back'),patch(MILK,c=(0,-.199,.303),r=(.177,.124,.198)),
        strokes(INK,paw_toes((.166,-.12,.023),(.077,.05,.032)),w=.006)),tris=1010,voxel=.007,face=False))
    # 围巾从后颈斜着落到胸前的结，结和两片叶子形的巾尾单独做，全跟躯干走
    m.add(band_ring(22,7))
    for i,(tilt,size,y) in enumerate([(-.62,1.06,-.258),(.66,1.02,-.264)]):
        leaf=Puff([(-.011,-.01),(-.025,.038),(-.045,.09),(-.028,.13),(.004,.165,1),(.034,.125),(.045,.085),(.024,.036),(.011,-.01)],
                  at=(0,y,.447),dir=(tilt,-.1,-1),face=(.25*tilt,-1,.1),thick=.03,rim=.007,size=size)
        m.add(leaf.part('knot'+str(i),Skin(SCARF,leaf.edge(INK,.0045,soft=.0015),leaf.line('#4b241f',[(0,.01),(.004,.05),(.002,.1)],.0035)),
                        bone='body',tris=84,voxel=.005))
    knot=Clay(k=.01)
    knot.ell((0,-.26,.462),(.039,.032,.036),bone='body')
    m.add(knot.build('knot',Skin('#855046',strokes('#4b241f',[[(.012,-.29,.486),(.004,-.294,.464),(.01,-.29,.442)]],w=.0032,both=False)),
          tris=72,face=False,voxel=.005,sym=False))
    arm=Clay(k=.018)
    arm.tube([(.18,-.025,.44),(.254,-.047,.368),(.262,-.112,.295)],r=[.064,.07,.05],bone='arm.L')
    arm.ell((.263,-.137,.266),(.052,.055,.046),bone='arm.L')
    arm.ell((.216,-.162,.279),(.02,.034,.027),bone='arm.L',k=.005)
    # 三根手指并排握着，缝里画短墨线
    for j in (-1,0,1):
        arm.ell((.266+.032*j,-.168+.006*abs(j),.238+.006*abs(j)),(.0185,.03,.03),bone='arm.L',k=.004,crease=.4)
    gaps=[[(x,-.2,.258),(x,-.205,.236),(x,-.19,.216)] for x in (.25,.282)]
    m.add(arm.build('arm.L',Skin(GOLD,bars('arm'),strokes(INK,gaps,w=.0042,both=False)),tris=350,sym=False,face=False,voxel=.0055),both=True)
    tail=Clay(k=.018)
    tail.tube([(0,.125,.19),(.05,.24,.133),(.13,.352,.112),(.21,.44,.15),(.268,.503,.232)],
        r=[.112,.1,.076,.05,.021],bone='tail1',name='tail')
    part=m.add(tail.build('tail',Skin(GOLD,bars('tail')),tris=250,sym=False,face=False,voxel=.007))
    # 尾根的权重慢慢过渡到腰，甩起来根部不会折出一道缝
    t=smoothstep(.04,.42,part.uv[:,0])
    part.bone,part.w=None,{'body':1-t,'tail1':t}
    # 五官贴片边缘埋进皮下，侧后方不会看见贴片的背面
    for part in m.parts:
        if part.name in ('eye.L','eye.R','mouth'):
            edge=np.max(abs(part.img_uv-.5),axis=1)>.49
            part.v[edge]-=.005*part.n[edge]
    # 电光收在胸内，拍中鼓面时向外弹出
    m.bone('crest','body',(0,-.05,.3),(0,-.11,.3))
    for s in (-1,1):
        points=[(.05,.268),(.13,.342),(.108,.3),(.194,.339),(.096,.236),(.118,.28)]
        shards=[]
        for i,j,k in [(0,1,2),(0,2,5),(2,3,5),(3,4,5)]:
            shards.append([(s*points[a][0],y,points[a][1]) for a in (i,j,k) for y in (-.055,-.045)])
        m.add(flat_part('flash'+str(s),shards,'#ffdd3a',hi='#fff6b0',lo='#ff9a1f',bone='crest',glow=.9,line=.7,loose=True))
    return clip_tweak(m,sway)
