// 剧情里带空的句子（「You stepped on {x}」「Walk on {color}」这种）在另外五种界面语言里读起来对不对（2026-12-22）
// 岛上真会说的整句一句一句拼出来（空里填什么从源文件里现拿，不抄第二份），看三件事：
//   1. 四种语言（es / pt / id / ja）都有意思，里面没有剩下的英文词；繁体不出现「{…}」、拿到的是自己那句
//   2. 每一句对上的是自己的模板，不会被别的更短的模板抢走（「Oops! {x}」以前抢了脚印、乐器那几句）
//   3. 台词表里的每一句、每个模板都有意思；没有列进来的新模板会报出来；学别的语言时「英语」都换掉了
// 运行：node tests/i18n-filled.test.js
'use strict';
const fs = require('fs'), path = require('path'), vm = require('vm');
const ROOT = path.join(__dirname, '..'), R = f => path.join(ROOT, f), read = f => fs.readFileSync(R(f), 'utf8').replace(/\r/g, '');
let fail = 0;
const check = (ok, name, x) => { if (ok) console.log('✓ ' + name); else { fail++; console.log('✗ ' + name + (x !== undefined ? '  ' + JSON.stringify(x, null, 1).slice(0, 3000) : '')); } };
const FOUR = ['es', 'pt', 'id', 'ja'], FIVE = FOUR.concat('zh-Hant');

// ---------- 空里会填什么：从源文件里拿 ----------
// const 名字 = [ … ] / { … }：找到配对的括号，纯数据才拿得出来
function grab(file, name) {
  const src = read(file), at = src.search(new RegExp('const ' + name + ' = [\\[{]'));
  if (at < 0) throw new Error(file + ' 里没有 const ' + name + ' 了：这个测试要跟着改');
  let i = src.indexOf('=', at) + 2, d = 0, q = null; const a = i;
  for (; i < src.length; i++) {
    const c = src[i];
    if (q) { if (c === '\\') i++; else if (c === q) q = null; continue; }
    if (c === '"' || c === "'" || c === '`') { q = c; continue; }
    if (c === '/' && src[i + 1] === '/') { i = src.indexOf('\n', i); continue; }
    if ('[{('.includes(c)) d++; else if (']})'.includes(c) && !--d) break;
  }
  return vm.runInNewContext('(' + src.slice(a, i + 1) + ')', {});
}
const A = 'isles/a-hello-crayon.js', B = 'isles/b-farm-school-lab.js', C = 'isles/c-circus-clock-party.js', D = 'isles/d-jungle-city-sports.js', E = 'isles/e-snow-ruins-league.js';
const win = global.window = global; win.ECHO_EDITION = 'sales';
win.addEventListener = win.addEventListener || (() => { });
win.document = win.document || { addEventListener() { }, createElement: () => ({ style: {}, setAttribute() { }, appendChild() { } }), head: { appendChild() { } } };
const I = require('../i18n.js');
require('../dex.js'); const MG = require('../monsters.js') || win.MonsterGame;
const LINES = JSON.parse(read('tools/course/lines-src.json'));
const terms = k => LINES.terms[k].map(t => t.en);

// REAL：[ 英语整句, 台词表里的模板, [填进空里、不能原样剩在意思里的英文词] ]
const REAL = [], add = (en, tpl, ...w) => REAL.push([en, tpl, w]);
const cap = s => s[0].toUpperCase() + s.slice(1), low = s => s.toLowerCase(), an = s => (/^[aeiou]/i.test(s) ? 'an ' : 'a ') + s;
grab(A, 'GREET').forEach(g => add(g.en + ' Squawk!', '{x1} Squawk!', 'Good', 'Squawk'));
grab(A, 'ZONES').forEach(z => {
  add('Listen again: ' + z.en, 'Listen again: {x1}', 'Walk', z.name);
  add('Oops! ' + z.en, 'Oops! {x1}', 'Oops', 'Walk', z.name);
  add('Great! You walked on ' + low(z.name) + '! The gate is open!', 'Great! You walked on {x1}! The gate is open!', z.name);
});
add('Listen again: ' + grab(D, 'LOST')[0], 'Listen again: {x1}', 'small', 'tail', 'whiskers');
Object.values(grab(B, 'FAM2')).forEach(f => { add("Excuse me. Are you Tim's " + f.en + '?', "Excuse me. Are you Tim's {x1}?", f.en); add('Tim said: "' + f.desc[0] + '"', 'Tim said: "{x1}"', 'My', 'has', 'loves'); });
Object.values(grab(B, 'G2')).forEach(f => add('Are you the ' + f.en + '?', 'Are you the {x1}?', ...f.en.split(' ')));
grab(B, 'ORD').forEach(o => add('Which book is ' + o[0] + '?', 'Which book is {x1}?', o[0], 'book'));
Object.values(grab(C, 'NOTE5')).forEach(n => add('Oops! That is the ' + n[0] + '. Back to the start!', 'Oops! That is the {x1}. Back to the start!', ...(n[0].length > 3 ? [n[0]] : []), 'Oops', 'start'));
Object.keys(grab(C, 'RISE')).forEach(k => { add('When does the ' + k + ' get up?', 'When does the {x1} get up?', k); add('Ding! The bell for the ' + k + ' is set.', 'Ding! The bell for the {x1} is set.', k, 'bell'); });
Object.values(grab(C, 'BOX7')).forEach(d => add('Surprise! My birthday is on ' + d + ". Let's battle!", "Surprise! My birthday is on {x1}. Let's battle!", d, d.split(' ')[0], d.split(' ')[1]));
Object.values(grab(D, 'PAW')).forEach(p => add('Oops! These are ' + p[2] + ' prints. Back to the start!', 'Oops! These are {x1} prints. Back to the start!', p[2], 'Oops', 'prints'));
[1, 2].forEach(n => add('Good job, Junior Officer! ' + n + ' more to go.', 'Good job, Junior Officer! {x1} more to go.', 'Junior', 'more'));
const CLUES = /const CLUES = '([^']+)'/.exec(read(D))[1], miss = [...read(D).matchAll(/miss: \[(?:"([^"]+)"|'([^']+)')/g)].map(m => m[1] || m[2]);
check(miss.length === 3, '认错人的那三句还在（' + miss.length + '）');
add('Listen to the clues. ' + CLUES, 'Listen to the clues. {x1}', 'wearing', 'clues');
add('The spy is near the fountain. Listen: ' + CLUES, 'The spy is near the fountain. Listen: {x1}', 'wearing', 'spy');
add(CLUES, null, 'wearing', 'glasses');
miss.forEach(s => add(s + ' Listen to the clues again.', '{x1} Listen to the clues again.', 'glasses', 'cap', 'bag', 'clues'));
Object.values(grab(D, 'FOOD')).forEach(f => {
  if (f[2]) [1, 2, 3].forEach(n => add('Yummy! ' + f[0] + ' The ' + f[1] + ' is healthy food! (' + n + '/3)', 'Yummy! {x1} The {x2} is healthy food! ({x3}/3)', f[1], 'healthy'));
  else add('Oh no! ' + f[0] + ' ' + cap(f[1]) + ' is junk food! Back to the start!', 'Oh no! {x1} {x2}{x3} is junk food! Back to the start!', f[1], 'junk');
});
const WX = grab(E, 'WX');
grab(E, 'SEQ').forEach((k, i) => {
  add(WX[k][1] + '! Beep!', '{x1}! Beep!', k, 'Beep');
  add(WX[k][1] + '! The ' + k + ' light is on. A gate opened!', '{x1}! The {x2} light is on. A gate opened!', k, 'light');
  add('Button ' + (i + 1) + ' of 3. Which weather?', 'Button {x1} of 3. Which weather?', 'Button', 'weather');
});
[...new Set(Object.values(grab(E, 'G11')))].forEach(k => add('This is the ' + k.toUpperCase() + ' switch. Turn it on?', 'This is the {x1} switch. Turn it on?', k, 'switch'));
grab(E, 'MEM_PAIRS').forEach(p => add("It's a pair: " + p[0] + '!', null, 'pair'));   // 配对的那个英文词就是要学的，留着
[...read('setup.js').matchAll(/call: '(\w+)'/g)].map(m => m[1]).forEach(w => add('I love you, ' + w + '!', 'I love you, {x1}!', w, 'love'));
['Professor Echo', 'Orion'].forEach(w => add('Ring, ring! ' + w + ' is calling!', 'Ring, ring! {who} is calling!', 'Professor', 'calling'));
['fire', 'water', 'grass', 'electric'].forEach(t => add('Drumlion is a ' + t + ' monster. Will you take it?', '{mon} is a {type} monster. Will you take it?', t));
terms('crystal').forEach(c => { add('Team Hush took our ' + c + '!', 'Team Hush took our {crystal}!', 'Crystal'); add('You got the ' + c + ' back!', 'You got the {crystal} back!', 'Crystal'); });
['Say Hello!', 'My Crayon Box', "We're Family", 'Keep Tidy'].forEach(w => add('Without the crystal, people forget the words of ' + w.replace(/[!?]/g, '') + '.', 'Without the crystal, people forget the words of {text}.', 'crystal', w.replace(/[!?]/g, '')));
terms('item').forEach(n => {
  add('You found ' + an(n) + '!', /^[aeiou]/i.test(n) ? 'You found an {item}!' : 'You found a {item}!', n);
  add('You found a hidden ' + n + '!', 'You found a hidden {item}!', n, 'hidden');
  add('You got ' + n + '!', 'You got {item}!', n);
});
terms('skill').forEach(n => { add('You need more badges to use ' + n + '.', 'You need more badges to use {skill}.', n); add('None of your monsters can use ' + n + '.', 'None of your monsters can use {skill}.', n); });
[1, 2, 3, 4].forEach(n => add('The statue lights up! (' + n + '/4)', 'The statue lights up! ({n}/4)', 'statue'));
[1, 8].forEach(n => add('Come back after you beat Unit ' + n + '!', 'Come back after you beat Unit {n}!', 'beat'));
// 不用查的模板：空里是要说的英语答案 / 怪兽的英文名和招式名（本来就写英文），或者每张地图都写了自己的话、用不上默认那句
const SKIP = {
  'Hmm, not quite. You can say: "{text}"': '英语答案', 'It is "{text}". Say it again next time!': '英语答案', 'Hmm, listen again. You can say: "{x1}"': '英语答案',
  '{mon}, use {move}!': '跟着说的英语', '{mon} can learn {move} now!': '跟着说的英语', '{mon}, learn {move}': '跟着说的英语', '{mon}, learn {move}!': '跟着说的英语',
  '{mon} has grown up! Say hello to {mon2}!': '怪兽的英文名', "{x1} = {x2}. It's a pair!": '中文、繁体界面才有；别的界面是「It’s a pair: went!」',
  'Here you are. A {item}.': '只念不显示', 'Here you are. {n} {item}s.': '只念不显示',
  'Welcome to {place}!': '默认的话', 'Route {n}. North: {place2}.': '默认的话', '{place2} is just ahead!': '默认的话', "Hi! I'm {who}. Let's have a monster battle!": '默认的话',
};

// ---------- 译文 ----------
for (const l of FIVE) { require('../i18n/' + l + '.js')(I); require('../i18n/story-' + l + '.js')(I); }
// 两种语言里本来就这么写的词（不算剩下的英文）
const SAME = { es: ['piano', 'koala', 'panda', 'banana', 'Sol'], pt: ['piano', 'panda', 'zebra', 'banana', 'Sol'], id: ['drum', 'piano', 'koala', 'panda', 'zebra', 'penguin', 'hamburger'], ja: [] };
const esc = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), has = (v, w) => new RegExp('(^|[^\\p{L}\\d])' + esc(w) + '($|[^\\p{L}\\d])', 'iu').test(v);
// 英语里最常见、这几门语言里没有的小词：剩一个就说明有一段没翻
const EN = /(^|[^\p{L}“「])(the|is|are|you|your|of|with|have|she|his|they|walk|listen|again|back|good|start|gate)(?=$|[^\p{L}”」])/iu;
for (const l of FOUR) {
  const none = [], left = [];
  for (const [en, , words] of REAL) {
    const v = I.line(en, { ui: l });
    if (v == null) { none.push(en); continue; }
    const bad = words.filter(w => !SAME[l].some(x => x.toLowerCase() === w.toLowerCase()) && has(v, w));
    if (bad.length || EN.test(v) || /\{\w+\}|\{…\}/.test(v)) left.push([en, v]);
  }
  check(!none.length, l + '：岛上真会说的 ' + REAL.length + ' 句都有意思', none);
  check(!left.length, l + '：意思里没有剩下的英文词', left);
}
{
  const bad = REAL.map(([en]) => [en, I.line(en, { ui: 'zh-Hant' })]).filter(([, v]) => v != null && (/\{/.test(v) || EN.test(v)));
  check(!bad.length, 'zh-Hant：没有「{…}」、没有英文（没翻的走简体转繁体）', bad);
}

// ---------- 对上的是不是自己那句 ----------
// 每门语言的键照样放进一门假语言，译文换成记号「键」：看真句子落在哪个键上。落在整句、自己的模板、或者比自己的模板更细的模板上才对
const L = require('../tools/i18n/lib.js'), rx = k => new RegExp('^' + k.split(/\{\w+\}/).map(esc).join('.+') + '$');
const KEYS = {};
for (const l of FIVE) {
  const T = KEYS[l] = L.load(l, true).t, s = {};
  Object.keys(T).forEach((k, i) => { s[k] = '#' + i + (/\{…\}/.test(T[k]) ? '{…}' : ''); });
  const ks = Object.keys(T), f = 'x-' + l; I.put(f, { s });
  const bad = [];
  for (const [en, tpl] of REAL) {
    const v = I.line(en, { ui: f }); if (v == null) continue;
    const hit = ks[+v.slice(1)];
    if (hit !== en && !(tpl && (hit === tpl || (/\{/.test(hit) && rx(tpl).test(hit))))) bad.push([en, '对成了', hit]);
  }
  check(!bad.length, l + '：每一句对上的都是自己的模板', bad);
}

// ---------- 台词表 ----------
const seen = new Set(REAL.map(r => r[1]));
const lost = LINES.templates.map(t => t.en).filter(k => /\{(?!name|rival|mon\})\w+\}/.test(k) && !seen.has(k) && !SKIP[k]);
check(!lost.length, '台词表里带空的模板这里都查到了（新加的模板：把真会填的词加进 REAL）', lost);
for (const l of FOUR) {
  const no = LINES.lines.map(x => x.en).filter(en => I.line(en, { ui: l }) == null).concat(LINES.templates.map(t => t.en).filter(k => !(k in KEYS[l])));
  check(!no.length, l + '：台词表里每一句、每个模板都有意思（少一句，那一段对话的意思就全不显示）', no);
}

// 繁体：短模板（「Welcome to {place}!」「Ring, ring! {who} is calling!」）会把没翻的整句抢走，空里剩下整段英文。
// 中文原文里没有拉丁字母的，繁体也不能有；中文里本来就写着的（人名 Sam、按键 A、怪兽名 Owlet）留着。空的记号 {name} 不算
{
  const lat = s => /[A-Za-z]/.test(s.replace(/\{\w+\}/g, '')), call = ['Professor Echo', 'Orion'].map(w => ({ en: 'Ring, ring! ' + w + ' is calling!', zh: '（打来电话的人，story.js 里拼出来的）' }));
  const all = LINES.lines.concat(LINES.templates, call).filter(x => x.zh && !lat(x.zh));
  const bad = all.map(x => [x.en, I.line(x.en, { ui: 'zh-Hant' })]).filter(([, v]) => v != null && lat(v));
  check(!bad.length, 'zh-Hant：中文里没有英文的 ' + all.length + ' 句，繁体里也没有', bad);
}
// 葡语：口语的「pra」= para 或者 para a。改成「para」时，阴性名词前面的冠词 a 不能丢（「vai para a Ilha…」；「para casa」回家、「para sua…」本来就没有）
const strsOf = l => [L.load(l).t, L.load(l, true).t].flatMap(T => Object.keys(T).flatMap(k => L.strs(T[k]).map(v => [k, v])));
{
  const bad = strsOf('pt').filter(([, v]) => /\bpara (ilha|trilha|casa dos|casa ao|aula|festa|escola|praia|tenda|cidade|selva|esquerda|direita|linha|escada|equipe|lua|viagem|pessoa|próxima)\b/i.test(v));
  check(!bad.length, 'pt：「para」后面的阴性名词没有丢冠词 a', bad);
}
// 鹦鹉船长 Polly 是女的（盖尔船长是男的，不动）；挑战馆里水手说的「船长在等你」也是说她
{
  const bad = ['es', 'pt'].flatMap(l => strsOf(l).filter(([k, v]) => /capit(án|ão) Polly/i.test(v) || (k === 'Good job! The captain is waiting.' && !/capitana|capitã(?!o)/i.test(v))).map(x => [l, ...x]));
  check(!bad.length, 'es、pt：鹦鹉船长 Polly 写成女的', bad);
}

// ---------- 学别的语言时 ----------
{
  const NAME = { es: /ingl[eé]s/i, pt: /ingl[eê]s/i, id: /bahasa Inggris/i, ja: /英語/ }, all = LINES.lines.map(x => x.en).concat(LINES.templates.map(t => t.en.replace(/\{\w+\}/g, 'Orion'))).filter(en => /English/.test(en));
  for (const l of FOUR) {
    const to = l === 'ja' ? 'es' : 'ja', bad = [];
    for (const en of all) { const a = I.line(en, { ui: l }), b = I.line(en, { ui: l, lang: to }); if (!b || NAME[l].test(b) || a === b) bad.push([en, b]); }
    check(!bad.length, l + '：学别的语言时，' + all.length + ' 句里的「英语」都换成那门语言', bad);
  }
}
// 讲英语过去式的五句：学英语时引号里是英文原词，学别的语言时没有英文
for (const l of FOUR) {
  const c = Object.keys(KEYS[l]).filter(k => k.endsWith('|c')).map(k => k.slice(0, -2));
  const bad = c.filter(en => { const w = en.match(/\b(went|ate|battled|stopped)\b/i)[0]; return !has(I.line(en, { ui: l, lang: 'en' }) || '', w) || has(I.line(en, { ui: l, lang: 'zh' }) || w, w); });
  check(c.length === 5 && !bad.length, l + '：讲过去式的 5 句，学英语留英文原词、学别的语言不留', [c.length, bad]);
}
// ---------- 同一句台词只写在一份文件里 ----------
// 写了两份时，文件名排在后面的那份盖住前面的：改了前面那份，页面上不会变（story-auto.json 是垫底的，不算）
for (const l of FIVE) {
  const D0 = 'tools/i18n/', dir = D0 + l + '/', at = {}, two = [];
  [D0 + 'story-' + l + '.json'].concat(fs.readdirSync(R(dir)).filter(f => /^story-.*\.json$/.test(f) && f !== 'story-auto.json').map(f => dir + f)).filter(f => fs.existsSync(R(f))).forEach(f => {
    for (const k of Object.keys(JSON.parse(read(f)))) { if (k[0] === '_') continue; if (at[k]) two.push([k, at[k], f]); at[k] = f; }
  });
  check(!two.length, l + '：没有一句台词写在两份文件里', two.slice(0, 5));
}
console.log(fail ? '\n有 ' + fail + ' 项没过' : '\n全部通过（' + REAL.length + ' 句）');
process.exit(fail ? 1 : 0);
