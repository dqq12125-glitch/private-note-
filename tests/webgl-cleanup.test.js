// WebGL 资源收尾（纯 Node，不开浏览器）：
// 1. 战斗地面图异步解码完时，场地已经换掉 / 战斗已经结束，ImageBitmap 要当场 close；
// 2. 经典 3D 的地图怪兽换图、藏回去或换回人物时，自己那张 CanvasTexture 要 dispose。
// 运行：node tests/webgl-cleanup.test.js
'use strict';
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const ROOT = path.join(__dirname, '..');
const read = name => fs.readFileSync(path.join(ROOT, name), 'utf8').replace(/\r\n/g, '\n');
let fails = 0;
const check = (ok, what, more) => {
  console.log((ok ? '✓ ' : '✗ ') + what + (!ok && more !== undefined ? ' ' + JSON.stringify(more) : ''));
  if (!ok) fails++;
};

function part(src, from, to) {
  const a = src.indexOf(from), b = src.indexOf(to, a + from.length);
  if (a < 0 || b < 0) throw new Error('找不到源码段：' + from);
  return src.slice(a, b);
}

// 直接执行 battle3d.js 里 groundTex 的回调；旧代码在 token 过期时只 return，closed 会是 0。
const battle = read('battle3d.js');
const groundBlock = part(battle, '      // 地面贴图（可选，theme.groundTex）', '      // 远处的小山和云');
function staleGround(envChanged, ended) {
  const bitmap = { close() { state.closed++; } };
  const state = { closed: 0, uploaded: 0, kicked: 0 };
  const context = {
    t: { groundTex: 'ground.webp', groundRepeat: 7 },
    tok: 1, envTok: envChanged ? 2 : 1, alive: !ended,
    assetUrl: x => x,
    isBitmap: x => x === bitmap,
    loadImg: (url, done) => done(bitmap),
    imgTex: () => { state.uploaded++; return { repeat: { set() {} } }; },
    T3: { RepeatWrapping: 1000 },
    gMat: { color: { set() {} }, needsUpdate: false, map: null },
    kick: () => { state.kicked++; },
  };
  vm.runInNewContext(groundBlock, context, { filename: 'battle3d.js#groundTex' });
  return state;
}
let got = staleGround(true, false);
check(got.closed === 1 && got.uploaded === 0 && got.kicked === 0, '换场地后才解码好的地面位图会关闭', got);
got = staleGround(false, true);
check(got.closed === 1 && got.uploaded === 0 && got.kicked === 0, '战斗结束后才解码好的地面位图会关闭', got);

// 把 production helper 和 setMonOn 原样取出来执行，确认换怪时旧纹理、材质、几何体都释放。
const world = read('world3d.js');
const paperCode = part(world, '    function dropPaper(s) {', '    // 跟着画的石头、小船');
const count = { tex: 0, mat: 0, geo: 0, remove: 0, add: 0 };
const oldTex = { dispose() { count.tex++; } };
const oldMesh = {
  geometry: { dispose() { count.geo++; } },
  material: { userData: { tex: oldTex }, dispose() { count.mat++; } },
};
const sprite = {
  key: 'mon:old', im: {}, mesh: oldMesh,
  root: { remove(x) { if (x === oldMesh) count.remove++; }, add() { count.add++; } },
};
const image = { complete: true, naturalWidth: 64 };
const context = {
  JSON,
  A: { monImg: () => image, atlas: () => ({}) }, Q: { cell: 64 }, pitch: 0,
  document: { createElement: () => ({ width: 0, height: 0, getContext: () => ({ drawImage() {} }) }) },
  T3: { SRGBColorSpace: 'srgb', CanvasTexture: function (canvas) { this.image = canvas; } },
  sheet: tex => ({ geometry: {}, material: { userData: {}, map: tex }, rotation: {} }),
  atlas: () => ({}), iconFace: () => 1,
};
vm.createContext(context);
vm.runInContext(paperCode + '\nthis.swapMonster = setMonOn;', context, { filename: 'world3d.js#paper' });
context.swapMonster(sprite, { id: 'new' });
check(count.tex === 1 && count.mat === 1 && count.geo === 1 && count.remove === 1 && count.add === 1,
  '经典 3D 换怪会释放旧 CanvasTexture', count);
check(/else if \(q\.bare\) \{ if \(s\.key\) \{ dropPaper\(s\); s\.key = ''; \} \}/.test(world) &&
  /function setLook\(s, look\)[\s\S]*?dropPaper\(s\);[\s\S]*?s\.mesh = sheet\(atlas/.test(world),
  '经典 3D 藏回去、换回人物也走同一套释放');

console.log(fails ? 'FAIL ' + fails : 'PASS');
if (fails) process.exitCode = 1;
