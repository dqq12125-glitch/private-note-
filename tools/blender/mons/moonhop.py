# 月跳兔。照四面图：身子只有身高一半长，头上窄下宽，眼睛长到脸侧；一只耳朵立着往外张，另一只从中间折下来。
from kit import *
from mons._re61 import *
from mons._rab61 import *

FUR, FUR_D, MILK = '#ebdefe', '#cdb4e0', '#ffffff'


def build():
    m = Mon('moonhop', gait='quad', ear_soft=.62, energy=1.0, habit='ear_flick', plant=True, attack_style='lunge', tail_wag=.35)
    quad_rig(m, hip=(0, .125, .276), chest=(0, -.075, .296), neck=(0, -.105, .405), top=(0, -.140, .72), legs=(.095, -.090, .185, .245),
             tail=[(0, .230, .350), (0, .355, .395)])
    c = Clay(k=.038)
    c.tube([(0, .128, .275), (0, .020, .282), (0, -.070, .287)], r=[.154, .150, .150], ry=[.158, .150, .152], bones=['body', 'spine2'], name='trunk')
    c.ell((0, -.082, .372), (.122, .104, .106), bone='neck', name='neck')
    # 头：上面窄、腮帮宽，鼻嘴往前凸一小块
    c.ell((0, -.132, .604), (.178, .180, .137), bone='head', name='skull')
    c.ell((0, -.138, .490), (.211, .182, .096), bone='head', name='cheek', k=.05)
    c.ell((0, -.272, .490), (.080, .066, .050), bone='head', k=.036, name='muzzle')
    eye_mound(c, (.128, -.274, .549), 45, r=(.062, .066), deep=.030, k=.030)
    head = ['skull', 'cheek', 'muzzle', 'brow.L', 'brow.R']
    c.ell((.126, .132, .222), (.088, .106, .116), bone='leg.bl', k=.024, crease=.35, both=True, name='thigh.L')
    pf, pb = (.064, .064, .041), (.063, .070, .039)
    cf = leg(c, (.090, -.082, .250), (.092, -.086, 0), r=(.070, .057), paw=pf, bone='leg.fl', k=.020)
    cb = leg(c, (.142, .172, .200), (.148, .204, 0), knee=(.148, .210, .110), r=(.080, .053), paw=pb, bone='leg.bl')
    paws = [c.prim_id('paw.' + k) for k in ('fl', 'fr', 'bl', 'br')]
    legf = [c.prim_id('leg.' + k) for k in ('fl', 'fr')]
    ihead, trunk = [c.prim_id(k) for k in head], [c.prim_id('trunk'), c.prim_id('neck')]
    YC, R = -.145, .170
    white = wrap_mask(c, head, YC, R, [(-.02, .522), (.004, .524), (.026, .542), (.050, .592), (.086, .628), (.134, .640), (.180, .624), (.208, .580), (.216, .535),
                                       (.250, .520), (.284, .488), (.276, .448), (.220, .415), (.10, .395), (-.02, .392)], MILK)

    def chest(ctx, col):                                                           # 胸口一块椭圆的白，前腿中间收住；肚皮底下窄窄一条
        x, y, z = ctx.pos.T; a = np.abs(x)
        d = (np.sqrt((a / .108) ** 2 + ((z - .325) / .135) ** 2) - 1) * .10
        d = np.maximum(d, y + .100)
        b = np.maximum(np.maximum(a - .085, z - .168), y - .10)
        k = aa_mask(np.where(np.isin(ctx.prim, trunk), np.minimum(d, b), .1), .003)
        top = smoothstep(.392, .402, z) * .75                                      # 下巴投下来的一道影子
        return col * (1 - k[:, None]) + mix(MILK, '#dccfe6', top[:, None]) * k[:, None]

    def toes(ctx, col):                                                            # 爪子前半截是白的
        x, y, z = ctx.pos.T
        d = np.where(y < .05, y + .082 + (z - .03) * .35, y - .194 + (z - .03) * .35)
        return mix(col, MILK, (np.isin(ctx.prim, paws + legf) * smoothstep(.010, -.012, d) * smoothstep(.095, .070, z))[:, None])

    def gold(ctx, col):
        x, y, z = ctx.pos.T; a = np.abs(x)
        k = np.zeros(len(x))
        for v in (.030, .126):                                                     # 背上两道：横跨背脊，两头收尖
            t = np.clip((z - .328) / .080, 0, 1)
            k = np.maximum(k, aa_mask(np.where(z > .328, np.abs(y - v + .012 * (1 - t)) - .0185 * t ** .75, .1), .002) * np.isin(ctx.prim, trunk))
        u = np.clip((y + .110) / .125, 0, 1)                                       # 腮上一道楔形：尖朝前，宽头绕到后脑边上才收
        q = np.maximum(np.abs(z - .532 - .012 * u) - .0235 * u ** .8, np.maximum(-y - .110, .122 - a))
        q = np.maximum(q, y - .030)
        # 额头两道，在头发簇左右，尖朝下
        w = np.clip((z - .664) / .070, 0, 1)
        g = np.maximum(np.maximum(np.abs(a - .058 - .010 * w) - .017 * w ** .8, .664 - z), y + .120)
        return mix(col, GOLD, np.maximum(k, aa_mask(np.where(np.isin(ctx.prim, ihead), np.minimum(q, g), .1), .002))[:, None])
    skin = Skin(FUR, gradient(FUR_D, axis=(0, 0, -1), lo=-.30, hi=-.05, alpha=.42), white, chest, toes, gold,
                strokes(INK, paw_toes(cf, pf) + paw_toes(cb, pb), w=.0065, prim=paws))
    body = m.add(c.build('body', skin, tris=2150, face=False, voxel=.0085))
    pale_glow(body, k=.36, lo=.55, hi=.90)
    side_eyes(m, c, (.128, -.274, .549), 45, (.0268, .0350), bead, MILK, INK, fill=.80, res=8, lid=1.5, dense=3.2, lift=.0026, glow=.55, lid_w=.13)
    snout_lines(m, c, -.340, .476)
    # 立着的那只（在 -X 边），根部让开头顶的毛
    e, p = up_ear('ear.R', (-.120, -.095, .712), (-.28, .06, 1), (-.36, -1, .05), .306, .078, FUR, marks=[(1, .64, .52, .10)],
                  back=[(1, .70, .75, .085), (1, .56, .72, .085), (-1, .47, .72, .085)])
    m.bone('ear.R', 'head', e.at(0, 0), e.at(0, .30)); m.add(p)
    # 折下来的那只：立着的半截 + 往外往前盖下来的半截
    from mons._mon65b import disc
    a = Puff([(0, -.045), (.040, -.010), (.050, .070), (.050, .140), (.034, .195), (0, .212), (-.034, .195), (-.050, .140), (-.050, .070), (-.040, -.010)],
             at=(.112, -.100, .706), dir=(.13, -.05, 1), face=(.34, -1, 0), thick=.056, rim=.012, cup=.28)
    m.bone('ear.L', 'head', a.at(0, 0), a.at(0, .19))
    p = disc(a, 'ear.L', Skin(FUR, a.fill('#7d4a72', [(0, .006, 1), (.030, .050), (.036, .130), (.030, .25), (-.030, .25), (-.036, .130), (-.029, .050)], sides='front'),
                              a.fill('#eb95a2', [(0, .012, 1), (.027, .052), (.033, .130), (.028, .25), (-.026, .25), (-.031, .130), (-.025, .052)], sides='front')), 'ear.L', n=16)
    p.bone, p.w = 'ear.L', None; m.add(p)
    b = Puff([(-.046, -.030), (.010, -.056), (.053, -.020), (.063, .050), (.062, .130), (.045, .205), (.004, .258), (-.032, .225), (-.054, .150), (-.060, .060)],
             at=(.142, -.133, .886), dir=(.180, -.060, -.150), face=(.28, -1, .32), thick=.050, rim=.012, cup=-.25, bend=8)
    mk = [b.fill(GOLD, [(s * .070, h - .011), (s * .022, h + .004, 1), (s * .070, h + .013)]) for s in FOLD for h in (.018, .072)]
    p = disc(b, 'lop', Skin(FUR, *mk), 'ear.L', n=20)
    p.bone, p.w = 'ear.L', None; m.add(p)
    # 头顶三绺小卷毛，正中
    t = Puff([(-.050, -.026), (-.066, -.004), (-.060, .014), (-.040, .016), (-.030, .026), (-.012, .048), (.008, .058), (.020, .050), (.016, .037, 1), (.030, .040), (.044, .036),
              (.040, .016, 1), (.056, .016), (.066, .004), (.050, -.026)], at=(0, -.160, .734), dir=(0, -.22, 1), face=(0, -1, -.1), thick=.066, rim=.016)
    p = disc(t, 'tuft', Skin(FUR), 'head', n=26)
    p.bone, p.w = 'head', None; m.add(p)
    curl_tail(m, (0, .304, .354), .100, '#ebdefc', '#c9aedb')

    def life(cw):                                                                  # 待机：左右各看一次，尾巴两边一样大地抖；走路时尾巴跟着步子晃
        if cw.name == 'faint':
            return
        no_leg_scale(cw)
        for f in range(1, cw.span + 2):
            u = (f - 1) / cw.span; s = np.sin(2 * np.pi * u)
            if cw.name == 'idle':
                add_turn(cw, 'head', f, (0, 0, 1), 34 * np.sign(s) * abs(s) ** 1.6)
                add_turn(cw, 'tail1', f, (0, 1, 0), 9 * np.sin(4 * np.pi * u))
            elif cw.name in ('walk', 'run'):
                add_turn(cw, 'tail1', f, (0, 0, 1), 12 * s)
            elif cw.name in ('happy', 'cast'):
                add_turn(cw, 'tail1', f, (0, 0, 1), 15 * np.sin(4 * np.pi * u))
    clip_tweak(m, life)
    return tex_dense(m, {'body': 1.15, 'tail': .6, 'tuft': .6, 'lop': .8})


FOLD = (-1,)
