// 坐骑的数据表：node tools/ride/build-data.js [--check]
// mounts-src.json（设计稿的表）+ seats.json（量好的座位）+ assets/mon3d 里模型真的有哪些动作 + dex.js（这一版有没有这只、谁长大成谁）→ ride-data.js
// --check：和现在的文件不一样就报错退出（测试用）
const fs = require('fs'), path = require('path'), vm = require('vm');
const HERE = __dirname, ROOT = path.join(HERE, '..', '..'), J = f => JSON.parse(fs.readFileSync(path.join(HERE, f), 'utf8'));
// 模型文件头里写的动作名字
function clips(id) {
  const f = path.join(ROOT, 'assets', 'mon3d', id + '.glb'); if (!fs.existsSync(f)) return null;
  const fd = fs.openSync(f, 'r'), h = Buffer.alloc(20); fs.readSync(fd, h, 0, 20, 0); const n = h.readUInt32LE(12), b = Buffer.alloc(n); fs.readSync(fd, b, 0, n, 20); fs.closeSync(fd);
  return (JSON.parse(b.toString('utf8')).animations || []).map(a => a.name);
}
let WHY = {};   // 说好能骑、现在还不能的是为什么（测试看的，不写进游戏）
function build() {
  const src = J('mounts-src.json'), seats = J('seats.json'), ctx = {}; ctx.window = ctx; vm.createContext(ctx); vm.runInContext(fs.readFileSync(path.join(ROOT, 'dex.js'), 'utf8'), ctx); const D = ctx.DEX;
  const run = {}, no = (WHY = {}), later = {}, GAIT = { hopfrog: 'hop' };
  // 新模型的名单（publish.js 写的）：老模型的动作和身材都不对，不骑
  const fresh = new Set([].concat(...Object.values({ a: JSON.parse(fs.readFileSync(path.join(ROOT, 'assets', 'mon3d', 'new.json'), 'utf8')) }).map(a => (Array.isArray(a) ? a : a.ids || Object.keys(a)))));
  for (const m of src.mounts) {
    if (!m.canNow.includes('跑') || !D.byId[m.id]) continue;   // 这一版里没有的，一个字都不写进去
    const c = clips(m.id), s = seats[m.id] && seats[m.id].m;
    if (!c || !fresh.has(m.id)) { no[m.id] = 'model'; continue; } if (!c.includes('run') || !c.includes('walk')) { no[m.id] = 'clip'; continue; } if (!s) { no[m.id] = 'seat'; continue; }
    const h = seats[m.id].hand, o = {}; ['style', 'feet', 'knee', 'hands', 'lean', 'toe', 'up', 'slope', 'tail', 'nod'].forEach(k => { if (h[k] != null) o[k] = h[k]; });
    run[m.id] = { h: m.height, small: m.smallHeight, cls: m.dragon ? 'dragon' : m.id === src.speeds.champion[0] ? 'champ' : '', gait: GAIT[m.id] || '', now: 1, kneel: c.includes('kneel') ? 1 : 0, seat: Object.assign({ yaw: h.yaw || 0 }, s, { sec: undefined, stride: undefined, rear: undefined }, o), stride: s.stride };
  }
  // 小时候骑不了、长大了能骑的：一路往上找
  for (const s of D.list) { if (run[s.id]) continue; let q = [s.id], seen = new Set(); while (q.length) { const id = q.shift(); if (seen.has(id)) continue; seen.add(id); if (id !== s.id && run[id]) { later[s.id] = id; break; } ((D.byId[id] || {}).evo || []).forEach(e => q.push(e.to)); } }
  // 背不了的是为什么：这一版里有的、不能背、长大了也不能背的才写
  const wn = J('why-not.json'), nope = {}; ['small', 'stand', 'touch'].forEach(k => { nope[k] = wn[k].split(' ').filter(id => D.byId[id] && !run[id] && !later[id] && !src.mounts.some(m => m.id === id)).join(' '); });
  const row = (o, n) => Object.keys(o).map(k => n + JSON.stringify(k) + ': ' + JSON.stringify(o[k])).join(',\n');
  return '// 坐骑的数据表。自动生成（node tools/ride/build-data.js），别手改：改 tools/ride/mounts-src.json、seats.json\n(function (G) {\n  const D = {\n    v: 1, lent: { run: ' + JSON.stringify(src.lent) + ' },\n    speed: ' + JSON.stringify({ lent: src.speeds.lent, own: src.speeds.own, dragon: src.speeds.dragon, champ: src.speeds.champion[1] }) + ',\n    run: {\n' + row(run, '      ') + '\n    },\n    later: ' + JSON.stringify(later) + ',\n    no: ' + JSON.stringify(nope) + ',\n  };\n  if (typeof module !== \'undefined\' && module.exports) module.exports = D; G.EchoRideData = D;\n})(typeof window !== \'undefined\' ? window : globalThis);\n';
}
module.exports = { build, clips, no: () => { build(); return WHY; } };
if (require.main === module) {
  const F = path.join(ROOT, 'ride-data.js'), t = build(), was = fs.existsSync(F) ? fs.readFileSync(F, 'utf8').replace(/\r\n/g, '\n') : '';
  if (process.argv.includes('--check')) { if (was !== t) { console.error('ride-data.js 不是最新的：跑 node tools/ride/build-data.js'); process.exit(1); } console.log('ride-data.js 是最新的'); }
  else { fs.writeFileSync(F, t); console.log('写好了 ride-data.js', (t.length / 1024).toFixed(1) + ' KB'); }
}
