// 怪兽模型拍照对比与自动体检工具（需配套 tools/mon3d/look.html）
// 用法：
//   node tools/mon3d/look.js <id…> [--dir art/mon4] [--out <目录>] [--old-dir <目录>] [--art-dir <目录>] [--strict] [--json]
//   node tools/mon3d/look.js --art <id…> [--art-dir <目录>] [--out <目录>]          原画加 0..1 比例网格（脚底 0 到头顶 1，x 从中线算）
//   node tools/mon3d/look.js <id…> --turn [--dir art/mon4] [--out <目录>]           12 角度转盘（每 30° 一张）
//   node tools/mon3d/look.js <id…> --show [--out <目录>]                           给人看的对比图（原画 + 四面 + 动作，一张 JPG）
//   node tools/mon3d/look.js <id…> --shots "动作@进度@转角@俯角@放大@对着多高, …"     自选镜头（看脸：idle@0@30@5@2.4@0.75）
//   node tools/mon3d/look.js <id…> --strip <动作名> [--frames 8] [--yaw -45]        动作胶片条
// 退出码：0 全部检查通过；1 有任意检查失败（加 --strict 时告警也算失败）；2 参数错误
'use strict';
const http = require('http');
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const { chromium } = require(path.join(__dirname, '..', '..', 'node_modules', 'playwright'));

const ROOT = path.resolve(__dirname, '..', '..');
// 主仓库 art/ 只读兜底（在 worktree 里干活时，原画母版通常在主仓库的 art/ 下）
const MAIN_ART = 'C:/Claude/echo-island/art';

// ---------- 命令行参数 ----------
function parseArgs(argv) {
  const opt = {
    ids: [], dir: null, out: null, oldDir: null, artDir: null,
    artOnly: false, turn: false, strip: null, frames: 8, yaw: null,
    show: false, shots: null, act: null,
    strict: false, json: false, noCheck: false, quiet: false,
  };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--dir' && i + 1 < argv.length) opt.dir = argv[++i];
    else if (a === '--out' && i + 1 < argv.length) opt.out = argv[++i];
    else if (a === '--old-dir' && i + 1 < argv.length) opt.oldDir = argv[++i];
    else if (a === '--art-dir' && i + 1 < argv.length) opt.artDir = argv[++i];
    else if (a === '--art') opt.artOnly = true;
    else if (a === '--turn') opt.turn = true;
    else if (a === '--show') opt.show = true;
    else if (a === '--act' && i + 1 < argv.length) opt.act = argv[++i];   // --show 里的三个动作格：动作@进度@转角, …
    else if (a === '--shots' && i + 1 < argv.length) opt.shots = argv[++i];
    else if (a === '--strip' && i + 1 < argv.length) opt.strip = argv[++i];
    else if (a === '--frames' && i + 1 < argv.length) opt.frames = +argv[++i] || 8;
    else if (a === '--yaw' && i + 1 < argv.length) opt.yaw = +argv[++i];
    else if (a === '--strict') opt.strict = true;
    else if (a === '--json') opt.json = true;
    else if (a === '--no-check') opt.noCheck = true;
    else if (a === '--quiet') opt.quiet = true;
    else if (a === '-h' || a === '--help') { opt.help = true; }
    else if (a.startsWith('-')) { console.error('不认识的参数：' + a); process.exit(2); }
    else opt.ids.push(a);
  }
  return opt;
}

const absPath = p => (path.isAbsolute(p) ? p : path.join(ROOT, p));

// 读入 dex.js（查中文名、是否神兽、体型类别）与旧骨骼配置（查旧模型是否会飞）
function loadDex() {
  try {
    const src = fs.readFileSync(path.join(ROOT, 'dex.js'), 'utf8');
    const ctx = { window: {} };
    vm.runInNewContext(src, ctx);
    return ctx.window.DEX || { byId: {} };
  } catch (e) {
    return { byId: {} };
  }
}
function loadOldFlySet() {
  const fly = new Set();
  try {
    const rigs = JSON.parse(fs.readFileSync(path.join(ROOT, 'tools', 'mon3d', 'rigs.json'), 'utf8'));
    for (const [id, v] of Object.entries(rigs)) if (v && v.fly) fly.add(id);
  } catch (e) { /* 忽略 */ }
  const rdir = path.join(ROOT, 'tools', 'mon3d', 'rigs');
  if (fs.existsSync(rdir)) {
    for (const f of fs.readdirSync(rdir)) {
      if (!f.endsWith('.json')) continue;
      try {
        const v = JSON.parse(fs.readFileSync(path.join(rdir, f), 'utf8'));
        if (v && v.fly) fly.add(f.slice(0, -5));
      } catch (e) { /* 忽略 */ }
    }
  }
  return fly;
}

// 找一只怪兽的原画路径（优先 cut2 512px PNG，其次 cut，再退到 assets/mon2d 256px WebP）
function findArt(id, customArtDir) {
  const candIds = id.startsWith('test_') ? [id, id.slice(5)] : [id];
  const dirs = [];
  if (customArtDir) dirs.push([absPath(customArtDir), ['.png', '.webp', '.jpg']]);
  dirs.push(
    [path.join(ROOT, 'art', 'gemini', 'cut2'), ['.png']],
    [path.join(MAIN_ART, 'gemini', 'cut2'), ['.png']],
    [path.join(ROOT, 'art', 'gemini', 'cut'), ['.png']],
    [path.join(MAIN_ART, 'gemini', 'cut'), ['.png']],
    [path.join(ROOT, 'assets', 'mon2d'), ['.webp']]
  );
  for (const cid of candIds) {
    for (const [d, exts] of dirs) {
      for (const ext of exts) {
        const p = path.join(d, cid + ext);
        if (fs.existsSync(p)) return p;
      }
    }
  }
  return null;
}

// 找旧版对照模型（优先 assets/mon3d，其次 art/mon3d 与主仓库 art/mon3d）
function findOldGlb(id, customOldDir, newGlbPath) {
  const candIds = id.startsWith('test_') ? [id, id.slice(5)] : [id];
  const dirs = [];
  if (customOldDir) dirs.push(absPath(customOldDir));
  dirs.push(
    path.join(ROOT, 'assets', 'mon3d'),
    path.join(ROOT, 'art', 'mon3d'),
    path.join(MAIN_ART, 'mon3d')
  );
  const resolvedNew = newGlbPath ? path.resolve(newGlbPath) : '';
  for (const cid of candIds) {
    for (const d of dirs) {
      const p = path.join(d, cid + '.glb');
      if (fs.existsSync(p) && path.resolve(p) !== resolvedNew) return p;
    }
  }
  return null;
}

// ---------- 解析 GLB 头、JSON 与内嵌贴图宽高（PNG / WebP / JPEG） ----------
function imageDims(buf) {
  if (!buf || buf.length < 16) return null;
  // PNG
  if (buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4E && buf[3] === 0x47 && buf.length >= 24) {
    return { w: buf.readUInt32BE(16), h: buf.readUInt32BE(20), fmt: 'png' };
  }
  // WebP (RIFF....WEBP)
  if (buf.toString('ascii', 0, 4) === 'RIFF' && buf.toString('ascii', 8, 12) === 'WEBP' && buf.length >= 30) {
    const chunk = buf.toString('ascii', 12, 16);
    if (chunk === 'VP8X') {
      const w = 1 + (buf[24] | (buf[25] << 8) | (buf[26] << 16));
      const h = 1 + (buf[27] | (buf[28] << 8) | (buf[29] << 16));
      return { w, h, fmt: 'webp' };
    }
    if (chunk === 'VP8L') {
      const b0 = buf[21], b1 = buf[22], b2 = buf[23], b3 = buf[24];
      const w = 1 + (((b1 & 0x3F) << 8) | b0);
      const h = 1 + (((b3 & 0x0F) << 10) | (b2 << 2) | ((b1 & 0xC0) >> 6));
      return { w, h, fmt: 'webp' };
    }
    if (chunk === 'VP8 ') {
      const w = buf.readUInt16LE(26) & 0x3FFF;
      const h = buf.readUInt16LE(28) & 0x3FFF;
      return { w, h, fmt: 'webp' };
    }
  }
  // JPEG
  if (buf[0] === 0xFF && buf[1] === 0xD8) {
    let off = 2;
    while (off + 9 < buf.length) {
      if (buf[off] !== 0xFF) break;
      const m = buf[off + 1];
      if (m === 0xC0 || m === 0xC1 || m === 0xC2) {
        return { h: buf.readUInt16BE(off + 5), w: buf.readUInt16BE(off + 7), fmt: 'jpeg' };
      }
      const len = buf.readUInt16BE(off + 2);
      if (len < 2) break;
      off += 2 + len;
    }
  }
  return null;
}

function parseGlbInfo(filePath) {
  const buf = fs.readFileSync(filePath);
  if (buf.length < 20 || buf.readUInt32LE(0) !== 0x46546C67) {
    throw new Error('不是合法的 GLB 文件：' + filePath);
  }
  const jLen = buf.readUInt32LE(12);
  const g = JSON.parse(buf.slice(20, 20 + jLen).toString('utf8'));
  let bin = null;
  const binOff = 20 + jLen;
  if (binOff + 8 <= buf.length && buf.readUInt32LE(binOff + 4) === 0x004E4942) {
    const bLen = buf.readUInt32LE(binOff);
    bin = buf.slice(binOff + 8, binOff + 8 + bLen);
  }
  const meshes = g.meshes || [];
  const prim = meshes[0] && meshes[0].primitives && meshes[0].primitives[0];
  const attrs = prim ? Object.keys(prim.attributes || {}) : [];
  const hasColor = attrs.includes('COLOR_0');
  const exts = g.extensionsUsed || [];
  const compressed = exts.includes('EXT_meshopt_compression');
  const skin = (g.skins || [])[0];
  const boneNames = skin ? (skin.joints || []).map(j => (g.nodes[j] && g.nodes[j].name) || ('bone_' + j)) : [];

  const images = [];
  for (const im of g.images || []) {
    if (im.bufferView != null && bin && g.bufferViews && g.bufferViews[im.bufferView]) {
      const bv = g.bufferViews[im.bufferView];
      const off = bv.byteOffset || 0;
      const slice = bin.slice(off, off + bv.byteLength);
      const d = imageDims(slice) || { w: 0, h: 0, fmt: im.mimeType || '?' };
      images.push(Object.assign({ bytes: bv.byteLength, mime: im.mimeType || '' }, d));
    }
  }
  return {
    fileBytes: buf.length,
    meshes: meshes.length,
    materials: (g.materials || []).length,
    images,
    attrs,
    hasColor,
    compressed,
    boneNames,
    clipNames: (g.animations || []).map(a => a.name),
  };
}

// ---------- 16 项自动体检规则（与 MONSTERS.md §3 及任务书第 2 条逐条对应） ----------
const CLIP_BOUNDS = {
  idle: [1.0, 3.5],
  walk: [0.30, 1.25],
  run: [0.20, 0.90],
  attack: [0.50, 1.50],
  cast: [0.50, 1.50],
  hit: [0.25, 0.95],
  faint: [0.60, 1.80],
  happy: [0.40, 1.40],
};
// 传说级怪兽：只有名单里的 id 按自己这一行的上限查，别的怪兽一个数都不放宽（dex.js 里标了神兽的也照旧）。
// tris 三角形、bones 骨头、kb 发布后的文件、idle 待机最长几秒、names 准许的特殊骨名。加一只就加一行。
const LEGENDS = {
  firstword: { tris: 11000, bones: 48, kb: 180, idle: 4, names: ['halo'] },   // 万语龙（星空龙）：背后的八段环单独一根骨
};
const BONE_RE = /^(root|body|head|spine\d*|neck|jaw|tail\d+|(leg|arm|ear|wing|fin|lid|toe|hand|prop)\.[A-Za-z0-9_]+|ear|horn\d*|crest\d*)$/;

function evaluateChecks(id, glb, res, meta, dexEntry, oldFlySet, isPublishedPath) {
  const checks = [];
  const add = (key, label, status, msg) => checks.push({ key, label, status, msg });
  const own = LEGENDS[id] || null;
  const legend = !!own || !!(dexEntry && dexEntry.legend);
  const lim = own || { tris: legend ? 11000 : 8000, bones: 40, kb: legend ? 180 : 110, idle: CLIP_BOUNDS.idle[1], names: [] };
  const g = res.geom;
  const gait = (meta && meta.gait) || '';
  const isFlyer = ['fly', 'float', 'swim'].includes(gait) ||
    oldFlySet.has(id) ||
    (dexEntry && (dexEntry.b === 'fish' || dexEntry.b === 'ghost'));

  // 1. 游离零件（未标 loose 且与其他部分无接触）
  if (g.looseUnmarked.length === 0) {
    const mk = g.looseMarked.length ? '（已标 loose ' + g.looseMarked.length + ' 块）' : '';
    add('loose_pieces', '游离零件', 'pass', '无未标明游离块（共 ' + g.components + ' 连通壳）' + mk);
  } else {
    const first = g.looseUnmarked[0];
    add('loose_pieces', '游离零件', 'fail', '发现 ' + g.looseUnmarked.length + ' 块未标 loose 的悬空块（如 ' + first.verts + ' 顶点，间距 ' + first.gap + '，中心 ' + first.center.join(',') + '）');
  }

  // 2. 待机脚接地
  const iy = g.idleFeet.minY;
  if (isFlyer) {
    if (iy < -0.025) add('feet_idle', '待机脚接地', 'fail', '飘浮/游泳怪兽穿地：最低 y=' + iy);
    else add('feet_idle', '待机脚接地', 'pass', '飘浮/游泳怪兽离地 y=' + iy + '（允许悬空）');
  } else {
    if (iy < -0.035) add('feet_idle', '待机脚接地', 'fail', '待机脚陷入地下：最低 y=' + iy);
    else if (iy > 0.055) add('feet_idle', '待机脚接地', 'fail', '待机脚悬空离地：最低 y=' + iy);
    else add('feet_idle', '待机脚接地', 'pass', '待机最低 y=' + iy + '（落地稳）');
  }

  // 3. 倒下不穿地
  const fy = g.faintGround.minY;
  if (!g.clips.faint) {
    add('faint_ground', '倒下不穿地', 'fail', '缺少 faint 动作，无法检查');
  } else if (fy < -0.035) {
    add('faint_ground', '倒下不穿地', 'fail', '倒下穿地：最低 y=' + fy + '（t=' + Math.round(g.faintGround.worstFrac * 100) + '%）');
  } else if (fy < -0.015) {
    add('faint_ground', '倒下不穿地', 'warn', '倒下略微擦地：最低 y=' + fy);
  } else {
    add('faint_ground', '倒下不穿地', 'pass', '倒下最低 y=' + fy + '（未穿地）');
  }

  // 4. 两只眼睛等大等高（来自 export.py 的 json）
  if (!meta) {
    add('eyes', '两眼等大等高', 'skip', '无 export.py 的 json，跳过眼睛尺寸核对');
  } else {
    const eyes = meta.eyes || [];
    if (eyes.length === 2) {
      const e0 = eyes[0], e1 = eyes[1];
      const dz = Math.abs(e0.center[2] - e1.center[2]);
      const s0 = Math.max(...e0.size), s1 = Math.max(...e1.size);
      const sd = Math.max(s0, s1) > 1e-4 ? Math.abs(s0 - s1) / Math.max(s0, s1) : 0;
      const sx = Math.abs(e0.center[0] + e1.center[0]);
      if (dz > 0.015 || sd > 0.08) {
        add('eyes', '两眼等大等高', 'fail', '高度差 ' + dz.toFixed(4) + '（限 0.015），大小差 ' + (sd * 100).toFixed(1) + '%（限 8%）');
      } else if (sx > 0.03) {
        add('eyes', '两眼等大等高', 'warn', '等大等高，但左右偏移不对称 Δx=' + sx.toFixed(3));
      } else {
        add('eyes', '两眼等大等高', 'pass', '高差 ' + dz.toFixed(4) + '，大小差 ' + (sd * 100).toFixed(1) + '%');
      }
    } else if (eyes.length === 1) {
      add('eyes', '两眼等大等高', 'pass', '单眼模型（1 个 eye 零件）');
    } else if (eyes.length > 2) {
      add('eyes', '两眼等大等高', 'warn', 'json 中有 ' + eyes.length + ' 个 eye 零件，请人工复核');
    } else {
      add('eyes', '两眼等大等高', 'warn', 'json 中未找到 eye 零件');
    }
  }

  // 5. 背面没有脸（背面与侧面的深色高反差像素对比）
  const bf = res.backFace;
  const backR = bf.back.ratio, sideR = bf.side.ratio, frontR = bf.front.ratio, backSym = bf.back.symScore;
  const backVsSide = sideR > 0.0005 ? backR / sideR : (backR > 0 ? 99 : 0);
  // 判定：背面实心深色高反差斑块明显多于侧面（或背面本身出现大面积实心黑斑/对称眼斑）
  if ((backR > 0.018 && backR > sideR * 1.4) || (backSym > 0.012 && backR > sideR * 1.25) || backR > 0.045) {
    add('no_back_face', '背面无脸', 'fail', '背面疑有五官/深色黑斑：背 ' + (backR * 100).toFixed(2) + '%（对称 ' + (backSym * 100).toFixed(2) + '%）vs 侧 ' + (sideR * 100).toFixed(2) + '%');
  } else {
    add('no_back_face', '背面无脸', 'pass', '背 ' + (backR * 100).toFixed(2) + '% vs 侧 ' + (sideR * 100).toFixed(2) + '%（正 ' + (frontR * 100).toFixed(2) + '%，比值 ' + (backVsSide > 20 ? '>20' : backVsSide.toFixed(1)) + '）');
  }

  // 6. 三角形数量（简单 ≤5000，复杂 ≤8000，神兽 ≤11000，传说名单按自己那一行）
  const triLim = lim.tris;
  if (g.tris > triLim) {
    add('tris', '三角形数', 'fail', g.tris + ' > 上限 ' + triLim + (legend ? '（神兽）' : '（普通）'));
  } else {
    const tier = legend ? '神兽≤11k' : (g.tris <= 5000 ? '简单≤5k' : '复杂≤8k');
    add('tris', '三角形数', 'pass', g.tris + ' 三角形（' + tier + '）');
  }

  // 7. 骨骼数量与命名（≤ 40，传说名单按自己那一行）
  const badBones = glb.boneNames.filter(n => !BONE_RE.test(n) && !lim.names.includes(n));
  if (g.bones === 0 || g.bones > lim.bones) {
    add('bones', '骨骼数', 'fail', g.bones + ' 根（要求 1..' + lim.bones + ' 根）');
  } else if (badBones.length && glb.hasColor) {
    add('bones', '骨骼数', 'warn', g.bones + ' 根，非标准骨名：' + badBones.slice(0, 4).join(','));
  } else {
    add('bones', '骨骼数', 'pass', g.bones + ' 根（≤ ' + lim.bones + '）');
  }

  // 8. 文件大小（发布版 ≤ 110 KB，神兽 ≤ 180 KB）
  const kb = +(glb.fileBytes / 1024).toFixed(1);
  const kbLim = lim.kb;
  if (glb.compressed || isPublishedPath) {
    if (kb > kbLim) add('file_size', '文件大小', 'fail', kb + ' KB > 发布上限 ' + kbLim + ' KB');
    else add('file_size', '文件大小', 'pass', kb + ' KB（发布版 ≤ ' + kbLim + ' KB）');
  } else {
    if (kb > 2048) add('file_size', '文件大小', 'warn', kb + ' KB（母版偏大；发布压缩目标 ≤ ' + kbLim + ' KB）');
    else add('file_size', '文件大小', 'pass', kb + ' KB（母版未压；发布上限 ' + kbLim + ' KB）');
  }

  // 9. 贴图大小与单网格/单材质/单贴图合同
  const im0 = glb.images[0];
  if (!im0) {
    add('tex_size', '贴图与结构', 'fail', 'GLB 中没有内嵌贴图');
  } else if (im0.w > 1024 || im0.h > 1024) {
    add('tex_size', '贴图与结构', 'fail', '贴图 ' + im0.w + '×' + im0.h + ' 超过 1024 上限');
  } else if (glb.meshes !== 1 || glb.materials !== 1 || glb.images.length !== 1) {
    add('tex_size', '贴图与结构', 'warn', im0.w + '×' + im0.h + ' ' + im0.fmt + '，但网格/材质/贴图数为 ' + glb.meshes + '/' + glb.materials + '/' + glb.images.length + '（规范要求 1/1/1）');
  } else {
    add('tex_size', '贴图与结构', 'pass', im0.w + '×' + im0.h + ' ' + im0.fmt + '（1 网格 / 1 材质 / 1 贴图）');
  }

  // 10. 动作齐全与时长
  const coreClips = ['idle', 'walk', 'attack', 'hit', 'faint'];
  const extraClips = ['run', 'cast', 'happy'];
  const missCore = coreClips.filter(c => g.clips[c] == null);
  const missExtra = extraClips.filter(c => g.clips[c] == null);
  const badDur = [];
  for (const [k, d] of Object.entries(g.clips)) {
    const b = k === 'idle' ? [CLIP_BOUNDS.idle[0], lim.idle] : CLIP_BOUNDS[k];
    if (b && (d < b[0] || d > b[1])) badDur.push(k + '=' + d + 's(限' + b[0] + '-' + b[1] + ')');
  }
  if (missCore.length || badDur.length || (glb.hasColor && missExtra.length)) {
    const parts = [];
    if (missCore.length) parts.push('缺核心:' + missCore.join(','));
    if (glb.hasColor && missExtra.length) parts.push('缺扩展:' + missExtra.join(','));
    if (badDur.length) parts.push('时长越界:' + badDur.join(','));
    add('clips', '动作与时长', 'fail', parts.join('；'));
  } else if (missExtra.length) {
    add('clips', '动作与时长', 'warn', '核心 5 动作齐全（老模型缺 ' + missExtra.join(',') + '）');
  } else {
    add('clips', '动作与时长', 'pass', '全部 ' + Object.keys(g.clips).length + ' 个动作齐全且时长正常');
  }

  // 11. 循环动作首尾闭合
  const loopEntries = Object.entries(g.loops);
  const badLoops = loopEntries.filter(([, d]) => d > 0.025);
  const warnLoops = loopEntries.filter(([, d]) => d > 0.01 && d <= 0.025);
  if (!loopEntries.length) {
    add('loops', '循环闭合', 'fail', '未检测到循环动作');
  } else if (badLoops.length) {
    add('loops', '循环闭合', 'fail', '首尾未闭合：' + badLoops.map(([k, d]) => k + ' Δ=' + d).join(', '));
  } else if (warnLoops.length) {
    add('loops', '循环闭合', 'warn', '首尾略有跳动：' + warnLoops.map(([k, d]) => k + ' Δ=' + d).join(', '));
  } else {
    add('loops', '循环闭合', 'pass', loopEntries.map(([k, d]) => k + '=' + d).join(' '));
  }

  // 12. 蒙皮权重
  const w = g.weights;
  if (w.unweighted || w.unnorm || w.badJoint || w.nanW) {
    add('weights', '蒙皮权重', 'fail', '无权:' + w.unweighted + ' 未归一:' + w.unnorm + ' 越界骨:' + w.badJoint + ' NaN:' + w.nanW);
  } else {
    add('weights', '蒙皮权重', 'pass', '全部 ' + g.verts + ' 顶点权重归一且骨索引合法');
  }

  // 13. 法线朝外
  const nr = g.normals;
  if (nr.insideOutComps.length || nr.flippedRatio > 0.03) {
    add('normals', '法线朝外', 'fail', '翻面三角 ' + nr.flippedTris + '/' + nr.validTris + ' (' + (nr.flippedRatio * 100).toFixed(1) + '%)，负体积闭合块 ' + nr.insideOutComps.length);
  } else if (nr.flippedRatio > 0.005) {
    add('normals', '法线朝外', 'warn', '少量法线夹角反向：' + nr.flippedTris + '/' + nr.validTris + ' (' + (nr.flippedRatio * 100).toFixed(2) + '%)');
  } else {
    add('normals', '法线朝外', 'pass', '翻面率 ' + (nr.flippedRatio * 100).toFixed(2) + '%，闭合块体积均朝外');
  }

  // 14. 破洞（外部可见背面）
  const hl = res.holes;
  if (hl.worstRatio > 0.005 && hl.worstPx > 12) {
    add('holes', '无破洞/背面', 'fail', '视角 ' + hl.worstAng + ' 可见背面 ' + hl.worstPx + 'px (' + (hl.worstRatio * 100).toFixed(2) + '%)');
  } else if (hl.worstPx > 4) {
    add('holes', '无破洞/背面', 'warn', '视角 ' + hl.worstAng + ' 零星背面 ' + hl.worstPx + 'px (' + (hl.worstRatio * 100).toFixed(2) + '%)');
  } else {
    add('holes', '无破洞/背面', 'pass', '9 视角均无破洞（最差 ' + hl.worstPx + 'px）');
  }

  // 15. 身高约 1、脚底约 0
  const h = g.restBBox.size[1], minY = g.restBBox.min[1];
  if (h < 0.60 || h > 1.75 || Math.abs(minY) > 0.06) {
    add('height', '身高与归零', 'fail', '高 ' + h.toFixed(3) + '（限 0.60..1.75），静息脚底 y=' + minY.toFixed(3));
  } else if (h < 0.72 || h > 1.55 || Math.abs(minY) > 0.025) {
    add('height', '身高与归零', 'warn', '高 ' + h.toFixed(3) + '，脚底 y=' + minY.toFixed(3));
  } else {
    add('height', '身高与归零', 'pass', '高 ' + h.toFixed(3) + '，脚底 y=' + minY.toFixed(3));
  }

  // 16. 朝向 +Z（Blender -Y）
  const eyes = (meta && meta.eyes) || [];
  if (eyes.length) {
    const avgEyeY = eyes.reduce((s, e) => s + e.center[1], 0) / eyes.length; // Blender Y < 0 即 glTF +Z
    const bodyY = (meta.bbox && meta.bbox.min && meta.bbox.max) ? (meta.bbox.min[1] + meta.bbox.max[1]) * 0.5 : 0;
    if (avgEyeY > bodyY + 0.02) {
      add('facing_z', '朝向 +Z', 'fail', '眼睛在模型后半侧（Blender y=' + avgEyeY.toFixed(3) + ' > 中心 ' + bodyY.toFixed(3) + '）');
    } else {
      add('facing_z', '朝向 +Z', 'pass', '眼睛在前方（glTF +Z=' + (-avgEyeY).toFixed(3) + '，攻击前扑 ΔZ=' + g.attackDeltaZ + '）');
    }
  } else {
    // 老模型无 json：结合攻击前扑方向与正背面细节对比
    if (g.attackDeltaZ < -0.05 && backR > frontR * 1.5) {
      add('facing_z', '朝向 +Z', 'fail', '疑似背对 +Z（攻击 ΔZ=' + g.attackDeltaZ + '，背面细节多于正面）');
    } else {
      add('facing_z', '朝向 +Z', 'pass', '攻击前扑 ΔZ=' + g.attackDeltaZ + '，正/背反差 ' + (frontR * 100).toFixed(2) + '%/' + (backR * 100).toFixed(2) + '%');
    }
  }

  return checks;
}

// ---------- 本地静态服务 + Playwright 驱动 ----------
const MIME = {
  html: 'text/html; charset=utf-8', js: 'text/javascript; charset=utf-8',
  json: 'application/json', glb: 'model/gltf-binary',
  png: 'image/png', webp: 'image/webp', jpg: 'image/jpeg',
};

function startServer(fileMap, indexIds) {
  return new Promise(res => {
    const srv = http.createServer((req, resp) => {
      const rel = decodeURIComponent(req.url.split('?')[0]);
      if (rel === '/assets/mon3d/index.json') {
        resp.writeHead(200, { 'Content-Type': MIME.json });
        return resp.end(JSON.stringify(indexIds));
      }
      if (rel === '/assets/mon2d/index.json') {
        resp.writeHead(200, { 'Content-Type': MIME.json });
        return resp.end('[]');
      }
      let target = null;
      if (fileMap.has(rel)) target = fileMap.get(rel);
      else {
        const candidate = path.join(ROOT, rel);
        if (candidate.startsWith(ROOT)) target = candidate;
      }
      if (!target) { resp.writeHead(404); return resp.end(); }
      fs.readFile(target, (err, buf) => {
        if (err) { resp.writeHead(404); return resp.end(); }
        resp.writeHead(200, { 'Content-Type': MIME[path.extname(target).slice(1).toLowerCase()] || 'application/octet-stream', 'Cache-Control': 'no-store' });
        resp.end(buf);
      });
    }).listen(0, '127.0.0.1', () => res({ srv, base: 'http://127.0.0.1:' + srv.address().port }));
  });
}

function saveDataUrl(outPath, dataUrl) {
  fs.mkdirSync(path.dirname(outPath), { recursive: true });
  fs.writeFileSync(outPath, Buffer.from(dataUrl.split(',')[1], 'base64'));
}

async function main() {
  const opt = parseArgs(process.argv.slice(2));
  if (opt.help || !opt.ids.length) {
    console.log([
      '用法：',
      '  node tools/mon3d/look.js <id…> [--dir art/mon4] [--out <目录>] [--old-dir <目录>] [--art-dir <目录>] [--strict] [--json]',
      '  node tools/mon3d/look.js --art <id…> [--art-dir <目录>] [--out <目录>]',
      '  node tools/mon3d/look.js <id…> --turn [--dir art/mon4] [--out <目录>]',
      '  node tools/mon3d/look.js <id…> --strip <clip> [--frames 8] [--yaw -45] [--dir art/mon4] [--out <目录>]',
    ].join('\n'));
    process.exit(opt.help ? 0 : 2);
  }

  const DEX = loadDex();
  const oldFlySet = loadOldFlySet();
  const dirArg = opt.dir ? absPath(opt.dir) : path.join(ROOT, 'art', 'mon4');
  // 默认输出目录绝不写进 assets/，防止污染仓库发布目录
  const defaultOut = (!opt.dir || dirArg.startsWith(path.join(ROOT, 'assets')))
    ? path.join(ROOT, 'art', 'mon4', '_look')
    : path.join(dirArg, '_look');
  const outDir = opt.out ? absPath(opt.out) : defaultOut;
  fs.mkdirSync(outDir, { recursive: true });

  // 准备每只的文件映射
  const tasks = [];
  const fileMap = new Map();
  const indexIds = [];

  for (const raw of opt.ids) {
    const isFile = raw.endsWith('.glb') && fs.existsSync(absPath(raw));
    const id = isFile ? path.basename(raw, '.glb') : raw;
    const glbPath = isFile ? absPath(raw) : path.join(dirArg, id + '.glb');
    const jsonPath = glbPath.replace(/\.glb$/i, '.json');
    const artPath = findArt(id, opt.artDir);
    const oldPath = opt.artOnly ? null : findOldGlb(id, opt.oldDir, glbPath);
    const dexKey = DEX.byId[id] ? id : (id.startsWith('test_') && DEX.byId[id.slice(5)] ? id.slice(5) : null);
    const dexEntry = dexKey ? DEX.byId[dexKey] : null;
    const displayName = dexEntry ? (dexEntry.zh + ' ' + dexEntry.en) : '';

    if (!opt.artOnly && !fs.existsSync(glbPath)) {
      console.error('✗ 找不到模型文件：' + glbPath);
      process.exit(1);
    }
    if (opt.artOnly && !artPath) {
      console.error('✗ 找不到原画文件：' + id);
      process.exit(1);
    }
    if (!opt.artOnly) {
      fileMap.set('/assets/mon3d/' + id + '__new.glb', glbPath);
      indexIds.push(id + '__new');
      if (oldPath) {
        fileMap.set('/assets/mon3d/' + id + '__old.glb', oldPath);
        indexIds.push(id + '__old');
      }
    }
    let artUrl = null;
    if (artPath) {
      artUrl = '/_art/' + id + path.extname(artPath).toLowerCase();
      fileMap.set(artUrl, artPath);
    }
    let meta = null;
    if (!opt.artOnly && fs.existsSync(jsonPath)) {
      try { meta = JSON.parse(fs.readFileSync(jsonPath, 'utf8')); } catch (e) { /* 忽略损坏 json */ }
    }
    tasks.push({ id, glbPath, jsonPath, artPath, artUrl, oldPath, meta, dexEntry, displayName });
  }

  const { srv, base } = await startServer(fileMap, indexIds);
  const browser = await chromium.launch({ args: ['--use-angle=d3d11', '--ignore-gpu-blocklist', '--enable-gpu'] });
  let anyFail = false;
  const allReports = [];

  try {
    const page = await browser.newPage({ viewport: { width: 800, height: 600 } });
    const pageErrs = [];
    page.on('pageerror', e => pageErrs.push(e.message));
    page.on('console', m => { if (m.type() === 'error') pageErrs.push(m.text()); });
    await page.goto(base + '/tools/mon3d/look.html');
    await page.waitForFunction(() => !!window.LOOK);

    for (const tk of tasks) {
      const t0 = Date.now();
      if (opt.artOnly) {
        const r = await page.evaluate(req => LOOK.renderArtGrid(req), { id: tk.id, artUrl: tk.artUrl, displayName: tk.displayName });
        if (r.err) { console.error('✗', tk.id, r.err); anyFail = true; continue; }
        const outP = path.join(outDir, tk.id + '_art.png');
        saveDataUrl(outP, r.dataUrl);
        console.log('✓ ART', tk.id, '→', outP, '(' + ((Date.now() - t0) / 1000).toFixed(2) + 's)');
        continue;
      }
      if (opt.turn) {
        const r = await page.evaluate(req => LOOK.renderTurn(req), { id: tk.id, displayName: tk.displayName });
        if (r.err) { console.error('✗', tk.id, r.err); anyFail = true; continue; }
        const outP = path.join(outDir, tk.id + '_turn.png');
        saveDataUrl(outP, r.dataUrl);
        console.log('✓ TURN', tk.id, '→', outP, '(' + ((Date.now() - t0) / 1000).toFixed(2) + 's)');
        continue;
      }
      if (opt.show || opt.shots) {
        const cut = (t, d) => t.split(',').map(x => { const p = x.trim().split('@'), n = k => p[k] === undefined || p[k] === '' ? undefined : +p[k]; return { clip: p[0], frac: n(1), yaw: n(2) === undefined ? d : n(2), pitch: n(3), zoom: n(4), cy: n(5) }; });
        const ZH = { attack: '出招', happy: '高兴', walk: '走路', run: '跑', cast: '放招', hit: '挨打', faint: '倒下', idle: '待机' };
        const req = opt.shots ? { shots: cut(opt.shots, 0), cols: 4, size: 480 } : {
          clean: true, title: (tk.displayName || tk.id), bg: '#e4ecdc', artUrl: tk.artUrl, cols: 4, size: 395,
          shots: [{ art: true, label: '原画' }, { yaw: opt.yaw == null ? 32 : opt.yaw, pitch: 6, zoom: 1.04, label: '新模型，同一个角度' }, { yaw: 0, zoom: 1.04, label: '正面' }, { yaw: -90, zoom: 1.04, label: '侧面' }, { yaw: 180, zoom: 1.04, label: '背面' }]
            .concat(cut(opt.act || 'attack@.5@40, happy@.45@20, walk@.2@50', 30).map(q => Object.assign(q, { label: ZH[q.clip] || q.clip }))),
        };
        const r = await page.evaluate(q => LOOK.renderShots(q), Object.assign({ id: tk.id }, req));
        if (r.err) { console.error('✗', tk.id, r.err); anyFail = true; continue; }
        const outP = path.join(outDir, tk.id + (opt.shots ? '_shots.png' : '_show.jpg'));
        saveDataUrl(outP, r.dataUrl);
        console.log('✓', tk.id, '→', outP);
        continue;
      }
      if (opt.strip) {
        const r = await page.evaluate(req => LOOK.renderStrip(req), {
          id: tk.id, clip: opt.strip, frames: opt.frames, yaw: opt.yaw, displayName: tk.displayName,
        });
        if (r.err) { console.error('✗', tk.id, r.err); anyFail = true; continue; }
        const outP = path.join(outDir, tk.id + '_strip_' + opt.strip + '.png');
        saveDataUrl(outP, r.dataUrl);
        console.log('✓ STRIP', tk.id, opt.strip, '→', outP, '(' + ((Date.now() - t0) / 1000).toFixed(2) + 's)');
        continue;
      }

      // 主模式：完整检查拼图 + 16 项自动检查
      const glbInfo = parseGlbInfo(tk.glbPath);
      const isPub = path.resolve(tk.glbPath).startsWith(path.join(ROOT, 'assets', 'mon3d'));
      const r = await page.evaluate(req => LOOK.inspect(req), {
        id: tk.id,
        hasOld: !!tk.oldPath,
        artUrl: tk.artUrl,
        meta: tk.meta,
        displayName: tk.displayName,
        legend: !!LEGENDS[tk.id] || !!(tk.dexEntry && tk.dexEntry.legend),
      });
      if (r.err) { console.error('✗', tk.id, r.err); anyFail = true; continue; }

      const checks = evaluateChecks(tk.id, glbInfo, r, tk.meta, tk.dexEntry, oldFlySet, isPub);
      const im0 = glbInfo.images[0] || { w: 0, h: 0 };
      const dataUrl = await page.evaluate(s => LOOK.finalizeSheet(s), {
        checks, texW: im0.w, texH: im0.h, fileBytes: glbInfo.fileBytes,
      });
      const outP = path.join(outDir, tk.id + '.png');
      saveDataUrl(outP, dataUrl);

      const nFail = checks.filter(c => c.status === 'fail').length;
      const nWarn = checks.filter(c => c.status === 'warn').length;
      const sec = ((Date.now() - t0) / 1000).toFixed(2);
      const iouStr = r.match.iou != null ? (' 轮廓 ' + (r.match.iou * 100).toFixed(1) + '% (' + r.match.yaw + '°/' + r.match.pitch + '°)') : '';

      if (!opt.quiet) {
        console.log((nFail ? '✗' : nWarn ? '⚠' : '✓') + ' ' + tk.id + (tk.displayName ? ' (' + tk.displayName + ')' : '') +
          '  ' + r.geom.tris + ' tris  ' + r.geom.bones + ' bones  ' + im0.w + '×' + im0.h + '  ' + Math.round(glbInfo.fileBytes / 1024) + 'KB' +
          iouStr + '  [' + sec + 's] → ' + outP);
        for (const ck of checks) {
          const ic = ck.status === 'fail' ? '✗' : ck.status === 'warn' ? '⚠' : ck.status === 'skip' ? '–' : '✓';
          console.log('    ' + ic + ' ' + ck.label.padEnd(8) + ' ' + ck.msg);
        }
      }
      if (!opt.noCheck && (nFail > 0 || (opt.strict && nWarn > 0))) anyFail = true;
      allReports.push({ id: tk.id, sheet: outP, sec: +sec, match: r.match, glb: glbInfo, checks, fail: nFail, warn: nWarn });
      if (opt.json) {
        fs.writeFileSync(path.join(outDir, tk.id + '.check.json'), JSON.stringify(allReports[allReports.length - 1], null, 2));
      }
    }
    if (pageErrs.length) {
      console.error('页面报错：' + pageErrs.slice(0, 5).join(' | '));
      anyFail = true;
    }
  } finally {
    await browser.close();
    srv.close();
  }
  if (anyFail) process.exitCode = 1;
}

main().catch(e => { console.error(e); process.exit(1); });
