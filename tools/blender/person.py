# 回声岛 · 人物建模总入口（规矩在 tools/blender/PEOPLE.md）
# 用法：
#   blender.exe -b --factory-startup --python tools/blender/person.py -- <id> [id ...] [--out art/people4] [--free]
#     <id>      tools/blender/people/<id>.py 里的 build()，返回 kit.human.Person
#     --out     输出目录（默认 art/people4，不进仓库；tools/people4/publish.js 从这里压缩发布到 assets/people3d）
#     --free    贴图不按格排（看看不分格时清楚多少，见 PEOPLE.md「贴图分格」）
#     --all     tools/blender/people/ 里的全部
# 每个人写出 <out>/<id>.glb、<id>.json（统计）、<id>_tex.png（烤好的贴图，给人看）
import importlib.util
import json
import os
import sys
import time
import traceback

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.abspath(os.path.join(HERE, '..', '..'))
if HERE not in sys.path:
    sys.path.insert(0, HERE)

from kit.pexport import export_person


def load(id_):
    fit = id_.startswith('fit') and id_[3:4].isupper()                       # 换装的衣服都在 people/fits.py：def farm() …
    one = os.path.join(HERE, 'people', 'fit_' + id_[3:].lower() + '.py'); new = fit and os.path.exists(one)                     # 已经按第三版重做的：一套一个文件
    path = one if new else os.path.join(HERE, 'people', ('fits' if fit else id_) + '.py')
    spec = importlib.util.spec_from_file_location('people_' + id_, path)
    mod = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(mod)
    if fit and not new: mod.build = getattr(mod, id_[3:].lower())
    return mod


def main(argv):
    out = os.path.join(ROOT, 'art', 'people4')
    ids, slots, i = [], None, 0
    while i < len(argv):
        a = argv[i]
        if a == '--out':
            out = argv[i + 1]; i += 2; continue
        if a == '--free':
            slots = False
        elif a == '--all':
            ids += sorted(f[:-3] for f in os.listdir(os.path.join(HERE, 'people')) if f.endswith('.py') and not f.startswith('_') and f != 'fits.py' and not f.startswith('fit_'))
        else:
            ids.append(a)
        i += 1
    bad = 0
    for id_ in ids:
        t0 = time.time()
        try:
            P = load(id_).build()
            st = export_person(P, out_dir=out, slots=slots)
            print(f'OK {id_}: {st["tris"]} 三角形 {st["verts"]} 顶点 贴图 {st["tex"]} 文件 {st["bytes"] // 1024}KB 格 {st["fill"]} ({time.time() - t0:.0f}s)', flush=True)
        except Exception as e:
            bad += 1
            print(f'FAIL {id_}: {e}', flush=True)
            traceback.print_exc()
    return bad


if __name__ == '__main__':
    argv = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
    rc = main(argv)
    sys.stdout.flush()
    os._exit(1 if rc else 0)
