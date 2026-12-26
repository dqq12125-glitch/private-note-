# 向阳朵，五瓣日轮、叶萼和两行分层长出的背叶
from kit import *
from mons.sunseed import footing
from mons._mon58 import calm, add_flat, upright
from kit.parts import _sweep_rings, _sphere_mesh, _wrap_part
from kit.face import VectorCanvas

GREEN, CREAM, INK = '#91bd4c', '#fff2bb', '#482520'
LEAF, RIB, HONEY, TAN = '#4f9445','#2d5230','#ffcf35','#ffd68c'
TAIL = [(0,.19,.244),(-.041,.317,.213),(-.107,.414,.204),
        (-.146,.512,.265),(-.154,.568,.376)]
TRIM = [(0,.081),(.122,.127),(.138,.254),(.118,.389),(.144,.444),
        (.177,.518),(.143,.572),(.071,.561),(.032,.572),(0,.572)]


def blade(m,name,p,vector,normal,width,bone,col=LEAF,both=False,gold=False,rings=None,steps=None,arch=.27,tip=.25):
    # 一圈圈菱圆截面构成向外拱的叶身，过了最宽处慢慢收，尖上不留硬角。叶脉按叶轴投影到正反两面
    p,d = np.array(p),np.array(vector)
    x = unit(np.cross(d,normal))
    n = unit(np.cross(x,d))
    steps = steps or (6 if width < .06 else 8)
    a = np.arange(steps)[:,None]*2*np.pi/steps
    loops = []
    for u,w in rings or [(.12,.47),(.35,.92),(.58,1),(.78,.72),(.92,.34)]:
        curve = arch*np.sin(np.pi*u)
        loops.append(p+d*u+width*(x*w*np.cos(a)+n*(curve+w*((.5 if gold else .35)*np.sin(a)+.17*np.cos(a)**2))))
    v,f,uv = _sweep_rings(loops)
    v[-2],v[-1] = p,p+d

    def veins(ctx,color):
        q = ctx.pos-p
        u = np.clip(q@d/(d@d),0,1)
        t = abs(q@x)
        # 花瓣根部深、尖上亮；叶子只在尖上提一点亮
        base = mix(color,'#ffe667' if gold else '#a4ce55',((.6 if gold else tip)*u)[:,None])
        if gold:
            base = mix(base,'#eda02a',(.75*(1-smoothstep(.2,.56,u)))[:,None])
        mid = t-.0056*np.clip(1.4-1.5*u,.12,1)
        if not gold and width>.04:
            side = abs(u-.28-.38*t/width)*np.linalg.norm(d)-.0035
            mid = np.minimum(mid,np.maximum(side,t-.69*width))
        return mix(base,'#a8581c' if gold else RIB,aa_mask(mid,.002)[:,None])
    part = Part(name,v,f,Skin(col,veins),bone=bone,uv=uv,dense=1.17)
    q = part.v-p
    add_flat(m,part,np.stack([q@x,q@unit(d)],1),both)


LONG = [(.12,.47),(.33,.92),(.53,1),(.74,.72),(.88,.34)]
SHORT = [(.18,.68),(.45,1),(.7,.76),(.87,.36)]      # 根埋在花心或者叶丛里的，省掉最里面那圈


def claw(name,p,d,bone):
    # 脚趾甲：从脚掌里往前伸的小圆锥，尖朝前，底下贴地压平
    p,d = np.array(p),np.array(d)
    x = unit(np.cross(d,(0,0,1)))
    up = np.cross(x,unit(d))
    a = np.arange(6)[:,None]*np.pi/3
    loops = [p+d*u+r*(x*np.cos(a)+up*np.sin(a)) for u,r in [(.05,.021),(.38,.0235),(.74,.015)]]
    v,f,uv = _sweep_rings(loops)
    v[-1] = p+d
    v[:,2] = np.maximum(v[:,2],.004)
    return strip_decal(Part(name,v,f,Skin('#ffe6a6'),bone=bone,uv=uv),bins=6)


def maple(m,p):
    # 尾巴尖是一整片五裂的叶子：照原画描的外形，中间高、两边往后兜
    pts = [(-.006,-.018),(.04,-.006),(.083,.017),(.1,.058,1),(.066,.06,1),(.095,.106),(.1,.144),(.085,.18,1),
           (.032,.127,1),(.038,.18),(.008,.234),(-.076,.279,1),(-.083,.205),(-.087,.162),(-.049,.12,1),
           (-.098,.147),(-.157,.155,1),(-.146,.108),(-.108,.066),(-.053,.044,1),(-.087,.04),(-.113,.004,1),(-.066,-.026)]
    leaf = Puff(pts,at=p,dir=(-.04,.17,1),face=(-.63,-.84,.06),thick=.042,rim=.01,puff_w=.05,cup=-.075,bend=-22)
    low = [(-.113,.004),(-.066,-.026),(0,-.018),(.083,.017),(.1,.058),(.05,.05),(0,.036),(-.053,.036)]
    skin = Skin(GREEN,leaf.fill('#78a441',low,alpha=.75),
                leaf.line(RIB,[(.004,-.005),(.006,.07),(.002,.14),(-.022,.198)],.0052),
                leaf.line(RIB,[(.002,.024),(-.03,.066),(-.092,.106)],.0044),
                leaf.line(RIB,[(.006,.04),(.03,.082),(.058,.122)],.0044))
    m.add(upright(leaf.part('fan',skin,bone='tail2',tris=292,voxel=.007)))


def leafy_tail(m,body,points,radii,col,belly,leaf,tris=303):
    path = Path([(*p,r) for p,r in zip(points,radii)])
    sk = Skin(col,tube_belly(belly,path,[(0,(0,0,-1)),(.54,(-.4,.34,-1)),(1,(-.62,.83,-.12))],width=68))
    tail = limb(body,points,r=radii,bones=['tail1','tail2'],skin=sk,tris=tris,voxel=.008,until=.07,reach=.013,name='tail')
    # 根部在躯干里面，保留内侧本身的法线
    tail.n = tail._clay.grad(tail.v)
    m.add(tail)
    p = np.array(points[-1])
    leaf(m,p-(0,0,.035))


def blossom(m):
    m.bone('ear.L','head',(0,-.247,.729),(0,-.24,.974))
    # 五瓣前后错开：正中往后仰，两侧往前伸；后面再垫两片短的，侧面看是一朵有厚度的花
    for j,(x,y,z,w,n) in enumerate([(0,.098,.218,.059,(0,-1,.3)),(.186,-.03,.15,.07,(-.48,-.74,.5)),
                                    (.268,-.075,.026,.054,(0,-.75,.66)),(.106,.196,.135,.07,(-.55,-.32,.8))]):
        for s in ([1] if j==0 else [1,-1]):
            blade(m,f'petal{j}{"LR"[s<0] if j else ""}',(0,-.213+.02*(j==3),.777),(s*x,y,z),
                  (s*n[0],*n[1:]),w,'ear.L',HONEY,gold=True,rings=SHORT,steps=6)
    core = _sphere_mesh((0,-.262,.787),.108,rings=5,segs=12,sy=.78,sz=.7)
    m.add(_wrap_part('heart',*core,Skin('#e8972a',gradient('#f5b936',axis=(0,0,1),lo=.755,hi=.83)),bone='ear.L'))
    for j,(x,y,z,dx,dy,dz) in enumerate([(.012,-.325,.762,.213,-.051,-.106),
                                        (.039,-.256,.762,.248,.045,-.041),
                                        (.021,-.225,.755,.146,.175,-.046)]):
        blade(m,f'calyx{j}.L',(x,y,z),(dx,dy,dz),(.38,-.82,.64),.055,'ear.L',both=True,rings=SHORT)
    blade(m,'center',(0,-.325,.764),(0,-.117,-.091),(0,-1,.49),.073,'ear.L',rings=SHORT,steps=6)
    # 后脑勺正中垂下一片，盖住花和头接的地方
    blade(m,'nape',(0,-.165,.782),(0,.14,-.145),(0,.62,.78),.068,'ear.L',rings=SHORT,steps=6)


def smile_eye(side=1,size=128):
    # 原画的眼睛：上边一道粗墨线，眼珠大到顶着上下边，只在外侧露一弯眼白；下边被脸颊托平，所以是笑着的
    cv = VectorCanvas(size,size,aa=4)
    s = 1. if side>=0 else -1.
    ball = cv.sd_ellipse(0,0,.8,.88)
    eye = cv.sub(ball,cv.sd_ellipse(-s*.06,-1.62,1.5,1.0),k=.05)
    cv.fill(eye,'#ffffff')
    cv.push_clip(eye)
    ix = -s*.1
    iris = cv.sd_ellipse(ix,.0,.6,.79)
    cv.fill(iris,'#45853f')
    cv.push_clip(iris)
    cv.fill(cv.sd_ellipse(ix,-.52,.56,.44),'#7dba4c',soft=.05)
    cv.fill(cv.sd_ellipse(ix,.0,.33,.42),'#2c5a33')
    cv.pop_clip()
    cv.stroke(iris,'#2c5130',width=.05)
    cv.fill(cv.sd_ellipse(ix-.2,.36,.23,.24),'#ffffff')
    cv.pop_clip()
    cv.stroke(eye,INK,width=.075)
    cv.stroke_curve([(-.8,.02),(-.66,.5),(-.3,.8),(0,.87),(.3,.8),(.66,.5),(.8,.02)],INK,w0=.17,w1=.17,taper=.35,samples=24)
    return cv.render()


def build():
    m=Mon('sunbloom',gait='quad',energy=.78,heaviness=1.13,ear_soft=.45,
          tail_wag=.53,habit='tail_wag',idle_sec=2.26,attack_style='lunge')
    quad_rig(m,hip=(0,.137,.278),chest=(0,-.126,.356),
             top=(0,-.252,.75),legs=(.136,-.151,.153,.253),tail=[TAIL[0],TAIL[2],TAIL[4]])
    c=Clay(k=.05)
    c.ell((0,.079,.271),(.193,.244,.175),bone='body',name='rump')
    c.ell((0,-.129,.285),(.188,.203,.196),bone='spine2',name='chest')
    c.ell((0,-.19,.392),(.139,.146,.175),bone='spine2',name='neck')
    c.ell((0,-.244,.581),(.201,.196,.188),bone='head',name='head')
    c.ell((0,-.314,.505),(.188,.147,.101),bone='head',name='chin')
    for side,y in [('fl',-.151),('bl',.153)]:
        b='leg.'+side
        thin = side == 'fl'
        c.ell((.133,y,.204),(.073 if thin else .083,.091,.155),bone=b,both=True,k=.035,name='hip.'+side)
        c.tube([(.136,y,.211),(.142,y+.006,.117),(.143,y-.01,.053)],r=[.064,.053,.054] if thin else [.074,.061,.061],
               bone=b,both=True,k=.022,name=b)
        c.ell((.144,y-.027,.045),(.068,.081,.045),bone=b,both=True,k=.021,name='foot.'+side)
        for j in range(-1,2):
            m.add(claw(f'toe{j}.'+side,(.144+j*.041,y-.078+.015*abs(j),.027),(j*.007,-.062,-.017),b),both=True)
    cream = np.asarray(rgb(CREAM))

    def under(ctx,col):
        # 下巴底下、肚子底下朝下的奶油色改成暖褐，不然背光处发灰
        on = 1-smoothstep(.03,.16,np.abs(np.asarray(col)-cream).max(1))
        neck = smoothstep(.505,.47,ctx.pos[:,2])*smoothstep(.36,.42,ctx.pos[:,2])
        t = np.maximum(.9*smoothstep(.12,.62,-ctx.nrm[:,2]),.7*neck)
        return mix(col,TAN,(on*t)[:,None])
    skin=Skin(GREEN,gradient('#699342',axis=(0,0,-1),lo=-.419,hi=0,alpha=.36),
              patch(CREAM,shape='front',c=(0,-.18,0),poly=smooth_poly(TRIM,sym=True),depth=.006,back_cut=-.08),
              patch(CREAM,c=(0,.01,.08),r=(.135,.31,.1),prim=[c.prim_id('chest'),c.prim_id('rump')]),
              under)
    body=m.add(c.build('body',skin,tris=1580,face=False,voxel=.01))
    face(m,body,style='bead',at=(0,-.412,.61),gap=.094,size=(.084,.102),pupil=INK,rim=INK,
         iris=GREEN,cheek=None,mouth=None,skin_col=GREEN,blink=False)
    eyes_paint(m,smile_eye)
    m.add(face_lids(m,body,(0,-.412,.61),size=(.114,.141),offset=.018,gap=.094,line_col=INK,skin_col=GREEN))
    lines=[('line',[(-.115,.018),(-.063,-.006),(0,-.014),(.063,-.006),(.115,.018)],.009,INK)]
    for s in [-1,1]:
        lines.extend([('line',[(s*.106,.022),(s*.117,.019),(s*.124,.014)],.006,INK),
                      ('line',[(s*.024,.034),(s*.034,.041)],.008,INK)])
    m.add(face_draw(body,(0,-.47,.519),lines,n=7))
    blossom(m)
    for i,(y,dy,dz,w) in enumerate([(-.062,.172,.156,.073),(.055,.192,.086,.057),(.143,.148,.036,.045)]):
        bone='body' if i else 'spine2'
        # 根从脊背表面找，两排在背脊上碰头
        root = np.array(c.surface((.03,y,.36),(0,.42,1) if i==0 else (.1,0,1))[0])-(0,.01*(i==0),.018)
        blade(m,f'back{i}.L',root,(.045,dy,dz),(1,-.8,.1),w,bone,both=True,rings=LONG if i==0 else SHORT)
        if i == 2:
            continue
        # 肋边的叶子从背脊根上垂下来，根和尖都落在身子表面，中间拱起来
        root,_ = c.surface((0,(-.022,.066)[i],.29),(.5,0,1))
        tip,out = c.surface((0,(.062,.147)[i],.285),(1,0,.04))
        blade(m,f'side{i}.L',np.array(root)-.006*out,np.array(tip)+.028*out-root,(1,-.5,.7),(.053,.049)[i],
              bone,both=True,rings=SHORT,arch=.62)
    # 正中一片立在两排中间，从背后看脊梁上不露空
    root = np.array(c.surface((0,.01,.36),(0,.42,1))[0])-(0,.004,.02)
    blade(m,'spine',root,(0,.13,.165),(0,-1,.3),.058,'spine2',rings=SHORT)
    leafy_tail(m,body,TAIL,[.088,.079,.061,.044,.022],GREEN,CREAM,maple)
    clip_tweak(m,footing)
    calm(m,faint=16,cast=15)
    return tex_dense(m,{'back*':1.25,'spine':1.2,'side*':1.2,'calyx*':1.25,'center':1.25,'nape':1.1,'petal*':1.2,'heart':.7,'tail':.79,'fan':1})
