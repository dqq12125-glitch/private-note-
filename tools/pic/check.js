// 查词库里的图和「够直接」的标记（不开浏览器；tests/pic.test.js 也用它）
//   node tools/pic/check.js [--list]
// 规矩：每个词一张图（一个表情）；标了 { pic: 1 } 的那张图，同一个单元里别的词不能也用（不然只看图分不出来）；
//       pic 只能是 1；课本单元的 book.js 和 tools/book/<册>.json 标的一样
'use strict';
const fs = require('fs'), path = require('path'), vm = require('vm');
const ROOT = path.join(__dirname, '..', '..');
const seg = new Intl.Segmenter('en', { granularity: 'grapheme' });
const bare = s => String(s).replace(/\uFE0F/g, '');
const isObj = g => g && typeof g === 'object' && !Array.isArray(g);
const flag = x => { const g = Array.isArray(x) && isObj(x[x.length - 1]) ? x[x.length - 1] : null; return g ? g.pic : undefined; };

function load() {
  const sb = { window: {} }; vm.createContext(sb);
  for (const f of ['data.js', 'book.js']) vm.runInContext(fs.readFileSync(path.join(ROOT, f), 'utf8'), sb, { filename: f });
  const units = [];
  sb.window.WORLDS.forEach((w, i) => units.push({ id: 'w' + i, words: w.words }));
  sb.window.BOOKS.list.forEach(b => b.units.forEach(u => units.push({ id: b.id + '-' + u.n, words: u.words })));
  return units;
}

function check() {
  const units = load(), bad = [], stat = { words: 0, pic: 0, units: units.length, none: [] };
  for (const u of units) {
    let n = 0;
    u.words.forEach((x, i) => {
      stat.words++;
      const at = u.id + ' ' + (x && x[0]);
      if (!Array.isArray(x) || typeof x[0] !== 'string' || typeof x[1] !== 'string' || typeof x[2] !== 'string') return bad.push(at + '：条目不是 [英文, 中文, 图]');
      if (x.length > 4 || (x.length === 4 && !isObj(x[3]))) bad.push(at + '：第 4 格只能是一个对象');
      if ([...seg.segment(x[2])].length !== 1 || !/\p{Extended_Pictographic}|\p{Regional_Indicator}|\u20E3/u.test(x[2])) bad.push(at + '：图要正好是一个表情（' + x[2] + '）');
      const f = flag(x);
      if (f !== undefined && f !== 1) bad.push(at + '：pic 只能写 1（不够直接就不写）');
      if (f === 1) {
        n++; stat.pic++;
        u.words.forEach((y, j) => { if (j !== i && bare(y[2]) === bare(x[2])) bad.push(at + '：标了图够直接，可同单元的 ' + y[0] + ' 也是 ' + x[2]); });
      }
    });
    if (!n) stat.none.push(u.id);
  }
  // book.js 是从 tools/book/<册>.json 生成的：标记要一样（忘了跑 build.js 会在这里露出来）
  const dir = path.join(ROOT, 'tools', 'book'), byId = new Map(units.map(u => [u.id, u]));
  for (const f of fs.readdirSync(dir)) {
    if (!/^hj\w+\.json$/.test(f)) continue;
    const j = JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8'));
    for (const u of j.units || []) {
      const b = byId.get(f.replace('.json', '') + '-' + u.n); if (!b) continue;
      if (JSON.stringify(u.words) !== JSON.stringify(b.words)) bad.push(f + ' 第 ' + u.n + ' 单元的词和 book.js 不一样：跑 node tools/book/build.js');
    }
  }
  return { bad, stat, units };
}
module.exports = { check, load, flag };

if (require.main === module) {
  const { bad, stat, units } = check();
  console.log(stat.units + ' 个单元，' + stat.words + ' 个词，图够直接 ' + stat.pic + (stat.none.length ? '；一个够直接的都没有的单元：' + stat.none.join(' ') : ''));
  if (process.argv.includes('--list')) console.log(units.map(u => u.id.padEnd(8) + u.words.filter(x => flag(x) === 1).map(x => x[2] + x[0]).join('  ')).join('\n'));
  if (bad.length) { console.log('\n✗ ' + bad.length + ' 处：\n' + bad.join('\n')); process.exit(1); }
  console.log('✓ 没问题');
}
