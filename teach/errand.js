// 回声岛 · 「去用一下」（window.TeachErrand；合同 tools/teach/TEACH.md §11，第 1 节的那一次就是公开版的开场 §2.1）。
// 上完一节，去大地图上找那个人，把今天学的话用一次：说了才给（4 句来回，中间有一处意外）| 听了再选（他说，你挑三张卡里的一张）。
// 说对了东西当场打开：world 那个人旁边多了一样东西（props3d.js 的模型）| bag 包里多了东西或者金币 | road 一条路能走了 | partner 第一只怪兽。
//
// 时间（§11 的表）：0–6 秒换到大地图（2D、省电档、6 秒没画好、那座岛还没去过 → 就在上课的画面里演）；6–16 秒主角在 8–12 步以外，
// 只有脚印没有字，跑到 TA 跟前；16–75 秒 TA 先开口，你说 4 次（🎤、再说一遍、慢一点、看提示都是上课那套）；75–90 秒东西打开，有画面有声音；
// 90–105 秒下一个人问你一句还不会的；最后两个按钮 [今天够了] [去 1 号路玩 / 再玩一会儿]。[今天不去] 一直在；哪次都不会锁死，下次遇到 TA 照样能说。
//
// 不开浏览器也能用的：info(course, 第几节) / where(env) / grant(存档, info, 手) / beside(地图, 人, 不要的格) / gifts(存档, 地图) / owed(plan, 第几节)
// 浏览器里：TeachErrand.run(第几节, { done }) → Promise(怎么结束的：'home' | 'play' | 'more' | 'not' | 'quit')
//          TeachErrand.install(E) 把大地图要问的几样挂到 E.teach 上（guard / mapFix / gifts / talkTo）；story.js 的 enter 叫 TeachErrand.enter(C, how)
(function (root, make) {
  const M = make(root);
  if (typeof module === 'object' && module.exports) module.exports = M;
  if (typeof window !== 'undefined') window.TeachErrand = M;
})(typeof window !== 'undefined' ? window : globalThis, function (root) {
  'use strict';

  // ---------- 计划里的 change.thing → 给什么 ----------
  // in：world 摆在那个人旁边（prop = props3d.js 里的名字）| bag 放进包里（item 物品、coins 金币）| rod 钓竿（放进包里，从此能钓鱼）| road 路开了（守卫让到路边）| partner 第一只怪兽
  // 表里没有的：world 的 prop 就用 thing 的名字，bag 的 item 也是
  const GIFT = {
    starter: { in: 'partner' },
    r0: { in: 'road', to: 'r0', map: 't0', npc: '2', aside: { x: 10, y: 3, face: 'left' } },
    antidote: { in: 'bag', item: 'antidote', n: 1 },
    rod: { in: 'rod', item: 'rod', n: 1 },
    potion: { in: 'bag', item: 'potion', n: 1 },
    coins: { in: 'bag', coins: 20 },
    honey: { in: 'world', prop: 'jar' },
    books: { in: 'world', prop: 'books' },
    stall: { in: 'world', prop: 'stall' },
    paints: { in: 'world', prop: 'paints' },
  };
  const OPEN_MS = 3400;   // 「有东西打开了」演多久（DESIGN.md）

  // ---------- 这一节的「去用一下」：谁、在哪、哪种、给什么 ----------
  function info(C, id) {
    const l = C && C.lesson(id), u = l && l.use && C.get(l.use);
    if (!u) return null;
    const er = l.errand || {}, who = er.who || u.who, unit = (C.units || []).find(x => x.z === l.z) || {}, cast = (unit.cast || {})[who] || {};
    const ch = er.change || {}, inn = ch.in || 'world';
    const g = Object.assign({ thing: ch.thing || '' }, GIFT[ch.thing] || (inn === 'bag' ? { in: 'bag', item: ch.thing, n: 1 } : inn === 'world' ? { in: 'world', prop: ch.thing } : { in: inn }));
    return {
      id: l.id, z: l.z, who, talk: l.use, map: cast.map || '', npc: cast.npc || '', look: cast.look || '', g: cast.g || '', name: cast.name || who,
      opening: !!cast.opening, shape: er.pick ? 'pick' : 'say', thing: g.thing, gift: g, in: g.in, secs: er.secs || 60, next: er.next || null,
    };
  }
  // 上课那边要的 job（TeachPlan.run 认的那种）
  function jobOf(inf, errand) {
    return { kind: 'use', lesson: inf.id, unit: inf.z, talk: inf.talk, who: inf.who, errand: errand || null, min: 2, also: [] };
  }
  // 在哪儿演：'world' 大地图 | 'lesson' 上课的画面里。
  // env = { world 有没有大地图, tier 画质（'2d' 流畅、'low' 省电 = 手机弱）, starter 有没有伙伴, opening 是不是开场, reached 那座岛去过没有, ready 画面（'3d' | '2d' | 'old' | ''）,
  //         shows 要摆的东西这张地图画不画得出来（false = 画不出来）}
  function where(env) {
    env = env || {};
    if (!env.world) return 'lesson';
    if (env.tier === '2d' || env.tier === 'low') return 'lesson';
    if (!env.opening && !env.starter) return 'lesson';
    if (!env.opening && !env.reached) return 'lesson';
    if (env.ready != null && env.ready !== '3d') return 'lesson';   // 6 秒没画好、2D、经典画面（东西摆不出来）
    if (env.shows === false) return 'lesson';                        // 要摆在那个人旁边的东西，这张地图画不出来（屋里）：在上课的画面里看它打开
    return 'world';
  }
  // 那个人旁边哪一格能放东西：左右先、再后面，不放在 avoid（主角站的、走过来的那几格）上。grid 是地图的格子，walk 是能走的字
  function beside(grid, walk, n, avoid) {
    const no = new Set((avoid || []).map(p => p.x + ',' + p.y)); no.add(n.x + ',' + n.y);
    const ok = (x, y) => !!(grid[y] && walk.includes(grid[y][x])) && !no.has(x + ',' + y);
    const order = [[1, 0], [-1, 0], [1, -1], [-1, -1], [0, -1], [1, 1], [-1, 1], [2, 0], [-2, 0]];
    for (const [dx, dy] of order) if (ok(n.x + dx, n.y + dy)) return { x: n.x + dx, y: n.y + dy, yaw: dx > 0 ? -0.5 : dx < 0 ? 0.5 : 0 };
    return null;
  }
  // 给东西（只给一次，存在 S.teach.err[第几节]）。hand = { addItem(id, n), giveStarter(第几个贝壳), spot(info) → { map, x, y, yaw } 东西摆哪儿 }
  // → { rec, fresh }：fresh = 这一次才给的（演打开、响一声）；以前给过 → fresh false，什么都不再给
  function grant(S, inf, hand) {
    const T = S.teach || (S.teach = { v: 1 });
    T.err = T.err || {};
    if (T.err[inf.id]) return { rec: T.err[inf.id], fresh: false };
    const g = inf.gift, rec = { in: g.in, thing: g.thing, t: Date.now() };
    if (g.in === 'partner') { const m = hand && hand.giveStarter ? hand.giveStarter() : null; if (m && m.sp) rec.sp = m.sp; }
    else if (g.in === 'road') rec.to = g.to;
    else if (g.in === 'bag') {
      if (g.coins) { S.coins = (S.coins || 0) + g.coins; rec.coins = g.coins; }
      else if (hand && hand.addItem) { hand.addItem(g.item, g.n || 1); rec.item = g.item; rec.n = g.n || 1; }
    } else if (g.in === 'rod') { if (hand && hand.addItem) hand.addItem(g.item || 'rod', 1); rec.item = g.item || 'rod'; rec.n = 1; }
    else if (g.in === 'world') {
      const at = hand && hand.spot ? hand.spot(inf) : null;
      rec.prop = g.prop; if (at) Object.assign(rec, { map: at.map, x: at.x, y: at.y, yaw: at.yaw || 0 });
    }
    T.err[inf.id] = rec;
    return { rec, fresh: true };
  }
  // 这张地图上因为「去用一下」多出来的东西 → [{ id, kind, x, y, yaw, k }]（k 冒出来 0–1，pop[第几节] = 什么时候开始冒的）
  function gifts(S, mapId, now, pop) {
    const err = (S && S.teach && S.teach.err) || {}, out = [];
    Object.keys(err).forEach(id => {
      const r = err[id];
      if (!r || !r.prop || r.map !== mapId || r.x == null) return;
      const p0 = pop && pop[id], k = p0 != null && now != null ? Math.max(0, Math.min(1, (now - p0) / 900)) : 1;
      out.push({ id: 'te:' + id, kind: r.prop, x: r.x, y: r.y, yaw: r.yaw || 0, k });
    });
    return out;
  }
  // 小镇北口的守卫（第 0 座岛的 Hugo）让开了没有：第 0.2 节的「去用一下」给的就是这条路
  const roadOpen = (S, to) => { const err = (S && S.teach && S.teach.err) || {}; return Object.keys(err).some(k => err[k] && err[k].in === 'road' && err[k].to === to); };
  // 这一节还欠着没去（plan.owes 在就问它）
  const owed = (P, id) => !!(P && P.owes && P.owes(id));

  // ==================== 下面是浏览器里的 ====================
  const ET = () => root.EchoTeach || {};
  const EW = () => (root.EchoWorld && root.EchoWorld.teach) || null;
  const MG = () => root.MonsterGame || null;
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  const t = (k, v) => (ET().t ? ET().t(k, v) : k);
  const doc = () => (typeof document !== 'undefined' ? document : null);
  const pop = {};      // 第几节 → 东西开始冒出来的时间（performance.now）
  let cur = null;      // 正在演的这一次
  let pend = null;     // 等大地图打开以后演（story.js 的 enter 来接）
  const T_ = { log: [], fast: false, force: '' };   // 测试用：log 记下演到哪一步；force 'lesson' | 'world' 不看手机强不强

  function note(x) { T_.log.push(x); if (T_.log.length > 200) T_.log.shift(); }
  function S() { const E = ET().E; return E ? E.S : null; }
  function hand(inf) {
    return {
      addItem: (id, n) => { const G = MG(); if (G && G.addItem) G.addItem(id, n); },
      giveStarter: () => {
        const G = MG(); if (!G || !G.giveStarter) return null;
        const ids = G.STARTERS || [], i = cur && cur.shell != null ? cur.shell : 0;
        return G.giveStarter(ids[i] || ids[0]);
      },
      spot: x => {
        const EM = root.EchoMaps, m = EM && EM.get(x.map), n = m && m.npcs.find(q => q.id === x.npc);
        if (!n) return null;
        const avoid = cur && cur.stand ? [cur.stand] : [{ x: n.x, y: n.y + 1 }];
        const b = beside(m.grid, EM.WALK || '', n, avoid);
        return b ? Object.assign({ map: x.map }, b) : null;
      },
    };
  }
  function envOf(inf) {
    const w = EW(), s = S() || {}, G = MG();
    const env = { world: !!w, opening: inf.opening, starter: !!(s.mon && s.mon.box && s.mon.box.length), tier: w ? w.tier() : '2d', reached: !!w && (inf.z === 0 || w.visited(inf.z)),
      shows: inf.in === 'world' ? !!(w && w.gifts && w.gifts(inf.map)) : true };
    if (T_.force === 'lesson') env.world = false;
    if (T_.force === 'world') env.tier = 'high';
    return env;
  }

  // ---------- 开始 ----------
  // id：第几节（'0.2'）。o.done(go) 演完叫（不给就回首页）
  function run(id, o) {
    o = o || {};
    const C = ET().course, inf = info(C, id);
    if (!inf || cur || pend) return Promise.resolve(false);
    const l = C.lesson(id);
    const job = jobOf(inf, l.errand);
    const teach = S() && S().teach;
    inf.review = !!(inf.opening && teach && teach.err && teach.err[id] && teach.done && teach.done[id] && teach.done[id].b != null);
    note('run:' + id);
    if (where(envOf(inf)) === 'lesson') return inLesson(inf, job, o);
    return new Promise(res => {
      const p = { inf, job, o, t0: Date.now(), started: false, dead: false };
      p.end = go => { if (p.dead) return; p.dead = true; res(go); };
      // 6 秒没开始（没进去大地图、画面没画好）：回到上课的画面里演
      p.fall = () => {
        if (p.dead || p.started) return;
        p.dead = true; if (pend === p) pend = null;
        note('fall:' + inf.id);
        const E = ET().E; if (E && E.RT.scr === 'world' && E.goHome) E.goHome();
        setTimeout(() => inLesson(inf, job, o).then(res), 60);
      };
      pend = p;
      cue(inf);
      const w = EW();
      if (w && w.on() && !w.busy()) { pend = null; w.scene(SC => play(p, SC)); }
      else { const E = ET().E; if (E && E.play) E.play(); }
      const tick = () => { if (p.dead || p.started) return; if (Date.now() - p.t0 > 6000) { p.fall(); return; } setTimeout(tick, 200); };
      setTimeout(tick, 200);
    });
  }
  // 0–6 秒换地图的时候放今天那句话（第一个能直接念的回声）
  function cue(inf) {
    const C = ET().course, l = C && C.lesson(inf.id);
    if (T_.fast || !ET().say) return;
    for (const id of (l && l.items.slice(inf.review ? 3 : 0)) || []) {
      let e = C.get(id); if (e && e.t && /\{/.test(e.t) && e.ex) e = C.get(e.ex);
      if (e && e.t && !/\{/.test(e.t)) { Promise.resolve(ET().say(e)).catch(() => {}); break; }
    }
  }
  // 大地图打开了（world.js → story.js 的 enter）：有等着的就交给它演
  function enter(C, how) {
    if (pend) { const p = pend; pend = null; return () => play(p, C); }
    // 新教学、还没有伙伴：老开场（妈妈、渡轮、通行证）不演；回声博士站在沙滩上，找她说话 = 开场（第 1 节还没上就先去上）
    const G = C.MG, has = G && G.leadSpecies && G.leadSpecies();
    if (has || C.flag('starter')) return null;
    if (C.map.id === 'i0H' && !C.flag('intro')) return () => idle(C);   // 新游戏：不在家里醒来，直接到沙滩上
    if (C.map.id === 't0') return () => { echoOnBeach(C); };
    return null;
  }
  async function idle(C) {
    ['intro', 'mom'].forEach(k => { if (!C.flag(k)) C.set(k); });
    const w = EW();
    if (C.map.id !== 't0') { await w.go('t0', { x: 9, y: 20, dir: 'down' }); }
    echoOnBeach(C);
  }
  const ECHO_AT = { x: 10, y: 19 };   // 你好岛沙滩上（第 19 行是沙子，南边是海）
  function echoOnBeach(C) {
    const LK = C.LOOKS || {};
    let n = C.npc(q => q.id === 'techo');
    if (!n) n = C.spawn({ id: 'techo', look: LK.prof, name: 'Professor Echo', g: 'f', x: ECHO_AT.x, y: ECHO_AT.y, face: 'up', role: 'story' });
    return n;
  }

  // ---------- 大地图上演 ----------
  async function play(p, SC) {
    const w = EW(), inf = p.inf, E = ET().E;
    // 画面画好了才开始（算在 6 秒里）
    while (!p.dead && w.ready() !== '3d' && Date.now() - p.t0 < 6000) await sleep(100);
    if (p.dead) return;
    if (w.ready() !== '3d') { p.fall(); return; }
    p.started = true;
    const c = cur = { inf, p, SC, mode: 'world', shell: null, stand: null, oq: null, quit: false };
    // [今天不去] / 回首页（abort）随时能结束这一次：选样子、换地图、跑过去这些等着的地方不会自己醒，所以和它们赛跑
    const gone = new Promise(r => { c.gone = r; });
    note('world:' + inf.id);
    const box = layer();
    let go = 'play';
    const flow = async () => {
      w.calm(true);
      if (hero().grown() ? !hero().asked(S()) : inf.opening && !hero().asked(S())) await pickLook(box);   // 成年人：没选过的，进地图以前就问
      if (root.EchoSetup && root.EchoSetup.look) root.EchoSetup.look();
      if (c.quit) return 'not';
      const sp = w.spot(inf.map, inf.opening ? ECHO_AT : inf.npc, 8, 12);
      if (!sp) throw new Error('no spot ' + inf.map + '/' + inf.npc);
      await w.go(inf.map, { x: sp.x, y: sp.y, dir: sp.dir });
      if (c.quit) return 'not';
      if (inf.opening) ['intro', 'mom'].forEach(k => { if (!SC.flag(k)) SC.set(k); });
      const n = inf.opening ? echoOnBeach(SC) : w.npc(inf.npc);
      if (!n) throw new Error('no npc ' + inf.npc);
      c.n = n;
      // 指令跟脚印一起收走，给右上角的退出键留出位置。
      const task = doc().createElement('span');
      task.className = 'te-er-task'; task.textContent = ET().tell(inf.id, inf.who);
      box.querySelector('.te-er-feet').appendChild(task);
      feet(box, true);
      n.face = { up: 'down', down: 'up', left: 'right', right: 'left' }[sp.face] || 'down';
      for (const d of sp.path) { if (c.quit) break; await SC.walkPlayer(d, 1); }
      feet(box, false);
      if (c.quit) return 'not';
      c.stand = w.player();
      SC.faceEach(n);
      note('met:' + inf.who);
      await sleep(T_.fast ? 0 : 350);
      if (c.quit) return 'not';
      return talkHere(box, p.job, 'world');
    };
    try {
      go = await Promise.race([flow(), gone]);
    } catch (e) {
      note('err:' + (e && e.message));
      if (root.EchoErr) try { root.EchoErr.log('app', String(e && (e.stack || e.message)), 'teach:errand'); } catch (x) { /* 忽略 */ }
      go = 'quit';
    } finally {
      box.remove();
      palFree();
      if (w) w.calm(false);
      if (cur === c) cur = null;
      if (c.n && c.n.id === 'techo' && SC.flag('starter')) SC.remove(c.n);
      afterGo(go);
      p.end(go);
    }
  }
  // 现在就学：今天这一节上完了，计划给的是「今天完了 + 下一节」，直接上下一节（和上课收尾页的「再学一节」一样）
  function nextJob() {
    const T = ET(), td = T.plan && T.plan.today ? T.plan.today() : null;
    return td && td.kind !== 'lesson' && td.more ? td.more : td || undefined;
  }
  function nextLesson() {
    const T = ET();
    if (T.open) T.open(nextJob());
  }
  // 演完以后去哪儿：今天够了 → 首页；现在就学 → 下一节；再玩一会儿 / 去 1 号路玩 → 留在大地图
  function afterGo(go) {
    const E = ET().E; if (!E) return;
    note('end:' + go);
    if (go === 'home' || go === 'more') {
      setTimeout(() => {
        if (E.RT.scr === 'world' && E.goHome) E.goHome();
        if (go === 'more') setTimeout(nextLesson, 60);
      }, 30);
    }
  }

  // 罩在大地图上的那一层：上课的零件放这里，右上角一直有 [今天不去]
  function layer() {
    const d = doc(), host = d.getElementById('world') || d.body;
    let el = d.getElementById('teach-errand'); if (el) el.remove();
    el = d.createElement('div'); el.id = 'teach-errand';
    const ft = d.createElement('div'); ft.className = 'te-er-feet'; ft.hidden = true; ft.setAttribute('aria-hidden', 'true');
    ft.innerHTML = '<i></i><i></i><i></i><i></i>';
    const les = d.createElement('div'); les.className = 'te-er-les';
    el.append(les, ft, notBtn());
    host.appendChild(el);
    return el;
  }
  function feet(box, on) { const f = box.querySelector('.te-er-feet'); if (f) f.hidden = !on; }
  // [今天不去]：今天首页不再催；人照样站在那儿，下次遇到 TA 照样能说
  function notToday() {
    if (!cur) return;
    note('not');
    const P = ET().plan; if (P && P.notToday) P.notToday();
    if (ET().save) ET().save();
    cur.quit = true;
    if (cur.mode === 'lesson') { const d = cur.done; try { root.TeachLesson.stop(); } catch (e) { /* 忽略 */ } if (d) d('not'); return; }   // stop 不叫 onQuit
    if (cur.les) { const h = cur.les; cur.les = null; try { root.TeachLesson.stop(); } catch (e) { /* 忽略 */ } if (h.res) h.res('not'); }
    if (cur.gone) cur.gone('not');
  }
  function notBtn() {
    const b = doc().createElement('button'); b.type = 'button'; b.className = 'te-er-not'; b.textContent = t('home.not');
    b.addEventListener('click', notToday);
    return b;
  }

  // 选样子：两张图，不写男孩女孩。给哪两个看是谁在用（people.js 的 hero：成年人是两个大人）
  const hero = () => root.EchoPeople.hero;
  function lookCards(K, done) {
    const one = (id, i) => K.tag({ pic: 'assets/people2d/' + id + '_p.webp', t: '', label: t('e.look') + ' ' + (i + 1), onTap: () => {
      hero().set(S(), id); if (ET().save) ET().save();
      note('look:' + id); done(id);
    } });
    const row = K.row(hero().ids().map(one), { even: true });
    return [K.title(t('e.look')), row];
  }
  function pickLook(box) {
    return new Promise(res => {
      const C = ET().course, Kt = root.TeachKite, d = doc();
      const el = d.createElement('div'); el.className = 'te-er-pick'; box.querySelector('.te-er-les').appendChild(el);
      const K = Kt.mount(el, { lang: C.lang, mean: ET().meanLang || 'en' });
      const scr = K.screen({ sand: true, grass: false });
      scr.dune.append(...lookCards(K, id => { K.destroy(); el.remove(); res(id); }));
    });
  }

  // 对话：上课那套（风筝、线轮、再说一遍、慢一点、看提示），人在大地图上（mode 'world'）或者上课的画面里（'lesson'）
  function talkHere(box, job, mode) {
    return new Promise(res => {
      const L = root.TeachLesson, E = ET().E, el = box.querySelector('.te-er-les');
      cur.les = { res };
      const w = EW(), n = cur.n;
      const stage = worldStage(w, n);
      L.open(job, {
        E, el, root: el, stage, world: true, hooks: hooks(),
        onEnd: (sum, go) => { if (ET().afterLesson) ET().afterLesson(sum); const h = cur && cur.les; if (h) { cur.les = null; h.res(go === 'home' ? 'home' : go === 'more' ? 'more' : 'play'); } },
        onQuit: () => { if (ET().save) ET().save(); const h = cur && cur.les; if (h) { cur.les = null; h.res('quit'); } },
      });
    });
  }
  // 大地图上的「舞台」：人都在 3D 里，只告诉上课那边嘴在哪儿（小喇叭挂那儿）、脸在哪儿（风筝别盖住）；东西打开在 3D 里演
  function worldStage(w, n) {
    const head = h => (n ? w.screen(n.x, n.y, h) : null);
    const nil = () => null;
    return {
      place: () => Promise.resolve(), person: nil, monster: nil, player: nil, talk: nil, sky: nil, dune: () => 0, avoid: nil, scene: nil,
      moving: true, close: nil, ropePoints: nil, skip: nil, relayout: nil, preload: () => Promise.resolve(), destroy: nil,
      mouthPoint: () => { const p = head(1.15); return p ? { x: p.x, y: p.y, r: 22 } : null; },
      handPoint: () => { const p = head(0.75); return p ? { x: p.x, y: p.y, r: 22 } : null; },
      faceBox: () => { const p = head(1.3); return p ? { x: p.x - 34, y: p.y - 40, w: 68, h: 74 } : null; },
      open: () => Promise.resolve(),   // 在 hooks.end 里演（要等它演完才出收尾那一页）
    };
  }

  // 开场那段话里，哪一步以前挑贝壳、哪一步说完贝壳打开（四门语言的步数不一样）：
  // 从开头顺着走，第一步岛民那句的意思里说到贝壳、或者上一步的反应里说到贝壳 → 那一步以前挑；最后一步（下一个人问的那句挂在它上面）说完就开
  function shellSteps(C, talk) {
    const tk = C && C.get(talk); if (!tk || !tk.nodes) return { pick: '', open: '' };
    const order = []; for (let k = tk.start, i = 0; k && tk.nodes[k] && i < 30; i++) { order.push(k); k = (tk.nodes[k].next || [])[0]; }
    const says = (n, f) => (n[f] || []).some(q => /three (closed )?shells|greets the shell/i.test(q.g || ''));   // 「一排贝壳」那种只是场景，不算
    let pick = '';
    for (let i = 0; i < order.length && !pick; i++) { const n = tk.nodes[order[i]], prev = i ? tk.nodes[order[i - 1]] : null; if (says(n, 'say') || (prev && says(prev, 'react'))) pick = order[i]; }
    const open = order[order.length - 1] || '';
    return { pick: pick || open, open };
  }
  // 第一次已经领过伙伴。博士说「很高兴认识你」，孩子请她重复，再接「我也很高兴」。
  function reviewTalk(C, inf) {
    const [hello, again, reply] = C.lesson(inf.id).items.slice(3), tk = C.get(inf.talk);
    const say = [Object.assign({ item: hello }, C.get(hello))], last = Object.values(tk.nodes).find(n => n.openq);
    return { id: inf.talk, lesson: inf.id, who: inf.who, kind: 'use', start: 'again', nodes: {
      again: { say, want: C.get(again).c, you: again, next: ['reply'] },
      reply: { say, want: C.get(reply).c, you: reply, next: [], openq: last && last.openq },
    } };
  }
  // 插进上课那套的几处（steps.js 的 talk / end）
  function hooks() {
    const c = cur, inf = c.inf, sh = inf.opening && !inf.review ? shellSteps(ET().course, inf.talk) : null;
    return {
      chat: inf.review ? reviewTalk(ET().course, inf) : null,
      // 开场：岛民对着贝壳说话以前先挑一个贝壳；在上课的画面里演时，第一步以前先选样子
      turn: async (turn, x, pane) => {
        if (!sh) return;
        if (c.mode === 'lesson' && !c.looked && !hero().asked(S())) { c.looked = true; await pickLookIn(x); }
        if (turn && turn.node === sh.pick && c.shell == null) { pane(); await pickShell(x); }
      },
      // 开场：对着贝壳说了，它打开 → 第一只怪兽。pane()（steps.js 的 clearPane）：说话那一块当场收掉、换成打开的东西自己的那一句
      react: async (turn, r, x, pane) => {
        if (!sh || !turn || turn.node !== sh.open || !r || !r.ok) return;
        const E = ET().E, G = grant(S(), inf, hand(inf)), w = EW();
        const d = !c.paned && pane ? pane() : null;
        if (d) { c.paned = true; rewardPane(d, x, inf, G.rec); }
        if (G.fresh) {
          note('give:partner'); if (E.SFX && E.SFX.win) E.SFX.win(); if (E.confetti) E.confetti(160);
          if (c.mode === 'world' && w) w.hud();
        }
        if (c.mode === 'world' && w && G.rec && G.rec.sp) palShow(c, w, d);
      },
      // 挑错了：他照错的做了（上课那边已经念出他挑的那个），马上能改
      did: id => { note('did:' + id); },
      // 下一个人那句留到东西打开以后（end 那一页挂在天上）
      openq: q => { c.oq = q; return true; },
      end: async (sum, pane, x) => end(c, pane, x),
    };
  }
  // 东西打开的那一下，下面那块放什么：它自己的那一句（和收尾那一页的大字是同一句），伙伴带它的图；[今天不去] 跟着收起来（这一节已经记成用过了）
  function rewardPane(d, x, inf, rec) {
    if (!d || !x || !x.K) return false;
    doc().querySelectorAll('.te-er-not').forEach(b => { b.hidden = true; });
    // 一句一行（「X 醒了。」换行「现在是你的伙伴。」），不让第二句从中间折开；顶上打洞的牌子，左右少占一点，字能用上整块的宽
    const o = { t: String(headText(inf, rec)).replace(/([.!?。！？])\s*(?=\S)/u, '$1\n'), hole: 'top' };
    if (inf.in === 'partner' && rec && rec.sp) o.pic = 'assets/mon2d/' + rec.sp + '.webp';
    const tg = x.K.tag(o); tg.classList.add('te-er-got');
    d.appendChild(tg);
    x.syncDune();
    return true;
  }
  // 贝壳打开的那一下：伙伴站到看得见的地方、脸朝镜头（跟着走的时候它在主角身后 = 挡在镜头前面，还被下面那块盖住半截）。
  // 主角周围两格里挑一格：整只在画面里、不压在下面那块上（横屏是右边那一块）、不压在主角和博士身上；差不多的时候挑近的、不站进长草。
  // 演完（练三下以前）w.pal(null) 放开，接着跟着走
  function palShow(c, w, dune) {
    if (!w || !w.pal || !w.screen || !w.player) return null;
    const p = w.player(), n = c.n, d = doc(), win = root;
    const box = dune && dune.closest ? dune.closest('.te-dune') || dune : null, pr = box ? box.getBoundingClientRect() : null;
    const bar = d.querySelector('#teach-errand .te-bar'), top = bar ? bar.getBoundingClientRect().bottom + 4 : 64;
    const vw = win.innerWidth || 390, vh = win.innerHeight || 844;
    // 一个人（或者它）在画面上占的框：脚 h = 0、头 h = 多高；k = 半宽 / 高
    const body = (x, y, h, k) => { const f = w.screen(x, y, 0), t = w.screen(x, y, h); if (!f || !t) return null; const hp = Math.max(8, f.y - t.y), hw = hp * k; return { l: f.x - hw, r: f.x + hw, t: t.y - hp * .1, b: f.y + hp * .08 }; };
    const over = (a, b) => Math.max(0, Math.min(a.r, b.r) - Math.max(a.l, b.l)) * Math.max(0, Math.min(a.b, b.b) - Math.max(a.t, b.t));
    const ppl = [body(p.x, p.y, 1.75, .26), n ? body(n.x, n.y, 1.75, .26) : null].filter(Boolean);
    const pane = pr ? { l: pr.left, r: pr.right, t: pr.top, b: pr.bottom } : null;
    let best = null;
    for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) {
      const x = p.x + dx, y = p.y + dy;
      if ((!dx && !dy) || (n && x === n.x && y === n.y) || !w.walkable(x, y)) continue;
      const b = body(x, y, 1.15, .5); if (!b) continue;
      const area = Math.max(1, (b.r - b.l) * (b.b - b.t));
      const out = b.l < 4 || b.r > vw - 4 || b.t < top || b.b > vh - 4 || (pane && over(b, pane) > 0);
      const hide = ppl.reduce((s, q) => s + over(b, q), 0) / area;
      const s = (out ? 100 : 0) + hide * 12 + Math.hypot(dx, dy) + (w.tile && w.tile(x, y) === ',' ? 1.5 : 0);
      if (!best || s < best.s) best = { x, y, s, out, hide: Math.round(hide * 100) };
    }
    if (!best) { note('pal:none'); return null; }
    w.pal({ x: best.x, y: best.y });
    note('pal:' + best.x + ',' + best.y + (best.out ? ':out' : '') + (best.hide ? ':hide' + best.hide : ''));
    return best;
  }
  const palFree = () => { const w = EW(); if (w && w.pal) w.pal(null); };
  // 东西打开（75–90 秒）→ 开场再练三下、走到岛门口 → 收尾那一页写什么、两个按钮
  async function end(c, pane, x) {
    const inf = c.inf, E = ET().E, w = EW(), world = c.mode === 'world';
    const G = grant(S(), inf, hand(inf)), rec = G.rec;
    if (G.fresh && rec.to === 'r0' && S().world && S().world.flags) S().world.flags.teRoute = 1;
    if (!inf.review) note('open:' + inf.thing);
    // 东西已经打开、这一节记成用过了：右上角的 [今天不去] 收起来（收尾那一页只留 [今天够了] [现在就学 / 去玩]）
    doc().querySelectorAll('.te-er-not').forEach(b => { b.hidden = true; });
    if (G.fresh || (inf.opening && !inf.review)) {
      // 打开的那一下：最后一句的「你想说」、话筒不再留在下面（开场在 react 里已经换过了）
      const d = !c.paned && pane ? pane() : null;
      if (d) { c.paned = true; rewardPane(d, x, inf, rec); }
      if (E.SFX && E.SFX.ok) E.SFX.ok(3);
      if (world) await openInWorld(c, rec);
      else if (!T_.fast) await sleep(600);
      if ((inf.in === 'bag' || inf.in === 'rod') && E.toast && !d) E.toast(bagText(rec), 'gold');
    }
    // 老开场会写的剧情旗标（开场看过、有伙伴、有名字）：伙伴一给就写，练三下的时候回了首页也不缺
    const s = S();
    if (inf.opening && s.player && !s.player.name) { const own = ET().own || {}; if (own.NAME || own.name) s.player.name = String(own.NAME || own.name); }
    if (inf.opening) { const fl = (s.world && s.world.flags) || null; if (fl) ['intro', 'mom', 'starter'].forEach(k => { fl['s:' + k] = 1; }); }
    if (ET().save) ET().save();
    if (inf.opening && world && !inf.review) await practice(c);
    if (c.quit) return { skip: 'quit' };   // 练的时候回了首页（abort）：这一节已经记成用过了（plan 在收尾以前就记），上课那套已经停了，不画收尾那一页
    const next = nextJob(), half = next && next.lesson === inf.id && next.part === 'b';
    const head = inf.review ? t('br.win', { who: ET().name(inf.who) }) : headText(inf, rec);
    const more = inf.opening ? { t: t(half ? 'e.continue' : 'e.now'), go: 'more' } : { t: inf.in === 'road' && rec.to ? t('e.play', { place: w ? w.place(rec.to) : rec.to }) : t('home.play'), go: 'play' };
    // 还要上同一节的下半节，先预告下半节的第一句，不提前问下一节的问题。
    let oq = c.oq;
    if (half) {
      const C = ET().course, id = C.lesson(inf.id).items[3], e = C.get(id);
      oq = e && !/\{/.test(e.t) ? Object.assign({ id, who: inf.who, small: t('e.continue') }, e) : null;
    }
    return { head, primary: { t: t('home.enough'), go: 'home' }, more: [more], oq, review: inf.review };
  }
  function bagText(rec) {
    const G = MG(), it = rec.item && G && G.ITEMS ? G.ITEMS[rec.item] : null, I = root.EchoI18n;
    if (rec.coins) return t('e.coins', { n: rec.coins });
    return (it ? it.icon + ' ' : '') + t('e.bag', { thing: it ? (I && I.label ? I.label(it) : it.en) : rec.item });
  }
  function headText(inf, rec) {
    const w = EW();
    // 伙伴的名字和对战里叫的一样（这门课的写法：英语课 Sprouty、中文课 小芽芽）：不用界面语言的名字表（日语、葡语这些没有怪兽名，会退成英文——第三种语言）
    if (inf.in === 'partner') return t('e.partner', { name: partnerName(rec.sp) });
    if (inf.in === 'road') return t('e.road', { who: ET().name ? ET().name(inf.who) : inf.who, place: w && rec.to ? w.place(rec.to) : rec.to || '' });
    if (inf.in === 'bag' || inf.in === 'rod') return bagText(rec);
    return t('e.world', { who: ET().name ? ET().name(inf.who) : inf.who });
  }
  // 在 3D 里演「东西打开了」
  async function openInWorld(c, rec) {
    const w = EW(), SC = c.SC, n = c.n, ms = T_.fast ? 0 : OPEN_MS;
    if (rec.in === 'world' && rec.prop) { pop[c.inf.id] = typeof performance !== 'undefined' ? performance.now() : Date.now(); await sleep(ms); return; }
    if (rec.in === 'road' && n) {
      // 背后可能是房子，退不开就往旁边让。按守卫走开后的位置验到北口的路。
      const a = c.inf.gift.aside, p = w.player();
      const m = { ...SC.map, npcs: SC.map.npcs.map(q => q === n ? a : q) };
      for (const [dir, dx, dy] of [['down', 0, 1], ['right', 1, 0], ['left', -1, 0]]) {
        const ok = (x, y) => w.walkable(x, y) && !(x === a.x && y === a.y);
        if (!ok(p.x + dx, p.y + dy)) continue;
        const k = ok(p.x + dx * 2, p.y + dy * 2) ? 2 : 1;
        const r = root.EchoGuide.reach({ vis: (_, q) => q === a || !!w.npc(q.id) }, m, p.x + dx * k, p.y + dy * k);
        if (!m.warps.some(q => q.to === rec.to && r.has(q.x + ',' + q.y))) continue;
        await SC.walkPlayer(dir, k);
        break;
      }
      SC.facePlayer('up');
      if (n.y < a.y) await SC.walk(n, 'down', a.y - n.y, 260);
      if (n.x !== a.x) await SC.walk(n, n.x < a.x ? 'right' : 'left', Math.abs(a.x - n.x), 260);
      n.face = a.face; n.ox = n.x; n.oy = n.y;
      await sleep(Math.max(0, ms - 1800));
      return;
    }
    await sleep(ms / 2);
  }
  // 开场：和博士的小怪兽练三下（只陪练、输不了，说满三句就收）；然后到岛门口，守卫远远地问一句（收尾那一页念）
  async function practice(c) {
    const SC = c.SC, G = MG(), box = doc().getElementById('teach-errand'), w = EW();
    if (box) box.hidden = true;
    palFree();
    note('practice');
    c.fight = true;
    try {
      // 「和博士的小怪兽练三下」写在对战的说话框里（开场那一句），不再弹 3 秒就没了的提示条；博士那句「X，该你了」就不说了（TEACH.md §2.1 最多 90 个词）
      const esc = v => String(v).replace(/[&<>"]/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[ch]), prac = esc(t('e.prac'));
      // 大地图被收掉（回首页）时对战不会自己结束：abort() 叫 c.fightEnd('gone')，这里就不再往下走
      // 博士的名字和上课时一样（自己的语言：回声博士 / エコーはかせ / Professor Echo），不是对战表里的英文名，也不换成这门课的写法（trainer.own）；
      // 顶上那一条只写这个名字和头像：没有「训练师 …」，也没有「第 1 区 · …」那一行（tag.sub 给空字）
      const who = (ET().name && ET().name('echo')) || 'Professor Echo';
      const r = await new Promise(res => { c.fightEnd = res; SC.battle('trainer', { foes: [G.newMon('nibbler', 3)], trainer: { name: who, own: true, img: SC.portrait(SC.LOOKS.prof) }, noWhiteout: true, turns: 3, tag: { msg: prac, title: esc(who), sub: '' } }).then(res); });
      c.fightEnd = null;
      note('fight:' + r);
      if (r === 'gone' || c.quit) return;
      if (G.healAll) G.healAll();
      // 走到往北口去的小路上：守卫 Hugo 在北口（被房子挡着），远远喊一句你还不会的（内容里就是「有人远远喊」）
      await w.go('t0', { x: 9, y: 7, dir: 'up' });
      note('gate');
    } finally { c.fight = false; if (box) box.hidden = false; }
  }

  function partnerName(id) {
    const G = MG(), sp = id && G ? G.species(id) : null, E = ET().E;
    return sp ? (E && E.lang && E.termOf ? E.termOf('monster', sp.en) : sp.en) : '';
  }
  // 名字与领到的伙伴一致，读屏也能按名字挑。
  function pickShell(x) {
    return new Promise(res => {
      const lay = cover(x), sv = (root.Cartoon && root.Cartoon.shell) ? root.Cartoon.shell() : '';
      const one = i => {
        const s = doc().createElement('span'), name = partnerName(MG().STARTERS[i]);
        s.className = 'te-er-shell'; s.innerHTML = sv;
        return x.K.tag({ pic: s, t: name, label: name, onTap: () => { cur.shell = i; note('shell:' + i); lay.remove(); res(i); } });
      };
      lay.append(x.K.title(t('e.shell')), x.K.row([one(0), one(1), one(2)], { even: true }));
      if (T_.fast && T_.shell != null) { const b = lay.querySelectorAll('.te-tag')[T_.shell]; if (b) b.click(); }
    });
  }
  function pickLookIn(x) {
    return new Promise(res => {
      const lay = cover(x);
      lay.append(...lookCards(x.K, id => { lay.remove(); res(id); }));
    });
  }
  // 盖在这一屏上面的一小页（沙丘那块），挑完就收
  function cover(x) {
    const d = doc(), lay = d.createElement('div'); lay.className = 'te-er-cover';
    x.K_root.appendChild(lay);
    return lay;
  }

  // ---------- 上课的画面里演（大地图用不了的时候）----------
  function inLesson(inf, job, o) {
    return new Promise(res => {
      if (cur) { res(false); return; }
      cur = { inf, mode: 'lesson', shell: null, stand: null, oq: null };
      note('lesson:' + inf.id);
      let over = false, btn = null;
      const done = go => {
        if (over) return; over = true;
        cur = null; if (btn) btn.remove();
        if (go === 'play') { const E = ET().E; setTimeout(() => { if (E && E.play) E.play(); }, 60); }
        else if (go === 'more') setTimeout(nextLesson, 60);
        else if (o.done) o.done(go); else if (ET().home) ET().home(true);
        note('end:' + go);
        res(go);
      };
      cur.done = done;
      Promise.resolve(ET().open(job, { hooks: hooks(), onDone: done, quit: () => done('quit') })).then(ok => {
        if (!ok) { done('quit'); return; }
        // [今天不去] 在上课的画面里也一直在
        const box = doc().getElementById('teach'); if (box && !over) { btn = notBtn(); btn.classList.add('in'); box.appendChild(btn); }
      });
    });
  }

  // ---------- 大地图要问的几样（挂到 E.teach 上）----------
  function install(E) {
    const api = E.teach || (E.teach = {});
    // 小镇北口的守卫：新教学里不看徽章，0.2 的「去用一下」以后让到路边（还站着，不挡路）；别的守卫照旧。
    // 有第一枚徽章的（新教学以前就在玩的老存档）：0.2 还没去也不挡路，站在路边等他来做；做过了就和别的守卫一样走开——他只会说「要有你好徽章」
    const badged = () => { const mon = E.S && E.S.mon; return !!(mon && mon.badges && Object.keys(mon.badges).length); };
    api.guard = (n, M) => (M && M.id === 't0' && n.id === '2' && !(badged() && roadOpen(E.S, 'r0') && !cur && !pend) ? false : null);
    api.mapFix = M => {
      const s = E.S;
      if (M.id === 't0') {
        const n = M.npcs.find(q => q.id === '2'); if (!n) return;
        if (roadOpen(s, 'r0') || badged()) { const a = GIFT.r0.aside; n.x = n.ox = a.x; n.y = n.oy = a.y; n.face = n.home = a.face; n.teAside = true; }
      } else if (M.id === 'r0' && !M.npcs.some(q => q.id === 'te-g1')) {
        // 「要有徽章」挪到 1 号路的最北头（§6.1）：两个守卫站在出口前面，有了第一枚徽章就让开
        const t0 = root.EchoMaps && root.EchoMaps.get('t0'), g0 = t0 && t0.npcs.find(q => q.id === '2'), say = g0 && g0.say;
        [11, 12].forEach((x, i) => M.npcs.push({ id: 'te-g' + (i + 1), role: 'guard', badge: 1, name: 'Guard', look: 'guard', g: 'm', x, y: 1, face: 'down', home: 'down', seed: 0, sight: 0, say }));
      }
    };
    api.gifts = (M, now) => gifts(E.S, M.id, now, pop);
    // 在大地图上遇到 TA：还欠着 TA 一次「去用一下」→ 就地演，返回 true（不再说平常的话）
    api.talkTo = (n, M) => {
      const C = ET().course, P = ET().plan; if (!C || !P || cur || pend) return false;
      if (n.id === 'techo') {
        const first = C.lessons[0];
        if (first && owed(P, first.id)) { run(first.id); return true; }
        if (E.toast) E.toast(t('e.first', { l: (ET().mean && ET().mean.title(first.id)) || first.id, who: ET().name ? ET().name('echo') : 'Professor Echo' }));
        setTimeout(() => { if (E.goHome) E.goHome(); setTimeout(() => { if (ET().open) ET().open(first.id); }, 60); }, 400);
        return true;
      }
      const l = C.lessons.find(x => { const i = info(C, x.id); return i && i.map === M.id && i.npc === n.id && owed(P, x.id); });
      if (!l) return false;
      run(l.id);
      return true;
    };
    return api;
  }

  const busy = () => !!cur, due = () => !!pend;   // due：正等大地图打开
  // 返回键：大地图上演的时候 = 今天不去（上课的画面里由上课那边自己管）；
  // 和博士练三下的时候 = 对战左上角的 ×（问一句「要走吗」，走了照样往岛门口去，和练完一样）
  function back() {
    if (!cur || cur.mode !== 'world') return false;
    if (cur.fight) {
      const x = [...doc().querySelectorAll('[data-act=bFlee]')].find(b => b.offsetParent !== null);
      if (!x) return false;   // 对战还没画出来：交给 game.js 回首页（abort 收拾）
      x.click(); return true;
    }
    notToday(); return true;
  }
  // 大地图被收掉了（回首页：返回键、冒险时间到了……）：这一次当作没演完，人还在那儿，下次遇到 TA 还能说。
  // 上课那套已经被 EchoTeach.stop 停了（不叫 onQuit），对战也不会自己结束：在这里把等着的都放掉，cur 才清得掉
  function abort() {
    const c = cur; if (!c || c.mode !== 'world') return;
    note('abort'); c.quit = true;
    if (c.fightEnd) { const f = c.fightEnd; c.fightEnd = null; f('gone'); }
    if (c.les) { const h = c.les; c.les = null; h.res('quit'); }
    if (c.gone) c.gone('quit');
  }

  return { lookCards, GIFT, OPEN_MS, info, jobOf, where, beside, grant, gifts, roadOpen, owed, shellSteps, run, enter, install, busy, due, back, abort, T: T_ };
});
