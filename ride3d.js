// 骑在怪兽背上（画面这一半；规矩在 ride.js，数在 ride-data.js）。
// 三样东西：① spec / fit / place / sit：把怪兽放到主角脚下、把主角放到它背上（手脚放哪由量好的背有多宽、前面多高推出来）；
// ② patch：伙伴画大以后会挡住主角，挡住的时候用网点变成半透明（画布的透明度是给后期用的记号，不能真的半透明）；
// ③ make(env)：给 world3d-open.js 用的——这一帧骑到哪一步了（走过来 → 趴下 → 骑上去 → 跑 → 下来）、镜头退多少。
// 每一帧不新建东西。坐标和 people3d.js 一样：脸朝 +z，yaw 0 = 朝南；绕 x 轴转 +a = 往前低头。
(function () {
  'use strict';
  const cl = (v, a, b) => (v < a ? a : v > b ? b : v), lerp = (a, b, t) => a + (b - a) * t, ss = (a, b, x) => { const t = cl((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); }, wrap = a => Math.atan2(Math.sin(a), Math.cos(a));
  const ZS = [.1, .16, .22, .28, .34, .4], at = (a, js) => { for (const j of js) if (a[j] != null) return j; return -1; };

  // ---------- 手脚放哪 ----------
  // 背窄的（两腿分得开）叉开腿骑，小腿贴着肚子垂下去；背宽的坐在上面，脚往两边搭、膝盖抬一点。都是离座位多远（世界单位），主角约 1.24 高
  function spec(row) {
    const w = row.seat, h = w.half, sl = cl(-(w.slope || 0), -.45, .45), sty = w.style || (Math.max(h[0], h[1]) <= .32 ? 'straddle' : 'perch');
    const S = { style: sty, sl, toe: w.toe != null ? w.toe : .1, toeOut: .3, feet: [], knee: [], hands: [], elbow: [], up: w.up || 0, lean: w.lean == null ? 1 : w.lean };
    [1, -1].forEach((s, i) => {
      if (w.feet) S.feet[i] = [s * w.feet[0], w.feet[1], w.feet[2]];
      else if (sty === 'straddle') { const x = cl(Math.max(h[1], h[2], h[3] * .92) + .07, .15, .37), dx = x - .065, dr = Math.sqrt(Math.max(.012, .345 * .345 - dx * dx - .003)); S.feet[i] = [s * x, -dr + .014, .06]; }
      else { const x = cl(h[1] + .06, .2, .40), dx = x - .065; S.feet[i] = [s * x, -Math.sqrt(Math.max(.006, .30 * .30 - dx * dx)) * .8, .17]; }
      S.knee[i] = w.knee ? [s * w.knee[0], w.knee[1], w.knee[2]] : sty === 'straddle' ? [s * .75, .25, 1] : [s * .8, .8, .7];
      const c = at(w.cz, [2, 1, 3]), hy = c < 0 ? 0 : w.cz[c], hz = c < 0 ? .2 : ZS[c];
      S.hands[i] = w.hands ? [s * w.hands[0], w.hands[1], w.hands[2]] : [s * (hy > .25 ? .12 : .08), cl(hy + .04, .05, .36), hz - .02]; S.elbow[i] = [s * .8, -.45, -.4];
    });
    return S;
  }

  // ---------- 把一只怪兽变成坐骑 ----------
  // R：Mon3D.build 出来的（会动的那种）；row：ride-data.js 里的一行。k1 / k0：画多大是「大的」「小的」（根的缩放）
  function fit(R, row) {
    const T = window.THREE, base = R.root.scale.x, top = R.top || R.height; let bone = null; R.root.traverse(o => { if (o.isBone && !bone && o.name === row.seat.b.replace(/[.:/[\]]/g, '')) bone = o; if (o.isBone && !bone && o.name === row.seat.b) bone = o; });
    const rig = { R, row, bone, S: spec(row), k1: base * row.h / top, k: 0, yaw: 0, p: new T.Vector3(), q: new T.Vector3(), mode: '', pace: 0, u: null,
      // 给 people3d.js 的那一份（一直用同一个）
      rd: { w: 0, seat: [0, 0, 0], pitch: 0, chest: 0, head: 0, roll: 0, look: 0, toe: .1, toeOut: .3, feet: [[0, 0, 0], [0, 0, 0]], knee: [[0, 0, 0], [0, 0, 0]], hands: [[0, 0, 0], [0, 0, 0]], elbow: [[0, 0, 0], [0, 0, 0]] } };
    rig.S.knee.forEach((a, i) => { rig.rd.knee[i] = a; rig.rd.elbow[i] = rig.S.elbow[i]; }); rig.rd.toe = rig.S.toe; rig.rd.toeOut = rig.S.toeOut;
    if (row.seat.tail || row.seat.nod) R.root.traverse(o => { if (!o.isBone) return; if (/^tail\.?1$/.test(o.name)) rig.tail = o; else if (o.name === 'head') rig.head = o; });
    R.root.rotation.order = 'YXZ'; size(rig, 1); return rig;
  }
  // 画多大：k = 1 大的；crouch 0…1：趴低（身子压扁一点、脚还踩在地上）
  function size(rig, k, crouch) { const s = rig.k1 * k, c = crouch || 0; rig.k = k; rig.R.root.scale.set(s * (1 + .05 * c), s * (1 - .24 * c), s * (1 + .03 * c)); }
  // 放好：座位正好在 (x, z) 上面（怪兽往后退一点，主角还在原来那一点）；pitch 跟着坡往上仰多少
  function place(rig, x, y, z, yaw, crouch, k, pitch) {
    size(rig, k == null ? 1 : k, crouch); const w = rig.row.seat, a = yaw + 0, s = Math.sin(a), c = Math.cos(a), o = rig.R.root, sx = w.x * rig.k, sz = w.z * rig.k * Math.cos(pitch || 0) + w.y * rig.k * Math.sin(-(pitch || 0));
    o.position.set(x - (sx * c + sz * s), y, z - (-sx * s + sz * c)); o.rotation.set(-(pitch || 0), a + (w.yaw || 0) * Math.PI / 180, 0); rig.yaw = yaw;
  }
  // 人坐上去：hero 是 people3d.js 的小人，(x, y, z) 是它的脚下，w 坐着的姿势占几成，arc 骑上去、下来那一下跳多高；lean 0…1 跑得多快，roll 往哪边歪，look 头往哪边看
  function sit(rig, hero, o) {
    const S = rig.S, r = rig.rd, b = rig.bone, w = rig.row.seat; r.w = o.w; if (o.w <= 0) { hero.ride(null); return r; }
    // 座位现在在哪：跟着它背上那根骨头走，动起来人不会飘、也不会陷进去
    let fi = 0; const c = Math.cos(rig.yaw), s = Math.sin(rig.yaw);
    if (b) { b.updateWorldMatrix(true, false); rig.p.fromArray(w.p).applyMatrix4(b.matrixWorld); rig.q.fromArray(w.q).applyMatrix4(b.matrixWorld).sub(rig.p); fi = Math.atan2(rig.q.y, rig.q.x * s + rig.q.z * c); } else rig.p.set(o.x, o.y + w.y * rig.k, o.z);
    const dx = rig.p.x - o.x, dz = rig.p.z - o.z; r.seat[0] = dx * c - dz * s; r.seat[1] = rig.p.y - o.y + S.up + (o.arc || 0); r.seat[2] = dx * s + dz * c;
    const ln = (o.lean || 0) * S.lean, a = .06 + ln * .30, f = cl(fi, -.7, .7), cf = Math.cos(f), sf = Math.sin(f);
    r.pitch = a * .55 + S.sl * .3 - f * .55; r.chest = a * .75 - S.sl * .2 + f * .15; r.head = -a * .9 + f * .3; r.roll = o.roll || 0; r.look = o.look || 0;
    for (let i = 0; i < 2; i++) { const F = S.feet[i], H = S.hands[i], x = r.feet[i], y = r.hands[i]; x[0] = F[0]; x[1] = F[1] * cf + F[2] * sf; x[2] = F[2] * cf - F[1] * sf; y[0] = H[0]; y[1] = H[1] * cf + H[2] * sf; y[2] = H[2] * cf - H[1] * sf; }
    hero.ride(r); hero.tick(.0001); return r;
  }
  // 尾巴翘在背上的：有人骑着就往后放（tail），不然跑起来一下一下拍在背包上、从背后看还把人挡住一半；头昂得比人还高的低一点头（nod）。mixer 更新之后调
  let tq, tp, tx;
  function bend(rig, b, a) { const T = window.THREE; if (!tq) { tq = new T.Quaternion(); tp = new T.Quaternion(); tx = new T.Vector3(); } b.parent.getWorldQuaternion(tp).invert(); tx.set(Math.cos(rig.yaw), 0, -Math.sin(rig.yaw)).applyQuaternion(tp); b.quaternion.premultiply(tq.setFromAxisAngle(tx, a)); }
  function tail(rig, w) { if (w <= 0) return; const s = rig.row.seat; if (rig.tail && s.tail) bend(rig, rig.tail, -s.tail * w); if (rig.head && s.nod) bend(rig, rig.head, s.nod * w); }
  // 腿动多快：按真的速度算，脚不滑；太快的地方封顶（腿成了一团影子反而难看）。3.2 格每秒以上跑，回到 2.6 以下才走
  function gait(rig, v, up) {
    const M = window.Mon3D, h = rig.row.h * rig.k, st = rig.row.stride; let m = rig.mode; m = v < .25 ? 'idle' : m === 'run' ? (v < 2.6 ? 'walk' : 'run') : v > 3.2 ? 'run' : 'walk';
    const p = m === 'idle' ? 1 : cl(v / Math.max(.2, st[m] * h), .55, m === 'run' ? 1.75 : 2.2); if (m !== rig.mode || Math.abs(p - rig.pace) > .06) { rig.mode = m; rig.pace = p; M.play(rig.R, m, p); } return up;
  }

  // ---------- 挡住主角就半透明 ----------
  // 身子和描边都加一句「按网点挖掉几成」；描边挖得快一倍，不然从身子的洞里看见背面那层黑的，整只变成一团灰。描边那种材质是所有怪兽共用的，要先复制一份，不然别的怪兽的描边也跟着没了
  const B4 = 'float rdB2(vec2 p){ p = mod(floor(p), 2.0); return mod(3.0 * p.x + 2.0 * p.y, 4.0); }\nfloat rdB4(vec2 p){ return (4.0 * rdB2(p) + rdB2(floor(p * 0.5)) + 0.5) / 16.0; }\n';
  function patch(R) {
    const u = { value: 0 }, mine = [];
    R.root.traverse(o => {
      if (!o.isMesh || !o.material || o.material.userData.rideF) return; let m = o.material, prev = m.onBeforeCompile, key = m.customProgramCacheKey; const from = m;
      const line = m.side === window.THREE.BackSide; if (line) { m = from.clone(); mine.push(m); o.material = m; }
      m.onBeforeCompile = function (sh, r) { if (prev) prev.call(from, sh, r); sh.uniforms.uRideFade = u; sh.fragmentShader = 'uniform float uRideFade;\n' + B4 + sh.fragmentShader.replace('void main() {', 'void main() {\n  if (uRideFade > 0.01 && rdB4(gl_FragCoord.xy) < uRideFade' + (line ? ' * 2.0' : '') + ') discard;'); };
      m.customProgramCacheKey = () => (key ? key.call(from) : '') + (line ? '|rideL' : '|ride'); m.userData.rideF = true; m.needsUpdate = true;
    });
    return { u, free() { mine.forEach(m => m.dispose()); } };
  }

  // ---------- 大地图上骑着跑（world3d-open.js 每帧叫：step → 主角 → 伙伴 → draw） ----------
  // env：{ world 放模型的地方, at(x, z) 地面多高, solid(x, z) 这里是不是进不去的（墙、水、站着人；台阶不算）, build(sp) 造一只（建不出来 null）, drop(R) 放掉一只, lead() 跟着走的那只 { R, rig, k 现在画多大, x, z 上一帧画在哪, on 有没有画 } }
  // 跟在身边的那只就用它自己的模型；骑别的（队伍里、箱子里、借来的）另造一只，下来以后跑开、放掉
  const SIDE = .95, BYE = .5, BACK = 1.35, SHY = .12;   // BACK：前面是墙，最多往后退多少；SHY：鼻子离墙留多少
  // guest：教的时候站在旁边的那只（ride.js 的 G：在哪、朝哪、跑多快、趴低几成）
  function make(env) {
    const T = window.THREE, me = { act: false, own: false, w: 0, up: 0, k: 0, yaw: 0, x: 0, y: 0, z: 0, h: 0, zoom: 1, seatY: 0, rig: null, oldX: 0, oldZ: 0, ease: 0 }, A = { R: null, rig: null, key: '', bye: 0 }, F = { x: 0, z: 0, k: 1 }, GU = { R: null, rig: null, key: '', x: 0, y: 0, z: 0, h: 0 }, O = { x: 0, y: 0, z: 0, w: 0, arc: 0, lean: 0, roll: 0, look: 0 };
    let st = '', k0 = 0, crouch = 0, arc = 0, mx = 0, mz = 0, my = 0, mk = 1, lx = 0, lz = 0, pitch = 0, roll = 0, spd = 0, v = 0, ly = 0, back = 0, dx = 1, dz = 0, gone = true;
    const fly = T ? new T.Group() : null; if (fly) env.world.add(fly);
    function dropG() { if (GU.R) { fly.remove(GU.R.root); env.drop(GU.R); GU.R = GU.rig = null; } GU.key = ''; }
    function guest(dt, t, g) {
      if (!g) { if (GU.key) dropG(); return null; } if (GU.key !== g.id) { dropG(); GU.key = g.id; } if (!GU.R) { const R = env.build(g.sp); if (!R) return null; GU.R = R; GU.rig = fit(R, g.row); fly.add(R.root); }
      GU.x = g.x + .5; GU.z = g.y + .5; GU.y = env.at(GU.x, GU.z); GU.h = g.row.h; place(GU.rig, GU.x, GU.y, GU.z, g.yaw, g.cr, 1, 0); gait(GU.rig, g.v); window.Mon3D.animate(GU.R, t); return GU;
    }
    function dropA() { if (A.R) { fly.remove(A.R.root); env.drop(A.R); A.R = A.rig = null; } A.key = ''; A.bye = 0; }
    // 换了一步：从现在的地方接着走，不跳
    function turn(V, r, px, pz) {
      const L = env.lead(); if (r.st === 'call') { F.k = r.own && L.on ? L.k : r.from ? 1 : .3; F.x = r.own && L.on ? L.x : r.from ? r.from.x + .5 : px - dx * 2.2 * r.side - Math.sin(me.yaw) * .8; F.z = r.own && L.on ? L.z : r.from ? r.from.y + .5 : pz - dz * 2.2 * r.side - Math.cos(me.yaw) * .8; pitch = roll = 0; gone = true; } else { F.x = mx; F.z = mz; F.k = mk; }
      st = r.st;
    }
    // 算好这一帧：骑到哪一步、主角坐着几成、怪兽在哪。返回 me（me.act：要不要按骑着的画）
    function step(dt, V, px, py, pz, snap) {
      const r = V.ride, want = V.pyaw != null ? V.pyaw : V.pdir === 'up' ? Math.PI : V.pdir === 'left' ? -Math.PI / 2 : V.pdir === 'right' ? Math.PI / 2 : 0;
      if (!r) {
        if (st) { st = ''; back = 0; me.oldX = mx; me.oldZ = mz; me.ease = me.own ? 1 : 0; if (!me.own && A.R) A.bye = BYE; me.act = false; me.rig = null; me.w = 0; }
        me.yaw = want; me.up *= Math.exp(-dt * 7); me.zoom += (1 - me.zoom) * (1 - Math.exp(-dt * 4)); if (snap) { me.up = 0; me.zoom = 1; if (A.R) dropA(); me.ease = 0; } return me;
      }
      if (!st) me.yaw = want; const old = me.yaw; me.yaw = snap ? want : wrap(me.yaw + wrap(want - me.yaw) * (1 - Math.exp(-dt * (V.pyaw != null ? 30 : 12)))); dx = Math.cos(me.yaw) * r.side; dz = -Math.sin(me.yaw) * r.side;
      if (r.st !== st) turn(V, r, px, pz);
      me.act = true; me.own = r.own; me.h = r.h;
      const L = env.lead(); if (r.own) { me.rig = L.rig; if (A.R) dropA(); } else { if (A.key !== r.sp.id || A.bye) { dropA(); A.key = r.sp.id; } if (!A.R) { const R = env.build(r.sp); if (R) { A.R = R; A.rig = fit(R, r.row); fly.add(R.root); } } me.rig = A.rig; }
      const k = r.k, sx = px + dx * SIDE, sz = pz + dz * SIDE; let e = 0; crouch = 0; arc = 0; me.w = 0;
      if (st === 'call') { e = ss(0, 1, k); mx = lerp(F.x, sx, e); mz = lerp(F.z, sz, e); if (r.from) { const ax = sx - F.x, az = sz - F.z, l = Math.hypot(ax, az) || 1, c = (env.cam ? env.cam() : 0), s = az * Math.sin(c) - ax * Math.cos(c) > 0 ? 1 : -1, q = Math.sin(Math.PI * e) * Math.min(1.2, l * .4); mx += az / l * s * -q; mz -= ax / l * s * -q; } mk = lerp(F.k, 1, ss(0, .7, k)); }
      else if (st === 'mount') { e = ss(.32, .64, k); mx = lerp(F.x, px, e); mz = lerp(F.z, pz, e); mk = lerp(F.k, 1, ss(0, .4, k)); crouch = ss(0, .3, k) * (1 - ss(.66, 1, k)); me.w = ss(.2, .52, k); arc = .34 * Math.sin(Math.PI * ss(.2, .66, k)); }
      else if (st === 'down') { e = ss(.3, .75, k); mx = lerp(px, sx, e); mz = lerp(pz, sz, e); mk = 1; crouch = ss(0, .25, k) * (1 - ss(.6, 1, k)); me.w = 1 - ss(.25, .62, k); arc = .2 * Math.sin(Math.PI * ss(.2, .62, k)); }
      else { mx = px; mz = pz; mk = 1; me.w = 1; }
      if (!me.rig) me.w = 0;
      const ride = st === 'ride'; my = ride ? py : lerp(env.at(mx, mz), py, me.w); if (ride) my += V.hop || 0;
      // 地图上它只占一个人那么大，画出来的头却伸在前面一格多：前面是墙、是水、站着人，就连人带它往后退，头不插进去。身后也没地方就少退一点
      let bk = 0; if (me.rig && me.w > 0 && !(V.hop > .002)) { const fx = Math.sin(me.yaw), fz = Math.cos(me.yaw), n = r.row.seat.nose + SHY; let q = .35; while (q < n && !env.solid(px + fx * q, pz + fz * q) && !env.solid(px + fx * q + fz * .2, pz + fz * q - fx * .2) && !env.solid(px + fx * q - fz * .2, pz + fz * q + fx * .2)) q += .12; if (q < n) { bk = Math.min(BACK, n - q); while (bk > .05 && env.solid(px - fx * (bk + .2), pz - fz * (bk + .2))) bk -= .15; bk = Math.max(0, bk); } }
      back += (bk - back) * (snap ? 1 : 1 - Math.exp(-dt * 10)); if (back < .002) back = 0; if (back) { const g0 = env.at(mx, mz), b = back * (ride ? 1 : me.w); mx -= Math.sin(me.yaw) * b; mz -= Math.cos(me.yaw) * b; my += env.at(mx, mz) - g0; }
      if (gone || snap) { lx = mx; lz = mz; gone = false; }
      v = ride ? (V.pspeed != null ? V.pspeed : V.pmoving ? r.spd : 0) : dt > 0 ? Math.min(6, Math.hypot(mx - lx, mz - lz) / dt) : 0; lx = mx; lz = mz;
      spd += (v - spd) * (1 - Math.exp(-dt * 8)); if (snap) spd = v;
      // 上下坡：身子跟着坡仰一点、俯一点；转弯时往里歪一点
      // 前面（后面）是进不去的地方就不看那边：码头尽头再往前是海底，照着量会一头栽下去
      let sl = 0; if (!(V.hop > .002)) { const fx = Math.sin(me.yaw) * .45, fz = Math.cos(me.yaw) * .45, h0 = env.at(mx, mz), a = env.solid(mx + fx, mz + fz) ? 0 : env.at(mx + fx, mz + fz) - h0, b = env.solid(mx - fx, mz - fz) ? 0 : h0 - env.at(mx - fx, mz - fz); sl = cl(Math.atan2(a + b, .9), -.35, .35); }
      pitch += (sl - pitch) * (1 - Math.exp(-dt * 8)); const tr = dt > 0 && ride ? cl(wrap(me.yaw - old) / dt * spd * .006, -.16, .16) : 0; roll += (tr - roll) * (1 - Math.exp(-dt * 7));
      const up = me.rig ? r.row.seat.y * me.rig.k1 * me.w * .7 : 0; me.up += (up - me.up) * (snap ? 1 : 1 - Math.exp(-dt * 10));
      const zo = me.rig ? 1 + Math.min(.45, .10 * me.w + .22 * me.up) + .06 * spd / 10.8 * me.w : 1; me.zoom += (zo - me.zoom) * (snap ? 1 : 1 - Math.exp(-dt * 3.5));
      me.x = mx; me.y = my; me.z = mz; me.k = mk; return me;
    }
    // 画：怪兽放好、动起来，再把主角放到背上（主角这一帧自己的动作已经算过了）
    function draw(dt, t, hero, px, py, pz, hop) {
      const M = window.Mon3D; if (A.R && A.bye > 0) { A.bye -= dt; if (A.bye <= 0) dropA(); else { const q = 1 - A.bye / BYE; mx += dx * dt * 5; mz += dz * dt * 5; place(A.rig, mx, env.at(mx, mz), mz, Math.atan2(dx, dz), 0, Math.max(.05, mk * (1 - ss(.35, 1, q))), 0); gait(A.rig, 5); M.animate(A.R, t); } }
      if (!me.act || !me.rig) { if (hero && hero.ride) hero.ride(null); return; }
      const rig = me.rig, yaw = st === 'call' ? me.yaw + wrap(Math.atan2(mx - F.x, mz - F.z) - me.yaw) * (1 - ss(.55, 1, V_k())) * (Math.hypot(mx - F.x, mz - F.z) > .05 ? 1 : 0) : me.yaw;
      place(rig, mx, my, mz, yaw, crouch, mk, pitch); gait(rig, spd); M.animate(rig.R, t); tail(rig, me.w);
      if (!hero || !hero.ride) return; O.x = px; O.y = py + hop; O.z = pz; O.w = me.w; O.arc = arc; O.lean = cl(spd / 9, 0, 1) * (st === 'ride' ? 1 : 0); O.roll = -roll; const rd = sit(rig, hero, O); me.seatY = O.y + rd.seat[1];
    }
    const V_k = () => k0;
    return { me, step: (dt, V, px, py, pz, snap) => { k0 = V.ride ? V.ride.k : 0; return step(dt, V, px, py, pz, snap); }, draw, guest, destroy() { dropA(); dropG(); if (fly && fly.parent) fly.parent.remove(fly); }, probe: () => ({ st, act: me.act, own: me.own, w: me.w, k: mk, x: mx, y: my, z: mz, yaw: me.yaw, up: me.up, zoom: me.zoom, spd, pitch, other: !!A.R, guest: GU.R ? { x: GU.x, z: GU.z, h: GU.h } : null, mode: me.rig ? me.rig.mode : '', pace: me.rig ? me.rig.pace : 0, seat: me.rig ? me.rig.p.toArray() : null }) };
  }

  window.EchoRide3D = { make, spec, fit, size, place, sit, tail, gait, patch, _: { cl, lerp, ss, wrap } };
})();
