// 怪兽的家：把 homes-data.json（台词总表，C:/Claude/handoff/openworld/homes/lines 拼好的，别手改）变成游戏用的两样东西：
//   assets/homes/<课>.js        这门课的台词：打招呼、备用句、96 家（homes.js 走到有新朋友的地图才下载）
//   tools/i18n/<语言>/homes.json 界面文字另外五种语言（ui-more.json 是总表里没有的那几句）
// 用法：node tools/homes/build.js        重新生成
//       node tools/homes/build.js check  只检查生成的和现在的一不一样（tests/homes.test.js 用）
'use strict';
const fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..', '..'), rd = f => fs.readFileSync(path.join(ROOT, f), 'utf8');
const LS = ['en', 'es', 'ja', 'zh'], UIS = ['zh', 'zh-Hant', 'en', 'es', 'pt', 'ja', 'id'];
const D = JSON.parse(rd('tools/homes/homes-data.json')), warn = [];

// 课的编号：总表 "4.2"（第 4 座岛第 2 节，岛从 1 数）→ 课里的 "3.2"（岛从 0 数）
const les = s => { const [a, b] = String(s).split('.'); return (a - 1) + '.' + b; };
const HAN = /[㐀-鿿豈-﫿々〆]/;
// ---- 标读音：[[写法, 读音?], …]。对不上的不标（不猜）----
const FURI = {
  '今、何時ですか？': [['今、', 'いま'], ['何時', 'なんじ'], ['ですか？']],
  '音楽が好きです。': [['音楽', 'おんがく'], ['が'], ['好', 'す'], ['きです。']],
  '一日に2回です。': [['一日', 'いちにち'], ['に'], ['2回', 'にかい'], ['です。']],
};
// 日语：假名的地方一个字一个字对上，中间剩下的就是那串汉字（数字）的读音
function kanaSeg(t, r) {
  const say = String(r || '').replace(/[\s、。，．！？!?…「」]/g, ''); if (!say || !HAN.test(t) && !/\d/.test(t)) return null;
  const runs = t.match(/[㐀-鿿豈-﫿々〆\d]+|[^㐀-鿿豈-﫿々〆\d]+/g) || [], H = s => /[㐀-鿿豈-﫿々〆\d]/.test(s);
  const hira = s => s.replace(/[ァ-ヶ]/g, c => String.fromCharCode(c.charCodeAt(0) - 96));
  // 有两种对法的（「一日に2回」里的に）不猜，写在 FURI 里
  if (FURI[t]) return FURI[t].map(p => p.slice());
  const re = q => new RegExp('^' + runs.map(s => (H(s) ? '(.+' + q + ')' : hira(s).replace(/[\s、。，．！？!?…「」]/g, '').replace(/[.*+?^${}()|[\]\\]/g, '\\$&'))).join('') + '$');
  const m = re('?').exec(hira(say)), g = re('').exec(hira(say)); if (!m) return null;
  if (m.join() !== g.join() || runs.some((s, i) => s === '、' && i && H(runs[i - 1]) && H(runs[i + 1] || ''))) { warn.push('ja 有两种对法，写进 FURI：' + t + ' / ' + r); return null; }
  let k = 0; return runs.map(s => (H(s) ? [s, m[++k]] : [s]));
}
// 中文：一个字一个音节；后面的标点跟着前面的字
function pinSeg(t, r) {
  const syl = String(r || '').split(/\s+/).filter(x => x && !/^\{/.test(x)), out = []; let k = 0;
  for (const c of t.match(/\{[A-Z]+\}|[^]/gu)) { if (/^\{/.test(c)) { out.push([c]); continue; } if (HAN.test(c)) out.push([c, syl[k++] || '']); else if (/[A-Za-z0-9]/.test(c)) return null; else if (out.length) out[out.length - 1][0] += c; else out.push([c]); }
  return k === syl.length ? out : null;
}
function seg(l, x, tag) {
  if (l !== 'ja' && l !== 'zh') return null;
  if (l === 'ja' && x.p) return x.p.flatMap(p => (p[1] ? kanaSeg(p[0], p[1]) || [[p[0], p[1]]] : [[p[0]]]));   // 总表分好的块：假名那截不用标
  const s = l === 'ja' ? kanaSeg(x.t, x.r) : pinSeg(x.t, x.r);
  if (!s && HAN.test(x.t)) warn.push(l + ' ' + tag + ' ' + x.t + ' / ' + x.r);
  return s && s.some(p => p[1]) ? s : null;
}
// 一句：t 写法、s 读音块、r 交给手机念的（日语是假名）、m 意思
function one(l, x, tag) {
  const o = { t: x.t }, s = seg(l, x, tag);
  if (s) o.s = s;
  if (l === 'ja' && x.r && x.r !== x.t) o.r = x.r;
  if (x.mean) { o.m = {}; UIS.forEach(u => { if (x.mean[u]) o.m[u] = x.mean[u]; }); }
  if (x.noPicture) o.n = 1;
  return o;
}
// 玩家说的一句：c 概念、les 哪一节教的、also 另外也算对的
const say = (l, c, ls, x, tag) => Object.assign(one(l, x, tag), { c, les: les(ls) }, x.alsoAccept && x.alsoAccept.length ? { also: x.alsoAccept } : null);

function course(l) {
  const out = { hello: [], backup: {}, homes: {} };
  D.hello.forEach(h => { if (h[l]) out.hello.push(say(l, h.concept, h[l].lesson, h[l], 'hello')); });
  Object.keys(D.backup).forEach(z => { const b = D.backup[z]; out.backup[z] = { say: say(l, b.say.concept, b.say.lesson, b.say[l], 'backup ' + z), reply: Object.assign(one(l, b.reply[l], 'backup ' + z), { by: b.reply.by }) }; });
  D.order.forEach(id => {
    const h = D.homes[id], o = { nm: h.names };
    if (h.backup) o.bk = h.backup;
    if (h.own) o.own = say(l, h.own.concept, h.own.lesson, h.own[l], id + ' own');
    if (h.call) o.call = Object.assign(one(l, h.call[l], id + ' call'), { ok: h.call[l].accepts });
    o.lines = {};
    Object.keys(h.lines || {}).forEach(k => { const x = h.lines[k]; if (x[l]) o.lines[k] = Object.assign(one(l, x[l], id + ' ' + k), { by: x.by }); });
    out.homes[id] = o;
  });
  return '// 自动生成：node tools/homes/build.js（来源 tools/homes/homes-data.json），别手改。样子写在 homes.js 开头\n' +
    '(function (g) { (g.ECHO_HOMES = g.ECHO_HOMES || {})[' + JSON.stringify(l) + '] = {\n"hello": ' + JSON.stringify(out.hello) + ',\n"backup": {\n' +
    Object.keys(out.backup).map(k => JSON.stringify(k) + ': ' + JSON.stringify(out.backup[k])).join(',\n') + '\n},\n"homes": {\n' +
    Object.keys(out.homes).map(k => JSON.stringify(k) + ': ' + JSON.stringify(out.homes[k])).join(',\n') + '\n}\n}; })(typeof window !== \'undefined\' ? window : globalThis);\n';
}

// ---- 界面文字：只要 homes.js、monsters.js 里真的有的键（没接的那几步、不用的「快满了」「让它回家」不进来）----
function uiFiles() {
  const src = rd('homes.js') + rd('monsters.js'), more = JSON.parse(rd('tools/homes/ui-more.json')), all = {}, out = {};
  Object.values(D.ui).forEach(g => Object.assign(all, g)); Object.assign(all, more);
  const keys = Object.keys(all).filter(k => src.includes("'" + k + "'"));
  UIS.filter(u => u !== 'zh' && u !== 'en').forEach(u => { const o = {}; keys.forEach(k => { if (all[k][u]) o[k] = all[k][u]; else warn.push('ui ' + u + ' ' + k); }); out['tools/i18n/' + u + '/homes.json'] = JSON.stringify(o, null, 2) + '\n'; });
  return { out, keys, all };
}

const files = {}; LS.forEach(l => { files['assets/homes/' + l + '.js'] = course(l); });
const U = uiFiles(); Object.assign(files, U.out);
// 界面文字的中英文写在 homes.js / monsters.js 里：要和总表一个字不差
const hs = rd('homes.js') + rd('monsters.js');
U.keys.forEach(k => ['zh', 'en'].forEach(u => { const t = U.all[k][u]; if (t && !hs.includes(JSON.stringify(t).slice(1, -1).replace(/\\"/g, '"')) && !hs.includes(t.replace(/'/g, "\\'"))) warn.push('ui ' + u + ' ' + k + ' 和总表不一样：' + t); }));
const same = (a, b) => a.replace(/\r\n/g, '\n') === b.replace(/\r\n/g, '\n');
if (process.argv[2] === 'check') {
  const bad = Object.keys(files).filter(f => !fs.existsSync(path.join(ROOT, f)) || !same(rd(f), files[f]));
  if (bad.length || warn.length) { console.log('要重新生成：' + bad.join(' ') + '\n' + warn.join('\n')); process.exit(1); }
  console.log('ok ' + Object.keys(files).length + ' files, ' + U.keys.length + ' ui keys');
} else {
  Object.keys(files).forEach(f => { const p = path.join(ROOT, f); fs.mkdirSync(path.dirname(p), { recursive: true }); fs.writeFileSync(p, files[f]); console.log(f, Math.round(Buffer.byteLength(files[f]) / 1024) + ' KB'); });
  if (warn.length) console.log('没标上读音 / 缺的：' + warn.length + '\n' + warn.slice(0, 40).join('\n'));
}
