// 教学内容（tools/teach/TEACH.md §7，纯 Node、不联网、不开浏览器，几秒到一分钟）：node tests/teach-content.test.js [--only=en,ja] [--src=文件夹]
// 1 工具自己：从 p 算 seg / r、空格填字（复数、量词、de + el）、句子里有没有某个回声、计划里该有的都有（wants、24 对意思）
// 2 写好的内容：每门语言、每座岛过一遍 check.js（规矩 + 我们自己的打分），每门翻完的意思也过
// 3 故意写坏十几处，check.js 一处不漏地拦下来（拿真的内容改，放在临时文件夹里）
// 4 打出来的包：teach/data/*.js 和源文件对得上，页面用的 TeachCourse 读得动，每条回声自己的写法都判「听清了」
// 四门语言都要有内容，缺一门就算错；写了一半的也算错（哪座岛写完了再放进 tools/teach/lang/）
'use strict';
const fs = require('fs'), os = require('os'), path = require('path');
const ROOT = path.join(__dirname, '..'), T = path.join(ROOT, 'tools', 'teach');
const Z = require(path.join(T, 'lib', 'src.js')), { pack } = require(path.join(T, 'lib', 'pack.js')), C = require(path.join(T, 'check.js')), B = require(path.join(T, 'build.js'));
const Course = require(path.join(ROOT, 'teach', 'course.js')), J = require(path.join(T, 'lib', 'judge.js'));
const arg = k => { const a = process.argv.find(x => x.startsWith('--' + k + '=')); return a ? a.slice(k.length + 3) : ''; };
const SRC = arg('src') ? path.resolve(arg('src')) : T, only = arg('only') ? arg('only').split(',') : Z.LANGS;
let fails = 0; const check = (ok, msg) => { console.log((ok ? '✓ ' : '✗ ') + msg); if (!ok) fails++; return ok; }, eq = (a, b, msg) => check(JSON.stringify(a) === JSON.stringify(b), msg + (JSON.stringify(a) === JSON.stringify(b) ? '' : '：' + JSON.stringify(a) + ' ≠ ' + JSON.stringify(b)));

function tools() {
  const mk = (lang, glue, own) => Z.index({ lang, glue, own, units: {}, tests: {}, errs: [] });
  const ja = mk('ja', { 'ja.g.o': { t: 'お', r: 'お', from: '0.1', stick: 'next' }, 'ja.g.namae': { t: '名前', r: 'なまえ', from: '0.1' }, 'ja.g.wa': { t: 'は', r: 'は', from: '0.1', stick: 'prev' }, 'ja.g.wo': { t: 'を', r: 'を', from: '1.1', stick: 'prev' }, 'ja.g.kudasai': { t: 'ください', r: 'ください', from: '1.1' } },
    { thing: { 'thing.pen': { t: 'ペン', r: 'ペン', cnt: 'hon' } }, n: { 'n.2': { t: '二', r: 'に', f: { hon: ['二本', 'にほん'] } } } });
  eq(Z.segOf(ja, [['お', 'ja.g.o', 'お'], ['名前', 'ja.g.namae', 'なまえ'], ['は？', 'ja.g.wa', 'は']]).seg, ['お名前は？'], '日语：お、は 粘到旁边的块上');
  const k = Z.segOf(ja, [['{THING}', '{THING}'], ['を', 'ja.g.wo', 'を'], ['{N:THING}', '{N}'], ['ください。', 'ja.g.kudasai', 'ください']]);
  eq([k.seg, k.r], [['{THING}を', '{N:THING}', 'ください。'], ['{THING}を', '{N:THING}', 'ください']], '日语：带空格的块，读音那一列也带着空格，不带标点');
  eq(Z.fill(ja, '{THING}を{N:THING}ください。', { THING: 'thing.pen', N: 'n.2' }), 'ペンを二本ください。', '日语：数的说法跟着东西走');
  const zh = mk('zh', {}, { thing: { 'thing.pen': { t: '笔', r: 'bǐ', f: { m: ['支笔', 'zhī bǐ'] } } }, n: { 'n.2': { t: '二', r: 'èr', f: { m: ['两', 'liǎng'] } } } });
  eq(Z.fill(zh, '我要{N:m}{THING:m}。', { THING: 'thing.pen', N: 'n.2' }), '我要两支笔。', '中文：量词，二变成两');
  const es = mk('es', {}, { country: { 'country.uk': { t: 'el Reino Unido', fuse: { de: 'del Reino Unido' } }, 'country.japan': { t: 'Japón' } } });
  eq(Z.fill(es, 'Soy de {COUNTRY}.', { COUNTRY: 'country.uk' }), 'Soy del Reino Unido.', '西语：de + el 合成 del'); eq(Z.fill(es, '{COUNTRY}.', { COUNTRY: 'country.uk' }), 'El Reino Unido.', '空格在句首：第一个字母大写');
  const en = { p: [['Hello!', 'en.hi'], ["I'm", 'en.g.im'], ['Ana.', 'name.ana']], t: "Hello! I'm Ana." }, X = mk('en', {}, {});
  check(Z.holds(X, en, { id: 'en.im_x', t: "I'm {NAME}.", p: [["I'm", 'en.g.im'], ['{NAME}.', '{NAME}']] }) && !Z.holds(X, en, { id: 'en.from', t: "I'm from {COUNTRY}.", p: [["I'm", 'en.g.im'], ['from', 'en.g.from'], ['{COUNTRY}.', '{COUNTRY}']] }), '句子里有没有某个回声：有的认出来，没有的不乱认');
  check(Z.LANGS.reduce((n, l) => n + Z.pairs(l).length, 0) === 24, '要学的语言 × 意思 = 24 对');
  const P = Z.plan(), no = []; [0, 1].forEach(z => { const u = P.S.units[z]; u.lessons.forEach(l => l.concepts.forEach(c => { if (!P.S.wants[c.id]) no.push(c.id); })); }); check(!no.length, '第 0、1 座岛每个概念都有一句「你想说什么」' + (no.length ? '，缺 ' + no.join(' ') : ''));
  check(Object.keys(P.S.isles).length === 13 && P.S.units.every((u, z) => Z.needOwn(z).country.includes('isle.' + z)), '十三座岛的名字都在');
}

// 把写好的内容改坏：每一处都要报出对应的那一条
const clone = x => JSON.parse(JSON.stringify(x));
const BAD = [
  ['手写了 seg', 'seg', d => { d.u.items[0].seg = [d.u.items[0].t]; }],
  ['块接不回原句', 'join', d => { d.u.lines[0].t += '!'; }],
  ['块的编号查不到', 'id', d => { d.u.lines[0].p[0][1] = 'nobody.knows'; }],
  ['没教过的词', 'taught', d => { const g = d.u.lines[0].p.map(p => p[1]).find(id => d.glue[id]); d.glue[g].from = '12.5'; }],
  ['少了一个回声', 'six', d => { d.u.items.splice(d.u.items.findIndex(i => i.lesson === 1), 1); }],
  ['uses 写了句子里没有的', 'uses', d => { const x = d.u.lines[0]; x.uses = [...x.uses, d.u.items.find(i => !x.uses.includes(i.id) && i.lesson === 1 && i.kind !== 'frame').id]; }],
  ['同一句写两次', 'twice', d => { const a = d.u.lines[0], b = d.u.lines[1]; b.t = a.t; b.p = a.p; }],
  ['两个意思一样', 'same', d => { d.u.items[1].g = d.u.items[0].g; }],
  ['没有意思', 'mean', d => { delete d.u.items[2].g; }],
  ['take 里有不认得的概念', 'take', d => { const n = Object.values(d.u.talks[0].nodes)[0]; n.take = [...n.take, 'no.such']; }],
  ['样子那句不收', 'match', d => { const N = Object.values(d.u.talks[0].nodes), a = N[0], b = N.find(n => !n.take.some(c => a.take.includes(c))); a.you = b.you; }],
  ['规矩太长', 'rule', d => { d.u.look[0].g = 'word '.repeat(40).trim(); }],
  ['空格名不在单子里', 'slot', d => { const i = d.u.items.find(x => x.kind === 'frame'); const s = Z.slotsOf(i.t)[0].cls; i.t = i.t.replace(s, 'PERSON'); i.p = JSON.parse(JSON.stringify(i.p).split('{' + s).join('{PERSON')); }],
  ['自己的词少了一个', 'own', d => { delete d.own.country['country.japan']; }],
  ['国籍写得不对', 'own', d => { d.own.country['country.japan'].nat = [7]; }],
];
async function spoil(lang, z) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'teach-')), from = path.join(SRC, 'lang', lang), to = path.join(dir, 'lang', lang), R = f => JSON.parse(fs.readFileSync(path.join(from, f), 'utf8')), name = `u${Z.pad2(z)}.json`; fs.mkdirSync(to, { recursive: true });
  const good = { u: R(name), glue: R('glue.json'), own: R('own.json') }, miss = [];
  for (const [what, code, f] of BAD) { const d = clone(good); f(d); fs.writeFileSync(path.join(to, name), JSON.stringify(d.u)); fs.writeFileSync(path.join(to, 'glue.json'), JSON.stringify(d.glue)); fs.writeFileSync(path.join(to, 'own.json'), JSON.stringify(d.own)); const r = await C.full(lang, { src: dir, unit: z, lesson: 1, quick: code !== 'match' }); if (!r.errors.some(e => e.code === code)) miss.push(what); }
  fs.rmSync(dir, { recursive: true, force: true }); check(!miss.length, `${lang}：故意写坏 ${BAD.length} 处，都拦下来了` + (miss.length ? '，漏了 ' + miss.join('、') : ''));
}

(async () => {
  tools();
  for (const lang of only) {
    if (!fs.existsSync(path.join(SRC, 'lang', lang))) { check(false, `${lang}：还没写（${path.join(SRC, 'lang', lang)} 没有）`); continue; }
    const X = Z.source(lang, { src: SRC }); if (!X.zs.length) { check(false, `${lang}：还没有写好的岛`); continue; }
    const t0 = Date.now(), R = await C.full(lang, { src: SRC }); check(!R.errors.length, `${lang}：第 ${X.zs.join('、')} 座岛没有错（判了 ${R.judged || 0} 次，${((Date.now() - t0) / 1000).toFixed(0)} 秒，${R.warns.length} 条提醒）`); R.errors.slice(0, 12).forEach(e => console.log(`    ${e.les} ${e.id} [${e.code}] ${e.msg}`)); if (R.errors.length > 12) console.log(`    … 还有 ${R.errors.length - 12} 条：node tools/teach/check.js ${lang}`);
    if (!R.errors.length || SRC !== T) await spoil(lang, X.zs[0]);
    const D = pack(X), K = Course.wrap(clone(D)), off = []; Object.entries(Object.assign({}, D.items, D.lines, D.hear)).forEach(([id, x]) => { if (!x.seg || x.seg.length !== x.r.length || x.seg.join(Z.cjk(lang) ? '' : ' ') !== x.t) off.push(id); }); check(!off.length, `${lang}：每条的 seg 接得回原文，读音一样多` + (off.length ? '：' + off.slice(0, 5).join(' ') : ''));
    check(K.lessons.length > 0 && K.order.every(id => K.get(id) && K.concept(K.get(id).c).includes(id)) && Object.keys(D.talks).every(id => K.paths(id).length > 0), `${lang}：TeachCourse 读得动，${K.lessons.length} 节、${K.order.length} 个回声、${Object.keys(D.talks).length} 段对话`);
    const S = J.setup(lang, { src: SRC }), bad = Object.values(X.items).filter(x => { const s = J.samples(S, x.t, 999, false, S.whoOf('polly'))[0]; return s && !['clear', 'near'].includes(S.ask(s, S.ways(x), x.z, S.whoOf('polly')).band); }); check(!bad.length, `${lang}：每个回声自己的写法都认得` + (bad.length ? '，不认得 ' + bad.map(x => x.id).join(' ') : ''));
    if (SRC !== T) continue;
    const b = await B.build(lang), dir = path.join(ROOT, 'teach', 'data'), old = b.out.filter(([n, s]) => { try { return fs.readFileSync(path.join(dir, n), 'utf8').replace(/\r\n/g, '\n') !== s; } catch (e) { return true; } }).map(x => x[0]); check(!b.stop.length && !old.length, `${lang}：teach/data 是最新的（${b.out.length} 个文件）` + (old.length ? '，要重打：node tools/teach/build.js ' + lang + '（' + old.join(' ') + '）' : ''));
    const g = {}; b.out.forEach(([, s]) => new Function('window', s.replace(/typeof window !== 'undefined' \? window : globalThis/g, 'window'))(g)); check(!b.out.length || (g.TEACH_DATA[lang].lang === lang && Z.pairs(lang).every(m => g.TEACH_MEAN[lang][m])), `${lang}：打出来的文件跑得起来，${Z.pairs(lang).length} 种意思都在`);
  }
  console.log(fails ? 'FAIL ' + fails : 'PASS'); process.exit(fails ? 1 : 0);
})();
