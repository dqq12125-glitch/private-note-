# 船长爪。和海盗猫一张脸，长大以后站起来：头连耳占四成半，身子上窄下宽，手直直垂到胯边，尾巴收在身后。
from kit import *
from kit.paint import _sd_poly2d
from mons.piratekit import FUR, PALE, INK, RED, DARK, LIGHT, cat_head, cat_face, bandana, tail, cat_moves, seat, trim

GOLD, SHINE, AMBER, CUFF = '#ffce55', '#fff0a8', '#c98a2b', '#8a3a1e'


# 冠口的起伏（度，0 是正前方；高 1 = 冠尖）：前面两个高尖挨着，中间一个圆豁口；两侧各一个矮尖往外翘；正后方一个高尖
RIMLINE = [(0, .64), (5, .65), (9.5, .80), (13.5, .985), (18, .97), (25, .86), (36, .68), (50, .56), (68, .50), (80, .515), (90, .62), (100, .515), (113, .49),
           (130, .54), (148, .70), (163, .87), (173, .97), (180, 1.0)]
TALL = .142


def curl(a):
    d = np.abs(np.degrees((np.asarray(a)+np.pi) % (2*np.pi)-np.pi))
    p, q = np.array(RIMLINE).T
    return np.interp(d, p, q)*TALL


def crown(m, y, z):
    """王冠：下面一道宽金箍，红绒布往外鼓，冠口一圈金边，里面鼓起一个红绒顶"""
    a = np.array([q[0] for q in RIMLINE if q[0] not in (5, 80, 100)], float)
    a = np.radians(np.concatenate([a, -a[1:-1][::-1]]))
    n = len(a)
    r = lambda h: np.interp(h, [.030, .052, .076, .100, .142], [.0790, .0875, .0950, .0985, .1000])      # 往上先鼓后直
    H = curl(a)
    tip = .006*np.exp(-((np.abs(np.degrees(a))-90)/9)**2)            # 两侧矮尖往外翘
    V = []
    for h, q in [(.000, .082), (.032, .0845), (.034, .0775)]:
        V.append(np.stack([q*np.sin(a), -q*np.cos(a), np.full(n, h)], 1))
    V.append(np.stack([r(H*.72)*np.sin(a), -r(H*.72)*np.cos(a), np.maximum(H*.72, .050)], 1))
    q = r(H)+tip
    V.append(np.stack([q*np.sin(a), -q*np.cos(a), H], 1))
    V.append(np.stack([(q-.011)*np.sin(a), -(q-.011)*np.cos(a), H-.005], 1))
    # 冠里的红绒顶：四周低，中间鼓到快和冠尖一样高
    for q, h in ((.074, .060), (.056, .100)):
        V.append(np.stack([q*np.sin(a), -q*np.cos(a), np.full(n, h)], 1))
    R = len(V)
    V = np.concatenate(V+[np.array([[0, 0, .127]])])
    F = [[i*n+j, i*n+(j+1) % n, (i+1)*n+(j+1) % n, (i+1)*n+j] for i in range(R-1) for j in range(n)]
    F += [[(R-1)*n+j, (R-1)*n+(j+1) % n, R*n] for j in range(n)]
    c = np.array([0, y, z])
    rl = np.array([(np.radians(p)*.095, q*TALL) for p, q in RIMLINE])

    def paint(ctx, col):
        p = ctx.pos-c
        x, v, h = p.T
        ang = np.arctan2(x, -v)
        rad = np.hypot(x, v)
        inside = (rad < r(h)-.0052) & (h > .036)
        out = np.full((len(h), 3), rgb(RED))
        out = mix(out, '#a32c2f', (.8*aa_mask(np.where(x > 0, .60+.12*np.sin(h*60)-np.abs(ang), 1), .03)*(np.abs(ang) < 2.4))[:, None])      # 右边一片暗
        out = mix(out, LIGHT, (.8*aa_mask(np.abs(ang+.98-.8*(h-.06))-.055, .02)*(h < .085))[:, None])
        # 离冠口多远：量到折线的真距离，金边一样粗
        u = np.abs(ang)*.095
        d = np.full(len(h), 1.)
        for (u0, h0), (u1, h1) in zip(rl[:-1], rl[1:]):
            e = np.array([u1-u0, h1-h0])
            t = np.clip(((u-u0)*e[0]+(h-h0)*e[1])/(e@e), 0, 1)
            d = np.minimum(d, np.hypot(u-u0-t*e[0], h-h0-t*e[1]))
        out = mix(out, INK, aa_mask(d-.0205, .0015)[:, None])
        out = mix(out, GOLD, aa_mask(d-.0165, .0015)[:, None])
        out = mix(out, SHINE, (.85*aa_mask(np.abs(d-.0055)-.0022, .0015)*(np.sin(ang*4+1.) > -.35))[:, None])
        # 正中的菱形
        k = np.abs(ang)*.093*1.25+.80*np.abs(h-.060)
        for q, w in [(.0195, INK), (.0155, GOLD)]:
            out = mix(out, w, aa_mask(np.where(np.abs(ang) < .5, k-q, 1), .0015)[:, None])
        out = mix(out, SHINE, aa_mask(np.where((ang > -.5) & (ang < -.0), k-.0155, 1), .0015)[:, None])
        # 冠里：金边背面是深金色，顶是红绒
        back = mix(np.full((len(h), 3), rgb(AMBER)), RED, aa_mask(rad-.0745, .003)[:, None])
        back = mix(back, LIGHT, (.7*aa_mask(np.hypot(x+.018, v+.02)-.018, .012))[:, None])
        out = np.where(inside[:, None], back, out)
        # 金箍
        band = mix(np.full((len(h), 3), rgb(GOLD)), SHINE, (.9*aa_mask(np.abs(h-.024)-.0035, .002)*(np.cos(ang*3+.8) > -.2))[:, None])
        band = mix(band, '#d99a35', aa_mask(h-.007, .003)[:, None])
        band = mix(band, INK, aa_mask(.0305-h, .0012)[:, None])
        return np.where((h < .0335)[:, None], band, out)
    return m.add(Part('diadem', V+c, F, skin=Skin(RED, paint), bone='head'))


def build():
    m = Mon('captainclaw', gait='biped', energy=.92, habit='look', attack_style='swipe',
            ear_soft=.5, arms_wide=True, plant=True)
    m.bone('body', None, (0, .005, .174), (0, -.005, .52))
    m.bone('head', 'body', (0, -.005, .52), (0, -.015, .86))
    m.bone('leg.L', None, (.098, .005, .20), (.106, -.02, .012), both=True)
    m.bone('arm.L', 'body', (.140, .005, .448), (.205, -.002, .255), both=True)
    c = Clay(k=.035)
    # 身子：脖子窄，往下慢慢放宽，到胯最宽；侧面肚子只鼓一点
    c.bean([(.105, 0, 0), (.128, .100, .100, .0), (.165, .150, .138, -.008), (.225, .176, .160, -.018), (.300, .166, .166, -.024), (.385, .148, .148, -.020),
            (.460, .133, .120, -.006), (.545, .110, .100, .0), (.60, 0, 0)], bone='body', name='torso')
    c.ell((.109, .010, .172), (.092, .110, .110), bone='leg.L', name='haunch.L', both=True, crease=.35)
    pr = (.083, .102, .046)
    pc = leg(c, (.111, .008, .190), (.122, -.008, 0), r=(.078, .060), bone='leg.L', paw=pr)
    head = (-.016, .688, .80)
    mask = cat_head(c, *head, True)

    def belly(ctx, col):
        x, v, h = ctx.pos.T
        # 肚皮白块：领巾底下起，肚子最宽，收到两腿中间
        half = np.interp(h, [.125, .15, .20, .28, .36, .44, .52], [.020, .070, .112, .131, .127, .108, .092])
        d = np.maximum(np.abs(x)-half, np.maximum(.128-h, v+.012))
        d = np.maximum(d, h-.525)
        return mix(mix(col, INK, aa_mask(d-.0055, .002)[:, None]), PALE, aa_mask(d, .002)[:, None])
    skin = Skin(FUR, belly, mask, strokes(INK, paw_toes(pc, pr), w=.0062),
                strokes(DARK, [[(.044, -.20, .752), (.040, -.20, .742), (.041, -.20, .730)]], w=.0042, depth=.08))
    skin.mask = mask
    body = m.add(c.build('body', skin, tris=1180, face=False, voxel=.0102))
    cat_face(m, body, *head, True)
    seat(m, body, ('eye.L', 'eye.R', 'mouth'))
    bandana(m, body, (0, -.006), .492, .014, .038, (.118, .160), drop=.052, knot=.98, segs=20,
            tails=dict(len=.152, wide=.046, spread=.52, out=.074))
    crown(m, head[0]-.032, .842)
    # 手直直垂下来，手掌停在胯边，三根手指
    gap = [[(.193+.026*k, -.062, .256), (.194+.026*k, -.062, .232), (.196+.024*k, -.050, .212)] for k in (0, 1)]
    gap += [[(.270, -.012+.026*k, .256), (.270, -.012+.026*k, .232), (.258, -.012+.024*k, .212)] for k in (0, 1)]
    def fingers(q):
        for x, y in [(.187, -.026), (.214, -.032), (.238, -.012), (.236, .018)]:
            q.ell((x, y, .230), (.0185, .023, .027), bone='arm.L', k=.007)
        q.ell((.178, .000, .256), (.018, .022, .024), bone='arm.L', k=.010)
    m.add(limb(body, [(.104, .004, .452), (.162, .006, .398), (.205, .003, .325), (.218, .000, .262)],
               r=[.046, .054, .059, .053], bone='arm.L', skin=Skin(FUR, strokes(INK, gap, w=.0048, depth=.045, both=False)),
               tris=180, more=fingers, voxel=.0078, reach=.012, until=.3), both=True)
    tail(m, body, [(0, .100, .198), (0, .210, .182), (0, .332, .212), (0, .384, .290), (0, .384, .380), (0, .410, .466), (0, .484, .528)],
         [.047, .046, .047, .048, .049, .050, .052], 208, True)
    return cat_moves(tex_dense(m, {'tuft*': .8, 'arm*': .5, 'tail': .2, 'scarf': .45, 'knot': .6, 'tie*': .55, 'diadem': 1.0, 'ear*': .75}), True)
