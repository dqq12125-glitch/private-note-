// 拍样张：node tools/ride/sheet.js <存到哪> [id…] [--clip run] [--fits 换着衣服坐]。每只一行：骑着的侧面、正面、上面、背后、斜前面；要自己看过图才算好
const L = require('./lib.js'), path = require('path');
(async () => {
  const a = process.argv.slice(2), out = a.shift(), ci = a.indexOf('--clip'), clip = ci >= 0 ? a.splice(ci, 2)[1] : 'idle', D = require('../../ride-data.js'), ids = a.length ? a : Object.keys(D.run), t = await L.open();
  try {
    // --fits：同一只（默认看门犬）、女孩和每一套衣服都坐一遍
    if (a.includes('--fits')) { const id = a.find(q => q !== '--fits') || 'watchdog', fits = ['', ...require('../../wardrobe.js').IDS]; const u = await t.p.evaluate(async ([id, fits, clip]) => { const rows = []; for (const g of ['girl', 'boy']) for (const v of [['side'], ['q']]) { const row = []; for (const f of fits) row.push((await RideLab.shots(id, { clip, k: .3, look: Object.assign({}, EchoPeople.LOOKS[g], f ? { fit: f } : {}) }, v, 210))[0]); rows.push(row); } return RideLab.sheet(rows, 210, ['girl', '', 'boy', '']); }, [id, fits, clip]); L.save(path.join(out, 'fits-' + id + '-' + clip + '.jpg'), u); return; }
    for (let i = 0; i < ids.length; i += 4) {
      const u = await t.p.evaluate(async ([ids, clip]) => { const rows = []; for (const id of ids) rows.push(await RideLab.shots(id, { clip, k: clip === 'idle' ? 0 : .3, look: 'boy' }, ['side', 'front', 'above', 'back', 'q'], 330)); return RideLab.sheet(rows, 330, ids.map(q => q + ' · ' + clip)); }, [ids.slice(i, i + 4), clip]);
      L.save(path.join(out, 'sheet-' + clip + '-' + (i / 4 + 1) + (ids.length < 5 ? '-' + ids[0] : '') + '.jpg'), u);
    }
  } finally { await t.close(); }
})();
