// 回声岛 · 对战画面截图：真显卡的无头浏览器、真的游戏页、发布的会动的模型，把一场对战的每个阶段拍下来
// 用法：node tools/battle/shots.js [--tag now] [--only 场地,场地] [--view port,land] [--gfx high] [--phases menu,task,hit,ult]
// 图存到 tests/screenshots/battle/<tag>-<场地>-<view>-<阶段>.png
'use strict';
const fs = require('fs'), path = require('path');
const L = require('../look/lib.js');
const argv = process.argv.slice(2), opt = { tag: 'now', view: 'port,land', gfx: 'high', phases: 'intro,menu,task,fly,hit,after' };
for (let i = 0; i < argv.length; i++) opt[argv[i].slice(2)] = argv[++i];
const OUT = path.join(L.ROOT, 'tests', 'screenshots', 'battle');
// 场地：[名字, 第几岛, 我方, 对手, 栖息地 / 训练师…]
const PLACES = [
  ['hello', 0, 'emberpup', 'twigling', { hab: 'grass' }],
  ['snow', 11, 'tidalfin', 'voltlion', { hab: 'grass' }],
  ['cave', 3, 'flamewolf', 'gemmy', { hab: 'cave' }],
  ['city', 9, 'thunderwing', 'buzzbee', { hab: 'grass' }],
  ['sea', 8, 'tidalfin', 'bubbly', { hab: 'water' }],
];
const VP = { port: { width: 402, height: 874 }, land: { width: 874, height: 402 } };
(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const { s, base } = await L.serve(), br = await L.launch(), only = opt.only ? opt.only.split(',') : null;
  for (const v of opt.view.split(',')) for (const [name, z, me, fo, o] of PLACES) {
    if (only && !only.includes(name)) continue;
    const t = await L.open(br, base, { look: 'new', gfx: opt.gfx, vp: VP[v], dsf: 2, save: { lead: me } }), p = t.p;
    await p.evaluate(([z, fo, o]) => {
      // 我方等级高一点，四个招式都有；能量给满，大招能放
      MonsterGame.battle('wild', z, Object.assign({ onEnd() {}, foes: [MonsterGame.newMon(fo, 28)] }, o));
    }, [z, fo, o]);
    const shot = async ph => { if (opt.phases.split(',').includes(ph)) await p.screenshot({ path: path.join(OUT, [opt.tag, name, v, ph].join('-') + '.png') }); };
    await t.W(1500); await shot('intro');
    await p.waitForFunction(() => document.querySelector('#b-panel [data-act=bMove]'), null, { timeout: 20000 }).catch(() => console.log('  没等到选招', name));
    await t.W(900); await shot('menu');
    await p.evaluate(() => document.querySelector('#b-panel [data-act=bMove]').click()); await t.W(900); await shot('task');
    console.log(name, v, 'errs', t.errs.length);
    await t.ctx.close();
  }
  await br.close(); s.close();
})();
