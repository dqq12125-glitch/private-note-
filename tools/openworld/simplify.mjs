// 减面：二次误差、半边收缩（留下来的点都是原来的点，所以法线、颜色直接用原来的）。只在烘焙时用，不进游戏。
// verts：Float64Array，每个点 D 个数——前三个是位置，后面是「也要尽量保住的量」（已经乘好权重，比如树林的深浅、湿沙）；idx：三角形；faceCol：每个三角形一种颜色（可以没有）
// 误差 = 和原来的面平均差多少（格）。maxErr 到了就停；target：最少减到多少个三角形；flip：新的面最多可以歪多少（点积）
export function simplify({ verts, D = 3, idx, faceCol = null, maxErr = .05, target = 0, flip = .25, borderW = 8, colW = 3, up = false }) {
  const nV = verts.length / D, nF = idx.length / 3, QN = D * (D + 1) / 2 + D + 2;   // A（上三角）、b、c、权重
  const Q = new Float64Array(nV * QN), F = Uint32Array.from(idx), dead = new Uint8Array(nF), vF = Array.from({ length: nV }, () => []), gone = new Uint8Array(nV), ver = new Uint32Array(nV);
  const p = (v, k) => verts[v * D + k], e1 = new Float64Array(D), e2 = new Float64Array(D), P = new Float64Array(D);
  const addPlane = (v, w) => {   // 三角形所在的（D 维空间里的）平面：A = I - e1e1ᵀ - e2e2ᵀ
    let d1 = 0, d2 = 0, pp = 0; for (let k = 0; k < D; k++) { d1 += P[k] * e1[k]; d2 += P[k] * e2[k]; pp += P[k] * P[k]; }
    let o = v * QN; for (let i = 0; i < D; i++) for (let j = i; j < D; j++) Q[o++] += w * ((i === j ? 1 : 0) - e1[i] * e1[j] - e2[i] * e2[j]);
    for (let i = 0; i < D; i++) Q[o++] += w * (d1 * e1[i] + d2 * e2[i] - P[i]); Q[o++] += w * (pp - d1 * d1 - d2 * d2); Q[o] += w; };
  const addN = (v, nx, ny, nz, d, w) => { let o = v * QN; const n = [nx, ny, nz]; for (let i = 0; i < D; i++) for (let j = i; j < D; j++) Q[o++] += w * (i < 3 && j < 3 ? n[i] * n[j] : 0); for (let i = 0; i < D; i++) Q[o++] += i < 3 ? w * d * n[i] : 0; Q[o++] += w * d * d; };   // 只有位置的平面（边界、换颜色的地方立一堵墙）
  const nrm = (a, b, c) => { const ux = p(b, 0) - p(a, 0), uy = p(b, 1) - p(a, 1), uz = p(b, 2) - p(a, 2), vx = p(c, 0) - p(a, 0), vy = p(c, 1) - p(a, 1), vz = p(c, 2) - p(a, 2); return [uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx]; };
  let live = 0; const edges = new Map();
  for (let f = 0; f < nF; f++) {
    const a = F[f * 3], b = F[f * 3 + 1], c = F[f * 3 + 2]; if (a === b || b === c || a === c) { dead[f] = 1; continue; } live++; vF[a].push(f); vF[b].push(f); vF[c].push(f);
    let l = 0; for (let k = 0; k < D; k++) { P[k] = p(a, k); e1[k] = p(b, k) - P[k]; e2[k] = p(c, k) - P[k]; l += e1[k] * e1[k]; } l = Math.sqrt(l) || 1; let d = 0; for (let k = 0; k < D; k++) { e1[k] /= l; } for (let k = 0; k < D; k++) d += e1[k] * e2[k]; let l2 = 0; for (let k = 0; k < D; k++) { e2[k] -= d * e1[k]; l2 += e2[k] * e2[k]; } l2 = Math.sqrt(l2); if (l2 < 1e-12) continue; for (let k = 0; k < D; k++) e2[k] /= l2;
    const w = l * l2 / 2 / 3; addPlane(a, w); addPlane(b, w); addPlane(c, w);
    for (const [x, y] of [[a, b], [b, c], [c, a]]) { const k = x < y ? x * nV + y : y * nV + x, e = edges.get(k); if (e === undefined) edges.set(k, f); else edges.set(k, e < 0 ? -2 : faceCol && Math.hypot(faceCol[e * 3] - faceCol[f * 3], faceCol[e * 3 + 1] - faceCol[f * 3 + 1], faceCol[e * 3 + 2] - faceCol[f * 3 + 2]) > .05 ? -3 - e : -1); }
  }
  const wall = (x, y, f, wk) => { const n = nrm(F[f * 3], F[f * 3 + 1], F[f * 3 + 2]), nl = Math.hypot(...n) || 1, ex = p(y, 0) - p(x, 0), ey = p(y, 1) - p(x, 1), ez = p(y, 2) - p(x, 2), el = Math.hypot(ex, ey, ez) || 1; let a = (ey * n[2] - ez * n[1]) / nl / el, b = (ez * n[0] - ex * n[2]) / nl / el, c = (ex * n[1] - ey * n[0]) / nl / el; const l = Math.hypot(a, b, c) || 1; a /= l; b /= l; c /= l; const d = -(a * p(x, 0) + b * p(x, 1) + c * p(x, 2)), w = el * el * wk / 4; addN(x, a, b, c, d, w); addN(y, a, b, c, d, w); };
  for (const [k, e] of edges) { if (e >= 0) wall(Math.floor(k / nV), k % nV, e, borderW); else if (e <= -3) wall(Math.floor(k / nV), k % nV, -3 - e, colW); }
  const cost = (u, v) => { let ou = u * QN, ov = v * QN, s = 0; const base = v * D; for (let i = 0; i < D; i++) for (let j = i; j < D; j++) { s += (Q[ou++] + Q[ov++]) * verts[base + i] * verts[base + j] * (i === j ? 1 : 2); } for (let i = 0; i < D; i++) s += 2 * (Q[ou++] + Q[ov++]) * verts[base + i]; s += Q[ou++] + Q[ov++]; const w = Q[ou] + Q[ov]; return Math.max(0, s) / (w || 1); };
  // 堆
  let hc = [], hu = [], hv = [], hs = []; const lt = (i, j) => hc[i] < hc[j], sw = (i, j) => { let t = hc[i]; hc[i] = hc[j]; hc[j] = t; t = hu[i]; hu[i] = hu[j]; hu[j] = t; t = hv[i]; hv[i] = hv[j]; hv[j] = t; t = hs[i]; hs[i] = hs[j]; hs[j] = t; };
  const push = (c, u, v) => { hc.push(c); hu.push(u); hv.push(v); hs.push(ver[u] + ver[v]); let i = hc.length - 1; while (i) { const q = (i - 1) >> 1; if (!lt(i, q)) break; sw(i, q); i = q; } };
  const pop = () => { const r = [hc[0], hu[0], hv[0], hs[0]], n = hc.length - 1; sw(0, n); hc.pop(); hu.pop(); hv.pop(); hs.pop(); let i = 0; for (;;) { let l = i * 2 + 1, m = i; if (l < n && lt(l, m)) m = l; if (l + 1 < n && lt(l + 1, m)) m = l + 1; if (m === i) break; sw(i, m); i = m; } return r; };
  const E2 = maxErr * maxErr, tryPush = (a, b) => { const x = cost(a, b), y = cost(b, a); if (x <= y) { if (x <= E2) push(x, a, b); } else if (y <= E2) push(y, b, a); };
  for (const k of edges.keys()) tryPush(Math.floor(k / nV), k % nV);
  edges.clear();
  const nbr = v => { const s = new Set(); for (const f of vF[v]) if (!dead[f]) { s.add(F[f * 3]); s.add(F[f * 3 + 1]); s.add(F[f * 3 + 2]); } s.delete(v); return s; };
  const can = (u, v) => { let sh = 0; const nu = nbr(u), nv = nbr(v); let com = 0; for (const x of nu) if (nv.has(x)) com++; for (const f of vF[u]) { if (dead[f]) continue; const a = F[f * 3], b = F[f * 3 + 1], c = F[f * 3 + 2]; if (a === v || b === v || c === v) { sh++; continue; } const n0 = nrm(a, b, c), n1 = nrm(a === u ? v : a, b === u ? v : b, c === u ? v : c), l0 = Math.hypot(...n0), l1 = Math.hypot(...n1); if (l1 < 1e-9 || n0[0] * n1[0] + n0[1] * n1[1] + n0[2] * n1[2] < flip * l0 * l1 || up && n1[1] <= 0) return false; const la = Math.max(Math.hypot(p(v, 0) - p(a === u ? c : a, 0), p(v, 2) - p(a === u ? c : a, 2)), 1e-9); if (l1 < 4e-4 * la * la) return false; } return sh > 0 && com <= sh; };
  while (hc.length && live > target) {
    const [, u, v, s] = pop(); if (gone[u] || gone[v] || s !== ver[u] + ver[v]) continue;
    if (!can(u, v)) { const y = cost(v, u); if (y <= E2 && can(v, u)) { merge(v, u); } continue; }
    merge(u, v);
  }
  function merge(u, v) { gone[u] = 1; for (let k = 0; k < QN; k++) Q[v * QN + k] += Q[u * QN + k]; for (const f of vF[u]) { if (dead[f]) continue; for (let k = 0; k < 3; k++) if (F[f * 3 + k] === u) F[f * 3 + k] = v; if (F[f * 3] === F[f * 3 + 1] || F[f * 3 + 1] === F[f * 3 + 2] || F[f * 3] === F[f * 3 + 2]) { dead[f] = 1; live--; } else vF[v].push(f); } vF[u] = null; vF[v] = vF[v].filter(f => !dead[f]); ver[v]++; for (const n of nbr(v)) tryPush(v, n); }
  const out = [], face = []; for (let f = 0; f < nF; f++) if (!dead[f]) { out.push(F[f * 3], F[f * 3 + 1], F[f * 3 + 2]); face.push(f); }
  return { idx: out, face, tris: out.length / 3 };
}
// 一堆散三角形按位置焊起来：返回 { verts, idx }
export function weldPos(tri, eps = 1e-3) { const m = new Map(), v = [], idx = new Uint32Array(tri.length / 3); for (let i = 0; i < tri.length; i += 3) { const k = Math.round(tri[i] / eps) + ',' + Math.round(tri[i + 1] / eps) + ',' + Math.round(tri[i + 2] / eps); let j = m.get(k); if (j === undefined) { j = v.length / 3; m.set(k, j); v.push(tri[i], tri[i + 1], tri[i + 2]); } idx[i / 3] = j; } return { verts: Float64Array.from(v), idx }; }
// 连在一起的一块块：每块的包围盒；返回每个三角形属于哪一块、每块多大
export function parts(verts, idx) { const n = verts.length / 3, up = new Int32Array(n).map((_, i) => i), f = i => { while (up[i] !== i) i = up[i] = up[up[i]]; return i; }; for (let i = 0; i < idx.length; i += 3) { const a = f(idx[i]); up[f(idx[i + 1])] = a; up[f(idx[i + 2])] = f(a); } const box = new Map(); for (let i = 0; i < n; i++) { const r = f(i), b = box.get(r) || box.set(r, [1e9, 1e9, 1e9, -1e9, -1e9, -1e9]).get(r); for (let k = 0; k < 3; k++) { const q = verts[i * 3 + k]; if (q < b[k]) b[k] = q; if (q > b[k + 3]) b[k + 3] = q; } } const of = new Int32Array(idx.length / 3).map((_, i) => f(idx[i * 3])); return { of, size: r => { const b = box.get(r); return Math.hypot(b[3] - b[0], b[4] - b[1], b[5] - b[2]); }, box }; }
