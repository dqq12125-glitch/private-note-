// 总纲检查（不开浏览器、不联网）：spine.json 里的数目、编号、先教后用、人和地图、道具，再印一页总览
// 运行：node tools/teach/spine-check.js          检查 + 总览（有错退出码 1）
//       node tools/teach/spine-check.js 3.2      把一课印成好读的样子（3 = 整座岛，3.big = 大对话）
//       node tools/teach/spine-check.js --quiet  只印错误和一行结果（给别的脚本用）
const fs = require('fs'), path = require('path'), vm = require('vm');
const ROOT = path.join(__dirname, '..', '..');
const SPINE = JSON.parse(fs.readFileSync(path.join(__dirname, 'spine.json'), 'utf8'));
const arg = process.argv[2] || '', quiet = arg === '--quiet';

let n = 0; const errs = [], warns = [];
const ok = (c, s) => { n++; if (!c) errs.push(s); return !!c; };
const warn = (c, s) => { if (!c) warns.push(s); };

// ---- 游戏里真有的东西：地图、人、道具 ----
const w = { console }; w.window = w; w.self = w; vm.createContext(w);
const load = f => vm.runInContext(fs.readFileSync(path.join(ROOT, f), 'utf8'), w, { filename: f });
['vendor/three.min.js', 'maps.js', 'people.js', 'story.js', ...[...fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8').matchAll(/src="(isles\/[^"]+\.js)"/g)].map(m => m[1]), 'props3d.js'].forEach(load);
const EM = w.EchoMaps, PE = w.EchoPeople, WALK = EM.WALK, PROPS = new Set([...Object.keys(w.EchoProps3D.KINDS), ...w.EchoProps3D.ITEMS]);
const BAG = new Set(['coins', ...[...fs.readFileSync(path.join(ROOT, 'monsters.js'), 'utf8').matchAll(/^    (\w+): \{ zh: '[^']*', en: '[^']*', icon:/gm)].map(m => m[1])]);
// 岛主在地图里不写名字和样子（world.js 的 npcLook 里有），这里抄一份；2、3、4 岛地图里自己写了
const LEADER = ['Captain Polly/leader', 'Crabby/strong', '', '', '', 'Flo/tr2', 'Rooster Rex/farmer', 'Puffy/clown', 'Croc/hiker', 'Sharky/guard', 'Coach Seal/swimmer', 'Whaley/fisher', 'Memory Dragon/leader'];
// 刚开始玩的存档：什么都没做过
const fresh = { map: null, flag: () => false, E: { S: { mon: { badges: [] }, world: { flags: {} } }, W: {} }, S: { flags: {} } };

// 从休息站门口走到各处要几格（不用回声技能；人挡路，走到旁边就算到）
const distCache = {};
function walkFrom(m, start) {
  const block = new Set(m.npcs.map(a => a.x + ',' + a.y)), D = {}, q = [start]; D[start.join()] = 0;
  while (q.length) {
    const [x, y] = q.shift();
    for (const [dx, dy] of [[0, 1], [0, -1], [1, 0], [-1, 0]]) {
      let a = x + dx, b = y + dy; if ((m.grid[b] || [])[a] === 'L') { if (dy !== 1) continue; b++; }   // 台阶只能往下跳
      const t = (m.grid[b] || [])[a], k = a + ',' + b; if (!t || !WALK.includes(t) || block.has(k) || D[k] != null) continue;
      D[k] = D[x + ',' + y] + 1; q.push([a, b]);
    }
  }
  return D;
}
const under = d => [d.x != null ? d.x : d[0], (d.y != null ? d.y : d[1]) + 1];
const townDist = z => distCache[z] || (distCache[z] = walkFrom(EM.get('t' + z), under(Object.values(EM.get('t' + z).buildings).find(b => b.key === 'C').door)));
const beside = (D, a) => Math.min(...[[0, 1], [0, -1], [1, 0], [-1, 0]].map(([x, y]) => D[(a.x + x) + ',' + (a.y + y)]).map(v => v == null ? Infinity : v));
function steps(z, map, npc) {   // 户外：走到人旁边；屋里：走到那扇门
  const D = townDist(z); if (map === 't' + z) return beside(D, npc);
  const t = EM.get('t' + z), b = Object.values(t.buildings).find(b => b.door && ((t.def.doors || {})[b.key] || 'i' + z + b.key) === map);
  if (!b) return Infinity; const v = D[under(b.door).join()]; return v == null ? Infinity : v;
}

// ---- 概念 ----
const C = {}, ORDER = {}; let count = 0;
const KINDS = ['word', 'phrase', 'frame'], LANGS = ['en', 'es', 'ja', 'zh'];
SPINE.units.forEach(u => u.lessons.forEach((l, i) => l.concepts.forEach((c, k) => {
  count++; ok(!C[c.id], `${l.id} 概念编号重复：${c.id}`); ok(/^[a-z]+\.[a-z0-9.-]+$/.test(c.id) && !c.id.startsWith('local.'), `${l.id} 编号写法不对：${c.id}`);
  C[c.id] = c; ORDER[c.id] = { at: u.z * 5 + i, half: k < 3 ? 'A' : 'B', lesson: l.id, z: u.z };
})));
// 一类词里有谁：概念的 in + 自己的词
const SET = {}; Object.values(C).forEach(c => (c.in || []).forEach(s => (SET[s] = SET[s] || []).push(c.id)));
const OWN = SPINE.own, inSet = s => (SET[s] || []).filter(id => !C[id].local).length + (OWN[s] || []).length;
const known = (id, at) => C[id] && ORDER[id].at <= at;

// 教到第 at 课，哪些数听得懂
const NUM = {}; Object.values(C).filter(c => c.num).forEach(c => c.num.split(',').forEach(p => { const [a, b] = p.split('-').map(Number); for (let v = a; v <= (b || a); v++) NUM[v] = Math.min(NUM[v] == null ? 99 : NUM[v], ORDER[c.id].at); }));
const canNum = (v, at) => v < 100 || v % 100 === 0 ? NUM[v] <= at : NUM[v - v % 100] <= at && NUM[v % 100] <= at;
const token = (t, at, cast) => {   // 换着说的卡：概念编号，或 own: name: n: t: d: wd: isle:
  const [k, ...r] = t.split(':'), v = r.join(':');
  if (!r.length) return known(t, at) && !C[t].local;
  if (k === 'own') return !!OWN[v]; if (k === 'name') return ['you', 'npc', 'monster'].includes(v) || !!cast[v];
  if (k === 'n' || k === 'isle') return canNum(+v, at);
  if (k === 't') { const [h, m] = v.split(':').map(Number); return canNum(h, at) && known(m === 30 ? 'time.half' : 'time.oclock', at) && (m === 0 || m === 30); }
  if (k === 'd') { const [m, d] = v.split('-').map(Number); return canNum(d, at) && known(m < 5 ? 'month.1-4' : m < 9 ? 'month.5-8' : 'month.9-12', at); }
  return k === 'wd' && known(+v < 4 ? 'day.mon-wed' : +v < 6 ? 'day.thu-fri' : 'day.weekend', at);
};

// ---- 文字：不许写目标语言的句子 ----
const latin = /[^\x20-\x7e]/, quote = /["“”?]/;
(function text(v, where) {
  if (typeof v === 'string') { if (!/\.zh$/.test(where)) ok(!latin.test(v), `${where} 有英语字母以外的字：${v.slice(0, 50)}`); return; }
  if (v && typeof v === 'object') Object.entries(v).forEach(([k, x]) => /\.fit$/.test(where) ? text(x, where + '.' + k + '-') : text(x, where + '.' + k));
})(SPINE.units, 'units');
const info = (s, at, where) => {
  ok(s && s.length > 2, where + ' 没写说什么'); ok(!quote.test(s || ''), `${where} 像是写了台词（引号、问号）：${s}`);
  (String(s).match(/\d+/g) || []).forEach(v => ok(canNum(+v, at), `${where} 用了还没教的数 ${v}`));
};
const ids = (list, at, where, half) => (list || []).forEach(id => {
  if (!ok(C[id], `${where} 没有这个概念：${id}`)) return;
  ok(ORDER[id].at <= at, `${where} 用了还没教的 ${id}（${ORDER[id].lesson} 才教）`);
  if (C[id].local) ok(half && ORDER[id].at === at, `${where} 用了留给各语言自己定的 ${id}（只能在 ${ORDER[id].lesson} 那一课的对话里用）`);
});

// ---- 一座岛一座岛地查 ----
const used = {}, note = (id, what) => { if (C[id]) (used[id] = used[id] || new Set()).add(what); };
const rows = [], far = [];
ok(SPINE.units.length === 13, '要 13 座岛'); ok(count === 390, `要 390 句回声，现在 ${count}`);
SPINE.units.forEach((u, z) => {
  const U = '岛 ' + z; ok(u.z === z, U + ' 次序不对'); ok(u.lessons.length === 5, U + ' 要 5 课');
  ok(u.title.en && u.title.zh, U + ' 没有名字'); ok(/^You can /.test(u.can.en) && /你能/.test(u.can.zh), U + ' 的「你能……」写法不对');
  // 人：真有、一开始就站在那、名字样子声音对得上
  Object.entries(u.cast).forEach(([k, c]) => {
    const m = EM.get(c.map), a = m && m.npcs.find(x => x.id === c.npc), W = `${U} ${k}（${c.map}/${c.npc}）`;
    if (!ok(a, W + ' 地图上没有这个人')) return; ok(m.isle === z, W + ' 不在这座岛'); ok(c.is, W + ' 没写是谁');
    const L = a.role === 'leader' && !a.name ? LEADER[z].split('/') : a.role === 'clerk' ? ['Clerk Tom', 'clerk'] : [a.name, a.look && typeof a.look === 'object' ? PE.modelOf(a.look) : a.look];
    ok(c.name === L[0] && c.look === L[1] && c.g === (a.g || 'm'), `${W} 写的是 ${c.name}/${c.look}/${c.g}，地图上是 ${L[0]}/${L[1]}/${a.g || 'm'}`);
    ok(PE.LOOKS[c.look], W + ' 没有这种样子：' + c.look);
    ok(!a.showIf && !a.hideIf, W + ' 要等故事走到才出现 / 会走掉'); fresh.map = m;
    let hid = false; try { hid = w.EchoStory.hidden(fresh, a); } catch (e) { hid = true; } ok(!hid, W + ' 一开始看不见');
    c.steps = steps(z, c.map, a);
    if (a.role === 'leader') far.push(`${z} ${c.name}`); else ok(c.steps < 60, `${W} 从休息站门口走不到或太远（${c.steps}）`);
  });
  ok(u.maps.every(m => EM.get(m)) && Object.values(u.cast).every(c => u.maps.includes(c.map)), U + ' 的 maps 和人对不上');
  ok(EM.get(u.event.map), U + ' 事件的地图没有'); ids(u.event.uses, z * 5 + 4, U + ' 事件'); info(u.event.info, z * 5 + 4, U + ' 事件');
  ids(u.hall.uses, z * 5 + 4, U + ' 挑战馆'); ok(u.hall.info && u.hall.todo != null, U + ' 没写挑战馆');
  const who = (k, where) => ok(k === 'you' || u.cast[k], `${where} 没有这个人：${k}`);

  u.lessons.forEach((l, i) => {
    const at = z * 5 + i, L = l.id; ok(L === `${z}.${i + 1}`, `${U} 第 ${i + 1} 课编号不对：${L}`);
    ok(l.title.en && l.title.zh && /^You can /.test(l.can.en) && /你.*能/.test(l.can.zh), L + ' 的名字或「你能……」写法不对'); who(l.who, L);
    // 6 个概念
    ok(l.concepts.length === 6, `${L} 要正好 6 个概念，现在 ${l.concepts.length}`);
    const loc = l.concepts.filter(c => c.local); ok(loc.length <= 2, L + ' 留给各语言的最多 2 个'); ok(!l.concepts.slice(0, 3).some(c => c.local), L + ' 前半课的 3 句不留空（只学 4 分钟的人每门语言都学到一样的）');
    l.concepts.forEach(c => {
      ok(KINDS.includes(c.kind) && c.g, `${L} ${c.id} 没写种类或意思`); ok(c.kind !== 'frame' || (c.slots && c.slots.length), `${L} ${c.id} 是句框，没写空格`);
      ok(c.kind === 'frame' || !c.slots, `${L} ${c.id} 不是句框却有空格`);
      (c.slots || []).forEach(s => { ok(SPINE.slots[s] || SET[s], `${L} ${c.id} 的空格 ${s} 没有这一类词`); if (!SPINE.slots[s] || SPINE.slots[s].own) ok(inSet(s) >= 2, `${L} ${c.id} 的空格 ${s} 太少词`); });
      if (/^ask\./.test(c.id) && !c.local) { const p = (c.pair || []).filter(a => known(a, at)); ok(p.length || ['ask.back', 'ask.menu'].includes(c.id), `${L} 问句 ${c.id} 到这一课还没有答句`); }
    });
    // 小对话
    ok(l.talk.length >= 4 && l.talk.length <= 8, `${L} 对话要 4–8 拍`); ok(l.talk.filter(b => b.by === 'you').length >= 3, L + ' 玩家说得太少');
    const seen = new Set(), A = new Set(l.concepts.slice(0, 3).map(c => c.id));
    l.talk.forEach((b, k) => {
      const W = `${L} 第 ${k + 1} 拍`; who(b.by, W); ok(SPINE.fns.includes(b.fn), `${W} 没有这种作用：${b.fn}`); info(b.info, at, W); ids(b.uses, at, W, true);
      ok(b.uses.length || l.prop, W + ' 没写用哪些概念'); b.uses.forEach(id => { seen.add(id); note(id, L); });
    });
    if (l.prop) ok(PROPS.has(l.prop), L + ' 没有这个道具：' + l.prop);
    l.concepts.forEach(c => ok(seen.has(c.id), `${L} 的新句 ${c.id} 没有进自己的对话`));
    // 前半课（只有 4 分钟）：前 3 句加学过的，也要能来回说几句
    const half = l.talk.filter(b => b.uses.length && b.uses.every(id => A.has(id) || (C[id] && ORDER[id].at < at)));
    const lack = [...A].filter(id => !half.some(b => b.uses.includes(id)));
    ok(half.length >= 3 && half.some(b => b.by === 'you') && half.some(b => b.by !== 'you') && !lack.length, `${L} 前半课凑不成一段小对话（现在 ${half.length} 拍，没说到：${lack.join(' ') || '–'}）`);
    // 复现：只能是学过的
    ok(z + i === 0 || l.back.length >= 3, L + ' 复现太少'); l.back.forEach(id => { if (ok(C[id], `${L} 复现没有这个概念：${id}`)) { ok(ORDER[id].at < at, `${L} 复现了还没教的 ${id}`); ok(!C[id].local, `${L} 复现了留给各语言的 ${id}`); note(id, L); } });
    // 规律、换着说、没听过的新句
    ok(l.look && known(l.look.on, at) && l.look.does, L + ' 规律写得不对');
    ok(known(l.swap.on, at) && l.swap.with.length >= 3 && l.swap.with.every(t => token(t, at, u.cast)), `${L} 换着说不对：${l.swap.on} ${l.swap.with.filter(t => !token(t, at, u.cast))}`);
    // 句框：每张卡都要放得进它的空格；整句（不是句框）：整句换
    const sw = C[l.swap.on] || {}, gaps = sw.slots || [], fits = t => {
      const [k, v] = t.split(':'); if (C[t]) return (C[t].in || []).some(s => gaps.includes(s)) || gaps.includes('CLAUSE'); if (k === 'own') return gaps.includes(v);
      return gaps.some(g => ({ name: ['NAME', 'PERSON'], n: ['N'], t: ['TIME'], d: ['DATE'], wd: ['DAY'], isle: ['PLACE'] }[k] || []).includes(g));
    };
    if (sw.kind === 'frame') ok(gaps.includes(l.swap.slot) && l.swap.with.every(fits), `${L} 换着说的卡放不进 ${l.swap.on} 的空格 ${gaps}：${l.swap.with.filter(t => !fits(t)).join(' ')}`);
    l.swap.with.forEach(t => { if (C[t]) note(t, L); }); note(l.swap.on, L);
    ok(l.fresh.length === 2, L + ' 要 2 个没听过的新句'); l.fresh.forEach(f => { info(f.info, at, L + ' 新句'); ids(f.uses, at, L + ' 新句', true); ok(f.uses.length >= 2, L + ' 新句至少拼两样'); f.uses.forEach(id => note(id, L)); });
    // 去用掉
    const e = l.errand, W = L + ' 去用掉'; if (ok(u.cast[e.who], W + ' 没有这个人：' + e.who)) {
      ids(e.say, at, W); ok(e.say.length >= 2 && e.say.length <= 4 && e.say.some(id => ORDER[id] && ORDER[id].at === at), W + ' 要 2–4 句，至少一句是今天的'); e.say.forEach(id => note(id, L));
      ok(e.need && e.change.info, W + ' 没写要什么 / 看得见什么'); ok(e.change.in === 'bag' ? BAG.has(e.change.thing) : e.change.in === 'world' && PROPS.has(e.change.thing), `${W} 没有这样东西：${e.change.in}/${e.change.thing}`);
      ok(e.secs > 0 && e.secs < 120, W + ' 要在 2 分钟以内'); ok(u.cast[e.who].steps * .17 < 15, `${W} 光走路就超过 15 秒`);
    }
    LANGS.forEach(k => { const f = l.fit[k]; if (!ok(f && f.note, `${L} 没写 ${k} 怎么适应`)) return; (f.replace || []).forEach(id => ok(l.concepts.some(c => c.id === id), `${L} ${k} 想换掉的 ${id} 不是这一课的`)); });
  });

  // 大对话
  const at = z * 5 + 4, B = u.big, W0 = U + ' 大对话'; who(B.who, W0); (B.with || []).forEach(k => { who(k, W0); ok(B.beats.some(b => b.by === k), `${W0} with 里的 ${k} 一句没说`); });
  ok(B.beats.length >= 10 && B.beats.length <= 14, `${W0} 要 10–14 拍，现在 ${B.beats.length}`); ok(B.beats.filter(b => b.twist).length >= 2, W0 + ' 至少两个意外');
  ok(B.beats.filter(b => b.by === 'you').length >= B.beats.length * .4, W0 + ' 玩家说得太少'); info(B.info, at, W0);
  B.beats.forEach((b, k) => { const W = `${W0} 第 ${k + 1} 拍`; who(b.by, W); ok(b.by === 'you' || b.by === B.who || (B.with || []).includes(b.by), `${W} ${b.by} 没写在 with 里`); ok(SPINE.fns.includes(b.fn), `${W} 没有这种作用：${b.fn}`); info(b.info, at, W); ids(b.uses, at, W); ok(b.uses.length, W + ' 没写用哪些概念'); b.uses.forEach(id => note(id, z + '.big')); });
  const grps = [...new Set(B.beats.map(b => b.grp))]; ok(B.order.flat().join() === grps.join(), `${W0} 的分组和次序对不上：${B.order.flat()} / ${grps}`); ok(B.order.some(g => Array.isArray(g) && g.length >= 2), W0 + ' 没有能换次序的一组');
  ok(B.beats.every((b, k) => !k || b.grp === B.beats[k - 1].grp || !B.beats.slice(0, k).some(x => x.grp === b.grp)), W0 + ' 同一组要挨着');
  u.lessons.forEach(l => ok(B.beats.some(b => b.uses.some(id => ORDER[id] && ORDER[id].lesson === l.id)), `${W0} 没用到第 ${l.id} 课`));
  ok(u.again.length === 4, U + ' 再说一次要 4 句'); u.again.forEach((a, k) => { ids(a.cue, at, `${U} 再说一次 ${k + 1}`); ids(a.uses, at, `${U} 再说一次 ${k + 1}`); ok(a.cue.length && a.uses.length && a.info, `${U} 再说一次 ${k + 1} 不全`); a.uses.concat(a.cue).forEach(id => note(id, z + '.big')); });

  // 每座岛都带上前两座岛的东西
  const got = {}; u.lessons.forEach(l => [...l.back, ...l.talk.flatMap(b => b.uses), ...l.fresh.flatMap(f => f.uses)].forEach(id => { const o = ORDER[id]; if (o && o.z < z) (got[o.z] = got[o.z] || new Set()).add(id); }));
  [1, 2].forEach(k => { if (z - k >= 0) ok((got[z - k] || new Set()).size >= 4, `${U} 只复现了 ${(got[z - k] || new Set()).size} 句第 ${z - k} 岛的（要 4 句）`); });
  rows.push({ z, u, got, fix: u.lessons.concat({ talk: B.beats }).reduce((s, l) => s + l.talk.filter(b => b.uses.some(id => id.startsWith('fix.'))).length, 0) });
});
Object.values(C).forEach(c => { if (c.pair) c.pair.forEach(a => ok(C[a], `${c.id} 的答句没有：${a}`)); });

// 学过以后再也没出现的（不算错，写语言文件时留意）
const later = id => [...(used[id] || [])].filter(s => s !== ORDER[id].lesson), alone = Object.keys(C).filter(id => !C[id].local && !later(id).length);
warn(alone.length === 0, `学完就没再出现的 ${alone.length} 句：${alone.join(' ')}`);
// 别人做的事：句框是按「我」给的，前面换成别人时动词可能要变，语言文件要先当一句单独的话教
const PERS = new Set([...(SET.PERSON || []), ...(SET.KIN || [])]), VERB = id => C[id] && ((C[id].in || []).some(s => s === 'ACT' || s === 'DAILY') || /^(like|dislike|freq|want|can|cant|live|work|did|went|ate|saw|bought|learn|tell\.speak|have)\b/.test(id));
const third = []; SPINE.units.forEach(u => u.lessons.forEach(l => l.fresh.forEach(f => { if (f.uses.some(id => PERS.has(id) && id !== 'my.friend') && f.uses.some(VERB)) third.push(l.id); })));

// ---- 印出来 ----
const pad = (s, k) => { s = String(s); let L = 0; for (const c of s) L += c.charCodeAt(0) > 255 ? 2 : 1; return s + ' '.repeat(Math.max(0, k - L)); };
const at = Object.values(ORDER), name = (u, k) => k === 'you' ? '你' : u.cast[k] ? u.cast[k].name : k;
if (/^\d/.test(arg)) {
  const [z, i] = arg.split('.'), u = SPINE.units[+z], beats = (bs) => bs.forEach((b, k) => console.log(`  ${b.grp ? b.grp + ' ' : ''}${pad(name(u, b.by), 18)} ${pad(b.fn, 12)} ${b.twist ? '! ' : ''}${b.info}   [${b.uses.join(' ')}]`));
  if (!u) { console.log('没有这座岛'); process.exit(1); }
  (i === 'big' ? [] : u.lessons.filter((l, k) => !i || k === i - 1)).forEach(l => {
    console.log(`\n${l.id} ${l.title.zh} / ${l.title.en} —— ${l.can.zh} ${l.can.en}`);
    l.concepts.forEach((c, k) => console.log(`  ${k < 3 ? '前' : '后'} ${pad(c.id, 18)} ${pad(c.kind, 7)} ${c.g}${c.slots ? ' {' + c.slots + '}' : ''}${c.local ? '  （各语言自己定）' : ''}`));
    beats(l.talk); console.log('  复现 ' + l.back.join(' ')); console.log(`  规律 ${l.look.on}: ${l.look.does}`); console.log(`  换着说 ${l.swap.on}: ${l.swap.with.join(' / ')}`); l.fresh.forEach(f => console.log('  新句 ' + f.info));
    console.log(`  去用掉 ${name(u, l.errand.who)}: ${l.errand.need} → ${l.errand.change.info}（${l.errand.change.in}/${l.errand.change.thing}，${l.errand.secs} 秒）`); LANGS.forEach(k => console.log(`  ${k}: ${l.fit[k].note}${l.fit[k].replace ? ' [可换：' + l.fit[k].replace.join(' ') + ']' : ''}`));
  });
  if (!i || i === 'big') { console.log(`\n大对话 ${u.big.title.zh} / ${u.big.title.en} —— ${u.big.info}\n  次序 ${JSON.stringify(u.big.order)}`); beats(u.big.beats); console.log('再说一次'); u.again.forEach(a => console.log(`  ${pad(a.cue.join(' '), 18)} → ${a.info}   [${a.uses.join(' ')}]`)); }
} else if (!quiet) {
  console.log('岛  名字             这座岛学完                          找谁（走几格）· 带回来的事');
  rows.forEach(r => {
    const u = r.u, ppl = [...new Set(u.lessons.map(l => l.who).concat(u.big.who))];
    console.log(`${pad(r.z, 3)} ${pad(u.title.zh, 16)} ${pad(u.can.zh, 34)} ${ppl.map(k => `${u.cast[k].name}${isFinite(u.cast[k].steps) ? ' ' + u.cast[k].steps : ''}`).join('、')}`);
    console.log(`    ${u.lessons.map(l => `${l.id} ${l.title.zh}`).join(' · ')} · 大对话 ${u.big.title.zh}（${u.big.beats.length} 拍，${u.big.beats.filter(b => b.twist).length} 个意外）`);
    console.log(`    东西：${u.lessons.map(l => l.errand.change.thing).join(' ')}　复现前两岛 ${[1, 2].map(k => r.z - k >= 0 ? r.got[r.z - k].size : '–').join('/')}　没听清的办法用了 ${r.fix} 次`);
  });
  const all = Object.values(C), k = s => all.filter(c => c.kind === s).length;
  console.log(`\n概念 ${all.length}：词 ${k('word')}、整句 ${k('phrase')}、句框 ${k('frame')}；各语言自己定 ${all.filter(c => c.local).length}；自己的词 ${Object.values(OWN).flat().length}（${Object.entries(OWN).map(([s, v]) => s + ' ' + v.length).join('，')}）`);
  console.log('数：' + all.filter(c => c.num).map(c => `${ORDER[c.id].lesson} ${c.num.length > 12 ? c.num.split(',')[0] + '…' + c.num.split(',').pop() : c.num}`).join('，') + '；钟点 ' + ORDER['time.oclock'].lesson + '，日期 ' + ORDER['date.on'].lesson);
  console.log('能换掉的：' + LANGS.map(g => `${g} ${SPINE.units.flatMap(u => u.lessons).reduce((s, l) => s + (l.fit[g].replace || []).length, 0)}`).join('，') + '　空格的词：' + Object.keys(SET).map(s => `${s} ${inSet(s)}`).join(' '));
  console.log('复现次数（学完以后又出现在几课里）：' + [0, 1, 2, 3, 5, 8].map((a, i, L) => { const b = L[i + 1] ? L[i + 1] - 1 : 999; return `${a}${b > a ? (b > 900 ? '+' : '–' + b) : ''} 次 ${all.filter(c => !c.local && later(c.id).length >= a && later(c.id).length <= b).length} 句`; }).join('，'));
  if (far.length) console.log('岛主在机关后面，大对话在课的画面里说：' + far.join('、'));
  if (third.length) console.log('新句里有「别人做什么」，动词可能要变：' + [...new Set(third)].join(' '));
  warns.forEach(s => console.log('留意：' + s));
}
errs.slice(0, 120).forEach(s => console.log('❌ ' + s));
console.log(errs.length ? `\n总纲有 ${errs.length} 处不对（查了 ${n} 条）` : `\n总纲没问题（查了 ${n} 条）`);
process.exit(errs.length ? 1 : 0);
