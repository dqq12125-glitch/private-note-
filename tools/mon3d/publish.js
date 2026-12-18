// 把美术母版发布成游戏里用的压缩资源（art/ 不进仓库，assets/ 进仓库、随网页发布）
//   art/mon4/<id>.glb         → assets/mon3d/<id>.glb   （新 Blender 模型优先，压 meshopt + WebP，保 COLOR_0、全部动作与 extras，守 §3 体积目标 ≤110KB / 神兽 ≤180KB）
//   art/mon3d/<id>.glb        → assets/mon3d/<id>.glb   （旧母版兜底：tools/mon3d/glbopt.mjs 减面、转 WebP、meshopt 压缩）
//   art/gemini/cut2/<id>.png  → assets/mon2d/<id>.webp  （256×256 透明 WebP，菜单/手册/队伍/跟着走的怪兽用；没有 cut2 的用 art/gemini/cut/）
//   再写 assets/mon3d/index.json、assets/mon3d/new.json（已发布的新模型 id 清单）、assets/mon2d/index.json，monster3d.js 启动时读
// 用法：node tools/mon3d/publish.js            只处理比母版旧的（新模型 art/mon4 自动覆盖旧发布版）
//       node tools/mon3d/publish.js --force    全部重做
//       node tools/mon3d/publish.js --force --3d    只把 3D 模型全部重做，2D 图标不动
//       node tools/mon3d/publish.js sprouty    只做这几只
//       node tools/mon3d/publish.js --src4 <目录> --out3 <目录> --3d   测试发布到指定目录
//       TEX_SIZE=512 node tools/mon3d/publish.js --force    贴图固定 512
// 个别怪兽用别的设置：tools/mon3d/overrides.json。改设置前后用 node tools/mon3d/look.js 或 vdiff.js 对比画面、fxcheck.js 在战斗里看一遍
// 需要：gltf-transform + meshoptimizer + sharp（默认 D:/Claude/tools/gltf，可用环境变量 GLTF_TRANSFORM 指到 cli.js，用它旁边的 node_modules）、python + Pillow
'use strict';
const fs = require('fs');
const path = require('path');
const os = require('os');
const { spawn, spawnSync } = require('child_process');

const ROOT = path.resolve(__dirname, '..', '..');
const abs = p => (path.isAbsolute(p) ? p : path.join(ROOT, p));
const args = process.argv.slice(2);
const flagVal = name => { const i = args.indexOf(name); return i >= 0 && i + 1 < args.length ? args[i + 1] : null; };
const SRC4 = flagVal('--src4') ? abs(flagVal('--src4')) : (process.env.MON4_DIR ? abs(process.env.MON4_DIR) : path.join(ROOT, 'art', 'mon4'));
const SRC3 = flagVal('--src3') ? abs(flagVal('--src3')) : path.join(ROOT, 'art', 'mon3d');
const SRC2 = path.join(ROOT, 'art', 'gemini', 'cut2'), SRC2_OLD = path.join(ROOT, 'art', 'gemini', 'cut');
const OUT3 = flagVal('--out3') ? abs(flagVal('--out3')) : path.join(ROOT, 'assets', 'mon3d');
const OUT2 = flagVal('--out2') ? abs(flagVal('--out2')) : path.join(ROOT, 'assets', 'mon2d');
const PY = process.env.PYTHON || 'python';
const force = args.includes('--force'), only3d = args.includes('--3d');
const skipVals = new Set(['--src4', '--src3', '--out3', '--out2']);
const only = new Set();
for (let i = 0; i < args.length; i++) {
  if (skipVals.has(args[i])) { i++; continue; }
  if (!args[i].startsWith('-')) only.add(args[i]);
}

// 只收手册里有的 id（防止 _sheet、临时文件混进来）
global.window = {};
require(path.join(ROOT, 'dex.js'));
const IDS = new Set(window.DEX.list.map(s => s.id));

const mtime = f => { try { return fs.statSync(f).mtimeMs; } catch (e) { return 0; } };
const list = (dir, ext) => { try { return fs.readdirSync(dir).filter(f => f.endsWith(ext) && !f.startsWith('_')).map(f => f.slice(0, -ext.length)).filter(id => IDS.has(id)); } catch (e) { return []; } };
const want = id => !only.size || only.has(id);
const kb = n => (n / 1024).toFixed(0) + 'KB';
fs.mkdirSync(OUT3, { recursive: true });
fs.mkdirSync(OUT2, { recursive: true });

// 暂不发布 3D 的（模型太扁/多了底座/外形撞车，等重新建模）：tools/mon3d/hold.txt 每行一个 id（# 后面是注释）。
// 这些怪兽游戏里用 2D 原画纸片；已经发布过的 3D 文件删掉
const HOLD = new Set((() => { try { return fs.readFileSync(path.join(__dirname, 'hold.txt'), 'utf8'); } catch (e) { return ''; } })()
  .split(/\r?\n/).map(l => l.replace(/#.*/, '').trim()).filter(Boolean));
for (const id of HOLD) { const f = path.join(OUT3, id + '.glb'); if (fs.existsSync(f)) { fs.unlinkSync(f); console.log('  暂停发布 3D:', id); } }

// 判断一个已发布的 GLB 是否带 COLOR_0（新 Blender 模型都有 COLOR_0，旧模型都没有）
function hasColor0(file) {
  try {
    const fd = fs.openSync(file, 'r');
    const head = Buffer.alloc(20);
    if (fs.readSync(fd, head, 0, 20, 0) < 20 || head.readUInt32LE(0) !== 0x46546C67) { fs.closeSync(fd); return false; }
    const jl = head.readUInt32LE(12);
    const jb = Buffer.alloc(jl);
    fs.readSync(fd, jb, 0, jl, 20);
    fs.closeSync(fd);
    const g = JSON.parse(jb.toString('utf8'));
    return (g.meshes || []).some(m => (m.primitives || []).some(p => p.attributes && p.attributes.COLOR_0 != null));
  } catch (e) { return false; }
}

// ---------- 3D 模型 ----------
// 旧母版（art/mon3d）发布压缩设置：
const PUB = { dropRest: true, minify: true, posPack: true, pos: 12, q: 75, sharpYuv: true, effort: 6, texPx: 0.7, simplify: 0.6, err: 0.003, wUV: 20, wN: 1 };
// 新母版（art/mon4，Blender 工具箱导出）发布压缩设置：
//   不二次减面（simplify: 1），完整保留 COLOR_0（发光/描边）、全部动作与 extras；
//   按 MONSTERS.md §3 守住发布体积目标（普通 ≤ 110 KB，神兽 ≤ 180 KB），超限时自动逐级降 WebP 质量/尺寸
const PUB4 = { dropRest: true, minify: true, posPack: true, pos: 12, q: 75, sharpYuv: true, effort: 6, tex: 1024, texPx: 0, simplify: 1 };
if (process.env.TEX_SIZE) { PUB.tex = PUB4.tex = +process.env.TEX_SIZE; PUB.texPx = 0; }
// 个别怪兽的设置（盖掉 PUB/PUB4 里的同名项）：tools/mon3d/overrides.json。读不出来就停下，免得悄悄用错设置发布
const OVR_FILE = path.join(__dirname, 'overrides.json');
let OVR = {};
if (fs.existsSync(OVR_FILE)) {
  try { OVR = JSON.parse(fs.readFileSync(OVR_FILE, 'utf8')); } catch (e) { console.error('tools/mon3d/overrides.json 读不出来：' + e.message); process.exit(1); }
}
const ovrM = mtime(OVR_FILE);
const isLegend = id => !!(window.DEX.byId[id] && window.DEX.byId[id].legend);
// 新模型按 §3 设体积上限（110KB / 神兽 180KB）；旧神兽按大三成算贴图
const optsOf = (id, isNew) => {
  const base = isNew ? Object.assign({}, PUB4, { maxBytes: (isLegend(id) ? 180 : 110) * 1024 }) : Object.assign({}, PUB, isLegend(id) ? { closeup: 422 * 1.3 } : {});
  const o = Object.assign(base, OVR[id] || {});
  delete o.why;
  return o;
};
const WORKERS = Math.max(1, Math.min(8, +process.env.MON3D_JOBS || 4));   // 同时开几个进程压

// 合并母版来源：art/mon4（新模型）优先覆盖 art/mon3d（旧母版）
const srcMap = new Map();
for (const id of list(SRC3, '.glb')) srcMap.set(id, { src: path.join(SRC3, id + '.glb'), isNew: false });
// 保留的怪兽（dex.js 的 RESERVED，撞脸等重画）的新模型先不发布：art/mon4 里有也跳过，游戏里照旧用老模型
for (const id of list(SRC4, '.glb')) {
  if (window.DEX.reserved(id)) { if (want(id)) console.log('  保留的怪兽，新模型先不发布:', id); continue; }
  srcMap.set(id, { src: path.join(SRC4, id + '.glb'), isNew: true });
}

let n3 = 0, n3New = 0, skip3 = 0, bad3 = [], over3 = [], inB = 0, outB = 0;
const jobs3 = [];
const jobMeta = new Map();
for (const id of [...srcMap.keys()].sort()) {
  if (!want(id) || HOLD.has(id)) continue;
  const { src, isNew } = srcMap.get(id);
  const dst = path.join(OUT3, id + '.glb');
  // Blender 可能正在写这个文件：刚改过（10 秒内）的先跳过，下次再做（显式指定 --force 时不跳过）
  if (!force && Date.now() - mtime(src) < 10000) { console.log('  等一下再做（刚生成）:', id); continue; }
  // 新模型必须胜过旧发布版：若目标还是不带 COLOR_0 的老文件，即使修改时间更新也要覆盖
  const upgradeToNew = isNew && fs.existsSync(dst) && !hasColor0(dst);
  if (!force && !upgradeToNew && mtime(dst) >= mtime(src) && !(OVR[id] && mtime(dst) < ovrM)) { skip3++; continue; }
  jobs3.push({ id, src, dst, opts: optsOf(id, isNew) });
  jobMeta.set(id, { src, isNew });
}
// 分成几份，每份一个 node 进程跑 glbopt.mjs --batch（它每做完一只打印一行 JSON；先写 .tmp.glb 再改名，中途断了不会留下半个文件）
function pub3d() {
  if (!jobs3.length) return Promise.resolve();
  const n = Math.min(WORKERS, jobs3.length);
  const done = new Set();
  const one = (chunk, i) => new Promise(res => {
    const f = path.join(os.tmpdir(), 'mon3d-pub-' + process.pid + '-' + i + '.json');
    fs.writeFileSync(f, JSON.stringify(chunk));
    const p = spawn(process.execPath, [path.join(__dirname, 'glbopt.mjs'), '--batch', f], { stdio: ['ignore', 'pipe', 'pipe'] });
    let buf = '', err = '';
    const line = l => {
      let r; try { r = JSON.parse(l); } catch (e) { return; }
      done.add(r.id);
      if (!r.ok) { bad3.push(r.id); console.log('  ✗', r.id, r.err || ''); return; }
      const jm = jobMeta.get(r.id) || { src: path.join(SRC3, r.id + '.glb'), isNew: false };
      n3++; if (jm.isNew) n3New++;
      const sBytes = fs.statSync(jm.src).size;
      inB += sBytes; outB += r.bytes;
      const warn = r.overLimit ? ' ⚠超体积上限' : '';
      if (r.overLimit) over3.push(r.id);
      console.log('  3D' + (jm.isNew ? '[新]' : '[旧]'), r.id, kb(sBytes), '→', kb(r.bytes), '（' + r.tris + ' 三角形，贴图 ' + r.tex + (r.hasColor ? '，COLOR_0' : '') + '）' + warn);
    };
    p.stdout.on('data', d => { buf += d; let k; while ((k = buf.indexOf('\n')) >= 0) { line(buf.slice(0, k)); buf = buf.slice(k + 1); } });
    p.stderr.on('data', d => { err += d; });
    p.on('error', e => { err += String(e.message || e); });
    p.on('close', () => {
      if (buf.trim()) line(buf);
      try { fs.unlinkSync(f); } catch (e) { /* 没有就算了 */ }
      // 进程半路挂了：没报结果的都算失败
      const lost = chunk.filter(j => !done.has(j.id));
      if (lost.length) { lost.forEach(j => bad3.push(j.id)); console.log('  ✗', lost.map(j => j.id).join(','), err.split('\n').filter(Boolean).slice(-2).join(' | ')); }
      res();
    });
  });
  return Promise.all([...Array(n)].map((_, i) => one(jobs3.filter((_, j) => j % n === i), i)));
}

pub3d().then(() => {
// ---------- 2D 图标（一次调用 python 做完所有要更新的） ----------
const jobs = [];
let skip2 = 0;
// cut2 优先；最早那 10 只样品只有 art/gemini/cut/ 的图，拿来兜底
const pngOf = {};
list(SRC2_OLD, '.png').forEach(id => { pngOf[id] = path.join(SRC2_OLD, id + '.png'); });
list(SRC2, '.png').forEach(id => { pngOf[id] = path.join(SRC2, id + '.png'); });
for (const id of Object.keys(pngOf).sort()) {
  if (!want(id) || only3d) continue;
  const src = pngOf[id], dst = path.join(OUT2, id + '.webp');
  if (Date.now() - mtime(src) < 5000) continue;
  if (!force && mtime(dst) >= mtime(src)) { skip2++; continue; }
  jobs.push([src, dst]);
}
if (jobs.length) {
  // 裁掉透明边、等比放进 256×256 正方形（脚底贴下边、左右居中），保留透明通道
  const py = [
    'import sys, json',
    'from PIL import Image',
    'for src, dst in json.load(sys.stdin):',
    '    im = Image.open(src).convert("RGBA")',
    '    bb = im.getchannel("A").point(lambda a: 255 if a > 8 else 0).getbbox()',
    '    if bb: im = im.crop(bb)',
    '    S, pad = 256, 8',
    '    k = min((S - 2 * pad) / im.width, (S - 2 * pad) / im.height)',
    '    w, h = max(1, round(im.width * k)), max(1, round(im.height * k))',
    '    im = im.resize((w, h), Image.LANCZOS)',
    '    out = Image.new("RGBA", (S, S), (0, 0, 0, 0))',
    '    out.paste(im, ((S - w) // 2, S - pad - h))',
    '    out.save(dst, "WEBP", quality=80, method=4)',
    '    print("  2D", src.replace(chr(92), "/").split("/")[-1], "->", dst.replace(chr(92), "/").split("/")[-1])',
  ].join('\n');
  const r = spawnSync(PY, ['-c', py], { input: JSON.stringify(jobs), encoding: 'utf8' });
  process.stdout.write(r.stdout || '');
  if (r.status !== 0) console.log('  ✗ 2D 图标出错：', (r.stderr || '').split('\n').filter(Boolean).slice(-3).join(' | '));
}

// ---------- 索引：以 assets/ 里实际有的文件为准（另写 new.json 记录哪些已是新模型） ----------
const idx3 = list(OUT3, '.glb').sort(), idx2 = list(OUT2, '.webp').sort();
const new3 = idx3.filter(id => hasColor0(path.join(OUT3, id + '.glb')));
fs.writeFileSync(path.join(OUT3, 'index.json'), JSON.stringify(idx3) + '\n');
fs.writeFileSync(path.join(OUT3, 'new.json'), JSON.stringify(new3) + '\n');
if (!only3d) fs.writeFileSync(path.join(OUT2, 'index.json'), JSON.stringify(idx2) + '\n');
const tot = ids => ids.reduce((s, id) => s + fs.statSync(path.join(OUT3, id + '.glb')).size, 0);
const t3 = tot(idx3);
console.log('3D 模型：新做 ' + n3 + ' 个（其中 art/mon4 新模型 ' + n3New + ' 个' + (n3 ? '，' + kb(inB) + ' → ' + kb(outB) : '') + '），已是最新 ' + skip3 + ' 个' +
  (over3.length ? '，超体积上限 ' + over3.join(',') : '') + (bad3.length ? '，失败 ' + bad3.join(',') : '') +
  '；共 ' + idx3.length + ' 个（新模型清单 new.json 共 ' + new3.length + ' 个），' + kb(t3) + (idx3.length ? '，平均 ' + kb(t3 / idx3.length) : ''));
console.log('2D 图标：' + (only3d ? '这次不处理（--3d）' : '新做 ' + jobs.length + ' 张，已是最新 ' + skip2 + ' 张') + '；共 ' + idx2.length + ' 张');
if (bad3.length) process.exitCode = 1;
}).catch(e => { console.error(e); process.exit(1); });
