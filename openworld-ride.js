// 开放大地图试玩：坐骑怎么动、人怎么坐。没有下载的动作文件——跑、跳、拍翅膀、划水、甩尾巴全按骨头的名字用公式算（和人物 people3d.js 一个办法）。
// 三块：① RIDE.pose：给主角的 15 根骨头摆「坐在背上」的姿势（两段骨头反算腿和胳膊）；② OW_RIDE.make(id)：一只坐骑（模型、座位、骨头表）；③ mt.tick(dt, st)：这一帧怎么摆。
// 每一帧不新建东西（手机上怕垃圾回收卡一下）。模型自己的坐标：脸朝 +z，右手边… +x 是它的左边；绕 x 轴转 +a = 头往下点 / 腿往后甩，绕 y 轴转 +a = 往左转，绕 z 轴转 +a = 左边（+x）抬起来。
(function () {
  const T = THREE, cl = (v, a, b) => (v < a ? a : v > b ? b : v), lerp = (a, b, t) => a + (b - a) * t, ss = (a, b, x) => { const t = cl((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); }, TAU = Math.PI * 2, sin = Math.sin, cos = Math.cos;
  const frac = x => x - Math.floor(x);

  // ---------- ① 人坐着的姿势 ----------
  const V = n => Array.from({ length: n }, () => new T.Vector3()), Qn = n => Array.from({ length: n }, () => new T.Quaternion());
  const [ba, bb, bc, ia, ib, ic, id, ie, pa, pb, pc, pd] = V(12), [ka, kb, kc, Qh, Qhi, Qc, Qci, Qs, Qf, q9] = Qn(10), mx = new T.Matrix4(), eu = new T.Euler();
  // 把「朝下、膝盖朝 +z」的骨头转到 dir、膝盖朝 pole
  function basis(dir, pole, sgn, out) { bb.copy(dir).multiplyScalar(-1); bc.copy(pole).multiplyScalar(sgn).addScaledVector(bb, -pole.dot(bb) * sgn).normalize(); ba.crossVectors(bb, bc).normalize(); mx.makeBasis(ba, bb, bc); return out.setFromRotationMatrix(mx); }
  function ik(bn, root, tgt, a, b, pole, Q0i, uB, fB, Du, Df, Ui, sgn, out) {
    ia.copy(tgt).sub(root).applyQuaternion(Q0i); const L = cl(ia.length(), Math.abs(a - b) + .01, a + b - .002); ia.normalize(); ib.copy(pole).applyQuaternion(Q0i); ib.addScaledVector(ia, -ib.dot(ia)).normalize();
    const ca = cl((a * a + L * L - b * b) / (2 * a * L), -1, 1), sa = Math.sqrt(1 - ca * ca); ic.copy(ia).multiplyScalar(a * ca).addScaledVector(ib, a * sa); id.copy(ia).multiplyScalar(L).sub(ic).normalize(); ic.normalize();
    basis(ic, ib, sgn, ka); basis(id, ib, sgn, kb); bn[uB].quaternion.copy(ka).multiply(Du); bn[fB].quaternion.copy(Ui).multiply(kc.copy(ka).invert()).multiply(kb).multiply(Df); return out.copy(kb).multiply(Df);
  }
  // inst：EchoPeople3D 的小人；o：{ pitch 胯前倾, chest 胸前倾, head 头抬回来, roll 往旁边歪, look 头往旁边看, up 屁股离开座位多高, feet:[[x,y,z],[..]], knee, toe 脚尖朝下多少, hands, elbow }（世界单位，原点 = 座位接触点，+z 往前）
  function pose(inst, o) {
    const e = EchoPeople3D._src().get(inst.id); if (!e || !e.rig) return; const G = e.rig, H = inst.height, bn = inst.bones, R = G.R, HIP = .114 / H, roll = o.roll || 0; // HIP：胯那根骨头比屁股底下高多少
    inst.pivot.rotation.set(0, 0, 0); const holder = inst.pivot.children[0]; holder.position.set(0, 0, 0); holder.rotation.set(0, 0, 0);
    bn.hips.position.set((o.x || 0) / H, HIP + (o.up || 0) / H, 0); bn.hips.quaternion.setFromEuler(eu.set(o.pitch || 0, o.yaw || 0, roll)); bn.chest.quaternion.setFromEuler(eu.set(o.chest || 0, o.twist || 0, -roll * .6)); bn.head.quaternion.setFromEuler(eu.set(o.head || 0, o.look || 0, -roll * .3));
    Qh.copy(bn.hips.quaternion); Qhi.copy(Qh).invert(); Qc.copy(Qh).multiply(bn.chest.quaternion); Qci.copy(Qc).invert();
    for (let i = 0; i < 2; i++) {
      const l = G.legs[i], r = G.arms[i], ub = bn[r.u];
      pa.copy(l.off).applyQuaternion(Qh).add(bn.hips.position); pb.fromArray(o.feet[i]).divideScalar(H); pc.fromArray(o.knee[i]); ik(bn, pa, pb, l.L1, l.L2, pc, Qhi, l.u, l.f, l.Du, l.Df, l.Ui, 1, Qs);
      Qf.setFromEuler(eu.set(o.toe || 0, l.s * (o.toeOut || .35), 0, 'YXZ')); eu.order = 'XYZ'; bn[l.t].quaternion.copy(Qs.invert()).multiply(q9.copy(Qhi).multiply(Qf));
      pd.copy(R.chest).sub(R.hips).applyQuaternion(Qh).add(bn.hips.position); pa.copy(R[r.u]).sub(R.chest).applyQuaternion(Qc).add(pd); pb.fromArray(o.hands[i]).divideScalar(H); pc.fromArray(o.elbow[i]); ik(bn, pa, pb, r.La, r.Lb, pc, Qci, r.u, r.f, r.Du, r.Df, r.Ui, -1, Qs);
    }
  }
  window.RIDE = { pose };

  // 从座位的量法（背有多宽、前面多高）推出手脚放哪：窄的叉开腿骑，宽的坐在上面、脚往前搭
  function riderSpec(w, o) {
    o = o || {}; const lean = o.lean == null ? .34 : o.lean, h = w.half, sty = w.style || o.style || (Math.max(h[0], h[1]) <= .225 && Math.max(h[2] || 0, h[3] || 0) <= .28 ? 'straddle' : 'perch'), sl = cl(-(w.slope || 0), -.45, .45);
    const S = { style: sty, sl, pitch: lean * .5 + sl * .35, chest: lean * .65 - sl * .2, head: -lean * 1.02 - sl * .12, knee: [], feet: [], hands: [], elbow: [], toe: .05, toeOut: .3 };
    const ZS = [.1, .16, .22, .28, .34, .4], at = (a, zs) => { for (const j of zs) if (a[j] != null) return [a[j], ZS[j]]; return null; };
    [1, -1].forEach((s, i) => {
      if (sty === 'straddle') { const x = cl(Math.max(h[2], h[3] * .95, h[1]) + .05, .13, .33), dx = x - .065, dr = Math.sqrt(Math.max(.012, .345 * .345 - dx * dx - .0016)); S.feet[i] = [s * x, -dr + .014, .05]; S.knee[i] = [s * .75, .2, 1]; }
      else { const c = [3, 2, 4, 1].filter(j => w.fz[j] != null && w.fz[j] > -.24 && w.fz[j] < .16); let fy = -.16, fz = .26; if (c.length) { fy = w.fz[c[0]]; fz = ZS[c[0]]; } S.feet[i] = [s * .215, cl(fy + .118, -.2, .24), fz]; S.knee[i] = [s * .75, 1, .3]; S.toe = fy < -.1 ? .35 : .05; }
      const c = at(w.cz, [2, 1, 3]), hy = c ? c[0] : -.05, hz = c ? c[1] : .2; S.hands[i] = [s * (hy > .3 ? .12 : .08), cl(hy + .035, sty === 'perch' ? .12 : .03, .40), hz - .01]; S.elbow[i] = [s * .8, -.4, -.4];
    });
    if (w.hands) S.hands = w.hands.map(a => a.slice()); if (w.feet) S.feet = w.feet.map(a => a.slice()); if (w.knee) S.knee = w.knee.map(a => a.slice()); if (w.toe != null) S.toe = w.toe;
    S.f0 = S.feet.map(a => a.slice()); S.h0 = S.hands.map(a => a.slice()); return S;
  }

  // ---------- ② 坐骑 ----------
  // 步子：off = 四条腿各在一圈的哪里着地（左前、右前、左后、右后），duty = 踩着地的那一段占几成，hz = 全速一秒几步，amp = 腿甩多大，fold = 往前收腿时缩多少，
  // hop = [离地, 落地, 多高]（一圈里腾空的几段），nod = [身子前后晃多少, 什么时候头最低]。没写名字的用 four / two。
  const GAIT = {
    four: { off: [.50, .60, .0, .11], duty: .34, hz: 2.45, amp: .78, fold: .30, hop: [[.36, .54, .10], [.86, 1.06, .07]], nod: [.10, .64] },
    cat: { off: [.52, .63, .0, .10], duty: .30, hz: 2.55, amp: .92, fold: .34, hop: [[.32, .56, .15], [.88, 1.07, .07]], nod: [.115, .66], flex: .16 },
    frog: { off: [.60, .60, .0, .0], duty: .24, hz: 1.75, amp: .95, fold: .38, hop: [[.20, .66, .46]], nod: [.20, .72], flex: .10 },
    slow: { off: [.5, .0, .0, .5], duty: .58, hz: 1.7, amp: .46, fold: .22, hop: [], nod: [.025, .3], sway: .05 },
    two: { off: [.5, .0, .5, .0], duty: .4, hz: 2.4, amp: .7, fold: .2, hop: [[.42, .5, .07], [.92, 1, .07]], nod: [.05, .2] },
  };
  // 试玩用的四只（一只一只看过图挑的）。run / swim / fly：会不会、比表里的速度快多少慢多少；sink：在水里沉下去多深（占座位高度几成）。seat：座位里要手工改的
  const MOUNTS = {
    nightpanther: { zh: '夜影豹', run: 1, gait: 'cat', tail: -.36 },
    hopfrog: { zh: '跳跳蛙', run: .95, swim: .86, gait: 'frog', stroke: 'frog', sink: .52 },
    ferryshell: { zh: '渡船龟', run: .62, swim: 1, gait: 'slow', stroke: 'turtle', sink: .55, seat: { yaw: -42 } },
    echodrake: { zh: '回声龙', run: .85, fly: 1, gait: 'four', wing: 1.12, open: .7, up: .1, tuck: .9, fold: .35, seat: { z: -.095, seatY: .89, slope: 0, style: 'straddle' } },
  };
  const AX = [new T.Vector3(1, 0, 0), new T.Vector3(0, 1, 0), new T.Vector3(0, 0, 1)];
  const [r1, r2, r3, r4, r5] = Qn(5), [v1, v2, v3] = V(3);
  const TAILS = ['tail1', 'tail2', 'tail3', 'tail4'], LEGS = ['leg.fl', 'leg.fr', 'leg.bl', 'leg.br'], LEG2 = ['leg.L', 'leg.R'];

  async function make(id, o) {
    o = o || {}; const sp = DEX.byId[id], conf = MOUNTS[id] || {}, w = Object.assign({}, OW_RIDE.seats[id] || OW_SEATS[id], conf.seat || {}); await Mon3D.preload([sp]); const M = Mon3D.build(sp);
    M.root.scale.setScalar(w.k); M.acts.idle.time = 0; M.acts.idle.play(); M.mixer.update(0); M.root.updateMatrixWorld(true);
    let skin = null; M.root.traverse(q => { if (q.isMesh) { q.receiveShadow = true; q.castShadow = false; q.frustumCulled = false; } if (q.isSkinnedMesh && q.material.side !== T.BackSide && !skin) skin = q; });
    // g 位置和朝向（YXZ：先歪、再仰、再转）→ pit 步子的起伏、压扁 → tl 站着的趴下来 → yw 模型没摆正的转正 → 模型
    const g = new T.Group(), pit = new T.Group(), tl = new T.Group(), yw = new T.Group(); g.add(pit); pit.add(tl); tl.add(yw); yw.add(M.root); yw.rotation.y = -(w.yaw || 0) * Math.PI / 180; tl.rotation.x = (w.tilt || 0) * Math.PI / 180; g.rotation.order = 'YXZ'; g.visible = false;
    if (w.tilt) { g.updateMatrixWorld(true); let y0 = 1e9; skin.skeleton.update(); for (let i = 0; i < skin.geometry.attributes.position.count; i += 3) { skin.getVertexPosition(i, v1).applyMatrix4(skin.matrixWorld); y0 = Math.min(y0, v1.y); } tl.position.y = -y0; M.root.updateMatrixWorld(true); }
    // 每根骨头：静止时的姿势；坐骑的左右 / 上下 / 前后三根轴在它父骨头里是哪个方向（以后转它就不用再算世界矩阵）；它带的那块肉往哪边伸
    const J = {}, sum = new Map(), at = skin.geometry.attributes, sk = skin.skeleton, pos = new T.Vector3();
    for (let i = 0; i < at.position.count; i += 2) { let b = 0, m = -1; for (let c = 0; c < 4; c++) { const a = at.skinWeight.getComponent(i, c); if (a > m) { m = a; b = at.skinIndex.getComponent(i, c); } } pos.fromBufferAttribute(at.position, i).applyMatrix4(skin.bindMatrix).applyMatrix4(sk.boneInverses[b]); let s = sum.get(b); if (!s) sum.set(b, s = [0, 0, 0, 0]); s[0] += pos.x; s[1] += pos.y; s[2] += pos.z; s[3]++; }
    g.updateMatrixWorld(true);
    sk.bones.forEach((b, i) => { const s = sum.get(i), Pi = b.parent.getWorldQuaternion(new T.Quaternion()).invert(), dir = s && s[3] ? new T.Vector3(s[0], s[1], s[2]).divideScalar(s[3]) : null, len = dir ? dir.length() : 0; if (dir) dir.normalize(); const name = b.name;
      J[name] = { b, q0: b.quaternion.clone(), p0: b.position.clone(), s0: b.scale.clone(), ax: AX.map(a => a.clone().applyQuaternion(Pi)), Pi, dir, len, qs: null, side: 0 }; });
    const j = n => J[n] || J[n.replace('.', '')] || null;
    const mt = { id, sp, conf, w, M, g, pit, tl, J, can: { run: conf.run == null ? (conf.swim || conf.fly || o.mode === 'fly' || o.mode === 'swim' ? 0 : 1) : conf.run, swim: conf.swim || (o.mode === 'swim' ? 1 : 0), fly: conf.fly || (o.mode === 'fly' ? 1 : 0) }, top: w.seatY + .8, size: w.k,
      legs: LEGS.map(j), two: !j('leg.fl') && !!j('leg.L'), body: j('body'), spine: j('spine2'), neck: j('neck'), head: j('head'), ears: [j('ear.L'), j('ear.R')], tails: TAILS.map(j).filter(Boolean), fins: [j('fin.L'), j('fin.R'), j('fin.bl'), j('fin.br')], wings: [j('wing.L'), j('wing.R'), j('wing.bl'), j('wing.br')].filter(Boolean), dorsal: j('dorsal') };
    if (mt.two) mt.legs = [null, null, ...LEG2.map(j)]; mt.gait = GAIT[conf.gait] || (mt.legs[0] ? GAIT.four : GAIT.two);
    // 翅膀：先算好「平着张开」要怎么转
    mt.wings.forEach(q => { if (!q.dir) return; q.b.getWorldQuaternion(r1); v1.copy(q.dir).applyQuaternion(r1); q.side = Math.sign(v1.x) || 1; v2.set(q.side, .06, -.18).normalize(); r2.setFromUnitVectors(v1, v2); r3.copy(q.Pi).invert(); q.qs = q.Pi.clone().multiply(r2).multiply(r3).multiply(q.q0); q.span = v2.clone().applyQuaternion(q.Pi); q.big = conf.wing || 1.12; });
    mt.spec = riderSpec(w, { lean: .4 }); mt.S = { p: 0, fp: 0, amp: 0, wing: 0, lift: 0, pitch: 0, sq: 0, sqv: 0, lean: .1, roll: 0, look: 0, turn: 0, acc: 0, glide: 0, beat: 0, t: Math.random() * 9, spread: 0, sweep: 0, neck: 0, yb: 0, stroke: 0, step: 0, armt: 0 };
    mt.seat = (w.x || 0) * w.k; mt.tick = (dt, st) => tick(mt, dt, st); mt.act = (S, dt) => { }; mt.dispose = () => { sk.dispose(); Mon3D.dispose(M); };
    return mt;
  }

  // 转一根骨头：a 点头、b 转头、c 歪头（坐骑的三根轴），fold：顺着肉的方向缩短多少（收腿）
  function turn(q, a, b, c, fold) {
    if (!q) return; const u = q.b; u.quaternion.copy(q.q0); if (a) u.quaternion.premultiply(r1.setFromAxisAngle(q.ax[0], a)); if (c) u.quaternion.premultiply(r1.setFromAxisAngle(q.ax[2], c)); if (b) u.quaternion.premultiply(r1.setFromAxisAngle(q.ax[1], b));
    if (fold != null && q.dir) { const d = q.dir; u.scale.set(q.s0.x * (1 - fold * d.x * d.x), q.s0.y * (1 - fold * d.y * d.y), q.s0.z * (1 - fold * d.z * d.z)); }
  }
  // 一条腿在一圈里的角度（负 = 往前）和收多少：踩着的时候匀速往后，离地以后先收、再往前甩出去
  let legA = 0, legF = 0;
  function leg(q, duty, A, fold) { if (q < duty) { legA = lerp(-A, A, q / duty); legF = 0; } else { const u = (q - duty) / (1 - duty); legA = A * cos(Math.PI * ss(0, .92, u)); legF = fold * sin(Math.PI * Math.pow(u, .8)); } }

  // ---------- ③ 这一帧怎么摆 ----------
  // st：{ mode: 'run'|'swim'|'fly', v 现在多快（格/秒）, k 占全速几成, turn 往哪拐 −1…1（+ = 往左）, acc 加速 −1…1, climb 往上 −1…1, dive 俯冲 0…1, brake 落地前扇翅膀减速 0…1 }；K.pose：把一圈定在哪（截图用）
  function tick(mt, dt, st) {
    const S = mt.S, G = mt.gait, k = cl(st.k, 0, 1.25), e = r => 1 - Math.exp(-dt * r); S.t += dt; const t = S.t, mode = st.mode;
    S.turn += (st.turn - S.turn) * e(7); S.acc += (st.acc - S.acc) * e(7); S.amp += ((k > .02 ? 1 : 0) * cl(k * 2.2, 0, 1) - S.amp) * e(9);
    // 压一下再弹回来（起跳、落地、急停）
    { const n = 2; for (let i = 0; i < n; i++) { const h = dt / n; S.sqv += (-S.sq * 190 - S.sqv * 15) * h; S.sq += S.sqv * h; } S.sq = cl(S.sq, -.22, .3); }
    let lift = 0, pitch = 0, bodyA = 0, headA = 0, headB = S.turn * .30, sway = 0, surge = 0, rideUp = 0, rideP = 0; const idle = 1 - S.amp;
    for (const q of mt.tails) q.b.quaternion.copy(q.q0);

    if (mode === 'run') {
      const gal = ss(.30, .62, k), hz = lerp(Math.min(1.35, G.hz * .7), G.hz, cl(k, 0, 1)) * (k > 1 ? 1 + (k - 1) * .5 : 1); if (S.amp > .02) S.p = frac(S.p + dt * hz); if (st.phase != null) S.p = st.phase;
      const p = S.p, A = lerp(.30, G.amp, cl(k, 0, 1)) * S.amp, trot = [0, .5, .5, 0], duty = lerp(.52, G.duty, gal);
      for (let i = 0; i < 4; i++) { const q = mt.legs[i]; if (!q) continue; const off = lerp(trot[i], G.off[i], G.off === GAIT.slow.off ? 1 : gal); leg(frac(p - off), duty, A, G.fold * S.amp); const skid = Math.max(0, -S.acc) * (i < 2 ? -.34 : -.20) + Math.max(0, S.acc) * (i < 2 ? .10 : .22); turn(q, legA + skid * cl(k * 3 + idle * .4, 0, 1), 0, (i % 2 ? -1 : 1) * Math.abs(S.turn) * -.06, legF); }
      for (const [a, b, h] of G.hop) { const q = p < a && b > 1 ? p + 1 : p; if (q > a && q < b) { const u = (q - a) / (b - a); lift += 4 * u * (1 - u) * h * gal * S.amp; } }
      lift += Math.abs(sin(TAU * p)) * .035 * (1 - gal) * S.amp;
      const nod = cos(TAU * (p - G.nod[1])) * G.nod[0] * lerp(.35, 1, gal) * S.amp; pitch = nod - S.acc * .085; bodyA = sin(TAU * (p - G.nod[1])) * (G.flex || .06) * gal * S.amp; headA = -nod * .9 - bodyA * .8 + S.acc * .06; sway = (G.sway || .012) * sin(TAU * p) * S.amp;
      rideUp = Math.max(0, sin(TAU * (p - (G.hop[0] ? (G.hop[0][0] + G.hop[0][1]) / 2 - .12 : .2)))) * .045 * gal * S.amp; rideP = -nod * .7;
      S.step = p;
      mt.tails.forEach((q, i) => turn(q, (mt.conf.tail || -.1) * cl(.62 + k * .5, 0, 1) * (i ? .55 : 1) + sin(TAU * (p - .1 * i) + 1) * .13 * S.amp + sin(t * 1.3 - i) * .03 * idle, -S.turn * .30 + sin(t * 1.7 - i * .7) * .16 * idle + sin(TAU * p - i) * .05 * S.amp, 0));
      { const op = mt.conf.open || 0; S.spread += (op - S.spread) * e(5); S.sweep += ((mt.conf.tuck || 0) - S.sweep) * e(5); const fo = cl(S.sweep / (mt.conf.tuck || 1), 0, 1) * (mt.conf.fold || 0); mt.wings.forEach(q => wing(q, S.spread + .16 * S.amp * gal * (1 - op), (.10 + lift * .9) * (1 - op * .6) + op * (mt.conf.up || 0) + S.amp * .04 * sin(TAU * p) + idle * op * .03 * sin(t * 1.5), S.sweep, 0, fo)); }   // 平时翅膀立在背上、会挡住人的：open 在地上也撑开几成、up 抬多高（负 = 垂下去）、tuck 往后收多少、fold 折起来短几成
      mt.fins.forEach((q, i) => turn(q, 0, 0, (i % 2 ? -1 : 1) * (.08 * sin(TAU * p) * S.amp + .05 * sin(t * 2) * idle)));
    } else if (mode === 'fly') {
      // 拍几下、滑一会儿；往上飞和起飞一直使劲拍，俯冲收着翅膀不拍，落地前大力往前扇
      const up = cl(st.climb, 0, 1), dv = st.dive || 0, br = st.brake || 0, eff = cl(Math.max(up, br, st.boost || 0), 0, 1);
      S.beat += dt; const cyc = 5.4, gl = eff > .15 ? 0 : dv > .25 ? 1 : ss(2.7, 3.1, S.beat % cyc) * (1 - ss(cyc - .35, cyc, S.beat % cyc)); S.glide += (gl - S.glide) * e(5);
      const hz = lerp(1.35, 2.15, eff) * lerp(1, .55, S.glide); S.fp = frac(S.fp + dt * hz); if (st.phase != null) { S.fp = st.phase; S.glide = dv > .25 ? 1 : 0; }
      const p = S.fp, dn = .42, x = p < dn ? cos(Math.PI * p / dn) : -cos(Math.PI * (p - dn) / (1 - dn)), upS = p < dn ? 0 : sin(Math.PI * (p - dn) / (1 - dn)), A = lerp(lerp(.52, .80, eff), .05, S.glide);   // x：1 翅膀在最上面、−1 在最下面；往下拍快、往上收慢
      S.spread += (1 - S.spread) * e(6); S.sweep += (dv * .62 - br * .25 - S.sweep) * e(4);
      let f = x * A + lerp(.10, .24, S.glide) + sin(t * 1.9) * .02; if (f > 0) f *= ss(.2, .9, S.spread); /* 翅膀还没张开就先别往上抬，不然两片会在背后叉起来 */ mt.wings.forEach((q, i) => wing(q, S.spread, f - (q.side * S.turn) * .10, S.sweep, (p < dn ? .22 : -.16) * A + br * .5, upS * .16 * (1 - S.glide) + dv * .12));
      lift = -x * .10 * A * 1.6 + sin(t * 1.1) * .03; pitch = -br * .34 + (p < dn ? -.03 : .02) * A; bodyA = 0; headA = -pitch * .8 + S.acc * .04 - st.climb * .16; headB = S.turn * .42;
      mt.legs.forEach((q, i) => turn(q, (i < 2 ? lerp(1.0, -.35, br) : lerp(1.15, -.25, br)) + sin(t * 2.3 + i) * .05, 0, 0, (i < 2 ? .22 : .12) * (1 - br)));
      mt.tails.forEach((q, i) => turn(q, sin(t * 2.2 - i * .8) * .07 + st.climb * .10 + x * .05 * A - .05, -S.turn * .26 + sin(t * 1.4 - i * .7) * .07, 0));
      mt.fins.forEach((q, i) => turn(q, 0, 0, (i % 2 ? -1 : 1) * .2 * x * A)); rideP = 0; rideUp = dv * .02;
    } else {
      // 游：蛙 = 收腿、猛蹬、滑一段；龟 = 前腿像桨一样往后划、后腿轮流打水；鱼和蛇 = 尾巴甩
      const frog = mt.conf.stroke === 'frog', tur = mt.conf.stroke === 'turtle', hz = frog ? lerp(.55, 1.15, k) : tur ? lerp(.45, 1.0, k) : lerp(.7, 1.9, k); S.fp = frac(S.fp + dt * hz); if (st.phase != null) S.fp = st.phase; const p = S.fp, a = lerp(.35, 1, cl(k, 0, 1));
      if (frog) { const q = p < .22 ? ss(0, .22, p) : p < .55 ? 1 : 1 - ss(.55, .98, p), B = lerp(-.55, 1.30, q) * a; turn(mt.legs[2], B, 0, .42 * (1 - q) * a, .30 * (1 - q)); turn(mt.legs[3], B, 0, -.42 * (1 - q) * a, .30 * (1 - q)); const h = lerp(1.05, -.35, p < .3 ? 0 : sin(Math.PI * (p - .3) / .7)); turn(mt.legs[0], h * a, 0, .25, .2); turn(mt.legs[1], h * a, 0, -.25, .2); surge = (q - .5) * .20 * a; pitch = -.06 + (q - .5) * .10 * a; lift = q * .05 * a; }
      else if (mt.legs[2]) { const row = p < .4 ? cos(Math.PI * p / .4) : -cos(Math.PI * (p - .4) / .6), back = p < .4 ? 1 : 0; for (let i = 0; i < 4; i++) { const q = mt.legs[i], s = i % 2 ? -1 : 1; if (!q) continue; if (i < 2) turn(q, -row * .75 * a + .15, 0, s * (.62 + (back ? 0 : .28) * a), .04); else turn(q, .75 + sin(TAU * p * 2 + i * Math.PI) * .38 * a, 0, s * .28, .06); } surge = -row * .07 * a; pitch = -.03 - row * .03 * a; lift = -row * .025 * a; }
      const flat = mt.conf.flat; mt.tails.forEach((q, i) => { const s = sin(TAU * (p - i * .13)) * (mt.legs[2] ? .16 : .34) * a; turn(q, flat ? s : 0, (flat ? 0 : s) - S.turn * .22, 0); });
      mt.fins.forEach((q, i) => turn(q, .2 * sin(TAU * p + i) * a, 0, (i % 2 ? -1 : 1) * (.12 + .28 * sin(TAU * p)) * a)); headB = S.turn * .32 - (mt.legs[2] ? 0 : sin(TAU * p) * .10 * a); headA = -pitch * .7 - .05; pitch += -Math.max(0, S.acc) * .10; sway = sin(TAU * p * .5) * .015; mt.wings.forEach(q => wing(q, .12, .1, 0, 0));
      rideP = -pitch * .5;
    }
    // 站着：喘气、慢慢左右看
    const br2 = sin(t * 1.9) * idle; headB += (sin(t * .43) * .22 + sin(t * .19 + 2) * .16) * idle * (mode === 'fly' ? 0 : 1); headA += br2 * .025;
    turn(mt.body, bodyA, S.turn * .05, sway); if (mt.body) mt.body.b.scale.copy(mt.body.s0).multiplyScalar(1 + br2 * .007); turn(mt.spine, -bodyA * .8, S.turn * .07, 0); if (mt.neck) { turn(mt.neck, headA * .5, headB * .5, 0); turn(mt.head, headA * .5, headB * .5, 0); } else turn(mt.head, headA, headB, -S.turn * .06);
    mt.ears.forEach((q, i) => turn(q, -.30 * cl(k, 0, 1) - lift * .5 + sin(t * 3.1 + i * 2) * .03, 0, 0));
    S.lift = lift * mt.w.k; S.pitch = pitch; mt.pit.position.set(0, S.lift, surge); mt.pit.rotation.x = pitch; mt.pit.scale.set(1 + S.sq * .45, 1 - S.sq, 1 + S.sq * .45);
    // 骑着的人：快了趴低、拐弯往里压、头看着要去的方向；步子颠起来时屁股离开一点，手脚还在原来的地方
    const wantLean = mode === 'run' ? lerp(.10, mt.spec.style === 'perch' ? .60 : .78, cl(k, 0, 1)) + S.acc * .16 : mode === 'fly' ? lerp(.40, .78, st.dive || 0) - (st.brake || 0) * .35 + st.climb * .10 : lerp(.12, .42, cl(k, 0, 1)); S.lean += (wantLean - S.lean) * e(5); S.roll += (S.turn * (mode === 'fly' ? .16 : .20) - S.roll) * e(6); S.look += (S.turn * .5 - S.look) * e(5);
    const R = mt.spec, L = S.lean, sl = R.sl, y = (R.style === 'perch' ? .5 : 1) * rideUp * (1 + (mt.gait === GAIT.frog ? .6 : 0)); S.yb += (y - S.yb) * e(22);
    R.pitch = L * .5 + sl * .35 + rideP * .5; R.chest = L * .65 - sl * .2 + rideP * .3 + br2 * .012; R.head = -L * 1.02 - sl * .12 - rideP * .5; R.roll = -S.roll; R.look = S.look; R.twist = S.turn * .10; R.up = S.yb;
    return S;
  }
  // 翅膀：spread 张开几成（0 = 模型原来的样子），f 抬多高（弧度），sweep 往后收，tw 前缘往下压，fold 往里缩
  function wing(q, spread, f, sweep, tw, fold) {
    if (!q.qs) return; const u = q.b, s = q.side; u.quaternion.copy(q.q0).slerp(q.qs, spread); if (tw) u.quaternion.premultiply(r1.setFromAxisAngle(q.span, s * tw * spread)); u.quaternion.premultiply(r1.setFromAxisAngle(q.ax[1], s * sweep)); u.quaternion.premultiply(r1.setFromAxisAngle(q.ax[2], s * f));
    const d = q.dir, z = 1 + ((q.big || 1) - 1) * spread; fold = fold || 0; u.scale.set(q.s0.x * z * (1 - fold * d.x * d.x), q.s0.y * z * (1 - fold * d.y * d.y), q.s0.z * z * (1 - fold * d.z * d.z));
  }
  const seats = {"seawolf":{"score":1.3001,"y":0.6651,"z":0.06,"slope":0.0027,"flat":1,"hit":0,"cls":0,"top":1.149,"k":1.6527,"x":0.0066,"tilt":0,"yaw":0,"nat":0.887,"natTall":1.02,"grow":1.8634,"seatY":1.0992,"topW":1.899,"half":[0.247,0.302,0.335,0.351,0.345],"fz":[0.379,0.433,0.459,0.478,0.584,0.637],"cz":[0.069,0.333,0.401,0.478,0.531,0.547]},"blazehound":{"score":1.1648,"y":0.6279,"z":-0.06,"slope":0.0972,"flat":1,"hit":0,"cls":0,"top":1.1432,"k":1.1739,"x":-0.12,"tilt":0,"yaw":0,"nat":0.7,"natTall":0.805,"grow":1.677,"seatY":0.7371,"topW":1.342,"half":[0.217,0.236,0.256,0.267,0.269],"fz":[0.014,0.092,0.196,0.243,0.297,0.416],"cz":[0.023,0.065,0.179,0.418,0.389,0.46]},"nightpanther":{"score":1.2753,"y":0.7572,"z":-0.04,"slope":-0.0823,"flat":1,"hit":0,"cls":-0.0198,"top":1.1506,"k":1.286,"x":-0.0607,"tilt":0,"yaw":0,"nat":0.84,"natTall":0.966,"grow":1.5309,"seatY":0.9738,"topW":1.4796,"half":[0.219,0.253,0.298,0.311,0.325],"fz":[-0.004,0.028,0.095,0.138,0.248,0.315],"cz":[0.014,0.044,0.096,0.132,0.239,0.306]},"watchdog":{"score":1.259,"y":0.7923,"z":-0.2,"slope":0.0263,"flat":1,"hit":0,"cls":0,"top":1.2137,"k":1.1988,"x":0.0055,"tilt":0,"yaw":0,"nat":0.77,"natTall":0.9094,"grow":1.5569,"seatY":0.9499,"topW":1.455,"half":[0.194,0.251,0.312,0.35,0.381],"fz":[-0.012,-0.004,0.034,0.348,0.4,0.452],"cz":[0.006,0.019,0.044,0.368,0.415,0.466]},"oakbear":{"score":1.1615,"y":0.6365,"z":0.34,"slope":-0.0021,"flat":1,"hit":0,"cls":-0.0444,"top":0.7512,"k":1.3148,"x":-0.0922,"tilt":55,"yaw":0,"nat":0.887,"natTall":1.02,"grow":1.4824,"seatY":0.8369,"topW":0.9876,"half":[0.175,0.218,0.276,0.31,0.453],"fz":[-0.02,-0.02,-0.03,-0.045,-0.065,-0.084],"cz":[0.001,-0.002,-0.01,-0.028,-0.044,-0.07]},"skydragon":{"score":0.9758,"y":0.6415,"z":0.34,"slope":0.2211,"flat":1,"hit":0,"cls":0,"top":1.1034,"k":1.5723,"x":-0.0015,"tilt":55,"yaw":0,"nat":0.8389,"natTall":1.0159,"grow":1.8742,"seatY":1.0087,"topW":1.7349,"half":[0.246,0.297,0.324,0.367,0.435],"fz":[0.056,0.099,0.146,0.221,0.221,0.23],"cz":[0.027,0.041,0.126,0.156,0.156,0.154]},"echodrake":{"score":0.7071,"y":0.5082,"z":0.1,"slope":-0.0305,"flat":0.68,"hit":0.1,"cls":0,"top":1.1501,"k":2.0416,"x":0.0152,"tilt":0,"yaw":0,"nat":0.887,"natTall":1.02,"grow":2.3018,"seatY":1.0376,"topW":2.348,"half":[0.188,0.228,0.291,0.324,0.344],"fz":[0.462,0.343,0.343,0.252,0.222,0.662],"cz":[0.306,0.5,0.544,0.821,0.844,0.89]},"peakdrake":{"score":1.2358,"y":0.5725,"z":0.1,"slope":0.0075,"flat":0.963,"hit":0,"cls":0,"top":1.0964,"k":1.2312,"x":0.0026,"tilt":0,"yaw":0,"nat":0.77,"natTall":0.8855,"grow":1.599,"seatY":0.7049,"topW":1.3499,"half":[0.175,0.177,0.203,0.215,0.219],"fz":[0.503,0.484,0.449,-0.015,null,0.251],"cz":[0.067,0.065,0.345,0.465,0.484,0.493]},"stardragon":{"score":0.9313,"y":0.7843,"z":0.34,"slope":0.0404,"flat":0.8163,"hit":0,"cls":-0.0102,"top":1.1486,"k":1.6557,"x":-0.12,"tilt":25,"yaw":0,"nat":0.887,"natTall":1.02,"grow":1.8667,"seatY":1.2986,"topW":1.9016,"half":[0.308,0.387,0.447,0.4,0.42],"fz":[0.085,0.17,0.176,0.176,0.124,0.124],"cz":[0.061,0.085,0.153,0.163,0.292,0.295]},"festivalwing":{"score":1.2214,"y":0.5743,"z":0.14,"slope":0.0825,"flat":1,"hit":0,"cls":0,"top":1.1474,"k":1.6557,"x":0.0168,"tilt":0,"yaw":0,"nat":0.887,"natTall":1.02,"grow":1.8667,"seatY":0.9508,"topW":1.8997,"half":[0.121,0.25,0.317,0.397,0.433],"fz":[-0.059,0.046,0.427,0.427,null,null],"cz":[0.066,0.338,0.728,0.745,0.787,0.828]},"jetfalcon":{"score":1.1673,"y":0.6242,"z":0.42,"slope":-0.006,"flat":1,"hit":0,"cls":-0.0281,"top":0.8872,"k":0.9712,"x":-0.0063,"tilt":40,"yaw":0,"nat":0.6027,"natTall":0.6931,"grow":1.6115,"seatY":0.6062,"topW":0.8617,"half":[0.184,0,0,0.227,0.189],"fz":[-0.023,-0.014,0.03,0.076,0.097,0.107],"cz":[0,0.04,0.083,0.11,0.127,0.127]},"stormeagle":{"score":1.2032,"y":0.6602,"z":0.4,"slope":0.0797,"flat":1,"hit":0,"cls":0,"top":0.8898,"k":1.6557,"x":0.0209,"tilt":40,"yaw":0,"nat":0.887,"natTall":1.02,"grow":1.8667,"seatY":1.093,"topW":1.4732,"half":[0.288,0,0,0,0],"fz":[0.001,0.005,0.008,0.021,0.033,0.065],"cz":[0.007,0.011,0.022,0.035,0.063,0.092]},"swordfish":{"score":0.2284,"y":0.8291,"z":-0.26,"slope":0.4896,"flat":0.8926,"hit":0,"cls":-0.5785,"top":1.1962,"k":0.9526,"x":-0.0008,"tilt":0,"yaw":0,"nat":0.6888,"natTall":0.7921,"grow":1.3829,"seatY":0.7897,"topW":1.1395,"half":[0.171,0.193,0.213,0.218,0.217],"fz":[-0.029,-0.027,null,null,null,null],"cz":[0.024,null,null,null,null,null]},"seadragon":{"score":0.6009,"y":0.3484,"z":-0.18,"slope":0.0314,"flat":0.8163,"hit":0,"cls":0,"top":1.1494,"k":1.4656,"x":-0.12,"tilt":0,"yaw":0,"nat":0.6888,"natTall":0.7921,"grow":2.1278,"seatY":0.5106,"topW":1.6846,"half":[0.642,0.674,0.691,0.677,0.624],"fz":[0.784,0.84,0.948,0.969,0.975,0.977],"cz":[0.78,0.873,0.946,0.969,0.974,0.978]}};
  window.OW_RIDE = { riderSpec, make, MOUNTS, GAIT, seats };
})();
