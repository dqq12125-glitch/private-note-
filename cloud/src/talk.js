// 两个 WebSocket：/v1/talk 和岛民实时语音聊天、/v1/asr-rt 口语题的实时识别。API.md §8
// 做法照家庭版中转服务（server/relay.js）：手机只发岛民 / 委托的 id、目标、级别、界面语言、记忆，人设和安全规则在这里用 talk-core.js 拼，
// 手机发来的人设一概不看。区别：要登录、按账号计时（墙钟秒数）、额度用完前 60 秒提醒、到点由 talk-core 正常收尾（说一句、给评价）。
// 当天的额度用完了接着用 AI 加时包（bank.js）：一段聊天能聊多久 = 当天剩的 + 加时包剩的，超出当天额度的秒数结束时从加时包扣。
//
// 为什么不用 Durable Object：一段聊天要一直开着一条连阿里云的 WebSocket，Durable Object 有这样的出站连接就不能休眠，
// 整段时间按墙钟计费（README「成本」）；普通 Worker 只按 CPU 时间计费，转发声音几乎不费 CPU。
// 「一个账号同时只聊一段」和「断了也要记账」靠 D1 的 talk_live 表（quota.js 的 talkOpen / talkBeat / talkClose）。
import { HttpError, b64json, isoOrNull, randId } from './util.js';
import { CORE, SCENES, npcById, questNpc } from './shared.js';
import { authUser } from './auth.js';
import { requireConsent, consentNeed } from './me.js';
import { gate, countOne } from './region.js';
import { pausedError } from './pause.js';
import { setWho, kidGuard, sceneGuard } from './who.js';
import { wsLimit } from './ratelimit.js';
import { take, refund, talkOpen, talkBeat, talkClose, talkDrop, resetAt } from './quota.js';
import { aiSocket, evalPost, setProv } from './upstream.js';
import { speechLang, talkLang, questLang, noLang } from './config.js';

// 给学习者看的一句话（按这段的界面语言；没有的语言用英文）
const SAY = {
  // 这里没开 / 账号停住了 / 求助：文字和 App 里的同一份（handoff/legal/us/drafts/lines.json 的 closed.*、paused、help.end）
  closed: { zh: '聊天在这里还没开。别的都能玩！', en: 'Chat isn\'t open here yet. Everything else is ready to play!' },
  closed_ny: { zh: '纽约州现在还不能用 AI 聊天。课程、对战、冒险都能玩。', en: 'AI chat isn\'t available in New York State yet. Lessons, battles and the adventure all work.' },
  closed_state: { zh: '现在看不出你在哪个州，所以聊天先关着。请关掉 VPN，或者换个网络，再点一次。', en: 'We can\'t tell which state you\'re in, so chat is off for now. Turn off your VPN or try another network, then check again.' },
  closed_asr: { zh: '联网听写在这里还没开', en: 'Online listening isn\'t open here yet.' },
  paused: { zh: '这个账号先停住了。请看注册邮箱里的信。', en: 'This account is paused. Please check the email address it was made with.' },
  help_end: { zh: '这段聊天先停在这里。', en: 'This chat stops here.' },
  auth: { zh: '请重新登录', en: 'Please sign in again.' },
  quota: { zh: '今天的聊天时间用完了，明天再来吧！', en: 'Today\'s chat time is used up. Come back tomorrow!' },
  consent: { zh: '要先得到家长同意，才能用语音和岛民聊天', en: 'A parent needs to agree before you can chat by voice.' },
  who: { zh: '要和岛民聊天，请用孩子自己的账号', en: 'To chat with islanders, please use the child\'s own account.' },
  persona: { zh: '这位小朋友不和大人聊天，换一位吧', en: 'This islander is a child and does not chat with adults. Please choose someone else.' },
  scene: { zh: '这件事现在聊不了，换一件吧', en: 'This one is not available right now. Please choose another.' },
  rate: { zh: '太频繁了，过一会儿再试', en: 'Too many tries. Wait a moment.' },
  conflict: { zh: '另一段聊天还开着，先把它结束吧', en: 'Another chat is still open. Finish it first.' },
  bad_request: { zh: '没有这个岛民', en: 'This islander is not here.' },
  too_large: { zh: '消息太大了', en: 'That message is too big.' },
  provider: { zh: 'AI 有点忙，过一会儿再试', en: 'The AI is busy. Try again soon.' },
  timeout: { zh: '连接超时了，再试一次', en: 'The connection timed out. Try again.' },
  server: { zh: '服务器出了点问题', en: 'Something went wrong on the server.' },
  unavailable: { zh: '服务还没准备好', en: 'The service is not ready yet.' },
  lang: { zh: '服务器还不能识别这种语言', en: 'The server cannot recognise this language yet.' },
  talkLang: { zh: '服务器还不会用这门语言聊天', en: 'The server cannot chat in this language yet.' },
};
const CLOSE = { 400: 4400, 401: 4401, 402: 4402, 403: 4403, 408: 4408, 409: 4409, 413: 4413, 429: 4429, 503: 4503 };

export function wsAccept(R, kind) {
  if ((R.req.headers.get('upgrade') || '').toLowerCase() !== 'websocket') throw new HttpError(400, 'bad_request', 'Expected a WebSocket upgrade', { field: 'upgrade' });
  const pair = new WebSocketPair(), client = pair[0], ws = pair[1];
  ws.accept();
  const qs = new URL(R.req.url).searchParams;
  const C = conn(R, ws, qs.get('ui'));
  C.kind = kind;
  (kind === 'talk' ? talkRun : asrRun)(R, C, qs).catch(e => C.fail(e));
  return new Response(null, { status: 101, webSocket: client });
}

// 一条客户端连接：发消息、出错收场、等第一条 auth 消息、大小上限
function conn(R, ws, uiRaw) {
  const C = { ws, ui: CORE.uiOk(String(uiRaw || '')) || 'zh', closed: false, onMsg: null, onClose: [], authWait: null };
  C.send = m => { if (!C.closed) try { ws.send(typeof m === 'string' ? m : JSON.stringify(m)); } catch (e) {} };
  C.close = code => { if (C.closed) return; C.closed = true; try { ws.close(code || 1000, ''); } catch (e) {} C.onClose.forEach(f => { try { f(); } catch (e) {} }); };
  C.fail = e => {
    if (C.closed) return;
    if (!(e instanceof HttpError)) { console.log('ws error', e && e.stack || e); e = new HttpError(500, 'server', 'Server error'); }
    const say = (e.code === 'closed' && (C.kind === 'talk' ? SAY['closed_' + e.extra.place] : SAY.closed_asr)) || (e.extra && e.extra.reason === 'unsupported_lang' && (C.kind === 'talk' ? SAY.talkLang : SAY.lang)) || (e.extra && e.extra.need === 'who' && SAY.who) || SAY[e.code] || SAY.server;
    C.send(Object.assign({ type: 'error', code: e.code, status: e.status, zh: say[C.ui] || say.en, message: e.message }, e.extra));
    C.close(CLOSE[e.status] || 4500);
  };
  ws.addEventListener('message', ev => {
    const d = ev.data, n = typeof d === 'string' ? new TextEncoder().encode(d).byteLength : (d && d.byteLength) || 0;
    if (n > R.cfg.limits.wsMsgBytes) return C.fail(new HttpError(413, 'too_large', 'Message too large', { limit: R.cfg.limits.wsMsgBytes }));
    if (typeof d !== 'string') return;
    let m; try { m = JSON.parse(d); } catch (e) { return; }
    if (!m || typeof m !== 'object') return;
    if (m.type === 'ping') return C.send({ type: 'pong' });
    if (C.authWait && m.type === 'auth') { const f = C.authWait; C.authWait = null; return f(String(m.token || '')); }
    if (C.onMsg) C.onMsg(m, d);
  });
  ws.addEventListener('close', () => C.close(1000));
  ws.addEventListener('error', () => C.close(1011));
  return C;
}
// token：网址里的 ?token=，没有就等第一条 {type:'auth'}
function getToken(R, C, qs) {
  const t = qs.get('token');
  if (t) return Promise.resolve(t);
  return new Promise((res, rej) => {
    const tm = setTimeout(() => { C.authWait = null; rej(new HttpError(408, 'timeout', 'No auth message')); }, R.cfg.talk.authWaitSec * 1000);
    C.authWait = tok => { clearTimeout(tm); res(tok); };
    C.onClose.push(() => clearTimeout(tm));
  });
}
// 上游有时把网址和凭据放进关闭原因，只在这里记脱敏日志。
function logUp(R, m) {
  let s = String(m.error && m.error.message || '');
  for (const key of [R.cfg.gm.key, R.cfg.ds.key]) if (key) s = s.split(key).join('[hidden]');
  console.log('ws provider', s.replace(/\?\S+|(?:bearer|key|token|secret|authorization)[\s:=]+\S+|(?:sk-|AIza)[\w-]+/gi, '[hidden]').slice(0, 200));
}
const clock = R => () => R.now + (Date.now() - R.t0);

// ---------- /v1/talk ----------
// 按 id 拼人设：和 relay.js 一模一样的取法（quest 优先，其次 dyn + p，再次 npc）
// 别的语言的课：npc 可以是 talk-courses.js 里的角色 id（npcById 先查英语的表、再查它）；dyn 的 p 里可以带 lang。
// 语言服务器不认 / 没开（cfg.talkLangs）→ talkLang 抛 400（field lang、unsupported_lang）；cfg 没给时不查（只拼人设）
// 委托（quest=<id>）：别的语言的课多带 lang=<语言>（没带 / en = 英语，和以前一字不差）。这门语言不在 cfg.questLangs 里、
// 或者这条委托没有这门语言的译文 → 400 unsupported_lang（supported 是 questLangs）；没有这条委托照旧是「没有这个岛民」
export function npcFrom(qs, cfg) {
  if (qs.get('quest')) {
    const lang = cfg ? questLang(cfg, qs.get('lang')) : '';
    const npc = questNpc(qs.get('quest'), lang, cfg && cfg.quests);
    if (npc === undefined) throw noLang(cfg.questLangs);
    return npc;
  }
  if (qs.get('npc') === 'dyn') {
    const d = b64json(qs.get('p') || '');
    if (d && typeof d === 'object' && cfg) talkLang(cfg, d.lang);
    return d ? CORE.personNpc(d) : null;
  }
  const npc = npcById(qs.get('npc'));
  if (npc && cfg) talkLang(cfg, npc.lang);
  return npc;
}
// 其余参数也照 relay.js 的规矩收（名字只留字母数字空格、目标 0–9、级别只认 0–5、界面语言只认 talk-core 认得的、记忆再过一遍 memOf）
// lang：这个角色的语言（别的语言的课里「改过的那句」是这门语言的，memOf 按它筛；没有 = 英语，照旧）
// who：13 岁以上记忆换那个年龄的筛子（memOf）
export function talkParams(qs, lang, who) {
  const lvRaw = qs.get('lv');
  let memory = null;
  try { memory = CORE.memOf(b64json(qs.get('m') || ''), lang, who); } catch (e) { memory = null; }
  return {
    player: (qs.get('name') || '').replace(/[^\p{L}\p{N} ]/gu, '').slice(0, 16),
    goal: Math.max(0, Math.min(9, parseInt(qs.get('g'), 10) || 0)),
    level: lvRaw != null && /^[0-5]$/.test(lvRaw) ? +lvRaw : null,
    ui: CORE.uiOk(qs.get('ui') || ''),
    memory,
  };
}

// 生活情景（scene=<编号>，可带 lang、last = 上次用的那组数）：手机只发编号，人设、这次的价钱和时间都在这里挑；挑了哪组写在 ready 的 picks 里。
// 不该开的（没带 who、年龄不够、没有这一件、服务器关掉了）sceneGuard 抛错
function sceneFrom(R, qs, me) {
  const id = qs.get('scene'), lang = talkLang(R.cfg, qs.get('lang'));
  sceneGuard(R, id, lang);
  const picks = SCENES.pick(id, Math.random, b64json(qs.get('last') || ''));
  return { npc: SCENES.npc(id, { lang, picks, who: R.who, me }), picks };
}

async function talkRun(R, C, qs) {
  const U = await authUser(R, await getToken(R, C, qs));
  if (C.closed) return;
  setWho(R, U);   // 是谁：账号和手机取小
  gate(R, U, 'talk');   // 这里、这个年龄能不能聊（在限流、扣时间、连上游以前）
  setProv(R, U);   // 用哪家 AI
  requireConsent(R, U, 'talk');
  await wsLimit(R, U);
  const scene = qs.get('scene') ? sceneFrom(R, qs, talkParams(qs).player) : null;
  if (!scene) kidGuard(R, { quest: qs.get('quest'), npc: qs.get('npc'), dyn: qs.get('npc') === 'dyn' ? b64json(qs.get('p') || '') : null });   // 成年人不和小孩角色聊
  const npc = scene ? scene.npc : npcFrom(qs, R.cfg);   // 角色的语言服务器没开：400 unsupported_lang（还没开这段、不扣额度、不连上游）
  if (!npc) throw new HttpError(400, 'bad_request', 'Unknown islander', { field: 'npc' });
  const P = talkParams(qs, npc.lang, R.who), T = R.cfg.talk, now = clock(R);
  const id = randId('t_', 12), live = await talkOpen(R, U, id, R.grown);   // 加时包只给证明了是成年人的用
  if (!live.ok) throw new HttpError(409, 'conflict', 'Another talk session is open', { reason: 'live_session' });
  if (C.closed) return talkDrop(R, id);
  // 当天的额度 + AI 加时包加起来不到 TALK_MIN_START_SEC：不开（加时包有余额就接着用它，余额也没了才回 quota）
  if (live.left < T.minStartSec) {
    await talkDrop(R, id);
    throw new HttpError(402, 'quota', 'Daily allowance used up', { meter: 'talk', limit: live.cap, used: Math.round(Math.min(live.cap, live.used)), bankSec: Math.round(live.bank), resetsAt: isoOrNull(resetAt(R.now, U.tz_min)) });
  }
  let up;
  try { up = await aiSocket(R, 'talk'); }
  catch (e) { await talkDrop(R, id).catch(() => {}); throw e; }
  if (C.closed) { try { up.close(); } catch (e) {} return talkDrop(R, id); }

  const maxSec = R.grown ? T.sessionMaxSec : Math.min(T.sessionMaxSec, T.minorSec);
  const left = live.left, limitSec = Math.min(maxSec, left), why = left <= maxSec ? 'daily' : 'session';
  let t0 = 0, failures = 0, ended = false, warnT = null, hardT = null, helped = 0;
  const beat = setInterval(() => {
    const s = t0 ? Math.min(limitSec, (Date.now() - t0) / 1000) : 0;
    talkBeat(R, id, s, now()).then(r => {
      if (!ended && !r.meta.changes) C.fail(new HttpError(401, 'auth', 'Session ended'));
      failures = 0;
    }).catch(() => {
      if (!ended && ++failures >= T.beatFailures) C.fail(new HttpError(500, 'server', 'Cannot save progress'));
    });
    // 聊到一半账号停住了 / 删掉了、年龄改小了、家长撤回了同意：这一段也停（按平常收尾，照样评价、记账）
    R.env.DB.prepare('SELECT u.age_group, u.paused_at, u.paused_why, u.delete_at, c.state AS c_state FROM users u JOIN sessions s ON s.user_id = u.id LEFT JOIN consents c ON c.user_id = u.id WHERE u.id = ?1 AND s.hash = ?2 AND s.expires_at > ?3 AND s.app_env IS ?4').bind(U.id, U.hash, now(), U.app_env).first().then(V => {
      if (ended) return;
      if (!V) throw new HttpError(401, 'auth', 'Account deleted', { reason: 'token' });
      if (V.paused_at) throw pausedError(V);
      if (U.review) return;
      if (V.age_group !== U.age_group) throw new HttpError(403, 'closed', 'Age changed', { place: 'age' });
      gate(R, V, 'talk');
      const need = consentNeed(R, V, 'talk');
      if (need) throw new HttpError(403, 'consent', 'Parent consent needed', { need, feature: 'talk' });
    }).catch(e => { if (e instanceof HttpError) C.fail(e); });
  }, T.beatSec * 1000);
  // 发给阿里云的 session.update：音色按配置改名（国际版没有的音色）、转写模型按配置——默认都不改，和中转服务发的一字不差
  // （选了 Gemini 时 gemini.js 再把它翻成 Gemini 的 setup：音色按 GM_VOICES 换，这两样它不看）
  const patch = m => {
    if (m.type !== 'session.update' || !m.session) return m;
    const s = Object.assign({}, m.session), vm = R.cfg.ds.voiceMap;
    if (s.voice && vm && Object.prototype.hasOwnProperty.call(vm, s.voice)) s.voice = vm[s.voice];
    if (s.input_audio_transcription) s.input_audio_transcription = Object.assign({}, s.input_audio_transcription, { model: R.cfg.ds.talkAsrModel });
    return Object.assign({}, m, { session: s });
  };
  const evaluate = async (n, turns, o) => {
    // 求助卡把这段结束了，或者他说了那种话就走了：不再把整段话交给 AI 写评语（help_end 以后手机照样收到一份 eval，是 talk-core 自己算的）
    if (helped >= R.cfg.helpEndAt || (helped && C.closed)) return null;
    const body = CORE.evalBody(n, turns, o);
    if (!body) return null;
    try {
      const r = await evalPost(R, body, 15000, true), ev = CORE.parseEval(r, o && o.ui, n.lang);
      // 谷歌说这段话不安全、不给评价：当成「让人担心的话」（孩子的会留给家长看），别悄悄没了
      return ev || (r && r.blocked ? { ai: false, done: false, stars: 1, praise: '', tips: [], steps: [], memory: [], concern: true, concernWhy: '' } : null);
    } catch (e) { return null; }
  };
  // 学习者说到想死、伤害自己、进食障碍、暴力（talk-core 的 helpKind，说的、打字的都看）：让手机出求助卡；第 helpEndAt 次就结束这段。
  // 只在 counts 里按「天、地方、哪一类」加一：不记是谁、不记说了什么，也不写日志
  const danger = text => {
    const kind = helped < R.cfg.helpEndAt && CORE.helpKind(text, R.who);
    if (!kind) return;
    const end = ++helped >= R.cfg.helpEndAt;
    R.ctx.waitUntil(countOne(R, kind).catch(() => {}));
    if (!end) return C.send({ type: 'help', kind });
    C.send({ type: 'help_end', kind, zh: SAY.help_end[C.ui] || SAY.help_end.en });
    try { up.send(JSON.stringify({ type: 'response.cancel' })); } catch (e) {}
    S.finish();
  };
  const setup = setTimeout(() => C.fail(new HttpError(503, 'provider', 'AI setup timed out')), T.setupSec * 1000);
  const S = CORE.session({
    waitReady: true,
    // 上次聊过的事：只有证明了是成年人的才带（18 岁以下、没证明的，手机发来也不看）
    npc, player: P.player, limitSec, leftSec: left, goal: P.goal, memory: scene || !R.grown ? null : P.memory, level: P.level, ui: P.ui, who: R.who, picks: scene ? scene.picks : undefined,
    up: m => { if (!ended) try { up.send(JSON.stringify(patch(m))); } catch (e) {} },
    out: m => {
      if (m.type === 'ready') {
        clearTimeout(setup); t0 = Date.now();
        // leftSec（talk-core 给的）= 当天的额度 + 加时包；bankSec 是其中加时包的那一份（App 显示「含加时」用）
        m = Object.assign({}, m, { warnSec: T.warnSec, bankSec: Math.round(live.bank) });
        // 还剩 warnSec 秒时提醒一次（这段本来就不到 warnSec 秒的，一开始就提醒）
        warnT = setTimeout(() => C.send({ type: 'quota', warn: true, leftSec: Math.round(Math.min(T.warnSec, limitSec)), why }), Math.max(0, limitSec - T.warnSec) * 1000);
        hardT = setTimeout(() => C.close(1000), (limitSec + 45) * 1000);   // 保险：评价卡住也要收场
      }
      if (helped >= R.cfg.helpEndAt && m.type !== 'eval') return;   // 求助卡把这段结束了：岛民说到一半的话不再送
      C.send(m);
      if (m.type === 'you') danger(m.text);
    },
    evaluate,
    onEnd: ({ sec }) => {
      ended = true; clearTimeout(setup); clearInterval(beat); clearTimeout(warnT);
      try { up.close(1000, ''); } catch (e) {}
      const charge = Math.min(limitSec, sec);
      R.ctx.waitUntil(talkClose(R, U, id, live.day, charge, live.chargeCap).catch(e => console.log('talk charge failed', e.message)));
      setTimeout(() => { clearTimeout(hardT); C.close(1000); }, 300);
    },
  });
  up.addEventListener('message', e => { let m; try { m = JSON.parse(typeof e.data === 'string' ? e.data : ''); } catch (er) { return; }
    if (m.type === 'error') {
      logUp(R, m);
      if (/no(ne)? active response|not active/i.test(m.error && m.error.message || '')) return;
      C.send({ type: 'error', code: 'upstream', zh: SAY.provider[C.ui] || SAY.provider.en });
      return S.finish();
    }
    S.fromUp(m);
  });
  up.addEventListener('close', () => S.upClosed());
  up.addEventListener('error', () => S.upClosed());
  C.onMsg = m => {
    if (m.type === 'auth' || (!t0 && m.type !== 'end')) return;
    if (m.type === 'text' && typeof m.text === 'string') danger(m.text.slice(0, 400));   // 打的字不会从上游绕一圈回来，先看；这一下把这段结束了就不送给 AI
    S.fromGame(m);
  };
  // 手机先断开：照样评价、记账。放进 waitUntil，客户端那条连接没了以后 Worker 也要把这几步做完
  C.onClose.push(() => R.ctx.waitUntil(Promise.resolve(S.finish()).catch(() => {})));
  S.start();
}

// ---------- /v1/asr-rt ----------
// 和 relay.js 的 /asr-rt 一样：只转发听写要用的三种消息，一次最多 ASR_RT_MAX_SEC 秒、约 15 秒的声音；每次连接算一次识别
// 听哪种语言看网址里的 ?lang=（en / es / ja / zh，没给 = en，和以前一字不差）；手机 session.update 里写的语言不看
async function asrRun(R, C, qs) {
  const q = []; let qn = 0;
  // 登录、连上游之前发来的先存着（最多存一次识别那么多的声音）
  C.onMsg = (m, raw) => { qn += raw.length; if (qn > R.cfg.asrRt.maxB64 + 65536) return C.fail(new HttpError(413, 'too_large', 'Too much audio before connecting', { limit: R.cfg.asrRt.maxB64 })); q.push(m); };
  const U = await authUser(R, await getToken(R, C, qs));
  if (C.closed) return;
  setWho(R, U);
  gate(R, U, 'asr');
  setProv(R, U);
  await wsLimit(R, U);
  const language = speechLang(R.cfg, qs.get('lang'));   // 不认得的语言：400（不扣次数、不连上游）
  const t = await take(R, U, 'asr');
  let up;
  try { up = await aiSocket(R, 'asr'); }
  catch (e) { await refund(R, U, t).catch(() => {}); throw e; }
  if (C.closed) { try { up.close(); } catch (e) {} return; }
  let bytes = 0;
  const end = () => { clearTimeout(kill); try { up.close(1000, ''); } catch (e) {} C.close(1000); };
  const kill = setTimeout(end, R.cfg.asrRt.maxSec * 1000);
  C.onClose.push(() => { clearTimeout(kill); try { up.close(1000, ''); } catch (e) {} });
  let failed = false;
  const fail = () => {
    if (failed || C.closed) return;
    failed = true;
    R.ctx.waitUntil(refund(R, U, t).catch(() => {}));
    C.fail(new HttpError(503, 'provider', 'AI provider failed'));
  };
  up.addEventListener('message', e => {
    let m;
    try { m = JSON.parse(e.data); } catch (err) { return; }
    if (m.type === 'error') { logUp(R, m); return fail(); }
    C.send(m);
  });
  up.addEventListener('close', e => e.code && e.code !== 1000 && e.code !== 1005 ? fail() : end());
  up.addEventListener('error', fail);
  const fwd = m => {
    let out = null;
    if (m.type === 'session.update') {
      const td = (m.session && m.session.turn_detection) || {};
      out = { type: 'session.update', session: { modalities: ['text'], input_audio_format: 'pcm', sample_rate: 16000, input_audio_transcription: { language },
        turn_detection: { type: 'server_vad', threshold: 0.2, silence_duration_ms: Math.max(300, Math.min(1200, +td.silence_duration_ms || 600)) } } };
    } else if (m.type === 'input_audio_buffer.append' && typeof m.audio === 'string') {
      bytes += m.audio.length; if (bytes > R.cfg.asrRt.maxB64) return end();
      out = { type: m.type, audio: m.audio };
    } else if (m.type === 'session.finish') out = { type: m.type };
    if (out) try { up.send(JSON.stringify(out)); } catch (e) {}
  };
  C.onMsg = fwd;
  q.splice(0).forEach(fwd);
}
