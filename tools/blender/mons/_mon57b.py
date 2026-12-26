# 朝阳鸡、烈阳骑士的脚：和 _mon57 的 two_legs 一样，只是贴图从斜前方摊开。
#   原来从正上方往下摊，竖着的小腿被压成一条线，鳞纹糊成一道道竖痕
from mons._mon57 import *
from mons._mon57 import bird_foot, two_flat


def shin_legs(m, x, y, z, size, r, leg_r, skin, tris, spread=36, yaw=13, claw=None, more=None):
    """一对鸟脚：膝骨 leg.L、脚趾骨 toe.L"""
    m.bone('leg.L', None, (x, y + .014, z), (x, y, .012), both=True)
    m.bone('toe.L', 'leg.L', (x, y, .012), (x, y - .118, .012), both=True)
    foot = bird_foot((x, y, 0), size=size, r=r, leg_r=leg_r, knee=(x, y + .014, z - .016), toes=3, spread=spread, yaw=yaw, back=True,
                     claw=claw, claw_len=.29, skin=skin, bone='leg.L', toe_bone='toe.L', tris=tris, name='foot.L', more=more)
    m.add(two_flat(foot, axis=(0, -1, .95)), both=True)


def limp_wings(m, up='R', deg=16.):
    """倒下时翅膀别陷进身子里：工具箱的倒下是给横着张开的翅膀收拢用的，贴身垂着的翅膀照着转会整片钻进肚子。
    压在底下那只照原样贴着身子，上面那只（up）软软地张开一点；离地高度和原来那一帧保持一样"""
    def fn(cw):
        if cw.name != 'faint':
            return
        import bpy
        from kit.anim import _apply_frame_pose_live, _eval_mesh_min_z
        info = cw.info; dg = bpy.context.evaluated_depsgraph_get()

        def low(f):
            _apply_frame_pose_live(info, cw, f)
            return _eval_mesh_min_z(info, dg)
        for f in range(1, cw.span + 2):
            was = low(f); t = smoothstep(6., 24., np.array(float(f))).item()
            for s, sd in (('L', 1), ('R', -1)):
                cw.set(f, 'wing.' + s, rot=[((0, 1, 0), np.radians(-sd * deg * t))] if s == up else [], loc=(0, 0, 0))
                cw.set(f, 'wing.tip' + s, rot=[], loc=(0, 0, 0))
            rec = cw._slot('root', f)
            rec['l'] = tuple(np.array(rec['l']) + np.array(info.local_vec('root', (0, 0, was - low(f)))))
        cw._exact_bones.add('root')
    return clip_tweak(m, fn)
