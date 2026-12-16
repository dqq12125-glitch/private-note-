// 回声岛 · 新画风的屋里（world3d-in.js）拍一圈：屋子、休息站、商店、13 个挑战馆、洞穴、基地、神殿、海底、冠军赛，拼成接触印样
//   node tools/look/indoor.js [地图:x,y[:面朝][:转多少度] …] [--land 0|1|2] [--gfx high] [--tag a] [--set halls] [--base 1]
// 不给地图就拍 SETS 里的全部；--land 1 横屏、2 竖屏横屏都拍；--flash 1 黑洞穴里点着灯；--ui 0 把操作按钮藏起来
// 单张在 tests/screenshots/look/in/<地图>-….png，拼好的在 tests/screenshots/look/in-<组>-<p|l>[-tag].png
const fs = require('fs'), path = require('path');
const L = require('./lib');
const argv = process.argv.slice(2), opt = { gfx: 'high', tag: '', land: '0', set: '', flash: '', ui: '1', cols: '' }, pos = [];
for (let i = 0; i < argv.length; i++) { if (argv[i].startsWith('--')) opt[argv[i].slice(2)] = argv[++i]; else pos.push(argv[i]); }
const SETS = {
  rooms: ['i0H:4,5', 'i0A:4,5', 'i0C:5,6', 'i0M:5,5', 'i2H:4,5', 'i7H:4,5', 'i8H:4,5', 'i11H:4,5', 'i3A:12,9', 'i4A:5,6', 'i6A:5,7', 'i5A:7,8'],
  halls: ['i0G:6,8', 'i1G:6,12', 'i2G:8,14', 'i3G:7,14', 'i4G:8,12', 'i5G:7,10', 'i6G:7,9', 'i7G:7,9', 'i8G:7,16', 'i9G:7,11', 'i10G:7,10', 'i11G:7,11', 'i12G:6,10'],
  caves: ['c0:15,17', 'c3:15,20', 'c10:18,20', 'd6a:16,16', 'h8a:15,12', 'h8b:14,8', 'd12a:14,14', 'd12b:7,9', 'v2:20,20', 'v3:18,14'],
  sea: ['u7:8,10', 'u9:20,12', 'u7:4,16'],
  league: ['i12L:5,7', 'i121:4,5', 'i122:4,5', 'i123:4,5', 'i124:4,5', 'i125:4,5', 'vLC:4,5', 'vLM:4,5'],
};

(async () => {
  const dir = path.join(L.OUT, 'in'); fs.mkdirSync(dir, { recursive: true });
  const { s, base } = await L.serve(), browser = await L.launch();
  const groups = pos.length ? { pick: pos } : opt.set ? Object.fromEntries(opt.set.split(',').map(k => [k, SETS[k]])) : SETS;
  for (const land of opt.land === '2' ? [0, 1] : [+opt.land]) {
    const vp = land ? { width: 920, height: 420 } : { width: 420, height: 920 };
    let t = null;
    for (const [g, list] of Object.entries(groups)) {
      const files = []; let cur = '';
      for (const a of list) {
        const [map, xy, face, deg] = a.split(':'), [x, y] = xy.split(',').map(Number);
        try {
          if (!t) { t = await L.open(browser, base, { look: 'new', gfx: opt.gfx, vp }); await t.W(3000); }
          const inWorld = () => t.p.evaluate(() => document.body.className.includes('scr-world'));
          if (!(await inWorld())) { await t.ctx.close(); t = await L.open(browser, base, { look: 'new', gfx: opt.gfx, vp }); await t.W(3000); cur = ''; }   // 剧情里开打了：重新打开
          if (map !== cur) { await t.go(map, 'start'); cur = map; await t.W(900); }
          await t.p.evaluate(f => { const M = EchoWorld._debug().M; M._flash = !!f; }, opt.flash === '1');
          // 站得住的最近一格
          const q = await t.p.evaluate(([x, y]) => { const M = EchoWorld._debug().M, ok = (a, b) => M.grid[b] && M.grid[b][a] && EchoMaps.WALK.includes(M.grid[b][a]) && !'e^%'.includes(M.grid[b][a]) && !M.npcs.some(n => n.x === a && n.y === b); for (let r = 0; r < 12; r++) for (let j = -r; j <= r; j++) for (let i = -r; i <= r; i++) if (Math.max(Math.abs(i), Math.abs(j)) === r && ok(x + i, y + j)) return [x + i, y + j]; return [x, y]; }, [x, y]);
          await t.tp(q[0], q[1], face || 'up');
          await t.p.evaluate(([d, ui]) => { const D = EchoWorld._debug(); D.M.npcs.forEach(n => { n.nextTurn = performance.now() + 120000; }); if (d) D.R.orbit('set', d * Math.PI / 180); document.body.classList.toggle('echo-shot-noui', !ui); }, [+(deg || 0), opt.ui !== '0']);
          if (opt.ui === '0') await t.p.addStyleTag({ content: '.echo-shot-noui #world > :not(#w-view){visibility:hidden!important}' });
          await t.W(1300); await t.closeDlg();
          const f = path.join(dir, map + '-' + q.join('-') + (deg ? '-r' + deg : '') + (land ? '-l' : '-p') + (opt.tag ? '-' + opt.tag : '') + '.png');
          await t.shot(f); files.push([a, f]);
          const i = await t.info(), pr = await t.probe(), db = await t.dbg();
          console.log(a.padEnd(16), db.using, 'calls', i.calls, 'tris', i.tris, pr ? 'build ' + pr.buildMs + 'ms tex ' + pr.texMB + 'MB lamps ' + pr.look.lamps : '', t.errs.length ? 'ERR ' + t.errs.splice(0).slice(-1)[0].slice(0, 400) : '');
        } catch (e) { console.log(a, 'FAIL', String(e).slice(0, 300), t ? t.errs.slice(-1).join(' ').slice(0, 400) : ''); try { await t.ctx.close(); } catch (e2) { /* 忽略 */ } t = null; cur = ''; }
      }
      if (files.length > 1) {
        const cols = +opt.cols || (land ? 3 : 5), w = land ? 620 : 300, pg = await browser.newPage({ viewport: { width: cols * (w + 6) + 6, height: 800 } });
        await pg.setContent('<style>body{margin:3px;background:#222;display:flex;flex-wrap:wrap}figure{margin:3px;width:' + w + 'px}img{width:100%;display:block}figcaption{color:#fff;font:12px sans-serif}</style>' + files.map(([a, f]) => '<figure><img src="data:image/png;base64,' + fs.readFileSync(f).toString('base64') + '"><figcaption>' + a + '</figcaption></figure>').join(''));
        await pg.waitForTimeout(400);
        const out = path.join(L.OUT, 'in-' + g + '-' + (land ? 'l' : 'p') + (opt.tag ? '-' + opt.tag : '') + '.jpg');
        await pg.screenshot({ path: out, fullPage: true, type: 'jpeg', quality: 86 }); await pg.close(); console.log('→', out);
      }
    }
    if (t) await t.ctx.close();
  }
  await browser.close(); s.close();
})().catch(e => { console.error(e); process.exit(1); });
