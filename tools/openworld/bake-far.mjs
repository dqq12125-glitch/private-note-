// 烘焙第二步：把 bake-raw.mjs 抄出来的每座岛减面、压成小数据，写成 openworld-far-data.js（游戏里直接当脚本读，不用联网）。
// node tools/openworld/bake-far.mjs --raw <中间文件目录> [--only L46]（一座岛的结果先存在中间目录里，--pack 才合成最后那个文件）
// 每座岛三种远近：0 飞近了看（地面用原来的画法，房子带门窗贴图）；1 远；2 天边。1、2 的树在游戏里开机时拼（省得数据太大）。你好岛、彩色文具岛另有一份「脚下」的地面（n）。
import fs from 'fs'; import path from 'path'; import { execFileSync } from 'child_process'; import { fileURLToPath } from 'url'; import { simplify, weldPos, parts } from './simplify.mjs';
const HERE = path.dirname(fileURLToPath(import.meta.url)), ROOT = path.resolve(HERE, '../..'), arg = (n, d) => { const i = process.argv.indexOf('--' + n); return i < 0 ? d : process.argv[i + 1]; }, RAW = arg('raw', 'C:/Claude/handoff/openworld/trial/far-tmp/raw'), only = arg('only', ''), NEAR = ['L46', 'L7'];
const buf = s => { const b = Buffer.from(s, 'base64'); return b.buffer.slice(b.byteOffset, b.byteOffset + b.length); }, f32 = s => new Float32Array(buf(s)), u8 = s => new Uint8Array(buf(s));
const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), sst = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); }, lerp = (a, b, t) => a + (b - a) * t;
const QP = 128;   // 位置 1/128 格一档
function packer() { const chunks = [], head = {}; let off = 0; return { add(name, arr) { const b = Buffer.from(arr.buffer, arr.byteOffset, arr.byteLength), pad = (4 - (off & 3)) & 3; if (pad) { chunks.push(Buffer.alloc(pad)); off += pad; } head[name] = [off, arr.length, arr.constructor.name[0] === 'U' ? (arr.BYTES_PER_ELEMENT === 1 ? 'u8' : arr.BYTES_PER_ELEMENT === 2 ? 'u16' : 'u32') : arr.BYTES_PER_ELEMENT === 1 ? 'i8' : 'i16']; chunks.push(b); off += b.length; }, done: () => ({ head, bin: Buffer.concat(chunks) }) }; }
function bakeIsle(id) {
  const o = JSON.parse(fs.readFileSync(RAW + '/' + id + '.json')), pk = packer(), cxz = [o.W / 2, o.H / 2], log = [];
  const near = NEAR.includes(id), { nx, nz, S, X0, Z0 } = o, h = f32(o.hgt), sd = f32(o.sd), dW = f32(o.dWalk), hill = f32(o.hill);
  // ---- 地形 ----
  const CUT = -1.8, idx = [], map = new Int32Array(nx * nz).fill(-1), src = [];
  for (let j = 0; j < nz - 1; j++) for (let i = 0; i < nx - 1; i++) { const a = j * nx + i, b = a + 1, c = a + nx, d = c + 1; if (sd[a] < CUT && sd[b] < CUT && sd[c] < CUT && sd[d] < CUT) continue; for (const k of [a, c, b, b, c, d]) { if (map[k] < 0) { map[k] = src.length; src.push(k); } idx.push(map[k]); } }
  const N = new Float32Array(nx * nz * 3), fw = new Float32Array(nx * nz * 2);
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { const q = j * nx + i, a = h[j * nx + Math.max(0, i - 1)], b = h[j * nx + Math.min(nx - 1, i + 1)], c = h[Math.max(0, j - 1) * nx + i], d = h[Math.min(nz - 1, j + 1) * nx + i], vx = (a - b) * S / 2, vz = (c - d) * S / 2, l = Math.hypot(vx, 1, vz); N[q * 3] = vx / l; N[q * 3 + 1] = 1 / l; N[q * 3 + 2] = vz / l; const s = sd[q]; fw[q * 2] = s > 0 ? Math.max(sst(.7, 2.6, dW[q]) * sst(.2, 1.4, s), sst(.4, 2.2, hill[q])) : 0; fw[q * 2 + 1] = s > 0 ? 1 - sst(0, .8, s) : 1; }
  const terr = (name, err, wF, wN, u) => {
    const D = 3 + (wF ? 2 : 0) + (wN ? 2 : 0), V = new Float64Array(src.length * D); src.forEach((k, q) => { let a = q * D; V[a++] = X0 + (k % nx) / S; V[a++] = h[k] + o.y; V[a++] = Z0 + Math.floor(k / nx) / S; if (wF) { V[a++] = fw[k * 2] * wF; V[a++] = fw[k * 2 + 1] * wF; } if (wN) { V[a++] = N[k * 3] * wN; V[a++] = N[k * 3 + 2] * wN; } });
    const cf = RAW + '/out/' + id + '.' + name + '-' + err + '-' + wF + '-' + wN + '.idx', r = fs.existsSync(cf) ? { idx: Array.from(new Uint32Array(buf(fs.readFileSync(cf).toString('base64')))) } : simplify({ verts: V, D, idx, maxErr: err, up: true }); r.tris = r.idx.length / 3; if (!fs.existsSync(cf)) { fs.mkdirSync(RAW + '/out', { recursive: true }); fs.writeFileSync(cf, Buffer.from(Uint32Array.from(r.idx).buffer)); } const m = new Map(), vs = [], ix = r.idx.map(q => { let j = m.get(q); if (j === undefined) { j = vs.length; m.set(q, j); vs.push(q); } return j; });
    const P = new Int16Array(vs.length * 3), Nn = new Int8Array(vs.length * 4), C = new Uint8Array(vs.length * 2);
    vs.forEach((q, i) => { const k = src[q]; P[i * 3] = Math.round((V[q * D] - cxz[0]) * QP); P[i * 3 + 1] = Math.round(V[q * D + 1] * QP); P[i * 3 + 2] = Math.round((V[q * D + 2] - cxz[1]) * QP); Nn[i * 4] = Math.round(N[k * 3] * 127); Nn[i * 4 + 1] = Math.round(N[k * 3 + 1] * 127); Nn[i * 4 + 2] = Math.round(N[k * 3 + 2] * 127); C[i * 2] = Math.round(fw[k * 2] * 255); C[i * 2 + 1] = Math.round(fw[k * 2 + 1] * 255); });
    pk.add(name + 'p', P); pk.add(name + 'n', Nn); if (u) pk.add(name + 'c', C); pk.add(name + 'i', vs.length > 65535 ? Uint32Array.from(ix) : Uint16Array.from(ix)); log.push(name + ' ' + r.tris); };
  if (near) terr('n', .014, .10, .10, 1);
  terr('t0', .045, .16, .2, 1); terr('t1', .11, 0, .35, 0); terr('t2', .35, 0, .6, 0);
  // ---- 静物、道具、房子 ----
  const mul = (P, m) => { const out = new Float32Array(P.length); for (let i = 0; i < P.length; i += 3) { const x = P[i], y = P[i + 1], z = P[i + 2]; out[i] = m[0] * x + m[4] * y + m[8] * z + m[12]; out[i + 1] = m[1] * x + m[5] * y + m[9] * z + m[13]; out[i + 2] = m[2] * x + m[6] * y + m[10] * z + m[14]; } return out; };
  const bag = () => ({ p: [], c: [] }), put = (B, P, col) => { for (let i = 0; i < P.length; i++) B.p.push(P[i]); for (let i = 0; i < col.length; i++) B.c.push(col[i]); };
  const faceCols = (q, n, tint) => { const c = q.c && f32(q.c), out = new Float32Array(n * 3); for (let i = 0; i < n; i++) for (let k = 0; k < 3; k++) out[i * 3 + k] = (c ? (c[i * 9 + k] + c[i * 9 + 3 + k] + c[i * 9 + 6 + k]) / 3 : .7) * (tint ? tint[k] : 1); return out; };
  const slim = (P, col, err, drop, colW = 3, borderW = 2, target = 0) => {   // 一堆散三角形 → 减面后的散三角形；drop：小于这么大的零件整块不要
    const w = weldPos(P, 2e-3); let ix = Array.from(w.idx), fc = Array.from(col);
    if (drop) { const pt = parts(w.verts, w.idx), i2 = [], c2 = []; for (let f = 0; f < pt.of.length; f++) if (pt.size(pt.of[f]) >= drop) { i2.push(ix[f * 3], ix[f * 3 + 1], ix[f * 3 + 2]); c2.push(fc[f * 3], fc[f * 3 + 1], fc[f * 3 + 2]); } ix = i2; fc = c2; }
    if (!ix.length) return { P: [], C: [] };
    // 同一个面正反各画了一遍的只留一遍
    const r = simplify({ verts: w.verts, idx: ix, faceCol: fc, maxErr: err, target, flip: .15, borderW, colW }), Po = [], Co = []; r.idx.forEach(v => Po.push(w.verts[v * 3], w.verts[v * 3 + 1], w.verts[v * 3 + 2])); r.face.forEach(f => Co.push(fc[f * 3], fc[f * 3 + 1], fc[f * 3 + 2])); return { P: Po, C: Co }; };
  const L0 = bag(), R0 = bag(), L1 = bag(), L2 = bag(), g0 = o.terr.uG0, Y = o.y, cnt = {};
  const tally = (k, n) => { cnt[k] = (cnt[k] || 0) + Math.round(n); };
  const statics = { solid: bag(), rock: bag() };
  o.parts.filter(q => q.part === 'statics' || q.part === 'falls').forEach(q => { const P = mul(f32(q.p), q.m), col = faceCols(q, P.length / 9); if (q.key === 'terrain') for (let i = 0; i < col.length; i += 3) { col[i] = g0[0]; col[i + 1] = g0[1]; col[i + 2] = g0[2]; } put(q.key === 'rock' ? statics.rock : statics.solid, P, col); });
  for (const [k, B] of Object.entries(statics)) { if (!B.p.length) continue; const rock = k === 'rock'; let r = slim(B.p, B.c, rock ? .05 : .025, .25); put(rock ? R0 : L0, r.P, r.C); tally(k + '0', r.P.length / 9); r = slim(B.p, B.c, rock ? .17 : .1, 1.0, rock ? .2 : 1, rock ? .3 : 1); put(L1, r.P, r.C); tally(k + '1', r.P.length / 9); r = slim(B.p, B.c, rock ? .8 : .3, 3, rock ? .02 : .3, rock ? .05 : .3); put(L2, r.P, r.C); tally(k + '2', r.P.length / 9); }
  o.parts.filter(q => q.part === 'props').forEach(q => { const P = f32(q.p), n = P.length / 9, inst = q.inst ? f32(q.inst) : Float32Array.from(q.m); let y1 = -1e9, y0 = 1e9; for (let i = 1; i < P.length; i += 3) { y1 = Math.max(y1, P[i]); y0 = Math.min(y0, P[i]); } const hh = y1, col = faceCols(q, n);
    const lv = [hh > .45 ? slim(P, col, .03, .12) : null, hh > 1.0 ? slim(P, col, .13, .5, 1, .6) : null, hh > 2.4 ? slim(P, col, .35, 1.4, .3, .2) : null];
    for (let k = 0; k < inst.length; k += 16) { const m = inst.subarray(k, k + 16); lv.forEach((r, i) => { if (!r || !r.P.length) return; put([L0, L1, L2][i], mul(r.P, m), r.C); tally('prop' + i, r.P.length / 9); }); } });
  o.spin.forEach(q => { const P = mul(f32(q.p), q.m), col = faceCols(q, P.length / 9); [[L0, .03, 0], [L1, .12, .4], [L2, .3, 1]].forEach(([B, e, d]) => { const r = slim(P, col, e, d); put(B, r.P, r.C); }); });
  // 码头、栈桥：木板太薄，减面会减没，远看两座岛就断开了——按格子铺成一块块大木板（每块两个三角形）
  { const cl = u8(o.cell), at = f32(o.at), used = new Uint8Array(cl.length), W2 = o.W * 2 + 1, pier = (x, y) => x < o.W && y < o.H && (cl[y * o.W + x] & 3) === 3 && !used[y * o.W + x], hy = (x, y) => at[(y * 2 + 1) * W2 + x * 2 + 1]; let n = 0;
    for (let y = 0; y < o.H; y++) for (let x = 0; x < o.W; x++) { if (!pier(x, y)) continue; const h0 = hy(x, y); let e = x + 1; while (pier(e, y) && Math.abs(hy(e, y) - h0) < .06) e++; let b = y + 1; for (;; b++) { let ok = true; for (let q = x; q < e; q++) if (!pier(q, b) || Math.abs(hy(q, b) - h0) > .06) { ok = false; break; } if (!ok) break; } for (let j = y; j < b; j++) used.fill(1, j * o.W + x, j * o.W + e);
      const q = h0 - Y + .02, P = [x, q, y, x, q, b, e, q, y, e, q, y, x, q, b, e, q, b], c = [.42, .21, .08, .42, .21, .08]; put(L1, P, c); put(L2, P, c); n += 2; } if (n) tally('pier', n); }
  // 房子：0 = 省的那种真房子（墙、屋顶是颜色，门窗招牌是贴图），1、2 只剩墙和屋顶
  const dec = { p: [], u: [] }, H0 = bag(), rng = [];
  o.parts.filter(q => q.part === 'buildings').forEach(q => { const P = mul(f32(q.p), q.m); if (q.key === 'bldDecal') { rng[rng.length - 1][3] = P.length / 3; for (const v of P) dec.p.push(v); for (const v of f32(q.u)) dec.u.push(v); return; } if (q.key !== 'bld') return; const col = faceCols(q, P.length / 9); if (near) { rng.push([H0.p.length / 3, P.length / 3, dec.p.length / 3, 0]); put(H0, P, col); } else { rng.push([0, 0, 0, 0]); put(L0, P, col); } tally('house0', P.length / 9); let r = slim(P, col, .09, .7); put(L1, r.P, r.C); tally('house1', r.P.length / 9); r = slim(P, col, .22, 1.6); put(L2, r.P, r.C); tally('house2', r.P.length / 9); });
  const flat = (name, B, extra) => { const n = B.p.length / 9, P = new Int16Array(n * 9), C = new Uint8Array(n * 3); for (let i = 0; i < n * 9; i++) P[i] = Math.round((B.p[i] + (i % 3 === 0 ? -cxz[0] : i % 3 === 1 ? Y : -cxz[1])) * QP); for (let i = 0; i < n * 3; i++) C[i] = Math.round(Math.sqrt(clamp(B.c[i], 0, 1)) * 255); pk.add(name + 'p', P); pk.add(name + 'c', C); log.push(name + ' ' + n); };
  if (near) { flat('h0', H0); pk.add('hr', Uint16Array.from(rng.flat())); } flat('s0', L0); flat('r0', R0); flat('s1', L1); flat('s2', L2); flat('d0', { p: dec.p, c: new Array(dec.p.length / 3).fill(1) }); pk.add('d0u', Uint16Array.from(dec.u, v => Math.round(clamp(v, 0, 1) * 65535)));
  // ---- 树 ----
  const kinds = [], tints = [], TR = 15, tn = o.trees.length / 1, trees = o.trees;   // [x, y, z, s, ry, r, g, b, 种类]
  const T = trees.map(t => t), kid = k => { let i = kinds.indexOf(k); if (i < 0) { i = kinds.length; kinds.push(k); } return i; }, tp = new Int16Array(T.length * 3), tb = new Uint8Array(T.length * 6);
  T.forEach((t, i) => { tp[i * 3] = Math.round((t[0] - cxz[0]) * QP); tp[i * 3 + 1] = Math.round(t[1] * QP); tp[i * 3 + 2] = Math.round((t[2] - cxz[1]) * QP); tb[i * 6] = clamp(Math.round(t[3] * 64), 1, 255); tb[i * 6 + 1] = Math.round(((t[4] / 6.2831853 + 1) % 1) * 256) & 255; for (let k = 0; k < 3; k++) tb[i * 6 + 2 + k] = clamp(Math.round(t[5 + k] / 1.6 * 255), 0, 255); tb[i * 6 + 5] = kid(t[8]); });
  pk.add('tp', tp); pk.add('tb', tb);
  // 树的样子：C = 省的那种树原样，A、B = 再减面（A 约 20 个三角形，B 约 9 个）。颜色带着，法线用原来的（远处还是圆圆的）。kk：第几种树用哪一套，-1 = 远处不画
  const kits = [], kk = kinds.map(k0 => { const big = { main0: 'main2', main0a: 'main2', main0b: 'main2', main1: 'main2', main1b: 'main2', side0a: 'side2', side0b: 'side2', side1: 'side2', moundn: 'mound' }, kn = o.kits[big[k0]] ? big[k0] : k0; if (!o.kits[kn] || k0.startsWith('bush')) return -1; let i = kits.indexOf(kn); if (i < 0) { i = kits.length; kits.push(kn); } return i; });
  kits.forEach((kn, ki) => { const q = o.kits[kn], P = f32(q.p), Nn = f32(q.n), col = f32(q.c), n = P.length / 9; let y1 = 0; for (let i = 1; i < P.length; i += 3) y1 = Math.max(y1, P[i]);
    const w = weldPos(P, 2e-3), vn = new Float64Array(w.verts.length), vc = new Float64Array(w.verts.length), vw = new Float64Array(w.verts.length / 3); w.idx.forEach((v, i) => { for (let a = 0; a < 3; a++) { vn[v * 3 + a] += Nn[i * 3 + a]; vc[v * 3 + a] += col[i * 3 + a]; } vw[v]++; });
    const D = 6, V = new Float64Array(w.verts.length / 3 * D); for (let v = 0; v < vw.length; v++) for (let a = 0; a < 3; a++) { V[v * D + a] = w.verts[v * 3 + a]; V[v * D + 3 + a] = vc[v * 3 + a] / vw[v] * .5 * y1 * .4; }
    // 你好岛的圆树：省的那种本来是趴在地上的一团，这里抬起来、底下加一根三棱的树干，远看还是一棵树
    const lift = near && kn === 'side2'; if (lift) { for (let i = 0; i < w.verts.length; i += 3) { w.verts[i] *= .76; w.verts[i + 1] = 1.5 + (w.verts[i + 1] - .6) * 1.2; w.verts[i + 2] *= .76; } for (let v = 0; v < vw.length; v++) for (let a = 0; a < 3; a++) V[v * D + a] = w.verts[v * 3 + a]; }
    const trunk = (nm, p, nn, c) => { for (let k = 0; k < (nm === 'B' ? 1 : 3); k++) { const a = k / 3 * 6.28318, e = (k + 1) / 3 * 6.28318, P = (q, r, y) => [Math.cos(q) * r, y, Math.sin(q) * r].map(t => Math.round(t * 512)); [P(a, .16, 0), P(a, .1, 1), P(e, .16, 0), P(e, .16, 0), P(a, .1, 1), P(e, .1, 1)].forEach(t => { p.push(...t); nn.push(Math.round(Math.cos((a + e) / 2) * 127), 0, Math.round(Math.sin((a + e) / 2) * 127)); c.push(92, 66, 48); }); } };
    const put3 = (nm, idx) => { const out = [], on = [], oc = []; idx.forEach(v => { for (let a = 0; a < 3; a++) { out.push(Math.round(w.verts[v * 3 + a] * 512)); oc.push(Math.round(Math.sqrt(clamp(vc[v * 3 + a] / vw[v], 0, 1)) * 255)); } const l = Math.hypot(vn[v * 3], vn[v * 3 + 1], vn[v * 3 + 2]) || 1; for (let a = 0; a < 3; a++) on.push(Math.round(vn[v * 3 + a] / l * 127)); }); if (near && kn === 'side2') trunk(nm, out, on, oc); pk.add('k' + ki + nm + 'p', Int16Array.from(out)); pk.add('k' + ki + nm + 'n', Int8Array.from(on)); pk.add('k' + ki + nm + 'c', Uint8Array.from(oc)); log.push(kn + nm + ' ' + n + '→' + idx.length / 3); };
    // 棕榈：叶子原来是镂空的贴片，远处换成一片片两截的三角叶（不然只剩一根树干顶着个小球）
    const palm = (o.theme === 'hello' || o.theme === 'circus') && kn === 'main2' || o.theme === 'jungle' && kn === 'side2';
    if (palm) { const hex = c => { const v = parseInt(c.slice(1), 16); return [v >> 16, v >> 8 & 255, v & 255].map(q => { q /= 255; return q <= .04045 ? q / 12.92 : Math.pow((q + .055) / 1.055, 2.4); }); }, mx = (a, b, t) => a.map((v, i) => lerp(v, b[i], t)), md = hex(o.pal.tree || '#3f9a4a'), hi = hex(o.pal.treeHi || '#6cc15a'), dk = md.map(v => v * .5), tip = mx(hi, hex('#f1e88a'), .22), tr = hex('#b0824f');
      const make = (nm, nF, side, two) => { const p = [], nn = [], c = [], T = (pts, cs, ns) => pts.forEach((q, i) => { p.push(...q.map(v => Math.round(v * 512))); c.push(...cs[i].map(v => Math.round(Math.sqrt(v) * 255))); nn.push(...ns[i].map(v => Math.round(v * 127))); }), tp = [.29, 2.15, 0], cz = Math.PI * 2;
        for (let k = 0; k < side; k++) { const a = k / side * cz + .5, b = (k + 1) / side * cz + .5, P = (q, r, y, x) => [x + Math.cos(q) * r, y, Math.sin(q) * r], N = q => [Math.cos(q), 0, Math.sin(q)], a0 = P(a, .17, -.1, 0), b0 = P(b, .17, -.1, 0), a1 = P(a, .09, 2.15, .29), b1 = P(b, .09, 2.15, .29); T([a0, a1, b0], [tr, tr, tr], [N(a), N(a), N(b)]); T([b0, a1, b1], [tr, tr, tr], [N(b), N(a), N(b)]); }
        for (let k = 0; k < nF; k++) { const j = ((k * 37) % 11) / 11, a = k / nF * cz + .3 + (j - .5) * .25, L = 1.42 + j * .25, w = two ? .3 : .34, ca = Math.cos(a), sa = Math.sin(a), at = (r, y, s) => [tp[0] + ca * r - sa * s, tp[1] + y, sa * r + ca * s], n1 = [-ca * .25, .97, -sa * .25], n2 = [ca * .55, .83, sa * .55], cb = mx(md, dk, .25), cm = mx(md, hi, .28 + j * .3);
          if (two) { const b0 = at(0, .02, 0), l = at(L * .5, .24 + j * .12, w), r = at(L * .5, .24 + j * .12, -w), t = at(L, -.42 - j * .3, 0); T([b0, l, r], [cb, cm, cm], [n1, n1, n1]); T([l, t, r], [cm, tip, cm], [n2, n2, n2]); } else T([at(0, .12, w), at(L * .95, -.2 - j * .2, 0), at(0, .12, -w)], [cm, tip, cm], [n1, n2, n1]); }
        pk.add('k' + ki + nm + 'p', Int16Array.from(p)); pk.add('k' + ki + nm + 'n', Int8Array.from(nn)); pk.add('k' + ki + nm + 'c', Uint8Array.from(c)); log.push(kn + nm + ' 棕榈 ' + p.length / 9); };
      if (!near) make('C', 9, 4, 1); make('A', 7, 3, 1); make('B', 6, 2, 0); tints.push(0); return; }
    // 铅笔树、棒棒糖树：靠的就是「直直的笔杆」「圆圆的糖」，自动减面会减歪，这里照尺寸重新搭一个省的（纯白的地方按每一棵的颜色染）
    const pencil = o.theme === 'crayon' && kn === 'main2', lolli = o.theme === 'party' && kn === 'main2';
    if (pencil || lolli) { const WH = [1, 1, 1], W2 = [.98, .98, .98], WD = [.888, .624, .323], out = [];
      const mk = () => { const p = [], nn = [], c = []; return { p, nn, c, T: (pts, cs, ns) => pts.forEach((v, i) => { p.push(...v.map(q => Math.round(q * 512))); nn.push(...(ns[i] || ns[0]).map(q => Math.round(q * 127))); c.push(...(cs[i] || cs[0]).map(q => Math.round(Math.sqrt(q) * 255))); }), done: nm => { pk.add('k' + ki + nm + 'p', Int16Array.from(p)); pk.add('k' + ki + nm + 'n', Int8Array.from(nn)); pk.add('k' + ki + nm + 'c', Uint8Array.from(c)); out.push(nm + p.length / 9); } }; };
      const ring = (b, sd, r0, y0, r1, y1, col, ny) => { for (let k = 0; k < sd; k++) { const a = k / sd * 6.28318, e = (k + 1) / sd * 6.28318, m = (a + e) / 2, P = (q, r, y) => [Math.cos(q) * r, y, Math.sin(q) * r], N = [[Math.cos(m) * Math.sqrt(1 - ny * ny), ny, Math.sin(m) * Math.sqrt(1 - ny * ny)]]; if (r1 > 0) { b.T([P(a, r0, y0), P(a, r1, y1), P(e, r0, y0)], [col], N); b.T([P(e, r0, y0), P(a, r1, y1), P(e, r1, y1)], [col], N); } else b.T([P(a, r0, y0), [0, y1, 0], P(e, r0, y0)], [col], N); } };
      const disc = (b, sd, R, y, d) => { for (const f of [1, -1]) for (let k = 0; k < sd; k++) { const a = k / sd * 6.28318, e = (k + 1) / sd * 6.28318, P = q => [Math.cos(q) * R, y + Math.sin(q) * R, 0], N = q => [Math.cos(q) * .55, Math.sin(q) * .55, f * .8]; const t = [P(a), P(e), [0, y, f * d]]; b.T(f > 0 ? t : [t[1], t[0], t[2]], [k & 1 ? W2 : WH], f > 0 ? [N(a), N(e), [0, 0, 1]] : [N(e), N(a), [0, 0, -1]]); } };
      for (const nm of ['C', 'A', 'B']) { if (nm === 'C' && near) continue; const b = mk();
        if (pencil) { const top = y1, neck = top - .42, sd = nm === 'B' ? 3 : 5, r = nm === 'B' ? .23 : .21; ring(b, sd, r, 0, r, neck, WH, 0); ring(b, sd, r, neck, 0, top, WD, .42); if (nm !== 'B') ring(b, 3, r * .42, top - .15, 0, top + .02, WH, .4); }
        else { ring(b, nm === 'B' ? 2 : 3, .055, 0, .05, .98, W2, 0); disc(b, nm === 'C' ? 12 : nm === 'A' ? 8 : 6, .48, 1.36, nm === 'C' ? .2 : .3); } b.done(nm); }
      log.push(kn + (pencil ? ' 铅笔 ' : ' 棒棒糖 ') + out.join('/')); tints.push(1); return; }
    if (!near) put3('C', Array.from(w.idx)); [['A', kn === 'mound' ? 12 : 22], ['B', kn === 'mound' ? 6 : 10]].forEach(([nm, tg]) => put3(nm, simplify({ verts: V, D, idx: Array.from(w.idx), maxErr: 9, target: tg, flip: -.2, borderW: .05 }).idx)); tints.push(q.tint); });
  if (!near) pk.add('at', Int16Array.from(f32(o.at), v => Math.round(clamp(v, -120, 120) * 256)));   // 走在上面多高：半格一个数
  // ---- 每一格：水、码头（游程压缩），和不在海平面上的水面 ----
  const cell = u8(o.cell), wl = f32(o.wl), rle = []; for (let i = 0; i < cell.length;) { let j = i; const v = cell[i] & 3; while (j < cell.length && (cell[j] & 3) === v && j - i < 255) j++; rle.push(v, j - i); i = j; } pk.add('cells', Uint8Array.from(rle));
  const lev = []; for (let i = 0; i < cell.length; i++) if ((cell[i] & 1) && Math.abs(wl[i]) > .004) lev.push(i % o.W, Math.floor(i / o.W), Math.round(wl[i] * 256)); pk.add('lev', Int16Array.from(lev));
  const { head, bin } = pk.done(); fs.mkdirSync(RAW + '/out', { recursive: true }); fs.writeFileSync(RAW + '/out/' + id + '.bin', bin);
  fs.writeFileSync(RAW + '/out/' + id + '.head.json', JSON.stringify({ id, isle: o.isle, theme: o.theme, x: o.x, z: o.z, W: o.W, H: o.H, y: +o.y.toFixed(5), kinds, kk, kits, tints, head, atlasH: o.atlasH || 0, terr: o.terr }));
  fs.writeFileSync(RAW + '/out/' + id + '.mask.png', Buffer.from(o.maskN || o.mask, 'base64')); fs.writeFileSync(RAW + '/out/' + id + '.alb.png', Buffer.from(o.alb, 'base64')); fs.writeFileSync(RAW + '/out/' + id + '.shd.png', Buffer.from(o.shd, 'base64')); if (o.atlas) fs.writeFileSync(RAW + '/out/' + id + '.atlas.png', Buffer.from(o.atlas, 'base64'));
  console.log(id, o.theme, (bin.length / 1024).toFixed(0) + 'KB', log.join('，'), JSON.stringify(cnt), '树', T.length);
}
if (!process.argv.includes('--pack')) for (const f of fs.readdirSync(RAW).filter(f => /^L\d+\.json$/.test(f))) { const id = f.slice(0, -5); if (only && !only.split(',').includes(id)) continue; const t = Date.now(); bakeIsle(id); console.log('   ', Date.now() - t, 'ms'); }
// ---- 合成 openworld-far-data.js：每座岛一份，外加整片海（离岸多远的一张图 + 一批大长方形） ----
if (process.argv.includes('--pack')) {
  const vm = await import('vm'), ctx = { window: {} }; vm.runInNewContext(fs.readFileSync(path.join(ROOT, 'openworld-data.js'), 'utf8') + ';this.D=typeof OW_WORLD!=="undefined"?OW_WORLD:window.OW_WORLD;', ctx); const { W, H, x0: X0, y0: Z0 } = ctx.D, PX = 4;
  const need = new Uint8Array(W * H).fill(1), tex = new Uint8Array(W * PX * H * PX).fill(255), deepQ = [], inl = [], enc = s => Math.round(clamp(s < 2.6 ? s / 2.6 * .8 : .8 + (s - 2.6) / 4.9 * .2, 0, 1) * 255), isles = {}; let low = 0, nw = 0;
  for (const f of fs.readdirSync(RAW).filter(f => /^L\d+\.json$/.test(f))) {
    const id = f.slice(0, -5), o = JSON.parse(fs.readFileSync(RAW + '/' + f)), cell = u8(o.cell), wl = f32(o.wl), sd = f32(o.sd), sh = f32(o.shore), h = f32(o.hgt), S = o.S, ox = o.x - X0, oz = o.z - Z0, C = (x, y) => (x < 0 || y < 0 || x >= o.W || y >= o.H ? 0 : cell[y * o.W + x]), D8 = (x, y) => (C(x, y) & 8 ? 1 : 0);
    const deepAt = (px, pz) => { const gx = px - .5, gz = pz - .5, a = Math.floor(gx), b = Math.floor(gz), fx = gx - a, fz = gz - b; return lerp(lerp(D8(a, b), D8(a + 1, b), fx), lerp(D8(a, b + 1), D8(a + 1, b + 1), fx), fz); };
    for (let y = 0; y < o.H; y++) for (let x = 0; x < o.W; x++) {
      const c = C(x, y); if (!(c & 4)) continue; const g = (oz + y) * W + ox + x, wet = c & 1; let lv = wet ? wl[y * o.W + x] : 1e9;
      if (!wet) for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) if (C(x + dx, y + dy) & 1) lv = Math.min(lv, wl[(y + dy) * o.W + x + dx]);
      if (c & 32) nw++;
      if (lv > 1e8) { need[g] = 0; const q = ((y + 2) * S + 2) * o.nx + (x + 2) * S + 2; if (h[q] + o.y < .02) low++; }
      else if (Math.abs(lv) > .004) { need[g] = 2; inl.push(ox + x + X0, oz + y + Z0, Math.round(lv * 256)); }
      else { let d = 0; for (let j = 0; j <= 2; j++) for (let i = 0; i <= 2; i++) d = Math.max(d, deepAt(x + i / 2, y + j / 2)); if (d > 0) { need[g] = 2; deepQ.push(ox + x + X0, oz + y + Z0, ...[[0, 0], [1, 0], [0, 1], [1, 1]].map(([i, j]) => Math.round(deepAt(x + i, y + j) * 255))); } else need[g] = 1; }
      for (let j = 0; j < PX; j++) for (let i = 0; i < PX; i++) { let s = 0; for (const [a, b] of [[0, 0], [1, 0], [0, 1], [1, 1]]) { let v = Math.max(0, -sd[((y + 2) * S + j + b) * o.nx + (x + 2) * S + i + a]); if (c & 16) { const t = sst(1.4, 2.6, v); v = lerp(v, Math.max(1.6, sh[(y * 4 + j + b) * (o.W * 4 + 1) + x * 4 + i + a]), t); } s += v / 4; } tex[((oz + y) * PX + j) * W * PX + (ox + x) * PX + i] = enc(s); }
    }
    const head = JSON.parse(fs.readFileSync(RAW + '/out/' + id + '.head.json')), b = e => fs.readFileSync(RAW + '/out/' + id + e).toString('base64'); isles[id] = Object.assign(head, { bin: b('.bin') });
  }
  const quads = [], done = new Uint8Array(W * H), free = k => need[k] !== 2 && !done[k];
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { if (need[y * W + x] !== 1 || done[y * W + x]) continue; let e = x + 1; while (e < W && free(y * W + e)) e++; while (need[y * W + e - 1] !== 1) e--; let b = y + 1; for (; b < H; b++) { let ok = true, any = false; for (let q = x; q < e; q++) { if (!free(b * W + q)) { ok = false; break; } if (need[b * W + q] === 1) any = true; } if (!ok || !any) break; } for (let j = y; j < b; j++) done.fill(1, j * W + x, j * W + e); quads.push(X0 + x, Z0 + y, X0 + e, Z0 + b); }
  // 图片压一压：遮罩要原样（PNG），地面颜色、门窗贴图用 WebP
  fs.writeFileSync(RAW + '/out/shore.raw', tex);
  execFileSync('python', ['-c', `
import sys,glob,os
from PIL import Image
D=sys.argv[1]; W=int(sys.argv[2]); H=int(sys.argv[3])
Image.frombytes('L',(W,H),open(D+'/shore.raw','rb').read()).save(D+'/shore.png')
for f in glob.glob(D+'/L*.mask.png'): Image.open(f).convert('RGB').save(f.replace('.png','.webp'),lossless=True,quality=100,method=4)
for f in glob.glob(D+'/L*.alb.png'):
    a=Image.open(f).convert('RGBA'); px=a.convert('RGB')
    # 岛外面（没有颜色的地方）往外涂开，不然边上会透出一圈黑
    import PIL.ImageFilter as F
    base=px; m=a.split()[3]; cur=Image.composite(px,Image.new('RGB',a.size,(0,0,0)),m)
    for k in range(5):
        b=cur.filter(F.BoxBlur(2)); bm=m.filter(F.BoxBlur(2)); 
        import numpy as np
        B=np.asarray(b).astype('f4'); M=np.asarray(bm).astype('f4')[...,None]/255; fill=np.clip(B/np.maximum(M,.004),0,255); C=np.asarray(cur).astype('f4'); has=(np.asarray(m)>0)[...,None]; C=np.where(has,C,np.where(M>.004,fill,0)); m2=np.where(has[...,0]|(M[...,0]>.004),255,0).astype('u1'); cur=Image.fromarray(C.astype('u1')); m=Image.fromarray(m2)
    cur.save(f.replace('.png','.webp'),quality=88,method=4)
for f in glob.glob(D+'/L*.shd.png'): Image.open(f).convert('L').convert('RGB').save(f.replace('.png','.webp'),quality=80,method=4)
for f in glob.glob(D+'/L*.atlas.png'): Image.open(f).convert('RGBA').save(f.replace('.png','.webp'),quality=88,method=4,alpha_quality=100)
`, RAW + '/out', String(W * PX), String(H * PX)], { stdio: 'inherit' });
  for (const id in isles) { const b = e => { const f = RAW + '/out/' + id + e; return fs.existsSync(f) ? fs.readFileSync(f).toString('base64') : ''; }; Object.assign(isles[id], { mask: b('.mask.webp'), alb: b('.alb.webp'), shd: b('.shd.webp'), atlas: b('.atlas.webp') }); }
  const b64 = a => Buffer.from(a.buffer, a.byteOffset, a.byteLength).toString('base64'), water = { W, H, X0, Z0, PX, quads: b64(Int16Array.from(quads)), deep: b64(Int16Array.from(deepQ)), inland: b64(Int16Array.from(inl)), tex: fs.readFileSync(RAW + '/out/shore.png').toString('base64') };
  // 每座岛单独一行赋值：浏览器一行一行地读，不会一口气解析十几兆
  const out = '// 大地图远处的岛（烘焙出来的，别手改）：tools/openworld/bake-raw.mjs → bake-far.mjs --pack。怎么用见 openworld-far.js\nwindow.OWFAR_DATA={v:1,isles:{}};\nOWFAR_DATA.water=' + JSON.stringify(water) + ';\n' + Object.keys(isles).map(k => 'OWFAR_DATA.isles.' + k + '=' + JSON.stringify(isles[k]) + ';\n').join('');
  fs.writeFileSync(path.join(ROOT, 'openworld-far-data.js'), out);
  console.log('海', quads.length / 4, '块，深水', deepQ.length / 6, '，别的水面', inl.length / 3, '，瀑布格', nw, '，干地却低过海面的格子', low, '；离岸图', (water.tex.length / 1.37e6).toFixed(2) + 'MB', '；总共', (out.length / 1e6).toFixed(1) + 'MB');
}
