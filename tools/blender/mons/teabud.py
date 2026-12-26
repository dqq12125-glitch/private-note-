# 茶芽宝。短身子、小圆蹄、垂耳，头顶两片芽；吻从眼睛下面伸出来，浅色脸罩一直包到脸颊侧面。
from kit import *
from kit.parts import _tube_mesh, _wrap_part
from mons._mon34 import thin_decals, unfold, limit
from mons._ride43 import sink_rim, tidy
from mons._mon35 import eye_art, own_eyes
from mons.springdeer import feet

FUR, MILK, INK = '#86b856', '#eff5d6', '#40281e'


def blade(m, name, a, b, normal, w, bone, base, tipcol, tris=164):
    # 叶子两面共用中脉和分叉的支脉，尾叶的根部收窄。
    axis = np.subtract(b,a)
    h = np.linalg.norm(axis)
    p = Puff([(0,-.056*h),(.77*w,.16*h),(w,.42*h),(.66*w,.72*h),(0,h,1),
              (-.64*w,.73*h),(-w,.44*h),(-.78*w,.2*h)],at=a,dir=axis,face=normal,
             thick=w*.75,rim=.18*w,cup=-.16,bend=9)
    ribs = [p.line('#485d30',[(0,0),(0,.43*h),(0,.96*h)],w*.14)]
    for s in [-1,1]:
        for v in [.15,.39]:
            ribs.append(p.line('#536e36',[(0,h*v),(s*w*.45,h*(v+.12)),(s*w*.77,h*(v+.24))],w*.084))
    m.add(p.part(name,Skin(base,p.along(tipcol,.04,.98),*ribs),bone=bone,tris=tris))


def short_steps(cw):
    # 短腰四足收腿时前后掌要错开。按实际步幅重新算摆角和支撑高度。
    if cw.name not in ('walk','run'):
        return
    from kit.anim import _leg_kinematics
    info=cw.info
    run=cw.name=='run'
    amp=np.radians(35 if run else 26)*(.75+.25*info.energy)
    amp=np.arcsin(np.sin(amp)*info.stride_scale)
    phases=(0,.11,.48,.59) if run else (.25,.75,0,.5)
    for j,phase in zip(('fl','fr','bl','br'),phases):
        b='leg.'+j
        for f in range(1,cw.span+2):
            a,h,scale=_leg_kinematics((f-1)/cw.span+phase,amp,.38 if run else .58,
                                      info.leg_len*(.30 if run else .22),info.leg_meta[b]['len'])
            w=1+.06*(1-scale)
            cw.set(f,b,rot=[((1,0,0),a)],loc=(0,0,h),scale=(w,scale,w))


def poly_sd(px, pz, poly):
    """点到折线围成的块的距离，里面是负的（脸罩绕着头量角度，投影贴不到脸侧，只能自己算）"""
    P = np.asarray(poly, float); Q = np.roll(P, -1, 0)
    d2 = np.full(px.shape, 1e9); ins = np.zeros(px.shape, bool)
    for (x0, z0), (x1, z1) in zip(P, Q):
        ex, ez = x1 - x0, z1 - z0
        t = np.clip(((px - x0) * ex + (pz - z0) * ez) / (ex * ex + ez * ez + 1e-12), 0, 1)
        d2 = np.minimum(d2, (px - x0 - t * ex) ** 2 + (pz - z0 - t * ez) ** 2)
        ins ^= ((z0 > pz) != (z1 > pz)) & (px < (x1 - x0) * (pz - z0) / (z1 - z0 + 1e-12) + x0)
    return np.where(ins, -1, 1) * np.sqrt(d2)


def build():
    m = Mon('teabud', gait='quad', stride_scale=.62, energy=.89, habit='ear_flick', ear_soft=.83, tail_wag=.96, attack_style='lunge')
    quad_rig(m, hip=(0, .145, .330), chest=(0, -.151, .36), neck=(0, -.241, .476),
             top=(0, -.292, .817), legs=(.110, -.170, .164, .295), tail=[(0, .215, .420), (0, .300, .600)])
    c = Clay(k=.042)
    c.tube([(0, .150, .326), (0, .02, .322), (0, -.158, .336)], r=[.154, .144, .157], ry=[.147, .140, .156], bones=['body', 'spine2'], name='back')
    c.tube([(0, -.157, .312), (0, -.216, .436), (0, -.257, .532)], r=[.146, .118, .124], bone='neck', name='neck')
    # 头：额头圆，下巴往后收一点，短短的吻从眼睛下面伸出来，侧面看得出鼻子
    c.ell((0, -.278, .625), (.199, .184, .187), bone='head', name='head')
    c.ell((0, -.318, .545), (.194, .156, .121), bone='head', name='chin')
    c.ell((0, -.462, .540), (.088, .070, .064), bone='head', name='nose', k=.040)
    c.ell((0, -.520, .580), (.022, .014, .012), bone='head', name='nosepad', k=.014)
    c.ell((.150, -.236, .706), (.046, .042, .048), bone='head', both=True, name='earbase', k=.036)
    for j, y, pts, r, pw in [('fl', -.166, [(.108, -.166, .300), (.110, -.170, .165), (.110, -.178, .050)], [.068, .060, .055], (.057, .062, .047)),
                             ('bl', .162, [(.108, .152, .300), (.112, .164, .205), (.111, .196, .142), (.110, .182, .050)], [.066, .063, .050, .050], (.052, .058, .046))]:
        b = 'leg.' + j
        c.ell((.107, y, .300), (.076, .090, .114), bone=b, both=True, name='hip.' + j, k=.028, crease=.38)
        c.tube(pts, r=r, bone=b, k=.026, crease=.12, both=True, name=b)
        c.ell((.110, pts[-1][1] - .014, .030), pw, bone=b, both=True, name='paw.' + j, k=.012)                 # 圆圆的小蹄子，底是平的
    c.box((0, 0, -.10), (.6, .6, .10), round=0, op='sub', k=.003, bone='body', name='floor')
    fr = [c.prim_id(k) for k in ('leg.fl', 'leg.fr', 'paw.fl', 'paw.fr')]; bk = [c.prim_id(k) for k in ('leg.bl', 'leg.br', 'paw.bl', 'paw.br')]
    R = .203
    # 脸罩：横坐标是绕着头转过去的弧长（正前方 0，正侧面约 .32），一直包到脸颊侧面
    half = [(-.05, .30), (.14, .40), (.250, .445), (.292, .500), (.290, .556), (.250, .598), (.206, .628, 1), (.200, .680), (.166, .724), (.112, .744), (.066, .724), (.038, .684), (.020, .634), (0, .618), (-.05, .618)]
    mask = smooth_poly(half, sym=False)

    def face_white(ctx, col):
        x, y, z = ctx.pos.T
        arc = np.arctan2(np.abs(x), -(y + .278)) * R
        k = smoothstep(.004, -.004, poly_sd(arc, z, mask)) * np.isin(ctx.prim, [c.prim_id(k) for k in ('head', 'chin', 'nose', 'nosepad')])
        col = mix(col, MILK, k[:, None])
        # 鼻头小鼓包本身也是棕色（贴片下面不露白）
        d = np.sqrt((x / .024) ** 2 + ((z - .581) / .013) ** 2 + ((y + .524) / .022) ** 2)
        return mix(col, '#8a5a49', smoothstep(1.12, .98, d)[:, None])

    def socks(ctx, col):
        x, y, z = ctx.pos.T; ax = np.abs(x)
        col = mix(col, '#987062', smoothstep(.172, .100, z - .010 * np.sin(y * 17))[:, None])
        # 蹄子：上沿一圈墨线（只画前面和两边），正前方一道短缝
        front = np.isin(ctx.prim, fr); hind = np.isin(ctx.prim, bk)
        yc = np.where(front, -.192, .168); ang = np.arctan2(ax - .110, -(y - yc))
        ln = np.abs(z - .062 - .010 * np.cos(ang * 2)) - .0034 * smoothstep(1.9, 1.2, np.abs(ang))
        cl = np.hypot(ax - .108, np.maximum(np.abs(z - .034) - .018, 0)) - .0036
        k = np.maximum(aa_mask(ln.astype(np.float32), .0022) * (np.abs(ang) < 1.9), aa_mask(cl.astype(np.float32), .0022) * (np.abs(ang) < 1.0))
        return mix(col, INK, (k * (front | hind) * .92)[:, None])

    skin = Skin(FUR, gradient('#639944', axis=(0, 0, -1), lo=-.68, hi=-.32, alpha=.53), socks,
                patch(MILK, c=(0, -.207, .298), r=(.105, .27, .21), prim=[c.prim_id(k) for k in ('neck', 'back')]),
                patch(MILK, c=(0, -.012, .15), r=(.17, .29, .125), prim=c.prim_id('back')), face_white)
    body = m.add(c.build('body', skin, tris=2700, voxel=.008, face=False))
    face(m, body, style='bead', at=(0, -.45, .622), gap=.098, size=(.045, .067), pupil=INK, iris='#835742', rim=INK, mouth=None, cheek=None, skin_col=MILK)

    def eye(cv, s):
        eye_art(cv, s, .0222, .0335, sclera='#5f3725', ink=INK, iris='#5f3725', ir=(.0215, .0328), pupil='#33190f', pr=(.0140, .0220), look=(0, .003), low='#a06a4b',
                hl=((-.30, .42, .34, .24), (.34, -.40, .13, .08)), rim=.0050)
    own_eyes(m, body, (0, -.45, .622), .098, (.058, .080), eye, n=5, offset=.0045, tex=128, dense=2.6, glow=.25)
    # 嘴：圆圆的笑，里面红褐色，一条大粉舌头；上唇线两头翘
    m.add(face_draw(body, (0, -.505, .540), [
        ('fill', [(-.044, .002), (-.020, -.005), (0, .001), (.020, -.005), (.044, .002), (.043, -.020), (.026, -.042), (0, -.050), (-.026, -.042), (-.043, -.020)], INK),
        ('fill', [(-.039, -.002), (-.020, -.008), (0, -.003), (.020, -.008), (.039, -.002), (.038, -.019), (.023, -.038), (0, -.045), (-.023, -.038), (-.038, -.019)], '#6c3938'),
        ('fill', [(-.031, -.024), (-.016, -.017), (0, -.020), (.016, -.017), (.031, -.024), (.021, -.037), (0, -.0435), (-.021, -.037)], '#e58f8a'),
        ('line', [(-.068, .024), (-.058, .010), (-.040, .000), (-.020, -.006), (0, .003), (.020, -.006), (.040, .000), (.058, .010), (.068, .024)], .0072, INK),
        ('line', [(0, .002), (0, .026)], .0062, INK),
        ('fill', [(-.020, .055), (0, .0565), (.020, .055), (.0275, .046), (.018, .032), (0, .0225), (-.018, .032), (-.0275, .046)], INK),
        ('fill', [(-.018, .0515), (0, .053), (.018, .0515), (.0235, .045), (.015, .034), (0, .0265), (-.015, .034), (-.0235, .045)], '#8a5a49'),
        ('oval', (-.004, .0485, .0125, .0024), '#c4937e')], n=10))
    e = Puff([(-.044, -.040), (.040, -.036), (.068, .034), (.062, .128), (.034, .210), (-.004, .256, 1), (-.040, .202), (-.063, .116), (-.062, .034)], at=(.136, -.252, .712),
             dir=(.70, .60, -.39), face=(.64, -.72, -.10), thick=.050, rim=.012, cup=.17, bend=16)
    m.bone('ear.L', 'head', e.at(0, 0), e.at(0, .15), both=True)
    inner = [(.044, .012), (-.012, .034), (-.030, .100), (-.021, .166), (-.002, .214), (.025, .176), (.049, .108), (.055, .044)]
    ear = e.part('ear.L', Skin(FUR, e.fill('#8b5a50', inner, sides='front'),
                               e.fill('#b07f72', [(.040, .034), (.013, .066), (.004, .166), (.029, .148), (.044, .088)], sides='front')), bone='ear.L', tris=250)
    # 根部的法线借头的，描边收细：耳朵从头侧长出来，不像贴上去的
    t = ((ear.v - np.array([.136, -.252, .712])) @ unit(np.array([.70, .60, -.39]))) / .256; g = c.grad(ear.v); b = smoothstep(.36, .04, t) * smoothstep(.10, .75, np.sum(ear.n * g, 1))
    ear.n = unit(ear.n * (1 - b)[:, None] + g * b[:, None]); ear.line = .35 + .65 * smoothstep(.06, .34, t)
    m.add(ear, both=True)
    stem = [(0, -.302, .786), (0, -.317, .848), (.012, -.317, .873)]
    m.bone('prop.bud', 'head', stem[0], stem[-1])
    m.add(_wrap_part('stem', *_tube_mesh(stem, [.012, .01, .007], segs=7, samples=6, round_cap=0), Skin('#748c40'), bone='prop.bud'))
    for i, (x, h, w) in enumerate([(-.098, .944, .030), (.136, .993, .039)]):
        blade(m, 'bud' + str(i), stem[i + 1], (x, -.3, h), (.66, -1, .1), w, 'prop.bud', '#6e8144', '#d9c57b')
    # 尾巴：一小截梗，上面立着一片小叶子，站在屁股上沿
    tail = [(0, .245, .420), (0, .290, .450), (0, .296, .488)]
    m.add(_wrap_part('tail', *_tube_mesh(tail, [.020, .015, .011], segs=7, samples=6, round_cap=0), Skin('#5f8a3a'), bone='tail1'))
    blade(m, 'leaf', (0, .295, .478), (.004, .330, .640), (.52, -.84, .16), .058, 'tail1', '#527835', '#8fb84f', 230)
    thin_decals(m, names=("lid", "face_"))
    sink_rim([p for p in m.parts if p.name.startswith(('eye.', 'mouth'))], .004)
    unfold(m)
    def move(cw):
        short_steps(cw)
        for f in range(1,cw.span+2):
            t=(f-1)/cw.span
            sway = 5*np.sin(2*np.pi*t) if cw.name=='idle' else 13*np.sin(4*np.pi*t)
            add_turn(cw,'prop.bud',f,(1,0,0),sway)
        for side in 'LR':
            limit(cw,'ear.'+side,total=11)
        if cw.name=='idle':
            for f in range(1,cw.span+2):
                q=np.sin(np.pi*(f-1)/cw.span)**4
                cw.set(f,'tail1',rot=[((0,0,1),.32*np.cos(2*np.pi*(f-1)/cw.span))])
                cw.set(f,'head',rot=[((0,0,1),.38*q),((1,0,0),.04*q)])
                cw.set(f,'neck',rot=[((0,0,1),.13*q)])
        tidy(cw)
        feet(cw)
        # 跑步和翻身时为相邻关键帧之间的旋转留余量
        if cw.name in ('run','faint'):
            cw._exact_bones.add('root')
            for f in range(1,cw.span+2):
                rise=.0008 if cw.name=='run' else .0017*np.sin(np.pi*(f-1)/cw.span)**2+.0024*smoothstep(.45,.95,(f-1)/cw.span)
                rec=cw._slot('root',f)
                rec['l']=tuple(np.add(rec['l'],cw.info.local_vec('root',(0,0,rise))))
    return clip_tweak(m,move)