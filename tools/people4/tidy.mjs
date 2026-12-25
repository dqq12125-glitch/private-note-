// 发布版的人减完面以后再收拾一遍（publish.js 调；单独跑：node tools/people4/tidy.mjs <in.glb> <out.glb> <id> <hd|lo>）
// 减面只删顶点、不挪顶点，衣服一层贴一层、鼻子只剩三五个面的地方会露馅，三件事都不改形状、不动贴图：
//   ① 里子不描边：裙子、大衣、围裙是里外两层，里子的描边外壳本来藏在外层后面；外层的面一大就缩到里子后面去，正面看就是一块块深色的三角（12-23：painterF 粗的站着都有，master3、weather、sisB、farmerF 一跑就有）。
//      里子自己从正面看是背面、本来就不画，外壳再关掉，露出来的就是外层自己的颜色。判断：身子和腿上朝里的顶点，背后（朝外）.018 以内隔着一层朝外的面
//   ② 粗的那份鼻子不描边：鼻尖四周的面大了以后，鼻子另一侧的外壳从鼻梁边上翻出来，脸中间一道黑（sisB）；鼻子只剩一片的整片是黑的（master4、ranger）
//   ③ CUT：外层一定盖得住的那几块直接去掉（减面以后从外层戳出来的）
import fs from 'node:fs';
import { pathToFileURL } from 'node:url';
import { lib, minifyGlb, readAssetExtras } from '../mon3d/glbopt.mjs';

// 一块三角形要不要去掉：v = 三个顶点 [x, y, z]（身高 1、脚底 0、脸朝 +z），k = 这块的描边颜色（R G B，跟着布料走，所以认得出是哪件衣服），n = 三个顶点的法线
const near = (k, r, g, b) => Math.abs(k[0] - r) < .015 && Math.abs(k[1] - g) < .015 && Math.abs(k[2] - b) < .015;
const CUT = {
  // 白衬衫被围裙胸片盖着的那一块（领口露出来的留着）
  painterF: (v, k, n) => near(k, .29, .22, .18) && v.every(p => Math.abs(p[0]) < .062 && p[1] > .5 && p[1] < .725 && p[2] > 0),
  // 橙色里袍的后背：外面的大衣从后面看盖得严严实实，一迈腿袍子就从大衣外面戳出来
  monk: (v, k, n) => near(k, .25, .12, .05) && v.every(p => p[1] < .78 && p[2] < .012),
};

export async function tidy(src, dst, id, lv) {
  const L = await lib(), doc = await L.io.read(src), ex = readAssetExtras(src), rx = doc.getRoot().getExtras();
  doc.setLogger(new L.core.Logger(L.core.Logger.Verbosity.ERROR));
  const pr = doc.getRoot().listMeshes()[0].listPrimitives()[0], A = s => pr.getAttribute(s), P = A('POSITION'), N = A('NORMAL'), C = A('COLOR_0'), J = A('JOINTS_0'), W = A('WEIGHTS_0'), I = pr.getIndices();
  if (!P || !N || !C || !J || !W || !I) return { bytes: fs.statSync(src).size, tris: I.getCount() / 3, lining: 0, nose: 0, fin: 0, cut: 0 };
  const n = P.getCount(), nt = I.getCount() / 3, e = [], w = [], names = doc.getRoot().listSkins()[0].listJoints().map(j => j.getName());
  // 位置换成「身高 1、脚底 0」；法线
  const p = new Float32Array(n * 3), q = new Float32Array(n * 3), c = new Float32Array(n * 4), top = new Array(n); let y0 = 1e9, y1 = -1e9;
  for (let i = 0; i < n; i++) { P.getElement(i, e); y0 = Math.min(y0, e[1]); y1 = Math.max(y1, e[1]); p.set(e.slice(0, 3), i * 3); N.getElement(i, e); q.set(e.slice(0, 3), i * 3); C.getElement(i, e); c.set([e[0], e[1], e[2], e[3] == null ? 1 : e[3]], i * 4);
    J.getElement(i, e); W.getElement(i, w); let b = 0; for (let k = 1; k < 4; k++) if (w[k] > w[b]) b = k; top[i] = names[e[b]]; }
  const s = 1 / (y1 - y0); for (let i = 0; i < n; i++) { p[i * 3] *= s; p[i * 3 + 1] = (p[i * 3 + 1] - y0) * s; p[i * 3 + 2] *= s; }
  const idx = new Uint32Array(nt * 3); for (let i = 0; i < nt * 3; i++) idx[i] = I.getScalar(i);
  const setG = i => { C.getElement(i, e); e[1] = 0; C.setElement(i, e); };
  // ① 里子
  let lining = 0; const shut = new Set();
  { const body = /^(hips|chest|spine|upleg|leg|thigh|shin|upperleg|lowerleg)/i, isB = i => body.test(top[i].replace(/^(left|right|l|r)[._]?/i, '')), CELL = .03, grid = new Map(), key = (a, b, d) => a + ',' + b + ',' + d;
    for (let t = 0; t < nt; t++) { const a = idx[t * 3], b = idx[t * 3 + 1], d = idx[t * 3 + 2]; if (!isB(a) && !isB(b) && !isB(d)) continue;
      const lo = [], hi = []; for (let k = 0; k < 3; k++) { lo[k] = Math.floor(Math.min(p[a * 3 + k], p[b * 3 + k], p[d * 3 + k]) / CELL); hi[k] = Math.floor(Math.max(p[a * 3 + k], p[b * 3 + k], p[d * 3 + k]) / CELL); }
      for (let x = lo[0]; x <= hi[0]; x++) for (let y = lo[1]; y <= hi[1]; y++) for (let z = lo[2]; z <= hi[2]; z++) { const kk = key(x, y, z); let g = grid.get(kk); if (!g) grid.set(kk, g = []); g.push(t); } }
    const REACH = .018;
    for (let i = 0; i < n; i++) {
      if (c[i * 4 + 1] < .02 || !isB(i)) continue;
      const x = p[i * 3], y = p[i * 3 + 1], z = p[i * 3 + 2], nx = q[i * 3], ny = q[i * 3 + 1], nz = q[i * 3 + 2], rr = Math.hypot(x, z) || 1; if ((nx * x + nz * z) / rr > -.25) continue;   // 朝里的才可能是里子
      const seen = new Set(), dx = -nx, dy = -ny, dz = -nz; let hit = false;
      for (let g = 0; g <= 2 && !hit; g++) { const kk = key(Math.floor((x + dx * REACH * g / 2) / CELL), Math.floor((y + dy * REACH * g / 2) / CELL), Math.floor((z + dz * REACH * g / 2) / CELL));
        for (const t of grid.get(kk) || []) { if (seen.has(t)) continue; seen.add(t);
          const a = idx[t * 3], b = idx[t * 3 + 1], d = idx[t * 3 + 2]; if (a === i || b === i || d === i) continue;
          const e1x = p[b * 3] - p[a * 3], e1y = p[b * 3 + 1] - p[a * 3 + 1], e1z = p[b * 3 + 2] - p[a * 3 + 2], e2x = p[d * 3] - p[a * 3], e2y = p[d * 3 + 1] - p[a * 3 + 1], e2z = p[d * 3 + 2] - p[a * 3 + 2];
          const fx = e1y * e2z - e1z * e2y, fy = e1z * e2x - e1x * e2z, fz = e1x * e2y - e1y * e2x, fl = Math.hypot(fx, fy, fz) || 1; if ((fx * nx + fy * ny + fz * nz) / fl > -.5) continue;   // 外层：朝着反方向
          const hx = dy * e2z - dz * e2y, hy = dz * e2x - dx * e2z, hz = dx * e2y - dy * e2x, det = e1x * hx + e1y * hy + e1z * hz; if (Math.abs(det) < 1e-12) continue;
          const sx = x - p[a * 3], sy = y - p[a * 3 + 1], sz = z - p[a * 3 + 2], u = (sx * hx + sy * hy + sz * hz) / det; if (u < -.05 || u > 1.05) continue;
          const kx = sy * e1z - sz * e1y, ky = sz * e1x - sx * e1z, kz = sx * e1y - sy * e1x, vv = (dx * kx + dy * ky + dz * kz) / det; if (vv < -.05 || u + vv > 1.05) continue;
          const tt = (e2x * kx + e2y * ky + e2z * kz) / det; if (tt > -.004 && tt < REACH) { hit = true; break; } } }
      if (hit) { setG(i); shut.add(i); lining++; }
    }
    // 粗的：一块里子两个角关了、第三个角差一点没够上（翻领底面朝下多、朝里少），剩这一个角的外壳照样从翻领上戳出一个黑点（scientistF）：法线一致就一起关
    if (lv === 'lo') { const more = []; for (let t = 0; t < nt; t++) { const v = [idx[t * 3], idx[t * 3 + 1], idx[t * 3 + 2]], o = v.filter(i => !shut.has(i)); if (o.length !== 1 || !isB(o[0])) continue;
      const i = o[0]; if (v.every(k => k === i || q[k * 3] * q[i * 3] + q[k * 3 + 1] * q[i * 3 + 1] + q[k * 3 + 2] * q[i * 3 + 2] > .7)) more.push(i); }
      new Set(more).forEach(i => { setG(i); lining++; }); }
  }
  // ② 鼻子（只管粗的）：鼻尖 = 头上正中间、朝前、描边 .3–.5 的顶点里最靠前的
  let nose = 0;
  if (lv === 'lo') { let b = -1; for (let i = 0; i < n; i++) if (top[i] === 'head' && Math.abs(p[i * 3]) < .004 && q[i * 3 + 2] > .85 && c[i * 4 + 1] > .3 && c[i * 4 + 1] < .5 && p[i * 3 + 1] > .76 && p[i * 3 + 1] < .9 && (b < 0 || p[i * 3 + 2] > p[b * 3 + 2])) b = i;
    if (b >= 0) for (let i = 0; i < n; i++) if (top[i] === 'head' && c[i * 4 + 1] >= .02 && Math.abs(p[i * 3]) < .02 && p[i * 3 + 1] > p[b * 3 + 1] - .012 && p[i * 3 + 1] < p[b * 3 + 1] + .05 && p[i * 3 + 2] > p[b * 3 + 2] - .032 && Math.abs(c[i * 4] - c[b * 4]) + Math.abs(c[i * 4 + 2] - c[b * 4 + 2]) + Math.abs(c[i * 4 + 3] - c[b * 4 + 3]) < .05) { setG(i); nose++; } }
  //   有的鼻子减到只剩一片（正反两个三角形贴在一起）：从哪边看，背面那个的外壳都压在正面那个上，整片是黑的。这样贴在一起的一对，三个角都不描
  let fin = 0;
  if (lv === 'lo') { const at = i => Math.round(p[i * 3] * 2e4) + ',' + Math.round(p[i * 3 + 1] * 2e4) + ',' + Math.round(p[i * 3 + 2] * 2e4), one = new Map();
    for (let t = 0; t < nt; t++) { const v = [idx[t * 3], idx[t * 3 + 1], idx[t * 3 + 2]]; if (top[v[0]] !== 'head' || q[v[0] * 3 + 2] < .3 && q[v[1] * 3 + 2] < .3) continue; const k = v.map(at).sort().join('|'), o = one.get(k); if (!o) { one.set(k, v); continue; } fin++; [...v, ...o].forEach(setG); } }
  // ③ 盖着的
  let cut = 0;
  if (CUT[id]) { const keep = [], v3 = i => [p[i * 3], p[i * 3 + 1], p[i * 3 + 2]], n3 = i => [q[i * 3], q[i * 3 + 1], q[i * 3 + 2]];
    for (let t = 0; t < nt; t++) { const a = idx[t * 3], b = idx[t * 3 + 1], d = idx[t * 3 + 2], k = [c[a * 4], c[a * 4 + 2], c[a * 4 + 3]]; if (CUT[id]([a, b, d].map(v3), k, [a, b, d].map(n3))) cut++; else keep.push(a, b, d); }
    if (cut) I.setArray(n < 65536 ? new Uint16Array(keep) : new Uint32Array(keep)); }
  await doc.transform(L.fn.reorder({ encoder: L.mo.MeshoptEncoder, target: 'size' }));   // 重排一下（顺带丢掉没人用的顶点），不然比原来大
  if (rx && Object.keys(rx).length) doc.getRoot().setExtras(rx);
  const glb = minifyGlb(await L.io.writeBinary(doc), ex); fs.writeFileSync(dst, glb);
  return { bytes: glb.byteLength, tris: nt - cut, lining, nose, fin, cut };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) { const [a, b, id, lv] = process.argv.slice(2); console.log(id, lv, JSON.stringify(await tidy(a, b, id, lv))); }
