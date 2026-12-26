# 鼓鼓蛙，眼圈接着鼓起的肚皮，游泳时双手划水，后脚同时蹬出
from kit import *
from kit.anim import _ClipWriter

GOLD, MILK, INK, SPOT = '#ffca34', '#fff6d7', '#54281c', '#77463f'
MASK = [(0,.108),(.15,.133),(.243,.245),(.258,.4),(.187,.53),
        (.259,.604),(.254,.667),(.218,.703),(.225,.77),(.19,.846),(.127,.865),
        (.067,.835),(.039,.747),(0,.752)]


def chin_shade(ctx,cur):
    # 下巴底下一弯浅褐影子，两头收尖，照原画画在皮上
    x,y,z=ctx.pos.T
    arc=np.clip(1-(x/.125)**2,0,1)
    top=.55-.019*arc
    t=smoothstep(-.0015,.0015,np.minimum(top-z,z-top+.021*arc))*(y<-.1)*(arc>0)
    return mix(cur,'#dfcfa8',(t*.85)[:,None])


def beat(cw):
    if cw.name in ('attack','cast'):
        for f in range(1,cw.span+2):
            burst=np.interp((f-1)/cw.span,[0,.425,.51,.605,.68,.746,.8,1],[0,0,1,.93,0,.87,0,0])
            cw.set(f,'crest',loc=(0,-.23*burst,.035*burst),scale=.45+.55*burst)
    if cw.name in ('walk','run','attack','happy'):
        cw._exact_bones.update(('leg.L','leg.R','root'))

    if cw.name in ('attack','cast','happy'):
        for f in range(1,cw.span+2):
            u = (f-1)/cw.span
            # 先向外扬，击鼓后略微回弹
            a = np.interp(u,[0,.29,.51,.65,.76,1],[0,1,0,.25,0,0])
            b = np.interp(u,[0,.29,.51,.65,.76,1],[0,0,1,0,.73,0])
            if cw.name != 'attack':
                a,b = np.sin(np.pi*u)**2,0
            for s,k in [(1,'L'),(-1,'R')]:
                cw.set(f,'arm.'+k,rot=[((0,0,1),s*(.82*a-.56*b)),
                                        ((1,0,0),-.62*a-.31*b)])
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
            dz=.00072-_eval_mesh_min_z(cw.info,dg)
            if dz>0:
                root=cw._slot('root',f)
                root['l']=tuple(np.asarray(root['l'])+cw.info.local_vec('root',(0,0,dz)))
        if cw.name in ('walk','run','idle'):
            start=cw._slot('root',1)
            end=cw._slot('root',cw.span+1)
            end['l']=start['l']
    if cw.name != 'happy':
        return
    swim = _ClipWriter(cw.info,'swim',24,loop=True)
    for f in range(1,26,2):
        t = (f-1)*np.pi/12
        # 前倾分给腰和脖子两处，背顺成一条弧线，不在一个地方折
        swim.set(f,'root',loc=(0,0,.40+.025*np.cos(t)),rot=[((1,0,0),.83+.05*np.sin(t))])
        swim.set(f,'body',rot=[((1,0,0),-.09-.03*np.sin(t))])
        swim.set(f,'head',rot=[((1,0,0),-.25-.05*np.sin(t))])
        for s,k in [(1,'L'),(-1,'R')]:
            swim.set(f,'leg.'+k,rot=[((1,0,0),.55+.27*np.sin(t)),((0,1,0),-s*(.2+.24*np.cos(t)))])
            swim.set(f,'arm.'+k,rot=[((1,0,0),-.62+.95*np.cos(t)),((0,0,1),s*(.52+.55*np.sin(t)))])
    swim.commit()


def build():
    m = Mon('drumfrog',gait='hop',habit='look',energy=.88,heaviness=1.12,
            attack_style='lunge',ear_soft=.48,plant=False,faint_dir='back')
    m.bone('body',None,(0,.03,.185),(0,-.024,.543))
    m.bone('head','body',(0,-.024,.543),(0,-.056,.949))
    m.bone('leg.L',None,(.159,-.031,.161),(.16,-.068,0),both=True)
    m.bone('arm.L','body',(.263,-.115,.493),(.337,-.247,.355),both=True)
    c = Clay(k=.075)
    c.bean([(.058,0,0,.02),(.08,.158,.156,.008),(.118,.252,.25,.003),(.176,.32,.322,.001),
            (.25,.354,.362,.004),(.34,.367,.374,.007),(.44,.357,.358,.013),
            (.53,.325,.318,.006),(.62,.317,.302),(.72,.3,.282,-.002),(.797,.268,.251,-.009),
            (.905,.205,.199,-.017),(1.012,0,0,-.02)],bones=['body','body','head','head'],name='torso')
    # 眉骨用左右两块拼，正面宽而平，斜看时远处那只眼睛不会被转没
    c.ell((.105,-.088,.747),(.205,.247,.2),bone='head',k=.06,both=True,name='brow')
    c.ell((.075,-.1,.632),(.283,.288,.142),bone='head',k=.05,both=True,name='chin')
    c.ell((.155,-.051,.118),(.088,.118,.119),bone='leg.L',both=True,k=.052,name='leg.L')
    dots = []
    for x,z,r in [(0,.968,.056),(-.113,.92,.034),(.098,.912,.019)]:
        p,_=c.surface((x,0,z),(0,-1,0))
        dots.append((*p,r))
    # 角度从正后方量起，正的在 +X 那边；身上左右两边位置、大小都错开，后脑勺只有正中一块大的
    for z,angle,r in [(.93,0,.047),(.905,41,.021),(.884,-35,.018),
                      (.695,100,.039),(.616,93,.028),(.543,77,.064),(.418,91,.025),(.339,74,.05),(.529,42,.027),
                      (.433,24,.056),(.34,50,.025),(.268,7,.04),
                      (.71,-111,.036),(.628,-105,.029),(.55,-90,.061),(.425,-104,.027),(.35,-85,.052),(.5,-39,.044),
                      (.392,-26,.026),(.3,-37,.036)]:
        t = np.radians(angle)
        p,_ = c.surface((0,0,z),(np.sin(t),np.cos(t),0))
        dots.append((*p,r))
    skin = Skin(GOLD,gradient('#ee9d20',axis=(0,0,-1),lo=-.42,hi=-.02,alpha=.48),
                spots(SPOT,dots,stretch=(1,1,1.12),both=False),
                patch(MILK,shape='front',c=(0,0,0),poly=smooth_poly(MASK,sym=True),
                      depth=-.074,back_cut=None),chin_shade)
    body = m.add(c.build('body',skin,tris=2700,face=False,voxel=.008))
    # 下巴底下那一圈的法线扳平一些：原画只有一弯浅影子，不扳平会成一整条灰带子
    x,y,z=body.v.T
    k=.62*smoothstep(.455,.49,z)*smoothstep(.625,.585,z)*np.clip(-body.n[:,2]*4,0,1)
    body.n=body.n.copy()
    body.n[:,2]*=1-k
    body.n=unit(body.n)
    face(m,body,style='bead',at=(0,-.301,.742),size=(.095,.134),gap=.139,
         iris='#ab6b58',pupil=INK,rim=INK,cheek=None,mouth=None,skin_col=MILK,blink=False,light=(.28,.28))
    for lid in face_lids(m,body,(0,-.301,.742),size=(.124,.172),gap=.139,skin_col=MILK,line_col=INK,offset=.009):
        m.add(lid)
    m.add(face_draw(body,(0,-.373,.662),[
        ('line',[(-.03,.05),(-.022,.043)],.012,INK),('line',[(.03,.05),(.022,.043)],.012,INK),
        ('oval',(0,-.006,.03,.031),INK),('oval',(-.003,-.012,.018,.014),'#ff9880')]))
    ear = Puff([(0,-.045),(.081,-.005),(.089,.066),(.06,.119),(0,.142)],sym=True,
               at=(.226,-.125,.847),dir=(.62,0,1),face=(.33,-1,.05),thick=.133,rim=.025,size=1.08)
    m.bone('ear.L','head',ear.at(0,0),ear.at(0,.107),both=True)
    m.add(ear.part('ear.L',Skin(GOLD,ear.fill(SPOT,[(0,.022),(.046,.037),(.044,.083),(0,.099)],
              sym=True,sides='front')),bone='ear.L',tris=276),both=True)
    arm=Clay(k=.022)
    arm.tube([(.248,-.121,.487),(.309,-.202,.412),(.263,-.288,.361)],
               r=[.069,.075,.051],bone='arm.L')
    m.add(arm.build('arm.L',Skin(GOLD),tris=318,face=False,sym=False),both=True)
    # 五官贴片边缘埋进皮下，侧后方不会看见贴片的背面
    for part in m.parts:
        if part.name in ('eye.L','eye.R','mouth'):
            edge=np.max(abs(part.img_uv-.5),axis=1)>.49
            part.v[edge]-=.005*part.n[edge]
    # 电光收在胸内，拍中鼓面时向外弹出
    m.bone('crest','body',(0,-.14,.38),(0,-.2,.38))
    for s in (-1,1):
        points=[(.037,.35),(.112,.409),(.094,.375),(.162,.408),(.085,.326),(.102,.36)]
        shards=[]
        for i,j,k in [(0,1,2),(0,2,5),(2,3,5),(3,4,5)]:
            shards.append([(s*points[a][0],y,points[a][1]) for a in (i,j,k) for y in (-.155,-.145)])
        m.add(flat_part('flash'+str(s),shards,'#fff985',hi='#fffce9',lo='#ffac2b',bone='crest',glow=.9,line=.7,loose=True))
    return clip_tweak(m,beat)
