// 一份记忆（teach/know.js；规矩 tools/teach/TEACH.md §8）：node tests/teach-know.test.js   纯 Node、不开浏览器，一秒
'use strict';
const path = require('path'), ROOT = path.join(__dirname, '..');
const Know = require(path.join(ROOT, 'teach/know.js')), Course = require(path.join(ROOT, 'teach/course.js')), { make } = require('./fixtures/teach-plan/make.js');
let fails = 0, n = 0;
const check = (ok, msg, more) => { n++; if (!ok) fails++; console.log((ok ? '✓ ' : '✗ ') + msg + (!ok && more !== undefined ? '\n    ' + JSON.stringify(more).slice(0, 400) : '')); return ok; };
const eq = (a, b, msg) => check(JSON.stringify(a) === JSON.stringify(b), msg, [a, b]);
const rngOf = s => () => { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return s / 4294967296; };
const at = (d, h, m) => new Date(2026, 2, 2 + d, h === undefined ? 18 : h, m || 0).getTime();
const born = () => { const box = { S: { teach: {} }, t: at(0) }; return { box, K: Know.create(() => box.S.teach, { now: () => box.t }) }; };
const SAY = { skill: 'say', rung: 3, ok: true, help: 2 }, HEAR = { skill: 'hear', rung: 2, ok: true }, NO = { skill: 'say', rung: 3, ok: false, help: 2, heard: false };
const S = 0, D = 1, N = 2, L = 3, E = 4, ED = 5, V = 6, VD = 7, Y = 8, X = 9;

console.log('— 一天从早上 4 点算起');
check(Know.dayOf(at(1, 3, 59)) === Know.dayOf(at(0, 23, 50)) && Know.dayOf(at(1, 4, 0)) === Know.dayOf(at(0, 23, 50)) + 1, '3:59 还是昨天，4:00 是新的一天');
for (let m = 0, ok = true; m < 12; m++) { const a = new Date(2026, m, 1, 12).getTime(), b = new Date(2026, m, 28, 12).getTime(); if (Know.dayOf(b) - Know.dayOf(a) !== 27) ok = false; if (m === 11) check(ok, '换夏令时的月份也没有多一天、少一天'); }
{ const K = Know.create(() => ({}), { day: () => 20000 }); check(K.day() === 20000 && Know.dayOf(K.now()) === 20000, '只给第几天也行（当天中午）'); }

console.log('— 说、听、读');
{
  const { box, K } = born(), r = () => K.rec('a');
  eq([K.state('a'), K.help('a'), K.rec('a')], ['new', 0, null], '没见过');
  K.mark('a', { skill: 'say', rung: 1, ok: true, help: 0, where: 'lesson' }); eq([K.state('a'), r()[V], r()[E], K.help('a')], ['met', 1, 0, 1], '跟着说：只算见过，下回给首字母');
  K.mark('a', { skill: 'say', rung: 2, ok: true, help: 1 }); K.mark('a', SAY); eq([r()[V], r()[VD], r()[S], K.state('a')], [3, 1, 1, 'met'], '当天说对了还不算「能说的」；同一天里再答，排期不动');
  box.t = at(1); const u = K.mark('a', SAY); eq([u.was, u.now, u.up], ['met', 'say', true], '第二天又说对：能说的'); check(r()[S] === 2.6, '没提示说对：1 天 → 2.6 天', r());
  box.t = at(4); K.mark('a', HEAR); eq([r()[E], r()[ED], r()[S]], [2, 1, 5.6], '听懂：隔 3 天，2.6 → 5.6 天（说对会是 7.4）'); box.t = at(10); K.mark('a', { skill: 'say', rung: 3, ok: true, help: 1 }); check(r()[S] === 8, '带提示说对：隔 6 天，5.6 → 8 天', r()[S]);
  box.t = at(200); K.mark('a', SAY); check(r()[S] < 30, '隔了很久才答对一次，最多按 1.5 倍算，不会一下跳到几百天', r()[S]);
}
{
  const { box, K } = born(); ['h', 'r', 't'].forEach(id => K.mark(id, { skill: 'say', rung: 1, ok: true, help: 0 }));
  K.mark('h', HEAR); box.t = at(1); K.mark('h', HEAR); eq([K.state('h'), K.stats().hear, K.stats().say], ['hear', 1, 0], '两天都听懂：听得懂');
  K.mark('r', { skill: 'read', rung: 2, ok: true }); box.t = at(3); K.mark('r', { skill: 'read', rung: 2, ok: true }); eq([K.state('r'), K.rec('r')[Y]], ['met', 2], '看着字、点的答的：不算能说，也不算听懂');
  K.mark('t', { skill: 'say', rung: 4, ok: true, help: 2 }); eq(K.rec('t')[V], 4, '有人问时答出来：最高一格'); K.mark('r', { skill: 'say', rung: 4, ok: true, help: 1 }); eq(K.rec('r')[V], 2, '看了首字母才答出来：只到第 2 格');
  K.mark('r', { skill: 'say', rung: 4, ok: true, help: 2, where: 'battle' }); K.mark('r', { skill: 'hear', rung: 3, ok: true, where: 'world' }); eq([K.rec('r')[V], K.rec('r')[E]], [3, 2], '对战和大地图：说最高 3、听最高 2');
  eq(K.rec('r')[X], 1 | 4 | 8, '在哪儿碰到过记着');
}

console.log('— 两个不同的日子');
{
  const { box, K } = born(); box.t = at(0, 23, 50); K.mark('a', SAY); K.mark('a', HEAR); box.t = at(1, 0, 10); K.mark('a', SAY); K.mark('a', HEAR); eq([K.rec('a')[VD], K.rec('a')[ED], K.state('a')], [1, 1, 'met'], '23:50 上课、00:10 又说对：不算两天');
  box.t = at(1, 4, 30); K.mark('a', SAY); eq(K.rec('a')[VD], 1, '早上 4:30（差不到 8 小时）：还不算'); check(K.rec('a')[S] === 1, '排期也不因为过了 4 点就长', K.rec('a'));
  box.t = at(1, 8, 0); K.mark('a', SAY); eq([K.rec('a')[VD], K.state('a')], [2, 'say'], '睡一觉起来早上 8 点：算第二天');
  const q = born(); q.box.t = at(0, 8); q.K.mark('b', SAY); q.box.t = at(0, 20); q.K.mark('b', SAY); eq(q.K.rec('b')[VD], 1, '同一天早上、晚上：隔了 12 小时也是一天');
}

console.log('— 忘了、口音、总数不掉');
{
  const { box, K } = born(); K.mark('a', SAY); [1, 4, 12].forEach(d => { box.t = at(d); K.mark('a', SAY); }); const s = K.rec('a')[S], v = K.rec('a').slice(E, VD + 1);
  box.t = at(12 + Math.floor(s * 1.4) - 1); check(!K.due().includes('a'), '说得出的：过了 s 天还不急着问，到 1.4 × s 才算到期'); box.t = at(12 + Math.ceil(s * 1.4)); check(K.due().includes('a'), '到 1.4 × s 了：到期');
  K.mark('a', Object.assign({}, NO, { heard: true })); eq([K.rec('a')[S], K.rec('a')[L]], [s, 0], '说错可是听得懂（口音、吵）：排期不动，不算忘'); check(K.due().includes('a'), '还是到期的，这一次里再问');
  K.mark('a', NO); check(K.rec('a')[S] === Math.round(s * 35) / 100 && K.rec('a')[L] === 1, '真的忘了：天数剩三成半', K.rec('a')); eq([K.state('a'), K.rec('a').slice(E, VD + 1)], ['say', v], '「能说的」还在，最高到过哪儿不变');
  K.mark('a', NO); K.mark('a', NO); check(K.rec('a')[L] === 1 && K.rec('a')[S] >= 1, '当天连着错，只算忘一次，最少 1 天'); check(K.help('a') === 1, '刚忘过的多给一格提示');
  const b = born(); b.K.mark('x', NO); eq(b.K.rec('x')[L], 0, '当天刚学的没答对，不叫忘');
  const e = born(); e.K.mark('y', HEAR); e.box.t = at(1); e.K.mark('y', HEAR); const w = JSON.stringify(e.K.rec('y').slice(0, 1)); e.box.t = at(5); e.K.mark('y', { skill: 'say', rung: 3, ok: false }); eq(JSON.stringify(e.K.rec('y').slice(0, 1)), w, '没说清是不是听懂：以前听懂过的就当是口音');
}
{
  const { box, K } = born(), rng = rngOf(9), ids = Array.from({ length: 40 }, (_, i) => 'i' + i); let top = 0, bad = 0, low = [];
  for (let d = 0; d < 300; d++) { box.t = at(d, 5 + Math.floor(rng() * 20)); for (let k = 0; k < 12; k++) { const id = ids[Math.floor(rng() * ids.length)], z = rng(); K.mark(id, { skill: z < .6 ? 'say' : z < .9 ? 'hear' : 'read', rung: 1 + Math.floor(rng() * 4), ok: rng() < .6, help: Math.floor(rng() * 3), where: ['lesson', 'back', 'battle', 'world', 'talk'][Math.floor(rng() * 5)], mini: rng() < .1 }); } const st = K.stats(); if (st.say < top || st.hear < 0) bad++; top = st.say; if (st.rusty > st.say) bad++; }
  ids.forEach(id => { const r = K.rec(id); if (r && (r[S] < 1 || r[S] > 365 || r[V] > 4 || r[E] > 3 || r.length !== 12 || r.some(x => !Number.isFinite(x)))) low.push(id); });
  check(!bad && !low.length && top > 20, `乱答 300 天：「能说的」一天都没少过（最后 ${top} 个），数都在范围里`, [bad, low]);
}
{
  const { box, K } = born(); K.mark('a', SAY); box.t = at(1); K.mark('a', SAY); box.t = at(8); eq([K.rusty('a'), K.due().length], [false, 1], '过期一点：到期，不叫生疏'); box.t = at(10); check(K.rusty('a') && K.stats().say === 1 && K.stats().rusty === 1, '过期超过两倍：生疏，还在「能说的」里面');
}

console.log('— 一整句、顺带、跳过');
{
  const { box, K } = born(); ['a', 'b', 'c'].forEach(id => K.mark(id, SAY)); box.t = at(1); K.line(['a', 'b'], Object.assign({}, SAY, { rung: 4 })); eq(['a', 'b', 'c'].map(id => [K.state(id), K.rec(id)[V]]), [['say', 3], ['say', 3], ['met', 3]], '说对一句：用到的每个都记，最高到 3');
  box.t = at(4); K.line(['a', 'b', 'c'], Object.assign({ miss: ['b'] }, NO)); eq(['a', 'b', 'c'].map(id => K.rec(id)[L]), [0, 1, 0], '没说对：只记真的没说出来的那个'); K.line(['a', 'b', 'c'], NO); eq(K.rec('a')[L] + K.rec('b')[L] + K.rec('c')[L] <= 2, true, '说不清是哪个：只记最生的一个');
  const p = born(); p.K.mark('z', SAY); p.box.t = at(3); p.K.mark('z', { skill: 'hear', rung: 1, ok: true, mini: true }); eq([p.K.rec('z')[S], p.K.due().length], [1, 1], '顺带听到的：不动排期，还是到期的');
  p.K.owe(['z', '没见过']); eq(p.K.owed(), ['z'], '先跳过：记进等你开口'); p.K.mark('z', { skill: 'say', rung: 1, ok: true, help: 0 }); eq(p.K.owed().length, 1, '跟着念一遍还不算'); p.K.mark('z', SAY); eq(p.K.owed().length, 0, '自己说出来了就划掉');
  const W = Know.create(() => p.box.S.teach, { now: () => p.box.t, uses: id => (id === 'L1' ? ['z', 'y'] : []) }); eq(W.line('L1', SAY).map(x => x.id), ['z', 'y'], '也能给句子编号');
}

console.log('— 到期、挑题');
{
  const { box, K } = born(); for (let i = 0; i < 30; i++) { box.t = at(i % 10); K.mark('i' + i, SAY); } box.t = at(14); const due = K.due(), o = due.map(K.over); check(due.length === 30 && o.every((x, i) => !i || x <= o[i - 1]), '过期越久越在前，一个都不丢'); eq(K.due(['i3', 'nobody']), ['i3'], '只问这几个里面的');
  K.spread(due, 8); eq([K.due().length, K.due(null, true).length], [0, 30], '捡回来以后剩下的：先不问，还记着'); const days = [15, 16, 17, 18].map(d => { box.t = at(d); return K.due().length; }); eq(days, [8, 16, 24, 30], '一天 8 个，四天全回来');
  box.t = at(14); const rng = rngOf(3), avoid = ['i0', 'i1', 'i2'], got = K.pick({ n: 6, rng, avoid }); check(got.length === 6 && new Set(got).size === 6 && !got.some(x => avoid.includes(x)), '挑 6 个：不重样，避开刚考过的'); eq(K.pick({ n: 5, pool: ['i1'], avoid: ['i1'], rng }), ['i1'], '池子里只剩刚考过的：也给，不会没题'); eq(K.pick({ n: 3, pool: [] }), [], '池子是空的：没有');
  const q = born(); for (let i = 0; i < 100; i++) q.K.mark('i' + i, SAY); q.box.t = at(1); for (let i = 40; i < 100; i++) { q.K.mark('i' + i, SAY); } for (let d = 4; d < 60; d += 8) { q.box.t = at(d); for (let i = 40; i < 100; i++) q.K.mark('i' + i, SAY); } q.box.t = at(62); const R = ['i90', 'i91', 'i92', 'i93', 'i94', 'i95']; let a = 0, b = 0; for (let k = 0; k < 2000; k++) { const x = q.K.pick({ rng, recent: R })[0]; if (+x.slice(1) < 40) a++; else if (R.includes(x)) b++; }
  check(a > 1060 && a < 1340 && b > 480 && b < 720, `六成弱的和到期的、三成最近的、一成熟的（${a} / ${b} / ${2000 - a - b}）`);
  q.K.mark('back', SAY); q.box.t = at(40); check(q.K.due(['back']).length === 1, '手机的日子往回改了：以前答的算到期，不会永远轮不到');
}

console.log('— 找起点、离开、成串的、老存档');
{
  const { box, K } = born(), ids = Array.from({ length: 60 }, (_, i) => 'c' + i); K.mark('c0', SAY); eq([K.claim(ids, 14), K.stats().met, K.stats().back, K.stats().say], [59, 60, 1, 0], '跳过的：算见过，不算带回来的、不算能说'); check(K.due().length === 0, '当天不问'); const ds = [1, 7, 14].map(d => { box.t = at(d); return K.due().length; }); check(ds[0] > 0 && ds[0] <= 6 && ds[1] < 40 && ds[2] === 60, '14 天里慢慢混进来', ds);
}
{
  { // 来过几天：手机的日子往回改再改回来，不多算（神兽「来 60 天」）
    const { box, K } = born(); K.mark('a', SAY); box.t = at(1); K.mark('a', SAY); eq(K.data().days, 2, '来了两天');
    box.t = at(-5); K.mark('a', SAY); box.t = at(1); K.mark('a', SAY); box.t = at(-5); K.mark('a', SAY); box.t = at(1); K.mark('a', SAY);
    eq(K.data().days, 2, '日子往回改、再改回来两次：还是两天');
    box.t = at(2); K.mark('a', SAY); eq(K.data().days, 3, '真到了第二天：三天');
    box.t = at(400); K.mark('a', SAY); box.t = at(3); K.mark('a', SAY); box.t = at(4); K.mark('a', SAY); eq(K.data().days, 6, '日子曾经错到一年以后又改回来：从今天接着往后数，不卡住');
  }
  const { box, K } = born(); K.mark('a', SAY); eq(K.daysAway(), 0, '今天来过'); box.t = at(6); eq(K.daysAway(), 6, '6 天没来'); box.t = at(21); K.mark('a', SAY); check(K.data().away && K.data().away.n === 21 && K.data().days === 2, '离开 21 天回来：记着，来过两天');
  const set = ['n.1', 'n.2', 'n.3', 'n.4', 'n.5'], rng = rngOf(1), one = set.map(() => K.draw('num', set, rng)), two = set.map(() => K.draw('num', set, rng)); check(new Set(one).size === 5 && new Set(two.slice(0, 4)).size === 4 && two[0] !== one[4], '成串的：五个都抽到过才有第二圈，接着的不是同一个', [one, two]); eq(K.draw('x', []), null, '不成串的：没有');
  K.heardLine('en.0.1.a'); eq([K.lineDay('en.0.1.a') === K.day(), K.lineDay('en.0.1.b')], [true, -1], '哪句听过、哪天');
}
{
  const { box, K } = born(), C = Course.wrap(make('en', 1).data), day = d => { const x = new Date(at(d)); return x.getFullYear() + '-' + (x.getMonth() + 1) + '-' + x.getDate(); };
  const WX = [{ words: [['hello', '你好'], ['sorry', '对不起']], sents: [["What's your name?", '你叫什么？'], ['I like it.', '我喜欢。']], dlgs: [['Where are you from?', '你从哪儿来？']] }];
  const Sv = { coins: 5, rev: { items: { a: { k: 'sent', w: 0, i: 0, b: 4, due: day(3) }, b: { k: 'dlg', w: 0, i: 0, b: 2, due: day(-5) }, c: { k: 'word', w: 0, i: 1, b: 7, due: '' }, d: { k: 'sent', w: 0, i: 1, b: 3, due: day(1) }, e: { k: 'free', en: 'Nice to meet you!', b: 1, due: day(1) }, f: { k: 'sent', w: 9, i: 9 } } } }, keep = JSON.stringify(Sv);
  eq([K.importOld(Sv, C, WX), K.stats().say, K.stats().hear, K.stats().met], [4, 0, 0, 4], '老复习本：原文一样的搬过来，算见过，不算能说'); check(JSON.stringify(Sv) === keep, '老的那本一个字没动'); eq([K.rec('en.whats_name')[S], K.rec('en.where_from')[S], K.rec('en.sorry')[S]], [7, 2, 30], '格子换成天数'); eq(K.due(), ['en.where_from'], '过期的还是过期的，没到的还没到');
  box.t = at(3); check(K.due().includes('en.whats_name') && K.importOld(Sv, C, WX) === 0, '三天后轮到那一句；再搬一次不会搬两份'); eq(K.importOld({}, C, WX), 0, '没有复习本：0 个');
}

console.log('— 存档整个换掉、坏了');
{
  const { box, K } = born(); K.mark('a', SAY); const save = JSON.stringify(box.S); box.t = at(1); K.mark('a', SAY); K.mark('b', SAY); eq(K.stats().met, 2, '两个'); box.S = JSON.parse(save); eq([K.stats().met, K.state('a'), K.rec('b')], [1, 'met', null], '读档换成旧的那份：马上就是旧的，不留引用'); K.mark('a', SAY); check(box.S.teach.k.a[VD] === 2, '接着答，写进新的那份');
  box.S = { teach: undefined }; eq([K.state('a'), K.due().length, K.stats().met], ['new', 0, 0], '存档里没有 teach：不出错'); K.mark('a', SAY); box.S = { teach: { k: { a: [5, K.day() - 9, 3, 0, 2, 2, 3, 2, 0, 1] }, owe: null, ln: 3 } }; eq([K.state('a'), K.due().length, K.owed().length], ['say', 1, 0], '缺字段、短的记录（10 格）也读得动'); K.mark('a', SAY); eq([K.rec('a').length, K.rec('a')[VD]], [12, 3], '再答一次补齐');
  const F = K.fork(), b4 = JSON.stringify(box.S); F.mark('zz', SAY); F.mark('a', NO); check(JSON.stringify(box.S) === b4 && F.state('zz') === 'met' && F.day() === K.day(), '抄本上怎么动，存档都不变');
}
{ // 老存档里记到句子头上的：算给它用到的回声，不留一条问不完的
  const { box } = born(), day = 1e4, US = { a: ['a'], b: ['b'], 'l.1': ['a'], 'l.2': ['z'], 'l.3': ['b', 'a'] }, mk = () => Know.create(() => box.S.teach, { day: () => day, uses: id => US[id] || [] });
  box.S = { teach: { k: { a: [9, day, 3, 0, 1, 0, 2, 0, 0, 1], b: [2, day, 1, 0, 0, 0, 3, 2, 0, 1], 'l.1': [1, day - 9, 2, 0, 2, 1, 3, 1, 0, 4], 'l.2': [1, day - 9, 1, 0, 0, 0, 3, 1, 0, 4], 'ja.x': [1, day - 9, 1, 0, 0, 0, 1, 0, 0, 1] }, rest: { 'l.1': day + 2, b: day + 1 }, owe: ['l.3', 'b', 'l.2'] } };
  const K = mk(); eq([K.known(), K.due(), K.stats().met], [['a', 'b', 'ja.x'], ['ja.x'], 3], '记到句子头上的不见了，也不再到期；别的课的不动');
  eq([K.rec('a').slice(0, 8), K.rec('b').slice(0, 8)], [[9, day, 3, 0, 2, 1, 3, 1], [2, day, 1, 0, 0, 0, 3, 2]], '说到、听到过第几格算给那个回声，排期不动；没学过的（z）不添');
  eq([K.owed(), Object.keys(box.S.teach.rest)], [['b', 'a'], ['b']], '欠着的换成回声、不重复；「以后再问」的也清掉');
  const b4 = JSON.stringify(box.S); mk().data(); check(JSON.stringify(box.S) === b4, '再读一次不变');
}
console.log(fails ? `\n✗ ${fails} / ${n} 没过` : `\n✓ ${n} 项全过`); process.exit(fails ? 1 : 0);
