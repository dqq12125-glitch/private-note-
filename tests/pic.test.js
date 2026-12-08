// 图和词要对得上（2026-12-08，试玩的人：「图片跟单词一定是强相关的」；game.js 的 picOk、tools/pic/README.md）：
//  · 词库（不开浏览器，tools/pic/check.js）：每个词一张图；标了 { pic: 1 }（图够直接）的那张图同单元别的词不能也用；book.js 和 tools/book 一样
//  · 中文界面：有中文意思，图只是配图——一切照旧（凭记忆说给的是意思、对战的小招还是遮着）
//  · 英语界面学英语（没有意思可看）：图够直接的词照旧「看图说」；不够直接的不拿图当唯一的提示——
//    闯关 / 复习先念一遍再看首字母说、对战整个词亮着先念一遍、单词小课不出「看意思选词」、送礼的村民只拿够直接的图问「这是什么」
// 运行：node tests/pic.test.js（约 40 秒）
const H = require('./helpers');
const path = require('path');
const PIC = require('../tools/pic/check.js');
(async () => {
  const t = await H.open({ audit: false });
  const { p, W, out } = t;
  const check = (ok, what, more) => { t.check(ok, what); if (!ok && more !== undefined) console.log('    ', JSON.stringify(more).slice(0, 900)); return ok; };
  const EV = (f, a) => p.evaluate(f, a);
  const until = async (f, n, ms) => { for (let i = 0; i < (n || 60); i++) { if (await f()) return true; await W(ms || 150); } return false; };
  const CJK = /[　-〿㐀-䶿一-鿿＀-￯]/;

  // ---------- 词库（不开浏览器） ----------
  const { bad, stat, units } = PIC.check();
  check(!bad.length, '词库：每个词一张图、够直接的图同单元不重复、book.js 和 tools/book 一样', bad.slice(0, 8));
  check(stat.units === 59 && stat.words > 1600, '词库：59 个单元都读到了', stat);
  check(stat.pic >= 250 && stat.pic <= stat.words * 0.4, '词库：图够直接的是少数（' + stat.pic + ' / ' + stat.words + '），不是全标上了', stat);
  check(!stat.none.length, '词库：每个单元至少有一个图够直接的词（村民问「这是什么」有得问）', stat.none);
  const flagOf = (id, en) => { const u = units.find(u => u.id === id), x = u && u.words.find(x => x[0] === en); return x ? PIC.flag(x) === 1 : null; };
  check(flagOf('w1', 'pen') === true && flagOf('w8', 'panda') === true && flagOf('hj7a-1', 'guitar') === true, '词库：pen、panda、guitar 这种画得出来的词，图够直接');
  check(flagOf('w0', 'hello') === false && flagOf('hj7b-1', 'medical') === false && flagOf('w7', 'birthday') === false, '词库：hello、medical（抽象）、birthday（和 cake 分不开）不算');

  // ---------- 游戏里 ----------
  const base = (extra, set) => Object.assign({
    seenIntro: true, coins: 500, micCheck: 'skip',
    settings: Object.assign({ tts: 'online', mode: 'auto', gfx: '2d', sfx: false, gate: false, cards: false, music: 'off' }, set || {}),
    player: { gender: 'girl', name: 'Coco' }, book: { at: -1, mix: 0, view: 'isle', vb: '' },
    mon: { v: 2, box: [{ uid: 'a', sp: 'tidalfin', lv: 10, xp: 0 }], team: ['a'], dex: {}, balls: 10, potions: 10, bag: {}, badges: {} },
    world: { v: 3, started: true, map: 't0', x: -1, y: -1, dir: 'up', arrive: 'door:C', visited: { 0: 1 }, flags: { 's:intro': 1, 's:mom': 1, 's:starter': 1, 's:rival1': 1, 's:expshare': 1 }, daily: {} },
  }, extra || {});
  const put = async (extra, set) => {
    await EV(x => localStorage.setItem('echo-island-v1', JSON.stringify(x)), base(extra, set)); await p.reload(); await W(600);
    await EV(() => { EchoTalk.cloudSR = () => true; EchoTalk.aiTip = async () => ''; EchoTalk.listenOnce = async () => ({ text: '', err: 'no-speech' }); });
  };
  // 全部单元的每个词：图够不够（游戏里的 picOk）、凭记忆说时给什么提示
  const table = () => EV(() => {
    const n = 13 + window.BOOKS.list.reduce((s, b) => s + b.units.length, 0), G = window.EchoGame.pic, r = [];
    const W = i => (i < 13 ? window.WORLDS[i] : window.BOOKS.list.flatMap(b => b.units)[i - 13]);
    for (let wi = 0; wi < n; wi++) W(wi).words.forEach((x, i) => r.push({ wi, i, en: x[0], ok: G.ok(wi, i), live: G.cue(wi, i, true), still: G.cue(wi, i, false) }));
    return r;
  });

  // 中文界面：一切照旧
  await put({}, {});
  let T = await table();
  check(T.length === stat.words && T.filter(x => x.ok).length === stat.pic, '游戏里读到的标记和词库一样（' + stat.pic + ' 个）', { n: T.length, ok: T.filter(x => x.ok).length });
  check(T.every(x => x.live === 'mean' && x.still === 'mean'), '中文界面：凭记忆说给的都是中文意思，和图够不够没关系');
  const miniZh = await EV(() => window.EchoGame.pic.mini(0, 0));
  check(miniZh.filter(q => q.type === 'mw').length === 3, '中文界面：你好岛第 1 节小课照旧有 3 道「看意思选词」', miniZh.map(q => q.type).join(' '));

  // 英语界面：够直接的看图说，不够的先念一遍 / 看着念
  await put({}, { ui: 'en' });
  T = await table();
  check(T.every(x => (x.ok ? x.live === 'pic' && x.still === 'pic' : x.live === 'hear' && x.still === 'read')), '英语界面：图够直接的「看图说」，不够直接的闯关里先念一遍（hear）、对战里看着念（read）', T.filter(x => (x.ok ? x.live !== 'pic' : x.live !== 'hear')).slice(0, 5));
  const of = en => T.find(x => x.en === en);
  check(of('pen').live === 'pic' && of('hello').live === 'hear' && of('medical').live === 'hear', '英语界面：pen 看图说；hello、medical 先念一遍');
  const mini = await EV(() => { const r = []; for (let wi = 0; wi < 13; wi++) for (let k = 0; k < 4; k++) window.EchoGame.pic.mini(wi, k).forEach(q => r.push({ wi, k, type: q.type, i: q.i })); return r; });
  const mw = mini.filter(q => q.type === 'mw');
  check(mw.length > 20 && mw.every(q => T.find(x => x.wi === q.wi && x.i === q.i).ok), '英语界面：单词小课的「看意思选词」只出图够直接的词（' + mw.length + ' 道）', mw.filter(q => !T.find(x => x.wi === q.wi && x.i === q.i).ok).slice(0, 5));
  check(!mini.some(q => q.wi === 0 && q.k === 0 && q.type === 'mw') && mini.filter(q => q.wi === 1 && q.k === 0 && q.type === 'mw').length === 3, '英语界面：你好岛第 1 节（hello……）没有「看意思选词」，文具岛第 1 节（pen、pencil、ruler）照旧有 3 道');

  // 闯关 / 复习的「看图说英语」题：图不够直接的换成「先听一遍，再看首字母说」；够直接的照旧只给图
  const spQ = async (wi, i) => { await EV(([wi, i]) => { window.EchoGame.goHome(); window.EchoGame.playQs([['sp', wi, i]]); }, [wi, i]); await W(600); return EV(() => { const P = window.EchoGame.P(), tx = s => (document.querySelector(s) || {}).textContent || ''; return { type: P.q.type, cue: P.cue, fade: P.fade, blind: !!P.blind, title: tx('#p-body .q-title'), label: tx('#p-body .q-type'), st: tx('#p-body #st'), emoji: tx('#p-body .say-emoji'), mean: !!document.querySelector('#p-body .say-zh'), text: tx('#p-body') }; }); };
  let said0 = await EV(() => window.EchoGame.T.RT.sayId || 0);
  let sq = await spQ(0, 0);   // hello
  check(sq.type === 'sr_w' && sq.cue === 'hear' && sq.fade === 1 && !sq.blind && /^Listen once, then use the first letters/.test(sq.title) && /^h_+$/.test(sq.st.trim()) && !!sq.emoji && !sq.mean && !CJK.test(sq.text),
    '英语界面闯关：「看图说英语」抽到 hello（图不够直接）→ 先听一遍，再看首字母说（h____），图还在', sq);
  check(await until(async () => (await EV(() => window.EchoGame.T.RT.sayId || 0)) > said0, 20, 100), '这一题先自动念一遍');
  await p.screenshot({ path: path.join(out, 'pic-practice-weak-en-port.png') });
  sq = await spQ(0, 7);       // teacher
  check(sq.type === 'sp' && sq.cue === 'pic' && sq.fade === 2 && sq.blind && /^Look at the picture and say it in English/.test(sq.title) && /^_+$/.test(sq.st.trim()) && !sq.mean,
    '英语界面闯关：抽到 teacher（图够直接）→ 照旧只给图，凭记忆说', sq);
  await p.screenshot({ path: path.join(out, 'pic-practice-strong-en-port.png') });
  await EV(() => window.EchoGame.goHome());

  // 对战（不开新手照顾、不开先教再考）：英语界面里图不够直接的词整个亮着、先念一遍；够直接的照旧遮着看图说
  const B = () => EV(() => { const b = MonsterGame._b(); if (!b) return null; const t = b.task; return { turn: b.turn, task: t && { kind: t.kind, target: t.target, q: t.q, fade: t.fade, nw: !!t.nw } }; });
  const panel = () => EV(() => { const g = s => document.querySelector('#b-panel ' + s), say = g('#b-say'); return { head: (g('.task-h') || {}).textContent || '', say: say ? say.textContent : '', mask: !!(say && say.classList.contains('mask')), hintBtn: !!g('[data-act=bHint]'), hear: !!g('[data-act=bHear]'), emoji: (g('.say-emoji') || {}).textContent || '', text: (document.querySelector('#b-panel') || {}).textContent || '' }; });
  const sayId = () => EV(() => window.EchoGame.T.RT.sayId || 0);
  const start = async () => {
    await EV(() => { MonsterGame.battle('wild', 0, { onEnd() {}, foes: [MonsterGame.newMon('twigling', 3)] }); });
    check(await until(() => EV(() => !!document.querySelector('[data-act=bMove]:not([disabled])')), 80, 150), '对战开始，轮到自己');
    await EV(() => { const b = MonsterGame._b(); b.foeHp = 99999; Object.keys(b.hp).forEach(k => { b.hp[k] = 99999; }); });
  };
  const back = async () => { await EV(() => { const k = document.querySelector('#b-panel [data-act=bBack]'); if (k) k.click(); }); await W(250); };
  // 点单词小招（固定随机数定出哪个词）；返回出的题
  const wordMove = async rnd => {
    const n = await EV(() => document.querySelectorAll('[data-act=bMove]').length);
    for (let i = 0; i < n; i++) {
      const ok = await EV(([i, rnd]) => { const b = document.querySelectorAll('[data-act=bMove]')[i]; if (!b || b.disabled) return false; const r0 = Math.random; Math.random = () => rnd; b.click(); Math.random = r0; return true; }, [i, rnd]);
      if (!ok) continue;
      await W(250);
      const s = await B();
      if (s && s.task && s.task.kind === 'word') return s.task;
      await back();
    }
    return null;
  };
  const stop = () => EV(() => { MonsterGame.stop(); window.EchoGame.closeModal(); window.EchoGame.goHome('mon'); });
  // 找一道图不够直接的、一道够直接的
  const find = async want => {
    for (let k = 0; k < 12; k++) {
      const id0 = await sayId(), tk = await wordMove((k + 0.5) / 12);
      if (!tk) return null;
      const ok = T.find(x => x.wi === tk.q.w && x.i === tk.q.i).ok;
      if (ok === want) { await W(500); return { tk, pn: await panel(), said: (await sayId()) > id0 }; }
      await back();
    }
    return null;
  };
  await start();
  let r = await find(false);
  check(r && r.tk.fade === 0 && !r.pn.mask && r.pn.say.trim().toLowerCase() === r.tk.target.toLowerCase() && r.pn.hear && !r.pn.hintBtn && /Listen first/.test(r.pn.head) && r.said,
    '英语界面对战：图不够直接的词（' + (r && r.tk.target) + '）整个词亮着、先念一遍、跟着念', r && { tk: r.tk, head: r.pn.head, say: r.pn.say, said: r.said });
  check(r && !!r.pn.emoji && !CJK.test(r.pn.text), '图照样在（当配图），面板没有中文', r && r.pn.text.slice(0, 120));
  await p.screenshot({ path: path.join(out, 'pic-battle-weak-en-port.png') });
  await back();
  r = await find(true);
  check(r && r.tk.fade === 2 && r.pn.mask && /_/.test(r.pn.say) && r.pn.hintBtn && /Say the English for the picture/.test(r.pn.head),
    '英语界面对战：图够直接的词（' + (r && r.tk.target) + '）照旧遮着、看图凭记忆说', r && { tk: r.tk, head: r.pn.head, say: r.pn.say });
  await p.screenshot({ path: path.join(out, 'pic-battle-strong-en-port.png') });
  await stop();
  // 中文界面：图不够直接的词照旧是「看图说英语」（有中文意思可看）、对战也照旧遮着
  await put({}, {});
  sq = await spQ(0, 0);
  check(sq.type === 'sp' && sq.fade === 2 && sq.mean && /看图/.test(sq.title), '中文界面闯关：hello 照旧是「看图，用英语说出来」（图 + 中文意思）', sq);
  await EV(() => window.EchoGame.goHome());
  await start();
  r = await find(false);
  check(r && r.tk.fade === 2 && r.pn.mask && /说出图上的英文/.test(r.pn.head), '中文界面对战：一切照旧（遮着，图 + 中文意思）', r && { tk: r.tk, head: r.pn.head });
  await stop();

  // 送礼的村民（「What is this in English?」只给一张图）：英语界面只拿图够直接的词问；中文界面照日子轮，一个字不变
  const enter = async ui => {
    await put({ world: Object.assign(base().world, { visited: { 0: 1, 1: 1, 2: 1, 3: 1, 4: 1, 5: 1, 6: 1 } }) }, ui ? { ui, mode: 'self' } : { mode: 'self' });   // 自评：答题页直接点选项
    await p.click('[data-act=wEnter]'); await W(900);
  };
  const gift = async (map, day) => {
    await t.go(map); await W(300);
    await EV(day => { window.__gd = window.__gd || Date.prototype.getDate; Date.prototype.getDate = function () { return day; }; }, day);   // eslint-disable-line no-extend-native
    const ok = await t.talkTo(n => n.role === 'gift');
    const pg = ok && await EV(() => { const d = EchoWorld._debug(), g = d.dlg, pg = g && g.pages.find(x => x.pic), n = d.M.npcs.find(q => q.role === 'gift'); return pg ? { w: pg.q.w, i: pg.q.i, pic: pg.pic, seed: n.seed, n: window.WORLDS[pg.q.w].words.length, opts: pg.opts.map(o => o.t) } : null; });
    await EV(() => { Date.prototype.getDate = window.__gd; });   // eslint-disable-line no-extend-native
    return pg;
  };
  const done = async () => { for (let i = 0; i < 8 && (await t.dbg()).dlg; i++) { await t.typed(); if (!(await t.task())) await t.A(); await W(150); } return !(await t.dbg()).dlg; };
  await enter('en');
  const MAP = 'i6J';   // 作息岛的民房：13 个词里只有两三个图够直接
  let asked = [], swapped = 0;
  for (const day of [1, 2, 3, 4, 5, 6, 7]) {
    const g = await gift(MAP, day);
    if (!g) { check(false, '找到送礼的村民（' + MAP + '）'); break; }
    const def = (g.seed + day) % g.n, row = T.find(x => x.wi === g.w && x.i === g.i);
    asked.push({ day, en: row.en, ok: row.ok, def });
    if (g.i !== def) swapped++;
    if (day === 1) { await t.typed(); await p.screenshot({ path: path.join(out, 'pic-gift-en-port.png') }); }
    if (!(await done())) { check(false, '村民的对话走得完'); break; }
  }
  check(asked.length === 7 && asked.every(a => a.ok), '英语界面：村民 7 天问的都是图够直接的词（' + [...new Set(asked.map(a => a.en))].join('、') + '）', asked);
  check(swapped >= 3 && new Set(asked.map(a => a.def)).size === 7, '其中 ' + swapped + ' 天照日子轮到的词图不够直接，换成了够直接的', asked);
  await enter();
  asked = [];
  for (const day of [1, 2, 3, 4]) { const g = await gift(MAP, day); if (!g) break; asked.push({ day, i: g.i, def: (g.seed + day) % g.n }); if (!(await done())) break; }
  check(asked.length === 4 && asked.every(a => a.i === a.def), '中文界面：村民照日子轮着问，和以前一样', asked);

  await t.done();
})().catch(e => { console.error(e); process.exit(1); });
