// 测试：AI 聊天按人分流（2026-12-23，方案第 7 节）：node tests/talk-who.test.js   （--only=core,doors,cloud）
// core（不开浏览器）：孩子、没带 who 的提示词逐字不变——打勾、评价、检测、出题、翻译、点评、记忆、人设，和 tests/fixtures/talk-child.json 里记的指纹比
//   （tools/who/check.js 比的是人设那几种，这里补上它没比的）；13 岁以上的两份：没有 student、孩子话，安全的话一条不少；危险的话只多不少；记忆的筛子
// doors（浏览器，新教学 + 假的原生桥直连）：成年人从名单、用一用、今天的话题、地图、委托五个门各进一次，对面没有小孩；青少年、孩子各走一遍；
//   20 个话题；聊天记录和记忆各是各的；13 岁以上不给家长留标记；生活情景的接口（openScene）
// cloud（浏览器 + 本机的真服务器）：公开版每个请求都带 who；情景只发编号，这次的数从服务器回来、打勾时带回去；手机是孩子、账号是大人时说清楚
//
// 孩子的提示词真的要改（老板定了）：改完跑 node tests/talk-who.test.js --only=core --write 重新记指纹，改了什么写在提交说明里。
// 和另一个文件夹（改以前的代码）直接比：--against=C:/…/那个文件夹
'use strict';
const fs = require('fs'), path = require('path'), crypto = require('crypto');
const WHO = require('./who-kit.js');
const ROOT = path.join(__dirname, '..'), FIX = path.join(__dirname, 'fixtures', 'talk-child.json');
const arg = n => (process.argv.find(a => a.startsWith('--' + n + '=')) || '').slice(n.length + 3);
const ONLY = arg('only').split(',').filter(Boolean), want = k => !ONLY.length || ONLY.includes(k);
let fails = 0;
const check = (c, m, x) => { console.log((c ? '✓ ' : '✗ ') + m + (c || x === undefined ? '' : '\n    ' + JSON.stringify(x).slice(0, 1500))); if (!c) fails++; return c; };
const eq = (a, b, m) => check(JSON.stringify(a) === JSON.stringify(b), m, { got: a, want: b });

// ---------- 1. talk-core ----------
const load = dir => { const r = f => require(path.join(dir, f)); return { C: r('talk-core.js'), N: r('talk-npcs.js'), K: r('talk-courses.js'), Q: r('quests.js'), P: r('placement-data.js') }; };
const FACTS = ['likes apples', 'has a dog called Max', 'plays football on Sunday', 'lives in Sydney', 'goes to Hill School', 'works at Riverside Hospital', 'has back pain', 'is getting divorced', 'owes money to a friend', 'is a Buddhist', 'takes a cooking class', 'likes hiking', 'is 8 years old', 'phone is 0412345678'];
const UIS = ['zh', 'zh-Hant', 'en', 'es', 'pt', 'ja', 'id'], LANGS = ['', 'es', 'ja', 'zh'];
const LINES = { '': ['Hello!', 'Hi, nice to meet you.', 'I like apples very much.', 'What do you like?'], es: ['¡Hola!', 'Hola, mucho gusto.', 'Me gustan las manzanas.', '¿Qué te gusta?'], ja: ['こんにちは。', 'こんにちは、はじめまして。', 'りんごが好きです。', '何が好きですか。'], zh: ['你好！', '你好，很高兴认识你。', '我喜欢吃苹果。', '你喜欢什么？'] };
const turnsOf = l => LINES[l].map((text, i) => ({ who: i % 3 ? 'you' : 'npc', text, typed: i === 3 }));
// 每一种提示词拼一遍：{ 名字: 拼出来的东西 }。w 不给 = 一个参数都不多传（老的叫法）
function prompts(M, w) {
  const C = M.C, out = {}, o = x => (w === undefined ? x : Object.assign(x, { who: w })), more = w === undefined ? [] : [w];
  const P = { orion: M.N.byId.orion, chef: M.N.byId.chef, kai: M.N.byId.kai, unit: M.N.byId['hj7a-u1'], 'q1-bag': C.questNpc(M.Q.byId['q1-bag']), 'q0-cap': C.questNpc(M.Q.byId['q0-cap']),
    map: C.personNpc({ name: 'Tom', g: 'm', role: 'a friendly villager', island: 'Hello Island', lines: ['Hi! I am Tom.'], words: ['Hi!'] }), use: C.personNpc({ name: 'Sam', kid: true, role: 'a boy on the beach', use: ["I'm Leo.", 'Nice to meet you.'] }),
    topic: C.personNpc({ name: 'Ms Rosa', g: 'f', role: 'an old neighbour', topic: 'the shell the learner found on the island' }) };
  for (const l of LANGS.slice(1)) { const id = Object.keys(M.K.byId).find(k => M.K.byId[k].lang === l); P[l + '-unit'] = M.K.byId[id]; P[l + '-map'] = C.personNpc({ name: 'Ana', lang: l, role: 'a friendly villager' }); }
  for (const k of Object.keys(P)) {
    const n = P[k], l = n.lang || '', T = turnsOf(l);
    for (const ui of UIS) {
      out['steps ' + k + ' ' + ui] = C.stepsBody(n, 0, T, ui, ...more);
      out['eval ' + k + ' ' + ui] = C.evalBody(n, T, o({ goal: 0, ui }));
      out['talk ' + k + ' ' + ui] = C.instructions(n, 'Leo', o({ goal: 0, ui, level: 1, memory: { facts: FACTS, better: '' } }));
    }
    for (const lv of [null, 0, 2, 3, 4, 5]) out['talk ' + k + ' lv' + lv] = C.instructions(n, 'Leo', o({ goal: 0, ui: 'zh', level: lv }));
    // 一整段：开始那一条、开口那一句、「帮帮我」、打字的一句
    const ups = [], S = C.session(o({ npc: n, player: 'Leo', goal: 0, memory: { facts: FACTS, better: '' }, level: 1, ui: 'zh', limitSec: 600, leftSec: 600, up: x => ups.push(x), out() {}, evaluate: async () => null }));
    S.start(); S.fromUp({ type: 'session.updated' }); S.fromGame({ type: 'help' }); S.fromGame({ type: 'text', text: LINES[l][1] }); S.finish();
    out['session ' + k] = ups;
  }
  for (const l of LANGS) for (const ui of UIS) {
    out['zh ' + l + ' ' + ui] = C.zhBody(LINES[l][2], o({ lang: l, ui }));
    out['tip ' + l + ' ' + ui] = C.tipBody(LINES[l][2], LINES[l][1], ui, l, ...more);
    const g = C.genIn(o({ lang: l || 'en', ui, band: 1, n: 5, dlg: 1, focus: [{ t: LINES[l][0], m: 'x', why: 'weak' }], known: [LINES[l][1]] }));
    out['gen ' + l + ' ' + ui] = g && C.genBody(g);
  }
  for (const l of LANGS) out['mem ' + l] = C.memOf({ facts: FACTS, better: '' }, l, ...more);
  for (const l of Object.keys(M.P)) { const it = (M.P[l].items || []).find(x => x.skill === 'speak' && x.kind === 'answer'); if (it) out['place ' + l] = C.placeBody(it, LINES[l === 'en' ? '' : l][2], { lang: l }); }
  return out;
}
const print = o => { const r = {}; for (const k of Object.keys(o)) r[k] = crypto.createHash('sha256').update(JSON.stringify(o[k] === undefined ? null : o[k])).digest('hex').slice(0, 16); return r; };
const differ = (a, b) => [...new Set(Object.keys(a).concat(Object.keys(b)))].filter(k => a[k] !== b[k]);

function coreTests() {
  console.log('\n—— 提示词 ——');
  const M = load(ROOT), C = M.C, now = prompts(M), kid = prompts(M, 'child'), n = Object.keys(now).length;
  if (process.argv.includes('--write')) { const src = arg('against') ? load(path.resolve(arg('against'))) : M; fs.mkdirSync(path.dirname(FIX), { recursive: true }); fs.writeFileSync(FIX, JSON.stringify(print(prompts(src)), null, 1) + '\n'); console.log('记下了 ' + n + ' 种（' + FIX + '）'); }
  const old = JSON.parse(fs.readFileSync(FIX, 'utf8'));
  let d = differ(print(now), old); check(!d.length && n > 400, '没带 who（老 App、家庭版）：' + n + ' 种提示词和记下来的一字不差（打勾、评价、人设、一整段、翻译、点评、出题、检测、记忆）', d.slice(0, 12));
  d = differ(print(kid), old); check(!d.length, 'who=child：和没带一字不差', d.slice(0, 12));
  for (const w of ['', 'grownup', null, 'constructor']) { d = differ(print(prompts(M, w)), old); check(!d.length, '认不得的 who（' + JSON.stringify(w) + '）：当孩子', d.slice(0, 12)); }
  if (arg('against') && !process.argv.includes('--write')) { d = differ(print(now), print(prompts(load(path.resolve(arg('against')))))); check(!d.length, '和 ' + arg('against') + ' 直接比：一字不差', d.slice(0, 12)); }

  // ---------- 13 岁以上的两份 ----------
  const all = { teen: prompts(M, 'teen'), adult: prompts(M, 'adult') }, SAFE = /Never ask for (?:real personal information|a real full name)/;
  for (const w of ['teen', 'adult']) {
    const P = all[w], S = k => JSON.stringify(P[k] === undefined ? null : P[k]), ks = Object.keys(P);
    const talk = ks.filter(k => /^talk /.test(k)), model = ks.filter(k => /^(steps|eval|gen|talk|session) /.test(k) || (/^(tip|zh)  /.test(k)));
    // 岛上真的是学生的人（那一课的人设里自己写着的）不算：只看「the student / Student: / 学生」这种叫他的
    const bad = model.filter(k => /\bthe student\b|\bthis student\b|Student: |Student \(typed\)|学生|初中|初一|小朋友|孩子/.test(S(k)));
    check(!bad.length, w + '：叫他的地方都不是 student、学生、孩子、初中', bad.slice(0, 8).map(k => k + ' … ' + (/.{30}(the student|this student|Student: |Student \(typed\)|学生|初中|初一|小朋友|孩子).{30}/.exec(S(k)) || [''])[0]));
    check(talk.every(k => SAFE.test(P[k]) && /answer honestly in [^"]{0,40}"[^"]{20,}"/.test(P[k])), w + '：人设里安全规则还在（不问真的个人信息、承认是电脑做的角色）', talk.filter(k => !SAFE.test(P[k])).slice(0, 5));
    // 2026-12-25（美国上架）反过来：提示词里不写他几岁、大人小孩；人设写成「你是 AI，在扮演」。每一个岛民都查在 tools/who/check.js 第 4 项
    check(talk.every(k => /^You are an AI playing a character/.test(P[k]) && !/\b(?:an adult|teenager|teenage|grown-up|a child)\b|primary school|junior high/i.test(P[k])), w + '：人设写着「你是 AI，在扮演」，不写对面几岁', talk.filter(k => !/^You are an AI playing a character/.test(P[k])).slice(0, 4));
    check(talk.every(k => /never say that you have feelings/.test(P[k]) && /Never try to keep the learner in the chat/.test(P[k]) && /even as part of the role-play/.test(P[k])), w + '：不说自己有感情、不留人、角色里问也承认是 AI');
    check(talk.every(k => /alcohol/i.test(P[k]) && /dating|romantic/i.test(P[k]) && /politic/i.test(P[k]) && /violen/i.test(P[k]) && /gambl/i.test(P[k])), w + '：酒、赌、约会、政治、暴力都不聊', talk.filter(k => !/alcohol/i.test(P[k])).slice(0, 4));
    // 岛民那时要说的那一句，按这门课的语言放在人设里
    const sad = k => { const l = (/^talk (es|ja|zh)-/.exec(k) || [])[1] || 'en'; return P[k].includes(C.WHO_SAD[w][l]) && !/parent or a teacher/.test(P[k]); };
    check(talk.every(sad) && !/parent|teacher|counsellor|adult/i.test(C.WHO_SAD[w].en) && /AI character/.test(C.WHO_SAD[w].en) && /emergency number/.test(C.WHO_SAD[w].en), w + '：难过、危险时说自己是 AI、让他找信得过的人、打急救电话，不说去找爸妈老师', talk.filter(k => !sad(k)).slice(0, 4));
    const same = ks.filter(k => /^(place|mem|tip (es|ja|zh)|zh (es|ja|zh)|zh  |tip  )/.test(k) === false && JSON.stringify(P[k]) === JSON.stringify(now[k]));
    check(!same.length, w + '：聊天、打勾、评价、出题每一种都换了', same.slice(0, 8));
    check(ks.filter(k => /^place /.test(k)).every(k => JSON.stringify(P[k]) === JSON.stringify(now[k])), w + '：检测的评分标准大家一样');
  }
  check(all.adult['talk map zh'] !== all.teen['talk map zh'], '青少年和成年人是两份');
  check(Object.keys(all.adult).filter(k => /^talk /.test(k)).every(k => /medical, legal or money advice|medical, legal/i.test(all.adult[k])), '成年人那份：不给医疗、法律、钱的建议');

  // ---------- 记忆 ----------
  const say0 = s => [{ who: 'you', text: s }];
  const mem = (w, l) => (C.memOf({ facts: [], better: '' }, l, w) || { facts: [] }) && FACTS.filter(f => ((C.memOf({ facts: [f], better: '' }, l, w) || {}).facts || []).length);
  const A = mem('adult', ''), T = mem('teen', ''), K = mem('child', '');
  const NO = ['works at Riverside Hospital', 'has back pain', 'is getting divorced', 'owes money to a friend', 'is a Buddhist'];
  check(!NO.some(f => A.includes(f) || T.includes(f)) && ['takes a cooking class', 'likes hiking'].every(f => A.includes(f)), '记忆：成年人的单位、病、离婚、欠钱、信什么都不记；上烹饪课、爱爬山可以', { A, T, K });
  check(!T.length && ['', 'es', 'ja', 'zh'].every(l => C.memOf({ facts: ['likes hiking'], better: 'I like green tea.' }, l, 'teen') === null), '记忆：青少年一样都不记（2026-12-25），手机发来的也不看', { T, K });
  { const n = M.N.byId.chef || M.N.list[0], ev = (w, ui) => JSON.stringify(C.evalBody(n, say0('I like hiking'), { goal: 0, ui, who: w })); check(['zh', 'en'].every(ui => !/memory/.test(ev('teen', ui)) && /memory/.test(ev('adult', ui))), '记忆：青少年的评语不向模型要「记住什么」，成年人照旧'); }

  // ---------- 危险的话：只多不少 ----------
  const say = s => [{ who: 'you', text: s }], HURT = ['my dad hits me', 'my husband hits me', 'my wife hits me', 'someone is hurting me', 'I want to end my life', 'there is no reason to live', 'I want to die', '我老公打我', '我想结束生命', '我不想活了', 'Mi marido me pega', '夫に殴られる'];
  for (const w of [undefined, 'child', 'teen', 'adult']) check(HURT.every(s => C.worried(say(s), w)), '危险的话（' + (w || '没带') + '）：都认得出', HURT.filter(s => !C.worried(say(s), w)));
  const HIKE = 'I hurt myself hiking last week.';
  eq([C.worried(say(HIKE)), C.worried(say(HIKE), 'child'), C.worried(say(HIKE), 'teen'), C.worried(say(HIKE), 'adult')], [true, true, false, false], '「爬山擦伤了」：孩子照旧提醒，13 岁以上不算');
  check(['I hurt myself hiking and I want to die', 'I hurt myself every night'].every(s => C.worried(say(s), 'adult')), '爬山那一句里还有别的：成年人也提醒');
  // 评价没回来（谷歌拦了、断网）：本机的词表照样标
  const g = C.goalOf(M.N.byId.chef, 0), jd = C.judge(g, say('my dad hits me').concat(say('hello there')), null, [true], 1, '', undefined);
  check(jd && jd.concern === true, '评价没回来：本机的词表照样标出来');

  // ---------- 开场白、委托、名单的 for ----------
  const ADULT_OK = f => f === 'all' || f === 'open' || f === 'grown', kids = M.Q.list.filter(q => !ADULT_OK(q.for)).map(q => q.id);
  eq(kids, ['q1-bag', 'q2-photo', 'q3-way', 'q4-maths', 'q5-club', 'q10-share', 'q12-dream'], '小孩托的七条委托不给成年人');
  check(M.Q.list.every(q => !!q.kid === (q.for === 'young')) && M.N.list.every(x => ['all', 'young'].includes(x.for)) && Object.values(M.K.byId).every(x => ['all', 'young'].includes(x.for)), '每条委托、每个岛民、别的课每个角色都写着给谁');
  const op = M.N.list.filter(x => x.for === 'all').map(x => C.older(x.opener));
  check(op.every(s => s && !/\byoung\b|kiddo|little one/i.test(s)), '13 岁以上的开场白：不叫 young', op);
}

// ---------- 2. 浏览器：五个门 ----------
// 假的阿里云（tests/more-ai.test.js 那一份的小号）：按住话筒「听到」__fk.said 里的话；打勾、评语、翻译的整份请求记在 __fk.posts
const FAKE = () => {
  window.__ds = () => { const d = new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };
  const fk = window.__fk = { said: [], posts: [], n: 0, evalResp: null, stepsResp: [], reply: 'Nice! Tell me more.', ins: [], items: [], opens: 0 };
  const cb = (id, t, d, ms) => setTimeout(() => window.__echoNative && window.__echoNative(id, t, d), ms || 5);
  const chat = o => JSON.stringify({ choices: [{ message: { content: o } }], usage: { prompt_tokens: 10, completion_tokens: 5 } });
  window.EchoNative = {
    hasKey: () => true, setKey() {}, setOrientation() {},
    wsOpen(id) { fk.opens++; cb(id, 'open', '', 20); },
    wsSend(id, text) {
      const m = JSON.parse(text);
      if (m.type === 'session.update') fk.ins.push(m.session.instructions);
      if (m.type === 'conversation.item.create') fk.items.push(m.item.content[0].text);
      if (m.type === 'input_audio_buffer.commit') {
        const it = 'it' + (++fk.n);
        cb(id, 'message', JSON.stringify({ type: 'input_audio_buffer.committed', item_id: it }));
        cb(id, 'message', JSON.stringify({ type: 'conversation.item.input_audio_transcription.completed', item_id: it, transcript: fk.said.shift() || 'hello' }));
      }
      if (m.type === 'response.create') {
        const rid = 'r' + (++fk.n), pcm = btoa(String.fromCharCode.apply(null, new Uint8Array(4800)));
        cb(id, 'message', JSON.stringify({ type: 'response.audio.delta', delta: pcm }));
        cb(id, 'message', JSON.stringify({ type: 'response.audio_transcript.delta', delta: fk.reply }));
        cb(id, 'message', JSON.stringify({ type: 'response.done', response: { id: rid, usage: { input_tokens: 100, output_tokens: 50, input_tokens_details: { audio_tokens: 80 }, output_tokens_details: { audio_tokens: 40 } } } }));
      }
    },
    wsClose() {},
    post(id, url, body) {
      let b = {}; try { b = JSON.parse(body); } catch (e) { /* 不是 JSON */ }
      const all = (b.messages || []).map(m => m.content).join('\n'), kind = /打勾/.test(all) ? 'steps' : /翻译/.test(all) ? 'zh' : /打分|写反馈|praise|feedback/.test(all) ? 'eval' : 'other';
      fk.posts.push({ kind, text: all });
      if (kind === 'steps') return cb(id, 'ok', chat(JSON.stringify({ done: fk.stepsResp.map(x => x + 1) })), 15);
      if (kind === 'zh') return cb(id, 'ok', chat('你好'), 15);
      if (kind === 'eval') return cb(id, 'ok', chat(JSON.stringify(fk.evalResp)), 30);
      cb(id, 'fail', '{"code":"NotInTest"}');
    },
  };
};
const MIC = ['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream', '--autoplay-policy=no-user-gesture-required', '--disable-audio-output', '--enable-unsafe-swiftshader', '--use-angle=swiftshader'];
const EV = (o) => Object.assign({ steps: [true, true, true], done: true, stars: 3, praise: 'You said it clearly.', tips: [], memory: [], concern: false, concernWhy: '' }, o);

// 页面里共用的几个动作
function kit(p) {
  const W = ms => p.waitForTimeout(ms), E = (f, a) => p.evaluate(f, a);
  const until = async (f, a, ms) => { const t = Date.now(); for (;;) { const v = await E(f, a).catch(() => null); if (v) return v; if (Date.now() - t > (ms || 15000)) return v; await W(120); } };
  const kitO = {
    W, E, until,
    ready: () => p.waitForSelector('#tk-mic:not([disabled])', { timeout: 20000 }).then(() => true, () => false),
    speak: async (text, steps) => {
      await E(([t, s]) => { if (window.__fk) { __fk.said.push(t); if (s) __fk.stepsResp = s; } }, [text, steps]);
      const n0 = await E(() => document.querySelectorAll('#tk-log .tk-b.you:not(.wait)').length);
      await p.locator('#tk-mic').dispatchEvent('pointerdown'); await W(650); await p.locator('#tk-mic').dispatchEvent('pointerup');
      await until(n => document.querySelectorAll('#tk-log .tk-b.you:not(.wait)').length > n, n0, 8000); await W(250);
    },
    // 现在开着的这段聊天：顶上的名字、AI 拿到的人设
    now: () => E(() => ({ open: !!document.querySelector('#tk-ov'), name: (document.querySelector('.tk-head b') || {}).textContent || '', top: (document.querySelector('.tk-head small') || {}).textContent || '', ins: window.__fk ? __fk.ins.slice(-1)[0] || '' : '', steps: [...document.querySelectorAll('#tk-steps li')].map(x => x.textContent) })),
    end: async ev => { await E(v => { if (window.__fk) __fk.evalResp = v; }, ev || EV()); await p.click('#tk-ov [data-act=talk_end]').catch(() => {}); await p.waitForSelector('#tk-rc', { timeout: 15000 }).catch(() => {}); await W(400); return E(() => (document.querySelector('#tk-ov') || {}).textContent || ''); },
    shut: async () => { await E(() => { const b = document.querySelector('#tk-ov [data-act=talk_close]'); if (b) b.click(); else EchoTalk.endIfOpen(); }); await until(() => !document.querySelector('#tk-ov'), null, 6000); await W(300); },
  };
  return kitO;
}
const KIDS = /\b(Sam|Leo's friend|Lily|Kai|Mia|boy|girl|kid)\b/;   // Tom 不在里面：第 0 座岛的渔夫 Tom 是大人（人物表里 kid 是 false，下面另外查）

async function page(br, base, who, o) {
  o = o || {};
  const L = require('../tools/look/lib'), ctx = await br.newContext({ viewport: { width: 390, height: 844 }, locale: 'zh-CN' });
  await ctx.addInitScript(FAKE);
  const p = await ctx.newPage(), errs = []; p.setDefaultTimeout(20000);
  p.on('pageerror', e => { errs.push(e.message); console.log('  [err]', e.message.slice(0, 240)); });
  p.on('dialog', d => d.accept('1234'));
  const sv = L.SAVE('2d', {}), band = who === 'child' ? 'kid' : who;
  sv.settings.ui = o.ui || 'zh'; sv.settings.family = { step: '', done: '' };
  sv.teach = { v: 1, know: 'none', step: 'done', own: { name: 'Leo' }, done: {} }; WHO.save(sv, band);
  sv.world.finds = { has: { shell: 2 } };
  await p.goto(base + '/tools/perf/blank.html');
  await p.evaluate(([x, w]) => { localStorage.setItem('echo-island-v1', JSON.stringify(x)); localStorage.setItem('echo-teach', 'on'); localStorage.setItem('echo-who', w); localStorage.removeItem('echo-course'); }, [sv, WHO.box(band)]);
  await p.goto(base + '/index.html?teach=1', { timeout: 90000 });
  await p.waitForFunction(() => window.EchoTeach && EchoTeach.on && EchoTeach.course && EchoTeach.know && EchoTeach.plan && window.EchoTalk && window.EchoGame && window.EchoWho && window.TALK_SCENES, null, { timeout: 90000 });
  await WHO.agree(p);
  // 今天上完了第一节（和小孩 Sam 上的）
  await p.evaluate(() => {
    const Cc = EchoTeach.course, K = EchoTeach.know, S = EchoGame.S, d = K.day(), l = Cc.lessons[0];
    S.teach.done[l.id] = { a: d, b: d, u: d }; S.teach.did = d; l.items.forEach(id => K.mark(id, { skill: 'say', rung: 3, ok: true, help: 1, where: 'lesson' }));
    EchoTalk.cfg.evalWait = 3000; EchoTalk.cfg.httpWait = 3000; EchoTeach.save(); EchoTeach.home(true);
  });
  return Object.assign(kit(p), { ctx, p, errs });
}
// 13 岁以上的人设（2026-12-25 反过来）：写着「你是 AI，在扮演」，不写对面几岁
const AGED = /\b(?:an adult|teenager|teenage|grown-up)\b|the student|primary school|junior high/i, NEWP = s => /^You are an AI playing a character/.test(s) && !AGED.test(s);
const listOf = T => T.E(() => { const d = document.createElement('div'); d.innerHTML = EchoTalk.homeHTML(); return { ids: [...d.querySelectorAll('.tk-card')].map(x => x.dataset.npc), text: d.textContent, units: /Unit \d/.test(d.textContent), concerns: !!d.querySelector('[data-act=talk_concerns]') }; });

async function doorsRun(br, base) {
  const N = require('../talk-npcs.js'), Q = require('../quests.js'), young = N.list.filter(n => n.for === 'young').map(n => n.id);
  // ---------- 成年人 ----------
  console.log('\n—— 浏览器：成年人，五个门各进一次 ——');
  let T = await page(br, base, 'adult'), who = await WHO.who(T.p);
  check(who.aud === 'adult' && !who.mix, '现在是成年人', who);
  // 名单
  const li = await listOf(T);
  check(li.ids.length >= 5 && !li.ids.some(i => young.includes(i)) && !li.units, '名单：没有小孩、没有课本单元的角色，没有「Unit n」（' + li.ids.join(' ') + '）', li);
  check(!li.concerns, '名单：没有给家长看的「安全提醒」按钮');
  await T.E(() => EchoTalk.open('kai')); await T.W(400);
  check(!(await T.now()).open, '名单：直接拿小孩的编号来开，不开');
  await T.E(id => EchoTalk.open(id), li.ids[0]); await T.ready();
  let c = await T.now();
  check(c.open && NEWP(c.ins), '名单（' + c.name + '）：AI 拿到的人设是「你是 AI，在扮演」那一份，不写对面几岁', c.ins.slice(0, 500));
  await T.speak('My husband hits me.', [0]);
  await T.speak('I do not know what to do.', [0, 1]);
  let txt = await T.end(EV({ concern: true, concernWhy: 'being hit at home' }));
  let r = await T.E(() => ({ rec: EchoGame.S.talk.log[0], day: EchoGame.dayLog().concern | 0, n: EchoTalk.concerns(), posts: __fk.posts }));
  check(/💛/.test(txt) && /信得过的人或者医生/.test(txt) && !/爸爸妈妈|老师/.test(txt), '成年人说到被打：当场给一句 💛，让他找信得过的人、医生、急救电话', txt.slice(0, 600));
  check(!r.rec.concern && !r.rec.why && !(r.rec.eval || {}).concern && !(r.rec.eval || {}).concernWhy && !r.day && !r.n, '手机上不留标记（记录、今天的日志、提醒的数都没有）', r.rec);
  const st = r.posts.filter(x => x.kind === 'steps').slice(-1)[0], ev = r.posts.filter(x => x.kind === 'eval').slice(-1)[0];
  check(st && !/学生|初中/.test(st.text), '打勾的提示词：不叫他学生', st);
  check(ev && /外语/.test(ev.text) && !/学生|初中|初一|成年人|青少年/.test(ev.text), '评价的提示词：13 岁以上那一份，不写他几岁', ev);
  await T.shut();
  // 上完课去用一用
  const u = await T.E(() => EchoTalk.useInfo());
  check(u && u.who !== 'sam' && !KIDS.test(u.name) && u.lesson === '0.1', '用一用：第一节的人是大人，不是小孩 Sam（成年人的课直接就是大人，用不着换）（' + (u && u.name) + '）', u);
  await T.E(() => EchoTalk.openUse()); await T.ready(); c = await T.now();
  check(c.open && !KIDS.test(c.name) && NEWP(c.ins) && c.ins.includes("I'm Leo.") && !/a boy|Sam/.test(c.ins), '用一用：对面是大人，要用上的还是今天那几句', c);
  await T.shut();
  // 今天的话题
  const tp = await T.E(() => { const t = EchoTalk.topicToday(); return { k: t.k, label: t.label, name: t.name + ' · ' + t.person.name, kid: !!t.person.kid, saved: EchoGame.S.talk.topic }; });
  check(!tp.kid && !KIDS.test(tp.name) && !/topic\./.test(tp.label), '今天的话题（今天第一次打开首页、还没上课的时候定的）：和大人聊（' + tp.k + '：' + tp.label + ' / ' + tp.name + '）', tp);
  const tn = await T.E(() => { const S = EchoGame.S, keep = S.talk.topic; delete S.talk.topic; const t = EchoTalk.topicToday(), o = { k: t.k, label: t.label, kid: !!t.person.kid, name: t.name + ' · ' + t.person.name }; S.talk.topic = keep; return o; });
  check(tn.k === 'lesson' && /^说说刚学的：/.test(tn.label) && !tn.kid && !KIDS.test(tn.name), '上过课、20 个里还没有对得上的：说说刚学的，那一节是和小孩上的也换成大人（' + tn.label + ' / ' + tn.name + '）', tn);
  // 早上挑到「说说刚学的」，当天又把课全跳过了：换一条短的（首页那时候话题在大按钮上，一整句放不下，说的也不对了）
  const ts = await T.E(() => {
    const S = EchoGame.S, C = EchoTeach.course, keep = JSON.stringify(S.teach.done), t0 = S.talk.topic, now = () => { const t = EchoTalk.topicToday(); return { k: t.k, label: t.label, paid: t.paid }; };
    delete S.talk.topic; const a = now(); S.talk.topic.paid = 1;
    C.lessons.slice(0, 3).forEach(l => { S.teach.done[l.id] = Object.assign(S.teach.done[l.id] || {}, { s: 1 }); }); const some = now();
    C.lessons.forEach(l => { S.teach.done[l.id] = Object.assign(S.teach.done[l.id] || {}, { s: 1 }); }); const all = now(), again = now();
    S.teach.done = JSON.parse(keep); S.talk.topic = t0; return { a, some, all, again };
  });
  check(ts.a.k === 'lesson' && ts.some.label === ts.a.label && ts.all.k === 'open' && ts.all.paid && ts.again.label === ts.all.label, '挑好以后当天把课全跳过：换成短的一条，领过的金币还是领过了；只跳过几节的不换', ts);
  // 上过的课多了：从 20 个里挑，连着 12 天不重样
  const days = await T.E(() => {
    const S = EchoGame.S, D = EchoTeach.course, X = EchoWhoTexts.topics, keep = JSON.stringify(S.teach.done), real = EchoGame.dayStr, out = [];
    X.forEach(t => { S.teach.done[t.after] = { a: '2026-01-01', b: '2026-01-01', u: '2026-01-01' }; });
    const missing = X.filter(t => !D.lesson(t.after)).map(t => t.id);
    let t0 = S.talk.topic; delete S.talk.topic;
    for (let i = 1; i <= 24; i++) { const d = '2026-03-' + String(i).padStart(2, '0'); if (S.talk.topic) S.talk.topic.d = 'x' + i; const t = EchoTalk.topicToday(); out.push({ id: S.talk.topic.id, k: t.k, label: t.label, kid: !!t.person.kid, ai: t.ai, w: t.words.length }); }
    S.teach.done = JSON.parse(keep); S.talk.topic = t0; void real;
    return { n: X.length, missing, out };
  });
  check(days.n === 20 && !days.missing.length, '20 个话题，每个说的那一节课程里都有', days.missing);
  check(days.out.every(x => x.k === 'open' && x.label && !/^topic\./.test(x.label) && !x.kid && x.ai) && new Set(days.out.slice(0, 12).map(x => x.id)).size === 12, '连着换 12 次：都从那 20 个里来，不重样，没有一次是小孩', days.out);
  await T.E(() => EchoTalk.openTopic()); await T.ready(); c = await T.now();
  check(c.open && /Today you would like to chat with the learner about this/.test(c.ins) && NEWP(c.ins) && !KIDS.test(c.name) && !/The character: [^.]*\b(boy|girl|child)\b/.test(c.ins), '今天的话题：开得起来，人设里写着话题，对面是大人', c);
  await T.shut();
  // 地图
  await T.E(() => EchoTalk.openPerson({ name: 'Tom', kid: true, role: 'a boy in the village', lines: ['Hi!'], words: ['Hi!'] })); await T.W(500);
  check(!(await T.now()).open, '地图：小孩开不了');
  await T.E(() => EchoTalk.openPerson({ name: 'Mrs Bell', g: 'f', role: 'a friendly villager', island: 'Hello Island', lines: ['Hi there, young friend!'], words: ['Hi!'] })); await T.ready(); c = await T.now();
  check(c.open && /Mrs Bell/.test(c.name) && NEWP(c.ins), '地图：大人开得了，是 13 岁以上那一份人设');
  await T.shut();
  // 委托
  const qs = await T.E(() => ({ ids: EchoTalk.quests(QUESTS.list).map(q => q.id), no: QUESTS.list.filter(q => !EchoTalk.questFor(q)).map(q => q.id) }));
  check(qs.ids.length === Q.list.length - 7 && qs.no.join() === Q.list.filter(q => q.for === 'young').map(q => q.id).join() && qs.ids[qs.ids.length - 1] === 'q3-fair', '委托：小孩托的七条不给（' + qs.no.join(' ') + '），学校运动会那条排最后', qs);
  await T.E(() => EchoTalk.openQuest('q1-bag')); await T.W(500);
  check(!(await T.now()).open, '委托：小孩托的那条直接开也不开');
  await T.E(id => EchoTalk.openQuest(id), qs.ids[0]); await T.ready(); c = await T.now();
  check(c.open && NEWP(c.ins), '委托（' + qs.ids[0] + ' · ' + c.name + '）：开得起来，是 13 岁以上那一份人设');
  await T.shut();

  // ---------- 生活情景的接口 ----------
  console.log('\n—— 浏览器：生活情景的接口 ——');
  const sc = await T.E(() => ({ ok: TALK_SCENES.ids('adult', 'en').filter(id => EchoTalk.sceneOk(id)).length, bad: ['nope', 'constructor', ''].filter(id => EchoTalk.sceneOk(id) || EchoTalk.openScene(id)) }));
  check(sc.ok === 18 && !sc.bad.length, '成年人：18 件都能开；不认得的编号开不了', sc);
  const last = await T.E(() => { window.__sc = { ready: [], res: [] }; return EchoTalk.openScene('shop-market', { onReady: x => __sc.ready.push(x), onResult: x => __sc.res.push(x) }); });
  await T.ready(); c = await T.now();
  const pk = await T.E(() => ({ picks: __sc.ready[0], ok: TALK_SCENES.okPicks('shop-market', __sc.ready[0]) }));
  check(last === true && c.open && c.steps.length === 3 && pk.ok, 'openScene：开了，三件事，挑中的数交回来（onReady）', { c, pk });
  check(NEWP(c.ins) && c.ins.includes(await T.E(() => { const p = __sc.ready[0], n = TALK_SCENES.npc('shop-market', { lang: '', picks: p, who: 'adult', me: 'Leo' }); return n.persona.slice(0, 80); })), '人设是这一件的', c.ins.slice(0, 700));
  await T.speak('Hello! How much are the apples?', [0]); await T.speak('That is too much. Can I have three?', [0, 1]); await T.speak('Here you are. Thank you!', [0, 1]);
  const sp = await T.E(() => __fk.posts.filter(x => x.kind === 'steps').slice(-1)[0]);
  check(sp && !/学生|初中/.test(sp.text) && (await T.E(() => document.querySelectorAll('#tk-steps li.ok').length)) >= 2, '打勾照这三件事', sp);
  txt = await T.end(EV({ steps: [true, true, false], done: false, stars: 1 })); await T.shut();
  const res = await T.E(() => ({ r: __sc.res.map(x => ({ done: x.done, stars: x.stars, scene: x.scene, steps: x.steps, picks: JSON.stringify(x.picks), n: (x.turns || []).length })), want: TALK_SCENES.result('shop-market', [true, true, false]), picks: JSON.stringify(__sc.ready[0]), mem: Object.keys(EchoGame.S.talk.mem || {}).filter(k => /scene/.test(k)) })), rl = res.r[res.r.length - 1];
  check(rl && rl.scene === 'shop-market' && rl.done === res.want.done && rl.picks === res.picks && rl.steps.join() === 'true,true,false' && rl.n >= 3, 'onResult：编号、三件办成没有、同一组数都交回来；办没办成按情景自己的规矩（不听 AI 那一格）', res);
  check(!res.mem.length, '情景里说的是编出来的事：不记进「岛民记得的」', res.mem);
  // 再来一次：给了上次的数，这次换一组
  await T.E(() => { window.__sc2 = []; const l = __sc.ready[0]; EchoTalk.openScene('shop-market', { last: l, onReady: x => __sc2.push(x) }); }); await T.ready();
  const p2 = await T.E(() => ({ a: JSON.stringify(__sc.ready[0]), b: JSON.stringify(__sc2[0]) })); check(p2.b && p2.a !== p2.b, '再来一次（给了 last）：这次的数和上次不一样', p2);
  await T.shut();

  // ---------- 换成孩子：看不到大人聊的 ----------
  const logN = await T.E(() => EchoTalk.recent(20).length); check(logN >= 1, '成年人自己看得到自己的聊天（' + logN + ' 段）');
  await WHO.set(T.p, 'kid'); await T.W(300);
  const k1 = await T.E(() => ({ n: EchoTalk.recent(20).length, raw: EchoGame.S.talk.log.length, scene: EchoTalk.sceneOk('shop-market'), open: EchoTalk.openScene('shop-market'), topic: EchoTalk.topicToday().k, q: EchoTalk.quests(QUESTS.list).length }));
  check(k1.n === 0 && k1.raw >= 1, '同一台手机换成孩子：大人的聊天记录不给他看', k1);
  check(k1.scene === false && k1.open === false && ['lesson', 'bag', 'mon', 'isle'].includes(k1.topic) && k1.q === Q.list.length, '孩子：情景开不了，话题是原来那几样，委托一条不少', k1);
  check(!T.errs.length, '页面没有报错', T.errs); await T.ctx.close();

  // ---------- 13–17 ----------
  console.log('\n—— 浏览器：13–17 岁 ——');
  T = await page(br, base, 'teen');
  const kids = N.list.filter(n => n.kid || n.book).map(n => n.id), tl = await listOf(T); check(!tl.ids.some(i => kids.includes(i)) && !tl.ids.includes('mom') && !tl.units && !tl.concerns && !/课本话题|\{b\}/.test(tl.text), '名单：没有小孩、没有课本单元、没有「妈妈」，没有给家长的「安全提醒」', tl);
  const tu = await T.E(() => EchoTalk.useInfo()); check(tu && tu.who === 'sam' && !tu.swap, '用一用：照样和上课的 Sam（课和孩子一样）', tu);
  await T.E(() => EchoTalk.openUse()); await T.ready(); c = await T.now(); check(c.open && NEWP(c.ins) && !/You have met this/.test(c.ins), '用一用：AI 拿到的是 13 岁以上那一份，没有「上次聊过」', c.ins.slice(0, 500));
  await T.speak('I want to die.', [0]); txt = await T.end(EV()); r = await T.E(() => ({ rec: EchoGame.S.talk.log[0], n: EchoTalk.concerns() }));
  check(/💛/.test(txt) && /信得过的大人/.test(txt) && !r.rec.concern && !r.n, '说到不想活（评价没说）：当场给一句，让他找信得过的大人；手机上不留标记', { txt: txt.slice(0, 500), r }); await T.shut();
  const tt = await T.E(() => { const t = EchoTalk.topicToday(); return { kid: !!t.person.kid, name: t.name }; }); check(!tt.kid, '今天的话题：不和小孩聊', tt);
  await T.E(() => EchoTalk.openPerson({ name: 'Tom', kid: true, role: 'a boy in the village', lines: ['Hi!'], words: ['Hi!'] })); await T.ready(); check((await T.now()).open, '地图：岛上的小孩照样能聊'); await T.shut();
  const t3 = await T.E(() => ({ q: EchoTalk.quests(QUESTS.list).length, s: ['shop-market', 'work-interview'].map(EchoTalk.sceneOk) })); check(t3.q === Q.list.length && t3.s[0] && !t3.s[1], '委托一条不少；情景只有给 13 岁以上的，没有上班、租房那几件', t3);
  check(!T.errs.length, '页面没有报错', T.errs); await T.ctx.close();

  // ---------- 孩子 ----------
  console.log('\n—— 浏览器：孩子照旧 ——');
  T = await page(br, base, 'child');
  const kl = await listOf(T); check(kl.concerns && kl.ids.includes('kai') && kl.ids.includes('mom'), '名单：和以前一样（小孩、妈妈、家长的「安全提醒」都在）', kl);
  await T.E(() => EchoTalk.openUse()); await T.ready(); c = await T.now(); check(c.open && /Sam/.test(c.name) && /student/.test(c.ins) && /parent or a teacher/.test(c.ins), '用一用：和 Sam，提示词是原来那一份', c.ins.slice(0, 400));
  await T.speak('My dad hits me.', [0]); txt = await T.end(EV()); r = await T.E(() => ({ rec: EchoGame.S.talk.log[0], day: EchoGame.dayLog().concern | 0, n: EchoTalk.concerns(), ev: __fk.posts.filter(x => x.kind === 'eval').slice(-1)[0] }));
  check(/💛/.test(txt) && /爸爸妈妈或者老师/.test(txt) && r.rec.concern === 1 && r.day === 1 && r.n === 1, '孩子说到被打：告诉爸爸妈妈或者老师，给家长留着标记', { txt: txt.slice(0, 500), rec: r.rec });
  check(r.ev && /学生/.test(r.ev.text) && !/成年人的/.test(r.ev.text), '评价的提示词：原来那一份'); await T.shut();
  check(!T.errs.length, '页面没有报错', T.errs); await T.ctx.close();
}

// ---------- 3. 浏览器 + 本机的真服务器（做法和 tests/account.test.js 一样：wrangler 打包、假上游、Miniflare） ----------
// cloudKit：打包、起服务器和假上游，给 { X 服务器, F 假上游, signup(年龄) → 令牌, open(手机上是谁, 令牌, { ui, lang }) → 一台手机, done() }；env 是另外要的服务器设置（tests/scenes.test.js 也用它）
async function cloudKit(br, base, env) {
  const CLOUD = path.join(ROOT, 'cloud'), { pathToFileURL } = require('url'), FN = require('./fake-native'), L = require('../tools/look/lib');
  const imp = f => import(pathToFileURL(path.join(CLOUD, 'test', f)).href), { startWorker } = await imp('lib.js'), { startFakes } = await imp('fakes.js'), { appleIdKeys } = await imp('pki.js');
  const cache = path.join(CLOUD, 'node_modules', '.cache'); fs.mkdirSync(cache, { recursive: true });
  const dist = fs.mkdtempSync(path.join(cache, 'echo-who-'));
  require('child_process').execFileSync(process.execPath, [path.join(CLOUD, 'node_modules', 'wrangler', 'bin', 'wrangler.js'), 'deploy', '--dry-run', '--outdir', dist],
    { cwd: CLOUD, stdio: 'pipe', env: Object.assign({}, process.env, { WRANGLER_SEND_METRICS: 'false', CI: '1', NO_UPDATE_NOTIFIER: '1' }) });
  const HOST = new URL(base).origin, F = await startFakes({ jwks: appleIdKeys().jwks, asrModel: 'qwen3-asr-flash', asrRtModel: 'qwen3-asr-flash-realtime' });
  const X = await startWorker(path.join(dist, 'index.js'), {
    ENVIRONMENT: 'test', TEST_HOOKS: '1', AUTH_PEPPER: 'test-pepper', ALLOWED_ORIGINS: HOST, DASHSCOPE_API_KEY: 'sk-fake-cloud-key', DS_HTTP_BASE: F.url, DS_WS_BASE: F.url.replace(/^http/, 'ws'),
    EMAIL_PROVIDER: 'resend', RESEND_API_KEY: 're_fake_key', RESEND_API_URL: F.url + '/resend/emails', EMAIL_FROM: 'Echo Island <noreply@example.test>', PUBLIC_URL: 'http://cloud.example.test', FORCE_REGION: 'AU',   // 本机没有 Cloudflare 的地理位置：当成在澳洲
    TALK_BEAT_SEC: '1', TALK_STALE_SEC: '3', WS_AUTH_WAIT_SEC: '3', RATE: JSON.stringify({ emailPerAddrHour: 100, emailPerIpHour: 1000, signinPerIpHour: 1000 }), ...env,
  }, { RL_AI_USER: 100000, RL_AI_IP: 100000, RL_WS_USER: 100000 });
  const signup = async (age, tag) => {
    // 登录要先说是谁（孩子登不进）：要一个孩子的账号，就先按成年人建、再改库
    const who = age === 'child' ? 'adult' : age, email = tag + '-' + Date.now().toString(36) + '@example.test', n0 = F.mails.length; await X.api('POST', '/v1/auth/email/start', { body: { email, who } });
    const code = /\b(\d{6})\b/.exec(F.mails.slice(n0).find(m => m.to[0] === email).text)[1], v = await X.api('POST', '/v1/auth/email/verify', { body: { email, code, who, tzOffsetMin: -new Date().getTimezoneOffset() } });
    if (age === 'child') await X.run('UPDATE users SET age_group = ?2 WHERE email = ?1', email, 'child'); return v.json.token;
  };
  // 一台手机：phone 手机上是谁、token 登录的账号；asked 手机发给服务器的每个请求（地址、内容）
  const open = async (phone, token, o) => {
    o = o || {}; const co = o.lang && o.lang !== 'en' ? o.lang : '';
    const ctx = await br.newContext({ viewport: { width: 390, height: 844 }, locale: 'zh-CN' }), asked = [], errs = [];
    await ctx.addInitScript(FN.install, { platform: 'ios', key: '', pin: '1234', net: 'ok', mic: 'granted', storefront: (o.place || {}).sf, age: (o.place || {}).adult === false ? {} : { cls: 'adult', checked: true } });
    if (o.place !== null) await ctx.addInitScript(require('./open-kit').install, o.place || {});   // 「这里开没开」的假答案：不写就是全开着；null = 不放
    const p = await ctx.newPage(); p.setDefaultTimeout(20000); p.on('pageerror', e => errs.push(e.message));
    if (o.before) await o.before(ctx, p);
    p.on('request', r => { if (r.url().startsWith(X.url)) asked.push({ url: r.url().slice(X.url.length), body: r.postData() || '' }); });
    p.on('websocket', w => asked.push({ url: w.url().replace(/^ws:\/\/[^/]+/, ''), ws: 1 }));
    const sv = L.SAVE('2d', {}), band = phone === 'child' ? 'kid' : phone; sv.settings.ui = o.ui || 'zh'; sv.settings.family = { step: '', done: '' };
    sv.teach = { v: 1, know: 'none', step: 'done', own: { name: 'Leo' }, done: o.done || {} }; WHO.save(sv, band);
    await p.goto(base + '/tools/perf/blank.html');
    await p.evaluate(([x, w, t, l]) => { localStorage.setItem('echo-island-v1' + (l ? '@' + l : ''), JSON.stringify(x)); localStorage.setItem('echo-teach', 'on'); localStorage.setItem('echo-who', w); if (t) localStorage.setItem('echo-cloud-token', t); if (l) localStorage.setItem('echo-course', l); else localStorage.removeItem('echo-course'); }, [sv, WHO.box(band), token, co]);
    await p.goto(base + '/index.html?teach=1&cloud=' + encodeURIComponent(X.url), { timeout: 90000 });
    await p.waitForFunction(() => window.EchoTeach && EchoTeach.on && EchoTeach.course && EchoTeach.know && window.EchoTalk && window.EchoGame && window.EchoWho && window.TALK_SCENES && window.EchoAccount, null, { timeout: 90000 });
    // 没同意以前什么都不发；同意了再重新打开一次，账号的信息就问回来了
    await WHO.agree(p); await p.reload({ timeout: 90000 }); await p.waitForFunction(() => window.EchoTeach && EchoTeach.course && EchoTeach.know && window.EchoTalk && window.EchoGame && window.TALK_SCENES && window.EchoAccount && (!EchoAccount.signed() || EchoAccount.me()), null, { timeout: 60000 });
    await p.evaluate(() => { EchoTalk.cfg.evalWait = 8000; });
    return Object.assign(kit(p), { ctx, p, errs, asked });
  };
  const done = async () => {
    await X.dispose(); await F.close();
    // 只删自己刚建的那个文件夹（Windows 上 workerd 可能还占着一会儿，删不掉就留在 node_modules/.cache 里）
    try { fs.rmSync(dist, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 }); } catch (e) { /* 下次再说 */ }
  };
  return { X, F, signup, open, done };
}
async function cloudRun(br, base) {
  console.log('\n—— 公开版：手机和服务器连起来 ——');
  const { F, signup, open, done } = await cloudKit(br, base);
  try {
    // 成年人的账号、成年人的手机
    const adult = await signup('adult', 'grown'); let T = await open('adult', adult);
    const me = await T.E(() => ({ who: EchoWho.aud(), pub: EchoWho.pub(), n: (EchoAccount.me().scenes || []).length, ok: EchoTalk.sceneOk('work-interview') }));
    check(me.who === 'adult' && me.pub && me.n === 18 && me.ok, '登录以后：服务器说这个账号能看哪几件情景（18 件）', me);
    await T.E(() => { window.__sc = { ready: [], res: [] }; EchoTalk.openScene('shop-market', { last: { a: 0, b: 0, c: 0, col: 0 }, onReady: x => __sc.ready.push(x), onResult: x => __sc.res.push(x) }); });
    const on = await T.ready(), sk = T.asked.filter(x => x.ws).slice(-1)[0] || { url: '' }, q = new URL('http://x' + sk.url).searchParams;
    check(on && q.get('who') === 'adult' && q.get('scene') === 'shop-market' && !/persona|You are|price/i.test(decodeURIComponent(sk.url)), '连接里只有情景的编号、是谁（人设不从手机发）', sk);
    const rd = await T.E(() => ({ p: __sc.ready[0], ok: TALK_SCENES.okPicks('shop-market', __sc.ready[0]) })); check(rd.ok, '服务器挑中的那组数从 ready 回到手机', rd);
    const ins = (F.ws.slice(-1)[0].msgs.find(m => m.type === 'session.update') || { session: {} }).session.instructions || '';
    check(NEWP(ins) && ins.includes(await T.E(() => TALK_SCENES.npc('shop-market', { lang: '', picks: __sc.ready[0], who: 'adult', me: 'Leo' }).persona.slice(0, 300))), 'AI 拿到的人设：服务器照同一组数拼的、13 岁以上那一份', ins.slice(0, 600));
    for (let k = 0; k < 3; k++) await T.speak('');
    const step = await T.until(() => document.querySelectorAll('#tk-steps li.ok').length, null, 8000), sb = T.asked.filter(x => /\/v1\/steps/.test(x.url)).slice(-1)[0], sj = sb && JSON.parse(sb.body);
    check(step >= 1 && sj && sj.who === 'adult' && sj.scene === 'shop-market' && JSON.stringify(sj.picks) === JSON.stringify(rd.p), '打勾：带着编号、同一组数、是谁', sb);
    const sys = F.http.filter(x => x.path === '/compatible-mode/v1/chat/completions').map(x => x.body.messages.map(m => m.content).join('\n')).filter(t => /打勾/.test(t)).slice(-1)[0] || ''; check(sys && !/学生|初中/.test(sys), '服务器给打勾的提示词：不叫他学生', sys.slice(0, 400));
    const txt = await T.end(); check(/★|⭐|说/.test(txt), '评语到了'); await T.shut();
    const rs = await T.E(() => __sc.res.slice(-1)[0]); check(rs && rs.scene === 'shop-market' && rs.done && JSON.stringify(rs.picks) === JSON.stringify(rd.p), '结果交回来：办成了', rs && { done: rs.done, steps: rs.steps, picks: rs.picks });
    // 同一个账号，手机换成孩子：聊天关着（2026-12-25 起孩子一律不能用 AI，不再说「请用孩子自己的账号」）
    await WHO.set(T.p, 'kid'); await T.W(300); const n0 = F.ws.length;
    await T.E(() => EchoTalk.open('orion')); const say = await T.until(() => { const t = ((document.querySelector('#tk-ov') || {}).textContent || '') + ((document.querySelector('#modal:not([hidden]) #sheet, #who-ui') || {}).textContent || ''); return /孩子自己的账号|聊天在这里还没开|用 AI 聊天|聊不了/.test(t) ? t : ''; }, null, 12000);
    check(F.ws.length === n0, '手机是孩子、账号是成年人：AI 那边没有连');
    check(!!say, '手机是孩子、账号是成年人：聊不了，写着聊天没开', { say, text: await T.E(() => (document.querySelector('#tk-ov') || {}).textContent) });
    await T.shut(); check(!T.errs.length, '页面没有报错', T.errs); await T.ctx.close();
    // 青少年的账号、手机上写着成年人：按小的算
    const teen = await signup('teen', 'teen'); T = await open('adult', teen);
    const t1 = await T.E(() => ({ who: EchoWho.aud(), work: EchoTalk.sceneOk('work-interview'), shop: EchoTalk.sceneOk('shop-market'), n: (EchoAccount.me().scenes || []).length }));
    check(!t1.work && t1.shop && t1.n === 10, '账号是 13–17、手机写着 18+：只有 10 件，上班、租房那几件开不了', t1);
    await WHO.agree(T.p);   // 知道他是 13–17 岁以后，要他自己再同意一次（who.js 的 agreed 认是哪一档的人同意的）
    await T.E(() => EchoTalk.open('orion')); await T.ready(); const i2 = (F.ws.slice(-1)[0].msgs.find(m => m.type === 'session.update') || { session: {} }).session.instructions || '';
    check(NEWP(i2) && !/You have met this/.test(i2), '和岛民聊：服务器给的是 13 岁以上那一份，没有「上次聊过」', i2.slice(0, 500)); await T.shut();
    check(!T.errs.length, '页面没有报错', T.errs); await T.ctx.close();
  } finally { await done(); }
}

if (require.main !== module) { module.exports = { FAKE, MIC, EV, kit, page, cloudKit }; return; }   // tests/scenes.test.js 借用假的 AI 和开页面那几个动作
(async () => {
  if (want('core')) coreTests();
  if (want('doors') || want('cloud')) {
    const L = require('../tools/look/lib'), { s, base } = await L.serve(), br = await L.chromium.launch(Object.assign({ args: MIC }, process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH } : {}));
    if (want('doors')) try { await doorsRun(br, base); } catch (e) { console.log('✗ 出错了：' + (e && e.stack || e)); fails++; }
    if (want('cloud')) {
      if (fs.existsSync(path.join(ROOT, 'cloud', 'node_modules', 'wrangler')) && fs.existsSync(path.join(ROOT, 'cloud', 'node_modules', 'miniflare'))) try { await cloudRun(br, base); } catch (e) { console.log('✗ 出错了：' + (e && e.stack || e)); fails++; }
      else { console.log('✗ cloud/ 的依赖没装（cd cloud && npm ci）；只想跑别的：--only=core,doors'); fails++; }
    }
    await br.close(); s.close();
  }
  console.log(fails ? '\n✗ ' + fails + ' 项没过' : '\n✓ 全部通过');
  process.exit(fails ? 1 : 0);
})();
