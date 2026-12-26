// 新手照顾（2026-12-07，试玩的人：「对于语言初学者，这个游戏很难玩」；game.js 的「🤝 新手照顾」那一段）：
// 默认开不开（零基础 / 初级开，自动化测试的浏览器里没写就当关着、老测试不变）、设置里的开关；
// 对战：没学过的词整个亮着先念一遍跟着念、出题先出学过的 / 一场先带 2 个新的 / 念不对回头再教、答对几次以后只给首字母 → 看图说；
// 念不准再给一次（不到 55 分都给）、两次不行这一招改成听一听点出来（点对照常出招、点错落空）、两次没听清也改成听；
// 防守只考学过的、20 秒；一个学过的都没有时连图带字亮出来、不计时；句子没学过的回合考单词；
// 大地图说话任务：先放一遍示范、两次没说准就可以先跳过；英语界面没有中文；竖屏横屏截图 gentle-*.png
// 最后一段是「先教再考」（2026-12-08，不开新手照顾的人）：没学过的词先亮着教、隔一题回头考、结算页再亮一遍、明天进复习；截图 meet-*.png
// 运行：node tests/gentle.test.js
const H = require('./helpers');
const path = require('path');
(async () => {
  const t = await H.open({ audit: false });
  const { p, W, out } = t;
  const check = (ok, what, more) => { t.check(ok, what); if (!ok && more !== undefined) console.log('    ', JSON.stringify(more).slice(0, 900)); return ok; };
  const EV = (f, a) => p.evaluate(f, a);
  const until = async (f, n, ms) => { for (let i = 0; i < (n || 60); i++) { if (await f()) return true; await W(ms || 150); } return false; };
  const CJK = /[　-〿㐀-䶿一-鿿＀-￯]/;
  const base = (extra, set) => Object.assign({
    seenIntro: true, coins: 500, micCheck: 'skip',
    settings: Object.assign({ tts: 'online', mode: 'auto', gfx: '2d', sfx: false, gate: false, cards: false, music: 'off' }, set || {}),
    player: { gender: 'girl', name: 'Coco' }, book: { at: -1, mix: 0, view: 'isle', vb: '' },
    mon: { v: 2, box: [{ uid: 'a', sp: 'tidalfin', lv: 10, xp: 0 }], team: ['a'], dex: {}, balls: 10, potions: 10, bag: {}, badges: {} },
    world: { v: 3, started: true, map: 't0', x: -1, y: -1, dir: 'up', arrive: 'door:C', visited: { 0: 1 }, flags: { 's:intro': 1, 's:mom': 1, 's:starter': 1, 's:rival1': 1, 's:expshare': 1 }, daily: {} },
  }, extra || {});
  // 假的识别：window.__heard(o) 返回 { text, err }；没给就是没听清
  const fakeSR = () => EV(() => { EchoTalk.cloudSR = () => true; EchoTalk.aiTip = async () => ''; window.__heard = null; EchoTalk.listenOnce = async o => (window.__heard ? window.__heard(o) : { text: '', err: 'no-speech' }); });
  const put = async (extra, set) => { await EV(x => localStorage.setItem('echo-island-v1', JSON.stringify(x)), base(extra, set)); await p.reload(); await W(600); await fakeSR(); };
  const hear = text => EV(x => { window.__heard = x == null ? null : () => ({ text: x, err: null }); }, text);
  const B = () => EV(() => { const b = MonsterGame._b(); if (!b) return null; const t = b.task, d = b.def; return { turn: b.turn, tries: b.tries, hinted: !!b.hinted, foeHp: b.foeHp, task: t && { kind: t.kind, target: t.target, q: t.q, g: !!t.g, fade: t.fade, listen: !!t.listen, lv: !!t.lv, fb: !!t.fb, lopts: t.lopts && t.lopts.map(o => ({ t: o.t, c: !!o.c })) }, def: d && { q: d.q, teach: !!d.teach, g: !!d.g, mv: d.mv, spell: d.spell, em: d.em, done: !!d.done, opts: d.opts.map(o => ({ t: o.t, c: !!o.c })) } }; });
  const panel = () => EV(() => { const g = s => document.querySelector('#b-panel ' + s), say = g('#b-say'), dw = g('#b-defw'), tm = g('.b-timer'), ti = g('#b-timer'); return { head: (g('.task-h') || {}).textContent || '', say: say ? say.textContent : '', mask: !!(say && say.classList.contains('mask')), hint: (g('#b-hint') || {}).textContent || '', hintBtn: !!g('[data-act=bHint]'), hear: !!g('[data-act=bHear]'), mic: !!g('#b-mic'), lis: document.querySelectorAll('#b-panel .b-listen .opt').length, defw: dw ? dw.textContent : '', timerHidden: !!(tm && tm.hidden), trans: ti ? ti.style.transition : '', text: (document.querySelector('#b-panel') || {}).textContent || '' }; });
  const sayId = () => EV(() => window.EchoGame.T.RT.sayId || 0);
  // 开一场野外对战（自己和对手的体力都调得很高，打不完）；rnd：开战到出招那一下用的固定随机数
  const start = async (sp) => {
    await EV(sp => { MonsterGame.battle('wild', 0, { onEnd() {}, foes: [MonsterGame.newMon(sp || 'twigling', 3)] }); }, sp);
    check(await until(() => EV(() => !!document.querySelector('[data-act=bMove]:not([disabled])')), 80, 150), '对战开始，轮到自己');
    // 对战里说过的话都记下来（体力调高以后会被上限夹回去，打没打中看这几句话）
    await EV(() => { window.__msgs = []; const e = document.getElementById('b-msg'); new MutationObserver(() => window.__msgs.push(e.textContent)).observe(e, { childList: true, subtree: true, characterData: true }); });
    await tough();
  };
  const tough = () => EV(() => { const b = MonsterGame._b(); if (b) { b.foeHp = 99999; Object.keys(b.hp).forEach(k => { b.hp[k] = 99999; }); } });
  const myTurn = async () => { const ok = await until(() => EV(() => { const b = MonsterGame._b(); return !!b && b.turn === 'me' && !!document.querySelector('[data-act=bMove]:not([disabled])'); }), 120, 150); await tough(); return ok; };
  // 点一个招式：kind = 'word'（小招）/ 'sent'（中招、辅助）；rnd 是点的那一下的固定随机数（出题用）。返回出的题
  const move = async (kind, rnd) => {
    const n = await EV(() => document.querySelectorAll('[data-act=bMove]').length);
    for (let i = 0; i < n; i++) {
      const ok = await EV(([i, rnd]) => { const b = document.querySelectorAll('[data-act=bMove]')[i]; if (!b || b.disabled) return false; const r0 = Math.random; if (rnd != null) Math.random = () => rnd; b.click(); Math.random = r0; return true; }, [i, rnd]);
      if (!ok) continue;
      await W(250);
      const s = await B();
      if (s && s.task && s.task.kind === kind) return s.task;
      await EV(() => { const k = document.querySelector('#b-panel [data-act=bBack]'); if (k) k.click(); }); await W(250);
    }
    return null;
  };
  const said = re => until(() => EV(src => window.__msgs.some(x => new RegExp(src).test(x)), re.source), 80, 150);
  const clearMsgs = () => EV(() => { window.__msgs.length = 0; });
  const mic = async () => { await EV(() => document.querySelector('#b-mic').click()); await W(350); };
  // 等对手出手、防守面板出来（对手念完才开始计时）
  const defPanel = async () => until(() => EV(() => { const b = MonsterGame._b(); return !!b && !!b.def && !b.def.done && document.querySelectorAll('#b-panel [data-act=bDef]').length > 0; }), 120, 150);
  const defPick = async right => { await EV(right => { const b = MonsterGame._b(), i = b.def.opts.findIndex(o => !!o.c === right); document.querySelectorAll('#b-panel [data-act=bDef]')[i].click(); }, right); await W(300); };
  const stop = () => EV(() => { MonsterGame.stop(); window.EchoGame.closeModal(); window.EchoGame.goHome('mon'); });
  const W0 = await EV(() => window.WORLDS[0].words.slice(0, 6).map(x => x[0])), S0 = await EV(() => window.WORLDS[0].sents.slice(0, 3).map(x => x[0]));

  // ---------- 开不开 ----------
  await put({ place: { lang: 'en', lv: 0, auto: 0, adj: 0 } });
  check(!(await EV(() => window.EchoGame.gentle.on())), '自动化测试的浏览器里没写开关：零基础也当关着（老测试不变）');
  await put({ place: { lang: 'en', lv: 0, auto: 0, adj: 0 } }, { gentle: true });
  check(await EV(() => window.EchoGame.gentle.on()), '设置写了 gentle: true：开着');
  await put({}, { gentle: false });
  check(!(await EV(() => window.EchoGame.gentle.on())), 'gentle: false：关着');
  // 关着的时候对战照旧：单词小招是「看图凭记忆说」，字遮着
  await start();
  let tk = await move('word');
  let pn = await panel();
  check(tk && !tk.g && tk.fade === 2 && pn.mask && /_/.test(pn.say) && pn.hintBtn && /说出图上的英文/.test(pn.head), '关着：单词小招还是看图凭记忆说（字遮着、有「听一下答案」）', { tk, head: pn.head, say: pn.say });
  await stop();

  // ---------- 出题规则（不开对战，直接问）----------
  await put({}, { gentle: true });
  const pk = await EV(() => {
    const G = window.EchoGame.gentle, r0 = Math.random, used = new Set(), out = [];
    const one = (kind, rnd, opt) => { Math.random = () => rnd; const r = G.pick(kind, 0, used, opt); Math.random = r0; return r && { i: r.q.i, w: r.q.w, fresh: !!r.fresh }; };
    out.push(one('word', .9));            // 一个学过的都没有：带第 1 个进来
    out.push(one('word', .9));            // 还有名额：第 2 个
    out.push(one('word', .1));            // 名额用完了、都没答对过：回头教这一场带进来的
    out.push(one('word', .1));
    out.push(one('word', .9, { def: true }));   // 防守：一个学过的都没有 → null
    out.push(one('sent', .9, { def: true }));
    out.push(one('word', .9, { teach: true }));  // 那就教一个（新的）
    return out;
  });
  check(pk[0] && pk[0].i === 0 && pk[0].fresh && pk[1].i === 1 && pk[1].fresh, '出题：一个学过的都没有时，按课程里的先后带第 1、2 个词进来', pk);
  check(pk[2] && pk[2].i <= 1 && pk[3].i <= 1, '带了 2 个新的以后不接着换新词：回头教这一场带进来的', pk);
  check(pk[4] === null && pk[5] === null && pk[6] && pk[6].fresh && pk[6].i === 2, '防守：一个学过的都没有 → 不出（null）；要教一个就出下一个没学过的', pk);
  const pk2 = await EV(() => {
    const G = window.EchoGame.gentle, S = window.EchoGame.S, r0 = Math.random, out = [];
    S.met = { 'word:0:3': 1, 'word:0:5': 2 };
    const one = (used, kind, rnd, opt) => { Math.random = () => rnd; const r = G.pick(kind, 0, used, opt); Math.random = r0; return r && { i: r.q.i, fresh: !!r.fresh }; };
    let u = new Set();
    out.push(one(u, 'word', .9));           // 有学过的、骰子大：出学过的
    out.push(one(u, 'word', .1));           // 骰子小：带一个新的（第 1 个没学过的 = 0）
    u = new Set();
    out.push(one(u, 'word', .5, { def: true }));   // 防守：学过的
    out.push(one(u, 'word', .5, { def: true }));
    out.push(one(u, 'word', .5, { def: true }));   // 学过的两个都出过了：再出一遍（不出新的）
    const r = { n3: G.metN({ kind: 'word', w: 0, i: 3 }), n0: G.metN({ kind: 'word', w: 0, i: 0 }), f1: G.fade({ kind: 'word', w: 0, i: 3 }), f2: G.fade({ kind: 'word', w: 0, i: 5 }) };
    S.met['word:0:5'] = 4; r.f4 = G.fade({ kind: 'word', w: 0, i: 5 });
    S.rev.items['word:0:5'] = { k: 'word', w: 0, i: 5, b: 0, due: '2000-01-01', x: 1 }; r.fx = G.fade({ kind: 'word', w: 0, i: 5 });
    delete S.rev.items['word:0:5']; S.met = {};
    S.mini = { n: { 0: 1 }, skip: {} }; r.mini = [0, 1, 2, 3].map(i => G.metN({ kind: 'word', w: 0, i }));
    S.mini = { n: {}, skip: {} }; S.seenCards = { 0: '2026-12-01' }; r.cards = G.metN({ kind: 'word', w: 0, i: 9 }); S.seenCards = {};
    return { out, r };
  });
  check([3, 5].includes(pk2.out[0].i) && !pk2.out[0].fresh && pk2.out[1].i === 0 && pk2.out[1].fresh, '有学过的：多数时候出学过的，偶尔带一个新的（按先后）', pk2.out);
  check(pk2.out.slice(2).every(x => x && [3, 5].includes(x.i) && !x.fresh) && pk2.out[2].i !== pk2.out[3].i, '防守只出学过的，出完了再来一遍，不出新的', pk2.out);
  check(pk2.r.n3 === 1 && pk2.r.n0 === 0 && pk2.r.f1 === 0 && pk2.r.f2 === 1 && pk2.r.f4 === 2 && pk2.r.fx === 0, '给多少提示：学过 1 次整个词亮着、2 次首字母、4 次看图说；复习本里刚错过的重新教', pk2.r);
  check(pk2.r.mini.join() === '1,1,1,0' && pk2.r.cards === 1, '小课学过的那一节的词、看过单词卡的那一课的词都算学过', pk2.r);

  // ---------- 对战：没学过的词整个亮着、先念一遍、跟着念 ----------
  await put({}, { gentle: true });
  await start();
  let s0 = await sayId();
  tk = await move('word', .9);
  await W(300);
  pn = await panel();
  check(tk && tk.g && tk.fade === 0 && tk.target === W0[0] && !tk.listen, '第一题：课程里的第 1 个词（' + W0[0] + '），整个词亮着', tk);
  check(!pn.mask && pn.say.replace(/\s+/g, ' ').trim() === W0[0] && pn.hear && !pn.hintBtn && /先听一遍，跟着念/.test(pn.head) && /先听一遍，再点麦克风跟着念/.test(pn.hint), '面板：字没遮、有 🔊、写着「先听一遍，跟着念」', pn);
  check((await sayId()) > s0, '一出来就自动念了一遍示范');
  await p.screenshot({ path: path.join(out, 'gentle-teach-zh-port.png') });
  await hear(W0[0]); await mic();
  check(await defPanel(), '念对了：出招，轮到对手');
  let st = await B();
  check(await EV(k => window.EchoGame.gentle.metN({ kind: 'word', w: 0, i: 0 }) === 1 && window.EchoGame.S.met[k] === 1, 'word:0:0'), '念对一次：这个词记成学过 1 次');
  // 防守：只考学过的（就是刚学的那个词），20 秒
  pn = await panel();
  check(st.def && st.def.g && !st.def.teach && st.def.mv === 0 && st.def.q.i === 0 && st.def.spell === W0[0] && !pn.defw && !pn.timerHidden, '防守：考的是刚学的那个词（不是没学过的），不亮字', { def: st.def, pn });
  check(await until(async () => /20s|(19\d\d\d|20000)(\.\d+)?ms/.test((await panel()).trans), 60, 150), '防守的倒计时是 20 秒');
  await defPick(true);
  check(await myTurn(), '挡住了，又轮到自己');
  check(await EV(() => window.EchoGame.gentle.metN({ kind: 'word', w: 0, i: 0 })) === 2, '防守听对了也记一次（2 次）');

  // 念不准：第一次不到 55 分再给一次（示范再念一遍），第二次还不行 → 改成听一听、点出来
  tk = await move('word', .1);   // 骰子小：带第 2 个新词
  check(tk && tk.target === W0[1] && tk.fade === 0, '第二个新词：' + W0[1], tk);
  await hear('banana pancake'); s0 = await sayId(); await mic();
  st = await B(); pn = await panel();
  check(st.turn === 'task' && st.tries === 1 && st.hinted && !st.task.listen && /再听一遍，跟着念一次/.test(pn.hint) && (await sayId()) > s0, '第一次没念准：再给一次，示范再念一遍', { st, hint: pn.hint });
  await mic();
  st = await B(); pn = await panel();
  check(st.turn === 'task' && st.task.listen && st.task.fb && st.task.lv && pn.lis >= 2 && /这次用耳朵/.test(pn.head) && /点对了照常出招/.test(pn.hint) && !pn.mic, '第二次还没念准：这一招不落空，改成「听一听、点出来」', { st, pn });
  await p.screenshot({ path: path.join(out, 'gentle-fallback-zh-port.png') });
  await clearMsgs();
  await EV(() => { const b = MonsterGame._b(), i = b.task.lopts.findIndex(o => o.c); document.querySelectorAll('#b-panel [data-act=bLOpt]')[i].click(); });
  check(await said(/打中了|擦伤|暴击/), '点对了照常打中', await EV(() => window.__msgs));
  check(!(await EV(() => window.__msgs.some(x => /暴击/.test(x)))), '改成听的这一招不能暴击');
  check(await defPanel(), '轮到对手');
  check(await EV(() => window.EchoGame.gentle.metN({ kind: 'word', w: 0, i: 1 })) === 0, '念不准才改成听的：不算学过（下次还是整个亮着教）');
  await defPick(false);
  check(await myTurn(), '没挡住，轮到自己');
  check(await EV(() => window.EchoGame.gentle.metN({ kind: 'word', w: 0, i: 0 })) <= 1, '防守没听懂：那个词退回「刚学」');

  // 改成听以后点错：这一招落空
  tk = await move('word', .9);
  if (tk && tk.listen) { await EV(() => { const k = document.querySelector('#b-panel [data-act=bBack]'); if (k) k.click(); }); await W(250); tk = await move('word', .9); }
  await hear('banana pancake'); await mic(); await mic();
  st = await B();
  check(st.task && st.task.fb, '又是两次没念准 → 听', st.task);
  await clearMsgs();
  await EV(() => { const b = MonsterGame._b(), i = b.task.lopts.findIndex(o => !o.c); document.querySelectorAll('#b-panel [data-act=bLOpt]')[i].click(); });
  check(await said(/攻击落空了/), '点错了：这一招落空', await EV(() => window.__msgs));
  check(await defPanel(), '轮到对手');
  await defPick(true); await myTurn();

  // 两次没听清也改成听
  tk = await move('word', .9);
  await hear(null); await mic(); st = await B();
  check(st.turn === 'task' && !st.task.listen, '第一次没听清：再来');
  await mic(); st = await B();
  check(st.task.listen && st.task.fb, '第二次没听清：改成听一听、点出来', st.task);
  await EV(() => { const b = MonsterGame._b(), i = b.task.lopts.findIndex(o => o.c); document.querySelectorAll('#b-panel [data-act=bLOpt]')[i].click(); });
  await defPanel(); await defPick(true); await myTurn();

  // 句子（中招 / 辅助）：整句亮着的先念一遍；防守句子一句学过的都没有 → 这回合考单词
  s0 = await sayId();
  tk = await move('sent', .9);
  if (tk) {
    await W(300); pn = await panel();
    check(tk.g && S0.includes(tk.target) && !pn.mask && (await sayId()) > s0 && /先听一遍，再点麦克风跟着念/.test(pn.hint), '句子：整句亮着，先念一遍示范', { tk, hint: pn.hint });
    await hear(tk.target); await mic();
    await defPanel(); st = await B();
    check(st.def && (st.def.mv === 0 || st.def.spell === tk.target), '防守：句子只考学过的那一句，不然考单词', st.def);
    await defPick(true); await myTurn();
  } else check(false, '这只怪兽没有念句子的招式（测试要换一只）');
  await stop();

  // ---------- 答对几次以后：首字母 → 看图说 ----------
  await put({ met: { 'word:0:0': 2 } }, { gentle: true });
  await start();
  tk = await move('word', .9); pn = await panel();
  check(tk && tk.target === W0[0] && tk.fade === 1 && pn.mask && pn.say.trim()[0] === W0[0][0] && /_/.test(pn.say) && pn.hintBtn && /看图和首字母/.test(pn.head), '学过 2 次：只给首字母（' + pn.say.trim() + '）', { tk, pn });
  await p.screenshot({ path: path.join(out, 'gentle-cue-zh-port.png') });
  await stop();
  await put({ met: { 'word:0:0': 4 } }, { gentle: true });
  await start();
  tk = await move('word', .9); pn = await panel();
  check(tk && tk.fade === 2 && pn.mask && !/[a-z]/i.test(pn.say) && /说出图上的英文/.test(pn.head), '学过 4 次：看图凭记忆说（和平常一样）', { tk, say: pn.say });
  await stop();

  // ---------- 防守：一个学过的都没有 → 连图带字亮出来，不计时 ----------
  // 第一回合先用背包里的药（不出题），对手出手时一个学过的词都没有
  await put({}, { gentle: true });
  await start();
  await EV(() => { const b = MonsterGame._b(); Object.keys(b.hp).forEach(k => { b.hp[k] = 5; }); });
  await EV(() => document.querySelector('#b-panel [data-act=bBag]').click()); await W(300);
  await EV(() => { const u = document.querySelector('#sheet [data-act=bUse]:not([disabled])'); if (u) u.click(); });
  check(await defPanel(), '用了药：对手出手');
  st = await B(); pn = await panel();
  check(st.def && st.def.teach && st.def.mv === 0 && st.def.q.i === 0 && st.def.spell === W0[0] && !!st.def.em, '一个学过的都没有：对手念的是第 1 个词，这回合是「教」', st.def);
  check(pn.defw.replace(/\s+/g, ' ').trim() === W0[0] && pn.timerHidden && /它念的就是这个词/.test(pn.head), '面板：词连图带字亮着、没有倒计时', pn);
  await W(2500);
  check(!(await B()).def.done, '不计时：等着不会「来不及了」');
  await p.screenshot({ path: path.join(out, 'gentle-defteach-zh-port.png') });
  await defPick(true);
  check(await myTurn(), '选对了，轮到自己');
  check(await EV(() => window.EchoGame.gentle.metN({ kind: 'word', w: 0, i: 0 })) === 1, '教的那个词记成学过 1 次');
  await stop();

  // ---------- 大地图的说话任务 ----------
  await put({}, { gentle: true });
  await EV(() => { const x = document.createElement('button'); x.dataset.act = 'wEnter'; document.body.appendChild(x); x.click(); x.remove(); });
  check(await until(() => EV(() => !!(window.EchoWorld && EchoWorld._debug().M) && !document.querySelector('#world').hidden), 40), '进大地图');
  for (let i = 0; i < 30 && await EV(() => !!EchoWorld._debug().dlg); i++) { await EV(() => { const a = document.querySelector('#world [data-act=wA]'); if (a) a.click(); }); await W(150); }
  s0 = await sayId();
  await EV(() => { EchoWorld._debug().talk([{ who: 'Kai', en: 'Say it to me!', zh: '对我说：', kind: 'speak', target: 'Good morning, Kai!' }]); });
  check(await until(async () => (await sayId()) >= s0 + 2, 60, 150), '说话任务：对方说完以后，要说的那句先放一遍示范');
  await hear('banana pancake');
  await EV(() => document.querySelector('#w-mic').click()); await W(400);
  check(await EV(() => document.querySelector('#w-skip').hidden), '第一次没说准：还没有「先跳过」');
  await EV(() => document.querySelector('#w-mic').click()); await W(400);
  check(await EV(() => !document.querySelector('#w-skip').hidden) && /可以先跳过/.test(await p.textContent('#w-hint')), '第二次没说准：可以先跳过（平常要三次）');
  await p.screenshot({ path: path.join(out, 'gentle-speak-zh-port.png') });
  await EV(() => document.querySelector('#w-skip').click()); await W(300);
  check(!(await EV(() => !!EchoWorld._debug().dlg)), '跳过以后剧情接着走');
  // 对方那句话里已经带着要说的话：不念第二遍
  s0 = await sayId();
  await EV(() => { EchoWorld._debug().talk([{ who: 'Kai', en: 'Hello, Kai!', zh: '大声说：你好，小凯！', kind: 'speak', target: 'Hello, Kai!' }]); });
  await W(2500);
  check((await sayId()) === s0 + 1, '对方那句就是要说的话：只念一遍');
  await EV(() => document.querySelector('#w-mic').click()); await W(300); await EV(() => document.querySelector('#w-mic').click()); await W(300);
  await EV(() => { const k = document.querySelector('#w-skip'); if (k && !k.hidden) k.click(); }); await W(300);
  // 关着的时候还是三次
  await EV(() => { window.EchoGame.S.settings.gentle = false; });
  await EV(() => { EchoWorld._debug().talk([{ who: 'Kai', en: 'Say it to me!', zh: '对我说：', kind: 'speak', target: 'Good morning, Kai!' }]); }); await W(300);
  await EV(() => document.querySelector('#w-mic').click()); await W(400); await EV(() => document.querySelector('#w-mic').click()); await W(400);
  check(await EV(() => document.querySelector('#w-skip').hidden), '关着：两次没说准还没有「先跳过」');
  await EV(() => document.querySelector('#w-mic').click()); await W(400);
  check(await EV(() => !document.querySelector('#w-skip').hidden), '关着：第三次才有');
  await EV(() => document.querySelector('#w-skip').click()); await W(300);
  await EV(() => window.EchoGame.goHome('mon')); await W(400);

  // ---------- 设置里的开关 ----------
  await put({ place: { lang: 'en', lv: 0, auto: 0, adj: 0 } }, {});
  await EV(() => { const x = document.createElement('button'); x.dataset.act = 'settings'; document.body.appendChild(x); x.click(); x.remove(); }); await W(400);
  let row = await EV(() => { const r = document.querySelector('#set-gentle'); return r ? { text: r.textContent, on: (r.querySelector('button.on') || {}).dataset && r.querySelector('button.on').dataset.v } : null; });
  check(row && /新手照顾/.test(row.text) && /先教再考/.test(row.text) && row.on === '0', '设置里有「新手照顾」一行（测试的浏览器里默认关着）', row);
  await EV(() => document.querySelector('#set-gentle button[data-v="1"]').click()); await W(300);
  check(await EV(() => window.EchoGame.S.settings.gentle === true && window.EchoGame.gentle.on() && JSON.parse(localStorage.getItem('echo-island-v1')).settings.gentle === true), '点「开」：存进设置');
  await p.screenshot({ path: path.join(out, 'gentle-setting-zh-port.png') });
  await EV(() => window.EchoGame.closeModal());

  // ---------- 英语界面没有中文；横屏 ----------
  await put({}, { gentle: true, ui: 'en' });
  await start();
  tk = await move('word', .9); await W(300); pn = await panel();
  check(tk && tk.fade === 0 && !CJK.test(pn.text) && /Listen first/.test(pn.head), '英语界面：教的面板没有中文', pn.text.slice(0, 160));
  await p.screenshot({ path: path.join(out, 'gentle-teach-en-port.png') });
  await hear('banana pancake'); await mic(); pn = await panel();
  check(!CJK.test(pn.text) && /Almost there/.test(pn.hint), '英语界面：再给一次的提示', pn.hint);
  await mic(); pn = await panel();
  check(!CJK.test(pn.text) && /Use your ears/.test(pn.head), '英语界面：改成听的面板', pn.head);
  await stop();
  await put({}, { gentle: true, ui: 'en' });
  await start();
  await EV(() => { const b = MonsterGame._b(); Object.keys(b.hp).forEach(k => { b.hp[k] = 5; }); });
  await EV(() => document.querySelector('#b-panel [data-act=bBag]').click()); await W(300);
  await EV(() => { const u = document.querySelector('#sheet [data-act=bUse]:not([disabled])'); if (u) u.click(); });
  await defPanel(); pn = await panel();
  check(!CJK.test(pn.text) && /This is the word it said/.test(pn.head) && pn.timerHidden, '英语界面：防守教一个词的面板', pn.head);
  await defPick(true); await myTurn(); await stop();

  await p.setViewportSize({ width: 844, height: 390 });
  await put({}, { gentle: true });
  await start();
  tk = await move('word', .9); await W(400);
  const fit = await EV(() => { const m = document.querySelector('#b-mic'), r = m && m.getBoundingClientRect(); return r ? { top: r.top, bottom: r.bottom, h: innerHeight, w: innerWidth, right: r.right } : null; });
  check(fit && fit.top >= 0 && fit.bottom <= fit.h + 1 && fit.right <= fit.w + 1, '横屏：教的面板里话筒在屏幕里，不用滚', fit);
  await p.screenshot({ path: path.join(out, 'gentle-teach-zh-land.png') });
  await stop();

  // ---------- 先教再考（不开新手照顾的人，2026-12-08；game.js 同名的那一段）----------
  // 没学过的词第一次出来整个词亮着、先念一遍；隔一题回头再考（学会了就是看图凭记忆说，没说对再教一遍）；
  // 结算页把这一场新学的词再亮一遍；按能力走的入门 / 初级，教的那一下说对了明天进每日复习
  await p.setViewportSize({ width: 390, height: 844 });
  await put({}, { gentle: false });
  check(!(await EV(() => window.EchoGame.meet.on())), '先教再考：自动化测试的浏览器里没写开关就当关着（老测试不变）');
  await put({}, { gentle: false, meet: true });
  check(await EV(() => window.EchoGame.meet.on() && !window.EchoGame.gentle.on()), 'meet: true：开着（新手照顾关着）');
  const mp = await EV(() => {
    const G = window.EchoGame.gentle, M = window.EchoGame.meet, S = window.EchoGame.S, r0 = Math.random, used = new Set(), out = [];
    M.reset(); S.met = {};
    const one = (kind, opt) => { Math.random = () => 0; const r = G.pick(kind, 0, used, opt); Math.random = r0; return r && { i: r.q.i, fresh: !!r.fresh, back: !!r.back }; };
    out.push(one('word'));               // 0 没学过：教
    out.push(one('word'));               // 1 中间还没隔一题：不回头，再教一个新的
    S.met['word:0:' + out[0].i] = 1;     //   第 1 个说对了
    out.push(one('word'));               // 2 第 1 个隔了一题：回头考它（学过了，不是教）
    out.push(one('word'));               // 3 第 2 个没说对：回头再教一遍
    out.push(one('word'));               // 4 没有该回头的：新的
    out.push(one('word'));               // 5 第 2 个再回头一次（一共两次）
    const q = M.back();
    out.push(one('word', { soft: true }));   // 6 防守：学过的那个这一场出过了 → 照旧挑一个，不算教、不排回头
    S.met['word:0:9'] = 1;
    out.push(one('word', { soft: true }));   // 7 防守：有学过的先考学过的
    const f = { a: M.fade({ kind: 'word', w: 0, i: out[0].i }), b: M.fade({ kind: 'word', w: 0, i: 11 }), q2: M.back().length };
    M.reset(); S.met = {};
    return { out, q, f };
  });
  check(mp.out[0].i === 0 && mp.out[0].fresh && !mp.out[0].back && mp.out[1].i === 1 && mp.out[1].fresh && !mp.out[1].back, '出题：没学过的是「教」；刚教完不马上回头，再教下一个', mp.out);
  check(mp.out[2].i === 0 && mp.out[2].back && !mp.out[2].fresh, '隔了一题：回头考第 1 个（已经学过，不是教）', mp.out);
  check(mp.out[3].i === 1 && mp.out[3].back && mp.out[3].fresh && mp.out[4].i === 2 && !mp.out[4].back && mp.out[5].i === 1 && mp.out[5].back, '没说对的回头再教一遍，一共回头两次', mp.out);
  check(mp.q.length === 1 && mp.q[0].i === 2, '两次以后不再排它（排着的只剩第 3 个词）', mp.q);
  check(mp.out[6] && !mp.out[6].fresh && !mp.out[6].back && mp.out[7].i === 9 && mp.f.q2 === 1, '防守：有学过的先考学过的；防守出的不算教、不排回头', mp);
  check(mp.f.a === 2 && mp.f.b === 0, '给多少提示：学过的看图凭记忆说（2），没学过的整个词亮着（0）', mp.f);

  // 对战走一遍
  const nwOf = () => EV(() => { const b = MonsterGame._b(); return !!(b && b.task && b.task.nw); });
  await put({}, { gentle: false, meet: true });
  await EV(() => window.EchoGame.meet.reset());
  await start();
  s0 = await sayId();
  tk = await move('word', 0); await W(300); pn = await panel();
  check(tk && !tk.g && tk.fade === 0 && tk.target === W0[0] && (await nwOf()), '第一题：没学过的词（' + W0[0] + '）整个词亮着', tk);
  check(!pn.mask && pn.say.replace(/\s+/g, ' ').trim() === W0[0] && pn.hear && !pn.hintBtn && /🆕 新词/.test(pn.head) && /先听一遍，跟着念/.test(pn.head) && (await sayId()) > s0, '面板：写着「🆕 新词：先听一遍，跟着念」，一出来就念了一遍示范', pn);
  await p.screenshot({ path: path.join(out, 'meet-teach-zh-port.png') });
  await hear(W0[0]); await mic();
  check(await defPanel(), '念对了：出招，轮到对手');
  check(await EV(() => window.EchoGame.S.met['word:0:0'] === 1), '记成学过 1 次');
  st = await B();
  check(st.def && !st.def.g && !st.def.teach, '防守照旧（不亮字、不是教）', st.def);
  await defPick(true); check(await myTurn(), '又轮到自己');
  // 第二个新词：两次没念准（不开新手照顾：不改成听，这一招落空）
  // （防守出的那个词这一场不再出，所以第二个新词不一定是课程里的第 2 个）
  tk = await move('word', 0); pn = await panel();
  const w2 = tk ? tk.target : '', q2 = tk ? tk.q : null;
  check(tk && w2 !== W0[0] && W0.includes(w2) && tk.fade === 0 && /🆕 新词/.test(pn.head) && (await nwOf()), '第二题：再教一个新词（' + w2 + '）', tk);
  await hear('banana pancake'); await mic();
  st = await B(); pn = await panel();
  check(st.turn === 'task' && st.tries === 1 && /再试一次/.test(pn.hint), '没念准：再给一次（和平常一样）', { st, hint: pn.hint });
  await mic();
  check(await defPanel(), '第二次还没念准：这一招落空，轮到对手（不改成听）');
  check(await EV(q => window.EchoGame.meet.fade(q) === 0 && !window.EchoGame.S.met['word:' + q.w + ':' + q.i], q2), '没说对：不算学会（记进了复习本，下次还是亮着教）');
  await defPick(true); check(await myTurn(), '又轮到自己');
  // 第三题：回头考第 1 个词——学过了，看图凭记忆说
  tk = await move('word', 0); pn = await panel();
  check(tk && tk.target === W0[0] && tk.fade === 2 && pn.mask && /说出图上的英文/.test(pn.head) && !(await nwOf()), '第三题：回头考第 1 个词，这次看图凭记忆说', { tk, head: pn.head });
  await hear(W0[0]); await mic();
  check(await defPanel(), '念对了');
  await defPick(true); check(await myTurn(), '又轮到自己');
  // 第四题：第 2 个词没说对过，回头再教一遍；这一下打赢 → 结算页把这一场新学的词再亮一遍
  tk = await move('word', 0); pn = await panel();
  check(tk && tk.target === w2 && tk.fade === 0 && /🆕 新词/.test(pn.head), '第四题：没说对的那个词回头再教一遍', tk);
  await EV(() => { MonsterGame._b().foeHp = 1; });
  await hear(w2); await mic();
  check(await until(() => EV(() => !!document.querySelector('#b-panel .b-result #b-new')), 100, 150), '打赢了：结算页有「这一场新学的」');
  let rc = await EV(() => { const n = document.querySelector('#b-new'); return { head: n.querySelector('small').textContent, w: [...n.querySelectorAll('.res-w')].map(b => ({ t: b.querySelector('b').textContent, m: (b.querySelector('span') || {}).textContent || '', say: b.dataset.t, act: b.dataset.act, h: b.getBoundingClientRect().height })) }; });
  check(/这一场新学的/.test(rc.head) && rc.w.length === 2 && rc.w[0].t === W0[0] && rc.w[1].t === w2 && rc.w.every(x => x.m && x.act === 'sayText' && x.say === x.t && x.h >= 40), '两个新词都在（带意思，点得动，够 40px 高）', rc);
  await p.screenshot({ path: path.join(out, 'meet-recap-zh-port.png') });
  s0 = await sayId();
  await EV(() => document.querySelector('#b-new .res-w').click()); await W(200);
  check((await sayId()) > s0, '点一下：再念一遍');
  await W(1600);
  for (let i = 0; i < 6 && await EV(() => !document.querySelector('#modal').hidden); i++) { await EV(() => { const c = document.querySelector('#sheet [data-act=mForget][data-k="-1"], #evo-ok:not([hidden]), #sheet [data-act=close]'); if (c) c.click(); }); await W(400); }
  await stop();

  // 明天进每日复习：按能力走的初级（1 级）——教的那一下说对了，小岛的词也排进明天
  const tomorrow = await EV(() => { const d = new Date(Date.now() + 864e5), z = n => String(n).padStart(2, '0'); return d.getFullYear() + '-' + z(d.getMonth() + 1) + '-' + z(d.getDate()); });
  await put({ place: { lang: 'en', lv: 1, auto: 1, adj: 0, from: 0 } }, { gentle: true, track: 'level' });
  await start();
  tk = await move('word', .9);
  check(tk && tk.target === W0[0] && tk.fade === 0 && (await nwOf()), '初级（新手照顾）：第一个词是教', tk);
  await hear(W0[0]); await mic(); await defPanel();
  let rv = await EV(() => window.EchoGame.S.rev.items['word:0:0'] || null);
  check(rv && rv.b === 1 && rv.due === tomorrow && !rv.x, '教的那一下说对了：这个词明天进每日复习', { rv, tomorrow });
  await stop();
  // 中级（3 级）：小岛的词比他的级别低，不占复习的名额；按课本走的老存档也不进
  await put({ place: { lang: 'en', lv: 3, auto: 3, adj: 0, from: 0 } }, { gentle: false, meet: true, track: 'level' });
  await EV(() => window.EchoGame.meet.reset());
  await start();
  tk = await move('word', 0);
  await hear(tk.target); await mic(); await defPanel();
  check(tk.fade === 0 && await EV(k => !window.EchoGame.S.rev.items[k] && window.EchoGame.S.met[k] === 1, 'word:' + tk.q.w + ':' + tk.q.i), '中级：照样先教，可小岛的词不进每日复习', tk);
  await stop();
  await put({}, { gentle: true });
  await start();
  tk = await move('word', .9);
  await hear(W0[0]); await mic(); await defPanel();
  check(await EV(() => !window.EchoGame.S.rev.items['word:0:0']), '按课本走的存档：小岛的词照旧不进每日复习');
  await stop();

  // 句子：没学过的整句亮着，多念一遍示范
  await put({}, { gentle: false, meet: true });
  await EV(() => window.EchoGame.meet.reset());
  await start();
  s0 = await sayId();
  tk = await move('sent', 0);
  if (tk) {
    await W(300); pn = await panel();
    check(!tk.g && S0.includes(tk.target) && !pn.mask && /🆕 新句子/.test(pn.head) && /先听一遍，再点麦克风跟着念/.test(pn.hint) && (await sayId()) > s0, '句子：没学过的整句亮着，写着「🆕 新句子」，先念一遍示范', { tk, head: pn.head, hint: pn.hint });
  } else check(false, '这只怪兽没有念句子的招式（测试要换一只）');
  await stop();

  // 英语界面没有中文；横屏结算页的按钮在屏幕里
  await put({}, { gentle: false, meet: true, ui: 'en' });
  await EV(() => window.EchoGame.meet.reset());
  await start();
  tk = await move('word', 0); await W(300); pn = await panel();
  check(tk && tk.fade === 0 && !CJK.test(pn.text) && /New word\. Listen first/.test(pn.head), '英语界面：教的面板没有中文', pn.text.slice(0, 160));
  await p.setViewportSize({ width: 844, height: 390 }); await W(400);
  await EV(() => { MonsterGame._b().foeHp = 1; });
  await hear(tk.target); await mic();
  check(await until(() => EV(() => !!document.querySelector('#b-panel .b-result #b-new')), 100, 150), '英语界面：打赢了有「New in this battle」');
  rc = await EV(() => { const n = document.querySelector('#b-new'), g = document.querySelector('#b-panel .b-result [data-act=bEnd]'), r = g.getBoundingClientRect(), nr = n.getBoundingClientRect(); return { text: n.textContent, go: { top: r.top, bottom: r.bottom, right: r.right }, nb: nr.bottom, h: innerHeight, w: innerWidth }; });
  check(/New in this battle/.test(rc.text) && !CJK.test(rc.text), '英语界面：那一排没有中文', rc.text);
  check(rc.go.top >= 0 && rc.go.bottom <= rc.h + 1 && rc.go.right <= rc.w + 1 && rc.nb <= rc.go.top + 1, '横屏：新学的词在「继续」按钮上面，按钮在屏幕里', rc);
  await p.screenshot({ path: path.join(out, 'meet-recap-en-land.png') });
  await W(1600);
  for (let i = 0; i < 6 && await EV(() => !document.querySelector('#modal').hidden); i++) { await EV(() => { const c = document.querySelector('#sheet [data-act=mForget][data-k="-1"], #evo-ok:not([hidden]), #sheet [data-act=close]'); if (c) c.click(); }); await W(400); }
  await stop();

  check(!t.errs.length, '没有页面错误', t.errs);
  await t.done();
})();
