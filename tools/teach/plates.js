#!/usr/bin/env node
// 回声岛 · 教学上半屏的拍图脚本：一条命令从游戏自己的 3D 里重拍全部地方、人物立绘、小道具。
// 用法：
//   node tools/teach/plates.js                     全部重拍（人物 + 地方 + 小道具）
//   node tools/teach/plates.js people [hugo,costa] 只拍人物（可指定名单，不写则全拍，现在 39 人；一次七八个人分几回拍，一个人三秒多）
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
  // 第 2–12 岛的课里说话的人（tools/teach/spine.json 的 cast）：who = 哪一课都是这个长相的那个名字，同一个长相的别人在 teach/stage.js 的 WHO_ALIAS 里指过来
  { who: 'may',    model: 'grannyB',   role: 'npc' },
  { who: 'joe',    model: 'farmer',    role: 'npc' },
  { who: 'bell',   model: 'aunt',      role: 'npc' },
  { who: 'coach',  model: 'dadB',      role: 'npc' },
  { who: 'lily',   model: 'studentF',  role: 'npc' },
  { who: 'cook',   model: 'chef',      role: 'npc' },
  { who: 'gale',   model: 'gale',      role: 'npc' },
  { who: 'orion',  model: 'orion',     role: 'npc' },
  { who: 'amy',    model: 'studentF2', role: 'npc' },
  { who: 'clown',  model: 'clown',     role: 'npc' },
  { who: 'swim',   model: 'swimmer',   role: 'npc' },
  { who: 'hal',    model: 'hiker',     role: 'npc' },
  { who: 'zootom', model: 'ranger',    role: 'npc' },
  { who: 'ranger', model: 'rangerF',   role: 'npc' },
  { who: 'kim',    model: 'policeF',   role: 'npc' },
  { who: 'park',   model: 'mom',       role: 'npc' },
  { who: 'jay',    model: 'police',    role: 'npc' },
  { who: 'mei',    model: 'chefmei',   role: 'npc' },
  { who: 'ctom',   model: 'athlete',   role: 'npc' },
  { who: 'skier',  model: 'skierF',    role: 'npc' },
  { who: 'skye',   model: 'weather',   role: 'npc' },
  { who: 'wken',   model: 'scientist', role: 'npc' },
  { who: 'monk',   model: 'monk',      role: 'npc' },
  { who: 'green',  model: 'momC',      role: 'npc' },
  { who: 'ivy',    model: 'scientistF2', role: 'npc' },
  { who: 'boy',   model: 'boy',     role: 'player' },
  { who: 'girl',  model: 'girl',    role: 'player' },
  { who: 'tr2',   model: 'tr2',     role: 'player' },   // 成年人的样子（people.js 的 hero）
  { who: 'tr3',   model: 'tr3',     role: 'player' },
];

// 脸部量好的位置（嘴 x,y,宽、双眼、眼半径、中线、耳朵距离）
// 怎么量（2026-12-21 重量 prof / granny / grandpa / kid / kidF 时定下的，boy / girl / student 用同样的办法量回来和原来的数差不到 .0015）：
//   正面正交、按身高 = 1 把贴图铺开（只取最靠前的那一层，眼镜框按深度挑掉），
//   眼睛 = 和周围皮肤颜色差得多的那一块的外框中心，er = 外框半宽 ×1.12、半高 ×1.10（不算眉毛、皱纹、鱼尾纹）；
//   嘴 = 那条嘴线每一列最暗那一点的平均高度，宽 = 嘴线两头的距离；fx = 两眼中心的中点；
//   ear = 眼睛那一行从外眼角往外、皮肤断开的地方再加 .004；留胡子的（stache）y 取胡子下面露出来的上嘴唇。
//   第 2 座岛以后的 23 个人（2026-12-23）：同一张正面图上放一把尺子、放大了用眼睛读的（有皱纹、眼镜、刘海的人自动框会框错），再印上嘴和闭眼看对不对。
// 别的几项：front 两手叠在身前时往前多少（肚子大、衣服厚）；bare 光着小臂（手和小臂抹成一个肤色，手腕收细）；cape 披肩往前让多少；
//   smile 嘴角比嘴线高多少（翘得高的，两头要另外盖掉）；pose 个别动作单独改（写法见 posesFor）。
const CAST_FACE = {
  prof:    { mouth: [.0012, .8175, .0306], eyes: [[-.0285, .8598], [.0289, .8598]], er: [.0153, .0091], fx: .0002, ear: .0553 },   // 2026-12-25 发髻抬高、人高了一点：整张脸按 .9881 往下挪
  guard:   { mouth: [.0005, .8330, .034], eyes: [[-.0302, .8777], [.0289, .8777]], er: [.0149, .0091], fx: -.0006, ear: .067 },
  granny:  { mouth: [0, .8223, .049], eyes: [[-.0338, .8756], [.0336, .8756]], er: [.0169, .0073], fx: -.0001, ear: .064, front: .045, cape: 1.6,
    pose: { listen: { R: { to: [.068, .046, .055], el: [.5, -1, .05], fd: [-.40, .92, 0] } }, wait: { R: { el: [.6, -1, -.6] }, L: { el: [.6, -1, -.6] } }, hold: { R: { to: [.092, -.052, .078] } } } },
  fisher:  { mouth: [0, .8351, .039], eyes: [[-.0273, .8840], [.0270, .8840]], er: [.0135, .0083], fx: -.0002, ear: .067, front: .035, bare: 1 },
  kid:     { mouth: [.0002, .7921, .044], eyes: [[-.0400, .8421], [.0402, .8421]], er: [.0198, .0188], fx: .0001, ear: .070 },
  grandpa: { mouth: [.0008, .8426, .024], eyes: [[-.0289, .9066], [.0289, .9066]], er: [.0153, .0064], fx: 0, ear: .057, stache: 1 },
  // 波利船长的模型自带五种画好的表情（形态键 calm / talk / laugh / surprise / sorry，tools/blender/people/polly.py）：嘴和眼睛用她自己的，不印图。
  // own：哪个动作用哪种（没写的 = 平常那个露牙的笑）；jaw：talk1 的嘴合上一半——[上唇, 下唇, 下巴尖] 的高度、下唇抬多少、嘴的半宽
  polly:   { mouth: [.0003, .8185, .044], eyes: [[-.0269, .8581], [.0271, .8581]], er: [.0171, .0103], fx: .0001, ear: .063, pose: { listen: { R: { to: [.078, .030, .062], fd: [-.34, .94, 0] } } },
    own: { talk1: 'talk', talk2: 'talk', listen: 'calm', wait: 'calm', ask: 'surprise', happy: 'laugh' }, jaw: { talk1: [.8255, .8060, .7900, .0075, .024] } },
  student: { mouth: [0, .8298, .032], eyes: [[-.0330, .8725], [.0326, .8725]], er: [.0170, .0135], fx: 0, ear: .062 },
  msli:    { mouth: [.0005, .8436, .027], eyes: [[-.0337, .8880], [.0334, .8880]], er: [.0185, .0126], fx: -.0002, ear: .084 },
  kidF:    { mouth: [0, .8067, .037], eyes: [[-.0424, .8592], [.0420, .8592]], er: [.0220, .0185], fx: -.0002, ear: .071, front: .022 },
  clerk:   { mouth: [.0004, .8346, .038], eyes: [[-.0324, .8810], [.0316, .8810]], er: [.0155, .0138], fx: -.0004, ear: .073, bare: 1 },
  teacher: { mouth: [.0003, .8411, .038], eyes: [[-.0291, .8909], [.0289, .8909]], er: [.0141, .0089], fx: -.0001, ear: .071 },
  grannyB:  { mouth: [-.0001, .8408, .038], eyes: [[-.0308, .8876], [.0304, .8876]], er: [.0149, .0066], fx: -.0002, ear: .068 },
  farmer:   { mouth: [-.0003, .8404, .045], eyes: [[-.0278, .887], [.0267, .887]], er: [.0145, .0064], fx: -.0005, ear: .068, bare: 1, pose: { talk2: { L: { to: [.118, -.086, .030] } }, ask: { R: { to: [.134, -.100, .024] }, L: { to: [.134, -.092, .010], el: [.45, -1, .14] } } } },
  aunt:     { mouth: [.0001, .8344, .034], eyes: [[-.0293, .8786], [.0295, .8786]], er: [.0158, .0079], fx: .0001, ear: .067 },
  dadB:     { mouth: [0, .8512, .037], eyes: [[-.0274, .8987], [.0267, .8987]], er: [.0139, .0065], fx: -.0003, ear: .064 },
  studentF: { mouth: [-.0001, .8228, .029], eyes: [[-.0343, .8667], [.0337, .8667]], er: [.0187, .0144], fx: -.0003, ear: .068 },
  chef:     { mouth: [0, .7944, .034], eyes: [[-.0284, .8418], [.0278, .8418]], er: [.0125, .0106], fx: -.0003, ear: .077, stache: 1, front: .055, bare: 1 },
  gale:     { mouth: [0, .834, .024], eyes: [[-.0258, .8898], [.027, .8898]], er: [.0127, .0057], fx: .0006, ear: .075, stache: 1, front: .030 },
  orion:    { mouth: [.0004, .856, .03], eyes: [[-.0248, .9031], [.024, .9031]], er: [.0137, .0047], fx: -.0004, ear: .064, stache: 1 },
  studentF2: { mouth: [-.0001, .8228, .029], eyes: [[-.0343, .8667], [.0337, .8667]], er: [.0187, .0144], fx: -.0003, ear: .068 },
  clown:    { mouth: [0, .8166, .038], eyes: [[-.028, .8631], [.0279, .8631]], er: [.0127, .014], fx: 0, ear: .064, smile: .0072 },
  swimmer:  { mouth: [.0004, .8342, .034], eyes: [[-.032, .8774], [.0312, .8774]], er: [.0162, .0123], fx: -.0004, ear: .075 },
  hiker:    { mouth: [0, .8444, .036], eyes: [[-.0265, .8892], [.0256, .8892]], er: [.0137, .0062], fx: -.0004, ear: .067, stache: 1, bare: 1 },
  ranger:   { mouth: [.0003, .8404, .041], eyes: [[-.027, .8885], [.0276, .8885]], er: [.0141, .0074], fx: .0003, ear: .067, bare: 1 },
  rangerF:  { mouth: [0, .8492, .031], eyes: [[-.0278, .8913], [.027, .8913]], er: [.0159, .0074], fx: -.0004, ear: .062, bare: 1 },
  policeF:  { mouth: [-.0003, .8392, .03], eyes: [[-.0304, .8812], [.0293, .8812]], er: [.0165, .0103], fx: -.0005, ear: .065 },
  mom:      { mouth: [.0004, .8456, .029], eyes: [[-.0307, .89], [.0293, .89]], er: [.0161, .0099], fx: -.0007, ear: .067, bare: 1 },
  police:   { mouth: [0, .8376, .036], eyes: [[-.027, .8837], [.0263, .8837]], er: [.0134, .0091], fx: -.0003, ear: .064, pose: { listen: { R: { to: [.052, .040, .036] } } } },
  chefmei:  { mouth: [-.0002, .8332, .031], eyes: [[-.0321, .877], [.0318, .877]], er: [.0166, .0123], fx: -.0001, ear: .068, bare: 1 },
  athlete:  { mouth: [.0003, .8446, .037], eyes: [[-.0294, .8869], [.0282, .8869]], er: [.0157, .0113], fx: -.0006, ear: .068, bare: 1 },
  skierF:   { mouth: [.0001, .8172, .03], eyes: [[-.0299, .8566], [.0294, .8566]], er: [.0163, .0117], fx: -.0002, ear: .062 },
  weather:  { mouth: [.0004, .842, .028], eyes: [[-.0329, .8866], [.0321, .8866]], er: [.0174, .013], fx: -.0004, ear: .066 },
  scientist: { mouth: [.0005, .842, .036], eyes: [[-.0287, .89], [.028, .89]], er: [.0133, .0084], fx: -.0003, ear: .068, pose: { listen: { R: { to: [.052, .044, .036] } } } },
  monk:     { mouth: [.0004, .8536, .046], eyes: [[-.029, .9078], [.0294, .9078]], er: [.0148, .0048], fx: .0002, ear: .0755, pose: { talk1: { R: { to: [.098, -.024, .050], el: [.50, -1, .16] } }, talk2: { R: { to: [.108, -.040, .046], el: [.55, -1, .16] }, L: { to: [.098, -.052, .050], el: [.55, -1, .16] } }, ask: { R: { to: [.122, -.056, .042], el: [.50, -1, .18] }, L: { to: [.122, -.056, .042], el: [.50, -1, .18] } }, hold: { R: { to: [.070, -.022, .056], el: [.50, -1, .16] } } } },
  momC:     { mouth: [0, .8536, .029], eyes: [[-.0315, .8975], [.0309, .8975]], er: [.0170, .0105], fx: -.0003, ear: .067, bare: 1, side: .046 },   // side：两边的头发垂到眼角，眯眼时补的皮肤只到这里
  scientistF2: { mouth: [.0008, .8568, .030], eyes: [[-.0285, .8999], [.0289, .8999]], er: [.0158, .0097], fx: .0002, ear: .067 },
  boy:     { mouth: [0, .8328, .034], eyes: [[-.0325, .8790], [.0320, .8790]], er: [.0170, .0135], fx: 0, ear: .060 },
  girl:    { mouth: [0, .8072, .031], eyes: [[-.0335, .8490], [.0330, .8490]], er: [.0180, .0145], fx: 0, ear: .062 },
  tr2:     { mouth: [0, .8444, .032], eyes: [[-.0290, .8886], [.0280, .8886]], er: [.0158, .0081], fx: 0, ear: .066 },
  tr3:     { mouth: [0, .8493, .028], eyes: [[-.0315, .8896], [.0315, .8896]], er: [.0170, .0120], fx: 0, ear: .060 },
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
    m.userData.u = { uPart: { value: 0 }, uFace: { value: blank }, uFB: { value: new T.Vector4(0, 0, 1, 1) }, uJaw: { value: new T.Vector4(0, 0, 0, 0) }, uJawX: { value: new T.Vector2(0, 1) }, uPalm: { value: new T.Vector3(1, 1, 1) }, uTint: { value: new T.Vector3(1, 1, 1) }, uArm: { value: new T.Vector3(1, 1, 1) } };
    m.onBeforeCompile = s => {
      Object.assign(s.uniforms, m.userData.u);
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\\nattribute vec3 aRest; attribute vec3 aPart; attribute vec3 aHand; varying vec3 vRest; varying vec3 vPart; varying vec3 vHand; uniform vec4 uJaw; uniform vec2 uJawX;')
        .replace('#include <begin_vertex>', '#include <begin_vertex>\\nvRest = aRest; vPart = aPart; vHand = aHand;')
        .replace('#include <project_vertex>', '#include <project_vertex>\\ngl_Position.z += .0012 * min(aPart.z, 0.) * gl_Position.w;')   // 披肩往前让一点（rigHands 里写的负数）：胳膊抬到身前时袖子不会从披肩里戳出来
        // 嘴合上一半：上唇不动、下唇抬 uJaw.w、到下巴尖又回到 0；出了嘴角就不动——再往外是脸的轮廓，动了下巴会凹进去两块
        .replace('#include <skinning_vertex>', '#include <skinning_vertex>\\nif (uJaw.w > 0. && aPart.x > .5) { float jy = aRest.y > uJaw.y ? 1. - smoothstep(uJaw.y, uJaw.x, aRest.y) : smoothstep(uJaw.z, uJaw.y, aRest.y); transformed.y += uJaw.w * jy * (1. - smoothstep(uJawX.y * .4, uJawX.y * .9, abs(aRest.x - uJawX.x))); }');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\\nvarying vec3 vRest; varying vec3 vPart; varying vec3 vHand; uniform float uPart; uniform sampler2D uFace; uniform vec4 uFB; uniform vec3 uPalm; uniform vec3 uTint; uniform vec3 uArm;')
        .replace('#include <map_fragment>', \`#include <map_fragment>
          diffuseColor.rgb = mix(diffuseColor.rgb, uPalm, clamp(vHand.y, 0., 1.)) * mix(vec3(1.), uTint, clamp(vHand.x, 0., 1.)); diffuseColor.rgb = mix(diffuseColor.rgb, uArm, clamp(vHand.z, 0., 1.));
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
        .replace('#include <project_vertex>', '#include <project_vertex>\\ngl_Position.z += .0012 * max(aPart.z, 0.) * gl_Position.w;');   // 胳膊肘那一圈的描边往后退一点：弯得厉害时里面那一层会从袖子里戳出来，像个黑洞
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\\nvarying vec3 vPart; uniform float uPart;').replace('void main() {', 'void main() {\\n  if ((uPart > 1.5 && vPart.x < .5) || (uPart > .5 && uPart < 1.5 && vPart.x > .8)) discard;');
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
    const ix = nm => sk.bones.findIndex(b => b.name === nm), iH = ix('head');
    let maxHeadY = 0.96;
    for (let i = 0; i < n; i++) {
      mesh.getVertexPosition(i, v); v.applyMatrix4(mesh.matrixWorld); v.toArray(aR, i * 3);
      if (v.y > maxHeadY) maxHeadY = v.y;
      for (let k = 0; k < 4; k++) { const j = si.getComponent(i, k), w = sw.getComponent(i, k); if (j === iH) aP[i * 3] += w; }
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
    for (const nm of ['farmR', 'farmL']) if (rest[nm]) for (let i = 0; i < n; i++) if (Math.hypot(aR[i * 3] - rest[nm].x, aR[i * 3 + 1] - rest[nm].y, aR[i * 3 + 2] - rest[nm].z) < .062) aP[i * 3 + 2] = 1;   // 胳膊肘一圈，见 lineFor
    if (inst.line) { inst.line.geometry = g; inst.line.frustumCulled = false; inst.line.material = lineFor(inst.line.material, o.u); }   // Blender 做的人自带描边：手换成捏的，手的描边也不要
    if (rigOpt) fixModelRig(o, rigOpt);
    // 手要重新弯：位置、法线换成能写的浮点数；inv 把量好的坐标（身高 = 1）换回蒙皮之前；每条小臂多一根管拧的骨头 tw（和小臂同一个地方）
    const fl = nm => { const a = g.attributes[nm], f = new Float32Array(n * 3); for (let i = 0; i < n; i++) { f[i * 3] = a.getX(i); f[i * 3 + 1] = a.getY(i); f[i * 3 + 2] = a.getZ(i); } g.setAttribute(nm, new T.BufferAttribute(f, 3)); return f; };
    fl('position'); o.nR = fl('normal'); { const hb = ix('handR'); o.inv = mesh.matrixWorld.clone().multiply(mesh.bindMatrixInverse).multiply(sk.bones[hb].matrixWorld).multiply(sk.boneInverses[hb]).multiply(mesh.bindMatrix).invert(); }
    const bones = sk.bones.slice(), bi = sk.boneInverses.map(x => x.clone()); for (const s of ['R', 'L']) { const t = new T.Bone(); t.name = 'tw' + s; B['farm' + s].add(t); B[t.name] = t; bones.push(t); bi.push(sk.boneInverses[ix('farm' + s)].clone()); }
    const sk2 = new T.Skeleton(bones, bi); mesh.skeleton = sk2; if (inst.line) inst.line.skeleton = sk2; scene.updateMatrixWorld(true); sk2.update();
    rigHands(o, C);
    scene.remove(inst.root);
    cache.set(id, o); return o;
  }

  // ---- 手：用模型自己的（2026-12-23；以前另外捏一双盖上去，手掌厚、手指短、描边细，像戴了面团手套，袖口也接不上） ----
  // tools/blender/kit/tailor.py 的 hand()：一只手正好六块——手掌、四根手指、大拇指，都只跟着手的骨头。这里给每根手指量出一条中线，
  // 要什么手形就把中线重新弯一遍，皮肤、指甲、描边都贴着中线走；手套、指甲、肤色也就都是他自己的
  const HANDS = {   // c：食指 → 小指各弯多少（弧度，三个关节加起来约 2.75 倍）；s：张开多少；th：大拇指朝哪（拇指那边, 指尖那边, 手心那边）；tb：大拇指第二节往回弯多少
    relax: { c: [.20, .26, .32, .38], s: .05, th: [.52, .82, .22], tb: .12 },
    open:  { c: [.03, .02, .04, .08], s: .16, th: [.88, .55, .05], tb: .10 },
    flat:  { c: [.09, .12, .17, .23], s: .075, th: [.70, .70, .12], tb: .10 },
    cup:   { c: [.22, .23, .25, .28], s: .02, th: [.42, .88, .26], tb: .14 },
    hold:  { c: [1.08, 1.12, 1.15, 1.17], s: -.01, th: [.10, .62, .80], tb: 1.25 },
  };
  const lerp = (a, b, t) => a + (b - a) * t, V = a => V3(a[0], a[1], a[2]);
  // 一串点拟合成一条平滑的中线（三次曲线，来回对两遍），头是手掌里那一端；返回 33 个点、每点的坐标架、长度
  function midline(P, from) {
    const c = V3(); P.forEach(p => c.addScaledVector(p, 1 / P.length)); let ax = V3(.3, 1, .2);
    for (let k = 0; k < 24; k++) { const q = V3(); P.forEach(p => { const d = p.clone().sub(c); q.addScaledVector(d, d.dot(ax)); }); ax = q.normalize(); }
    let t = P.map(p => p.clone().sub(c).dot(ax)), lo = Math.min(...t), hi = Math.max(...t);
    if (from.clone().sub(c).dot(ax) > 0) { ax.negate(); t = t.map(x => -x); [lo, hi] = [-hi, -lo]; }
    t = t.map(x => (x - lo) / (hi - lo)); let C = null;
    const solve = () => {   // 4×4 最小二乘，x y z 三列一起解
      const A = [0, 1, 2, 3].map(() => new Array(7).fill(0)); P.forEach((p, i) => { const b = [1, t[i], t[i] * t[i], t[i] * t[i] * t[i]]; for (let r = 0; r < 4; r++) { for (let q = 0; q < 4; q++) A[r][q] += b[r] * b[q]; A[r][4] += b[r] * p.x; A[r][5] += b[r] * p.y; A[r][6] += b[r] * p.z; } }); for (let r = 0; r < 4; r++) A[r][r] += 1e-6;
      for (let r = 0; r < 4; r++) { let k = r; for (let q = r + 1; q < 4; q++) if (Math.abs(A[q][r]) > Math.abs(A[k][r])) k = q; [A[r], A[k]] = [A[k], A[r]]; for (let q = 0; q < 4; q++) if (q !== r) { const f = A[q][r] / A[r][r]; for (let j = r; j < 7; j++) A[q][j] -= f * A[r][j]; } }
      const K = A.map((r, i) => [4, 5, 6].map(j => r[j] / r[i])); return x => V3(...[0, 1, 2].map(j => K[0][j] + x * (K[1][j] + x * (K[2][j] + x * K[3][j]))));
    };
    for (let k = 0; k < 3; k++) { C = solve(); if (k === 2) break; const S = []; for (let i = 0; i <= 64; i++) S.push(C(i / 64)); t = P.map(p => { let b = 0, bd = 9; S.forEach((s, i) => { const d = s.distanceToSquared(p); if (d < bd) { bd = d; b = i; } }); return b / 64; }); }
    const pts = []; for (let i = 0; i <= 32; i++) pts.push(C(i / 32)); return line3(pts);
  }
  // 坐标架顺着线滚过去（不打转）；q0 给了就从它开始
  function line3(pts, q0) {
    const N = pts.length, T_ = pts.map((p, i) => pts[Math.min(N - 1, i + 1)].clone().sub(pts[Math.max(0, i - 1)]).normalize()), s = [0], Qs = [q0 || Q().setFromUnitVectors(V3(0, 1, 0), T_[0])];
    for (let i = 1; i < N; i++) { s.push(s[i - 1] + pts[i].distanceTo(pts[i - 1])); Qs.push(Q().setFromUnitVectors(T_[i - 1], T_[i]).multiply(Qs[i - 1])); }
    return { p: pts, q: Qs, t: T_, s, L: s[N - 1] };
  }
  // 量一个人的两只手：W 手腕，f 指尖方向、n 手心朝哪、x = f × n；每根手指的中线和每个顶点贴在中线的哪里
  function rigHands(m, C) {
    const g = m.mesh.geometry, n = g.attributes.position.count, ind = g.index.array, { aR, nR } = m, sk = m.mesh.skeleton, si = g.attributes.skinIndex, sw = g.attributes.skinWeight, ix = nm => sk.bones.findIndex(b => b.name === nm);
    const id = new Map(), W = new Int32Array(n), f = []; for (let i = 0; i < n; i++) { const k = [0, 1, 2].map(q => Math.round(aR[i * 3 + q] * 2e4)).join(); if (!id.has(k)) { id.set(k, f.length); f.push(f.length); } W[i] = id.get(k); }
    const top = a => { while (f[a] !== a) a = f[a] = f[f[a]]; return a; }; for (let t = 0; t < ind.length; t += 3) { const a = top(W[ind[t]]); f[top(W[ind[t + 1]])] = a; f[top(W[ind[t + 2]])] = a; }
    const wt = (i, b) => { let w = 0; for (let k = 0; k < 4; k++) if (si.getComponent(i, k) === b) w += sw.getComponent(i, k); return w; }, at = i => V3(aR[i * 3], aR[i * 3 + 1], aR[i * 3 + 2]);
    m.H = {};
    for (const s of ['R', 'L']) {
      const bh = ix('hand' + s), bf = ix('farm' + s), all = {}; for (let i = 0; i < n; i++) { const c = top(W[i]), o = all[c] || (all[c] = { v: [], h: 0 }); o.v.push(i); if (wt(i, bh) > .5) o.h++; }
      const own = Object.values(all).filter(o => o.h === o.v.length); if (own.length !== 6) throw new Error(m.id + ' 的手（' + s + '）不是六块，是 ' + own.length + ' 块');
      const wr = m.rest['hand' + s], cen = o => { const c = V3(); o.v.forEach(i => c.add(at(i))); return c.multiplyScalar(1 / o.v.length); };
      own.sort((a, b) => b.v.length - a.v.length); const palm = own[0], pc = cen(palm), F = own.slice(1).map(o => ({ v: o.v, l: midline(o.v.map(at), wr) }));
      F.sort((a, b) => a.l.p[4].distanceTo(wr) - b.l.p[4].distanceTo(wr)); const th = F.shift();   // 大拇指的根离手腕最近
      F.sort((a, b) => b.l.p[2].z - a.l.p[2].z);   // 站着垂手时食指在前、小指在后
      const kn = V3(), fd = V3(); F.forEach(o => { kn.addScaledVector(o.l.p[4], .25); fd.add(o.l.p[10].clone().sub(o.l.p[0]).normalize()); }); const sx = F[0].l.p[2].clone().sub(F[3].l.p[2]).normalize(); fd.addScaledVector(sx, -fd.dot(sx)).normalize();   // 指尖方向和指根那条线垂直（波利的手掌是斜着接上去的）
      const pn = sx.clone().cross(fd); if (pn.dot(th.l.p[20].clone().sub(pc)) < 0) pn.negate();   // 大拇指长在手心这一边
      const H = m.H[s] = { W: wr, fd, pn, sx, F, th, palm: palm.v, mid: kn }, own6 = new Set(own.flatMap(o => o.v));
      for (const o of F.concat(th)) o.at = o.v.map(i => { const p = at(i), l = o.l; let b = 0, bd = 9; for (let k = 0; k < 33; k++) { const d = l.p[k].distanceToSquared(p); if (d < bd) { bd = d; b = k; } } const q = l.q[b].clone().invert(); return { i, k: b, o: p.sub(l.p[b]).applyQuaternion(q), n: V3(nR[i * 3], nR[i * 3 + 1], nR[i * 3 + 2]).applyQuaternion(q) }; });
      { let r = 0, c = 0; for (const o of F) for (const a of o.at) if (a.k > 8 && a.k < 26) { r += Math.hypot(a.o.x, a.o.z); c++; } H.gap = Math.max(0, r / c * 1.86 - F[0].l.p[2].distanceTo(F[3].l.p[2]) / 3); }   // 手指比指根的间隔粗（天生张开的手），并拢时往两边匀一匀，不然叠在一起
      // 手腕弯的地方摊开在前后一小段：手掌根跟着小臂，过了手腕才全跟着手（袖口、小臂照原来的，最多不超过这个）；小臂那一份从胳膊肘到手腕慢慢交给 tw
      const bt = ix('tw' + s), E = m.rest['farm' + s], ax = wr.clone().sub(E), fl = ax.length(); ax.normalize();
      for (let i = 0; i < n; i++) {
        const wh = wt(i, bh), wf = wt(i, bf), sum = wh + wf; if (sum < .001) continue; const p = at(i), e = sst(-.012, .014, p.clone().sub(wr).dot(fd)), a = own6.has(i) ? e : Math.min(wh / sum, e), t = sst(.12, .92, p.sub(E).dot(ax) / fl);
        const I = [0, 1, 2, 3].map(q => [si.getComponent(i, q), sw.getComponent(i, q)]).filter(q => q[0] !== bh && q[0] !== bf && q[1] > 0).sort((x, y) => y[1] - x[1]).slice(0, 1).concat([[bh, sum * a], [bt, sum * (1 - a) * t], [bf, sum * (1 - a) * (1 - t)]]), tot = I.reduce((q, r) => q + r[1], 0) || 1;
        for (let k = 0; k < 4; k++) { const q = I[k] || [bh, 0]; si.setComponent(i, k, q[0]); sw.setComponent(i, k, q[1] / tot); }
      }
    }
    si.needsUpdate = true; sw.needsUpdate = true;
    if (C && C.cape) { const all = {}, ap = g.attributes.aPart; for (let i = 0; i < n; i++) { const c = top(W[i]); (all[c] || (all[c] = [])).push(i); } for (const v of Object.values(all)) if (v.reduce((a, i) => a + wt(i, ix('chest')), 0) > v.length * .9 && Math.max(...v.map(i => aR[i * 3])) > .15) v.forEach(i => ap.setZ(i, -C.cape * sst(-.01, .02, aR[i * 3 + 2]))); ap.needsUpdate = true; }   // 披肩：一整块跟着胸口、又比肩膀宽的那一件；只让前面那半，后面那半往前让会盖住脖子
    // 手的颜色：① 手心原来贴着大拇指的地方画了一圈影子，大拇指挪开就剩一道疤——手心换成干净的一色（aHand.y）；② 光着小臂的人（CAST_FACE 里写 bare），手和小臂不是一个色的，手跟着小臂走（aHand.x）；
    const uv = g.attributes.uv, tx = m.tex, px = i => { const x = Math.max(0, Math.min(tx.width - 1, Math.round(uv.getX(i) * tx.width))), y = Math.max(0, Math.min(tx.height - 1, Math.round(uv.getY(i) * tx.height))), k = (y * tx.width + x) * 4; return [tx.data[k], tx.data[k + 1], tx.data[k + 2]]; }, lum = c => c[0] * .3 + c[1] * .6 + c[2] * .1, mid = (L, q) => L.sort((a, b) => lum(a) - lum(b))[Math.floor(L.length * q)], lin = c => c.map(v => Math.pow(v / 255, 2.2)), aH = new Float32Array(n * 3), pal = [], hnd = [], skn = [];
    for (const s of ['R', 'L']) {
      const H = m.H[s], own = new Set([...H.palm, ...H.F.concat(H.th).flatMap(o => o.v)]), bh = ix('hand' + s), bt = ix('tw' + s);
      for (const i of own) aH[i * 3] = 1;
      for (const i of H.palm) { const d = nR[i * 3] * H.pn.x + nR[i * 3 + 1] * H.pn.y + nR[i * 3 + 2] * H.pn.z; aH[i * 3 + 1] = Math.max(sst(.05, .5, d) * .8, .62 * (1 - sst(.010, .034, at(i).sub(H.W).dot(H.fd))));   // 手背靠手腕那一截画着袖口的影子，手伸出来就成了一块橘红的斑，也淡一淡
        if (d > .5) pal.push(px(i)); else if (d < -.3) hnd.push(px(i)); }
      if (C && C.bare) for (let i = 0; i < n; i++) if (!own.has(i) && (wt(i, bh) + wt(i, bt)) > .6 && at(i).distanceTo(H.W) < .045) skn.push(px(i));
    }
    const P_ = mid(pal, .62), B_ = mid(hnd, .5), like = (c, q, d) => Math.abs((c[0] - c[1]) - (q[0] - q[1])) + Math.abs((c[0] - c[2]) - (q[0] - q[2])) < d, near_ = skn.filter(c => like(c, B_, 46)), A_ = near_.length > 12 ? mid(near_, .6) : null;
    m.u.uPalm.value.set(...lin(P_)); if (A_) { const a = lin(A_), b = lin(B_); m.u.uTint.value.set(a[0] / b[0], a[1] / b[1], a[2] / b[2]); } m.bare = !!A_;
    // 小臂朝身子的那一面画的是背光的深色，手抬起来翻到前面就成了一道棕：光着的小臂淡掉六成（aHand.z）
    // 光着的小臂到手腕那一头比手掌根粗的人（农夫），接口一圈台阶：最后一段慢慢收到和手掌根一样粗，管口再收成一个尖藏进手掌里（不然手腕一弯能看进管子里去）
    const taper = v => { const s = at(v[0]).x < 0 ? 'R' : 'L', H = m.H[s], ax = H.W.clone().sub(m.rest['farm' + s]).normalize(), T_ = i => at(i).sub(H.W).dot(ax), cen = L => L.reduce((c, i) => c.addScaledVector(at(i), 1 / L.length), V3()), rad = (L, c) => L.reduce((a, i) => { const d = at(i).sub(c); return Math.max(a, d.addScaledVector(ax, -d.dot(ax)).length()); }, 0);
      const far = v.filter(i => T_(i) > -.075 && T_(i) < -.035), base = H.palm.filter(i => Math.abs(T_(i)) < .010); if (far.length < 6 || base.length < 6 || Math.max(...v.map(T_)) < -.03) return;
      const P = g.attributes.position, q = V3(), flat = d => d.addScaledVector(ax, -d.dot(ax)), X = flat(H.sx.clone()).normalize(), Y = ax.clone().cross(X), S = base.map(i => at(i).sub(H.W)), xs = S.map(d => d.dot(X)), ys = S.map(d => d.dot(Y)), x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys), ca = cen(far), cb = H.W.clone().addScaledVector(X, (x0 + x1) / 2).addScaledVector(Y, (y0 + y1) / 2), ta = ca.clone().sub(H.W).dot(ax);   // 手掌根是扁的：量出宽和厚，小臂头上收成同样的椭圆
      for (const i of v) { const t = T_(i); if (t < -.060) continue; const p = at(i), c = ca.clone().lerp(cb, Math.min(1, (t - ta) / -ta)), d = flat(p.clone().sub(c)), r = d.length(); if (r < .001) continue; const u = d.clone().divideScalar(r), b = .98 / Math.hypot(u.dot(X) / ((x1 - x0) / 2), u.dot(Y) / ((y1 - y0) / 2)) * (1 - .8 * sst(-.004, .008, t)); if (b >= r) continue; p.addScaledVector(d, (b / r - 1) * sst(-.060, -.014, t)); q.copy(p).applyMatrix4(m.inv); P.setXYZ(i, q.x, q.y, q.z); } P.needsUpdate = true; };
    if (A_) { const all = {}; for (let i = 0; i < n; i++) { const c = top(W[i]); (all[c] || (all[c] = [])).push(i); } for (const v of Object.values(all)) { const w = v.filter(i => wt(i, ix('farmR')) + wt(i, ix('farmL')) + wt(i, ix('twR')) + wt(i, ix('twL')) + wt(i, ix('handR')) + wt(i, ix('handL')) > .5); if (w.length < v.length * .5 || aH[v[0] * 3]) continue; const c = mid(v.map(px), .5); if (like(c, A_, 30)) v.forEach(i => { aH[i * 3 + 2] = .6; }); if (like(c, A_, 70)) { v.forEach(i => { const S = at(i).x < 0 ? 'R' : 'L'; aH[i * 3 + 2] = Math.max(aH[i * 3 + 2], .01, .95 * sst(-.055, -.030, at(i).sub(m.H[S].W).dot(m.H[S].fd))); }); taper(v); } } m.u.uArm.value.set(...lin(A_)); }
    if (A_) for (const S of ['R', 'L']) for (const i of m.H[S].palm) aH[i * 3 + 2] = .95 * (1 - sst(.004, .028, at(i).sub(m.H[S].W).dot(m.H[S].fd)));   // 手腕接口两边抹成同一个肤色，不然贴图在这里有一圈碎斑
    g.setAttribute('aHand', new T.BufferAttribute(aH, 3));
  }
  // 换手形：算好的记着；写的是蒙皮之前的位置（m.inv 把「身高 = 1」的坐标换回去）
  function shapeHand(m, s, name) {
    const H = m.H[s]; if (H.now === name) return; H.now = name; H.C = H.C || {};
    const g = m.mesh.geometry, P = g.attributes.position, Nn = g.attributes.normal, put = (i, p, nn) => { const q = p.clone().applyMatrix4(m.inv); P.setXYZ(i, q.x, q.y, q.z); Nn.setXYZ(i, nn.x, nn.y, nn.z); };
    if (!H.C[name]) {
      const S = HANDS[name], out = H.C[name] = [];
      const bend = (o, T0, tan, side) => { const L = o.l.L, pts = [o.l.p[0].clone()]; for (let k = 1; k < 33; k++) pts.push(pts[k - 1].clone().addScaledVector(tan((k - .5) / 32), L / 32)); if (side) pts.forEach((p, k) => p.addScaledVector(H.sx, side * sst(.02, .34, k / 32))); const l = line3(pts, Q().setFromUnitVectors(o.l.t[0], T0).multiply(o.l.q[0])); for (const a of o.at) out.push([a.i, a.o.clone().applyQuaternion(l.q[a.k]).add(l.p[a.k]), a.n.clone().applyQuaternion(l.q[a.k])]); };
      if (!S) for (const o of H.F.concat(H.th)) for (const a of o.at) out.push([a.i, a.o.clone().applyQuaternion(o.l.q[a.k]).add(o.l.p[a.k]), a.n.clone().applyQuaternion(o.l.q[a.k])]);
      else {
        H.F.forEach((o, i) => { const sp = S.s * (1.5 - i) * .9, d = H.fd.clone().multiplyScalar(Math.cos(sp)).addScaledVector(H.sx, Math.sin(sp)), J = u => S.c[i] * (.95 * sst(.10, .32, u) + 1.05 * sst(.40, .62, u) + .75 * sst(.66, .86, u)), tan = u => d.clone().multiplyScalar(Math.cos(J(u))).addScaledVector(H.pn, Math.sin(J(u))); bend(o, tan(0), tan, H.gap * (1.5 - i)); });
        const w = a => H.sx.clone().multiplyScalar(a[0]).addScaledVector(H.fd, a[1]).addScaledVector(H.pn, a[2]).normalize(), d1 = w(S.th), l = Math.hypot(...S.th), u1 = S.th.map(x => x / l), d2 = w([u1[0] - S.tb, u1[1] + S.tb * .5, u1[2] + S.tb * .25]); bend(H.th, d1, u => d1.clone().lerp(d2, sst(.42, .72, u)).normalize());
      }
    }
    for (const [i, p, nn] of H.C[name]) put(i, p, nn); P.needsUpdate = true; Nn.needsUpdate = true;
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
      if (C.smile) for (const d of [-1, 1]) soft(mx + d * mw * .48, my + C.smile, .0062, .0052, base, .70);   // 嘴角翘得高的人（小丑）：两头原来的线也盖掉
      const x0 = X(mx - w / 2), x1 = X(mx + w / 2), yt = Y(my + (st ? .0005 : h * .42)), yb = Y(my + (st ? .0005 : h * .42) - h), dy = sm * k, c = X(mx), shape = new Path2D();
      if (o.mouth === 'o') shape.ellipse(c, (yt + yb) / 2, (x1 - x0) / 2, (yb - yt) / 2, 0, 0, 7); else { shape.moveTo(x0, yt - dy); shape.quadraticCurveTo(c, yt + dy * .9, x1, yt - dy); shape.bezierCurveTo(x1 - (x1 - c) * .10, yb - (yb - yt) * .10, c + (x1 - c) * .55, yb, c, yb); shape.bezierCurveTo(c - (x1 - c) * .55, yb, x0 + (c - x0) * .10, yb - (yb - yt) * .10, x0, yt - dy); shape.closePath(); }
      g.save(); g.clip(shape); g.fillStyle = '#8e3b39'; g.fillRect(0, 0, FP, FP); g.fillStyle = '#e58079'; g.beginPath(); g.ellipse(c, yb + (yb - yt) * .10, (x1 - x0) * .34, (yb - yt) * .46, 0, 0, 7); g.fill();
      if (o.mouth !== 'o' && o.mouth !== 'a') { g.fillStyle = '#fffaf2'; g.beginPath(); g.moveTo(x0, yt - dy - 9); g.lineTo(x1, yt - dy - 9); g.lineTo(x1, yt - dy); g.quadraticCurveTo(c, yt + dy * .9 + (yb - yt) * .30, x0, yt - dy); g.fill(); } g.restore();
      g.strokeStyle = css(dark); g.lineWidth = .0012 * k; g.lineJoin = 'round'; g.stroke(shape);
    }
    if (o.eyes) for (const [ex, ey] of C.eyes) {
      const [rx, ry] = C.er, out = ex < C.fx ? -1 : 1, sk = avg([at(ex, ey - ry * 1.45), at(ex - out * rx * 1.35, ey - ry * .2), at(ex + out * rx * .6, ey - ry * 1.4)].filter(c => Math.abs(c[0] - m.skin[0]) + Math.abs(c[1] - m.skin[1]) + Math.abs(c[2] - m.skin[2]) < 46).concat([m.skin]));
      if (C.side) { g.save(); g.beginPath(); g.rect(X(C.fx - C.side), 0, C.side * 2 * k, FP); g.clip(); }
      soft(ex, ey, rx * 1.16, ry * 1.20, sk, .80); if (C.side) g.restore();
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

  const ft = (a, b) => Q().setFromUnitVectors(a.clone().normalize(), b.clone().normalize());
  const basis = (f, p) => { const n = p.clone().addScaledVector(f, -p.dot(f)).normalize(); return Q().setFromRotationMatrix(new T.Matrix4().makeBasis(f.clone().cross(n), f, n)); };

  // 手垂着的时候离身子多远：裙摆、大衣把手吃进去的人，胳膊往外多放一点
  function hangOf(m) {
    if (m.hang != null) return m.hang;
    const r = m.rest, sk = m.mesh.skeleton, g = m.mesh.geometry, si = g.attributes.skinIndex, sw = g.attributes.skinWeight, arm = new Set(sk.bones.map((b, i) => /arm|hand|tw/.test(b.name) ? i : -1)), a = r.uarmR.distanceTo(r.farmR), b = r.farmR.distanceTo(r.handR), sx = Math.abs(r.uarmR.x), y1 = r.uarmR.y - (a + b) * .93, y0 = y1 - .085;
    let bw = 0; for (let i = 0; i < g.attributes.position.count; i++) { const y = m.aR[i * 3 + 1], z = m.aR[i * 3 + 2]; if (y < y0 || y > y1 || z < -.06 || z > .10) continue; let w = 0; for (let k = 0; k < 4; k++) if (arm.has(si.getComponent(i, k))) w += sw.getComponent(i, k); if (w < .05) bw = Math.max(bw, Math.abs(m.aR[i * 3])); }
    const x = q => sx + a * Math.sin(Math.atan(.17 + .20 * q)) + b * Math.sin(Math.atan(.08 + .34 * q)); let q = 0; while (q < 1 && x(q) < bw + .020) q += .05; return (m.hang = q);
  }

  // 九个动作。at：手腕放哪（x 往外、y 往上、z 往镜头，都从肩膀量，按胳膊长短缩放）；el：胳膊肘朝哪；fd：指尖朝哪；pn：手心朝哪；h：手形
  // 小臂尽量摊在画面里，别冲着镜头：冲着镜头时袖口是一个圆洞，手像贴在洞口上（2026-12-23 改；手腕最多弯 38°，见 pose）
  function posesFor(m, C) {
    const r = m.rest, sx = Math.abs(r.uarmR.x), sy = r.uarmR.y, arm = r.uarmR.distanceTo(r.farmR) + r.farmR.distanceTo(r.handR), k = arm / .305, fz = C.front || 0, q = hangOf(m);   // front：衣服厚（马甲口袋、围裙）的人，两手叠在身前时往前多少
    const at = (x, y, z) => [sx + x * k, sy + y * k, z * k];
    const down = { u: [.17 + .20 * q, -1, -.02], f: [.08 + .34 * q, -1, .12], fd: [.05 + .30 * q, -1, .10], pn: [-1, 0, -.22], h: 'relax' };
    const near = [.40, -1, .02];
    const P = {
      idle:     { R: down, L: down },
      talk1:    { R: { at: at(.098, -.066, .062), el: near, fd: [.10, 1, .12], pn: [-.62, .10, .78], h: 'flat' }, L: down },
      talk2:    { R: { at: at(.118, -.098, .055), el: near, fd: [.42, .90, .12], pn: [-.40, .30, .85], h: 'flat' }, L: { at: at(.108, -.110, .062), el: near, fd: [.36, .92, .12], pn: [-.42, .28, .85], h: 'flat' } },
      listen:   { R: { at: [Math.max(sx + .036 * k, C.ear + .058), sy + .056 * k, .034 * k], el: [.86, -.42, .42], fd: [-.42, .90, -.02], pn: [-.62, -.05, .78], h: 'cup' }, L: down, head: [0, 0, .075] },
      wait:     { R: { at: [.052, sy - .222 * k, .118 + fz], el: [1, -.35, -.35], fd: [-.92, -.34, .06], pn: [.05, -.12, -1], h: 'relax' }, L: { at: [.050, sy - .206 * k, .100 + fz], el: [1, -.35, -.35], fd: [-.92, -.34, .02], pn: [.05, -.12, -1], h: 'relax' } },
      ask:      { R: { at: at(.128, -.128, .050), el: near, fd: [.72, .62, .16], pn: [-.28, .52, .80], h: 'flat' }, L: { at: at(.128, -.128, .050), el: near, fd: [.72, .62, .16], pn: [-.28, .52, .80], h: 'flat' } },
      wave:     { R: { at: at(.098, .016, .055), el: [.50, -1, .02], fd: [.16, 1, 0], pn: [-.12, 0, 1], h: 'open' }, L: down },
      hold:     { R: { at: at(.066, -.052, .078), el: near, fd: [-.02, 1, .10], pn: [-.72, 0, .70], h: 'hold' }, L: down },
      holdBack: { R: { at: at(.125, -.018, .048), el: [.58, -1, -.12], fd: [.22, 1, .08], pn: [-.55, 0, .82], h: 'hold' }, L: down },
      happy:    { R: { at: at(.078, -.012, .060), el: near, fd: [-.02, 1, .06], pn: [-.40, 0, .92], h: 'hold' }, L: { at: at(.078, -.012, .060), el: near, fd: [-.02, 1, .06], pn: [-.40, 0, .92], h: 'hold' } },
    };
    for (const n in C.pose || {}) for (const s of ['R', 'L']) if (C.pose[n][s]) { P[n] = Object.assign({}, P[n], { [s]: Object.assign({}, P[n][s], C.pose[n][s]) }); if (C.pose[n][s].to) P[n][s].at = at(...C.pose[n][s].to); }   // 个别人单独改：to 和上面的 at() 一个写法
    return P;
  }

  function pose(m, P) {
    const B = m.B, r = m.rest, eul = (n, a) => B[n].quaternion.setFromEuler(new T.Euler(...(a || [0, 0, 0])));
    for (const n in B) B[n].quaternion.identity();
    eul('hips', P.hips); eul('chest', P.chest); eul('head', P.head);
    m.inst.pivot.rotation.y = (P.yaw || 0) * Math.PI / 180; m.inst.root.scale.setScalar(1 / m.h);
    const K = [];
    for (const s of ['R', 'L']) {
      const A = P[s]; if (!A) continue; const sg = s === 'R' ? -1 : 1, H = m.H[s], M = a => V3(a[0] * sg, a[1], a[2]);
      const S = r['uarm' + s], Lu = r['farm' + s].clone().sub(S), Lf = r['hand' + s].clone().sub(r['farm' + s]), a = Lu.length(), b = Lf.length();
      let dU, dF;
      if (A.at) {
        const D = M(A.at).sub(S); let d = Math.min(D.length(), (a + b) * .995); d = Math.max(d, Math.abs(a - b) + .02); const u = D.clone().normalize(), pole = M(A.el), w = pole.sub(u.clone().multiplyScalar(pole.dot(u))).normalize();
        const ca = (a * a + d * d - b * b) / (2 * a * d), h = Math.sqrt(Math.max(0, 1 - ca * ca)); dU = u.clone().multiplyScalar(ca).add(w.multiplyScalar(h)); dF = S.clone().add(u.multiplyScalar(d)).sub(S.clone().add(dU.clone().multiplyScalar(a))).normalize();
      } else { dU = M(A.u).normalize(); dF = M(A.f).normalize(); }
      const qU = ft(Lu, dU), wF = ft(Lf.clone().applyQuaternion(qU), dF).multiply(qU); let hq = wF.clone();
      B['uarm' + s].quaternion.copy(qU); B['farm' + s].quaternion.copy(qU.clone().invert().multiply(wF));
      if (A.fd) {
        const fd = M(A.fd).normalize(), an = fd.angleTo(dF), mx = (A.max || 38) * Math.PI / 180; if (an > mx) fd.copy(dF.clone().applyAxisAngle(dF.clone().cross(fd).normalize(), mx));   // 手腕弯得太过就往小臂那边收
        hq = basis(fd, M(A.pn)).multiply(basis(H.fd, H.pn).invert());
        // 手心翻过来是整条小臂一起拧的，不是手腕一处拧：拧多少交给 tw 那根骨头，从胳膊肘到手腕慢慢加上去
        const loc = wF.clone().invert().multiply(hq), ax = Lf.clone().normalize(), p = V3(loc.x, loc.y, loc.z).dot(ax); let tw = 2 * Math.atan2(p, loc.w); if (tw > Math.PI) tw -= 2 * Math.PI; if (tw < -Math.PI) tw += 2 * Math.PI; B['tw' + s].quaternion.setFromAxisAngle(ax, tw);
        B['hand' + s].quaternion.copy(loc);
      }
      shapeHand(m, s, A.h || 'rest'); K.push({ s, H, hq });
    }
    m.inst.root.updateMatrixWorld(true); m.mesh.skeleton.update();
    const handPos = {}, cq = Q(); m.B.chest.getWorldQuaternion(cq);
    for (const k of K) handPos[k.s] = k.H.mid.clone().sub(k.H.W).addScaledVector(k.H.pn, .012).applyQuaternion(k.hq).applyQuaternion(cq).add(V3().setFromMatrixPosition(m.B['hand' + k.s].matrixWorld));   // 手心正中：线拴在这里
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
    m.u.uPart.value = 0;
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
            if (k) for (const sd of ['R', 'L']) if (q[sd] && q[sd].at) q[sd] = pn === 'listen' ? Object.assign({}, q[sd], { at: [q[sd].at[0] * (1 - k * .006), q[sd].at[1], q[sd].at[2] + k * .002], el: [q[sd].el[0] - k * .065, q[sd].el[1] - k * .05, q[sd].el[2] + k * .05] }) :   // 听的时候碰图边的是胳膊肘：肘往前往下放，手还在耳朵边上，别收到脸上去
              Object.assign({}, q[sd], { at: [q[sd].at[0] * f, q[sd].at[1], q[sd].at[2] + k * .003], fd: [q[sd].fd[0] * f, q[sd].fd[1] + k * .04, q[sd].fd[2]] });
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
