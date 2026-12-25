// 粗模型上两处小毛病的修法：node tools/people4/fixlo.mjs farmerF|prof 进.glb 出.glb（出的放 art/<id>/lo/，再 publish.js <id> --lo）
//   farmerF：帽子里面看不见的头发去掉（从帽箍、帽檐上戳出来的黑点）；帽檐底面里圈往下一点；围裙补上朝里的那一面（原来从后面看是一条黑）
//   prof：后脑勺垫底那层头发的上沿往里收（从外层戳出一条线）
import fs from 'node:fs';
const { lib, minifyGlb, readAssetExtras } = await import('../mon3d/glbopt.mjs'); const L = await lib(), [who, a, o] = process.argv.slice(2);
const ex = readAssetExtras(a), d = await L.io.read(a), pr = d.getRoot().listMeshes()[0].listPrimitives()[0], at = s => pr.getAttribute(s), P = at('POSITION'), C = at('COLOR_0'), A = pr.getIndices(); let I = [...A.getArray()]; const n = P.getCount();
let y0 = 1e9, y1 = -1e9; for (let i = 0; i < n; i++) { const v = P.getElement(i, []); y0 = Math.min(y0, v[1]); y1 = Math.max(y1, v[1]); } const H = y1 - y0;
const get = i => { const v = P.getElement(i, []); return [v[0] / H, (v[1] - y0) / H, v[2] / H]; }, set = (i, v) => P.setElement(i, [v[0] * H, v[1] * H + y0, v[2] * H]);
const ink = (i, r, g, b, e = .02) => { const c = C.getElement(i, []); return Math.abs(c[0] - r) < e && Math.abs(c[2] - g) < e && Math.abs(c[3] - b) < e; };
const add = new Map(), dup = i => { if (add.has(i)) return add.get(i); const j = n + add.size; add.set(i, j); return j; }; let msg = '';
if (who === 'farmerF') {
  const hat = i => ink(i, .255, .155, .085, .012) || ink(i, .18, .10, .05, .012) && get(i)[1] > .922 && Math.hypot(get(i)[0], get(i)[2]) > .055, keep = []; let gone = 0;
  for (let t = 0; t < I.length; t += 3) { const T = [I[t], I[t + 1], I[t + 2]]; if (T.every(i => get(i)[1] > .9315 && !hat(i)) && T.some(i => get(i)[1] > .94)) { gone++; continue; } keep.push(...T); } I = keep;
  const used = new Set(I); let pull = 0, down = 0;
  for (const i of used) { const v = get(i); if (!hat(i) && v[1] > .936) { set(i, [v[0] * .9, .936 + (v[1] - .936) * .4, .004 + (v[2] - .004) * .9]); pull++; } }
  for (const i of used) { const v = get(i), N = at('NORMAL').getElement(i, []); if (ink(i, .25, .15, .08, .008) && N[1] < -.3 && Math.hypot(v[0], v[2]) < .08 && v[1] > .915) { set(i, [v[0], v[1] - .006, v[2]]); down++; } }
  let back = 0; const more = []; for (let t = 0; t < I.length; t += 3) { const T = [I[t], I[t + 1], I[t + 2]], V = T.map(get); if (!T.every(i => ink(i, .28, .18, .12, .012)) || !V.every(v => v[2] > .02 && v[1] < .592 && v[1] > .27) || !V.some(v => Math.abs(v[0]) > .055)) continue;
    const u = V[1].map((x, k) => x - V[0][k]), w = V[2].map((x, k) => x - V[0][k]), nn = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]], l = Math.hypot(...nn); if (l < 2.5e-4 || nn[2] / l < .1) continue; more.push(dup(T[0]), dup(T[2]), dup(T[1])); back++; }
  I.push(...more); msg = `帽子里去掉 ${gone} 面，往里收 ${pull}，檐底 ${down}，围裙里面 ${back} 面`;
} else {
  let k = 0; for (let i = 0; i < n; i++) { const v = get(i), N = at('NORMAL').getElement(i, []); if (ink(i, .23, .15, .10, .012) && v[1] > .908 && v[1] < .934 && v[2] < .02 && v[2] > -.04 && Math.abs(v[0]) > .045 && Math.abs(v[0]) < .0625) { set(i, [v[0] * .84, v[1] - .004, v[2]]); k++; } } msg = '收进去 ' + k + ' 个顶点';
}
for (const s of pr.listSemantics()) { const q = at(s), z = q.getElementSize(), B = q.getArray(), D = new B.constructor((n + add.size) * z); D.set(B); q.setArray(D); for (const [i, j] of add) { const v = q.getElement(i, []); if (s === 'NORMAL') for (let k = 0; k < 3; k++) v[k] = -v[k]; if (s === 'COLOR_0') v[1] = 0; q.setElement(j, v); } }
A.setArray(new (n + add.size > 65535 ? Uint32Array : Uint16Array)(I)); fs.writeFileSync(o, minifyGlb(await L.io.writeBinary(d), ex)); console.log(who, msg, '；三角形', I.length / 3, '字节', fs.statSync(a).size, '→', fs.statSync(o).size);
