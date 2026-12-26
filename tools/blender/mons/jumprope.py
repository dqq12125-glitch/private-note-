# 跳绳仔，脚底到耳尖 397，头约 145，腰收在离脚 135 处，踝宽 51
from kit import *
from kit.parts import _tube_mesh, _wrap_part

FUR, CREAM, INK = '#ff864c', '#ffeaca', '#462419'
CORD, WOOD, TRIM = '#565e9d', '#d99b63', '#b77444'
X,Z=(1,0,0),(0,0,1)
HEAD,LAY=.06,.225


def kit_ears(m,champ=False):
    # 两阶段共用橙白头巾、额毛与带浅色耳窝的长耳
    fur,y,h,r,s=('#ed4d29',-.098,.836,.116,.75) if champ else (FUR,-.024,.619,.155,1.)
    torn=() if champ else [patch(fur,shape='front',c=(0,y,h),dir=(np.sin(a),-np.cos(a),0),depth=0.,poly=poly) for a,poly in [
        (.93,[(-.012,-.045),(.042,-.045),(.041,-.004),(.026,.006),(.02,.021),(-.02,.018),(-.017,.009),(-.046,.007),
              (-.034,-.003),(-.013,-.005)]),
        (-.79,[(-.04,-.013),(-.006,-.013),(.017,-.005),(.003,-.001),(.022,.004),(.019,.01),(-.04,.011)])]]
    band=lathe_part('band',Skin('#fff0ce',band_layer('#eba867',Z,[(h-.026*s,h-.015*s)]),*torn),
                     [(h-.03*s,0),(h-.03*s,r*.9),(h-.027*s,r*.985),(h-.019*s,r*1.03),
                      (h+.018*s,r*.96),(h+.029*s,r*.87),(h+.029*s,0)],
                     c=(0,y),segs=17 if champ else 23,sy=.978,bone='head')
    m.add(band)
    tall=[(0,-.031),(.05,.028),(.06,.1),(.037,.172),(0,.238,1)] if champ else [(0,-.012),(.043,.018),(.059,.118),(.037,.191),(0,.214,1)]
    e=Puff(tall,sym=True,at=(r*.56,y+(.03 if champ else .052),h+(.015 if champ else .036)),dir=(.62,.02,1) if champ else (.38,.2,1),
           face=(2.4 if champ else 1.4,-1,.04),size=s,thick=.05 if champ else .072,rim=.01 if champ else .013,cup=.21)
    inner=[(0,.012),(.03,.056),(.029,.112),(0,.178,1)] if champ else [(0,.001),(.031,.053),(.028,.127),(0,.161)]
    m.bone('ear.L','head',e.at(0,0),e.at(0,.177),both=True)
    m.add(e.part('ear.L',Skin(fur,e.fill(INK,inner,sym=True,sides='front'),
                 e.fill(CREAM,[(x*.85,z*.91+.006,*c) for x,z,*c in inner],sym=True,sides='front')),
                 bone='ear.L',tris=124 if champ else 195),both=True)
    lock=[(-.058,-.016),(-.08,.017),(-.04,.018,1),(-.056,.052),(-.023,.046),(.009,.01,1),(.017,.024),(.049,.004),(.062,-.03)]
    if not champ:
        # 原画的额毛是窄窄的三绺：左边一小撇，中间最高、往左弯，右边一小撇
        lock=[(-.045,-.02),(-.07,.014),(-.062,.031),(-.036,.02,1),(-.05,.044),(-.036,.062),(.0,.054),(.017,.028,1),(.041,.036),(.052,.014),(.045,-.02)]
    p=Puff(lock,
           at=(0,y-.064,h+.057*s-(0 if champ else .024)),dir=(0,-.18,1),thick=.047 if champ else .056,rim=.007,size=s if champ else 1.22)
    q=m.add(p.part('crest',Skin(fur),bone='head',tris=85 if champ else 136))
    if not champ:
        q.line=.7


def ground_contact(cw):
    # 先分别调整两侧脚掌，再量蒙皮后的最低点，给帧间旋转留余量，快跑时长脚掌扫过的弧线更低
    if cw.name=='faint':
        return
    import bpy
    from kit.motion import _plant
    from kit.anim import _apply_frame_pose_live, _eval_mesh_min_z
    _plant(cw)
    graph=bpy.context.evaluated_depsgraph_get()
    clearance={'idle':.0004,'run':.0036}.get(cw.name,.0011)
    cw._exact_bones.add('root')
    for f in range(1,cw.span+2):
        _apply_frame_pose_live(cw.info,cw,f)
        dz=clearance-_eval_mesh_min_z(cw.info,graph)
        if dz>0:
            slot=cw._slot('root',f)
            slot['l']=tuple(np.array(slot['l'])+cw.info.local_vec('root',(0,0,dz)))


def lie_down(cw,turns):
    # 倒下：几根骨头再往地面那边歪一点，每一帧重新量最低点，躺实
    import bpy
    from kit.anim import _apply_frame_pose_live, _eval_mesh_min_z
    graph=bpy.context.evaluated_depsgraph_get()
    for f in range(1,cw.span+2):
        k=float(smoothstep(11,23,np.array([float(f)]))[0])
        for bone,axis,deg in turns:
            add_turn(cw,bone,f,axis,deg*k)
        _apply_frame_pose_live(cw.info,cw,f)
        low=_eval_mesh_min_z(cw.info,graph)
        want=.002+(.03*np.sin(np.pi*(f-23)/6) if 23<f<29 else 0)
        if f>=23 or low<want:
            slot=cw._slot('root',f)
            slot['l']=tuple(np.array(slot['l'])+cw.info.local_vec('root',(0,0,want-low)))


def spin(cw):
    # 手柄和绳圈绕同一根横轴。绳子荡到脚下时收弧，配合两脚腾空
    cw._data.pop('prop.rope',None)
    if cw.name=='attack':
        cw._exact_bones.update(cw.info.legs)
    for f in range(1,cw.span+2):
        u=(f-1)/cw.span
        t=2*np.pi*u
        jump=cw.name in ('walk','run','happy')
        a=t if jump else {'idle':.23*np.sin(t*2),'attack':1.34*np.sin(np.pi*u)**3,
                          'cast':-.93*np.sin(np.pi*u)**2,'hit':-.53*np.sin(np.pi*u),
                          'faint':.16*np.sin(np.pi*u)}.get(cw.name,0)
        low=max(0,-np.cos(a))
        if jump:
            cw.set(f,'root',loc=(0,0,(.272 if cw.name=='happy' else .234 if cw.name=='run' else .205)*np.sin(u*np.pi)**2))
            cw.set(f,'body',rot=[(X,.052*np.sin(t))],loc=(0,0,0),squash=1-.04*np.cos(t))
            for s,side in [(1,'L'),(-1,'R')]:
                cw.set(f,'leg.'+side,rot=[(X,s*.48*np.sin(t))],loc=(0,0,.012*np.sin(t)**2))
        if cw.name=='faint':
            # 躺平：尾巴压扁在背下，头落地，绳圈最后三分之一也放到地上
            k=smoothstep(.25,.62,np.array([u]))[0]
            drop=smoothstep(.6,.84,np.array([u]))[0]
            cw.set(f,'tail1',rot=[],scale=(1+.12*k,1-.8*k,1+.12*k))
            cw.set(f,'head',rot=[(X,.2*np.sin(np.pi*min(1,u/.6))-HEAD*k)])
            a=.16*np.sin(np.pi*min(1,u/.6))
        for side in ('L','R'):
            cw.set(f,'arm.'+side,rot=[(X,a)])
        cw.set(f,'prop.rope',rot=[(X,a-LAY*drop if cw.name=='faint' else a)],loc=(0,0,0),scale=(1,1-.36*low,1))


def build():
    m=Mon('jumprope',gait='hop',energy=.89,ear_soft=.62,habit='ear_flick',
          attack_style='lunge',faint_dir='back',tail_wag=.65)
    m.bone('body',None,(0,0,.128),(0,0,.413))
    m.bone('head','body',(0,0,.413),(0,-.024,.704))
    m.bone('arm.L','body',(.102,-.057,.318),(.231,-.057,.318),both=True)
    m.bone('leg.L',None,(.085,0,.148),(.087,-.01,0),both=True)
    m.bone('tail1','body',(0,.105,.168),(0,.213,.18))
    m.bone('prop.rope','body',(0,-.057,.318),(0,-.057,.99))
    c=Clay(k=.029)
    c.ell((0,0,.211),(.147,.132,.134),bone='body',name='hip')
    c.ell((0,0,.311),(.128,.111,.127),bone='body',name='chest')
    c.ell((0,-.024,.546),(.156,.142,.16),bone='head',name='head')
    c.ell((0,-.051,.487),(.171,.137,.108),bone='head',name='chin')
    c.ell((0,-.178,.496),(.074,.056,.045),bone='head',k=.022,name='muzzle')
    c.ell((.092,0,.14),(.067,.083,.105),bone='leg.L',k=.019,both=True,name='leg.L')
    c.ell((.093,-.039,.033),(.069,.088,.034),bone='leg.L',k=.016,both=True,name='foot.L')
    skin=Skin(FUR,patch(CREAM,shape='front',c=(0,-.077,0),poly=smooth_poly(
              [(0,.108),(.067,.123),(.096,.187),(.081,.284),(0,.35)],sym=True),depth=.007,
              edge_col='#bf6537',edge_w=.004),
              band_layer('#2e1a12',Z,[(.583,.5925)]),   # 头巾下沿的墨线直接画在皮上，不会断
              strokes(INK,[[(x,-.107,.056),(x+.006,-.122,.037),(x+.006,-.124,.012)]
                       for x in (.071,.11)],w=.006,depth=.05))
    body=m.add(c.build('body',skin,tris=1590,face=False,voxel=.008))
    face(m,body,style='bead',at=(0,-.18,.532),gap=.069,size=(.048,.066),
         pupil=INK,rim=INK,iris='#a4623b',skin_col=FUR,cheek=None,mouth=None)
    m.add(face_draw(body,(0,-.24,.481),[
        ('line',[(-.041,.004),(-.032,-.008),(-.014,-.009),(0,.001),(.022,-.01),(.045,-.004),(.052,.008)],.0065,INK),
        ('line',[(.044,.011),(.058,.005)],.006,INK),
        ('line',[(0,.001),(0,.022)],.006,INK),
        ]))
    # 鼻头是立体的，侧面也看得见
    nose=Clay(k=.008)
    nose.ell((0,-.226,.513),(.021,.014,.011),bone='head')
    nose.ell((0,-.226,.503),(.01,.012,.01),bone='head')
    m.add(nose.build('nose',Skin(INK,gradient('#925235',lo=.509,hi=.52),spots('#efb27e',[(-.006,-.24,.519,.006)],
                     stretch=(1.6,1,.5),both=False)),tris=70,face=False,voxel=.005)).line=0.
    kit_ears(m)
    tuft=Puff([(-.024,-.039),(.012,-.044),(.049,-.018,1),(.041,-.004,1),
               (.06,.009,1),(.029,.041),(-.019,.048)],at=(.138,-.061,.492),dir=(.24,0,1),thick=.058,rim=.007)
    m.add(tuft.part('cheek.L',Skin(FUR),bone='head',tris=91),both=True)
    tail=Clay(k=.006)
    for x,y,z,r in [(-.036,.139,.182,.043),(.001,.146,.216,.042),(.037,.141,.183,.043),(.001,.146,.147,.041),(0,.166,.181,.038)]:
        tail.ell((x,y,z),(r,r,r),bone='tail1')
    m.add(tail.build('tail',Skin(FUR),face=False,tris=266,voxel=.006))
    # 拇指在内侧扣住木柄，三根手指在外侧，绳子从黄铜套管中穿出
    def thumb(clay):
        clay.ell((.21,-.105,.346),(.021,.026,.026),bone='arm.L',k=.006)
    arm=limb(body,[(.078,-.036,.332),(.158,-.05,.291),(.22,-.057,.314),(.24,-.06,.318)],
               r=[.05,.042,.048,.049],more=thumb,tris=338,voxel=.006,k=.014,
               skin=Skin(FUR,strokes('#973e23',[[(.229,-.107,z),(.256,-.105,z-.003),(.284,-.08,z)]
                         for z in (.33,.301)],both=False,w=.005,depth=.033)))
    arm.n=arm._clay.grad(arm.v)
    m.add(arm,both=True)
    handle=lathe_part('grip.L',Skin(WOOD,band_layer(TRIM,Z,[(.248,.258),(.378,.388)])),
                      [(.239,0),(.242,.019),(.254,.023),(.369,.019),(.38,.029),(.402,.028),(.405,0)],
                      c=(.233,-.057),segs=8,bone='arm.L')
    handle.v[:,0]+=.205*(handle.v[:,2]-.318)
    m.add(handle,both=True)
    line=[(.248,-.057,.394),(.296,-.037,.558),(.281,-.019,.76),(.18,.006,.929),(0,.024,.985)]
    pts=line+[(-x,y,z) for x,y,z in line[-2::-1]]
    m.add(strip_decal(_wrap_part('cord',*_tube_mesh(pts,.011,segs=7,samples=34,round_cap=0),
                     Skin(CORD),bone='prop.rope',line=.76),bins=12))
    tex_dense(m,{'ear*':.92,'crest':.62,'tail':.62,'cheek*':.65})
    clip_tweak(m,spin)
    return clip_tweak(m,ground_contact)