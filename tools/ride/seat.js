// 量座位：node tools/ride/seat.js [id…]
// 坐在背上哪儿（前后 z、左右 x）是人看着图挑的，写在 seats.json 每只的 hand 里；这里照着它在真的模型上量：坐多高、背多宽、前面多高、座位长在哪根骨头上，写回 m。
// scan <id>：把背上从后到前一溜的高度打出来，挑位置用。模型换了、hand 改了都要重跑一遍，再跑 build-data.js
const fs = require('fs'), path = require('path'), L = require('./lib.js');
(async () => {
  const src = L.J('mounts-src.json'), F = path.join(L.HERE, 'seats.json'), seats = JSON.parse(fs.readFileSync(F, 'utf8')), args = process.argv.slice(2), t = await L.open();
  try {
    if (args[0] === 'scan') { for (const id of args.slice(1)) { const m = src.mounts.find(q => q.id === id), r = await t.p.evaluate(([id, h, y]) => RideLab.scan(id, h, y), [id, m.height, (seats[id] && seats[id].hand.yaw) || 0]); console.log(id, r.low, r.top); r.rows.forEach(q => console.log(q.join('\t'))); } return; }
    for (const id of args.length ? args : Object.keys(seats)) {
      const m = src.mounts.find(q => q.id === id), h = seats[id].hand, r = await t.p.evaluate(([id, o]) => RideLab.measure(id, o), [id, Object.assign({ h: m.height }, h)]); Object.assign(r, await t.p.evaluate(([id, o]) => RideLab.reach(id, o), [id, Object.assign({ h: m.height }, h)]));
      seats[id].m = r; console.log(id, 'y', r.y, 'slope', r.slope, 'b', r.b, 'half', r.half.join(' '), 'cz', r.cz.join(' '), 'nose', r.nose, r.rear, 'stride', r.stride.walk, r.stride.run, r.sec.walk, r.sec.run);
    }
    fs.writeFileSync(F, '{\n' + Object.keys(seats).map(k => ' ' + JSON.stringify(k) + ': ' + JSON.stringify(seats[k])).join(',\n') + '\n}\n');
  } finally { await t.close(); }
})();
