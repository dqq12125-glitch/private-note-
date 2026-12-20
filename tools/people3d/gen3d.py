# 一人一张的设定图 → 带贴图的 3D 模型（本机 Hunyuan3D-2，和 tools/mon3d/gen.py 同一套）
# 用法：D:/Claude/tools/hy3d/Scripts/python tools/people3d/gen3d.py [名字 …] [--seed=N] [--tag=X] [--turbo] [--slow] [--noshape] [--notex] [--force]
# 输入 art/people/cut/<名字>.png；输出 art/people/raw/<名字>[_X]_shape.glb（白模）、<名字>[_X].glb（带贴图）；已经有的跳过
import os, sys, time
os.environ.setdefault('HY3DGEN_MODELS', 'D:/Claude/tools/hy3d-models')
sys.path.insert(0, 'D:/Claude/tools/Hunyuan3D-2')
import torch
import safetensors.torch as _st
from hy3dgen.shapegen.utils import read_safetensors
_st.load_file = lambda filename, device='cpu': read_safetensors(filename, device if isinstance(device, str) else 'cpu')
import trimesh
from PIL import Image
R = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..')); CUT, OUT = [os.environ.get('ECHO_ART', R + '/art/people').rstrip('/') + x for x in ('/cut/', '/raw/')]
opt = dict(a[2:].split('=', 1) for a in sys.argv[1:] if a.startswith('--') and '=' in a)
SEED, TAG = int(opt.get('seed', 7)), ('_' + opt['tag'] if 'tag' in opt else ''); FORCE = '--force' in sys.argv
ids = [a for a in sys.argv[1:] if not a.startswith('--')] or sorted(f[:-4] for f in os.listdir(CUT) if f.endswith('.png'))
def square(i):
    im = Image.open(CUT + i + '.png').convert('RGBA'); im = im.crop(im.getbbox()); s = int(max(im.size) * 1.12)
    c = Image.new('RGBA', (s, s), (255, 255, 255, 0)); c.paste(im, ((s - im.width) // 2, (s - im.height) // 2), im); return c.resize((1024, 1024), Image.LANCZOS)
todo = [i for i in ids if FORCE or not os.path.exists(OUT + i + TAG + '_shape.glb')]
if todo and '--noshape' not in sys.argv:
    from hy3dgen.shapegen import Hunyuan3DDiTFlowMatchingPipeline, FloaterRemover, DegenerateFaceRemover, FaceReducer
    T = '--turbo' in sys.argv
    sh = Hunyuan3DDiTFlowMatchingPipeline.from_pretrained('tencent/Hunyuan3D-2', subfolder='hunyuan3d-dit-v2-0-turbo' if T else 'hunyuan3d-dit-v2-0', variant='fp16')
    if T: sh.enable_flashvdm()
    elif '--slow' not in sys.argv: sh.enable_flashvdm(replace_vae=False)   # 解码快很多（77 秒 → 几秒），形状看不出差别
    for i in todo:
        t = time.time()
        try:
            m = sh(image=square(i), num_inference_steps=5 if T else 50, octree_resolution=int(opt.get('oct', 384)), guidance_scale=6.0, generator=torch.manual_seed(SEED))[0]
            m = FloaterRemover()(m); m = DegenerateFaceRemover()(m); m = FaceReducer()(m, max_facenum=int(opt.get('faces', 50000)))
            m.export(OUT + i + TAG + '_shape.glb'); print('shape', i, len(m.faces), round(time.time() - t), 's', flush=True)
        except Exception as e: print('shape FAIL', i, e, flush=True)
    del sh; torch.cuda.empty_cache()
todo = [i for i in ids if os.path.exists(OUT + i + TAG + '_shape.glb') and (FORCE or not os.path.exists(OUT + i + TAG + '.glb'))]
if todo and '--notex' not in sys.argv:
    from hy3dgen.texgen import Hunyuan3DPaintPipeline
    pt = Hunyuan3DPaintPipeline.from_pretrained('tencent/Hunyuan3D-2', subfolder='hunyuan3d-paint-v2-0')
    for i in todo:
        t = time.time()
        try:
            m = pt(trimesh.load(OUT + i + TAG + '_shape.glb', force='mesh'), image=square(i)); m.export(OUT + i + TAG + '.glb'); print('paint', i, round(time.time() - t), 's', flush=True)
        except Exception as e: print('paint FAIL', i, e, flush=True)
