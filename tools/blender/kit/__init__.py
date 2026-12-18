# 回声岛 · 怪兽建模工具箱统一入口（怪兽文件只需一行 from kit import *）
#
# 底子：
#   base   : Part, Skin, Ctx, Mon, rgb, mix, smoothstep, unit, mirror, swap, catmull, frames
#   clay   : Clay, ray_hit, on_surface, snap_to_surface
#   paint  : patch, stripes, tiger_stripes, spots, tip, root, gradient, top_light, fold_ao, strokes, prim_color …
#   export : export_mon
#   puff / limb / face / rig / anim : 剪影厚片、单独的手脚、脸、骨头、动作
#   parts / parts2 : 老的通用零件（叶、鳍、角、帽子、围巾 …）
# 按身体种类分的（试点做出来、验过的）：
#   quad   : 四脚兽、毛、火、垂耳、弯角
#   bird   : 鸟脚、鸟喙、两节翅膀、尾羽扇、齿轮、挎包、眼镜、棱柱水晶
#   coil   : 沿中线长的身子（蛇、龙、鱼）、肚皮条、横纹、尖顶宝石、皇冠
#   rock   : 石块、尖晶、凸包硬零件、铁皮反光、成堆的斑点
#   bug    : 毛边、虫翅、关节腿、甲壳、叶子、玫瑰、只占一块贴图的贴花
#   soft   : 距离场积木、布、褶边杯、车床零件、灯泡、卷毛
#   eyes   : 换眼睛（凶眼、白眼珠）
#   motion : 动作补丁（踩地、出拳、张手、脚掌放平、虫翅快振、盘蛇）
# 两个文件导出同一个名字（而且不是同一个东西）就直接报错：以前后导入的会悄悄盖掉前面的。

import importlib as _importlib

_MODULES = ('base', 'clay', 'paint', 'export', 'puff', 'limb', 'parts', 'parts2', 'face', 'rig', 'anim',
            'quad', 'bird', 'coil', 'rock', 'bug', 'soft', 'eyes', 'motion')
_owner = {}
for _sub in _MODULES:
    _mod = _importlib.import_module(f'{__name__}.{_sub}')
    _names = getattr(_mod, '__all__', None) or [k for k in vars(_mod) if not k.startswith('_')]
    for _k in _names:
        _v = getattr(_mod, _k)
        if _k in _owner and globals()[_k] is not _v:
            raise ImportError(f'kit 里重名：{_k} 在 {_owner[_k]}.py 和 {_sub}.py 都有，改一个名字')
        _owner.setdefault(_k, _sub)
        globals()[_k] = _v
del _sub, _mod, _names, _k, _v
