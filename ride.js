// 回声岛 · 骑着怪兽跑（window.EchoRide / Node 模块）。这里是规矩：谁能背、谁来背、多快、什么时候上什么时候下、伙伴画多大站哪；画面在 ride3d.js，数在 ride-data.js。
//
// 2026-12-23 老板定：地上不骑了（岛太小），自己跑，怪兽跑在旁边。所以有两个开关（下面的 LIVE、BIG）：骑着跑关着，屏幕上一个字都不提；大的伙伴照样画大、跑在旁边。代码都留着，以后有大草原再打开。
//
//   · 能背人的：ride-data.js 的 run 里有的那几种（身子背得动、有跑的动作、这一版有它的新模型）。没有的一个字都不提；
//   · 有了大步跑的回声贝（第 1 枚徽章以后守卫雨果给，2 枚徽章还没有的自动补）就能骑。谁来背：上次自己挑的 → 跟在身边的 → 队伍里别的 → 电脑箱子里的 → 都没有就借守卫的看门犬（慢一点）。
//     骑到一半换了谁走在身边、长大了、放生了：背着他的已经不是那一只，马上下地（same）；
//     自己的要先学会（mon.ride.run，怎么学在 ride-learn.js）；借来的本来就会。蛋不行；对战里倒下的照样背得动；
//   · 快慢（每秒几格）：借来的 7.2、自己的 9、龙 9.9、最快的那只 10.8，走路跑是 5.2。跑得快的时候一格一格掷的遇怪按比例调低，每分钟遇到的和走路一样多；
//   · 只在户外的小镇和路上、新画风的 3D 画面里有。省电的 2D 画面、老画面、屋里、山洞、水里没有这回事，按钮也不出来；
//   · 一步一步：off → call（它走过来）→ mount（趴下、骑上去）→ ride → down（下来）→ off。call / mount / down 时不能走；
//   · 要和人说话、进门、上台阶这些先下来再做（before / hold）；被训练师看到、遇怪、剧情开始就马上下地（force）。跳下坡的台阶、两张户外地图之间的边界不用下来；
//   · 能背人的伙伴平时也按大的画，走在主角旁边稍前；路只有一格宽、身边人多、屋里山洞里变回小的（sizeTick / place）。这一条不管骑着跑开没开（bigOn）。设置 S.settings.rideSmall = true：一直画小的。
//
// 存档只加字段、用到才写：S.mon.bag.ride_run = 1 贝壳；怪兽身上 ride: { run: { d: 大声说过几天, last: 最近哪天 } } 学会了；
//   S.world.ride = { fav: { run: 上次挑的那只的 uid，'lent' = 借来的 }, lent: { run: 1 } 借过, said: { run: 今天那句是哪天说的 }, again: 1 第二句说过了, old: 老存档那张卡片, n: 骑过几次（数到 3）, tip: 1 爪印按钮还在一跳一跳地等他点, hold: 1 讲过「长按换一只」 }。
// 开关：LIVE 能不能骑（现在关着；S.settings.ride === true 或 ?ride=1 整套打开，测试和以后用），BIG 大的伙伴画大（开着；S.settings.ride === false 两样一起关，出了事能一下子收回来）。
//   老存档里学过的、贝壳、挑过谁都不动，只是不显示；关着的时候不往存档里写。自动化测试的浏览器里两样都关，只认 S.settings.ride === true、?ride=1（都开）、?big=1（只画大）。
// 加载时不碰 DOM、不读存档；tests/ride.test.js 在 Node 里直接 require。
(function (root) {
  'use strict';
  const D = root.EchoRideData || (typeof require === 'function' ? require('./ride-data.js') : { run: {}, later: {}, lent: {}, speed: {} });
  const LIVE = false, BIG = true;
  const SPEED = { lent: D.speed.lent, own: D.speed.own, dragon: D.speed.dragon, champ: D.speed.champ, walk: 2.6 }, FOOT = 5.2;
  const SIZE = { narrowCells: 2, wideNeed: 3, wideMs: 1500, crowdR: 3, crowdN: 3, tightMs: 600, easeMs: 300 }, MS = { call: 500, mount: 700, down: 450, load: 3000, stuck: 4000 };
  const PLACE = { side: 1.2, ahead: 1.2, even: .1, front: 1.6, bad: .4, clear: .9 }, NEED = 1;   // NEED：几枚徽章

  // ================= 规矩（Node 里也能跑） =================
  const base = sp => String(sp || '').replace(/_shiny$|~.*$/, '');
  const row = sp => { const r = D.run[base(typeof sp === 'string' ? sp : sp && sp.sp)]; return r && r.now ? r : null; };
  const canCarry = mon => !!(mon && !mon.egg && row(mon.sp));
  // 为什么不能背：'' 能背 / 'baby' 长大了就能（grown 是谁）/ 'no' 不能（什么都不说）
  const why = mon => (canCarry(mon) ? '' : mon && !mon.egg && D.later[base(mon.sp)] ? 'baby' : 'no');
  const grown = sp => D.later[base(sp)] || '';
  const speedOf = (sp, lent) => { const r = row(sp); return !r ? FOOT : lent ? SPEED.lent : SPEED[r.cls] || SPEED.own; };
  const encFactor = v => (v > FOOT ? FOOT / v : 1);
  const nBadges = S => { let n = 0; const b = S && S.mon && S.mon.badges; for (const k in b) if (b[k] || b[k] === 0) n++; return n; };   // 每帧都问，不新建东西
  const rec = S => { const r = S && S.world && S.world.ride; return r && typeof r === 'object' ? r : {}; };
  const owns = S => { const b = S && S.mon && S.mon.bag; return !!(b && b.ride_run > 0) || nBadges(S) > NEED; };   // 有贝壳；2 枚徽章的一定有（不管是怎么过来的）
  const knows = mon => !!(mon && mon.ride && mon.ride.run), able = mon => canCarry(mon) && knows(mon);
  // 谁来背：{ mon, sp 种类, lent 是不是借来的 }；一只都没有、连借的都没有就 null
  function pick(S) {
    if (!owns(S)) return null;
    const m = S.mon, all = m.box || [], by = u => all.find(x => x.uid === u), fav = (rec(S).fav || {}).run, f = fav != null ? by(fav) : null, dog = D.lent.run && row(D.lent.run) ? { mon: null, sp: D.lent.run, lent: true } : null;
    if (fav === 'lent' && dog) return dog; if (able(f)) return { mon: f, sp: f.sp, lent: false };
    for (const u of m.team || []) { const x = by(u); if (able(x)) return { mon: x, sp: x.sp, lent: false }; }   // 队伍里排第一的就是跟在身边的
    for (const x of all) if (able(x)) return { mon: x, sp: x.sp, lent: false };
    return dog;
  }

  // ---- 伙伴画大还是画小 ----
  // 这一格的路有多宽：横着、竖着各能走几格，取小的（最多数到 4）
  function width(x, y, ok) { const run = (dx, dy) => { let n = 1; for (let i = 1; i < 4 && ok(x + dx * i, y + dy * i); i++) n++; for (let i = 1; i < 4 && ok(x - dx * i, y - dy * i); i++) n++; return Math.min(4, n); }; return Math.min(run(1, 0), run(0, 1)); }
  const newSize = () => ({ big: true, k: 1, thin: 0, wide: 0, w: 4 });
  // 主角进了新的一格：这一格多宽；连着 2 格都只有 1 格宽就变小
  function sizeCell(z, w) { z.w = w; z.thin = w <= 1 ? z.thin + 1 : 0; if (z.thin >= SIZE.narrowCells) { z.big = false; z.wide = 0; } }
  // 每一帧：crowd 身边人太多；off 一直画小的。变大要在 3 格宽以上的地方待够 1.5 秒，所以不会一大一小地闪
  function sizeTick(z, dt, crowd, off, snap) {
    if (off) { z.big = false; z.wide = 0; } else if (crowd) { z.big = false; z.wide = 0; } else if (!z.big) { z.wide = z.w >= SIZE.wideNeed ? z.wide + dt : 0; if (z.wide >= SIZE.wideMs) { z.big = true; z.thin = 0; } }
    const t = z.big ? 1 : 0, s = dt / SIZE.easeMs; z.k = snap ? t : z.k < t ? Math.min(t, z.k + s) : Math.max(t, z.k - s); return z.k;
  }
  // 大的伙伴站哪：旁边稍前 → 换一边 → 前面是墙就并排 → 正前面 → 都不行就还是跟在后面（返回 false）。o 是一直用的那个对象 { x, y, side, bad }
  //   h 它多高（越大站得越开）；cam 主角朝着镜头的程度（−1 背对镜头 … 1 正对镜头）：朝着镜头跑的时候它要是还在前面，就正好挡在镜头和主角中间，改成并排走
  //   nose 它的头伸到前面多远：头那里也要是空的，不然半个头在墙里
  function spotAt(o, s, x, y, fx, fy, ahead, side, ok, nose) { const px = x + fx * ahead + fy * s * side, py = y + fy * ahead - fx * s * side; o.x = px; o.y = py; return ok(px, py) && ok(x + (px - x) * .55, y + (py - y) * .55) && (!nose || ok(px + fx * nose, py + fy * nose)); }
  //   near 主角的左边（side = 1）是不是靠镜头那边（−1 … 1）：横着跑的时候站到远离镜头的那一边，不挡主角；talk 正在说话：靠镜头那边干脆不站；主角脸朝镜头的时候镜头会绕过来（world3d-open.js 的 yawT），旁边哪边都可能挡住，就退到身后
  function place(o, dt, x, y, yaw, ok, h, cam, near, talk) {
    const side = Math.max(PLACE.side, .72 + .36 * (h || 0)), c = Math.min(1, Math.max(0, cam || 0)), ahead = PLACE.ahead - 1.15 * c * c * (3 - 2 * c), fx = Math.sin(yaw), fy = Math.cos(yaw), nose = (h || 0) * .5; let s = o.side || 1; const nr = near || 0; if (talk && c > .5) return false;
    if (s * nr > .45) { if (spotAt(o, -s, x, y, fx, fy, ahead, side, ok, nose)) o.far = (o.far || 0) + dt; else o.far = 0; if (o.far > (talk ? 0 : 350)) { s = o.side = -s; o.far = 0; } else if (talk) return false; } else o.far = 0;
    if (spotAt(o, s, x, y, fx, fy, ahead, side, ok, nose)) { o.bad = 0; return true; }
    o.bad += dt; if (o.bad < PLACE.bad * 1000 && o.had) { o.x = x + (o.x - x) * .5; o.y = y + (o.y - y) * .5; if (ok(o.x, o.y)) return true; }
    if (!(talk && -s * nr > .45) && spotAt(o, -s, x, y, fx, fy, ahead, side, ok, nose)) { o.side = -s; o.bad = 0; return true; }
    if (spotAt(o, s, x, y, fx, fy, PLACE.even, side, ok, nose)) { o.bad = 0; return true; } if (!(talk && -s * nr > .45) && spotAt(o, -s, x, y, fx, fy, PLACE.even, side, ok, nose)) { o.side = -s; o.bad = 0; return true; }
    o.x = x + fx * PLACE.front; o.y = y + fy * PLACE.front; return ok(o.x, o.y) && ok(x + fx * .8, y + fy * .8) && ok(o.x + fx * nose, o.y + fy * nose);
  }

  // ================= 一步一步（浏览器里） =================
  const I18N = root.EchoI18n, tx = (k, p) => (I18N ? I18N.t(k, p) : k);
  if (I18N) I18N.add({
    zh: { 'w.rd.hugo': '雨果', 'w.rd.run.b': '跑', 'w.rd.off': '下来', 'w.rd.lent.come': '{who}的 {mon} 来背你了！' },
    en: { 'w.rd.hugo': 'Hugo', 'w.rd.run.b': 'Run', 'w.rd.off': 'Hop off', 'w.rd.lent.come': '{who}\'s {mon} is here to carry you!' },
  });
  let E = null, MG = null, H = null;   // game.js 的 api、monsters.js、world.js 的钩子（见 init）
  // V：给画面的（一直是同一个对象）。st 在哪一步，k 这一步走了几成（0–1），sp 画哪一只（手册条目，幻彩、稀有色的是换过色的那份），id 是哪一种，own 就是跟在身边的那只
  let look = 0;
  let soon = 0;   // 正走到半格（一格一格走的时候）就按了：这一步走完马上骑
  let pass = false;   // 该教的、今天该说的那句都过了（ride-learn.js）：这一下直接骑
  let tight = 0;   // 旁边、前面都站不下多久了：站不下就变小，不然一直跟在背后挡住主角
  let jam = false; const J = { x: 0, y: 0, side: 1, bad: 0, far: 0, had: false };   // jam：因为站不下变小的，要站得下了才开始数变大的时间（J 拿来试的）；不然站着不动也一大一小地变
  let was = false;   // 刚才骑的是不是身边那只
  // uid / raw：背着他的是谁、那时候是哪一种（骑到一半换了要下地）
  const V = { st: '', k: 0, id: '', uid: null, raw: '', sp: null, own: false, lent: false, spd: 0, h: 0, row: null, side: 1, from: null }, Z = newSize(), P = { x: 0, y: 0, tx: 0, ty: 0, side: 1, bad: 0, far: 0, had: false };
  let t0 = 0, last = 0, wait = 0, then = null, sig = '', warm = '', url = null, ended = 0, moving = 0;
  const urlOn = () => { if (url == null) { try { const q = root.location.search; url = /[?&]ride=1\b/.test(q) ? 2 : /[?&]big=1\b/.test(q) ? 1 : 0; } catch (e) { url = 0; } } return url; };
  const sw = (flag, n) => { if (!E) return false; const v = E.S.settings.ride; return v === true || urlOn() >= n || (flag && v !== false && !(E.autoOff ? E.autoOff() : root.navigator && root.navigator.webdriver)); };
  const live = () => sw(LIVE, 2), bigOn = () => live() || sw(BIG, 1);   // live 能不能骑；bigOn 大的伙伴画不画大
  const usable = () => !!(live() && H.open());
  const on = () => V.st !== '';                                                   // 不在平常走路的样子（正在上、正在下也算）
  const riding = () => V.st === 'ride';
  const busy = () => V.st === 'call' || V.st === 'mount' || V.st === 'down';     // 这几下不能走
  const say = () => { const f = then; then = null; if (f) f(); };
  // 站到主角左右哪一边：能站人的那边
  const pickSide = () => { V.side = P.side = H.side(P.side) ? P.side : H.side(-P.side) ? -P.side : P.side; };
  function go(st, now) { if (st === 'call' || st === 'down') pickSide(); V.st = st; V.k = 0; t0 = now; H.changed(st); }
  function start(now) {
    if (on() || !usable() || !owns(E.S) || !H.idle()) return false; const LN = root.EchoRideLearn; if (!pass && LN && LN.gate()) return true; const c = pick(E.S); if (!c) return false; pass = false;
    const L = MG.lead(); V.id = base(c.sp); V.uid = c.mon ? c.mon.uid : null; V.raw = c.mon ? c.mon.sp : c.sp; V.sp = c.mon ? MG.spOf(c.mon) : MG.species(c.sp); V.lent = c.lent; V.own = !!(c.mon && L && L.uid === c.mon.uid); was = V.own; V.spd = speedOf(c.sp, c.lent); V.row = row(c.sp); V.h = V.row.h; then = null; V.from = c.lent && G.on ? { x: G.x, y: G.y } : null; if (c.lent) G.on = false;   // 骑的就是雨果那只：从它站的地方过来
   
    H.bikeOff(); wait = 0; if (root.Mon3D) root.Mon3D.preload([V.sp]); go('call', now);
    if (c.lent) { const S = E.S, w = S.world; if (!rec(S).lent) { w.ride = Object.assign({}, rec(S), { lent: { run: 1 } }); H.save(); } E.toast(comeText(MG.nm({ sp: c.sp }))); }
    return true;
  }
  // 背着他的还是不是刚才那一只（每帧问，不新建东西）
  function same() {
    if (V.lent) return true; const b = E.S.mon.box || [], L = MG.lead(); let m = null; for (let i = 0; i < b.length; i++) if (b[i].uid === V.uid) { m = b[i]; break; }
    return !!m && (m.sp === V.raw || base(m.sp) === V.id) && V.own === !!(L && L.uid === V.uid);
  }
  // 骑过几次（数到 3 就够了）
  function put(o) { E.S.world.ride = Object.assign({}, rec(E.S), o); H.save(); } function count() { const n = rec(E.S).n | 0; if (n < 3) put({ n: n + 1 }); }
  // 下来以后讲一句按钮怎么用：头一回讲点爪印，骑过三次再讲长按能换一只（各讲一次）
  let told = false; function teachBtn() { const r = rec(E.S); if (V.st || !H.idle() || !root.EchoRideLearn) return; if (r.tip) { if (!told) { told = true; root.EchoRideLearn.btnTip(true); } } else if (r.n >= 3 && !r.hold) { put({ hold: 1 }); root.EchoRideLearn.btnTip(false); } }
  const now_ = () => root.performance.now(), own = () => on() && V.own;
  // 说完、教完了要骑上去：对话框一关就骑（ride-learn.js）
  function go2() { pass = true; soon = now_() + 2500; }
  // 'on' 骑 / 'off' 慢慢下来 / 'toggle'；下来以后要接着做的事放 cb
  function ask(kind, cb) {
    const now = now_(); if (kind === 'toggle') kind = on() ? 'off' : 'on'; if (kind === 'on') return start(now); if (!on()) { if (cb) cb(); return false; }
    if (cb) then = cb; if (V.st === 'call') { const f = then; force('cancel'); if (f) f(); return true; }
    if (V.st === 'mount') { const k = V.k; go('down', now); t0 = now - (1 - k) * MS.down; } else if (V.st === 'ride') go('down', now); return true;
  }
  // 马上下地（剧情、对战、换地图……）：画面这一帧就换过来
  function force(why2) { if (!on()) return false; pickSide(); V.st = ''; V.k = 0; then = null; ended = now_(); H.changed('', why2); return true; }
  // 对着人、牌子、水边按 A：骑着的先下来，下来以后再做（world.js 的 interact）。返回 true = 先别做
  function hold(fn) { if (!on()) return false; if (V.st === 'ride') ask('off', fn); return true; }
  // 顶着门、台阶口、冰面、大石头……推：要先下来的返回 true（下来以后手没松，自己就会接着推进去）
  function before(k, warp) { if (!on()) return false; if (k === 'ledge' || (k === 'warp' && H.edge(warp))) return false; if (V.st === 'ride') ask('off'); return true; }
  // 要换地图了：两张户外地图之间的边界接着骑，别的（门、船、飞、传送）下来
  function leaving(id, warp) { if (on() && !(riding() && warp && warp.to === id && H.edge(warp))) force('door'); }
  function onMap(x, y, ok) { front = false; warm = ''; look = 0; P.had = false; P.bad = 0; Z.thin = 0; Z.wide = 0; Z.w = width(x, y, ok); Z.big = Z.w > 1; Z.k = Z.big ? 1 : 0; G.on = false; F.n = 0; if (root.EchoRideLearn) root.EchoRideLearn.onMap(); if (on() && (V.st !== 'ride' || !H.outdoor())) force('map'); }
  function onCell(x, y, ok) { if (bigOn()) sizeCell(Z, width(x, y, ok)); }

  // ---------- 教的时候站在旁边的那只（雨果的看门犬） ----------
  // x、y：在哪一格（可以是小数），朝 (tx, ty) 跑，到了就回头看主角；cr 趴低几成（crT 是要到几成）。身边那只的趴低用 C
  const G = { on: false, sp: null, row: null, id: '', x: 0, y: 0, tx: 0, ty: 0, yaw: 0, v: 0, cr: 0, crT: 0 }, C = { cr: 0, crT: 0 };
  // F：教的时候镜头要拍进去的几样，n 个：在哪一格（x, y）、半边多宽（r）。world3d-open.js 每帧照它退远、挪中间；n = 0 就和平常一样
  const F = { n: 0, x: [0, 0, 0, 0, 0, 0, 0, 0], y: [0, 0, 0, 0, 0, 0, 0, 0], r: [0, 0, 0, 0, 0, 0, 0, 0] };
  function frame(list) { F.n = list ? Math.min(8, list.length) : 0; for (let i = 0; i < F.n; i++) { F.x[i] = list[i][0]; F.y[i] = list[i][1]; F.r[i] = list[i][2]; } }
  function guest(id, x, y, face) { if (!id) { G.on = false; return; } G.on = true; G.id = id; G.sp = MG.species(id); G.row = row(id); G.x = G.tx = x; G.y = G.ty = y; G.yaw = face || 0; G.v = G.cr = G.crT = 0; if (root.Mon3D) root.Mon3D.preload([G.sp]); }
  const guestTo = (x, y) => { G.tx = x; G.ty = y; }, bow = (lent, k) => { (lent ? G : C).crT = k; };
  function guestTick(dt) {
    const s = 1 - Math.exp(-dt / 90); C.cr += (C.crT - C.cr) * s; if (C.cr < .004 && !C.crT) C.cr = 0; if (!G.on) return; G.cr += (G.crT - G.cr) * s;
    const dx = G.tx - G.x, dy = G.ty - G.y, d = Math.hypot(dx, dy), m = Math.min(d, 5.2 * dt / 1000); G.v = dt > 0 ? m / dt * 1000 : 0; if (d > .01) { G.x += dx / d * m; G.y += dy / d * m; }
    const at = H.at(), w = d > .05 ? Math.atan2(dx, dy) : Math.atan2(at.x - G.x, at.y - G.y); let a = w - G.yaw; a = Math.atan2(Math.sin(a), Math.cos(a)); G.yaw += a * (1 - Math.exp(-dt / 100));
  }

  function tick(now) {
    const dt = Math.min(50, Math.max(0, now - last)); last = now; if (!E || !live()) { if (on()) force('off'); G.on = false; if (bigOn()) sizeTick(Z, dt, false, small(), false); button(); return; }   // 不能骑：只管大的伙伴画多大
    const LN = root.EchoRideLearn; if (LN) LN.tick(now); guestTick(dt); if (G.on && !usable()) G.on = false;
    if (on() && (!usable() || H.scripted())) force(H.scripted() ? 'story' : 'gone'); if (on() && !same()) force('swap');
    if (soon) { if (now > soon || on() || start(now)) { soon = 0; if (!on()) pass = false; } }
    if (busy()) {
      // 切到后台再回来：时间一下走了很多，补间直接到头，不倒着演
      const u = now - t0; V.k = Math.min(1, u / MS[V.st]);
      if (V.st === 'call') { wait += dt; if (V.k >= 1 && ready()) go('mount', now); else if (wait > MS.load) force('load'); }
      else if (V.k >= 1) { if (V.st === 'mount') { go('ride', now); count(); } else { V.st = ''; V.k = 0; ended = now; H.changed('', 'off'); say(); teachBtn(); } }
      else if (u > MS.stuck) force('stuck');
    }
    const grow = !on() && LN && LN.going() && H.land() && E.S.settings.rideSmall !== true && canCarry(MG.lead()); if (grow) { Z.big = true; Z.thin = 0; }   // 正在教：画成大的，跑出去才看得清
    if (!own()) sizeTick(Z, dt, false, on() || (!grow && small()), false);   // 骑着跟在身边的那只：先不管路多宽。骑着别的：大的只有一只，身边这只先变小
    // 按钮要出来了：先把多半会来的那只下载好，点了不用等
    if (!on() && now > look && usable() && owns(E.S)) { look = now + 900; const c = pick(E.S), k = c ? c.sp + ':' + (c.mon ? c.mon.uid : '') : ''; if (k && k !== warm) { warm = k; if (root.Mon3D) root.Mon3D.preload([c.mon ? MG.spOf(c.mon) : MG.species(c.sp)]); } }
    button();
  }
  const ready = () => !root.Mon3D || !root.Mon3D.hasModel(V.sp) ? false : root.Mon3D.isLoaded(V.sp);
  const small = () => !H.land() || E.S.settings.rideSmall === true || !canCarry(MG.lead()) || H.crowd(SIZE.crowdR, SIZE.crowdN);
  // 大的伙伴站到主角旁边稍前去：可以的话把要去的那一点放进 spot.tx / ty（world.js 的 trailTick 每帧问）。主角转身时从旁边绕过去，不从主角身上穿过去
  let cellF = null, front = false; const okAt = (a, b) => cellF(Math.round(a), Math.round(b));
  const fits = (o, dt, x, y, yaw) => { const cam = H.cam(); return place(o, dt, x, y, yaw, okAt, row(MG.lead().sp).h, Math.cos(yaw - cam), Math.sin(cam - yaw), H.dlg()); };
  function beside(dt, x, y, yaw, gx, gy, cell) {
    cellF = cell; const ok = okAt; if (big() < .5 || on()) { P.had = false; if (jam) { if (Z.big || on() || !bigOn() || !canCarry(MG.lead())) jam = false; else if (!fits(J, dt, x, y, yaw)) Z.wide = 0; } if (on()) front = false; return front && rear(x, y, yaw, gx, gy, ok); }
    P.had = fits(P, dt, x, y, yaw); if (!P.had) { if ((tight += dt) > SIZE.tightMs) { Z.big = false; Z.wide = 0; jam = true; } return false; } tight = 0; front = true; P.tx = P.x; P.ty = P.y;
    const ax = gx - x, ay = gy - y, bx = P.x - gx, by = P.y - gy, l = bx * bx + by * by; if (l < .01) return true;
    const u = -(ax * bx + ay * by) / l; if (u <= 0 || u >= 1) return true; const cx = ax + bx * u, cy = ay + by * u, d = Math.hypot(cx, cy); if (d >= PLACE.clear) return true;
    // 直着走会撞上主角：先去主角旁边那一点（离现在近的那一边）
    const n = Math.sqrt(l), s = d > .03 ? Math.sign(cx * by - cy * bx) || 1 : 1, qx = x + by / n * s * 1.25, qy = y - bx / n * s * 1.25; if (ok(qx, qy)) { P.tx = qx; P.ty = qy; } return true;
  }
  // 没地方站、刚变小的时候还在主角前面（front：是我们叫它站过去的）：绕到旁边去，两边都是墙就穿到背后。不然它夹在主角和牌子中间，按 A 对着的是它。只管这一次：以后主角自己转过来对着它，照旧能说话
  function rear(x, y, yaw, gx, gy, ok) {
    const sx = Math.sin(yaw), sy = Math.cos(yaw), ax = gx - x, ay = gy - y, d = Math.hypot(ax, ay); if (d > 2.5 || (d > .55 && ax * sx + ay * sy < d * .3)) { front = false; return false; } if (d > 1.3) return false;
    const s = ax * sy - ay * sx >= 0 ? 1 : -1; for (const k of [s, -s]) { const qx = x + sy * k - sx * .2, qy = y - sx * k - sy * .2; if (ok(qx, qy)) { P.tx = qx; P.ty = qy; return true; } }
    P.tx = x - sx; P.ty = y - sy; return ok(P.tx, P.ty);
  }
  // 伙伴现在画多大：0 小的（和以前一模一样）… 1 大的；骑着、正在上下的时候另算（ride3d.js）
  const big = () => (E && bigOn() && H.free() && H.land() && canCarry(MG.lead()) ? Z.k : 0);
  // 画面还在动（上下、变大变小）：站着不动也要按每秒 60 次画
  const moving_ = now => busy() || (G.on && (G.v > 0 || G.cr > 0 || G.crT > 0 || (root.EchoRideLearn && root.EchoRideLearn.going()))) || C.cr > 0 || (Z.k > 0 && Z.k < 1) || now - ended < 700;
  const view = () => (on() ? V : null);
  const enc = v => (riding() ? encFactor(v) : 1);
  // 现在多快（格 / 秒）；没骑是 0
  const spd = () => (riding() ? V.spd : 0);

  const HOLD = 500; let held = false;
  // ---------- 按钮：A、B 旁边的「跑」，骑着的时候是「下来」 ----------
  const ICON = '<svg viewBox="0 0 24 24" width="26" height="26" aria-hidden="true"><path fill="currentColor" d="M12 11.2c2.7 0 5.6 3.1 5.6 5.7 0 1.9-1.3 2.9-3 2.9-1 0-1.7-.5-2.6-.5s-1.6.5-2.6.5c-1.7 0-3-1-3-2.9 0-2.6 2.9-5.7 5.6-5.7zM5.3 8.7c1.2 0 2.2 1.3 2.2 2.800s-1 2.5-2.1 2.5-2.2-1.2-2.2-2.7 1-2.6 2.1-2.6zm13.400 0c1.100 0 2.100 1.100 2.100 2.600s-1.100 2.700-2.200 2.700-2.100-1-2.100-2.500 1-2.800 2.200-2.800zM9.200 4c1.300 0 2.300 1.500 2.300 3.200S10.600 10 9.400 10 7.100 8.700 7.100 7 8 4 9.200 4zm5.600 0c1.200 0 2.100 1.300 2.100 3s-1.100 3-2.300 3-2.100-1.100-2.100-2.800S13.500 4 14.800 4z"/></svg>';
  function dom() { const ab = root.document.querySelector('#w-ctrl .ab'); if (!ab || root.document.getElementById('w-ride')) return; const b = root.document.createElement('button'); b.className = 'w-ride'; b.id = 'w-ride'; b.dataset.act = 'wRide'; b.hidden = true; ab.insertBefore(b, ab.firstChild); sig = '';
    // 长按半秒：换一只来背（ride-learn.js 的 who）；松手那一下不再当成点
    let t = 0; const stop = () => { clearTimeout(t); t = 0; }; b.addEventListener('pointerdown', () => { stop(); held = false; t = setTimeout(() => { t = 0; if (root.EchoRideLearn && root.EchoRideLearn.who()) held = true; }, HOLD); }); ['pointerup', 'pointercancel', 'pointerleave'].forEach(k => b.addEventListener(k, stop)); b.addEventListener('contextmenu', e => e.preventDefault());
  }
  function button() {
    const show = !!E && usable() && owns(E.S), s = !show ? '-' : (on() ? 'off' : rec(E.S).tip ? 'tip' : 'on') + (I18N ? I18N.lang() : ''); if (s === sig) return; const b = root.document.getElementById('w-ride'); if (!b) return; sig = s;
    b.hidden = !show; if (!show) return; const t = tx(on() ? 'w.rd.off' : 'w.rd.run.b'); b.classList.toggle('on', on()); b.classList.toggle('tip', !on() && !!rec(E.S).tip); b.innerHTML = '<i aria-hidden="true">👇</i>' + ICON + '<small></small>'; b.lastChild.textContent = t; b.setAttribute('aria-label', t);
  }

  // hooks（world.js 给的）：open() 现在能不能骑（大地图在跑、新画风的户外画面、没在踏浪）、land() 画面是不是新画风的户外（在水上不算；打起来也算）、side(s) 主角左（1）右（-1）那边能不能站、cam() 镜头朝哪、outdoor() 这张图是不是户外的、idle() 没在说话演剧情、scripted() 剧情正带着主角走、
  //   edge(warp) 是不是通到另一张户外地图的边界、crowd(r, n) 身边 r 格里有没有 n 个人、changed(st, why) 换了一步、bikeOff() 自行车收起来、free() 是不是自由跑、dlg() 对话框开着没有、save()
  function init(api, mg, hooks) { E = api; MG = mg; H = hooks; const LN = root.EchoRideLearn; return Object.assign(LN ? LN.init(api, mg, hooks) : {}, { wRide: () => { if (held) { held = false; return; } if (E.SFX) E.SFX.tap(); if (!on() && rec(E.S).tip) { put({ tip: 0 }); sig = ''; } if (!ask('toggle') && !on()) soon = now_() + 400; } }); }
  // 自己挑一只（以后一直是它）：null = 不挑了
  function choose(uid) { const S = E.S, r = Object.assign({}, rec(S)); if (uid == null) delete r.fav; else r.fav = Object.assign({}, r.fav, { run: uid }); S.world.ride = r; H.save(); }

  const comeText = mon => tx('w.rd.lent.come', { who: tx('w.rd.hugo'), mon });   // 「雨果的看门犬来背你了」：老存档那张卡片也用
  const API = { LIVE, BIG, comeText, SPEED, SIZE, MS, PLACE, FOOT, NEED, row, canCarry, knows, able, no: D.no || {}, lentId: D.lent.run, badges: nBadges, why, grown, speedOf, encFactor, owns, pick, width, newSize, sizeCell, sizeTick, place, rec,
    init, live, bigOn, usable, own, beside, palWas: () => was, on, riding, busy, view, big, enc, spd, ask, go: go2, guest, guestTo, bow, guestView: () => (G.on ? G : null), crouch: () => C.cr, frame, frameView: () => (F.n ? F : null), force, hold, before, leaving, onMap, onCell, tick, dom, choose, moving: moving_, spot: P, _: () => ({ st: V.st, k: V.k, Z, P, V }) };
  if (typeof module !== 'undefined' && module.exports) module.exports = API;
  root.EchoRide = API;
})(typeof window !== 'undefined' ? window : globalThis);
