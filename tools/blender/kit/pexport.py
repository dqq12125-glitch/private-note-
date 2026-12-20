# 回声岛 · 人物导出：一个人的零件 → 一个带蒙皮的网格、一种材质、一张贴图 → art/people4/<id>.glb（+ .json、_tex.png）
#
# 和老流程（tools/people3d/rig.py）写出来的 glb 一个规矩，游戏的 people3d.js 不用改就能读：
#   15 根骨头（kit/human.py 的 BONES / PARENT），静止姿势不转（旋转都是 0），每根只有平移 = 自己的位置 − 父骨头的位置；
#   逆绑定矩阵只有平移（−位置）；hips 是场景里的根；脚底 y = 0，头顶（连帽子）y = 1；脸朝 +Z，+X 是人物自己的左边。
#   一个网格（POSITION、NORMAL、TEXCOORD_0、JOINTS_0、WEIGHTS_0、COLOR_0）、一种材质、一张 PNG 贴图（publish 时换成 WebP）。
#   COLOR_0：G = 描边粗细的倍数（和怪兽一样；0 = 这块不描边，比如眼镜片）；R、B、A = 这个零件的描边是什么颜色（sRGB 的红、绿、蓝：照零件自己的颜色压深，皮肤是深棕红、青色衣服是深青）。
#   老模型是 R = 0、B = 1、A = 1（people3d.js 见到这一组就用原来那个黑棕色）。
#
# 贴图怎么排：每个零件的 UV 岛按 3D 面积 × part.dense 排进一张正方形图里；
#   slots=True 时按零件类别（SLOTS）各自排进固定的一块（以后换装：同一类别的零件能换着用同一块），见 tools/blender/PEOPLE.md「贴图分格」。
#
# 写法：
#   from kit.pexport import export_person
#   st = export_person(person, out_dir='art/people4', slots=None)   # 返回统计字典（三角形、顶点、贴图大小、每一格用了多少……）
import json
import colorsys, math
import os
import struct
import time
import zlib
import numpy as np
from .base import F32
from .export import _triangulate, _corner_normals, _tri_areas, _pack_all_uvs, _bake_texture
from .human import BONES, PARENT

__all__ = ['export_person', 'SLOTS', 'slot_of', 'split_part', 'write_png']

# 贴图分格（u0, v0, u1, v1；v 向上，和 Blender 一样）。每个零件按 part.slot 放进一格；没写就按名字猜（slot_of）。
# 数是按六个试做的人实际用的面积定的（PEOPLE.md 里有表）。以后换装：同一格的零件可以单独换掉、重烤这一格。
SLOTS = {
    'face':   (0.00, 0.50, 0.50, 1.00),   # 脸的正面（五官画在这里，密度最高）
    'skin':   (0.50, 0.75, 0.75, 1.00),   # 头的其余部分、脖子、耳朵、手
    'hair':   (0.75, 0.75, 1.00, 1.00),   # 头发、胡子、眉毛块
    'top':    (0.00, 0.00, 0.50, 0.50),   # 上衣、外套、袖子、领子
    'bottom': (0.50, 0.25, 0.75, 0.75),   # 裤子、裙子、袜子
    'shoes':  (0.75, 0.50, 1.00, 0.75),   # 鞋
    'hat':    (0.75, 0.25, 1.00, 0.50),   # 帽子、发带
    'extra':  (0.50, 0.00, 1.00, 0.25),   # 包、领巾、披肩、眼镜、腰带、围裙
}
_SLOT_GUESS = [('face', ('face',)), ('hair', ('hair', 'beard', 'bun', 'pony', 'brow', 'mous')),
               ('hat', ('cap', 'hat', 'beanie', 'ribbon', 'band', 'bow')),
               ('shoes', ('shoe', 'boot', 'sneak', 'flat', 'sole')),
               ('bottom', ('pant', 'trous', 'short', 'skirt', 'tights', 'leg', 'pelvis', 'sock')),
               ('extra', ('bag', 'pack', 'satchel', 'scarf', 'kerch', 'shawl', 'glass', 'belt', 'apron', 'pouch', 'strap', 'brooch')),
               ('skin', ('head', 'neck', 'hand', 'ear', 'skin', 'nose')),
               ('top', ('top', 'shirt', 'tee', 'hood', 'jacket', 'coat', 'sweat', 'cardi', 'vest', 'sleeve', 'collar', 'dress', 'cuff', 'lab'))]


def slot_of(part):
    s = getattr(part, 'slot', None)
    if s: return s
    n = part.name.lower()
    for slot, keys in _SLOT_GUESS:
        if any(k in n for k in keys):
            return slot
    return 'extra'


def split_part(part, keep_tri, name_a=None, name_b=None):
    """按三角形把一个零件分成两块（keep_tri(v, tris) -> (m,) 布尔，真的那些进第一块）。
    两块共用同一个黏土（_clay）、法线一样，接缝看不出来；用来给脸的正面单独一块高密度贴图。"""
    from .base import Part
    v = np.asarray(part.v, float)
    tris = _triangulate(v, part.f)
    m = np.asarray(keep_tri(v, tris), bool)
    out = []
    for sel, nm in ((m, name_a or part.name + '_a'), (~m, name_b or part.name + '_b')):
        if not np.any(sel):
            out.append(None); continue
        t = tris[sel]
        used = np.unique(t)
        remap = np.full(len(v), -1, np.int64); remap[used] = np.arange(len(used))
        q = Part(nm, v[used], remap[t], skin=part.skin, bone=part.bone,
                 w=None, n=None if part.n is None else np.asarray(part.n)[used],
                 uv=None if part.uv is None else np.asarray(part.uv)[used],
                 prim=None if part.prim is None else np.asarray(part.prim)[used],
                 glow=part.glow, line=part.line, dense=part.dense, sharp=part.sharp, loose=part.loose, keep=part.keep)
        for k in ('_clay', 'wmode', 'slot'):
            if hasattr(part, k): setattr(q, k, getattr(part, k))
        ao = getattr(part, '_ao', None)
        q._ao = None if ao is None else np.asarray(ao)[used]
        out.append(q)
    return out


def write_png(path, rgb_bottom_first):
    """(H, W, 3) 0..1 sRGB、底行在前（和 _bake_texture 一样）→ PNG（不靠 PIL，Blender 里也能用）"""
    img = np.clip(np.round(np.asarray(rgb_bottom_first)[::-1] * 255), 0, 255).astype(np.uint8)
    H, W = img.shape[:2]
    raw = b''.join(b'\x00' + img[y].tobytes() for y in range(H))
    def chunk(t, d):
        return struct.pack('>I', len(d)) + t + d + struct.pack('>I', zlib.crc32(t + d) & 0xffffffff)
    png = b'\x89PNG\r\n\x1a\n' + chunk(b'IHDR', struct.pack('>IIBBBBB', W, H, 8, 2, 0, 0, 0)) + \
        chunk(b'IDAT', zlib.compress(raw, 9)) + chunk(b'IEND', b'')
    if path:
        with open(path, 'wb') as fh:
            fh.write(png)
    return png


def _prep(parts):
    out = []
    for p in parts:
        v = np.asarray(p.v, float)
        tris = _triangulate(v, p.f)
        if len(tris) == 0:
            continue
        cn = _corner_normals(v, tris, vn=p.n, sharp_deg=p.sharp)
        ao = getattr(p, '_ao', None)
        out.append({'part': p, 'v': v, 'tris': tris, 'cn': cn, 'areas': _tri_areas(v, tris),
                    'ao': np.ones(len(v), F32) if ao is None else np.asarray(ao, F32),
                    'glow': 0.0, 'line': p.line})
    return out


def _pack_slots(prep, tex):
    """按格排：每一格单独装箱再缩进它那块。返回 (uv_list, {格: 用掉的比例})"""
    uv_list = [None] * len(prep)
    fill = {}
    groups = {}
    for i, q in enumerate(prep):
        groups.setdefault(slot_of(q['part']), []).append(i)
    for slot, idx in groups.items():
        if slot not in SLOTS:
            raise KeyError(f'不认识的贴图格：{slot}')
        u0, v0, u1, v1 = SLOTS[slot]
        side = max(8, int(round(min(u1 - u0, v1 - v0) * tex)))
        sub = [prep[i] for i in idx]
        uvs, f = _pack_all_uvs(sub, side)
        sx, sy = (u1 - u0), (v1 - v0)
        for i, uv in zip(idx, uvs):
            uv_list[i] = (uv * np.array([sx, sy], F32) + np.array([u0, v0], F32)).astype(F32)
        fill[slot] = round(float(f), 3)
    return uv_list, fill


def _texel_density(prep, uv_list, tex):
    """每个零件：贴图上 1 个像素是多大（身高 = 1 的单位里多少毫米），越小越清楚"""
    out = {}
    for q, uv in zip(prep, uv_list):
        a3 = float(np.sum(q['areas']))
        u = uv
        a2 = float(0.5 * np.sum(np.abs((u[:, 1, 0] - u[:, 0, 0]) * (u[:, 2, 1] - u[:, 0, 1]) -
                                       (u[:, 2, 0] - u[:, 0, 0]) * (u[:, 1, 1] - u[:, 0, 1])))) * tex * tex
        out[q['part'].name] = round(1000 * math.sqrt(a3 / max(a2, 1e-9)), 3)
    return out


def _ink(p, uv, tex):
    """这个零件的描边颜色：贴图上这一块的中间色，压深、留住颜色"""
    c = getattr(p, 'ink', None)
    if c is not None: return np.asarray(c, F32)                                   # (3,) 整块一种，或者 (n,3) 一个点一种
    H, W = tex.shape[:2]; m = uv.mean(1); q = tex[np.clip((m[:, 1] * H).astype(int), 0, H - 1), np.clip((m[:, 0] * W).astype(int), 0, W - 1)]; q = q[q.mean(-1) >= np.median(q.mean(-1)) * .85]; r, g, b = (float(v) for v in np.median(q, 0)); h, s, v = colorsys.rgb_to_hsv(r, g, b)
    if s < .14: h, s = .055, .30 + s                                              # 白的、灰的：线还是暖的深棕
    else: s = min(1, .50 + s * .42); h = .045 + (h - .045) * .35 if h < .20 else h            # 米色、皮肤、棕色的线都偏暖，不发绿
    return np.asarray(colorsys.hsv_to_rgb(h, s, .13 + .17 * v * v), F32)


def export_person(person, out_dir='art/people4', slots=None, save_tex=True):
    t0 = time.perf_counter()
    body = person.body
    tex = int(person.tex)
    use_slots = person.opt.get('slots', True) if slots is None else slots
    prep = _prep(person.parts)
    if not prep:
        raise ValueError(f'{person.id}：没有零件')

    # 1. UV + 烤贴图（用建模时的坐标；不传主黏土，免得贴花四周被压暗）
    if use_slots:
        uv_list, fill = _pack_slots(prep, tex)
    else:
        uv_list, f = _pack_all_uvs(prep, tex)
        fill = {'all': round(float(f), 3)}
    head_skin = next((q['part'].skin for q in prep if q['part'].skin is not None), None)
    post = None
    if person.opt.get('px'):                                                  # 一件压一件的地方：描边、落影（kit/contact.py）
        from .contact import layers
        px = float(person.opt['px']); D = _texel_density(prep, uv_list, tex); big = sorted((-float(np.sum(q['areas'])), q['part'].name) for q in prep if q['part'].name != 'face')[:6]
        post = layers(px, px * 1000 / float(np.median([D[n] for _, n in big])), skin=person.opt.get('skin'), **person.opt.get('contact', {}))
    tex_rgb = _bake_texture(prep, uv_list, tex, None, head_skin, post=post)

    # 2. 每个角：位置、法线、UV、颜色、权重 → 去重成顶点
    P, N, UV, C, W, I = [], [], [], [], [], []
    inks = []
    vbase = 0
    tri_by_slot = {}
    for q, uv in zip(prep, uv_list):
        p, v, tris, cn = q['part'], q['v'], q['tris'], q['cn']
        mode = getattr(p, 'wmode', None)
        if mode is None:
            raise ValueError(f'{person.id}：零件 {p.name} 没说跟哪根骨头走（Person.add 的 mode）')
        wv = body.weights(v, mode)
        m = len(tris)
        idx = tris.reshape(-1)
        P.append(v[idx]); N.append(cn.reshape(-1, 3)); UV.append(uv.reshape(-1, 2))
        lv = p.line
        lc = np.full(m * 3, float(np.clip(lv, 0, 1)), F32) if np.ndim(lv) == 0 else np.clip(np.asarray(lv, F32)[idx], 0, 1)
        k_ = _ink(p, uv, tex_rgb); inks.append(k_[idx] if k_.ndim == 2 else np.repeat(k_[None], m * 3, 0)); C.append(lc); W.append(wv[idx]); I.append(idx + vbase)
        vbase += len(v)
        s = slot_of(p); tri_by_slot[s] = tri_by_slot.get(s, 0) + m
    P = np.concatenate(P); N = np.concatenate(N); UV = np.concatenate(UV); C = np.concatenate(C)
    W = np.concatenate(W); I = np.concatenate(I); K_ = np.concatenate(inks)
    key = np.concatenate([I[:, None].astype(np.float64), np.round(UV * 8192), np.round(N * 512), np.round(C[:, None] * 64), np.round(K_ * 255)], 1)
    _, first, inv = np.unique(key, axis=0, return_index=True, return_inverse=True)
    inv = inv.reshape(-1)
    P, N, UV, C, W, K_ = P[first], N[first], UV[first], C[first], W[first], K_[first]
    N = N / np.maximum(np.linalg.norm(N, axis=1, keepdims=True), 1e-9)
    F = inv.reshape(-1, 3)
    if len(P) > 65535:
        raise ValueError(f'{person.id}：顶点太多（{len(P)}）')

    # 3. 摆好：脚底 0、头顶（连帽子）1；换成 glTF 的坐标（Y 朝上、脸朝 +Z）
    grounded = np.concatenate([np.asarray(q['part'].v)[:, 2] for q in prep if not q['part'].loose])
    z0 = float(grounded.min())
    top = 1.0 if person.opt.get('keepTop') else float(P[:, 2].max())      # keepTop：换装的身子没有头，大小照有头的时候算
    s = 1.0 / (top - z0)
    gl = lambda a: np.stack([a[..., 0], a[..., 2], -a[..., 1]], -1)
    Pg = gl((P - [0, 0, z0]) * s)
    Ng = gl(N)
    J = {b: gl((np.asarray(body.J[b], float) - [0, 0, z0]) * s) for b in BONES}

    # 4. 权重：每点 4 根、0..255
    k = np.argsort(-W, 1)[:, :4]
    w = np.take_along_axis(W, k, 1)
    w[w < .01] = 0
    w /= np.maximum(w.sum(1, keepdims=True), 1e-9)
    wb = np.round(w * 255).astype(int)
    wb[:, 0] += 255 - wb.sum(1)
    k[wb == 0] = 0
    col = np.ones((len(P), 4), np.uint8) * 255
    col[:, [0, 2, 3]] = np.clip(np.round(K_ * 255), 1, 254).astype(np.uint8)
    col[:, 1] = np.clip(np.round(C * 255), 0, 255).astype(np.uint8)

    os.makedirs(out_dir, exist_ok=True)
    png = write_png(os.path.join(out_dir, person.id + '_tex.png') if save_tex else None, tex_rgb)
    path = os.path.join(out_dir, person.id + '.glb')
    _write_glb(path, Pg, Ng, UV, F, k, wb, col, J, png, extras={'gait': float(person.opt.get('gait', 1.0))})

    hw = float(np.ptp(Pg[:, 0])); hd = float(np.ptp(Pg[:, 2]))
    st = {
        'id': person.id, 'body': body.kind, 'tris': int(len(F)), 'verts': int(len(P)), 'tex': tex,
        'bytes': os.path.getsize(path), 'slots': bool(use_slots), 'fill': fill, 'tri_by_slot': tri_by_slot,
        'texel_mm': _texel_density(prep, uv_list, tex), 'scale': round(s, 5), 'width': round(hw, 4), 'depth': round(hd, 4),
        'joints': {b: [round(float(x), 4) for x in J[b]] for b in BONES},
        'parts': [{'name': q['part'].name, 'mode': q['part'].wmode, 'slot': slot_of(q['part']), 'tris': int(len(q['tris']))} for q in prep],
        'seconds': round(time.perf_counter() - t0, 1),
    }
    with open(os.path.join(out_dir, person.id + '.json'), 'w', encoding='utf-8') as fh:
        json.dump(st, fh, ensure_ascii=False, indent=1)
    return st


def _write_glb(path, v, n, uv, f, joints, weights, col, J, png, extras=None):
    buf = bytearray()
    views, acc = [], []

    def put(a, ct, ty, tgt=None, mm=False, norm=False):
        b = np.ascontiguousarray(a).tobytes()
        buf.extend(b'\0' * (-len(buf) % 4))
        vw = {'buffer': 0, 'byteOffset': len(buf), 'byteLength': len(b)}
        if tgt: vw['target'] = tgt
        views.append(vw); buf.extend(b)
        c = {'bufferView': len(views) - 1, 'componentType': ct, 'count': len(a), 'type': ty}
        if mm: c.update({'min': a.min(0).tolist(), 'max': a.max(0).tolist()})
        if norm: c['normalized'] = True
        acc.append(c)
        return len(acc) - 1

    at = {'POSITION': put(v.astype('<f4'), 5126, 'VEC3', 34962, True),
          'NORMAL': put(n.astype('<f4'), 5126, 'VEC3', 34962),
          'TEXCOORD_0': put(np.stack([uv[:, 0], 1 - uv[:, 1]], 1).astype('<f4'), 5126, 'VEC2', 34962),
          'JOINTS_0': put(joints.astype('u1'), 5121, 'VEC4', 34962),
          'WEIGHTS_0': put(weights.astype('u1'), 5121, 'VEC4', 34962, norm=True),
          'COLOR_0': put(col.astype('u1'), 5121, 'VEC4', 34962, norm=True)}
    ix = put(f.astype('<u2').ravel(), 5123, 'SCALAR', 34963)
    ib = np.tile(np.eye(4, dtype='<f4'), (len(BONES), 1, 1))
    for q, b in enumerate(BONES):
        ib[q, 3, :3] = -J[b]
    ibm = put(ib.reshape(-1, 16), 5126, 'MAT4')
    buf.extend(b'\0' * (-len(buf) % 4))
    views.append({'buffer': 0, 'byteOffset': len(buf), 'byteLength': len(png)}); buf.extend(png)
    nodes = [{'name': b, 'translation': (J[b] - (J[BONES[PARENT[q]]] if PARENT[q] >= 0 else 0)).tolist()} for q, b in enumerate(BONES)]
    for q, p in enumerate(PARENT):
        if p >= 0: nodes[p].setdefault('children', []).append(q)
    nodes.append({'name': 'body', 'mesh': 0, 'skin': 0})
    g = {'asset': {'version': '2.0', 'generator': 'echo-island people4 (Blender kit)'}, 'scene': 0,
         'scenes': [{'nodes': [0, len(nodes) - 1], **({'extras': extras} if extras else {})}], 'nodes': nodes,
         'skins': [{'joints': list(range(len(BONES))), 'inverseBindMatrices': ibm, 'skeleton': 0}],
         'meshes': [{'primitives': [{'attributes': at, 'indices': ix, 'material': 0}]}],
         'materials': [{'name': 'body', 'pbrMetallicRoughness': {'baseColorTexture': {'index': 0}, 'metallicFactor': 0, 'roughnessFactor': 1}}],
         'textures': [{'source': 0, 'sampler': 0}],
         'samplers': [{'magFilter': 9729, 'minFilter': 9987, 'wrapS': 33071, 'wrapT': 33071}],
         'images': [{'bufferView': len(views) - 1, 'mimeType': 'image/png'}],
         'bufferViews': views, 'accessors': acc, 'buffers': [{'byteLength': 0}]}
    buf.extend(b'\0' * (-len(buf) % 4))
    g['buffers'][0]['byteLength'] = len(buf)
    js = json.dumps(g, separators=(',', ':')).encode()
    js += b' ' * (-len(js) % 4)
    with open(path, 'wb') as fh:
        fh.write(struct.pack('<III', 0x46546C67, 2, 28 + len(js) + len(buf)))
        fh.write(struct.pack('<II', len(js), 0x4E4F534A)); fh.write(js)
        fh.write(struct.pack('<II', len(buf), 0x004E4942)); fh.write(bytes(buf))
