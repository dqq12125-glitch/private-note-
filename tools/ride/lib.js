// 坐骑工具（seat.js、sheet.js）共用：打开 page.html。显卡和截图的参数和 tools/look 一样
const fs = require('fs'), path = require('path'), look = require('../look/lib.js');
const HERE = __dirname, ROOT = look.ROOT;
async function open(o) {
  const { s, base } = await look.serve(), b = await look.launch(o), p = await b.newPage({ viewport: { width: 400, height: 300 } });
  p.on('pageerror', e => console.log('[err]', e.message)); p.on('console', m => { if (m.type() === 'error') console.log('[console]', m.text().slice(0, 600)); });
  await p.goto(base + '/tools/ride/page.html'); await p.waitForFunction(() => window.RideLab && window.Mon3D); await p.evaluate(() => Mon3D.ready);
  return { p, close: async () => { await b.close(); s.close(); } };
}
const save = (file, url) => { fs.mkdirSync(path.dirname(file), { recursive: true }); fs.writeFileSync(file, Buffer.from(url.split(',')[1], 'base64')); console.log(file); };
const J = f => JSON.parse(fs.readFileSync(path.join(HERE, f), 'utf8'));
module.exports = { open, save, J, HERE, ROOT };
