// 第 1 步以后：核对第一遍的结果（词一个不能少、不能改，图要在清单里、只有一个），再出第二遍「只看图认词」的题
//   node tools/pic/pass1.js       核对 work/out-NN.json，全对了才写 work/stage1.json 和 work/chk-NN.json
// 第一遍换的图要人一张张看过；不换的写进 overrides.json 的 keep。整个流程见 tools/pic/README.md
'use strict';
const fs = require('fs'), path = require('path');
const D = path.join(__dirname, 'work');
const seg = new Intl.Segmenter('en', { granularity: 'grapheme' });
const pal = new Set(fs.readFileSync(path.join(D, 'palette.txt'), 'utf8').trim().split(/\s+/));
const bare = s => String(s).replace(/\uFE0F/g, '');
const palBare = new Map([...pal].map(e => [bare(e), e]));
const OV = JSON.parse(fs.readFileSync(path.join(__dirname, 'overrides.json'), 'utf8'));
const NNS = fs.readdirSync(D).map(f => (/^in-(\d+)\.json$/.exec(f) || [])[1]).filter(Boolean).sort();
let bad = 0; const badBatches = new Set();
const all = {};   // 单元 -> [[英文, 图, 够不够直接, 原来的图, 中文]]
for (const NN of NNS) {
  const inp = JSON.parse(fs.readFileSync(path.join(D, 'in-' + NN + '.json'), 'utf8'));
  const f = path.join(D, 'out-' + NN + '.json');
  if (!fs.existsSync(f)) { console.log(NN, '还没有结果'); badBatches.add(NN); bad++; continue; }
  let out; try { out = JSON.parse(fs.readFileSync(f, 'utf8')); } catch (e) { console.log(NN, 'JSON 读不出来', e.message); badBatches.add(NN); bad++; continue; }
  for (const u of inp) {
    const r = out[u.unit], err = m => { console.log(NN, u.unit, m); badBatches.add(NN); bad++; };
    if (!Array.isArray(r)) { err('没有这个单元'); continue; }
    if (r.length !== u.words.length) { err('词数不对：' + r.length + ' / ' + u.words.length); continue; }
    const rows = [];
    u.words.forEach((w, i) => {
      const x = r[i];
      if (!Array.isArray(x) || x[0] !== w[0]) return err('第 ' + i + ' 个词对不上：' + JSON.stringify(x && x[0]) + ' / ' + w[0]);
      let em = String(x[1] || '');
      if (bare(em) === bare(w[2])) em = w[2];   // 没换图（原来的图不在清单里也照用）
      else if ([...seg.segment(em)].length !== 1) { console.log(NN, u.unit, w[0], '图不是一个：' + em + ' → 用原来的 ' + w[2]); em = w[2]; x[2] = 0; }
      if (em !== w[2] && !pal.has(em)) { const fix = palBare.get(bare(em)); if (fix) em = fix; else { console.log(NN, u.unit, w[0], '图不在清单里：' + em + ' → 用原来的 ' + w[2]); em = w[2]; x[2] = 0; } }
      rows.push([w[0], em, x[2] ? 1 : 0, w[2], w[1]]);
    });
    if (rows.length === u.words.length) {
      // 同一个单元里两个「够直接」的词不能同一张图：都降成不够直接
      const cnt = {}; rows.forEach(x => { if (x[2]) cnt[bare(x[1])] = (cnt[bare(x[1])] || 0) + 1; });
      rows.forEach(x => { if (x[2] && cnt[bare(x[1])] > 1) { console.log(NN, u.unit, x[0], '和同单元别的词同图 ' + x[1] + ' → 不够直接'); x[2] = 0; } });
      all[u.unit] = rows;
    }
  }
}
if (bad) { console.log('\n有问题的批次：', [...badBatches].join(' '), '（共 ' + bad + ' 处）'); process.exit(1); }
// 人看过以后不换的图（overrides.json 的 keep）：用回原来的图，值 = 用原来的图时算不算「够直接」（还要过第二遍）
let keepN = 0;
for (const [u, rows] of Object.entries(all)) rows.forEach(x => { const k = u + '|' + x[0]; if (k in OV.keep) { if (x[1] === x[3]) console.log('keep 没用上（第一遍本来就没换）', k); x[1] = x[3]; x[2] = OV.keep[k] ? 1 : 0; keepN++; } });
console.log('不换的', keepN, '/', Object.keys(OV.keep).length);
fs.writeFileSync(path.join(D, 'stage1.json'), JSON.stringify(all));
const rowsAll = Object.entries(all).flatMap(([u, r]) => r.map(x => [u].concat(x)));
console.log('第一遍：', rowsAll.length, '个词，够直接', rowsAll.filter(x => x[3]).length, '，换了图', rowsAll.filter(x => x[2] !== x[4]).length);
if (process.argv.includes('--swaps')) console.log(rowsAll.filter(x => x[2] !== x[4]).map(x => x[0].padEnd(8) + x[4] + ' → ' + x[2] + '  ' + x[1] + '（' + x[5] + '）' + (x[3] ? ' ✓' : '')).join('\n'));
// 第二遍的题：每个单元给全部的词（按字母排）和「够直接」的那些图（打乱，和词的顺序没关系）。打乱用固定的种子，重跑出来一样
let seedN = 7; const rnd = () => { seedN = (seedN * 1103515245 + 12345) & 0x7fffffff; return seedN / 0x7fffffff; };
for (const NN of NNS) {
  const inp = JSON.parse(fs.readFileSync(path.join(D, 'in-' + NN + '.json'), 'utf8'));
  const q = inp.map(u => {
    const rows = all[u.unit];
    const pics = rows.filter(x => x[2]).map(x => x[1]).map(e => [rnd(), e]).sort((a, c) => a[0] - c[0]).map(x => x[1]);
    return { unit: u.unit, topic: u.topic, words: rows.map(x => [x[0], x[4]]).sort((a, c) => a[0].toLowerCase() < c[0].toLowerCase() ? -1 : 1), pictures: pics };
  });
  fs.writeFileSync(path.join(D, 'chk-' + NN + '.json'), JSON.stringify(q, null, 1));
}
console.log('chk-NN.json 写好了（' + NNS.length + ' 批）');
