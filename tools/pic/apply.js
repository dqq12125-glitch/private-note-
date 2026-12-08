// 第 3 步：把定下来的图和「够直接」的标记写进词库
//   node tools/pic/apply.js [--dry]    读 work/final.json，改 tools/book/<册>.json 和 data.js；之后跑 node tools/book/build.js
// 条目：['guitar', '吉他', '🎸', { pic: 1 }] = 图够直接；没有 pic 的 = 图只当装饰（game.js 的 picOk）。条目最后原来就有的对象（别的语言的意思）留着
'use strict';
const fs = require('fs'), path = require('path'), vm = require('vm');
const ROOT = path.join(__dirname, '..', '..'), DRY = process.argv.includes('--dry');
const F = JSON.parse(fs.readFileSync(path.join(__dirname, 'work', 'final.json'), 'utf8'));   // 单元 -> [[英文, 图, 够不够直接, 原来的图, 中文]]
const die = m => { console.error('✗ ' + m); process.exit(1); };
const isObj = g => g && typeof g === 'object' && !Array.isArray(g);
let nPic = 0, nSwap = 0, nWord = 0;

// —— 课本单元：tools/book/<册>.json（JSON.stringify(j, null, 1)、结尾不带换行，和原来一个样） ——
const books = [...new Set(Object.keys(F).filter(u => !/^w\d+$/.test(u)).map(u => u.replace(/-\d+$/, '')))];
for (const id of books) {
  const p = path.join(ROOT, 'tools', 'book', id + '.json'), src = fs.readFileSync(p, 'utf8'), j = JSON.parse(src);
  if (JSON.stringify(j, null, 1) !== src) die(id + '.json 原样写回去对不上（缩进变了？），先别改');
  for (const u of j.units) {
    const rows = F[id + '-' + u.n]; if (!rows) die('final.json 里没有 ' + id + '-' + u.n);
    if (rows.length !== u.words.length) die(id + '-' + u.n + ' 词数不一样：' + rows.length + ' / ' + u.words.length + '（词库改过了？重新从 prep 开始）');
    u.words.forEach((w, i) => {
      const r = rows[i]; if (r[0] !== w[0]) die(id + '-' + u.n + ' 第 ' + i + ' 个词对不上：' + r[0] + ' / ' + w[0]);
      nWord++; if (w[2] !== r[1]) nSwap++;
      w[2] = r[1];
      const g = isObj(w[w.length - 1]) ? w[w.length - 1] : null;
      if (r[2]) { nPic++; if (g) g.pic = 1; else w.push({ pic: 1 }); }
      else if (g) { delete g.pic; if (!Object.keys(g).length) w.pop(); }
    });
  }
  if (!DRY) fs.writeFileSync(p, JSON.stringify(j, null, 1));
}

// —— 13 个话题小镇：data.js 是手写的，只改每个小镇 words: [ … ] 里的那几行，别的一个字不动 ——
{
  const p = path.join(ROOT, 'data.js'); let s = fs.readFileSync(p, 'utf8');
  const STR = "'(?:[^'\\\\]|\\\\.)*'|\"(?:[^\"\\\\]|\\\\.)*\"";
  const ENTRY = new RegExp('\\[(' + STR + '), (' + STR + '), (' + STR + ')(, \\{[^{}]*\\})?\\]', 'g');
  const nextLine = (t, key, from) => { if (from < 0) return -1; for (let i = t.indexOf(key, from); i >= 0; i = t.indexOf(key, i + 1)) { const c = t.charCodeAt(i + key.length); if (c === 10 || c === 13) return i; } return -1; };
  let at = 0;
  for (let z = 0; F['w' + z]; z++) {
    const rows = F['w' + z], a = nextLine(s, 'words: [', at), b = nextLine(s, 'sents: [', a);   // 行尾的那个（开头注释里也写着 words: [ … ]）
    if (a < 0 || b < 0) die('data.js 里找不到第 ' + z + ' 个小镇的 words');
    let i = 0;
    const blk = s.slice(a, b).replace(ENTRY, (m, en, zh, em, tail) => {
      const r = rows[i++]; if (!r) die('w' + z + ' 的词比 final.json 多');
      const enV = vm.runInNewContext(en), emV = vm.runInNewContext(em);
      if (enV !== r[0]) die('w' + z + ' 第 ' + (i - 1) + ' 个词对不上：' + r[0] + ' / ' + enV);
      if (tail && !/^, \{ pic: 1 \}$/.test(tail)) die('w' + z + ' ' + enV + ' 后面带着别的东西，手改：' + tail);
      nWord++; if (emV !== r[1]) nSwap++; if (r[2]) nPic++;
      return '[' + en + ', ' + zh + ", '" + r[1] + "'" + (r[2] ? ', { pic: 1 }' : '') + ']';
    });
    if (i !== rows.length) die('w' + z + ' 只找到 ' + i + ' 个词，final.json 有 ' + rows.length);
    s = s.slice(0, a) + blk + s.slice(b); at = a + blk.length;
  }
  // 改完的 data.js 读一遍，和 final.json 逐词对
  const sb = { window: {} }; vm.createContext(sb); vm.runInContext(s, sb, { filename: 'data.js' });
  sb.window.WORLDS.forEach((w, z) => w.words.forEach((x, i) => {
    const r = F['w' + z][i], g = isObj(x[x.length - 1]) ? x[x.length - 1] : null;
    if (x[0] !== r[0] || x[2] !== r[1] || !!(g && g.pic) !== !!r[2] || x[1] !== r[4]) die('data.js 改完对不上：w' + z + ' ' + x[0]);
  }));
  if (!DRY) fs.writeFileSync(p, s);
}
console.log((DRY ? '（只看不改）' : '写好了：') + nWord + ' 个词，图够直接 ' + nPic + '，换了图 ' + nSwap + (DRY ? '' : '\n接着跑：node tools/book/build.js，再 node tools/pic/check.js'));
