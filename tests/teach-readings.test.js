// node tests/teach-readings.test.js [--list]。课文和冒险都查；--list 把每个多音字的上下文也列出来。
'use strict';
const fs = require('fs'), path = require('path'), root = path.join(__dirname, '..');
const Course = require('../teach/course'), K = require('../teach/kite'), ja = require('../lang-ja'), zh = require('../lang-zh');
const bad = new Set(), counts = {}, contexts = new Map();
const hira = s => s.normalize('NFKC').replace(/[ァ-ヶ]/g, c => String.fromCharCode(c.charCodeAt(0) - 96));
const kana = s => hira(s).replace(/[^ぁ-ゖー]/g, '');
const game = fs.readFileSync(path.join(root, 'game.js'), 'utf8');
const entries = new Map();
const romaji = new Function('LANG', 'entryOf', 'ENTRY', 'const romaOn = () => true, WX = [], LEX = null;\n' +
  game.slice(game.indexOf('const RO_TAIL ='), game.indexOf('const romaHTML =')) + '\nreturn romaOf;')(ja, e => e, entries);
const han = /[㐀-鿿]/;
const bare = s => s.replace(/\{[^}]+\}/g, '');
const py = s => s.normalize('NFD').replace(/u\u0308/g, 'v').replace(/\p{M}/gu, '');
// 拼音表供识别用，只含常见读音，不含声调。另按原句确认多音字，以免只对上音节个数。
const extra = { 谁: 'shei', 觉: 'jiao', 得: 'dei', 秘: 'bi', 会: 'kuai', 的: 'di', 着: 'zhao', 地: 'de', 喔: 'wo', 和: 'huo', 嗯: 'ng', 鼹: 'yan', 魟: 'hong', 便: 'pian' };
const tones = {
  切: 'qiē qiè', 行: 'xíng', 长: 'cháng zhǎng', 还: 'hái huán', 得: 'de dé děi', 地: 'dì de', 了: 'le liǎo', 着: 'zhe zháo',
  觉: 'jiào jué', 乐: 'lè yuè', 便: 'biàn pián', 好: 'hǎo hào', 少: 'shao shǎo', 几: 'jǐ', 中: 'zhōng', 只: 'zhǐ zhī',
  种: 'zhòng zhǒng', 重: 'zhòng chóng', 为: 'wèi', 数: 'shù shǔ', 教: 'jiāo jiào', 相: 'xiāng xiàng', 降: 'jiàng xiáng', 空: 'kōng kòng'
};
const rules = [
  [/一切/g, 1, 'qiè'], [/切开|(?<=叶片)切/g, 0, 'qiē'], [/果子地/g, 2, 'dì'], [/挖地/g, 1, 'dì'], [/量东西|量错/g, 0, 'liáng'],
  [/调奇怪的饮料/g, 0, 'tiáo'], [/撒下/g, 0, 'sǎ'], [/划龙舟/g, 0, 'huá'], [/眩晕/g, 1, 'yùn'], [/旋风/g, 0, 'xuàn'],
  [/[船镇班校机社]长/g, 1, 'zhǎng'], [/(?<!太)长[大得着在出了满什]/g, 0, 'zhǎng'], [/长[颈毛裤尾头长]/g, 0, 'cháng'],
  [/还[你回]/g, 0, 'huán'], [/还[没是有需想会在]/g, 0, 'hái'], [/得到/g, 0, 'dé de'], [/觉得|记得/g, 1, 'de'],
  [/地[图铁方上理板球]/g, 0, 'dì'], [/了解|了不起/g, 0, 'liǎo'], [/着急/g, 0, 'zháo'], [/睡着[的了]/g, 1, 'zháo'],
  [/[睡好午小]觉/g, 1, 'jiào'], [/觉得/g, 0, 'jué'], [/音乐/g, 1, 'yuè'], [/快乐|可乐/g, 1, 'lè'],
  [/便宜/g, 0, 'pián'], [/便利/g, 0, 'biàn'], [/爱好/g, 1, 'hào'], [/多少/g, 1, 'shao'], [/很少/g, 1, 'shǎo'],
  [/[一几两三六九每哪这那]只/g, 1, 'zhī'], [/(?<![一几两三六九每哪这那])只[要能剩喝吃会]/g, 0, 'zhǐ'], [/种[花菜了]/g, 0, 'zhòng'], [/种子/g, 0, 'zhǒng'],
  [/重[新复来]/g, 0, 'chóng'], [/重要/g, 0, 'zhòng'], [/数着/g, 0, 'shǔ'], [/数[学字]/g, 0, 'shù'],
  [/教[室练学]/g, 0, 'jiào'], [/教[我你]/g, 0, 'jiāo'], [/相[机册]/g, 0, 'xiàng'], [/相[信同]/g, 0, 'xiāng'],
  [/有空/g, 1, 'kòng'], [/[天夜太]空/g, 1, 'kōng'], [/空[气中]/g, 0, 'kōng']
];
function chinese(t, r, where) {
  const a = t.match(/[㐀-鿿]/g) || [];
  if (!a.length && t === r) return;
  const b = r.toLowerCase().match(/[\p{L}\p{M}]+/gu) || [];
  if (a.length === b.length + 1) {
    const i = a.indexOf('儿');
    if (i > 0 && b[i - 1]?.endsWith('r')) { a.splice(i, 1); b[i - 1] = b[i - 1].slice(0, -1); }
  }
  if (a.length !== b.length) { bad.add(where + ' 音节数 ' + t + ' ' + r); return; }
  const check = (i, want) => { if (!want.split(' ').includes(b[i])) bad.add(where + ' ' + t + ' ' + a[i] + ' ' + b[i] + ' → ' + want); };
  a.forEach((c, i) => {
    if (!zh.pinyin(c).concat(extra[c]).includes(py(b[i]))) bad.add(where + ' ' + t + ' ' + c + '/' + b[i]);
    if (tones[c]) check(i, tones[c]);
    if (!contexts.has(c)) contexts.set(c, new Map());
    const m = contexts.get(c); if (!m.has(b[i])) m.set(b[i], new Set());
    m.get(b[i]).add(t);
  });
  for (const [re, offset, want] of rules) for (const m of t.matchAll(re)) check((t.slice(0, m.index).match(/[㐀-鿿]/g) || []).length + offset, want);
}
function read(lang, s, y, where, tile) {
  counts[lang] = (counts[lang] || 0) + 1;
  const t = bare(s), r = bare(y);
  if (lang === 'zh') return chinese(t, r, where);
  if (lang !== 'ja') { if (s !== y) bad.add(where + ' ' + s + '/' + y); return; }
  if (/^\/\d/.test(t) && !kana(r)) return;
  const a = hira(t).replace(/Wi-Fi|[A-Za-z0-9㐀-鿿々]+/g, '#').replace(/[^ぁ-ゖー#]/g, '');
  const b = kana(r);
  if (!new RegExp('^' + a.replace(/#+/g, '.+') + '$').test(b) || /[^ -~]/.test(ja.romaji(b, { block: true }))) bad.add(where + ' ' + t + '/' + r);
  if (/(への|へは)$/.test(a) && ja.romaji(b, { block: true }).replace(/ /g, '') !== ja.romaji(b.slice(0, -2)) + (a.endsWith('の') ? 'eno' : 'ewa')) bad.add(where + ' 助词 ' + t + ' ' + ja.romaji(b, { block: true }));
  if (!tile && a && !s.includes('{') && !/[^ぁ-ゖー]/.test(hira(r))) entries.set(t + r, { seg: [t], r: [r] });
  if (tile && (han.test(t) || /[A-Z0-9]/.test(t))) {
    const actual = K.ruby(t, r, 'ja').map(([w, k]) => k || w).join('');
    if (kana(actual) !== b || han.test(actual)) bad.add(where + ' 振假名 ' + t + ' ' + actual + ' → ' + r);
  }
}
function scan(lang, o, where, teach) {
  if (!o || typeof o !== 'object') return;
  const one = (t, r) => read(lang, t, r, where, teach);
  if (Array.isArray(o.r)) {
    if (o.seg.join('').replace(/\s/g, '') !== o.t.replace(/\s/g, '') || o.r.length !== o.seg.length) bad.add(where + ' 原文分块 ' + o.t);
    o.seg.forEach((s, i) => one(s, o.r[i]));
    if (lang === 'zh') chinese(bare(o.t).replace(/[a-z]/gi, ''), o.r.filter((x, i) => han.test(o.seg[i])).join(' '), where);
  } else if (typeof o.r === 'string') {
    one(o.t || o.p, o.r);
    for (const v of [...Object.values(o.f || {}), ...o.as || [], ...o.ok || []]) if (Array.isArray(v)) one(...v);
  }
  if (Array.isArray(o.p)) for (const [t, id, r] of o.p) if (r != null) one(t, r);
  if (lang === 'ja' && (o.rom || o.ro) && ja.romaji(o.t) !== (o.rom || o.ro)) bad.add(where + ' 罗马字 ' + o.t);
  if (lang === 'zh' && typeof o.say === 'string') one(o.say, o.rom || o.t);
  for (const [k, v] of Object.entries(o)) scan(lang, v, where + '/' + k, teach);
}
for (const l of ['en', 'es', 'ja', 'zh']) {
  require('../teach/data/' + l);
  scan(l, global.TEACH_DATA[l], 'teach/' + l, true);
  const dir = path.join(root, 'tools/course', l);
  for (const f of fs.readdirSync(dir, { recursive: true })) if (f.endsWith('.json')) scan(l, JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8')), l + '/' + f);
}
// 同一块按词切开后不能吞掉促音，也不能把助词还原为字面读音。引号隔开的感叹词单独读。
for (const e of entries.values()) {
  const t = e.seg[0], r = e.r[0], norm = x => x.replace(/[^a-z]/g, '');
  const mix = /ッ[」…！]+[ぁ-んァ-ヶ]/.test(t) ? r.replace('ッ', ' ') : r;
  const spoken = mix.replace(/(こんにち|おとうさん|ぼうし)は/g, '$1わ');
  const before = /^[葉歯]は$/.test(t) ? 'hawa' : norm(ja.romaji(spoken, { block: true }));
  const after = norm(romaji(e));
  if (before !== after) bad.add('按词切分 ' + t + ' ' + after + ' → ' + before);
}
console.log('静态注音', counts);
if (process.argv.includes('--list')) for (const [c, m] of contexts) {
  if (tones[c] || m.size > 1 || zh.pinyin(c).length > 1) for (const [p, texts] of m) console.log(c, p, [...texts].join(' | '));
}

// 抽出课堂真正的填空和组块函数，逐个填入整门课的可选词，比较拼句与示范两种显示。
const src = fs.readFileSync(path.join(root, 'teach/lesson.js'), 'utf8');
const lesson = new Function('C', 'K', 'own', 'const lookCache = {}, match = null;\n' +
  src.slice(src.indexOf('const slotValue ='), src.indexOf('const cardInfo =')) + '\nreturn { segOf, kiteData, exampleWord };');
const own = {}, C = Course.wrap(global.TEACH_DATA.ja), render = lesson(C, K, () => own);
let n = 0;
for (const [id, e] of Object.entries(C.data.items)) {
  const slots = [...e.t.matchAll(/\{([A-Z]+)(?::([A-Za-z]+))?\}/g)];
  if (!slots.length || slots.some(m => m[1] === 'N')) continue;
  const options = slots.map(([, cls, f]) => Object.entries(C.own(cls)).filter(([, w]) => !f || w.f?.[f]));
  if (options.some(a => !a.length)) continue;
  slots.forEach(([, cls], i) => { own[cls] = options[i][0][0]; }); own.name = 'アイ';
  for (const [i, [, cls]] of slots.entries()) for (const [word] of options[i]) {
    own[cls] = word;
    const d = render.kiteData(id, { fillOwn: true }), a = render.segOf(id);
    const show = d.parts.map(p => p.r || p.t).join(''), rd = a.r.join('');
    const raw = s => kana(s);
    if (raw(show) !== raw(rd)) bad.add(id + ' 示范/拼句 ' + d.t + ' ' + show + '/' + rd);
    for (const p of d.parts) read('ja', p.t, p.r || p.t, id, true);
    a.seg.forEach((s, j) => read('ja', s, a.r[j] || s, id, true));
    if (id === 'ja.x_kara_kimashita' && word === 'country.usa') {
      const rm = d.parts.map(p => ja.romaji(p.r || p.t, { block: true })).join(' ');
      if (rm !== 'amerika kara kimashita') bad.add(id + ' ' + rm + ' → amerika kara kimashita');
    }
    n++;
  }
}
let examples = 0, numbers = 0;
for (const lang of ['ja', 'zh']) {
  const c = Course.wrap(global.TEACH_DATA[lang]), answers = {}, r = lesson(c, K, () => answers);
  for (const [id, e] of Object.entries(c.data.items)) {
    if (!e.ex || !e.t.includes('{')) continue;
    const d = r.segOf(id), w = r.exampleWord(id);
    if (d.t.includes('{') || d.t !== d.seg.join('')) bad.add(id + ' 例句 ' + d.t + '/' + d.seg.join(''));
    if (w && !e.t.includes('{N')) read(lang, w.t, w.r, id, true);
    d.seg.forEach((t, i) => read(lang, t, d.r[i], id, true));
    examples++;
    if (c.slots(id).length === 1 && e.t.includes('{N')) for (const key of Object.keys(c.own('N'))) {
      answers.numbers = { [c.numberKey(e.c)]: key };
      const line = r.segOf(id);
      if (line.slot) {
        line.seg.forEach((s, i) => read(lang, s, line.r[i], id, true));
        numbers++;
      }
      delete answers.numbers;
    }
  }
}
// 老版本只有字面，没有例句的 p 或读音列时也能换词。
const legacy = lesson({ ...C, get(id) {
  const e = C.get(id); return e && { ...e, p: undefined };
}, view(id) {
  const e = C.get(id); return e && { ...e, r: undefined };
} }, K, () => ({ COUNTRY: 'country.usa' }));
for (const fn of [() => legacy.exampleWord('ja.x_kara_kimashita'), () => legacy.kiteData('ja.x_kara_kimashita', { fillOwn: true })]) {
  try { if (!fn()) bad.add('老例句缺数据'); } catch (e) { bad.add('老例句 ' + e.message); }
}
console.log('中日例句', examples, '中日数字', numbers);
console.log('日语换词', n, '错误', bad.size);
for (const s of bad) console.error(s);
process.exitCode = bad.size ? 1 : 0;
