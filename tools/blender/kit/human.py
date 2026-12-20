# 回声岛 · 人物：体型（每种身材的关节点）、15 根骨头（和游戏 people3d.js 对上）、按位置算的权重
#
# 人物不进 kit/__init__ 的总表（怪兽文件一个字不受影响）；人物配方这样引：
#   from kit import *
#   from kit.human import *      # Body、Person、BODY_TYPES、BONES …
#   from kit.wear import *       # 衣服、头发、帽子、配件
#   from kit.pface import *      # 人的脸：动漫大眼睛、眉毛、小嘴、腮红、眼镜
#
# 坐标和怪兽一样（Blender）：Z 朝上、脸朝 -Y、+X 是人物自己的左边（骨头名带 L）。脚底 z=0，**不算帽子**从脚底到头顶 = 1。
# 导出时（kit/pexport.py）再整体缩放到「连帽子在内头顶 = 1」，并换成 glTF 的 Y 朝上、脸朝 +Z。
#
# 写法 → 做什么
#   b = Body('heroBoy')                 一种体型；b.L['shoulderL'] 等关节点、b.h 一个头多高、b.ring(t) 躯干某一高度的截面
#   b = Body('adultM', sh=.6)           改体型里的单个数（宽肩一点）
#   p = Person('boy', b, tex=1024)      一个人；p.add(part, 'arm') 加零件并说明它跟哪几根骨头走（见 WEIGHT_MODES）
#   b.weights(part.v, mode)             某种零件的蒙皮权重 (n, 15)，导出时自动算
#
# 关节点（b.L 的名字，L / R 两边都有）：crown chin headJ neckBase chestJ hipsJ waist crotch
#   shoulder elbow wrist handTip hip knee ankle toe heel（后面加 L / R）
import math
import numpy as np
from .base import F32, mirror, smoothstep, unit

__all__ = ['BONES', 'PARENT', 'BODY_TYPES', 'WEIGHT_MODES', 'Body', 'Person']

# 游戏认的 15 根骨头（people3d.js、battle3d.js 按名字找）；父骨头和老流程 rig.py 的 PAR 一样
BONES = ['hips', 'chest', 'head', 'uarmL', 'farmL', 'handL', 'uarmR', 'farmR', 'handR',
         'thighL', 'shinL', 'footL', 'thighR', 'shinR', 'footR']
PARENT = [-1, 0, 1, 1, 3, 4, 1, 6, 7, 0, 9, 10, 0, 12, 13]
_BI = {n: i for i, n in enumerate(BONES)}

# ---------- 体型 ----------
# 数字的单位是「一个头高」（下巴到头顶），只有 heads 是全身有几个头高、arm_ang 是度。
#   heads 头身比 · neck 脖子长 · torso 肩（脖子根）到裆 · hw 头宽 · sh 肩关节离中线
#   chest / waist / hips = (半宽, 半厚) · arm / leg 胳膊、大腿半径 · ua / fa 上臂、小臂长 · hand 手长 · foot 脚长
#   stoop 驼背（胸往前探多少） · belly 肚子往前鼓 · arm_ang 建模时胳膊离开身子多少度
BODY_TYPES = {
    'heroBoy':  dict(heads=4.2, neck=.10, torso=1.24, hw=1.00, sh=.46, chest=(.41, .31), waist=(.36, .28), hips=(.39, .29),
                     arm=.15, leg=.19, ua=.50, fa=.48, hand=.34, foot=.64, stoop=0, belly=0, arm_ang=13),
    'heroGirl': dict(heads=4.2, neck=.10, torso=1.20, hw=.99, sh=.43, chest=(.39, .29), waist=(.33, .26), hips=(.40, .29),
                     arm=.14, leg=.18, ua=.49, fa=.47, hand=.32, foot=.60, stoop=0, belly=0, arm_ang=13),
    'adultM':   dict(heads=5.0, neck=.16, torso=1.55, hw=.94, sh=.56, chest=(.47, .32), waist=(.41, .29), hips=(.42, .30),
                     arm=.150, leg=.190, ua=.68, fa=.62, hand=.32, foot=.62, stoop=0, belly=0, arm_ang=12),
    'adultF':   dict(heads=4.9, neck=.14, torso=1.48, hw=.94, sh=.48, chest=(.42, .30), waist=(.34, .26), hips=(.44, .31),
                     arm=.130, leg=.175, ua=.66, fa=.60, hand=.30, foot=.56, stoop=0, belly=0, arm_ang=12),
    'elderM':   dict(heads=4.6, neck=.10, torso=1.46, hw=.94, sh=.53, chest=(.47, .33), waist=(.46, .34), hips=(.44, .31),
                     arm=.150, leg=.185, ua=.62, fa=.58, hand=.31, foot=.60, stoop=.10, belly=.06, arm_ang=12),
    'elderF':   dict(heads=4.6, neck=.08, torso=1.40, hw=.95, sh=.47, chest=(.46, .33), waist=(.43, .32), hips=(.47, .33),
                     arm=.140, leg=.175, ua=.60, fa=.56, hand=.29, foot=.55, stoop=.14, belly=.04, arm_ang=12),
    'kid':      dict(heads=3.6, neck=.08, torso=1.02, hw=1.02, sh=.40, chest=(.37, .29), waist=(.36, .29), hips=(.36, .28),
                     arm=.13, leg=.16, ua=.44, fa=.42, hand=.25, foot=.50, stoop=0, belly=.04, arm_ang=14),
    'big':      dict(heads=5.0, neck=.16, torso=1.62, hw=.92, sh=.70, chest=(.60, .40), waist=(.54, .38), hips=(.50, .35),
                     arm=.20, leg=.23, ua=.68, fa=.64, hand=.38, foot=.66, stoop=0, belly=.05, arm_ang=16),
}

# 零件跟骨头走的几种方式（导出时按零件的 mode 算权重；左右按 x 的正负自动分）
WEIGHT_MODES = {
    'head':  '整块跟头（头、头发、帽子、眼镜、胡子、五官贴花）',
    'neck':  '头那块黏土连着脖子：下巴以上跟头，脖子往下慢慢交给胸',
    'chest': '整块跟胸（背包、领巾、披肩、上衣的领子）',
    'hips':  '整块跟胯（腰包、挎包、皮带）',
    'torso': '上衣：腰以上跟胸，腰以下跟胯，中间一段慢慢过渡',
    'sleeve': '外套的袖子：同 arm，肩头接缝那一条跟着胸口走一半，胳膊放下来肩膀不会拱起来',
    'arm':   '袖子 / 胳膊：上臂、小臂、手按位置分，胳膊肘一段过渡；肩头那个圆球整块跟上臂',
    'hand':  '整块跟手（手套一样的手）',
    'pants': '裤子：屁股跟胯，两条腿往下交给大腿、小腿，膝盖一段过渡',
    'skirt': '裙子、长外套下摆：跟胯为主，左右两边慢慢分给两条大腿（膝盖以下再带一点小腿）',
    'foot':  '鞋：脚掌跟脚，靴筒往上交给小腿',
    'coat':  '长外套、连衣裙：胯以上照上衣（torso），胯以下照裙子（skirt）',
}


def _v(x, y, z):
    return np.array([x, y, z], float)


class Body:
    """一种身材：关节点、骨头、躯干截面、权重。所有零件都按这里的关节点写，换个体型同一份零件照样合身"""

    def __init__(self, kind, **over):
        if kind not in BODY_TYPES:
            raise KeyError(f'没有这种体型：{kind}（有：{", ".join(BODY_TYPES)}）')
        p = dict(BODY_TYPES[kind]); p.update(over)
        self.kind, self.p = kind, p
        h = self.h = 1.0 / p['heads']
        L = self.L = {}
        z_chin = 1.0 - h
        z_nb = z_chin - p['neck'] * h
        z_cr = z_nb - p['torso'] * h
        st = p['stoop'] * h                                        # 驼背：胸口以上整体往前探
        L['crown'] = _v(0, -st * .9, 1.0)
        L['chin'] = _v(0, -.30 * h - st, z_chin)
        L['headJ'] = _v(0, .02 * h - st, z_chin + .10 * h)          # 头转的支点：脖子顶上
        L['neckBase'] = _v(0, .02 * h - st * .7, z_nb)
        L['crotch'] = _v(0, 0, z_cr)
        tl = z_nb - z_cr
        L['waist'] = _v(0, 0, z_cr + .46 * tl)
        L['chestJ'] = _v(0, .02 * h, z_cr + .50 * tl)               # 胸骨头：腰上一点，上身从这里弯
        L['hipsJ'] = _v(0, 0, z_cr + .18 * tl)
        self.z = dict(chin=z_chin, nb=z_nb, crotch=z_cr, waist=L['waist'][2], chest=z_cr + .74 * tl,
                      hip=z_cr + .12 * tl)
        ar, lr = p['arm'] * h, p['leg'] * h
        self.r_arm, self.r_leg = ar, lr
        # 胳膊：肩关节在脖子根往下一点、往外；建模姿势胳膊斜着往下（arm_ang 度）
        a = math.radians(p['arm_ang'])
        sh = _v(p['sh'] * h, .01 * h - st * .6, z_nb - .55 * ar)
        dn = unit(_v(math.sin(a), -.06, -math.cos(a)))
        el = sh + dn * p['ua'] * h
        wr = el + unit(dn + _v(0, -.10, 0)) * p['fa'] * h
        tip = wr + unit(dn + _v(-.15, -.08, 0)) * p['hand'] * h
        # 腿：胯关节、膝盖、脚踝；脚尖朝 -Y
        hx = p['hips'][0] * h * .58
        hip = _v(hx, 0, self.z['hip'])
        ank = _v(hx * 1.04, .02 * h, max(.045, .23 * h))
        kn = _v(hx * 1.02, -.01 * h, ank[2] + (hip[2] - ank[2]) * .50)
        fl = p['foot'] * h
        for s, nm in ((1, 'L'), (-1, 'R')):
            f = (lambda q: q) if s > 0 else mirror
            L['shoulder' + nm], L['elbow' + nm], L['wrist' + nm], L['handTip' + nm] = f(sh), f(el), f(wr), f(tip)
            L['hip' + nm], L['knee' + nm], L['ankle' + nm] = f(hip), f(kn), f(ank)
            L['toe' + nm] = f(_v(ank[0], ank[1] - fl * .70, 0))
            L['heel' + nm] = f(_v(ank[0], ank[1] + fl * .30, 0))
        # 骨头的位置（导出写进 glb 的就是这些）
        self.J = {
            'hips': L['hipsJ'], 'chest': L['chestJ'], 'head': L['headJ'],
            'uarmL': L['shoulderL'], 'farmL': L['elbowL'], 'handL': L['wristL'],
            'uarmR': L['shoulderR'], 'farmR': L['elbowR'], 'handR': L['wristR'],
            'thighL': L['hipL'], 'shinL': L['kneeL'], 'footL': L['ankleL'],
            'thighR': L['hipR'], 'shinR': L['kneeR'], 'footR': L['ankleR'],
        }
        # 头：后脑勺大圆 + 下巴（单位：身高）
        self.head_c = _v(0, .02 * h - st, 1.0 - .47 * h)
        self.head_r = _v(p['hw'] * h * .5, p['hw'] * h * .50, .47 * h)

    # ---------- 躯干截面 ----------
    def ring(self, t, extra=0.0, extra_d=None):
        """躯干在高度比例 t（0 = 裆，1 = 脖子根）的截面 (z, 半宽, 半厚, 中心 y)。extra = 衣服往外多厚"""
        p, h = self.p, self.h
        z0, z1 = self.z['crotch'], self.z['nb']
        z = z0 + (z1 - z0) * t
        # 截面形状随高度：裆 → 胯最宽 → 腰 → 胸 → 肩上 → 脖子根
        K = [(0.00, p['hips'][0] * .84, p['hips'][1] * .80, .10),
             (0.14, p['hips'][0], p['hips'][1], .08),
             (0.46, p['waist'][0], p['waist'][1], -p['belly']),
             (0.74, p['chest'][0], p['chest'][1], -.03),
             (0.90, p['chest'][0] * .96, p['chest'][1] * .90, 0.0),
             (1.00, p['chest'][0] * .55, p['chest'][1] * .62, .02)]
        ts = [k[0] for k in K]
        rx = np.interp(t, ts, [k[1] for k in K]) * h
        ry = np.interp(t, ts, [k[2] for k in K]) * h
        cy = np.interp(t, ts, [k[3] for k in K]) * h
        cy += self.stoop_y(z)
        ed = extra if extra_d is None else extra_d
        return (float(z), float(rx + extra), float(ry + ed), float(cy))

    def stoop_y(self, z):
        """驼背：这个高度往前（-Y）挪多少（返回的是 y 的增量，往前是负的）"""
        st = self.p['stoop'] * self.h
        if st <= 0: return 0.0
        return float(-st * smoothstep(self.z['waist'], self.z['nb'], z) ** 1.4)

    def t_of(self, z):
        """高度 z 在躯干里的比例（0 = 裆，1 = 脖子根）"""
        return (z - self.z['crotch']) / (self.z['nb'] - self.z['crotch'])

    # ---------- 权重 ----------
    def weights(self, V, mode):
        """零件顶点 V (n,3) 按 mode（见 WEIGHT_MODES）算蒙皮权重 (n, 15)，每行和为 1"""
        V = np.asarray(V, float)
        n = len(V)
        W = np.zeros((n, len(BONES)), float)
        x, z = V[:, 0], V[:, 2]
        left = smoothstep(-.004, .004, x)                          # 1 = 左边（+X）
        if mode in ('head', 'chest', 'hips'):
            W[:, _BI[mode]] = 1
        elif mode == 'neck':
            t = smoothstep(self.z['nb'] + .2 * (self.z['chin'] - self.z['nb']), self.z['chin'] + .02 * self.h, z)
            W[:, _BI['head']] = t; W[:, _BI['chest']] = 1 - t
        elif mode == 'torso':
            bw = .30 * self.h * .5
            t = smoothstep(self.z['waist'] - bw, self.z['waist'] + bw, z)
            W[:, _BI['chest']] = t; W[:, _BI['hips']] = 1 - t
        elif mode in ('arm', 'hand'):
            for s, nm in ((left, 'L'), (1 - left, 'R')):
                if mode == 'hand':
                    W[:, _BI['hand' + nm]] += s; continue
                S, E, Wr = self.L['shoulder' + nm], self.L['elbow' + nm], self.L['wrist' + nm]
                u = _chain_param(V, [S, E, Wr, self.L['handTip' + nm]])
                lE = np.linalg.norm(E - S); lW = lE + np.linalg.norm(Wr - E)
                be = self.r_arm * .9
                wf = smoothstep(lE - be, lE + be, u)
                wh = smoothstep(lW - .006, lW + .012, u)
                W[:, _BI['uarm' + nm]] += s * (1 - wf)
                W[:, _BI['farm' + nm]] += s * wf * (1 - wh)
                W[:, _BI['hand' + nm]] += s * wf * wh
        elif mode == 'sleeve':
            W = self.weights(V, 'arm'); S = self.L['shoulderL']; h = self.h; xs = abs(S[0])
            a = (smoothstep(xs + .024 * h, xs + .004 * h, np.abs(x)) * smoothstep(S[2] - .078 * h, S[2] - .034 * h, z) * .8)[:, None]
            C = np.zeros_like(W); C[:, _BI['chest']] = 1; W = W * (1 - a) + C * a
        elif mode in ('pants', 'foot'):
            for s, nm in ((left, 'L'), (1 - left, 'R')):
                H, K, A, T = self.L['hip' + nm], self.L['knee' + nm], self.L['ankle' + nm], self.L['toe' + nm]
                u = _chain_param(V, [H, K, A])
                lK = np.linalg.norm(K - H); lA = lK + np.linalg.norm(A - K)
                bk = self.r_leg * 1.0
                ws = smoothstep(lK - bk, lK + bk, u)
                if mode == 'foot':
                    wfo = smoothstep(A[2] + .035 * self.h * 4, A[2] - .01, z)    # 靴筒往上交给小腿
                    W[:, _BI['foot' + nm]] += s * wfo
                    W[:, _BI['shin' + nm]] += s * (1 - wfo)
                    continue
                wfo = smoothstep(lA - .004, lA + .02, u)
                top = smoothstep(H[2] + .01, H[2] - .55 * self.r_leg * 2.2, z)   # 胯关节往下一点才全交给大腿
                W[:, _BI['hips']] += s * (1 - top)
                W[:, _BI['thigh' + nm]] += s * top * (1 - ws)
                W[:, _BI['shin' + nm]] += s * top * ws * (1 - wfo)
                W[:, _BI['foot' + nm]] += s * top * ws * wfo
        elif mode in ('skirt', 'coat'):
            # 下摆：每一边主要跟着同一边的大腿走（离胯越远跟得越紧，到大腿中段就跟到九成），腿就不会从下摆里戳出来；
            # 正中间两条大腿各一半（两腿一前一后时这里不动，像一块布绷在两腿中间）。膝盖往下再带一点小腿。
            # 原来只跟五成半：走起来膝盖从白大褂里戳出来（一块块深色的「奶牛斑」），长裙被撑成帐篷（2026-12-19 审查）
            hx = abs(self.L['hipL'][0])
            lr = smoothstep(-.30 * hx, .30 * hx, x)
            zh, zk = self.z['hip'], self.L['kneeL'][2]
            u = np.clip((zh - z) / max(zh - zk, 1e-3), 0, 2.0)
            leg = np.clip(smoothstep(0.0, .62, u) * .92, 0, .92)
            shin = smoothstep(zk + .03, zk - .10, z) * (.85 if mode == 'coat' else .32)   # 膝盖往下跟小腿多一点：跑起来小腿往后踢，裤腿才不会从大褂后面戳出来
            W[:, _BI['hips']] = 1 - leg
            for s, nm in ((lr, 'L'), (1 - lr, 'R')):
                W[:, _BI['thigh' + nm]] += s * leg * (1 - shin)
                W[:, _BI['shin' + nm]] += s * leg * shin
            if mode == 'coat':
                bw = .30 * self.h * .5
                up = smoothstep(zh - .02 * self.h, zh + .10 * self.h, z)
                tw = smoothstep(self.z['waist'] - bw, self.z['waist'] + bw, z)
                T = np.zeros_like(W); T[:, _BI['chest']] = tw; T[:, _BI['hips']] = 1 - tw
                W = W * (1 - up[:, None]) + T * up[:, None]
        else:
            raise ValueError(f'不认识的权重方式：{mode}')
        W = np.maximum(W, 0)
        # 每点最多 4 根、归一
        if W.shape[1] > 4:
            idx = np.argsort(-W, 1)[:, 4:]
            np.put_along_axis(W, idx, 0, 1)
        W[W < 1e-3] = 0
        s = W.sum(1, keepdims=True)
        bad = s[:, 0] < 1e-6
        if np.any(bad):
            W[bad, _BI['hips']] = 1; s[bad] = 1
        return W / s


def _chain_param(V, pts):
    """每个点在一条折线上最近处的弧长（从第一个点量起；在第一段往回延长的地方给负数）"""
    V = np.asarray(V, float)
    best_d = np.full(len(V), np.inf); best_u = np.zeros(len(V))
    acc = 0.0
    for i in range(len(pts) - 1):
        a, b = np.asarray(pts[i], float), np.asarray(pts[i + 1], float)
        ab = b - a; l2 = float(ab @ ab); l = math.sqrt(l2)
        t = ((V - a) @ ab) / max(l2, 1e-12)
        lo = -np.inf if i == 0 else 0.0
        hi = np.inf if i == len(pts) - 2 else 1.0
        tc = np.clip(t, lo, hi)
        d = np.linalg.norm(V - (a + tc[:, None] * ab), axis=1)
        m = d < best_d
        best_d[m] = d[m]; best_u[m] = acc + tc[m] * l
        acc += l
    return best_u


class Person:
    """一个人 = 一种体型 + 一堆零件（每块说明跟哪几根骨头走、属于贴图的哪一格）。tools/blender/people/<id>.py 的 build() 返回它"""

    def __init__(self, id_, body, tex=512, tris=None, **opt):
        self.id = id_
        self.body = body
        self.tex = int(tex)
        self.tris = tris                                           # 三角形目标（只做检查和提示）
        self.opt = opt
        self.parts = []

    def add(self, part, mode, slot=None):
        """加零件：mode = WEIGHT_MODES 里的一种；slot = 贴图分格（见 kit/pexport.py 的 SLOTS，不写就按零件类别猜）"""
        if mode not in WEIGHT_MODES:
            raise ValueError(f'不认识的权重方式：{mode}')
        for p in (part if isinstance(part, (list, tuple)) else [part]):
            p.wmode = mode
            p.slot = slot or getattr(p, 'slot', None)
            self.parts.append(p)
        return part
