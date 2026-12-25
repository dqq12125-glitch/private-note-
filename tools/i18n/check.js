// 查译文：node tools/i18n/check.js [语言…]        五种语言（或者写几种）各查一遍第一批：缺的、源文改过的、{空}、标签、个数、太长、不该出现的词、简体字
//   --story      查台词（story-<语言>.json），不查界面
//   --all        界面查全部键，不只第一批
//   --list       缺的、太长的、用词全列出来（平常每样只列前 12 个）
//   --strict     缺的、太长的、源文改过的也算不过（平常只有「一定要改」的算）
//   --todo 文件 [--part 2/4]   不查，把这门语言还没翻的写成一个 JSON 给人翻：{ 键: { zh, en, where, max, note, draft } }（分几份时拿第几份）
// 一定要改的：{空} 少了多了、HTML 标签变了、一组的个数不对、复数缺了哪种、老师 / 考试 / 敬请期待这类词、繁体里有简体字、JSON 读不了
// 缺的只是一张单子：别的分支的新字合进来以后，跑 extract.js，这里就会列出来
'use strict';
const fs = require('fs');
const L = require('./lib.js');

// 不该出现的词（合同：AI 不叫老师、检测不叫考试、不写「敬请期待」）。英文原文里本来就有那个意思的（Professor Echo、teacher）不算
const BAN = {
  es: [[/\b(profesor(?:a|es|as)?|maestr[oa]s?)\b/i, /professor|teacher|master/i, 'AI 不叫老师'], [/\b(ex[áa]men(?:es)?)\b/i, /exam|\btest\b/i, '不叫考试'], [/pr[óo]ximamente|muy pronto/i, /soon/i, '不写「敬请期待」'], [/\b(usted(?:es)?)\b/i, null, '称呼用 tú'], [/\b(vosotros|vuestr[oa]s?|ordenador|m[óo]vil(?:es)?|coger)\b/i, /mobile data/i, '要拉美通用的说法']],
  pt: [[/\b(professor(?:a|es|as)?)\b/i, /professor|teacher/i, 'AI 不叫老师'], [/\b(exames?|provas?)\b/i, /exam|\btest\b/i, '不叫考试'], [/em breve/i, /soon/i, '不写「敬请期待」'], [/\b(telem[óo]vel|ecr[ãa]|equipa|telemóveis)\b/i, null, '要巴西的说法'], [/\b(teu|tua|contigo)\b/i, null, '称呼用 você']],
  ja: [[/先生|教師/, /professor|teacher|Dr\b/i, 'AI 不叫老师'], [/試験|考査/, /exam/i, '不叫考试'], [/近日公開|近日対応|準備中/, /soon|getting .* ready|preparing/i, '不写「敬请期待」']],
  'zh-Hant': [[/老師|教師/, /professor|teacher/i, 'AI 不叫老师'], [/考試|測驗卷/, /exam/i, '不叫考试'], [/敬請期待|即將推出|即將上線/, null, '不写「敬请期待」'], [/您/, null, '称呼用「你」']],
  id: [[/\b(guru)\b/i, /professor|teacher/i, 'AI 不叫老师'], [/\b(ujian)\b/i, /exam|\btest\b/i, '不叫考试'], [/segera hadir|akan datang/i, /soon/i, '不写「敬请期待」'], [/\b(Anda)\b/, null, '称呼用 kamu']],
};
const HAN = /[㐀-鿿]/, KANA = /[぀-ヿ]/;

// ---------- 繁体：有没有简体字、大陆的说法 ----------
let TC = null;
function tc() {
  if (TC) return TC;
  const c = L.s2t(), a = Array.from(c.c), map = {};
  for (let i = 0; i + 1 < a.length; i += 2) map[a[i]] = a[i + 1];
  const both = new Set(c.both || ''), ch = s => Array.from(s).map(x => map[x] || x).join('');
  const say = [];   // 逐字都对、可是台湾不这么写 / 不这么说的词：放松 → 放鬆，設置 → 設定
  for (const k of Object.keys(c.w)) { const t = Array.from(k).map(x => (both.has(x) || c.ok[x] != null ? x : map[x] || x)).join(''); for (const q of new Set([t, ch(k)])) if (q !== c.w[k] && !c.w[k].includes(q) && q.trim().length > 1) say.push([q, c.w[k]]); }
  say.sort((x, y) => y[0].length - x[0].length);
  const okW = Object.keys(c.w).filter(k => ch(k) === c.w[k] || k === c.w[k]);
  return (TC = { map, both, ok: c.ok, say, okW });
}
function simplified(s) {
  const T = tc(), out = new Set();
  Array.from(s).forEach((x, i, all) => {
    if (!T.map[x] || T.both.has(x)) return;
    const ok = T.ok[x];
    if (ok != null) { const near = all.slice(Math.max(0, i - 3), i + 4).join(''); if (ok.split(' ').some(w => w && near.includes(w))) return; }
    out.add(x + '→' + T.map[x]);
  });
  return [...out];
}
function wording(s) {
  const T = tc(), out = [];
  for (const [a, b] of T.say) { const i = s.indexOf(a); if (i < 0 || out.some(o => o[0].includes(a))) continue; if (T.okW.some(w => w.length > a.length && w.includes(a) && s.includes(w))) continue; out.push([a, b]); }
  return out.map(x => x[0] + '→' + x[1]);
}

// 一条译文有没有毛病：[[轻重, 哪一类, 说明]]；轻重 1 一定要改，0 最好看一下。src = { zh, en, max, btn }
function checkOne(lang, key, v, src) {
  const out = [], bad = (k, m) => out.push([1, k, m]), soft = (k, m) => out.push([0, k, m]);
  const S = L.strs(v), EN = L.strs(src.en), en = EN.join(' '), zh = L.strs(src.zh).join(' '), tx = S.join(' ');
  // 样子：一组的个数、复数
  if (Array.isArray(src.en)) { if (!Array.isArray(v) || v.length !== src.en.length) bad('个数', '要一组 ' + src.en.length + ' 个'); }
  else if (Array.isArray(v)) bad('个数', '这里不是一组');
  else if (src.en && typeof src.en === 'object') {
    if (v && typeof v === 'object') { const need = L.PLURAL[lang].filter(f => v[f] == null); if (need.length) bad('复数', '缺 ' + need.join('、')); const odd = Object.keys(v).filter(f => !/^(zero|one|two|few|many|other)$/.test(f)); if (odd.length) bad('复数', '不认识 ' + odd.join('、')); }
    else if (L.PLURAL[lang].length > 1) bad('复数', '要写成 { "one": …, "other": … }');
  } else if (v && typeof v === 'object') { const need = L.PLURAL[lang].filter(f => v[f] == null); if (need.length) bad('复数', '缺 ' + need.join('、')); }
  if (S.some(s => typeof s !== 'string')) bad('个数', '里面有不是文字的');
  // {空}：英文里有的都要有（单数那一条可以不写 {n}）；英文、中文里都没有的不能多
  const forms = v && typeof v === 'object' && !Array.isArray(v) ? Object.keys(v).map(f => [f, v[f]]) : Array.isArray(v) ? v.map((x, i) => [i, x]) : [['', v]];
  const enS = new Set(L.slots(src.en)), zhS = new Set(L.slots(src.zh));
  for (const [f, x] of forms) {
    const base = Array.isArray(src.en) ? new Set(L.slots(src.en[f])) : enS, have = new Set(L.slots(x));
    const miss = [...base].filter(s => !have.has(s) && !(s === '{n}' && /^(one|zero)$/.test(f)) && (zhS.has(s) || !src.zh)), more = [...have].filter(s => !enS.has(s) && !zhS.has(s));
    if (miss.length) bad('{空}', '少了 ' + miss.join(' ') + (f !== '' ? '（' + f + '）' : '')); if (more.length) bad('{空}', '多了 ' + more.join(' '));
    // 标签：和英文或者中文那份一样
    const tg = L.tags(typeof x === 'string' ? x : '').join(''), a = L.tags(Array.isArray(src.en) ? src.en[f] : EN[EN.length - 1]).join(''), z = L.strs(src.zh); const b = L.tags(Array.isArray(src.zh) ? z[f] : z[z.length - 1]).join('');
    if (tg !== a && tg !== b) bad('标签', '要 ' + (a || '（没有）') + '，现在 ' + (tg || '（没有）'));
  }
  if (S.some((s, i) => /^\s/.test(EN[Math.min(i, EN.length - 1)] || '') && !/^\s/.test(s) && !/^(ja|zh-Hant)$/.test(lang))) soft('空格', '英文开头有空格');
  if (tx.includes('undefined') || /\\n/.test(tx)) bad('{空}', '里面有 undefined 或者 \\n 两个字');
  // 词
  for (const [re, okEn, why] of BAN[lang] || []) { const m = re.exec(tx); if (m && !(okEn && okEn.test(en))) (/称呼|说法/.test(why) ? soft : bad)('用词', why + '：' + m[0]); }
  // 别的语言的字混进来
  if (/^(es|pt|id)$/.test(lang) && (HAN.test(tx) || KANA.test(tx)) && !HAN.test(en) && !KANA.test(en)) bad('混字', '里面有汉字 / 假名');
  if (/^(ja|zh-Hant)$/.test(lang) === false && /[，。！？：；（）]/.test(tx) && !/[，。！？：；（）]/.test(en)) bad('混字', '用了中文的标点');
  if (lang === 'zh-Hant') { const s = simplified(tx); if (s.length) bad('简体字', s.join(' ')); const w = wording(tx); if (w.length) soft('台湾用词', w.slice(0, 4).join(' ')); if (KANA.test(tx) && !KANA.test(en + zh)) bad('混字', '里面有假名'); }
  if (lang === 'ja') { const s = Array.from(tx).filter(x => HAN.test(x) && '们这说话还对时书听读语课岛发见长开关东车马鸟进过让从电网络设给练习题级选经红蓝绿钱银远边门问间难为应该样谁请谢认识记讲谈亲爱欢乐现实觉头买卖贵飞风饭饿鱼鸡龙击图'.includes(x)); if (s.length) bad('简体字', [...new Set(s)].join('')); }
  // 没翻：和英文一模一样，又不是名字、单词
  if (lang !== 'zh-Hant' && en.replace(/\{\w+\}|<[^>]*>/g, ' ').split(/\s+/).filter(w => /[A-Za-z]{2}/.test(w)).length >= 3 && tx === en) soft('没翻？', '和英文一样');
  // 长短
  if (src.max) { const w = Math.max(...S.map(L.width)); if (w > src.max) soft('太长', w + ' > ' + src.max + (src.btn ? '（按钮）' : '')); }
  return out;
}

// 一门语言查一遍：{ miss, stale, hard: [[键, 类, 说明]], soft, bad, done, total }
function checkLang(lang, o) {
  o = o || {};
  const src = o.src || (o.story ? L.storySrc() : L.src()), d = o.data || L.load(lang, o.story), st = o.stamp || L.stamp(lang);
  const keys = o.keys || (o.story || o.all ? Object.keys(src) : L.batch(1)), r = { miss: [], stale: [], hard: [], soft: [], bad: d.bad.slice(), done: 0, total: keys.length, unknown: [] };
  for (const k of keys) {
    if (!src[k]) { r.unknown.push(k); continue; }
    if (!(k in d.t) && lang !== 'zh-Hant' && src[k].en === '') { r.done++; continue; }   // 英文特意空着、这一行不显示的（place.lang.partial、si.title.sub）：缺了就跟英文，不算缺
    if (!(k in d.t)) { r.miss.push(k); continue; }
    r.done++;
  }
  for (const k of Object.keys(d.t)) {   // 写了的都查，不管在不在这一批
    if (!src[k]) { if (!o.story) r.unknown.push(k); continue; }
    const x = o.story ? { zh: src[k].zh, en: k } : src[k];
    checkOne(lang, k, d.t[k], x).forEach(([lv, kind, m]) => (lv ? r.hard : r.soft).push([k, kind, m]));
    const s = String(st[(o.story ? 's:' : '') + k] || '').split('.');
    if (s[1] && s[1] === L.fnv(JSON.stringify(d.t[k])) && s[0] !== src[k].h) r.stale.push(k);
  }
  return r;
}
module.exports = { checkOne, checkLang, simplified, wording };

if (require.main === module) {
  const a = process.argv.slice(2), has = f => a.includes(f), val = f => (has(f) ? a[a.indexOf(f) + 1] : ''), skip = new Set([val('--todo'), val('--part')].filter(Boolean));
  const langs = a.filter(x => !x.startsWith('-') && !skip.has(x)), bad = langs.filter(x => !L.LANGS.includes(x));
  if (bad.length) { console.log('没有这种语言：' + bad.join('、') + '（有 ' + L.LANGS.join(' ') + '）'); process.exit(2); }
  const opt = { story: has('--story'), all: has('--all') };
  if (has('--todo')) {
    const lang = langs[0]; if (!lang) { console.log('写清楚哪门语言'); process.exit(2); }
    const src = opt.story ? L.storySrc() : L.src(), m = checkLang(lang, opt).miss, p = /^(\d+)\/(\d+)$/.exec(val('--part')) || ['', '1', '1'], all = opt.story || opt.all ? Object.keys(src) : L.batch(1), n = Math.ceil(all.length / p[2]), my = new Set(all.slice((p[1] - 1) * n, p[1] * n)), mine = m.filter(k => my.has(k));   // 按整份分，不按「还缺的」分：几个人先后来拿也不会重
    const I = lang === 'zh-Hant' ? require(L.ROOT + '/i18n.js') : null, c = I && L.s2t(); if (I) I.put('zh-Hant', { conv: { c: c.c, w: c.w } });
    const deep = v => (typeof v === 'string' ? I.conv(v, 'zh-Hant') : Array.isArray(v) ? v.map(deep) : Object.keys(v).reduce((o, k) => { o[k] = deep(v[k]); return o; }, {}));
    const out = {}; mine.forEach(k => { const x = src[k], y = out[k] = { zh: x.zh }; if (!opt.story) y.en = x.en; ['where', 'kind', 'who', 'btn', 'max', 'note'].forEach(f => { if (x[f]) y[f] = x[f]; }); if (I) y.draft = deep(x.zh); });
    fs.writeFileSync(val('--todo'), '{\n' + Object.keys(out).map(k => JSON.stringify(k) + ': ' + JSON.stringify(out[k])).join(',\n') + '\n}\n');
    console.log(lang + '：还没翻 ' + m.length + ' 条，写出 ' + mine.length + ' 条 → ' + val('--todo'));
    process.exit(0);
  }
  let fail = 0;
  for (const lang of langs.length ? langs : L.LANGS) {
    const r = checkLang(lang, opt), top = has('--list') ? 1e9 : 12;
    const show = (t, l, f) => { if (!l.length) return; console.log('  ' + t + ' ' + l.length + ' 条'); l.slice(0, top).forEach(x => console.log('    ' + f(x))); if (l.length > top) console.log('    ……还有 ' + (l.length - top) + ' 条（--list 全列）'); };
    console.log((r.hard.length || r.bad.length ? '✗ ' : '✓ ') + lang + (opt.story ? ' 台词' : opt.all ? ' 全部界面' : ' 第一批') + '：翻了 ' + r.done + ' / ' + r.total + '，缺 ' + r.miss.length + '，一定要改 ' + r.hard.length + '，最好看一下 ' + r.soft.length + '，源文改过 ' + r.stale.length);
    r.bad.forEach(x => console.log('  ✗ ' + x));
    show('一定要改', r.hard, x => x[0] + ' · ' + x[1] + '：' + x[2]);
    show('源文改过', r.stale, x => x);
    show('最好看一下', r.soft, x => x[0] + ' · ' + x[1] + '：' + x[2]);
    if (r.done || has('--list')) show('缺', r.miss, x => x);
    if (r.unknown.length) show('源文里没有这个键（别的分支的？）', r.unknown, x => x);
    if (r.hard.length || r.bad.length || (has('--strict') && (r.miss.length || r.stale.length || r.soft.some(x => x[1] === '太长')))) fail = 1;
  }
  process.exitCode = fail;
}
