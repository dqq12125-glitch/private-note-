# 静静球：淡紫色的梨形小熊，圆耳朵里面是深紫，奶白的双弯脸斑连着大肚皮，下巴一道蓝灰影，身后一颗小圆尾巴；平时轻轻飘着
from kit import *
from kit.anim import _ClipWriter

LAV, DEEP, CREAM, SHADE, EAR, INK = '#99a1d5', '#737dbb', '#e0ebfd', '#a8c6e6', '#7f70bd', '#242456'
# 脸和肚皮是一整块（右半边，从下往上）：肚子 → 脖子收进去 → 两腮鼓出来 → 眼睛上方两个弯
MASK = [(0, .112), (.105, .130), (.178, .178), (.236, .250), (.250, .340), (.214, .452), (.190, .525, 1),
        (.245, .575), (.268, .655), (.240, .725), (.212, .800), (.166, .862), (.108, .866), (.064, .820),
        (.036, .768), (0, .752, 1)]
CHIN = [(0, .490), (.075, .497), (.150, .522), (.205, .560, 1), (.155, .552), (.085, .536), (0, .530)]


# 右手臂的中线和粗细（身子上那道弯弯的分界线也照它画）
ARM = [(.232, -.02, .52), (.306, -.075, .43), (.330, -.150, .335), (.297, -.200, .290)]
ARM_R = [.070, .074, .068, .052]


def arm_line(col, w=.011):
    """身子上贴着手臂边的一道弯线：离手臂表面 w 以内涂深色，肩膀往上慢慢没有"""
    C = catmull(np.asarray(ARM, float), 25); R = np.interp(np.linspace(0, 1, 25), np.linspace(0, 1, 4), ARM_R)

    def layer(ctx, cur):
        P = np.array(ctx.pos, float); P[:, 0] = np.abs(P[:, 0])
        d = np.min(np.linalg.norm(P[:, None] - C[None], axis=2) - R[None], axis=1)
        m = (1 - smoothstep(w, w + .004, d)) * (1 - smoothstep(.42, .50, P[:, 2])) * (P[:, 1] < -.02)
        m = m * (.35 + .65 * smoothstep(-.016, -.006, d))            # 手臂底下只淡淡一层影子：抬起手来不露一大块深色
        return mix(cur, col, m[:, None])
    return layer


def head_weights(body, z0=.45, z1=.59):
    """z1 往上整块只跟头走，脸上的皮不会从嘴和眼睛里穿出来"""
    f = np.asarray(smoothstep(z0, z1, body.v[:, 2]), float)
    rest = sum(np.asarray(a, float) for b, a in body.w.items() if b != 'head')
    body.w = {b: (f if b == 'head' else np.asarray(a, float) / np.maximum(rest, 1e-6) * (1 - f)) for b, a in body.w.items()}


def lift_eyes(m, d):
    """两只眼睛、眼皮和表情片一起往正前方抬 d（藏着的那几片放出来是两倍大，所以挪一半）"""
    for p in m.parts:
        if p.name.startswith('eye.'):
            p.v = p.v + (0, -d, 0)
        elif p.name.startswith(('lid.', 'face_hit', 'face_faint')):
            p.v = p.v + (0, -d * .5, 0)


def flight(cw):
    # 低空悬浮：身子微微前探，两手划水一样张开收拢，小脚垂着前后蹬，耳朵和尾巴慢半拍
    if cw.name != 'happy':
        return
    X, Y, Z = (1, 0, 0), (0, 1, 0), (0, 0, 1)
    for name, n, amp in [('fly', 32, 1.), ('glide', 54, .35)]:
        a = _ClipWriter(cw.info, name, n, loop=True)
        for f in range(1, n + 2):
            t = 2 * np.pi * (f - 1) / n

            def turn(b, *rots):
                a.set(f, b, rot=[(ax, np.radians(v)) for ax, v in rots])
            a.set(f, 'root', loc=(0, .10, .30 + .045 * amp * np.sin(t)), rot=[(X, np.radians(13))])
            a.set(f, 'body', squash=1. + .025 * amp * np.sin(t - .5))
            turn('head', (X, -3 + 2 * amp * np.sin(t - .8)))
            turn('tail1', (Z, 12 * amp * np.sin(t - 1.2)))
            for s, k in [(1, 'L'), (-1, 'R')]:
                turn('arm.' + k, (Y, -s * (38 + 22 * amp * np.sin(t))), (X, -14 * amp * np.cos(t)))
                turn('leg.' + k, (X, 22 + 15 * amp * np.sin(t + (0 if s > 0 else np.pi))))
                turn('ear.' + k, (Y, s * 9 * amp * np.sin(t - 1.4)))
        a.commit()


def build():
    m = Mon('calmlet', gait='float', hover=.07, energy=.82, habit='look', ear_soft=.85, tail_wag=.9, idle_sec=3.2,
            attack_style='lunge')
    m.bone('body', None, (0, 0, .13), (0, 0, .52))
    m.bone('head', 'body', (0, 0, .52), (0, 0, .97))
    m.bone('leg.L', 'body', (.145, -.01, .19), (.158, -.03, 0), both=True)
    m.bone('arm.L', 'body', (.260, -.035, .49), (.350, -.145, .28), both=True)
    m.bone('ear.L', 'head', (.19, 0, .90), (.255, 0, 1.03), both=True)
    m.bone('tail1', 'body', (0, .27, .24), (-.14, .41, .25))

    c = Clay(k=.062)
    c.bean([(.070, 0, 0, .012), (.135, .232, .228, .014), (.245, .334, .314, .016), (.345, .338, .318, .015),
            (.46, .310, .290, .008), (.57, .280, .262, -.002), (.66, .272, .250, -.008), (.76, .260, .236, -.012),
            (.87, .216, .196, -.012), (1.0, 0, 0, -.012)],
           bones=['body', 'head'], name='torso')
    c.ell((0, -.10, .665), (.254, .186, .128), bone='head', k=.05, name='cheek')
    c.ell((.150, -.028, .115), (.098, .122, .118), bone='leg.L', both=True, k=.034, crease=.2, name='foot.L')
    front = [c.prim_id('torso'), c.prim_id('cheek')]
    feet = [c.prim_id('foot.L'), c.prim_id('foot.R')]
    skin = Skin(LAV,
                gradient(DEEP, axis=(0, 0, -1), lo=-.305, hi=-.215),
                prim_color(feet, DEEP),
                patch(CREAM, shape='front', c=(0, 0, 0), poly=smooth_poly(MASK, sym=True), depth=.02, prim=front),
                patch(SHADE, shape='front', c=(0, 0, 0), poly=smooth_poly(CHIN, sym=True), depth=.02, prim=front),
                patch(SHADE, shape='front', c=(0, 0, 0), depth=.02, prim=front, alpha=.85,
                      poly=smooth_poly([(0, .112), (.105, .130), (.178, .178), (.232, .244, 1), (.135, .180), (0, .160)], sym=True)),
                arm_line('#6870ae'),
                spots('#c9d0f2', [(-.11, -.17, .945, .036)], stretch=(1.4, 1, .55), both=False))
    body = m.add(c.build('body', skin, tris=2300, face=False))
    head_weights(body)
    face(m, body, at=(0, -.285, .760), style='bead', size=(.072, .106), gap=.122,
         pupil=INK, rim=INK, iris='#34347a', mouth=None, cheek=None, skin_col=CREAM)
    lift_eyes(m, .005)
    nose = Clay(k=.006)
    nose.ell((0, -.281, .712), (.030, .018, .017), bone='head')
    p = nose.build('nose', Skin('#46468a'), tris=80, voxel=.0035, face=False, line=0.0)
    p.bone, p.w = 'head', None
    m.add(p)
    m.add(face_draw(body, (0, -.31, .662), [
        ('line', [(-.072, .016), (-.055, -.004), (-.030, -.008), (-.010, .002), (0, .010),
                  (.010, .002), (.030, -.008), (.055, -.004), (.072, .016)], .0105, INK)], offset=.006))

    # 手臂贴着身侧垂下来，手掌绕到肚子前面
    m.add(limb(body, ARM, r=ARM_R,
               skin=Skin(LAV, gradient(DEEP, axis=(0, 0, -1), lo=-.34, hi=-.25, alpha=.8)),
               bone='arm.L', tris=330), both=True)
    t = Clay(k=.02)
    t.ell((-.095, .362, .245), (.105, .100, .100), bone='tail1')
    tp = t.build('tail', Skin(DEEP, gradient(LAV, axis=(0, 0, 1), lo=.22, hi=.33)), tris=250, voxel=.007, face=False,
                 sym=False)
    tp.bone, tp.w = 'tail1', None
    m.add(tp)
    for s, side in [(1, 'L'), (-1, 'R')]:
        e = Clay(k=.018)
        e.ell((s * .222, -.005, .957), (.092, .054, .092), rot=(0, 0, s * 16), bone='ear.' + side)
        ear = e.build('ear.' + side, Skin(LAV, patch(EAR, c=(s * .226, -.062, .952), r=(.058, .042, .059))),
                      tris=240, voxel=.005, face=False, sym=False)
        ear.bone, ear.w = 'ear.' + side, None
        m.add(ear)
    return clip_tweak(m, flight)
