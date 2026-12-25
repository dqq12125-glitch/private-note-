// 坐骑的「量」和「拍」：在浏览器里跑（page.html 装好 three、怪兽、人物、ride3d.js）。seat.js 用它量座位，sheet.js 用它拍样张、量人离背多远。
// 单位一律是世界里的格（主角约 1.24 高），怪兽已经放大到 world.json 说的那么高（连耳朵带翅膀）；脸朝 +z，+x 是它的左边。
(function () {
  'use strict';
  const T = THREE, clamp = (v, a, b) => (v < a ? a : v > b ? b : v), v = new T.Vector3();
  // 骨头名字 → T 躯干 / N 脖子 / H 头 / L 腿、胳膊、翅膀 / K 尾巴 / O 耳朵这些 / X 不算
  const kind = n => (/^prop\.|^root|^rig/.test(n) ? 'X' : /^(body|spine)/.test(n) ? 'T' : /^(head|jaw|lid)/.test(n) ? 'H' : /^neck/.test(n) ? 'N' : /^(leg|arm|wing|fin)/.test(n) ? 'L' : /^tail/.test(n) ? 'K' : 'O');

  // 建一只：放大到 h 高，转正（yaw 度），摆成 clip 的第 k 成
  async function load(id, h, yaw) {
    const sp = DEX.byId[id]; await Mon3D.preload([sp]); const R = Mon3D.build(sp); if (!R || !R.rig) throw new Error(id + ' 没有会动的模型');
    R.root.scale.multiplyScalar(h / R.top); R.root.rotation.y = (yaw || 0) * Math.PI / 180;
    let skin = null; R.root.traverse(o => { if (o.isSkinnedMesh && o.material.side !== T.BackSide) skin = o; });
    return { id, sp, R, skin, h, yaw: yaw || 0 };
  }
  function pose(m, clip, k) {
    const a = m.R.acts[clip]; m.R.mixer.stopAllAction(); a.reset().setLoop(T.LoopRepeat, Infinity).setEffectiveWeight(1).play(); a.time = a.getClip().duration * (k || 0) * .9999; m.R.mixer.update(0); m.R.root.updateMatrixWorld(true); m.skin.skeleton.update();
  }
  const drop = m => { m.R.root.traverse(q => { if (q.isSkinnedMesh) q.skeleton.dispose(); }); Mon3D.dispose(m.R); };
  // 这一刻每个顶点在哪、归哪根骨头（权重最大的那根）
  function verts(m) {
    const g = m.skin.geometry, n = g.attributes.position.count, P = new Float32Array(n * 3), B = new Uint8Array(n), si = g.attributes.skinIndex, sw = g.attributes.skinWeight, K = m.skin.skeleton.bones.map(b => kind(b.name));
    for (let i = 0; i < n; i++) { m.skin.getVertexPosition(i, v).applyMatrix4(m.skin.matrixWorld); P[i * 3] = v.x; P[i * 3 + 1] = v.y; P[i * 3 + 2] = v.z; let bw = -1; for (let c = 0; c < 4; c++) { const w = sw.getComponent(i, c); if (w > bw) { bw = w; B[i] = si.getComponent(i, c); } } }
    return { P, B, K, I: g.index.array, n };
  }
  // 从上往下看，每一小格（2 厘米）最高的那一点；眼皮、道具不算
  function heights(V) {
    const C = .02, m = new Map(), key = (i, j) => (i + 500) * 1000 + j + 500, P = V.P;
    for (let t = 0; t < V.I.length; t += 3) {
      const a = V.I[t], b = V.I[t + 1], c = V.I[t + 2], ka = V.K[V.B[a]], kb = V.K[V.B[b]], kc = V.K[V.B[c]], k = ka === kb || ka === kc ? ka : kb; if (k === 'X') continue;
      const A = a * 3, D = b * 3, E = c * 3, N = Math.min(40, Math.ceil(Math.max(Math.hypot(P[A] - P[D], P[A + 2] - P[D + 2]), Math.hypot(P[A] - P[E], P[A + 2] - P[E + 2]), Math.hypot(P[D] - P[E], P[D + 2] - P[E + 2])) / C * 1.2) + 1);
      for (let i = 0; i <= N; i++) for (let j = 0; j <= N - i; j++) { const u = i / N, w = j / N, q = 1 - u - w, x = P[A] * q + P[D] * u + P[E] * w, y = P[A + 1] * q + P[D + 1] * u + P[E + 1] * w, z = P[A + 2] * q + P[D + 2] * u + P[E + 2] * w, s = key(Math.round(x / C), Math.round(z / C)), o = m.get(s); if (!o || y > o.y) m.set(s, { y, k }); }
    }
    const at = (x, z) => m.get(key(Math.round(x / C), Math.round(z / C)));
    return { C, m, at };
  }
  // 高度 y 那一层、前后 z0–z1 之间，身子（和腿）半边多宽
  function halfAt(V, x0, y, z0, z1) {
    const P = V.P, xs = [];
    for (let t = 0; t < V.I.length; t += 3) {
      const k = V.K[V.B[V.I[t]]]; if (k === 'O' || k === 'K' || k === 'X' || (k === 'L' && !/^leg/.test(V.names[V.B[V.I[t]]]))) continue;
      for (let e = 0; e < 3; e++) { const p = V.I[t + e] * 3, q = V.I[t + (e + 1) % 3] * 3, d1 = P[p + 1] - y, d2 = P[q + 1] - y; if (d1 * d2 > 0 || d1 === d2) continue; const u = d1 / (d1 - d2), z = P[p + 2] + (P[q + 2] - P[p + 2]) * u; if (z >= z0 && z <= z1) xs.push(Math.abs(P[p] + (P[q] - P[p]) * u - x0)); }
    }
    if (!xs.length) return 0; xs.sort((a, b) => a - b); return xs[Math.floor(xs.length * .95)];
  }
  // 背上从后到前一溜的高度：挑座位前后用（z、最高点、是哪一块、左右 .15 处多高、那一截半边多宽）
  async function scan(id, h, yaw) {
    const m = await load(id, h, yaw); pose(m, 'idle', 0); const V = verts(m); V.names = m.skin.skeleton.bones.map(b => b.name); const H = heights(V), out = [];
    for (let z = -1; z <= 1; z += .06) { const c = H.at(0, z), l = H.at(.15, z), r = H.at(-.15, z); if (c) out.push([+z.toFixed(2), +c.y.toFixed(2), c.k, l ? +l.y.toFixed(2) : null, r ? +r.y.toFixed(2) : null, +halfAt(V, 0, c.y - .15, z - .06, z + .06).toFixed(2)]); }
    let y1 = 0, y0 = 9; for (let i = 0; i < V.n; i++) if (V.K[V.B[i]] !== 'X') { y1 = Math.max(y1, V.P[i * 3 + 1]); y0 = Math.min(y0, V.P[i * 3 + 1]); }
    drop(m); return { id, top: +y1.toFixed(2), low: +y0.toFixed(2), rows: out };
  }
  // 量一个座位：o = { h, yaw, x, z }。y 坐多高、slope 前后斜多少、half 往下 6/12/20/28/36 厘米处半边多宽、fz / cz 前面 10–40 厘米处（旁边 / 正中）比座位高多少、
  // b 座位长在哪根骨头上、p / q 座位和它前面 0.2 格那一点在这根骨头自己的坐标里（动起来人就跟着这两点走）、stride 跑和走的动作放一秒地面往后退多少（按身高 1 算）
  async function measure(id, o) {
    const m = await load(id, o.h, o.yaw); pose(m, 'idle', 0); const V = verts(m); V.names = m.skin.skeleton.bones.map(b => b.name); const H = heights(V), x = o.x || 0, z = o.z, C = H.C;
    const ys = [], f = [], bk = []; for (let i = -4; i <= 4; i++) for (let j = -4; j <= 4; j++) { const c = H.at(x + i * C, z + j * C); if (c) { ys.push(c.y); (j > 0 ? f : j < 0 ? bk : []).push(c.y); } }
    ys.sort((a, b) => a - b); const y = o.y != null ? o.y : ys[Math.floor(ys.length * .7)], av = a => a.reduce((p, q) => p + q, 0) / Math.max(1, a.length), slope = f.length && bk.length ? Math.atan2(av(f) - av(bk), 5 * C) : 0;
    const top = (dx, dz) => { let r = null; for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) { const c = H.at(x + dx + i * C, z + dz + j * C); if (c && c.k !== 'O' && (r == null || c.y > r)) r = c.y; } return r; }, two = (dx, dz) => { const a = top(dx, dz), b = top(-dx, dz); return a == null ? b == null ? null : b : b == null ? a : Math.max(a, b); }, rel = q => (q == null ? null : +(q - y).toFixed(3)), Z = [.1, .16, .22, .28, .34, .4];
    const cnt = {}; for (let i = 0; i < V.n; i++) { const n = V.names[V.B[i]]; if (kind(n) !== 'T' && kind(n) !== 'N') continue; const d = Math.hypot(V.P[i * 3] - x, V.P[i * 3 + 1] - y, V.P[i * 3 + 2] - z); if (d < .24) cnt[n] = (cnt[n] || 0) + 1 - d / .24; }
    const b = o.b || Object.keys(cnt).sort((p, q) => cnt[q] - cnt[p])[0] || 'body', bone = m.skin.skeleton.bones.find(q => q.name === b), inv = bone.matrixWorld.clone().invert(), a3 = w => w.toArray().map(q => +q.toFixed(4));
    // 自己转正的那一下（yaw）也在骨头的坐标里，用的时候不用再管
    const p = a3(new T.Vector3(x, y, z).applyMatrix4(inv)), q = a3(new T.Vector3(x, y, z + .2).applyMatrix4(inv));
    const row = { x, y: +y.toFixed(3), z, slope: +slope.toFixed(3), half: [.06, .12, .20, .28, .36].map(d => +halfAt(V, x, y - d, z - .08, z + .20).toFixed(3)), fz: Z.map(k => rel(two(.15, k))), cz: Z.map(k => rel(two(.06, k))), b, p, q, stride: {} };
    for (const c of ['walk', 'run']) row.stride[c] = strideOf(m, V, c);
    row.sec = { walk: +m.R.acts.walk.getClip().duration.toFixed(3), run: +m.R.acts.run.getClip().duration.toFixed(3) };
    drop(m); return row;
  }
  // 坐着的那一点往前到鼻子尖、往后到尾巴尖有多远（站着、跑着都算，取最远的）：前面是墙的时候往后让多少照它算
  async function reach(id, o) {
    const m = await load(id, o.h, o.yaw); let a = 0, b = 0;
    for (const [c, k] of [['idle', 0], ['run', 0], ['run', .25], ['run', .5], ['run', .75]]) { pose(m, c, k); const V = verts(m); for (let i = 0; i < V.n; i++) if (V.K[V.B[i]] !== 'X') { const z = V.P[i * 3 + 2] - o.z; if (z > a) a = z; if (-z > b) b = -z; } }
    drop(m); return { nose: +a.toFixed(2), rear: +b.toFixed(2) };
  }
  // 踩着地的脚往后退多快（按动作原来的速度）：最低的那些脚底点，贴着地的时候往后的速度，取中间的那个
  function strideOf(m, V0, clip) {
    const g = m.skin.geometry, legs = {}, N = 48, D = m.R.acts[clip].getClip().duration, S = [];
    for (let i = 0; i < V0.n; i++) { const n = V0.names[V0.B[i]]; if (/^leg/.test(n)) (legs[n] = legs[n] || []).push([V0.P[i * 3 + 1], i]); }
    const pick = Object.values(legs).map(a => a.sort((p, q) => p[0] - q[0]).slice(0, 6).map(q => q[1])), tr = pick.map(() => []);
    for (let k = 0; k <= N; k++) { pose(m, clip, k / N); pick.forEach((ids, j) => { let y = 0, z = 0; ids.forEach(i => { m.skin.getVertexPosition(i, v).applyMatrix4(m.skin.matrixWorld); y += v.y; z += v.z; }); tr[j].push([y / ids.length, z / ids.length]); }); }
    tr.forEach(t => { const lo = Math.min(...t.map(q => q[0])); for (let k = 1; k <= N; k++) if (t[k][0] < lo + .05 && t[k - 1][0] < lo + .05) S.push(-(t[k][1] - t[k - 1][1]) / (D / N)); });
    const s = S.filter(q => q > 0).sort((a, b) => a - b); return s.length ? +(s[Math.floor(s.length * .6)] / m.h).toFixed(3) : 0;
  }

  // ---------- 拍 ----------
  const cv = document.createElement('canvas'), rd = new T.WebGLRenderer({ canvas: cv, antialias: true, preserveDrawingBuffer: true }); rd.setPixelRatio(1);
  const sc = new T.Scene(); sc.background = new T.Color('#cfe6d2'); sc.add(new T.HemisphereLight(0xdce1ff, 0xefe2c4, Math.PI * .52)); const dl = new T.DirectionalLight(0xfff0d8, Math.PI * .84); dl.position.set(-6, 8, 5); sc.add(dl);
  const gd = new T.Mesh(new T.CylinderGeometry(3.2, 3.2, .002, 40), new T.MeshBasicMaterial({ color: '#9fcf86' })); sc.add(gd);
  const cam = new T.PerspectiveCamera(24, 1, .1, 60), people = {};
  const VIEW = { side: [Math.PI / 2, .06], front: [0, .06], above: [Math.PI / 2, 1.45], back: [Math.PI, .30], q: [.75, .22], bq: [2.5, .3] };
  async function hero(look) {
    const k = typeof look === 'string' ? look : JSON.stringify(look); if (people[k]) return people[k];
    const p = EchoPeople3D.create(typeof look === 'string' ? EchoPeople.LOOKS[look] : look, { lod: 'hd' }); await p.ready; p.set({ dir: 'down', snap: true }); p.tick(.016); return (people[k] = p);
  }
  function snap(size, vw, top, cy, zoom) { const [ya, pi] = VIEW[vw] || vw, d = top * .62 * (zoom || 1) / Math.sin(12 * Math.PI / 180); cam.position.set(Math.sin(ya) * Math.cos(pi) * d, cy + Math.sin(pi) * d, Math.cos(ya) * Math.cos(pi) * d); cam.up.set(0, 1, 0); if (pi > 1.4) cam.up.set(0, 0, 1); cam.lookAt(0, cy, 0); rd.setSize(size, size, false); rd.render(sc, cam); const c = document.createElement('canvas'); c.width = c.height = size; c.getContext('2d').drawImage(cv, 0, 0); return c; }
  async function bare(id, h, yaw, clip, k, views, size) {
    const m = await load(id, h, yaw); pose(m, clip || 'idle', k || 0); sc.add(m.R.root); const o = views.map(w => snap(size, w, Math.max(h, 1.5) * 1.1, h * .5)); sc.remove(m.R.root); drop(m); return o;
  }
  // 骑着：和游戏里用的是同一套代码（EchoRide3D.make 的 seat / sit）
  async function ridden(id, o) {
    const row = o.row || EchoRideData.run[id], sp = DEX.byId[id]; await Mon3D.preload([sp]); const P = await hero(o.look || 'boy'), R = Mon3D.build(sp), g = new T.Group(); sc.add(g); g.add(R.root); const rig = EchoRide3D.fit(R, row);
    const clip = o.clip || 'idle'; const a = R.acts[clip]; R.mixer.stopAllAction(); a.reset().setLoop(T.LoopRepeat, Infinity).setEffectiveWeight(1).play(); a.time = a.getClip().duration * (o.k || 0) * .9999; R.mixer.update(0);
    EchoRide3D.place(rig, 0, 0, 0, 0, o.crouch || 0, 1); EchoRide3D.tail(rig, 1); sc.add(P.root); P.root.position.set(0, 0, 0); P.set({ dir: 'down', snap: true, moving: false, state: 'ride' });
    for (let i = 0; i < 3; i++) EchoRide3D.sit(rig, P, { x: 0, y: 0, z: 0, w: 1, lean: o.lean == null ? (clip === 'run' ? .8 : .1) : o.lean, roll: 0, look: 0 });
    const out = { rig, P, R, done() { sc.remove(g); sc.remove(P.root); P.ride(null); R.root.traverse(q => { if (q.isSkinnedMesh) q.skeleton.dispose(); }); Mon3D.dispose(R); } }; return out;
  }
  async function shots(id, o, views, size) { const s = await ridden(id, o), h = (o.row || EchoRideData.run[id]).h, top = Math.max(h, (o.row || EchoRideData.run[id]).seat.y + .9), r = views.map(w => snap(size, w, top * 1.12, top * .5, o.zoom)); s.done(); return r; }
  function sheet(rows, size, labels) {
    const n = Math.max(...rows.map(r => r.length)), c = document.createElement('canvas'); c.width = n * size; c.height = rows.length * (size + 22); const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height);
    rows.forEach((r, i) => { r.forEach((q, j) => x.drawImage(q, j * size, i * (size + 22) + 22)); x.fillStyle = '#222'; x.font = 'bold 15px "Microsoft YaHei",sans-serif'; x.fillText(labels[i] || '', 6, i * (size + 22) + 16); }); return c.toDataURL('image/jpeg', .9);
  }
  window.RideLab = { load, pose, drop, verts, heights, scan, measure, reach, bare, shots, ridden, sheet, hero, VIEW, sc };
})();
