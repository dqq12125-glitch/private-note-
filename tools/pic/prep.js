// 第 0 步：把英语课的全部单词按单元切成几批，给便宜模型逐词看图；另出一份「能用的图」清单（游戏里已经在用的表情）
//   node tools/pic/prep.js        写 tools/pic/work/{units.json, palette.txt, in-NN.json}
// 整个流程见 tools/pic/README.md
'use strict';
const fs = require('fs'), path = require('path'), vm = require('vm');
const ROOT = path.join(__dirname, '..', '..'), OUT = path.join(__dirname, 'work');
fs.mkdirSync(OUT, { recursive: true });
const sb = { window: {} }; vm.createContext(sb);
for (const f of ['data.js', 'book.js']) vm.runInContext(fs.readFileSync(path.join(ROOT, f), 'utf8'), sb, { filename: f });
const W = sb.window, units = [];
W.WORLDS.forEach((w, i) => units.push({ id: 'w' + i, name: w.en + ' / ' + w.name, words: w.words.map(x => [x[0], x[1], x[2]]) }));
W.BOOKS.list.forEach(b => b.units.forEach(u => units.push({ id: b.id + '-' + u.n, name: u.en + ' / ' + u.zh, words: u.words.map(x => [x[0], x[1], x[2]]) })));
// 能用的图：英语课单词、别的课的单词、能力检测题里已经在用的（这些在各种手机上都显示过；数字键帽也算）
const seg = new Intl.Segmenter('en', { granularity: 'grapheme' });
const pal = new Set();
const addEm = s => { for (const g of seg.segment(String(s || ''))) if (/\p{Extended_Pictographic}|\p{Regional_Indicator}|\u20E3/u.test(g.segment)) pal.add(g.segment); };
units.forEach(u => u.words.forEach(w => addEm(w[2])));
for (const l of ['es', 'ja', 'zh']) {
  const d = path.join(ROOT, 'tools', 'course', l, 'units');
  for (const f of fs.readdirSync(d)) (JSON.parse(fs.readFileSync(path.join(d, f), 'utf8')).words || []).forEach(w => addEm(w.pic));
}
try {
  const P = require(path.join(ROOT, 'placement-data.js')), D = P.en || (P.PLACE_DATA && P.PLACE_DATA.en) || {};
  JSON.stringify(D, (k, v) => { if (k === 'pic' && typeof v === 'string') addEm(v); if (k === 'wrongPic' && Array.isArray(v)) v.forEach(addEm); return v; });
} catch (e) { console.log('能力检测题库没读到，跳过：', e.message); }
const multi = units.reduce((s, u) => s + u.words.filter(w => [...seg.segment(w[2])].length !== 1).length, 0);
fs.writeFileSync(path.join(OUT, 'palette.txt'), [...pal].join(' ') + '\n');
// 分批：每批不超过 185 个词，整单元不拆
const batches = []; let cur = [], n = 0;
for (const u of units) { if (n && n + u.words.length > 185) { batches.push(cur); cur = []; n = 0; } cur.push(u); n += u.words.length; }
if (cur.length) batches.push(cur);
for (const f of fs.readdirSync(OUT)) if (/^in-\d+\.json$/.test(f)) fs.unlinkSync(path.join(OUT, f));
batches.forEach((b, i) => fs.writeFileSync(path.join(OUT, 'in-' + String(i + 1).padStart(2, '0') + '.json'), JSON.stringify(b.map(u => ({ unit: u.id, topic: u.name, words: u.words })), null, 1)));
fs.writeFileSync(path.join(OUT, 'units.json'), JSON.stringify(units));
console.log('单元', units.length, '· 词', units.reduce((s, u) => s + u.words.length, 0), '· 能用的图', pal.size, '· 图不是一个表情的词', multi);
console.log(batches.map((b, i) => (i + 1) + '：' + b.length + ' 个单元 / ' + b.reduce((s, u) => s + u.words.length, 0) + ' 个词（' + b[0].id + '…' + b[b.length - 1].id + '）').join('\n'));
