// 「按人分流」的检查（方案第 10 节那九项 + 三张底稿）。不开浏览器，每次都跑
//   node tools/who/check.js              全部；有没过的退出码 1
//   node tools/who/check.js --only=1,4   只跑这几项（0 = 底稿和名字）
//   node tools/who/check.js --list       另外把第 1 项每个带词的键、第 8 项每个小孩都打出来，给人看
//   node tools/who/check.js --strict     「等某个包」的也算没过（总装收尾用）
//   node tools/who/check.js --against=C:/Claude/wt/别的文件夹
//                                        和另一份代码比：孩子看到的字、孩子的提示词，除了 for-everyone.json 那张单子，一个字都不许变（每包合进来那次跑）
// 还没轮到的那几样写「… 等 X 包」，不算没过；那个包一开始做（有一部分有了），就按正式的规矩查。
// 名单：words.json 词表、family-only.json 只有孩子（或家庭版）看到、ok.json 说的是别人、waiting.json 等哪个包。
'use strict';
const fs = require('fs'), path = require('path'), cp = require('child_process');
const L = require('./lib.js');
const ARG = process.argv.slice(2), flag = n => ARG.includes('--' + n), val = n => (ARG.find(a => a.startsWith('--' + n + '=')) || '').slice(n.length + 3);
const ONLY = val('only') ? val('only').split(',') : null, LIST = flag('list'), STRICT = flag('strict');
const mod = f => require(path.join(L.ROOT, f));
const WHO = mod('who.js'), CORE = mod('talk-core.js'), HOLD = L.json('waiting.json');

let bad = 0; const waits = {};
const show = (a, n) => (a.length > (n || 8) ? a.slice(0, n || 8).concat('……一共 ' + a.length + ' 处') : a).map(s => '\n      ' + s).join('');
function ok(name, c, more) { if (c) console.log('  ✓ ' + name); else { bad++; console.log('  ✗ ' + name + (more ? show([].concat(more)) : '')); } return !!c; }
const wait = (pkg, what) => { waits[pkg] = (waits[pkg] || 0) + 1; console.log('  … 等 ' + pkg + ' 包：' + what); };
const none = (name, a) => ok(name, !a.length, a);
const holder = f => { const s = L.has(f) ? L.read(f) : ''; return !s || /（占位）/.test(s); };   // 测试还没写

const NAMES = { 0: '底稿和名字', 1: '家人词和课本词', 2: '不许绕过', 3: 'for 不许漏', 4: '提示词', 5: '课', 6: '剧情', 7: '字', 8: '五个门', 9: '情景' };
const RUN = {};

// ---------- 0. 底稿：危险的话只多不少、孩子的保护一条不少、大家都改的单子做到哪儿了；can() 的名字没写错 ----------
RUN[0] = () => {
  const C = mod('talk-core.js'), D = L.json('danger-words.json').list, all = Object.values(D).flat();
  none('危险的话：以前抓得到的 ' + all.length + ' 种说法，孩子说了都还抓得到', all.filter(s => !C.worried([{ who: 'you', text: s }]) || !C.worried([{ who: 'you', text: s }], 'child')));
  const P = L.json('child-protections.json'), W = WHO.make({ DEX: { sales: true }, EchoTeach: { on: true } }), src = {};
  const get = f => src[f] || (src[f] = L.has(f) ? L.read(f) : '');
  none('孩子的保护：还不知道是谁的人，EchoWho.can() 那 ' + P.can.length + ' 样都有', P.can.filter(n => W.can(n) !== true));
  none('孩子的保护：代码里的 ' + P.list.length + ' 条都在（child-protections.json）', P.list.filter(x => !x.any.some(a => a.has.every(r => new RegExp(r).test(get(a.file))))).map(x => x.id + '：' + x.what));

  const F = L.json('for-everyone.json'), left = {}, T = L.texts(), add = (p, s) => (left[p] = left[p] || []).push(s);
  const strs = (k, l) => L.strs(T.I.raw(k, l)).join(' ');
  F.texts.forEach(x => { if (x.key === 'g.set.priv.consent') { if (!/data-doc="terms"/.test(get('game.js'))) add(x.pkg, x.key); } else if (/^privacy\./.test(x.key)) { if (!get('pages/privacy-zh.html').includes(x.zh)) add(x.pkg, x.key); } else if (x.bits) { if (Object.keys(x.bits).some(l => strs(x.key, l).includes(x.bits[l][0]))) add(x.pkg, x.key); } else if (x.kind === 'change' && strs(x.key, 'zh') !== x.zh) add(x.pkg, x.key); });
  const Q = s => s.replace(/\\'/g, "'");
  F.lines.forEach(x => { if (Q(get(x.file)).includes(x.now)) add(x.pkg, x.file + '「' + x.now + '」'); else if (!Q(get(x.file)).includes(x.en)) ok('大家都改的：' + x.file + ' 里原句没了，新的一句也找不到', false, x.en); });
  F.zhOnly.forEach(x => { if (get(x.file).includes(x.now)) add(x.pkg, x.file + '「' + x.now + '」'); });
  F.course.forEach(x => { if (/^spine/.test(x.id)) { const u = +x.id.split('.')[2]; if (Object.values(JSON.parse(L.read('tools/teach/spine.json')).units[u].title || {}).includes(x.now) || courseTitle(u) === x.now) add(x.pkg, x.id); } else if (/"drink\.(beer|wine)"/.test(get('teach/data/en.js')) && get('teach/data/en.js').includes('"' + x.id + '"')) add(x.pkg, x.id); });
  Object.keys(left).forEach(p => wait(p, '大家都改的还有 ' + left[p].length + ' 处没改（for-everyone.json）：' + left[p].slice(0, 3).join('、') + (left[p].length > 3 ? '……' : '')));

  const can = new Set(Object.keys(WHO.CAN)), doors = new Set(WHO.DOORS), fors = new Set(WHO.FOR), wrong = [];
  L.sources().filter(f => f !== 'who.js').forEach(f => { const s = L.read(f), c = L.code(s); const at = i => f + ':' + (s.slice(0, i).split('\n').length);
    for (const m of s.matchAll(/\bEchoWho\.(can|ok|canTalkTo)\(/g)) { if (c.slice(m.index, m.index + 7) !== 'EchoWho') continue;
      const arg = s.slice(m.index + m[0].length).match(m[1] === 'canTalkTo' ? /^[^;\n]*?,\s*'([^']*)'\s*\)/ : /^'([^']*)'\)/);
      if (!arg) { if (m[1] === 'canTalkTo') wrong.push(at(m.index) + ' canTalkTo 没写是哪个门'); continue; }
      if (!(m[1] === 'can' ? can : m[1] === 'ok' ? fors : doors).has(arg[1])) wrong.push(at(m.index) + ' ' + m[1] + "('" + arg[1] + "')"); } });
  none('EchoWho.can / ok / canTalkTo 用的名字都有', wrong);
};
function courseTitle(u) { const g = {}; try { new Function('window', L.read('teach/data/mean-en-zh.js'))(g); return g.TEACH_MEAN.en.zh['title.' + u]; } catch (e) { return ''; } }

// ---------- 1. 家人词和课本词 ----------
RUN[1] = () => {
  const T = L.texts(), W = L.json('words.json'), FAM = L.json('family-only.json').list, OK = L.json('ok.json').list, used = new Set();
  const re = {}; T.L.forEach(l => { const p = [...W.family[l], ...W.book[l]].join('|'); re[l] = /^zh|ja/.test(l) ? new RegExp(p, 'g') : new RegExp('(?<![\\p{L}\\p{N}])(?:' + p + ')(?![\\p{L}\\p{N}])', 'giu'); });
  const keys = T.keys.filter(k => !k.includes('@')), hits = {}, news = [], held = {};
  for (const a of ['adult', 'teen']) {
    T.I.audience(a);
    for (const l of T.L) for (const k of keys) for (const kk of [k, k + '.c']) {
      if (kk !== k && !T.I.has(kk)) continue;
      const v = T.I.raw(k, l), s = (kk === k ? L.strs(v) : []).join(' ').replace(/\{\w+\}/g, ' ').replace(/<[^>]*>/g, ' '), m = s.match(re[l]);
      if (m) { const h = hits[k] = hits[k] || { a: new Set(), w: new Set() }; h.a.add(a); m.forEach(x => h.w.add(x.trim())); (h.by = h.by || []).push({ a, l, w: m.map(x => x.trim()) }); }
    }
  }
  T.I.audience('');
  const find = (list, k) => list.filter(e => e.keys.some(p => { const y = L.hit(p, k); if (y) used.add(p); return y; }));
  Object.keys(hits).sort().forEach(k => {
    const h = hits[k], f = find(FAM, k)[0], w = find(HOLD.list, k)[0], o = find(OK, k);
    const left = h.by.filter(x => !o.some(e => (!e.for || e.for === x.a) && (!e.words || x.w.every(y => new RegExp('^(?:' + e.words.join('|') + ')$', 'iu').test(y)))));
    const say = k + '（' + (T.from[k] || '?') + '）' + [...h.a].join(' / ') + '：' + [...h.w].slice(0, 6).join('、');
    const to = f ? f.wait : left.length ? (w ? w.pkg : '?') : '';
    if (LIST) console.log('    ' + (f ? '只给孩子 ' : left.length ? (w ? '等 ' + w.pkg + ' ' : '没登记 ') : '没问题 ') + say);
    if (to === '?') news.push(say + '（' + left[0].a + ' ' + left[0].l + '）'); else if (to) (held[to] = held[to] || []).push(k);
  });
  none(keys.length + ' 个键 × 七种语言 × 成年人、青少年：带这些词的 ' + Object.keys(hits).length + ' 个都有交代', news);
  Object.keys(held).sort().forEach(p => wait(p, held[p].length + ' 个键 13 岁以上还走得到：' + held[p].slice(0, 5).join('、') + (held[p].length > 5 ? '……' : '')));
  const no = [...FAM, ...OK, ...HOLD.list].filter(e => !e.why || !Array.isArray(e.keys) || !e.keys.length); none('名单里每一条都写了原因', no.map(e => JSON.stringify(e).slice(0, 80)));
  const stale = [...FAM, ...OK, ...HOLD.list].flatMap(e => e.keys).filter(p => !used.has(p)); if (stale.length) console.log('  · 名单里这些键已经不带词了，可以删：' + stale.join('、'));
};

// ---------- 2. 不许绕过：四个旧记号只有 who.js 能读 ----------
const OLD = [/\bsettings\.learner\b/, /\bteach\b[\w.()|&{}\s]{0,14}\.who\b/, /\bplace\b[\w.()|&{}\s]{0,14}\.who\b/, /\bfamily\b[\w.()|&{}\s]{0,14}\.who\b/];
const ALIAS = { 'placement.js': /\bP0\.who\b/, 'setup.js': /\bF\.who\b/, 'game.js': /\bF\.who\b/, 'teach/app.js': /\b(?:t|f|to|old)\.who\b/, 'teach/plan.js': /\bT\(\)\.who\b/, 'teach/start.js': /\bst\.who\b/ };   // 那几个文件里旧记号的小名
RUN[2] = () => {
  const got = {}; L.sources().filter(f => f !== 'who.js').forEach(f => { const s = L.code(L.read(f)).split('\n'); s.forEach((x, i) => { if (OLD.some(r => r.test(x)) || (ALIAS[f] && ALIAS[f].test(x))) (got[f] = got[f] || []).push(i + 1); }); });
  const more = Object.keys(got).filter(f => { const h = HOLD.flags.find(x => x.file === f); return got[f].length > (h ? h.n : 0); });
  none('除了 who.js 和等着改的，没有别处读 S.teach.who、S.settings.learner、place.who、family.who', more.map(f => f + ' 第 ' + got[f].join('、') + ' 行（登记的是 ' + ((HOLD.flags.find(x => x.file === f) || {}).n || 0) + ' 处）'));
  HOLD.flags.filter(h => got[h.file]).forEach(h => wait(h.pkg, h.file + ' 还有 ' + got[h.file].length + ' 处（第 ' + got[h.file].join('、') + ' 行）'));
};

// ---------- 3. for 不许漏 ----------
RUN[3] = () => {
  const good = v => WHO.FOR.includes(v), each = (what, pkg, list, id) => {
    const miss = list.filter(x => !good(x.for)); if (miss.length === list.length && pkg) return wait(pkg, what + ' ' + list.length + ' 个都还没写 for');
    none(what + ' ' + list.length + ' 个都写了 for（' + WHO.FOR.join(' / ') + '）', miss.map(x => (id ? id(x) : x.id) + '：' + x.for));
    return true;
  };
  const Q = mod('quests.js').list;
  if (each('委托', 'C1', Q)) none('小孩发的委托都是 young', Q.filter(q => q.kid !== (q.for === 'young')).map(q => q.id + '：' + q.for));
  each('聊天岛民', 'C1', mod('talk-npcs.js').list); each('别的课的聊天岛民', 'C1', mod('talk-courses.js').list);
  if (L.has('who-texts.js')) each('今天的话题', '', mod('who-texts.js').topics); else wait('A', '话题（who-texts.js）还没有');
  if (L.has('talk-scenes.js')) each('情景', '', mod('talk-scenes.js').list); else wait('C2', '情景（talk-scenes.js）还没有');
};

// ---------- 4. 提示词 ----------
const TURNS = [{ who: 'npc', text: 'Hello! What do you like?' }, { who: 'you', text: 'I like apples and I play with my dog.' }];
// 一份代码里，给这种人的全部提示词：{ 名字: 那段话 }。who 不给 = 老样子
function prompts(root, who) {
  const m = f => require(path.join(root, f)), C = m('talk-core.js'), N = m('talk-npcs.js').list, K = m('talk-courses.js'), Q = m('quests.js').list, out = {}, w = who ? { who } : {};
  const people = N.map(n => ['岛民 ' + n.id, n]).concat(K.list.map(n => ['岛民 ' + n.id, n]), Q.map(q => ['委托 ' + q.id, C.questNpc(q)]));
  people.forEach(([id, n]) => { for (const level of [undefined, 0, 3]) for (const ui of [undefined, 'zh', 'en', 'es']) out[id + ' ' + level + ' ' + ui] = C.instructions(n, 'Leo', Object.assign({ level, ui }, w)); });
  people.filter(x => [...x[0]].reduce((n, c) => n + c.charCodeAt(0), 0) % 6 === 0).forEach(([id, n]) => ['zh', 'en'].forEach(ui => { out['评语 ' + id + ' ' + ui] = JSON.stringify(C.evalBody(n, TURNS, Object.assign({ goal: 0, ui }, w))); }));
  return out;
}
// 给 13 岁以上的提示词里不该有的词；NPC 自己的人设里说到别人的，登记在 waiting.json 的 promptOk
const KIDWORD = /\b(kid|kids|child|children|parents?|mom|mum|dad|teachers?|students?|school (?:boy|girl)|pupil)\b/i;
// 哪一份提示词里都不许有的（2026-12-25 美国上架，handoff/legal/us）：他几岁、老师。只看我们自己写的那些话——
// 这一课的目标、步骤、示范句、开场白、有用的词是课程内容（「The teacher is …」是要学的句子），先拿掉再查；人设不能有例外
const AGEWORD = /\b(?:child(?:ren)?|teen\w*|adults?|grown-?ups?|teachers?|\d+-year-olds?|years? old|junior high)\b|岁|初一|初中|青少年|成年|老师/i;
const lessonOut = (t, n) => {
  const g = (Array.isArray(n.goals) && n.goals.length ? n.goals : [n]).concat(n), cut = new Set([n.goal, n.goalZh, n.opener, n.judge].concat(n.words || []));
  g.forEach(x => { [x.goal, x.goalZh, x.opener].forEach(v => cut.add(v)); (x.steps || []).forEach(s => [s[0], s[1], s[2] && s[2].en ? s[2].en : s[2]].forEach(v => cut.add(v))); });
  const all = new Set(); cut.forEach(v => { if (typeof v === 'string') { all.add(v); all.add(v.trim()); all.add(CORE.older(v)); all.add(JSON.stringify(v).slice(1, -1)); } });
  [...all].filter(v => v && AGEWORD.test(v)).sort((a, b) => b.length - a.length).forEach(v => { t = t.split(v).join(' '); });
  return t;
};
function agePrompts(a) {   // [名字, 那段话, 岛民]：人设、评语、打勾；没有岛民的（翻译、点评、出题）第三个是 null
  const C = CORE, S = mod('talk-scenes.js'), out = [], T2 = TURNS;
  const add = (id, n) => {
    for (const level of [undefined, 0, 2, 5]) for (const ui of ['zh', 'en']) out.push([id + ' ' + level + ' ' + ui, C.instructions(n, 'Leo', { level, ui, who: a }), n]);
    for (const ui of ['zh', 'en']) { out.push(['评语 ' + id + ' ' + ui, C.evalBody(n, T2, { goal: 0, ui, who: a }).messages.map(m => m.content).join('\n'), n]); const s = C.stepsBody(n, 0, T2, ui, a); if (s) out.push(['打勾 ' + id + ' ' + ui, s.messages.map(m => m.content).join('\n'), n]); }
  };
  mod('talk-npcs.js').list.concat(mod('talk-courses.js').list).forEach(n => add('岛民 ' + n.id, n)); mod('quests.js').list.forEach(q => add('委托 ' + q.id, C.questNpc(q)));
  [{ name: 'Ann', g: 'f', role: 'a baker', island: 'Crayon Island' }, { name: 'Leo', kid: 1, role: 'a villager', island: 'Crayon Island' }].forEach((d, i) => ['', 'es', 'ja', 'zh'].forEach(lang => add('路人 ' + i + ' ' + lang, C.personNpc(Object.assign({ lang }, d)))));
  for (const id of S.ids(a)) for (const lang of ['', 'es', 'ja', 'zh']) if (S.langOf(lang)) { const n = S.npc(id, { lang, picks: S.pick(id, () => 0.3, null), who: a, me: 'Leo' }); if (n) add('情景 ' + id + ' ' + lang, n); }
  for (const lang of ['', 'es', 'ja', 'zh']) for (const ui of ['zh', 'en']) {
    const put = (k, b) => { if (b) out.push([k + ' ' + lang + ' ' + ui, b.messages.map(m => m.content).join('\n'), null]); };
    put('点评', C.tipBody('a cat', 'a hat', ui, lang, a)); put('翻译', C.zhBody('hello', { lang, ui, who: a }));
    for (let band = 0; band < C.GEN_BANDS; band++) put('出题 ' + band, C.genBody({ lang: lang || 'en', ui, band, dlg: 1, focus: [{ t: 'cat', m: 'x' }], who: a }));
  }
  return out;
}
RUN[4] = () => {
  const was = prompts(L.ROOT), kid = prompts(L.ROOT, 'child'), n = Object.keys(was).length;
  none('孩子：who=child 和不带 who，' + n + ' 段提示词逐字一样', Object.keys(was).filter(k => was[k] !== kid[k]));
  for (const a of ['teen', 'adult']) {
    const p = prompts(L.ROOT, a), same = Object.keys(p).filter(k => /^(岛民|委托)/.test(k) && p[k] === was[k]).length;
    if (same === Object.keys(p).filter(k => /^(岛民|委托)/.test(k)).length) { wait('C1', a + ' 的提示词还和孩子一样（talk-core.js 不认 who）'); continue; }
    const T = {}; mod('talk-npcs.js').list.concat(mod('talk-courses.js').list).forEach(x => { T['岛民 ' + x.id] = x; }); mod('quests.js').list.forEach(q => { T['委托 ' + q.id] = q; });
    const W = grown(a), mine = Object.keys(p).filter(k => { const b = k.split(' ').slice(0, 2).join(' '), x = T[b]; return x && !x.book && W.ok(x.for || 'all') && W.canTalkTo(x, /^委托/.test(k) ? 'quest' : 'list') && !(HOLD.promptOk || []).some(o => L.hit(o.id, b.split(' ')[1])); });
    const aged = agePrompts(a); none(a + '：全部 ' + aged.length + ' 段提示词（人设、评语、打勾、点评、翻译、出题）里没有几岁、大人小孩、老师', aged.map(([k, t, n]) => [k, n ? lessonOut(t, n) : t]).filter(([, t]) => AGEWORD.test(t)).map(([k, t]) => k + '：…' + t.slice(Math.max(0, AGEWORD.exec(t).index - 40), AGEWORD.exec(t).index + 30).replace(/\n/g, ' ')));
    const mine2 = aged.filter(([k, , n]) => n && !/^(?:评语|打勾)/.test(k));
    none(a + '：每个人设都写着「你是 AI，在扮演」', mine2.filter(([, t]) => !/^You are an AI playing a character/.test(t)).map(([k]) => k));
    none(a + '：人设和开场白里没有「想你」「别走」「替我保密」', [...new Map(mine2.map(([k, , n]) => [k.split(' ').slice(0, 2).join(' '), CORE.asRole(n.persona) + ' ' + CORE.older(n.opener)]))].filter(([, t]) => /\b(?:miss(?:ed)? you|love you|don'?t (?:go|leave)|keep (?:it|this) (?:a )?secret|lonely)\b/i.test(t)).map(([k, t]) => k + '：…' + (/.{0,40}(?:miss(?:ed)? you|love you|don'?t (?:go|leave)|keep (?:it|this) (?:a )?secret|lonely).{0,20}/i.exec(t) || [''])[0]));
    none(a + '：能聊的岛民和委托，提示词里没有 kid、parent、teacher、student', mine.filter(k => KIDWORD.test(p[k])).map(k => k + '：' + p[k].match(KIDWORD)[0]));
  }
  if (holder('tests/talk-who.test.js')) wait('C1', 'tests/talk-who.test.js 还没写（打勾、检测、出题、记住的事的提示词在那里比）');
};
function grown(a) { const box = mod('tests/who-kit.js').box(a), W = WHO.make({ DEX: { sales: true }, EchoTeach: { on: true }, localStorage: { getItem: k => (k === WHO.KEY ? box : null), setItem() {}, removeItem() {}, key: () => null, length: 0 } }); if (W.aud() !== a) throw new Error('假手机没设成 ' + a + '：' + W.aud()); return W; }   // 假手机：上面的人是 a

// ---------- 5. 课 ----------
RUN[5] = () => {
  const P = JSON.parse(L.read('tools/teach/spine.json')), W = L.json('words.json').lesson, n = P.units.reduce((a, u) => a + u.lessons.length, 0);
  ok('计划里是 65 节（现在 ' + n + '）', n === 65);
  for (const l of ['en', 'es', 'ja', 'zh']) {
    const f = 'tools/teach/lang/' + l + '/adult.json', r = new RegExp(W[l].join('|'), 'iu');
    if (!L.has(f)) { ok(f + ' 在', false); continue; }
    const A = JSON.parse(L.read(f)), txt = JSON.stringify(A.lines || []) + JSON.stringify(A.who || {});
    none(l + '：给成年人写的 ' + (A.lines || []).length + ' 句里没有「我去上学」「我十二岁」和酒', (A.lines || []).concat(Object.values(A.who || {}).flatMap(w => Object.values(w.say || {}))).map(x => (typeof x === 'string' ? x : x.t) || '').filter(t => r.test(t)));
    const g = {}; new Function('window', L.read('teach/data/' + l + '.js'))(g); const D = g.TEACH_DATA[l];
    if (!D.adult) { ok('teach/data/' + l + '.js 里有 adult（node tools/teach/build.js ' + l + '）', false); continue; }
    if (!txt) continue;
    const C = mod('teach/course.js'); if (!C.wrap || C.wrap.length < 2) { ok('teach/course.js 的 wrap(data, aud) 分人', false); continue; }
    const bare = Object.assign({}, D); delete bare.adult; const list = (d, a) => { const w = C.wrap(d, a); return JSON.stringify([w.lessons, w.order, w.D || w.data || '']); };
    const now = Object.assign({}, C.wrap(D, 'adult').data.lines); ok(l + '：成年人那一版真的换了句子，藏掉的不会抽到', Object.keys(D.adult.lines).every(id => now[id]) && D.adult.hide.length > 0 && D.adult.hide.every(id => !now[id] || now[id].role === 'talk'));
    ok(l + '：课程数据里没有啤酒红酒', !/"drink\.(?:beer|wine)"/.test(L.read('teach/data/' + l + '.js')));
    ok(l + '：孩子的课带不带 adult 逐字一样', list(bare, 'child') === list(D, 'child') && list(bare) === list(D));
  }
  const F = L.json('for-everyone.json').course.filter(x => /^spine/.test(x.id)), off = [], MZ = {}; ['en', 'es', 'ja'].forEach(l => { const g = {}; new Function('window', L.read('teach/data/mean-' + l + '-zh.js'))(g); MZ[l] = g.TEACH_MEAN[l].zh; });
  F.forEach(x => { const u = +x.id.split('.')[2]; if (P.units[u].title.zh !== x.to) off.push(x.id + '：' + P.units[u].title.zh); Object.keys(MZ).forEach(l => { if (MZ[l]['title.' + u] !== x.to) off.push('mean-' + l + '-zh ' + x.id + '：' + MZ[l]['title.' + u]); }); });
  none('六个岛名换好了，打包出来的也是', off);
  ok('tests/teach-adult.test.js 真的在跑（四门 65 节都够数、抽 1,000 句、两版答案都判对）', !holder('tests/teach-adult.test.js'));
};

// ---------- 6. 剧情 ----------
RUN[6] = () => {
  const E = mod('isles/w-who.js');
  if (E.shell) wait('E', 'isles/w-who.js 还是空壳（两版剧情的标记、给的东西、招牌和名字牌）');
  else { if (typeof E.check === 'function') none('isles/w-who.js 自己查过', E.check()); ok('tests/who-story.test.js 真的在跑（两版各走一遍，标记、给的东西一样）', !holder('tests/who-story.test.js')); }
};

// ---------- 7. 字 ----------
RUN[7] = () => {
  if (!L.has('who-texts.js')) return wait('A', 'who-texts.js 还没有');
  const W = mod('who-texts.js'), T = L.texts(), I = T.I; none('who-texts.js ' + W.rows.length + ' 条、七种语言都写齐，{空} 都在', W.check());
  const own = new Set(T.keys), at = T.keys.filter(k => k.includes('@')), sig = (k, l) => { const s = new Set(); L.strs(I.raw(k, l)).forEach(x => (x.match(/\{\w+\}/g) || []).forEach(y => s.add(y))); return s; };
  none('@ 版的后缀没写错、原来那个键都在', at.filter(k => !/^[\w.\-]+@(adult|teen|open)$/.test(k) || !own.has(k.split('@')[0])));
  none('原来有 .c 版的（学别的语言时用），@ 版也有', at.filter(k => { const [b, a] = k.split('@'); return !b.endsWith('.c') && own.has(b + '.c') && !own.has(b + '.c@' + a); }));
  none('@ 版没有多出原句没有的 {空}', at.flatMap(k => T.L.filter(l => { const b = sig(k.split('@')[0], l); return [...sig(k, l)].some(x => !b.has(x)); }).map(l => k + ' ' + l)));
  none('@ 版七种语言都有自己的字，不会掉回英文', at.flatMap(k => T.L.filter(l => !I.keys(l).includes(k)).map(l => k + ' ' + l)));
};

// ---------- 8. 五个门 ----------
// 他自己介绍的那一句（给 AI 看的英文）里说的是小孩：几岁（没到 18）、a … boy / girl。who.js 的 isKid() 不看这一句，所以拿来对：只在这里说自己是小孩的，它一定要认得出（小花 13 岁漏过一次）
const FIRST = p => String(p.persona || p.role || p.is || '').split(/[.!?](?:\s|$)/)[0];
const youngText = p => { const s = FIRST(p), m = /\b(\d+)[- ]years?[- ]old/i.exec(s); return m ? +m[1] < 18 : /^(?:You are |[\p{L}' ]+ is )?(?:[\p{L}' .]+, )?an? (?:[\p{L}-]+,? ){0,4}(?:boy|girl|child|kid|teenager|schoolboy|schoolgirl|toddler)\b/iu.test(s); };
RUN[8] = () => {
  const S = JSON.parse(L.read('tools/teach/spine.json')), A = grown('adult'), T = grown('teen'), kids = [], people = [];
  const put = (name, p, kid) => (kid ? kids : people).push([name, p]);
  S.units.forEach((u, z) => Object.keys(u.cast).forEach(k => { const c = u.cast[k]; put(z + ' 岛课里的 ' + c.name, { look: c.look, role: c.is, g: c.g }, /^(?:kid|boy|girl|student)/i.test(c.look) || /^an? (?:little |small |young )?(?:boy|girl|student|kid|child)\b/i.test(c.is || '')); }));
  mod('talk-npcs.js').list.concat(mod('talk-courses.js').list).forEach(n => put('岛民 ' + n.id, n, !!n.kid || /^(?:kid|boy|girl|student)/i.test(n.look || '') || ['kai', 'lily'].includes(n.id) || youngText(n)));
  mod('quests.js').list.forEach(q => put('委托 ' + q.id, q, !!q.kid || youngText(q)));
  if (LIST) kids.forEach(([n]) => console.log('    小孩 ' + n));
  const say = mod('talk-npcs.js').list.concat(mod('talk-courses.js').list, mod('quests.js').list).filter(youngText); none('介绍自己是小孩的 ' + say.length + ' 个，who.js 都认得出', (say.length > 10 ? [] : ['只认出 ' + say.length + ' 个，认的办法坏了']).concat(say.filter(p => !A.isKid(p)).map(p => p.id + '（' + p.look + '）：' + FIRST(p).slice(0, 90))));
  none('成年人：' + kids.length + ' 个小孩，五个门都不让聊', kids.flatMap(([n, p]) => WHO.DOORS.filter(d => A.canTalkTo(p, d)).map(d => n + ' ' + d)));
  none('青少年：名单和话题里没有小孩', kids.flatMap(([n, p]) => ['list', 'topic'].filter(d => T.canTalkTo(p, d)).map(d => n + ' ' + d)));
  none('成年人：' + people.length + ' 个大人都能聊', people.flatMap(([n, p]) => WHO.DOORS.filter(d => !A.canTalkTo(p, d)).map(d => n + ' ' + d)));
  const none2 = S.units.map((u, z) => (Object.values(u.cast).some(c => !A.isKid({ look: c.look, role: c.is })) ? '' : z + ' 岛')).filter(Boolean); none('每座岛都有大人可以换上来', none2);
  const at = d => L.sources().filter(f => new RegExp("canTalkTo\\([^;\\n]*'" + d + "'\\s*\\)").test(L.read(f)));
  const NEED = { list: 'C1', use: 'C1', topic: 'C1', quest: 'C1', map: 'E' }, left = {}; WHO.DOORS.forEach(d => { if (!at(d).length) (left[NEED[d]] = left[NEED[d]] || []).push(d); });
  Object.keys(left).forEach(p => wait(p, '还没问 EchoWho.canTalkTo 的门：' + left[p].join('、'))); if (!Object.keys(left).length) ok('五个门都问了 EchoWho.canTalkTo', true);
};

// ---------- 9. 情景 ----------
RUN[9] = () => {
  if (!L.has('talk-scenes.js')) return wait('C2', 'talk-scenes.js 还没有');
  const S = mod('talk-scenes.js'); none('13 岁以下一件也看不到', S.list.filter(s => ['child', '', undefined, null, 'x'].some(w => S.can(s.id, w))).map(s => s.id));
  none('青少年只看得到 open 的，成年人都看得到', S.list.filter(s => !!S.can(s.id, 'teen') !== (s.for === 'open') || !S.can(s.id, 'adult')).map(s => s.id));
  if (L.has('tools/scenes/check.js')) { const r = cp.spawnSync(process.execPath, [path.join(L.ROOT, 'tools/scenes/check.js')], { encoding: 'utf8' }); ok('三个目标 × 学完哪课：用到的话都学过，价钱都在学过的数以内（tools/scenes/check.js）', r.status === 0, String(r.stdout || r.stderr || '').trim().split('\n').slice(-6)); } else wait('C2', 'tools/scenes/check.js 还没有');
  if (holder('tests/scenes.test.js')) wait('C2', 'tests/scenes.test.js 还没写');
  if (mod('talk-scenes-ui.js').shell) wait('C2', 'talk-scenes-ui.js 还是空壳（首页那张卡、情景的几页）');
  if (!/\bSCENES\.(pick|npc)\(/.test(L.read('cloud/src/talk.js'))) wait('C1', '服务器还不认情景的编号（cloud/src/talk.js）');
};

// ---------- 和另一份代码比孩子看到的 ----------
function against(dir) {
  const root = path.resolve(dir), F = L.json('for-everyone.json'), skip = new Set(F.texts.map(x => x.key));
  console.log('和 ' + root + ' 比（孩子看到的）');
  const a = prompts(root), b = prompts(L.ROOT, 'child'), fix = s => F.lines.concat(F.zhOnly.map(x => ({ now: x.now, en: x.to }))).reduce((t, x) => t.split(x.now).join(x.en), s);
  none('提示词：' + Object.keys(a).length + ' 段逐字一样', Object.keys(a).filter(k => k in b && fix(a[k]) !== fix(b[k])).concat(Object.keys(a).filter(k => !(k in b)).map(k => k + '（没有了）')));
  const T = L.texts(root), N = L.texts(), diff = []; T.I.audience && T.I.audience(''); N.I.audience('');
  T.keys.filter(k => !k.includes('@') && !skip.has(k)).forEach(k => T.L.forEach(l => { const x = JSON.stringify(T.I.raw(k, l)), y = JSON.stringify(N.I.raw(k, l)); if (fix(x || '') !== fix(y || '')) diff.push(k + ' ' + l + '：' + String(x).slice(0, 60) + ' → ' + String(y).slice(0, 60)); }));
  none('界面的字：' + T.keys.length + ' 个键 × 七种语言，除了大家都改的那张单子，都一样', diff);
}

if (val('against')) against(val('against'));
else Object.keys(NAMES).filter(k => !ONLY || ONLY.includes(k)).forEach(k => { console.log(k + ' ' + NAMES[k]); try { RUN[k](); } catch (e) { bad++; console.log('  ✗ 跑到一半出错：' + (e && e.stack || e).toString().split('\n').slice(0, 4).join('\n      ')); } });
const W = Object.keys(waits), n = W.reduce((a, k) => a + waits[k], 0);
if (STRICT) bad += n;
console.log('\n按人分流的检查：' + (bad ? bad + ' 项没过' : '没有没过的') + (n ? '；还有 ' + n + ' 样在等别的包（' + W.sort().map(k => k + ' ' + waits[k]).join('、') + '）' : ''));
process.exit(bad ? 1 : 0);
