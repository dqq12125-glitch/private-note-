// 开放大地图：截图 + 数清楚每一个画面里三角形和绘制次数花在哪。只读工作目录，自己起一个只听本机的小服务器，跑完就关。
// node tools/openworld/bench.mjs --tier high --views ride,fly-high --out C:/…/trial/far-tmp/a [--base 目录：里面有的文件优先用它的（拿来和改之前比）] [--pin openworld.js,openworld.html 只有这几个用 base 的] [--q 网址参数] [--ev 开拍前跑一句]
import fs from 'fs'; import { openPage, arg, has } from './page.mjs';
const tier = arg('tier', 'high'), OUT = arg('out', 'C:/Claude/handoff/openworld/trial/far-tmp/x'), base = arg('base', ''), pin = arg('pin', ''), only = arg('views', ''), q0 = arg('q', ''), ev0 = arg('ev', '');
export const VIEWS = {
  ride: { pose: { mode: 'run', x: 14.9, z: -13, yaw: 3.14159, orb: .8, tilt: -.02, zoom: .8, phase: .35 } },
  'seam-bridge': { pose: { mode: 'run', x: 15, z: -53.4, yaw: 3.14159, orb: .5, tilt: .1, zoom: 1.1, phase: .35 } },
  'fly-low': { ev: "OW.swap('fly','echodrake')", pose: { mode: 'fly', x: 10, z: 2, yaw: 2.85, alt: 11, tilt: .02, orb: -.75, zoom: .85, lean: -.22, phase: .2 } },
  'fly-high': { ev: "OW.swap('fly','festivalwing')", pose: { mode: 'fly', x: 6, z: 44, yaw: 2.75, orb: -.39, alt: 66, tilt: -.08, zoom: 1.2, lean: .2, phase: .2 } },
  swim: { ev: "OW.swap('swim','waveking')", pose: { mode: 'swim', x: 34, z: -74, yaw: -2.2, orb: .6, zoom: .8, tilt: -.04, lean: 0, phase: .3 } },
  // 下面几个不在老板看过的图里，用来找最坏的情况
  town: { pose: { mode: 'run', x: 14.9, z: 22, yaw: 3.14159, orb: .3, tilt: .02, zoom: 1, phase: .35 } },
  crayon: { pose: { mode: 'run', x: 5, z: -78, yaw: 3.14159, orb: .5, tilt: .02, zoom: 1, phase: .35 } },
  'fly-mid': { ev: "OW.swap('fly','echodrake')", pose: { mode: 'fly', x: 12, z: 30, yaw: 3, alt: 26, tilt: 0, orb: -.2, zoom: 1, lean: 0, phase: .2 } },
  'far-close': { ev: "OW.swap('fly','echodrake')", pose: { mode: 'fly', x: 68, z: -92, yaw: 1.2, alt: 16, tilt: 0, orb: -1.9, zoom: 1, lean: 0, phase: .2 } },
  'far-back': { ev: "OW.swap('fly','festivalwing')", pose: { mode: 'fly', x: 12, z: -210, yaw: 0, alt: 55, tilt: -.05, orb: 2.9, zoom: 1.2, lean: 0, phase: .2 } },
};
const { p, bad, close } = await openPage({ q: q0, tier, base, pin });
const PART = () => {   // 在页面里跑：这一帧每个部分画了几次、多少三角形（主画面；shadow = 影子那一遍）
  const K = OW.K, T3 = K.T3, cam = K.camera; K.scene.updateMatrixWorld();
  const planes = c => { c.updateMatrixWorld(); const e = new T3.Matrix4().multiplyMatrices(c.projectionMatrix, c.matrixWorldInverse).elements, pl = []; for (let i = 0; i < 3; i++) for (const s of [1, -1]) { const q = [0, 1, 2, 3].map(j => e[j * 4 + 3] + s * e[j * 4 + i]), l = Math.hypot(q[0], q[1], q[2]); pl.push(q.map(v => v / l)); } return pl; };
  const sees = (o, pl) => { const bs = o.boundingSphere || o.geometry.boundingSphere || (o.geometry.computeBoundingSphere(), o.geometry.boundingSphere), c = bs.center.clone().applyMatrix4(o.matrixWorld), r = bs.radius * o.matrixWorld.getMaxScaleOnAxis(); return pl.every(p => p[0] * c.x + p[1] * c.y + p[2] * c.z + p[3] > -r); };
  const named = new Map(); for (const ck of OW.cks) { named.set(ck.g, ck.far ? '远岛' : '近岛'); (ck.people || []).forEach(s => named.set(s.root, '岛民')); if (ck.grass) for (const t of ck.grass.values()) named.set(t.g, '草'); }
  for (const k in OW.mounts) named.set(OW.mounts[k].g, '坐骑'); named.set(K.clouds, '云'); named.set(K.blobs, '脚下影子');
  const label = o => { let part = '', where = ''; for (let q = o; q; q = q.parent) { if (!part && q.userData.part) part = q.userData.part; if (named.has(q)) { const n = named.get(q); if (n === '远岛' || n === '近岛') { where = n; break; } if (n === '坐骑' && part !== '小骑手') { let r = o, boy = false; for (; r && r !== q; r = r.parent) if (r.userData.boy) boy = true; return boy ? '小骑手' : '坐骑'; } return n === '草' || n === '岛民' ? '近岛 ' + n : n; } } return where ? where + ' ' + (part || '?') : part || (o.material && o.material.type) || '?'; };
  const run = (pl, shadow) => { const o = {}; K.scene.traverseVisible(q => { if (!q.geometry || !q.material || shadow && !q.castShadow || q.frustumCulled && !sees(q, pl)) return; const G = q.geometry, all = G.index ? G.index.count : G.attributes.position.count, cnt = Math.min(all, G.drawRange.count === Infinity ? all : G.drawRange.count), n = cnt / 3 * (q.isInstancedMesh ? q.count : 1); if (!n) return; const k = label(q), r = o[k] || (o[k] = [0, 0]); r[0] += Array.isArray(q.material) ? G.groups.length : 1; r[1] += Math.round(n); }); return o; };
  const s = K.sun.shadow; if (K.renderer.shadowMap.enabled) s.updateMatrices(K.sun);
  return { main: run(planes(cam)), shadow: K.renderer.shadowMap.enabled ? run(planes(s.camera), 1) : {} };
};
const out = { tier, base: !!base };
try {
  await p.evaluate(() => { OW.stop(); for (const k in OW.mounts) OW.mounts[k].g.traverse(o => { if (o.name === 'rider' || o.userData.look) o.userData.boy = 1; }); });
  for (const n of Object.keys(VIEWS)) {
    if (only ? !only.split(',').includes(n) : ['town', 'crayon', 'fly-mid', 'far-close', 'far-back'].includes(n)) continue;
    const v = VIEWS[n]; await p.evaluate(async ({ v, ev0 }) => { if (ev0) await eval(ev0); if (v.ev) await eval(v.ev); OW.pose(v.pose); }, { v, ev0 });
    const r = await p.evaluate(async ({ part, nogov, frames }) => { const gl = OW.K.renderer.getContext(); let t = 60000, worst = 0; const F0 = OW.K.far; if (F0 && F0.T && nogov) F0.T.bud = [1e9, 1e9, 1e9, 1e9]; for (let i = 0; i < frames; i++) { const a = performance.now(); OW.frame(t += 16.7); worst = Math.max(worst, performance.now() - a); if (i % 4 === 3) await new Promise(r => setTimeout(r, 0)); }
      await new Promise(r => setTimeout(r, 200)); OW.stat.plain = null; OW.frame(t += 16.7); OW.frame(t += 16.7); gl.finish(); const plain = Object.assign({}, OW.stat.plain); if (window.gc) gc();
      return { t, plain, shadowFrame: Object.assign({}, OW.stat.withShadow), worst: +worst.toFixed(1), parts: (0, eval)('(' + part + ')')(), cam: OW.K.camera.position.toArray().map(v => +v.toFixed(2)), pos: [OW.P.x, OW.P.y, OW.P.z].map(v => +v.toFixed(2)), err: OWERR.slice(0, 3), heap: Math.round(performance.memory.usedJSHeapSize / 1048576), mem: OW.stat.mem, gk: F0 && F0.stat ? +(F0.stat.gk || 0).toFixed(3) : null }; }, { part: PART.toString(), nogov: arg('nogov', '') !== '', frames: +arg('frames', 40) });
    const url = await p.evaluate(t => { OW.frame(t); return OW.K.renderer.domElement.toDataURL('image/png'); }, r.t); fs.writeFileSync(OUT + '-' + n + '.png', Buffer.from(url.split(',')[1], 'base64'));
    out[n] = r; const S = Object.values(r.parts.main).reduce((a, q) => [a[0] + q[0], a[1] + q[1]], [0, 0]);
    console.log('== ' + n, tier, '主画面', r.plain.tris, '/', r.plain.calls, ' 数出来', S[1], '/', S[0], ' 影子那遍', Object.values(r.parts.shadow).reduce((a, q) => [a[0] + q[0], a[1] + q[1]], [0, 0]).reverse().join('/'), ' 收近', r.gk, ' 贴图', r.mem && r.mem.textures, '几何', r.mem && r.mem.geometries, '堆', r.heap, 'MB', r.err.length ? '出错 ' + r.err : '');
    if (!has('brief')) console.log(Object.entries(r.parts.main).sort((a, b) => b[1][1] - a[1][1]).map(([k, v]) => '   ' + k + ' ' + v[1] + '/' + v[0]).join('\n'), '\n   影子:', Object.entries(r.parts.shadow).sort((a, b) => b[1][1] - a[1][1]).map(([k, v]) => k + ' ' + v[1] + '/' + v[0]).join('，'));
  }
} catch (e) { console.log('出错', String(e).slice(0, 900), await p.evaluate(() => window.OWERR).catch(() => null)); }
if (bad.length) console.log('没取到', bad.slice(0, 8));
fs.writeFileSync(OUT + '.json', JSON.stringify(out, null, 1)); await close(); process.exit(0);
