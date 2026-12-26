// 用我们自己的打分（teach/match.js）把内容考一遍：自己的说法要「听清了」，别的回声、别的句子拿来答不许过。分给几个线程一起算
'use strict';
const path = require('path'), os = require('os');
const { Worker, isMainThread, parentPort, workerData } = require('worker_threads');
const Z = require('./src.js'); const { pack } = require('./pack.js');
const { slotsOf, same } = Z;
// 外国名字也要过（识别会写成什么样是猜的）
const NAMES = { en: ['Ana', 'João', 'Nguyen'], es: ['Leo', 'Müller', 'João'], ja: ['アナ', 'ジョアン', 'ミュラー'], zh: ['安娜', '若昂', '米勒'] };
// 城市没有单子（学的人说自己住的地方），考的时候用真的城市，两三个词的也要有
const CITIES = { en: ['New York', 'Tokyo', 'Buenos Aires', 'Cape Town', 'Paris', 'Ho Chi Minh City'], es: ['Nueva York', 'Tokio', 'Buenos Aires', 'Ciudad del Cabo', 'París', 'Ciudad Ho Chi Minh'], ja: ['ニューヨーク', '東京', 'ブエノスアイレス', 'ケープタウン', 'パリ', 'ホーチミン'], zh: ['纽约', '东京', '布宜诺斯艾利斯', '开普敦', '巴黎', '胡志明市'] };
// 数字的空格最多填到几：钟点 12、分钟 59、几月 12、几号 31，别造出「42 分钟的 28 点」
const TOP = {
  en: [[12, /\{N\} (o'clock|thirty|\{N2\})|half past \{N\}|quarter (past|to) \{N\}|\{N2\} (past|to) \{N\}|(\bat|around|see you at|leaves at|is) \{N\}( ok| good| is|[.?!,]|$)|^\{N\} is too|^at about \{N\}|\bat \{N\} (in the|on|at the|instead)/i, 'N'], [59, /\{N\} (past|to) \{N2\}/, 'N'], [12, /\{N\} (past|to) \{N2\}/, 'N2'], [59, /\{N2\}|\{N\} minutes/, 'N2'], [59, /\{N\} minutes/, 'N'], [31, /\{N:th\}/, 'N'], [99, /years old/, 'N']],
  es: [[12, /\blas \{N\}/i, 'N'], [59, /\{N2\}/, 'N2'], [59, /\{N\} minut|la una y \{N\}/, 'N'], [31, /\{N\} de \{MONTH\}/, 'N'], [99, /\{N\} años/, 'N']],
  ja: [[12, /\{N:ji\}/, 'N'], [59, /\{N2:fun\}/, 'N2'], [59, /\{N:fun\}/, 'N'], [31, /\{N:nichi\}/, 'N'], [99, /\{N:sai\}/, 'N']],
  zh: [[12, /\{N(:m)?\}点/, 'N'], [12, /\{N\}月/, 'N'], [59, /点\{N2\}/, 'N2'], [9, /点零\{N2\}/, 'N2'], [31, /月\{N2\}[号日]/, 'N2'], [59, /\{N(:m)?\}分钟/, 'N'], [31, /^是?\{N\}[号日]。?$/, 'N'], [99, /\{N\}岁/, 'N']] };
// 复数前面不填一（one tickets、a las uno）；几月几号也要真有这一天
const MANY = { en: /\{N\} (dollars|tickets|minutes|nights|years|times|people|portions|plates|of (us|them)|\{\w+:pl\})|We are \{N\}/, es: /\{N\} (monedas|años|minutos|minutitos|noches|veces|boletos|personas|porciones|órdenes|\{\w+:pl\})|\blas \{N\}|Somos \{N\}|Son \{N\}/i };
const MDAYS = [31, 29, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31], MNAMES = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];
const plainN = t => t.replace(/\{N:(f|m|amt)\}/g, '{N}');      // 西语 una / un、英语 two hundred and five：只是换个写法，还是同一个数
const topOf = (l, t, key) => Math.min(...TOP[l].filter(([, re, k]) => k === key && re.test(plainN(t))).map(a => a[0]), Infinity), numOf = id => +(/^n\.(\d+)$/.exec(id) || [0, 0])[1];
const PASS = new Set(['clear', 'near']);
// 中文只差声调（在那里 / 在哪里）：判的时候最多扣到「差一点」，不算这里要查的「放过了别的话」
const lets = r => PASS.has(r.band) && !(r.band === 'near' && r.hint && r.hint.kind === 'tone');

// 一条回声收的全部写法：[{ t, id, seg?, r? }]，和上课时用的是同一个函数
function setup(lang, o) {
  const X = Z.source(lang, { src: o.src }), D = pack(X), M = require(path.join(Z.ROOT, 'teach', 'match.js')), C = require(path.join(Z.ROOT, 'teach', 'course.js')).wrap(D), P = Z.plan(), memo = {};
  const list = z => Object.keys(D.items).filter(id => X.items[id].z === z).map(id => X.items[id]), opt = {};
  const ids = at => Object.keys(D.items).filter(id => X.at(X.items[id]) <= at), take = (cs, at) => { const k = cs.join() + '|' + at; return memo[k] || (memo[k] = M.accepts({ take: cs }, { course: C, upTo: ids(at) })); };
  const ways = x => take([x.c], x.z * 5 + 4).filter(a => a.id === x.id);
  // 一整句：和上课时一样，里面每个回声的别的写法也都收
  const whole = x => memo['L' + x.id] || (memo['L' + x.id] = M.accepts({ id: x.id }, { course: C, upTo: ids(x.z * 5 + 4) }));
  const whoOf = k => ((X.own.who || {})['who.' + k] || {}).t || '';
  const ask = (text, acc, z, who) => { try { const key = z + '|' + (who || ''), q = opt[key] || (opt[key] = M.options(C, { unit: z, upTo: ids(z * 5 + 4), who: who || '', me: {} })); return M.judge([text], acc, q); } catch (e) { return { band: 'crash', err: String(e && e.stack || e).split('\n').slice(0, 2).join(' ') }; } };
  return { X, D, P, get lex() { return M.options(C, { me: {} }).lex; }, list, take, ways, whole, ask, whoOf, lang };
}
// 西语：treinta y una monedas、treinta y un años（不是 uno）
const unoOf = s => s.replace(/(veinti|y )uno(?= (\p{L}+))/giu, (m, a, w) => (/^(noches|veces|personas|porciones|órdenes)$|as$/i.test(w) ? a + 'una' : /os$/i.test(w) ? (/^y/i.test(a) ? a + 'un' : a + 'ún') : m));
// 西语：Este es mi {KIN}、La {THING} {COLOUR:f}：只填对得上阴阳性的词，不造「la libro azul」
function sameSex(S, t, s, L) {
  const m = S.lang === 'es' && new RegExp('(?:^|[^\\p{L}])(este es mi|esta es mi|el|la) \\{' + s.key + '\\}', 'iu').exec(t); if (!m) return L;
  const f = /^(esta|la)/i.test(m[1]), G = L.filter(id => { const o = (S.X.own[String(id).split('.')[0]] || {})[id], un = o && o.f && o.f.un; return !un || /^una /i.test(un) === f; }); return G.length ? G : L;
}
// 把空格填上一组样子：all = 单子里每个都来一遍
function samples(S, t, at, all, who) {
  const X = S.X, q = slotsOf(t); if (!q.length) return [t]; const V = {}; let n = 1;
  q.forEach(s => { let L = s.cls === 'NAME' ? NAMES[S.lang] : s.cls === 'CITY' ? CITIES[S.lang].concat(Object.keys(X.own.country || {}).filter(id => /^isle\./.test(id))) : s.cls === 'WORD' ? Z.fills(X, 'WORD', at).map(v => v.o.t).concat(Z.fills(X, 'THING', 99).slice(-1).map(v => v.o.t)) : s.cls === 'WHO' ? [who] : Z.fills(X, s.cls, Math.floor(at / 5) * 5 + 4, true).map(v => v.id); if (s.cls === 'N') { const m = topOf(S.lang, t, s.key), lo = s.key === 'N' && MANY[S.lang] && MANY[S.lang].test(plainN(t)) ? 2 : 1, G = L.filter(id => numOf(id) <= m && numOf(id) >= lo); if (G.length) L = G; if (/^one(amt|f|m)$/.test(s.form || '')) L = ['n.1']; } if (s.cls === 'WHEN' && S.lang === 'es' && /\bhic(iste|ieron)\b|\bhizo\b/i.test(t)) L = L.filter(id => id !== 'time.tomorrow' && id !== 'time.nextweek'); L = sameSex(S, t, s, L); V[s.key] = L.length ? L : ['?']; n = Math.max(n, V[s.key].length); });
  if (!all) n = Math.min(n, 2); const out = new Set(); for (let k = 0; k < n; k++) { const pick = {}; Object.entries(V).forEach(([key, L], j) => { pick[key] = L[all ? (k + j) % L.length : k ? Math.max(0, L.length - 1 - j) : Math.min(j, L.length - 1)]; });
    // 同一类的两个空格（两天、两样东西）不填一样的
    q.forEach((a, i) => { const L = V[a.key]; for (let c = 0; c < L.length && q.slice(0, i).some(b => b.cls === a.cls && b.key !== a.key && pick[b.key] === pick[a.key]); c++) pick[a.key] = L[(L.indexOf(pick[a.key]) + 1) % L.length]; });
    const mo = pick.MONTH ? MNAMES.indexOf(String(pick.MONTH).slice(6)) : /\{N\}月\{N2\}/.test(t) ? numOf(pick.N) - 1 : -1, dk = pick.MONTH ? 'N' : 'N2'; if (mo >= 0 && pick[dk] && numOf(pick[dk]) > MDAYS[mo]) pick[dk] = 'n.' + MDAYS[mo];
    const s = Z.fill(X, t, pick); if (s) out.add(S.lang === 'es' ? unoOf(s) : s); } return [...out];
}

// 全部要考的：每个线程自己排一遍，只做自己那几份
function tasks(S, o) {
  const { X, P, ways, whole } = S, T = []; const les = x => x.z + '.' + x.lesson, mine = l => o.lesson == null || l === o.units[0] + '.' + o.lesson;
  o.units.forEach(z => {
    const U = X.units[z], items = S.list(z), src = X.items, who = i => S.whoOf((P.lesson(z, i) || {}).who), test = X.tests[z] || {}, both = test.both || {};
    items.forEach(a => { const x = a, acc = ways(a); if (!mine(les(x))) return; if (!acc.length) throw new Error('no wording found for ' + a.id); acc.forEach(({ t }, k) => samples(S, t, X.at(x), k === 0, who(x.lesson)).forEach(s => T.push({ k: 'self', id: a.id, l: les(x), s, pat: t, acc, z, w: who(x.lesson), z0: /^[¿¡]?\{NAME\}[.。!！]?$/.test(t) }))); });
    U.lines.forEach(x => { if (mine(les(x))) [x.t, ...(x.ok || []), ...Object.values(x.alt || {}).map(a => a.t)].forEach(t => samples(S, t, X.at(x), false, who(x.lesson)).forEach(s => T.push({ k: 'self', id: x.id, l: les(x), s, pat: t, acc: whole(x), z, w: who(x.lesson) }))); });
    Object.entries(test).forEach(([id, q]) => { const x = src[id] || X.lines[id]; if (id === 'both' || !x || !mine(les(x))) return; const acc = src[id] ? ways(x) : whole(x); (q.yes || []).forEach(s => T.push({ k: 'yes', id, l: les(x), s, acc, z, w: who(x.lesson) })); (q.no || []).forEach(s => T.push({ k: 'no', id, l: les(x), s, acc, z, w: who(x.lesson) })); });
    U.talks.forEach(t => { const i = t.kind === 'island' || t.kind === 'again' ? 5 : t.lesson, l = z + '.' + i; if (!mine(l)) return; Object.entries(t.nodes || {}).forEach(([k, n]) => { const y = src[n.you] || X.lines[n.you]; if (!y) return; const acc = S.take(n.take || [], z * 5 + i - 1).concat((n.plus || []).map(p => ({ t: p, id: '' }))); [...samples(S, y.t, z * 5 + i - 1, false, S.whoOf(t.who)), ...(n.plus || []).flatMap(p => samples(S, p, z * 5 + i - 1, false, S.whoOf(t.who)))].forEach(s => T.push({ k: 'node', id: t.id + '/' + k, l, s, acc, z, w: S.whoOf(t.who), you: n.you })); }); });
    const ans = items.map(i => ({ id: i.id, x: src[i.id], s: samples(S, i.t, 99, false, who(src[i.id].lesson))[0] })).concat(U.lines.map(x => ({ id: x.id, x, s: samples(S, x.t, 99, false, who(x.lesson))[0] })));
    items.forEach(a => { const x = a, acc = ways(a), set = new Set(acc.map(q => same(q.t))); if (!mine(les(x))) return; ans.forEach(b => { if (!b.s || b.id === a.id || b.x.c === a.c || (b.x.uses || []).includes(a.id) || set.has(same(b.x.t)) || set.has(same(b.s)) || (both[a.id] || []).includes(b.id)) return; if (Z.holds(X, b.x, x)) return; T.push({ k: 'cross', id: a.id, l: les(x), s: b.s, b: b.id, acc, z, w: who(x.lesson) }); }); });
  });
  return T;
}

function work() {
  const { lang, o, n, k } = workerData, S = setup(lang, o), out = []; let c = 0; tasks(S, o).forEach((t, i) => {
    if (i % n !== k) return; c++; const r = S.ask(t.s, t.acc, t.z, t.w), e = (code, msg, fix) => out.push({ lv: 'error', code, id: t.id, les: t.l, msg, fix });
    if (r.band === 'crash') return out.push({ crash: r.err, code: 'match', les: t.l, s: t.s, pat: t.pat || (t.acc[0] || {}).t || t.acc[0] });
    const how = `${r.band}, ${Math.round(r.score)} points${r.rival ? ', it sounds more like ' + r.rival : ''}`;
    if (t.k === 'self' && r.band !== 'clear' && !(t.z0 && r.band === 'near')) e('match', `"${t.s}" is its own text and is not heard clearly (${how})`, 'try another wording; if the wording is right, report it: the listening module needs a repair');
    if (t.k === 'node' && r.band !== 'clear') e('match', `${t.you === undefined ? '' : `the model answer ${t.you} `}"${t.s}" is not taken here (${how})`, 'add its concept to "take", or the wording to "plus"');
    if (t.k === 'yes' && !PASS.has(r.band)) e('yes', `"${t.s}" should count as right and does not (${how})`, 'add the wording to "ok" (or the spelling to "w"), or take it out of "yes"');
    if (t.k === 'no' && lets(r)) e('no', `"${t.s}" should not count and does (${how})`, 'remove the other wording that lets it in, or report it');
    if (t.k === 'cross' && lets(r)) out.push({ cross: 1, soft: r.band === 'near' && !!r.slots.NAME, id: t.id, les: t.l, b: t.b, s: t.s, band: r.band, score: Math.round(r.score) });
  });
  parentPort.postMessage({ n: c, out });
}
if (!isMainThread && workerData && workerData.judge) work();

const threads = (n, data) => Promise.all(Array.from({ length: n }, (_, k) => new Promise((ok, no) => { const w = new Worker(__filename, { workerData: data(k) }); w.on('message', ok); w.on('error', no); w.on('exit', c => { if (c) no(new Error('thread stopped: ' + c)); }); })));
function run(lang, o) {
  const n = Math.max(1, +o.threads || Math.min(12, Math.floor(os.cpus().length * .6) || 1)), opt = { src: o.src, units: o.units, lesson: o.lesson };
  return threads(n, k => ({ judge: 1, lang, o: opt, n, k })).then(A => {
    const all = A.flatMap(a => a.out), list = all.filter(e => e.lv), by = {}, soft = {}; all.filter(e => e.cross).forEach(e => { const T = e.soft ? soft : by; (T[e.id] = T[e.id] || []).push(e); });
    // 句子里只有一个名字对上：合同里说单说名字算「差一点」，所以只提醒
    Object.entries(soft).forEach(([id, B]) => list.push({ lv: 'warn', code: 'passes', id, les: B[0].les, msg: `${B.length} other answer${B.length > 1 ? 's pass' : ' passes'} as "almost", because a name (or what looks like one) is in it: ${B.slice(0, 6).map(b => `${b.b} "${b.s}"`).join('; ')}${B.length > 6 ? ' …' : ''}`, fix: 'nothing to do for you, unless the sentence has no name in it: then report it' }));
    Object.entries(by).forEach(([id, B]) => { B.sort((a, b) => b.score - a.score); list.push({ lv: 'error', code: 'passes', id, les: B[0].les, msg: `${B.length} other answer${B.length > 1 ? 's' : ''} would count as right: ${B.slice(0, 6).map(b => `${b.b} "${b.s}" (${b.band} ${b.score})`).join('; ')}${B.length > 6 ? ' …' : ''}`, fix: `if it really fits too, write into the test file: "both": { "${id}": [${B.slice(0, 3).map(b => `"${b.b}"`).join(', ')}] }; if not, remove the "ok" that is too open or change the wording` }); });
    const C = all.filter(e => e.crash); if (C.length) { const g = {}; C.forEach(e => { (g[e.crash] = g[e.crash] || []).push(e); }); Object.entries(g).forEach(([m, L]) => list.push({ lv: 'error', code: 'match', id: '', les: '', msg: `the listening module stopped ${L.length} times: ${m} (first at "${L[0].s}" for "${L[0].pat}")`, fix: 'report it: teach/match.js needs a repair' })); }
    return { n: A.reduce((s, a) => s + a.n, 0), list };
  });
}

// 别的岛上的回声里，拿来答也会过的：build.js 写进 clash，判的时候也当对手。字面上差得远的先不算
function clashWork() {
  const { lang, o, n, k } = workerData, S = setup(lang, o), M = require(path.join(Z.ROOT, 'teach', 'match.js')), { X } = S, out = {}, all = Object.values(X.items).filter(x => x.lesson <= (o.upTo || {})[x.z]);
  const bits = s => { const a = same(s), b = new Set(); for (let i = 0; i < a.length - 1; i++) b.add(a.slice(i, i + 2)); return b; }, one = x => samples(S, x.t, 99, false, '')[0] || '', T = new Map(all.map(x => [x.id, one(x)])), W = new Map(all.map(x => [x.id, S.ways(x).map(a => bits(samples(S, a.t, 99, false, '')[0] || ''))]));
  const near = (a, b) => W.get(a.id).some(w => { const h = bits(T.get(b.id)); let c = 0; h.forEach(q => { if (w.has(q)) c++; }); return c * 2 >= Math.min(w.size, h.size); });
  all.forEach((a, i) => { if (i % n !== k) return; const L = all.filter(b => b.z !== a.z && b.c !== a.c && T.get(b.id) && near(a, b)).filter(b => { const r = M.judge([T.get(b.id)], S.ways(a), { lang, lex: S.lex, own: X.own, glue: X.glue, me: {}, rivals: [] }); return PASS.has(r.band) || r.score >= 60; }); if (L.length) out[a.id] = L.map(b => b.id); });
  parentPort.postMessage(out);
}
function clash(lang, o) { const n = Math.max(1, +o.threads || Math.min(12, Math.floor(os.cpus().length * .6) || 1)); return threads(n, k => ({ clash: 1, lang, o: { src: o.src, upTo: o.upTo }, n, k })).then(A => { const all = Object.assign({}, ...A); return Object.fromEntries(Object.keys(all).sort().map(k => [k, all[k]])); }); }
if (!isMainThread && workerData && workerData.clash) clashWork();
// 课包只保留固定字段。用对话源文件生成定值表，避免在游戏里另写一份答案。
function expectations() {
  const groups = Z.LANGS.map(l => {
    const X = Z.source(l, {}), lines = [];
    X.zs.forEach(z => {
      const row = [];
      X.units[z].talks.forEach(t => Object.entries(t.nodes).forEach(([k, n]) => {
        const v = n._expect;
        if (v == null) return;
        if (v.retry && !(n.react || []).some(s => s.id === v.retry)) throw Error(t.id + '/' + k + ' 没有这句纠正录音');
        row.push(JSON.stringify(t.id.slice(3) + '/' + k) + ': ' + JSON.stringify(v));
      }));
      if (row.length) lines.push('        ' + row.join(', '));
    });
    return '      ' + l + ': {\n' + lines.join(',\n') + '\n      }';
  });
  return '    const EXPECT = {\n' + groups.join(',\n') + '\n    };';
}
if (require.main === module && process.argv.includes('--expect')) {
  const fs = require('fs'), f = path.join(Z.ROOT, 'teach/dialog.js'), s = fs.readFileSync(f, 'utf8');
  const a = s.indexOf('    const EXPECT = {'), b = s.indexOf('    const expected = ', a);
  if (a < 0 || b < 0) throw Error('找不到对话定值表');
  fs.writeFileSync(f, s.slice(0, a) + (expectations() + '\n').replace(/\n/g, s.includes('\r\n') ? '\r\n' : '\n') + s.slice(b));
}
module.exports = { run, clash, setup, samples, expectations };
