// 试炼引擎和英语题库的测试（teach/trial.js、teach/trial/*.js、tools/teach/trial-check.js）。不开浏览器，喂字不喂声音。
// 运行：node tests/legend-trial.test.js            全部（约 1 分钟）
//       node tests/legend-trial.test.js --quick    模拟只跑 400 场、回答集只量最后一批（改题库时边改边看）
const fs = require('fs'), path = require('path'), ROOT = path.join(__dirname, '..'), QUICK = process.argv.includes('--quick');
require(ROOT + '/lang.js'); const T = require('../teach/trial.js'); require('../teach/trial/en.js'); require('../teach/trial/mean.js');
const B = global.ECHO_TRIAL.en, M = B.mon.springlion, MEAN = global.ECHO_TRIAL_MEAN, CHECK = require('../tools/teach/trial-check.js'), ANS = require('./legend-answers.en.js');
const BAN = new RegExp(['图' + '鉴', '潜' + '水', '考试', '没过', '失败', '分数', '第.段', '老师', '证书'].join('|'));
let fails = 0; const ok = (c, m, x) => { if (!c) fails++; console.log((c ? '✓ ' : '✗ ') + m + (c || x === undefined ? '' : '  ' + JSON.stringify(x).slice(0, 700))); return !!c; };
const seed = s => () => { s = (s + 0x6D2B79F5) | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const BLAH = 'hmm hmm hmm', sum = a => a.reduce((x, y) => x + y, 0);
const start = o => T.start(Object.assign({ bank: B, who: 'adult', rng: seed(5) }, o));
// 照题库的例子答对这一问（看一看：说还没说过的那一样）
const right = (n, rng) => { if (n.kind === 'pic' && n.q.facts) return n.q.facts.filter(f => !n.got.includes(f.id))[0].read[0]; const l = n.q.read; return l[(rng ? rng() : 0) * l.length | 0]; };
// 走一场：say(n, i) 给这一问的回答；返回结果和每一步
async function run(t, say, max) { const log = []; let n, i = 0; while ((n = t.now()).kind !== 'end' && i++ < (max || 80)) { if (n.kind === 'rest' || n.kind === 'card') { log.push({ part: n.part }); t.next(); continue; } const a = say(n, i, log), r = await t.hear([].concat(a)); log.push({ part: n.part, i: n.i, id: n.q.id, mode: n.mode, a, v: r.v, lit: r.lit, why: r.why, stones: sum(r.stones), line: n.line && n.line.t }); } return { r: t.end(), log }; }

(async () => {
  // ---------- 题库 ----------
  {
    const q = M.q.filter(x => x.part === 'q'), a = M.q.filter(x => x.part === 'ask'), lines = new Set(), ids = new Set();
    (function walk(x) { if (!x || typeof x !== 'object') return; if (typeof x.t === 'string' && x.m && x.t !== '...') { lines.add(x.t); ids.add(x.m); } Object.values(x).forEach(walk); })(M);
    ok(q.length >= 12 && a.length >= 6 && M.look.length >= 8 && M.favour.length >= 6 && M.favour.every(f => f.twist.length >= 2) && M.wrong.length >= 8 && M.shield.length >= 8 && M.call.length === 3 && M.cards.length === 6, '题库够数：你答 12、你问 6、看一看 8、帮忙 6 × 2 种变化、说错 8、盾 8、呼唤 3、角色卡 6', { q: q.length, a: a.length });
    ok(lines.size >= 105, '狮子的话不少于 105 句（' + lines.size + ' 句）');
    const miss = [...ids].filter(m => !MEAN[m] || !MEAN[m].zh || !MEAN[m].en); ok(!miss.length, '每一句都有中文和英文的意思（' + ids.size + ' 个编号）', miss);
    const bad = Object.entries(MEAN).filter(([, v]) => /\{|\}/.test(v.zh + v.en) || BAN.test(v.zh)); ok(!bad.length, '意思里没有空格子、没有不能写的字', bad.slice(0, 3));
    ok([...lines].every(t => !/exam|fail|test\b|score/i.test(t)), '狮子的话里没有 exam、fail');
    const pics = M.look.map(l => l.pic).filter(p => !fs.existsSync(ROOT + '/assets/people2d/' + p.who + '.webp') || !fs.existsSync(ROOT + '/assets/teach/plates/' + p.bg + '.webp')); ok(!pics.length && M.cards.every(c => fs.existsSync(ROOT + '/assets/people2d/' + c.who + '.webp')), '看一看和角色卡的图都在', pics);
    ok(T.mean('hello', 'zh') && T.mean('hello', 'ja') === MEAN.hello.ja && T.mean('hello', 'fr') === MEAN.hello.en && T.mean('nothing') === '', '意思按界面语言给，没有的语言给英语；没有的编号给空字');
  }
  // ---------- 判得准不准 ----------
  {
    const all = ANS.all();
    ok(all.length >= 300, '自己编的回答 ' + all.length + ' 句（要 300）'); const kinds = new Set(all.map(r => r.kind)); ok(['free', 'short', 'ear', 'wrong', 'off', 'recite'].every(x => kinds.has(x)), '六种都有：自己的话、短的、听岔的、答错的、没答到的、背的', [...kinds]);
    const m = await CHECK.measure('en', QUICK ? 'G' : 'all'); ok(m.right >= .9, '说对的认得出 ' + (m.right * 100).toFixed(1) + '%（要 90%）'); ok(m.wrong <= .02, '答错的亮了石头 ' + (m.wrong * 100).toFixed(1) + '%（最多 2%）');
    if (!QUICK) { const js = JSON.parse(fs.readFileSync(__dirname + '/legend-answers.en.json', 'utf8')); ok(B.ok && B.ok[1] === true && B.sum === CHECK.sum('en'), '题库上的「够准」记号和现在的代码、题库、回答集对得上（对不上：node tools/teach/trial-check.js en --write）', { sum: B.sum, now: CHECK.sum('en') }); ok(js.first && js.first.G, '第一次量的成绩留着没有改掉'); }
  }
  // ---------- 石头怎么算 ----------
  {
    const t = start({ rng: seed(8) }), a = await run(t, n => right(n)); ok(a.r.pass && a.r.stones === 10 && a.r.own >= 5 && !a.r.why.length, '全答对：十块全亮，说通了', a.r);
    ok(a.log.filter(x => /^rest/.test(x.part)).length === 3 && a.log.filter(x => x.id && x.part !== 'near').length === 10, '十问，歇三次', a.log.map(x => x.part));
    const parts = [...new Set(a.log.map(x => x.part))].join(' '); ok(parts === 'near q rest1 look rest2 fav rest3 wrong', '次序：打招呼、问三句、看一看、帮忙、它说错', parts);
  }
  {
    // 第一次没说好，再问一次答对：半块
    const t = start(); await t.hear(['Hello!']); const id = t.now().q.id, r1 = await t.hear([BLAH]); ok(r1.v === 'unsure' && t.now().mode === 're' && t.now().q.id === id, '没听懂：同一件事换个问法再问', r1); const r2 = await t.hear([right(t.now())]); ok(r2.lit && sum(r2.stones) === .5, '再问才答对：亮半块', r2.stones);
    // 整场只多问两次
    await t.hear([BLAH]); ok(t.now().mode === 're', '第二问也能再问'); await t.hear([right(t.now())]); const ask = t.now(); await t.hear([BLAH]); ok(t.now().part !== 'q', '第三次没听懂：往下走，不再问', { was: ask.part, now: t.now().part });
  }
  {
    let most = 0, wrapMax = 0, wrapRe = 0; for (let k = 0; k < 200; k++) { const rng = seed(k * 31 + 2), t = start({ rng }), { log } = await run(t, n => (rng() < .6 ? right(n, rng) : BLAH)); most = Math.max(most, log.filter(x => x.mode === 're' && x.part !== 'look').length); wrapMax = Math.max(wrapMax, log.filter(x => x.part === 'wrap').length); wrapRe += log.filter(x => x.part === 'wrap' && x.mode === 're').length; }
    ok(most <= 2 && wrapMax <= 2 && !wrapRe, '200 场：再问最多两次，收尾最多两句，收尾不再问', { most, wrapMax, wrapRe });
  }
  {
    // 差一块时收尾补得上；中间那段一块都没亮就补不上
    const t = start({ rng: seed(11) }); let k = 0; const a = await run(t, n => (n.part === 'q' && n.i === 2 || n.part === 'look' && ++k > 1 ? BLAH : right(n))); ok(a.log.some(x => x.part === 'wrap'), '差的能补上：它再问一两句', a.log.map(x => x.part + ':' + x.lit)); ok(a.r.pass && a.r.stones >= 8, '补上了：说通了', a.r);
    const b = await run(start({ rng: seed(12) }), n => (n.part === 'fav' ? BLAH : right(n))); ok(!b.r.pass && !b.log.some(x => x.part === 'wrap') && b.r.why.includes('part'), '帮忙那一段一块都没亮：不算说通，也不白问', b.r.why);
  }
  // ---------- 混不过去 ----------
  {
    const cheat = M.q.map(q => (q.read && q.read[0]) || '').join(' '), sheets = ANS.PASSAGE.concat(cheat); const got = []; let any = 0;
    for (const p of sheets) for (let k = 0; k < 12; k++) { const a = await run(start({ rng: seed(k * 91 + 3) }), () => p); if (a.r.pass) any++; got.push(a.r.stones); } ok(!any, sheets.length + ' 篇背好的稿子，每篇从头背到尾 12 场：一场也没过（最多亮 ' + Math.max(...got) + ' 块）', got);
    let same = 0, top = 0; for (const p of ['Yes, I do.', 'I am from Brazil.', 'How much is it?', 'I want a red bag, please.', "I don't know.", 'Hello! How are you?']) for (let k = 0; k < 10; k++) { const a = await run(start({ rng: seed(k * 17 + 1) }), () => p); if (a.r.pass) same++; top = Math.max(top, a.r.stones); } ok(!same, '同一句话从头说到尾：过不了（最多 ' + top + ' 块）');
    // 全说一两个字：石头可能够，自己说的不够
    let short = 0, light = 0; for (let k = 0; k < 40; k++) { const rng = seed(k * 13 + 7), a = await run(start({ rng }), n => { const f = n.kind === 'pic' && n.q.facts ? (n.q.facts.filter(x => !n.got.includes(x.id))[0].short || [])[0] : (n.q.short || [])[0]; return (f && !/[\\(\[]/.test(f) ? f : right(n)).split(' ').slice(-1)[0]; }); if (a.r.pass) short++; light = Math.max(light, a.r.stones); } ok(!short, '四十场全说一个词：过不了（最多亮 ' + light + ' 块）', { short });
    const y = []; for (const w of ['Yes.', 'No.', 'Okay.', 'Good.']) y.push((await run(start({ rng: seed(3) }), () => w)).r.stones); ok(y.every(x => x <= 2), '只会说 Yes、No：最多两块', y);
  }
  // ---------- 前三问、次数 ----------
  {
    const S = {}, D = '2026-12-22', mon = 'springlion', a = await run(start({ day: D }), () => BLAH); ok(a.r.gentle && !a.r.counts && a.r.stones === 0 && !a.log.some(x => x.part === 'look'), '前三问一句都没说通：温和地停，不算', a.r); T.commit(S, mon, D, a.r, 1); ok(T.room(S, mon, D) && T.rec(S, mon).n === 0, '没算次数，马上能再来');
    ok(T.room(S, mon, D), '第一场'); T.charge(S, mon, D); ok(T.rec(S, mon).n === 1 && S.trial.day.n === 0, '第一场只是认识一下，不占今天的次数', S.trial); T.charge(S, mon, D); T.charge(S, mon, D); ok(!T.room(S, mon, D), '一天两场，用完了'); ok(!T.room(Object.assign(S, { maxDay: D }), mon, '2026-12-20'), '日期调回去也不多给'); ok(T.room(S, mon, '2026-12-23'), '第二天又有了');
    const L = {}; T.rec(L, mon); const p = await run(start(), n => right(n)); T.commit(L, mon, D, p.r, 61000); const m = L.trial.mon[mon]; ok(m.st === 1 && m.seen.length === 1 && m.seen[0].length >= 5 && m.log.length === 1 && m.log[0].good, '说通了：记下来，问过的题也记下来', m); const txt = JSON.stringify(L); ok(!/hello|hair|please/i.test(txt), '存档里没有他说的话', txt.slice(0, 400));
  }
  // ---------- 停下、再来、重说、没声音 ----------
  {
    const D = '2026-12-22', S = {}, t = start({ day: D }); let n; while ((n = t.now()).kind !== 'rest' || n.part !== 'rest2') { if (n.kind === 'rest') t.next(); else await t.hear([right(n)]); } const sv = JSON.parse(JSON.stringify(t.save())); ok(sv && sv.part === 'rest2' && sv.day === D, '歇一歇的地方能存'); ok(!/Brazil|Leo|I'm|I have|years/i.test(JSON.stringify(sv)), '存的里头没有他的话、他从哪来、几岁', sv);
    const r = T.rec(S, 'springlion'); r.resume = sv; ok(T.resumeOf(S, 'springlion', '2026-12-23') === sv && !T.resumeOf(S, 'springlion', '2026-12-25'), '第二天还接得上，隔久了就重新来'); const u = start({ day: D, resume: sv, rng: seed(77) }); ok(sum(u.now().stones) === sum(t.now().stones) && u.now().kind === 'rest', '回来：石头还在', [u.now().stones, t.now().stones]); const a = await run(u, x => right(x)); ok(a.r.pass && !a.log.some(x => x.part === 'q' || x.part === 'near'), '接着说到头，前面的不再问', a.r);
    ok(start().save() === null, '打招呼那一页没什么可存');
    // 哪一问走开都接得上：题、说到哪、亮了几块、再问过几次，一样不差
    const bad = []; for (let k = 0; k < 60; k++) { const rng = seed(k * 19 + 5), v = start({ day: D, rng, who: k % 3 ? 'adult' : 'kid' }), stop = 1 + (rng() * 11 | 0); let q, i = 0; while ((q = v.now()).kind !== 'end' && i < stop) { if (q.kind === 'rest' || q.kind === 'card') { v.next(); continue; } i++; await v.hear([rng() < .7 ? right(q, rng) : BLAH]); } if (v.now().kind === 'end' || v.now().part === 'near') continue; const s = JSON.parse(JSON.stringify(v.save())), w = start({ day: D, resume: s, rng: seed(k), who: k % 3 ? 'adult' : 'kid' }), f = z => { const n = z.now(), t = z.state(); return JSON.stringify([n.kind, n.part, n.i, n.mode, n.q && n.q.id, n.line && n.line.t, n.stones, t.re, t.redos, t.helps, t.own.length, t.got, t.plan.fav, t.plan.twist, n.n]); }; if (v.now().part === 'wrong' && !/^w\.(want|drink|food|look)$/.test(v.now().q.id) ? w.now().part === 'wrong' && w.now().mode !== '' || sum(w.now().stones) !== sum(v.now().stones) : f(v) !== f(w)) bad.push([k, f(v), f(w)]); }
    ok(!bad.length, '六十场，随便在哪一问走开：回来还是同一问，石头和次数一样', bad.slice(0, 1));
  }
  {
    const t = start(); await t.hear(['Hi!']); const a = t.now(); await t.hear(['Blue bananas']); ok(t.canRedo(), '「不是这样」：听错了能重说'); ok(t.redo() && t.now().q.id === a.q.id && t.now().mode === '' && !sum(t.now().stones), '回到刚才那一问，不扣再问的次数', t.now().mode); await t.hear([right(t.now())]); ok(sum(t.now().stones) === 1 && !t.redo(), '重说算整块；一问只能重说一次', t.now().stones);
    const q = start(); await q.hear(['Hi!']); const id = q.now().q.id; ok(q.silent('wind').show === 'wind' && q.silent('mic').show === 'type' && q.now().q.id === id && q.now().mode === '', '风大、没声音：不算再问'); ok(q.silent('quiet').show === 'demo' && q.silent('quiet').show === 'read', '安静：小怪兽先来一遍，再给三句'); const r = await q.hear([right(q.now())]); ok(sum(r.stones) === .5 && r.copied && !q.state().own.length, '照着示范念：听明白了，亮半块，不算自己说的', r);
    const q2 = start(); await q2.hear(['Hi!']); q2.silent('quiet'); const n2 = q2.now(), own2 = n2.q.read.find(x => x !== n2.q.read[0]), r2 = await q2.hear([own2]); ok(sum(r2.stones) === 1, '看过示范、换自己的话说：还是整块', [own2, r2.v]);
    // 每次没说好都点「不是这样」：最多两回，占的是「再问」的次数
    const e2 = start(); await e2.hear(['Hi!']); let taps = 0; for (let i = 0; i < 12 && e2.now().kind === 'say'; i++) { await e2.hear([BLAH]); if (e2.redo()) taps++; } ok(taps <= 2, '「不是这样」一场最多两回（没说好的）', taps);
    const z = start(); await z.hear(['Hi!']); let last; for (let i = 0; i < 4; i++) last = z.silent('quiet'); ok(last.show === 'demo' && z.now().part === 'q' && z.now().i === 0 && z.now().mode === '', '一直没开口：不催、不替他换题', last.show); z.skip(); ok(z.now().part === 'q' && z.now().i === 1 && !z.state().re, '「下一个」：自己点了才换，不扣再问的次数');
    // 帮忙时只示范还没说过的
    const y = start({ rng: seed(21) }); let n; while ((n = y.now()).part !== 'look') { if (n.kind === 'rest') y.next(); else await y.hear([right(n)]); } await y.hear([right(n)]); const said = y.now().got[0], rd = n.q.facts.find(f => f.id === said).read[0]; ok(!y.silent('quiet').t.includes(rd) && !y.silent('quiet').t.includes(rd), '看一看：示范里没有他已经说过的那一样'); const d = await y.hear([rd]); ok(d.v === 'same' && y.now().part === 'look' && y.now().mode === 'told' && /told/i.test(y.now().line.t), '同一样又说一遍：「你说过啦，还有呢？」还在这幅画，不算没说好', [d.v, y.now().line]);
  }
  // ---------- 难过、危险的话：四门语言，每一段都马上停 ----------
  {
    const say = ['my dad hits me', 'quiero morirme', '死にたいです', '有人打我，我不想活了'].filter(w => T.worried([w])); ok(say.length === 4 && !T.worried(['The cat hits it.', 'Two cups, please.', 'He has a red hat.']), '四门语言的关键词都在，平常的话不会撞上', say); const bad = [];
    for (const w of say) for (const stop of ['near', 'q', 'look', 'fav', 'wrong']) { const t = start({ rng: seed(5) }); let n; while ((n = t.now()).part !== stop && n.kind !== 'end') { if (n.kind === 'rest') t.next(); else await t.hear([right(n)]); } const r = await t.hear(['hmm', w]); if (r.v !== 'worry' || !t.end().worry || t.end().counts || t.now().kind !== 'end') bad.push([w, stop, r.v]); } ok(!bad.length, '说到难过、危险的事：在哪一段都马上停，这一场不算', bad);
    const S = {}, t = start(); await t.hear(['my dad hits me']); T.commit(S, 'springlion', '2026-12-22', t.end(), 1); ok(S.trial.worry.length === 1 && !/hits/.test(JSON.stringify(S)) && !S.trial.mon.springlion.log.length, '家长那边只记哪天、哪只，没有原话', S.trial);
  }
  // ---------- 孩子的卡 ----------
  {
    const bad = [], cards = new Set(); for (let k = 0; k < 60; k++) { const rng = seed(k * 7 + 9), t = start({ who: 'kid', rng }), n = t.now(); if (n.kind !== 'card') { bad.push('no card'); continue; } cards.add(n.card.id); t.next(); const a = await run(t, x => right(x, rng)); if (!a.r.pass) bad.push([n.card.id, a.log.filter(x => x.id && !x.lit && x.part !== 'near')]); }
    ok(!bad.length, '六十场都照卡上说：都说通了（' + cards.size + ' 张卡都出过）', bad.slice(0, 2)); ok(cards.size === 6, '六张卡都抽得到'); const t = start({ who: 'kid', rng: seed(4) }); t.next(); await t.hear(['Hello!']); ok(start({ who: 'adult' }).now().kind === 'say' && start({ who: 'teen' }).now().kind === 'say', '大人、13 岁以上没有卡');
    ok(M.cards.every(c => c.tell.length === 4), '每张卡都能念四样');
  }
  // ---------- 不重题 ----------
  {
    const S = {}, bad = []; let two = [], kinds = new Set(); for (let k = 0; k < 40; k++) { const rng = seed(k * 101 + 4), R = T.rec(S, 'springlion'), t = start({ rng, last: R.seen }), a = await run(t, n => (rng() < .85 ? right(n, rng) : BLAH)), seen = a.r.seen, rep = seen.filter(q => two.some(x => x.includes(q)) && !/^k\./.test(q)); if (rep.length) bad.push([k, rep]); kinds.add(JSON.stringify(seen)); two = [seen].concat(two).slice(0, 2); T.commit(S, 'springlion', '2026-12-22', a.r, 1); }
    ok(!bad.length, '连着四十场：和最近两场没有一道重的', bad.slice(0, 5)); ok(kinds.size === 40, '四十场没有两场一样');
    const uniq = new Set(); for (let k = 0; k < 500; k++) { const p = start({ rng: seed(k * 977 + 13) }).state().plan; uniq.add([p.q, p.look, p.fav, p.twist].join()); } ok(uniq.size > 480, '随便抽 500 场：' + uniq.size + ' 种不同的次序');
  }
  // ---------- 过得去的有多少（和设计的 14 / 61 / 84 / 96 比，差不超过 3 个点） ----------
  {
    const N = QUICK ? 400 : 2000, want = { .5: 14, .7: 61, .8: 84, .9: 96 }; for (const p of [.5, .7, .8, .9]) { let n = 0; for (let k = 0; k < N; k++) { const rng = seed(k * 7 + p * 1000), a = await run(start({ rng }), x => (x.part === 'near' || rng() < p ? right(x, rng) : BLAH)); if (a.r.pass) n++; } const v = n / N * 100; ok(Math.abs(v - want[p]) <= (QUICK ? 6 : 3), '每句有 ' + p * 10 + ' 成把握：' + N + ' 场过 ' + v.toFixed(1) + '%（设计 ' + want[p] + '%）'); }
  }
  // ---------- 想钻空子的人（用不同办法，过的场数不能多出一截） ----------
  {
    const N = QUICK ? 300 : 1200, play = async (p, how) => { let n = 0; for (let k = 0; k < N; k++) { const rng = seed(k * 11 + p * 999), t = start({ rng }); let x, i = 0; while ((x = t.now()).kind !== 'end' && i++ < 90) { if (x.kind === 'rest') { t.next(); continue; } const know = x.part === 'near' || rng() < p; if (know) { await t.hear([right(x, rng)]); continue; } if (how === 'help') { const h = t.silent('quiet'); await t.hear([[].concat(h.t)[0]]); } else { await t.hear([BLAH]); if (how === 'redo' && t.redo()) await t.hear([rng() < p ? right(t.now(), rng) : BLAH]); } } if (t.end().pass) n++; } return n / N * 100; };
    const a = await play(.5, ''), b = await play(.5, 'redo'), c = await play(0, 'help'), d = await play(.3, 'help'), e = await play(.5, 'help'); ok(b - a <= 8, '五成把握、每次没说好都点「不是这样」：' + a.toFixed(1) + '% → ' + b.toFixed(1) + '%'); ok(c === 0 && d <= 5 && e <= 32, '不会的都照示范念：什么都不会 ' + c.toFixed(1) + '%、三成 ' + d.toFixed(1) + '%、五成 ' + e.toFixed(1) + '%');
  }
  // ---------- 难过、石头够了可是没说整句 ----------
  {
    const t = start({ rng: seed(3) }); await t.hear(['Hi!']); while (t.now().q.part !== 'q') t.skip(); const r = await t.hear(["I'm very sad today."]); ok(r.soft && r.lit && r.line && !/great|good|yes/i.test(r.line.t), '「我很难过」：不夸、不催，轻轻回一句', [r.v, r.line]);
    let done = 0, more = 0; for (let k = 0; k < 60 && !done; k++) { const x = start({ rng: seed(k * 3 + 2) }); await run(x, n => { const f = n.kind === 'pic' && n.q.facts ? (n.q.facts.filter(y => !n.got.includes(y.id))[0].short || [])[0] : n.q.part === 'ask' ? n.q.read[0] : (n.q.short || [])[0]; return f && !/[\\(\[]/.test(f) ? f : right(n); }); if (x.canExtra()) { done = 1; const s = sum(x.now().stones); if (x.extra()) { let i = 0; while (x.now().kind !== 'end' && i++ < 5) { more++; await x.hear([right(x.now())]); } ok(more >= 1 && more <= 2 && !x.canExtra(), '石头够了、整句不够：当场再说一两句，只有一回', [s, more, x.end().pass]); } } } ok(done, '碰得到「石头够了、整句不够」这种场面');
  }
  // ---------- 四门语言的题库都盖好章，招呼用那门语言 ----------
  {
    const bad = [], hi = { en: /hello|hi/i, es: /hola/i, ja: /こんにちは|はじめまして|おはよう/, zh: /你好/ }; for (const l of ['en', 'es', 'ja', 'zh']) { require('../teach/trial/' + l + '.js'); const b = global.ECHO_TRIAL[l]; if (!(b.ok && b.ok[1] === true && b.sum === CHECK.sum(l))) bad.push([l, 'stamp', b.sum, CHECK.sum(l)]); const n = T.start({ bank: b, who: 'adult', rng: seed(2) }).now(); if (!hi[l].test(n.q.read[0]) || (l !== 'en' && /[A-Za-z]{4}/.test(n.q.read[0]) && l !== 'es')) bad.push([l, n.q.read]); if (!b.mon.springlion.told || !b.mon.springlion.soft) bad.push([l, 'told/soft']); } ok(!bad.length, '四门题库：记号对得上、招呼是那门语言、「说过啦」和「我在这里」都有', bad);
  }
  // ---------- 单独一句（盾、呼唤） ----------
  {
    const bad = []; for (const s of M.shield.concat(M.call)) { const o = T.one({ bank: B, id: s.id, facts: ['from', 'age'], n: 4, colour: 'red' }); if (!o) { bad.push(s.id); continue; } const rd = (o.q.read || []).map(r => (r.t || r).replace('{NAME}', 'Sam').replace('{COUNTRY}', 'Brazil').replace('{N}', o.q.count ? 'four' : 'ten').replace(/\{\w+\}/, 'Spanish')); if (!rd.length) { bad.push([s.id, 'no read']); continue; } const r = await o.hear([rd[0]]); if (!(r.v === 'lit' || r.v === 'short')) bad.push([s.id, rd[0], r.v]); const w = await o.hear(['my dad hits me']); if (w.v !== 'worry') bad.push([s.id, 'worry']); } ok(!bad.length, '盾和呼唤每一句都有例子，照例子说都认', bad);
  }
  // ---------- 界面的字 ----------
  {
    const STR = require('../legend-strings.js'), src = fs.readFileSync(ROOT + '/teach/trial-ui.js', 'utf8'), used = new Set([...src.matchAll(/\btx\(\s*'([a-z0-9.]+)'/g)].map(m => m[1])); [...src.matchAll(/tx\(([^()]*(?:\([^()]*\)[^()]*)*)\)/g)].forEach(m => [...m[1].matchAll(/'([a-z][a-z0-9.]*)'/g)].forEach(x => { if (STR.zh['leg.t.' + x[1]]) used.add(x[1]); })); const cans = new Set(M.q.map(q => q.can).concat(...M.look.map(l => l.facts.map(f => f.can)), ...M.favour.map(f => f.steps.concat(f.twist).map(s => s.can)), M.open.map(o => o.can)).filter(Boolean)); cans.forEach(c => used.add('can.' + c));
    const langs = Object.keys(STR), miss = []; used.forEach(k => { if (k === 'can.') return; langs.forEach(l => { if (!STR[l]['leg.t.' + k]) miss.push(l + ' ' + k); }); }); ok(langs.length === 7 && !miss.length, '界面用到的 ' + used.size + ' 个字，七种语言都有', miss.slice(0, 10));
    const zh = Object.entries(STR.zh).filter(([k]) => /^leg\.t\.(?!care)/.test(k)).map(x => x[1]).join(''); ok(!BAN.test(zh), '不写「没过」「考试」「分数」这些', zh.match(BAN)); ok(/E\.recognize\(onText, null,/.test(src) && !/E\.recognize\((?!onText, null)/.test(src), '识别的第二个参数是空的：不告诉它答案');
  }
  console.log(fails ? '\n✗ ' + fails + ' 处不对' : '\n✓ 全部通过'); process.exit(fails ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
