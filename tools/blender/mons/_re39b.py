# 第 39 批第二次返工自用的小工具（下划线开头，all.js 不会把它当怪兽）：
#   lift_decal   嘴、鼻子贴片隔着一格一格的网格，碰到肉褶子会被皮肤盖掉一截：在贴片上撒点，哪里陷进肉里就把那一格抬出来
import numpy as np
from kit import *
from kit.face import face_ray_hit, _sample_img_alpha


def lift_decal(part, body, gap=.0022, rounds=5, div=5, most=.016):
    """part 每个小三角里撒点，沿法线从外往里打 body；点在皮肤下面（或贴得太紧）就把它的三个角按份额抬高"""
    V, N, UV = np.asarray(part.v, float), unit(np.asarray(part.n, float)), np.asarray(part.img_uv, float)
    V0 = V.copy()
    T = np.array([(q[0], q[i], q[i+1]) for q in part.f for i in range(1, len(q)-1)])
    B = np.array([(i/div, j/div, 1-(i+j)/div) for i in range(div+1) for j in range(div+1-i)])
    W = np.einsum('kc,tcu->tku', B, UV[T]).reshape(-1, 2)
    # 只管画了东西的地方（往外放宽一圈），透明的边角留着贴在皮肤上
    a = np.max([_sample_img_alpha(part.img, np.clip(W[:, 0]+dx, 0, 1), np.clip(W[:, 1]+dy, 0, 1)) for dx in (-.02, 0, .02) for dy in (-.04, 0, .04)], 0) > .05
    ti = np.repeat(np.arange(len(T)), len(B))[a]
    bc = np.tile(B, (len(T), 1))[a]
    for _ in range(rounds):
        P = np.einsum('kc,kcx->kx', bc, V[T[ti]])
        D = unit(np.einsum('kc,kcx->kx', bc, N[T[ti]]))
        H, _n, ok = face_ray_hit(body, P + D*.06, -D, max_dist=.2)
        need = np.where(ok, ((H - P)*D).sum(1) + gap, 0.)
        if need.max() < 2e-4:
            break
        up = np.zeros(len(V))
        for c in range(3):
            np.maximum.at(up, T[ti, c], np.where(bc[:, c] > .12, np.maximum(need, 0), 0))
        V = V + N*up[:, None]
        far = np.linalg.norm(V-V0, axis=1)
        V = V0 + (V-V0)*np.minimum(1, most/np.maximum(far, 1e-9))[:, None]
    part.v = V
    return part


def aim_eyes(m, painter, size, out=.32, up=.0, res=192, **kw):
    """眼睛贴在斜着的脸上，正面看会歪、斜前方看又往另一边歪。这里先定好从哪边看（每只眼各往外偏 out），
    把画好的眼睛从那个方向投到贴片上：贴片上怎么斜都不管，看过去是端正的。size = 整张眼睛画布看上去的（宽、高）。
    要在 thin_decals 之前调（那时贴片是 9×9 的格子）"""
    for p in m.parts:
        if p.name not in ('eye.L', 'eye.R'):
            continue
        s = 1. if p.name == 'eye.L' else -1.
        n = int(round(len(p.v)**.5))
        G = np.asarray(p.v, float).reshape(n, n, 3)                 # 行 = v 从下到上，列 = u
        d = unit(np.array([s*out, -1., up]))
        r = unit(np.cross([0, 0, 1.], d)); t = np.cross(d, r)
        g = np.linspace(0, n-1, res)
        i = np.minimum(g.astype(int), n-2); f = g-i
        A = G[:, i]*(1-f)[None, :, None] + G[:, i+1]*f[None, :, None]
        P = A[i]*(1-f)[:, None, None] + A[i+1]*f[:, None, None]
        P = P[::-1]                                                 # 图像第 0 行是上边
        c = P[res//2-1:res//2+1, res//2-1:res//2+1].mean((0, 1))
        a, b = (P-c)@r/(size[0]/2), (P-c)@t/(size[1]/2)
        im = painter(side=1 if s > 0 else -1, size=512, **kw).astype(float)
        H = im.shape[0]
        # 透明处的颜色不能混进来：先乘透明度再插值
        pre = im.copy(); pre[..., :3] *= im[..., 3:]/255.
        x, y = (a+1)/2*(H-1), (1-b)/2*(H-1)
        inside = (np.abs(a) < 1) & (np.abs(b) < 1)
        acc = np.zeros((res, res, 4))
        k = H/res*.33
        for dx in (-k, 0, k):
            for dy in (-k, 0, k):
                u, w = np.clip(x+dx, 0, H-1.001), np.clip(y+dy, 0, H-1.001)
                j, q = u.astype(int), w.astype(int); fu, fw = (u-j)[..., None], (w-q)[..., None]
                acc += (pre[q, j]*(1-fu)+pre[q, j+1]*fu)*(1-fw) + (pre[q+1, j]*(1-fu)+pre[q+1, j+1]*fu)*fw
        acc = acc/9*inside[..., None]
        al = acc[..., 3:]
        rgb_ = np.where(al > 1, acc[..., :3]*255./np.maximum(al, 1), pre[H//2, H//2, :3])
        edge = max(al[0].max(), al[-1].max(), al[:, 0].max(), al[:, -1].max())
        if edge > 30:
            print('  眼睛贴片不够大，边上被切掉了：%s %.0f' % (p.name, edge))
        p.img = np.clip(np.concatenate([rgb_, al], 2), 0, 255).astype(np.uint8)
