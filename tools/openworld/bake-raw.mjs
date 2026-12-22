// 烘焙第一步：在浏览器里把每座岛按真的画法搭一遍，把要用的东西抄出来（地形高低、地面颜色、树、房子、岩壁、大道具），存成中间文件。
// node tools/openworld/bake-raw.mjs --out <中间文件目录> [--only L46,L7] [--base 目录]；第二步是 bake-far.mjs（减面、打包成 openworld-far-data.js）。
import fs from 'fs'; import { openPage, arg } from './page.mjs';
const OUT = arg('out', 'C:/Claude/handoff/openworld/trial/far-tmp/raw'), only = arg('only', ''); fs.mkdirSync(OUT, { recursive: true });
// 送出去的文件里加几行（文件本身不动）：地面的着色器改成交出「颜色 + 太阳照到多少」；每个网格记住自己是哪一步建的
const rep = (s, a, b) => { if (!s.includes(a)) throw new Error('找不到要改的地方：' + a.slice(0, 80)); return s.replace(a, b); };
const patch = (rel, s) => {
  if (rel !== 'world3d-open.js') return null;
  s = rep(s, "float lit = lit0 * (1.0 - cs);'", "float lit = lit0 * (1.0 - cs); gBake = lit0;'");
  s = rep(s, "let f = 'uniform highp float uTime;", "let f = 'float gBake = 1.0; uniform highp float uTime;");
  s = rep(s, "gl_FragColor.a = ' + flag.toFixed(2) + ';')", "' + (o.terrain && window.OWBAKE ? 'vec3 bk = max(diffuseColor.rgb, 0.0); gl_FragColor = vec4(mix(bk * 12.92, 1.055 * pow(bk, vec3(1.0 / 2.4)) - 0.055, step(vec3(0.0031308), bk)), gBake);' : 'gl_FragColor.a = ' + flag.toFixed(2) + ';'))");
  if (!s.includes('userData.part = n')) s = rep(s, "const T = (n, f) => { const a = performance.now(); f();", "const T = (n, f) => { const a = performance.now(), c0 = g.children.length; f(); for (let i = c0; i < g.children.length; i++) g.children[i].userData.part = n;");
  return s;
};
const { p, close } = await openPage({ tier: 'high', base: arg('base', ''), pin: arg('pin', ''), q: 'only=9&bake=1', patch, wait: false });
await p.waitForFunction(() => window.OW && OW.ready || window.OWERR && OWERR.length > 0, null, { polling: 250 }); console.log('页面好了', await p.evaluate(() => OWERR.slice(0, 3)));
try {
  const ids = await p.evaluate(() => { OW.stop(); window.OWBAKE = 1; return OW.comps.filter(c => c.n >= 400).map(c => c.id); });
  for (const id of ids) {
    if (only && !only.split(',').includes('L' + id)) continue; const t0 = Date.now();
    const r = await p.evaluate(async id => {
      const K = OW.K, T3 = K.T3, PX = 5, b64 = a => { const u = new Uint8Array(a.buffer, a.byteOffset, a.byteLength); let s = ''; for (let i = 0; i < u.length; i += 32768) s += String.fromCharCode.apply(null, u.subarray(i, i + 32768)); return btoa(s); }, F = a => b64(a instanceof Float32Array ? a : Float32Array.from(a));
      const c = OW.compose(id, true), m = c.m, ck = (K.buildFull || K.build)(m, { x: c.x, z: c.z, tier: 'low', q: { sub: 4, det: 1, mask: PX, ring: 0, skirt: 4, grass: 0, lawn: 0, shadow: 3072 } }), L = ck.land, W = m.W, H = m.H;
      const out = { id: 'L' + id, isle: m.isle, theme: m.theme, maps: m.maps, x: c.x, z: c.z, W, H, y: ck.y, S: L.S, nx: L.nx, nz: L.nz, X0: L.X0, Z0: L.Z0, hgt: F(L.hgt), sd: F(L.sd), dWalk: F(L.F.dWalk), pal: m.pal };
      const hill = new Float32Array(L.nx * L.nz); for (let j = 0; j < L.nz; j++) for (let i = 0; i < L.nx; i++) hill[j * L.nx + i] = m.hillAt(L.X0 + i / L.S, L.Z0 + j / L.S); out.hill = F(hill);
      const at = new Float32Array((W * 2 + 1) * (H * 2 + 1)); for (let j = 0; j <= H * 2; j++) for (let i = 0; i <= W * 2; i++) at[j * (W * 2 + 1) + i] = L.at(Math.min(i / 2, W - .001), Math.min(j / 2, H - .001)) + ck.y; out.at = F(at);
      // 每一格：是不是水、码头、水面多高、归不归这座岛管、是不是深水
      const cell = new Uint8Array(W * H), wl = new Float32Array(W * H); for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const k = y * W + x; cell[k] = (L.isWater(x, y) ? 1 : 0) | (L.isPier(x, y) ? 2 : 0) | (m.mine(x, y) ? 4 : 0) | (m.grid[y][x] === 'D' ? 8 : 0) | (m.seaAt(x, y) ? 16 : 0) | (m.grid[y][x] === 'w' ? 32 : 0); wl[k] = L.waterLevel(x, y) + ck.y; } out.cell = b64(cell); out.wl = F(wl);
      const sho = new Float32Array((W * 4 + 1) * (H * 4 + 1)); for (let j = 0; j <= H * 4; j++) for (let i = 0; i <= W * 4; i++) sho[j * (W * 4 + 1) + i] = m.shoreAt(i / 4, j / 4); out.shore = F(sho);
      out.srf = F(L.srf);
      const tm = ck.tiles[0].ms.material, mask = tm.userData.u.uMask.value.image; out.mask = mask.toDataURL('image/png').split(',')[1]; out.maskW = mask.width; out.maskH = mask.height; out.terr = {}; for (const k in tm.userData.u) { const v = tm.userData.u[k].value; out.terr[k] = v && v.isColor ? v.toArray() : typeof v === 'number' ? v : undefined; }
      out.trees = ck.trees.map(t => { const e = t.e, s = Math.hypot(e[0], e[1], e[2]); return [t.x - ck.x, t.y + ck.y, t.z - ck.z, s, Math.atan2(-e[2], e[0]), t.c, t.lv[0]].flat(); });
      // 静物、房子、道具：抄三角形（带颜色）
      const tri = (g, mat) => { const P = g.attributes.position, Nn = g.attributes.normal, Cc = g.attributes.color, U = g.attributes.uv, ix = g.index, n = ix ? ix.count : P.count, a = { p: new Float32Array(n * 3), n: new Float32Array(n * 3), c: Cc ? new Float32Array(n * 3) : null, u: U ? new Float32Array(n * 2) : null }; for (let i = 0; i < n; i++) { const q = ix ? ix.getX(i) : i; a.p[i * 3] = P.getX(q); a.p[i * 3 + 1] = P.getY(q); a.p[i * 3 + 2] = P.getZ(q); a.n[i * 3] = Nn.getX(q); a.n[i * 3 + 1] = Nn.getY(q); a.n[i * 3 + 2] = Nn.getZ(q); if (Cc) { a.c[i * 3] = Cc.getX(q); a.c[i * 3 + 1] = Cc.getY(q); a.c[i * 3 + 2] = Cc.getZ(q); } if (U) { a.u[i * 2] = U.getX(q); a.u[i * 2 + 1] = U.getY(q); } } return { p: b64(a.p), n: b64(a.n), c: a.c && b64(a.c), u: a.u && b64(a.u), cnt: n / 3 }; };
      out.kits = {}; for (const k in ck.pools) { const P = ck.pools[k], q = Object.assign({ tint: P.im.material.userData.o.key === 'treeT' ? 1 : 0 }, tri(P.im.geometry)); if (P.cd) q.cards = tri(P.cd.geometry); out.kits[k] = q; }
      out.parts = []; let atlas = null; ck.g.children.forEach(o => { const part = o.userData.part; if (!o.geometry || !['statics', 'props', 'buildings', 'movables', 'falls'].includes(part) || o.material.type === 'MeshBasicMaterial' || !o.geometry.attributes.normal) return; const key = o.material.userData.o ? o.material.userData.o.key : o.material.type; if (key === 'fringe' || o.material === undefined) return;
        const q = Object.assign({ part, key }, tri(o.geometry, o.material)); if (o.isInstancedMesh) { q.inst = b64(o.instanceMatrix.array.slice(0, o.count * 16)); q.ic = o.instanceColor ? b64(o.instanceColor.array.slice(0, o.count * 3)) : null; } else { o.updateMatrix(); q.m = o.matrix.elements.slice(); } if (key === 'bldDecal') atlas = o.material.map.image; out.parts.push(q); });
      const kids = (o, m0, part) => o.children.forEach(k => { if (k.geometry) return; });   // 会转的（风车叶子）在 spin 里，单独存
      out.spin = ck.spin.map(h => { h.updateMatrix(); return h.children.filter(k => k.geometry).map(k => Object.assign({ m: h.matrix.elements.slice() }, tri(k.geometry))); }).flat();
      out.bld = Object.values(m.buildings).map(b => ({ L: b.L, x0: b.x0, x1: b.x1, y0: b.y0, y1: b.y1 }));
      if (atlas) { let hh = 64; const g = atlas.getContext('2d'), d = g.getImageData(0, 0, 1024, 1024).data; for (let y = 1023; y > 0; y--) { let any = 0; for (let x = 0; x < 1024; x += 3) if (d[(y * 1024 + x) * 4 + 3]) { any = 1; break; } if (any) { hh = Math.min(1024, (y + 8) & ~7); break; } } const cv = document.createElement('canvas'); cv.width = 1024; cv.height = hh; cv.getContext('2d').drawImage(atlas, 0, 0); out.atlas = cv.toDataURL('image/png').split(',')[1]; out.atlasH = hh; }
      // 地面的颜色：太阳影子图照整座岛画一遍，再从正上方拍（一次带影子、一次不带），影子揉进颜色里
      { K.sun.color.set('#fff0b8'); K.sun.intensity = Math.PI * .84; K.U.uSunC.value.copy(K.sun.color).multiplyScalar(.84); const s = K.sun, sc = s.shadow.camera, e = Math.max(W, H) / 2 + 8, cx = c.x + W / 2, cz = c.z + H / 2; sc.left = sc.bottom = -e; sc.right = sc.top = e; sc.far = 500; sc.updateProjectionMatrix(); s.target.position.set(cx, 0, cz); s.position.copy(K.SUN_DIR).multiplyScalar(220).add(s.target.position); s.target.updateMatrixWorld();
        K.treeFill(ck, { x: 0, y: 0, z: 0, cx: 0, cz: 0, fx: 0, fz: 1, tan: 1e6, r0: 1e9, r1: 1e9, keep: 1e9 });
        const keep = K.root.children.filter(o => o !== ck.g && o.visible); keep.forEach(o => { o.visible = false; });
        const SS = 2, pw = W * PX * SS, ph = H * PX * SS, cam = new T3.OrthographicCamera(c.x, c.x + W, -c.z, -(c.z + H), 1, 400); cam.position.set(0, 200, 0); cam.rotation.set(-Math.PI / 2, 0, 0); cam.updateMatrixWorld();
        const rt = new T3.WebGLRenderTarget(pw, ph), R = K.renderer, buf = new Uint8Array(pw * ph * 4), buf0 = new Uint8Array(pw * ph * 4), oc = [0, 0, 0];
        R.setClearColor(0x000000, 0); s.castShadow = true; R.shadowMap.needsUpdate = true; R.setRenderTarget(rt); R.clear(); R.render(K.scene, cam);
        const hide = ck.g.children.filter(o => o.userData.part !== 'terrain' && o.visible); hide.forEach(o => { o.visible = false; });
        R.clear(); R.render(K.scene, cam); R.readRenderTargetPixels(rt, 0, 0, pw, ph, buf);
        const rec = ck.tiles.map(t => t.ms); rec.forEach(o => { o.receiveShadow = false; }); R.clear(); R.render(K.scene, cam); R.readRenderTargetPixels(rt, 0, 0, pw, ph, buf0); rec.forEach(o => { o.receiveShadow = true; });
        R.setRenderTarget(null); rt.dispose(); hide.forEach(o => { o.visible = true; }); keep.forEach(o => { o.visible = true; });
        const lin = v => { v /= 255; return v <= .04045 ? v / 12.92 : Math.pow((v + .055) / 1.055, 2.4); }, LT = Float32Array.from({ length: 256 }, (_, i) => lin(i)), enc = v => 255 * (v <= .0031308 ? v * 12.92 : 1.055 * Math.pow(v, 1 / 2.4) - .055), SH = [.40, .44, .54];
        const cv = document.createElement('canvas'); cv.width = W * PX; cv.height = H * PX; const g = cv.getContext('2d'), im = g.createImageData(cv.width, cv.height), D = im.data, im2 = g.createImageData(cv.width, cv.height), D2 = im2.data;
        for (let y = 0; y < cv.height; y++) for (let x = 0; x < cv.width; x++) { let r = 0, gg = 0, b = 0, w = 0, sf = 0; for (let j = 0; j < SS; j++) for (let i = 0; i < SS; i++) { const k = ((ph - 1 - (y * SS + j)) * pw + x * SS + i) * 4; if (!buf0[k + 3]) continue; const f = Math.min(1, buf[k + 3] / buf0[k + 3]); sf += f; r += LT[buf0[k]] * (SH[0] + (1 - SH[0]) * f); gg += LT[buf0[k + 1]] * (SH[1] + (1 - SH[1]) * f); b += LT[buf0[k + 2]] * (SH[2] + (1 - SH[2]) * f); w++; } const q = (y * cv.width + x) * 4; D2[q] = D2[q + 1] = D2[q + 2] = w ? 255 * sf / w : 255; D2[q + 3] = 255; if (!w) { D[q + 3] = 0; continue; } D[q] = enc(r / w); D[q + 1] = enc(gg / w); D[q + 2] = enc(b / w); D[q + 3] = 255; }
        g.putImageData(im, 0, 0); out.alb = cv.toDataURL('image/png').split(',')[1]; g.putImageData(im2, 0, 0); out.shd = cv.toDataURL('image/png').split(',')[1]; out.albW = cv.width; out.albH = cv.height; out.PX = PX; }
      K.root.remove(ck.g);
      if (['L46', 'L7'].includes('L' + id)) { const c2 = OW.compose(id, true), k2 = (K.buildFull || K.build)(c2.m, { x: c2.x, z: c2.z, tier: 'low', q: { sub: 4, det: 1, mask: 12, ring: 0, skirt: 4, grass: 0, lawn: 0 } }), im = k2.tiles[0].ms.material.userData.u.uMask.value.image; out.maskN = im.toDataURL('image/png').split(',')[1]; K.root.remove(k2.g); }   // 近处两座岛：遮罩画细一点，游戏里就不用现画了
      return JSON.stringify(out);
    }, id);
    fs.writeFileSync(OUT + '/L' + id + '.json', r); const o = JSON.parse(r); console.log('L' + id, o.theme, Date.now() - t0, 'ms', (r.length / 1e6).toFixed(1) + 'MB', '树', o.trees.length, '部件', o.parts.map(q => q.part[0] + ':' + q.key + ':' + q.cnt + (q.inst ? 'x' + Buffer.from(q.inst, 'base64').length / 64 : '')).join(' '));
  }
  console.log(await p.evaluate(() => OWERR.slice(0, 3)));
} catch (e) { console.log('出错', String(e.stack || e).slice(0, 2000)); }
await close(); process.exit(0);
