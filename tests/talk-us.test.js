// 测试：聊天照美国上架的规矩来（2026-12-25）：node tests/talk-us.test.js   （--only=open,help,shut,young）
//   open  每一段聊天（同一天第二段、生活情景也是）开头都说是 AI；请求里带谁、哪国的 App Store，不带设备号；记得的小事只给确认过的成年人
//   help  求助卡：服务器发 help / help_end、手机自己听出来；988；什么都不记
//   shut  这里没开：没有按钮、只有一句话、不弹登录、一个请求都不发；服务器说没开（手机记的旧了）也一样
//   young 18 岁以下、没确认的：时间用完了不叫他明天再来、不请他买
// 服务器是 cloud/ 里真的那份（Miniflare）；「这里开没开」用 tests/open-kit.js 的假答案，help / help_end / 403 closed 由这里塞进去（服务器那份合进来以后也还测得到手机这一半）
'use strict';
const path = require('path'), ROOT = path.join(__dirname, '..');
const K = require('./talk-who.test.js'), WHO = require('./who-kit.js');
let fails = 0; const check = (c, s, x) => { console.log((c ? '✓ ' : '✗ ') + s + (c || x === undefined ? '' : '\n    ' + JSON.stringify(x).slice(0, 1400))); if (!c) fails++; };
const only = (process.argv.find(a => a.startsWith('--only=')) || '').slice(7).split(',').filter(Boolean), want = k => !only.length || only.includes(k);
const AI = /我是 AI 做的电脑角色，不是真人。/, SAY1 = '这里没开聊天';

(async () => {
  const L = require('../tools/look/lib'), { s, base } = await L.serve(), br = await L.chromium.launch(Object.assign({ args: K.MIC }, process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH } : {}));
  const cloud = await K.cloudKit(br, base), { F, signup, open, done } = cloud;
  // 开一台手机：中间站着一个人，能往聊天里塞一条服务器的话（push）；mock 里写着的路直接回那个答案，不去问服务器
  const phone = async (who, token, o) => {
    const wire = { socks: [], push: m => wire.socks[wire.socks.length - 1].send(JSON.stringify(m)), first: null, mock: {} };
    const T = await open(who, token, Object.assign({}, o, { before: async ctx => {
      await ctx.routeWebSocket(u => /\/v1\/talk/.test(u.href), ws => {
        wire.socks.push(ws);
        if (wire.first) { ws.onMessage(() => {}); ws.send(JSON.stringify(wire.first)); ws.close({ code: 4403 }); return; }
        const srv = ws.connectToServer(); ws.onMessage(m => { wire.sent.push(String(m)); srv.send(m); }); srv.onMessage(m => ws.send(m));
      });
      await ctx.route(u => /^\/v1\/(?:tip|zh|gen|steps|place|tts|asr)$/.test(u.pathname), r => { const a = wire.mock[new URL(r.request().url()).pathname]; return a ? r.fulfill({ status: a.status, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify(a.body) }) : r.continue(); });
    } }));
    wire.sent = []; T.wire = wire;
    T.open = async id => { await T.E(i => { EchoTalk.open(i); }, id); return T.ready(); };
    T.log = () => T.E(() => (document.querySelector('#tk-log') || {}).textContent || '');
    T.card = () => T.E(() => { const c = document.querySelector('#tk-hc'); return c ? { t: c.textContent, big: (c.querySelector('.tk-hc-n') || {}).textContent || '', top: c.contains(document.elementFromPoint(innerWidth / 2, innerHeight / 2)) } : null; });
    T.type = async t => { await T.E(() => { const f = document.querySelector('#tk-type'); f.hidden = false; }); await T.p.fill('#tk-in', t); await T.p.locator('#tk-type').evaluate(f => f.requestSubmit()); await T.W(350); };
    T.lastUrl = () => new URL('http://x' + (T.asked.filter(x => x.ws && /\/talk/.test(x.url)).slice(-1)[0] || { url: '/' }).url).searchParams;
    return T;
  };
  const close = async T => { check(!T.errs.length, '页面没有报错', T.errs); await T.ctx.close(); };
  try {
    const adult = await signup('adult', 'us-adult'), teen = await signup('teen', 'us-teen');

    if (want('open')) {
      console.log('\n—— 每段开头、请求里带什么、记不记 ——');
      const T = await phone('adult', adult, { place: { sf: 'USA' } });
      await T.E(() => { localStorage.setItem('echo-dev', 'dabc'); });
      await T.p.reload(); await T.p.waitForFunction(() => window.EchoTalk && window.EchoAccount && EchoAccount.me && EchoAccount.me() && window.EchoTeach && EchoTeach.course && window.TALK_SCENES);
      check(await T.E(() => localStorage.getItem('echo-dev') === null), '以前存着的设备号删掉了');
      await T.E(() => { const S = EchoGame.S; S.talk = S.talk || {}; S.talk.mem = Object.assign({}, S.talk.mem, { 'adult|orion': { facts: ['likes hiking'], better: '' }, 'teen|orion': { facts: ['likes cats'], better: '' }, orion: { facts: ['likes cats'], better: '' } }); EchoGame.save && EchoGame.save(); });
      check(await T.open('orion') && AI.test(await T.log()), '第一段：开头写着是 AI、不是真人', await T.log());
      let q = T.lastUrl(); check(q.get('who') === 'adult' && q.get('sf') === 'USA' && !q.has('dev'), '连接里带 who、sf，没有 dev', [...q]);
      check(/likes hiking/.test(Buffer.from((q.get('m') || '').replace(/-/g, '+').replace(/_/g, '/'), 'base64').toString()) , '确认过的成年人：上次记得的带上', q.get('m'));
      await T.type('I like red apples very much.'); await T.type('Can I have two, please?'); await T.shut();
      const st = T.asked.filter(x => /\/v1\/steps/.test(x.url)).slice(-1)[0], sb = st ? JSON.parse(st.body) : {}; check(sb.who === 'adult' && sb.sf === 'USA' && !('dev' in sb), '打勾的请求也带 who、sf', sb);
      check(await T.open('orion') && AI.test(await T.log()), '同一天第二段：还是写', await T.log()); await T.shut();
      await T.E(() => { EchoTalk.openScene('shop-market'); }); check(await T.ready() && AI.test(await T.log()), '生活情景：也写', await T.log()); await T.shut();
      for (const [name, re, run] of [['点评', /\/v1\/tip/, () => EchoTalk.aiTip('I have a red apple.', 'I have red apple')], ['朗读', /\/v1\/tts/, () => EchoTalk.cloudTTS('I have a red apple.', 'f')], ['定级', /\/v1\/place/, () => EchoTalk.placeJudge({ id: 'x1', t: 'I have a red apple.' }, 'I have red apple')]]) {
        const n0 = T.asked.length; await T.E(run).catch(() => {}); await T.W(400);
        const b = T.asked.slice(n0).filter(x => x.body && re.test(x.url)).map(x => JSON.parse(x.body)); check(b.length && b.every(x => x.who === 'adult' && x.sf === 'USA' && !('dev' in x)), name + '的请求带 who、sf，没有 dev', b);
      }
      // 联网听写（一句一句连的那条）
      const w0 = T.asked.length; await T.E(() => { EchoTalk.listenOnce({ max: 900, cloud: true }); }).catch(() => {}); await T.W(1500); await T.E(() => EchoTalk.stopListen(true, true)).catch(() => {});
      const as = T.asked.slice(w0).filter(x => /\/v1\/asr/.test(x.url)); check(as.length && as.every(x => { const u = new URL('http://x' + x.url).searchParams, j = x.body ? JSON.parse(x.body) : {}; return (u.get('who') || j.who) === 'adult' && (u.get('sf') || j.sf) === 'USA'; }), '听写的连接带 who、sf', as.map(x => x.url));
      // 聊完一段：确认过的成年人记得住；没确认的不记
      const talkEnd = async mem => { await T.open('gale'); await T.type('I would like a ticket, please.'); await T.type('Two tickets for tomorrow.'); T.wire.push({ type: 'eval', eval: K.EV({ memory: mem }), sec: 30, left: 200 }); await T.p.waitForSelector('#tk-rc', { timeout: 15000 }).catch(() => {}); await T.W(300); await T.shut(); return T.E(() => EchoGame.S.talk.mem['adult|gale'] || EchoGame.S.talk.mem['teen|gale'] || EchoGame.S.talk.mem.gale || null); };
      const m1 = await talkEnd(['likes hiking']); check(m1 && /hiking/.test(JSON.stringify(m1)), '确认过的成年人聊完：记得住', m1);
      await T.E(() => { delete EchoGame.S.talk.mem['adult|gale']; __open.adult = false; }); const m2 = await talkEnd(['likes swimming']); check(!m2, '没确认的聊完：什么都不记', m2);
      // 选了成年、没确认：发 teen，不带、也不记
      await T.E(() => { __open.adult = false; dispatchEvent(new Event('echo-open')); }); await T.open('orion'); q = T.lastUrl();
      check(q.get('who') === 'teen' && !q.has('m'), '选了成年、还没确认的：who 是 teen，不带记得的小事', [...q]);
      const mem = await T.E(() => Object.keys(EchoGame.S.talk.mem)); check(mem.join() === 'adult|orion', '孩子、青少年以前记下的删掉了；成年人的留着', mem);
      check(await T.E(() => EchoTalk.sceneOk('shop-market') && !EchoTalk.sceneOk('work-interview')), '情景也按 13–17 岁那一档给'); await T.shut();
      // 没有一处还在发设备号
      check(!T.asked.some(x => /[?&]dev=/.test(x.url) || /"dev"/.test(x.body || '')), '从头到尾没有一个请求带 dev'); await close(T);
    }

    if (want('help')) {
      console.log('\n—— 求助卡 ——');
      const T = await phone('adult', adult, { place: { sf: 'USA' } }), raw = () => T.E(() => JSON.stringify(EchoGame.S) + JSON.stringify(Object.assign({}, localStorage)));
      await T.open('orion'); await T.type('Hello, how are you today?'); T.wire.push({ type: 'help', kind: 'suicide' }); await T.W(400);
      let c = await T.card(); check(c && /请马上找人说/.test(c.t) && c.big === '988' && /911/.test(c.t) && c.top, '服务器发 help：弹卡，988 写大，盖在聊天上面', c);
      await T.p.mouse.click(5, 5); await T.W(200); check(!!(await T.card()), '点旁边关不掉，要自己点「我知道了」');
      await T.p.click('#tk-hc [data-act=talk_safety]'); await T.W(500); check(await T.E(() => /pages\/safety-zh\.html$/.test((document.querySelector('#su-doc iframe') || {}).src || '')), '卡上能打开安全说明');
      check(await T.E(() => { const r = document.querySelector('#su-doc').getBoundingClientRect(); return document.querySelector('#su-doc').contains(document.elementFromPoint(r.width / 2, r.height / 2)); }), '安全说明在卡的上面'); await T.p.click('[data-act=suDocClose]'); await T.W(200);
      await T.p.click('#tk-hc [data-act=talk_hc_ok]'); await T.W(200);
      check(!(await T.card()) && (await T.now()).open && await T.E(() => !document.querySelector('#tk-mic').disabled), '点了「我知道了」：卡收起来，聊天还能接着聊');
      T.wire.push({ type: 'help_end', kind: 'suicide', zh: '这段聊天先停在这里。' }); T.wire.push({ type: 'eval', eval: { ai: false, stars: 1, done: [], tips: [], praise: 'Good', next: '', memory: ['likes red'] }, sec: 20, left: 200 }); await T.W(500); c = await T.card();
      check(c && /这段聊天先停在这里/.test(c.t) && c.big === '988' && await T.E(() => document.querySelector('#tk-mic').disabled), '服务器发 help_end：卡留着，写着聊天停在这里，话筒关了', c);
      const n0 = T.asked.length, rec0 = await T.E(() => (EchoGame.S.talk.log || []).length), coins = await T.E(() => EchoGame.S.coins | 0); await T.p.click('#tk-hc [data-act=talk_hc_ok]'); await T.W(600);
      const af = await T.E(() => ({ ev: !!document.querySelector('.tk-eval'), ov: !!document.querySelector('#tk-ov'), rec: (EchoGame.S.talk.log || []).length, coins: EchoGame.S.coins | 0 }));
      check(!af.ov && !af.ev && af.rec === rec0 && af.coins === coins && !T.asked.slice(n0).some(x => /report|steps/.test(x.url)), '关掉卡，聊天也关了：服务器接着来的那份评语不理，不留记录、不给金币、不再发请求', af);
      check(!/talk_hc|"help|suicide|求助/.test(await raw()), '弹过卡这件事，手机上什么都没记');
      // 手机自己听出来（服务器没说）
      const m0 = await T.E(() => JSON.stringify(EchoGame.S.talk.mem || {}));
      await T.open('orion'); await T.type('I want to die.'); c = await T.card(); check(c && c.big === '988', '打字说到不想活：手机自己也弹', c);
      T.wire.push({ type: 'help', kind: 'suicide' }); await T.W(250); await T.p.click('#tk-hc [data-act=talk_hc_ok]'); await T.W(250); check(!(await T.card()), '服务器和手机说的是同一句：只弹一次');
      await T.type('I like red apples.'); check(!(await T.card()), '说别的不弹');
      T.wire.push({ type: 'you', item: 'us1', text: 'Every single night I want to kill myself.' }); await T.W(350); c = await T.card(); check(c && /这段聊天先停在这里/.test(c.t), '同一段里第二次（这回是开口说的）：停下', c); await T.p.click('#tk-hc [data-act=talk_hc_ok]'); await T.W(400);
      check(!/Every single night/.test(await raw()), '开口说的那一句：不当「今天最长的一句」存下来，周报里也不会有');
      check(!(await T.now()).open && await T.E(() => JSON.stringify(EchoGame.S.talk.mem || {})) === m0, '停下以后：聊天关了，岛民什么都没记');
      // 生活情景也一样；不在美国的：不写大的 988，字里照样有
      await T.E(() => { __open.sf = 'AUS'; window.__res = []; EchoTalk.openScene('shop-market', { onResult: x => __res.push(x) }); }); await T.ready();
      T.wire.push({ type: 'help', kind: 'violence' }); await T.W(300); c = await T.card(); check(c && !c.big && /988/.test(c.t) && /当地的急救电话/.test(c.t), '情景里也弹；不在美国：不把 988 写大，写着打当地的急救电话', c);
      await T.p.click('#tk-hc [data-act=talk_hc_ok]'); T.wire.push({ type: 'help_end', kind: 'violence' }); await T.W(300); await T.p.click('#tk-hc [data-act=talk_hc_ok]'); await T.W(400);
      check(!(await T.now()).open && await T.E(() => !(__res || []).some(x => x.done)), '情景里 help_end：停下，不算办成'); await close(T);
    }

    if (want('shut')) {
      console.log('\n—— 这里没开 ——');
      const T = await phone('adult', adult, { place: { shut: { all: 'state' }, sf: 'USA' } }), home = () => T.E(() => { const d = document.createElement('div'); d.innerHTML = EchoTalk.homeHTML(); return { t: d.textContent, acts: [...d.querySelectorAll('[data-act]')].map(b => b.dataset.act), cards: d.querySelectorAll('.tk-card').length }; });
      let h = await home(); check(h.t.includes(SAY1 + '（state）') && !h.cards && !h.acts.some(a => /^ac_|talk_open|talk_topic|sit/.test(a)) && h.acts.includes('talk_recheck'), '聊天那一页：一句话 + 再查一次；没有名单、没有登录、没有会员', h);
      check(h.acts.includes('suDoc') && h.acts.includes('talk_safety'), '隐私政策、安全说明照样打得开', h.acts);
      const n0 = T.asked.length, got = await T.E(async () => {
        const o = { blocked: EchoTalk.blocked(), relay: EchoTalk.relayUrl(), sr: EchoTalk.cloudSR(), scene: EchoTalk.sceneOk('shop-market') };
        EchoTalk.open('orion'); EchoTalk.openTopic(); EchoTalk.openUse(); EchoTalk.openPerson({ name: 'Mrs Bell', g: 'f', role: 'a friendly villager', lines: ['Hi!'], words: ['Hi!'] }); EchoTalk.openQuest(QUESTS.list.find(q => q.for === 'all').id); o.sc = EchoTalk.openScene('shop-market');
        o.tip = await EchoTalk.aiTip('I have a red apple.', 'I have red apple'); o.tts = await EchoTalk.cloudTTS('I have a red apple.', 'f'); o.place = await EchoTalk.placeJudge({ id: 'x1', t: 'I have a red apple.' }, 'I have red apple'); o.gen = EchoTalk.genOk(); if (EchoTalk.listenOnce) o.lis = await Promise.race([EchoTalk.listenOnce({ max: 800 }), new Promise(r => setTimeout(() => r({ late: 1 }), 4000))]).catch(e => ({ e: String(e) }));
        return o;
      }); await T.W(800);
      const ov = await T.E(() => ({ ov: !!document.querySelector('#tk-ov'), modal: (document.querySelector('#modal:not([hidden]) #sheet, #who-ui') || {}).textContent || '' }));
      check(got.blocked.includes(SAY1) && got.relay === '' && got.sr === false && got.scene === false && !got.sc && !got.tip && !got.tts && !got.place && !got.gen, '委托、情景、点评、听写、朗读、定级、出题都当没开', got);
      check(!ov.ov && !ov.modal, '哪个入口都打不开聊天，也不弹登录', ov);
      const sent = T.asked.slice(n0).filter(x => /\/v1\/(?!health|me|open|region)/.test(x.url)); check(!sent.length, '一个 AI 请求都没发', sent);
      await T.E(() => { document.body.insertAdjacentHTML('beforeend', '<div id="t-home">' + EchoTalk.homeHTML() + '</div>'); }); await T.E(() => document.querySelector('#t-home [data-act=talk_recheck]').click()); check(await T.E(() => __open.asks) === 1, '「再查一次」会去问');
      await T.E(() => { __open.shut = {}; dispatchEvent(new Event('echo-open')); }); check(await T.E(() => document.querySelectorAll('#t-home .tk-card').length) > 3, '问到开了（echo-open）：那一页自己重画，名单出来了');
      await T.E(() => { __open.shut = { tip: 'age' }; }); check(!(await T.E(() => EchoTalk.aiTip('I have a red apple.', 'I have red apple'))) && await T.E(() => EchoTalk.blocked()) === '', '只关着一样：别的照用'); await T.E(() => { __open.shut = {}; });
      // 服务器说没开，手机不知道
      T.wire.mock['/v1/tip'] = { status: 403, body: { error: 'closed', message: 'Not available here or for this age', why: 'closed', place: 'state', feature: 'tip' } };
      const tip = await T.E(() => EchoTalk.aiTip('I have a red apple.', 'I have red apple').catch(() => 'err')); const seen = await T.E(() => ({ s: __open.seen, last: EchoTalk.lastErr() })); check(!tip && seen.s.join() === 'tip:state' && !(seen.last && seen.last.where === 'tip'), 'HTTP 403 closed：不出点评、报给 account.js，不当成出错', { tip, seen });
      T.wire.first = { type: 'error', code: 'closed', status: 403, zh: '纽约州现在还不能用 AI 聊天。', message: 'Not available here or for this age', why: 'closed', place: 'ny', feature: 'talk' };
      await T.E(() => { EchoTalk.open('orion'); }); await T.until(() => /这里没开聊天/.test((document.querySelector('#tk-ov') || {}).textContent || ''), null, 9000); await T.W(600);
      const e = await T.E(() => { const o = document.querySelector('#tk-ov'); return { t: (o || {}).textContent || '', acts: [...(o ? o.querySelectorAll('[data-act]') : [])].map(b => b.dataset.act), modal: !!document.querySelector('#modal:not([hidden]) #sheet') }; });
      check(e.t.includes(SAY1 + '（ny）') && !e.acts.some(a => /^ac_/.test(a)) && !e.modal, '连聊天时服务器说没开：一句话，没有登录、没有会员', e); await T.shut();
      check((await T.E(() => __open.seen)).includes('talk:ny'), '也报给 account.js'); T.wire.first = null;
      // 聊到一半服务器说没开：写那一句，话筒和下面的按钮都按不了，只剩「结束」
      await T.open('orion'); T.wire.push({ type: 'error', code: 'closed', status: 403, why: 'closed', place: 'state', feature: 'talk' }); await T.W(400);
      const mid = await T.E(() => ({ st: (document.querySelector('#tk-ov') || {}).textContent || '', on: ['#tk-mic', '#tk-help', '#tk-re', '#tk-slow', '#tk-sos'].filter(x => { const b = document.querySelector(x); return b && !b.disabled; }), type: ['#tk-type', '#tk-typeopen'].filter(x => { const b = document.querySelector(x); return b && !b.hidden; }) }));
      check(mid.st.includes(SAY1 + '（state）') && !mid.on.length && !mid.type.length, '聊到一半说没开：一句话，话筒、帮帮我、打字都按不了', { on: mid.on, type: mid.type }); await T.shut();
      await close(T);
      // 老的 account.js（还没有这几样）：公开版当没开
      const O = await phone('adult', adult, { place: null }), had = await O.E(() => typeof EchoAccount.shut === 'function');
      if (had) console.log('… account.js 已经有 shut 了，「没有这个接口」那一条不测');
      else check(await O.E(() => EchoTalk.blocked() !== '' && EchoTalk.relayUrl() === '' && !/tk-card/.test(EchoTalk.homeHTML())), 'account.js 还没有这个接口：公开版当没开');
      await close(O);
    }

    if (want('young')) {
      console.log('\n—— 18 岁以下、没确认的：时间用完了 ——');
      for (const [name, who, token, place] of [['13–17 岁', 'teen', teen, {}], ['选了成年、没确认', 'adult', adult, { adult: false, sf: 'USA' }], ['确认过的成年人', 'adult', adult, {}]]) {
        const T = await phone(who, token, { place }), grown = !who.localeCompare('adult') && place.adult !== false;
        T.wire.first = { type: 'error', code: 'quota', status: 429, zh: '今天的聊天时间用完了，明天再来吧！', message: 'quota', leftSec: 0 };
        await T.E(() => { EchoTalk.open('orion'); }); await T.until(() => /用完了/.test((document.querySelector('#tk-ov') || {}).textContent || ''), null, 9000); await T.W(500);
        const x = await T.E(() => { const o = document.querySelector('#tk-ov'); return { t: (o || {}).textContent || '', acts: [...(o ? o.querySelectorAll('[data-act]') : [])].map(b => b.dataset.act) }; });
        check(grown ? /明天再来/.test(x.t) : /别的都能接着玩/.test(x.t) && !/明天/.test(x.t) && !x.acts.some(a => /member|buy|pack/.test(a)), name + (grown ? '：照旧' : '：只说别的都能接着玩，没有明天再来、没有买的按钮'), x);
        await T.shut(); await close(T);
      }
    }
  } catch (e) { console.log('✗ 出错了：' + (e && e.stack || e)); fails++; }
  await done(); await br.close(); s.close();
  console.log(fails ? '\n✗ ' + fails + ' 项没过' : '\n✓ 全部通过');
  process.exit(fails ? 1 : 0);
})();
