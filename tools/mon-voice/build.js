// 怪兽台词（mon-talk.js / mon-cry.js 说的那些）的生成工具：把录音和台词文字整理成游戏能直接用的样子。
//
//   node tools/mon-voice/build.js [--src 材料目录] [--out dist/voice-mon] [--lang en,es,ja,zh] [--only 怪兽,怪兽] [--extra 台词.json] [--py python.exe] [--quiet]
//       → <out>/<学的语言>/index.json   { 怪兽: { 台词: 毫秒 } }              有录音、也有文字的才写进去
//         <out>/<学的语言>/lines.json   { 怪兽: { 台词: { zh, en, … } } }     这一句在七种界面语言里的写法（学的语言的原句也在里面）
//         <out>/<学的语言>/<怪兽>/<台词>.ogg                                 录音的一份拷贝
//
// 材料目录（只读，别的活儿可能正在换录音）：lines-all.json（{ 怪兽: { lines: { 台词: { en, es, ja, jaSay, zh, pt, id, zh-Hant } } } }）
//   和 voice-mon/<语言>/<怪兽>/<台词>.ogg。所以先拷一份出来，后面打课程包（tools/pack/build.js --mon <out>/<语言>）只读这份拷贝。
//   jaSay 是给合成声音看的写法，不进游戏。时长从录音里量（最后一页的位置），不抄材料里的表。
//   录音正写到一半（最后一页没有结束标记）、不是 Opus：这一句不要，列出来，退出码 1。
// 中文那门多一项 py：整句的拼音，一个字一个音（tools/mon-voice/pinyin.py 算的，要本机那套装了 jieba 和 pypinyin 的 Python，--py 指过去）。
//   那套 Python 不在：照样出，只是没有 py，游戏里只有课程教过的词有拼音；会说一声。
// --extra：别的台词表（{ 怪兽: { 台词: { … } } }），补 lines-all.json 里没有的（天上打招呼的 sky）；不给就不带。
// 本机要在没有课程包的网页上听：--out assets/voice-mon（.gitignore 挡着，不进仓库；安装包也不带，见 tools/pack/SPEC.md）。
'use strict';
const fs = require('fs'), path = require('path'), { spawnSync } = require('child_process');
const ROOT = path.resolve(__dirname, '..', '..');
const LANGS = ['en', 'es', 'ja', 'zh'], TEXT = ['zh', 'en', 'es', 'id', 'ja', 'pt', 'zh-Hant'];
const OK_ID = /^[a-z0-9]+$/;

function args(argv) {
  const o = { src: 'C:/Claude/handoff/monvoice/all', out: path.join(ROOT, 'dist', 'voice-mon'), langs: LANGS, only: null, extra: '', py: 'D:/Claude/tools/kokoro/Scripts/python.exe', quiet: false };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i], v = () => { const x = argv[++i]; if (x === undefined) throw new Error(a + ' 后面要跟一个值'); return x; };
    if (a === '--src') o.src = path.resolve(v());
    else if (a === '--out') o.out = path.resolve(v());
    else if (a === '--lang') o.langs = v().split(',').filter(Boolean);
    else if (a === '--only') o.only = v().split(',').filter(Boolean);
    else if (a === '--extra') o.extra = path.resolve(v());
    else if (a === '--py') o.py = v();
    else if (a === '--quiet') o.quiet = true;
    else throw new Error('不认识的参数 ' + a);
  }
  const bad = o.langs.filter(l => !LANGS.includes(l)); if (bad.length) throw new Error('没有这门语言的录音：' + bad.join('、'));
  return o;
}
// Ogg Opus 有多少毫秒：最后一页的位置减掉开头要跳过的（48 kHz）。不是 Opus、没写完：0
function oggMs(b) {
  const last = b.lastIndexOf('OggS'), head = b.indexOf('OpusHead');
  if (b.toString('latin1', 0, 4) !== 'OggS' || head < 0 || last < 0 || last + 27 > b.length || !(b[last + 5] & 4)) return 0;
  const segs = b[last + 26]; let body = 0;
  if (last + 27 + segs > b.length) return 0;
  for (let i = 0; i < segs; i++) body += b[last + 27 + i];
  if (last + 27 + segs + body > b.length) return 0;
  return Math.max(0, Math.round((Number(b.readBigUInt64LE(last + 6)) - b.readUInt16LE(head + 10)) / 48));
}
// 一批中文句子的拼音；算不了给 null
function pinyin(texts, py) {
  if (!py || !texts.length) return null;
  const r = spawnSync(py, ['-X', 'utf8', '-B', path.join(__dirname, 'pinyin.py')], { input: JSON.stringify(texts), encoding: 'utf8', maxBuffer: 1 << 26, windowsHide: true });
  try { const a = JSON.parse(r.stdout); return a.length === texts.length ? a : null; } catch (e) { return null; }
}
const sort = o => Object.fromEntries(Object.keys(o).sort().map(k => [k, o[k]]));

function build(o) {
  const all = JSON.parse(fs.readFileSync(path.join(o.src, 'lines-all.json'), 'utf8')), extra = o.extra ? JSON.parse(fs.readFileSync(o.extra, 'utf8')) : {};
  const words = {};
  for (const m of Object.keys(all)) words[m] = Object.assign({}, all[m].lines);
  for (const m of Object.keys(extra)) { words[m] = words[m] || {}; for (const k of Object.keys(extra[m])) if (!words[m][k]) words[m][k] = extra[m][k]; }
  const ids = Object.keys(words).filter(m => !o.only || o.only.includes(m)).sort(), out = [];
  const miss = (o.only || []).filter(m => !words[m]); if (miss.length) throw new Error('台词表里没有：' + miss.join('、'));
  for (const l of o.langs) {
    const from = path.join(o.src, 'voice-mon', l), to = path.join(o.out, l), index = {}, lines = {}, bad = [], none = [];
    let n = 0, bytes = 0;
    for (const m of ids) {
      if (!OK_ID.test(m)) throw new Error('怪兽编号写法不对：' + m);
      for (const k of Object.keys(words[m]).sort()) {
        if (!OK_ID.test(k)) throw new Error(m + ' 的台词名写法不对：' + k);
        const f = path.join(from, m, k + '.ogg'), w = words[m][k];
        if (!fs.existsSync(f)) { none.push(m + '/' + k); continue; }
        if (!TEXT.every(x => typeof w[x] === 'string' && w[x].trim())) { bad.push(m + '/' + k + '（文字不全）'); continue; }
        const b = fs.readFileSync(f), ms = oggMs(b);
        if (!ms) { bad.push(m + '/' + k + '（录音坏了或者正在写）'); continue; }
        const dst = path.join(to, m, k + '.ogg');
        fs.mkdirSync(path.dirname(dst), { recursive: true });
        fs.writeFileSync(dst, b);
        (index[m] = index[m] || {})[k] = ms;
        (lines[m] = lines[m] || {})[k] = Object.fromEntries(TEXT.map(x => [x, w[x].trim()]));
        n++; bytes += b.length;
      }
    }
    let py = 0;
    if (l === 'zh') {
      const all = Object.values(lines).flatMap(x => Object.values(x)), r = pinyin(all.map(x => x.zh), o.py);
      if (r) all.forEach((x, i) => { x.py = r[i]; py++; });
    }
    fs.mkdirSync(to, { recursive: true });
    fs.writeFileSync(path.join(to, 'index.json'), JSON.stringify(sort(index)) + '\n');
    fs.writeFileSync(path.join(to, 'lines.json'), JSON.stringify(sort(lines)) + '\n');
    out.push({ lang: l, dir: to, mons: Object.keys(index).length, n, bytes, bad, none, py });
  }
  return out;
}
module.exports = { args, build, oggMs, pinyin, LANGS, TEXT };
if (require.main === module) {
  try {
    const o = args(process.argv.slice(2)), rs = build(o); let bad = 0;
    for (const r of rs) {
      bad += r.bad.length;
      if (!o.quiet) console.log(r.lang + '：' + r.mons + ' 只 ' + r.n + ' 句，' + (r.bytes / 1048576).toFixed(1) + ' MiB → ' + r.dir.replace(/\\/g, '/') + (r.none.length ? '；没有录音 ' + r.none.length + ' 句' : ''));
      if (r.lang === 'zh' && r.n && !r.py) console.log('  ! 没有拼音：' + o.py + ' 用不了（游戏里只有课程教过的词有拼音）');
      if (r.bad.length) console.log('  ✗ 没放进去 ' + r.bad.length + ' 句：' + r.bad.slice(0, 20).join('、'));
    }
    if (bad) process.exit(1);
  } catch (e) { console.error('mon-voice: ' + e.message); process.exit(1); }
}
