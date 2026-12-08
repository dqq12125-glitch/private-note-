// 孩子模式「对话要听完再翻页」（2026-12-08，试玩的人：「所有的对话都可以快速地闪过……其实跟没听到英语没有什么差别」；world.js 同名的那一段）：
//  · 自动化测试的浏览器里没写开关就当关着（老测试照旧一路按 A）；hear: true 打开
//  · 一句话第一次出来、还在念：按 A / B / 点对话框只把字显示全，不翻页，右下角是 👂；念完了才翻
//  · 听过的句子不再等；没有声音可放的（一下就念完）不等；念不完的按词数估的时间放开（最多 6 秒）
//  · 说话任务、选回答的页不管；「自己学」的大人不管；家长设置里有一行能关；英语界面没有中文
// 运行：node tests/hear.test.js（约 30 秒）
const H = require('./helpers');
const path = require('path');
(async () => {
  const t = await H.open({ audit: false });
  const { p, W, out } = t;
  const check = (ok, what, more) => { t.check(ok, what); if (!ok && more !== undefined) console.log('    ', JSON.stringify(more).slice(0, 600)); return ok; };
  const EV = (f, a) => p.evaluate(f, a);
  const CJK = /[　-〿㐀-䶿一-鿿＀-￯]/;
  // 换一份设置重新进大地图
  const boot = async set => {
    await t.save({ map: 't0' });
    await EV(set => { const s = JSON.parse(localStorage.getItem('echo-island-v1')); Object.assign(s.settings, set || {}); localStorage.setItem('echo-island-v1', JSON.stringify(s)); }, set);
    await p.reload(); await W(400);
    await p.click('[data-act=wEnter]'); await W(900);
    // 假的朗读：window.__sayMs 毫秒以后「念完」（-1 = 一直不完），记下念过什么
    await EV(() => { window.__sayMs = 1500; window.__said = []; EchoWorld._debug().E.say = text => { window.__said.push(text); const ms = window.__sayMs; return ms < 0 ? new Promise(() => {}) : new Promise(r => setTimeout(r, ms)); }; });
  };
  const talk = pages => EV(pages => { window.__done = 0; EchoWorld._debug().talk(pages, () => { window.__done++; }); }, pages);
  const st = () => EV(() => { const d = EchoWorld._debug(), g = d.dlg, a = document.querySelector('#w-dlg:not([hidden]) .d-next'); return { open: !!g, i: g ? g.i : -1, typing: !!(g && g.typing), held: d.held(), next: a ? a.textContent : '', wait: !!(a && a.classList.contains('wait')), done: window.__done, heard: d.heard() }; });
  const A = async () => { await EV(() => document.querySelector('#world [data-act=wA].ba').click()); await W(120); };
  const tapBox = async () => { await EV(() => document.getElementById('w-dlg').click()); await W(120); };
  const B = async () => { await p.keyboard.press('x'); await W(120); };
  const until = async (f, n, ms) => { for (let i = 0; i < (n || 60); i++) { if (await f()) return true; await W(ms || 100); } return false; };
  const P1 = [{ en: 'Hello there, traveller.', zh: '你好，旅行的人。' }, { en: 'Nice to meet you.', zh: '很高兴认识你。' }];

  // ---------- 没写开关：关着（老测试照旧） ----------
  await boot();
  await talk(P1);
  await A(); await A(); await A(); await A();
  let s = await st();
  check(!s.open && s.done === 1 && s.heard === 0, '自动化测试的浏览器里没写开关：一路按 A 就翻完了（和以前一样）', s);

  // ---------- 开着：第一次出来要听完 ----------
  await boot({ hear: true });
  await talk(P1); await W(100);
  s = await st();
  check(s.open && s.i === 0 && s.held && s.next === '👂' && s.wait, '开着：这句话还在念，右下角是 👂', s);
  await A();                       // 第一下：把字显示全
  s = await st();
  check(s.i === 0 && !s.typing && s.held, '按 A：字显示全了，没翻页', s);
  await A(); await tapBox(); await B();
  s = await st();
  check(s.open && s.i === 0 && s.held, '接着按 A、点对话框、按 B：都不翻页', s);
  await p.screenshot({ path: path.join(out, 'hear-wait-zh-port.png') });
  check(await until(async () => !(await st()).held, 40, 100), '念完了（1.5 秒）：放开');
  s = await st();
  check(s.i === 0 && s.next === '▼' && !s.wait && s.heard === 1, '右下角换回 ▼，这一句记成听过', s);
  await A();
  s = await st();
  check(s.open && s.i === 1 && s.held, '按 A：翻到第二句，第二句也要听完', s);
  check(await until(async () => !(await st()).held, 40, 100), '第二句念完：放开');
  await A();
  s = await st();
  check(!s.open && s.done === 1, '再按 A：对话结束', s);

  // 听过的句子不再等
  await talk(P1); await W(100);
  s = await st();
  check(s.open && !s.held && s.next === '▼', '同一句话再出来：不用等', s);
  await A(); await A(); await A(); await A();
  check(!(await st()).open, '一路按 A 翻完');

  // 没有声音可放（一下就「念完」）：不等
  await EV(() => { window.__sayMs = 0; });
  await talk([{ en: 'This line has no sound.', zh: '这句没有声音。' }]); await W(200);
  s = await st();
  check(s.open && !s.held, '没有声音可放的句子：不等', s);
  await A(); await A();
  check(!(await st()).open, '按 A 翻完');

  // 念不完的：按词数估的时间放开（3 个词 = 1.2 + 3 × 0.45 = 2.55 秒）
  await EV(() => { window.__sayMs = -1; });
  await talk([{ en: 'Never ending line.', zh: '念不完的一句。' }]); await W(100);
  await A(); await A();
  s = await st();
  check(s.open && s.held, '念不完的句子：先等着', s);
  await W(1500);
  check((await st()).held, '1.6 秒：还等着');
  check(await until(async () => !(await st()).held, 30, 100), '到了按词数估的时间（约 2.6 秒）：放开');
  await A();
  check(!(await st()).open, '按 A 翻完');

  // 说话任务、选回答的页不管（没有 ▼，本来就不能按 A 翻）
  await EV(() => { window.__sayMs = 1500; });
  await EV(() => { window.__done = 0; EchoWorld._debug().talk([{ en: 'Which one is right?', zh: '哪个对？', kind: 'choice', opts: [{ html: 'A' }, { html: 'B' }], pick: () => null }], () => { window.__done++; }); }); await W(150);
  s = await st();
  check(s.open && !s.held, '选项页：不算「等着听完」', s);
  await EV(() => document.querySelector('#w-dlg [data-act=wPick]').click()); await W(200);
  check(!(await st()).open, '点了选项：照常往下走');

  // ---------- 「自己学」的大人不管 ----------
  await boot({ learner: 'open' });
  await EV(() => { const s = EchoGame.S.settings; delete s.hear; });
  check(!(await EV(() => !!EchoWorld.hearHTML())), '「自己学」：家长设置里没有这一行');
  await boot({ hear: true, learner: 'open' });
  await talk(P1); await W(100);
  s = await st();
  check(s.open && s.held, '写了 hear: true 的照样开（测试用）', s);
  await EV(() => { EchoWorld.stop && 0; });

  // ---------- 家长设置里的那一行 ----------
  await boot({ hear: true });
  const row = await EV(() => { const d = document.createElement('div'); d.innerHTML = EchoWorld.hearHTML(); return { text: d.textContent, on: (d.querySelector('.seg .on') || {}).textContent || '', n: d.querySelectorAll('[data-act=wHearSet]').length }; });
  check(/对话要听完再翻页/.test(row.text) && row.on === '开' && row.n === 2 && /最多等 6 秒/.test(row.text), '孩子模式：家长设置里有「👂 对话要听完再翻页」，现在是开', row);
  await EV(() => { const d = document.createElement('div'); d.id = 'hear-probe'; d.innerHTML = EchoWorld.hearHTML(); document.body.appendChild(d); d.querySelector('[data-act=wHearSet][data-m="0"]').click(); });
  await W(150);
  check(await EV(() => EchoGame.S.settings.hear === false && document.querySelector('#hear-probe .seg .on').dataset.m === '0'), '点「关」：存成 hear: false，按钮换了高亮');
  await talk([{ en: 'A brand new line here.', zh: '一句新的话。' }]); await W(100);
  s = await st();
  check(s.open && !s.held, '关了以后：新的句子也不用等', s);
  await A(); await A();
  await EV(() => document.querySelector('#hear-probe [data-act=wHearSet][data-m="1"]').click()); await W(150);
  check(await EV(() => !('hear' in EchoGame.S.settings)), '点「开」：回到默认（不写这个设置）');
  await EV(() => document.getElementById('hear-probe').remove());

  // ---------- 英语界面 ----------
  await boot({ hear: true, ui: 'en' });
  const en = await EV(() => { const d = document.createElement('div'); d.innerHTML = EchoWorld.hearHTML(); return d.textContent; });
  check(/Listen before turning the page/.test(en) && !CJK.test(en), '英语界面：这一行没有中文', en);
  await talk([{ en: 'Welcome to the island.', zh: '欢迎来到小岛。' }]); await W(150);
  await A(); await A();
  await p.screenshot({ path: path.join(out, 'hear-wait-en-port.png') });
  s = await st();
  check(s.open && s.held && s.next === '👂', '英语界面：一样要听完', s);

  // 横屏：👂 在对话框里看得见
  await p.setViewportSize({ width: 844, height: 390 }); await W(400);
  await talk([{ en: 'Turn the phone sideways.', zh: '把手机横过来。' }]); await W(200);
  await A();
  const box = await EV(() => { const a = document.querySelector('#w-dlg .d-next'), r = a.getBoundingClientRect(), b = document.getElementById('w-dlg').getBoundingClientRect(); return { in: r.left >= b.left - 1 && r.right <= b.right + 1 && r.top >= b.top - 1 && r.bottom <= b.bottom + 1 && r.right <= innerWidth && r.bottom <= innerHeight, w: r.width }; });
  check(box.in && box.w > 0, '横屏：👂 在对话框里、在屏幕里', box);
  await p.screenshot({ path: path.join(out, 'hear-wait-en-land.png') });

  check(!t.errs.length, '没有页面错误', t.errs);
  await t.done();
})();
