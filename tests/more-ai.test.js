// 测试：让人多用 AI（2026-12-21，任务单 B 1–4）：node tests/more-ai.test.js   （--only=core,zh,en,langs,old  --langs=ja,es  --shots=目录 截图另存一份）
// 1. talk-core（不开浏览器）：personNpc 的 use（这节课的几句 → 一句一步、人设里写着用上它们、聊两三分钟就道别）、topic（今天的话题写进人设）；
//    两样都不给和以前一样（服务器那边的 /v1/talk、/v1/steps 在 cloud/test/t-18-use.js）
// 2. 浏览器（新教学 + 假的原生桥当阿里云，和 tests/talk.test.js 同一套）：中文、英语界面各走一遍——
//    今天上完第一节：首页有「去和 X 说说」「今天的话题」；点「去和 X 说说」开 AI 聊天，目标是用上这节的句子（一句一步）；
//    聊完的成绩单（说了几句、用上的词、第一次用上的）照实写；今天的话题按日期定、同一天不变，第一次聊完给 15 金币、第二次不给；
//    家长那一页的「这一周」：分钟、句数、新用上的词、上课次数、最近几次的成绩单；还没同意时点「今天的话题」先弹同意，什么都不连
'use strict';
const fs = require('fs'), path = require('path');
const WHO = require('./who-kit.js');
const ROOT = path.join(__dirname, '..');
const arg = n => (process.argv.find(a => a.startsWith('--' + n + '=')) || '').slice(n.length + 3);
const ONLY = arg('only').split(',').filter(Boolean), want = k => !ONLY.length || ONLY.includes(k);
const SHOTS = arg('shots');
const OUT = path.join(__dirname, 'screenshots', 'more-ai');
fs.mkdirSync(OUT, { recursive: true });
if (SHOTS) fs.mkdirSync(SHOTS, { recursive: true });
let fails = 0;
const check = (c, m, x) => { console.log((c ? '✓ ' : '✗ ') + m + (c || x === undefined ? '' : '\n    ' + JSON.stringify(x).slice(0, 1500))); if (!c) fails++; return c; };

// ---------- 1. talk-core ----------
function coreTests() {
  console.log('\n—— talk-core ——');
  const C = require('../talk-core.js');
  const d = { name: 'Sam', g: 'm', kid: true, role: 'a boy on the beach path', lines: ['Hi! I am Sam.'], words: ['Hi!', "I'm Leo."] };
  const use = ["I'm Leo.", "What's your name?", 'Nice to meet you.', 'Too many.'];
  const a = C.personNpc(Object.assign({ use }, d)), g = C.goalOf(a, 0);
  check(g.steps.length === 3 && g.steps.map(s => s.en).join('|') === use.slice(0, 3).join('|') && g.steps[1].zh === '说出「What\'s your name?」' && g.steps[1].task === 'Say "What\'s your name?"',
    'use：最多 3 句，一句一步（示范句就是那一句；中文、英文说明是「说出……」）', g.steps);
  check(/has just learned these sentences/.test(a.persona) && /Do not just say them for the learner to repeat/.test(a.persona) && /two or three minutes/.test(a.persona) && a.goalZh === '和 Sam 聊几句，用上这节课刚学的句子。',
    'use：人设里写着给他机会用上这几句、别让他跟读、聊两三分钟就道别');
  const ins = C.instructions(a, 'Leo', { goal: 0 });
  check(ins.includes('"I\'m Leo." / "What\'s your name?" / "Nice to meet you."') && /parent or a teacher/.test(ins) && /game character made by a computer/.test(ins), 'use：拼出来的提示词里安全规则一条不少');
  const t = C.personNpc(Object.assign({ topic: 'the shell the learner found on the island (it is in their basket now)' }, d));
  check(/Today you would like to chat with the learner about this: the shell/.test(t.persona) && C.goalOf(t, 0).steps.length === 3 && /about the shell/.test(t.goal), 'topic：人设里写着今天的话题，步骤还是平常那三步');
  const p = C.personNpc(d);
  check(!/has just learned|Today you would like/.test(p.persona) && !p.use && C.goalOf(p, 0).steps[0].zh === '和 TA 打个招呼', '两样都不给：平常的人');
  const bad = C.personNpc(Object.assign({ use: 'not a list', topic: '<b>x</b>' }, d));
  check(!bad.use && C.goalOf(bad, 0).steps.length === 3 && !/</.test(bad.persona), 'use 不是数组当没给；topic 洗掉尖括号');
  const ja = C.personNpc({ name: 'ユイ', lang: 'ja', use: ['こんにちは。', 'レオです。'] });
  check(ja.lang === 'ja' && C.goalOf(ja, 0).steps.length === 2 && C.goalOf(ja, 0).steps[1].en === 'レオです。', '别的课（日语）：use 照样一句一步，句子是日语的');
}

// ---------- 2. 浏览器 ----------
// 假的阿里云（tests/talk.test.js 那一份）：按住话筒「听到」__fk.said 里的话；打勾回 __fk.stepsResp；评语回 __fk.evalResp
const FAKE = () => {
  window.__ds = (d = new Date()) => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');   // 和 game.js 的 dayStr 一样
  const fk = window.__fk = { sent: [], items: [], said: [], posts: [], n: 0, evalResp: null, stepsResp: [], zh: '你好', reply: 'Nice! Tell me more.', ins: [], opens: 0 };
  const cb = (id, t, d, ms) => setTimeout(() => window.__echoNative && window.__echoNative(id, t, d), ms || 5);
  const chat = o => ({ choices: [{ message: { content: o } }], usage: { prompt_tokens: 10, completion_tokens: 5 } });
  window.EchoNative = {
    hasKey: () => true, setKey() {}, setOrientation() {},
    wsOpen(id) { fk.opens++; cb(id, 'open', '', 20); },
    wsSend(id, text) {
      const m = JSON.parse(text); fk.sent.push(m.type);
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
      const sys = (b.messages && b.messages[0] && b.messages[0].content) || '';
      const isEval = /打分|praise in /.test(sys);
      fk.posts.push(/打勾/.test(sys) ? 'steps' : /翻译/.test(sys) ? 'zh' : isEval ? 'eval' : 'other');
      if (/打勾/.test(sys)) { (fk.stepsUser = fk.stepsUser || []).push((b.messages[1] || {}).content || ''); return cb(id, 'ok', JSON.stringify(chat(JSON.stringify({ done: fk.stepsResp.map(x => x + 1) }))), 15); }
      if (/翻译/.test(sys)) return cb(id, 'ok', JSON.stringify(chat(fk.zh)), 15);
      if (isEval) return cb(id, 'ok', JSON.stringify(chat(JSON.stringify(fk.evalResp))), 30);
      cb(id, 'fail', '{"code":"NotInTest"}');
    },
  };
};

async function uiRun(br, base, ui) {
  console.log('\n—— 浏览器：' + ui + ' 界面 ——');
  const L = require('../tools/look/lib');
  const ctx = await br.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1.5, locale: ui === 'zh' ? 'zh-CN' : 'en-US' });
  await ctx.addInitScript(FAKE);
  const p = await ctx.newPage(), errs = [];
  p.setDefaultTimeout(20000);
  p.on('pageerror', e => { errs.push(e.message); console.log('  [err]', e.message.slice(0, 240)); });
  p.on('dialog', d => d.accept('1234'));
  const W = ms => p.waitForTimeout(ms), E = (f, a) => p.evaluate(f, a);
  let shotN = 0;
  const shot = async name => {
    const f = (++shotN) + '-' + name + '-' + ui + '.png';
    await p.screenshot({ path: path.join(OUT, f) });
    if (SHOTS) fs.copyFileSync(path.join(OUT, f), path.join(SHOTS, 'more-ai-' + f));
  };
  // 存档：大人、自己学；第一节今天上完了、也去用过了（首页是「今天够了」）；篮子里有两个贝壳；伙伴是火苗狗
  const sv = L.SAVE('2d', {});
  sv.settings.ui = ui; sv.settings.family = { step: '', done: '' };
  sv.teach = { v: 1, know: 'none', step: 'done', own: { name: 'Leo' }, done: {} }; WHO.save(sv, 'adult');
  sv.world.finds = { has: { shell: 2 } };
  await p.goto(base + '/tools/perf/blank.html');
  await E(([x, w]) => { localStorage.setItem('echo-island-v1', JSON.stringify(x)); localStorage.setItem('echo-teach', 'on'); localStorage.setItem('echo-who', w); localStorage.removeItem('echo-course'); }, [sv, WHO.box('adult')]);
  await p.goto(base + '/index.html?teach=1');
  await p.waitForFunction(() => window.EchoTeach && EchoTeach.on && EchoTeach.course && EchoTeach.know && EchoTeach.plan && window.EchoTalk && window.EchoGame, null, { timeout: 90000 });
  // 第一节今天上完了、去用过了；同意过了（文书是现在的版本）
  await E(() => {
    const Cc = EchoTeach.course, K = EchoTeach.know, S = EchoGame.S, d = K.day(), l = Cc.lessons[0];
    S.teach.done[l.id] = { a: d, b: d, u: d }; S.teach.did = d;
    l.items.forEach(id => K.mark(id, { skill: 'say', rung: 3, ok: true, help: 1, where: 'lesson' }));
    S.settings.family.consent = { v: EchoSetup.docV(), at: Date.now() };
    const L0 = EchoGame.dayLog(); L0.les = (L0.les || 0) + 1; L0.pract = (L0.pract || 0) + 1;
    EchoTalk.cfg.evalWait = 3000; EchoTalk.cfg.httpWait = 3000;
    EchoTeach.save(); EchoTeach.home(true);
  });
  await p.waitForSelector('#teach-home [data-home=use-ai]', { timeout: 30000 }).catch(() => {});
  await W(600);
  const home = await E(() => {
    const q = s => document.querySelector('#teach-home ' + s);
    return { use: q('[data-home=use-ai]') && q('[data-home=use-ai]').textContent, topic: q('[data-home=topic]') && q('[data-home=topic]').textContent, main: !!q('[data-home=main]'), info: EchoTalk.useInfo(), sam: EchoTeach.name('sam') };
  });
  check(home.use && home.use.includes(home.sam) && home.info && home.info.lesson === '0.1' && home.info.who === 'sam', '今天上完第一节：首页有「去和 ' + home.sam + ' 说说」', home);
  check(home.info && home.info.use.length === 3 && home.info.use.includes("I'm Leo.") && !home.info.use.includes('Hi!') && home.info.words.length === 6, '要用上的 3 句先挑长的（「I\'m {NAME}.」填上他的名字），太短的「Hi!」只在词卡里', home.info);
  const tp0 = await E(() => { const t = EchoTalk.topicToday(); return { k: t.k, label: t.label, name: t.name, paid: t.paid, saved: EchoGame.S.talk.topic, today: __ds() }; });
  check(tp0.saved && tp0.saved.d === tp0.today && ['lesson', 'bag', 'mon'].includes(tp0.k) && home.topic && home.topic.includes(tp0.label), '首页有今天的话题（' + tp0.k + '：' + tp0.label + '），记在存档里', tp0);
  // 第一次算的时候（打开首页那一下）还没上课，话题就是那时候定的：后来上完了课也不换；重新算（同样的东西）两次也一样
  const again = await E(() => { const T = EchoGame.S.talk, kept = JSON.stringify(T.topic); EchoTalk.topicToday(); const same = JSON.stringify(T.topic) === kept; delete T.topic; EchoTalk.topicToday(); const a = JSON.stringify(T.topic); delete T.topic; EchoTalk.topicToday(); return { same, a, b: JSON.stringify(T.topic) }; });
  check(again.same && again.a === again.b, '按日期算：同一天不变（定下来以后不换；同样的东西再算一遍还是这一个）', again);
  // 截图用篮子里的贝壳那个话题（存档里改成它）
  await E(() => { const T = EchoGame.S.talk; T.topic = { d: __ds(), k: 'bag', id: 'shell', who: 'rosa' }; EchoTeach.save(); EchoTeach.home(true); });
  await W(700);
  const tpBag = await E(() => (document.querySelector('#teach-home [data-home=topic]') || {}).textContent || '');
  check(/🐚/.test(tpBag) && (ui === 'zh' ? /贝壳/.test(tpBag) : /shell/.test(tpBag)), '篮子里的东西当话题：卡片上写着那样东西', tpBag);
  await shot('home');

  // ---------- 去和 Sam 说说 ----------
  await p.click('#teach-home [data-home=use-ai]');
  await p.waitForSelector('#tk-mic:not([disabled])', { timeout: 15000 }).catch(() => {});
  await W(300);
  const ch = await E(() => ({ gt: (document.querySelector('.tk-gt') || {}).textContent || '', steps: [...document.querySelectorAll('#tk-steps li')].map(li => li.textContent), words: [...document.querySelectorAll('.tk-w')].map(w => w.textContent), top: (document.querySelector('.tk-head small') || {}).textContent || '', ins: window.__fk.ins[0] || '' }));
  check(ch.steps.length === 3 && ch.steps.some(s => s.includes("I'm Leo.")) && (ui === 'zh' ? /把刚学的句子用上/.test(ch.gt) : /use the sentences you just learned/.test(ch.gt)), '聊天的目标是用上这节的句子：一句一步', ch);
  check(/has just learned these sentences/.test(ch.ins) && ch.ins.includes("I'm Leo.") && ch.words.length === 6 && (ui === 'zh' ? /用上刚学的句子/.test(ch.top) : /Use what you just learned/.test(ch.top)), 'AI 拿到的人设里写着这几句；词卡是这节课的 6 句；顶上写着「用上刚学的句子」', { top: ch.top, words: ch.words });
  const speak = async (text, steps) => {
    if (steps) await E(s => { window.__fk.stepsResp = s; }, steps);
    await E(l => { window.__fk.said.push(l); }, text);
    const n0 = await E(() => document.querySelectorAll('#tk-log .tk-b.you:not(.wait)').length);
    await p.locator('#tk-mic').dispatchEvent('pointerdown'); await W(650); await p.locator('#tk-mic').dispatchEvent('pointerup');
    await p.waitForFunction(n => document.querySelectorAll('#tk-log .tk-b.you:not(.wait)').length > n, n0, { timeout: 6000 }).catch(() => {});
    await W(250);
  };
  // 鼠标停在话筒按钮的上边沿（像点完评语页的「再试一次」以后那样）：按下去按钮往下沉 4px，鼠标「离开」了按钮——不能算松手
  const mr = await E(() => { const r = document.querySelector('#tk-mic').getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + 1 }; });
  await p.mouse.move(mr.x, mr.y); await W(100);
  await speak("Hi Sam, I'm Leo.", [0]);
  const edge = await E(() => ({ you: document.querySelectorAll('#tk-log .tk-b.you:not(.wait)').length, st: (document.querySelector('#tk-status') || {}).textContent || '' }));
  check(edge.you === 1 && !/按住久一点|Hold it a little longer/.test(edge.st), '鼠标停在话筒上边沿时按住说：按钮往下沉也不算松手，这句照样说上了', edge);
  await speak("What's your name, my friend?", [0, 1]);
  await speak('Nice to meet you too.', [0, 1, 2]);
  await W(400);
  const st = await E(() => ({ ok: document.querySelectorAll('#tk-steps li.ok').length, user: (window.__fk.stepsUser || []).slice(-1)[0] || '' }));
  check(st.ok >= 2 && /说出「/.test(st.user), '实时打勾按这节课的句子（打勾的提示词里是「说出……」那几步）', st);
  await E(() => { window.__fk.evalResp = { steps: [true, true, true], done: true, stars: 3, praise: 'Good', tips: [], memory: [], concern: false, concernWhy: '' }; });
  const coins0 = await E(() => EchoGame.S.coins);
  await p.click('#tk-ov [data-act=talk_end]');
  await p.waitForSelector('#tk-rc', { timeout: 15000 }).catch(() => {});
  await W(400);
  const rc = await E(() => { const r = EchoGame.S.talk.log[0]; return { html: (document.querySelector('#tk-rc') || {}).textContent || '', rec: { voice: r.voice, used: r.used, nw: r.nw, kind: r.kind, wn: r.wn, sec: r.sec }, sec: EchoGame.dayLog().chatSec, used: EchoGame.S.talk.used }; });
  check(rc.rec.kind === 'use' && rc.rec.voice === 3 && rc.html.includes(ui === 'zh' ? '用语音说了 3 句' : 'You said 3 sentences out loud'), '成绩单：说了几句照记录写（3 句）', rc);
  check(rc.rec.used.includes("I'm Leo.") && rc.rec.used.includes('Nice to meet you.') && rc.rec.used.length === rc.rec.nw.length && rc.html.includes(ui === 'zh' ? '这些词都是第一次用上' : 'All of them for the first time'),
    '成绩单：用上的词卡（说到了才算）；全是第一次用上的写一句，不再列一遍', rc.rec);
  check(!/发音|pronunc/i.test(rc.html) && rc.html.split(ui === 'zh' ? '、' : '·').length >= 1, '聊天没有发音点评：成绩单不写「可以更好的音」', rc.html);
  check(rc.sec >= rc.rec.sec && rc.rec.sec >= 0 && Object.keys(rc.used).length === rc.rec.used.length, '聊了几秒记进今天的日志（chatSec）；用上过的词记在 S.talk.used');
  await shot('card');
  await p.click('#tk-ov [data-act=talk_close]').catch(() => {});
  await W(500);

  // ---------- 今天的话题：第一次聊完给 15 金币，第二次不给 ----------
  const c1 = await E(() => EchoGame.S.coins);
  await E(() => EchoTalk.openTopic());
  await p.waitForSelector('#tk-mic:not([disabled])', { timeout: 15000 }).catch(() => {});
  const tins = await E(() => ({ ins: window.__fk.ins.slice(-1)[0] || '', top: (document.querySelector('.tk-head small') || {}).textContent || '', name: (document.querySelector('.tk-head b') || {}).textContent || '' }));
  check(/Today you would like to chat with the learner about this: the shell/.test(tins.ins) && /🐚/.test(tins.top) && (ui === 'zh' ? tins.name === 'Rosa 奶奶 · Ms Rosa' : tins.name === 'Ms Rosa'), '点今天的话题：AI 的人设里写着这个话题，顶上写着「今天的话题」和谁（中文界面写中文叫法）', tins);
  await speak('I found a shell on the beach.', []);
  await E(() => { window.__fk.evalResp = { steps: [false, false, false], done: false, stars: 1, praise: 'Good', tips: [], memory: [], concern: false, concernWhy: '' }; });
  await p.click('#tk-ov [data-act=talk_end]');
  await p.waitForSelector('#tk-rc', { timeout: 15000 }).catch(() => {});
  await W(300);
  const t1 = await E(() => ({ coins: EchoGame.S.coins, tc: EchoGame.S.talk.log[0].tc, paid: EchoGame.S.talk.topic.paid, note: (document.querySelector('.tk-eval') || {}).textContent || '' }));
  const rc1 = await E(() => (document.querySelector('#tk-rc') || {}).textContent || '');
  check(rc1.includes(ui === 'zh' ? '用上的词：shell' : 'Words you used: shell') && rc1.includes(ui === 'zh' ? '这些词都是第一次用上' : 'All of them for the first time'), '话题那段的成绩单：用上了篮子里那样东西的词', rc1);
  check(t1.coins === c1 && !t1.tc && !t1.paid && (ui === 'zh' ? /说满 2 句/.test(t1.note) : /Say 2 sentences out loud/.test(t1.note)), '只说了 1 句：还不给，写着差什么（说满 2 句）', t1);
  await p.click('#tk-ov [data-act=talk_close]').catch(() => {});
  await W(400);
  await E(() => EchoTalk.openTopic());
  await p.waitForSelector('#tk-mic:not([disabled])', { timeout: 15000 }).catch(() => {});
  await speak('My shell is white and pink.', []);
  await speak('I keep it in my basket every day.', []);
  await p.click('#tk-ov [data-act=talk_end]');
  await p.waitForSelector('#tk-rc', { timeout: 15000 }).catch(() => {});
  await W(300);
  const t2 = await E(() => ({ coins: EchoGame.S.coins, tc: EchoGame.S.talk.log[0].tc, paid: EchoGame.S.talk.topic.paid, note: (document.querySelector('.tk-eval') || {}).textContent || '', rc: (document.querySelector('#tk-rc') || {}).textContent || '' }));
  check(t2.rc.includes(ui === 'zh' ? '用上的词：shell' : 'Words you used: shell') && !/first time|第一次/i.test(t2.rc), '再用一次同一个词：不算「第一次用上」', t2.rc);
  check(t2.tc === 15 && t2.paid === 1 && t2.coins === c1 + 15 && (ui === 'zh' ? /今天的话题聊完了：🪙 \+15 金币/.test(t2.note) : /Today's topic done: 🪙 \+15 coins/.test(t2.note)), '说满 2 句：给固定的 15 金币，评语页写着', t2);
  await p.click('#tk-ov [data-act=talk_close]').catch(() => {});
  await W(400);
  await E(() => EchoTalk.openTopic());
  await p.waitForSelector('#tk-mic:not([disabled])', { timeout: 15000 }).catch(() => {});
  await speak('The sea is very blue today.', []);
  await speak('I like walking on the sand.', []);
  await p.click('#tk-ov [data-act=talk_end]');
  await p.waitForSelector('#tk-rc', { timeout: 15000 }).catch(() => {});
  await W(300);
  const t3 = await E(() => ({ coins: EchoGame.S.coins, tc: EchoGame.S.talk.log[0].tc }));
  check(t3.coins === t2.coins && !t3.tc, '同一天第二次聊完：不再给', t3);
  await p.click('#tk-ov [data-act=talk_close]').catch(() => {});
  await W(600);
  const paidHome = await E(() => (document.querySelector('#teach-home') || {}).textContent || '');
  check(ui === 'zh' ? /今天的话题奖励领过了/.test(paidHome) : /Today's topic reward is collected/.test(paidHome), '首页：今天的话题奖励领过了');

  // ---------- 家长那一页：这一周 ----------
  const wk = await E(() => {
    const days = []; for (let k = 6; k >= 0; k--) { const d = new Date(); d.setDate(d.getDate() - k); days.push(__ds(d)); }
    let sec = 0, lines = 0, les = 0; days.forEach(d => { const L = (EchoGame.S.log || {})[d] || {}; sec += L.chatSec | 0; lines += L.voiceLines | 0; les += L.les | 0; });
    return { sec, min: Math.round(sec / 60), lines, les, words: Object.keys(EchoGame.S.talk.used || {}).length };
  });
  await E(() => { EchoTeach.E.parentSet ? EchoTeach.E.parentSet() : EchoGame.settingsSheet(); });
  await p.waitForSelector('#set-week', { timeout: 10000 }).catch(() => {});
  await E(() => { const e = document.querySelector('#set-week'); if (e) e.scrollIntoView({ block: 'start' }); });
  await W(400);
  const wkT = await E(() => (document.querySelector('#set-week') || {}).textContent || '');
  // 几段聊天加起来不到半分钟：写「不到 1 分钟」，不写 0
  const mins = wk.min ? (ui === 'zh' ? '和岛民聊了 ' + wk.min + ' 分钟' : ' for ' + wk.min + ' minute') : wk.sec > 0 ? (ui === 'zh' ? '和岛民聊了不到 1 分钟' : 'for less than a minute') : 'x';
  const want = ui === 'zh'
    ? [mins, '用语音说了 ' + wk.lines + ' 句', '新用上的词 ' + wk.words + ' 个', '上了 ' + wk.les + ' 次课', '最近几次聊天']
    : [mins, 'Said ' + wk.lines + ' sentence', wk.words + ' new word', wk.les + ' lesson', 'Recent chats'];
  check(want.every(s => wkT.includes(s)) && wk.lines === 8 && wk.words === 6, '家长页「这一周」：分钟、句数、新用上的词、上课次数和这台手机上记的一样', { wk, wkT: wkT.slice(0, 400) });
  check((wkT.match(ui === 'zh' ? /说了 \d+ 句/g : /· \d+ sentence/g) || []).length >= 4 && wkT.includes(ui === 'zh' ? 'Rosa 奶奶 · 说了 2 句' : 'Ms Rosa · 2 sentences'), '最近几次聊天的成绩单（和谁、说了几句、用上了什么）', wkT.slice(0, 600));
  await shot('week');
  await E(() => { if (window.EchoGame && EchoGame.closeModal) EchoGame.closeModal(); const m = document.querySelector('#modal [data-act=close]'); if (m) m.click(); });
  await W(300);

  // ---------- 还没同意：点今天的话题先弹同意那一页，什么都不连 ----------
  if (ui === 'zh') {
    await E(() => { delete EchoGame.S.settings.family.consent; EchoTeach.save(); EchoTeach.home(true); });
    await W(700);
    const o0 = await E(() => window.__fk.opens);
    const can = await E(() => EchoTalk.canTry() && !!document.querySelector('#teach-home [data-home=topic]'));
    await p.click('#teach-home [data-home=topic]').catch(() => {});
    await W(1200);
    // 同意那一页（teach/start.js 的 showAgree）：盖在最上面的一层 .te（z-index 45）
    const held = await E(() => ({ opens: window.__fk.opens, ov: !!document.querySelector('#tk-ov'), start: [...document.body.children].some(e => e.classList.contains('te') && e.style.zIndex === '45') }));
    check(can && held.opens === o0 && !held.ov && held.start, '还没同意：首页照样有今天的话题，点了先弹同意那一页，不连阿里云', held);
    // 「去和 X 说说」也一样（openPerson 先弹同意，同意了再接着开，这节课的句子不会丢）
    await E(() => { [...document.body.children].forEach(e => { if (e.classList.contains('te') && e.style.zIndex === '45') e.remove(); }); EchoTeach.home(true); });
    await W(700);
    await p.click('#teach-home [data-home=use-ai]').catch(() => {});
    await W(1200);
    const held2 = await E(() => ({ opens: window.__fk.opens, ov: !!document.querySelector('#tk-ov'), start: [...document.body.children].some(e => e.classList.contains('te') && e.style.zIndex === '45') }));
    check(held2.opens === o0 && !held2.ov && held2.start, '还没同意：点「去和 X 说说」也先弹同意那一页，不连阿里云', held2);
  }
  check(!errs.length, '页面没有报错', errs);
  await ctx.close();
}

// 别的五种界面语言：首页两行、话题那段的成绩单、家长页「这一周」都是这门语言的字，没有漏出来的键（tk.、te.、g.wk.）
async function langRun(br, base, ui) {
  const L = require('../tools/look/lib');
  const ctx = await br.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1 });
  await ctx.addInitScript(FAKE);
  const p = await ctx.newPage(), errs = [];
  p.setDefaultTimeout(20000);
  p.on('pageerror', e => errs.push(e.message));
  const W = ms => p.waitForTimeout(ms), E = (f, a) => p.evaluate(f, a);
  const sv = L.SAVE('2d', {});
  sv.settings.ui = ui; sv.settings.family = { step: '', done: '' };
  sv.teach = { v: 1, know: 'none', step: 'done', own: { name: 'Leo' }, done: {} }; WHO.save(sv, 'adult');
  sv.world.finds = { has: { shell: 2 } };
  await p.goto(base + '/tools/perf/blank.html');
  await E(([x, w]) => { localStorage.setItem('echo-island-v1', JSON.stringify(x)); localStorage.setItem('echo-teach', 'on'); localStorage.setItem('echo-who', w); localStorage.removeItem('echo-course'); }, [sv, WHO.box('adult')]);
  await p.goto(base + '/index.html?teach=1');
  await p.waitForFunction(() => window.EchoTeach && EchoTeach.on && EchoTeach.course && EchoTeach.know && EchoTeach.plan && window.EchoTalk && window.EchoGame, null, { timeout: 90000 });
  await E(() => {
    const Cc = EchoTeach.course, K = EchoTeach.know, S = EchoGame.S, d = K.day(), l = Cc.lessons[0];
    S.teach.done[l.id] = { a: d, b: d, u: d }; S.teach.did = d;
    S.settings.family.consent = { v: EchoSetup.docV(), at: Date.now() };
    S.talk = S.talk || {}; S.talk.topic = { d: __ds(), k: 'bag', id: 'shell', who: 'rosa' };
    EchoTalk.cfg.evalWait = 3000; EchoTeach.save(); EchoTeach.home(true);
  });
  await p.waitForSelector('#teach-home [data-home=topic]', { timeout: 30000 }).catch(() => {});
  await W(500);
  const home = await E(() => (document.querySelector('#teach-home') || {}).innerText || '');
  await E(() => EchoTalk.openTopic());
  await p.waitForSelector('#tk-mic:not([disabled])', { timeout: 15000 }).catch(() => {});
  await E(() => { window.__fk.said.push('I found a shell.'); window.__fk.evalResp = { steps: [false, false, false], done: false, stars: 1, praise: 'Good', tips: [], memory: [], concern: false, concernWhy: '' }; });
  await p.locator('#tk-mic').dispatchEvent('pointerdown'); await W(650); await p.locator('#tk-mic').dispatchEvent('pointerup');
  await p.waitForFunction(() => document.querySelectorAll('#tk-log .tk-b.you:not(.wait)').length > 0, null, { timeout: 6000 }).catch(() => {});
  await W(300);
  const head = await E(() => (document.querySelector('.tk-head') || {}).innerText || '');
  await p.click('#tk-ov [data-act=talk_end]');
  await p.waitForSelector('#tk-rc', { timeout: 15000 }).catch(() => {});
  await W(300);
  const ev = await E(() => (document.querySelector('.tk-eval') || {}).innerText || '');
  await p.screenshot({ path: path.join(OUT, 'card-' + ui + '.png') });
  check(!!ev && /🪙|💬/.test(ev) && (await E(() => !!document.querySelector('#tk-rc'))), ui + '：聊完有成绩单', { ev: ev.slice(0, 200), head, ov: await E(() => (document.querySelector('#tk-ov') || {}).innerText || 'no-ov') });
  await p.click('#tk-ov [data-act=talk_close]').catch(() => {});
  await W(400);
  await E(() => { EchoTeach.E.parentSet ? EchoTeach.E.parentSet() : EchoGame.settingsSheet(); });
  await p.waitForSelector('#set-week', { timeout: 10000 }).catch(() => {});
  await E(() => { const e = document.querySelector('#set-week'); if (e) e.scrollIntoView({ block: 'start' }); });
  await W(300);
  const wk = await E(() => (document.querySelector('#set-week') || {}).innerText || '');
  await p.screenshot({ path: path.join(OUT, 'week-' + ui + '.png') });
  const raw = /\b(tk|te|g\.wk|tc)\.[a-z]+\.[a-z.]+/;
  const all = [home, head, ev, wk].join('\n');
  const han = ui === 'ja' || ui === 'zh-Hant';
  check(!raw.test(all) && /🐚/.test(home) && /🐚/.test(head) && wk.length > 40 && (han ? !/Today's topic|This week|How this chat went/.test(all) : !/Today's topic|This week|How this chat went|今天|这一周/.test(all)),
    ui + '：首页、聊天顶上、成绩单、「这一周」都是这门语言，没有漏出来的键', (all.match(raw) || [all.slice(0, 300)])[0]);
  check(!errs.length, ui + '：页面没有报错', errs);
  await ctx.close();
}

// 老首页（没开新教学）：聊天页最上面一张「今天的话题」，和岛上的人聊；没有「去和 X 说说」（那是新教学的课）
async function oldRun(br, base) {
  console.log('\n—— 老首页（没开新教学）——');
  const ctx = await br.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1 });
  await ctx.addInitScript(FAKE);
  const p = await ctx.newPage(), errs = [];
  p.setDefaultTimeout(20000);
  p.on('pageerror', e => errs.push(e.message));
  const W = ms => p.waitForTimeout(ms), E = (f, a) => p.evaluate(f, a);
  await p.goto(base + '/tools/perf/blank.html');
  await E(() => { localStorage.removeItem('echo-teach'); localStorage.setItem('echo-island-v1', JSON.stringify({ seenIntro: true, homeTab: 'talk', settings: { tts: 'online', mode: 'self', sfx: false, gate: false, pin: '1234', ui: 'zh' }, book: { at: 2 }, world: { finds: { has: { shell: 1 } } } })); });
  await p.goto(base + '/index.html');
  await p.waitForFunction(() => window.EchoTalk && window.EchoGame && document.querySelector('#talk-home'), null, { timeout: 90000 });
  await E(() => EchoGame.goHome('talk'));
  await p.waitForSelector('#talk-home .tk-topic', { timeout: 15000 }).catch(() => {});
  const card = await E(() => ({ t: (document.querySelector('#talk-home .tk-topic') || {}).innerText || '', tp: EchoTalk.topicToday(), use: !!EchoTalk.useInfo() }));
  check(card.t.includes('今天的话题') && card.t.includes(card.tp.label) && card.t.includes(card.tp.name) && !card.use && ['bag', 'isle', 'mon'].includes(card.tp.k), '老首页：聊天页最上面有今天的话题（' + card.tp.k + '：' + card.tp.label + '，和 ' + card.tp.name + '），没有上完课去用一用', card);
  await p.click('#talk-home .tk-topic');
  await p.waitForSelector('#tk-mic:not([disabled])', { timeout: 15000 }).catch(() => {});
  const ins = await E(() => window.__fk.ins.slice(-1)[0] || '');
  check(/Today you would like to chat with the learner about this/.test(ins), '老首页：点了开 AI 聊天，人设里写着今天的话题');
  await p.screenshot({ path: path.join(OUT, 'old-topic-zh.png') });
  check(!errs.length, '老首页：页面没有报错', errs);
  await ctx.close();
}

// 假话筒（和 tests/talk.test.js 一样）
const MIC = ['--use-fake-ui-for-media-stream', '--disable-audio-output', '--use-fake-device-for-media-stream', '--autoplay-policy=no-user-gesture-required'];
(async () => {
  if (want('core')) coreTests();
  if (want('langs') || want('old')) {
    const L = require('../tools/look/lib'), { s, base } = await L.serve();
    const br = await L.chromium.launch(Object.assign({ args: MIC }, process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH } : {}));
    try { if (want('old')) await oldRun(br, base); } catch (e) { console.log('✗ 出错了：' + (e && e.stack || e)); fails++; }
    if (want('langs')) console.log('\n—— 别的五种界面语言 ——');
    if (want('langs')) try { for (const ui of (arg('langs') ? arg('langs').split(',') : ['es', 'pt', 'ja', 'zh-Hant', 'id'])) await langRun(br, base, ui); } catch (e) { console.log('✗ 出错了：' + (e && e.stack || e)); fails++; }
    await br.close(); s.close();
  }
  if (want('zh') || want('en')) {
    const L = require('../tools/look/lib'), { s, base } = await L.serve();
    const br = await L.chromium.launch(Object.assign({ args: MIC }, process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH } : {}));
    try {
      if (want('zh')) await uiRun(br, base, 'zh');
      if (want('en')) await uiRun(br, base, 'en');
    } catch (e) { console.log('✗ 出错了：' + (e && e.stack || e)); fails++; }
    await br.close(); s.close();
  }
  console.log(fails ? '\n✗ ' + fails + ' 项没过' : '\n✓ 全部通过');
  process.exit(fails ? 1 : 0);
})();
