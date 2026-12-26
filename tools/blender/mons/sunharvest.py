# 丰收日葵，层叠的火焰鬃毛、金冠、琥珀眼和随胸口弯曲的五角星
from kit import *
from mons.sunseed import footing
from kit.parts import _extrude_poly, _wrap_part, _sphere_mesh
from mons._mon58 import calm, upright
from mons.sunbloom import blade, leafy_tail, INK, SHORT

GREEN, PALE, GOLD = '#4a8d46','#ffe094','#ffb337'
TAIL = [(0,.104,.224),(-.062,.222,.177),(-.156,.325,.16),
        (-.258,.41,.214),(-.303,.464,.358)]
BIB = [(0,.084),(.126,.12),(.155,.245),(.13,.373),(.098,.462),
       (.101,.489),(.078,.516),(0,.533)]
LONG = [(.12,.47),(.32,.92),(.52,1),(.72,.72),(.87,.34)]      # 叶尖收得长一点，近看是尖的
EMBER, CORE = '#fb8f26','#ffcf42'
# 火苗：中线的点（根到尖）、粗细、正面朝哪、要不要左右各一条。前排照原画的外形，后面几排往后往上卷，把后脑勺盖严
FLAMES = [([(-.01,-.06,.7),(-.065,-.045,.8),(-.05,-.025,.905),(.034,-.05,1.014)],(.1,.092,.052,.005),(0,-1,0),0),
          ([(.06,-.07,.72),(.098,-.065,.8),(.07,-.05,.905)],(.055,.036,.005),(0,-1,0),0),
          ([(.1,-.06,.69),(.15,-.055,.77),(.165,-.035,.85),(.135,-.05,.955)],(.07,.058,.034,.005),(.45,-1,0),1),
          ([(.13,-.05,.64),(.205,-.035,.685),(.24,-.005,.76),(.225,-.018,.868)],(.065,.052,.03,.005),(.8,-.8,0),1),
          ([(.13,-.03,.59),(.196,-.01,.585),(.235,.015,.62),(.252,.005,.71)],(.055,.045,.028,.005),(1,-.6,0),1),
          ([(.12,-.02,.56),(.17,.01,.53),(.224,.03,.552)],(.045,.03,.005),(1,-.4,.3),1),
          ([(.02,0,.7),(.03,.07,.78),(-.005,.115,.87),(-.05,.09,.965)],(.09,.07,.042,.005),(0,1,.5),0),
          ([(.08,.02,.66),(.13,.09,.715),(.15,.145,.785),(.125,.15,.872)],(.075,.06,.036,.005),(.7,.7,.1),1),
          ([(0,.04,.6),(-.015,.118,.63),(-.01,.18,.705),(.034,.186,.815)],(.085,.07,.046,.005),(0,1,-.2),0),
          ([(.08,.02,.585),(.128,.08,.56),(.176,.115,.572),(.204,.115,.634)],(.062,.052,.034,.005),(.6,.9,-.2),1),
          ([(0,.03,.55),(0,.085,.495),(0,.1,.405)],(.065,.045,.005),(0,1,.2),0),
          ([(.06,.03,.55),(.095,.07,.51),(.12,.09,.442)],(.045,.03,.005),(.6,1,.2),1)]


def mane(m):
    # 整团火是一块连着的黏土：火苗从火团里长出来，侧面、背面都没有硬片子
    c = Clay(k=.03)
    c.ell((0,-.05,.7),(.14,.1,.1),bone='head')
    c.ell((0,-.0,.61),(.17,.09,.12),bone='head')
    rows = []
    for way,r,out,both in FLAMES:
        for s in ([1,-1] if both else [1]):
            pts = [(s*x,y,z) for x,y,z in way]
            c.tube(pts,r=list(r),bone='head',k=.011)
            line = catmull(np.array(pts,float),65)
            tan = unit(np.gradient(line,axis=0))
            side = unit(np.cross(tan,np.array((s*out[0],*out[1:]),float)))
            rows.append((line,side,np.cross(side,tan),np.interp(np.linspace(0,1,65),np.linspace(0,1,len(r)),r)))

    part = c.build('mane',None,tris=1080,face=False,voxel=.0065,sym=False,glow=.7,curv_w=1.3)
    # 尖上最靠外的那个点拉到真的尖上
    for line,*_ in rows:
        t = unit(line[-1]-line[-10])
        near = np.where(np.linalg.norm(part.v-line[-1],axis=1)<.04)[0]
        if len(near):
            i = near[np.argmax((part.v[near]-line[-1])@t)]
            part.v[i] = line[-1]+t*.006
            part.n[i] = t
    # 每个点离「黄变橙」的那条线还有多远：每条火苗朝外那一面有一个尖尖的黄芯，两边和尖上是橙的，根上全黄连成一团。
    # 颜色只跟这一个数走，整团火共用贴图上一条窄窄的色带，没有接缝，文件也小
    heat = np.full(len(part.v),.5)
    for i,(line,side,face,_) in enumerate(rows):
        j = np.where(part.prim==i+2)[0]
        k = np.linalg.norm(part.v[j][:,None]-line[None],axis=2).argmin(1)
        d = unit(part.v[j]-line[k])
        lat = abs((d*side[k]).sum(1))
        top = np.where((d*face[k]).sum(1)>-.2,1.02*(1-lat/1.02),0)
        heat[j] = np.maximum(top,.36)-k/64
    # 沿着面匀一遍，黄芯的边才顺
    e = np.vstack([part.f[:,[0,1]],part.f[:,[1,2]],part.f[:,[2,0]]])
    e = np.vstack([e,e[:,::-1]])
    for _ in range(1):
        near = np.bincount(e[:,0],heat[e[:,1]],len(heat))/np.maximum(np.bincount(e[:,0],minlength=len(heat)),1)
        heat = .5*heat+.5*near
    part.uv = np.stack([heat,0*heat],1)

    def fire(ctx,col):
        u = ctx.uv[:,0]
        col = mix(rgb(EMBER)*np.ones_like(col),CORE,smoothstep(-.02,.02,u)[:,None])
        return mix(col,'#f57a1e',smoothstep(-.42,-.62,u)[:,None])
    part.skin = Skin(CORE,fire,glow=.62)
    part.skin.shade = 0
    part._flat = np.stack([heat,.14*part.v[:,2]],1)
    tri = part.v[part.f],part._flat[part.f]
    size = np.linalg.norm(np.cross(tri[0][:,1]-tri[0][:,0],tri[0][:,2]-tri[0][:,0]),axis=1).sum()
    a,b = tri[1][:,1]-tri[1][:,0],tri[1][:,2]-tri[1][:,0]
    part.dense = .34/np.sqrt(size/abs(a[:,0]*b[:,1]-a[:,1]*b[:,0]).sum())
    lift = .85*smoothstep(.72,.95,part.v[:,2])
    part.w = {'head':1-lift,'ear.L':lift}
    m.add(upright(part))


def crown(m):
    # 一圈真的王冠：前面三个尖，后面藏在火里只留矮边
    deg = np.array([0,19,38,57,76,106,143,180,217,254,284,303,322,341])
    top = np.array([.092,.06,.03,.045,.06,.03,.024,.024,.024,.03,.06,.045,.03,.06])
    a = np.radians(deg)
    o = np.array((0,-.222,.694))
    ax = unit(np.array((0,-.07,1.)))
    fw = unit(np.array((0,-1,0))-ax*(ax@(0,-1,0)))
    sd = np.array((1.,0,0))

    def ring(r,h):
        r = r*(1+2.1*np.maximum(h,0))
        return o+(sd*np.sin(a)[:,None]+.92*fw*np.cos(a)[:,None])*r[:,None]+ax*h[:,None]
    one = np.ones(len(a))
    loops = [ring(.047*one,-.03*one),ring(.058*one,-.03*one),ring(.058*one,top),ring(.047*one,top-.004)]
    n = len(a)
    v = np.vstack(loops)
    f = [[i*n+j,i*n+(j+1)%n,((i+1)%4)*n+(j+1)%n,((i+1)%4)*n+j] for i in range(4) for j in range(n)]

    def gild(ctx,col):
        q = ctx.pos-o
        h,x,y = q@ax,q@sd,q@fw
        col = mix(col,'#e08a28',(1-smoothstep(.049,.054,np.hypot(x,y/.92)/(1+2.1*np.maximum(h,0))))[:,None])
        rim = np.interp(np.degrees(np.arctan2(abs(x),y/.92)),deg[:8],top[:8])
        col = mix(col,'#e39a2e',smoothstep(.012,.045,x)[:,None])
        col = mix(col,'#ffe07a',(aa_mask(abs(h-.028)-.011,.004)*aa_mask(abs(x+.03)-.011,.004))[:,None])
        line = np.maximum(aa_mask(abs(h-.012)-.0028,.002),aa_mask(rim-.007-h,.002))
        col = mix(col,'#8a4a1a',np.maximum(line,aa_mask(h+.006,.002))[:,None])
        gem = lambda k: aa_mask((abs(x)/(.0165*k)+abs(h-.045)/(.024*k)-1)*.012,.002)*(y>0)
        return mix(mix(col,'#a8481e',gem(1)[:,None]),'#ff9a2b',gem(.62)[:,None])
    m.add(Part('crown',v,f,Skin('#fbbf36',gild),bone='head',sharp=40,dense=1.5,line=1.25))
    for j,i in enumerate([0,4]):
        p = loops[2][i]+ax*.008
        m.add(strip_decal(_wrap_part(f'bead{j}.L',*_sphere_mesh(p,(.0125,.0115)[j],rings=3,segs=6),
                                     Skin('#ffe07a'),bone='head'),bins=4),both=j>0)


def crest(m):
    m.bone('ear.L','head',(0,-.065,.595),(0,-.028,.963))
    mane(m)
    # 眉边两对细长的叶子像耳朵一样往后撇，不挡住火和王冠
    for j,(p,d,w) in enumerate([((.074,-.226,.68),(.092,.112,.118),.041),
                                 ((.112,-.172,.664),(.128,.128,.07),.039)]):
        blade(m,f'brow{j}.L',p,d,(.62,-.8,.45),w,'head',col='#4f9347',both=True,tip=.3,rings=LONG)
    crown(m)


def bouquet(m,p):
    # 尾巴尖：三片大叶、两片垫底的小叶，照原画的长短和朝向
    for j,(a,b,w,k) in enumerate([(-.098,.255,.062,0),(-.168,.112,.053,.035),(.078,.152,.041,.012),
                                  (-.118,-.02,.03,.02),(.088,.028,.031,.02)]):
        blade(m,'fan'+str(j),p,(a*.75-.63*k,-a*.66-.84*k+.02,b),(-.63,-.84,.04),w,'tail2',
              col='#5a9a49' if j<3 else '#3f8244',tip=.42 if j<3 else .1,rings=LONG if j==0 else SHORT,steps=6)


def badge(m,body):
    a = np.arange(10)*np.pi/5
    r = np.tile([.079,.041],5)
    v,f,uv = _extrude_poly(np.stack((r*np.sin(a),r*np.cos(a)),1),thick=.016,bevel=.004,dome=.018)
    v = np.stack((v[:,0], -v[:,2], .326+v[:,1]),1)
    skin = Skin('#ee9123',facet_tone(hi='#ffcf45',lo='#ac481a',up=.76,down=.43,amt=(.8,.76),soft=.04))
    # 同一个角的内外顶点借同一块皮肤的权重
    pts = v.copy()
    pts[:,1] = 0
    p,n,ok = body._clay.surface(pts,np.tile((0,-1,0),(len(pts),1)))
    v[:,1] += p[:,1]-.007
    nearest = np.argsort(np.linalg.norm(p[:,None]-body.v[None,:],axis=2),axis=1)[:,:4]
    weights = {b:w[nearest].mean(1) for b,w in body.w.items()}
    # 描边画在肚皮上，不用浮在外面的那一圈，斜着看不会和星星脱开
    m.add(Part('star',v,f,skin,uv=uv,w=weights,sharp=34,dense=1.17,line=0))


def grin(m,body):
    face(m,body,style='bead',at=(0,-.291,.623),tilt=20,gap=.085,size=(.093,.102),
         iris=GOLD,pupil=INK,rim=INK,mouth=None,cheek=None,skin_col=GREEN,blink=False)
    eyes_paint(m,iris='#e68321',pupil='#683413',rim=INK,iris_r=.68,look=(-.08,-.052),
               cut=.44,slope=.78,line=.145)
    m.add(face_lids(m,body,(0,-.291,.623),tilt=20,size=(.116,.132),offset=.014,gap=.085,line_col=INK,skin_col=GREEN))
    marks=[('fill',[(-.112,.023),(0,-.004),(.112,.023),(.078,-.036),(0,-.052),(-.078,-.036)],INK),
           ('fill',[(-.086,.007),(0,-.011),(.087,.007),(.055,-.032),(0,-.044),(-.055,-.032)],'#883a37'),
           ('fill',[(-.063,-.03),(-.03,-.019),(.023,-.017),(.065,-.031),(0,-.045)],'#fa8880'),
           ('line',[(-.116,.021),(-.068,.006),(0,-.003),(.068,.006),(.116,.021)],.008,INK)]
    for s in [-1,1]:
        marks.extend([('line',[(s*.108,.025),(s*.117,.023),(s*.125,.016)],.007,INK),
                      ('line',[(s*.021,.029),(s*.028,.039),(s*.036,.041)],.008,INK),
                      ('fill',[(s*.051,-.001),(s*.075,.005),(s*.064,-.012)],'#fffced')])
    m.add(face_draw(body,(0,-.372,.527),marks,n=9,offset=.0035))
    # 嘴角和眼片的透明边缘收进脸内，斜后方看不到贴片反面
    for part in m.parts:
        if part.name in ('mouth','eye.L','eye.R'):
            edge = np.max(abs(part.img_uv-.5),axis=1)>.499
            part.v[edge] -= part.n[edge]*.0045


def build():
    m=Mon('sunharvest',gait='biped',energy=.86,heaviness=1.17,arms_wide=True,
          habit='look',idle_sec=2.2,ear_soft=.36,tail_wag=.46,attack_style='swipe',punch=True)
    m.bone('body',None,(0,.048,.165),(0,-.004,.369))
    m.bone('spine2','body',(0,-.004,.369),(0,-.093,.503))
    m.bone('head','spine2',(0,-.093,.503),(0,-.131,.732))
    m.bone('arm.L','spine2',(.129,-.079,.405),(.202,-.219,.276),both=True)
    m.bone('leg.L',None,(.163,.007,.246),(.175,-.031,0),both=True)
    m.bone('tail1','body',TAIL[0],TAIL[2])
    m.bone('tail2','tail1',TAIL[2],TAIL[4])
    c=Clay(k=.037)
    c.bean([(.052,0,0,.022),(.2,.196,.209),(.291,.179,.187,-.018),
            (.413,.142,.144,-.062),(.497,.122,.133,-.096),(.636,0,0,-.121)],
           bones=['body','spine2','head'],name='torso')
    c.ell((0,-.13,.59),(.173,.169,.161),bone='head',name='head')
    c.ell((0,-.236,.531),(.161,.122,.084),bone='head',name='snout')
    c.ell((0,-.268,.558),(.089,.085,.046),bone='head',name='nose',k=.025)
    c.ell((.163,.015,.184),(.09,.115,.151),bone='leg.L',name='hip.L',k=.027,both=True)
    c.tube([(.173,.023,.17),(.18,.027,.096),(.175,-.018,.051)],r=[.076,.06,.058],
           bone='leg.L',name='leg.L',both=True)
    c.ell((.175,-.058,.038),(.073,.096,.038),bone='leg.L',name='foot.L',both=True)
    for j in range(-1,2):
        c.ell((.175+j*.044,-.136+.021*abs(j),.026),(.027,.054,.026),
              bone='leg.L',name=f'toe{j}.L',both=True,k=.008)
    # 以嘴角为起点沿两腮包到下巴，侧面不依赖法线朝向
    def cheek(ctx,col):
        x,y,z = ctx.pos.T
        upper = .543+.036*smoothstep(.038,.12,abs(x))
        side = (y+.337)/.191
        h = (z-.495)/(upper-.495)
        mask = aa_mask(np.hypot(side,h)-1,.035)
        return mix(col,PALE,mask[:,None])

    def crest_glow(ctx,col):
        # 王冠后面那一小块头顶也是火的颜色，从王冠的缺口看过去不露绿
        x,y,z = ctx.pos.T
        return mix(col,CORE,(aa_mask(abs(x)-.085,.004)*aa_mask(.7-z,.004)*aa_mask(-.232-y,.004))[:,None])

    skin=Skin(GREEN,gradient('#307047',axis=(0,0,-1),lo=-.36,hi=.0,alpha=.42),
              cheek,
              patch(PALE,shape='front',c=(0,-.088,0),poly=smooth_poly(BIB,sym=True),depth=.01),
              crest_glow,
              patch('#6e3b18',shape='front',c=(0,-.12,0),depth=.01,
                    poly=[(r*np.sin(k*np.pi/5),.326+r*np.cos(k*np.pi/5)) for k in range(10) for r in [(.095,.0485)[k%2]]]),
              patch('#ffbb37',shape='front',c=(0,-.225,0),depth=.034,
                    poly=[(-.056,.731),(0,.65),(.056,.731)]),
              strokes('#275630',[[ (.151,-.13,.055),(.15,-.155,.031),(.151,-.17,.012)],
                                  [(.198,-.13,.055),(.199,-.155,.031),(.198,-.17,.012)]],
                      w=.004,depth=.06))
    body=m.add(c.build('body',skin,tris=1300,face=False,voxel=.009))
    # 掌尖分三瓣，前挥时随整条前臂出去
    hand=Clay(k=.025)
    hand.tube([(.117,-.072,.412),(.17,-.118,.355),(.191,-.18,.303)],
              r=[.052,.056,.05],bone='arm.L')
    for j in range(-1,2):
        hand.tube([(.191+j*.028,-.192,.302),(.198+j*.039,-.245+.017*abs(j),.243+.01*abs(j))],
                  r=[.029,.009],bone='arm.L',k=.009)
    m.add(strip_decal(hand.build('arm.L',Skin(GREEN),tris=164,face=False,voxel=.006,sym=False),bins=8),both=True)
    grin(m,body)
    crest(m)
    badge(m,body)
    # 背上三级叶子往两边斜着张开，最上面那对最大，往下一级比一级短、越来越平
    for j,(z,d,w) in enumerate([(.405,(.165,.19,.165),.065),(.362,(.15,.168,.055),.049),(.318,(.116,.13,-.02),.041)]):
        root,_ = c.surface((.05,-.05,z),(.12,1,0))
        blade(m,f'back{j}.L',np.array(root)-(0,.022,0),d,(.75,-.85,.2),w,'spine2' if j==0 else 'body',
              col='#559647',both=True,rings=LONG if j==0 else SHORT,steps=6,tip=.42)
    leafy_tail(m,body,TAIL,[.108,.091,.071,.045,.023],GREEN,PALE,bouquet,tris=250)
    # 只有蓄力和呼吸时火焰单独起伏，疾跑和挥臂时随头转动
    def blaze(cw):
        if cw.name not in ('idle','cast','happy'):
            cw._data.pop('ear.L',None)
    clip_tweak(m,blaze)
    clip_tweak(m,footing)

    def step(cw):
        # 走路脚尖最低的那一下再留一点余量
        if cw.name == 'walk':
            for f in range(1,cw.span+2):
                rec = cw._slot('root',f)
                rec['l'] = tuple(np.asarray(rec['l'])+cw.info.local_vec('root',(0,0,.0009)))
    clip_tweak(m,step)
    calm(m,faint=13,cast=14)
    return tex_dense(m,{'fan*':1.25,'brow*':1.3,'arm*':.72,'tail':.76,'back*':1.25})
