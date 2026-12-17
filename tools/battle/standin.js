// 回声岛 · 在原地打：替身战斗（只给 tools/battle/live.js、tests/battle-live.test.js 用，游戏不加载）
// 真正的 battle3d.js 还没接上的时候，用两只怪兽 + 一个慢慢绕的镜头 + 假的爆炸，把世界借出来的那一份（H）每样都用一遍：
//   window.__standIn(H, { me, foe }) → B（step / render / cam / active，和合同 §3.1 的 B 一样），外加
//   B.shot(名字)      镜头：'home' 平常、'orbit' 慢慢绕、'low' 贴地仰拍、'close' 特写、'wide' 拉远、'me' / 'foe' 从一边的身后看
//   B.blast(颜色, 大不大) 假的一招：压暗 → 光 → 冲击波 + 草倒 + 扭曲 + 径向模糊；B.dispose()
//   window.__fakeBattle()   把 MonsterGame.battle 换成替身（world.js 照常走开战、收摊那一套）；window.__endBattle(结果) 收摊
(function () {
  const PI = Math.PI, lerp = (a, b, k) => a + (b - a) * k, ease = k => k * k * (3 - 2 * k), clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  window.__standIn = (H, o) => {
    o = o || {};
    const T3 = window.THREE, M3 = window.Mon3D, scene = new T3.Scene(), cam = new T3.PerspectiveCamera(38, 1, .25, 400), L = H.light, trash = [];
    const hemi = new T3.HemisphereLight(L.hemi[0], L.hemi[1], L.hemi[2]), sun = new T3.DirectionalLight(L.sun[0], L.sun[1]); sun.position.set(...L.sun[2]).multiplyScalar(10); scene.add(hemi, sun);
    // 脚下的圆影子
    const cv = document.createElement('canvas'); cv.width = cv.height = 64; const g = cv.getContext('2d'), gr = g.createRadialGradient(32, 32, 4, 32, 32, 31); gr.addColorStop(0, 'rgba(20,26,50,.62)'); gr.addColorStop(.6, 'rgba(20,26,50,.4)'); gr.addColorStop(1, 'rgba(20,26,50,0)'); g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
    const blobT = new T3.CanvasTexture(cv), blobM = new T3.MeshBasicMaterial({ map: blobT, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 }), blobG = new T3.PlaneGeometry(2, 1.5); trash.push(blobT, blobM, blobG);
    const A = {};
    const put = (side, sp) => {
      const x = side === 'me' ? -1.75 : 1.75; let R = null;
      if (M3 && sp && M3.hasModel && M3.hasModel(sp) && M3.isLoaded(sp)) { try { R = M3.build(sp, { unique: true }); } catch (e) { R = null; } }
      const root = new T3.Group(); let h = 1.3;
      if (R) { const k = 1.2 / Math.max(1, R.height * .9); R.root.scale.multiplyScalar(k); root.add(R.root); h = R.height * k; }
      else { const c = new T3.Mesh(new T3.CapsuleGeometry(.42, .5, 6, 14), new T3.MeshToonMaterial({ color: side === 'me' ? '#f08a3c' : '#4f7fe0' })); c.position.y = .68; root.add(c); trash.push(c.geometry, c.material); }
      root.position.set(x, H.y(x, 0), 0); root.rotation.y = side === 'me' ? PI * .36 : -PI * .36;
      const b = new T3.Mesh(blobG, blobM); b.rotation.x = -PI / 2; b.position.set(x, H.y(x, 0) + .03, 0); b.renderOrder = 1; scene.add(root, b); A[side] = { root, R, h, x };
    };
    put('me', o.me); put('foe', o.foe);
    // 假爆炸：一个发光的球 + 一圈贴地的环
    const add = c => { const m = new T3.MeshBasicMaterial({ color: c, transparent: true, blending: T3.AdditiveBlending, depthWrite: false }); trash.push(m); return m; };
    const sg = new T3.IcosahedronGeometry(1, 3), bm = add('#ffd08a'), ball = new T3.Mesh(sg, bm), cm = add('#ffffff'), core = new T3.Mesh(sg, cm); trash.push(sg); ball.visible = core.visible = false; scene.add(ball, core);
    const look = new T3.Vector3(0, .78, 0), pos = new T3.Vector3(), lk = new T3.Vector3(); let t = 0, mode = o.shot || 'home', swing = 0, fx = null, dead = false;
    const from = { p: new T3.Vector3(H.cam0.pos.x, H.cam0.pos.y, H.cam0.pos.z), l: new T3.Vector3(H.cam0.look.x, H.cam0.look.y, H.cam0.look.z), f: H.cam0.fov };
    const home = () => { const { w, h } = H.size(), a = w / h; return clamp(6.9 * (1 + .8 * (1 - a) / .54), 6.9, 12.6); };
    const hf = () => { const { w, h } = H.size(); return 2 * Math.atan(Math.max(Math.tan(19 * PI / 180), 2.5 / (home() * w / h))) * 180 / PI; };
    function want() {
      const D = home(), a = t * .25;
      if (mode === 'orbit') { const q = o.ang != null ? o.ang : Math.sin(a) * .5; pos.set(Math.sin(q) * D, 1.9, Math.cos(q) * D); lk.copy(look); return hf(); }
      if (mode === 'low') { pos.set(-.6, .22, D * .62); lk.set(0, 1.0, 0); return 46; }
      if (mode === 'close') { pos.set(.55, 1.1, 3.1); lk.set(1.75, .75, 0); return 40; }
      if (mode === 'wide') { pos.set(D * .35, 4.2, D * 1.15); lk.set(0, .4, 0); return 42; }
      if (mode === 'me') { pos.set(-4.6, 1.75, 2.4); lk.set(.9, .7, -.1); return 44; }
      if (mode === 'foe') { pos.set(4.6, 1.75, 2.4); lk.set(-.9, .7, -.1); return 44; }
      pos.set(0, 1.35 + D * .05, D); lk.copy(look); return hf();
    }
    const B = {
      cam, scene, A, steps: 0, draws: 0,
      active: () => !dead && (!!fx || swing < 1 || mode === 'orbit'),
      shot(m, ang) { mode = m; if (ang != null) o.ang = ang; from.p.copy(cam.position); from.f = cam.fov; from.l.copy(lk); swing = 0; },
      cut(m, ang) { mode = m; if (ang != null) o.ang = ang; swing = 1; },
      blast(col, big) { if (!fx) fx = { t: 0, col: col || '#ff8a3c', big: big !== false, hit: false }; },
      freeze(k) { B.hold = k; },   // 把假爆炸停在第几秒（拍照用）；null 放开
      get fx() { return fx; },
      step(now, dt) {
        if (dead) return; B.steps++; t += dt; swing = Math.min(1, swing + dt / (o.calm ? .01 : 1.1));
        const { w, h } = H.size(), f = want(), k = ease(swing); cam.position.lerpVectors(from.p, pos, k); const l = new T3.Vector3().lerpVectors(from.l, lk, k);
        cam.aspect = w / h; cam.fov = lerp(from.f, f, k);
        const g = H.y(cam.position.x, cam.position.z) + .25; if (cam.position.y < g) cam.position.y = g;
        ['me', 'foe'].forEach(s => { if (A[s].R) M3.animate(A[s].R, now, dt); });
        const F = H.fx; F.lights.length = 0; F.distort.length = 0; F.mood.k = 0; F.radial.k = 0; F.chroma = 0; F.bloom = 1; F.veil.k = 0; ball.visible = core.visible = false;
        if (fx) {
          fx.t = B.hold != null ? B.hold : fx.t + dt; const q = fx.t, x = 1.75, y = .7;
          const mood = Math.min(1, q / .45) * (1 - clamp((q - 1.9) / .7, 0, 1)); F.mood.k = mood * (fx.big ? .85 : .4); F.mood.col = fx.mcol || '#2a1f52'; F.mood.sky = fx.msky || '#141a44';
          if (q < .8) F.lights.push({ x: -1.4, y: .8, z: .2, r: 3.2, col: fx.col, k: q / .8 * 1.3 });
          if (q >= .8) {
            const e = q - .8; if (!fx.hit) { fx.hit = true; H.shock(x, 0, { r: fx.big ? 7 : 4, amt: fx.big ? 1.2 : .7, ms: 900 }); H.wind(1, .2, fx.big ? 1 : .5, 1200); }
            const r = .3 + 1.5 * (1 - Math.exp(-e * 5)), a = Math.max(0, 1 - e / .7); ball.visible = core.visible = a > 0; ball.position.set(x, y, 0); core.position.copy(ball.position); ball.scale.setScalar(r); core.scale.setScalar(r * .55); bm.color.set(fx.col); bm.opacity = a * .8; cm.opacity = a * a;
            F.lights.push({ x, y: y + .3, z: .6, r: 6.5, col: fx.col, k: 2.4 * Math.max(0, 1 - e / .9) }); F.distort.push({ x, y, z: 0, r: .4 + e * 5.5, amt: Math.max(0, 1 - e / .55), ring: true }); F.distort.push({ x: x - .2, y: y + .6, z: 0, r: 1.3, amt: Math.max(0, 1 - e / 1.1) * .8, ring: false });
            F.radial.x = x; F.radial.y = y; F.radial.z = 0; F.radial.k = fx.big ? Math.max(0, 1 - e / .32) * .9 : 0; F.chroma = Math.max(0, 1 - e / .28); F.bloom = 1 + 1.4 * Math.max(0, 1 - e / .6); F.veil.col = '#fff4e0'; F.veil.k = fx.big ? Math.max(0, .5 - e / .16 * .5) : 0;
          }
          if (q > 2.7 && B.hold == null) fx = null;
        }
        const s = cam.position, sh = fx && fx.t > .8 ? Math.max(0, 1 - (fx.t - .8) / .4) * .05 : 0; cam.position.set(s.x + Math.sin(now * .09) * sh, s.y + Math.cos(now * .11) * sh, s.z); cam.lookAt(l); cam.updateProjectionMatrix(); cam.updateMatrixWorld();
      },
      render(r) { if (dead) return; B.draws++; r.render(scene, cam); },
      dispose() { if (dead) return; dead = true; ['me', 'foe'].forEach(s => { if (A[s].R) { A[s].R.root.traverse(q => { if (q.isSkinnedMesh && q.skeleton) q.skeleton.dispose(); }); M3.dispose(A[s].R); } }); trash.forEach(q => q.dispose()); hemi.dispose(); sun.dispose(); },
    };
    H.attach(B);
    return B;
  };
  // 怪兽战斗换成替身：开战 → 等 o.wait 毫秒（装成模型在下载）→ 接上；window.__endBattle('win') 收摊
  window.__fakeBattle = (cfg) => {
    cfg = cfg || {}; const E = EchoWorld._debug().E, MG = window.MonsterGame; if (!MG.__real) { MG.__real = MG.battle; MG.__realRehost = MG.rehost; }
    MG.battle = (kind, z, o) => {
      window.__sb = null; window.__opts = o; window.__H = o.world || null;
      E.show('battle'); const bt = document.getElementById('battle'); if (bt) { bt.style.background = 'transparent'; bt.innerHTML = ''; }
      const sp = id => window.DEX && DEX.byId[id], me = sp(cfg.me || 'emberpup'), foe = sp(cfg.foe || 'nibbler');
      const go = () => { if (o.world && window.__opts === o) window.__sb = window.__standIn(o.world, { me, foe, shot: cfg.shot, calm: cfg.calm }); };
      const t0 = performance.now(); if (window.Mon3D && Mon3D.preload) Mon3D.preload([me, foe].filter(Boolean));
      const tick = () => { const ok = !window.Mon3D || !Mon3D.hasModel || [me, foe].every(s => !s || !Mon3D.hasModel(s) || Mon3D.isLoaded(s)); if (performance.now() - t0 >= (cfg.wait || 0) && (ok || performance.now() - t0 > 2500)) go(); else setTimeout(tick, 30); };
      tick();
      window.__endBattle = res => { const B = window.__sb, cb = o.onEnd; window.__opts = null; if (B) { o.world && window.__H && (window.__H.out = cfg.out || null); B.dispose(); } window.__sb = null; return cb(res || 'win'); };
      return true;
    };
    MG.rehost = H => { const o = window.__opts; window.__H = H; if (window.__sb) { try { window.__sb.dispose(); } catch (e) { /* 老画面没了 */ } window.__sb = null; } if (H && o) { o.world = H; const sp = id => window.DEX && DEX.byId[id]; window.__sb = window.__standIn(H, { me: sp(cfg.me || 'emberpup'), foe: sp(cfg.foe || 'nibbler'), shot: cfg.shot, calm: true }); } };
  };
})();
