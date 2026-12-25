// 回声岛 · 神兽岛：开没开、小白船、传闻、岛上的东西、存档、测试开关（EchoLegend）
// 地图在 isles/l-legends.js，谜题的规则和小条在 legend-riddle.js（EchoRiddle），岛上的样子在 legend3d.js（EchoLegend3D），字在 legend-strings.js。
// 老文件只留一两行钩子：story.js 先问 story(hook, C, arg)，它给了一段就演、别的岛的剧情让开；world.js 换图时叫 fix(M)，每帧问 things(M, now)。
// 存档只用 S.world.leg2 = { 岛的编号: { seen 上过岛, heard 听过传闻, piece 捡了地图碎片, open 开过, solved 谜题解开了 } }，都是 1 或者没有；
// 旧版不认识这一格也会原样留着（game.js 的 merge），站在岛上存的档在旧版里回到你好岛（world.js 的 loadMap）。
// 家庭版（没有新教学）没有神兽岛：state() 是 'none'，只有「老神兽不再消失」（story.js 的 legGone）。
(function (root) {
  'use strict';
  const LIST = { warmspring: { mon: 'springlion', badges: 3, isles: 3, stage: 1, lv: 16, rumour: 't2' } };
  const HARBOUR = { t0: { boat: [15, 23], back: { x: 14, y: 23, dir: 'up' } } };   // 哪张图的码头叫得到船；地图连起来以后往这里加
  const doc = () => root.document, tx = (k, p) => (root.EchoI18n ? root.EchoI18n.t(k, p) : k), esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  let E = null, MG = null;
  const T = { bank: null, mean: null, course: null };   // 测试、测试开关用：换掉题库、意思、课程

  // ---------- 存档 ----------
  const W = () => (E && E.S && E.S.world) || {};
  const look = id => ((W().leg2 || {})[id]) || {};   // 只看，不建
  const rec = id => { const w = W(); w.leg2 = w.leg2 || {}; return (w.leg2[id] = w.leg2[id] || {}); };
  const mark = (id, k) => { const r = rec(id); if (!r[k]) { r[k] = 1; if (E.save) E.save(); } };

  // ---------- 开没开 ----------
  const ET = () => root.EchoTeach || null;
  const course = () => T.course || (ET() && ET().course) || null;
  const lang = () => (course() && course().lang) || (E && E.course) || 'en';
  // 这门语言的题库（teach/trial.js 的 TeachTrial.bank）；没装 = 没有这座岛
  const bank = () => { if (T.bank) return T.bank(lang()); const Q = root.TeachTrial; try { return Q && Q.bank ? Q.bank(lang()) : null; } catch (e) { return null; } };
  const mean = m => { if (T.mean) return T.mean(m) || ''; const Q = root.TeachTrial; try { return (Q && Q.mean && Q.mean(m)) || ''; } catch (e) { return ''; } };
  const badges = () => Object.keys((E && E.S && E.S.mon && E.S.mon.badges) || {}).length;
  // 课程里前几座岛的课都在（只看有没有，不看学没学过：没学过的，试炼自己会挡）
  function taught(n) { const c = course(), u = (c && (c.data || c).units) || []; for (let z = 0; z < n; z++) { const q = u.find(x => x.z === z); if (!q || !(q.lessons || []).length) return false; } return true; }
  const teachOn = () => !!(E && E.teach);
  // 走开了（左上角、菜单里换地方、换图）：石鼓、试炼那一条都收掉，说到哪都记着；镜头也放回去
  const leave = () => { [root.EchoRiddle, root.TeachTrialUI].forEach(q => { if (q && q.open) try { q.open(); } catch (e) { q.open = null; } }); };
  // 'none' 家庭版、没有这座岛 | 'fog' 只远远看得见一团雾 | 'open' 船能去。开过一次就一直开着
  function state(id) {
    const L = LIST[id]; if (!L || !teachOn()) return 'none';
    if (look(id).open) return 'open';
    const b = bank();
    if (badges() < L.badges || !taught(L.isles) || !b || !(b.ok && b.ok[L.stage] === true)) return 'fog';
    rec(id).open = 1;   // 徽章以后怎么变都不收回去（跟着下一次存档一起存）
    return 'open';
  }
  const opened = () => Object.keys(LIST).filter(id => state(id) === 'open');
  // 站在 mapId 的码头，船去得了哪些岛
  const harbour = mapId => (HARBOUR[mapId] ? opened() : []);
  // 传闻：徽章至少一枚、课程和题库都在、还没听过。只差徽章也听得到
  function rumour(id) {
    const L = LIST[id], b = bank(), m = b && b.mon && b.mon[L.mon];
    return state(id) !== 'none' && !look(id).heard && badges() >= 1 && taught(L.isles) && b && b.ok && b.ok[L.stage] === true && m && m.rumour && m.rumour[0] ? m.rumour[0] : null;
  }
  // 海上那个影子：站在 mapId 上看得见哪一座（legend3d.js 画）
  const shade = mapId => Object.keys(LIST).find(id => LIST[id].rumour === mapId && state(id) !== 'none') || '';

  // ---------- 岛上的格子 ----------
  // 换图时：谜题没解开，热水漫在路上（def.hot 那些格子换成水）；解开了照原样。只改内存里这张图
  function fix(M) {
    const d = M && M.def; if (!d || !d.hot || !LIST[M.id]) return;
    M.grid = d.rows.map(r => [...r]);
    if (!look(M.id).solved) d.hot.forEach(([x, y]) => { M.grid[y][x] = '~'; });
  }
  const solved = id => !!look(id).solved;
  // 跟你走了、可是这次没带在队里：它在岛上的泉水边歇着（story.js 问：收服了还画不画）
  const rests = (C, n) => { if (!n.isle || !LIST[C.map && C.map.id]) return false; const m = (E && E.S && E.S.mon) || {}, uid = (m.box || []).filter(x => x.sp === n.mon).map(x => x.uid); return uid.length > 0 && !uid.some(u => (m.team || []).includes(u)); };
  // 神兽没走出来以前不在（story.js 的 hidden 问）
  const hides = (C, n) => !!(n.isle && !solved(Object.keys(LIST).find(id => LIST[id].mon === n.mon)));

  // ---------- 会动的小东西：头顶的画泡泡、稻草人脚下的地图碎片 ----------
  // legend3d.js 和流畅模式（draw2D）画。每帧都问，算好的留着用
  const TH = { key: '', out: null };
  function things(M, now) {
    if (!M || !E || !Object.keys(LIST).some(id => LIST[id].rumour === M.id)) return null;
    const k = M.id + '|' + badges() + '|' + JSON.stringify(W().leg2 || 0) + '|' + (bank() ? 1 : 0) + (course() ? 1 : 0);
    if (TH.key !== k) {
      TH.key = k; TH.out = [];
      Object.keys(LIST).forEach(id => {
        if (LIST[id].rumour !== M.id) return;
        const joe = M.npcs.find(n => n.id === 'joe');
        if (joe && rumour(id)) TH.out.push({ id: 'leg-bubble', kind: 'bubble', n: joe, x: joe.x, y: joe.y });
        if (look(id).heard && !look(id).piece) TH.out.push({ id: 'leg-piece', kind: 'mappiece', x: 24, y: 6 });
      });
    }
    TH.out.forEach(q => { if (q.n) { q.x = q.n.x; q.y = q.n.y; } });
    return TH.out;
  }
  // 石鼓刚响过、飘着的大泡泡：谜题写，legend3d.js 每帧看
  const fx = { hit: null, bubble: null, rise: 0 };

  // ---------- 剧情（story.js 先问这里） ----------
  const toRock = C => { const l = C.map.def.lion, p = C.pl; return -Math.atan2(l.x - p.x - .5, p.y + .5 - l.z); };   // 从站的地方看狮头石要转多少
  const page = (ui, x) => Object.assign({ who: tx('w.who.nar'), emo: '♨️', en: '', ui, lang: true }, x || {});
  const nameOf = id => { const w = root.EchoWorld; return (w && w.teach && w.teach.place && w.teach.place(id)) || id; };
  const monName = C => { const s = C.MG.species.bind(C.MG); return id => (C.E.lang && C.E.termOf ? C.E.termOf('monster', s(id).en) : s(id).en); };
  // 一页几张画，点一张。给出点了第几个（-1 = 不去）
  async function ask(C, ui, opts, no) {
    let got = -1;
    await C.talk([page(ui, { emo: '⛵', kind: 'choice', opts: opts.concat([{ html: esc(no), cls: 'ghost' }]), pick: i => { got = i < opts.length ? i : -1; return []; } })]);
    return got;
  }
  async function boatOut(C, ids) {
    const i = await ask(C, tx('leg.where'), ids.map(id => ({ html: pic(id) + '<span>' + esc(nameOf(id)) + '</span>', cls: 'sun leg-opt' })), tx('leg.stay'));
    if (i >= 0) await root.EchoWorld.sail(ids[i], { x: 1, y: 17, dir: 'right' });
  }
  async function boatHome(C) {
    const i = await ask(C, tx('leg.back'), [{ html: esc(tx('leg.back.yes')), cls: 'sun' }], tx('leg.stay'));
    if (i >= 0) await root.EchoWorld.sail('t0', HARBOUR.t0.back);
  }
  async function hearRumour(C, n, id) {
    const r = rumour(id); if (!r) return;
    C.faceEach(n);
    await C.talk([{ who: n.name, look: n.look, g: n.g, en: r.t, ui: mean(r.m), lang: true }]);
    mark(id, 'heard');
    // 镜头转向东边的海，看一会儿那个影子，再转回来。镜头升到树顶上面；流畅模式不转（只有头顶的画）
    const w = root.EchoWorld;
    if (/^(high|mid|low)$/.test(w.gfxTier())) await w.lookAt(-Math.PI / 2, 1300, 2600, 0, { h: 13, pitch: -.1 });
  }
  async function takePiece(C, id) {
    mark(id, 'piece'); if (E.SFX) E.SFX.star(2);
    await C.talk([page(tx('leg.piece'), { emo: '🗺️' })]);
  }
  // 解开了：白汽罩一下，热水退下去，镜头转向狮头石，它从嘴里走出来
  async function comeOut(C, id) {
    const M = C.map, d = M.def, n = C.npc(q => q.isle), [x0, y0] = d.lion.from, [x1, y1] = d.lion.stand, w = root.EchoWorld;
    mark(id, 'solved'); const here = () => C.map === M && (!E.RT || !E.RT.scr || E.RT.scr === 'world'); if (!here()) return;   // 刚解开就走开了：记着，下次上岛它已经在外面
    const v = steam(true); await C.wait(650); if (!here()) { steam(false, v); return; }
    fix(M); if (n) { n.x = x0; n.y = y0; n.face = 'down'; }
    C.refresh(); C.hud(); if (E.SFX) E.SFX.win();
    await C.wait(250); steam(false, v);
    const turn = /^(high|mid|low)$/.test(w.gfxTier()) ? w.lookAt(0, 1000, 3000, 0, { x: d.lion.stand[0] + .75, z: d.lion.stand[1] + 6.2, h: 2.6, pitch: .07 }) : null;   // 镜头飞过去：狮头石前面，它朝你走出来
    if (n) { await C.wait(900); await C.walk(n, 'down', y1 - y0, 260); if (n.x !== x1) n.x = x1; }
    if (turn) await turn;
    await C.talk([page(tx('leg.out'), { emo: '🦁' })]);
  }
  function steam(on, el) {
    if (!on) { if (el) { el.style.opacity = 0; setTimeout(() => el.remove(), 700); } return null; }
    const h = doc().getElementById('w-view'), d = doc().createElement('div'); d.className = 'leg-steam'; if (h) h.appendChild(d); void d.offsetWidth; d.style.opacity = 1; return d;
  }
  async function riddle(C, id) {
    const p = C.pl; if (p.y > 16) C.facePlayer('up');
    const ok = await root.EchoRiddle.play(C, { fx, course: course() });
    if (ok) await comeOut(C, id);
  }
  // 说话的时候镜头挪到旁边：你和它面对面，后面是狮头石。竖着拿，字在下半截，两个人站在上半截；横着拿，字在右边，两个人在左边。→ 放回去（画面不能转 → null）
  function beside(C, n) {
    const w = root.EchoWorld; if (!w || !w.hold || !/^(high|mid|low)$/.test(w.gfxTier())) return null;
    const v = doc().getElementById('w-view'), wide = v && v.clientWidth > v.clientHeight, yaw = wide ? -.5 : -.4, D = wide ? 7.2 : 9, side = wide ? 3 : .1, x = n.x + .5 - .1, z = n.y + .4;
    return w.hold(yaw, 700, 0, { x: x + Math.sin(yaw) * D + Math.cos(yaw) * side, z: z + Math.cos(yaw) * D - Math.sin(yaw) * side, h: wide ? 1.9 : 2.3, pitch: wide ? -.09 : -.27 });
  }
  // 它走出来以后按 A：试炼接上以前只说一句。teach/trial-ui.js 装好以后把 API.lion 换成它自己的那一段（C, n, 岛的编号）
  const lionLine = async (C, n) => { C.faceEach(n); await C.talk([{ who: monName(C)(n.mon), emo: '🫧', en: '', ui: tx('leg.more'), lang: true }]); };

  let came = '';   // 这一趟上岛自己开始过谜题没有（走近第一次自己开始；走开以后要按 A）
  const HOOKS = {
    enter(C) {
      const id = C.map.id; came = '';
      if (LIST[id]) { if (state(id) === 'none') return () => C.goMap('t0', HARBOUR.t0.back);    // 换成了家庭版、关掉了新教学：回家
        // 头一回上岛：镜头往东转，看一眼那块冒着白汽的狮头石
        const first = !look(id).seen; mark(id, 'seen');
        if (first && /^(high|mid|low)$/.test(root.EchoWorld.gfxTier())) return () => root.EchoWorld.lookAt(toRock(C), 1100, 2600, -.16);
      }
      return null;
    },
    step(C) {
      const M = C.map, p = C.pl, d = M.def;
      if (LIST[M.id] && d.drums && !solved(M.id) && came !== M.id && Object.values(d.drums).some(([x, y]) => Math.abs(x - p.x) + Math.abs(y - p.y) <= 1)) { came = M.id; return () => riddle(C, M.id); }
      const pc = pieceAt(M, p.x, p.y); if (pc) return () => takePiece(C, pc);
      return null;
    },
    talk(C, n) {
      const M = C.map;
      if (n.isle && LIST[M.id]) return () => (API.lion || lionLine)(C, n, M.id);
      if (n.id === 'joe') { const id = Object.keys(LIST).find(k => LIST[k].rumour === M.id && rumour(k)); if (id) return () => hearRumour(C, n, id); }
      return null;
    },
    tile(C, f) {
      const M = C.map, d = M.def || {}, at = q => q && q[0] === f.x && q[1] === f.y, h = HARBOUR[M.id];
      if (!f.statue) return null;
      if (h && at(h.boat)) { const ids = harbour(M.id); return ids.length ? () => boatOut(C, ids) : null; }   // 一座都没开：照老样子念船名那两块字
      if (LIST[M.id]) {
        if (at(d.boat)) return () => boatHome(C);
        if (Object.values(d.drums).some(at)) return solved(M.id) ? () => { beat(d, f); return C.talk([page(tx('leg.drums.done'), { emo: '🥁' })]); } : () => { came = M.id; return riddle(C, M.id); };
        return () => { if (solved(M.id) && C.MG && C.MG.healAll) { C.MG.healAll(); if (E.SFX) E.SFX.star(1); return C.talk([page(tx('leg.spring.heal'))]); } return C.talk([page(tx('leg.spring'))]); };   // 谜题解开以后，岛上的泉水随时能泡
      }
      const pc = pieceAt(M, f.x, f.y + 1); if (pc) return () => takePiece(C, pc);
      return null;
    },
  };
  const beat = (d, f) => { const c = Object.keys(d.drums).find(k => d.drums[k][0] === f.x && d.drums[k][1] === f.y); fx.hit = { colour: c, at: now(), ok: true }; if (root.EchoRiddle) root.EchoRiddle.boom(c); };
  const now = () => (root.performance ? performance.now() : Date.now());
  const pieceAt = (M, x, y) => { const q = (things(M) || []).find(t => t.kind === 'mappiece' && t.x === x && t.y === y); return q ? Object.keys(LIST).find(id => LIST[id].rumour === M.id) : ''; };
  const story = (hook, C, arg) => (HOOKS[hook] && E ? HOOKS[hook](C, arg) : null);

  // ---------- 画：狮头石（坐船那一页、流畅模式的地图、头顶的泡泡都用这几笔） ----------
  // k 个单位宽的狮头，(x, y) 是中心；flow 0 不画水、1 宽的、.4 退下去以后的
  function head(g, x, y, k, flow, blue) {   // blue：不是石头，是泡泡狮自己——蓝色的、一圈泡泡鬃毛（头顶的画泡泡用）
    if (blue) return foam(g, x, y, k);
    const o = (a, b, r, c, sy) => { g.fillStyle = c; g.beginPath(); g.ellipse(x + a * k, y + b * k, r * k, r * k * (sy || 1), 0, 0, 7); g.fill(); };
    g.save(); g.lineJoin = 'round'; g.lineCap = 'round';
    for (let r = 0; r < 2; r++) for (let i = 0; i < 17; i++) {                                       // 鬃毛：两圈往外甩的石头
      const a = Math.PI * (.62 + (i + r * .5) / (r ? 17 : 16) * 1.76), sw = Math.cos(a) < 0 ? -.22 : .22, L = (r ? .5 : .43) + (i % 3) * .03; g.strokeStyle = r ? '#8d3f2a' : '#b9583c'; g.lineWidth = k * (r ? .115 : .1);
      if (!r) g.strokeStyle = i % 2 ? '#c96a44' : '#b9583c';
      g.beginPath(); g.moveTo(x + Math.cos(a) * .24 * k, y + Math.sin(a) * .24 * k); g.quadraticCurveTo(x + Math.cos(a) * L * .8 * k, y + Math.sin(a) * L * .8 * k, x + Math.cos(a + sw) * L * k, y + Math.sin(a + sw) * L * k); g.stroke();
    }
    o(0, 0, .3, '#e39a68', 1.06); o(0, -.1, .22, '#efb283', .7);
    [-1, 1].forEach(s => { o(s * .125, -.05, .05, '#fff3c4', .8); o(s * .125, -.045, .024, '#4a2015', 1.2); g.strokeStyle = '#8d3f2a'; g.lineWidth = k * .035; g.beginPath(); g.moveTo(x + s * .2 * k, y - .105 * k); g.lineTo(x + s * .07 * k, y - .125 * k); g.stroke(); });
    o(-.07, .08, .1, '#f7cfa6', .8); o(.07, .08, .1, '#f7cfa6', .8); o(0, .02, .055, '#7c3524', .7);
    o(0, .2, .115, '#4a2015', .8);
    if (flow) { const w = .1 * flow; g.fillStyle = '#bff2f0'; g.beginPath(); g.moveTo(x - w * k, y + .17 * k); g.lineTo(x + w * k, y + .17 * k); g.lineTo(x + w * 1.35 * k, y + .52 * k); g.lineTo(x - w * 1.35 * k, y + .52 * k); g.fill(); g.strokeStyle = '#ffffff'; g.lineWidth = k * .02; [-.5, .1, .6].forEach(q => { g.beginPath(); g.moveTo(x + q * w * k, y + .2 * k); g.lineTo(x + q * w * 1.2 * k, y + .5 * k); g.stroke(); }); }
    g.restore();
  }
  function foam(g, x, y, k) {
    const o = (a, b, r, c, sy) => { g.fillStyle = c; g.beginPath(); g.ellipse(x + a * k, y + b * k, r * k, r * k * (sy || 1), 0, 0, 7); g.fill(); };
    for (let i = 0; i < 15; i++) { const a = i / 15 * Math.PI * 2, r = .36 + (i % 2) * .05; o(Math.cos(a) * r, Math.sin(a) * r, .115 + (i % 3) * .015, i % 2 ? '#3f9fd8' : '#6cc3ee'); }
    for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2 + .2; o(Math.cos(a) * .27, Math.sin(a) * .27, .1, i % 2 ? '#a6e0f8' : '#d6f3ff'); }
    o(0, .02, .24, '#8ed4f4', 1.02); [-1, 1].forEach(s => { o(s * .095, -.03, .042, '#ffffff', 1.15); o(s * .09, -.025, .024, '#12324a', 1.25); });
    o(0, .075, .035, '#1f5f8a', .7); o(-.045, .13, .055, '#e8f9ff', .8); o(.045, .13, .055, '#e8f9ff', .8); [[-.3, -.36, .05], [.34, -.3, .035], [.4, .22, .045]].forEach(([a, b, r]) => o(a, b, r, 'rgba(255,255,255,.9)'));
  }
  let PIC = '';
  // 坐船那一页的画：蓝天、海、狮头石、白汽
  function pic(id) {
    if (PIC || !doc()) return PIC;
    try {
      const c = doc().createElement('canvas'); c.width = 260; c.height = 170; const g = c.getContext('2d'), G = (y0, y1, a, b) => { const q = g.createLinearGradient(0, y0, 0, y1); q.addColorStop(0, a); q.addColorStop(1, b); return q; };
      g.fillStyle = G(0, 120, '#5aa9e6', '#ffe9cf'); g.fillRect(0, 0, 260, 170); g.fillStyle = G(118, 170, '#3fb7c6', '#1f8fae'); g.fillRect(0, 118, 260, 52);
      g.fillStyle = '#f7d596'; g.beginPath(); g.ellipse(130, 132, 104, 20, 0, 0, 7); g.fill(); g.fillStyle = '#b9583c'; g.beginPath(); g.moveTo(44, 130); g.lineTo(66, 82); g.lineTo(96, 64); g.lineTo(170, 60); g.lineTo(200, 86); g.lineTo(218, 130); g.fill();
      head(g, 130, 78, 112, 1); g.fillStyle = '#7fe0d8'; g.beginPath(); g.ellipse(130, 136, 38, 9, 0, 0, 7); g.fill();
      g.fillStyle = 'rgba(255,255,255,.75)'; [[118, 18, 13], [134, 12, 16], [150, 20, 12], [92, 126, 9], [170, 128, 10]].forEach(([a, b, r]) => { g.beginPath(); g.arc(a, b, r, 0, 7); g.fill(); });
      PIC = '<img class="leg-pic" alt="" src="' + c.toDataURL('image/png') + '">';
    } catch (e) { PIC = ''; }
    return PIC;
  }

  // ---------- 流畅模式（world.js 的 create2D） ----------
  const COL = { red: '#d8433a', blue: '#2f74c8', yellow: '#f2b52c' };
  // 三种记号：红圆、蓝方、黄三角——看颜色分不清的人看形状
  function sign(g, c, x, y, r) { g.beginPath(); if (c === 'red') g.arc(x, y, r, 0, 7); else if (c === 'blue') g.rect(x - r * .88, y - r * .88, r * 1.76, r * 1.76); else { g.moveTo(x, y - r * 1.1); g.lineTo(x + r * 1.1, y + r * .85); g.lineTo(x - r * 1.1, y + r * .85); g.closePath(); } g.fill(); }
  // 地标格子：泉水、石鼓。别的（小船）照原来的画 → false
  function mark2D(g, m, x, y, t) {
    const d = m.def; if (!d || !LIST[m.id]) return false;
    const cx = (x + .5) * t, cy = (y + .5) * t, el = (a, b, rx, ry, c) => { g.fillStyle = c; g.beginPath(); g.ellipse(cx + a * t, cy + b * t, rx * t, ry * t, 0, 0, 7); g.fill(); };
    const c = Object.keys(d.drums).find(k => d.drums[k][0] === x && d.drums[k][1] === y);
    if (c) {
      el(0, .36, .46, .16, 'rgba(0,0,0,.2)'); g.fillStyle = '#f0e3cb'; g.fillRect(cx - .4 * t, cy - .28 * t, .8 * t, .6 * t); el(0, .32, .4, .15, '#f0e3cb'); g.fillStyle = COL[c]; g.fillRect(cx - .4 * t, cy - .12 * t, .8 * t, .34 * t); el(0, .22, .4, .13, COL[c]);
      el(0, -.28, .42, .17, '#a9835c'); el(0, -.3, .37, .14, '#fff6e2'); g.fillStyle = '#fff6e2'; sign(g, c, cx, cy + .1 * t, .13 * t); return true;
    }
    if (d.springs.some(q => q[0] === x && q[1] === y)) { el(0, .1, .62, .5, '#e7d5bb'); el(0, .06, .55, .43, '#fffaf0'); el(0, .06, .42, .32, '#5fd3cf'); el(-.08, .02, .22, .15, '#b5f3ec'); el(-.18, -.42, .13, .13, 'rgba(255,255,255,.8)'); el(.1, -.52, .17, .17, 'rgba(255,255,255,.65)'); return true; }
    return false;
  }
  function paint2D(g, m, t) {
    const d = m.def; if (!d || !d.lion) return;
    // 水潭、热水沟的边：一圈白石头
    for (let y = 1; y < m.H - 1; y++) for (let x = 1; x < m.W - 1; x++) {
      if (!inland(m, x, y)) continue;
      g.fillStyle = 'rgba(110,232,208,.5)'; g.fillRect(x * t, y * t, t, t);   // 热水：青绿色的
      [[1, 0], [-1, 0], [0, 1], [0, -1]].forEach(([a, b]) => { const c = m.grid[y + b][x + a]; if ('~w'.includes(c)) return; g.fillStyle = '#fffaf0'; for (let k = 0; k < 3; k++) { const q = (k - 1) * .34; g.beginPath(); g.ellipse((x + .5 + a * .5 + (a ? 0 : q)) * t, (y + .5 + b * .5 + (b ? 0 : q)) * t, .2 * t, .15 * t, 0, 0, 7); g.fill(); } });
    }
    const X = d.lion.x * t, Y = 5.9 * t; head(g, X, Y, 7.4 * t, solved(m.id) ? .4 : 1);
    g.fillStyle = 'rgba(255,255,255,.55)'; [[-.7, 0, .7], [.3, -.6, .9], [1, .1, .6]].forEach(([a, b, r]) => { g.beginPath(); g.arc(X + a * t, (1.2 + b) * t, r * t, 0, 7); g.fill(); });
  }
  // 岛里头的水（不是外面的海）。一张图算一次，热水退了重算
  const IN = { grid: null, set: null };
  function inland(m, x, y) {
    if (IN.grid !== m.grid) {
      const S = new Set(['0,0']), q = [[0, 0]]; IN.grid = m.grid;
      while (q.length) { const [a, b] = q.pop(); [[1, 0], [-1, 0], [0, 1], [0, -1]].forEach(([i, j]) => { const k = (a + i) + ',' + (b + j); if ((m.grid[b + j] || [])[a + i] === '~' && !S.has(k)) { S.add(k); q.push([a + i, b + j]); } }); }
      IN.set = S;
    }
    return m.grid[y][x] === '~' && !IN.set.has(x + ',' + y);
  }
  function draw2D(g, q, sx, sy, t, ms) {
    const x = sx + t / 2, y = sy + t * .5;
    if (q.kind === 'mappiece') { g.save(); g.translate(x, y + t * .1); g.rotate(-.2); g.fillStyle = '#e9cf98'; g.fillRect(-t * .26, -t * .2, t * .52, t * .4); g.fillStyle = '#b9583c'; g.beginPath(); g.arc(0, 0, t * .1, 0, 7); g.fill(); g.restore(); return; }
    const by = y - t * 1.75 + Math.sin(ms / 420) * t * .05; g.fillStyle = '#ffffff'; g.strokeStyle = '#6d5a48'; g.lineWidth = Math.max(1.5, t * .04);
    g.beginPath(); g.ellipse(x, by, t * .72, t * .6, 0, 0, 7); g.fill(); g.stroke(); [[.12, .74, .1], [.05, .95, .06]].forEach(([a, b, r]) => { g.beginPath(); g.arc(x + a * t, by + b * t, r * t, 0, 7); g.fill(); g.stroke(); });
    head(g, x, by + t * .05, t * .95, 0, true);
  }

  // ---------- 测试开关 ----------
  // 只有测试版的包有：页面上有 #echo-beta（iPhone 测试包画的那行小版本号），或者本机开发、网址带 ?legend=1。给人下载的包没有那行字，开关就不存在。
  // 打开：站在你好岛码头 (14,23) 对着小船，20 秒里按 7 下 A（中间出来的对话不用管）。只改 leg2 和 S.trial，关掉 App 就忘了
  const DEV = { t: [], bound: false };
  const beta = () => !!root.__echoLegendTest || !!(doc() && doc().getElementById('echo-beta')) || (/^(localhost|127\.0\.0\.1)$/.test((root.location || {}).hostname || '') && /[?&]legend=1\b/.test(root.location.search || ''));
  function devTap(e) {
    if (!E || !beta() || !root.EchoWorld || !root.EchoWorld.teach) return;
    const w = root.EchoWorld.teach, p = w.player && w.player(), key = e.type === 'keydown';
    if (key ? !/^(z|enter| )$/i.test(e.key) || e.repeat : !(e.target && e.target.closest && e.target.closest('[data-act="wA"], #w-dlg'))) return;
    if (!w.on() || w.map() !== 't0' || !p || p.x !== 14 || p.y !== 23 || p.dir !== 'right') { DEV.t = []; return; }
    const n = Date.now(); DEV.t = DEV.t.filter(q => n - q < 20000).concat(n);
    if (DEV.t.length >= 7) { DEV.t = []; setTimeout(devMenu, 60); }
  }
  function devMenu() {
    if (!beta() || !E.openModal) return;
    const id = 'warmspring', b = k => '<button class="btn wide" data-leg="' + k + '">' + esc(tx('leg.dev.' + k)) + '</button>';
    E.openModal('<h2>' + esc(tx('leg.dev.t')) + '</h2>' + ['go', 'riddle', 'pass', 'day', 'shield', 'wipe'].map(b).join('') + '<p id="leg-dev-ok"></p>');
    doc().querySelectorAll('[data-leg]').forEach(el => el.addEventListener('click', () => { dev(el.dataset.leg, id); const o = doc().getElementById('leg-dev-ok'); if (o) o.textContent = tx('leg.dev.ok'); }));
  }
  function dev(k, id) {
    id = id || 'warmspring'; const S = E.S, mon = LIST[id].mon, tr = () => { S.trial = S.trial || { v: 1, mon: {} }; S.trial.mon = S.trial.mon || {}; return (S.trial.mon[mon] = S.trial.mon[mon] || {}); };
    if (k === 'go') { rec(id).open = 1; E.save(); if (E.closeModal) E.closeModal(); return root.EchoWorld.sail(id, { x: 1, y: 17, dir: 'right' }); }
    if (k === 'riddle') delete rec(id).solved;
    else if (k === 'pass') { const r = tr(); r.st = Math.max(r.st || 0, LIST[id].stage); r.d = E.dayStr ? E.dayStr() : ''; }
    else if (k === 'day') { if (S.trial) delete S.trial.day; }
    else if (k === 'shield') { const r = S.trial && S.trial.mon && S.trial.mon[mon]; if (r) ['sh', 'hp', 'call', 'lose', 'mercy', 'got'].forEach(q => delete r[q]); if (S.mon && S.mon.dex && S.mon.dex[mon] === 'caught') S.mon.dex[mon] = 'seen'; }   // 收过了也能再来一遍
    else if (k === 'wipe') { delete S.world.leg2; delete S.trial; }
    TH.key = ''; E.save(); return null;
  }

  // ---------- 家长那一页（game.js 的 parentHTML 放在「这一周」下面；自己学的人在「更多」里） ----------
  // 只写真的发生过的：亮了几块、自己说了几句、做得到什么（那一块整块亮过才算）、下次练哪两节。没有说过的话，没有录音，不和别人比
  const dayTxt = d => { const m = /^(\d+)-(\d+)-(\d+)/.exec(d || ''), l = root.EchoI18n && root.EchoI18n.locale ? root.EchoI18n.locale() : undefined; try { return m ? new Date(+m[1], +m[2] - 1, +m[3]).toLocaleDateString(l, { month: 'long', day: 'numeric' }) : ''; } catch (e) { return d || ''; } };
  const legName = mon => { const s = MG && MG.species ? MG.species(mon) : null; return !s ? mon : root.EchoI18n && root.EchoI18n.label ? root.EchoI18n.label({ zh: s.zh, en: s.en }) : s.en; };
  const uiLang = () => (root.EchoI18n && root.EchoI18n.lang ? root.EchoI18n.lang() : 'zh');
  const lessonTxt = f => { const ET = root.EchoTeach, m = /^(\d+)\.(\d+)$/.exec(f || ''), W0 = ET && ET.mean, W = W0 && W0.lang && ET.meanLang && W0.lang !== ET.meanLang ? null : W0;   // 刚换了界面语言、课名还是旧的那门：先不写，叫它去换
    if (W0 && !W && ET.ready) ET.ready().catch(() => { /* 忽略 */ }); const t = m && W && W.title ? W.title(f) || (W.can && W.can(f)) || '' : ''; return m && t ? tx('leg.p.at', { t, a: +m[1] + 1, b: +m[2] }) : ''; };
  function parentHTML() {
    const all = (E && E.S.trial && E.S.trial.mon) || {}, out = [], sep = /^(zh|ja)/.test(uiLang()) ? '、' : ', ';
    Object.keys(all).forEach(mon => {
      const R = all[mon], L = R.log || [], g = L[0]; if (!g && !R.n && !R.st) return; const li = [];
      if (g) {
        const can = (g.can || []).filter((c, i, a) => a.indexOf(c) === i).map(c => tx('leg.p.c.' + c)).filter(t => !/^leg\./.test(t)), fix = (g.fix || []).map(lessonTxt).filter(Boolean).slice(0, 2);
        li.push(tx('leg.p.last', { d: dayTxt(g.d), m: Math.max(1, Math.round((g.ms || 0) / 60000)) }) + ' ' + tx('leg.p.sum', { s: Math.floor(g.s || 0), o: g.own | 0 }));
        if (can.length) li.push(tx('leg.p.can', { l: can.join(sep) })); if (!R.st && fix.length) li.push(tx('leg.p.fix') + ' ' + fix.join(sep));
      } else if (!R.st) li.push(tx('leg.p.met'));
      if (R.got) li.push(tx('leg.p.got', { d: dayTxt(R.got) })); else if (R.st) li.push(tx('leg.p.st', { n: R.sh | 0 }));
      if (L.length > 1) li.push(tx('leg.p.old') + ' ' + L.slice(1, 5).map(q => tx('leg.p.old.1', { d: dayTxt(q.d), s: Math.floor(q.s || 0), o: q.own | 0 })).join(/^(zh|ja)/.test(uiLang()) ? '；' : '; '));
      out.push('<div class="set wk leg-p" data-mon="' + esc(mon) + '"><label>' + esc(tx('leg.p.h', { n: legName(mon) })) + '</label><ul class="wk-l">' + li.map(t => '<li>' + esc(t) + '</li>').join('') + '</ul><small>' + esc(tx('leg.p.note')) + '</small></div>');
    });
    return out.join('');
  }
  // 说到难过、危险的事的那几天：只有哪天、和谁，没有原话。talk.js 的「家长看看」把它们和聊天放在一起
  const grown = () => !root.EchoWho.child();   // 13 岁以上：不写「请问问孩子」那一句
  const worryList = () => (E && E.S.trial && E.S.trial.worry) || [];
  const worries = () => worryList().filter(w => !w.seen).length;
  const worryRows = () => worryList().map((w, i) => ({ i, seen: !!w.seen, day: dayTxt(w.d), text: tx('leg.p.care', { n: legName(w.mon) }), more: grown() ? '' : tx('leg.p.care.p') })).reverse();
  const worrySeen = i => { const w = worryList()[i]; if (w) { w.seen = 1; E.save(); } };

  const CSS = '.leg-steam{position:absolute;inset:0;z-index:40;pointer-events:none;opacity:0;transition:opacity .6s;background:radial-gradient(circle at 50% 60%,#fff 0 35%,rgba(255,250,242,.94) 70%,rgba(255,244,230,.9))}'
    + '#w-dlg .leg-opt{display:flex;flex-direction:column;align-items:center;gap:6px;padding:10px 14px}#w-dlg .leg-pic{width:min(260px,60vw);height:auto;border-radius:14px;display:block}@media (max-height:480px){#w-dlg .leg-pic{width:150px}}';
  function init(api, mg) {
    E = api; MG = mg; const d = doc();
    if (!d || DEV.bound) return; DEV.bound = true;
    const st = d.createElement('style'); st.textContent = CSS; d.head.appendChild(st);
    d.addEventListener('pointerdown', devTap, true); d.addEventListener('keydown', devTap, true);
  }

  const API = { leave, rests, beside, LIST, HARBOUR, init, state, opened, harbour, rumour, shade, solved, fix, hides, things, story, fx, bank, course, mean, inland, head, pic, sign, COL, mark2D, paint2D, draw2D, beta, dev, devMenu, parentHTML, worries, worryRows, worrySeen, lion: null, T, look, rec };
  if (typeof module !== 'undefined' && module.exports) module.exports = API;
  root.EchoLegend = API;
})(typeof window !== 'undefined' ? window : globalThis);
