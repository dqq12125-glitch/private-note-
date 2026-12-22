#!/usr/bin/env node
// 回声岛 · 教学上半屏的拍图脚本：一条命令从游戏自己的 3D 里重拍全部地方、人物立绘、小道具。
// 用法：
//   node tools/teach/plates.js                     全部重拍（人物 + 地方 + 小道具）
//   node tools/teach/plates.js people [hugo,costa] 只拍人物（可指定名单，不写则全拍 14 人）
//   node tools/teach/plates.js places [gate,sea]   只拍地方（可指定名单，不写则全拍 11 处 + 傍晚）
//   node tools/teach/plates.js props [shell,tea]   只拍小道具（任务里出现的东西）
//   node tools/teach/plates.js meta                不拍，只把 plates-meta.json 写进 teach/stage.js
'use strict';

const http = require('http');
const fs = require('fs');
const path = require('path');
const { spawnSync } = require('child_process');

const ROOT = path.resolve(__dirname, '..', '..');
const { chromium } = require(path.join(ROOT, 'node_modules', 'playwright'));
const OUT_PLATES = path.join(ROOT, 'assets', 'teach', 'plates');
const OUT_PEOPLE = path.join(ROOT, 'assets', 'teach', 'people');
const META_FN = path.join(__dirname, 'plates-meta.json');   // 每张人物图里嘴、手、脸在哪（拍的时候量的），抄一份进 teach/stage.js
const MIME = {
  html: 'text/html; charset=utf-8', js: 'text/javascript; charset=utf-8', css: 'text/css; charset=utf-8',
  json: 'application/json', glb: 'model/gltf-binary', webp: 'image/webp', jpg: 'image/jpeg',
  png: 'image/png', ogg: 'audio/ogg', woff2: 'font/woff2', svg: 'image/svg+xml',
};

// -------------------- 人物名单与脸部坐标（按身高 = 1） --------------------
const CAST_LIST = [
  { who: 'echo',  model: 'prof',    role: 'npc' },
  { who: 'hugo',  model: 'guard',   role: 'npc' },
  { who: 'rosa',  model: 'granny',  role: 'npc' },
  { who: 'tom',   model: 'fisher',  role: 'npc' },
  { who: 'sam',   model: 'kid',     role: 'npc' },
  { who: 'costa', model: 'grandpa', role: 'npc' },
  { who: 'polly', model: 'polly',   role: 'npc' },
  { who: 'rick',  model: 'student', role: 'npc' },
  { who: 'pen',   model: 'msli',    role: 'npc' },
  { who: 'lucy',  model: 'kidF',    role: 'npc' },
  { who: 'clerk', model: 'clerk',   role: 'npc' },
  { who: 'brush', model: 'teacher', role: 'npc' },
  { who: 'boy',   model: 'boy',     role: 'player' },
  { who: 'girl',  model: 'girl',    role: 'player' },
];

// 脸部量好的位置（嘴 x,y,宽、双眼、眼半径、中线、耳朵距离）
// 怎么量（2026-12-21 重量 prof / granny / grandpa / kid / kidF 时定下的，boy / girl / student 用同样的办法量回来和原来的数差不到 .0015）：
//   正面正交、按身高 = 1 把贴图铺开（只取最靠前的那一层，眼镜框按深度挑掉），
//   眼睛 = 和周围皮肤颜色差得多的那一块的外框中心，er = 外框半宽 ×1.12、半高 ×1.10（不算眉毛、皱纹、鱼尾纹）；
//   嘴 = 那条嘴线每一列最暗那一点的平均高度，宽 = 嘴线两头的距离；fx = 两眼中心的中点；
//   ear = 眼睛那一行从外眼角往外、皮肤断开的地方再加 .004；留胡子的（stache）y 取胡子下面露出来的上嘴唇。
const CAST_FACE = {
  prof:    { mouth: [.0012, .8273, .031], eyes: [[-.0288, .8702], [.0292, .8702]], er: [.0155, .0092], fx: .0002, ear: .056 },
  guard:   { mouth: [.0005, .8330, .034], eyes: [[-.0302, .8777], [.0289, .8777]], er: [.0149, .0091], fx: -.0006, ear: .067, cuff: 1 },
  granny:  { mouth: [0, .8223, .049], eyes: [[-.0338, .8756], [.0336, .8756]], er: [.0169, .0073], fx: -.0001, ear: .064 },
  fisher:  { mouth: [0, .8351, .039], eyes: [[-.0273, .8840], [.0270, .8840]], er: [.0135, .0083], fx: -.0002, ear: .067, front: .035, elbow: [.85, -1, .15] },
  kid:     { mouth: [.0002, .7921, .044], eyes: [[-.0400, .8421], [.0402, .8421]], er: [.0198, .0188], fx: .0001, ear: .070 },
  grandpa: { mouth: [.0008, .8426, .024], eyes: [[-.0289, .9066], [.0289, .9066]], er: [.0153, .0064], fx: 0, ear: .057, stache: 1 },
  // 波利船长的模型自带五种画好的表情（形态键 calm / talk / laugh / surprise / sorry，tools/blender/people/polly.py）：嘴和眼睛用她自己的，不印图。
  // own：哪个动作用哪种（没写的 = 平常那个露牙的笑）；jaw：talk1 的嘴合上一半——[上唇, 下唇, 下巴尖] 的高度、下唇抬多少、嘴的半宽
  polly:   { mouth: [.0003, .8185, .044], eyes: [[-.0269, .8581], [.0271, .8581]], er: [.0171, .0103], fx: .0001, ear: .063, cuff: 1, elbow: [.85, -1, .15],
    own: { talk1: 'talk', talk2: 'talk', listen: 'calm', wait: 'calm', ask: 'surprise', happy: 'laugh' }, jaw: { talk1: [.8255, .8060, .7900, .0075, .024] } },
  student: { mouth: [0, .8298, .032], eyes: [[-.0330, .8725], [.0326, .8725]], er: [.0170, .0135], fx: 0, ear: .062 },
  msli:    { mouth: [.0005, .8436, .027], eyes: [[-.0337, .8880], [.0334, .8880]], er: [.0185, .0126], fx: -.0002, ear: .084, cuff: 1 },
  kidF:    { mouth: [0, .8067, .037], eyes: [[-.0424, .8592], [.0420, .8592]], er: [.0220, .0185], fx: -.0002, ear: .071 },
  clerk:   { mouth: [.0004, .8346, .038], eyes: [[-.0324, .8810], [.0316, .8810]], er: [.0155, .0138], fx: -.0004, ear: .073, elbow: [.85, -1, .15] },
  teacher: { mouth: [.0003, .8411, .038], eyes: [[-.0291, .8909], [.0289, .8909]], er: [.0141, .0089], fx: -.0001, ear: .071 },
  boy:     { mouth: [0, .8328, .034], eyes: [[-.0325, .8790], [.0320, .8790]], er: [.0170, .0135], fx: 0, ear: .060 },
  girl:    { mouth: [0, .8072, .031], eyes: [[-.0335, .8490], [.0330, .8490]], er: [.0180, .0145], fx: 0, ear: .062 },
};

// 需要修手臂粘连权重（衣摆、背心、外套、背包）的模型；未列出的原本就很干净
// （换成 Blender 第三版的人都不用修了：修了反而把外套、袖子剪出碎片——prof、grandpa 2026-12-21，fisher、clerk 2026-12-22 拍了修 / 不修对比。
//   现在名单是空的；再有老做法的模型要拍，写成 { cutDrop: .095, innerCut: .030, coreK: .84, wristPad: .030, maxRad: .070, snip: true }）
const RIG_FIX = {};
// 试拍：PREVIEW=目录 POSES=wait,listen node tools/teach/plates.js people tom ——只把 png 放进那个目录，不压图、不改 META
const PREVIEW = process.env.PREVIEW || '', ONLY_POSES = (process.env.POSES || '').split(',').filter(Boolean);

// -------------------- 地方列表（第 0、1 岛：竖屏 / 平板 / 横屏，早晨 + 傍晚） --------------------
const SKY_DAY = ['#5d9ee8', '#88c5f2', '#cae7f8'];
const SKY_EVE = ['#6a8ad0', '#efba8c', '#ffe4b8'];

// 每处镜头：map 地图名，cam 机位 [x, 高于地面, z]，look 看向 [x, 高于地面, z]，fov，indoor 室内
// eve：是否同时拍傍晚版（首页状态 3「今天够了」及傍晚对话用）
const PLACES = [
  { id: 'beach',   map: 't0',  cam: [5.4,  1.25, 19.6], look: [20.5, 1.85, 22.0], fov: 48, abs: false, eve: true },
  { id: 'sea',     map: 't0',  cam: [5.8,  1.35, 17.5], look: [6.8,  1.65, 31.0], fov: 48, abs: false, eve: true },
  { id: 'gate',    map: 't0',  cam: [14.7, 1.38, 7.6],  look: [14.7, 1.85, -6.0], fov: 48, abs: false, eve: true, gate: true },
  { id: 'village', map: 't0',  cam: [8.4,  1.38, 17.4], look: [15.5, 2.45, 5.5],  fov: 48, abs: false, eve: true },
  { id: 'pier',    map: 't0',  cam: [14.5, 1.35, 20.3], look: [14.5, 1.70, 34.0], fov: 48, abs: false, eve: false },
  { id: 'crayon',  map: 't1',  cam: [15.5, 1.42, 23.8], look: [15.5, 2.75, 4.0],  fov: 48, abs: false, eve: true },
  { id: 'market',  map: 't1',  cam: [10.8, 1.40, 21.8], look: [5.2,  2.55, 10.5], fov: 48, abs: false, eve: true },
  { id: 'cbeach',  map: 'r1w', cam: [12.5, 1.35, 6.8],  look: [12.5, 1.70, 21.0], fov: 48, abs: false, eve: false },
  { id: 'hall',    map: 'i0G', cam: [6.5,  2.15, 10.6], look: [6.5,  2.0, 1.0],  fov: 52, indoor: true, wall: '#f6edd9', skyTop: '#dcebf7', eve: true },
  { id: 'shop',    map: 'i1M', cam: [4.5,  1.50, 6.6],  look: [4.5,  1.75, 1.2],  fov: 52, indoor: true, wall: '#fdf2dc', skyTop: '#f5e2ba', eve: false },
  { id: 'studio',  map: 'i1A', cam: [6.5,  1.55, 7.8],  look: [6.5,  1.80, 1.2],  fov: 52, indoor: true, wall: '#f9f1e4', skyTop: '#e3ecf5', eve: false },
];

// 三种屏幕规格（拍出来的 2x 清晰度，文件压到 40–88 KB）
const SIZES = [
  { tag: 'p', vpW: 402, vpH: 874,  outW: 604,  outH: 1312, maxKB: 78 },
  { tag: 't', vpW: 820, vpH: 1180, outW: 820,  outH: 1180, maxKB: 88 },
  { tag: 'w', vpW: 844, vpH: 390,  outW: 1014, outH: 468,  maxKB: 72 },
];

// 任务里出现的小道具（用 props3d.js 里现成的 3D 模型，另补茶杯、钓竿、打开的贝壳）
const PROPS = ['shell', 'shell-open', 'tea', 'rod', 'honey', 'books', 'stall', 'coins', 'paints', 'potion'];

// -------------------- Python WebP 压图工具（一次批量，省进程开销） --------------------
const LATER = [];   // 人物图等浏览器关了再压（压图慢，别一直占着浏览器）
function encodeBatch(jobs) {
  if (!jobs.length) return;
  const tmpJson = path.join(ROOT, 'assets', 'teach', '_enc_jobs.json');
  fs.mkdirSync(path.dirname(tmpJson), { recursive: true });
  fs.writeFileSync(tmpJson, JSON.stringify(jobs));
  const py = [
    'import json, os, sys',
    'from PIL import Image',
    'jobs = json.load(open(sys.argv[1], encoding="utf8"))',
    'for j in jobs:',
    '    im = Image.open(j["src"])',
    '    if j.get("alpha"):',
    '        im = im.convert("RGBA")',
    '        if j.get("w") and (im.width != j["w"] or im.height != j["h"]):',
    '            im = im.resize((j["w"], j["h"]), Image.LANCZOS)',
    '        im.save(j["dst"], "WEBP", quality=j.get("q", 84), method=6)',
    '    else:',
    '        im = im.convert("RGB")',
    '        if j.get("w") and (im.width != j["w"] or im.height != j["h"]):',
    '            im = im.resize((j["w"], j["h"]), Image.LANCZOS)',
    '        max_b = j.get("maxKB", 88) * 1024',
    '        q = j.get("q", 82)',
    '        while q >= 64:',
    '            im.save(j["dst"], "WEBP", quality=q, method=6)',
    '            if os.path.getsize(j["dst"]) <= max_b or q <= 64:',
    '                break',
    '            q -= 3',
    '    if j.get("rm") and os.path.exists(j["src"]):',
    '        os.remove(j["src"])',
  ].join('\n');
  const r = spawnSync('python', ['-X', 'utf8', '-c', py, tmpJson], { encoding: 'utf8' });
  try { fs.unlinkSync(tmpJson); } catch (_) { /* 忽略 */ }
  if (r.status !== 0) throw new Error('WebP 压图失败: ' + (r.stderr || r.stdout));
}

// -------------------- 内存补丁：不改仓库，只在拍摄服务器里接管镜头和开关 --------------------
function patchWorldOpen(src) {
  src = src.replace(/\r\n/g, '\n');
  const a = 'camera.rotation.set(-(Math.atan2(cy - fy0, ch) - phi), ya, 0);';
  if (!src.includes(a)) throw new Error('world3d-open.js 找不到镜头接入点');
  src = src.replace(a, a + ' if (window.__CAM) window.__CAM({ camera, scene, V, player, spriteList, U, post, T3, L, m, CAM, sun, hemi, skyMat });');
  const b = 'renderer.setRenderTarget(rt);\n        renderer.render(scene, camera);';
  if (!src.includes(b)) throw new Error('world3d-open.js 找不到渲染接入点');
  src = src.replace(b, 'if (window.__PRE) window.__PRE({ camera, scene, U, post, player, spriteList, renderer, T3, skyMat, sun, hemi, fol, world, blobs });\n        ' + b);
  return src;
}

// 屋里（新画风的 world3d-in.js）：画之前把镜头交给 __CAMIN，墙顶不化进黑里、化进亮的屋顶色
function patchWorldIn(src) {
  src = src.replace(/\r\n/g, '\n');
  const a = "      if (post) {\n        const gw = MOOD[8] || 0";
  if (!src.includes(a)) throw new Error('world3d-in.js 找不到镜头接入点');
  return src.replace(a, '      if (window.__CAMIN) window.__CAMIN({ camera, scene, renderer, U, C, player, fol, spriteList, pickS, hintS, sun, hemi, post });\n' + a);
}

// -------------------- 人物和道具拍摄用的内联页面脚本 --------------------
const PEOPLE_PAGE_JS = `
window.PG = (async function () {
  const T = THREE, P3 = EchoPeople3D;
  await P3.ready();
  const renderer = new T.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true, premultipliedAlpha: true });
  renderer.setPixelRatio(1); renderer.setClearColor(0, 0);
  document.body.append(renderer.domElement);
  const V3 = (x, y, z) => new T.Vector3(x, y, z), Q = () => new T.Quaternion();
  const scene = new T.Scene(), cam = new T.PerspectiveCamera(10, 1, .05, 60);
  const sun = new T.DirectionalLight(0xfff0d8, Math.PI * .60), hemi = new T.HemisphereLight(0xdbe8ff, 0xe9d3ac, Math.PI * .62);
  sun.position.set(-5, 7, 9); scene.add(sun, sun.target, hemi);
  const sst = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
  const rd = new Uint8Array(256 * 4);
  for (let i = 0; i < 256; i++) { const x = i / 255 * 2 - 1, v = Math.round(255 * (.66 + .34 * sst(-.12, .22, x))); rd.set([v, v, v, 255], i * 4); }
  const ramp = new T.DataTexture(rd, 256, 1); ramp.needsUpdate = true; ramp.magFilter = ramp.minFilter = T.LinearFilter;
  const blank = new T.DataTexture(new Uint8Array(4), 1, 1); blank.needsUpdate = true;

  function mat(kind, p) {
    const m = new T.MeshToonMaterial({ gradientMap: ramp, map: p.map, side: T.DoubleSide, transparent: false });
    m.userData.u = { uPart: { value: 0 }, uFace: { value: blank }, uFB: { value: new T.Vector4(0, 0, 1, 1) }, uJaw: { value: new T.Vector4(0, 0, 0, 0) }, uJawX: { value: new T.Vector2(0, 1) } };
    m.onBeforeCompile = s => {
      Object.assign(s.uniforms, m.userData.u);
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\\nattribute vec3 aRest; attribute vec3 aPart; varying vec3 vRest; varying vec3 vPart; uniform vec4 uJaw; uniform vec2 uJawX;')
        .replace('#include <begin_vertex>', '#include <begin_vertex>\\nvRest = aRest; vPart = aPart;')
        // 嘴合上一半：上唇不动、下唇抬 uJaw.w、到下巴尖又回到 0；出了嘴角就不动——再往外是脸的轮廓，动了下巴会凹进去两块
        .replace('#include <skinning_vertex>', '#include <skinning_vertex>\\nif (uJaw.w > 0. && aPart.x > .5) { float jy = aRest.y > uJaw.y ? 1. - smoothstep(uJaw.y, uJaw.x, aRest.y) : smoothstep(uJaw.z, uJaw.y, aRest.y); transformed.y += uJaw.w * jy * (1. - smoothstep(uJawX.y * .4, uJawX.y * .9, abs(aRest.x - uJawX.x))); }');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\\nvarying vec3 vRest; varying vec3 vPart; uniform float uPart; uniform sampler2D uFace; uniform vec4 uFB;')
        .replace('#include <map_fragment>', \`#include <map_fragment>
          if (vPart.y > .5) discard;
          if (uPart > 1.5 && vPart.x < .5) discard;
          if (uPart > .5 && uPart < 1.5 && vPart.x > .8) discard;
          if (vRest.z > uFB.z && vPart.x > .5) { vec2 fu = (vRest.xy - uFB.xy) / uFB.w + .5; if (fu.x > 0. && fu.x < 1. && fu.y > 0. && fu.y < 1.) { vec4 fc = texture2D(uFace, fu); if (fc.a > .003) { fc.rgb /= fc.a; fc.rgb = pow(fc.rgb, vec3(2.2)); diffuseColor.rgb = mix(diffuseColor.rgb, fc.rgb, fc.a); } } }\`);
    };
    return m;
  }

  function lineFor(base, u) {
    const m = base.clone(), pv = base.onBeforeCompile; m.userData = { pLine: true };
    m.onBeforeCompile = s => {
      pv.call(m, s); s.uniforms.uPart = u.uPart;
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\\nattribute vec3 aPart; varying vec3 vPart;').replace('#include <begin_vertex>', '#include <begin_vertex>\\nvPart = aPart;')
        .replace('#include <project_vertex>', '#include <project_vertex>\\ngl_Position.z += .0012 * aPart.z * gl_Position.w;');   // 胳膊肘那一圈的描边往后退一点：弯得厉害时里面那一层会从袖子里戳出来，像个黑洞
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\\nvarying vec3 vPart; uniform float uPart;').replace('void main() {', 'void main() {\\n  if (vPart.y > .5 || (uPart > 1.5 && vPart.x < .5) || (uPart > .5 && uPart < 1.5 && vPart.x > .8)) discard;');
    };
    m.customProgramCacheKey = () => 'plates-line'; return m;
  }

  function fixModelRig(m, opt) {
    if (!opt) return;
    const g = m.mesh.geometry, sk = m.mesh.skeleton, r = m.rest;
    const si = g.attributes.skinIndex, sw = g.attributes.skinWeight;
    const ix = nm => sk.bones.findIndex(b => b.name === nm);
    const iHips = ix('hips'), iChest = ix('chest');
    const iUL = ix('uarmL'), iFL = ix('farmL'), iHL = ix('handL');
    const iUR = ix('uarmR'), iFR = ix('farmR'), iHR = ix('handR');
    const armL = new Set([iUL, iFL, iHL]), armR = new Set([iUR, iFR, iHR]);

    function segClosest(px, py, pz, A, B) {
      const abx = B.x - A.x, aby = B.y - A.y, abz = B.z - A.z;
      const len2 = abx * abx + aby * aby + abz * abz || 1e-6;
      let t = ((px - A.x) * abx + (py - A.y) * aby + (pz - A.z) * abz) / len2;
      if (t < 0) t = 0; else if (t > 1) t = 1;
      const qx = A.x + abx * t, qy = A.y + aby * t, qz = A.z + abz * t;
      return { d: Math.hypot(px - qx, py - qy, pz - qz), qx, qy, qz, t };
    }

    const sy = r.uarmR.y, sx = Math.abs(r.uarmR.x);
    const cutY = sy - (opt.cutDrop != null ? opt.cutDrop : 0.095);
    const innerCut = opt.innerCut != null ? opt.innerCut : 0.032;
    const maxRad = opt.maxRad != null ? opt.maxRad : 0.075;
    const backCut = opt.backCut != null ? opt.backCut : 0.048;
    const wristPad = opt.wristPad != null ? opt.wristPad : 0.035;
    const coreK = opt.coreK != null ? opt.coreK : 0.84;

    const n = g.attributes.position.count;
    const isTorsoCut = new Uint8Array(n), isArmVert = new Uint8Array(n);

    for (let i = 0; i < n; i++) {
      let wL = 0, wR = 0, wHand = 0, wChest = 0;
      for (let k = 0; k < 4; k++) {
        const j = si.getComponent(i, k), w = sw.getComponent(i, k);
        if (armL.has(j)) wL += w;
        if (armR.has(j)) wR += w;
        if (j === iHL || j === iHR) wHand += w;
        if (j === iChest || j === iHips) wChest += w;
      }
      const px = m.aR[i * 3], py = m.aR[i * 3 + 1], pz = m.aR[i * 3 + 2];
      if (wL + wR < 0.05) { if (py < cutY) isTorsoCut[i] = 1; continue; }
      if (wHand > 0.5) { isArmVert[i] = 1; continue; }

      const isR = wR >= wL;
      const S = isR ? r.uarmR : r.uarmL, E = isR ? r.farmR : r.farmL, H = isR ? r.handR : r.handL;
      const c1 = segClosest(px, py, pz, S, E), c2 = segClosest(px, py, pz, E, H);
      const cl = c1.d <= c2.d ? c1 : c2;
      const sg = isR ? -1 : 1;

      const tooBack = pz < cl.qz - backCut;
      let moveToTorso = false;
      if (opt.backOnly) {
        moveToTorso = tooBack;
      } else {
        const outFromArm = (px - cl.qx) * sg;
        const belowCut = py < cutY;
        const belowWrist = py < H.y - wristPad;
        const tooFar = cl.d > maxRad;
        const insideTorso = belowCut && outFromArm < -innerCut;
        const crossSide = (isR && px > -0.015) || (!isR && px < 0.015);
        const inCore = belowCut && Math.abs(px) < sx * coreK;
        moveToTorso = belowWrist || tooBack || tooFar || insideTorso || crossSide || inCore;
      }

      if (moveToTorso) {
        const targetBone = py < r.hips.y + 0.02 ? iHips : iChest;
        const idx = [], wts = []; let moved = 0;
        for (let k = 0; k < 4; k++) {
          const j = si.getComponent(i, k), w = sw.getComponent(i, k);
          if (armL.has(j) || armR.has(j)) { moved += w; idx.push(j); wts.push(0); }
          else { idx.push(j); wts.push(w); }
        }
        let slot = idx.indexOf(targetBone); if (slot < 0) slot = wts.indexOf(0); if (slot < 0) slot = 0;
        idx[slot] = targetBone; wts[slot] += moved;
        const sum = wts.reduce((a, b) => a + b, 0) || 1;
        for (let k = 0; k < 4; k++) { si.setComponent(i, k, idx[k]); sw.setComponent(i, k, wts[k] / sum); }
        if (py < cutY) isTorsoCut[i] = 1;
      } else if (!opt.backOnly && py < cutY) {
        if ((wL + wR) > 0.35 && wChest > 0.01) {
          const armMain = isR ? (py > E.y ? iUR : iFR) : (py > E.y ? iUL : iFL);
          const idx = [], wts = []; let moved = 0;
          for (let k = 0; k < 4; k++) {
            const j = si.getComponent(i, k), w = sw.getComponent(i, k);
            if (j === iChest || j === iHips) { moved += w; idx.push(j); wts.push(0); }
            else { idx.push(j); wts.push(w); }
          }
          let slot = idx.indexOf(armMain); if (slot < 0) slot = wts.indexOf(0); if (slot < 0) slot = 0;
          idx[slot] = armMain; wts[slot] += moved;
          const sum = wts.reduce((a, b) => a + b, 0) || 1;
          for (let k = 0; k < 4; k++) { si.setComponent(i, k, idx[k]); sw.setComponent(i, k, wts[k] / sum); }
        }
        isArmVert[i] = 1;
      }
    }
    si.needsUpdate = true; sw.needsUpdate = true;
    if (opt.snip) {
      const ind = g.index.array, keep = [];
      for (let t = 0; t < ind.length; t += 3) {
        const a = ind[t], b = ind[t + 1], c = ind[t + 2];
        if ((isArmVert[a] || isArmVert[b] || isArmVert[c]) && (isTorsoCut[a] || isTorsoCut[b] || isTorsoCut[c])) continue;
        keep.push(a, b, c);
      }
      g.setIndex(keep);
    }
  }

  const cache = new Map();
  async function model(id, rigOpt, C) {
    if (cache.has(id)) return cache.get(id);
    const inst = P3.create(EchoPeople.MODELS[id] || { id }, { mat }); await inst.ready;
    const mesh = inst.body, sk = mesh.skeleton, B = inst.bones, rest = {};
    for (const n in B) B[n].quaternion.identity();
    { const ld = new T.GLTFLoader(); ld.setMeshoptDecoder(T.MeshoptDecoder); const gl = await new Promise(ok => ld.load('/assets/people3d/' + inst.id + '.glb', ok)); gl.scene.updateMatrixWorld(true); gl.scene.traverse(x => { if (x.name === 'hips') B.hips.position.copy(V3().setFromMatrixPosition(x.matrixWorld)); }); }
    inst.root.scale.setScalar(1 / inst.height); inst.pivot.rotation.y = 0; scene.add(inst.root); scene.updateMatrixWorld(true); sk.update();
    sk.bones.forEach(b => { rest[b.name] = V3().setFromMatrixPosition(b.matrixWorld); });
    const g = mesh.geometry = mesh.geometry.clone(), n = g.attributes.position.count, aR = new Float32Array(n * 3), aP = new Float32Array(n * 3), v = V3(), si = g.attributes.skinIndex, sw = g.attributes.skinWeight;
    const ix = nm => sk.bones.findIndex(b => b.name === nm), iH = ix('head'), hL = ix('handL'), hR = ix('handR');
    let maxHeadY = 0.96;
    for (let i = 0; i < n; i++) {
      mesh.getVertexPosition(i, v); v.applyMatrix4(mesh.matrixWorld); v.toArray(aR, i * 3);
      if (v.y > maxHeadY) maxHeadY = v.y;
      for (let k = 0; k < 4; k++) { const j = si.getComponent(i, k), w = sw.getComponent(i, k); if (j === iH) aP[i * 3] += w; if (j === hL || j === hR) aP[i * 3 + 1] += w; }
    }
    g.setAttribute('aRest', new T.BufferAttribute(aR, 3)); g.setAttribute('aPart', new T.BufferAttribute(aP, 3));
    mesh.frustumCulled = false;
    const tex = mesh.material.map; tex.generateMipmaps = false; tex.minFilter = T.LinearFilter; tex.needsUpdate = true;
    const c = document.createElement('canvas'); c.width = tex.image.width; c.height = tex.image.height; const cg = c.getContext('2d', { willReadFrequently: true }); cg.drawImage(tex.image, 0, 0);
    const o = { id, inst, mesh, B, rest, h: inst.height, maxHeadY, aR, aP, tex: cg.getImageData(0, 0, c.width, c.height), u: mesh.material.userData.u };
    const ind = g.index.array, uv = g.attributes.uv;
    o.texAt = (x, y) => {
      let best = null;
      for (let t = 0; t < ind.length; t += 3) {
        const a = ind[t], b = ind[t + 1], c = ind[t + 2], ax = aR[a * 3], ay = aR[a * 3 + 1], bx = aR[b * 3], by = aR[b * 3 + 1], cx = aR[c * 3], cy = aR[c * 3 + 1], D = (by - cy) * (ax - cx) + (cx - bx) * (ay - cy); if (!D) continue;
        const u = ((by - cy) * (x - cx) + (cx - bx) * (y - cy)) / D, w = ((cy - ay) * (x - cx) + (ax - cx) * (y - cy)) / D, q = 1 - u - w; if (u < 0 || w < 0 || q < 0) continue;
        const z = u * aR[a * 3 + 2] + w * aR[b * 3 + 2] + q * aR[c * 3 + 2]; if (best && best.z >= z) continue;
        const U = u * uv.getX(a) + w * uv.getX(b) + q * uv.getX(c), V = u * uv.getY(a) + w * uv.getY(b) + q * uv.getY(c), px = Math.max(0, Math.min(o.tex.width - 1, Math.round(U * o.tex.width))), py = Math.max(0, Math.min(o.tex.height - 1, Math.round(V * o.tex.height))), k = (py * o.tex.width + px) * 4;
        best = { z, c: [...o.tex.data.slice(k, k + 3)] };
      }
      return best;
    };
    // 袖子到手腕的人（CAST_FACE 里写了 cuff）：手是单独的几块（有的人每根手指各是一块），整块连手腕一起不画（不然手腕上的阴影、碎片从捏的手旁边露出来），袖口一个面都不切
    if (C && C.cuff) {
      const id = new Map(), W = new Int32Array(n), f = []; for (let i = 0; i < n; i++) { const k = [0, 1, 2].map(q => Math.round(aR[i * 3 + q] * 2e4)).join(); if (!id.has(k)) { id.set(k, f.length); f.push(f.length); } W[i] = id.get(k); }
      const top = a => { while (f[a] !== a) a = f[a] = f[f[a]]; return a; }; for (let t = 0; t < ind.length; t += 3) { const a = top(W[ind[t]]); f[top(W[ind[t + 1]])] = a; f[top(W[ind[t + 2]])] = a; }
      const all = {}, hd = {}; for (let i = 0; i < n; i++) { const c = top(W[i]); all[c] = (all[c] || 0) + 1; if (aP[i * 3 + 1] > .5) hd[c] = (hd[c] || 0) + 1; }
      const own = Object.keys(hd).filter(c => hd[c] > all[c] * .5); if (own.length < 2) throw new Error(inst.id + ' 的手不是单独的块，别写 cuff');
      const S = new Set(own.map(Number)); for (let i = 0; i < n; i++) aP[i * 3 + 1] = S.has(top(W[i])) ? 1 : 0;
    }
    for (const nm of ['farmR', 'farmL']) if (rest[nm]) for (let i = 0; i < n; i++) if (Math.hypot(aR[i * 3] - rest[nm].x, aR[i * 3 + 1] - rest[nm].y, aR[i * 3 + 2] - rest[nm].z) < .062) aP[i * 3 + 2] = 1;   // 胳膊肘一圈，见 lineFor
    if (inst.line) { inst.line.geometry = g; inst.line.frustumCulled = false; inst.line.material = lineFor(inst.line.material, o.u); }   // Blender 做的人自带描边：手换成捏的，手的描边也不要
    if (rigOpt) fixModelRig(o, rigOpt);
    scene.remove(inst.root);
    cache.set(id, o); return o;
  }

  // ---- 捏出来的手（五种手形） ----
  const HANDS = {
    relax: { c: [.34, .42, .52, .62], s: .05, th: [.55, .80, .34], tb: .25 },
    open:  { c: [.06, .03, .05, .10], s: .15, th: [.86, .50, .10], tb: .10 },
    flat:  { c: [.14, .16, .20, .26], s: .07, th: [.78, .56, .22], tb: .15 },
    cup:   { c: [.30, .30, .32, .36], s: .015, th: [.50, .84, .26], tb: .22 },
    hold:  { c: [1.16, 1.22, 1.26, 1.30], s: .0, th: [.46, .62, .72], tb: .75 },
  };
  function handGeo(name) {
    const H = HANDS[name], R3 = Math.hypot;
    const bx = [.0165, .0056, -.0054, -.0158], by = [.0425, .0455, .0435, .0385], len = [.0335, .0375, .0345, .0270], r0 = [.0071, .0073, .0070, .0062];
    const palm = [], fing = [];
    for (let i = 0; i < 4; i++) {
      palm.push([[bx[i] * .62, .004, 0], [bx[i], by[i] - .003, 0], .0098, .0086]);
      let p = [bx[i], by[i] - .002, 0], a = 0; const sp = H.s * (1.5 - i) * .9, seg = [.46, .30, .24], chain = [];
      for (let k = 0; k < 3; k++) { a += H.c[i] * [.95, 1.05, .75][k]; const d = [Math.sin(sp) * Math.cos(a), Math.cos(sp) * Math.cos(a), Math.sin(a)], l = len[i] * seg[k], q = p.map((x, j) => x + d[j] * l); chain.push([p, q, r0[i] * (1 - .06 * k), r0[i] * (1 - .06 * (k + 1)) * (k === 2 ? .94 : 1)]); p = q; }
      fing.push(chain);
    }
    palm.push([[0, -.004, 0], [0, .008, 0], .0128, .0125]);
    { let d = H.th.slice(), l = R3(...d); d = d.map(x => x / l); const p0 = [.0120, .0090, .0035], p1 = p0.map((x, j) => x + d[j] * .0215), d2 = [d[0] - H.tb, d[1] + H.tb * .8, d[2] + H.tb * .25], l2 = R3(...d2), p2 = p1.map((x, j) => x + d2[j] / l2 * .0190); fing.push([[p0, p1, .0098, .0080], [p1, p2, .0080, .0066]]); }
    const cone = (p, s) => { const [a, b, ra, rb] = s, bax = b[0] - a[0], bay = b[1] - a[1], baz = b[2] - a[2], pax = p[0] - a[0], pay = p[1] - a[1], paz = p[2] - a[2], t = Math.max(0, Math.min(1, (pax * bax + pay * bay + paz * baz) / (bax * bax + bay * bay + baz * baz))); return R3(pax - bax * t, pay - bay * t, paz - baz * t) - (ra + (rb - ra) * t); };
    const smin = (a, b, k) => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.min(a, b) - h * h * k * .25; };
    const sd = (x, y, z) => { const p = [x, y, z * 1.12]; let d = 9; for (const s of palm) d = smin(d, cone(p, s), .010); let f = 9; for (const ch of fing) { let e = 9; for (const s of ch) e = smin(e, cone(p, s), .0035); f = Math.min(f, e); } return smin(d, f, .0042); };
    const st = .00115, lo = [-.036, -.022, -.026], hi = [.060, .096, .060], N = lo.map((a, i) => Math.ceil((hi[i] - a) / st) + 1), [nx, ny, nz] = N, F = new Float32Array(nx * ny * nz);
    let q = 0; for (let k = 0; k < nz; k++) for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) F[q++] = sd(lo[0] + i * st, lo[1] + j * st, lo[2] + k * st);
    const id = new Int32Array(F.length).fill(-1), pos = [], idx = [], C = [[0, 0, 0], [1, 0, 0], [0, 1, 0], [1, 1, 0], [0, 0, 1], [1, 0, 1], [0, 1, 1], [1, 1, 1]], E = [[0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [1, 3], [4, 6], [5, 7], [0, 4], [1, 5], [2, 6], [3, 7]], at = (i, j, k) => k * nx * ny + j * nx + i;
    for (let k = 0; k < nz - 1; k++) for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
      const f = C.map(c => F[at(i + c[0], j + c[1], k + c[2])]); let m = 0; for (let e = 0; e < 8; e++) if (f[e] < 0) m |= 1 << e; if (!m || m === 255) continue;
      let x = 0, y = 0, z = 0, n = 0; for (const [a, b] of E) if ((f[a] < 0) !== (f[b] < 0)) { const t = f[a] / (f[a] - f[b]); x += C[a][0] + (C[b][0] - C[a][0]) * t; y += C[a][1] + (C[b][1] - C[a][1]) * t; z += C[a][2] + (C[b][2] - C[a][2]) * t; n++; }
      id[at(i, j, k)] = pos.length / 3; pos.push(lo[0] + (i + x / n) * st, lo[1] + (j + y / n) * st, lo[2] + (k + z / n) * st);
    }
    const quad = (a, b, c, d, flip) => { if (a < 0 || b < 0 || c < 0 || d < 0) return; if (flip) idx.push(a, c, b, a, d, c); else idx.push(a, b, c, a, c, d); };
    for (let k = 1; k < nz - 1; k++) for (let j = 1; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) { const a = F[at(i, j, k)] < 0;
      if (a !== F[at(i + 1, j, k)] < 0) quad(id[at(i, j - 1, k - 1)], id[at(i, j, k - 1)], id[at(i, j, k)], id[at(i, j - 1, k)], !a);
      if (a !== F[at(i, j + 1, k)] < 0) quad(id[at(i - 1, j, k - 1)], id[at(i - 1, j, k)], id[at(i, j, k)], id[at(i, j, k - 1)], !a);
      if (a !== F[at(i, j, k + 1)] < 0) quad(id[at(i - 1, j - 1, k)], id[at(i, j - 1, k)], id[at(i, j, k)], id[at(i - 1, j, k)], !a); }
    const g = new T.BufferGeometry(), nor = new Float32Array(pos.length), e = .0006;
    for (let i = 0; i < pos.length; i += 3) { const x = pos[i], y = pos[i + 1], z = pos[i + 2], a = sd(x + e, y, z) - sd(x - e, y, z), b = sd(x, y + e, z) - sd(x, y - e, z), c = sd(x, y, z + e) - sd(x, y, z - e), l = R3(a, b, c) || 1; nor[i] = a / l; nor[i + 1] = b / l; nor[i + 2] = c / l; }
    g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new T.BufferAttribute(nor, 3)); g.setIndex(idx); return g;
  }
  const HG = {};
  function hand(m, name, left, col) {
    const g = HG[name] || (HG[name] = handGeo(name)), k = m.hk || 1;
    const G = new T.Group(), skin = new T.MeshToonMaterial({ gradientMap: ramp, color: new T.Color().setRGB(col[0] / 255, col[1] / 255, col[2] / 255, T.SRGBColorSpace), side: T.DoubleSide });
    const line = new T.MeshBasicMaterial({ color: new T.Color('#7a4a33'), side: T.BackSide });
    line.onBeforeCompile = s => { s.vertexShader = s.vertexShader.replace('#include <begin_vertex>', 'vec3 transformed = position + normal * .00085;'); };
    const a = new T.Mesh(g, skin), b = new T.Mesh(g, line); a.frustumCulled = b.frustumCulled = false; G.add(a, b); G.userData = { k, left }; G.scale.set(left ? -k : k, k, k); return G;
  }
  let SG = null;
  function stub(h) {
    if (!SG) { const p = [], n = [], ix = [], N = 28, R = [[-.034, .0122], [-.012, .0124], [-.002, .0126], [.004, .0118], [.0085, .0090], [.0112, .0050], [.0122, .0002]]; R.forEach(([y, r], j) => { for (let i = 0; i <= N; i++) { const a = i / N * Math.PI * 2; p.push(Math.sin(a) * r, y, Math.cos(a) * r * .92); const ny = j < 3 ? 0 : (j - 2) / 4, q = Math.sqrt(1 - Math.min(1, ny * ny)); n.push(Math.sin(a) * q, ny, Math.cos(a) * q); } }); for (let j = 0; j < R.length - 1; j++) for (let i = 0; i < N; i++) { const a = j * (N + 1) + i, b = a + N + 1; ix.push(a, a + 1, b, a + 1, b + 1, b); } SG = new T.BufferGeometry(); SG.setAttribute('position', new T.Float32BufferAttribute(p, 3)); SG.setAttribute('normal', new T.Float32BufferAttribute(n, 3)); SG.setIndex(ix); }
    const G = new T.Group(); G.add(new T.Mesh(SG, h.children[0].material.clone()), new T.Mesh(SG, h.children[1].material.clone())); G.children[1].material.onBeforeCompile = h.children[1].material.onBeforeCompile; G.children.forEach(x => { x.frustumCulled = false; }); return G;
  }

  // ---- 脸部表情印图 ----
  const FS = .16, FP = 1200;
  function faceTex(m, C, o) {
    const key = JSON.stringify(o); m.faces = m.faces || {}; if (m.faces[key]) return m.faces[key];
    const cv = document.createElement('canvas'); cv.width = cv.height = FP; const g = cv.getContext('2d'), k = FP / FS, cy = (C.mouth[1] + C.eyes[0][1]) / 2, X = x => (x - C.fx) * k + FP / 2, Y = y => FP / 2 - (y - cy) * k;
    const css = c => 'rgb(' + c.map(Math.round).join() + ')', mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t), at = (x, y) => (m.texAt(x, y) || { c: m.skin }).c, avg = L => L.reduce((a, c) => a.map((v, i) => v + c[i] / L.length), [0, 0, 0]);
    const soft = (x, y, rx, ry, col, hard) => { g.save(); g.translate(X(x), Y(y)); g.scale(rx * k, ry * k); const G = g.createRadialGradient(0, 0, 0, 0, 0, 1), c = col.map(Math.round).join(); G.addColorStop(0, 'rgba(' + c + ',1)'); G.addColorStop(hard || .72, 'rgba(' + c + ',1)'); G.addColorStop(1, 'rgba(' + c + ',0)'); g.fillStyle = G; g.fillRect(-1, -1, 2, 2); g.restore(); };
    const [mx, my, mw] = C.mouth, dark = m.ink || [92, 48, 38];
    if (o.mouth) {
      const st = C.stache, sk = avg([at(mx - mw * .75, my + .001), at(mx + mw * .75, my + .001), at(mx - mw * .3, my + (st ? -.001 : .008)), at(mx + mw * .3, my - .008)]), base = st ? m.skin : sk;
      const S = { a: [.52, .0105, .12], b: [.68, .0185, .18], o: [.42, .0150, .02], s: [.98, .0165, .30] }[o.mouth], w = mw * S[0] * (st ? 1.12 : 1), h = S[1] * (st ? .72 : 1) * Math.min(1.25, mw / .036) * (C.er[1] > .02 ? 1.08 : 1), sm = S[2] * mw * .22;
      if (!st) soft(mx, my - h * .10, mw * .80, Math.max(.0085, h * .74), base, .70);
      const x0 = X(mx - w / 2), x1 = X(mx + w / 2), yt = Y(my + (st ? .0005 : h * .42)), yb = Y(my + (st ? .0005 : h * .42) - h), dy = sm * k, c = X(mx), shape = new Path2D();
      if (o.mouth === 'o') shape.ellipse(c, (yt + yb) / 2, (x1 - x0) / 2, (yb - yt) / 2, 0, 0, 7); else { shape.moveTo(x0, yt - dy); shape.quadraticCurveTo(c, yt + dy * .9, x1, yt - dy); shape.bezierCurveTo(x1 - (x1 - c) * .10, yb - (yb - yt) * .10, c + (x1 - c) * .55, yb, c, yb); shape.bezierCurveTo(c - (x1 - c) * .55, yb, x0 + (c - x0) * .10, yb - (yb - yt) * .10, x0, yt - dy); shape.closePath(); }
      g.save(); g.clip(shape); g.fillStyle = '#8e3b39'; g.fillRect(0, 0, FP, FP); g.fillStyle = '#e58079'; g.beginPath(); g.ellipse(c, yb + (yb - yt) * .10, (x1 - x0) * .34, (yb - yt) * .46, 0, 0, 7); g.fill();
      if (o.mouth !== 'o' && o.mouth !== 'a') { g.fillStyle = '#fffaf2'; g.beginPath(); g.moveTo(x0, yt - dy - 9); g.lineTo(x1, yt - dy - 9); g.lineTo(x1, yt - dy); g.quadraticCurveTo(c, yt + dy * .9 + (yb - yt) * .30, x0, yt - dy); g.fill(); } g.restore();
      g.strokeStyle = css(dark); g.lineWidth = .0012 * k; g.lineJoin = 'round'; g.stroke(shape);
    }
    if (o.eyes) for (const [ex, ey] of C.eyes) {
      const [rx, ry] = C.er, out = ex < C.fx ? -1 : 1, sk = avg([at(ex, ey - ry * 1.45), at(ex - out * rx * 1.35, ey - ry * .2), at(ex + out * rx * .6, ey - ry * 1.4)].filter(c => Math.abs(c[0] - m.skin[0]) + Math.abs(c[1] - m.skin[1]) + Math.abs(c[2] - m.skin[2]) < 46).concat([m.skin]));
      soft(ex, ey, rx * 1.16, ry * 1.20, sk, .80);
      g.strokeStyle = css(mix(m.lash || [58, 40, 36], sk, .06)); g.lineCap = 'round'; g.lineWidth = Math.max(.0021, ry * .17) * k; g.beginPath();
      const yy = ey - ry * (o.eyes === 'happy' ? .22 : .38), b = ry * (o.eyes === 'happy' ? -1.0 : .62) * k; g.moveTo(X(ex - rx * .86), Y(yy)); g.quadraticCurveTo(X(ex), Y(yy) + b, X(ex + rx * .86), Y(yy)); g.stroke();
    }
    const t = new T.CanvasTexture(cv); t.premultiplyAlpha = true; t.generateMipmaps = true; return m.faces[key] = { t, box: [C.fx, cy, -.02, FS] };
  }
  function skinOf(m, C) { const my = C.mouth[1], ey = C.eyes[0][1], L = []; for (const e of C.eyes) for (const t of [.45, .55, .65]) for (const d of [-.006, 0, .006]) { const q = m.texAt(e[0] * .85 + d, ey + (my - ey) * t); if (q) L.push(q.c); } L.sort((a, b) => (a[0] + a[1] + a[2]) - (b[0] + b[1] + b[2])); return L[Math.floor(L.length * .6)] || [235, 198, 170]; }
  // 模型自带的表情：开一种、别的关掉；jaw 见 CAST_FACE.polly
  function own(m, C, pn) {
    const D = m.mesh.morphTargetDictionary, I = m.mesh.morphTargetInfluences; if (!D || !I) return false;
    const k = C.own && pn ? C.own[pn] : '', J = C.jaw && pn && C.jaw[pn]; I.fill(0); if (k) { if (!(k in D)) throw new Error(m.id + ' 没有表情 ' + k); I[D[k]] = 1; }
    if (J) { m.u.uJaw.value.set(J[0], J[1], J[2], J[3] / m.mesh.getWorldScale(V3()).y); m.u.uJawX.value.set(C.mouth[0], J[4]); } else m.u.uJaw.value.w = 0;
    return !!C.own;
  }
  function face(m, C, o) { const u = m.u; if (!o || (!o.mouth && !o.eyes)) { u.uFace.value = blank; return; } const f = faceTex(m, C, o); u.uFace.value = f.t; u.uFB.value.set(...f.box); }

  const hands = new T.Group(); scene.add(hands);
  const ft = (a, b) => Q().setFromUnitVectors(a.clone().normalize(), b.clone().normalize());

  function posesFor(m, C) {
    const r = m.rest, sx = Math.abs(r.uarmR.x), sy = r.uarmR.y, arm = r.uarmR.distanceTo(r.farmR) + r.farmR.distanceTo(r.handR), k = arm / .305, ey = (C.mouth[1] + C.eyes[0][1]) / 2, ex = C.ear, fz = C.front || 0;   // elbow：手放在耳边时胳膊肘朝哪（袖子在肘弯里折出黑缝的人换个方向）； front：衣服厚（马甲口袋）的人，两手叠在身前时往前多少
    const at = (x, y, z) => [sx + x * k, sy + y * k, z * k];
    const down = { u: [.17, -1, -.02], f: [.08, -1, .14], fd: [.02, -1, .10], pn: [-1, .02, .12], h: 'relax' };
    const near = [.35, -1, -.15];
    return {
      idle:     { R: down, L: down },
      talk1:    { R: { at: at(.078, -.108, .085), el: near, fd: [.24, 1, .05], pn: [-.55, .12, .85], h: 'flat' }, L: down },
      talk2:    { R: { at: at(.098, -.140, .075), el: near, fd: [.62, .80, .10], pn: [-.35, .30, .85], h: 'flat' }, L: { at: at(.092, -.150, .085), el: near, fd: [.55, .85, .10], pn: [-.35, .28, .85], h: 'flat' } },
      listen:   { R: { at: [Math.max(ex + .022, sx + .012), ey - .052, .012], el: C.elbow || [.42, -1, .75], fd: [-.06, 1, -.05], pn: [-.50, 0, .85], h: 'cup' }, L: down },
      wait:     { R: { at: [.034, sy - .262 * k, .112 + fz], el: [1, -.6, -.2 + fz * 14], fd: [-.95, -.42, .10], pn: [.05, -.25, -1], h: 'relax' }, L: { at: [.026, sy - .255 * k, .092 + fz], el: [1, -.6, -.2 + fz * 14], fd: [-.95, -.40, .05], pn: [.05, -.25, -1], h: 'relax' } },
      ask:      { R: { at: at(.120, -.165, .060), el: near, fd: [.95, .34, .12], pn: [-.20, .60, .80], h: 'flat' }, L: { at: at(.120, -.165, .060), el: near, fd: [.95, .34, .12], pn: [-.20, .60, .80], h: 'flat' } },
      wave:     { R: { at: [Math.max(ex + .062, sx + .092), sy + .006 * k, .062], el: [.45, -1, -.05], fd: [.30, 1, 0], pn: [-.10, 0, 1], h: 'open' }, L: down },
      hold:     { R: { at: at(.058, -.062, .090), el: near, fd: [-.05, 1, .10], pn: [-.70, 0, .70], h: 'hold' }, L: down },
      holdBack: { R: { at: at(.125, -.018, .048), el: [.58, -1, -.12], fd: [.22, 1, .08], pn: [-.55, 0, .82], h: 'hold' }, L: down },
      happy:    { R: { at: at(.072, -.020, .070), el: near, fd: [-.05, 1, .06], pn: [-.35, 0, .95], h: 'hold' }, L: { at: at(.072, -.020, .070), el: near, fd: [-.05, 1, .06], pn: [-.35, 0, .95], h: 'hold' } },
    };
  }

  function pose(m, P) {
    const B = m.B, r = m.rest, eul = (n, a) => B[n].quaternion.setFromEuler(new T.Euler(...(a || [0, 0, 0])));
    for (const n in B) B[n].quaternion.identity();
    eul('hips', P.hips); eul('chest', P.chest); eul('head', P.head);
    m.inst.pivot.rotation.y = (P.yaw || 0) * Math.PI / 180; m.inst.root.scale.setScalar(1 / m.h);
    while (hands.children.length) { const c = hands.children.pop(); c.children.forEach(x => x.material.dispose()); }
    const K = [];
    for (const s of ['R', 'L']) {
      const A = P[s]; if (!A) continue; const sg = s === 'R' ? -1 : 1;
      const S = r['uarm' + s], Lu = r['farm' + s].clone().sub(S), Lf = r['hand' + s].clone().sub(r['farm' + s]), a = Lu.length(), b = Lf.length();
      let dU, dF;
      if (A.at) {
        const X = V3(A.at[0] * sg, A.at[1], A.at[2]), D = X.clone().sub(S); let d = Math.min(D.length(), (a + b) * .995); d = Math.max(d, Math.abs(a - b) + .02); const u = D.clone().normalize(), pole = V3(A.el[0] * sg, A.el[1], A.el[2]), w = pole.sub(u.clone().multiplyScalar(pole.dot(u))).normalize();
        const ca = (a * a + d * d - b * b) / (2 * a * d), h = Math.sqrt(Math.max(0, 1 - ca * ca)); dU = u.clone().multiplyScalar(ca).add(w.multiplyScalar(h)); dF = S.clone().add(u.multiplyScalar(d)).sub(S.clone().add(dU.clone().multiplyScalar(a))).normalize();
      } else { dU = V3(A.u[0] * sg, A.u[1], A.u[2]).normalize(); dF = V3(A.f[0] * sg, A.f[1], A.f[2]).normalize(); }
      const qU = ft(Lu, dU), wF = ft(Lf.clone().applyQuaternion(qU), dF).multiply(qU);
      B['uarm' + s].quaternion.copy(qU); B['farm' + s].quaternion.copy(qU.clone().invert().multiply(wF));
      K.push({ s, sg, A, dF });
    }
    m.inst.root.updateMatrixWorld(true); m.mesh.skeleton.update();
    const handPos = {};
    for (const k of K) {
      const W = V3().setFromMatrixPosition(m.B['hand' + k.s].matrixWorld), cq = Q(); m.B.chest.getWorldQuaternion(cq);
      const fd = k.A.fd ? V3(k.A.fd[0] * k.sg, k.A.fd[1], k.A.fd[2]).normalize() : k.dF.clone(), pn = V3(k.A.pn[0] * k.sg, k.A.pn[1], k.A.pn[2]); pn.sub(fd.clone().multiplyScalar(pn.dot(fd))).normalize();
      const xx = fd.clone().cross(pn).normalize(), mx = new T.Matrix4().makeBasis(xx, fd, pn), h = hand(m, k.A.h || 'relax', k.s === 'L', m.skin || [240, 200, 170]);
      h.quaternion.setFromRotationMatrix(mx).premultiply(cq); h.position.copy(W); h.name = k.s; hands.add(h);
      const grip = V3(0, 0.042, 0.012).applyQuaternion(h.quaternion).add(h.position);
      handPos[k.s] = grip;
      const st = stub(h), dw = k.dF.clone().applyQuaternion(cq); st.quaternion.setFromUnitVectors(V3(0, 1, 0), dw); st.position.copy(h.position); st.scale.setScalar(m.hk || 1); hands.add(st);
    }
    scene.updateMatrixWorld(true);
    return handPos;
  }

  function proj(v) {
    const p = v.clone().project(cam);
    return [+(p.x * .5 + .5).toFixed(4), +(.5 - p.y * .5).toFixed(4)];
  }

  function shot(m, C, o, handPos, yawDeg) {
    const W = o.w * o.ss, H = o.h * o.ss;
    renderer.setSize(W, H, false);
    scene.add(m.inst.root);
    cam.aspect = W / H; cam.near = .2;
    cam.position.set(o.cx, o.cy, o.half / Math.tan(cam.fov * Math.PI / 360));
    cam.rotation.set(0, 0, 0); cam.updateProjectionMatrix(); cam.updateMatrixWorld(true);
    m.u.uPart.value = 0; hands.visible = true;
    renderer.render(scene, cam);
    // 投影真实 3D 坐标到图上的 0..1 比例，给 mouthPoint / handPoint / faceBox 用
    const yr = (yawDeg || 0) * Math.PI / 180;
    const rotY = (x, y, z) => V3(x * Math.cos(yr) + z * Math.sin(yr), y, -x * Math.sin(yr) + z * Math.cos(yr));
    const mp = proj(rotY(C.mouth[0], C.mouth[1], 0.075));
    const topP = proj(rotY(C.fx, m.maxHeadY, 0));
    const chinY = C.mouth[1] - 0.036;
    const chinP = proj(rotY(C.fx, chinY, 0.06));
    const earL = proj(rotY(C.fx - C.ear * 1.15, C.eyes[0][1], 0));
    const earR = proj(rotY(C.fx + C.ear * 1.15, C.eyes[0][1], 0));
    const hp = handPos && handPos.R ? proj(handPos.R) : [0.35, 0.62];
    const x0 = Math.min(earL[0], earR[0]), x1 = Math.max(earL[0], earR[0]);
    const y0 = Math.max(0, topP[1]), y1 = Math.min(1, chinP[1]);
    scene.remove(m.inst.root);
    // 左右两边碰到图边没有（手指头被切掉）：碰到的由外面把手往里收一点再拍
    const ec = document.createElement('canvas'); ec.width = 8; ec.height = H; const eg = ec.getContext('2d');
    eg.drawImage(renderer.domElement, 0, 0, 4, H, 0, 0, 4, H); eg.drawImage(renderer.domElement, W - 4, 0, 4, H, 4, 0, 4, H);
    const ed = eg.getImageData(0, 0, 8, H).data; let cut = 0; for (let i = 3; i < ed.length; i += 4) if (ed[i] > 60) cut++;
    return {
      cut,
      png: renderer.domElement.toDataURL('image/png'),
      anchor: {
        m: mp,
        h: hp,
        f: [+x0.toFixed(4), +y0.toFixed(4), +(x1 - x0).toFixed(4), +(y1 - y0).toFixed(4)],
        top: +y0.toFixed(4),
        r: +((y1 - y0) * 0.48).toFixed(4),
      },
    };
  }

  // ---- 3D 道具拍图 ----
  function propScene(name) {
    const g = new T.Group();
    const vmat = () => new T.MeshToonMaterial({ vertexColors: true, gradientMap: ramp, side: T.DoubleSide });
    const cmat = hex => new T.MeshToonMaterial({ color: hex, gradientMap: ramp, side: T.DoubleSide });
    const addMesh = (geo, mat) => { const me = new T.Mesh(geo, mat); g.add(me); return me; };
    if (name === 'honey' || name === 'shell') {
      const geo = EchoProps3D.item(name, 1);
      addMesh(geo, vmat());
    } else if (name === 'coins') {
      const geo = EchoProps3D.item('coin', 1);
      const pts = [[0, 0, 0, 0], [0.16, 0.04, 0.05, 0.2], [-0.14, 0.08, 0.06, -0.25], [0.04, 0.14, -0.04, 0.1]];
      pts.forEach(([x, y, z, rz]) => {
        const m = new T.Mesh(geo, vmat());
        m.position.set(x, y, z); m.rotation.set(0.25, 0.4, rz);
        g.add(m);
      });
    } else if (name === 'books' || name === 'stall' || name === 'paints') {
      addMesh(EchoProps3D.geo(name, 1), vmat());
    } else if (name === 'potion') {
      addMesh(EchoProps3D.geo('flask', 1), vmat());
    } else if (name === 'tea') {
      // 薄荷茶杯 + 托盘 + 绿叶
      addMesh(new T.CylinderGeometry(0.32, 0.22, 0.04, 24), cmat(0xfaf3e0)).position.set(0, 0.02, 0);
      addMesh(new T.CylinderGeometry(0.21, 0.15, 0.26, 24), cmat(0xfffaf0)).position.set(0, 0.16, 0);
      addMesh(new T.CylinderGeometry(0.185, 0.185, 0.02, 20), cmat(0x7ec97a)).position.set(0, 0.27, 0);
      const hdl = addMesh(new T.TorusGeometry(0.085, 0.024, 12, 20, Math.PI * 1.4), cmat(0xf3dfbe));
      hdl.position.set(0.20, 0.17, 0); hdl.rotation.z = -Math.PI * 0.7;
      const leaf = addMesh(new T.SphereGeometry(0.055, 12, 10), cmat(0x429b4a));
      leaf.scale.set(1.3, 0.35, 0.8); leaf.position.set(-0.02, 0.295, 0.02); leaf.rotation.y = 0.4;
      const band = addMesh(new T.CylinderGeometry(0.205, 0.195, 0.04, 24), cmat(0x47903f));
      band.position.set(0, 0.22, 0);
    } else if (name === 'rod') {
      // 木钓竿 + 软木把手 + 鱼线 + 红白浮标
      const pole = addMesh(new T.CylinderGeometry(0.012, 0.026, 1.35, 12), cmat(0xb87a43));
      pole.position.set(-0.12, 0.56, 0); pole.rotation.z = -0.52;
      const grip = addMesh(new T.CylinderGeometry(0.032, 0.032, 0.26, 12), cmat(0x7a4b25));
      grip.position.set(-0.41, 0.09, 0); grip.rotation.z = -0.52;
      const reel = addMesh(new T.CylinderGeometry(0.055, 0.055, 0.045, 16), cmat(0x4a7ea8));
      reel.rotation.x = Math.PI / 2; reel.position.set(-0.28, 0.24, 0.04);
      const line = addMesh(new T.CylinderGeometry(0.005, 0.005, 0.62, 8), cmat(0xfffaf0));
      line.position.set(0.21, 0.81, 0);
      const bobT = addMesh(new T.SphereGeometry(0.068, 16, 12, 0, Math.PI * 2, 0, Math.PI / 2), cmat(0xd94832));
      bobT.position.set(0.21, 0.48, 0);
      const bobB = addMesh(new T.SphereGeometry(0.068, 16, 12, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), cmat(0xfffaf0));
      bobB.position.set(0.21, 0.48, 0);
    } else if (name === 'shell-open') {
      // 打开的回声贝：上下两瓣贝壳 + 金色柔光珍珠
      const base = EchoProps3D.item('shell', 1);
      const bot = new T.Mesh(base, vmat()); bot.scale.set(1.2, 0.8, 1.2); bot.rotation.x = 0.25; g.add(bot);
      const top = new T.Mesh(base, vmat()); top.scale.set(1.18, 0.8, 1.18); top.position.set(0, 0.26, -0.14); top.rotation.x = -0.95; g.add(top);
      const pearl = addMesh(new T.SphereGeometry(0.16, 20, 16), cmat(0xffe79c));
      pearl.position.set(0, 0.22, 0.02);
    }
    return g;
  }

  function shotProp(name, size) {
    const W = size * 2, H = size * 2;
    renderer.setSize(W, H, false);
    const g = propScene(name);
    g.rotation.y = name === 'stall' ? -0.32 : name === 'rod' ? 0.15 : 0.35;
    scene.add(g);
    scene.updateMatrixWorld(true);
    // 游戏带的 three 是裁剪过的，没有 Box3：自己逐个顶点量
    const lo = V3(1e9, 1e9, 1e9), hi = V3(-1e9, -1e9, -1e9), pv = V3();
    g.traverse(o => {
      const at = o.geometry && o.geometry.attributes.position;
      if (!at) return;
      for (let i = 0; i < at.count; i++) {
        pv.set(at.getX(i), at.getY(i), at.getZ(i)).applyMatrix4(o.matrixWorld);
        lo.set(Math.min(lo.x, pv.x), Math.min(lo.y, pv.y), Math.min(lo.z, pv.z));
        hi.set(Math.max(hi.x, pv.x), Math.max(hi.y, pv.y), Math.max(hi.z, pv.z));
      }
    });
    const cen = V3((lo.x + hi.x) / 2, (lo.y + hi.y) / 2, (lo.z + hi.z) / 2), sz = V3(hi.x - lo.x, hi.y - lo.y, hi.z - lo.z);
    const rad = Math.max(sz.x, sz.y, sz.z) * 0.64;
    const pcam = new T.PerspectiveCamera(24, 1, 0.05, 50);
    const dist = rad / Math.tan(pcam.fov * Math.PI / 360);
    pcam.position.set(cen.x, cen.y + rad * 0.42, cen.z + dist * 1.08);
    pcam.lookAt(cen.x, cen.y, cen.z);
    pcam.updateProjectionMatrix();
    hands.visible = false;
    renderer.render(scene, pcam);
    const png = renderer.domElement.toDataURL('image/png');
    scene.remove(g);
    return png;
  }

  return window.PGx = { skinOf, face, own, model, posesFor, pose, shot, shotProp };
})();
`;

// -------------------- 起本地拍摄服务器 --------------------
function startServer() {
  const HTML = '<!doctype html><meta charset=utf-8><body style="margin:0;background:transparent">'
    + '<script src="/vendor/three.min.js"></script>'
    + '<script src="/people.js"></script>'
    + '<script>window.ECHO_BASE="/"</script>'
    + '<script src="/people3d.js"></script>'
    + '<script src="/props3d.js"></script>'
    + '<script src="/__people_page.js"></script>';
  return new Promise(res => {
    const s = http.createServer((q, r) => {
      const u = decodeURIComponent(q.url.split('?')[0]);
      if (u === '/__people.html') { r.writeHead(200, { 'Content-Type': MIME.html }); return r.end(HTML); }
      if (u === '/__people_page.js') { r.writeHead(200, { 'Content-Type': MIME.js }); return r.end(PEOPLE_PAGE_JS); }
      const f = path.join(ROOT, u === '/' ? 'index.html' : u);
      if (!f.startsWith(ROOT)) { r.writeHead(403); return r.end(); }
      fs.readFile(f, (e, buf) => {
        if (e) { r.writeHead(404); return r.end(); }
        if (u.endsWith('/world3d-open.js')) buf = Buffer.from(patchWorldOpen(buf.toString('utf8')));
        else if (u.endsWith('/world3d-in.js')) buf = Buffer.from(patchWorldIn(buf.toString('utf8')));
        r.writeHead(200, { 'Content-Type': MIME[path.extname(f).slice(1)] || 'application/octet-stream', 'Cache-Control': 'no-store' });
        r.end(buf);
      });
    }).listen(0, '127.0.0.1', () => res({ s, base: 'http://127.0.0.1:' + s.address().port }));
  });
}

function launchBrowser() {
  return chromium.launch({
    args: ['--use-angle=d3d11', '--ignore-gpu-blocklist', '--enable-gpu', '--autoplay-policy=no-user-gesture-required', '--force-color-profile=srgb', '--mute-audio'],
  });
}

// -------------------- 1. 拍人物立绘 --------------------
async function shootPeople(browser, base, filter) {
  fs.mkdirSync(OUT_PEOPLE, { recursive: true });
  const ctx = await browser.newContext({ viewport: { width: 1400, height: 1400 } });
  const p = await ctx.newPage();
  p.on('pageerror', e => console.error('  [people err]', e.message));
  await p.goto(base + '/__people.html');
  await p.evaluate(() => window.PG);

  const meta = fs.existsSync(META_FN) ? JSON.parse(fs.readFileSync(META_FN, 'utf8')) : {};
  const list = filter ? CAST_LIST.filter(c => filter.includes(c.who) || filter.includes(c.model)) : CAST_LIST;

  const NPC_POSES = [
    ['idle',   null],
    ['talk1',  { mouth: 'a' }],
    ['talk2',  { mouth: 'b' }],
    ['listen', null],
    ['wait',   null],
    ['ask',    { mouth: 'o' }],
    ['wave',   { mouth: 's' }],
    ['hold',   null],
    ['happy',  { mouth: 's', eyes: 'happy' }],
  ];
  const PLAYER_POSES = [
    ['idle',  null],
    ['hold',  null],
    ['wave',  { mouth: 's' }],
    ['happy', { mouth: 's', eyes: 'happy' }],
  ];

  const encJobs = [];
  for (const item of list) {
    const C = CAST_FACE[item.model];
    const rigOpt = RIG_FIX[item.model] || null;
    meta[item.who] = meta[item.who] || { model: item.model, role: item.role, f: {}, q: {}, b: {} }; meta[item.who].model = item.model;   // 换了模型，旧的名字别留着
    const views = item.role === 'npc'
      ? [
          { key: 'f', yaw: 0,   w: 460, h: 600, ss: 2, poses: NPC_POSES, prefix: item.who + '-' },
          { key: 'q', yaw: -18, w: 360, h: 470, ss: 2, poses: NPC_POSES, prefix: item.who + '-q-' },
        ]
      : [
          { key: 'f', yaw: 0,   w: 420, h: 550, ss: 2, poses: PLAYER_POSES, prefix: item.who + '-f-' },
          { key: 'b', yaw: 180, w: 420, h: 550, ss: 2, poses: PLAYER_POSES, prefix: item.who + '-b-' },
        ];

    if (PREVIEW && ONLY_POSES.length) views.forEach(v => { v.poses = v.poses.filter(q => ONLY_POSES.includes(q[0])); });
    for (const v of views) {
      const out = await p.evaluate(async ([modelId, faceCfg, rig, view]) => {
        const G = window.PGx;
        const m = await G.model(modelId, rig, faceCfg);
        if (!m.skin) m.skin = G.skinOf(m, faceCfg);
        const P = G.posesFor(m, faceCfg);
        const res = [];
        for (const [pn, expr] of view.poses) {
          const poseKey = (view.key === 'b' && pn === 'hold') ? 'holdBack' : pn;
          G.face(m, faceCfg, view.key === 'b' || G.own(m, faceCfg, pn) ? null : expr);
          let s = null;
          for (let k = 0; k < 14; k++) {   // 手碰到图边：手往身子这边收、手指往上竖一点，再拍一次（最多收十几回）
            const q = Object.assign({ yaw: view.yaw }, P[poseKey]), f = 1 - k * .045;
            if (k) for (const sd of ['R', 'L']) if (q[sd] && q[sd].at) q[sd] = Object.assign({}, q[sd], { at: [q[sd].at[0] * f, q[sd].at[1], q[sd].at[2] + k * .003], fd: [q[sd].fd[0] * f, q[sd].fd[1] + k * .04, q[sd].fd[2]] });
            const handPos = G.pose(m, q);
            s = G.shot(m, faceCfg, { w: view.w, h: view.h, ss: view.ss, cx: 0, cy: 0.70, half: 0.33 }, handPos, view.yaw);
            if (!s.cut) break;
          }
          res.push({ pn, png: s.png, anchor: s.anchor });
        }
        return res;
      }, [item.model, C, rigOpt, v]);

      for (const r of out) {
        if (PREVIEW) { fs.mkdirSync(PREVIEW, { recursive: true }); fs.writeFileSync(path.join(PREVIEW, v.prefix + r.pn + '.png'), Buffer.from(r.png.split(',')[1], 'base64')); continue; }
        const tmpPng = path.join(OUT_PEOPLE, '_' + v.prefix + r.pn + '.png');
        const dstWebp = path.join(OUT_PEOPLE, v.prefix + r.pn + '.webp');
        fs.writeFileSync(tmpPng, Buffer.from(r.png.split(',')[1], 'base64'));
        encJobs.push({ src: tmpPng, dst: dstWebp, w: v.w, h: v.h, q: 84, alpha: true, rm: true });
        meta[item.who][v.key][r.pn] = r.anchor;
      }
    }
    console.log('  [people]', item.who, '(' + item.model + ') ok');
  }
  if (!PREVIEW) { LATER.push(...encJobs); fs.writeFileSync(META_FN, JSON.stringify(meta, null, 2)); }
  await ctx.close();
}

// -------------------- 2. 拍小道具 --------------------
async function shootProps(browser, base, filter) {
  fs.mkdirSync(OUT_PLATES, { recursive: true });
  const ctx = await browser.newContext({ viewport: { width: 800, height: 800 } });
  const p = await ctx.newPage();
  await p.goto(base + '/__people.html');
  await p.evaluate(() => window.PG);
  const list = filter ? PROPS.filter(k => filter.includes(k)) : PROPS;
  const encJobs = [];
  for (const name of list) {
    const png = await p.evaluate(n => window.PGx.shotProp(n, 240), name);
    const tmpPng = path.join(OUT_PLATES, '_prop-' + name + '.png');
    const dstWebp = path.join(OUT_PLATES, 'prop-' + name + '.webp');
    fs.writeFileSync(tmpPng, Buffer.from(png.split(',')[1], 'base64'));
    encJobs.push({ src: tmpPng, dst: dstWebp, w: 240, h: 240, q: 84, alpha: true, rm: true });
    console.log('  [prop]', name, 'ok');
  }
  encodeBatch(encJobs);
  await ctx.close();
}

// -------------------- 3. 拍地方底图（户外 world3d-open.js + 室内 world3d.js） --------------------
const SAVE = {
  seenIntro: true, coins: 500, micCheck: 1,
  settings: { tts: 'online', mode: 'self', gfx: 'high', sfx: false, gate: false, music: 'off' },
  player: { gender: 'boy', name: 'Leo' },
  mon: { v: 2, box: [{ uid: 'm1', sp: 'emberpup', lv: 12, xp: 0 }], team: ['m1'], dex: { emberpup: 'caught' }, balls: 10, potions: 10, bag: {}, badges: {} },
  world: {
    v: 3, started: true, map: 't0', x: 14, y: 9, dir: 'up', visited: { 0: 1, 1: 1 },
    flags: Object.assign(
      { 's:intro': 1, 's:mom': 1, 's:starter': 1, 's:rival1': 1, 's:expshare': 1, qtip: 1 },
      Object.fromEntries([...Array(13).keys()].map(i => ['s:ch' + i, 1])
        .concat(['rival2', 'rival3', 'rival4', 'rival5', 'kai_final', 'w11in', 'z1intro', 'z1kai', 'f3in', 'f4in', 'c5intro', 'c7intro', 'a9in', 'f2call', 'c6call'].map(k => ['s:' + k, 1])))
    ),
    daily: {}, repel: 99999,
  },
};

async function openWorldPage(browser, base, vpW, vpH) {
  const ctx = await browser.newContext({ viewport: { width: vpW, height: vpH }, deviceScaleFactor: 2 });
  const p = await ctx.newPage();
  p.on('pageerror', e => console.error('  [world err]', e.message.slice(0, 260)));
  await p.goto(base + '/tools/perf/blank.html');
  await p.evaluate(sv => localStorage.setItem('echo-island-v1', JSON.stringify(sv)), SAVE);
  await p.goto(base + '/index.html?look=new&teach=0');
  await p.waitForSelector('[data-act=wEnter]', { timeout: 60000 });
  await p.click('[data-act=wEnter]');
  await p.waitForFunction(() => {
    try { const d = EchoWorld._debug(); return d.R && d.M && d.R.info && d.R.info().render.frame > 2; }
    catch (_) { return false; }
  }, null, { timeout: 60000 });
  await p.addStyleTag({ content: 'body.shot #world > *:not(#w-view):not(canvas), body.shot #world [id^=w-]:not(#w-view), body.shot .toast, body.shot #toast, body.shot .modal, body.shot #w-dlg { visibility: hidden !important } body.shot #w-view, body.shot #w-view canvas { visibility: visible !important }' });
  await p.evaluate(() => document.body.classList.add('shot'));
  return { ctx, p };
}

async function shootPlaces(browser, base, filter) {
  fs.mkdirSync(OUT_PLATES, { recursive: true });
  const list = filter ? PLACES.filter(pl => filter.includes(pl.id)) : PLACES;
  const encJobs = [];

  for (const sz of SIZES) {
    console.log('  [places] 打开视口', sz.tag, sz.vpW + 'x' + sz.vpH);
    const { ctx, p } = await openWorldPage(browser, base, sz.vpW, sz.vpH);
    let curMap = 't0';

    for (const pl of list) {
      const lights = pl.eve ? ['day', 'eve'] : ['day'];
      if (pl.map !== curMap) {
        await p.evaluate(id => EchoWorld._debug().goMap(id, 'start'), pl.map);
        await p.waitForFunction(id => EchoWorld._debug().M.id === id, pl.map, { timeout: 20000 }).catch(() => {});
        await p.waitForTimeout(900);
        curMap = pl.map;
      }

      for (const light of lights) {
        await p.evaluate(([pl, light, szTag, SKY_DAY, SKY_EVE]) => {
          const d = EchoWorld._debug();
          // 移开所有 NPC 和主角，避免入镜或触发对话
          d.M.npcs.forEach(n => { n.sight = 0; });
          const tx = Math.max(1, Math.min(d.M.W - 2, Math.round(pl.cam[0])));
          const tz = Math.max(1, Math.min(d.M.H - 2, Math.round(pl.cam[2])));
          d.PL.x = d.PL.fx = tx; d.PL.y = d.PL.fy = tz; d.PL.moving = false;
          d.FL.x = d.FL.fx = tx; d.FL.y = d.FL.fy = tz;

          const sky = light === 'eve' ? SKY_EVE : SKY_DAY;
          // 不同宽高比略微微调视角与抬高，保证上方约 45% 为干净的天空
          const fovAdj = szTag === 'w' ? pl.fov - 6 : szTag === 't' ? pl.fov - 2 : pl.fov;
          const liftY = szTag === 'w' ? 0.15 : szTag === 't' ? 0.10 : 0.28;

          if (!pl.indoor) {
            window.__CAMIN = null;
            window.__CAM = o => {
              const { camera, L } = o;
              const [cx, cy, cz] = pl.cam, [lx, ly, lz] = pl.look;
              const g = pl.abs ? 0 : L.ground(cx, cz);
              const g2 = pl.abs ? 0 : L.ground(lx, lz);
              camera.position.set(cx, g + cy, cz);
              const dx = lx - cx, dy = (g2 + ly + liftY) - (g + cy), dz = lz - cz;
              camera.rotation.set(Math.atan2(dy, Math.hypot(dx, dz)), Math.atan2(-dx, -dz), 0);
              if (camera.fov !== fovAdj) { camera.fov = fovAdj; camera.updateProjectionMatrix(); }
              camera.clearViewOffset();
            };
            window.__PRE = o => {
              const { U, player, spriteList, skyMat, sun, hemi, fol, blobs } = o;
              if (U.uHole) U.uHole.value.set(-9999, -9999, 1, 0);
              if (U.uNear) U.uNear.value = pl.gate ? 0 : 1.4;
              if (U.uNearP) U.uNearP.value = 0;
              if (player && player.root) player.root.visible = false;
              if (fol && fol.root) fol.root.visible = false;
              if (blobs) blobs.visible = false;
              spriteList.forEach(sp => {
                if (sp.root) sp.root.visible = false;
                ['alert', 'quest', 'shadow2'].forEach(k => { if (sp[k]) sp[k].visible = false; });
              });
              if (skyMat && skyMat.uniforms) {
                skyMat.uniforms.uZen.value.set(sky[0]);
                skyMat.uniforms.uMid.value.set(sky[1]);
                skyMat.uniforms.uLow.value.set(sky[2]);
              }
              if (light === 'eve') {
                if (sun) { sun.color.set('#ffbc7a'); sun.intensity = 1.95; }
                if (hemi) { hemi.color.set('#ffd9b3'); hemi.groundColor.set('#967c6a'); }
              } else {
                if (sun) { sun.color.set('#fff3db'); sun.intensity = 2.05; }
                if (hemi) { hemi.color.set('#e6f3ff'); hemi.groundColor.set('#87ab72'); }
              }
            };
          } else {
            // 室内：world3d-in.js。镜头放到屋里、和人一样高；墙顶化进亮的屋顶色（平常是化进黑里）；人、主角、道具、提示都不入镜
            window.__CAM = null; window.__PRE = null;
            window.__CAMIN = o => {
              const { camera, renderer, U, C, player, fol, spriteList, pickS, hintS, sun, hemi } = o;
              const [cx, cy, cz] = pl.cam, [lx, ly, lz] = pl.look;
              camera.position.set(cx, cy, cz);
              camera.rotation.set(Math.atan2(ly + liftY - cy, Math.hypot(lx - cx, lz - cz)), Math.atan2(-(lx - cx), -(lz - cz)), 0);
              camera.near = .15; camera.fov = fovAdj; camera.updateProjectionMatrix(); camera.updateMatrixWorld();
              if (U.uHole) U.uHole.value.set(-9999, -9999, 1, 0);
              const top = C(light === 'eve' ? '#e9c49c' : (pl.skyTop || '#f5ece0'));
              renderer.setClearColor(top, 0); U.uFogC.value.copy(top); U.uFogP.value.set(60, 70, 0);
              player.root.visible = false; fol.root.visible = false; hintS.visible = false;
              spriteList.forEach(sp => { sp.root.visible = false; }); pickS.forEach(sp => { sp.o.visible = false; });
              o.scene.traverse(x => { if (x.isInstancedMesh && x.renderOrder === 1 && x.instanceMatrix.count === 96) x.visible = false; });
              if (sun) sun.color.set(light === 'eve' ? '#ffc080' : '#fff1d8');
              if (hemi) hemi.color.set(light === 'eve' ? '#ffd9b0' : '#ffffff');
            };
          }
        }, [pl, light, sz.tag, SKY_DAY, SKY_EVE]);

        await p.waitForTimeout(420);
        const fname = pl.id + '-' + light + '-' + sz.tag;
        const tmpPng = path.join(OUT_PLATES, '_' + fname + '.png');
        const dstWebp = path.join(OUT_PLATES, fname + '.webp');
        await p.screenshot({ path: tmpPng });
        encJobs.push({ src: tmpPng, dst: dstWebp, w: sz.outW, h: sz.outH, q: 82, maxKB: sz.maxKB, alpha: false, rm: true });
        console.log('    shot', fname);
      }
    }
    await ctx.close();
  }
  encodeBatch(encJobs);
}

// -------------------- 4. 嘴和手的位置写进 teach/stage.js（一个人一行） --------------------
function writeMeta() {
  const meta = JSON.parse(fs.readFileSync(META_FN, 'utf8'));
  const rows = Object.keys(meta).map(who => {
    const rec = { model: meta[who].model };
    for (const v of ['f', 'q', 'b']) {
      const P = meta[who][v], k = Object.keys(P || {});
      if (!k.length) continue;
      const one = P.idle || P[k[0]];
      rec[v] = { m: one.m, f: one.f, top: one.top, r: one.r, h: Object.fromEntries(k.map(p => [p, P[p].h.map(n => +n.toFixed(3))])) };
    }
    return '    ' + who + ': ' + JSON.stringify(rec) + ',';
  });
  const fn = path.join(ROOT, 'teach', 'stage.js'), src = fs.readFileSync(fn, 'utf8');
  const re = /(\/\*__META_START__\*\/)[\s\S]*?(\/\*__META_END__\*\/)/;
  if (!re.test(src)) throw new Error('teach/stage.js 找不到 META 的位置');
  fs.writeFileSync(fn, src.replace(re, (m, a, b) => a + ['', '  const META = {', ...rows, '  };', '  '].join(src.includes('\r\n') ? '\r\n' : '\n') + b));   // 换行跟着文件走
  console.log('teach/stage.js 的 META：' + rows.length + ' 个人');
}

// -------------------- 入口 --------------------
(async () => {
  const mode = process.argv[2] || 'all';
  if (mode === 'meta') return writeMeta();
  const filter = process.argv[3] ? process.argv[3].split(',').map(s => s.trim()).filter(Boolean) : null;
  const { s, base } = await startServer();
  const browser = await launchBrowser();
  try {
    if (mode === 'all' || mode === 'people') { await shootPeople(browser, base, filter); if (!PREVIEW) writeMeta(); }
    if (mode === 'all' || mode === 'props')  await shootProps(browser, base, filter);
    if (mode === 'all' || mode === 'places') await shootPlaces(browser, base, filter);
  } finally {
    await browser.close();
    s.close();
  }
  encodeBatch(LATER);

  // 统计体积
  const sumDir = dir => {
    if (!fs.existsSync(dir)) return { n: 0, kb: 0 };
    const fsList = fs.readdirSync(dir).filter(f => f.endsWith('.webp'));
    const bytes = fsList.reduce((a, f) => a + fs.statSync(path.join(dir, f)).size, 0);
    return { n: fsList.length, kb: Math.round(bytes / 1024) };
  };
  console.log('完成！plates:', sumDir(OUT_PLATES), 'people:', sumDir(OUT_PEOPLE));
})().catch(e => { console.error(e); process.exit(1); });
