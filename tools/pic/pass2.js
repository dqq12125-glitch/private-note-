// 第 2 步以后：把两遍合起来，定下每个词的图和「够不够直接」
//   node tools/pic/pass2.js [--list]     读 work/stage1.json + work/chkout-NN.json，写 work/final.json
// 够直接 = 第一遍说够直接，而且第二遍只看图、在这个单元的词里认成了这个词、没有和别的词犹豫
//          （它觉得图只是沾边、可也没有别的词可选的，照样算——要的是「在这个单元里只看图认得出来」）
// 整个流程见 tools/pic/README.md
'use strict';
const fs = require('fs'), path = require('path');
const D = path.join(__dirname, 'work');
const bare = s => String(s).replace(/\uFE0F/g, '');
const OV = JSON.parse(fs.readFileSync(path.join(__dirname, 'overrides.json'), 'utf8'));
const all = JSON.parse(fs.readFileSync(path.join(D, 'stage1.json'), 'utf8'));   // 单元 -> [[英文, 图, 够不够直接, 原来的图, 中文]]
const NNS = fs.readdirSync(D).map(f => (/^chk-(\d+)\.json$/.exec(f) || [])[1]).filter(Boolean).sort();
let bad = 0; const drop = [], keep = [];
for (const NN of NNS) {
  const q = JSON.parse(fs.readFileSync(path.join(D, 'chk-' + NN + '.json'), 'utf8'));
  let o; try { o = JSON.parse(fs.readFileSync(path.join(D, 'chkout-' + NN + '.json'), 'utf8')); } catch (e) { console.log(NN, '读不出来', e.message); bad++; continue; }
  for (const u of q) {
    const r = o[u.unit] || [], rows = all[u.unit];
    if (r.length !== u.pictures.length) { console.log(NN, u.unit, '图的个数不对', r.length, '/', u.pictures.length); bad++; }
    const by = new Map(r.map(x => [bare(x[0]), x]));
    rows.forEach(x => {
      if (!x[2]) return;
      const c = by.get(bare(x[1]));
      if (!c) { console.log(NN, u.unit, x[0], x[1], '第二遍漏了这张图 → 不够直接'); x[2] = 0; drop.push([u.unit, x[0], x[1], '（漏）']); return; }
      const same = String(c[1]).trim().toLowerCase() === x[0].toLowerCase();
      if (same && (c[2] === 1 || !String(c[3] || '').trim())) keep.push([u.unit, x[0], x[1], c[2] === 1 ? '' : '~']);
      else { x[2] = 0; drop.push([u.unit, x[0], x[1], same ? '犹豫：' + (c[3] || '') : '认成 ' + c[1]]); }
    });
  }
}
if (bad) { console.log('有问题', bad); process.exit(1); }
// 人看过以后压下来的（overrides.json 的 weak）
const weak = new Set(OV.weak || []); let weakN = 0;
for (const [u, rows] of Object.entries(all)) rows.forEach(x => { if (x[2] && weak.has(u + '|' + x[0])) { x[2] = 0; weakN++; const i = keep.findIndex(k => k[0] === u && k[1] === x[0]); if (i >= 0) keep.splice(i, 1); drop.push([u, x[0], x[1], '人看过：不够直接']); } });
if (weakN !== weak.size) console.log('weak 里有没用上的：', weakN, '/', weak.size);
// 够直接的那张图，这个单元里别的词不能也用（不然只看图分不出来）：有就停下，在 overrides.json 里定（keep 用回原来的图，或者 weak 压下来）
const clash = [];
for (const [u, rows] of Object.entries(all)) rows.forEach(x => { if (x[2]) rows.forEach(y => { if (y !== x && bare(y[1]) === bare(x[1])) clash.push(u + ' ' + x[1] + ' ' + x[0] + ' / ' + y[0]); }); });
if (clash.length) { console.log('同一个单元里同图：\n' + clash.join('\n')); process.exit(1); }
fs.writeFileSync(path.join(D, 'final.json'), JSON.stringify(all));
const tot = Object.values(all).reduce((s, r) => s + r.length, 0), ch = Object.values(all).reduce((s, r) => s + r.filter(x => x[1] !== x[3]).length, 0);
console.log('一共', tot, '个词；够直接', keep.length, '；刷下来', drop.length, '；换了图', ch);
if (process.argv.includes('--list')) {
  console.log('\n刷下来的：\n' + drop.map(d => d[0].padEnd(8) + d[2] + ' ' + d[1].padEnd(20) + d[3]).join('\n'));
  const byU = {}; keep.forEach(k => (byU[k[0]] = byU[k[0]] || []).push(k[2] + k[1] + k[3]));
  console.log('\n够直接的（~ = 第二遍认对了、觉得图只是沾边）：\n' + Object.entries(byU).map(([u, l]) => u.padEnd(8) + l.join('  ')).join('\n'));
  console.log('\n换了图的：\n' + Object.entries(all).flatMap(([u, r]) => r.filter(x => x[1] !== x[3]).map(x => u.padEnd(8) + x[3] + ' → ' + x[1] + '  ' + x[0] + '（' + x[4] + '）')).join('\n'));
}
