// 回声岛 · 人物模型（assets/people3d + people3d.js 的动作）的检查图：真显卡的无头浏览器打开 tools/people3d.html 的拼图模式，一张张截下来
// 用法：node tools/look/people-shots.js [cast,turn,gait,states,heads] [--only boy,girl] [--size 300] [--yaw 25] [--cols 10] [--dpr 1] [--tag x]
//   cast 全部人物 · turn 转一圈 · gait 走和跑各一圈（脚滑不滑） · states 各种状态 · heads 头部近看
// 图存在 tests/screenshots/look/people-*.png。改了 people3d.js 或重新发布了人物要重拍、看图。
const path = require('path'), fs = require('fs'), L = require('./lib');
const argv = process.argv.slice(2), opt = {}, kinds = [];
for (let i = 0; i < argv.length; i++) { const a = argv[i]; if (a.startsWith('--')) opt[a.slice(2)] = argv[++i]; else kinds.push(...a.split(',')); }
if (!kinds.length) kinds.push('cast', 'turn', 'gait', 'states', 'heads');
(async () => {
  fs.mkdirSync(L.OUT, { recursive: true });
  const { s, base } = await L.serve(), b = await L.launch(), ctx = await b.newContext({ viewport: { width: 2600, height: 1600 } }), p = await ctx.newPage(); let errs = 0;
  p.on('pageerror', e => { errs++; console.log('  [err]', e.message.slice(0, 400)); });
  p.on('console', m => { if (m.type() === 'error' || /WebGL|GL_|shader/i.test(m.text())) console.log('  [console]', m.text().slice(0, 600)); });
  for (const kind of kinds) {
    const q = new URLSearchParams({ sheet: kind, dpr: opt.dpr || 1 }); ['only', 'size', 'yaw', 'cols'].forEach(k => { if (opt[k]) q.set(k, opt[k]); });
    await p.goto(base + '/tools/people3d.html?' + q); await p.waitForFunction(() => window.P3D && P3D.ready, null, { timeout: 120000 });
    const f = path.join(L.OUT, 'people-' + kind + (opt.tag ? '-' + opt.tag : '') + '.png'), n = await p.evaluate(() => [P3D.V.length, P3D.V.filter(v => !v.inst.model).length]);
    await p.locator('#stage').screenshot({ path: f }); console.log(path.relative(L.ROOT, f), n[0] + ' 格' + (n[1] ? '，' + n[1] + ' 个没读到模型（用了代码搭的）' : ''));
  }
  await b.close(); s.close(); if (errs) { console.log('页面报错 ' + errs + ' 处'); process.exitCode = 1; }
})().catch(e => { console.log('FAIL', e.message.split('\n')[0]); process.exit(1); });
