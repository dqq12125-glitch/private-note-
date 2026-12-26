// 回声岛 · 3D 小人（window.EchoPeople3D）：按 people.js 的造型对象（LOOKS / VILLAGERS / TRAINERS 那种）用代码搭出来的 Q 版立体小人，
// 给新画风的大地图用（world3d-open.js 里的人物原来是 2D 纸片）。和 2D 小人是同一套设计：大头、小身子、短手短脚，颜色、发型、帽子、背包、眼镜、围裙、裙子都对得上。
//
// 做法：
//   · 每个造型只搭一次网格（按造型的签名缓存，同样造型的人共用）：所有部件拼成一块蒙皮网格，颜色写在顶点上，每个顶点只跟一根骨头（部件是硬的，关节处互相插进去一点）；
//     脸另外一小块网格，贴一张用 2D 画法画出来的脸（眼睛、眉毛、睫毛、腮红、嘴），正好换掉头上朝前的那半边（同一个曲面、同样的格子、同样的法线），所以接缝看不出来。一个人 2 个 draw call。
//     脸的贴图是按经度绕着头铺的（一直到两边耳朵前面），眼睛比 2D 正面画的靠外一些：转到侧面还有一整只眼睛、腮红和一个小鼻子，鬓角和帽沿都让开脸颊。
//   · 部件都是「参数曲面」：给一个 (u, v) → 点 的函数，法线按函数本身求（不是按网格求），所以表面是圆滑的，同一个函数分几块上不同的颜色也没有接缝。
//   · 两档精细度（opts.detail）：'high'（默认，给好手机）分得细，头发是一缕一缕、分上下两层的，衣服有袖口 / 下摆 / 口袋 / 鞋底 / 围裙带子这些小东西，眼镜是真的镜框，
//     脸的贴图 768×320，一个人 4400–7200 个三角形（上限 8000）；'low' 只留大形，1200–2150 个三角形（上限 2500），脸的贴图 384×160（眼镜画在贴图上）。
//   · 动作全是算出来的（待机呼吸、眨眼、走 / 跑、转身、跳台阶、马尾 / 双马尾 / 背包慢半拍跟着晃），不用动画文件。13 根骨头（鞋单独绕脚踝转）。
//     走路的步子是按真的速度算的（见 gait）：踩在地上的那只脚不滑、鞋是平的；小人腿短，游戏里的速度得是跑（两脚有一段都离地）。
//   · 只用 WebGL2 本来就有的东西（iPhone 的 WKWebView、Mali 手机都行）：贴图都是画布画的或 8 位的，骨头用 three 自带的骨头贴图，不用浮点渲染目标，不用 OffscreenCanvas。
// 单位：people.js 里格子 40、脚底 0、头顶约 46；这里 1 个设计单位 = 0.025，所以不戴帽子的人高约 1.14（纸片人约 1.2，要一样高就放大到 1.06）。x 是小人自己的左手边，y 朝上，z 是小人面朝的方向。
//
// 接口：
//   EchoPeople3D.has(look, state)   这个造型、这个状态能不能用 3D 画（不能就继续用纸片）
//   EchoPeople3D.create(look, opts) → inst 或 null。opts.mat(kind, params)：调用的人给的材质工厂——kind 'body' 要一个带顶点颜色的卡通材质（会用在蒙皮网格上），
//                                    kind 'face' 要一个带 params.map 贴图的卡通材质（明暗要和 body 一样，不然脸那一片会看出边）；不给就用自带的三档明暗卡通材质。
//                                    opts.detail：'high'（默认）/ 'low'；opts.seed：动作的随机相位
//   EchoPeople3D.release()          放掉共用的网格、贴图、材质（还活着的小人也一起收掉）
//   inst.root                       THREE.Group，脚底在 y = 0，面朝 +z；大小 1 时高约 1.14（位置和缩放由调用的人定）
//   inst.set({ dir, moving, speed, state, phase })
//                                   dir: 'up' | 'down' | 'left' | 'right'（第一次设是直接到位，以后是转过去）；state 见下面的 STATES；
//                                   speed：在地上走多快——**世界单位每秒，按 root 的大小是 1 算**（root 放大了 s 倍就传「实际速度 ÷ s」；大地图一格是 1，所以是「每秒几格 ÷ s」）。
//                                          给对了，踩着地的脚就不滑。没给过按 2.4；骑车时用它定蹬车的快慢；
//                                   phase：state 是 'hop'（跳台阶）时用，0 = 起跳、0.5 = 最高、1 = 落地（就是 world.js 那一步走了百分之几）；不给就自己用 0.3 秒走完。离地多高由调用的人抬 root
//   inst.tick(dt)                   往前走 dt 秒的动作
//   EchoPeople3D.gait(speed)        这个速度下的步子：{ f 每秒几个来回, d 一只脚踩地占一个来回的多少, stride 踩地那一段多长 }（stride × f ÷ d = speed）
//   inst.height                     头顶（含帽子）的高度，头上的「?」「!」放在它上面
//   inst.dispose()
//   另外给调用的人用得上的：inst.body（蒙皮网格）、inst.face（脸）——要不要接影子（receiveShadow）两个要设成一样；inst.bones（按名字取骨头）；inst.tris；inst.detail
// 预览：tools/people3d.html；拍对比图：node tools/look/people-shots.js；测试：node tests/people3d.test.js
(function () {
  'use strict';

  const U = .025, D = Math.PI / 180, TAU = Math.PI * 2;
  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
  const lerp = (a, b, t) => a + (b - a) * t;
  const sst = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
  const spw = (v, e) => (v < 0 ? -Math.pow(-v, e) : Math.pow(v, e));
  const seq = (a, b, n) => { const o = []; for (let i = 0; i <= n; i++) o.push(a + (b - a) * i / n); return o; };
  const dg = (...xs) => xs.map(x => x * D);
  const dseq = (a, b, n) => seq(a * D, b * D, n);
  const wrapPi = a => Math.atan2(Math.sin(a), Math.cos(a));

  // 能画的状态：'' / idle / walk 平常（走不走看 moving）、bike 骑车、surf 踏浪（站在怪兽背上）、hop 跳台阶、talk 说话时点头、wave 挥手
  const STATES = { '': 1, idle: 1, walk: 1, bike: 1, surf: 1, hop: 1, talk: 1, wave: 1, ride: 1 };
  const GIRL = { long: 1, bob: 1, pigtails: 1, ponytail: 1, bun: 1 };
  const STYLE = { spiky: 1, short: 1, bald: 1, long: 1, bob: 1, pigtails: 1, ponytail: 1, bun: 1 };
  const DIRYAW = { down: 0, up: Math.PI, left: -Math.PI / 2, right: Math.PI / 2 };

  // ---------- 颜色（和 people.js 的 shade 一样在 sRGB 里压暗；顶点颜色要线性的） ----------
  function rgb(hex) {
    if (typeof hex !== 'string') return null;
    let m = /^#([0-9a-f]{6})$/i.exec(hex);
    if (m) { const n = parseInt(m[1], 16); return [n >> 16, (n >> 8) & 255, n & 255]; }
    m = /^#([0-9a-f]{3})$/i.exec(hex);
    return m ? m[1].split('').map(ch => parseInt(ch + ch, 16)) : null;
  }
  const toLin = v => { v = clamp(v, 0, 255) / 255; return v <= .04045 ? v / 12.92 : Math.pow((v + .055) / 1.055, 2.4); };
  const lin = (hex, f) => { const c = rgb(hex) || [255, 0, 255]; f = f == null ? 1 : f; return [toLin(Math.round(c[0] * f)), toLin(Math.round(c[1] * f)), toLin(Math.round(c[2] * f))]; };
  const mixLin = (a, b, t) => { const p = rgb(a) || [255, 0, 255], q = rgb(b) || [255, 255, 255]; return [0, 1, 2].map(i => toLin(lerp(p[i], q[i], t))); };
  const hexOr = (h, d) => (rgb(h) ? h : d);
  const css = (hex, f) => 'rgb(' + rgb(hex).map(v => Math.round(clamp(v * f, 0, 255))).join(',') + ')';

  // ---------- 网格小工具：一块块参数曲面拼起来 ----------
  function Kit(uv) { this.p = []; this.n = []; this.c = []; this.b = []; this.i = []; this.t = uv ? [] : null; this.tris = 0; }
  // f(u, v, out)：曲面；us / vs：两个方向各取哪些参数值；col：颜色（线性 [r,g,b]）；bone：跟哪根骨头
  // o.wrap：u 方向绕一圈（us 的头尾是同一条线）；朝哪边是外面：o.keep 照参数的方向（管子、手臂这类自己知道）、o.c 给一个里面的点、o.ring 一圈东西给圆心和半径、
  // o.dir 给一个大致的朝向，都不给就用这块面自己的中心；o.inv 反过来（朝里）；o.nf(n)：改一下法线（脸上用）；o.uv(x, y, z)：贴图坐标
  Kit.prototype.surf = function (f, us, vs, col, bone, o) {
    o = o || {};
    const nu = us.length, nv = vs.length, cols = o.wrap ? nu - 1 : nu, n = cols * nv;
    const u1 = us[nu - 1], v0 = vs[0], v1 = vs[nv - 1], eu = (u1 - us[0]) * 1e-3, ev = (v1 - v0) * 1e-3;
    const P = new Float32Array(n * 3), N = new Float32Array(n * 3), q = [0, 0, 0], a = [0, 0, 0], b = [0, 0, 0];
    let cx = 0, cy = 0, cz = 0;
    for (let j = 0; j < nv; j++) for (let i = 0; i < cols; i++) {
      const u = us[i], v = vs[j], k = (j * cols + i) * 3;
      f(u, v, q); P[k] = q[0]; P[k + 1] = q[1]; P[k + 2] = q[2]; cx += q[0]; cy += q[1]; cz += q[2];
      // 法线 = 两个方向的切线叉乘。切线按函数本身求（到边了就往回取，不越过这块面），所以同一个函数分成几块也接得上
      const du = !o.wrap && i === nu - 1 ? -eu : eu;
      let vv = v, px = q[0], py = q[1], pz = q[2], nx = 0, ny = 1, nz = 0;
      for (let pass = 0; pass < 2; pass++) {
        const dv = j === nv - 1 ? -ev : ev, sg = du * dv > 0 ? 1 : -1;
        f(u + du, vv, a); f(u, vv + dv, b);
        const tx = a[0] - px, ty = a[1] - py, tz = a[2] - pz, sx = b[0] - px, sy = b[1] - py, sz = b[2] - pz;
        const x = (ty * sz - tz * sy) * sg, y = (tz * sx - tx * sz) * sg, z = (tx * sy - ty * sx) * sg, l = Math.hypot(x, y, z);
        if (l > 1e-9) { nx = x / l; ny = y / l; nz = z / l; break; }
        vv = v + (v1 - v0) * (j === 0 ? .03 : j === nv - 1 ? -.03 : .015);   // 收成一个点的地方（球的两极）切线是零：往里挪一点再算
        f(u, vv, a); px = a[0]; py = a[1]; pz = a[2];
      }
      N[k] = nx; N[k + 1] = ny; N[k + 2] = nz;
    }
    let flip = false;
    if (!o.keep) {
      let s = 0;
      if (o.dir) for (let k = 0; k < n * 3; k += 3) s += N[k] * o.dir[0] + N[k + 1] * o.dir[1] + N[k + 2] * o.dir[2];
      else if (o.ring) { const r = o.ring; for (let k = 0; k < n * 3; k += 3) { const dx = P[k] - r[0], dz = P[k + 2] - r[2], dl = Math.hypot(dx, dz) || 1; s += N[k] * (dx - dx / dl * r[3]) + N[k + 1] * (P[k + 1] - r[1]) + N[k + 2] * (dz - dz / dl * r[3]); } }
      else { const c0 = o.c || [cx / n, cy / n, cz / n]; for (let k = 0; k < n * 3; k += 3) s += N[k] * (P[k] - c0[0]) + N[k + 1] * (P[k + 1] - c0[1]) + N[k + 2] * (P[k + 2] - c0[2]); }
      flip = s < 0;
    }
    if (o.inv) flip = !flip;
    const base = this.p.length / 3, sg = flip ? -1 : 1;
    for (let j = 0; j < nv; j++) for (let i = 0; i < cols; i++) {
      const k = (j * cols + i) * 3;
      q[0] = N[k] * sg; q[1] = N[k + 1] * sg; q[2] = N[k + 2] * sg;
      if (o.nf) o.nf(q);
      this.p.push(P[k], P[k + 1], P[k + 2]); this.n.push(q[0], q[1], q[2]); this.c.push(col[0], col[1], col[2]); this.b.push(bone);
      if (this.t) { const t = o.uv(P[k], P[k + 1], P[k + 2]); this.t.push(t[0], t[1]); }
    }
    const id = (i, j) => j * cols + (o.wrap ? i % cols : i);
    const same = (m, k) => { const x = P[m * 3] - P[k * 3], y = P[m * 3 + 1] - P[k * 3 + 1], z = P[m * 3 + 2] - P[k * 3 + 2]; return x * x + y * y + z * z < 1e-10; };
    const rev = flip !== ((u1 - us[0]) * (v1 - v0) < 0);   // 参数是倒着排的（比如从上往下）时三角形的绕向也要反过来
    const tri = (x, y, z) => { if (same(x, y) || same(y, z) || same(x, z)) return; if (rev) this.i.push(base + x, base + z, base + y); else this.i.push(base + x, base + y, base + z); this.tris++; };
    for (let j = 0; j < nv - 1; j++) for (let i = 0; i < nu - 1; i++) { const A = id(i, j), B2 = id(i + 1, j), C = id(i + 1, j + 1), E = id(i, j + 1); tri(A, B2, E); tri(B2, C, E); }
    return this;
  };
  // 拼成 three 的几何体。org：原点挪到哪（脸那块网格挂在头的骨头上，要减掉骨头的位置）；skin：要不要骨头的编号
  Kit.prototype.geo = function (T, org, skin) {
    const g = new T.BufferGeometry(), nV = this.p.length / 3, pos = new Float32Array(nV * 3);
    for (let i = 0; i < nV * 3; i++) pos[i] = (this.p[i] - org[i % 3]) * U;
    // 存紧一点：法线、颜色用 16 位整数，骨头编号和权重用 8 位（一个精细档的小人约 150KB，全用浮点要 280KB）
    const nor = new Int16Array(nV * 3), col = new Uint16Array(nV * 3);
    for (let i = 0; i < nV * 3; i++) { nor[i] = Math.round(clamp(this.n[i], -1, 1) * 32767); col[i] = Math.round(clamp(this.c[i], 0, 1) * 65535); }
    g.setAttribute('position', new T.BufferAttribute(pos, 3));
    g.setAttribute('normal', new T.BufferAttribute(nor, 3, true));
    g.setAttribute('color', new T.BufferAttribute(col, 3, true));
    if (this.t) g.setAttribute('uv', new T.BufferAttribute(new Float32Array(this.t), 2));
    if (skin) {
      const si = new Uint8Array(nV * 4), sw = new Uint8Array(nV * 4);
      for (let i = 0; i < nV; i++) { si[i * 4] = this.b[i]; sw[i * 4] = 255; }
      g.setAttribute('skinIndex', new T.BufferAttribute(si, 4));
      g.setAttribute('skinWeight', new T.BufferAttribute(sw, 4, true));
    }
    g.setIndex(new T.BufferAttribute(new Uint16Array(this.i), 1));
    g.computeBoundingSphere();
    return g;
  };

  // ---------- 几种常用的曲面 ----------
  // 椭球：u 是绕竖轴的经度（0 = 正前方，往自己的左手边转），v 是从顶上往下的角度
  const ell = (cx, cy, cz, rx, ry, rz) => (u, v, o) => { const s = Math.sin(v); o[0] = cx + rx * s * Math.sin(u); o[1] = cy + ry * Math.cos(v); o[2] = cz + rz * s * Math.cos(u); };
  // 圆角方块（超椭球）：e 越小越方
  const sell = (cx, cy, cz, rx, ry, rz, e1, e2) => (u, v, o) => { const s = spw(Math.sin(v), e1); o[0] = cx + rx * s * spw(Math.sin(u), e2); o[1] = cy + ry * spw(Math.cos(v), e1); o[2] = cz + rz * s * spw(Math.cos(u), e2); };
  // 斜着放的椭球：三根轴（已经乘好半径）
  const ellAx = (c, ax, ay, az) => (u, v, o) => { const s = Math.sin(v), p = s * Math.sin(u), q = Math.cos(v), r = s * Math.cos(u); o[0] = c[0] + ax[0] * p + ay[0] * q + az[0] * r; o[1] = c[1] + ax[1] * p + ay[1] * q + az[1] * r; o[2] = c[2] + ax[2] * p + ay[2] * q + az[2] * r; };
  // 手臂 / 腿：两头是半球的圆柱，可以一头粗一头细。t 0–0.25 是 A 这头的半球，0.25–0.75 是中间，0.75–1 是 B 那头
  function limb(A, B, ra, rb) {
    let wx = B[0] - A[0], wy = B[1] - A[1], wz = B[2] - A[2];
    const L = Math.hypot(wx, wy, wz); wx /= L; wy /= L; wz /= L;
    let ux = Math.abs(wy) > .9 ? 1 : 0, uy = Math.abs(wy) > .9 ? 0 : 1, uz = 0;
    let vx = wy * uz - wz * uy, vy = wz * ux - wx * uz, vz = wx * uy - wy * ux; const vl = Math.hypot(vx, vy, vz); vx /= vl; vy /= vl; vz /= vl;
    ux = vy * wz - vz * wy; uy = vz * wx - vx * wz; uz = vx * wy - vy * wx;
    return (u, t, o) => {
      let r, d;
      if (t < .25) { const a = t / .25 * Math.PI / 2; r = ra * Math.sin(a); d = -ra * Math.cos(a); }
      else if (t > .75) { const a = (1 - t) / .25 * Math.PI / 2; r = rb * Math.sin(a); d = L + rb * Math.cos(a); }
      else { const k = (t - .25) / .5; r = ra + (rb - ra) * k; d = L * k; }
      const c = Math.cos(u) * r, s = Math.sin(u) * r;
      o[0] = A[0] + wx * d + ux * c + vx * s; o[1] = A[1] + wy * d + uy * c + vy * s; o[2] = A[2] + wz * d + uz * c + vz * s;
    };
  }
  const bez = (p0, p1, p2, p3) => (t, o) => { const m = 1 - t, a = m * m * m, b = 3 * m * m * t, c = 3 * m * t * t, d = t * t * t; for (let i = 0; i < 3; i++) o[i] = a * p0[i] + b * p1[i] + c * p2[i] + d * p3[i]; };
  // 沿一条线扫出来的管子：ctr(t, out) 中心线，rad(t, u) 半径，up 一个不和线平行的方向，fa / fb 截面两个方向各压扁多少
  function sweep(ctr, rad, up, fa, fb) {
    const A = [0, 0, 0], B = [0, 0, 0];
    return (u, t, o) => {
      ctr(Math.max(0, t - .002), A); ctr(Math.min(1, t + .002), B); ctr(clamp(t, 0, 1), o);
      let wx = B[0] - A[0], wy = B[1] - A[1], wz = B[2] - A[2]; const wl = Math.hypot(wx, wy, wz) || 1; wx /= wl; wy /= wl; wz /= wl;
      let ax = up[1] * wz - up[2] * wy, ay = up[2] * wx - up[0] * wz, az = up[0] * wy - up[1] * wx; const al = Math.hypot(ax, ay, az) || 1; ax /= al; ay /= al; az /= al;
      const bx = wy * az - wz * ay, by = wz * ax - wx * az, bz = wx * ay - wy * ax, r = rad(clamp(t, 0, 1), u), c = Math.cos(u) * r * (fa || 1), s = Math.sin(u) * r * (fb || 1);
      o[0] += ax * c + bx * s; o[1] += ay * c + by * s; o[2] += az * c + bz * s;
    };
  }
  const nrm = v => { const l = Math.hypot(v[0], v[1], v[2]) || 1; return [v[0] / l, v[1] / l, v[2] / l]; };
  const mul3 = (v, k) => [v[0] * k, v[1] * k, v[2] * k];
  const add3 = (p, v, k) => [p[0] + v[0] * k, p[1] + v[1] * k, p[2] + v[2] * k];

  // ---------- 骨头 ----------
  const BONES = ['hips', 'chest', 'head', 'armL', 'armR', 'legL', 'legR', 'tailA', 'tailB', 'bag', 'lid', 'footL', 'footR'];
  const PARENT = [-1, 0, 1, 1, 1, 0, 0, 2, 2, 1, 2, 5, 6];
  const B = {}; BONES.forEach((n, i) => { B[n] = i; });
  const HY = 30.5, HR = [12.4, 11.8, 11.7];                 // 头：中心高度、三个半径
  const HX = 13.6, HT = 15, HZ = 13.9, HCZ = -.5;          // 头发那层壳：比头大一圈，顶上高出一截，稍微靠后
  const LEG = 12.2, ANK = 2.2, LG = LEG - ANK;              // 胯多高、脚踝多高、胯到脚踝（腿绕胯转，鞋绕脚踝转）
  const REST = { hips: [0, 12.4, 0], chest: [0, 13.6, 0], head: [0, 21.6, 0], armL: [7.3, 20.4, 0], armR: [-7.3, 20.4, 0], legL: [3.3, LEG, 0], legR: [-3.3, LEG, 0], tailA: [0, HY + 9, -11], tailB: [0, HY + 9, -11], bag: [0, 21, -5], lid: [0, HY, 0], footL: [3.3, ANK, 0], footR: [-3.3, ANK, 0] };
  const HC = [0, HY, 0], HCN = [0, HY, HCZ];
  // 脸：眼睛在头上的位置（经度、比头中心低多少）。比 2D 正面画的靠外（2D 是 22° 左右），这样转到侧面还看得到一整只眼睛
  const EYE_LON = 33, EYE_Y = -1.8, FACE_W = Math.PI * HR[0];
  const FY0 = HY + HR[1] * Math.cos(150 * D), FH = HR[1] * (Math.cos(60 * D) - Math.cos(150 * D));   // 脸那块贴图竖着从哪到哪
  const rhoOf = y => Math.sqrt(Math.max(.01, 1 - (y / HR[1]) * (y / HR[1])));   // 这个高度上头有多宽（相对最宽那一圈）
  // 头表面上的一点：lon 经度（弧度，0 = 正前），y 比头中心高多少，off 往外浮起多少
  const onHead = (lon, y, off, o) => { const r = rhoOf(y); o[0] = (HR[0] + off) * r * Math.sin(lon); o[1] = HY + y; o[2] = (HR[2] + off) * r * Math.cos(lon); };

  // ---------- 步子 ----------
  // v：在地上走多快（世界单位每秒，按小人大小 1 算）。步子多大、多快都从它来：一只脚踩在地上时正好往后划 stride 这么长，所以踩着地的脚不滑。
  // 慢的时候是走（总有一只脚在地上，d = 0.5）；快了每秒迈的步数不再跟着涨（不然腿成了一团影子），改成跑：两脚都离地的一段越来越长
  function gait(v, o) {
    o.A = lerp(.36, .7, sst(.4, 4.2, v));                    // 腿最多往前 / 往后摆多少（弧度）
    o.stride = 2 * LG * Math.sin(o.A);                       // 一只脚从落地到离地在地上划过多长（设计单位）
    o.f = Math.min(v / U / (2 * o.stride), 2.2 + .14 * v);   // 每秒几个来回（一个来回 = 左右各一步）
    o.d = clamp(o.stride * o.f * U / v, .1, .5);             // 一只脚踩在地上的时间占一个来回的多少
    o.run = sst(.5, .3, o.d); o.air = 1.5 * o.run;           // 跑的程度；腾空时身子多抬多少
  }
  // 一条腿在一个来回里的 q 处：x 脚踝在胯前面多少、th 腿的角度、on 踩着地、lift 迈步时抬多高、comp 跑的时候落地那一下腿缩多少
  function legAt(q, g, o) {
    q -= Math.floor(q);
    if (q < g.d) { const u = q / g.d; o.on = true; o.u = u; o.x = g.stride * (.5 - u); o.lift = 0; o.comp = 1.5 * g.run * Math.sin(Math.PI * u); }
    else { const u = (q - g.d) / (1 - g.d); o.on = false; o.u = u; o.x = g.stride * (u * u * (3 - 2 * u) - .5); o.lift = (1.5 + 1.7 * g.run) * Math.sin(Math.PI * u); o.comp = 0; }
    o.th = Math.asin(clamp(o.x / LG, -1, 1)); o.xn = o.x / (g.stride * .5);
  }
  // 脸上的明暗：整张脸（连两腮、下巴、耳朵周围）用同一个「正前方偏上」的法线，所以脸是一整块颜色——朝着太阳就亮、背着就暗。
  // 卡通明暗只有两三档，脸要是按球面的法线算，转到斜侧面时亮面和半亮面的交界正好竖着切在脸颊上，看着像一条接缝（2026-11-19 就是这样）。
  // 只有头顶（光头才露出来）和后脑勺慢慢换回真的法线。脸那块网格、头、眼皮用的是同一个算法（鼻子、耳朵直接用 FACE_N），所以接得上。
  // 偏上 0.45 是挑过的：大地图的太阳在西南上方，朝南、朝西走脸是亮的（离明暗交界有余量，头晃一晃不会忽明忽暗），朝东、朝北是暗的
  const FACE_N = nrm([0, .45, 1]), faceN = n => { n[0] = FACE_N[0]; n[1] = FACE_N[1]; n[2] = FACE_N[2]; };
  const bendHead = n => { const k = sst(-.75, -.3, n[2]) * (1 - sst(.35, .75, n[1])); n[0] = lerp(n[0], FACE_N[0], k); n[1] = lerp(n[1], FACE_N[1], k); n[2] = lerp(n[2], FACE_N[2], k); const l = Math.hypot(n[0], n[1], n[2]) || 1; n[0] /= l; n[1] /= l; n[2] /= l; };
  // 头的表面上 (x, y) 这一点有多靠前（x、y 相对头中心）
  const headZ = (x, y) => HR[2] * Math.sqrt(Math.max(.01, 1 - (x / HR[0]) * (x / HR[0]) - (y / HR[1]) * (y / HR[1])));

  // ---------- 头发的下沿 ----------
  // 刘海：people.js 正面那条锯齿线（x，高出头中心多少），偶数个是发梢、奇数个是缺口
  const BANG_M = [[11.6, .5], [9.6, 5.6], [7.8, 1.8], [5.2, 6.4], [2.6, 2.2], [-.4, 6.8], [-3.2, 2.4], [-6, 6.2], [-8.4, 2], [-10.4, 5.4], [-12.2, .6]];
  const BANG_F = [[11.8, -2], [9.2, 4.4], [6.8, 1.2], [3.8, 5.4], [.4, 2.2], [-3, 6], [-6.4, 2.4], [-9.4, 4.8], [-12.4, -1]];
  const BANG_UP = .9;   // 头发那层壳比脸靠前，从上往下看刘海会显得低：整体抬一点
  // 两侧到后脑勺：[经度（度），下沿比头中心高多少（负的是低），是不是发梢]。太阳穴那里收上去（侧面看脸颊和眼睛是露着的，和 2D 侧面一样）、
  // 鬓角一缕垂在耳朵前面、耳朵上面让开、后面一圈锯齿（和 2D 背面一样：四个发梢）
  const SIDE = {
    short: [[70, 3.2, 0], [77, 2.6, 0], [83, -4.6, 1], [89, 1.3, 0], [97, 1.1, 0], [106, -2.6, 0], [116, -5.7, 1], [140, -2.3, 0], [161, -5.7, 1], [180, -2.3, 0]],
    med: [[70, 2.8, 0], [77, 2.2, 0], [83, -8.2, 1], [89, 1, 0], [97, .8, 0], [106, -2.6, 0], [116, -5.7, 1], [140, -2.3, 0], [161, -5.7, 1], [180, -2.3, 0]],
    bob: [[72, 1.8, 0], [82, -13, 1], [91, -9, 0], [102, -9.8, 0], [116, -10.8, 1], [140, -7.6, 0], [161, -10.8, 1], [180, -7.6, 0]],
    long: [[72, 1.8, 0], [82, -13, 1], [90, -5, 0], [99, -16.5, 0], [116, -20.2, 1], [140, -16.8, 0], [161, -20.2, 1], [180, -16.8, 0]],
  };
  // 上面那一层头发（只有精细档做）：盖在后脑勺上，发梢正好落在下面那层两缕之间
  const TIER = {
    short: [[97, 8, 0], [118, 4.8, 0], [140, .2, 1], [161, 4.8, 0], [180, .2, 1]],
    bob: [[97, 6.5, 0], [118, 1.5, 0], [140, -4, 1], [161, 1.5, 0], [180, -4, 1]],
    long: [[97, 5.5, 0], [118, -2, 0], [140, -8.4, 1], [161, -2, 0], [180, -8.4, 1]],
  };
  // 一圈下沿：pts 拐点，gap 隔多少度加一列，sub 缺口到发梢之间至少分几段（多于 1 段时发梢两边是鼓出来的弧线，不是直线）
  function hemLine(pts, gap, sub, closed) {
    pts = pts.slice().sort((a, b) => a[0] - b[0]);
    const cols = [];
    for (let i = 0; i < pts.length - 1; i++) {
      const a = pts[i], b = pts[i + 1], n = Math.max(1, Math.ceil((b[0] - a[0]) / gap - 1e-6), Math.abs(a[2] - b[2]) === 1 ? sub : 1);
      for (let k = 0; k < n; k++) cols.push((a[0] + (b[0] - a[0]) * k / n) * D);
    }
    cols.push(pts[pts.length - 1][0] * D);
    const lo = pts[0][0], hi = pts[pts.length - 1][0];
    const at = (phi, o) => {   // 这个经度上下沿多高、离发梢多近（1 = 发梢正中，0 = 缺口）
      let d = phi / D;
      if (closed) d = ((d + 180) % 360 + 360) % 360 - 180; else d = clamp(d, lo, hi);
      let i = 0; while (i < pts.length - 2 && d > pts[i + 1][0]) i++;
      const a = pts[i], b = pts[i + 1], t = clamp((d - a[0]) / (b[0] - a[0] || 1), 0, 1), w = lerp(a[2], b[2], t);
      o[0] = sub > 1 && Math.abs(a[2] - b[2]) === 1 ? lerp(a[2] ? b[1] : a[1], a[2] ? a[1] : b[1], Math.pow(w, .7)) : lerp(a[1], b[1], t);
      o[1] = w;
    };
    return { cols, at };
  }
  function hairHem(style, hi) {
    const kind = style === 'long' || style === 'bob' ? style : GIRL[style] ? 'med' : 'short', pts = [];
    (GIRL[style] ? BANG_F : BANG_M).forEach(([x, y], i, a) => {
      const r = HX * (y >= 0 ? Math.sqrt(1 - (y / HT) * (y / HT)) : 1);
      pts.push([Math.asin(clamp(x / r, -1, 1)) / D, y + BANG_UP, i === 0 || i === a.length - 1 ? .5 : i % 2 ? 0 : 1]);
    });
    SIDE[kind].forEach(q => { pts.push(q, [-q[0], q[1], q[2]]); });
    const h = hemLine(pts, hi ? 8.4 : 13, hi ? 3 : 1, true);
    h.kind = kind;
    return h;
  }

  // 蝴蝶结（发带上的、围裙后面的）：两片 + 中间一个结。c 中心，tA 往两边、tN 往外、tW 上下
  function bow(K, c, tA, tN, tW, k, col, colKnot, bone, hi) {
    const us = dseq(0, 360, hi ? 8 : 6), vs = dseq(0, 180, hi ? 5 : 4);
    [[3.2, 3.2, 2.7], [-2.7, 2.6, 2.3]].forEach(([off, ra, rw]) => {
      const cc = add3(add3(c, tA, off * k), tN, .9 * k), e = ellAx(cc, mul3(tA, ra * k), mul3(tN, 1.5 * k), mul3(tW, rw * k)), sg = off > 0 ? 1 : -1;
      // 靠近结的那一头收窄，像扎起来的样子
      K.surf((u, v, o) => { e(u, v, o); const dx = (o[0] - cc[0]) * tA[0] + (o[1] - cc[1]) * tA[1] + (o[2] - cc[2]) * tA[2], q = .62 + .38 * sst(-1, .6, sg * dx / (ra * k)); for (let i = 0; i < 3; i++) { const along = cc[i] + tA[i] * dx; o[i] = along + (o[i] - along) * q; } }, us, vs, col, bone, { wrap: true, c: cc });
    });
    K.surf(ellAx(add3(c, tN, k), mul3(tA, 1.5 * k), mul3(tN, 1.5 * k), mul3(tW, 1.6 * k)), dseq(0, 360, 6), dseq(0, 180, hi ? 4 : 3), colKnot, bone, { wrap: true });
  }

  // ---------- 搭一个造型：返回 { geo 身体, face 脸, rest 骨头的位置, height, tris } ----------
  function build(T, L, hi) {
    const K = new Kit(), F = new Kit(true);
    const st = STYLE[L.style] ? L.style : 'short', bald = st === 'bald';
    const hat = L.hat, hc = hexOr(L.hatC, '#e53935'), skirt = !!L.skirt;
    const jacket = rgb(L.jacket) ? L.jacket : null, coat = rgb(L.coat) ? L.coat : null, apron = rgb(L.apron) ? L.apron : null, bag = rgb(L.bag) ? L.bag : null;
    const sleeve = jacket || coat || L.shirt, shoes = hexOr(L.shoes, '#4a3a35');
    const cSkin = lin(L.skin), cHair = lin(L.hair), rest = {};
    BONES.forEach(n => { rest[n] = REST[n].slice(); });
    const rg = (a, b, step) => dseq(a, b, Math.round((b - a) / step)), ring = n => dseq(-180, 180, n);

    // ---- 头：朝前的半边留给脸（另一块网格），顶上和后脑勺被头发盖住的不做（光头才做） ----
    const headF = ell(0, HY, 0, HR[0], HR[1], HR[2]), hcS = hi ? 10 : 18, hrS = hi ? 7.5 : 15, HN = { c: HC, nf: bendHead };
    const covered = st === 'long' || st === 'bob';   // 头发把耳朵和后脖子都盖住了
    if (bald) K.surf(headF, rg(-180, 180, hcS), rg(0, 60, hrS), cSkin, B.head, { wrap: true, c: HC, nf: bendHead });
    else K.surf(headF, rg(-90, 90, hcS), rg(45, 60, hrS), cSkin, B.head, HN);
    K.surf(headF, rg(90, 270, hcS), rg(bald ? 60 : covered ? 105 : hi ? 82.5 : 75, 180, hrS), cSkin, B.head, HN);
    K.surf(headF, rg(-90, 90, hcS), rg(150, 180, hrS), cSkin, B.head, HN);
    // 脸：和头是同一个曲面、同样的格子。贴图横着按经度铺开（一直绕到两边耳朵前面），眼睛、腮红是画在球面上的，所以正面、斜着、侧面看都在
    F.surf(headF, rg(-90, 90, hcS), rg(60, 150, hrS), [1, 1, 1], 0, { c: HC, nf: bendHead, uv: (x, y, z) => [.5 + Math.atan2(x / HR[0], z / HR[2]) / Math.PI, (y - FY0) / FH] });
    // 鼻子：一个小鼓包，侧面看轮廓上有它；法线和脸一样，所以正面看只是一个比肤色深一点的小点（和 2D 一样）
    K.surf(ell(0, HY - 4.3, headZ(0, -4.3) + .12, .72, .62, .8), ring(hi ? 8 : 6), dseq(0, 180, hi ? 5 : 3), lin(L.skin, .84), B.head, { wrap: true, nf: faceN });
    // 耳朵（长发、波波头盖住了，不做）。法线也和脸一样：不然转到斜侧面时耳朵自己亮一块
    if (!covered) [-1, 1].forEach(sx => {
      K.surf(ell(sx * 12, HY - 1.6, -.3, 1.4, 2.5, 1.8), ring(hi ? 10 : 6), dseq(0, 180, hi ? 6 : 4), cSkin, B.head, { wrap: true, nf: faceN });
      if (hi) K.surf((a, r, o) => { o[0] = sx * (13.43 - .16 * r * r); o[1] = HY - 1.55 + r * 1.4 * Math.sin(a); o[2] = -.2 + r * .95 * Math.cos(a); }, dseq(0, 360, 8), [0, 1], lin(L.skin, .86), B.head, { wrap: true, dir: [sx, 0, 0], nf: faceN });
    });
    // 眼皮：平时缩成一个点藏在头里，眨眼时放出来盖住眼睛（下面一道深色的弧 = 闭着的眼）
    // 眼睛周围的一圈：以眼睛为中心、沿着头的表面量 r 个单位、方向 a 的那一点
    const EL = EYE_LON * D, eyeRing = (sx, rx, ry, off) => (a, r, o) => { const y = EYE_Y + r * ry * Math.sin(a); onHead(sx * EL + r * rx * Math.cos(a) / (HR[0] * rhoOf(y)), y, off, o); };
    [-1, 1].forEach(sx => {
      K.surf(eyeRing(sx, 3.4, 3.8, .14), dseq(0, 360, hi ? 14 : 8), [0, 1], cSkin, B.lid, { wrap: true, c: HC, nf: bendHead });
      K.surf(eyeRing(sx, 3.4, 3.8, .26), dseq(200, 340, hi ? 8 : 4), [.7, 1.02], lin('#2b2233'), B.lid, { c: HC });
    });
    // 眼镜：精细档是真的镜框（两个圈贴着脸绕过去、鼻梁、两条镜腿），省电档画在脸的贴图上
    if (L.glasses && hi) {
      const cG = lin('#3b3b4a'), half = 3.95 / HR[0] / D;   // 镜圈的半径合多少度
      [-1, 1].forEach(sx => {
        const er = eyeRing(sx, 3.95, 3.95, .8);
        K.surf(sweep((t, o) => er(t * TAU, 1, o), () => .36, [sx * Math.sin(EL), 0, Math.cos(EL)]), dseq(0, 360, 4), seq(0, 1, 16), cG, B.head, { wrap: true, keep: true });
        K.surf(sweep((t, o) => onHead(sx * lerp(EYE_LON + half, 93, t) * D, lerp(-1.4, -.3, t), .65, o), () => .3, [0, 1, 0]), dseq(0, 360, 3), seq(0, 1, 5), cG, B.head, { wrap: true, keep: true });
      });
      K.surf(sweep((t, o) => onHead(lerp(-(EYE_LON - half), EYE_LON - half, t) * D, -1.3 + .5 * Math.sin(Math.PI * t), .8, o), () => .32, [0, 0, 1]), dseq(0, 360, 4), seq(0, 1, 4), cG, B.head, { wrap: true, keep: true });
    }

    // ---- 头发 ----
    const cHairIn = lin(L.hair, .8), q2 = [0, 0];
    let hairTop = HY + HT;
    if (!bald) {
      const hem = hairHem(st, hi), kind = hem.kind, curtain = kind === 'long' || kind === 'bob', spiky = st === 'spiky';
      // 耳朵以下头发怎么收：短发贴着头往里收；波波头中间鼓一点、底下往里卷；长发直着垂下去、发梢收一点
      const taper = d => (kind === 'long' ? 1 - .13 * sst(11, 21, d) : kind === 'bob' ? 1 + .035 * Math.sin(Math.min(1, d / 11) * Math.PI) - .11 * sst(6, 12.5, d) : 1 - .0036 * d * d);
      const yToS = y => (y >= 0 ? Math.acos(clamp(y / HT, -1, 1)) / (Math.PI / 2) : 1 - y / 15);
      // s：0 是头顶，1 是耳朵那一圈，再往上是垂下去的部分（每 15 个单位算 1）；mul：整体鼓出去多少倍
      // 戴着帽子：帽子盖住的那一截头发收在帽子里面（不然一缕缕鼓出来会穿到帽子外面），从帽沿下面才放开
      const dm = (y, c, r) => Math.sqrt(Math.max(0, 1 - (Math.max(0, y - c) / r) * (Math.max(0, y - c) / r)));
      const clip = hat === 'cap' ? y => lerp(1.25, .99 * dm(y, 0, 16.7), sst(.4, 2.2, y))
        : hat === 'helmet' ? y => lerp(1.25, 1.012 * dm(y, 2.4, 13.9), sst(-1, .8, y))
          : hat === 'straw' ? y => lerp(1.25, .62 * dm(y, 7.3, 9.4), sst(4.4, 5.5, y)) : null;
      const hairPt = (phi, s, o, kOff, mul) => {
        let r, y;
        if (s <= 1) { const th = s * Math.PI / 2; r = Math.sin(th); y = HT * Math.cos(th); if (kOff) r += kOff * s; }
        else { const d = (s - 1) * 15; r = taper(d) + (kOff || 0); y = -d; }
        r *= mul || 1;
        if (clip && y > 0) r = Math.min(r, clip(y));
        o[0] = HX * r * Math.sin(phi); o[1] = HY + y; o[2] = HCZ + HZ * r * Math.cos(phi);
      };
      // 每一列从头顶到下沿均匀分行；垂下去的那一段直，少分几行
      const sOf = (S, t) => { if (S <= 1) return t * S; const a = 1 / (1 + (S - 1) * .45); return t <= a ? t / a : 1 + (t - a) / (1 - a) * (S - 1); };
      // 一缕一缕：每个发梢是一条鼓起来的棱，缺口是棱之间的沟，越往发梢越明显（头顶是光的）；刘海鼓得少一点，刺猬头后面的发梢往外翘
      const bR = hi ? .078 : .04;
      const lock = (phi, t, w) => { const ap = Math.abs(wrapPi(phi)); return 1 + bR * (1 - .35 * sst(70 * D, 52 * D, ap)) * Math.sqrt(w * (2 - w)) * sst(.28, 1, t) + (spiky ? .06 * w * sst(.72, 1, t) * sst(95 * D, 112 * D, ap) : 0); };
      const shell = (phi, t, o) => { hem.at(phi, q2); hairPt(phi, sOf(yToS(q2[0]), t), o, 0, lock(phi, t, q2[1])); };
      const rows = (hi ? [10, 11, 13] : [7, 8, 9])[kind === 'long' ? 2 : kind === 'bob' ? 1 : 0];
      K.surf(shell, hem.cols, seq(0, 1, rows), cHair, B.head, { wrap: true, c: HCN });
      // 下沿的厚度：从发梢往里收到头上（长发是收到里面那一层）
      const inner = (phi, o) => {
        hem.at(phi, q2); const y = q2[0], S = yToS(y);
        if (curtain && S > 1) return hairPt(phi, S, o, -.17);
        const rho = Math.sqrt(Math.max(.02, 1 - (y / HR[1]) * (y / HR[1]))) * .97;
        o[0] = HR[0] * rho * Math.sin(phi); o[1] = HY + y; o[2] = HR[2] * rho * Math.cos(phi);
      };
      const a3 = [0, 0, 0], b3 = [0, 0, 0];
      K.surf((phi, v, o) => { shell(phi, 1, a3); inner(phi, b3); for (let i = 0; i < 3; i++) o[i] = lerp(a3[i], b3[i], v); }, hem.cols, [0, 1], cHairIn, B.head, { wrap: true, dir: [0, -1, 0] });
      // 长发 / 波波头：垂下来那一段的里面一层（从正面看得到）
      if (curtain) {
        const us = hem.cols.filter(p => p >= 62 * D).concat(hem.cols.filter(p => p <= -62 * D).map(p => p + TAU));
        K.surf((phi, v, o) => { hem.at(phi, q2); hairPt(phi, lerp(1, Math.max(1, yToS(q2[0])), v), o, -.17); }, us, hi ? [0, .33, .66, 1] : [0, .5, 1], cHairIn, B.head, { c: HCN, inv: true });
      }
      // 上面一层（精细档；扎马尾、盘发髻的头发是往上拢的，不分层）：从头顶下面钻出来，盖到耳朵那么高，发梢落在下面那层两缕之间
      if (hi && st !== 'ponytail' && st !== 'bun') {
        const tp = TIER[kind === 'med' ? 'short' : kind].slice();
        tp.slice(0, 4).forEach(q => tp.push([360 - q[0], q[1], q[2]]));
        const th = hemLine(tp, 7.5, 3, false);
        const tier = (phi, t, o) => {
          th.at(phi, q2);
          const edge = sst(97 * D, 110 * D, Math.abs(wrapPi(phi))), w = q2[1];
          hairPt(phi, lerp(.4, yToS(q2[0]), t), o, 0, 1 - .014 + edge * .07 * sst(0, .5, t) + .062 * Math.sqrt(w * (2 - w)) * sst(.3, 1, t) * edge);
        };
        K.surf(tier, th.cols, seq(0, 1, 6), cHair, B.head, { c: HCN });
        K.surf((phi, v, o) => { tier(phi, 1, a3); th.at(phi, q2); hairPt(phi, yToS(q2[0]) - .02, b3, 0, .985); for (let i = 0; i < 3; i++) o[i] = lerp(a3[i], b3[i], v); }, th.cols, [0, 1], cHairIn, B.head, { dir: [0, -1, 0] });
      }
      // 头顶翘起来的几撮（刺猬头，没戴帽子时）
      if (spiky && !hat) {
        const tuft = (dx, dy, dz, len, r0, lx, lz) => {
          const dl = Math.hypot(dx, dy, dz); dx /= dl; dy /= dl; dz /= dl;
          const k = 1 / Math.sqrt((dx / HX) * (dx / HX) + (dy / HT) * (dy / HT) + (dz / HZ) * (dz / HZ)) - 1.4;
          const p0 = [dx * k, HY + dy * k, HCZ + dz * k];
          let ax = dx / HX / HX + lx * .01, ay = dy / HT / HT, az = dz / HZ / HZ + lz * .01; const al = Math.hypot(ax, ay, az); ax /= al; ay /= al; az /= al;
          const ctr = (t, o) => { o[0] = p0[0] + ax * len * t + lx * len * .3 * t * t; o[1] = p0[1] + ay * len * t; o[2] = p0[2] + az * len * t + lz * len * .3 * t * t; };
          K.surf(sweep(ctr, t => r0 * Math.pow(1 - t, .8), Math.abs(ay) > .9 ? [1, 0, 0] : [0, 1, 0]), dseq(0, 360, hi ? 8 : 6), hi ? [0, .2, .4, .6, .8, 1] : [0, .4, .75, 1], cHair, B.head, { wrap: true, keep: true });
          hairTop = Math.max(hairTop, p0[1] + ay * len);
        };
        tuft(.27, .95, .12, 6.4, 3.4, .1, -.3); tuft(-.27, .95, .1, 6.2, 3.3, -.1, -.3);
        tuft(0, .93, -.34, 6.8, 3.5, 0, -.5); tuft(.5, .8, -.3, 5.4, 3, .45, -.3); tuft(-.5, .8, -.3, 5.4, 3, -.45, -.3);
        if (hi) { tuft(.08, .9, .42, 4.6, 2.9, .2, .5); tuft(.3, .82, -.5, 4.6, 2.8, .2, -.5); tuft(-.3, .82, -.5, 4.6, 2.8, -.2, -.5); }
      }
      const tie = rgb(L.hatC) && hat === 'band' ? lin(hc) : lin(L.hair, .7);   // 扎头发的皮筋：有发带就和发带一个颜色
      if (st === 'ponytail') {
        // 马尾：从后脑勺上面扎起来，往后甩出去再垂下来；截面分三股
        const p0 = [0, HY + 9.8, -10.7];
        K.surf(sweep(bez(p0, [0, HY + 12, -20], [0, HY - .5, -21.5], [0, HY - 13, -16.5]), (t, u) => 4.5 * Math.pow(Math.sin(Math.PI * Math.pow(.12 + .88 * t, .75)), .85) * (hi ? 1 + .07 * Math.cos(3 * u + 1) * Math.sin(Math.PI * t) : 1), [1, 0, 0], .85, 1.1), dseq(0, 360, hi ? 12 : 8), hi ? seq(0, 1, 10) : [0, .15, .32, .5, .68, .85, 1], cHair, B.tailA, { wrap: true, keep: true });
        K.surf(ell(p0[0], p0[1] + .4, p0[2] - .9, 3.3, 2.5, 2.6), ring(hi ? 10 : 6), dseq(0, 180, hi ? 5 : 3), tie, B.head, { wrap: true });
        rest.tailA = p0; rest.tailB = p0;
      } else if (st === 'pigtails') {
        [1, -1].forEach(sx => {
          const p0 = [sx * 12.5, HY + 2.2, -4.8], name = sx > 0 ? 'tailA' : 'tailB';
          K.surf(sweep(bez(p0, [p0[0] + sx * 3.4, p0[1] + 1.4, p0[2] - .8], [p0[0] + sx * 5.4, p0[1] - 7, p0[2] - 1.4], [p0[0] + sx * 3.6, p0[1] - 14, p0[2] - .6]), (t, u) => 4.3 * Math.pow(Math.sin(Math.PI * Math.pow(.1 + .9 * t, .8)), .85) * (hi ? 1 + .07 * Math.cos(3 * u) * Math.sin(Math.PI * t) : 1), [0, 0, 1], 1, .9), dseq(0, 360, hi ? 9 : 8), hi ? seq(0, 1, 7) : [0, .16, .36, .58, .8, 1], cHair, B[name], { wrap: true, keep: true });
          K.surf(ell(p0[0] + sx * .6, p0[1] + .2, p0[2], 2.4, 2.4, 2.4), ring(6), dseq(0, 180, hi ? 4 : 3), tie, B.head, { wrap: true });
          rest[name] = p0;
        });
      } else if (st === 'bun') {
        const bun = ell(0, HY + 12.6, -6.4, 5.5, 5.1, 5.5), bc = [0, HY + 12.6, -6.4];
        K.surf(hi ? (u, v, o) => { bun(u, v, o); const k = 1 + .035 * Math.cos(5 * u + 3 * v) * Math.sin(v); for (let i = 0; i < 3; i++) o[i] = bc[i] + (o[i] - bc[i]) * k; } : bun, ring(hi ? 15 : 9), dseq(0, 180, hi ? 9 : 5), cHair, B.head, { wrap: true, c: bc });
        hairTop = Math.max(hairTop, HY + 17.7);
      }
    } else {
      // 光头：只剩两边各一撮（从太阳穴到耳朵后面，耳朵上面那一段窄、耳朵后面往下长一点），头顶和后脑勺是光的——和 2D 的正面、背面一样
      [1, -1].forEach(sx => {
        const tuft = (t, v, o) => {   // t：从前（太阳穴）到后；v：从上沿到下沿。两头收尖，中间鼓起来
          const env = Math.pow(Math.sin(Math.PI * clamp(t, 0, 1)), .55), yt = lerp(2.2, 7.6, env) - 1.2 * sst(.55, 1, t), yb = lerp(1.7, lerp(1.4, -3.9, sst(.52, .8, t)), env);
          onHead(sx * lerp(50, 132, t) * D, lerp(yt, yb, v), (.2 + .95 * env) * Math.pow(Math.sin(Math.PI * clamp(v, 0, 1)), .6), o);
        };
        K.surf(tuft, seq(0, 1, hi ? 14 : 8), hi ? [0, .1, .28, .5, .72, .9, 1] : [0, .18, .5, .82, 1], cHair, B.head, { c: HC });
      });
      hairTop = HY + HR[1];
    }

    // ---- 帽子、发带 ----
    let top = hairTop;
    if (hat === 'cap') {
      const cz = HCZ, dome = ell(0, HY, cz, 14.05, 16.7, 14.2), cHat = lin(hc), HCc = [0, HY, cz], n = hi ? 32 : 20;
      K.surf(dome, ring(n), hi ? dseq(0, 70, 7) : dg(0, 18, 36, 54, 70), cHat, B.head, { wrap: true, c: HCc });
      K.surf(dome, ring(n), dg(70, 78.5), lin(hc, .8), B.head, { wrap: true, c: HCc });
      // 帽檐：压扁的椭球，往前伸、稍微往下斜
      const by = HY + 3.7, bz = cz + 10.6, tilt = 9 * D, ct = Math.cos(tilt), sn = Math.sin(tilt), brim = sell(0, 0, 0, 11.6, 1.05, 9.6, 1, .85);
      K.surf((u, v, o) => { brim(u, v, o); const y = o[1], z = o[2] + 4; o[1] = by + y * ct - z * sn; o[2] = bz - 4 + y * sn + z * ct; }, ring(hi ? 24 : 12), hi ? dseq(0, 180, 6) : dg(0, 50, 90, 130, 180), lin(hc, .75), B.head, { wrap: true });
      const d4 = [0, 0, 0], onDome = (phi, th, k, o) => { dome(phi, th, d4); o[0] = d4[0] * k; o[1] = HY + (d4[1] - HY) * k; o[2] = cz + (d4[2] - cz) * k; };
      // 帽子上的圆标（精细档中间还有一道小波浪，和 2D 一样）
      if (rgb(L.hatLogo)) {
        const t0 = Math.acos(10.8 / 16.7), at = (x, y, k, o) => onDome(x / (14.05 * Math.sin(t0)), t0 - y / 16.7, k, o);
        K.surf((a, r, o) => at(r * 3.1 * Math.cos(a), r * 3.1 * Math.sin(a), 1.012, o), dseq(0, 360, hi ? 16 : 8), [0, 1], lin(L.hatLogo), B.head, { wrap: true, c: HCc });
        if (hi) K.surf((u, v, o) => at(u, .75 * Math.sin(u / 1.9 * Math.PI) + v, 1.02, o), seq(-1.9, 1.9, 8), [-.34, .34], cHat, B.head, { c: HCc });
      }
      // 后面的调节带和上面那个半圆的口子（露出头发）
      K.surf((a, r, o) => onDome(Math.PI + r * 3.6 * Math.cos(a) / 13.4, 78.5 * D - r * 3.8 * Math.sin(a) / 16.7, 1.006, o), dseq(0, 180, hi ? 8 : 4), [0, 1], bald ? cSkin : cHair, B.head, { c: HCc });
      K.surf((u, v, o) => onDome(u, v, 1.014, o), dg(164, 180, 196), dg(73.6, 78.5), lin(hc, .85), B.head, { c: HCc });
      if (hi) K.surf(ell(0, HY + 16.7, cz, 1.5, .8, 1.5), ring(8), dseq(0, 180, 4), lin(hc, .8), B.head, { wrap: true });   // 帽顶的小扣子
      top = Math.max(top, HY + 16.7 + (hi ? .8 : 0));
    } else if (hat === 'band') {
      // 发带：从一边耳朵上面绕过头顶偏前的地方到另一边；左边一个蝴蝶结
      const cHat = lin(hc), tau = 22 * D, bc = (a, tu, k, o) => { o[0] = HX * k * Math.sin(a); o[1] = HY + HT * k * Math.cos(a) * Math.cos(tu); o[2] = HCZ + HZ * k * Math.cos(a) * Math.sin(tu); };
      const c5 = [0, 0, 0], e5 = [0, 0, 0], g5 = [0, 0, 0];
      const ribbon = (u, t, o) => {
        const tc = clamp(t, 0, 1), a = lerp(-68, 68, tc) * D, rr = Math.pow(Math.sin(Math.PI * tc), .35);
        bc(a, tau, 1.035, c5); bc(a, tau + .02, 1.035, e5); bc(a, tau - .02, 1.035, g5);
        const nn = nrm([c5[0], c5[1] - HY, c5[2] - HCZ]), ww = nrm([e5[0] - g5[0], e5[1] - g5[1], e5[2] - g5[2]]), cu = Math.cos(u) * 1.5 * rr, su = Math.sin(u) * .66 * rr;
        for (let i = 0; i < 3; i++) o[i] = c5[i] + ww[i] * cu + nn[i] * su;
      };
      K.surf(ribbon, dseq(0, 360, hi ? 6 : 4), seq(0, 1, hi ? 22 : 12), cHat, B.head, { wrap: true, c: HCN });
      const a0 = 40 * D; bc(a0, tau, 1.06, c5); bc(a0 + .05, tau, 1.06, e5); bc(a0, tau + .05, 1.06, g5);
      bow(K, c5.slice(), nrm([e5[0] - c5[0], e5[1] - c5[1], e5[2] - c5[2]]), nrm([c5[0], c5[1] - HY, c5[2] - HCZ]), nrm([g5[0] - c5[0], g5[1] - c5[1], g5[2] - c5[2]]), 1, cHat, lin(hc, .85), B.head, hi);
      top = Math.max(top, HY + 17);
    } else if (hat === 'helmet') {
      const cHat = lin(hc), cy = HY + 2.4, dome = ell(0, cy, HCZ, 14.3, 13.9, 14.5), HCh = [0, cy, HCZ];
      K.surf(dome, ring(hi ? 28 : 20), dseq(0, 90, hi ? 7 : 5), cHat, B.head, { wrap: true, c: HCh });
      // 帽沿一圈
      K.surf((u, v, o) => { const r = 14.9 + .9 * Math.cos(v); o[0] = r * Math.sin(u); o[1] = cy - .4 + 1.7 * Math.sin(v); o[2] = HCZ + (r + .3) * Math.cos(u); }, ring(hi ? 28 : 16), dseq(-90, 270, hi ? 5 : 4), lin(hc, .75), B.head, { wrap: true, ring: [0, cy - .4, HCZ, 14.9] });
      const t0 = Math.acos(7 / 13.9), d3 = [0, 0, 0];
      K.surf((a, r, o) => { dome(r * 2.8 * Math.cos(a) / (14.3 * Math.sin(t0)), t0 - r * 2.8 * Math.sin(a) / 13.9, d3); o[0] = d3[0] * 1.014; o[1] = cy + (d3[1] - cy) * 1.014; o[2] = HCZ + (d3[2] - HCZ) * 1.014; }, dseq(0, 360, hi ? 14 : 8), [0, 1], lin('#ffc53d'), B.head, { wrap: true, c: HCh });
      // 头顶从前到后一道棱（精细档）
      if (hi) K.surf((u, v, o) => { const th = lerp(-36, 78, v) * D, k = 1 + .045 * Math.cos(u) * Math.pow(Math.sin(Math.PI * v), .4); o[0] = 2.1 * Math.sin(u) * Math.pow(Math.sin(Math.PI * v), .4); o[1] = cy + 13.9 * Math.cos(th) * k; o[2] = HCZ - 14.5 * Math.sin(th) * k; }, dseq(-90, 90, 4), seq(0, 1, 12), lin(hc, .88), B.head, { c: HCh });
      top = Math.max(top, cy + 13.9 * 1.045);
    } else if (hat === 'headset') {
      // 耳机：头顶一道弧、两个耳罩、伸到嘴边的小话筒
      const cHat = lin(hc), c5 = [0, 0, 0];
      const arc = (t, o) => { const a = lerp(-84, 84, t) * D; o[0] = HX * 1.06 * Math.sin(a); o[1] = HY + HT * 1.06 * Math.cos(a); o[2] = HCZ + .5; };
      K.surf(sweep(arc, () => 1.15, [0, 0, 1], 1, 1.25), dseq(0, 360, hi ? 5 : 4), seq(0, 1, hi ? 16 : 12), cHat, B.head, { wrap: true, keep: true });
      [-1, 1].forEach(sx => {
        K.surf(sell(sx * 14, HY - 1, 0, 2.3, 4.1, 3.5, .7, .7), ring(hi ? 10 : 8), dseq(0, 180, hi ? 6 : 4), cHat, B.head, { wrap: true });
        if (hi) K.surf((a, r, o) => { o[0] = sx * (16.6 - .12 * r * r); o[1] = HY - 1 + r * 2.1 * Math.sin(a); o[2] = r * 1.9 * Math.cos(a); }, dseq(0, 360, 10), [0, 1], lin(hc, 1.3), B.head, { wrap: true, dir: [sx, 0, 0] });
      });
      const boom = bez([13.6, HY - 4, 2.2], [13, HY - 8.5, 7], [10.5, HY - 9.4, 10.5], [6.6, HY - 8.4, 10.3]);
      K.surf(sweep(boom, () => .6, [0, 1, 0]), dseq(0, 360, hi ? 5 : 4), seq(0, 1, hi ? 8 : 4), lin(hc, .5), B.head, { wrap: true, keep: true });
      boom(1, c5);
      K.surf(ell(c5[0], c5[1], c5[2], 1.7, 1.7, 1.7), ring(hi ? 10 : 6), dseq(0, 180, hi ? 6 : 3), lin(hexOr(L.micC, '#ffd54f')), B.head, { wrap: true });
      top = Math.max(top, HY + HT * 1.06 + 1.2);
    } else if (hat === 'chef') {
      // 厨师帽：一圈直筒（精细档有竖褶）+ 上面鼓出来的一大团（三瓣）
      const white = lin('#ffffff'), n = hi ? 28 : 14;
      K.surf((u, v, o) => { const r = 8.7 * (hi ? 1 + .018 * Math.cos(14 * u) : 1); o[0] = r * Math.sin(u); o[1] = HY + lerp(8.2, 15.4, v); o[2] = HCZ + r * Math.cos(u); }, ring(hi ? 56 : n), [0, 1], white, B.head, { wrap: true, c: [0, HY + 12, HCZ] });
      const puff = ell(0, HY + 20.6, HCZ, 10.8, 7, 10.4);
      K.surf((u, v, o) => { puff(u, v, o); const k = 1 + .07 * Math.cos(3 * u + .5) * Math.sin(v); o[0] *= k; o[2] = HCZ + (o[2] - HCZ) * k; }, ring(hi ? 30 : 15), dseq(0, 180, hi ? 10 : 6), white, B.head, { wrap: true, c: [0, HY + 20.6, HCZ] });
      top = Math.max(top, HY + 27.6);
    } else if (hat === 'straw') {
      // 草帽：一圈宽帽檐（边上往下弯一点）、圆顶、一道红带子
      const straw = lin('#e9c46a'), cy = HY + 6.4, n = hi ? 32 : 18;
      K.surf((u, v, o) => { const r = 13.3 + 4.4 * Math.cos(v), y = .75 * Math.sin(v) - .012 * (r - 9) * (r - 9); o[0] = r * Math.sin(u); o[1] = cy + y; o[2] = HCZ + r * Math.cos(u); }, ring(n), hi ? dseq(-180, 180, 5) : dg(-180, -90, 0, 90, 180), straw, B.head, { wrap: true, ring: [0, cy, HCZ, 13.3] });
      const dome = ell(0, cy + .9, HCZ, 9.3, 9.4, 9.3), cc = [0, cy + .9, HCZ];
      const crown = (u, v, o) => { if (v <= Math.PI / 2) return dome(u, v, o); o[0] = 9.3 * Math.sin(u); o[1] = cy + .9 - 9.4 * (v - Math.PI / 2); o[2] = HCZ + 9.3 * Math.cos(u); };
      K.surf(crown, ring(hi ? 28 : 16), hi ? dseq(0, 72, 6) : dg(0, 25, 50, 72), straw, B.head, { wrap: true, c: cc });
      K.surf(hi ? (u, v, o) => { crown(u, v, o); o[0] *= 1.02; o[2] = HCZ + (o[2] - HCZ) * 1.02; } : crown, ring(hi ? 28 : 16), dg(72, 90, 97.5), lin('#c0392b'), B.head, { wrap: true, c: cc });
      top = Math.max(top, cy + 10.3);
    }

    // ---- 身体 ----
    const shoulder = y => Math.sqrt(Math.max(0, 1 - ((y - 18.5) / 5) * ((y - 18.5) / 5)));
    const wide = y => (y <= 18.5 ? 6.1 + .9 * sst(10.6, 18.5, y) : 7 * shoulder(y));
    const wideC = y => (y <= 18.5 ? 7.3 + sst(13, 6.6, y) * 1.1 : 7.3 * shoulder(y));   // 大衣 / 白大褂：长到膝盖，下摆张开一点
    const skirtW = y => 5.6 + 3.8 * Math.pow(clamp((14.6 - y) / 7.8, 0, 1), 1.3);
    const bodyF = (wf, k) => (u, y, o) => { const w = wf(y) * k; o[0] = w * spw(Math.sin(u), .92); o[1] = y; o[2] = w * .77 * spw(Math.cos(u), .92); };
    const BC = [0, 17, 0], cShirt = lin(L.shirt), OB = { c: BC };
    const disc = (f, x0, y0, r, col, n) => K.surf((a, q, o) => f(x0 + q * r * Math.cos(a) / 6.5, y0 + q * r * Math.sin(a), o), dseq(0, 360, n), [0, 1], col, B.chest, { wrap: true, c: BC });
    const bodyK = coat ? 1 : jacket ? 1.05 : 1;   // 最外面那层衣服比身体大多少
    if (coat) {
      const f = bodyF(wideC, 1), ys = hi ? [6.6, 8.5, 10.5, 12.6, 14.8, 16.5, 18, 19.4, 20.5, 21.6, 22.5, 23.1, 23.5] : [6.6, 10.5, 14.8, 18, 20.5, 22.5, 23.5], cCoat = lin(coat), cut = ys.indexOf(14.8);
      K.surf(f, hi ? dseq(19, 341, 22) : dg(19, 45, 70, 100, 130, 155, 180, 205, 230, 260, 290, 315, 341), ys, cCoat, B.chest, OB);
      const fu = hi ? dg(-19, -9.5, 0, 9.5, 19) : dg(-19, 0, 19);
      K.surf(f, fu, ys.slice(0, cut + 1), cCoat, B.chest, OB);
      K.surf(f, fu, ys.slice(cut), cShirt, B.chest, OB);
      K.surf(bodyF(wideC, 1.012), dg(-1.6, 1.6), ys.slice(0, cut + 1), lin(coat, .7), B.chest, OB);   // 前面中间那道缝
      K.surf((u, v, o) => { f(u, 6.6, o); o[0] *= 1 - v; o[2] *= 1 - v; }, ring(hi ? 22 : 12), [0, 1], lin(coat, .75), B.chest, { wrap: true, dir: [0, -1, 0] });
      if (hi) {
        // 翻领（胸口两片）、两颗扣子、两个口袋
        const f2 = bodyF(wideC, 1.028);
        [1, -1].forEach(sx => {
          K.surf((u, v, o) => f2(sx * (19 + 26 * u * v) * D, lerp(14.8, 21.4, v), o), [0, .5, 1], [0, .25, .5, .75, 1], lin(coat, .9), B.chest, OB);
          K.surf(f2, dg(sx * 44, sx * 66), [9.2, 11.2], lin(coat, .87), B.chest, OB);
        });
        disc(bodyF(wideC, 1.03), .09, 12.6, .75, lin(coat, .6), 8); disc(bodyF(wideC, 1.03), .09, 9.6, .75, lin(coat, .6), 8);
      }
    } else if (jacket) {
      // 敞着的外套：前面中间露出一条里面的衣服，外套比里面厚一圈；脖子后面一个帽兜
      const ys = hi ? [10.4, 12, 13.5, 15.2, 17, 18.5, 19.6, 20.6, 21.5, 22.3, 23, 23.5] : [10.4, 13.5, 17, 19.6, 21.5, 23, 23.5], cJ = lin(jacket);
      K.surf(bodyF(wide, 1.05), hi ? dseq(20, 340, 22) : dg(20, 40, 65, 90, 120, 150, 180, 210, 240, 270, 295, 320, 340), ys, cJ, B.chest, OB);
      K.surf(bodyF(wide, 1), dg(-34, -17, 0, 17, 34), hi ? [10.4, 13, 15.5, 18, 19.6, 21, 22.5, 23.5] : [10.4, 15, 19.6, 22.5, 23.5], cShirt, B.chest, OB);
      K.surf(ell(0, 21.7, -5, 5.9, 2.4, 3.1), ring(hi ? 14 : 8), dseq(0, 180, hi ? 6 : 3), cJ, B.chest, { wrap: true });
      if (hi) {
        // 门襟的深色边、下摆一圈、两个斜口袋
        const f2 = bodyF(wide, 1.064);
        [1, -1].forEach(sx => { K.surf(f2, dg(sx * 20, sx * 24.5), ys.slice(0, 9), lin(jacket, .62), B.chest, OB); K.surf((u, v, o) => f2(u, v + (Math.abs(u) - 58 * D) * 2.2, o), dg(sx * 47, sx * 69), [12.9, 13.8], lin(jacket, .7), B.chest, OB); });
        K.surf((u, v, o) => { const w = wide(11.1) * (1.05 + .04 * Math.cos(v)); o[0] = w * spw(Math.sin(u), .92); o[1] = 11.1 + .85 * Math.sin(v); o[2] = w * .77 * spw(Math.cos(u), .92); }, dseq(22, 338, 22), dseq(-90, 90, 3), lin(jacket, .86), B.chest, { c: [0, 11.1, 0] });
      }
    } else {
      const f = bodyF(wide, 1);
      K.surf(f, ring(hi ? 24 : 12), hi ? [10.4, 12, 13.5, 15.2, 17, 18.5, 19.6, 20.6, 21.5, 22.3, 23, 23.5] : [10.4, 13.5, 17, 19.6, 21.5, 23, 23.5], cShirt, B.chest, { wrap: true, c: BC });
      // 领口的小三角
      const fv = bodyF(wide, 1.02);
      K.surf((u, v, o) => fv(u * v, 19.2 + 3.2 * v, o), hi ? dg(-26, -13, 0, 13, 26) : dg(-26, 0, 26), hi ? [0, .25, .5, .75, 1] : [0, .5, 1], rgb(L.shirt2) ? lin(L.shirt2) : lin(L.shirt, 1.15), B.chest, OB);
      // 下摆一道边（精细档）
      if (hi && !apron) K.surf(bodyF(wide, 1.014), ring(24), [12.2, 13], lin(L.shirt, .86), B.chest, { wrap: true, c: BC });
    }
    // 胸前的小徽章
    if (rgb(L.logo)) disc(bodyF(wide, bodyK + .028), Math.asin(-3.6 / 7), 16.6, 1.6, lin(L.logo), hi ? 12 : 6);
    // 腰 / 裙子
    const cBot = lin(L.bottom);
    if (skirt && !coat) {
      const sk = (u, y, o) => { const w = skirtW(y) * (1 + .04 * clamp((14.6 - y) / 7.8, 0, 1) * Math.cos(8 * u)); o[0] = w * Math.sin(u); o[1] = y; o[2] = w * .79 * Math.cos(u); }, n = hi ? 32 : 16;
      K.surf(sk, ring(n), hi ? [14.6, 12.8, 11, 9, 6.8] : [14.6, 11, 6.8], cBot, B.hips, { wrap: true, c: [0, 10, 0] });
      K.surf((u, v, o) => { sk(u, 6.8, o); o[0] *= 1 - v; o[2] *= 1 - v; }, ring(n), [0, 1], lin(L.bottom, .72), B.hips, { wrap: true, dir: [0, -1, 0] });
    } else if (!coat) K.surf(ell(0, 11.2, 0, 6.6, 3, 5.2), ring(hi ? 16 : 10), dseq(0, 180, hi ? 6 : 4), cBot, B.hips, { wrap: true });
    // 围裙：贴着身子前面的一片布，从胸口垂到膝盖（正面看是 2D 那样的一块长方形）。跟着身子、裙子的弧度走，有一点厚度——四边往里折回到身上，
    // 不是悬在身前的一张纸；穿裤子的，胯以下那一截是垂着的，背面也做上。精细档还有挂脖子的带子、腰上一圈带子和背后的蝴蝶结
    if (apron) {
      const cA = lin(apron), cEdge = lin(apron, .84), th = hi ? .36 : .3, free = !skirt && !coat;
      // 这个高度上身子（连裙子 / 大衣 / 胯）前面有多宽
      const env = y => {
        if (coat) return wideC(y);
        const t = wide(Math.max(y, 10.4)) * bodyK * (y < 10.4 ? 1 - .018 * (10.4 - y) : 1), b = skirt ? skirtW(y) * 1.02 : 6.75 * Math.sqrt(Math.max(0, 1 - ((y - 11.2) / 3) * ((y - 11.2) / 3)));
        return .5 * (t + b + Math.sqrt((t - b) * (t - b) + .5));   // 取大的那个，交接的地方圆一点（布不会折出一道死褶）
      };
      // 围裙上的一点：u 左右（-1 到 1，合 ±5.3 个单位宽）、y 高度、off 离身子表面多远
      const pan = (u, y, off, o) => { const w = env(y), x = 5.3 * u, su = Math.pow(Math.min(.985, Math.abs(x) / w), 1 / .92), k = 1 + off / w; o[0] = x * k; o[1] = y; o[2] = .77 * w * Math.pow(1 - su * su, .46) * k; };
      const us = seq(-1, 1, hi ? 8 : 4), ys = hi ? [19.5, 17.9, 16.3, 14.7, 13.2, 11.8, 10.4, 8.7, 7] : [19.5, 15.5, 12.5, 10.4, 8.5, 7], rim = v => th * (1 - v) - .1 * v;
      K.surf((u, y, o) => pan(u, y, th, o), us, ys, cA, B.chest, { dir: [0, 0, 1] });
      [1, -1].forEach(sx => K.surf((v, y, o) => pan(sx, y, rim(v), o), [0, 1], ys, cEdge, B.chest, { dir: [sx, 0, .2] }));
      K.surf((u, v, o) => pan(u, 7, rim(v), o), us, [0, 1], cEdge, B.chest, { dir: [0, -1, .1] });
      K.surf((u, v, o) => pan(u, 19.5, rim(v), o), us, [0, 1], cEdge, B.chest, { dir: [0, 1, .1] });
      if (free) K.surf((u, y, o) => pan(u, y, -.1, o), us, ys.filter(y => y <= 10.4), cEdge, B.chest, { dir: [0, 0, -1] });
      if (hi) {
        const fw = bodyF(wide, bodyK + .035), wz = wide(14.7) * bodyK * .77;
        K.surf(fw, dseq(50, 310, 18), [14.1, 15.3], lin(apron, .9), B.chest, OB);
        bow(K, [0, 14.7, -wz - .5], [1, 0, 0], [0, 0, -1], [0, 1, 0], .62, cA, lin(apron, .85), B.chest, true);
        [1, -1].forEach(sx => K.surf(sweep(bez([sx * 4.2, 19.3, 4.3], [sx * 4.9, 21.6, 4], [sx * 5.4, 23.4, 1.5], [sx * 4.6, 23, -2.5]), () => .55, [1, 0, 0], .7, 1.5), dseq(0, 360, 4), seq(0, 1, 5), lin(apron, .9), B.chest, { wrap: true, keep: true }));
      }
    }
    // 腿和鞋。穿裙子的露腿，袜子是白的；长裤精细档有一道裤脚
    const legC = skirt ? cSkin : cBot, nl = hi ? 12 : 8, barefoot = shoes.toLowerCase() === String(L.skin).toLowerCase();
    [1, -1].forEach(sx => {
      const bone = sx > 0 ? B.legL : B.legR, f = limb([sx * 3.3, 11.6, 0], [sx * 3.3, 2.6, 0], 2.5, 2.2), us = dseq(0, 360, nl), ok = { wrap: true, keep: true };
      if (skirt) { K.surf(f, us, [.12, .25, .628], legC, bone, ok); K.surf(f, us, [.628, .75], lin('#ffffff'), bone, ok); if (hi) K.surf(limb([sx * 3.3, 4.9, 0], [sx * 3.3, 4.4, 0], 2.48, 2.48), us, [.1, .25, .75, .9], lin('#eeeeee'), bone, ok); }
      else { K.surf(f, us, [.12, .25, .75], legC, bone, ok); if (hi) K.surf(limb([sx * 3.3, 4.6, 0], [sx * 3.3, 3.4, 0], 2.62, 2.58), us, [.1, .25, .75, .9], lin(L.bottom, .84), bone, ok); }
      // 鞋（跟着脚踝那根骨头，踩在地上时是平的）：鞋头长、鞋跟短；精细档下面多一层鞋底，鞋头上一小块亮的
      const sole = hi && !barefoot ? .85 : 0, foot = sx > 0 ? B.footL : B.footR;
      const shoe = (k, y0) => (u, v, o) => { const s = Math.pow(Math.sin(v), .62), cu = Math.cos(u); o[0] = sx * 3.3 + 3.05 * k * s * Math.sin(u) * (1 + .1 * cu); o[1] = Math.max(y0, 1.75 + 2 * Math.cos(v)); o[2] = .2 + (cu >= 0 ? 4.6 : 2.6) * k * s * spw(cu, .85); };
      K.surf(shoe(1, sole * .7), ring(hi ? 14 : 8), hi ? dseq(0, 180, 7) : dg(0, 45, 85, 125, 180), lin(shoes), foot, { wrap: true, c: [sx * 3.3, 1.5, .5] });
      if (sole) {
        K.surf((u, v, o) => { shoe(1.045, 0)(u, 90 * D, o); o[1] = lerp(sole, 0, v); }, ring(14), [0, 1], rgb(shoes).reduce((a, b) => a + b) > 600 ? lin(shoes, .78) : mixLin(shoes, '#f4f1ea', .8), foot, { wrap: true, c: [sx * 3.3, .4, .5] });
        K.surf((u, v, o) => { shoe(1.045, 0)(u, 90 * D, o); const k = 1 - v; o[0] = sx * 3.3 + (o[0] - sx * 3.3) * k; o[2] = .2 + (o[2] - .2) * k; o[1] = sole; }, ring(14), [0, .12], lin(shoes, .7), foot, { wrap: true, dir: [0, 1, 0] });
        K.surf(shoe(1.025, 0), dg(-28, 0, 28), dg(38, 50, 62), mixLin(shoes, '#ffffff', .45), foot, { c: [sx * 3.3, 1.5, .5] });
      }
    });
    // 手臂和手（平常稍微往外张开一点）；精细档有袖口、手上有个大拇指
    const cSleeve = lin(sleeve);
    [1, -1].forEach(sx => {
      const bone = sx > 0 ? B.armL : B.armR, S0 = [sx * 7.6, 20.2, 0], W0 = [sx * 9.5, 13, .4], ok = { wrap: true, keep: true };
      K.surf(limb(S0, W0, 2.2, 1.9), dseq(0, 360, nl), hi ? [0, .08, .17, .25, .5, .75] : [0, .125, .25, .75], cSleeve, bone, ok);
      K.surf(ell(sx * 9.75, 11.7, .5, 2.3, 2.3, 2.3), ring(hi ? 10 : 6), dseq(0, 180, hi ? 7 : 4), cSkin, bone, { wrap: true });
      if (hi) {
        const at = t => [lerp(S0[0], W0[0], t), lerp(S0[1], W0[1], t), lerp(S0[2], W0[2], t)];
        K.surf(limb(at(.86), at(1), 2.12, 2.12), dseq(0, 360, nl), [.1, .25, .75, .9], jacket || coat ? lin(sleeve, .84) : rgb(L.shirt2) ? lin(L.shirt2) : lin(L.shirt, .86), bone, ok);
        K.surf(ell(sx * 9.1, 11.9, 2.25, 1.05, 1.3, 1.1), ring(6), dseq(0, 180, 4), cSkin, bone, { wrap: true });
      }
    });
    // 背包：圆角方块，上面一片深一点的盖子，后面一个小口袋；前面两条背带。精细档还有提手、搭扣、两边的小兜
    if (bag) {
      const c0 = [0, 15.9, -8.1], box = k => sell(c0[0], c0[1], c0[2], 6.5 * k, 5.7, 3.1 * k, .55, .6), n = hi ? 20 : 12;
      K.surf(box(1.06), ring(n), hi ? dg(0, 18, 36, 54, 72, 87) : dg(0, 30, 60, 87), lin(bag, .9), B.bag, { wrap: true, c: c0 });
      K.surf(box(1), ring(n), hi ? dg(80, 100, 120, 140, 160, 180) : dg(80, 110, 145, 180), lin(bag), B.bag, { wrap: true, c: c0 });
      K.surf(sell(0, 13.3, -11, 3.7, 2, 1.1, .6, .6), ring(hi ? 12 : 8), dseq(0, 180, hi ? 5 : 3), lin(bag, 1.08), B.bag, { wrap: true });
      if (hi) {
        K.surf(sell(0, 17.2, -11.5, 1.25, 1.1, .55, .6, .6), ring(8), dseq(0, 180, 4), mixLin(bag, '#ffffff', .55), B.bag, { wrap: true });
        K.surf(sweep(bez([-2.4, 21.2, -8.1], [-2.4, 24, -8.1], [2.4, 24, -8.1], [2.4, 21.2, -8.1]), () => .55, [0, 0, 1]), dseq(0, 360, 5), seq(0, 1, 6), lin(bag, .8), B.bag, { wrap: true, keep: true });
        [1, -1].forEach(sx => K.surf(sell(sx * 6.9, 13.7, -8.1, 1, 2.3, 1.9, .7, .7), ring(8), dseq(0, 180, 4), lin(bag, .95), B.bag, { wrap: true }));
      }
      const wf = y => wide(y) * bodyK + .5;
      [1, -1].forEach(sx => K.surf((u, y, o) => { const w = wf(y), x = sx * (5.2 + u); o[0] = x; o[1] = y; o[2] = w * .77 * Math.sqrt(Math.max(.02, 1 - (x / w) * (x / w))); }, hi ? [-1, 0, 1] : [-1, 1], hi ? [13.7, 15, 16.5, 18, 19.2, 20.2, 21, 21.6] : [13.7, 16, 18.5, 20.2, 21.4], lin(bag, .85), B.chest, { dir: [0, 0, 1] }));
      rest.bag = [0, 21, -5.2];
    }

    let maxY = 0;
    for (let i = 1; i < K.p.length; i += 3) if (K.p[i] > maxY) maxY = K.p[i];
    return { geo: K.geo(T, [0, 0, 0], true), face: F.geo(T, rest.head, false), rest, height: Math.max(maxY, top) * U, tris: K.tris + F.tris };
  }

  // ---------- 脸的贴图 ----------
  // 横着是绕头的经度（左右各 90°，按头最宽那一圈的弧长算），竖着是高度：眼睛、腮红是「画在球面上」的，绕到头的两侧，所以正面、斜着、侧面看都在。
  // 画法和 people.js 一样（深色的眼睛、下半截的虹膜、两个高光、上眼线、腮红、嘴），另外加了淡淡的眉毛；底色就是肤色。鼻子是网格上的小鼓包，不画在这里
  function faceCanvas(L, girl, hi, glasses) {
    const W = hi ? 768 : 384, H = hi ? 320 : 160, c = document.createElement('canvas'); c.width = W; c.height = H;
    const g = c.getContext('2d'), FTOP = HR[1] * Math.cos(60 * D);
    g.fillStyle = L.skin; g.fillRect(0, 0, W, H);
    // 之后的坐标：正脸中间、头中心那么高是原点，x 是沿着头的表面往右量的弧长，y 往下，单位和 people.js 一样
    g.setTransform(W / FACE_W, 0, 0, H / FH, W / 2, FTOP * H / FH);
    g.lineJoin = 'round'; g.lineCap = 'round';
    const el = (x, y, rx, ry) => { g.beginPath(); g.ellipse(x, y, rx, ry, 0, 0, TAU); };
    const eyeC = hexOr(L.eye, '#6b4a32'), ink = '#2b2233', X = EYE_LON * D * HR[0], y = -EYE_Y, rx = 3 / rhoOf(EYE_Y), ry = 3.35;
    [-1, 1].forEach(m => {
      const x = m * X;
      // 眉毛：头发的颜色压暗，细细的一道（刘海缝里才看得见）
      g.strokeStyle = css(L.hair, .62); g.globalAlpha = .7; g.lineWidth = girl ? .55 : .7;
      g.beginPath(); g.moveTo(x - m * 2.5, y - 6.1); g.quadraticCurveTo(x + m * .4, y - 7.1, x + m * 3.1, y - 6); g.stroke(); g.globalAlpha = 1;
      g.fillStyle = ink; el(x, y, rx, ry); g.fill();
      const gr = g.createLinearGradient(0, y - 1, 0, y + 3.2); gr.addColorStop(0, css(eyeC, .78)); gr.addColorStop(1, css(eyeC, 1.22));
      g.fillStyle = gr; el(x, y + 1, rx * .8, 2.12); g.fill();
      g.fillStyle = 'rgba(255,255,255,.96)'; el(x - .8, y - 1.3, 1.18, 1.18); g.fill(); el(x + .85, y + 1.6, .5, .5); g.fill();
      // 上眼线：中间粗两头尖，贴着眼睛上沿；女孩外眼角往上翘一点
      g.fillStyle = ink; g.beginPath();
      g.moveTo(x - m * (rx + .6), y - 1.9); g.quadraticCurveTo(x - m * .2, y - 5.15, x + m * (rx + .8), y - 2.45);
      if (girl) { g.lineTo(x + m * (rx + 1.95), y - 3.7); g.lineTo(x + m * (rx + .6), y - 1.7); }
      g.quadraticCurveTo(x, y - 3.6, x - m * (rx + .6), y - 1.9); g.fill();
      // 腮红：在眼睛的外下方，侧面看正好在脸颊上
      const bx = m * 52 * D * HR[0], by = 6.3, br = 2.75 / rhoOf(-by), gb = g.createRadialGradient(bx, by, .2, bx, by, br);
      gb.addColorStop(0, 'rgba(255,112,130,.5)'); gb.addColorStop(.6, 'rgba(255,112,130,.4)'); gb.addColorStop(1, 'rgba(255,112,130,0)');
      g.fillStyle = gb; g.save(); g.translate(bx, by); g.scale(1, .52); g.translate(-bx, -by); el(bx, by, br, br); g.fill(); g.restore();
    });
    const mw = 1.7 / rhoOf(-7.3);
    g.strokeStyle = '#9a4a3c'; g.lineWidth = 1; g.beginPath(); g.moveTo(-mw, 6.5); g.quadraticCurveTo(0, 8.3, mw, 6.5); g.stroke();
    if (glasses) {
      const r = 3.95;
      g.strokeStyle = '#3b3b4a'; g.lineWidth = .95;
      el(-X, y, r, r); g.stroke(); el(X, y, r, r); g.stroke();
      g.beginPath(); g.moveTo(-(X - r), y - .4); g.lineTo(X - r, y - .4); g.moveTo(-(X + r), y - .6); g.lineTo(-FACE_W / 2, y - 1.4); g.moveTo(X + r, y - .6); g.lineTo(FACE_W / 2, y - 1.4); g.stroke();
    }
    return c;
  }

  // ---------- 缓存：网格按造型、脸的贴图按脸、材质按「谁给的工厂」 ----------
  const GEO = new Map(), FACE = new Map(), MATS = new Map(), LIVE = new Set(), KEEP = 48, KEEP_FACE = 20;   // 脸的贴图大（精细档 768×320，连同缩小图约 1.3MB），少留一些
  const stat = { built: 0, ms: 0 };
  let ramp = null, useN = 0, seedN = 0;
  const geoKey = (L, hi) => [hi ? 'H' : 'L', L.skin, L.hair, STYLE[L.style] ? L.style : 'short', L.hat || '', L.hat ? hexOr(L.hatC, '') : '', L.hat === 'cap' ? hexOr(L.hatLogo, '') : '', L.hat === 'headset' ? hexOr(L.micC, '') : '', L.shirt, hexOr(L.shirt2, ''), hexOr(L.jacket, ''), hexOr(L.coat, ''), hexOr(L.apron, ''), L.bottom, L.skirt ? 1 : 0, hexOr(L.shoes, ''), hexOr(L.bag, ''), hexOr(L.logo, ''), hi && L.glasses ? 1 : 0].join('|');
  const isGirl = L => (L.lash != null ? !!L.lash : !!GIRL[L.style]);
  const faceKey = (L, hi) => [hi ? 'H' : 'L', L.skin, L.hair, hexOr(L.eye, ''), isGirl(L) ? 1 : 0, L.glasses && !hi ? 1 : 0].join('|');
  function trim(map, free, keep) {   // 没人用的留一些（换地图回来不用重搭），太多了才放掉最久没用的
    if (map.size <= keep) return;
    [...map.entries()].filter(e => !e[1].refs).sort((a, b) => a[1].used - b[1].used).slice(0, map.size - keep).forEach(([k, e]) => { free(k, e); map.delete(k); });
  }
  const freeGeo = (k, e) => { e.geo.dispose(); e.face.dispose(); };
  const freeFace = (k, e) => { e.tex.dispose(); MATS.forEach(m => { const mt = m.face.get(k); if (mt) { mt.dispose(); m.face.delete(k); } }); };
  // 自带的材质：三档明暗（背光 / 半亮 / 亮面）的卡通材质，和大地图的明暗是一个路子；背光面不压得太暗（不低于本色的 66%），小人才干净
  function defMat(kind, p) {
    const T = window.THREE;
    if (!ramp) {
      const n = 64, d = new Uint8Array(n);
      for (let i = 0; i < n; i++) { const x = (i + .5) / n * 2 - 1; d[i] = Math.round(255 * (.56 * sst(-.03, .05, x) + .44 * sst(.44, .53, x))); }
      ramp = new T.DataTexture(d, n, 1, T.RedFormat); ramp.minFilter = ramp.magFilter = T.LinearFilter; ramp.needsUpdate = true;
    }
    if (kind === 'line') return p.base;
    const m = kind === 'face' || kind === 'model' ? new T.MeshToonMaterial({ gradientMap: ramp, map: p.map }) : new T.MeshToonMaterial({ gradientMap: ramp, vertexColors: true });
    m.onBeforeCompile = sh => { sh.fragmentShader = sh.fragmentShader.replace('#include <opaque_fragment>', (kind === 'model' ? 'outgoingLight = mix(diffuseColor.rgb, clamp(outgoingLight, diffuseColor.rgb * 0.66, diffuseColor.rgb * 1.06), .42);' : 'outgoingLight = clamp(outgoingLight, diffuseColor.rgb * 0.66, diffuseColor.rgb * 1.06);') + '\n#include <opaque_fragment>'); };
    m.customProgramCacheKey = () => kind === 'model' ? 'people3d-m' : 'people3d';   // model = Blender 做的人：褶子、衣服之间的影子都画在贴图里了，灯光只留四成，不再盖一大片灰
    return m;
  }
  function matsOf(fn) { let m = MATS.get(fn); if (!m) MATS.set(fn, (m = { body: null, face: new Map() })); return m; }
  // 描边（2026-12-18）：Blender 做的新人物（tools/blender/PEOPLE.md）带顶点色 COLOR_0，G = 这一处的描边多粗（0 = 不描：眼睛、镜片）。
  // 和怪兽（monster3d.js 的 skinLineCol）一个办法：同一份网格和骨头再画一遍背面，蒙皮之后沿法线往外推；远处按像素保底（LINE_MIN 个 CSS 像素）。
  // 一个人多一个 draw call（身子 + 描边 = 2；省电档 detail = 'low' 不描，还是 1 个）。颜色写在顶点色的 R、B、A 里（跟着衣服、皮肤自己的颜色压深，2026-12-20；老模型没有，用黑棕色）。材质大家共用；调用的人给的材质工厂认得 'line' 的，可以再加自己的东西（战斗里水下那截切掉），
  // 不认得的（返回的不是这一个）照用自带的
  const LINE_W = .0032, LINE_MIN = 1.5, LINE_U = { value: null };
  let lineBase = null, lineSz = null;
  function lineMat() {
    const T = window.THREE; if (lineBase) return lineBase;
    LINE_U.value = new T.Vector3(0, 1, LINE_MIN); lineSz = new T.Vector2();
    const m = new T.MeshBasicMaterial({ color: '#2a1c18', side: T.BackSide });
    m.onBeforeCompile = sh => {
      sh.uniforms.uPLine = LINE_U;
      sh.vertexShader = sh.vertexShader
        .replace('#include <common>', '#include <common>\n#if !defined(USE_COLOR) && !defined(USE_COLOR_ALPHA)\nattribute vec4 color;\n#endif\nattribute float shBack;\nvarying float vPLine;\nvarying vec3 vPInk;\nuniform vec3 uPLine;')
        .replace('#include <skinning_vertex>', '#include <skinning_vertex>\n  vPLine = color.g;\n  vPInk = color.r < .002 && color.b > .998 ? vec3(-1.0) : pow(color.rba, vec3(2.2));\n  { vec4 mvL = modelViewMatrix * vec4(transformed, 1.0); float scL = max(length(modelViewMatrix[0].xyz), 1e-4);\n    float pxL = uPLine.x * mix(1.0, max(-mvL.z, 0.05), uPLine.y) / scL;\n    transformed += normalize(objectNormal) * (color.g * max(' + LINE_W.toFixed(4) + ', uPLine.z * pxL)); }')
        .replace('#include <project_vertex>', '#include <project_vertex>\n  if (shBack > 0.0 && uPLine.y > .5) { float zB = max(-mvPosition.z, .02) + shBack; gl_Position.z = (projectionMatrix[3][2] / zB - projectionMatrix[2][2]) * gl_Position.w; }');   // shBack：粗的那份网格当外壳时（thin）整层往后退一点，见那里
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vPLine;\nvarying vec3 vPInk;').replace('void main() {', 'void main() {\n  if (vPLine < 0.02) discard;').replace('#include <color_fragment>', '#include <color_fragment>\n  if (vPInk.r >= 0.0) diffuseColor.rgb = vPInk;');
    };
    m.customProgramCacheKey = () => 'people-line';
    m.userData.pLine = true;
    return (lineBase = m);
  }
  // 每次画描边之前：这个镜头里一个 CSS 像素在离镜头 1 个单位处有多长（正交镜头不分远近）
  function lineRB(r, s, cam) {
    const P = cam && cam.projectionMatrix && cam.projectionMatrix.elements; if (!P || !P[5] || !LINE_U.value) return;
    const pr = r.getPixelRatio() || 1, h = (r.domElement && r.domElement.clientHeight) || r.getDrawingBufferSize(lineSz).y / pr || 1;
    LINE_U.value.set(2 / (Math.abs(P[5]) * h), P[15] === 0 ? 1 : 0, LINE_MIN);
  }
  function lineOf(fn) {
    const ms = matsOf(fn); if (ms.line) return ms.line;
    const base = lineMat(); let m = null;
    try { m = fn === defMat ? base : fn('line', { base }); } catch (e) { m = null; }
    if (!m || !m.userData || !m.userData.pLine) { if (m && m !== base && m.dispose) m.dispose(); m = base; }
    return (ms.line = m);
  }

  function has(look, state) {
    const T = window.THREE;
    if (!T || !T.Bone || !T.Skeleton || !T.SkinnedMesh || !T.MeshToonMaterial) return false;
    if (!look || typeof look !== 'object') return false;
    if (!rgb(look.skin) || !rgb(look.hair) || !rgb(look.shirt) || !rgb(look.bottom)) return false;
    return STATES[state == null ? '' : state] === 1;
  }

  // 用代码搭的 Q 版小人（模型读不到时用它）
  function createBuilt(look, opts) {
    if (!has(look)) return null;
    opts = opts || {};
    const T = window.THREE, L = look, hi = opts.detail !== 'low';
    // 网格
    const gk = geoKey(L, hi);
    let ge = GEO.get(gk);
    if (!ge) {
      const t0 = performance.now();
      ge = build(T, L, hi); ge.refs = 0;
      stat.built++; stat.ms += performance.now() - t0;
      GEO.set(gk, ge);
    }
    ge.refs++; ge.used = ++useN;
    // 脸的贴图
    const fk = faceKey(L, hi);
    let fe = FACE.get(fk);
    if (!fe) {
      const tex = new T.CanvasTexture(faceCanvas(L, isGirl(L), hi, L.glasses && !hi));
      tex.colorSpace = T.SRGBColorSpace; tex.anisotropy = 4;
      fe = { tex, refs: 0 }; FACE.set(fk, fe);
    }
    fe.refs++; fe.used = ++useN;
    // 材质：身体的大家共用一个，脸的每张贴图一个
    const fn = typeof opts.mat === 'function' ? opts.mat : defMat, ms = matsOf(fn);
    if (!ms.body) ms.body = fn('body', {}) || defMat('body', {});
    let fm = ms.face.get(fk);
    if (!fm) { fm = fn('face', { map: fe.tex }) || defMat('face', { map: fe.tex }); ms.face.set(fk, fm); }

    // 骨头（每个人自己一副）
    const bones = BONES.map(n => { const b = new T.Bone(); b.name = n; return b; }), rest = ge.rest, bn = {};
    BONES.forEach((n, i) => {
      const p = PARENT[i], r = rest[n], q = p < 0 ? [0, 0, 0] : rest[BONES[p]];
      bones[i].position.set((r[0] - q[0]) * U, (r[1] - q[1]) * U, (r[2] - q[2]) * U);
      if (p >= 0) bones[p].add(bones[i]);
      bn[n] = bones[i];
    });
    const body = new T.SkinnedMesh(ge.geo, ms.body);
    body.add(bones[0]);
    body.bind(new T.Skeleton(bones));
    // 蒙皮网格的包围球不会跟着动作变：直接给一个够大的（省得每个人都按顶点算一遍）
    const bs = ge.geo.boundingSphere.clone(); bs.radius *= 1.35; body.boundingSphere = bs;
    const face = new T.Mesh(ge.face, fm);
    bn.head.add(face);
    const root = new T.Group(), pivot = new T.Group();
    root.add(pivot); pivot.add(body);
    const rp = BONES.map((n, i) => bones[i].position.clone());   // 每根骨头原来的位置

    const seed = opts.seed != null ? +opts.seed : (++seedN * .618) % 1;
    const S = { dir: 'down', yaw: 0, yawT: 0, moving: false, speed: 2.4, state: '', phase: null, hopT: 0, t: seed * 20, ph: 0, w: 0, ticked: false, blink: 1.2 + seed * 3, closed: 0, W: { bike: 0, surf: 0, hop: 0, talk: 0, wave: 0 }, tail: [0, 0, 0, 0], bagA: 0, bagV: 0 };
    const G = {}, LA = {}, LB = {};   // 这一帧的步子、左腿、右腿
    bn.lid.scale.setScalar(.001);
    const spring = (i, target, dt, om, ze) => { S.tail[i + 1] += (om * om * (target - S.tail[i]) - 2 * ze * om * S.tail[i + 1]) * dt; S.tail[i] += S.tail[i + 1] * dt; };
    const P = (i, x, y, z) => bones[i].position.set(rp[i].x + x * U, rp[i].y + y * U, rp[i].z + z * U);

    let RD = null;   // 骑在怪兽背上（见 createModel 的 ride）
    const inst = {
      ride(o) { RD = o || null; if (!RD) pivot.position.set(0, 0, 0); return inst; },
      root, pivot, body, face, look: L, bones: bn, height: ge.height, tris: ge.tris, detail: hi ? 'high' : 'low',
      // speed：在地上走多快——世界单位每秒，按 root 的大小是 1 算（root 放大了几倍就除以几；没给过就按 2.4）。迈步的快慢和步子大小都按它来，给对了脚就不滑
      // state: 'hop' 时的 phase：0（起跳）到 1（落地）；不给就自己用 0.3 秒走完
      set(o) {
        if (!o) return inst;
        if (o.dir && DIRYAW[o.dir] != null) { S.dir = o.dir; S.yawT = DIRYAW[o.dir]; if (!S.ticked || o.snap) { S.yaw = S.yawT; pivot.rotation.y = S.yaw; } }
        if (o.yaw != null && isFinite(o.yaw)) { S.yawT = +o.yaw; if (!S.ticked || o.snap) { S.yaw = S.yawT; pivot.rotation.y = S.yaw; } }
        if (o.moving != null) S.moving = !!o.moving;
        if (o.speed != null && isFinite(o.speed)) S.speed = clamp(+o.speed, 0, 14);
        if (o.state != null) S.state = STATES[o.state] ? (o.state === 'idle' || o.state === 'walk' ? '' : o.state) : '';
        if (o.phase !== undefined) S.phase = o.phase == null || !isFinite(o.phase) ? null : clamp(+o.phase, 0, 1);
        return inst;
      },
      tick(dt) {
        dt = clamp(+dt || 0, 0, .1);
        S.ticked = true; S.t += dt;
        const t = S.t, W = S.W;
        // 转身：走最近的那一边，很快但不是一下子
        const dy = wrapPi(S.yawT - S.yaw), turn = dy * (1 - Math.exp(-dt * 16)), yawV = dt > 0 ? turn / dt : 0;
        S.yaw += turn; pivot.rotation.y = S.yaw;
        // 各种姿势占多少（慢慢过渡；跳很短，过渡要快）
        const k = 1 - Math.exp(-dt * 11), kHop = 1 - Math.exp(-dt * 30);
        S.w += ((S.moving ? 1 : 0) - S.w) * k;
        for (const n in W) W[n] += ((S.state === n ? 1 : 0) - W[n]) * (n === 'hop' ? kHop : k);
        const idle = 1 - S.w, br = Math.sin(t * 2.3), ride = Math.max(W.bike, W.surf, W.hop);
        const w = S.w * (1 - ride);                   // 走路的动作：骑车、踏浪、跳的时候不要
        // ---- 走 / 跑：步子按真的速度来，踩在地上的那只脚不滑（见上面的 gait / legAt） ----
        const v = Math.max(.3, S.speed);
        gait(v, G);
        if (S.moving || S.w > .02) S.ph += dt * (S.state === 'bike' ? clamp(.5 + .22 * v, .8, 3.2) : G.f);
        const p = S.ph - Math.floor(S.ph), cs = Math.sin(p * TAU), cc = Math.cos(p * TAU);
        legAt(p, G, LA); legAt(p + .5, G, LB);
        // 胯多高：有脚踩着地就由那条腿定（腿斜着时矮一点）；两脚都离地时画一道小弧线
        let hip;
        if (LA.on) hip = ANK + LG * Math.cos(LA.th) - LA.comp;
        else if (LB.on) hip = ANK + LG * Math.cos(LB.th) - LB.comp;
        else { const q = p < .5 ? p : p - .5, uf = clamp((q - G.d) / Math.max(1e-4, .5 - G.d), 0, 1); hip = ANK + LG * Math.cos(G.A) + G.air * 4 * uf * (1 - uf); }
        // 腿往上收多少：踩着地的正好收到脚贴地；迈步的那只抬起来，而且不能踩进地里
        const upA = Math.max(LA.lift, ANK + LG * Math.cos(LA.th) - hip), upB = Math.max(LB.lift, ANK + LG * Math.cos(LB.th) - hip);
        // ---- 跳台阶：hu 从 0（起跳）到 1（落地）。上去的时候腿收起来、手往上抬，下来的时候腿伸出去够地面，落地蹲一下；头发和背包慢半拍 ----
        if (S.state === 'hop') { if (S.phase == null) S.hopT = Math.min(1, S.hopT + dt / .3); } else S.hopT = 0;
        const hu = S.phase != null ? S.phase : S.hopT, hw = W.hop, vy = Math.cos(Math.PI * hu);
        const tuck = Math.sin(Math.PI * clamp(hu / .62, 0, 1)), reach = sst(.5, .82, hu) * (1 - sst(.93, 1, hu)), squat = 1 - sst(0, .14, hu) + sst(.9, 1, hu);
        const fall = Math.max(0, -vy) * hw, rise = Math.max(0, vy) * hw;
        // 胯和上身：腿不跟着上身歪（不然踩着地的脚会被带着动），前倾、左右拧都只在上身
        P(B.hips, 0, (hip - LEG) * w - .25 * W.surf - 1.4 * squat * hw, 0);
        bn.hips.rotation.set(0, 0, .04 * Math.sin(t * 2.1) * W.surf);
        const lean = Math.min(.2, .03 + .028 * v) * w, tw = Math.min(.22, .1 + .02 * v) * (LA.xn - LB.xn) * .5 * w;
        bn.chest.rotation.set(lean + .2 * W.bike + (.2 * tuck - .1 * reach) * hw, tw, 0);
        bn.chest.scale.set(1 + .008 * br, 1 + .016 * br, 1 + .02 * br);
        // 头：待机时轻轻晃、偶尔歪一下；走路时不跟着上身前倾和拧；说话时点头
        P(B.head, 0, .16 * br, 0);
        bn.head.rotation.set(-lean * .6 - .12 * W.bike + (.05 + .07 * Math.sin(t * 7.5)) * W.talk + (.14 * reach - .12 * tuck) * hw, -tw * .6 + .06 * Math.sin(t * .6 + seed * 9) * idle, .028 * Math.sin(t * .9 + seed * 5) * idle);
        // 手臂：和同一边的腿反着摆，走得越快摆得越大
        const aA = clamp(.3 + .1 * v, .3, .95) * w;
        const az = .1 * w + .025 * br * idle + (.25 + 1.75 * sst(.04, .42, hu) - 1.65 * sst(.8, 1, hu)) * hw + (.55 + .08 * Math.sin(t * 2.6)) * W.surf + (.2 + .06 * Math.sin(t * 7.5)) * W.talk;
        bn.armL.rotation.set(aA * LA.xn - 1.05 * W.bike - (.5 * tuck - .15 * reach) * hw - (.3 + .25 * Math.sin(t * 3.1)) * W.talk, 0, az);
        const wv = W.wave;
        bn.armR.rotation.set((aA * LB.xn - 1.05 * W.bike - (.35 * tuck - .15 * reach) * hw) * (1 - wv), 0, -az * (1 - wv) - (1.85 + .3 * Math.sin(t * 11)) * wv);
        // 腿和脚。th 是腿往前摆的角度；鞋绕脚踝反着转回来，踩在地上时是平的，迈步时先脚尖朝下、落地前翘起来一点
        const pb = W.bike * (S.moving ? 1 : .4), pedal = .32 * cs * pb, hopUp = (4.2 * tuck + 1.4 * squat) * hw;
        const thA = LA.th * w + .5 * W.bike + pedal + (.45 * tuck + .32 * reach) * hw, thB = LB.th * w + .5 * W.bike - pedal + (.2 * tuck - .12 * reach) * hw;
        bn.legL.rotation.set(-thA, 0, .3 * W.surf); bn.legR.rotation.set(-thB, 0, -.3 * W.surf);
        P(B.legL, 0, upA * w + (1 + cc) * .7 * pb + hopUp, 0);
        P(B.legR, 0, upB * w + (1 - cc) * .7 * pb + hopUp, 0);
        if (RD) {   // 骑着：整个人抬到座位上，两条腿往两边叉开、往前搭，手往前扶
          const w = clamp(RD.w, 0, 1), sy = Math.sin(S.yaw), cy = Math.cos(S.yaw), up = RD.seat[1] - (ANK + LG) * U + .06; pivot.position.set((RD.seat[0] * cy + RD.seat[2] * sy) * w, up * w, (-RD.seat[0] * sy + RD.seat[2] * cy) * w);
          bn.legL.rotation.set(lerp(bn.legL.rotation.x, -.75, w), 0, lerp(bn.legL.rotation.z, .75, w)); bn.legR.rotation.set(lerp(bn.legR.rotation.x, -.75, w), 0, lerp(bn.legR.rotation.z, -.75, w));
          bn.armL.rotation.set(lerp(bn.armL.rotation.x, -1.05, w), 0, lerp(bn.armL.rotation.z, .1, w)); bn.armR.rotation.set(lerp(bn.armR.rotation.x, -1.05, w), 0, lerp(bn.armR.rotation.z, -.1, w)); bn.chest.rotation.x += RD.chest * .6 * w;
        }
        const toe = (.5 * tuck + .35 * reach) * hw - .1 * W.bike;
        bn.footL.rotation.set(thA + (LA.on ? 0 : .4 * Math.sin(TAU * LA.u)) * w + toe, 0, -.3 * W.surf);
        bn.footR.rotation.set(thB + (LB.on ? 0 : .4 * Math.sin(TAU * LB.u)) * w + toe, 0, .3 * W.surf);
        // 马尾 / 双马尾 / 背包：慢半拍跟着晃（弹簧）。走得快往后飘；往下落的时候飘起来
        const n = Math.max(1, Math.ceil(dt / .017)), h = dt / n;
        const tx = (.1 + .05 * Math.min(v, 6)) * w + .12 * Math.cos(2 * p * TAU - .9) * w + .035 * Math.sin(t * 1.4 + seed * 7) + .9 * fall - .2 * rise + .4 * W.bike * (S.moving ? 1 : 0);
        const tz = .15 * Math.sin(p * TAU - .7) * w - clamp(yawV * .05, -.5, .5);
        const bt = (.08 * Math.cos(2 * p * TAU - 1.1) + .03) * w + .4 * fall;
        for (let i = 0; i < n; i++) { spring(0, tx, h, 13, .3); spring(2, tz, h, 13, .3); S.bagV += (18 * 18 * (bt - S.bagA) - 2 * .35 * 18 * S.bagV) * h; S.bagA += S.bagV * h; }
        bn.tailA.rotation.set(S.tail[0], 0, S.tail[2]);
        bn.tailB.rotation.set(S.tail[0], 0, S.tail[2]);
        bn.bag.rotation.x = Math.max(-.02, S.bagA);
        // 眨眼
        S.blink -= dt;
        if (S.blink <= 0) { if (S.closed) { S.closed = 0; S.blink = 2.2 + ((Math.sin(t * 12.9898 + seed * 78.233) * 43758.5453) % 1 + 1) % 1 * 3.4; } else { S.closed = 1; S.blink = .12; } bn.lid.scale.setScalar(S.closed ? 1 : .001); }
        return inst;
      },
      dispose() {
        if (!LIVE.has(inst)) return;
        LIVE.delete(inst);
        if (root.parent) root.parent.remove(root);
        bn.head.remove(face);
        body.skeleton.dispose();
        ge.refs--; fe.refs--;
        trim(GEO, freeGeo, KEEP); trim(FACE, freeFace, KEEP_FACE);
      },
    };
    LIVE.add(inst);
    return inst;
  }

  // ==================================================================================================
  // 真正的人物模型（2026-12-17，老板：「人物你可以重新做一下，丑完了」）：assets/people3d/<id>.glb，正常身材（约五个半头高），一张贴图、15 根骨头。
  // 待机、走、跑用烘焙的动作和脚底反算，骑车、踏浪、跳、说话、挥手按状态混合。谁用哪个模型看造型的 id（people.js 的 modelOf：没写 id 的挑最像的）。
  // 模型是下载的：create() 马上给一个空的小人，到了再装进去（inst.onready）；读不到（没网、file:// 打开）就用上面那套代码搭的。
  // 走和跑：先定脚在哪、再反过来算腿怎么弯。脚着地那一段跟着地面往后走，走多快退多快，所以不打滑；离地那一段走一条曲线：
  //   跑是「蹬离 → 脚跟收到屁股后面 → 膝盖带着往前提 → 小腿放下去」，走是贴着地往前送。腿短的人步子小、步子密（按 √腿长 换算，和真人一样）。
  // ==================================================================================================
  const { createModel, preload, cycle, bike, BIKE, modelOK, index, create, freeSrc, SRC } = (() => {
  const MODEL_KEEP = 14, HD_KEEP = 3, SHELL_W = 1.35, SHELL_B = .035, SRC = new Map(), LEGM = .75;   // LEGM：动作是按「胯到脚踝 0.75 米」的人写的，别的身高按比例换算
  const modelOK = () => { const T = window.THREE; return !!(T && T.GLTFLoader && T.cloneSkinned && T.MeshoptDecoder && window.EchoPeople && EchoPeople.modelOf && location.protocol !== 'file:'); };
  const url = u => (window.ECHO_BASE || '') + 'assets/people3d/' + u;
  let IDX = null, idxP = null, gltf = null, useM = 0;
  const index = () => idxP || (idxP = fetch(url('index.json'), { cache: 'no-cache' }).then(r => (r.ok ? r.json() : null)).catch(() => null).then(j => { IDX = j && j.people ? j : null; if (!IDX) idxP = null; return IDX; }));
  const freeSrc = (id, e) => { if (e.geo) e.geo.dispose(); if (e.shell) e.shell.dispose(); if (e.map) { const im = e.map.source && e.map.source.data; e.map.dispose(); if (im && im.close) { try { im.close(); } catch (x) { /* 忽略 */ } } } MATS.forEach(m => { const mt = m.model && m.model.get(id); if (mt) { mt.dispose(); m.model.delete(id); } }); SRC.delete(id); };
  function trimSrc() { const idle = [...SRC].filter(([, e]) => e.scene && !e.refs); idle.sort((a, b) => a[1].used - b[1].used); const big = idle.filter(([id]) => hasLo(id)); big.slice(0, Math.max(0, big.length - HD_KEEP)).concat(idle.slice(0, Math.max(0, idle.length - MODEL_KEEP))).forEach(([id, e]) => { if (SRC.get(id) === e) freeSrc(id, e); }); }
  const loadGlb = u => new Promise(res => { const T = window.THREE; if (!gltf) { gltf = new T.GLTFLoader(); gltf.setMeshoptDecoder(T.MeshoptDecoder); } gltf.load(url(u), res, undefined, () => res(null)); });
  const skinned = g => { let m = null; if (g) g.scene.traverse(o => { if (o.isSkinnedMesh) m = o; }); return m; };
  // 一个人有两份：<id>.glb 是细的（主角、对战里的训练师、正在跟前说话的人），lo/<id>.glb 是减过面、贴图小一半的（地图上远一点的人）。索引里 lo 写了谁有、fits 里 2 = 这套衣服也有
  // 钥匙后面带 ~ 的是粗的那份；没有粗的就都用细的
  const hasLo = id => { if (!IDX || !IDX.lo || id.endsWith('~')) return false; const [who, fit] = id.split('+'); return !!IDX.lo[who] && (!fit || (IDX.fits && IDX.fits[fit] > 1)); };
  // 这个造型用哪个模型；穿着换的衣服就是「人+衣服」（look.fit，wardrobe.js）；lo：要粗的
  const keyOf = (look, lo) => { const id = EchoPeople.modelOf(look), k = look && look.fit && IDX && IDX.fits && IDX.fits[look.fit] ? id + '+' + look.fit : id; return lo && hasLo(k) ? k + '~' : k; };
  // 一个模型：下载一次大家共用；失败给 null（下次再要时重新试）
  function source(id) {
    let e = SRC.get(id); if (e) return e.p;
    e = { refs: 0, used: ++useM, scene: null }; SRC.set(id, e); const T = window.THREE, lo = id.endsWith('~') ? 'lo/' : '', [who, fit] = id.replace('~', '').split('+');
    e.p = index().then(x => (!x || !x.people[who] ? null : fit ? Promise.all([loadGlb(lo + who + '.glb'), loadGlb(lo + 'fit/' + fit + '.glb')]).then(([a, b]) => (skinned(a) && skinned(b) ? dress(T, a, b) : null)) : loadGlb(lo + who + '.glb'))).then(g => {
      if (SRC.get(id) !== e) return null;   // 等的时候 release() 了
      const mesh = skinned(g);
      if (!mesh) { SRC.delete(id); return null; }
      e.scene = g.scene; e.geo = mesh.geometry; e.map = mesh.material.map; e.h = IDX.people[who].h; e.tris = e.geo.index.count / 3;
      if (e.map) e.map.anisotropy = 4; mesh.material.dispose();
      // 骨头原来在哪（身高 = 1、脚底 = 0、面朝 +z），动作里要用的长度和角度一次算好
      g.scene.updateMatrixWorld(true); const R = {}; mesh.skeleton.bones.forEach(b => { R[b.name] = new T.Vector3().setFromMatrixPosition(b.matrixWorld); }); e.rig = rigOf(T, R, g.scene.userData && g.scene.userData.gait);
      e.geo.computeBoundingSphere(); e.sphere = e.geo.boundingSphere.clone(); e.sphere.center.set(0, .5, 0); e.sphere.radius = .95;   // 动起来也在这个球里
      stat.built++; return e;
    }).catch(x => { SRC.delete(id); if (window.EchoErr) EchoErr.log('gl', '人物模型 ' + id + '：' + (x && x.message), 'people3d'); else console.warn(x); return null; });
    return e.p;
  }
  // 换衣服：甲的头 + 衣服那个模型的身子，拼成一个普通的模型（一块网格、一张贴图、身子的骨架），后面的动作、材质都不用改。
  // 两个模型都是「脚底 0、头顶 1」：身子整个放缩到脖子和甲一样高，所以换什么衣服人都一样高、头都一样大。头上的三角形 = 主要跟着「头」这根骨头走的；衣服的模型本来就没有头（tools/blender/people/fits.py）
  function dress(T, ga, gb) {
    const A = skinned(ga), B = skinned(gb), v = new T.Vector3(), bonesAt = m => { const o = {}; m.skeleton.bones.forEach(b => { o[b.name] = new T.Vector3().setFromMatrixPosition(b.matrixWorld); }); return o; };
    ga.scene.updateMatrixWorld(true); gb.scene.updateMatrixWorld(true); const ra = bonesAt(A), rb = bonesAt(B), k = ra.head.y / rb.head.y, hd = B.skeleton.bones.findIndex(b => b.name === 'head');
    gb.scene.traverse(o => { if (o.isBone) o.position.multiplyScalar(k); }); const dx = rb.head.x * k - ra.head.x, dz = rb.head.z * k - ra.head.z, map = A.skeleton.bones.map(b => B.skeleton.bones.findIndex(c => c.name === b.name));
    const ia = A.material.map.image, ib = B.material.map.image, W = ia.width + ib.width, H = Math.max(ia.height, ib.height), cv = document.createElement('canvas'); cv.width = W; cv.height = H; { const g = cv.getContext('2d'); g.drawImage(ia, 0, 0); g.drawImage(ib, ia.width, 0); }
    const P = [], N = [], U = [], J = [], Q = [], I = [], C = [], line = A.geometry.attributes.color || B.geometry.attributes.color;   // C：描边多粗（顶点色），老模型没有就给中等
    const add = (m, pick, ux, sx, sy, put) => {
      const g = m.geometry, p = g.attributes.position, n = g.attributes.normal, t = g.attributes.uv, j = g.attributes.skinIndex, w = g.attributes.skinWeight, x = g.index, lc = g.attributes.color, to = new Int32Array(p.count).fill(-1); m.skeleton.update();
      const idx = i => {
        if (to[i] >= 0) return to[i]; to[i] = P.length / 3; m.getVertexPosition(i, v); const js = [j.getX(i), j.getY(i), j.getZ(i), j.getW(i)], ws = [w.getX(i), w.getY(i), w.getZ(i), w.getW(i)]; put(v, js, ws);
        P.push(v.x, v.y, v.z); lc ? C.push(lc.getX(i), lc.getY(i), lc.getZ(i), lc.itemSize > 3 ? lc.getW(i) : 1) : C.push(0, .5, 1, 1); N.push(n.getX(i), n.getY(i), n.getZ(i)); U.push(ux + t.getX(i) * sx, t.getY(i) * sy); J.push(...js); const s = ws[0] + ws[1] + ws[2] + ws[3] || 1; Q.push(ws[0] / s, ws[1] / s, ws[2] / s, ws[3] / s); return to[i];
      };
      for (let f = 0; f < x.count; f += 3) { const a = x.getX(f), b = x.getX(f + 1), c = x.getX(f + 2); if (pick(a, b, c, j, w)) I.push(idx(a), idx(b), idx(c)); }
    };
    const ha = A.skeleton.bones.findIndex(b => b.name === 'head'), hw = (i, j, w) => { let s = 0, t = 0; for (const c of ['getX', 'getY', 'getZ', 'getW']) { const q = w[c](i); t += q; if (j[c](i) === ha) s += q; } return t ? s / t : 0; };
    add(A, (a, b, c, j, w) => hw(a, j, w) + hw(b, j, w) + hw(c, j, w) > .9, 0, ia.width / W, ia.height / H, (q, js, ws) => {
      const t = clamp((q.y - ra.head.y) / .034 + 1, 0, 1); for (let i = 0; i < 4; i++) { js[i] = map[js[i]]; ws[i] *= 1 - t; } let e = js.indexOf(hd); if (e < 0) { e = ws.indexOf(Math.min(...ws)); js[e] = hd; ws[e] = 0; } ws[e] += t; q.x += dx; q.z += dz;   // 脖子往上整个跟着头，脖子根那一小截慢慢过渡
    });
    add(B, () => true, ia.width / W, ib.width / W, ib.height / H, q => q.multiplyScalar(k));
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); if (line) g.setAttribute('color', new T.Float32BufferAttribute(C, 4)); g.setAttribute('normal', new T.Float32BufferAttribute(N, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(U, 2)); g.setAttribute('skinIndex', new T.BufferAttribute(new Uint16Array(J), 4)); g.setAttribute('skinWeight', new T.Float32BufferAttribute(Q, 4)); g.setIndex(I);
    const tex = new T.CanvasTexture(cv), old = B.material.map; tex.flipY = old.flipY; tex.colorSpace = old.colorSpace; tex.wrapS = tex.wrapT = T.ClampToEdgeWrapping; tex.generateMipmaps = true; tex.minFilter = T.LinearMipmapLinearFilter;
    B.geometry.dispose(); B.geometry = g; gb.scene.updateMatrixWorld(true); B.bindMode = 'attached'; B.bind(new T.Skeleton(B.skeleton.bones), new T.Matrix4());   // 骨架放缩过了：没给反矩阵，three 按现在的位置重新算
    [A.material.map, old].forEach(m => { const im = m.image; m.dispose(); if (im && im.close) { try { im.close(); } catch (e) { /* 忽略 */ } } }); A.geometry.dispose(); A.material.dispose(); B.material.map = tex; return gb;
  }
  // gf：步子系数（Blender 导出时写在 scene 的 extras 里，长裙、长大褂、老人 < 1）：把腿当成长一点来走 → 步子小一点、步频高一点，脚照样踩实不滑
  function rigOf(T, R, gf) {
    const dn = new T.Vector3(0, -1, 0), to = (a, b) => new T.Quaternion().setFromUnitVectors(R[b].clone().sub(R[a]).normalize(), dn), G = { R, hipY: R.thighL.y, legs: [], arms: [] };
    ['L', 'R'].forEach((s, i) => {
      const L1 = R['shin' + s].distanceTo(R['thigh' + s]), L2 = R['foot' + s].distanceTo(R['shin' + s]);
      G.legs.push({ u: 'thigh' + s, f: 'shin' + s, t: 'foot' + s, L1, L2, Du: to('thigh' + s, 'shin' + s), Df: to('shin' + s, 'foot' + s), off: R['thigh' + s].clone().sub(R.hips), s: i ? -1 : 1 });
      G.arms.push({ u: 'uarm' + s, f: 'farm' + s, La: R['uarm' + s].distanceTo(R['farm' + s]), Lb: R['farm' + s].distanceTo(R['hand' + s]), Du: to('uarm' + s, 'farm' + s), Df: to('farm' + s, 'hand' + s), s: i ? -1 : 1 });
    });
    G.legs.concat(G.arms).forEach(q => { q.Ui = q.Du.clone().invert(); q.Fi = q.Df.clone().invert(); });
    G.leg = (G.legs[0].L1 + G.legs[0].L2 + G.legs[1].L1 + G.legs[1].L2) / 2; G.gait = gf > .5 && gf < 1 ? gf : 1; G.k = G.leg / LEGM * G.gait; G.FH = R.footL.y / G.k;   // k：动作里的一米 = 模型里多长；FH：脚踝离地多高（动作里的米）
    return G;
  }

  // Quaternius · Universal Animation Library [Standard] · CC0 1.0
  // tools/people/bake-motion.js 生成。待机、走、慢跑、快跑各 32 帧 + 尾帧，32 列有符号小端定点数。
  const GAIT64 = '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';
  const motion = (() => {
    const bin = atob(GAIT64), a = new Float32Array(bin.length / 2);
    for (let i = 0; i < a.length; i++) a[i] = ((bin.charCodeAt(i * 2) | bin.charCodeAt(i * 2 + 1) << 8) << 16 >> 16) * .0001;
    return a;
  })();
  const clipSize = 33 * 32;
  // 同一只脚落地为第 0 帧。第 23–28 列的脚轨迹另按腾空进度采样。
  function sample(out, first, end, clip, blend, p) {
    const u = p * 32, frame = u | 0, a = clip * clipSize + frame * 32, f = u - frame;
    if (blend === 0) {
      for (let i = first; i < end; i++) out[i] = lerp(motion[a + i], motion[a + i + 32], f);
    } else {
      const b = a + clipSize;
      for (let i = first; i < end; i++) out[i] = lerp(lerp(motion[a + i], motion[a + i + 32], f), lerp(motion[b + i], motion[b + i + 32], f), blend);
    }
  }
  // 每秒几个循环。按世界速度选动作，腿长只影响步频和步长，轻推摇杆小个子也走。
  const cad = (speed, sq) => (.59 + Math.min(1.9, speed) * .28 + Math.min(1.4, Math.max(0, speed - 1.9)) * .108 + Math.max(0, speed - 3.3) * .077) / sq;
  // 一个姿势 = 一串数：胯（x, 高低, 俯仰, 左右拧, 歪）、胸（3）、头（3）、左上臂（3）、左小臂（3）、右上臂、右小臂、左脚踝（前后, 高低, 俯仰）、右脚踝、最后三列先放手腕与跟随量，解腿时前两列改放两腿往外张多少
  const N_POSE = 32, HX = 0, HY = 1, HR = 2, CH = 5, HD = 8, UL = 11, FLa = 14, UR = 17, FRa = 20, AL = 23, AR = 26, SP = 29;
  const mix = (a, b, w) => { for (let i = 0; i < N_POSE; i++) a[i] += (b[i] - a[i]) * w; };
  const put = (a, i, x, y, z) => { a[i] = x; a[i + 1] = y; a[i + 2] = z; };
  // 自行车的尺寸（世界单位，动作和画出来的车用同一份）：座子高、脚蹬中心高、脚蹬半径、车把高和往前多远
  const BIKE = { seat: .56, back: -.10, crank: .27, r: .085, barY: .80, barZ: .30, wheel: .215, base: .74 };

  function createModel(look, opts) {
    const T = window.THREE, who = EchoPeople.modelOf(look), fn = typeof opts.mat === 'function' ? opts.mat : defMat, root = new T.Group(), pivot = new T.Group(), holder = new T.Group(), bn = {};
    root.add(pivot); pivot.add(holder);
    const seed = opts.seed != null ? +opts.seed : (++seedN * .618) % 1;
    const S = { yaw: 0, yawT: 0, fine: false, moving: false, speed: 2.4, state: '', phase: null, hopT: 0, t: seed * 20, p: seed, run: 0, mv: 0, v: 0, acc: 0, lean: 0, ticked: false, W: { bike: 0, surf: 0, hop: 0, talk: 0, wave: 0 }, look: 0, lookT: 0, lookN: 2 + seed * 4 };
    const step = () => ({ on: false, q: 0, x: 0, z: 0, end: 0, height: 0, pitch: 0, side: 0, delay: 0, duty: 0 });
    let stopped = 1;
    const P0 = new Float64Array(N_POSE), P1 = new Float64Array(N_POSE), a0 = step(), a1 = step(), q1 = new T.Quaternion(), q2 = new T.Quaternion(), q3 = new T.Quaternion(), e1 = new T.Euler(), v1 = new T.Vector3(), v2 = new T.Vector3(), v3 = new T.Vector3(), DOWN = new T.Vector3(0, -1, 0);
    const [sA, sB, sC, sD, sX, sY, sZ] = [0, 0, 0, 0, 0, 0, 0].map(() => new T.Vector3()), [sKa, sKb, sKc, sQh, sQhi, sQci] = [0, 0, 0, 0, 0, 0].map(() => new T.Quaternion()), sM = new T.Matrix4(), sE = new T.Euler();
    let RD = null;   // 骑在怪兽背上：这一帧坐哪、手脚放哪（ride3d.js 给的，见 sitOn）
    let src = null, built = null, dead = false, shF = null, lo = opts.lod === 'lo' || opts.detail === 'low', G = null, H = (IDX && IDX.people[who] && IDX.people[who].h) || 1.3, id = who;
    const E3 = (q, x, y, z) => q.setFromEuler(e1.set(x, y, z));

    const inst = {
      root, pivot, body: null, face: null, look, id, bones: bn, height: H, tris: 0, detail: opts.detail === 'low' ? 'low' : 'high', onready: null, model: true, ready: null,
      get crank() { return S.p * TAU; },   // 脚蹬转到哪了（骑车时两只脚按它踩）
      // yaw：朝哪边（弧度，0 = +z、+π/2 = +x），给了就不看 dir；自由跑的时候调用的人自己会慢慢转，这里只跟紧
      set(o) {
        if (!o) return inst; if (built) { built.set(o.yaw != null ? Object.assign({}, o, { dir: undefined }) : o); if (o.yaw == null) { pivot.rotation.y = 0; return inst; } }
        S.dx = o.dx; S.dz = o.dz;   // 地图可传两帧实际位移（和 speed 一样，已除 root 的放大倍数）
        const y = o.yaw != null && isFinite(o.yaw) ? +o.yaw : o.dir && DIRYAW[o.dir] != null ? DIRYAW[o.dir] : null;
        if (y != null) { S.yawT = y; S.fine = o.yaw != null; if (!S.ticked || o.snap) { S.yaw = y; pivot.rotation.y = y; } }
        if (o.moving != null) S.moving = !!o.moving;
        if (o.speed != null && isFinite(o.speed)) S.speed = clamp(+o.speed, 0, 14);
        if (o.state != null) S.state = STATES[o.state] ? (o.state === 'idle' || o.state === 'walk' ? '' : o.state) : '';
        if (o.phase !== undefined) S.phase = o.phase == null || !isFinite(o.phase) ? null : clamp(+o.phase, 0, 1);
        return inst;
      },
      tick(dt) {
        dt = clamp(+dt || 0, 0, .1); const first = !S.ticked; S.ticked = true; S.t += dt;
        const d = wrapPi(S.yawT - S.yaw), turn = first ? d : d * (1 - Math.exp(-dt * (S.fine ? 30 : 14))), om = dt > 0 && !first ? turn / dt : 0; S.yaw += turn; pivot.rotation.y = S.yaw;
        if (built) { built.tick(dt); return inst; }
        if (src) pose(dt, om, turn); return inst;
      },
      // 走到跟前换成细的、走远了换回粗的（省电档一直用粗的）。先下载，到了再换，中间还是原来那份；姿势接着走，不会跳
      near(on) {
        const want = !on || opts.detail === 'low'; if (want === lo) return inst; lo = want;
        (inst.ready || index()).then(() => { const k = keyOf(look, lo); return dead || built || !src || k === id ? null : source(k).then(e => { if (!e || dead || built || lo !== want || e === src) return; detach(); id = inst.id = k; attach(e); if (inst.onready) inst.onready(inst); trimSrc(); }); }); return inst;
      },
      get lod() { return src ? (id.endsWith('~') ? 'lo' : 'hd') : ''; },
      // 骑着怪兽（ride3d.js）：o = { w 坐着这个姿势占几成, seat [x, y, z] 屁股挨着的那一点（跟着人转、原点在脚下，世界单位）, pitch, chest, head, roll, look 胯、胸、头各弯多少,
      //   feet / knee / hands / elbow 左右各一个 [x, y, z]（手脚离座位多远、膝盖和胳膊肘朝哪拐）, toe 脚尖朝下多少, toeOut 脚尖朝外多少 }；null = 不骑了。同一个 o 一直用，不用每帧给
      ride(o) { RD = o || null; if (built && built.ride) built.ride(o); return inst; },
      dispose() {
        if (dead) return; dead = true; LIVE.delete(inst); if (root.parent) root.parent.remove(root);
        if (built) built.dispose(); detach(); trimSrc();
      },
    };

    // 这一帧的身体和脚。姿势跟着加速、刹车缓一下，踩实的脚直接跟实际位移。
    function pose(dt, om, turn = 0) {
      const t = S.t, kW = G.k * H, sq = Math.sqrt(kW), W = S.W, follow = 1 - Math.exp(-dt * 11);
      W.hop += ((S.state === 'hop' ? 1 : 0) - W.hop) * (1 - Math.exp(-dt * 30));
      W.bike += ((S.state === 'bike' ? 1 : 0) - W.bike) * follow;
      W.surf += ((S.state === 'surf' ? 1 : 0) - W.surf) * follow;
      W.wave += ((S.state === 'wave' ? 1 : 0) - W.wave) * follow;
      W.talk += ((S.state === 'talk' ? 1 : 0) - W.talk) * follow;
      const ride = Math.max(W.bike, W.surf), special = Math.max(ride, W.hop, RD ? RD.w : 0);
      const speed = S.moving ? S.speed : 0, freq = cad(speed, sq), ground = 1 - special;
      // 从重心脚蹬出去，避免起步恰好从半空中抽到一帧。
      if (speed && S.mv < .015 && special < .01 && !S.state) S.p = S.p < .5 ? .14 : .64;
      // 收步可以随时被打断。再迈步时从上一帧的脚位限速，别跳回松杆那一刻。
      if (speed && !S.v && special < .01 && !S.state && P0[AL + 1] > 0) {
        a0.end = P0[AL]; a0.height = P0[AL + 1] - G.FH; a0.pitch = P0[AL + 2];
        a1.end = P0[AR]; a1.height = P0[AR + 1] - G.FH; a1.pitch = P0[AR + 2];
      }
      if (S.v && !speed && special < .01) {
        stopped = 0;
        a0.delay = a0.height > a1.height ? 0 : .085; a1.delay = .085 - a0.delay;
      }
      stopped += dt;
      S.acc += ((speed - S.v) / Math.max(dt, .001) - S.acc) * (1 - Math.exp(-dt * 9));
      S.v = speed;
      S.run += (speed - S.run) * (1 - Math.exp(-dt * 18));
      S.mv += (clamp(speed / .36, 0, 1) - S.mv) * (1 - Math.exp(-dt * (speed ? 22 : 9)));
      S.lean += (clamp(om * .042 * Math.min(1, S.run / 3), -.30, .30) - S.lean) * follow;
      const m = S.mv * (1 - ride), bikeF = S.state === 'bike' ? clamp(.45 + S.speed * .13, .6, 1.9) : 0;
      S.p = (S.p + (bikeF && S.moving ? bikeF : S.mv > .02 ? freq : 0) * dt) % 1;
      const A = P0, B = P1, p = S.p, FH = G.FH, idle = (1 - S.mv) * (1 - ride);
      const jog = sst(1.9, 3.25, S.run), sprint = sst(3.25, 5.2, S.run), clip = sprint === 1 ? 3 : jog === 1 ? 2 : 1;
      const fade = clip === 1 ? jog : clip === 2 ? sprint : 0;
      const move = sst(0, 1, m), breath = (t / 2.5) % 1;
      if (move > .0001) {
        sample(A, 0, 32, clip, fade, p);
        if (move < .9999) { sample(B, 0, 32, 0, 0, breath); mix(A, B, 1 - move); }
      } else sample(A, 0, 32, 0, 0, breath);
      S.lookN -= dt;
      if (S.lookN <= 0) {
        const r = Math.abs(Math.sin(t * 12.9898 + seed * 78.233) * 43758.5453) % 1;
        S.lookT = S.lookT ? 0 : (r - .5) * .9; S.lookN = S.lookT ? 1 + r * 1.6 : 2.5 + r * 4;
      }
      S.look += (S.lookT * idle - S.look) * (1 - Math.exp(-dt * 4));
      const push = clamp(S.acc / 26, -1, 1) * ground, bend = S.lean * ground;
      A[HX] += bend * .35;
      A[HY] -= .067 * Math.abs(push) + .08 * Math.abs(bend);
      A[HR] += .05 * push; A[CH] += .13 * push; A[HD] -= .14 * push;
      A[HR + 2] -= bend * .55; A[CH + 2] -= bend * .45; A[HD + 2] += bend * .68;
      A[HD + 1] += S.look + .44 * bend;
      const hands = jog * move * (1 - Math.max(special, W.talk, W.wave));
      const wristL = A[29], wristR = A[30], lag = A[31] * ground;

      // 从着地到离地恰好退过 stride × duty。换速度时锁住脚掌，转弯时先把上帧落点变回本帧局部坐标。
      const stride = speed > 0 && speed < S.run ? S.run / (kW * cad(S.run, sq)) : speed / (kW * freq), duty = Math.min(lerp(.56, .28, jog), (1.17 - .22 * jog) / Math.max(.1, stride));
      const span = stride * duty, front = (.324 - .008 * jog) * span;
      const ct = Math.cos(turn), st = Math.sin(turn), onMap = S.dx != null && S.dz != null && !S.state;
      const cy = onMap ? Math.cos(S.yaw) : 1, sy = onMap ? Math.sin(S.yaw) : 0;
      const dx = onMap ? (cy * S.dx - sy * S.dz) / kW : 0, dz = onMap ? (sy * S.dx + cy * S.dz) / kW : dt * speed / kW;
      const roll = (.77 + .18 * jog) * Math.min(1, span / .72), toeY = .144 * roll, toeZ = (.35 - .15 * jog) * roll;
      for (let i = 0; i < 2; i++) {
        const l = G.legs[i], a = i ? a1 : a0, j = i ? AR : AL, q = (p + i * .5) % 1;
        if (!speed || ride > .9999) {
          // 收步先落高的那只脚，再把支撑脚提一点点跟上。脚已并好就保持地面坐标。
          a.on = false; a.duty = 0;
          if (stopped < .26 && !S.state) {
            const h = sst(a.delay, a.delay + .155, stopped), arc = h * (1 - h);
            put(A, j, lerp(a.end, l.s * .065, h), FH + a.height * (1 - h) + arc * .15, a.pitch * (1 - h));
            A[SP + i] = lerp(a.side, .048, h);
          } else { put(A, j, l.s * .065, FH, 0); A[SP + i] = .048; }
          continue;
        }
        // 刹车中速度下降，支撑期不能反而越拖越长。
        const contact = q >= a.q && a.duty > 0 ? Math.min(a.duty, duty) : duty;
        // 插值偶尔会恰好落在整圈前一瞬。已经落平的脚要跨过第 0 帧继续锁，转弯时才不会横移。
        const landing = q > .995, stance = q < contact, phase = landing ? q - 1 : q;
        const base = l.off.x / G.k, x = base + l.s * lerp(.048, -.027, m), z = front - phase * stride;
        const locked = a.on && (stance || landing) && special < .01 && phase >= a.q;
        if (locked) {
          const ax = ct * a.x - st * a.z - dx, az = st * a.x + ct * a.z - dz;
          a.x = clamp(ax, x - .15, x + .15); a.z = clamp(az, -.82, .46);
        } else { a.x = x; a.z = z; }
        a.q = phase; a.duty = contact; a.on = (stance || landing) && special < .01;
        if (stance) {
          const heel = sst(.46 + .07 * jog, 1, q / contact);
          put(A, j, a.z + (.26 + .74 * heel) * heel * toeZ, FH + heel * toeY, heel * roll);
        } else {
          const u = (q - contact) / (1 - contact), h = u * u * (3 - 2 * u);
          sample(A, j, j + 3, clip, fade, u);
          // 脚要落下时把跟收回来。预留够不着地时的余量，不让悬空的脚把胯往下拽。
          const land = sst(.79, .965, u), ahead = Math.min(.088, (1 - q) * stride);
          // 长裙、大褂和小步幅的老人少提膝，蹬地、触地两端仍然接同一条曲线。
          const lift = A[j + 1] * G.gait * (.55 + .45 * jog) + (1 - h) * toeY + land * Math.min(.086, 2.15 * (1 - u));
          const reach = A[j] * .88 * G.gait + (toeZ - span) * (1 - h) + front;
          const angle = A[j + 2] * G.gait * (.34 + .57 * jog) + (1 - h) * roll - (.27 - .21 * jog) * land;
          put(A, j, landing ? a.z : lerp(reach, front + ahead, land), FH + Math.max(lift, .22 * u * (1 - u)), angle * sst(1, .925, u));
        }
        A[j] = lerp(l.s * .065, A[j], move); A[j + 1] = lerp(FH, A[j + 1], move); A[j + 2] *= move;
        A[SP + i] = (a.x - base) * l.s;
        // 混步、急变向时悬空脚仍要走过中间位置。
        if (S.mv < .98 || Math.abs(speed - S.run) > .22 || Math.abs(bend) > .03) {
          const limit = 7.9 * dt / sq;
          A[j] = clamp(A[j], a.end - limit, a.end + limit);
          A[j + 1] = FH + clamp(A[j + 1] - FH, a.height - limit * .6, a.height + limit * .6);
          A[j + 2] = clamp(A[j + 2], a.pitch - dt * 18, a.pitch + dt * 18);
        }
        a.end = A[j]; a.height = A[j + 1] - FH; a.pitch = A[j + 2]; a.side = A[SP + i];
      }
      // ---- 别的姿势：从上面这个姿势混过去 ----
      if (W.talk > .01) {
        B.set(A);
        const g = Math.sin(t * 2.6 + seed * 5), h = Math.sin(t * 1.15 + seed * 3), on = .5 + .5 * h; B[HD] += .05 + .05 * Math.sin(t * 5.2); B[HD + 1] += .05 * h; B[CH] += .02; B[CH + 1] += .05 * h;
        put(B, UR, -.30 - .28 * on - .06 * g, -.1, -.20 - .05 * g); put(B, FRa, -.75 - .55 * on + .16 * g, 0, .14); put(B, UL, -.10, 0, .18); put(B, FLa, -.42 - .12 * g, 0, -.10);
        mix(A, B, W.talk * (1 - S.mv));
      }
      if (W.hop > .01) {
        if (S.state === 'hop') { if (S.phase == null) S.hopT = Math.min(1, S.hopT + dt / .3); } else S.hopT = 0;
        const hu = S.phase != null ? S.phase : S.hopT, w = sst(-.75, .6, Math.cos(Math.PI * hu)), gnd = Math.max(1 - sst(0, .12, hu), sst(.9, 1, hu));   // w：1 = 往上、0 = 往下落；gnd：起跳和落地蹲一下
        B.set(A); B[HY] = -.02 - .16 * gnd; put(B, HR, lerp(.10, .02, w), 0, 0); put(B, CH, lerp(.16, .04, w) + .2 * gnd, 0, 0); put(B, HD, -.14, 0, 0);
        put(B, AL, lerp(.16, .28, w), FH + lerp(.06, .34, w) * (1 - gnd), lerp(-.05, .25, w)); put(B, AR, lerp(-.10, -.38, w), FH + lerp(.12, .16, w) * (1 - gnd), lerp(.45, 1.2, w) * (1 - gnd)); B[SP] = .04; B[SP + 1] = .04;
        put(B, UL, lerp(-.30, .55, w), 0, lerp(1.05, .30, w)); put(B, FLa, lerp(-.40, -.80, w), 0, 0); put(B, UR, lerp(-.30, -1.30, w), 0, -lerp(1.05, .28, w)); put(B, FRa, lerp(-.40, -1.10, w), 0, 0);
        mix(A, B, W.hop);
      }
      if (W.surf > .01) {   // 站在怪兽背上：膝盖弯着、两脚一前一后、手张开稳住
        const r1 = Math.sin(t * 2.1), r2 = Math.sin(t * 2.7 + 1);
        B.set(A); B[HX] = r1 * .012; B[HY] = -.085 + r2 * .012; put(B, HR, .06, .35, r1 * .04); put(B, CH, .10, -.12, -r1 * .05); put(B, HD, -.10, -.20, 0); put(B, AL, .20, FH, 0); put(B, AR, -.18, FH, 0); B[SP] = .10; B[SP + 1] = .10;
        put(B, UL, -.35, 0, .95 + r1 * .10); put(B, FLa, -.35, 0, 0); put(B, UR, .10, 0, -.85 + r1 * .10); put(B, FRa, -.40, 0, 0);
        mix(A, B, W.surf);
      }
      let by = 0;   // 骑车时整个人往上抬多少
      if (W.bike > .01) {
        const bs = H / 1.24, hipW = BIKE.seat * bs + .02, c = p * TAU, sway2 = Math.sin(c) * (S.moving ? 1 : 0);
        B.set(A); B[HX] = sway2 * .006; B[HY] = hipW / kW - G.hipY / G.k; put(B, HR, .34, 0, sway2 * .02); put(B, CH, .30, 0, -sway2 * .02); put(B, HD, -.52, S.look, 0);
        for (let i = 0; i < 2; i++) { const an = c + i * Math.PI, j = i ? AR : AL; B[j] = (-BIKE.back * bs + Math.sin(an) * BIKE.r * bs - .035 * bs) / kW; B[j + 1] = (BIKE.crank * bs + Math.cos(an) * BIKE.r * bs) / kW + FH * .85; B[j + 2] = .16 + .20 * Math.max(0, -Math.sin(an)); B[SP + i] = -.01; }
        put(B, UL, -1.02, 0, .13); put(B, FLa, -.52, 0, -.05); put(B, UR, -1.02, 0, -.13); put(B, FRa, -.52, 0, .05);
        mix(A, B, W.bike); by = BIKE.back * bs * W.bike;
      }
      if (W.wave > .01) { B.set(A); put(B, UR, -.25, 0, -2.45); put(B, FRa, -.35, 0, -.45 + .42 * Math.sin(t * 9)); B[HD + 2] += .05; B[CH + 2] += .03; mix(A, B, W.wave); }

      // ---- 放到骨头上 ----
      const k = G.k, R0 = G.R, hp = bn.hips, seat = .082 * Math.min(push, 0);
      holder.position.z = by;
      hp.rotation.set(A[HR], A[HR + 1], A[HR + 2]);
      bn.chest.rotation.set(A[CH], A[CH + 1], A[CH + 2]);
      bn.head.rotation.set(A[HD], A[HD + 1], A[HD + 2]);
      bn.chest.position.y = R0.chest.y - R0.hips.y + lag * k * .45;
      bn.head.position.y = R0.head.y - R0.chest.y + lag * k * .55;
      // 下蹲量还要够两条腿着地。先取两边共同够得到的最高胯位，避免伸不够的脚在地上拖。
      let y = R0.hips.y + A[HY] * k;
      for (let i = 0; i < 2; i++) {
        const l = G.legs[i], j = i ? AR : AL, v = i ? v2 : v1;
        v.copy(l.off).applyQuaternion(hp.quaternion);
        v.x = l.off.x + (l.s * A[SP + i] - A[HX]) * k - v.x;
        v.y = A[j + 1] * k - v.y;
        v.z = l.off.z + (A[j] - seat) * k - v.z;
        if (special < .01) {
          const len = l.L1 + l.L2 - .001, reach = len * len - v.x * v.x - v.z * v.z;
          const limit = v.y + Math.sqrt(Math.max(.04, reach)) + .6 * Math.max(0, A[j + 1] - FH - .015) * k;
          if (limit < y + .004) {
            const dy = Math.max(0, .004 - Math.abs(y - limit));
            y = Math.max(R0.hips.y - .225 * k, Math.min(y, limit) - dy * dy / .016);
          }
        }
      }
      hp.position.set(R0.hips.x + A[HX] * k, y, R0.hips.z + seat * k);
      sQhi.copy(hp.quaternion).invert();
      for (let i = 0; i < 2; i++) {
        const l = G.legs[i], j = i ? AR : AL, v = i ? v2 : v1;
        v.y -= y;
        // 从正下方转向踝，再用余弦定理分到髋和膝。直接算半角，省掉每条腿的反三角函数。
        const a = l.L1, b = l.L2, d = clamp(v.length(), Math.abs(a - b) + .01, a + b - .0001);
        const ca = clamp((a * a + d * d - b * b) / (2 * a * d), -1, 1), ck = clamp((d * d - a * a - b * b) / (2 * a * b), -1, 1);
        q1.setFromUnitVectors(DOWN, v.normalize()).multiply(q2.set(-Math.sqrt(.5 - .5 * ca), 0, 0, Math.sqrt(.5 + .5 * ca)));
        bn[l.u].quaternion.copy(q3.copy(sQhi).multiply(q1).multiply(l.Du));
        q2.set(Math.sqrt(.5 - .5 * ck), 0, 0, Math.sqrt(.5 + .5 * ck));
        bn[l.f].quaternion.copy(q3.copy(l.Ui).multiply(q2).multiply(l.Df));
        q1.multiply(q2).multiply(l.Df).invert();
        bn[l.t].quaternion.copy(q1.multiply(E3(q2, A[j + 2], bend * .5, 0)));
        const r = G.arms[i], u = i ? UR : UL, f = i ? FRa : FLa;
        bn[r.u].quaternion.copy(E3(q1, A[u], A[u + 1], A[u + 2]).multiply(r.Du));
        bn[r.f].quaternion.copy(q1.copy(r.Ui).multiply(E3(q2, A[f], A[f + 1], A[f + 2])).multiply(r.Df));
        // 没有指骨，跑时内扣手腕、缩短掌形，手背朝外。挥手、扶车把等完全松开。
        const hand = i ? bn.handR : bn.handL;
        hand.rotation.set((i ? wristR : wristL) * hands, r.s * .13 * hands, -r.s * .53 * hands);
        hand.scale.set(1 + .12 * hands, 1 - .52 * hands, 1 - .12 * hands);
      }
      if (W.bike > .01) grip(W.bike);
      if (RD && RD.w > .001) sitOn(RD, Math.min(1, RD.w));
    }
    // 坐在怪兽背上：胯放到座位上，腿从左右两边搭下去、手往前扶着，胳膊和腿按「两段骨头」反算；w < 1 是正在骑上去、正在下来。每帧不新建东西
    function sitOn(r, w) {
      const R0 = G.R, hp = bn.hips, ch = bn.chest;
      holder.position.z *= 1 - w; holder.rotation.z *= 1 - w;
      v1.set(r.seat[0] / H, (r.seat[1] + .114) / H, r.seat[2] / H); hp.position.lerp(v1, w);   // .114：胯那根骨头比屁股底下高多少
      hp.quaternion.slerp(E3(q1, r.pitch, 0, r.roll), w); ch.quaternion.slerp(E3(q1, r.chest, 0, -r.roll * .6), w); bn.head.quaternion.slerp(E3(q1, r.head, r.look, -r.roll * .3), w);
      sQh.copy(hp.quaternion); sQhi.copy(sQh).invert(); sQci.copy(sQh).multiply(ch.quaternion).invert();
      for (let i = 0; i < 2; i++) {
        const l = G.legs[i], a = G.arms[i], F = r.feet[i], A = r.hands[i];
        // 腿：从胯的左右两边到脚踝
        sA.set((r.seat[0] + F[0]) / H, (r.seat[1] + F[1]) / H, (r.seat[2] + F[2]) / H).sub(hp.position).applyQuaternion(sQhi).sub(l.off);
        two(sA, l.L1, l.L2, sB.fromArray(r.knee[i]).applyQuaternion(sQhi), 1);
        bn[l.u].quaternion.slerp(q1.copy(sKa).multiply(l.Du), w); bn[l.f].quaternion.slerp(q1.copy(l.Ui).multiply(sKc.copy(sKa).invert()).multiply(sKb).multiply(l.Df), w);
        q2.copy(sKb).multiply(l.Df).invert(); q3.setFromEuler(sE.set(r.toe, l.s * r.toeOut, 0, 'YXZ')); bn[l.t].quaternion.slerp(q2.multiply(sKc.copy(sQhi).multiply(q3)), w);
        // 胳膊：从肩膀到手腕
        sA.set((r.seat[0] + A[0]) / H, (r.seat[1] + A[1]) / H, (r.seat[2] + A[2]) / H).sub(hp.position).applyQuaternion(sQhi).sub(ch.position).applyQuaternion(sKc.copy(ch.quaternion).invert()).sub(bn[a.u].position);
        two(sA, a.La, a.Lb, sB.fromArray(r.elbow[i]).applyQuaternion(sQci), -1);
        bn[a.u].quaternion.slerp(q1.copy(sKa).multiply(a.Du), w); bn[a.f].quaternion.slerp(q1.copy(a.Ui).multiply(sKc.copy(sKa).invert()).multiply(sKb).multiply(a.Df), w);
      }
    }
    // 两段骨头（长 a、b）从原点够到 t，中间那个弯朝 pole：上面那段转成 sKa、下面那段转成 sKb（没转的时候两段都朝下、弯朝 +z；sgn −1 = 胳膊，弯朝 −z）
    function two(t, a, b, pole, sgn) {
      const L = clamp(t.length(), Math.abs(a - b) + .01, a + b - .002); t.normalize(); pole.addScaledVector(t, -pole.dot(t)).normalize();
      const ca = clamp((a * a + L * L - b * b) / (2 * a * L), -1, 1), sa = Math.sqrt(1 - ca * ca);
      sC.copy(t).multiplyScalar(a * ca).addScaledVector(pole, a * sa); sD.copy(t).multiplyScalar(L).sub(sC).normalize(); sC.normalize(); face(sC, pole, sgn, sKa); face(sD, pole, sgn, sKb);
    }
    function face(dir, pole, sgn, out) { sY.copy(dir).negate(); sZ.copy(pole).multiplyScalar(sgn).addScaledVector(sY, -pole.dot(sY) * sgn).normalize(); sX.crossVectors(sY, sZ).normalize(); return out.setFromRotationMatrix(sM.makeBasis(sX, sY, sZ)); }
    // 骑车：两只手真的握在车把上（两段骨头反算：肩膀 → 胳膊肘 → 手腕）。w：骑车这个姿势占几成
    function grip(w) {
      const R = G.R, qh = bn.hips.quaternion, qc = bn.chest.quaternion;
      for (let i = 0; i < 2; i++) {
        const r = G.arms[i], a = r.La, b = r.Lb;
        v1.set(r.s * .150 / 1.24, (BIKE.barY + .018) / 1.24, (BIKE.barZ - .075 - BIKE.back) / 1.24 - .04);   // 手腕放在把套后面一点
        v1.sub(bn.hips.position).applyQuaternion(q1.copy(qh).invert()).sub(bn.chest.position).applyQuaternion(q1.copy(qc).invert()).sub(bn[r.u].position);
        const d = clamp(v1.length(), Math.abs(a - b) + .01, a + b - .002); v1.normalize();
        v2.set(r.s * .55, -.75, -.45); v2.addScaledVector(v1, -v2.dot(v1)).normalize();   // 胳膊肘往外、往下拐
        const ca = clamp((a * a + d * d - b * b) / (2 * a * d), -1, 1), sa = Math.sqrt(1 - ca * ca); v3.copy(v1).multiplyScalar(a * ca).addScaledVector(v2, a * sa);   // 胳膊肘在哪
        v2.copy(v1).multiplyScalar(d).sub(v3).normalize(); q2.setFromUnitVectors(DOWN, v3.normalize()); q3.setFromUnitVectors(DOWN, v2);
        bn[r.u].quaternion.slerp(q1.copy(q2).multiply(r.Du), w); bn[r.f].quaternion.slerp(q1.copy(r.Ui).multiply(q2.invert()).multiply(q3).multiply(r.Df), w);
      }
    }

    function detach() { if (inst.body && inst.body.skeleton) inst.body.skeleton.dispose(); if (shF) { inst.line.skeleton.dispose(); shF.refs--; shF.used = ++useM; shF = null; } holder.clear(); inst.body = inst.line = null; if (src) { src.refs--; src.used = ++useM; } src = null; }
    function attach(e) {
      src = e; e.refs++; e.used = ++useM; G = e.rig; inst.height = H = e.h; inst.tris = e.tris; holder.scale.setScalar(H);
      const g = T.cloneSkinned(e.scene); let mesh = null; g.traverse(o => { if (o.isSkinnedMesh) mesh = o; if (o.isBone) bn[o.name] = o; });
      const ms = matsOf(fn); if (!ms.model) ms.model = new Map(); let mt = ms.model.get(id); if (!mt) { mt = fn('model', { map: e.map }) || defMat('model', { map: e.map }); ms.model.set(id, mt); }
      mesh.material = mt; mesh.boundingSphere = e.sphere.clone(); mesh.frustumCulled = true; holder.add(g); inst.body = mesh;
      if (e.geo.attributes.color && inst.detail !== 'low') {   // 新模型：描边（见 lineMat）；省电档不描（省一半三角形，省电档本来就没有后期的描边）
        const ol = new T.SkinnedMesh(e.geo, lineOf(fn)); ol.bind(mesh.skeleton, mesh.bindMatrix); ol.position.copy(mesh.position); ol.quaternion.copy(mesh.quaternion); ol.scale.copy(mesh.scale);
        ol.boundingSphere = mesh.boundingSphere; ol.frustumCulled = true; ol.castShadow = ol.receiveShadow = false; ol.onBeforeRender = lineRB; ol.name = 'line'; mesh.parent.add(ol); inst.line = ol;
        if (opts.shell === 'lo' && hasLo(id)) source(id + '~').then(f => { if (f && !dead && src === e && inst.line === ol) thin(f, mesh, ol); });
      }
      pose(1 / 60, 0);
    }
    // 细的人，描边外壳换成粗的那份网格（opts.shell = 'lo'，标准档；2026-12-23）：外壳只露出边上那一圈，用 4500 个三角形的画和用 2.6 万个的几乎一样，主角和跟前的人各省两万多个。
    // 骨头还是身子那 15 根（按名字对），粗的那份只借它的网格和它自己的「骨头原来在哪」；描边宽一点（SHELL_W）补上两份网格差的那一点，不然有的地方外壳缩在身子里、线断掉
    function thin(f, mesh, ol) {
      const far = skinned({ scene: f.scene }); if (!far || !f.geo.attributes.color) return;
      if (!f.shell) {
        const g = f.shell = new T.BufferGeometry(), c = f.geo.attributes.color, k = c.array instanceof Float32Array ? 1 : c.array instanceof Uint16Array ? 65535 : 255, n = c.isInterleavedBufferAttribute ? 0 : c.itemSize, a = n ? c.array.slice() : null; g.setIndex(f.geo.index);
        for (const at in f.geo.attributes) g.setAttribute(at, f.geo.attributes[at]);
        if (n) { for (let i = 1; i < a.length; i += n) a[i] = Math.min(k, a[i] * SHELL_W); g.setAttribute('color', new T.BufferAttribute(a, n, c.normalized)); }
        g.setAttribute('shBack', new T.BufferAttribute(new Float32Array(c.count).fill(SHELL_B), 1)); g.boundingSphere = f.geo.boundingSphere;
      }
      shF = f; f.refs++; f.used = ++useM; const bs = mesh.skeleton.bones, sk = new T.Skeleton(far.skeleton.bones.map(b => bs.find(q => q.name === b.name)), far.skeleton.boneInverses);
      ol.geometry = f.shell; ol.bind(sk, far.bindMatrix); inst.shellTris = f.tris;
    }
    inst.ready = index().then(() => { id = inst.id = keyOf(look, lo); return source(id); }).then(e => e || (id !== who ? source(id = inst.id = who) : null)).then(e => {   // 衣服读不到就穿原来的
      if (dead) return inst;
      if (e) attach(e);
      else { built = createBuilt(look, opts); if (built) { if (RD) built.ride(RD); pivot.add(built.root); built.root.scale.setScalar(1.08); inst.body = built.body; inst.face = built.face; inst.height = built.height * 1.08; inst.tris = built.tris; inst.model = false; } }
      if (inst.onready) inst.onready(inst); return inst;
    });
    LIVE.add(inst); return inst;
  }
  // 这个人按这个速度（世界单位每秒）走一圈（两步）多少秒：预览页和测试用
  const cycle = (id, speed) => { const e = SRC.get(id), q = Math.sqrt(e && e.rig ? e.rig.k * e.h : 1); return 1 / cad(speed, q); };
  const preload = looks => (modelOK() ? Promise.all((looks || []).filter(Boolean).map(l => index().then(() => source(keyOf(l, l.lo))))) : Promise.resolve([]));

  // 自行车：给骑车的人画的（尺寸和动作用同一份 BIKE；面朝 +z，轮子踩在 y = 0）。mat(颜色) 由调用的人给
  function bike(mat) {
    const T = window.THREE, g = new T.Group(), M = {}, m = c => M[c] || (M[c] = mat(c)), V = (x, y, z) => new T.Vector3(x, y, z), add = (geo, c) => { const q = new T.Mesh(geo, m(c)); g.add(q); return q; };
    const bar = (a, b, r, c) => { const d = b.clone().sub(a), q = add(new T.CylinderGeometry(r, r, d.length(), 8), c); q.position.copy(a).addScaledVector(d, .5); q.quaternion.setFromUnitVectors(V(0, 1, 0), d.normalize()); return q; };
    const w = BIKE.wheel, zb = -BIKE.base / 2, zf = BIKE.base / 2, ax = V(0, w, zb), fx = V(0, w, zf), cr = V(0, BIKE.crank, -.02), st = V(0, BIKE.seat - .03, BIKE.back - .03), hd = V(0, BIKE.barY - .12, BIKE.barZ - .02), RED = 0xe2573f, DK = 0x2f3640, ST = 0xc9d1d6, WD = 0x8a5a3a;
    const wheels = [zb, zf].map(z => { const h = new T.Group(); h.position.set(0, w, z); const ty = new T.Mesh(new T.TorusGeometry(w - .02, .020, 8, 30).rotateY(Math.PI / 2), m(DK)), rm = new T.Mesh(new T.TorusGeometry(w - .045, .007, 6, 30).rotateY(Math.PI / 2), m(ST)); h.add(ty, rm); for (let i = 0; i < 8; i++) { const s = new T.Mesh(new T.CylinderGeometry(.0028, .0028, (w - .045) * 2, 4), m(ST)); s.rotation.x = i * Math.PI / 8; h.add(s); } h.add(new T.Mesh(new T.CylinderGeometry(.018, .018, .07, 10).rotateZ(Math.PI / 2), m(ST))); g.add(h); return h; });
    bar(cr, st, .016, RED); bar(cr, hd, .019, RED); bar(st.clone().lerp(cr, .12), hd, .015, RED); bar(cr, ax, .011, RED); bar(st.clone().lerp(cr, .2), ax, .010, RED);   // 车架
    bar(hd, fx, .013, ST); bar(hd, V(0, BIKE.barY, BIKE.barZ - .05), .013, ST); bar(V(-.17, BIKE.barY, BIKE.barZ - .07), V(.17, BIKE.barY, BIKE.barZ - .07), .011, ST);
    [-1, 1].forEach(s => bar(V(s * .11, BIKE.barY, BIKE.barZ - .07), V(s * .19, BIKE.barY - .005, BIKE.barZ - .09), .017, WD));
    { const q = add(new T.SphereGeometry(.07, 14, 10).scale(.95, .38, 1.5), WD); q.position.copy(st).add(V(0, .03, 0)); }
    [[zb, 1.9, .30], [zf, 1.2, .92]].forEach(([z, a, f]) => { const q = add(new T.TorusGeometry(w + .018, .012, 5, 18, a).rotateY(Math.PI / 2), RED); q.position.set(0, w, z); q.rotation.x = f; });   // 挡泥板
    { const q = add(new T.BoxGeometry(.20, .13, .14), WD); q.position.set(0, BIKE.barY - .12, zf - .02); const l = add(new T.SphereGeometry(.03, 10, 8), 0xffe9a8); l.position.set(0, BIKE.barY - .21, zf + .03); }   // 车筐和车灯
    const ped = new T.Group(); ped.position.copy(cr); g.add(ped); [0, 1].forEach(i => { const s = i ? -1 : 1, a = new T.Mesh(new T.BoxGeometry(.012, BIKE.r, .016), m(ST)), b = new T.Mesh(new T.BoxGeometry(.07, .014, .05), m(DK)); a.position.set(s * .045, (i ? -1 : 1) * BIKE.r / 2, 0); b.position.set(s * .085, (i ? -1 : 1) * BIKE.r, 0); ped.add(a, b); });
    return { root: g, tick(dt, speed, pedal) { wheels.forEach(h => { h.rotation.x += speed * dt / w; }); if (pedal != null) ped.rotation.x = pedal; }, dispose() { g.traverse(o => { if (o.geometry) o.geometry.dispose(); }); Object.values(M).forEach(x => x.dispose()); } };
  }

  function create(look, opts) {
    if (!has(look)) return null;
    opts = opts || {};
    return opts.built || !modelOK() ? createBuilt(look, opts) : createModel(look, opts);
  }
  return { createModel, preload, cycle, bike, BIKE, modelOK, index, create, freeSrc, SRC };
  })();

  function release() {
    [...LIVE].forEach(i => i.dispose());
    GEO.forEach((e, k) => freeGeo(k, e)); GEO.clear();
    FACE.forEach(e => e.tex.dispose()); FACE.clear();
    [...SRC].forEach(([id, e]) => freeSrc(id, e));
    MATS.forEach(m => { if (m.body) m.body.dispose(); m.face.forEach(x => x.dispose()); if (m.model) m.model.forEach(x => x.dispose()); if (m.line && m.line !== lineBase) m.line.dispose(); }); MATS.clear();
    if (lineBase) { lineBase.dispose(); lineBase = null; }
    if (ramp) { ramp.dispose(); ramp = null; }
  }

  window.EchoPeople3D = {
    has, create, release, preload, cycle, bike, BIKE, modelOK, STATES: Object.keys(STATES), BONES,
    ready: () => (modelOK() ? index() : Promise.resolve(null)),   // 有哪些模型（读好了给 { people: { id: { h } } }）
    // 这个速度下步子是什么样：f 每秒几个来回（一个来回两步）、d 一只脚踩在地上占一个来回的多少（0.5 = 走，小于 0.5 = 跑）、stride 踩在地上那一段有多长（世界单位）
    gait: v => { const o = {}; gait(Math.max(.3, +v || 0), o); return { f: o.f, d: o.d, stride: o.stride * U, swing: o.A }; },
    // 给测试和预览页看的：缓存里有多少、一共搭过几个造型、花了多少毫秒
    _src: () => SRC,
    stats: () => ({ geos: GEO.size, faces: FACE.size, models: [...SRC.values()].filter(e => e.scene).length, mats: [...MATS.values()].reduce((n, m) => n + (m.body ? 1 : 0) + m.face.size + (m.model ? m.model.size : 0), 0), live: LIVE.size, built: stat.built, ms: stat.ms }),
  };
  if (modelOK()) index();   // 提早读索引：第一张地图要知道每个人多高
})();
