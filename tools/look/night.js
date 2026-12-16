// 回声岛 · 13 座岛的固定机位，横屏（2556×1179 那种比例）和竖屏各拍一遍，再拼成一张「改之前 | 改之后」的接触印样
// 用法：node tools/look/night.js shoot --tag before [--isle 0,3] [--only t0-plaza] [--view land|port] [--gfx high] [--hud 1] [--free 1]
//       node tools/look/night.js sheet --a before --b after [--view land|port] [--isle …]   → tests/screenshots/look/night-<view>[-n].jpg
//       node tools/look/night.js grid --tag after [--view land] [--cols 3] [--w 640]          → night-grid-<tag>-<view>.jpg（只看一轮，自己挑毛病用）
// --out 换个地方放中间的图（默认 tests/screenshots/look/night/）
const fs = require('fs'), path = require('path');
const L = require('./lib'), ISLES = require('./isles');
const argv = process.argv.slice(2), opt = {}, pos = [];
for (let i = 0; i < argv.length; i++) { if (argv[i].startsWith('--')) opt[argv[i].slice(2)] = argv[++i]; else pos.push(argv[i]); }
const VIEWS = { land: { width: 852, height: 393 }, port: { width: 393, height: 852 } };
const DIR = opt.out || path.join(L.OUT, 'night');
const isles = opt.isle ? opt.isle.split(',').map(n => ISLES.find(q => q.n === +n)) : ISLES;
let spots = [].concat(...isles.map(q => q.spots.slice(0, +(opt.per || 4))));
if (!opt.isle || opt.isle === '0') spots = [['t0-street', '你好岛 · 往北看', 't0', 15, 12, 'up']].concat(spots);
if (opt.only) spots = spots.filter(q => opt.only.split(',').includes(q[0]));
if (opt.at) spots = opt.at.split(';').map(s => { const [m, x, y, d, n] = s.split(','); return [n || m + '_' + x + '_' + y + '_' + (d || 'up'), m, m, +x, +y, d || 'up']; });   // --at t0,12,18,up;r0,6,26,left
const views = opt.view ? [opt.view] : ['land', 'port'];
const YAW = { up: 0, right: -Math.PI / 2, left: Math.PI / 2, down: Math.PI };

async function shoot() {
  fs.mkdirSync(DIR, { recursive: true });
  const { s, base } = await L.serve(), browser = await L.launch();
  for (const v of views) {
    const fresh = async () => { const q = await L.open(browser, base, { look: 'new', gfx: opt.gfx || 'high', vp: VIEWS[v], dsf: +(opt.dsf || 2) }); if (!opt.hud) await q.p.addStyleTag({ content: '#world > *:not(#w-view):not(canvas), #world [id^=w-]:not(#w-view), .toast, #toast { visibility: hidden !important } #w-view, #w-view canvas { visibility: visible !important }' }); await q.W(3500); return q; };
    let t = await fresh(), cur = 't0';
    for (const [name, , map, x, y, dir] of spots) {
      if (map !== cur) {
        await t.go(map, 'start'); cur = map; await t.W(2200);
        if (!(await t.p.evaluate(() => document.body.className.includes('scr-world')))) { await t.ctx.close(); t = await fresh(); await t.go(map, 'start'); await t.W(2500); }
      }
      await t.tp(x, y, dir);
      await t.p.evaluate(() => { const d = EchoWorld._debug(); d.M.npcs.forEach(n => { n.face = 'down'; n.nextTurn = performance.now() + 120000; }); });
      // --yaw：镜头转到主角身后（不写 = 朝正北）
      if (opt.yaw) await t.p.evaluate(o => { const R = EchoWorld._debug().R; R.orbit && R.orbit('set', o); }, opt.yaw === 'behind' ? YAW[dir] : +opt.yaw * Math.PI / 180);
      await t.W(1300); await t.closeDlg();
      await t.p.screenshot({ path: path.join(DIR, name + '-' + v + '-' + (opt.tag || 'now') + '.jpg'), type: 'jpeg', quality: 88 });
      const i = await t.info(); console.log(v, name.padEnd(14), 'calls', i.calls, 'tris', i.tris, 'tex', i.tex, 'geo', i.geo, 'prog', i.prog);
    }
    if (t.errs.length) console.log('报错', t.errs.slice(0, 3).join(' | '));
    await t.ctx.close();
  }
  await browser.close(); s.close();
}
async function page(html, w, file, q) {
  const browser = await L.chromium.launch(), pg = await (await browser.newContext({ viewport: { width: w, height: 800 }, deviceScaleFactor: 1 })).newPage();
  fs.writeFileSync(path.join(DIR, '_sheet.html'), '<meta charset=utf8><style>body{margin:0;background:#16202b;font:600 20px "Microsoft YaHei",sans-serif;color:#fff}img{display:block;border-radius:6px}.g{display:flex;flex-wrap:wrap;gap:10px;padding:10px}b{display:block;color:#ffd76a;font-size:17px;padding:2px 2px 6px}</style>' + html);
  await pg.goto('file:///' + path.join(DIR, '_sheet.html').replace(/\\/g, '/')); await pg.waitForTimeout(400);
  await pg.screenshot({ path: file, fullPage: true, type: 'jpeg', quality: q || 82 }); await browser.close(); console.log('→ ' + file);
}
const has = (n, v, t) => fs.existsSync(path.join(DIR, n + '-' + v + '-' + t + '.jpg'));
async function sheet() {
  for (const v of views) {
    const w = v === 'land' ? 760 : 330, list = spots.filter(q => has(q[0], v, opt.a) && has(q[0], v, opt.b)), per = v === 'land' ? 16 : 12;
    for (let k = 0; k * per < list.length; k++) {
      const cells = list.slice(k * per, (k + 1) * per).map(q => '<div><b>' + q[1] + '</b><div style="display:flex;gap:6px">' + [opt.a, opt.b].map(t => '<img width=' + w + ' src="' + q[0] + '-' + v + '-' + t + '.jpg">').join('') + '</div></div>').join('');
      await page('<div style="padding:12px 14px 0;font-size:26px">回声岛户外 · 左：改之前　右：改之后</div><div class=g style="' + (v === 'land' ? 'flex-direction:column' : '') + '">' + cells + '</div>', v === 'land' ? 1560 : 2070, path.join(L.OUT, 'night-' + v + '-' + (k + 1) + '.jpg'));
    }
  }
}
async function grid() {
  for (const v of views) {
    const w = +(opt.w || (v === 'land' ? 640 : 300)), cols = +(opt.cols || (v === 'land' ? 3 : 6)), list = spots.filter(q => has(q[0], v, opt.tag || 'now'));
    await page('<div class=g>' + list.map(q => '<div><b>' + q[0] + '</b><img width=' + w + ' src="' + q[0] + '-' + v + '-' + (opt.tag || 'now') + '.jpg"></div>').join('') + '</div>', cols * (w + 10) + 12, path.join(DIR, 'grid-' + (opt.tag || 'now') + '-' + v + '.jpg'));
  }
}
({ shoot, sheet, grid })[pos[0] || 'shoot']().catch(e => { console.error(e); process.exit(1); });
