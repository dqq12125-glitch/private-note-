// 篮子：捡到的东西真的有用处（finds.js）：node tests/basket.test.js [--data 只查数据，不开浏览器] [--gpu 真显卡] [--shots 目录 另存几张截图]
// 数据：吃的 18 样、17 种属性各最爱吃 2 样、四门课的台词（日语带读音、念假名）、每天想要东西的人（只挑平常的岛民、同一天算得一样、想要的那样当天镇上一定有；一年 366 天、13 座小镇，天天每座至少一个人）、经验怎么算；
// 浏览器（Playwright Chromium）：老存档补篮子（最多 3 个、只补一次）、捡到放进篮子、卡片上那一行小字、篮子那一页（个数、按钮、心、在哪儿常见）、
// 喂伙伴（经验、跳一下冒心、每天 5 次、吃饱了不扣东西、第二天又能喂）、岛民头上的泡泡、按 A 问要东西（没有 → 在哪儿找；有 → 跟读 / 不说直接给，
// 识别只听写、说错了不算、给了 10 金币一天一次、之后说平常的话、「以后再说」接着说平常的话）、委托本里那一块、委托一条没做 / 做了一半 / 全做完时一年里每天每座小镇都有人想要东西、英文界面没有中文、别的语言的课、三维两种画面都画泡泡和心
'use strict';
const fs = require('fs'), path = require('path'), vm = require('vm'), ROOT = path.join(__dirname, '..');
let fails = 0, n = 0; const ok = (c, s, more) => { n++; if (!c) { fails++; console.log('✗ ' + s + (more === undefined ? '' : '\n    ' + JSON.stringify(more).slice(0, 700))); } return c; }, say = s => console.log('· ' + s);
const CJK = /[㐀-䶿一-鿿]/, KANA = /[ぁ-ヿ]/;
const ai = process.argv.indexOf('--shots'), SHOTS = ai > 0 ? process.argv[ai + 1] : null, OUT = path.join(__dirname, 'screenshots');
const shot = async (p, name) => { await p.screenshot({ path: path.join(OUT, 'basket-' + name + '.png') }); if (SHOTS) { fs.mkdirSync(SHOTS, { recursive: true }); fs.copyFileSync(path.join(OUT, 'basket-' + name + '.png'), path.join(SHOTS, name + '.png')); } };

// ================= 数据 =================
const w = { console }; w.window = w; w.self = w; vm.createContext(w);
const load = f => vm.runInContext(fs.readFileSync(path.join(ROOT, f), 'utf8'), w, { filename: f });
['vendor/three.min.js', 'maps.js', 'people.js', 'story.js', ...[...fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8').matchAll(/src="(isles\/[^"]+\.js)"/g)].map(m => m[1]), 'props3d.js', 'finds.js', 'quests.js', 'dex.js'].forEach(load);
const F = w.EchoFinds, EM = w.EchoMaps, Q = w.QUESTS, DEX = w.DEX;
const DAYS = [...Array(60)].map((_, i) => new Date(Date.UTC(2026, 11, 1 + i * 2)).toISOString().slice(0, 10));
const YEAR = [...Array(366)].map((_, i) => new Date(Date.UTC(2028, 0, 1 + i)).toISOString().slice(0, 10));   // 2028 是闰年：366 个日期都有
function data() {
  // ---- 吃的、最爱吃 ----
  ok(F.FOOD.length === 18 && F.FOOD.every(k => F.WORDS[k]), '吃的 18 样，都在 32 样里', F.FOOD);
  const types = Object.keys(DEX.TYPES);
  ok(types.length === 17 && types.every(t => F.LOVE[t]) && Object.keys(F.LOVE).every(t => types.includes(t)), '17 种属性都有最爱吃的', [types, Object.keys(F.LOVE)]);
  types.forEach(t => ok(F.LOVE[t].length === 2 && F.LOVE[t][0] !== F.LOVE[t][1] && F.LOVE[t].every(k => F.FOOD.includes(k)), t + ' 最爱吃 2 样不同的吃的', F.LOVE[t]));
  const used = new Set(types.flatMap(t => F.LOVE[t])); say(`最爱吃的表用到了 ${used.size} / 18 样吃的；没用到：${F.FOOD.filter(k => !used.has(k)).join('、') || '无'}`);
  ok(DEX.list.every(s => F.loveOf(s.types[0]).length === 2), '每只怪兽都查得到最爱吃什么');
  // ---- 台词 ----
  const KEYS = ['yum', 'love', 'full', 'ask', 'here', 'thanks', 'where'];
  ok(KEYS.every(k => ['en', 'es', 'ja', 'zh'].every(c => typeof F.LINES[k][c] === 'string')), '七句台词四门课都有');
  for (const c of ['en', 'es', 'ja', 'zh']) for (const k of KEYS) for (const id of (/yum|love|ask/.test(k) ? F.LIST : [null])) {
    const L = F.line(k, id, c);
    ok(L.t && !/[{}]/.test(L.t) && L.say && L.seg.map(s => s[0]).join('') === L.t, `${c} ${k} ${id || ''} 拼得起来`, L);
    if (c === 'ja') ok(!CJK.test(L.say) && KANA.test(L.say) && L.seg.every(s => !CJK.test(s[0]) || s[1]), `ja ${k} ${id || ''} 念假名，汉字都有读音`, L);
    if (c === 'en') ok(!/[^\x20-\x7e]/.test(L.t), `en ${k} ${id || ''} 只有英文`, L.t);
    if (c === 'zh') ok(CJK.test(L.t) && !/[a-z]/i.test(L.t), `zh ${k} ${id || ''} 是中文`, L.t);
  }
  ok(F.line('ask', 'apple', 'en').t === 'Do you have an apple? I need it.' && F.line('ask', 'bread', 'en').t === 'Do you have some bread? I need it.' && F.line('ask', 'key', 'en').t === 'Do you have a key? I need it.', 'en 冠词：an apple、some bread、a key', [F.line('ask', 'apple', 'en').t, F.line('ask', 'bread', 'en').t]);
  ok(/^¿Tienes una manzana\?/.test(F.line('ask', 'apple', 'es').t) && /^¿Tienes un huevo\?/.test(F.line('ask', 'egg', 'es').t) && /^¿Tienes miel\?/.test(F.line('ask', 'honey', 'es').t), 'es 冠词：una manzana、un huevo、miel', F.line('ask', 'honey', 'es').t);
  ok(F.line('love', 'egg', 'ja').t === '卵！いちばん好き！' && F.line('love', 'egg', 'ja').say === 'たまご！いちばんすき！', 'ja 带读音的那句', F.line('love', 'egg', 'ja'));
  ok(F.line('here', null, 'en').t === 'Here you are.', '递东西说 Here you are.');
  // ---- 想要东西的人 ----
  const towns = EM.all().map(id => EM.get(id)).filter(m => m.kind === 'town');
  ok(towns.length === 13, '13 座小镇', towns.length);
  EM.all().map(id => EM.get(id)).filter(m => m.kind !== 'town').forEach(m => ok(F.wants(m, DAYS[0], 5).length === 0 && F.wantItems(m, DAYS[0], 5).length === 0, m.id + ' 不是小镇，没人要东西'));
  const per = {}, ppl = {}; let two = 0, all = 0;
  towns.forEach(m => {
    const giver = new Set(Q.list.filter(q => q.map === m.id).map(q => String(q.npc))), pool = new Set(F.SET[m.theme].concat(F.WILD, m.grid.some(r => r.includes('S')) ? F.SAND : []));
    const okNpc = m.npcs.filter(n => F.ordinary(m, n)); ok(okNpc.length >= 1, m.id + ' 至少有一个平常的岛民', m.npcs.map(n => n.role + '#' + n.id));
    okNpc.forEach(n => ok((n.role === 'talk' || n.role === 'quiz') && !giver.has(String(n.id)) && !n.mon && !n.showIf && !n.hideIf && !(m.z === 0 && String(n.id) === '1'), m.id + ' #' + n.id + ' 不是委托人、对战的、剧情里的、回声博士', n));
    ok(m.npcs.filter(n => n.role !== 'talk' && n.role !== 'quiz').every(n => !F.ordinary(m, n)), m.id + ' 别的角色（门卫、渡船、托管所……）不挑');
    ppl[m.id] = new Set();
    DAYS.forEach((d, i) => {
      const s = i * 7919 % 99991, W = F.wants(m, d, s); all++;
      ok(JSON.stringify(W) === JSON.stringify(F.wants(m, d, s)), m.id + ' 同一天算得一样');
      ok(W.length >= 1 && W.length <= 2 && new Set(W.map(x => x.npc)).size === W.length && new Set(W.map(x => x.name)).size === W.length, `${m.id} ${d} 1–2 个人、各要一样不同的`, W); if (W.length === 2) two++;
      W.forEach(x => { const nn = m.npcs.find(p => String(p.id) === x.npc); ok(nn && F.ordinary(m, nn), `${m.id} ${d} #${x.npc} 是平常的岛民`); ok(pool.has(x.name), `${m.id} ${d} 要的 ${x.name} 是这座岛常见的`); per[x.name] = (per[x.name] || 0) + 1; ppl[m.id].add(x.npc); });
      const P = F.plan(m, d, s).map(q => q.name); ok(W.every(x => P.includes(x.name)), `${m.id} ${d} 要的东西今天镇上一定放了`, [W, P]);
    });
  });
  // 每座小镇天天至少一个人（12-23：两个平常的人后来都当了委托人，t6 / t7 / t11 / t12 就再也没有人想要东西了）
  ok(YEAR.length === 366 && YEAR[59] === '2028-02-29' && YEAR[365] === '2028-12-31', '一年 366 个日期', [YEAR[0], YEAR[59], YEAR[365]]);
  towns.forEach(m => {
    const bad = []; YEAR.forEach(d => [0, 5, 99990].forEach(s => { const W = F.wants(m, d, s); if (!W.length || !W.every(x => { const p = m.npcs.find(q => String(q.id) === x.npc); return p && F.ordinary(m, p); })) bad.push(d + '/' + s); }));
    ok(!bad.length, m.id + ' 一年里每一天都有人想要东西', [bad.length, bad.slice(0, 5)]);
  });
  ok(two > all * .3 && two < all * .7, '大约一半的日子是两个人', [two, all]);
  ok(towns.every(m => ppl[m.id].size >= Math.min(2, m.npcs.filter(n => F.ordinary(m, n)).length)), '不是天天同一个人要', Object.fromEntries(Object.entries(ppl).map(([k, v]) => [k, [...v]])));
  const d0 = F.wants(EM.get('t3'), DAYS[3], 5), d1 = F.wants(EM.get('t3'), DAYS[3], 6); say(`t3 ${DAYS[3]}：存档 5 → ${JSON.stringify(d0)}，存档 6 → ${JSON.stringify(d1)}`);
  say('60 天里被要过的东西：' + Object.entries(per).sort((a, b) => b[1] - a[1]).map(([k, v]) => k + ' ' + v).join('、'));
  ok(F.FEED === 5 && F.PAY === 10, '一天喂 5 次、给一样 10 金币');
}

// ================= 浏览器 =================
const L = require('../tools/look/lib.js');
async function browser() {
  fs.mkdirSync(OUT, { recursive: true });
  const { s, base } = await L.serve(), b = await L.launch({ gpu: process.argv.includes('--gpu') }), errs = [];
  const DAY = '2030-05-05';
  const open = async (o, set) => {
    const t = await L.open(b, base, Object.assign({ vp: { width: 440, height: 956 }, dsf: 1, gfx: '2d' }, o)), p = t.p; t.E = (f, a) => p.evaluate(f, a); errs.push(t.errs);
    await t.E(set => { const d = EchoWorld._debug(), E = d.E; E.S.settings.finds = true; E.S.settings.cards = false; E.S.settings.run = !!set.run; E.S.settings.ui = set.ui || 'zh'; if (window.I18N && I18N.set) I18N.set(set.ui || 'zh'); if (set.finds) E.S.world.finds = set.finds;
      window.__said = []; const a0 = E.sayFile; E.sayFile = (u, t) => { __said.push([u, t]); return a0 ? Promise.resolve() : null; };
      window.__says = []; const s0 = E.say; E.say = (t, r, g, own) => { __says.push([t, !!own]); return Promise.resolve(); };
      E.dayStr = x => (x ? new Date(x).toISOString().slice(0, 10) : set.day || '2030-05-05');
      if (set.course) { Object.defineProperty(E, 'course', { get: () => set.course, configurable: true }); Object.defineProperty(E, 'lang', { get: () => ({ script: { es: 'latin', ja: 'kana', zh: 'hanzi' }[set.course] }), configurable: true }); }
      const R = d.R; if (!R._bk) { R._bk = 1; const od = R.draw; R.draw = function (now, V) { window.__V = V; return od.call(R, now, V); }; } }, set || {});
    t.f = () => t.E(() => JSON.parse(JSON.stringify(EchoWorld._debug().E.S.world.finds || null)));
    t.lead = () => t.E(() => { const m = MonsterGame.lead(); return { lv: m.lv, xp: m.xp, uid: m.uid }; });
    t.dlg = async () => { await t.typed(); return t.dlg0(); };
    t.dlg0 = () => t.E(() => { const d = EchoWorld._debug().dlg, q = s => { const e = document.querySelector('#w-dlg:not([hidden]) ' + s); if (!e || e.offsetParent === null) return null; const c = e.cloneNode(true); c.querySelectorAll('rt').forEach(r => r.remove()); return c.textContent; }; return d ? { en: q('.d-en'), zh: q('.d-zh'), name: q('.d-name'), opts: [...document.querySelectorAll('#w-dlg [data-act=wPick]')].map(b => b.textContent), say: q('#w-say'), skip: q('#w-skip'), aiskip: q('#w-aiskip'), kind: d.pages[d.i] && d.pages[d.i].kind || '' } : null; });
    t.typed = async () => { for (let i = 0; i < 60; i++) { if (!(await t.E(() => { const d = EchoWorld._debug().dlg; return !!(d && d.typing); }))) return; await t.W(60); } };
    t.A = async () => { await t.typed(); await t.E(() => document.querySelector('#world [data-act=wA].ba').click()); await t.W(260); await t.typed(); };
    t.pick = async i => { await t.typed(); await t.E(i => document.querySelectorAll('#w-dlg [data-act=wPick]')[i].click(), i); await t.W(260); await t.typed(); };
    // 把对话框说完：说话任务点「跳过」，要选的选最后一个，别的按 A
    t.end = async () => { for (let i = 0; i < 16 && await t.E(() => !!EchoWorld._debug().dlg); i++) { await t.typed(); const k = await t.E(() => { const d = EchoWorld._debug().dlg, pg = d && d.pages[d.i]; if (!pg) return ''; if (pg.kind === 'speak' || pg.kind === 'answer') { const b = document.querySelector('#w-skip') || document.querySelector('#w-aiskip'); if (b) { b.click(); return 'skip'; } } if (pg.kind === 'choice') { const o = document.querySelectorAll('#w-dlg [data-act=wPick]'); if (o.length) { o[o.length - 1].click(); return 'pick'; } } return 'a'; }); if (k === 'a') await t.A(); else await t.W(260); } };
    t.toast = () => t.E(() => [...document.querySelectorAll('#toasts > *')].map(e => e.innerText).join(' | '));
    // 站到这个人面前、面朝 TA
    t.face = n => t.E(id => { const d = EchoWorld._debug(), q = d.M.npcs.find(x => String(x.id) === id), go = (x, y) => { const c = d.M.grid[y] && d.M.grid[y][x]; return !!c && EchoMaps.WALK.includes(c) && !d.M.npcs.some(k => k.x === x && k.y === y); };
      for (const [dir, dx, dy] of [['up', 0, 1], ['left', 1, 0], ['right', -1, 0], ['down', 0, -1]]) { const x = q.x + dx, y = q.y + dy; if (go(x, y)) { d.PL.x = d.PL.fx = x; d.PL.y = d.PL.fy = y; d.PL.dir = dir; d.PL.moving = false; const bx = x + dx, by = y + dy, ok = go(bx, by); d.FL.x = d.FL.fx = ok ? bx : x; d.FL.y = d.FL.fy = ok ? by : y; return dir; } } return null; }, String(n));
    // 跟着的怪兽站到主角旁边走得到的一格（站在主角身上 = 画面上没有它）
    t.fol = () => t.E(() => { const d = EchoWorld._debug(), go = (x, y) => { const c = d.M.grid[y] && d.M.grid[y][x]; return !!c && EchoMaps.WALK.includes(c) && !d.M.npcs.some(k => k.x === x && k.y === y); };
      for (const [dx, dy] of [[0, 1], [-1, 0], [1, 0], [0, -1], [1, 1], [-1, 1]]) { const x = d.PL.x + dx, y = d.PL.y + dy; if (go(x, y)) { d.FL.x = d.FL.fx = x; d.FL.y = d.FL.fy = y; return [x, y]; } } return null; });
    t.wantsNow = () => t.E(() => { const d = EchoWorld._debug(); return EchoFinds.wants(d.M, d.E.dayStr(), d.E.S.world.finds.s); });
    t.bubbles = () => t.E(() => Object.fromEntries((window.__V ? window.__V.npcs : []).filter(q => q.want).map(q => [q.n.id, q.want])));
    return t;
  };
  let t, p, r, f;

  // ---- 老存档补篮子：最多 3 个，只补一次 ----
  t = await open({}, { day: DAY, finds: { s: 5, d: '2030-05-04', got: ['x:1'], c: 6, n: { apple: 5, egg: 1, key: 2, corn: 1 }, g: [] } }); p = t.p; await t.go('t0'); await t.W(300); await t.closeDlg();
  f = await t.f(); ok(JSON.stringify(f.has) === JSON.stringify({ apple: 3, corn: 1, egg: 1, key: 2 }) && f.hb === 1 && f.n.apple === 5, '老存档：按捡过几次补进篮子，每样最多 3 个', f);
  r = await t.E(() => { const d = EchoWorld._debug(), f = d.E.S.world.finds; f.has.apple = 0; EchoFinds.onMap(d.M); EchoFinds.sheet(); d.E.closeModal(); return f.has.apple; }); ok(r === 0, '只补一次（吃掉了不会再补回来）', r);
  await t.E(() => { EchoWorld._debug().E.S.world.finds.has.apple = 3; });
  // ---- 捡到放进篮子、卡片上那一行小字 ----
  const W0 = await t.wantsNow(); ok(W0.length >= 1, 't0 今天有人想要东西', W0);
  const card = () => t.E(() => { const c = document.getElementById('w-find'), u = c && c.querySelector('.fd-use'); return { txt: c ? c.innerText.replace(/\s+/g, ' ') : '', use: u ? u.textContent : null }; });
  const takeAs = name => t.E(name => { const q = EchoFinds._.state().cur.list.find(x => !x.taken) || EchoFinds._.state().cur.list[0]; q.name = name; EchoFinds._.take(q, performance.now()); return EchoWorld._debug().E.S.world.finds.has[name]; }, name);
  r = await takeAs('corn'); await t.W(450); let c = await card(); ok(r === 2 && c.use === 'Emberpup 最爱吃', '捡到玉米：篮子 +1；卡片写「Emberpup 最爱吃」', [r, c]); await t.W(2600);
  r = await takeAs('pear'); await t.W(450); c = await card(); ok(r === 1 && c.use === '可以喂伙伴', '捡到梨：卡片写「可以喂伙伴」', [r, c]); await t.W(2600);
  const plain = F.LIST.find(k => !F.FOOD.includes(k) && !W0.some(x => x.name === k) && k !== 'key');
  r = await takeAs(plain); await t.W(450); c = await card(); ok(r === 1 && c.use === null, plain + ' 不能吃、今天没人要：没有那一行', [r, c]); await t.W(2600);
  const want0 = W0[0], who0 = await t.E(id => { const d = EchoWorld._debug(); return EchoFinds.wantsToday().find(x => x.npc === id).who; }, want0.npc);
  await t.E(n => { EchoWorld._debug().E.S.world.finds.has[n] = 0; }, want0.name);
  r = await takeAs(want0.name); await t.W(450); c = await card(); ok(r === 1 && c.use === who0 + ' 想要这个', '今天有人想要的：卡片写「<名字> 想要这个」（排在前面）', [want0, c]); await t.W(2600);
  await t.E(n => { EchoWorld._debug().E.S.world.finds.has[n] = 0; }, want0.name);

  // ---- 篮子那一页 ----
  await t.E(() => EchoFinds.sheet()); await t.W(400);
  r = await t.E(() => { const S = document.getElementById('sheet'), cell = k => S.querySelector('.fd-i[data-k=' + k + ']'), em = k => (cell(k).querySelector('em') || {}).textContent || '';
    return { h: S.querySelector('h2').innerText, apple: em('apple'), corn: em('corn'), key: em('key'), feedA: !!cell('apple').querySelector('[data-act=fdFeed]'), feedK: !!cell('key').querySelector('[data-act=fdFeed]'), feedTxt: (cell('apple').querySelector('[data-act=fdFeed]') || {}).textContent,
      heart: [...S.querySelectorAll('.fd-love')].map(e => e.closest('.fd-i').dataset.k).sort().join(), loves: (S.querySelector('.fd-loves') || {}).textContent || '', no: S.querySelectorAll('.fd-i.no').length, noWh: S.querySelectorAll('.fd-i.no .fd-wh').length,
      zero: [...S.querySelectorAll('.fd-i.zero')].map(e => e.dataset.k), zeroWh: S.querySelectorAll('.fd-i.zero .fd-wh').length, wh: (S.querySelector('.fd-i.no .fd-wh') || {}).textContent,
      small: [...S.querySelectorAll('button')].filter(b => b.offsetWidth && b.offsetHeight < 40).map(b => b.className + b.offsetHeight), side: S.scrollWidth - S.clientWidth, over: [...S.querySelectorAll('.fd-use')].filter(e => e.scrollWidth > e.clientWidth + 1).length }; });
  ok(r.apple === '×3' && r.corn === '×2' && r.key === '×2', '每样写着有几个', r); ok(r.feedA && !r.feedK && r.feedTxt === '😋 给 Emberpup 吃', '吃的有「给 Emberpup 吃」，钥匙没有', r);
  ok(r.heart === 'corn,tomato' && r.loves.includes('Emberpup 最爱吃') && r.loves.includes('玉米') && r.loves.includes('西红柿'), '火属性最爱吃玉米、西红柿：心 + 一行字', r);
  ok(r.no > 0 && r.noWh === r.no && /^常见：/.test(r.wh) && r.zero.includes(want0.name) && r.zeroWh === r.zero.length, '没有的灰着，写在哪儿常见', r); ok(!r.small.length && r.side <= 0 && !r.over, '按钮都不矮于 40、放得下', r);
  ok(/我的篮子/.test(r.h), '标题是「我的篮子」', r.h); await t.W(800); await shot(p, 'basket-zh');
  await t.E(() => document.querySelector('#sheet [data-act=fdWant]') && 0);

  // ---- 喂伙伴 ----
  const L0 = await t.lead(), xp1 = await t.E(() => [EchoFinds.feedXp(false, 0), EchoFinds.feedXp(true, 0), EchoFinds.feedXp(true, 4), 10 + (MonsterGame.zoneLv(0) + 1) * 8]);
  ok(xp1[0] === 17 && xp1[1] === 34 && xp1[2] === 98 && xp1[3] === 34, '经验：第 1 座岛普通 17、最爱吃 34（= 打赢一场野外）；第 5 座岛最爱吃 98', xp1);
  await t.E(() => { __says.length = 0; document.querySelector('#sheet .fd-i[data-k=apple] [data-act=fdFeed]').click(); });
  await p.waitForFunction(() => window.__V && __V.fjoy && __V.fhop > 0, null, { timeout: 1400, polling: 20 }).catch(() => {});   // 无头浏览器一帧画得慢：等画到跳起来的那一帧
  r = await t.E(() => { const V = window.__V || {}; return { joy: EchoFinds.joy(performance.now()), fhop: V.fhop, fjoy: !!V.fjoy, modal: !document.getElementById('modal').hidden }; });
  f = await t.f(); let L1 = await t.lead(), d = await t.dlg();
  ok(!r.modal && f.has.apple === 2 && f.fed[L0.uid] === 1 && L1.xp === L0.xp + 17, '喂苹果：篮子 −1、经验 +17、关掉篮子', [f.has, f.fed, L0, L1]);
  ok(r.joy && r.joy.n === 1 && r.fjoy && r.fhop > 0, '伙伴跳一下、冒一颗心', r);
  ok(d && d.en === 'Apple! Yum! I like it!' && d.zh && d.zh.includes('苹果') && d.name === 'Emberpup', '用要学的语言说一句，下面是意思', d);
  await t.W(300); r = await t.E(() => __says.slice()); ok(r.some(x => x[0] === 'Apple! Yum! I like it!' && x[1]), '念这一句（own：已经是这门课的话）', r);
  ok(/Emberpup 得到 17 点经验/.test(await t.toast()), '提示得了多少经验', await t.toast()); await t.end();
  await t.E(() => EchoFinds.feed('corn')); await t.W(150); r = await t.E(() => EchoFinds.joy(performance.now())); L1 = await t.lead(); d = await t.dlg();
  ok(L1.xp === L0.xp + 17 + 34 && r && r.n === 2 && d && /Corn! My favorite!/.test(d.en), '喂最爱吃的玉米：经验 +34、两颗心、「My favorite!」', [L1, r, d]); await t.end();
  await t.E(() => { EchoWorld._debug().E.S.world.finds.has.egg = 9; }); for (let i = 0; i < 3; i++) { await t.E(() => EchoFinds.feed('egg')); await t.W(100); await t.end(); }
  f = await t.f(); L1 = await t.lead(); ok(f.fed[L0.uid] === 5 && f.has.egg === 6, '一天喂 5 次', f);
  const xp5 = L1.xp + L1.lv * 1000; await t.E(() => EchoFinds.feed('egg')); await t.W(150); f = await t.f(); L1 = await t.lead(); d = await t.dlg();
  ok(f.has.egg === 6 && f.fed[L0.uid] === 5 && L1.xp + L1.lv * 1000 === xp5 && d && d.en === "I'm full! Thank you!" && /吃饱了/.test(await t.toast()), '第 6 次：说吃饱了，不给经验、不扣东西', [f, d]); await t.end();
  // 篮子里吃的按钮还在（明天还能喂）；跟着的怪兽看不见（踏浪……）只弹提示，不开对话框
  await t.E(() => { const d = EchoWorld._debug(); d.FL.x = d.PL.x; d.FL.y = d.PL.y; d.FL.fx = d.PL.fx; d.FL.fy = d.PL.fy; d.E.dayStr = () => '2030-05-06'; }); await t.W(100);
  await t.E(() => { __says.length = 0; EchoFinds.feed('egg'); }); await t.W(150); f = await t.f(); d = await t.dlg(); r = await t.E(() => ({ joy: EchoFinds.joy(performance.now()), says: __says.slice() }));
  ok(f.has.egg === 5 && f.fed[L0.uid] === 1 && !d && !r.joy && r.says.some(x => /^Egg!/.test(x[0])), '第二天又能喂；伙伴不在画面上：不开对话框，只提示、念一遍', [f.fed, d, r]);
  await t.E(() => { EchoWorld._debug().E.dayStr = () => '2030-05-05'; });
  await t.ctx.close();

  // ---- 岛民想要：泡泡、按 A、没有 / 有、跟读、给了以后 ----
  t = await open({}, { day: DAY, finds: { s: 5, d: DAY, got: [], c: 0, n: { apple: 1 }, has: {}, hb: 1, g: [] } }); p = t.p; await t.go('t0'); await t.W(400); await t.closeDlg();
  const WS = await t.wantsNow(), A0 = WS[0]; await t.W(200);
  r = await t.bubbles(); ok(Object.keys(r).length === WS.length && WS.every(x => r[x.npc] === F.emoji(x.name)), '想要东西的人头上的泡泡画着那样东西（别人没有）', [r, WS]);
  ok(await t.face(A0.npc), '站到 TA 面前'); await t.W(150); await shot(p, 'bubble-2d');
  const coins0 = await t.E(() => EchoWorld._debug().E.S.coins);
  await t.A(); d = await t.dlg(); const ask = F.line('ask', A0.name, 'en').t;
  ok(d && d.en === ask && d.zh && d.zh.includes(F.word(A0.name, 'zh').t) && d.opts.length === 1 && d.opts[0] === '还没有', '没有：「Do you have …?」+ 意思，只有「还没有」', d);
  await t.pick(0); d = await t.dlg(); ok(d && d.en === 'I think it is in this town today. Look around!' && /镇上/.test(d.zh || ''), '「还没有」：TA 说今天镇上就有', d); await t.end();
  ok(await t.E(() => EchoWorld._debug().E.S.coins) === coins0, '没给东西，不给金币');
  await t.A(); d = await t.dlg(); ok(!d || d.en !== ask, '再按 A：说平常的话（不再问）', d); await t.end();
  // 有了：给 TA → 跟读（说错不算、说对给）
  await t.E(n => { const E = EchoWorld._debug().E; E.S.world.finds.has[n] = 1; E.speakMode = () => 'sr'; }, A0.name); await t.face(A0.npc);   // 有话筒的那种（测试的浏览器里没有识别）
  await t.A(); d = await t.dlg(); ok(d && d.en === ask && d.opts.join() === '🎁 给 TA,以后再说', '篮子里有：「给 TA」「以后再说」', d); await shot(p, 'give-2d');
  await t.pick(0); d = await t.dlg(); ok(d && d.kind === 'speak' && /Here you are/.test(d.say || '') && d.skip === '现在不方便说，直接给' && !d.aiskip, '跟读「Here you are.」；一开始就有「现在不方便说，直接给」', d); await shot(p, 'say-2d');
  const sp0 = await t.E(() => EchoWorld._debug().E.S.stats.spoken);
  await t.E(() => { window.__rec = []; EchoWorld._debug().E.recognize = async (cb, hint) => { __rec.push(hint); return { alts: [window.__heard], err: null }; }; window.__heard = 'banana pancake'; document.querySelector('#w-mic').click(); }); await t.W(1200);
  d = await t.dlg(); f = await t.f(); ok(d && d.kind === 'speak' && !(f.gave || []).length && f.has[A0.name] === 1, '说错了：不算，还在这一页、东西没给', [d, f]);
  await t.E(() => { window.__heard = 'here you are'; document.querySelector('#w-mic').click(); }); await t.W(1400); await t.typed();
  d = await t.dlg(); f = await t.f(); r = await t.E(() => ({ coins: EchoWorld._debug().E.S.coins, spoken: EchoWorld._debug().E.S.stats.spoken, rec: __rec }));
  ok(d && d.en === 'Thank you! Here are 10 coins.' && r.coins === coins0 + 10 && f.has[A0.name] === 0 && f.gave.join() === 't0:' + A0.npc && r.spoken === sp0 + 1, '说对了：TA 谢谢、+10 金币、篮子 −1、算开口说了一句', [d, r, f]);
  await t.end(); await t.W(150); r = await t.bubbles(); ok(!r[A0.npc], '给过了：泡泡没了', r);
  await t.E(n => { EchoWorld._debug().E.S.world.finds.has[n] = 1; }, A0.name); await t.face(A0.npc); await t.A(); d = await t.dlg(); ok(!d || d.en !== ask, '同一个人一天只要一次：再按 A 是平常的话', d); await t.end();
  // 委托本里那一块
  await t.E(() => { const x = document.createElement('button'); x.dataset.act = 'wQuests'; document.getElementById('world').appendChild(x); x.click(); x.remove(); }); await t.W(400);
  r = await t.E(() => ({ h: (document.querySelector('#sheet .fd-qh') || {}).textContent, rows: [...document.querySelectorAll('#sheet .fd-q')].map(e => [e.dataset.k, e.dataset.st, e.innerText.replace(/\s+/g, ' ')]) }));
  ok(r.h === '🧺 今天想要东西的人' && r.rows.length >= WS.length && r.rows.some(x => x[0] === A0.name && x[1] === 'done' && /已经给了/.test(x[2])), '委托本：今天想要东西的人、给了的写「已经给了」', r); await t.E(() => { const s = document.getElementById('sheet'); s.scrollTop = s.scrollHeight; }); await t.W(800); await shot(p, 'quests-2d');
  await t.E(() => EchoWorld._debug().E.closeModal());
  // 第二天：又有人要（重新算）
  await t.E(() => { EchoWorld._debug().E.dayStr = () => '2030-05-06'; }); await t.W(300); const WS2 = await t.wantsNow(); r = await t.bubbles();
  ok(Object.keys(r).length === WS2.length && WS2.every(x => r[x.npc] === F.emoji(x.name)), '第二天重新算谁要什么', [WS2, r]); await t.ctx.close();

  // 「不说，直接给」：照样给，不算开口；「以后再说」接着说平常的话
  const two = F.LIST.length && (() => { for (let i = 0; i < 40; i++) { const day = new Date(Date.UTC(2030, 4, 5 + i)).toISOString().slice(0, 10); for (const id of ['t0', 't1', 't2', 't3']) { const W = F.wants(EM.get(id), day, 5); if (W.length === 2) return { day, id, W }; } } return null; })();
  ok(!!two, '找得到两个人要东西的那一天'); say(`两个人要东西：${two.id} ${two.day} ${JSON.stringify(two.W)}`);
  t = await open({}, { day: two.day, finds: { s: 5, d: two.day, got: [], c: 0, n: { apple: 1 }, has: { [two.W[0].name]: 1, [two.W[1].name]: 1 }, hb: 1, g: [] } }); p = t.p; await t.go(two.id); await t.W(400); await t.closeDlg();
  const c0 = await t.E(() => EchoWorld._debug().E.S.coins), s0 = await t.E(() => EchoWorld._debug().E.S.stats.spoken);
  await t.face(two.W[0].npc); await t.A(); await t.pick(1); d = await t.dlg(); f = await t.f();
  ok(f.has[two.W[0].name] === 1 && !(f.gave || []).length && (!d || d.en !== F.line('ask', two.W[0].name, 'en').t), '「以后再说」：不给，接着说平常的话', d); await t.end();
  await t.face(two.W[0].npc); await t.A(); await t.pick(0); await t.E(() => document.querySelector('#w-skip').click()); await t.W(300); await t.typed(); d = await t.dlg(); f = await t.f();
  r = await t.E(() => ({ coins: EchoWorld._debug().E.S.coins, spoken: EchoWorld._debug().E.S.stats.spoken, wrong: JSON.stringify(EchoWorld._debug().E.S.rev || {}).includes('here you are') }));
  ok(d && /Thank you/.test(d.en) && r.coins === c0 + 10 && r.spoken === s0 && f.has[two.W[0].name] === 0 && !r.wrong, '「现在不方便说，直接给」：照样给 10 金币，不算开口、不进复习', [d, r]); await t.end();
  await t.ctx.close();

  // ---- 委托一条没做 / 做了一半 / 全做完：一年里每一天，去过的 13 座小镇都有人想要东西 ----
  t = await open({}, { day: DAY, finds: { s: 5, d: DAY, got: [], c: 0, n: {}, g: [] } }); await t.go('t0'); await t.W(300); await t.closeDlg();
  for (const [k, name] of [[0, '一条没做'], [1, '做了一半'], [2, '全做完']]) {
    r = await t.E(([k, YEAR]) => {
      const E = EchoWorld._debug().E, WS = E.S.world, day0 = E.dayStr, s0 = WS.finds.s, vis0 = WS.visited, flags0 = WS.flags, bad = []; let rows = 0;
      WS.flags = Object.assign({}, flags0); QUESTS.list.forEach((q, i) => { delete WS.flags['q:' + q.id]; if (k === 2 || (k === 1 && i % 2)) WS.flags['q:' + q.id] = 3; });
      WS.visited = Object.fromEntries([...Array(13).keys()].map(i => [i, 1])); WS.finds.s = 100 + k;   // 换一个数：当天算过的不拿来用
      const done = EchoWorld.quests().filter(q => q.state === 'done').length, all = QUESTS.list.length;
      YEAR.forEach(d => { E.dayStr = x => (x ? day0(x) : d); const L = EchoFinds.wantsToday(); rows += L.length; for (let z = 0; z < 13; z++) if (!L.some(x => x.z === z && x.name && x.who)) bad.push(d + ' t' + z); });
      E.dayStr = day0; WS.finds.s = s0; WS.visited = vis0; WS.flags = flags0;
      return { done, all, rows, bad: bad.length, eg: bad.slice(0, 5) };
    }, [k, YEAR]);
    ok(r.done === [0, Math.floor(r.all / 2), r.all][k] && !r.bad && r.rows >= 366 * 13, '委托' + name + '：一年里每天每座小镇都有人想要东西', r);
  }
  await t.ctx.close();

  // ---- 英文界面：没有中文 ----
  t = await open({}, { ui: 'en', day: DAY, finds: { s: 5, d: DAY, got: [], c: 0, n: Object.fromEntries(F.LIST.slice(0, 14).map(k => [k, 2])), g: [8] } }); p = t.p; await t.go('t0'); await t.W(400); await t.closeDlg();
  await t.E(() => EchoFinds.sheet()); await t.W(400);
  r = await t.E(() => ({ txt: document.getElementById('sheet').innerText, small: [...document.querySelectorAll('#sheet button')].filter(b => b.offsetWidth && b.offsetHeight < 40).length, side: document.getElementById('sheet').scrollWidth - document.getElementById('sheet').clientWidth }));
  ok(!CJK.test(r.txt) && !/[、，。：]/.test(r.txt) && /My basket/.test(r.txt) && /Feed Emberpup/.test(r.txt) && /Emberpup loves/.test(r.txt) && /Often in: /.test(r.txt), '英文界面的篮子：没有中文', r.txt.slice(0, 400)); ok(!r.small && r.side <= 0, '英文界面：放得下', r); await t.W(800); await shot(p, 'basket-en');
  await t.E(() => EchoWorld._debug().E.closeModal()); const WE = await t.wantsNow(); await t.face(WE[0].npc); await t.A(); d = await t.dlg();
  ok(d && d.en === F.line('ask', WE[0].name, 'en').t && !CJK.test(JSON.stringify(d)) && d.opts.join() === "I don't have it", '英文界面问要东西：没有中文', d); await t.end();
  await t.E(() => { const x = document.createElement('button'); x.dataset.act = 'wQuests'; document.getElementById('world').appendChild(x); x.click(); x.remove(); }); await t.W(300);
  r = await t.E(() => [...document.querySelectorAll('#sheet .fd-q, #sheet .fd-qh')].map(e => e.innerText).join(' ')); ok(r && !CJK.test(r) && /Islanders who want something today/.test(r), '英文界面的委托本那一块', r); await t.ctx.close();

  // ---- 别的语言的课（中文界面）：台词是那门课的，不夹英语 ----
  for (const course of ['es', 'ja', 'zh']) {
    t = await open({}, { ui: course === 'zh' ? 'en' : 'zh', course, day: DAY, finds: { s: 5, d: DAY, got: [], c: 0, n: { apple: 2, egg: 1 }, g: [] } }); p = t.p; await t.go('t0'); await t.W(400); await t.closeDlg();
    await t.E(() => { __says.length = 0; EchoFinds.feed('apple'); }); await t.W(200); d = await t.dlg(); const want = F.line('yum', 'apple', course);
    ok(d && d.en && d.en.replace(/\s/g, '') .includes(want.seg.map(s => s[0]).join('').replace(/\s/g, '').slice(0, 3)) && !/apple|yum/i.test(d.en), course + ' 喂伙伴说的是这门课的话', [d, want.t]); await t.W(300);
    r = await t.E(() => __says.slice()); ok(r.some(x => x[0] === want.say && x[1]), course + ' 念的是这门课的（日语念假名）', [r, want.say]); await t.end();
    const WC = await t.wantsNow(); await t.face(WC[0].npc); await t.A(); d = await t.dlg(); const ak = F.line('ask', WC[0].name, course);
    ok(d && !/Do you have/.test(d.en) && d.en.replace(/\s/g, '').includes(ak.seg.map(s => s[0]).join('').replace(/\s/g, '').slice(0, 2)), course + ' 问要东西用这门课的话', [d, ak.t]);
    if (course === 'ja') { const h = await t.E(() => (document.querySelector('#w-dlg .d-en') || {}).innerHTML || ''); ok(/<ruby>/.test(h) || !CJK.test(ak.t), 'ja 汉字上面标读音', h); await shot(p, 'ask-ja'); }
    await t.end(); await t.ctx.close();
  }

  // ---- 三维（新画风、老三维）：泡泡、心 ----
  for (const look of ['new', '']) {
    const tag = look ? '新画风' : '老三维';
    t = await open({ gfx: 'low', look }, { day: DAY, finds: { s: 5, d: DAY, got: [], c: 0, n: { apple: 2, corn: 1 }, g: [] } }); p = t.p; await t.go('t0'); await t.W(800); await t.closeDlg();
    const W3 = await t.wantsNow(); await t.face(W3[0].npc); await t.W(900);
    r = await t.E(() => { const R = EchoWorld._debug().R; return { kind: R.kind, w: R.wants ? R.wants() : -1 }; }); ok(r.kind === '3d' && r.w >= 1, tag + '：头上画着泡泡', r);
    await shot(p, 'bubble-3d-' + (look || 'old'));
    ok(await t.fol(), tag + '：伙伴站在旁边'); await t.W(500);
    await t.E(() => EchoFinds.feed('corn')); await p.waitForFunction(() => EchoWorld._debug().R.hearts() > 0, null, { timeout: 1500, polling: 30 }).catch(() => {});
    r = await t.E(() => ({ h: EchoWorld._debug().R.hearts(), joy: EchoFinds.joy(performance.now()), dlg: !!EchoWorld._debug().dlg, fj: !!(window.__V && __V.fjoy), sf: !!(window.__V && __V.showF) })); ok(r.h === 2, tag + '：喂最爱吃的，伙伴头上两颗心', r);
    await t.E(() => document.querySelector('#world [data-act=wA].ba').click()); await t.W(120); await shot(p, 'feed-3d-' + (look || 'old'));   // 按一下 A 把字显示全（心还在）
    await t.end(); await t.W(1600); r = await t.E(() => EchoWorld._debug().R.hearts()); ok(r === 0, tag + '：一会儿心就没了', r);
    if (look) { await t.E(n => { EchoWorld._debug().E.S.world.finds.has[n] = 1; }, W3[0].name); await t.face(W3[0].npc); await t.W(600); await t.A(); d = await t.dlg(); ok(d && d.opts.length === 2, tag + '：按 A 问要东西', d); await t.W(300); await shot(p, 'give-3d-new'); await t.end(); }
    const geo = async () => { await t.W(700); return (await t.info()).geo; }; await t.go('r0'); await geo(); await t.go('t0'); const g1 = await geo(); for (let i = 0; i < 3; i++) { await t.go('r0'); await geo(); await t.go('t0'); } const g2 = await geo(); ok(g2 <= g1 + 3, tag + ' 来回换地图，几何体不越攒越多', [g1, g2]);
    await t.ctx.close();
  }
  ok(errs.flat().length === 0, '没有脚本错误', errs.flat()); await b.close(); s.close();
}
(async () => { data(); if (!process.argv.includes('--data')) await browser(); console.log(fails ? `\n❌ ${fails} / ${n} 条没过` : `\n✅ 全部通过（${n} 条）`); process.exit(fails ? 1 : 0); })().catch(e => { console.error(e); process.exit(1); });
