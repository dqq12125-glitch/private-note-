# 灯壳蟹。铜灯随甲壳一起倾斜，灯帽有挂环，灯焰与额火同色。
from kit import *
from mons._swim44 import X, Y, Z, clips, P, _settle, _key_at_bones
from mons._mon54 import Fire, rings_part, tube_ring, taper

ORANGE, CREAM, INK = '#ff8150', '#ffe3d4', '#4d2016'
BRASS = '#c88632'


def tilt(deg):
    # 甲壳往后仰：局部的（横、沿背、出背）三个方向在身上朝哪
    c,s = np.cos(np.radians(deg)),np.sin(np.radians(deg))
    return np.array([(1,0,0),(0,c,s),(0,-s,c)])


def cap(m,center,radii,border,skin,rim,steps=32,rows=10):
    # 轨道茧（orbitpod.py）在用的旧盖沿，别改；灯壳蟹、灯塔蟹用下面的 carapace。
    # 球冠前沿抬高让出颈口。包边和盖沿共用一条闭合曲线，向内卷到腹甲里。
    a = 2*np.pi*np.arange(steps)/steps
    limit = border(np.cos(a))
    def section(angle,scale):
        return center+np.stack([np.cos(a)*np.sin(angle),np.sin(a)*np.sin(angle),np.cos(angle)],1)*radii*scale
    # 从正前方开始绕，方便给左右一对附件定位
    a -= np.pi/2
    def rings(name,profiles,top,bottom,paint):
        v,f = [top],[]
        for j,points in enumerate(profiles):
            v.extend(points)
            for i in range(steps):
                b = 1+j*steps+i
                c = 1+j*steps+(i+1)%steps
                f.append([0,b,c] if j==0 else [b-steps,b,c,c-steps])
        b = len(v)-steps
        for i in range(steps):
            f.append([len(v),b+(i+1)%steps,b+i])
        v.append(bottom)
        part = Part(name,v,f,skin=paint,bone='body')
        m.add(part)
    top = np.asarray(center)+(0,0,radii[2])
    low = np.asarray(center)-(0,0,radii[2]*.35)
    rings('dome',[section(limit*t,1) for t in np.linspace(1/rows,1,rows)],top,low,skin)
    # 内侧用一圈向下收的斜面封口，避免从后面看到空心
    profiles = [section(limit+d,k) for d,k in [(-.105,.96),(-.08,1.015),(-.02,1.053),(.072,1.046),(.116,.975)]]
    rings('rim',profiles,np.asarray(center)+(0,0,.055),low-(0,0,.014),rim)


def carapace(m,center,radii,border,skin,rim,thick,M=np.eye(3),low=.35,steps=28,rows=7,segs=6,out=.35,skirt=False,under=None):
    # 球冠加一圈圆管盖沿。border 管每个方向盖到多低，圆管就沿着那条边走。
    # 两侧盖沿拐弯的地方（离正前方六七十度）分得密一点，拐角才圆；左右对称
    g = np.linspace(0,np.pi,1001)
    s = np.cumsum(1+1.2*np.exp(-((np.degrees(g)-68)/24)**2))
    a = np.interp(np.linspace(s[0],s[-1],steps//2+1),s,g)
    a = np.r_[a,2*np.pi-a[-2:0:-1]]
    limit = border(np.cos(a))
    a -= np.pi/2                 # 从正前方开始绕，方便给左右一对附件定位
    def section(angle):
        # 过了最宽的地方不再往里收，直着垂下来一截裙边，裹住腰
        g = np.minimum(angle,np.pi/2) if skirt else angle
        w = 1-.1*(angle-g)
        q = np.stack([np.cos(a)*np.sin(g)*w,np.sin(a)*np.sin(g)*w,np.cos(g)-(angle-g)],1)*radii
        return center+q@M.T
    top = center+M@(0,0,radii[2])
    m.add(rings_part('dome',[section(limit*t) for t in np.linspace(1/rows,1,rows)],skin,
                     lo=top,hi=center-M@(0,0,radii[2]*low),ends='l' if under else 'lh'))
    edge = section(limit)
    if under:                    # 底面单独一块，一个平色，几乎不占贴图；从脖子边上的口子看进去是暗的
        p = rings_part('under',[edge],under,hi=center-M@(0,0,radii[2]*low),ends='h')
        m.add(p)
    away = unit(edge-center)
    p = tube_ring('rim',edge+away*thick*out,thick,rim,segs=segs)
    # uv.u = 沿盖沿离正前方多远（左右一样），卡扣按真长度画，不会被拉长
    d = np.linalg.norm(np.roll(edge,-1,0)-edge,axis=1)
    s = np.r_[0,np.cumsum(d)[:-1]]
    p.uv = np.stack([np.repeat(np.minimum(s,d.sum()-s),segs),np.tile(np.arange(segs)/segs,steps)],1)
    m.add(p)


def coat(center,radii,adult,M=np.eye(3)):
    # 用球面上最接近的两个甲片中心算缝线，每片上沿一条金边。
    # 灯壳蟹：正中一块六角，外面六块直接到盖沿；灯塔蟹大一号，多一圈
    seeds = [(0,0,1)]
    for elev,num,shift in ([(47,6,0),(7,8,0)] if adult else [(21,6,0)]):
        e = np.radians(elev)
        for a in np.arange(num)*2*np.pi/num+shift:
            seeds.append((np.sin(a)*np.cos(e),np.cos(a)*np.cos(e),np.sin(e)))
    seeds = np.array(seeds)
    up = seeds@M.T[:,2]
    def paint(ctx,col):
        q = unit(((ctx.pos-center)@M)/radii)
        score = q@seeds.T
        idx = score.argmax(1)
        d = np.partition(-score,1,axis=1)
        edge = (d[:,1]-d[:,0])*(.222 if adult else .17)
        z = q@M.T[:,2]
        t = np.clip((z-up[idx]+(.31 if adult else .42))*(1.51 if adult else 1.15),.03,1)[:,None]
        col = mix('#b4441e' if adult else '#a06428','#ff9629' if adult else '#e2a83f',t)
        gloss = aa_mask(edge-.022,.006)[:,None]*np.maximum(0,t-.36)
        col = mix(col,'#ffc454' if adult else '#ffdc70',gloss)
        col = mix(col,'#71301c' if adult else '#6b3515',aa_mask(edge-.0065,.0035)[:,None])
        if adult:
            for ang in np.arange(8)*np.pi/4:
                for sign in (-1,1):
                    phi=ang+sign*.274
                    for h in (.355,-.075):
                        r=np.sqrt(1-h*h)
                        dist=np.linalg.norm(q-[np.sin(phi)*r,np.cos(phi)*r,h],axis=1)
                        col=mix(col,'#672f21',aa_mask(dist-.039,.009)[:,None])
                        col=mix(col,'#ffbc60',aa_mask(dist-.019,.008)[:,None])
        return col
    return Skin(BRASS,paint)


def cheeks(half,at,flat,rad,prim,soft=.003,color=CREAM):
    # 脸上的浅色：按「转过多少度、多高」围着头画，侧脸的边才是干净的一条弧线。
    # 从正面投影的话，边正好落在最侧面，会被拉成一片毛糙的影子
    poly = smooth_poly([(np.radians(q[0])*rad,)+tuple(q[1:]) for q in half],sym=True)
    def paint(ctx,col):
        from kit.paint import _sd_poly2d
        x,y,z = ctx.pos.T
        u = np.arctan2(x,(at-y)*flat)*rad
        d = _sd_poly2d(u.astype(np.float32),z.astype(np.float32),poly)
        return mix(col,color,(aa_mask(d,soft)*np.isin(ctx.prim,prim))[:,None])
    return paint


def calm(body,c,r,z,k=.85):
    # 肚皮正面的法线换成一整个椭球的：明暗交界才是一条顺的弧线，不会一块一块
    q = (body.v-np.array(c))/np.array(r)
    n = unit(q/np.array(r))
    w = smoothstep(z[0],z[1],body.v[:,2])*(1-smoothstep(z[2],z[3],body.v[:,2]))
    w = w*smoothstep(.15,.6,-n[:,1])*k
    body.n = unit(body.n*(1-w[:,None])+n*w[:,None]).astype(np.float32)


def posts(add,r,lo,hi,w,skin,ph=.785):
    # 灯罩四根立柱：细长的小方条，两头埋进灯座和灯帽
    for i in range(4):
        a = ph+i*np.pi/2
        o = np.array((np.cos(a),np.sin(a),0))
        t = np.array((-np.sin(a),np.cos(a),0))
        sq = np.array([o*(r-w)-t*w,o*(r+w)-t*w,o*(r+w)+t*w,o*(r-w)+t*w])
        add(rings_part('post'+str(i),[sq+(0,0,lo),sq+(0,0,hi)],skin))


def lantern(m,at,lean,size=1.,turn=0.):
    # 局部轴：高从灯座底量起。灯罩单独一块，自己发光；画的火苗每面一朵。turn 把四面转开一点，正面侧面斜面都看得到火苗
    c,s = np.cos(lean),np.sin(lean)
    rot = np.array([(1,0,0),(0,c,s),(0,-s,c)])
    at = np.array(at,float)
    def add(part):
        part.v = part.v*size@rot.T+at
        m.add(part)
    def brass(ctx,col):
        h = ((ctx.pos-at)@rot)[:,2]/size
        x = ((ctx.pos-at)@rot)[:,0]/size
        col = mix('#a86c28','#e0a63f',(smoothstep(-.03,.03,h)*(1-smoothstep(.03,.13,h))+smoothstep(.155,.225,h))[:,None])
        col = mix(col,'#ffd873',aa_mask(np.hypot(x+.045,(h-.197)*1.2)-.02,.012)[:,None])
        for q in (.004,.176):
            col = mix(col,'#7a451b',aa_mask(abs(h-q)-.0035,.002)[:,None])
        return col
    def glass(ctx,col):
        x,y,h = ((ctx.pos-at)@rot/size).T
        w = ((np.arctan2(y,x)+np.pi/2-turn+np.pi/4)%(np.pi/2)-np.pi/4)*.073
        t = (h-.03)/.122
        col = mix('#fff2c0','#ffd27a',smoothstep(.15,.6,t)[:,None])
        col = mix(col,'#ffac4c',smoothstep(.62,.98,t)[:,None]*.9)
        # 火苗：圆肚子往上收成歪尖，外圈橙、里面淡黄
        def drop(top,wid,base):
            u = np.clip((h-base)/(top-base),0,1)
            half = wid*np.where(u<.3,np.sqrt(np.clip(1-((u-.3)/.3)**2,0,1)),1-((u-.3)/.7)**1.25)
            return np.maximum(abs(w-.012*u*u+.004*np.sin(u*6))-half,np.maximum(h-top,base-h))
        col = mix(col,'#ea7430',aa_mask(drop(.137,.027,.036),.003)[:,None])
        col = mix(col,'#ffb347',aa_mask(drop(.125,.0195,.0425),.003)[:,None])
        return mix(col,'#fff7c8',aa_mask(drop(.093,.0125,.0455),.003)[:,None])
    skin = Skin(BRASS,brass)
    add(lathe_part('lampfoot',skin,[(-.045,0),(-.04,.086),(-.006,.093),(.018,.092),(.032,.074),(.033,0)],segs=14))
    lamp = lathe_part('lampglass',Skin('#ffd27a',glass,shade=0),[(.028,0),(.028,.069),(.156,.069),(.156,0)],segs=14)
    lamp.glow = .8
    add(lamp)
    posts(add,.074,.02,.16,.0075,Skin('#b77e30'),.785+turn)
    add(lathe_part('lampcap',skin,[(.15,0),(.151,.09),(.158,.097),(.172,.096),(.179,.087),(.204,.072),(.226,.04),
                                   (.236,.016),(.237,0)],segs=14))
    # 挂环内外都是封闭的圆管
    a = np.arange(14)*np.pi/7
    add(tube_ring('handle',np.stack([.031*np.cos(a),0*a,.266+.031*np.sin(a)],1),.0115,Skin(BRASS),segs=6))


def paddle(m,adult=False):
    def swim(p,u):
        t = 2*np.pi*u
        a = 10 if adult else 30
        p.lean(a,(0,0,.39))
        p('body',(Y,4*np.sin(t)))
        p('head',(X,-a*(.72 if adult else .25)+3*np.sin(t)))
        p('tail1',(Z,25*np.sin(t-.64)),(X,-a*.65))
        for side,sg in [('L',1),('R',-1)]:
            p('leg.b'+side.lower() if adult else 'leg.'+side,(X,39+sg*19*np.cos(t)))
            p('leg.f'+side.lower() if adult else 'arm.'+side,
              (Y,-sg*(49+22*np.cos(t))),(X,-9+33*np.sin(t)))
    def adjust(cw):
        if cw.name=='swim':
            return
        n = cw.span
        for f in range(1,n+2):
            u=(f-1)/n
            h=np.sin(np.pi*u)**2
            t=2*np.pi*u
            p=P(cw,f)
            if cw.name=='faint':
                continue
            if cw.name in ('attack','cast','happy','hit'):
                k = np.interp(u,[0,.28,.55,.69,1],[0,-.24,1,.76,0]) if cw.name=='attack' else h
                a = {'attack':12,'cast':-8,'happy':-6,'hit':-13}[cw.name]*k
                p('body',(X,a),scale=1,loc=(0,0,0))
                p('head',(X,-a*.6),(Z,7*np.sin(t)))
                for side,sg in [('L',1),('R',-1)]:
                    if not adult:
                        p('arm.'+side,(Y,-sg*(28 if cw.name=='attack' else 81)*k),(X,-58*k))
                    else:
                        p('leg.f'+side.lower(),(X,(-48 if sg==1 else -15)*k),loc=(0,0,0),scale=1)
                        p('leg.b'+side.lower(),(X,8*k),loc=(0,0,0),scale=1)
                p('root',loc=(0,-.17*k if cw.name=='attack' else 0,0),scale=1)
            if cw.name=='idle':
                p('head',(Z,(22 if adult else 34)*np.sin(t)),(X,3*np.sin(t*2)))
            p('tail1',(Z,-19*np.sin(t)),(X,4*np.sin(t*2)))
            p('crest',(Y,7*np.sin(2*t)),scale=(1.,1+.065*np.sin(3*t),1.))
        keys=list(range(1,n+2))
        def floor(u):
            if cw.name=='happy':
                return .002+.15*max(0,1-((u-.53)/.29)**2)
            return {'attack':.0035,'run':.0052,'walk':.005,'faint':.0028}.get(cw.name,.001)
        _settle(cw,keys,floor)
        if cw.name in ('idle','attack','cast','hit','happy'):
            for b in cw._data:
                if not b.startswith(('prop.','lid.')):
                    for f in keys:
                        cw._slot(b,f)
            count=14 if cw.name=='idle' else 10
            _key_at_bones(cw, sorted({1+round(n*i/count) for i in range(count+1)}))
        cw._exact_bones.add('root')
    return clips(m,{'swim':(36,True,10,swim,lambda u:.085+.018*np.sin(2*np.pi*u))},fix=adjust)


def tail_belly(ctx,col):
    # 尾巴底下那一条浅色，边线跟着尾巴的弯走
    x,y,z = ctx.pos.T
    mid = np.interp(y,[.19,.32,.445,.55],[.185,.12,.12,.195])
    return mix(col,CREAM,aa_mask(z-mid+.018+.25*np.clip(y-.445,0,1),.004)[:,None])


def build():
    m=Mon('lampshell',gait='biped',energy=.79,habit='look',plant=True,attack_style='swipe')
    m.bone('body',None,(0,.06,.194),(0,-.12,.43))
    m.bone('head','body',(0,-.12,.43),(0,-.235,.80))
    m.bone('leg.L',None,(.122,.115,.188),(.127,.11,0),both=True)
    m.bone('arm.L','body',(.135,-.145,.412),(.222,-.235,.262),both=True)
    m.bone('tail1','body',(0,.19,.18),(0,.55,.20))
    m.bone('crest','head',(0,-.252,.795),(0,-.252,.98))
    # 身子：屁股低在后，胸口高在前，中间一段收腰
    c = Clay(k=.05)
    c.ell((0,-.04,.28),(.188,.178,.206),bone='body',name='belly')
    c.ell((0,-.11,.40),(.164,.176,.19),bone='body',name='bib')
    c.ell((0,.09,.238),(.184,.176,.172),bone='body',name='rump')
    c.ell((0,-.238,.622),(.206,.18,.19),bone='head',name='head',k=.03)
    c.ell((0,-.278,.548),(.205,.168,.125),bone='head',name='chin')
    c.ell((.124,.115,.15),(.076,.094,.10),bone='leg.L',both=True,name='hip.L',k=.019)
    c.ell((.127,.115,.062),(.05,.056,.062),bone='leg.L',both=True,name='shin.L',k=.02)
    c.ell((.129,.082,.033),(.056,.078,.034),bone='leg.L',both=True,name='toe.L',k=.02)
    mask=[(0,.35),(48,.385),(68,.452),(75,.535),(63,.594,1),(62,.65),
          (50,.707),(33,.712),(18,.63),(13.6,.594,1),(0,.606)]
    skin=Skin(ORANGE,patch(CREAM,c=(0,-.215,.272),r=(.146,.275,.222),prim=[0,1]),
              cheeks(mask,-.252,1.16,.2,[c.prim_id('head'),c.prim_id('chin')]))
    skin.ao = .4                 # 肚皮上的夹缝影子压浅，不然前面一块脏斑
    body=m.add(c.build('body',skin,tris=1550,face=False))
    calm(body,(0,-.05,.31),(.19,.2,.25),(.13,.2,.41,.47))
    face(m,body,style='bead',at=(0,-.42,.628),gap=.117,tilt=1,size=(.061,.094),iris='#ba693d',
         pupil=INK,rim=INK,cheek=None,mouth=None,skin_col=CREAM)
    # 眼睛贴合脸颊斜面，侧视时贴片的透明边也收进轮廓。
    for part in m.parts:
        if part.name.startswith('eye.'):
            part.v -= .0013*part.n
    m.add(face_draw(body,(0,-.45,.55),[
        ('line',[(-.054,.009),(-.031,-.005),(0,-.0105),(.031,-.005),(.054,.009)],.009,INK)],offset=.0027))
    m.add(limb(body,[(.128,-.14,.415),(.175,-.168,.362),(.21,-.206,.304),(.221,-.232,.26)],
               [.046,.052,.047,.036],skin=Skin(ORANGE),tris=190),both=True)
    pts=[(0,.19,.185),(0,.32,.12),(0,.445,.12),(0,.55,.195)]
    # 尾巴一圈一圈放样，圈都是整齐的，从背后看描边不会乱
    m.add(taper('tail',pts,[.088,.07,.042,.013],Skin(ORANGE,tail_belly),body,'tail1'))
    m.add(Fire((0,.55,.192),[(0,0,.022,.02),(-.004,.035,.044,.036),(.004,.068,.036,.03),(.016,.105,.016,.014),(.024,.145,0,0)],
               up=(.22,.5,1),face=(1,-.45,0),flip=True)
          .part('spark','tail1',segs=8,rows=5,lsegs=5,lrows=3,outer='#f4702f',core='#ffb347',top=.6,wide=.6))
    # 额头的火：主火舌弯成 S，左前、右后各一条小的，转到哪边都看得见尖
    m.add(Fire((0,-.25,.79),[(0,0,.058,.05),(-.004,.034,.083,.064),(0,.078,.074,.056),(.014,.12,.046,.036),(.014,.162,.024,.02),(-.006,.215,0,0)],
               [([(-.03,.045,.008),(-.068,.105,.022),(-.054,.17,.018)],.036),
                ([(.032,.04,-.008),(.076,.09,-.024),(.073,.14,-.022)],.036)],face=(.42,-1,0))
          .part('flame','crest',segs=10,rows=8,lsegs=6,lrows=4,outer='#ff7a3a',core='#ffd55f',top=.66,wide=.66))
    C, R, M = np.array((0,.143,.427)), np.array((.268,.276,.198)), tilt(50)
    # 局部的 y 沿着背往下，所以正前方那一头是盖沿的上端；两侧多包下来一截，裹住腰
    carapace(m,C,R,lambda u:np.pi/2+.6*np.exp(-((u+.12)/.66)**2),coat(C,R,False,M),
        Skin('#c98f3a',lambda ctx,col:mix('#a4682a','#efbe55',smoothstep(-.35,.75,ctx.nrm@np.array((0,-.1,1.)))[:,None])),
        .0245,M,low=.2,out=.12,steps=28,rows=7,segs=6,skirt=True)
    lantern(m,(0,.172,.636),.53,1.18,.44)
    # 接头借来的法线埋在身子里那几点会反，改用面法线
    for part in m.parts:
        if part.name.startswith(('arm.','tail')):
            face_normals_fix(part,.4)
    return tex_dense(paddle(m),{'arm*':.71,'rim':.6,'tail':.69,'handle':.5,'lampglass':1.5,'post*':.4,'lampfoot':.8})
