// 对战和大世界拿来问的题：都是学过的、离了那一课也说得通、要听的有录音、错的选项真的错（tools/teach/ask-check.js；合同 tools/teach/TEACH.md §11）：node tests/teach-ask.test.js [--only=en,ja]
//   1 四门课 × 12 份存档（一节没上 → 全上完：半节、没聊大聊天、找起点跳过、老复习本抄来的）× 3 种人，每一招都抽
//   2 全学过的人会遇到的每一对「问 → 答」都读过（第 0–3 座岛）；标成错的里没有说出来也通的（一种一种试）
//   3 查的东西真的查得出来：不看那一课上过没有、不看说不说得通、不管别的回法通不通、大招不记问过的、意思带着括号里的样子，放回去都要报错
//   4 第 2 座岛起的录音还没下好：只靠听的题把字亮出来；对战的三个地方真的照它做
// 不要素材、不开浏览器，一分钟内。全抽一遍：node tools/teach/ask-check.js
'use strict';
const fs = require('fs'), os = require('os'), path = require('path');
const A = require('../tools/teach/ask-check.js'), ROOT = path.join(__dirname, '..');
const ONLY = (process.argv.find(a => a.startsWith('--only=')) || '').slice(7).split(',').filter(Boolean);
let fails = 0; const ok = (c, m, x) => { console.log((c ? '✓ ' : '✗ ') + m + (c || x === undefined ? '' : '  —— ' + JSON.stringify(x).slice(0, 900))); if (!c) fails++; };
const top = r => Object.keys(r.by).map(c => [c, r.by[c], Object.keys(r.top[c]).slice(0, 3)]);
A.LANGS.filter(l => !ONLY.length || ONLY.includes(l)).forEach(lang => {
  const r = A.run(lang, { draws: 6 });
  ok(r.states.length >= 8 && r.tasks > 1200 && !r.wrong, `${lang}：${r.states.length} 份存档抽了 ${r.tasks} 题，没学过的 0、说不通的 0、没声音又没字的 0、错的选项其实也对的 0、带着那一课当时样子的 0、一场里前三次大招问重的 0（${r.secs} 秒）`, top(r));
  ok(['大招', '中招', '小招', '防守', '雕像', '村民问你'].every(k => r.kinds[k] > 40), `${lang}：大中小招、防守、雕像、村民都抽到了`, r.kinds);
  ok(!r.states.some(s => !/^(一节没上)$/.test(s.id) && s.notes.easy), `${lang}：正在上第 1 节起，大招都有能问的（一节没上的人才换成说一句）`, r.states.map(s => [s.id, s.notes.easy]));
  const P = A.pairs(lang, {}), star = P.filter(x => !x.read && +x.id.split('.')[1] <= A.READ_TO); ok(P.length > 20 && !star.length, `${lang}：会问到的 ${P.length} 句「问 → 答」都读过`, star.slice(0, 5));
  const W = A.wrongs(lang, { only: true }), bad = Object.keys(W).filter(k => W[k].bad.length).map(k => [k, W[k].bad]); ok(Object.keys(W).length > 10 && !bad.length, `${lang}：${Object.keys(W).length} 种问话，标成错的里没有说出来也通的`, bad);
});
if (!ONLY.length) {
  const src = fs.readFileSync(path.join(ROOT, 'teach', 'bridge.js'), 'utf8'), dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ask-'));
  const put = (name, from, to, at) => { const d = path.join(dir, name), A1 = [].concat(from), B1 = [].concat(to); fs.mkdirSync(d); fs.writeFileSync(path.join(d, 'bridge.js'), A1.reduce((s, x, i) => s.replace(x, B1[i]), src)); return A1.every(x => src.includes(x)) && A.run('en', { draws: 8, at: at || [4, 5, 11], code: d }); };
  try {
    let r = put('les', '!n.you || !heardStep(tid, k)', '!n.you'); ok(r && r.by.new > 0, `不看那段对话说没说过：查得出来（${r && r.tasks} 题里 ${r && r.wrong} 题）`, r && r.by);
    r = put('solo', "&& solo(tid + '.' + s.id, n, s, ok)", ''); ok(r && r.by.alone > 0 && Object.keys(r.top.alone).some(x => /^Oh no\.\.\. Oh no\.\.\./.test(x)), `不看离了那一课说不说得通：查得出来，「Oh no... Oh no...」也在里面（${r && r.wrong} 题）`, r && r.by);
    r = put('fits', 'const alsoFits = (a, b) => ALSO.some(', 'const alsoFits = (a, b) => false && ALSO.some('); ok(r && r.by.also > 0, `不管别的回法通不通：查得出来（${r && r.wrong} 题）`, r && r.by);
    r = put('again', ["used.has('dt:' + it[0])", '.sort((a, b) => lately(a) - lately(b))'], ['false', ''], [1, 2, 3, 4]); ok(r && r.by.twice > 2, `大招不记问过的：查得出来（${r && r.by.twice} 题）`, r && r.by);
    r = put('note', 'const offStage = (id, m) => {', 'const offStage = (id, m) => { return m;'); ok(r && r.by.note > 0, `意思带着那一课当时的样子：查得出来（${r && r.by.note} 题）`, r && r.by);
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
  // 录音还没下好
  const far = A.run('en', { draws: 8, at: [8, 11], pack: () => false }), near = A.run('en', { draws: 8, at: [8, 11] }); ok(!far.wrong && far.notes.shown > 0 && !near.notes.shown, `第 2 座岛起的录音还没下好：只靠听的 ${far.notes.shown} 题把字亮出来；下好了就都藏着`, [far.by, far.notes, near.notes]);
  const mon = fs.readFileSync(path.join(ROOT, 'monsters.js'), 'utf8'); ok(['heard(t.prompt) ?', 'heard(t.target) && E.lvListen', 'ult || heard(t.target)', '!heard(d.spell)'].every(x => mon.includes(x)), '对战：大招的问话、改成听、防守都照「有没有录音」来');
}
console.log(fails ? '\n✗ ' + fails + ' 处没过' : '\n全部通过'); process.exit(fails ? 1 : 0);
