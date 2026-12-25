// 老神兽不再消失（story.js 的 legGone / legendMeet，2026-12-22）：打赢了没收服，下次还在；收服了才走；以前打赢就没了的老存档，自己回来
// 运行：node tests/legend-stay.test.js（不开浏览器）
const fs = require('fs'), path = require('path'), vm = require('vm');
const ROOT = path.join(__dirname, '..');
let fails = 0; const ok = (c, m, x) => { if (!c) fails++; console.log((c ? '✓ ' : '✗ ') + m + (c || x === undefined ? '' : '  ' + JSON.stringify(x))); return c; };

function sandbox() {
  const noop = () => {}, el = () => ({ style: {}, classList: { add: noop, remove: noop, toggle: noop }, setAttribute: noop, appendChild: noop, addEventListener: noop, getContext: () => null });
  const win = { console, setTimeout, clearTimeout, addEventListener: noop, removeEventListener: noop, requestAnimationFrame: noop, matchMedia: () => ({ matches: false, addEventListener: noop }), location: { search: '', href: '', protocol: 'file:' }, navigator: { userAgent: '' }, localStorage: { getItem: () => null, setItem: noop, removeItem: noop }, document: { addEventListener: noop, getElementById: () => null, querySelector: () => null, querySelectorAll: () => [], createElement: el, body: el(), documentElement: el() } };
  win.window = win; vm.createContext(win);
  const isles = [...fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8').matchAll(/<script src="(isles\/[^"]+)"/g)].map(m => m[1]);
  for (const f of ['i18n.js', 'dex.js', 'maps.js', 'people.js', 'story.js', 'legend-strings.js', 'legend.js', ...isles, 'monsters.js']) vm.runInContext(fs.readFileSync(path.join(ROOT, f), 'utf8'), win, { filename: f });
  return win;
}
const SB = sandbox(), EM = SB.EchoMaps, ST = SB.EchoStory, MG = SB.MonsterGame;

// 每只在哪、要先过哪段剧情、站在哪；at 是设计好的那一格
const LEG = [
  { mon: 'rockgiant', map: 'c0', at: [19, 1], flags: [] },
  { mon: 'mindra', map: 'r3m', at: [6, 3], flags: ['ch3'] },
  { mon: 'flamelion', map: 'd6b', at: [18, 14], flags: ['c6rumble'] },
  { mon: 'voltlion', map: 'h8b', at: [14, 2], flags: ['ch8'] },
  { mon: 'icegiant', map: 'c10', at: [29, 3], flags: [] },
  { mon: 'echodrake', map: 'd12b', at: [10, 6], flags: ['ch12'] },
  { mon: 'irongiant', map: 'v2', at: [3, 3], flags: [] },
];

// 剧情工具的替身：够 enter、legendMeet 用
function tool(L, save, battle) {
  const src = EM.get(L.map), M = Object.assign({}, src, { npcs: src.npcs.map(n => Object.assign({}, n)), _cleared: new Set() }), said = [];
  const S = { mon: { dex: Object.assign({}, save.dex), box: [{ uid: 'a', sp: 'emberpup', lv: 50 }], team: ['a'], badges: {} }, world: { flags: {}, visited: {} }, settings: {}, player: { name: 'Coco' } };
  L.flags.concat(save.flags || []).forEach(k => { S.world.flags['s:' + k] = 1; });
  const base = {
    E: { S, save() {}, SFX: {}, course: 'en', RT: {} }, MG: Object.assign({}, MG, { leadSpecies: () => MG.species('emberpup'), newMon: (sp, lv) => ({ sp, lv }), healAll() {} }), map: M, pl: { x: 1, y: 1, dir: 'up' }, said,
    flag: k => !!S.world.flags['s:' + k], set: k => { S.world.flags['s:' + k] = 1; },
    npc: f => M.npcs.find(f), spawn: q => { const n = Object.assign({ id: 'tmp', temp: true }, q); M.npcs.push(n); return n; }, remove: n => { M.npcs = M.npcs.filter(q => q !== n); },
    talk: async p => { said.push(...p); }, battle: async () => battle, wait: async () => {}, rivalInfo: () => ({ name: 'Leo', look: 'x', g: 'm' }), badges: () => ({}),
  };
  // 别的岛的 enter 还会用到的（滤镜、镜头……）一律什么都不做
  const C = new Proxy(base, { get: (o, k) => (k in o ? o[k] : (typeof k === 'string' ? () => undefined : undefined)) });
  return { C, M, S, said };
}
const seen = (C, M, mon) => M.npcs.filter(n => n.mon === mon && n.role === 'legend' && !(n.hideIf && C.flag(n.hideIf)) && !(n.showIf && !C.flag(n.showIf)) && !ST.hidden(C, n));
async function walkIn(L, save, battle) { const t = tool(L, save, battle); let f = null; try { f = ST.enter(t.C, 'start'); if (f && f.constructor.name === 'Function') await f(); } catch (e) { t.err = e.message; } t.n = seen(t.C, t.M, L.mon); return t; }

(async () => {
  ok(LEG.every(L => L.map && EM.get(L.map)), '七只老神兽的图都在', LEG.map(L => [L.mon, L.map]));
  for (const L of LEG) {
    const a = await walkIn(L, {});
    if (!ok(a.n.length === 1 && a.n[0].x === L.at[0] && a.n[0].y === L.at[1], L.mon + '（' + L.map + '）：第一次来，站在 ' + L.at, { n: a.n.map(n => [n.x, n.y]), err: a.err })) continue;
    // 打赢了没收服：它打盹，还在；这一趟再按只说一句，不再打；下一次进来（新的一趟）又能打
    const w = await walkIn(L, {}, 'win'); await ST.lib.legendMeet(w.C, w.n[0]);
    ok(seen(w.C, w.M, L.mon).length === 1 && w.C.flag('leg:' + L.mon), L.mon + '：打赢没收服 → 还站在那儿，打赢的旗标照旧记着');
    ok(!w.said.some(p => /再也见不到/.test(p.zh || '')) && w.said.some(p => /它还在这里/.test(p.zh || '')), L.mon + '：告诉你下次来它还在');
    { const n0 = w.said.length; let fought = 0; await ST.lib.legendMeet(new Proxy(w.C, { get: (o, k) => (k === 'battle' ? async () => { fought++; return 'win'; } : o[k]) }), w.n[0]); ok(!fought && w.said.length === n0 + 1 && /Zz|睡|盹|💤/.test((w.said[n0].emo || '') + (w.said[n0].ui || '')), L.mon + '：这一趟再去找它，它在打盹，不再打一场', w.said.slice(n0)); }
    const w2 = await walkIn(L, { flags: ['leg:' + L.mon] });
    ok(w2.n.length === 1 && !w2.n[0].rest, L.mon + '：老存档里只有 leg:（以前打赢就再也见不到的）→ 自己回来了，能再打', w2.err);
    // 收服了
    const c = await walkIn(L, {}, 'caught'); await ST.lib.legendMeet(c.C, c.n[0]);
    ok(seen(c.C, c.M, L.mon).length === 0 && c.C.flag('leg:' + L.mon), L.mon + '：收服了 → 当场走了');
    const c2 = await walkIn(L, { flags: ['leg:' + L.mon], dex: { [L.mon]: 'caught' } });
    ok(c2.n.length === 0, L.mon + '：收服以后再来，不在了');
    const c3 = await walkIn(L, { dex: { [L.mon]: 'caught' } });
    ok(c3.n.length === 0, L.mon + '：别的办法收服的（旗标没有）也不会冒出第二只');
    // 站着不堵路：把它当墙，从每个入口走，走得到的和没有它的时候一样多（只少它自己那一格）
    const m = EM.get(L.map), WK = EM.WALK + '~DnbO';
    const flood = (sx, sy, wall) => { const S = new Set([sx + ',' + sy]), q = [[sx, sy]]; while (q.length) { const [x, y] = q.pop(); [[1, 0], [-1, 0], [0, 1], [0, -1]].forEach(([i, j]) => { const a = x + i, b = y + j, k = a + ',' + b, ch = (m.grid[b] || [])[a]; if (!ch || S.has(k) || !(WK.includes(ch)) || (wall && a === L.at[0] && b === L.at[1])) return; S.add(k); q.push([a, b]); }); } return S; };
    const starts = m.warps.map(q => [[0, 0], [0, 1], [0, -1], [1, 0], [-1, 0]].map(([i, j]) => [q.x + i, q.y + j]).find(([x, y]) => WK.includes((m.grid[y] || [])[x] || '#'))).filter(Boolean);
    const cut = starts.filter(([x, y]) => { if (x === L.at[0] && y === L.at[1]) return true; const A = flood(x, y, false), B = flood(x, y, true); return A.has(L.at.join()) && B.size < A.size - 1; });
    ok(starts.length && !cut.length, L.mon + '：站在那儿不堵门、不堵宝箱', cut);
  }
  console.log(fails ? '\n✗ ' + fails + ' 项没过' : '\n✓ 全部通过'); process.exit(fails ? 1 : 0);
})();
