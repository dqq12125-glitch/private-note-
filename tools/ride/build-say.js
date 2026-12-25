// 骑着跑要说、要听的句子：node tools/ride/build-say.js [--check]
// say-src.json → ride-say.js。只有「跑」和「再来一次」两句要开口，h1–h4 是守卫雨果的话；别的本领以后再加
// --check：和现在的文件不一样、少了哪种语言、读音对不上，就报错退出（测试用）
'use strict';
const fs = require('fs'), path = require('path'), HERE = __dirname, ROOT = path.join(HERE, '..', '..');
const APP = ['zh', 'zh-Hant', 'en', 'es', 'pt', 'ja', 'id'], COURSE = ['en', 'es', 'ja', 'zh'], SAY = ['run', 'again'];
function build() {
  const s = JSON.parse(fs.readFileSync(path.join(HERE, 'say-src.json'), 'utf8')), err = [], L = s.lines, out = {};
  for (const id of Object.keys(L)) {
    const x = L[id], o = (out[id] = { mean: x.mean }); if (x.meanBy) o.meanBy = x.meanBy;
    [x.mean].concat(Object.values(x.meanBy || {})).forEach(m => APP.forEach(l => { if (!m[l]) err.push(id + ' 没有意思 ' + l); else if (/\{mon\}/.test(m[l]) !== /\{mon\}/.test(x.en.t)) err.push(id + ' 意思里的 {mon} ' + l); }));
    for (const c of COURSE) {
      const q = x[c]; if (!q || !q.t) { err.push(id + '.' + c + ' 空'); continue; }
      const y = (o[c] = { t: q.t }); if (q.seg) { y.seg = q.seg; y.r = q.r; if (q.seg.join('') !== q.t || q.seg.length !== q.r.length) err.push(id + '.' + c + ' 分词对不上'); }
      if ((c === 'ja' || c === 'zh') && !q.seg) err.push(id + '.' + c + ' 没有读音');
      if (SAY.includes(id)) { ['say', 'must', 'hear'].forEach(k => { y[k] = q[k]; if (!q[k]) err.push(id + '.' + c + ' 没有 ' + k); }); y.accepts = q.accepts.map(a => (a.r ? { t: a.t, r: a.r } : { t: a.t })); if (q.accepts[0].t !== q.say) err.push(id + '.' + c + ' 第一个说法要和 say 一样'); }
    }
  }
  if (err.length) throw new Error(err.join('\n'));
  const J = JSON.stringify;
  return '// 骑着跑要说、要听的句子。自动生成（node tools/ride/build-say.js），别手改：改 tools/ride/say-src.json\n// @i18n-content 四门课的句子和它们在七种界面语言里的意思；{mon} 换成怪兽的名字\n(function (G) {\n  const S = {\n    lines: {\n' +
    Object.keys(out).map(k => '      ' + k + ': ' + J(out[k])).join(',\n') + '\n    },\n    alt: ' + J(s.alt) + ',\n  };\n  if (typeof module !== \'undefined\' && module.exports) module.exports = S; G.EchoRideSay = S;\n})(typeof window !== \'undefined\' ? window : globalThis);\n';
}
module.exports = { build };
if (require.main === module) {
  const F = path.join(ROOT, 'ride-say.js'), t = build(), was = fs.existsSync(F) ? fs.readFileSync(F, 'utf8').replace(/\r\n/g, '\n') : '';
  if (process.argv.includes('--check')) { if (was !== t) { console.error('ride-say.js 不是最新的：跑 node tools/ride/build-say.js'); process.exit(1); } console.log('ride-say.js 是最新的'); }
  else { fs.writeFileSync(F, t); console.log('写好了 ride-say.js', (t.length / 1024).toFixed(1) + ' KB'); }
}
