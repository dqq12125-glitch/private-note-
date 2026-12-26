# 苔藓巨人：灰褐石块拼成、两条腿站着；头顶、眉、肩、背、前臂、拳背、脚背盖着软软的苔藓，胸口嵌一颗琥珀
from mons._mon70c_golem import *

INK = '#2a1a13'
STONE = dict(mid='#978673', hi='#ab9b86', lo='#6c5b4d', shine='#cbb99f', edge=.55, crack=INK, crack_a=.80)
MOSS = dict(mid='#75892f', hi='#91a441', lo='#56692a', fleck='#bcc85e', ink='#2c2a12')
AMBER = ('#d8901c', '#ffd35c', '#8a4a0a')
GC, GR = (0, -.176, .580), (.058, .084)                       # 琥珀的中心、半宽半高


def eye(cv, s):
    """原画：苔藓眉毛底下一条窄缝，里面一点琥珀色的光"""
    sock = cv.sd_ellipse(0, -.001, .0295, .0140)
    sock = np.maximum(sock, cv.y - (.0060 + .20 * cv.x))
    cv.fill(sock, '#21130d')
    cv.push_clip(sock)
    cv.fill(cv.sd_ellipse(-.002, -.0020, .0160, .0090), '#c98322')
    cv.fill(cv.sd_ellipse(-.002, -.0016, .0115, .0068), '#ffd45a')
    cv.fill(cv.sd_ellipse(-.002 - s * .003, .0002, .0036, .0028), '#fff6c8')
    cv.pop_clip()


def mossy(solid, P, col):
    k = (P[:, 2] - .893 - DZ) / .021 + .5 * wob(P, 60.)
    t = mix(rgb(MOSS['mid'])[None], MOSS['hi'], smoothstep(.15, .30, k)[:, None])
    return mix(t, MOSS['lo'], smoothstep(-.35, -.60, k)[:, None])


def brow(skull):
    """眉：一整条又厚又软、差不多平的苔藓"""
    return [Tube([(x, y, z + DZ) for x, y, z in ((-.118, -.120, .886), (-.092, -.164, .892), (-.050, -.188, .890), (0, -.192, .886), (.050, -.188, .890), (.092, -.164, .892), (.118, -.120, .886))],
                 [.013, .019, .021, .019, .021, .019, .013], mossy, bump=.0035)]


def gem(m):
    """琥珀：上下平头的八边椭圆，台面一圈斜面"""
    oct_ = [(.42, 1), (.88, .60), (1, 0), (.88, -.60), (.42, -1), (-.42, -1), (-.88, -.60), (-1, 0), (-.88, .60), (-.42, 1)]
    ring = lambda k, y: [(x * GR[0] * k, y, GC[2] + z * GR[1] * k) for x, z in oct_]
    P = np.array(ring(1.0, -.158) + ring(.97, -.186) + ring(.62, -.212))

    def tone(ctx, cur):
        p = np.asarray(ctx.pos, float); n = np.asarray(ctx.nrm, float)
        x, z = p[:, 0] / GR[0], (p[:, 2] - GC[2]) / GR[1]
        t = smoothstep(-1.3, 1.1, z * .8 - x * .45)
        c = mix(mix(rgb('#7e3d06')[None], '#d98a14', smoothstep(0, .5, t)[:, None]), '#f7bb3a', smoothstep(.55, 1., t)[:, None])
        r = np.maximum.reduce([np.abs(x), np.abs(x) * .56 + np.abs(z) * .84, np.abs(z)])
        rim = line(np.abs(r - .635), .020, .015)                             # 台面的边
        c = mix(c, '#ffd97a', (rim * smoothstep(-.6, .8, z - x * .5) * .8)[:, None])
        c = mix(c, '#8a4708', (rim * smoothstep(.2, -.9, z - x * .5) * .7)[:, None])
        band = np.maximum(line(np.abs(x * .8 + z * .45 - .10), .13, .02), line(np.abs(x * .8 + z * .45 + .18), .04, .02)) * line(r, .60, .02)   # 斜着两道亮的
        c = mix(c, '#ffc648', (band * .45)[:, None])
        hl = np.hypot((x + .34) / .16, (z - .42) / .13)
        c = mix(c, '#fffbe2', smoothstep(1.05, .95, hl)[:, None])
        h2 = np.hypot((x - .30) / .13, (z + .74) / .05)
        return mix(c, '#ffe9a6', smoothstep(1.05, .95, h2)[:, None])
    p = hard_part('gem', [P], Skin('#d98a14', tone, shade=0.), bone='body', sharp=24.)
    p.glow, p.dense, p.keep = .22, 2.0, True
    m.add(p)


def build():
    m = Mon('rockgiant', gait='stomp', heaviness=1.7, energy=.85, attack_style='swipe', punch=True, plant=True, arms_wide=True, habit='look')
    rig(m)
    def rim(q, P, col):
        a, b = np.abs(P[:, 0]), np.abs(P[:, 2] - GC[2])
        g = ((a / GR[0]) ** 2.6 + (b / GR[1]) ** 2.6) ** (1 / 2.6)          # 离琥珀的边多远
        t = mix(rgb('#8a7862')[None], '#bba991', (line(np.abs(g - 1.23), .035, .03) * .85)[:, None])
        return mix(t, INK, smoothstep(1.13, 1.08, g)[:, None])
    frame = Smooth((0, -.130, .580), (.0800, .052, .1090), p=2.6, pal=STONE, paint=rim)
    head, S = golem(m, STONE, MOSS, INK, gem=[frame], brow=brow)
    glow_eyes(m, head, [S['skull']], eye, '#3a2921', z=.860 + DZ, gap=.050, size=(.066, .036), glow=.60)
    gem(m)
    straight(m)
    return m
