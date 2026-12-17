# 回声岛 · 怪兽建模总入口
# 用法：
#   blender.exe -b --factory-startup --python tools/blender/make.py -- <id> [id ...]
#   blender.exe -b --factory-startup --python tools/blender/make.py -- --script <path.py> [--out <dir>] [--tex 512|1024]
#
# 可选参数：
#   --out <dir>         输出目录（默认 art/mon4）
#   --tex <px>          强制贴图分辨率（512 / 1024）
#   --no-anim           不生成动作（调造型时省时间）
#   --webp              母版贴图改用 WebP（默认 PNG 无损，发布时再压）
#   --save-blend <dir>  把每只的 .blend 也存进该目录方便检查
#   --save-tex <dir>    把烤好的贴图 PNG 另存进该目录方便肉眼检查 UV 和画质
#   --script <path>     直接运行指定 Python 文件里的 build()（用于草稿 / 临时测试）

import importlib.util
import os
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.abspath(os.path.join(HERE, '..', '..'))
if HERE not in sys.path:
    sys.path.insert(0, HERE)

from kit.export import DEFAULT_OUT, export_mon


def _load_module(filepath, mod_name):
    spec = importlib.util.spec_from_file_location(mod_name, filepath)
    if spec is None or spec.loader is None:
        raise FileNotFoundError(f'找不到脚本：{filepath}')
    mod = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(mod)
    return mod


def _parse_args(argv):
    opts = {
        'ids': [],
        'scripts': [],
        'out': DEFAULT_OUT,
        'tex': None,
        'anim': True,
        'image_format': 'AUTO',
        'save_blend': None,
        'save_tex': None,
    }
    i = 0
    while i < len(argv):
        a = argv[i]
        if a == '--out' and i + 1 < len(argv):
            opts['out'] = argv[i + 1]; i += 2
        elif a == '--tex' and i + 1 < len(argv):
            opts['tex'] = int(argv[i + 1]); i += 2
        elif a == '--no-anim':
            opts['anim'] = False; i += 1
        elif a == '--webp':
            opts['image_format'] = 'WEBP'; i += 1
        elif a == '--save-blend' and i + 1 < len(argv):
            opts['save_blend'] = argv[i + 1]; i += 2
        elif a == '--save-tex' and i + 1 < len(argv):
            opts['save_tex'] = argv[i + 1]; i += 2
        elif a == '--script' and i + 1 < len(argv):
            opts['scripts'].append(argv[i + 1]); i += 2
        elif a.startswith('-'):
            raise ValueError(f'不认识的参数：{a}')
        else:
            opts['ids'].append(a); i += 1
    return opts


def build_one(src_path, opts, label=None):
    mod = _load_module(src_path, f'_mon_{label or os.path.basename(src_path)}')
    if not hasattr(mod, 'build'):
        raise AttributeError(f'{src_path} 里缺少 build() 函数')
    mon = mod.build()
    blend_p = os.path.join(opts['save_blend'], f'{mon.id}.blend') if opts['save_blend'] else None
    tex_p = os.path.join(opts['save_tex'], f'{mon.id}_tex.png') if opts['save_tex'] else None
    info = export_mon(
        mon,
        out_dir=opts['out'],
        tex_size=opts['tex'],
        anim=opts['anim'],
        image_format=opts['image_format'],
        save_blend=blend_p,
        save_tex=tex_p,
    )
    warn = ('  WARN: ' + '; '.join(info['warnings'])) if info['warnings'] else ''
    print(
        f"MAKE {info['id']:<14} {info['tris']:>5} tris  {info['bones']:>2} bones  "
        f"{info['tex_size']}px (fill {info['atlas_fill']:.0%})  "
        f"{info['file_bytes'] // 1024:>4} KB  {info['build_sec']:.2f}s{warn}"
    )
    return info


def main():
    argv = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
    opts = _parse_args(argv)
    if not opts['ids'] and not opts['scripts']:
        print('用法：blender.exe -b --factory-startup --python tools/blender/make.py -- <id> [id ...] [--script file.py]')
        sys.exit(2)

    mons_dir = os.path.join(HERE, 'mons')
    bad = 0
    for mid in opts['ids']:
        path = os.path.join(mons_dir, f'{mid}.py')
        try:
            build_one(path, opts, label=mid)
        except Exception as e:
            bad += 1
            print(f'FAIL {mid}: {e}', file=sys.stderr)
            import traceback
            traceback.print_exc()
    for sp in opts['scripts']:
        try:
            build_one(os.path.abspath(sp), opts)
        except Exception as e:
            bad += 1
            print(f'FAIL {sp}: {e}', file=sys.stderr)
            import traceback
            traceback.print_exc()
    if bad:
        sys.exit(1)


if __name__ == '__main__':
    main()
