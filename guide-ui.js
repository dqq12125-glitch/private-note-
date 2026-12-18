// 回声岛 · 指路的画面这一半（怎么走是 guide.js 算的）：「📍 现在要做」前面的小箭头和步数、点一下地上亮起来的一串脚印、目标上面飘着的小牌子
// world.js 在 init() 里建一个（EchoGuideUI.make），每画一帧前叫一次 tick()；三种 3D 渲染器用 fx3d() 画，2D 用 draw2d()。
// 路不是每一帧都算：目标、地图、徽章、剧情变了才重新找要经过哪几张图；主角换了一格才看一眼，还在路上就只把走过的掐掉，走偏了才在这张图里重算（最多每秒 5 次）
(function () {
  'use strict';
  if (window.EchoI18n) window.EchoI18n.add({
    zh: {
      'gd.n': '{n} 步', 'gd.at': '到了',
      'gd.here': '就在这附近，找找看',
      'gd.go.map': '▶ 点这里，跟着地上亮起来的脚印走',
      'gd.set.label': '指路', 'gd.set.on': '开', 'gd.set.off': '关',
      'gd.set.note': '左上角的目标前面有一个小箭头，指着现在该往哪边走；点一下目标，地上会亮起一串脚印。要自己动脑筋找的不会指出来。',
    },
    en: {
      'gd.n': { one: '{n} step', other: '{n} steps' }, 'gd.at': 'Here',
      'gd.here': 'Somewhere around here, take a look',
      'gd.go.map': '▶ Tap here and follow the glowing footprints',
      'gd.set.label': 'Show the way', 'gd.set.on': 'On', 'gd.set.off': 'Off',
      'gd.set.note': 'A small arrow next to your goal at the top left points the way. Tap the goal to light up footprints on the ground. Puzzles you should solve yourself are never given away.',
    },
  });
  const tx = (k, p) => (window.EchoI18n ? window.EchoI18n.t(k, p) : k), hx = (k, p) => (window.EchoI18n ? window.EchoI18n.h(k, p) : k);
  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v), wrap = a => Math.atan2(Math.sin(a), Math.cos(a));
  const SHOW_MS = 8000, STEP = .46, MAXT = 84;   // 脚印亮多久、隔多远一个、最多几个（约 38 格）
  const ARROW = '<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><path d="M12 2.2 20.4 20.4 12 16.4 3.6 20.4Z" fill="#ffd54a" stroke="#12304a" stroke-width="2" stroke-linejoin="round"/></svg>';

  // w：world.js 给的（现在的地图、主角、技能、看不看得见某个人……）
  function make(w) {
    const G = window.EchoGuide, P = G.pathBuf(), el = id => document.getElementById(id);
    const T = { n: 0, xs: new Float32Array(MAXT), ys: new Float32Array(MAXT), as: new Float32Array(MAXT), from: 0, t0: -1e9, t1: -1e9, ver: 0 };   // 地上的脚印：位置（地图格子）、朝向、从第几个起还没走过、什么时候亮 / 灭
    const K = { on: false, x: 0, y: 0, kind: '', a: 0 };   // 目标上面的牌子：a 0–1
    const S = { o: null, key: '', legs: null, li: 0, ok: false, here: false, none: true, cx: -1, cy: -1, map: '', next: 0, poll: 0, again: 0, dirty: true, plan: true, ax: 0, ay: 0, dist: 0, ang: 0, shown: NaN, shownN: -1, shownOk: null, last: 0, openT: 0, plans: 0, paths: 0 };
    const env = { get: id => w.EM.get(id), arrival: (m, how) => w.EM.arrival(m, how), badges: 0, skills: {}, vis: w.visible, flag: w.flag, gate: w.gate, cur: null };
    const on = () => { const v = w.E.S.settings.guide; return v === true || (v == null && !(w.E.autoOff ? w.E.autoOff() : navigator.webdriver)); };
    const aimed = o => !!(o && (o.map || o.role) && !o.go);
    function setEnv() { env.cur = w.map(); env.badges = w.badges(); for (const k in G.SKILL_BADGE) env.skills[k] = w.skill(k); }
    const sigOf = o => [o.key, o.map, o.npc, o.x, o.y, o.role, w.badges(), Object.keys(w.flags()).length, Object.keys(G.SKILL_BADGE).filter(k => w.skill(k))].join('|');

    // 「📍 …」那一行（world.js 的 goalLine 叫）：指路开着、这一条知道在哪 = 自己写（箭头 + 步数 + 目标）返回 true；别的照旧由 world.js 写
    function line(g, o) {
      S.o = o;
      const yes = on() && aimed(o);
      g.classList.toggle('gd', yes);
      if (!yes) { S.none = true; S.ok = S.here = false; S.key = ''; hide(); return false; }
      S.none = false;
      const k = sigOf(o); if (k !== S.key) { S.key = k; S.plan = true; }
      S.dirty = true; S.next = 0;
      if (!g.firstElementChild) { g.innerHTML = '<i class="gd-a" hidden>' + ARROW + '</i><em class="gd-n" hidden></em><span class="gd-t"></span>'; S.shown = NaN; S.shownOk = null; }
      S.shownN = -1;   // 换了界面语言也在这里重写步数
      g.lastElementChild.textContent = '📍 ' + o.zh;
      arrowHud();
      return true;
    }
    function hide() { T.t1 = -1e9; K.on = false; K.a = 0; open(false); }
    function open(yes) {
      const g = el('w-goal'); if (!g || g.classList.contains('open') === yes) return;
      g.classList.toggle('open', yes);
      if (!yes && S.o && g.firstElementChild) g.lastElementChild.textContent = '📍 ' + S.o.zh;
      if (w.note) w.note();
    }
    // 箭头和步数：变了才写
    function arrowHud() {
      const g = el('w-goal'); if (!g || S.none || !g.firstElementChild) return;
      const a = g.firstElementChild, n = a.nextElementSibling;
      if (S.shownOk !== S.ok) { S.shownOk = S.ok; a.hidden = n.hidden = !S.ok; S.shown = NaN; S.shownN = -1; }
      if (!S.ok) return;
      if (!(Math.abs(wrap(S.ang - S.shown)) <= .03)) { S.shown = S.ang; a.style.transform = 'rotate(' + (S.ang * 180 / Math.PI).toFixed(0) + 'deg)'; }
      if (S.dist !== S.shownN) { S.shownN = S.dist; n.textContent = S.dist ? tx('gd.n', { n: S.dist }) : tx('gd.at'); }
    }

    // ---------- 算路 ----------
    function replan(m, x, y) {
      S.plan = false; S.plans++; S.li = 0;
      const r = G.plan(env, { map: m.id, x, y }, S.o);
      S.legs = r ? r.legs : null; S.vague = !!(r && r.vague);
      S.here = !!(r && !r.legs.length);
    }
    function compute(x, y) {
      const m = w.map(); setEnv();
      if (S.map !== m.id) {   // 换了地图：本来就要经过这张 = 接着走下一段，不用重新找
        S.map = m.id; P.n = 0;
        const i = S.legs ? S.legs.findIndex((q, k) => k >= S.li && q.map === m.id) : -1;
        if (i >= 0) S.li = i; else S.plan = true;
      }
      if (S.plan) replan(m, x, y);
      let i = -1;
      if (!S.dirty && S.ok) for (let k = 0; k < Math.min(P.n, 8); k++) if (P.xs[k] === x && P.ys[k] === y) { i = k; break; }   // 还在路上：走过的掐掉
      if (i >= 0) { if (i) { P.xs.copyWithin(0, i, P.n); P.ys.copyWithin(0, i, P.n); P.n -= i; P.cut = Math.max(0, P.cut - i); } }
      else {
        const was = S.ok, gx = P.x, gy = P.y;
        S.ok = walk(m, x, y);
        if (!S.ok && S.legs && S.legs.length && performance.now() > S.again) { S.again = performance.now() + 6000; replan(m, x, y); S.ok = walk(m, x, y); }   // 这一段走不通了（门关了、人走了）：重新找一遍，找不到的话 6 秒以后再说
        if (S.ok && performance.now() < T.t1 && !(was && gx === P.x && gy === P.y && onTrail(x, y))) lay(false);
        S.dirty = false;
      }
      S.cx = x; S.cy = y;
      S.here = !!S.legs && !S.ok && (!S.legs.length || S.vague);
      if (!S.ok) { T.t1 = -1e9; return; }   // 换了地图、这里没有路可指：上一张图的脚印别留在这张图上
      const k = G.aim(env, m, P, 14);
      S.dist = Math.max(0, P.n - 1);
      if (k >= P.n - 1) { S.ax = P.x; S.ay = P.y; } else { S.ax = P.xs[k]; S.ay = P.ys[k]; }
    }
    function walk(m, x, y) { const q = S.legs && S.legs[S.li]; if (!q || q.map !== m.id) return false; S.paths++; return G.path(env, m, x, y, q, P); }

    // ---------- 地上的脚印 ----------
    // 把一格一格的路磨圆一点（不然拐弯是直角），隔 STEP 放一个；后面要自己动脑筋的（冰面、推石头）不放
    function lay(fresh) {
      const now = performance.now(), n = Math.min(P.cut, P.n), end = n;
      T.n = 0; T.from = 0; T.ver++; T.t0 = fresh ? now : -1e9;
      let px = w.x(), py = w.y(), left = .62;   // 脚底下的那一个不放
      for (let i = 1; i < end && T.n < MAXT; i++) {
        let x = P.xs[i], y = P.ys[i];
        if (i < end - 1) { x = (P.xs[i - 1] + x * 2 + P.xs[i + 1]) / 4; y = (P.ys[i - 1] + y * 2 + P.ys[i + 1]) / 4; }
        const dx = x - px, dy = y - py, l = Math.hypot(dx, dy); if (l < 1e-4) continue;
        let d = left; const a = Math.atan2(dx, dy);
        for (; d <= l && T.n < MAXT; d += STEP) { T.xs[T.n] = px + dx * d / l; T.ys[T.n] = py + dy * d / l; T.as[T.n] = a; T.n++; }
        left = d - l; px = x; py = y;
      }
    }
    const onTrail = (x, y) => { for (let i = T.from; i < T.n; i++) if (Math.abs(T.xs[i] - x) < 1.1 && Math.abs(T.ys[i] - y) < 1.1) return true; return false; };
    function eat(x, y) { for (let i = T.from, k = Math.min(T.n, T.from + 8); i < k; i++) if (Math.hypot(T.xs[i] - x, T.ys[i] - y) < .55) T.from = i + 1; }   // 踩过的灭掉

    // 点了目标（左上角那一行 / 冒险菜单里那张卡片）。返回 true = 这边管了；false = world.js 照旧（打开冒险菜单……）
    function go(from) {
      if (S.none || !on() || !aimed(S.o)) return false;
      const now = performance.now(), g = el('w-goal');
      if (from === 'hud' && g && g.classList.contains('open')) { open(false); return false; }   // 已经点开了，再点一下：冒险菜单
      S.dirty = true; compute(w.pl.x, w.pl.y);
      if (!S.ok && !S.here) return false;
      if (S.here && g) g.lastElementChild.textContent = '📍 ' + tx('gd.here') + ' · ' + S.o.zh;   // 「就在这附近」放前面：目标长的时候后面会被省略掉
      arrowHud();
      S.openT = now + (S.ok ? SHOW_MS : 5000);
      open(true);
      if (S.ok) { T.t1 = now + SHOW_MS; lay(true); }
      return true;
    }

    // 每画一帧之前
    function tick(now, V, heading) {
      const g = V.guide = api.V;
      if (S.none) return;
      if (now > S.openT) open(false);
      if (now > S.poll) {   // 每 1.5 秒看一眼目标变没变（剧情里悄悄改的旗标）、路上的人和门
        S.poll = now + 1500;
        const o = w.objective();
        if (!o || o.zh !== (S.o && S.o.zh) || sigOf(o) !== S.key) { w.relabel(); if (S.none) return; }
        S.dirty = true;
      }
      const m = w.map(), x = w.pl.x, y = w.pl.y;
      if (now >= S.next && (S.dirty || S.plan || x !== S.cx || y !== S.cy || m.id !== S.map)) { S.next = now + 200; compute(x, y); }
      const dt = clamp((now - S.last) / 1000, 0, .1); S.last = now;
      const want = S.ok && S.map === m.id && !w.quiet();
      if (S.ok) {
        const dx = S.ax - V.px, dy = S.ay - V.py;
        if (Math.hypot(dx, dy) > .35) { const t = G.turn(dx, dy, heading), d = wrap(t - S.ang); S.ang = S.shownOk && Math.abs(d) > .002 ? wrap(S.ang + d * (1 - Math.exp(-dt * 11))) : t; }
        K.x = P.x; K.y = P.y; K.kind = P.kind; K.on = true;
        const near = Math.min(Math.hypot(P.x - V.px, P.y - V.py), P.n > 1 || P.kind === 'npc' ? 1e9 : 0);
        K.a += ((want ? clamp((near - 2) / 1.4, 0, 1) : 0) - K.a) * (1 - Math.exp(-dt * 9)); if (K.a < .01) K.a = 0;
      } else { K.on = false; K.a = 0; }
      if (now < T.t1 + 400) eat(V.px, V.py);
      arrowHud();
      return g;
    }
    const api = { V: { trail: T, mark: K }, on, line, go, tick, can: () => !S.none && on() && S.ok, hide,
      state: () => ({ on: on(), none: S.none, ok: S.ok, here: S.here, vague: S.vague, dist: S.dist, ang: S.ang, aim: [S.ax, S.ay], goal: S.ok ? { x: P.x, y: P.y, kind: P.kind, to: P.to, npc: P.npc } : null, path: Array.from({ length: P.n }, (_, i) => [P.xs[i], P.ys[i]]), cut: P.cut, legs: S.legs, trail: performance.now() < T.t1 ? T.n - T.from : 0, mark: K.on ? K.a : 0, plans: S.plans, paths: S.paths }) };
    return api;
  }

  // 第 i 个脚印现在多大（0 = 看不见）：从脚下往前一个个亮起来，有一道光沿着路往前跑，最后一起收掉
  function size(T, i, now) {
    if (i < T.from || i >= T.n || now > T.t1 + 300) return 0;
    const a = clamp((now - T.t0 - i * 26) / 180, 0, 1), z = clamp((T.t1 + 300 - now) / 300, 0, 1);
    const w = Math.sin(clamp(1 - Math.abs(((now - T.t0) / 620 * 8 - i) % 26 - 4) / 4, 0, 1) * Math.PI / 2);
    return a * z * (.86 + .34 * w);
  }

  // ---------- 3D ----------
  // o：{ at(x, z) 地面多高、tall(x, y) 这一格长着草（贴地的脚印会被草叶盖住，换成浮在草上的小光点）、lean 牌子往后仰多少 }（世界坐标 = 格子 + .5）。
  // 返回 { group }（加进场景）、draw()、dispose()
  function fx3d(T3, o) {
    const tex = (wd, ht, fn) => { const c = document.createElement('canvas'); c.width = wd; c.height = ht; fn(c.getContext('2d')); const t = new T3.CanvasTexture(c); t.colorSpace = T3.SRGBColorSpace; return t; };
    // 一只鞋印：深色的边（沙地、白雪上也看得清）+ 奶白的芯 + 一圈暖光
    const sole = (g, grow) => { g.beginPath(); g.ellipse(32, 24, 12 + grow, 17 + grow, 0, 0, 7); g.fill(); g.beginPath(); g.ellipse(32, 52, 8.5 + grow, 8 + grow, 0, 0, 7); g.fill(); };
    const ft = tex(64, 72, g => {
      const gr = g.createRadialGradient(32, 34, 4, 32, 34, 34); gr.addColorStop(0, 'rgba(255,214,90,.75)'); gr.addColorStop(.6, 'rgba(255,200,70,.32)'); gr.addColorStop(1, 'rgba(255,200,70,0)'); g.fillStyle = gr; g.fillRect(0, 0, 64, 72);
      g.fillStyle = 'rgba(196,112,10,.9)'; sole(g, 3); g.fillStyle = '#fff6cf'; sole(g, 0);
    });
    const fm = new T3.MeshBasicMaterial({ map: ft, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
    const fg = new T3.PlaneGeometry(.42, .5).rotateX(-Math.PI / 2);
    // 草地上的小光点：奶白的芯、橙色的边、外面一圈暖光
    const dt = tex(64, 64, g => {
      const gr = g.createRadialGradient(32, 32, 6, 32, 32, 32); gr.addColorStop(0, 'rgba(255,205,70,.95)'); gr.addColorStop(.45, 'rgba(255,190,50,.38)'); gr.addColorStop(1, 'rgba(255,190,50,0)'); g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
      g.beginPath(); g.arc(32, 32, 11.5, 0, 7); g.fillStyle = 'rgba(214,120,8,.95)'; g.fill(); g.beginPath(); g.arc(32, 32, 9, 0, 7); g.fillStyle = '#fff8d8'; g.fill();
    });
    const dm = new T3.MeshBasicMaterial({ map: dt, transparent: true, depthWrite: false }), dg = new T3.PlaneGeometry(.36, .36);
    const inst = (geo, mt) => { const q = new T3.InstancedMesh(geo, mt, MAXT); q.frustumCulled = false; q.matrixAutoUpdate = false; q.renderOrder = 4; q.visible = false; q.count = 0; return q; };   // 4：在水面（2）、瀑布（3）后面画，不然浮在水上的光点会被水盖淡
    const trail = inst(fg, fm), dots = inst(dg, dm);
    // 目标上面：一个小小的金色水滴牌子，尖朝下
    const mt = tex(96, 112, g => {
      g.beginPath(); g.moveTo(48, 100); g.bezierCurveTo(38, 78, 20, 68, 20, 44); g.arc(48, 44, 28, Math.PI, 0); g.bezierCurveTo(76, 68, 58, 78, 48, 100); g.closePath();
      g.fillStyle = '#ffc93c'; g.fill(); g.lineWidth = 6; g.strokeStyle = '#ffffff'; g.stroke(); g.lineWidth = 2; g.strokeStyle = 'rgba(150,84,0,.75)'; g.stroke();
      g.fillStyle = '#ffffff'; g.beginPath(); g.arc(48, 44, 11, 0, 7); g.fill();
    });
    // 隔着房子也看得见（不比深度，也就不写深度）；alpha 按盖住多少清掉（ZERO / ONE_MINUS_SRC_ALPHA）：后期描边认 alpha，后面的草和树就不会描到它上面来
    const mm = new T3.MeshBasicMaterial({ map: mt, transparent: true, depthTest: false, alphaTest: .04, blending: 5, blendEquation: 100, blendSrc: 204, blendDst: 205, blendSrcAlpha: 200, blendDstAlpha: 205 });
    const mg = new T3.PlaneGeometry(.52, .607), mark = new T3.Mesh(mg, mm); mark.renderOrder = 9; mark.visible = false; mark.rotation.x = o.lean || 0;
    const group = new T3.Group(); group.add(trail, dots, mark);
    let ver = -1; const M16 = trail.instanceMatrix.array, D16 = dots.instanceMatrix.array;
    // 把第 i 个脚印摆到地上（顺着坡斜一点；左脚右脚错开）
    function place(T) {
      ver = T.ver;
      for (let i = 0; i < T.n; i++) {
        const a = T.as[i], s = Math.sin(a), c = Math.cos(a), k = (i & 1 ? 1 : -1) * .15, x = T.xs[i] + .5 + c * k, z = T.ys[i] + .5 - s * k, y = o.at(x, z), up = clamp((o.at(x + s * .2, z + c * .2) - o.at(x - s * .2, z - c * .2)) / .4, -.9, .9), j = i * 16;
        BX[i] = x; BY[i] = y + .05; BZ[i] = z; BS[i] = s; BC[i] = c; BU[i] = up; BM[i] = i & 1 ? -1 : 1;
        BG[i] = o.tall && o.tall(Math.round(T.xs[i]), Math.round(T.ys[i])) ? 1 : 0;
        M16[j + 15] = D16[j + 15] = 1;
      }
    }
    const BX = new Float32Array(MAXT), BY = new Float32Array(MAXT), BZ = new Float32Array(MAXT), BS = new Float32Array(MAXT), BC = new Float32Array(MAXT), BU = new Float32Array(MAXT), BM = new Float32Array(MAXT), BG = new Uint8Array(MAXT);
    // (px, pz) 主角站在哪、cam 镜头朝向（牌子离得远的放大一点，远处也看得见）、head(人) 那个人头顶多高
    function draw(V, now, px, pz, cam, head) {
      const g = V.guide, T = g && g.trail, K = g && g.mark, live = !!T && now < T.t1 + 300 && T.n > T.from;
      trail.visible = dots.visible = live;
      if (live) {
        if (ver !== T.ver) place(T);
        trail.count = dots.count = T.n;
        const cc = Math.cos(cam), cs = Math.sin(cam);
        for (let i = 0; i < T.n; i++) {   // 列：往右 / 往上 / 往后（鞋头朝前 = -z 那边是图的上面）；光点立着、正对镜头
          const all = size(T, i, now), e = BG[i] ? 0 : all, q = BG[i] || i % 2 ? 0 : all * .8, j = i * 16, s = -BS[i], c = -BC[i], u = -BU[i];
          M16[j] = c * e * BM[i]; M16[j + 1] = 0; M16[j + 2] = -s * e * BM[i];
          M16[j + 4] = -s * u * e; M16[j + 5] = e; M16[j + 6] = -c * u * e;
          M16[j + 8] = s * e; M16[j + 9] = u * e; M16[j + 10] = c * e;
          M16[j + 12] = BX[i]; M16[j + 13] = BY[i]; M16[j + 14] = BZ[i];
          const d = BG[i] ? all : q;   // 草地上每一步一个；光着的地面上脚印为主，隔一步浮一个小的（镜头低的时候贴地的脚印太扁）
          D16[j] = cc * d; D16[j + 2] = -cs * d; D16[j + 5] = d; D16[j + 8] = cs * d; D16[j + 10] = cc * d;
          D16[j + 12] = T.xs[i] + .5; D16[j + 13] = BY[i] + (BG[i] ? .4 : .26) + Math.sin(now / 320 + i * .8) * .035; D16[j + 14] = T.ys[i] + .5;
        }
        trail.instanceMatrix.needsUpdate = dots.instanceMatrix.needsUpdate = true;
      }
      mark.visible = !!K && K.on && K.a > .01;
      if (mark.visible) {
        const x = K.x + .5, z = K.y + .5 + (K.kind === 'door' ? .62 : 0), d = Math.max(0, (px - x) * Math.sin(cam) + (pz - z) * Math.cos(cam)), k = clamp((d + 8) / 11, 1, 2.4) * (.6 + .4 * K.a);
        let top = K.kind === 'door' ? 1.75 : K.kind === 'spot' ? 1.35 : 1;
        if (K.kind === 'npc') { top = 1.3; for (let i = 0; i < V.npcs.length; i++) if (V.npcs[i].x === K.x && V.npcs[i].y === K.y) { top = head(V.npcs[i].n) + (V.npcs[i].quest || V.npcs[i].alert ? .55 : .12); break; } }
        mark.position.set(x, o.at(x, z) + top + .35 * k + Math.sin(now / 380) * .07, z);
        mark.scale.setScalar(k); mark.rotation.y = cam; mm.opacity = .9 * K.a;
      }
    }
    return { group, draw, dispose: () => { [ft, fm, fg, dt, dm, dg, mt, mm, mg, trail, dots].forEach(q => q.dispose()); }, probe: () => ({ trail: trail.visible ? trail.count : 0, dots: BG.reduce((a, q, i) => a + (i < trail.count ? q : 0), 0), mark: mark.visible ? { p: mark.position.toArray(), a: mm.opacity } : null }) };
  }

  // ---------- 2D 流畅模式：地上一串光点 + 目标上面的小牌子 ----------
  function draw2d(V, ctx, t, camX, camY) {
    const g = V.guide;
    const T = g.trail, K = g.mark, now = V.now;
    if (now < T.t1 + 300) for (let i = T.from; i < T.n; i++) {
      const e = size(T, i, now); if (!e) continue;
      const x = T.xs[i] * t - camX + t / 2, y = T.ys[i] * t - camY + t / 2;
      ctx.fillStyle = 'rgba(196,112,10,.55)'; ctx.beginPath(); ctx.arc(x, y, t * .12 * e, 0, 7); ctx.fill();
      ctx.fillStyle = '#fff3b8'; ctx.beginPath(); ctx.arc(x, y, t * .08 * e, 0, 7); ctx.fill();
    }
    if (K.on && K.a > .01) {
      const x = K.x * t - camX + t / 2, y = K.y * t - camY - t * .5 + Math.sin(now / 380) * 3;
      ctx.save(); ctx.globalAlpha = K.a; ctx.beginPath(); ctx.moveTo(x, y + t * .3); ctx.lineTo(x - t * .2, y); ctx.lineTo(x + t * .2, y); ctx.closePath(); ctx.fillStyle = '#ffc93c'; ctx.fill(); ctx.lineWidth = 2; ctx.strokeStyle = '#fff'; ctx.stroke(); ctx.restore();
    }
  }

  // 设置里那一行（game.js 的设置页放在「移动方式」下面；按钮由 world.js 的 wGuideSet 处理）
  const setHTML = yes => '<div class="set" id="set-guide"><label>' + hx('gd.set.label') + '</label><div class="seg">' +
    [[1, 'gd.set.on'], [0, 'gd.set.off']].map(([m, k]) => '<button class="' + (yes === !!m ? 'on' : '') + '" data-act="wGuideSet" data-m="' + m + '">' + hx(k) + '</button>').join('') + '</div><small>' + hx('gd.set.note') + '</small></div>';

  window.EchoGuideUI = { make, fx3d, draw2d, setHTML, size, SHOW_MS };
})();
