# 影团子，披风从兜帽连到下摆，整圈错排月牙，前襟向一侧交叠
from kit import *

LILAC, DEEP, EDGE, INK = '#d3afe7', '#a475c8', '#78459a', '#39161c'
PALE, SHADE = '#e9e7ff', '#aaa9d8'


def print_cloth(ctx, col):
    x, y, z = ctx.pos.T
    a = np.arctan2(x, -y / .92)
    rad = np.hypot(x, y / .92)
    # 每圈按实长定间距。角度取模使最后一个月牙自然连回第一列
    for level, count, offset, skip in [
            (.207, 13, .22, 0), (.303, 13, -.31, 0), (.407, 12, .19, 0),
            (.516, 11, -.31, .46), (.623, 10, .1, .89), (.736, 10, -.35, 1),
            (.84, 9, .22, .95), (.928, 7, -.33, .65), (.989, 4, .4, 0)]:
        s = a * count / (2*np.pi) + offset
        u = (s - np.round(s)) * rad * (2*np.pi/count)
        v = (z - level) * (1 if level < .84 else 1.27)
        if level > .96:
            v = .083 - rad
        d = np.maximum(np.hypot(u, v)-.046, .038-np.hypot(u-.021, v-.012))
        d = np.where((ctx.nrm[:,2]<-.78) | ((level>.96) & (z<.961)),1,d)
        if skip:
            d = np.where(abs((np.round(s)-offset)*2*np.pi/count) < skip, 1, d)
        for color, q in [(EDGE, d-.002), (DEEP, d+.005)]:
            w = aa_mask(q, .0025)[:, None]
            col = col*(1-w)+rgb(color)*w
    # 帽檐包住整张脸，下方接一条弯折的门襟线
    bottom = .52 - .025*np.exp(-abs(x)*31)
    face_d = np.hypot(x, (z-.72)*.99)-.201
    face_d = np.minimum(face_d, np.maximum(z-.59, np.maximum(bottom-z, abs(x)*.6+.498-z)))
    seam = abs(x-.021-.011*np.sin((z-.17)*22))
    fold = abs(x-.018 + 3.4*np.maximum(.442-z,0)**2)
    seam = np.minimum(seam,np.maximum(fold,.322-z))
    for color, q in [('#9164ab', seam-.014), (INK, seam-.006)]:
        w = (aa_mask(q)* (y<-.238)*(z<.542))[:, None]
        col = col*(1-w)+rgb(color)*w
    for color, q in [(INK, face_d-.006), (SHADE, face_d+.005), (PALE, np.maximum(face_d+.006, .55-z))]:
        w = (aa_mask(q)*(y<-.035))[:, None]
        col = col*(1-w)+rgb(color)*w
    return col


def build():
    m = Mon('shadowlet', gait='hop', energy=.88, habit='look', ear_soft=.74)
    m.bone('body', None, (0, 0, .135), (0, 0, .52))
    m.bone('head', 'body', (0, 0, .52), (0, 0, .94))
    m.bone('leg.L', None, (.096, 0, .165), (.092, -.04, 0), both=True)
    m.bone('ear.L', 'body', (.213, 0, .466), (.335, 0, .204), both=True)
    c = Clay(k=.042)
    c.bean([(.032, 0, 0), (.112, .353, .302), (.181, .354, .317), (.33, .307, .279),
            (.501, .279, .254), (.708, .262, .241), (.755, .256, .235), (1, 0, 0)],
           bones=['body','head'], name='hood')
    c.ell((0, -.136, .718), (.218, .137, .217), bone='head', name='face')
    c.tube([(.216, 0, .452), (.282, -.008, .321), (.315, -.005, .264)],
           r=[.06, .076, .079], bone='ear.L', k=.011, both=True, name='drape.L')
    c.sdf(above_wave(z0=.125, amp=.021, n=8, phase=sym_phase(8,'notch'), hub=.182),
          ((-.48,-.45,-.12),(.48,.45,.17)), op='int', k=.04, name='hem')
    body = m.add(c.build('body', Skin(LILAC, gradient('#b584d0', axis=(0, 0, -1),
                        lo=-.42, hi=-.075, alpha=.43), print_cloth,
                        spots('#c6acdc', [(.119, -.225, .622, .033)], stretch=(1, 2, .52))),
                        tris=3150, face=False))
    # 整张脸跟着头走，俯仰时眼皮和面孔保持同一曲率
    t = smoothstep(.38,.546,body.v[:,2]).astype(F32)
    for bone, weight in body.w.items():
        body.w[bone] = weight*(1-t)
    body.w['head'] += t
    foot = Clay(k=.01)
    foot.ell((.102, -.082, .106), (.063, .084, .11), rot=(-17, 12, 0), bone='leg.L')
    m.add(foot.build('foot.L', Skin(PALE, gradient(SHADE, lo=.053, hi=.116)),
                     tris=228, face=False), both=True)
    face(m, body, style='bead', at=(0, -.263, .717), size=(.116,.145), gap=.095,
         pupil=INK, rim=INK, iris='#65394b', mouth=None, cheek=None, skin_col=PALE)
    eyes_paint(m, iris='#502735', pupil=INK, rim=INK, iris_r=.836, look=(-.095,.053), light=(.3,.35))
    m.add(face_draw(body, (0, -.259, .627), [
        ('line', [(-.037, -.005), (-.024, .005), (-.014, -.003), (.011, -.011), (.027, -.008), (.039, .007)], .011, INK)]))
    return m
