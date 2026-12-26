// 剧情的成年人版（isles/w-who.js）：node tests/who-story.test.js  [--node 只跑 A] [--ui 只跑 B]
//   A 不开浏览器：真的 maps.js、people.js、story.js、isles/*、who.js，换三个人（9 岁 / 13–17 / 18+）各把 0–12 岛和冠军赛走到底——
//     进每张图、和每个人说话、碰每个机关、走每一格，答对题、打赢架，走到没有新标记为止。
//     三个人记的标记、拿到的东西、打的架、走过来走开的人，一步一步都要一样；孩子、青少年听到的每一句和写的一样；
//     成年人听到的、看到的（台词、招牌、地上的字、名字牌、训练师的话）没有爸妈、几岁、学校见（泡泡狮的试炼也不问几岁）；换过的句子在四门课、七种界面语言、录音名单里都有
//   B 浏览器（公开版）：成年人醒来那段没有男孩女孩的卡片、房东来开口；港口的船和水手杰克；第 5 岛的岛主不和玩家同一张脸；
//     对着小孩角色没有聊天按钮，对着大人有；孩子、13–17 还是原来那版
'use strict';
const fs = require('fs'), path = require('path'), vm = require('vm');
const WHO = require('./who-kit.js');
const ROOT = path.join(__dirname, '..'), rd = f => fs.readFileSync(path.join(ROOT, f), 'utf8'), js = f => JSON.parse(rd(f));
const A = process.argv.slice(2), only = k => A.includes('--' + k);
let fails = 0;
const ok = (c, m, x) => { console.log((c ? '✓ ' : '✗ ') + m + (c || x === undefined ? '' : '  —— ' + (typeof x === 'string' ? x : JSON.stringify(x)).slice(0, 1200))); if (!c) fails++; return c; };
const uniq = a => [...new Set(a)];

// ---------- A 不开浏览器 ----------
// 什么都接得住的假东西（画布、音效、屏幕上的元素）
const any = () => { const f = function () {}; const p = new Proxy(f, { get: (t, k) => (k === Symbol.toPrimitive ? () => '' : k === 'then' ? undefined : k === 'length' ? 0 : k === Symbol.iterator ? function* () {} : p), set: () => true, apply: () => p, construct: () => p, has: () => true }); return p; };
const SCRIPTS = ['data.js', 'i18n.js', 'who.js', 'who-texts.js', 'dex.js', 'people.js', 'maps.js', 'story.js', ...[...rd('index.html').matchAll(/<script src="(isles\/[^"]+)"/g)].map(m => m[1])];

function world(who) {
  const S = WHO.save({ settings: {}, player: { name: 'Leo', gender: 'boy' }, teach: { v: 1, know: 'none', step: 'done', own: { name: 'Leo' }, done: {} }, mon: { badges: {}, box: [{ uid: 'm1', sp: 'emberpup', lv: 60 }], team: ['m1'], bag: {} }, world: { flags: {}, visited: {}, daily: {} }, stars: {} }, who);
  const ls = { 'echo-who': WHO.box(who) }, LS = { getItem: k => (k in ls ? ls[k] : null), setItem: (k, v) => { ls[k] = String(v); }, removeItem: k => { delete ls[k]; }, key: i => Object.keys(ls)[i], get length() { return Object.keys(ls).length; } };
  const ctx = { console, localStorage: LS, document: any(), Image: function () { return any(); }, setTimeout: f => { Promise.resolve().then(f); return 0; }, clearTimeout() {}, setInterval: () => 0, clearInterval() {}, performance: { now: () => 0 }, addEventListener() {}, navigator: {}, location: { search: '', href: '' }, EchoTeach: { on: true, S }, Cartoon: any() };
  ctx.window = ctx; vm.createContext(ctx);
  // 随机数固定：两版抽到的一样
  vm.runInContext('(() => { let s = 7; Math.random = () => (s = (s * 16807) % 2147483647) / 2147483647; })();', ctx);
  SCRIPTS.forEach(f => vm.runInContext(rd(f), ctx, { filename: f }));
  return { ctx, S };
}

// 要选对才往下走的那几处（拨钟、生日日历、按课程表摆书、天气机）；别的选第一个
const PICK = {
  'When does the baker get up?': '5:00', 'When does the student get up?': '6:30', 'When does the mayor get up?': '7:00',
  "It's three o'clock.": '3:00', "It's half past six.": '6:30', "It's half past four.": '4:30',
  'My birthday is on October 1st.': '10月1日', 'My birthday is on May 2nd.': '5月2日', "It's on June 12th. I make my own cake!": '6月12日',
  'Button 1 of 3. Which weather?': 'sunny', 'Button 2 of 3. Which weather?': 'rainy', 'Button 3 of 3. Which weather?': 'windy',
};
const BOOK = { 'Which book is first?': 0, 'Which book is second?': 1, 'Which book is third?': 2 };
function pick(p, heard) {
  const h = p.opts.map(o => String(o.html || o.t || ''));
  if (p.en in BOOK) { const day = [...heard].reverse().find(t => /^On (Monday|Tuesday) we have/.test(t)), b = (/^On M/.test(day) ? 'mes' : 'cup')[BOOK[p.en]]; return Math.max(0, h.findIndex(x => x.includes('data-b="' + b + '"'))); }
  const v = PICK[p.en]; if (!v) return 0;
  const wx = { sunny: '☀️', rainy: '🌧️', windy: '🌬️' }[v]; if (wx) return Math.max(0, h.findIndex(x => x.includes(wx)));   // 天气机：别的课里按钮上不是英语
  return Math.max(0, h.findIndex(x => x.includes('data-v="' + v + '"') || x.toLowerCase().includes(v)));
}

// 假的地图上下文（world.js 的 SC）：做了什么记在 log 里，说了什么记在 said 里
function player(who) {
  const { ctx, S } = world(who), W = ctx, ST = W.EchoStory, MAPS = W.EchoMaps, WHOS = W.EchoStoryWho;
  const log = [], said = [], ws = S.world;
  let map = null, scripted = 0;
  const pl = { x: 1, y: 1, dir: 'up' }, fl = { x: 1, y: 2 };
  const note = (...a) => log.push(a.map(x => (typeof x === 'string' ? x : JSON.stringify(x))).join(' '));
  const DEX = W.DEX, sp = id => (DEX.byId && DEX.byId[id]) || { id, en: id, zh: id, types: [], type: 'fire' };
  const pages = q => { q.forEach(p => { if (p) said.push({ at: map && map.id, who: p.who, look: p.look && p.look.id, en: p.en || '', zh: p.zh || '', kind: p.kind || '', target: p.target || '', opts: (p.opts || []).map(o => o.t || o.html || ''), ui: p.ui || '' }); }); return q; };
  const MG = new Proxy({
    species: sp, zoneLv: z => 5 + z * 4, teamOf: (list, n, lv, k) => Array.from({ length: n || 1 }, () => ({ sp: 'nibbler', lv, k })), newMon: (id, lv) => ({ sp: id, lv }), anyAlive: () => true, leadSpecies: () => (flag('starter') || C._lead ? sp('emberpup') : null), itemCount: () => 0, STARTERS: ['emberpup', 'bubbly', 'sproutling'], STRONG: { fire: ['grass'], water: ['fire'], grass: ['water'] }, ITEMS: {},
    addItem: (k, n) => { S.mon.bag[k] = (S.mon.bag[k] || 0) + (n || 1); note('give', k, n || 1); }, giveStarter: id => note('starter', id), healAll: () => note('heal'), grown: id => id,
  }, { get: (t, k) => (k in t ? t[k] : any()) });
  const E = new Proxy({
    S, teach: { on: true, legend: () => 0, LEGEND: { book: 1, streak: 1, chat: 1, master: 1 } }, lang: null, course: undefined, W: W.WORLDS || Array.from({ length: 13 }, () => ({ en: 'X', zh: '', name: '', boss: { name: '' }, words: [] })), SFX: any(), save() {}, toast() {}, say() {}, confetti() {}, dayStr: () => '2026-01-01', renderHome() {}, renderTop() {}, music: any(), jingle() {},
  }, { get: (t, k) => (k in t ? t[k] : any()) });
  const flag = k => !!ws.flags['s:' + k];
  // 对话：和 world.js 的 talk、insertPages 一样先过一遍 fix，再一页一页演；该答的答对，该说的说对，要选的选第一个
  async function talk(ps) {
    const q = pages(WHOS.fix(ps.filter(Boolean)).slice());
    const more = async r => { const x = await r; if (Array.isArray(x) && x.length) q.unshift(...pages(WHOS.fix(x.filter(Boolean)))); };
    let n = 0;
    while (q.length) {
      if (++n > 400) throw new Error('这段对话说不完：' + (map && map.id));
      const p = q.shift();
      if (p.onShow) p.onShow();
      if (p.kind === 'answer' || p.kind === 'speak') { if (p.pass) await more(p.pass(100)); }
      else if (p.kind === 'choice') { if (p.pick) await more(p.pick(pick(p, said.map(q => q.en)))); }
      else if (p.kind === 'custom' && p.mount) await new Promise(r => { try { p.mount(any(), x => { more(x).then(r); }); } catch (e) { r(); } setImmediate(r); });
    }
  }
  const openG = new Set();
  const C = {
    get E() { return E; }, get MG() { return MG; }, get map() { return map; }, pl, fl, get LOOKS() { return W.EchoPeople.LOOKS; }, pname: () => 'Leo', rivalInfo: () => ({ name: 'Mia', g: 'f', look: W.EchoPeople.LOOKS.girl2 || W.EchoPeople.LOOKS.kidF }), portrait: () => 'img', plook: () => W.EchoPeople.LOOKS.boy,
    flag, set: k => { if (!flag(k)) note('set', k); ws.flags['s:' + k] = 1; }, talk, wait: async () => {}, npc: f => map.npcs.find(f),
    spawn: o => { const n = Object.assign({ id: 'tmp' + (++scripted), face: 'down', role: 'story', temp: true }, o); note('spawn', map.id, n.role, n.mon || '', n.x, n.y); map.npcs.push(n); return n; },
    remove: n => { note('remove', map.id, (n && n.mon) || '', n ? n.x + ',' + n.y : ''); map.npcs = map.npcs.filter(q => q !== n); },
    walk: async (n, dir, k) => { const [dx, dy] = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] }[dir]; n.x += dx * k; n.y += dy * k; }, walkPlayer: async (dir, k) => { const [dx, dy] = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] }[dir]; pl.x += dx * k; pl.y += dy * k; },
    face() {}, facePlayer: d => { pl.dir = d; }, faceEach() {}, alert: async () => {}, battle: async (kind, o) => { note('battle', kind, map.id, o.tag || '', (o.foes || []).map(q => q && q.sp + (q.k || '') + q.lv).join('+'), o.arena || ''); (C.fought = C.fought || []).push({ name: o.trainer && o.trainer.name }); return kind === 'wild' && C._catch ? 'caught' : 'win'; },
    scene: any, setOverlay() {}, filter() {}, note() {}, setOver: (x, y, c) => { if (map.over && map.over[y]) { const r = map.over[y]; if (typeof r === 'string') map.over[y] = r.slice(0, x) + c + r.slice(x + 1); else r[x] = c; } }, over: (x, y) => (map.over && map.over[y] && map.over[y][x]) || '',
    goMap: async (id, how) => { note('go', id, how || ''); load(id); }, hud() {},
    openGate: (i, keep) => { (map.gates || []).forEach(g => { if (i === 'all' || g.i === i) { openG.add(map.id + g.x + ',' + g.y); if (keep) ws.flags['gate:' + map.id + ':' + g.i] = 1; } }); note('open', map.id, i); },
    closeGate: i => { (map.gates || []).forEach(g => { if (i === 'all' || g.i === i) { openG.delete(map.id + g.x + ',' + g.y); delete ws.flags['gate:' + map.id + ':' + g.i]; } }); }, gateOpen: i => { const g = (map.gates || [])[i]; return !!g && openG.has(map.id + g.x + ',' + g.y); },
    teleport: (x, y, dir) => { pl.x = x; pl.y = y; if (dir) pl.dir = dir; }, refresh() {}, tile: (x, y) => (map.grid[y] && map.grid[y][x]) || '#', skillReady: () => true, hasHM: () => true, give: (k, n) => MG.addItem(k, n || 1),
    badges: () => Object.keys(S.mon.badges).length, gymNeed: () => ({ ok: true, need: 0, done: 0, missing: [] }), daily: () => false, flags: () => ws.flags, say() {},
  };
  const CACHE = {};
  function load(id) { map = CACHE[id] || (CACHE[id] = (() => { const m = MAPS.get(id); m.def = m.def || {}; return m; })()); ws.visited[map.z] = 1; const s = map.start || { x: 1, y: 1 }; pl.x = s.x; pl.y = s.y; return map; }
  return { W, C, S, log, said, pages, load, get map() { return map; }, ST, WHOS, MAPS, flag };
}

// 走到底：每一座岛一遍一遍地走，直到没有新的标记、没有新拿到的东西
const flagOK = (n, f) => (!n.showIf || [].concat(n.showIf).every(k => f(k))) && (!n.hideIf || ![].concat(n.hideIf).some(k => f(k)));
async function crawl(P, zs, o) {
  o = o || {}; const { C, ST, S } = P, WALK = P.MAPS.WALK, all = P.MAPS.all(), walkable = (m, x, y) => m.grid[y] && WALK.includes(m.grid[y][x]);
  const errs = [], run = async f => { if (!f) return; try { await f(); } catch (e) { errs.push(P.map.id + '：' + (e.stack || e).split('\n').slice(0, 2).join(' ')); } };
  for (const z of zs) {
    const ids = all.map(m => m.id || m).filter(id => { const m = P.MAPS.get(id); return (m.isle != null ? m.isle : m.z) === z; });
    for (let round = 0; round < 14; round++) {
      const before = JSON.stringify([S.world.flags, S.mon.bag]);
      for (const id of ids) {
        P.load(id); await run(ST.enter(C, 'start'));
        const back = () => { if (P.map.id !== id) P.load(id); };
        for (const n of P.map.npcs.slice()) {
          back(); if (!P.map.npcs.includes(n) || !flagOK(n, P.flag) || ST.hidden(C, n)) continue;
          C.pl.x = n.x; C.pl.y = n.y + 1; await run(ST.talk(C, n));
        }
        back();
        for (let y = 0; y < P.map.H; y++) for (let x = 0; x < P.map.W; x++) {
          back(); const t = P.map.grid[y][x];
          if (t === 'Z') await run(ST.tile(C, { statue: true, x, y })); else if (t === '|') await run(ST.tile(C, { gate: true, x, y }));
          back(); if (walkable(P.map, x, y)) { C.pl.x = x; C.pl.y = y; const f = ST.step(C); if (f) await run(f); }
        }
        back();
      }
      if (JSON.stringify([S.world.flags, S.mon.bag]) === before) break;
      if (o.log) console.log('   ', z, 'round', round, Object.keys(S.world.flags).length);
    }
    if (z < 13) S.mon.badges[z] = 1;
  }
  return errs;
}

// 写在地图上的字：招牌、地上和墙上的字、名字牌、和人说话、训练师的话（world.js 的 signTalk / markTalk / npcTalk 也都过 fix、npc）
function written(P, fix) {
  const out = [], { WHOS, MAPS } = P;
  for (const id of MAPS.all().map(m => m.id || m)) {
    const m = MAPS.get(id), put = (at, who, q) => { q = (q || []).filter(x => Array.isArray(x) && typeof x[0] === 'string'); const g = q.map(([en, zh]) => ({ who, en, zh: zh || '' })); (fix ? WHOS.fix(g) : g).forEach(x => out.push({ at: id + ' ' + at, who: x.who, en: x.en, zh: x.zh })); };
    ((m.def && m.def.marks) || []).forEach(k => put('地上的字', '', Array.isArray(k[0]) ? k : [k]));
    (m.signs || []).forEach(g => put('招牌', '', (g.en ? [[g.en, g.zh]] : []).concat(g.more || [])));
    m.npcs.forEach(n => {
      const q = (o => (fix ? WHOS.npc(o, 'tr2') : o))({ name: n.name || '', look: n.look }); out.push({ at: id + ' 名字牌', who: q.name, en: '', zh: '' });
      ['say', 'lines', 'win', 'after', 'no', 'hi', 'more', 'busy', 'lose'].forEach(k => { const v = n[k]; if (Array.isArray(v)) put(k, q.name, Array.isArray(v[0]) ? v : [v]); }); if (n.give) ['say', 'after'].forEach(k => put('送东西', q.name, n.give[k]));
    });
  }
  return out;
}

// 成年人不该听到、看到的。说岛上别人家的（蒂姆找家人、海龟奶奶一家、小姑娘的妈妈）和八十岁的奶奶不算
const BAD = /\b(Mom|Mum|Dad|Daddy|Mommy)\b|\b[Yy]our (mom|mum|dad|mother|father|parents?|homework|teacher|class)\b|\b[Hh]ow old\b|\byears old\b|[Ss]ee you at school|\bhomework\b|\bkid\b|\b(young|little) trainer\b|\bnew student\b/;
const BADZH = /你(的)?(妈妈|爸爸|爸妈)|几岁|多大了|学校见|小鬼|小训练师|小交警|课本|(^|[，。！呀])孩子[，。！]/;
// 译文自己多出来的：英文里没有家里人、小孩，译文里有（日语课里水手杰克说过「お父さんは……」，西语里喊过「¡Joven!」）
const KIN = /\b(mom|mum|dad|mother|father|parents?|sons?|daughters?|boys?|girls?|child|children|kids?|young|brothers?|sisters?|baby|family|uncle|aunt|cousin)\b/i;
const KIDW = {
  es: /(?<!\p{L})(pap[áa]|mam[áa]|hij[oa]s?|niñ[oa]s?|joven|jovencit[oa]|muchach[oa]s?)(?!\p{L})/iu, pt: /(?<!\p{L})(papai|mamãe|pai|mãe|filh[oa]s?|menin[oa]s?|garot[oa]s?|crianças?|jovem)(?!\p{L})/iu,
  id: /(?<!\p{L})(ayah|ibu|papa|mama|nak|cilik)(?!\p{L})/iu, ja: /お?(父さん|母さん)|パパ|ママ|子ども|こども|ぼうや|ちびっこ/, zh: /爸爸|妈妈|孩子|小朋友|宝贝|小鬼|小交警|课本/, 'zh-Hant': /爸爸|媽媽|孩子|小朋友|寶貝|小鬼|小交警|課本/,
};
const FAMILY = new Set(["Tim's Mom", "Tim's Dad", 'Mom, Dad and Grandma!', 'Yes! Mom, Dad and Grandma! Thank you!', 'Mom! Dad! Grandma!', 'I am eighty years old this year!']);
const odd = l => uniq(l.filter(x => [x.who, x.en, x.target].concat(x.opts || []).some(t => t && !FAMILY.has(t) && BAD.test(String(t).replace(/<[^>]*>/g, ' '))) || BADZH.test(x.zh)).map(x => x.at + ' ' + x.who + '：' + x.en + ' ' + x.zh));

async function partA() {
  console.log('—— A 不开浏览器 ——');
  const W = require('../isles/w-who.js'), prob = W.check(); ok(!prob.length, 'w-who.js 的 check()：表里的原文都还在，没有新加的爸妈台词没管到', prob);
  const ZS = Array.from({ length: 13 }, (x, i) => i), R = {};
  for (const k of ['raw', 'kid', 'teen', 'adult']) {
    const P = player(k === 'raw' ? 'kid' : k); if (k === 'raw') P.WHOS.fix = q => q;   // raw：没有分人这一层的样子
    P.S.world.flags['s:starter'] = 1; const errs = await crawl(P, ZS); R[k] = P; P.text = P.said.concat(written(P, k !== 'raw'));
    ok(!errs.length, k + '：0–12 岛和冠军赛走到底，一段都没出错', uniq(errs).slice(0, 5));
  }
  const F = P => Object.keys(P.S.world.flags), want = ['mom', 'intro', 'f2call', 'ch2', 'c6call', 'ch6', 'c7intro', 'ch7', 'got_surf', 'ch8', 'a10mom', 'ch10', 'ch12', 'kai_final', 'lg5', 'champion'].map(k => 's:' + k);
  ok(want.every(k => F(R.kid).includes(k)) && R.kid.S.mon.bag.hm_surf === 1, '孩子版真的走到了结尾：第 0、2、6、7、8、10 岛和冠军都过了', want.filter(k => !F(R.kid).includes(k)));
  for (const k of ['teen', 'adult']) {
    const a = R.kid.log, b = R[k].log, i = a.findIndex((x, j) => x !== b[j]);
    ok(a.length === b.length && i < 0 && a.length > 300, k + ' 和孩子一步一步都一样：' + a.length + ' 步（记的标记、给的东西、打的架、谁来谁走）', [i, a.slice(i, i + 3), b.slice(i, i + 3)]);
    ok(JSON.stringify([R.kid.S.world.flags, R.kid.S.mon.bag]) === JSON.stringify([R[k].S.world.flags, R[k].S.mon.bag]), k + '：最后存档里的标记、背包和孩子一样（' + F(R[k]).length + ' 个标记）');
  }
  const words = P => JSON.stringify(P.text.map(x => [x.at, x.who, x.look, x.en, x.zh, x.kind, x.target, x.opts]));
  ok(words(R.kid) === words(R.raw) && words(R.teen) === words(R.raw), '孩子、13–17 听到的每一句、每块招牌、每个名字牌就是写着的那一句（' + R.raw.text.length + ' 处）');
  ok(R.kid.text.some(x => x.who === 'Mom') && R.teen.text.some(x => x.who === 'Dad') && R.kid.text.some(x => /How old are you now/.test(x.en)), '孩子、13–17：妈妈、爸爸都还在');
  const bad = odd(R.adult.text); ok(!bad.length, '成年人：' + R.adult.text.length + ' 处字里没有爸妈、几岁、作业、学校见', bad.slice(0, 12));
  const old = R.kid.text.filter(x => /\bkid\b|\b(young|little) trainer|new student|strong for your age|at school on Campus|your school\. It|in your school\?/.test(x.en) && x.en !== 'Is there a lab in your school?').concat(R.kid.text.filter(x => /小鬼|小训练师|(^|[，。！呀])孩子[，。！]/.test(x.zh))); ok(!old.length, '大家都改的那几句：孩子版里也没有旧的说法了', old.map(x => x.at + ' ' + x.en));
  const whoA = uniq(R.adult.text.map(x => x.who)), whoK = uniq(R.kid.text.map(x => x.who)); ok(whoA.includes('Sailor Jack') && whoA.includes('Landlady') && !whoA.includes('Mom') && !whoA.includes('Dad'), '名字牌：家里是房东，港口是水手杰克', whoA.filter(x => !whoK.includes(x)));
  ok(R.adult.said.filter(x => x.who === 'Landlady').every(x => x.look === 'aunt') && R.adult.said.some(x => x.who === 'Landlady'), '房东长得不是妈妈那样', uniq(R.adult.said.filter(x => x.who === 'Landlady').map(x => x.look)));
  // 成年人听到、孩子听不到的，只能是表里换上的那几句
  const kidEn = new Set(R.kid.text.map(x => x.en)), extra = uniq(R.adult.text.map(x => x.en)).filter(x => !kidEn.has(x)), given = new Set([W.LINES, W.HOME].flatMap(T => Object.values(T).filter(Array.isArray).map(v => v[0]))); ok(extra.length && extra.every(x => given.has(x)), '只有成年人听到的：' + extra.length + ' 句，都在表里', extra);
  // 一段话去掉以后，剩下的还接得上：不会只剩一个没有问题的回答；一整段空了照样往下走（上面走到底就是）
  // 改过的句子：课程台词（四门课）、界面语言的意思、要录音的名单都对得上
  const F1 = js('tools/who/for-everyone.json').lines.filter(x => x.pkg === 'E'), src = js('tools/course/lines-src.json').lines, by = new Map(src.map(x => [x.en, x])), id = e => (by.get(e) || {}).id;
  const lines = uniq(F1.map(x => x.to || x.en).concat([...given])), miss = lines.filter(e => !by.has(e)); ok(lines.length >= 20 && !miss.length, '换过的 ' + lines.length + ' 句都在课程台词的原文表里（lines-src.json）', miss);
  const gone = F1.map(x => x.now).filter(e => by.has(e)); ok(!gone.length, '旧的那几句原文表里没有了', gone);
  for (const l of ['es', 'ja', 'zh']) {
    const T = js('tools/course/' + l + '/lines.json'), C = require('../tools/teach/course-bundle.js').read(rd('assets/course/' + l + '.js'))[l], L = C.LINES, no = lines.filter(e => !T.lines[id(e)] || !L[e] && !L[id(e)]);
    ok(!no.length && T.terms.person.landlady && T.terms.person['sailor-jack'], l + ' 课：每一句都翻了、装进了安装包，房东和水手杰克也有名字', no);
    if (l !== 'es') { const b = lines.map(e => T.lines[id(e)]).filter(x => x && (x.seg.join('') !== x.t || x.seg.length !== x.r.length || x.r.some(r => !r || /[\u4e00-\u9fff]/.test(r)))); ok(!b.length, l + ' 课：换过的句子读音一块对一块', b); }
  }
  { const F2 = js('tools/who/for-everyone.json'), I = {}; const st = l => I[l] || (I[l] = js('tools/i18n/' + l + '/story-rest-2.json'));   // 大家一起改的意思、补上的老台词
    ok(F2.meanings.length === 2 && F2.meanings.every(x => st(x.lang)[x.en] === x.to && !rd('i18n/story-' + x.lang + '.js').includes(x.now)), '单子上大家一起改的意思都换好了', F2.meanings);
    const no = F2.added.filter(e => !id(e) || ['es', 'ja', 'zh'].some(l => !js('tools/course/' + l + '/lines.json').lines[id(e)]) || ['es', 'pt', 'ja', 'id'].some(l => !rd('i18n/story-' + l + '.js').includes(JSON.stringify(e).slice(1, -1)))); ok(!no.length, '补上的 ' + F2.added.length + ' 句老台词：三门课、四种界面语言都有', no); }
  { const T = js('tools/course/zh/lines.json').lines, Z = src.filter(x => /\bdear\b/i.test(x.en)).map(x => (T[x.id] || {}).t || '').filter(t => /孩子/.test(t)); ok(!Z.length, 'zh 课：dear 不再说成「孩子」', Z); }
  for (const l of ['es', 'pt', 'ja', 'id', 'zh-Hant']) {
    const ctx = {}; ctx.window = ctx; vm.createContext(ctx); vm.runInContext(rd('i18n.js'), ctx); vm.runInContext(rd('i18n/' + l + '.js'), ctx); vm.runInContext(rd('i18n/story-' + l + '.js'), ctx); const I = ctx.EchoI18n; I.set(l);
    const zh = e => (by.get(e) || {}).zh || '', no = lines.filter(e => { const g = I.gloss({ en: e, zh: zh(e) }); return !g || g === e; }); ok(!no.length, '界面语言 ' + l + '：每一句都有意思（没有的话这一段在公开版里不放）', no);
    const kid = lines.map(e => I.gloss({ en: e, zh: zh(e) })).filter(g => /孩子|小鬼|小訓練師|\bNak\b|pelatih kecil|pequeno treinador|garoto|criança|こども|\bniñ/i.test(String(g))); ok(!kid.length, '界面语言 ' + l + '：意思里也没有把人当小孩', kid);
  }
  // 成年人听到的每一句，在四门课里、在别的界面语言里也不把他当小孩
  {
    const PK = require('../packs.js'), pure = (PK && PK._) || globalThis.EchoPacks._, one = uniq(R.adult.text.flatMap(x => [x.en, x.target].concat(x.opts || [])).filter(e => e && !KIN.test(e) && !/little friends/.test(e)))   /* 小朋友们：说的是笼子里的怪兽 */, zhOf = new Map(R.adult.text.map(x => [x.en, x.zh]));
    const see = (l, W, tr) => { const q = one.map(e => [e, tr(e)]).filter(([, t]) => t && W.test(t)); ok(!q.length, l + '：成年人听到的 ' + one.length + ' 句，译文没有多出爸妈、小孩', q.slice(0, 6)); };
    see('中文意思', KIDW.zh, e => zhOf.get(e));
    for (const l of ['es', 'ja', 'zh']) { const tab = pure.lineTable(require('../tools/teach/course-bundle.js').read(rd('assets/course/' + l + '.js'))[l]); see(l + ' 课', KIDW[l], e => (pure.lineFind(tab, e, {}) || {}).t); }
    for (const l of ['es', 'pt', 'ja', 'id', 'zh-Hant']) { const c = {}; c.window = c; vm.createContext(c); for (const f of ['i18n.js', 'i18n/' + l + '.js', 'i18n/story-' + l + '.js']) vm.runInContext(rd(f), c); c.EchoI18n.set(l); see('界面语言 ' + l, KIDW[l], e => c.EchoI18n.gloss({ en: e, zh: zhOf.get(e) })); }
  }
  // 别的课里，要点的选项也得是在学的那种话（以前学西语的人听到的是「español」，书上写着「English」；踩颜色的四个选项、天气机的五个按钮也是英语）
  {
    const PK = require('../packs.js'), pure = (PK && PK._) || globalThis.EchoPacks._, enOpt = new Set(R.adult.said.flatMap(x => x.opts.concat(x.en, x.target)));
    for (const l of ['es', 'ja', 'zh']) {
      const T = require('../tools/teach/course-bundle.js').read(rd('assets/course/' + l + '.js'))[l], tab = pure.lineTable(T), term = (c, e) => { const M = (T.TERMS || {})[c] || {}, v = M[e] || M[Object.keys(M).find(k => k.toLowerCase() === String(e).toLowerCase())]; return v ? v.t || v : e; };
      const P = player('adult'); P.S.world.flags['s:starter'] = 1; P.C.E.course = l; P.W.EchoGame = { termOf: term, termHTML: term, rubyLine: t => t, personOf: e => e }; P.W.EchoI18n.variant('.c', () => ({ lang: l }));
      // i1A 是看图选词：词从课里来，这里没有词表；「No.」西语里也是「No.」；西语课的怪兽用英文名，这张表里没有怪兽，那两句套不上
      const errs = await crawl(P, ZS), same = o => l === 'es' && (o === 'No.' || /^The legendary \w+ is looking|^\w+ went back to sleep/.test(o)), left = uniq(P.said.filter(x => x.at !== 'i1A').flatMap(x => (/answer|choice/.test(x.kind) ? x.opts : []).concat(x.en, x.target).filter(o => enOpt.has(o) && !same(o) && /[A-Za-z]{2}/.test(o.replace(/<[^>]*>/g, '')) && !pure.lineFind(tab, o, {})).map(o => x.at + ' ' + (x.en || x.ui) + ' → ' + o)));
      ok(!errs.length && P.flag('champion') && !left.length, l + ' 课走到底：说的话和选项里没有剩下的英语', [uniq(errs).slice(0, 3), left.slice(0, 12)]);
    }
  }
  // 同一张脸
  { const w = R.adult.WHOS; ok(w.twin('tr2', 'tr2', true) === 'uncle' && w.twin('tr2', 'tr3', true) === 'tr2' && w.twin('tr3', 'tr3') === 'farmerF' && R.kid.WHOS.twin('tr2', 'tr2', true) === 'tr2', '和玩家同一张脸的换一个人，别人不动'); }
  // 泡泡狮的试炼：18 岁以上不问「你几岁」（teach/trial-ui.js 开场那一行 last，照原样拿来用），青少年照旧会问到
  {
    const T = require('../teach/trial.js'), U = (rd('teach/trial-ui.js').match(/const last = (who === 'adult' .+?);\r?\n/) || [])[1], n = {};
    const lastOf = U && new Function('who', 'R', 'return ' + U), rnd = s => () => (s = (s * 16807) % 2147483647) / 2147483647;
    if (ok(!!lastOf, '试炼开场那一行还在（teach/trial-ui.js）')) {
      for (const l of ['en', 'es', 'ja', 'zh']) {
        require('../teach/trial/' + l + '.js');
        for (const who of ['teen', 'adult']) {
          const S = {}; n[who] = n[who] || 0;
          for (let k = 0; k < 80; k++) {
            const rng = rnd(k * 977 + 11), R = T.rec(S, 'springlion'), t = T.start({ bank: global.ECHO_TRIAL[l], who, rng, last: lastOf(who, R) }); let x, i = 0;
            while ((x = t.now()).kind !== 'end' && i++ < 90) {
              if (x.kind === 'rest' || x.kind === 'card') { t.next(); continue; }
              if (x.q && x.q.id === 'q.age') n[who]++;
              await t.hear([rng() < .7 && x.q && x.q.read ? x.q.read[0] : 'hmm hmm hmm']);
            }
            T.commit(S, 'springlion', '2026-12-' + (1 + k % 28), t.end(), 1);
          }
        }
      }
      ok(n.adult === 0 && n.teen > 0, '泡泡狮的试炼：四门语言各 80 场，没问成年人几岁（青少年问到 ' + n.teen + ' 次）', n);
    }
  }
}

// ---------- B 浏览器（公开版） ----------
async function partB() {
  console.log('\n—— B 浏览器 ——');
  const L = require('../tools/look/lib'), { s: srv, base } = await L.serve(), br = await L.launch({}), OUT = path.join(__dirname, 'screenshots', 'who-story'); fs.mkdirSync(OUT, { recursive: true });
  const TEN = () => { const D = Date, off = (10 - new D().getHours()) * 36e5; window.Date = class extends D { constructor(...a) { if (a.length) super(...a); else super(D.now() + off); } static now() { return D.now() + off; } }; };   // 上午十点：晚上九点半以后孩子进不了大地图
  async function open(who, fig) {
    const ctx = await br.newContext({ viewport: { width: 390, height: 844 }, locale: 'zh-CN' }), p = await ctx.newPage(), errs = []; p.setDefaultTimeout(120000);
    p.on('pageerror', e => { errs.push(e.message); console.log('  [err]', e.message.slice(0, 240)); }); await p.addInitScript(TEN);
    const sv = L.SAVE('2d', { badges: { 0: 1, 1: 1, 2: 1, 3: 1, 4: 1 } }); sv.settings.ui = 'zh'; sv.settings.mode = 'self'; sv.teach = { v: 1, know: 'some', step: 'done', own: { name: 'Leo' }, done: {} }; WHO.save(sv, who); if (fig) { sv.player.fig = fig; sv.player.gender = fig === 'tr3' ? 'girl' : 'boy'; }
    await p.goto(base + '/tools/perf/blank.html'); await p.evaluate(([s, w]) => { localStorage.clear(); localStorage.setItem('echo-who', w); localStorage.setItem('echo-teach', 'on'); localStorage.setItem('echo-island-v1', JSON.stringify(s)); }, [sv, WHO.box(who)]);
    await p.goto(base + '/index.html?teach=1&live=1');
    await p.waitForFunction(() => window.EchoTeach && EchoTeach.on && EchoTeach.course && EchoTeach.E && EchoTeach.E.teach && EchoTeach.E.teach.gymNeed, null, { timeout: 120000 });
    const E = (f, a) => p.evaluate(f, a), W = ms => p.waitForTimeout(ms), until = (f, a, ms) => p.waitForFunction(f, a, { timeout: ms || 60000, polling: 120 }).then(() => true, () => false);
    if (who === 'kid') await WHO.agree(p);
    await E(() => { window.__echoLive = true; EchoTeach.E.play(); });
    await until(() => { try { const d = EchoWorld._debug(); return d.R && d.M && EchoTeach.E.RT.scr === 'world'; } catch (e) { return false; } }, null, 120000); await W(500);
    const t = { p, E, W, until, errs,
      // 现在这一页：谁、长什么样、说什么、下面有几个能选的
      page: () => E(() => { const d = EchoWorld._debug().dlg; if (!d) return null; const g = d.pages[d.i], el = document.getElementById('w-dlg'); return { who: g.who, look: g.look && g.look.id, en: g.en || '', ui: g.ui || '', kind: g.kind || '', imgs: [...el.querySelectorAll('[data-act=wPick] img')].map(i => i.src.replace(/^.*\//, '').slice(0, 40)), text: el.innerText.replace(/\s+/g, ' ') }; }),
      A: async () => { await until(() => { const d = EchoWorld._debug().dlg; return !d || !d.typing; }, null, 8000); await E(() => { const b = document.querySelector('#world [data-act=wA].ba'); if (b) b.click(); }); await W(260); },
      // 一页一页看完：该说的点过去，要选的选第一个
      async read(n, stop) { const out = []; for (let i = 0; i < (n || 60); i++) { let g = await t.page(); if (!g) { await W(200); g = await t.page(); if (!g) { if (!(await E(() => EchoWorld._debug().busy))) break; continue; } } out.push(g); if (stop && stop(g)) return out; if (g.kind === 'choice') { await E(() => document.querySelector('#w-dlg [data-act=wPick]').click()); await W(300); } else if (g.kind) { await E(() => { const d = document.querySelector('#w-dlg'), b = d.querySelector('[data-act=wSelfDone], [data-act=wSkip], .opt'); if (b) b.click(); }); await W(500); } else await t.A(); } return out; },
      go: async (id, how) => { await E(([id, how]) => { EchoWorld._debug().goMap(id, how); }, [id, how || 'start']); await until(id => EchoWorld._debug().M.id === id, id, 30000); await W(700); },
      flags: o => E(o => { const f = EchoGame.S.world.flags; Object.keys(o).forEach(k => { if (o[k]) f['s:' + k] = 1; else delete f['s:' + k]; }); }, o),
      near: async name => { const ok1 = await E(name => { const d = EchoWorld._debug(), n = d.M.npcs.find(q => q.id === name || q.name === name || q.role === name); if (!n) return false; for (const [dx, dy, dir] of [[0, 1, 'up'], [1, 0, 'left'], [-1, 0, 'right'], [0, -1, 'down'], [0, 2, 'up']]) if (d.walkable(n.x + dx, n.y + dy)) { d.PL.x = d.PL.fx = n.x + dx; d.PL.y = d.PL.fy = n.y + dy; d.PL.dir = dir; d.PL.moving = false; return true; } return false; }, name); await W(500); return ok1; },
      shot: n => p.screenshot({ path: path.join(OUT, n + '.png') }), end: async m => { ok(!errs.length, m + '：没有报错', errs.slice(0, 3)); await ctx.close(); } };
    return t;
  }
  const uniqWho = l => uniq(l.map(x => x.who));
  try {
    if (!only('kids')) { // 成年人
      const t = await open('adult', 'tr2');
      await t.flags({ intro: 0, mom: 0 }); await t.E(() => { delete EchoGame.S.player.fig; });   // 假装还没选过样子，也还没醒来
      await t.go('i0H'); await t.until(() => EchoWorld._debug().dlg); let g = await t.page();
      ok(g && g.kind === 'choice' && g.imgs.length === 2 && g.imgs.every(x => /^tr[23]/.test(x)) && /选你的角色|哪一个是你/.test(g.text) && !/男孩|女孩|Boy|Girl/.test(g.text), '成年人醒来：先问「选你的角色」，两张都是大人，没有男孩女孩', g); await t.shot('wake-look');
      const l = await t.read(20); ok(l.slice(1).every(x => x.who !== 'Mom') && l.slice(1).some(x => x.who === 'Landlady' && x.look === 'aunt') && !l.some(x => /new home|ferry|Island Pass/.test(x.en)), '接着醒来，来说话的是房东，没有渡轮、没有「我们的新家」', l.map(x => x.who + '：' + x.en));
      ok(await t.E(() => { const S = EchoGame.S; return !!S.world.flags['s:mom'] && !!S.world.flags['s:intro'] && !!S.player.fig; }), '标记照样记下，选的样子也记下');
      ok(await t.near('house') || await t.near('1'), '站到房东面前'); await t.A(); await t.W(400); const h = await t.read(20); ok(h.length && h.every(x => x.who !== 'Mom' && !BAD.test(x.en)) && h.some(x => x.who === 'Landlady'), '再和她说话：还是房东', h.map(x => x.who + '：' + x.en)); await t.shot('landlady');
      // 港口：地上的字、水手杰克
      await t.flags({ c7intro: 1, ch7: 1, rival3: 1, got_surf: 1 }); await t.go('t7'); await t.read(20);
      const d7 = await t.E(() => { const d = EchoWorld._debug(), n = d.M.npcs.find(q => q.name === 'Dad'); return n && n.id; });
      if (ok(!!d7, '港口的船长在')) { await t.near(d7); await t.A(); await t.W(400); const s = await t.read(20); ok(s.length && s.every(x => x.who !== 'Dad' && !BAD.test(x.en)) && s.some(x => x.who === 'Sailor Jack'), '名字牌是水手杰克', s.map(x => x.who + '：' + x.en)); await t.shot('jack'); }
      const boat = await t.E(() => new Promise(r => { const d = EchoWorld._debug(); d.talk([{ who: '', emo: '🗿', en: "Dad's ship, the Sea Star.", zh: '' }], r); setTimeout(() => { const q = EchoWorld._debug().dlg; r(q && q.pages[0].en); }, 200); })); ok(boat === 'A big ship, the Sea Star.', '地上的字：一艘大船', boat); await t.read(5);
      // 聊天按钮
      const chat = await t.E(async () => {
        EchoTalk.relayUrl = () => 'http://127.0.0.1:9'; const W = ms => new Promise(r => setTimeout(r, ms)), d = () => EchoWorld._debug(), out = {}, L = EchoPeople.LOOKS, S = d();
        const put = async (k, spec) => { const w = d(), x = w.PL.x, y = w.PL.y; w.PL.dir = 'up'; const n = Object.assign({ id: 'zz' + k, x, y: y - 1, face: 'down', home: 'down', seed: 0, sight: 0, role: 'talk', temp: true }, spec); w.M.npcs = w.M.npcs.filter(q => !(q.x === x && q.y === y - 1)); w.M.npcs.push(n); await W(900); const b = document.getElementById('w-chat'); out[k] = !!b && !b.hidden; w.M.npcs = d().M.npcs.filter(q => q !== n); await W(500); };
        await put('kid', { name: 'Tim', look: 'kid' }); await put('woman', { name: 'Mrs Brown', look: 'aunt' }); await put('boy', { name: 'Sam', look: 'boy' }); return out;
      });
      ok(chat.kid === false && chat.boy === false && chat.woman === true, '面前是小孩：没有聊天按钮（照样能听他说话）；是大人：有', chat);
      // 第 5 岛的岛主（放最后：说完就开打了）
      await t.go('i5G'); await t.read(20); ok(await t.near('leader'), '第 5 岛的岛主在'); await t.A(); await t.W(500); g = await t.page(); ok(g && g.look !== 'tr2' && g.look !== undefined, '第 5 岛的岛主和玩家（tr2）不是同一张脸', g); await t.shot('leader5');
      await t.end('成年人');
    }
    for (const who of only('grown') ? [] : ['kid', 'teen']) {
      const t = await open(who), n = who === 'kid' ? '孩子' : '13–17';
      await t.flags({ intro: 0, mom: 0 }); await t.go('i0H'); await t.until(() => EchoWorld._debug().dlg); const l = await t.read(12, x => x.kind === 'choice'), g = l[l.length - 1];
      ok(l.some(x => x.who === 'Mom' && /our new home/.test(x.en)) && g.kind === 'choice' && /男孩/.test(g.text) && /女孩/.test(g.text) && g.imgs.length === 2, n + '：还是渡轮、妈妈、男孩女孩的照片', l.map(x => x.who + '：' + x.en)); await t.shot('wake-' + who);
      const two = await t.E(() => { const L = EchoPeople.LOOKS; return EchoStoryWho.npc({ name: 'Dad', look: L.dad }, 'boy').name + ' ' + EchoStoryWho.fix([{ who: 'Mom', en: 'Good!' }]).length; }); ok(two === 'Dad 1', n + '：爸爸还是爸爸，妈妈的话一句不少', two);
      await t.end(n);
    }
  } finally { await br.close(); srv.close(); }
}

if (require.main === module) (async () => {
  setTimeout(() => { console.log('FAIL 超时（15 分钟）'); process.exit(1); }, 15 * 60 * 1000).unref();
  if (!only('ui')) await partA();
  if (!only('node')) await partB();
  console.log(fails ? '\nFAIL ' + fails : '\nPASS'); process.exit(fails ? 1 : 0);
})().catch(e => { console.log('FAIL', e); process.exit(1); });
module.exports = { player, crawl };
