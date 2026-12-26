# mon-58 这批自己用的小工具：头不许折得太狠，倒下改完以后重新贴地
import numpy as np
from kit.motion import clip_tweak

__all__ = ['limit_turn', 'reground', 'calm', 'add_flat', 'upright']


def limit_turn(cw, bone, most):
    """这个动作里 bone 转得最多的那一帧压到 most 度，别的帧按同一个比例缩小"""
    from mathutils import Quaternion
    rows = cw._data.get(bone)
    if not rows:
        return
    turn = lambda q: 2*np.degrees(np.arccos(min(1., abs(q[0]))))
    top = max(turn(r['q']) for r in rows.values())
    if top <= most:
        return
    for r in rows.values():
        r['q'] = tuple(Quaternion().slerp(Quaternion(r['q']), most/top))


def reground(cw, lift=.002, bounce=.035):
    """倒下：姿势改过以后一帧一帧重新量最低点。砸地以前只往上提，砸地以后贴着地，中间小弹一下"""
    import bpy
    from kit import anim as A
    info = cw.info
    dg = bpy.context.evaluated_depsgraph_get()
    cw._exact_bones.add('root')
    for f in range(1, cw.span+2):
        A._apply_frame_pose_live(info, cw, f)
        low = A._eval_mesh_min_z(info, dg)
        want = lift + (bounce*np.sin(np.pi*(f-23)/6) if 23 < f < 29 else 0)
        add = want-low
        if f < 23:
            add = max(0., add)
        rec = cw._slot('root', f)
        rec['l'] = tuple(np.asarray(rec['l'])+info.local_vec('root', (0, 0, add)))


def calm(m, bone='head', **most):
    """calm(m, faint=11, cast=15)：每个动作里头最多转多少度；倒下的接着重新贴地"""
    def fn(cw):
        if cw.name in most:
            limit_turn(cw, bone, most[cw.name])
        if cw.name == 'faint':
            reground(cw)
    return clip_tweak(m, fn)


def add_flat(m, part, flat, both=False):
    """薄片（叶子、花瓣、火苗）：正反两面共用一整块贴图，按 flat 平铺，没有接缝，点数和文件都小。
    正反同色才能这样用，所以把按朝向压暗的那一层也关掉"""
    part.skin.shade = 0
    part._flat = np.asarray(flat, float)
    n = len(m.parts)
    m.add(part, both=both)
    for q in m.parts[n:]:
        q._flat = part._flat
    return part


def upright(part):
    """个别三角形的面朝向和点上的法线相反（根部埋着的地方、薄片的边），把这几个点的法线扶正"""
    f = np.array([t for q in part.f for t in ([q[:3]] if len(q) == 3 else [q[:3], [q[0], q[2], q[3]]])])
    a, b, c = (part.v[f[:, k]] for k in range(3))
    face = np.cross(b-a, c-a)
    face /= np.maximum(np.linalg.norm(face, axis=1, keepdims=True), 1e-12)
    for i in np.where((face*part.n[f].sum(1)).sum(1) < .3)[0]:
        for j in f[i]:
            n = part.n[j]+face[i]*max(0., .35-part.n[j]@face[i])
            part.n[j] = n/np.linalg.norm(n)
    return part
