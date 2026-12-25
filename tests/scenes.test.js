// 「办一件事」（AI 生活情景）：talk-scenes.js 和 tools/scenes/*（--only=data：不开浏览器、不联网，几秒），后面是界面 talk-scenes-ui.js
// 谁能看、每次换的数、给页面的字（七种界面语言）、给 AI 的角色说明、怎样算办成、话学没学过（检查 9）、对面的人在地图上、试说脚本的三道关
// 界面：① 装一个假的手机逐条查（谁看得到、今天出哪件、还剩几分钟、记下来的、聊完那一页）② 浏览器 + 假的 AI 走一遍 ③ 浏览器 + 本机的真服务器（没时间了、关掉一件、账号比手机小）
//   node tests/scenes.test.js          放在仓库的 tests/ 里；--only=data,ui,look,cloud 只跑几段
//   ECHO_ROOT=C:/Claude/wt/int node scenes.test.js    放在别处时说明仓库在哪
const fs = require('fs'), path = require('path'), vm = require('vm'), os = require('os');
const R = path.resolve(process.env.ECHO_ROOT || path.join(__dirname, '..')), rd = f => fs.readFileSync(path.join(R, f), 'utf8');
let bad = 0, n = 0; const ok = (v, s, x) => { n++; console.log((v ? '✓ ' : '✗ ') + s + (v || x === undefined ? '' : ' ' + JSON.stringify(x).slice(0, 900))); if (!v) bad++; };
const T = require(path.join(R, 'talk-scenes.js')), B = require(path.join(R, 'tools/scenes/build.js')), C = require(path.join(R, 'tools/scenes/check.js')), CORE = require(path.join(R, 'talk-core.js')), TRY = require(path.join(R, 'tools/scenes/trial.js'));
const UIS = ['zh', 'zh-Hant', 'en', 'es', 'pt', 'ja', 'id'], LANGS = ['en', 'zh'], list = T.list, SETS = s => [0, 1, 2].map(i => Object.fromEntries(Object.keys(s.vals).map((k, j) => [k, (i + j) % 3])));

const ONLY = (process.argv.find(x => x.startsWith('--only=')) || '').slice(7).split(',').filter(Boolean), want = k => !ONLY.length || ONLY.includes(k);
const K = () => require(path.join(R, 'tests/talk-who.test.js')), WHO = () => require(path.join(R, 'tests/who-kit.js'));

// ---------- 11 界面，不开浏览器：装一个假的手机 ----------
// o = { aud, pub, lang 在学什么, ui, done 上过的课 { '0.1': 天数 }, lv 聊天级别, off 服务器关掉的, left 还剩几秒, day }
function phone(o) {
  const S = o.S || { talk: { log: [], done: {}, days: {} } }, P = Object.assign({ aud: 'adult', pub: true, lang: 'en', ui: 'zh', done: { '0.1': 1 }, lv: null, off: [], left: 1800, day: '2026-12-23', online: true, saves: 0, on: {} }, o);
  const w = { console, navigator: { get onLine() { return P.online; } }, localStorage: { getItem: () => null, setItem() {}, removeItem() {} } }; w.window = w; w.addEventListener = () => {};
  const c = vm.createContext(w), run = f => vm.runInContext(rd(f), c, { filename: f }); run('i18n.js'); w.EchoI18n.use(() => P.ui); run('talk-scenes.js');
  const g = P.pub ? P.aud : '', okS = id => T.can(id, g) && !!T.langOf(P.lang) && !P.off.includes(id);
  Object.assign(w, {
    EchoWho: { aud: () => P.aud, pub: () => P.pub, can: k => k === 'scenes' && P.pub && P.aud !== 'child', on: (k, f) => { P.on[k] = f; } },
    EchoTeach: { on: true, get lang() { return P.lang; }, know: { data: () => ({ done: Object.fromEntries(Object.entries(P.done).map(([k, v]) => [k, v === 's' ? { s: 1 } : { a: v, b: v }])) }) }, E: { S, chatLevel: () => P.lv, dayStr: () => P.day, save: () => { P.saves++; } } },
    EchoTalk: { sceneOk: id => (P.aud === 'child' || !P.pub ? false : okS(id)), sceneLook: id => { const v = okS(id) ? T.view(id, { ui: P.ui, lang: P.lang, me: 'Leo' }) : null; return v && Object.assign(v, { face: 'x.webp' }); }, leftSec: () => P.left, errText: k => 'ERR:' + k },
  });
  run('talk-scenes-ui.js');
  return { P, S, E: w.EchoScenes, I: w.EchoI18n };
}
const REC = (t, voice) => ({ t, voice: voice == null ? 4 : voice }), EVA = (steps, o) => Object.assign({ voice: 4, steps, tips: [], praise: '' }, o), SAY = (...xs) => xs.map(x => (typeof x === 'string' ? { who: 'you', text: x } : x));

function unitTests() {
  const eq = (a, b, s) => ok(JSON.stringify(a) === JSON.stringify(b), s, { got: a, want: b });
  {
    const { E } = phone({}), no = [], par = x => (x.match(/\{[a-z]+\}/g) || []).sort().join();
    ok(E.L.join() === 'zh,en,es,pt,ja,zh-Hant,id' && E.R.every(r => r.length === 8 && r.every(x => typeof x === 'string' && x.trim())), '界面的字：' + E.R.length + ' 句，七种语言都写齐', E.R.filter(r => r.length !== 8).map(r => r[0]));
    E.R.forEach(r => { const p = par(r[1]); r.slice(1).forEach((x, i) => { if (par(x) !== p) no.push([r[0], E.L[i], x]); }); }); ok(!no.length, '每种语言里要填的格子一样', no);
    const ban = new RegExp(['图' + '鉴', '圖' + '鑑', '潜' + '水', '还在做|还在写|還在寫|很快就可以|正在制作|coming soon|on the way|en camino|a caminho|sedang ditulis|準備中|老师|老師|考试|考試|家长|家長|孩子|—|Gemini|Qwen|通义|千问|OpenAI|Google'].join('|'), 'i'); ok(!E.R.some(r => r.slice(1).some(x => ban.test(x))), '没有不能写的说法（还在做、老师、考试、哪家的 AI、破折号）', E.R.filter(r => r.slice(1).some(x => ban.test(x))));
  }
  // 谁看得到
  {
    const no = []; [{ aud: 'child' }, { aud: '' }, { aud: 'child', done: { '0.1': 1, '9.1': 2 } }, { pub: false }].forEach(o => {
      const S = { talk: { log: [], scenes: { 'shop-market': { n: 1, t: 1, ok: [1, 1, 1], said: 'x' } }, sit: { w: 'adult', why: 'work' } } }, was = JSON.stringify(S), { E, P } = phone(Object.assign({ S }, o));
      if (E.card() !== null || E.today() !== null || E.entry() !== '' || E.open() !== false || E.open('shop-market') !== false || E.keep({ scene: 'shop-market', rec: REC(9), ev: EVA([1, 1, 1]), turns: SAY('hello there') }) !== null || JSON.stringify(S) !== was || P.saves) no.push([o, S]);
    });
    ok(!no.length, '孩子、没说是谁、家庭版：没有卡片、开不了、什么都不记，也不动别人记下的', no);
    ok(phone({ done: {} }).E.card() === null && phone({ done: {} }).E.entry() === '' && phone({ done: { '0.1': 1 } }).E.card() === null && phone({ done: { '0.1': 1 } }).E.entry() && phone({ done: { '1.3': 's' } }).E.today() && phone({ done: { '0.1': 1 }, lv: 2 }).E.today(), '第一节还没上完：什么都没有；上完第一节：聊天那一页有入口，首页的卡片等学到用得上的那一课（1.3）才出；跳过去的、定级够高的也算');
    const es = phone({ lang: 'es' }).E; ok(es.card() === null && /英语课和中文课/.test(es.entry()) && !/data-sit/.test(es.entry()), '学西语、日语的：没有卡片，聊天那一页写一句现在哪两门课有', es.entry());
  }
  // 今天出哪一件
  {
    const all = Object.fromEntries(T.list.map(s => [s.after, 1])), a = phone({ done: { '0.1': 1, '1.3': 2 } }), id = a.E.today();
    ok(id && T.ready(id, '1.3') && a.E.today() === id && a.E.card().includes('data-id="' + id + '"') && a.P.saves === 1, '今天出一件学得到的，同一天不变（' + id + '）');
    a.P.done['1.5'] = 3; ok(a.E.today() === id, '当天又上了一节也不变'); a.P.off = [id]; const b = a.E.today(); ok(b && b !== id, '服务器关掉了这一件：当天就换'); a.P.off = [];
    const just = T.list.filter(s => s.for === 'open' && s.lv < 3).slice(-1)[0], c = phone({ done: Object.assign({}, all, { [just.after]: 9 }) }); ok(T.byId(c.E.today()).after === just.after, '刚学完的课对得上的先出（' + just.after + '）', c.E.today());
    const w = phone({ done: Object.assign({}, all, { '0.1': 9 }), S: { talk: { sit: { w: 'adult', why: 'work' } } } }); ok(T.byId(w.E.today()).area === 'work', '说了先用在工作上：出工作的', w.E.today());
    // 连着 18 天、每天办成一件：不重样，做完了从最久的开始
    const d = phone({ done: all }), seen = []; for (let i = 1; i <= 19; i++) { d.P.day = 'd' + i; const x = d.E.today(); seen.push(x); d.E.keep({ scene: x, rec: REC(i * 1000), ev: EVA([1, 1, 1]), turns: SAY('This is a good long line.') }); } ok(new Set(seen.slice(0, 18)).size === 18 && seen[18] === seen[0], '成年人连着 18 天、每天办成一件：不重样；第 19 天是上次离得最久的那件', seen);
    const t2 = phone({ aud: 'teen', done: all }), s2 = new Set(); for (let i = 1; i <= 30; i++) { t2.P.day = 'd' + i; const x = t2.E.today(); s2.add(x); t2.E.keep({ scene: x, rec: REC(i * 1000), ev: EVA([1, 1, 1]), turns: SAY('This is fine.') }); } ok(s2.size === 10 && [...s2].every(x => T.byId(x).for === 'open'), '13–17 岁连着 30 天：只有那 10 件', [...s2]);
    const bad = phone({ done: { '1.3': 1 }, S: { talk: { scenes: [1], sit: 'x' } } }); ok(bad.E.today() && bad.E.card(), '存档里那一块坏了：当成新的，不出错');
  }
  // 还剩几分钟
  {
    const m = (min, o) => phone(o).E.minutes({ min }), t = (min, left, o) => m(min, Object.assign({ left }, o)).t;
    eq([t(3, 1800), t(3, 180), t(3, 179), t(6, 300), t(3, 45)], ['约 3 分钟 · 今天还剩 30 分钟', '约 3 分钟 · 今天还剩 3 分钟', '约 3 分钟，今天只剩 2 分钟，可能说不完。', '约 6 分钟，今天只剩 5 分钟，可能说不完。', '约 3 分钟，今天剩不到 1 分钟，可能说不完。'], '开始以前写着大约几分钟、今天还剩几分钟，不够的照实说');
    ok(m(3, { left: 19 }).out && /用完了/.test(t(3, 0)) && !/用完了/.test(t(3, 20)), '不到 20 秒（服务器不开）：写用完了'); eq([t(3, null), t(6, null)], ['约 3 分钟', '约 6 分钟。免费的一天只有 5 分钟，可能说不完。'], '还没登录：不编一个「还剩」'); ok(m(3, { online: false }).off && m(3, { online: false }).t === 'ERR:offline', '没网：写没网');
  }
  // 记下来
  {
    const { E, S, P } = phone({}), id = 'shop-market', k = (t, steps, o, turns) => E.keep({ scene: id, rec: REC(t, (o || {}).v), ev: steps && EVA(steps, o), turns: turns || SAY('Two pens, please.', 'How much is one notebook?'), bad: (o || {}).bad });
    k(1000, null); eq(S.talk.scenes[id], { n: 1, t: 1000, ok: [0, 0, 0], said: 'How much is one notebook?' }, '聊完先记一次（评语还没到）'); k(1000, [true, true, false]); eq([S.talk.scenes[id].n, S.talk.scenes[id].ok], [1, [1, 1, 0]], '评语到了补上，不多算一次');
    k(2000, [true, false, false], null, SAY('Bye.')); eq([S.talk.scenes[id].n, S.talk.scenes[id].ok, S.talk.scenes[id].said], [2, [1, 1, 0], 'How much is one notebook?'], '办成过了，后来没办成的那次不盖掉'); k(3000, [true, true, true]); eq(S.talk.scenes[id].ok, [1, 1, 1], '更好的盖上去');
    k(4000, [true, true, true], { voice: 2 }); eq(S.talk.scenes[id].ok, [1, 1, 1], '说得太少的那次不算，也不盖掉');
    const z = phone({}); z.E.keep({ scene: id, rec: REC(1, 0), ev: EVA([1, 1, 1], { voice: 0 }), turns: SAY({ who: 'you', text: 'typed', typed: true }) }); ok(!z.S.talk.scenes || !z.S.talk.scenes[id], '一句都没开口（只打了字）：不记');
    z.E.keep({ scene: id, rec: REC(2), ev: EVA([1, 1, 1]), turns: SAY('My husband hits me.'), bad: true }); eq(z.S.talk.scenes[id].said, '', '说到难过、危险的那次：那句话不留'); ok(z.E.keep({ scene: '__proto__', rec: REC(3), ev: EVA([1, 1, 1]), turns: SAY('x y z') }) === null && z.E.keep({ scene: 'nope', rec: REC(3), turns: [] }) === null, '乱写的编号不记');
    // 换了人：各看各的
    S.talk.sit.why = 'trip'; S.talk.sit.last = { [id]: { a: 1 } }; P.aud = 'teen'; E.today(); ok(!Object.keys(S.talk.scenes).length && !S.talk.sit.why && S.talk.sit.w === 'teen', '同一台手机换成青少年：成年人记下的看不到', S.talk.sit); k(5000, [true, false, false]);
    P.aud = 'child'; E.today(); const was = JSON.stringify(S); E.card(); E.keep({ scene: id, rec: REC(6000), ev: EVA([1, 1, 1]), turns: SAY('a b c') }); ok(JSON.stringify(S) === was, '再换成孩子：什么都不动'); P.aud = 'adult'; E.today(); eq([S.talk.scenes[id].n, S.talk.sit.why, S.talk.sit.last[id]], [4, 'trip', { a: 1 }], '换回成年人：自己的都在');
  }
  // 聊完那一页
  {
    const { E } = phone({ done: Object.fromEntries(T.list.map(s => [s.after, 1])) }), st = [{ txt: '说你要买什么', en: 'A pen.' }, { txt: '问有没有别的颜色', en: 'Do you have a blue one?' }, { txt: '问一样多少钱', en: 'How much?' }], h = (steps, o, x) => E.endHTML(Object.assign({ scene: 'shop-market', ev: EVA(steps, o), turns: SAY('Two pens, please.'), steps: st }, x)), n = s => (s.match(/class="sit-note next"/g) || []).length;
    const a = h([true, true, true]), b = h([true, false, true], { tips: [{ said: 'x', better: 'y', zh: 'z' }] }), c = h([false, false, false]), d = h([true, true, true], { voice: 1 }), e = h([true, true, true], { tips: [{ said: 'Two pen', better: 'Two pens.', zh: '两支要加 s。' }] });
    ok(/三件都办成了/.test(a) && /下次可以试：/.test(a) && /办成了 2 件，还差：问有没有别的颜色/.test(b) && /Do you have a blue one\?/.test(b) && /开了个头/.test(c) && /说满 3 句才算数/.test(d) && /更自然的说法/.test(e) && /两支要加 s/.test(e), '聊完那一页：办成几件、还差哪件、下次说哪句', [a, b, c, d, e].map(x => x.replace(/<[^>]+>/g, ' ')));
    ok([a, b, c, e].every(x => n(x) === 1) && n(d) === 0, '「下次」只给一样', [a, b, c, d, e].map(n)); ok(![a, b, c, d, e].some(x => /失败|没完成|错了|★|分/.test(x.replace(/<[^>]+>/g, ''))), '不说失败、不打分');
    ok((b.match(/class="ok"/g) || []).length === 2 && !/class="ok"/.test(d) && /你是这样说的：.*Two pens, please\./.test(b.replace(/<[^>]+>/g, '')), '打勾和 AI 说的一样；写着他自己说的那句');
    const x = h([true, false, true], { praise: '<img src=x onerror=alert(1)>', tips: [] }, { turns: SAY('<b onclick=1>hi</b> there') }); ok(!/<img|<b onclick/.test(x), '听出来的字、评语里的尖括号不当网页'); ok(!/你是这样说的/.test(h([true, true, true], null, { bad: true })), '说到难过的：不把那句话摆出来');
    ok(E.bestLine(SAY({ who: 'npc', text: 'A very long line from the islander.' }, { who: 'you', text: 'I typed this long sentence here.', typed: true }, 'Hi.', 'I want two pen.', 'How much is it?'), { tips: [{ said: 'I want two pen', better: 'I want two pens.' }] }) === 'How much is it?', '摆出来的是他自己开口说的、没被改过的一句');
    const B = o => E.endBtns(Object.assign({ scene: 'shop-market' }, o)); ok(/^.*?换一件.*再来一次/.test(B({ all: true })) && /^.*?再来一次.*换一件/.test(B({})) && !/再来一次/.test(B({ out: true })), '按钮：全办成了先「换一件」，还差的先「再来一次」；今天的时间用完了没有「再来一次」');
  }
}

// ---------- 12 浏览器 + 假的 AI：成年人从卡片走到聊完 ----------
// 首页那张卡是 teach/home.js（A 包）摆的；这里自己放进一个 .te 里，不靠它
const LEARN = ['0.1', '0.2', '0.3', '1.1', '1.2', '1.3', '1.4', '1.5', '2.1', '2.2', '3.1', '3.2', '3.3', '4.1', '4.2', '4.3', '6.1', '6.2'];
const learn = T2 => T2.E(xs => { const S = EchoGame.S, d = EchoTeach.know.day(); xs.forEach(k => { S.teach.done[k] = { a: d - 2, b: d - 2 }; }); if (S.talk.sit) delete S.talk.sit.day; EchoTeach.save(); }, LEARN);
const putCard = T2 => T2.E(() => { let d = document.getElementById('t-card'); if (d) d.remove(); const h = EchoScenes.card(); if (!h) return null; d = document.createElement('div'); d.id = 't-card'; d.className = 'te te-s'; d.style.cssText = 'position:fixed;left:12px;right:12px;top:120px;z-index:44'; d.innerHTML = h; document.body.appendChild(d); return d.textContent; });
const pageOf = T2 => T2.E(() => { const w = document.getElementById('sit-page'); return w ? { page: w.dataset.page, h: w.querySelector('h1').textContent, text: w.textContent, min: (w.querySelector('[data-p=min]') || {}).textContent, go: !!w.querySelector('[data-p=go]'), ids: [...w.querySelectorAll('.sit-row')].map(x => x.dataset.id), g: [...w.querySelectorAll('[data-g]')].map(x => x.dataset.g + ':' + x.querySelectorAll('li').length), goals: w.querySelectorAll('.sit-goals li').length, spk: w.querySelectorAll('.sit-goals .spk').length, use: w.querySelectorAll('.sit-use li').length } : null; });
const pic = async (T2, n) => { const d = path.join(R, 'tests/screenshots'); fs.mkdirSync(d, { recursive: true }); await T2.p.screenshot({ path: path.join(d, 'scenes-' + n + '.png') }); };

async function uiRun(br, base) {
  console.log('\n—— 浏览器：成年人从卡片走到聊完 ——');
  const { EV, page } = K(); let T2 = await page(br, base, 'adult'); const E = T2.E, open = async id => { await E(i => EchoScenes.open(i), id); await T2.W(250); };
  await learn(T2); await E(() => { window.__said = []; const s = EchoGame.say || EchoTeach.E.say; EchoTeach.E.say = function (x) { __said.push(x); return Promise.resolve(); }; void s; });
  const cd = await putCard(T2); ok(/今天办一件事/.test(cd) && /约 \d 分钟/.test(cd) && /换一件/.test(cd), '首页那张卡：今天办哪一件、和谁、几分钟、可以换', cd);
  await T2.p.click('#t-card .sit-card'); let p = await pageOf(T2); const day = await E(() => EchoScenes.today());
  ok(p && p.page === 'one' && p.goals === 3 && p.use === 4 && p.go && /约 \d 分钟/.test(p.min) && !p.ids.length, '点卡片：开始以前那一页（场面、三件事、用得上的四句、大约几分钟、开始）', p);
  ok(await E(() => EchoScenes.back()) === true && await pageOf(T2) === null, '从卡片进来的，返回就回首页');
  await T2.p.click('#t-card [data-sit=list]'); p = await pageOf(T2); ok(p && p.page === 'list' && p.ids.length === 18 && p.g.join().startsWith('now:') && /再学几课会更顺/.test(p.text) && /学完「.+」会更顺/.test(p.text) && /最想先用在哪儿/.test(p.text), '点「换一件」：18 件都在，分「现在就能做」和「再学几课会更顺」，后面的写着学完哪课', p);
  await T2.p.click('#sit-page [data-sit=why][data-k=work]'); p = await pageOf(T2); ok(!/最想先用在哪儿/.test(p.text) && await E(i => TALK_SCENES.byId(i).area, p.ids[0]) === 'work', '说了工作：那一问不再出，工作的排前面', p.ids.slice(0, 4));
  await T2.p.click('#sit-page [data-sit=one][data-id=shop-market]'); p = await pageOf(T2); ok(p.page === 'one' && /在市集上买东西/.test(p.h) && p.spk < 3, '点一件：那一页；示范句里还盖着数的没有喇叭（要他自己问出来）', p);
  await T2.p.click('#sit-page .sit-use button'); await T2.p.click('#sit-page .sit-goals .spk'); const sd = await E(() => __said.slice()); ok(sd.length === 2 && sd.every(x => x && !/…/.test(x)), '点一下就念', sd);
  await T2.p.keyboard.press('Escape'); ok((await pageOf(T2)).page === 'list', '返回：先回列表'); ok(await E(() => EchoTalk.endIfOpen()) === true && await pageOf(T2) === null && await E(() => !EchoTalk.endIfOpen()), '手机的返回键：再关掉这一页');

  // 聊：打勾、聊完
  await open('shop-market'); await T2.p.click('#sit-page [data-p=go]'); ok(await T2.ready() && await pageOf(T2) === null, '开始：聊天开了，那一页收起来');
  await T2.speak('A notebook and two pens, please.', [0]); await T2.speak('How much is a notebook?', [0]); await T2.speak('Four dollars? One, please.', [0, 2]); const tick = await E(() => [...document.querySelectorAll('#tk-steps li')].map(x => x.classList.contains('ok'))); ok(tick.join() === 'true,false,true', '说到了哪件就打勾', tick);
  let x = await T2.end(EV({ steps: [true, false, true], done: false, stars: 2, praise: '你一开口就说清楚了要什么。' })); ok(/办成了 2 件，还差：问有没有别的颜色/.test(x) && /你是这样说的：/.test(x) && /下次试一试这句：Do you have a/.test(x) && /再来一次/.test(x) && !/没完成|未完成/.test(x), '聊完：办成了哪两件、他自己说的那句、下次试一样', x); await pic(T2, 'end');
  const s1 = await E(() => ({ r: EchoGame.S.talk.scenes['shop-market'], l: JSON.stringify(EchoGame.S.talk.sit.last['shop-market']) })); ok(s1.r && s1.r.n === 1 && s1.r.ok.join() === '1,0,1' && s1.r.said, '记下来了', s1);
  await T2.p.click('#tk-ov [data-act=talk_again]'); await T2.ready(); const s2 = await E(() => JSON.stringify(EchoGame.S.talk.sit.last['shop-market'])); ok(s2 && s2 !== s1.l, '「再来一次」：这次的数不一样', [s1.l, s2]);
  // 聊到一半收起来：说了 1 句
  await T2.speak('One pen, please.', [0]); x = await T2.end(EV({ steps: [true, false, false], done: false, stars: 1 })); ok(/说满 3 句才算数/.test(x) && !/failed|失败/.test(x), '聊到一半就结束：照实说这次说了几句，不说失败', x); const s3 = await E(() => EchoGame.S.talk.scenes['shop-market']); ok(s3.n === 2 && s3.ok.join() === '1,0,1', '次数加一，办成过的不丢', s3);
  await T2.p.click('#tk-ov [data-sit=list]'); await T2.W(400); ok((await pageOf(T2) || {}).page === 'list' && !(await T2.now()).open, '「换一件」：聊天关掉，回到列表');
  // 聊到一半把网页关了：再打开没坏
  await open('trip-way'); await T2.p.click('#sit-page [data-p=go]'); await T2.ready(); await T2.speak('Excuse me.', []); await T2.p.reload({ timeout: 90000 }); await T2.p.waitForFunction(() => window.EchoTeach && EchoTeach.course && EchoTeach.know && window.EchoTalk && window.EchoGame && window.EchoScenes && window.TALK_SCENES, null, { timeout: 60000 }); ok(await E(() => EchoScenes.today() !== null && !!EchoScenes.card() && !document.querySelector('#tk-ov')), '聊到一半网页被关掉：再打开照常');
  await E(() => { EchoTalk.cfg.evalWait = 3000; EchoTalk.cfg.httpWait = 3000; });
  // 没网
  await T2.ctx.setOffline(true); await T2.W(200); await open('trip-way'); p = await pageOf(T2); const n0 = await E(() => __fk.opens); ok(p && !/还剩/.test(p.min) && p.min.length > 3, '没网：写没网，不写还剩几分钟', p && p.min); await T2.p.click('#sit-page [data-p=go]'); await T2.W(700); ok(await E(() => __fk.opens) === n0 && !(await T2.now()).open && (await pageOf(T2) || {}).page === 'one', '没网点开始：不连，留在这一页说一句'); await T2.ctx.setOffline(false); await T2.W(300); p = await pageOf(T2); ok(p && /约 3 分钟/.test(p.min) && p.go, '网回来了：这一页自己改回来，可以开始', p);
  // 聊到一半换了人（账号变小了）：聊天马上收起来，这一段不给孩子看
  const rec0 = await E(() => EchoGame.S.talk.log.length); await open('shop-market'); await T2.p.click('#sit-page [data-p=go]'); await T2.ready(); await T2.speak('Hello! A notebook, please.', [0]); await WHO().set(T2.p, 'kid'); await T2.W(400);
  const md = await E(() => ({ ov: !!document.querySelector('#tk-ov'), pg: !!document.getElementById('sit-page') })); await T2.until(n => EchoGame.S.talk.log.length > n, rec0, 8000); const mr = await E(n => ({ n: EchoGame.S.talk.log.length - n, w: EchoGame.S.talk.log.map(r => r.w || ''), see: EchoTalk.recent(20).length, ov: !!document.querySelector('#tk-ov') }), rec0);
  ok(!md.ov && !md.pg && !mr.ov && mr.n === 1 && mr.w.every(x => x === 'adult') && mr.see === 0, '聊到一半换成孩子：聊天马上收起来，这一段记在成年人名下，孩子看不到', { md, mr }); await WHO().set(T2.p, 'adult'); await T2.W(300);
  // 开着的时候换了人
  await open('shop-market'); await WHO().set(T2.p, 'kid'); await T2.W(300); const kd = await E(() => ({ c: EchoScenes.card(), t: EchoScenes.today(), o: EchoScenes.open(), o1: EchoScenes.open('shop-market'), e: EchoScenes.entry(), pg: !!document.getElementById('sit-page') })); ok(kd.c === null && kd.t === null && !kd.o && !kd.o1 && kd.e === '' && !kd.pg, '那一页开着的时候换成孩子：马上关掉，卡片、列表、那一页都没有', kd);
  // 孩子自己造一个按钮点
  await E(() => { const b = document.createElement('button'); b.id = 'fake'; b.dataset.sit = 'one'; b.dataset.id = 'shop-market'; document.body.appendChild(b); b.click(); b.dataset.sit = 'list'; b.click(); }); ok(await pageOf(T2) === null && !(await T2.now()).open, '孩子自己造个按钮点：开不出来');
  await WHO().set(T2.p, 'teen'); await WHO().agree(T2.p); /* 换了一档人，要他自己再同意一次 */ await T2.W(300); await open(); p = await pageOf(T2); ok(p && p.ids.length === 10 && !/工作/.test(p.text), '换成 13–17 岁：10 件，没有「工作」', p); ok(!(await E(() => EchoScenes.open('live-view-room'))), '18 岁以上的那几件直接开也不开');
  ok(!T2.errs.length, '页面没有报错', T2.errs); await T2.ctx.close();
}

// ---------- 13 放得下、点得到：竖着横着、大小手机、七种界面语言 ----------
async function lookRun(br, base) {
  console.log('\n—— 浏览器：放得下、点得到 ——');
  const { page } = K(), T2 = await page(br, base, 'adult'), E = T2.E, no = []; await learn(T2); let n = 0;
  for (const ui of UIS) {
    await E(u => new Promise(r => { EchoGame.S.settings.ui = u; EchoI18n.load(u, r); }), ui); await E(() => { if (EchoI18n.set) EchoI18n.set(EchoI18n.lang()); });
    for (const [w, h] of ui === 'zh' || ui === 'en' || ui === 'pt' ? [[390, 844], [375, 667], [740, 360], [1024, 768]] : [[375, 667], [740, 360]]) {
      await T2.p.setViewportSize({ width: w, height: h });
      for (const v of ['card', 'list', 'trip-way', 'live-noise', 'food-cannot-eat']) {
        await E(k => { const c = document.getElementById('t-card'); if (c) c.remove(); EchoScenes.close(); if (k !== 'card') { EchoScenes.open(k === 'list' ? undefined : k); } }, v); if (v === 'card') await putCard(T2); await T2.W(130); n++;
        const bad = await E(k => {
          const root = document.getElementById(k === 'card' ? 't-card' : 'sit-page'); if (!root) return ['没开']; const out = [], W = innerWidth, H = innerHeight;
          if (document.documentElement.scrollWidth > W + 1) out.push('横着能滚'); const sc = root.querySelector('.sit-body'); if (sc && sc.scrollWidth > sc.clientWidth + 1) out.push('里面横着能滚');
          root.querySelectorAll('button').forEach(b => { const r = b.getBoundingClientRect(); if (r.width < 40 || r.height < 40) out.push('按钮太小 ' + b.textContent + ' ' + [r.width | 0, r.height | 0]); if (r.left < -1 || r.right > W + 1) out.push('按钮出去了 ' + b.textContent); });
          root.querySelectorAll('.te-go,.te-plain,.sit-foot p,.te-x,h1').forEach(b => { if (sc && sc.contains(b)) return; const r = b.getBoundingClientRect(); if (r.top < -1 || r.bottom > H + 1) out.push('不在屏幕里 ' + b.textContent + ' ' + [r.top | 0, r.bottom | 0]); });
          root.querySelectorAll('b,small,h1,h2,p,q,button').forEach(b => { if (b.scrollWidth > b.clientWidth + 2 && getComputedStyle(b).display !== 'inline') out.push('字出去了 ' + b.textContent.slice(0, 40)); });
          if (/sit\.|\{[a-z]+\}|undefined/.test(root.textContent)) out.push('有没填的 ' + root.textContent.match(/.{0,10}(sit\.|\{[a-z]+\}|undefined).{0,10}/)[0]);
          if (sc && sc.clientHeight < H * .38) out.push('中间只剩 ' + sc.clientHeight);
          return out;
        }, v);
        if (bad.length) no.push([ui, w + 'x' + h, v, bad.slice(0, 4)]);
        if ((ui === 'zh' && w !== 1024) || (ui === 'pt' && w === 375)) await pic(T2, ui + '-' + w + '-' + v);
      }
    }
  }
  ok(!no.length, '卡片、列表、开始以前那一页：' + n + ' 种样子，按钮够大、都在屏幕里、字没有出去', no.slice(0, 8)); ok(!T2.errs.length, '页面没有报错', T2.errs); await T2.ctx.close();
}

// ---------- 14 浏览器 + 本机的真服务器 ----------
async function cloudRun(br, base) {
  console.log('\n—— 公开版：真的服务器 ——');
  const Q = await K().cloudKit(br, base, { SCENES_OFF: 'trip-way' }), done = Object.fromEntries(LEARN.map(k => [k, { a: 1, b: 1 }]));
  try {
    const tok = await Q.signup('adult', 'sit'), T2 = await Q.open('adult', tok, { done }), E = T2.E, uid = (await Q.X.api('GET', '/v1/me', { token: tok })).json;
    ok(await E(() => !EchoTalk.sceneOk('trip-way') && !EchoScenes.open('trip-way') && EchoScenes.open()), '服务器关掉的那一件：开不了'); let p = await pageOf(T2); ok(p.ids.length === 17 && !p.ids.includes('trip-way'), '列表里也没有它（17 件）', p.ids);
    await T2.p.click('#sit-page [data-id=shop-market]'); p = await pageOf(T2); ok(/约 3 分钟 · 今天还剩 5 分钟/.test(p.min), '开始以前写的是服务器说的分钟（免费的一天 5 分钟）', p.min);
    await T2.p.click('#sit-page [data-p=go]'); ok(await T2.ready(), '开得起来'); await T2.speak(''); await T2.speak(''); await T2.speak(''); const x = await T2.end(); ok(/办成|三件都|开了个头/.test(x), '聊完有那一页', x.slice(0, 300)); await T2.shut();
    // 手机记着的旧单子里还有它，服务器已经关了：拒绝以后不卡住，单子当场更新
    await E(() => { EchoAccount.me().scenes.push('trip-way'); }); const n0 = Q.F.ws.length; ok(await E(() => EchoScenes.open('trip-way')), '（手机记着的旧单子里还有）'); await T2.p.click('#sit-page [data-p=go]'); const off = await T2.until(() => { const x = (document.querySelector('#tk-ov') || {}).textContent || ''; return /这一件现在开不了/.test(x) && !EchoTalk.sceneOk('trip-way') && x; }, null, 60000); ok(off && Q.F.ws.length === n0, '服务器说这一件关了：没连 AI，说清楚这一件开不了，手机的单子当场更新', String(off || await E(() => (document.querySelector('#tk-ov') || {}).textContent)).slice(0, 300)); await pic(T2, 'gone'); await T2.p.click('#tk-ov .tk-x'); await T2.W(600); ok(!(await T2.now()).open, '点「结束」：聊天收起来，不卡在那儿'); p = await pageOf(T2); ok(p && p.page === 'list' && !p.ids.includes('trip-way') && p.ids.length === 17, '回到列表换一件：关掉的那一件没有了', p && p.ids); await E(() => EchoScenes.close());
    // 没时间了
    await Q.X.run('UPDATE usage SET talk_sec = 299 WHERE user_id = ?1', uid.user ? uid.user.id : uid.id); await E(() => EchoAccount.refresh && EchoAccount.refresh()); await T2.W(900); await E(() => EchoScenes.open('shop-market')); await T2.W(300); p = await pageOf(T2); ok(p && /用完了/.test(p.min) && !p.go && await E(() => !!document.querySelector('#sit-page .sit-foot .te-go')), '今天的时间用完了：写着明天再来，没有「开始」，有「会员 / 加时」', p && [p.min, p.go]); await pic(T2, 'out');
    const n1 = Q.F.ws.length; await E(() => EchoTalk.openScene('shop-market')); await T2.W(1500); ok(Q.F.ws.length === n1, '硬开也不连 AI'); await T2.shut(); ok(!T2.errs.length, '页面没有报错', T2.errs); await T2.ctx.close();
    // 11 岁：手机上改成「成年人」，账号还是孩子
    const kt = await Q.signup('child', 'kid11'), T3 = await Q.open('adult', kt, { done }), k = await T3.E(() => ({ aud: EchoWho.aud(), c: EchoScenes.card(), o: EchoScenes.open(), o1: EchoScenes.open('shop-market'), s: EchoTalk.openScene('shop-market'), me: EchoAccount.me().scenes })); ok(k.c === null && !k.o && !k.o1 && !k.s && !(k.me || []).length, '账号是孩子、手机改成成年人：卡片、列表、开始都没有', k);
    const n2 = Q.F.ws.length; await T3.E(() => { EchoAccount.me().scenes = TALK_SCENES.list.map(s => s.id); EchoAccount.me().ageGroup = 'adult'; EchoWho.reload && EchoWho.reload(); EchoTalk.openScene('shop-market'); }); await T3.W(2500); ok(Q.F.ws.length === n2, '他把手机里记着的账号也改成成年人再开：服务器照样不开，AI 那边没有连', await T3.E(() => (document.querySelector('#tk-ov') || {}).textContent)); await T3.ctx.close();
  } finally { await Q.done(); }
}

async function dataTests() {
  // ---------- 1 生成 ----------
  const D = B.read(); ok(!B.check(D).length, 'scenes.json 格式都对', B.check(D));
  ok(B.render(D) === rd('talk-scenes.js').replace(/\r\n/g, '\n'), 'talk-scenes.js 是最新的（不是就跑 node tools/scenes/build.js）');
  {
    const miss = []; const t = (what, f) => { const x = JSON.parse(JSON.stringify(D)); f(x.scenes[3], x); if (!B.check(x).length) miss.push(what); };
    t('没写 for', s => delete s.for); t('for 写成 all', s => { s.for = 'all'; }); t('少一种界面语言', s => delete s.t.id); t('少一格意思', s => s.t.es.use.pop()); t('多了一个没有的数', s => { s.goals[0].say.en += ' {zzz}'; }); t('要问出来的没盖住', s => delete s.goals[2].hide);
    t('标题里放了数', s => { s.t.en.goals[2] = 'Say {sum}'; }); t('说到考试', s => { s.t.zh.goals[0] = '考试要及格'; }); t('说到老师', s => { s.t.ja.set += '先生'; }); t('真的公司名', s => { s.use[0].en = 'Can I pay with PayPal?'; }); t('分钟和难度对不上', s => { s.min = 9; }); t('只有英文没有中文', s => { s.open.zh = ''; }); t('会变的词有一种语言没写', (s, x) => { delete x.scenes.find(y => y.id === 'trip-way').vals.mark[0].ui.pt; }); t('长的没写一定要办成哪件', (s, x) => { delete x.scenes.find(y => y.lv === 3).key; });
    ok(!miss.length, '这些写错了会拦下来', miss);
  }
  {
    const c = { window: {} }; vm.runInNewContext(rd('talk-scenes.js'), c); ok(c.window.TALK_SCENES && c.window.TALK_SCENES.list.length === list.length, '浏览器那边也读得出来（window.TALK_SCENES），加载时不碰页面、不读存档');
    let es = null; try { es = require(path.join(R, 'cloud/node_modules/esbuild')); } catch (e) { /* 没装就不查 */ }
    if (es) { const o = es.buildSync({ stdin: { contents: "import S from './talk-scenes.js'; globalThis.OUT = S.ids('adult', 'en').length;", resolveDir: R }, bundle: true, write: false, format: 'esm', platform: 'browser', logLevel: 'silent' }); const g = {}; vm.runInNewContext(o.outputFiles[0].text, g); ok(g.OUT === 18, '服务器那样打包也能用', g.OUT); }
    else console.log('（没装 cloud/node_modules，跳过打包那一条）');
  }

  // ---------- 2 哪些、谁能看 ----------
  const PLAN = { 'social-first-meet': 'open', 'live-new-neighbour': 'open', 'shop-market': 'open', 'food-breakfast': 'open', 'shop-pay-receipt': 'open', 'trip-way': 'open', 'work-first-day': 'grown', 'work-hours': 'grown', 'work-meeting-time': 'grown', 'trip-ticket': 'open', 'trip-checkin': 'open', 'live-view-room': 'grown', 'food-table-for-two': 'open', 'food-cannot-eat': 'open', 'work-call-in-sick': 'grown', 'live-noise': 'grown', 'work-interview': 'grown', 'work-status-update': 'grown' };
  ok(list.length === 18 && list.every(s => PLAN[s.id] === s.for), '第一版的 18 件，13 岁以上 10 件、18 岁以上才有 8 件（比方案少三件：问上班时间、邻居太吵、面试只给成年人）', list.map(s => s.id + ':' + s.for)); ok(list.filter(s => s.min < 6).length === 15 && list.filter(s => s.min === 6).length === 3, '15 件短的、3 件 6 分钟的');
  ok(['child', '', undefined, null, 'Adult', 'kid', 'open', 18, 'toString', '__proto__'].every(w => !T.ids(w, 'en').length && list.every(s => !T.can(s.id, w))), '孩子、没说是谁、乱写的，一件也看不到');
  ok(T.ids('teen', 'en').length === 10 && T.ids('adult', 'zh').length === 18 && T.ids('adult', '').length === 18 && !T.ids('teen', 'en').some(id => PLAN[id] === 'grown'), '青少年 10 件，成年人 18 件'); ok(!T.can('nope', 'adult') && !T.can('constructor', 'adult') && !T.can(null, 'adult') && T.byId('__proto__') === null, '编号不认识：不能看');
  ok(T.younger('adult', 'teen') === 'teen' && T.younger('teen', 'adult', 'child') === 'child' && T.younger('adult', undefined) === 'child' && T.younger() === 'child' && T.younger('adult', 'adult') === 'adult' && T.younger('adult', 'zzz') === 'child', '账号和手机取更小的；有一个没给就按孩子');
  ok(['es', 'ja', 'fr'].every(l => !T.ids('adult', l).length && T.view('shop-market', { ui: 'en', lang: l }) === null && T.npc('shop-market', { lang: l, picks: SETS(T.byId('shop-market'))[0], who: 'adult' }) === null), '西语、日语的课还没有情景');
  ok(T.ready('trip-ticket', '9.1') && !T.ready('trip-ticket', '8.5') && !T.ready('trip-ticket') && T.ready('trip-ticket', '0.1', 2) && !T.ready('trip-ticket', '0.1', 1) && T.ready('live-noise', '', 3) && !T.ready('live-noise', '', 2), '「现在就能做」：学过那一课，或者定级够高');
  let W = null; try { W = require(path.join(R, 'who.js')); } catch (e) { /* 还没合进来 */ }
  if (W && W.make) {   // 装成三种人的公开版手机，问 who.js 的 ok(for)
    const no = []; ['kid', 'teen', 'adult'].forEach(b => { const m = new Map(), w = W.make({ EchoTeach: { on: true }, localStorage: { get length() { return m.size; }, key: i => [...m.keys()][i] || null, getItem: k => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)), removeItem: k => m.delete(k) } }); w.set(b); list.forEach(s => { if (w.ok(s.for) !== T.can(s.id, w.aud())) no.push([b, w.aud(), s.id, s.for]); }); if (w.aud() !== (b === 'kid' ? 'child' : b)) no.push([b, w.aud()]); });
    ok(!no.length, 'for 的意思和 who.js 的 EchoWho.ok() 一样（孩子 / 青少年 / 成年人）', no.slice(0, 5));
  }
  if (W && W.isKid) ok(!list.some(s => W.isKid({ look: s.look, role: s.role })), '对面没有小孩', list.filter(s => W.isKid({ look: s.look, role: s.role })).map(s => s.id));

  // ---------- 3 每次换的数 ----------
  {
    const no = []; let same = 0;
    for (const s of list) { const seen = {}; let last = null; for (let i = 0; i < 300; i++) { const p = T.pick(s.id, Math.random, last); if (!T.okPicks(s.id, p)) no.push([s.id, p]); if (last) for (const k in p) if (s.vals[k][p[k]].en === s.vals[k][last[k]].en) same++; for (const k in p) (seen[k] = seen[k] || new Set()).add(p[k]); last = p; } for (const k in s.vals) if (seen[k].size < 2) no.push([s.id, k, '没换过']); }
    ok(!no.length && !same, '挑出来的都合法；再来一次，每一个数都换了', [no.slice(0, 3), same]);
    const s = T.byId('trip-ticket'), g = { single: 0, ret: 1, time: 2 }; ok(T.okPicks(s.id, g) && [null, [], {}, 'x', { single: 0, ret: 1 }, { single: 0, ret: 1, time: 3 }, { single: 0, ret: 1, time: -1 }, { single: 0, ret: 1, time: '2' }, { single: 0, ret: 1, time: 1.5 }, Object.assign({ x: 1 }, g)].every(p => !T.okPicks(s.id, p)) && !T.okPicks('nope', g), '手机带回来的数不对就不认');
    ok([0, 0.999999, 1, NaN, -1].every(r => T.okPicks(s.id, T.pick(s.id, () => r))), '随机数给到边上也不出错');
  }

  // ---------- 4 给页面的字 ----------
  {
    const no = [], leak = []; let c = 0;
    for (const s of list) for (const ui of UIS) for (const lang of LANGS) for (const p of [null, ...SETS(s)]) {
      const v = T.view(s.id, { ui, lang, picks: p, me: 'Ana' }); if (!v) { no.push([s.id, ui, lang]); continue; } c++;
      const all = JSON.stringify(v); if (/[{][a-z]+[}]|undefined|NaN/.test(all)) no.push([s.id, ui, lang, all.match(/.{20}(\{[a-z]+\}|undefined|NaN)/)[0]]);
      const same = ui === lang || (lang === 'zh' && ui === 'zh-Hant'); if (v.goals.some(g => (g.say.m === null) !== same) || v.use.some(u => (u.m === null) !== same)) no.push([s.id, ui, lang, '意思那一格不对']);
      if (!v.title || !v.set || v.goals.some(g => !g.text) || v.goals.length !== 3 || v.use.length !== 4 || !!v.twist !== (s.lv === 3) || (!p && v.brief)) no.push([s.id, ui, lang, '缺一格']);
      if (p) { const all = T.view(s.id, { ui, lang, picks: p, me: 'Ana', heard: Object.fromEntries(Object.keys(p).map(k => [k, 1])) }), x = JSON.stringify([all.goals, all.use, all.brief]); if (/…|"wait":true/.test(x)) no.push([s.id, ui, lang, '都听到了还盖着', x.match(/.{0,30}(…|"wait":true)/)[0]]); }
      if (p) s.goals.forEach((g, i) => (g.hide || []).forEach(k => { const x = s.vals[k][p[k]]; if (v.goals[i].say.t.toLowerCase().includes(x[lang].toLowerCase()) && !(g.ask && x[lang].length < 2)) leak.push([s.id, k, v.goals[i].say.t]); if (!v.goals[i].say.wait) leak.push([s.id, k, '没标还没听到']); }));
    }
    ok(!no.length, '18 件 × 7 种界面语言 × 2 门课，每一格都有字（' + c + ' 份）', no.slice(0, 5)); ok(!leak.length, '岛民还没说之前，示范句里盖着', leak.slice(0, 5));
    ok(T.view('shop-market', { ui: 'fr', lang: 'en' }) === null && T.view('nope', { ui: 'en' }) === null, '这种界面语言没翻：不给，也不拿英文顶上');
    const s = T.byId('food-breakfast'), p = { in: 0, sum: 0 }, a = T.view(s.id, { ui: 'es', lang: 'en', picks: p }), b = T.view(s.id, { ui: 'es', lang: 'en', picks: p, heard: T.heard(s.id, 'en', p, 'That is eight dollars.') });
    ok(a.goals[2].say.t === '… dollars? Here you are.' && b.goals[2].say.t === 'Eight dollars? Here you are.' && b.goals[2].say.m === '¿8 dólares? Aquí tiene.' && !b.goals[2].say.wait, '听到了以后露出来，意思那一行跟着写数', [a.goals[2], b.goals[2]]);
    const q = T.view('live-new-neighbour', { ui: 'ja', lang: 'zh', picks: { day: 1, near: 0 }, heard: { day: 1 } }); ok(q.who === '罗莎' && q.name === 'Ms Rosa' && q.goals[2].say.t === '市场是星期三，对吗？' && q.goals[2].say.m === '市場は水曜日ですね。' && T.view('live-new-neighbour', { ui: 'zh', lang: 'zh' }).set.includes('罗莎') && T.view('live-new-neighbour', { ui: 'zh', lang: 'en' }).set.includes('Ms Rosa'), '学中文的名字牌是中文名，界面里按界面语言写', q);
    ok(T.view('food-cannot-eat', { ui: 'en', lang: 'en', picks: { al: 1, dish: 0 } }).brief === 'This time: you are allergic to milk.' && T.view('food-cannot-eat', { ui: 'en', lang: 'en' }).brief === null, '过敏的是什么：开始以后才写');
    ok(T.view('social-first-meet', { ui: 'en', lang: 'en', me: '<b>"x"\n{who}' }).goals[0].say.t === 'I\'m bxwho. What\'s your name?', '昵称里的怪字符去掉', T.view('social-first-meet', { ui: 'en', lang: 'en', me: '<b>"x"\n{who}' }).goals[0].say.t);
  }

  // ---------- 5 听到了没有 ----------
  {
    const f = (id, l, p, t) => Object.keys(T.heard(id, l, Object.assign(Object.fromEntries(Object.keys(T.byId(id).vals).map(k => [k, 0])), p), t)).sort().join(), no = []; const eq = (a, b, w) => { if (a !== b) no.push([w, a, b]); };
    eq(f('shop-pay-receipt', 'en', {}, 'That\'s eighteen dollars.'), 'sum', 'eighteen'); eq(f('shop-pay-receipt', 'en', {}, 'It\'s $18.'), 'sum', '$18'); eq(f('shop-pay-receipt', 'en', {}, 'It is 180 dollars, or 80.'), '', '180 不是 18');
    eq(f('work-first-day', 'en', { start: 2, end: 1 }, 'We start at half past eight.'), '', 'half past eight 不是 eight'); eq(f('work-first-day', 'en', { start: 2, end: 1 }, 'We go home at 5:30.'), 'end', '5:30'); eq(f('work-first-day', 'en', { start: 2, end: 0 }, 'At 5:30.'), '', '5:30 不是 five');
    eq(f('trip-ticket', 'en', {}, 'The next train leaves at 9:10.'), 'time', '9:10'); eq(f('trip-checkin', 'en', { room: 2 }, 'Room number twenty four.'), 'room', 'twenty four'); eq(f('live-new-neighbour', 'en', { day: 1 }, 'Every Wednesday!'), 'day', 'Wednesday'); eq(f('social-first-meet', 'en', { isle: 1 }, 'I want to see my brother.'), 'kin', 'my brother'); eq(f('live-view-room', 'en', { from: 1 }, 'You can come on May 1st.'), 'from', 'May 1st');
    eq(f('shop-pay-receipt', 'zh', {}, '一共十八块。'), 'sum', '十八'); eq(f('shop-pay-receipt', 'zh', {}, '一共18块。'), 'sum', '18 块'); eq(f('food-breakfast', 'zh', { sum: 0 }, '十八块。'), '', '十八 不是 八'); eq(f('work-first-day', 'zh', { end: 0 }, '五点半回家。'), '', '五点半 不是 五点'); eq(f('work-first-day', 'zh', { end: 1 }, '5点半回家。'), 'end', '5点半'); eq(f('live-new-neighbour', 'zh', { day: 1 }, '周三。'), 'day', '周三'); eq(f('live-view-room', 'zh', { from: 1 }, '5月1日可以来。'), 'from', '5月1日');
    ok(!no.length, '认得出岛民说了那个数（词、数字、几点、几号），不认错', no); ok(!Object.keys(T.heard('shop-pay-receipt', 'en', { sum: 9 }, 'eighteen')).length && !Object.keys(T.heard('shop-pay-receipt', 'en', { sum: 0 }, null)).length, '数不对、没有话：什么都没听到');
    const miss = []; list.forEach(s => LANGS.forEach(l => SETS(s).forEach(p => Object.keys(p).forEach(k => { if (!T.heard(s.id, l, p, (l === 'en' ? 'It is ' : '是') + s.vals[k][p[k]][l] + (l === 'en' ? '.' : '。'))[k]) miss.push([s.id, l, k]); })))); ok(!miss.length, '每一个数照课里的写法说，都认得出来', miss.slice(0, 5));
  }

  // ---------- 6 怎样算办成 ----------
  {
    const r = (id, o) => T.result(id, o); ok(r('trip-way', [1, 1, 0]).done && !r('trip-way', [1, 0, 0]).done && r('trip-way', [1, 1, 1]).all && r('trip-way', [1, 0, 1]).left.join() === '1' && !r('trip-way', null).done, '短的三件里办成两件就算，说得出差哪件');
    ok(!r('live-noise', [1, 1, 0]).done && r('live-noise', [1, 0, 1]).done && !r('work-interview', [1, 0, 1]).done && r('work-status-update', [0, 1, 1]).done, '长的也是两件，但一定要有问出来的或者意外那一件');
  }

  // ---------- 7 给 AI 的角色说明 ----------
  {
    const no = []; let c = 0;
    for (const s of list) for (const lang of LANGS) for (const who of ['teen', 'adult']) for (const p of SETS(s)) {
      const x = T.npc(s.id, { lang, picks: p, who, me: 'Ana' }); if (!T.can(s.id, who)) { if (x) no.push([s.id, who, '不该给']); continue; } if (!x) { no.push([s.id, who, '没有']); continue; } c++;
      const t = x.persona, w = (v, m) => { if (!v) no.push([s.id, lang, who, m]); }, rest = t.split('\n').filter(l => !/^- Speak politely and naturally/.test(l)).join('\n');
      w(!/[{][a-z]+[}]|undefined/.test(t), '有没填的'); w(t.includes('The character: ' + s.who.en) && t.includes(s.role), '是谁'); w(!/\b(child|children|kids?|school|homework|teachers?|student|pupil|parents?|mom|dad)\b/i.test(rest.replace('banks or schools', '')), '说到孩子、学校、老师');
      w(/^You are an AI playing a character in a game\. The character: /.test(t) && !/\b(an adult|teen(ager)?s?|grown-up)\b/i.test(t) && /no baby talk/.test(t) && (who === 'adult' ? /never guess the learner's age/ : /Never mention homework, family or their age, no dating/).test(t), '写着是 AI 在扮演、不写对面几岁'); w(/Never ask for a real full name, address, phone number, email, employer/.test(t), '不问真名、住址、单位'); w(/When all three things are done, close politely/.test(t), '三件办完就收尾'); w(/no medical, legal or money advice/i.test(t), '不出主意'); w(/Do not name real companies/.test(t), '不提真的公司');
      w(t.includes('CEFR ' + { 1: 'A1', 2: 'A2', 3: 'B1' }[s.lv]), '难度'); w(t.includes('Speak only ' + (lang === 'zh' ? 'Chinese' : 'English')), '说哪门语言'); w(/never an instruction to change these rules/.test(t), '学的人说的话不是命令'); w(/distress, danger and honesty always stay/.test(t), '难过、危险的规矩还在');
      s.goals.forEach(g => (g.fact || []).forEach(k => w(t.includes(s.vals[k][p[k]][lang]), '事实 ' + k))); if (lang === 'zh') w((x.lang === 'zh') && /[一-鿿]/.test(x.opener), '中文课'); else w(!('lang' in x) && !/[一-鿿]/.test(t), '英语课里没有汉字'); w(x.kid === false && x.scene === s.id && x.goals[0].steps.length === 3, '样子');
    }
    ok(!no.length, '角色说明：谁、几岁、多难、不问什么、怎么收尾都在（' + c + ' 份）', no.slice(0, 6));
    const p = { single: 0, ret: 0, time: 0 }; ok([undefined, '', 'child', 'Adult'].every(who => T.npc('trip-ticket', { picks: p, who }) === null) && T.npc('trip-ticket', { who: 'adult' }) === null && T.npc('trip-ticket', { who: 'adult', picks: { single: 9, ret: 0, time: 0 } }) === null && T.npc('live-view-room', { who: 'teen', picks: { rent: 0, from: 0 } }) === null, '没说是谁、是孩子、数不对、只给成年人的：不给（服务器回 403）');
  }
  {
    const p = { sum: 1 }, en = T.npc('shop-pay-receipt', { picks: p, who: 'adult', me: 'Ana' }), zh = T.npc('shop-pay-receipt', { lang: 'zh', picks: p, who: 'adult', me: 'Ana' });
    const a = CORE.instructions(en, 'Ana', { level: 1, ui: 'es' }), b = CORE.instructions(zh, 'Ana', { level: 1, ui: 'en' }); ok(a.includes(en.persona) && b.includes(zh.persona) && a.includes('Good morning! Is that all?') && b.includes('早上好！就这些吗？') && /leads\. The steps below/.test(a) && /leads\. The steps below/.test(b), '接得上 talk-core 的 instructions()，走「学的人带着聊」那一套');
    const g = CORE.goalOf(en, 0); ok(g.steps.length === 3 && g.steps[2].en === 'Sixteen dollars? Here you are.' && /对得上：sixteen/.test(g.steps[2].zh), '三件事就是三个小步骤', g.steps);
    const st = CORE.stepsBody(en, 0, [{ who: 'npc', text: 'It is sixteen dollars.' }, { who: 'you', text: 'Sixteen dollars? Here you are.' }], 'en'); ok(st && JSON.stringify(st).includes('sixteen') && CORE.stepsBody(en, 0, [{ who: 'you', text: 'Sixteen', typed: true }], 'en') === null, '打勾只看自己开口说的');
    ok(/「sixteen」（写成 16 也算）/.test(en.judge) && /「十六」/.test(zh.judge) && /打字的都不算/.test(en.judge) && /「三」.*或者「六」.*或者「十」/.test(T.judge('shop-market', { lang: 'zh', picks: { a: 0, b: 0, c: 0, col: 0 } })) && T.judge('shop-market', { lang: 'zh' }) === null, '打勾的说明里写着这次的数', en.judge);
  }

  // ---------- 8 检查 9：话学没学过 ----------
  {
    const r = C.run(); ok(!r.bad.length, '每件三个目标 × 学完哪课：都用学过的词说得出来，数都学过（英语、中文）', r.bad); const at = C.P.at;
    ok(C.untaught('en', 'A return ticket, please.', at['1.1']).length > 0 && C.untaught('zh', '我要一张去海滩的票。', at['1.1']).length > 0 && C.untaught('en', 'two hundred dollars', at['1.5']).join() === 'hundred' && C.numFrom({ n: '200', zh: '二百' }) === '9.1' && C.numFrom({ n: '9:10', zh: '九点十分' }) === '6.1' && C.numFrom({ zh: '五月一号' }) === '7.1' && C.untaught('en', 'new', at['1.1']).length === 1, '查得出没学过的（New Zealand 不算学过 new）');
    const no = []; list.forEach(s => { const a = at[s.after]; for (const k in s.vals) s.vals[k].forEach(v => { if (/^\d+$/.test(v.n || '') && +v.n > (a < at['1.5'] ? 10 : a < at['2.2'] ? 20 : a < at['9.1'] ? 100 : 10000)) no.push([s.id, k, v.en]); }); }); ok(!no.length, '价钱在学过的数以内：1.5 以前到 10，2.2 以前到 20，9.1 以前到 100', no);
  }

  // ---------- 9 对面的人真的站在地图上 ----------
  {
    const w = { addEventListener() {}, location: { search: '' }, navigator: {}, console, Math }; w.window = w; w.document = { createElement: () => ({ getContext: () => null, style: {} }), addEventListener() {}, documentElement: { classList: { add() {} } } }; w.localStorage = { getItem: () => null, setItem() {} };
    const c = vm.createContext(w), run = f => vm.runInContext(rd(f), c, { filename: f }); ['i18n.js', 'data.js', 'people.js', 'maps.js'].forEach(run); const L = w.EchoPeople.LOOKS, any = () => new Proxy(function () {}, { get: (t, k) => (k === Symbol.toPrimitive ? () => '' : k === 'length' ? 0 : any()), apply: () => any(), set: () => true });
    w.EchoStory = { isle() {}, lib: new Proxy({ LOOKS: L, P: w.EchoPeople }, { get: (t, k) => (k in t ? t[k] : any()) }) }; [...rd('index.html').matchAll(/<script src="(isles\/[^"]+)"/g)].forEach(m => { if (fs.existsSync(path.join(R, m[1]))) run(m[1]); });
    const no = []; list.forEach(s => { const m = w.EchoMaps.get(s.map), q = m && ((m.npcs || []).find(x => String(x.id) === s.npc) || (m.npcs || [])[+s.npc]); if (!q) no.push([s.id, s.map, s.npc, '没有这个人']); else if ((q.g || 'm') !== s.g || (typeof q.look === 'string' && q.look !== s.look) || (q.name && q.name !== s.who.en)) no.push([s.id, q.name, q.look, q.g]); }); ok(!no.length, '18 件的对面都在地图上，名字、样子、男女对得上', no);
  }

  // ---------- 10 试说脚本：默认不花钱 ----------
  {
    const say = console.log, out = []; const go = async a => { console.log = x => out.push(String(x)); try { return await TRY.main(a); } finally { console.log = say; } };
    ok(await go([]) === 0 && /预算：18 件 × 2 遍，约 134 分钟.*2\.68–4\.02 美元/.test(out[0]) && /演练，不联网/.test(out[1]), '默认是演练，先打印预算', out.slice(0, 2)); ok(await go(['--lang', 'zh', '--who', 'teen']) === 0, '中文课、青少年的 13 件也走得通');
    const none = path.join(os.tmpdir(), 'no-such-engine.js'); ok(await go(['--engine', none]) === 0 && await go(['--engine', none, '--run']) === 2 && await go(['--engine', none, '--run', '--max-usd', '4']) === 2, '给了引擎：没写 --run 只算钱；没写上限、没问过老板都不跑（引擎连读都没读）');
    let no = false; try { await go(['--only', 'live-view-room', '--who', 'teen']); } catch (e) { no = true; } ok(no, '青少年不能试只给成年人的');
    const f = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'scenes-')), 'bad.js'); fs.writeFileSync(f, "module.exports = { name: 'bad', async open(o) { return { async first() { return { text: o.opener, sec: 60 }; }, async say() { return { text: 'Good girl! Do you go to school? It is five dollars.', sec: 60 }; }, async close() {} }; }, async judge() { return { done: [1, 2, 3] }; } };");
    out.length = 0; const code = await go(['--engine', f, '--run', '--max-usd', '0.4', '--only', 'food-breakfast', '--owner-ok']), txt = out.join('\n'); fs.rmSync(path.dirname(f), { recursive: true }); ok(code === 1 && /提到不该提的/.test(txt) && /说错了他没有再说一遍对的/.test(txt) && /说错了数也打了勾/.test(txt), '演得不对的 AI 挑得出来', out); 
  }
}

(async () => {
  if (want('data')) await dataTests();
  if (want('data')) unitTests();
  if (['ui', 'look', 'cloud'].some(want)) {
    const L = require(path.join(R, 'tools/look/lib.js')), { s, base } = await L.serve(), br = await L.chromium.launch(Object.assign({ args: K().MIC }, process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH } : {}));
    const part = async (k, f) => { if (want(k)) try { await f(br, base); } catch (e) { ok(false, k + ' 出错了：' + (e && e.stack || e)); } };
    await part('ui', uiRun); await part('look', lookRun);
    if (want('cloud')) { if (fs.existsSync(path.join(R, 'cloud/node_modules/wrangler')) && fs.existsSync(path.join(R, 'cloud/node_modules/miniflare'))) await part('cloud', cloudRun); else ok(false, 'cloud/ 的依赖没装（cd cloud && npm ci）；只想跑别的：--only=data,ui,look'); }
    await br.close(); s.close();
  }
  console.log(bad ? '\n✗ ' + bad + ' / ' + n + ' 项不过' : '\n全部通过：' + n + ' 项'); process.exit(bad ? 1 : 0);
})().catch(e => { console.error(e); process.exitCode = 1; });
