# 回声岛 · 怪兽动作生成库（按 12 条动画原则与 11 种步态生成 8 个标准动作；规矩见 tools/blender/MONSTERS.md）
#
# 对外接口：
#   make_anims(arm, mon)        export.py 主入口：在骨架上生成 8 个固定名动作并推入 NLA，返回 {动作名: 秒数}
#   make_clips(arm, mon)        make_anims 别名
#   calc_stride(arm, mon)       算 walk / run 每周期不滑步步幅 {'walk': float, 'run': float}
#   write_stride_json(path, d)  把步幅字典写成 JSON 方便游戏或工具读取
#   CLIP_NAMES / GAIT_NAMES / ANIM_OPTS
#
# 固定动作名（严禁改名）：idle, walk, run, attack, cast, hit, faint, happy（30 fps，关键帧抽稀）
# 步幅记录：写入 action['stride'] 自定义属性与 mon.opt['_stride'] = {'walk': ..., 'run': ...}
# 脸部骨骼约定（与 kit/face.py 一致）：
#   lid.L / lid.R / prop.hit / prop.faint 隐藏时 loc=(0,0,0), scale=(1,1,1)；
#   显示时局部 loc=(0, pb.bone.length, 0), scale=(2,2,2)，1 帧干脆切换不穿模。

import json
import math
import os
import re
import numpy as np

__all__ = [
    'make_anims', 'make_clips', 'calc_stride', 'write_stride_json',
    'CLIP_NAMES', 'GAIT_NAMES', 'ANIM_OPTS',
]

FPS = 30
CLIP_NAMES = ('idle', 'walk', 'run', 'attack', 'cast', 'hit', 'faint', 'happy')
GAIT_NAMES = ('biped', 'quad', 'hop', 'slither', 'fly', 'float', 'swim', 'crawl', 'stomp', 'bird', 'roll')
ANIM_OPTS = {
    'energy': '整体活力与幅度倍数（默认 1.0，范围 0.3..1.8）',
    'heaviness': '重量感倍数（默认 1.0，stomp 默认 1.45，影响落地压扁与节拍）',
    'tail_wag': '尾巴摆动幅度倍数（默认 1.0，0 表示尾巴不动）',
    'ear_soft': '耳朵/头饰/触角柔韧滞后倍数（默认 1.0，0 为硬角，1.5 为软垂耳）',
    'wing_speed': '扇翅频率倍数（默认 1.0，蜂虫可设 1.8..2.2）',
    'hover': '悬空高度（fly/float 默认 0.14，swim 默认 0.12，落地怪默认 0.0）',
    'blink': '待机是否随机节奏眨眼（默认 True）',
    'habit': '待机小动作（auto / look / ear_flick / tail_wag / stretch / none）',
    'faint_dir': '倒下方向（auto / side / front / back）',
    'attack_style': '攻击方式（auto / lunge / swipe / tail / wing / stomp）',
    'stride_scale': '步幅微调倍数（默认 1.0）',
    'roll_mode': 'roll 步态模式（roll 整圈翻滚 / wobble 摇晃小蹦）',
    'idle_sec': '待机循环时长（秒，默认 3.0）',
    'plant': '脚踩进地里就提回地面（True；见 kit/motion.py，下面几个也是）',
    'arms_wide': '放招、高兴时举起的胳膊往两边张开（True）',
    'punch': "attack_style='swipe' 时平着往前出拳（True）",
    'level_feet': "走路时脚掌放平（True 或 ('walk', 'run')；要有 toe.* 骨头）",
    'faint_props': "倒下时飘着的道具缩没（'shrink'）",
    'fx': '逐帧小改动列表：[fx_buzz(…), fx_lag(…), fx_tail_attack(…)]',
}

# 写每个动作之前要跑的补丁：fn(cw)，由 kit/motion.py 登记（每只怪兽自己开，不开不动）
PRE_COMMIT = []

X_AXIS = (1.0, 0.0, 0.0)
Y_AXIS = (0.0, 1.0, 0.0)
Z_AXIS = (0.0, 0.0, 1.0)


def _clamp(v, lo, hi):
    return lo if v < lo else (hi if v > hi else v)


def _smoothstep(t):
    t = _clamp(t, 0.0, 1.0)
    return t * t * (3.0 - 2.0 * t)


def _ease_out(t):
    t = _clamp(t, 0.0, 1.0)
    return 1.0 - (1.0 - t) ** 3


def _ease_in(t):
    t = _clamp(t, 0.0, 1.0)
    return t * t * t


def _nat_key(s):
    return [int(p) if p.isdigit() else p.lower() for p in re.split(r'(\d+)', s)]


def _side_of(name, head_x=0.0):
    """左右判断：.L/.fl/.ml/.bl → +1，.R/.fr/.mr/.br → -1"""
    low = name.lower()
    if '.' in low:
        suf = low.split('.')[-1]
        if suf in ('l', 'fl', 'ml', 'bl') or suf.endswith('l'):
            return 1
        if suf in ('r', 'fr', 'mr', 'br') or suf.endswith('r'):
            return -1
    return 1 if head_x >= 0.0 else -1


def _front_rank(name):
    """前后层级：前腿 +1，中腿 0，后腿 -1，普通两足 0"""
    low = name.lower()
    if '.' in low:
        suf = low.split('.')[-1]
        if suf.startswith('f'):
            return 1
        if suf.startswith('b'):
            return -1
        if suf.startswith('m'):
            return 0
    return 0


def _iter_fcurves(act):
    """兼容 Blender 5.x 分层槽位 Action 与旧版 Action 的 F-Curve 迭代"""
    if hasattr(act, 'fcurves'):
        yield from act.fcurves
        return
    for lyr in getattr(act, 'layers', ()):
        for st in getattr(lyr, 'strips', ()):
            for cb in getattr(st, 'channelbags', ()):
                yield from cb.fcurves


def _find_skinned_mesh(arm):
    """找到绑在 arm 上的蒙皮网格对象（用于 faint 精确接地）"""
    import bpy
    for o in bpy.data.objects:
        if o.type != 'MESH':
            continue
        if o.parent == arm:
            return o
        for m in o.modifiers:
            if m.type == 'ARMATURE' and m.object == arm:
                return o
    return None


def _solid_vert_indices(mon, mesh_obj):
    """筛出非飘浮、非眼皮/表情覆盖件的实体顶点索引，供落地高度计算"""
    if mesh_obj is None:
        return None
    n_all = len(mesh_obj.data.vertices)
    if n_all == 0 or mon is None or not mon.parts:
        return None
    non_empty = [p for p in mon.parts if len(p.v) > 0 and p.f is not None and len(p.f) > 0]
    if sum(len(p.v) for p in non_empty) != n_all:
        return np.arange(n_all, dtype=np.int32)
    idx = []
    off = 0
    for p in non_empty:
        n = len(p.v)
        bn = p.bone if isinstance(p.bone, str) else ''
        is_overlay = bn.startswith(('lid.', 'prop.hit', 'prop.faint'))
        if (not p.loose) and (not is_overlay):
            idx.append(np.arange(off, off + n, dtype=np.int32))
        off += n
    return np.concatenate(idx) if idx else np.arange(n_all, dtype=np.int32)


# ---------- 骨架自动解析与几何尺寸测量 ----------

class _RigInfo:
    """扫描骨架全部骨头与尺寸，让动作自动适配无腿、无头、多腿、长颈、双节翅等任意体型"""

    def __init__(self, arm, mon):
        self.arm = arm
        self.mon = mon
        self.gait = (getattr(mon, 'gait', 'biped') or 'biped').lower()
        self.opt = dict(getattr(mon, 'opt', {}) or {})

        bones = list(arm.data.bones)
        self.bone_map = {b.name: b for b in bones}
        deform = [b for b in bones if b.use_deform]
        names = [b.name for b in deform]

        self.has_root = 'root' in self.bone_map
        self.body = 'body' if 'body' in self.bone_map else (names[0] if names else None)
        self.spines = sorted([n for n in names if n.startswith('spine')], key=_nat_key)
        self.necks = sorted([n for n in names if n.startswith('neck')], key=_nat_key)
        self.head = 'head' if 'head' in self.bone_map else None
        self.jaw = 'jaw' if 'jaw' in self.bone_map else None
        self.tails = sorted([n for n in names if n.startswith('tail')], key=_nat_key)
        self.legs = sorted([n for n in names if n.startswith('leg.') or re.match(r'^leg\d', n)], key=_nat_key)
        self.toes = sorted([n for n in names if n.startswith(('toe.', 'foot.'))], key=_nat_key)
        self.arms = sorted([n for n in names if n.startswith('arm.')], key=_nat_key)
        self.hands = sorted([n for n in names if n.startswith('hand.')], key=_nat_key)
        self.ears = sorted([n for n in names if n.startswith(('ear.', 'horn.', 'crest.'))], key=_nat_key)

        all_wings = sorted([n for n in names if n.startswith('wing')], key=_nat_key)
        self.wings_inner = []
        self.wings_outer = []
        for wn in all_wings:
            par = self.bone_map[wn].parent
            if par is not None and par.name.startswith('wing'):
                self.wings_outer.append(wn)
            else:
                self.wings_inner.append(wn)

        self.fins = sorted([n for n in names if n.startswith('fin.')], key=_nat_key)
        self.lids = sorted([n for n in names if n.startswith('lid.')], key=_nat_key)
        self.prop_hit = 'prop.hit' if 'prop.hit' in self.bone_map else None
        self.prop_faint = 'prop.faint' if 'prop.faint' in self.bone_map else None
        self.props = sorted([n for n in names if n.startswith('prop.') and n not in ('prop.hit', 'prop.faint')], key=_nat_key)

        # 逐条腿记录左右、前后排位与有效腿长
        self.leg_meta = {}
        if self.legs:
            # 用骨头起点 y 辅助识别任意数量多腿的前后顺序
            ys = [float(self.bone_map[ln].head_local.y) for ln in self.legs]
            y_lo, y_hi = min(ys), max(ys)
            y_span = y_hi - y_lo
            for ln in self.legs:
                b = self.bone_map[ln]
                sd = _side_of(ln, float(b.head_local.x))
                fr = _front_rank(ln)
                if fr == 0 and y_span > 0.08 and len(self.legs) >= 4:
                    rel = (float(b.head_local.y) - y_lo) / y_span
                    fr = 1 if rel < 0.33 else (-1 if rel > 0.67 else 0)
                drop = max(0.0, float(b.head_local.z - b.tail_local.z))
                blen = float((b.tail_local - b.head_local).length)
                eff_len = max(0.11, drop if drop > 0.05 else blen)
                par_name = b.parent.name if b.parent else 'root'
                self.leg_meta[ln] = {
                    'side': sd, 'front': fr, 'len': eff_len,
                    'head_z': float(b.head_local.z), 'head_y': float(b.head_local.y),
                    'parent': par_name,
                }

        # 网格包围盒与躯干朝向
        self.mesh_obj = _find_skinned_mesh(arm)
        self.solid_idx = _solid_vert_indices(mon, self.mesh_obj)
        if self.mesh_obj is not None and len(self.mesh_obj.data.vertices) > 0:
            n_v = len(self.mesh_obj.data.vertices)
            co = np.empty(n_v * 3, dtype=float)
            self.mesh_obj.data.vertices.foreach_get('co', co)
            V = co.reshape(n_v, 3)
            if self.solid_idx is not None and len(self.solid_idx) > 0:
                V = V[self.solid_idx]
            self.bmin = V.min(axis=0)
            self.bmax = V.max(axis=0)
        else:
            pts = [np.array(b.head_local, float) for b in deform] + [np.array(b.tail_local, float) for b in deform]
            P = np.asarray(pts, float) if pts else np.array([[0, 0, 0], [0, 0, 1]], float)
            self.bmin = P.min(axis=0)
            self.bmax = P.max(axis=0)

        sz = self.bmax - self.bmin
        self.width = max(0.20, float(sz[0]))
        self.depth = max(0.20, float(sz[1]))
        self.height = max(0.30, float(sz[2]))
        self.center_z = float(0.5 * (self.bmin[2] + self.bmax[2]))
        self.leg_len = float(np.mean([m['len'] for m in self.leg_meta.values()])) if self.leg_meta else 0.22
        self.is_quad = len(self.legs) == 4 and any(m['front'] > 0 for m in self.leg_meta.values()) and any(m['front'] < 0 for m in self.leg_meta.values())
        self.is_hex = len(self.legs) >= 6

        # 躯干竖直还是水平（影响体积极致守恒呼吸与前倾轴）
        self.body_horiz = False
        if self.body and self.body in self.bone_map:
            bb = self.bone_map[self.body]
            dv = bb.tail_local - bb.head_local
            self.body_horiz = abs(dv.y) > abs(dv.z) * 1.15

        # 动作旋钮参数（带合理默认与安全区间）
        self.energy = _clamp(float(self.opt.get('energy', 1.0)), 0.3, 1.8)
        default_heavy = 1.45 if self.gait == 'stomp' else 1.0
        self.heaviness = _clamp(float(self.opt.get('heaviness', default_heavy)), 0.4, 2.0)
        self.tail_wag = _clamp(float(self.opt.get('tail_wag', 1.0)), 0.0, 2.0)
        self.ear_soft = _clamp(float(self.opt.get('ear_soft', 1.0)), 0.0, 2.0)
        self.wing_speed = _clamp(float(self.opt.get('wing_speed', 1.0)), 0.3, 2.5)
        self.airborne = self.gait in ('fly', 'float', 'swim')
        default_hover = 0.14 if self.gait in ('fly', 'float') else (0.12 if self.gait == 'swim' else 0.0)
        self.hover = float(self.opt.get('hover', default_hover))
        self.blink = bool(self.opt.get('blink', True))
        self.habit = str(self.opt.get('habit', 'auto')).lower()
        self.faint_dir = str(self.opt.get('faint_dir', 'auto')).lower()
        self.attack_style = str(self.opt.get('attack_style', 'auto')).lower()
        self.stride_scale = _clamp(float(self.opt.get('stride_scale', 1.0)), 0.3, 2.5)
        self.roll_mode = str(self.opt.get('roll_mode', 'roll')).lower()

        # 预缓存每根骨头的局部变换逆矩阵与世界 Z 对应的局部轴（用于精确体积守恒压扁拉长）
        self._inv3 = {}
        self._z_axis_idx = {}
        for b in bones:
            R = b.matrix_local.to_3x3()
            invR = R.inverted()
            self._inv3[b.name] = invR
            from mathutils import Vector
            zl = invR @ Vector((0.0, 0.0, 1.0))
            self._z_axis_idx[b.name] = int(np.argmax([abs(zl.x), abs(zl.y), abs(zl.z)]))

    def side(self, name):
        b = self.bone_map.get(name)
        return _side_of(name, float(b.head_local.x) if b else 0.0)

    def local_rot(self, name, axis, ang):
        from mathutils import Quaternion, Vector
        invR = self._inv3[name]
        a = (invR @ Vector(axis)).normalized()
        return Quaternion(a, ang)

    def compose_rot(self, name, rots):
        from mathutils import Quaternion
        q = Quaternion((1.0, 0.0, 0.0, 0.0))
        for axis, ang in (rots or ()):
            if abs(ang) > 1e-7:
                q = self.local_rot(name, axis, ang) @ q
        return q

    def local_vec(self, name, v):
        from mathutils import Vector
        return self._inv3[name] @ Vector(v)

    def vol_scale(self, name, sz):
        """保持体积不变的竖向压扁/拉长：世界 Z 对应轴乘 sz，另两轴乘 1/sqrt(sz)"""
        sz = _clamp(float(sz), 0.65, 1.45)
        sr = 1.0 / math.sqrt(sz)
        ax = self._z_axis_idx.get(name, 1)
        out = [sr, sr, sr]
        out[ax] = sz
        return (out[0], out[1], out[2])


# ---------- 采样缓冲 + RDP 关键帧抽稀 + Action 落盘 ----------

def _rdp_indices(frames, vals, tol):
    """Ramer-Douglas-Peucker 折线抽稀，保留线性插值误差不超过 tol 的最少关键帧索引"""
    n = len(frames)
    if n <= 2:
        return list(range(n))
    keep = {0, n - 1}
    stack = [(0, n - 1)]
    while stack:
        i0, i1 = stack.pop()
        if i1 - i0 <= 1:
            continue
        f0, f1 = float(frames[i0]), float(frames[i1])
        v0, v1 = vals[i0], vals[i1]
        df = max(f1 - f0, 1e-9)
        best_i = -1
        best_e = tol
        for i in range(i0 + 1, i1):
            t = (float(frames[i]) - f0) / df
            interp = v0 + (v1 - v0) * t
            err = float(np.max(np.abs(vals[i] - interp)))
            if err > best_e:
                best_e = err
                best_i = i
        if best_i >= 0:
            keep.add(best_i)
            stack.append((i0, best_i))
            stack.append((best_i, i1))
    return sorted(keep)


class _ClipWriter:
    """收集逐帧骨头姿势，自动去除静止通道并用 RDP 抽稀关键帧，写入干净的线性 Action + NLA"""

    def __init__(self, info, name, span_frames, loop=False):
        self.info = info
        self.arm = info.arm
        self.name = name
        self.span = int(span_frames)  # 帧数跨度，关键帧范围 1 .. span+1，时长 span / 30 s
        self.loop = bool(loop)
        # tracks[bone][frame] = {'q': (w,x,y,z), 'l': (x,y,z), 's': (x,y,z)}
        self._data = {}
        self._exact_bones = set()  # 眼皮/表情骨不抽稀，保留精确 1 帧跳变

    def _slot(self, bone, frame):
        if bone is None or bone not in self.info.bone_map:
            return None
        bdict = self._data.setdefault(bone, {})
        rec = bdict.get(frame)
        if rec is None:
            rec = {'q': (1.0, 0.0, 0.0, 0.0), 'l': (0.0, 0.0, 0.0), 's': (1.0, 1.0, 1.0)}
            bdict[frame] = rec
        return rec

    def set(self, frame, bone, rot=None, loc=None, scale=None, squash=None):
        """设置第 frame 帧（1-based）骨头的世界轴旋转、世界空间位移、局部缩放或体积守恒压扁"""
        rec = self._slot(bone, int(frame))
        if rec is None:
            return
        if rot is not None:
            q = self.info.compose_rot(bone, rot)
            rec['q'] = (float(q.w), float(q.x), float(q.y), float(q.z))
        if loc is not None:
            lv = self.info.local_vec(bone, loc)
            rec['l'] = (float(lv.x), float(lv.y), float(lv.z))
        if squash is not None:
            rec['s'] = self.info.vol_scale(bone, squash)
        elif scale is not None:
            if isinstance(scale, (int, float)):
                s = float(scale)
                rec['s'] = (s, s, s)
            else:
                rec['s'] = (float(scale[0]), float(scale[1]), float(scale[2]))

    def set_raw_local(self, frame, bone, loc_local=None, scale_local=None, exact=False):
        """直接写骨头局部空间位置与缩放（专供眼皮 lid.* 与表情覆盖骨 prop.hit/prop.faint）"""
        rec = self._slot(bone, int(frame))
        if rec is None:
            return
        if loc_local is not None:
            rec['l'] = (float(loc_local[0]), float(loc_local[1]), float(loc_local[2]))
        if scale_local is not None:
            rec['s'] = (float(scale_local[0]), float(scale_local[1]), float(scale_local[2]))
        if exact:
            self._exact_bones.add(bone)

    def overlay_span(self, bone, ranges):
        """按 @face 约定给眼皮/表情骨打干脆 1 帧弹出/隐藏关键帧；ranges=[(show_start, show_end), ...]"""
        if bone is None or bone not in self.info.bone_map:
            return
        length = float(self.info.bone_map[bone].length)
        last_f = self.span + 1
        shown_set = set()
        for f0, f1 in ranges:
            for f in range(max(1, int(f0)), min(last_f, int(f1)) + 1):
                shown_set.add(f)

        # 只在首尾与状态切换边界打帧（隐藏 -> 显示 1 帧切完，零中间半透穿模）
        key_frames = {1, last_f}
        for f in range(1, last_f):
            if (f in shown_set) != ((f + 1) in shown_set):
                key_frames.add(f)
                key_frames.add(f + 1)
        for f in sorted(key_frames):
            if f in shown_set:
                self.set_raw_local(f, bone, loc_local=(0.0, length, 0.0), scale_local=(2.0, 2.0, 2.0), exact=True)
            else:
                self.set_raw_local(f, bone, loc_local=(0.0, 0.0, 0.0), scale_local=(1.0, 1.0, 1.0), exact=True)

    def commit(self, stride=None, tol_loc=0.0045, tol_rot=0.0085, tol_scl=0.0065):
        """写入 Blender Action（仅活跃通道 + RDP 抽稀 + LINEAR 插值）并挂入 NLA 轨道，返回秒数"""
        import bpy

        for fn in PRE_COMMIT:                      # 先让这只怪兽开了的补丁改一遍逐帧姿势
            fn(self)
        arm = self.arm
        arm.animation_data_create()
        act = bpy.data.actions.new(self.name)
        arm.animation_data.action = act

        # 清空当前姿态避免串帧
        for pb in arm.pose.bones:
            pb.rotation_mode = 'QUATERNION'
            pb.rotation_quaternion = (1.0, 0.0, 0.0, 0.0)
            pb.location = (0.0, 0.0, 0.0)
            pb.scale = (1.0, 1.0, 1.0)

        last_f = self.span + 1
        wrote_any = False

        for bn, fdict in self._data.items():
            pb = arm.pose.bones.get(bn)
            if pb is None or not fdict:
                continue
            frames = sorted(fdict.keys())
            qs = np.array([fdict[f]['q'] for f in frames], dtype=float)
            ls = np.array([fdict[f]['l'] for f in frames], dtype=float)
            ss = np.array([fdict[f]['s'] for f in frames], dtype=float)

            # 四元数半球连续化（相邻点积 >= 0，保证 360° 翻滚与任意旋转都走预定最短弧）
            for i in range(1, len(qs)):
                if float(np.dot(qs[i], qs[i - 1])) < 0.0:
                    qs[i] = -qs[i]

            is_exact = bn in self._exact_bones

            # 1. 旋转通道
            q_id = np.array([1.0, 0.0, 0.0, 0.0])
            rot_dev = np.max(np.minimum(np.max(np.abs(qs - q_id), axis=1), np.max(np.abs(qs + q_id), axis=1)))
            if rot_dev > 5e-4:
                keep = list(range(len(frames))) if is_exact else _rdp_indices(frames, qs, tol_rot)
                for idx in keep:
                    pb.rotation_quaternion = tuple(qs[idx].tolist())
                    pb.keyframe_insert('rotation_quaternion', frame=frames[idx])
                wrote_any = True

            # 2. 位移通道
            loc_dev = float(np.max(np.abs(ls)))
            if loc_dev > 3e-4:
                keep = list(range(len(frames))) if is_exact else _rdp_indices(frames, ls, tol_loc)
                for idx in keep:
                    pb.location = tuple(ls[idx].tolist())
                    pb.keyframe_insert('location', frame=frames[idx])
                wrote_any = True

            # 3. 缩放通道
            scl_dev = float(np.max(np.abs(ss - 1.0)))
            if scl_dev > 5e-4:
                keep = list(range(len(frames))) if is_exact else _rdp_indices(frames, ss, tol_scl)
                for idx in keep:
                    pb.scale = tuple(ss[idx].tolist())
                    pb.keyframe_insert('scale', frame=frames[idx])
                wrote_any = True

        # 确保动作帧范围精确覆盖 1 .. span+1（哪怕极简无运动也有首尾帧）
        if not wrote_any and self.info.body and self.info.body in arm.pose.bones:
            pb = arm.pose.bones[self.info.body]
            pb.location = (0.0, 0.0, 0.0)
            pb.keyframe_insert('location', frame=1)
            pb.keyframe_insert('location', frame=last_f)

        # 全部 F-Curve 设为 LINEAR（消除贝塞尔过冲，与 glTF/Three.js 采样 100% 一致）
        for fc in _iter_fcurves(act):
            for kp in fc.keyframe_points:
                kp.interpolation = 'LINEAR'
            fc.update()

        if stride is not None:
            act['stride'] = round(float(stride), 4)

        ad = arm.animation_data
        tr = ad.nla_tracks.new()
        tr.name = self.name
        tr.strips.new(self.name, 1, act)
        ad.action = None
        return act, round(self.span / float(FPS), 4)


# ---------- 核心运动学组件（零滑步腿部、翅膀折扇、尾巴行波、耳朵滞后） ----------

def _leg_kinematics(phase, amp_rad, duty, lift, leg_len, stomp=False):
    """单条腿在周期相位 phase∈[0,1) 的精确运动学：
    支撑期脚底沿角色局部 +Y 匀速后扫（零滑步），脚底严格贴 z=0，绝不缩腿导致脚离开地面；
    摆动期由髋关节轻微屈缩（沿骨头缩短）+ 极微抬髋完成抬脚，髋部牢牢留在躯干里绝不穿背。
    返回 (ang_x, z_off, bone_len_scale)"""
    u = phase % 1.0
    y_reach = leg_len * math.sin(amp_rad)
    if u < duty:
        s = u / duty  # 0（脚触地在前）→ 1（蹬离在后）
        y_loc = -y_reach + 2.0 * y_reach * s
        ang = math.asin(_clamp(y_loc / max(leg_len, 1e-4), -0.94, 0.94))
        # 单骨摆臂弧长抬升补偿（限制下移幅度保髋不脱节，同时脚底稳贴地面）
        arc_drop = max(-0.022, -leg_len * (1.0 - math.cos(ang)))
        return ang, arc_drop, 1.0
    else:
        s = (u - duty) / max(1.0 - duty, 1e-4)  # 0 → 1 悬空前摆
        if stomp:
            # 重型巨人：沉稳抬腿 → 干脆砸落
            s_ang = _smoothstep(s)
            ang = amp_rad * (1.0 - 2.0 * s_ang)
            sw = math.sin(s * math.pi) ** 0.85
        else:
            ang = amp_rad * math.cos(math.pi * s)
            sw = math.sin(s * math.pi)
        # 髋部只做极轻微抬升（≤0.016 不穿背），主要靠沿腿骨自然屈缩（约 18-24%）把脚干脆抬离地面
        z_up = min(0.016, lift * 0.22) * sw
        tuck_frac = _clamp((lift * 0.82) / max(leg_len, 0.08), 0.14, 0.26)
        tuck = 1.0 - tuck_frac * sw
        return ang, z_up, tuck


def _wing_angles(phase, flap_deg, sweep_deg=14.0, fold_deg=26.0, glide=False):
    """带收折与翼尖延迟的扇翅角度：
    下拍舒展有力，上抬向后微收、外翼滞后 ~65°，返回 (inner_y, inner_z, inner_x, outer_y, outer_z)"""
    t = phase * 2.0 * math.pi
    if glide:
        # 地面待机/轻晃：温柔折叠呼吸
        iy = math.radians(flap_deg) * math.sin(t)
        iz = math.radians(sweep_deg * 0.4) * math.sin(t - 0.6)
        ix = math.radians(4.0) * math.cos(t)
        oy = math.radians(fold_deg * 0.35) * math.sin(t - 0.9)
        oz = math.radians(sweep_deg * 0.3) * math.sin(t - 1.1)
        return iy, iz, ix, oy, oz
    # 不对称拍翅波形：下拍稍快更有力，上抬略舒缓并向后微收折
    wave = math.sin(t) + 0.14 * math.sin(2.0 * t - 0.35)
    iy = math.radians(flap_deg) * wave
    iz = math.radians(sweep_deg) * math.cos(t)
    ix = math.radians(9.0) * math.cos(t)
    # 外节翼尖滞后 ~58°，自然柔顺跟甩（不过度折过直角）
    oy = math.radians(fold_deg) * (math.sin(t - 1.0) - 0.12)
    oz = math.radians(sweep_deg * 0.55) * math.sin(t - 1.15)
    return iy, iz, ix, oy, oz


def _apply_wings(cw, f, info, phase, flap_deg, sweep_deg=14.0, fold_deg=26.0, glide=False):
    iy, iz, ix, oy, oz = _wing_angles(phase, flap_deg, sweep_deg, fold_deg, glide=glide)
    for wn in info.wings_inner:
        sd = info.side(wn)
        cw.set(f, wn, rot=[(Y_AXIS, sd * iy), (Z_AXIS, sd * iz), (X_AXIS, ix)])
    for wn in info.wings_outer:
        sd = info.side(wn)
        cw.set(f, wn, rot=[(Y_AXIS, sd * oy), (Z_AXIS, sd * oz)])


def _apply_tail_wave(cw, f, info, phase, total_yaw_deg, total_pitch_deg=0.0, lag=0.72, pitch_off=0.0):
    """尾巴行波：整条尾按节数平分总摆幅，越往尾尖滞后越大、微微放大鞭梢感"""
    n = len(info.tails)
    if n == 0 or info.tail_wag <= 1e-4:
        return
    t = phase * 2.0 * math.pi
    base_yaw = math.radians(total_yaw_deg * info.tail_wag) / max(1.0, n ** 0.75)
    base_pit = math.radians(total_pitch_deg * info.tail_wag) / max(1.0, n ** 0.75)
    for i, tn in enumerate(info.tails):
        gain = 0.85 + 0.30 * (i / max(1, n - 1))
        yw = base_yaw * gain * math.sin(t - i * lag)
        pt = math.radians(pitch_off) / n + base_pit * gain * math.sin(t * 2.0 - i * lag)
        cw.set(f, tn, rot=[(Z_AXIS, yw), (X_AXIS, pt)])


def _apply_ears(cw, f, info, phase, flop_x_deg, sway_y_deg=0.0, lag=0.65, extra_l=(0.0, 0.0)):
    """耳朵/头饰/触角柔韧滞后（跟随身体起伏慢半拍晃动）"""
    if not info.ears or info.ear_soft <= 1e-4:
        return
    t = phase * 2.0 * math.pi
    soft = info.ear_soft
    for i, en in enumerate(info.ears):
        sd = info.side(en)
        ex, ey = extra_l if i == 0 else (0.0, 0.0)
        rx = math.radians(flop_x_deg * soft) * math.sin(t - lag) + math.radians(ex)
        ry = sd * math.radians(sway_y_deg * soft) * math.sin(t - lag + 0.3) + sd * math.radians(ey)
        cw.set(f, en, rot=[(X_AXIS, rx), (Y_AXIS, ry)])


def _apply_fins(cw, f, info, phase, yaw_deg=14.0, roll_deg=8.0):
    if not info.fins:
        return
    t = phase * 2.0 * math.pi
    for fn in info.fins:
        sd = info.side(fn)
        back_lag = 1.1 if _front_rank(fn) < 0 else 0.0
        yw = sd * math.radians(yaw_deg) * math.sin(t - back_lag)
        rl = sd * math.radians(roll_deg) * math.cos(t - back_lag)
        cw.set(f, fn, rot=[(Z_AXIS, yw), (Y_AXIS, rl)])


def _apply_props(cw, f, info, phase, bob=0.025, tilt_deg=6.0):
    """通用飘浮挂件（光环/星辰/火苗等，严禁碰 prop.hit 与 prop.faint）"""
    if not info.props:
        return
    t = phase * 2.0 * math.pi
    for i, pn in enumerate(info.props):
        ph = t - i * 0.9
        cw.set(f, pn, loc=(0.0, 0.0, bob * math.sin(ph)),
               rot=[(Y_AXIS, math.radians(tilt_deg) * math.cos(ph))])


def _apply_neck_head(cw, f, info, pit_deg, yaw_deg=0.0, roll_deg=0.0, lag_pit=0.0):
    """把点头/转头/歪头自然分配到长颈链（neck*）与 head 上，无头怪兽自动跳过"""
    chain = list(info.necks) + ([info.head] if info.head else [])
    if not chain:
        return
    n = len(chain)
    # 脖子分走约 45% 弯曲，头部保留 55% 表情重心
    if n == 1:
        ws = [1.0]
    else:
        ws = [0.45 / (n - 1)] * (n - 1) + [0.55]
    for i, bn in enumerate(chain):
        w = ws[i]
        p = pit_deg * w + (lag_pit if i == n - 1 else 0.0)
        cw.set(f, bn, rot=[(X_AXIS, math.radians(p)), (Z_AXIS, math.radians(yaw_deg * w)),
                           (Y_AXIS, math.radians(roll_deg * w))])


# ---------- 步态参数与不滑步步幅计算 ----------

def _gait_params(info, is_run):
    """统一给出各步态 walk / run 的帧跨度、步幅（米/周期）与核心幅度，确保动画与步幅数据完全同源"""
    g = info.gait
    e = info.energy
    h = info.heaviness
    L = info.leg_len
    sc = info.stride_scale

    if g == 'biped':
        span = int(round((14 if is_run else 20) * (0.85 + 0.15 * h)))
        amp = math.radians((36.0 if is_run else 27.0) * _clamp(0.75 + 0.25 * e, 0.7, 1.25))
        duty = 0.36 if is_run else 0.50
        stride = (2.0 * L * math.sin(amp) / duty) * sc if info.legs else (0.75 if is_run else 0.45) * info.height * sc
        return {'span': span, 'amp': amp, 'duty': duty, 'stride': stride}

    if g == 'bird':
        span = int(round((13 if is_run else 18) * (0.88 + 0.12 * h)))
        amp = math.radians((35.0 if is_run else 26.0) * _clamp(0.75 + 0.25 * e, 0.7, 1.25))
        duty = 0.38 if is_run else 0.50
        stride = (2.0 * L * math.sin(amp) / duty) * sc if info.legs else (0.72 if is_run else 0.46) * info.height * sc
        return {'span': span, 'amp': amp, 'duty': duty, 'stride': stride}

    if g == 'quad':
        span = int(round((14 if is_run else 20) * (0.85 + 0.15 * h)))
        amp = math.radians((35.0 if is_run else 26.0) * _clamp(0.75 + 0.25 * e, 0.7, 1.25))
        duty = 0.38 if is_run else 0.58
        spine_bonus = 0.12 * info.depth if is_run else 0.0
        stride = ((2.0 * L * math.sin(amp) / duty) + spine_bonus) * sc if info.legs else (1.10 if is_run else 0.62) * info.depth * sc
        return {'span': span, 'amp': amp, 'duty': duty, 'stride': stride}

    if g == 'hop':
        span = int(round((14 if is_run else 18) * (0.85 + 0.15 * h)))
        hop_h = (0.30 if is_run else 0.22) * (0.78 + 0.22 * e) / (0.72 + 0.28 * h)
        stride = (0.98 if is_run else 0.62) * max(0.7, info.height) * sc
        return {'span': span, 'hop_h': hop_h, 'stride': stride}

    if g == 'slither':
        span = int(round((16 if is_run else 24) * (0.85 + 0.15 * h)))
        stride = (1.15 if is_run else 0.68) * max(0.7, info.depth) * sc
        return {'span': span, 'stride': stride}

    if g == 'fly':
        ws = info.wing_speed
        span = max(10, int(round((13 if is_run else 18) / _clamp(ws, 0.55, 1.8))))
        stride = (1.45 if is_run else 0.88) * max(0.7, info.height) * sc
        return {'span': span, 'stride': stride}

    if g == 'float':
        span = int(round((16 if is_run else 24) * (0.88 + 0.12 * h)))
        stride = (1.20 if is_run else 0.72) * max(0.7, info.height) * sc
        return {'span': span, 'stride': stride}

    if g == 'swim':
        span = int(round((14 if is_run else 22) * (0.88 + 0.12 * h)))
        stride = (1.35 if is_run else 0.78) * max(0.7, info.depth) * sc
        return {'span': span, 'stride': stride}

    if g == 'crawl':
        span = int(round((12 if is_run else 18) * (0.88 + 0.12 * h)))
        amp = math.radians((32.0 if is_run else 25.0) * _clamp(0.75 + 0.25 * e, 0.7, 1.25))
        duty = 0.50
        stride = (2.0 * L * math.sin(amp) / duty) * sc if info.legs else (0.58 if is_run else 0.36) * info.depth * sc
        return {'span': span, 'amp': amp, 'duty': duty, 'stride': stride}

    if g == 'stomp':
        span = int(round((20 if is_run else 28) * _clamp(0.72 + 0.22 * h, 0.8, 1.35)))
        amp = math.radians((28.0 if is_run else 22.0) * _clamp(0.80 + 0.20 * e, 0.7, 1.2))
        duty = 0.54 if is_run else 0.62
        stride = (2.0 * L * math.sin(amp) / duty) * sc if info.legs else (0.72 if is_run else 0.48) * info.height * sc
        return {'span': span, 'amp': amp, 'duty': duty, 'stride': stride}

    if g == 'roll':
        span = int(round((13 if is_run else 18) * (0.85 + 0.15 * h)))
        R = max(0.18, 0.5 * info.height)
        if info.roll_mode == 'wobble':
            stride = (0.90 if is_run else 0.54) * max(0.6, info.height) * sc
        else:
            # 精确无滑滚动一周步幅 = 2πR
            stride = (2.0 * math.pi * R) * sc
        return {'span': span, 'radius': R, 'stride': stride}

    # 未知步态默认按 biped 处理
    span = 14 if is_run else 20
    amp = math.radians(34.0 if is_run else 26.0)
    duty = 0.38 if is_run else 0.50
    stride = (2.0 * L * math.sin(amp) / duty) * sc if info.legs else (0.75 if is_run else 0.45) * sc
    return {'span': span, 'amp': amp, 'duty': duty, 'stride': stride}


def calc_stride(arm, mon):
    """计算怪兽 walk 与 run 每周期的不滑步步幅（单位：Blender 米/周期）"""
    info = _RigInfo(arm, mon)
    pw = _gait_params(info, is_run=False)
    pr = _gait_params(info, is_run=True)
    return {'walk': round(float(pw['stride']), 4), 'run': round(float(pr['stride']), 4)}


def write_stride_json(filepath, data):
    """把一只或多只怪兽的步幅字典写出为 JSON 文件，便于游戏或脚本读取"""
    os.makedirs(os.path.dirname(os.path.abspath(filepath)), exist_ok=True)
    with open(filepath, 'w', encoding='utf-8') as f:
        json.dump(data, f, ensure_ascii=False, indent=2)
    return filepath


# ---------- 8 个标准动作实现 ----------

def _make_idle(info):
    """1. idle（循环，默认 3.0s）：体积守恒呼吸、重心微晃、耳尾延迟、不等间隔眨眼、偶发小习惯"""
    span = max(60, int(round(float(info.opt.get('idle_sec', 3.0)) * FPS)))
    cw = _ClipWriter(info, 'idle', span, loop=True)
    e = info.energy
    h = info.heaviness
    g = info.gait

    # 选择偶发小习惯（落在第 2 个呼吸周期中段，首尾自然淡入淡出无缝循环）
    habit = info.habit
    if habit == 'auto':
        if info.ears and info.ear_soft >= 0.4:
            habit = 'ear_flick'
        elif info.head:
            habit = 'look'
        elif info.tails and info.tail_wag >= 0.4:
            habit = 'tail_wag'
        else:
            habit = 'stretch'

    # 翼拍整周期次数（保证循环头尾相接无跳变）
    wing_cycles = max(2, int(round((5 if g == 'fly' else 2) * info.wing_speed)))

    for f in range(1, span + 2):
        u = (f - 1) / float(span)  # 0 .. 1（u=1 与 u=0 完全一致）
        t1 = u * 2.0 * math.pi      # 1 周期（3.0s）：重心慢移
        t2 = u * 4.0 * math.pi      # 2 周期（1.5s/次）：呼吸节拍

        # 偶发小习惯包络（u ∈ [0.46, 0.74] 钟形凸起，两端严格为 0）
        hab_k = 0.0
        if 0.46 < u < 0.74:
            hs = (u - 0.46) / 0.28
            hab_k = math.sin(hs * math.pi) ** 2

        # 1. 根骨高度与飘浮感
        if g == 'fly':
            # 扇翅反相起伏（下拍把身体托起）
            rz = info.hover + 0.032 * e * math.sin(u * wing_cycles * 2.0 * math.pi - 0.5)
            rx_sway = 0.012 * math.sin(t1)
        elif g == 'float':
            rz = info.hover + 0.042 * e * math.sin(t2) + 0.012 * math.sin(t1)
            rx_sway = 0.016 * math.sin(t1)
        elif g == 'swim':
            rz = info.hover + 0.024 * e * math.sin(t2)
            rx_sway = 0.015 * math.sin(t1)
        else:
            rz = info.hover
            rx_sway = 0.0

        if abs(rz) > 1e-5 or abs(rx_sway) > 1e-5:
            cw.set(f, 'root', loc=(rx_sway, 0.0, rz))

        # 2. 躯干：体积守恒呼吸 + 重心左右微移
        breath = (0.030 if g != 'stomp' else 0.022) * e * math.sin(t2)
        if habit == 'stretch':
            breath += 0.045 * hab_k
        body_roll = 2.6 * e * math.sin(t1) / (0.7 + 0.3 * h)
        body_pit = 1.6 * e * math.sin(t2 - 0.4)
        body_yaw = 1.8 * e * math.sin(t1) if g in ('slither', 'swim') else 0.0
        # 地面行走型把轻微水平重心微摆放在 body 上（脚留在地面不动）
        bx = 0.008 * e * math.sin(t1) if (not info.airborne and g not in ('slither', 'roll')) else 0.0
        bz = 0.005 * e * math.sin(t2) if (not info.airborne and g != 'roll') else 0.0
        cw.set(f, info.body,
               loc=(bx, 0.0, bz) if (abs(bx) > 1e-5 or abs(bz) > 1e-5) else None,
               rot=[(Y_AXIS, math.radians(body_roll)), (X_AXIS, math.radians(body_pit)),
                    (Z_AXIS, math.radians(body_yaw))],
               squash=1.0 + breath)

        for si, sn in enumerate(info.spines):
            cw.set(f, sn, rot=[(X_AXIS, math.radians(1.5 * e * math.sin(t2 - 0.5 - si * 0.3))),
                               (Y_AXIS, math.radians(1.8 * e * math.sin(t1 - 0.4)))])

        # 3. 头部与长颈：慢半拍呼吸点头 + 好奇微歪（look 小习惯在这里显现）
        h_pit = 2.8 * e * math.sin(t2 - 0.7)
        h_roll = 3.2 * e * math.sin(t1 + 0.5)
        h_yaw = 3.0 * e * math.sin(t1)
        if habit == 'look':
            h_yaw += 16.0 * hab_k * math.sin((u - 0.46) / 0.28 * math.pi)
            h_roll -= 7.0 * hab_k
            h_pit -= 4.0 * hab_k
        elif habit == 'stretch':
            h_pit -= 9.0 * hab_k
        _apply_neck_head(cw, f, info, h_pit, h_yaw, h_roll)

        if info.jaw:
            jaw_open = 6.0 * hab_k if habit == 'stretch' else 1.5 * max(0.0, math.sin(t2 - 0.6))
            if jaw_open > 0.2:
                cw.set(f, info.jaw, rot=[(X_AXIS, math.radians(jaw_open))])

        # 4. 手臂轻垂呼吸摆动
        for an in info.arms:
            sd = info.side(an)
            ax = 5.5 * e * math.sin(t2 - 0.5 + (0.4 if sd > 0 else 0.0))
            ay = sd * (2.5 * e * math.sin(t2 - 0.3) + (8.0 * hab_k if habit == 'stretch' else 0.0))
            cw.set(f, an, rot=[(X_AXIS, math.radians(ax)), (Y_AXIS, math.radians(ay))])
        for hn in info.hands:
            cw.set(f, hn, rot=[(X_AXIS, math.radians(4.0 * e * math.sin(t2 - 1.1)))])

        # 5. 尾巴柔顺行波（偶发摇尾小习惯加快加深）
        tail_amp = 30.0 if g in ('swim', 'slither') else 24.0
        tail_freq = 3 if g in ('swim', 'slither') else 2
        t_phase = u * tail_freq
        if habit == 'tail_wag' and hab_k > 0.01:
            tail_amp += 28.0 * hab_k
            t_phase += 0.65 * hab_k
        _apply_tail_wave(cw, f, info, t_phase, tail_amp * e, total_pitch_deg=6.0 * e, lag=0.68)

        # 6. 耳朵/头饰延迟 + 偶发抖耳小习惯
        ear_ex = (0.0, 0.0)
        if habit == 'ear_flick' and hab_k > 0.01:
            flick = math.sin((u - 0.46) / 0.28 * 4.0 * math.pi) * hab_k
            ear_ex = (10.0 * flick, 18.0 * flick)
        _apply_ears(cw, f, info, u * 2.0, flop_x_deg=5.5 * e, sway_y_deg=5.0 * e, lag=0.80, extra_l=ear_ex)

        # 7. 翅膀（会飞的连续有力拍翅带折扇延迟，地面的温柔呼吸收折）
        if info.wings_inner or info.wings_outer:
            if g == 'fly':
                _apply_wings(cw, f, info, u * wing_cycles, flap_deg=32.0 * e, sweep_deg=14.0, fold_deg=18.0, glide=False)
            else:
                _apply_wings(cw, f, info, u * 2.0, flap_deg=7.5 * e, sweep_deg=5.0, fold_deg=8.0, glide=True)

        # 8. 鱼鳍划水与飘浮挂件
        _apply_fins(cw, f, info, u * (3.0 if g == 'swim' else 2.0), yaw_deg=(16.0 if g == 'swim' else 9.0) * e)
        _apply_props(cw, f, info, u * 2.0, bob=0.025 * e, tilt_deg=7.0 * e)

    # 9. 不等间隔自然眨眼（约 0.70s 与 2.33s，各闭眼 3 帧，间隔 1.63s 与 1.37s 不机械）
    if info.blink and info.lids:
        b1 = max(6, int(round(span * 0.23)))
        b2 = min(span - 6, int(round(span * 0.78)))
        for ln in info.lids:
            cw.overlay_span(ln, [(b1, b1 + 2), (b2, b2 + 2)])

    return cw.commit()


def _make_locomotion(info, is_run):
    """2 & 3. walk / run（全 11 种步态，循环无缝、零滑步、自动算步幅）"""
    clip_name = 'run' if is_run else 'walk'
    gp = _gait_params(info, is_run)
    span = gp['span']
    stride = gp['stride']
    cw = _ClipWriter(info, clip_name, span, loop=True)

    g = info.gait
    e = info.energy
    h = info.heaviness
    spd = 1.35 if is_run else 1.0

    # --- 步态 A：两足 / 鸟步 / 重步巨人 ---
    if g in ('biped', 'bird', 'stomp'):
        amp = gp['amp']
        duty = gp['duty']
        is_bird = (g == 'bird')
        is_stomp = (g == 'stomp')
        lift = info.leg_len * (0.28 if is_run else (0.24 if is_stomp else 0.20))
        lean_base = (12.0 if is_run else 4.0) if not is_stomp else (9.0 if is_run else 3.5)

        for f in range(1, span + 2):
            u = (f - 1) / float(span)
            t = u * 2.0 * math.pi
            # 两步一循环的躯干上下（Down 低点在 contact 后 0.12，Up 高点在 0.37，鸟步轻快，巨人落地重顿）
            if is_stomp:
                step_u = (u * 2.0) % 1.0
                # 重步：触地后猛压顿一下再沉稳抬起，重心明显横移到支撑腿上
                if step_u < 0.24:
                    bob = -0.036 * math.sin(step_u / 0.24 * math.pi)
                    sq = 1.0 - 0.085 * math.sin(step_u / 0.24 * math.pi)
                else:
                    bob = 0.024 * math.sin((step_u - 0.24) / 0.76 * math.pi)
                    sq = 1.0 + 0.022 * math.sin((step_u - 0.24) / 0.76 * math.pi)
                lat = 0.058 * math.sin(t + 0.35)
            else:
                bob = (0.048 if is_run else 0.026) * (-math.sin(2.0 * t + 0.35))
                sq = 1.0 + (0.045 if is_run else 0.025) * math.sin(2.0 * t - 0.4)
                lat = (0.022 if is_run else 0.015) * math.sin(t)

            # 奔跑腾空期（双脚离地时整体微抬，走路根骨留在 z=0 保证支撑脚钉死地面）
            flight_z = (0.042 * max(0.0, -math.cos(2.0 * t))) if (is_run and not is_stomp) else 0.0
            if info.hover > 1e-4 or flight_z > 1e-4:
                cw.set(f, 'root', loc=(0.0, 0.0, info.hover + flight_z))

            # 躯干重心偏移、骨盆微晃、前后倾
            b_roll = (7.5 if is_stomp else (6.0 if is_run else 4.2)) * math.sin(t)
            b_yaw = (8.0 if is_run else 5.5) * math.cos(t)
            b_pit = lean_base + (4.5 if is_run else 2.2) * math.sin(2.0 * t)
            if not info.legs:
                # 无腿两足（如直立团子设了 biped）：用摇摆小跳代替跨腿
                cw.set(f, 'root', loc=(0.0, 0.0, info.hover + (0.07 if is_run else 0.04) * abs(math.sin(t))))
            cw.set(f, info.body, loc=(lat, 0.0, bob),
                   rot=[(X_AXIS, math.radians(b_pit)), (Y_AXIS, math.radians(b_roll)), (Z_AXIS, math.radians(b_yaw))],
                   squash=sq)

            for sn in info.spines:
                cw.set(f, sn, rot=[(Z_AXIS, math.radians(-b_yaw * 0.6)), (Y_AXIS, math.radians(-b_roll * 0.35))])

            # 腿部精确零滑步运动学（支持两腿或重步四腿）
            for ln in info.legs:
                lm = info.leg_meta[ln]
                if info.is_quad:
                    # 四足重步走（如重甲兽）
                    ph = (0.0 if lm['side'] > 0 else 0.5) + (0.25 if lm['front'] > 0 else 0.0)
                else:
                    ph = 0.0 if lm['side'] > 0 else 0.5
                ang, lz, lsc = _leg_kinematics(u + ph, amp, duty, lift, lm['len'], stomp=is_stomp)
                # 根骨腾空时支撑脚不往下扯，如果腿挂在 body 下则抵消 body 起伏
                if lm['parent'] == info.body:
                    lz -= bob
                # 腿部：仅沿骨头长度轻度屈缩（头端髋关节锁死不动），保持横截面自然
                l_scale = (1.0 + 0.06 * (1.0 - lsc), lsc, 1.0 + 0.06 * (1.0 - lsc))
                cw.set(f, ln, rot=[(X_AXIS, ang)], loc=(0.0, 0.0, lz), scale=l_scale)

            for tn in info.toes:
                sd = info.side(tn)
                ph = 0.0 if sd > 0 else 0.5
                su = (u + ph) % 1.0
                # 摆动期脚掌自然微抬，触地期放平
                t_ang = -16.0 * math.sin((su - duty) / max(1.0 - duty, 0.01) * math.pi) if su >= duty else 0.0
                if abs(t_ang) > 0.2:
                    cw.set(f, tn, rot=[(X_AXIS, math.radians(t_ang))])

            # 手臂与腿反相摆动，巨人手臂更沉带惯性滞后
            arm_amp = (34.0 if is_run else (24.0 if is_stomp else 22.0)) * e
            arm_lag = 0.45 if is_stomp else 0.20
            for an in info.arms:
                sd = info.side(an)
                ph = math.pi if sd > 0 else 0.0  # 与同侧腿反相
                ax = arm_amp * math.sin(t + ph - arm_lag) + (8.0 if is_run else 0.0)
                ay = sd * (6.0 if is_stomp else 3.0) * math.sin(t + ph)
                cw.set(f, an, rot=[(X_AXIS, math.radians(ax)), (Y_AXIS, math.radians(ay))])
            for hn in info.hands:
                sd = info.side(hn)
                ph = math.pi if sd > 0 else 0.0
                cw.set(f, hn, rot=[(X_AXIS, math.radians(14.0 * math.sin(t + ph - 0.85)))])

            # 头部：鸟步标志性 2× 前后点头（推进伸头、踩地定头），重步落地轻微震头
            if is_bird:
                hp = (20.0 if not is_run else 14.0) * math.sin(2.0 * t - 0.35) + (7.0 if is_run else 2.0)
                hy = -3.0 * math.cos(t)
                hr = -4.0 * math.sin(t)
            elif is_stomp:
                step_u = (u * 2.0) % 1.0
                hp = 11.0 * math.sin(min(1.0, step_u / 0.28) * math.pi) if step_u < 0.28 else -2.5
                hy = -4.5 * math.cos(t)
                hr = -5.5 * math.sin(t)
            else:
                hp = (6.5 if is_run else 4.0) * math.sin(2.0 * t - 0.7) - lean_base * 0.45
                hy = -4.0 * math.cos(t)
                hr = -3.0 * math.sin(t)
            _apply_neck_head(cw, f, info, hp, hy, hr)
            if is_bird and info.head:
                # 鸟步标志性颈头前后探伸（2× 步频）
                cw.set(f, info.head, loc=(0.0, -0.028 * math.sin(2.0 * t - 0.2), 0.0))

            # 尾、耳、翅、挂件随行
            _apply_tail_wave(cw, f, info, u * (2.0 if not is_stomp else 1.0), (38.0 if is_run else 30.0) * e,
                             total_pitch_deg=8.0, lag=0.72, pitch_off=(-8.0 if is_run else 0.0))
            _apply_ears(cw, f, info, u * 2.0, flop_x_deg=(13.0 if is_run else 8.0) * e, sway_y_deg=6.0 * e, lag=0.85)
            if info.wings_inner or info.wings_outer:
                w_flap = (24.0 if is_run else 10.0) if is_bird else (14.0 if is_run else 8.0)
                _apply_wings(cw, f, info, u * 2.0, flap_deg=w_flap * e, sweep_deg=10.0, fold_deg=16.0, glide=not is_run)
            _apply_fins(cw, f, info, u * 2.0, yaw_deg=12.0 * e)
            _apply_props(cw, f, info, u * 2.0, bob=0.028 * e)

        return cw.commit(stride=stride)

    # --- 步态 B：四足（walk = 稳健四拍走 / run = 脊柱屈伸腾跃奔跑） ---
    if g == 'quad':
        amp = gp['amp']
        duty = gp['duty']
        lift = info.leg_len * (0.30 if is_run else 0.22)
        # 四拍顺序 bl→fl→br→fr（相位 0, 0.25, 0.50, 0.75）；奔跑改前后对角纵跃 gallop
        for f in range(1, span + 2):
            u = (f - 1) / float(span)
            t = u * 2.0 * math.pi
            if is_run:
                # 奔跑：腾空起伏 + 脊柱强烈上下弓展
                flight = 0.068 * max(0.0, math.sin(t - 0.6))
                cw.set(f, 'root', loc=(0.0, 0.0, info.hover + flight))
                b_pit = 14.0 * math.sin(t)
                b_roll = 3.5 * math.sin(t)
                bz = 0.025 * math.sin(t + 0.4)
                sq = 1.0 + 0.055 * math.sin(t - 0.4)
            else:
                if info.hover > 1e-4:
                    cw.set(f, 'root', loc=(0.0, 0.0, info.hover))
                b_pit = 3.5 * math.sin(2.0 * t)
                b_roll = 4.2 * math.sin(t)
                bz = 0.018 * math.sin(2.0 * t - 0.5)
                sq = 1.0 + 0.020 * math.sin(2.0 * t)

            cw.set(f, info.body, loc=(0.012 * math.sin(t), 0.0, bz),
                   rot=[(X_AXIS, math.radians(b_pit)), (Y_AXIS, math.radians(b_roll)),
                        (Z_AXIS, math.radians(4.5 * math.sin(t) if not is_run else 2.0 * math.sin(t)))],
                   squash=sq)
            for sn in info.spines:
                sp_pit = -18.0 * math.sin(t - 0.3) if is_run else -3.0 * math.sin(2.0 * t)
                sp_yaw = 5.0 * math.cos(t) if not is_run else 0.0
                cw.set(f, sn, rot=[(X_AXIS, math.radians(sp_pit)), (Z_AXIS, math.radians(sp_yaw))])

            for ln in info.legs:
                lm = info.leg_meta[ln]
                if is_run:
                    # 奔跑纵跃：前肢 fl(0.00)/fr(0.11)，后肢 bl(0.48)/br(0.59)
                    if lm['front'] >= 0:
                        ph = 0.00 if lm['side'] > 0 else 0.11
                    else:
                        ph = 0.48 if lm['side'] > 0 else 0.59
                else:
                    # 四拍自然步序 bl(0.00) -> fl(0.25) -> br(0.50) -> fr(0.75)
                    if lm['side'] > 0:
                        ph = 0.25 if lm['front'] >= 0 else 0.00
                    else:
                        ph = 0.75 if lm['front'] >= 0 else 0.50
                ang, lz, lsc = _leg_kinematics(u + ph, amp, duty, lift, lm['len'])
                if lm['parent'] == info.body:
                    lz -= bz
                # 腿部：仅沿骨头长度轻度屈缩（头端髋关节锁死不动），保持横截面自然
                l_scale = (1.0 + 0.06 * (1.0 - lsc), lsc, 1.0 + 0.06 * (1.0 - lsc))
                cw.set(f, ln, rot=[(X_AXIS, ang)], loc=(0.0, 0.0, lz), scale=l_scale)

            hp = (-10.0 * math.sin(t - 0.5) if is_run else 4.5 * math.sin(2.0 * t - 0.8))
            _apply_neck_head(cw, f, info, hp, yaw_deg=3.0 * math.sin(t), roll_deg=-3.0 * math.sin(t))
            _apply_tail_wave(cw, f, info, u * (2.0 if not is_run else 1.0), (42.0 if not is_run else 24.0) * e,
                             total_pitch_deg=(18.0 if is_run else 8.0), lag=0.70, pitch_off=(10.0 if is_run else 4.0))
            _apply_ears(cw, f, info, u * (1.0 if is_run else 2.0), flop_x_deg=(16.0 if is_run else 9.0) * e,
                        sway_y_deg=6.0 * e, lag=0.85)
            if info.wings_inner or info.wings_outer:
                _apply_wings(cw, f, info, u * (1.0 if is_run else 2.0), flap_deg=(26.0 if is_run else 10.0) * e,
                             glide=not is_run)
            _apply_props(cw, f, info, u * 2.0, bob=0.025 * e)

        return cw.commit(stride=stride)

    # --- 步态 C：蹦跳（起跳前深压扁蓄力 → 空中高弹拉长弧线 → 落地软压缓冲） ---
    if g == 'hop':
        hop_h = gp['hop_h']
        for f in range(1, span + 2):
            u = (f - 1) / float(span)
            # 0.00..0.30 接地压扁蓄力；0.30..0.86 抛物线腾空；0.86..1.00 落地吸收回弹
            if u < 0.30:
                s = u / 0.30
                z_air = 0.0
                # 起跳前明显体积守恒下压蓄力
                sq = 1.0 - (0.23 if is_run else 0.19) * math.sin(s * math.pi)
                pit = (12.0 if is_run else 8.0) * math.sin(s * math.pi)
                leg_ang = math.radians(-10.0 + 20.0 * s)
                arm_ang = math.radians(24.0 * math.sin(s * math.pi))
            elif u < 0.86:
                s = (u - 0.30) / 0.56  # 0 起跳 → 0.5 最高点 → 1 落前
                z_air = hop_h * 4.0 * s * (1.0 - s)
                # 起跳与落前明显拉长，最高点舒展近 1.06
                stretch = math.sin(s * math.pi)
                edge_st = 1.0 - abs(2.0 * s - 1.0)
                sq = 1.0 + (0.19 if is_run else 0.16) * (0.45 + 0.55 * (1.0 - edge_st)) * stretch
                # 起跳仰头冲出 → 最高点平 → 落前微前倾准备着陆
                pit = (16.0 if is_run else 12.0) * (2.0 * s - 1.0)
                leg_ang = math.radians(32.0 * math.cos(s * math.pi))
                arm_ang = math.radians(-38.0 * math.sin(s * math.pi))
            else:
                s = (u - 0.86) / 0.14
                z_air = 0.0
                sq = 1.0 - (0.15 if is_run else 0.12) * math.sin(s * math.pi)
                pit = (9.0 if is_run else 6.0) * (1.0 - s)
                leg_ang = math.radians(-16.0 * (1.0 - s) - 10.0 * s)
                arm_ang = math.radians(18.0 * math.sin(s * math.pi))

            cw.set(f, 'root', loc=(0.0, 0.0, info.hover + z_air))
            cw.set(f, info.body, rot=[(X_AXIS, math.radians(pit))], squash=sq)
            for sn in info.spines:
                cw.set(f, sn, rot=[(X_AXIS, math.radians(pit * 0.35))])
            for ln in info.legs:
                # 空中微微沿腿骨收拢更灵动，髋关节不脱位
                tuck = 1.0 - 0.15 * (z_air / max(hop_h, 1e-4))
                cw.set(f, ln, rot=[(X_AXIS, leg_ang)], scale=(1.0, tuck, 1.0))
            for an in info.arms:
                sd = info.side(an)
                cw.set(f, an, rot=[(X_AXIS, arm_ang), (Y_AXIS, sd * math.radians(-14.0 * (z_air / max(hop_h, 1e-4))))])
            _apply_neck_head(cw, f, info, -pit * 0.55, roll_deg=4.0 * math.sin(u * 2.0 * math.pi))
            _apply_tail_wave(cw, f, info, u, 30.0 * e, total_pitch_deg=22.0, lag=0.75)
            # 耳朵/头顶叶子随跳动强烈滞后甩动
            _apply_ears(cw, f, info, u, flop_x_deg=(24.0 if is_run else 18.0) * e,
                        sway_y_deg=14.0 * e, lag=1.05)
            if info.wings_inner or info.wings_outer:
                _apply_wings(cw, f, info, u, flap_deg=28.0 * e, glide=False)
            _apply_props(cw, f, info, u, bob=0.03 * e)

        return cw.commit(stride=stride)

    # --- 步态 D：蛇/虫蜿蜒行波（真正沿脊柱向尾传播的 S 型行波 + 头部稳向前方） ---
    if g == 'slither':
        amp_yaw = (34.0 if is_run else 24.0) * e
        sway_x = (0.060 if is_run else 0.042) * e
        for f in range(1, span + 2):
            u = (f - 1) / float(span)
            t = u * 2.0 * math.pi
            # 贴地滑行不腾空，横向重心轻微反推
            cw.set(f, 'root', loc=(sway_x * math.sin(t), 0.0, info.hover))
            b_yaw = amp_yaw * 0.55 * math.sin(t)
            b_pit = (10.0 if is_run else 4.0) + 3.0 * math.sin(2.0 * t)
            b_roll = 5.0 * math.cos(t)
            cw.set(f, info.body, rot=[(Z_AXIS, math.radians(b_yaw)), (X_AXIS, math.radians(b_pit)),
                                      (Y_AXIS, math.radians(b_roll))],
                   squash=1.0 + 0.025 * math.sin(2.0 * t))
            for si, sn in enumerate(info.spines):
                cw.set(f, sn, rot=[(Z_AXIS, math.radians(amp_yaw * 0.4 * math.sin(t - 0.5 * (si + 1))))])

            # 头部主动反向补偿转角，视线稳稳盯住前进方向
            _apply_neck_head(cw, f, info, pit_deg=(6.0 if is_run else 2.0) - b_pit * 0.5,
                             yaw_deg=-b_yaw * 0.72, roll_deg=-b_roll * 0.5)

            # 尾巴/身段逐节行波：越靠后相位越滞后、幅值渐长，形成活灵活现的 S 波推进
            n_t = len(info.tails)
            if n_t > 0:
                per = (amp_yaw * 2.8) / max(1.0, n_t ** 0.65)
                for i, tn in enumerate(info.tails):
                    gain = 0.75 + 0.50 * (i / max(1, n_t - 1))
                    yw = per * gain * math.sin(t - (i + 1) * 0.85)
                    # 轻微贴地滚扭增强蛇身推进质感
                    rl = 4.0 * math.cos(t - (i + 1) * 0.85)
                    cw.set(f, tn, rot=[(Z_AXIS, math.radians(yw)), (Y_AXIS, math.radians(rl))])

            _apply_ears(cw, f, info, u, flop_x_deg=8.0 * e, sway_y_deg=10.0 * e, lag=0.7)
            _apply_fins(cw, f, info, u, yaw_deg=18.0 * e)
            _apply_props(cw, f, info, u, bob=0.02 * e)

        return cw.commit(stride=stride)

    # --- 步态 E：飞行（有折扇与延迟的拍翅 + 反相浮沉 + 前倾流线） ---
    if g == 'fly':
        pitch_fwd = 20.0 if is_run else 10.0
        flap = (44.0 if is_run else 36.0) * e
        bob_amp = (0.055 if is_run else 0.040) * e
        for f in range(1, span + 2):
            u = (f - 1) / float(span)
            t = u * 2.0 * math.pi
            # 翅膀下拍推空气把机身托高（相位滞后拍翅约 0.5 rad）
            z_bob = info.hover + bob_amp * math.sin(t - 0.55)
            cw.set(f, 'root', loc=(0.0, 0.0, z_bob))
            cw.set(f, info.body,
                   rot=[(X_AXIS, math.radians(pitch_fwd + 5.0 * math.sin(t))),
                        (Y_AXIS, math.radians(3.0 * math.sin(t)))],
                   squash=1.0 + 0.03 * math.sin(t - 0.5))
            for sn in info.spines:
                cw.set(f, sn, rot=[(X_AXIS, math.radians(4.0 * math.sin(t - 0.4)))])
            _apply_neck_head(cw, f, info, pit_deg=-pitch_fwd * 0.65 - 4.0 * math.sin(t - 0.5))
            _apply_wings(cw, f, info, u, flap_deg=flap, sweep_deg=(16.0 if is_run else 13.0),
                         fold_deg=(22.0 if is_run else 18.0), glide=False)
            # 飞行中双脚向后收起流线姿态
            for ln in info.legs:
                cw.set(f, ln, rot=[(X_AXIS, math.radians(26.0 + 6.0 * math.sin(t - 0.8)))])
            for an in info.arms:
                sd = info.side(an)
                cw.set(f, an, rot=[(X_AXIS, math.radians(18.0 + 6.0 * math.sin(t - 0.6))), (Y_AXIS, sd * math.radians(-10.0))])
            _apply_tail_wave(cw, f, info, u, 16.0 * e, total_pitch_deg=14.0 * e, lag=0.80, pitch_off=-10.0)
            _apply_ears(cw, f, info, u, flop_x_deg=14.0 * e, sway_y_deg=8.0 * e, lag=0.95)
            _apply_fins(cw, f, info, u, yaw_deg=12.0 * e)
            _apply_props(cw, f, info, u, bob=0.03 * e)

        return cw.commit(stride=stride)

    # --- 步态 F：飘浮（轻盈前倾滑翔 + 波浪起伏 + 尾梢手脚滞后飘曳） ---
    if g == 'float':
        pitch_fwd = 22.0 if is_run else 12.0
        bob_amp = (0.048 if is_run else 0.036) * e
        for f in range(1, span + 2):
            u = (f - 1) / float(span)
            t = u * 2.0 * math.pi
            cw.set(f, 'root', loc=(0.018 * math.sin(t), 0.0, info.hover + bob_amp * math.sin(t)))
            cw.set(f, info.body,
                   rot=[(X_AXIS, math.radians(pitch_fwd + 4.5 * math.sin(t - 0.4))),
                        (Y_AXIS, math.radians(6.0 * math.cos(t)))],
                   squash=1.0 + 0.032 * math.sin(t - 0.3))
            _apply_neck_head(cw, f, info, pit_deg=-pitch_fwd * 0.55 - 4.0 * math.sin(t - 0.7),
                             roll_deg=-4.5 * math.cos(t - 0.5))
            for an in info.arms:
                sd = info.side(an)
                cw.set(f, an, rot=[(X_AXIS, math.radians(16.0 + 10.0 * math.sin(t - 0.9))),
                                   (Y_AXIS, sd * math.radians(-12.0 + 6.0 * math.cos(t - 0.7)))])
            for ln in info.legs:
                cw.set(f, ln, rot=[(X_AXIS, math.radians(20.0 + 8.0 * math.sin(t - 1.0)))])
            _apply_tail_wave(cw, f, info, u, 32.0 * e, total_pitch_deg=14.0 * e, lag=0.85, pitch_off=-8.0)
            _apply_ears(cw, f, info, u, flop_x_deg=14.0 * e, sway_y_deg=9.0 * e, lag=1.0)
            if info.wings_inner or info.wings_outer:
                _apply_wings(cw, f, info, u * 2.0, flap_deg=24.0 * e, glide=False)
            _apply_fins(cw, f, info, u, yaw_deg=14.0 * e)
            _apply_props(cw, f, info, u, bob=0.035 * e, tilt_deg=10.0 * e)

        return cw.commit(stride=stride)

    # --- 步态 G：游泳（流线摆尾推进 + 胸鳍划水 + 水波微浮） ---
    if g == 'swim':
        tail_amp = (64.0 if is_run else 46.0) * e
        body_yaw = (14.0 if is_run else 10.0) * e
        for f in range(1, span + 2):
            u = (f - 1) / float(span)
            t = u * 2.0 * math.pi
            cw.set(f, 'root', loc=(0.022 * math.sin(t), 0.0, info.hover + 0.032 * math.sin(t - 0.4)))
            cw.set(f, info.body,
                   rot=[(Z_AXIS, math.radians(body_yaw * math.sin(t))),
                        (X_AXIS, math.radians((7.0 if is_run else 3.0) + 4.5 * math.sin(t))),
                        (Y_AXIS, math.radians(7.0 * math.cos(t)))],
                   squash=1.0 + 0.028 * math.sin(2.0 * t))
            _apply_neck_head(cw, f, info, pit_deg=-3.5 * math.sin(t), yaw_deg=-body_yaw * 0.65 * math.sin(t - 0.2))
            _apply_tail_wave(cw, f, info, u, tail_amp, total_pitch_deg=6.0, lag=0.78)
            _apply_fins(cw, f, info, u, yaw_deg=(34.0 if is_run else 26.0) * e, roll_deg=18.0 * e)
            for an in info.arms:
                sd = info.side(an)
                cw.set(f, an, rot=[(X_AXIS, math.radians(20.0 + 10.0 * math.sin(t))), (Z_AXIS, sd * math.radians(16.0 * math.sin(t)))])
            for ln in info.legs:
                sd = info.side(ln)
                cw.set(f, ln, rot=[(X_AXIS, math.radians(24.0 + 12.0 * math.sin(t + (0.0 if sd > 0 else math.pi))))])
            _apply_ears(cw, f, info, u, flop_x_deg=8.0 * e, sway_y_deg=10.0 * e, lag=0.75)
            if info.wings_inner or info.wings_outer:
                _apply_wings(cw, f, info, u, flap_deg=26.0 * e, sweep_deg=18.0, glide=False)
            _apply_props(cw, f, info, u, bob=0.025 * e)

        return cw.commit(stride=stride)

    # --- 步态 H：爬行/六足虫（交替三角步态 fl+mr+bl vs fr+ml+br，无腿虫走尺蠖拱行） ---
    if g == 'crawl':
        amp = gp['amp']
        duty = gp['duty']
        lift = info.leg_len * (0.28 if is_run else 0.22)
        for f in range(1, span + 2):
            u = (f - 1) / float(span)
            t = u * 2.0 * math.pi
            if info.legs:
                if info.hover > 1e-4:
                    cw.set(f, 'root', loc=(0.0, 0.0, info.hover))
                bz = 0.012 * abs(math.sin(t))
                cw.set(f, info.body, loc=(0.010 * math.sin(t), 0.0, bz),
                       rot=[(Y_AXIS, math.radians((5.0 if is_run else 3.5) * math.sin(t))),
                            (Z_AXIS, math.radians((6.0 if is_run else 4.0) * math.cos(t))),
                            (X_AXIS, math.radians(4.0 if is_run else 1.5))],
                       squash=1.0 + 0.020 * math.sin(2.0 * t))
                for idx_l, ln in enumerate(info.legs):
                    lm = info.leg_meta[ln]
                    # 6 足交替三角：fl(0), mr(0), bl(0) vs fr(0.5), ml(0.5), br(0.5)
                    if info.is_hex:
                        # 前(+1)/后(-1)与中(0)同侧反相
                        is_mid = (lm['front'] == 0)
                        tripod_a = (lm['side'] > 0 and not is_mid) or (lm['side'] < 0 and is_mid)
                        ph = 0.0 if tripod_a else 0.5
                    elif info.is_quad:
                        ph = 0.0 if (lm['side'] * lm['front'] > 0) else 0.5
                    else:
                        ph = 0.0 if (idx_l % 2 == 0) else 0.5
                    ang, lz, lsc = _leg_kinematics(u + ph, amp, duty, lift, lm['len'])
                    if lm['parent'] == info.body:
                        lz -= bz
                    # 虫腿向外侧抬起、沿腿骨自然屈缩（髋关节锁在甲壳底面不穿背）
                    swing_k = max(0.0, 1.0 - lsc) / 0.22
                    roll_out = lm['side'] * math.radians(-18.0 * _clamp(swing_k, 0.0, 1.0))
                    l_scale = (1.0 + 0.05 * (1.0 - lsc), lsc, 1.0 + 0.05 * (1.0 - lsc))
                    cw.set(f, ln, rot=[(X_AXIS, ang), (Y_AXIS, roll_out)], loc=(0.0, 0.0, lz), scale=l_scale)
            else:
                # 无腿爬行（蜗牛/毛虫）：尺蠖式前后伸屈波
                cw.set(f, 'root', loc=(0.0, 0.0, info.hover))
                arch = math.sin(t)
                cw.set(f, info.body, loc=(0.0, 0.0, 0.018 * max(0.0, arch)),
                       rot=[(X_AXIS, math.radians(8.0 * math.cos(t)))],
                       squash=1.0 + 0.09 * arch)

            _apply_neck_head(cw, f, info, pit_deg=3.0 * math.sin(2.0 * t), yaw_deg=-4.0 * math.cos(t))
            _apply_tail_wave(cw, f, info, u, 16.0 * e, total_pitch_deg=8.0 * e, lag=0.6)
            # 触角高频灵动抖动
            _apply_ears(cw, f, info, u * 2.0, flop_x_deg=12.0 * e, sway_y_deg=10.0 * e, lag=0.5)
            if info.wings_inner or info.wings_outer:
                _apply_wings(cw, f, info, u * 2.0, flap_deg=(18.0 if is_run else 8.0) * e, glide=not is_run)
            _apply_props(cw, f, info, u * 2.0, bob=0.02 * e)

        return cw.commit(stride=stride)

    # --- 步态 I：翻滚（绕球心精确 360° 向前滚，最低点紧贴 z=0，步幅 = 2πR） ---
    if g == 'roll':
        R = gp['radius']
        if info.roll_mode == 'wobble':
            for f in range(1, span + 2):
                u = (f - 1) / float(span)
                t = u * 2.0 * math.pi
                z_hop = (0.08 if is_run else 0.045) * abs(math.sin(t))
                cw.set(f, 'root', loc=(0.0, 0.0, info.hover + z_hop))
                cw.set(f, info.body,
                       rot=[(Y_AXIS, math.radians((18.0 if is_run else 13.0) * math.sin(t))),
                            (X_AXIS, math.radians((14.0 if is_run else 8.0) + 6.0 * math.cos(2.0 * t)))],
                       squash=1.0 + 0.08 * math.sin(2.0 * t))
                _apply_neck_head(cw, f, info, pit_deg=-6.0 * math.cos(2.0 * t))
                _apply_ears(cw, f, info, u * 2.0, flop_x_deg=16.0 * e, sway_y_deg=12.0 * e)
                _apply_tail_wave(cw, f, info, u * 2.0, 28.0 * e)
            return cw.commit(stride=stride)

        # 精确绕球心 (0, 0, cz) 向前（+X 轴正向）滚一整圈 0..2π
        cz = max(0.18, info.center_z)
        for f in range(1, span + 2):
            u = (f - 1) / float(span)
            theta = u * 2.0 * math.pi
            # 绕 (0,0,0) 转 theta 后，球心 (0,0,cz) 移到 (0, -cz*sin, cz*cos)，补偿回原位保持脚底贴地
            ly = cz * math.sin(theta)
            lz = cz * (1.0 - math.cos(theta)) + info.hover
            cw.set(f, 'root', loc=(0.0, ly, lz), rot=[(X_AXIS, theta)])
            # 滚过底部时微压弹增加Q弹感
            cw.set(f, info.body, squash=1.0 - (0.045 if is_run else 0.030) * (1.0 - math.cos(2.0 * theta)) * 0.5)
            _apply_ears(cw, f, info, u, flop_x_deg=14.0 * e, sway_y_deg=8.0 * e)
            _apply_tail_wave(cw, f, info, u, 18.0 * e)
        return cw.commit(stride=stride, tol_rot=0.0018, tol_loc=0.0018)

    # 兜底：走 biped
    info_copy = info
    return _make_locomotion_fallback(info_copy, is_run, stride)


def _make_locomotion_fallback(info, is_run, stride):
    cw = _ClipWriter(info, 'run' if is_run else 'walk', 14 if is_run else 20, loop=True)
    for f in range(1, cw.span + 2):
        u = (f - 1) / float(cw.span)
        t = u * 2.0 * math.pi
        cw.set(f, 'root', loc=(0.0, 0.0, info.hover + 0.04 * abs(math.sin(t))))
        cw.set(f, info.body, rot=[(Y_AXIS, math.radians(5.0 * math.sin(t)))])
    return cw.commit(stride=stride)


def _make_attack(info):
    """4. attack（0.90s = 27 帧，命中峰值落在第 15-16 帧 = 0.47-0.50s，与 battle3d.js 的 500/ms 严格对齐）"""
    span = 27
    cw = _ClipWriter(info, 'attack', span, loop=False)
    e = info.energy
    h = info.heaviness
    g = info.gait

    style = info.attack_style
    if style == 'auto':
        if g == 'stomp':
            style = 'stomp'
        elif g == 'fly' and (info.wings_inner or info.wings_outer):
            style = 'wing'
        elif info.arms and not info.is_quad and g not in ('hop', 'bird'):
            style = 'swipe'
        elif info.tails and g in ('slither', 'swim') and len(info.tails) >= 3:
            style = 'lunge'
        else:
            style = 'lunge'

    # 关键时序（1-based 帧）：
    #   1..9   后撤蹲伏蓄力（预备动作 Anticipation）
    #   10..15 爆发前扑/挥击（到达最大前伸，第 15-16 帧 = 0.47-0.50s 命中瞬间）
    #   16..18 命中定势（Hit Hold，让打击感一眼看清）
    #   19..28 缓冲回弹归位（Follow-through & Settle）
    for f in range(1, span + 2):
        # 计算归一化的蓄力 w∈[0,1] 与出招打击 s∈[0,1]
        if f <= 9:
            k = _smoothstep((f - 1) / 8.0)
            y_off = 0.09 * k
            z_off = -0.015 * k if not info.airborne else 0.04 * k
            lean = -16.0 * k
            sq = 1.0 - 0.12 * k
            yaw_body = (-18.0 * k) if style == 'swipe' else 0.0
            jaw_open = 6.0 * k
            strike = 0.0
        elif f <= 15:
            k = _ease_out((f - 9) / 6.0)
            y_off = 0.09 * (1.0 - k) - (0.34 if style != 'stomp' else 0.24) * k
            z_arc = math.sin(k * math.pi)
            z_off = (0.09 if style != 'stomp' else 0.14) * z_arc + (0.03 if style == 'lunge' else 0.0) * k
            lean = -16.0 * (1.0 - k) + (22.0 if style != 'stomp' else 18.0) * k
            sq = (0.88 + 0.22 * k) if style != 'stomp' else (0.88 + 0.18 * math.sin(k * math.pi) - 0.08 * k)
            yaw_body = (-18.0 + 42.0 * k) if style == 'swipe' else 0.0
            jaw_open = 6.0 + 22.0 * k
            strike = k
        elif f <= 18:
            # 命中定格微震（0.47..0.57s）
            k = (f - 15) / 3.0
            y_off = -(0.34 if style != 'stomp' else 0.24) + 0.03 * k
            z_off = (0.03 * (1.0 - k)) if style != 'stomp' else 0.0
            lean = (22.0 if style != 'stomp' else 18.0) - 3.0 * k
            sq = (1.08 - 0.10 * k) if style != 'stomp' else (0.84 + 0.08 * k)
            yaw_body = (24.0 - 4.0 * k) if style == 'swipe' else 0.0
            jaw_open = 28.0 * (1.0 - 0.3 * k)
            strike = 1.0 - 0.15 * k
        else:
            k = _smoothstep((f - 18) / 10.0)
            ov = math.sin(k * math.pi) * (1.0 - k)  # 轻微过冲回弹
            y_off = -(0.31 if style != 'stomp' else 0.21) * (1.0 - k) + 0.02 * ov
            z_off = 0.015 * ov
            lean = (19.0 if style != 'stomp' else 15.0) * (1.0 - k) - 3.0 * ov
            sq = 1.0 + 0.04 * ov
            yaw_body = (20.0 * (1.0 - k)) if style == 'swipe' else 0.0
            jaw_open = 19.0 * (1.0 - k)
            strike = max(0.0, 0.85 * (1.0 - k))

        # 重型怪兽略缩小前窜距离、加深落地压扁
        if h > 1.2:
            y_off *= 0.85
        # 身子横着的（四脚兽）：前倾会让鼻子扎进地里，身子只倾一点，头反过来抬起，脸朝前扑
        if info.body_horiz and style in ('lunge', 'swipe'):
            k_b, k_s, k_h = 0.30, 0.15, -0.20
        else:
            k_b, k_s, k_h = 1.0, 0.35, (0.70 if style != 'stomp' else 0.55)
        # 落地型避免蓄力阶段把脚压穿地板
        root_z = max(0.0, info.hover + z_off) if not info.airborne else (info.hover + z_off)
        cw.set(f, 'root', loc=(0.0, y_off, root_z))
        cw.set(f, info.body,
               rot=[(X_AXIS, math.radians(lean * k_b * _clamp(e, 0.6, 1.3))), (Z_AXIS, math.radians(yaw_body))],
               squash=sq)
        for sn in info.spines:
            cw.set(f, sn, rot=[(X_AXIS, math.radians(lean * k_s)), (Z_AXIS, math.radians(yaw_body * 0.6))])

        _apply_neck_head(cw, f, info, pit_deg=lean * k_h,
                         yaw_deg=-yaw_body * 0.45)
        if info.jaw:
            cw.set(f, info.jaw, rot=[(X_AXIS, math.radians(jaw_open))])

        # 手臂挥砍或重砸（下垂手臂绕 +X：正角向后拉蓄力，负角向前挥/高举过头！回收段 wind 严格为 0 保证归位）
        wind = _smoothstep((f - 1) / 8.0) if f <= 9 else (max(0.0, 1.0 - strike) if f <= 15 else 0.0)
        for an in info.arms:
            sd = info.side(an)
            if style == 'swipe':
                if sd > 0:
                    # 左臂向后拉满蓄力（+54°）→ 爆发向前下方横挥（-84°）
                    ax = 54.0 * wind - 84.0 * strike
                    ay = -26.0 * wind + 16.0 * strike
                else:
                    # 右臂蓄力略向前护身，出招向后平衡
                    ax = -18.0 * wind + 32.0 * strike
                    ay = -10.0 * strike
            elif style == 'stomp':
                # 双臂蓄力高举过头（-128°）→ 命中瞬间猛砸向前下方（-18°）
                ax = -128.0 * wind - 18.0 * strike
                ay = sd * (-22.0 * wind + 12.0 * strike)
            else:
                # 扑击：蓄力手臂后拉，扑出前伸
                ax = 42.0 * wind - 48.0 * strike
                ay = sd * (-16.0 * strike)
            cw.set(f, an, rot=[(X_AXIS, math.radians(ax)), (Y_AXIS, math.radians(ay))])

        # 腿部蹬地发力
        for ln in info.legs:
            lm = info.leg_meta[ln]
            fr = lm['front']
            if fr != 0:
                la = -lean * 0.9 * fr
            else:
                la = lean * 0.75 + (10.0 * lm['side'] * strike if style == 'swipe' else 0.0)
            cw.set(f, ln, rot=[(X_AXIS, math.radians(la))])

        # 翅膀张开蓄力 → 向前猛扑扇风 → 回位归零
        if info.wings_inner or info.wings_outer:
            w_ang = -36.0 * wind + 42.0 * strike
            w_swp = -16.0 * wind + 22.0 * strike
            for wn in info.wings_inner:
                sd = info.side(wn)
                cw.set(f, wn, rot=[(Y_AXIS, sd * math.radians(w_ang)),
                                   (Z_AXIS, sd * math.radians(w_swp))])
            for wn in info.wings_outer:
                sd = info.side(wn)
                cw.set(f, wn, rot=[(Y_AXIS, sd * math.radians(w_ang * 0.55))])

        # 尾巴平衡反甩
        if info.tails and info.tail_wag > 1e-4:
            n_t = len(info.tails)
            for i, tn in enumerate(info.tails):
                t_pit = (-lean * 1.15 / max(1, n_t)) * info.tail_wag
                t_yaw = (-yaw_body * 1.2 / max(1, n_t)) * info.tail_wag
                cw.set(f, tn, rot=[(X_AXIS, math.radians(t_pit)), (Z_AXIS, math.radians(t_yaw))])

        # 耳朵前扑后甩滞后
        for en in info.ears:
            sd = info.side(en)
            cw.set(f, en, rot=[(X_AXIS, math.radians(lean * 1.1 * info.ear_soft)),
                               (Y_AXIS, sd * math.radians(-10.0 * strike * info.ear_soft))])
        _apply_fins(cw, f, info, f / float(span), yaw_deg=24.0 * (0.3 + 0.7 * strike))
        _apply_props(cw, f, info, f / float(span), bob=0.04 * strike)

    return cw.commit()


def _make_cast(info):
    """5. cast（0.90s = 27 帧：原地压低蓄力微颤 → 第 15-16 帧向上爆发释放 → 舒展回落）"""
    span = 27
    cw = _ClipWriter(info, 'cast', span, loop=False)
    e = info.energy

    for f in range(1, span + 2):
        if f <= 10:
            # 蓄力聚气：明显蹲低压缩、微震、头和四肢向内收紧
            k = _smoothstep((f - 1) / 9.0)
            tremor = (2.0 * math.sin(f * 3.1)) if f >= 6 else 0.0
            z_off = 0.0 if not info.airborne else (-0.04 * k)
            sq = 1.0 - 0.20 * k
            body_pit = 14.0 * k
            head_pit = 20.0 * k
            spread = -k  # 负值代表向内收拢
            yaw = tremor
            jaw_open = 4.0 * k
        elif f <= 16:
            # 第 15-16 帧（0.47-0.50s）向上爆发释放
            k = _ease_out((f - 10) / 6.0)
            z_off = (0.14 if info.airborne else 0.12) * k
            sq = 0.80 + 0.38 * k
            body_pit = 14.0 * (1.0 - k) - 16.0 * k
            head_pit = 20.0 * (1.0 - k) - 28.0 * k
            spread = -1.0 + 2.3 * k  # 猛然向外向上张开
            yaw = 0.0
            jaw_open = 4.0 + 26.0 * k
        elif f <= 21:
            # 释放余韵悬停
            k = (f - 16) / 5.0
            z_off = (0.14 if info.airborne else 0.12) * (1.0 - 0.35 * k)
            sq = 1.18 - 0.13 * k
            body_pit = -16.0 * (1.0 - 0.35 * k)
            head_pit = -28.0 * (1.0 - 0.35 * k)
            spread = 1.3 * (1.0 - 0.3 * k)
            yaw = 0.0
            jaw_open = 30.0 * (1.0 - 0.4 * k)
        else:
            # 缓冲回稳
            k = _smoothstep((f - 21) / 7.0)
            ov = math.sin(k * math.pi) * (1.0 - k)
            z_off = (0.091 if info.airborne else 0.078) * (1.0 - k)
            sq = 1.05 * (1.0 - k) + 1.0 * k - 0.06 * ov
            body_pit = -10.4 * (1.0 - k)
            head_pit = -18.2 * (1.0 - k)
            spread = 0.91 * (1.0 - k)
            yaw = 0.0
            jaw_open = 18.0 * (1.0 - k)

        cw.set(f, 'root', loc=(0.0, 0.0, max(0.0, info.hover + z_off)))
        cw.set(f, info.body,
               rot=[(X_AXIS, math.radians(body_pit * _clamp(e, 0.6, 1.3))), (Z_AXIS, math.radians(yaw))],
               squash=sq)
        for sn in info.spines:
            cw.set(f, sn, rot=[(X_AXIS, math.radians(body_pit * 0.45))])
        _apply_neck_head(cw, f, info, pit_deg=head_pit)
        if info.jaw:
            cw.set(f, info.jaw, rot=[(X_AXIS, math.radians(jaw_open))])

        for an in info.arms:
            sd = info.side(an)
            # 蓄力抱胸内收，释放高举张开
            if spread < 0.0:
                ax = 24.0 * spread      # 略微向前抱紧
                ay = sd * (-22.0 * spread)  # 向身体内侧收拢
            else:
                ax = -88.0 * spread     # 高举向前上方
                ay = sd * (-32.0 * spread)
            cw.set(f, an, rot=[(X_AXIS, math.radians(ax)), (Y_AXIS, math.radians(ay))])
        for wn in info.wings_inner:
            sd = info.side(wn)
            cw.set(f, wn, rot=[(Y_AXIS, sd * math.radians(-34.0 * spread)), (Z_AXIS, sd * math.radians(-16.0 * spread))])
        for wn in info.wings_outer:
            sd = info.side(wn)
            cw.set(f, wn, rot=[(Y_AXIS, sd * math.radians(-22.0 * spread))])
        for en in info.ears:
            sd = info.side(en)
            cw.set(f, en, rot=[(Y_AXIS, sd * math.radians(-16.0 * spread * info.ear_soft)),
                               (X_AXIS, math.radians(-10.0 * spread * info.ear_soft))])
        if info.tails and info.tail_wag > 1e-4:
            n_t = len(info.tails)
            for tn in info.tails:
                cw.set(f, tn, rot=[(X_AXIS, math.radians(24.0 * spread / n_t * info.tail_wag))])
        _apply_fins(cw, f, info, f / float(span), yaw_deg=18.0 * abs(spread))
        _apply_props(cw, f, info, f / float(span) * 2.0, bob=0.06 * max(0.0, spread), tilt_deg=16.0 * spread)

    return cw.commit()


def _make_hit(info):
    """6. hit（0.50s = 15 帧：干脆击退后仰压扁 + 震颤晃动 + 弹回；命中帧切 prop.hit 或闭眼）"""
    span = 15
    cw = _ClipWriter(info, 'hit', span, loop=False)
    e = info.energy
    h = info.heaviness
    kb_scale = 1.0 / _clamp(0.75 + 0.25 * h, 0.7, 1.35)

    for f in range(1, span + 2):
        if f == 1:
            back, lean, sq, shake, h_lag = 0.0, 0.0, 1.0, 0.0, 0.0
        elif f <= 4:
            k = _ease_out((f - 1) / 3.0)
            back = 0.16 * kb_scale * k
            lean = -18.0 * kb_scale * k
            sq = 1.0 - 0.14 * k
            shake = 7.0 * math.sin(f * 2.4) * k
            h_lag = 14.0 * k
        elif f <= 10:
            k = (f - 4) / 6.0
            damp = 1.0 - 0.65 * k
            back = 0.16 * kb_scale * (1.0 - 0.55 * k)
            lean = -18.0 * kb_scale * (1.0 - 0.65 * k)
            sq = 0.86 + 0.18 * _smoothstep(k)
            # 明显受击震颤（左右高频快抖）
            shake = 9.0 * math.sin((f - 3) * 2.35) * damp
            h_lag = 14.0 * (1.0 - 0.5 * k)
        else:
            k = _smoothstep((f - 10) / 6.0)
            back = 0.072 * kb_scale * (1.0 - k)
            lean = -6.3 * kb_scale * (1.0 - k)
            sq = 1.04 * (1.0 - k) + 1.0 * k
            shake = 0.0
            h_lag = 7.0 * (1.0 - k)

        cw.set(f, 'root', loc=(0.0, back, info.hover))
        cw.set(f, info.body,
               rot=[(X_AXIS, math.radians(lean)), (Z_AXIS, math.radians(shake)),
                    (Y_AXIS, math.radians(shake * 0.6))],
               squash=sq)
        for sn in info.spines:
            cw.set(f, sn, rot=[(X_AXIS, math.radians(lean * 0.45)), (Z_AXIS, math.radians(shake * 0.6))])

        _apply_neck_head(cw, f, info, pit_deg=h_lag, yaw_deg=-shake * 0.8, roll_deg=-shake * 0.5)
        if info.jaw:
            cw.set(f, info.jaw, rot=[(X_AXIS, math.radians(max(0.0, -lean * 1.1)))])
        for an in info.arms:
            sd = info.side(an)
            cw.set(f, an, rot=[(X_AXIS, math.radians(lean * 1.8)), (Y_AXIS, sd * math.radians(lean * 1.5))])
        for wn in info.wings_inner:
            sd = info.side(wn)
            cw.set(f, wn, rot=[(Y_AXIS, sd * math.radians(lean * 1.7)), (Z_AXIS, sd * math.radians(lean * 0.9))])
        for en in info.ears:
            sd = info.side(en)
            cw.set(f, en, rot=[(X_AXIS, math.radians(lean * 1.4 * info.ear_soft)),
                               (Y_AXIS, sd * math.radians(shake * 1.1 * info.ear_soft))])
        if info.tails and info.tail_wag > 1e-4:
            n_t = len(info.tails)
            for tn in info.tails:
                cw.set(f, tn, rot=[(X_AXIS, math.radians(lean * 2.0 / n_t * info.tail_wag)),
                                   (Z_AXIS, math.radians(shake * 1.6 / n_t * info.tail_wag))])
        _apply_fins(cw, f, info, f / float(span), yaw_deg=18.0 * abs(lean) / 18.0)

    # 共享契约：有 prop.hit 就弹 prop.hit（保持 lid.* 隐藏）；否则闭 lid.L/R
    if info.prop_hit:
        cw.overlay_span(info.prop_hit, [(2, 11)])
    elif info.lids:
        for ln in info.lids:
            cw.overlay_span(ln, [(2, 11)])

    return cw.commit()


def _eval_mesh_min_z(info, depsgraph):
    """求当前姿势下实体顶点的真实世界最低 Z"""
    obj = info.mesh_obj
    if obj is None:
        return 0.0
    depsgraph.update()
    ev = obj.evaluated_get(depsgraph)
    ev_me = ev.to_mesh()
    try:
        n = len(ev_me.vertices)
        if n == 0:
            return 0.0
        co = np.empty(n * 3, dtype=float)
        ev_me.vertices.foreach_get('co', co)
        V = co.reshape(n, 3)
        if info.solid_idx is not None and len(info.solid_idx) > 0 and int(info.solid_idx.max()) < n:
            V = V[info.solid_idx]
        M = np.array(obj.matrix_world, dtype=float)
        zs = V[:, 0] * M[2, 0] + V[:, 1] * M[2, 1] + V[:, 2] * M[2, 2] + M[2, 3]
        return float(zs.min())
    finally:
        ev.to_mesh_clear()


def _apply_frame_pose_live(info, cw, frame):
    """把 _ClipWriter 里某帧的记录实时应用到 arm.pose.bones 上，供精确测量网格最低点"""
    arm = info.arm
    for pb in arm.pose.bones:
        pb.rotation_mode = 'QUATERNION'
        rec = cw._data.get(pb.name, {}).get(frame)
        if rec is None:
            pb.rotation_quaternion = (1.0, 0.0, 0.0, 0.0)
            pb.location = (0.0, 0.0, 0.0)
            pb.scale = (1.0, 1.0, 1.0)
        else:
            pb.rotation_quaternion = rec['q']
            pb.location = rec['l']
            pb.scale = rec['s']


def _make_faint(info):
    """7. faint（1.20s = 36 帧，第 23 帧≈0.62T 砸地配合 battle3d.js 尘土震屏，小弹后贴实 z=0 静止）"""
    import bpy

    span = 36
    cw = _ClipWriter(info, 'faint', span, loop=False)
    h = info.heaviness
    g = info.gait

    # 倒下方向：默认向 +X 侧倒（与 battle3d.js 镜头朝向一致）；蛇改软塌贴地
    fdir = info.faint_dir
    if fdir == 'auto':
        fdir = 'slump' if g == 'slither' else 'side'

    bounce_h = _clamp(0.044 / (0.65 + 0.35 * h), 0.016, 0.055)
    # 临时关闭 NLA 栈与当前动作，避免其他动作轨道混入实时落地求解
    ad_pre = info.arm.animation_data
    prev_nla = ad_pre.use_nla if ad_pre else True
    if ad_pre:
        ad_pre.action = None
        ad_pre.use_nla = False
    depsgraph = bpy.context.evaluated_depsgraph_get()

    for f in range(1, span + 2):
        # 阶段：1..10 踉跄摇晃；11..23 重力加速倒地；24..29 砸地小弹与余震；30..37 完全静止贴地
        if f <= 10:
            k = (f - 1) / 9.0
            # 先往反侧晃一下再失衡
            tilt = -12.0 * math.sin(k * math.pi)
            pit_root = -4.0 * math.sin(k * math.pi) if fdir == 'side' else (-10.0 * math.sin(k * math.pi))
            hd = 14.0 * k
            limp = 0.25 * k
            sq = 1.0 - 0.04 * math.sin(k * math.pi)
            target_air = info.hover * (1.0 - 0.15 * k)
            ground_mode = 'hover' if info.hover > 1e-4 else 'clamp'
        elif f <= 23:
            k = (f - 10) / 13.0
            # 重力加速曲线（初慢末快，砸地有重量感）
            fall = k ** 2.15
            if fdir == 'side':
                tilt = 86.0 * fall
                pit_root = 0.0
            elif fdir == 'front':
                tilt = 0.0
                pit_root = 86.0 * fall
            elif fdir == 'back':
                tilt = 0.0
                pit_root = -86.0 * fall
            else:
                # 蛇软塌贴地：头颈低垂、身段微侧摊平
                tilt = 38.0 * fall
                pit_root = 16.0 * fall
            hd = 14.0 + 18.0 * fall
            limp = 0.25 + 0.75 * fall
            sq = 1.0 - (0.06 if f == 23 else 0.0)
            target_air = info.hover * (1.0 - fall)
            ground_mode = 'exact' if f == 23 else 'air_clamp'
        elif f <= 29:
            k = (f - 23) / 6.0  # 0 → 1 落地小弹再贴回地面
            b_wave = math.sin(k * math.pi)
            if fdir == 'side':
                tilt = 86.0 - 6.5 * b_wave
                pit_root = 0.0
            elif fdir == 'front':
                tilt = 0.0
                pit_root = 86.0 - 6.5 * b_wave
            elif fdir == 'back':
                tilt = 0.0
                pit_root = -86.0 + 6.5 * b_wave
            else:
                tilt = 38.0 - 4.0 * b_wave
                pit_root = 16.0 - 3.0 * b_wave
            hd = 32.0 + 5.0 * b_wave  # 头部晚 2 拍砸下回弹
            limp = 1.0 + 0.12 * b_wave
            sq = 1.0 - 0.07 * (1.0 - k) * (1.0 - b_wave)
            target_air = bounce_h * b_wave
            ground_mode = 'bounce'
        else:
            # 第 30..37 帧：完全静止稳稳躺在 z=0 上
            if fdir == 'side':
                tilt, pit_root = 86.0, 0.0
            elif fdir == 'front':
                tilt, pit_root = 0.0, 86.0
            elif fdir == 'back':
                tilt, pit_root = 0.0, -86.0
            else:
                tilt, pit_root = 38.0, 16.0
            hd = 32.0
            limp = 1.0
            sq = 1.0
            target_air = 0.0
            ground_mode = 'exact'

        # 先设全身各部位无力垂落姿势（侧倒时原地重心回拉避免滑出画面边缘）
        root_rot = [(Y_AXIS, math.radians(tilt)), (X_AXIS, math.radians(pit_root))]
        x_center = (-0.28 * info.height * math.sin(math.radians(tilt))) if fdir == 'side' else 0.0
        cw.set(f, 'root', loc=(x_center, 0.0, target_air), rot=root_rot)
        cw.set(f, info.body, squash=sq)
        _apply_neck_head(cw, f, info, pit_deg=hd if fdir != 'slump' else (hd * 1.45),
                         roll_deg=-10.0 * limp if fdir == 'side' else 0.0)
        if info.jaw:
            cw.set(f, info.jaw, rot=[(X_AXIS, math.radians(10.0 * limp))])

        for an in info.arms:
            sd = info.side(an)
            # 侧倒（+X 在下、-X 在上）：两侧手臂均顺躯干收拢自然垂搭，绝不朝天僵直竖起
            if fdir == 'side':
                ax = (-24.0 if sd > 0 else -18.0) * limp
                ay = (16.0 if sd > 0 else -26.0) * limp
            else:
                ax = -20.0 * limp
                ay = sd * 18.0 * limp
            cw.set(f, an, rot=[(X_AXIS, math.radians(ax)), (Y_AXIS, math.radians(ay))])
        for ln in info.legs:
            lm = info.leg_meta[ln]
            cw.set(f, ln, rot=[(X_AXIS, math.radians((14.0 if lm['side'] > 0 else -10.0) * limp)),
                               (Y_AXIS, math.radians(lm['side'] * 10.0 * limp))])
        for wn in info.wings_inner:
            sd = info.side(wn)
            # 翅膀向背后顺背脊收拢折平（绕 Z 轴后掠 +68°、绕 Y 轴微贴身 +22°），倒地不撑地也不朝天翘
            cw.set(f, wn, rot=[(Z_AXIS, sd * math.radians(68.0 * limp)), (Y_AXIS, sd * math.radians(22.0 * limp))])
        for wn in info.wings_outer:
            sd = info.side(wn)
            cw.set(f, wn, rot=[(Z_AXIS, sd * math.radians(28.0 * limp)), (Y_AXIS, sd * math.radians(12.0 * limp))])
        for en in info.ears:
            sd = info.side(en)
            cw.set(f, en, rot=[(Y_AXIS, sd * math.radians(-22.0 * limp * info.ear_soft)),
                               (X_AXIS, math.radians(16.0 * limp * info.ear_soft))])
        if info.tails:
            n_t = len(info.tails)
            for tn in info.tails:
                cw.set(f, tn, rot=[(X_AXIS, math.radians(-14.0 * limp / n_t)),
                                   (Z_AXIS, math.radians(10.0 * limp / n_t))])
        for fn in info.fins:
            sd = info.side(fn)
            cw.set(f, fn, rot=[(Y_AXIS, sd * math.radians(48.0 * limp))])

        # 用实际蒙皮变形后的网格顶点精确校准 root.z，杜绝穿地或悬空
        if info.mesh_obj is not None:
            _apply_frame_pose_live(info, cw, f)
            cur_min_z = _eval_mesh_min_z(info, depsgraph)
            if ground_mode == 'exact':
                want_z = 0.002
                adj = want_z - cur_min_z
            elif ground_mode == 'bounce':
                want_z = 0.002 + target_air
                adj = want_z - cur_min_z
            elif ground_mode == 'air_clamp':
                floor_need = 0.002 - cur_min_z
                adj = max(0.0, floor_need)
            elif ground_mode == 'hover':
                adj = max(0.0, 0.002 - cur_min_z)
            else:
                adj = 0.002 - cur_min_z if cur_min_z < 0.0 else 0.0
            if abs(adj) > 1e-5:
                cw.set(f, 'root', loc=(x_center, 0.0, target_air + adj), rot=root_rot)

    # 共享契约：有 prop.faint 在倒下到结束持续显示（保持 lid.* 隐藏）；否则闭眼到底
    if info.prop_faint:
        cw.overlay_span(info.prop_faint, [(11, span + 1)])
    elif info.lids:
        for ln in info.lids:
            cw.overlay_span(ln, [(11, span + 1)])

    act, dur = cw.commit(tol_loc=0.0018, tol_rot=0.0022)

    # 二次逐帧校验（先清零全部骨骼姿态再关闭 NLA 隔离核对，保证与 Three.js 单独播 faint 100% 一致）
    if info.mesh_obj is not None:
        ad = info.arm.animation_data
        ad.use_nla = False
        for pb in info.arm.pose.bones:
            pb.rotation_mode = 'QUATERNION'
            pb.rotation_quaternion = (1.0, 0.0, 0.0, 0.0)
            pb.location = (0.0, 0.0, 0.0)
            pb.scale = (1.0, 1.0, 1.0)
        ad.action = act
        pb_root = info.arm.pose.bones.get('root')
        if pb_root is not None:
            for _pass in range(3):
                fixed = False
                for f in range(1, span + 2):
                    bpy.context.scene.frame_set(f)
                    mz = _eval_mesh_min_z(info, depsgraph)
                    if mz < -0.008 or (f >= 30 and (mz < -0.003 or mz > 0.010)):
                        delta_world = (0.0, 0.0, 0.002 - mz)
                        pb_root.location = pb_root.location + info.local_vec('root', delta_world)
                        pb_root.keyframe_insert('location', frame=f)
                        fixed = True
                if fixed:
                    for fc in _iter_fcurves(act):
                        for kp in fc.keyframe_points:
                            kp.interpolation = 'LINEAR'
                        fc.update()
                else:
                    break
        ad.action = None
        ad.use_nla = prev_nla
    elif ad_pre:
        ad_pre.use_nla = prev_nla
    return act, dur


def _make_happy(info):
    """8. happy（0.87s = 26 帧：可爱下蹲蓄力 → 欢快跳起歪头欢呼 → 轻柔落地缓冲）"""
    span = 26
    cw = _ClipWriter(info, 'happy', span, loop=False)
    e = info.energy
    h = info.heaviness
    jump_h = _clamp(0.24 * (0.75 + 0.25 * e) / (0.72 + 0.28 * h), 0.12, 0.32)

    for f in range(1, span + 2):
        if f <= 5:
            # 欢快起跳前小蹲蓄力
            k = math.sin((f - 1) / 4.0 * math.pi * 0.5)
            z_off = 0.0
            sq = 1.0 - 0.14 * k
            b_pit = 8.0 * k
            h_yaw = -6.0 * k
            h_roll = 0.0
            h_pit = 6.0 * k
            cheer = -0.35 * k
        elif f <= 16:
            # 腾空欢呼 + 标志性转头歪头
            k = (f - 5) / 11.0
            arc = 4.0 * k * (1.0 - k)  # 抛物线最高点 k=0.5
            z_off = jump_h * arc
            sq = 1.0 + 0.13 * math.sin(k * math.pi)
            b_pit = -8.0 * arc
            # 空中先朝左俏皮转头歪头，落前转向另一侧微点
            h_yaw = 22.0 * math.sin(k * math.pi * 1.15)
            h_roll = -14.0 * math.sin(k * math.pi)
            h_pit = -12.0 * arc
            cheer = arc
        elif f <= 21:
            # 落地软缓冲压扁 + 俏皮反侧小歪头
            k = (f - 16) / 5.0
            sw = math.sin(k * math.pi)
            z_off = 0.0
            sq = 1.0 - 0.11 * sw
            b_pit = 6.0 * sw
            h_yaw = -10.0 * sw
            h_roll = 8.0 * sw
            h_pit = 5.0 * sw
            cheer = 0.25 * (1.0 - k)
        else:
            k = _smoothstep((f - 21) / 6.0)
            z_off = 0.0
            sq = 1.0 + 0.03 * math.sin(k * math.pi)
            b_pit = 0.0
            h_yaw = 0.0
            h_roll = 0.0
            h_pit = 0.0
            cheer = 0.0

        cw.set(f, 'root', loc=(0.0, 0.0, info.hover + z_off))
        cw.set(f, info.body,
               rot=[(X_AXIS, math.radians(b_pit)), (Z_AXIS, math.radians(h_yaw * 0.28))],
               squash=sq)
        for sn in info.spines:
            cw.set(f, sn, rot=[(X_AXIS, math.radians(b_pit * 0.35))])
        _apply_neck_head(cw, f, info, pit_deg=h_pit, yaw_deg=h_yaw, roll_deg=h_roll)
        if info.jaw:
            cw.set(f, info.jaw, rot=[(X_AXIS, math.radians(16.0 * max(0.0, cheer)))])

        for an in info.arms:
            sd = info.side(an)
            cw.set(f, an, rot=[(X_AXIS, math.radians(-88.0 * cheer)),
                               (Y_AXIS, sd * math.radians(-36.0 * max(0.0, cheer)))])
        for ln in info.legs:
            sd = info.side(ln)
            cw.set(f, ln, rot=[(X_AXIS, math.radians(18.0 * max(0.0, cheer))),
                               (Y_AXIS, sd * math.radians(10.0 * max(0.0, cheer)))])
        if info.wings_inner or info.wings_outer:
            _apply_wings(cw, f, info, f / float(span) * 3.0, flap_deg=36.0 * (0.3 + 0.7 * max(0.0, cheer)), glide=False)
        _apply_tail_wave(cw, f, info, f / float(span) * 3.0, 48.0 * e, total_pitch_deg=16.0 * e, lag=0.65)
        _apply_ears(cw, f, info, f / float(span) * 2.0, flop_x_deg=18.0 * e, sway_y_deg=18.0 * e, lag=0.7)
        _apply_fins(cw, f, info, f / float(span) * 3.0, yaw_deg=24.0 * e)
        _apply_props(cw, f, info, f / float(span) * 2.0, bob=0.05 * max(0.0, cheer), tilt_deg=14.0 * cheer)

    return cw.commit()


# ---------- 主入口 ----------

def make_anims(arm, mon):
    """export.py 主入口：在骨架上生成 8 个标准动作并推入 NLA，写步幅自定义属性与 mon.opt['_stride']，返回 {动作名: 秒数}"""
    import bpy

    bpy.context.scene.render.fps = FPS
    info = _RigInfo(arm, mon)
    strides = calc_stride(arm, mon)
    if hasattr(mon, 'opt') and isinstance(mon.opt, dict):
        mon.opt['_stride'] = dict(strides)

    durs = {}
    _, durs['idle'] = _make_idle(info)
    _, durs['walk'] = _make_locomotion(info, is_run=False)
    _, durs['run'] = _make_locomotion(info, is_run=True)
    _, durs['attack'] = _make_attack(info)
    _, durs['cast'] = _make_cast(info)
    _, durs['hit'] = _make_hit(info)
    # 盘在地上的蛇有自己的倒下（kit/motion.py 的 coil_anim 放在 anim_hooks['faint_clip']）
    make_faint = (getattr(mon, 'anim_hooks', None) or {}).get('faint_clip') or _make_faint
    _, durs['faint'] = make_faint(info)
    _, durs['happy'] = _make_happy(info)

    if arm.animation_data:
        arm.animation_data.action = None
    # 把姿态恢复到绑定默认姿势再导出
    for pb in arm.pose.bones:
        pb.rotation_mode = 'QUATERNION'
        pb.rotation_quaternion = (1.0, 0.0, 0.0, 0.0)
        pb.location = (0.0, 0.0, 0.0)
        pb.scale = (1.0, 1.0, 1.0)
    return durs


make_clips = make_anims
