# 回声岛 · 动作补丁：每只怪兽自己开，不开的怪兽动作一点不变
#
# 写在 Mon(...) 里的开关：
#   plant=True                     走、跑、待机、出招时哪条腿踩进地里就提回地面
#   arms_wide=True                 放招、高兴时举起的胳膊往两边斜上方张开（大拳头不挡脸）
#   punch=True                     attack_style='swipe' 的出招改成平着往前一拳
#   level_feet=True 或 ('walk', 'run')   脚掌一直平平的（要有 toe.* 骨头，bird_foot(toe_bone=…)）
#   faint_props='shrink'           倒下时飘着的小道具（prop.*）缩没，免得转到地底下
#   fx=[fx_buzz(…), fx_lag(…), fx_tail_attack(…)]   虫翅快振、某几根骨头慢几帧跟着、甩尾巴出招
# 函数：
#   coil_anim(m, …)                盘在地上的蛇：盘圈不歪不翻、走路一节节起伏、倒下时脖子软到盘圈上（换掉 anim 的倒下）
#   clip_tweak(m, fn)              这只怪兽每个动作写盘前调 fn(cw)（cw.name 动作名、cw.span 帧数）；里面用 add_turn 转骨头
#
# 怎么接上的：anim._ClipWriter.commit 写每个动作之前跑 anim.PRE_COMMIT 里的函数（这里的 _pre_commit）；
# 盘蛇的倒下放在 mon.anim_hooks['faint_clip']，anim.make_anims 看到就用它。
# 顺序固定：盘蛇 → clip_tweak → fx → 出拳 / 张手 / 踩地 → 放平脚掌 / 缩道具
import math
import numpy as np
from .base import smoothstep

__all__ = ['coil_anim', 'clip_tweak', 'add_turn', 'fx_buzz', 'fx_lag', 'fx_tail_attack']


def _qmul_world(info, bone, q_local_src, src_bone, frac=1.):
    """把 src_bone 局部的转动换成 bone 局部的同一个世界转动（只取 frac 那么多）"""
    from mathutils import Quaternion
    q = Quaternion(q_local_src)
    ax, ang = q.to_axis_angle()
    if abs(ang) < 1e-7:
        return Quaternion((1., 0., 0., 0.))
    R = info._inv3[src_bone].inverted()
    wax = R @ ax
    return Quaternion((info._inv3[bone] @ wax).normalized(), ang * frac)


def _coil_commit(cw, cfg):
    """动作写盘之前改一下：盘圈（body）不歪不压，转动和压扁挪给脖子；整体前后左右挪动打折；走路时盘圈上一节节起伏"""
    from mathutils import Quaternion
    info = cw.info
    body, neck = info.body, cfg['neck']
    if cw.name not in cfg['clips'] or body not in cw._data:
        return
    keep = cfg['keep'].get(cw.name, 1.)
    for f, rec in list(cw._data[body].items()):
        add = _qmul_world(info, neck, rec['q'], body, keep)
        nr = cw._slot(neck, f)
        nr['q'] = tuple(add @ Quaternion(nr['q']))
        rec['q'] = (1., 0., 0., 0.)
        s = rec['s']
        if any(abs(v - 1) > 1e-4 for v in s):
            nr['s'] = tuple(1 + (a - 1) * .6 for a in s)        # 压扁挪给脖子，轻一点
            rec['s'] = (1., 1., 1.)
    sl = cfg['slide'].get(cw.name, cfg['slide'].get('*', .35))
    if 'root' in cw._data:
        R = info._inv3['root'].inverted()
        for f, rec in cw._data['root'].items():
            from mathutils import Vector
            wv = R @ Vector(rec['l'])
            wv.x *= sl; wv.y *= sl
            lv = info._inv3['root'] @ wv
            rec['l'] = (lv.x, lv.y, lv.z)
            rec['q'] = (1., 0., 0., 0.) if cw.name != 'happy' else rec['q']
    pegs = cfg['pegs']
    if cw.name in ('walk', 'run') and pegs:
        frames = sorted(cw._data[body].keys())
        n = len(pegs)
        amp = cfg['ripple'] * (1.4 if cw.name == 'run' else 1.)
        cyc = 1
        for i, pn in enumerate(pegs):
            for f in frames:
                u = (f - frames[0]) / max(1, frames[-1] - frames[0])
                ph = 2 * np.pi * (cyc * u) - i * 2 * np.pi / n * 1.0
                rec = cw._slot(pn, f)
                q = Quaternion(rec['q'])
                rec['q'] = tuple(Quaternion((1., 0., 0., 0.)).slerp(q, cfg['twist']))      # 原地扭少一点，不起折痕
                lv = info.local_vec(pn, (0., 0., amp * max(0., math.sin(ph))))
                rec['l'] = (lv.x, lv.y, lv.z)
                rec['s'] = info.vol_scale(pn, 1 + .06 * math.sin(ph))


def _coil_faint(cfg):
    """盘着的身子倒下：盘圈平平地留在地上，脖子往一边软下去，头搭在盘圈上；眼睛照常换成晕倒的样子"""
    from . import anim as A

    def make(info):
        import bpy
        span = 36
        cw = A._ClipWriter(info, 'faint', span, loop=False)
        chain = [b for b in cfg['chain'] if b in info.bone_map]
        roll, pitch, yaw = cfg['drop']
        sd = cfg['side']
        ad = info.arm.animation_data
        prev = ad.use_nla if ad else True
        if ad:
            ad.action = None
            ad.use_nla = False
        dg = bpy.context.evaluated_depsgraph_get()
        nch = len(chain)
        for f in range(1, span + 2):
            if f <= 10:
                k = (f - 1) / 9.
                a = -.12 * math.sin(k * math.pi); limp = .25 * k
            elif f <= 23:
                k = (f - 10) / 13.
                a = k ** 2.15; limp = .25 + .75 * a
            elif f <= 29:
                k = (f - 23) / 6.
                a = 1 - .07 * math.sin(k * math.pi); limp = 1.
            else:
                a = 1.; limp = 1.
            for i, bn in enumerate(chain):
                w = cfg['weights'][i] if i < len(cfg['weights']) else 1. / nch
                # 头比脖子晚半拍
                lag = 1. if i < nch - 1 else min(1., max(0., (f - 12) / 14.)) ** .8 if f > 10 else 0.
                aa = a * (1 if i < nch - 1 else lag)
                cw.set(f, bn, rot=[(A.Y_AXIS, math.radians(sd * roll * w * aa)), (A.X_AXIS, math.radians(pitch * w * aa)),
                                   (A.Z_AXIS, math.radians(sd * yaw * w * aa))])
            if info.jaw:
                cw.set(f, info.jaw, rot=[(A.X_AXIS, math.radians(10. * limp))])
            for en in info.ears:
                s2 = info.side(en)
                cw.set(f, en, rot=[(A.Y_AXIS, s2 * math.radians(-26. * limp * info.ear_soft)),
                                   (A.X_AXIS, math.radians(20. * limp * info.ear_soft))])
            for fn in info.fins:
                cw.set(f, fn, rot=[(A.Y_AXIS, info.side(fn) * math.radians(30. * limp))])
            for i, tn in enumerate(cfg['pegs']):
                cw.set(f, tn, squash=1. - .05 * limp)
            if f in (23, 24):
                cw.set(f, info.body, squash=.97)
            # 落地：量真的网格，最低点贴着地
            if info.mesh_obj is not None:
                A._apply_frame_pose_live(info, cw, f)
                mz = A._eval_mesh_min_z(info, dg)
                adj = .002 - mz if (f >= 23 or mz < 0) else 0.
                if abs(adj) > 1e-5:
                    cw.set(f, 'root', loc=(0., 0., adj))
        if info.prop_faint:
            cw.overlay_span(info.prop_faint, [(11, span + 1)])
        elif info.lids:
            for ln in info.lids:
                cw.overlay_span(ln, [(11, span + 1)])
        res = cw.commit(tol_loc=.0018, tol_rot=.0022)
        if ad:
            ad.use_nla = prev
        return res
    return make


def coil_anim(m, neck='spine2', chain=('spine2', 'neck', 'head'), pegs=(), side=1, drop=(70., 30., 10.),
              weights=(.3, .4, .3), keep=None, slide=None, ripple=.012, twist=.45,
              clips=('idle', 'walk', 'run', 'attack', 'cast', 'hit', 'happy')):
    """盘在地上的蛇（书虫虫、浪涛王）：盘圈不跟着歪，出招、挨打只动脖子；走路时盘圈一节节起伏；倒下时盘圈平放、脖子软到一边。
    anim.py 的蛇是整根身子一起歪的（盘圈会像轮胎一样立起来），开了这个就给这一只换掉。
    drop = 倒下时整根脖子往 side 那边歪多少度、往前低多少度、扭多少度（按 weights 分给 chain 里的骨头）"""
    cfg = dict(neck=neck, chain=list(chain), pegs=list(pegs), side=side, drop=drop, weights=list(weights),
               keep=keep or {'attack': .8, 'hit': .8, 'cast': .8, 'idle': .6, 'walk': .4, 'run': .4, 'happy': .6},
               slide=slide or {'attack': .35, 'hit': .5, 'walk': 1., 'run': 1., '*': .5},
               ripple=ripple, twist=twist, clips=set(clips))
    m.anim_hooks = dict(getattr(m, 'anim_hooks', None) or {}, commit=cfg, faint_clip=_coil_faint(cfg))
    return m


def clip_tweak(m, fn):
    """给这只怪兽的动作加一道自己的小改动：每个动作写盘前调 fn(cw)（cw.name 是动作名，cw.span 帧数）"""
    hk = dict(getattr(m, 'anim_hooks', None) or {})
    hk['fns'] = list(hk.get('fns', ())) + [fn]
    m.anim_hooks = hk
    return m


def add_turn(cw, bone, frame, axis, deg):
    """第 frame 帧骨头 bone 在原来的转动上再绕世界轴 axis 转 deg 度"""
    from mathutils import Quaternion, Vector
    info = cw.info
    rec = cw._slot(bone, int(frame))
    if rec is None or abs(deg) < 1e-6:
        return
    ax = (info._inv3[bone] @ Vector(axis)).normalized()
    rec['q'] = tuple(Quaternion(ax, math.radians(deg)) @ Quaternion(rec['q']))


def _ss(t):
    t = min(max(float(t), 0.), 1.)
    return t * t * (3 - 2 * t)


def _qrec(rec):
    from mathutils import Quaternion
    return Quaternion(rec['q'])


def _qset(rec, q):
    rec['q'] = (float(q.w), float(q.x), float(q.y), float(q.z))


def fx_buzz(bones, hz=7.5, deg=12., axis=(0, 1, 0), clips=('idle', 'walk', 'happy', 'cast', 'run')):
    """虫翅嗡嗡快振：在原来的动作上叠一层快的小幅扇动（每秒 hz 次、±deg 度，绕世界 axis，左右反着来）；
    循环动作取整圈，首尾接得上；不循环的两头淡出"""
    def fx(cw):
        if cw.name not in clips:
            return
        info, n = cw.info, cw.span
        per = 30. / hz
        cyc = max(1, round(n / per)) if cw.loop else n / per
        for b in bones:
            if b not in info.bone_map:
                continue
            sd = info.side(b)
            for f in range(1, n + 2):
                u = (f - 1) / n
                env = 1. if cw.loop else min(1., u / .12, (1 - u) / .12)
                a = sd * math.radians(deg) * env * math.sin(u * cyc * 2 * math.pi)
                rec = cw._slot(b, f)
                _qset(rec, info.local_rot(b, axis, a) @ _qrec(rec))
    return fx


def fx_lag(bones, frames=2, gain=1., clips=None):
    """某几根骨头的动作慢 frames 帧、幅度乘 gain（中间那对手、下面那对翅），看着是一节节跟着动的，不是一块板"""
    def fx(cw):
        if clips and cw.name not in clips:
            return
        from mathutils import Quaternion
        n = cw.span
        for b in bones:
            d = cw._data.get(b)
            if not d:
                continue
            old = {f: (Quaternion(r['q']), tuple(r['l']), tuple(r['s'])) for f, r in d.items()}
            for f in range(1, n + 2):
                src = f - frames
                src = 1 + (src - 1) % n if cw.loop else max(1, src)
                if src not in old:
                    continue
                q0, l0, s0 = old[src]
                rec = cw._slot(b, f)
                _qset(rec, Quaternion((1, 0, 0, 0)).slerp(q0, gain))
                rec['l'] = tuple(gain * x for x in l0)
                rec['s'] = s0
    return fx


def fx_tail_attack(tails=None, body='body', turn=30., swing=62., lag=2, sign=None, lunge=.4):
    """甩尾巴的出招（anim 的 attack_style='tail' 还没做，现在补上）：蓄力时身子往回拧、尾巴往后收，
    出手时身子拧过去，尾巴一节比一节慢 lag 帧甩过去（加起来 swing 度）；往前扑的距离乘 lunge"""
    def fx(cw):
        if cw.name != 'attack':
            return
        info, n = cw.info, cw.span
        tl = list(tails or info.tails)
        if not tl or body not in info.bone_map:
            return
        sg = sign
        if sg is None:
            tip = info.bone_map[tl[-1]].tail_local
            sg = -1. if tip.x > 0 else 1.
        end = n + 1 - lag * len(tl) - 1

        def curve(f):
            if f <= 9:
                return -.45 * _ss((f - 1) / 8)
            if f <= 15:
                k = 1 - (1 - (f - 9) / 6) ** 3
                return -.45 + 1.45 * k
            if f <= 18:
                return 1.
            return 1 - _ss((f - 18) / max(end - 18, 1))
        for f in range(1, n + 2):
            rec = cw._slot(body, f)
            _qset(rec, info.local_rot(body, (0, 0, 1), sg * math.radians(turn) * curve(f)) @ _qrec(rec))
            for i, t in enumerate(tl):
                a = sg * math.radians(swing / len(tl)) * (1 + .3 * i) * curve(f - lag * (i + 1))
                rec = cw._slot(t, f)
                _qset(rec, info.local_rot(t, (0, 0, 1), a) @ _qrec(rec))
        if lunge != 1 and 'root' in cw._data:
            for r in cw._data['root'].values():
                r['l'] = tuple(x * lunge for x in r['l'])
    return fx


def _leg_sets(info):
    """每条腿（连它下面的骨头）主要管着的那些点"""
    obj = info.mesh_obj
    if obj is None: return {}
    groups = {g.index: g.name for g in obj.vertex_groups}
    kids = {}
    for ln in info.legs:
        names = {ln} | {b.name for b in info.bone_map[ln].children_recursive}
        kids[ln] = names
    best = {}
    for v in obj.data.vertices:
        w, nm = 0., None
        for g in v.groups:
            if g.weight > w: w, nm = g.weight, groups.get(g.group)
        if nm is not None: best[v.index] = nm
    solid = set(info.solid_idx.tolist()) if info.solid_idx is not None else None
    out = {}
    for ln, names in kids.items():
        idx = [i for i, nm in best.items() if nm in names and (solid is None or i in solid)]
        if idx: out[ln] = np.array(idx, np.int32)
    return out


def _plant(cw):
    import bpy
    from . import anim as A
    info = cw.info
    if not info.legs or info.mesh_obj is None: return
    if not hasattr(info, '_leg_sets'): info._leg_sets = _leg_sets(info)
    sets = info._leg_sets
    if not sets: return
    dg = bpy.context.evaluated_depsgraph_get()
    obj = info.mesh_obj
    M = np.array(obj.matrix_world, float)
    worst = 0.
    loco = cw.name in ('walk', 'run') and info.gait in ('biped', 'bird', 'stomp')
    if loco:
        duty = A._gait_params(info, cw.name == 'run')['duty']
    for f in range(1, cw.span + 2):
        clear = {}
        if loco:                                                   # 抬脚那段脚尖要离地（不然脚尖贴着地往前拖）
            u = (f - 1) / float(cw.span)
            for ln in sets:
                lm = info.leg_meta[ln]
                ph = (0. if lm['side'] > 0 else .5) + (.25 if info.is_quad and lm['front'] > 0 else 0.)
                su = (u + ph) % 1.
                if su >= duty:
                    clear[ln] = .025 * math.sin((su - duty) / (1 - duty) * math.pi) ** .45
        for _ in range(2):                                         # 提一次再量一次（权重不全是 1 的点）
            A._apply_frame_pose_live(info, cw, f)
            dg.update()
            ev = obj.evaluated_get(dg)
            me = ev.to_mesh()
            co = np.empty(len(me.vertices) * 3); me.vertices.foreach_get('co', co)
            ev.to_mesh_clear()
            V = co.reshape(-1, 3)
            moved = False
            for ln, idx in sets.items():
                z = V[idx] @ M[2, :3] + M[2, 3]
                lo = float(z.min()) - clear.get(ln, 0.)
                if lo < -.002:
                    rec = cw._slot(ln, f)
                    lv = info.local_vec(ln, (0., 0., -lo))
                    rec['l'] = (rec['l'][0] + lv.x, rec['l'][1] + lv.y, rec['l'][2] + lv.z)
                    worst = min(worst, lo + clear.get(ln, 0.)); moved = True; clear[ln] = 0.
            if not moved: break
    print(f'PLANT {cw.name}: 最深 {worst:.3f} 已提回地面')


def _wide_arms(cw):
    """举起来的胳膊（离下垂方向超过 25°、往上抬的）改成往两边斜上方张开：抬多少还照原来的节奏，方向换成侧上方"""
    from mathutils import Quaternion, Vector
    info = cw.info
    for an in info.arms:
        b = info.bone_map[an]
        Rl = b.matrix_local.to_3x3()
        d0 = (b.tail_local - b.head_local).normalized()
        sd = info.side(an)
        goal = Vector((sd * .80, -.35, .50)).normalized()           # 举满时：往外、稍往前、斜向上
        for f, rec in cw._data.get(an, {}).items():
            q = Quaternion(rec['q'])
            d = Rl @ (q @ (Rl.inverted() @ d0))
            ang = math.degrees(d0.angle(d)) if d.length > 0 else 0
            if ang < 25 or d.z <= d0.z: continue
            k = min(1., (ang - 25) / 55.)
            t = (d * (1 - k) + goal * k).normalized()
            qw = d0.rotation_difference(t)                          # 世界里从下垂方向转到目标方向
            ax = Rl.inverted() @ qw.axis
            q2 = Quaternion(ax, qw.angle)
            rec['q'] = (q2.w, q2.x, q2.y, q2.z)


A_X, A_Y, A_Z = (1., 0., 0.), (0., 1., 0.), (0., 0., 1.)


def _punch(cw):
    """swipe 出招改成平着往前打的一拳（和 anim.py 里 swipe 同一套时间）"""
    from . import anim as A
    info = cw.info
    e = info.energy
    for f in range(1, cw.span + 2):
        if f <= 9:
            k = A._smoothstep((f - 1) / 8.0); lean = -16.0 * k; yaw = -18.0 * k; strike = 0.
        elif f <= 15:
            k = A._ease_out((f - 9) / 6.0); lean = -16.0 * (1 - k) + 22.0 * k; yaw = -18.0 + 42.0 * k; strike = k
        elif f <= 18:
            k = (f - 15) / 3.0; lean = 22.0 - 3.0 * k; yaw = 24.0 - 4.0 * k; strike = 1.0 - .15 * k
        else:
            k = A._smoothstep((f - 18) / 10.0); ov = math.sin(k * math.pi) * (1 - k)
            lean = 19.0 * (1 - k) - 3.0 * ov; yaw = 20.0 * (1 - k); strike = max(0., .85 * (1 - k))
        wind = A._smoothstep((f - 1) / 8.0) if f <= 9 else (max(0., 1. - strike) if f <= 15 else 0.)
        lean *= .45
        if info.body in cw._data and f in cw._data[info.body]:
            q = info.compose_rot(info.body, [(A_X, math.radians(lean * A._clamp(e, .6, 1.3))), (A_Z, math.radians(yaw))])
            cw._data[info.body][f]['q'] = (q.w, q.x, q.y, q.z)
        for an in info.arms:
            sd = info.side(an)
            if sd > 0:
                ax, ay = 50.0 * wind - 96.0 * strike, -20.0 * wind + 6.0 * strike
            else:
                ax, ay = -14.0 * wind + 30.0 * strike, -8.0 * strike
            q = info.compose_rot(an, [(A_X, math.radians(ax)), (A_Y, math.radians(ay))])
            cw._slot(an, f)['q'] = (q.w, q.x, q.y, q.z)
        A._apply_neck_head(cw, f, info, pit_deg=lean * .70, yaw_deg=-yaw * .45)
        for ln in info.legs:
            if info.leg_meta[ln]['front'] == 0:
                la = lean * .75 + 10.0 * info.leg_meta[ln]['side'] * strike
                q = info.compose_rot(ln, [(A_X, math.radians(la))])
                cw._slot(ln, f)['q'] = (q.w, q.x, q.y, q.z)


def _level_feet(w):
    """在动作写盘前，把每根 toe.* 骨头转回去，抵消它上面那串骨头（腿、身子）的转动：脚掌一直平平的，
    踩地那半拍脚趾不往地里扎、也不翘起来；动作自己给脚趾的抬一下照样保留"""
    from mathutils import Quaternion
    info = w.info
    bm = info.bone_map
    toes = [b for b in bm if b.startswith('toe.') and bm[b].parent is not None]
    last = w.span + 1

    def world_q(bn, f):
        rec = w._data.get(bn, {}).get(f)
        if rec is None:
            return Quaternion()
        R = bm[bn].matrix_local.to_quaternion()
        return R @ Quaternion(rec['q']) @ R.inverted()
    for tn in toes:
        Rt = bm[tn].matrix_local.to_quaternion()
        chain, b = [], bm[tn].parent
        while b is not None:
            chain.append(b.name); b = b.parent
        if not any(c in w._data for c in chain):
            continue
        fix = []
        for f in range(1, last + 1):
            Wt = Quaternion()
            for bn in reversed(chain):
                Wt = Wt @ world_q(bn, f)
            fix.append(Rt.inverted() @ Wt.inverted() @ Rt)
        # 腿几乎没转（待机、施法这类）就不给脚趾写动作：少一条通道，发布版小一点
        if tn not in w._data and max(2 * math.degrees(math.acos(min(1., abs(q.w)))) for q in fix) < 3.:
            continue
        for f, qf in zip(range(1, last + 1), fix):
            rec = w._slot(tn, f)
            if rec is None:
                break
            q = qf @ Quaternion(rec['q'])
            rec['q'] = (float(q.w), float(q.x), float(q.y), float(q.z))


def _shrink_props(w):
    """倒下时，飘着的挂件（prop.a 这类，不含 prop.hit / prop.faint）在身子倒地之前缩没：
    挂件跟着整个身子转，不缩的话会转到地底下去"""
    props = [b for b in w.info.bone_map if b.startswith('prop.') and b not in ('prop.hit', 'prop.faint')]
    last = w.span + 1
    for pn in props:
        for f in range(1, last + 1):
            k = (f - 1) / max(last - 1, 1)
            sc = max(1e-3, 1 - float(smoothstep(.12, .42, k)))
            w.set_raw_local(f, pn, scale_local=(sc, sc, sc))


def _pre_commit(cw):
    """anim 写每个动作之前调一次：按固定顺序跑这只怪兽开了的补丁"""
    hk = getattr(cw.info.mon, 'anim_hooks', None) or {}
    if hk.get('commit') is not None:
        _coil_commit(cw, hk['commit'])
    for fn in hk.get('fns', ()):
        fn(cw)
    o = cw.info.opt
    for fn in (o.get('fx') or ()):
        fn(cw)
    try:
        if o.get('punch') and cw.name == 'attack' and str(o.get('attack_style')) == 'swipe':
            _punch(cw)
        if o.get('arms_wide') and cw.name in ('cast', 'happy'):
            _wide_arms(cw)
        if o.get('plant') and cw.name != 'faint':
            _plant(cw)
    except Exception as ex:                                        # 补丁出错也照常导出，只打印
        print('动作补丁出错', cw.name, repr(ex))
    lv = o.get('level_feet')
    if lv and cw.name != 'faint' and (lv is True or cw.name in lv):
        _level_feet(cw)
    if cw.name == 'faint' and o.get('faint_props') == 'shrink':
        _shrink_props(cw)


def _register():
    try:
        from . import anim as _anim
    except Exception:                                              # 不在 Blender 里（没有 bpy / mathutils）就算了
        return
    if _pre_commit not in _anim.PRE_COMMIT:
        _anim.PRE_COMMIT.append(_pre_commit)


_register()
