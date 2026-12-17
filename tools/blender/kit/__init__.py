# 回声岛 · 怪兽建模工具箱统一入口（怪兽文件只需一行 from kit import *）
#
# 已包含：
#   base   : Part, Skin, Ctx, Mon, rgb, mix, smoothstep, unit, mirror, swap, catmull, frames
#   clay   : Clay, ray_hit, on_surface, snap_to_surface
#   paint  : patch, belly, mask, stripes, tiger_stripes, spots, tip, root, gradient,
#            top_light, underside, fold_ao, shading, speckles, scales, feathers, bricks,
#            wood, scutes, emblem, star, moon, leaf_mark, heart, bolt, diamond, ring,
#            spiral, fur_strokes, tufts, prim_color, aa_mask
#   export : export_mon
# 并自动按需导出同目录下的 puff / parts / parts2 / face / rig / anim（存在即导入）

import importlib as _importlib
import importlib.util as _imp_util

from .base import *    # noqa: F401, F403
from .clay import *    # noqa: F401, F403
from .paint import *   # noqa: F401, F403
from .export import *  # noqa: F401, F403

for _sub in ('puff', 'limb', 'parts', 'parts2', 'face', 'rig', 'anim'):
    _full = f'{__name__}.{_sub}'
    if _imp_util.find_spec(_full) is not None:
        _mod = _importlib.import_module(_full)
        _names = getattr(_mod, '__all__', None) or [k for k in vars(_mod) if not k.startswith('_')]
        for _k in _names:
            globals()[_k] = getattr(_mod, _k)
