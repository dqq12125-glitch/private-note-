// 回声岛 · 人物新模型检查图：tools/people3d.html 的拼图（游戏里的 people3d.js、动作、描边），模型从 art/people4 换进去
// 用法：node tools/people4/sheet.js <kind,...> [--only boy,girl] [--out 目录] [--size 300] [--yaw 25] [--dir art/people4] [--old]
//   kind：cast turn gait states heads；--old 不换（看老模型，同样的拼图）
const path = require('path'), fs = require('fs'), S = require('./srv');
const { chromium } = require(path.join(S.ROOT, 'node_modules', 'playwright'));
const argv = process.argv.slice(2), opt = {}, kinds = [];
for (let i = 0; i < argv.length; i++) { const a = argv[i]; if (a === '--old') opt.old = 1; else if (a.startsWith('--')) opt[a.slice(2)] = argv[++i]; else kinds.push(...a.split(',')); }
if (!kinds.length) kinds.push('turn');
(async () => {
  const out = path.resolve(opt.out || path.join(S.ROOT, 'tests', 'screenshots', 'people4')); fs.mkdirSync(out, { recursive: true });
  const { s, base } = await S.serve({ dir: opt.old ? '__none__' : opt.dir });
  const b = await chromium.launch({ args: ['--use-angle=d3d11', '--ignore-gpu-blocklist', '--enable-gpu', '--force-color-profile=srgb'] });
  const p = await (await b.newContext({ viewport: { width: 2600, height: 1600 } })).newPage(); let errs = 0;
  p.on('pageerror', e => { errs++; console.log('  [err]', e.message.slice(0, 400)); });
  p.on('console', m => { if (m.type() === 'error' || /WebGL|GL_|shader/i.test(m.text())) console.log('  [console]', m.text().slice(0, 600)); });
  for (const kind of kinds) {
    const q = new URLSearchParams({ sheet: kind, dpr: opt.dpr || 1 }); ['only', 'size', 'yaw', 'cols', 'fy', 'fh'].forEach(k => { if (opt[k]) q.set(k, opt[k]); });
    await p.goto(base + '/tools/people3d.html?' + q); await p.waitForFunction(() => window.P3D && P3D.ready, null, { timeout: 120000 });
    const f = path.join(out, kind + (opt.tag ? '-' + opt.tag : '') + '.png'), n = await p.evaluate(() => [P3D.V.length, P3D.V.filter(v => !v.inst.model).length]);
    await p.locator('#stage').screenshot({ path: f }); console.log(f, n[0] + ' 格' + (n[1] ? '，' + n[1] + ' 个没读到模型' : ''));
  }
  await b.close(); s.close(); if (errs) { console.log('页面报错 ' + errs + ' 处'); process.exitCode = 1; }
})().catch(e => { console.log('FAIL', e.message.split('\n')[0]); process.exit(1); });
