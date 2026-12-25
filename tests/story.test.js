// 开场剧情测试：渡轮上填小岛通行证（选照片 → 写名字 → 念出来）→ 妈妈 → 出门遇到邻居博士 → 选一个贝壳里的伙伴 → 和博士的啃啃鼠练习赛 → 博士送药水 → 1 号路遇到对手
// 最后测老存档：已经有怪兽但没名字的，会补问一次名字
// 运行：node tests/story.test.js
const path = require('path');
const fs = require('fs');
const { chromium } = require('playwright');
const out = path.join(__dirname, 'screenshots');
fs.mkdirSync(out, { recursive: true });
const PAGE = 'file://' + path.join(__dirname, '..', 'index.html');
let fails = 0;
const check = (ok, what) => { console.log((ok ? '✓ ' : '✗ ') + what); if (!ok) fails++; };
(async () => {
  const b = await chromium.launch(process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH } : {});
  const p = await (await b.newContext({ viewport: { width: 390, height: 844 } })).newPage();
  p.setDefaultTimeout(6000);
  const tryClick = async el => { try { await el.click({ timeout: 2000 }); } catch (e) { /* 按钮被换掉了 */ } };
  const errs = [];
  p.on('pageerror', e => errs.push(e.message + ' @ ' + (e.stack || '').split(/\n/).slice(1, 4).join(' ')));
  await p.goto(PAGE);
  await p.evaluate(() => localStorage.setItem('echo-island-v1', JSON.stringify({ seenIntro: true, settings: { tts: 'online', mode: 'self', gfx: '2d', sfx: false, gate: false } })));
  await p.reload(); await p.waitForTimeout(400);
  const dbg = () => p.evaluate(() => { const d = EchoWorld._debug(); return { map: d.M.id, x: d.PL.x, y: d.PL.y, dlg: !!d.dlg, busy: d.busy }; });
  // 读对话英文前先等逐字打完（不然偶尔只读到半句）
  const en = async () => {
    for (let i = 0; i < 60; i++) { if (!(await p.evaluate(() => { const d = window.EchoWorld && EchoWorld._debug && EchoWorld._debug().dlg; return !!(d && d.typing); }))) break; await p.waitForTimeout(80); }
    return p.evaluate(() => { const e = document.querySelector('#w-dlg:not([hidden]) .d-en'); return e ? e.textContent : ''; });
  };
  const typed = async () => { for (let i = 0; i < 50; i++) { const t = await p.evaluate(() => { const d = EchoWorld._debug().dlg; return !!(d && d.typing); }); if (!t) return; await p.waitForTimeout(80); } };
  // 按 A：对话框、过场出来时屏幕上的 A 键会藏起来（点对话框就是 A），这里直接触发 A 键
  const A = async () => { await typed(); await p.evaluate(() => document.querySelector('#world [data-act=wA].ba').click()); await p.waitForTimeout(260); };
  // 一直按 A，直到出现 sel（选项、输入框、说话按钮……）
  const until = async (sel, max = 20) => { for (let i = 0; i < max; i++) { if (await p.$(sel)) return true; await A(); } return !!(await p.$(sel)); };
  const store = () => p.evaluate(() => JSON.parse(localStorage.getItem('echo-island-v1')));

  check(await p.isVisible('.new-game [data-act=wEnter]'), '首页显示「新的冒险」');
  await p.click('.new-game [data-act=wEnter]');
  await p.waitForTimeout(900);
  check(await p.isVisible('#w-scene.intro'), '开场：渡轮上的画面');
  check(/ferry/.test(await en()) && !/Professor Echo|Welcome to the Echo Islands/.test(await en()), '开场先是渡轮，不是博士的自我介绍：' + await en());
  await typed();
  await p.screenshot({ path: out + '/s1-intro.png' });
  check(await until('#w-dlg [data-act=wPick]'), '通行证上选照片（男孩 / 女孩）');
  check(/Which photo is you/.test(await en()), '问的是「哪张照片是你」');
  await p.screenshot({ path: out + '/s2-gender.png' });
  await p.click('#w-dlg [data-act=wPick][data-i="1"]');
  await p.waitForTimeout(400);
  check(await until('#w-dlg .nm'), '问名字');
  await p.screenshot({ path: out + '/s3-name.png' });
  await p.fill('#nm-in', 'coco');
  await p.click('#nm-ok');
  await p.waitForTimeout(300);
  check((await store()).player.name === 'Coco' && (await store()).player.gender === 'girl', '存下了女孩和名字 Coco');
  check(await until('#w-dlg [data-act=wSelfDone]'), '跟着说 My name is Coco');
  check(/My name is Coco/.test(await p.textContent('#w-dlg .say-text')), '台词里换成了名字');
  await p.click('#w-dlg [data-act=wSelfDone]');
  // 妈妈
  for (let i = 0; i < 14; i++) { await typed(); if (/Good morning/.test(await en())) break; await A(); }
  let s = await dbg();
  check(s.map === 'i0H' && /Good morning, Coco/.test(await en()), '在家醒来，妈妈叫名字 ' + s.map + ' ' + await en());
  await p.waitForTimeout(700);
  await p.screenshot({ path: out + '/s4-mom.png' });
  for (let i = 0; i < 6 && (await dbg()).dlg; i++) await A();
  await p.waitForTimeout(300);
  // 走出家门
  await p.evaluate(() => { const d = EchoWorld._debug(); const e = d.M.warps[0]; d.PL.x = d.PL.fx = e.x; d.PL.y = d.PL.fy = e.y - 1; d.FL.x = d.FL.fx = e.x; d.FL.y = d.FL.fy = e.y - 2; });
  await p.keyboard.press('ArrowDown');
  await p.waitForTimeout(1600);
  s = await dbg();
  check(s.map === 't0', '出门来到你好岛');
  for (let i = 0; i < 30 && !(await dbg()).dlg; i++) await p.waitForTimeout(150);   // 博士走过来再开口
  check(/new neighbour/.test(await en()), '邻居回声博士走过来打招呼：' + await en());
  const temps = await p.evaluate(() => EchoWorld._debug().M.npcs.filter(n => n.temp).map(n => n.mon || n.name));
  check(JSON.stringify(temps) === '["Professor Echo"]', '只有博士，没有追着人跑的野生怪兽 ' + JSON.stringify(temps));
  await p.screenshot({ path: out + '/s5-prof.png' });
  check(await until('#w-scene.bag'), '三个贝壳（选伙伴画面）');
  await p.waitForTimeout(500);
  await p.screenshot({ path: out + '/s6-bag.png' });
  const mid = await p.textContent('#bg-prev b');
  await p.keyboard.press('ArrowRight');
  const right = await p.textContent('#bg-prev b');
  check(mid === 'Bubbly' && right === 'Sprouty', '左右键换球（' + mid + ' → ' + right + '）');
  await p.waitForTimeout(400);
  const off = await p.evaluate(() => { const h = document.getElementById('bg-hand').getBoundingClientRect(), b = document.querySelector('.bg-ball.on').getBoundingClientRect(); return Math.round((h.left + h.width / 2) - (b.left + b.width / 2)); });
  check(Math.abs(off) < 12, '手指指着选中的球（偏 ' + off + 'px）');
  await p.keyboard.press('Enter');
  check(/Sprouty is a grass monster\. Will you take it\?/.test(await p.textContent('#bg-box')), '问要不要选 Sprouty');
  await p.screenshot({ path: out + '/s7-ask.png' });
  await p.keyboard.press('Escape');
  check(!(await p.$('#bg-yes')), 'B 键取消');
  // 选中的球一直在摇（无限动画），等「停稳」会偶尔超时：直接点
  await p.click('.bg-ball[data-k="0"]', { force: true });
  await p.click('.bg-ball[data-k="0"]', { force: true });
  await p.click('#bg-yes', { force: true });
  await p.waitForTimeout(1400);
  check(await until('#w-dlg [data-act=wSelfDone]', 3), '对伙伴说 be my partner');
  check(/Emberpup, be my partner!/.test(await p.textContent('#w-dlg .say-text')), '选的是 Emberpup');
  await p.click('#w-dlg [data-act=wSelfDone]');
  for (let i = 0; i < 10 && !(await p.isVisible('#battle')); i++) await A();
  await p.waitForSelector('#battle:not([hidden])', { timeout: 6000 });
  check(!(await p.$('[data-act=bCatch]')) && /Professor Echo/.test(await p.textContent('#battle .th-title')), '第一场是和博士的练习赛（不能收服）');
  check(/Crunchlet/.test(await p.textContent('.hpcard.foe b')), '博士派出啃啃鼠');
  const fight = async () => {
    for (let k = 0; k < 200; k++) {
      await p.waitForTimeout(250);
      if (await p.$('#b-panel [data-act=bEnd]')) return (await p.textContent('#b-panel .b-result')).replace(/\s+/g, ' ');
      const moves = await p.$$('[data-act=bMove]:not([disabled])');
      if (moves.length) { await tryClick(moves[moves.length - 1]); continue; }
      const opt = await p.$('#b-panel .opt[data-act=bOpt]:not(.right):not(.wrong):not(.dim)');
      if (opt && await p.$('#b-rate[hidden]')) { await tryClick(opt); continue; }
      const rate = await p.$('#b-panel [data-act=bRate][data-v="2"]');
      if (rate && await rate.isVisible()) { await tryClick(rate); continue; }
      const def = await p.$('#b-panel [data-act=bDef]:not(.right):not(.wrong):not(.dim)');
      if (def) { await tryClick(def); continue; }
    }
    return 'timeout';
  };
  console.log('  first battle:', await fight());
  await p.click('#b-panel [data-act=bEnd]');
  await p.waitForTimeout(900);
  check(/Coco/.test(await en()), '练习赛以后博士说话：' + await en());
  for (let i = 0; i < 12 && (await dbg()).dlg; i++) await A();
  await p.waitForTimeout(400);
  let st = await store();
  check(st.world.flags['s:starter'] && st.mon.box[0].sp === 'emberpup' && st.mon.potions >= 4, '拿到伙伴和药水，剧情记下了');
  check(await p.evaluate(() => { const d = EchoWorld._debug(); return !!d.M.npcs.find(n => n.id === '1' && n.role === 'talk') && !d.M.npcs.some(n => n.temp && !n.hm); }), '博士回到镇上原来的位置');   // hm：住在这里的怪兽（homes.js），有了伙伴它就出来
  s = await dbg();
  check(!s.busy && !s.dlg, '剧情结束，可以自由走动');

  // ---------- 1 号路遇到对手 ----------
  await p.evaluate(() => EchoWorld._debug().goMap('r0', 'south'));
  await p.waitForTimeout(400);
  check(await p.evaluate(() => { const n = EchoWorld._debug().M.npcs.find(q => q.id === 'rival1'); return !!n && n.x === 12 && n.y === 24 && !EchoWorld._debug().busy; }), '对手先站在 1 号路的小路上，远远就能看见');
  for (let i = 0; i < 24 && !(await dbg()).busy; i++) { await p.keyboard.press('ArrowUp'); await p.waitForTimeout(260); }
  for (let i = 0; i < 40 && !(await dbg()).dlg; i++) await p.waitForTimeout(150);   // 「!」一下、走过来，再开口
  await p.waitForTimeout(300);
  await typed();
  check(/Coco/.test(await en()), '对手跑过来打招呼：' + await en());
  const rv = await p.evaluate(() => { const n = EchoWorld._debug().M.npcs.find(q => q.temp); return n && n.name; });
  check(rv === 'Leo', '选女孩，对手是 Leo');
  await p.screenshot({ path: out + '/s8-rival.png' });
  for (let i = 0; i < 6 && !(await p.isVisible('#battle')); i++) await A();
  await p.waitForSelector('#battle:not([hidden])', { timeout: 6000 });
  const foe = await p.textContent('.hpcard.foe b');
  check(foe === 'Bubbly', '对手的怪兽克制火系（' + foe + '）');
  console.log('  rival battle:', await fight());
  await p.click('#b-panel [data-act=bEnd]');
  await p.waitForTimeout(900);
  for (let i = 0; i < 6 && (await dbg()).dlg; i++) await A();
  await p.waitForTimeout(1500);
  st = await store();
  check(st.world.flags['s:rival1'] && !(await dbg()).busy, '对手剧情结束');

  // ---------- 老存档：有怪兽，没名字 ----------
  await p.evaluate(() => { document.querySelector('[data-act=wExit]').click(); });
  await p.evaluate(() => { const s = JSON.parse(localStorage.getItem('echo-island-v1')); delete s.player; s.world.flags = {}; localStorage.setItem('echo-island-v1', JSON.stringify(s)); });
  await p.reload(); await p.waitForTimeout(400);
  await p.click('[data-act=wEnter]');
  await p.waitForTimeout(900);
  check(await until('#w-dlg [data-act=wPick]'), '老存档：补问男孩还是女孩');
  await p.click('#w-dlg [data-act=wPick][data-i="0"]');
  check(await until('#w-dlg .nm'), '老存档：补问名字');
  await p.click('#w-dlg .nm[data-n=Tom]');
  check(await until('#w-dlg [data-act=wSelfDone]'), '老存档：说 My name is Tom');
  await p.click('#w-dlg [data-act=wSelfDone]');
  for (let i = 0; i < 6 && (await dbg()).dlg; i++) await A();
  await p.waitForTimeout(900);
  st = await store();
  check(st.player.name === 'Tom' && st.world.flags['s:starter'] && !(await dbg()).busy, '老存档：补完名字继续玩');
  check(!errs.length, '没有报错' + (errs.length ? '：' + errs.slice(0, 3).join(' | ') : ''));
  console.log(fails ? 'FAIL ' + fails : 'PASS');
  if (fails) process.exitCode = 1;
  await b.close();
})().catch(e => { console.log('FAIL', e.message.split('\n').slice(0, 4).join(' / ')); process.exit(1); });
