# 书页虫，背壳的色带随壳面起伏，两对小手错开半节
from kit import *
from mons._mon52 import drop, hold, mimic, pair, upright

PAPER, CREAM, INK, NUT = '#f5dfb9', '#fff9ef', '#3b1c18', '#73473a'
MASK = [(0,.425),(.122,.440),(.192,.546),(.175,.6),(.158,.612,1),
        (.153,.685),(.119,.728),(.067,.732),(.021,.702),(0,.671,1)]


def pages(ctx,col):
    x,y,z = ctx.pos.T
    # 正中拱起，两侧垂成弯弓，往前慢慢落低；最下面一节整个染成栗色
    h = z + 1.05*x*x - .27*(y-.37)
    d = np.minimum.reduce([abs(h-.530)-.053, abs(h-.391)-.045, h-.290])
    a = aa_mask(d,.003)[:,None]
    return col*(1-a)+rgb(NUT)*a


def build():
    m = Mon('pagegrub',gait='biped',energy=.84,habit='ear_flick',
            ear_soft=1.12,attack_style='lunge',arms_wide=True)
    m.bone('body',None,(0,0,.15),(0,-.053,.494))
    m.bone('head','body',(0,-.053,.494),(0,-.091,.79))
    m.bone('leg.L',None,(.122,0,.183),(.123,-.021,0),both=True)
    m.bone('arm.L','body',(.166,-.084,.433),(.194,-.205,.285),both=True)
    m.bone('arm.bl','body',(.178,-.030,.315),(.232,-.140,.190),both=True)
    m.bone('ear.L','head',(.078,-.2,.745),(.157,-.29,.953),both=True)
    c = Clay(k=.038)
    c.ell((0,-.024,.309),(.223,.211,.232),bone='body',name='belly')
    c.ell((0,-.062,.437),(.178,.169,.145),bone='body',name='chest')
    c.ell((0,-.098,.640),(.215,.19,.186),bone='head',name='head')
    c.ell((0,-.149,.577),(.219,.16,.119),bone='head',name='chin')
    c.ell((.12,-.004,.117),(.073,.078,.118),bone='leg.L',both=True,k=.019,crease=.52,name='leg.L')
    skin = Skin(PAPER,gradient('#cfa67e',axis=(0,0,-1),lo=-.238,hi=-.044),
                patch(CREAM,c=(0,-.203,.33),r=(.189,.155,.226),prim=[c.prim_id('chest'),c.prim_id('belly')]),
                patch(CREAM,shape='front',c=(0,-.13,0),poly=smooth_poly(MASK,sym=True),depth=.02),
                spots('#fff3d6',[(.016,-.218,.776,.035)],stretch=(1.24,1,.55),both=False))
    body = m.add(c.build('body',skin,tris=1844,face=False))
    face(m,body,style='bead',at=(0,-.28,.645),gap=.098,size=(.062,.095),
         iris='#875b50',pupil=INK,rim=INK,cheek=None,mouth=None,skin_col=CREAM)
    m.add(face_draw(body,(0,-.306,.577),[
        ('line',[(-.052,.005),(-.025,-.014),(0,-.018),(.026,-.012),(.05,.004)],.01,INK),
        ('line',[(.044,.011),(.053,.007),(.059,-.001)],.009,INK)]))
    shell = Clay()
    shell.ell((0,.176,.338),(.24,.191,.275),rot=(13,0,0),bone='body')
    shell.ell((0,.200,.228),(.229,.183,.166),bone='body')
    # 在甲壳贴住躯干的整圈描一道栗色滚边
    def binding(ctx,col):
        d = c.eval(ctx.pos)
        a = aa_mask(d-.009,.002)[:,None]
        return col*(1-a)+rgb('#844f3a')*a
    m.add(shell.build('shell',Skin(PAPER,pages,binding),tris=723,face=False))
    # 触角：细秆一路顺着弯出去，末端一个小桨
    feel = [(.074,-.195,.740),(.084,-.215,.815),(.106,-.250,.876),(.143,-.292,.918),(.178,-.328,.942)]
    pair(m,drop('ear.L',feel,[.0155,.0170,.021,.0305,.032],Skin(NUT,gradient('#a76b50',axis=(0,0,1),lo=.945,hi=.992)),
               'ear.L',n=10,rings=11,cap=4))
    # 两对小手：从肩头和腰侧垂下来，越往下越圆，手心不贴肚皮
    for j,(pts,r,b) in enumerate([([(.148,-.055,.447),(.206,-.095,.396),(.244,-.148,.340),(.238,-.187,.300)],[.036,.052,.058,.049],'arm.L'),
                                  ([(.156,-.020,.325),(.210,-.064,.270),(.242,-.116,.220),(.234,-.150,.184)],[.038,.050,.054,.045],'arm.bl')]):
        hand = drop(f'hand{j}.L',pts,r,Skin(PAPER,gradient('#d9b189',axis=(0,0,-1),lo=-pts[1][2],hi=-pts[-1][2]+.045)),b,
                    n=10,rings=9,cap=4)
        pair(m,upright(melt(hand,body,.03,.4)))
    def reach(cw):
        # 先逐脚解算支撑高度，再给关键帧之间的转动留少量余量
        if cw.name!='faint':
            from kit.motion import _plant
            _plant(cw)
            if cw.name in ('walk','run','attack'):
                cw._exact_bones.update(('leg.L','leg.R','root'))
            margin = .0036 if cw.name in ('walk','run','attack') else .0019
            delta = cw.info.local_vec('root',(0,0,margin))
            for f in range(1,cw.span+2):
                rec = cw._slot('root',f)
                rec['l'] = tuple(np.asarray(rec['l'])+delta)
        else:
            # 砸地前后两帧之间身子转得快，中间会低一点点，先垫高半厘米
            for f in range(18,31):
                rec = cw._slot('root',f)
                delta = cw.info.local_vec('root',(0,0,.0085*np.sin((f-17)*np.pi/10) if f<27 else .0055))
                rec['l'] = tuple(np.asarray(rec['l'])+delta)
        if cw.name=='attack':
            for f in range(1,cw.span+2):
                k = np.sin(np.pi*(f-1)/cw.span)**4
                add_turn(cw,'head',f,(1,0,0),-13*k)
                for bone,s in [('arm.L',1),('arm.R',-1)]:
                    add_turn(cw,bone,f,(0,0,1),s*25*k)
        # 触角往前甩不超过二十来度，不会盖住眼睛
        if cw.name!='faint':
            for f in range(1,cw.span+2):
                for bone in ('ear.L','ear.R'):
                    hold(cw,bone,f,17)
        # 收身蓄力和起跳前蹲下的那几帧，上面一对手往外让开下面一对
        if cw.name in ('attack','happy','cast'):
            a,b = {'attack':(.08,.46),'happy':(.02,.27),'cast':(.05,.45)}[cw.name]
            for f in range(1,cw.span+2):
                k = np.clip(((f-1)/cw.span-a)/(b-a),0,1)
                k = np.sin(np.pi*k)**.7
                for bone,s in [('arm.L',1),('arm.R',-1)]:
                    add_turn(cw,bone,f,(0,1,0),-s*15*k)
        if cw.name in ('run','walk'):
            for f in range(1,cw.span+2):
                for bone,s in [('arm.L',1),('arm.R',-1)]:
                    add_turn(cw,bone,f,(0,1,0),-s*11)
        # 下面一对手跟着上面一对：往下收时一样多，往上举时只跟一半，两只手不会叠到一起
        for bone,s in [('L',1),('R',-1)]:
            def share(ax,an,s=s):
                tip = np.array([s*.075,-.125,-.14])
                up = float((np.cross(ax,tip)*np.sin(an)+ax*(ax@tip)*(1-np.cos(an)))[2]+tip[2]*(np.cos(an)-1))
                return 1.35-.9*smoothstep(-.02,.08,up)
            mimic(cw,'arm.b'+bone.lower(),'arm.'+bone,share)
    clip_tweak(m,reach)
    return tex_dense(m,{'hand*':.65,'ear*':.8,'shell':.87})

